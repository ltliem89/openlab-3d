/**
 * GĐ3 (Iron Man) — Hai tay: phóng to khung nhìn (G7) + cầm 2 tay (G9).
 * Lộ trình: docs/implementation/HAND_ROADMAP_IRONMAN.md §5 (GĐ3), §2.2,
 * §3.3–§3.4, §4.2 thắng 4 (cổng hiệu năng), §6.7 (phóng to khung nhìn).
 * Doc GĐ3: docs/implementation/HAND_GD3_TWO_HANDS.md.
 *
 * Kiểm (thuần, không cần camera/tay thật):
 * - mirrorHandedness: nhãn MediaPipe đã là tay thật của người dùng (ảnh
 *   đầu vào thô không lật — xem handMath) → hàm là identity, có test khóa.
 * - Cổng hiệu năng 2 tay: median ≥ 60 ms → không bật; median = 60 → không
 *   bật (phải < 60, chặt); < 30 mẫu → không bật; median NaN → không bật;
 *   median < 60 ms duy trì 5 s → bật; bật rồi thì giữ (latched); hạ cấp
 *   CPU → tắt + đếm lại; nhảy cỡ giữa chừng → đếm lại từ đầu.
 * - Zoom 2 tay: 2 tay mở + span đổi > 7% giữ ≥ 120 ms (13/12/2026 làn 1) → zooming; đổi
 *   đúng 10% thì chưa đủ; đổi hướng giữa chừng → đếm lại; hệ số mỗi khung
 *   kẹp ±3%; 1 tay rời → idle (zoom dừng tại mức hiện tại, không quay về);
 *   thu nhỏ (span giảm) → factor < 1.
 * - Cầm 2 tay: neo nắm ổn định ≥ 100 ms → two-hand; nắm < 100 ms thì
 *   không; tay dẫn buông nhưng neo còn nắm → anchor-hold, KHÔNG rơi; tay
 *   dẫn chụm lại → two-hand; neo mở nhưng dẫn còn chụm → single, KHÔNG
 *   rơi; dẫn mất nhưng neo còn nắm → anchor-hold, KHÔNG rơi; buông cả 2
 *   (còn trong khung) → rơi sau xác nhận 100 ms; cả 2 tay mất dấu → rơi
 *   sau 300 ms; neo giữ mà neo mất dấu → rơi sau 300 ms; chưa cầm vật thì
 *   nắm neo không làm gì.
 * - clampHandDelta speedScale: cầm 2 tay đi chậm một nửa (0,5×).
 * - Dây nối: controller (numHands/setNumHands/cổng/gate/mirror), panel
 *   (slot A+B, zoom event, heldPoint, hoãn chuyển tay khi đang cầm),
 *   viewport (tay ảo 2, zoom handler dolly + tâm vật chọn/điểm giữa + bỏ
 *   qua 300 ms sau xoay chuột, bóng đáp vẫn 1 cặp), i18n 5 key vi+en.
 * - Hồi quy: các assert tĩnh GĐ1/GĐ2 (panel/viewport/controller/i18n)
 *   vẫn xanh; bản thân hành vi GĐ1/GĐ2 chạy ở verify-vong26 (126 check).
 *
 * Giới hạn: dollyCameraOffset KHÔNG test trực tiếp được trong Node (import
 * LabViewport3D.tsx kéo theo KaTeX .css) — chỉ kiểm tĩnh rằng handler zoom
 * gọi đúng dollyCameraOffset với kẹp [0,28, 11,5] như handleSmoothZoom.
 * Cảm giác zoom + cổng hiệu năng + tay trái/phải chỉ kiểm được bằng tay
 * thật + camera thật sau merge (xem doc GĐ3 §5).
 * Chạy: npx tsx scripts/verify-vong27-hand-two.ts
 */
import * as fs from 'node:fs';
import {
  benchPointFromHand,
  calibrateDepthReference,
  classifyFingerPose,
  clampHandDelta,
  DepthTrustTracker,
  HAND_FIST_CONFIRM_MS,
  HAND_LOST_GRACE_MS,
  HAND_RELEASE_CONFIRM_MS,
  HAND_ZOOM_CONFIRM_MS,
  HAND_ZOOM_DEBT_MAX,
  HAND_ZOOM_FRAME_FACTOR_MAX,
  HAND_ZOOM_FRAME_FACTOR_MIN,
  HAND_ZOOM_SPAN_CHANGE,
  HandIntentMachine,
  handSizePx,
  landmarkToBench,
  mirrorHandedness,
  spanBetweenLm9,
  TwoHandGate,
  TwoHandGrabTracker,
  TwoHandZoomTracker,
} from '../src/hand-tracking/handMath';
import type {
  FingerPose,
  Landmark,
  TwoHandGrabInput,
} from '../src/hand-tracking/handMath';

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
const approx = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

// Đồng hồ test bắt đầu ở t=1000 (tránh bẫy sentinel 0 của các tracker:
// fistSinceMs/noHolderSinceMs/belowSinceMs dùng 0 = "chưa bắt đầu").
const T0 = 1000;

// --- Bàn tay tổng hợp (rút gọn từ verify-vong26) ---------------------------
function mkHand(opts: {
  cx?: number;
  cy?: number;
  sizePx?: number;
  pose?: 'open' | 'pinch' | 'fist';
}): Landmark[] {
  const cx = opts.cx ?? 0.5;
  const cy = opts.cy ?? 0.5;
  const sizePx = opts.sizePx ?? 140;
  const pose = opts.pose ?? 'open';
  const dy = sizePx / 480;
  const p = (x: number, y: number, z = 0): Landmark => ({ x, y, z });
  const lm: Landmark[] = new Array(21);
  lm[0] = p(cx, cy + dy);
  lm[1] = p(cx - 0.05, cy + dy * 0.8);
  lm[2] = p(cx - 0.09, cy + dy * 0.55);
  lm[3] = p(cx - 0.13, cy + dy * 0.3);
  lm[4] =
    pose === 'pinch'
      ? p(cx - 0.045, cy - 0.13)
      : pose === 'fist'
        ? p(cx - 0.02, cy + 0.05)
        : p(cx - 0.19, cy + 0.04);
  lm[5] = p(cx - 0.03, cy + 0.02);
  lm[6] = p(cx - 0.035, cy - 0.03);
  lm[7] = p(cx - 0.04, cy - 0.08);
  lm[8] =
    pose === 'fist'
      ? p(cx - 0.02, cy + 0.01)
      : p(cx - 0.045, cy - 0.13);
  lm[9] = p(cx, cy);
  lm[10] = p(cx, cy - 0.05);
  lm[11] = p(cx, cy - 0.1);
  lm[12] = pose === 'fist' ? p(cx + 0.005, cy + 0.01) : p(cx, cy - 0.16);
  lm[13] = p(cx + 0.03, cy + 0.02);
  lm[14] = p(cx + 0.04, cy - 0.03);
  lm[15] = p(cx + 0.045, cy - 0.08);
  lm[16] = pose === 'fist' ? p(cx + 0.02, cy + 0.01) : p(cx + 0.045, cy - 0.14);
  lm[17] = p(cx + 0.06, cy + 0.04);
  lm[18] = p(cx + 0.07, cy - 0.01);
  lm[19] = p(cx + 0.075, cy - 0.06);
  lm[20] = pose === 'fist' ? p(cx + 0.05, cy + 0.02) : p(cx + 0.075, cy - 0.12);
  return lm;
}

// --- 1. mirrorHandedness ----------------------------------------------------
console.log('1. mirrorHandedness (tay trái/phải sau lật gương)');
{
  check("nhãn 'Left' → tay trái của người dùng", mirrorHandedness('Left') === 'Left');
  check("nhãn 'Right' → tay phải của người dùng", mirrorHandedness('Right') === 'Right');
  check(
    'hàm là identity có chủ đích (ảnh thô không lật — xem handMath)',
    mirrorHandedness('Left') === 'Left' && mirrorHandedness('Right') === 'Right',
  );
}

// --- 2. Cổng hiệu năng 2 tay ------------------------------------------------
console.log('2. TwoHandGate (median < 60 ms trong 5 s mới bật 2 tay)');
{
  const g = new TwoHandGate();
  check('median 70 ms → không bật', g.update(70, 30, T0, false) === false);
  check('median đúng 60 ms → KHÔNG bật (phải < 60, chặt)', g.update(60, 30, T0 + 100, false) === false);
  check('chưa đủ 30 mẫu → không bật', g.update(10, 29, T0 + 200, false) === false);
  check('median NaN → không bật', g.update(NaN, 30, T0 + 300, false) === false);
  check('median 59 ms lúc đầu → chưa bật (chưa đủ 5 s)', g.update(59, 30, T0 + 400, false) === false);
  check('median 59 ms sau 2 s → chưa bật', g.update(59, 30, T0 + 2400, false) === false);
  check('median 59 ms sau 5 s → BẬT', g.update(59, 30, T0 + 5400, false) === true);
  check('đã bật thì giữ (latched) dù median lên 100 ms', g.update(100, 30, T0 + 6000, false) === true);
  check('hạ cấp CPU → TẮT + đếm lại', g.update(10, 30, T0 + 7000, true) === false);
  check('sau hạ cấp, median 10 ms → đếm lại từ đầu (chưa bật ngay)', g.update(10, 30, T0 + 7100, false) === false);
  check('sau hạ cấp, đủ 5 s dưới 60 ms → bật lại', g.update(10, 30, T0 + 12100, false) === true);
  const g2 = new TwoHandGate();
  g2.update(59, 30, T0, false);
  check('nhảy lên ≥ 60 ms giữa chừng → đếm lại từ đầu', g2.update(70, 30, T0 + 2000, false) === false);
  g2.update(59, 30, T0 + 3000, false);
  check('đếm lại: 4 s sau khi nhảy → chưa bật', g2.update(59, 30, T0 + 7000, false) === false);
  check('đếm lại: 5 s sau khi nhảy → bật', g2.update(59, 30, T0 + 8000, false) === true);
  const g3 = new TwoHandGate();
  check('reset() tắt cổng đã bật', (() => {
    g3.update(59, 30, T0, false);
    g3.update(59, 30, T0 + 5000, false);
    g3.reset();
    return g3.isEnabled === false;
  })());
}

// --- 3. Zoom 2 tay -----------------------------------------------------------
console.log('3. TwoHandZoomTracker (G7: xòe 2 tay, span đổi > 7% giữ ≥ 120 ms (13/12/2026 làn 1))');
{
  check('span lm9–lm9: 2 tay cách 0,2 (chuẩn hoá)', approx(spanBetweenLm9({ x: 0.4, y: 0.5, z: 0 }, { x: 0.6, y: 0.5, z: 0 }), 0.2));
  check('span không phụ thuộc chiều dọc (cùng y)', approx(spanBetweenLm9({ x: 0.4, y: 0.3, z: 0 }, { x: 0.4, y: 0.7, z: 0 }), 0.4));
  const z = new TwoHandZoomTracker();
  check('1 tay (không đủ 2 tay mở) → idle', z.update(0.2, false, T0).state === 'idle');
  check('2 tay mở → intent', z.update(0.2, true, T0 + 100).state === 'intent');
  // 13/12/2026 (làn 1): ngưỡng 10%/200 ms → 7%/120 ms + lọc log-span.
  check(
    'span đổi 5% (< ngưỡng 7%) giữ lâu → vẫn intent, không zoom',
    z.update(0.21, true, T0 + 200).state === 'intent' &&
      z.update(0.21, true, T0 + 600).state === 'intent',
  );
  check(
    'span đổi 15% vừa vượt ngưỡng → vẫn intent (chưa đủ 120 ms)',
    z.update(0.23, true, T0 + 700).state === 'intent',
  );
  check(
    'span đổi 15% giữ ≥ 120 ms → zooming',
    z.update(0.24, true, T0 + 900).state === 'zooming',
  );
  const f = z.update(0.25, true, T0 + 1000);
  check('đang zoom: factor = span mới / span cũ, kẹp ±6%/khung (12/12/2026 làn D: gấp đôi trần tốc độ zoom)', f.state === 'zooming' && approx(f.factor, HAND_ZOOM_FRAME_FACTOR_MAX), `factor=${f.factor}`);
  const f2 = z.update(0.2, true, T0 + 1100);
  check('span giảm mạnh 1 khung → factor kẹp ở −6%/khung (không nhảy nấc)', f2.state === 'zooming' && approx(f2.factor, HAND_ZOOM_FRAME_FACTOR_MIN), `factor=${f2.factor}`);
  // Vòng 50 (cửa 2): 1 tay rời / tư thế nhỡ 1 khung → vẫn zooming (grace);
  // rời 2 khung liên tiếp mới idle, factor 1 (zoom dừng, không quay về mức cũ).
  check('1 tay rời 1 khung → vẫn zooming (grace); rời 2 khung → idle, factor 1', (() => {
    const r1 = z.update(0.2, false, T0 + 1200);
    const r2 = z.update(0.2, false, T0 + 1300);
    return r1.state === 'zooming' && r1.factor === 1 && r2.state === 'idle' && r2.factor === 1;
  })());
  // Thu nhỏ: span giảm liên tục (đổi hướng lần đầu → đếm lại từ span mới).
  const z2 = new TwoHandZoomTracker();
  z2.update(0.3, true, T0);
  z2.update(0.26, true, T0 + 100);
  const shrink = z2.update(0.23, true, T0 + 300);
  check('span giảm > 7% giữ ≥ 120 ms → zooming thu nhỏ (13/12/2026 làn 1)', shrink.state === 'zooming');
  const shrinkF = z2.update(0.225, true, T0 + 400);
  check('đang thu nhỏ: factor < 1 (kẹp ≥ −6%/khung)', shrinkF.state === 'zooming' && shrinkF.factor < 1 && shrinkF.factor >= HAND_ZOOM_FRAME_FACTOR_MIN, `factor=${shrinkF.factor}`);
  // Đổi hướng giữa chừng → đếm lại.
  const z3 = new TwoHandZoomTracker();
  z3.update(0.2, true, T0);
  z3.update(0.23, true, T0 + 100);
  z3.update(0.17, true, T0 + 200);
  check('đổi hướng mở → thu giữa chừng → vẫn intent (đếm lại)', z3.update(0.16, true, T0 + 300).state === 'intent');
  check('đổi hướng rồi giữ đủ 200 ms (từ lúc đếm lại) → zooming', z3.update(0.15, true, T0 + 500).state === 'zooming');
  // Span quay về gần mức bắt đầu → đếm lại.
  const z4 = new TwoHandZoomTracker();
  z4.update(0.2, true, T0);
  z4.update(0.23, true, T0 + 100);
  z4.update(0.205, true, T0 + 200);
  check('span về gần mức bắt đầu → đếm lại (vẫn intent, chưa zoom)', z4.update(0.23, true, T0 + 300).state === 'intent');
  check('reset() về idle', (() => {
    z4.reset();
    return z4.current === 'idle';
  })());
  check('hằng số zoom đúng lộ trình (7%, 120 ms, ±6%/khung từ 12/12/2026 làn D, nợ ±35% — 13/12/2026 làn 1)', HAND_ZOOM_SPAN_CHANGE === 0.07 && HAND_ZOOM_CONFIRM_MS === 120 && HAND_ZOOM_FRAME_FACTOR_MIN === 0.94 && HAND_ZOOM_FRAME_FACTOR_MAX === 1.06 && HAND_ZOOM_DEBT_MAX === 1.35);
}

// --- 4. Cầm 2 tay -------------------------------------------------------------
console.log('4. TwoHandGrabTracker (G9: 1 nắm neo + 1 chụm dẫn)');
{
  const base: TwoHandGrabInput = {
    holding: true,
    guidePinching: true,
    guidePresent: true,
    anchorPresent: true,
    anchorFisted: true,
    nowMs: T0,
  };
  const t = new TwoHandGrabTracker();
  check('chưa cầm vật + neo nắm → vẫn single (không cầm gì)', (() => {
    const t0 = new TwoHandGrabTracker();
    t0.update({ ...base, holding: false, nowMs: T0 });
    t0.update({ ...base, holding: false, nowMs: T0 + 250 });
    return t0.current === 'single';
  })());
  check('neo nắm lúc đầu → chưa two-hand (chưa đủ 100 ms)', t.update({ ...base, nowMs: T0 }).mode === 'single');
  check('neo nắm 50 ms → vẫn single', t.update({ ...base, nowMs: T0 + 50 }).mode === 'single');
  check('neo nắm ổn định ≥ 100 ms → two-hand', t.update({ ...base, nowMs: T0 + 100 }).mode === 'two-hand');
  check('nắm < 100 ms rồi mở → không vào two-hand', (() => {
    const t0 = new TwoHandGrabTracker();
    t0.update({ ...base, nowMs: T0 });
    t0.update({ ...base, nowMs: T0 + 50 });
    t0.update({ ...base, anchorFisted: false, nowMs: T0 + 80 });
    t0.update({ ...base, nowMs: T0 + 250 });
    return t0.current === 'single';
  })());
  check(
    'tay dẫn buông (neo còn nắm) → anchor-hold, KHÔNG rơi',
    (() => {
      const r = t.update({ ...base, guidePinching: false, nowMs: T0 + 150 });
      return r.mode === 'anchor-hold' && r.drop === false;
    })(),
  );
  check(
    'tay dẫn chụm lại (neo còn nắm) → two-hand',
    (() => {
      const r = t.update({ ...base, nowMs: T0 + 250 });
      return r.mode === 'two-hand' && r.drop === false;
    })(),
  );
  check(
    'tay neo mở (dẫn còn chụm) → single, KHÔNG rơi',
    (() => {
      const r = t.update({ ...base, anchorFisted: false, nowMs: T0 + 250 });
      return r.mode === 'single' && r.drop === false;
    })(),
  );
  // Vào lại two-hand rồi buông cả 2 (còn trong khung) → rơi sau 100 ms.
  t.update({ ...base, nowMs: T0 + 300 });
  t.update({ ...base, nowMs: T0 + 400 });
  check('vào lại two-hand sau khi neo nắm lại', t.current === 'two-hand');
  check(
    'buông cả 2 tay (còn trong khung): 50 ms → chưa rơi',
    (() => {
      const r = t.update({ ...base, guidePinching: false, anchorFisted: false, nowMs: T0 + 450 });
      return r.mode === 'two-hand' && r.drop === false;
    })(),
  );
  check(
    'buông cả 2 tay: đủ 100 ms → rơi (drop, vận tốc 0 ở panel)',
    (() => {
      const r = t.update({ ...base, guidePinching: false, anchorFisted: false, nowMs: T0 + 550 });
      return r.mode === 'single' && r.drop === true;
    })(),
  );
  // Tay dẫn mất dấu nhưng neo còn nắm → anchor-hold, KHÔNG rơi.
  const t2 = new TwoHandGrabTracker();
  t2.update({ ...base, nowMs: T0 });
  t2.update({ ...base, nowMs: T0 + 100 });
  check('đang two-hand (chuẩn bị)', t2.current === 'two-hand');
  check(
    'tay dẫn mất dấu, neo còn nắm → anchor-hold, KHÔNG rơi',
    (() => {
      const r = t2.update({ ...base, guidePresent: false, guidePinching: false, nowMs: T0 + 150 });
      return r.mode === 'anchor-hold' && r.drop === false;
    })(),
  );
  check(
    'neo giữ mà neo mất dấu: 200 ms → chưa rơi (grace 300 ms)',
    (() => {
      const r = t2.update({ ...base, guidePresent: false, guidePinching: false, anchorPresent: false, anchorFisted: false, nowMs: T0 + 350 });
      return r.mode === 'anchor-hold' && r.drop === false;
    })(),
  );
  check(
    'neo mất dấu quá 300 ms → rơi',
    (() => {
      const r = t2.update({ ...base, guidePresent: false, guidePinching: false, anchorPresent: false, anchorFisted: false, nowMs: T0 + 650 });
      return r.mode === 'single' && r.drop === true;
    })(),
  );
  // Cả 2 tay mất dấu cùng lúc → rơi sau 300 ms.
  const t3 = new TwoHandGrabTracker();
  t3.update({ ...base, nowMs: T0 });
  t3.update({ ...base, nowMs: T0 + 100 });
  check(
    'cả 2 tay mất dấu: 200 ms → chưa rơi',
    (() => {
      const r = t3.update({ ...base, guidePresent: false, guidePinching: false, anchorPresent: false, anchorFisted: false, nowMs: T0 + 300 });
      return r.mode === 'two-hand' && r.drop === false;
    })(),
  );
  check(
    'cả 2 tay mất dấu: quá 300 ms → rơi',
    (() => {
      const r = t3.update({ ...base, guidePresent: false, guidePinching: false, anchorPresent: false, anchorFisted: false, nowMs: T0 + 600 });
      return r.mode === 'single' && r.drop === true;
    })(),
  );
  check('hằng số cầm 2 tay đúng lộ trình (nắm 100 ms, buông 100 ms, mất tay 300 ms)', HAND_FIST_CONFIRM_MS === 100 && HAND_RELEASE_CONFIRM_MS === 100 && HAND_LOST_GRACE_MS === 300);
  check('reset() về single', (() => {
    t3.reset();
    return t3.current === 'single';
  })());
}

// --- 5. clampHandDelta speedScale (cầm 2 tay đi chậm một nửa) ---------------
console.log('5. clampHandDelta speedScale (G9: tay dẫn chậm 0,5×)');
{
  const single = clampHandDelta(0.2, 0.1, 0.2, 100);
  // 13/12/2026 (lệnh user: tốc độ tay): kẹp XZ 1,5→2,0 m/s, cao 0,6→1,0 m/s.
  check('cầm 1 tay: dx kẹp 2,0 m/s × 0,1 s = 0,20 m (13/12/2026)', approx(single.dx, 0.2) && approx(single.dz, 0.2));
  check('cầm 1 tay: dy kẹp 1,0 m/s × 0,1 s = 0,10 m (13/12/2026)', approx(single.dy, 0.1));
  const two = clampHandDelta(0.2, 0.1, 0.2, 100, 0.5);
  check('cầm 2 tay: dx/dz kẹp một nửa = 0,10 m (13/12/2026)', approx(two.dx, 0.1) && approx(two.dz, 0.1));
  check('cầm 2 tay: dy kẹp một nửa = 0,05 m (13/12/2026)', approx(two.dy, 0.05));
  check('không truyền speedScale = mặc định 1 (cầm 1 tay)', approx(clampHandDelta(0.2, 0.1, 0.2, 100).dx, 0.2));
}

// --- 6. Dây nối: controller ---------------------------------------------------
console.log('6. Dây nối controller (numHands + cổng + mirror)');
{
  const ctrl = fs.readFileSync(new URL('../src/hand-tracking/HandTrackingController.ts', import.meta.url), 'utf8');
  check('controller tạo landmarker theo numHands hiện tại', ctrl.includes('numHands: this.numHands'));
  check('controller có setNumHands(1|2) tạo lại landmarker', ctrl.includes('async setNumHands') && ctrl.includes('numHands: this.numHands'));
  check('controller dùng cổng TwoHandGate + báo qua onTwoHandsGate', ctrl.includes('TwoHandGate') && ctrl.includes('onTwoHandsGate'));
  check('cổng dùng đúng trung vị cửa sổ 30 frame đã có (không đo mới)', ctrl.includes('decision.medianMs') && ctrl.includes('decision.sampleCount'));
  check('hạ cấp CPU ép về 1 tay + reset cổng', ctrl.includes('this.numHands = 1') && ctrl.includes('this.gate.reset()'));
  check('controller gán nhãn trái/phải qua mirrorHandedness', ctrl.includes('mirrorHandedness('));
  check('controller trả về nhiều tay (HandFrame.hands)', ctrl.includes('hands: HandLandmarks[]') && ctrl.includes('hands.length > 0'));
  check('controller dừng thì về 1 tay (stop)', ctrl.includes('stop(): void') && ctrl.includes('this.numHands = 1'));
}

// --- 7. Dây nối: panel ---------------------------------------------------------
console.log('7. Dây nối panel (slot A+B, zoom, cầm 2 tay, hoãn chuyển tay)');
{
  const panel = fs.readFileSync(new URL('../src/components/hand-tracking/HandCameraPanel.tsx', import.meta.url), 'utf8');
  check('panel có slot A + slot B song song', panel.includes('slotA: newHandSlotState()') && panel.includes('slotB: newHandSlotState()'));
  check('panel gán slot theo tay trái/phải (primarySide)', panel.includes('primarySide') && panel.includes('bySide'));
  check('panel dispatch zoom 2 tay (openlab:hand-zoom + factor + điểm giữa)', panel.includes("openlab:hand-zoom") && panel.includes('midX') && panel.includes('midZ'));
  check('panel không zoom khi đang cầm (zoom reset khi holding)', panel.includes('if (st.holding)') && panel.includes('st.zoom.reset()'));
  check('panel dùng tracker zoom + cầm 2 tay', panel.includes('TwoHandZoomTracker') && panel.includes('TwoHandGrabTracker'));
  check('panel dispatch heldPoint (điểm tay dẫn) qua hand-cursor', panel.includes('heldPoint') && panel.includes('point2') && panel.includes('landmarks2'));
  check('panel hoãn bật 2 tay khi đang cầm (pendingTwoHands)', panel.includes('pendingTwoHands'));
  check('panel gọi setNumHands theo cổng hiệu năng', panel.includes('setNumHands('));
  check('panel vẽ tay neo màu cam trên canvas (không dùng chữ — canvas đã lật)', panel.includes("isAnchor ? '#F59E0B'"));
  check('panel KHÔNG tạo bóng đáp thứ hai (không chứa ghostDisc)', !panel.includes('ghostDisc'));
}

// --- 8. Dây nối: viewport ------------------------------------------------------
console.log('8. Dây nối viewport (tay ảo 2, zoom dolly, bóng đáp vẫn 1 cặp)');
{
  const viewport = fs.readFileSync(new URL('../src/three-runtime/LabViewport3D.tsx', import.meta.url), 'utf8');
  check('viewport nghe zoom tay (openlab:hand-zoom)', viewport.includes("openlab:hand-zoom"));
  check('viewport zoom bằng dolly (không scale vật)', viewport.includes('dollyCameraOffset(') && !viewport.includes('handZoomScale'));
  check('viewport tâm zoom tại vật đang chọn, không thì điểm giữa 2 tay', viewport.includes('selectedInstanceIdRef.current') && viewport.includes('d.midX') && viewport.includes('d.midZ'));
  check('viewport kẹp zoom [0,28, 11,5] như handleSmoothZoom', viewport.includes('0.28') && viewport.includes('11.5'));
  check('viewport bỏ qua zoom 300 ms sau xoay/chuột thủ công', viewport.includes('lastManualOrbitMsRef') && viewport.includes('< 300'));
  check('viewport zoom qua camera goal (mượt, damp λ=10)', viewport.includes('cameraGoalPosRef.current') && viewport.includes('cameraGoalTargetRef.current'));
  check('viewport có tay ảo thứ hai (handAvatar2Ref + helper tạo chung)', viewport.includes('handAvatar2Ref') && viewport.includes('createHandAvatarParts'));
  check('viewport đặt tư thế 2 tay qua helper chung (poseHandAvatar)', viewport.includes('poseHandAvatar('));
  check('viewport dẫn vật theo heldPoint (điểm tay dẫn)', viewport.includes('heldPoint'));
  check('viewport nhận tay 2 qua hand-cursor (point2/landmarks2)', viewport.includes('point2') && viewport.includes('landmarks2'));
  check('viewport chỉ có 1 cặp bóng đáp (ghostDisc ×7 gồm dòng opacity fine GĐ1 14/12/2026, ghostLine ×6 trong source)', viewport.split('ghostDisc').length - 1 === 7 && viewport.split('ghostLine').length - 1 === 6, `ghostDisc=${viewport.split('ghostDisc').length - 1}, ghostLine=${viewport.split('ghostLine').length - 1}`);
  // Vòng 52: đĩa ma đặt từ đích vật (tx/tz) lúc cầm + điểm đáp lúc rơi,
  // không còn đặt từ điểm con trỏ tay thô (p.x).
  // Vòng 52: đĩa ma KHÔNG còn đặt từ điểm con trỏ tay (p.x) — đặt từ
  // ĐÍCH VẬT (tx/tz) lúc cầm + điểm đáp (dropGhost.landing) lúc rơi.
  // Vòng 58 đòn 1: cao độ đĩa qua handGhostDiscWorldY(landing[1]) thay
  // cho mặt bàn cố định — check theo dạng code hiện tại.
  const ghostSets = [...viewport.matchAll(/handAvatar\.ghostDisc\.position\.set\(/g)].map((m) => viewport.slice(m.index ?? 0, (m.index ?? 0) + 500));
  check(
    'bóng đáp đặt từ đích vật (tx/tz) + điểm đáp lúc rơi, không từ điểm tay thô (V52)',
    ghostSets.length === 2 &&
      ghostSets[0].includes('tx,') &&
      ghostSets[0].includes('handGhostLandingYM({') &&
      ghostSets[1].includes('dropGhost.landing[0]') &&
      ghostSets[1].includes('handGhostDiscWorldY(dropGhost.landing[1], BENCH_SURFACE_Y)') &&
      ghostSets[1].includes('dropGhost.landing[2]') &&
      !viewport.includes('handAvatar.ghostDisc.position.set(p.x') &&
      !viewport.includes('ghostDisc.position.set(tx, BENCH_SURFACE_Y + 0.003, tz)') &&
      !viewport.includes('ghostDisc.position.set(dropGhost.landing[0], BENCH_SURFACE_Y + 0.003, dropGhost.landing[2])'),
  );
  check('viewport vẫn có tay ảo 21 khớp + bóng đáp khi cao > 5 cm', viewport.includes('handAvatarRef') && viewport.includes('for (let i = 0; i < 21; i++)') && viewport.includes('heightM > 0.05'));
}

// --- 9. i18n -------------------------------------------------------------------
console.log('9. i18n (5 key GĐ3: 1 tay yếu + 2 tay bật + zoom + cầm 2 tay + neo)');
{
  const vi = fs.readFileSync(new URL('../src/i18n/vi.ts', import.meta.url), 'utf8');
  const en = fs.readFileSync(new URL('../src/i18n/en.ts', import.meta.url), 'utf8');
  for (const key of ['handOneHandOnly', 'handTwoHandsOn', 'handZooming', 'handTwoHandGrab', 'handAnchor']) {
    check(`key ${key} có ở cả vi + en`, vi.includes(key) && en.includes(key));
  }
  check('handOneHandOnly đã cập nhật (không còn chữ GĐ1/GĐ3 lỗi thời)', !vi.includes('GĐ1 chỉ nhận 1 tay') && !en.includes('Phase 1 tracks 1 hand only'));
  check('handTwoHandsOn nói rõ 2 cử chỉ (xòe zoom + nắm/chụm cầm 2 tay)', vi.includes('xòe 2 tay') && vi.includes('cầm 2 tay'));
}

// --- 10. Hồi quy GĐ1/GĐ2 (assert tĩnh — hành vi chạy ở verify-vong26) --------
console.log('10. Hồi quy GĐ1/GĐ2 (assert tĩnh)');
{
  const panel = fs.readFileSync(new URL('../src/components/hand-tracking/HandCameraPanel.tsx', import.meta.url), 'utf8');
  check('panel vẫn dùng mapper mới + máy trạng thái + phân loại ngón', panel.includes('benchPointFromHand') && panel.includes('HandIntentMachine') && panel.includes('classifyFingerPose'));
  check('panel KHÔNG dùng mapping cũ landmarkToBench', !panel.includes('landmarkToBench'));
  check('panel vẫn phát release kèm vận tốc tay', panel.includes('velocity: st.velocity.velocity()'));
  check("panel vẫn xử lý 'tracking-lost' + dừng controller", panel.includes("'tracking-lost'") && panel.includes('controller.stop()'));
  // Callback hạ cấp Vòng 16 GIỮ LẠI CÓ CHỦ ĐÍCH (không phải sót chưa dọn):
  // controller vẫn gọi onDegraded(kind) khi hạ cấp, panel hiện câu hạ cấp
  // ở dòng trạng thái (setStatus(text), guard lastStatus) + nấc cuối
  // ('ultra') hiện thêm toast "máy yếu" — xem HandCameraPanel :2332–2360
  // (comment 'Vòng 16 §6', GĐ4). Check theo dạng hiện tại (kind-only,
  // không còn setStatus(msg) dạng cũ).
  check('panel vẫn có callback hạ cấp Vòng 16 (setStatus + comment)', panel.includes('setStatus(text)') && panel.includes('Vòng 16 §6') && panel.includes("layout.handDegradedCpu")); 
  check('panel vẫn dispatch hand-cursor mỗi khung', panel.includes("openlab:hand-cursor"));
  const ctrl = fs.readFileSync(new URL('../src/hand-tracking/HandTrackingController.ts', import.meta.url), 'utf8');
  check('controller vẫn có decideHandDegradation + inferenceSamples', ctrl.includes('decideHandDegradation(') && ctrl.includes('inferenceSamples.push('));
  check("controller vẫn hạ cấp CPU 320×240 + delegate 'CPU'", ctrl.includes("delegate: 'CPU'") && ctrl.includes('degradeToCpu') && ctrl.includes('320'));
  check('controller vẫn tạm dừng khi tab ẩn (visibilitychange)', ctrl.includes('visibilitychange') && ctrl.includes('this.paused = true'));
  check('controller vẫn khóa 30 fps', ctrl.includes('frameRate: { ideal: 30, max: 30 }'));
  // Hành vi GĐ1/GĐ2 (mẫu nhỏ — bộ đầy đủ ở verify-vong26-hand-depth.ts).
  check('landmarkToBench cũ vẫn export (deprecated)', typeof landmarkToBench === 'function');
  check('mapper mới: tay lên → cao lên', benchPointFromHand({ x: 0.5, y: 0.3, z: 0 }, 140, 121.6, 0).heightM > benchPointFromHand({ x: 0.5, y: 0.5, z: 0 }, 140, 121.6, 0).heightM);
  check("nắm đấm phân loại đúng 'fist' (không cầm nhầm)", classifyFingerPose(mkHand({ pose: 'fist' })) === 'fist');
  check("chụm đúng 'pinch' (3 ngón kia xòe)", classifyFingerPose(mkHand({ pose: 'pinch' })) === 'pinch');
  check('máy trạng thái 1 tay: chụm ≥220 ms → grab', (() => {
    const m = new HandIntentMachine();
    const pt = { x: 0, z: 0, heightM: 0.1 };
    m.update({ hasHand: true, pose: 'pinch', pinchRatio: 0.2, point: pt, nowMs: T0 });
    const r = m.update({ hasHand: true, pose: 'pinch', pinchRatio: 0.2, point: pt, nowMs: T0 + 250 });
    return r.emits.some((e) => e.type === 'grab');
  })());
  check('luật đóng băng Z: nhảy cỡ > 25% → đóng băng', (() => {
    const d = new DepthTrustTracker();
    const hand = mkHand({ sizePx: 140 });
    const in1 = { s: handSizePx(hand, 640, 480), sRef: 121.6, palmNormalAbsZ: 0.9, inFrame: true };
    d.update(in1);
    return d.update({ ...in1, s: in1.s * 1.5 }).trusted === false;
  })());
  check('hiệu chuẩn: 15 mẫu ổn định → ok (trung vị)', (() => {
    const samples = Array.from({ length: 15 }, (_, i) => 140 + (i % 3) - 1);
    const res = calibrateDepthReference(samples);
    return res.ok && res.sRef !== null && Math.abs(res.sRef - 140) < 1;
  })());
}

console.log(`\nGĐ3 hand-two: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
