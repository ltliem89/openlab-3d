/**
 * Vòng 6 — Kiểm định chuẩn quốc tế (WCAG 2.2 AA, SI/GUM, xAPI, hiệu năng).
 * Chạy sau `npm run build` (phần D đọc dist): npx tsx scripts/verify-vong6-intl.ts
 * Test B+C chi tiết nằm ở scripts/verify-vong6-xapi-gum.ts (60 test); file này
 * kiểm thêm các mục A/D và spot-check B/C theo đúng đề bài Vòng 6.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatWithUncertainty, pilotUncertainty } from '../src/core-physics/measurementDisplay';
import {
  labEventToXapiStatement,
  XAPI_OUTBOX_MAX_STATEMENTS,
} from '../src/packaging/xapiEmitter';
import type { LabEventLog } from '../src/three-runtime/LabEnvironmentEngine';
// Vòng 8: bảng vi tải lười trong LanguageContext — test phải preload trước
// khi gọi formatWithUncertainty (nó dịch 'measure.unknown' qua translate).
import { ensureViTableLoaded } from '../src/i18n/LanguageContext';
await ensureViTableLoaded();

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}`);
}
function checkTrue(name: string, actual: boolean) {
  if (actual) passed++;
  else failed++;
  console.log(`${actual ? '  ✅ PASS' : '  ❌ FAIL'}: ${name}`);
}
function read(p: string): string {
  return fs.readFileSync(path.join(ROOT, p), 'utf8');
}

/* ---------- WCAG: tương phản ---------- */
function luminance(hex: string): number {
  const c = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(fg: string, bg: string): number {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
console.log('--- (A) WCAG 2.2 AA: tương phản ≥ 4.5:1 ---');
const pairs: Array<[string, string, string]> = [
  ['#94A3B8 trên #0B1930 (HandCameraPanel chữ nhỏ)', '#94A3B8', '#0B1930'],
  ['#A8BCD5 trên #0B1930 (chữ phụ panel tối)', '#A8BCD5', '#0B1930'],
  ['#94A3B8 (slate-400) trên #0B172A (InspectorPanel)', '#94A3B8', '#0B172A'],
  ['#E8F2FF trên #0B1930 (chữ chính panel tối)', '#E8F2FF', '#0B1930'],
  ['#38BDF8 trên #0B1930 (focus outline/link)', '#38BDF8', '#0B1930'],
];
for (const [name, fg, bg] of pairs) {
  const r = contrast(fg, bg);
  checkTrue(`${name}: ${r.toFixed(2)}:1 ≥ 4.5`, r >= 4.5);
}
const oldRatio = contrast('#6B7F99', '#0B1930');
console.log(`  (tham chiếu: màu cũ #6B7F99 trên #0B1930 chỉ ${oldRatio.toFixed(2)}:1 — dưới chuẩn, đã sửa)`);

console.log('--- (A) WCAG: focus, skip link, tên nút, phím, toast ---');
const css = read('src/index.css');
checkTrue(':focus-visible outline 3px #38BDF8 trong index.css', css.includes(':focus-visible') && css.includes('3px solid #38bdf8'));
checkTrue('skip link CSS .ol-skip-link chỉ hiện khi focus', css.includes('.ol-skip-link') && css.includes('.ol-skip-link:focus-visible'));
const app = read('src/App.tsx');
checkTrue('skip link <a href="#main-viewport"> trong App.tsx', app.includes('href="#main-viewport"') && app.includes('Bỏ qua tới phòng thí nghiệm'));
checkTrue('id="main-viewport" trên <main>', (app.match(/id="main-viewport"/g) || []).length >= 1);
// Vòng 19 (2): toast dời từ App.tsx vào hàng đợi Z2 của LabViewport3D —
// check theo vị trí mới (thuộc tính WCAG giữ nguyên, chỉ đổi file).
const vp19 = read('src/three-runtime/LabViewport3D.tsx');
checkTrue('toast có role="status" + aria-live="polite" (Z2 viewport)', vp19.includes('role="status"') && vp19.includes('aria-live="polite"'));
checkTrue('di chuyển bằng phím: ArrowLeft/Right/Up/Down + PageUp/PageDown + Enter', ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].every((k) => app.includes(`case '${k}'`)) && app.includes("case 'Enter'"));
checkTrue('phím tắt cũ Alt+N / Ctrl+S / Ctrl+O còn nguyên', app.includes("e.key === 'n'") && app.includes("e.key === 's'") && app.includes("e.key === 'o'"));
const topNav = read('src/components/navigation/TopNavBar.tsx');
checkTrue('TopNavBar không còn focus:outline-none', !topNav.includes('focus:outline-none'));
// Vong 8 (B.6): aria-label fullscreen nay qua key i18n vp.a.exitFs/vp.a.openFs
// (bang vi van giu dung nhan tieng Viet cu).
const vi = read('src/i18n/vi.ts');
const en = read('src/i18n/en.ts');
const viewport = read('src/three-runtime/LabViewport3D.tsx');
checkTrue('nút fullscreen toolbar có aria-label tiếng Việt', viewport.includes("aria-label={isFullscreen ? t('vp.a.exitFs') : t('vp.a.openFs')}") && vi.includes("exitFs: 'Thoát toàn màn hình'") && vi.includes("openFs: 'Mở toàn màn hình'") && en.includes("exitFs: 'Exit fullscreen'"));
const guide = read('src/components/panels/GuideNextActionCard.tsx');
// Vòng 7 (C): hướng dẫn phím nay nằm ở key i18n guide.keysHelp (vi/en),
// card render qua t('guide.keysHelp') thay vì chuỗi hard-code trong file card.
checkTrue('card chỉ dẫn ghi hướng dẫn phím', guide.includes("guide.keysHelp") && vi.includes('PageUp/PageDown') && en.includes('PageUp/PageDown'));

/* ---------- (C) SI/GUM spot-check ---------- */
console.log('--- (C) SI/GUM: formatWithUncertainty + U95 thí điểm ---');
check(
  'format 123,45 ± 0,0238 (ĐCNN 0,01) → làm tròn lên 0,03',
  formatWithUncertainty({ value: 123.45, unit: 'g', uncertainty: 0.0238, status: 'verified' }, 0.01),
  '123,45 ± 0,03 g (k = 2)',
);
check(
  'thiếu uncertainty → "± chưa rõ", không bịa',
  formatWithUncertainty({ value: 6, unit: 'V', status: 'reported' }, 0.01),
  '6,00 ± chưa rõ V',
);
const balU = pilotUncertainty('OL3D-EQP-BAL-0001', 123.45);
checkTrue('BAL U95 đã làm tròn lên = 0,03 g', balU !== null && balU.roundedU95 === 0.03);
const cylU = pilotUncertainty('OL3D-EQP-CYL-0001', 90);
checkTrue('CYL U95 đã làm tròn lên = 1 ml', cylU !== null && cylU.roundedU95 === 1);
const volU = pilotUncertainty('OL3D-EQP-VOL-0001', 6);
checkTrue('VOL U95 đã làm tròn lên = 0,03 V', volU !== null && volU.roundedU95 === 0.03);

/* ---------- (B) xAPI spot-check ---------- */
console.log('--- (B) xAPI: verb / score / timestamp / outbox cap ---');
const actor = { name: 'Cô Giáo', mbox: 'mailto:co.giao@truong.edu.vn' };
const passEvent = {
  eventId: 'evt-1',
  eventType: 'WORKFLOW_STEP_PASS',
  realTimestampUtc: '2026-11-26T14:00:00.000Z',
  localTimestamp: '2026-11-26 21:00:00',
  simulationElapsedSeconds: 120,
  summaryVi: 'WF-08 bước 2 pass',
  payload: { workflowId: 'WF-08', stepIndex: 2, reasonVi: 'Đòn bẩy thăng bằng' },
} as unknown as LabEventLog;
const passStmt = labEventToXapiStatement(passEvent, actor, [passEvent]);
checkTrue('PASS → verb completed', passStmt?.verb.id === 'http://adlnet.gov/expapi/verbs/completed');
checkTrue('PASS → object WF-08/step-2', (passStmt?.object.id ?? '').endsWith('/WF-08/step-2'));
checkTrue('PASS → timestamp lấy realTimestampUtc của log', passStmt?.timestamp === '2026-11-26T14:00:00.000Z');
const failEvent = {
  ...passEvent,
  eventId: 'evt-2',
  eventType: 'WORKFLOW_STEP_FAIL',
  payload: { workflowId: 'WF-08', stepIndex: 3, reasonVi: 'Mô-men lệch 12%' },
} as unknown as LabEventLog;
const failStmt = labEventToXapiStatement(failEvent, actor, [passEvent, failEvent]);
checkTrue('FAIL → verb attempted', failStmt?.verb.id === 'http://adlnet.gov/expapi/verbs/attempted');
checkTrue(
  'FAIL → reasonVi trong extensions khóa fail-reason',
  (failStmt?.result?.extensions as Record<string, unknown> | undefined)?.[
    'http://openlab.edu.vn/extensions/fail-reason'
  ] === 'Mô-men lệch 12%',
);
checkTrue('thiếu actor → không phát (null)', labEventToXapiStatement(passEvent, null, [passEvent]) === null);
check('outbox cap = 500 statement', XAPI_OUTBOX_MAX_STATEMENTS, 500);

/* ---------- (D) Hiệu năng ---------- */
console.log('--- (D) Hiệu năng: chunk / lazy / HUD / lưu trữ / ảnh ---');
const viteCfg = read('vite.config.ts');
checkTrue('vite.config.ts có manualChunks tách three/katex/mediapipe', viteCfg.includes('manualChunks') && viteCfg.includes('node_modules/three') && viteCfg.includes('node_modules/katex') && viteCfg.includes('@mediapipe/tasks-vision'));
checkTrue('App.tsx lazy 3 modal nặng', app.includes('lazy(() =>') && app.includes('MicroscopeSimulationModal') && app.includes('NeuralDeviceNetworkModal') && app.includes('StudentVideoGuideModal'));
checkTrue('PerfHud chỉ mount khi ?perf=1', app.includes("get('perf') === '1'") && app.includes('<PerfHud />'));
const storage = read('src/domain/projectStorage.ts');
checkTrue('projectStorage chặn lưu khi > 4 MB với thông báo rõ', storage.includes('4 * 1024 * 1024') && storage.includes('Bộ nhớ trình duyệt đầy'));
const previewCtrl = read('src/three-runtime/EquipmentImagePreviewController.ts');
checkTrue('compressPhotoDataUrl giới hạn 200 KB/ảnh', previewCtrl.includes('MAX_CUSTOM_PHOTO_BYTES = 200 * 1024'));

// Kích thước chunk thật trong dist (chạy sau build).
const distAssets = path.join(ROOT, 'dist', 'assets');
if (fs.existsSync(distAssets)) {
  const jsFiles = fs
    .readdirSync(distAssets)
    .filter((f) => f.endsWith('.js'))
    .map((f) => ({ f, size: fs.statSync(path.join(distAssets, f)).size }))
    .sort((a, b) => b.size - a.size);
  console.log('  Top chunk JS trong dist/assets:');
  for (const { f, size } of jsFiles.slice(0, 6)) {
    console.log(`    - ${f}: ${(size / 1024).toFixed(0)} KB`);
  }
  const entry = jsFiles.find((x) => x.f.startsWith('index-')) ?? jsFiles[0];
  const entryKb = entry.size / 1024;
  console.log(`  Chunk chính (${entry.f}): ${entryKb.toFixed(0)} KB — mục tiêu < 1024 KB`);
  checkTrue(`chunk chính < 1 MB (${entryKb.toFixed(0)} KB)`, entryKb < 1024);
  const katexWoff2 = fs.readdirSync(distAssets).filter((f) => f.endsWith('.woff2'));
  console.log(`  KaTeX woff2 trong dist/assets: ${katexWoff2.length} file`);
  const handDir = path.join(ROOT, 'dist', 'hand-tracking');
  if (fs.existsSync(handDir)) {
    const handFiles = fs.readdirSync(path.join(handDir, 'wasm')).length + 1;
    checkTrue(`dist/hand-tracking đủ 5 file (model + 4 wasm)`, handFiles === 5);
  } else {
    checkTrue('dist/hand-tracking tồn tại', false);
  }
} else {
  console.log('  ⚠️ dist/ chưa có — chạy `npm run build` trước rồi chạy lại script này.');
  failed++;
}

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 6 INTL TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
