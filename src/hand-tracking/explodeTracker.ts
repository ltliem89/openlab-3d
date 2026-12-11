/**
 * Vòng 67 §2.4 — Tracker cử chỉ exploded view (phương án (a) của gói).
 *
 * Tay dẫn chụm giữ vật + tay tự do xòe: chỉ bắt đầu tách khi
 * handOpenness01 ≥ 0,6 giữ liên tục 400 ms (chống tách nhầm — ngưỡng khởi
 * điểm, CHƯA ĐO tay thật M0-2; tách nhầm > 1/10 thì chuyển peace sign (b)
 * theo gói §6 Q1). Sau cổng giữ, đích = openness; tay tự do nắm
 * (openness < 0,3) hoặc buông vật → đích 0 (snap về lắp, không lơ lửng).
 * explodeT thật tiến về đích theo damp mỗi khung, không nhảy.
 */

export const EXPLODE_OPEN_THRESHOLD = 0.6;
export const EXPLODE_CLOSE_THRESHOLD = 0.3;
export const EXPLODE_HOLD_MS = 400;
/** Hằng số damp mỗi khung (khởi điểm chưa đo — chỉnh ở nghiệm thu tay thật). */
export const EXPLODE_DAMP_PER_FRAME = 0.18;

export interface ExplodeTrackerState {
  /** Mức tách hiện tại 0..1. */
  t: number;
  /** Đang qua cổng giữ (được phép tách). */
  gated: boolean;
  /** Mốc bắt đầu giữ xòe liên tục (ms), null = chưa giữ. */
  holdSinceMs: number | null;
  /** Instance đang tách (vật đang cầm), null = không tách. */
  instanceId: string | null;
}

export function createExplodeTracker(): ExplodeTrackerState {
  return { t: 0, gated: false, holdSinceMs: null, instanceId: null };
}

/**
 * Cập nhật tracker 1 khung. Hàm thuần trên state (trả state mới) để script
 * kiểm chứng gọi trực tiếp không cần camera.
 * - holdingInstanceId: vật tay dẫn đang cầm (null = không cầm → về 0).
 * - freeOpenness: handOpenness01 của tay tự do.
 */
export function stepExplodeTracker(
  prev: ExplodeTrackerState,
  holdingInstanceId: string | null,
  freeOpenness: number,
  nowMs: number,
): ExplodeTrackerState {
  let { t, gated, holdSinceMs } = prev;

  if (!holdingInstanceId) {
    // Buông vật → snap về 0, không vật lơ lửng ở trạng thái tách dở.
    return { t: 0, gated: false, holdSinceMs: null, instanceId: null };
  }

  if (freeOpenness >= EXPLODE_OPEN_THRESHOLD) {
    if (holdSinceMs === null) holdSinceMs = nowMs;
    if (nowMs - holdSinceMs >= EXPLODE_HOLD_MS) gated = true;
  } else if (freeOpenness < EXPLODE_CLOSE_THRESHOLD) {
    gated = false;
    holdSinceMs = null;
  } else {
    // Vùng giữa: chưa đủ xòe để giữ cổng mới, nhưng chưa nắm hẳn.
    if (!gated) holdSinceMs = null;
  }

  const target = gated ? freeOpenness : 0;
  t = t + (target - t) * EXPLODE_DAMP_PER_FRAME;
  if (Math.abs(target - t) < 0.001) t = target;
  if (t < 0.001 && target === 0) t = 0;

  return { t, gated, holdSinceMs, instanceId: holdingInstanceId };
}
