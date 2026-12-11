/**
 * Vòng 70 (C-20 D2) — Bộ tích lũy điểm theo lần thử (grade accumulator).
 *
 * Module THUẦN: không chạm DOM/scene, không import 'three'. Cập nhật tại
 * điểm ghi duy nhất `appendLabEventLog` trong LabViewport3D — mỗi
 * LabEventLog đi qua đúng một lần ở đây, nên điểm theo lần thử không còn
 * phụ thuộc cửa sổ log 50 mục (cửa sổ chỉ để xem lại nhật ký).
 *
 * Ranh giới lần thử: WORKFLOW_STARTED mở lần mới (đóng lần cũ vào lịch
 * sử), WORKFLOW_STOPPED đóng lần hiện tại. Event không thuộc lần thử nào
 * (đến trước STARTED đầu tiên, hoặc thiếu payload.workflowId) bị bỏ qua —
 * không mở ngầm lần thử.
 *
 * Phân loại phản hồi (D1): GUIDE_HINT_SHOWN = gợi ý khi kẹt (trừ điểm
 * theo rubric); INSTRUMENT_FEEDBACK_SHOWN = phản hồi dụng cụ (0 điểm,
 * chỉ đếm feedbackCount cho báo cáo). Tập ngộ nhận chỉ lấy từ
 * MISCONCEPTION_TRIGGERED (QĐ-28: cầm nhầm vật không vào tập ngộ nhận).
 */
import type { LabEventLog } from '../three-runtime/LabEnvironmentEngine';
import { EXPERIMENT_WORKFLOWS } from '../experiments/ExperimentWorkflows';

// Chuỗi event-type — PHẢI trùng const gốc trong LabEnvironmentEngine.ts.
// Không import trực tiếp module đó ở đây vì nó kéo 'three' (cùng mẫu
// autoGrader.ts); script verify-vong70-c20.ts khóa tĩnh sự trùng khớp.
const EVT_STEP_FAIL = 'WORKFLOW_STEP_FAIL';
const EVT_STEP_PASS = 'WORKFLOW_STEP_PASS';
const EVT_HINT = 'GUIDE_HINT_SHOWN';
const EVT_MISCONCEPTION = 'MISCONCEPTION_TRIGGERED';
const EVT_VOLUME_CONFIRM = 'VOLUME_READING_CONFIRMED';
const EVT_FEEDBACK = 'INSTRUMENT_FEEDBACK_SHOWN';
const EVT_WF_STARTED = 'WORKFLOW_STARTED';
const EVT_WF_STOPPED = 'WORKFLOW_STOPPED';

/** Trần lịch sử lần thử giữ lại cho mỗi workflow (lần cũ nhất bị bỏ). */
export const MAX_ATTEMPT_HISTORY = 20;

export interface AttemptStepAcc {
  attempted: boolean;
  passed: boolean;
  /** Lý do FAIL khác nhau (reasonKey, fallback reasonVi) — tương thích GradeStepScore. */
  failReasons: string[];
  /** Chi tiết từng lý do FAIL để báo cáo hiện bản dịch (V70 D3). */
  failReasonDetails: {
    key: string;
    params: Record<string, number | string>;
    vi: string;
  }[];
}

export interface AttemptAcc {
  workflowId: string;
  /** 1-based, đếm lần STARTED của workflow trong phiên (tăng monotonic). */
  attemptIndex: number;
  /** Đã STOPPED hoặc đã bị STARTED mới đẩy vào lịch sử. */
  closed: boolean;
  /** index = stepIndex - 1, độ dài = totalSteps lúc mở lần thử. */
  perStep: AttemptStepAcc[];
  hintCount: number;
  /** Distinct payload.condition của MISCONCEPTION_TRIGGERED (QĐ-28). */
  misconceptionTypes: string[];
  meniscusWrongCount: number;
  /** Số phản hồi dụng cụ trong lần thử (0 điểm — D1). */
  feedbackCount: number;
  /** Số event thuộc lần thử (thay eventsUsed của cửa sổ 50). */
  eventsCount: number;
}

export interface GradeAccumulatorState {
  /** Lần thử hiện tại theo workflowId. */
  current: Record<string, AttemptAcc>;
  /** Lần đã đóng, cũ → mới (tối đa MAX_ATTEMPT_HISTORY mỗi workflow). */
  history: Record<string, AttemptAcc[]>;
  attemptCounters: Record<string, number>;
}

export function createGradeAccumulator(): GradeAccumulatorState {
  return { current: {}, history: {}, attemptCounters: {} };
}

function cloneAttempt(a: AttemptAcc): AttemptAcc {
  return {
    ...a,
    perStep: a.perStep.map((s) => ({
      ...s,
      failReasons: [...s.failReasons],
      failReasonDetails: s.failReasonDetails.map((d) => ({
        ...d,
        params: { ...d.params },
      })),
    })),
    misconceptionTypes: [...a.misconceptionTypes],
  };
}

function emptySteps(totalSteps: number): AttemptStepAcc[] {
  const steps: AttemptStepAcc[] = [];
  for (let i = 0; i < totalSteps; i++) {
    steps.push({
      attempted: false,
      passed: false,
      failReasons: [],
      failReasonDetails: [],
    });
  }
  return steps;
}

function eventWorkflowId(e: LabEventLog): string | undefined {
  const w = e.payload?.workflowId;
  return typeof w === 'string' && w !== '' ? w : undefined;
}

function failReasonKeyOf(e: LabEventLog): string | undefined {
  const p = e.payload;
  if (!p) return undefined;
  const k = p.reasonKey;
  if (typeof k === 'string' && k !== '') return k;
  const v = p.reasonVi;
  if (typeof v === 'string' && v !== '') return v;
  return undefined;
}

function failReasonDetailOf(e: LabEventLog): {
  key: string;
  params: Record<string, number | string>;
  vi: string;
} | null {
  const key = failReasonKeyOf(e);
  if (key === undefined) return null;
  const rawParams = e.payload?.reasonParams;
  const params: Record<string, number | string> = {};
  if (rawParams && typeof rawParams === 'object') {
    for (const [k, v] of Object.entries(
      rawParams as Record<string, unknown>,
    )) {
      if (typeof v === 'number' || typeof v === 'string') params[k] = v;
    }
  }
  const vi =
    typeof e.payload?.reasonVi === 'string' ? e.payload.reasonVi : '';
  return { key, params, vi };
}

/**
 * Áp một event vào accumulator — thuần, trả state mới (state cũ không
 * bị sửa). Event không thuộc lần thử nào bị bỏ qua (trả nguyên state).
 */
export function applyEventToAccumulator(
  state: GradeAccumulatorState,
  event: LabEventLog,
): GradeAccumulatorState {
  const workflowId = eventWorkflowId(event);
  if (workflowId === undefined) return state;

  if (event.eventType === EVT_WF_STARTED) {
    const def = EXPERIMENT_WORKFLOWS[workflowId];
    if (!def) return state; // workflow không tồn tại → không bịa số bước
    const attemptIndex = (state.attemptCounters[workflowId] ?? 0) + 1;
    const prevCurrent = state.current[workflowId];
    const prevHistory = state.history[workflowId] ?? [];
    const nextHistory = prevCurrent
      ? [...prevHistory, { ...cloneAttempt(prevCurrent), closed: true }]
      : [...prevHistory];
    const trimmedHistory =
      nextHistory.length > MAX_ATTEMPT_HISTORY
        ? nextHistory.slice(nextHistory.length - MAX_ATTEMPT_HISTORY)
        : nextHistory;
    const attempt: AttemptAcc = {
      workflowId,
      attemptIndex,
      closed: false,
      perStep: emptySteps(def.steps.length),
      hintCount: 0,
      misconceptionTypes: [],
      meniscusWrongCount: 0,
      feedbackCount: 0,
      eventsCount: 1, // chính event STARTED thuộc lần thử mới
    };
    return {
      current: { ...state.current, [workflowId]: attempt },
      history: { ...state.history, [workflowId]: trimmedHistory },
      attemptCounters: {
        ...state.attemptCounters,
        [workflowId]: attemptIndex,
      },
    };
  }

  const current = state.current[workflowId];
  if (!current) return state; // chưa có STARTED → không mở ngầm lần thử

  const next = cloneAttempt(current);
  next.eventsCount += 1;

  if (event.eventType === EVT_WF_STOPPED) {
    next.closed = true;
  } else if (
    event.eventType === EVT_STEP_FAIL ||
    event.eventType === EVT_STEP_PASS
  ) {
    const s = event.payload?.stepIndex;
    if (typeof s === 'number' && Number.isFinite(s)) {
      const idx = Math.floor(s) - 1;
      if (idx >= 0 && idx < next.perStep.length) {
        const row = next.perStep[idx];
        row.attempted = true;
        if (event.eventType === EVT_STEP_PASS) {
          row.passed = true;
        } else {
          const detail = failReasonDetailOf(event);
          if (detail && !row.failReasons.includes(detail.key)) {
            row.failReasons.push(detail.key);
            row.failReasonDetails.push(detail);
          }
        }
      }
    }
  } else if (event.eventType === EVT_HINT) {
    next.hintCount += 1;
  } else if (event.eventType === EVT_MISCONCEPTION) {
    const c = event.payload?.condition;
    if (
      typeof c === 'string' &&
      c !== '' &&
      !next.misconceptionTypes.includes(c)
    ) {
      next.misconceptionTypes.push(c);
    }
  } else if (event.eventType === EVT_VOLUME_CONFIRM) {
    if (event.payload?.accepted === false) next.meniscusWrongCount += 1;
  } else if (event.eventType === EVT_FEEDBACK) {
    // Phản hồi dụng cụ: đếm cho báo cáo, 0 điểm (D1).
    next.feedbackCount += 1;
  }

  return { ...state, current: { ...state.current, [workflowId]: next } };
}

/** Toàn bộ lần thử của workflow trong phiên: lịch sử + lần hiện tại. */
export function listAttempts(
  acc: GradeAccumulatorState,
  workflowId: string,
): AttemptAcc[] {
  const history = acc.history[workflowId] ?? [];
  const current = acc.current[workflowId];
  return current ? [...history, current] : [...history];
}

/**
 * Lấy một lần thử: có attemptIndex → lần mang số đó; không có → lần
 * hiện tại (hoặc lần cuối trong lịch sử nếu chưa có lần hiện tại).
 */
export function getAttempt(
  acc: GradeAccumulatorState,
  workflowId: string,
  attemptIndex?: number,
): AttemptAcc | null {
  const attempts = listAttempts(acc, workflowId);
  if (attempts.length === 0) return null;
  if (attemptIndex === undefined) return attempts[attempts.length - 1];
  return attempts.find((a) => a.attemptIndex === attemptIndex) ?? null;
}
