/**
 * Vòng 21 — Nguồn sự thật duy nhất cho lựa chọn chú thích của người dùng.
 *
 * Lỗi gốc để lại từ Vòng 19 (hai lỗi chồng nhau):
 *
 * 1) Ghi đè do snapshot cũ: `LabViewport3D` nạp prefs 1 lần lúc mount vào
 *    state React rồi mỗi lần đổi lại ghi TOÀN BỘ object đó xuống storage
 *    (`saveAnnotationPrefs(annotationPrefs)` trong useEffect). Trong lúc đó
 *    `XapiPanel` / `HandCameraPanel` ghi `xapiOpen` / `cameraMinimized` vào
 *    storage — lần ghi toàn bộ tiếp theo của viewport (ví dụ bấm phím H)
 *    sẽ ghi đè bằng snapshot cũ của nó, làm mất lựa chọn của panel kia.
 *    Tương tự, panel giữ state nạp lúc mount nên không thấy lựa chọn mới
 *    do component khác ghi.
 * 2) Không bao giờ chạm localStorage thật: `load/saveAnnotationPrefs`
 *    nhận `storage?` không có mặc định, mà mọi nơi gọi đều không truyền
 *    storage → `storage?.getItem/setItem` là no-op. Tính năng "nhớ lựa
 *    chọn" của Vòng 19 thực ra không hoạt động ở trình duyệt thật
 *    (script kiểm định chỉ dùng mock store nên không bắt được).
 *
 * Cách sửa (module này là nơi DUY NHẤT được phép chạm khóa storage này):
 * - Mọi lần ghi đều qua `updateAnnotationPrefs(patch)`: đọc state mới nhất
 *   từ storage NGAY TRƯỚC khi ghi, chỉ đổi các trường trong patch, ghi lại
 *   trong cùng một lần chạy JS (không thể xen kẽ) → hai lần ghi liên tiếp
 *   không bao giờ làm mất lựa chọn của nhau.
 * - Storage mặc định là `localStorage` thật của trình duyệt (khi có);
 *   môi trường không có localStorage (Node/SSR) → null → về mặc định.
 * - Sau mỗi lần ghi, phát event `ol3d:annotations-changed` (window
 *   CustomEvent) để mọi component đang mở đồng bộ state của mình qua
 *   `subscribeAnnotationPrefs`, thay vì mỗi bên giữ bản sao riêng.
 *
 * Vòng 22 — Đồng bộ liên-tab: `storage` event của trình duyệt chỉ bắn ở
 * các tab KHÁC tab đã ghi, nên lắng nghe nó trong module này là đủ để tab
 * này cập nhật khi tab khác đổi prefs (không vòng lặp, không cần
 * BroadcastChannel). Listener 'storage' lắp một lần duy nhất theo đếm tham
 * chiếu: lắp khi có subscriber/ensure đầu tiên, gỡ khi không còn ai giữ.
 * Handler chỉ phản ứng đúng khóa của mình và dùng `event.newValue` (giá trị
 * mới nhất lúc tab kia ghi); khóa bị xóa / dữ liệu hỏng → về mặc định.
 *
 * Không PII — chỉ trạng thái UI (Vòng 15). Không throw khi storage hỏng.
 */

// v2 (11/12/2026, lệnh user): camera mặc định chỉ còn khung hình sát đáy
// màn hình — đổi khóa để lựa chọn cũ (panel lớn) không che không gian mô phỏng.
export const ANNOTATION_PREFS_KEY = 'ol3d_annotations_v2';

export interface AnnotationPrefs {
  /** Ẩn tất cả chú thích (thẻ hướng dẫn, nhãn, tia) — phím H. */
  annotationsHidden: boolean;
  /** Thẻ hướng dẫn ở dạng pill 1 dòng (mặc định: pill). */
  guideCollapsed: boolean;
  /** Panel xAPI đang mở (mặc định: chip thu gọn). */
  xapiOpen: boolean;
  /** Panel camera tay đang thu nhỏ thành mini preview. */
  cameraMinimized: boolean;
}

export const DEFAULT_ANNOTATION_PREFS: AnnotationPrefs = {
  annotationsHidden: false,
  guideCollapsed: true,
  xapiOpen: false,
  cameraMinimized: true,
};

export type PrefsStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Storage mặc định: localStorage thật khi có, null khi không có (Node/SSR). */
export function defaultPrefsStorage(): PrefsStorage | null {
  try {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    return ls ?? null;
  } catch {
    return null;
  }
}

/** Parse một chuỗi JSON storage thành prefs; chuỗi rỗng/hỏng → mặc định (không throw). */
export function prefsFromStorageValue(raw: string | null): AnnotationPrefs {
  if (!raw) return { ...DEFAULT_ANNOTATION_PREFS };
  try {
    const parsed = JSON.parse(raw) as Partial<AnnotationPrefs>;
    return {
      annotationsHidden: Boolean(parsed.annotationsHidden),
      guideCollapsed:
        typeof parsed.guideCollapsed === 'boolean'
          ? parsed.guideCollapsed
          : DEFAULT_ANNOTATION_PREFS.guideCollapsed,
      xapiOpen: Boolean(parsed.xapiOpen),
      cameraMinimized: Boolean(parsed.cameraMinimized),
    };
  } catch {
    return { ...DEFAULT_ANNOTATION_PREFS };
  }
}

/** Đọc prefs; storage hỏng/thiếu key → mặc định (không throw). */
export function loadAnnotationPrefs(
  storage: PrefsStorage | null = defaultPrefsStorage(),
): AnnotationPrefs {
  try {
    return prefsFromStorageValue(storage?.getItem(ANNOTATION_PREFS_KEY) ?? null);
  } catch {
    return { ...DEFAULT_ANNOTATION_PREFS };
  }
}

/**
 * Ghi TOÀN BỘ object prefs (nguyên thủy, giữ lại để tương thích + kiểm
 * định). Các component KHÔNG được gọi trực tiếp — dùng
 * `updateAnnotationPrefs` để không ghi đè lựa chọn của component khác.
 */
export function saveAnnotationPrefs(
  prefs: AnnotationPrefs,
  storage: PrefsStorage | null = defaultPrefsStorage(),
): void {
  try {
    storage?.setItem(ANNOTATION_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Bỏ qua: lựa chọn chỉ mất ở lần tải này, không chặn UI.
  }
}

/** Tên event phát sau mỗi lần prefs đổi (window CustomEvent, detail = prefs mới). */
export const ANNOTATION_PREFS_CHANGED_EVENT = 'ol3d:annotations-changed';

/** Phát event đồng bộ prefs cho các component đang mở (không throw, không có window thì thôi). */
export function notifyAnnotationPrefsChanged(prefs: AnnotationPrefs): void {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function'
    ) {
      window.dispatchEvent(
        new CustomEvent<AnnotationPrefs>(ANNOTATION_PREFS_CHANGED_EVENT, {
          detail: prefs,
        }),
      );
    }
  } catch {
    // Bỏ qua: đồng bộ chỉ là tối ưu hiển thị, không chặn lưu prefs.
  }
}

/**
 * Ghi GỘP — cách duy nhất các component được phép đổi prefs: đọc state mới
 * nhất từ storage ngay trước khi ghi, chỉ đổi các trường trong patch, giữ
 * nguyên các trường khác, rồi phát event cho các component khác đồng bộ.
 * Đồng bộ trong một lần chạy JS nên hai lần ghi liên tiếp (bật/tắt gần như
 * đồng thời ở hai chỗ) không thể xen nhau → không mất lựa chọn.
 * Trả về prefs sau khi gộp.
 */
export function updateAnnotationPrefs(
  patch: Partial<AnnotationPrefs>,
  storage: PrefsStorage | null = defaultPrefsStorage(),
): AnnotationPrefs {
  const next = { ...loadAnnotationPrefs(storage), ...patch };
  saveAnnotationPrefs(next, storage);
  notifyAnnotationPrefsChanged(next);
  return next;
}

// ============================================================================
// Vòng 22 — Đồng bộ liên-tab qua `storage` event của trình duyệt.
//
// Cơ chế trình duyệt: khi một tab ghi localStorage, event 'storage' chỉ
// bắn ở các tab KHÁC (tab ghi không nhận event của chính mình) → handler
// này không bao giờ thấy lần ghi của chính tab này → không thể vòng lặp.
// Listener lắp một lần duy nhất, đếm tham chiếu: lắp khi có holder đầu
// tiên (subscriber hoặc ensure), gỡ khi không còn holder nào.
// ============================================================================

let crossTabRefCount = 0;
let crossTabStorageHandler: ((e: StorageEvent) => void) | null = null;

function installCrossTabSync(): void {
  if (crossTabStorageHandler !== null) return;
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return;
  }
  crossTabStorageHandler = (e: StorageEvent) => {
    // Chỉ phản ứng đúng khóa của mình; khóa khác (tab khác đổi dữ liệu
    // khác) thì bỏ qua.
    if (e.key !== ANNOTATION_PREFS_KEY) return;
    try {
      // Dùng event.newValue (giá trị mới nhất lúc tab kia ghi); khóa bị
      // xóa (newValue null) hoặc dữ liệu hỏng → về mặc định an toàn.
      notifyAnnotationPrefsChanged(prefsFromStorageValue(e.newValue));
    } catch {
      // Không bao giờ throw từ event handler của trình duyệt.
    }
  };
  window.addEventListener('storage', crossTabStorageHandler);
}

function uninstallCrossTabSync(): void {
  if (crossTabStorageHandler === null) return;
  try {
    window.removeEventListener('storage', crossTabStorageHandler);
  } catch {
    // Bỏ qua: gỡ listener chỉ là dọn dẹp, không chặn UI.
  }
  crossTabStorageHandler = null;
}

/**
 * Giữ đồng bộ liên-tab đang bật (đếm tham chiếu): lắp listener 'storage'
 * một lần duy nhất; trả về hàm hủy — khi không còn ai giữ, listener được
 * gỡ. Môi trường không có window (Node/SSR) → no-op, không throw.
 */
export function ensureCrossTabPrefsSync(): () => void {
  crossTabRefCount += 1;
  installCrossTabSync();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    crossTabRefCount = Math.max(0, crossTabRefCount - 1);
    if (crossTabRefCount === 0) uninstallCrossTabSync();
  };
}

/**
 * Đăng ký nhận prefs mới khi component khác đổi (trả về hàm hủy đăng ký).
 * Môi trường không có window (Node/SSR) → trả về no-op, không throw.
 * Đăng ký cũng giữ đồng bộ liên-tab (Vòng 22): hủy đăng ký là một trong
 * các holder rời đi; hết holder thì listener 'storage' được gỡ.
 */
export function subscribeAnnotationPrefs(
  listener: (prefs: AnnotationPrefs) => void,
): () => void {
  if (
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function'
  ) {
    return () => {};
  }
  const releaseCrossTab = ensureCrossTabPrefsSync();
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<AnnotationPrefs>).detail;
    if (detail) listener(detail);
  };
  window.addEventListener(ANNOTATION_PREFS_CHANGED_EVENT, handler);
  return () => {
    window.removeEventListener(ANNOTATION_PREFS_CHANGED_EVENT, handler);
    releaseCrossTab();
  };
}
