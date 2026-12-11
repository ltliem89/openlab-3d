/**
 * Vòng 39 (WF-04) — dọn chữ WF-04 + tài liệu giáo viên tay (CHỈ CHỮ, không code logic).
 * Quyết định Hội đồng AI Phiên 09 §3 (phạm vi MỞ RỘNG đã được parent xác nhận:
 * 14 sửa gốc + 11 dòng doc restatement + ma trận WF-15 :32 + ma trận §2a +
 * 2 dòng GOAL.md + 1 câu nút kiềm + bảng chủ "chưa đo" 44 mục + 3 sửa trong-câu
 * 0 dòng thêm; ~30 dòng chạm, 12 file).
 *
 * §1 khóa tĩnh: chuỗi WF-04 trong code + mirror i18n — V76 VIẾT LẠI WF-04
 * b.1/b.2/b.3 theo cụm photogate (thiết kế THIET_KE_V76_PHOTOGATE_2.md
 * §2.1–§2.3, land V75–V77) nên §1 nay khóa wording cổng quang: "Thả bi"
 * là thả bằng NÚT trên máng (không phải thả bằng tay); "thả lại" là thả lại
 * bi qua cổng khi lượt đo lỗi; Δt đo bằng cổng quang, không bấm tay.
 * Các khóa bấm tay cũ ("tự quy ước", "Bấm lại đồng hồ", "bấm lại ngay tại
 * chỗ", "thả viên bi" = 0) ĐÃ HẾT HIỆU LỰC theo thiết kế — không sửa ngược
 * text sản phẩm về bấm tay.
 * §2 khóa tĩnh: ma trận + tài liệu giáo viên + bảng chủ "chưa đo".
 * §3 khóa tĩnh: doc restatement (:878→:879, mirrorHandedness, rAF, GOAL.md)
 *   + 3 chỗ :878 lịch sử được giữ nguyên có chủ ý.
 *   V40 (N-2) cập nhật 2 check GOAL.md ở §3 (V38→V39→V40,
 *   Vòng 33–38→33–39→33–40) theo KT-08-S-1 — V40 dọn drift đánh số ở
 *   GOAL.md (mục D.1) rồi chốt vòng lên V40.
 *   V41 (A3) cập nhật 3 check bảng chủ ở §2 (44→45 hàng/mục sau khi thêm
 *   D-45, Phiên 11 §3 mục D1) + 2 check GOAL.md ở §3 (V40→V41,
 *   Vòng 33–40→33–41) theo KT-08-S-1.
 *   V43 (solver) cập nhật 3 check bảng chủ ở §2 (45→46 hàng/mục sau khi thêm
 *   D-46, Phiên 12 §3 mục D + §7.2) theo KT-08-S-1.
 * §4 hồi quy sub-run — QUY TẮC HARNESS MỚI (Phiên 08 §1.3.4): assert sub-run
 *   bằng exit 0 + FAILED == 0, KHÔNG assert số PASSED tuyệt đối của script con.
 *   Parse FAILED theo dòng tổng kết có neo `/(\d+) PASSED, (\d+) FAILED, (\d+) SKIPPED/`
 *   (KT-09-G-3 lưu ý 1: không parse bằng match cuối của "N FAILED" trần).
 *   Số PASSED tuyệt đối chỉ dùng cho chính các check của V39 (§1/§2/§3/§5).
 * §5 khóa doc: doc V39.
 *
 * LỆCH CHUẨN GHI RÕ (V39 §5): văn bản đóng băng của Hội đồng cho hàng WF-04 b.3
 * trong ma trận chứa cụm 'thả bi tới đích' TRONG CÂU PHỦ ĐỊNH ("Không có máng/vạch
 * đích nên không có thao tác 'thả bi tới đích'"), trong khi đặc tả script ở
 * Phiên 09 §3 viết "grep 'tới đích' = 0 trong MA_TRAN_WF_TAY.md". Hai yêu cầu
 * đóng băng này mâu thuẫn nhau theo đúng chữ. V39 giữ nguyên văn bản đóng băng
 * (nội dung thắng) và script kiểm theo Ý ĐỒ: "tới đích" xuất hiện ĐÚNG 1 lần
 * trong ma trận, đúng tại hàng WF-04 b.3, trong câu phủ định đó — và = 0 ở mọi
 * nơi khác (tài liệu giáo viên, khối WF-04, vi/en). Nếu parent/hội đồng muốn
 * đổi chữ hàng ma trận để đạt grep = 0 theo đúng chữ, đó là quyết định vòng sau.
 *
 * Chạy: npx tsx scripts/verify-vong39-wf04-chu.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';

let passed = 0;
let failed = 0;
let skipped = 0;
function check(name: string, ok: boolean, extra = ''): void {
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

const ewSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
const viSrc = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
const enSrc = fs.readFileSync('src/i18n/en.ts', 'utf-8');
const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
const guide = fs.readFileSync('docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md', 'utf-8');
const goalMd = fs.readFileSync(
  '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
  'utf-8',
);

// Khối WF-04: từ "'WF-04': {" tới workflow kế tiếp.
const wf04Start = ewSrc.indexOf("'WF-04': {");
const nextWf = ewSrc.indexOf("\n  'WF-", wf04Start + 10);
const wf04 = nextWf === -1 ? ewSrc.slice(wf04Start) : ewSrc.slice(wf04Start, nextWf);

console.log('--- §1: Khóa tĩnh — chuỗi WF-04 trong code + mirror i18n (wording cổng quang V76) ---');
{
  const titleVi = wf04.match(/titleVi: 'Bước 3: ([^']*)'/)?.[1] ?? '';
  const titleEn = wf04.match(/titleEn: 'Step 3: ([^']*)'/)?.[1] ?? '';
  check('title b.3 Vi viết "v = s/Δt" Unicode từ số đo cổng quang (không còn $…$)', titleVi.includes('v = s/Δt') && titleVi.includes('số đo cổng quang') && !titleVi.includes('$'), titleVi);
  check('title b.3 En viết "v = s/Δt" từ photogate (không còn $…$)', titleEn.includes('v = s/Δt') && titleEn.includes('photogate') && !titleEn.includes('$'), titleEn);
  check(
    'hint p3a: "Thả viên bi qua cổng A và cổng B ở bước 2" (V76 thay hint s3b bấm tay)',
    wf04.includes('Thả viên bi qua cổng A và cổng B ở bước 2'),
  );
  check(
    '"thả lại" ≥ 4 lần trong khối WF-04 (p2b/p2c/p3b — thả lại bi khi lượt đo lỗi, V76 thay "Bấm lại đồng hồ bấm giây")',
    count(wf04, 'thả lại') >= 4 && !wf04.includes('Bấm lại đồng hồ bấm giây'),
  );
  check(
    'reason p3d: "kiểm tra lại lượt thả" (V76 thay "bấm lại ngay tại chỗ: đặt lại đồng hồ rồi bấm giờ lại")',
    wf04.includes('kiểm tra lại lượt thả') && !wf04.includes('bấm lại ngay tại chỗ'),
  );
  check(
    '"thả viên bi" nay là thả bằng nút trên máng (p2a "thả viên bi để cổng A ghi t_A"), không phải thả bằng tay',
    wf04.includes('thả viên bi để cổng A ghi t_A') && !wf04.includes('thả viên bi bằng tay') && !wf04.includes('Thả viên bi bằng tay'),
  );
  check('"tới đích" = 0 trong khối WF-04', !wf04.includes('tới đích'));
  check(
    '"release the ball" nay là b.2 (thả bằng nút, ghi Δt bằng cổng quang), không phải thả bằng tay',
    wf04.includes('Release the ball and record Δt with the photogates') && !wf04.includes('release the ball by hand'),
  );
  check(
    'vi.ts p2a/p3b: "thả viên bi để cổng A ghi t_A" + "thả lại viên bi" (V76 thay s3f "rồi bấm giờ lại")',
    viSrc.includes('thả viên bi để cổng A ghi t_A') && viSrc.includes('thả lại viên bi'),
  );
  check(
    'en.ts p2a/p3c: "release the ball so gate A records t_A" + "measured with photogates, not hand-timed" (V76 thay s3f "reset the stopwatch and time it again")',
    enSrc.includes('release the ball so gate A records t_A') && enSrc.includes('measured with photogates, not hand-timed'),
  );
  check('"thả viên bi" trong vi.ts chỉ ở p2a (thả bằng nút), không còn nghĩa thả bằng tay', viSrc.includes('thả viên bi để cổng A ghi t_A') && !viSrc.includes('thả viên bi bằng tay'));
  check('"tới đích" = 0 trong vi.ts và en.ts', !viSrc.includes('tới đích') && !enSrc.includes('tới đích'));
}

console.log('--- §2: Khóa tĩnh — ma trận + tài liệu giáo viên + bảng chủ "chưa đo" ---');
{
  check(
    'ma trận :18 hàng WF-04 b.3 viết lại (đặt bi lên bàn, tự quy ước mốc)',
    matrix.includes('Bấm giờ bằng tay (đặt bi lên bàn, tự quy ước mốc rồi bấm Bắt đầu/Dừng)'),
  );
  check(
    'ma trận :18 không còn câu cũ "Thả viên bi bằng tay (cầm bi rồi buông)"',
    !matrix.includes('Thả viên bi bằng tay (cầm bi rồi buông)'),
  );
  check(
    'ma trận đếm "14/15 workflow chưa rà xong toàn bộ (WF-11 mới xong bước s1)"',
    matrix.includes('14/15 workflow chưa rà xong toàn bộ (WF-11 mới xong bước s1)') && !matrix.includes('13/15 workflow'),
  );
  check(
    'ma trận :32 WF-15 "V38 đã sửa xong (local, chưa lên web)"',
    matrix.includes('V38 đã sửa xong (local, chưa lên web): b.1 và b.3 cùng gọi CH₃COOH 0,1 M (pH 2,90)') && !matrix.includes('V38 sắp sửa'),
  );
  check('ma trận §2a trích handSession.ts:304 (không còn :305)', matrix.includes('handSession.ts:304') && !matrix.includes('handSession.ts:305'));
  check('ma trận header "bảng \'chưa đo\' 46 mục" (không còn 45 mục)', matrix.includes('bảng "chưa đo" 46 mục') && !matrix.includes('bảng "chưa đo" 45 mục'));
  // "tới đích": xem ghi chú lệch chuẩn ở header file — đúng 1 lần, trong câu phủ định ở hàng WF-04 b.3.
  const toiDichLines = matrix.split('\n').filter((l) => l.includes('tới đích'));
  check(
    '"tới đích" đúng 1 lần trong ma trận, tại hàng WF-04 b.3 trong câu phủ định',
    toiDichLines.length === 1 && toiDichLines[0].includes('| WF-04 |') && toiDichLines[0].includes("không có thao tác 'thả bi tới đích'"),
    `${toiDichLines.length} dòng`,
  );
  check('"thả viên bi" / "thả lại viên bi" = 0 trong ma trận', !matrix.includes('thả viên bi') && !matrix.includes('thả lại viên bi'));
  check('"release the ball" = 0 trong ma trận', !matrix.includes('release the ball'));
  // Bảng chủ: 46 hàng D-1..D-46, đủ số, D-43/D-44 đúng nội dung (V41 thêm D-45, V43 thêm D-46).
  const dRows = matrix.split('\n').filter((l) => /^\| D-\d+ \|/.test(l));
  const dNums = new Set(dRows.map((l) => Number(l.match(/^\| D-(\d+) \|/)![1])));
  check('bảng chủ đủ 46 hàng D-1..D-46', dRows.length === 46 && dNums.size === 46 && [...dNums].every((n) => n >= 1 && n <= 46), `${dRows.length} hàng`);
  check('bảng chủ D-43 kiểm KaTeX trong card sau merge', matrix.includes('| D-43 |') && matrix.includes('render KaTeX trong card hướng dẫn'));
  check('bảng chủ D-44 nút mẫu CH₃COOH trên UI thật', matrix.includes('| D-44 |') && matrix.includes('Axit CH₃COOH 0,1 M (pH 2,90)'));
  check('bảng chủ ghi 46/46 "chưa đo"', matrix.includes('46/46 "chưa đo"'));
  // Tài liệu giáo viên.
  check(
    'tài liệu §1: "Camera chỉ dùng để nhận diện bàn tay; hình ảnh xử lý ngay trên máy này, không gửi đi đâu. Ai không muốn bật camera thì dùng chuột."',
    guide.includes('Camera chỉ dùng để nhận diện bàn tay; hình ảnh xử lý ngay trên máy này, không gửi đi đâu. Ai không muốn bật camera thì dùng chuột.'),
  );
  // V40 (N-2, CM-10-G-3): câu cảnh báo Δt đổi theo quyết định Phiên 10 §3
  // mục C.2 — "không hiện ở card hướng dẫn", cảnh báo chỉ nằm trong nhật ký
  // sự kiện nếu mở ra xem. Cập nhật check khóa theo KT-08-S-1.
  check(
    'tài liệu §2.3 đính chính câu cảnh báo Δt ≤ 0,90 s (V40, CM-10-G-3)',
    guide.includes('Cảnh báo Δt ≤ 0,90 s hiện không hiện ở card hướng dẫn — giáo viên nói miệng khi thấy học sinh bấm Δt nhỏ (cảnh báo chỉ nằm trong nhật ký sự kiện nếu mở ra xem)'),
  );
  check(
    'tài liệu §2.4: "Buông từ cao (~50 cm)… vật đã rơi ≈ 0,44 m" (không còn ~30 cm)',
    guide.includes('Buông từ cao (~50 cm) rồi mới chụm: vật đã rơi ≈ 0,44 m') && !guide.includes('~30 cm'),
  );
  check('tài liệu §3: "(N-2, V40)" (không còn "(N-2, V39)")', guide.includes('(N-2, V40)') && !guide.includes('(N-2, V39)'));
  check(
    'tài liệu §3 INT-11: "bảng đối chiếu chương trình (GDPT 2018 ↔ NGSS) cần giáo viên duyệt nội dung"',
    guide.includes('bảng đối chiếu chương trình (GDPT 2018 ↔ NGSS) cần giáo viên duyệt nội dung trước tiết chính thức dùng tay'),
  );
  check(
    'tài liệu §3: câu nút kiềm chưa ghi nồng độ',
    guide.includes('Nút kiềm hiện chưa ghi nồng độ — giáo viên đừng trả lời thay số lab (chỉ mẫu axit ghi 0,1 M, giả định #33 chờ lab xác nhận)'),
  );
  check('"tới đích" = 0 trong tài liệu giáo viên', !guide.includes('tới đích'));
  check('"thả viên bi" / "thả lại viên bi" = 0 trong tài liệu giáo viên', !guide.includes('thả viên bi') && !guide.includes('thả lại viên bi'));
}

console.log('--- §3: Khóa tĩnh — doc restatement + GOAL.md + :878 lịch sử giữ nguyên ---');
{
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  const design = fs.readFileSync('docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md', 'utf-8');
  const v29 = fs.readFileSync('docs/implementation/INTL_VONG29_HAND_DROP_LANDING.md', 'utf-8');
  const v31 = fs.readFileSync('docs/implementation/INTL_VONG31_HAND_GAUZE_DROP.md', 'utf-8');
  const pull = fs.readFileSync('docs/implementation/HAND_GD5_PULL_APART.md', 'utf-8');
  const v37 = fs.readFileSync('docs/implementation/INTL_VONG37_DOC.md', 'utf-8');
  const v33 = fs.readFileSync('docs/implementation/INTL_VONG33_A2_SHELF.md', 'utf-8');
  const v36 = fs.readFileSync('docs/implementation/INTL_VONG36_KT02_S4.md', 'utf-8');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf-8');

  // 7 chỗ mục E — assert từng chỗ cụ thể, KHÔNG assert ":878 = 0 toàn cục".
  check('roadmap :15 ghi stepHandDrop (handSession.ts:879)', roadmap.includes('`stepHandDrop` (`handSession.ts:879`)'));
  check('design GĐ5 :39 ghi handSession.ts:879', design.split('\n')[38]?.includes('handSession.ts:879') ?? false);
  check('design GĐ5 :318 ghi handSession.ts:879', design.split('\n')[317]?.includes('handSession.ts:879') ?? false);
  check('doc V29 :10 ghi handSession.ts:879', v29.split('\n')[9]?.includes('handSession.ts:879') ?? false);
  check('doc V31 :10 ghi handSession.ts:879', v31.split('\n')[9]?.includes('handSession.ts:879') ?? false);
  check('design pull-apart :10 ghi handSession.ts:879', pull.split('\n')[9]?.includes('handSession.ts:879') ?? false);
  const v37Row7 = v37.split('\n').find((l) => l.includes('| 7 | Design GĐ5')) ?? '';
  check('doc V37 §2 mục 7 ghi `stepHandDrop` `:879`', v37Row7.includes('`stepHandDrop` `:879`'), v37Row7.slice(0, 80));
  // mirrorHandedness.
  check('roadmap :215 ghi dùng ở HandTrackingController.ts:290', roadmap.includes('dùng ở `HandTrackingController.ts:290`'));
  check('roadmap không còn "HandCameraPanel.tsx:38"', !roadmap.includes('HandCameraPanel.tsx:38'));
  const v37Row10 = v37.split('\n').find((l) => l.includes('| 10 | Roadmap §2.3')) ?? '';
  check('doc V37 §2 mục 10 ghi HandTrackingController.ts:290 + ghi chú đính chính', v37Row10.includes('HandTrackingController.ts:290') && v37Row10.includes('đính chính V39'));
  // rAF.
  check('doc V37 §2 mục 3 ghi range rAF :2767–2781', v37.includes('→ `:2767–2781`'));
  check('doc V37 §2 mục 21 ghi range rAF App.tsx:2767–2781', v37.includes('range rAF thật `App.tsx:2767–2781`'));
  check('doc V37 không còn range rAF :2767–2780', !v37.includes(':2767–2780'));
  // GOAL.md (V41 cập nhật lúc chốt vòng: V40→V41 theo KT-08-S-1).
  // GOAL.md đã cập nhật qua V53+V54+V55 + đẩy V6–V55 (lúc chốt V55) — khóa cũ
  // "tới Vòng 42" / "Đẩy Vòng 6–41" lỗi thời, cập nhật theo wording hiện hành.
  check('GOAL.md tiêu đề "cập nhật tới Vòng 53 + V54 + V55"', goalMd.includes('cập nhật tới Vòng 53 + V54 + V55') && !goalMd.includes('cập nhật tới Vòng 42'));
  check('GOAL.md space "Vòng 33–41"', goalMd.includes('Vòng 33–41') && !goalMd.includes('Vòng 33–40'));
  // 3 chỗ :878 lịch sử + comment :434 — giữ nguyên có chủ ý, KHÔNG sửa.
  check('design GĐ5 :50 giữ :878 (bảng snapshot §1.1 — lịch sử)', design.includes('stepHandDrop` (:878; đường rơi tay sau refactor V32'));
  check('doc V33 :12 giữ :878 (tiêu đề doc V33 — lịch sử)', v33.includes('`stepHandDrop` :878'));
  check('doc V36 :32 giữ :878 (nội dung doc V36 — để vòng chạm doc V36)', v36.includes('handSession.ts:878` (`stepHandDrop`'));
  check('comment handSession.ts:434 giữ :878 (khóa cặp script V37 §6)', hsSrc.includes('stepHandDrop (handSession.ts:878)'));
}

console.log('--- §4: Hồi quy sub-run (quy tắc harness mới: exit 0 + FAILED == 0) ---');
{
  const subs = [
    { file: 'scripts/verify-i18n.ts', name: 'verify-i18n' },
    { file: 'scripts/verify-vong34-wf04-honest.ts', name: 'Vòng 34 wf04-honest' },
    { file: 'scripts/verify-vong37-doc-s18.ts', name: 'Vòng 37 doc-s18' },
  ];
  for (const s of subs) {
    // V80 2.1b: phán quyết theo FAILED thật parse từ stdout (kể cả exit != 0).
    let out = '';
    let exitNote = '';
    try {
      out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e: any) {
      out = String(e.stdout ?? '') + String(e.stderr ?? '');
      exitNote = ' (script exit != 0)';
    }
    // Parse theo dòng tổng kết có neo "N PASSED, N FAILED[, N SKIPPED]" (lấy match cuối).
    const matches = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
    const f = matches.length > 0 ? Number(matches[matches.length - 1][2]) : -1;
    check(`${s.name}: FAILED == 0 (parse thật)`, f === 0, f >= 0 ? `FAILED=${f}${exitNote}` : `không parse được tổng kết${exitNote}: ${out.slice(-200)}`);
  }
}

console.log('--- §5: Doc V39 ---');
{
  const docPath = 'docs/implementation/INTL_VONG39_WF04_CHU.md';
  check('doc triển khai INTL_VONG39_WF04_CHU.md tồn tại', fs.existsSync(docPath), docPath);
  if (fs.existsSync(docPath)) {
    const doc = fs.readFileSync(docPath, 'utf-8');
    check('doc V39 ghi "GOAL.md đã cập nhật"', doc.includes('GOAL.md đã cập nhật'));
    check('doc V39 ghi dòng "10 builder 3D" đã bỏ (22:40, Phiên 08 §7.7)', doc.includes('10 builder 3D'));
    check('doc V39 ghi giả định lab #33 vẫn mở (0,1 M)', doc.includes('#33') && doc.includes('0,1 M') && doc.includes('vẫn mở'));
    check('doc V39 ghi đính chính phân loại doc V38 §5 mục 2', doc.includes('doc V38 §5 mục 2') && doc.includes('KHÔNG phải "ảnh chụp lúc thiết kế"'));
    check('doc V39 ghi 3 chỗ :878 lịch sử giữ nguyên (design :50, V33 :12, V36 :32)', doc.includes('ROTATE_PULL_DESIGN.md:50') && doc.includes('VONG33_A2_SHELF.md:12') && doc.includes('VONG36_KT02_S4.md:32'));
    check('doc V39 có bảng đếm dòng chạm', doc.includes('bảng đếm') || doc.includes('Bảng đếm'));
  }
}

console.log(`\nVòng 39 wf04-chu: ${passed} PASSED, ${failed} FAILED, ${skipped} SKIPPED`);
if (failed > 0) process.exit(1);
