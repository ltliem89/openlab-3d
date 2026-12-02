# Vòng 21 — Sửa lỗi ghi đè lựa chọn chú thích (để lại từ Vòng 19)

## 1. Vấn đề

Hai lỗi chồng nhau, cùng nằm ở cơ chế lưu `AnnotationPrefs` (localStorage
`ol3d_annotations_v1`, không PII — chỉ trạng thái UI):

### (a) Ghi đè do snapshot cũ — lỗi chính

Ba nơi cùng ghi một khóa, bằng ba cách khác nhau:

| Component | Đọc | Ghi |
|---|---|---|
| `LabViewport3D.tsx` | 1 lần lúc mount → state React | Mỗi lần state đổi, ghi **toàn bộ object** từ state (`saveAnnotationPrefs(annotationPrefs)` trong `useEffect`) |
| `XapiPanel.tsx` | 1 lần lúc mount (`isOpen`) | Đọc-ghi gộp: `{ ...loadAnnotationPrefs(), xapiOpen: isOpen }` |
| `HandCameraPanel.tsx` | 1 lần lúc mount (`minimized`) | Đọc-ghi gộp: `{ ...loadAnnotationPrefs(), cameraMinimized: minimized }` |

Kịch bản mất lựa chọn (tái hiện được bằng test ở §4):

1. Mở trang: viewport nạp snapshot `{xapiOpen: false, cameraMinimized: false, ...}`.
2. Người dùng mở chip xAPI → `XapiPanel` ghi `{..., xapiOpen: true}` xuống storage.
3. Người dùng bấm phím H → viewport đổi `annotationsHidden` trong state rồi
   effect ghi **toàn bộ snapshot cũ** của nó → `xapiOpen` trở về `false`
   trong storage. Lần tải sau, chip xAPI lại đóng — lựa chọn đã mất.
   Tương tự với `cameraMinimized` của panel camera.

Panel cũng giữ bản sao nạp lúc mount nên không thấy lựa chọn mới do
component khác ghi (chỉ tới lần reload trang mới thấy).

### (b) Không bao giờ chạm localStorage thật — lỗi sâu hơn, tìm thấy khi sửa (a)

`load/saveAnnotationPrefs` nhận tham số `storage?` **không có mặc định**,
mà mọi nơi gọi đều không truyền storage → `storage?.getItem/setItem` là
no-op. Nghĩa là ở trình duyệt thật, tính năng "nhớ lựa chọn" của Vòng 19
**không hoạt động**: không gì được đọc hay ghi vào `localStorage` bao giờ.
Script kiểm định Vòng 19 chỉ dùng mock store nên không bắt được lỗi này.

## 2. Thiết kế: một nguồn sự thật duy nhất

Module mới `src/components/layout/annotationPrefs.ts` là nơi **duy nhất**
được phép chạm khóa storage này:

- **`defaultPrefsStorage()`** — storage mặc định là `localStorage` thật của
  trình duyệt khi có; môi trường không có (Node/SSR) → `null` → về mặc
  định. Sửa luôn lỗi (b).
- **`updateAnnotationPrefs(patch, storage?)`** — cách duy nhất các component
  được phép đổi prefs: đọc state **mới nhất từ storage ngay trước khi ghi**,
  chỉ đổi các trường trong `patch`, giữ nguyên các trường khác, ghi lại
  trong cùng một lần chạy JS (đồng bộ, không thể xen kẽ) → hai lần ghi liên
  tiếp (bật/tắt gần như đồng thời ở hai chỗ) không bao giờ làm mất lựa chọn
  của nhau. Trả về prefs sau khi gộp.
- **Event `ol3d:annotations-changed`** (window `CustomEvent`,
  `detail` = prefs mới) — phát sau mỗi lần ghi; các component đăng ký qua
  `subscribeAnnotationPrefs(listener)` (trả về hàm hủy) để đồng bộ state
  của mình, thay vì mỗi bên giữ bản sao nạp lúc mount.
- `loadAnnotationPrefs` / `saveAnnotationPrefs` giữ nguyên chữ ký (thêm
  storage mặc định) để tương thích; `saveAnnotationPrefs` chỉ còn là nguyên
  thủy dùng trong test — component không được gọi trực tiếp.

`OverlayStack.tsx` giữ re-export từ `./annotationPrefs` để code cũ và
script kiểm định import từ đó không vỡ.

## 3. File đã đổi

- **Mới** `src/components/layout/annotationPrefs.ts` (168 dòng): toàn bộ
  logic prefs + `updateAnnotationPrefs` + event.
- `src/components/layout/OverlayStack.tsx` — khối prefs (187–245) thay bằng
  re-export từ `./annotationPrefs`.
- `src/three-runtime/LabViewport3D.tsx`:
  - Import từ `annotationPrefs` thay cho `OverlayStack` (prefs).
  - Xóa effect ghi toàn bộ object; thêm effect đăng ký event đồng bộ
    (`subscribeAnnotationPrefs((next) => setAnnotationPrefs(next))`).
  - 4 chỗ đổi prefs đều qua `updateAnnotationPrefs` + đọc giá trị hiện tại
    từ storage: phím H, nút ẩn tất cả, toggle pill hướng dẫn, tự mở khi bí.
- `src/packaging/XapiPanel.tsx` — import từ `annotationPrefs`; xóa effect
  ghi gộp thủ công; đăng ký event đồng bộ `isOpen`; chip mở/toggle qua
  `updateAnnotationPrefs({ xapiOpen: ... })`.
- `src/components/hand-tracking/HandCameraPanel.tsx` — tương tự cho
  `cameraMinimized` (mở rộng / thu nhỏ qua `updateAnnotationPrefs`).
- **Mới** `scripts/verify-vong21-annotation-prefs.ts` (49 check): xem §4.
- `scripts/verify-vong19-layout.ts` — 1 check tĩnh đổi theo mẫu mới
  (nút ẩn tất cả + phím H giờ qua `updateAnnotationPrefs`).

Không đổi logic guard/khoa học/GUM, không đổi hành vi hiển thị/ẩn của
Vòng 19, không thêm key i18n.

## 4. Kiểm định

Script mới `scripts/verify-vong21-annotation-prefs.ts` — **49 PASSED,
0 FAILED**:

- (A) Logic thuần với mock storage: mặc định, round-trip, JSON hỏng →
  mặc định, storage null/hỏng không throw.
- Ghi gộp: patch `xapiOpen` rồi `cameraMinimized` rồi `annotationsHidden`
  → cả ba đều còn; ghi gộp trên storage trống / đã có dữ liệu cũ → dữ
  liệu cũ không mất.
- **Kịch bản lỗi V19**: snapshot cũ + B ghi `xapiOpen` + A ghi
  `annotationsHidden` qua helper → `xapiOpen` của B **còn**.
- **Độ nhạy của test**: cùng kịch bản nhưng ghi toàn bộ object từ snapshot
  cũ (mẫu V19) → `xapiOpen` của B **bị mất** — chứng minh lỗi có thật và
  test này bắt được nếu quay lại mẫu cũ.
- Node (không window/localStorage): `load`/`update`/`subscribe`/`notify`
  không throw, về mặc định an toàn; `defaultPrefsStorage()` → `null`.
- (B) Nối dây tĩnh: module export đủ hàm; `updateAnnotationPrefs` đọc
  trước khi ghi; dùng `localStorage` thật làm mặc định; OverlayStack
  re-export; cả 3 component import từ `annotationPrefs`, dùng
  `updateAnnotationPrefs` + `subscribeAnnotationPrefs`, không còn chỗ nào
  gọi `saveAnnotationPrefs(`.

Checkpoint (chạy lại bởi parent — khớp với báo cáo triển khai):

- `npx tsc --noEmit`: exit 0
- `npm run build`: exit 0; chunk chính `dist/assets/index-Djg-LyWe.js` =
  **970.868 B** (trần 1.048.576 B, biên 77.708 B)
- Toàn bộ script verify: **58/58 exit 0** (57 cũ + script mới 49 PASSED);
  script Vòng 19 vẫn 104 PASSED sau khi đổi 1 check tĩnh
- Battery: **2.244 PASS, 0 FAIL** (2.195 cũ + 49 mới; 3 SKIP là giới hạn
  KaTeX CSS tsx đã biết)

## 5. Kiểm bằng mắt sau merge

1. Mở chip xAPI (hoặc thu nhỏ camera) → bấm phím H ẩn/hiện chú thích →
   tải lại trang: chip xAPI vẫn mở / camera vẫn thu nhỏ như đã chọn.
2. Thu nhỏ camera → mở chip xAPI → bấm nút ẩn tất cả → tải lại trang:
   cả hai lựa chọn đều còn.
3. Đổi lựa chọn ở một chỗ, component kia phản ánh ngay không cần tải lại
   (nhờ event đồng bộ).

## 6. Giới hạn đã biết

- `updateAnnotationPrefs` đồng bộ trong một tab, một luồng JS. Hai tab
  cùng mở vẫn có thể ghi đè lẫn nhau qua event `storage` của trình duyệt
  (chưa lắng nghe `storage` event) — ngoài phạm vi vòng này, hiếm gặp với
  phòng lab (một tab/lớp).
- Tên event `ol3d:annotations-changed` là nội bộ (không có trong i18n).
