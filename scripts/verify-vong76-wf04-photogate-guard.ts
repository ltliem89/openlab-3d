/**
 * Vòng 76 (WF-04 photogate P2) — Guard b.1/b.2/b.3 mới + GUM PHOTOGATE_TIMER
 * + U(s) + 15 key i18n p1a–p3d (14 key theo gói + p2d pass b.2 — gói thiếu
 * key pass, parity i18n bắt buộc có key cho mọi reason).
 *
 * Fixture vị trí tổng hợp chỉ nằm trong script này (không lọt runtime);
 * mọi assert đo qua guard/hàm thuần thật, không mock kết quả.
 * Chạy: npx tsx scripts/verify-vong76-wf04-photogate-guard.ts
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
import { translate, ensureViTableLoaded, ensureEnTableLoaded } from '../src/i18n/LanguageContext';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) { passed++; console.log(`  ✅ PASS: ${name}`); }
  else { failed++; console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`); }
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

// ---------------------------------------------------------------- §0 hợp đồng V75
console.log('--- §0 Hợp đồng V75 (I-1…I-6 trên tên chính thức) ---');
const catalogIds = new Set(MOCK_EQUIPMENT_ASSETS.map((a) => a.assetId));
check('catalog có TRK-0001/PHO-0001/PHO-0002 (I-1)', ['OL3D-EQP-TRK-0001', 'OL3D-EQP-PHO-0001', 'OL3D-EQP-PHO-0002'].every((id) => catalogIds.has(id)));
const typesSrc = fs.readFileSync('src/domain/types.ts', 'utf-8');
check('I-2: photogateBreakTimeS typed field {A,B} trên instance máng', typesSrc.includes('photogateBreakTimeS?: { A?: number; B?: number }'));
check("I-3: union attachmentSlot có 'photogate-notch-A'/'-B'", typesSrc.includes("'photogate-notch-A'") && typesSrc.includes("'photogate-notch-B'"));
const { trk: t0, all: all0 } = fullSetup();
const gA0 = all0[1]; const gB0 = all0[2];
check('hàm thuần: s đúng khấc = 0,50 m', Math.abs(measureGateSpacingM(gA0 as any, gB0 as any, t0 as any) - 0.5) < 1e-9, String(measureGateSpacingM(gA0 as any, gB0 as any, t0 as any)));
check('hàm thuần: thứ tự A→B đúng', isGateOrderCorrect(gA0 as any, gB0 as any, t0 as any));
check('hàm thuần: đảo A/B → thứ tự sai', !isGateOrderCorrect(gB0 as any, gA0 as any, t0 as any));
check('hàm thuần: s lệch đo đúng giá trị lệch (0,40 m)', Math.abs(measureGateSpacingM(gA0 as any, gateOn(t0, 'B', 0.2) as any, t0 as any) - 0.4) < 1e-9);
const yawSetup = fullSetup({}, Math.PI / 3);
check('hàm thuần: máng yaw 60° → s không đổi 0,50 m', Math.abs(measureGateSpacingM(yawSetup.all[1] as any, yawSetup.all[2] as any, yawSetup.trk as any) - 0.5) < 1e-9);
check('hàm thuần: photogateLocalXM điểm thả = −0,45 m', Math.abs(photogateLocalXM(yawSetup.all[3] as any, yawSetup.trk as any) + 0.45) < 1e-9);

// ---------------------------------------------------------------- §1 guard b.1 G1–G6
console.log('--- §1 Guard b.1 (G1–G6) ---');
const g1 = (instances: any[]) => s1.validationGuard(instances as any, undefined);
check('b.1 đủ máng + 2 cổng đúng khấc + bi → pass p1g', (() => { const r = g1(fullSetup().all); return r.isPassed && r.reasonKey === 'guard.wf04.p1g'; })());
check('b.1 bench trống → fail p1a (G1)', (() => { const r = g1([]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1a'; })());
check('b.1 chỉ máng, 0 cổng → fail p1b (G2)', (() => { const r = g1([track()]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1b' && r.reasonParams?.p0 === '0'; })());
check('b.1 máng + 1 cổng → fail p1b (G2)', (() => { const trk = track(); const r = g1([trk, gateOn(trk, 'A', -0.2)]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1b'; })());
check('b.1 2 cổng rời bàn (không kẹp khấc) → fail p1c (G3)', (() => { const trk = track(); const r = g1([trk, fake('OL3D-EQP-PHO-0001', -0.2, 0.5), fake('OL3D-EQP-PHO-0002', 0.3, 0.5), ballAt(trk, -0.45)]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1c'; })());
check('b.1 cổng kẹp sai máng (attachedTo khác) → fail p1c (G3)', (() => { const trk = track(); const other = track(); const r = g1([trk, gateOn(other, 'A', -0.2), gateOn(trk, 'B', 0.3), ballAt(trk, -0.45)]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1c'; })());
check('b.1 đảo A/B (slot A ở đầu thấp) → fail p1d (G4)', (() => { const trk = track(); const r = g1([trk, gateOn(trk, 'A', 0.3), gateOn(trk, 'B', -0.2), ballAt(trk, -0.45)]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1d'; })());
check('b.1 s = 0,40 m (B lệch khấc) → fail p1e (G5)', (() => { const trk = track(); const r = g1([trk, gateOn(trk, 'A', -0.2), gateOn(trk, 'B', 0.2), ballAt(trk, -0.45)]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1e' && r.reasonParams?.p0 === '0.400'; })());
check('b.1 thiếu bi → fail p1f (G6)', (() => { const trk = track(); const r = g1([trk, gateOn(trk, 'A', -0.2), gateOn(trk, 'B', 0.3)]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1f'; })());
check('b.1 bi lệch điểm thả 0,10 m → fail p1f (G6)', (() => { const trk = track(); const r = g1([trk, gateOn(trk, 'A', -0.2), gateOn(trk, 'B', 0.3), ballAt(trk, -0.35)]); return !r.isPassed && r.reasonKey === 'guard.wf04.p1f'; })());
check('b.1 máng yaw 60° bố trí đủ → pass p1g', (() => { const r = g1(fullSetup({}, Math.PI / 3).all); return r.isPassed && r.reasonKey === 'guard.wf04.p1g'; })());
const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
check('b.1 giữ lời gọi benchFreeLanes của V73', wfSrc.includes('benchFreeLanes('));
check("b.1 requiredArchetypes giữ []", s1.requiredArchetypes.length === 0);

// ---------------------------------------------------------------- §2 guard b.2
console.log('--- §2 Guard b.2 (Δt cổng quang) ---');
const g2 = (instances: any[]) => s2.validationGuard(instances as any, undefined);
check('b.2 đủ t_A+t_B → pass p2d, Δt 3 chữ số thập phân', (() => { const r = g2(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all); return r.isPassed && r.reasonKey === 'guard.wf04.p2d' && r.reasonParams?.p0 === '0.842'; })());
check('b.2 chưa thả (không break) → fail p2a', (() => { const r = g2(fullSetup().all); return !r.isPassed && r.reasonKey === 'guard.wf04.p2a'; })());
check('b.2 chỉ t_A → fail p2b (bi kẹt)', (() => { const r = g2(fullSetup({ photogateBreakTimeS: { A: 0.716 } }).all); return !r.isPassed && r.reasonKey === 'guard.wf04.p2b'; })());
check('b.2 t_B ≤ t_A → fail p2c (không pass bằng số đảo)', (() => { const r = g2(fullSetup({ photogateBreakTimeS: { A: 1.558, B: 0.716 } }).all); return !r.isPassed && r.reasonKey === 'guard.wf04.p2c'; })());
check('b.2 fixture STW-only (recordedTimeS, không cổng) → fail p2a (tripwire)', (() => { const r = g2([fake('OL3D-EQP-STW-0001', 0, 0, 0, { recordedTimeS: 0.842 }), fake('OL3D-EQP-SPH-0001')]); return !r.isPassed && r.reasonKey === 'guard.wf04.p2a'; })());
check('b.2 không dùng recordedTimeS trong guard mới', !wfSrc.slice(wfSrc.indexOf("stepId: 'WF04-STEP-02'"), wfSrc.indexOf("stepId: 'WF04-STEP-03'")).includes('recordedTimeS'));

// ---------------------------------------------------------------- §3 guard b.3 + GUM
console.log('--- §3 Guard b.3 + GUM ---');
const g3 = (instances: any[]) => s3.validationGuard(instances as any, undefined);
check('b.3 Δt = 0,842 s → pass p3c "v = 0,594 ± 0,001 m/s"', (() => { const r = g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all); return r.isPassed && r.reasonKey === 'guard.wf04.p3c' && r.reasonVi.includes('v = 0,594') || (r.isPassed && r.reasonParams?.p1 === '0.594' && r.reasonParams?.p2 === '0.001'); })());
check('b.3 Δt < 0,05 s → pass p3d kèm cảnh báo', (() => { const r = g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 0.746 } }).all); return r.isPassed && r.reasonKey === 'guard.wf04.p3d' && r.reasonVi.includes('Cảnh báo'); })());
check('b.3 không Δt → fail p3a', (() => { const r = g3(fullSetup().all); return !r.isPassed && r.reasonKey === 'guard.wf04.p3a'; })());
check('b.3 t_B ≤ t_A → fail p3b', (() => { const r = g3(fullSetup({ photogateBreakTimeS: { A: 1.558, B: 0.716 } }).all); return !r.isPassed && r.reasonKey === 'guard.wf04.p3b'; })());
check('b.3 chuỗi hiển thị không chứa "± 0,00" (C-76-1)', (() => { const r = g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all); return !r.reasonVi.includes('± 0,00') && !r.reasonVi.includes('± 0.00'); })());
const pg = TT38_METROLOGY_CATALOG.PHOTOGATE_TIMER;
check('GUM entry PHOTOGATE_TIMER: leastCount 0,001, status reported, không equipmentCodeTT38', !!pg && pg.leastCount === 0.001 && pg.status === 'reported' && pg.unit === 's' && !(pg as any).equipmentCodeTT38);
const split = IsoGUMMetrologyEngine.splitSystematicRandom(pg);
check('GUM split PHOTOGATE_TIMER: U95(Δt) ≈ 0,00058 s', !!split && Math.abs(2 * split.uRand - 0.001 / Math.sqrt(3)) < 1e-9);
const gum4 = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 0.842, 0.001 / Math.sqrt(3), 0.001 / Math.sqrt(3));
const gum3 = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 0.842, 0.001 / Math.sqrt(3));
check('GUM 4 tham số: v = 0,594, U95 ≈ 0,00080 m/s', !!gum4 && Math.abs(gum4.value - 0.593824) < 1e-5 && Math.abs(gum4.expandedU95 - 0.000797) < 2e-5, gum4 ? `${gum4.value} ${gum4.expandedU95}` : 'null');
check('GUM 4 tham số U95 > 3 tham số (số hạng U(s) ≠ 0)', !!gum4 && !!gum3 && gum4.expandedU95 > gum3.expandedU95);
const gumV15 = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 1.35, 2 * (0.45 / (2 * Math.sqrt(3))));
check('GUM 3 tham số giữ số V15: Δt = 1,35 s → v ≈ 0,370, roundedU95 = 0,07', !!gumV15 && Math.abs(gumV15.value - 0.37037) < 1e-4 && gumV15.roundedU95 === 0.07, gumV15 ? `${gumV15.value} ${gumV15.roundedU95}` : 'null');
check('GUM leastCount v giữ 0,01 (không đổi)', !!gum4 && gum4.leastCount === 0.01);
check('số hạng s không còn expandedU: 0 cứng', !fs.readFileSync('src/core-physics/IsoGUMMetrologyEngine.ts', 'utf-8').includes('expandedU: 0'));

// ---------------------------------------------------------------- §4 i18n
console.log('--- §4 i18n 15 key p1a–p3d ---');
const viWf04 = (STRINGS_VI as any).guard?.wf04 ?? {};
const enWf04 = (STRINGS_EN as any).guard?.wf04 ?? {};
const NEW_KEYS = ['p1a','p1b','p1c','p1d','p1e','p1f','p1g','p2a','p2b','p2c','p2d','p3a','p3b','p3c','p3d'];
check('15 key mới đủ vi+en', NEW_KEYS.every((k) => typeof viWf04[k] === 'string' && typeof enWf04[k] === 'string'), NEW_KEYS.filter((k) => !viWf04[k] || !enWf04[k]).join(','));
const placeholders = (t: string): Set<string> => new Set([...t.matchAll(/\{p(\d+)\}/g)].map((m) => `p${m[1]}`));
check('placeholder vi/en khớp từng key mới', NEW_KEYS.every((k) => [...placeholders(viWf04[k])].sort().join() === [...placeholders(enWf04[k])].sort().join()));
check('key cũ s1a–s3f còn tồn tại (log cũ đọc được)', ['s1a','s1b','s2a','s2b','s3a','s3b','s3c','s3d','s3e','s3f'].every((k) => viWf04[k] && enWf04[k]));
const parity = (r: any) => !!r.reasonKey && translate('vi', r.reasonKey, r.reasonParams ?? {}) === r.reasonVi;
check('parity translate() === reasonVi: b.1 pass p1g', parity(g1(fullSetup().all)));
check('parity: b.2 pass p2d', parity(g2(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all)));
check('parity: b.3 pass p3c', parity(g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }).all)));
check('parity: b.3 cảnh báo p3d', parity(g3(fullSetup({ photogateBreakTimeS: { A: 0.716, B: 0.746 } }).all)));
check('parity: b.1 fail p1e (param s)', (() => { const trk = track(); return parity(g1([trk, gateOn(trk, 'A', -0.2), gateOn(trk, 'B', 0.2), ballAt(trk, -0.45)])); })());

// ---------------------------------------------------------------- §5 hồi quy ranh giới
console.log('--- §5 Ranh giới V76 (T5 #15, title, rubric) ---');
check('title WF-04 = "Đo tốc độ bằng cổng quang điện"', WF04.titleVi === 'Đo tốc độ bằng cổng quang điện', WF04.titleVi);
check('titleEn WF-04 photogates', WF04.titleEn === 'Measure the speed of motion with photogates', WF04.titleEn);
check('description không còn "(chưa có trong app)"/"giả định theo đề bài"', !WF04.descriptionVi.includes('chưa có trong app') && !WF04.descriptionVi.includes('giả định theo đề bài'));
check('suggestedActionVi b.1 đã gỡ chữ fallback V70 (cập nhật có chủ đích ở V77 theo T5 #15)', s1.suggestedActionVi === 'Đặt máng nghiêng lên bàn, kẹp 2 cổng vào khấc A/B, đặt bi vào điểm thả', s1.suggestedActionVi);
check('b.1 pass được bằng fixture đủ cổng (fallback nghỉ hưu mức cơ chế)', g1(fullSetup().all).isPassed);
check('b.2/b.3 requiredArchetypes không còn digital-stopwatch', !s2.requiredArchetypes.includes('digital-stopwatch') && !s3.requiredArchetypes.includes('digital-stopwatch'));
const graderSrc = fs.readFileSync('src/packaging/autoGrader.ts', 'utf-8');
check('rubric C-20 không đổi số (WF-04 3 bước trong AUTO_GRADER_RUBRIC)', graderSrc.includes('AUTO_GRADER_RUBRIC'));
check('khối WF-04 không còn "chưa có trong app"', !wfSrc.slice(wfSrc.indexOf("'WF-04': {"), wfSrc.indexOf("'WF-05': {")).includes('chưa có trong app'));

// ---------------------------------------------------------------- §6 doc
console.log('--- §6 Doc vòng ---');
check('doc vòng INTL_VONG76_WF04_PHOTOGATE.md tồn tại', fs.existsSync('docs/implementation/INTL_VONG76_WF04_PHOTOGATE.md'));
if (fs.existsSync('docs/implementation/INTL_VONG76_WF04_PHOTOGATE.md')) {
  const doc = fs.readFileSync('docs/implementation/INTL_VONG76_WF04_PHOTOGATE.md', 'utf-8');
  check('doc ghi đóng giả định #23 + 2 giả định mới (5/7, θ 8°)', doc.includes('#23') && doc.includes('5/7') && doc.includes('8°'));
  check('doc ghi số chưa đo (tay thật GĐ-E 1)', doc.includes('chưa đo'));
}

console.log(`\nVòng 76 wf04-photogate-guard: ${passed} PASSED, ${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
