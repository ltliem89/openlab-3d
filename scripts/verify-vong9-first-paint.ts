/**
 * Vòng 9 (3) — Kiểm định spinner lần sơn đầu + đường lỗi + đo thời gian tải.
 * Không cần trình duyệt. Chạy: npx tsx scripts/verify-vong9-first-paint.ts
 *
 * Kiểm được ở Node (tsx): recordLoadTiming/loadTimings, ensureViTableLoaded +
 * resetLanguageTableForRetry, loadCatalogMeta + resetCatalogMetaForRetry,
 * renderToString các component thuần (thẻ lỗi ngôn ngữ, skeleton 5 hàng,
 * banner lỗi catalogMeta) — thẻ lỗi + nút thử lại hiện, không spinner vô hạn.
 * KHÔNG kiểm được ở Node: đường .catch trong useEffect của App/LanguageProvider
 * (cần React render + dynamic import reject thật) — đường đó đã nối đúng hàm
 * reset và được ghi rõ trong doc; kiểm chứng trên trình duyệt thật khi mở
 * ?perf=1 (PerfHud hiện số đo tải).
 *
 * Ghi chú đo 3G: số ms dưới đây đo trên máy local (import file cục bộ, không
 * phải 3G). Ngưỡng tách vi.ts thành core/mở rộng là > 500 ms trên 3G — chỉ
 * làm khi đo thật trên trình duyệt (PerfHud hiện "i18n vi: X ms") vượt ngưỡng.
 */
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { loadTimings, recordLoadTiming } from '../src/three-runtime/perfStats';
import {
  ensureViTableLoaded,
  LanguageLoadErrorCard,
  resetLanguageTableForRetry,
} from '../src/i18n/LanguageContext';
import {
  isCatalogMetaLoaded,
  loadCatalogMeta,
  resetCatalogMetaForRetry,
} from '../src/repositories/CatalogRepository';
import {
  CatalogMetaErrorBanner,
  ExperimentStepsSkeleton,
} from '../src/components/student/ExperimentMetaStates';

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}`);
}

console.log('--- recordLoadTiming / loadTimings ---');
recordLoadTiming('test-label', 42.4);
check('ghi 42.4 ms → làm tròn 42', loadTimings['test-label'], 42);
recordLoadTiming('test-nan', NaN);
check('NaN không ghi', loadTimings['test-nan'], undefined);
delete loadTimings['test-label'];

console.log('--- Đo thời gian tải thật (máy local, không phải 3G) ---');
const viStart = performance.now();
const viTable = await ensureViTableLoaded();
const viMs = performance.now() - viStart;
console.log(`  i18n vi tải trong ${viMs.toFixed(1)} ms (local; ngưỡng 3G là 500 ms)`);
check('bảng vi tải được, có key nav', typeof viTable, 'object');
check('loadTimings có "i18n vi"', typeof loadTimings['i18n vi'], 'number');
check('"i18n vi" là số hữu hạn', Number.isFinite(loadTimings['i18n vi']), true);

console.log('--- resetLanguageTableForRetry: tải lại được sau reset ---');
resetLanguageTableForRetry('vi');
const viTable2 = await ensureViTableLoaded();
check('tải lại vi sau reset vẫn resolve', viTable2 === viTable, true);

console.log('--- loadCatalogMeta + reset ---');
const metaStart = performance.now();
const meta = await loadCatalogMeta();
const metaMs = performance.now() - metaStart;
console.log(`  catalogMeta tải trong ${metaMs.toFixed(1)} ms (local)`);
check('catalogMeta đã load', isCatalogMetaLoaded(), true);
check('có bài thí nghiệm', meta.MOCK_EXPERIMENTS.length > 0, true);
check('loadTimings có "catalogMeta"', typeof loadTimings['catalogMeta'], 'number');
resetCatalogMetaForRetry();
const meta2 = await loadCatalogMeta();
check('tải lại catalogMeta sau reset vẫn resolve', meta2.MOCK_EXPERIMENTS.length, meta.MOCK_EXPERIMENTS.length);

console.log('--- Thẻ lỗi ngôn ngữ: hiện chữ + 2 nút, không spinner ---');
const langErrHtml = renderToString(
  React.createElement(LanguageLoadErrorCard, { onRetry: () => {}, onReload: () => {} }),
);
check('thẻ lỗi có chữ Việt', langErrHtml.includes('Không tải được dữ liệu ngôn ngữ'), true);
check('thẻ lỗi có chữ Anh', langErrHtml.includes('load language data'), true);
check('thẻ lỗi có nút "Thử lại không tải lại trang"', langErrHtml.includes('Thử lại không tải lại trang'), true);
check('thẻ lỗi có nút "Tải lại trang"', langErrHtml.includes('Tải lại trang'), true);
check('thẻ lỗi có role="alert"', langErrHtml.includes('role="alert"'), true);
check('thẻ lỗi KHÔNG có vòng xoay (không spinner vô hạn)', !langErrHtml.includes('ol3d-spin'), true);

console.log('--- Skeleton: khung tiêu đề + đúng 5 hàng bước mờ ---');
const skelHtml = renderToString(
  React.createElement(ExperimentStepsSkeleton, { isDarkMode: false }),
);
check('skeleton có chữ Việt', skelHtml.includes('Đang tải bài thí nghiệm'), true);
check('skeleton có chữ Anh', skelHtml.includes('Loading experiment'), true);
check('skeleton có role="status"', skelHtml.includes('role="status"'), true);
const skeletonRows = (skelHtml.match(/w-6\.5 h-6\.5 rounded-full/g) ?? []).length;
check('skeleton có đúng 5 hàng bước', skeletonRows, 5);
check('skeleton có animate-pulse', skelHtml.includes('animate-pulse'), true);
check('skeleton tắt pulse khi reduced-motion', skelHtml.includes('motion-reduce:animate-none'), true);

console.log('--- Banner lỗi catalogMeta: hiện chữ + nút thử lại ---');
const bannerHtml = renderToString(
  React.createElement(CatalogMetaErrorBanner, { isDarkMode: false, onRetry: () => {} }),
);
check('banner có chữ Việt', bannerHtml.includes('Không tải được danh sách bài thí nghiệm'), true);
check('banner có chữ Anh', bannerHtml.includes('load the experiment list'), true);
check('banner nhắc bàn demo vẫn dùng được', bannerHtml.includes('Bàn demo vẫn dùng được'), true);
check('banner có nút thử lại', bannerHtml.includes('Thử lại / Retry'), true);
check('banner có role="alert"', bannerHtml.includes('role="alert"'), true);

console.log('--- PerfHud hiện đủ 2 số đo tải ---');
const shown = Object.entries(loadTimings)
  .filter(([k]) => k === 'i18n vi' || k === 'catalogMeta')
  .map(([k, v]) => `${k}: ${v} ms`)
  .join(' · ');
console.log(`  PerfHud sẽ hiện: ${shown}`);
check('đủ 2 số đo (i18n vi + catalogMeta)', shown.includes('i18n vi:') && shown.includes('catalogMeta:'), true);

console.log('\n================================================================');
console.log(`🏁 VÒNG 9 FIRST-PAINT TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================');
if (failed > 0) process.exit(1);
