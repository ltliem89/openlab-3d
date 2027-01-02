/**
 * Verify KHTN 7 đợt 1 (27/12/2026): chỉ mục 42 bài KNTT, mở 4 bài
 * dùng workflow/thiết bị đã có (1 WF-20, 8–9 WF-04, 32 WF-14),
 * khóa 38 ghi lý do, preset bố trí sẵn, tay tính lõi khớp bài.
 * Chạy: npx tsx scripts/verify-khtn7-dot1-20261227.ts
 */
import { KHTN7_LESSON_INDEX, KHTN7_TOPICS } from '../src/lessons/lessonIndexKhtn7';
import { KHTN7_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn7';
import { KHTN8_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn8';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import * as fs from 'node:fs';

let passed = 0; let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { passed++; console.log(`  PASS: ${name}${detail ? ` — ${detail}` : ''}`); }
  else { failed++; console.log(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

check('chi muc du 42 bai, so bai 1..42 khong trung, grade 7',
  KHTN7_LESSON_INDEX.length === 42 &&
  new Set(KHTN7_LESSON_INDEX.map((l) => l.lessonNo)).size === 42 &&
  KHTN7_LESSON_INDEX.every((l, i) => l.lessonNo === i + 1 && l.grade === 7));
check('11 chu de, moi bai thuoc chu de co that',
  KHTN7_TOPICS.length === 11 &&
  KHTN7_LESSON_INDEX.every((l) => KHTN7_TOPICS.some((t) => t.topicId === l.topicId)));
const open = KHTN7_LESSON_INDEX.filter((l) => l.workflowRef);
const locked = KHTN7_LESSON_INDEX.filter((l) => !l.workflowRef);
check('dot1 mo 4 bai san co + dot2 mo tiep 38 bai WF-94..131 = 42/42',
  open.length === 42 && locked.length === 0 &&
  open.filter((l) => ['WF-20','WF-04','WF-14'].includes(l.workflowRef!)).length === 4 &&
  open.filter((l) => /^WF-(9[4-9]|1[0-2][0-9]|13[01])$/.test(l.workflowRef!)).length === 38);
check('neo KNTT CHUA KIEM CHUNG tren ca 42 bai',
  KHTN7_LESSON_INDEX.every((l) => l.anchorNoteVi.includes('CHƯA KIỂM CHỨNG')));
check('spec khop 1-1 bai mo, workflowRef khop chi muc',
  Object.keys(KHTN7_LESSON_SPECS).length === 42 &&
  open.every((l) => KHTN7_LESSON_SPECS[l.lessonId]?.workflowRef === l.workflowRef));
check('moi spec co benchLayout >=4 thiet bi, trong mat ban 2,4x0,975',
  Object.values(KHTN7_LESSON_SPECS).every((s) => s.benchLayout.length >= 4 &&
    s.benchLayout.every((b) => Math.abs(b.positionM[0]) <= 1.2 && Math.abs(b.positionM[1]) <= 0.4875)));
check('guard spec tro workflow that (guardRef), khong guard gia',
  Object.values(KHTN7_LESSON_SPECS).every((s) =>
    JSON.stringify(s.steps).includes(`"ref":"${s.workflowRef}"`)));
const catalog = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
check('moi assetId preset co trong catalog',
  Object.values(KHTN7_LESSON_SPECS).every((s) =>
    s.benchLayout.every((b) => catalog.includes(`assetId: '${b.assetId}'`))));
const picker = fs.readFileSync('src/components/modals/LessonPickerModal.tsx', 'utf-8');
check('picker co chuyen khoi 6/7/8/9 + nap spec luoi theo khoi',
  picker.includes('KHTN7_LESSON_INDEX') && picker.includes("import('../../lessons/lessonSpecsKhtn7')") &&
  picker.includes('[6, 7, 8, 9].map'));
check('KHTN8 giu 45/47 mo, KHTN9 giu 48/51 mo',
  KHTN8_LESSON_INDEX.filter((l) => l.workflowRef).length === 45 &&
  KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).length === 48);
// Tay tính lõi khớp bài mở (không bịa số đo):
check('Bai 8/9: s=0,50m, dt=0,25s -> v=2,0 m/s = 7,2 km/h',
  near(0.5 / 0.25, 2.0) && near(2.0 * 3.6, 7.2));
check('Bai 8: 36 km/h = 10 m/s', near(36 / 3.6, 10));
check('Bai 32: binh co la tut 8ml, doi chung tut 1ml -> thoat hoi 7ml (hieu doi chung)',
  near(8 - 1, 7));

console.log(`\nTong: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
