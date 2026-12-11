/**
 * Vòng 16 §3 (C-20) — Kiểm định chấm điểm tự động từ LabEventLog.
 *
 * Chạy: npx tsx scripts/verify-vong16-grading.ts
 *
 * Khối A — khóa tĩnh: event MISCONCEPTION_TRIGGERED, dispatch từ engine,
 * listener trong LabViewport3D, modal lazy + nút "Xem điểm", UI ghi rõ
 * rubric đã duyệt ngày 27/11/2026 (Vòng 24), KHÔNG có jsPDF.
 * Khối B — rubric trên log tổng hợp cho WF-08 (3 bước, trọng số 100/3):
 * sạch = 100; fail distinct; sàn 50%; bước chưa làm = 0; trừ ngộ nhận /
 * gợi ý (trần) / meniscus sai (trần); event workflow khác + event không
 * workflowId bị bỏ qua; workflow lạ → 0.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gradeWorkflowFromLogs, AUTO_GRADER_RUBRIC } from '../src/packaging/autoGrader';
import {
  LAB_EVENT_WORKFLOW_STEP_FAIL,
  LAB_EVENT_WORKFLOW_STEP_PASS,
  LAB_EVENT_GUIDE_HINT_SHOWN,
  LAB_EVENT_MISCONCEPTION_TRIGGERED,
  LAB_EVENT_VOLUME_READING_CONFIRMED,
} from '../src/three-runtime/LabEnvironmentEngine';
import type { LabEventLog } from '../src/three-runtime/LabEnvironmentEngine';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

let passCount = 0;
let failCount = 0;
function assert(cond: boolean, label: string, extra?: string): void {
  if (cond) {
    passCount++;
    console.log(`  ✓ ${label}`);
  } else {
    failCount++;
    console.log(`  ✗ FAIL: ${label}${extra ? ` — ${extra}` : ''}`);
  }
}
function near(a: number, b: number, eps = 0.01): boolean {
  return Math.abs(a - b) <= eps;
}

// ---------------------------------------------------------------- A. Static
console.log('--- A. Khóa tĩnh: event + dispatch + listener + modal ---');
assert(
  LAB_EVENT_MISCONCEPTION_TRIGGERED === 'MISCONCEPTION_TRIGGERED',
  'LAB_EVENT_MISCONCEPTION_TRIGGERED = MISCONCEPTION_TRIGGERED',
);
assert(
  LAB_EVENT_WORKFLOW_STEP_FAIL === 'WORKFLOW_STEP_FAIL' &&
    LAB_EVENT_WORKFLOW_STEP_PASS === 'WORKFLOW_STEP_PASS' &&
    LAB_EVENT_GUIDE_HINT_SHOWN === 'GUIDE_HINT_SHOWN' &&
    LAB_EVENT_VOLUME_READING_CONFIRMED === 'VOLUME_READING_CONFIRMED',
  'const event gốc khớp chuỗi autoGrader dùng (không lệch tên)',
);

const engineSrc = read('src/domain/CognitiveNeuralEngine.ts');
assert(
  engineSrc.includes("window.dispatchEvent(\n        new CustomEvent('openlab:misconception-triggered'"),
  "tryTriggerMisconceptionOnce dispatch 'openlab:misconception-triggered' { condition }",
);
assert(
  engineSrc.includes("typeof window !== 'undefined'"),
  'dispatch có guard typeof window (engine còn dùng trong test Node)',
);

const vpSrc = read('src/three-runtime/LabViewport3D.tsx');
assert(
  vpSrc.includes("addEventListener('openlab:misconception-triggered', handleMisconceptionTriggered)"),
  'LabViewport3D lắng nghe openlab:misconception-triggered',
);
assert(
  vpSrc.includes("removeEventListener('openlab:misconception-triggered', handleMisconceptionTriggered)"),
  'listener được gỡ trong cleanup',
);
assert(
  vpSrc.includes('LAB_EVENT_MISCONCEPTION_TRIGGERED,'),
  'LabViewport3D append LAB_EVENT_MISCONCEPTION_TRIGGERED vào log',
);
assert(
  vpSrc.includes('workflowId: activeWorkflowId') || vpSrc.includes('workflowId: activeWorkflowId,'),
  'payload ngộ nhận gắn workflowId đang chạy (để grader quy đúng bài)',
);
assert(
  vpSrc.includes("import('../components/modals/GradeReportModal')"),
  'GradeReportModal lazy-load trong LabViewport3D',
);
assert(
  vpSrc.includes("t('grade.viewButton')") && vpSrc.includes('setShowGradeReport(true)'),
  'nút "Xem điểm" dưới guide card mở modal',
);
assert(
  vpSrc.includes('eventLogs={eventLogs}'),
  'modal nhận eventLogs làm prop',
);

const modalSrc = read('src/components/modals/GradeReportModal.tsx');
assert(modalSrc.includes("t('grade.referenceNote')"), 'modal ghi "điểm tham khảo… giáo viên duyệt"');
assert(modalSrc.includes("t('grade.rubricApproved')"), 'modal gắn cờ "rubric đã duyệt ngày 27/11/2026"');
assert(!modalSrc.includes("t('grade.rubricPending')"), 'modal KHÔNG còn cờ "rubric chờ duyệt" (Vòng 24)');
assert(modalSrc.includes('window.print()'), 'nút in dùng window.print()');
assert(modalSrc.includes('gradeAttemptFromAccumulator'), 'modal chấm bằng gradeAttemptFromAccumulator (V70 D2/D3 — chấm theo lần thử từ gradeAccumulator, không còn cửa sổ log 50 mục)');
assert(
  modalSrc.includes('attempts: AttemptAcc[]') && modalSrc.includes("attempts.find((a) => a.attemptIndex === selectedAttemptIndex)"),
  'modal nhận attempts (lịch sử lần thử) thay vì đọc log trực tiếp (V70)',
);
assert(
  read('src/packaging/autoGrader.ts').includes('export function gradeWorkflowFromLogs'),
  'gradeWorkflowFromLogs vẫn giữ nguyên chữ ký cho hồi quy + đường xAPI (V70 giữ lại, không xóa)',
);
assert(
  !modalSrc.includes("from 'jspdf'") && !modalSrc.includes('new jsPDF') && !modalSrc.includes("import('jspdf')"),
  'modal KHÔNG import/dùng jsPDF (chỉ nhắc tên trong comment thiết kế)',
);
assert(
  !read('src/packaging/autoGrader.ts').includes("from 'jspdf'"),
  'autoGrader KHÔNG dùng jsPDF',
);
assert(
  !read('src/App.tsx').includes("from 'jspdf'") &&
    !read('src/three-runtime/LabViewport3D.tsx').includes("from 'jspdf'"),
  'không có jspdf import trong App / LabViewport3D',
);

const graderSrc = read('src/packaging/autoGrader.ts');
assert(graderSrc.includes("const EVT_MISCONCEPTION = 'MISCONCEPTION_TRIGGERED'"), 'autoGrader dùng đúng chuỗi event ngộ nhận');
assert(graderSrc.includes('AUTO_GRADER_RUBRIC'), 'rubric đã duyệt tập trung ở AUTO_GRADER_RUBRIC');

for (const key of [
  'title', 'viewButton', 'noWorkflow', 'referenceNote', 'rubricApproved',
  'score', 'step', 'weight', 'fails', 'stepScore', 'notAttempted', 'passed',
  'notPassed', 'deductions', 'misconception', 'hint', 'meniscus', 'print',
  'closeLabel', 'eventsNote', 'noEvents',
]) {
  const vi = read('src/i18n/vi.ts');
  const en = read('src/i18n/en.ts');
  assert(vi.includes(`    ${key}:`) && en.includes(`    ${key}:`), `key grade.${key} có ở cả vi.ts và en.ts`);
}

// ------------------------------------------------------- B. Rubric (WF-08)
console.log('\n--- B. Rubric trên log tổng hợp (WF-08, 3 bước) ---');
let seq = 0;
function log(
  eventType: string,
  payload: Record<string, unknown>,
): LabEventLog {
  seq += 1;
  return {
    eventId: `evt-test-${seq}`,
    eventType,
    realTimestampUtc: '2026-11-27T00:00:00.000Z',
    localTimestamp: '27/11/2026 07:00:00',
    simulationElapsedSeconds: seq,
    summaryVi: 'log test',
    payload,
  };
}
const W = 'WF-08';
const pass = (step: number) =>
  log(LAB_EVENT_WORKFLOW_STEP_PASS, { workflowId: W, stepIndex: step });
const fail = (step: number, reasonKey: string) =>
  log(LAB_EVENT_WORKFLOW_STEP_FAIL, { workflowId: W, stepIndex: step, reasonKey });
const hint = (step: number) =>
  log(LAB_EVENT_GUIDE_HINT_SHOWN, { workflowId: W, stepIndex: step });
const misc = (condition: string) =>
  log(LAB_EVENT_MISCONCEPTION_TRIGGERED, { workflowId: W, condition });
const meniscus = (accepted: boolean) =>
  log(LAB_EVENT_VOLUME_READING_CONFIRMED, { workflowId: W, accepted });

const clean = gradeWorkflowFromLogs([pass(1), pass(2), pass(3)], W);
assert(clean.totalSteps === 3, 'WF-08 có 3 bước', `totalSteps=${clean.totalSteps}`);
assert(clean.score === 100, 'chạy sạch (3 PASS, không lỗi) = 100', `score=${clean.score}`);
assert(clean.eventsUsed === 3, 'eventsUsed đếm đúng 3 event');

const oneFail = gradeWorkflowFromLogs([fail(1, 'guard.wf08.s1a'), pass(1), pass(2), pass(3)], W);
assert(oneFail.score === 95, '1 lý do FAIL ở bước 1 → 95 (100/3 − 5)', `score=${oneFail.score}`);
assert(oneFail.perStep[0].failReasons.length === 1, 'failReasons ghi 1 lý do');

const sameReasonTwice = gradeWorkflowFromLogs(
  [fail(1, 'guard.wf08.s1a'), fail(1, 'guard.wf08.s1a'), pass(1), pass(2), pass(3)],
  W,
);
assert(sameReasonTwice.score === 95, 'cùng lý do FAIL lặp 2 lần vẫn chỉ trừ 1 lần → 95', `score=${sameReasonTwice.score}`);

const twoReasons = gradeWorkflowFromLogs(
  [fail(1, 'guard.wf08.s1a'), fail(1, 'guard.wf08.s1b'), pass(1), pass(2), pass(3)],
  W,
);
assert(twoReasons.score === 90, '2 lý do FAIL khác nhau bước 1 → 90', `score=${twoReasons.score}`);

const floorCase = gradeWorkflowFromLogs(
  [
    fail(1, 'r1'), fail(1, 'r2'), fail(1, 'r3'), fail(1, 'r4'),
    pass(1), pass(2), pass(3),
  ],
  W,
);
assert(
  near(floorCase.perStep[0].score, 100 / 6) && floorCase.score === 83,
  '4 lý do FAIL → điểm bước chạm sàn 50% trọng số (100/6 ≈ 16,7), tổng 83',
  `step1=${floorCase.perStep[0].score}, score=${floorCase.score}`,
);

const unattempted = gradeWorkflowFromLogs([pass(1), pass(2)], W);
assert(
  unattempted.perStep[2].score === 0 && unattempted.score === 67,
  'bước 3 chưa làm = 0 → tổng 67 (66,7 làm tròn)',
  `score=${unattempted.score}`,
);
assert(gradeWorkflowFromLogs([], W).score === 0, 'không có log nào → 0');

const failOnly = gradeWorkflowFromLogs([fail(1, 'guard.wf08.s1a'), pass(2), pass(3)], W);
assert(
  failOnly.perStep[0].attempted && !failOnly.perStep[0].passed && failOnly.score === 95,
  'bước chỉ toàn FAIL (đã thử) vẫn áp sàn, không về 0 → 95',
  `score=${failOnly.score}`,
);

const oneMisc = gradeWorkflowFromLogs([pass(1), pass(2), pass(3), misc('balance_no_tare')], W);
assert(oneMisc.score === 90, '1 loại ngộ nhận → −10 → 90', `score=${oneMisc.score}`);
const sameMiscTwice = gradeWorkflowFromLogs(
  [pass(1), pass(2), pass(3), misc('balance_no_tare'), misc('balance_no_tare')],
  W,
);
assert(sameMiscTwice.score === 90, 'cùng loại ngộ nhận 2 lần chỉ trừ 1 lần → 90', `score=${sameMiscTwice.score}`);
const twoMisc = gradeWorkflowFromLogs(
  [pass(1), pass(2), pass(3), misc('balance_no_tare'), misc('meniscus_parallax')],
  W,
);
assert(twoMisc.score === 80, '2 loại ngộ nhận → −20 → 80', `score=${twoMisc.score}`);
assert(
  twoMisc.deductions.some((d) => d.kind === 'misconception' && d.count === 2 && d.amount === -20),
  'deduction ngộ nhận ghi đúng count=2, amount=−20',
);

const oneHint = gradeWorkflowFromLogs([pass(1), pass(2), pass(3), hint(1)], W);
assert(oneHint.score === 97, '1 gợi ý → −3 → 97', `score=${oneHint.score}`);
const fourHints = gradeWorkflowFromLogs(
  [pass(1), pass(2), pass(3), hint(1), hint(1), hint(2), hint(2)],
  W,
);
assert(fourHints.score === 91, '4 gợi ý vẫn chỉ −9 (trần) → 91', `score=${fourHints.score}`);

const oneBadMeniscus = gradeWorkflowFromLogs([pass(1), pass(2), pass(3), meniscus(false)], W);
assert(oneBadMeniscus.score === 95, '1 lần meniscus sai → −5 → 95', `score=${oneBadMeniscus.score}`);
const threeBadMeniscus = gradeWorkflowFromLogs(
  [pass(1), pass(2), pass(3), meniscus(false), meniscus(false), meniscus(false)],
  W,
);
assert(threeBadMeniscus.score === 90, '3 lần meniscus sai vẫn chỉ −10 (trần) → 90', `score=${threeBadMeniscus.score}`);
const okMeniscus = gradeWorkflowFromLogs([pass(1), pass(2), pass(3), meniscus(true)], W);
assert(okMeniscus.score === 100, 'xác nhận meniscus đúng không trừ điểm → 100', `score=${okMeniscus.score}`);

const otherWf = gradeWorkflowFromLogs(
  [pass(1), pass(2), pass(3), fail(1, 'guard.wf01.s1a'), misc('balance_no_tare')],
  'WF-01',
);
assert(otherWf.score === 0, 'chấm WF-01 từ log WF-08 → 0 (event workflow khác bị bỏ qua)', `score=${otherWf.score}`);
const noWfId = gradeWorkflowFromLogs(
  [pass(1), pass(2), pass(3), log(LAB_EVENT_MISCONCEPTION_TRIGGERED, { condition: 'balance_no_tare' })],
  W,
);
assert(noWfId.score === 100, 'ngộ nhận không có workflowId bị bỏ qua → 100', `score=${noWfId.score}`);

const unknown = gradeWorkflowFromLogs([pass(1)], 'WF-99');
assert(
  unknown.totalSteps === 0 && unknown.score === 0,
  'workflow không tồn tại → totalSteps 0, score 0 (không bịa số bước)',
  `totalSteps=${unknown.totalSteps}, score=${unknown.score}`,
);

const combined = gradeWorkflowFromLogs(
  [fail(1, 'r1'), pass(1), pass(2), pass(3), misc('balance_no_tare'), hint(2), meniscus(false)],
  W,
);
assert(combined.score === 77, 'kết hợp: −5 bước + −10 ngộ nhận + −3 gợi ý + −5 meniscus → 77', `score=${combined.score}`);
assert(
  combined.rawScore === 77 && combined.score === 77,
  'rawScore khớp score khi trong [0, 100]',
);
assert(
  AUTO_GRADER_RUBRIC.totalPoints === 100 &&
    AUTO_GRADER_RUBRIC.failReasonDeduction === 5 &&
    AUTO_GRADER_RUBRIC.stepFloorFraction === 0.5 &&
    AUTO_GRADER_RUBRIC.misconceptionDeduction === 10 &&
    AUTO_GRADER_RUBRIC.hintDeduction === 3 &&
    AUTO_GRADER_RUBRIC.hintCap === 9 &&
    AUTO_GRADER_RUBRIC.meniscusWrongDeduction === 5 &&
    AUTO_GRADER_RUBRIC.meniscusCap === 10,
  'hằng rubric đúng 5 số đã duyệt (100 / −5 sàn 50% / −10 / −3 trần −9 / −5 trần −10)',
);
assert(
  (AUTO_GRADER_RUBRIC as { status?: string }).status === 'approved' &&
    (AUTO_GRADER_RUBRIC as { approvedAt?: string }).approvedAt === '2026-11-27',
  'rubric ghi trạng thái approved + ngày duyệt 2026-11-27 (Vòng 24)',
);

// ------------------------------------------------------------------- Summary
console.log('\n================================================================');
console.log(`🏁 VERIFICATION COMPLETE: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
