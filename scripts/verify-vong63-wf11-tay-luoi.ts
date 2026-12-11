/**
 * Vòng 63-mở-rộng — Tay đặt bình lên lưới + cụm guard §2.4 (gói
 * V63-MO-RONG-GOI-CODE.md, master kiểm chứng ĐẠT; code theo hàng đợi
 * MUSE-A-hang-doi-code-v79.md mục 2, lệnh user 17:37 triển khai tới V79
 * rồi rà soát).
 *
 * §1 hint trượt lưới: lệch (0,05, 0,15] m → đáp bàn + đúng 1 hint mỗi lần
 *    buông (buông lần 2 → hint lại); đúng lưới → dock, không hint; xa
 *    > 0,15 m → không hint; không có lưới → không hint; R10 đáp bàn trong
 *    dải → vẫn hint (D-14); vật ngoài danh sách snap (nhiệt kế) → không hint.
 * §2 ba trường hợp biên + hint bestD: buông cao ~0,30 m dock mặt lưới;
 *    buông thấp hơn mặt lưới snap lên 0,093; place vs release (drift nhẹ
 *    không đẩy cốc ra khỏi 5 cm); chụm lại < 300 ms ngoài 20 cm → không
 *    cầm lại + hint handRegrabTooFar; trong 20 cm → cầm lại, không hint.
 * §3 cắm nhiệt kế: THM → BKR trên lưới → verdict inside-vessel → dock →
 *    guard s1c pass; lệch > 0,105 m → không dock, s1c fail.
 * §4 cụm guard QĐ-36: s2 kiểm lại stack (key phương án (1) tái dùng
 *    s1h/s1i/s1j), s3f cốc còn trên lưới trước s3c, s3d biên 21,99/22 s,
 *    đếm tap bị từ chối + lastKey, khóa preset 3 mode (grep 3 điểm gọi +
 *    fixture T không nhảy 100 / recordedTimeS = 0), rename đĩa 0/3.
 * §5 khóa + hồi quy chung: guard s1 không đổi, hằng ngưỡng (dải 0,15 ghi
 *    chưa chốt), i18n vi/en đồng bộ + translateFn giải được guard.*,
 *    chunk chính thật < trần cứng 1.048.576 B (chưa build → FAIL kèm
 *    chỉ dẫn, không bỏ qua lặng).
 *
 * Số tay thật D-18/D-19/D-20 + M8-WF11: CHƯA ĐO — script này chỉ khóa
 * hành vi bằng harness (đo buổi GĐ-B 1 sau V64 + đợt rà soát sau V79).
 * Bump QĐ-39 chưa thực thi tại thời điểm code (battery 147/150, QĐ-31
 * chờ user chốt) — code theo lệnh triển khai tới V79; bump là thay đổi
 * riêng, không nhét vào patch V63 (gói §1D).
 *
 * Chạy: npx tsx scripts/verify-vong63-wf11-tay-luoi.ts
 * (chunk §5 cần dist mới: chạy vite build trước.)
 */
import * as fs from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { checkWf11HeatingStack } from '../src/experiments/wf11HeatingStack';
import {
  getWf11TapRejectionCount,
  getWf11TapRejectionLastKey,
  recordWf11TapRejection,
  startMouseInterventionSession,
} from '../src/experiments/mouseIntervention';
import {
  applyHandEvent,
  applyPositionPatch,
  applySlotPatch,
  createHandSessionState,
  findNearestHandTarget,
  HAND_MISS_GAUZE_BAND_MAX_M,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionEffect,
  HandSessionState,
} from '../src/hand-tracking/handSession';
import {
  GAUZE_SNAP_XZ_THRESHOLD_M,
  GAUZE_SURFACE_Y_M,
} from '../src/three-runtime/gauzeSnap';
import {
  checkHandRedock,
  HAND_REDOCK_VESSEL_RADIUS_M,
} from '../src/hand-tracking/handRedockCheck';
import { HAND_REGRAB_WINDOW_MS, releaseDrift } from '../src/hand-tracking/handMath';
import type { BenchPoint } from '../src/hand-tracking/handMath';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';
import type { AssetDefinition, SceneInstance } from '../src/domain/types';
import {
  translate,
  ensureViTableLoaded,
  ensureEnTableLoaded,
} from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = '') {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

const EARTH_G = 9.80665;
const BKR = 'OL3D-EQP-BKR-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const THM = 'OL3D-EQP-THM-0001';
const STW = 'OL3D-EQP-STW-0001';
const GRD_POS: [number, number, number] = [0.3, 0, 0.1];
const ARCHETYPE: Record<string, string> = {
  [GRD]: 'wire-gauze',
  [BKR]: 'beaker-250',
  [ALC]: 'alcohol-burner',
  [THM]: 'thermometer',
  [STW]: 'digital-stopwatch',
};
const FOOTPRINTS: Record<string, { halfX: number; halfZ: number }> = {
  [GRD]: { halfX: 0.048, halfZ: 0.048 },
  [BKR]: { halfX: 0.0375, halfZ: 0.0375 },
  [ALC]: { halfX: 0.0425, halfZ: 0.0425 },
  [THM]: { halfX: 0.0125, halfZ: 0.0125 },
};
const BBOX: Record<string, { width: number; depth: number; height: number }> = {
  [GRD]: { width: 0.096, depth: 0.096, height: 0.1 },
  [BKR]: { width: 0.075, depth: 0.075, height: 0.1 },
  [ALC]: { width: 0.085, depth: 0.085, height: 0.1 },
  [THM]: { width: 0.025, depth: 0.025, height: 0.2 },
};

function mkInst(
  instanceId: string,
  assetId: string,
  pos: [number, number, number],
  slot = 'bench',
  extraState: Record<string, unknown> = {},
  visible = true,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible,
    locked: false,
    labelVisible: false,
    instanceState: {
      attachmentSlot: slot as SceneInstance['instanceState']['attachmentSlot'],
      attachedToInstanceId: null,
      ...extraState,
    },
  };
}
function fakeAsset(assetId: string): AssetDefinition | undefined {
  if (!ARCHETYPE[assetId]) return undefined;
  return {
    geometry: { boundingBoxM: { ...(BBOX[assetId] ?? { width: 0.075, depth: 0.075, height: 0.1 }) } },
  } as unknown as AssetDefinition;
}
function mkCtx(
  instances: SceneInstance[],
  nowMs: number,
  extra?: Partial<HandSessionContext>,
): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set([BKR, THM, ALC, GRD]),
    getAsset: fakeAsset,
    gravityMps2: EARTH_G,
    nowMs,
    resolveArchetype: (inst) => ARCHETYPE[inst.assetId],
    resolveFootprint: (inst) => FOOTPRINTS[inst.assetId],
    selectedInstanceId: null,
    translateFn: (key, params) => translate('vi', key, params),
    displayNameOf: (id) => id ?? '',
    ...extra,
  };
}
const point = (x: number, z: number, heightM: number): BenchPoint => ({ x, z, heightM });

/** Fake App tối thiểu: áp commit-position/slot/dock tuần tự như App thật. */
class FakeApp {
  instances: SceneInstance[];
  state: HandSessionState = createHandSessionState();
  allEffects: HandSessionEffect[] = [];
  constructor(instances: SceneInstance[]) {
    this.instances = instances.map((i) => ({
      ...i,
      transform: { ...i.transform, positionM: [...i.transform.positionM] as [number, number, number], rotationRad: [...i.transform.rotationRad] as [number, number, number] },
      instanceState: { ...i.instanceState },
    }));
  }
  applyEffects(effects: HandSessionEffect[]): void {
    for (const fx of effects) {
      this.allEffects.push(fx);
      if (fx.kind === 'commit-position') {
        this.instances = applyPositionPatch(this.instances, fx.instanceId, fx.positionM);
      } else if (fx.kind === 'commit-slot') {
        this.instances = applySlotPatch(this.instances, fx.instanceId, fx.slot);
      } else if (fx.kind === 'dock') {
        this.instances = this.instances.map((inst) =>
          inst.instanceId === fx.instanceId
            ? {
                ...inst,
                transform: { ...inst.transform, positionM: fx.positionM },
                instanceState: {
                  ...inst.instanceState,
                  attachmentSlot: fx.slot as SceneInstance['instanceState']['attachmentSlot'],
                  attachedToInstanceId: fx.targetInstanceId,
                },
              }
            : inst,
        );
      }
    }
  }
  dispatch(event: HandEvent, nowMs: number, extra?: Partial<HandSessionContext>): void {
    const r = applyHandEvent(this.state, event, mkCtx(this.instances, nowMs, extra));
    this.state = r.state;
    this.applyEffects(r.effects);
  }
  /** Tick rơi tới khi landed (tối đa ~3 s mô phỏng). */
  runDrop(startMs: number): void {
    let t = startMs;
    for (let i = 0; i < 200 && Object.keys(this.state.drops).length > 0; i++) {
      t += 16;
      const r = stepHandDrop(this.state, mkCtx(this.instances, t));
      this.state = r.state;
      this.applyEffects(r.effects);
    }
  }
  find(instanceId: string): SceneInstance | undefined {
    return this.instances.find((i) => i.instanceId === instanceId);
  }
  notifyMessages(): string[] {
    return this.allEffects.filter((e) => e.kind === 'notify').map((e) => (e as { message: string }).message);
  }
  dockFx(): HandSessionEffect[] {
    return this.allEffects.filter((e) => e.kind === 'dock');
  }
}

const MISS_MSG = translate('vi', 'guard.wf11.handMissGauze');
const REGRAB_MSG = translate('vi', 'layout.handRegrabTooFar');
const COMMON_MSG = 'Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi chụm lại';

/** Cầm vật rồi buông/đặt tại điểm thả, chạy vòng rơi tới landed. */
function dropVessel(opts: {
  assetId?: string;
  releaseX: number;
  releaseZ?: number;
  heightM?: number;
  velocity?: { x: number; y: number; z: number };
  place?: boolean;
  withGauze?: boolean;
  extra?: SceneInstance[];
}): FakeApp {
  const assetId = opts.assetId ?? BKR;
  const vesselId = `fx-${assetId}`;
  const rz = opts.releaseZ ?? GRD_POS[2];
  const h = opts.heightM ?? 0.2;
  const instances: SceneInstance[] = [];
  if (opts.withGauze !== false) instances.push(mkInst('fx-grd', GRD, [...GRD_POS]));
  instances.push(mkInst(vesselId, assetId, [opts.releaseX, h, rz]));
  if (opts.extra) instances.push(...opts.extra);
  const app = new FakeApp(instances);
  app.dispatch({ type: 'grab', point: point(opts.releaseX, rz, h) }, 1000);
  if (opts.place) {
    app.dispatch({ type: 'place', point: point(opts.releaseX, rz, h) }, 1100);
  } else {
    app.dispatch(
      { type: 'release', point: point(opts.releaseX, rz, h), velocity: opts.velocity ?? { x: 0, y: 0, z: 0 } },
      1100,
    );
  }
  app.runDrop(1100);
  return app;
}
function finalDistToGauze(app: FakeApp, vesselId: string): number {
  const v = app.find(vesselId)!;
  return Math.hypot(v.transform.positionM[0] - GRD_POS[0], v.transform.positionM[2] - GRD_POS[2]);
}

// ── §1: Hint trượt lưới ─────────────────────────────────────────────────────
console.log('--- §1: Hint trượt lưới (dải (0,05, 0,15] m) ---');
{
  const app06 = dropVessel({ releaseX: GRD_POS[0] + 0.06 });
  const v06 = app06.find(`fx-${BKR}`)!;
  const d06 = finalDistToGauze(app06, `fx-${BKR}`);
  check(
    v06.transform.positionM[1] === 0 && app06.dockFx().length === 0,
    '§1: lệch 0,06 m → đáp bàn y=0, không dock lưới',
    `y=${v06.transform.positionM[1]} dock=${app06.dockFx().length}`,
  );
  check(
    app06.notifyMessages().filter((m) => m === MISS_MSG).length === 1,
    '§1: lệch 0,06 m → đúng 1 hint trượt lưới (R10 đáp bàn vẫn hint — D-14)',
    `notify=${JSON.stringify(app06.notifyMessages())} dist=${d06.toFixed(3)}`,
  );
  check(
    d06 > GAUZE_SNAP_XZ_THRESHOLD_M && d06 <= HAND_MISS_GAUZE_BAND_MAX_M,
    '§1: vị trí đáp cuối lệch 0,06 nằm trong dải hint (R10 lái tới chỗ trống vẫn trong dải)',
    `dist=${d06.toFixed(3)}`,
  );

  const app10 = dropVessel({ releaseX: GRD_POS[0] + 0.1 });
  check(
    app10.notifyMessages().filter((m) => m === MISS_MSG).length === 1,
    '§1: lệch 0,10 m → đúng 1 hint trượt lưới',
    `notify=${JSON.stringify(app10.notifyMessages())} dist=${finalDistToGauze(app10, `fx-${BKR}`).toFixed(3)}`,
  );

  const app15 = dropVessel({ releaseX: GRD_POS[0] - 0.15 });
  const d15 = finalDistToGauze(app15, `fx-${BKR}`);
  check(
    app15.notifyMessages().filter((m) => m === MISS_MSG).length === 1 && d15 <= HAND_MISS_GAUZE_BAND_MAX_M + 1e-9,
    '§1: lệch biên 0,15 m → vẫn hint (biên trên gồm)',
    `dist=${d15.toFixed(4)} notify=${JSON.stringify(app15.notifyMessages())}`,
  );

  const appDock = dropVessel({ releaseX: GRD_POS[0] + 0.02 });
  const dockFx = appDock.dockFx();
  check(
    dockFx.length === 1 && (dockFx[0] as { slot: string }).slot === 'on-gauze' && appDock.notifyMessages().filter((m) => m === MISS_MSG).length === 0,
    '§1: đúng lưới (lệch 0,02 m) → dock on-gauze, không hint',
    `dock=${JSON.stringify(dockFx)} notify=${JSON.stringify(appDock.notifyMessages())}`,
  );

  const appFar = dropVessel({ releaseX: GRD_POS[0] + 0.2 });
  check(
    appFar.notifyMessages().filter((m) => m === MISS_MSG).length === 0 && appFar.dockFx().length === 0,
    '§1: xa 0,20 m (> 0,15) → không hint, đáp bàn',
    `notify=${JSON.stringify(appFar.notifyMessages())} dist=${finalDistToGauze(appFar, `fx-${BKR}`).toFixed(3)}`,
  );

  const appNoGauze = dropVessel({ releaseX: GRD_POS[0] + 0.1, withGauze: false });
  check(
    appNoGauze.notifyMessages().filter((m) => m === MISS_MSG).length === 0,
    '§1: không có lưới trên bàn → không hint',
    `notify=${JSON.stringify(appNoGauze.notifyMessages())}`,
  );

  // Buông lần 2 → hint lại (hint phát ở tick landed duy nhất mỗi lần buông).
  const app2 = dropVessel({ releaseX: GRD_POS[0] + 0.1 });
  const landed = app2.find(`fx-${BKR}`)!;
  const lx = landed.transform.positionM[0];
  const lz = landed.transform.positionM[2];
  app2.dispatch({ type: 'grab', point: point(lx, lz, 0) }, 5000);
  app2.dispatch({ type: 'release', point: point(GRD_POS[0] + 0.1, GRD_POS[2], 0.2), velocity: { x: 0, y: 0, z: 0 } }, 5100);
  app2.runDrop(5100);
  check(
    app2.notifyMessages().filter((m) => m === MISS_MSG).length === 2,
    '§1: buông lần 2 trong dải → hint lại (tổng 2 hint, 1 mỗi lần buông)',
    `notify=${JSON.stringify(app2.notifyMessages())}`,
  );

  const appThm = dropVessel({ assetId: THM, releaseX: GRD_POS[0] + 0.1 });
  check(
    appThm.notifyMessages().filter((m) => m === MISS_MSG).length === 0,
    '§1: nhiệt kế (ngoài GAUZE_SNAP_VESSEL_ARCHETYPES) trong dải → không hint',
    `notify=${JSON.stringify(appThm.notifyMessages())}`,
  );
}

// ── §2: Ba trường hợp biên + hint bestD ─────────────────────────────────────
console.log('--- §2: Biên (cao/thấp/place-release) + hint bestD ---');
{
  const appHigh = dropVessel({ releaseX: GRD_POS[0], heightM: 0.3 });
  const vHigh = appHigh.find(`fx-${BKR}`)!;
  check(
    appHigh.dockFx().length === 1 && Math.abs(vHigh.transform.positionM[1] - GAUZE_SURFACE_Y_M) < 1e-9 && vHigh.instanceState.attachmentSlot === 'on-gauze',
    '§2(a): buông từ cao 0,30 m đúng lưới → dock on-gauze, y = 0,093',
    `y=${vHigh.transform.positionM[1]} slot=${vHigh.instanceState.attachmentSlot}`,
  );

  const appLow = dropVessel({ releaseX: GRD_POS[0], heightM: 0.02 });
  const vLow = appLow.find(`fx-${BKR}`)!;
  check(
    appLow.dockFx().length === 1 && Math.abs(vLow.transform.positionM[1] - GAUZE_SURFACE_Y_M) < 1e-9,
    '§2(b): buông thấp hơn mặt lưới (0,02 m) → snap lên 0,093, dock, không xuyên/kẹt',
    `y=${vLow.transform.positionM[1]} dock=${appLow.dockFx().length}`,
  );

  const drift = releaseDrift(0.02, 0, 0.2, 0, EARTH_G);
  check(
    0.03 + Math.abs(drift.driftX) < GAUZE_SNAP_XZ_THRESHOLD_M,
    '§2(c): drift quán tính nhẹ (vx=0,02) từ lệch 0,03 m → điểm dự đoán vẫn < 0,05 m',
    `driftX=${drift.driftX.toFixed(4)}`,
  );
  const appRel = dropVessel({ releaseX: GRD_POS[0] + 0.03, velocity: { x: 0.02, y: 0, z: 0 } });
  check(
    appRel.dockFx().length === 1,
    '§2(c): release nhẹ sát lưới → vẫn dock (drift không đẩy ra khỏi 5 cm)',
    `dock=${appRel.dockFx().length} dist=${finalDistToGauze(appRel, `fx-${BKR}`).toFixed(3)}`,
  );
  const appPlace = dropVessel({ releaseX: GRD_POS[0] + 0.03, place: true });
  check(
    appPlace.dockFx().length === 1,
    '§2(c): place (vận tốc 0) sát lưới → dock như release',
    `dock=${appPlace.dockFx().length}`,
  );

  // bestD: vật vừa buông ở xa tay (> 0,20 m), chụm lại < 300 ms.
  const farVessel = mkInst('fx-far', BKR, [0.4, 0, 0.1]);
  const nearVessel = mkInst('fx-near', BKR, [0.1, 0, 0.1]);
  const stFar: HandSessionState = { ...createHandSessionState(), lastReleased: { instanceId: 'fx-far', atMs: 1000 } };
  const rFar = applyHandEvent(stFar, { type: 'grab', point: point(0, 0.1, 0) }, mkCtx([farVessel], 1100));
  check(
    rFar.state.grab === null && rFar.effects.some((e) => e.kind === 'notify' && e.message === REGRAB_MSG),
    '§2: chụm lại < 300 ms, vật ngoài 20 cm → không cầm lại + hint handRegrabTooFar',
    `fx=${JSON.stringify(rFar.effects)}`,
  );
  const rStale = applyHandEvent(stFar, { type: 'grab', point: point(0, 0.1, 0) }, mkCtx([farVessel], 1000 + HAND_REGRAB_WINDOW_MS + 100));
  check(
    rStale.effects.some((e) => e.kind === 'notify' && e.message === COMMON_MSG),
    '§2: chụm lại sau cửa sổ 300 ms → câu chung chung cũ (không hint bestD)',
    `fx=${JSON.stringify(rStale.effects)}`,
  );
  const stNear: HandSessionState = { ...createHandSessionState(), lastReleased: { instanceId: 'fx-near', atMs: 1000 } };
  const rNear = applyHandEvent(stNear, { type: 'grab', point: point(0, 0.1, 0) }, mkCtx([nearVessel], 1100));
  check(
    rNear.state.grab?.instanceId === 'fx-near' && !rNear.effects.some((e) => e.kind === 'notify' && e.message === REGRAB_MSG),
    '§2: vật trong 20 cm → cầm lại được, không hint bestD',
    `grab=${rNear.state.grab?.instanceId}`,
  );
  check(
    findNearestHandTarget([mkInst('fx-21', BKR, [0.21, 0, 0.1])], 0, 0.1, 0, new Set(), null, 0) === null &&
      findNearestHandTarget([mkInst('fx-19', BKR, [0.19, 0, 0.1])], 0, 0.1, 0, new Set(), null, 0)?.instanceId === 'fx-19',
    '§2: bestD giữ 0,20 m (0,21 → null, 0,19 → cầm được) — không nới bestD',
  );
}

// ── §3: Cắm nhiệt kế (redock) ───────────────────────────────────────────────
console.log('--- §3: Cắm nhiệt kế vào cốc trên lưới ---');
{
  const bkrOnGauze = mkInst('fx-bkr', BKR, [GRD_POS[0], GAUZE_SURFACE_Y_M, GRD_POS[2]], 'on-gauze', { attachedToInstanceId: 'fx-grd' });
  const verdict = checkHandRedock({
    heldInstanceId: 'fx-thm',
    dropX: GRD_POS[0],
    dropZ: GRD_POS[2],
    heightM: 0.2,
    heldKind: 'equipment',
    heldArchetype: 'thermometer',
    heldCanSubmerge: false,
    heldBboxWidthMm: 25,
    heldBboxDepthMm: 25,
    targets: [{ instanceId: 'fx-bkr', archetype: 'beaker-250', x: GRD_POS[0], z: GRD_POS[2], rotationRadY: 0, visible: true, shelved: false }],
  });
  check(
    verdict?.slot === 'inside-vessel' && verdict?.targetInstanceId === 'fx-bkr',
    '§3: THM thả đúng tâm BKR trên lưới → verdict inside-vessel',
    `verdict=${JSON.stringify(verdict)}`,
  );
  const verdictFar = checkHandRedock({
    heldInstanceId: 'fx-thm',
    dropX: GRD_POS[0] + HAND_REDOCK_VESSEL_RADIUS_M + 0.02,
    dropZ: GRD_POS[2],
    heightM: 0.2,
    heldKind: 'equipment',
    heldArchetype: 'thermometer',
    heldCanSubmerge: false,
    heldBboxWidthMm: 25,
    heldBboxDepthMm: 25,
    targets: [{ instanceId: 'fx-bkr', archetype: 'beaker-250', x: GRD_POS[0], z: GRD_POS[2], rotationRadY: 0, visible: true, shelved: false }],
  });
  check(verdictFar === null, '§3: THM lệch > 0,105 m → không verdict dock', `verdict=${JSON.stringify(verdictFar)}`);

  // Đường tay đầy đủ: App hỏi verdict trước, đưa vào ctx.dropVerdicts.
  const app = new FakeApp([
    mkInst('fx-grd', GRD, [...GRD_POS]),
    bkrOnGauze,
    mkInst('fx-thm', THM, [GRD_POS[0], 0.2, GRD_POS[2]]),
  ]);
  app.dispatch({ type: 'grab', point: point(GRD_POS[0], GRD_POS[2], 0.2) }, 1000);
  app.dispatch(
    { type: 'release', point: point(GRD_POS[0], GRD_POS[2], 0.2), velocity: { x: 0, y: 0, z: 0 } },
    1100,
    { dropVerdicts: { cylinder: null, redock: verdict } },
  );
  app.runDrop(1100);
  const thm = app.find('fx-thm')!;
  check(
    thm.instanceState.attachedToInstanceId === 'fx-bkr' && thm.instanceState.attachmentSlot === 'inside-vessel',
    '§3: buông THM có verdict → dock inside-vessel (attachedToInstanceId + slot)',
    `state=${JSON.stringify(thm.instanceState)}`,
  );
  const guard1 = EXPERIMENT_WORKFLOWS['WF-11'].steps.find((s) => s.stepIndex === 1)!.validationGuard;
  const fullStack: SceneInstance[] = [
    mkInst('fx-grd', GRD, [...GRD_POS]),
    mkInst('fx-bkr', BKR, [GRD_POS[0], GAUZE_SURFACE_Y_M, GRD_POS[2]], 'on-gauze', { attachedToInstanceId: 'fx-grd' }),
    mkInst('fx-alc', ALC, [GRD_POS[0], 0, GRD_POS[2]]),
    thm,
  ];
  const g1 = guard1(fullStack);
  check(g1.isPassed && g1.reasonKey === 'guard.wf11.s1k', '§3: stack đủ + THM đã dock → guard s1 pass (s1c xanh)', `g=${JSON.stringify(g1)}`);
  const thmBench = mkInst('fx-thm', THM, [0, 0, 0.1]);
  const g1Fail = guard1([fullStack[0], fullStack[1], fullStack[2], thmBench]);
  check(!g1Fail.isPassed && g1Fail.reasonKey === 'guard.wf11.s1c', '§3: THM chưa dock → guard s1 fail s1c', `g=${JSON.stringify(g1Fail)}`);
}

// ── §4: Cụm guard QĐ-36 ─────────────────────────────────────────────────────
console.log('--- §4: Cụm guard s2/s3f/s3d + đếm tap + preset + rename ---');
{
  const guard2 = EXPERIMENT_WORKFLOWS['WF-11'].steps.find((s) => s.stepIndex === 2)!.validationGuard;
  const guard3 = EXPERIMENT_WORKFLOWS['WF-11'].steps.find((s) => s.stepIndex === 3)!.validationGuard;
  function stackFx(opts: {
    bkrY?: number;
    bkrDx?: number;
    alcDx?: number;
    lit?: boolean;
    temp?: number;
    t?: number;
    withBkr?: boolean;
    withGrd?: boolean;
    withAlc?: boolean;
  } = {}): SceneInstance[] {
    const out: SceneInstance[] = [];
    if (opts.withGrd !== false) out.push(mkInst('fx-grd', GRD, [...GRD_POS]));
    if (opts.withBkr !== false)
      out.push(mkInst('fx-bkr', BKR, [GRD_POS[0] + (opts.bkrDx ?? 0), opts.bkrY ?? GAUZE_SURFACE_Y_M, GRD_POS[2]], 'on-gauze', { attachedToInstanceId: 'fx-grd' }));
    if (opts.withAlc !== false)
      out.push(mkInst('fx-alc', ALC, [GRD_POS[0] + (opts.alcDx ?? 0), 0, GRD_POS[2]], 'bench', { isFlameLit: opts.lit ?? true, isHeating: opts.lit ?? true }));
    out.push(mkInst('fx-thm', THM, [GRD_POS[0], 0.12, GRD_POS[2]], 'inside-vessel', { attachedToInstanceId: 'fx-bkr', temperatureC: opts.temp ?? 100 }));
    out.push(mkInst('fx-stw', STW, [0, 0, 0.2], 'bench', { recordedTimeS: opts.t ?? 30 }));
    return out;
  }

  const s2Lamp = guard2(stackFx({ alcDx: 0.09 }));
  check(!s2Lamp.isPassed && s2Lamp.reasonKey === 'guard.wf11.s1j', '§4 s2: đèn lệch 0,09 m (≥ 0,08) + lửa cháy → fail s1j (slot s2d, key (1))', `g=${JSON.stringify(s2Lamp)}`);
  const s2Y = guard2(stackFx({ bkrY: 0 }));
  check(!s2Y.isPassed && s2Y.reasonKey === 'guard.wf11.s1h', '§4 s2: cốc y=0 (trên bàn) → fail s1h (slot s2e)', `g=${JSON.stringify(s2Y)}`);
  const s2Xz = guard2(stackFx({ bkrDx: 0.06 }));
  check(!s2Xz.isPassed && s2Xz.reasonKey === 'guard.wf11.s1i', '§4 s2: cốc lệch XZ 0,06 m → fail s1i (slot s2e)', `g=${JSON.stringify(s2Xz)}`);
  const s2NoBkr = guard2(stackFx({ withBkr: false }));
  check(!s2NoBkr.isPassed && s2NoBkr.reasonKey === 'guard.wf11.s1a', '§4 s2: thiếu cốc → fail s1a (trục thiếu đồ)', `g=${JSON.stringify(s2NoBkr)}`);
  const s2NoGrd = guard2(stackFx({ withGrd: false }));
  check(!s2NoGrd.isPassed && s2NoGrd.reasonKey === 'guard.wf11.s1g', '§4 s2: thiếu kiềng+lưới → fail s1g', `g=${JSON.stringify(s2NoGrd)}`);
  const s2Unlit = guard2(stackFx({ lit: false }));
  check(!s2Unlit.isPassed && s2Unlit.reasonKey === 'guard.wf11.s2c', '§4 s2: stack đủ, chưa lửa → fail s2c (kỳ vọng hậu-V63)', `g=${JSON.stringify(s2Unlit)}`);
  const s2Pass = guard2(stackFx({}));
  check(s2Pass.isPassed && s2Pass.reasonKey === 'guard.wf11.s2b', '§4 s2: stack đủ + lửa → pass s2b', `g=${JSON.stringify(s2Pass)}`);
  check(
    checkWf11HeatingStack(stackFx({ alcDx: 0.09 })).ok === false,
    '§4: predicate stack dùng chung vẫn fail đèn lệch (s2 và handler cùng 1 nguồn)',
  );

  const s3Off = guard3(stackFx({ bkrY: 0, temp: 100, t: 30 }));
  check(!s3Off.isPassed && s3Off.reasonKey === 'guard.wf11.s1h', '§4 s3f: cốc rời lưới (y=0) + T=100 → fail s1h, không pass (kiểm trước s3c)', `g=${JSON.stringify(s3Off)}`);
  const s3Xz = guard3(stackFx({ bkrDx: 0.06, temp: 100, t: 30 }));
  check(!s3Xz.isPassed && s3Xz.reasonKey === 'guard.wf11.s1i', '§4 s3f: cốc lệch XZ 0,06 → fail s1i', `g=${JSON.stringify(s3Xz)}`);
  const s3NoGrd = guard3(stackFx({ withGrd: false, temp: 100, t: 30 }));
  check(!s3NoGrd.isPassed && s3NoGrd.reasonKey === 'guard.wf11.s1g', '§4 s3f: thiếu lưới → fail s1g', `g=${JSON.stringify(s3NoGrd)}`);
  const s3Cold = guard3(stackFx({ temp: 50, t: 30 }));
  check(!s3Cold.isPassed && s3Cold.reasonKey === 'guard.wf11.s3c', '§4 s3: cốc trên lưới + T=50 → fail s3c (s3f pass rồi mới đọc T)', `g=${JSON.stringify(s3Cold)}`);
  const s3Unlit = guard3(stackFx({ lit: false, bkrY: 0, temp: 100, t: 30 }));
  check(!s3Unlit.isPassed && s3Unlit.reasonKey === 'guard.wf11.s3a', '§4 s3: đèn tắt → fail s3a trước s3f (thứ tự s3a → s3f → s3c)', `g=${JSON.stringify(s3Unlit)}`);
  const s3dLo = guard3(stackFx({ temp: 100, t: 21.99 }));
  check(!s3dLo.isPassed && s3dLo.reasonKey === 'guard.wf11.s3d', '§4 s3d: t = 21,99 s → fail s3d (ngưỡng 22 s tạm)', `g=${JSON.stringify(s3dLo)}`);
  const s3dHi = guard3(stackFx({ temp: 100, t: 22 }));
  check(s3dHi.isPassed && s3dHi.reasonKey === 'guard.wf11.s3e', '§4 s3d: t = 22 s → pass s3e', `g=${JSON.stringify(s3dHi)}`);

  startMouseInterventionSession('WF-11');
  check(getWf11TapRejectionCount() === 0 && getWf11TapRejectionLastKey() === null, '§4 tap: phiên mới → đếm 0, lastKey null');
  recordWf11TapRejection('guard.wf11.s1i');
  check(getWf11TapRejectionCount() === 1 && getWf11TapRejectionLastKey() === 'guard.wf11.s1i', '§4 tap: từ chối 1 lần → đếm 1, lastKey = key đầu tiên fail');
  recordWf11TapRejection('guard.wf11.s1j');
  check(getWf11TapRejectionCount() === 2 && getWf11TapRejectionLastKey() === 'guard.wf11.s1j', '§4 tap: từ chối lần 2 → đếm 2, lastKey cập nhật');
  startMouseInterventionSession('WF-11');
  check(getWf11TapRejectionCount() === 0, '§4 tap: startWorkflow mới → đếm reset 0 (luồng chuẩn M8 đếm === 0)');
  const appSrc = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const recIdx = appSrc.indexOf('recordWf11TapRejection(stack.reasonKey)');
  const notifyIdx = appSrc.indexOf("notify(`${stack.reasonVi} — ${stack.hintVi}`, 'error')");
  check(recIdx > 0 && notifyIdx > recIdx, '§4 tap: App ghi đếm ngay trước notify ở nhánh từ chối (wiring tĩnh)', `rec=${recIdx} notify=${notifyIdx}`);

  const presetCalls = (appSrc.match(/placeThermalBenchIfOnShelf\(prev\.instances/g) ?? []).length;
  check(presetCalls === 3, '§4 preset QĐ-45: đúng 3 điểm gọi placeThermalBenchIfOnShelf (3 mode trong handler chuyển bước)', `calls=${presetCalls}`);
  const handSrc = fs.readFileSync(new URL('../src/hand-tracking/handSession.ts', import.meta.url), 'utf8');
  check(!handSrc.includes('placeThermalBenchIfOnShelf'), '§4 preset: đường tay (handSession) không gọi preset — nhiệt chỉ tăng bởi tick/solver');
  const s3Preset = guard3(stackFx({ temp: 25, t: 0 }));
  check(!s3Preset.isPassed && s3Preset.reasonKey === 'guard.wf11.s3c', '§4 preset: T=25 chưa đun → s3c fail (T không nhảy thẳng 100)', `g=${JSON.stringify(s3Preset)}`);
  const s3NoStart = guard3(stackFx({ temp: 100, t: 0 }));
  check(!s3NoStart.isPassed && s3NoStart.reasonKey === 'guard.wf11.s3d', '§4 preset: recordedTimeS = 0 trước Bắt đầu → s3d fail dù T=100', `g=${JSON.stringify(s3NoStart)}`);

  const vpSrc = fs.readFileSync(new URL('../src/three-runtime/LabViewport3D.tsx', import.meta.url), 'utf8');
  const allSrc = appSrc + vpSrc + handSrc;
  check(
    (allSrc.match(/toggle-burner-flame/g) ?? []).length === 0 && (allSrc.match(/toggle-dish-flame/g) ?? []).length === 3,
    '§4 rename: toggle-burner-flame = 0, toggle-dish-flame = 3 (union + dispatch + nhánh App)',
    `old=${(allSrc.match(/toggle-burner-flame/g) ?? []).length} new=${(allSrc.match(/toggle-dish-flame/g) ?? []).length}`,
  );
}

// ── §5: Khóa + hồi quy chung ────────────────────────────────────────────────
console.log('--- §5: Khóa s1 + hằng + i18n + chunk ---');
{
  const guard1 = EXPERIMENT_WORKFLOWS['WF-11'].steps.find((s) => s.stepIndex === 1)!.validationGuard;
  const base: SceneInstance[] = [
    mkInst('fx-grd', GRD, [...GRD_POS]),
    mkInst('fx-bkr', BKR, [GRD_POS[0], GAUZE_SURFACE_Y_M, GRD_POS[2]], 'on-gauze', { attachedToInstanceId: 'fx-grd' }),
    mkInst('fx-alc', ALC, [GRD_POS[0], 0, GRD_POS[2]]),
    mkInst('fx-thm', THM, [GRD_POS[0], 0.12, GRD_POS[2]], 'inside-vessel', { attachedToInstanceId: 'fx-bkr' }),
  ];
  check(guard1(base).reasonKey === 'guard.wf11.s1k', '§5 s1 không đổi: stack đủ → s1k pass');
  check(guard1(base.filter((i) => i.assetId !== THM)).reasonKey === 'guard.wf11.s1b', '§5 s1 không đổi: thiếu nhiệt kế → s1b');
  const thmOut = base.map((i) => (i.assetId === THM ? mkInst('fx-thm', THM, [0, 0, 0.1]) : i));
  check(guard1(thmOut).reasonKey === 'guard.wf11.s1c', '§5 s1 không đổi: nhiệt kế chưa cắm → s1c');

  check(HAND_MISS_GAUZE_BAND_MAX_M === 0.15, '§5 hằng: dải trượt gần biên trên = 0,15 m');
  check(GAUZE_SNAP_XZ_THRESHOLD_M === 0.05 && GAUZE_SURFACE_Y_M === 0.093, '§5 hằng: snap 0,05 m / mặt lưới 0,093 m không đổi');
  check(HAND_REGRAB_WINDOW_MS === 300, '§5 hằng: cửa sổ cầm lại 300 ms không đổi');
  const handSrc = fs.readFileSync(new URL('../src/hand-tracking/handSession.ts', import.meta.url), 'utf8');
  check(handSrc.includes('CHƯA CHỐT') && handSrc.includes('HAND_MISS_GAUZE_BAND_MAX_M'), '§5: hằng dải 0,15 ghi rõ chưa chốt (D-18) trong code');
  const wfSrc = fs.readFileSync(new URL('../src/experiments/ExperimentWorkflows.ts', import.meta.url), 'utf8');
  check(wfSrc.includes('t < 22') && !wfSrc.includes('t < 18') && wfSrc.includes('106 s TẠM C1'), '§5 s3d: ngưỡng 22 s + thế hệ 18→22→106 ghi trong comment, không còn t < 18');

  check(MISS_MSG.length > 0 && MISS_MSG !== 'guard.wf11.handMissGauze', '§5 i18n: translateFn giải được guard.wf11.handMissGauze (bước 0.7)', `msg=${MISS_MSG}`);
  check(translate('en', 'guard.wf11.handMissGauze') !== 'guard.wf11.handMissGauze', '§5 i18n: handMissGauze en có mặt');
  check(REGRAB_MSG.length > 0 && REGRAB_MSG !== 'layout.handRegrabTooFar' && translate('en', 'layout.handRegrabTooFar') !== 'layout.handRegrabTooFar', '§5 i18n: handRegrabTooFar vi+en đồng bộ');
  const s3dVi = translate('vi', 'guard.wf11.s3d', { p0: 100, p1: 10 });
  const s3dEn = translate('en', 'guard.wf11.s3d', { p0: 100, p1: 10 });
  check(s3dVi.includes('22 s') && !s3dVi.includes('18 s') && s3dEn.includes('22 s') && !s3dEn.includes('18 s'), '§5 i18n s3d: 22 s cả vi/en, không còn 18 s', `vi=${s3dVi}`);
  check(!MISS_MSG.includes('W') && !MISS_MSG.includes('22 s'), '§5 QĐ-44: hint trượt lưới không nhắc số W / "22 s"');

  const distDir = new URL('../dist/assets/', import.meta.url);
  let chunkBytes = -1;
  try {
    const indexFile = fs.readdirSync(distDir).find((f) => /^index-.*\.js$/.test(f));
    if (indexFile) chunkBytes = fs.statSync(new URL(indexFile, distDir)).size;
  } catch {
    chunkBytes = -1;
  }
  check(chunkBytes > 0 && chunkBytes < 1048576, '§5 chunk chính thật < trần cứng 1.048.576 B (chạy vite build trước nếu FAIL)', `chunk=${chunkBytes} B`);
  console.log(`  INFO: chunk chính = ${chunkBytes} B (trần cứng 1.048.576 B)`);
}

console.log(`\n=== V63: ${passed} PASS / ${failed} FAIL ===`);
if (failed > 0) process.exit(1);
