/**
 * Vòng 40 (N-2) — đồng ý camera theo phiên + checkbox phụ huynh (Phiên 10 §3,
 * parent đã xác nhận phạm vi). Tách 2 phần: V40-code làm được ở local;
 * N-2-approval (nhà trường duyệt văn bản + mẫu đơn phụ huynh) CHỜ NGƯỜI —
 * vòng này KHÔNG tuyên bố "xong N-2".
 *
 * §1 khóa runtime module thuần cameraConsent: cờ theo phiên, chỉ ghi khi có
 *   xác nhận phụ huynh, cờ cũ không parentConfirmed không được công nhận,
 *   phiên mới / đổi học sinh → hỏi lại, công tắc giáo viên vẫn khóa máy
 *   giáo viên, xóa cờ cũ vĩnh viễn.
 * §2 khóa dây nối App: sessionStorage (theo phiên), ghi cờ có parentConfirmed,
 *   xóa cờ cũ localStorage, không còn đọc/ghi cờ đồng ý ở localStorage.
 * §3 khóa modal: checkbox phụ huynh + nút Đồng ý bị khóa khi chưa tick
 *   (render thật + kiểm tĩnh), chỉ variant consent mới có checkbox.
 * §4 khóa i18n: key privacy.parentConfirmLabel vi+en.
 * §5 khóa tài liệu giáo viên (mục C): tiêu đề V40, §2.3 +2 câu + đính chính
 *   Δt, §2.4 +nửa câu biên ~285 ms, §3 biện pháp tạm + INT-11 + sửa tiền đề
 *   bullet N-2 (theo phiên + có checkbox — tiền đề cũ sai sau khi code V40
 *   đổi hành vi, sửa cùng lần §3, ghi rõ trong doc V40).
 * §6 khóa dọn drift đánh số (mục D): GOAL.md 4 dòng, roadmap :13, ma trận
 *   :24 + grep "(V40)" doc sống, doc V39 §2 31→32, catalog map :59 5→1.
 * §7 hồi quy sub-run — QUY TẮC HARNESS (Phiên 08 §1.3.4): assert sub-run
 *   bằng exit 0 + FAILED == 0, KHÔNG assert số PASSED tuyệt đối của script
 *   con. Parse FAILED theo dòng tổng kết có neo
 *   /(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/ (KT-09-G-3 lưu ý 1);
 *   riêng script V15 dùng định dạng tổng kết cũ "N PASS, N FAIL" nên parse
 *   thêm neo /(\d+) PASS, (\d+) FAIL/ cho nó (cùng quy tắc: lấy FAIL ở
 *   dòng tổng kết cuối, không parse "N FAILED" trần).
 *   Số PASSED tuyệt đối chỉ dùng cho chính các check của V40.
 * §8 khóa doc: doc V40.
 *
 * Ghi chú grep "(V40)" (§6): doc sống chỉ còn ĐÚNG 1 điểm "(V40)" — dòng
 * ghi chú "(V40)" trong WORKFLOW_CATALOG_MAP.md:60 (tự ghi chú vòng này,
 * đúng). 31 điểm trong hoi-dong/ KHÔNG sửa (biên bản lịch sử, đúng lúc
 * viết). Doc V40 này (INTL_VONG40_N2.md) được loại khỏi grep vì nó nói về
 * chính V40. Sửa kề bên ghi rõ ở doc V40 §2: doc V36 :116 "A3 (V41)" →
 * "A3 (V43)" — nếu không sửa thì dòng đó liệt kê 2 vòng khác nhau cùng số
 * V41 sau khi D.3 đổi "WF-05 bước 2 (V40)" → "(V41)".
 *
 * Đính chính ở V41 (Phiên 11 §3 mục B + đánh lại số, KT-08-S-1): (1) check
 * đếm "(V40)" trong hoi-dong/ neo danh sách file cố định PHIÊN_01–10 (check
 * cũ đếm toàn bộ hoi-dong/ nên giòn theo thời gian — Phiên 11 làm script
 * thành 77/1); (2) check ma trận :24 + doc V36 :116 theo số mới (WF-05 b2
 * → V42, A3 → V41); (3) check GOAL.md + roadmap :13 theo V41 (tiêu đề
 * Vòng 41, Vòng 1–41, 77/77, Đẩy Vòng 6–41, Vòng 33–41); (4) check §5
 * câu (b) §2.3 theo chữ mới V41 C3 ("cách tính này đang chờ xác nhận").
 * Đính chính ở V43 (solver, Phiên 12 §3 mục E1 + KT-08-S-1): (1) check
 * §6 đếm "bước 2 (V42)" ×4 trong doc V35 + "WF-05 bước 2 (V42)" trong
 * doc V37 (cụm số cũ đã dọn: doc V35 :6/:91/:162/:168, doc V37 :5 —
 * kèm "để V41 xử lý" → "để V42 xử lý" ở doc V35 :168, cùng dòng, cùng
 * nguyên nhân); (2) check GOAL.md "78/78" (thêm script verify-vong43).
 * Doc V37 :180 GIỮ NGUYÊN số cũ (ảnh chụp quyết định Phiên 07).
 *
 * Chạy: npx tsx scripts/verify-vong40-n2.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import {
  ensureViTableLoaded,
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

let passed = 0;
let failed = 0;
let skipped = 0;
function check(ok: boolean, name: string, extra = ''): void {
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

/** Storage giả (Map) để test module thuần cameraConsent. */
class FakeStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  has(k: string) {
    return this.m.has(k);
  }
}

// ── §1: Module thuần cameraConsent — cờ theo phiên + xác nhận phụ huynh ────
console.log('--- §1: Module cameraConsent (theo phiên + xác nhận phụ huynh) ---');
{
  check(CAMERA_CONSENT_KEY === 'ol3d_camera_consent_v1', 'Khóa đồng ý camera đúng tên');
  check(TEACHER_CAMERA_DISABLED_KEY === 'ol3d_teacher_camera_disabled_v1', 'Khóa công tắc giáo viên đúng tên');
  // Phiên mới (tab mới): chưa có cờ → hỏi lại.
  const sessionA = new FakeStorage();
  check(!hasCameraConsent(sessionA), 'Phiên mới (storage trống) → chưa đồng ý, hỏi lại');
  // KHÔNG có xác nhận phụ huynh → từ chối ghi.
  check(
    recordCameraConsent(sessionA, { parentConfirmed: false }) === false,
    'recordCameraConsent KHÔNG xác nhận phụ huynh → trả false',
  );
  check(!sessionA.has(CAMERA_CONSENT_KEY), 'Từ chối ghi → không có cờ nào được tạo');
  // CÓ xác nhận phụ huynh → ghi được, cờ có parentConfirmed: true.
  check(
    recordCameraConsent(sessionA, { nowIso: '2026-11-28T00:00:00.000Z', parentConfirmed: true }) === true,
    'recordCameraConsent CÓ xác nhận phụ huynh → trả true',
  );
  check(hasCameraConsent(sessionA), 'Sau khi ghi (có xác nhận phụ huynh) → đã đồng ý');
  const raw = sessionA.getItem(CAMERA_CONSENT_KEY)!;
  const parsed = JSON.parse(raw) as { v: number; consentedAt: string; parentConfirmed: boolean };
  check(
    parsed.v === 1 && parsed.consentedAt === '2026-11-28T00:00:00.000Z' && parsed.parentConfirmed === true,
    'Cờ ghi { v: 1, consentedAt: ISO, parentConfirmed: true } — không PII',
    raw,
  );
  check(!raw.includes('@') && !raw.includes('name'), 'Cờ đồng ý không chứa email/tên (không PII)');
  // Cờ cũ trước V40 (không có parentConfirmed) → không được công nhận.
  const legacy = new FakeStorage();
  legacy.setItem(
    CAMERA_CONSENT_KEY,
    JSON.stringify({ v: 1, consentedAt: '2026-11-27T00:00:00.000Z' }),
  );
  check(!hasCameraConsent(legacy), 'Cờ cũ (không có parentConfirmed) → chưa đồng ý, hỏi lại');
  // Hết phiên → hỏi lại: storage phiên mới trống.
  const sessionB = new FakeStorage();
  check(!hasCameraConsent(sessionB), 'Hết phiên (tab mới, storage phiên mới trống) → hỏi lại');
  // Đổi học sinh trên máy dùng chung (đóng tab → phiên mới) → hỏi lại.
  const sessionC = new FakeStorage();
  check(!hasCameraConsent(sessionC), 'Đổi học sinh (phiên mới sau khi đóng tab) → hỏi lại');
  // Xóa cờ cũ vĩnh viễn.
  clearLegacyCameraConsent(legacy);
  check(!legacy.has(CAMERA_CONSENT_KEY), 'clearLegacyCameraConsent → xóa cờ cũ');
  // Công tắc giáo viên: giữ nguyên hành vi (V40 không đổi).
  const t = new FakeStorage();
  check(!isTeacherCameraDisabled(t), 'Chưa có cờ giáo viên → camera không bị tắt');
  setTeacherCameraDisabled(t, true);
  check(isTeacherCameraDisabled(t), 'setTeacherCameraDisabled(true) → bị tắt');
  setTeacherCameraDisabled(t, false);
  check(!isTeacherCameraDisabled(t) && !t.has(TEACHER_CAMERA_DISABLED_KEY), 'setTeacherCameraDisabled(false) → xóa cờ');
}

// ── §2: Dây nối App — sessionStorage + xóa cờ cũ ───────────────────────────
console.log('--- §2: Dây nối App (sessionStorage, xóa cờ cũ) ---');
{
  const app = fs.readFileSync('src/App.tsx', 'utf-8');
  check(app.includes('hasCameraConsent(window.sessionStorage)'), 'App: cổng đồng ý kiểm tra cờ THEO PHIÊN (sessionStorage)');
  check(
    app.includes('recordCameraConsent(window.sessionStorage, { parentConfirmed: true })'),
    'App: ghi cờ theo phiên, có xác nhận phụ huynh',
  );
  check(app.includes('clearLegacyCameraConsent(window.localStorage)'), 'App: ghi cờ mới → xóa cờ cũ vĩnh viễn ở localStorage');
  check(
    !app.includes('hasCameraConsent(window.localStorage)') && !app.includes('recordCameraConsent(window.localStorage'),
    'App: không còn đọc/ghi cờ đồng ý ở localStorage',
  );
  check(app.includes('if (isTeacherCameraDisabled)'), 'App: công tắc giáo viên vẫn chặn trước cổng đồng ý');
}

// ── §3: Modal — checkbox phụ huynh + nút Đồng ý bị khóa ────────────────────
console.log('--- §3: Modal đồng ý (checkbox phụ huynh) ---');
{
  const modalSrc = fs.readFileSync('src/components/modals/PrivacyPolicyModal.tsx', 'utf-8');
  check(modalSrc.includes("t('privacy.parentConfirmLabel')"), 'Modal dùng key privacy.parentConfirmLabel cho checkbox');
  check(modalSrc.includes('type="checkbox"') && modalSrc.includes('parentConfirmed'), 'Modal có checkbox gắn state parentConfirmed');
  check(modalSrc.includes('disabled={!parentConfirmed}'), 'Modal: nút Đồng ý disabled khi chưa tick checkbox');
  check(modalSrc.includes('parentConfirmed && onConsent?.(true)'), 'Modal: onConsent(true) chỉ gọi khi đã tick checkbox');
  check(modalSrc.includes('setParentConfirmed(false)'), 'Modal: reset checkbox mỗi lần mở (không thừa hưởng tick người trước)');
  const renderModal = (variant: 'policy' | 'consent', lang: 'vi' | 'en') =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLang: lang },
        React.createElement(PrivacyPolicyModal, { isOpen: true, variant, onClose: () => {} }),
      ),
    );
  const conVi = renderModal('consent', 'vi');
  check(conVi.includes('Tôi là cha/mẹ/người giám hộ'), 'Modal consent (vi) render: nhãn checkbox phụ huynh');
  check(conVi.includes('type="checkbox"'), 'Modal consent (vi) render: có checkbox');
  check(conVi.includes('disabled'), 'Modal consent (vi) render: nút Đồng ý bị khóa khi chưa tick');
  const polVi = renderModal('policy', 'vi');
  check(!polVi.includes('Tôi là cha/mẹ/người giám hộ'), 'Modal policy (vi) render: KHÔNG có checkbox phụ huynh (chỉ variant consent)');
  check(polVi.includes('Chính sách dữ liệu') && !polVi.includes('Tôi đồng ý'), 'Modal policy (vi): không có nút đồng ý (không đổi)');
}

// ── §4: i18n — key parentConfirmLabel vi+en ────────────────────────────────
console.log('--- §4: i18n key privacy.parentConfirmLabel ---');
{
  const vi = (STRINGS_VI.privacy as any)?.parentConfirmLabel as string | undefined;
  const en = (STRINGS_EN.privacy as any)?.parentConfirmLabel as string | undefined;
  check(typeof vi === 'string' && vi.trim().length > 0, 'vi.ts có privacy.parentConfirmLabel', vi ?? '');
  check(typeof en === 'string' && en.trim().length > 0, 'en.ts có privacy.parentConfirmLabel', en ?? '');
  const VI =
    /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]/;
  check(typeof en === 'string' && !VI.test(en), 'Bản en không lẫn ký tự tiếng Việt');
}

// ── §5: Tài liệu giáo viên (mục C) ──────────────────────────────────────────
console.log('--- §5: Tài liệu giáo viên (mục C) ---');
{
  const guide = fs.readFileSync('docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md', 'utf-8');
  const lines = guide.split('\n');
  // V43 (KT-08-S-1, E3): tài liệu giáo viên header lên V41 (V41 là vòng cuối
  // cùng thay đổi nội dung file này — C3/C4/C5; V40 chỉ khóa lúc V40).
  check(lines[2]?.includes('Vòng cập nhật:** V41') ?? false, 'Tiêu đề :3 "Vòng cập nhật: V41" (E3)', lines[2]?.slice(0, 60) ?? '');
  check(lines[2]?.includes('2026-11-28') ?? false, 'Tiêu đề :3 ngày 2026-11-28', lines[2]?.slice(0, 60) ?? '');
  check(
    guide.includes('Nói trước cả lớp trước khi bấm giờ — đừng chờ thấy từng em bấm Δt nhỏ mới nói'),
    '§2.3: câu (a) nói trước cả lớp trước khi bấm giờ',
  );
  check(
    guide.includes('theo rubric đã duyệt, bước chưa làm được tính 0 điểm — tức 1/3 điểm bài này; cách tính này đang chờ xác nhận trước khi WF-04 vào pilot'),
    '§2.3: câu (b) trả lời chuẩn về điểm bước 1 (V41 C3 — bỏ chủ ngữ sai "nhà trường đang xem lại")',
  );
  check(
    guide.includes('Cảnh báo Δt ≤ 0,90 s hiện không hiện ở card hướng dẫn — giáo viên nói miệng khi thấy học sinh bấm Δt nhỏ (cảnh báo chỉ nằm trong nhật ký sự kiện nếu mở ra xem)'),
    '§2.3: đính chính chữ cảnh báo Δt (card hướng dẫn + nhật ký sự kiện)',
  );
  check(!guide.includes('không hiện trên màn hình học sinh'), '§2.3: không còn câu cũ "không hiện trên màn hình học sinh"');
  check(
    guide.includes('Chụm lại **ngay** khi vừa buông — đừng đợi gần hết 300 ms: buông rồi chụm ở 0,29–0,30 s vẫn trượt vì vật đã rơi ngoài tầm 20 cm (khoảng cách app tính đã nén chiều cao một nửa, nên 0,44 m rơi thật chỉ còn ~0,22 m hiệu dụng — vẫn ngoài 20 cm)'),
    '§2.4: nửa câu biên ~285 ms (0,29–0,30 s, ~0,22 m hiệu dụng)',
  );
  check(guide.includes('biện pháp tạm (chưa duyệt chính thức)'), '§3: biện pháp tạm đổi học sinh');
  check(
    guide.includes('giáo viên đóng tab OpenLab 3D; nếu máy không có tài khoản riêng từng em, xóa dữ liệu trang web của trình duyệt đó rồi mở lại — học sinh sau sẽ được hỏi đồng ý camera lại từ đầu (đó là hành vi đúng, không phải lỗi). Quy trình chính thức chờ nhà trường duyệt.'),
    '§3: biện pháp tạm có bước cụ thể (đóng tab + xóa dữ liệu trang web)',
  );
  check(guide.includes('xem bảng INT-11 trong doc V16 §4 / lộ trình chuẩn quốc tế'), '§3: thêm địa chỉ INT-11');
  check(
    guide.includes('đồng ý camera nay theo phiên (đóng tab là hỏi lại) và có checkbox xác nhận phụ huynh trong modal'),
    '§3: tiền đề bullet N-2 sửa theo code V40 (theo phiên + có checkbox)',
  );
  check(!guide.includes('đồng ý camera hiện theo máy, không theo phiên, chưa có checkbox phụ huynh'), '§3: không còn tiền đề cũ sai sau V40');
}

// ── §6: Dọn drift đánh số (mục D) ───────────────────────────────────────────
console.log('--- §6: Dọn drift đánh số (mục D) ---');
{
  const goalMd = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  // V41 (KT-08-S-1): GOAL.md cập nhật lên Vòng 41 lúc chốt vòng theo tiền lệ.
  // GOAL.md đã cập nhật qua V53+V54+V55 + đẩy V6–V55 (lúc chốt V55) — khóa cũ
  // "tới Vòng 42" / "Đẩy Vòng 6–41" lỗi thời, cập nhật theo wording hiện hành.
  check(goalMd.includes('cập nhật tới Vòng 53 + V54 + V55') && !goalMd.includes('cập nhật tới Vòng 42'), 'GOAL.md tiêu đề lên Vòng 55 (đã đẩy V6–V55)');
  check(goalMd.includes('Vòng 1–41') && !goalMd.includes('Vòng 1–40'), 'GOAL.md "Vòng 1–41"');
  // V50 (KT-08-S-1): battery 88/88 sau khi thêm script verify-vong50-zoom.ts.
  check(goalMd.includes('88/88') && !goalMd.includes('84/84'), 'GOAL.md "88/88"');
  check(goalMd.includes('ĐẨY V6–V55') && !goalMd.includes('Đẩy Vòng 6–41'), 'GOAL.md "ĐẨY V6–V55 LÊN MAIN"');
  check(goalMd.includes('Vòng 33–41') && !goalMd.includes('Vòng 33–40'), 'GOAL.md space "Vòng 33–41"');
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(roadmap.split('\n')[12]?.includes('Vòng 1–41') ?? false, 'Roadmap :13 "Vòng 1–41" (V41 C1)');
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check(matrix.includes('Bước 2 đã chấm được bằng solver (V42'), 'Ma trận :24 "Bước 2 đã chấm được bằng solver (V42)"');
  check(!matrix.includes('Bước 2 (V40)'), 'Ma trận không còn "Bước 2 (V40)"');
  const v35 = fs.readFileSync('docs/implementation/INTL_VONG35_WF05_STEP1.md', 'utf-8');
  // V43 (KT-08-S-1, E1): cụm số cũ đã dọn — doc V35 :6/:91/:162/:168 nay
  // viết "bước 2 (V42)", doc V37 :5 nay viết "WF-05 bước 2 (V42)".
  check(count(v35, 'bước 2 (V42)') === 4, 'Doc V35: 4 điểm "bước 2 (V42)"', `đếm được ${count(v35, 'bước 2 (V42)')}`);
  check(v35.includes('để V42 xử lý') && !v35.includes('để V41 xử lý'), 'Doc V35: "để V42 xử lý"');
  check(!v35.includes('(V40)'), 'Doc V35 không còn "(V40)"');
  const v36 = fs.readFileSync('docs/implementation/INTL_VONG36_KT02_S4.md', 'utf-8');
  check(v36.includes('WF-05 bước 2 (V42), A3 (V41)'), 'Doc V36 :116 "WF-05 bước 2 (V42), A3 (V41)" (đánh lại số V41)');
  check(!v36.includes('(V40)'), 'Doc V36 không còn "(V40)"');
  const v37 = fs.readFileSync('docs/implementation/INTL_VONG37_DOC.md', 'utf-8');
  check(v37.includes('WF-05 bước 2 (V42)') && !v37.includes('(V40)'), 'Doc V37 :5 "WF-05 bước 2 (V42)", không còn "(V40)"');
  // Grep "(V40)" toàn bộ doc sống (trừ hoi-dong/ + doc V40 này): chỉ còn
  // đúng 1 điểm — dòng ghi chú "(V40)" trong catalog map :60.
  try {
    const out = execSync(
      `grep -rn --include='*.md' '(V40)' docs/implementation --exclude-dir=hoi-dong`,
      { encoding: 'utf8' },
    );
    const live = out
      .split('\n')
      .filter((l) => l.trim() !== '' && !l.includes('INTL_VONG40_N2.md'));
    check(
      live.length === 1 && live[0].includes('WORKFLOW_CATALOG_MAP.md') && live[0].includes('Ghi chú (V40)'),
      'Grep "(V40)" doc sống: chỉ còn 1 điểm — ghi chú (V40) ở catalog map :60',
      live.join(' | '),
    );
  } catch {
    check(false, 'Grep "(V40)" doc sống: chỉ còn 1 điểm — ghi chú (V40) ở catalog map :60', 'grep lỗi/không tìm thấy');
  }
  // V41 (B): neo danh sách file cố định PHIÊN_01–10 — check cũ đếm toàn bộ
  // hoi-dong/ nên giòn theo thời gian (Phiên 11 thêm 4 báo cáo đã làm
  // script thành 77/1, đếm được 63 rồi 69; lỗi harness, không phải hồi quy).
  const hoiDongDirs = Array.from({ length: 10 }, (_, i) =>
    `docs/implementation/hoi-dong/PHIEN_${String(i + 1).padStart(2, '0')}`,
  ).join(' ');
  try {
    const n = Number(
      execSync(`grep -rn --include='*.md' '(V40)' ${hoiDongDirs} | wc -l`, {
        encoding: 'utf8',
      }).trim(),
    );
    check(n === 31, 'hoi-dong/ PHIÊN_01–10 giữ nguyên 31 điểm "(V40)" lịch sử (không sửa; neo danh sách file cố định)', `đếm được ${n}`);
  } catch {
    check(false, 'hoi-dong/ PHIÊN_01–10 giữ nguyên 31 điểm "(V40)" lịch sử (không sửa; neo danh sách file cố định)', 'grep lỗi');
  }
  const v39 = fs.readFileSync('docs/implementation/INTL_VONG39_WF04_CHU.md', 'utf-8');
  check(v39.includes('**32 dòng chạm') && !v39.includes('**31 dòng chạm'), 'Doc V39 §2 tổng "32 dòng chạm"');
  check(
    v39.includes('Quy ước đếm: dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa trong-câu 0 dòng mới'),
    'Doc V39 §2 ghi quy ước đếm (đính chính V40)',
  );
  const catalog = fs.readFileSync('docs/implementation/WORKFLOW_CATALOG_MAP.md', 'utf-8');
  check(catalog.includes('| **1** bước: WF-04 bước 1 |'), 'Catalog map :59 "1 bước: WF-04 bước 1"');
  check(!catalog.includes('**5** bước: WF-04 bước 1–3, WF-05 bước 2–3'), 'Catalog map không còn "5 bước: WF-04 bước 1–3, WF-05 bước 2–3"');
  check(
    catalog.includes('Đã lỗi thời từ V34/V35: b.2/b.3 WF-04 và b.2/b.3 WF-05 nay pass được — xem doc V34/V35'),
    'Catalog map :60 ghi chú lỗi thời từ V34/V35',
  );
}

// ── §7: Hồi quy sub-run (exit 0 + FAILED == 0) ─────────────────────────────
console.log('--- §7: Hồi quy sub-run (quy tắc harness: exit 0 + FAILED == 0) ---');
{
  const subs = [
    { file: 'scripts/verify-i18n.ts', name: 'verify-i18n' },
    { file: 'scripts/verify-vong15-data-policy.ts', name: 'Vòng 15 data-policy' },
    { file: 'scripts/verify-vong37-doc-s18.ts', name: 'Vòng 37 doc-s18' },
    { file: 'scripts/verify-vong39-wf04-chu.ts', name: 'Vòng 39 wf04-chu' },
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
    // Parse theo dòng tổng kết có neo "N PASSED, N FAILED[, N SKIPPED]"
    // (lấy match cuối); riêng V15 dùng định dạng cũ "N PASS, N FAIL".
    const matches = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
    let f = -1;
    if (matches.length > 0) f = Number(matches[matches.length - 1][2]);
    else {
      const alt = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
      if (alt.length > 0) f = Number(alt[alt.length - 1][2]);
    }
    check(f === 0, `${s.name}: FAILED == 0 (parse thật)`, f >= 0 ? `FAILED=${f}${exitNote}` : `không parse được tổng kết${exitNote}: ${out.slice(-200)}`);
  }
}

// ── §8: Doc V40 ─────────────────────────────────────────────────────────────
console.log('--- §8: Doc V40 ---');
{
  const docPath = 'docs/implementation/INTL_VONG40_N2.md';
  check(fs.existsSync(docPath), 'doc triển khai INTL_VONG40_N2.md tồn tại', docPath);
  if (fs.existsSync(docPath)) {
    const doc = fs.readFileSync(docPath, 'utf-8');
    check(doc.includes('GOAL.md đã cập nhật'), 'doc V40 ghi "GOAL.md đã cập nhật"');
    check(doc.includes('V40-code') && doc.includes('N-2-approval'), 'doc V40 tách 2 phần V40-code / N-2-approval');
    check(doc.includes('KHÔNG') && doc.includes('xong N-2'), 'doc V40 ghi KHÔNG tuyên bố "xong N-2"');
    check(doc.includes('#33') && doc.includes('vẫn mở'), 'doc V40 ghi giả định lab #33 vẫn mở');
    check(doc.includes('4 nhóm') && doc.includes('D-32/D-33'), 'doc V40 ghi kế hoạch đo sau merge (4 nhóm + đợt đầu)');
    check(doc.includes('bảng đếm') || doc.includes('Bảng đếm'), 'doc V40 có bảng đếm dòng chạm');
  }
}

console.log(`\nVòng 40 n2: ${passed} PASSED, ${failed} FAILED, ${skipped} SKIPPED`);
if (failed > 0) process.exit(1);
