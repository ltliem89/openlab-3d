/**
 * OPENLAB 3D — Vòng 6 (B): xAPI emitter + outbox (chỉ emitter + outbox).
 *
 * KHÔNG làm LTI / cmi5 / QTI ở vòng này. Chỉ phát statement xAPI từ
 * LabEventLog vào outbox local; gửi tới LRS chỉ khi giáo viên đã nhập đủ
 * cấu hình LRS trong panel.
 *
 * - Lõi tạo statement tái dùng `ScormXapiPackageEngine.createXApiStatement`
 *   (chuẩn hóa actor `mailto:`, verb completed/attempted, score, duration
 *   ISO 8601), rồi ghi đè: verb theo bảng map, object ID theo bước,
 *   timestamp lấy từ `realTimestampUtc` của log (KHÔNG lấy `new Date()` lại).
 * - Bảng map verb:
 *     WORKFLOW_STEP_PASS  → completed   (score = bước đã pass / tổng bước,
 *                                        đếm từ log truyền vào, không bịa
 *                                        tổng bước)
 *     WORKFLOW_STEP_FAIL  → attempted   (success=false, reasonVi vào
 *                                        result.extensions
 *                                        http://openlab.edu.vn/extensions/fail-reason)
 *     GUIDE_HINT_SHOWN    → experienced
 *     SESSION_INIT        → initialized
 *     ENV_VAR_CHANGE      → interacted  (biến + giá trị mới vào extensions)
 *     SIM_CLOCK_*, COORD_INSPECT, ENV_VAR_RESET, … → không phát (null)
 * - Thiếu actor: KHÔNG tạo statement, chỉ xếp sự kiện thô vào hàng chờ
 *   `ol3d_xapi_pending_v1`; khi giáo viên lưu actor, panel chuyển hàng chờ
 *   thành statement vào outbox.
 * - Outbox local: localStorage `ol3d_xapi_outbox_v1`, tối đa 500 statement
 *   (FIFO — statement cũ nhất bị loại khi vượt). Token LRS KHÔNG lưu vào
 *   localStorage (chỉ lưu trong phiên), KHÔNG log ra console, KHÔNG commit.
 *
 * --- LTI Advantage (vòng sau): nhà trường cần cung cấp ---
 * Xem `LTI_PREREQUISITES` bên dưới (nhãn dịch qua lti.prereq.*); panel xAPI hiển thị danh sách này.
 * Stub `submitGradePassback` nhận score 0–100 + workflowId nhưng chưa gọi
 * đi đâu — chỉ trả về trạng thái `not-configured` cho tới khi có đủ 6 mục.
 *
 * --- cmi5 mode (Vòng 7, phần D): ---
 * Mặc định TẮT. Bật bằng `setCmi5Mode({ enabled: true, ... })` (kèm
 * registration UUID; sessionId tùy chọn từ tham số launch của LMS). Khi bật:
 * statement nào phát ra cũng mang `context.registration` (+ extension
 * sessionId nếu có), và verb ngoài danh sách cho phép của cmi5
 * (Initialized / Completed / Passed / Failed / Terminated) bị chặn — hàm
 * `labEventToXapiStatement` trả null. Lưu ý: verb `attempted` (bước FAIL),
 * `experienced` (gợi ý) và `interacted` (đổi biến môi trường) KHÔNG nằm trong
 * danh sách này nên bị chặn ở chế độ cmi5; thất bại được ghi ở mức AU bằng
 * verb Failed khi kết thúc (xem scormRteShim), không ghi theo từng bước.
 */

import {
  scormXapiPackageEngine,
  type XApiActor,
  type XApiStatement,
} from './ScormXapiPackageEngine';
import {
  LAB_EVENT_GUIDE_HINT_SHOWN,
  LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN,
  LAB_EVENT_WORKFLOW_STARTED,
  LAB_EVENT_WORKFLOW_STEP_FAIL,
  LAB_EVENT_WORKFLOW_STEP_PASS,
  LAB_EVENT_WORKFLOW_STOPPED,
  type LabEventLog,
} from '../three-runtime/LabEnvironmentEngine';
import type { ExperimentWorkflowDefinition } from '../experiments/ExperimentWorkflows';
// Vong 8 (B.2): ly do FAIL dich theo ngon ngu hien tai (translate qua
// reasonKey); reasonVi goc giu lai o extension phu de khong vo LRS cu.
import {
  LANGUAGE_STORAGE_KEY,
  translate,
  type Lang,
} from '../i18n/LanguageContext';

// ---------------------------------------------------------------------------
// Hằng số & kiểu dữ liệu
// ---------------------------------------------------------------------------

export const XAPI_ACTOR_STORAGE_KEY = 'ol3d_xapi_actor_v1';
export const XAPI_OUTBOX_STORAGE_KEY = 'ol3d_xapi_outbox_v1';
export const XAPI_PENDING_STORAGE_KEY = 'ol3d_xapi_pending_v1';
export const XAPI_LRS_URL_STORAGE_KEY = 'ol3d_xapi_lrs_url_v1';
export const XAPI_OUTBOX_MAX_STATEMENTS = 500;
export const XAPI_PENDING_MAX_EVENTS = 500;

export const XAPI_FAIL_REASON_EXTENSION =
  'http://openlab.edu.vn/extensions/fail-reason';
/** Vong 8 (B.2): extension phu giu reasonVi goc (tieng Viet) cua buoc FAIL. */
export const XAPI_FAIL_REASON_VI_EXTENSION =
  'http://openlab.edu.vn/extensions/fail-reason-vi';
export const XAPI_HINT_EXTENSION = 'http://openlab.edu.vn/extensions/hint';
/** Vòng 9 (2f): extension phụ giữ hintVi gốc (tiếng Việt) của gợi ý. */
export const XAPI_HINT_VI_EXTENSION =
  'http://openlab.edu.vn/extensions/hint-vi';
export const XAPI_VARIABLE_EXTENSION =
  'http://openlab.edu.vn/extensions/variable';
export const XAPI_VARIABLE_VALUE_EXTENSION =
  'http://openlab.edu.vn/extensions/variable-value';
export const XAPI_VARIABLE_UNIT_EXTENSION =
  'http://openlab.edu.vn/extensions/variable-unit';

// Vòng 70 (H6): khóa phản hồi dụng cụ đi kèm statement interacted.
export const XAPI_FEEDBACK_KEY_EXTENSION =
  'http://openlab.edu.vn/extensions/feedback-key';
const XAPI_ACTIVITY_BASE = 'http://openlab.edu.vn/activities';

export interface XApiStatementWithExtensions extends Omit<XApiStatement, 'result'> {
  result?: XApiStatement['result'] & {
    extensions?: Record<string, unknown>;
  };
  /** cmi5: registration UUID của phiên launch (+ extension sessionId nếu có). */
  context?: {
    registration?: string;
    extensions?: Record<string, unknown>;
  };
}

export interface XapiActorInput {
  name: string;
  /**
   * Email học sinh/giáo viên (lưu dạng mbox `mailto:` khi phát statement).
   * Tùy chọn từ Vòng 9 (5): khi LMS không cấp email thì dùng `account`
   * thay thế (homePage = platform issuer, name = sub) — KHÔNG bịa email.
   * Ít nhất một trong hai (mbox hợp lệ hoặc account đầy đủ) phải có.
   */
  mbox?: string;
  account?: {
    homePage: string;
    name: string;
  };
}

export type XapiOutboxStatus = 'queued' | 'sent' | 'failed';

export interface XapiOutboxEntry {
  id: string;
  statement: XApiStatementWithExtensions;
  status: XapiOutboxStatus;
  queuedAtUtc: string;
  sentAtUtc?: string;
  error?: string;
}

export type XapiEnqueueResult =
  | { enqueued: 'statement'; entryId: string }
  | { enqueued: 'pending'; reason: 'missing-actor' }
  | { enqueued: 'skipped'; reason: 'not-emitted-event-type' };

const XAPI_VERBS = {
  completed: {
    id: 'http://adlnet.gov/expapi/verbs/completed',
    display: { 'vi-VN': 'hoàn thành', 'en-US': 'completed' },
  },
  attempted: {
    id: 'http://adlnet.gov/expapi/verbs/attempted',
    display: { 'vi-VN': 'thực hiện', 'en-US': 'attempted' },
  },
  experienced: {
    id: 'http://adlnet.gov/expapi/verbs/experienced',
    display: { 'vi-VN': 'trải nghiệm', 'en-US': 'experienced' },
  },
  initialized: {
    id: 'http://adlnet.gov/expapi/verbs/initialized',
    display: { 'vi-VN': 'khởi tạo', 'en-US': 'initialized' },
  },
  interacted: {
    id: 'http://adlnet.gov/expapi/verbs/interacted',
    display: { 'vi-VN': 'tương tác', 'en-US': 'interacted' },
  },
} as const;

type XapiVerbKey = keyof typeof XAPI_VERBS;

// ---------------------------------------------------------------------------
// Chế độ cmi5 (Vòng 7, phần D) — mặc định TẮT
// ---------------------------------------------------------------------------

/**
 * Danh sách verb cho phép của cmi5 (rút gọn theo yêu cầu Vòng 7 — các verb
 * cmi5 khác như Launched / Abandoned / Waived / Satisfied chưa dùng ở đây).
 * Verb ngoài danh sách này bị chặn khi chế độ cmi5 đang bật.
 */
export const CMI5_ALLOWED_VERB_IDS: readonly string[] = [
  'http://adlnet.gov/expapi/verbs/initialized',
  'http://adlnet.gov/expapi/verbs/completed',
  'http://adlnet.gov/expapi/verbs/passed',
  'http://adlnet.gov/expapi/verbs/failed',
  'http://adlnet.gov/expapi/verbs/terminated',
];

/** Extension cmi5 chuẩn cho sessionId trong context của statement. */
export const CMI5_SESSION_ID_EXTENSION =
  'https://w3id.org/xapi/cmi5/context/extensions/sessionid';

export const CMI5_CONFIG_STORAGE_KEY = 'ol3d_cmi5_config_v1';

export interface Cmi5ModeConfig {
  enabled: boolean;
  /** UUID registration của phiên launch cmi5 (LMS cấp). */
  registration: string;
  /** sessionId từ tham số launch của LMS (tùy chọn). */
  sessionId?: string;
}

export const CMI5_MODE_DEFAULT: Cmi5ModeConfig = {
  enabled: false,
  registration: '',
};

/** Ghi đè trong bộ nhớ (để test Node không có localStorage vẫn đặt được). */
let cmi5ModeOverride: Cmi5ModeConfig | null = null;

function newRegistrationUuid(): string {
  try {
    const c =
      typeof globalThis !== 'undefined'
        ? (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
        : undefined;
    if (c?.randomUUID) return c.randomUUID();
  } catch {
    // Rơi xuống UUID tự sinh bên dưới.
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function loadCmi5Config(): Cmi5ModeConfig {
  if (!isBrowserStorageAvailable()) return { ...CMI5_MODE_DEFAULT };
  try {
    const raw = window.localStorage.getItem(CMI5_CONFIG_STORAGE_KEY);
    if (!raw) return { ...CMI5_MODE_DEFAULT };
    const parsed = JSON.parse(raw) as Partial<Cmi5ModeConfig>;
    if (typeof parsed.enabled !== 'boolean') return { ...CMI5_MODE_DEFAULT };
    return {
      enabled: parsed.enabled,
      registration: typeof parsed.registration === 'string' ? parsed.registration : '',
      sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : undefined,
    };
  } catch {
    return { ...CMI5_MODE_DEFAULT };
  }
}

/**
 * Bật/tắt chế độ cmi5. Bật mà chưa có registration thì tự sinh UUID mới
 * (LMS thật sẽ cấp registration qua launch — UUID tự sinh chỉ để test
 * hoặc chạy độc lập, KHÔNG thay thế registration của LMS).
 */
export function setCmi5Mode(config: Partial<Cmi5ModeConfig>): Cmi5ModeConfig {
  const current = getCmi5Mode();
  const next: Cmi5ModeConfig = {
    enabled: config.enabled ?? current.enabled,
    registration:
      config.registration ?? current.registration ?? '',
    sessionId: config.sessionId ?? current.sessionId,
  };
  if (next.enabled && !next.registration) {
    next.registration = newRegistrationUuid();
  }
  cmi5ModeOverride = next;
  if (isBrowserStorageAvailable()) {
    try {
      window.localStorage.setItem(CMI5_CONFIG_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Bỏ qua: không lưu được cấu hình thì chỉ giữ trong phiên.
    }
  }
  return { ...next };
}

export function getCmi5Mode(): Cmi5ModeConfig {
  return cmi5ModeOverride ? { ...cmi5ModeOverride } : loadCmi5Config();
}

export function isCmi5VerbAllowed(verbId: string): boolean {
  return CMI5_ALLOWED_VERB_IDS.includes(verbId);
}

// ---------------------------------------------------------------------------
// Actor (giáo viên nhập 1 lần, lưu localStorage)
// ---------------------------------------------------------------------------

function isBrowserStorageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

/** Actor hợp lệ khi có tên + (mbox chứa @ hoặc account đủ homePage/name). */
export function isValidActorInput(actor: XapiActorInput | null | undefined): actor is XapiActorInput {
  if (!actor || typeof actor.name !== 'string' || !actor.name.trim()) return false;
  const mbox = typeof actor.mbox === 'string' ? actor.mbox.trim() : '';
  if (mbox && mbox.includes('@')) return true;
  const account = actor.account;
  return !!account &&
    typeof account.homePage === 'string' && !!account.homePage.trim() &&
    typeof account.name === 'string' && !!account.name.trim();
}

export function loadActor(): XapiActorInput | null {
  if (!isBrowserStorageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(XAPI_ACTOR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as XapiActorInput;
    if (!isValidActorInput(parsed)) return null;
    const name = parsed.name.trim();
    const mbox = typeof parsed.mbox === 'string' ? parsed.mbox.trim() : '';
    const account = parsed.account;
    return {
      name,
      ...(mbox ? { mbox } : {}),
      ...(account ? { account: { homePage: account.homePage.trim(), name: account.name.trim() } } : {}),
    };
  } catch {
    return null;
  }
}

export function saveActor(actor: XapiActorInput): boolean {
  if (!isBrowserStorageAvailable()) return false;
  if (!isValidActorInput(actor)) return false;
  const name = actor.name.trim();
  const mbox = typeof actor.mbox === 'string' ? actor.mbox.trim() : '';
  const account = actor.account;
  try {
    window.localStorage.setItem(
      XAPI_ACTOR_STORAGE_KEY,
      JSON.stringify({
        name,
        ...(mbox ? { mbox } : {}),
        ...(account ? { account: { homePage: account.homePage.trim(), name: account.name.trim() } } : {}),
      }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Vòng 9 (5): prefill actor xAPI từ phiên LTI đã xác thực.
 * Chỉ prefill khi CHƯA có actor lưu sẵn (không ghi đè actor giáo viên đã
 * nhập tay). Tên hiển thị = tên LTI (rơi về sub khi tên trống); mbox chỉ
 * dùng khi LMS cấp email; không có email thì dùng account {homePage:
 * platformIssuer, name: sub}. Trả actor đã lưu, hoặc null khi không đủ
 * thông tin (tên/sub trống, thiếu cả email lẫn platformIssuer).
 */
export function prefillActorFromLti(session: {
  name?: string | null;
  sub?: string | null;
  email?: string | null;
  platformIssuer?: string | null;
}): XapiActorInput | null {
  if (loadActor()) return loadActor();
  const sub = typeof session.sub === 'string' ? session.sub.trim() : '';
  const name =
    (typeof session.name === 'string' && session.name.trim()) || sub;
  if (!name) return null;
  const email =
    typeof session.email === 'string' && session.email.includes('@')
      ? session.email.trim()
      : '';
  const platformIssuer =
    typeof session.platformIssuer === 'string' ? session.platformIssuer.trim() : '';
  const actor: XapiActorInput =
    email
      ? { name, mbox: email }
      : sub && platformIssuer
        ? { name, account: { homePage: platformIssuer, name: sub } }
        : { name, mbox: '' };
  if (!isValidActorInput(actor)) return null;
  return saveActor(actor) ? actor : null;
}

export function clearActor(): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.removeItem(XAPI_ACTOR_STORAGE_KEY);
  } catch {
    // Bỏ qua: xóa actor thất bại không được chặn luồng chính.
  }
}

// ---------------------------------------------------------------------------
// Điểm số workflow từ log (không bịa tổng bước)
// ---------------------------------------------------------------------------

/**
 * Tính điểm phần trăm = số bước đã pass / tổng bước.
 * Tổng bước = chỉ số bước lớn nhất từng xuất hiện trong các sự kiện
 * PASS/FAIL của workflow đó trong log truyền vào (kể cả sự kiện hiện tại).
 * Nếu log không có chỉ số bước: pass / (pass + fail).
 */
export function computeWorkflowScorePercent(
  workflowId: string,
  history: LabEventLog[],
): number {
  const relevant = history.filter((e) => {
    if (e.eventType !== LAB_EVENT_WORKFLOW_STEP_PASS && e.eventType !== LAB_EVENT_WORKFLOW_STEP_FAIL) {
      return false;
    }
    const wid = (e.payload as Record<string, unknown> | undefined)?.workflowId;
    return wid === workflowId;
  });
  if (relevant.length === 0) return 100;
  const passedSteps = new Set<number>();
  let maxStep = 0;
  let passCount = 0;
  for (const e of relevant) {
    const step = Number((e.payload as Record<string, unknown> | undefined)?.stepIndex);
    if (Number.isFinite(step) && step > 0) {
      maxStep = Math.max(maxStep, step);
      if (e.eventType === LAB_EVENT_WORKFLOW_STEP_PASS) passedSteps.add(step);
    } else if (e.eventType === LAB_EVENT_WORKFLOW_STEP_PASS) {
      passCount += 1;
    }
  }
  if (maxStep > 0) {
    return Math.round((passedSteps.size / maxStep) * 100);
  }
  const total = relevant.length;
  return total > 0 ? Math.round((passCount / total) * 100) : 100;
}

// ---------------------------------------------------------------------------
// Tạo statement từ LabEventLog
// ---------------------------------------------------------------------------

function workflowLike(
  workflowId: string,
  summaryVi: string,
): ExperimentWorkflowDefinition {
  return {
    workflowId,
    titleVi: workflowId,
    descriptionVi: summaryVi,
  } as unknown as ExperimentWorkflowDefinition;
}

function eventPayload(event: LabEventLog): Record<string, unknown> {
  return (event.payload ?? {}) as Record<string, unknown>;
}

function stepObjectId(workflowId: string, stepIndex: unknown): string {
  const step = Number(stepIndex);
  if (Number.isFinite(step) && step > 0) {
    return `${XAPI_ACTIVITY_BASE}/${workflowId}/step-${step}`;
  }
  return `${XAPI_ACTIVITY_BASE}/${workflowId}`;
}

/**
 * Chuyển một LabEventLog thành xAPI statement.
 * Trả null khi: thiếu actor, hoặc loại sự kiện không phát (SIM_CLOCK_*,
 * COORD_INSPECT, ENV_VAR_RESET, …). Timestamp lấy `realTimestampUtc` của log.
 */
/** Ngon ngu hien tai theo localStorage (mac dinh 'vi'); dung cho ly do FAIL. */
export function readCurrentLanguage(): Lang {
  try {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'en') return 'en';
    }
  } catch {
    // Bo qua: dung mac dinh 'vi'.
  }
  return 'vi';
}

export function labEventToXapiStatement(
  event: LabEventLog,
  actor: XapiActorInput | null,
  history: LabEventLog[] = [],
  lang: Lang = readCurrentLanguage(),
): XApiStatementWithExtensions | null {
  // Vòng 9 (5): actor account (không email) vẫn phát được statement.
  if (!isValidActorInput(actor)) return null;

  const payload = eventPayload(event);
  const workflowId =
    typeof payload.workflowId === 'string' && payload.workflowId
      ? payload.workflowId
      : 'lab-session';
  const stepIndex = payload.stepIndex;
  const durationSeconds = Math.max(0, Math.floor(event.simulationElapsedSeconds ?? 0));
  const timestamp =
    event.realTimestampUtc && !Number.isNaN(Date.parse(event.realTimestampUtc))
      ? event.realTimestampUtc
      : new Date().toISOString();
  const actorMbox = typeof actor.mbox === 'string' ? actor.mbox.trim() : '';
  const xapiActor: XApiActor = {
    name: actor.name.trim(),
    ...(actorMbox
      ? { mbox: actorMbox }
      : actor.account
        ? { account: { homePage: actor.account.homePage.trim(), name: actor.account.name.trim() } }
        : {}),
  };

  let verbKey: XapiVerbKey;
  let objectId: string;
  let objectNameVi: string;
  // Vòng 9 (2f): tên object song ngữ — statement ghi cả vi-VN và en-US.
  let objectNameEn: string;
  let isSuccess: boolean | null = null;
  let extensions: Record<string, unknown> | undefined;

  switch (event.eventType) {
    case LAB_EVENT_WORKFLOW_STEP_PASS: {
      verbKey = 'completed';
      objectId = stepObjectId(workflowId, stepIndex);
      objectNameVi = `${workflowId} — bước ${Number(stepIndex) || ''}`.trim();
      objectNameEn = `${workflowId} — step ${Number(stepIndex) || ''}`.trim();
      isSuccess = true;
      break;
    }
    case LAB_EVENT_WORKFLOW_STEP_FAIL: {
      verbKey = 'attempted';
      objectId = stepObjectId(workflowId, stepIndex);
      objectNameVi = `${workflowId} — bước ${Number(stepIndex) || ''}`.trim();
      objectNameEn = `${workflowId} — step ${Number(stepIndex) || ''}`.trim();
      isSuccess = false;
      const reasonVi = typeof payload.reasonVi === 'string' ? payload.reasonVi : '';
      const reasonKey = typeof payload.reasonKey === 'string' ? payload.reasonKey : '';
      if (reasonKey) {
        // Vong 8 (B.2): extension chinh = ly do da dich theo ngon ngu hien
        // tai; extension phu giu reasonVi goc (khong vo LRS da nhan ban cu).
        // translate('en', ...) fallback ve vi khi bang en chua tai xong.
        const reasonParams =
          payload.reasonParams && typeof payload.reasonParams === 'object'
            ? (payload.reasonParams as Record<string, number | string>)
            : {};
        extensions = {
          [XAPI_FAIL_REASON_EXTENSION]: translate(lang, reasonKey, reasonParams),
          [XAPI_FAIL_REASON_VI_EXTENSION]: reasonVi,
        };
      } else {
        extensions = { [XAPI_FAIL_REASON_EXTENSION]: reasonVi };
      }
      break;
    }
    case LAB_EVENT_GUIDE_HINT_SHOWN: {
      verbKey = 'experienced';
      objectId = stepObjectId(workflowId, stepIndex);
      objectNameVi = `${workflowId} — gợi ý bước ${Number(stepIndex) || ''}`.trim();
      objectNameEn = `${workflowId} — hint for step ${Number(stepIndex) || ''}`.trim();
      const hintVi =
        typeof payload.hintVi === 'string' ? payload.hintVi : event.summaryVi;
      // Vòng 9 (2f): hintKey theo mẫu reasonKey của FAIL — chỉ có khi hint
      // hiển thị là lý do guard đã dịch (log site truyền key chỉ khi không có
      // hintVi riêng). Khi có key: extension chính = hint đã dịch theo ngôn
      // ngữ hiện tại, extension phụ giữ hintVi gốc.
      const hintKey = typeof payload.hintKey === 'string' ? payload.hintKey : '';
      if (hintKey) {
        const hintParams =
          payload.hintParams && typeof payload.hintParams === 'object'
            ? (payload.hintParams as Record<string, number | string>)
            : {};
        extensions = {
          [XAPI_HINT_EXTENSION]: translate(lang, hintKey, hintParams),
          [XAPI_HINT_VI_EXTENSION]: hintVi,
        };
      } else {
        extensions = { [XAPI_HINT_EXTENSION]: hintVi };
      }
      break;
    }
    case 'SESSION_INIT': {
      verbKey = 'initialized';
      objectId = `${XAPI_ACTIVITY_BASE}/lab-session`;
      objectNameVi = 'Phiên phòng thí nghiệm OpenLab 3D';
      objectNameEn = 'OpenLab 3D lab session';
      break;
    }
    case LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN: {
      // Vòng 70 (H6): phản hồi dụng cụ = interacted (0 điểm — scoreRaw
      // giữ 100 vì không phải PASS/FAIL, result không mang score).
      verbKey = 'interacted';
      const deviceId =
        typeof payload.deviceId === 'string' && payload.deviceId
          ? payload.deviceId
          : '';
      objectId = deviceId
        ? `${XAPI_ACTIVITY_BASE}/device/${deviceId}`
        : `${XAPI_ACTIVITY_BASE}/instrument-feedback`;
      objectNameVi = 'Phản hồi dụng cụ thí nghiệm';
      objectNameEn = 'Lab instrument feedback';
      extensions = {
        [XAPI_FEEDBACK_KEY_EXTENSION]:
          typeof payload.feedbackKey === 'string' ? payload.feedbackKey : '',
      };
      break;
    }
    case LAB_EVENT_WORKFLOW_STARTED: {
      // Vòng 70 (H6): bắt đầu lần thử = initialized trên activity của
      // workflow (không gắn bước); result bị xóa như SESSION_INIT.
      verbKey = 'initialized';
      objectId = stepObjectId(workflowId, undefined);
      objectNameVi = `${workflowId} — bắt đầu lần thử`;
      objectNameEn = `${workflowId} — attempt started`;
      break;
    }
    case LAB_EVENT_WORKFLOW_STOPPED: {
      // Vòng 70 (H6, quyết định): kết thúc lần thử không phát statement
      // riêng — lần thử đóng lại được suy từ STARTED kế tiếp / PASS cuối;
      // phát thêm verb terminated sẽ trùng nghĩa với completed của bước.
      return null;
    }
    case 'ENV_VAR_CHANGE': {
      verbKey = 'interacted';
      objectId = `${XAPI_ACTIVITY_BASE}/environment`;
      objectNameVi = 'Biến môi trường phòng thí nghiệm';
      objectNameEn = 'Lab environment variable';
      extensions = {
        [XAPI_VARIABLE_EXTENSION]: payload.variableId ?? '',
        [XAPI_VARIABLE_VALUE_EXTENSION]: payload.value ?? null,
        [XAPI_VARIABLE_UNIT_EXTENSION]: payload.unit ?? '',
      };
      break;
    }
    default:
      // SIM_CLOCK_*, COORD_INSPECT, ENV_VAR_RESET, … — không phát.
      return null;
  }

  // Vòng 7 (D) — chế độ cmi5: chặn verb ngoài danh sách cho phép của cmi5.
  // attempted (bước FAIL), experienced (gợi ý), interacted (đổi biến môi
  // trường) đều bị chặn ở chế độ này; chỉ Initialized / Completed đi qua.
  const cmi5 = getCmi5Mode();
  if (cmi5.enabled && !isCmi5VerbAllowed(XAPI_VERBS[verbKey].id)) {
    return null;
  }

  const scoreRaw =
    event.eventType === LAB_EVENT_WORKFLOW_STEP_PASS ||
    event.eventType === LAB_EVENT_WORKFLOW_STEP_FAIL
      ? computeWorkflowScorePercent(workflowId, [...history, event])
      : 100;

  // Lõi: tái dùng createXApiStatement (actor mailto:, verb completed/
  // attempted, score, duration ISO 8601), rồi ghi đè theo bảng map.
  const base = scormXapiPackageEngine.createXApiStatement(
    xapiActor,
    workflowLike(workflowId, event.summaryVi),
    null,
    scoreRaw,
    isSuccess ?? true,
    durationSeconds,
  );

  const statement: XApiStatementWithExtensions = {
    ...base,
    verb: { ...XAPI_VERBS[verbKey] },
    object: {
      ...base.object,
      id: objectId,
      definition: {
        ...base.object.definition,
        // Vòng 9 (2f): name song ngữ. description giữ vi-VN (summaryVi là
        // audit trail, xem 2g) — chưa có bản dịch của summary.
        name: { 'vi-VN': objectNameVi, 'en-US': objectNameEn },
        description: { 'vi-VN': event.summaryVi },
      },
    },
    timestamp,
  };

  if (event.eventType === LAB_EVENT_WORKFLOW_STEP_PASS) {
    statement.result = {
      ...base.result,
      score: {
        raw: scoreRaw,
        min: 0,
        max: 100,
        scaled: scoreRaw / 100,
      },
      success: true,
      completion: true,
      duration: base.result?.duration,
    };
  } else if (event.eventType === LAB_EVENT_WORKFLOW_STEP_FAIL) {
    statement.result = {
      ...base.result,
      score: {
        raw: scoreRaw,
        min: 0,
        max: 100,
        scaled: scoreRaw / 100,
      },
      success: false,
      completion: false,
      duration: base.result?.duration,
      extensions,
    };
  } else if (event.eventType === LAB_EVENT_GUIDE_HINT_SHOWN) {
    statement.result = {
      duration: base.result?.duration,
      extensions,
    };
  } else if (
    event.eventType === 'ENV_VAR_CHANGE' ||
    event.eventType === LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN
  ) {
    statement.result = {
      duration: base.result?.duration,
      extensions,
    };
  } else {
    // SESSION_INIT: statement khởi tạo, không có result.
    delete statement.result;
  }

  // Vòng 7 (D) — chế độ cmi5: gắn context registration (+ sessionId nếu có).
  if (cmi5.enabled) {
    statement.context = {
      registration: cmi5.registration,
      ...(cmi5.sessionId
        ? { extensions: { [CMI5_SESSION_ID_EXTENSION]: cmi5.sessionId } }
        : {}),
    };
  }

  return statement;
}

// ---------------------------------------------------------------------------
// Outbox local (localStorage, tối đa 500, FIFO)
// ---------------------------------------------------------------------------

export function loadOutbox(): XapiOutboxEntry[] {
  if (!isBrowserStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(XAPI_OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as XapiOutboxEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOutbox(entries: XapiOutboxEntry[]): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.setItem(
      XAPI_OUTBOX_STORAGE_KEY,
      JSON.stringify(entries.slice(-XAPI_OUTBOX_MAX_STATEMENTS)),
    );
  } catch {
    // Bỏ qua: outbox đầy/quota lỗi không được chặn luồng chính.
  }
}

export function loadPendingEvents(): LabEventLog[] {
  if (!isBrowserStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(XAPI_PENDING_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LabEventLog[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingEvents(events: LabEventLog[]): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.setItem(
      XAPI_PENDING_STORAGE_KEY,
      JSON.stringify(events.slice(-XAPI_PENDING_MAX_EVENTS)),
    );
  } catch {
    // Bỏ qua như outbox.
  }
}

export function clearOutbox(): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.removeItem(XAPI_OUTBOX_STORAGE_KEY);
  } catch {
    // Bỏ qua.
  }
}

export function clearPendingEvents(): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.removeItem(XAPI_PENDING_STORAGE_KEY);
  } catch {
    // Bỏ qua.
  }
}

/**
 * Nối một LabEventLog vào luồng xAPI. Gọi từ điểm ghi LabEventLog duy nhất
 * (appendLabEventLog trong LabViewport3D).
 * - Có actor + loại sự kiện phát được → statement vào outbox.
 * - Thiếu actor → sự kiện thô vào hàng chờ (KHÔNG gửi, chỉ xếp hàng).
 * - Loại sự kiện không phát → bỏ qua.
 */
export function enqueueLabEventForXapi(
  event: LabEventLog,
  history: LabEventLog[] = [],
): XapiEnqueueResult {
  const actor = loadActor();
  if (!actor) {
    const pending = loadPendingEvents();
    pending.push(event);
    savePendingEvents(pending);
    return { enqueued: 'pending', reason: 'missing-actor' };
  }
  const statement = labEventToXapiStatement(event, actor, history);
  if (!statement) {
    return { enqueued: 'skipped', reason: 'not-emitted-event-type' };
  }
  const outbox = loadOutbox();
  const entry: XapiOutboxEntry = {
    id: event.eventId || `xapi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    statement,
    status: 'queued',
    queuedAtUtc: event.realTimestampUtc,
  };
  outbox.push(entry);
  saveOutbox(outbox);
  return { enqueued: 'statement', entryId: entry.id };
}

/**
 * Chuyển hàng chờ (sự kiện thô lúc chưa có actor) thành statement vào outbox.
 * Gọi sau khi giáo viên lưu actor. Trả số sự kiện đã chuyển.
 */
export function flushPendingEventsToOutbox(): number {
  const actor = loadActor();
  if (!actor) return 0;
  const pending = loadPendingEvents();
  if (pending.length === 0) return 0;
  const outbox = loadOutbox();
  let converted = 0;
  const history: LabEventLog[] = [...pending];
  for (const event of pending) {
    const statement = labEventToXapiStatement(event, actor, history);
    if (!statement) continue;
    outbox.push({
      id: event.eventId || `xapi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      statement,
      status: 'queued',
      queuedAtUtc: event.realTimestampUtc,
    });
    converted += 1;
  }
  saveOutbox(outbox);
  clearPendingEvents();
  return converted;
}

// ---------------------------------------------------------------------------
// Cấu hình LRS (URL lưu local; token CHỈ giữ trong phiên, không lưu trữ)
// ---------------------------------------------------------------------------

export function loadLrsUrl(): string {
  if (!isBrowserStorageAvailable()) return '';
  try {
    return window.localStorage.getItem(XAPI_LRS_URL_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLrsUrl(url: string): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    const trimmed = url.trim();
    if (trimmed) {
      window.localStorage.setItem(XAPI_LRS_URL_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(XAPI_LRS_URL_STORAGE_KEY);
    }
  } catch {
    // Bỏ qua.
  }
}

/** JSON xuất file của toàn bộ outbox (panel tải xuống dạng file). */
export function exportOutboxAsJson(): string {
  return JSON.stringify(
    {
      exportedAtUtc: new Date().toISOString(),
      generator: 'OpenLab 3D — xAPI outbox (Vòng 6)',
      statements: loadOutbox(),
    },
    null,
    2,
  );
}

export interface LrsSendSummary {
  attempted: number;
  sent: number;
  failed: number;
  errors: string[];
}

/**
 * Gửi từng statement đang xếp hàng tới LRS (POST). Token Basic Auth được
 * truyền vào từ panel và KHÔNG được log ra console ở bất cứ đâu.
 * Lỗi mạng/CORS của LRS được ghi lại theo từng statement (status 'failed'),
 * không throw ra ngoài.
 */
export async function sendOutboxToLrs(
  lrsUrl: string,
  basicAuthToken: string,
): Promise<LrsSendSummary> {
  const summary: LrsSendSummary = { attempted: 0, sent: 0, failed: 0, errors: [] };
  const url = lrsUrl.trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    summary.errors.push(translate(readCurrentLanguage(), 'xapi.err.badUrl'));
    return summary;
  }
  if (!basicAuthToken.trim()) {
    summary.errors.push(translate(readCurrentLanguage(), 'xapi.err.noToken'));
    return summary;
  }
  const outbox = loadOutbox();
  const pending = outbox.filter((e) => e.status !== 'sent');
  summary.attempted = pending.length;
  for (const entry of pending) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Token chỉ đi trong header Authorization, không log, không lưu.
          Authorization: `Basic ${basicAuthToken.trim()}`,
          'X-Experience-API-Version': '1.0.3',
        },
        body: JSON.stringify(entry.statement),
      });
      if (res.ok || res.status === 200) {
        entry.status = 'sent';
        entry.sentAtUtc = new Date().toISOString();
        delete entry.error;
        summary.sent += 1;
      } else {
        entry.status = 'failed';
        entry.error = translate(readCurrentLanguage(), 'xapi.err.http', { p0: String(res.status) });
        summary.failed += 1;
        summary.errors.push(translate(readCurrentLanguage(), 'xapi.err.httpEntry', { p0: entry.id, p1: String(res.status) }));
      }
    } catch (err) {
      entry.status = 'failed';
      entry.error = err instanceof Error ? err.message : translate(readCurrentLanguage(), 'xapi.err.network');
      summary.failed += 1;
      summary.errors.push(`${entry.id}: ${entry.error}`);
    }
  }
  saveOutbox(outbox);
  return summary;
}

// ---------------------------------------------------------------------------
// Grade passback — STUB cho LTI Advantage (vòng sau)
// ---------------------------------------------------------------------------

/**
 * Những gì nhà trường (quản trị LMS) cần cung cấp trước khi làm LTI thật.
 * Hiển thị trong panel xAPI để giáo viên đối chiếu với nhà trường.
 * Vòng 9 (2f): chỉ còn danh sách key — nhãn/ghi chú dịch qua key i18n
 * lti.prereq.{key}.label / .note (vi.ts/en.ts), panel tự dịch lúc hiển thị.
 */
export const LTI_PREREQUISITES: Array<{ key: string }> = [
  { key: 'issuer' },
  { key: 'client_id' },
  { key: 'deployment_id' },
  { key: 'jwks_url' },
  { key: 'lineitem_url' },
  { key: 'token_endpoint_url' },
];

export interface GradePassbackInput {
  workflowId: string;
  /** Điểm 0–100. */
  score0to100: number;
}

export interface GradePassbackResult {
  status: 'not-configured' | 'submitted' | 'failed';
  messageVi: string;
  messageEn?: string;
  received: GradePassbackInput;
  /** Những mục nhà trường cần cung cấp (xem LTI_PREREQUISITES). */
  neededFromSchool: string[];
}

/**
 * Vòng 9 (5): gửi điểm về LMS qua /api/lti/score (cookie session LTI).
 * - Có session LTI + hasGradePassback → POST score, trả 'submitted' khi
 *   LMS nhận (200/201/204), 'failed' khi lỗi HTTP/mạng.
 * - Không có session (chưa launch từ LMS / hết hạn) → giữ 'not-configured'
 *   như stub cũ: điểm chỉ ghi nhận cục bộ (xAPI outbox), chưa gửi về LMS.
 * Không có caller trong app ở Vòng 9 — hàm sẵn cho vòng sau / panel điểm.
 */
export async function submitGradePassback(input: GradePassbackInput): Promise<GradePassbackResult> {
  const score = Math.max(0, Math.min(100, Math.round(input.score0to100)));
  const received = { workflowId: input.workflowId, score0to100: score };
  const neededFromSchool = LTI_PREREQUISITES.map((p) => p.key);
  const notConfigured: GradePassbackResult = {
    status: 'not-configured',
    messageVi:
      'Chưa cấu hình LTI Advantage: điểm chỉ được ghi nhận cục bộ (xAPI outbox), chưa gửi về LMS. Cần nhà trường cung cấp đủ 6 mục (issuer, client_id, deployment_id, JWKS URL, lineitem URL, token endpoint URL).',
    messageEn:
      'LTI Advantage is not configured: the score is only recorded locally (xAPI outbox) and has not been sent to the LMS. The school needs to provide all 6 items (issuer, client_id, deployment_id, JWKS URL, lineitem URL, token endpoint URL).',
    received,
    neededFromSchool,
  };
  // SPA-only: không có window thì không thể có cookie session LTI
  // (môi trường Node/test) → giữ not-configured, không gọi fetch.
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return notConfigured;
  try {
    const sessionRes = await fetch('/api/lti/session', { credentials: 'same-origin' });
    if (!sessionRes.ok) return notConfigured;
    const session = (await sessionRes.json()) as { authenticated?: boolean; hasGradePassback?: boolean };
    if (!session.authenticated || !session.hasGradePassback) return notConfigured;
    const res = await fetch('/api/lti/score', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score0to100: score, workflowId: input.workflowId }),
    });
    if (res.ok || res.status === 201 || res.status === 204) {
      return {
        status: 'submitted',
        messageVi: `Đã gửi điểm ${score}/100 (bài ${input.workflowId}) về LMS qua LTI Advantage.`,
        messageEn: `Score ${score}/100 (${input.workflowId}) has been sent to the LMS via LTI Advantage.`,
        received,
        neededFromSchool,
      };
    }
    return {
      status: 'failed',
      messageVi: `Không gửi được điểm về LMS (HTTP ${res.status}). Điểm vẫn được ghi nhận cục bộ (xAPI outbox).`,
      messageEn: `Could not send the score to the LMS (HTTP ${res.status}). The score is still recorded locally (xAPI outbox).`,
      received,
      neededFromSchool,
    };
  } catch {
    return {
      status: 'failed',
      messageVi: 'Lỗi mạng khi gửi điểm về LMS. Điểm vẫn được ghi nhận cục bộ (xAPI outbox).',
      messageEn: 'Network error while sending the score to the LMS. The score is still recorded locally (xAPI outbox).',
      received,
      neededFromSchool,
    };
  }
}
