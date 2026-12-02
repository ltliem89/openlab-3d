/**
 * Vòng 15 (C) — Cờ đồng ý camera + công tắc giáo viên tắt camera (INT-33).
 * Vòng 40 (N-2) — cờ hết hạn THEO PHIÊN + bắt buộc có xác nhận phụ huynh.
 *
 * Module THUẦN (nhận storage dạng Pick<Storage,...> để test được trong tsx).
 * - Đồng ý camera: `ol3d_camera_consent_v1` = { v: 1, consentedAt: <ISO>,
 *   parentConfirmed: true } (không chứa thông tin cá nhân — chỉ dấu đã
 *   đồng ý + thời điểm + dấu đã có xác nhận phụ huynh). Cần đồng ý của học
 *   sinh + cha mẹ / người giám hộ theo Nghị định 13/2023 Điều 20 (dữ liệu
 *   trẻ em; dữ liệu sinh trắc học là dữ liệu nhạy cảm).
 * - THEO PHIÊN (V40): cờ ghi vào sessionStorage, KHÔNG còn localStorage.
 *   Đóng tab / hết phiên → cờ mất → lần bật sau hỏi lại; đổi học sinh trên
 *   máy dùng chung thì đóng tab là hỏi lại. Cờ cũ ở localStorage (trước V40)
 *   KHÔNG còn được đọc; khi ghi cờ mới thì xóa luôn cờ cũ
 *   (clearLegacyCameraConsent) để không còn bản ghi đồng ý vĩnh viễn nào.
 * - XÁC NHẬN PHỤ HUYNH (V40): recordCameraConsent CHỈ ghi cờ khi
 *   opts.parentConfirmed === true; hasCameraConsent CHỈ công nhận cờ có
 *   parentConfirmed === true. Học sinh tự bấm "Tôi đồng ý" mà không có
 *   checkbox phụ huynh thì cờ không được ghi (modal chặn ở nút, module
 *   chặn ở tầng ghi — phòng thủ 2 lớp).
 * - Công tắc giáo viên: `ol3d_teacher_camera_disabled_v1` (boolean dạng
 *   chuỗi 'true'/'false'). GIỚI HẠN: cờ localStorage trên máy giáo viên,
 *   KHÔNG phải chính sách phía máy chủ — học sinh mở trên máy khác vẫn
 *   bật được camera (và sẽ lại hỏi đồng ý).
 */
export const CAMERA_CONSENT_KEY = 'ol3d_camera_consent_v1';
export const TEACHER_CAMERA_DISABLED_KEY = 'ol3d_teacher_camera_disabled_v1';

export interface CameraConsentFlag {
  v: 1;
  consentedAt: string;
  /** V40: cờ chỉ hợp lệ khi có xác nhận riêng của phụ huynh / người giám hộ. */
  parentConfirmed: true;
}

/**
 * Đã có đồng ý dùng camera (cờ hợp lệ: v === 1 + consentedAt là ngày hợp lệ
 * + parentConfirmed === true). Cờ cũ trước V40 (không có parentConfirmed)
 * KHÔNG được công nhận → hỏi lại.
 */
export function hasCameraConsent(storage: Pick<Storage, 'getItem'>): boolean {
  try {
    const raw = storage.getItem(CAMERA_CONSENT_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<CameraConsentFlag>;
    return (
      parsed.v === 1 &&
      parsed.parentConfirmed === true &&
      typeof parsed.consentedAt === 'string' &&
      Number.isFinite(Date.parse(parsed.consentedAt))
    );
  } catch {
    return false;
  }
}

/**
 * Ghi đồng ý dùng camera (không PII — chỉ phiên bản cờ + thời điểm ISO +
 * dấu xác nhận phụ huynh). Trả về true nếu đã ghi, false nếu từ chối ghi
 * (không có xác nhận phụ huynh, hoặc storage lỗi). V40: KHÔNG có xác nhận
 * phụ huynh thì KHÔNG ghi cờ — học sinh tự bấm đồng ý không đủ.
 */
export function recordCameraConsent(
  storage: Pick<Storage, 'setItem'>,
  opts: { nowIso?: string; parentConfirmed: boolean },
): boolean {
  if (!opts.parentConfirmed) return false;
  try {
    const flag: CameraConsentFlag = {
      v: 1,
      consentedAt: opts.nowIso ?? new Date().toISOString(),
      parentConfirmed: true,
    };
    storage.setItem(CAMERA_CONSENT_KEY, JSON.stringify(flag));
    return true;
  } catch {
    // Bỏ qua lỗi storage (chế độ ẩn danh / iframe sandbox): lần bật sau hỏi lại.
    return false;
  }
}

/**
 * V40: xóa cờ đồng ý cũ vĩnh viễn ở localStorage (trước V40). Cờ cũ không
 * còn được đọc nữa; xóa khi ghi cờ mới theo phiên để không còn bản ghi
 * đồng ý vĩnh viễn nào sót lại trên máy.
 */
export function clearLegacyCameraConsent(
  storage: Pick<Storage, 'removeItem'>,
): void {
  try {
    storage.removeItem(CAMERA_CONSENT_KEY);
  } catch {
    // Bỏ qua lỗi storage.
  }
}

/** Giáo viên đã tắt camera cho lớp này trên máy này chưa. */
export function isTeacherCameraDisabled(storage: Pick<Storage, 'getItem'>): boolean {
  try {
    return storage.getItem(TEACHER_CAMERA_DISABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Bật/tắt công tắc giáo viên (ghi 'true', xóa cờ khi tắt để khỏi rác). */
export function setTeacherCameraDisabled(
  storage: Pick<Storage, 'setItem' | 'removeItem'>,
  disabled: boolean,
): void {
  try {
    if (disabled) storage.setItem(TEACHER_CAMERA_DISABLED_KEY, 'true');
    else storage.removeItem(TEACHER_CAMERA_DISABLED_KEY);
  } catch {
    // Bỏ qua lỗi storage.
  }
}
