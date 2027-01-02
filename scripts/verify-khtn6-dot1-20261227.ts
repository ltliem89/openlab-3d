/**
 * Verify KHTN 6 đợt 1 (27/12/2026): 55 bài / 10 chương KNTT, mở 55/55:
 * 4 workflow thật (Bài 2 WF-20, 3 WF-22, 6 WF-01, 42 WF-03) + 51 thẻ
 * WF-132..182 lõi conceptCore một nguồn, neo tương ứng từng bài bố trí
 * sẵn, guard thao tác thiết bị thật 39 bài (Bài 29 gỡ guard bật đèn
 * quan sát theo P0 27/12 — virus không thấy bằng kính quang học), nhãn chạy thẻ — neo CHƯA
 * ĐẠT cổng 5 trục, KNTT CHƯA KIỂM CHỨNG.
 * Chạy: npx tsx scripts/verify-khtn6-dot1-20261227.ts
 */
import { KHTN6_LESSON_INDEX, KHTN6_TOPICS } from '../src/lessons/lessonIndexKhtn6';
import { KHTN6_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn6';
import { KHTN7_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn7';
import { KHTN8_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn8';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import {
  buildConceptTask, evaluateConceptTask, weightN, metresToCm,
  KHTN6_CONCEPT_FACTS,
} from '../src/domain/conceptCore';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import * as fs from 'node:fs';

let passed = 0; let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { passed++; console.log(`  PASS: ${name}${detail ? ` — ${detail}` : ''}`); }
  else { failed++; console.log(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

const open = KHTN6_LESSON_INDEX.filter((l) => l.workflowRef);
const cards = open.filter((l) => /^WF-1(3[2-9]|[4-7][0-9]|8[0-2])$/.test(l.workflowRef!));
check('KHTN6 du 55 bai/10 chuong, mo 55/55: 4 workflow that + 51 the WF-132..182 khong trung',
  KHTN6_LESSON_INDEX.length === 55 && KHTN6_TOPICS.length === 10 &&
  open.length === 55 && cards.length === 51 &&
  new Set(cards.map((l) => l.workflowRef)).size === 51 &&
  KHTN6_LESSON_INDEX.every((l, i) => l.lessonNo === i + 1 && l.grade === 6));
check('51 bai the ghi chay the neo CHUA DAT + KNTT CHUA KIEM CHUNG ca 55',
  cards.every((l) => (l.noteVi ?? '').includes('CHƯA ĐẠT')) &&
  KHTN6_LESSON_INDEX.every((l) => l.anchorNoteVi.includes('CHƯA KIỂM CHỨNG') &&
    l.status === 'pending-teacher-review'));
check('spec khop 1-1 55 bai, preset >=3 thiet bi trong mat ban',
  Object.keys(KHTN6_LESSON_SPECS).length === 55 &&
  open.every((l) => KHTN6_LESSON_SPECS[l.lessonId]?.workflowRef === l.workflowRef) &&
  Object.values(KHTN6_LESSON_SPECS).every((s) => s.benchLayout.length >= 3 &&
    s.benchLayout.every((b) => Math.abs(b.positionM[0]) <= 1.2 && Math.abs(b.positionM[1]) <= 0.4875)));
const catalog = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
check('moi assetId preset co trong catalog, archetype khop catalog',
  Object.values(KHTN6_LESSON_SPECS).every((s) => s.benchLayout.every((b) =>
    catalog.includes(`assetId: '${b.assetId}'`) &&
    catalog.includes(`proceduralArchetype: '${b.archetype}'`))));
check('loi conceptCore co facts 51 bai, moi bai 5 facts',
  Object.keys(KHTN6_CONCEPT_FACTS).length === 51 &&
  cards.every((l) => KHTN6_CONCEPT_FACTS[l.lessonId]?.facts.length === 5));
check('the mau an seed: dung het qua, sai bi chan (51 bai x 3 seed)',
  cards.every((l) => [1, 42, 20261227].every((seed) => {
    const t = buildConceptTask(l.lessonId, seed);
    return evaluateConceptTask(t, t.expected).passed &&
      !evaluateConceptTask(t, t.expected.map(() => null)).passed &&
      t.expected.every((e) => t.tray.includes(e));
  })));
// Guard thao tac that: Bai 9 (WF-138?) can mau; tim theo lessonNo.
const bai9 = cards.find((l) => l.lessonNo === 9)!;
const guard9 = EXPERIMENT_WORKFLOWS[bai9.workflowRef!].steps[0].validationGuard;
const inst = (assetId: string, state: Record<string, unknown>) => ({
  instanceId: assetId, assetId, instanceState: state,
}) as never;
check('guard Bai 9 chan khi chua can mau, thong khi mau tren dia can + the dung',
  !guard9([inst('OL3D-EQP-NAC-0001', { conceptPassed: { [bai9.lessonId]: true } })]).isPassed &&
  guard9([inst('OL3D-EQP-NAC-0001', {
    attachmentSlot: 'balance-pan',
    conceptPassed: { [bai9.lessonId]: true },
  })]).isPassed);
const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
check('39/51 guard the co thao tac thiet bi that (s1d), 12 bai chi neo+the ghi ro (Bai 29 go guard den quan sat P0)',
  (wfSrc.match(/conceptGuard\('khtn6-[^)]*\{ check:/g) ?? []).length === 39);
// P0 27/12 KHTN6 Bai 29 Virus: chan khang dinh thay/quan sat virus bang
// kinh hien vi quang hoc; bat buoc ghi gioi han + kinh hien vi dien tu +
// chi mo hinh/hinh minh hoa co nhan, khong thao tac quan sat that.
const bai29 = KHTN6_CONCEPT_FACTS['khtn6-bai29-virus'];
const spec29 = KHTN6_LESSON_SPECS['khtn6-bai29-virus'];
const wf157 = EXPERIMENT_WORKFLOWS['WF-157'];
const wf157Src = wfSrc.slice(wfSrc.indexOf("'WF-157': {"), wfSrc.indexOf("'WF-158': {"));
const bai29Text = [bai29.promptVi, ...bai29.facts.flatMap((f) => [f.scenarioVi, f.answerVi, f.explainVi]),
  wf157.descriptionVi, wf157.steps[0].instructionVi, ...spec29.objectivesVi, spec29.scoring.noteVi].join(' | ');
const forbidden29 = [/bat den quan sat/i, /bật đèn quan sát/i, /quan sát mẫu/i,
  /(?<!KHÔNG )nhìn thấy (hình dạng )?virus bằng kính hiển vi quang học/i,
  /thấy virus qua kính/i, /quan sát virus (thật )?bằng kính/i, /kính hiển vi\/ống nghiệm/i];
const guard29 = wf157.steps[0].validationGuard;
check('P0 Bai 29: prompt/facts/WF/spec ghi KHONG thay virus bang kinh quang hoc, can kinh dien tu, chi mo hinh co nhan; cam khang dinh quan sat that',
  bai29.promptVi.includes('KHÔNG nhìn thấy bằng kính hiển vi quang học') &&
  bai29.promptVi.includes('kính hiển vi điện tử') &&
  bai29.promptVi.includes('mô hình/hình minh họa') &&
  bai29.facts.some((f) => f.answerVi === 'Kính hiển vi điện tử' &&
    f.explainVi.includes('không thấy được') && f.explainVi.includes('mô hình/hình minh họa')) &&
  wf157.steps[0].instructionVi.includes('KHÔNG nhìn thấy bằng kính hiển vi quang học') &&
  spec29.objectivesVi.some((o) => o.includes('không nhìn thấy bằng kính hiển vi quang học')) &&
  spec29.scoring.noteVi.includes('CHƯA ĐẠT') &&
  forbidden29.every((re) => !re.test(bai29Text)));
check('P0 Bai 29: ban khong con kinh quang hoc/kinh lup/den, guard khong doi bat den quan sat (chi neo tuong trung + the)',
  spec29.benchLayout.every((b) => !['optical-microscope', 'magnifying-glass', 'optical-lamp'].includes(b.archetype)) &&
  !wf157Src.includes('isLampLit') && !wf157Src.includes('optical-microscope') &&
  !guard29([inst('OL3D-EQP-TUB-0001', {})]).isPassed &&
  guard29([inst('OL3D-EQP-TUB-0001', { conceptPassed: { 'khtn6-bai29-virus': true } })]).isPassed);
check('picker chuyen khoi 6/7/8/9/VL10 nap luoi spec KHTN6',
  (() => {
    const picker = fs.readFileSync('src/components/modals/LessonPickerModal.tsx', 'utf-8');
    return picker.includes('[6, 7, 8, 9, 10]') &&
      picker.includes("import('../../lessons/lessonSpecsKhtn6')") &&
      picker.includes('KHTN6_LESSON_INDEX');
  })());
check('App mo ConceptLabModal cho 51 bai, modal co tieu de 51 bai',
  (() => {
    const app = fs.readFileSync('src/App.tsx', 'utf-8');
    const modal = fs.readFileSync('src/components/modals/ConceptLabModal.tsx', 'utf-8');
    return cards.every((l) => app.includes(`'${l.lessonId}'`) && modal.includes(`'${l.lessonId}':`));
  })());
check('footer WF-132..182 du short/latex key, khong lo ma WF cho hoc sinh',
  (() => {
    const foot = fs.readFileSync('src/components/student/StudentBottomPanelsRow.tsx', 'utf-8');
    const vi = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
    const en = fs.readFileSync('src/i18n/en.ts', 'utf-8');
    return cards.every((l) => {
      const n = l.workflowRef!.slice(3);
      return foot.includes(`'WF-${n}': { shortKey: 'bot.lessonShort.wf${n}'`) &&
        vi.includes(`wf${n}:`) && en.includes(`wf${n}:`);
    });
  })());
check('Bai 43: P = m.g, m=1kg -> 9,80665 N; m=2kg -> 19,6133 N; bien am chan',
  near(weightN(1), 9.80665) && near(weightN(2), 19.6133) &&
  (() => { try { weightN(-1); return false; } catch { return true; } })());
check('Bai 5: 2,5 m = 250 cm; bien am chan',
  near(metresToCm(2.5), 250) &&
  (() => { try { metresToCm(-1); return false; } catch { return true; } })());
check('KHTN7 giu 42/42, KHTN8 giu 45/47, KHTN9 51/51 (lan khac mo du 27/12)',
  KHTN7_LESSON_INDEX.filter((l) => l.workflowRef).length === 42 &&
  KHTN8_LESSON_INDEX.filter((l) => l.workflowRef).length === 45 &&
  KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).length === 51);

console.log(`\nTong: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
