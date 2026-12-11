/**
 * VÒNG 15 (A) — Chuỗi đo Δt + lan truyền GUM còn lại (WF-04/WF-06/WF-07).
 * (A.0) Đồng hồ bấm giây chạy độc lập (bấm tay), không còn trong vòng đun.
 * (a.1) U(v) = s/Δt. (a.2) U(f) thấu kính. (a.3) U(i) góc tới.
 * Chạy: npx tsx scripts/verify-vong15-gum-remaining.ts
 */
import * as fs from 'fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments';
import {
  IsoGUMMetrologyEngine,
  TT38_METROLOGY_CATALOG,
} from '../src/core-physics/IsoGUMMetrologyEngine';

let passCount = 0;
let failCount = 0;
function check(cond: boolean, msg: string, extra?: string) {
  if (cond) {
    console.log(`  ✅ PASS: ${msg}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${msg}${extra ? ` — ${extra}` : ''}`);
    failCount++;
  }
}
function approx(a: number, b: number, tol: number) {
  return Math.abs(a - b) <= tol;
}

const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');
const dciSrc = fs.readFileSync('src/components/panels/DeviceControlInspector.tsx', 'utf-8');
const catalogSrc = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
const gumSrc = fs.readFileSync('src/core-physics/IsoGUMMetrologyEngine.ts', 'utf-8');

function wf04s3(instances: any[]) {
  const step = EXPERIMENT_WORKFLOWS['WF-04'].steps.find((s) => s.stepIndex === 3)!;
  return step.validationGuard(instances as any);
}
function wf04s2(instances: any[]) {
  const step = EXPERIMENT_WORKFLOWS['WF-04'].steps.find((s) => s.stepIndex === 2)!;
  return step.validationGuard(instances as any);
}
const stw = (recordedTimeS?: number) => ({
  instanceId: 'inst-stw',
  assetId: 'OL3D-EQP-STW-0001',
  transform: { positionM: [0, 0, 0] },
  visible: true,
  instanceState: { recordedTimeS, isTimerRunning: false },
});
// Vòng 34 (S1): b.3 yêu cầu viên bi thép SPH-0001 trên bàn.
const sph = () => ({
  instanceId: 'inst-sph',
  assetId: 'OL3D-EQP-SPH-0001',
  transform: { positionM: [0, 0, 0] },
  visible: true,
  instanceState: {},
});

// ---------------------------------------------------------------- (A.0)
console.log('--- (A.0) Chuỗi đo Δt: đồng hồ bấm giây chạy độc lập ---');
const simEntry = TT38_METROLOGY_CATALOG.SIM_DIGITAL_STOPWATCH;
check(!!simEntry, 'TT38 có entry SIM_DIGITAL_STOPWATCH');
check(simEntry?.leastCount === 0.45, 'SIM_DIGITAL_STOPWATCH leastCount = 0,45 s', `got ${simEntry?.leastCount}`);
check(simEntry?.instrumentalError === 0, 'SIM_DIGITAL_STOPWATCH instrumentalError = 0');
check(simEntry?.unit === 's', "SIM_DIGITAL_STOPWATCH unit = 's'");
check((simEntry as any)?.status === 'reported', "SIM_DIGITAL_STOPWATCH status = 'reported' (cần lab xác nhận)");
check(
  TT38_METROLOGY_CATALOG.DIGITAL_STOPWATCH_001S.leastCount === 0.01,
  'DIGITAL_STOPWATCH_001S giữ nguyên 0,01 s (phần cứng thật, không dùng cho Δt sim)',
);
const stwSplit = IsoGUMMetrologyEngine.splitSystematicRandom(simEntry);
check(
  stwSplit !== null && approx(stwSplit.uRand, 0.45 / (2 * Math.sqrt(3)), 0.001),
  'u_rand(sim) = 0,45/(2√3) ≈ 0,13 s',
  `got ${stwSplit?.uRand}`,
);
check(
  stwSplit !== null && approx(2 * stwSplit.uRand, 0.26, 0.005),
  'U95(Δt) = 2·u_rand ≈ 0,26 s',
  `got ${stwSplit ? 2 * stwSplit.uRand : null}`,
);
check(
  appSrc.includes('Vòng 15 (A.0): đồng hồ bấm giây chạy ĐỘC LẬP'),
  'App.tsx có effect đồng hồ riêng (marker Vòng 15 A.0)',
);
check(
  appSrc.includes('isTimerRunning === true') && appSrc.includes('recordedTimeS: (item.instanceState.recordedTimeS ?? 0) + 0.45'),
  'Effect đồng hồ mới: chỉ tick khi isTimerRunning, mỗi tick +0,45 s',
);
check(
  !appSrc.includes('isTimerRunning: mode === '),
  'Preset không còn tự bật đồng hồ (isTimerRunning: mode === ... đã xóa)',
);
check(
  appSrc.includes('recordedTimeS: 0,') && appSrc.includes('isTimerRunning: false,'),
  'Preset đặt đồng hồ: isTimerRunning false + recordedTimeS 0',
);
check(
  dciSrc.includes("proceduralArchetype === 'digital-stopwatch'") &&
    dciSrc.includes('Bắt đầu') &&
    dciSrc.includes('Dừng') &&
    dciSrc.includes('Đặt lại'),
  'DeviceControlInspector có section đồng hồ với 3 nút Bắt đầu/Dừng/Đặt lại',
);
check(
  dciSrc.includes("isTimerRunning: true") && dciSrc.includes('recordedTimeS: 0,'),
  '3 nút ghi đúng patch (Start → true, Reset → recordedTimeS 0 + false)',
);
check(
  !catalogSrc.includes('Đồng hồ bấm giây hiện số điện tử (0.01 s)'),
  'Tên catalog đồng hồ đã bỏ "(0.01 s)"',
);
check(
  catalogSrc.includes('độ phân giải sim 0,45 s'),
  'Catalog ghi rõ độ phân giải sim 0,45 s/lần bấm',
);

// Guard WF-04 s3/s2 đọc Δt từ CỔNG QUANG (V76 viết lại b.2/b.3 — thiết kế
// THIET_KE_V76_PHOTOGATE_2.md §2.2/§2.3; đồng hồ bấm tay KHÔNG còn là đường
// đo của WF-04). Fixture = lượt đo cổng quang trên máng (hợp đồng I-2):
// photogateBreakTimeS {A, B} — số mẫu Δt = 0,842 s của doc V76 §2.3.
const trk = (a: number, b: number) => ({
  instanceId: 'inst-trk',
  assetId: 'OL3D-EQP-TRK-0001',
  transform: { positionM: [0, 0, 0] },
  visible: true,
  instanceState: { photogateBreakTimeS: { A: a, B: b } },
});
const rPass = wf04s3([trk(0.716, 1.558)]);
check(rPass.isPassed, 'WF-04 s3 pass khi có lượt đo cổng quang (Δt = 0,842 s)', rPass.reasonVi);
check(rPass.reasonKey === 'guard.wf04.p3c', 'WF-04 s3 pass dùng reasonKey guard.wf04.p3c', rPass.reasonKey);
check(
  (rPass.reasonParams as any)?.p0 === '0.842' &&
    (rPass.reasonParams as any)?.p1 === '0.594' &&
    (rPass.reasonParams as any)?.p2 === '0.001' &&
    (rPass.reasonParams as any)?.p3 === '0.50',
  'WF-04 s3 params p0=0.842, p1=0.594, p2=0.001, p3=0.50 (V76 §3)',
  JSON.stringify(rPass.reasonParams),
);
check(
  rPass.reasonVi.includes('\\pm 0.001') && rPass.reasonVi.includes('s = 0.50 m đo từ khấc cổng') && rPass.reasonVi.includes('đo bằng cổng quang, không phải bấm tay'),
  'WF-04 s3 reason hiện v ± U(v) + s = 0,50 m đo từ khấc cổng + đo bằng cổng quang (V76 B4)',
  rPass.reasonVi,
);
check(!rPass.reasonVi.includes('Cảnh báo'), 'WF-04 s3 Δt = 0,842 s (≥ 0,05 s) không cảnh báo', rPass.reasonVi);
const rNoData = wf04s3([]);
check(!rNoData.isPassed && rNoData.reasonKey === 'guard.wf04.p3a', 'WF-04 s3 fail p3a khi chưa có lượt đo cổng quang (không có số đo)');
const rStwOnly = wf04s3([stw(1.35), sph()]);
check(!rStwOnly.isPassed && rStwOnly.reasonKey === 'guard.wf04.p3a', 'WF-04 s3 fail p3a khi chỉ có đồng hồ bấm tay 1,35 s — bấm tay KHÔNG còn là đường đo (V76)');
const rZero = wf04s3([trk(0.716, 0.716)]);
check(!rZero.isPassed && rZero.reasonKey === 'guard.wf04.p3b', 'WF-04 s3 fail p3b khi Δt = 0 (t_B = t_A)');
const rNoBall = wf04s3([trk(0.716, 1.558)]);
check(rNoBall.isPassed && rNoBall.reasonKey === 'guard.wf04.p3c', 'WF-04 s3 pass không cần viên bi riêng trong fixture (kiểm tra bi thuộc b.1 p1f — V76 B4)');
const rShort = wf04s3([trk(0.716, 0.746)]);
check(
  rShort.isPassed && rShort.reasonKey === 'guard.wf04.p3d' && rShort.reasonVi.includes('Cảnh báo'),
  'WF-04 s3 Δt = 0,030 s (< 0,05 s) pass p3d kèm cảnh báo (V76)',
  rShort.reasonVi,
);
const rLegacy = wf04s3([
  {
    instanceId: 'inst-tmr',
    assetId: 'OL3D-EQP-TMR-0001',
    transform: { positionM: [0, 0, 0] },
    visible: true,
    instanceState: { recordedTimeS: 1.35 },
  },
  sph(),
]);
check(!rLegacy.isPassed && rLegacy.reasonKey === 'guard.wf04.p3a', 'WF-04 s3 KHÔNG pass với timer TMR cũ (đồng hồ không còn là đường đo — V76)');
const rS2 = wf04s2([trk(0.716, 1.558)]);
check(rS2.isPassed && rS2.reasonKey === 'guard.wf04.p2d', 'WF-04 s2 pass với lượt đo cổng quang (p2d, Δt = 0,842 s)');

// ---------------------------------------------------------------- (a.1)
console.log('\n--- (a.1) U(v) = s/Δt ---');
const g1 = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 1.35, 2 * 0.45 / (2 * Math.sqrt(3)));
check(g1 !== null, 'propagateVelocityUncertainty(0,5; 1,35; 0,26) trả kết quả');
check(g1 !== null && approx(g1.value, 0.5 / 1.35, 0.0001), 'v = 0,5/1,35 ≈ 0,370 m/s', `got ${g1?.value}`);
check(g1 !== null && approx(g1.expandedU95, 0.0713, 0.002), 'U95(v) thô ≈ 0,071 m/s', `got ${g1?.expandedU95}`);
check(g1 !== null && g1.roundedU95 === 0.07, 'U95(v) làm tròn = 0,07 m/s', `got ${g1?.roundedU95}`);
check(g1 !== null && g1.unit === 'm/s' && g1.coverageFactorK === 2, "Đơn vị m/s, k = 2");
const g2 = IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 0.9, 2 * 0.45 / (2 * Math.sqrt(3)));
check(
  g2 !== null && g2.value.toFixed(2) === '0.56' && g2.roundedU95 === 0.16,
  'Δt = 0,90 s → v = 0,56 ± 0,16 m/s',
  g2 ? `v=${g2.value.toFixed(2)} U=${g2.roundedU95}` : 'null',
);
const r10 = wf04s3([trk(0.5, 1.5)]);
check(
  r10.isPassed &&
    (r10.reasonParams as any)?.p1 === '0.500' &&
    (r10.reasonParams as any)?.p2 === '0.001',
  'Guard WF-04 s3 với Δt = 1,000 s (cổng quang): p1=0.500, p2=0.001',
  JSON.stringify(r10.reasonParams),
);
check(
  r10.reasonKey === 'guard.wf04.p3c' && !r10.reasonVi.includes('Cảnh báo'),
  'WF-04 s3 Δt = 1,000 s pass p3c, không cảnh báo (V76)',
  r10.reasonVi,
);
const rS2NoData = wf04s2([stw(0)]);
check(
  !rS2NoData.isPassed && rS2NoData.reasonKey === 'guard.wf04.p2a',
  'WF-04 s2 fail p2a khi chỉ có đồng hồ (chưa có lượt đo cổng quang)',
  rS2NoData.reasonVi,
);
check(IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 0, 0.26) === null, 'Δt = 0 → null (không chia cho 0)');
check(IsoGUMMetrologyEngine.propagateVelocityUncertainty(null, 1.35, 0.26) === null, 'thiếu s → null');
check(IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, 1.35, null) === null, 'thiếu U(Δt) → null');
check(IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, NaN, 0.26) === null, 'Δt = NaN → null');
check(
  gumSrc.includes('propagateVelocityUncertainty') &&
    gumSrc.includes('∂v/∂s = 1/Δt') &&
    gumSrc.includes('phản ứng bấm tay'),
  'Helper có ghi chú giới hạn: chưa kể thời gian phản ứng bấm tay',
);

// ---------------------------------------------------------------- (a.2)
console.log('\n--- (a.2) U(f) = d·d′/(d+d′) ---');
const railEntry = TT38_METROLOGY_CATALOG.OPTICAL_BENCH_RAIL_100CM;
check(!!railEntry, 'TT38 có entry OPTICAL_BENCH_RAIL_100CM');
check(railEntry?.leastCount === 1.0, 'OPTICAL_BENCH_RAIL_100CM leastCount = 1,0 cm', `got ${railEntry?.leastCount}`);
check(railEntry?.instrumentalError === 0, 'OPTICAL_BENCH_RAIL_100CM instrumentalError = 0');
check((railEntry as any)?.status === 'reported', "OPTICAL_BENCH_RAIL_100CM status = 'reported' (cần lab xác nhận)");
const railSplit = IsoGUMMetrologyEngine.splitSystematicRandom(railEntry);
check(
  railSplit !== null && approx(2 * railSplit.uCombined, 0.58, 0.005),
  'U95 một lần đọc trên ray ≈ 0,58 cm',
  `got ${railSplit ? 2 * railSplit.uCombined : null}`,
);
const f1 = IsoGUMMetrologyEngine.propagateLensUncertainty(20, 20);
check(f1 !== null, 'propagateLensUncertainty(20; 20) trả kết quả');
check(f1 !== null && approx(f1.value, 10, 0.0001), 'f = 20·20/40 = 10,00 cm', `got ${f1?.value}`);
check(f1 !== null && approx(f1.expandedU95, 0.2041, 0.002), 'U95(f) thô ≈ 0,204 cm', `got ${f1?.expandedU95}`);
check(f1 !== null && f1.roundedU95 === 0.2, 'U95(f) làm tròn = 0,20 cm', `got ${f1?.roundedU95}`);
check(f1 !== null && f1.unit === 'cm' && f1.coverageFactorK === 2, "Đơn vị cm, k = 2");
const f2 = IsoGUMMetrologyEngine.propagateLensUncertainty(30, 15);
check(
  f2 !== null && f2.value.toFixed(2) === '10.00' && f2.roundedU95 === 0.26,
  'd = 30, d′ = 15 cm → f = 10,00 ± 0,26 cm',
  f2 ? `f=${f2.value.toFixed(2)} U=${f2.roundedU95}` : 'null',
);
check(IsoGUMMetrologyEngine.propagateLensUncertainty(0, 0) === null, 'd = d′ = 0 (mẫu số 0) → null');
check(IsoGUMMetrologyEngine.propagateLensUncertainty(-20, 20) === null, 'd = −20, d′ = 20 (mẫu số 0) → null');
check(IsoGUMMetrologyEngine.propagateLensUncertainty(null, 20) === null, 'thiếu d → null');
check(IsoGUMMetrologyEngine.propagateLensUncertainty(20, NaN) === null, "d′ = NaN → null");

function wf06s3(instances: any[]) {
  const step = EXPERIMENT_WORKFLOWS['WF-06'].steps.find((s) => s.stepIndex === 3)!;
  return step.validationGuard(instances as any);
}
const lens = (d: number | undefined, f: number | undefined) => ({
  instanceId: 'inst-opt',
  assetId: 'OL3D-EQP-OPT-0001',
  transform: { positionM: [0, 0, 0] },
  visible: true,
  instanceState: { objectDistanceDCm: d, focalLengthCm: f },
});
const screen = (screenD: number | undefined) => ({
  instanceId: 'inst-scr',
  assetId: 'OL3D-EQP-SCR-0001',
  transform: { positionM: [0, 0, 0] },
  visible: true,
  instanceState: { screenDistanceCm: screenD },
});
const wf06Pass = wf06s3([lens(20, 10), screen(20)]);
check(wf06Pass.isPassed, 'WF-06 s3 pass khi ảnh nét (d = 20, d′ = 20, f = 10)', wf06Pass.reasonVi);
check(wf06Pass.reasonKey === 'guard.wf06.s3d', 'WF-06 s3 pass dùng reasonKey guard.wf06.s3d', wf06Pass.reasonKey);
check(
  (wf06Pass.reasonParams as any)?.p0 === '20.0' &&
    (wf06Pass.reasonParams as any)?.p1 === '10.00' &&
    (wf06Pass.reasonParams as any)?.p2 === '0.20',
  'WF-06 s3 params p0=20.0, p1=10.00, p2=0.20',
  JSON.stringify(wf06Pass.reasonParams),
);
check(
  wf06Pass.reasonVi.includes('f = 10.00') && wf06Pass.reasonVi.includes('0.20'),
  'WF-06 s3 reason hiện f ± U(f)',
  wf06Pass.reasonVi,
);
const wf06Pass2 = wf06s3([lens(30, 10), screen(15)]);
check(
  wf06Pass2.isPassed &&
    (wf06Pass2.reasonParams as any)?.p1 === '10.00' &&
    (wf06Pass2.reasonParams as any)?.p2 === '0.26',
  'WF-06 s3 với d = 30, d′ = 15: p1=10.00, p2=0.26',
  JSON.stringify(wf06Pass2.reasonParams),
);
check(!wf06s3([lens(20, 10), screen(15)]).isPassed, 'WF-06 s3 fail s3c khi ảnh mờ (màn ở 15, nét ở 20)');
check(!wf06s3([lens(20, 10)]).isPassed, 'WF-06 s3 fail s3a khi thiếu màn');
check(!wf06s3([lens(undefined, 10), screen(20)]).isPassed, 'WF-06 s3 fail s3b khi chưa đo vị trí');

// ---------------------------------------------------------------- (a.3)
console.log('\n--- (a.3) U(i) góc tới + khóa Snell ---');
const protEntry = TT38_METROLOGY_CATALOG.PROTRACTOR_360;
check(!!protEntry, 'TT38 có entry PROTRACTOR_360');
check(protEntry?.leastCount === 5, 'PROTRACTOR_360 leastCount = 5°', `got ${protEntry?.leastCount}`);
check(protEntry?.instrumentalError === 0, 'PROTRACTOR_360 instrumentalError = 0');
check((protEntry as any)?.status === 'reported', "PROTRACTOR_360 status = 'reported' (cần lab xác nhận)");
const protSplit = IsoGUMMetrologyEngine.splitSystematicRandom(protEntry);
check(
  protSplit !== null && approx(2 * protSplit.uCombined, 2.8868, 0.005),
  'U95(i) = 2·5/(2√3) ≈ 2,89° → hiển thị 2,9°',
  `got ${protSplit ? 2 * protSplit.uCombined : null}`,
);
// KHÓA TĨNH: CẤM propagateSnellUncertainty (r suy ra từ i với n = 1,5 giả
// định — lan truyền U(n) là sai toán học).
check(
  (IsoGUMMetrologyEngine as any).propagateSnellUncertainty === undefined,
  'KHÓA: IsoGUMMetrologyEngine không có propagateSnellUncertainty (runtime)',
);
check(
  !gumSrc.includes('static propagateSnellUncertainty'),
  'KHÓA: không có định nghĩa static propagateSnellUncertainty trong engine',
);
check(
  !gumSrc.includes('propagateSnellUncertainty('),
  'KHÓA: không có lời gọi propagateSnellUncertainty trong engine',
);

function wf07s2(instances: any[]) {
  const step = EXPERIMENT_WORKFLOWS['WF-07'].steps.find((s) => s.stepIndex === 2)!;
  return step.validationGuard(instances as any);
}
function wf07s3(instances: any[]) {
  const step = EXPERIMENT_WORKFLOWS['WF-07'].steps.find((s) => s.stepIndex === 3)!;
  return step.validationGuard(instances as any);
}
const laser = () => ({
  instanceId: 'inst-lsr',
  assetId: 'OL3D-EQP-LSR-0001',
  transform: { positionM: [0, 0, 0] },
  visible: true,
  instanceState: { isPoweredOn: true },
});
const slab = (i: number | undefined, r?: number) => ({
  instanceId: 'inst-slb',
  assetId: 'OL3D-EQP-SLB-0001',
  transform: { positionM: [0, 0, 0] },
  visible: true,
  // Vòng 16 §2 (c.2): r là số đọc độc lập — fixture pass phải nhập r.
  instanceState: { incidentAngleDeg: i, readRefractedAngleDeg: r },
});
const wf07s2Pass = wf07s2([laser(), slab(45)]);
check(wf07s2Pass.isPassed, 'WF-07 s2 pass khi laser bật, i = 45°', wf07s2Pass.reasonVi);
check(wf07s2Pass.reasonKey === 'guard.wf07.s2e', 'WF-07 s2 pass dùng reasonKey guard.wf07.s2e', wf07s2Pass.reasonKey);
check(
  (wf07s2Pass.reasonParams as any)?.p0 === '45' &&
    (wf07s2Pass.reasonParams as any)?.p1 === 2.9,
  'WF-07 s2e params p0="45", p1=2.9 (số — translate() format theo locale)',
  JSON.stringify(wf07s2Pass.reasonParams),
);
check(
  wf07s2Pass.reasonVi.includes('i = 45° ± 2,9°'),
  'WF-07 s2e reason hiện "i = 45° ± 2,9° (đọc trên đĩa chia độ)"',
  wf07s2Pass.reasonVi,
);
check(
  !wf07s2([laser(), slab(48)]).isPassed && wf07s2([laser(), slab(48)]).reasonKey === 'guard.wf07.s2d',
  'WF-07 s2 vẫn fail s2d khi i = 48° (dung sai ±2° KHÔNG đổi)',
);
// Vòng 16 §2 (c.2): s3 pass khi laser bật, i = 45° VÀ đã nhập r đọc
// được trên đĩa (28,1°). Param mới: p0 = r đọc, p1 = n, p2 = U(n), p3 = i.
const wf07s3Pass = wf07s3([laser(), slab(45, 28.1)]);
check(wf07s3Pass.isPassed, 'WF-07 s3 pass khi laser bật, i = 45°, r đọc 28,1°', wf07s3Pass.reasonVi);
check(wf07s3Pass.reasonKey === 'guard.wf07.s3d', 'WF-07 s3 pass dùng reasonKey guard.wf07.s3d', wf07s3Pass.reasonKey);
check(
  Math.abs(((wf07s3Pass.reasonParams as any)?.p0 as number) - 28.1) < 1e-9 &&
    Math.abs(((wf07s3Pass.reasonParams as any)?.p1 as number) - 1.5) < 0.01 &&
    Math.abs(((wf07s3Pass.reasonParams as any)?.p2 as number) - 0.16) < 0.01 &&
    (wf07s3Pass.reasonParams as any)?.p3 === 45,
  'WF-07 s3d params p0=28.1 (r đọc), p1≈1.50 (n), p2≈0.16 (U(n)), p3=45 (i)',
  JSON.stringify(wf07s3Pass.reasonParams),
);
check(
  wf07s3Pass.reasonVi.includes('r = 28,1°') && wf07s3Pass.reasonVi.includes('n = 1,5 ± 0,16'),
  'WF-07 s3d reason hiện r đọc và n ± U(n)',
  wf07s3Pass.reasonVi,
);
check(
  !wf07s3([laser(), slab(45)]).isPassed && wf07s3([laser(), slab(45)]).reasonKey === 'guard.wf07.s3e',
  'WF-07 s3 fail s3e khi chưa nhập r đọc được trên đĩa',
);

console.log('\n================================================================');
console.log(`🏁 VÒNG 15 GUM-REMAINING: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');
if (failCount > 0) process.exit(1);
