/**
 * OPENLAB 3D — Bảng tiến độ lớp trực tiếp: endpoint POST /api/classroom
 * (Làn A, 14/12/2026). Giáo viên tạo buổi → mã lớp 6 ký tự + teacherKey;
 * học sinh join bằng mã + tên hiển thị, gửi trạng thái bài; giáo viên xem
 * bảng bằng teacherKey (học sinh có mã lớp KHÔNG xem được bảng), đóng buổi
 * khi xong. Buổi tự hết hạn sau 4 giờ. Tầng lưu trữ: api/classroomStore.ts.
 *
 * Hợp đồng (JSON; lỗi luôn { ok:false, error:string } + HTTP code đúng):
 *   {action:'create'} → {ok,classCode,teacherKey,expiresAt,storage}
 *   {action:'join',classCode,displayName} → {ok,studentId,expiresAt,storage}
 *   {action:'status',classCode,studentId,status:{workflowId,workflowTitle,
 *     stepIndex,totalSteps,score,attempts,state,stuckReason?}} → {ok}
 *   {action:'board',classCode,teacherKey} → {ok,expiresAt,storage,students}
 *   {action:'close',classCode,teacherKey} → {ok}
 * Mã không tồn tại 404, hết hạn 410, sai teacherKey/studentId 403,
 * lớp đầy 409, payload bẩn 400, payload quá lớn 413, quá tần suất 429,
 * KV đã cấu hình nhưng lỗi 502.
 *
 * Quyền riêng tư: CHỈ nhận các field trong hợp đồng — field lạ (email,
 * CCCD, SĐT, camera, landmark, …) bị TỪ CHỐI 400 'unexpected-field',
 * không âm thầm bỏ qua. Không log tên HS/teacherKey/studentId.
 * workflowTitle cắt 120 ký tự, stuckReason cắt 200 ký tự (không từ chối
 * vì dài); tên hiển thị 1–40 ký tự sau trim, từ chối ký tự điều khiển.
 *
 * Giới hạn tần suất (chống đoán mã): theo IP+action, cửa sổ 60 s, đếm
 * trong bộ nhớ function instance. Hai trần: tổng request (rộng, vì cả lớp
 * chung 1 IP trường: join 180, status 1200, board 240, create/close 30
 * mỗi phút) và request THẤT BẠI kiểu đoán mã (403/404/410: tối đa 30/phút
 * cho mỗi action). Giới hạn của cơ chế này: bộ nhớ theo instance nên
 * Vercel scale nhiều instance thì trần thực tế nhân theo số instance, và
 * IP lấy từ x-forwarded-for (Vercel đặt; tự host sau proxy lạ có thể bị
 * giả mạo) — đây là phanh giảm tốc, không phải tường lửa. Mã 31^6 ≈ 887
 * triệu khả năng + teacherKey/studentId 192-bit mới là lớp chính.
 *
 * Handler export default (Vercel) + named `handler` để test import,
 * cùng mẫu api/lti/session.ts.
 */

import {
  CLASS_CODE_ALPHABET,
  CLASS_CODE_LENGTH,
  ClassroomStorageError,
  closeClassroom,
  createClassroom,
  getClassroomBoard,
  joinClassroom,
  resetClassroomMemoryForTests,
  updateStudentStatus,
  type ClassroomStoreErrorCode,
  type StudentState,
  type StudentStatusInput,
} from './classroomStore';

export interface ClassroomRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  url?: string;
  /** Body đã parse sẵn (Vercel) hoặc chuỗi JSON thô (test). */
  body?: unknown;
  rawBody?: string;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
}

export interface ClassroomResponse {
  setHeader(name: string, value: string | string[]): void;
  writeHead(statusCode: number, headers?: Record<string, string | string[]>): void;
  end(body?: string): void;
}

const MAX_PAYLOAD_BYTES = 8192;
const DISPLAY_NAME_MAX = 40;
const WORKFLOW_ID_MAX = 64;
const WORKFLOW_TITLE_MAX = 120;
const STUCK_REASON_MAX = 200;
const TOKEN_MIN = 16;
const TOKEN_MAX = 128;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const CLASS_CODE_RE = new RegExp(
  `^[${CLASS_CODE_ALPHABET}]{${CLASS_CODE_LENGTH}}$`,
);
const STUDENT_STATES: StudentState[] = ['working', 'stuck', 'done'];

type Action = 'create' | 'join' | 'status' | 'board' | 'close';

const ALLOWED_FIELDS: Record<Action, string[]> = {
  create: ['action'],
  join: ['action', 'classCode', 'displayName'],
  status: ['action', 'classCode', 'studentId', 'status'],
  board: ['action', 'classCode', 'teacherKey'],
  close: ['action', 'classCode', 'teacherKey'],
};
const ALLOWED_STATUS_FIELDS = [
  'workflowId',
  'workflowTitle',
  'stepIndex',
  'totalSteps',
  'score',
  'attempts',
  'state',
  'stuckReason',
];

// ---------------------------------------------------------------------------
// Rate limit (bộ nhớ function — xem giới hạn ở đầu file)
// ---------------------------------------------------------------------------

const RATE_WINDOW_MS = 60_000;
const RATE_TOTAL_LIMIT: Record<Action, number> = {
  create: 30,
  join: 180,
  status: 1200,
  board: 240,
  close: 30,
};
const RATE_FAILURE_LIMIT = 30;

interface RateBucket {
  windowStart: number;
  total: number;
  failures: number;
}

const rateBuckets = new Map<string, RateBucket>();

/** Chỉ dùng cho verify/test: xóa đếm rate limit + buổi học memory. */
export function resetClassroomForTests(): void {
  rateBuckets.clear();
  resetClassroomMemoryForTests();
}

function clientIp(req: ClassroomRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
    ?.split(',')[0]
    ?.trim();
  if (first) return first;
  const realIp = req.headers['x-real-ip'];
  const real = Array.isArray(realIp) ? realIp[0] : realIp;
  return real?.trim() || 'unknown';
}

function rateBucket(ip: string, action: Action): RateBucket {
  const key = `${ip}|${action}`;
  const now = Date.now();
  let bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.windowStart >= RATE_WINDOW_MS) {
    bucket = { windowStart: now, total: 0, failures: 0 };
    rateBuckets.set(key, bucket);
    // Dọn bucket cũ để Map không phình theo IP lạ.
    if (rateBuckets.size > 5000) {
      for (const [k, b] of rateBuckets) {
        if (now - b.windowStart >= RATE_WINDOW_MS) rateBuckets.delete(k);
      }
    }
  }
  return bucket;
}

// ---------------------------------------------------------------------------
// Đọc + validate body
// ---------------------------------------------------------------------------

function sendJson(res: ClassroomResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function sendError(
  res: ClassroomResponse,
  status: number,
  error: string,
): void {
  sendJson(res, status, { ok: false, error });
}

async function readBodyText(
  req: ClassroomRequest,
): Promise<{ text: string } | { tooLarge: true }> {
  if (typeof req.body === 'string') {
    return req.body.length > MAX_PAYLOAD_BYTES
      ? { tooLarge: true }
      : { text: req.body };
  }
  if (req.body && typeof req.body === 'object') {
    const text = JSON.stringify(req.body);
    return text.length > MAX_PAYLOAD_BYTES ? { tooLarge: true } : { text };
  }
  if (typeof req.rawBody === 'string') {
    return req.rawBody.length > MAX_PAYLOAD_BYTES
      ? { tooLarge: true }
      : { text: req.rawBody };
  }
  if (typeof req.on === 'function') {
    return new Promise((resolve) => {
      let size = 0;
      const chunks: string[] = [];
      let settled = false;
      const done = (value: { text: string } | { tooLarge: true }) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };
      req.on?.('data', (chunk: unknown) => {
        const text =
          typeof chunk === 'string'
            ? chunk
            : new TextDecoder().decode(chunk as Uint8Array);
        size += text.length;
        if (size > MAX_PAYLOAD_BYTES) {
          done({ tooLarge: true });
          return;
        }
        chunks.push(text);
      });
      req.on?.('end', () => done({ text: chunks.join('') }));
      req.on?.('error', () => done({ text: '' }));
    });
  }
  return { text: '' };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasUnexpectedField(
  obj: Record<string, unknown>,
  allowed: string[],
): boolean {
  return Object.keys(obj).some((key) => !allowed.includes(key));
}

/** Chuẩn hóa mã lớp (trim + viết hoa); null nếu sai định dạng. */
function parseClassCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return CLASS_CODE_RE.test(code) ? code : null;
}

function parseDisplayName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (CONTROL_CHARS.test(value)) return null;
  const name = value.trim();
  if (name.length < 1 || name.length > DISPLAY_NAME_MAX) return null;
  return name;
}

function parseToken(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (value.length < TOKEN_MIN || value.length > TOKEN_MAX) return null;
  if (CONTROL_CHARS.test(value)) return null;
  return value;
}

function parseIntInRange(
  value: unknown,
  min: number,
  max: number,
): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value >= min && value <= max ? value : null;
}

function parseStatus(value: unknown): StudentStatusInput | null {
  if (!isPlainObject(value)) return null;
  if (hasUnexpectedField(value, ALLOWED_STATUS_FIELDS)) return null;

  const workflowId =
    typeof value.workflowId === 'string' ? value.workflowId.trim() : '';
  if (
    workflowId.length < 1 ||
    workflowId.length > WORKFLOW_ID_MAX ||
    CONTROL_CHARS.test(workflowId)
  ) {
    return null;
  }
  const workflowTitleRaw =
    typeof value.workflowTitle === 'string' ? value.workflowTitle.trim() : '';
  if (workflowTitleRaw.length < 1 || CONTROL_CHARS.test(workflowTitleRaw)) {
    return null;
  }
  const stepIndex = parseIntInRange(value.stepIndex, 0, 100);
  const totalSteps = parseIntInRange(value.totalSteps, 0, 100);
  if (stepIndex === null || totalSteps === null) return null;
  if (stepIndex > totalSteps) return null;

  let score: number | null;
  if (value.score === null) {
    score = null;
  } else if (
    typeof value.score === 'number' &&
    Number.isFinite(value.score) &&
    value.score >= 0 &&
    value.score <= 100
  ) {
    score = value.score;
  } else {
    return null;
  }

  const attempts = parseIntInRange(value.attempts, 0, 1000);
  if (attempts === null) return null;

  if (!STUDENT_STATES.includes(value.state as StudentState)) return null;
  const state = value.state as StudentState;

  let stuckReason: string | null = null;
  if (value.stuckReason !== undefined && value.stuckReason !== null) {
    if (typeof value.stuckReason !== 'string') return null;
    if (CONTROL_CHARS.test(value.stuckReason)) return null;
    const trimmed = value.stuckReason.trim().slice(0, STUCK_REASON_MAX);
    stuckReason = trimmed.length > 0 ? trimmed : null;
  }
  // Lý do kẹt chỉ có nghĩa khi đang kẹt; trạng thái khác xóa để bảng
  // không hiện lý do cũ.
  if (state !== 'stuck') stuckReason = null;

  return {
    workflowId,
    workflowTitle: workflowTitleRaw.slice(0, WORKFLOW_TITLE_MAX),
    stepIndex,
    totalSteps,
    score,
    attempts,
    state,
    stuckReason,
  };
}

const STORE_ERROR_HTTP: Record<
  ClassroomStoreErrorCode,
  { status: number; error: string }
> = {
  'not-found': { status: 404, error: 'class-not-found' },
  expired: { status: 410, error: 'class-expired' },
  forbidden: { status: 403, error: 'forbidden' },
  full: { status: 409, error: 'class-full' },
};

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function handler(
  req: ClassroomRequest,
  res: ClassroomResponse,
): Promise<void> {
  if ((req.method ?? 'GET').toUpperCase() !== 'POST') {
    sendError(res, 405, 'method-not-allowed');
    return;
  }

  const bodyResult = await readBodyText(req);
  if ('tooLarge' in bodyResult) {
    sendError(res, 413, 'payload-too-large');
    return;
  }
  let parsed: unknown;
  try {
    parsed = bodyResult.text ? JSON.parse(bodyResult.text) : null;
  } catch {
    sendError(res, 400, 'invalid-json');
    return;
  }
  if (!isPlainObject(parsed)) {
    sendError(res, 400, 'invalid-payload');
    return;
  }
  const action = parsed.action as Action;
  if (!Object.prototype.hasOwnProperty.call(ALLOWED_FIELDS, action)) {
    sendError(res, 400, 'invalid-action');
    return;
  }
  if (hasUnexpectedField(parsed, ALLOWED_FIELDS[action])) {
    sendError(res, 400, 'unexpected-field');
    return;
  }

  const bucket = rateBucket(clientIp(req), action);
  bucket.total++;
  if (
    bucket.total > RATE_TOTAL_LIMIT[action] ||
    bucket.failures >= RATE_FAILURE_LIMIT
  ) {
    sendError(res, 429, 'rate-limited');
    return;
  }
  /** Ghi nhận thất bại kiểu đoán mã (403/404/410) rồi trả lỗi store. */
  const sendStoreError = (code: ClassroomStoreErrorCode): void => {
    if (code !== 'full') bucket.failures++;
    const mapped = STORE_ERROR_HTTP[code];
    sendError(res, mapped.status, mapped.error);
  };

  try {
    switch (action) {
      case 'create': {
        const created = await createClassroom();
        if (!created.ok) {
          sendStoreError(created.code);
          return;
        }
        sendJson(res, 200, {
          ok: true,
          classCode: created.classCode,
          teacherKey: created.teacherKey,
          expiresAt: created.expiresAt,
          storage: created.storage,
        });
        return;
      }
      case 'join': {
        const classCode = parseClassCode(parsed.classCode);
        if (!classCode) {
          sendError(res, 400, 'invalid-class-code');
          return;
        }
        const displayName = parseDisplayName(parsed.displayName);
        if (!displayName) {
          sendError(res, 400, 'invalid-display-name');
          return;
        }
        const joined = await joinClassroom(classCode, displayName);
        if (!joined.ok) {
          sendStoreError(joined.code);
          return;
        }
        sendJson(res, 200, {
          ok: true,
          studentId: joined.studentId,
          expiresAt: joined.expiresAt,
          storage: joined.storage,
        });
        return;
      }
      case 'status': {
        const classCode = parseClassCode(parsed.classCode);
        if (!classCode) {
          sendError(res, 400, 'invalid-class-code');
          return;
        }
        const studentId = parseToken(parsed.studentId);
        if (!studentId) {
          sendError(res, 400, 'invalid-student-id');
          return;
        }
        const status = parseStatus(parsed.status);
        if (!status) {
          sendError(res, 400, 'invalid-status');
          return;
        }
        const updated = await updateStudentStatus(classCode, studentId, status);
        if (!updated.ok) {
          sendStoreError(updated.code);
          return;
        }
        sendJson(res, 200, { ok: true });
        return;
      }
      case 'board': {
        const classCode = parseClassCode(parsed.classCode);
        if (!classCode) {
          sendError(res, 400, 'invalid-class-code');
          return;
        }
        const teacherKey = parseToken(parsed.teacherKey);
        if (!teacherKey) {
          sendError(res, 400, 'invalid-teacher-key');
          return;
        }
        const board = await getClassroomBoard(classCode, teacherKey);
        if (!board.ok) {
          sendStoreError(board.code);
          return;
        }
        sendJson(res, 200, {
          ok: true,
          expiresAt: board.expiresAt,
          storage: board.storage,
          students: board.students,
        });
        return;
      }
      case 'close': {
        const classCode = parseClassCode(parsed.classCode);
        if (!classCode) {
          sendError(res, 400, 'invalid-class-code');
          return;
        }
        const teacherKey = parseToken(parsed.teacherKey);
        if (!teacherKey) {
          sendError(res, 400, 'invalid-teacher-key');
          return;
        }
        const closed = await closeClassroom(classCode, teacherKey);
        if (!closed.ok) {
          sendStoreError(closed.code);
          return;
        }
        sendJson(res, 200, { ok: true });
        return;
      }
    }
  } catch (err) {
    if (err instanceof ClassroomStorageError) {
      // KV đã cấu hình nhưng lỗi: 502 rõ ràng, không rơi âm thầm về memory.
      sendError(res, 502, 'storage-unavailable');
      return;
    }
    sendError(res, 500, 'internal-error');
  }
}

export default handler;
