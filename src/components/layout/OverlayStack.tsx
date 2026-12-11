/**
 * Vòng 19 — Nền tảng bố trí lớp phủ "hiểu người dùng".
 *
 * Logic thuần (không DOM/React) để kiểm định được bằng script:
 * - OverlayState: trạng thái người dùng suy ra từ state sẵn có (kéo, kẹt,
 *   đọc bảng điều khiển, đo, vừa xong bước) — KHÔNG thêm telemetry mới.
 * - Hàng đợi Z2: một pill tại một thời điểm, theo thứ tự ưu tiên
 *   lỗi > wire > dock > Eureka > toast thành công > toast thông tin.
 * - rankProjectedLabels: tối đa 3 nhãn số đọc (11/12/2026, lệnh user:
 *   chú thích gọn hai cạnh, tối đa 3 nhãn), ưu tiên
 *   đang chọn > đang hover > đồng hồ số > gần camera nhất.
 * - AnnotationPrefs: lựa chọn thu/mở/ẩn của người dùng, lưu localStorage
 *   key `ol3d_annotations_v1` (Vòng 15: không PII, chỉ trạng thái UI).
 *
 * Thang vùng Z0–Z8 (doc INTL_VONG19_LAYOUT_DESIGN §4.1): Z0 trung tâm chỉ
 * chứa cảnh 3D + tia + nhãn; Z1 trái-trên (1 panel mở rộng); Z2 giữa-trên
 * (1 pill tạm thời); Z3 phải-trên (1 panel mở rộng); Z4 đáy-giữa (tooltip);
 * Z5 đáy-trái (chip xAPI); Z6 đáy-phải (camera); Z7 mép phải (toolbar icon);
 * Z8 modal (z-50). Không sửa z-index toàn cục ngoài các vùng này.
 */
import React from 'react';
import { useLanguage } from '../../i18n/LanguageContext';

export type OverlayState =
  | 'idle'
  | 'dragging'
  | 'stuck'
  | 'reading'
  | 'measuring'
  | 'done-step';

export interface OverlayStateInput {
  /** Đang kéo vật hoặc đang kéo dây nối (dragStateRef.isDragging / wireDrag). */
  isDragging: boolean;
  /** Đang chờ đầu dây thứ hai (pendingWireConnection != null). */
  hasPendingWire: boolean;
  /** Số fail liên tiếp của workflow thí điểm (guidePilotTracker). */
  consecutiveFails: number;
  /** Mốc bắt đầu fail liên tục (ms), null = đang pass. */
  failSinceMs: number | null;
  /** Thời điểm hiện tại (ms). */
  nowMs: number;
  /** Modal điều khiển thiết bị đang mở. */
  isDeviceModalOpen: boolean;
  /** Kính lúp meniscus đang mở. */
  isMagnifierOpen: boolean;
  /** Mốc vừa xong một bước (ms), null = không có bước vừa xong. */
  justCompletedStepAtMs: number | null;
}

/** Ngưỡng kẹt — GIỮ NGUYÊN guidePilot.ts:40–44 (≥ 3 fail / ≥ 30 s). */
export const STUCK_FAIL_COUNT = 3;
export const STUCK_FAIL_MS = 30000;
/** Pill "xong bước" hiển thị tối đa 6 s rồi trở về pill thường. */
export const DONE_STEP_VISIBLE_MS = 6000;
/** Rảnh 5–10 s thì pill hướng dẫn nhấp nháy nhẹ 1 lần. */
export const IDLE_NUDGE_MIN_MS = 5000;
export const IDLE_NUDGE_MAX_MS = 10000;

/**
 * Suy ra trạng thái người dùng. Thứ tự ưu tiên: đang đọc (modal chặn tương
 * tác) > đang đo (kính lúp) > đang thao tác > bí > vừa xong bước > rảnh.
 */
export function deriveOverlayState(input: OverlayStateInput): OverlayState {
  if (input.isDeviceModalOpen) return 'reading';
  if (input.isMagnifierOpen) return 'measuring';
  if (input.isDragging || input.hasPendingWire) return 'dragging';
  const stuck =
    input.consecutiveFails >= STUCK_FAIL_COUNT ||
    (input.failSinceMs !== null && input.nowMs - input.failSinceMs >= STUCK_FAIL_MS);
  if (stuck) return 'stuck';
  if (
    input.justCompletedStepAtMs !== null &&
    input.nowMs - input.justCompletedStepAtMs <= DONE_STEP_VISIBLE_MS
  ) {
    return 'done-step';
  }
  return 'idle';
}

// ============================================================================
// Hàng đợi Z2 — một pill tại một thời điểm (§4.2b)
// ============================================================================

export type Z2Priority =
  | 'error'
  | 'wire'
  | 'dock'
  | 'eureka'
  | 'toast-success'
  | 'toast-info';

export const Z2_PRIORITY_ORDER: Record<Z2Priority, number> = {
  error: 0,
  wire: 1,
  dock: 2,
  eureka: 3,
  'toast-success': 4,
  'toast-info': 5,
};

export interface Z2QueueItem {
  id: string;
  priority: Z2Priority;
}

/** Sắp xếp hàng đợi theo ưu tiên (ổn định: giữ thứ tự gốc khi cùng mức). */
export function sortZ2Queue<T extends Z2QueueItem>(items: readonly T[]): T[] {
  return [...items]
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        Z2_PRIORITY_ORDER[a.item.priority] - Z2_PRIORITY_ORDER[b.item.priority] ||
        a.index - b.index,
    )
    .map(({ item }) => item);
}

/** Pill đang hiển thị (đầu hàng đợi) hoặc null khi hàng đợi rỗng. */
export function pickActiveZ2Pill<T extends Z2QueueItem>(
  items: readonly T[],
): T | null {
  if (items.length === 0) return null;
  return sortZ2Queue(items)[0];
}

// ============================================================================
// Nhãn số đọc trong cảnh — tối đa 3 (11/12/2026, lệnh user; trước: 6, §6.5)
// ============================================================================

export const MAX_PROJECTED_LABELS = 3;

export interface RankableLabel {
  instanceId: string;
  isSelected: boolean;
  isHovered: boolean;
  /** Đồng hồ số có số đọc trực tiếp (undefined = không phải đồng hồ số). */
  isDigitalScale?: boolean;
  /** Khoảng cách từ camera tới vật (m) — càng gần càng ưu tiên. */
  distanceM: number;
}

/**
 * Xếp hạng nhãn rồi cắt ở tối đa 3. Thứ tự ưu tiên: đang chọn > đang hover >
 * đồng hồ số có số đọc trực tiếp > gần camera nhất. Trả về mảng mới (không
 * sửa mảng gốc); thứ tự gốc được giữ khi hòa (sắp xếp ổn định).
 */
export function rankProjectedLabels<T extends RankableLabel>(
  labels: readonly T[],
  max: number = MAX_PROJECTED_LABELS,
): T[] {
  if (labels.length <= max) return [...labels];
  const rankOf = (l: T): number => {
    if (l.isSelected) return 0;
    if (l.isHovered) return 1;
    if (l.isDigitalScale) return 2;
    return 3;
  };
  return [...labels]
    .map((label, index) => ({ label, index }))
    .sort(
      (a, b) =>
        rankOf(a.label) - rankOf(b.label) ||
        a.label.distanceM - b.label.distanceM ||
        a.index - b.index,
    )
    .slice(0, max)
    .map(({ label }) => label);
}

// ============================================================================
// Toast — tối đa 2, tự tắt theo mức độ (§6.2)
// ============================================================================

export const MAX_VISIBLE_TOASTS = 2;
export const TOAST_TTL_MS: Record<string, number> = {
  info: 4000,
  success: 4000,
  warning: 4000,
  error: 8000,
};

export function toastTtlMs(tone: string): number {
  return TOAST_TTL_MS[tone] ?? TOAST_TTL_MS.info;
}

// ============================================================================
// Lựa chọn chú thích của người dùng — localStorage `ol3d_annotations_v1`
// Vòng 21: toàn bộ logic prefs chuyển sang `./annotationPrefs` (nguồn sự
// thật duy nhất: ghi gộp + event đồng bộ). Giữ re-export để code cũ và
// script kiểm định import từ đây không vỡ.
// ============================================================================

export {
  ANNOTATION_PREFS_KEY,
  DEFAULT_ANNOTATION_PREFS,
  ANNOTATION_PREFS_CHANGED_EVENT,
  defaultPrefsStorage,
  loadAnnotationPrefs,
  saveAnnotationPrefs,
  prefsFromStorageValue,
  updateAnnotationPrefs,
  notifyAnnotationPrefsChanged,
  subscribeAnnotationPrefs,
  ensureCrossTabPrefsSync,
} from './annotationPrefs';
export type { AnnotationPrefs, PrefsStorage } from './annotationPrefs';

// ============================================================================
// Pill modal thu nhỏ (Z3, §6.8) — modal không chặn thu thành pill, bấm để mở lại
// ============================================================================

export interface MinimizedModalPillProps {
  /** Khóa i18n của tiêu đề modal (đã dịch sẵn qua t ở nơi gọi). */
  title: string;
  onRestore: () => void;
  onClose: () => void;
  /** Vị trí: viewport dùng absolute, App dùng fixed. */
  className?: string;
  /** Vòng 79: key tay cho nút mở lại (chỉ instance neural truyền). */
  handRestoreKey?: string;
  /** Vòng 79: key tay cho nút đóng (chỉ instance neural truyền). */
  handCloseKey?: string;
}

/**
 * Pill neo góc phải-trên cho modal đã thu nhỏ. Có nút mở lại (chính pill)
 * và nút đóng hẳn (✕). Dùng chung cho GradeReport / CurriculumMap /
 * NeuralDeviceNetwork / MicroMacroLens.
 */
export function MinimizedModalPill({
  title,
  onRestore,
  onClose,
  className = 'absolute top-16 right-3 z-40',
  handRestoreKey,
  handCloseKey,
}: MinimizedModalPillProps) {
  const { t } = useLanguage();
  return (
    <div
      className={`${className} flex items-center gap-1.5 rounded-full bg-[#0B172A]/92 backdrop-blur-xl border border-cyan-400/50 px-2.5 py-1.5 shadow-xl`}
      role="status"
    >
      <button
        type="button"
        data-hand-clickable={handRestoreKey}
        onClick={onRestore}
        aria-expanded={false}
        aria-label={t('layout.modalMinimized', { title })}
        title={t('layout.modalMinimized', { title })}
        className="text-xs text-cyan-200 font-bold leading-snug truncate cursor-pointer max-w-[260px]"
      >
        {t('layout.modalMinimized', { title })}
      </button>
      <button
        type="button"
        data-hand-clickable={handCloseKey}
        onClick={onClose}
        aria-label={t('layout.restore')}
        title={t('layout.restore')}
        className="text-[10px] text-slate-400 hover:text-white px-1.5 py-0.5 rounded-full bg-white/10 cursor-pointer shrink-0"
      >
        ▴
      </button>
      <button
        type="button"
        data-hand-clickable={handCloseKey}
        onClick={onClose}
        aria-label={t('layout.close')}
        title={t('layout.close')}
        className="text-[10px] text-slate-400 hover:text-white px-1.5 py-0.5 rounded-full bg-white/10 cursor-pointer shrink-0"
      >
        ✕
      </button>
    </div>
  );
}
