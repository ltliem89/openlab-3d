/**
 * 13/12/2026 — Lệnh user: bỏ chú thích "Bước..." trên màn hình, ẩn thanh
 * toast thành công/thông tin, chọn camera chạy thẳng nhận dạng tay,
 * biểu tượng camera nổi bật.
 * Chạy: npx tsx scripts/verify-ui-buoc-toast-camera-20261213.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const src = (p: string) => readFileSync(join(root, p), 'utf8');
let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean) => {
  if (ok) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}`); }
};

const app = src('src/App.tsx');
const vp = src('src/three-runtime/LabViewport3D.tsx');
const nav = src('src/components/navigation/TopNavBar.tsx');
const panel = src('src/components/hand-tracking/HandCameraPanel.tsx');
const vi = src('src/i18n/vi.ts');
const en = src('src/i18n/en.ts');

// 1. Không còn chú thích Bước luôn hiện trên màn hình mô phỏng.
check('Viewport không render GuideNextActionCard', !vp.includes('<GuideNextActionCard'));
check('Viewport vẫn giữ logic guideNextAction/chấm điểm', vp.includes('guideNextAction') && vp.includes('GradeReportModal'));
check('TopNav không còn badge Bước', !nav.includes('nav.step.badge'));
check('TopNav vẫn giữ nút chuyển bước trước/sau', nav.includes('nav-step-back') && nav.includes('nav-step-forward'));
check('Tab dưới không còn số bước (vi)', vi.includes("guideDetailed: 'Hướng dẫn'") && vi.includes("guideShort: 'Hướng dẫn'"));
check('Tab dưới không còn số bước (en)', en.includes("guideDetailed: 'Guide'") && en.includes("guideShort: 'Guide'"));
check('Panel Hướng dẫn mở chủ động vẫn còn', app.includes('StudentGuidedStepPanel') && app.includes('isStudentGuideOpen'));

// 2. Toast success/info ẩn, warning/error còn hiện, vẫn ghi nhật ký.
check('notify chỉ đẩy warning/error lên màn hình',
  app.includes("if (tone === 'warning' || tone === 'error')") &&
  app.includes('setToasts((prev) => [{ id, message, tone }, ...prev].slice(0, MAX_VISIBLE_TOASTS))'));
check('notify vẫn ghi nhật ký hoạt động mọi mức', app.includes('setRecentLogs((prev) => ['));
check('Giáo viên tắt camera báo warning (còn hiện)',
  app.includes("notify(t('privacy.disabledToast'), 'warning')"));

// 3. Camera 1 bấm chạy thẳng; cổng đồng ý phiên + phụ huynh giữ nguyên.
check('Không toast chờ khi bật/tắt camera',
  !app.includes("consentEnabledToast'), 'success'") && !app.includes('Camera tay: ĐÃ TẮT'));
check('Cổng đồng ý theo phiên vẫn giữ', app.includes('hasCameraConsent(window.sessionStorage)'));
check('Xác nhận phụ huynh vẫn bắt buộc khi ghi đồng ý',
  app.includes('recordCameraConsent(window.sessionStorage, { parentConfirmed: true })'));
check('Đồng ý xong bật camera ngay', app.includes('setIsHandCameraEnabled(true);'));
check('Panel tự init/start nhận dạng khi mount',
  panel.includes('controller\n      .init()') && panel.includes('controller.start('));
check('Khung camera 144x108 giữ nguyên', panel.includes('w-[144px]') && panel.includes('h-[108px]'));

// 4. Nút camera nổi bật desktop + mobile, trạng thái bật/tắt phân biệt.
check('Nút camera desktop nổi bật (ring + gradient + nhãn)',
  nav.includes('data-hand-clickable="nav-hand-camera"') &&
  nav.includes('ring-[#38BDF8]/60') && nav.includes('ring-[#F5C542]/70') &&
  nav.includes("t('nav.hand.on')") && nav.includes("t('nav.hand.off')"));
check('Nút camera mobile nổi bật', nav.includes('data-hand-clickable="nav-hand-camera-mobile"'));
check('Trạng thái bật có chấm xanh nhấp nháy + aria-pressed',
  nav.includes('bg-[#16A34A]') && nav.includes('animate-pulse') &&
  nav.includes('aria-pressed={isHandCameraEnabled}'));

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exitCode = 1;
