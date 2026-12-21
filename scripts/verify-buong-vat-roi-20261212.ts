/**
 * 12/12/2026 — Lỗi nặng user báo 04:57: cầm vật bằng tay được nhưng buông
 * ra vật lơ lửng. Yêu cầu: buông → vật rơi nhẹ xuống ngay vị trí đó;
 * vật cần đo buông trên nơi đo bên dưới (đĩa cân, vòi cấp nước) → rơi
 * vào khớp đó và đăng ký đo như chuột. Không lơ lửng ở bất kỳ độ cao
 * nào, không xuyên bàn, không nảy văng.
 *
 * Chạy: npx tsx scripts/verify-buong-vat-roi-20261212.ts
 */
import * as fs from 'node:fs';
import type { SceneInstance } from '../src/domain/types';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { checkHandRedock } from '../src/hand-tracking/handRedockCheck';
import { HandIntentMachine, HandReleaseFailsafe, TwoHandGrabTracker } from '../src/hand-tracking/handMath';
import type { FingerPose } from '../src/hand-tracking/handMath';
import {
  applyHandEvent,
  createHandSessionState,
  forceDropFloatingObject,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import {
  FloatingObjectSweep,
  formatHandDiag,
  handSafetySupportYM,
} from '../src/hand-tracking/handSafetyNet';
import type {
  HandSessionContext,
  HandSessionState,
} from '../src/hand-tracking/handSession';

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
const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

const CYL = 'OL3D-EQP-CYL-0001';
const BKR = 'OL3D-EQP-BKR-0001';
const WGT = 'OL3D-EQP-WGT-0001';
const BAL = 'OL3D-EQP-BAL-0001';
const WDP = 'OL3D-EQP-WDP-1000';

function mkInst(instanceId: string, assetId: string, pos: [number, number, number]): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null },
  };
}
const assetOf = (id: string) => MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id);
const archOf = (i: SceneInstance) => assetOf(i.assetId)?.geometry.proceduralArchetype;
const fpOf = (i: SceneInstance) => {
  const bb = assetOf(i.assetId)?.geometry.boundingBoxM;
  return bb ? { halfX: bb.width / 2, halfZ: bb.depth / 2 } : undefined;
};
function mkCtx(
  instances: SceneInstance[],
  nowMs: number,
  extra: Partial<HandSessionContext> = {},
): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set<string>(),
    getAsset: assetOf,
    gravityMps2: 9.80665,
    nowMs,
    resolveArchetype: archOf,
    resolveFootprint: fpOf,
    selectedInstanceId: null,
    translateFn: (key: string) => key,
    displayNameOf: (id: string | null) => id ?? '',
    buttonAnchors: [],
    dropVerdicts: { cylinder: null, redock: null },
    ...extra,
  } as HandSessionContext;
}

type Fx = { kind: string; slot?: string; positionM?: [number, number, number] };
function runDrop(
  state: HandSessionState,
  instances: SceneInstance[],
  startMs: number,
  gravityMps2 = 9.80665,
): { state: HandSessionState; effects: Fx[]; ys: number[]; endMs: number } {
  let st = state;
  const effects: Fx[] = [];
  const ys: number[] = [];
  let t = startMs;
  for (; t < startMs + 10000 && Object.keys(st.drops).length > 0; t += 16) {
    const step = stepHandDrop(st, mkCtx(instances, t, { gravityMps2 }));
    st = step.state;
    effects.push(...(step.effects as Fx[]));
    const cp = (step.effects as Fx[]).find((e) => e.kind === 'commit-position');
    if (cp?.positionM) ys.push(cp.positionM[1]);
  }
  return { state: st, effects, ys, endMs: t };
}

console.log('--- §1: buông ở độ cao 0,30 m giữa bàn → rơi nhẹ chạm bàn, không lơ lửng/xuyên/nảy ---');
{
  const bkr = mkInst('bkr', BKR, [-0.3, 0, 0.1]);
  const instances = [bkr];
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0.1, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0, z: 0.1, heightM: 0.3 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100),
  );
  check('buông tạo vòng rơi', !!rel.state.drops['bkr']);
  const { state, ys, endMs } = runDrop(rel.state, instances, 1116);
  check('rơi kết thúc (không lơ lửng)', Object.keys(state.drops).length === 0, `endMs=${endMs}`);
  check('chạm mặt bàn y=0', ys.length > 0 && close(ys[ys.length - 1], 0), `ys=${ys.slice(-3)}`);
  check('không xuyên bàn (mọi y ≥ 0)', ys.every((y) => y >= 0));
  check(
    'rơi nhẹ đơn điệu giảm, không nảy lên',
    ys.every((y, i) => i === 0 || y <= ys[i - 1] + 1e-9),
    `ys=${ys.map((y) => y.toFixed(3)).join(',')}`,
  );
  check('thời gian rơi hợp lý < 1,5 s', endMs - 1100 < 1500, `${endMs - 1100}ms`);
}

console.log('--- §2: quả cân buông trên đĩa cân → rơi vào đĩa, dock balance-pan (cân đọc số như chuột) ---');
{
  const bal = mkInst('bal', BAL, [0.3, 0, 0]);
  const wgt = mkInst('wgt', WGT, [-0.3, 0, 0]);
  const instances = [bal, wgt];
  const verdict = checkHandRedock({
    heldInstanceId: 'wgt',
    dropX: 0.3,
    dropZ: -0.02,
    heightM: 0.25,
    heldKind: 'equipment',
    heldArchetype: 'calibration-weight',
    heldCanSubmerge: false,
    heldBboxWidthMm: 22,
    heldBboxDepthMm: 22,
    targets: [{ instanceId: 'bal', archetype: 'electronic-balance', x: 0.3, z: 0, rotationRadY: 0, visible: true, shelved: false }],
  } as never);
  check('verdict balance-pan tại tâm đĩa', verdict?.slot === 'balance-pan', JSON.stringify(verdict));
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0.3, z: -0.02, heightM: 0.25 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100, { dropVerdicts: { cylinder: null, redock: verdict } }),
  );
  const { effects, ys } = runDrop(rel.state, instances, 1116);
  const dock = effects.find((e) => e.kind === 'dock');
  check(
    'rơi vào đĩa: dock balance-pan tại (0,30; 0,068; -0,02)',
    dock?.slot === 'balance-pan' &&
      !!dock.positionM &&
      close(dock.positionM[0], 0.3) &&
      close(dock.positionM[1], 0.068) &&
      close(dock.positionM[2], -0.02),
    JSON.stringify(dock),
  );
  check('không rơi xuyên đĩa xuống bàn', ys.every((y) => y >= 0.068 - 1e-9), `minY=${Math.min(...ys)}`);
}

console.log('--- §3: ống đong buông trên vòi cấp nước → rơi vào khớp dispenser-outlet ---');
{
  const disp = mkInst('disp', WDP, [0.4, 0, 0]);
  const cyl = mkInst('cyl', CYL, [-0.3, 0, 0]);
  const instances = [disp, cyl];
  const verdict = checkHandRedock({
    heldInstanceId: 'cyl',
    dropX: 0.495,
    dropZ: 0,
    heightM: 0.25,
    heldKind: 'equipment',
    heldArchetype: 'graduated-cylinder',
    heldCanSubmerge: false,
    heldBboxWidthMm: 65,
    heldBboxDepthMm: 65,
    targets: [{ instanceId: 'disp', archetype: 'water-dispenser', x: 0.4, z: 0, rotationRadY: 0, visible: true, shelved: false }],
  } as never);
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0.495, z: 0, heightM: 0.25 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100, { dropVerdicts: { cylinder: null, redock: verdict } }),
  );
  const { effects } = runDrop(rel.state, instances, 1116);
  const dock = effects.find((e) => e.kind === 'dock');
  check(
    'dock dispenser-outlet tại vòi (0,495; 0)',
    dock?.slot === 'dispenser-outlet' && !!dock.positionM && close(dock.positionM[0], 0.495),
    JSON.stringify(dock),
  );
}

console.log('--- §4: trọng lực môi trường rất thấp/0 → vẫn rơi nhẹ xuống, không lơ lửng vĩnh viễn ---');
{
  const bkr = mkInst('bkr', BKR, [-0.3, 0, 0.1]);
  const instances = [bkr];
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0.1, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0, z: 0.1, heightM: 0.3 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100, { gravityMps2: 0 }),
  );
  const { state, ys, endMs } = runDrop(rel.state, instances, 1116, 0);
  check(
    'g=0 vẫn đáp bàn trong < 3 s',
    Object.keys(state.drops).length === 0 && ys.length > 0 && close(ys[ys.length - 1], 0) && endMs - 1100 < 3000,
    `drops=${Object.keys(state.drops).length} endMs=${endMs} lastY=${ys[ys.length - 1]}`,
  );
}

console.log('--- §5: buông khi tay vẩy lên (vy dương) → không bay lên lơ lửng, rơi xuống ngay ---');
{
  const bkr = mkInst('bkr', BKR, [-0.3, 0, 0.1]);
  const instances = [bkr];
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0.1, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0, z: 0.1, heightM: 0.2 }, velocity: { x: 0, y: 1, z: 0 } },
    mkCtx(instances, 1100),
  );
  const { ys } = runDrop(rel.state, instances, 1116);
  check(
    'y không vượt quá độ cao buông + 2 cm',
    ys.every((y) => y <= 0.22),
    `maxY=${Math.max(...ys)}`,
  );
}

console.log('--- §6: vỏ App — vòng rơi tự hồi phục, không chết lặng để vật lơ lửng ---');
{
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  check(
    'tickHandDrop có try/finally (lỗi 1 tick không giết vòng rơi)',
    /tickHandDrop[\s\S]{0,1200}finally/.test(app),
  );
  check(
    'có watchdog lên lịch lại vòng rơi khi còn drop',
    app.includes('handDropWatchdog') || app.includes('watchdogHandDrop'),
  );
}

console.log('--- §7: tay thật buông — máy ý định không được kẹt holding (user 05:13: buông rồi vật vẫn lơ lửng) ---');
{
  // Kịch bản tay thật qua đúng HandIntentMachine panel dùng: chụm cầm
  // (ratio 0,20) giữ đủ 220 ms → dragging; sau đó mở ngón theo các
  // đường tay thật. Điểm tay cố định độ cao 0,25 m.
  const pt = { x: 0, z: 0.1, heightM: 0.25 };
  type Frame = { ratio: number; pose?: FingerPose; hasHand?: boolean };
  const runIntent = (frames: Frame[]): { emits: string[]; state: string; releaseAtMs: number | null } => {
    const m = new HandIntentMachine();
    const emits: string[] = [];
    let releaseAtMs: number | null = null;
    let t = 0;
    const feed = (f: Frame) => {
      const out = m.update({
        hasHand: f.hasHand ?? true,
        pose: f.pose ?? 'other',
        pinchRatio: f.ratio,
        grabPinch: f.ratio < 0.3 && f.pose !== 'fist',
        point: pt,
        nowMs: t,
      });
      for (const e of out.emits) {
        emits.push(e.type);
        if ((e.type === 'release' || e.type === 'place') && releaseAtMs === null) releaseAtMs = t;
      }
      t += 33;
    };
    // Chụm cầm ~300 ms → grab/dragging (giữ cầm 220 ms từ 21/12).
    for (let i = 0; i < 10; i++) feed({ ratio: 0.2 });
    const grabAt = emits.includes('grab');
    if (!grabAt) return { emits, state: m.current, releaseAtMs };
    for (const f of frames) feed(f);
    return { emits, state: m.current, releaseAtMs };
  };
  const rep = (n: number, f: Frame): Frame[] => Array.from({ length: n }, () => ({ ...f }));

  // (a) Mở ngón TỪ TỪ rồi giữ tay mở vừa: ratio dừng ở 0,42 — trong vùng
  // chết hysteresis (0,30–0,45) của ngưỡng buông cũ 0,45. Tay đã mở rõ
  // (không còn chụm) > 1 s thì BẮT BUỘC buông.
  {
    const r = runIntent([
      { ratio: 0.32 }, { ratio: 0.36 }, { ratio: 0.4 },
      ...rep(30, { ratio: 0.42 }),
    ]);
    check(
      'mở chậm dừng ratio 0,42 (vùng chết cũ) → vẫn buông, không kẹt holding',
      r.emits.includes('release') && r.state !== 'dragging',
      `emits=${r.emits.join(',')} state=${r.state}`,
    );
  }
  // (b) Nhiễu landmark quanh ngưỡng 0,45: ratio nhảy 0,50/0,40 mỗi khung
  // — xác nhận buông cũ đòi >0,45 LIÊN TỤC 100 ms nên bị reset mãi.
  {
    const frames: Frame[] = [];
    for (let i = 0; i < 30; i++) frames.push({ ratio: i % 2 === 0 ? 0.5 : 0.4 });
    const r = runIntent(frames);
    check(
      'nhiễu ratio 0,50/0,40 qua ngưỡng → buông trong ≤ 600 ms',
      r.emits.includes('release') && r.releaseAtMs !== null && r.releaseAtMs < 240 + 600,
      `emits=${r.emits.join(',')} releaseAt=${r.releaseAtMs}`,
    );
  }
  // (c) Mở tay + mất 2 khung giữa chừng → vẫn buông khi tay quay lại mở.
  {
    const r = runIntent([
      ...rep(3, { ratio: 0.42 }),
      ...rep(2, { ratio: NaN, hasHand: false }),
      ...rep(20, { ratio: 0.42 }),
    ]);
    check(
      'mở tay mất 2 khung rồi mở tiếp → buông',
      r.emits.includes('release') && r.state !== 'dragging',
      `emits=${r.emits.join(',')} state=${r.state}`,
    );
  }
  // (d) Chống rơi nhầm: vẫn chụm chặt ratio 0,20 → KHÔNG buông.
  {
    const r = runIntent(rep(30, { ratio: 0.2 }));
    check(
      'vẫn chụm chặt 0,20 → không buông nhầm',
      !r.emits.includes('release') && r.state === 'dragging',
      `emits=${r.emits.join(',')} state=${r.state}`,
    );
  }
  // (e) Chống rơi nhầm: lỏng tay thoáng qua ratio 0,38 trong 2 khung
  // (~66 ms) rồi chụm lại → KHÔNG buông.
  {
    const r = runIntent([...rep(2, { ratio: 0.38 }), ...rep(20, { ratio: 0.2 })]);
    check(
      'lỏng thoáng 0,38 × 2 khung rồi chụm lại → không buông nhầm',
      !r.emits.includes('release') && r.state === 'dragging',
      `emits=${r.emits.join(',')} state=${r.state}`,
    );
  }
  // (f) Nắm đấm đặt xuống nhưng pose flicker fist/other xen kẽ (tay thật)
  // → vẫn place, không kẹt.
  {
    const frames: Frame[] = [];
    for (let i = 0; i < 30; i++) frames.push({ ratio: 0.15, pose: i % 2 === 0 ? 'fist' : 'other' });
    const r = runIntent(frames);
    check(
      'nắm flicker fist/other → place (đặt xuống), không kẹt',
      r.emits.includes('place') && r.state !== 'dragging',
      `emits=${r.emits.join(',')} state=${r.state}`,
    );
  }
  // (g) Mở hẳn ratio 0,70 → buông nhanh như cũ (hồi quy).
  {
    const r = runIntent(rep(10, { ratio: 0.7, pose: 'open' }));
    check(
      'mở hẳn 0,70 → buông (hồi quy đường cũ)',
      r.emits.includes('release'),
      `emits=${r.emits.join(',')}`,
    );
  }
}

console.log('--- §8: tay kia nắm sẵn trong khung không cướp quyền buông của tay dẫn ---');
{
  // Tay nghỉ nắm sẵn TRƯỚC khi tay dẫn cầm vật: không được thành neo —
  // tay dẫn mở là vật phải rơi (panel nuốt 'release' khi grabMode khác
  // 'single', nên neo nhầm = vật treo vĩnh viễn dù tay dẫn đã buông).
  const t = new TwoHandGrabTracker();
  const base = { guidePinching: true, guidePresent: true, anchorPresent: true, anchorFisted: true };
  t.update({ ...base, holding: false, nowMs: 0 });
  t.update({ ...base, holding: false, nowMs: 500 });
  const entered = t.update({ ...base, holding: true, nowMs: 1000 });
  check(
    'nắm sẵn trước lúc cầm → vẫn single, không vào two-hand/anchor-hold',
    entered.mode === 'single',
    `mode=${entered.mode}`,
  );
  // Neo chủ động: đang cầm rồi tay kia mới nắm → two-hand như thiết kế G9.
  const t2 = new TwoHandGrabTracker();
  t2.update({ holding: true, guidePinching: true, guidePresent: true, anchorPresent: true, anchorFisted: false, nowMs: 0 });
  t2.update({ ...base, holding: true, nowMs: 100 });
  const deliberate = t2.update({ ...base, holding: true, nowMs: 250 });
  check(
    'đang cầm rồi tay kia mới nắm → two-hand (neo chủ động giữ nguyên)',
    deliberate.mode === 'two-hand',
    `mode=${deliberate.mode}`,
  );
}

console.log('--- §9: buông theo POSE mở + ratio hạ thấp (user 05:23: vẫn chưa rớt ngay vị trí buông) ---');
{
  const pt = { x: 0, z: 0.1, heightM: 0.25 };
  const runPose = (ratio: number, pose: FingerPose, frames: number) => {
    const m = new HandIntentMachine();
    const emits: string[] = [];
    let t = 0;
    const feed = (r: number, p: FingerPose) => {
      const out = m.update({ hasHand: true, pose: p, pinchRatio: r, grabPinch: r < 0.3 && p !== 'fist', point: pt, nowMs: t });
      emits.push(...out.emits.map((e) => e.type));
      t += 33;
    };
    for (let i = 0; i < 10; i++) feed(0.2, 'other'); // giữ cầm 220 ms (21/12)
    for (let i = 0; i < frames; i++) feed(ratio, pose);
    return { emits, state: m.current };
  };
  // Pose mở xòe ngón nhưng ratio vẫn 0,28 (ngón cái gần ngón trỏ khi xòe
  // hướng camera) — ratio không bao giờ qua ngưỡng, pose phải thắng.
  const openPose = runPose(0.28, 'open', 10);
  check('pose mở xòe ngón, ratio 0,28 → buông ≤ ~330 ms', openPose.emits.includes('release') && openPose.state !== 'dragging', `emits=${openPose.emits.join(',')}`);
  // Mở nhẹ ratio 0,33 giữ bền → buông (ngưỡng hạ mạnh).
  const lightOpen = runPose(0.33, 'other', 15);
  check('mở nhẹ ratio 0,33 bền → buông', lightOpen.emits.includes('release'), `emits=${lightOpen.emits.join(',')}`);
  // Chụm chặt thật vẫn giữ.
  const tight = runPose(0.2, 'other', 30);
  check('chụm chặt 0,20 → không buông nhầm (§9)', !tight.emits.includes('release') && tight.state === 'dragging');
}

console.log('--- §10: chốt cuối panel — mọi đường cầm, tay hết pose cầm là rơi ---');
{
  type F = { openHand: boolean; grabPose: boolean };
  const runFs = (frames: F[], holding = true) => {
    const fs = new HandReleaseFailsafe();
    let dropAt: number | null = null;
    frames.forEach((f, i) => {
      if (fs.update({ holding, openHand: f.openHand, grabPose: f.grabPose, nowMs: i * 33 }) && dropAt === null) dropAt = i * 33;
    });
    return dropAt;
  };
  const repF = (n: number, f: F): F[] => Array.from({ length: n }, () => ({ ...f }));
  check('tay dẫn mở pose (kể cả anchor-hold/tay kia nắm) → rơi ≤ 200 ms', (runFs(repF(10, { openHand: true, grabPose: false })) ?? 9999) <= 200);
  check('hết pose cầm (other, không chụm/nắm) → rơi ≤ 400 ms', (runFs(repF(20, { openHand: false, grabPose: false })) ?? 9999) <= 400);
  check('mất tay dẫn (không pose cầm) → rơi ≤ 400 ms', (runFs(repF(20, { openHand: false, grabPose: false })) ?? 9999) <= 400);
  check('đang chụm cầm thật → không rơi nhầm', runFs(repF(60, { openHand: false, grabPose: true })) === null);
  check('đang nắm giữ (fist) → không rơi nhầm', runFs(repF(60, { openHand: false, grabPose: true })) === null);
  check('không cầm vật → chốt cuối không phát rơi', runFs(repF(20, { openHand: true, grabPose: false }), false) === null);
  // Flicker pose cầm/không cầm 50% kéo dài: tích lũy ròng không tới ngưỡng
  // (chống rơi nhầm) — nhưng mở pose bền thì rơi ở check đầu.
  const flicker: F[] = [];
  for (let i = 0; i < 60; i++) flicker.push({ openHand: false, grabPose: i % 2 === 0 });
  check('flicker pose cầm 50% → không rơi nhầm', runFs(flicker) === null);
}

console.log('--- §11: rơi thẳng đứng tại XZ buông, không lái/damp lệch (user 05:24) ---');
{
  const collect = (instances: SceneInstance[], velocity: { x: number; y: number; z: number }) => {
    const grab = applyHandEvent(createHandSessionState(), { type: 'grab', point: { x: 0, z: 0.1, heightM: 0.05 } }, mkCtx(instances, 1000));
    const rel = applyHandEvent(grab.state, { type: 'release', point: { x: 0, z: 0.1, heightM: 0.3 }, velocity }, mkCtx(instances, 1100));
    let st = rel.state;
    const positions: [number, number, number][] = [];
    for (let t = 1100; t < 1100 + 10000 && Object.keys(st.drops).length > 0; t += 16) {
      const step = stepHandDrop(st, mkCtx(instances, t));
      st = step.state;
      for (const e of step.effects as Fx[]) if (e.kind === 'commit-position' && e.positionM) positions.push(e.positionM);
    }
    return positions;
  };
  const mid = collect([mkInst('bkr', BKR, [0, 0, 0.1])], { x: 1.2, y: 0.5, z: -0.8 });
  check('buông giữa bàn, vận tốc ngang lớn → mọi tick cùng XZ buông, đáp y=0',
    mid.length > 3 && mid.every((p) => close(p[0], 0, 1e-9) && close(p[2], 0.1, 1e-9)) && close(mid[mid.length - 1][1], 0, 1e-9),
    `n=${mid.length} first=${mid[0]} last=${mid[mid.length - 1]}`);
  const overlap = collect([mkInst('bkr', BKR, [0, 0, 0.1]), mkInst('bkr2', BKR, [0.02, 0, 0.1])], { x: 0, y: 0, z: 0 });
  check('buông chồng vật khác → vẫn đáp tại XZ buông, không lái R10 lệch',
    overlap.length > 3 && overlap.every((p) => close(p[0], 0, 1e-9) && close(p[2], 0.1, 1e-9)),
    `last=${overlap[overlap.length - 1]}`);
}


console.log('--- §12: lưới an toàn App — vật treo không ai cầm chặt ≤500 ms phải đáp (user 05:30, khớp vàng→xanh) ---');
{
  // Vật treo tự do y=0,25 (lệnh buông đã nhận, drop không chạy): quét
  // 50 ms/lần, ép rơi sau 200 ms quan sát. 13/12 (P0-2): lưới chỉ quét
  // khi camera tay bật/vừa tắt — các ca §12 truyền handCameraActive:true
  // như App sau patch; ca camera tắt nằm ở verify-p0-luoi-an-toan-20261213.
  const sweep = new FloatingObjectSweep();
  const floating = mkInst('bkr', BKR, [0.1, 0.25, 0.05]);
  let forcedAt: number | null = null;
  for (let t = 0; t <= 1000; t += 50) {
    const c = sweep.update({ instances: [floating], nowMs: t, heldInstanceId: null, tightGripFresh: false, handCameraActive: true });
    if (c.length > 0 && forcedAt === null) forcedAt = t;
  }
  check('treo tự do → lưới ép rơi ≤ 500 ms', forcedAt !== null && forcedAt <= 500, `forcedAt=${forcedAt}`);
  // Đang cầm chặt liên tục → miễn quét, không rơi nhầm.
  const sweep2 = new FloatingObjectSweep();
  let forced2 = false;
  for (let t = 0; t <= 3000; t += 50) {
    if (sweep2.update({ instances: [floating], nowMs: t, heldInstanceId: 'bkr', tightGripFresh: true, handCameraActive: true }).length > 0) forced2 = true;
  }
  check('cầm chặt liên tục → lưới không ép rơi', !forced2);
  // Đang cầm nhưng hết chặt (tay mở, panel chưa buông) → ép sau 500 ms.
  const sweep3 = new FloatingObjectSweep();
  let forced3At: number | null = null;
  for (let t = 0; t <= 1500; t += 50) {
    const c = sweep3.update({ instances: [floating], nowMs: t, heldInstanceId: 'bkr', tightGripFresh: false, handCameraActive: true });
    if (c.length > 0 && forced3At === null) forced3At = t;
  }
  check('cầm mà hết chặt → lưới ép rơi tại 500 ms', forced3At !== null && forced3At >= 500 && forced3At <= 600, `forced3At=${forced3At}`);
  // Dock thật (có cha) + vật trên bàn/kệ đúng mặt đỡ → không quét.
  const docked = mkInst('wgt', WGT, [0.3, 0.068, -0.02]);
  docked.instanceState = { attachmentSlot: 'balance-pan', attachedToInstanceId: 'bal' };
  const onBench = mkInst('bkr2', BKR, [0, 0, 0]);
  const sweep4 = new FloatingObjectSweep();
  let forced4 = false;
  for (let t = 0; t <= 2000; t += 50) {
    if (sweep4.update({ instances: [docked, onBench], nowMs: t, heldInstanceId: null, tightGripFresh: false, handCameraActive: true }).length > 0) forced4 = true;
  }
  check('dock thật trên đĩa cân + vật trên bàn → lưới không đụng', !forced4 && handSafetySupportYM(docked) === null);
  // Slot dock ma (không cha) treo y=0,2 → mặt đỡ là bàn, bị quét.
  const ghost = mkInst('wgt2', WGT, [0.3, 0.2, -0.02]);
  ghost.instanceState = { attachmentSlot: 'balance-pan', attachedToInstanceId: null };
  check('slot dock ma → mặt đỡ bàn 0', handSafetySupportYM(ghost) === 0);

  // forceDrop: vật treo tự do → drop thẳng đứng tại XZ, đáp y=0 chạm bàn.
  const inst = mkInst('bkr', BKR, [0.1, 0.25, 0.05]);
  const forced = forceDropFloatingObject(createHandSessionState(), 'bkr', mkCtx([inst], 5000));
  check('lưới tạo vòng rơi + báo hết cầm cho viewport (kéo mesh xuống)',
    !!forced.state.drops['bkr'] &&
      (forced.effects as Fx[]).some((e) => e.kind === 'dispatch-grab-state'));
  const run = runDrop(forced.state, [inst], 5016);
  check('lưới ép rơi chạm bàn y=0 tại đúng XZ treo',
    run.ys.length > 0 && close(run.ys[run.ys.length - 1], 0) &&
      (run.effects as Fx[]).every((e) => e.kind !== 'commit-position' || (close(e.positionM![0], 0.1, 1e-9) && close(e.positionM![2], 0.05, 1e-9))),
    `ys=${run.ys.slice(-3)}`);
  // Drop đang chạy mà kẹt: lưới tua đáp ngay tại dockY (đĩa cân 0,068).
  const bal = mkInst('bal', BAL, [0.3, 0, 0]);
  const wgt = mkInst('wgt', WGT, [0.3, 0.25, -0.02]);
  const verdict = checkHandRedock({
    heldInstanceId: 'wgt', dropX: 0.3, dropZ: -0.02, heightM: 0.25,
    heldKind: 'equipment', heldArchetype: 'calibration-weight', heldCanSubmerge: false,
    heldBboxWidthMm: 22, heldBboxDepthMm: 22,
    targets: [{ instanceId: 'bal', archetype: 'electronic-balance', x: 0.3, z: 0, rotationRadY: 0, visible: true, shelved: false }],
  } as never);
  const grabW = applyHandEvent(createHandSessionState(), { type: 'grab', point: { x: 0.3, z: -0.02, heightM: 0.25 } }, mkCtx([bal, wgt], 6000));
  const relW = applyHandEvent(grabW.state, { type: 'release', point: { x: 0.3, z: -0.02, heightM: 0.25 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx([bal, wgt], 6100, { dropVerdicts: { cylinder: null, redock: verdict } }));
  const forcedW = forceDropFloatingObject(relW.state, 'wgt', mkCtx([bal, wgt], 6200));
  const stepW = stepHandDrop(forcedW.state, mkCtx([bal, wgt], 6216));
  const dockW = (stepW.effects as Fx[]).find((e) => e.kind === 'dock');
  check('drop kẹt trên đĩa cân → lưới đáp ngay dock balance-pan y=0,068, không xuyên bàn',
    dockW?.slot === 'balance-pan' && !!dockW.positionM && close(dockW.positionM[1], 0.068),
    JSON.stringify(dockW));
  // Chẩn đoán: đủ cầm/pose/ratio/buông/độ cao/mặt đỡ để user báo lại.
  const diag = formatHandDiag({
    holding: false, grabMode: 'single', guideSlot: 'A', poseA: 'open', poseB: 'other',
    ratioA: 0.52, ratioB: NaN, tightGrip: false,
    lastRelease: 'release lúc 05:30 x=100mm z=50mm cao=250mm',
    appHeldId: null,
    drops: [{ instanceId: 'bkr', yM: 0.12, dockYM: 0, landingYM: 0 }],
    floating: { instanceId: 'bkr', yM: 0.25, supportYM: 0 },
    lastSafety: 'ép rơi bkr y=250mm đỡ=0mm treo 200ms',
  });
  check('chẩn đoán đủ pose/ratio/buông/độ cao/mặt đỡ/lưới',
    diag.includes('pose A=open') && diag.includes('ratio A=0.52') &&
      diag.includes('buông gần nhất: release') && diag.includes('y=120mm') &&
      diag.includes('đỡ=0mm') && diag.includes('lưới an toàn: ép rơi'));
  // Tĩnh: App quét độc lập + panel chẩn đoán mặc định bật + viewport kéo mesh.
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const panelSrc = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  const vpSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check('App quét lưới 50 ms + ép rơi + phát chẩn đoán',
    appSrc.includes('new FloatingObjectSweep()') && appSrc.includes('forceDropFloatingObject(') &&
      appSrc.includes("'openlab:hand-diag-state'") && appSrc.includes("'openlab:hand-grip-state'"));
  check('panel chẩn đoán mặc định BẬT + tín hiệu cầm chặt',
    panelSrc.includes("getItem('ol3d_hand_diag') !== 'false'") &&
      panelSrc.includes("'openlab:hand-grip-state'") && panelSrc.includes('handDiagRef'));
  check('viewport xóa handHeld kẹt khi hết điểm tay dẫn (mesh bị settle kéo xuống)',
    vpSrc.includes('if (heldId && !hp)'));
}


console.log(`\nBuông vật rơi 12/12: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
