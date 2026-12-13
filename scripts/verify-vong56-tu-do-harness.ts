/**
 * Harness tay TỔNG HỢP — đo 5 chỉ số V56 + phân biệt (b)/(c) lỗi cầm vật nhỏ,
 * KHÔNG cần tay thật. Tài liệu: docs/implementation/THIET_KE_V56_TU_DO_1000.md.
 *
 * NGUYÊN TẮC TRUNG THỰC:
 * - Mọi số trong harness này là số CHẠY CODE THẬT trên ĐẦU VÀO TỔNG HỢP
 *   (tracker/gate/arbiter/findNearestHandTarget nhập trực tiếp từ src/),
 *   KHÔNG phải số tay thật. Đầu vào nào cũng ghi rõ nguồn + giá trị dùng.
 * - Số tay thật duy nhất được dùng làm đầu vào: median inference D0(a)
 *   29/49/54 ms (máy user, 2026-11-28); vật lớn 7/10, vật nhỏ 0/10 (D-6);
 *   σ Z harness 10–14 mm ở jitter 5% (V49); fixture tay nhỏ ×0,8 (V55).
 * - Mọi kết luận "chưa đo" (tay thật) vẫn là "chưa đo" — harness chỉ thu
 *   hẹp khoảng phải đo, không thay thế đo thật.
 *
 * Chạy: npx tsx scripts/verify-vong56-tu-do-harness.ts
 * (chạy trong vài chục giây; chỉ đọc src/, không sửa file nào, không chạy
 * battery, không git/push.)
 */
import {
  HAND_LIMIT_Z_M,
  HAND_TWO_HANDS_GATE_MEDIAN_MS,
  HAND_VIEWPORT_ROTATE_CONFIRM_MS,
  HAND_VIEWPORT_ROTATE_DEADZONE,
  HAND_VIEWPORT_ROTATE_ENTER,
  HAND_VIEWPORT_ROTATE_EXIT,
  HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS,
  HAND_ZOOM_CONFIRM_MS,
  HAND_ZOOM_POSE_GRACE_FRAMES,
  HAND_ZOOM_SPAN_CHANGE,
  OneEuroFilter,
  TwoHandGate,
  TwoHandGestureArbiter,
  TwoHandViewportRotateTracker,
  TwoHandZoomTracker,
  depthFromHandSize,
  handSizePx,
  isShelfZone,
} from '../src/hand-tracking/handMath';
import type { Landmark } from '../src/hand-tracking/handMath';
import { SHELF_WIN_MARGIN_M, findNearestHandTarget } from '../src/hand-tracking/handSession';
import { SHELF_Y_M, SHELF_Z_M } from '../src/three-runtime/benchMath';
import type { SceneInstance } from '../src/domain/types';

// ---------------------------------------------------------------------------
// Tiện ích: RNG gieo hạt (kết quả lặp lại được) + phân phối chuẩn.
// ---------------------------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rng: () => number): number {
  // Box-Muller.
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

// ---------------------------------------------------------------------------
// Fixture tay mở (lấy nguyên từ script V56 — cùng fixture, cùng tỉ lệ).
// ---------------------------------------------------------------------------
const OPEN: Landmark[] = [
  { x: 0.5, y: 0.62, z: 0 }, { x: 0.44, y: 0.58, z: 0 }, { x: 0.4, y: 0.54, z: 0 },
  { x: 0.37, y: 0.5, z: 0 }, { x: 0.35, y: 0.46, z: 0 }, { x: 0.44, y: 0.5, z: 0 },
  { x: 0.43, y: 0.45, z: 0 }, { x: 0.42, y: 0.4, z: 0 }, { x: 0.42, y: 0.36, z: 0 },
  { x: 0.5, y: 0.49, z: 0 }, { x: 0.5, y: 0.44, z: 0 }, { x: 0.5, y: 0.39, z: 0 },
  { x: 0.5, y: 0.35, z: 0 }, { x: 0.56, y: 0.5, z: 0 }, { x: 0.57, y: 0.45, z: 0 },
  { x: 0.58, y: 0.4, z: 0 }, { x: 0.58, y: 0.36, z: 0 }, { x: 0.61, y: 0.52, z: 0 },
  { x: 0.63, y: 0.48, z: 0 }, { x: 0.64, y: 0.44, z: 0 }, { x: 0.65, y: 0.41, z: 0 },
];
const scaleHand = (lms: Landmark[], f: number): Landmark[] => {
  const o = lms[0];
  return lms.map((lm) => ({ x: o.x + (lm.x - o.x) * f, y: o.y + (lm.y - o.y) * f, z: 0 }));
};
/** P = d_phải − d_trái = ln(s_phải/s_trái) (sRef triệt tiêu — panel tính vậy). */
const pFromSizes = (sRight: number, sLeft: number): number => Math.log(sRight / sLeft);

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function measure(name: string, value: string): void {
  console.log(`  ĐO: ${name} = ${value}`);
}

// ===========================================================================
// §0 — Neo hằng số (đo trên code thật; đổi hằng số là đổi luật, không phải
// đo — mọi số sau đều đọc theo đúng các hằng này).
// ===========================================================================
console.log('--- §0: Neo hằng số xoay/cổng/kệ (đọc từ code thật) ---');
{
  check(HAND_VIEWPORT_ROTATE_ENTER === 0.12, 'ENTER = 0,12');
  check(HAND_VIEWPORT_ROTATE_EXIT === 0.06, 'EXIT = 0,06');
  check(HAND_VIEWPORT_ROTATE_CONFIRM_MS === 130, 'CONFIRM_MS = 130 ms (13/12/2026 làn 1)');
  check(HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS === 50, 'Kill-switch G12 = 50 ms');
  check(HAND_TWO_HANDS_GATE_MEDIAN_MS === 60, 'Cổng 2 tay = 60 ms');
  check(HAND_ZOOM_SPAN_CHANGE === 0.07, 'Ngưỡng vào zoom = span đổi 7% (13/12/2026 làn 1)');
  check(HAND_ZOOM_CONFIRM_MS === 120, 'Zoom confirm = 120 ms (13/12/2026 làn 1)');
  check(HAND_ZOOM_POSE_GRACE_FRAMES === 2, 'Zoom grace = 2 khung');
  check(SHELF_WIN_MARGIN_M === 0.05, 'Luật hơn-hẳn kệ = 0,05 m');
  check(SHELF_Z_M === -0.45 && SHELF_Y_M === 0.138, 'Mặt kệ Z = −0,450 m, Y = 0,138 m');
  // Giới hạn tay Z đo bằng hành vi kẹp của depthFromHandSize (không tin mù hằng).
  const zFar = depthFromHandSize(1e6, 1, 0);
  measure('Giới hạn tay Z (kẹp depthFromHandSize, s→∞)', `${zFar} m (kỳ vọng −0,4875)`);
  check(zFar === -HAND_LIMIT_Z_M, 'Kẹp Z = −HAND_LIMIT_Z_M');
  const s0 = handSizePx(OPEN, 640, 480);
  measure('handSizePx(tay mở fixture, 640×480)', `${s0.toFixed(1)} px`);
  check(Number.isFinite(s0) && s0 > 0, 'handSizePx hữu hạn > 0');
}

// ===========================================================================
// §1 — (a) P₀ từ phân bố lệch cỡ tay (KHÔNG cần tay thật).
// Đầu vào: tỉ lệ cỡ tay phải/trái r = sR/sL. Nguồn: lệch tay người 5–10%
// (doc V56 §2.2 — KT-17-S-3); quét σ_asym 3–10% để xem P₀ xấu tới đâu.
// P₀ = ln(r) — đo bằng handSizePx thật trên fixture thu/phóng.
// ===========================================================================
console.log('--- §1: (a) P₀ nghỉ — lệch cỡ tay bẩm sinh ---');
{
  const s0 = handSizePx(OPEN, 640, 480);
  // 1a. Lưới xác định: r = 0,90 … 1,20 (tay phải nhỏ hơn/t to hơn tay trái).
  for (const r of [0.9, 0.95, 1.0, 1.05, 1.1, 1.13, 1.2]) {
    const p0 = pFromSizes(handSizePx(scaleHand(OPEN, r), 640, 480), s0);
    const flag =
      Math.abs(p0) >= HAND_VIEWPORT_ROTATE_ENTER
        ? 'VÀO INTENT LÚC NGHỈ'
        : Math.abs(p0) >= 0.05
          ? '≥ 0,05 → cần hiệu chuẩn'
          : 'an toàn';
    measure(`r = ${r.toFixed(2)} → P₀ = ${p0.toFixed(3)}`, flag);
  }
  // 1b. Tay nhỏ ×0,8 cả 2 tay: P₀ không đổi (sRef triệt tiêu) — kiểm chứng.
  const sSmall = handSizePx(scaleHand(OPEN, 0.8), 640, 480);
  const p0small = pFromSizes(handSizePx(scaleHand(OPEN, 1.1 * 0.8), 640, 480), sSmall);
  check(Math.abs(p0small - Math.log(1.1)) < 0.001, 'Tay nhỏ ×0,8 cả 2 tay → P₀ không đổi', `${p0small.toFixed(3)}`);
  // 1c. Phân bố: ln r ~ N(0, σ_asym); tỉ lệ |P₀| ≥ 0,05 và ≥ 0,12 (10.000 mẫu/σ).
  for (const sig of [0.03, 0.05, 0.075, 0.1]) {
    const rng = mulberry32(1000 + Math.round(sig * 1000));
    let ge005 = 0;
    let ge012 = 0;
    const n = 10000;
    for (let i = 0; i < n; i++) {
      const p0 = gauss(rng) * sig;
      if (Math.abs(p0) >= 0.05) ge005++;
      if (Math.abs(p0) >= 0.12) ge012++;
    }
    measure(
      `σ_asym = ${sig} → |P₀| ≥ 0,05: ${(100 * ge005 / n).toFixed(1)}%, |P₀| ≥ 0,12: ${(100 * ge012 / n).toFixed(1)}%`,
      '(10.000 mẫu, P₀ = ln r)',
    );
  }
  // 1d. Tracker THẬT với P = P₀ hằng lúc nghỉ 2 s: có tự vào intent/rotating không?
  // (P₀ = 0,13 hằng đã được script V56 §4 kiểm chứng → rotating; ở đây quét lưới.)
  for (const p0 of [0.05, 0.08, 0.1, 0.12, 0.13, 0.15]) {
    const tr = new TwoHandViewportRotateTracker();
    let state = 'idle';
    for (let t = 0; t <= 2000; t += 33) {
      state = tr.update({
        p: p0, bothOpen: true, trusted: true, handMissing: false,
        bothMissing: false, allowed: true, nowMs: t, dtMs: 33,
      }).state;
    }
    measure(`P₀ = ${p0} hằng lúc nghỉ 2 s → tracker`, state);
  }
  // 1e. P₀ + nhiễu đo (σ_P = ε√2, ε = jitter tương đối cỡ tay từng tay):
  // P₀ = 0,08, ε = 2% → σ_P ≈ 0,028: tracker có nhấp nháy intent lúc nghỉ?
  for (const eps of [0.01, 0.02, 0.03, 0.05]) {
    const rng = mulberry32(555);
    const sigP = eps * Math.SQRT2;
    const tr = new TwoHandViewportRotateTracker();
    let intentFrames = 0;
    let rotatingFrames = 0;
    for (let t = 0; t <= 5000; t += 33) {
      const p = 0.08 + gauss(rng) * sigP;
      const st = tr.update({
        p, bothOpen: true, trusted: true, handMissing: false,
        bothMissing: false, allowed: true, nowMs: t, dtMs: 33,
      }).state;
      if (st === 'intent') intentFrames++;
      if (st === 'rotating') rotatingFrames++;
    }
    measure(
      `P₀ = 0,08 + nhiễu ε = ${eps} (σ_P ≈ ${sigP.toFixed(3)}) lúc nghỉ 5 s`,
      `intent ${intentFrames} khung, rotating ${rotatingFrames} khung / 152 khung`,
    );
  }
}

// ===========================================================================
// §2 — (b) P ổn định khi push/pull hết cỡ + tỉ lệ confirm của tracker thật.
// Hình học: s ∝ 1/d (phối cảnh) → P = ln(sR/sL) = ln(dL/dR). Tay nghỉ ở 50 cm;
// đẩy/kéo biên Δ cm mỗi tay: dR = 50−Δ, dL = 50+Δ.
// Nhiễu P thô: σ_P = ε√2 (ε = jitter tương đối cỡ tay; 2% = MediaPipe thật
// thường gặp, 5% = harness xấu nhất V49). Tracker lọc One Euro 1 Hz bên trong.
// ===========================================================================
console.log('--- §2: (b) P ổn định push/pull + tỉ lệ confirm (tracker thật) ---');
{
  // 2a. Lưới hình học: P theo biên đẩy/kéo Δ (không nhiễu).
  for (const d of [5, 10, 15, 20]) {
    const p = Math.log((50 + d) / (50 - d));
    measure(`Đẩy/kéo ±${d} cm quanh 50 cm → P ổn định = ${p.toFixed(3)}`, p >= 0.12 ? '≥ ngưỡng vào 0,12' : 'dưới ngưỡng');
  }
  measure('Đẩy phải 45 cm + kéo trái 60 cm → P', `${Math.log(60 / 45).toFixed(3)}`);
  measure('Đẩy phải 40 cm + kéo trái 55 cm → P', `${Math.log(55 / 40).toFixed(3)}`);
  // 2b. Độ trễ lọc One Euro 1 Hz trên ramp thật (P 0 → 0,20 trong 300 ms):
  // đo thời gian từ lúc bắt đầu ramp tới khi P đã lọc ≥ 0,12.
  // (Bước nhảy tức thời không có ý nghĩa đo — mẫu đầu tiên của OneEuro
  // luôn đi qua thẳng, xem filter(): xPrev null → trả x.)
  {
    const f = new OneEuroFilter(1.0, 0, 1.0, Infinity);
    let tCross = -1;
    for (let t = 0; t <= 2000; t += 33) {
      const pRaw = 0.2 * Math.min(1, t / 300);
      const pf = f.filter(pRaw, t);
      if (tCross < 0 && pf >= 0.12) tCross = t;
    }
    measure('Ramp P 0 → 0,20 trong 300 ms: P đã lọc chạm 0,12 sau', `${tCross} ms (từ lúc bắt đầu đẩy)`);
  }
  // 2c. Tỉ lệ confirm: P ramp 0 → P_stable trong 300 ms, giữ + nhiễu, 20 lần.
  // Đếm: vào intent / confirm rotating / thời gian tới rotating / góc quay sau 1 s.
  const runTrials = (pStable: number, eps: number, trials: number): void => {
    const sigP = eps * Math.SQRT2;
    let intents = 0;
    let confirms = 0;
    let totalTimeToRot = 0;
    let totalYaw = 0;
    for (let k = 0; k < trials; k++) {
      const rng = mulberry32(7000 + k * 13 + Math.round(pStable * 100) * 7 + Math.round(eps * 1000));
      const tr = new TwoHandViewportRotateTracker();
      let sawIntent = false;
      let tRot = -1;
      let yaw = 0;
      let prevState = 'idle';
      for (let t = 0; t <= 3000; t += 33) {
        const ramp = Math.min(1, t / 300);
        const p = pStable * ramp + gauss(rng) * sigP;
        const u = tr.update({
          p, bothOpen: true, trusted: true, handMissing: false,
          bothMissing: false, allowed: true, nowMs: t, dtMs: 33,
        });
        if (u.state === 'intent') sawIntent = true;
        if (prevState !== 'rotating' && u.state === 'rotating' && tRot < 0) tRot = t;
        if (u.state === 'rotating') yaw += u.deltaYawDeg;
        prevState = u.state;
      }
      if (sawIntent) intents++;
      if (tRot >= 0) {
        confirms++;
        totalTimeToRot += tRot;
        totalYaw += yaw;
      }
    }
    measure(
      `P_stable = ${pStable}, ε = ${eps} (σ_P ≈ ${sigP.toFixed(3)}), ${trials} lần`,
      `intent ${intents}/${trials}, confirm ${confirms}/${trials}` +
        (confirms > 0
          ? `, tới rotating TB ${(totalTimeToRot / confirms).toFixed(0)} ms, góc sau ~1 s quay TB ${(totalYaw / confirms).toFixed(1)}°`
          : ', không lần nào quay được'),
    );
  };
  for (const p of [0.12, 0.15, 0.2, 0.3]) {
    runTrials(p, 0.02, 20);
  }
  runTrials(0.15, 0.05, 20);
  runTrials(0.2, 0.05, 20);
}

// ===========================================================================
// §3 — (c) Kill-switch G12 50 ms vs cổng 2 tay 60 ms (median thật D0(a)).
// 3a. Cổng: TwoHandGate thật, median hằng 29/49/54/59/60/61/100 ms, 10 s.
// 3b. Giết: tracker đang rotating + median từng khung (hằng, hoặc trung vị
//     trượt 30 khung của thời gian suy luận ~ N(μ, 8 ms)). Đếm số khung tới
//     khi bị giết (panel :1406–1419: rotating + median > 50 → reset).
// ===========================================================================
console.log('--- §3: (c) Kill-switch 50 ms vs cổng 60 ms ---');
{
  for (const med of [29, 49, 54, 59, 60, 61, 100]) {
    const g = new TwoHandGate();
    let tEnable = -1;
    for (let t = 0; t <= 10000; t += 33) {
      if (g.update(med, 30, t, false) && tEnable < 0) tEnable = t;
    }
    measure(`Cổng 2 tay, median hằng ${med} ms`, tEnable >= 0 ? `MỞ sau ${tEnable} ms (latched)` : 'KHÔNG BAO GIỜ MỞ');
  }
  // 3b. Tuổi thọ phiên rotating dưới kill-switch (median hằng).
  const lifetimeConst = (med: number, trials: number): void => {
    let killed = 0;
    let totalFrames = 0;
    let killedIn1 = 0;
    for (let k = 0; k < trials; k++) {
      const tr = new TwoHandViewportRotateTracker();
      let frames = 0;
      let dead = false;
      // Đưa tracker vào rotating trước (P = 0,20 hằng, median không giết ở intent).
      for (let t = 0; t <= 3000 && !dead; t += 33) {
        const u = tr.update({
          p: 0.2, bothOpen: true, trusted: true, handMissing: false,
          bothMissing: false, allowed: true, nowMs: t, dtMs: 33,
        });
        if (u.state === 'rotating') {
          frames++;
          if (med > HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS) {
            dead = true;
            killed++;
            if (frames <= 1) killedIn1++;
          }
          if (frames >= 60) break; // sống 2 s → dừng đếm
        }
      }
      totalFrames += frames;
    }
    measure(
      `Phiên rotating, median hằng ${med} ms, ${trials} lần`,
      `bị giết ${killed}/${trials}, chết trong 1 khung đầu ${killedIn1}, tuổi thọ TB ${(totalFrames / trials).toFixed(1)} khung`,
    );
  };
  for (const med of [29, 49, 54, 60]) lifetimeConst(med, 20);
  // 3c. Median dao động: thời gian suy luận từng khung ~ N(μ, σ),
  // trung vị trượt 30 khung (đúng cách panel đo median). Quét σ để xem
  // kết luận "máy μ = 49 vẫn chết" có bền không.
  const lifetimeJitter = (mu: number, sig: number, trials: number): void => {
    let killed = 0;
    let totalFrames = 0;
    let survived2s = 0;
    for (let k = 0; k < trials; k++) {
      const rng = mulberry32(9000 + k * 29 + Math.round(mu) * 3 + Math.round(sig));
      const window: number[] = [];
      const medianOf = (xs: number[]): number => {
        const s = [...xs].sort((a, b) => a - b);
        return s[Math.floor(s.length / 2)];
      };
      const tr = new TwoHandViewportRotateTracker();
      let frames = 0;
      let dead = false;
      for (let t = 0; t <= 4000 && !dead; t += 33) {
        window.push(Math.max(5, mu + gauss(rng) * sig));
        if (window.length > 30) window.shift();
        const med = window.length >= 30 ? medianOf(window) : mu;
        const u = tr.update({
          p: 0.2, bothOpen: true, trusted: true, handMissing: false,
          bothMissing: false, allowed: true, nowMs: t, dtMs: 33,
        });
        if (u.state === 'rotating') {
          frames++;
          if (med > HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS) {
            dead = true;
            killed++;
          }
        }
      }
      totalFrames += frames;
      if (!dead && frames >= 60) survived2s++;
    }
    measure(
      `Phiên rotating, median dao động μ = ${mu} ms (σ ${sig} ms, cửa sổ 30), ${trials} lần`,
      `bị giết ${killed}/${trials}, sống trọn 2 s ${survived2s}/${trials}, tuổi thọ TB ${(totalFrames / trials).toFixed(1)} khung`,
    );
  };
  lifetimeJitter(54, 8, 20);
  lifetimeJitter(49, 4, 20);
  lifetimeJitter(49, 8, 20);
  lifetimeJitter(49, 12, 20);
}

// ===========================================================================
// §4 — (d) spanRatio lúc push/pull vs lúc nghỉ: zoom có đua với xoay không?
// Hình học phối cảnh: lm9 lệch tâm x0 (chuẩn hoá ảnh) thì khi tay tiến/lùi,
// vị trí ảnh của lm9 nhân với d0/d. span = x0·(d0/dR + d0/dL);
// spanRatio = span/span0 = (d0/dR + d0/dL)/2. x0 = 0,10 (2 tay mở cạnh nhau,
// lm9 cách nhau ~0,20 bề rộng ảnh — giá trị hình học, không phải số đo).
// Đua thật: lái CẢ zoom tracker + viewport tracker + arbiter thật cùng lúc
// trên cùng quỹ đạo push/pull (P + span cùng ramp), 20 lần, có nhiễu.
// ===========================================================================
console.log('--- §4: (d) spanRatio push/pull — zoom đua với xoay? ---');
{
  // 4a. Lưới hình học: P và spanRatio theo biên đẩy/kéo Δ (nghỉ 50 cm).
  for (const d of [5, 10, 15, 20, 25]) {
    const p = Math.log((50 + d) / (50 - d));
    const spanRatio = (50 / (50 - d) + 50 / (50 + d)) / 2;
    measure(
      `Đẩy/kéo ±${d} cm → P = ${p.toFixed(3)}, spanRatio = ${spanRatio.toFixed(3)}`,
      `${p >= 0.12 ? 'P VƯỢT 0,12' : 'P chưa tới'} · ${spanRatio - 1 >= 0.1 ? 'span VƯỢT 10% (zoom vào được)' : 'span chưa tới 10%'}`,
    );
  }
  // 4b. Đua thật: quỹ đạo push/pull ramp 400 ms tới (P_stable, spanRatio_stable
  // theo hình học), nhiễu P σ_P (ε = 2%) + nhiễu span 2%; arbiter thật.
  // CẶP (P, spanRatio) LẤY ĐÚNG HÌNH HỌC §4a — không tách rời: Δ=10 cm →
  // (0,405; 1,042); Δ=15 → (0,619; 1,099); Δ=20 → (0,847; 1,19).
  // Thêm 1 kịch bản hỗn hợp: đẩy yếu (P = 0,20) + xòe ngang (span 1,19)
  // — tay vừa đẩy vừa dang ra, trường hợp thật ngoài push/pull thuần.
  const race = (pStable: number, spanStable: number, trials: number, label = ''): void => {
    let zoomFirst = 0;
    let viewportFirst = 0;
    let tie = 0;
    let viewportConfirmed = 0;
    let neverConfirm = 0;
    for (let k = 0; k < trials; k++) {
      const rng = mulberry32(11000 + k * 17 + Math.round(pStable * 100));
      const zoom = new TwoHandZoomTracker();
      const vp = new TwoHandViewportRotateTracker();
      const arb = new TwoHandGestureArbiter();
      let winner: 'zoom' | 'viewport' | 'tie' | null = null;
      let vpConfirmed = false;
      let prevZoom = 'idle';
      let prevVp = 'idle';
      for (let t = 0; t <= 3000; t += 33) {
        const ramp = Math.min(1, t / 400);
        const p = pStable * ramp + gauss(rng) * 0.028;
        const span = 0.2 * (1 + (spanStable - 1) * ramp) * (1 + gauss(rng) * 0.02);
        const allowed = arb.current === null || arb.current === 'viewport';
        const zu = zoom.update(span, true, t);
        const vu = vp.update({
          p, bothOpen: true, trusted: true, handMissing: false,
          bothMissing: false, allowed, nowMs: t, dtMs: 33,
        });
        const zoomJust = prevZoom !== 'zooming' && zu.state === 'zooming';
        const vpJust = prevVp !== 'rotating' && vu.state === 'rotating';
        if (vpJust) vpConfirmed = true;
        arb.update({
          zoomState: zu.state, viewportState: vu.state,
          zoomJustConfirmed: zoomJust, viewportJustConfirmed: vpJust,
          zoomSignal: Math.abs(zu.spanRatio - 1), viewportSignal: vu.signalAbs,
          handsPresent: true,
        });
        if (winner === null) {
          if (zoomJust && vpJust) winner = 'tie';
          else if (zoomJust) winner = 'zoom';
          else if (vpJust) winner = 'viewport';
        }
        prevZoom = zu.state;
        prevVp = vu.state;
        if (winner !== null && t > 1500) break;
      }
      if (winner === 'zoom') zoomFirst++;
      else if (winner === 'viewport') viewportFirst++;
      else if (winner === 'tie') tie++;
      else neverConfirm++;
      if (vpConfirmed) viewportConfirmed++;
    }
    measure(
      `Đua${label}: P_stable = ${pStable}, spanRatio_stable = ${spanStable}, ${trials} lần`,
      `zoom trước ${zoomFirst}, xoay trước ${viewportFirst}, hòa ${tie}, không bên nào confirm ${neverConfirm}, xoay confirm được ${viewportConfirmed}/${trials}`,
    );
  };
  // Cặp đúng hình học push/pull thuần (Δ = 10/15/20 cm).
  race(0.405, 1.042, 20, ' (Δ=10 cm)');
  race(0.619, 1.099, 20, ' (Δ=15 cm)');
  race(0.847, 1.19, 20, ' (Δ=20 cm)');
  // Hỗn hợp: đẩy yếu + xòe ngang (không phải push/pull thuần).
  race(0.2, 1.19, 20, ' (hỗn hợp: đẩy yếu + xòe ngang)');
}

// ===========================================================================
// §5 — (e) 20 lần xoay mô phỏng: đếm intent / confirm / kill (đầy đủ đường
// ống: cổng mở + tracker + kill-switch; zoom không tranh — span giữ hằng).
// Median 54 ms (máy user D0(a)) vs 49 ms (máy nhanh hơn 5 ms).
// ===========================================================================
console.log('--- §5: (e) 20 lần xoay mô phỏng — intent / confirm / kill ---');
{
  const run20 = (pStable: number, eps: number, muMedian: number): void => {
    const sigP = eps * Math.SQRT2;
    let intents = 0;
    let confirms = 0;
    let kills = 0;
    let rotated1s = 0;
    let totalYaw = 0;
    for (let k = 0; k < 20; k++) {
      const rng = mulberry32(13000 + k * 31 + Math.round(pStable * 100));
      const win: number[] = [];
      const medianOf = (xs: number[]): number => {
        const s = [...xs].sort((a, b) => a - b);
        return s[Math.floor(s.length / 2)];
      };
      const tr = new TwoHandViewportRotateTracker();
      let sawIntent = false;
      let sawConfirm = false;
      let killed = false;
      let rotFrames = 0;
      let yaw = 0;
      for (let t = 0; t <= 3000 && !killed; t += 33) {
        win.push(Math.max(5, muMedian + gauss(rng) * 8));
        if (win.length > 30) win.shift();
        const med = win.length >= 30 ? medianOf(win) : muMedian;
        const ramp = Math.min(1, t / 300);
        const p = pStable * ramp + gauss(rng) * sigP;
        const u = tr.update({
          p, bothOpen: true, trusted: true, handMissing: false,
          bothMissing: false, allowed: true, nowMs: t, dtMs: 33,
        });
        if (u.state === 'intent') sawIntent = true;
        if (u.state === 'rotating') {
          if (!sawConfirm) sawConfirm = true;
          rotFrames++;
          yaw += u.deltaYawDeg;
          if (med > HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS) {
            killed = true; // panel :1406–1419: rotating + median > 50 → reset
          }
        }
      }
      if (sawIntent) intents++;
      if (sawConfirm) confirms++;
      if (killed) kills++;
      if (rotFrames >= 30) rotated1s++;
      totalYaw += yaw;
    }
    measure(
      `P = ${pStable}, ε = ${eps}, median μ = ${muMedian} ms — 20 lần`,
      `intent ${intents}/20, confirm ${confirms}/20, bị giết ${kills}/20, quay ≥ 1 s ${rotated1s}/20, góc TB ${confirms > 0 ? (totalYaw / confirms).toFixed(1) : '0'}°`,
    );
  };
  run20(0.15, 0.02, 54);
  run20(0.2, 0.02, 54);
  run20(0.2, 0.02, 49);
  run20(0.2, 0.05, 54);
}

// ===========================================================================
// §6 — Phân biệt (b) vs (c) lỗi cầm vật nhỏ (findNearestHandTarget THẬT).
// Kệ 6 vật: slotX = (idx − 2,5) × 0,16 (bước reconcile handSession.ts:379).
// Vật nhỏ thử: cột slotX = −0,08. Vật bàn thách đấu (b): cốc ở mép sau bàn.
// ===========================================================================
console.log('--- §6: Phân biệt (b) luật hơn-hẳn vs (c) ra khỏi vùng kệ ---');
{
  const mkInst = (
    id: string, asset: string, slot: 'shelf' | 'bench', pos: [number, number, number],
  ): SceneInstance =>
    ({
      instanceId: id, assetId: asset, assetVersion: '1',
      parentZone: 'bench-main', transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
      visible: true, locked: false,
      instanceState: { attachmentSlot: slot },
    }) as unknown as SceneInstance;
  const shelfItems = [-0.4, -0.24, -0.08, 0.08, 0.24, 0.4].map((sx, i) =>
    mkInst(`shelf-${i}`, `OL3D-EQP-SHF-${i}`, 'shelf', [sx, SHELF_Y_M, SHELF_Z_M]),
  );
  const smallTarget = shelfItems[2]; // slotX = −0,08
  const noBench: SceneInstance[] = [...shelfItems];
  const grab = (
    instances: SceneInstance[], x: number, z: number, h: number,
    rawZ: number,
  ): SceneInstance | null =>
    findNearestHandTarget(
      instances, x, z, h, new Set<string>(), null, 1000,
      { x, z: rawZ, heightM: h },
    );
  // 6a. (a) Nhiễu Z đơn thuần: nhắm đúng tâm vật nhỏ, nhiễu Z σ = 10/14 mm
  // (+ nhiễu X 5 mm), 1000 mẫu — bao nhiêu mẫu rớt khỏi 20 cm?
  for (const sigZ of [0.01, 0.014]) {
    const rng = mulberry32(17000 + Math.round(sigZ * 100000));
    let fails = 0;
    let maxD = 0;
    for (let i = 0; i < 1000; i++) {
      const x = -0.08 + gauss(rng) * 0.005;
      const z = -0.44 + gauss(rng) * sigZ;
      const got = grab(noBench, x, z, 0.138, z);
      if (got !== smallTarget) fails++;
      const d = Math.hypot(-0.08 - x, 0, SHELF_Z_M - z);
      if (d > maxD) maxD = d;
    }
    measure(
      `(a) Nhắm đúng tâm + nhiễu Z σ = ${sigZ * 1000} mm, 1000 mẫu`,
      `trượt ${fails}/1000, d tới tâm lớn nhất ${maxD.toFixed(3)} m (ngưỡng 0,20 m)`,
    );
  }
  // 6b. (c) Biên vùng kệ lúc chụm: quét z, cao, x — điểm nào thì mất vật kệ?
  {
    const at = (x: number, z: number, h: number): string => {
      const got = grab(noBench, x, z, h, z);
      return got === smallTarget ? 'kệ' : got === null ? 'null' : 'khác';
    };
    measure('Điểm nhắm chuẩn (−0,08; −0,44; 0,138)', at(-0.08, -0.44, 0.138));
    for (const z of [-0.44, -0.42, -0.41, -0.4, -0.39, -0.38, -0.35]) {
      measure(`Quét z = ${z} (x = −0,08, cao 0,138)`, at(-0.08, z, 0.138));
    }
    for (const h of [0.02, 0.03, 0.05, 0.138, 0.3, 0.32, 0.33, 0.35]) {
      measure(`Quét cao = ${h} (x = −0,08, z = −0,44)`, at(-0.08, -0.44, h));
    }
    for (const x of [-0.08, -0.05, 0.0, 0.05, 0.1]) {
      measure(`Quét x = ${x} (z = −0,44, cao 0,138)`, at(x, -0.44, 0.138));
    }
  }
  // 6c. (c) Monte Carlo co tay lúc chụm: điểm chụm lệch khỏi điểm nhắm
  // Δz ~ N(+0,02, 0,015) (lui ra), Δcao ~ N(0, 0,02), Δx ~ N(0, 0,02).
  {
    const rng = mulberry32(19000);
    let shelf = 0;
    let nul = 0;
    let other = 0;
    for (let i = 0; i < 2000; i++) {
      const x = -0.08 + gauss(rng) * 0.02;
      const z = -0.44 + 0.02 + gauss(rng) * 0.015;
      const h = 0.138 + gauss(rng) * 0.02;
      const got = grab(noBench, x, z, h, z);
      if (got === smallTarget) shelf++;
      else if (got === null) nul++;
      else other++;
    }
    measure(
      '(c) Co tay lúc chụm (Δz +0,02±0,015; Δcao ±0,02; Δx ±0,02), 2000 mẫu',
      `trúng kệ ${shelf}/2000, null ${nul}/2000, khác ${other}/2000`,
    );
  }
  // 6d. (b) Luật hơn-hẳn: cốc bàn ở mép sau (x = −0,08, z = −0,435 — kẹp
  // tâm vật benchMath.ts:40–41) thách đấu vật kệ nhỏ; quét sai số nhắm Δx.
  {
    const benchCup = mkInst('bench-cup', 'OL3D-EQP-BKR-0001', 'bench', [-0.08, 0, -0.435]);
    const withBench = [...shelfItems, benchCup];
    const nameOf = (got: SceneInstance | null): string =>
      got === null
        ? 'null'
        : got === smallTarget
          ? 'KỆ-ĐÍCH'
          : got.instanceId === 'bench-cup'
            ? 'BÀN (cầm nhầm)'
            : `KỆ-KỀ (${got.instanceId})`;
    for (const aimErr of [0, 0.02, 0.05, 0.08, 0.1]) {
      const x = -0.08 + aimErr;
      const got = grab(withBench, x, -0.44, 0.138, -0.44);
      const dS = Math.hypot(-0.08 - x, (SHELF_Y_M - 0.138) * 0.5, SHELF_Z_M - -0.44);
      const dB = Math.hypot(-0.08 - x, (0 - 0.138) * 0.5, -0.435 - -0.44);
      measure(
        `(b) Sai số nhắm Δx = ${aimErr} m, cốc bàn ở mép sau → thắng: ${nameOf(got)}`,
        `d_kệ = ${dS.toFixed(3)} m, d_bàn = ${dB.toFixed(3)} m, luật: kệ thắng khi d_kệ + 0,05 ≤ d_bàn`,
      );
    }
    // 6e. (b) quét vị trí cốc bàn theo z: cốc phải xa tới đâu thì (b) hết?
    for (const bz of [-0.435, -0.4, -0.35, -0.3, -0.2]) {
      const cup = mkInst('bench-cup', 'OL3D-EQP-BKR-0001', 'bench', [-0.08, 0, bz]);
      const got = grab([...shelfItems, cup], -0.03, -0.44, 0.138, -0.44); // nhắm lệch 5 cm
      measure(
        `(b) Nhắm lệch 5 cm, cốc bàn ở z = ${bz} → thắng`,
        nameOf(got),
      );
    }
  }
  // 6f. Kiểm chứng isShelfZone tại điểm chụm chuẩn (điểm neo của (c)).
  check(isShelfZone({ x: -0.08, z: -0.44, heightM: 0.138 }), 'isShelfZone(điểm nhắm chuẩn) = true');
  check(!isShelfZone({ x: -0.08, z: -0.39, heightM: 0.138 }), 'isShelfZone(z = −0,39) = false (ra khỏi vùng)');
  check(!isShelfZone({ x: -0.08, z: -0.44, heightM: 0.35 }), 'isShelfZone(cao = 0,35) = false (ra khỏi vùng)');
}

// ===========================================================================
// Tổng kết.
// ===========================================================================
console.log(`\n=== TỔNG: ${passed} PASS, ${failed} FAIL ===`);
if (failed > 0) process.exit(1);
