/**
 * Verify + đo ẢO gói chức năng trên vật / xoay / mượt Z (24/12/2026 tối).
 * Người dùng ảo ngắm bằng ĐẦU NGÓN chụm: aimPoint = đích + nhiễu,
 * point lm9 = aim + offset hệ thống (40 mm ngang, 40 mm cao — kiểm
 * định D). Trước = không aimPoint (ngắm lm9, hitbox cũ qua cờ tắt
 * mô phỏng bằng cách không truyền aim + offset nguyên vẹn).
 * Số ẢO, không thay cổng tay thật ≥16/20, oan ≤1/20.
 * Chạy: npx tsx scripts/verify-chuc-nang-van-day-xoay-muot-20261224.ts
 */
import { applyHandEvent, createHandSessionState, type HandSessionContext } from '../src/hand-tracking/handSession';
import type { HandTerminalAnchor, HandValveAnchor } from '../src/hand-tracking/handWiring';
import { handTerminalGrabRadiusM, handValveHitRadiusM, HAND_FUNC_APPROACH_RADIUS_M } from '../src/hand-tracking/handWiring';
import {
  TwoHandViewportRotateTracker, makeHandPointFilters, stepHandPoint,
  pinchAimLandmark, pinchAimBenchPoint, handViewportRotateK, clearHandFuncCache,
  depthCalibrationReminderNeeded, benchPointFromHand, classifyFingerPose,
  computePinchRatio, DepthTrustTracker, handSizePx, isGrabPinch,
  palmLandmarksInFrame, palmNormalAbsZ, HandIntentMachine,
  DEFAULT_HAND_SIZE_REF_RATIO, type BenchPoint, type Landmark,
} from '../src/hand-tracking/handMath';
import type { SceneInstance } from '../src/domain/types';

let pass = 0, fail = 0;
const check = (n: string, ok: boolean, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? ` — ${d}` : ''}`); };
// RNG cố định + Gauss
let seed = 20261224;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

const term = (id: string, tid: string, x: number, z: number, h = 0.02): HandTerminalAnchor =>
  ({ instanceId: id, terminalId: tid, polarity: null, labelShortVi: tid, x, z, heightM: h, wiredToKeys: [] });
const terminals = [term('psu', 'pos', 0, 0), term('psu', 'neg', 0.017, 0), term('res', 'a', 0.2, 0, 0.006), term('res', 'b', 0.29, 0, 0.006), term('k', 'a', 0.35, 0.1), term('k', 'b', 0.4, 0.1)];
const valves: HandValveAnchor[] = [
  { valveId: 'stopcock_valve', instanceId: 'funnel', x: 0.45, z: -0.1, heightM: 0.142 },
  { valveId: 'dispenser_valve_tap', instanceId: 'dispenser', x: -0.45, z: -0.1, heightM: 0.288 },
];
const mkInst = (id: string, x: number, z: number) => ({ instanceId: id, assetId: id, visible: true, transform: { positionM: [x, 0, z], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] }, instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null } }) as unknown as SceneInstance;
const instances = [mkInst('psu', 0.008, -0.03), mkInst('res', 0.245, 0), mkInst('funnel', 0.45, -0.1), mkInst('dispenser', -0.45, -0.1), mkInst('k', 0.375, 0.1)];
const ctx = (nowMs: number): HandSessionContext => ({
  instances, workflowAssetIds: new Set(), getAsset: () => undefined, gravityMps2: 9.80665,
  nowMs, resolveArchetype: () => undefined, selectedInstanceId: null,
  terminalAnchors: terminals, valveAnchors: valves,
  translateFn: (k) => k, displayNameOf: (id) => id ?? '',
});

// Ngắm đầu ngón: aim = đích + nhiễu σ6mm/5mm; lm9 lệch +40mm x, +40mm cao
function trial(target: BenchPoint, useAim: boolean): 'affordance' | 'grab-parent' | 'tie' | 'none' {
  const aim: BenchPoint = { x: target.x + gauss() * 0.006, z: target.z + gauss() * 0.006, heightM: target.heightM + gauss() * 0.005 };
  const lm9: BenchPoint = { x: aim.x + 0.04, z: aim.z, heightM: aim.heightM + 0.04 };
  let r = applyHandEvent(createHandSessionState(),
    { type: 'grab', point: lm9, ...(useAim ? { aimPoint: aim } : {}) }, ctx(0));
  // Vòng 3: cọc vật nhỏ chờ phân xử — panel cấp move giữ yên, 500ms → kéo dây
  if (r.state.funcPending) {
    r = applyHandEvent(r.state, { type: 'move', point: lm9, aimPoint: aim }, ctx(550));
  }
  if (r.state.wireDrag || r.state.valveDwell) return 'affordance';
  if (r.state.affordanceTieLock) return 'tie';
  if (r.state.grab) return 'grab-parent';
  return 'none';
}
for (const [name, target] of [
  ['van phễu', { x: 0.45, z: -0.1, heightM: 0.142 }],
  ['van bình cấp nước', { x: -0.45, z: -0.1, heightM: 0.288 }],
  ['cọc PSU+', { x: 0, z: 0, heightM: 0.02 }],
  ['cọc khóa K', { x: 0.35, z: 0.1, heightM: 0.02 }],
] as const) {
  for (const useAim of [false, true]) {
    seed = 777;
    let aff = 0, grabParent = 0;
    for (let i = 0; i < 200; i++) { const r = trial(target, useAim); if (r === 'affordance') aff++; if (r === 'grab-parent') grabParent++; }
    console.log(`ẢO ${name} ${useAim ? 'aim đầu ngón' : 'ngắm lm9 cũ'}: affordance ${aff}/200, cầm-nhầm-vật ${grabParent}/200`);
    if (useAim) check(`${name}: aim đầu ngón affordance ≥90% + cầm nhầm ≤5%`, aff >= 180 && grabParent <= 10, `${aff}/200, nhầm ${grabParent}`);
  }
}
check('hitbox gói chức năng vòng 4: cọc 46mm, van 68mm, tiệm cận 75mm',
  handTerminalGrabRadiusM() === 0.046 && handValveHitRadiusM() === 0.068 && HAND_FUNC_APPROACH_RADIUS_M === 0.075);
// Cổng nhắc hiệu chuẩn sâu: lệch 25% chưa hiệu chuẩn → nhắc; đã hiệu chuẩn / lệch nhỏ → không
check('nhắc hiệu chuẩn: lệch 1,25/0,8 chưa hiệu chuẩn → nhắc',
  depthCalibrationReminderNeeded({ calibrated: false, medianSizeRatio: 1.25 }) &&
  depthCalibrationReminderNeeded({ calibrated: false, medianSizeRatio: 0.8 }));
check('nhắc hiệu chuẩn: đã hiệu chuẩn hoặc lệch 1,05 → không nhắc',
  !depthCalibrationReminderNeeded({ calibrated: true, medianSizeRatio: 1.25 }) &&
  !depthCalibrationReminderNeeded({ calibrated: false, medianSizeRatio: 1.05 }));
// Rollback trọn (P1 D): cờ tắt, chụm gần van trượt hitbox cũ → cầm vật cha như live 56b895e5
{
  const store = new Map<string, string>([['openlab:hand-func', 'off']]);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
  };
  clearHandFuncCache();
  const r = applyHandEvent(createHandSessionState(),
    { type: 'grab', point: { x: 0.45 + 0.045, z: -0.1, heightM: 0.142 } }, ctx(0));
  check('rollback cờ tắt: gần van trượt hitbox → cầm vật như live cũ',
    !!r.state.grab && !r.state.affordanceTieLock && !r.state.valveDwell,
    `grab=${!!r.state.grab} tie=${r.state.affordanceTieLock}`);
  store.delete('openlab:hand-func');
  clearHandFuncCache();
}
check('pinchAimLandmark trung điểm lm4/lm8',
  Math.abs((pinchAimLandmark([{}, {}, {}, {}, { x: 0.4, y: 0.6 }, {}, {}, {}, { x: 0.44, y: 0.64 }] as never)?.x ?? 0) - 0.42) < 1e-9);
// Hòa PSU vẫn không đoán (aim giữa 2 cọc)
{
  const r = applyHandEvent(createHandSessionState(),
    { type: 'grab', point: { x: 0.0485, z: 0, heightM: 0.06 }, aimPoint: { x: 0.0085, z: 0, heightM: 0.02 } }, ctx(0));
  check('hòa 2 cọc PSU: khóa, không đoán/cầm', r.state.affordanceTieLock && !r.state.wireDrag && !r.state.grab);
}
// Oan: lướt mở tay qua van (move, không grab) = 0 kích hoạt
{
  let s = createHandSessionState(); let fx = 0;
  for (let i = 0; i < 50; i++) {
    const r = applyHandEvent(s, { type: 'move', point: { x: 0.45, z: -0.1, heightM: 0.18 }, aimPoint: { x: 0.45, z: -0.1, heightM: 0.142 } }, ctx(i * 33));
    s = r.state; fx += r.effects.filter((e) => e.kind.startsWith('dispatch')).length;
  }
  check('lướt qua van không chụm: 0 kích hoạt oan', fx === 0 && !s.valveDwell);
}

// Xoay: P=0,16 giữ 1 s sau confirm → góc; tay yên P nhiễu σ0,009 → 0
function rotateDeg(p: number, seconds: number): number {
  const t = new TwoHandViewportRotateTracker(); let deg = 0;
  for (let ms = 0; ms <= seconds * 1000; ms += 33) {
    const u = t.update({ p, bothOpen: true, trusted: true, handMissing: false, bothMissing: false, allowed: true, nowMs: ms, dtMs: 33 });
    deg += Math.abs(u.deltaYawDeg);
  }
  return deg;
}
const deg16 = rotateDeg(0.16, 2), deg25 = rotateDeg(0.25, 2);
console.log(`ẢO xoay P=0,16: ${deg16.toFixed(1)}°/2s (cũ ~${(330 * 0.12 * 1.87).toFixed(0)}°), P=0,25: ${deg25.toFixed(1)}°/2s, K=${handViewportRotateK()}`);
check('xoay P=0,16 nhanh hơn rõ (≥100°/2s)', deg16 >= 100, `${deg16.toFixed(1)}°`);
{
  const t = new TwoHandViewportRotateTracker(); let deg = 0; seed = 42;
  for (let ms = 0; ms <= 5000; ms += 33) {
    const u = t.update({ p: gauss() * 0.009, bothOpen: true, trusted: true, handMissing: false, bothMissing: false, allowed: true, nowMs: ms, dtMs: 33 });
    deg += Math.abs(u.deltaYawDeg);
  }
  check('tay yên nhiễu P: xoay oan 0°', deg === 0, `${deg}°`);
}

// Z vào trong: ramp 0→-0,3m trong 1,2s + nhiễu σ8mm, 15fps; bước nhảy p95
function zSteps(fps: number): { p95: number; max: number; endErr: number } {
  seed = 99;
  const filters = makeHandPointFilters();
  let prev: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
  const steps: number[] = []; let last = prev;
  const dt = 1000 / fps;
  for (let i = 0; i <= fps * 1.6; i++) {
    const t = i / fps;
    const zTrue = -0.3 * Math.min(1, t / 1.2);
    const raw: BenchPoint = { x: 0, z: zTrue + gauss() * 0.008, heightM: 0.1 };
    const out = stepHandPoint(prev, raw, filters, dt, i * dt);
    // Giật = lệch bước thật so với bước lý tưởng của ramp (0,25 m/s)
    if (i > 2 && t < 1.2) steps.push(Math.abs(Math.abs(out.point.z - last.z) - 0.25 / fps) * 1000);
    last = out.point; prev = out.clamped;
  }
  steps.sort((a, b) => a - b);
  return { p95: steps[Math.floor(steps.length * 0.95)], max: steps[steps.length - 1], endErr: Math.abs(last.z + 0.3) * 1000 };
}
for (const fps of [30, 15, 10]) {
  const r = zSteps(fps);
  console.log(`ẢO Z vào trong ${fps}fps: lệch bước p95 ${r.p95.toFixed(1)}mm max ${r.max.toFixed(1)}mm, lỗi cuối ${r.endErr.toFixed(1)}mm`);
  check(`Z ${fps}fps lệch bước p95 ≤6mm + tới đích`, r.p95 <= 6 && r.endErr <= 25);
}
// ---- Vòng 3 (đo B CHƯA trình): 3 sửa bắt buộc đầu-cuối ----
// (1) Nối dây PSU+→điện trở A: grab/move/release đều aim đầu ngón,
// lm9 lệch +100mm; release snap phải dùng aim (trước: sai cọc).
{
  let ok = 0, wrong = 0;
  for (let i = 0; i < 200; i++) {
    seed = 3100 + i;
    const aimA = { x: gauss() * 0.01, z: gauss() * 0.01, heightM: 0.02 };
    const aimB = { x: 0.2 + gauss() * 0.01, z: gauss() * 0.01, heightM: 0.006 };
    const lm9 = (a: BenchPoint) => ({ x: a.x + 0.1, z: a.z, heightM: a.heightM + 0.04 });
    let st = createHandSessionState();
    st = applyHandEvent(st, { type: 'grab', point: lm9(aimA), aimPoint: aimA }, ctx(0)).state;
    // Chụm nghiêng thân thì chờ phân xử: kéo ngang sang đích giải quyết kéo dây
    st = applyHandEvent(st, { type: 'move', point: lm9(aimB), aimPoint: aimB }, ctx(300)).state;
    const r = applyHandEvent(st, { type: 'release', point: lm9(aimB), aimPoint: aimB, velocity: { x: 0, y: 0, z: 0 } }, ctx(600));
    const conn = r.effects.find((e) => e.kind === 'dispatch-wire-connect');
    if (conn && conn.kind === 'dispatch-wire-connect' && conn.to.instanceId === 'res' && conn.to.terminalId === 'a') ok++;
    else if (conn) wrong++;
  }
  console.log(`ẢO vòng3 nối dây PSU+→R A: đúng ${ok}/200 sai cọc ${wrong}/200`);
  check('vòng3 nối dây đầu-cuối đúng ≥95%, sai cọc 0', ok >= 190 && wrong === 0, `${ok}/200 sai ${wrong}`);
}
// (2) Tap van: aim khung buông nhảy +80mm khỏi hitbox, aim move khung
// chụm trúng van → toggle; panel cấp pinchAim, session fallback move.
{
  let ok = 0;
  for (let i = 0; i < 200; i++) {
    seed = 4100 + i;
    const aimPinch = { x: 0.45 + gauss() * 0.01, z: -0.1 + gauss() * 0.01, heightM: 0.142 };
    const aimOpen = { x: aimPinch.x + 0.08, z: aimPinch.z, heightM: aimPinch.heightM + 0.05 };
    let st = createHandSessionState();
    st = applyHandEvent(st, { type: 'move', point: aimPinch, aimPoint: aimPinch }, ctx(0)).state;
    const r = applyHandEvent(st, { type: 'tap', point: aimOpen, aimPoint: aimOpen }, ctx(150));
    if (r.effects.some((e) => e.kind === 'dispatch-valve-toggle')) ok++;
  }
  console.log(`ẢO vòng3 tap van aim chụm: toggle ${ok}/200`);
  check('vòng3 tap van ≥95%', ok >= 190, `${ok}/200`);
}
// (3) Cầm thân PSU/điện trở: chụm thân σ10 → chờ phân xử, nhấc cao
// = cầm thân; oan kéo dây 0. Giữ yên 500ms tại cọc = kéo dây.
{
  for (const [name, body] of [['thân PSU', { x: 0.008, z: -0.03, heightM: 0.03 }],
                             ['thân điện trở', { x: 0.245, z: 0, heightM: 0.01 }]] as const) {
    let grabOk = 0, falseWire = 0;
    for (let i = 0; i < 200; i++) {
      seed = 5100 + i;
      const aim = { x: body.x + gauss() * 0.01, z: body.z + gauss() * 0.01, heightM: body.heightM };
      const lm9 = { x: aim.x + 0.04, z: aim.z, heightM: aim.heightM + 0.04 };
      let st = applyHandEvent(createHandSessionState(), { type: 'grab', point: lm9, aimPoint: aim }, ctx(0)).state;
      const liftAim = { ...aim, heightM: aim.heightM + 0.06 };
      st = applyHandEvent(st, { type: 'move', point: { ...lm9, heightM: lm9.heightM + 0.06 }, aimPoint: liftAim }, ctx(250)).state;
      if (st.grab) grabOk++;
      if (st.wireDrag) falseWire++;
    }
    console.log(`ẢO vòng3 cầm ${name} rồi nhấc: cầm đúng ${grabOk}/200 oan dây ${falseWire}/200`);
    check(`vòng3 cầm ${name} ≥99%, oan dây ≤1/200`, grabOk >= 198 && falseWire <= 1, `${grabOk}/200 oan ${falseWire}`);
  }
  // Giữ yên tại cọc PSU+ 500ms (aim nghiêng thân) → kéo dây, không cầm thân
  let wire = 0;
  for (let i = 0; i < 200; i++) {
    seed = 6100 + i;
    const aim = { x: gauss() * 0.01, z: gauss() * 0.01, heightM: 0.02 };
    let st = applyHandEvent(createHandSessionState(), { type: 'grab', point: aim, aimPoint: aim }, ctx(0)).state;
    st = applyHandEvent(st, { type: 'move', point: aim, aimPoint: aim }, ctx(550)).state;
    if (st.wireDrag) wire++;
  }
  check('vòng3 giữ yên tại cọc 500ms → kéo dây ≥95%', wire >= 190, `${wire}/200`);
}
// (4) Aim Z jack DMM: đóng băng out-of-frame thì aim Z theo cỡ tay,
// đóng băng jump thì giữ Z cũ.
{
  const base = { point: { x: 0, z: 0, heightM: 0.05 }, raw: { x: 0, z: 0, heightM: 0.05 },
    aimLm: { x: 0.5, y: 0.6, z: 0 }, sizePx: 160, sRef: 121.6, lastZ: 0,
    trusted: false, palmNormalAbsZ: 0.9 };
  const oof = pinchAimBenchPoint({ ...base, trustReason: 'out-of-frame' });
  const jump = pinchAimBenchPoint({ ...base, trustReason: 'jump' });
  check('vòng3 aim Z out-of-frame theo cỡ tay, jump đóng băng',
    Math.abs(oof.z) > 0.03 && jump.z === 0, `oof z=${oof.z.toFixed(3)} jump z=${jump.z.toFixed(3)}`);
}

// ---- Vòng 4 (đo B vòng 3 CHƯA trình): cầm thân lái qua mapper/panel
// như harness B (landmark -> DepthTrust -> stepHandPoint -> aim ->
// intent -> session), KHÔNG cấp aim trực tiếp. Aim Z dao động
// 0 <-> -50mm khung-kề-khung khi nhấc từng làm oan kéo dây 46%.
{
  const VW = 640, VH = 480, S_REF = DEFAULT_HAND_SIZE_REF_RATIO * VW;
  let rs = 424242;
  const rr = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
  const gg = () => { let u = 0, v = 0; while (!u) u = rr(); while (!v) v = rr();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const makeLm = (cx: number, cy: number, sPx: number, pinch: number, mirror: number): Landmark[] => {
    const P: Array<[number, number]> = Array.from({ length: 21 }, () => [0, 0]);
    const m = mirror;
    P[0] = [0, sPx]; P[9] = [0, 0];
    P[5] = [-0.38 * sPx * m, 0.12 * sPx]; P[13] = [0.14 * sPx * m, 0.10 * sPx]; P[17] = [0.38 * sPx * m, 0.12 * sPx];
    P[8] = [P[5][0] - 0.04 * sPx * m, P[5][1] - 0.97 * sPx];
    P[12] = [P[9][0], P[9][1] - 0.95 * sPx];
    P[16] = [P[13][0] + 0.14 * sPx * m, P[13][1] - 0.98 * sPx];
    P[20] = [P[17][0] + 0.10 * sPx * m, P[17][1] - 0.82 * sPx];
    P[4] = [P[8][0] + pinch * sPx * m, P[8][1] + 0.05 * sPx];
    P[1] = [-0.30 * sPx * m, 0.55 * sPx]; P[2] = [-0.42 * sPx * m, 0.30 * sPx];
    P[3] = [(P[2][0] + P[4][0]) / 2, (P[2][1] + P[4][1]) / 2];
    for (const [a, b, c, d] of [[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]] as const) {
      P[b] = [P[a][0] + (P[d][0]-P[a][0])/3, P[a][1] + (P[d][1]-P[a][1])/3];
      P[c] = [P[a][0] + 2*(P[d][0]-P[a][0])/3, P[a][1] + 2*(P[d][1]-P[a][1])/3];
    }
    return P.map(([px, py]) => ({ x: cx + px / VW, y: cy + py / VH, z: 0 }));
  };
  const curl = (lm: Landmark[]) => lm.map((q, i) => (i === 4 || i === 8)
    ? { x: lm[9].x + (q.x - lm[9].x) * 0.45, y: lm[9].y + (q.y - lm[9].y) * 0.45, z: 0 } : q);
  const invert = (target: BenchPoint, hand: 'Left' | 'Right') => {
    const mirror = hand === 'Right' ? 1 : -1;
    const cleanAim = (cx: number, cy: number, sr: number) => {
      const lm = curl(makeLm(cx, cy, S_REF * sr, 0.18, mirror));
      return benchPointFromHand(pinchAimLandmark(lm)!, S_REF * sr, S_REF, 0, false, { shelfXs: [] });
    };
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) { const mid = (lo+hi)/2; (cleanAim(mid, .5, 1).x > target.x) ? lo = mid : hi = mid; }
    const cx = (lo+hi)/2; lo = 0; hi = 1;
    for (let i = 0; i < 40; i++) { const mid = (lo+hi)/2; (cleanAim(.5, mid, 1).heightM > target.heightM) ? lo = mid : hi = mid; }
    const cy = (lo+hi)/2; lo = .3; hi = 3;
    for (let i = 0; i < 50; i++) { const mid = (lo+hi)/2; (cleanAim(.5, .5, mid).z > target.z) ? lo = mid : hi = mid; }
    return { cx, cy, sizeRatio: (lo+hi)/2 };
  };
  // Hồ sơ chuẩn B: 30fps, jitter 0,0015, run 0,0008@8Hz, sizeNoise 2%
  const bodyTrial = (body: BenchPoint, hand: 'Left' | 'Right', liftT = 1.05) => {
    const aimT = { x: body.x + gg() * 0.01, z: body.z + gg() * 0.01, heightM: Math.max(0, body.heightM + gg() * 0.005) };
    const inv = invert(aimT, hand), invLift = invert({ ...aimT, heightM: aimT.heightM + 0.09 }, hand);
    const filters = makeHandPointFilters(), trust = new DepthTrustTracker(), intent = new HandIntentMachine();
    let lastClamped: BenchPoint | null = null, lastZ = 0, lastMs = -1;
    let st = createHandSessionState(), grabbed = false, valveFired = false;
    const mirror = hand === 'Right' ? 1 : -1;
    for (let tMs = 0; tMs <= 2400; tMs += 1000 / 30) {
      const t = tMs / 1000;
      let f: { cx: number; cy: number; sizeRatio: number; pinch: number };
      if (t < liftT) f = { ...inv, pinch: t < 0.8 ? 0.75 : 0.18 };
      else { const k = Math.min(1, (t - liftT) / 0.5);
        f = { cx: inv.cx + (invLift.cx-inv.cx)*k, cy: inv.cy + (invLift.cy-inv.cy)*k,
              sizeRatio: inv.sizeRatio + (invLift.sizeRatio-inv.sizeRatio)*k, pinch: 0.18 }; }
      const trem = 0.0008 * Math.sin(2 * Math.PI * 8 * t + (hand === 'Left' ? 1.7 : 0));
      const sNoisy = S_REF * f.sizeRatio * (1 + gg() * 0.02);
      const pinchN = Math.max(0.05, f.pinch + gg() * 0.02);
      let lm = makeLm(f.cx + trem, f.cy + 0.6 * trem, sNoisy, pinchN, mirror);
      if (f.pinch < 0.4) lm = curl(lm);
      lm = lm.map((q) => ({ x: q.x + gg() * 0.0015, y: q.y + gg() * 0.0015, z: 0 }));
      const sizePx = handSizePx(lm, VW, VH), nz = palmNormalAbsZ(lm);
      const tr = trust.update({ s: sizePx, sRef: S_REF, palmNormalAbsZ: nz, inFrame: palmLandmarksInFrame(lm) });
      const raw = benchPointFromHand(lm[9], sizePx, S_REF, lastZ, !tr.trusted, { shelfXs: [], trustReason: tr.reason, palmNormalAbsZ: nz });
      const stepped = stepHandPoint(lastClamped ?? raw, raw, filters, lastMs > 0 ? tMs - lastMs : 33, tMs, 1);
      lastClamped = stepped.clamped; lastZ = stepped.point.z; lastMs = tMs;
      const aimLm = pinchAimLandmark(lm)!;
      const aimPoint = pinchAimBenchPoint({ point: stepped.point, raw, aimLm, sizePx, sRef: S_REF,
        lastZ, trusted: tr.trusted, trustReason: tr.reason, palmNormalAbsZ: nz });
      const res = intent.update({ hasHand: true, pose: classifyFingerPose(lm),
        pinchRatio: computePinchRatio(lm), point: stepped.point, nowMs: tMs,
        grabPinch: isGrabPinch(lm), rawPoint: raw });
      if (res.emits.some((e) => e.type === 'grab')) {
        st = applyHandEvent(st, { type: 'grab', point: stepped.point, aimPoint }, ctx(tMs)).state; grabbed = true;
      } else if (grabbed) {
        const r = applyHandEvent(st, { type: 'move', point: stepped.point, aimPoint }, ctx(tMs));
        st = r.state;
        if (r.effects.some((e) => e.kind === 'dispatch-valve-dwell' && e.progress >= 1)) valveFired = true;
      }
    }
    return { grab: !!st.grab, falseFn: !!(st.wireDrag || st.valveDwell || valveFired), tie: st.affordanceTieLock };
  };
  for (const [name, body] of [['thân PSU', { x: 0.008, z: -0.03, heightM: 0.03 }],
                               ['thân điện trở', { x: 0.245, z: 0, heightM: 0.01 }],
                               ['thân phễu', { x: 0.45, z: -0.1, heightM: 0.07 }]] as const) {
    for (const hand of ['Right', 'Left'] as const) {
      rs = 777000 + body.x * 100000 + (hand === 'Left' ? 9000 : 0);
      let grabOk = 0, falseFn = 0;
      for (let i = 0; i < 200; i++) { const r = bodyTrial(body, hand); if (r.grab) grabOk++; if (r.falseFn) falseFn++; }
      console.log(`ẢO vòng4 mapper cầm ${name} tay ${hand}: cầm ${grabOk}/200 oan ${falseFn}/200`);
      check(`vòng4 mapper cầm ${name} ${hand} ≥95%, oan ≤1/200`, grabOk >= 190 && falseFn <= 1, `${grabOk}/200 oan ${falseFn}`);
    }
  }
  // Nhấc muộn 500ms sau chụm (B vòng 3 oan 55%): thân PSU vẫn cầm đúng
  {
    rs = 888000; let grabOk = 0, falseFn = 0;
    for (let i = 0; i < 200; i++) { const r = bodyTrial({ x: 0.008, z: -0.03, heightM: 0.03 }, 'Right', 1.3);
      if (r.grab) grabOk++; if (r.falseFn) falseFn++; }
    console.log(`ẢO vòng4 mapper cầm thân PSU nhấc muộn: cầm ${grabOk}/200 oan ${falseFn}/200`);
    check('vòng4 nhấc muộn thân PSU ≥90%, oan ≤2/200', grabOk >= 180 && falseFn <= 2, `${grabOk}/200 oan ${falseFn}`);
  }
}
// Vòng 4 dwell van grace: rời hitbox 200ms rồi vào lại → vẫn toggle;
// rời hẳn >400ms → hủy, không toggle.
{
  const aimIn = { x: 0.45, z: -0.1, heightM: 0.142 };
  const aimOut = { x: 0.45 + 0.085, z: -0.1, heightM: 0.142 };
  let st = applyHandEvent(createHandSessionState(), { type: 'grab', point: aimIn, aimPoint: aimIn }, ctx(0)).state;
  let fired = false;
  for (let ms = 33; ms <= 1200; ms += 33) {
    const aim = ms >= 200 && ms < 400 ? aimOut : aimIn;
    const r = applyHandEvent(st, { type: 'move', point: aim, aimPoint: aim }, ctx(ms));
    st = r.state;
    if (r.effects.some((e) => e.kind === 'dispatch-valve-toggle')) fired = true;
  }
  check('vòng4 dwell van grace rời 200ms vào lại → toggle', fired);
  st = applyHandEvent(createHandSessionState(), { type: 'grab', point: aimIn, aimPoint: aimIn }, ctx(0)).state;
  fired = false;
  for (let ms = 33; ms <= 1200; ms += 33) {
    const aim = ms >= 200 ? aimOut : aimIn;
    const r = applyHandEvent(st, { type: 'move', point: aim, aimPoint: aim }, ctx(ms));
    st = r.state;
    if (r.effects.some((e) => e.kind === 'dispatch-valve-toggle')) fired = true;
  }
  check('vòng4 dwell van rời hẳn >400ms → hủy không toggle', !fired && !st.valveDwell);
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
