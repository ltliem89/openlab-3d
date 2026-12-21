// ---------------------------------------------------------------------------
// Iron Man Ngày 4 (21/12/2026) — luật thuần vặn núm xoay cổ tay + chỉ
// tay, thăng cấp từ nguyên mẫu offline handKnobPointPrototype.ts vào
// đường tay thật (sau cờ rollback HAND_KNOB_ENABLED /
// HAND_POINT_ENABLED: tắt cờ = App không bật ctx, tay chạy đường cũ
// dwell bấm núm nguyên vẹn).
//
// Phạm vi núm: chỉ 2 núm cycle đã có neo tay (psu-voltage,
// lamp-beam-mode). Vặn tích lũy đủ HAND_KNOB_DETENT_DEG mới nhảy 1
// nấc theo chiều vặn, lùi được, kẹp ở hai đầu dải (viewport chốt,
// không vòng tròn như bấm, không giá trị giữa nấc bịa). Buông mà
// chưa nhảy nấc nào nhưng giữ đủ dwell trên núm = bấm +1 như cũ
// (parity, reducer xử lý).
//
// Luật an toàn (rà tĩnh Ngày 4 RA-TINH-VAN-NUM-CHI-TAY-2026-12-24):
// - Vùng chết ±10°, kẹp tốc độ theo thời gian thật (°/s, không
//   °/khung — cùng cú vặn không đổi kết quả theo fps máy yếu).
// - |Δθ| > 55° đóng băng + báo clutch (buông-chụm lại ghi θ₀ mới,
//   núm cộng tiếp không nhảy).
// - Tâm tay dịch >30 mm mà |Δθ| < 10° = kéo/gạt, khóa ý định drag
//   tới khi buông, núm đứng yên (không tranh cầm vật cha/slider).
// - Hình chiếu cổ tay→MCP giữa rút ngắn <60% lúc vào cử chỉ (gập
//   tay về camera) = đóng băng khung đó, góc atan2 lúc đó nhiễu.
// - Dấu xoay khóa theo handedness tại HAND_KNOB_ROLL_SIGN (một chỗ
//   duy nhất, tiền lệ HAND_ROTATE_SIGN): θ đo trên landmark thô,
//   chiều kim đồng hồ trên màn hình gương ứng Δθ âm cho cả hai tay;
//   giá trị từng tay chờ ma trận tay thật xác nhận, đổi tại đây.
// - Chỉ tay: pose riêng (trỏ duỗi + 3 ngón co, mơ hồ = không đoán),
//   giữ yên 500 ms trong bán kính 10 mm mới hiện đúng 1 nhãn; hòa
//   hai neo chênh <5 mm = không đoán, không hiện nhãn.
// Mọi tham số là đề xuất lộ trình, chờ số tay thật chốt — đo người
// dùng ảo chỉ gắn nhãn ẢO, không thay cổng oan ≤1/20, đúng ý ≥16/20.
// ---------------------------------------------------------------------------
import type { BenchPoint, HandSide } from './handMath';
import { HAND_AFFORDANCE_TIE_M } from './handButtons';
import type { HandButtonId } from './handButtons';

/** Cờ rollback vặn núm: false = núm chạy dwell bấm như cũ. */
export const HAND_KNOB_ENABLED = true;
/** Cờ rollback chỉ tay: false = App không cấp neo nhãn. */
export const HAND_POINT_ENABLED = true;

/** Núm được vặn bằng cổ tay (2 núm cycle đã có neo tay). */
export const HAND_KNOB_BUTTON_IDS: readonly HandButtonId[] = [
  'psu-voltage',
  'lamp-beam-mode',
];

export function isHandKnobButton(buttonId: HandButtonId): boolean {
  return HAND_KNOB_BUTTON_IDS.includes(buttonId);
}

/**
 * Dấu Δθ → chiều tăng nấc theo tay (một chỗ duy nhất). θ từ landmark
 * thô (y xuống): vặn theo chiều kim đồng hồ trên màn hình gương cho
 * Δθ âm ở cả hai tay nên dấu -1; chờ tay thật cả 2 tay xác nhận.
 */
export const HAND_KNOB_ROLL_SIGN: Record<HandSide, 1 | -1> = {
  Left: -1,
  Right: -1,
};

/** Vùng chết quanh θ₀ (độ). */
export const HAND_KNOB_DEAD_ZONE_DEG = 10;
/** Hệ số khuếch đại góc núm theo Δθ ngoài vùng chết. */
export const HAND_KNOB_GAIN = 1.5;
/** Kẹp tốc độ góc núm theo thời gian thật (độ/giây). */
export const HAND_KNOB_MAX_DEG_PER_SEC = 150;
/** |Δθ| vượt mức này (độ) đóng băng + nhắc clutch. */
export const HAND_KNOB_CLUTCH_DEG = 55;
/** Tâm dịch quá mức này (m) mà Δθ nhỏ = kéo/gạt. */
export const HAND_KNOB_DRAG_CENTER_MOVE_M = 0.03;
/** Δθ dưới mức này (độ) khi tâm dịch lớn thì coi là kéo. */
export const HAND_KNOB_DRAG_MAX_ROLL_DEG = 10;
/** Góc núm tích lũy đủ mức này (độ) nhảy 1 nấc. */
export const HAND_KNOB_DETENT_DEG = 30;
/** Hình chiếu 0→9 tụt dưới tỉ lệ này so với lúc vào = đóng băng. */
export const HAND_KNOB_MIN_SPAN_RATIO = 0.6;
/** Ngưỡng buông chụm nới khi đang vặn (panel áp, tiền lệ r > 0,55). */
export const HAND_KNOB_RELEASE_RATIO = 0.55;

/** Chuẩn hóa góc về (-180, 180]. */
export function normalizeAngleDeg(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return a;
}

/** Hiệu góc ngắn nhất from → to, trong (-180, 180]. */
export function angleDeltaDeg(fromDeg: number, toDeg: number): number {
  return normalizeAngleDeg(toDeg - fromDeg);
}

/**
 * Góc lăn cổ tay θ (độ) trục cổ tay (0) → khớp gốc ngón giữa (9)
 * trên landmark thô. Trả NaN + span 0 nếu điểm suy biến.
 */
export function wristRollFromLandmarks(
  wrist: { x: number; y: number },
  middleMcp: { x: number; y: number },
): { rollDeg: number; span: number } {
  const dx = middleMcp.x - wrist.x;
  const dy = middleMcp.y - wrist.y;
  const span = Math.hypot(dx, dy);
  if (span < 1e-6) return { rollDeg: NaN, span: 0 };
  return {
    rollDeg: normalizeAngleDeg((Math.atan2(dy, dx) * 180) / Math.PI),
    span,
  };
}

// ---------------------------------------------------------------------------
// Phiên vặn núm — trạng thái thuần (reducer giữ trong HandSessionState)
// ---------------------------------------------------------------------------

export type HandKnobIntent = 'undecided' | 'twist' | 'drag';

export interface HandKnobTwistState {
  buttonId: HandButtonId;
  instanceId: string;
  side: HandSide;
  startedMs: number;
  lastMs: number;
  theta0Deg: number;
  center0: { x: number; z: number };
  span0: number;
  /** Góc núm đã chốt tại các lần clutch trước. */
  knobBaseDeg: number;
  /** Góc núm tích lũy từ lúc bắt đầu phiên (độ, đã khóa dấu tay). */
  knobDeg: number;
  /** Phần knobDeg đã đổi thành nấc (bội của HAND_KNOB_DETENT_DEG). */
  steppedDeg: number;
  intent: HandKnobIntent;
  clutchNeeded: boolean;
}

export interface HandKnobSample {
  rollDeg: number;
  side: HandSide;
  span: number;
}

export function beginHandKnobTwist(args: {
  buttonId: HandButtonId;
  instanceId: string;
  sample: HandKnobSample;
  point: BenchPoint;
  nowMs: number;
}): HandKnobTwistState {
  return {
    buttonId: args.buttonId,
    instanceId: args.instanceId,
    side: args.sample.side,
    startedMs: args.nowMs,
    lastMs: args.nowMs,
    theta0Deg: args.sample.rollDeg,
    center0: { x: args.point.x, z: args.point.z },
    span0: args.sample.span,
    knobBaseDeg: 0,
    knobDeg: 0,
    steppedDeg: 0,
    intent: 'undecided',
    clutchNeeded: false,
  };
}

export interface HandKnobUpdate {
  state: HandKnobTwistState;
  /** Số nấc nhảy khung này (âm = lùi), đã qua vùng chết + kẹp tốc độ. */
  steps: number;
  /** clutchNeeded vừa đổi trạng thái (caller phát effect nhãn). */
  clutchChanged: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Cập nhật một khung vặn. Mẫu hỏng (roll NaN), đổi tay giữa phiên
 * hoặc hình chiếu rút ngắn bất thường = đóng băng khung, không đổi
 * núm, không nhảy nấc.
 */
export function updateHandKnobTwist(
  prev: HandKnobTwistState,
  sample: HandKnobSample,
  point: BenchPoint,
  nowMs: number,
): HandKnobUpdate {
  const frozen: HandKnobUpdate = {
    state: { ...prev, lastMs: nowMs },
    steps: 0,
    clutchChanged: false,
  };
  if (
    !Number.isFinite(sample.rollDeg) ||
    sample.side !== prev.side ||
    !(prev.span0 > 0) ||
    sample.span < prev.span0 * HAND_KNOB_MIN_SPAN_RATIO
  ) {
    return frozen;
  }
  const dtMs = clamp(nowMs - prev.lastMs, 0, 100);
  const maxStepDeg = (HAND_KNOB_MAX_DEG_PER_SEC * dtMs) / 1000;
  const sign = HAND_KNOB_ROLL_SIGN[prev.side];
  const deltaThetaDeg = sign * angleDeltaDeg(prev.theta0Deg, sample.rollDeg);
  const centerMoveM = Math.hypot(
    point.x - prev.center0.x,
    point.z - prev.center0.z,
  );

  let intent = prev.intent;
  if (
    intent !== 'drag' &&
    centerMoveM > HAND_KNOB_DRAG_CENTER_MOVE_M &&
    Math.abs(deltaThetaDeg) < HAND_KNOB_DRAG_MAX_ROLL_DEG
  ) {
    intent = 'drag';
  }
  if (intent === 'drag') {
    return {
      state: { ...prev, lastMs: nowMs, intent, clutchNeeded: false },
      steps: 0,
      clutchChanged: prev.clutchNeeded,
    };
  }

  const absDelta = Math.abs(deltaThetaDeg);
  const clutchNeeded = absDelta > HAND_KNOB_CLUTCH_DEG;
  let knobDeg = prev.knobDeg;
  if (absDelta <= HAND_KNOB_DEAD_ZONE_DEG) {
    // Trong vùng chết: núm hướng về mức nền clutch, không giật.
    knobDeg += clamp(prev.knobBaseDeg - knobDeg, -maxStepDeg, maxStepDeg);
  } else {
    intent = 'twist';
    const effectiveDelta =
      Math.sign(deltaThetaDeg) * Math.min(absDelta, HAND_KNOB_CLUTCH_DEG);
    const targetKnobDeg =
      prev.knobBaseDeg +
      HAND_KNOB_GAIN *
        (effectiveDelta - Math.sign(deltaThetaDeg) * HAND_KNOB_DEAD_ZONE_DEG);
    knobDeg += clamp(targetKnobDeg - knobDeg, -maxStepDeg, maxStepDeg);
  }

  // Đổi góc núm tích lũy thành nấc: chỉ nhảy khi vượt hẳn ngưỡng
  // nấc tiếp theo, quay ngược qua ngưỡng thì lùi nấc tương ứng.
  let steppedDeg = prev.steppedDeg;
  let steps = 0;
  while (knobDeg - steppedDeg >= HAND_KNOB_DETENT_DEG) {
    steppedDeg += HAND_KNOB_DETENT_DEG;
    steps += 1;
  }
  while (steppedDeg - knobDeg >= HAND_KNOB_DETENT_DEG) {
    steppedDeg -= HAND_KNOB_DETENT_DEG;
    steps -= 1;
  }

  return {
    state: {
      ...prev,
      lastMs: nowMs,
      knobDeg,
      steppedDeg,
      intent,
      clutchNeeded,
    },
    steps,
    clutchChanged: clutchNeeded !== prev.clutchNeeded,
  };
}

// ---------------------------------------------------------------------------
// Chỉ tay giữ yên — pose riêng + tracker thuần + chọn neo nhãn
// ---------------------------------------------------------------------------

export interface HandFingerPoints {
  mcp: { x: number; y: number };
  pip: { x: number; y: number };
  tip: { x: number; y: number };
}

export interface HandPointPose {
  index: HandFingerPoints;
  middle: HandFingerPoints;
  ring: HandFingerPoints;
  pinky: HandFingerPoints;
}

/** Tỉ lệ duỗi tối thiểu để coi ngón trỏ duỗi thẳng. */
export const HAND_POINT_EXTENDED_RATIO_MIN = 0.9;
/** Tỉ lệ duỗi tối đa để coi ngón còn lại đã co. */
export const HAND_POINT_CURLED_RATIO_MAX = 0.75;
/** Đầu ngón ổn định trong bán kính này (m) suốt thời gian giữ. */
export const HAND_POINT_STABILITY_RADIUS_M = 0.01;
/** Giữ yên đủ lâu mới hiện nhãn (ms). */
export const HAND_POINT_HOLD_MS = 500;
/** Neo nhãn trong bán kính này (m) quanh điểm chỉ mới được chọn. */
export const HAND_POINT_LABEL_RADIUS_M = 0.06;

export function fingerExtensionRatio(f: HandFingerPoints): number {
  const direct = Math.hypot(f.tip.x - f.mcp.x, f.tip.y - f.mcp.y);
  const segments =
    Math.hypot(f.pip.x - f.mcp.x, f.pip.y - f.mcp.y) +
    Math.hypot(f.tip.x - f.pip.x, f.tip.y - f.pip.y);
  if (segments < 1e-9) return NaN;
  return direct / segments;
}

export type HandPointPoseVerdict = 'pointing-pose' | 'not-pointing' | 'ambiguous';

/**
 * Tư thế chỉ: trỏ duỗi + ba ngón kia co. Ngón nửa duỗi nửa co =
 * 'ambiguous' không đoán. Hàm riêng, không sửa classifyFingerPose.
 */
export function classifyHandPointPose(pose: HandPointPose): HandPointPoseVerdict {
  const indexRatio = fingerExtensionRatio(pose.index);
  const otherRatios = [pose.middle, pose.ring, pose.pinky].map(
    fingerExtensionRatio,
  );
  if (
    !Number.isFinite(indexRatio) ||
    otherRatios.some((r) => !Number.isFinite(r))
  ) {
    return 'ambiguous';
  }
  if (indexRatio < HAND_POINT_CURLED_RATIO_MAX) return 'not-pointing';
  if (otherRatios.some((r) => r >= HAND_POINT_EXTENDED_RATIO_MIN)) {
    return 'not-pointing';
  }
  if (
    indexRatio >= HAND_POINT_EXTENDED_RATIO_MIN &&
    otherRatios.every((r) => r <= HAND_POINT_CURLED_RATIO_MAX)
  ) {
    return 'pointing-pose';
  }
  return 'ambiguous';
}

/** Trích tư thế chỉ từ landmark MediaPipe (5/6/8, 9/10/12, 13/14/16, 17/18/20). */
export function handPointPoseFromLandmarks(
  lm: readonly { x: number; y: number }[],
): HandPointPose | null {
  const finger = (mcp: number, pip: number, tip: number): HandFingerPoints | null =>
    lm[mcp] && lm[pip] && lm[tip]
      ? { mcp: lm[mcp], pip: lm[pip], tip: lm[tip] }
      : null;
  const index = finger(5, 6, 8);
  const middle = finger(9, 10, 12);
  const ring = finger(13, 14, 16);
  const pinky = finger(17, 18, 20);
  if (!index || !middle || !ring || !pinky) return null;
  return { index, middle, ring, pinky };
}

/** Neo nhãn chỉ tay — App dựng từ neo nút/slider/cọc/van đã có. */
export interface HandPointAnchor {
  id: string;
  label: string;
  x: number;
  heightM: number;
  z: number;
}

/**
 * Chọn neo nhãn tại điểm chỉ: gần tâm nhất trong bán kính nhãn,
 * hòa chênh < HAND_AFFORDANCE_TIE_M = không đoán (null).
 */
export function pickHandPointAnchor(
  anchors: readonly HandPointAnchor[],
  point: BenchPoint,
): HandPointAnchor | null {
  const near = anchors
    .map((a) => ({ a, d: Math.hypot(point.x - a.x, point.z - a.z) }))
    .filter((c) => c.d <= HAND_POINT_LABEL_RADIUS_M)
    .sort((p, q) => p.d - q.d);
  if (near.length === 0) return null;
  const [first, second] = near;
  if (second && second.d - first.d < HAND_AFFORDANCE_TIE_M) return null;
  return first.a;
}

export interface HandPointHoldState {
  anchor: { x: number; z: number };
  sinceMs: number;
  /** Nhãn đang hiện (null = chưa đủ 500 ms hoặc không neo nào trúng). */
  label: string | null;
}

export interface HandPointUpdate {
  state: HandPointHoldState | null;
  /** Nhãn vừa đổi (kể cả về null) — caller phát effect đúng 1 nhãn. */
  labelChanged: boolean;
}

/**
 * Cập nhật tracker chỉ tay một khung. Chỉ gọi khi tay rảnh (không
 * cầm vật, không affordance) — reducer giữ luật đó. Tư thế sai/mơ
 * hồ/mất tay = reset + ẩn nhãn.
 */
export function updateHandPointHold(
  prev: HandPointHoldState | null,
  verdict: HandPointPoseVerdict | null,
  point: BenchPoint,
  anchors: readonly HandPointAnchor[],
  nowMs: number,
): HandPointUpdate {
  if (verdict !== 'pointing-pose') {
    return { state: null, labelChanged: prev?.label != null };
  }
  if (
    prev === null ||
    nowMs < prev.sinceMs ||
    Math.hypot(point.x - prev.anchor.x, point.z - prev.anchor.z) >
      HAND_POINT_STABILITY_RADIUS_M
  ) {
    return {
      state: { anchor: { x: point.x, z: point.z }, sinceMs: nowMs, label: null },
      labelChanged: prev?.label != null,
    };
  }
  const heldMs = nowMs - prev.sinceMs;
  const label =
    heldMs >= HAND_POINT_HOLD_MS
      ? (pickHandPointAnchor(anchors, point)?.label ?? null)
      : null;
  return {
    state: { ...prev, label },
    labelChanged: label !== prev.label,
  };
}
