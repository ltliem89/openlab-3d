/**
 * Verify KHTN 7 đợt 2 (27/12/2026): mở tiếp 38 bài khóa bằng thẻ
 * khái niệm WF-94..131, lõi conceptCore một nguồn, neo thiết bị
 * tương ứng từng bài bố trí sẵn, guard thao tác thiết bị thật ở
 * 25 bài, nhãn chạy thẻ — neo CHƯA ĐẠT cổng 5 trục, KNTT CHƯA
 * KIỂM CHỨNG. Chạy: npx tsx scripts/verify-khtn7-dot2-20261227.ts
 */
import { KHTN7_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn7';
import { KHTN7_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn7';
import { KHTN8_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn8';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import {
  buildConceptTask, evaluateConceptTask, graphSpeedMs,
  brakingDistanceM, soundFrequencyHz, KHTN7_CONCEPT_FACTS,
} from '../src/domain/conceptCore';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import * as fs from 'node:fs';

let passed = 0; let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { passed++; console.log(`  PASS: ${name}${detail ? ` — ${detail}` : ''}`); }
  else { failed++; console.log(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

const open = KHTN7_LESSON_INDEX.filter((l) => l.workflowRef);
const dot2 = open.filter((l) => /^WF-(9[4-9]|1[0-2][0-9]|13[01])$/.test(l.workflowRef!));
check('KHTN7 mo 42/42: dot1 4 bai + dot2 38 bai WF-94..131 khong trung',
  open.length === 42 && dot2.length === 38 &&
  new Set(dot2.map((l) => l.workflowRef)).size === 38);
check('38 bai dot2 ghi chay the neo CHUA DAT + KNTT CHUA KIEM CHUNG',
  dot2.every((l) => (l.noteVi ?? '').includes('CHƯA ĐẠT') &&
    l.anchorNoteVi.includes('CHƯA KIỂM CHỨNG') &&
    l.status === 'pending-teacher-review'));
check('spec khop 1-1 42 bai, preset >=3 thiet bi trong mat ban',
  Object.keys(KHTN7_LESSON_SPECS).length === 42 &&
  open.every((l) => KHTN7_LESSON_SPECS[l.lessonId]?.workflowRef === l.workflowRef) &&
  Object.values(KHTN7_LESSON_SPECS).every((s) => s.benchLayout.length >= 3 &&
    s.benchLayout.every((b) => Math.abs(b.positionM[0]) <= 1.2 && Math.abs(b.positionM[1]) <= 0.4875)));
const catalog = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
check('moi assetId preset co trong catalog, archetype khop catalog',
  Object.values(KHTN7_LESSON_SPECS).every((s) => s.benchLayout.every((b) =>
    catalog.includes(`assetId: '${b.assetId}'`) &&
    catalog.includes(`proceduralArchetype: '${b.archetype}'`))));
check('loi conceptCore co facts 38 bai, moi bai >=5 facts (phan loai trung dap an duoc, khay du so the)',
  Object.keys(KHTN7_CONCEPT_FACTS).length === 38 &&
  dot2.every((l) => {
    const f = KHTN7_CONCEPT_FACTS[l.lessonId];
    return f && f.facts.length >= 5;
  }));
check('the mau an seed: dung het qua, sai bi chan (38 bai x 3 seed)',
  dot2.every((l) => [1, 42, 20261227].every((seed) => {
    const t = buildConceptTask(l.lessonId, seed);
    return evaluateConceptTask(t, t.expected).passed &&
      !evaluateConceptTask(t, t.expected.map(() => null)).passed &&
      t.expected.every((e) => t.tray.includes(e));
  })));
// Guard thao tac thiet bi that: neo co mat + the dung ma chua thao tac thi chan.
const wf94 = EXPERIMENT_WORKFLOWS['WF-94'].steps[0].validationGuard;
const inst = (assetId: string, state: Record<string, unknown>) => ({
  instanceId: assetId, assetId, instanceState: state,
}) as never;
const lesson2 = dot2.find((l) => l.lessonNo === 2)!;
check('guard WF-94 chan khi chua can mau, thong khi mau tren dia can + the dung',
  !wf94([inst('OL3D-EQP-NAC-0001', { conceptPassed: { [lesson2.lessonId]: true } })]).isPassed &&
  wf94([inst('OL3D-EQP-NAC-0001', {
    attachmentSlot: 'balance-pan',
    conceptPassed: { [lesson2.lessonId]: true },
  })]).isPassed);
const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
check('25/38 guard dot2 co thao tac thiet bi that (s1d), 13 bai chi neo+the ghi ro',
  (wfSrc.match(/conceptGuard\('khtn7-[^)]*\{ check:/g) ?? []).length === 25);
check('App mo ConceptLabModal cho 38 bai, modal co tieu de 38 bai',
  (() => {
    const app = fs.readFileSync('src/App.tsx', 'utf-8');
    const modal = fs.readFileSync('src/components/modals/ConceptLabModal.tsx', 'utf-8');
    return dot2.every((l) => app.includes(`'${l.lessonId}'`) && modal.includes(`'${l.lessonId}':`));
  })());
check('footer WF-94..131 du short/latex key, khong lo ma WF cho hoc sinh',
  (() => {
    const foot = fs.readFileSync('src/components/student/StudentBottomPanelsRow.tsx', 'utf-8');
    const vi = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
    const en = fs.readFileSync('src/i18n/en.ts', 'utf-8');
    return dot2.every((l) => {
      const n = l.workflowRef!.slice(3);
      return foot.includes(`'WF-${n}': { shortKey: 'bot.lessonShort.wf${n}'`) &&
        vi.includes(`wf${n}:`) && en.includes(`wf${n}:`);
    });
  })());
// Tay tinh loi:
check('Bai 10: do thi s-t 100m/20s -> 5 m/s; bien am/0 chan',
  near(graphSpeedMs(100, 20), 5) &&
  (() => { try { graphSpeedMs(10, 0); return false; } catch { return true; } })());
check('Bai 11: phanh v=10,a=5 -> 10m; v=20 -> 40m gap 4 (mo hinh ghi gia dinh)',
  near(brakingDistanceM(10, 5), 10) && near(brakingDistanceM(20, 5), 40));
check('Bai 13: T=1/440 s -> f=440 Hz',
  near(soundFrequencyHz(1 / 440), 440, 1e-6));
check('KHTN8 giu 45/47, KHTN9 giu 48/51',
  KHTN8_LESSON_INDEX.filter((l) => l.workflowRef).length === 45 &&
  KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).length === 48);

console.log(`\nTong: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
