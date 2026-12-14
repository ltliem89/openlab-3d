/**
 * Vòng 51a — TÁCH TỪ scripts/verify-vong51-xoay-khung-nhin.ts (§1+§2+§3+§5).
 *
 * Lý do tách (user duyệt 2026-12-04 ~16:52, "chia ngắn nhất có thể để
 * không chạy lại, từ đây về sau"): file gốc V51 dài >13h (chuỗi §4 lồng
 * V50 >6h + V49 ~3h45m + V48/V47/...), máy chủ khởi động lại (~2h/lần)
 * luôn giết giữa chừng; tách thành đoạn ngắn, mỗi đoạn checkpoint riêng
 * trong battery — restart chỉ mất đúng đoạn đang chạy dở.
 *
 * Đoạn này = phần NHANH của V51: §1 harness xoay khung nhìn + twist
 * (§1a–§1f, 51 check), §2 khóa hằng số + nối dây tĩnh (24 check),
 * §3 runtime (8 check), §5 khóa doc V51 + GOAL/roadmap (15 check).
 * Tổng 98 check. §4 hồi quy (chạy lại 11 script V50/V49a/V48/V47/V46/
 * V45/V44/V43/V26/V27/i18n — phần tốn >13h) nằm ở các đoạn 51b–51l,
 * mỗi đoạn 1 sub-run.
 * Tổng 12 đoạn = 98 + 11×1 = 109 check, KHỚP đúng tổng file gốc
 * (V52 khóa V51 = 109; V53 chạy V51 bỏ §4 ra đúng 98).
 *
 * Đoạn này KHÔNG chứa §4 nên KHÔNG cần cờ V51_SKIP_S4 (cờ đó chỉ có
 * nghĩa trong file gốc, để bỏ qua §4).
 *
 * Mọi check copy NGUYÊN VĂN từ file gốc (sed theo số dòng, không gõ lại):
 * không đổi ngưỡng, không bỏ check, không thay chạy lại bằng đọc state.
 * Chạy độc lập: npx tsx scripts/verify-vong51a-harness-va-khoa.ts
 * Thứ tự battery: sau các đoạn 50x, trước 51b (sort theo tên).
 * Thời gian ước tính: ~1 phút (toàn tính toán thuần + đọc file).
 * ĐÃ ĐO: 98 PASSED, 0 FAILED, exit 0 trong 5,4 giây (chủ yếu là khởi
 * động tsx) — chạy thử lúc viết đoạn, 2026-12-06.
 *
 * TRẠNG THÁI: CHƯA hoán đổi — file gốc vẫn giữ slot V51 của battery cho
 * tới khi main agent thực hiện hoán đổi (đổi tên file gốc thành lưu trữ +
 * cập nhật tổng battery + sửa tham chiếu ở V52/V53). KHÔNG tự hoán đổi.
 */
import * as fs from 'node:fs';
import {
  classifyFingerPose,
  depthFromHandSize,
  HAND_DEPTH_DEADZONE,
  HAND_ROTATE_CONFIRM_MS,
  HAND_ROTATE_DEADZONE_DEG,
  HAND_ROTATE_MAX_DEG_PER_FRAME,
  HAND_ROTATE_SIGN,
  HAND_VIEWPORT_ROTATE_CONFIRM_MS,
  HAND_VIEWPORT_ROTATE_DEADZONE,
  HAND_VIEWPORT_ROTATE_ENTER,
  HAND_VIEWPORT_ROTATE_EXIT,
  HAND_VIEWPORT_ROTATE_K_DEG_PER_S,
  HAND_VIEWPORT_ROTATE_MAX_DEG,
  HAND_VIEWPORT_ROTATE_MAX_DEG_PER_S,
  HAND_VIEWPORT_ROTATE_SIGN,
  HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS,
  HAND_VIEWPORT_ROTATE_STOP_MS,
  isGrabPinch,
  isZoomOpenPose,
  rotateAngleFromHands,
  rotateDeltaYawDeg,
  TwoHandGestureArbiter,
  TwoHandRotateTracker,
  TwoHandViewportRotateTracker,
  TwoHandZoomTracker,
} from '../src/hand-tracking/handMath';
import type { Landmark, TwoHandViewportRotateState } from '../src/hand-tracking/handMath';

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = '') {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}
function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

// ── Fixture landmark (theo mẫu V50 §1b) ─────────────────────────────────────
/**
 * Bàn tay 21 landmark: cổ tay [0] (0,5; 0,6), MCP giữa [9] (0,5; 0,5) →
 * handSize = 0,1. Ngón duỗi = đầu ngón cách MCP > 0,05; ngón cái duỗi =
 * đầu cái cách [9] > 0,06 (cùng ngưỡng classifyFingerPose).
 */
function mkLm(over: Partial<Record<number, Landmark>> = {}): Landmark[] {
  const base: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  base[0] = { x: 0.5, y: 0.6, z: 0 };
  base[9] = { x: 0.5, y: 0.5, z: 0 };
  base[5] = { x: 0.44, y: 0.5, z: 0 };
  base[13] = { x: 0.56, y: 0.5, z: 0 };
  base[17] = { x: 0.62, y: 0.5, z: 0 };
  // Mở mặc định: 5 ngón duỗi.
  base[8] = { x: 0.44, y: 0.38, z: 0 };
  base[12] = { x: 0.5, y: 0.36, z: 0 };
  base[16] = { x: 0.56, y: 0.38, z: 0 };
  base[20] = { x: 0.62, y: 0.4, z: 0 };
  base[4] = { x: 0.34, y: 0.44, z: 0 };
  for (const [k, v] of Object.entries(over)) base[Number(k)] = v;
  return base;
}
/** RNG xác định (LCG) — harness lặp lại được, không dùng Math.random. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const T0 = 1000000;
const FRAME_MS = 33; // ~30 fps

// ── Harness viewport ─────────────────────────────────────────────────────────
/**
 * Chạy 1 thử xoay khung nhìn: khung đầu P = 0 (tay đang yên — lọc One Euro
 * khởi tạo ở 0), rồi P theo `pSeries`. Trả: có vào rotating không, tổng
 * Δyaw, hướng, khung đầu tiên vào intent/rotating, delta lớn nhất/khung.
 */
function runViewportTrial(
  pSeries: number[],
  opts: { dtMs?: number; bothOpen?: boolean; trusted?: boolean } = {},
) {
  const v = new TwoHandViewportRotateTracker();
  let entered = false;
  let totalDelta = 0;
  let dir: 'left' | 'right' | null = null;
  let firstIntentFrame = -1;
  let firstRotatingFrame = -1;
  let maxDelta = 0;
  const states: TwoHandViewportRotateState[] = [];
  let last: ReturnType<TwoHandViewportRotateTracker['update']> = {
    state: 'idle',
    deltaYawDeg: 0,
    dir: null,
    atEdge: false,
    signalAbs: 0,
  };
  const dtMs = opts.dtMs ?? FRAME_MS;
  const all = [0, ...pSeries];
  all.forEach((p, i) => {
    const r = v.update({
      p,
      bothOpen: opts.bothOpen ?? true,
      trusted: opts.trusted ?? true,
      handMissing: false,
      bothMissing: false,
      allowed: true,
      nowMs: T0 + i * dtMs,
      dtMs,
    });
    states.push(r.state);
    if (r.state === 'intent' && firstIntentFrame < 0) firstIntentFrame = i;
    if (r.state === 'rotating') {
      if (firstRotatingFrame < 0) firstRotatingFrame = i;
      entered = true;
      totalDelta += r.deltaYawDeg;
      maxDelta = Math.max(maxDelta, Math.abs(r.deltaYawDeg));
      if (r.dir) dir = r.dir;
    }
    last = r;
  });
  return { entered, totalDelta, dir, states, last, firstIntentFrame, firstRotatingFrame, maxDelta, tracker: v };
}

// ── Harness twist ────────────────────────────────────────────────────────────
/**
 * Chạy 1 thử xoay VẬT: ψ (độ) theo `psiDegSeries`, 2 tay chụm suốt. Lưu ý:
 * 4 khung đầu ψ phải giữ 0 (intent 100 ms — ψ đổi trong intent bị bỏ, theo
 * mẫu tracker cũ); chỉ ψ đổi SAU khi vào rotating mới tính vào Δyaw.
 */
function runTwistTrial(psiDegSeries: number[], dtMs = FRAME_MS) {
  const t = new TwoHandRotateTracker();
  let entered = false;
  let totalDelta = 0;
  const states: string[] = [];
  let last: ReturnType<TwoHandRotateTracker['update']> = { state: 'idle', deltaYawDeg: 0 };
  psiDegSeries.forEach((psiDeg, i) => {
    const r = t.update({
      bothPinching: true,
      psiRad: (psiDeg * Math.PI) / 180,
      nowMs: T0 + i * dtMs,
      handMissing: false,
    });
    states.push(r.state);
    if (r.state === 'rotating') {
      entered = true;
      totalDelta += r.deltaYawDeg;
    }
    last = r;
  });
  return { entered, totalDelta, states, last, tracker: t };
}

// ── Harness kết hợp 3 cử chỉ (fixture F1–F10) ───────────────────────────────
interface FixtureFrame {
  span: number;
  p: number;
  psiDeg: number;
  bothOpen: boolean;
  bothPinching: boolean;
  handMissing?: boolean;
}
/** 2 khung nghỉ đầu (tay yên, span 0,2, P 0, ψ 0) để lọc One Euro khởi tạo. */
function fixtureFrames(body: FixtureFrame[]): FixtureFrame[] {
  const rest: FixtureFrame = { span: 0.2, p: 0, psiDeg: 0, bothOpen: true, bothPinching: false };
  return [rest, rest, ...body];
}
function runFixture(frames: FixtureFrame[], dtMs = FRAME_MS) {
  const z = new TwoHandZoomTracker();
  const v = new TwoHandViewportRotateTracker();
  const t = new TwoHandRotateTracker();
  let zoomFirst = -1;
  let viewportFirst = -1;
  let rotateFirst = -1;
  let zoomEntered = false;
  let viewportEntered = false;
  let rotateEntered = false;
  let viewportDir: 'left' | 'right' | null = null;
  let totalViewportDelta = 0;
  let totalRotateDelta = 0;
  frames.forEach((f, i) => {
    const nowMs = T0 + i * dtMs;
    const zr = z.update(f.span, f.bothOpen, nowMs);
    if (zr.state === 'zooming' && !zoomEntered) {
      zoomEntered = true;
      zoomFirst = i;
    }
    const vr = v.update({
      p: f.p,
      bothOpen: f.bothOpen,
      trusted: true,
      handMissing: !!f.handMissing,
      bothMissing: false,
      allowed: true,
      nowMs,
      dtMs,
    });
    if (vr.state === 'rotating') {
      if (!viewportEntered) {
        viewportEntered = true;
        viewportFirst = i;
      }
      totalViewportDelta += vr.deltaYawDeg;
      if (vr.dir) viewportDir = vr.dir;
    }
    const tr = t.update({
      bothPinching: f.bothPinching,
      psiRad: (f.psiDeg * Math.PI) / 180,
      nowMs,
      handMissing: !!f.handMissing,
    });
    if (tr.state === 'rotating') {
      if (!rotateEntered) {
        rotateEntered = true;
        rotateFirst = i;
      }
      totalRotateDelta += tr.deltaYawDeg;
    }
  });
  return {
    zoomEntered,
    viewportEntered,
    rotateEntered,
    zoomFirst,
    viewportFirst,
    rotateFirst,
    viewportDir,
    totalViewportDelta,
    totalRotateDelta,
  };
}

console.log('--- §1a: Tín hiệu P = d_phải − d_trái, d = ln(s/sRef) ---');
{
  // s_ref triệt tiêu: P = ln(s_phải/s_trái), không phụ thuộc s_ref chung.
  const pA = Math.log(0.24 / 0.19) - Math.log(0.2 / 0.19);
  const pB = Math.log(0.24 / 0.2);
  check(approx(pA, pB, 1e-12) && approx(pB, Math.log(1.2), 1e-12), 'P = ln(s_phải/s_trái) — s_ref chung triệt tiêu (P = ln 1,2 ≈ 0,182)', `P=${pB.toFixed(4)}`);
  check(pB > 0, 'P > 0 khi tay phải to hơn (gần camera hơn) → quẹo phải (quy ước Q1/SIGN +1)');
  check(Math.log(0.2 / 0.2) === 0, 'P = 0 khi 2 tay bằng cỡ (không xoay)');
  check(Math.log(0.16 / 0.2) < 0, 'P < 0 khi tay trái to hơn → quẹo trái');
  // depthFromHandSize (V49): tay gần (s > sRef) → Z− (đi sâu), tay xa → Z+.
  // HAND_DEPTH_LOG_K = 0,63; vùng chết HAND_DEPTH_DEADZONE = 0,05.
  const zNear = depthFromHandSize(0.24, 0.19, 0);
  const zFar = depthFromHandSize(0.15, 0.19, 0);
  check(
    zNear < 0 && zFar > 0 && approx(zNear, -Math.log(0.24 / 0.19) * 0.63, 1e-9),
    'depthFromHandSize: tay gần → Z− (sâu), tay xa → Z+ (dấu V49, không đổi sau lật Z)',
    `zNear=${zNear.toFixed(3)} zFar=${zFar.toFixed(3)}`,
  );
  check(HAND_DEPTH_DEADZONE === 0.05, 'HAND_DEPTH_DEADZONE = 0,05 (vùng chết độ sâu tay)');
}

console.log('--- §1b: Tracker viewport — ngưỡng / xác nhận / dừng / kẹp ---');
{
  check(
    HAND_VIEWPORT_ROTATE_ENTER === 0.12 &&
      HAND_VIEWPORT_ROTATE_EXIT === 0.06 &&
      HAND_VIEWPORT_ROTATE_CONFIRM_MS === 130 &&
      HAND_VIEWPORT_ROTATE_STOP_MS === 100 &&
      HAND_VIEWPORT_ROTATE_DEADZONE === 0.04 &&
      HAND_VIEWPORT_ROTATE_K_DEG_PER_S === 330 &&
      HAND_VIEWPORT_ROTATE_MAX_DEG_PER_S === 120 &&
      HAND_VIEWPORT_ROTATE_MAX_DEG === 120 &&
      HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS === 50 &&
      HAND_VIEWPORT_ROTATE_SIGN === 1,
    'Hằng số V51: vào 0,12 / ra 0,06 / xác nhận 130 ms / dừng 100 ms / chết 0,04 / k 330 / tối đa 120°/s (12/12/2026 làn D gấp đôi; 13/12/2026 làn 1: xác nhận 200→130, chết 0,05→0,04, k 300→330) / kẹp ±120° / chậm 50 ms / SIGN +1',
  );
  const rest = runViewportTrial(Array(30).fill(0.02));
  check(!rest.entered && rest.last.state === 'idle', 'Tay yên (P = 0,02) → vẫn idle, không vào intent (ngưỡng vào 0,12)');
  const small = runViewportTrial(Array(30).fill(0.1));
  check(!small.entered && small.last.state === 'idle', 'Đẩy nhẹ P = 0,1 (< ngưỡng vào 0,12) → vẫn idle');
  const right = runViewportTrial(Array(30).fill(0.2));
  check(
    right.entered && right.dir === 'right' && right.totalDelta < 0,
    'Đẩy P = +0,2 → rotating, hướng phải, tổng Δyaw < 0 (yaw < 0 = quẹo phải theo rotateCameraOffset)',
    `dir=${right.dir} total=${right.totalDelta.toFixed(2)}°`,
  );
  const left = runViewportTrial(Array(30).fill(-0.2));
  check(
    left.entered && left.dir === 'left' && left.totalDelta > 0 && approx(Math.abs(left.totalDelta), Math.abs(right.totalDelta), 1e-9),
    'Đẩy P = −0,2 → rotating, hướng trái, tổng Δyaw > 0, đối xứng với phải',
    `dir=${left.dir} total=${left.totalDelta.toFixed(2)}°`,
  );
  // Thời gian xác nhận: intent bắt đầu khi lọc vượt 0,12; rotating sau ≥ 200 ms.
  check(
    right.firstIntentFrame >= 0 &&
      right.firstRotatingFrame > right.firstIntentFrame &&
      right.firstRotatingFrame - right.firstIntentFrame >= 3 &&
      right.firstRotatingFrame - right.firstIntentFrame <= 6,
    'Xác nhận 130 ms: rotating sau intent 3–6 khung (130 ms / 33 ms ≈ 4 khung, + lọc; 13/12/2026 làn 1)',
    `intent@${right.firstIntentFrame} rotating@${right.firstRotatingFrame}`,
  );
  // Hồi quy Q7 (deadlock): tín hiệu = P đã lọc (P₀ = 0), KHÔNG phải P − P₀
  // lúc vào — khung intent đầu tiên phải có signalAbs ≥ 0,12 (bản cũ P₀ = P
  // lúc vào thì signalAbs ≈ 0 và tracker dao động idle↔intent mãi).
  {
    const v = new TwoHandViewportRotateTracker();
    let firstIntentSignal: number | null = null;
    for (let i = 0; i < 12; i++) {
      const r = v.update({
        p: i === 0 ? 0 : 0.2,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
      if (r.state === 'intent' && firstIntentSignal === null) firstIntentSignal = r.signalAbs;
    }
    check(
      firstIntentSignal !== null && firstIntentSignal >= HAND_VIEWPORT_ROTATE_ENTER,
      'Hồi quy Q7: khung intent đầu tiên có signalAbs ≥ 0,12 (P₀ = 0, không trừ P lúc vào)',
      `signalAbs=${firstIntentSignal?.toFixed(3) ?? 'null'}`,
    );
  }
  // Dừng: đẩy rồi thả tay về P = 0 → idle sau ~330 ms (lọc hạ + dừng 100 ms).
  {
    const v = new TwoHandViewportRotateTracker();
    for (let i = 0; i < 40; i++) {
      const p = i === 0 ? 0 : i < 20 ? 0.2 : 0;
      v.update({
        p,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
    }
    check(v.current === 'idle', 'Đẩy rồi thả tay về P = 0 → idle (dừng-khi-thả, giữ góc)');
  }
  // Hysteresis: đang xoay, P = 0,08 (giữa ngưỡng ra 0,06 và vào 0,12) → vẫn xoay.
  {
    const v = new TwoHandViewportRotateTracker();
    let wasRotating = false;
    let stillRotating = false;
    for (let i = 0; i < 40; i++) {
      const p = i === 0 ? 0 : i < 20 ? 0.2 : 0.08;
      const r = v.update({
        p,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
      if (r.state === 'rotating' && i < 20) wasRotating = true;
      if (i === 39) stillRotating = r.state === 'rotating';
    }
    check(wasRotating && stillRotating, 'Hysteresis: P = 0,08 (giữa 0,06 và 0,12) vẫn xoay, không dừng');
  }
  // Tốc độ: P = 0,2 → ω = 300 × (0,2 − 0,05) = 45°/s → ~1,49°/khung 33 ms (12/12/2026 làn D).
  check(
    right.maxDelta > 0.8 && right.maxDelta < 2.0,
    'Tốc độ P = 0,2: delta/khung ≈ 1,49° (300 × (0,2 − 0,05) × 0,033)',
    `maxDelta=${right.maxDelta.toFixed(3)}°`,
  );
  // Tốc độ tối đa: P = 1,0 → ω kẹp 120°/s → 3,96°/khung 33 ms (12/12/2026 làn D).
  {
    const fast = runViewportTrial(Array(30).fill(1.0));
    check(
      fast.entered && fast.maxDelta > 3.6 && fast.maxDelta <= 3.97,
      'Tốc độ tối đa: P = 1,0 → delta/khung kẹp ≈ 3,96° (120°/s × 0,033 s)',
      `maxDelta=${fast.maxDelta.toFixed(3)}°`,
    );
  }
  // Kẹp ±120°/phiên: đẩy mạnh lâu → tích lũy dừng ở 120°, atEdge, delta sau = 0.
  {
    const hard = runViewportTrial(Array(300).fill(1.0));
    check(
      hard.entered && approx(Math.abs(hard.tracker.yawAccumulatedDeg), 120, 1e-9) && hard.last.atEdge && hard.last.deltaYawDeg === 0,
      'Kẹp ±120°/phiên: đẩy mạnh 10 s → |tích lũy| = 120° (âm = quẹo phải), atEdge, delta sau = 0 (phần vượt biên vứt)',
      `accum=${hard.tracker.yawAccumulatedDeg.toFixed(1)}°`,
    );
  }
  // Cửa sổ kết thúc: 1 tay ngừng mở (buông chủ động, 100 ms) → 50 ms vẫn xoay, 150 ms idle.
  {
    const v = new TwoHandViewportRotateTracker();
    let stateAt50 = '';
    let stateAt150 = '';
    for (let i = 0; i < 40; i++) {
      const open = i < 20;
      const r = v.update({
        p: i === 0 ? 0 : 0.2,
        bothOpen: open,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
      if (i === 21) stateAt50 = r.state;
      if (i === 24) stateAt150 = r.state;
    }
    check(stateAt50 === 'rotating' && stateAt150 === 'idle', 'Cửa sổ kết thúc: buông 1 tay 50 ms → vẫn xoay; 150 ms → idle (xác nhận 100 ms)', `50ms=${stateAt50} 150ms=${stateAt150}`);
  }
  // E2: cả 2 tay đều mất → idle NGAY, không grace.
  {
    const v = new TwoHandViewportRotateTracker();
    for (let i = 0; i < 20; i++) {
      v.update({
        p: i === 0 ? 0 : 0.2,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
    }
    const r = v.update({
      p: NaN,
      bothOpen: false,
      trusted: false,
      handMissing: true,
      bothMissing: true,
      allowed: true,
      nowMs: T0 + 20 * FRAME_MS,
      dtMs: FRAME_MS,
    });
    check(v.current === 'idle' && r.state === 'idle', 'E2: cả 2 tay đều mất → idle ngay (không grace 300 ms)');
  }
}

console.log('--- §1c: Sửa xoay VẬT (twist) — kẹp ±5° + nợ vặn psiDebt + dấu Q8 ---');
{
  check(
    HAND_ROTATE_MAX_DEG_PER_FRAME === 5 &&
      HAND_ROTATE_SIGN === -1 &&
      HAND_ROTATE_DEADZONE_DEG === 1 &&
      HAND_ROTATE_CONFIRM_MS === 100,
    'Hằng số twist V51: kẹp ±5°/khung (nới từ 3°) + SIGN −1 + vùng chết 1° + xác nhận 100 ms',
  );
  // rotateAngleFromHands: a=(0,4; 0,5), b=(0,6; 0,5) → ψ = 0; b=(0,6; 0,6) → ψ = atan2(0,1; 0,2).
  const a: Landmark = { x: 0.4, y: 0.5, z: 0 };
  const b0: Landmark = { x: 0.6, y: 0.5, z: 0 };
  const b1: Landmark = { x: 0.6, y: 0.6, z: 0 };
  check(
    approx(rotateAngleFromHands(a, b0), 0, 1e-9) &&
      approx(rotateAngleFromHands(a, b1), Math.atan2(0.1, 0.2), 1e-9),
    'rotateAngleFromHands: 2 tay ngang nhau → ψ = 0; tay B xuống 0,1 → ψ = atan2(0,1; 0,2) ≈ 26,57°',
  );
  // Chuỗi dấu Q8 ("nhìn từ trên xuống, mép trước vật đi sang phải" = xoay
  // phải): vặn xuôi kim đồng hồ trên màn hình → Δψ > 0 → Δyaw = −Δψ × SIGN
  // = +Δψ (SIGN = −1) → rotation.y ↑ → mép trước đi sang phải.
  check(
    rotateDeltaYawDeg(10) === 10 && rotateDeltaYawDeg(-10) === -10 && rotateDeltaYawDeg(0) === 0,
    'Q8: Δyaw = −Δψ × SIGN = +Δψ (SIGN −1) — vặn xuôi (Δψ > 0) → Δyaw > 0 = xoay phải',
  );
  // Nợ vặn: vặn chậm 0,5°/khung (dưới vùng chết 1°) — bản cũ vứt 100% (prevPsi
  // cập nhật trước vùng chết); bản mới tích lũy nợ, đủ 1° thì phát hết.
  {
    const series = [0, 0, 0, 0, 0];
    for (let i = 1; i <= 20; i++) series.push(i * 0.5); // ψ 0,5° → 10° sau intent
    const slow = runTwistTrial(series);
    check(
      slow.entered && approx(slow.totalDelta, 10, 0.01),
      'psiDebt: vặn chậm 0,5°/khung × 20 khung → tổng Δyaw ≈ 10° (không mất phần dưới vùng chết)',
      `total=${slow.totalDelta.toFixed(2)}°`,
    );
  }
  // Nợ xóa khi reset().
  {
    const t = new TwoHandRotateTracker();
    for (let i = 0; i < 6; i++) {
      t.update({ bothPinching: true, psiRad: (i * 0.5 * Math.PI) / 180, nowMs: T0 + i * FRAME_MS, handMissing: false });
    }
    const debtBefore = t.psiDebt;
    t.reset();
    check(debtBefore > 0 && t.psiDebt === 0 && t.current === 'idle', 'psiDebt: reset() xóa nợ về 0', `debt trước reset=${debtBefore.toFixed(2)}°`);
  }
  // Nợ xóa khi chụm lại trong cửa sổ kết thúc (neo lại ψ — nợ cũ sai hướng).
  {
    const t = new TwoHandRotateTracker();
    for (let i = 0; i < 6; i++) {
      t.update({ bothPinching: true, psiRad: (i * 0.5 * Math.PI) / 180, nowMs: T0 + i * FRAME_MS, handMissing: false });
    }
    const debtBefore = t.psiDebt;
    t.update({ bothPinching: false, psiRad: NaN, nowMs: T0 + 6 * FRAME_MS, handMissing: false }); // vào cửa sổ kết thúc
    const r = t.update({ bothPinching: true, psiRad: (2.5 * Math.PI) / 180, nowMs: T0 + 7 * FRAME_MS, handMissing: false }); // chụm lại
    check(
      debtBefore > 0 && r.state === 'rotating' && r.deltaYawDeg === 0 && t.psiDebt === 0,
      'psiDebt: chụm lại trong cửa sổ kết thúc → tiếp tục xoay, nợ cũ xóa (delta 0 khung này)',
      `debt trước=${debtBefore.toFixed(2)}°`,
    );
  }
  // Kẹp ±5°/khung: 1 khung vặn 10° → chỉ phát 5°, phần vượt vứt (không dồn).
  {
    const series = [0, 0, 0, 0, 0, 10];
    const jump = runTwistTrial(series);
    check(
      jump.entered && approx(jump.totalDelta, 5, 1e-9) && jump.tracker.psiDebt === 0,
      'Kẹp twist: 1 khung vặn 10° → chỉ phát 5°, phần vượt 5° vứt (nợ về 0, không dồn)',
      `total=${jump.totalDelta.toFixed(2)}°`,
    );
  }
  // Vặn đủ 30° (3°/khung, trên vùng chết) → tổng Δyaw ≈ 30°, không mất.
  {
    const series = [0, 0, 0, 0, 0];
    for (let i = 1; i <= 10; i++) series.push(i * 3);
    const full = runTwistTrial(series);
    check(
      full.entered && approx(full.totalDelta, 30, 0.01),
      'Vặn 30° (3°/khung) → tổng Δyaw ≈ 30° (không mất)',
      `total=${full.totalDelta.toFixed(2)}°`,
    );
  }
}

console.log('--- §1d: M5 harness — hướng / nhầm lẫn / tay yên / dừng-khi-cầm / dấu twist ---');
{
  // M5a: 20 thử (10 phải + 10 trái; P đích 0,15/0,2/0,25/0,3/0,4 × dốc
  // nhanh 2 khung / chậm 8 khung) — hướng đúng ≥ 16/20.
  let m5aOk = 0;
  const targets = [0.15, 0.2, 0.25, 0.3, 0.4];
  const ramps = [2, 8];
  for (const sign of [1, -1] as const) {
    for (const target of targets) {
      for (const ramp of ramps) {
        const series: number[] = [];
        for (let i = 0; i <= ramp; i++) series.push((sign * target * i) / ramp);
        for (let i = 0; i < 30; i++) series.push(sign * target);
        const r = runViewportTrial(series);
        const ok =
          r.entered &&
          r.dir === (sign > 0 ? 'right' : 'left') &&
          (sign > 0 ? r.totalDelta < 0 : r.totalDelta > 0);
        if (ok) m5aOk++;
      }
    }
  }
  check(m5aOk >= 16, 'M5a harness: hướng đúng ≥ 16/20 (10 phải + 10 trái, P 0,15–0,4, dốc nhanh/chậm)', `${m5aOk}/20`);
  // M5b: 20 thử vặn (10 chụm + 10 tay mở vặn trong mặt phẳng ảnh) với P
  // dao động ±0,05 quanh 0,02 (tay nhúc nhích lúc vặn) — viewport KHÔNG
  // được xoay (nhầm với xoay vật = 0/20).
  let m5bConfused = 0;
  for (let i = 0; i < 20; i++) {
    const series: number[] = [];
    for (let f = 0; f < 40; f++) series.push(0.02 + 0.05 * Math.sin((f + i * 3) / 3));
    const r = runViewportTrial(series, { bothOpen: i < 10 ? false : true });
    if (r.entered) m5bConfused++;
  }
  check(m5bConfused === 0, 'M5b harness: nhầm với xoay vật 0/20 (vặn tay mà P dao động ±0,05 → viewport vẫn idle)', `${m5bConfused}/20 nhầm`);
  // M5c: 10 thử tay yên 5 s (150 khung, P = 0,02 + nhiễu ±0,02) — ≤ 1/10 tự xoay.
  let m5cEntries = 0;
  for (let i = 0; i < 10; i++) {
    const rnd = lcg(5100 + i);
    const series = Array.from({ length: 150 }, () => 0.02 + 0.02 * (2 * rnd() - 1));
    if (runViewportTrial(series).entered) m5cEntries++;
  }
  check(m5cEntries <= 1, 'M5c harness: tay yên 5 s → ≤ 1/10 tự xoay (G11)', `${m5cEntries}/10 tự xoay`);
  // M5h: 5 thử cầm vật giữa lúc xoay (chụm = bothOpen false) → dừng trong 150 ms.
  let m5hOk = 0;
  for (let i = 0; i < 5; i++) {
    const v = new TwoHandViewportRotateTracker();
    for (let f = 0; f < 20; f++) {
      v.update({
        p: f === 0 ? 0 : 0.2,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + f * FRAME_MS,
        dtMs: FRAME_MS,
      });
    }
    const wasRotating = v.current === 'rotating';
    let stopped = false;
    for (let f = 0; f < 5; f++) {
      const r = v.update({
        p: 0.2,
        bothOpen: false, // chụm để cầm (grab) — M5h
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + (20 + f) * FRAME_MS,
        dtMs: FRAME_MS,
      });
      if (r.state === 'idle') stopped = true;
    }
    if (wasRotating && stopped && v.current === 'idle') m5hOk++;
  }
  check(m5hOk === 5, 'M5h harness: dừng-khi-cầm 5/5 (chụm giữa lúc xoay → idle trong 150 ms)', `${m5hOk}/5`);
  // M5g: 10 thử dấu xoay vật (5 xuôi + 5 ngược, ψ ±20°) — đúng dấu ≥ 8/10.
  let m5gOk = 0;
  for (const sign of [1, -1] as const) {
    for (let k = 0; k < 5; k++) {
      const series = [0, 0, 0, 0, 0];
      for (let i = 1; i <= 10; i++) series.push((sign * 20 * i) / 10);
      const r = runTwistTrial(series);
      if (r.entered && (sign > 0 ? r.totalDelta > 0 : r.totalDelta < 0)) m5gOk++;
    }
  }
  check(m5gOk >= 8, 'M5g harness: dấu xoay vật đúng ≥ 8/10 (xuôi → Δyaw > 0, ngược → Δyaw < 0, khung Q8)', `${m5gOk}/10`);
  // M5d/e/f (ghi nhận): không giật khung nào > 2°; dừng sau khi thả ≤ 500 ms.
  {
    const r = runViewportTrial(Array(30).fill(0.2));
    check(r.maxDelta <= 2, 'M5d (ghi nhận): không giật — delta/khung lớn nhất ≤ 2° lúc xoay P = 0,2', `max=${r.maxDelta.toFixed(2)}°`);
  }
  {
    const v = new TwoHandViewportRotateTracker();
    let releaseFrame = -1;
    let idleFrame = -1;
    for (let i = 0; i < 60; i++) {
      const p = i === 0 ? 0 : i < 20 ? 0.2 : 0;
      if (i === 20) releaseFrame = i;
      const r = v.update({
        p,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
      if (i >= 20 && r.state === 'idle' && idleFrame < 0) idleFrame = i;
    }
    const latencyMs = idleFrame >= 0 ? (idleFrame - releaseFrame) * FRAME_MS : -1;
    check(
      latencyMs >= 0 && latencyMs <= 500,
      'M5e/f (ghi nhận): thả tay về P = 0 → dừng trong ≤ 500 ms (giữ góc, không quay về)',
      `latency=${latencyMs} ms`,
    );
  }
}

console.log('--- §1e: Fixture phân biệt 3 cử chỉ F1–F10 ---');
{
  // F1: mở rộng 2 tay (span +20%, P = 0) → chỉ zoom.
  {
    const body: FixtureFrame[] = [];
    for (let i = 0; i <= 6; i++) body.push({ span: 0.2 + (0.04 * i) / 6, p: 0, psiDeg: 0, bothOpen: true, bothPinching: false });
    for (let i = 0; i < 20; i++) body.push({ span: 0.24, p: 0, psiDeg: 0, bothOpen: true, bothPinching: false });
    const r = runFixture(fixtureFrames(body));
    check(r.zoomEntered && !r.viewportEntered && !r.rotateEntered, 'F1: mở rộng 2 tay (span +20%, P = 0) → chỉ zoom, không xoay khung nhìn/vật');
  }
  // F2: đẩy/kéo sâu (P = +0,2, span không đổi) → chỉ xoay khung nhìn.
  {
    const body: FixtureFrame[] = [];
    for (let i = 0; i <= 2; i++) body.push({ span: 0.2, p: (0.2 * i) / 2, psiDeg: 0, bothOpen: true, bothPinching: false });
    for (let i = 0; i < 30; i++) body.push({ span: 0.2, p: 0.2, psiDeg: 0, bothOpen: true, bothPinching: false });
    const r = runFixture(fixtureFrames(body));
    check(r.viewportEntered && !r.zoomEntered && !r.rotateEntered && r.viewportDir === 'right', 'F2: đẩy/kéo sâu (P = +0,2, span không đổi) → chỉ xoay khung nhìn sang phải');
  }
  // F3: vặn 2 tay chụm (ψ 0 → 30°, P = 0, span không đổi) → chỉ xoay VẬT.
  {
    const body: FixtureFrame[] = [];
    for (let i = 0; i < 4; i++) body.push({ span: 0.2, p: 0, psiDeg: 0, bothOpen: false, bothPinching: true });
    for (let i = 1; i <= 10; i++) body.push({ span: 0.2, p: 0, psiDeg: i * 3, bothOpen: false, bothPinching: true });
    for (let i = 0; i < 10; i++) body.push({ span: 0.2, p: 0, psiDeg: 30, bothOpen: false, bothPinching: true });
    const r = runFixture(fixtureFrames(body));
    check(r.rotateEntered && !r.zoomEntered && !r.viewportEntered && r.totalRotateDelta > 10, 'F3: vặn 2 tay chụm (ψ → 30°) → chỉ xoay VẬT (Δyaw > 10°)', `Δyaw=${r.totalRotateDelta.toFixed(1)}°`);
  }
  // F4: P dốc nhanh + span dốc chậm → viewport-rotate confirm trước zoom.
  {
    const body: FixtureFrame[] = [];
    for (let i = 0; i < 30; i++) {
      const p = i <= 2 ? (0.2 * i) / 2 : 0.2;
      const span = 0.2 + (0.04 * Math.min(i, 20)) / 20;
      body.push({ span, p, psiDeg: 0, bothOpen: true, bothPinching: false });
    }
    const r = runFixture(fixtureFrames(body));
    check(r.viewportEntered && r.zoomEntered && r.viewportFirst < r.zoomFirst, 'F4: P nhanh + span chậm → viewport-rotate confirm trước zoom (khóa chéo theo thứ tự)', `viewport@${r.viewportFirst} zoom@${r.zoomFirst}`);
  }
  // F5: span dốc nhanh + P dốc chậm → zoom confirm trước viewport-rotate.
  {
    const body: FixtureFrame[] = [];
    for (let i = 0; i < 30; i++) {
      const span = i <= 2 ? 0.2 + (0.04 * i) / 2 : 0.24;
      const p = (0.2 * Math.min(i, 20)) / 20;
      body.push({ span, p, psiDeg: 0, bothOpen: true, bothPinching: false });
    }
    const r = runFixture(fixtureFrames(body));
    check(r.zoomEntered && r.viewportEntered && r.zoomFirst < r.viewportFirst, 'F5: span nhanh + P chậm → zoom confirm trước viewport-rotate', `zoom@${r.zoomFirst} viewport@${r.viewportFirst}`);
  }
  // F6: chụm + vặn + P = +0,2 → chỉ xoay VẬT (viewport cần tay mở).
  {
    const body: FixtureFrame[] = [];
    for (let i = 0; i < 4; i++) body.push({ span: 0.2, p: 0.2, psiDeg: 0, bothOpen: false, bothPinching: true });
    for (let i = 1; i <= 10; i++) body.push({ span: 0.2, p: 0.2, psiDeg: i * 3, bothOpen: false, bothPinching: true });
    for (let i = 0; i < 10; i++) body.push({ span: 0.2, p: 0.2, psiDeg: 30, bothOpen: false, bothPinching: true });
    const r = runFixture(fixtureFrames(body));
    check(r.rotateEntered && !r.zoomEntered && !r.viewportEntered, 'F6: chụm + vặn + P = +0,2 → chỉ xoay VẬT (viewport cần 2 tay mở)');
  }
  // F7: nhãn tay đổi giữa chừng (P lật dấu +0,2 → −0,2) → dừng về idle, không quay ngược.
  {
    const v = new TwoHandViewportRotateTracker();
    let rotatingBefore = false;
    let deltasAfterFlip: number[] = [];
    let stateAt25 = '';
    for (let i = 0; i < 40; i++) {
      const p = i === 0 ? 0 : i < 20 ? 0.2 : -0.2;
      const r = v.update({
        p,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
      if (i === 19) rotatingBefore = r.state === 'rotating';
      if (i >= 20 && i <= 25) deltasAfterFlip.push(r.deltaYawDeg);
      if (i === 25) stateAt25 = r.state;
    }
    check(
      rotatingBefore && stateAt25 === 'idle' && deltasAfterFlip.every((d) => d <= 0),
      'F7: nhãn đổi giữa chừng (P lật dấu) → dừng về idle, không phát delta ngược (chống say)',
      `trước lật=${rotatingBefore ? 'rotating' : 'không'} @25=${stateAt25}`,
    );
  }
  // F8: vặn chậm 0,5°/khung qua harness kết hợp → chỉ xoay VẬT, tổng Δyaw ≈ 10°.
  // (5 khung ψ = 0 đầu để chuyển intent→rotating xong khi ψ còn 0 — ψ đổi
  // trong 100 ms intent bị bỏ theo mẫu tracker cũ, xem doc V51 §5 mục 4.)
  {
    const body: FixtureFrame[] = [];
    for (let i = 0; i < 5; i++) body.push({ span: 0.2, p: 0, psiDeg: 0, bothOpen: false, bothPinching: true });
    for (let i = 1; i <= 20; i++) body.push({ span: 0.2, p: 0, psiDeg: i * 0.5, bothOpen: false, bothPinching: true });
    const r = runFixture(fixtureFrames(body));
    check(
      r.rotateEntered && !r.zoomEntered && !r.viewportEntered && approx(r.totalRotateDelta, 10, 0.01),
      'F8: vặn chậm 0,5°/khung → chỉ xoay VẬT, tổng Δyaw ≈ 10° (psiDebt qua harness kết hợp)',
      `Δyaw=${r.totalRotateDelta.toFixed(2)}°`,
    );
  }
  // F9: tay yên 5 s (150 khung, P = 0,02 + nhiễu ±0,02) → không cử chỉ nào kích hoạt.
  {
    const rnd = lcg(5109);
    const body: FixtureFrame[] = [];
    for (let i = 0; i < 150; i++) {
      body.push({ span: 0.2, p: 0.02 + 0.02 * (2 * rnd() - 1), psiDeg: 0, bothOpen: true, bothPinching: false });
    }
    const r = runFixture(fixtureFrames(body));
    check(!r.zoomEntered && !r.viewportEntered && !r.rotateEntered, 'F9: tay yên 5 s → không zoom / không xoay khung nhìn / không xoay vật (G11)');
  }
  // F10: 1 tay rời khung giữa lúc xoay → viewport + zoom đều kết thúc trong grace.
  {
    const v = new TwoHandViewportRotateTracker();
    const z = new TwoHandZoomTracker();
    for (let i = 0; i < 20; i++) {
      v.update({
        p: i === 0 ? 0 : 0.2,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
      z.update(0.2, true, T0 + i * FRAME_MS);
    }
    const wasRotating = v.current === 'rotating';
    for (let i = 20; i < 35; i++) {
      v.update({
        p: NaN,
        bothOpen: false,
        trusted: false,
        handMissing: true,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
      z.update(0, false, T0 + i * FRAME_MS);
    }
    check(wasRotating && v.current === 'idle' && z.current === 'idle', 'F10: 1 tay rời khung giữa lúc xoay → viewport + zoom đều về idle trong grace');
  }
}

console.log('--- §1f: Khóa chéo zoom ↔ xoay khung nhìn ---');
{
  const neutral = { zoomSignal: 0, viewportSignal: 0, handsPresent: true };
  // Zoom confirm trước → khóa 'zoom'. Khung confirm đó viewport còn idle nên
  // chưa có gì để khóa ngoài (viewportLockedOut = false); khung sau khi
  // viewport thử vào intent thì bị khóa ngoài (reset ở panel).
  {
    const arb = new TwoHandGestureArbiter();
    const r1 = arb.update({
      zoomState: 'zooming',
      viewportState: 'idle',
      zoomJustConfirmed: true,
      viewportJustConfirmed: false,
      zoomSignal: 0.2,
      viewportSignal: 0,
      handsPresent: true,
    });
    const r2 = arb.update({
      zoomState: 'zooming',
      viewportState: 'intent',
      zoomJustConfirmed: false,
      viewportJustConfirmed: false,
      zoomSignal: 0.2,
      viewportSignal: 0.15,
      handsPresent: true,
    });
    check(
      r1.lock === 'zoom' && !r1.viewportLockedOut && !r1.zoomLockedOut && r2.lock === 'zoom' && r2.viewportLockedOut,
      'Khóa chéo: zoom confirm trước → khóa zoom; viewport thử vào intent khung sau → bị khóa ngoài',
    );
  }
  // Viewport confirm trước → khóa 'viewport', zoom bị khóa ngoài.
  {
    const arb = new TwoHandGestureArbiter();
    const r = arb.update({
      zoomState: 'idle',
      viewportState: 'rotating',
      zoomJustConfirmed: false,
      viewportJustConfirmed: true,
      zoomSignal: 0,
      viewportSignal: 0.2,
      handsPresent: true,
    });
    check(r.lock === 'viewport' && r.zoomLockedOut && !r.viewportLockedOut, 'Khóa chéo: viewport confirm trước → khóa viewport, zoom bị khóa ngoài');
  }
  // Hòa cùng khung → bên nào MẠNH HƠN (chuẩn hóa) thắng. V56-fix đổi luật
  // V51 ("hòa → zoom thắng cứng") sang so độ mạnh: depthStrength =
  // viewportSignal / 0,2, zoomStrength = zoomSignal / 0,3 (handMath.ts
  // :3051–3075, "hòa độ mạnh → zoom thắng"). Tín hiệu thô bằng nhau
  // (0,2 = 0,2) KHÔNG phải hòa độ mạnh (chiều sâu 1,0 > zoom 0,67)
  // nên chiều sâu thắng; hòa độ mạnh thật (zoom 0,3 = 1,0, chiều sâu
  // 0,2 = 1,0) thì zoom thắng như luật cũ.
  {
    const arb = new TwoHandGestureArbiter();
    const r = arb.update({
      zoomState: 'zooming',
      viewportState: 'rotating',
      zoomJustConfirmed: true,
      viewportJustConfirmed: true,
      zoomSignal: 0.3,
      viewportSignal: 0.2,
      handsPresent: true,
    });
    check(r.lock === 'zoom' && r.viewportLockedOut, 'Khóa chéo: hòa độ mạnh cùng khung → zoom thắng, viewport bị khóa ngoài');
  }
  {
    const arb = new TwoHandGestureArbiter();
    const r = arb.update({
      zoomState: 'zooming',
      viewportState: 'rotating',
      zoomJustConfirmed: true,
      viewportJustConfirmed: true,
      zoomSignal: 0.2,
      viewportSignal: 0.2,
      handsPresent: true,
    });
    check(r.lock === 'viewport' && r.zoomLockedOut, 'Khóa chéo: cùng tín hiệu thô 0,2 nhưng chiều sâu mạnh hơn (1,0 > 0,67) → viewport thắng, zoom bị khóa ngoài (V56-fix)');
  }
  // Khóa giữ khi cử chỉ kia còn active + tín hiệu chưa về trung tính.
  {
    const arb = new TwoHandGestureArbiter();
    arb.update({
      zoomState: 'zooming',
      viewportState: 'idle',
      zoomJustConfirmed: true,
      viewportJustConfirmed: false,
      zoomSignal: 0.2,
      viewportSignal: 0,
      handsPresent: true,
    });
    const r = arb.update({
      zoomState: 'zooming',
      viewportState: 'intent',
      zoomJustConfirmed: false,
      viewportJustConfirmed: false,
      zoomSignal: 0.2,
      viewportSignal: 0.15,
      handsPresent: true,
    });
    check(r.lock === 'zoom' && r.viewportLockedOut, 'Khóa chéo: khóa zoom giữ khi viewport còn intent + tín hiệu chưa trung tính');
  }
  // Mở khóa khi cử chỉ giữ khóa đã về idle VÀ cả 2 tín hiệu về trung tính.
  {
    const arb = new TwoHandGestureArbiter();
    arb.update({
      zoomState: 'idle',
      viewportState: 'rotating',
      zoomJustConfirmed: false,
      viewportJustConfirmed: true,
      zoomSignal: 0,
      viewportSignal: 0.2,
      handsPresent: true,
    });
    const r = arb.update({
      zoomState: 'idle',
      viewportState: 'idle',
      zoomJustConfirmed: false,
      viewportJustConfirmed: false,
      zoomSignal: 0.05,
      viewportSignal: 0.03,
      handsPresent: true,
    });
    check(r.lock === null, 'Khóa chéo: mở khóa khi cử chỉ giữ khóa về idle + 2 tín hiệu về trung tính (zoom ≤ 0,10, viewport < 0,06)');
  }
  // Mở khóa khi tay rời khung (dù tín hiệu chưa trung tính) + reset() xóa khóa.
  {
    const arb = new TwoHandGestureArbiter();
    arb.update({
      zoomState: 'idle',
      viewportState: 'rotating',
      zoomJustConfirmed: false,
      viewportJustConfirmed: true,
      zoomSignal: 0,
      viewportSignal: 0.2,
      handsPresent: true,
    });
    const r = arb.update({
      zoomState: 'idle',
      viewportState: 'idle',
      zoomJustConfirmed: false,
      viewportJustConfirmed: false,
      zoomSignal: 0.2,
      viewportSignal: 0.2,
      handsPresent: false,
    });
    arb.reset();
    check(r.lock === null && arb.current === null, 'Khóa chéo: mở khóa khi tay rời khung; reset() xóa khóa');
  }
}

console.log('--- §2: Hằng số + nối dây tĩnh ---');
{
  const hm = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check(
    hm.includes('HAND_VIEWPORT_ROTATE_ENTER = 0.12') &&
      hm.includes('HAND_VIEWPORT_ROTATE_MAX_DEG = 120') &&
      hm.includes('HAND_VIEWPORT_ROTATE_SIGN = 1') &&
      hm.includes('HAND_VIEWPORT_ROTATE_K_DEG_PER_S = 330'),
    'handMath: hằng số viewport (vào 0,12, kẹp ±120°, SIGN +1, k 330 từ 13/12/2026 làn 1)',
  );
  check(
    hm.includes('HAND_ROTATE_MAX_DEG_PER_FRAME = 5') &&
      hm.includes('HAND_ROTATE_SIGN = -1') &&
      hm.includes('psiDebtDeg') &&
      hm.includes('P₀ = 0'),
    'handMath: twist kẹp ±5° + SIGN −1 + psiDebt + Q7 (P₀ = 0)',
  );
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(
    panel.includes('viewport: new TwoHandViewportRotateTracker()') &&
      panel.includes('arbiter: new TwoHandGestureArbiter()') &&
      panel.includes('viewportRotating: false'),
    'Panel: stateRef có viewport tracker + arbiter + cờ viewportRotating',
  );
  check(
    panel.includes('const endViewportRotate') && panel.includes('endViewportRotate();'),
    'Panel: helper endViewportRotate + deliver() hủy phiên xoay khung nhìn khi nhận grab (G6/M5h)',
  );
  check(
    panel.includes('bothMissing: true') && panel.includes('E2'),
    'Panel: nhánh !frame gọi viewport update với bothMissing (E2 — dừng ngay khi cả 2 tay mất)',
  );
  check(
    panel.includes('layout.handViewportRotatingRight') && panel.includes('layout.handViewportRotatingLeft'),
    'Panel: dòng trạng thái xoay khung nhìn theo hướng (phải/trái), trên dòng đang zoom',
  );
  // Vòng 51: câu xoay khung nhìn nằm trong chuỗi hướng dẫn tay chính
  // layout.handGuideLong (vi/en) — panel hiện chuỗi này (HandCameraPanel
  // :2743 t('layout.handGuideLong')); check cũ tìm literal trong source
  // panel nên không thấy. Câu phân biệt rõ xoay VẬT ("vặn như vô-lăng
  // để xoay vật") với xoay KHUNG NHÌN ("Đẩy một tay tới, kéo tay kia
  // lui để xoay khung nhìn").
  check(
    panel.includes("t('layout.handGuideLong')") &&
      fs.readFileSync('src/i18n/vi.ts', 'utf8').includes('Đẩy một tay tới, kéo tay kia lui để xoay khung nhìn') &&
      fs.readFileSync('src/i18n/en.ts', 'utf8').includes('Push one hand forward and pull the other back to rotate the view'),
    'Panel: đoạn hint thêm câu xoay khung nhìn (phân biệt xoay VẬT / xoay KHUNG NHÌN)',
  );
  check(
    panel.includes('isGrabPinch(lmA, calibRef.current.pinchOn)') && panel.includes('isGrabPinch(lmB, calibRef.current.pinchOn)') /* 14/12/2026 re-baseline: ngưỡng pinch cá nhân GĐ1 mục 7 */,
    'Panel: cổng chụm 2 tay (bothPinching) nới sang isGrabPinch (P1)',
  );
  check(
    panel.includes('guidePinching: guideLm ? isGrabPinch(guideLm, calibRef.current.pinchOn) : false') /* 14/12/2026 re-baseline: ngưỡng pinch cá nhân GĐ1 mục 7 */ &&
      !panel.includes("guidePose === 'pinch'"),
    'Panel: guidePinching nới sang isGrabPinch (P1); guidePose cũ đã bỏ (không còn dùng)',
  );
  check(panel.includes('trusted: trust.trusted'), 'Panel: trackHand trả trusted (G4 — độ sâu tay có tin được không)');
  // V80 2.6 (phương án A — siết neo, tương đương check V56 "Đếm kill nằm
  // trong nhánh kill-switch G12"; script V56 vắng trên cây A nên neo đặt
  // tại check G12 của V51): neo cũ 'G12: máy yếu' đã mất khi đổi sang
  // slow-switch (indexOf = −1 làm check yếu). Neo mới = comment
  // 'slow-switch thay kill-switch G12' → điều kiện dừng hẳn
  // '> HAND_TWO_HANDS_GATE_MEDIAN_MS' → 'st.rotateKillCount += 1' →
  // 'st.viewport.latchSlowStop()', đúng thứ tự và đếm kill nằm trong
  // nhánh dừng hẳn (khoảng cách neo→đếm < 400 ký tự, đúng 1 điểm đếm).
  const g12SlowIdx = panel.indexOf('slow-switch thay kill-switch G12');
  const g12GateIdx = g12SlowIdx >= 0
    ? panel.indexOf('handPerfStats.inferenceMedianMs > HAND_TWO_HANDS_GATE_MEDIAN_MS', g12SlowIdx)
    : -1;
  const g12KillIdx = g12GateIdx >= 0 ? panel.indexOf('st.rotateKillCount += 1', g12GateIdx) : -1;
  const g12LatchIdx = g12KillIdx >= 0 ? panel.indexOf('st.viewport.latchSlowStop()', g12KillIdx) : -1;
  check(
    panel.includes('HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS') &&
      panel.includes('layout.handViewportRotateSlow') &&
      g12SlowIdx >= 0 &&
      g12GateIdx > g12SlowIdx &&
      g12KillIdx > g12GateIdx &&
      g12KillIdx - g12GateIdx < 400 &&
      g12LatchIdx > g12KillIdx &&
      panel.split('st.rotateKillCount += 1').length - 1 === 1,
    'Panel: G12 — slow-switch thay kill-switch: đếm kill nằm trong nhánh dừng hẳn (median > 60 ms) + 1 hint/phiên',
    `slow=${g12SlowIdx} gate=${g12GateIdx} kill=${g12KillIdx} latch=${g12LatchIdx}`,
  );
  check(
    panel.includes("openlab:hand-viewport-rotate'") && panel.includes("openlab:hand-viewport-rotate-end'"),
    'Panel: dispatch hand-viewport-rotate (deltaYawDeg) + hand-viewport-rotate-end',
  );
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check(vp.includes('export function clampViewportRotateDelta'), 'Viewport: hàm thuần clampViewportRotateDelta (kẹp ±120°/phiên theo home)');
  check(
    vp.includes('const handleHandViewportRotate') && vp.includes('const handleHandViewportRotateEnd'),
    'Viewport: handler hand-viewport-rotate + hand-viewport-rotate-end',
  );
  check(
    count(vp, 'viewportRotateHomeRef.current = null') >= 3,
    'Viewport: home xoay khung nhìn bị xóa ở orbit start + wheel + kết thúc phiên (≥ 3 điểm)',
    `${count(vp, 'viewportRotateHomeRef.current = null')} điểm`,
  );
  check(
    vp.includes('viewportRotateChip') && vp.includes('layout.handViewportRotateChipRight') && vp.includes('layout.handViewportRotateChipLeft'),
    'Viewport: chip hướng + góc tích lũy + biên (viền tím, dưới pill Z2)',
  );
  check(
    vp.includes("addEventListener('openlab:hand-viewport-rotate'") &&
      vp.includes("removeEventListener('openlab:hand-viewport-rotate'") &&
      vp.includes("addEventListener('openlab:hand-viewport-rotate-end'") &&
      vp.includes("removeEventListener('openlab:hand-viewport-rotate-end'"),
    'Viewport: đăng ký + gỡ listener xoay khung nhìn (cả rotate + rotate-end)',
  );
  const hvStart = vp.indexOf('const handleHandViewportRotate');
  const hvEnd = vp.indexOf("window.addEventListener('openlab:hand-viewport-rotate'", hvStart);
  const hvBody = hvStart >= 0 && hvEnd > hvStart ? vp.slice(hvStart, hvEnd) : '';
  check(
    hvBody.includes('lastManualOrbitMsRef') && hvBody.includes('< 300') && hvBody.includes('cameraGoalTargetRef'),
    'Viewport: handler bỏ qua < 300 ms sau orbit thủ công + quay offset của goal target (không chạm camera.position trực tiếp)',
    hvBody.length === 0 ? 'không tìm thấy hàm' : '',
  );
  const vi = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const en = fs.readFileSync('src/i18n/en.ts', 'utf8');
  const newKeys = [
    'handViewportRotatingRight',
    'handViewportRotatingLeft',
    'handViewportRotateFirst',
    'handViewportRotateEdge',
    'handViewportRotateSlow',
    'handViewportRotateChipRight',
    'handViewportRotateChipLeft',
    'handViewportRotateEdgeShort',
  ];
  check(newKeys.every((k) => vi.includes(`${k}:`)), 'i18n vi: đủ 8 key handViewportRotate* mới');
  check(newKeys.every((k) => en.includes(`${k}:`)), 'i18n en: đủ 8 key handViewportRotate* mới');
  // Khóa battery 88/88 (KT-08-S-1): tách fresh/stale theo mẫu V50 §2.
  // Fresh = V40–V50 (11 script, không tính chính V51); stale = V40–V49
  // (10 script) — V50 chứa '86/86' trong chuỗi kiểm tra fresh của §2 nó
  // nên không thể nằm trong danh sách stale (vòng sau cũng tách như vậy).
  const batteryFiles = [
    'scripts/verify-vong40-n2.ts',
    'scripts/verify-vong41-a3.ts',
    'scripts/verify-vong42-wf05-step2.ts',
    'scripts/verify-vong43-solver.ts',
    'scripts/verify-vong44-phm.ts',
    'scripts/verify-vong45-rotate-toast.ts',
    'scripts/verify-vong46-tay-t1.ts',
    'scripts/verify-vong47-lay-do-ke.ts',
    'scripts/verify-vong48-toc-do.ts',
    // Tách V49 2026-12-04: file gốc đã retire sang scripts/archive/ — đoạn 49a giữ nguyên §1/§2/§3/§5.
    'scripts/verify-vong49a-harness-va-khoa.ts',
    // Tách V50/V51/V52/V53 2026-12-06: file gốc V50 đã retire sang scripts/archive/ — đoạn 50a giữ nguyên §1/§2/§3/§5.
    'scripts/verify-vong50a-harness-va-khoa.ts',
  ];
  const staleBatteryFiles = batteryFiles.filter((f) => f !== 'scripts/verify-vong50a-harness-va-khoa.ts');
  const staleBattery = staleBatteryFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('86/86'));
  check(staleBattery.length === 0, "Không còn khóa battery '86/86' trong 10 script V40–V49 (→ 88/88)", staleBattery.join(', '));
  const freshBattery = batteryFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('88/88'));
  check(freshBattery.length === 11, "Cả 11 script đều khóa battery '88/88'", `${freshBattery.length}/11`);
  const chunkFiles = ['scripts/verify-vong44-phm.ts', 'scripts/verify-vong45-rotate-toast.ts', 'scripts/verify-vong46-tay-t1.ts'];
  const staleChunk = chunkFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('1.010.349'));
  check(staleChunk.length === 0, "Không còn khóa chunk cũ '1.010.349 B' trong script", staleChunk.join(', '));
  const freshChunk = chunkFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('831.079'));
  check(freshChunk.length === 3, "Cả 3 script khóa chunk mới '831.079 B'", `${freshChunk.length}/3`);
}

console.log('--- §3: Runtime — deltaYaw tracker → góc camera ---');
{
  // Kẹp delta xoay khung nhìn (bản sao công thức viewport — §2 đã khóa hàm
  // thật bằng text; ở đây kiểm công thức thuần).
  const clampViewportRotateDeltaLocal = (accumulatedDeg: number, deltaYawDeg: number, maxDeg = 120): number => {
    if (!Number.isFinite(accumulatedDeg) || !Number.isFinite(deltaYawDeg) || deltaYawDeg === 0) return 0;
    if (deltaYawDeg > 0) return Math.min(deltaYawDeg, maxDeg - accumulatedDeg);
    return Math.max(deltaYawDeg, -maxDeg - accumulatedDeg);
  };
  check(clampViewportRotateDeltaLocal(0, 10) === 10, 'Runtime kẹp: chưa xoay, delta +10° → áp đủ 10°');
  check(clampViewportRotateDeltaLocal(0, -10) === -10, 'Runtime kẹp: chưa xoay, delta −10° → áp đủ −10°');
  check(
    clampViewportRotateDeltaLocal(120, 5) === 0 && clampViewportRotateDeltaLocal(-120, -5) === 0,
    'Runtime kẹp: đã chạm biên ±120° → delta cùng chiều = 0 (không xoay thêm)',
  );
  check(
    clampViewportRotateDeltaLocal(115, 10) === 5 && clampViewportRotateDeltaLocal(-115, -10) === -5,
    'Runtime kẹp: còn 5° tới biên, delta 10° → chỉ áp 5° (phần vượt vứt)',
  );
  // Yaw của rotateCameraOffset (chỉ phần yaw — §2 đã khóa hàm thật bằng text).
  const rotateYawLocal = (offset: { x: number; z: number }, yawRad: number) => {
    const cosY = Math.cos(yawRad);
    const sinY = Math.sin(yawRad);
    return { x: offset.x * cosY + offset.z * sinY, z: -offset.x * sinY + offset.z * cosY };
  };
  const right = rotateYawLocal({ x: 1, z: 0 }, (-30 * Math.PI) / 180);
  check(
    approx(right.x, Math.cos(Math.PI / 6), 1e-9) && approx(right.z, 0.5, 1e-9),
    'Runtime yaw: Δyaw = −30° (quẹo phải) → offset (1, 0) thành (0,866; +0,5) — camera vòng sang phải',
    `(${right.x.toFixed(3)}, ${right.z.toFixed(3)})`,
  );
  const left = rotateYawLocal({ x: 1, z: 0 }, (30 * Math.PI) / 180);
  check(
    approx(left.x, Math.cos(Math.PI / 6), 1e-9) && approx(left.z, -0.5, 1e-9),
    'Runtime yaw: Δyaw = +30° (quẹo trái) → offset (1, 0) thành (0,866; −0,5) — đối xứng với phải',
    `(${left.x.toFixed(3)}, ${left.z.toFixed(3)})`,
  );
  // Reset khi cầm (G6): tracker đang xoay, panel bắt đầu cầm → reset về idle.
  {
    const v = new TwoHandViewportRotateTracker();
    for (let i = 0; i < 20; i++) {
      v.update({
        p: i === 0 ? 0 : 0.2,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: T0 + i * FRAME_MS,
        dtMs: FRAME_MS,
      });
    }
    const wasRotating = v.current === 'rotating';
    v.reset(); // tương đương nhánh holding của panel khi st.holding = true
    check(wasRotating && v.current === 'idle' && v.yawAccumulatedDeg === 0, 'Runtime: bắt đầu cầm vật → tracker xoay khung nhìn reset về idle (G6)');
  }
  // Chip lấy góc từ tích lũy của viewport (home.accumulatedDeg), không tin delta panel mù.
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check(
    vp.includes('home.accumulatedDeg') && vp.includes('Math.min(deltaYawDeg, maxDeg - accumulatedDeg)'),
    'Viewport: chip + kẹp dùng home.accumulatedDeg của viewport (không tin delta panel mù)',
  );
}

console.log('--- §5: Doc V51 + GOAL/roadmap + trigger ---');
{
  const doc = fs.readFileSync('docs/implementation/INTL_VONG51_XOAY_KHUNG_NHIN.md', 'utf8');
  check(doc.includes('Vòng 51') && doc.includes('M5'), 'Doc V51 nhắc vòng + tiêu chí M5');
  check(doc.includes('M5') && doc.includes('chưa đo'), 'Doc V51 ghi rõ M5 "chưa đo" bằng tay thật (script chỉ khóa harness)');
  check(doc.includes('P₀ = 0') && doc.includes('deadlock'), 'Doc V51 ghi Q7 (P₀ = 0) + lỗi deadlock P₀ đuổi theo lọc (§5)');
  check(count(doc, '## §') >= 7, 'Doc V51 đủ §1–§7', `${count(doc, '## §')} mục`);
  check(count(doc, '(V40)') === 0, 'Doc V51 không chứa chuỗi cấm');
  check(doc.includes('trigger') && doc.includes('KHÔNG kích hoạt'), 'Doc V51 ghi kết quả trigger điều lệ §6 (KHÔNG kích hoạt)');
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B`, `${chunkBytes} B`);
  const goal = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  check(
    goal.includes('Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52'),
    'GOAL.md có tiêu đề trạng thái tới V51',
  );
  check(goal.includes('88/88'), 'GOAL.md battery 88/88');
  check(goal.includes(`${chunkStr} B`), `GOAL.md chunk ${chunkStr} B (khớp dist/ thực tế)`);
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(roadmap.includes('88/88'), 'Roadmap battery 88/88');
  check(roadmap.includes(`${chunkStr} B`), `Roadmap chunk ${chunkStr} B (khớp dist/ thực tế)`);
  check(
    roadmap.includes('(v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52'),
    'Roadmap :4 có V51 trong ngoặc',
  );
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check(count(matrix, '46/46') >= 1, 'Ma trận giữ 46/46 (không thêm mục đo mới)');
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
