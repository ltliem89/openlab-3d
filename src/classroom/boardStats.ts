/**
 * Bảng tiến độ lớp trực tiếp (làn C) — logic THUẦN, không React/DOM/mạng.
 *
 * Hợp đồng API (làn A): POST /api/classroom
 *   create {action:'create'} -> {ok, classCode, teacherKey, expiresAt, storage}
 *   board  {action:'board', classCode, teacherKey}
 *          -> {ok, expiresAt, storage, students:[...]}
 *   close  {action:'close', classCode, teacherKey}
 *   lỗi    {ok:false, error}
 *
 * ClassroomStudent khớp wire làn A (api/classroomStore.ts BoardStudent:
 * trường phẳng, null khi chưa gửi trạng thái, joinedAt/updatedAt ISO).
 * toMs() vẫn nhận cả epoch ms để đọc dữ liệu cũ/lạ không vỡ.
 */

export type StudentState = 'working' | 'stuck' | 'done';
/**
 * Trạng thái hiển thị: 'offline' suy ra từ updatedAt quá cũ; 'joined' là
 * HS đã vào lớp nhưng chưa gửi trạng thái bài nào (state null từ máy chủ).
 */
export type DerivedState = StudentState | 'offline' | 'joined';
export type ClassroomStorage = 'kv' | 'memory';
export type TimestampLike = number | string;

export interface ClassroomStudent {
  displayName: string;
  /** null khi HS mới vào lớp, chưa bắt đầu bài nào (theo api làn A). */
  workflowId: string | null;
  workflowTitle: string | null;
  stepIndex: number | null;
  totalSteps: number | null;
  score: number | null;
  attempts: number | null;
  state: StudentState | null;
  stuckReason: string | null;
  joinedAt: string;
  updatedAt: string;
}

export interface CreateSessionResponse {
  ok: true;
  classCode: string;
  teacherKey: string;
  expiresAt: string;
  storage: ClassroomStorage;
}

export interface BoardResponse {
  ok: true;
  expiresAt: string;
  storage: ClassroomStorage;
  students: ClassroomStudent[];
}

export interface ClassroomErrorResponse {
  ok: false;
  error: string;
}

export type BoardFilter = 'all' | 'stuck' | 'done' | 'offline';

/** Không cập nhật quá lâu này thì coi là mất kết nối. */
export const OFFLINE_AFTER_MS = 60_000;

/** Epoch ms từ number/ISO; NaN nếu không đọc được. */
export function toMs(value: TimestampLike | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
    const asNumber = Number(value);
    return Number.isFinite(asNumber) && value.trim() !== '' ? asNumber : NaN;
  }
  return NaN;
}

/**
 * Trạng thái hiển thị tại thời điểm nowMs. HS đã 'done' giữ nguyên 'done'
 * dù không cập nhật nữa (xong rồi thì không cần heartbeat); các trạng thái
 * còn lại quá OFFLINE_AFTER_MS không cập nhật -> 'offline'.
 * updatedAt không đọc được -> giữ state gốc (không bịa mất kết nối).
 */
export function deriveState(student: ClassroomStudent, nowMs: number): DerivedState {
  if (student.state === 'done') return 'done';
  const updated = toMs(student.updatedAt);
  if (!Number.isNaN(updated) && nowMs - updated > OFFLINE_AFTER_MS) return 'offline';
  return student.state ?? 'joined';
}

/** Số giây kể từ lần cập nhật cuối (>= 0); null nếu mốc không đọc được. */
export function secondsSinceUpdate(student: ClassroomStudent, nowMs: number): number | null {
  const updated = toMs(student.updatedAt);
  if (Number.isNaN(updated)) return null;
  return Math.max(0, Math.floor((nowMs - updated) / 1000));
}

/** Tỉ lệ tiến độ 0..1. totalSteps <= 0 -> done ? 1 : 0 (không chia cho 0). */
export function progressRatio(student: ClassroomStudent): number {
  if (student.state === 'done') return 1;
  if (
    typeof student.totalSteps !== 'number' ||
    !Number.isFinite(student.totalSteps) ||
    student.totalSteps <= 0
  ) {
    return 0;
  }
  const step =
    typeof student.stepIndex === 'number' && Number.isFinite(student.stepIndex)
      ? student.stepIndex
      : 0;
  // stepIndex 1-based (bước đang làm; chốt tích hợp 14/12/2026) nên số
  // bước ĐÃ XONG = step - 1: đang ở bước 1/5 → 0%, xong (done) → 100%.
  return Math.min(1, Math.max(0, (step - 1) / student.totalSteps));
}

export interface TopStuckSpot {
  workflowId: string | null;
  workflowTitle: string | null;
  stepIndex: number;
  count: number;
}

export interface BoardSummary {
  total: number;
  working: number;
  stuck: number;
  done: number;
  offline: number;
  /** Đã vào lớp nhưng chưa bắt đầu bài. */
  joined: number;
  /** % HS đã xong trên tổng đã vào (0 khi chưa có HS). */
  donePercent: number;
  /** Điểm trung bình chỉ tính HS có điểm; null khi chưa ai có điểm. */
  averageScore: number | null;
  scoredCount: number;
  /** (Bài, bước) có nhiều HS đang kẹt nhất; null khi không ai kẹt. */
  topStuck: TopStuckSpot | null;
}

export function summarize(students: readonly ClassroomStudent[], nowMs: number): BoardSummary {
  let working = 0;
  let stuck = 0;
  let done = 0;
  let offline = 0;
  let joined = 0;
  let scoreSum = 0;
  let scoredCount = 0;
  const stuckBySpot = new Map<string, TopStuckSpot>();

  for (const student of students) {
    switch (deriveState(student, nowMs)) {
      case 'working': working += 1; break;
      case 'stuck': stuck += 1; break;
      case 'done': done += 1; break;
      case 'offline': offline += 1; break;
      case 'joined': joined += 1; break;
    }
    if (typeof student.score === 'number' && Number.isFinite(student.score)) {
      scoreSum += student.score;
      scoredCount += 1;
    }
    // Điểm kẹt tính theo state gốc 'stuck' kể cả khi đã mất kết nối:
    // HS kẹt rồi rớt mạng vẫn là chỗ lớp đang vướng.
    if (student.state === 'stuck' && typeof student.stepIndex === 'number') {
      const key = `${student.workflowId ?? ''}|${student.stepIndex}`;
      const spot = stuckBySpot.get(key);
      if (spot) spot.count += 1;
      else {
        stuckBySpot.set(key, {
          workflowId: student.workflowId,
          workflowTitle: student.workflowTitle,
          stepIndex: student.stepIndex,
          count: 1,
        });
      }
    }
  }

  let topStuck: TopStuckSpot | null = null;
  for (const spot of stuckBySpot.values()) {
    if (
      topStuck === null ||
      spot.count > topStuck.count ||
      (spot.count === topStuck.count && spot.stepIndex < topStuck.stepIndex)
    ) {
      topStuck = spot;
    }
  }

  const total = students.length;
  return {
    total,
    working,
    stuck,
    done,
    offline,
    joined,
    donePercent: total === 0 ? 0 : (done / total) * 100,
    averageScore: scoredCount === 0 ? null : scoreSum / scoredCount,
    scoredCount,
    topStuck,
  };
}

/** Bỏ dấu tiếng Việt + thường hoá để tìm tên không cần gõ dấu. */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

const STATE_PRIORITY: Record<DerivedState, number> = {
  stuck: 0,
  offline: 1,
  working: 2,
  joined: 3,
  done: 4,
};

function updatedMs(student: ClassroomStudent): number {
  const ms = toMs(student.updatedAt);
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
}

/**
 * Lọc + sắp xếp cho lưới máy chiếu. Không sửa mảng gốc.
 * - 'stuck': chỉ HS kẹt (kể cả kẹt rồi mất kết nối), kẹt lâu nhất trước.
 *   Hợp đồng không có stuckSince nên "lâu nhất" xấp xỉ bằng updatedAt cũ
 *   nhất — HS kẹt thường ngừng tiến bước nên updatedAt đứng yên lâu nhất.
 * - 'done': chỉ HS xong, điểm cao trước (chưa có điểm xuống cuối).
 * - 'offline': chỉ mất kết nối, mất lâu nhất trước.
 * - 'all': cần chú ý trước (kẹt -> mất kết nối -> đang làm -> xong),
 *   trong cùng nhóm updatedAt cũ trước, riêng nhóm xong điểm cao trước.
 * query tìm theo tên (không dấu) và tên bài.
 */
export function filterAndSortStudents(
  students: readonly ClassroomStudent[],
  options: { filter: BoardFilter; query?: string; nowMs: number },
): ClassroomStudent[] {
  const { filter, nowMs } = options;
  const query = normalizeForSearch(options.query ?? '');

  const matched = students.filter((student) => {
    if (query) {
      const haystack = normalizeForSearch(
        `${student.displayName} ${student.workflowTitle ?? ''} ${student.workflowId ?? ''}`,
      );
      if (!haystack.includes(query)) return false;
    }
    switch (filter) {
      case 'stuck': return student.state === 'stuck';
      case 'done': return student.state === 'done';
      case 'offline': return deriveState(student, nowMs) === 'offline';
      default: return true;
    }
  });

  const byScoreDesc = (a: ClassroomStudent, b: ClassroomStudent): number => {
    const sa = typeof a.score === 'number' && Number.isFinite(a.score) ? a.score : -Infinity;
    const sb = typeof b.score === 'number' && Number.isFinite(b.score) ? b.score : -Infinity;
    return sb - sa;
  };

  return matched.sort((a, b) => {
    if (filter === 'done') return byScoreDesc(a, b) || updatedMs(a) - updatedMs(b);
    if (filter === 'stuck' || filter === 'offline') return updatedMs(a) - updatedMs(b);
    const pa = STATE_PRIORITY[deriveState(a, nowMs)];
    const pb = STATE_PRIORITY[deriveState(b, nowMs)];
    if (pa !== pb) return pa - pb;
    if (a.state === 'done' && b.state === 'done') return byScoreDesc(a, b);
    return updatedMs(a) - updatedMs(b);
  });
}

/** Nhãn trạng thái tiếng Việt cho CSV (file xuất cố định tiếng Việt). */
export const DERIVED_STATE_LABEL_VI: Record<DerivedState, string> = {
  working: 'Đang làm',
  stuck: 'Đang kẹt',
  done: 'Đã xong',
  offline: 'Mất kết nối',
  joined: 'Chưa bắt đầu',
};

function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function formatTimestampVi(value: TimestampLike): string {
  const ms = toMs(value);
  if (Number.isNaN(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * CSV cả lớp cho Excel: BOM UTF-8 (Excel đọc đúng tiếng Việt), CRLF,
 * escape dấu phẩy/nháy/xuống dòng, cột tiếng Việt. Sắp xếp theo tên
 * (locale vi) để đối chiếu sổ điểm. Điểm chưa có để trống, không bịa 0.
 */
export function buildCsv(students: readonly ClassroomStudent[], nowMs: number): string {
  const header = [
    'Họ tên',
    'Bài',
    'Mã bài',
    'Bước hiện tại',
    'Tổng số bước',
    'Tiến độ (%)',
    'Điểm',
    'Số lần thử',
    'Trạng thái',
    'Kẹt ở đâu',
    'Vào lớp lúc',
    'Cập nhật cuối',
  ];
  const rows = [...students]
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'))
    .map((student) =>
      [
        csvCell(student.displayName),
        csvCell(student.workflowTitle ?? ''),
        csvCell(student.workflowId ?? ''),
        csvCell(student.stepIndex),
        csvCell(student.totalSteps),
        csvCell(Math.round(progressRatio(student) * 100)),
        csvCell(
          typeof student.score === 'number' && Number.isFinite(student.score)
            ? student.score
            : null,
        ),
        csvCell(student.attempts),
        csvCell(DERIVED_STATE_LABEL_VI[deriveState(student, nowMs)]),
        csvCell(student.state === 'stuck' ? (student.stuckReason ?? '') : ''),
        csvCell(formatTimestampVi(student.joinedAt)),
        csvCell(formatTimestampVi(student.updatedAt)),
      ].join(','),
    );
  return `\uFEFF${[header.map(csvCell).join(','), ...rows].join('\r\n')}\r\n`;
}

/** Thời gian còn lại của buổi (ms, >= 0); null nếu expiresAt không đọc được. */
export function remainingMs(expiresAt: TimestampLike, nowMs: number): number | null {
  const expiry = toMs(expiresAt);
  if (Number.isNaN(expiry)) return null;
  return Math.max(0, expiry - nowMs);
}

/** "1:23:45" hoặc "23:45" cho đếm ngược hết hạn. */
export function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}
