/**
 * Vòng 72 (S-9/S-10) — ma trận WF×tay + tài liệu giáo viên.
 * Vòng doc: 2 markdown trong docs/implementation + script này.
 * Không sửa src/, không key i18n mới, chunk +0 B.
 *
 * §1 Ma trận: 62 hàng (15 mở bài + 47 bước), 7 cột nội dung,
 *   0 ô trống, cột cảm giác chưa đo, khởi động F1, WF-11 caveat.
 * §2 Mức tay đúng 4 mức + lý do; từ cấm ngoài tiêu đề verbatim;
 *   stepId/tiêu đề/reasonKey khớp grep trên cây lúc rà.
 * §3 Tài liệu giáo viên: 7 mục, kịch bản 8 mốc, 4 nhãn QĐ-24/26,
 *   câu QĐ-51 nguyên văn, Bắt đầu QĐ-53, C1-04, rumble, M8,
 *   khóa preset; không bịa mã/số; tuyên bố cấm chỉ trong câu chặn.
 * §4 i18n: vi/en đủ cặp, 0 key S-9/S-10, docs không vào src.
 * §5 Hồi quy: dist chunk chính bằng số M0-1 cây master 792.532 B,
 *   tổng JS 3.900.635 B (re-baseline 11/12/2026 sau build 16:03,
 *   master đo lại khi land), trần 1.048.576 B;
 *   47 bước và F1 còn nguyên. Chạy script SAU build — thiếu dist
 *   là FAIL, không skip lặng. tsc/build chạy riêng trước script.
 *
 * Chưa đo ở script này (ghi rõ): tay thật/lớp thật GĐ-D và GĐ-B,
 * setup WF-11, chờ sôi thật, mức ồn rumble.
 *
 * Chạy: npx vite build && npx tsx scripts/verify-vong72-s9-s10.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import {
  ensureEnTableLoaded,
  ensureViTableLoaded,
} from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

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
function readFile(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
}
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}

const MATRIX_REL = 'docs/implementation/MA_TRAN_WF_TAY_S9.md';
const TEACHER_REL = 'docs/implementation/TAI_LIEU_GIAO_VIEN_TIET_DUNG_TAY_S10.md';
const matrix = readFile(MATRIX_REL);
const teacher = readFile(TEACHER_REL);
const workflowsSrc = readFile('src/experiments/ExperimentWorkflows.ts');
const stackSrc = readFile('src/experiments/wf11HeatingStack.ts');

const rows = matrix
  .split('\n')
  .filter((l) => /^\| WF/.test(l))
  .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
const stepRows = rows.filter((r) => /WF\d+-STEP-\d+/.test(r[0]));
const openRows = rows.filter((r) => /MO-BAI/.test(r[0]));
const LEVELS = ['LÀM ĐƯỢC CÓ ĐIỀU KIỆN', 'LÀM ĐƯỢC', 'CẦN CHUỘT', 'KHÔNG ÁP DỤNG'];

console.log('§1 Ma trận S-9');
check(matrix.slice(0, 600).includes('BẢN NHÁP TẦNG LOGIC — chưa kiểm tay thật'), 'A5 nhãn BẢN NHÁP TẦNG LOGIC ở đầu ma trận');
check(rows.length === 62, 'A1 ma trận đủ 62 hàng', `đếm ${rows.length}`);
check(openRows.length === 15, 'A1 đủ 15 hàng mở bài', `đếm ${openRows.length}`);
check(stepRows.length === 47, 'A1 đủ 47 hàng bước', `đếm ${stepRows.length}`);
check(rows.every((r) => r.length === 8), 'A1 mỗi hàng đủ 8 cột gồm cột Hàng');
check(rows.every((r) => r.every((c) => c.length > 0)), 'A1 0 ô trống trong bảng ma trận');
const group12 = stepRows.filter((r) => /^WF0[158]-STEP|^WF11-STEP|^WF12-STEP/.test(r[0]));
check(group12.length === 17 && group12.every((r) => !r.join(' ').includes('CHƯA RÀ')), 'A1 nhóm 1+2 đủ 17 bước, 0 ô CHƯA RÀ', `đếm ${group12.length}`);
const group3Unrated = stepRows.filter((r) => !group12.includes(r) && r.join(' ').includes('CHƯA RÀ')).length;
check(group3Unrated <= 5, 'A1 nhóm 3 CHƯA RÀ tối đa 5 hàng', `đếm ${group3Unrated}`);
check(rows.every((r) => r[3] === 'chưa đo'), 'A1 cột tay cảm giác mọi hàng ghi chưa đo');
check(rows.every((r) => r[1].includes('MỞ ĐƯỢC')), 'A4 cột khởi động mọi hàng ghi MỞ ĐƯỢC trên cây lúc rà');
const pilotWf = ['WF-01', 'WF-08', 'WF-12'];
check(openRows.filter((r) => pilotWf.some((w) => r[0].startsWith(w))).every((r) => r[1].includes('pilot')), 'A4 hàng mở bài pilot ghi pilot tự mở');
check(openRows.filter((r) => !pilotWf.some((w) => r[0].startsWith(w))).every((r) => r[1].includes('nút chọn bài F1')), 'A4 hàng mở bài ngoài pilot ghi nút chọn bài F1');
const wf11Rows = stepRows.filter((r) => r[0].startsWith('WF11-'));
check(wf11Rows[0][6].includes('s1i') && wf11Rows[0][2].includes('0,05'), 'A10 WF-11 bước 1 có caveat s1i lệch biên 0,05 m');
check(wf11Rows[2][6].includes('22') && wf11Rows[2][7].includes('106 s'), 'A10 WF-11 bước 3 có s3d 22 s tạm và 106 s TẠM');
check(wf11Rows.map((r) => r.join(' ')).join(' ').includes('Bắt đầu'), 'A10 hàng WF-11 có bấm Bắt đầu khi châm lửa');
check(stepRows.find((r) => r[0].startsWith('WF01-STEP-01'))![7].includes('V68'), 'A10 WF-01 bước 1 cột ghi chú khớp V68');
check(stepRows.find((r) => r[0].startsWith('WF02-STEP-02'))![7].includes('65'), 'A10 WF-02 bước 2 ghi band 65 tới 80 của V71');
check(stepRows.find((r) => r[0].startsWith('WF03-STEP-02'))![7].includes('V71'), 'A10 WF-03 bước 2 ghi điều kiện V71');
check(stepRows.find((r) => r[0].startsWith('WF15-STEP-01'))![7].includes('V71'), 'A10 WF-15 bước 1 ghi kiểm tra lại của V71');

console.log('§2 Mức tay, từ cấm, địa chỉ');
check(rows.every((r) => LEVELS.some((lv) => r[2].startsWith(lv))), 'A2 cột tay logic mọi hàng đúng 1 trong 4 mức');
check(rows.every((r) => r[2].includes(' — ') && r[2].length > 30), 'A2 mọi ô mức tay có lý do sau dấu gạch');
const bannedScan = rows.map((r) => r.slice(1).join(' ')).join('\n');
check(!/có thể|plausibly|khoảng/i.test(bannedScan), 'A2 0 từ mơ hồ ngoài cột tiêu đề verbatim');
const srcStepIds = [...workflowsSrc.matchAll(/stepId:\s*'(WF\d+-STEP-\d+)'/g)].map((m) => m[1]);
const matrixStepIds = stepRows.map((r) => r[0].match(/WF\d+-STEP-\d+/)![0]);
check(srcStepIds.length === 47 && matrixStepIds.every((id) => srcStepIds.includes(id)), 'A3 47 stepId ma trận khớp ExperimentWorkflows');
const srcTitles = [...workflowsSrc.matchAll(/titleVi:\s*'([^']+)'/g)].map((m) => m[1]);
check(stepRows.every((r) => srcTitles.some((t) => r[0].includes(t))), 'A3 tiêu đề 47 bước verbatim khớp titleVi trên cây');
const matrixKeys = [...new Set([...matrix.matchAll(/guard\.[a-z0-9.]+/g)].map((m) => m[0]))];
const srcGuardText = workflowsSrc + stackSrc;
check(matrixKeys.length > 40 && matrixKeys.every((k) => srcGuardText.includes(k)), 'A3 mọi reasonKey trong ma trận tồn tại trên cây', `đếm ${matrixKeys.length}`);
check(openRows.every((r, i) => r[0].startsWith(`WF-${String(i + 1).padStart(2, '0')}-MO-BAI`)), 'A3 đủ 15 workflow WF-01 tới WF-15 theo thứ tự');
check(openRows.every((r) => r[2].startsWith('CẦN CHUỘT') && r[5].includes('V73')), 'Mở bài 15/15 CẦN CHUỘT, chặn bởi V73');

console.log('§3 Tài liệu giáo viên S-10');
check(teacher.slice(0, 600).includes('BẢN NHÁP — chưa chốt cho tới sau buổi đo tay thật GĐ-D'), 'A5 nhãn BẢN NHÁP ở đầu tài liệu giáo viên');
check([1, 2, 3, 4, 5, 6, 7].every((n) => teacher.includes(`## ${n}.`)), 'A5 tài liệu đủ 7 mục');
const mocRows = teacher.split('\n').filter((l) => /^\| (0:|1:|Quá 2:00|Camera không nhận tay)/.test(l));
check(mocRows.length === 8, 'A5 kịch bản đủ 8 mốc', `đếm ${mocRows.length}`);
check(['0:00–0:20', '0:20–0:40', '0:40–1:00', '1:00–1:30', '1:30–1:45', '1:45–2:00'].every((t) => teacher.includes(t)), 'A5 kịch bản đủ 6 mốc thời gian tuyệt đối');
check(teacher.includes('~70 ml') && teacher.includes('65 tới 80'), 'A8 nhãn 1 đích rót và band');
check(teacher.includes('chọn mẫu đo bằng nút preset'), 'A8 nhãn 2 WF-15 preset');
check(teacher.includes('28,33'), 'A8 nhãn 3 điểm nỗ lực thử WF-04');
check(teacher.includes('dung sai chọn vật bằng cử chỉ chụm'), 'A8 nhãn 4 bán kính cầm');
check(teacher.includes('đó là vật lý thật') && teacher.includes('đặt lại cốc đúng tâm lưới'), 'A8 câu chẩn đoán QĐ-51 nguyên văn');
check(teacher.includes('Bấm Bắt đầu ngay khi châm lửa'), 'A8 hướng dẫn bấm Bắt đầu QĐ-53');
check(teacher.includes('năng lượng đi vào làm bay hơi nước'), 'A8 câu trả lời C1-04');
check(teacher.includes('máy sẽ kêu liên tục'), 'A8 dòng rumble');
check(teacher.includes('demo trước khi bắt đầu bài') && teacher.includes('đợi 5 s sau chuột cuối'), 'A8 ba quy tắc demo và đo M8');
check(teacher.includes('khóa đường hướng dẫn tự động'), 'A8 câu khóa preset');
check(matrix.includes('khi đồ đã ở trên bàn') && teacher.includes('khi đồ đã ở trên bàn'), 'A8 caveat khi đồ đã ở trên bàn ở cả 2 file');
check(teacher.includes('đóng tab') && teacher.includes('theo phiên'), 'S-11 đổi học sinh đóng tab, đồng ý theo phiên');
check(teacher.includes('3 lần liên tiếp') && teacher.includes('30 s') && teacher.includes('quá 2 lần'), 'Xử lý kẹt đủ ngưỡng gợi ý và làm mẫu');
const curriculumSrc = readFile('src/data/curriculumMap.ts');
check(count(curriculumSrc, "status: 'pending-teacher-review'") === 15 && teacher.includes('không tự gán mã'), 'A6 chương trình 15/15 chờ duyệt, tài liệu không tự gán mã');
const no85 = (matrix + teacher).split('không đối chiếu với 85 g').join('');
check(!/85\s*g|85\.0/.test(no85), 'A6 0 số 85 g dùng làm số đo ngoài mệnh đề phủ định');
const noQuote = teacher.split('\n').filter((l) => !l.includes('vật lý thật')).join('\n');
check(!/lux/i.test(noQuote) && !/\d+\s*cm/.test(noQuote), 'A6 0 số lux và cm ngoài đoạn trích QĐ-51');
check(teacher.includes('số mô phỏng') && teacher.includes('141,75'), 'A6 chờ sôi ghi số mô phỏng kèm số harness');
check(!/\(V\d+\)/.test(matrix + teacher), 'A6 0 token số vòng dạng ngoặc đơn');
const claimLines = (matrix + '\n' + teacher).split('\n').filter((l) => /vừa 1 tiết|vừa một tiết|guard WF-11 đã đúng/.test(l));
check(claimLines.every((l) => /không tuyên bố|chặn|Chặn/.test(l)), 'A9 tuyên bố cấm chỉ xuất hiện trong câu chặn', `dòng ${claimLines.length}`);

console.log('§4 i18n và ranh giới doc');
function flattenKeys(obj: unknown, prefix = '', out: string[] = []): string[] {
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      flattenKeys(v, prefix ? `${prefix}.${k}` : k, out);
    }
  } else out.push(prefix);
  return out;
}
const viKeys = flattenKeys(STRINGS_VI).sort();
const enKeys = flattenKeys(STRINGS_EN).sort();
check(viKeys.length === enKeys.length && viKeys.every((k, i) => k === enKeys[i]), 'A7 i18n vi và en đủ cặp', `vi ${viKeys.length}, en ${enKeys.length}`);
check(!viKeys.some((k) => /s9|s10|maTran|taiLieuGiaoVien/i.test(k)), 'A7 0 key i18n mới cho S-9 và S-10');
function walk(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(ent.name)) out.push(p);
  }
  return out;
}
const srcText = walk(path.join(process.cwd(), 'src')).map((p) => fs.readFileSync(p, 'utf-8')).join('\n');
check(!srcText.includes('MA_TRAN_WF_TAY_S9') && !srcText.includes('TAI_LIEU_GIAO_VIEN_TIET_DUNG_TAY_S10'), 'A7 docs S-9 và S-10 không được import vào src');

console.log('§5 Hồi quy chunk và F1');
const distAssets = path.join(process.cwd(), 'dist/assets');
check(fs.existsSync(distAssets), 'A7 dist tồn tại sau build');
const jsFiles = fs.existsSync(distAssets) ? fs.readdirSync(distAssets).filter((f) => f.endsWith('.js')) : [];
const mainFile = jsFiles.find((f) => /^index-.*\.js$/.test(f));
const mainSize = mainFile ? fs.statSync(path.join(distAssets, mainFile)).size : -1;
const totalJs = jsFiles.reduce((sum, f) => sum + fs.statSync(path.join(distAssets, f)).size, 0);
check(mainSize === 805090, 'A7 chunk chính bằng số build tươi 805.090 B (re-baseline 12/12/2026 chốt cuối sáng: sai số dụng cụ + buông vật rơi)', `đo ${mainSize}`);
// Re-baseline 11/12/2026: dist build lại 16:03 sau sửa giao diện bản đồ
// trong suốt + camera sát đáy, tổng JS 3.900.254 → 3.900.635 B (+381 B,
// entry giữ nguyên 792.532 B).
check(totalJs === 3923435, 'A7 tổng JS bằng số build tươi 3.923.435 B (re-baseline 12/12/2026 chốt cuối sáng, +1.042 B so nền 3.922.393 B trước)', `đo ${totalJs}`);
check(mainSize > 0 && mainSize < 1048576, 'A7 chunk chính dưới trần cứng 1.048.576 B');
check(srcStepIds.length === 47, 'A7 ExperimentWorkflows giữ 47 bước, V72 không sửa src');
check(readFile('src/components/modals/CurriculumMapModal.tsx').includes('workflow-select'), 'A7 F1 nút chọn bài còn nguyên');
check(readFile('src/three-runtime/LabViewport3D.tsx').includes('openlab:start-workflow'), 'A7 F1 listener mở bài còn nguyên');

console.log(`\nV72 S-9/S-10: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
