/**
 * Bảng tiến độ lớp trực tiếp — LÀN B: bus tiến độ học sinh (module thuần).
 *
 * LabViewport3D (làn tích hợp) publish tiến độ THẬT của bài đang làm vào
 * đây; classroomClient subscribe để gửi lên máy chủ, App/panel subscribe
 * nếu cần hiển thị. Module này cố ý KHÔNG import gì cả (không barrel
 * experiments, không dataset) để không kéo thêm trọng lượng vào chunk
 * chính và dùng được trong script kiểm định Node thuần.
 *
 * Quy ước trung thực: bus chỉ giữ đúng cái được publish. Chưa có bài nào
 * thì snapshot là EMPTY_PROGRESS (state 'working', workflowTitle rỗng,
 * totalSteps 0, score null) — client không gửi status khi chưa có bài
 * (API từ chối id/tiêu đề rỗng), không bịa tiến độ.
 */

export type ProgressState = 'working' | 'stuck' | 'done';

/** Tiến độ một học sinh tại một thời điểm — đúng trường `status` của API. */
export interface ClassroomProgress {
  /** Mã bài/workflow đang làm, vd 'WF-08'; rỗng khi chưa chọn bài. */
  workflowId: string;
  /** Tên bài hiển thị cho giáo viên; rỗng khi chưa chọn bài. */
  workflowTitle: string;
  /** Bước hiện tại 1-based (QUY ƯỚC CHỐT tích hợp 14/12/2026: bước đầu = 1,
   *  xong bài = totalSteps; 0 chỉ ở EMPTY_PROGRESS khi chưa có bài). */
  stepIndex: number;
  /** Tổng số bước của bài; 0 khi chưa chọn bài. */
  totalSteps: number;
  /** Điểm hiện tại (số thật autoGrader chấm, thang 0–100); null = chưa chấm
   *  lần nào — không bịa 0 (wire API làn A nhận score:null). */
  score: number | null;
  /** Số lần thử đã ghi nhận. */
  attempts: number;
  state: ProgressState;
  /** Lý do kẹt (chỉ có nghĩa khi state === 'stuck'). */
  stuckReason?: string;
}

/** Snapshot khi chưa có bài nào — client không gửi status ở trạng thái này. */
export const EMPTY_PROGRESS: Readonly<ClassroomProgress> = Object.freeze({
  workflowId: '',
  workflowTitle: '',
  stepIndex: 0,
  totalSteps: 0,
  score: null,
  attempts: 0,
  state: 'working',
});

export type ProgressListener = (progress: Readonly<ClassroomProgress>) => void;

let current: Readonly<ClassroomProgress> = EMPTY_PROGRESS;
const listeners = new Set<ProgressListener>();

function cleanInt(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.trunc(value));
}

function cleanScore(
  value: number | null | undefined,
  fallback: number | null,
): number | null {
  if (value === undefined) return fallback;
  if (value === null || !Number.isFinite(value)) return null;
  return Math.min(100, Math.max(0, value));
}

function cleanText(value: string | undefined, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function sameProgress(a: ClassroomProgress, b: ClassroomProgress): boolean {
  return (
    a.workflowId === b.workflowId &&
    a.workflowTitle === b.workflowTitle &&
    a.stepIndex === b.stepIndex &&
    a.totalSteps === b.totalSteps &&
    a.score === b.score &&
    a.attempts === b.attempts &&
    a.state === b.state &&
    a.stuckReason === b.stuckReason
  );
}

/**
 * Publish tiến độ thật. Nhận partial để nơi gọi chỉ cập nhật trường vừa
 * đổi (vd chỉ `score`/`attempts` sau một lần chấm); trường không truyền
 * giữ nguyên giá trị hiện tại. Đổi `state` khỏi 'stuck' mà không truyền
 * `stuckReason` mới thì lý do kẹt cũ bị xóa (không để lý do cũ dính sang
 * trạng thái mới). Payload giống hệt snapshot hiện tại thì bỏ qua, không
 * gọi listener (dedupe).
 */
export function publishProgress(update: Partial<ClassroomProgress>): void {
  const state: ProgressState =
    update.state === 'stuck' || update.state === 'done' || update.state === 'working'
      ? update.state
      : current.state;
  const stuckReasonRaw =
    update.stuckReason !== undefined
      ? update.stuckReason
      : state === 'stuck'
        ? current.stuckReason
        : undefined;
  const stuckReason =
    state === 'stuck' && typeof stuckReasonRaw === 'string' && stuckReasonRaw.trim() !== ''
      ? stuckReasonRaw.trim()
      : undefined;

  const next: ClassroomProgress = {
    workflowId: cleanText(update.workflowId, current.workflowId),
    workflowTitle: cleanText(update.workflowTitle, current.workflowTitle),
    stepIndex: cleanInt(update.stepIndex, current.stepIndex),
    totalSteps: cleanInt(update.totalSteps, current.totalSteps),
    score: cleanScore(update.score, current.score),
    attempts: cleanInt(update.attempts, current.attempts),
    state,
    ...(stuckReason !== undefined ? { stuckReason } : {}),
  };

  if (sameProgress(next, current)) return;
  current = Object.freeze(next);
  for (const listener of [...listeners]) {
    try {
      listener(current);
    } catch {
      // Listener lỗi không được làm hỏng nơi publish (bài làm của HS).
    }
  }
}

/**
 * Snapshot hiện tại (object đóng băng, thay mới mỗi lần đổi — dùng thẳng
 * làm getSnapshot cho useSyncExternalStore).
 */
export function getProgress(): Readonly<ClassroomProgress> {
  return current;
}

/** Đăng ký nghe tiến độ đổi; trả hàm hủy đăng ký. */
export function subscribeProgress(listener: ProgressListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Về trạng thái chưa có bài (vd đổi bài/đặt lại bàn). */
export function resetProgress(): void {
  publishProgress({ ...EMPTY_PROGRESS, stuckReason: undefined });
}
