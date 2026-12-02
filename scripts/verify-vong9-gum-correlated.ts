/**
 * Vòng 9 (4) — Kiểm định GUM có tương quan (IsoGUMMetrologyEngine).
 * Không cần trình duyệt. Chạy: npx tsx scripts/verify-vong9-gum-correlated.ts
 *
 * Số liệu thật từ TT38 (IsoGUMMetrologyEngine.TT38_METROLOGY_CATALOG):
 * - Cân BAL: ĐCNN 0,01 g, sai số dụng cụ 0,02 g → u_sys ≈ 0,0115, u_rand ≈ 0,0029.
 * - Ống đong CYL: ĐCNN 1 ml, sai số 0,5 ml → u_sys = u_rand ≈ 0,289 ml.
 * - Lực kế DYN: ĐCNN 0,1 N, sai số 0,1 N → u_sys ≈ 0,058, u_rand ≈ 0,029 N.
 * Chuẩn làm tròn Vòng 9: số đo trực tiếp làm tròn LÊN, giá trị lan truyền
 * làm tròn tới GẦN NHẤT theo ĐCNN (quantizeToLeastCount).
 */
import {
  IsoGUMMetrologyEngine,
  TT38_METROLOGY_CATALOG,
} from '../src/core-physics/IsoGUMMetrologyEngine';

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}`);
}
function checkClose(name: string, actual: number, expected: number, tol = 1e-9) {
  const ok = Math.abs(actual - expected) <= tol;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected} ± ${tol}`);
}

console.log('--- splitSystematicRandom: tách hệ thống / ngẫu nhiên ---');
const balSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
  TT38_METROLOGY_CATALOG.DIGITAL_BALANCE_200G,
);
checkClose('BAL u_sys = 0,02/√3', balSplit?.uSys ?? NaN, 0.02 / Math.sqrt(3));
checkClose('BAL u_rand = 0,01/(2√3)', balSplit?.uRand ?? NaN, 0.01 / (2 * Math.sqrt(3)));
checkClose('BAL u_combined', balSplit?.uCombined ?? NaN, Math.sqrt((0.02 / Math.sqrt(3)) ** 2 + (0.01 / (2 * Math.sqrt(3))) ** 2));
const cylSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
  TT38_METROLOGY_CATALOG.GRADUATED_CYLINDER_100ML,
);
checkClose('CYL u_sys = 0,5/√3', cylSplit?.uSys ?? NaN, 0.5 / Math.sqrt(3));
checkClose('CYL u_rand = 1/(2√3)', cylSplit?.uRand ?? NaN, 1 / (2 * Math.sqrt(3)));
const dynSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
  TT38_METROLOGY_CATALOG.SPRING_DYNAMOMETER_5N,
);
checkClose('DYN u_sys = 0,1/√3', dynSplit?.uSys ?? NaN, 0.1 / Math.sqrt(3));
checkClose('DYN u_rand = 0,1/(2√3)', dynSplit?.uRand ?? NaN, 0.1 / (2 * Math.sqrt(3)));
check('entry thiếu → null', IsoGUMMetrologyEngine.splitSystematicRandom(null), null);
check('entry thiếu trường → null', IsoGUMMetrologyEngine.splitSystematicRandom({ leastCount: NaN, instrumentalError: 0.1, unit: 'N' }), null);

console.log('--- propagateDifferenceUncertainty: hiệu 2 lần đọc cùng dụng cụ ---');
// U95 = 2√2·u_rand. CYL: 2√2 × 0,288675 = 0,8165 ml. DYN: 2√2 × 0,028868 = 0,0816 N.
const cylDiff = IsoGUMMetrologyEngine.propagateDifferenceUncertainty(cylSplit?.uSys, cylSplit?.uRand);
checkClose('U(V₂−V₁) CYL = 0,8165 ml', cylDiff?.expandedU95 ?? NaN, 2 * Math.SQRT2 * (1 / (2 * Math.sqrt(3))), 1e-9);
const dynDiff = IsoGUMMetrologyEngine.propagateDifferenceUncertainty(dynSplit?.uSys, dynSplit?.uRand);
checkClose('U(P₁−P₂) DYN = 0,0816 N', dynDiff?.expandedU95 ?? NaN, 2 * Math.SQRT2 * (0.1 / (2 * Math.sqrt(3))), 1e-9);
check('thiếu uSys → null', IsoGUMMetrologyEngine.propagateDifferenceUncertainty(null, 0.1), null);
check('thiếu uRand → null', IsoGUMMetrologyEngine.propagateDifferenceUncertainty(0.1, undefined), null);
check('u_rand = 0 → U = 0 (chỉ còn hệ thống, triệt tiêu hết)', IsoGUMMetrologyEngine.propagateDifferenceUncertainty(0.05, 0)?.expandedU95, 0);

console.log('--- r = 0 tái tạo đúng 3 số Vòng 7 ---');
const rho0 = IsoGUMMetrologyEngine.propagateUncertainty([
  { partialDerivative: 1 / 24.5, expandedU: 0.03 },
  { partialDerivative: -66.25 / (24.5 * 24.5), expandedU: Math.SQRT2 * 1.0 },
]);
checkClose('ρ r=0: U thô 0,1556', rho0.expandedU95, 0.1556, 0.001);
const r0 = IsoGUMMetrologyEngine.propagateUncertainty([
  { partialDerivative: 1 / 0.6, expandedU: 0.03 },
  { partialDerivative: -6 / (0.6 * 0.6), expandedU: 0.03 },
]);
checkClose('R r=0: U thô 0,5025', r0.expandedU95, 0.5025, 0.001);
const c0 = IsoGUMMetrologyEngine.propagateUncertainty([
  { partialDerivative: (100 * 95) / (100 * 100), expandedU: 0.03 },
  { partialDerivative: (-100 * 5) / (100 * 100), expandedU: 0.03 },
]);
checkClose('C% r=0: U thô 0,0285', c0.expandedU95, 0.0285, 0.001);

console.log('--- propagateUncertainty có tương quan: sanity r = +1 / −1, clamp ---');
const full = IsoGUMMetrologyEngine.propagateUncertainty(
  [
    { partialDerivative: 1, expandedU: 0.1 },
    { partialDerivative: 1, expandedU: 0.1 },
  ],
  [{ i: 0, j: 1, r: 1 }],
);
checkClose('r=+1: U = 0,20 (cộng thẳng)', full.expandedU95, 0.2);
const anti = IsoGUMMetrologyEngine.propagateUncertainty(
  [
    { partialDerivative: 1, expandedU: 0.1 },
    { partialDerivative: 1, expandedU: 0.1 },
  ],
  [{ i: 0, j: 1, r: -1 }],
);
checkClose('r=−1: U = 0 (triệt tiêu)', anti.expandedU95, 0);
const clamped = IsoGUMMetrologyEngine.propagateUncertainty(
  [
    { partialDerivative: 1, expandedU: 0.1 },
    { partialDerivative: 1, expandedU: 0.1 },
  ],
  [{ i: 0, j: 1, r: 5 }],
);
checkClose('r=5 bị clamp về +1 → U = 0,20, không NaN', clamped.expandedU95, 0.2);
check('U=0 → 0', IsoGUMMetrologyEngine.propagateUncertainty([]).expandedU95, 0);
check('cặp i===j bị bỏ qua (không đếm đôi)', IsoGUMMetrologyEngine.propagateUncertainty(
  [{ partialDerivative: 1, expandedU: 0.1 }],
  [{ i: 0, j: 0, r: 1 }],
).expandedU95, 0.1);

console.log('--- 3 helper Vòng 7 (giờ có tương quan) ---');
const rho = IsoGUMMetrologyEngine.propagateDensityUncertainty(66.25, 24.5);
check('ρ = 2,70', Number(rho?.value.toFixed(2)), 2.7);
check('ρ tương quan: roundedU95 = 0,09 (Vòng 7 r=0 cho 0,16)', rho?.roundedU95, 0.09);
const rRes = IsoGUMMetrologyEngine.propagateResistanceUncertainty(6.0, 0.6);
check('R = 10,00', Number(rRes?.value.toFixed(2)), 10);
check('R: roundedU95 = 0,50 (không tương quan — 2 dụng cụ khác nhau)', rRes?.roundedU95, 0.5);
const cPct = IsoGUMMetrologyEngine.propagateMassPercentUncertainty(5.0, 95.0);
check('C% = 5,00', Number(cPct?.value.toFixed(2)), 5);
check('C%: roundedU95 vẫn 0,03 (tương quan không đổi hiển thị)', cPct?.roundedU95, 0.03);

console.log('--- Helper mới F_A = P₁ − P₂ (cùng lực kế DYN) ---');
const fa = IsoGUMMetrologyEngine.propagateArchimedesUncertainty(0.65, 0.41);
check('F_A = 0,24 N', Number(fa?.value.toFixed(2)), 0.24);
check('F_A tương quan: roundedU95 = 0,08 (r=0 cho 0,18)', fa?.roundedU95, 0.08);
check('F_A đơn vị N', fa?.unit, 'N');
check('F_A thiếu P₁ → null ("± chưa rõ")', IsoGUMMetrologyEngine.propagateArchimedesUncertainty(null, 0.41), null);
check('F_A thiếu P₂ → null', IsoGUMMetrologyEngine.propagateArchimedesUncertainty(0.65, undefined), null);

console.log('--- Biên: thiếu đầu vào → null, U=0 → 0 ---');
check('ρ thiếu m → null', IsoGUMMetrologyEngine.propagateDensityUncertainty(null, 24.5), null);
check('ρ V=0 → null', IsoGUMMetrologyEngine.propagateDensityUncertainty(66.25, 0), null);
check('R I=0 → null', IsoGUMMetrologyEngine.propagateResistanceUncertainty(6, 0), null);
check('C% tổng khối lượng 0 → null', IsoGUMMetrologyEngine.propagateMassPercentUncertainty(0, 0), null);

console.log('\n================================================================');
console.log(`🏁 VÒNG 9 GUM-CORRELATED TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================');
if (failed > 0) process.exit(1);
