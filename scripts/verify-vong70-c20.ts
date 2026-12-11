/**
 * Vòng 70 (C-20 D1/D2/D3 + QĐ-16 + H6) — phân loại phản hồi, ranh giới
 * lần thử, báo cáo dạy được.
 *
 * §1 D1: GUIDE_HINT_SHOWN (trừ điểm) tách khỏi INSTRUMENT_FEEDBACK_SHOWN
 *   (0 điểm) — đúng 1 điểm log hint; 10 feedback không đổi điểm 100;
 *   near-miss tay = feedback; dây nối handSession → App → viewport.
 * §2 D2: ranh giới lần thử WORKFLOW_STARTED/STOPPED + gradeAccumulator —
 *   attemptIndex tăng, STOPPED đóng, trần lịch sử 20, event trước
 *   STARTED bị bỏ qua, accumulator thuần (không sửa state cũ).
 * §3 Accumulator 62 event khớp tính tay; mô phỏng cửa sổ 50 cho điểm
 *   lệch (56) còn accumulator đúng (89); cầm nhầm không vào ngộ nhận
 *   (QĐ-28: ngộ nhận chỉ từ MISCONCEPTION_TRIGGERED).
 * §4 WF-04 bước 1: row.score = 100/3 − 5 bằng số học trong script;
 *   không hard-code 28,33/28.33 trong src/; rubric 5 số không đổi;
 *   1 hint → 97, 4 hint → 91 (trần −9), sàn bước 50%, meniscus trần −10;
 *   QĐ-16: suggestedActionVi mới, chữ cũ biến mất.
 * §5 Render GradeReportModal thật (vi+en): lý do FAIL đã dịch, key lạ
 *   hiện vi gốc, khái niệm khoa học, "Đã thử nhưng chưa đạt" vs
 *   "Chưa làm", chú thích WF-04 dùng row.score thật, dòng feedback
 *   hiện/ẩn theo n, chip lần thử, attempts rỗng.
 * §6 xAPI: feedback = interacted (+extension feedback-key, object theo
 *   deviceId), STARTED = initialized, STOPPED = null, hint vẫn
 *   experienced; khóa tĩnh const trùng khớp 3 module; i18n 6 key mới
 *   đủ cặp + eventsNote {k}/{n}; chunk chính dist < 1.048.576 B
 *   (chạy script SAU build — thiếu dist là FAIL, không skip lặng).
 *
 * Chưa đo ở script này (ghi rõ): tay thật/lớp thật (nghiệm thu M5 sau
 * V79), script V16 đầy đủ (không có trên cây local — rubric khóa trực
 * tiếp ở §4), V62 đầy đủ (thiếu script nền trên cây local).
 *
 * Chạy: npm run build && npx tsx scripts/verify-vong70-c20.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import {
  ensureEnTableLoaded,
  ensureViTableLoaded,
  LanguageProvider,
} from '../src/i18n/LanguageContext';
import type { LabEventLog } from '../src/three-runtime/LabEnvironmentEngine';
import {
  AUTO_GRADER_RUBRIC,
  gradeAttemptFromAccumulator,
  gradeWorkflowFromLogs,
} from '../src/packaging/autoGrader';
import {
  MAX_ATTEMPT_HISTORY,
  applyEventToAccumulator,
  createGradeAccumulator,
  getAttempt,
  listAttempts,
  type GradeAccumulatorState,
} from '../src/packaging/gradeAccumulator';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { GradeReportModal } from '../src/components/modals/GradeReportModal';
import {
  XAPI_FEEDBACK_KEY_EXTENSION,
  labEventToXapiStatement,
} from '../src/packaging/xapiEmitter';

await ensureViTableLoaded();
await ensureEnTableLoaded(); // bảng en nạp lazy — render tĩnh en cần nạp trước

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}
function readSrc(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
}
function walkSrc(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkSrc(p, out);
    else if (/\.(ts|tsx)$/.test(ent.name)) out.push(p);
  }
  return out;
}

let evSeq = 0;
function ev(
  eventType: string,
  payload: Record<string, unknown> = {},
  summaryVi = '',
): LabEventLog {
  evSeq++;
  return {
    eventId: `v70-test-${evSeq}`,
    eventType,
    realTimestampUtc: '2026-12-08T00:00:00.000Z',
    localTimestamp: '2026-12-08 07:00:00',
    simulationElapsedSeconds: evSeq,
    summaryVi,
    payload: { workflowId: 'WF-04', ...payload },
  };
}
const started = () => ev('WORKFLOW_STARTED');
const stopped = () => ev('WORKFLOW_STOPPED');
const pass = (stepIndex: number) => ev('WORKFLOW_STEP_PASS', { stepIndex });
const fail = (
  stepIndex: number,
  reasonKey: string,
  reasonVi: string,
  reasonParams: Record<string, number | string> = {},
) =>
  ev('WORKFLOW_STEP_FAIL', { stepIndex, reasonKey, reasonVi, reasonParams });
const hint = () => ev('GUIDE_HINT_SHOWN', { stepIndex: 1 });
const feedback = (feedbackKey = 'vp.w.wireCreated') =>
  ev('INSTRUMENT_FEEDBACK_SHOWN', { feedbackKey });
const nearMiss = () => feedback('layout.handTapMiss');

function feed(
  events: LabEventLog[],
  from: GradeAccumulatorState = createGradeAccumulator(),
): GradeAccumulatorState {
  return events.reduce(applyEventToAccumulator, from);
}

// ── §1: D1 — phân loại hint vs feedback ────────────────────────────────────
console.log('--- §1: D1 phân loại phản hồi (hint trừ điểm / feedback 0 điểm) ---');
{
  const viewport = readSrc('src/three-runtime/LabViewport3D.tsx');
  // 1 import + đúng 1 điểm log GUIDE_HINT_SHOWN trong viewport.
  check(
    count(viewport, 'LAB_EVENT_GUIDE_HINT_SHOWN') === 2,
    'Viewport: đúng 1 điểm log GUIDE_HINT_SHOWN (+1 import)',
    `count=${count(viewport, 'LAB_EVENT_GUIDE_HINT_SHOWN')}`,
  );
  const passAll = [pass(1), pass(2), pass(3)];
  const tenFeedback = Array.from({ length: 10 }, () => feedback());
  const repFb = gradeWorkflowFromLogs([...passAll, ...tenFeedback], 'WF-04');
  check(repFb.score === 100, '10 INSTRUMENT_FEEDBACK_SHOWN không đổi điểm 100', `score=${repFb.score}`);
  check(repFb.deductions.length === 0, 'Feedback không tạo deduction nào');
  const repNoFb = gradeWorkflowFromLogs(passAll, 'WF-04');
  check(
    repFb.score === repNoFb.score && repFb.eventsUsed === repNoFb.eventsUsed + 10,
    'gradeWorkflowFromLogs bỏ qua feedback tường minh (điểm giữ, eventsUsed đếm đủ)',
  );
  // Near-miss qua accumulator: 0 điểm + đếm feedbackCount.
  const accNm = feed([started(), pass(1), pass(2), pass(3), nearMiss(), nearMiss(), nearMiss()]);
  const attNm = getAttempt(accNm, 'WF-04')!;
  const repNm = gradeAttemptFromAccumulator(attNm);
  check(repNm.score === 100 && repNm.feedbackCount === 3, 'Near-miss tay ×3: điểm 100, feedbackCount=3', `score=${repNm.score} fb=${repNm.feedbackCount}`);
  // Dây nối tĩnh.
  const handSession = readSrc('src/hand-tracking/handSession.ts');
  check(
    handSession.includes("instrumentFeedback: { feedbackKey: 'layout.handTapMiss' }"),
    'handSession: near-miss gắn instrumentFeedback layout.handTapMiss',
  );
  const app = readSrc('src/App.tsx');
  check(
    app.includes("new CustomEvent('openlab:instrument-feedback'"),
    'App: case notify phát CustomEvent openlab:instrument-feedback',
  );
  check(
    viewport.includes("window.addEventListener(\n      'openlab:instrument-feedback'") ||
      viewport.includes("'openlab:instrument-feedback',\n      onInstrumentFeedback"),
    'Viewport: listener openlab:instrument-feedback ghi INSTRUMENT_FEEDBACK_SHOWN',
  );
  check(
    count(viewport, 'notifyInstrumentFeedback(') >= 25,
    'Viewport: ≥25 điểm toast dụng cụ qua notifyInstrumentFeedback',
    `count=${count(viewport, 'notifyInstrumentFeedback(')}`,
  );
}

// ── §2: D2 — ranh giới lần thử ─────────────────────────────────────────────
console.log('--- §2: D2 ranh giới lần thử + accumulator ---');
{
  // Lần 1: bước 1 fail 2 lý do + 1 hint → 100/3−10 −3 = 20,33 → 20.
  const acc1 = feed([
    started(),
    fail(1, 'guard.wf04.s1a', 'Máng nghiêng và cổng quang điện chưa có trong app — bước này chưa làm được'),
    fail(1, 'guard.wf04.s1x', 'Lý do thứ hai'),
    hint(),
  ]);
  const att1 = getAttempt(acc1, 'WF-04')!;
  check(att1.attemptIndex === 1, 'STARTED đầu tiên → attemptIndex=1');
  const rep1 = gradeAttemptFromAccumulator(att1);
  check(rep1.score === 20, 'Lần 1 (2 lý do FAIL bước 1 + 1 hint) → 20 điểm tính tay', `score=${rep1.score}`);
  check(rep1.eventsUsed === 4, 'eventsUsed lần 1 = 4 (STARTED+2 FAIL+HINT)', `n=${rep1.eventsUsed}`);
  // Lần 2: pass đủ → 100, lần 1 đóng vào lịch sử.
  const acc2 = feed([started(), pass(1), pass(2), pass(3)], acc1);
  const attempts2 = listAttempts(acc2, 'WF-04');
  check(attempts2.length === 2 && attempts2[1].attemptIndex === 2, 'STARTED thứ hai → attemptIndex=2, lịch sử giữ lần 1');
  check(attempts2[0].closed === true, 'Lần 1 bị STARTED mới đóng (closed=true)');
  check(gradeAttemptFromAccumulator(attempts2[1]).score === 100, 'Lần 2 pass đủ 3 bước → 100');
  check(gradeAttemptFromAccumulator(attempts2[0]).score === 20, 'Lần 1 giữ nguyên 20 điểm sau khi đóng');
  // STOPPED đóng lần hiện tại.
  const acc3 = feed([started(), pass(1), stopped()]);
  check(getAttempt(acc3, 'WF-04')!.closed === true, 'WORKFLOW_STOPPED → closed=true');
  // Trần lịch sử: 25 STARTED → history 20 + current, index cuối 25.
  let acc25 = createGradeAccumulator();
  for (let i = 0; i < 25; i++) acc25 = applyEventToAccumulator(acc25, started());
  const attempts25 = listAttempts(acc25, 'WF-04');
  check(
    attempts25.length === MAX_ATTEMPT_HISTORY + 1 &&
      attempts25[0].attemptIndex === 5 &&
      attempts25[attempts25.length - 1].attemptIndex === 25,
    '25 STARTED: giữ 20 lịch sử + lần hiện tại, index 5..25',
    `len=${attempts25.length} first=${attempts25[0]?.attemptIndex}`,
  );
  // Event trước STARTED bị bỏ qua.
  const accPre = feed([fail(1, 'guard.wf04.s1a', 'x'), hint()]);
  check(listAttempts(accPre, 'WF-04').length === 0, 'FAIL/HINT trước STARTED đầu tiên bị bỏ qua (không mở ngầm lần thử)');
  const accPre2 = feed([started()], accPre);
  const attPre2 = getAttempt(accPre2, 'WF-04')!;
  check(attPre2.eventsCount === 1 && !attPre2.perStep[0].attempted, 'Sau STARTED: eventsCount=1, bước 1 chưa attempted');
  // Workflow lạ: không bịa số bước.
  const accUnknown = feed([ev('WORKFLOW_STARTED', { workflowId: 'WF-KHONG-CO' })]);
  check(listAttempts(accUnknown, 'WF-KHONG-CO').length === 0, 'STARTED workflow không tồn tại → không tạo lần thử');
  // Thuần: apply không sửa state cũ.
  const base = feed([started(), pass(1)]);
  const baseCount = getAttempt(base, 'WF-04')!.eventsCount;
  const after = applyEventToAccumulator(base, pass(2));
  check(
    getAttempt(base, 'WF-04')!.eventsCount === baseCount &&
      getAttempt(after, 'WF-04')!.eventsCount === baseCount + 1,
    'applyEventToAccumulator thuần: state cũ không bị sửa',
  );
  // Tĩnh: reset tracker hint còn nguyên (M0-3) + điểm cập nhật duy nhất.
  const viewport = readSrc('src/three-runtime/LabViewport3D.tsx');
  check(viewport.includes('st.hintShownStep = 0'), 'Viewport: st.hintShownStep = 0 còn nguyên khi đổi bước');
  check(
    viewport.includes('setGradeAcc((prev) => applyEventToAccumulator(prev, log))'),
    'Viewport: accumulator cập nhật tại appendLabEventLog (điểm duy nhất)',
  );
  check(
    viewport.includes("window.addEventListener('openlab:workflow-started', onWorkflowStarted)") &&
      viewport.includes("window.addEventListener('openlab:workflow-stopped', onWorkflowStopped)"),
    'Viewport: listener workflow-started/stopped của engine',
  );
}

// ── §3: Accumulator 62 event + cửa sổ 50 lệch ──────────────────────────────
console.log('--- §3: Accumulator dài vs cửa sổ 50 ---');
{
  const events: LabEventLog[] = [
    started(),
    pass(1),
    fail(2, 'guard.wf04.s2a', 'Chưa đưa đồng hồ đo thời gian hiện số lên bàn'),
    ...Array.from({ length: 55 }, () => feedback()),
    pass(2),
    pass(3),
    hint(),
    hint(),
  ];
  const acc = feed(events);
  const att = getAttempt(acc, 'WF-04')!;
  const rep = gradeAttemptFromAccumulator(att);
  // Tính tay: b1 33,333; b2 33,333−5=28,333; b3 33,333; hint −6 → 89.
  check(att.eventsCount === 62 && rep.eventsUsed === 62, 'Accumulator đếm đủ 62 event của lần thử', `n=${att.eventsCount}`);
  check(att.feedbackCount === 55, 'feedbackCount=55');
  check(rep.score === 89, 'Điểm accumulator = 89 tính tay', `score=${rep.score}`);
  // Mô phỏng cửa sổ 50 của viewport (mới nhất trước, giữ 50).
  const window50 = [...events].reverse().slice(0, 50);
  const repWin = gradeWorkflowFromLogs(window50, 'WF-04');
  // Cửa sổ mất STARTED+PASS b1+FAIL b2 → b1 0, b2 33,333 (pass, fail bị đẩy ra), b3 33,333, hint −6 → 60,67 → 61.
  check(repWin.score === 61, 'Cửa sổ 50 cho 61 (lệch vì mất PASS bước 1 + FAIL bước 2)', `score=${repWin.score}`);
  check(repWin.score !== rep.score, 'Cửa sổ 50 lệch điểm còn accumulator không lệch');
  // QĐ-28: cầm nhầm (FAIL thường) không vào ngộ nhận; chỉ MISCONCEPTION_TRIGGERED.
  const accGrab = feed([
    started(),
    fail(1, 'guard.wf11.handMissGauze', 'Chưa tới gạc'),
    feedback(),
    pass(1), pass(2), pass(3),
  ]);
  const repGrab = gradeAttemptFromAccumulator(getAttempt(accGrab, 'WF-04')!);
  check(
    !repGrab.deductions.some((d) => d.kind === 'misconception'),
    'Cầm nhầm/FAIL thường không tạo deduction ngộ nhận',
  );
  const accMisc = feed([
    started(),
    ev('MISCONCEPTION_TRIGGERED', { condition: 'test-condition' }),
    ev('MISCONCEPTION_TRIGGERED', { condition: 'test-condition' }),
    pass(1), pass(2), pass(3),
  ]);
  const repMisc = gradeAttemptFromAccumulator(getAttempt(accMisc, 'WF-04')!);
  check(
    repMisc.deductions.some((d) => d.kind === 'misconception' && d.amount === -10 && d.count === 1),
    'MISCONCEPTION_TRIGGERED ×2 cùng condition → 1 ngộ nhận −10',
  );
}

// ── §4: WF-04 + rubric + QĐ-16 ─────────────────────────────────────────────
console.log('--- §4: WF-04 row.score + rubric + QĐ-16 ---');
{
  const acc = feed([
    started(),
    fail(1, 'guard.wf04.s1a', 'Máng nghiêng và cổng quang điện chưa có trong app — bước này chưa làm được'),
  ]);
  const rep = gradeAttemptFromAccumulator(getAttempt(acc, 'WF-04')!);
  const expected = 100 / 3 - 5;
  check(
    Math.abs(rep.perStep[0].score - expected) < 1e-9,
    'WF-04 bước 1: row.score = 100/3 − 5 (số học trong script)',
    `score=${rep.perStep[0].score}`,
  );
  const srcFiles = walkSrc(path.join(process.cwd(), 'src'));
  let hard2833 = 0;
  for (const f of srcFiles) {
    const c = fs.readFileSync(f, 'utf-8');
    hard2833 += count(c, '28,33') + count(c, '28.33');
  }
  check(hard2833 === 0, 'Không hard-code 28,33/28.33 trong src/', `found=${hard2833}`);
  check(
    AUTO_GRADER_RUBRIC.totalPoints === 100 &&
      AUTO_GRADER_RUBRIC.failReasonDeduction === 5 &&
      AUTO_GRADER_RUBRIC.stepFloorFraction === 0.5 &&
      AUTO_GRADER_RUBRIC.misconceptionDeduction === 10 &&
      AUTO_GRADER_RUBRIC.hintDeduction === 3 &&
      AUTO_GRADER_RUBRIC.hintCap === 9 &&
      AUTO_GRADER_RUBRIC.meniscusWrongDeduction === 5 &&
      AUTO_GRADER_RUBRIC.meniscusCap === 10,
    'Rubric 5 số giữ nguyên (100/−5 sàn 50%/−10/−3 trần −9/−5 trần −10)',
  );
  const repH1 = gradeAttemptFromAccumulator(
    getAttempt(feed([started(), pass(1), pass(2), pass(3), hint()]), 'WF-04')!,
  );
  check(repH1.score === 97, '1 hint → 97', `score=${repH1.score}`);
  const repH4 = gradeAttemptFromAccumulator(
    getAttempt(feed([started(), pass(1), pass(2), pass(3), hint(), hint(), hint(), hint()]), 'WF-04')!,
  );
  check(repH4.score === 91, '4 hint → 91 (trần −9)', `score=${repH4.score}`);
  const manyFails = Array.from({ length: 10 }, (_, i) => fail(1, `guard.test.r${i}`, `lý do ${i}`));
  const repFloor = gradeAttemptFromAccumulator(
    getAttempt(feed([started(), ...manyFails]), 'WF-04')!,
  );
  check(
    Math.abs(repFloor.perStep[0].score - 0.5 * (100 / 3)) < 1e-9,
    'Sàn bước 50%: 10 lý do FAIL → score = 0,5 × trọng số',
    `score=${repFloor.perStep[0].score}`,
  );
  const repMen = gradeAttemptFromAccumulator(
    getAttempt(
      feed([
        started(),
        ev('VOLUME_READING_CONFIRMED', { accepted: false }),
        ev('VOLUME_READING_CONFIRMED', { accepted: false }),
        ev('VOLUME_READING_CONFIRMED', { accepted: false }),
        pass(1), pass(2), pass(3),
      ]),
      'WF-04',
    )!,
  );
  check(repMen.score === 90, 'Meniscus sai ×3 → 90 (trần −10)', `score=${repMen.score}`);
  // QĐ-16.
  const wf04s1 = EXPERIMENT_WORKFLOWS['WF-04'].steps[0];
  check(
    wf04s1.suggestedActionVi === 'Đặt máng nghiêng lên bàn, kẹp 2 cổng vào khấc A/B, đặt bi vào điểm thả',
    'QĐ-16 → V77 (T5 #15): chữ fallback "thử = 28,33" đã gỡ, suggestedActionVi WF-04 bước 1 là hành động tiếp theo bình thường',
  );
  let oldWording = 0;
  for (const f of srcFiles) {
    oldWording += count(fs.readFileSync(f, 'utf-8'), 'Bỏ qua bước này');
  }
  check(oldWording === 0, 'Chữ cũ "Bỏ qua bước này" biến mất khỏi src/');
}

// ── §5: Render modal ───────────────────────────────────────────────────────
console.log('--- §5: GradeReportModal render thật ---');
{
  const acc = feed([
    started(),
    fail(1, 'guard.wf04.s1a', 'Máng nghiêng và cổng quang điện chưa có trong app — bước này chưa làm được'),
    fail(1, 'guard.khong.ton.tai', 'Lý do lạ gốc của guard'),
    feedback(),
    feedback(),
  ]);
  const attempts = listAttempts(acc, 'WF-04');
  const render = (lang: 'vi' | 'en', atts = attempts) =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLang: lang },
        React.createElement(GradeReportModal, {
          isOpen: true,
          onClose: () => {},
          workflowId: 'WF-04',
          attempts: atts,
        }),
      ),
    );
  const vi = render('vi');
  check(vi.includes('Máng nghiêng và cổng quang điện chưa có trong app'), 'Modal vi: lý do FAIL guard.wf04.s1a hiện bản dịch vi');
  check(vi.includes('Lý do lạ gốc của guard'), 'Modal vi: key lạ hiện chữ vi gốc của guard');
  check(vi.includes('Đã thử nhưng chưa đạt'), 'Modal vi: bước 1 "Đã thử nhưng chưa đạt"');
  check(vi.includes('Chưa làm'), 'Modal vi: bước chưa động tới "Chưa làm"');
  check(vi.includes('Đo tốc độ trung bình'), 'Modal vi: khái niệm khoa học bước 1 hiện (bỏ $)');
  // row.score bước 1 = 100/3 − 2×5 (2 lý do FAIL) = 23,33 — số thật từ hàng.
  check(vi.includes('23,33') && vi.includes('33,33'), 'Modal vi: chú thích WF-04 mang row.score thật 23,33/33,33');
  check(vi.includes('Phản hồi dụng cụ: 2 lần'), 'Modal vi: dòng feedback hiện khi n=2');
  check(vi.includes('lần thử 1') && vi.includes('5 sự kiện'), 'Modal vi: eventsNote mang {k}=1 {n}=5 (STARTED+2 FAIL+2 feedback)', '');
  const en = render('en');
  check(en.includes('Inclined track and photogates are not in the app yet'), 'Modal en: lý do FAIL hiện bản dịch en');
  check(en.includes('Tried but not passed yet'), 'Modal en: "Tried but not passed yet"');
  check(en.includes('23.33') && en.includes('33.33'), 'Modal en: chú thích WF-04 mang 23.33/33.33');
  check(en.includes('Instrument feedback: 2 times'), 'Modal en: dòng feedback hiện khi n=2');
  // Feedback ẩn khi n=0.
  const accNoFb = feed([started(), fail(1, 'guard.wf04.s1a', 'Máng nghiêng và cổng quang điện chưa có trong app — bước này chưa làm được')]);
  const viNoFb = render('vi', listAttempts(accNoFb, 'WF-04'));
  check(!viNoFb.includes('Phản hồi dụng cụ:'), 'Modal vi: dòng feedback ẩn khi n=0');
  // Chip lần thử: 2 attempts → 2 chip, mặc định điểm lần mới nhất.
  const accTwo = feed([started(), pass(1), pass(2), pass(3)], acc);
  const viTwo = render('vi', listAttempts(accTwo, 'WF-04'));
  check(viTwo.includes('Lần thử 1') && viTwo.includes('Lần thử 2'), 'Modal: chip chọn lần thử 1 + 2 khi có 2 lần');
  check(viTwo.includes('100'), 'Modal: mặc định hiện lần mới nhất (100 điểm)');
  // attempts rỗng.
  const viEmpty = render('vi', []);
  check(viEmpty.includes('Chưa có sự kiện nào'), 'Modal: attempts rỗng → noEvents');
  // Tĩnh: chọn lần cũ qua state (render tĩnh không bấm được — khóa dây nối).
  const modalSrc = readSrc('src/components/modals/GradeReportModal.tsx');
  check(
    modalSrc.includes('setSelectedAttemptIndex(a.attemptIndex)') && modalSrc.includes('aria-pressed'),
    'Modal: chip bấm đổi lần thử qua setSelectedAttemptIndex + aria-pressed',
  );
  check(!modalSrc.includes('eventLogs'), 'Modal: không còn prop eventLogs (cửa sổ 50 đã rời báo cáo)');
}

// ── §6: xAPI + tĩnh + i18n + chunk ─────────────────────────────────────────
console.log('--- §6: xAPI + khóa tĩnh + i18n + chunk ---');
{
  const actor = { name: 'HS Kiểm Tra', mbox: 'hs-kiem-tra@example.edu' };
  const stFb = labEventToXapiStatement(feedback('vp.w.wireCreated'), actor, [], 'vi');
  check(!!stFb && stFb.verb.id.endsWith('/interacted'), 'xAPI: INSTRUMENT_FEEDBACK_SHOWN → verb interacted');
  check(
    !!stFb && stFb.object.id.endsWith('/instrument-feedback'),
    'xAPI: feedback không deviceId → object /instrument-feedback',
  );
  check(
    !!stFb && (stFb.result?.extensions?.[XAPI_FEEDBACK_KEY_EXTENSION] === 'vp.w.wireCreated'),
    'xAPI: extension feedback-key mang khóa phản hồi',
  );
  const stFbDev = labEventToXapiStatement(
    ev('INSTRUMENT_FEEDBACK_SHOWN', { feedbackKey: 'layout.handTapMiss', deviceId: 'psu-1' }),
    actor, [], 'vi',
  );
  check(!!stFbDev && stFbDev.object.id.endsWith('/device/psu-1'), 'xAPI: feedback có deviceId → object /device/<id>');
  const stStarted = labEventToXapiStatement(started(), actor, [], 'vi');
  check(!!stStarted && stStarted.verb.id.endsWith('/initialized'), 'xAPI: WORKFLOW_STARTED → verb initialized');
  check(labEventToXapiStatement(stopped(), actor, [], 'vi') === null, 'xAPI: WORKFLOW_STOPPED → không phát (null)');
  const stHint = labEventToXapiStatement(hint(), actor, [], 'vi');
  check(!!stHint && stHint.verb.id.endsWith('/experienced'), 'xAPI: GUIDE_HINT_SHOWN vẫn experienced (hồi quy)');
  // Khóa tĩnh const trùng khớp.
  const engine = readSrc('src/three-runtime/LabEnvironmentEngine.ts');
  check(
    engine.includes("LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN = 'INSTRUMENT_FEEDBACK_SHOWN'") &&
      engine.includes("LAB_EVENT_WORKFLOW_STARTED = 'WORKFLOW_STARTED'") &&
      engine.includes("LAB_EVENT_WORKFLOW_STOPPED = 'WORKFLOW_STOPPED'"),
    'Engine: 3 const event V70 đúng chuỗi',
  );
  const grader = readSrc('src/packaging/autoGrader.ts');
  const accum = readSrc('src/packaging/gradeAccumulator.ts');
  check(
    grader.includes("'INSTRUMENT_FEEDBACK_SHOWN'") && accum.includes("'INSTRUMENT_FEEDBACK_SHOWN'") &&
      grader.includes("'WORKFLOW_STARTED'") && accum.includes("'WORKFLOW_STARTED'"),
    'autoGrader + gradeAccumulator: chuỗi event trùng const gốc',
  );
  const viewport = readSrc('src/three-runtime/LabViewport3D.tsx');
  check(
    viewport.includes('listAttempts(gradeAcc, guideNextAction.workflowId)'),
    'Viewport: modal nhận attempts=listAttempts(gradeAcc, workflowId)',
  );
  // i18n 6 key mới + eventsNote {k}/{n}.
  const gv = STRINGS_VI.grade as Record<string, string>;
  const ge = STRINGS_EN.grade as Record<string, string>;
  const newKeys = ['attempt', 'failReasons', 'concept', 'wf04Note', 'triedNotPassed', 'feedbackNotCounted'];
  check(
    newKeys.every((k) => typeof gv[k] === 'string' && gv[k].length > 0 && typeof ge[k] === 'string' && ge[k].length > 0),
    'i18n: 6 key grade mới đủ cặp vi+en',
  );
  check(
    gv.eventsNote.includes('{k}') && gv.eventsNote.includes('{n}') &&
      ge.eventsNote.includes('{k}') && ge.eventsNote.includes('{n}'),
    'i18n: eventsNote mới mang {k} và {n} cả vi+en',
  );
  check(
    gv.wf04Note.includes('{score}') && ge.wf04Note.includes('{score}'),
    'i18n: wf04Note nhận {score} từ row.score (không hard-code điểm)',
  );
  // Chunk chính từ dist (build trước khi chạy script).
  const distAssets = path.join(process.cwd(), 'dist', 'assets');
  if (!fs.existsSync(distAssets)) {
    check(false, 'Chunk chính < 1.048.576 B', 'thiếu dist/assets — chạy npm run build trước');
  } else {
    const jsFiles = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
    const sizes = jsFiles.map((f) => fs.statSync(path.join(distAssets, f)).size);
    const mainChunk = Math.max(...sizes);
    check(mainChunk < 1048576, 'Chunk chính < 1.048.576 B', `main=${mainChunk} B`);
    console.log(`  ℹ️ main chunk đo được: ${mainChunk} B; tổng JS: ${sizes.reduce((a, b) => a + b, 0)} B`);
  }
}

console.log(`\n=== VÒNG 70 (C-20): ${passed} PASSED, ${failed} FAILED ===`);
if (failed > 0) process.exit(1);
