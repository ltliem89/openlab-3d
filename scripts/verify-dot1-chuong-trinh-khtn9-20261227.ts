import { readFileSync } from 'node:fs';
import { KHTN9_LESSON_INDEX, KHTN9_TOPICS } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS, loadLessonSpec } from '../src/lessons/lessonSpecsKhtn9';
import { lessonPickerEnabled } from '../src/lessons/lessonTypes';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };
const byNo = new Map(KHTN9_LESSON_INDEX.map((l) => [l.lessonNo, l]));
const count = (r: string) => KHTN9_LESSON_INDEX.filter((l) => l.readiness === r).length;

check('chi muc du 51 bai', KHTN9_LESSON_INDEX.length === 51);
check('lessonNo 1..51 du, khong trung', KHTN9_LESSON_INDEX.every((l, i) => l.lessonNo === i + 1));
check('lessonId duy nhat', new Set(KHTN9_LESSON_INDEX.map((l) => l.lessonId)).size === 51);
check('10 chu de, moi bai thuoc chu de co that',
  KHTN9_TOPICS.length === 10 && KHTN9_LESSON_INDEX.every((l) => KHTN9_TOPICS.some((t) => t.topicId === l.topicId)));
check('readiness 49 ready-now / 1 needs (Bai 6 khoa P0-1) / 1 theory (Bai 51)',
  count('ready-now') === 49 && count('needs-equipment') === 1 && count('theory-model') === 1);
check('ready-now 1..50 tru Bai 6 khoa',
  KHTN9_LESSON_INDEX.filter((l) => l.readiness === 'ready-now').map((l) => l.lessonNo).join(',')
    === '1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50');
check('neo CHUA KIEM CHUNG sach in ca 51', KHTN9_LESSON_INDEX.every((l) => l.anchorNoteVi.includes('CHƯA KIỂM CHỨNG')));
check('bai co workflow pending-teacher-review, Bai 6 khoa draft',
  KHTN9_LESSON_INDEX.every((l) => l.workflowRef
    ? l.status === 'pending-teacher-review' : l.status === 'draft'));
check('draft khong workflowRef (khong gia chay)',
  KHTN9_LESSON_INDEX.filter((l) => l.status === 'draft').every((l) => !l.workflowRef));
check('bai chua chay co noteVi ly do',
  KHTN9_LESSON_INDEX.filter((l) => !l.workflowRef).every((l) => Boolean(l.noteVi)));
check('50 bai co workflow that (tru Bai 6 khoa)',
  KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).map((l) => l.lessonNo).join(',') === '1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51');
check('workflowRef dung thu tu bai',
  KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).map((l) => l.workflowRef).join(',')
    === 'WF-20,WF-16,WF-17,WF-23,WF-07,WF-21,WF-06,WF-06,WF-22,WF-12,WF-13,WF-18,WF-19,WF-214,WF-52,WF-215,WF-31,WF-32,WF-36,WF-33,WF-37,WF-38,WF-39,WF-40,WF-41,WF-34,WF-42,WF-43,WF-35,WF-53,WF-54,WF-55,WF-56,WF-57,WF-44,WF-24,WF-27,WF-28,WF-29,WF-30,WF-45,WF-46,WF-25,WF-26,WF-47,WF-48,WF-49,WF-50,WF-51,WF-58');
check('spec du 50, khop index',
  Object.keys(KHTN9_LESSON_SPECS).length === 50
  && KHTN9_LESSON_INDEX.filter((l) => l.workflowRef)
    .every((l) => KHTN9_LESSON_SPECS[l.lessonId]?.workflowRef === l.workflowRef));
check('spec pending + neo + guardRef + thiet bi',
  Object.values(KHTN9_LESSON_SPECS).every((s) => s.status === 'pending-teacher-review'
    && s.anchorNoteVi.includes('CHƯA KIỂM CHỨNG') && s.equipmentArchetypes.length > 0
    && JSON.stringify(s.steps).includes('guardRef')));
check('khong spec cho bai draft', KHTN9_LESSON_INDEX.filter((l) => l.status === 'draft')
  .every((l) => !KHTN9_LESSON_SPECS[l.lessonId]));
check('rollback flag off/on', lessonPickerEnabled({ getItem: () => 'off' }) === false
  && lessonPickerEnabled({ getItem: () => null }) === true);
const app = readFileSync('src/App.tsx', 'utf8');
check('App an nut Chon bai khi flag off', app.includes('{lessonPickerEnabled() && (')
  && app.includes('data-hand-clickable="lesson-picker-open"'));
check('App khong import barrel experiments / lessonSpecs tinh',
  !/from '\.\/experiments'/.test(app) && !app.includes('lessonSpecsKhtn9'));
const modal = readFileSync('src/components/modals/LessonPickerModal.tsx', 'utf8');
check('modal khoa bai chua co workflow + dynamic import spec',
  modal.includes('disabled={!runnable}') && modal.includes("await import('../../lessons/lessonSpecsKhtn9')"));
check('loadLessonSpec Bai 12 WF-13', (await loadLessonSpec(byNo.get(12)!.lessonId))?.workflowRef === 'WF-13');
check('loadLessonSpec Bai 6 khoa null', (await loadLessonSpec(byNo.get(6)!.lessonId)) === null);

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
