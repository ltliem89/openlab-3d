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
 * Log trong app chỉ giữ 50 mục mới nhất (appendLabEventLog) nên điểm tính
 * trên cửa sổ log hiện có — ghi rõ trong UI.
 */
import type { LabEventLog } from '../three-runtime/LabEnvironmentEngine';
import { EXPERIMENT_WORKFLOWS } from '../experiments/ExperimentWorkflows';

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
  const weight = totalSteps > 0 ? AUTO_GRADER_RUBRIC.totalPoints / totalSteps : 0;

  const perStep: GradeStepScore[] = [];
  for (let i = 1; i <= totalSteps; i++) {
    perStep.push({
      stepIndex: i,
      weight,
      attempted: false,
      passed: false,
      failReasons: [],
      score: 0,
    });
  }

  const misconceptionTypes = new Set<string>();
  let hintCount = 0;
  let meniscusWrongCount = 0;
  let eventsUsed = 0;

  for (const e of events) {
    if (eventWorkflowId(e) !== workflowId) continue;
    eventsUsed += 1;
    if (e.eventType === EVT_STEP_FAIL || e.eventType === EVT_STEP_PASS) {
      const s = eventStepIndex(e);
      if (s === undefined || s < 1 || s > totalSteps) continue;
      const row = perStep[s - 1];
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
    }
  }

  for (const row of perStep) {
    if (!row.attempted) {
      row.score = 0;
      continue;
    }
    const floor = AUTO_GRADER_RUBRIC.stepFloorFraction * row.weight;
    row.score = Math.max(
      floor,
      row.weight - AUTO_GRADER_RUBRIC.failReasonDeduction * row.failReasons.length,
    );
  }

  const deductions: GradeDeduction[] = [];
  if (misconceptionTypes.size > 0) {
    deductions.push({
      kind: 'misconception',
      label: [...misconceptionTypes].sort().join(', '),
      count: misconceptionTypes.size,
      amount: -AUTO_GRADER_RUBRIC.misconceptionDeduction * misconceptionTypes.size,
    });
  }
  if (hintCount > 0) {
    deductions.push({
      kind: 'hint',
      label: 'hint',
      count: hintCount,
      amount: -Math.min(
        AUTO_GRADER_RUBRIC.hintCap,
        AUTO_GRADER_RUBRIC.hintDeduction * hintCount,
      ),
    });
  }
  if (meniscusWrongCount > 0) {
    deductions.push({
      kind: 'meniscus',
      label: 'meniscus',
      count: meniscusWrongCount,
      amount: -Math.min(
        AUTO_GRADER_RUBRIC.meniscusCap,
        AUTO_GRADER_RUBRIC.meniscusWrongDeduction * meniscusWrongCount,
      ),
    });
  }

  const stepsSum = perStep.reduce((acc, r) => acc + r.score, 0);
  const dedSum = deductions.reduce((acc, d) => acc + d.amount, 0);
  const rawScore = stepsSum + dedSum;
  const score = Math.round(Math.max(0, Math.min(100, rawScore)));

  return { workflowId, totalSteps, perStep, deductions, rawScore, score, eventsUsed };
}
