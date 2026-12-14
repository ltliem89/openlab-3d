/**
 * Bảng tiến độ lớp trực tiếp — LÀN B: client phía học sinh.
 *
 * Hợp đồng API (làn A làm máy chủ song song): POST /api/classroom JSON.
 *   create {action:'create'}                                  → {ok,classCode,teacherKey,expiresAt,storage}
 *   join   {action:'join',classCode,displayName}              → {ok,studentId,expiresAt,storage}
 *   status {action:'status',classCode,studentId,status:{…}}   → {ok}
 *   board  {action:'board',classCode,teacherKey}              → {ok,expiresAt,storage,students:[…]}
 *   close  {action:'close',classCode,teacherKey}              → {ok}
 *   Lỗi: {ok:false,error} (kèm mã HTTP tương ứng).
 * File này chỉ triển khai phía HỌC SINH (join/status/leave); type của cả
 * hợp đồng để ở đây dùng chung cho làn giáo viên/tích hợp.
 *
 * Nguyên tắc:
 *  - Phiên học sinh lưu sessionStorage (đóng tab là mất), KHÔNG localStorage.
 *  - Chưa vào lớp thì không gửi gì cả. Vào lớp xong tự subscribe
 *    progressBus: trạng thái đổi → gửi sau debounce ~1,2 s (dedupe payload
 *    giống hệt lần gửi thành công gần nhất); heartbeat 25 s gửi lại trạng
 *    thái mới nhất để máy chủ biết còn sống (kể cả khi không đổi).
 *  - Mất mạng/lỗi máy chủ: giữ trạng thái mới nhất, thử lại nhịp sau với
 *    backoff nhẹ (25 s → 50 s → tối đa 60 s), KHÔNG throw ra UI, không
 *    chặn bài làm. Trạng thái kết nối quan sát được qua subscribeClassroom.
 *  - Hết hạn buổi (expiresAt qua, hoặc máy chủ trả 404/410 cho status):
 *    dừng gửi hẳn, báo 'expired', xóa phiên khỏi sessionStorage.
 *  - Chỉ gửi đúng tiến độ progressBus nhận được; chưa mở bài
 *    (EMPTY_PROGRESS) thì không gửi status (API làn A từ chối id/tiêu đề
 *    rỗng) — bảng hiện 'joined'/null, không bịa tiến độ.
 */
import {
  getProgress,
  subscribeProgress,
  type ClassroomProgress,
  type ProgressState,
} from './progressBus';

export type { ClassroomProgress, ProgressState };

/** Trạng thái gửi lên máy chủ = tiến độ từ progressBus. */
export type ClassroomStatus = ClassroomProgress;

/**
 * Một học sinh trên bảng của giáo viên (action 'board') — KHỚP wire làn A
 * (api/classroomStore.ts BoardStudent, chuẩn tích hợp 14/12/2026): trường
 * phẳng, các trường tiến độ null khi HS chưa gửi trạng thái nào (chưa mở
 * bài), joinedAt/updatedAt là chuỗi ISO. Không có studentId trên bảng.
 */
export interface BoardStudent {
  displayName: string;
  workflowId: string | null;
  workflowTitle: string | null;
  /** Bước hiện tại 1-based; null khi chưa gửi trạng thái. */
  stepIndex: number | null;
  totalSteps: number | null;
  score: number | null;
  attempts: number | null;
  state: ProgressState | null;
  stuckReason: string | null;
  joinedAt: string;
  updatedAt: string;
}

export interface CreateClassResult {
  ok: true;
  classCode: string;
  teacherKey: string;
  /** ISO string theo wire làn A. */
  expiresAt: string;
  storage: 'kv' | 'memory';
}

export interface JoinSuccess {
  ok: true;
  studentId: string;
  /** ms epoch đã chuẩn hóa từ expiresAt của máy chủ. */
  expiresAt: number;
  storage?: string;
}

export type ClassroomErrorCode =
  | 'invalid-code'
  | 'invalid-name'
  | 'not-found'
  | 'expired'
  | 'network'
  | 'server';

export interface ClassroomFailure {
  ok: false;
  code: ClassroomErrorCode;
  /** Chuỗi lỗi gốc từ máy chủ nếu có (để hiển thị/ghi log, không dịch). */
  error?: string;
  httpStatus?: number;
}

export type JoinResult = JoinSuccess | ClassroomFailure;

export interface BoardResult {
  ok: true;
  /** ISO string theo wire làn A. */
  expiresAt: string;
  storage: 'kv' | 'memory';
  students: BoardStudent[];
}

/** Phiên học sinh đang giữ (sessionStorage). */
export interface ClassroomSession {
  classCode: string;
  displayName: string;
  studentId: string;
  /** ms epoch. */
  expiresAt: number;
}

/**
 * Trạng thái kết nối cho chỉ báo nhỏ trên UI:
 *  idle      — chưa vào lớp (hoặc đã rời lớp)
 *  connecting— đang gọi join
 *  connected — lần gửi gần nhất thành công
 *  offline   — lần gửi gần nhất lỗi mạng/máy chủ, đang chờ thử lại
 *  expired   — buổi đã hết hạn/đã đóng, đã dừng gửi
 */
export type ClassroomConnection =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'offline'
  | 'expired';

export interface ClassroomSnapshot {
  connection: ClassroomConnection;
  /** Phiên hiện tại; còn giữ khi 'expired' để UI báo đúng lớp đã hết hạn. */
  session: ClassroomSession | null;
  /** Lần gửi status thành công gần nhất (ms epoch), null nếu chưa có. */
  lastSentAt: number | null;
  /** Lỗi gần nhất (mã), null nếu không có. */
  lastError: ClassroomErrorCode | null;
}

export const CLASSROOM_API_PATH = '/api/classroom';
export const CLASSROOM_SESSION_STORAGE_KEY = 'ol3d_classroom_session_v1';
export const CLASSROOM_HEARTBEAT_MS = 25_000;
export const CLASSROOM_DEBOUNCE_MS = 1_200;
const MAX_BACKOFF_MS = 60_000;
const FETCH_TIMEOUT_MS = 8_000;
const MAX_TITLE_CHARS = 120;
const MAX_STUCK_REASON_CHARS = 200;

export const CLASS_CODE_LENGTH = 6;
export const DISPLAY_NAME_MAX_LENGTH = 40;

/** Chuẩn hóa mã lớp người dùng nhập: bỏ khoảng trắng, viết hoa. */
export function normalizeClassCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

/** Mã lớp hợp lệ phía client: đúng 6 ký tự chữ/số. */
export function isValidClassCode(raw: string): boolean {
  return /^[A-Z0-9]{6}$/.test(normalizeClassCode(raw));
}

/** Tên hiển thị hợp lệ: 1–40 ký tự sau khi cắt khoảng trắng thừa. */
export function isValidDisplayName(raw: string): boolean {
  const name = raw.trim();
  return name.length >= 1 && name.length <= DISPLAY_NAME_MAX_LENGTH;
}

// ---------------------------------------------------------------------------
// Trạng thái nội bộ (singleton phía học sinh)
// ---------------------------------------------------------------------------

let snapshot: ClassroomSnapshot = {
  connection: 'idle',
  session: null,
  lastSentAt: null,
  lastError: null,
};
const listeners = new Set<(snap: ClassroomSnapshot) => void>();

let unsubscribeProgress: (() => void) | null = null;
let heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
let sendInFlight = false;
let sendQueuedAfterFlight = false;
/** Payload mới nhất chờ gửi (khi offline giữ nguyên, thử lại nhịp sau). */
let pendingStatus: ClassroomStatus | null = null;
/** JSON của payload gửi thành công gần nhất — để dedupe lần gửi do đổi trạng thái. */
let lastSentPayloadJson: string | null = null;
let consecutiveFailures = 0;
let nextAttemptAt = 0;
let onlineListenerAttached = false;

type FetchImpl = typeof fetch;
let fetchImpl: FetchImpl | null = null;

/** Chỉ cho script kiểm định: thay fetch thật bằng bản giả. Truyền null để khôi phục. */
export function setClassroomFetchForTest(impl: FetchImpl | null): void {
  fetchImpl = impl;
}

function doFetch(input: string, init: RequestInit): Promise<Response> {
  const impl = fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : null);
  if (!impl) return Promise.reject(new Error('fetch unavailable'));
  return impl(input, init);
}

function setSnapshot(patch: Partial<ClassroomSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of [...listeners]) {
    try {
      listener(snapshot);
    } catch {
      // Listener lỗi không được làm hỏng client.
    }
  }
}

/** Snapshot hiện tại — dùng thẳng làm getSnapshot cho useSyncExternalStore. */
export function getClassroomSnapshot(): ClassroomSnapshot {
  return snapshot;
}

/** Đăng ký nghe đổi trạng thái kết nối/phiên; trả hàm hủy đăng ký. */
export function subscribeClassroom(
  listener: (snap: ClassroomSnapshot) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ---------------------------------------------------------------------------
// sessionStorage (không bao giờ localStorage)
// ---------------------------------------------------------------------------

function readStoredSession(): ClassroomSession | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem(CLASSROOM_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ClassroomSession>;
    if (
      typeof parsed.classCode === 'string' &&
      typeof parsed.displayName === 'string' &&
      typeof parsed.studentId === 'string' &&
      typeof parsed.expiresAt === 'number' &&
      Number.isFinite(parsed.expiresAt)
    ) {
      return {
        classCode: parsed.classCode,
        displayName: parsed.displayName,
        studentId: parsed.studentId,
        expiresAt: parsed.expiresAt,
      };
    }
  } catch {
    // sessionStorage hỏng/bị chặn: coi như chưa có phiên.
  }
  return null;
}

function writeStoredSession(session: ClassroomSession | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (session) {
      window.sessionStorage.setItem(
        CLASSROOM_SESSION_STORAGE_KEY,
        JSON.stringify(session),
      );
    } else {
      window.sessionStorage.removeItem(CLASSROOM_SESSION_STORAGE_KEY);
    }
  } catch {
    // Không ghi được thì phiên chỉ sống trong bộ nhớ của tab này.
  }
}

// ---------------------------------------------------------------------------
// Gọi API
// ---------------------------------------------------------------------------

interface ApiResponse {
  httpStatus: number;
  body: Record<string, unknown> | null;
}

async function postClassroom(payload: Record<string, unknown>): Promise<ApiResponse> {
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller
    ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    : null;
  try {
    const res = await doFetch(CLASSROOM_API_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload),
      ...(controller ? { signal: controller.signal } : {}),
    });
    let body: Record<string, unknown> | null = null;
    try {
      const parsed: unknown = await res.json();
      if (parsed !== null && typeof parsed === 'object') {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      body = null;
    }
    return { httpStatus: res.status, body };
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function parseExpiresAt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Máy chủ có thể trả giây epoch; < 1e12 thì coi là giây.
    return value < 1e12 ? Math.round(value * 1000) : Math.round(value);
  }
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

function serverError(body: Record<string, unknown> | null): string | undefined {
  return body && typeof body.error === 'string' ? body.error : undefined;
}

// ---------------------------------------------------------------------------
// Vòng gửi trạng thái: debounce + heartbeat + backoff + hết hạn
// ---------------------------------------------------------------------------

function sanitizeStatus(status: ClassroomStatus): ClassroomStatus {
  const clean: ClassroomStatus = {
    workflowId: status.workflowId.slice(0, MAX_TITLE_CHARS),
    workflowTitle: status.workflowTitle.slice(0, MAX_TITLE_CHARS),
    stepIndex: Math.max(0, Math.trunc(status.stepIndex) || 0),
    totalSteps: Math.max(0, Math.trunc(status.totalSteps) || 0),
    score:
      typeof status.score === 'number' && Number.isFinite(status.score)
        ? Math.min(100, Math.max(0, status.score))
        : null,
    attempts: Math.max(0, Math.trunc(status.attempts) || 0),
    state: status.state,
  };
  if (status.state === 'stuck' && status.stuckReason) {
    clean.stuckReason = status.stuckReason.slice(0, MAX_STUCK_REASON_CHARS);
  }
  return clean;
}

/**
 * Trạng thái gửi được lên API làn A hay chưa: parseStatus yêu cầu
 * workflowId/workflowTitle không rỗng, totalSteps >= 1 và
 * 1 <= stepIndex <= totalSteps (1-based). Chưa mở bài (EMPTY_PROGRESS)
 * thì KHÔNG gửi — bảng giáo viên hiện HS ở trạng thái 'joined' (null)
 * đúng thiết kế làn A, thay vì bị 400 invalid-status mỗi nhịp.
 */
function isSendableStatus(status: ClassroomStatus): boolean {
  return (
    status.workflowId.trim() !== '' &&
    status.workflowTitle.trim() !== '' &&
    status.totalSteps >= 1 &&
    status.stepIndex >= 1 &&
    status.stepIndex <= status.totalSteps
  );
}

function clearTimers(): void {
  if (heartbeatTimer) clearTimeout(heartbeatTimer);
  if (debounceTimer) clearTimeout(debounceTimer);
  if (expiryTimer) clearTimeout(expiryTimer);
  heartbeatTimer = null;
  debounceTimer = null;
  expiryTimer = null;
}

function stopSync(): void {
  clearTimers();
  if (unsubscribeProgress) unsubscribeProgress();
  unsubscribeProgress = null;
  if (onlineListenerAttached && typeof window !== 'undefined') {
    window.removeEventListener('online', handleOnline);
    onlineListenerAttached = false;
  }
  pendingStatus = null;
  sendQueuedAfterFlight = false;
}

/** Buổi hết hạn/đã đóng: dừng gửi hẳn, xóa phiên lưu, báo 'expired'. */
function markExpired(): void {
  const session = snapshot.session;
  stopSync();
  writeStoredSession(null);
  setSnapshot({ connection: 'expired', session, lastError: 'expired' });
}

function handleOnline(): void {
  // Mạng vừa có lại: thử gửi ngay trạng thái mới nhất, bỏ qua backoff.
  nextAttemptAt = 0;
  if (pendingStatus) void attemptSend();
}

function scheduleHeartbeat(delayMs: number): void {
  if (heartbeatTimer) clearTimeout(heartbeatTimer);
  heartbeatTimer = setTimeout(() => {
    heartbeatTimer = null;
    if (!snapshot.session || snapshot.connection === 'expired') return;
    // Heartbeat gửi lại trạng thái mới nhất kể cả khi không đổi, để máy
    // chủ cập nhật updatedAt; chưa mở bài thì không gửi gì (xem
    // isSendableStatus) nhưng vẫn giữ nhịp để kiểm tra hết hạn.
    const latest = sanitizeStatus({ ...getProgress() });
    if (!isSendableStatus(latest)) {
      if (Date.now() >= snapshot.session.expiresAt) markExpired();
      else scheduleHeartbeat(CLASSROOM_HEARTBEAT_MS);
      return;
    }
    pendingStatus = latest;
    void attemptSend();
  }, delayMs);
}

async function attemptSend(): Promise<void> {
  const session = snapshot.session;
  if (!session || snapshot.connection === 'expired' || !pendingStatus) return;
  if (Date.now() >= session.expiresAt) {
    markExpired();
    return;
  }
  if (sendInFlight) {
    sendQueuedAfterFlight = true;
    return;
  }
  const waitMs = nextAttemptAt - Date.now();
  if (waitMs > 0) {
    scheduleHeartbeat(waitMs);
    return;
  }

  const statusToSend = pendingStatus;
  sendInFlight = true;
  try {
    const { httpStatus, body } = await postClassroom({
      action: 'status',
      classCode: session.classCode,
      studentId: session.studentId,
      status: statusToSend,
    });
    // Phiên có thể đã bị rời/hết hạn trong lúc chờ mạng.
    if (snapshot.session?.studentId !== session.studentId) return;

    if (httpStatus === 404 || httpStatus === 410) {
      markExpired();
      return;
    }
    if (body?.ok === true) {
      if (pendingStatus === statusToSend) pendingStatus = null;
      lastSentPayloadJson = JSON.stringify(statusToSend);
      consecutiveFailures = 0;
      nextAttemptAt = 0;
      setSnapshot({
        connection: 'connected',
        lastSentAt: Date.now(),
        lastError: null,
      });
      scheduleHeartbeat(CLASSROOM_HEARTBEAT_MS);
    } else {
      registerSendFailure('server');
    }
  } catch {
    if (snapshot.session?.studentId !== session.studentId) return;
    registerSendFailure('network');
  } finally {
    sendInFlight = false;
    if (sendQueuedAfterFlight) {
      sendQueuedAfterFlight = false;
      if (pendingStatus) void attemptSend();
    }
  }
}

function registerSendFailure(code: ClassroomErrorCode): void {
  consecutiveFailures += 1;
  const backoff = Math.min(
    CLASSROOM_HEARTBEAT_MS * 2 ** (consecutiveFailures - 1),
    MAX_BACKOFF_MS,
  );
  nextAttemptAt = Date.now() + backoff;
  // pendingStatus giữ nguyên trạng thái mới nhất để thử lại nhịp sau.
  setSnapshot({ connection: 'offline', lastError: code });
  scheduleHeartbeat(backoff);
}

/**
 * Đưa một trạng thái vào hàng gửi (debounce ~1,2 s, dedupe payload giống
 * hệt lần gửi thành công gần nhất). Chưa vào lớp / đã hết hạn thì bỏ qua
 * lặng lẽ. Không bao giờ throw, không chặn bài làm.
 * Bình thường không cần gọi tay: joinClass tự subscribe progressBus.
 */
export function sendStatus(status: ClassroomStatus): void {
  try {
    if (!snapshot.session || snapshot.connection === 'expired') return;
    const clean = sanitizeStatus(status);
    if (!isSendableStatus(clean)) {
      // Đổi bài/reset: bỏ payload chờ cũ, không gửi trạng thái rỗng;
      // trạng thái bài mới sẽ gửi khi publish đủ trường.
      pendingStatus = null;
      return;
    }
    if (
      !pendingStatus &&
      lastSentPayloadJson === JSON.stringify(clean) &&
      snapshot.connection === 'connected'
    ) {
      return; // giống hệt cái máy chủ đã có, heartbeat sẽ giữ nhịp sống
    }
    pendingStatus = clean;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void attemptSend();
    }, CLASSROOM_DEBOUNCE_MS);
  } catch {
    // Gửi tiến độ là việc phụ; lỗi ở đây không được chạm vào bài làm.
  }
}

function startSync(session: ClassroomSession): void {
  stopSync();
  consecutiveFailures = 0;
  nextAttemptAt = 0;
  lastSentPayloadJson = null;

  unsubscribeProgress = subscribeProgress((progress) => {
    sendStatus({ ...progress });
  });
  if (typeof window !== 'undefined' && !onlineListenerAttached) {
    window.addEventListener('online', handleOnline);
    onlineListenerAttached = true;
  }
  const msUntilExpiry = session.expiresAt - Date.now();
  if (msUntilExpiry > 0) {
    // setTimeout tràn số với khoảng > ~24,8 ngày; buổi học ngắn hơn nhiều,
    // vẫn kẹp trần cho chắc — heartbeat cũng kiểm tra hết hạn mỗi nhịp.
    expiryTimer = setTimeout(markExpired, Math.min(msUntilExpiry, 2_147_483_647));
  }
  // Gửi ngay trạng thái hiện tại nếu đã mở bài; chưa mở bài thì bảng
  // giáo viên vẫn thấy HS 'joined' từ lúc join, heartbeat giữ nhịp.
  const initial = sanitizeStatus({ ...getProgress() });
  if (isSendableStatus(initial)) {
    pendingStatus = initial;
    void attemptSend();
  } else {
    scheduleHeartbeat(CLASSROOM_HEARTBEAT_MS);
  }
}

// ---------------------------------------------------------------------------
// API công khai phía học sinh
// ---------------------------------------------------------------------------

/**
 * Vào lớp bằng mã 6 ký tự + tên hiển thị. Không throw: lỗi trả về
 * {ok:false, code, error?} để UI hiện thông báo. Thành công thì lưu phiên
 * vào sessionStorage và bắt đầu đồng bộ tiến độ từ progressBus.
 */
export async function joinClass(
  classCodeRaw: string,
  displayNameRaw: string,
): Promise<JoinResult> {
  const classCode = normalizeClassCode(classCodeRaw);
  const displayName = displayNameRaw.trim();
  if (!isValidClassCode(classCode)) return { ok: false, code: 'invalid-code' };
  if (!isValidDisplayName(displayName)) return { ok: false, code: 'invalid-name' };

  setSnapshot({ connection: 'connecting', lastError: null });
  let httpStatus: number;
  let body: Record<string, unknown> | null;
  try {
    ({ httpStatus, body } = await postClassroom({
      action: 'join',
      classCode,
      displayName,
    }));
  } catch {
    setSnapshot({
      connection: snapshot.session ? 'offline' : 'idle',
      lastError: 'network',
    });
    return { ok: false, code: 'network' };
  }

  if (body?.ok !== true || typeof body.studentId !== 'string') {
    const code: ClassroomErrorCode =
      httpStatus === 410 ? 'expired' : httpStatus === 404 ? 'not-found' : 'server';
    setSnapshot({
      connection: snapshot.session ? snapshot.connection : 'idle',
      lastError: code,
    });
    return { ok: false, code, error: serverError(body), httpStatus };
  }

  const expiresAt = parseExpiresAt(body.expiresAt);
  if (expiresAt === null || expiresAt <= Date.now()) {
    setSnapshot({ connection: 'idle', lastError: 'expired' });
    return { ok: false, code: 'expired', error: serverError(body), httpStatus };
  }

  const session: ClassroomSession = {
    classCode,
    displayName,
    studentId: body.studentId,
    expiresAt,
  };
  writeStoredSession(session);
  setSnapshot({ connection: 'connected', session, lastError: null });
  startSync(session);
  return {
    ok: true,
    studentId: session.studentId,
    expiresAt,
    ...(typeof body.storage === 'string' ? { storage: body.storage } : {}),
  };
}

/**
 * Khôi phục phiên từ sessionStorage sau khi tải lại trang (cùng tab).
 * Trả true nếu còn phiên chưa hết hạn và đã nối lại đồng bộ. Phiên đã hết
 * hạn thì báo 'expired' và xóa khỏi sessionStorage. Gọi một lần khi App
 * hoặc panel mount; gọi lại khi đang có phiên thì không làm gì thêm.
 */
export function restoreClassroomSession(): boolean {
  if (snapshot.session && snapshot.connection !== 'expired') return true;
  const stored = readStoredSession();
  if (!stored) return false;
  if (Date.now() >= stored.expiresAt) {
    writeStoredSession(null);
    setSnapshot({ connection: 'expired', session: stored, lastError: 'expired' });
    return false;
  }
  setSnapshot({ connection: 'connected', session: stored, lastError: null });
  startSync(stored);
  return true;
}

/**
 * Rời lớp: dừng heartbeat/debounce, hủy subscribe progressBus, xóa phiên
 * khỏi sessionStorage. Hợp đồng API không có action 'leave' nên không gọi
 * máy chủ — dòng của học sinh trên bảng giáo viên sẽ cũ dần và tự mất khi
 * buổi hết hạn/đóng lớp.
 */
export function leaveClass(): void {
  stopSync();
  writeStoredSession(null);
  consecutiveFailures = 0;
  nextAttemptAt = 0;
  lastSentPayloadJson = null;
  setSnapshot({ connection: 'idle', session: null, lastSentAt: null, lastError: null });
}
