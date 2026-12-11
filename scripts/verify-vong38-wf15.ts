/**
 * Vòng 38 (WF-15) — kiểm định đổi tên chất HCl → CH₃COOH cho cùng mẫu pH 2,90.
 * Quyết định Hội đồng AI Phiên 08 §3 (phạm vi đóng băng 12 mục / 14 dòng chạm /
 * 5 file + mục doc có tên). Parent kiểm chứng phạm vi trước khi giao (phHcl 4 trúng,
 * phCh3cooh 0, solver đã hỗ trợ 'ch3cooh', guard chỉ kiểm số pH, preset 2,90
 * trong dung sai ±0,05).
 *
 * §1 khóa tĩnh: chuỗi WF-15 + key i18n + union + nút chọn mẫu.
 * §2 probe chạy thật: guard b.1/b.3 với instance giả + solver pH CH₃COOH 0,1 M
 * (≈ 2,88, trong ±0,05 của preset 2,90) + reasonVi solver ":275" không hiện
 * trong luồng hiển thị WF-15.
 * §3 hồi quy sub-run — QUY TẮC HARNESS MỚI (Phiên 08 §1.3.4): assert sub-run
 * bằng exit 0 + FAILED == 0, KHÔNG assert số PASSED tuyệt đối của script con
 * (bài học độ giòn ở V37: kỳ vọng i18n 260/0/1 rải 5 script). Số PASSED tuyệt
 * đối chỉ dùng cho chính các check của V38 (§1/§2/§4).
 * §4 khóa doc: doc V38 + các đính chính doc V37.
 *
 * Chạy: npx tsx scripts/verify-vong38-wf15.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments';
import { ChemicalSolutionSolver } from '../src/scientific-solvers/ChemicalSolutionSolver';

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

const ewSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
const lvSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
const viSrc = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
const enSrc = fs.readFileSync('src/i18n/en.ts', 'utf-8');
const typesSrc = fs.readFileSync('src/domain/types.ts', 'utf-8');

// Khối WF-15: từ "'WF-15': {" tới workflow kế tiếp (nếu có) hoặc cuối file.
const wf15Start = ewSrc.indexOf("'WF-15': {");
const nextWf = ewSrc.indexOf("\n  'WF-", wf15Start + 10);
const wf15 = nextWf === -1 ? ewSrc.slice(wf15Start) : ewSrc.slice(wf15Start, nextWf);

console.log('--- §1: Khóa tĩnh — chuỗi WF-15 + key i18n + union + nút chọn mẫu ---');
check('descriptionVi ghi CH₃COOH 0,1 M', wf15.includes('axit axetic CH₃COOH 0,1 M'));
check(
  'descriptionVi không còn giấm/chanh/xà phòng/giấy quỳ',
  !wf15.includes('giấm ăn') && !wf15.includes('nước chanh') && !wf15.includes('nước xà phòng') && !wf15.includes('giấy quỳ'),
);
check('instruction b.1 ghi Axit CH₃COOH 0,1 M (pH 2,90)', wf15.includes('1 ống Axit CH₃COOH 0,1 M (pH 2,90)'));
check('hint s1b ghi Axit CH₃COOH', wf15.includes('(Axit CH₃COOH / Nước cất / Kiềm NaOH)'));
check('hint s1c ghi Axit CH₃COOH', wf15.includes('1 ống Axit CH₃COOH, 1 ống Nước cất, 1 ống Kiềm NaOH'));
check('instruction b.3 ghi giấy pH (không còn giấy quỳ)', wf15.includes('Đối chiếu màu sắc của giấy pH với dải màu chuẩn'));
check('instruction b.3 ghi Axit pH 2,90 (không còn ~ 3)', wf15.includes('Đỏ cam (Axit pH 2,90)') && !wf15.includes('Axit pH ~ 3'));
check('mathFormulaLatex b.3 ghi 2,90 (không còn 3.0)', wf15.includes('axit}} = 2,90,') && !wf15.includes('axit}} = 3.0,'));
check('"HCl" = 0 trong toàn ExperimentWorkflows.ts', !ewSrc.includes('HCl'));
check('"giấy quỳ" = 0 trong toàn ExperimentWorkflows.ts', !ewSrc.includes('giấy quỳ'));
check("nút ống nghiệm sampleKind 'ch3cooh', samplePh 2.9", lvSrc.includes("{ sampleKind: 'ch3cooh', samplePh: 2.9 }"));
check("log dùng t('vp.u.phCh3cooh')", lvSrc.includes("sample: t('vp.u.phCh3cooh')"));
check("nhãn nút dùng {t('vp.u.phCh3cooh')}", lvSrc.includes("{t('vp.u.phCh3cooh')}"));
check("không còn phHcl / 'hcl' trong LabViewport3D.tsx", !lvSrc.includes('phHcl') && !lvSrc.includes("'hcl'"));
check("vi.ts có key phCh3cooh 'Axit CH₃COOH 0,1 M (pH 2,90)'", viSrc.includes("phCh3cooh: 'Axit CH₃COOH 0,1 M (pH 2,90)'"));
check("en.ts có key phCh3cooh 'Acetic acid CH₃COOH 0.1 M (pH 2.90)'", enSrc.includes("phCh3cooh: 'Acetic acid CH₃COOH 0.1 M (pH 2.90)'"));
check('vi.ts / en.ts không còn key phHcl', !viSrc.includes('phHcl') && !enSrc.includes('phHcl'));
check("union sampleKind thêm 'ch3cooh' và giữ 'hcl'", typesSrc.includes("'hcl' | 'water' | 'naoh' | 'ch3cooh'"));

console.log('--- §2: Probe chạy thật — guard b.1/b.3 + solver pH + reasonVi solver không hiện ---');
{
  const WF15: any = (EXPERIMENT_WORKFLOWS as any)['WF-15'];
  const s1 = WF15.steps[0];
  const s3 = WF15.steps[2];
  const tube = (ph?: number) => ({ assetId: 'OL3D-EQP-TUB-0001', instanceState: { samplePh: ph } });
  const phm = (mode: string, value?: number) => ({
    assetId: 'OL3D-EQP-PHM-0001',
    instanceState: { multimeterMode: mode, multimeterValue: value },
  });

  // Guard b.1 — chỉ kiểm số pH, đổi nhãn không đổi logic.
  const b1Empty = s1.validationGuard([]);
  check('b.1: 0 ống → fail s1a', b1Empty.isPassed === false && b1Empty.reasonKey === 'guard.wf15.s1a');
  const b1Two = s1.validationGuard([tube(2.9), tube(7.0)]);
  check('b.1: 2 ống → fail s1a', b1Two.isPassed === false && b1Two.reasonKey === 'guard.wf15.s1a');
  const b1Unchosen = s1.validationGuard([tube(2.9), tube(7.0), tube(undefined)]);
  check('b.1: ống chưa chọn mẫu → fail s1b', b1Unchosen.isPassed === false && b1Unchosen.reasonKey === 'guard.wf15.s1b');
  const b1Ok = s1.validationGuard([tube(2.9), tube(7.0), tube(11.5)]);
  check('b.1: 3 ống 2.9/7.0/11.5 → pass s1d', b1Ok.isPassed === true && b1Ok.reasonKey === 'guard.wf15.s1d');
  const b1NoNeutral = s1.validationGuard([tube(2.9), tube(2.9), tube(11.5)]);
  check('b.1: thiếu trung tính → fail s1c', b1NoNeutral.isPassed === false && b1NoNeutral.reasonKey === 'guard.wf15.s1c');

  // Guard b.3 — preset 2,90, nhãn đã là CH₃COOH.
  // Vòng 71 §2.6 (Q2 KÝ (b) đk (2)): s3 kiểm tra lại bước 1 — fixture phải
  // đủ 3 ống mẫu trước khi tới s3b/s3c/s3d/s3e; thiếu ống → fail s3g.
  const threeTubes = [tube(2.9), tube(7.0), tube(11.5)];
  const b3NoPhm = s3.validationGuard([]);
  check('b.3: thiếu PHM → fail s3a', b3NoPhm.isPassed === false && b3NoPhm.reasonKey === 'guard.wf15.s3a');
  const b3NoTubes = s3.validationGuard([phm('pH', 2.9)]);
  check('b.3: PHM pH 2.9 nhưng thiếu 3 ống mẫu → fail s3g (V71 §2.6)', b3NoTubes.isPassed === false && b3NoTubes.reasonKey === 'guard.wf15.s3g');
  const b3WrongMode = s3.validationGuard([phm('voltage', 2.9), ...threeTubes]);
  check("b.3: mode khác 'pH' → fail s3b", b3WrongMode.isPassed === false && b3WrongMode.reasonKey === 'guard.wf15.s3b');
  const b3NoValue = s3.validationGuard([phm('pH'), ...threeTubes]);
  check('b.3: chưa có số đọc → fail s3c', b3NoValue.isPassed === false && b3NoValue.reasonKey === 'guard.wf15.s3c');
  const b3Ok = s3.validationGuard([phm('pH', 2.9), ...threeTubes]);
  check(
    "b.3: PHM pH 2.9 → pass s3e, nhãn 'Axit CH₃COOH'",
    b3Ok.isPassed === true && b3Ok.reasonKey === 'guard.wf15.s3e' && b3Ok.reasonVi.includes('Axit CH₃COOH'),
    b3Ok.reasonVi,
  );
  const b3Near = s3.validationGuard([phm('pH', 2.88), ...threeTubes]);
  check('b.3: PHM pH 2.88 → pass (trong ±0,05)', b3Near.isPassed === true);
  const b3Far = s3.validationGuard([phm('pH', 3.5), ...threeTubes]);
  check('b.3: PHM pH 3.5 → fail s3d', b3Far.isPassed === false && b3Far.reasonKey === 'guard.wf15.s3d');

  // Solver — pH CH₃COOH 0,1 M ≈ 2,88, trong dung sai ±0,05 của preset 2,90.
  const sol = ChemicalSolutionSolver.solve({
    instanceId: 'v38-probe',
    state: { sampleKind: 'ch3cooh', concentrationM: 0.1, soluteAddedG: 0 },
  } as any);
  const ph = sol.derived.measuredPH as number;
  check('solver: CH₃COOH 0,1 M → pH trong ±0,05 của 2,90', Math.abs(ph - 2.9) <= 0.05, `pH = ${ph}`);
  check('solver: pH ≈ 2,88 (Ka 1,75e-5)', ph >= 2.83 && ph <= 2.93, `pH = ${ph}`);

  // ReasonVi solver ":275" không hiện trong luồng hiển thị WF-15.
  const dceSrc = fs.readFileSync('src/device-control/DeviceControlEngine.ts', 'utf-8');
  check('DeviceControlEngine không đọc reasonVi (solver result chỉ spread derived số)', !dceSrc.includes('reasonVi'));
  const lvReasonLines = lvSrc.split('\n').filter((l) => l.includes('.reasonVi'));
  check(
    'mọi .reasonVi trong LabViewport3D đều là evalResult (guard), không phải solver',
    lvReasonLines.length > 0 && lvReasonLines.every((l) => l.includes('evalResult.reasonVi')),
    `${lvReasonLines.length} dòng`,
  );
  const phmHtml = fs.readFileSync(
    'public/libraries3DLab/OL3D-EQP-PHM-0001_may-do-ph-hien-so/may-do-ph-hien-so.html',
    'utf-8',
  );
  check('"giấy quỳ" = 0 trong module PHM HTML', !phmHtml.includes('giấy quỳ'));
  check('"giấy quỳ" = 0 trong LabViewport3D.tsx', !lvSrc.includes('giấy quỳ'));
  // V43 (solver, Phiên 12 §3.B): tripwire cũ đã thành assert phủ định —
  // với mẫu CH₃COOH 0,1 M, reasonVi chứa 'acid_weak' và KHÔNG chứa
  // 'acid_strong'. Từ "giấy quỳ" trong chuỗi solver giữ nguyên ở tầng khái
  // niệm (CM-12-G-4); xem đính chính doc V38 §2 (V43).
  check(
    "V43: reasonVi solver CH₃COOH 0,1 M chứa 'acid_weak', KHÔNG chứa 'acid_strong'",
    (sol.derived.reasonVi as string).includes('acid_weak') &&
      !(sol.derived.reasonVi as string).includes('acid_strong'),
    sol.derived.reasonVi as string,
  );
}

console.log('--- §3: Hồi quy sub-run (quy tắc harness mới: exit 0 + FAILED == 0) ---');
{
  const subs = [
    { file: 'scripts/verify-i18n.ts', name: 'verify-i18n' },
    { file: 'scripts/verify-vong34-wf04-honest.ts', name: 'Vòng 34 wf04-honest' },
    { file: 'scripts/verify-vong35-wf05-step1.ts', name: 'Vòng 35 wf05-step1' },
    { file: 'scripts/verify-vong37-doc-s18.ts', name: 'Vòng 37 doc-s18' },
  ];
  for (const s of subs) {
    try {
      const out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      // Lấy match CUỐI (dòng tổng kết của chính script).
      const matches = [...out.matchAll(/(\d+) FAILED/g)];
      const f = matches.length > 0 ? Number(matches[matches.length - 1][1]) : -1;
      check(`${s.name}: exit 0 + FAILED == 0`, f === 0, `FAILED=${f}`);
    } catch {
      check(`${s.name}: exit 0`, false, 'script exit != 0');
    }
  }
}

console.log('--- §4: Doc V38 + đính chính doc V37 ---');
{
  const docPath = 'docs/implementation/INTL_VONG38_WF15.md';
  check('doc triển khai INTL_VONG38_WF15.md tồn tại', fs.existsSync(docPath), docPath);
  if (fs.existsSync(docPath)) {
    const doc = fs.readFileSync(docPath, 'utf-8');
    check('doc V38 ghi phạm vi 12 mục / 14 dòng / 5 file', doc.includes('12 mục') && doc.includes('14 dòng'));
    check('doc V38 ghi giả định lab #33 (nồng độ mẫu 0,1 M)', doc.includes('#33') && doc.includes('0,1 M'));
    check('doc V38 ghi đính chính S-3 (V37 sửa, không phải V34)', doc.includes('V37 sửa, KHÔNG phải V34'));
    check('doc V38 ghi bảng đếm 13 dòng (9 + 2 + 2)', doc.includes('13 dòng'));
    check('doc V38 ghi kết luận TQ-08-G-1 (tickHandDrop :2767–2781)', doc.includes(':2767–2781'));
    check('doc V38 ghi quy tắc header roadmap cập nhật sau battery', doc.includes('SAU KHI battery cuối'));
  }
  const v37Path = 'docs/implementation/INTL_VONG37_DOC.md';
  const v37 = fs.readFileSync(v37Path, 'utf-8');
  check('doc V37 §0 đã sửa i18n 256 → 260/0/1', v37.includes('260 PASSED, 0 FAILED, 1 SKIPPED'));
  check('doc V37 §1 shelfLanding :980–985', v37.includes(':980–985'));
  check('doc V37 §1 mirrorHandedness dùng ở HandTrackingController.ts:290', v37.includes('HandTrackingController.ts:290'));
  check('doc V37 §1 stepHandDrop :879', v37.includes('**:879**'));
  check('doc V37 §1 tickHandDrop :2767–2781', v37.includes('**:2767–2781**'));
  check('doc V37 §2 mục 3 đã sửa :34–36 → :39–40', v37.includes(':39–40'));
  check('doc V37 §7.1/§7.6 ghi 13 dòng + quy kết V37', v37.includes('13 dòng') && v37.includes('V37 sửa, KHÔNG phải V34'));
  check('doc V37 §9.3 ghi parent CHẤP NHẬN vượt cap', v37.includes('CHẤP NHẬN vượt cap'));
}

console.log(`\nVòng 38 wf15: ${passed} PASSED, ${failed} FAILED, ${skipped} SKIPPED`);
if (failed > 0) process.exit(1);
