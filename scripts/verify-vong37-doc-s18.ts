/**
 * Vòng 37 (doc + ngoại lệ display-only S-18) — kiểm định render LaTeX trên
 * card hướng dẫn + khóa chữ WF-04 (CM-S4/CM-S6/UD-S-14/UD-S-15).
 * Quyết định Hội đồng AI Phiên 07 §3 (mục 16–17); parent chấp nhận ngoại lệ
 * render S-18 ở Phiên 06.
 *
 * §1 khóa tĩnh: GuideNextActionCard import RichMathText và bọc cả
 * {instruction} lẫn {hintText} — không còn render plain text.
 * §2a probe render thật bằng katex trực tiếp (không CSS) + đúng regex tách
 * của RichMathText đọc từ MathFormula.tsx, trên chuỗi s3f thật: đoạn LaTeX
 * phải render thành KaTeX, không còn dấu $ nguyên mã. §2b probe render card
 * đầy đủ (mẫu Vòng 9) — SKIP khi tsx/Node vướng 'katex/dist/katex.min.css'
 * (giới hạn đã biết, tiền lệ N9/N10 ở verify-i18n.ts); §1 vẫn khóa đường
 * dây card → RichMathText, kiểm tay trên browser thật khi merge.
 * §3 khóa trạng thái chữ WF-04 đã kiểm bằng grep (đính chính S-3 của
 * parent 2026-11-27): "tới đích" / "quãng đường dài hơn" = 0 trúng trong
 * src/; V76 VIẾT LẠI WF-04 b.1/b.2/b.3 theo cụm photogate (thiết kế
 * THIET_KE_V76_PHOTOGATE_2.md §2.1–§2.3, land V75–V77) nên các khóa chữ
 * bấm tay của V37 §3 (tự quy ước / "(chưa có trong app)" / "Bỏ qua bước này" /
 * "bấm lại ngay tại chỗ" / "(chưa kể sai số phản ứng bấm tay)") ĐÃ HẾT HIỆU
 * LỰC theo thiết kế — §3 nay khóa wording cổng quang thay thế (p1a–p3d),
 * không sửa ngược text sản phẩm về bấm tay. Các key s1/s2/s3 cũ trong
 * vi.ts/en.ts chỉ còn là key chết (không code nào đọc — guard dùng p-key);
 * check en "not hand-timed" + p3d dưới đây khóa text SỐNG, không khóa key chết.
 * §4 khóa doc V37 (bảng địa chỉ chuẩn + chữ trigger mới + nội dung space).
 * §5 nhãn ảnh chụp header script V33 (lịch sử giữ nguyên, chỉ thêm nhãn).
 * §6 6 comment startHandDrop đã chết đã trỏ sang stepHandDrop.
 *
 * Chạy: npx tsx scripts/verify-vong37-doc-s18.ts
 */
import * as fs from 'node:fs';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
// Static import (mẫu Vòng 9) cho phần không dính CSS. LƯU Ý (giới hạn đã
// biết, tiền lệ N9/N10 ở verify-i18n.ts): trước V37, GuideNextActionCard
// import RichMathText từ MathFormula, mà MathFormula import
// 'katex/dist/katex.min.css' nên tsx/Node KHÔNG nạp được card — V37 đã bỏ
// import CSS thừa đó khỏi MathFormula.tsx (CSS KaTeX vẫn nạp toàn cục ở
// src/main.tsx:4, §1 khóa điều này). §2b render card đầy đủ nay kỳ vọng
// PASS; nếu môi trường khác vẫn không nạp được thì SKIP (không fail) và §1
// vẫn khóa đường dây; kiểm tay trên browser thật khi merge.
import katex from 'katex';
import { STRINGS_VI } from '../src/i18n/vi';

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
function skip(name: string, why = ''): void {
  skipped++;
  console.log(`  ⏭️ SKIP: ${name}${why ? ` — ${why}` : ''}`);
}

const cardPath = 'src/components/panels/GuideNextActionCard.tsx';
const cardSrc = fs.readFileSync(cardPath, 'utf-8');
const ewSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
const viSrc = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
const enSrc = fs.readFileSync('src/i18n/en.ts', 'utf-8');

console.log('--- §1: S-18 khóa tĩnh — card bọc instruction + hintText bằng RichMathText ---');
check(
  'card import RichMathText từ ../common/MathFormula',
  cardSrc.includes("import { RichMathText } from '../common/MathFormula';"),
);
check(
  '{instruction} được bọc <RichMathText text={instruction} />',
  cardSrc.includes('<RichMathText text={instruction} />'),
);
check(
  '{hintText} được bọc <RichMathText text={hintText} />',
  cardSrc.includes('<RichMathText text={hintText} />'),
);
check('không còn render plain {instruction} trong JSX', !cardSrc.includes('>{instruction}<'));
check('không còn render plain {hintText} trong JSX', !cardSrc.includes('} {hintText}'));
{
  const mathSrc = fs.readFileSync('src/components/common/MathFormula.tsx', 'utf-8');
  check(
    'RichMathText tách $...$/$$...$$ rồi render từng đoạn bằng KaTeX',
    mathSrc.includes("import katex from 'katex'") && mathSrc.includes('$$'),
  );
  check(
    'MathFormula KHÔNG import katex CSS (V37 — CSS nạp toàn cục ở main.tsx, import thừa làm crash tsx)',
    !/^import 'katex\/dist\/katex\.min\.css';$/m.test(mathSrc),
  );
  check(
    'main.tsx vẫn nạp CSS KaTeX toàn cục (không mất style công thức ở browser)',
    fs.readFileSync('src/main.tsx', 'utf-8').includes("import 'katex/dist/katex.min.css';"),
  );
}

console.log('--- §2a: S-18 probe render thật (katex trực tiếp + regex tách của RichMathText) ---');
{
  // Chuỗi s3f thật (vi, đã thay param) — đúng chuỗi card nhận qua reasonKey.
  const s3fVi = (STRINGS_VI.guard.wf04.s3f as string)
    .replace('{p0}', '0,450')
    .replace('{p1}', '1,11')
    .replace('{p2}', '0,32');
  check('fixture: chuỗi vi s3f thật chứa $...$ LaTeX', s3fVi.includes('$\\Delta t'));
  // Lấy đúng regex tách của RichMathText từ MathFormula.tsx (không sao chép
  // tay — nếu regex đổi thì probe dùng regex mới, không trôi khỏi code thật).
  const mathSrc = fs.readFileSync('src/components/common/MathFormula.tsx', 'utf-8');
  const regexMatch = mathSrc.match(/const regex = (\/.*?\/g);/);
  check('đọc được regex tách $...$ của RichMathText từ MathFormula.tsx', !!regexMatch);
  if (regexMatch) {
    // eslint-disable-next-line no-eval
    const splitRegex = eval(regexMatch[1]) as RegExp;
    const segments: Array<{ isMath: boolean; content: string }> = [];
    let lastIndex = 0;
    let m: RegExpExecArray | null;
    splitRegex.lastIndex = 0;
    while ((m = splitRegex.exec(s3fVi)) !== null) {
      if (m.index > lastIndex) {
        segments.push({ isMath: false, content: s3fVi.slice(lastIndex, m.index) });
      }
      const raw = m[0];
      segments.push({ isMath: true, content: raw.startsWith('$$') ? raw.slice(2, -2) : raw.slice(1, -1) });
      lastIndex = splitRegex.lastIndex;
    }
    if (lastIndex < s3fVi.length) {
      segments.push({ isMath: false, content: s3fVi.slice(lastIndex) });
    }
    const mathSegs = segments.filter((s) => s.isMath);
    check('RichMathText tách được đúng 1 đoạn LaTeX từ s3f', mathSegs.length === 1, `mathSegs=${mathSegs.length}`);
    check('đoạn LaTeX tách ra chứa công thức Delta t + v', mathSegs.length === 1 && mathSegs[0].content.includes('Delta t') && mathSegs[0].content.includes('v ='));
    let rendered = '';
    let renderOk = false;
    try {
      rendered = segments.map((s) =>
        s.isMath ? katex.renderToString(s.content, { throwOnError: true }) : s.content,
      ).join('');
      renderOk = true;
    } catch (err) {
      renderOk = false;
      console.error(`  render KaTeX lỗi: ${err instanceof Error ? err.message.slice(0, 160) : String(err)}`);
    }
    check('KaTeX render đoạn LaTeX s3f thành công (throwOnError)', renderOk);
    check('HTML sau render chứa class KaTeX', rendered.includes('katex'));
    check('HTML sau render KHÔNG còn dấu $ nguyên mã', !rendered.includes('$'));
    check('cảnh báo s3f (text thường) giữ nguyên sau render', rendered.includes('Cảnh báo'));
    check('số liệu v = 1,11 giữ nguyên sau render', rendered.includes('1,11'));
    // Hồi quy: chuỗi không LaTeX đi qua cùng regex thì không tách đoạn math.
    const plain = 'Đặt đồng hồ bấm giây lên bàn.';
    splitRegex.lastIndex = 0;
    check('chuỗi không LaTeX không tách đoạn math nào', splitRegex.exec(plain) === null);
  }
}

console.log('--- §2b: S-18 probe render card đầy đủ (SKIP khi tsx vướng CSS KaTeX) ---');
{
  try {
    const { LanguageProvider, ensureViTableLoaded } = await import(
      '../src/i18n/LanguageContext'
    );
    const { GuideNextActionCard } = await import(
      '../src/components/panels/GuideNextActionCard'
    );
    await ensureViTableLoaded();
    const s3fVi = (STRINGS_VI.guard.wf04.s3f as string)
      .replace('{p0}', '0,450')
      .replace('{p1}', '1,11')
      .replace('{p2}', '0,32');
    const html = renderToString(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(GuideNextActionCard, {
          action: {
            stepIndex: 3,
            totalSteps: 3,
            titleVi: 'Bước 3',
            actionVerbVi: 'Thả bi',
            instructionVi: s3fVi,
            reasonKey: 'guard.wf04.s3f',
            reasonParams: { p0: '0,450', p1: '1,11', p2: '0,32' },
          },
        }),
      ),
    );
    check('card render được (markup non-empty, có tiêu đề bước)', html.length > 200 && html.includes('Bước 3'));
    check('HTML card chứa KaTeX (công thức đã render, không còn là mã)', html.includes('katex'));
    check(
      'HTML card KHÔNG còn dấu $ nguyên mã của reason s3f',
      !html.includes('$'),
      'còn $ trong HTML render',
    );
    check('cảnh báo s3f vẫn hiện dạng text thường', html.includes('Cảnh báo'));
    check('số liệu v = 1,11 trong công thức vẫn hiện', html.includes('1,11'));
    const plainHtml = renderToString(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(GuideNextActionCard, {
          action: {
            stepIndex: 1,
            totalSteps: 3,
            titleVi: 'Bước 1',
            actionVerbVi: 'Đặt đồng hồ',
            instructionVi: 'Đặt đồng hồ bấm giây lên bàn.',
            hintVi: null,
          },
        }),
      ),
    );
    check(
      'instruction không LaTeX render y nguyên, không thêm KaTeX',
      plainHtml.includes('Đặt đồng hồ bấm giây lên bàn.') && !plainHtml.includes('katex'),
    );
  } catch (err) {
    skip(
      '§2b probe render card đầy đủ',
      err instanceof Error ? err.message.slice(0, 160) : String(err),
    );
  }
}

console.log('--- §3: Khóa chữ WF-04 (CM-S4 / CM-S6 / UD-S-14 / UD-S-15) — wording cổng quang V76 ---');
check('CM-S4: không còn "tới đích" trong ExperimentWorkflows.ts', !ewSrc.includes('tới đích'));
check(
  'CM-S4: concept b.2 ghi "không phụ thuộc phản ứng bấm tay" + instruction b.2 "Nhấn nút Thả bi trên máng" + không còn "tự quy ước" (V76 thay bấm tay bằng cổng quang)',
  ewSrc.includes('không phụ thuộc phản ứng bấm tay') &&
    ewSrc.includes('Nhấn nút Thả bi trên máng') &&
    !ewSrc.includes('tự quy ước'),
);
check(
  'UD-S-15: tiêu đề b.1 nay là bố trí máng + 2 cổng quang (máng/cổng ĐÃ có trong app từ V75 — không còn "(chưa có trong app)")',
  ewSrc.includes("titleVi: 'Bước 1: Bố trí máng nghiêng và 2 cổng quang điện'") &&
    ewSrc.includes("titleEn: 'Step 1: Set up the inclined track and 2 photogates'") &&
    !ewSrc.includes("titleVi: 'Bước 1: (chưa có trong app)"),
);
check(
  'UD-S-15: suggestedAction b.1 thành hành động bố trí máng/cổng (không còn "Bỏ qua bước này — sang bước 2")',
  ewSrc.includes("suggestedActionVi: 'Đặt máng nghiêng lên bàn, kẹp 2 cổng vào khấc A/B, đặt bi vào điểm thả'") &&
    !ewSrc.includes("suggestedActionVi: 'Bỏ qua bước này — sang bước 2'"),
);
check(
  'UD-S-14: không còn "quãng đường dài hơn" ở cả 3 file (inline + vi + en)',
  !ewSrc.includes('quãng đường dài hơn') &&
    !viSrc.includes('quãng đường dài hơn') &&
    !enSrc.includes('longer distance'),
);
check(
  'UD-S-14: cảnh báo p3d đứng trước số liệu + hướng dẫn kiểm tra lại lượt thả (V76 thay "bấm lại ngay tại chỗ" bằng thả lại bi)',
  ewSrc.includes('reasonVi: `Cảnh báo: Δt = ${dtText} s quá ngắn (< 0,05 s)') &&
    ewSrc.includes('kiểm tra lại lượt thả') &&
    viSrc.includes('p3d: `Cảnh báo: Δt = {p0} s quá ngắn'),
);
check(
  'CM-S6: p2d/p3c/p3d ghi "(không phải bấm tay)" — đo bằng cổng quang (inline + vi, V76 thay "(chưa kể sai số phản ứng bấm tay)")',
  ewSrc.split('không phải bấm tay').length - 1 >= 2 &&
    viSrc.split('không phải bấm tay').length - 1 >= 2,
);
check(
  'CM-S6: en p2d/p3c/p3d ghi "not hand-timed" (V76 thay "not counting hand-timing reaction error" ở text sống)',
  enSrc.split('not hand-timed').length - 1 >= 2,
);
check(
  'UD-S-14 en: p3d bắt đầu bằng Warning + hướng dẫn check the release again (V76 thay re-time on the spot)',
  enSrc.includes('p3d: `Warning: Δt = {p0} s is too short (< 0.05 s)') &&
    enSrc.includes('check the release again'),
);
check(
  'CM-S4 (bổ sung đính chính S-3): tiêu đề b.3 nay tính v = s/Δt từ số đo cổng quang (không còn "Thả viên bi" trong tiêu đề)',
  ewSrc.includes("titleVi: 'Bước 3: Tính tốc độ v = s/Δt từ số đo cổng quang'") &&
    ewSrc.includes("titleEn: 'Step 3: Compute the speed v = s/Δt from the photogate measurement'"),
);
check(
  'CM-S4 (bổ sung đính chính S-3): suggestedAction b.3 thành hành động thả bi qua hai cổng quang (không còn "Bỏ qua việc thả bi — chỉ bấm giờ bằng tay")',
  ewSrc.includes("suggestedActionVi: 'Thả bi qua hai cổng quang rồi đọc tốc độ v kèm độ không đảm bảo'") &&
    !ewSrc.includes("suggestedActionVi: 'Bỏ qua việc thả bi — chỉ bấm giờ bằng tay trên đồng hồ bấm giây'"),
);

console.log('--- §4: Doc V37 có bảng địa chỉ chuẩn + chữ trigger mới + nội dung space ---');
{
  const docPath = 'docs/implementation/INTL_VONG37_DOC.md';
  check('doc triển khai INTL_VONG37_DOC.md tồn tại', fs.existsSync(docPath), docPath);
  if (fs.existsSync(docPath)) {
    const doc = fs.readFileSync(docPath, 'utf-8');
    check("doc có bảng 'địa chỉ chuẩn hiện hành' (reconcile 1732–1762)", doc.includes('1732–1762'));
    check("doc ghi case 'commit-slot' :2709", doc.includes(':2709'));
    check('doc ghi chữ trigger mới (dời số dòng + ngưỡng ≥ 2 địa chỉ chuẩn)', doc.includes('thêm/xóa dòng phía trên') && doc.includes('≥ 2'));
    check('doc ghi chính xác nội dung cần đổi trong space (C-20 doing → done)', doc.includes('C-20') && doc.includes('doing') && doc.includes('done'));
    check('doc ghi PDF roadmap v2 §7 chờ parent (v3 nếu cần)', doc.includes('PDF') && doc.includes('chờ parent'));
    check('doc đối chiếu đủ 18 mục + 3 mục thêm (mục 19/20/21)', doc.includes('mục 19') && doc.includes('mục 20') && doc.includes('mục 21'));
  }
}

console.log('--- §5: Nhãn ảnh chụp header script V33 (lịch sử giữ nguyên) ---');
{
  const v33 = fs.readFileSync('scripts/verify-vong33-a2-shelf.ts', 'utf-8');
  check('header script V33 gắn nhãn "Ảnh chụp lúc V33"', v33.includes('Ảnh chụp lúc V33'));
  check(
    'câu "(vô hại" lịch sử trong header vẫn giữ nguyên (không sửa ngược)',
    v33.includes('(vô hại: mỗi tick bị supersede; chỉ tick landed mới') &&
      v33.includes('quyết định trạng thái cuối)'),
  );
}

console.log('--- §6: 6 comment startHandDrop đã chết đã trỏ sang stepHandDrop ---');
{
  const srcFiles = ['src/three-runtime/gauzeSnap.ts', 'src/App.tsx', 'src/hand-tracking/handSession.ts'];
  const hits = srcFiles.flatMap((f) => {
    const src = fs.readFileSync(f, 'utf-8');
    return src.split('\n').filter((l) => l.includes('startHandDrop')).map((l) => `${f}: ${l.trim()}`);
  });
  check('không còn "startHandDrop" trong src/ (code + comment)', hits.length === 0, hits.join(' | '));
  const hs = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf-8');
  check(
    'comment tạo session trỏ stepHandDrop (handSession.ts:878)',
    hs.includes('stepHandDrop (handSession.ts:878)'),
  );
}

console.log(`\nVòng 37 doc-s18: ${passed} PASSED, ${failed} FAILED, ${skipped} SKIPPED`);
if (failed > 0) process.exit(1);
