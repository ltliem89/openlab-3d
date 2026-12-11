/**
 * Vòng 32 (KT-01 + A4 gộp) — Sửa race xoay/cầm: `rotationRad` stale ghi đè yaw.
 * Quyết định Hội đồng AI Phiên 02 §3; thiết kế INTL_VONG32_ROTATE_RACE_DESIGN.md.
 *
 * Bệnh: trong một phiên xoay tay, nhánh 'move' commit toàn bộ transform với
 * yaw cũ từ snapshot (App.tsx closure), ghi đè yaw mới nhánh 'rotate' vừa
 * commit trong cùng tick; dropStep khóa inst lúc bắt đầu rơi rồi ghi yaw cũ
 * mỗi khung rAF suốt vòng rơi (góc cuối mất ≤ ~9°).
 * Thuốc (Phương án 1): tách logic tay thành module thuần handSession.ts
 * (reducer + hàm patch tách trường) + 3 wrapper commit trong App — mỗi
 * commit chỉ viết đúng một trường, đọc trường còn lại từ `prev` của
 * functional setScene. Hai commit tách trường giao hoán nên race biến mất
 * theo cấu trúc; vòng rơi position-only nên A4 biến mất theo cấu trúc.
 *
 * Harness 2 tầng (KT-06): tầng 1 test trực tiếp hàm thuần; tầng 2 "fake App"
 * mô phỏng đúng ngữ nghĩa functional-update batching của React (các setScene
 * trong cùng task áp dụng theo thứ tự gọi, mỗi cái đọc prev là kết quả của
 * cái trước) để mô phỏng chuỗi sự kiện cùng tick.
 * Giới hạn trung thực: harness KHÔNG kiểm được batching thật của React, thứ
 * tự phát sự kiện thật của panel, sync effect viewport, reconcile thật —
 * những cái đó khóa bằng check tĩnh (§7) + battery hồi quy (§8).
 *
 * Chạy: npx tsx scripts/verify-vong32-rotate-race.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  applyHandEvent,
  applyIncidentAnglePatch,
  applyPositionPatch,
  applyRotationPatch,
  createHandSessionState,
  findNearestHandTarget,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionEffect,
  HandSessionState,
} from '../src/hand-tracking/handSession';
import {
  HAND_ROTATE_CONFIRM_MS,
  HAND_ROTATE_DEADZONE_DEG,
  HAND_ROTATE_MAX_DEG_PER_FRAME,
  HAND_ROTATE_SIGN,
} from '../src/hand-tracking/handMath';
import type { BenchPoint } from '../src/hand-tracking/handMath';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';
import { STRINGS_VI } from '../src/i18n/vi';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { AssetDefinition, SceneInstance } from '../src/domain/types';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
const close = (a: number, b: number, eps = 1e-9): boolean => Math.abs(a - b) <= eps;
const deg = (rad: number): number => (rad * 180) / Math.PI;
const rad = (degV: number): number => (degV * Math.PI) / 180;

const EARTH_G = 9.80665;
const BKR = 'OL3D-EQP-BKR-0001';
const SLB = 'OL3D-EQP-SLB-0001';
const PRM = 'OL3D-EQP-PRM-0001';
const THM = 'OL3D-EQP-THM-0001';
const LSR = 'OL3D-EQP-LSR-0001';

const ARCHETYPE: Record<string, string> = {
  [BKR]: 'beaker-250',
  [SLB]: 'semicircular-slab',
  [PRM]: 'optical-prism',
  [THM]: 'thermometer',
  [LSR]: 'laser-source',
};
const BBOX = { width: 0.075, depth: 0.075, height: 0.1 };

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
function guard(wf: string, step: number, instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!;
  return stepDef.validationGuard(instances);
}
const point = (x: number, z: number, heightM: number): BenchPoint => ({ x, z, heightM });
function fakeAsset(assetId: string): AssetDefinition | undefined {
  if (!ARCHETYPE[assetId]) return undefined;
  return {
    geometry: { boundingBoxM: { ...BBOX } },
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
    // translateFn DỊCH THẬT qua STRINGS_VI (như translate() của App) thay
    // vì trả key thô — các check notify assert câu tiếng Việt thật
    // ('Mất dấu tay…', 'Tay chưa chạm…'); key lạ thì trả key (fallback).
    translateFn: (key, params) => {
      let cur: unknown = STRINGS_VI;
      for (const p of key.split('.')) cur = (cur as Record<string, unknown> | undefined)?.[p];
      let s = typeof cur === 'string' ? cur : key;
      if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    displayNameOf: (id) => id ?? '',
    ...extra,
  };
}

/** Fake App tầng 2: giữ mảng instances cục bộ; mỗi event trong cùng tick dùng CHUNG một ctx snapshot (như mirror ref chưa kịp render lại giữa rotate và move); effects commit áp dụng tuần tự theo thứ tự phát (như React functional-update batching). */
class FakeApp {
  instances: SceneInstance[];
  state: HandSessionState = createHandSessionState();
  recorded: HandSessionEffect[] = [];
  constructor(instances: SceneInstance[]) {
    this.instances = instances.map((i) => ({
      ...i,
      transform: { ...i.transform, positionM: [...i.transform.positionM] as [number, number, number], rotationRad: [...i.transform.rotationRad] as [number, number, number] },
      instanceState: { ...i.instanceState },
    }));
  }
  applyEffects(effects: HandSessionEffect[]): void {
    for (const fx of effects) {
      if (fx.kind === 'commit-position') {
        this.instances = applyPositionPatch(this.instances, fx.instanceId, fx.positionM);
      } else if (fx.kind === 'commit-rotation') {
        this.instances = applyRotationPatch(this.instances, fx.instanceId, fx.yawRad);
      } else if (fx.kind === 'commit-incident-angle') {
        this.instances = applyIncidentAnglePatch(this.instances, fx.instanceId, fx.angleDeg);
      } else {
        this.recorded.push(fx);
      }
    }
  }
  /** Một tick: tất cả event dùng chung ctx snapshot lúc đầu tick. */
  dispatchTick(events: HandEvent[], nowMs: number): void {
    const ctx = mkCtx(this.instances, nowMs);
    for (const e of events) {
      const r = applyHandEvent(this.state, e, ctx);
      this.state = r.state;
      this.applyEffects(r.effects);
    }
  }
  /** Một tick rơi: ctx tươi theo instances hiện tại (mỗi khung rAF có render xen giữa). */
  tickDrop(nowMs: number): void {
    const r = stepHandDrop(this.state, mkCtx(this.instances, nowMs));
    this.state = r.state;
    this.applyEffects(r.effects);
  }
  find(instanceId: string): SceneInstance | undefined {
    return this.instances.find((i) => i.instanceId === instanceId);
  }
}

console.log('--- §0: Fixture + hằng số xoay (khóa chống sửa nhầm luật xoay) ---');
{
  check('vùng chết xoay = 1°/khung', HAND_ROTATE_DEADZONE_DEG === 1);
  check('kẹp tốc độ xoay = ±5°/khung (V51 nới từ 3°)', HAND_ROTATE_MAX_DEG_PER_FRAME === 5);
  check('cửa sổ xác nhận xoay = 100 ms', HAND_ROTATE_CONFIRM_MS === 100);
  check('dấu chiều xoay HAND_ROTATE_SIGN = -1 (không đổi — ước lượng chờ kiểm tay thật)', HAND_ROTATE_SIGN === -1);
  const s0 = createHandSessionState();
  check('createHandSessionState: grab/rotate/lastReleased null, drops rỗng', s0.grab === null && s0.rotate === null && s0.lastReleased === null && Object.keys(s0.drops).length === 0);
  const fx = [
    mkInst('bkr-1', BKR, [0, 0, 0], 'bench'),
    mkInst('slb-1', SLB, [0.3, 0, 0], 'bench', null, true, { incidentAngleDeg: 45 }),
    mkInst('thm-1', THM, [0, 0.035, 0], 'inside-vessel', 'bkr-1'),
  ];
  check('fixture 3 instance đúng assetId (BKR/SLB/THM)', fx[0].assetId === BKR && fx[1].assetId === SLB && fx[2].assetId === THM);
  check('fixture THM gắn trong cốc (inside-vessel → bkr-1)', fx[2].instanceState.attachmentSlot === 'inside-vessel' && fx[2].instanceState.attachedToInstanceId === 'bkr-1');
  check('fixture SLB có incidentAngleDeg = 45', fx[1].instanceState.incidentAngleDeg === 45);
  check('findNearestHandTarget: tay tại tâm BKR → BKR', findNearestHandTarget(fx, 0, 0, 0, new Set([BKR]), null, 1000)?.instanceId === 'bkr-1');
}

console.log('--- §1: Patch tách trường (tầng 1) — bất biến §2.1 ---');
{
  const xs = [
    mkInst('bkr-1', BKR, [0.1, 0, 0.2], 'bench', null, true, { incidentAngleDeg: 30, readRefractedAngleDeg: 28 }),
    mkInst('slb-1', SLB, [0.3, 0, 0], 'bench', null, true, { incidentAngleDeg: 45 }),
  ];
  const before = JSON.stringify(xs);
  const moved = applyPositionPatch(xs, 'bkr-1', [0.15, 0.05, 0.25]);
  check('applyPositionPatch: vị trí mới đúng', moved[0].transform.positionM[0] === 0.15 && moved[0].transform.positionM[1] === 0.05 && moved[0].transform.positionM[2] === 0.25);
  check('applyPositionPatch: rotationRad giữ nguyên từng phần tử', moved[0].transform.rotationRad[0] === 0 && moved[0].transform.rotationRad[1] === 0 && moved[0].transform.rotationRad[2] === 0);
  check('applyPositionPatch: displayScale + instanceState giữ nguyên', moved[0].transform.displayScale[0] === 1 && moved[0].instanceState.incidentAngleDeg === 30 && moved[0].instanceState.readRefractedAngleDeg === 28);
  check('applyPositionPatch: instance khác không đổi', moved[1] === xs[1]);
  check('applyPositionPatch: không mutate mảng gốc', JSON.stringify(xs) === before);
  const rotated = applyRotationPatch(xs, 'bkr-1', rad(30));
  check('applyRotationPatch: yaw mới đúng', close(rotated[0].transform.rotationRad[1], rad(30)));
  check('applyRotationPatch: chỉ đổi [1], giữ [0] và [2]', rotated[0].transform.rotationRad[0] === 0 && rotated[0].transform.rotationRad[2] === 0);
  check('applyRotationPatch: positionM giữ nguyên từng phần tử', rotated[0].transform.positionM[0] === 0.1 && rotated[0].transform.positionM[1] === 0 && rotated[0].transform.positionM[2] === 0.2);
  check('applyRotationPatch: instanceState giữ nguyên', rotated[0].instanceState.incidentAngleDeg === 30);
  const angled = applyIncidentAnglePatch(xs, 'slb-1', 60);
  check('applyIncidentAnglePatch: góc mới đúng', angled[1].instanceState.incidentAngleDeg === 60);
  check('applyIncidentAnglePatch: transform giữ nguyên', angled[1].transform.positionM[0] === 0.3 && angled[1].transform.rotationRad[1] === 0);
  check('applyIncidentAnglePatch: instanceState khác giữ nguyên', angled[1].instanceState.readRefractedAngleDeg === undefined && angled[0] === xs[0]);
  // Giao hoán: position→rotation và rotation→position cho cùng mảng cuối.
  const pr = applyRotationPatch(applyPositionPatch(xs, 'bkr-1', [0.15, 0.05, 0.25]), 'bkr-1', rad(30));
  const rp = applyPositionPatch(applyRotationPatch(xs, 'bkr-1', rad(30)), 'bkr-1', [0.15, 0.05, 0.25]);
  check('GIAO HOÁN: position→rotation và rotation→position cho cùng mảng cuối (deep-equal)', JSON.stringify(pr) === JSON.stringify(rp));
  check('patch instance không tồn tại → mảng không đổi (không throw)', JSON.stringify(applyPositionPatch(xs, 'khong-co', [1, 1, 1])) === before && JSON.stringify(applyRotationPatch(xs, 'khong-co', 1)) === before && JSON.stringify(applyIncidentAnglePatch(xs, 'khong-co', 1)) === before);
}

console.log('--- §2: Chuỗi rotate→move cùng tick (tầng 2, fake App) — test chính KT-01 ---');
{
  const t0 = 10000;
  // 10 tick, mỗi tick rotate(+2°) rồi move(+1 cm X).
  const app = new FakeApp([mkInst('bkr-1', BKR, [0, 0, 0], 'bench')]);
  app.dispatchTick([{ type: 'grab', point: point(0, 0, 0.1) }], t0);
  check('grab BKR thành công', app.state.grab?.instanceId === 'bkr-1');
  for (let i = 1; i <= 10; i++) {
    const t = t0 + i * 150;
    const x = 0.01 * i;
    app.dispatchTick(
      [
        { type: 'rotate', deltaYawRad: rad(2), pointA: point(x + 0.02, 0, 0.05), pointB: point(x - 0.02, 0, 0.05) },
        { type: 'move', point: point(x, 0, 0.1) },
      ],
      t,
    );
  }
  const bkr = app.find('bkr-1')!;
  check('10 tick rotate→move: yaw cuối = +20° (không mất độ nào)', close(deg(bkr.transform.rotationRad[1]), 20, 1e-9), `yaw=${deg(bkr.transform.rotationRad[1])}°`);
  check('10 tick rotate→move: vị trí cuối = +10 cm X', close(bkr.transform.positionM[0], 0.1, 1e-9) && close(bkr.transform.positionM[2], 0, 1e-9), `x=${bkr.transform.positionM[0]}`);
  // Thứ tự đảo (move rồi rotate) cho cùng kết quả cuối.
  const app2 = new FakeApp([mkInst('bkr-1', BKR, [0, 0, 0], 'bench')]);
  app2.dispatchTick([{ type: 'grab', point: point(0, 0, 0.1) }], t0);
  for (let i = 1; i <= 10; i++) {
    const t = t0 + i * 150;
    const x = 0.01 * i;
    app2.dispatchTick(
      [
        { type: 'move', point: point(x, 0, 0.1) },
        { type: 'rotate', deltaYawRad: rad(2), pointA: point(x + 0.02, 0, 0.05), pointB: point(x - 0.02, 0, 0.05) },
      ],
      t,
    );
  }
  const bkr2 = app2.find('bkr-1')!;
  check('thứ tự đảo (move→rotate): yaw cuối vẫn +20°', close(deg(bkr2.transform.rotationRad[1]), 20, 1e-9), `yaw=${deg(bkr2.transform.rotationRad[1])}°`);
  check('thứ tự đảo (move→rotate): vị trí cuối vẫn +10 cm X', close(bkr2.transform.positionM[0], 0.1, 1e-9), `x=${bkr2.transform.positionM[0]}`);
  // Move liên tục không xoay → yaw không đổi từng bit.
  const app3 = new FakeApp([mkInst('bkr-1', BKR, [0, 0, 0], 'bench')]);
  app3.dispatchTick([{ type: 'grab', point: point(0, 0, 0.1) }], t0);
  for (let i = 1; i <= 5; i++) {
    app3.dispatchTick([{ type: 'move', point: point(0.01 * i, 0, 0.1) }], t0 + i * 150);
  }
  check('move liên tục không xoay → yaw không đổi từng bit (= 0)', app3.find('bkr-1')!.transform.rotationRad[1] === 0);
  check('move liên tục không xoay → vị trí +5 cm X', close(app3.find('bkr-1')!.transform.positionM[0], 0.05, 1e-9));
  // Rotate liên tục không di chuyển → vị trí không đổi từng bit.
  const app4 = new FakeApp([mkInst('bkr-1', BKR, [0, 0, 0], 'bench')]);
  app4.dispatchTick([{ type: 'grab', point: point(0, 0, 0.1) }], t0);
  for (let i = 1; i <= 5; i++) {
    app4.dispatchTick(
      [{ type: 'rotate', deltaYawRad: rad(2), pointA: point(0.02, 0, 0.05), pointB: point(-0.02, 0, 0.05) }],
      t0 + i * 150,
    );
  }
  const bkr4 = app4.find('bkr-1')!;
  check('rotate liên tục không di chuyển → vị trí không đổi từng bit', bkr4.transform.positionM[0] === 0 && bkr4.transform.positionM[1] === 0 && bkr4.transform.positionM[2] === 0);
  check('rotate liên tục không di chuyển → yaw = +10°', close(deg(bkr4.transform.rotationRad[1]), 10, 1e-9));
}

console.log('--- §3: Buông trong lúc xoay — A4 (tầng 2) ---');
{
  const t0 = 20000;
  const app = new FakeApp([mkInst('slb-1', SLB, [0.2, 0, 0], 'bench', null, true, { incidentAngleDeg: 45 })]);
  app.dispatchTick([{ type: 'grab', point: point(0.2, 0, 0.2) }], t0);
  check('grab SLB thành công', app.state.grab?.instanceId === 'slb-1');
  // Xoay 9 tick × +3° = +27°.
  for (let i = 1; i <= 9; i++) {
    app.dispatchTick(
      [{ type: 'rotate', deltaYawRad: rad(3), pointA: point(0.22, 0, 0.02), pointB: point(0.18, 0, 0.02) }],
      t0 + i * 150,
    );
  }
  check('xoay tích lũy 27° trước khi buông', close(deg(app.find('slb-1')!.transform.rotationRad[1]), 27, 1e-9));
  check('góc tới SLB lúc này = 45 + 27 = 72', app.find('slb-1')!.instanceState.incidentAngleDeg === 72);
  // rotate-end + release CÙNG tick, rồi 30 tick rơi (dt = 1/60 s).
  app.dispatchTick(
    [
      { type: 'rotate-end' },
      { type: 'release', point: point(0.2, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } },
    ],
    t0 + 10 * 150,
  );
  check('drop session đã tạo sau release', app.state.drops['slb-1'] !== undefined);
  let t = t0 + 10 * 150;
  for (let i = 0; i < 30; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  const slb = app.find('slb-1')!;
  check('sau 30 tick rơi: không còn drop session (đã landed)', Object.keys(app.state.drops).length === 0);
  check('sau khi landed: yaw cuối = yaw lúc rotate-end (+27°, không mất độ nào)', close(deg(slb.transform.rotationRad[1]), 27, 1e-9), `yaw=${deg(slb.transform.rotationRad[1])}°`);
  check('SLB parity: incidentAngleDeg = 72 khớp yaw (45 + 27, sai số < 0,5°)', Math.abs((slb.instanceState.incidentAngleDeg ?? 0) - (45 + deg(slb.transform.rotationRad[1]))) < 0.5);
  check('vật đáp đúng điểm (x = 0,2, z = 0 — không lái sai vì yaw)', close(slb.transform.positionM[0], 0.2, 1e-9) && close(slb.transform.positionM[2], 0, 1e-9) && slb.transform.positionM[1] === 0, `pos=${slb.transform.positionM}`);
}

console.log('--- §4: Tắt camera / mất tay giữa lúc xoay + xóa vật giữa vòng rơi ---');
{
  const t0 = 30000;
  // rotate-end (cleanup) + tracking-lost cùng tick → như §3.
  const app = new FakeApp([mkInst('slb-1', SLB, [0.2, 0, 0], 'bench', null, true, { incidentAngleDeg: 45 })]);
  app.dispatchTick([{ type: 'grab', point: point(0.2, 0, 0.2) }], t0);
  for (let i = 1; i <= 5; i++) {
    app.dispatchTick(
      [{ type: 'rotate', deltaYawRad: rad(2), pointA: point(0.22, 0, 0.02), pointB: point(0.18, 0, 0.02) }],
      t0 + i * 150,
    );
  }
  check('xoay tích lũy 10° trước khi mất tay', close(deg(app.find('slb-1')!.transform.rotationRad[1]), 10, 1e-9));
  app.dispatchTick(
    [{ type: 'rotate-end' }, { type: 'tracking-lost', point: point(0.2, 0, 0.15) }],
    t0 + 6 * 150,
  );
  check('tracking-lost đã tạo drop session (vận tốc 0)', app.state.drops['slb-1'] !== undefined && app.state.drops['slb-1'].vy === 0);
  check('tracking-lost đã notify mất dấu tay', app.recorded.some((fx) => fx.kind === 'notify' && fx.message.includes('Mất dấu tay')));
  let t = t0 + 6 * 150;
  for (let i = 0; i < 30; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  check('mất tay giữa lúc xoay: yaw cuối giữ 10° sau khi landed', close(deg(app.find('slb-1')!.transform.rotationRad[1]), 10, 1e-9));
  check('mất tay giữa lúc xoay: vật đáp y = 0', app.find('slb-1')!.transform.positionM[1] === 0);
  // Xóa vật giữa vòng rơi → kết thúc lặng lẽ, không effect, không throw (ranh giới KT-02, §6).
  const app2 = new FakeApp([mkInst('bkr-1', BKR, [0, 0, 0], 'bench')]);
  app2.dispatchTick([{ type: 'grab', point: point(0, 0, 0.1) }], t0);
  app2.dispatchTick([{ type: 'release', point: point(0, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  check('drop BKR đã tạo', app2.state.drops['bkr-1'] !== undefined);
  for (let i = 0; i < 5; i++) app2.tickDrop(t0 + 150 + (i + 1) * (1000 / 60));
  app2.instances = app2.instances.filter((i) => i.instanceId !== 'bkr-1');
  let threw = false;
  let fxAfterDelete: HandSessionEffect[] = [];
  try {
    const before = app2.recorded.length;
    app2.tickDrop(t0 + 150 + 6 * (1000 / 60));
    fxAfterDelete = app2.recorded.slice(before);
  } catch {
    threw = true;
  }
  check('xóa vật giữa vòng rơi: không throw', !threw);
  check('xóa vật giữa vòng rơi: drop kết thúc lặng lẽ (không còn session)', Object.keys(app2.state.drops).length === 0);
  check('xóa vật giữa vòng rơi: không còn effect commit nào sau khi xóa', fxAfterDelete.length === 0);
  // Hai vật rơi đồng thời (đính chính thiết kế — drops là map, không đơn trị).
  const app3 = new FakeApp([
    mkInst('bkr-1', BKR, [0, 0, 0], 'bench'),
    mkInst('slb-1', SLB, [0.4, 0, 0], 'bench', null, true, { incidentAngleDeg: 45 }),
  ]);
  app3.dispatchTick([{ type: 'grab', point: point(0, 0, 0.1) }], t0);
  app3.dispatchTick([{ type: 'release', point: point(0, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  app3.dispatchTick([{ type: 'grab', point: point(0.4, 0, 0.1) }], t0 + 200);
  app3.dispatchTick([{ type: 'release', point: point(0.4, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 350);
  check('hai vật rơi đồng thời: cả 2 drop session cùng tồn tại', app3.state.drops['bkr-1'] !== undefined && app3.state.drops['slb-1'] !== undefined);
  let t3 = t0 + 350;
  for (let i = 0; i < 30; i++) {
    t3 += 1000 / 60;
    app3.tickDrop(t3);
  }
  check('hai vật rơi đồng thời: cả 2 đều landed (không vật nào lơ lửng)', Object.keys(app3.state.drops).length === 0 && app3.find('bkr-1')!.transform.positionM[1] === 0 && app3.find('slb-1')!.transform.positionM[1] === 0);
}

console.log('--- §5: SLB/PRM — parity yaw hình vs góc tới + khóa hành vi kẹp ---');
{
  const t0 = 40000;
  // SLB từ 45° thêm +60°: yaw tăng đủ 60° (không kẹp), góc kẹp ở 85°.
  const app = new FakeApp([mkInst('slb-1', SLB, [0.2, 0, 0], 'bench', null, true, { incidentAngleDeg: 45 })]);
  app.dispatchTick([{ type: 'grab', point: point(0.2, 0, 0.2) }], t0);
  for (let i = 1; i <= 20; i++) {
    app.dispatchTick(
      [{ type: 'rotate', deltaYawRad: rad(3), pointA: point(0.22, 0, 0.02), pointB: point(0.18, 0, 0.02) }],
      t0 + i * 150,
    );
  }
  const slb = app.find('slb-1')!;
  check('SLB +60°: rotationRad[1] tăng đủ 60° (yaw KHÔNG kẹp — hành vi hiện tại)', close(deg(slb.transform.rotationRad[1]), 60, 1e-9), `yaw=${deg(slb.transform.rotationRad[1])}°`);
  check('SLB +60°: incidentAngleDeg kẹp ở 85° (45 + 60 = 105 → kẹp)', slb.instanceState.incidentAngleDeg === 85, `angle=${slb.instanceState.incidentAngleDeg}`);
  // PRM từ 20° thêm −30°: yaw giảm đủ 30°, góc kẹp ở 20°.
  const app2 = new FakeApp([mkInst('prm-1', PRM, [-0.3, 0, 0], 'bench', null, true, { incidentAngleDeg: 20 })]);
  app2.dispatchTick([{ type: 'grab', point: point(-0.3, 0, 0.2) }], t0);
  for (let i = 1; i <= 10; i++) {
    app2.dispatchTick(
      [{ type: 'rotate', deltaYawRad: rad(-3), pointA: point(-0.28, 0, 0.02), pointB: point(-0.32, 0, 0.02) }],
      t0 + i * 150,
    );
  }
  const prm = app2.find('prm-1')!;
  check('PRM −30°: rotationRad[1] giảm đủ 30° (yaw không kẹp)', close(deg(prm.transform.rotationRad[1]), -30, 1e-9), `yaw=${deg(prm.transform.rotationRad[1])}°`);
  check('PRM −30°: incidentAngleDeg kẹp ở 20° (20 − 30 = −10 → kẹp)', prm.instanceState.incidentAngleDeg === 20, `angle=${prm.instanceState.incidentAngleDeg}`);
  // Guard WF-07 đọc incidentAngleDeg mới (EXPERIMENT_WORKFLOWS thật).
  const lsr = mkInst('lsr-1', LSR, [-0.4, 0, 0], 'bench', null, true, { isPoweredOn: true });
  const slb45 = mkInst('slb-1', SLB, [0.2, 0, 0], 'bench', null, true, { incidentAngleDeg: 45 });
  const g45 = guard('WF-07', 2, [lsr, slb45]);
  check('guard WF-07 s2 pass (s2e) khi incidentAngleDeg = 45', g45.isPassed === true && g45.reasonKey === 'guard.wf07.s2e', g45.reasonKey);
  const slb72 = mkInst('slb-1', SLB, [0.2, 0, 0], 'bench', null, true, { incidentAngleDeg: 72 });
  const g72 = guard('WF-07', 2, [lsr, slb72]);
  check('guard WF-07 s2 fail (s2d) khi incidentAngleDeg = 72 (xoay tay xong chưa về 45°)', g72.isPassed === false && g72.reasonKey === 'guard.wf07.s2d', g72.reasonKey);
  // Wrapper góc không reconcile: commit góc không đổi instanceState khác.
  const xs = [mkInst('slb-1', SLB, [0.2, 0, 0], 'bench', null, true, { incidentAngleDeg: 45, readRefractedAngleDeg: 28 })];
  const angled = applyIncidentAnglePatch(xs, 'slb-1', 60);
  check('commit góc: readRefractedAngleDeg giữ nguyên (không reconcile)', angled[0].instanceState.readRefractedAngleDeg === 28);
  check('commit góc: attachmentSlot giữ nguyên', angled[0].instanceState.attachmentSlot === 'bench');
}

console.log('--- §6: Bàn phím trong lúc xoay (mô phỏng handleKeyMove) ---');
{
  const t0 = 50000;
  const app = new FakeApp([mkInst('bkr-1', BKR, [0, 0, 0], 'bench')]);
  app.dispatchTick([{ type: 'grab', point: point(0, 0, 0.1) }], t0);
  for (let i = 1; i <= 5; i++) {
    app.dispatchTick(
      [{ type: 'rotate', deltaYawRad: rad(2), pointA: point(0.02, 0, 0.05), pointB: point(-0.02, 0, 0.05) }],
      t0 + i * 150,
    );
  }
  const yawBefore = app.find('bkr-1')!.transform.rotationRad[1];
  check('đang xoay 10° trước khi bấm phím', close(deg(yawBefore), 10, 1e-9));
  // Mô phỏng handleKeyMove: commitHandPosition = applyPositionPatch (chỉ
  // đổi vị trí, không chạm yaw) — phím mũi tên phải +1 cm X.
  const posBefore = [...app.find('bkr-1')!.transform.positionM];
  app.instances = applyPositionPatch(app.instances, 'bkr-1', [posBefore[0] + 0.01, posBefore[1], posBefore[2]]);
  check('phím trong lúc xoay: vị trí đổi +1 cm X', close(app.find('bkr-1')!.transform.positionM[0], 0.01, 1e-9));
  check('phím trong lúc xoay: yaw không đổi từng bit', app.find('bkr-1')!.transform.rotationRad[1] === yawBefore);
  // Check tĩnh: handleKeyMove trong App dùng commitHandPosition, không còn full-replace.
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const kmStart = appSrc.indexOf('const handleKeyMove');
  const kmEnd = appSrc.indexOf('}, [selectedInstanceId, scene.instances, commitHandPosition]);');
  const kmBody = appSrc.slice(kmStart, kmEnd);
  check('App handleKeyMove gọi commitHandPosition', kmBody.includes('commitHandPosition(selectedInstanceId, [nx, ny, nz])'));
  check('App handleKeyMove không còn gọi handleUpdateInstanceTransform', !kmBody.includes('handleUpdateInstanceTransform'));
  check('App handleKeyMove vẫn kẹp theo mép bbox (clampToBench)', kmBody.includes('clampToBench'));
}

console.log('--- §7: Khóa tĩnh (đọc source) ---');
{
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const hsCode = hsSrc.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  // Đường tay không còn gọi handleUpdateInstanceTransform.
  const heStart = appSrc.indexOf('const handleHandEvent = useCallback(');
  const heEnd = appSrc.indexOf('// Vòng 16 §1 (1b): nhận verdict thả tay vào ống đong');
  const heBody = appSrc.slice(heStart, heEnd);
  check('đường tay (handleHandEvent shell) không gọi handleUpdateInstanceTransform', !heBody.includes('handleUpdateInstanceTransform('));
  check('App vẫn giữ handleUpdateInstanceTransform cho chuột (không xóa hàm)', appSrc.includes('const handleUpdateInstanceTransform = useCallback('));
  // 3 wrapper commit vẫn gọi reconcile (vị trí/yaw), wrapper góc không reconcile.
  const wStart = appSrc.indexOf('const commitHandPosition');
  const wEnd = appSrc.indexOf('const requestHandRedockVerdict');
  const wBody = appSrc.slice(wStart, wEnd);
  const reconcileCount = (wBody.match(/reconcileCumulativeLabMeasurements\(/g) ?? []).length;
  check('3 wrapper: commitHandPosition + commitHandYaw gọi reconcile (đúng 2 lần)', reconcileCount === 2, `${reconcileCount} lần`);
  check('3 wrapper: commitHandIncidentAngle KHÔNG reconcile (giữ hành vi cũ)', !wBody.slice(wBody.indexOf('const commitHandIncidentAngle')).includes('reconcileCumulativeLabMeasurements'));
  // tickHandDrop không tham chiếu rotationRad.
  const tickStart = appSrc.indexOf('const tickHandDrop');
  const tickEnd = appSrc.indexOf('const handleHandEvent = useCallback(');
  const tickBody = appSrc.slice(tickStart, tickEnd);
  check('tickHandDrop không tham chiếu rotationRad', !tickBody.includes('rotationRad'));
  // handSession thuần: không rAF, không setScene, không window.
  check('handSession.ts không có requestAnimationFrame', !hsSrc.includes('requestAnimationFrame'));
  check('handSession.ts không có setScene (module thuần)', !hsSrc.includes('setScene('));
  check('handSession.ts không chạm window/document/localStorage', !/\b(window|document|localStorage)\s*\./.test(hsCode));
  check('App.tsx chỉ còn 4 requestAnimationFrame (đều là tickHandDrop; +watchdog/lưới an toàn 12/12)', (appSrc.match(/requestAnimationFrame\(/g) ?? []).length === 4);
  // createHandDropSession không khóa yaw lúc tạo session: yaw KHÔNG được
  // lưu vào drop (check 'drop.rotationRad' dưới đây) và vòng rơi đọc yaw
  // tươi mỗi tick. Lần duy nhất hàm này chạm rotationRad là Vòng 60 —
  // tính footprint đã xoay của vật để kẹp đích khay chờ (stagingTarget),
  // không phải khóa yaw: chỉ đúng 1 lần, đúng dạng rotatedHalfExtentM.
  const cdsStart = hsSrc.indexOf('function createHandDropSession(');
  const cdsEnd = hsSrc.indexOf('\n}\n', cdsStart);
  const cdsBody = hsSrc.slice(cdsStart, cdsEnd);
  const cdsRotationUses = (cdsBody.match(/rotationRad/g) ?? []).length;
  check(
    'createHandDropSession không khóa yaw lúc buông (rotationRad chỉ để tính footprint khay V60, không lưu vào drop)',
    cdsRotationUses === 1 &&
      cdsBody.includes('rotatedHalfExtentM(bbox, inst.transform.rotationRad[1] ?? 0)') &&
      !cdsBody.includes('rotationRad:'),
    `rotationRad xuất hiện ${cdsRotationUses} lần`,
  );
  // stepHandDrop đọc yaw tươi từ ctx mỗi tick (không khóa inst).
  check('stepHandDrop lookup instance tươi từ ctx.instances mỗi tick', hsSrc.includes('const inst = ctx.instances.find((i) => i.instanceId === instanceId);'));
  check('handSession.ts không có drop.rotationRad (drop không giữ yaw)', !hsSrc.includes('drop.rotationRad'));
  // Panel không đổi thứ tự khối xoay → move.
  const panelSrc = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(
    'HandCameraPanel: khối xoay phát rotate TRƯỚC move (thứ tự cũ giữ nguyên)',
    panelSrc.indexOf("emitHandEvent({ type: 'rotate'") < panelSrc.indexOf("emitHandEvent({ type: 'move'"),
  );
  check('HandCameraPanel: không thêm loại HandEvent mới (chỉ rotate/rotate-end đã có)', panelSrc.includes("type: 'rotate-end'"));
}

console.log('--- §8: Hồi quy — chạy lại các suite liên quan, số cũ còn nguyên ---');
{
  const suites: Array<{ file: string; expected: number; name: string }> = [
    { file: 'scripts/verify-vong30-hand-gd5.ts', expected: 256, name: 'Vòng 30 hand-gd5' },
    { file: 'scripts/verify-vong26-hand-depth.ts', expected: 126, name: 'Vòng 26 hand-depth' },
    { file: 'scripts/verify-vong27-hand-two.ts', expected: 114, name: 'Vòng 27 hand-two' },
    { file: 'scripts/verify-vong28-hand-perf.ts', expected: 69, name: 'Vòng 28 hand-perf' },
    { file: 'scripts/verify-hand-tracking.ts', expected: 33, name: 'hand-tracking' }, // Lane 1 sửa crash isTap (V80 2.x): script nay 33 check, 33/0 — kỳ vọng cũ 31 lỗi thời
    { file: 'scripts/verify-vong31-hand-gauze-drop.ts', expected: 54, name: 'Vòng 31 hand-gauze-drop' },
    { file: 'scripts/verify-vong29-hand-drop-landing.ts', expected: 92, name: 'Vòng 29 hand-drop-landing' },
    { file: 'scripts/verify-vong16-hand-cylinder-drop.ts', expected: 50, name: 'Vòng 16 cylinder-drop' },
    { file: 'scripts/verify-vong16-hand-hardening.ts', expected: 30, name: 'Vòng 16 hand-hardening' },
  ];
  for (const s of suites) {
    try {
      const out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      const m = out.match(/(\d+) PASSED, (\d+) FAILED/);
      const n = m ? Number(m[1]) : -1;
      const f = m ? Number(m[2]) : -1;
      check(`${s.name}: ${s.expected} PASSED, 0 FAILED`, n === s.expected && f === 0, `được ${n} PASSED, ${f} FAILED`);
    } catch (e) {
      check(`${s.name}: exit 0 + ${s.expected} PASSED`, false, 'script exit != 0');
    }
  }
  try {
    const out = execSync('npx tsx scripts/verify-i18n.ts', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const m = out.match(/(\d+) PASSED, (\d+) FAILED, (\d+) SKIPPED/);
    // V37: 260/0/1 (trước V37 là 256/0/2 — probe N9 render card khi đó SKIP;
    // V37 bỏ import CSS KaTeX thừa khỏi MathFormula nên N9 render thật, +4
    // PASS, −1 SKIP; chỉ còn N10 skip vì modal cần window).
    check(
      'verify-i18n: 260 PASSED / 0 FAILED / 1 SKIP',
      !!m && Number(m[1]) === 260 && Number(m[2]) === 0 && Number(m[3]) === 1,
      m ? m[0] : 'không parse được tổng kết',
    );
  } catch {
    check('verify-i18n: exit 0 + 260 PASSED', false, 'script exit != 0');
  }
}

console.log(`\nVòng 32 rotate-race: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
