/**
 * Vòng 9 (1) — Kiểm định clamp bàn theo MÉP bbox (benchMath.ts).
 * Không cần trình duyệt. Chạy: npx tsx scripts/verify-vong9-bench-clamp.ts
 *
 * Số liệu thật từ catalog (src/data/mockCatalog.ts):
 * - BAL-0001 cân điện tử: bbox 0,20 (X) × 0,24 (Z) m
 * - LEV-0001 đòn bẩy:   bbox 0,400 (X) × 0,120 (Z) m
 * - OPT-0001 vật quang:  bbox 0,045 (X) × 0,080 (Z) m
 * Bàn render thật: 2,4 × 0,975 m (nửa bàn X ±1,20, Z ±0,4875);
 * giới hạn tâm vật điểm: X ±1,15, Z ±0,435 (giữ đúng giới hạn cũ).
 */
import {
  BENCH_DEPTH_M,
  BENCH_HALF_DEPTH_M,
  BENCH_HALF_WIDTH_M,
  BENCH_LIMIT_X_M,
  BENCH_LIMIT_Z_M,
  BENCH_WIDTH_M,
  clampToBench,
  rotatedHalfExtentM,
} from '../src/three-runtime/benchMath';
import { DEFAULT_LAB_ROOM_CONFIG } from '../src/three-runtime/LabEnvironmentEngine';

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}`);
}
function checkClose(name: string, actual: number, expected: number, tol = 1e-3) {
  const ok = Math.abs(actual - expected) <= tol;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected} ± ${tol}`);
}

console.log('--- Một nguồn sự thật: benchMath đồng bộ DEFAULT_LAB_ROOM_CONFIG.bench ---');
check('bàn rộng 2,4 m', BENCH_WIDTH_M, DEFAULT_LAB_ROOM_CONFIG.bench.widthM);
check('bàn sâu 0,975 m', BENCH_DEPTH_M, DEFAULT_LAB_ROOM_CONFIG.bench.depthM);
check('nửa rộng 1,20 m', BENCH_HALF_WIDTH_M, 1.2);
check('nửa sâu 0,4875 m', BENCH_HALF_DEPTH_M, 0.4875);
check('mặt bàn y = 0,82', DEFAULT_LAB_ROOM_CONFIG.bench.topY, 0.82);

console.log('--- Vật điểm (không bbox) giữ đúng giới hạn cũ ---');
check('tâm X phải tối đa 1,15', clampToBench({ positionM: [5, 0, 0] })[0], 1.15);
check('tâm X trái tối thiểu -1,15', clampToBench({ positionM: [-5, 0, 0] })[0], -1.15);
check('tâm Z trước tối đa 0,435', clampToBench({ positionM: [0, 0, 5] })[1], 0.435);
check('tâm Z sau tối thiểu -0,435', clampToBench({ positionM: [0, 0, -5] })[1], -0.435);
check('điểm trong bàn giữ nguyên X', clampToBench({ positionM: [0.5, 0, 0.2] })[0], 0.5);
check('điểm trong bàn giữ nguyên Z', clampToBench({ positionM: [0.5, 0, 0.2] })[1], 0.2);
check('dạng [x, z] 2 phần tử cũng kẹp được', clampToBench({ positionM: [9, 9] })[1], 0.435);

console.log('--- rotatedHalfExtentM: xoay 90° đổi chiều rộng/sâu ---');
const h0 = rotatedHalfExtentM({ width: 0.4, depth: 0.12 }, 0);
checkClose('LEV 0° halfX', h0.halfX, 0.2);
checkClose('LEV 0° halfZ', h0.halfZ, 0.06);
const h90 = rotatedHalfExtentM({ width: 0.4, depth: 0.12 }, Math.PI / 2);
checkClose('LEV 90° halfX (= nửa sâu cũ)', h90.halfX, 0.06);
checkClose('LEV 90° halfZ (= nửa rộng cũ)', h90.halfZ, 0.2);
const h45 = rotatedHalfExtentM({ width: 0.4, depth: 0.12 }, Math.PI / 4);
checkClose('LEV 45° halfX', h45.halfX, (0.4 * Math.SQRT1_2 + 0.12 * Math.SQRT1_2) / 2);
checkClose('LEV 45° halfZ', h45.halfZ, (0.4 * Math.SQRT1_2 + 0.12 * Math.SQRT1_2) / 2);

console.log('--- BAL-0001 (0,20 × 0,24): mép bbox không vượt mép bàn ---');
// Tâm tối đa X = 1,15 − 0,10 = 1,05 → mép phải 1,05 + 0,10 = 1,15 (cách mép bàn 5 cm).
check('BAL tâm X phải tối đa 1,05', clampToBench({ positionM: [5, 0, 0], bboxM: { width: 0.2, depth: 0.24 } })[0], 1.05);
checkClose('BAL mép phải ≤ 1,15', clampToBench({ positionM: [5, 0, 0], bboxM: { width: 0.2, depth: 0.24 } })[0] + 0.1, 1.15, 0.001);
// Tâm tối đa Z = 0,435 − 0,12 = 0,315 → mép trước 0,315 + 0,12 = 0,435.
check('BAL tâm Z trước tối đa 0,315', clampToBench({ positionM: [0, 0, 5], bboxM: { width: 0.2, depth: 0.24 } })[1], 0.315);
check('BAL mép trước ≤ 0,435', clampToBench({ positionM: [0, 0, 5], bboxM: { width: 0.2, depth: 0.24 } })[1] + 0.12, 0.435);
check('BAL ở góc bàn (cả 2 hướng)', clampToBench({ positionM: [5, 0, 5], bboxM: { width: 0.2, depth: 0.24 } }).join(','), '1.05,0.315');

console.log('--- LEV-0001 (0,40 × 0,12): lỗi cũ thò 15 cm theo X ---');
// Cũ: tâm X tới 1,15 → mép phải 1,15 + 0,20 = 1,35 (vượt mép bàn 1,20 tới 15 cm).
// Mới: tâm X tối đa 1,15 − 0,20 = 0,95 → mép phải 0,95 + 0,20 = 1,15.
check('LEV 0° tâm X phải tối đa 0,95', clampToBench({ positionM: [5, 0, 0], bboxM: { width: 0.4, depth: 0.12 } })[0], 0.95);
check('LEV 0° mép phải ≤ 1,15', clampToBench({ positionM: [5, 0, 0], bboxM: { width: 0.4, depth: 0.12 } })[0] + 0.2, 1.15);
check('LEV 0° tâm Z tối đa 0,375', clampToBench({ positionM: [0, 0, 5], bboxM: { width: 0.4, depth: 0.12 } })[1], 0.375);
// Xoay 90°: rộng/sâu đổi chỗ — tâm X tối đa 1,15 − 0,06 = 1,09; Z tối đa 0,435 − 0,20 = 0,235.
check('LEV 90° tâm X tối đa 1,09', clampToBench({ positionM: [5, 0, 0], bboxM: { width: 0.4, depth: 0.12 }, rotationRadY: Math.PI / 2 })[0], 1.09);
check('LEV 90° tâm Z tối đa 0,235', clampToBench({ positionM: [0, 0, 5], bboxM: { width: 0.4, depth: 0.12 }, rotationRadY: Math.PI / 2 })[1], 0.235);

console.log('--- OPT-0001 (0,045 × 0,08): vật nhỏ ---');
// 1,15 − 0,0225 = 1,1275 → làm tròn 3 chữ số = 1,127 (float); mép 1,1495 ≤ 1,15.
check('OPT tâm X tối đa 1,127', clampToBench({ positionM: [5, 0, 0], bboxM: { width: 0.045, depth: 0.08 } })[0], 1.127);
checkClose('OPT mép phải ≤ 1,15', clampToBench({ positionM: [5, 0, 0], bboxM: { width: 0.045, depth: 0.08 } })[0] + 0.0225, 1.15, 0.001);
check('OPT tâm Z tối đa 0,395', clampToBench({ positionM: [0, 0, 5], bboxM: { width: 0.045, depth: 0.08 } })[1], 0.395);

console.log('--- 4 hướng mép bàn: mép bbox ≤ mép bàn trừ margin (sai số ≤ 1 mm) ---');
for (const [label, pos, bbox] of [
  ['phải', [5, 0, 0], { width: 0.4, depth: 0.12 }],
  ['trái', [-5, 0, 0], { width: 0.4, depth: 0.12 }],
  ['trước', [0, 0, 5], { width: 0.4, depth: 0.12 }],
  ['sau', [0, 0, -5], { width: 0.4, depth: 0.12 }],
] as const) {
  const [cx, cz] = clampToBench({ positionM: pos, bboxM: bbox });
  const half = rotatedHalfExtentM(bbox, 0);
  const edgeX = Math.max(Math.abs(cx - half.halfX), Math.abs(cx + half.halfX));
  const edgeZ = Math.max(Math.abs(cz - half.halfZ), Math.abs(cz + half.halfZ));
  // Mép bbox xa nhất không vượt 1,15 (X) / 0,435 (Z) — tức cách mép bàn thật
  // (1,20 / 0,4875) đúng 5 cm; dung sai làm tròn 1 mm.
  check(`mép LEV hướng ${label}: |mép X| ≤ 1,15 (got ${edgeX})`, edgeX <= 1.15 + 0.001, true);
  check(`mép LEV hướng ${label}: |mép Z| ≤ 0,435 (got ${edgeZ})`, edgeZ <= 0.435 + 0.001, true);
}

console.log('--- Biên: vật to hơn bàn, NaN, margin thêm ---');
check('vật rộng 3 m → tâm X về 0 (không NaN)', clampToBench({ positionM: [0.5, 0, 0], bboxM: { width: 3, depth: 0.1 } })[0], 0);
check('vật sâu 2 m → tâm Z về 0 (không NaN)', clampToBench({ positionM: [0, 0, 0.2], bboxM: { width: 0.1, depth: 2 } })[1], 0);
check('NaN → 0, không NaN', clampToBench({ positionM: [NaN, 0, NaN] }).join(','), '0,0');
check('margin thêm 0,1 → X tối đa 1,05 (điểm)', clampToBench({ positionM: [5, 0, 0], marginM: 0.1 })[0], 1.05);
check('halfExtentM trực tiếp (xoay sẵn)', clampToBench({ positionM: [5, 0, 0], halfExtentM: { halfX: 0.06, halfZ: 0.2 } })[0], 1.09);

console.log('\n================================================================');
console.log(`🏁 VÒNG 9 BENCH-CLAMP TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================');
if (failed > 0) process.exit(1);
