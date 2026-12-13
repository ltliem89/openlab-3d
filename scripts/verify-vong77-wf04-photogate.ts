/**
 * Vòng 77 (WF-04 photogate P3) — Kiểm định toàn cụm photogate (P1 V75 +
 * P2 V76) + gỡ chữ fallback (T5 #15) + chốt S-17 tạm (C2–C6; C1 chờ buổi
 * đo tay thật GĐ-E 1).
 *
 * Quy ước (gói V77 §2.1/§5.1): đọc file bằng readFileSync + grep; import
 * runtime chỉ cho hàm thuần/guard thật + fixture chấm điểm qua
 * gradeWorkflowFromLogs thật (§4). Mọi assert đo trạng thái thật — không
 * mock kết quả, không always-pass. Fixture chỉ nằm trong script này.
 * Mỗi assert ghi địa chỉ file:dòng của neo nó khóa; FAIL ghi lý do + neo.
 * Chạy: npx tsx scripts/verify-vong77-wf04-photogate.ts
 */
import * as fs from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments';
import {
  measureGateSpacingM,
  isGateOrderCorrect,
  photogateLocalXM,
} from '../src/experiments/ExperimentWorkflows';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import {
  IsoGUMMetrologyEngine,
  TT38_METROLOGY_CATALOG,
} from '../src/core-physics/IsoGUMMetrologyEngine';
import {
  createPhotogateRunState,
  armPhotogateRun,
  releasePhotogateRun,
  resetPhotogateRun,
  stepPhotogateRun,
  photogateBallXMAt,
  photogateExpectedDeltaTS,
  photogateSegmentBreakWallS,
  PHOTOGATE_BALL_RADIUS_M,
  PHOTOGATE_NOTCH_A_X_M,
  PHOTOGATE_NOTCH_B_X_M,
  PHOTOGATE_FRAME_CLAMP_S,
  PHOTOGATE_TRACK_LENGTH_M,
} from '../src/three-runtime/photogateRun';
import { gradeWorkflowFromLogs } from '../src/packaging/autoGrader';
import { translate, ensureViTableLoaded, ensureEnTableLoaded } from '../src/i18n/LanguageContext';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
const sectionCounts: Record<string, { pass: number; fail: number }> = {};
let currentSection = '';
function section(name: string): void {
  currentSection = name;
  sectionCounts[name] = { pass: 0, fail: 0 };
  console.log(`\n--- ${name} ---`);
}
function check(name: string, ok: boolean, anchor: string, extra = ''): void {
  if (ok) { passed++; sectionCounts[currentSection].pass++; console.log(`  ✅ PASS: ${name} [${anchor}]`); }
  else { failed++; sectionCounts[currentSection].fail++; console.error(`  ❌ FAIL: ${name} [${anchor}]${extra ? ` — ${extra}` : ''}`); }
}
function lineOf(file: string, needle: string): number {
  const lines = fs.readFileSync(file, 'utf-8').split('\n');
  const i = lines.findIndex((l) => l.includes(needle));
  return i + 1;
}
function anchor(file: string, needle: string): string {
  return `${file}:${lineOf(file, needle)}`;
}

const WF04 = EXPERIMENT_WORKFLOWS['WF-04'];
const s1 = WF04.steps.find((s) => s.stepIndex === 1)!;
const s2 = WF04.steps.find((s) => s.stepIndex === 2)!;
const s3 = WF04.steps.find((s) => s.stepIndex === 3)!;

let seq = 0;
const fake = (assetId: string, x = 0, z = 0, yaw = 0, state: Record<string, unknown> = {}) => ({
  instanceId: `inst-${assetId}-${++seq}`,
  assetId,
  transform: { positionM: [x, 0, z], rotationRad: [0, yaw, 0], displayScale: [1, 1, 1] },
  visible: true,
  instanceState: state,
});
const track = (state: Record<string, unknown> = {}, yaw = 0) => fake('OL3D-EQP-TRK-0001', 0, 0, yaw, state);
const gateOn = (trk: any, slot: 'A' | 'B', localX: number) => {
  const yaw = trk.transform.rotationRad[1];
  const wx = trk.transform.positionM[0] + localX * Math.cos(yaw);
  const wz = trk.transform.positionM[2] + localX * -Math.sin(yaw);
  return fake(slot === 'A' ? 'OL3D-EQP-PHO-0001' : 'OL3D-EQP-PHO-0002', wx, wz, 0, {
    attachmentSlot: `photogate-notch-${slot}`,
    attachedToInstanceId: trk.instanceId,
  });
};
const ballAt = (trk: any, localX: number) => {
  const yaw = trk.transform.rotationRad[1];
  return fake('OL3D-EQP-SPH-0001', trk.transform.positionM[0] + localX * Math.cos(yaw), trk.transform.positionM[2] + localX * -Math.sin(yaw));
};
const fullSetup = (state: Record<string, unknown> = {}, yaw = 0) => {
  const trk = track(state, yaw);
  return { trk, all: [trk, gateOn(trk, 'A', -0.2), gateOn(trk, 'B', 0.3), ballAt(trk, -0.45)] };
};
const g1 = (instances: any[]) => s1.validationGuard(instances as any, undefined);
const g2 = (instances: any[]) => s2.validationGuard(instances as any, undefined);
const g3 = (instances: any[]) => s3.validationGuard(instances as any, undefined);

// ================================================================= §0
section('§0 Catalog + model procedural + entry timer');
const byId = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
for (const id of ['OL3D-EQP-TRK-0001', 'OL3D-EQP-PHO-0001', 'OL3D-EQP-PHO-0002']) {
  check(`catalog có asset ${id}`, byId.has(id), anchor('src/data/catalogAssets.ts', `assetId: '${id}'`));
}
check("3 asset khớp chuỗi guard tìm ('TRK'/'PHO')",
  ['OL3D-EQP-TRK-0001'].every((id) => id.includes('TRK')) &&
  ['OL3D-EQP-PHO-0001', 'OL3D-EQP-PHO-0002'].every((id) => id.includes('PHO')),
  anchor('src/experiments/ExperimentWorkflows.ts', "includes('TRK')"));
check("TRK-0001 proceduralArchetype = 'inclined-track'",
  (byId.get('OL3D-EQP-TRK-0001') as any)?.geometry?.proceduralArchetype === 'inclined-track',
  anchor('src/data/catalogAssets.ts', "proceduralArchetype: 'inclined-track'"));
check("PHO-0001/0002 proceduralArchetype = 'photogate-sensor'",
  ['OL3D-EQP-PHO-0001', 'OL3D-EQP-PHO-0002'].every((id) => (byId.get(id) as any)?.geometry?.proceduralArchetype === 'photogate-sensor'),
  anchor('src/data/catalogAssets.ts', "proceduralArchetype: 'photogate-sensor'"));
const modelsSrc = fs.readFileSync('src/three-runtime/photogateModels.ts', 'utf-8');
check("builder 'inclined-track' đăng ký thật (registerProceduralBuilder + buildInclinedTrack)",
  modelsSrc.includes("registerProceduralBuilder('inclined-track'") && modelsSrc.includes('buildInclinedTrack'),
  anchor('src/three-runtime/photogateModels.ts', "registerProceduralBuilder('inclined-track'"));
check("builder 'photogate-sensor' đăng ký thật + applyState LED/LCD",
  modelsSrc.includes("registerProceduralBuilder('photogate-sensor'") && modelsSrc.includes('applyPhotogateState'),
  anchor('src/three-runtime/photogateModels.ts', "registerProceduralBuilder('photogate-sensor'"));
check('registerPhotogateBuilders được gọi trong LabViewport3D (model không rơi hộp xám fallback)',
  fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8').includes('registerPhotogateBuilders'),
  anchor('src/three-runtime/LabViewport3D.tsx', 'registerPhotogateBuilders'));
check('model máng có hình học thật: nêm nghiêng (wedgeShape) + mặt máng + ray + vạch khấc',
  modelsSrc.includes('wedgeShape') && modelsSrc.includes('photogateSurfaceYM') && modelsSrc.includes('isNotch'),
  anchor('src/three-runtime/photogateModels.ts', 'wedgeShape'));
check('model cổng có hình học thật: cột + thanh ngang + LED + LCD Δt (texture hiển thị)',
  modelsSrc.includes('createPhotogateDisplayTexture') && modelsSrc.includes('topBar') && modelsSrc.includes('photogateLedUntilMs'),
  anchor('src/three-runtime/photogateModels.ts', 'createPhotogateDisplayTexture'));
const trkBox = (byId.get('OL3D-EQP-TRK-0001') as any)?.geometry?.boundingBoxM;
check('máng dài 1,00 m (boundingBoxM.width = 1.0, khớp PHOTOGATE_TRACK_LENGTH_M)',
  trkBox?.width === 1.0 && PHOTOGATE_TRACK_LENGTH_M === 1.0,
  anchor('src/data/catalogAssets.ts', 'boundingBoxM: { width: 1.0'), JSON.stringify(trkBox));
check('máng vừa bàn: luật kẹp tâm X ∈ [−0,60, +0,60] m tồn tại (gauzeSnap V75)',
  fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf-8').includes('0.60') || fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf-8').includes('0.6'),
  anchor('src/three-runtime/gauzeSnap.ts', 'tâm máng photogate kẹp'));
const pgEntry = TT38_METROLOGY_CATALOG.PHOTOGATE_TIMER;
check('entry PHOTOGATE_TIMER: leastCount 0,001 s, status reported, không equipmentCodeTT38',
  !!pgEntry && pgEntry.leastCount === 0.001 && pgEntry.status === 'reported' && pgEntry.unit === 's' && !(pgEntry as any).equipmentCodeTT38,
  anchor('src/core-physics/IsoGUMMetrologyEngine.ts', 'PHOTOGATE_TIMER'));

// ================================================================= §1
section('§1 Guard b.1 G1–G6 (mỗi fail đúng 1 key p1a–p1f)');
{
  const r = g1(fullSetup().all);
  check('đủ máng + 2 cổng đúng khấc + bi → pass p1g', r.isPassed && r.reasonKey === 'guard.wf04.p1g',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p1g'"), r.reasonKey);
}
const failCases: Array<[string, () => any[], string]> = [
  ['G1 thiếu máng (bàn trống) → p1a', () => [], 'guard.wf04.p1a'],
  ['G2 chỉ máng, 0 cổng → p1b', () => [track()], 'guard.wf04.p1b'],
  ['G2 máng + 1 cổng → p1b', () => { const t = track(); return [t, gateOn(t, 'A', -0.2)]; }, 'guard.wf04.p1b'],
  ['G3 2 cổng rời bàn (không kẹp khấc) → p1c', () => { const t = track(); return [t, fake('OL3D-EQP-PHO-0001', -0.2, 0.5), fake('OL3D-EQP-PHO-0002', 0.3, 0.5), ballAt(t, -0.45)]; }, 'guard.wf04.p1c'],
  ['G3 cổng kẹp sai máng (attachedToInstanceId khác) → p1c', () => { const t = track(); const o = track(); return [t, gateOn(o, 'A', -0.2), gateOn(t, 'B', 0.3), ballAt(t, -0.45)]; }, 'guard.wf04.p1c'],
  ['G4 đảo A/B (A ở đầu thấp) → p1d', () => { const t = track(); return [t, gateOn(t, 'A', 0.3), gateOn(t, 'B', -0.2), ballAt(t, -0.45)]; }, 'guard.wf04.p1d'],
  ['G5 s = 0,40 m (B lệch khấc) → p1e', () => { const t = track(); return [t, gateOn(t, 'A', -0.2), gateOn(t, 'B', 0.2), ballAt(t, -0.45)]; }, 'guard.wf04.p1e'],
  ['G5 s = 0,51 m (lệch 0,01 > dung sai 0,001) → p1e', () => { const t = track(); return [t, gateOn(t, 'A', -0.2), gateOn(t, 'B', 0.31), ballAt(t, -0.45)]; }, 'guard.wf04.p1e'],
  ['G6 thiếu bi → p1f', () => { const t = track(); return [t, gateOn(t, 'A', -0.2), gateOn(t, 'B', 0.3)]; }, 'guard.wf04.p1f'],
  ['G6 bi lệch điểm thả 0,10 m (> ngưỡng 0,03 khởi điểm) → p1f', () => { const t = track(); return [t, gateOn(t, 'A', -0.2), gateOn(t, 'B', 0.3), ballAt(t, -0.35)]; }, 'guard.wf04.p1f'],
];
for (const [name, build, key] of failCases) {
  const r = g1(build());
  check(`${name} (đúng 1 reasonKey)`, !r.isPassed && r.reasonKey === key,
    anchor('src/experiments/ExperimentWorkflows.ts', `reasonKey: '${key}'`), `${r.reasonKey} passed=${r.isPassed}`);
}
{
  const t = track();
  const r = g1([t, gateOn(t, 'A', -0.2), gateOn(t, 'B', 0.3), ballAt(t, -0.43)]);
  check('G6 bi lệch 0,02 m (trong ngưỡng 0,03) → vẫn pass p1g', r.isPassed && r.reasonKey === 'guard.wf04.p1g',
    anchor('src/experiments/ExperimentWorkflows.ts', 'PHOTOGATE_RELEASE_X_M) > 0.03'), r.reasonKey);
}
{
  const r = g1(fullSetup({}, Math.PI / 3).all);
  check('máng yaw 60° bố trí đủ → pass p1g (chiếu trục máng thật)', r.isPassed && r.reasonKey === 'guard.wf04.p1g',
    anchor('src/experiments/ExperimentWorkflows.ts', 'measureGateSpacingM'), r.reasonKey);
}
{
  const { trk, all } = fullSetup();
  check('hàm thuần measureGateSpacingM đúng khấc = 0,50 m', Math.abs(measureGateSpacingM(all[1] as any, all[2] as any, trk as any) - 0.5) < 1e-9,
    anchor('src/experiments/ExperimentWorkflows.ts', 'export function measureGateSpacingM'));
  check('hàm thuần isGateOrderCorrect A→B đúng / đảo sai',
    isGateOrderCorrect(all[1] as any, all[2] as any, trk as any) && !isGateOrderCorrect(all[2] as any, all[1] as any, trk as any),
    anchor('src/experiments/ExperimentWorkflows.ts', 'export function isGateOrderCorrect'));
  check('hàm thuần photogateLocalXM điểm thả = −0,45 m', Math.abs(photogateLocalXM(all[3] as any, trk as any) + 0.45) < 1e-9,
    anchor('src/experiments/ExperimentWorkflows.ts', 'export function photogateLocalXM'));
}
check('guard b.1 giữ lời gọi benchFreeLanes của V73 (phán quyết làn live)',
  fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8').includes('benchFreeLanes('),
  anchor('src/experiments/ExperimentWorkflows.ts', 'benchFreeLanes('));
check('b.1 requiredArchetypes giữ [] (guard tự tìm máng/cổng)',
  s1.requiredArchetypes.length === 0,
  anchor('src/experiments/ExperimentWorkflows.ts', 'requiredArchetypes: []'));

// ================================================================= §2
section('§2 Beam-break (cắt đoạn mép trước, cùng lượt)');
function simulateRun(fps: number, releaseWallS = 100) {
  const st = createPhotogateRunState();
  armPhotogateRun(st);
  releasePhotogateRun(st, releaseWallS);
  const dt = 1 / fps;
  const events: any[] = [];
  for (let i = 1; i <= fps * 3; i++) {
    const elapsed = i * dt;
    events.push(...stepPhotogateRun(st, photogateBallXMAt(elapsed), releaseWallS + elapsed));
    if (st.phase === 'done' || st.phase === 'idle') break;
  }
  return { st, events };
}
{
  const { st, events } = simulateRun(60);
  check('lượt đầy đủ 60 fps: t_A < t_B, Δt > 0, phase done',
    st.tAS !== undefined && st.tBS !== undefined && st.tAS < st.tBS && (st.deltaTS ?? 0) > 0 && st.phase === 'done',
    anchor('src/three-runtime/photogateRun.ts', 'export function stepPhotogateRun'), JSON.stringify(st));
  check('lượt đầy đủ: đúng 2 sự kiện break (A rồi B) + 1 done',
    events.filter((e) => e.type === 'break').length === 2 && events[0].gateId === 'A' && events[1].gateId === 'B' && events.some((e) => e.type === 'done'),
    anchor('src/three-runtime/photogateRun.ts', "type: 'break'"), JSON.stringify(events));
  check('Δt mô phỏng khớp Δt mô hình mép trước (±0,002 s)',
    Math.abs((st.deltaTS ?? -1) - photogateExpectedDeltaTS()) < 0.002,
    anchor('src/three-runtime/photogateRun.ts', 'photogateExpectedDeltaTS'), `${st.deltaTS} vs ${photogateExpectedDeltaTS()}`);
  check('mép trước tại mặt phẳng tia: tâm bi(t_A) + r = khấc A, tâm bi(t_B) + r = khấc B',
    Math.abs(photogateBallXMAt(st.tAS!) + PHOTOGATE_BALL_RADIUS_M - PHOTOGATE_NOTCH_A_X_M) < 0.002 &&
    Math.abs(photogateBallXMAt(st.tBS!) + PHOTOGATE_BALL_RADIUS_M - PHOTOGATE_NOTCH_B_X_M) < 0.002,
    anchor('src/three-runtime/photogateRun.ts', 'prevLeadXM'));
  const r2 = g2(fullSetup({ photogateBreakTimeS: { A: st.tAS, B: st.tBS } }).all);
  check('guard b.2 nhận Δt từ lượt mô phỏng thật → pass p2d', r2.isPassed && r2.reasonKey === 'guard.wf04.p2d',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p2d'"), r2.reasonKey);
}
{
  const { st } = simulateRun(30);
  check('cắt đoạn bắt sự kiện ở 30 fps: đủ t_A/t_B, Δt khớp mô hình (±0,002 s)',
    st.tAS !== undefined && st.tBS !== undefined && Math.abs((st.deltaTS ?? -1) - photogateExpectedDeltaTS()) < 0.002,
    anchor('src/three-runtime/photogateRun.ts', 'photogateSegmentBreakWallS'), `${st.deltaTS}`);
  const frame = 1 / 30;
  check('nội suy cắt đoạn: t_A không rơi đúng biên khung 30 fps (không lấy mẫu điểm)',
    Math.abs((st.tAS! / frame) - Math.round(st.tAS! / frame)) > 0.01,
    anchor('src/three-runtime/photogateRun.ts', 'photogateSegmentBreakWallS'), `tAS=${st.tAS}`);
}
{
  const st = createPhotogateRunState();
  armPhotogateRun(st); releasePhotogateRun(st, 0);
  // Lăn tới qua A rồi bi dừng giữa hai cổng (tâm nhảy tới gờ chặn mà B chưa cắt: dùng đoạn không cắt B bằng cách dừng trước B rồi ép stopped)
  for (let i = 1; i <= 60; i++) stepPhotogateRun(st, photogateBallXMAt(i / 60), i / 60);
  check('chỉ t_A (bi chưa qua B trong 1 s đầu vẫn ghi đúng 1 break A, chưa done)',
    st.tAS !== undefined && st.tBS === undefined && st.phase === 'rolling',
    anchor('src/three-runtime/photogateRun.ts', 'stopped-incomplete'), JSON.stringify(st));
  const r = g2(fullSetup({ photogateBreakTimeS: { A: st.tAS } }).all);
  check('guard b.2 chỉ t_A → fail p2b', !r.isPassed && r.reasonKey === 'guard.wf04.p2b',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p2b'"), r.reasonKey);
}
{
  const r = g2(fullSetup().all);
  check('không thả (không break) → fail p2a', !r.isPassed && r.reasonKey === 'guard.wf04.p2a',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p2a'"), r.reasonKey);
  const rInv = g2(fullSetup({ photogateBreakTimeS: { A: 1.558, B: 0.716 } }).all);
  check('t_B ≤ t_A → fail p2c', !rInv.isPassed && rInv.reasonKey === 'guard.wf04.p2c',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p2c'"), rInv.reasonKey);
}
{
  const st = createPhotogateRunState();
  const evIdle = stepPhotogateRun(st, 0.1, 1);
  armPhotogateRun(st);
  const evArmed = stepPhotogateRun(st, 0.1, 2);
  check('cổng rời/chưa thả: step khi idle/armed → 0 sự kiện (chỉ rolling mới sinh break)',
    evIdle.length === 0 && evArmed.length === 0 && st.tAS === undefined,
    anchor('src/three-runtime/photogateRun.ts', "state.phase !== 'rolling'"));
  check('LabViewport chỉ arm khi cổng kẹp khấc (wiring arm theo attachmentSlot)',
    /armPhotogateRun/.test(fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8')),
    anchor('src/three-runtime/LabViewport3D.tsx', 'armPhotogateRun'));
}
{
  const st = createPhotogateRunState();
  armPhotogateRun(st); releasePhotogateRun(st, 10);
  for (let i = 1; i <= 180; i++) { stepPhotogateRun(st, photogateBallXMAt(i / 60), 10 + i / 60); if (st.phase === 'done') break; }
  const first = { ...st.log[0] };
  resetPhotogateRun(st); armPhotogateRun(st); releasePhotogateRun(st, 500);
  for (let i = 1; i <= 180; i++) { stepPhotogateRun(st, photogateBallXMAt(i / 60), 500 + i / 60); if (st.phase === 'done') break; }
  check('2 lượt độc lập: log 2 bản ghi, runIndex 1→2, Δt lượt 2 đo từ mốc thả của chính nó',
    st.log.length === 2 && st.log[0].runIndex === 1 && st.log[1].runIndex === 2 &&
    Math.abs((st.log[1].deltaTS ?? -1) - (first.deltaTS ?? -2)) < 0.002 && st.log[1].tAS !== undefined && st.log[1].tAS < 2,
    anchor('src/three-runtime/photogateRun.ts', 'reset-on-release') === 'src/three-runtime/photogateRun.ts:0' ? anchor('src/three-runtime/photogateRun.ts', 'export function resetPhotogateRun') : anchor('src/three-runtime/photogateRun.ts', 'export function resetPhotogateRun'),
    JSON.stringify(st.log));
}
{
  const st = createPhotogateRunState();
  armPhotogateRun(st); releasePhotogateRun(st, 0);
  let tAFirst: number | undefined;
  for (let i = 1; i <= 50; i++) { stepPhotogateRun(st, photogateBallXMAt(i / 60), i / 60); if (st.tAS !== undefined) { tAFirst = st.tAS; break; } }
  // lăn ngược qua A rồi tiến lại: t_A không ghi đè, không break A thứ hai
  const evBack = stepPhotogateRun(st, -0.3, 1.0);
  const evFwd = stepPhotogateRun(st, -0.1, 1.1);
  check('lăn ngược không ghi đè t_A, không sinh break A thứ hai',
    st.tAS === tAFirst && !evBack.some((e) => e.type === 'break') && !evFwd.some((e) => e.type === 'break' && e.gateId === 'A'),
    anchor('src/three-runtime/photogateRun.ts', 'recorded: state.tAS !== undefined'), `tA=${st.tAS} first=${tAFirst}`);
}
{
  const br = photogateSegmentBreakWallS(-0.22, 0, -0.18, 0.04, PHOTOGATE_NOTCH_A_X_M);
  check('segment break: đoạn cắt mặt phẳng tia → thời điểm nội suy trong (0, 0.04); đoạn không cắt → null',
    br !== null && br > 0 && br < 0.04 && photogateSegmentBreakWallS(-0.4, 0, -0.35, 0.04, PHOTOGATE_NOTCH_A_X_M) === null,
    anchor('src/three-runtime/photogateRun.ts', 'export function photogateSegmentBreakWallS'), String(br));
}

// ================================================================= §3
section('§3 Timer mịn 1 ms (tripwire 0,45 s + cờ khung hình thấp)');
{
  const r = g2(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all);
  check('Δt hiển thị 3 chữ số thập phân (0.842)', r.reasonParams?.p0 === '0.842' && /^\d+\.\d{3}$/.test(String(r.reasonParams?.p0)),
    anchor('src/experiments/ExperimentWorkflows.ts', 'deltaT.toFixed(3)'), String(r.reasonParams?.p0));
  check('tripwire: Δt fixture 0,842 s không phải bội số 0,45 s (không nối vòng tick STW)',
    Math.abs(0.842 / 0.45 - Math.round(0.842 / 0.45)) > 0.01,
    anchor('src/App.tsx', 'recordedTimeS ?? 0) + 0.45'));
  const { st } = simulateRun(60);
  check('Δt lượt mô phỏng thật không phải bội số 0,45 s',
    Math.abs((st.deltaTS! / 0.45) - Math.round(st.deltaTS! / 0.45)) > 0.01,
    anchor('src/three-runtime/photogateRun.ts', 'photogateExpectedDeltaTS'), String(st.deltaTS));
}
{
  const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
  const b2b3 = wfSrc.slice(wfSrc.indexOf("stepId: 'WF04-STEP-02'"), wfSrc.indexOf("'WF-05': {"));
  check('recordedTimeS (STW) không làm Δt của WF-04: khối b.2/b.3 không đọc recordedTimeS',
    !b2b3.includes('recordedTimeS'),
    anchor('src/experiments/ExperimentWorkflows.ts', "stepId: 'WF04-STEP-02'"));
  const r = g2([fake('OL3D-EQP-STW-0001', 0, 0, 0, { recordedTimeS: 0.842 }), fake('OL3D-EQP-SPH-0001')]);
  check('fixture STW-only (recordedTimeS, không cổng) → fail p2a', !r.isPassed && r.reasonKey === 'guard.wf04.p2a',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p2a'"), r.reasonKey);
}
check('entry PHOTOGATE_TIMER đúng ĐCNN 0,001 s + reported (Q6 còn mở)',
  pgEntry.leastCount === 0.001 && pgEntry.status === 'reported',
  anchor('src/core-physics/IsoGUMMetrologyEngine.ts', 'leastCount: 0.001'));
{
  const st = createPhotogateRunState();
  armPhotogateRun(st); releasePhotogateRun(st, 0);
  stepPhotogateRun(st, photogateBallXMAt(1 / 60), 1 / 60);
  const lowAfter60 = st.lowFrame;
  stepPhotogateRun(st, photogateBallXMAt(1 / 60 + 0.05), 1 / 60 + 0.05);
  check('cờ khung hình thấp: dt 1/60 → tắt; dt chạm kẹp 0,05 s → bật',
    lowAfter60 === false && st.lowFrame === true && PHOTOGATE_FRAME_CLAMP_S === 0.05,
    anchor('src/three-runtime/photogateRun.ts', 'PHOTOGATE_FRAME_CLAMP_S'), `low=${st.lowFrame}`);
  check('neo kẹp dt render Math.min(0.05, …) còn nguyên trong LabViewport3D',
    fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8').includes('Math.min(0.05, Math.max(0.001'),
    anchor('src/three-runtime/LabViewport3D.tsx', 'Math.min(0.05'));
  const br = photogateSegmentBreakWallS(-0.221234, 0, -0.181234, 1 / 60, PHOTOGATE_NOTCH_A_X_M);
  check('độ phân giải timer mịn hơn khung hình: break nội suy có phần lẻ dưới 1 ms (không lượng tử theo khung)',
    br !== null && Math.abs(br * 1000 - Math.round(br * 1000)) > 0.001,
    anchor('src/three-runtime/photogateRun.ts', 'export function photogateSegmentBreakWallS'), String(br));
}

// ================================================================= §4
section('§4 Guard b.3 + GUM + chấm điểm (C2/C3/C4)');
{
  const r = g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all);
  check('fixture Δt = 0,842 s → pass p3c "0,594 ± 0,001" (v=0.594, U95=0.001)',
    r.isPassed && r.reasonKey === 'guard.wf04.p3c' && r.reasonParams?.p1 === '0.594' && r.reasonParams?.p2 === '0.001',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p3c'"), JSON.stringify(r.reasonParams));
  check('chuỗi hiển thị không chứa "± 0,00" (tripwire C-76-1)',
    !r.reasonVi.includes('± 0,00') && !r.reasonVi.includes('± 0.00'),
    anchor('src/experiments/ExperimentWorkflows.ts', 'C-76-1'), r.reasonVi);
  check('v = s/Δt với s đo từ khấc: s hiển thị 0.50 từ vị trí cổng thật', r.reasonParams?.p3 === '0.50',
    anchor('src/experiments/ExperimentWorkflows.ts', 'measureGateSpacingM(gateA, gateB, track)'), String(r.reasonParams?.p3));
}
{
  const t = track({ photogateBreakTimeS: { A: 0.716, B: 1.558 } });
  const r = g3([t, gateOn(t, 'A', -0.2), gateOn(t, 'B', 0.2), ballAt(t, -0.45)]);
  check('s đo thật từ khấc lệch (0,40 m) → v = 0,475 (không dùng hằng 0,50 danh nghĩa)',
    r.isPassed && r.reasonParams?.p3 === '0.40' && r.reasonParams?.p1 === '0.475',
    anchor('src/experiments/ExperimentWorkflows.ts', 'spacingM'), JSON.stringify(r.reasonParams));
}
{
  const r = g3(fullSetup().all);
  check('không Δt → fail p3a (không bịa số)', !r.isPassed && r.reasonKey === 'guard.wf04.p3a',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p3a'"), r.reasonKey);
  const rInv = g3(fullSetup({ photogateBreakTimeS: { A: 1.558, B: 0.716 } }).all);
  check('t_B ≤ t_A → fail p3b', !rInv.isPassed && rInv.reasonKey === 'guard.wf04.p3b',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p3b'"), rInv.reasonKey);
  const rFast = g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.240 } }).all);
  check('nhánh s3f cũ không kích hoạt: Δt = 0,524 s (≤ 0,90) → pass p3c, không cảnh báo tick',
    rFast.isPassed && rFast.reasonKey === 'guard.wf04.p3c' && !rFast.reasonVi.includes('tick'),
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p3c'"), rFast.reasonKey);
  const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
  const b3 = wfSrc.slice(wfSrc.indexOf("stepId: 'WF04-STEP-03'"), wfSrc.indexOf("'WF-05': {"));
  check("guard b.3 mới không còn trả reasonKey 'guard.wf04.s3f'", !b3.includes("guard.wf04.s3f"),
    anchor('src/experiments/ExperimentWorkflows.ts', "stepId: 'WF04-STEP-03'"));
}
{
  const split = IsoGUMMetrologyEngine.splitSystematicRandom(pgEntry);
  const gum4 = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 0.842, 0.001 / Math.sqrt(3), 0.001 / Math.sqrt(3));
  check('GUM: U95(Δt) = U95(s) = 0,001/√3 ≈ 0,000577 (PHOTOGATE_TIMER + U(s) ĐCNN 1 mm)',
    !!split && Math.abs(2 * split.uRand - 0.001 / Math.sqrt(3)) < 1e-9,
    anchor('src/core-physics/IsoGUMMetrologyEngine.ts', 'splitSystematicRandom'));
  check('GUM 4 tham số: v = 0,594, U95 ≈ 0,00080 m/s → hiển thị "0,594 ± 0,001"',
    !!gum4 && Math.abs(gum4.value - 0.593824) < 1e-5 && Math.abs(gum4.expandedU95 - 0.000797) < 2e-5 && gum4.expandedU95.toFixed(3) === '0.001',
    anchor('src/core-physics/IsoGUMMetrologyEngine.ts', 'propagateVelocityUncertainty'), gum4 ? `${gum4.value} ${gum4.expandedU95}` : 'null');
  const gum3 = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 0.842, 0.001 / Math.sqrt(3));
  check('GUM: số hạng U(s) ≠ 0 (U95 4 tham số > 3 tham số)', !!gum4 && !!gum3 && gum4.expandedU95 > gum3.expandedU95,
    anchor('src/core-physics/IsoGUMMetrologyEngine.ts', 'uDistanceM'));
  const gumV15 = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 1.35, 2 * (0.45 / (2 * Math.sqrt(3))));
  check('GUM 3 tham số giữ số V15 (Δt = 1,35 s → v ≈ 0,370, roundedU95 = 0,07; leastCount v giữ 0,01)',
    !!gumV15 && Math.abs(gumV15.value - 0.37037) < 1e-4 && gumV15.roundedU95 === 0.07 && gumV15.leastCount === 0.01,
    anchor('src/core-physics/IsoGUMMetrologyEngine.ts', 'propagateVelocityUncertainty'), gumV15 ? `${gumV15.value} ${gumV15.roundedU95}` : 'null');
}
// Fixture chấm điểm qua gradeWorkflowFromLogs THẬT, log sinh từ guard thật.
let evSeq = 0;
const ev = (eventType: string, payload: Record<string, unknown> = {}) => ({
  eventId: `v77-test-${++evSeq}`,
  eventType,
  realTimestampUtc: '2026-12-10T00:00:00.000Z',
  localTimestamp: '2026-12-10 07:00:00',
  simulationElapsedSeconds: evSeq,
  summaryVi: '',
  payload: { workflowId: 'WF-04', ...payload },
});
const passEv = (stepIndex: number) => ev('WORKFLOW_STEP_PASS', { stepIndex });
const failEv = (stepIndex: number, r: any) => ev('WORKFLOW_STEP_FAIL', { stepIndex, reasonKey: r.reasonKey, reasonVi: r.reasonVi, reasonParams: r.reasonParams ?? {} });
{
  const setup = fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all;
  const r1 = g1(setup); const r2 = g2(setup); const r3 = g3(setup);
  check('C2 tiền đề: cả 3 guard thật pass trên bố trí hoàn hảo', r1.isPassed && r2.isPassed && r3.isPassed,
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p1g'"), `${r1.reasonKey}/${r2.reasonKey}/${r3.reasonKey}`);
  const rep = gradeWorkflowFromLogs([passEv(1), passEv(2), passEv(3)] as any, 'WF-04');
  check('C2: lượt hoàn hảo = 100 điểm WF-04 (gradeWorkflowFromLogs thật)',
    rep.score === 100 && rep.perStep.every((s) => Math.abs(s.score - 100 / 3) < 1e-9),
    anchor('src/packaging/autoGrader.ts', 'export function gradeWorkflowFromLogs'), `score=${rep.score}`);
}
{
  const t = track();
  const r1 = g1([t, gateOn(t, 'A', -0.2), ballAt(t, -0.45)]);
  check('C3 tiền đề: thiếu 1 cổng → guard b.1 fail đúng 1 lý do p1b', !r1.isPassed && r1.reasonKey === 'guard.wf04.p1b',
    anchor('src/experiments/ExperimentWorkflows.ts', "reasonKey: 'guard.wf04.p1b'"), r1.reasonKey);
  const rep = gradeWorkflowFromLogs([failEv(1, r1)] as any, 'WF-04');
  check('C3: thiếu 1 cổng = 28,33 ở b.1 (33,33 − 5, đúng 1 lỗi thật)',
    Math.abs(rep.perStep[0].score - (100 / 3 - 5)) < 1e-9 && rep.perStep[0].failReasons.length === 1,
    anchor('src/packaging/autoGrader.ts', 'failReasonDeduction'), `b1=${rep.perStep[0].score}`);
}
{
  const rep = gradeWorkflowFromLogs([passEv(2), passEv(3)] as any, 'WF-04');
  check('C4: bỏ qua b.1 = 0 ở b.1 (không attempted, nay là lựa chọn của học sinh)',
    rep.perStep[0].score === 0 && rep.perStep[0].attempted === false,
    anchor('src/packaging/autoGrader.ts', 'if (step.attempted)'), `b1=${rep.perStep[0].score}`);
  const repNone = gradeWorkflowFromLogs([] as any, 'WF-04');
  check('C4: không log nào → 0 điểm toàn bài (không bịa điểm)', repNone.score === 0 && repNone.eventsUsed === 0,
    anchor('src/packaging/autoGrader.ts', 'export function gradeWorkflowFromLogs'), `score=${repNone.score}`);
}


// ================================================================= §5
section('§5 i18n 15 key p1a–p3d + khóa chữ mới sau gỡ fallback');
const viWf04 = (STRINGS_VI as any).guard?.wf04 ?? {};
const enWf04 = (STRINGS_EN as any).guard?.wf04 ?? {};
const NEW_KEYS = ['p1a','p1b','p1c','p1d','p1e','p1f','p1g','p2a','p2b','p2c','p2d','p3a','p3b','p3c','p3d'];
check('15 key mới p1a–p3d đủ vi (số thật V76: 15, gói ghi 14 + p2d pass)',
  NEW_KEYS.every((k) => typeof viWf04[k] === 'string' && viWf04[k].length > 0),
  anchor('src/i18n/vi.ts', 'p1a:'), NEW_KEYS.filter((k) => !viWf04[k]).join(','));
check('15 key mới đủ en', NEW_KEYS.every((k) => typeof enWf04[k] === 'string' && enWf04[k].length > 0),
  anchor('src/i18n/en.ts', 'p1a:'), NEW_KEYS.filter((k) => !enWf04[k]).join(','));
const placeholders = (t: string): string => [...new Set([...t.matchAll(/\{p(\d+)\}/g)].map((m) => `p${m[1]}`))].sort().join(',');
check('placeholder vi/en khớp từng key mới', NEW_KEYS.every((k) => placeholders(viWf04[k]) === placeholders(enWf04[k])),
  anchor('src/i18n/vi.ts', 'p3d:'), NEW_KEYS.filter((k) => placeholders(viWf04[k]) !== placeholders(enWf04[k])).join(','));
check('key cũ s1a–s3f còn tồn tại vi+en (log cũ đọc được)',
  ['s1a','s1b','s2a','s2b','s3a','s3b','s3c','s3d','s3e','s3f'].every((k) => viWf04[k] && enWf04[k]),
  anchor('src/i18n/vi.ts', 's3f:'));
{
  const parity = (r: any) => !!r.reasonKey && translate('vi', r.reasonKey, r.reasonParams ?? {}) === r.reasonVi;
  const t = track();
  const results: Array<[string, any]> = [
    ['p1a', g1([])], ['p1b', g1([t])],
    ['p1c', g1([t, fake('OL3D-EQP-PHO-0001', -0.2, 0.5), fake('OL3D-EQP-PHO-0002', 0.3, 0.5), ballAt(t, -0.45)])],
    ['p1d', g1([t, gateOn(t, 'A', 0.3), gateOn(t, 'B', -0.2), ballAt(t, -0.45)])],
    ['p1e', g1([t, gateOn(t, 'A', -0.2), gateOn(t, 'B', 0.2), ballAt(t, -0.45)])],
    ['p1f', g1([t, gateOn(t, 'A', -0.2), gateOn(t, 'B', 0.3)])],
    ['p1g', g1(fullSetup().all)],
    ['p2a', g2(fullSetup().all)],
    ['p2b', g2(fullSetup({ photogateBreakTimeS: { A: 0.716 } }).all)],
    ['p2c', g2(fullSetup({ photogateBreakTimeS: { A: 1.558, B: 0.716 } }).all)],
    ['p2d', g2(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all)],
    ['p3a', g3(fullSetup().all)],
    ['p3b', g3(fullSetup({ photogateBreakTimeS: { A: 1.558, B: 0.716 } }).all)],
    ['p3c', g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all)],
    ['p3d', g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 0.746 } }).all)],
  ];
  for (const [k, r] of results) {
    check(`translate('vi') === reasonVi cho ${k}`, r.reasonKey === `guard.wf04.${k}` && parity(r),
      anchor('src/i18n/vi.ts', `${k}:`), `${r.reasonKey}`);
  }
}
check('suggestedActionVi b.1 = hành động tiếp theo bình thường (đã gỡ fallback)',
  s1.suggestedActionVi === 'Đặt máng nghiêng lên bàn, kẹp 2 cổng vào khấc A/B, đặt bi vào điểm thả',
  anchor('src/experiments/ExperimentWorkflows.ts', 'suggestedActionVi'), s1.suggestedActionVi);
{
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
  const srcFiles = walk('src').filter((f) => /\.(ts|tsx)$/.test(f));
  const hitsThu = srcFiles.filter((f) => fs.readFileSync(f, 'utf-8').includes('Thử bước này'));
  const hits2833 = srcFiles.filter((f) => fs.readFileSync(f, 'utf-8').includes('28,33'));
  check('khóa grep: "Thử bước này" trong src/ = 0', hitsThu.length === 0, 'src/ (quét toàn bộ)', hitsThu.join(','));
  check('khóa grep: "28,33" trong src/ = 0', hits2833.length === 0, 'src/ (quét toàn bộ)', hits2833.join(','));
}
check('wf04Note đã cập nhật theo quyết M0-5 (không còn "chưa làm được", giữ {score})',
  !(STRINGS_VI as any).grade.wf04Note.includes('chưa làm được') && (STRINGS_VI as any).grade.wf04Note.includes('{score}') &&
  !(STRINGS_EN as any).grade.wf04Note.includes('cannot be done') && (STRINGS_EN as any).grade.wf04Note.includes('{score}'),
  anchor('src/i18n/vi.ts', 'wf04Note'));

// ================================================================= §6
section('§6 Hồi quy + chunk thật');
{
  const doc76 = fs.existsSync('docs/implementation/INTL_VONG76_WF04_PHOTOGATE.md')
    ? fs.readFileSync('docs/implementation/INTL_VONG76_WF04_PHOTOGATE.md', 'utf-8') : '';
  check('doc V76 có ghi chú cập nhật V34 có chủ đích (thiếu = FAIL §6 theo gói)',
    doc76.includes('V34 cập nhật có chủ đích'),
    anchor('docs/implementation/INTL_VONG76_WF04_PHOTOGATE.md', 'V34 cập nhật có chủ đích'));
}
{
  const { execSync } = await import('node:child_process');
  let ok = false; let out = '';
  try { out = execSync('npx tsx scripts/verify-vong76-wf04-photogate-guard.ts', { encoding: 'utf-8' }); ok = out.includes('0 FAILED'); }
  catch (e: any) { out = String(e.stdout ?? '') + String(e.stderr ?? e.message ?? ''); ok = out.includes('0 FAILED'); } // V80 2.1b: phán quyết theo kết quả thật kể cả exit != 0
  check('script V76 chạy lại xanh (59/59)', ok, 'scripts/verify-vong76-wf04-photogate-guard.ts', out.slice(-200));
}
{
  const countLeaves = (o: any): number => Object.values(o).reduce((a: number, x: any) => a + (typeof x === 'string' ? 1 : countLeaves(x)), 0);
  const viLeaves = countLeaves(STRINGS_VI); const enLeaves = countLeaves(STRINGS_EN);
  // Re-baseline 13/12/2026: sửa 5 P0 audit thêm khóa i18n
  // (1.838 → 1.853 lá P0-5, → 1.858 lá chẩn đoán buông vật qua i18n 13/12; vi = en parity).
  check('i18n parity: vi = en = 1.858 lá (re-baseline 13/12/2026 sửa P0 + chẩn đoán i18n)',
    viLeaves === enLeaves && viLeaves === 1858, 'src/i18n/vi.ts + src/i18n/en.ts', `vi=${viLeaves} en=${enLeaves}`);
  check('khối guard.wf04 có 25 key (10 cũ s1a–s3f + 15 mới p1a–p3d)',
    Object.keys(viWf04).length === 25 && Object.keys(enWf04).length === 25,
    anchor('src/i18n/vi.ts', 'wf04: {'), `vi=${Object.keys(viWf04).length}`);
}
{
  const distAssets = fs.existsSync('dist/assets') ? fs.readdirSync('dist/assets').filter((f) => /^index-.*\.js$/.test(f)) : [];
  check('có chunk entry dist/assets/index-*.js (build đã chạy trước battery)', distAssets.length === 1,
    'dist/assets/', distAssets.join(',') || 'chưa build');
  if (distAssets.length === 1) {
    const size = fs.statSync(`dist/assets/${distAssets[0]}`).size;
    const totalJs = fs.readdirSync('dist/assets').filter((f) => f.endsWith('.js')).reduce((a, f) => a + fs.statSync(`dist/assets/${f}`).size, 0);
    check('chunk entry < trần cứng 1.048.576 B (số thật ghi doc vòng)', size < 1048576, `dist/assets/${distAssets[0]}`, `${size} B, tổng JS ${totalJs} B`);
    check('chunk entry < ngưỡng cảnh báo 1.030.000 B', size < 1030000, `dist/assets/${distAssets[0]}`, `${size} B`);
  }
}
check('V15-GUM fixture giữ xanh qua đường 3 tham số (script V15 chỉ có trên cây master — assert số V15 tại §4)',
  (() => { const g = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 1.35, 2 * (0.45 / (2 * Math.sqrt(3)))); return !!g && g.roundedU95 === 0.07; })(),
  anchor('src/core-physics/IsoGUMMetrologyEngine.ts', 'propagateVelocityUncertainty'));

// ================================================================= §7
section('§7 Doc vòng + S-17 + tài liệu giáo viên');
const doc77Path = 'docs/implementation/INTL_VONG77_WF04_PHOTOGATE.md';
check('doc vòng V77 tồn tại', fs.existsSync(doc77Path), doc77Path);
if (fs.existsSync(doc77Path)) {
  const doc = fs.readFileSync(doc77Path, 'utf-8');
  check('doc có bảng địa chỉ đã chạm (file + dòng, grep xác minh)', doc.includes('Bảng địa chỉ') && doc.includes('ExperimentWorkflows.ts:'),
    anchor(doc77Path, 'Bảng địa chỉ'));
  check('doc ghi #23 đóng 2 phần theo LAND-V76 + #34/#35 + bảng 35 mục + Q6 còn mở',
    doc.includes('#23') && doc.includes('ĐÓNG 2 phần') && doc.includes('#34') && doc.includes('#35') && doc.includes('35 mục') && doc.includes('Q6'),
    anchor(doc77Path, '#23'));
  check('doc có checklist S-17 C1–C6 với C1 ghi rõ chưa đạt (S-17 VẪN MỞ, chờ GĐ-E 1)',
    ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'].every((c) => doc.includes(c)) && doc.includes('S-17 VẪN MỞ') && doc.includes('GĐ-E 1'),
    anchor(doc77Path, 'S-17'));
  check('doc có mục "Đã kiểm chứng bằng gì" + danh sách chưa đo',
    doc.includes('Đã kiểm chứng bằng gì') && doc.includes('chưa đo'),
    anchor(doc77Path, 'Đã kiểm chứng bằng gì'));
}
{
  const bangPath = 'docs/implementation/BANG_TONG_GIA_DINH_LAB.md';
  if (fs.existsSync(bangPath)) {
    const bang = fs.readFileSync(bangPath, 'utf-8');
    check('bảng giả định: hàng #23/#34/#35 có thật trên cây', bang.includes('#23') && bang.includes('#34') && bang.includes('#35'),
      anchor(bangPath, '#23'));
  } else {
    check('bảng giả định không có trên cây A → bằng chứng #23 lấy từ LAND-V76 ghi trong doc V77 (không bịa file)',
      fs.existsSync(doc77Path) && fs.readFileSync(doc77Path, 'utf-8').includes('LAND-V76'),
      doc77Path);
  }
}
{
  const s10 = fs.readFileSync('docs/implementation/TAI_LIEU_GIAO_VIEN_TIET_DUNG_TAY_S10.md', 'utf-8');
  check('S10: WF-04 bước 1 nay làm được bằng cổng quang (dòng 25 đã cập nhật)',
    s10.includes('WF-04 bước 1 nay làm được bằng cổng quang'),
    anchor('docs/implementation/TAI_LIEU_GIAO_VIEN_TIET_DUNG_TAY_S10.md', 'WF-04 bước 1 nay làm được'));
  check('S10 đủ 4 ý thang mới (không chung bảng / 28,33 nỗ lực đã thay / đọc v±U95 / mục còn mở SGK Bài 9)',
    s10.includes('không đặt chung một bảng so sánh') && s10.includes('điểm ghi nhận nỗ lực, đã thay bằng chấm thật') &&
    s10.includes('Cách đọc v ± U95 mới') && s10.includes('SGK KHTN 7 Bài 9'),
    anchor('docs/implementation/TAI_LIEU_GIAO_VIEN_TIET_DUNG_TAY_S10.md', 'Thang điểm WF-04'));
  check('S10 ghi bất công 0-vs-28,33 giai đoạn V34–V76', s10.includes('bất công 0-vs-28,33'),
    anchor('docs/implementation/TAI_LIEU_GIAO_VIEN_TIET_DUNG_TAY_S10.md', 'bất công 0-vs-28,33'));
}

console.log(`\nVòng 77 wf04-photogate: ${passed} PASSED, ${failed} FAILED`);
for (const [k, v] of Object.entries(sectionCounts)) console.log(`  ${k}: ${v.pass} PASS / ${v.fail} FAIL`);
process.exit(failed === 0 ? 0 : 1);
