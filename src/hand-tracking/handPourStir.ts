// ---------------------------------------------------------------------------
// Iron Man Ngày 5 (21/12/2026) — luật thuần nghiêng rót + khuấy que,
// thăng cấp từ nguyên mẫu offline handPourStirPrototype.ts vào đường
// tay thật (sau cờ rollback HAND_POUR_ENABLED / HAND_STIR_ENABLED:
// tắt cờ = App không bật ctx, rót/khuấy chạy đường nút/gizmo chuột cũ).
//
// Thứ tự bắt buộc theo rà tĩnh RA-TINH-ROT-KHUAY-2026-12-25:
// (R1) Thiếu state mực nước = "Chưa đo" (null), KHÔNG bịa 40 ml nguồn
//      hay nửa dung tích đích; mọi đường rót qua planLiquidTransfer.
// (R3) Bình nhận theo miệng cốc trên miệng đích, không theo tâm hai
//      bình, dòng không tự bẻ vào đích.
// (R2) Nghiêng qua ngưỡng mà đích đầy/quá thấp/ngoài miệng = tràn thật
//      trừ nguồn, không giữ hộ.
// (R4) Commit kiểm bảo toàn: nguồn giảm = đích tăng + tràn, sai là
//      từ chối ghi (verifyContinuousPourCommit).
// (R5) Lưu lượng bắt đầu từ 0 tại ngưỡng 28°, tăng tuyến tính tới
//      75° (không sàn 16 ml/s). Lưu lượng tối đa 40 ml/s là ĐỀ XUẤT
//      chờ đo lớp thật.
// Khuấy: que = nhiệt kế (archetype 'thermometer', vật dài cầm được
// duy nhất hiện có); đầu que trong chất lỏng + vòng r 15–60 mm +
// tích lũy ≥180°/2,5 s = 1 lượt, ghi trường riêng handStirSweeps,
// không trộn stirTimeS máy khuấy từ (R6).
// Mọi tham số chờ số tay thật chốt — đo người dùng ảo chỉ gắn nhãn
// ẢO, không thay cổng oan rót ≤1/20, đúng ý ≥16/20.
// ---------------------------------------------------------------------------

/** Cờ rollback nghiêng rót tay: false = rót chạy nút/gizmo như cũ. */
export const HAND_POUR_ENABLED = true;
/** Cờ rollback khuấy que tay: false = chỉ máy khuấy từ như cũ. */
export const HAND_STIR_ENABLED = true;

export const HAND_POUR_START_TILT_DEG = 28;
export const HAND_POUR_FULL_TILT_DEG = 75;
export const HAND_POUR_ARM_HOLD_MS = 200;
/** ĐỀ XUẤT chờ đo lớp thật: lưu lượng tại nghiêng ≥75°. */
export const HAND_POUR_MAX_FLOW_ML_PER_SEC = 40;
/** Biên miệng cốc được phép lệch khỏi miệng đích (m). */
export const HAND_POUR_MOUTH_MARGIN_M = 0.01;

export const HAND_STIR_MIN_RADIUS_M = 0.015;
export const HAND_STIR_MAX_RADIUS_M = 0.06;
export const HAND_STIR_REQUIRED_SWEEP_DEG = 180;
export const HAND_STIR_WINDOW_MS = 2500;

export const LIQUID_VESSEL_ARCHETYPES: readonly string[] = [
  'graduated-cylinder',
  'beaker-250',
  'overflow-can',
  'erlenmeyer-flask',
  'porcelain-dish',
  'distillation-flask',
  'test-tube',
];

export const STIR_ROD_ARCHETYPES: readonly string[] = ['thermometer'];

export function isLiquidVesselArchetype(arch: string | undefined): boolean {
  return arch !== undefined && LIQUID_VESSEL_ARCHETYPES.includes(arch);
}

export function isStirRodArchetype(arch: string | undefined): boolean {
  return arch !== undefined && STIR_ROD_ARCHETYPES.includes(arch);
}

/**
 * Mực nước ĐÃ BIẾT của một instance (ml), hoặc null = "Chưa đo".
 * Không bao giờ bịa mặc định 40 ml / nửa dung tích (R1).
 */
export function knownLiquidMl(state: {
  baseLiquidLevelMl?: number;
  liquidLevelMl?: number;
}): number | null {
  const v = state.baseLiquidLevelMl ?? state.liquidLevelMl;
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : null;
}

/**
 * Mực HIỂN THỊ (mặt thoáng học sinh nhìn thấy, gồm dâng do vật chìm):
 * ưu tiên liquidLevelMl, thiếu thì baseLiquidLevelMl, cả hai thiếu/hỏng
 * = null "Chưa đo" — tầng hiển thị phụ (số đọc thí điểm, mô hình 3D)
 * không được bịa 50 ml / nửa dung tích / 210 / 75 (tồn dư P1 kiểm
 * định lại rót/khuấy 21/12). Khác knownLiquidMl (base trước) vốn là
 * thể tích rót được, không gồm phần dâng do vật chìm.
 */
export function displayLiquidMl(state: {
  baseLiquidLevelMl?: number;
  liquidLevelMl?: number;
}): number | null {
  const v =
    typeof state.liquidLevelMl === 'number' &&
    Number.isFinite(state.liquidLevelMl)
      ? state.liquidLevelMl
      : state.baseLiquidLevelMl;
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : null;
}

export interface LiquidTransferPlan {
  /** Thể tích vào đích (ml). */
  pouredMl: number;
  /** Thể tích tràn ra ngoài (ml) — nguồn vẫn trừ phần này. */
  spilledMl: number;
  nextSourceMl: number;
  nextTargetMl: number | null;
  blockedReason:
    | 'source-unknown'
    | 'target-unknown'
    | 'source-empty'
    | 'target-full'
    | null;
}

/**
 * Hàm chuyển thể tích chung chuột/nút/tay/phím (R1+R2+R4): thiếu
 * state một phía = không rót; đích đầy thì phần thừa tràn; bảo toàn
 * nguồn giảm = đích tăng + tràn theo cấu trúc.
 */
export function planLiquidTransfer(args: {
  sourceMl: number | null;
  targetMl: number | null;
  targetCapacityMl: number;
  requestedMl: number;
  /** true = miệng cốc trên miệng đích; false = tràn toàn bộ. */
  mouthOverTarget: boolean;
}): LiquidTransferPlan {
  const { sourceMl, targetMl, targetCapacityMl, mouthOverTarget } = args;
  const requested = Number.isFinite(args.requestedMl)
    ? Math.max(0, args.requestedMl)
    : 0;
  if (sourceMl === null) {
    return {
      pouredMl: 0,
      spilledMl: 0,
      nextSourceMl: 0,
      nextTargetMl: targetMl,
      blockedReason: 'source-unknown',
    };
  }
  if (mouthOverTarget && targetMl === null) {
    return {
      pouredMl: 0,
      spilledMl: 0,
      nextSourceMl: sourceMl,
      nextTargetMl: null,
      blockedReason: 'target-unknown',
    };
  }
  if (sourceMl <= 0 || requested <= 0) {
    return {
      pouredMl: 0,
      spilledMl: 0,
      nextSourceMl: sourceMl,
      nextTargetMl: targetMl,
      blockedReason: sourceMl <= 0 ? 'source-empty' : null,
    };
  }
  const drawnMl = Math.min(sourceMl, requested);
  let pouredMl = 0;
  if (mouthOverTarget && targetMl !== null) {
    const roomMl = Math.max(0, targetCapacityMl - targetMl);
    pouredMl = Math.min(drawnMl, roomMl);
  }
  const spilledMl = drawnMl - pouredMl;
  return {
    pouredMl,
    spilledMl,
    nextSourceMl: sourceMl - drawnMl,
    nextTargetMl: targetMl === null ? null : targetMl + pouredMl,
    blockedReason:
      mouthOverTarget && pouredMl === 0 && spilledMl > 0 ? 'target-full' : null,
  };
}

/**
 * R4: kiểm commit rót liên tục từ caller (gizmo/tay) trước khi ghi
 * state guard đọc. Nguồn/đích hiện tại thiếu state, số caller không
 * bảo toàn (lệch > 0,15 ml làm tròn), đích vượt dung tích, hoặc mực
 * âm = từ chối (trả null). Đích null = tràn ra bàn: chỉ nguồn giảm.
 */
export function verifyContinuousPourCommit(args: {
  currentSourceMl: number | null;
  currentTargetMl: number | null;
  targetCapacityMl: number;
  nextSourceMl: number;
  nextTargetMl: number | null;
  pouredMl: number;
}): { nextSourceMl: number; nextTargetMl: number | null } | null {
  const { currentSourceMl, currentTargetMl, targetCapacityMl } = args;
  if (currentSourceMl === null) return null;
  if (!Number.isFinite(args.nextSourceMl) || args.nextSourceMl < -0.001) return null;
  if (!Number.isFinite(args.pouredMl) || args.pouredMl <= 0) return null;
  const sourceDrop = currentSourceMl - args.nextSourceMl;
  if (sourceDrop < -0.15 || Math.abs(sourceDrop - args.pouredMl) > 0.15) return null;
  if (args.nextTargetMl === null) {
    return { nextSourceMl: Math.max(0, args.nextSourceMl), nextTargetMl: null };
  }
  if (currentTargetMl === null) return null;
  if (!Number.isFinite(args.nextTargetMl) || args.nextTargetMl < -0.001) return null;
  if (args.nextTargetMl > targetCapacityMl + 0.15) return null;
  const targetGain = args.nextTargetMl - currentTargetMl;
  // Đích tăng không được vượt lượng nguồn đã mất (phần còn lại là tràn).
  if (targetGain < -0.15 || targetGain > sourceDrop + 0.15) return null;
  return {
    nextSourceMl: Math.max(0, args.nextSourceMl),
    nextTargetMl: Math.min(targetCapacityMl, Math.max(0, args.nextTargetMl)),
  };
}

/**
 * R3: miệng cốc có trên miệng đích không — chỉ khoảng cách miệng→tâm
 * miệng đích ≤ bán kính miệng đích + biên nhỏ. Không tiêu chí tâm
 * hai bình: nghiêng quay lưng vẫn rót trúng là lỗi đã gỡ.
 */
export function mouthOverReceiverM(args: {
  lipXM: number;
  lipZM: number;
  receiverXM: number;
  receiverZM: number;
  receiverMouthRadiusM: number;
}): boolean {
  const dist = Math.hypot(args.lipXM - args.receiverXM, args.lipZM - args.receiverZM);
  return (
    Number.isFinite(dist) &&
    dist <= Math.max(0, args.receiverMouthRadiusM) + HAND_POUR_MOUTH_MARGIN_M
  );
}

/** Lưu lượng theo góc nghiêng: 0 tại ≤28°, tối đa tại ≥75° (R5). */
export function handPourFlowMlPerSec(tiltDeg: number): number {
  if (!Number.isFinite(tiltDeg)) return 0;
  const a = Math.abs(tiltDeg);
  if (a <= HAND_POUR_START_TILT_DEG) return 0;
  const frac = Math.min(
    1,
    (a - HAND_POUR_START_TILT_DEG) /
      (HAND_POUR_FULL_TILT_DEG - HAND_POUR_START_TILT_DEG),
  );
  return frac * HAND_POUR_MAX_FLOW_ML_PER_SEC;
}

function wrapDeg180(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return a;
}

// ---------------------------------------------------------------------------
// Phiên rót/khuấy của một lần cầm vật (reducer giữ trong state).
// ---------------------------------------------------------------------------

export interface HandPourStirState {
  instanceId: string;
  /** Mốc lần cầm (grabStartedMs) — cầm lại cùng vật là phiên mới. */
  grabStartedMs: number;
  /** Góc lăn cổ tay lúc bắt đầu cầm vật chứa (mốc θ₀). */
  theta0Deg: number;
  /** Thời điểm mẫu trước (ms) để tính dt thật, không theo khung. */
  lastMs: number;
  /** Đã nghiêng quá ngưỡng liên tục bao lâu (ms). */
  armElapsedMs: number;
  pouring: boolean;
  /** Khuấy: mốc vòng đang đếm. */
  stirWindowStartMs: number | null;
  stirLastAngleDeg: number | null;
  stirAccumulatedDeg: number;
  stirContainerId: string | null;
}

export function beginHandPourStir(
  instanceId: string,
  rollDeg: number,
  nowMs: number,
  grabStartedMs = nowMs,
): HandPourStirState {
  return {
    instanceId,
    grabStartedMs,
    theta0Deg: rollDeg,
    lastMs: nowMs,
    armElapsedMs: 0,
    pouring: false,
    stirWindowStartMs: null,
    stirLastAngleDeg: null,
    stirAccumulatedDeg: 0,
    stirContainerId: null,
  };
}

export interface HandPourUpdate {
  state: HandPourStirState;
  /** Thể tích yêu cầu rót khung này (ml, 0 = chưa/không rót). */
  requestedMl: number;
  tiltDeg: number;
}

/**
 * Một mẫu góc lăn khi đang cầm vật chứa: |Δθ| ≥28° bền 200 ms mới
 * rót (di chuyển cốc thoáng nghiêng không ra giọt nào — cổng oan
 * rót); xuống dưới ngưỡng dừng và phải giữ lại đủ 200 ms.
 */
export function updateHandPour(
  prev: HandPourStirState,
  rollDeg: number,
  nowMs: number,
): HandPourUpdate {
  const dtMs = Math.min(250, Math.max(0, nowMs - prev.lastMs));
  const tiltDeg = Number.isFinite(rollDeg)
    ? wrapDeg180(rollDeg - prev.theta0Deg)
    : 0;
  const over = Math.abs(tiltDeg) >= HAND_POUR_START_TILT_DEG;
  let armElapsedMs = over ? prev.armElapsedMs + dtMs : 0;
  let pouring = prev.pouring;
  let requestedMl = 0;
  if (!over) {
    pouring = false;
    armElapsedMs = 0;
  } else if (!pouring && armElapsedMs >= HAND_POUR_ARM_HOLD_MS) {
    // Khung hoàn tất giữ 200 ms chưa rót; rót từ khung kế tiếp.
    pouring = true;
  } else if (pouring) {
    requestedMl = (handPourFlowMlPerSec(tiltDeg) * dtMs) / 1000;
  }
  return {
    state: { ...prev, lastMs: nowMs, armElapsedMs, pouring },
    requestedMl,
    tiltDeg,
  };
}

export interface HandStirUpdate {
  state: HandPourStirState;
  /** true đúng một khung khi hoàn thành 1 lượt khuấy ≥180°. */
  stirred: boolean;
}

/**
 * Một mẫu đầu que: chỉ tính khi caller xác nhận đầu que trong chất
 * lỏng của đúng vật chứa và bán kính vòng 15–60 mm; đổi vật chứa,
 * ra khỏi chất lỏng/dải bán kính = hủy vòng đang đếm. Cầm cốc vẽ
 * vòng không qua đây (caller chỉ gọi khi cầm que).
 */
export function updateHandStir(
  prev: HandPourStirState,
  sample: {
    nowMs: number;
    rodTipXM: number;
    rodTipZM: number;
    containerId: string | null;
    containerXM: number;
    containerZM: number;
    rodInLiquid: boolean;
  },
): HandStirUpdate {
  const dx = sample.rodTipXM - sample.containerXM;
  const dz = sample.rodTipZM - sample.containerZM;
  const radiusM = Math.hypot(dx, dz);
  const valid =
    sample.rodInLiquid &&
    sample.containerId !== null &&
    Number.isFinite(radiusM) &&
    radiusM >= HAND_STIR_MIN_RADIUS_M &&
    radiusM <= HAND_STIR_MAX_RADIUS_M;
  if (!valid) {
    return {
      state: {
        ...prev,
        lastMs: sample.nowMs,
        stirWindowStartMs: null,
        stirLastAngleDeg: null,
        stirAccumulatedDeg: 0,
        stirContainerId: null,
      },
      stirred: false,
    };
  }
  const angleDeg = (Math.atan2(dz, dx) * 180) / Math.PI;
  if (
    prev.stirWindowStartMs === null ||
    prev.stirContainerId !== sample.containerId ||
    sample.nowMs - prev.stirWindowStartMs > HAND_STIR_WINDOW_MS
  ) {
    return {
      state: {
        ...prev,
        lastMs: sample.nowMs,
        stirWindowStartMs: sample.nowMs,
        stirLastAngleDeg: angleDeg,
        stirAccumulatedDeg: 0,
        stirContainerId: sample.containerId,
      },
      stirred: false,
    };
  }
  const accumulated =
    prev.stirAccumulatedDeg +
    (prev.stirLastAngleDeg === null
      ? 0
      : wrapDeg180(angleDeg - prev.stirLastAngleDeg));
  if (Math.abs(accumulated) >= HAND_STIR_REQUIRED_SWEEP_DEG - 1e-9) {
    return {
      state: {
        ...prev,
        lastMs: sample.nowMs,
        stirWindowStartMs: sample.nowMs,
        stirLastAngleDeg: angleDeg,
        stirAccumulatedDeg: 0,
        stirContainerId: sample.containerId,
      },
      stirred: true,
    };
  }
  return {
    state: {
      ...prev,
      lastMs: sample.nowMs,
      stirLastAngleDeg: angleDeg,
      stirAccumulatedDeg: accumulated,
      stirContainerId: sample.containerId,
    },
    stirred: false,
  };
}
