/**
 * Vòng 21 — Kiểm định sửa lỗi ghi đè lựa chọn chú thích (để lại từ Vòng 19).
 *
 * (A) Logic thuần ở annotationPrefs (mock storage):
 *     - round-trip + mặc định + JSON hỏng + storage null/hỏng (giữ từ V19).
 *     - GHI GỘP: patch A rồi patch B (mô phỏng bật/tắt gần như đồng thời ở
 *       hai component) → cả hai lựa chọn đều còn.
 *     - Kịch bản lỗi V19 (snapshot cũ): component A giữ snapshot cũ, B ghi
 *       xapiOpen, A ghi annotationsHidden qua helper → xapiOpen của B còn.
 *     - Độ nhạy của test: cùng kịch bản nhưng ghi toàn bộ object từ
 *       snapshot cũ (mẫu V19) → xapiOpen BỊ MẤT (chứng minh lỗi có thật và
 *       test này bắt được nếu quay lại mẫu cũ).
 *     - Node (không window/localStorage): load/update/subscribe/notify
 *       không throw, về mặc định an toàn.
 * (B) Nối dây tĩnh: module nguồn sự thật duy nhất, cả 3 component dùng
 *     updateAnnotationPrefs + subscribeAnnotationPrefs, không còn chỗ nào
 *     ghi toàn bộ object hay tự chạm localStorage cho khóa này.
 *
 * Chạy: npx tsx scripts/verify-vong21-annotation-prefs.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ANNOTATION_PREFS_KEY,
  ANNOTATION_PREFS_CHANGED_EVENT,
  DEFAULT_ANNOTATION_PREFS,
  defaultPrefsStorage,
  loadAnnotationPrefs,
  saveAnnotationPrefs,
  updateAnnotationPrefs,
  notifyAnnotationPrefsChanged,
  subscribeAnnotationPrefs,
} from '../src/components/layout/annotationPrefs';
import type { AnnotationPrefs, PrefsStorage } from '../src/components/layout/annotationPrefs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown, detail = '') {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(
    `${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}${detail ? ` — ${detail}` : ''}`,
  );
}
function checkTrue(name: string, cond: boolean, detail = '') {
  if (cond) passed++;
  else failed++;
  console.log(`${cond ? '  ✅ PASS' : '  ❌ FAIL'}: ${name}${detail ? ` — ${detail}` : ''}`);
}
function src(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf-8');
}

// ============================================================================
// (A) Logic thuần — mock storage
// ============================================================================
function fakeStorage(initial?: string | null): PrefsStorage & { _read: () => string | null } {
  let v: string | null = initial ?? null;
  return {
    getItem: () => v,
    setItem: (_k: string, nv: string) => {
      v = nv;
    },
    _read: () => v,
  };
}

// --- A1: mặc định + round-trip (giữ từ V19) ---
const store = fakeStorage();
check('prefs mặc định: guide thu gọn', loadAnnotationPrefs(store).guideCollapsed, true);
check('prefs mặc định: chú thích không ẩn', loadAnnotationPrefs(store).annotationsHidden, false);
check('prefs mặc định: xAPI chip', loadAnnotationPrefs(store).xapiOpen, false);
check('prefs mặc định: camera chỉ còn khung sát đáy (11/12/2026)', loadAnnotationPrefs(store).cameraMinimized, true);
check('prefs key đúng', ANNOTATION_PREFS_KEY, 'ol3d_annotations_v2');
check('prefs event đúng tên', ANNOTATION_PREFS_CHANGED_EVENT, 'ol3d:annotations-changed');
saveAnnotationPrefs(
  { annotationsHidden: true, guideCollapsed: false, xapiOpen: true, cameraMinimized: true },
  store,
);
const reloaded = loadAnnotationPrefs(store);
check('prefs round-trip: annotationsHidden', reloaded.annotationsHidden, true);
check('prefs round-trip: guideCollapsed', reloaded.guideCollapsed, false);
check('prefs round-trip: xapiOpen', reloaded.xapiOpen, true);
check('prefs round-trip: cameraMinimized', reloaded.cameraMinimized, true);
check(
  'prefs JSON hỏng → mặc định',
  loadAnnotationPrefs(fakeStorage('{khong-phai-json')).guideCollapsed,
  DEFAULT_ANNOTATION_PREFS.guideCollapsed,
);
check('prefs storage null → mặc định', loadAnnotationPrefs(null).guideCollapsed, true);
checkTrue('prefs storage hỏng khi ghi không throw', (() => {
  try {
    saveAnnotationPrefs(DEFAULT_ANNOTATION_PREFS, {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    });
    return true;
  } catch {
    return false;
  }
})());

// --- A2: ghi gộp giữ lựa chọn của lần ghi trước ---
const store2 = fakeStorage();
updateAnnotationPrefs({ xapiOpen: true }, store2);
updateAnnotationPrefs({ cameraMinimized: true }, store2);
const after2 = loadAnnotationPrefs(store2);
check('ghi gộp: xapiOpen còn sau lần ghi thứ 2', after2.xapiOpen, true);
check('ghi gộp: cameraMinimized có sau lần ghi thứ 2', after2.cameraMinimized, true);
check('ghi gộp: guideCollapsed mặc định còn', after2.guideCollapsed, true);
updateAnnotationPrefs({ annotationsHidden: true }, store2);
const after3 = loadAnnotationPrefs(store2);
check('ghi gộp lần 3: xapiOpen vẫn còn', after3.xapiOpen, true);
check('ghi gộp lần 3: cameraMinimized vẫn còn', after3.cameraMinimized, true);
check('ghi gộp lần 3: annotationsHidden mới có', after3.annotationsHidden, true);
check('ghi gộp lần 3: guideCollapsed mặc định vẫn còn', after3.guideCollapsed, true);

// --- A3: kịch bản lỗi V19 — snapshot cũ + ghi gộp (phải GIỮ lựa chọn của B) ---
const store3 = fakeStorage();
// A (viewport) nạp snapshot lúc mount — toàn mặc định.
const staleSnapshot = loadAnnotationPrefs(store3);
// B (xAPI) mở chip → ghi xapiOpen.
updateAnnotationPrefs({ xapiOpen: true }, store3);
// A bấm phím H: toggle dựa trên snapshot cũ của nó, nhưng ghi qua helper.
const aResult = updateAnnotationPrefs(
  { annotationsHidden: !staleSnapshot.annotationsHidden },
  store3,
);
check('snapshot cũ + ghi gộp: annotationsHidden của A có', aResult.annotationsHidden, true);
check('snapshot cũ + ghi gộp: xapiOpen của B CÒN', aResult.xapiOpen, true);
check(
  'snapshot cũ + ghi gộp: storage sau cùng giữ xapiOpen',
  loadAnnotationPrefs(store3).xapiOpen,
  true,
);

// --- A4: độ nhạy của test — cùng kịch bản, ghi toàn bộ từ snapshot cũ (mẫu V19) ---
const store4 = fakeStorage();
const stale4 = loadAnnotationPrefs(store4);
updateAnnotationPrefs({ xapiOpen: true }, store4);
// Mẫu cũ: ghi toàn bộ object từ snapshot cũ của A.
saveAnnotationPrefs({ ...stale4, annotationsHidden: true }, store4);
check(
  'mẫu cũ ghi toàn bộ: xapiOpen của B BỊ MẤT (chứng minh lỗi V19 có thật)',
  loadAnnotationPrefs(store4).xapiOpen,
  false,
);
check(
  'mẫu cũ ghi toàn bộ: annotationsHidden của A vẫn có',
  loadAnnotationPrefs(store4).annotationsHidden,
  true,
);

// --- A5: ghi gộp trên storage trống / đã có dữ liệu cũ ---
const store5 = fakeStorage();
const patched5 = updateAnnotationPrefs({ cameraMinimized: true }, store5);
check('ghi gộp trên storage trống: patch có', patched5.cameraMinimized, true);
check('ghi gộp trên storage trống: mặc định còn', patched5.guideCollapsed, true);
const store6 = fakeStorage(
  JSON.stringify({
    annotationsHidden: true,
    guideCollapsed: false,
    xapiOpen: true,
    cameraMinimized: false,
  }),
);
const patched6 = updateAnnotationPrefs({ cameraMinimized: true }, store6);
check('ghi gộp giữ dữ liệu cũ: annotationsHidden', patched6.annotationsHidden, true);
check('ghi gộp giữ dữ liệu cũ: guideCollapsed', patched6.guideCollapsed, false);
check('ghi gộp giữ dữ liệu cũ: xapiOpen', patched6.xapiOpen, true);
check('ghi gộp giữ dữ liệu cũ: cameraMinimized mới', patched6.cameraMinimized, true);

// --- A6: ghi gộp khi storage hỏng → không throw, trả về prefs đã gộp ---
checkTrue('ghi gộp storage hỏng không throw', (() => {
  try {
    const r = updateAnnotationPrefs(
      { xapiOpen: true },
      {
        getItem: () => null,
        setItem: () => {
          throw new Error('quota');
        },
      },
    );
    return r.xapiOpen === true && r.guideCollapsed === true;
  } catch {
    return false;
  }
})());

// --- A7: Node (không window/localStorage) — không throw, về mặc định ---
check('Node: load không tham số → mặc định', loadAnnotationPrefs().guideCollapsed, true);
check('Node: defaultPrefsStorage() → null', defaultPrefsStorage(), null);
checkTrue('Node: update không tham số không throw', (() => {
  try {
    const r = updateAnnotationPrefs({ xapiOpen: true });
    return r.xapiOpen === true;
  } catch {
    return false;
  }
})());
checkTrue('Node: notify không throw khi không có window', (() => {
  try {
    notifyAnnotationPrefsChanged(DEFAULT_ANNOTATION_PREFS);
    return true;
  } catch {
    return false;
  }
})());
checkTrue('Node: subscribe trả về hàm hủy, không throw', (() => {
  try {
    const off = subscribeAnnotationPrefs(() => {});
    off();
    return typeof off === 'function';
  } catch {
    return false;
  }
})());

// ============================================================================
// (B) Nối dây tĩnh — nguồn sự thật duy nhất
// ============================================================================
const prefsModule = src('src/components/layout/annotationPrefs.ts');
const overlay = src('src/components/layout/OverlayStack.tsx');
const vp = src('src/three-runtime/LabViewport3D.tsx');
const xapi = src('src/packaging/XapiPanel.tsx');
const camera = src('src/components/hand-tracking/HandCameraPanel.tsx');

checkTrue(
  'annotationPrefs.ts export updateAnnotationPrefs',
  prefsModule.includes('export function updateAnnotationPrefs'),
);
checkTrue(
  'annotationPrefs.ts export subscribeAnnotationPrefs',
  prefsModule.includes('export function subscribeAnnotationPrefs'),
);
checkTrue(
  'annotationPrefs.ts export defaultPrefsStorage',
  prefsModule.includes('export function defaultPrefsStorage'),
);
checkTrue(
  'annotationPrefs.ts đọc-ghi gộp từ storage (load trước khi save)',
  prefsModule.includes('{ ...loadAnnotationPrefs(storage), ...patch }'),
);
checkTrue(
  'annotationPrefs.ts dùng localStorage thật làm mặc định',
  prefsModule.includes('globalThis') && prefsModule.includes('localStorage'),
);
checkTrue(
  'OverlayStack re-export từ annotationPrefs',
  overlay.includes("from './annotationPrefs'") &&
    overlay.includes('updateAnnotationPrefs') &&
    overlay.includes('subscribeAnnotationPrefs'),
);
checkTrue(
  'Viewport import từ annotationPrefs (không import save nữa)',
  vp.includes("from '../components/layout/annotationPrefs'") &&
    vp.includes('updateAnnotationPrefs') &&
    vp.includes('subscribeAnnotationPrefs') &&
    !vp.includes('saveAnnotationPrefs'),
);
checkTrue(
  'Viewport không còn ghi toàn bộ object từ state',
  !vp.includes('saveAnnotationPrefs(annotationPrefs)') &&
    !vp.includes('setAnnotationPrefs((p)'),
);
checkTrue(
  'Viewport: H + nút ẩn + toggle guide + kẹt đều qua updateAnnotationPrefs',
  (vp.match(/updateAnnotationPrefs\(/g) ?? []).length >= 4,
);
checkTrue(
  'Viewport đăng ký đồng bộ prefs qua event',
  vp.includes('subscribeAnnotationPrefs((next) => setAnnotationPrefs(next))'),
);
checkTrue(
  'xAPI dùng update + subscribe, không còn save toàn bộ',
  xapi.includes("from '../components/layout/annotationPrefs'") &&
    xapi.includes('updateAnnotationPrefs({ xapiOpen:') &&
    xapi.includes('subscribeAnnotationPrefs((p) => setIsOpen(p.xapiOpen))') &&
    !xapi.includes('saveAnnotationPrefs('),
);
checkTrue(
  'Camera dùng update + subscribe, không còn save toàn bộ',
  camera.includes("from '../layout/annotationPrefs'") &&
    camera.includes('updateAnnotationPrefs({ cameraMinimized:') &&
    camera.includes('subscribeAnnotationPrefs((p) => setMinimized(p.cameraMinimized))') &&
    !camera.includes('saveAnnotationPrefs('),
);

// ============================================================================
console.log(`\n==== KẾT QUẢ: ${passed} PASSED, ${failed} FAILED ====`);
if (failed > 0) process.exit(1);
