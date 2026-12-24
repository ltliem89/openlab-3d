/**
 * GĐ1 Iron Man 14/12/2026 (làn B2 mục 3/6/7) — đặt chính xác (fine
 * P1-8) + clutch nghỉ tay/mất dấu + hiệu chuẩn cá nhân rút gọn.
 *
 * Kiểm: jitter + rớt khung + gần ngưỡng 15/45 mm/s + nhầm chéo fine
 * vs thường, clutch vs buông, mất dấu ngắn/dài, hiệu chuẩn vượt trần
 * bị kẹp, ghost/quỹ đạo rơi không đổi (rơi thẳng tại điểm hiệu dụng).
 * Harness xanh ≠ tay thật: còn cổng 20 lượt/cử chỉ oan ≤1/20, đúng ý
 * ≥16/20 (trái+phải) trước khi tuyên bố xong.
 *
 * Chạy: npx tsx scripts/verify-gd1-dat-chinh-xac-clutch-hieuchuan-20261214.ts
 */
import { readFileSync } from 'node:fs';
import {
  HandIntentMachine,
  HandReleaseFailsafe,
  isGrabPinch,
  releaseDrift,
  stepDrop,
} from '../src/hand-tracking/handMath';
import type { BenchPoint, Landmark } from '../src/hand-tracking/handMath';
import {
  clampHandPinchCalibration,
  clearHandPersonalCalibration,
  deriveHandPersonalCalibration,
  HandCalibrationCollector,
  HandPrecisionController,
  isHandCalibrationSkipped,
  loadHandPersonalCalibration,
  saveHandCalibrationSkipped,
  saveHandPersonalCalibration,
} from '../src/hand-tracking/handPrecision';
import type { HandPrecisionOutput } from '../src/hand-tracking/handPrecision';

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
const P = (x: number, z = 0.1, heightM = 0.15): BenchPoint => ({ x, z, heightM });

interface FeedOpts {
  lm9y?: number;
  pinching?: boolean;
  openHand?: boolean;
  enabled?: boolean;
}
function feed(
  c: HandPrecisionController,
  point: BenchPoint | null,
  nowMs: number,
  opts: FeedOpts = {},
): HandPrecisionOutput {
  return c.update({
    holding: true,
    enabled: opts.enabled ?? true,
    handPoint: point,
    lm9y: point ? (opts.lm9y ?? 0.5) : null,
    pinching: opts.pinching ?? true,
    openHand: opts.openHand ?? false,
    nowMs,
  });
}
/** Nuôi tay đi thẳng tốc độ v (m/s) từ x0, bước 33 ms, trong durMs. */
function feedSpeed(
  c: HandPrecisionController,
  x0: number,
  v: number,
  startMs: number,
  durMs: number,
): { out: HandPrecisionOutput; endMs: number; endX: number } {
  let out = feed(c, P(x0), startMs);
  let t = startMs;
  for (t = startMs + 33; t <= startMs + durMs; t += 33) {
    out = feed(c, P(x0 + (v * (t - startMs)) / 1000), t);
  }
  return { out, endMs: t - 33, endX: x0 + (v * (t - 33 - startMs)) / 1000 };
}

console.log('--- §1 Fine mode: vào khi chậm bền, hệ số 0,5 (24/12/2026, linh hoạt; cũ 0,35), hysteresis thoát ---');
{
  const c = new HandPrecisionController();
  // Tay yên + jitter xác định ±2 mm xen kẽ khung trong 1,5 s → vào fine.
  let out = feed(c, P(0), 0);
  for (let t = 33, i = 1; t <= 1500; t += 33, i++) {
    const jx = 0.002 * ((i * 2654435761) % 3 - 1);
    const jz = 0.002 * ((i * 40503) % 3 - 1);
    out = feed(c, P(jx, 0.1 + jz), t);
  }
  check('jitter ±2mm tay yên → vào fine', out.fineMode, `speed=${out.handSpeedMps}`);
  const anchorEff = out.effectivePoint!;
  // Tay đi chậm +20 mm trong 1 s (20 mm/s, dải hysteresis) → vật +10 mm (gain 0,5 từ 24/12/2026).
  for (let t = 1533; t <= 2500; t += 33) {
    out = feed(c, P((0.02 * (t - 1500)) / 1000), t);
  }
  check(
    'fine: tay +20mm → vật +10mm (0,5×)',
    close(out.effectivePoint!.x - anchorEff.x, 0.01, 0.002),
    `dx=${out.effectivePoint!.x - anchorEff.x}`,
  );
  // Tốc độ 30 mm/s (dải hysteresis 15–45) → vẫn fine.
  const mid = feedSpeed(c, 0.02, 0.03, 2533, 700);
  check('hysteresis: 30mm/s vẫn fine (không nhấp nháy)', mid.out.fineMode);
  // Tốc độ 80 mm/s → thoát fine, điểm hiệu dụng liên tục không nhảy.
  let prev = mid.out.effectivePoint!;
  let maxJump = 0;
  let exited = false;
  for (let t = mid.endMs + 33; t <= mid.endMs + 900; t += 33) {
    const x = mid.endX + (0.08 * (t - mid.endMs)) / 1000;
    const o = feed(c, P(x), t);
    maxJump = Math.max(maxJump, Math.abs(o.effectivePoint!.x - prev.x));
    prev = o.effectivePoint!;
    if (!o.fineMode) exited = true;
  }
  check('80mm/s → thoát fine', exited);
  check('thoát fine vật không nhảy (bước ≤ 5mm/khung)', maxJump <= 0.005, `maxJump=${maxJump}`);
}
{
  // Gần ngưỡng vào: 14 mm/s vào được, 16 mm/s không vào (nhầm chéo).
  const c14 = new HandPrecisionController();
  const r14 = feedSpeed(c14, 0, 0.014, 0, 1800);
  check('gần ngưỡng: 14mm/s bền → vào fine', r14.out.fineMode, `speed=${r14.out.handSpeedMps}`);
  const c16 = new HandPrecisionController();
  const r16 = feedSpeed(c16, 0, 0.016, 0, 1800);
  check('gần ngưỡng: 16mm/s bền → KHÔNG vào fine', !r16.out.fineMode, `speed=${r16.out.handSpeedMps}`);
  const cFast = new HandPrecisionController();
  const rFast = feedSpeed(cFast, 0, 0.2, 0, 1200);
  check('đi nhanh 200mm/s → không vào fine, vật theo tay 1:1',
    !rFast.out.fineMode && close(rFast.out.effectivePoint!.x, rFast.endX, 0.002));
}
{
  // Rớt khung: yên 500 ms, trống 400 ms, yên tiếp — không vào fine oan
  // ngay sau khoảng trống; yên bền tiếp mới vào.
  const c = new HandPrecisionController();
  let out = feed(c, P(0), 0);
  for (let t = 33; t <= 500; t += 33) out = feed(c, P(0), t);
  out = feed(c, P(0), 900);
  check('rớt khung 400ms: chưa vào fine oan', !out.fineMode);
  for (let t = 933; t <= 2100; t += 33) out = feed(c, P(0), t);
  check('sau rớt khung yên bền tiếp → vào fine', out.fineMode);
}
{
  // Chậm nhưng chưa đủ 600 ms bền → chưa vào (chống vào oan khi dừng thoáng).
  const c = new HandPrecisionController();
  const r = feedSpeed(c, 0, 0.005, 0, 700);
  check('chậm 700ms (cửa sổ chưa bền đủ) → chưa fine', !r.out.fineMode);
}

console.log('--- §2 Clutch: vào mép dưới, đóng băng, cầm tiếp không nhảy, trần 15s ---');
{
  const c = new HandPrecisionController();
  let out = feed(c, P(0.1, 0.1, 0.1), 0, { lm9y: 0.6 });
  // Hạ xuống mép dưới giữ chụm: 399 ms chưa clutch, đủ 400 ms vào.
  for (let t = 100; t <= 400; t += 100) {
    out = feed(c, P(0.1, 0.1, 0), t, { lm9y: 0.92 });
  }
  check('mép dưới giữ chụm 300ms → chưa clutch', !out.clutchActive);
  out = feed(c, P(0.1, 0.1, 0), 500, { lm9y: 0.92 });
  check('mép dưới giữ chụm đủ 400ms → clutch', out.clutchActive && out.suppressRelease && out.tightGrip);
  const frozen = out.effectivePoint!;
  // Nghỉ tay: mở tay + đưa tay lên giữa khung → vật đứng nguyên, suppress.
  out = feed(c, P(-0.2, -0.1, 0.25), 900, { lm9y: 0.5, pinching: false, openHand: true });
  check('clutch mở tay giữa khung KHÔNG buông, vật đóng băng',
    out.clutchActive && out.suppressRelease && close(out.effectivePoint!.x, frozen.x) && !out.releaseAtFrozen);
  // Chụm lại vùng giữa → cầm tiếp, khung nối vật không nhảy.
  out = feed(c, P(-0.2, -0.1, 0.25), 1200, { lm9y: 0.5, pinching: true });
  check('chụm lại vùng giữa → cầm tiếp không nhảy',
    !out.clutchActive && close(out.effectivePoint!.x, frozen.x) && close(out.effectivePoint!.heightM, frozen.heightM));
  // Sau nối lại tay đi +10 mm → vật đi +10 mm từ điểm đóng băng.
  out = feed(c, P(-0.19, -0.1, 0.25), 1233, { lm9y: 0.5 });
  check('sau clutch offset mới: tay +10mm → vật +10mm',
    close(out.effectivePoint!.x - frozen.x, 0.01, 0.001));
}
{
  // Nhầm chéo clutch vs buông/đặt: mép dưới nhưng mở tay (buông) → không
  // clutch; y=0,89 giữ chụm lâu → không clutch; chụm vùng trên → không nối.
  const c = new HandPrecisionController();
  feed(c, P(0, 0.1, 0.1), 0, { lm9y: 0.6 });
  let out = feed(c, P(0, 0.1, 0), 100, { lm9y: 0.95, pinching: false, openHand: true });
  for (let t = 200; t <= 1000; t += 100) {
    out = feed(c, P(0, 0.1, 0), t, { lm9y: 0.95, pinching: false, openHand: true });
  }
  check('mép dưới mở tay (ý buông) → KHÔNG clutch, không suppress',
    !out.clutchActive && !out.suppressRelease);
  const c2 = new HandPrecisionController();
  feed(c2, P(0, 0.1, 0.1), 0, { lm9y: 0.6 });
  for (let t = 100; t <= 1500; t += 100) {
    out = feed(c2, P(0, 0.1, 0.01), t, { lm9y: 0.89 });
  }
  check('y=0,89 (< 0,90) giữ chụm lâu → KHÔNG clutch', !out.clutchActive);
}
{
  // Trần clutch 15 s → rơi thẳng tại điểm đóng băng.
  const c = new HandPrecisionController();
  feed(c, P(0.05, 0.1, 0.1), 0, { lm9y: 0.6 });
  let out = feed(c, P(0.05, 0.1, 0), 100, { lm9y: 0.93 });
  for (let t = 200; t <= 500; t += 100) out = feed(c, P(0.05, 0.1, 0), t, { lm9y: 0.93 });
  const frozen = out.effectivePoint!;
  out = feed(c, P(0.3, 0.1, 0.2), 500 + 14999, { lm9y: 0.5, pinching: false, openHand: true });
  check('clutch 14,999s → chưa rơi', out.clutchActive && !out.releaseAtFrozen);
  out = feed(c, P(0.3, 0.1, 0.2), 500 + 15000, { lm9y: 0.5, pinching: false, openHand: true });
  check('clutch đủ trần 15s → release tại điểm đóng băng',
    out.releaseAtFrozen && out.releaseReason === 'clutch-expired' &&
      close(out.effectivePoint!.x, frozen.x) && close(out.effectivePoint!.heightM, frozen.heightM));
}
{
  // Suppress intent/failsafe trong clutch: mở tay bền không buông;
  // hết suppress (cầm tiếp rồi mở) failsafe hoạt động lại.
  const intent = new HandIntentMachine();
  const pt = P(0, 0.1, 0.1);
  intent.update({ hasHand: true, pose: 'other', pinchRatio: 0.2, grabPinch: true, point: pt, nowMs: 1000 });
  const grab = intent.update({ hasHand: true, pose: 'other', pinchRatio: 0.2, grabPinch: true, point: pt, nowMs: 1250 }); // giữ cầm 220 ms (21/12)
  check('chuẩn bị: intent grab', grab.emits.some((e) => e.type === 'grab'));
  let emits = 0;
  for (let t = 1300; t <= 3000; t += 100) {
    emits += intent.update({
      hasHand: true, pose: 'open', pinchRatio: 0.8, grabPinch: false,
      point: pt, nowMs: t, suppressRelease: true,
    }).emits.length;
  }
  check('clutch suppress: mở tay 1,7s intent không phát release/place', emits === 0);
  const fs = new HandReleaseFailsafe();
  let drop = false;
  for (let t = 0; t <= 2000; t += 50) {
    drop = fs.update({ holding: true, openHand: true, grabPose: false, nowMs: t, suppress: true }) || drop;
  }
  check('clutch suppress: failsafe không rơi', !drop);
  drop = false;
  for (let t = 2050; t <= 2400; t += 50) {
    drop = fs.update({ holding: true, openHand: true, grabPose: false, nowMs: t }) || drop;
  }
  check('hết suppress: failsafe rơi lại (mở pose 100ms)', drop);
}

console.log('--- §3 Mất dấu ngắn/dài ---');
{
  const c = new HandPrecisionController();
  feed(c, P(0.1, 0.1, 0.2), 0);
  let out = feed(c, null, 100);
  check('mất dấu khung đầu: đóng băng + suppress', out.suppressRelease && close(out.effectivePoint!.x, 0.1));
  out = feed(c, null, 350);
  check('mất dấu 250ms (<300): vẫn đóng băng, chưa rơi', !out.releaseAtFrozen && out.suppressRelease);
  // Quay lại chụm ở vị trí khác hẳn → neo offset, vật không nhảy.
  out = feed(c, P(-0.15, -0.05, 0.05), 380, { pinching: true });
  check('mất dấu ngắn quay lại chụm: vật không nhảy',
    close(out.effectivePoint!.x, 0.1) && close(out.effectivePoint!.heightM, 0.2) && !out.releaseAtFrozen);
  out = feed(c, P(-0.14, -0.05, 0.05), 413, { pinching: true });
  check('sau neo lại tay +10mm → vật +10mm', close(out.effectivePoint!.x, 0.11, 0.001));
}
{
  const c = new HandPrecisionController();
  feed(c, P(0.1, 0.1, 0.2), 0);
  feed(c, null, 100);
  const out = feed(c, P(-0.2, 0, 0.3), 300, { pinching: false, openHand: true });
  check('mất dấu ngắn quay lại MỞ tay → buông tại điểm đóng băng',
    out.releaseAtFrozen && out.releaseReason === 'open-after-lost' &&
      close(out.effectivePoint!.x, 0.1) && close(out.effectivePoint!.heightM, 0.2));
}
{
  const c = new HandPrecisionController();
  feed(c, P(0.1, 0.1, 0.2), 0);
  feed(c, null, 100);
  let out = feed(c, null, 399);
  check('mất dấu 299ms: chưa rơi', !out.releaseAtFrozen);
  out = feed(c, null, 400);
  check('mất dấu đủ 300ms: rơi tại điểm đóng băng (failsafe hiện tại)',
    out.releaseAtFrozen && out.releaseReason === 'lost-long' && close(out.effectivePoint!.x, 0.1));
}
{
  // Quay lại tư thế lưng chừng: hết suppress, vật đóng băng, failsafe quyết.
  const c = new HandPrecisionController();
  feed(c, P(0.1, 0.1, 0.2), 0);
  feed(c, null, 100);
  let out = feed(c, P(0.3, 0.1, 0.2), 250, { pinching: false, openHand: false });
  check('quay lại lưng chừng: hết suppress, vật vẫn đóng băng',
    !out.suppressRelease && close(out.effectivePoint!.x, 0.1) && !out.releaseAtFrozen);
  out = feed(c, P(0.3, 0.1, 0.2), 400, { pinching: true });
  check('lưng chừng rồi chụm lại: neo không nhảy', close(out.effectivePoint!.x, 0.1));
}
{
  // Mất dấu trong clutch: ngắn + chụm giữa → nối; dài → rơi đóng băng.
  const mkClutch = () => {
    const c = new HandPrecisionController();
    feed(c, P(0.05, 0.1, 0.1), 0, { lm9y: 0.6 });
    let o = feed(c, P(0.05, 0.1, 0), 100, { lm9y: 0.93 });
    for (let t = 200; t <= 500; t += 100) o = feed(c, P(0.05, 0.1, 0), t, { lm9y: 0.93 });
    return { c, frozen: o.effectivePoint! };
  };
  const a = mkClutch();
  feed(a.c, null, 600);
  const outA = feed(a.c, P(-0.1, 0.1, 0.2), 750, { lm9y: 0.5, pinching: true });
  check('clutch mất dấu ngắn + chụm giữa → cầm tiếp không nhảy',
    !outA.clutchActive && close(outA.effectivePoint!.x, a.frozen.x));
  const b = mkClutch();
  feed(b.c, null, 600);
  const outB = feed(b.c, null, 900);
  check('clutch mất dấu dài → rơi tại điểm đóng băng, không chờ trần 15s',
    outB.releaseAtFrozen && outB.releaseReason === 'lost-long' && close(outB.effectivePoint!.x, b.frozen.x));
}

console.log('--- §4 Hiệu chuẩn cá nhân: suy ngưỡng, trần cứng, sessionStorage, bỏ qua ---');
{
  const normal = deriveHandPersonalCalibration({
    openRatios: [0.8, 0.82, 0.79],
    pinchMinRatios: [0.12, 0.11, 0.13],
    handSizeRatios: [0.19, 0.2, 0.18],
    brightnessSamples: [0.5, 0.52],
    jitterNorm: 0.003,
  }, '2026-12-14T00:00:00.000Z')!;
  check('tay thường: pinchOn 0,30 / off 0,45 / force 0,32 / giữ 220ms',
    close(normal.pinchOn, 0.3, 0.011) && close(normal.pinchOff, 0.45, 0.011) &&
      close(normal.forceRelease, normal.pinchOn + 0.02) && normal.holdMs === 220,
    JSON.stringify(normal));
  const weak = deriveHandPersonalCalibration({
    openRatios: [0.75], pinchMinRatios: [0.25, 0.26, 0.24],
    handSizeRatios: [0.16], brightnessSamples: [0.5], jitterNorm: 0.003,
  }, '2026-12-14T00:00:00.000Z')!;
  check('chụm yếu (sâu nhất 0,25): pinchOn chạm trần 0,38, off ≥ on+0,10, force 0,40',
    close(weak.pinchOn, 0.38) && weak.pinchOff >= weak.pinchOn + 0.1 - 1e-9 &&
      close(weak.forceRelease, 0.4), JSON.stringify(weak));
  const strong = deriveHandPersonalCalibration({
    openRatios: [0.85], pinchMinRatios: [0.02, 0.03, 0.02],
    handSizeRatios: [0.22], brightnessSamples: [0.15], jitterNorm: 0.01,
  }, '2026-12-14T00:00:00.000Z')!;
  check('chụm rất sâu + sáng yếu + jitter: pinchOn sàn 0,22, giữ > 220ms trong trần 250',
    close(strong.pinchOn, 0.22) && strong.holdMs > 220 && strong.holdMs <= 250,
    JSON.stringify(strong));
  check('thiếu mẫu chụm → null (không bịa ngưỡng)',
    deriveHandPersonalCalibration({
      openRatios: [0.8], pinchMinRatios: [0.1], handSizeRatios: [0.19],
      brightnessSamples: [0.5], jitterNorm: 0.003,
    }, '2026-12-14T00:00:00.000Z') === null);
  const tampered = clampHandPinchCalibration({ pinchOn: 0.9, pinchOff: 0.1, holdMs: 999 });
  check('vượt trần bị kẹp: on 0,38 / off ≥ 0,48 / giữ 250 / force 0,40',
    close(tampered.pinchOn, 0.38) && tampered.pinchOff >= 0.48 - 1e-9 &&
      tampered.holdMs === 250 && close(tampered.forceRelease, 0.4));
  const tampered2 = clampHandPinchCalibration({ pinchOn: 0.01, pinchOff: 0.02, holdMs: 10 });
  check('dưới sàn bị kẹp: on 0,22 / off ≥ 0,32 / giữ 100',
    close(tampered2.pinchOn, 0.22) && tampered2.pinchOff >= 0.32 - 1e-9 && tampered2.holdMs === 100);
}
{
  const store = new Map<string, string>();
  const fake = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  const calib = deriveHandPersonalCalibration({
    openRatios: [0.8], pinchMinRatios: [0.12, 0.12, 0.12],
    handSizeRatios: [0.2], brightnessSamples: [0.6], jitterNorm: 0.002,
  }, '2026-12-14T00:00:00.000Z')!;
  check('lưu sessionStorage thành công', saveHandPersonalCalibration(fake, calib));
  const raw = [...store.values()][0];
  check('bản ghi không landmark/ảnh (chỉ ngưỡng/cỡ/sáng)',
    !/landmark|image|frame/i.test(raw), raw);
  const loaded = loadHandPersonalCalibration(fake)!;
  check('đọc lại đúng ngưỡng', close(loaded.pinchOn, calib.pinchOn) && loaded.holdMs === calib.holdMs);
  // Storage bị sửa vượt trần → đọc ra vẫn bị kẹp.
  store.set([...store.keys()][0], JSON.stringify({ v: 1, pinchOn: 0.99, pinchOff: 0.1, holdMs: 5000, handSizeRatio: 9, brightness: 7 }));
  const clamped = loadHandPersonalCalibration(fake)!;
  check('storage sửa tay vượt trần → kẹp khi đọc',
    close(clamped.pinchOn, 0.38) && clamped.holdMs === 250 && clamped.handSizeRatio <= 0.6 && clamped.brightness <= 1);
  saveHandCalibrationSkipped(fake);
  check('bỏ qua: ghi cờ skipped, load trả null (dùng mặc định)',
    isHandCalibrationSkipped(fake) && loadHandPersonalCalibration(fake) === null);
  clearHandPersonalCalibration(fake);
  check('đặt lại: xóa bản ghi', !isHandCalibrationSkipped(fake) && loadHandPersonalCalibration(fake) === null);
}
{
  // Collector: xòe 30 khung → chụm–mở 3 chu kỳ → done.
  const col = new HandCalibrationCollector();
  col.start(0);
  let phase = col.current;
  for (let i = 0; i < 30; i++) {
    phase = col.update({ ratio: 0.8, handSizeRatio: 0.19, brightness: 0.5, lm9: { x: 0.5, y: 0.5 }, nowMs: i * 33 });
  }
  check('collector: xòe đủ 30 khung → bước chụm', phase === 'pinch');
  let t = 1000;
  for (let cycle = 0; cycle < 3; cycle++) {
    for (const ratio of [0.5, 0.2, 0.12, 0.3, 0.8]) {
      phase = col.update({ ratio, handSizeRatio: 0.19, brightness: 0.5, lm9: { x: 0.5, y: 0.5 }, nowMs: t });
      t += 100;
    }
  }
  check('collector: đủ 3 chu kỳ chụm–mở → done', phase === 'done' && col.pinchCount === 3);
  const derived = deriveHandPersonalCalibration(col.samples(), '2026-12-14T00:00:00.000Z');
  check('collector → suy được ngưỡng', derived !== null && close(derived.pinchOn, 0.3, 0.011));
}
{
  // Ngưỡng cá nhân áp vào intent + isGrabPinch; tap trần 150 ms.
  const calib = clampHandPinchCalibration({ pinchOn: 0.38, pinchOff: 0.53, holdMs: 250 });
  const intent = new HandIntentMachine();
  const pt = P(0);
  intent.update({ hasHand: true, pose: 'other', pinchRatio: 0.35, grabPinch: true, point: pt, nowMs: 1000, calibration: calib });
  const noGrabYet = intent.update({ hasHand: true, pose: 'other', pinchRatio: 0.35, grabPinch: true, point: pt, nowMs: 1200, calibration: calib });
  check('giữ hiệu chuẩn 250ms: 200ms chưa grab', !noGrabYet.emits.some((e) => e.type === 'grab'));
  const grab = intent.update({ hasHand: true, pose: 'other', pinchRatio: 0.35, grabPinch: true, point: pt, nowMs: 1260, calibration: calib });
  check('ratio 0,35 với pinchOn cá nhân 0,38 → grab (mặc định 0,30 thì không)',
    grab.emits.some((e) => e.type === 'grab'));
  // Force-release cá nhân = 0,40: ratio 0,41 bền 150 ms → buông.
  let released = false;
  for (let tt = 1300; tt <= 1600; tt += 50) {
    const o = intent.update({ hasHand: true, pose: 'other', pinchRatio: 0.41, grabPinch: false, point: pt, nowMs: tt, calibration: calib });
    if (o.emits.some((e) => e.type === 'release')) released = true;
  }
  check('force-release cá nhân 0,40: ratio 0,41 bền → buông', released);
  // Tap theo giữ hiệu chuẩn (21/12): cửa sổ [80, holdMs) — giữ 120/200 ms
  // buông → tap; giữ 260 ms (quá hold 250, khung buông mới thấy) → không.
  const tapIntent = new HandIntentMachine();
  tapIntent.update({ hasHand: true, pose: 'other', pinchRatio: 0.2, grabPinch: true, point: pt, nowMs: 1000, calibration: calib });
  const tap = tapIntent.update({ hasHand: true, pose: 'other', pinchRatio: 0.8, grabPinch: false, point: pt, nowMs: 1120, calibration: calib });
  check('tap 120ms (giữ hiệu chuẩn 250) → tap', tap.emits.some((e) => e.type === 'tap'));
  const deadIntent = new HandIntentMachine();
  deadIntent.update({ hasHand: true, pose: 'other', pinchRatio: 0.2, grabPinch: true, point: pt, nowMs: 1000, calibration: calib });
  const tap200 = deadIntent.update({ hasHand: true, pose: 'other', pinchRatio: 0.8, grabPinch: false, point: pt, nowMs: 1200, calibration: calib });
  check('chụm 200ms (trong cửa sổ tap [80,250)) → tap',
    tap200.emits.some((e) => e.type === 'tap'));
  const deadIntent2 = new HandIntentMachine();
  deadIntent2.update({ hasHand: true, pose: 'other', pinchRatio: 0.2, grabPinch: true, point: pt, nowMs: 1000, calibration: calib });
  const dead = deadIntent2.update({ hasHand: true, pose: 'other', pinchRatio: 0.8, grabPinch: false, point: pt, nowMs: 1260, calibration: calib });
  check('chụm 260ms (quá giữ hiệu chuẩn 250) → không tap',
    !dead.emits.some((e) => e.type === 'tap'));
  // isGrabPinch với landmark ratio 0,35.
  const lm: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  lm[0] = { x: 0.5, y: 0.7, z: 0 };
  lm[9] = { x: 0.5, y: 0.5, z: 0 }; // cỡ tay 0,2
  lm[4] = { x: 0.465, y: 0.4, z: 0 };
  lm[8] = { x: 0.535, y: 0.4, z: 0 }; // |4−8| = 0,07 → ratio 0,35
  lm[12] = { x: 0.5, y: 0.3, z: 0 }; // ngón giữa duỗi
  check('isGrabPinch ratio 0,35: mặc định false, cá nhân 0,38 true',
    !isGrabPinch(lm) && isGrabPinch(lm, 0.38));
}

console.log('--- §5 Ghost/quỹ đạo rơi không đổi + khóa nối panel ---');
{
  // Buông trong fine tại điểm hiệu dụng, vận tốc 0 → rơi thẳng, ghost
  // XZ = điểm hiệu dụng, không trôi ngang.
  const c = new HandPrecisionController();
  let out = feed(c, P(0.1, 0.05, 0.3), 0);
  for (let t = 33; t <= 1500; t += 33) out = feed(c, P(0.1, 0.05, 0.3), t);
  check('fine đang bật trước buông', out.fineMode);
  for (let t = 1533; t <= 2000; t += 33) {
    out = feed(c, P(0.1 + (0.01 * (t - 1500)) / 500, 0.05, 0.3), t);
  }
  const eff = out.effectivePoint!;
  const drift = releaseDrift(0, 0, eff.heightM);
  check('buông vận tốc 0: trôi ngang 0 (ghost XZ không đổi)',
    close(drift.driftX, 0) && close(drift.driftZ, 0));
  let y = eff.heightM;
  let vy = 0;
  let landed = false;
  for (let i = 0; i < 600 && !landed; i++) {
    const step = stepDrop(y, vy, 1 / 120, 9.80665);
    y = step.y;
    vy = step.vy;
    landed = step.landed;
  }
  check('quỹ đạo rơi thẳng chạm bàn tại XZ điểm hiệu dụng', landed && y === 0);
  const panel = readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check('panel: move/heldPoint qua điểm hiệu dụng',
    panel.includes('const movePoint = st.holding ? guidePoint') &&
      panel.includes('heldPoint: isHolding ? guidePoint : null'));
  check('panel: phát cờ fineMode/clutchActive cho viewport (điểm nối)',
    panel.includes('fineMode: st.fineMode') && panel.includes('clutchActive: st.clutchActive'));
  check('panel: fine/clutch release vận tốc 0 (rơi thẳng)',
    panel.includes('st.fineMode || st.clutchActive'));
  check('panel: hiệu chuẩn sessionStorage, không localStorage cho bản ghi cá nhân',
    panel.includes('saveHandPersonalCalibration(window.sessionStorage') &&
      panel.includes('loadHandPersonalCalibration(window.sessionStorage'));
  check('panel: suppress failsafe có điều kiện qua precisionOut',
    panel.includes('precisionOut.suppressRelease && st.guideSlot')); // khóa chuỗi cập nhật 24/12/2026 theo panel hiện hành (guideSlot)
}

console.log(`\n=== GĐ1 fine/clutch/hiệu chuẩn: ${passed} PASS, ${failed} FAIL ===`);
if (failed > 0) process.exit(1);
