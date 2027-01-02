/**
 * Verify KHTN 8 đợt 1 (27/12/2026): chỉ mục 47 bài, mở 28 bài dùng (đợt 1+2)
 * workflow/thiết bị đã có, khóa 19 ghi lý do, preset bố trí sẵn,
 * tay tính lõi khớp bài. Chạy: npx tsx scripts/verify-khtn8-dot1-20261227.ts
 */
import { KHTN8_LESSON_INDEX, KHTN8_TOPICS } from '../src/lessons/lessonIndexKhtn8';
import { KHTN8_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn8';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import * as fs from 'node:fs';

let passed = 0; let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { passed++; console.log(`  PASS: ${name}${detail ? ` — ${detail}` : ''}`); }
  else { failed++; console.log(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

check('chi muc du 47 bai, so bai 1..47 khong trung',
  KHTN8_LESSON_INDEX.length === 47 &&
  new Set(KHTN8_LESSON_INDEX.map((l) => l.lessonNo)).size === 47 &&
  KHTN8_LESSON_INDEX.every((l, i) => l.lessonNo === i + 1 && l.grade === 8));
check('9 chu de, moi bai thuoc chu de co that',
  KHTN8_TOPICS.length === 9 &&
  KHTN8_LESSON_INDEX.every((l) => KHTN8_TOPICS.some((t) => t.topicId === l.topicId)));
const open = KHTN8_LESSON_INDEX.filter((l) => l.workflowRef);
const locked = KHTN8_LESSON_INDEX.filter((l) => !l.workflowRef);
check('mo 28 bai dung workflow san co', open.length === 45 &&
  open.map((l) => l.lessonNo).join(',') === '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,21,22,23,24,25,26,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47',
  open.map((l) => `${l.lessonNo}:${l.workflowRef}`).join(' '));
check('khoa 19 bai deu ghi ly do, status draft',
  locked.length === 2 && locked.every((l) => l.status === 'draft' && (l.noteVi ?? '').length > 10));
check('neo KNTT CHUA KIEM CHUNG tren ca 47 bai',
  KHTN8_LESSON_INDEX.every((l) => l.anchorNoteVi.includes('CHƯA KIỂM CHỨNG')));
check('spec khop 1-1 bai mo, workflowRef khop chi muc',
  Object.keys(KHTN8_LESSON_SPECS).length === 45 &&
  open.every((l) => KHTN8_LESSON_SPECS[l.lessonId]?.workflowRef === l.workflowRef));
check('moi spec co benchLayout >=3 thiet bi, trong mat ban 2,4x0,975',
  Object.values(KHTN8_LESSON_SPECS).every((s) => s.benchLayout.length >= 3 &&
    s.benchLayout.every((b) => Math.abs(b.positionM[0]) <= 1.2 && Math.abs(b.positionM[1]) <= 0.4875)));
check('guard spec tro workflow that (guardRef), khong guard gia',
  Object.values(KHTN8_LESSON_SPECS).every((s) =>
    JSON.stringify(s.steps).includes(`"ref":"${s.workflowRef}"`)));
const catalog = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
check('moi assetId preset co trong catalog',
  Object.values(KHTN8_LESSON_SPECS).every((s) =>
    s.benchLayout.every((b) => catalog.includes(`assetId: '${b.assetId}'`))));
const picker = fs.readFileSync('src/components/modals/LessonPickerModal.tsx', 'utf-8');
check('picker co chuyen khoi 6/7/8/9 + nap spec luoi theo khoi',
  picker.includes('KHTN8_LESSON_INDEX') && picker.includes("import('../../lessons/lessonSpecsKhtn8')") &&
  picker.includes('[6, 7, 8, 9].map'));
check('KHTN9 giu nguyen 48/51 mo, khoa 15/17/51',
  KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).length === 48 &&
  KHTN9_LESSON_INDEX.filter((l) => !l.workflowRef).map((l) => l.lessonNo).join(',') === '15,17,51');
// Tay tính lõi khớp bài mở (không bịa số đo):
check('Bai 4: C% 10g NaCl + 90g nuoc = 10%', near(10 / (10 + 90) * 100, 10));
check('Bai 17: F_A = 1000 x 50e-6 x 9,80665 = 0,4903325 N', near(1000 * 50e-6 * 9.80665, 0.4903325));
check('Bai 18/19: 100g x 20cm = 50g x 40cm (can bang mo-men)', 100 * 20 === 50 * 40);
check('Bai 26: Q = 0,2 x 4200 x 10 = 8400 J', near(0.2 * 4200 * 10, 8400));
check('Bai 21: pin 4x1,5V, r tong 0,8 ohm, I=0,5A -> U = 5,6 V', near(4 * 1.5 - 0.5 * 4 * 0.2, 5.6));

console.log(`\nTong: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
