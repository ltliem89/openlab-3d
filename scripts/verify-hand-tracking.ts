/**
 * Vòng 2 (HAND-01) — Kiểm định toán thuần của nhận diện bàn tay.
 * Không cần camera thật. Chạy: npx tsx scripts/verify-hand-tracking.ts
 */
import {
  BENCH_LIMIT_X_M,
  BENCH_LIMIT_Z_M,
  computePinchRatio,
  getLiveGravityMps2,
  HandIntentMachine,
  landmarkToBench,
  OneEuroFilter,
  PinchStateMachine,
  stepDrop,
} from '../src/hand-tracking/handMath';
import type { Landmark } from '../src/hand-tracking/handMath';

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}`);
}
function checkClose(name: string, actual: number, expected: number, tol = 1e-6) {
  const ok = Math.abs(actual - expected) <= tol;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected} ± ${tol}`);
}
function lm(x: number, y: number, z = 0): Landmark {
  return { x, y, z };
}
function hand(open: boolean): Landmark[] {
  // Cổ tay 0 tại (0.5, 0.8); MCP giữa 9 tại (0.5, 0.5) → cỡ tay 0.3.
  // Mở: ngón cái 4 tại (0.35, 0.45), ngón trỏ 8 tại (0.65, 0.35) → |4-8| ≈ 0.316 → tỉ lệ ≈ 1.05.
  // Chụm: 4 và 8 cùng tại (0.5, 0.45) → tỉ lệ 0.
  const arr: Landmark[] = Array.from({ length: 21 }, () => lm(0.5, 0.5));
  arr[0] = lm(0.5, 0.8);
  arr[9] = lm(0.5, 0.5);
  arr[4] = open ? lm(0.35, 0.45) : lm(0.5, 0.45);
  arr[8] = open ? lm(0.65, 0.35) : lm(0.5, 0.45);
  return arr;
}

console.log('--- Pinch ratio ---');
checkClose('tay mở: tỉ lệ > 0.45', computePinchRatio(hand(true)), 1.054, 0.01);
check('tay chụm: tỉ lệ = 0', computePinchRatio(hand(false)), 0);
check('thiếu landmark -> NaN', Number.isNaN(computePinchRatio(null)), true);
check('thiếu landmark -> NaN (mảng ngắn)', Number.isNaN(computePinchRatio([lm(0, 0)])), true);

console.log('--- Pinch state machine (trễ 0.30 vào / 0.45 ra, giữ 220ms) ---');
const sm = new PinchStateMachine();
check('mở ban đầu', sm.current, 'open');
check('chụm 0ms chưa đủ giữ -> open', sm.update(0.1, 1000), 'open');
check('chụm 100ms chưa đủ giữ -> open', sm.update(0.1, 1100), 'open');
check('chụm 210ms chưa đủ giữ 220ms -> open', sm.update(0.1, 1210), 'open');
check('chụm 220ms đủ giữ -> pinching', sm.update(0.1, 1220), 'pinching');
check('tỉ lệ 0.35 (vùng trễ) vẫn pinching', sm.update(0.35, 1300), 'pinching');
check('tỉ lệ 0.5 > 0.45 -> open', sm.update(0.5, 1400), 'open');
check('cầm lại ngay trong nguội 150ms -> open', sm.update(0.1, 1500), 'open');
check('sau nguội + giữ đủ 220ms -> pinching', sm.update(0.1, 1770), 'pinching');

console.log('--- One Euro filter: làm mượt nhiễu ---');
const f = new OneEuroFilter();
const noisy = [0.5, 0.52, 0.48, 0.51, 0.49, 0.5, 0.5, 0.5];
let last = 0;
noisy.forEach((v, i) => {
  last = f.filter(v, 1000 + i * 33);
});
check('nhiễu ±0.02 quanh 0.5 -> ra gần 0.5', Math.abs(last - 0.5) < 0.01, true);

console.log('--- landmark -> bench mapping ---');
const center = landmarkToBench(lm(0.5, 0.5), 0.2);
checkClose('giữa ảnh -> x=0', center.x, 0);
checkClose('giữa ảnh -> z=0', center.z, 0);
const left = landmarkToBench(lm(0.0, 0.5), 0.2);
check('trái ảnh (đã lật selfie) -> x dương tối đa', left.x > 0, true);
check('x clamp trong bàn', Math.abs(left.x) <= BENCH_LIMIT_X_M, true);
const top = landmarkToBench(lm(0.5, 0.0), 0.2);
check('trên ảnh -> z âm (xa)', top.z < 0, true);
check('z clamp trong bàn', Math.abs(top.z) <= BENCH_LIMIT_Z_M, true);
check('tay xa (cỡ 0.12) -> cao 0', landmarkToBench(lm(0.5, 0.5), 0.12).heightM, 0);
check('tay gần (cỡ 0.3) -> cao > 0', landmarkToBench(lm(0.5, 0.5), 0.3).heightM > 0, true);
check('cao clamp ≤ 0.35', landmarkToBench(lm(0.5, 0.5), 1.0).heightM <= 0.35, true);

console.log('--- Rơi khi buông (g live từ kho môi trường, Vòng 5) ---');
checkClose('g mặc định = 9.80665', getLiveGravityMps2(), 9.80665);
let drop = stepDrop(0.35, 0, 0.016);
check('rơi 1 frame: y giảm, chưa chạm', drop.landed, false);
check('rơi 1 frame: vy âm', drop.vy < 0, true);
let y = 0.35;
let vy = 0;
let steps = 0;
while (steps < 100) {
  const r = stepDrop(y, vy, 0.016);
  y = r.y;
  vy = r.vy;
  steps++;
  if (r.landed) break;
}
check('rơi từ 0.35m chạm bàn trong < 100 frame', y, 0);
check('chạm bàn: vy = 0', vy, 0);
check('thời gian rơi ≈ sqrt(2*0.35/9.81) ≈ 0.267s (~17 frame)', steps >= 15 && steps <= 19, true);

console.log('--- Tap vs cầm (HandIntentMachine — API tap hiện tại) ---');
// Tap hiện tại KHÔNG còn là hàm thuần isTap(durationMs, movePx) — isTap đã
// bị xóa (0 caller trong code sản phẩm, hội đồng Phiên 18 §ĐC-2 ghi nhận),
// đơn vị cũ là px màn hình, không phải mm bàn. Cơ chế tap hiện tại là
// HandIntentMachine (handMath.ts): chụm giữ trong [HAND_TAP_MIN_MS=80,
// HAND_PINCH_HOLD_MS=220) ms rồi buông khi chưa vào dragging thì phát
// 'tap'; chụm < 80 ms thì không phát gì (sàn tap); chụm đủ 220 ms
// (21/12/2026 nới cửa sổ theo đo người dùng ảo: cửa sổ cũ 100–150 ms
// chỉ đạt 50,5% tap đúng ý, cửa sổ mới 82,5% — virtual-hand-user)
// thì phát 'grab' rồi buông luôn là 'release', không bao giờ là 'tap' (G9).
// LƯU Ý — nhánh "dịch 20px -> không phải tap" của isTap cũ KHÔNG còn
// tương đương trong API hiện tại: máy ý định chỉ xét cửa sổ thời gian, không
// có cổng dịch chuyển cho 'tap' (HandCameraPanel đưa point vào máy mà không
// chặn theo độ dịch). Không hồi sinh isTap để giữ check đó, vì như vậy script
// sẽ kiểm một hành vi mà code thật không thực hiện. Nếu cần cổng dịch chuyển
// cho tap thì đó là quyết thiết kế (code mới), không phải việc của script này.
function driveTap(frames: { t: number; ratio: number }[]): string[] {
  const m = new HandIntentMachine();
  const emits: string[] = [];
  for (const f of frames) {
    const out = m.update({
      hasHand: true,
      pose: f.ratio < 0.3 ? 'pinch' : 'open',
      pinchRatio: f.ratio,
      grabPinch: f.ratio < 0.3,
      point: { x: 0, z: 0, heightM: 0 },
      nowMs: f.t,
    });
    emits.push(...out.emits.map((e) => e.type));
  }
  return emits;
}
check('chụm 100ms rồi buông -> tap', driveTap([{ t: 1000, ratio: 0.1 }, { t: 1100, ratio: 0.5 }]).join(','), 'tap');
check('chụm 50ms rồi buông -> không phát gì (sàn tap)', driveTap([{ t: 1000, ratio: 0.1 }, { t: 1050, ratio: 0.5 }]).join(','), '');
check('chụm 219ms rồi buông -> tap', driveTap([{ t: 1000, ratio: 0.1 }, { t: 1219, ratio: 0.5 }]).join(','), 'tap');
check('chụm 220ms -> grab, buông -> release (không tap)', driveTap([{ t: 1000, ratio: 0.1 }, { t: 1220, ratio: 0.1 }, { t: 1320, ratio: 0.5 }, { t: 1420, ratio: 0.5 }]).join(','), 'grab,release');
check('chụm 300ms -> grab + release (không tap)', driveTap([{ t: 1000, ratio: 0.1 }, { t: 1220, ratio: 0.1 }, { t: 1300, ratio: 0.5 }, { t: 1400, ratio: 0.5 }]).join(','), 'grab,release');

console.log(`\n================================================================`);
console.log(`🏁 HAND-TRACKING TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
