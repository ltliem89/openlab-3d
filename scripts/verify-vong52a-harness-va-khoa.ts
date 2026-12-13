/**
 * Vòng 52a — TÁCH TỪ scripts/verify-vong52-truc-quan-vat-ly.ts (§1+§2+§3+§5).
 *
 * Lý do tách (user duyệt 2026-12-04 ~16:52, "chia ngắn nhất có thể để
 * không chạy lại, từ đây về sau"; lệnh tách nhỏ mọi vòng dài 2026-12-06):
 * file gốc V52 chạy đủ §4 lồng tốn >24h (V51 >13h + V50 >6h + V49 ~3h40m
 * + ...), máy chủ khởi động lại (~2h/lần) luôn giết giữa chừng; tách thành
 * đoạn ngắn, mỗi đoạn checkpoint riêng trong battery — restart chỉ mất đúng
 * đoạn đang chạy dở.
 *
 * Đoạn này = phần NHANH của V52: §1 harness trực quan + vật lý (§1a G12 6,
 * §1b neo cầm 8, §1c substep 7, §1d G13 6, §1e nhiễu giữa đoạn 8, §1f trực
 * quan + A4 8 = 43 check), §2 khóa hằng số + nối dây tĩnh (19 check),
 * §3 runtime (5 check), §5 khóa doc V52 + GOAL/roadmap (16 check).
 * Tổng 83 check — KHỚP độc lập: V53 chạy V52 temp với V52_SKIP_S4=1 ra
 * đúng 83 (scripts/verify-vong53-con-tro-tay-dom.ts:526) + doc V52 §2
 * bảng đếm ghi 43+19+5+16 = 83.
 * §4 hồi quy (12 sub-run) nằm ở các đoạn 52b–52m, mỗi đoạn 1 sub-run.
 * Tổng 13 đoạn = 83 + 12×1 = 95 check, KHỚP đúng tổng file gốc
 * (doc V52 §2 bảng đếm: 95 check; §4 gốc: V51 109, V50 105, V49 94,
 * V48 64, V47 162, V46 96, V45 81, V44 66, V43 85, V26 126, V27 114,
 * i18n 260).
 *
 * Đoạn này KHÔNG chứa §4 nên KHÔNG cần cờ V52_SKIP_S4 (cờ đó chỉ có tác
 * dụng ở file gốc). Không check nào bị bỏ, không đổi ngưỡng nào.
 * Mọi check copy NGUYÊN VĂN từ file gốc (python theo số dòng, không gõ lại).
 * Chạy độc lập: npx tsx scripts/verify-vong52a-harness-va-khoa.ts
 * Thứ tự battery: theo tên file (52a → 52m), nằm giữa V51 và V53 sau khi
 * hoán đổi — xem kế hoạch hoán đổi V52 (coordinator lập riêng).
 * Thời gian ước tính: ~5 giây (ĐÃ ĐO: 5,2 s, 83/0 — gồm khởi động tsx).
 *
 * TRẠNG THÁI: CHƯA hoán đổi — file gốc vẫn giữ slot V52 của battery cho
 * tới khi main agent + user duyệt kế hoạch hoán đổi V52 (đổi tên file gốc
 * thành lưu trữ + cập nhật tổng battery + sửa các điểm tham chiếu §2/V53/V55).
 * KHÔNG tự hoán đổi.
 *
 * LƯU Ý CHO HOÁN ĐỔI (không sửa trong lần viết đoạn này): §2 batteryFiles
 * (dòng gốc 697–712) vẫn liệt kê file gốc V50/V51 — khi V50/V51 được tách
 * và file gốc retire, phải đổi 2 dòng đó sang 50a/51a (như tiền lệ
 * KE_HOACH_CHIA_V49.md §3), nếu không readFileSync sẽ throw vì file mất.
 */

import * as fs from 'node:fs';

import {
  applyGrabDelta,
  benchPointFromHand,
  HAND_DROP_GHOST_MS,
  HAND_DROP_MAX_SUBSTEP_S,
  HAND_RELEASE_CONFIRM_MS,
  handAvatarColorHex,
  heldVisualTarget,
  OneEuroFilter,
  stepHandPoint,
  HandIntentMachine,
} from '../src/hand-tracking/handMath';
import type { BenchPoint, Landmark } from '../src/hand-tracking/handMath';
import {
  applyHandEvent,
  applyPositionPatch,
  applyRotationPatch,
  applyIncidentAnglePatch,
  applySlotPatch,
  createHandSessionState,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionEffect,
  HandSessionState,
} from '../src/hand-tracking/handSession';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';
import type { SceneInstance } from '../src/domain/types';
import type { AssetDefinition } from '../src/domain/types';
const EARTH_G = 9.80665; // trọng trường chuẩn (mẫu V33: hằng cục bộ)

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
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}
function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}
function close(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

// ── Fixture chung (theo mẫu V26/V33/V49) ────────────────────────────────────
const P0: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
const P1: BenchPoint = { x: 0.05, z: 0.02, heightM: 0.12 };
const P2: BenchPoint = { x: 0.15, z: -0.06, heightM: 0.14 };
type Step = { t: number; hand: boolean; pose: 'open' | 'pinch' | 'fist' | 'other'; ratio: number; point: BenchPoint };
const runMachine = (steps: Step[]) => {
  const m = new HandIntentMachine();
  const emits: Array<{ type: string; point: BenchPoint; at: number }> = [];
  for (const s of steps) {
    const r = m.update({ hasHand: s.hand, pose: s.pose, pinchRatio: s.ratio, point: s.point, nowMs: s.t });
    for (const e of r.emits) emits.push({ type: e.type, point: e.point, at: s.t });
  }
  return { m, emits };
};
const open = (t: number, point = P0): Step => ({ t, hand: true, pose: 'open', ratio: 0.8, point });
const pinch = (t: number, point = P0): Step => ({ t, hand: true, pose: 'pinch', ratio: 0.2, point });
const noHand = (t: number): Step => ({ t, hand: false, pose: 'other', ratio: NaN, point: P0 });

const BKR = 'beaker-250ml';
const ARCHETYPE: Record<string, string> = { [BKR]: 'beaker' };
const BBOX: Record<string, { width: number; depth: number; height: number }> = {
  [BKR]: { width: 0.075, depth: 0.075, height: 0.1 },
};
function mkInst(
  instanceId: string,
  assetId: string,
  pos: [number, number, number],
  slot: string,
  attachedTo: string | null = null,
  visible = true,
  extraState: Record<string, unknown> = {},
  rotY = 0,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, rotY, 0], displayScale: [1, 1, 1] },
    visible,
    locked: false,
    labelVisible: false,
    instanceState: {
      attachmentSlot: slot as SceneInstance['instanceState']['attachmentSlot'],
      attachedToInstanceId: attachedTo,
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
    workflowAssetIds: new Set([BKR]),
    getAsset: fakeAsset,
    gravityMps2: EARTH_G,
    nowMs,
    resolveArchetype: (inst) => ARCHETYPE[inst.assetId],
    resolveFootprint: undefined,
    selectedInstanceId: null,
    translateFn: (key, params) => `${key}:${JSON.stringify(params ?? {})}`,
    displayNameOf: (id) => id ?? '',
    ...extra,
  };
}
/** Fake App tầng 2 (mẫu V33): giữ instances cục bộ, áp effects tuần tự. */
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
      } else if (fx.kind === 'commit-rotation') {
        this.instances = applyRotationPatch(this.instances, fx.instanceId, fx.yawRad);
      } else if (fx.kind === 'commit-incident-angle') {
        this.instances = applyIncidentAnglePatch(this.instances, fx.instanceId, fx.angleDeg);
      } else if (fx.kind === 'commit-slot') {
        this.instances = applySlotPatch(this.instances, fx.instanceId, fx.slot);
      }
    }
  }
  dispatchTick(events: HandEvent[], nowMs: number): void {
    const ctx = mkCtx(this.instances, nowMs);
    for (const e of events) {
      const r = applyHandEvent(this.state, e, ctx);
      this.state = r.state;
      this.applyEffects(r.effects);
    }
  }
  tickDrop(nowMs: number): HandSessionEffect[] {
    const r = stepHandDrop(this.state, mkCtx(this.instances, nowMs));
    this.state = r.state;
    this.applyEffects(r.effects);
    return r.effects;
  }
  find(instanceId: string): SceneInstance | undefined {
    return this.instances.find((i) => i.instanceId === instanceId);
  }
}

console.log('--- §1a: G12 — điểm buông ở CUỐI cửa sổ xác nhận ---');
{
  // Tay di chuyển TRONG cửa sổ xác nhận (t=500 ở P1, t=610 ở P2) →
  // điểm buông = P2 (cuối), không phải P1 (đầu — luật cũ + releaseStartPoint đã bỏ).
  const a = runMachine([noHand(0), open(100), pinch(200), pinch(300), pinch(360), pinch(400, P1), { t: 500, hand: true, pose: 'open', ratio: 0.6, point: P1 }, { t: 610, hand: true, pose: 'open', ratio: 0.6, point: P2 }]);
  check(
    a.emits.some((e) => e.type === 'release' && e.at === 610) && !a.emits.some((e) => e.type === 'release' && e.at === 500),
    'G12: release vẫn phát sau xác nhận 100 ms (t=610), không phát sớm ở t=500',
  );
  const ra = a.emits.find((e) => e.type === 'release');
  check(
    !!ra && approx(ra.point.x, P2.x) && approx(ra.point.z, P2.z) && !approx(ra.point.x, P1.x),
    'G12: điểm buông = điểm CUỐI cửa sổ xác nhận (P2), không phải lúc bắt đầu buông (P1)',
    ra ? `point=(${ra.point.x}, ${ra.point.z})` : 'không có release',
  );
  // Đối chứng đứng yên: tay không di chuyển trong cửa sổ → điểm buông = P1.
  const b = runMachine([noHand(0), open(100), pinch(200), pinch(360), { t: 400, hand: true, pose: 'open', ratio: 0.6, point: P1 }, { t: 510, hand: true, pose: 'open', ratio: 0.6, point: P1 }]);
  const rb = b.emits.find((e) => e.type === 'release');
  check(
    !!rb && approx(rb.point.x, P1.x) && approx(rb.point.z, P1.z),
    'G12 đối chứng: tay đứng yên trong cửa sổ → điểm buông = P1 (không đổi)',
  );
  // Buông gián đoạn: chụm lại giữa chừng rồi buông tiếp → chỉ 1 release,
  // đúng t=810, điểm = điểm cuối (P2).
  const c = runMachine([noHand(0), open(100), pinch(200), pinch(360), { t: 500, hand: true, pose: 'open', ratio: 0.6, point: P1 }, pinch(550, P1), { t: 700, hand: true, pose: 'open', ratio: 0.6, point: P1 }, { t: 750, hand: true, pose: 'open', ratio: 0.6, point: P1 }, { t: 810, hand: true, pose: 'open', ratio: 0.6, point: P2 }]);
  const rc = c.emits.filter((e) => e.type === 'release');
  check(
    rc.length === 1 && rc[0].at === 810 && approx(rc[0].point.x, P2.x) && approx(rc[0].point.z, P2.z),
    'G12 gián đoạn: chỉ 1 release, đúng t=810, điểm = P2 (cuối lần xác nhận thứ hai)',
    `emits=${JSON.stringify(c.emits)}`,
  );
  check(HAND_RELEASE_CONFIRM_MS === 100, 'G12: cửa sổ xác nhận vẫn 100 ms (không đổi luật thời gian)');
  const hmSrc = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check(!hmSrc.includes('releaseStartPoint'), 'G12: releaseStartPoint đã xóa khỏi handMath.ts (không còn điểm đầu cửa sổ)');
}

console.log('--- §1b: Vật bám mềm vào grabAnchor (không nhảy tâm) ---');
{
  // Đích trực quan giữ nguyên độ lệch lúc cầm: vật ở (0,3; 0; 0,1), tay
  // chụm ở (0,2; 0; 0,05) rồi tay đi tới (0,3; 0; 0,15) → vật đi tới
  // (0,4; 0; 0,2), KHÔNG nhảy tâm về tay (0,3; 0; 0,15).
  const anchor = { handPoint: { x: 0.2, z: 0.05, heightM: 0.1 }, objectPos: [0.3, 0, 0.1] as [number, number, number] };
  const t1 = heldVisualTarget(anchor, { x: 0.3, z: 0.15, heightM: 0.1 });
  check(
    close(t1[0], 0.4, 1e-9) && close(t1[2], 0.2, 1e-9) && close(t1[1], 0, 1e-9),
    'heldVisualTarget: vật theo đúng delta tay từ vị trí neo (0,3; 0; 0,1) → (0,4; 0; 0,2)',
    `target=(${t1.map((v) => v.toFixed(3)).join(', ')})`,
  );
  // Cùng tình huống với heldPoint thô: tâm vật sẽ nhảy về (0,3; 0; 0,15)
  // — lệch 0,14 m so với đích neo. V52 khóa: đích trực quan KHÔNG phải heldPoint.
  const jumpOld = Math.hypot(0.3 - 0.4, 0.15 - 0.2);
  check(jumpOld > 0.1, 'Đối chứng luật cũ: damp về heldPoint thô lệch đích neo > 10 cm (0,14 m)', `${(jumpOld * 100).toFixed(1)} cm`);
  // Kẹp cao độ [0, 0,35] như logic (clampedY): tay cao 0,5 m → đích y = 0,35.
  const tHigh = heldVisualTarget(anchor, { x: 0.2, z: 0.05, heightM: 0.5 });
  check(close(tHigh[1], 0.35, 1e-9), 'heldVisualTarget: cao độ kẹp trần 0,35 m (tay cao 0,5 m)', `y=${tHigh[1]}`);
  // Tay hạ dưới bàn (heightM −0,1) → đích y = 0 (không chìm xuống bàn).
  const tLow = heldVisualTarget(anchor, { x: 0.2, z: 0.05, heightM: -0.1 });
  check(close(tLow[1], 0, 1e-9), 'heldVisualTarget: cao độ kẹp sàn 0 m (tay dưới mặt bàn)', `y=${tLow[1]}`);
  // applyGrabDelta thuần vẫn là nền (không đổi hành vi logic).
  const d = applyGrabDelta(anchor.handPoint, anchor.objectPos, { x: 0.3, z: 0.15, heightM: 0.1 });
  check(close(d[0], 0.4, 1e-9) && close(d[2], 0.2, 1e-9), 'applyGrabDelta thuần không đổi (nền của heldVisualTarget)');
  // Nối dây effect: 'grab' kèm grabAnchor đúng (điểm tay + vị trí vật lúc chụm).
  const app = new FakeApp([mkInst('bkr1', BKR, [0.3, 0, 0.1], 'bench')]);
  app.dispatchTick([{ type: 'grab', point: { x: 0.2, z: 0.05, heightM: 0.1 } }], 1000);
  const grabFx = app.allEffects.find((f) => f.kind === 'dispatch-grab-state');
  check(
    !!grabFx && grabFx.kind === 'dispatch-grab-state' && grabFx.heldInstanceId === 'bkr1' &&
    !!grabFx.grabAnchor && close(grabFx.grabAnchor.handPoint.x, 0.2, 1e-9) &&
    close(grabFx.grabAnchor.objectPos[0], 0.3, 1e-9) && close(grabFx.grabAnchor.objectPos[2], 0.1, 1e-9),
    "'grab' kèm grabAnchor (điểm tay lúc chụm + vị trí vật lúc chụm)",
    JSON.stringify(grabFx ?? null),
  );
  // Neo lại sau mất dấu > 400 ms: 'move' đẩy dispatch-grab-state với neo mới.
  app.dispatchTick([{ type: 'move', point: { x: 0.25, z: 0.1, heightM: 0.12 } }], 1500);
  const reFx = app.allEffects.filter((f) => f.kind === 'dispatch-grab-state' && f.heldInstanceId === 'bkr1');
  check(
    reFx.length === 2 && !!reFx[1].grabAnchor && close(reFx[1].grabAnchor!.handPoint.x, 0.25, 1e-9),
    "Neo lại (> 400 ms): 'move' đẩy dispatch-grab-state với neo mới (viewport đồng bộ)",
    `${reFx.length} effect`,
  );
  // Buông: effect kèm grabAnchor null + drop (điểm đáp dự đoán).
  app.dispatchTick([{ type: 'release', point: { x: 0.25, z: 0.1, heightM: 0.2 }, velocity: { x: 0, y: 0, z: 0 } }], 1600);
  const relFx = app.allEffects.filter((f) => f.kind === 'dispatch-grab-state' && f.heldInstanceId === null);
  check(
    relFx.length === 1 && relFx[0].grabAnchor === null && !!relFx[0].drop &&
    relFx[0].drop!.instanceId === 'bkr1' && Array.isArray(relFx[0].drop!.landing) && relFx[0].drop!.landing.length === 3,
    "'release' kèm grabAnchor null + drop (instanceId + landing [x,y,z])",
    JSON.stringify(relFx[0] ?? null),
  );
}

console.log('--- §1c: Rơi substep — dt thật, bước ≤ 0,05 s, không xuyên bàn ---');
{
  check(HAND_DROP_MAX_SUBSTEP_S === 0.05, 'HAND_DROP_MAX_SUBSTEP_S = 0,05 s');
  // Buông cốc ở cao 0,35 m, vận tốc 0, tick 100 ms (10 fps): thời gian
  // mô phỏng = dt thật — sau 3 tick (300 ms) vật đã chạm đất (thời gian
  // rơi thật √(2·0,35/9,80665) ≈ 267 ms). Luật cũ kẹp 0,05 s/tick thì
  // sau 3 tick mới mô phỏng 150 ms, vật còn ở ~0,24 m.
  const app = new FakeApp([mkInst('bkr1', BKR, [0.3, 0, 0.1], 'bench')]);
  app.dispatchTick([{ type: 'grab', point: { x: 0.3, z: 0.1, heightM: 0.1 } }], 1000);
  app.dispatchTick([{ type: 'release', point: { x: 0.3, z: 0.1, heightM: 0.35 }, velocity: { x: 0, y: 0, z: 0 } }], 1100);
  let landedTick = -1;
  let minY = Infinity;
  for (let k = 1; k <= 5; k++) {
    const fx = app.tickDrop(1100 + k * 100);
    const pos = app.find('bkr1')!.transform.positionM;
    minY = Math.min(minY, pos[1]);
    if (Object.keys(app.state.drops).length === 0 && landedTick < 0) landedTick = k;
    void fx;
  }
  check(landedTick === 3, 'Substep: buông ở 0,35 m, tick 100 ms → chạm đất sau 3 tick (300 ms ≈ 267 ms thật)', `landedTick=${landedTick}`);
  check(close(app.find('bkr1')!.transform.positionM[1], 0, 1e-9), 'Substep: vị trí đáp cuối y = 0 (mặt bàn)');
  check(minY >= -1e-9, 'Substep: không xuyên bàn — mọi commit-position y ≥ 0 trong suốt vòng rơi', `minY=${minY}`);
  // Không xuyên bàn khi rơi nhanh: buông ở 0,05 m với vy = −1,0 m/s
  // (kẹp dọc tối đa) + tick 100 ms → đáp ngay tick 1, y = 0 đúng.
  const app2 = new FakeApp([mkInst('bkr1', BKR, [0.3, 0, 0.1], 'bench')]);
  app2.dispatchTick([{ type: 'grab', point: { x: 0.3, z: 0.1, heightM: 0.1 } }], 1000);
  app2.dispatchTick([{ type: 'release', point: { x: 0.3, z: 0.1, heightM: 0.05 }, velocity: { x: 0, y: -1.0, z: 0 } }], 1100);
  const fx2 = app2.tickDrop(1200);
  const y2 = app2.find('bkr1')!.transform.positionM[1];
  check(
    Object.keys(app2.state.drops).length === 0 && close(y2, 0, 1e-9),
    'Substep: rơi nhanh (vy = −1 m/s, 0,05 m, tick 100 ms) → đáp ngay tick 1, y = 0 (không xuyên)',
    `y=${y2}, effects=${JSON.stringify(fx2.map((f) => f.kind))}`,
  );
  // Một commit-position mỗi tick (không nhân commit khi chia substep).
  const app3 = new FakeApp([mkInst('bkr1', BKR, [0.3, 0, 0.1], 'bench')]);
  app3.dispatchTick([{ type: 'grab', point: { x: 0.3, z: 0.1, heightM: 0.1 } }], 1000);
  app3.dispatchTick([{ type: 'release', point: { x: 0.3, z: 0.1, heightM: 0.35 }, velocity: { x: 0, y: 0, z: 0 } }], 1100);
  const fx3 = app3.tickDrop(1200);
  check(
    fx3.filter((f) => f.kind === 'commit-position').length === 1,
    'Substep: đúng 1 commit-position mỗi tick rơi (chia substep không nhân commit)',
    `${fx3.filter((f) => f.kind === 'commit-position').length} commit`,
  );
  // Tick 100 ms đầu: stepDrop là Euler bán-ẩn (cập nhật v trước, 2 substep
  // × 50 ms). Re-baseline 11/12/2026 làn E: từ V81 vật buông từ y TÂM VẬT
  // (heldObjectBenchPoint) = 0 + (0,35 − 0,10 offset cầm) = 0,25 m, không
  // phải y tay 0,35 m → y = 0,25 − 0,49·0,05 − 0,98·0,05 = 0,1765 m.
  // Luật cũ kẹp 0,05 s/tick chỉ mô phỏng 50 ms → y = 0,25 − 0,49·0,05 = 0,2255 m.
  const pos3 = app3.find('bkr1')!.transform.positionM;
  check(
    Math.abs(pos3[1] - 0.1765) < 0.005,
    'Substep: sau tick 100 ms đầu, y ≈ 0,1765 m (buông từ tâm vật 0,25 m, mô phỏng đủ 100 ms; re-baseline 11/12/2026 V81)',
    `y=${pos3[1].toFixed(4)}`,
  );
}

console.log('--- §1d: G13 — đáp kệ chỉ khi đúng vùng kệ ---');
{
  // Buông trong vùng kệ (x=0,08; z=−0,45; cao 0,2 m) với vận tốc ngang
  // mạnh đẩy RA NGOÀI (vx = +0,5 m/s, kẹp tối đa) → vẫn đáp kệ, |x| ≤ 0,69
  // suốt vòng rơi (kẹp X trong vòng đáp kệ).
  // Lưu ý V73 (D-1): vị trí kệ HIỂN THỊ là ô lưới đóng băng shelfSlotX
  // (lưới 8 ô ±0,08…±0,56), KHÔNG còn công thức căn-giữa-theo-count của
  // V47 (G10: 1 vật trên kệ hiển thị ở x=0) — công thức đó đã bị thay
  // (xem src/three-runtime/shelfSlots.ts, đầu file). Fixture này dùng ô
  // gần tâm nhất (shelfSlotX = 0,08, positionM khớp ô đó — đúng trạng
  // thái sau reconcile trong production); tay cầm ở x=0,08 (cầm ở 0,3
  // thì ngoài bán kính 20 cm, grab thất bại — đúng luật).
  const app = new FakeApp([mkInst('bkr1', BKR, [0.08, 0.138, -0.45], 'shelf', null, true, { shelfSlotX: 0.08 })]);
  app.dispatchTick([{ type: 'grab', point: { x: 0.08, z: -0.45, heightM: 0.2 } }], 1000);
  app.dispatchTick([{ type: 'release', point: { x: 0.08, z: -0.45, heightM: 0.2 }, velocity: { x: 0.5, y: 0, z: 0 } }], 1100);
  const relFx = app.allEffects.find((f) => f.kind === 'dispatch-grab-state' && f.heldInstanceId === null);
  check(
    !!relFx && !!relFx.drop && relFx.drop.shelfLanding === true &&
    close(relFx.drop.landing[0], 0.08, 1e-9) && close(relFx.drop.landing[1], 0.138, 1e-9) && close(relFx.drop.landing[2], -0.45, 1e-9),
    'G13: buông trong vùng kệ → drop.landing = [0,08; 0,138; −0,450] (mặt kệ), shelfLanding = true',
    JSON.stringify(relFx?.drop ?? null),
  );
  let maxAbsX = 0;
  let landed = false;
  for (let k = 1; k <= 8 && !landed; k++) {
    app.tickDrop(1100 + k * 33);
    const pos = app.find('bkr1')!.transform.positionM;
    maxAbsX = Math.max(maxAbsX, Math.abs(pos[0]));
    if (Object.keys(app.state.drops).length === 0) landed = true;
  }
  check(landed, 'G13: vòng rơi đáp kệ kết thúc (landed)', `landed=${landed}`);
  check(maxAbsX <= 0.69 + 1e-9, 'G13: |x| ≤ 0,69 m suốt vòng rơi dù vx = +0,5 m/s đẩy ra ngoài', `max|x|=${maxAbsX.toFixed(3)}`);
  // Lưu ý: effect commit-slot ĐẦU là flip 'bench' lúc cầm (V46); landed
  // mới là commit-slot 'shelf' — lọc đúng slot.
  const slotFx = app.allEffects.find((f) => f.kind === 'commit-slot' && f.slot === 'shelf');
  check(!!slotFx, "G13: landed phát commit-slot 'shelf'");
  // Đối chứng ngoài vùng: buông ở x=0,8 (ngoài |x| ≤ 0,69), z=−0,45 →
  // rơi xuống BÀN (không lên kệ), không có commit-slot 'shelf'.
  const app2 = new FakeApp([mkInst('bkr1', BKR, [0.8, 0, -0.45], 'bench')]);
  app2.dispatchTick([{ type: 'grab', point: { x: 0.8, z: -0.45, heightM: 0.2 } }], 1000);
  app2.dispatchTick([{ type: 'release', point: { x: 0.8, z: -0.45, heightM: 0.2 }, velocity: { x: 0, y: 0, z: 0 } }], 1100);
  for (let k = 1; k <= 8 && Object.keys(app2.state.drops).length > 0; k++) app2.tickDrop(1100 + k * 33);
  const pos2 = app2.find('bkr1')!.transform.positionM;
  check(
    close(pos2[1], 0, 1e-9) && !app2.allEffects.some((f) => f.kind === 'commit-slot' && f.slot === 'shelf'),
    'G13 đối chứng: buông ngoài vùng kệ (x=0,8) → rơi xuống bàn (y=0), không commit-slot shelf',
    `pos=(${pos2.map((v) => v.toFixed(3)).join(', ')})`,
  );
  // Buông ở mép kệ x=0,68 (trong vùng) với vx = +0,5, cao 0,32 m (cao
  // nhất còn trong vùng kệ) → rơi 0,19 s, trôi không kẹp tới ~0,734 m
  // (vượt 0,69) — kẹp X phải giữ vật ở lại kệ, x cuối ≤ 0,69.
  // Vật kệ hiển thị tối đa |x| = 0,62 m (lưới slotX) nên không cầm vật
  // kệ ở 0,68 được — cầm cốc BÀN rồi mang tới mép kệ và buông (đường
  // mang vật lên kệ thật).
  const app3 = new FakeApp([mkInst('bkr1', BKR, [0.6, 0, -0.3], 'bench')]);
  app3.dispatchTick([{ type: 'grab', point: { x: 0.6, z: -0.3, heightM: 0.1 } }], 1000);
  app3.dispatchTick([{ type: 'release', point: { x: 0.68, z: -0.45, heightM: 0.32 }, velocity: { x: 0.5, y: 0, z: 0 } }], 1100);
  let maxAbsX3 = 0;
  for (let k = 1; k <= 8 && Object.keys(app3.state.drops).length > 0; k++) {
    app3.tickDrop(1100 + k * 33);
    maxAbsX3 = Math.max(maxAbsX3, Math.abs(app3.find('bkr1')!.transform.positionM[0]));
  }
  const pos3 = app3.find('bkr1')!.transform.positionM;
  check(
    maxAbsX3 <= 0.69 + 1e-9 && app3.allEffects.some((f) => f.kind === 'commit-slot' && f.slot === 'shelf'),
    'G13 mép kệ: buông x=0,68 + vx=+0,5, cao 0,32 m → kẹp X giữ |x| ≤ 0,69 suốt vòng rơi, vẫn đáp kệ',
    `max|x|=${maxAbsX3.toFixed(3)}, x cuối=${pos3[0].toFixed(3)}`,
  );
}

console.log('--- §1e: Nhiễu giữa đoạn hiệu chuẩn 2 điểm — đo lại, bác ứng viên ---');
{
  // Tái dùng đúng harness V49 §1d (LCG, shelfXs: [] để tắt snap kệ —
  // bài học V49 §5.10: harness nhiễu PHẢI tắt snap kệ).
  function lcg(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function jitterSeq(base: number, rel: number, n: number, seed: number): number[] {
    const rnd = lcg(seed);
    return Array.from({ length: n }, () => base * (1 + rel * (2 * rnd() - 1)));
  }
  function stddev(xs: number[]): number {
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length);
  }
  const LM9 = (x: number, y: number): Landmark => ({ x, y, z: 0 });
  function mkFilters(zMinCutoff: number): { x: OneEuroFilter; z: OneEuroFilter; h: OneEuroFilter } {
    return {
      x: new OneEuroFilter(1.0, 1.0, 1.0, 4),
      z: new OneEuroFilter(zMinCutoff, 0.5, 1.0, 3),
      h: new OneEuroFilter(1.0, 1.0, 1.0, 4),
    };
  }
  function noiseThroughChain(
    sizes: number[],
    sRef: number,
    depthCal: { sNear: number; sFar: number } | null,
    zMinCutoff: number,
  ): { filteredMm: number; rawMm: number } {
    const filters = mkFilters(zMinCutoff);
    let prevClamped: BenchPoint = { x: 0, z: 0, heightM: 0.175 };
    const rawZ: number[] = [];
    const filtZ: number[] = [];
    sizes.forEach((s, i) => {
      const raw = benchPointFromHand(
        LM9(0.5, 0.5),
        s,
        sRef,
        prevClamped.z,
        false,
        depthCal ? { depthCal, shelfXs: [] } : { shelfXs: [] },
      );
      const step = stepHandPoint(prevClamped, raw, filters, 33, 1000 + i * 33);
      prevClamped = step.clamped;
      if (i >= 30) {
        rawZ.push(raw.z);
        filtZ.push(step.point.z);
      }
    });
    return { filteredMm: stddev(filtZ) * 1000, rawMm: stddev(rawZ) * 1000 };
  }
  function zStepT90(
    s0: number,
    s1: number,
    sRef: number,
    depthCal: { sNear: number; sFar: number } | null,
    zMinCutoff: number,
  ): number {
    const filters = mkFilters(zMinCutoff);
    let prevClamped: BenchPoint = { x: 0, z: 0, heightM: 0.175 };
    for (let i = 0; i < 30; i++) {
      const raw = benchPointFromHand(LM9(0.5, 0.5), s0, sRef, prevClamped.z, false, depthCal ? { depthCal, shelfXs: [] } : { shelfXs: [] });
      prevClamped = stepHandPoint(prevClamped, raw, filters, 33, 1000 + i * 33).clamped;
    }
    const z0 = prevClamped.z;
    const zTarget = benchPointFromHand(LM9(0.5, 0.5), s1, sRef, z0, false, depthCal ? { depthCal, shelfXs: [] } : { shelfXs: [] }).z;
    const z90 = z0 + 0.9 * (zTarget - z0);
    for (let i = 0; i < 120; i++) {
      const raw = benchPointFromHand(LM9(0.5, 0.5), s1, sRef, prevClamped.z, false, depthCal ? { depthCal, shelfXs: [] } : { shelfXs: [] });
      const step = stepHandPoint(prevClamped, raw, filters, 33, 2000 + i * 33);
      prevClamped = step.clamped;
      const z = step.point.z;
      if ((zTarget < z0 && z <= z90) || (zTarget > z0 && z >= z90)) return (i + 1) * 33;
    }
    return -1;
  }
  function zRampLag(
    s0: number,
    s1: number,
    sRef: number,
    depthCal: { sNear: number; sFar: number } | null,
    zMinCutoff: number,
  ): number {
    const filters = mkFilters(zMinCutoff);
    let prevClamped: BenchPoint = { x: 0, z: 0, heightM: 0.175 };
    const n = 60;
    let lag = 0;
    for (let i = 0; i < n; i++) {
      const s = s0 * Math.exp((Math.log(s1 / s0) * i) / (n - 1));
      const raw = benchPointFromHand(LM9(0.5, 0.5), s, sRef, prevClamped.z, false, depthCal ? { depthCal, shelfXs: [] } : { shelfXs: [] });
      const step = stepHandPoint(prevClamped, raw, filters, 33, 1000 + i * 33);
      prevClamped = step.clamped;
      if (i === n - 1) lag = (raw.z - step.point.z) * 1000;
    }
    return lag;
  }
  const CAL = { sNear: 150, sFar: 75 };
  // Tái hiện V49 §1d với code hiện tại (minCutoff 0,5 Hz): giữa đoạn 5%
  // 10–14 mm, 10% 24–30 mm, mốc gần 5% ≈ 6,09 mm.
  const m5 = [66, 67, 68, 69, 70].map((seed) =>
    noiseThroughChain(jitterSeq(106, 0.05, 300, seed), 100, CAL, 0.5).filteredMm,
  );
  const maxM5 = Math.max(...m5);
  check(
    maxM5 >= 10 && maxM5 <= 15,
    'Đo lại: nhiễu giữa đoạn 2 điểm 5% (5 seed) max 10–15 mm — tái hiện V49 (10–14 mm), vẫn vượt M6-a (10 mm)',
    `seeds=${m5.map((v) => v.toFixed(2)).join(', ')}`,
  );
  const m10 = [77, 78, 79].map((seed) =>
    noiseThroughChain(jitterSeq(106, 0.1, 300, seed), 100, CAL, 0.5).filteredMm,
  );
  const maxM10 = Math.max(...m10);
  check(
    maxM10 >= 24 && maxM10 <= 31,
    'Đo lại: nhiễu giữa đoạn 2 điểm 10% (3 seed) max 24–31 mm — tái hiện V49 (24–30 mm)',
    `seeds=${m10.map((v) => v.toFixed(2)).join(', ')}`,
  );
  const near5 = noiseThroughChain(jitterSeq(150, 0.05, 300, 55), 100, CAL, 0.5);
  check(
    Math.abs(near5.filteredMm - 6.09) < 1,
    'Đo lại: nhiễu mốc gần 2 điểm 5% ≈ 6,09 mm (khớp V49 — neo không nhiễu)',
    `${near5.filteredMm.toFixed(2)} mm`,
  );
  // Ứng viên 1 — hạ minCutoff Z 0,5 → 0,25 Hz chỉ ở chế độ 2 điểm:
  // σ giữa đoạn 5% vẫn > 10 mm (không đạt M6-a) mà lag dốc chậm còn tệ
  // hơn → BÁC (không sửa lọc ở V52).
  const c5 = [66, 67, 68, 69, 70].map((seed) =>
    noiseThroughChain(jitterSeq(106, 0.05, 300, seed), 100, CAL, 0.25).filteredMm,
  );
  const maxC5 = Math.max(...c5);
  check(
    maxC5 > 10,
    'Ứng viên 1 BÁC: minCutoff Z 0,25 Hz — σ giữa đoạn 5% vẫn > 10 mm (không đạt M6-a)',
    `max=${maxC5.toFixed(2)} mm (gốc 0,5 Hz: ${maxM5.toFixed(2)} mm)`,
  );
  const lag05 = zRampLag(106, 150, 100, CAL, 0.5);
  const lag025 = zRampLag(106, 150, 100, CAL, 0.25);
  check(
    lag025 < lag05,
    'Ứng viên 1 BÁC (lý do 2): minCutoff 0,25 Hz làm lag dốc chậm tệ hơn (lọc nặng hơn mà σ vẫn vượt)',
    `lag 0,5 Hz=${lag05.toFixed(1)} mm, 0,25 Hz=${lag025.toFixed(1)} mm`,
  );
  // Ứng viên 2 — neo xa hơn (35↔75 cm, sNear/sFar = 150/70, K_eff 1,28):
  // σ giữa đoạn 5% vẫn > 10 mm → BÁC làm biện pháp đủ (chỉ giảm ~13%).
  const CAL2 = { sNear: 150, sFar: 70 };
  const a5 = [66, 67, 68, 69, 70].map((seed) =>
    noiseThroughChain(jitterSeq(102.47, 0.05, 300, seed), 100, CAL2, 0.5).filteredMm,
  );
  const maxA5 = Math.max(...a5);
  check(
    maxA5 > 10,
    'Ứng viên 2 BÁC: neo xa hơn (150/70) — σ giữa đoạn 5% vẫn > 10 mm (không đạt M6-a)',
    `max=${maxA5.toFixed(2)} mm`,
  );
  // V52 KHÔNG sửa lọc: panel vẫn tạo filterZ với minCutoff 0,5 Hz (không
  // có đường đổi minCutoff theo depthCal); t90 bước Z hiện tại ≤ 500 ms.
  const panelSrc = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  // 13/12/2026: lọc điểm tay chuyển về factory handMath (Z minCutoff 0,8);
  // ứng viên setMinCutoffHz theo depthCal vẫn bác.
  const hmSrc52 = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check(
    hmSrc52.includes('z: new OneEuroFilter(0.8, 1.5, 2.0, 5)') && panelSrc.includes('makeHandPointFilters()') && !panelSrc.includes('setMinCutoffHz'),
    'Lọc Z ở factory handMath minCutoff 0,8 Hz, không có setMinCutoffHz (13/12/2026)',
  );
  const t90 = zStepT90(106, 150, 100, CAL, 0.5);
  check(t90 > 0 && t90 <= 500, 'Khóa hiện trạng: bước Z 2 điểm 0 → −0,4875 m, t90 ≤ 500 ms (khóa V48)', `t90=${t90} ms`);
}

console.log('--- §1f: Trạng thái trực quan — màu tay + đĩa ma lúc rơi + A4 ---');
{
  // Ngôn ngữ màu V46/V47 giữ nguyên: rảnh = xanh dương, chụm-trượt =
  // cam nhạt, cầm được = cam đặc.
  check(handAvatarColorHex(false, false) === 0x38bdf8, 'Màu tay: rảnh = xanh dương 0x38bdf8');
  check(handAvatarColorHex(false, true) === 0xfcd34d, 'Màu tay: chụm-trượt = cam nhạt 0xfcd34d');
  check(handAvatarColorHex(true, false) === 0xf59e0b && handAvatarColorHex(true, true) === 0xf59e0b, 'Màu tay: cầm được = cam đặc 0xf59e0b (kể cả khi đang chụm)');
  check(HAND_DROP_GHOST_MS === 1500, 'HAND_DROP_GHOST_MS = 1500 ms (đĩa ma ở điểm đáp trong lúc rơi)');
  // Nối dây đĩa ma lúc rơi: viewport hiện đĩa ở landing, ẩn vạch nối,
  // hết hạn theo HAND_DROP_GHOST_MS; cầm lại thì đĩa ma thuộc về vật cầm.
  // Vòng 58 đòn 1: cao độ đĩa KHÔNG còn là mặt bàn cố định
  // (BENCH_SURFACE_Y + 0.003) mà qua handGhostDiscWorldY(landing[1]) —
  // cân 0,068 / lưới 0,093 / kệ 0,138 / bàn 0 — nên check theo dạng code
  // hiện tại (XZ từ landing, Y qua helper), không theo literal cũ.
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  const dropBranchStart = vp.indexOf('const dropGhost = handDropGhostRef.current;');
  const dropBranch = dropBranchStart >= 0 ? vp.slice(dropBranchStart, dropBranchStart + 1200) : '';
  check(
    dropBranch.includes('handAvatar.ghostDisc.position.set(') &&
    dropBranch.includes('dropGhost.landing[0]') &&
    dropBranch.includes('handGhostDiscWorldY(dropGhost.landing[1], BENCH_SURFACE_Y)') &&
    dropBranch.includes('dropGhost.landing[2]') &&
    dropBranch.includes('handAvatar.ghostLine.visible = false') &&
    dropBranch.includes('performance.now() - dropGhost.atMs < HAND_DROP_GHOST_MS'),
    'Viewport: đĩa ma lúc rơi ở điểm đáp (landing), ẩn vạch nối, hết hạn 1500 ms',
  );
  check(
    vp.includes('heldVisualTarget(anchor, hp)') && vp.includes('handGrabAnchorRef.current'),
    'Viewport: vật đang cầm damp về heldVisualTarget(grabAnchor) (không về heldPoint thô)',
  );
  // A4 còn lại: vòng rơi position-only — stepHandDrop không bao giờ phát
  // commit-rotation (xoay chỉ do 'rotate'/'rotate-end', không do rơi).
  const app = new FakeApp([mkInst('bkr1', BKR, [0.3, 0, 0.1], 'bench')]);
  app.dispatchTick([{ type: 'grab', point: { x: 0.3, z: 0.1, heightM: 0.1 } }], 1000);
  app.dispatchTick([{ type: 'release', point: { x: 0.3, z: 0.1, heightM: 0.35 }, velocity: { x: 0.2, y: 0, z: 0.1 } }], 1100);
  for (let k = 1; k <= 12 && Object.keys(app.state.drops).length > 0; k++) app.tickDrop(1100 + k * 33);
  check(
    !app.allEffects.some((f) => f.kind === 'commit-rotation'),
    'A4: vòng rơi không phát commit-rotation (position-only — rơi không xoay vật)',
  );
  // Điểm đáp dự đoán (drop.landing) khớp vị trí đáp thật (sai số < 2 cm
  // khi không có R10 đẩy — cốc đơn trên bàn trống, R10 giữ nguyên điểm).
  const relFx = app.allEffects.find((f) => f.kind === 'dispatch-grab-state' && f.heldInstanceId === null);
  const finalPos = app.find('bkr1')!.transform.positionM;
  check(
    !!relFx && !!relFx.drop &&
    Math.abs(relFx.drop.landing[0] - finalPos[0]) < 0.02 &&
    Math.abs(relFx.drop.landing[2] - finalPos[2]) < 0.02 &&
    close(relFx.drop.landing[1], finalPos[1], 1e-9),
    'Điểm đáp dự đoán (drop.landing) khớp vị trí đáp thật (< 2 cm)',
    `landing=(${relFx?.drop?.landing.map((v) => v.toFixed(3)).join(', ')}), cuối=(${finalPos.map((v) => v.toFixed(3)).join(', ')})`,
  );
}

console.log('--- §2: Hằng số + nối dây tĩnh ---');
{
  check(HAND_RELEASE_CONFIRM_MS === 100, 'HAND_RELEASE_CONFIRM_MS = 100 ms (không đổi)');
  check(HAND_DROP_MAX_SUBSTEP_S === 0.05, 'HAND_DROP_MAX_SUBSTEP_S = 0,05 s');
  check(HAND_DROP_GHOST_MS === 1500, 'HAND_DROP_GHOST_MS = 1500 ms');
  const hmSrc = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check(hmSrc.includes('export function heldVisualTarget('), 'handMath: có heldVisualTarget (đích trực quan theo neo)');
  check(hmSrc.includes('Math.min(0.35, Math.max(0, y))'), 'handMath: heldVisualTarget kẹp cao [0, 0,35] m');
  check(!hmSrc.includes('releaseStartPoint'), 'handMath: không còn releaseStartPoint');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  check(hsSrc.includes('HAND_DROP_MAX_SUBSTEP_S') && hsSrc.includes('subDt'), 'handSession: stepHandDrop chia substep (subDt ≤ 0,05 s)');
  check(hsSrc.includes('Math.min(SHELF_ZONE_X_MAX_M, Math.max(-SHELF_ZONE_X_MAX_M, curX))'), 'handSession: kẹp X trong vùng kệ suốt vòng rơi (G13)');
  check(hsSrc.includes('landing: [number, number, number]'), 'handSession: HandSessionDrop có trường landing (điểm đáp dự đoán)');
  check(hsSrc.includes("grabAnchor?: HandGrabAnchor | null; drop?: HandDropGhost | null"), 'handSession: effect dispatch-grab-state có grabAnchor + drop (tùy chọn)');
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  check(
    appSrc.includes('detail: { heldInstanceId: fx.heldInstanceId, grabAnchor: fx.grabAnchor ?? null, drop: fx.drop ?? null }'),
    'App: chuyển tiếp grabAnchor + drop qua event openlab:hand-grab-state (cùng 1 dòng — net 0)',
  );
  // Địa chỉ chuẩn không dời (kiểm bằng nội dung dòng — parent kiểm số dòng độc lập).
  check(appSrc.includes("case 'commit-slot':"), "App: case 'commit-slot' còn nguyên");
  check(appSrc.includes("if (inst.instanceState.attachmentSlot === 'shelf')"), 'App: reconcile nhánh kệ còn nguyên');
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check(vp.includes('handGrabAnchorRef') && vp.includes('handDropGhostRef'), 'Viewport: có ref neo cầm + ref đĩa ma lúc rơi');
  check(vp.includes("import type { HandDropGhost, HandGrabAnchor } from '../hand-tracking/handSession';"), 'Viewport: import type neo + điểm đáp từ handSession');
  // Khóa battery 88/88 (KT-08-S-1): tách fresh/stale theo mẫu V50/V51 §2.
  // Fresh = V40–V51 (12 script, không tính chính V52); stale = V40–V50
  // (11 script) — V51 chứa '87/87' trong chuỗi kiểm tra fresh của §2 nó
  // nên không thể nằm trong danh sách stale (vòng sau cũng tách như vậy).
  const batteryFiles = [
    'scripts/verify-vong40-n2.ts',
    'scripts/verify-vong41-a3.ts',
    'scripts/verify-vong42-wf05-step2.ts',
    'scripts/verify-vong43-solver.ts',
    'scripts/verify-vong44-phm.ts',
    'scripts/verify-vong45-rotate-toast.ts',
    'scripts/verify-vong46-tay-t1.ts',
    'scripts/verify-vong47-lay-do-ke.ts',
    'scripts/verify-vong48-toc-do.ts',
    // Tách V49 2026-12-04: file gốc đã retire sang scripts/archive/ — đoạn 49a giữ nguyên §1/§2/§3/§5.
    'scripts/verify-vong49a-harness-va-khoa.ts',
    // Tách V50/V51/V52/V53 2026-12-06: file gốc V50/V51 đã retire sang scripts/archive/ — đoạn 50a/51a giữ nguyên §1/§2/§3/§5.
    'scripts/verify-vong50a-harness-va-khoa.ts',
    'scripts/verify-vong51a-harness-va-khoa.ts',
  ];
  const staleBatteryFiles = batteryFiles.filter((f) => f !== 'scripts/verify-vong51a-harness-va-khoa.ts');
  const staleBattery = staleBatteryFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('87/87'));
  check(staleBattery.length === 0, "Không còn khóa battery '87/87' trong 11 script V40–V50 (→ 88/88)", staleBattery.join(', '));
  const freshBattery = batteryFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('88/88'));
  check(freshBattery.length === 12, "Cả 12 script đều khóa battery '88/88'", `${freshBattery.length}/12`);
  const chunkFiles = ['scripts/verify-vong44-phm.ts', 'scripts/verify-vong45-rotate-toast.ts', 'scripts/verify-vong46-tay-t1.ts'];
  const staleChunk = chunkFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('1.013.993'));
  check(staleChunk.length === 0, "Không còn khóa chunk cũ '1.013.993 B' trong script", staleChunk.join(', '));
  const freshChunk = chunkFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('825.000'));
  check(freshChunk.length === 3, "Cả 3 script khóa chunk mới '825.000 B'", `${freshChunk.length}/3`);
}

console.log('--- §3: Runtime — heldVisualTarget + điểm đáp ---');
{
  // heldVisualTarget thuần (đã kiểm §1b) — ở đây khóa qua viewport +
  // App runtime: App chuyển tiếp đúng trường, viewport dùng đúng hàm.
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  check(
    appSrc.includes('fx.grabAnchor ?? null') && appSrc.includes('fx.drop ?? null'),
    'Runtime nối dây: App chuyển tiếp fx.grabAnchor + fx.drop (null khi thiếu)',
  );
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check(
    vp.includes('const target: [number, number, number] = anchor') && vp.includes('heldVisualTarget(anchor, hp)'),
    'Runtime viewport: đích cầm = heldVisualTarget(anchor, hp) khi có neo',
  );
  check(
    vp.includes(': [hp.x, hp.heightM, hp.z]'),
    'Runtime viewport: fallback heldPoint khi không có neo (đường cũ)',
  );
  // Điểm đáp dự đoán khớp vị trí đáp thật — đã kiểm §1f bằng FakeApp;
  // ở đây khóa lại bằng trường landing của drop trong state (không qua effect).
  const app = new FakeApp([mkInst('bkr1', BKR, [0.3, 0, 0.1], 'bench')]);
  app.dispatchTick([{ type: 'grab', point: { x: 0.3, z: 0.1, heightM: 0.1 } }], 1000);
  app.dispatchTick([{ type: 'release', point: { x: 0.3, z: 0.1, heightM: 0.2 }, velocity: { x: 0, y: 0, z: 0 } }], 1100);
  const drop = app.state.drops['bkr1'];
  check(
    !!drop && Array.isArray(drop.landing) && drop.landing.length === 3 &&
    close(drop.landing[1], 0, 1e-9) && Math.abs(drop.landing[0] - 0.3) < 0.05 && Math.abs(drop.landing[2] - 0.1) < 0.05,
    'Runtime: drop.landing trong state = điểm đáp dự đoán (gần điểm buông, y=0)',
    drop ? `landing=(${drop.landing.map((v) => v.toFixed(3)).join(', ')})` : 'không có drop',
  );
  for (let k = 1; k <= 12 && Object.keys(app.state.drops).length > 0; k++) app.tickDrop(1100 + k * 33);
  const finalPos = app.find('bkr1')!.transform.positionM;
  check(
    !!drop && Math.abs(drop.landing[0] - finalPos[0]) < 0.02 && Math.abs(drop.landing[2] - finalPos[2]) < 0.02,
    'Runtime: vị trí đáp thật khớp drop.landing (< 2 cm)',
    `landing=(${drop?.landing.map((v) => v.toFixed(3)).join(', ')}), cuối=(${finalPos.map((v) => v.toFixed(3)).join(', ')})`,
  );
}

console.log('--- §5: Doc V52 + GOAL/roadmap + trigger ---');
{
  const doc = fs.readFileSync('docs/implementation/INTL_VONG52_TRUC_QUAN_VAT_LY.md', 'utf8');
  check(doc.includes('Vòng 52') && doc.includes('M3'), 'Doc V52 nhắc vòng + tiêu chí M3');
  check(doc.includes('M3') && doc.includes('chưa đo'), 'Doc V52 ghi rõ M3 "chưa đo" bằng tay thật (script chỉ khóa harness)');
  check(doc.includes('substep') && doc.includes('G12') && doc.includes('G13'), 'Doc V52 ghi substep + G12 + G13 (§5)');
  check(doc.includes('nhiễu giữa đoạn') && doc.includes('BÁC'), 'Doc V52 ghi đo nhiễu giữa đoạn + bác 2 ứng viên (§5 follow-up)');
  check(count(doc, '## §') >= 7, 'Doc V52 đủ §1–§7', `${count(doc, '## §')} mục`);
  check(count(doc, '(V40)') === 0, 'Doc V52 không chứa chuỗi cấm');
  check(doc.includes('trigger') && doc.includes('KHÔNG kích hoạt'), 'Doc V52 ghi kết quả trigger điều lệ §6 (KHÔNG kích hoạt)');
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B`, `${chunkBytes} B`);
  const goal = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  check(
    goal.includes('Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52'),
    'GOAL.md có tiêu đề trạng thái tới V52',
  );
  check(goal.includes('88/88'), 'GOAL.md battery 88/88');
  check(goal.includes(`${chunkStr} B`), `GOAL.md chunk ${chunkStr} B (khớp dist/ thực tế)`);
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(roadmap.includes('88/88'), 'Roadmap battery 88/88');
  check(roadmap.includes(`${chunkStr} B`), `Roadmap chunk ${chunkStr} B (khớp dist/ thực tế)`);
  check(
    roadmap.includes('(v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52'),
    'Roadmap :4 có V52 trong ngoặc',
  );
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check(count(matrix, '46/46') >= 1, 'Ma trận giữ 46/46 (không thêm mục đo mới)');
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
