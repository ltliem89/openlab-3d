/**
 * Vòng 43 (solver) — phân loại độ mạnh axit/bazơ theo bản chất chất
 * (Phiên 12 §3, parent đã xác nhận phạm vi). GIỮ NHÃN V43 triển khai trước
 * V42 (Phiên 12 §7.1: vòng bị chặn bởi điều kiện tiên quyết thì giữ số;
 * đánh lại số chỉ áp cho xếp lại hàng đợi).
 *
 * §1 khóa solver: phân loại theo sampleKind (khối :223–259; khai báo :220;
 * switch :228; reasonVi :299) + union :37 có 'vinegar' + vá CM-12-S-1
 * (giấm pha loãng 0,1 M, pH 2,88, "giả định — cần xác nhận") + không đổi
 * cách tính pH, không đổi guard WF-15, không thêm 'vinegar' vào union TUB
 * ở types.ts:405. Màu giấy quỳ vẫn theo pH thật.
 * §2 khóa doc: bảng tổng giả định lab 35 mục (file riêng) + ma trận D-46 +
 * 46/46 + E1 (dọn cụm số cũ) + E2 (đính chính số dòng doc V41) + E3
 * (tài liệu giáo viên header V41) + doc V38 §2 (assert phủ định) + GOAL.md
 * ("Vòng 1–41 + V43 (V42 đang chờ thiết kế)", backlog V43 → V42 → V44).
 * §3 khóa harness (KT-08-S-1): script V40/V41/V39 đã cập nhật theo V43
 * (GOAL 78/78, ma trận 46/46, E1) + hồi quy sub-run V38/V39/V40/V41/i18n
 * bằng exit 0 + FAILED == 0 (Phiên 08 §1.3.4; parse FAILED theo dòng tổng
 * kết có neo /(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/ + neo cũ
 * "N PASS, N FAIL" cho script V15 — số PASSED tuyệt đối chỉ dùng cho
 * chính các check của V43).
 * §4 khóa doc V43.
 *
 * Chạy: npx tsx scripts/verify-vong43-solver.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { ChemicalSolutionSolver } from '../src/scientific-solvers/ChemicalSolutionSolver';

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra?: string) {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function approx(a: number, b: number, tol: number) {
  return Math.abs(a - b) <= tol;
}
function solve(state: Record<string, unknown>) {
  return ChemicalSolutionSolver.solve({
    instanceId: 'v43-test',
    state: { soluteAddedG: 0, ...state },
  } as any);
}

// ── §1: Solver — phân loại theo bản chất chất ───────────────────────────────
console.log('--- §1: Solver — phân loại theo sampleKind ---');
{
  // (1) CH₃COOH 0,1 M → acid_weak, pH ≈ 2,88 (lỗi cũ: acid_strong).
  const t1 = solve({ sampleKind: 'ch3cooh', concentrationM: 0.1 });
  check(
    t1.derived.phClassificationVi === 'acid_weak' && approx(t1.derived.measuredPH, 2.88, 0.02),
    'CH₃COOH 0,1 M → acid_weak, pH ≈ 2,88',
    `nhận ${t1.derived.phClassificationVi}, pH ${t1.derived.measuredPH}`,
  );
  check(
    t1.derived.litmusPaperColorVi === 'red',
    'CH₃COOH 0,1 M: giấy quỳ vẫn đỏ (màu theo pH thật, không theo bản chất)',
    `nhận ${t1.derived.litmusPaperColorVi}`,
  );
  // Assert phủ định (chuyển từ tripwire V38): reasonVi chứa acid_weak,
  // KHÔNG chứa acid_strong; từ "giấy quỳ" giữ nguyên ở tầng khái niệm.
  check(
    (t1.derived.reasonVi as string).includes('acid_weak') &&
      !(t1.derived.reasonVi as string).includes('acid_strong'),
    "reasonVi CH₃COOH 0,1 M chứa 'acid_weak', KHÔNG chứa 'acid_strong'",
    t1.derived.reasonVi as string,
  );
  check(
    (t1.derived.reasonVi as string).includes('giấy quỳ'),
    'reasonVi vẫn giữ từ "giấy quỳ" ở tầng khái niệm (CM-12-G-4)',
  );
  // (2) CH₃COOH 1 M, pH ≈ 2,38 → vẫn acid_weak.
  const t2 = solve({ sampleKind: 'ch3cooh', concentrationM: 1 });
  check(
    t2.derived.phClassificationVi === 'acid_weak' && approx(t2.derived.measuredPH, 2.38, 0.02),
    'CH₃COOH 1 M, pH ≈ 2,38 → vẫn acid_weak',
    `nhận ${t2.derived.phClassificationVi}, pH ${t2.derived.measuredPH}`,
  );
  // (3) HCl 10⁻⁴ M, pH 4 → acid_strong (lỗi cũ: acid_weak).
  const t3 = solve({ sampleKind: 'hcl', concentrationM: 1e-4 });
  check(
    t3.derived.phClassificationVi === 'acid_strong' && approx(t3.derived.measuredPH, 4.0, 0.01),
    'HCl 10⁻⁴ M, pH 4 → acid_strong',
    `nhận ${t3.derived.phClassificationVi}, pH ${t3.derived.measuredPH}`,
  );
  // (4) NaOH loãng pH 8 (qua override phSetting — KHÔNG qua concentrationM,
  // vì kẹp Math.max(1e-5, ...) ở nhánh naoh chỉ xuống tới pH 9,0) → base_strong.
  const t4 = solve({ sampleKind: 'naoh', phSetting: 8 });
  check(
    t4.derived.phClassificationVi === 'base_strong' && approx(t4.derived.measuredPH, 8.0, 0.01),
    'NaOH loãng pH 8 (override phSetting) → base_strong',
    `nhận ${t4.derived.phClassificationVi}, pH ${t4.derived.measuredPH}`,
  );
  // (5) Hồi quy HCl 0,1 M → acid_strong, pH 1,00.
  const t5 = solve({ sampleKind: 'hcl', concentrationM: 0.1 });
  check(
    t5.derived.phClassificationVi === 'acid_strong' && approx(t5.derived.measuredPH, 1.0, 0.01),
    'Hồi quy HCl 0,1 M → acid_strong, pH 1,00',
    `nhận ${t5.derived.phClassificationVi}, pH ${t5.derived.measuredPH}`,
  );
  // (6) Biên NaOH 0,1 M → base_strong, pH 13,00.
  const t6 = solve({ sampleKind: 'naoh', concentrationM: 0.1 });
  check(
    t6.derived.phClassificationVi === 'base_strong' && approx(t6.derived.measuredPH, 13.0, 0.01),
    'Biên NaOH 0,1 M → base_strong, pH 13,00',
    `nhận ${t6.derived.phClassificationVi}, pH ${t6.derived.measuredPH}`,
  );
  // (7) Biên nước cất pH 7,00 → neutral.
  const t7 = solve({ sampleKind: 'water' });
  check(
    t7.derived.phClassificationVi === 'neutral' && approx(t7.derived.measuredPH, 7.0, 0.01),
    'Biên nước cất pH 7,00 → neutral',
    `nhận ${t7.derived.phClassificationVi}, pH ${t7.derived.measuredPH}`,
  );
  // 3 assert hồi quy không đổi nhãn: soap / limewater / nước cất.
  const soap = solve({ sampleKind: 'soap' });
  check(
    soap.derived.phClassificationVi === 'base_weak' && approx(soap.derived.measuredPH, 9.5, 0.01),
    'Hồi quy soap pH 9,50 vẫn base_weak',
    `nhận ${soap.derived.phClassificationVi}, pH ${soap.derived.measuredPH}`,
  );
  const lime = solve({ sampleKind: 'limewater' });
  check(
    lime.derived.phClassificationVi === 'base_strong' && approx(lime.derived.measuredPH, 12.0, 0.01),
    'Hồi quy limewater pH 12,00 vẫn base_strong',
    `nhận ${lime.derived.phClassificationVi}, pH ${lime.derived.measuredPH}`,
  );
  const customNeutral = solve({ sampleKind: 'custom', phSetting: 7 });
  check(
    customNeutral.derived.phClassificationVi === 'neutral',
    'Hồi quy custom phSetting 7 → neutral (khóa ngưỡng fallback, không khóa bản chất)',
    `nhận ${customNeutral.derived.phClassificationVi}`,
  );
  // Test khóa vinegar: mặc định → pH 2,88, acid_weak.
  const vin = solve({ sampleKind: 'vinegar' });
  check(
    vin.derived.phClassificationVi === 'acid_weak' && approx(vin.derived.measuredPH, 2.88, 0.02),
    "Vinegar mặc định (giấm pha loãng 0,1 M) → acid_weak, pH 2,88",
    `nhận ${vin.derived.phClassificationVi}, pH ${vin.derived.measuredPH}`,
  );
  // Thêm: lemon → acid_weak, pH ≈ 2,40 (trước V43 bị gán acid_strong theo ngưỡng).
  const lem = solve({ sampleKind: 'lemon' });
  check(
    lem.derived.phClassificationVi === 'acid_weak' && approx(lem.derived.measuredPH, 2.4, 0.02),
    'Lemon pH ≈ 2,40 → acid_weak',
    `nhận ${lem.derived.phClassificationVi}, pH ${lem.derived.measuredPH}`,
  );
  // Giới hạn fallback đã biết (ghi trong bảng tổng giả định lab §1): nước
  // có phSetting = 2 vẫn bị gán acid_strong — khóa lại để vòng sau không
  // "sửa" im lặng mà không cập nhật doc.
  const fb = solve({ sampleKind: 'water', phSetting: 2 });
  check(
    fb.derived.phClassificationVi === 'acid_strong' && approx(fb.derived.measuredPH, 2.0, 0.01),
    'Giới hạn fallback: nước phSetting = 2 vẫn gán acid_strong (đã ghi trong doc)',
    `nhận ${fb.derived.phClassificationVi}, pH ${fb.derived.measuredPH}`,
  );
  // Kiểm tĩnh khối phân loại + union + địa chỉ mới.
  const src = fs.readFileSync('src/scientific-solvers/ChemicalSolutionSolver.ts', 'utf-8');
  const lines = src.split('\n');
  check(lines[36]?.includes("'vinegar'") ?? false, "Union sampleKind :37 có 'vinegar'");
  check(lines[219]?.includes('let phClassificationVi') ?? false, 'Khai báo phân loại ở :220');
  check(lines[227]?.includes('switch (sampleKind)') ?? false, 'Switch phân loại theo sampleKind ở :228');
  check(lines[298]?.includes('reasonVi = `Mẫu dung dịch') ?? false, 'reasonVi ở :299');
  check(
    src.includes("case 'ch3cooh':\n      case 'vinegar':\n      case 'lemon':\n        phClassificationVi = 'acid_weak';"),
    "Switch: ch3cooh/vinegar/lemon → acid_weak",
  );
  check(
    src.includes("case 'naoh':\n      case 'limewater':\n        phClassificationVi = 'base_strong';"),
    "Switch: naoh/limewater → base_strong",
  );
  check(
    src.includes("if (calculatedPH < 6.8) litmusPaperColorVi = 'red';"),
    'Màu giấy quỳ vẫn theo pH thật (red < 6,8)',
  );
  check(
    !src.includes("if (calculatedPH < 3.5) {\n      phClassificationVi = 'acid_strong';"),
    'Không còn khối phân loại cũ theo ngưỡng pH',
  );
  check(src.includes('Fallback: nhãn theo pH như trước V43'), 'Comment ghi rõ giới hạn fallback');
  check(src.includes('CM-12-S-1') && src.includes('giấm PHA LOÃNG 0,1 M'), "Vá CM-12-S-1: 'vinegar' = giấm pha loãng 0,1 M");
  check(src.includes("case 'hcl':\n        phClassificationVi = 'acid_strong';"), "Switch: hcl → acid_strong");
  const types = fs.readFileSync('src/domain/types.ts', 'utf-8');
  const tub = types.split('\n')[404] ?? '';
  check(!tub.includes('vinegar'), "Union TUB types.ts:405 KHÔNG thêm 'vinegar' (chỉ có nút UI)");
}

// ── §2: Doc — bảng tổng + D-46 + E1–E3 + GOAL.md ─────────────────────────────
console.log('--- §2: Doc — bảng tổng giả định lab + D-46 + E1–E3 + GOAL.md ---');
{
  // C. Bảng tổng giả định lab (file riêng).
  const lab = fs.readFileSync('docs/implementation/BANG_TONG_GIA_DINH_LAB.md', 'utf-8');
  const labRows = lab.split('\n').filter((l) => /^\| [0-9]+ \|/.test(l));
  check(labRows.length === 35, 'Bảng tổng đủ 35 hàng #1–#35 (33 gốc + #34/#35 V75–V76)', `${labRows.length} hàng`);
  check(lab.includes('35 mục, 0 mục đã xác nhận'), 'Bảng tổng ghi "35 mục, 0 mục đã xác nhận"');
  check(lab.includes('đếm trùng #32'), 'Bảng tổng ghi rõ đính chính đếm (34 = đếm trùng #32)');
  check(
    lab.includes('phSetting = 2') && lab.includes('acid_strong'),
    'Bảng tổng ghi rõ giới hạn fallback water/custom (phSetting = 2 → acid_strong)',
  );
  check(
    lab.includes('giả định — cần xác nhận') &&
      lab.includes('pH 2,40') &&
      lab.includes('pH 9,50') &&
      lab.includes('pH 12,00') &&
      lab.includes('pH 2,88'),
    'Bảng tổng nhãn "giả định — cần xác nhận" cho 4 preset (lemon/soap/limewater/vinegar)',
  );
  check(lab.includes('12,66'), 'Bảng tổng ghi chú limewater 12,00 thấp hơn ~12,66');
  check(lab.includes('| 33 |') && lab.includes('nồng độ mẫu WF-15 0,1 M'), 'Bảng tổng có hàng #33 (nồng độ mẫu WF-15 0,1 M)');
  check(
    lab.includes('| 34 |') && lab.includes('Hệ số lăn 5/7') && lab.includes('| 35 |') && lab.includes('Góc máng'),
    'Bảng tổng có hàng #34 (hệ số lăn 5/7) + #35 (góc máng θ) — V75/V76',
  );
  // D. Ma trận + D-46.
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check(matrix.includes('| D-46 |'), 'Ma trận §4 có hàng D-46');
  check(
    matrix.includes('chụm 2 tay') && matrix.includes('có phản hồi giải thích') && matrix.includes('8/10'),
    'Ma trận D-46: chụm 2 tay + phản hồi giải thích + ≥ 8/10 học sinh',
  );
  check(matrix.includes('46/46 "chưa đo"'), 'Ma trận §4 ghi 46/46 "chưa đo"');
  check(matrix.includes('bảng "chưa đo" 46 mục'), 'Ma trận header "bảng \\"chưa đo\\" 46 mục"');
  // E1. Dọn cụm số vòng cũ.
  const v35 = fs.readFileSync('docs/implementation/INTL_VONG35_WF05_STEP1.md', 'utf-8');
  const count = (s: string, sub: string) => s.split(sub).length - 1;
  check(count(v35, 'bước 2 (V42)') === 4, 'Doc V35: 4 điểm "bước 2 (V42)"', `đếm được ${count(v35, 'bước 2 (V42)')}`);
  check(!v35.includes('bước 2 (V41)'), 'Doc V35 không còn "bước 2 (V41)"');
  check(v35.includes('để V42 xử lý') && !v35.includes('để V41 xử lý'), 'Doc V35 :168 "để V42 xử lý"');
  check(v35.includes('để V42** (bước 2)') && v35.includes('— để V42, vì terminal') && v35.includes('terminal để V42') && !v35.includes('để V40'), 'Doc V35 :13/:164/:167 "để V42" (terminal khóa K hoãn sang bước 2 — bổ sung lúc parent kiểm chứng, cùng cụm E1)');
  const v37 = fs.readFileSync('docs/implementation/INTL_VONG37_DOC.md', 'utf-8');
  check(v37.includes('WF-05 bước 2 (V42)'), 'Doc V37 :5 "WF-05 bước 2 (V42)"');
  check(
    (v37.split('\n')[179] ?? '').includes('V40 WF-05 bước 2'),
    'Doc V37 :180 GIỮ NGUYÊN số cũ (ảnh chụp quyết định Phiên 07)',
  );
  const v38 = fs.readFileSync('docs/implementation/INTL_VONG38_WF15.md', 'utf-8');
  check(v38.includes('V42 — WF-05 bước 2'), 'Doc V38 :83 "V42 — WF-05 bước 2"');
  check(
    v38.includes('Đính chính V43 (solver)') &&
      v38.includes("KHÔNG chứa `'acid_strong'`") &&
      v38.includes('`:299`'),
    'Doc V38 §2: đính chính V43 (assert phủ định + reasonVi :299)',
  );
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(roadmap.split('\n')[3]?.includes('Vòng 1–41') ?? false, 'Roadmap :4 "Vòng 1–41" (E1)');
  // E2. Đính chính số dòng doc V41.
  const v41doc = fs.readFileSync('docs/implementation/INTL_VONG41_A3.md', 'utf-8');
  check(v41doc.includes('nhánh holding :1517–1530'), 'Doc V41 §1 "nhánh holding :1517–1530"');
  check(v41doc.includes('điều kiện ở :1520'), 'Doc V41 §1 "điều kiện ở :1520"');
  check(v41doc.includes('nhánh chưa cầm (:1539–1540)'), 'Doc V41 §1 "nhánh chưa cầm (:1539–1540)"');
  check(v41doc.includes('1 dòng code + 6 dòng comment'), 'Doc V41 §8 "1 dòng code + 6 dòng comment"');
  check(v41doc.includes('`findNearestHandTarget` :294–337'), 'Doc V41 §8 "findNearestHandTarget :294–337"');
  check(
    !v41doc.includes(':1514–1524') && !v41doc.includes(':1531–1533') && !v41doc.includes(':292–335') && !v41doc.includes('+3 dòng comment'),
    'Doc V41 không còn số dòng cũ (:1514–1524 / :1531–1533 / :292–335 / +3 dòng comment)',
  );
  // E3. Tài liệu giáo viên header.
  const guide = fs.readFileSync('docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md', 'utf-8');
  check(guide.split('\n')[2]?.includes('Vòng cập nhật:** V41') ?? false, 'Tài liệu giáo viên header "Vòng cập nhật: V41" (E3)');
  // G. GOAL.md.
  const goalMd = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  // GOAL.md đã cập nhật qua V53+V54+V55 + đẩy V6–V55 (lúc chốt V55) — khóa cũ
  // "tới Vòng 42 + V43" / "Đẩy Vòng 6–41 + V42 + V43" lỗi thời, cập nhật theo wording hiện hành.
  check(goalMd.includes('cập nhật tới Vòng 53 + V54 + V55') && !goalMd.includes('cập nhật tới Vòng 42 + V43'), 'GOAL.md tiêu đề "cập nhật tới Vòng 53 + V54 + V55"');
  check(goalMd.includes('Vòng 1–41 + V42 + V43') && !goalMd.includes('Vòng 1–43'), 'GOAL.md "Vòng 1–41 + V42 + V43" (không viết "Vòng 1–43" trơn)');
  check(goalMd.includes('88/88') && !goalMd.includes('84/84'), 'GOAL.md "88/88"');
  check(goalMd.includes('ĐẨY V6–V55') && !goalMd.includes('Đẩy Vòng 6–41 + V42 + V43'), 'GOAL.md "ĐẨY V6–V55 LÊN MAIN"');
  check(goalMd.includes('V43 vòng solver riêng') && goalMd.includes('V42 WF-05 bước 2'), 'GOAL.md backlog V43 → V42 → V44');
  check(goalMd.includes('BANG_TONG_GIA_DINH_LAB'), 'GOAL.md ghi bảng tổng giả định lab 35 mục');
  check(goalMd.includes('46 mục'), 'GOAL.md bảng "chưa đo" chốt 46 mục');
}

// ── §3: Harness — script khóa đã cập nhật + hồi quy sub-run ──────────────────
console.log('--- §3: Harness — script V40/V41/V39 đã cập nhật + hồi quy sub-run ---');
{
  const v40 = fs.readFileSync('scripts/verify-vong40-n2.ts', 'utf-8');
  check(v40.includes("count(v35, 'bước 2 (V42)') === 4"), 'Script V40 §6 đếm "bước 2 (V42)" ×4 (E1)');
  check(v40.includes("v37.includes('WF-05 bước 2 (V42)')"), 'Script V40 §6 check doc V37 "(V42)" (E1)');
  check(v40.includes("goalMd.includes('88/88')"), 'Script V40 §6 check GOAL.md "88/88" (V48)');
  check(v40.includes('để V42 xử lý'), 'Script V40 §6 check doc V35 "để V42 xử lý" (E1)');
  check(v40.includes("Vòng cập nhật:** V41"), 'Script V40 §5 check tài liệu giáo viên header "V41" (E3)');
  const v41 = fs.readFileSync('scripts/verify-vong41-a3.ts', 'utf-8');
  check(v41.includes("matrix.includes('46/46 \"chưa đo\"')"), 'Script V41 §2 check ma trận 46/46 (V43 D-46)');
  check(v41.includes('bảng "chưa đo" 46 mục'), 'Script V41 §2 check ma trận header 46 mục (V43 D-46)');
  check(v41.includes("goalMd.includes('88/88')"), 'Script V41 §2 check GOAL.md "88/88" (V48)');
  const v39 = fs.readFileSync('scripts/verify-vong39-wf04-chu.ts', 'utf-8');
  check(v39.includes('dRows.length === 46'), 'Script V39 §2 check bảng chủ đủ 46 hàng (V43 D-46)');
  check(v39.includes("matrix.includes('46/46 \"chưa đo\"')"), 'Script V39 §2 check 46/46 "chưa đo" (V43 D-46)');
  check(v39.includes('bảng "chưa đo" 46 mục'), 'Script V39 §2 check header 46 mục (V43 D-46)');

  const subs = [
    { file: 'scripts/verify-vong38-wf15.ts', name: 'Vòng 38 wf15 (tripwire → assert phủ định)' },
    { file: 'scripts/verify-vong39-wf04-chu.ts', name: 'Vòng 39 wf04-chu' },
    { file: 'scripts/verify-vong40-n2.ts', name: 'Vòng 40 n2' },
    { file: 'scripts/verify-vong41-a3.ts', name: 'Vòng 41 a3' },
    { file: 'scripts/verify-i18n.ts', name: 'verify-i18n' },
  ];
  for (const s of subs) {
    try {
      const out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      const m = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)].pop() ?? [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)].pop() ?? null; // KT-13-S-4 (V44): match CUỐI = tổng kết cuối vòng + neo cũ "N PASS, N FAIL" cho V15
      const failCount = m ? Number(m[2]) : -1;
      check(failCount === 0, `Sub-run ${s.name}: exit 0 + FAILED == 0`, failCount < 0 ? 'không parse được tổng kết' : `${m![1]} PASSED, ${m![2]} FAILED`);
    } catch (e: any) {
      // V80 2.1b: con thoát != 0 vẫn phán quyết theo số FAILED thật parse được.
      const out = (e.stdout ?? '') + (e.stderr ?? '');
      const m = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)].pop() ?? [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)].pop() ?? null; // KT-13-S-4 (V44): như trên
      check(!!m && Number(m[2]) === 0, `Sub-run ${s.name}: FAILED == 0 (parse thật)`, m ? `${m[1]} PASSED, ${m[2]} FAILED (script exit != 0)` : `không parse được tổng kết (script exit != 0): ${out.slice(-200)}`);
    }
  }
}

// ── §4: Doc V43 ─────────────────────────────────────────────────────────────
console.log('--- §4: Doc V43 ---');
{
  const doc = fs.readFileSync('docs/implementation/INTL_VONG43_SOLVER.md', 'utf-8');
  check(doc.includes('Vòng 43') && doc.includes('solver'), 'Doc V43 tồn tại, đúng vòng');
  check(doc.includes('GIỮ NHÃN') || doc.includes('giữ nhãn V43'), 'Doc V43 ghi quyết định giữ nhãn V43');
  check(doc.includes('điều kiện tiên quyết'), 'Doc V43 ghi quy tắc vòng bị chặn bởi điều kiện tiên quyết thì giữ số');
  check(doc.includes('33 mục') && doc.includes('không phải 34'), 'Doc V43 ghi đính chính bảng tổng 33 (không phải 34)');
  check(doc.includes('D-46'), 'Doc V43 ghi mục đo mới D-46');
  check(doc.includes('Kiểm trigger') || doc.includes('trigger'), 'Doc V43 có kiểm trigger cuối vòng');
  check(doc.includes('Bảng đếm') || doc.includes('dòng chạm'), 'Doc V43 có bảng đếm dòng chạm');
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
process.exit(failed > 0 ? 1 : 0);
