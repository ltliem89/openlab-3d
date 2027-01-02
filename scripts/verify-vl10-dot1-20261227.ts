/**
 * Verify Vật lí 10 đợt 1 (27/12/2026): 34 bài / 7 chương KNTT, mở 34/34:
 * 3 workflow thật (Bài 2 WF-20, 6 WF-04, 33 WF-03) + 31 thẻ WF-183..213
 * lõi conceptCore một nguồn, neo tương ứng từng bài bố trí sẵn, guard thao
 * tác thiết bị thật 29 bài, nhãn chạy thẻ — neo CHƯA ĐẠT cổng 5 trục,
 * KNTT CHƯA KIỂM CHỨNG. Chạy: npx tsx scripts/verify-vl10-dot1-20261227.ts
 */
import { VL10_LESSON_INDEX, VL10_TOPICS } from '../src/lessons/lessonIndexVl10';
import { VL10_LESSON_SPECS } from '../src/lessons/lessonSpecsVl10';
import { KHTN6_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn6';
import { KHTN7_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn7';
import { KHTN8_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn8';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import {
  buildConceptTask, evaluateConceptTask, momentumKgMs, centripetalAccelMs2,
  VL10_CONCEPT_FACTS,
} from '../src/domain/conceptCore';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import * as fs from 'node:fs';

let passed = 0; let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { passed++; console.log(`  PASS: ${name}${detail ? ` — ${detail}` : ''}`); }
  else { failed++; console.log(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

const open = VL10_LESSON_INDEX.filter((l) => l.workflowRef);
const cards = open.filter((l) => /^WF-(18[3-9]|19[0-9]|20[0-9]|21[0-3])$/.test(l.workflowRef!));
check('VL10 du 34 bai/7 chuong, mo 34/34: 3 workflow that + 31 the WF-183..213 khong trung',
  VL10_LESSON_INDEX.length === 34 && VL10_TOPICS.length === 7 &&
  open.length === 34 && cards.length === 31 &&
  new Set(cards.map((l) => l.workflowRef)).size === 31 &&
  VL10_LESSON_INDEX.every((l, i) => l.lessonNo === i + 1 && l.grade === 10 && l.program === 'VATLI'));
check('31 bai the ghi chay the neo CHUA DAT + KNTT CHUA KIEM CHUNG ca 34',
  cards.every((l) => (l.noteVi ?? '').includes('CHƯA ĐẠT')) &&
  VL10_LESSON_INDEX.every((l) => l.anchorNoteVi.includes('CHƯA KIỂM CHỨNG') &&
    l.status === 'pending-teacher-review'));
check('spec khop 1-1 34 bai, preset >=3 thiet bi trong mat ban',
  Object.keys(VL10_LESSON_SPECS).length === 34 &&
  open.every((l) => VL10_LESSON_SPECS[l.lessonId]?.workflowRef === l.workflowRef) &&
  Object.values(VL10_LESSON_SPECS).every((s) => s.benchLayout.length >= 3 &&
    s.benchLayout.every((b) => Math.abs(b.positionM[0]) <= 1.2 && Math.abs(b.positionM[1]) <= 0.4875)));
const catalog = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
check('moi assetId preset co trong catalog, archetype khop catalog',
  Object.values(VL10_LESSON_SPECS).every((s) => s.benchLayout.every((b) =>
    catalog.includes(`assetId: '${b.assetId}'`) &&
    catalog.includes(`proceduralArchetype: '${b.archetype}'`))));
check('loi conceptCore co facts 31 bai, moi bai 5 facts',
  Object.keys(VL10_CONCEPT_FACTS).length === 31 &&
  cards.every((l) => VL10_CONCEPT_FACTS[l.lessonId]?.facts.length === 5));
check('the mau an seed: dung het qua, sai bi chan (31 bai x 3 seed)',
  cards.every((l) => [1, 42, 20261227].every((seed) => {
    const t = buildConceptTask(l.lessonId, seed);
    return evaluateConceptTask(t, t.expected).passed &&
      !evaluateConceptTask(t, t.expected.map(() => null)).passed &&
      t.expected.every((e) => t.tray.includes(e));
  })));
const bai15 = cards.find((l) => l.lessonNo === 15)!;
const guard15 = EXPERIMENT_WORKFLOWS[bai15.workflowRef!].steps[0].validationGuard;
const inst = (assetId: string, state: Record<string, unknown>) => ({
  instanceId: assetId, assetId, instanceState: state,
}) as never;
check('guard Bai 15 chan khi chua can mau, thong khi mau tren dia can + the dung',
  !guard15([inst('OL3D-EQP-TRK-0001', { conceptPassed: { [bai15.lessonId]: true } }),
    inst('OL3D-EQP-BLK-0001', {})]).isPassed &&
  guard15([inst('OL3D-EQP-TRK-0001', { conceptPassed: { [bai15.lessonId]: true } }),
    inst('OL3D-EQP-BLK-0001', { attachmentSlot: 'balance-pan' })]).isPassed);
const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
check('29/31 guard the co thao tac thiet bi that (s1d), 2 bai chi neo+the ghi ro',
  (wfSrc.match(/conceptGuard\('vl10-[^)]*\{ check:/g) ?? []).length === 29);
check('picker chuyen khoi 6/7/8/9/VL10 nap luoi spec VL10',
  (() => {
    const picker = fs.readFileSync('src/components/modals/LessonPickerModal.tsx', 'utf-8');
    return picker.includes('[6, 7, 8, 9, 10]') && picker.includes('Vật lí 10') &&
      picker.includes("import('../../lessons/lessonSpecsVl10')") &&
      picker.includes('VL10_LESSON_INDEX');
  })());
check('App mo ConceptLabModal cho 31 bai, modal co tieu de 31 bai',
  (() => {
    const app = fs.readFileSync('src/App.tsx', 'utf-8');
    const modal = fs.readFileSync('src/components/modals/ConceptLabModal.tsx', 'utf-8');
    return cards.every((l) => app.includes(`'${l.lessonId}'`) && modal.includes(`'${l.lessonId}':`));
  })());
check('footer WF-183..213 du short/latex key, khong lo ma WF cho hoc sinh',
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
check('Bai 28: p = m.v, 2kg x 3m/s = 6 kg.m/s; bien am chan',
  near(momentumKgMs(2, 3), 6) &&
  (() => { try { momentumKgMs(-1, 3); return false; } catch { return true; } })());
check('Bai 32: aht = v2/r, 6m/s r=2m -> 18 m/s2; r<=0 chan',
  near(centripetalAccelMs2(6, 2), 18) &&
  (() => { try { centripetalAccelMs2(6, 0); return false; } catch { return true; } })());
check('KHTN6 giu 55/55, KHTN7 42/42, KHTN8 45/47, KHTN9 48/51',
  KHTN6_LESSON_INDEX.filter((l) => l.workflowRef).length === 55 &&
  KHTN7_LESSON_INDEX.filter((l) => l.workflowRef).length === 42 &&
  KHTN8_LESSON_INDEX.filter((l) => l.workflowRef).length === 45 &&
  KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).length === 48);

console.log(`\nTong: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
