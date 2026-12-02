/**
 * OPENLAB 3D — Vòng 11 (d): kiểm định translate() localize số + probe
 * guide.wf01.rhoHint 2 ngôn ngữ.
 *
 * Chạy:  npx tsx scripts/verify-vong11-number-format.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Phạm vi:
 * - translate('vi'|'en', k, {p: number}) format số theo locale:
 *   24.5 → '24,5' (vi) / '24.5' (en); 1450 → '1450' cả 2 (không grouping);
 *   1 → '1'; 0.03 → '0,03' / '0.03'; chuỗi param không đổi.
 * - Probe guide.wf01.rhoHint với param SỐ thô: vi khớp chuỗi gốc
 *   (ExperimentWorkflowEngine.ts:303); en chứa '24.5 ml' + '0.03 g',
 *   không chứa '24,5'.
 * - Giới hạn (ghi rõ): param cần > 2 chữ số thập phân thì tiếp tục
 *   truyền chuỗi định dạng sẵn (escape hatch).
 */

import { translate, ensureViTableLoaded, ensureEnTableLoaded } from '../src/i18n/LanguageContext';

// Cả hai bảng đều tải lười — preload trước khi gọi translate().
await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`✅ ${name}`);
  } else {
    failed++;
    console.error(`❌ ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

// Key probe: dùng key thật có sẵn trong cả 2 bảng (log.volumeReadingOk
// có placeholder {v} {angle} {dv}).
const KEY = 'log.volumeReadingOk';
const VI = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]/;

console.log('-- translate() format param số theo locale --');
check("vi: 24.5 → '24,5'", translate('vi', KEY, { v: 24.5, angle: 3, dv: 0.4 }).includes('24,5 ml'),
  translate('vi', KEY, { v: 24.5, angle: 3, dv: 0.4 }));
check("en: 24.5 → '24.5'", translate('en', KEY, { v: 24.5, angle: 3, dv: 0.4 }).includes('24.5 ml'),
  translate('en', KEY, { v: 24.5, angle: 3, dv: 0.4 }));
check("vi + en: 1450 → '1450' (không grouping thành 1.450/1,450)",
  translate('vi', KEY, { v: 1450, angle: 3, dv: 0.4 }).includes('1450 ml')
  && translate('en', KEY, { v: 1450, angle: 3, dv: 0.4 }).includes('1450 ml'));
check("vi + en: 1 → '1' (minimumFractionDigits 0)",
  translate('vi', KEY, { v: 1, angle: 3, dv: 0.4 }).includes('1 ml')
  && translate('en', KEY, { v: 1, angle: 3, dv: 0.4 }).includes('1 ml'));
check("vi: 0.03 → '0,03'; en: 0.03 → '0.03'",
  translate('vi', KEY, { v: 24.5, angle: 3, dv: 0.03 }).includes('0,03 ml')
  && translate('en', KEY, { v: 24.5, angle: 3, dv: 0.03 }).includes('0.03 ml'));
check("vi: 66.25 → '66,25'; en: 66.25 → '66.25'",
  translate('vi', KEY, { v: 66.25, angle: 3, dv: 0.4 }).includes('66,25 ml')
  && translate('en', KEY, { v: 66.25, angle: 3, dv: 0.4 }).includes('66.25 ml'));
check("chuỗi param không đổi: '±1' vẫn là '±1'",
  translate('vi', KEY, { v: '±1', angle: 3, dv: 0.4 }).includes('±1 ml'));
check('param số nguyên cũ render giống String(v): 800 → 800',
  translate('vi', KEY, { v: 800, angle: 3, dv: 0.4 }).includes('800 ml')
  && translate('en', KEY, { v: 800, angle: 3, dv: 0.4 }).includes('800 ml'));

console.log('-- Probe guide.wf01.rhoHint với param SỐ thô --');
const RHO = { vU: 1, v: 24.5, vRel: 5.8, mU: 0.03, m: 66.25, mRel: 0.05 };
const rhoVi = translate('vi', 'guide.wf01.rhoHint', RHO);
const rhoEn = translate('en', 'guide.wf01.rhoHint', RHO);
const rhoViExpected =
  'Ống đong đang quyết định sai số của em: ±1 ml trên 24,5 ml (≈5,8%) áp đảo cân ±0,03 g trên 66,25 g (≈0,05%) — muốn ρ chính xác hơn, hãy đọc mực nước thật ngang tầm mắt, mắt ngang đáy mặt cong.';
check('vi khớp CHÍNH XÁC chuỗi gốc (ExperimentWorkflowEngine.ts:303)', rhoVi === rhoViExpected,
  rhoVi === rhoViExpected ? '' : `thấy: ${rhoVi}`);
check("en chứa '24.5 ml' + '0.03 g'", rhoEn.includes('24.5 ml') && rhoEn.includes('0.03 g'), rhoEn);
check("en KHÔNG chứa '24,5' (dấu phẩy kiểu vi-VN)", !rhoEn.includes('24,5'), rhoEn);
check('en không chứa ký tự tiếng Việt', !VI.test(rhoEn));
check("en chứa '5.8%' + '66.25 g' + '0.05%'",
  rhoEn.includes('5.8%') && rhoEn.includes('66.25 g') && rhoEn.includes('0.05%'));

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 11 NUMBER-FORMAT TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
