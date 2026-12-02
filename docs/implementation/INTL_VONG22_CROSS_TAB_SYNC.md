# Vòng 22 — Đồng bộ lựa chọn chú thích giữa 2 tab trình duyệt

Ngày: 2026-11-27. Trạng thái: implemented + verified ở bản sao chạy thử
(`~/workspace/openlab-3d-v250-run`), chưa push. Không đổi logic guard/khoa
học/GUM, không đổi hành vi hiển thị/ẩn hay API của Vòng 19/21, không thêm
key i18n.

## 1. Vấn đề (giới hạn còn lại của Vòng 21)

Vòng 21 gom `AnnotationPrefs` (khóa localStorage `ol3d_annotations_v1`) về
module duy nhất `src/components/layout/annotationPrefs.ts` với
`updateAnnotationPrefs(patch)` (đọc-gộp-ghi trong một lần chạy JS) + event
`ol3d:annotations-changed` đồng bộ trong một tab. Giới hạn còn lại: hai tab
cùng mở vẫn có thể ghi đè lẫn nhau vì chưa lắng nghe `storage` event của
trình duyệt — tab B đổi lựa chọn, tab A không biết, lần ghi tiếp theo của
tab A (đọc từ storage thì vẫn đúng, nhưng giao diện tab A thì cũ) hiển thị
sai cho tới khi tải lại trang.

## 2. Cách sửa — `storage` event, lắp một lần theo đếm tham chiếu

Cơ chế trình duyệt: khi một tab ghi localStorage, event `'storage'` chỉ bắn
ở các tab KHÁC (tab ghi không nhận event của chính mình). Lắng nghe nó trong
module prefs là đủ — không cần BroadcastChannel, không thể vòng lặp.

### File đổi

**`src/components/layout/annotationPrefs.ts`**
- `prefsFromStorageValue(raw)` (mới, export): parse một chuỗi JSON storage
  thành prefs; chuỗi rỗng/hỏng → mặc định, không throw. `loadAnnotationPrefs`
  giờ dùng chung hàm này (hành vi không đổi).
- Khối đồng bộ liên-tab (mới):
  - `installCrossTabSync()` — lắp listener `'storage'` một lần duy nhất
    (guard `crossTabStorageHandler !== null`); handler chỉ phản ứng đúng
    khóa `ANNOTATION_PREFS_KEY`, dùng `event.newValue` (giá trị mới nhất
    lúc tab kia ghi; khóa bị xóa → `newValue` null → về mặc định), rồi phát
    lại event nội bộ `ol3d:annotations-changed` để mọi component cập nhật.
    Handler không bao giờ throw.
  - `uninstallCrossTabSync()` — gỡ listener, chỉ dọn dẹp.
  - `ensureCrossTabPrefsSync()` (mới, export): giữ đồng bộ liên-tab đang
    bật theo đếm tham chiếu (`crossTabRefCount`); trả về hàm hủy, hủy trùng
    lần 2 là no-op; hết holder thì listener được gỡ. Node/SSR (không có
    window) → no-op, không throw.
  - `subscribeAnnotationPrefs()` — đăng ký cũng gọi `ensureCrossTabPrefsSync`
    và trả hàm hủy kèm release; 3 component dùng `useEffect(..., [])` nên
    hàm hủy là cleanup khi unmount. Không cần sửa component nào.
- Header comment của module ghi thêm mục Vòng 22.

**`src/components/layout/OverlayStack.tsx`** — re-export thêm
`prefsFromStorageValue` + `ensureCrossTabPrefsSync` (giữ tương thích như
Vòng 21). Không đổi component nào khác: LabViewport3D, XapiPanel,
HandCameraPanel vẫn chỉ dùng `subscribeAnnotationPrefs` (đã kiểm bằng test
tĩnh: không có `addEventListener('storage'` ở 3 file này).

### Vì sao không vòng lặp

1. Tab ghi không nhận `storage` event của chính mình (cơ chế trình duyệt).
2. Handler của tab nhận chỉ phát event nội bộ `ol3d:annotations-changed`
   (CustomEvent trên window) — không ghi lại storage, không bắn thêm
   `storage` event.
3. `updateAnnotationPrefs` ở tab ghi chỉ phát event nội bộ, không dispatch
   `storage` (đã có test đếm số lần dispatch `'storage'` = 0 sau khi ghi).

### Giới hạn còn lại

- Đồng bộ theo event: nếu tab A đang mở nhưng component của nó chưa mount
  (chưa subscribe) thì không nhận — thực tế cả 3 component đều subscribe
  lúc mount nên không gặp.
- Hai tab ghi cùng một trường trong cùng một khoảnh khắc: lần ghi sau thắng
  (last-write-wins), giống mọi ứng dụng localStorage khác; không có khóa
  liên-tab. Hiếm trong phòng lab (một lớp thường một tab).

## 3. Kiểm định

Script mới `scripts/verify-vong22-cross-tab.ts` (**53 PASSED, 0 FAILED**):
mock window + mock localStorage trên `globalThis` (module đọc `window` /
`localStorage` lúc gọi hàm nên mock được sau import):

- (A0) `prefsFromStorageValue`: JSON đầy đủ / null / hỏng / thiếu trường.
- (A1) 2 subscribe → chỉ 1 lần lắp listener `'storage'`.
- (A2) Tab khác đổi khóa → cả 2 subscriber nhận prefs mới; handler dùng
  `event.newValue` (không đọc lại LS cũ — test cố tình để LS cũ hơn event).
- (A3) Storage event khóa khác bị bỏ qua.
- (A4) `newValue` null (tab kia xóa key) → về mặc định.
- (A5) `newValue` JSON hỏng → về mặc định, không throw.
- (A6) Ghi ở tab này không tự bắn `'storage'` (đếm dispatch = 0) nhưng
  event nội bộ vẫn phát; lần ghi sau gộp đúng với giá trị tab kia gửi.
- (A7) Đếm tham chiếu: hủy 1/2 → vẫn gắn; hủy hết → gỡ đúng 1 lần; đăng
  ký lại → lắp lại.
- (A8) `ensureCrossTabPrefsSync()` 2 lần → chỉ lắp thêm 1; hủy trùng là
  no-op; hủy hết → gỡ.
- (A9) Node (không window/localStorage): subscribe/ensure/update/load
  không throw, về mặc định.
- (B) Nối dây tĩnh: module lắng nghe `'storage'` đúng khóa + `newValue`;
  3 component không tự chạm storage event.

Checkpoint (chạy lại bởi người triển khai, 2026-11-27):

- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0; chunk chính `dist/assets/index-qxyGGaSN.js` =
  **970.868 B** (không đổi so với Vòng 21 — code mới nhỏ, nằm trong chunk
  chính hiện có; trần 1.048.576 B, biên 77.708 B).
- Script Vòng 21 `verify-vong21-annotation-prefs.ts` vẫn **49 PASSED**
  sau khi refactor `loadAnnotationPrefs` (dùng chung
  `prefsFromStorageValue`).
- Toàn bộ script verify: **59/59 exit 0** (58 cũ + script mới).
- Battery: **2.297 PASS, 0 FAIL, 3 SKIP** (2.244 cũ + 53 mới; 3 SKIP là
  giới hạn KaTeX CSS tsx đã biết).

## 4. Kiểm bằng mắt sau merge

1. Mở 2 tab cùng trang lab (cùng trình duyệt, cùng origin).
2. Tab A: bấm chip xAPI để mở panel (hoặc bấm H ẩn chú thích, hoặc thu
   nhỏ camera tay).
3. Tab B (không tải lại): chip xAPI phải mở theo / chú thích phải ẩn theo
   ngay lập tức.
4. Đổi ngược lại ở tab B → tab A cập nhật theo.
5. Tải lại một tab → lựa chọn vẫn còn (đã có từ Vòng 21).
