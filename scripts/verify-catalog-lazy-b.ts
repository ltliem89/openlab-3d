/**
 * Vòng (b) — Tách catalog sang lazy: kiểm chứng tĩnh + đo chunk thật.
 * Chạy sau `npx vite build` (đọc dist thật). Không sửa tiêu chí vòng khác.
 */
import fs from 'node:fs';
import path from 'node:path';

let pass = 0;
let fail = 0;
function check(ok: boolean, label: string, detail = '') {
  if (ok) { pass++; console.log(`  ✅ PASS: ${label}`); }
  else { fail++; console.log(`  ❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`); }
}
const read = (p: string) => fs.readFileSync(p, 'utf-8');

console.log('--- §1: tách file ---');
const assets = read('src/data/catalogAssets.ts');
const mock = read('src/data/mockCatalog.ts');
check(assets.includes('export const MOCK_EQUIPMENT_ASSETS'), 'catalogAssets xuất MOCK_EQUIPMENT_ASSETS');
check(assets.includes('export const MOCK_LAB_ENVIRONMENTS'), 'catalogAssets xuất MOCK_LAB_ENVIRONMENTS');
check(!mock.includes('export const MOCK_EQUIPMENT_ASSETS') && !mock.includes('export const MOCK_LAB_ENVIRONMENTS'), 'mockCatalog không còn 2 export catalog (chỉ nhắc tên trong comment đầu file)');
check(mock.includes('export const INITIAL_DEMO_SCENE'), 'mockCatalog giữ INITIAL_DEMO_SCENE');
check(!/export\s*\{[^}]*\}\s*from\s*['"]\.\/catalogAssets['"]/.test(mock), 'mockCatalog không re-export catalogAssets');
const assetIds = new Set([...assets.matchAll(/assetId:\s*'([^']+)'/g)].map((m) => m[1]));
check(assetIds.size === 56, 'catalogAssets đủ 56 assetId riêng (53 vòng (b) + TRK-0001/PHO-0001/PHO-0002 của V75)', `${assetIds.size}`);
const envIds = new Set([...assets.matchAll(/environmentId:\s*'([^']+)'/g)].map((m) => m[1]));
check(envIds.size === 6, 'catalogAssets đủ 6 environmentId riêng', `${envIds.size}`);
const instIds = [...mock.matchAll(/instanceId:\s*'([^']+)'/g)];
check(instIds.length === 6, 'cảnh demo đủ 6 instance', `${instIds.length}`);

console.log('--- §2: loader + re-point ---');
const repo = read('src/repositories/CatalogRepository.ts');
check(repo.includes('export function loadCatalogAssets'), 'CatalogRepository có loadCatalogAssets');
check(repo.includes("import('../data/catalogAssets')"), 'loader dùng dynamic import catalogAssets');
check(repo.includes('export function resetCatalogAssetsForRetry'), 'có resetCatalogAssetsForRetry');
check(repo.includes('export function isCatalogAssetsLoaded'), 'có isCatalogAssetsLoaded');
check(repo.includes("recordLoadTiming('catalogAssets'"), 'loader đo thời gian tải catalogAssets');
check(!repo.includes("from '../data/mockCatalog';\n") || !repo.includes('MOCK_EQUIPMENT_ASSETS,\n  MOCK_LAB_ENVIRONMENTS'), 'repository không import tĩnh 2 export catalog');
const engine = read('src/experiments/ExperimentWorkflowEngine.ts');
check(engine.includes("from '../data/catalogAssets'"), 'engine re-point sang catalogAssets');
check(!engine.includes("from './index'") && !engine.includes("from '../experiments'"), 'engine không qua barrel experiments');

console.log('--- §3: App gating + net-zero khóa dòng ---');
const app = read('src/App.tsx');
const appLines = app.split('\n');
check(app.includes('catalogAssetsReady'), 'App có cờ catalogAssetsReady');
check(app.includes('loadCatalogAssets()'), 'App nạp catalogAssets sau mount');
check(app.includes('handleRetryCatalogAssets'), 'App có handler thử lại catalogAssets');
check(app.includes('[moduleRegistryRevision, catalogAssetsReady]'), 'allAssets deps có catalogAssetsReady');
check(app.includes('environmentRepository.list(), [catalogAssetsReady]'), 'environments deps có catalogAssetsReady');
check(app.includes('Đang tải danh mục dụng cụ'), 'App có skeleton lần sơn đầu cho catalog');
check(app.includes('Không tải được danh mục dụng cụ'), 'App có banner lỗi catalog + thử lại');
const at = (n: number) => appLines[n - 1] ?? '';
// Re-baseline 11/12/2026 làn E ca đêm: khóa dòng App theo thực tế sau làn A/B/C/D (khớp V61).
check(at(1913).includes("attachmentSlot === 'shelf'"), 'khóa 1913 reconcile kệ (re-baseline 11/12/2026; sửa 5 P0 13/12/2026 dời địa chỉ chuẩn)');
check(at(2936).includes("case 'commit-slot':"), 'khóa 2936 commit-slot (re-baseline 11/12/2026; sửa 5 P0 13/12/2026 dời địa chỉ chuẩn)');
check(at(4719).includes('handleQuickToggleBurnerFlame'), 'khóa 4719 handleQuickToggleBurnerFlame (re-baseline 11/12/2026; sửa 5 P0 13/12/2026 dời địa chỉ chuẩn)');
check(at(5066).includes('handleQuickLabAction'), 'khóa 5066 handleQuickLabAction (re-baseline 11/12/2026; sửa 5 P0 13/12/2026 dời địa chỉ chuẩn)');

console.log('--- §4: harness re-point ---');
for (const f of ['verify-vong34-wf04-honest', 'verify-vong35-wf05-step1', 'verify-vong60-dat-len-can', 'verify-vong68-wf01-b1']) {
  check(read(`scripts/${f}.ts`).includes("from '../src/data/catalogAssets'"), `${f} import catalogAssets`);
}
const v73 = read('scripts/verify-vong73-ke-19.ts');
check(v73.includes("import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';") && v73.includes("import { INITIAL_DEMO_SCENE } from '../src/data/mockCatalog';"), 'V73 tách 2 dòng import');
for (const f of ['verify-vong29-hand-drop-landing', 'verify-vong31-hand-gauze-drop', 'verify-vong34-wf04-honest', 'verify-vong35-wf05-step1']) {
  check(read(`scripts/${f}.ts`).includes("readFileSync('src/data/catalogAssets.ts'"), `${f} đọc text catalogAssets.ts`);
}
const v60 = read('scripts/verify-vong60-dat-len-can.ts');
check(v60.includes('mainSize <= 1030000'), 'V60 check ngưỡng cảnh báo đã cập nhật (dưới ngưỡng = đạt)');
check(v60.includes('mainSize < 1048576'), 'V60 giữ assert trần cứng 1.048.576 B');

console.log('--- §5: đo chunk thật (M0-1, entry index-*) ---');
const distDir = 'dist/assets';
const jsFiles = fs.readdirSync(distDir).filter((f) => f.endsWith('.js'));
const entry = jsFiles.find((f) => f.startsWith('index-'));
check(!!entry, 'dist có chunk entry index-*');
if (entry) {
  const mainSize = fs.statSync(path.join(distDir, entry)).size;
  const totalJs = jsFiles.reduce((s, f) => s + fs.statSync(path.join(distDir, f)).size, 0);
  console.log(`  ℹ️ entry=${entry} ${mainSize} B; tổng JS=${totalJs} B; ${jsFiles.length} file`);
  check(mainSize <= 1048576, 'G1: chunk chính ≤ 1.048.576 B (trần cứng)');
  check(1037491 - mainSize >= 3450, 'G2: thu hồi ròng ≥ 3.450 B so nền cây A V79 (1.037.491 B)', `${1037491 - mainSize}`);
  const cat = jsFiles.find((f) => f.startsWith('catalogAssets-'));
  check(!!cat, 'có chunk lazy catalogAssets-*');
  const count = (f: string) => (fs.readFileSync(path.join(distDir, f), 'utf-8').match(/OL3D-EQP-/g) ?? []).length;
  const mainCount = count(entry);
  console.log(`  ℹ️ OL3D-EQP- entry=${mainCount}${cat ? ` catalogAssets=${count(cat)}` : ''}`);
  check(mainCount <= 300, 'G3: OL3D-EQP- ở chunk chính chỉ còn tham chiếu chuỗi (≤300, nền 440)', `${mainCount}`);
  if (cat) check(count(cat) >= 53, 'G3: dataset nằm trong chunk catalogAssets', `${count(cat)}`);
  const dossier = jsFiles.find((f) => f.startsWith('multiSourceEquipmentDossier-'));
  console.log(`  ℹ️ dossier=${dossier ?? 'không tách riêng'}${dossier ? ` ${fs.statSync(path.join(distDir, dossier)).size} B` : ''}`);
}

console.log(`\nCatalog-lazy (b) verify: ${pass} PASS / ${fail} FAIL`);
process.exit(fail > 0 ? 1 : 0);
