/**
 * Vòng 16 §3 (C-20) — Chấm điểm tự động một bài thực hành từ LabEventLog.
 *
 * Module THUẦN: không chạm DOM/scene, chỉ đọc mảng log + định nghĩa workflow.
 * Dùng trong GradeReportModal (lazy). Xuất PDF mặc định là window.print —
 * KHÔNG thêm jsPDF (theo thiết kế §3).
 *
 * RUBRIC ĐÃ ĐƯỢC DUYỆT (người dùng duyệt ngày 2026-11-27, Vòng 24;
 * các con số giữ nguyên như đề xuất Vòng 16 — UI ghi rõ
 * "điểm tham khảo theo rubric của phòng lab, giáo viên duyệt" + cờ
 * "rubric đã được duyệt ngày 27/11/2026"):
 * - Mỗi workflow 100 điểm, chia đều theo số bước: trọng số bước w = 100/n.
 * - Mỗi bước: mỗi lý do FAIL khác nhau (distinct reasonKey, fallback
 *   reasonVi) trừ 5 điểm; điểm bước không thấp hơn 50% trọng số bước.
 * - Bước chưa có log nào (chưa làm) = 0 điểm. Bước đã thử (có log PASS
 *   hoặc FAIL) áp dụng sàn 50% — kể cả bước chỉ toàn FAIL (khuyến khích
 *   kiên trì thử lại, không phạt tới 0 vì nhiều lý do khác nhau).
 * - Mỗi loại ngộ nhận khác nhau (distinct payload.condition của
 *   MISCONCEPTION_TRIGGERED) trừ 10 điểm.
 * - Mỗi lần hiện gợi ý (GUIDE_HINT_SHOWN) trừ 3 điểm, tối đa −9.
 * - Mỗi lần xác nhận số đọc meniscus sai (VOLUME_READING_CONFIRMED với
 *   accepted === false) trừ 5 điểm, tối đa −10.
 * - Tổng điểm kẹp [0, 100], làm tròn số nguyên.
 *
 * Quy tắc quy event về workflow: event bước/gợi ý mang payload.workflowId
 * (ghi tại điểm log duy nhất trong LabViewport3D); event ngộ nhận/meniscus
 * mang workflowId gắn tại thời điểm log — event nào không có workflowId
 * (log cũ, hoặc kích hoạt khi không có workflow đang chạy) bị bỏ qua.
 *
 * Vòng 70 (C-20 D1/D2) — phân loại 2 loại phản hồi (1 nguồn sự thật):
 * (a) Gợi ý hướng dẫn khi kẹt = GUIDE_HINT_SHOWN, log duy nhất tại
 *     LabViewport3D (refreshGuidePilot), trừ 3/lần trần −9 như rubric.
 *     Lý do guard hiện trên card hướng dẫn không phải hint (không log).
 * (b) Phản hồi dụng cụ = INSTRUMENT_FEEDBACK_SHOWN (dạng chữ: toast đáp
 *     lại thao tác lên thiết bị, gồm near-miss "suýt trúng nút") hoặc
 *     visual thuần (không log) — 0 điểm. Grader bỏ qua (b) tường minh:
 *     đếm feedbackCount cho báo cáo, không trừ điểm.
 * Điểm báo cáo từ V70 tính theo lần thử bằng gradeAccumulator (ranh giới
 * WORKFLOW_STARTED/STOPPED), không còn đọc cửa sổ log 50 mục;
 * gradeWorkflowFromLogs giữ nguyên chữ ký/hành vi cho hồi quy + đường
 * xAPI trên mảng log truyền vào.
 */
import type { LabEventLog } from '../three-runtime/LabEnvironmentEngine';
import { EXPERIMENT_WORKFLOWS } from '../experiments/ExperimentWorkflows';
import type { AttemptAcc } from './gradeAccumulator';

// Chuỗi event-type — PHẢI trùng const gốc trong LabEnvironmentEngine.ts
// (LAB_EVENT_WORKFLOW_STEP_FAIL/PASS, LAB_EVENT_GUIDE_HINT_SHOWN,
// LAB_EVENT_MISCONCEPTION_TRIGGERED, LAB_EVENT_VOLUME_READING_CONFIRMED).
// Không import trực tiếp module đó ở đây vì nó kéo 'three'; test
// verify-vong16-grading.ts khóa tĩnh sự trùng khớp này.
const EVT_STEP_FAIL = 'WORKFLOW_STEP_FAIL';
const EVT_STEP_PASS = 'WORKFLOW_STEP_PASS';
const EVT_HINT = 'GUIDE_HINT_SHOWN';
const EVT_MISCONCEPTION = 'MISCONCEPTION_TRIGGERED';
const EVT_VOLUME_CONFIRM = 'VOLUME_READING_CONFIRMED';
// Vòng 70 (D1/D2): phản hồi dụng cụ (0 điểm) + ranh giới lần thử.
const EVT_FEEDBACK = 'INSTRUMENT_FEEDBACK_SHOWN';
const EVT_WF_STARTED = 'WORKFLOW_STARTED';
const EVT_WF_STOPPED = 'WORKFLOW_STOPPED';

/** Rubric đã được người dùng duyệt ngày 2026-11-27 (Vòng 24) — các con số
 * giữ nguyên như đề xuất Vòng 16. Không đổi số khi chưa có quyết định mới. */
export const AUTO_GRADER_RUBRIC = {
  /** Trạng thái duyệt: 'approved' (duyệt 2026-11-27) — trước Vòng 24 là đề xuất. */
  status: 'approved',
  approvedAt: '2026-11-27',
  totalPoints: 100,
  failReasonDeduction: 5,
  stepFloorFraction: 0.5,
  misconceptionDeduction: 10,
  hintDeduction: 3,
  hintCap: 9,
  meniscusWrongDeduction: 5,
  meniscusCap: 10,
} as const;

export interface GradeStepScore {
  stepIndex: number;
  /** Trọng số bước = 100 / tổng số bước. */
  weight: number;
  /** Đã có log nào của bước này chưa (PASS hoặc FAIL). */
  attempted: boolean;
  /** Đã có log PASS cho bước này chưa. */
  passed: boolean;
  /** Các lý do FAIL khác nhau (reasonKey, fallback reasonVi). */
  failReasons: string[];
  score: number;
}

export interface GradeDeduction {
  kind: 'misconception' | 'hint' | 'meniscus';
  /** Nhãn hiển thị: condition ngộ nhận / 'hint' / 'meniscus'. */
  label: string;
  /** Số lần đếm được (trước khi áp trần). */
  count: number;
  /** Điểm trừ đã áp trần (số âm). */
  amount: number;
}

export interface GradeReport {
  workflowId: string;
  totalSteps: number;
  perStep: GradeStepScore[];
  deductions: GradeDeduction[];
  /** Tổng trước khi kẹp [0, 100] (có thể âm nếu trừ nhiều). */
  rawScore: number;
  /** Điểm cuối: kẹp [0, 100], làm tròn số nguyên. */
  score: number;
  /** Số event của workflow này được dùng để chấm. */
  eventsUsed: number;
}

/**
 * Vòng 70 (D3): bước chấm kèm chi tiết lý do FAIL (key + params + chữ vi
 * gốc) để báo cáo hiện bản dịch. Kiểu giao riêng thay vì sửa shape
 * GradeStepScore/GradeReport: script V16 không có trên cây local để xác
 * nhận nó không assert đóng shape (bước 0 M0-5) — giữ shape cũ nguyên vẹn.
 */
export interface AttemptStepScore extends GradeStepScore {
  failReasonDetails: {
    key: string;
    params: Record<string, number | string>;
    vi: string;
  }[];
}

/** Báo cáo theo lần thử (V70 D2/D3) — GradeReport + số lần thử + đếm phản hồi dụng cụ. */
export interface AttemptGradeReport extends Omit<GradeReport, 'perStep'> {
  perStep: AttemptStepScore[];
  attemptIndex: number;
  feedbackCount: number;
}

function eventWorkflowId(e: LabEventLog): string | undefined {
  const w = e.payload?.workflowId;
  return typeof w === 'string' ? w : undefined;
}

function eventStepIndex(e: LabEventLog): number | undefined {
  const s = e.payload?.stepIndex;
  return typeof s === 'number' && Number.isFinite(s) ? s : undefined;
}

function failReasonOf(e: LabEventLog): string | undefined {
  const p = e.payload;
  if (!p) return undefined;
  const k = p.reasonKey;
  if (typeof k === 'string' && k !== '') return k;
  const v = p.reasonVi;
  if (typeof v === 'string' && v !== '') return v;
  return undefined;
}

interface ComputeGradeInput {
  workflowId: string;
  totalSteps: number;
  steps: { attempted: boolean; passed: boolean; failReasons: string[] }[];
  misconceptionTypes: string[];
  hintCount: number;
  meniscusWrongCount: number;
  eventsUsed: number;
}

/**
 * Vòng 70 (D2): phần tính điểm dùng chung — sàn bước, deductions, kẹp
 * [0, 100]. Rubric giữ nguyên 5 số đã duyệt; chỉ nguồn đếm đổi (mảng log
 * hoặc accumulator theo lần thử).
 */
function computeGrade(input: ComputeGradeInput): GradeReport {
  const { workflowId, totalSteps } = input;
  const weight =
    totalSteps > 0 ? AUTO_GRADER_RUBRIC.totalPoints / totalSteps : 0;

  const perStep: GradeStepScore[] = input.steps.map((step, i) => {
    let score = 0;
    if (step.attempted) {
      const floor = AUTO_GRADER_RUBRIC.stepFloorFraction * weight;
      score = Math.max(
        floor,
        weight - AUTO_GRADER_RUBRIC.failReasonDeduction * step.failReasons.length,
      );
    }
    return {
      stepIndex: i + 1,
      weight,
      attempted: step.attempted,
      passed: step.passed,
      failReasons: [...step.failReasons],
      score,
    };
  });

  const misconceptionTypes = [...new Set(input.misconceptionTypes)].sort();
  const deductions: GradeDeduction[] = [];
  if (misconceptionTypes.length > 0) {
    deductions.push({
      kind: 'misconception',
      label: misconceptionTypes.join(', '),
      count: misconceptionTypes.length,
      amount: -AUTO_GRADER_RUBRIC.misconceptionDeduction * misconceptionTypes.length,
    });
  }
  if (input.hintCount > 0) {
    deductions.push({
      kind: 'hint',
      label: 'hint',
      count: input.hintCount,
      amount: -Math.min(
        AUTO_GRADER_RUBRIC.hintCap,
        AUTO_GRADER_RUBRIC.hintDeduction * input.hintCount,
      ),
    });
  }
  if (input.meniscusWrongCount > 0) {
    deductions.push({
      kind: 'meniscus',
      label: 'meniscus',
      count: input.meniscusWrongCount,
      amount: -Math.min(
        AUTO_GRADER_RUBRIC.meniscusCap,
        AUTO_GRADER_RUBRIC.meniscusWrongDeduction * input.meniscusWrongCount,
      ),
    });
  }

  const stepsSum = perStep.reduce((acc, r) => acc + r.score, 0);
  const dedSum = deductions.reduce((acc, d) => acc + d.amount, 0);
  const rawScore = stepsSum + dedSum;
  const score = Math.round(Math.max(0, Math.min(100, rawScore)));

  return {
    workflowId,
    totalSteps,
    perStep,
    deductions,
    rawScore,
    score,
    eventsUsed: input.eventsUsed,
  };
}

/**
 * Chấm một workflow từ log. Workflow không tồn tại trong
 * EXPERIMENT_WORKFLOWS → totalSteps = 0, score = 0 (không bịa số bước).
 * Event không thuộc workflow này → bỏ qua.
 */
export function gradeWorkflowFromLogs(
  events: LabEventLog[],
  workflowId: string,
): GradeReport {
  const def = EXPERIMENT_WORKFLOWS[workflowId];
  const totalSteps = def ? def.steps.length : 0;

  const steps: { attempted: boolean; passed: boolean; failReasons: string[] }[] =
    [];
  for (let i = 1; i <= totalSteps; i++) {
    steps.push({ attempted: false, passed: false, failReasons: [] });
  }

  const misconceptionTypes = new Set<string>();
  let hintCount = 0;
  let meniscusWrongCount = 0;
  let feedbackCount = 0;
  let eventsUsed = 0;

  for (const e of events) {
    if (eventWorkflowId(e) !== workflowId) continue;
    eventsUsed += 1;
    if (e.eventType === EVT_STEP_FAIL || e.eventType === EVT_STEP_PASS) {
      const s = eventStepIndex(e);
      if (s === undefined || s < 1 || s > totalSteps) continue;
      const row = steps[s - 1];
      row.attempted = true;
      if (e.eventType === EVT_STEP_PASS) {
        row.passed = true;
      } else {
        const reason = failReasonOf(e);
        if (reason !== undefined && !row.failReasons.includes(reason)) {
          row.failReasons.push(reason);
        }
      }
    } else if (e.eventType === EVT_HINT) {
      hintCount += 1;
    } else if (e.eventType === EVT_MISCONCEPTION) {
      const c = e.payload?.condition;
      if (typeof c === 'string' && c !== '') misconceptionTypes.add(c);
    } else if (e.eventType === EVT_VOLUME_CONFIRM) {
      if (e.payload?.accepted === false) meniscusWrongCount += 1;
    } else if (e.eventType === EVT_FEEDBACK) {
      // Vòng 70 (D1): phản hồi dụng cụ — bỏ qua tường minh, 0 điểm.
      // Đếm để hành vi rõ ràng (báo cáo theo lần thử lấy feedbackCount
      // từ accumulator); không trừ điểm, không vào deductions.
      feedbackCount += 1;
    } else if (
      e.eventType === EVT_WF_STARTED ||
      e.eventType === EVT_WF_STOPPED
    ) {
      // Ranh giới lần thử: không tự nó trừ/cộng điểm trên đường log này
      // (điểm theo lần thử đi qua gradeAttemptFromAccumulator).
    }
  }
  void feedbackCount;

  return computeGrade({
    workflowId,
    totalSteps,
    steps,
    misconceptionTypes: [...misconceptionTypes],
    hintCount,
    meniscusWrongCount,
    eventsUsed,
  });
}

/**
 * Vòng 70 (D2/D3): chấm một lần thử từ gradeAccumulator. eventsUsed =
 * số event của lần thử (không phải cửa sổ 50). failReasonDetails mang
 * theo từng bước để báo cáo hiện lý do đã dịch.
 */
export function gradeAttemptFromAccumulator(
  attempt: AttemptAcc,
): AttemptGradeReport {
  const report = computeGrade({
    workflowId: attempt.workflowId,
    totalSteps: attempt.perStep.length,
    steps: attempt.perStep.map((s) => ({
      attempted: s.attempted,
      passed: s.passed,
      failReasons: [...s.failReasons],
    })),
    misconceptionTypes: [...attempt.misconceptionTypes],
    hintCount: attempt.hintCount,
    meniscusWrongCount: attempt.meniscusWrongCount,
    eventsUsed: attempt.eventsCount,
  });
  return {
    ...report,
    perStep: report.perStep.map((row, i) => ({
      ...row,
      failReasonDetails: (attempt.perStep[i]?.failReasonDetails ?? []).map(
        (d) => ({ ...d, params: { ...d.params } }),
      ),
    })),
    attemptIndex: attempt.attemptIndex,
    feedbackCount: attempt.feedbackCount,
  };
}
