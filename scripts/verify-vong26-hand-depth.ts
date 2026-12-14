/**
 * GĐ1 (Iron Man) — Tay ảo + 1 tay cầm/di chuyển/buông.
 * Lộ trình: docs/implementation/HAND_ROADMAP_IRONMAN.md §5 (GĐ1).
 * Thiết kế: docs/implementation/INTL_VONG26_HAND_DEPTH_DESIGN.md §2.
 * Doc GĐ1: docs/implementation/HAND_GD1_AVATAR_GRAB.md.
 *
 * Kiểm (thuần, không cần camera/tay thật):
 * - Tách trục: y đổi → chỉ cao đổi; cỡ đổi → chỉ Z đổi; x đổi → chỉ X đổi.
 * - Grab delta: vật theo delta tay, không nhảy tâm về tay.
 * - Vận tốc buông: EMA đúng ±10%, kẹp ±0,5 m/s ngang / ±1,0 m/s dọc.
 * - Trôi sau buông: nhẹ (0,05 m/s) ≤ 1 cm; vẩy mạnh (0,5 m/s) ≤ ~7 cm,
 *   kể cả Mặt Trăng (tắt dần τ = 0,15 s chặn lại).
 * - G2 vs G4: nắm đấm có tỉ lệ chụm < 0,30 (code cũ sẽ cầm nhầm) nhưng
 *   phân loại đúng là 'fist', không phát grab; nắm trong lúc cầm 100 ms
 *   → 'place' (đặt xuống nhẹ).
 * - Máy trạng thái ý định: grab sau hold 150 ms, buông xác nhận 100 ms,
 *   tap (< 250 ms + < 6 mm) phân biệt với release, mất tay grace 300 ms
 *   (quay lại thì tiếp tục, quá thì 'tracking-lost', không lơ lửng).
 * - Hồi quy: landmarkToBench cũ vẫn export (deprecated, không dùng nữa);
 *   dây nối: panel dispatch 'openlab:hand-cursor', App xử lý
 *   'place'/'tracking-lost' + dispatch 'openlab:hand-grab-state',
 *   viewport có tay ảo + bóng đáp + skip settle loop cho vật đang cầm;
 *   i18n 5 key mới có ở cả vi + en.
 * GĐ2 (Iron Man) — Hiệu chuẩn tay + luật đóng băng Z (§9):
 * - Hiệu chuẩn: trung vị 15 mẫu kháng 1–2 outlier; tay không ổn định
 *   (độ lệch robust > 5%) → từ chối, giữ s_ref cũ; bấm lại → s_ref mới;
 *   chưa hiệu chuẩn → mặc định 0,19 × videoWidth.
 * - Luật đóng băng Z: nhảy cỡ > 25%, xoay cạnh (|n_z| < 0,5), tay ra khỏi
 *   khung, tỉ lệ s/s_ref ngoài [0,4, 2,5] — mỗi luật một assert; mở lại
 *   cần 3 khung ổn định liên tiếp; X/cao vẫn đổi khi Z đóng băng.
 * - handSizePx = max 3 đoạn lòng bàn tay (GĐ1 đã làm — khóa lại ở GĐ2).
 * - Dây nối: panel có nút hiệu chuẩn + DepthTrustTracker, s_ref không lưu
 *   localStorage, panel không tạo bóng đáp thứ hai (viewport vẫn 1 cặp).
 * Chạy: npx tsx scripts/verify-vong26-hand-depth.ts
 */
import * as fs from 'node:fs';
import {
  applyGrabDelta,
  benchPointFromHand,
  calibrateDepthReference,
  classifyFingerPose,
  clampHandDelta,
  clampReleaseVelocity,
  computePinchRatio,
  DEFAULT_HAND_SIZE_REF_RATIO,
  depthFromHandSize,
  DepthTrustTracker,
  HAND_CALIBRATION_FRAMES,
  HAND_DEPTH_DEADZONE,
  HAND_LANDMARK_CONNECTIONS,
  HandIntentMachine,
  HandVelocityTracker,
  handSizePx,
  heightFromImageY,
  landmarkToBench,
  palmLandmarksInFrame,
  palmNormalAbsZ,
  releaseDrift,
} from '../src/hand-tracking/handMath';
import type {
  BenchPoint,
  FingerPose,
  HandIntentEmission,
  Landmark,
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

// --- Bàn tay tổng hợp -------------------------------------------------------
// Lòng bàn tay |0−9| = sizePx (mặc định 140 px ≈ tay ở gần hơn s_ref một chút).
// Ngón duỗi: |đầu − MCP| ≈ 0,16 > 0,5×|0−9|; ngón cái duỗi |4−9| ≈ 0,19.
// Nắm đấm: các đầu ngón cuộn sát lòng bàn tay; tỉ lệ chụm |4−8|/|0−9| ≈
// 0,14 < 0,30 — đúng cái bẫy của code Vòng 2 (chỉ đo |4−8|).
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
  const dy = sizePx / 480; // sy = dy × 480 = sizePx (|0−9| theo pixel)
  const p = (x: number, y: number, z = 0): Landmark => ({ x, y, z });
  const lm: Landmark[] = new Array(21);
  lm[0] = p(cx, cy + dy);
  lm[1] = p(cx - 0.05, cy + dy * 0.8);
  lm[2] = p(cx - 0.09, cy + dy * 0.55);
  lm[3] = p(cx - 0.13, cy + dy * 0.3);
  lm[4] =
    pose === 'pinch'
      ? p(cx - 0.045, cy - 0.13) // đầu ngón cái chạm đầu ngón trỏ
      : pose === 'fist'
        ? p(cx - 0.02, cy + 0.05) // ngón cái ép vào lòng bàn tay
        : p(cx - 0.19, cy + 0.04); // duỗi
  lm[5] = p(cx - 0.03, cy + 0.02);
  lm[6] = p(cx - 0.035, cy - 0.03);
  lm[7] = p(cx - 0.04, cy - 0.08);
  lm[8] =
    pose === 'fist'
      ? p(cx - 0.02, cy + 0.01) // cuộn
      : p(cx - 0.045, cy - 0.13); // duỗi (pinch: trùng ngón cái)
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

const VW = 640;
const VH = 480;
const S_REF = DEFAULT_HAND_SIZE_REF_RATIO * VW; // 121,6 px
const P0: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
const P1: BenchPoint = { x: 0.05, z: 0.02, heightM: 0.12 }; // dời ~54 mm
const P2: BenchPoint = { x: 0.15, z: -0.06, heightM: 0.14 }; // dời tiếp ~128 mm trong cửa sổ xác nhận (V52 G12)

// --- 1. Cỡ tay tính bằng pixel (bỏ hypot chuẩn hoá cũ bị méo tỉ lệ) --------
console.log('1. handSizePx (pixel, đúng tỉ lệ khung hình)');
{
  const hand = mkHand({ sizePx: 140 });
  const s = handSizePx(hand, VW, VH);
  check('cỡ tay 140 px đo đúng (±1 px)', Math.abs(s - 140) <= 1, `s=${s}`);
  check('cùng tay, video 320×240 → cỡ một nửa', Math.abs(handSizePx(hand, 320, 240) - 70) <= 1, `s=${handSizePx(hand, 320, 240)}`);
  const flat: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const wide: Landmark[] = flat.map((lm) => ({ ...lm }));
  wide[9] = { x: 0.7, y: 0.5, z: 0 };
  const tall: Landmark[] = flat.map((lm) => ({ ...lm }));
  tall[9] = { x: 0.5, y: 0.7, z: 0 };
  // dx = 0,2 → 128 px; dy = 0,2 → 96 px — hypot chuẩn hoá cũ cho cả hai = 0,2.
  check('dx 0,2 → 128 px, dy 0,2 → 96 px (không méo tỉ lệ)', Math.abs(handSizePx(wide, VW, VH) - 128) <= 1 && Math.abs(handSizePx(tall, VW, VH) - 96) <= 1);
  check('thiếu landmark → NaN (không bịa số)', Number.isNaN(handSizePx(null, VW, VH)));
}

// --- 2. Tách trục: y → cao, cỡ → Z, x → X -----------------------------------
console.log('2. benchPointFromHand (mapping mới, Q1 đã chốt — ĐỔI)');
{
  const base = benchPointFromHand({ x: 0.5, y: 0.5, z: 0 }, 140, S_REF, 0);
  check('tay giữa khung, cỡ 140 px → x=0, cao=0,175 m', approx(base.x, 0) && approx(base.heightM, 0.175));
  check('Z từ log cỡ tay: −ln(140/121,6)×0,63 ≈ −0,089 m (V49: lật dấu D0(b) — tay to hơn → Z− sâu)', approx(base.z, -Math.log(140 / S_REF) * 0.63, 1e-6), `z=${base.z}`);
  // Chỉ đổi y → chỉ cao đổi.
  const up = benchPointFromHand({ x: 0.5, y: 0.3, z: 0 }, 140, S_REF, 0);
  check('tay lên (y 0,5→0,3): chỉ cao đổi → 0,35 m', approx(up.heightM, 0.35) && approx(up.x, base.x) && approx(up.z, base.z, 1e-9), `up=${JSON.stringify(up)}`);
  const down = benchPointFromHand({ x: 0.5, y: 0.7, z: 0 }, 140, S_REF, 0);
  check('tay xuống y=0,7: cao = 0 m (chạm bàn)', approx(down.heightM, 0) && approx(down.z, base.z, 1e-9));
  check('tay xuống y=0,9: cao kẹp 0 m, không âm', approx(benchPointFromHand({ x: 0.5, y: 0.9, z: 0 }, 140, S_REF, 0).heightM, 0));
  // Chỉ đổi cỡ → chỉ Z đổi.
  const near = benchPointFromHand({ x: 0.5, y: 0.5, z: 0 }, 200, S_REF, 0);
  check('tay lại gần (cỡ 140→200 px): chỉ Z đổi → −0,314 m (V49: lật dấu)', approx(near.z, -Math.log(200 / S_REF) * 0.63, 1e-6) && approx(near.heightM, base.heightM) && approx(near.x, base.x));
  const far = benchPointFromHand({ x: 0.5, y: 0.5, z: 0 }, 80, S_REF, 0);
  check('tay ra xa (cỡ 140→80 px): Z → +0,264 m (V49: lật dấu)', approx(far.z, -Math.log(80 / S_REF) * 0.63, 1e-6));
  // Chỉ đổi x → chỉ X đổi (gương: x ảnh tăng → X bàn giảm).
  const left = benchPointFromHand({ x: 0.4, y: 0.5, z: 0 }, 140, S_REF, 0);
  check('tay sang trái ảnh (x 0,5→0,4): X bàn +0,24 m (soi gương; V46: giới hạn tay 1,20 m)', approx(left.x, 0.24) && approx(left.heightM, base.heightM) && approx(left.z, base.z, 1e-9));
  // Vùng chết Z + kẹp Z.
  check('vùng chết Z: |ln(s/s_ref)| < 0,05 → giữ Z cũ', depthFromHandSize(125, S_REF, 0.1) === 0.1, `z=${depthFromHandSize(125, S_REF, 0.1)}`);
  check('vùng chết Z: đúng ngưỡng 0,05 vẫn đổi', depthFromHandSize(S_REF * Math.exp(0.06), S_REF, 0.1) !== 0.1);
  check('Z kẹp −0,4875 m khi tay rất gần (V49: lật dấu — gần = sâu)', approx(depthFromHandSize(1000, S_REF, 0), -0.4875));
  check('Z kẹp +0,4875 m khi tay rất xa (V49: lật dấu — xa = ra trước)', approx(depthFromHandSize(10, S_REF, 0), 0.4875));
  check('s/s_ref không hợp lệ → giữ Z cũ', depthFromHandSize(0, S_REF, 0.2) === 0.2 && depthFromHandSize(100, 0, 0.2) === 0.2);
  check('heightFromImageY: y=0,5 → 0,175; y=0,3 → 0,35; y=0,7 → 0', approx(heightFromImageY(0.5), 0.175) && approx(heightFromImageY(0.3), 0.35) && approx(heightFromImageY(0.7), 0));
  check('HAND_DEPTH_DEADZONE = 0,05 (Vòng 26 §2.4)', HAND_DEPTH_DEADZONE === 0.05);
}

// --- 3. Mapping cũ giữ lại nhưng không còn dùng ------------------------------
console.log('3. Hồi quy mapping cũ (deprecated)');
{
  const oldPt = landmarkToBench({ x: 0.5, y: 0.3, z: 0 }, 0.2);
  const newPt = benchPointFromHand({ x: 0.5, y: 0.3, z: 0 }, 96, S_REF, 0);
  check('mapping mới khác mapping cũ (trục đã đổi chỗ)', newPt.heightM !== oldPt.heightM && newPt.z !== oldPt.z, `old=${JSON.stringify(oldPt)} new=${JSON.stringify(newPt)}`);
  check('mapping cũ: tay lên (y=0,3) vẫn cho cao 0,2 m từ cỡ (sai trực giác — giữ để suite cũ xanh)', approx(oldPt.heightM, 0.2));
}

// --- 4. Grab delta ------------------------------------------------------------
console.log('4. applyGrabDelta (Vòng 26 §2.5)');
{
  const anchorHand: BenchPoint = { x: 0.1, z: -0.1, heightM: 0.1 };
  const anchorObj: [number, number, number] = [0.3, 0.05, 0.2];
  const current: BenchPoint = { x: 0.15, z: 0.0, heightM: 0.2 };
  const target = applyGrabDelta(anchorHand, anchorObj, current);
  check('vật theo đúng delta tay: [0,35, 0,15, 0,3]', approx(target[0], 0.35) && approx(target[1], 0.15) && approx(target[2], 0.3), `target=${JSON.stringify(target)}`);
  check('vật KHÔNG nhảy tâm về tay (tâm tay hiện tại là [0,15, 0,2, 0])', !(approx(target[0], 0.15) && approx(target[1], 0.2) && approx(target[2], 0)));
  check('delta 0 → vật đứng yên tại chỗ', (() => {
    const t = applyGrabDelta(anchorHand, anchorObj, anchorHand);
    return approx(t[0], 0.3) && approx(t[1], 0.05) && approx(t[2], 0.2);
  })());
  const d = clampHandDelta(0.5, 0.3, -0.4, 33);
  // 13/12/2026 (lệnh user: tốc độ tay): kẹp XZ 2,0 m/s, cao 1,0 m/s → 33 ms: 0,066/0,033.
  check('kẹp tốc độ tay 33 ms (13/12/2026: XZ 2,0 m/s): |dx| ≤ 0,066, |dy| ≤ 0,033, |dz| ≤ 0,066', Math.abs(d.dx) <= 0.066 + 1e-9 && Math.abs(d.dy) <= 0.033 + 1e-9 && Math.abs(d.dz) <= 0.066 + 1e-9, `d=${JSON.stringify(d)}`);
}

// --- 5. Phân loại ngón G2 vs G4 ----------------------------------------------
console.log('5. classifyFingerPose (G2 chụm vs G4 nắm)');
{
  const open = mkHand({ pose: 'open' });
  const pinch = mkHand({ pose: 'pinch' });
  const fist = mkHand({ pose: 'fist' });
  check("tay mở → 'open'", classifyFingerPose(open) === 'open');
  check("chụm (trỏ+cái, 3 ngón kia xòe) → 'pinch'", classifyFingerPose(pinch) === 'pinch');
  check("nắm đấm → 'fist'", classifyFingerPose(fist) === 'fist');
  const fistRatio = computePinchRatio(fist);
  check('bẫy Vòng 2: tỉ lệ chụm của nắm đấm vẫn < 0,30 (code cũ sẽ cầm nhầm)', fistRatio < 0.3, `ratio=${fistRatio.toFixed(3)}`);
  check("thiếu landmark → 'other' (không đoán)", classifyFingerPose(null) === 'other' && classifyFingerPose(mkHand({}).slice(0, 20)) === 'other');
  check('khung xương 21 cặp nối, chỉ số 0..20 hợp lệ', HAND_LANDMARK_CONNECTIONS.length === 21 && HAND_LANDMARK_CONNECTIONS.every(([a, b]) => a >= 0 && a < 21 && b >= 0 && b < 21));
}

// --- 6. Vận tốc buông + trôi ---------------------------------------------------
console.log('6. Vận tốc buông (Vòng 26 §2.6)');
{
  const tr = new HandVelocityTracker();
  tr.add({ x: 0, z: 0, heightM: 0.1 }, 0);
  tr.add({ x: 0.1, z: 0, heightM: 0.1 }, 100); // vx tức thời 1,0 m/s
  const v1 = tr.velocity();
  check('EMA sau 1 bước: vx = 0,35×1,0 = 0,35 m/s (±10%)', Math.abs(v1.x - 0.35) <= 0.035, `vx=${v1.x}`);
  tr.add({ x: 0.2, z: 0, heightM: 0.1 }, 200); // vx tức thời 1,0 m/s nữa
  const v2 = tr.velocity();
  check('EMA sau 2 bước: vx = 0,35 + 0,65×0,35 ≈ 0,578 m/s (±10%)', Math.abs(v2.x - 0.5775) <= 0.058, `vx=${v2.x}`);
  const cv = clampReleaseVelocity({ x: 2, y: -3, z: 0.8 });
  check('kẹp buông: vx ±0,5, vy ±1,0', cv.x === 0.5 && cv.y === -1 && cv.z === 0.5, `v=${JSON.stringify(cv)}`);
  const gentle = releaseDrift(0.05, 0, 0.2, 0, 9.80665);
  check('buông nhẹ 0,05 m/s từ 0,2 m: trôi ≤ 1 cm', Math.abs(gentle.driftX) <= 0.01, `drift=${gentle.driftX.toFixed(4)} m`);
  const flick = releaseDrift(0.5, 0, 0.35, 0, 9.80665);
  check('vẩy mạnh 0,5 m/s từ 0,35 m (Trái Đất): trôi ≤ 7 cm', Math.abs(flick.driftX) <= 0.07, `drift=${flick.driftX.toFixed(4)} m`);
  const moon = releaseDrift(0.5, 0, 0.35, 0, 1.62);
  check('vẩy mạnh 0,5 m/s từ 0,35 m (Mặt Trăng): trôi ≤ 8 cm', Math.abs(moon.driftX) <= 0.08, `drift=${moon.driftX.toFixed(4)} m`);
  const still = releaseDrift(0, 0, 0.2, 0, 9.80665);
  check('buông vận tốc 0: không trôi', approx(still.driftX, 0) && approx(still.driftZ, 0));
}

// --- 7. Máy trạng thái ý định --------------------------------------------------
console.log('7. HandIntentMachine (lộ trình §3.3)');
{
  type Step = { t: number; hand: boolean; pose: FingerPose; ratio: number; point: BenchPoint };
  const run = (steps: Step[]) => {
    const m = new HandIntentMachine();
    const emits: Array<HandIntentEmission & { at: number }> = [];
    for (const s of steps) {
      const r = m.update({ hasHand: s.hand, pose: s.pose, pinchRatio: s.ratio, point: s.point, nowMs: s.t });
      for (const e of r.emits) emits.push({ ...e, at: s.t });
    }
    return { m, emits };
  };
  const open = (t: number, point = P0): Step => ({ t, hand: true, pose: 'open', ratio: 0.8, point });
  const pinch = (t: number, point = P0): Step => ({ t, hand: true, pose: 'pinch', ratio: 0.2, point });
  const noHand = (t: number): Step => ({ t, hand: false, pose: 'other', ratio: NaN, point: P0 });
  const fist = (t: number, point = P0): Step => ({ t, hand: true, pose: 'fist', ratio: 0.15, point });

  // 7a. Grab sau hold 150 ms, release sau xác nhận 100 ms (có di chuyển → release).
  // Vòng 52 (G12): tay di chuyển TRONG cửa sổ xác nhận (t=500 ở P1, t=610
  // ở P2) → điểm buông = điểm CUỐI cửa sổ (P2), không phải lúc bắt đầu
  // buông (P1) — luật cũ lấy P1, đã bỏ cùng releaseStartPoint.
  const a = run([noHand(0), open(100), pinch(200), pinch(300), pinch(360), pinch(400, P1), { t: 500, hand: true, pose: 'open', ratio: 0.6, point: P1 }, { t: 610, hand: true, pose: 'open', ratio: 0.6, point: P2 }]);
  check('grab phát đúng sau hold 150 ms (t=360)', a.emits.some((e) => e.type === 'grab' && e.at === 360), `emits=${JSON.stringify(a.emits)}`);
  check('không grab sớm ở t=200/300', !a.emits.some((e) => e.type === 'grab' && e.at < 360));
  check('release phát sau xác nhận 100 ms (t=610), không phát sớm ở t=500', a.emits.some((e) => e.type === 'release' && e.at === 610) && !a.emits.some((e) => e.type === 'release' && e.at === 500));
  check('release giữ point lúc CUỐI cửa sổ xác nhận (t=610, P2), không phải lúc bắt đầu buông (P1) (V52 G12)', (() => {
    const r = a.emits.find((e) => e.type === 'release');
    return !!r && approx(r.point.x, P2.x) && approx(r.point.z, P2.z) && !approx(r.point.x, P1.x);
  })());

  // 7b. Chụm 160 ms (đã grab ở t=360) rồi buông → release, KHÔNG tap
  // (V47/G9: sau khi đã grab thì buông luôn là 'release'; nhánh 'tap' cũ
  // đo từ lúc bắt đầu buông nên chụm ngắn + đứng yên bị phát thành 'tap'
  // mà không xóa grab/holding — vật "dính ma").
  const b = run([noHand(0), open(100), pinch(200), pinch(360), { t: 400, hand: true, pose: 'open', ratio: 0.6, point: P0 }, { t: 510, hand: true, pose: 'open', ratio: 0.6, point: P0 }]);
  check('chụm 160 ms rồi buông (đã grab) → release ở t=510, không tap (G9 V47)', b.emits.some((e) => e.type === 'release' && e.at === 510) && !b.emits.some((e) => e.type === 'tap'));

  // 7c. Buông chưa đủ 100 ms rồi chụm lại → xác nhận reset, không buông nhầm.
  // 13/12/2026 (master): chụm lại giữ > 80 ms hủy đồng hồ buông bắt buộc
  // (G12 V52) → release ở cuối cửa sổ xác nhận lần hai t=810, không phải
  // t=700 cộng dồn qua lần cầm lại.
  const c = run([noHand(0), open(100), pinch(200), pinch(360), { t: 500, hand: true, pose: 'open', ratio: 0.6, point: P1 }, pinch(550, P1), { t: 700, hand: true, pose: 'open', ratio: 0.6, point: P1 }, { t: 750, hand: true, pose: 'open', ratio: 0.6, point: P1 }, { t: 810, hand: true, pose: 'open', ratio: 0.6, point: P1 }]);
  check('buông gián đoạn: chỉ 1 release, đúng t=810 (chụm lại > 80 ms hủy đồng hồ bắt buộc, G12)', c.emits.filter((e) => e.type === 'release').length === 1 && c.emits.some((e) => e.type === 'release' && e.at === 810), `emits=${JSON.stringify(c.emits)}`);

  // 7d. Nắm đấm không bao giờ cầm (dù tỉ lệ chụm < 0,30).
  const d = run([noHand(0), fist(100), fist(300), fist(600)]);
  check('nắm đấm 500 ms: không phát grab', d.emits.length === 0 && d.m.current === 'hover', `state=${d.m.current}`);

  // 7e. Nắm tay trong lúc cầm 100 ms → place (đặt xuống nhẹ, G4).
  const e = run([noHand(0), open(100), pinch(200), pinch(360), fist(400, P1), fist(450, P1), fist(510, P1)]);
  check('nắm trong lúc cầm 110 ms → place (t=510)', e.emits.some((x) => x.type === 'place' && x.at === 510), `emits=${JSON.stringify(e.emits)}`);
  check('place xong về hover, không còn dragging', e.m.current === 'hover');

  // 7f. Mất tay: quay lại trong grace 300 ms → tiếp tục; quá grace → tracking-lost.
  const f = run([noHand(0), open(100), pinch(200), pinch(360), noHand(400), noHand(500), pinch(600, P1)]);
  check('mất tay 200 ms rồi quay lại: tiếp tục dragging, không buông', f.emits.length === 1 && f.m.current === 'dragging', `state=${f.m.current} emits=${JSON.stringify(f.emits)}`);
  const g = run([noHand(0), open(100), pinch(200), pinch(360), noHand(400), noHand(500), noHand(650), noHand(710)]);
  check('mất tay quá 300 ms: tracking-lost đúng t=710, về idle', g.emits.some((x) => x.type === 'tracking-lost' && x.at === 710) && g.m.current === 'idle', `emits=${JSON.stringify(g.emits)}`);
  check('tracking-lost giữ point cuối (không lơ lửng tại chỗ khác)', (() => {
    const t = g.emits.find((x) => x.type === 'tracking-lost');
    return !!t && approx(t.point.x, P0.x) && approx(t.point.heightM, P0.heightM);
  })());
  check('chưa quá grace (t=650) thì chưa buông', !g.emits.some((x) => x.type === 'tracking-lost' && x.at < 710));

  // 7g. Mất tay khi chưa cầm → về idle, không phát gì.
  const h = run([noHand(0), open(100), noHand(200)]);
  check('mất tay lúc chưa cầm: về idle, không phát sự kiện', h.emits.length === 0 && h.m.current === 'idle');
  // 7h. Chụm < 150 ms rồi buông → không cầm (như Vòng 2).
  const i = run([noHand(0), open(100), pinch(200), { t: 250, hand: true, pose: 'open', ratio: 0.6, point: P0 }]);
  check('chụm 50 ms rồi buông: không phát grab', i.emits.length === 0 && i.m.current === 'hover');
}

// --- 8. Dây nối + i18n (kiểm tĩnh trên source) ---------------------------------
console.log('8. Dây nối GĐ1 (panel → App → viewport) + i18n');
{
  const panel = fs.readFileSync(new URL('../src/components/hand-tracking/HandCameraPanel.tsx', import.meta.url), 'utf8');
  const app = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const hs = fs.readFileSync(new URL('../src/hand-tracking/handSession.ts', import.meta.url), 'utf8');
  const viewport = fs.readFileSync(new URL('../src/three-runtime/LabViewport3D.tsx', import.meta.url), 'utf8');
  const vi = fs.readFileSync(new URL('../src/i18n/vi.ts', import.meta.url), 'utf8');
  const en = fs.readFileSync(new URL('../src/i18n/en.ts', import.meta.url), 'utf8');
  check("panel dispatch 'openlab:hand-cursor' mỗi khung hình", panel.includes("openlab:hand-cursor"));
  check("panel dùng mapper mới benchPointFromHand (không dùng landmarkToBench)", panel.includes('benchPointFromHand') && !panel.includes('landmarkToBench'));
  check("panel dùng máy trạng thái ý định HandIntentMachine", panel.includes('HandIntentMachine'));
  check("panel phân loại ngón classifyFingerPose", panel.includes('classifyFingerPose'));
  check("panel gửi vận tốc kèm sự kiện release", panel.includes("velocity: st.velocity.velocity()"));
  check("panel unmount giữa lúc cầm → 'tracking-lost'", panel.includes("type: 'tracking-lost'") && panel.includes('controller.stop()'));
  check("App xử lý 'place' + 'tracking-lost' (buông vận tốc 0)", app.includes("e.type === 'place'") && app.includes("e.type === 'tracking-lost'"));
  check("App dispatch 'openlab:hand-grab-state' khi cầm/buông", app.includes("openlab:hand-grab-state"));
  check('App dùng grab delta (applyGrabDelta + grabAnchor) (Vòng 32: reducer trong handSession.ts)', hs.includes('applyGrabDelta') && hs.includes('grabAnchor'));
  check("App giữ đường verdict ống đong 'openlab:cylinder-drop-check'", app.includes("openlab:cylinder-drop-check"));
  check("viewport nghe 'openlab:hand-cursor' + 'openlab:hand-grab-state'", viewport.includes("openlab:hand-cursor") && viewport.includes("openlab:hand-grab-state"));
  check('viewport có tay ảo (handAvatarRef, 21 khớp)', viewport.includes('handAvatarRef') && viewport.includes('for (let i = 0; i < 21; i++)'));
  check('viewport có bóng đáp (ghostDisc + ghostLine, hiện khi cao > 5 cm)', viewport.includes('ghostDisc') && viewport.includes('ghostLine') && viewport.includes('heightM > 0.05'));
  check('viewport đổi màu tay ảo cam khi cầm (0xf59e0b) / xanh khi chưa cầm', viewport.includes('0xf59e0b') && viewport.includes('0x38bdf8'));
  check('settle loop bỏ qua vật đang cầm bằng tay', viewport.includes('handHeldRef.current === inst.instanceId'));
  check('viewport dùng khung xương chung HAND_LANDMARK_CONNECTIONS', viewport.includes('HAND_LANDMARK_CONNECTIONS'));
  const keys = ['handHolding', 'handHover', 'handNoHand', 'handLost', 'handOneHandOnly'];
  for (const k of keys) {
    check(`i18n key layout.${k} có ở cả vi + en`, vi.includes(`${k}:`) && en.includes(`${k}:`));
  }
  check("panel dùng key i18n layout.hand* (không hardcode chuỗi trạng thái)", panel.includes("layout.handHolding") && panel.includes("layout.handLost") && panel.includes("layout.handOneHandOnly"));
}

// --- 9. GĐ2 — Hiệu chuẩn + luật đóng băng Z ----------------------------------
console.log('9. GĐ2: calibrateDepthReference + DepthTrustTracker + freezeZ');
{
  // 9a. Hiệu chuẩn: trung vị 15 mẫu, kháng 1–2 outlier.
  const samples = [118, 120, 121, 119, 120, 122, 120, 119, 121, 120, 118, 120, 121, 200, 60];
  const cal = calibrateDepthReference(samples);
  check('hiệu chuẩn 15 mẫu (2 outlier 200/60): s_ref = trung vị 120', cal.ok && cal.sRef === 120 && cal.stable, `cal=${JSON.stringify(cal)}`);
  check('hiệu chuẩn trả đúng sampleCount = 15', cal.sampleCount === 15);
  check('HAND_CALIBRATION_FRAMES = 15', HAND_CALIBRATION_FRAMES === 15);
  // 9b. Tay không ổn định → từ chối, giữ s_ref cũ (sRef null).
  const shaky = [100, 110, 120, 130, 140, 150, 100, 110, 120, 130, 140, 150, 100, 110, 120];
  const rej = calibrateDepthReference(shaky);
  check('tay không ổn định (độ lệch robust > 5%): từ chối, sRef null', !rej.ok && rej.sRef === null && !rej.stable, `cal=${JSON.stringify(rej)}`);
  // 9c. Chưa đủ 15 mẫu → không hiệu chuẩn.
  const few = calibrateDepthReference([120, 121, 119]);
  check('chưa đủ 15 mẫu → không hiệu chuẩn (sampleCount = 3)', !few.ok && few.sRef === null && few.sampleCount === 3);
  // 9d. Bấm lại → s_ref mới thay số cũ.
  const cal2 = calibrateDepthReference(Array(15).fill(150));
  check('hiệu chuẩn lại với tay khác: s_ref mới 150 (thay số cũ 120)', cal2.ok && cal2.sRef === 150);
  // 9e. Chưa hiệu chuẩn → mặc định 0,19 × videoWidth.
  check('mặc định chưa hiệu chuẩn: 0,19 × 640 = 121,6 px', Math.abs(DEFAULT_HAND_SIZE_REF_RATIO * VW - 121.6) < 1e-9);

  // 9f. handSizePx = max 3 đoạn lòng bàn tay (GĐ1 đã làm — khóa lại ở GĐ2).
  const flatHand: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  flatHand[9] = { x: 0.55, y: 0.5, z: 0 }; // |0−9| = 32 px
  flatHand[5] = { x: 0.5, y: 0.3, z: 0 }; // |0−5| = 96 px
  check('handSizePx lấy max 3 đoạn: |0−5| = 96 px thắng |0−9| = 32 px', Math.abs(handSizePx(flatHand, VW, VH) - 96) <= 1, `s=${handSizePx(flatHand, VW, VH)}`);

  // 9g. Pháp tuyến lòng bàn tay: hướng về camera → |n_z| ≈ 1; xoay cạnh → ≈ 0.
  const openHand = mkHand({});
  check('lòng bàn tay hướng camera: |n_z| ≈ 1 (tin được)', Math.abs(palmNormalAbsZ(openHand) - 1) < 1e-9, `nz=${palmNormalAbsZ(openHand)}`);
  const edgeHand = mkHand({});
  edgeHand[0] = { x: 0.5, y: 0.7, z: 0 };
  edgeHand[5] = { x: 0.5, y: 0.55, z: 0.1 };
  edgeHand[17] = { x: 0.5, y: 0.55, z: -0.1 };
  check('lòng bàn tay xoay cạnh: |n_z| ≈ 0 (không tin)', palmNormalAbsZ(edgeHand) < 0.5, `nz=${palmNormalAbsZ(edgeHand)}`);
  const degenerate: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  check('3 điểm thẳng hàng (tích chéo ≈ 0): |n_z| = NaN (không đoán)', Number.isNaN(palmNormalAbsZ(degenerate)));
  check('thiếu landmark: |n_z| = NaN', Number.isNaN(palmNormalAbsZ(null)));

  // 9h. Tay trong khung hình: 5 landmark lòng bàn tay trong [0,05, 0,95].
  check('tay giữa khung: palmLandmarksInFrame = true', palmLandmarksInFrame(openHand));
  const outX = mkHand({});
  outX[9] = { x: 0.02, y: 0.5, z: 0 };
  check('lm9 ra ngoài lề trái (x=0,02): inFrame = false', !palmLandmarksInFrame(outX));
  const outY = mkHand({});
  outY[0] = { x: 0.5, y: 0.98, z: 0 };
  check('cổ tay ra ngoài lề dưới (y=0,98): inFrame = false', !palmLandmarksInFrame(outY));
  check('thiếu landmark: inFrame = false', !palmLandmarksInFrame(null));

  // 9i. DepthTrustTracker: nhảy cỡ, xoay cạnh, ra khỏi khung, ngoài dải tỉ lệ.
  // V47: update() trả { trusted, reason } (tách lý do) — helper lấy .trusted.
  const upd = (tr: DepthTrustTracker, s: number, nz = 1, inFrame = true, sRef = S_REF) =>
    tr.update({ s, sRef, palmNormalAbsZ: nz, inFrame }).trusted;
  const t1 = new DepthTrustTracker();
  check('tay ổn định: tin Z (3 khung liên tiếp)', upd(t1, 120) && upd(t1, 121) && upd(t1, 119) && !t1.isFrozen);
  const t2 = new DepthTrustTracker();
  upd(t2, 120);
  check('nhảy cỡ > 25% (120→160): đóng băng Z', !upd(t2, 160) && t2.isFrozen);
  check('sau nhảy (a): 1 khung ổn định mở lại ngay (V47 — không khóa 3 khung)', upd(t2, 160) && !t2.isFrozen);
  const t2b = new DepthTrustTracker();
  upd(t2b, 120);
  const r2b = t2b.update({ s: 160, sRef: S_REF, palmNormalAbsZ: 1, inFrame: true });
  check('nhảy cỡ: lý do đóng băng là jump (V47 tách lý do)', r2b.trusted === false && r2b.reason === 'jump');
  const t3 = new DepthTrustTracker();
  upd(t3, 120);
  check('xoay cạnh (|n_z|=0,3): đóng băng Z', !upd(t3, 120, 0.3) && t3.isFrozen);
  check('xoay cạnh xong: cần 3 khung ổn định mới mở lại', !upd(t3, 120, 1) && !upd(t3, 120, 1) && upd(t3, 120, 1) && !t3.isFrozen);
  const t4 = new DepthTrustTracker();
  upd(t4, 120);
  check('tay ra khỏi khung: đóng băng Z', !upd(t4, 120, 1, false) && t4.isFrozen);
  check('tay quay lại khung: 3 khung ổn định mới mở lại', !upd(t4, 120, 1, true) && !upd(t4, 120, 1, true) && upd(t4, 120, 1, true));
  // Tỉ lệ ngoài dải: leo/hạ dần từng bước ≤ 25% để chỉ tỉ lệ (không phải
  // nhảy cỡ) gây đóng băng — nhảy đúng 25% vẫn tin (ngưỡng ≤ 0,25).
  const t5 = new DepthTrustTracker();
  check('leo dần s lên 310 (mỗi bước ≤ 25%): chỉ tỉ lệ > 2,5 mới đóng băng', (() => {
    const ok = upd(t5, 120) && upd(t5, 150) && upd(t5, 187.5) && upd(t5, 234) && upd(t5, 292);
    return ok && !upd(t5, 310) && t5.isFrozen;
  })());
  const t6 = new DepthTrustTracker();
  check('hạ dần s xuống 40 (mỗi bước ≤ 25%): chỉ tỉ lệ < 0,4 mới đóng băng', (() => {
    const ok = upd(t6, 120) && upd(t6, 96) && upd(t6, 76.8) && upd(t6, 61.4) && upd(t6, 49.1);
    return ok && !upd(t6, 40) && t6.isFrozen;
  })());
  const t7a = new DepthTrustTracker();
  check('tỉ lệ đúng biên trên 2,5: vẫn tin', upd(t7a, S_REF * 2.5));
  const t7b = new DepthTrustTracker();
  check('tỉ lệ đúng biên dưới 0,4: vẫn tin', upd(t7b, S_REF * 0.4));
  const t8 = new DepthTrustTracker();
  const r8 = t8.update({ s: NaN, sRef: S_REF, palmNormalAbsZ: 1, inFrame: true });
  check('s = NaN: không tin, đóng băng, lý do invalid (V47 tách lý do)', r8.trusted === false && r8.reason === 'invalid' && t8.isFrozen);
  check('sau NaN (e): 1 khung ổn định mở lại ngay (V47 — không khóa 3 khung)', upd(t8, 120) && !t8.isFrozen);
  const t9 = new DepthTrustTracker();
  upd(t9, 120);
  upd(t9, 200);
  t9.reset();
  check('reset() sau đóng băng: khung sau tin ngay (không nhớ s cũ)', upd(t9, 200) && !t9.isFrozen);

  // 9j. benchPointFromHand freezeZ: Z giữ nguyên, X/cao vẫn đổi.
  const frozen = benchPointFromHand({ x: 0.4, y: 0.5, z: 0 }, 200, S_REF, 0.1, true);
  check('freezeZ: Z giữ 0,1 m, X = 0,24 m (V46: giới hạn tay 1,20 m), cao = 0,175 m vẫn đổi', approx(frozen.z, 0.1) && approx(frozen.x, 0.24) && approx(frozen.heightM, 0.175), `p=${JSON.stringify(frozen)}`);
  const unfrozen = benchPointFromHand({ x: 0.4, y: 0.5, z: 0 }, 200, S_REF, 0.1, false);
  check('không freeze: Z từ log cỡ tay ≈ −0,314 m (V49: lật dấu)', approx(unfrozen.z, -Math.log(200 / S_REF) * 0.63, 1e-6) && approx(unfrozen.x, 0.24));
  check('mặc định freezeZ = false (lời gọi 4 tham số như GĐ1)', approx(benchPointFromHand({ x: 0.5, y: 0.5, z: 0 }, 140, S_REF, 0).z, -Math.log(140 / S_REF) * 0.63, 1e-6));

  // 9k. Dây nối GĐ2 (kiểm tĩnh trên source) + bóng đáp không trùng.
  const panel2 = fs.readFileSync(new URL('../src/components/hand-tracking/HandCameraPanel.tsx', import.meta.url), 'utf8');
  const viewport2 = fs.readFileSync(new URL('../src/three-runtime/LabViewport3D.tsx', import.meta.url), 'utf8');
  const vi2 = fs.readFileSync(new URL('../src/i18n/vi.ts', import.meta.url), 'utf8');
  const en2 = fs.readFileSync(new URL('../src/i18n/en.ts', import.meta.url), 'utf8');
  check('panel có nút hiệu chuẩn (startCalibration + khóa khi đang thu/chưa thấy tay)', panel2.includes('startCalibration') && panel2.includes('disabled={calibrating || !handSeen}'));
  check('panel thu 15 mẫu + dùng calibrateDepthReference', panel2.includes('HAND_CALIBRATION_FRAMES') && panel2.includes('calibrateDepthReference(st.calib.samples)'));
  check('panel dùng s_ref hiệu chuẩn, mặc định 0,19 × videoWidth khi chưa hiệu chuẩn', panel2.includes('st.sRef ?? DEFAULT_HAND_SIZE_REF_RATIO'));
  check('panel dùng DepthTrustTracker + palmNormalAbsZ + palmLandmarksInFrame', panel2.includes('DepthTrustTracker') && panel2.includes('palmNormalAbsZ(lm)') && panel2.includes('palmLandmarksInFrame(lm)'));
  // GĐ3: trackHand nhận slot (slotA/slotB) nên lời gọi dùng slot.lastZ thay
  // cho st.lastZ, reset gọi cho cả 2 slot — hành vi freezeZ không đổi
  // (check toán §9j vẫn xanh; panel truyền !trust.trusted — V47: update()
  // trả { trusted, reason } nên lời gọi thêm opts dính kệ + overridable).
  check('panel truyền freezeZ vào benchPointFromHand khi Z không tin', panel2.includes('benchPointFromHand(lm9, sizePx, sRef, slot.lastZ, !trust.trusted'));
  check('panel reset luật đóng băng + hủy hiệu chuẩn khi mất tay', panel2.includes('slotA.depthTrust.reset()') && panel2.includes('slotB.depthTrust.reset()') && panel2.includes("layout.handCalibLost"));
  check('panel KHÔNG lưu s_ref ra localStorage (không có khóa lưu s_ref)', !panel2.includes('hand_sref') && !panel2.includes('handSRef'));
  check('panel KHÔNG tạo bóng đáp thứ hai (không chứa ghostDisc)', !panel2.includes('ghostDisc'));
  check('viewport chỉ có 1 cặp bóng đáp (ghostDisc ×7 gồm dòng opacity fine GĐ1 14/12/2026, ghostLine ×6 trong source)', viewport2.split('ghostDisc').length - 1 === 7 && viewport2.split('ghostLine').length - 1 === 6);
  // Vòng 52: đĩa ma KHÔNG còn đặt từ điểm con trỏ tay (p.x) — đặt từ
  // ĐÍCH VẬT (tx/tz qua heldVisualTarget) lúc cầm, và từ điểm đáp dự
  // đoán (dropGhost.landing) lúc rơi; tay chỉ còn dẫn vật qua neo.
  // Vòng 58 đòn 1: cao độ đĩa qua handGhostDiscWorldY(landing[1]) thay
  // cho mặt bàn cố định (BENCH_SURFACE_Y + 0.003) — check theo dạng code
  // hiện tại: 2 lần position.set (nhánh cầm tx/tz qua handGhostLandingYM,
  // nhánh rơi dropGhost.landing), không còn literal mặt bàn cố định.
  const ghostSets = [...viewport2.matchAll(/handAvatar\.ghostDisc\.position\.set\(/g)].map((m) => viewport2.slice(m.index ?? 0, (m.index ?? 0) + 500));
  check(
    'bóng đáp đặt từ đích vật (tx/tz) lúc cầm + điểm đáp (dropGhost.landing) lúc rơi, không từ điểm tay thô (V52)',
    ghostSets.length === 2 &&
      ghostSets[0].includes('tx,') &&
      ghostSets[0].includes('handGhostLandingYM({') &&
      ghostSets[1].includes('dropGhost.landing[0]') &&
      ghostSets[1].includes('handGhostDiscWorldY(dropGhost.landing[1], BENCH_SURFACE_Y)') &&
      ghostSets[1].includes('dropGhost.landing[2]') &&
      !viewport2.includes('handAvatar.ghostDisc.position.set(p.x') &&
      !viewport2.includes('ghostDisc.position.set(tx, BENCH_SURFACE_Y + 0.003, tz)') &&
      !viewport2.includes('ghostDisc.position.set(dropGhost.landing[0], BENCH_SURFACE_Y + 0.003, dropGhost.landing[2])'),
  );
  const calibKeys = ['handCalibrate', 'handCalibrating', 'handCalibrated', 'handCalibHint', 'handCalibUnstable', 'handCalibLost'];
  for (const k of calibKeys) {
    check(`i18n key layout.${k} có ở cả vi + en`, vi2.includes(`${k}:`) && en2.includes(`${k}:`));
  }
  // Vòng 49: nút hiệu chuẩn 2 bước — key cũ layout.handCalibrated không
  // còn dùng trong panel (bước 1 → handCalibNearSaved, bước 2 →
  // handCalibTwoPointOk); key vẫn còn trong bảng i18n (kiểm ở trên).
  check('panel dùng key i18n layout.handCalib* (hint + nút 2 bước + trạng thái)', panel2.includes('layout.handCalibrate') && panel2.includes('layout.handCalibHint') && panel2.includes('layout.handCalibStep1') && panel2.includes('layout.handCalibStep2') && panel2.includes('layout.handCalibNearSaved') && panel2.includes('layout.handCalibTwoPointOk') && panel2.includes('layout.handCalibUnstable'));
}

console.log(`\nGĐ1+GĐ2 hand-depth: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
