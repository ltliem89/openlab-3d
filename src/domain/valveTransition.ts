// ---------------------------------------------------------------------------
// Iron Man Ngày 3 (21/12/2026) — transition van boolean thống nhất.
//
// Bệnh cũ (rà tĩnh RA-TINH-NOI-DAY-VAN-2026-12-23): phễu chiết profile
// ghi `isStopcockOpen`, App/3D đọc-ghi `isValveOpen` như cờ hoạt ảnh tự
// đóng kèm chuyển thể tích rời rạc; inspector bật ON không xả giọt nào
// mà evaluateOutputs báo xả hết lớp đáy. Từ vòng này MỘT khóa chuẩn
// duy nhất `isValveOpen` cho mọi van điều khiển được (phễu chiết, bình
// cấp nước); bình tràn giữ cờ hoạt ảnh suy ra, không phải van.
//
// Luật: mở van = chuyển thể tích THẬT qua planValveTransfer (guard bảo
// toàn: nguồn trừ bao nhiêu đích cộng bấy nhiêu, đích đầy thì chuyển
// ít lại, nguồn cạn/dưới mức giữ lại thì không chuyển, không bịa ml).
// Đóng van = ngừng, không chuyển ngược. Tay/inspector/quick-action
// đều đi qua cùng transition phía App — không ai ghi thẳng khóa để
// hiện dòng chảy mà không chuyển nước.
// ---------------------------------------------------------------------------

/** Khóa chuẩn duy nhất của van điều khiển được. */
export const VALVE_CANONICAL_KEY = 'isValveOpen' as const;
/** Khóa cũ của profile phễu chiết — chỉ còn để migrate save cũ. */
export const VALVE_LEGACY_KEY = 'isStopcockOpen' as const;

/**
 * Migrate state save cũ: còn khóa cũ mà chưa có khóa chuẩn thì chuyển
 * giá trị sang khóa chuẩn và xóa khóa cũ. Đã có khóa chuẩn thì khóa
 * chuẩn thắng (một nguồn sự thật), khóa cũ bị loại. Thuần, không sửa
 * object gốc; không có khóa cũ thì trả nguyên state (cùng tham chiếu).
 */
export function migrateValveState<T extends Record<string, unknown>>(state: T): T {
  if (!(VALVE_LEGACY_KEY in state)) return state;
  const next: Record<string, unknown> = { ...state };
  if (typeof next[VALVE_CANONICAL_KEY] !== 'boolean') {
    next[VALVE_CANONICAL_KEY] =
      typeof next[VALVE_LEGACY_KEY] === 'boolean' ? next[VALVE_LEGACY_KEY] : false;
  }
  delete next[VALVE_LEGACY_KEY];
  return next as T;
}

/** Đọc trạng thái van theo khóa chuẩn (save cũ chưa migrate vẫn đọc được). */
export function resolveValveOpen(
  state: Readonly<Record<string, unknown>>,
): boolean {
  if (typeof state[VALVE_CANONICAL_KEY] === 'boolean') {
    return state[VALVE_CANONICAL_KEY] as boolean;
  }
  return state[VALVE_LEGACY_KEY] === true;
}

export interface ValveTransferInput {
  /** Thể tích hiện tại phía nguồn (ml). */
  sourceMl: number;
  /** Thể tích hiện tại phía đích (ml). */
  targetMl: number;
  /** Dung tích đích (ml); đích đầy thì chuyển ít lại, không tràn bịa. */
  targetCapacityMl: number;
  /** Lượng muốn chuyển mỗi lần mở van (ml). */
  requestedMl: number;
  /**
   * Mức giữ lại tối thiểu phía nguồn (ml) — vd phễu chiết giữ lớp dầu
   * phía trên: nguồn không xả xuống dưới mức này. Mặc định 0.
   */
  reserveMl?: number;
}

export interface ValveTransferPlan {
  /** Lượng chuyển thật (ml), 0 khi guard chặn. */
  transferredMl: number;
  nextSourceMl: number;
  nextTargetMl: number;
  /** Van có thật sự mở (có dòng chảy) không — chỉ true khi chuyển > 0. */
  valveOpen: boolean;
  /** Lý do guard chặn khi transferredMl = 0. */
  blockedReason: 'source-empty' | 'target-full' | 'invalid-input' | null;
}

const round1 = (v: number): number => Number(v.toFixed(1));

/**
 * Kế hoạch chuyển thể tích khi mở van — thuần, bảo toàn tổng ml:
 * nextSource + nextTarget = source + target (sai số làm tròn 0,1 ml).
 * Đầu vào không hữu hạn/âm → không chuyển, không bịa số.
 */
export function planValveTransfer(input: ValveTransferInput): ValveTransferPlan {
  const { sourceMl, targetMl, targetCapacityMl, requestedMl } = input;
  const reserveMl = input.reserveMl ?? 0;
  const finite = [sourceMl, targetMl, targetCapacityMl, requestedMl, reserveMl].every(
    (v) => Number.isFinite(v) && v >= 0,
  );
  if (!finite || requestedMl <= 0 || targetCapacityMl <= 0) {
    return {
      transferredMl: 0,
      nextSourceMl: Number.isFinite(sourceMl) ? sourceMl : 0,
      nextTargetMl: Number.isFinite(targetMl) ? targetMl : 0,
      valveOpen: false,
      blockedReason: 'invalid-input',
    };
  }
  const availableMl = Math.max(0, sourceMl - reserveMl);
  const roomMl = Math.max(0, targetCapacityMl - targetMl);
  const transferredMl = round1(Math.min(requestedMl, availableMl, roomMl));
  if (transferredMl <= 0) {
    return {
      transferredMl: 0,
      nextSourceMl: round1(sourceMl),
      nextTargetMl: round1(targetMl),
      valveOpen: false,
      blockedReason: availableMl <= 0 ? 'source-empty' : 'target-full',
    };
  }
  return {
    transferredMl,
    nextSourceMl: round1(sourceMl - transferredMl),
    nextTargetMl: round1(targetMl + transferredMl),
    valveOpen: true,
    blockedReason: null,
  };
}

/**
 * Lớp chất lỏng phễu chiết — MỘT nguồn sự thật (profile initialState,
 * guard transition và evaluateOutputs cùng đọc hằng số này): lớp dưới
 * (nước) 60 ml xả được, lớp trên (dầu) 60 ml phải giữ lại nguyên vẹn.
 * Trước đây App giữ reserve 20 ml + nguồn mặc định 125 ml nên xả được
 * cả lớp dầu (kiểm định 21/12 P1-1).
 */
export const SEPARATORY_FUNNEL_LAYERS_ML = {
  lowerMl: 60,
  upperMl: 60,
} as const;

export interface SeparatoryFunnelPlan extends ValveTransferPlan {
  /** Lớp dưới còn lại sau chuyển (ml); lớp trên giữ nguyên upperMl. */
  nextLowerMl: number;
  upperMl: number;
}

/**
 * Kế hoạch chiết phễu: nguồn = lớp dưới + lớp trên thật trong state,
 * reserve = đúng lớp trên (dầu) — mở van lặp lại không bao giờ xả
 * xuống dưới lớp dầu. State chưa có trường lớp (instance mới đặt,
 * chưa qua inspector) thì gieo từ hằng số profile ở trên và caller ghi
 * lại cả hai trường; state có một trường hỏng/âm/NaN thì guard chặn
 * (invalid-input), không bịa số thay thế.
 */
export function planSeparatoryFunnelTransfer(input: {
  state: Readonly<Record<string, unknown>>;
  targetMl: number;
  targetCapacityMl: number;
  requestedMl: number;
}): SeparatoryFunnelPlan {
  const rawLower = input.state.lowerLiquidRemainingMl;
  const rawUpper = input.state.upperLayerVolumeMl;
  const seeded = rawLower === undefined && rawUpper === undefined;
  const lowerMl = seeded ? SEPARATORY_FUNNEL_LAYERS_ML.lowerMl : rawLower;
  const upperMl = seeded ? SEPARATORY_FUNNEL_LAYERS_ML.upperMl : rawUpper;
  const layersValid =
    typeof lowerMl === 'number' && Number.isFinite(lowerMl) && lowerMl >= 0 &&
    typeof upperMl === 'number' && Number.isFinite(upperMl) && upperMl >= 0;
  if (!layersValid) {
    return {
      transferredMl: 0,
      nextSourceMl: 0,
      nextTargetMl: Number.isFinite(input.targetMl) ? input.targetMl : 0,
      valveOpen: false,
      blockedReason: 'invalid-input',
      nextLowerMl: 0,
      upperMl: 0,
    };
  }
  const plan = planValveTransfer({
    sourceMl: (lowerMl as number) + (upperMl as number),
    targetMl: input.targetMl,
    targetCapacityMl: input.targetCapacityMl,
    requestedMl: input.requestedMl,
    reserveMl: upperMl as number,
  });
  return {
    ...plan,
    nextLowerMl: round1(Math.max(0, plan.nextSourceMl - (upperMl as number))),
    upperMl: upperMl as number,
  };
}
