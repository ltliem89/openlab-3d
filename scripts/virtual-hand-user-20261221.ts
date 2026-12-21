/**
 * NGƯỜI DÙNG ẢO OpenLab 3D (21/12/2026, làn A) — lệnh user 08:07:
 * CLB tự xây phương án đo theo cấp độ, đóng vai người dùng ảo thử
 * tính năng, thu thập thông số, tự cải tiến, không đợi user; chỉ việc
 * thật khó (tay thật cuối cùng) mới chờ user.
 *
 * Cách đo: sinh chuỗi landmark tay tổng hợp 21 điểm có nhiễu thực tế
 * (jitter Gaussian 1–3 mm, rung tay tần số thấp, mất dấu ngắn
 * 0,2–1 s, suy luận 15–30 fps biến thiên, che ngón khi xoay cổ tay)
 * rồi lái ĐÚNG các module logic thuần hiện có (HandIntentMachine,
 * TwoHandZoom/RotateTracker, handBaseline, và 5 nguyên mẫu Iron Man).
 * Mỗi cử chỉ ≥100 lượt ý định + ≥100 lượt không-ý-định (oan), hạt
 * giống ngẫu nhiên khác nhau; tham số chỉnh trên hạt giống TUNING,
 * phán quyết trên hạt giống EVAL riêng (không overfit hạt giống).
 *
 * Cổng mô phỏng: đúng ý ≥80%, oan ≤5%. KHÔNG nới cổng cho xanh.
 * Số ảo KHÔNG thay cổng tay thật cuối cùng (oan ≤1/20, đúng ý ≥16/20).
 *
 * Chạy: npx tsx scripts/virtual-hand-user-20261221.ts
 */
import {
  HandIntentMachine,
  TwoHandRotateTracker,
  TwoHandZoomTracker,
  classifyFingerPose,
  computePinchRatio,
  isGrabPinch,
  isZoomOpenPose,
  rotateAngleFromHands,
  rotateDeltaYawDeg,
  spanBetweenLm9,
  type BenchPoint,
  type Landmark,
} from '../src/hand-tracking/handMath';
import {
  SMOOTHING_PARAMS_PROPOSED,
  SmoothedHandPoint,
  type SmoothingParams,
} from '../src/hand-tracking/handSmoothingPrototype';
import {
  WIRING_PARAMS_PROPOSED,
  WireDragSession,
  type TerminalRef,
  type WireEndRef,
  type WiringParams,
} from '../src/hand-tracking/handWiringPrototype';
import {
  KNOB_PARAMS_PROPOSED,
  KnobTwistSession,
  palmCenter,
  wristRollDeg,
  type KnobParams,
} from '../src/hand-tracking/handKnobPointPrototype';
import {
  PourSession,
  StirTracker,
} from '../src/hand-tracking/handPourStirPrototype';
import { TwoPinchMagnifierSession } from '../src/hand-tracking/handMagnifierPageLockPrototype';
import {
  handBaselineSnapshot,
  recordHandBaselineGrab,
  recordHandBaselineLatency,
  recordHandBaselineRelease,
  recordHandBaselineTap,
  resetHandBaseline,
  startHandBaselineSession,
} from '../src/hand-tracking/handBaseline';

// ---------------------------------------------------------------------------
// RNG có hạt giống + phân phối
// ---------------------------------------------------------------------------

class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    // mulberry32
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(lo: number, hi: number): number {
    return lo + this.next() * (hi - lo);
  }
  gauss(mean = 0, sd = 1): number {
    let u = 0;
    let v = 0;
    while (u === 0) u = this.next();
    while (v === 0) v = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
}

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));
const smooth = (x: number): number => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** Giá trị quỹ đạo: giữ `from` tới t0, chuyển mượt tới `to` tại t1. */
function ramp(t: number, t0: number, t1: number, from: number, to: number): number {
  if (t <= t0) return from;
  if (t >= t1) return to;
  return from + (to - from) * smooth((t - t0) / (t1 - t0));
}
const median = (xs: number[]): number => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const pct = (n: number, d: number): number => (d === 0 ? NaN : (100 * n) / d);
const f1 = (v: number): string => (Number.isFinite(v) ? v.toFixed(1) : '—');

// ---------------------------------------------------------------------------
// Người dùng ảo: sinh 21 landmark từ tư thế ý định + nhiễu
// ---------------------------------------------------------------------------

/** Bề ngang khung ảnh quy đổi mặt bàn (mm) — jitter mm → đơn vị ảnh. */
const IMAGE_WIDTH_MM = 1200;

export interface VirtualHandSpec {
  /** Tâm lòng bàn tay, mm mặt bàn (x ngang, y dọc xuống). */
  centerMm: { x: number; y: number };
  /** Góc lăn cổ tay (độ, 0 = ngón hướng lên). */
  rollDeg: number;
  /** Tỉ lệ chụm ý định |4−8|/|0−9| (0,15 chụm chặt, 0,8 mở). */
  pinchRatio: number;
  pose: 'open' | 'pinch' | 'fist' | 'partial';
  /** Cỡ tay |0−9| đơn vị ảnh chuẩn hoá (0,15–0,23 tuỳ khoảng cách). */
  handSizeImg: number;
  /** Che ngón 0..1 (xoay cổ tay): nhiễu đầu ngón cái/trỏ tăng + tỉ lệ
   *  chụm đo được bị đẩy cao hơn thật (ngón cái khuất sau ngón trỏ). */
  occlusion: number;
  /** Jitter landmark Gaussian (mm mặt bàn), 1–3. */
  jitterMm: number;
}

type Pt = { u: number; v: number };
const lerpPt = (a: Pt, b: Pt, k: number): Pt => ({
  u: a.u + (b.u - a.u) * k,
  v: a.v + (b.v - a.v) * k,
});

/**
 * Dựng 21 landmark trong hệ cục bộ (u = ngang, v = dọc ngón, đơn vị =
 * cỡ tay |0−9|) thoả đúng hình học mà classifyFingerPose/isGrabPinch
 * kiểm (ngón duỗi |tip−mcp| > 0,5; ngón cái mở |4−9| > 0,6), rồi quay
 * theo góc lăn, co giãn theo cỡ tay, dịch tâm và cộng nhiễu.
 */
function makeLandmarks(rng: Rng, spec: VirtualHandSpec): Landmark[] {
  const mcp: Record<string, Pt> = {
    index: { u: -0.38, v: 0.92 },
    middle: { u: 0, v: 1 },
    ring: { u: 0.35, v: 0.94 },
    pinky: { u: 0.65, v: 0.82 },
  };
  const extTip: Record<string, Pt> = {
    index: { u: -0.42, v: 1.82 },
    middle: { u: 0, v: 1.95 },
    ring: { u: 0.38, v: 1.85 },
    pinky: { u: 0.72, v: 1.58 },
  };
  const curlTip: Record<string, Pt> = {
    index: { u: -0.36, v: 1.16 },
    middle: { u: 0.02, v: 1.23 },
    ring: { u: 0.34, v: 1.17 },
    pinky: { u: 0.62, v: 1.03 },
  };
  const extended: Record<string, boolean> =
    spec.pose === 'fist'
      ? { index: false, middle: false, ring: false, pinky: false }
      : spec.pose === 'partial'
        ? { index: true, middle: true, ring: false, pinky: false }
        : { index: true, middle: true, ring: true, pinky: true };
  const tip: Record<string, Pt> = {};
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    tip[f] = extended[f] ? extTip[f] : curlTip[f];
  }
  // Đầu ngón cái: đặt cách đầu ngón trỏ đúng pinchRatio (đơn vị cỡ tay)
  // theo hướng chéo xuống-trái; nắm đấm thì ép vào lòng bàn tay.
  const thumbDir = { u: -0.55, v: -0.835 };
  const thumbTip: Pt =
    spec.pose === 'fist'
      ? { u: 0.05, v: 0.62 }
      : {
          u: tip.index.u + thumbDir.u * spec.pinchRatio,
          v: tip.index.v + thumbDir.v * spec.pinchRatio,
        };
  const local: Pt[] = new Array(21);
  local[0] = { u: 0, v: 0 }; // cổ tay
  local[1] = { u: -0.28, v: 0.18 };
  local[2] = { u: -0.48, v: 0.38 };
  local[3] = lerpPt(local[2], thumbTip, 0.55);
  local[4] = thumbTip;
  const fingers: Array<[string, number]> = [
    ['index', 5],
    ['middle', 9],
    ['ring', 13],
    ['pinky', 17],
  ];
  for (const [name, base] of fingers) {
    local[base] = mcp[name];
    local[base + 1] = lerpPt(mcp[name], tip[name], 0.45);
    local[base + 2] = lerpPt(mcp[name], tip[name], 0.75);
    local[base + 3] = tip[name];
  }
  // Quay theo góc lăn: trục v (ngón) lệch khỏi hướng lên rollDeg.
  const roll = (spec.rollDeg * Math.PI) / 180;
  const dirU = { x: Math.cos(roll), y: Math.sin(roll) };
  const dirV = { x: Math.sin(roll), y: -Math.cos(roll) };
  const palmLocal = { u: 0.1, v: 0.85 };
  const cx = 0.5 + spec.centerMm.x / IMAGE_WIDTH_MM;
  const cy = 0.5 + spec.centerMm.y / IMAGE_WIDTH_MM;
  const sigmaImg = spec.jitterMm / IMAGE_WIDTH_MM;
  return local.map((p, i) => {
    const du = (p.u - palmLocal.u) * spec.handSizeImg;
    const dv = (p.v - palmLocal.v) * spec.handSizeImg;
    let x = cx + du * dirU.x + dv * dirV.x;
    let y = cy + du * dirU.y + dv * dirV.y;
    // Che ngón: đầu ngón cái (4) + trỏ (8) nhiễu mạnh hơn, ngón cái bị
    // đẩy ra xa ngón trỏ (tỉ lệ chụm đo cao hơn thật).
    const tipFactor = i === 4 || i === 8 ? 1 + 3 * spec.occlusion : 1;
    x += rng.gauss(0, sigmaImg * tipFactor);
    y += rng.gauss(0, sigmaImg * tipFactor);
    if (i === 4 && spec.occlusion > 0) {
      const bias = spec.occlusion * 0.06 * spec.handSizeImg;
      x += (thumbDir.u * dirU.x + thumbDir.v * dirV.x) * bias;
      y += (thumbDir.u * dirU.y + thumbDir.v * dirV.y) * bias;
    }
    return { x, y, z: rng.gauss(0, sigmaImg) };
  });
}

interface FrameClock {
  times: number[];
  fps: number;
  /** Khoảng mất dấu [startMs, endMs] hoặc null. */
  loss: [number, number] | null;
}

/** Đồng hồ khung: fps 15–30 mỗi lượt, dt biến thiên ±20%. */
function makeClock(
  rng: Rng,
  durationMs: number,
  lossProb: number,
  lossLenMs: [number, number] = [200, 1000],
): FrameClock {
  const fps = rng.range(15, 30);
  const times: number[] = [0];
  let t = 0;
  while (t < durationMs) {
    t += (1000 / fps) * rng.range(0.8, 1.25);
    times.push(t);
  }
  let loss: [number, number] | null = null;
  if (rng.chance(lossProb)) {
    const start = rng.range(durationMs * 0.15, durationMs * 0.7);
    loss = [start, start + rng.range(lossLenMs[0], lossLenMs[1])];
  }
  return { times, fps, loss };
}
const isLost = (clock: FrameClock, t: number): boolean =>
  clock.loss !== null && t >= clock.loss[0] && t <= clock.loss[1];

/** Rung tay tần số thấp + trôi tâm ngẫu nhiên cho một lượt. */
class Tremor {
  private phaseX = 0;
  private phaseY = 0;
  private freq = 0;
  private amp = 0;
  constructor(rng: Rng) {
    this.phaseX = rng.range(0, Math.PI * 2);
    this.phaseY = rng.range(0, Math.PI * 2);
    this.freq = rng.range(6, 11); // Hz rung sinh lý
    this.amp = rng.range(0.6, 1.8); // mm
  }
  offset(tMs: number): { x: number; y: number } {
    const w = (2 * Math.PI * this.freq * tMs) / 1000;
    return {
      x: this.amp * Math.sin(w + this.phaseX),
      y: this.amp * 0.7 * Math.sin(w * 0.93 + this.phaseY),
    };
  }
}

interface TrialResult {
  success: boolean;
  latencyMs: number;
  extra?: number;
}
interface GestureScore {
  name: string;
  intentN: number;
  intentOk: number;
  falseN: number;
  falsePos: number;
  latencyMedianMs: number;
  note: string;
}
function score(
  name: string,
  intent: TrialResult[],
  falseTrials: TrialResult[],
  note: string,
): GestureScore {
  return {
    name,
    intentN: intent.length,
    intentOk: intent.filter((r) => r.success).length,
    falseN: falseTrials.length,
    falsePos: falseTrials.filter((r) => r.success).length,
    latencyMedianMs: median(
      intent.filter((r) => r.success).map((r) => r.latencyMs),
    ),
    note,
  };
}
const gateOk = (s: GestureScore): boolean =>
  pct(s.intentOk, s.intentN) >= 80 && pct(s.falsePos, s.falseN) <= 5;

const bench = (mm: { x: number; y: number }): BenchPoint => ({
  x: mm.x / 1000,
  z: mm.y / 1000,
  heightM: 0.15,
});

/** Lái HandIntentMachine bằng một quỹ đạo tỉ lệ chụm/tư thế theo thời gian. */
function driveIntent(
  rng: Rng,
  durationMs: number,
  ratioAt: (t: number) => number,
  poseAt: (t: number) => VirtualHandSpec['pose'],
  opts: { lossProb?: number; lossLenMs?: [number, number]; rollAt?: (t: number) => number } = {},
): { emits: Array<{ type: string; t: number }>; clock: FrameClock } {
  const clock = makeClock(rng, durationMs, opts.lossProb ?? 0.25, opts.lossLenMs);
  const tremor = new Tremor(rng);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.23);
  const machine = new HandIntentMachine();
  const emits: Array<{ type: string; t: number }> = [];
  for (const t of clock.times) {
    if (isLost(clock, t)) {
      const r = machine.update({
        hasHand: false,
        pose: 'other',
        pinchRatio: NaN,
        point: bench({ x: 0, y: 0 }),
        nowMs: t,
      });
      for (const e of r.emits) emits.push({ type: e.type, t });
      continue;
    }
    const rollDeg = opts.rollAt ? opts.rollAt(t) : rng.gauss(0, 3);
    const tr = tremor.offset(t);
    const centerMm = { x: tr.x + rng.gauss(0, 1), y: tr.y + rng.gauss(0, 1) };
    const lm = makeLandmarks(rng, {
      centerMm,
      rollDeg,
      pinchRatio: ratioAt(t),
      pose: poseAt(t),
      handSizeImg,
      occlusion: clamp(Math.abs(rollDeg) / 70, 0, 1),
      jitterMm,
    });
    const r = machine.update({
      hasHand: true,
      pose: classifyFingerPose(lm),
      pinchRatio: computePinchRatio(lm),
      grabPinch: isGrabPinch(lm),
      point: bench(centerMm),
      nowMs: t,
    });
    for (const e of r.emits) emits.push({ type: e.type, t });
  }
  return { emits, clock };
}

// ---------------------------------------------------------------------------
// Kịch bản 1–3: cầm vật / tap / buông (HandIntentMachine hiện hữu)
// ---------------------------------------------------------------------------

function grabIntentTrial(rng: Rng): TrialResult {
  const closeDur = rng.range(150, 320);
  const target = rng.range(0.12, 0.22);
  const t0 = 400;
  const { emits } = driveIntent(
    rng,
    1500,
    (t) => ramp(t, t0, t0 + closeDur, 0.8, target),
    (t) => (t < t0 ? 'open' : 'pinch'),
  );
  const grab = emits.find((e) => e.type === 'grab');
  return {
    success: grab !== undefined && !emits.some((e) => e.type === 'tap'),
    latencyMs: grab ? grab.t - t0 : NaN,
  };
}
function grabFalseTrial(rng: Rng): TrialResult {
  const kind = Math.floor(rng.range(0, 4));
  let ratioAt: (t: number) => number;
  let poseAt: (t: number) => VirtualHandSpec['pose'];
  if (kind === 0) {
    // Tay mở di chuyển thường, tỉ lệ chụm lơ lửng 0,55–0,85.
    const base = rng.range(0.6, 0.8);
    ratioAt = (t) => base + 0.08 * Math.sin(t / 300);
    poseAt = () => 'open';
  } else if (kind === 1) {
    ratioAt = () => 0.5;
    poseAt = () => 'fist';
  } else if (kind === 2) {
    // Chụm dở dang: tỉ lệ dừng ở 0,36–0,5, không qua ngưỡng cầm.
    const target = rng.range(0.36, 0.5);
    ratioAt = (t) => ramp(t, 400, 700, 0.8, target);
    poseAt = (t) => (t < 400 ? 'open' : 'partial');
  } else {
    // Chụm flicker rất ngắn 30–70 ms rồi mở.
    const hold = rng.range(30, 70);
    ratioAt = (t) =>
      t < 500 ? 0.8 : t < 560 ? ramp(t, 500, 560, 0.8, 0.15) : t < 560 + hold ? 0.15 : ramp(t, 560 + hold, 640 + hold, 0.15, 0.8);
    poseAt = (t) => (t < 500 || t > 640 + hold ? 'open' : 'pinch');
  }
  const { emits } = driveIntent(rng, 1400, ratioAt, poseAt);
  return { success: emits.some((e) => e.type === 'grab'), latencyMs: NaN };
}

function tapIntentTrial(rng: Rng): TrialResult {
  // Người dùng ảo gõ tap: thời gian tỉ lệ chụm nằm dưới ngưỡng cầm
  // (đại lượng máy đo thành heldMs) ~ N(135, 35) ms, kẹp 70–260 —
  // tap tay thật của học sinh chưa luyện, không phải tap lý tưởng.
  const heldTarget = clamp(rng.gauss(135, 35), 70, 260);
  const closeDur = rng.range(80, 150);
  const openDur = rng.range(80, 150);
  const t0 = 400;
  const closeEnd = t0 + closeDur;
  // Bù phần ramp: tỉ lệ qua 0,30 ở ~77% chặng đóng, qua 0,45 ở ~46%
  // chặng mở — giữ phẳng phần còn lại để heldMs ≈ heldTarget.
  const flat = Math.max(0, heldTarget - 0.23 * closeDur - 0.46 * openDur);
  const openStart = closeEnd + flat;
  const { emits } = driveIntent(
    rng,
    openStart + openDur + 500,
    (t) =>
      t < closeEnd
        ? ramp(t, t0, closeEnd, 0.8, 0.15)
        : t < openStart
          ? 0.15
          : ramp(t, openStart, openStart + openDur, 0.15, 0.8),
    (t) => (t < t0 || t > openStart + openDur ? 'open' : 'pinch'),
    { lossProb: 0.1 },
  );
  const tap = emits.find((e) => e.type === 'tap');
  return {
    success: tap !== undefined && !emits.some((e) => e.type === 'grab'),
    latencyMs: tap ? tap.t - t0 : NaN,
    extra: heldTarget,
  };
}
function tapFalseTrial(rng: Rng): TrialResult {
  // Cầm vật thật (chụm giữ dài) không được phát tap; tay mở cũng vậy.
  const longPinch = rng.chance(0.6);
  const { emits } = longPinch
    ? driveIntent(
        rng,
        1800,
        (t) =>
          t < 700
            ? ramp(t, 400, 700, 0.8, 0.16)
            : t < 1300
              ? 0.16
              : ramp(t, 1300, 1550, 0.16, 0.8),
        (t) => (t < 400 || t > 1550 ? 'open' : 'pinch'),
      )
    : driveIntent(rng, 1200, () => rng.range(0.65, 0.85), () => 'open');
  return { success: emits.some((e) => e.type === 'tap'), latencyMs: NaN };
}

function releaseIntentTrial(rng: Rng): TrialResult {
  const openDur = rng.range(120, 260);
  const openTarget = rng.range(0.62, 0.9);
  const tOpen = 1100;
  const { emits } = driveIntent(
    rng,
    2000,
    (t) =>
      t < 650
        ? ramp(t, 350, 650, 0.8, 0.16)
        : t < tOpen
          ? 0.16
          : ramp(t, tOpen, tOpen + openDur, 0.16, openTarget),
    (t) => (t < 350 ? 'open' : t < tOpen ? 'pinch' : 'open'),
    { lossProb: 0.15 },
  );
  const grabbed = emits.some((e) => e.type === 'grab' && e.t < tOpen);
  const rel = emits.find(
    (e) => (e.type === 'release' || e.type === 'place') && e.t >= tOpen,
  );
  return {
    success: grabbed && rel !== undefined && rel.t - tOpen <= 700,
    latencyMs: rel ? rel.t - tOpen : NaN,
  };
}
function releaseFalseTrial(rng: Rng, longLoss = false): TrialResult {
  // Đang cầm giữ yên 1,6 s: jitter + rung + che ngón nhẹ + mất dấu
  // ngắn <300 ms (trong grace) không được buông oan. longLoss: mất
  // dấu 0,4–1 s — đo riêng, failsafe chủ động buông chống lơ lửng.
  const { emits } = driveIntent(
    rng,
    2400,
    (t) => (t < 650 ? ramp(t, 350, 650, 0.8, 0.17) : 0.17),
    (t) => (t < 350 ? 'open' : 'pinch'),
    {
      lossProb: longLoss ? 1 : 0.5,
      lossLenMs: longLoss ? [400, 1000] : [120, 280],
      rollAt: (t) => 18 * Math.sin(t / 900) + rng.gauss(0, 2),
    },
  );
  const grabbed = emits.some((e) => e.type === 'grab');
  const dropped = emits.some(
    (e) =>
      (e.type === 'release' || e.type === 'place' || e.type === 'tracking-lost') &&
      e.t > 800,
  );
  return { success: grabbed && dropped, latencyMs: NaN };
}

// ---------------------------------------------------------------------------
// Kịch bản 4–5: zoom 2 tay mở / xoay 2 tay chụm (tracker hiện hữu)
// ---------------------------------------------------------------------------

function twoHandLandmarks(
  rng: Rng,
  centerA: { x: number; y: number },
  centerB: { x: number; y: number },
  pose: VirtualHandSpec['pose'],
  pinchRatio: number,
  jitterMm: number,
  handSizeImg: number,
): [Landmark[], Landmark[]] {
  const mk = (c: { x: number; y: number }): Landmark[] =>
    makeLandmarks(rng, {
      centerMm: c,
      rollDeg: rng.gauss(0, 4),
      pinchRatio,
      pose,
      handSizeImg,
      occlusion: 0.15,
      jitterMm,
    });
  return [mk(centerA), mk(centerB)];
}

function zoomIntentTrial(rng: Rng): TrialResult {
  const clock = makeClock(rng, 1900, 0.15, [150, 400]);
  const tremor = new Tremor(rng);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.22);
  const span0Mm = rng.range(280, 430);
  const factorTarget = rng.range(1.32, 1.58);
  const rampDur = rng.range(600, 1000);
  const tracker = new TwoHandZoomTracker();
  let cumulative = 1;
  let zoomStart = NaN;
  for (const t of clock.times) {
    const spanMm = span0Mm * ramp(t, 400, 400 + rampDur, 1, factorTarget);
    const tr = tremor.offset(t);
    const a = { x: -spanMm / 2 + tr.x, y: tr.y };
    const b = { x: spanMm / 2 - tr.x, y: -tr.y };
    if (isLost(clock, t)) {
      tracker.update(0, false, t);
      continue;
    }
    const [lmA, lmB] = twoHandLandmarks(rng, a, b, 'open', 0.8, jitterMm, handSizeImg);
    const bothOpen = isZoomOpenPose(lmA) && isZoomOpenPose(lmB);
    const r = tracker.update(spanBetweenLm9(lmA[9], lmB[9]), bothOpen, t);
    cumulative *= r.factor;
    if (r.state === 'zooming' && !Number.isFinite(zoomStart)) zoomStart = t;
  }
  return {
    success: cumulative >= 1.16 && cumulative <= factorTarget * 1.25,
    latencyMs: Number.isFinite(zoomStart) ? zoomStart - 400 : NaN,
    extra: cumulative,
  };
}
function zoomFalseTrial(rng: Rng): TrialResult {
  const kind = Math.floor(rng.range(0, 3));
  const clock = makeClock(rng, 1800, 0.1, [150, 350]);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.22);
  const span0Mm = rng.range(300, 420);
  const tracker = new TwoHandZoomTracker();
  let cumulative = 1;
  let entered = false;
  for (const t of clock.times) {
    // kind 0: giữ span, hai tay trôi cùng nhau; 1: span dao động ±3%;
    // 2: span giãn thật nhưng một tay chụm (không phải tư thế zoom).
    const spanMm =
      kind === 1
        ? span0Mm * (1 + 0.03 * Math.sin(t / 260))
        : kind === 2
          ? span0Mm * ramp(t, 400, 1200, 1, 1.45)
          : span0Mm;
    const drift = 25 * Math.sin(t / 700);
    const a = { x: -spanMm / 2 + drift, y: 10 * Math.sin(t / 500) };
    const b = { x: spanMm / 2 + drift, y: -10 * Math.sin(t / 500) };
    if (isLost(clock, t)) {
      tracker.update(0, false, t);
      continue;
    }
    const [lmA, lmB] = twoHandLandmarks(
      rng, a, b, 'open', 0.8, jitterMm, handSizeImg,
    );
    const lmB2 =
      kind === 2
        ? makeLandmarks(rng, {
            centerMm: b, rollDeg: 0, pinchRatio: 0.16, pose: 'pinch',
            handSizeImg, occlusion: 0.1, jitterMm,
          })
        : lmB;
    const bothOpen = isZoomOpenPose(lmA) && isZoomOpenPose(lmB2);
    const r = tracker.update(spanBetweenLm9(lmA[9], lmB2[9]), bothOpen, t);
    cumulative *= r.factor;
    if (r.state === 'zooming') entered = true;
  }
  return {
    success: entered && Math.abs(cumulative - 1) > 0.05,
    latencyMs: NaN,
    extra: cumulative,
  };
}

function rotateIntentTrial(rng: Rng): TrialResult {
  const clock = makeClock(rng, 2000, 0.15, [150, 400]);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.22);
  const radiusMm = rng.range(150, 215);
  const deltaDeg = rng.range(32, 58) * (rng.chance(0.5) ? 1 : -1);
  const rampDur = rng.range(700, 1100);
  const tracker = new TwoHandRotateTracker();
  let rotateStart = NaN;
  for (const t of clock.times) {
    const angDeg = ramp(t, 450, 450 + rampDur, 0, deltaDeg);
    const ang = (angDeg * Math.PI) / 180;
    const a = { x: -radiusMm * Math.cos(ang), y: -radiusMm * Math.sin(ang) };
    const b = { x: radiusMm * Math.cos(ang), y: radiusMm * Math.sin(ang) };
    if (isLost(clock, t)) {
      tracker.update({ bothPinching: false, psiRad: NaN, nowMs: t, handMissing: true });
      continue;
    }
    const [lmA, lmB] = twoHandLandmarks(rng, a, b, 'pinch', 0.16, jitterMm, handSizeImg);
    const bothPinching = isGrabPinch(lmA) && isGrabPinch(lmB);
    const r = tracker.update({
      bothPinching,
      psiRad: rotateAngleFromHands(lmA[9], lmB[9]),
      nowMs: t,
      handMissing: false,
    });
    if (t >= 450 && Math.abs(r.deltaYawDeg) > 0 && !Number.isFinite(rotateStart)) rotateStart = t;
  }
  const expectedYaw = rotateDeltaYawDeg(deltaDeg);
  const yaw = tracker.yawAccumulatedDeg;
  return {
    success:
      Math.sign(yaw) === Math.sign(expectedYaw) &&
      Math.abs(yaw) >= 0.5 * Math.abs(expectedYaw),
    latencyMs: Number.isFinite(rotateStart) ? rotateStart - 450 : NaN,
    extra: yaw,
  };
}
function rotateFalseTrial(rng: Rng): TrialResult {
  const kind = Math.floor(rng.range(0, 3));
  const clock = makeClock(rng, 1800, 0.1, [150, 350]);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.22);
  const radius0 = rng.range(150, 200);
  const tracker = new TwoHandRotateTracker();
  for (const t of clock.times) {
    // kind 0: 2 chụm giữ yên; 1: 2 chụm giãn ra (kính lúp, góc không
    // đổi); 2: một chụm một mở quay quanh nhau.
    const radiusMm =
      kind === 1 ? radius0 * ramp(t, 400, 1200, 1, 1.5) : radius0;
    const angDeg = kind === 2 ? ramp(t, 400, 1300, 0, 40) : 0;
    const ang = (angDeg * Math.PI) / 180;
    const a = { x: -radiusMm * Math.cos(ang), y: -radiusMm * Math.sin(ang) };
    const b = { x: radiusMm * Math.cos(ang), y: radiusMm * Math.sin(ang) };
    if (isLost(clock, t)) {
      tracker.update({ bothPinching: false, psiRad: NaN, nowMs: t, handMissing: true });
      continue;
    }
    const [lmA, lmB] = twoHandLandmarks(rng, a, b, 'pinch', 0.16, jitterMm, handSizeImg);
    const lmB2 =
      kind === 2
        ? makeLandmarks(rng, {
            centerMm: b, rollDeg: 0, pinchRatio: 0.8, pose: 'open',
            handSizeImg, occlusion: 0.1, jitterMm,
          })
        : lmB;
    tracker.update({
      bothPinching: isGrabPinch(lmA) && isGrabPinch(lmB2),
      psiRad: rotateAngleFromHands(lmA[9], lmB2[9]),
      nowMs: t,
      handMissing: false,
    });
  }
  return {
    success: Math.abs(tracker.yawAccumulatedDeg) > 3,
    latencyMs: NaN,
    extra: tracker.yawAccumulatedDeg,
  };
}

// ---------------------------------------------------------------------------
// Kịch bản 6: kéo dây (nguyên mẫu Ngày 3) — cọc PSU cách nhau 17 mm thật
// ---------------------------------------------------------------------------

const WIRE_END: WireEndRef = {
  wireId: 'wire-red',
  end: 'a',
  polarity: '+',
  otherEndTerminalId: 'resistor-b',
  otherEndInstanceId: 'resistor',
};
const TERMINALS: TerminalRef[] = [
  { terminalId: 'psu-plus', instanceId: 'psu', polarity: '+', positionM: { x: 0, y: 0.05, z: 0 }, occupiedBy: null },
  { terminalId: 'psu-minus', instanceId: 'psu', polarity: '-', positionM: { x: 0.017, y: 0.05, z: 0 }, occupiedBy: null },
  { terminalId: 'resistor-a', instanceId: 'resistor', polarity: null, positionM: { x: 0.12, y: 0.05, z: 0.02 }, occupiedBy: null },
  { terminalId: 'resistor-b', instanceId: 'resistor', polarity: null, positionM: { x: 0.16, y: 0.05, z: 0.02 }, occupiedBy: 'wire-red:b' },
  { terminalId: 'bulb-a', instanceId: 'bulb', polarity: null, positionM: { x: 0.12, y: 0.05, z: -0.06 }, occupiedBy: null },
  { terminalId: 'switch-a', instanceId: 'switch', polarity: null, positionM: { x: 0.06, y: 0.05, z: 0.08 }, occupiedBy: null },
  { terminalId: 'ammeter-plus', instanceId: 'ammeter', polarity: '+', positionM: { x: 0.06, y: 0.05, z: -0.08 }, occupiedBy: 'wire-black:a' },
];

function wiringTrial(
  rng: Rng,
  params: WiringParams,
  useSmoothing: boolean,
  aimTerminalId: string | null,
): TrialResult {
  // Người dùng ảo kéo dây theo vòng kín tay–mắt như người thật:
  // 1) ngắm mở vòng sai số σ 5–11 mm tới gần chốt, 2) nhìn màu hover
  // xanh/đỏ sửa ngắm trong ~300 ms (sai số còn lại ~45% ban đầu),
  // 3) buông. Mất dấu giữa kéo thì phiên hủy đúng bất biến và người
  // dùng thử lại tối đa 1 lần (không tính là nối oan hay đúng ý ngay).
  const aimSigmaMm = rng.range(5, 11);
  const jitterMm = rng.range(1, 3);
  const isValidTarget =
    aimTerminalId === 'psu-plus' ||
    aimTerminalId === 'switch-a' ||
    aimTerminalId === 'bulb-a';
  for (let attempt = 0; attempt < 2; attempt++) {
    const tremor = new Tremor(rng);
    const target =
      aimTerminalId === null
        ? { x: 0.02, y: 0.05, z: -0.12 } // vùng trống, xa mọi chốt >50 mm
        : TERMINALS.find((t) => t.terminalId === aimTerminalId)!.positionM;
    const aimOpen = {
      x: target.x + rng.gauss(0, aimSigmaMm) / 1000,
      y: target.y + rng.gauss(0, aimSigmaMm * 0.5) / 1000,
      z: target.z + rng.gauss(0, aimSigmaMm) / 1000,
    };
    // Sau sửa ngắm bằng hover: sai số còn lại quanh điểm đích ý định.
    // Vùng trống không có hover để sửa nên giữ nguyên sai số mở vòng.
    const residualK = aimTerminalId === null ? 1 : 0.45;
    const aimFinal = {
      x: target.x + (aimOpen.x - target.x) * residualK,
      y: target.y + (aimOpen.y - target.y) * residualK,
      z: target.z + (aimOpen.z - target.z) * residualK,
    };
    const session = new WireDragSession(WIRE_END, TERMINALS, params);
    session.begin();
    const smoother = useSmoothing ? new SmoothedHandPoint() : null;
    const clock = makeClock(rng, 950, 0.12, [150, 350]);
    let releasePoint = aimFinal;
    let cancelled = false;
    for (const t of clock.times) {
      // 0–600 ms di chuyển tới điểm ngắm mở vòng; 600–950 ms sửa ngắm.
      const moveK = smooth(t / 600);
      const corrK = smooth((t - 600) / 350);
      const base = {
        x: -0.08 + (aimOpen.x + 0.08) * moveK + (aimFinal.x - aimOpen.x) * corrK,
        y: 0.09 + (aimOpen.y - 0.09) * moveK + (aimFinal.y - aimOpen.y) * corrK,
        z: 0.1 + (aimOpen.z - 0.1) * moveK + (aimFinal.z - aimOpen.z) * corrK,
      };
      const tr = tremor.offset(t);
      const p = {
        x: base.x + (tr.x + rng.gauss(0, jitterMm)) / 1000,
        y: base.y + rng.gauss(0, jitterMm * 0.5) / 1000,
        z: base.z + (tr.y + rng.gauss(0, jitterMm)) / 1000,
      };
      if (isLost(clock, t)) {
        session.cancel();
        cancelled = true;
        break;
      }
      if (smoother) {
        const sm = smoother.step({ x: p.x, z: p.z, heightM: p.y }, t);
        releasePoint = { x: sm.display.x, y: sm.display.heightM, z: sm.display.z };
      } else {
        releasePoint = p;
      }
      session.update(releasePoint);
    }
    if (cancelled) continue; // thử lại như người thật
    const outcome = session.release(releasePoint);
    if (aimTerminalId === null || !isValidTarget) {
      // Buông ở chốt cấm / vùng trống: nối bất kỳ đâu cũng là oan.
      return { success: outcome.action === 'connect', latencyMs: NaN };
    }
    const code =
      outcome.action === 'connect'
        ? outcome.terminalId === aimTerminalId
          ? 1
          : 2
        : outcome.action === 'reject-invalid'
          ? 3
          : outcome.action === 'reject-ambiguous'
            ? 4
            : 5;
    return {
      success: code === 1,
      latencyMs: 950 * (attempt + 1),
      extra: code,
    };
  }
  // Mất dấu cả hai lần thử: không nối được (không oan, không đúng ý).
  return { success: false, latencyMs: NaN, extra: -1 };
}
function wiringIntent(rng: Rng, params: WiringParams, smoothing: boolean): TrialResult {
  const target = rng.chance(0.55) ? 'psu-plus' : rng.chance(0.5) ? 'switch-a' : 'bulb-a';
  return wiringTrial(rng, params, smoothing, target);
}
function wiringFalse(rng: Rng, params: WiringParams, smoothing: boolean): TrialResult {
  const kind = rng.next();
  const target = kind < 0.4 ? 'psu-minus' : kind < 0.7 ? 'ammeter-plus' : null;
  return wiringTrial(rng, params, smoothing, target);
}

// ---------------------------------------------------------------------------
// Kịch bản 7: vặn núm cổ tay (nguyên mẫu Ngày 4, landmark thật qua
// wristRollDeg + che ngón theo góc lăn)
// ---------------------------------------------------------------------------

function knobIntentTrial(rng: Rng, params: KnobParams): TrialResult {
  const clock = makeClock(rng, 1900, 0.15, [150, 400]);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.22);
  const deltaDeg = rng.range(32, 50) * (rng.chance(0.5) ? 1 : -1);
  const rampDur = rng.range(700, 1100);
  const driftMm = rng.range(4, 20);
  const driftAng = rng.range(0, Math.PI * 2);
  const tremor = new Tremor(rng);
  const session = new KnobTwistSession(params);
  let begun = false;
  let twistStart = NaN;
  let lastKnob = 0;
  let intent = 'undecided';
  for (const t of clock.times) {
    if (isLost(clock, t)) continue; // mất dấu: caller đóng băng, bỏ khung
    const rollDeg = ramp(t, 400, 400 + rampDur, 0, deltaDeg);
    const driftK = smooth((t - 400) / rampDur);
    const tr = tremor.offset(t);
    const centerMm = {
      x: driftMm * Math.cos(driftAng) * driftK + tr.x,
      y: driftMm * Math.sin(driftAng) * driftK + tr.y,
    };
    const lm = makeLandmarks(rng, {
      centerMm,
      rollDeg,
      pinchRatio: 0.16,
      pose: 'pinch',
      handSizeImg,
      occlusion: clamp(Math.abs(rollDeg) / 60, 0, 1),
      jitterMm,
    });
    const theta = wristRollDeg({
      wrist: lm[0], indexMcp: lm[5], middleMcp: lm[9], pinkyMcp: lm[17],
    });
    const pc = palmCenter({
      wrist: lm[0], indexMcp: lm[5], middleMcp: lm[9], pinkyMcp: lm[17],
    });
    const centerMeasMm = {
      x: (pc.x - 0.5) * IMAGE_WIDTH_MM,
      y: (pc.y - 0.5) * IMAGE_WIDTH_MM,
    };
    if (!begun) {
      if (t < 400) continue;
      session.begin(theta, centerMeasMm);
      begun = true;
      continue;
    }
    const r = session.update(theta, centerMeasMm);
    lastKnob = r.knobDeg;
    intent = r.intent;
    if (r.intent === 'twist' && !Number.isFinite(twistStart)) twistStart = t;
  }
  const expected =
    params.gain * Math.max(0, Math.abs(deltaDeg) - params.deadZoneDeg);
  return {
    success:
      intent === 'twist' &&
      Math.sign(lastKnob) === Math.sign(deltaDeg) &&
      Math.abs(lastKnob) >= 0.55 * expected &&
      Math.abs(lastKnob) <= 1.45 * expected + 6,
    latencyMs: Number.isFinite(twistStart) ? twistStart - 400 : NaN,
    extra: lastKnob,
  };
}
function knobFalseTrial(rng: Rng, params: KnobParams): TrialResult {
  const kind = Math.floor(rng.range(0, 2));
  const clock = makeClock(rng, 1700, 0.1, [150, 350]);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.22);
  const session = new KnobTwistSession(params);
  let begun = false;
  let lastKnob = 0;
  for (const t of clock.times) {
    if (isLost(clock, t)) continue;
    // kind 0: kéo tâm tay 70 mm, cổ tay lăn nhẹ tự nhiên ±7°;
    // kind 1: giữ yên trên núm, cổ tay dao động ±6°.
    const rollDeg =
      kind === 0 ? 7 * Math.sin(t / 650) : 6 * Math.sin(t / 480);
    const centerMm =
      kind === 0
        ? { x: ramp(t, 400, 1300, 0, 70), y: 12 * Math.sin(t / 600) }
        : { x: 2 * Math.sin(t / 400), y: 2 * Math.cos(t / 450) };
    const lm = makeLandmarks(rng, {
      centerMm, rollDeg, pinchRatio: 0.16, pose: 'pinch',
      handSizeImg, occlusion: 0.2, jitterMm,
    });
    const theta = wristRollDeg({
      wrist: lm[0], indexMcp: lm[5], middleMcp: lm[9], pinkyMcp: lm[17],
    });
    const pc = palmCenter({
      wrist: lm[0], indexMcp: lm[5], middleMcp: lm[9], pinkyMcp: lm[17],
    });
    const centerMeasMm = {
      x: (pc.x - 0.5) * IMAGE_WIDTH_MM,
      y: (pc.y - 0.5) * IMAGE_WIDTH_MM,
    };
    if (!begun) {
      if (t < 400) continue;
      session.begin(theta, centerMeasMm);
      begun = true;
      continue;
    }
    lastKnob = session.update(theta, centerMeasMm).knobDeg;
  }
  return { success: Math.abs(lastKnob) > 6, latencyMs: NaN, extra: lastKnob };
}

// ---------------------------------------------------------------------------
// Kịch bản 8: nghiêng rót + khuấy (nguyên mẫu Ngày 5)
// ---------------------------------------------------------------------------

function pourIntentTrial(rng: Rng, tiltEmaAlpha: number): TrialResult {
  const clock = makeClock(rng, 2900, 0.12, [150, 400]);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.22);
  const tiltTarget = rng.range(45, 65);
  const rampDur = rng.range(500, 800);
  const mouthErr = { x: rng.gauss(0, 9), y: rng.gauss(0, 9) };
  const tremor = new Tremor(rng);
  const session = new PourSession(120, 0);
  const target = { centerMm: { x: 0, y: 0 }, capacityMl: 200 };
  let prevT = 0;
  let theta0 = NaN;
  let tiltEma = 0;
  let firstFlow = NaN;
  let into = 0;
  let spill = 0;
  for (const t of clock.times) {
    const dt = t - prevT;
    prevT = t;
    if (isLost(clock, t)) continue;
    const tiltTrue = ramp(t, 500, 500 + rampDur, 0, tiltTarget);
    const tr = tremor.offset(t);
    const lm = makeLandmarks(rng, {
      centerMm: { x: mouthErr.x + tr.x, y: mouthErr.y + tr.y },
      rollDeg: tiltTrue,
      pinchRatio: 0.16,
      pose: 'pinch',
      handSizeImg,
      occlusion: clamp(Math.abs(tiltTrue) / 70, 0, 1),
      jitterMm,
    });
    const theta = wristRollDeg({
      wrist: lm[0], indexMcp: lm[5], middleMcp: lm[9], pinkyMcp: lm[17],
    });
    if (!Number.isFinite(theta0)) theta0 = theta;
    let dTheta = theta - theta0;
    if (dTheta > 180) dTheta -= 360;
    if (dTheta < -180) dTheta += 360;
    tiltEma = tiltEmaAlpha * Math.abs(dTheta) + (1 - tiltEmaAlpha) * tiltEma;
    const r = session.update({
      dtMs: dt,
      tiltDeg: tiltEmaAlpha >= 1 ? dTheta : tiltEma,
      holdingLiquidContainer: true,
      mouthMm: { x: mouthErr.x + tr.x, y: mouthErr.y + tr.y },
      target,
    });
    into = r.targetMl;
    spill = r.totalSpilledMl;
    if (r.flowMlPerSec > 0 && !Number.isFinite(firstFlow)) firstFlow = t;
  }
  return {
    success: into >= 8 && spill <= Math.max(1, 0.15 * (into + spill)),
    latencyMs: Number.isFinite(firstFlow) ? firstFlow - 500 : NaN,
    extra: into,
  };
}
function pourFalseTrial(rng: Rng, tiltEmaAlpha: number): TrialResult {
  // Mang cốc qua bàn: nghiêng nền 8–18° + đu đưa ±6–14° + nhiễu đo.
  const clock = makeClock(rng, 2600, 0.1, [150, 350]);
  const jitterMm = rng.range(1, 3);
  const handSizeImg = rng.range(0.15, 0.22);
  const baseTilt = rng.range(8, 18);
  const swayAmp = rng.range(6, 14);
  const swayPeriod = rng.range(700, 1200);
  const phase = rng.range(0, Math.PI * 2);
  const session = new PourSession(120, 0);
  const target = { centerMm: { x: 0, y: 0 }, capacityMl: 200 };
  let prevT = 0;
  let theta0 = NaN;
  let tiltEma = 0;
  let poured = 0;
  for (const t of clock.times) {
    const dt = t - prevT;
    prevT = t;
    if (isLost(clock, t)) continue;
    const tiltTrue =
      baseTilt + swayAmp * Math.sin((2 * Math.PI * t) / swayPeriod + phase);
    const lm = makeLandmarks(rng, {
      centerMm: { x: ramp(t, 0, 2600, -160, 160), y: 20 * Math.sin(t / 800) },
      rollDeg: tiltTrue,
      pinchRatio: 0.16,
      pose: 'pinch',
      handSizeImg,
      occlusion: 0.25,
      jitterMm,
    });
    const theta = wristRollDeg({
      wrist: lm[0], indexMcp: lm[5], middleMcp: lm[9], pinkyMcp: lm[17],
    });
    if (!Number.isFinite(theta0)) theta0 = theta;
    let dTheta = theta - theta0;
    if (dTheta > 180) dTheta -= 360;
    if (dTheta < -180) dTheta += 360;
    tiltEma = tiltEmaAlpha * Math.abs(dTheta) + (1 - tiltEmaAlpha) * tiltEma;
    const r = session.update({
      dtMs: dt,
      tiltDeg: tiltEmaAlpha >= 1 ? dTheta : tiltEma,
      holdingLiquidContainer: true,
      mouthMm: { x: ramp(t, 0, 2600, -160, 160), y: 0 },
      target,
    });
    poured = r.targetMl + r.totalSpilledMl;
  }
  return { success: poured > 0.5, latencyMs: NaN, extra: poured };
}

function stirTrial(rng: Rng, intent: boolean): TrialResult {
  const clock = makeClock(rng, 2400, 0.1, [150, 300]);
  const tracker = new StirTracker();
  const radius = rng.range(24, 42);
  let stirred = 0;
  for (const t of clock.times) {
    if (isLost(clock, t)) continue;
    const ang = intent
      ? (2 * Math.PI * ramp(t, 400, 2000, 0, 1.15))
      : (2 * Math.PI * ramp(t, 400, 2000, 0, 1.15));
    const r = tracker.update({
      tMs: t,
      rodTipMm: {
        x: radius * Math.cos(ang) + rng.gauss(0, 1.5),
        y: radius * Math.sin(ang) + rng.gauss(0, 1.5),
      },
      containerCenterMm: { x: 0, y: 0 },
      rodInLiquid: intent,
    });
    if (r.stirred) stirred += 1;
  }
  return { success: intent ? stirred >= 1 : stirred > 0, latencyMs: NaN };
}

// ---------------------------------------------------------------------------
// Kịch bản 9: kính lúp 2 chụm (nguyên mẫu Ngày 6)
// ---------------------------------------------------------------------------

function magnifierIntentTrial(rng: Rng): TrialResult {
  const clock = makeClock(rng, 2000, 0.12, [150, 350]);
  const jitterMm = rng.range(1, 3);
  const d0 = rng.range(85, 140);
  const ratioTarget = rng.range(1.45, 1.8);
  const rampDur = rng.range(600, 900);
  const angleWander = rng.range(-8, 8);
  const session = new TwoPinchMagnifierSession();
  let begun = false;
  let lockStart = NaN;
  let finalScale = 1;
  let finalIntent = 'none';
  for (const t of clock.times) {
    const ratio = ramp(t, 400, 400 + rampDur, 1, ratioTarget);
    const angDeg = angleWander * smooth((t - 400) / rampDur);
    const ang = (angDeg * Math.PI) / 180;
    const d = (d0 * ratio) / 2;
    const a = {
      x: -d * Math.cos(ang) + rng.gauss(0, jitterMm),
      y: -d * Math.sin(ang) + rng.gauss(0, jitterMm),
    };
    const b = {
      x: d * Math.cos(ang) + rng.gauss(0, jitterMm),
      y: d * Math.sin(ang) + rng.gauss(0, jitterMm),
    };
    if (!begun) {
      if (t < 400) continue;
      begun = session.begin(a, b);
      continue;
    }
    const bothPinching = !isLost(clock, t);
    const r = session.update(t, a, b, bothPinching);
    finalScale = r.scale;
    finalIntent = r.intent;
    if (r.intent === 'magnifier' && !Number.isFinite(lockStart)) lockStart = t;
  }
  return {
    success: finalIntent === 'magnifier' && finalScale >= 1.3,
    latencyMs: Number.isFinite(lockStart) ? lockStart - 400 : NaN,
    extra: finalScale,
  };
}
function magnifierFalseTrial(rng: Rng): TrialResult {
  const kind = Math.floor(rng.range(0, 3));
  const clock = makeClock(rng, 1900, 0.1, [150, 300]);
  const jitterMm = rng.range(1, 3);
  const d0 = rng.range(90, 135);
  const session = new TwoPinchMagnifierSession();
  let begun = false;
  let locked = false;
  for (const t of clock.times) {
    // kind 0: xoay 2 chụm 30° (twist); 1: giãn nhẹ 1,15×; 2: giữ yên.
    const ratio = kind === 1 ? ramp(t, 400, 1300, 1, 1.15) : 1;
    const angDeg = kind === 0 ? ramp(t, 400, 1400, 0, 30) : 0;
    const ang = (angDeg * Math.PI) / 180;
    const d = (d0 * ratio) / 2;
    const a = {
      x: -d * Math.cos(ang) + rng.gauss(0, jitterMm),
      y: -d * Math.sin(ang) + rng.gauss(0, jitterMm),
    };
    const b = {
      x: d * Math.cos(ang) + rng.gauss(0, jitterMm),
      y: d * Math.sin(ang) + rng.gauss(0, jitterMm),
    };
    if (!begun) {
      if (t < 400) continue;
      begun = session.begin(a, b);
      continue;
    }
    const r = session.update(t, a, b, !isLost(clock, t));
    if (r.intent === 'magnifier') locked = true;
  }
  return { success: locked, latencyMs: NaN };
}

// ---------------------------------------------------------------------------
// Trục mượt: jitter tay yên / trễ dốc / overshoot bậc thang
// ---------------------------------------------------------------------------

interface SmoothingMetrics {
  jitterRmsMm: number;
  rampLagMm: number;
  stepT90Ms: number;
  overshootMm: number;
}
function smoothingTrial(rng: Rng, params: SmoothingParams): SmoothingMetrics {
  const jitterMm = rng.range(1, 3);
  const tremor = new Tremor(rng);
  // Tay yên 2,5 s tại gốc: RMS sai số điểm hiển thị.
  {
    var stillErr: number[] = [];
    const sm = new SmoothedHandPoint(params);
    const clock = makeClock(rng, 2500, 0);
    for (const t of clock.times) {
      const tr = tremor.offset(t);
      const raw = {
        x: (tr.x + rng.gauss(0, jitterMm)) / 1000,
        z: (tr.y + rng.gauss(0, jitterMm)) / 1000,
        heightM: 0.15 + rng.gauss(0, jitterMm) / 1000,
      };
      const r = sm.step(raw, t);
      if (t > 500) {
        stillErr.push(
          Math.hypot(r.display.x, r.display.z, r.display.heightM - 0.15) * 1000,
        );
      }
    }
  }
  // Dốc tốc độ hằng 0,22–0,32 m/s: trễ vị trí trung bình.
  let rampLagMm = NaN;
  {
    const sm = new SmoothedHandPoint(params);
    const clock = makeClock(rng, 1600, 0);
    const speed = rng.range(0.22, 0.32);
    const errs: number[] = [];
    for (const t of clock.times) {
      const trueX = (speed * Math.max(0, t - 300)) / 1000;
      const tr = tremor.offset(t);
      const raw = {
        x: trueX + (tr.x + rng.gauss(0, jitterMm)) / 1000,
        z: (tr.y + rng.gauss(0, jitterMm)) / 1000,
        heightM: 0.15,
      };
      const r = sm.step(raw, t);
      if (t > 800) errs.push((trueX - r.display.x) * 1000);
    }
    rampLagMm = errs.reduce((s, v) => s + v, 0) / Math.max(1, errs.length);
  }
  // Bậc thang 80 mm: t90 + overshoot.
  let stepT90Ms = NaN;
  let overshootMm = 0;
  {
    const sm = new SmoothedHandPoint(params);
    const clock = makeClock(rng, 1400, 0);
    for (const t of clock.times) {
      const trueX = t < 400 ? 0 : 0.08;
      const raw = {
        x: trueX + rng.gauss(0, jitterMm) / 1000,
        z: rng.gauss(0, jitterMm) / 1000,
        heightM: 0.15,
      };
      const r = sm.step(raw, t);
      if (t >= 400) {
        overshootMm = Math.max(overshootMm, (r.display.x - 0.08) * 1000);
        if (!Number.isFinite(stepT90Ms) && r.display.x >= 0.072) {
          stepT90Ms = t - 400;
        }
      }
    }
  }
  return {
    jitterRmsMm: Math.sqrt(
      stillErr.reduce((s, v) => s + v * v, 0) / Math.max(1, stillErr.length),
    ),
    rampLagMm,
    stepT90Ms,
    overshootMm,
  };
}
function smoothingAggregate(
  seedBase: number,
  n: number,
  params: SmoothingParams,
): SmoothingMetrics {
  const ms: SmoothingMetrics[] = [];
  for (let i = 0; i < n; i++) ms.push(smoothingTrial(new Rng(seedBase + i), params));
  const med = (k: keyof SmoothingMetrics): number => median(ms.map((m) => m[k]));
  return {
    jitterRmsMm: med('jitterRmsMm'),
    rampLagMm: med('rampLagMm'),
    stepT90Ms: med('stepT90Ms'),
    overshootMm: med('overshootMm'),
  };
}

// ---------------------------------------------------------------------------
// Chạy đo: baseline (tham số hiện tại) → chỉnh tham số trên hạt giống
// TUNING → đo lại trên hạt giống EVAL (cùng hạt giống với baseline để
// so trước/sau ghép cặp, khác hẳn hạt giống chỉnh để tránh overfit)
// ---------------------------------------------------------------------------

const N_EVAL = 200;
const N_TUNE = 160;
const run = (
  seedBase: number,
  n: number,
  fn: (rng: Rng) => TrialResult,
): TrialResult[] => {
  const out: TrialResult[] = [];
  for (let i = 0; i < n; i++) out.push(fn(new Rng(seedBase + i * 7919)));
  return out;
};

interface TunedParams {
  wiring: WiringParams;
  wiringSmoothing: boolean;
  knob: KnobParams;
  pourTiltEmaAlpha: number;
  smoothing: SmoothingParams;
}

function evaluateAll(
  seedBase: number,
  p: TunedParams,
): { scores: GestureScore[]; smoothing: SmoothingMetrics; longLossDropRate: number } {
  const S = (idx: number): number => seedBase + idx * 100000;
  const scores: GestureScore[] = [
    score('Cầm vật (grab)', run(S(1), N_EVAL, grabIntentTrial), run(S(2), N_EVAL, grabFalseTrial), 'HandIntentMachine'),
    score('Tap nút', run(S(3), N_EVAL, tapIntentTrial), run(S(4), N_EVAL, tapFalseTrial), 'cửa sổ tap 100–150 ms'),
    score('Buông vật (release)', run(S(5), N_EVAL, releaseIntentTrial), run(S(6), N_EVAL, (r) => releaseFalseTrial(r)), 'mất dấu ngắn <300 ms trong lượt oan'),
    score('Zoom 2 tay mở', run(S(7), N_EVAL, zoomIntentTrial), run(S(8), N_EVAL, zoomFalseTrial), 'TwoHandZoomTracker'),
    score('Xoay 2 tay chụm', run(S(9), N_EVAL, rotateIntentTrial), run(S(10), N_EVAL, rotateFalseTrial), 'TwoHandRotateTracker'),
    score('Kéo dây điện', run(S(11), N_EVAL, (r) => wiringIntent(r, p.wiring, p.wiringSmoothing)), run(S(12), N_EVAL, (r) => wiringFalse(r, p.wiring, p.wiringSmoothing)), `snap ${(p.wiring.snapRadiusM * 1000).toFixed(0)} mm, ε ${(p.wiring.ambiguityEpsilonM * 1000).toFixed(0)} mm, lọc mượt ${p.wiringSmoothing ? 'bật' : 'tắt'}`),
    score('Vặn núm cổ tay', run(S(13), N_EVAL, (r) => knobIntentTrial(r, p.knob)), run(S(14), N_EVAL, (r) => knobFalseTrial(r, p.knob)), `vùng chết ${p.knob.deadZoneDeg}°, kẹp ${p.knob.maxKnobDegPerFrame}°/khung, kéo>${p.knob.dragCenterMoveMm} mm`),
    score('Nghiêng rót', run(S(15), N_EVAL, (r) => pourIntentTrial(r, p.pourTiltEmaAlpha)), run(S(16), N_EVAL, (r) => pourFalseTrial(r, p.pourTiltEmaAlpha)), `EMA góc nghiêng α=${p.pourTiltEmaAlpha}`),
    score('Khuấy vòng tròn', run(S(17), N_EVAL, (r) => stirTrial(r, true)), run(S(18), N_EVAL, (r) => stirTrial(r, false)), 'StirTracker'),
    score('Kính lúp 2 chụm', run(S(19), N_EVAL, magnifierIntentTrial), run(S(20), N_EVAL, magnifierFalseTrial), 'TwoPinchMagnifierSession'),
  ];
  const longLoss = run(S(21), N_EVAL, (r) => releaseFalseTrial(r, true));
  return {
    scores,
    smoothing: smoothingAggregate(S(22), 120, p.smoothing),
    longLossDropRate: pct(longLoss.filter((r) => r.success).length, longLoss.length),
  };
}

function printTable(title: string, scores: GestureScore[]): void {
  console.log(`\n## ${title}`);
  console.log('| Cử chỉ | Đúng ý | Oan | Trễ trung vị (ms) | Cổng mô phỏng |');
  console.log('|---|---|---|---|---|');
  for (const s of scores) {
    console.log(
      `| ${s.name} | ${f1(pct(s.intentOk, s.intentN))}% (${s.intentOk}/${s.intentN}) | ${f1(pct(s.falsePos, s.falseN))}% (${s.falsePos}/${s.falseN}) | ${f1(s.latencyMedianMs)} | ${gateOk(s) ? 'ĐẠT' : 'CHƯA ĐẠT'} |`,
    );
  }
}

// --- Vòng chỉnh tham số (hạt giống TUNING riêng) ---------------------------

function tuneWiring(): { params: WiringParams; smoothing: boolean; log: string } {
  let best: { params: WiringParams; smoothing: boolean; ok: number; fp: number } | null = null;
  for (const snapMm of [18, 22, 26, 30, 35]) {
    for (const epsMm of [1, 2, 3, 5, 8]) {
      for (const smoothing of [false, true]) {
        const params = { snapRadiusM: snapMm / 1000, ambiguityEpsilonM: epsMm / 1000 };
        const intent = run(500000, N_TUNE, (r) => wiringIntent(r, params, smoothing));
        const falseT = run(600000, N_TUNE, (r) => wiringFalse(r, params, smoothing));
        const ok = pct(intent.filter((r) => r.success).length, N_TUNE);
        const fp = pct(falseT.filter((r) => r.success).length, N_TUNE);
        if (fp > 5) continue;
        if (!best || ok > best.ok || (ok === best.ok && fp < best.fp)) {
          best = { params, smoothing, ok, fp };
        }
      }
    }
  }
  const b = best!;
  return {
    params: b.params,
    smoothing: b.smoothing,
    log: `snap ${(b.params.snapRadiusM * 1000).toFixed(0)} mm, ε ${(b.params.ambiguityEpsilonM * 1000).toFixed(0)} mm, lọc mượt ${b.smoothing ? 'bật' : 'tắt'} → tuning đúng ý ${f1(b.ok)}%, oan ${f1(b.fp)}%`,
  };
}

function tuneKnob(): { params: KnobParams; log: string } {
  let best: { params: KnobParams; ok: number; fp: number } | null = null;
  for (const deadZoneDeg of [6, 8, 10, 12]) {
    for (const maxKnobDegPerFrame of [5, 7, 9]) {
      for (const dragCenterMoveMm of [25, 30, 40, 50]) {
        for (const dragMaxRollDeg of [8, 10, 14]) {
          const params: KnobParams = {
            ...KNOB_PARAMS_PROPOSED,
            deadZoneDeg,
            maxKnobDegPerFrame,
            dragCenterMoveMm,
            dragMaxRollDeg,
          };
          const intent = run(700000, N_TUNE, (r) => knobIntentTrial(r, params));
          const falseT = run(800000, N_TUNE, (r) => knobFalseTrial(r, params));
          const ok = pct(intent.filter((r) => r.success).length, N_TUNE);
          const fp = pct(falseT.filter((r) => r.success).length, N_TUNE);
          if (fp > 5) continue;
          if (!best || ok > best.ok || (ok === best.ok && fp < best.fp)) {
            best = { params, ok, fp };
          }
        }
      }
    }
  }
  const b = best!;
  return {
    params: b.params,
    log: `vùng chết ${b.params.deadZoneDeg}°, kẹp ${b.params.maxKnobDegPerFrame}°/khung, kéo>${b.params.dragCenterMoveMm} mm & lăn<${b.params.dragMaxRollDeg}° → tuning đúng ý ${f1(b.ok)}%, oan ${f1(b.fp)}%`,
  };
}

function tunePour(): { alpha: number; log: string } {
  let best: { alpha: number; ok: number; fp: number } | null = null;
  for (const alpha of [1, 0.7, 0.5, 0.35, 0.25]) {
    const intent = run(900000, N_TUNE, (r) => pourIntentTrial(r, alpha));
    const falseT = run(1000000, N_TUNE, (r) => pourFalseTrial(r, alpha));
    const ok = pct(intent.filter((r) => r.success).length, N_TUNE);
    const fp = pct(falseT.filter((r) => r.success).length, N_TUNE);
    if (fp > 5) continue;
    if (!best || ok > best.ok || (ok === best.ok && fp < best.fp)) {
      best = { alpha, ok, fp };
    }
  }
  const b = best ?? { alpha: 1, ok: NaN, fp: NaN };
  return {
    alpha: b.alpha,
    log: `EMA góc nghiêng α=${b.alpha} → tuning đúng ý ${f1(b.ok)}%, oan ${f1(b.fp)}%`,
  };
}

function tuneSmoothing(): { params: SmoothingParams; log: string } {
  // Điểm phạt: trễ dốc + 2×jitter + 0,5×overshoot (mm) — cân bằng
  // mượt/trễ, không tối ưu một phía. Trần offset giữ ≤30 mm (an toàn
  // hiển thị, D ngày 2: dự đoán chỉ hiển thị, không vào guard).
  let best: { params: SmoothingParams; cost: number; m: SmoothingMetrics } | null = null;
  for (const predictHorizonMs of [0, 20, 40, 60, 80]) {
    for (const predictMaxOffsetM of [0.015, 0.02, 0.03]) {
      for (const velocityEmaAlpha of [0.25, 0.35, 0.5]) {
        for (const predictMinSpeedMps of [0.01, 0.02, 0.04]) {
          const params: SmoothingParams = {
            predictHorizonMs,
            predictMaxOffsetM,
            velocityEmaAlpha,
            predictMinSpeedMps,
          };
          const m = smoothingAggregate(1100000, 60, params);
          const cost =
            Math.abs(m.rampLagMm) + 2 * m.jitterRmsMm + 0.5 * m.overshootMm;
          if (!best || cost < best.cost) best = { params, cost, m };
        }
      }
    }
  }
  const b = best!;
  return {
    params: b.params,
    log: `chân trời ${b.params.predictHorizonMs} ms, trần ${(b.params.predictMaxOffsetM * 1000).toFixed(0)} mm, α vận tốc ${b.params.velocityEmaAlpha}, sàn tốc độ ${b.params.predictMinSpeedMps} m/s → tuning jitter ${f1(b.m.jitterRmsMm)} mm, trễ dốc ${f1(b.m.rampLagMm)} mm, overshoot ${f1(b.m.overshootMm)} mm`,
  };
}

// --- Chạy chính --------------------------------------------------------------

const baselineParams: TunedParams = {
  wiring: WIRING_PARAMS_PROPOSED,
  wiringSmoothing: false,
  knob: KNOB_PARAMS_PROPOSED,
  pourTiltEmaAlpha: 1,
  smoothing: SMOOTHING_PARAMS_PROPOSED,
};

console.log('# Đo người dùng ảo OpenLab 3D — 21/12/2026');
console.log(
  `Mỗi cử chỉ ${N_EVAL} lượt ý định + ${N_EVAL} lượt không-ý-định; chỉnh tham số trên ${N_TUNE} lượt/hạt giống riêng.`,
);

const before = evaluateAll(100000, baselineParams);
{
  const w = run(100000 + 1100000, N_EVAL, (r) =>
    wiringIntent(r, baselineParams.wiring, baselineParams.wiringSmoothing),
  );
  const names: Record<number, string> = {
    1: 'nối đúng', 2: 'nối sai chốt', 3: 'từ chối chốt cấm gần nhất',
    4: 'từ chối mơ hồ', 5: 'buông tự do ngoài snap', [-1]: 'mất dấu 2 lần',
  };
  const counts = new Map<number, number>();
  for (const r of w) counts.set(r.extra ?? 0, (counts.get(r.extra ?? 0) ?? 0) + 1);
  console.log(
    'Phân rã kéo dây (tham số hiện tại): ' +
      [...counts.entries()].map(([k, v]) => `${names[k] ?? k} ${v}`).join(', '),
  );
}
printTable('TRƯỚC cải tiến (tham số hiện tại)', before.scores);
console.log(
  `\nTrục mượt trước: jitter RMS ${f1(before.smoothing.jitterRmsMm)} mm, trễ dốc ${f1(before.smoothing.rampLagMm)} mm, t90 bậc ${f1(before.smoothing.stepT90Ms)} ms, overshoot ${f1(before.smoothing.overshootMm)} mm.`,
);
console.log(
  `Mất dấu dài 0,4–1 s khi đang cầm: buông (failsafe) ${f1(before.longLossDropRate)}% lượt.`,
);

console.log('\n## Vòng chỉnh tham số (hạt giống tuning)');
const wiringTuned = tuneWiring();
console.log(`- Kéo dây: ${wiringTuned.log}`);
const knobTuned = tuneKnob();
console.log(`- Vặn núm: ${knobTuned.log}`);
const pourTuned = tunePour();
console.log(`- Nghiêng rót: ${pourTuned.log}`);
const smoothingTuned = tuneSmoothing();
console.log(`- Trục mượt: ${smoothingTuned.log}`);

const tunedParams: TunedParams = {
  wiring: wiringTuned.params,
  wiringSmoothing: wiringTuned.smoothing,
  knob: knobTuned.params,
  pourTiltEmaAlpha: pourTuned.alpha,
  smoothing: smoothingTuned.params,
};
const after = evaluateAll(100000, tunedParams);
printTable('SAU cải tiến (đo lại, hạt giống eval)', after.scores);
console.log(
  `\nTrục mượt sau: jitter RMS ${f1(after.smoothing.jitterRmsMm)} mm, trễ dốc ${f1(after.smoothing.rampLagMm)} mm, t90 bậc ${f1(after.smoothing.stepT90Ms)} ms, overshoot ${f1(after.smoothing.overshootMm)} mm.`,
);
console.log(
  `Mất dấu dài 0,4–1 s khi đang cầm: buông (failsafe) ${f1(after.longLossDropRate)}% lượt.`,
);

// Ghi kết quả cầm/tap/buông vào handBaseline như đường thật sẽ ghi,
// kiểm chứng module baseline đếm đúng trên số ảo.
resetHandBaseline();
startHandBaselineSession(0);
{
  const grab = run(100000 + 100000, N_EVAL, grabIntentTrial);
  grab.forEach((r, i) => {
    recordHandBaselineGrab(r.success, i * 10000);
    if (Number.isFinite(r.latencyMs)) recordHandBaselineLatency(r.latencyMs);
  });
  const tap = run(100000 + 300000, N_EVAL, tapIntentTrial);
  tap.forEach((r) => recordHandBaselineTap(r.success));
  const rel = run(100000 + 500000, N_EVAL, releaseIntentTrial);
  rel.forEach((r, i) => {
    if (r.success) recordHandBaselineRelease('release', false, i * 10000 + 5000);
  });
  const snap = handBaselineSnapshot(N_EVAL * 10000);
  console.log(
    `\nhandBaseline trên số ảo: cầm ${snap.grabSuccess}/${snap.grabAttempts}, tap thật ${snap.tapHits}/${snap.tapAttempts} (tapHitRate ${
      snap.tapHitRate === null ? 'chưa đo' : f1(snap.tapHitRate * 100) + '%'
    }), buông ${snap.releases}.`,
  );
}

const passed = after.scores.filter(gateOk).length;
console.log(
  `\nKẾT LUẬN CỔNG MÔ PHỎNG: ${passed}/${after.scores.length} cử chỉ đạt (đúng ý ≥80%, oan ≤5%).`,
);
for (const s of after.scores) {
  if (!gateOk(s)) {
    console.log(
      `- CHƯA ĐẠT: ${s.name} — đúng ý ${f1(pct(s.intentOk, s.intentN))}%, oan ${f1(pct(s.falsePos, s.falseN))}% (${s.note})`,
    );
  }
}
console.log(
  '\nJSON_SUMMARY ' +
    JSON.stringify({
      before: before.scores.map((s) => ({
        name: s.name,
        okPct: Number(pct(s.intentOk, s.intentN).toFixed(1)),
        falsePct: Number(pct(s.falsePos, s.falseN).toFixed(1)),
        latencyMedianMs: Math.round(s.latencyMedianMs),
      })),
      after: after.scores.map((s) => ({
        name: s.name,
        okPct: Number(pct(s.intentOk, s.intentN).toFixed(1)),
        falsePct: Number(pct(s.falsePos, s.falseN).toFixed(1)),
        latencyMedianMs: Math.round(s.latencyMedianMs),
        gate: gateOk(s),
      })),
      smoothingBefore: before.smoothing,
      smoothingAfter: after.smoothing,
      longLossDropRate: before.longLossDropRate,
      tuned: {
        wiring: wiringTuned.log,
        knob: knobTuned.log,
        pour: pourTuned.log,
        smoothing: smoothingTuned.log,
      },
    }),
);
