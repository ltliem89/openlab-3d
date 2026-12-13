/**
 * VÒNG 15 (C) — Chính sách dữ liệu học sinh INT-33.
 * Cờ đồng ý camera + công tắc giáo viên, modal chính sách dữ liệu,
 * policy doc, key privacy.*, cổng đồng ý trong handler toggle camera,
 * camera không gửi/không lưu khung hình hay điểm mốc.
 * VÒNG 40 (N-2) cập nhật script này theo KT-08-S-1 (vòng chạm nội dung
 * script khóa thì sửa script đó): recordCameraConsent nay nhận opts
 * { nowIso?, parentConfirmed } và chỉ ghi khi có xác nhận phụ huynh;
 * App đọc/ghi cờ ở sessionStorage (theo phiên) thay vì localStorage;
 * thêm key privacy.parentConfirmLabel (24 key).
 * Chạy: npx tsx scripts/verify-vong15-data-policy.ts
 */
import * as fs from 'fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import {
  ensureViTableLoaded,
  ensureEnTableLoaded,
  LanguageProvider,
} from '../src/i18n/LanguageContext';
import {
  CAMERA_CONSENT_KEY,
  TEACHER_CAMERA_DISABLED_KEY,
  hasCameraConsent,
  recordCameraConsent,
  clearLegacyCameraConsent,
  isTeacherCameraDisabled,
  setTeacherCameraDisabled,
} from '../src/packaging/cameraConsent';
import { PrivacyPolicyModal } from '../src/components/modals/PrivacyPolicyModal';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passCount = 0;
let failCount = 0;
function check(cond: boolean, msg: string, extra?: string) {
  if (cond) {
    console.log(`  ✅ PASS: ${msg}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${msg}${extra ? ` — ${extra}` : ''}`);
    failCount++;
  }
}
const VI =
  /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]/;

/** Storage giả (Map) để test module thuần cameraConsent. */
class FakeStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  has(k: string) { return this.m.has(k); }
}

// ── 1. Module thuần cameraConsent ──────────────────────────────────────────
console.log('\n[1] Module cameraConsent (cờ đồng ý + công tắc giáo viên)');
check(CAMERA_CONSENT_KEY === 'ol3d_camera_consent_v1', 'Khóa đồng ý camera đúng tên');
check(TEACHER_CAMERA_DISABLED_KEY === 'ol3d_teacher_camera_disabled_v1', 'Khóa công tắc giáo viên đúng tên');
{
  const s = new FakeStorage();
  check(!hasCameraConsent(s), 'Chưa có cờ → chưa đồng ý');
  check(!isTeacherCameraDisabled(s), 'Chưa có cờ giáo viên → camera không bị tắt');
  // V40 (N-2): ghi cờ bắt buộc có xác nhận phụ huynh; cờ cũ không có
  // parentConfirmed không còn được công nhận.
  check(
    recordCameraConsent(s, { nowIso: '2026-11-27T00:00:00.000Z', parentConfirmed: true }),
    'recordCameraConsent có xác nhận phụ huynh → ghi được cờ',
  );
  check(hasCameraConsent(s), 'Sau recordCameraConsent → đã đồng ý');
  const raw = s.getItem(CAMERA_CONSENT_KEY)!;
  const parsed = JSON.parse(raw) as { v: number; consentedAt: string; parentConfirmed: boolean };
  check(parsed.v === 1 && parsed.consentedAt === '2026-11-27T00:00:00.000Z' && parsed.parentConfirmed === true, 'Cờ ghi { v: 1, consentedAt: ISO, parentConfirmed: true } — không PII', raw);
  check(!raw.includes('@') && !raw.includes('name'), 'Cờ đồng ý không chứa email/tên (không PII)');
  const s0 = new FakeStorage();
  check(!recordCameraConsent(s0, { parentConfirmed: false }), 'recordCameraConsent KHÔNG có xác nhận phụ huynh → từ chối ghi');
  check(!s0.has(CAMERA_CONSENT_KEY), 'Từ chối ghi → không có cờ nào được tạo');
  const s0b = new FakeStorage();
  s0b.setItem(CAMERA_CONSENT_KEY, JSON.stringify({ v: 1, consentedAt: '2026-11-27T00:00:00.000Z' }));
  check(!hasCameraConsent(s0b), 'Cờ cũ (không có parentConfirmed) → chưa đồng ý, hỏi lại');
  const s0c = new FakeStorage();
  s0c.setItem(CAMERA_CONSENT_KEY, JSON.stringify({ v: 1, consentedAt: '2026-11-27T00:00:00.000Z', parentConfirmed: true }));
  clearLegacyCameraConsent(s0c);
  check(!s0c.has(CAMERA_CONSENT_KEY), 'clearLegacyCameraConsent → xóa cờ cũ');
  const s2 = new FakeStorage();
  s2.setItem(CAMERA_CONSENT_KEY, 'not-json');
  check(!hasCameraConsent(s2), 'Cờ hỏng (không phải JSON) → chưa đồng ý');
  const s3 = new FakeStorage();
  s3.setItem(CAMERA_CONSENT_KEY, JSON.stringify({ v: 1, consentedAt: 'không-phải-ngày' }));
  check(!hasCameraConsent(s3), 'Cờ có consentedAt không phải ngày → chưa đồng ý');
  const s4 = new FakeStorage();
  s4.setItem(CAMERA_CONSENT_KEY, JSON.stringify({ v: 2, consentedAt: '2026-11-27T00:00:00.000Z' }));
  check(!hasCameraConsent(s4), 'Cờ v !== 1 → chưa đồng ý');
  setTeacherCameraDisabled(s, true);
  check(isTeacherCameraDisabled(s), 'setTeacherCameraDisabled(true) → bị tắt');
  setTeacherCameraDisabled(s, false);
  check(!isTeacherCameraDisabled(s) && !s.has(TEACHER_CAMERA_DISABLED_KEY), 'setTeacherCameraDisabled(false) → xóa cờ');
  const s5 = new FakeStorage();
  s5.setItem(TEACHER_CAMERA_DISABLED_KEY, 'yes');
  check(!isTeacherCameraDisabled(s5), 'Cờ giáo viên khác "true" → không tính là tắt');
}

// ── 2. Policy doc ──────────────────────────────────────────────────────────
console.log('\n[2] Policy doc (bản đầy đủ trong repo)');
const viDoc = fs.readFileSync('docs/privacy/CHINH_SACH_DU_LIEU.md', 'utf8');
const enDoc = fs.readFileSync('docs/privacy/PRIVACY_POLICY.md', 'utf8');
check(viDoc.includes('Nghị định 13/2023') && viDoc.includes('Điều 20'), 'Doc vi: Nghị định 13/2023 Điều 20');
check(enDoc.includes('Decree 13/2023') && enDoc.includes('Article 20'), 'Doc en: Decree 13/2023 Article 20');
check(viDoc.includes('ol3d_camera_consent_v1') && viDoc.includes('ol3d_teacher_camera_disabled_v1'), 'Doc vi: liệt kê đúng 2 cờ mới');
check(viDoc.includes('không gửi') && viDoc.includes('không lưu'), 'Doc vi: camera không gửi / không lưu khung hình hay điểm mốc');
check(viDoc.includes('panel xAPI') && viDoc.includes('nút xóa'), 'Doc vi: cách xóa (nút xóa trong panel xAPI)');
check(viDoc.includes('KHÔNG phải tư vấn pháp lý') && viDoc.includes('Nhà trường'), 'Doc vi: ghi rõ cần nhà trường/pháp chế duyệt, không phải tư vấn pháp lý');
check(viDoc.includes('ol3d_xapi_outbox_v1') && viDoc.includes('ol3d_lti_session'), 'Doc vi: kiểm kê đủ khóa xAPI/LTI chính');
check(enDoc.includes('NOT legal advice'), 'Doc en: ghi rõ không phải tư vấn pháp lý');

// ── 3. Key privacy.* trong i18n ────────────────────────────────────────────
console.log('\n[3] Key privacy.* trong vi.ts/en.ts');
const PRIVACY_KEYS = [
  'title', 'linkLabel', 'closeLabel',
  'storedTitle', 'storedBody', 'sentTitle', 'sentBody',
  'cameraTitle', 'cameraBody', 'deleteTitle', 'deleteBody',
  'reviewNote', 'fullDocNote',
  'consentTitle', 'consentBody', 'parentConfirmLabel', 'consentAgree', 'consentDisagree',
  'consentEnabledToast', 'declinedToast', 'disabledToast',
  'teacherSwitchLabel', 'teacherSwitchHint', 'teacherDisabledNote',
] as const;
check(PRIVACY_KEYS.length === 24, `Đủ 24 key privacy.* (đếm được ${PRIVACY_KEYS.length})`);
const missingVi = PRIVACY_KEYS.filter((k) => !(STRINGS_VI.privacy as any)?.[k]);
const missingEn = PRIVACY_KEYS.filter((k) => !(STRINGS_EN.privacy as any)?.[k]);
check(missingVi.length === 0, 'Tất cả 24 key có trong vi.ts', missingVi.join(','));
check(missingEn.length === 0, 'Tất cả 24 key có trong en.ts', missingEn.join(','));
const enDirty = PRIVACY_KEYS.filter((k) => VI.test((STRINGS_EN.privacy as any)[k] ?? ''));
check(enDirty.length === 0, 'Bản en không lẫn ký tự tiếng Việt', enDirty.join(','));
const viEmpty = PRIVACY_KEYS.filter((k) => !((STRINGS_VI.privacy as any)[k] ?? '').trim());
check(viEmpty.length === 0, 'Bản vi không có key rỗng', viEmpty.join(','));

// ── 4. Render modal (policy + consent, vi + en) ───────────────────────────
console.log('\n[4] Render PrivacyPolicyModal');
const renderModal = (variant: 'policy' | 'consent', lang: 'vi' | 'en') =>
  renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLang: lang },
      React.createElement(PrivacyPolicyModal, { isOpen: true, variant, onClose: () => {} })),
  );
const polVi = renderModal('policy', 'vi');
check(polVi.includes('Chính sách dữ liệu') && polVi.includes('Dữ liệu lưu trên máy của em') && polVi.includes('Camera (nhận diện bàn tay)'), 'Modal policy (vi): đủ 3 mục chính + tiêu đề');
check(polVi.includes('Chính sách dữ liệu') && !polVi.includes('Tôi đồng ý'), 'Modal policy (vi): không có nút đồng ý');
const polEn = renderModal('policy', 'en');
check(polEn.includes('Data Policy') && polEn.includes('Data stored on your device') && !VI.test(polEn), 'Modal policy (en): đúng câu, sạch ký tự Việt');
const conVi = renderModal('consent', 'vi');
check(conVi.includes('Đồng ý dùng camera?') && conVi.includes('Tôi đồng ý') && conVi.includes('Không đồng ý'), 'Modal consent (vi): tiêu đề + 2 nút đồng ý/không đồng ý');
check(conVi.includes('Nghị định 13/2023 Điều 20'), 'Modal consent (vi): nhắc Nghị định 13/2023 Điều 20');
// V40 (N-2): checkbox xác nhận phụ huynh + nút Đồng ý bị khóa khi chưa tick.
check(conVi.includes('Tôi là cha/mẹ/người giám hộ') && conVi.includes('type="checkbox"'), 'Modal consent (vi): có checkbox xác nhận phụ huynh');
check(conVi.includes('disabled'), 'Modal consent (vi): nút Đồng ý bị khóa khi chưa tick checkbox');
const conEn = renderModal('consent', 'en');
check(conEn.includes('Allow camera use?') && conEn.includes('I agree') && conEn.includes('I do not agree') && !VI.test(conEn), 'Modal consent (en): đúng câu, sạch ký tự Việt');
const closed = renderToStaticMarkup(
  React.createElement(LanguageProvider, { initialLang: 'vi' },
    React.createElement(PrivacyPolicyModal, { isOpen: false, variant: 'policy', onClose: () => {} })),
);
check(closed === '', 'Modal isOpen=false → render rỗng');

// ── 5. Dây nối (grep mã nguồn) ─────────────────────────────────────────────
console.log('\n[5] Dây nối App / TopNavBar / LabViewport3D / Modal / XapiPanel');
const app = fs.readFileSync('src/App.tsx', 'utf8');
check(app.includes("import('./components/modals/PrivacyPolicyModal')"), 'App lazy-load PrivacyPolicyModal');
// V40 (N-2): cờ theo PHIÊN (sessionStorage), ghi cờ bắt buộc có xác nhận
// phụ huynh, xóa cờ cũ vĩnh viễn ở localStorage khi ghi cờ mới.
check(app.includes('hasCameraConsent(window.sessionStorage)'), 'App: cổng đồng ý kiểm tra cờ theo phiên trước khi bật camera');
check(app.includes('setPrivacyModalVariant(\'consent\')'), 'App: chưa có cờ → mở modal consent');
check(app.includes('recordCameraConsent(window.sessionStorage, { parentConfirmed: true })'), 'App: đồng ý (có xác nhận phụ huynh) → ghi cờ theo phiên rồi bật camera');
check(app.includes('clearLegacyCameraConsent(window.localStorage)'), 'App: ghi cờ mới → xóa cờ cũ vĩnh viễn ở localStorage');
check(!app.includes('hasCameraConsent(window.localStorage)') && !app.includes('recordCameraConsent(window.localStorage'), 'App: không còn đọc/ghi cờ đồng ý ở localStorage');
check(app.includes('isTeacherCameraDisabled') && app.includes('isCameraDisabledByTeacher={isTeacherCameraDisabled}'), 'App: truyền cờ giáo viên xuống TopNavBar');
check(app.includes('onOpenPrivacyPolicy={() =>'), 'App: truyền onOpenPrivacyPolicy xuống XapiPanel');
check(app.includes('onTeacherCameraDisabledChange={handleTeacherCameraDisabledChange}'), 'App: truyền handler công tắc giáo viên xuống LabViewport3D');
const top = fs.readFileSync('src/components/navigation/TopNavBar.tsx', 'utf8');
check(top.includes('isCameraDisabledByTeacher') && top.includes('disabled={isCameraDisabledByTeacher}'), 'TopNavBar: nút camera disabled khi giáo viên tắt');
check(top.includes("t('privacy.teacherDisabledNote')"), 'TopNavBar: chú thích "Giáo viên đã tắt camera cho lớp này"');
const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
check(vp.includes('isTeacherCameraDisabled={isTeacherCameraDisabled}') && vp.includes('onTeacherCameraDisabledChange={onTeacherCameraDisabledChange}'), 'LabViewport3D: chuyển tiếp cờ + handler cho modal môi trường');
const env = fs.readFileSync('src/components/modals/LabEnvironmentSpecModal.tsx', 'utf8');
check(env.includes("t('privacy.teacherSwitchLabel')") && env.includes("t('privacy.teacherSwitchHint')"), 'LabEnvironmentSpecModal: công tắc giáo viên dùng key privacy.*');
check(env.includes('!isStudentMode && onTeacherCameraDisabledChange'), 'LabEnvironmentSpecModal: công tắc chỉ hiện ở chế độ giáo viên');
const xapi = fs.readFileSync('src/packaging/XapiPanel.tsx', 'utf8');
check(xapi.includes("t('privacy.linkLabel')") && xapi.includes('onOpenPrivacyPolicy'), 'XapiPanel: link "Chính sách dữ liệu" mở modal');

// ── 6. Camera không gửi/không lưu (HandTrackingController không đổi) ──────
console.log('\n[6] Camera không gửi/không lưu khung hình hay điểm mốc');
const handFiles = fs.readdirSync('src/hand-tracking').filter((f) => f.endsWith('.ts'));
const handSrc = handFiles.map((f) => fs.readFileSync(`src/hand-tracking/${f}`, 'utf8')).join('\n');
const compFiles = fs.readdirSync('src/components/hand-tracking').filter((f) => f.endsWith('.tsx'));
const compSrc = compFiles.map((f) => fs.readFileSync(`src/components/hand-tracking/${f}`, 'utf8')).join('\n');
const forbidden = /sendBeacon|localStorage|sessionStorage|IndexedDB|XMLHttpRequest|postMessage/;
// 13/12/2026: HandCameraPanel đọc 1 khóa pref chẩn đoán ol3d_hand_diag (vòng 4
// 12/12, chỉ bật/tắt hộp chẩn đoán, không lưu khung hình/điểm mốc) — gỡ đúng
// dòng đó trước khi quét, mọi storage/send khác vẫn cấm.
const compSrcNoDiagPref = compSrc.replace(/window\.localStorage\.getItem\('ol3d_hand_diag'\)/g, '');
check(!forbidden.test(handSrc) && !forbidden.test(compSrcNoDiagPref), 'Hand-tracking: không sendBeacon/storage/IndexedDB/postMessage (trừ khóa pref chẩn đoán)');
const fetches = handSrc.match(/fetch\(/g) ?? [];
check(fetches.length === 1 && handSrc.includes("method: 'HEAD'"), 'Hand-tracking: chỉ 1 fetch HEAD kiểm tra file model local (không gửi dữ liệu)');
const appHand = fs.readFileSync('src/App.tsx', 'utf8');
check(appHand.includes('setIsHandCameraEnabled') && !/HandTrackingController.*fetch/.test(appHand), 'App: toggle camera không thêm đường gửi dữ liệu');

console.log(`\n== Vòng 15 (C) data-policy: ${passCount} PASS, ${failCount} FAIL ==`);
process.exit(failCount === 0 ? 0 : 1);
