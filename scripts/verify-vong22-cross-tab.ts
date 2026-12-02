/**
 * Vòng 22 — Kiểm định đồng bộ lựa chọn chú thích giữa 2 tab trình duyệt
 * (giới hạn còn lại của Vòng 21).
 *
 * (A) Logic thuần ở annotationPrefs (mock window + mock localStorage):
 *     - Tab khác đổi khóa ol3d_annotations_v1 → subscriber trong tab này
 *       nhận prefs mới (dùng event.newValue, không đọc lại LS cũ).
 *     - Khóa khác bị bỏ qua; newValue null (xóa key) → về mặc định;
 *       newValue JSON hỏng → về mặc định, không throw.
 *     - Ghi ở tab này KHÔNG tự bắn 'storage' event (cơ chế trình duyệt:
 *       storage event chỉ bắn ở tab khác) → không vòng lặp; nhưng event
 *       nội bộ vẫn phát và lần ghi sau gộp đúng với giá trị tab kia gửi.
 *     - Listener 'storage' lắp một lần duy nhất (2 subscribe → 1 lần lắp);
 *       hủy 1/2 → vẫn gắn; hủy hết → gỡ; đăng ký lại → lắp lại.
 *     - ensureCrossTabPrefsSync() lắp lũy tiến theo đếm tham chiếu, hủy
 *       trùng lần 2 là no-op.
 *     - Node (không window/localStorage): subscribe/ensure/update/load
 *       không throw, về mặc định.
 * (B) Nối dây tĩnh: module lắng nghe 'storage' đúng khóa + newValue;
 *     3 component không tự chạm storage event (chỉ qua subscribe).
 *
 * Chạy: npx tsx scripts/verify-vong22-cross-tab.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ANNOTATION_PREFS_KEY,
  DEFAULT_ANNOTATION_PREFS,
  loadAnnotationPrefs,
  updateAnnotationPrefs,
  subscribeAnnotationPrefs,
  ensureCrossTabPrefsSync,
  prefsFromStorageValue,
} from '../src/components/layout/annotationPrefs';
import type { AnnotationPrefs } from '../src/components/layout/annotationPrefs';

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
// Mock window + localStorage (giống trình duyệt đủ để test storage event)
// ============================================================================
type AnyListener = (e: Record<string, unknown>) => void;

function fakeWindow() {
  const listeners = new Map<string, Set<AnyListener>>();
  const added: Array<{ type: string; fn: AnyListener }> = [];
  const removed: Array<{ type: string; fn: AnyListener }> = [];
  const dispatched: Array<{ type: string }> = [];
  return {
    addEventListener: (type: string, fn: AnyListener) => {
      let s = listeners.get(type);
      if (!s) {
        s = new Set();
        listeners.set(type, s);
      }
      s.add(fn);
      added.push({ type, fn });
    },
    removeEventListener: (type: string, fn: AnyListener) => {
      listeners.get(type)?.delete(fn);
      removed.push({ type, fn });
    },
    dispatchEvent: (e: { type: string }) => {
      dispatched.push(e);
      // Gọi bản sao để handler có unsubscribe trong lúc dispatch cũng an toàn.
      [...(listeners.get(e.type) ?? [])].forEach((fn) => fn(e as Record<string, unknown>));
      return true;
    },
    listenerCount: (type: string) => listeners.get(type)?.size ?? 0,
    addedCount: (type: string) => added.filter((a) => a.type === type).length,
    removedCount: (type: string) => removed.filter((a) => a.type === type).length,
    storageDispatchCount: () => dispatched.filter((d) => d.type === 'storage').length,
  };
}

function fakeLocalStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => {
      m.set(k, v);
    },
    removeItem: (k: string) => {
      m.delete(k);
    },
  };
}

const g = globalThis as Record<string, unknown>;
const origWindow = g.window;
const origLocalStorage = g.localStorage;
const win = fakeWindow();
const ls = fakeLocalStorage();
g.window = win as unknown as Window;
g.localStorage = ls as unknown as Storage;

// ============================================================================
// (A0) prefsFromStorageValue — parse dùng chung cho load + storage event
// ============================================================================
check(
  'prefsFromStorageValue: JSON đầy đủ',
  prefsFromStorageValue(
    JSON.stringify({
      annotationsHidden: true,
      guideCollapsed: false,
      xapiOpen: true,
      cameraMinimized: true,
    }),
  ).xapiOpen,
  true,
);
check('prefsFromStorageValue: null → mặc định', prefsFromStorageValue(null).guideCollapsed, true);
check(
  'prefsFromStorageValue: JSON hỏng → mặc định',
  prefsFromStorageValue('{hong-json').xapiOpen,
  false,
);
check(
  'prefsFromStorageValue: thiếu trường → mặc định trường đó',
  prefsFromStorageValue(JSON.stringify({ xapiOpen: true })).guideCollapsed,
  DEFAULT_ANNOTATION_PREFS.guideCollapsed,
);

// ============================================================================
// (A1) Hai subscribe → chỉ MỘT listener 'storage'
// ============================================================================
const seen1: AnnotationPrefs[] = [];
const seen2: AnnotationPrefs[] = [];
const off1 = subscribeAnnotationPrefs((p) => {
  seen1.push(p);
});
const off2 = subscribeAnnotationPrefs((p) => {
  seen2.push(p);
});
check('2 subscribe → chỉ 1 lần lắp listener storage', win.addedCount('storage'), 1);
check('2 subscribe → listener storage đang gắn', win.listenerCount('storage'), 1);

// ============================================================================
// (A2) Tab khác đổi prefs → tab này nhận prefs mới
// ============================================================================
const otherTabPrefs: AnnotationPrefs = {
  annotationsHidden: true,
  guideCollapsed: false,
  xapiOpen: true,
  cameraMinimized: false,
};
// Tab kia đã ghi vào storage chung rồi event mới bắn (đúng thứ tự trình duyệt).
ls.setItem(ANNOTATION_PREFS_KEY, JSON.stringify(otherTabPrefs));
win.dispatchEvent({
  type: 'storage',
  key: ANNOTATION_PREFS_KEY,
  newValue: JSON.stringify(otherTabPrefs),
});
check('tab khác đổi: subscriber 1 nhận xapiOpen', seen1[seen1.length - 1]?.xapiOpen, true);
check(
  'tab khác đổi: subscriber 2 nhận annotationsHidden',
  seen2[seen2.length - 1]?.annotationsHidden,
  true,
);
check(
  'tab khác đổi: subscriber 2 nhận guideCollapsed',
  seen2[seen2.length - 1]?.guideCollapsed,
  false,
);
check('tab khác đổi: load() thấy giá trị mới', loadAnnotationPrefs().xapiOpen, true);

// --- A2b: handler dùng event.newValue, không đọc lại LS cũ ---
const freshPrefs: AnnotationPrefs = {
  annotationsHidden: false,
  guideCollapsed: true,
  xapiOpen: false,
  cameraMinimized: true,
};
// LS vẫn giữ giá trị cũ của tab kia; event mang giá trị mới hơn.
win.dispatchEvent({
  type: 'storage',
  key: ANNOTATION_PREFS_KEY,
  newValue: JSON.stringify(freshPrefs),
});
check(
  'handler dùng newValue (không đọc lại LS cũ)',
  seen1[seen1.length - 1]?.cameraMinimized,
  true,
);
check(
  'handler dùng newValue: xapiOpen mới là false',
  seen1[seen1.length - 1]?.xapiOpen,
  false,
);
// Đồng bộ lại LS như trình duyệt thật (giá trị mới đã nằm trong storage).
ls.setItem(ANNOTATION_PREFS_KEY, JSON.stringify(freshPrefs));

// ============================================================================
// (A3) Khóa khác bị bỏ qua
// ============================================================================
const seenBeforeOtherKey = seen1.length;
win.dispatchEvent({
  type: 'storage',
  key: 'ol3d_cai-khac-khong-lien-quan',
  newValue: JSON.stringify({ xapiOpen: true }),
});
check('storage event khóa khác bị bỏ qua', seen1.length, seenBeforeOtherKey);

// ============================================================================
// (A4) newValue null (tab kia xóa key) → về mặc định
// ============================================================================
win.dispatchEvent({ type: 'storage', key: ANNOTATION_PREFS_KEY, newValue: null });
check('xóa key → về mặc định guideCollapsed', seen1[seen1.length - 1]?.guideCollapsed, true);
check('xóa key → về mặc định xapiOpen', seen1[seen1.length - 1]?.xapiOpen, false);
check(
  'xóa key → về mặc định annotationsHidden',
  seen1[seen1.length - 1]?.annotationsHidden,
  false,
);

// ============================================================================
// (A5) newValue JSON hỏng → về mặc định, không throw
// ============================================================================
checkTrue('JSON hỏng từ tab khác không throw', (() => {
  try {
    win.dispatchEvent({ type: 'storage', key: ANNOTATION_PREFS_KEY, newValue: '{hong-json' });
    return true;
  } catch {
    return false;
  }
})());
check('JSON hỏng → về mặc định guideCollapsed', seen1[seen1.length - 1]?.guideCollapsed, true);
check('JSON hỏng → về mặc định cameraMinimized', seen1[seen1.length - 1]?.cameraMinimized, false);

// ============================================================================
// (A6) Ghi ở tab này KHÔNG tự bắn 'storage' (không vòng lặp) + gộp đúng
// ============================================================================
// Đặt lại LS về giá trị tab kia đã gửi (freshPrefs) để test gộp sau cross-tab.
ls.setItem(ANNOTATION_PREFS_KEY, JSON.stringify(freshPrefs));
const storageDispatchesBefore = win.storageDispatchCount();
const merged = updateAnnotationPrefs({ xapiOpen: true });
check(
  'ghi ở tab này không tự bắn storage event',
  win.storageDispatchCount(),
  storageDispatchesBefore,
);
check('ghi ở tab này vẫn phát event nội bộ', seen1[seen1.length - 1]?.xapiOpen, true);
check('ghi gộp sau cross-tab: cameraMinimized của tab kia còn', merged.cameraMinimized, true);
check('ghi gộp sau cross-tab: xapiOpen mới có', merged.xapiOpen, true);
check('ghi gộp sau cross-tab: guideCollapsed còn', merged.guideCollapsed, true);

// ============================================================================
// (A7) Đếm tham chiếu: hủy 1/2 → vẫn gắn; hủy hết → gỡ; đăng ký lại → lắp lại
// ============================================================================
off1();
check('hủy 1/2 subscribe: storage listener vẫn gắn', win.listenerCount('storage'), 1);
check('hủy 1/2 subscribe: chưa gỡ storage listener', win.removedCount('storage'), 0);
off2();
check('hủy 2/2 subscribe: storage listener đã gỡ', win.listenerCount('storage'), 0);
check('hủy 2/2 subscribe: gỡ đúng 1 lần', win.removedCount('storage'), 1);
const off3 = subscribeAnnotationPrefs(() => {});
check('đăng ký lại sau khi gỡ → lắp lại listener', win.addedCount('storage'), 2);
check('đăng ký lại → listener đang gắn', win.listenerCount('storage'), 1);
off3();
check('hủy sau đăng ký lại → gỡ', win.removedCount('storage'), 2);

// ============================================================================
// (A8) ensureCrossTabPrefsSync() — lắp lũy tiến, hủy trùng là no-op
// ============================================================================
const rel1 = ensureCrossTabPrefsSync();
const rel2 = ensureCrossTabPrefsSync();
check('ensure 2 lần → chỉ lắp thêm 1 listener', win.addedCount('storage'), 3);
check('ensure 2 lần → listener đang gắn', win.listenerCount('storage'), 1);
rel1();
check('hủy 1/2 ensure → listener vẫn gắn', win.listenerCount('storage'), 1);
rel1(); // Gọi lại lần nữa phải là no-op (không trừ 2 lần).
check('hủy trùng ensure → không trừ 2 lần', win.listenerCount('storage'), 1);
rel2();
check('hủy hết ensure → listener gỡ', win.listenerCount('storage'), 0);
check('hủy hết ensure → tổng số lần gỡ = 3', win.removedCount('storage'), 3);

// ============================================================================
// (A9) Node (không window/localStorage) — không throw, về mặc định
// ============================================================================
delete g.window;
delete g.localStorage;
checkTrue('Node: subscribe trả về hàm hủy, không throw', (() => {
  try {
    const off = subscribeAnnotationPrefs(() => {});
    off();
    return typeof off === 'function';
  } catch {
    return false;
  }
})());
checkTrue('Node: ensure không throw', (() => {
  try {
    const rel = ensureCrossTabPrefsSync();
    rel();
    return true;
  } catch {
    return false;
  }
})());
check('Node: load không tham số → mặc định', loadAnnotationPrefs().guideCollapsed, true);
checkTrue('Node: update không tham số không throw', (() => {
  try {
    return updateAnnotationPrefs({ xapiOpen: true }).xapiOpen === true;
  } catch {
    return false;
  }
})());

// Khôi phục global (script chạy độc lập nên chỉ là dọn dẹp).
if (origWindow === undefined) delete g.window;
else g.window = origWindow;
if (origLocalStorage === undefined) delete g.localStorage;
else g.localStorage = origLocalStorage;

// ============================================================================
// (B) Nối dây tĩnh — module + component
// ============================================================================
const prefsModule = src('src/components/layout/annotationPrefs.ts');
const overlay = src('src/components/layout/OverlayStack.tsx');
const vp = src('src/three-runtime/LabViewport3D.tsx');
const xapi = src('src/packaging/XapiPanel.tsx');
const camera = src('src/components/hand-tracking/HandCameraPanel.tsx');

checkTrue(
  'annotationPrefs.ts lắng nghe storage event',
  prefsModule.includes("addEventListener('storage'"),
);
checkTrue(
  'annotationPrefs.ts chỉ phản ứng đúng khóa prefs',
  prefsModule.includes('e.key !== ANNOTATION_PREFS_KEY'),
);
checkTrue(
  'annotationPrefs.ts dùng event.newValue',
  prefsModule.includes('prefsFromStorageValue(e.newValue)'),
);
checkTrue(
  'annotationPrefs.ts export ensureCrossTabPrefsSync',
  prefsModule.includes('export function ensureCrossTabPrefsSync'),
);
checkTrue(
  'annotationPrefs.ts export prefsFromStorageValue',
  prefsModule.includes('export function prefsFromStorageValue'),
);
checkTrue(
  'annotationPrefs.ts lắp listener một lần (guard null)',
  prefsModule.includes('if (crossTabStorageHandler !== null) return;'),
);
checkTrue(
  'annotationPrefs.ts gỡ listener khi hết holder (refCount 0)',
  prefsModule.includes('if (crossTabRefCount === 0) uninstallCrossTabSync();'),
);
checkTrue(
  'subscribe giữ cross-tab (gọi ensure, hủy kèm release)',
  prefsModule.includes('const releaseCrossTab = ensureCrossTabPrefsSync();') &&
    prefsModule.includes('releaseCrossTab();'),
);
checkTrue(
  'OverlayStack re-export ensureCrossTabPrefsSync + prefsFromStorageValue',
  overlay.includes('ensureCrossTabPrefsSync') && overlay.includes('prefsFromStorageValue'),
);
checkTrue(
  'Viewport không tự chạm storage event (chỉ qua subscribe)',
  !vp.includes("addEventListener('storage'"),
);
checkTrue(
  'xAPI không tự chạm storage event (chỉ qua subscribe)',
  !xapi.includes("addEventListener('storage'"),
);
checkTrue(
  'Camera không tự chạm storage event (chỉ qua subscribe)',
  !camera.includes("addEventListener('storage'"),
);

// ============================================================================
console.log(`\n==== KẾT QUẢ: ${passed} PASSED, ${failed} FAILED ====`);
if (failed > 0) process.exit(1);
