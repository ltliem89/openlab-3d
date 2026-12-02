# Vòng 19 — Thiết kế: Gọn lại chú thích & hướng dẫn, ma trận bố trí "hiểu người dùng"

> **Trạng thái:** THIẾT KẾ (chưa triển khai, chưa sửa code).
> **Yêu cầu gốc (user, 2026-11-27 10:07):** "các chú thích và hướng dẫn làm che khuất
> không gian mô phỏng, đề nghị bố trí gọn lại các bảng thông báo hoặc cải thiện ma trận
> bố trí logic hiểu người dùng, đảm bảo tối ưu hiển thị tương tác, chú thích kịp thời
> và ẩn đúng lúc".
> **Phạm vi:** chỉ UI bố trí / hiện-ẩn. KHÔNG đổi logic guard, KHÔNG đổi giá trị khoa
> học/GUM, KHÔNG chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
> **Bản sao làm việc:** `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–18).

---

## 1. Vấn đề — đo bằng code, không phải cảm giác

Kiểm kê ngày 2026-11-27 trên bản sao chạy thử cho thấy viewport 3D hiện có
**≥ 25 lớp phủ cùng tranh nhau một khung hình**, phần lớn là `absolute`/`fixed`
với `z-20`–`z-50`, không có cơ chế xếp hàng hay quản lý ưu tiên chung.
Ba điểm đau có bằng chứng cụ thể:

1. **Cột trái trên cùng bị chiếm 3 lần.** Thẻ hướng dẫn (`GuideNextActionCard`,
   `LabViewport3D.tsx:12498`, `absolute top-20 left-3`, rộng 300 px) + nút mở
   báo cáo điểm ngay dưới nó + panel giới thiệu Neural
   (`NeuralSynapseIntroPanel.tsx:145`, `absolute top-12 left-3`, rộng 340 px,
   cao tới `calc(100%-140px)`) + pill mở lại panel (`LabViewport3D.tsx:12483`,
   `absolute top-12 left-3`) — cả bốn cùng neo ở `left-3`, `top-12`/`top-20`.
   Khi workflow thí điểm đang chạy VÀ một thiết bị đang được chọn, panel Neural
   mở rộng đè lên thẻ hướng dẫn (cùng cột, cùng tọa độ gốc, không có ai nhường ai).
2. **Góc trên-giữa có 4 pill cùng chen một hàng.** Dock hint (`:12351`,
   `top-2`, giữa), micro-HUD Eureka (`:12754`, `top-2`, giữa), banner nối dây
   (`:12358`, `top-10`, giữa), banner lỗi tải (`:12535`, `top-14`, giữa).
   Dock hint và micro-HUD cùng `top-2 left-1/2` — hiện đồng thời là đè nhau.
   Banner lỗi (`top-14`) chỉ cách banner nối dây (`top-10`) 16 px.
3. **Góc dưới-phải có 2 lớp `fixed z-50` cùng một chỗ.** Toast
   (`App.tsx:6908`, `fixed bottom-4 right-4 z-50`, tự tắt sau 8 s) và panel camera
   tay (`HandCameraPanel.tsx:191`, `fixed bottom-3 right-3 z-50`, rộng 280 px).
   Bật camera rồi có toast → toast đè lên panel camera (toast render sau trong
   `App.tsx` nên nằm trên). Góc dưới-trái cũng vậy: `XapiPanel`
   (`XapiPanel.tsx:168`, `fixed bottom-3 left-3 z-50`, rộng 300 px) **luôn hiện**,
   kể cả khi thu gọn — chiếm vĩnh viễn một góc viewport.

Thêm 2 điểm đau theo kích thước màn hình:

- **Mobile (< 1024 px): panel hướng dẫn học sinh che toàn bộ viewport.**
  `StudentGuidedStepPanel.tsx:145` dùng `fixed inset-x-2 bottom-2 top-[56px] z-40`
  ở màn hình nhỏ — mở hướng dẫn là không còn thấy phòng thí nghiệm.
- **Nhãn số đọc trong cảnh không có giới hạn số lượng.** `LabViewport3D.tsx:3861–3930`
  tạo một nhãn cho MỌI instance đang hiện có `labelVisible` (chỉ lọc shelf/dock/
  mobile). Với 11 thiết bị trên bàn (như phiên kiểm tra trực quan Vòng 8) là 11 chip
  số nổi trên cảnh, cơ chế chống đè chỉ đẩy nhẹ 32 px theo từng cặp
  (`:3940–3953`). Quy tắc "tối đa 3 nhãn" của Vòng 5 chỉ áp cho **tia neural** và
  **thẻ hướng dẫn**, không áp cho nhãn số đọc này.

### 1.1 Khung ngoài viewport cũng ăn diện tích

Chế độ giáo viên (đã đo từ code, màn hình 1366×768):

| Khung | File:dòng | Kích thước |
|---|---|---|
| TopNavBar | `TopNavBar.tsx:596` | cao 50 px (54 px ≥ md) |
| Explorer trái | `AssetExplorerPanel.tsx:149` | rộng 320 px (344 px ≥ xl) |
| Aside phải (hierarchy + inspector) | `App.tsx:6862` | rộng 336 px (368 px ≥ xl) |
| Khay dưới (BottomWorkspaceTray) | `BottomWorkspaceTray.tsx:264` | cao 36 px thu gọn / **224 px mở rộng** |

→ Viewport còn lại ở 1366 px khi khay mở: **~710 px rộng × ~454 px cao**
(1366 − 320 − 336; 768 − 54 − 36 − 224). Mọi lớp phủ `absolute` bên trong lại
tranh đúng diện tích nhỏ này.

Chế độ học sinh (layout 6 vùng, `App.tsx:6400`): A. header, B. thư viện trái
290 px (`App.tsx:6452`), C. viewport, D. toolbar dọc, E. panel hướng dẫn phải
305 px — mặc định ẩn (`StudentGuidedStepPanel.tsx:145`, `isStudentGuideOpen`
mặc định `false`, `App.tsx:267`), F. hàng panel dưới
(`StudentBottomPanelsRow`, `App.tsx:6637`).

---

## 2. Kiểm kê đầy đủ các lớp phủ lên viewport

### 2.1 Lớp phủ bên trong viewport (`LabViewport3D.tsx`, khung `relative`)

| # | Lớp phủ | File:dòng | Vị trí / kích thước | Khi hiện | Khi ẩn | Che viewport? |
|---|---|---|---|---|---|---|
| L1 | Thẻ hướng dẫn 1-hành-động + nút 📊 Xem điểm | `:12498–12518` | `absolute top-20 left-3`, 300 px, + nút dưới | Workflow thí điểm (WF-08/WF-01/WF-12) đang chạy | Không có workflow thí điểm / xong & đã đóng | **Có** — góc trái trên, cao ~150–220 px (kèm hint) |
| L2 | Panel giới thiệu Neural (chi tiết thiết bị) | `NeuralSynapseIntroPanel.tsx:145` | `absolute top-12 left-3`, 340 px, cao ≤ `100%−140px` | Có thiết bị được chọn + mạng chỉ dẫn bật + panel mở | Đóng panel / bỏ chọn / tắt mạng | **Có, nặng** — đè L1 (cùng cột trái) |
| L3 | Pill mở lại panel Neural 🧠 | `LabViewport3D.tsx:12483` | `absolute top-12 left-3` | Panel Neural đã đóng, có thiết bị chọn | Panel đang mở / không chọn gì | Nhẹ (1 nút) |
| L4 | Chỉ báo đang tải 3D | `:12527` | `absolute top-3 left-3` | `loadingCount > 0` | Tải xong | Nhẹ, tạm thời |
| L5 | Banner lỗi tải + nút Thử lại | `:12535` | `absolute top-14`, giữa, `max-w-md` | `simulatedError` | Khôi phục xong | Vừa, giữa-trên |
| L6 | Dock hint pill | `:12351` | `absolute top-2`, giữa | Đang kéo vật vào vị trí dock | Thả xong / hủy kéo | Nhẹ, **đè L7** (cùng `top-2`) |
| L7 | Micro-HUD Eureka (suy luận định luật) | `:12754` | `absolute top-2`, giữa, `max-w-92%` | Có suy luận neural mới | Hết suy luận | Nhẹ, **đè L6** |
| L8 | Banner nối dây (click-to-connect) | `:12358` | `absolute top-10`, giữa, nhấp nháy | Đang chờ đầu dây thứ hai | Nối xong / hủy | Vừa |
| L9 | Overlay kéo-thả toàn khung | `:12340` | `absolute inset-0` | `isDragOver` | Thả ra ngoài | Toàn khung, tạm thời, đúng lúc |
| L10 | Nhãn số đọc nổi (projected labels) | `:12709–12745` | Nổi theo tọa độ 3D từng thiết bị | Mọi instance hiện + `labelVisible` (mobile: chỉ thiết bị chọn + đồng hồ số) | Tắt nhãn / single-asset / shelf / dock | **Có, không giới hạn số lượng** |
| L11 | Tia neural (beams) | `:11010` | Trong cảnh 3D | Thiết bị được chọn | Bỏ chọn / tắt mạng | Tối đa 3 (pilot) / 12 (thường) — đã gọn |
| L12 | Tooltip hover đáy (tên + số đọc) | `:12562` | `absolute bottom-1.5/11`, giữa, `max-w-94%` | Hover + nhãn bật + hướng dẫn chi tiết bật + không kéo | Rời chuột / đang kéo | Vừa, đáy-giữa |
| L13 | Thanh lưới/tiện ích đáy-giữa | `:16049` | `absolute bottom-3`, giữa | Luôn (trong viewport) | — | Nhẹ, 1 hàng nút |
| L14 | Thanh van nước | `:12962` + | `absolute bottom-1 left-2` (dạng pill thu gọn) | Van nước mở | Đóng van | Nhẹ |
| L15 | Panel đo xa / telemetry (giáo viên) | `:16035` | `absolute top-14 left-3` | Chế độ giáo viên | Chế độ học sinh | Vừa — **đè vùng L1/L2 ở chế độ giáo viên** |
| L16 | Toolbar dọc phải (desktop) | `:15861–15870` | `absolute right-1.5 top-1/2` | ≥ 768 px | < 768 px | Nhẹ, mép phải |
| L17 | Toolbar nổi mobile | `:11627` | `absolute top-1.5 right-1.5`, cột dọc | < 768 px | ≥ 768 px | Vừa, góc phải-trên |
| L18 | Toolbar ngang desktop | `:11924` | `absolute top-1.5 right-1.5` | ≥ 768 px | < 768 px | Nhẹ |
| L19 | Danh sách vật (scene summary) | `:11463–11474` | Nút `top-2 right-2`; panel `right-2 w-72 max-h-70%` | Bật toggle | Tắt toggle | **Có** — panel 288 px đè góc phải, **đè L18/L16** |
| L20 | Chip terminal khi nối dây | `:12400–12445` | Nổi gần terminal đang hover | Hover terminal + đang nối dây | Rời terminal | Nhẹ, theo con trỏ |
| L21 | Kính lúp meniscus (đo thị sai) | `:16106` | `absolute top-16 right-3`, rộng 336 px | Đang dùng kính lúp | Tắt kính lúp | **Có** — đè góc phải-trên, **đè L19** |
| L22 | Drawer quang học (kính/chỉnh/SGK) | `:14544` | `absolute bottom-[100%+6px] left-2 right-2`, `max-w-3xl` | Mở drawer quang học | Đóng drawer | **Có, rộng** — nổi trên thanh đáy |
| L23 | Modal điều khiển thiết bị | `:16530` | `fixed inset-0`, hộp `max-w-420px` | Mở bảng điều khiển 1 thiết bị | Đóng | Toàn khung (modal — chấp nhận được) |
| L24 | Modal kho chứa (warehouse) | `:16572` | `fixed inset-0`, hộp `max-w-lg` | Mở kho | Đóng | Toàn khung (modal) |

### 2.2 Lớp phủ ngoài viewport (`App.tsx` + các panel `fixed`)

| # | Lớp phủ | File:dòng | Vị trí / kích thước | Khi hiện | Khi ẩn | Che viewport? |
|---|---|---|---|---|---|---|
| F1 | Toast | `App.tsx:6908` | `fixed bottom-4 right-4 z-50`, `max-w-md` | Có `toast` | Tự tắt 8 s (`App.tsx:765–770`) hoặc bấm Đóng | **Có — đè F2** (cùng góc dưới-phải) |
| F2 | Panel camera tay | `HandCameraPanel.tsx:191` | `fixed bottom-3 right-3 z-50`, 280 px | Camera tay bật | Tắt camera | **Có — bị F1 đè** |
| F3 | Panel xAPI | `XapiPanel.tsx:168` | `fixed bottom-3 left-3 z-50`, 300 px | **Luôn render** (thu gọn mặc định, `isOpen=false`, `:58`) | Không bao giờ ẩn hẳn | **Có, vĩnh viễn** — góc dưới-trái |
| F4 | Panel hướng dẫn học sinh | `StudentGuidedStepPanel.tsx:145` | Desktop: phải 305 px; **mobile: `fixed inset-x-2 bottom-2 top-[56px] z-40`** | Mở hướng dẫn | Mặc định ẩn | **Mobile: che toàn bộ viewport** |
| F5 | Khay dưới (BottomWorkspaceTray) | `BottomWorkspaceTray.tsx:263–264` | In-flow dưới viewport, `h-9` / `h-56` | Luôn (giáo viên) | Thu gọn còn 36 px | Không đè — nhưng ăn 224 px chiều cao khi mở |
| F6 | Spinner lần sơn đầu (song ngữ) | `LanguageContext.tsx:254–280` | Toàn màn hình `100vh` | Chưa tải xong bảng i18n | Tải xong | Toàn màn hình, tạm thời, đúng |
| F7 | Thẻ lỗi tải i18n + Thử lại | `LanguageContext.tsx:259` | Toàn màn hình | `loadError` | Tải lại thành công | Toàn màn hình, đúng lúc |
| F8 | Badge "Đã kết nối LMS" | `TopNavBar.tsx:197` | Trong header, cạnh nút ngôn ngữ | `ltiConnected` | Chưa kết nối LMS | Không (trong header) |
| F9 | HUD FPS | `PerfHud.tsx:48` | Theo `?perf=1` | Chỉ khi URL có `?perf=1` | Mặc định ẩn | Không đáng kể |
| F10 | SceneSummaryList (sr-only) | `SceneSummaryList.tsx` | Chỉ đọc màn hình | Luôn (ẩn thị giác) | — | Không che (đúng chuẩn WCAG) |

### 2.3 Modal toàn màn hình (chấp nhận đè — nhưng không có "thu nhỏ")

`SocraticTutorModal.tsx:51` (`fixed inset-0 z-50`, `max-w-2xl`), `GradeReportModal`,
`CurriculumMapModal`, `PrivacyPolicyModal`, `LabEnvironmentSpecModal`,
`NeuralDeviceNetworkModal`, `MicroMacroLensModal`, `ProjectStorageModals`,
`LabVideoRecorderModal` — tất cả `fixed inset-0 z-50`, mở là che toàn bộ viewport
và chặn tương tác. Đúng cho modal chặn (đồng ý camera, Socrates), nhưng các modal
**không chặn** (báo cáo điểm, đối chiếu chương trình, mạng neural) cũng không có
nút "thu nhỏ thành pill" — mở ra là mất hẳn phòng thí nghiệm.

### 2.4 Kịch bản chồng lấn tệ nhất (đã suy ra từ code, chưa chụp màn hình)

Chế độ giáo viên, workflow WF-12 đang chạy, học sinh vừa chọn RES-0001, camera tay
bật, đang nối dây, có suy luận Eureka, vừa có toast:

- Trái-trên: L4/L15 + L2 (340 px) + L1 (300 px) + nút 📊 — **4 lớp cùng cột**;
- Giữa-trên: L6 + L7 (cùng `top-2`) + L8 + L5 — **4 pill chồng**;
- Phải-trên: L18 + L19 (mở) + L21 (nếu đo meniscus) — **3 lớp cùng góc**;
- Đáy: L12 + L13 + L14 + F5 (224 px) + F3 (trái) + F1/F2 (phải) — **6 lớp**;
- Trong cảnh: 11 nhãn số đọc + tối đa 3 tia neural.

Tổng cộng **~20 lớp phủ cùng lúc** trên một viewport chỉ còn ~710×454 px.

---

## 3. Nguyên tắc thiết kế (5 nguyên tắc)

1. **Vùng trung tâm là thánh địa.** Vùng mô phỏng giữa (Z0) chỉ chứa cảnh 3D,
   tia neural và nhãn số đọc đã giới hạn. Không panel, không pill, không banner
   nào được neo vào giữa khung — mọi thứ dồn ra mép.
2. **Một cột — một panel mở rộng.** Mỗi cột/mép (trái, phải, đáy) tại một thời
   điểm chỉ có tối đa **1 panel mở rộng**; các panel khác trong cùng cột tự thu
   thành pill 1 dòng. Ai mở sau thì người mở trước thu lại (không đóng hẳn —
   vẫn bấm để mở lại).
3. **Tạm thời thì tự ẩn, quan trọng thì xếp hàng.** Thông báo tạm thời vào một
   hàng đợi duy nhất, hiện tối đa 1–2 cái, tự tắt theo mức độ (lỗi 8 s, thành
   công/thông tin 4 s). Không bao giờ hiện 2 pill cùng một vị trí.
4. **Hiện/ẩn theo trạng thái người dùng, không theo trạng thái hệ thống.**
   Hệ thống biết người dùng đang làm gì (kéo / bí / đọc / đo / rảnh) và chỉ hiện
   đúng thứ họ cần lúc đó (xem §5).
5. **Người dùng làm chủ và được ghi nhớ.** Có nút "Ẩn tất cả chú thích" + phím
   tắt, mọi lựa chọn thu/mở/ẩn ghi vào `localStorage` và khôi phục ở lần sau.
   Không có lựa chọn nào bị reset âm thầm.

---

## 4. Ma trận bố trí logic

### 4.1 Chia vùng viewport (desktop, viewport = khung `relative` chứa canvas)

```
┌──────────────────────────────────────────────────────────────┐
│ Z1-trái: 1 cột xếp chồng   Z2-giữa: hàng đợi pill   Z3-phải │
│ (tối đa 1 mở rộng)         (tối đa 1 pill/lần)    (tối đa 1  │
│                                                             │
│                                                              │
│                    Z0 — VÙNG MÔ PHỎNG TRUNG TÂM            │
│              (chỉ cảnh 3D + tia + nhãn đã giới hạn)         │
│                                                              │
│                                                             │
│ Z5-trái: chip trạng thái   Z4-đáy: thanh trạng thái  Z6-phải│
│ (xAPI thu gọn)             mỏng 1 dòng (hover/tooltip) (camera│
│                                                             │ mini)
└──────────────────────────────────────────────────────────────┘
  Z7: mép phải — toolbar dọc (icon only)      Z8: lớp modal (z-50)
```

| Vùng | Vai trò | Tối đa | Nội dung được ở | Không được ở |
|---|---|---|---|---|
| **Z0** trung tâm | Mô phỏng | — | Cảnh 3D, tia neural (≤ 3 pilot), nhãn số đọc (≤ 6, §6.5) | Panel, pill, banner, toast |
| **Z1** trái-trên | Hướng dẫn & chi tiết | 1 mở rộng + pill | Thẻ hướng dẫn, panel Neural, panel đo xa (GV), chỉ báo tải | 2 panel mở rộng cùng lúc |
| **Z2** giữa-trên | Thông báo tạm thời | 1 pill (hàng đợi) | Dock hint, wire banner, micro-HUD, lỗi tải, toast (dời về đây) | Panel mở rộng, pill thường trực |
| **Z3** phải-trên | Công cụ & danh sách | 1 mở rộng + nút | Toolbar, scene summary, kính lúp, drawer quang học | 2 panel mở rộng cùng lúc |
| **Z4** đáy-giữa | Trạng thái khi rê chuột | 1 dòng | Tooltip hover, thanh lưới/tiện ích, van nước | Toast, panel |
| **Z5** đáy-trái | Trạng thái hệ thống | 1 chip | xAPI thu gọn (chip 32 px) | Panel xAPI mở rộng thường trực |
| **Z6** đáy-phải | Camera | 1 | Panel camera (hoặc mini preview khi thu gọn) | Toast (đã dời đi) |
| **Z7** mép phải | Toolbar dọc | icon only | Nút công cụ dọc | Panel, chữ dài |
| **Z8** modal | Chặn / tập trung | 1 | Modal (có thu nhỏ cho loại không chặn) | — |

### 4.2 Ma trận: loại thông báo × trạng thái người dùng

Trạng thái người dùng (suy ra từ state đã có trong code — không thêm
telemetry mới):

| Trạng thái | Cách nhận biết (state sẵn có) | Hiện | Ẩn / thu gọn |
|---|---|---|---|
| **ĐANG THAO TÁC** (kéo/vặn/nối dây) | `dragStateRef.isDragging`, `pendingWireConnection`, đang mở van | Dock hint / wire banner (Z2), tooltip của vật đang kéo | Thẻ hướng dẫn → pill 1 dòng; nhãn không chọn → mờ 40%; tia neural → mờ 50%; panel Neural thu lại |
| **BÍ** (cần gợi ý) | `guidePilot.ts:40–44`: fail liên tiếp ≥ 3 HOẶC fail liên tục ≥ 30 s | Ô hint trong thẻ hướng dẫn (mở rộng thẻ, hiện hint vàng) | — (đây là lúc duy nhất hint được hiện) |
| **XONG BƯỚC** | Guard pass → bước tiếp theo | Thẻ hướng dẫn thu thành pill "✓ Bước k xong — Bước k+1: …", tự ẩn sau 6 s nếu không tương tác | Ô hint (đã hết bí) |
| **RẢNH 5–10 s** (không chạm) | Không có pointer/keyboard event 5–10 s | Nhắc nhẹ: pill hướng dẫn nhấp nháy nhẹ 1 lần (không mở full card) | Không mở thêm gì |
| **ĐANG ĐỌC BẢNG ĐIỀU KHIỂN** | `showDeviceControlModal` (modal thiết bị mở) | Chỉ modal + nút Đóng | Thẻ hướng dẫn, nhãn số đọc, tia neural (tạm ẩn — người dùng đang đọc số trong modal) |
| **ĐANG ĐO** (kính lúp meniscus / parallax) | Kính lúp mở (`:16106`) | Panel kính lúp (Z3), nhãn của vật đang đo | Mọi nhãn khác, tooltip hover, tia neural |
| **ĐANG XEM LẠI** (đã xong workflow) | `isCompleted` | Thẻ hoàn thành (đã gọn, 2 dòng) + nút 📊 | Hint, pill nhắc |
| **LỖI** | `simulatedError`, lỗi tải i18n | Banner lỗi + nút Thử lại (Z2, ưu tiên cao nhất, 8 s) | Mọi pill Z2 khác xếp hàng sau |

### 4.2b Thứ tự ưu tiên khi nhiều thông báo cùng lúc (trong Z2)

`lỗi tải / lỗi hệ thống` > `wire banner (đang nối dây)` > `dock hint (đang kéo)` >
`micro-HUD Eureka` > `toast thành công` > `toast thông tin`.
Chỉ pill đầu hàng đợi được hiện; các pill còn lại chờ trong hàng đợi, có chấm
`•••` báo còn thông báo chờ; pill đang hiện tự tắt theo mức độ (lỗi 8 s,
còn lại 4 s) rồi pill tiếp theo lên.

### 4.3 Quy tắc "một cột — một panel mở rộng"

- **Cột trái (Z1):** Thẻ hướng dẫn, panel Neural, panel đo xa (GV) là 3 "khách"
  của cùng một cột. Mở panel Neural → thẻ hướng dẫn thu thành pill 1 dòng
  ("Bước 2/5 — Đặt điện trở…") neo ngay dưới pill; đóng panel Neural → thẻ
  hướng dẫn mở lại. Chỉ báo tải (L4) là pill tạm thời, không tính.
- **Cột phải (Z3):** Scene summary, kính lúp, drawer quang học, panel môi
  trường dùng chung một vị trí mở rộng; toolbar (L16/L18) luôn là icon.
- **Đáy (Z4/Z5/Z6):** Tooltip hover, thanh tiện ích và chip xAPI không bao giờ
  đè nhau: tooltip hover lên trên 1 dòng, chip xAPI cố định góc trái, camera
  cố định góc phải.

---

## 5. (Không đổi) Những gì đã gọn — giữ nguyên

- Tia neural: tối đa 3 (pilot) / 12 (thường), `LabViewport3D.tsx:11010` — giữ.
- Hint chỉ khi bí (≥ 3 fail / ≥ 30 s), `guidePilot.ts:40–44` — giữ, chỉ đổi
  cách hiện (mở rộng thẻ thay vì luôn hiện).
- Nhãn trên mobile: chỉ thiết bị chọn + đồng hồ số (`:3888–3890`) — giữ.
- Toast 1 cái, tự tắt 8 s (`App.tsx:765–770`) — giữ cơ chế, đổi vị trí +
  thời gian theo mức độ (§6.2).
- SceneSummaryList sr-only — giữ (WCAG).

---

## 6. Thiết kế gọn từng panel (trạng thái đích)

### 6.1 Thẻ hướng dẫn → pill 1 dòng + mở rộng khi cần

- **Mặc định:** pill 1 dòng ở Z1: `Bước 2/5 · Đặt điện trở 10 Ω vào mạch`
  + nút mở rộng (▾). Bấm pill → mở full card như hiện tại (tối đa 3 dòng +
  hint khi bí).
- **Xong bước:** pill đổi thành `✓ Bước 2 xong · Bước 3: …`, tự thu sau 6 s.
- **Đang thao tác:** tự thu thành pill (không che tay người dùng).
- **Bí:** tự mở rộng + hiện ô hint vàng (duy nhất lúc này hint được hiện).
- **Rảnh 5–10 s:** pill nhấp nháy nhẹ 1 lần (pulse), không tự mở.
- Nút "Ẩn tất cả chú thích" + phím tắt (đề xuất: `H`) đặt ở toolbar phải (Z7)
  và trong TopNavBar; trạng thái lưu `localStorage` (`ol3d_annotations_v1`).

### 6.2 Toast → dời lên Z2, tối đa 2, tự tắt 4 s

- Dời khỏi góc dưới-phải (trả góc đó cho panel camera). Toast vào hàng đợi Z2
  (§4.2b), tối đa **2** cùng lúc (cái mới đẩy cái cũ xuống, cái cũ tắt sớm),
  tự tắt **4 s** (thông tin/thành công) / **8 s** (lỗi), giữ nút Đóng và
  `role="status" aria-live="polite"`.
- **Không xếp chồng quá 2** — đây là yêu cầu trực tiếp của user ("bố trí gọn
  lại các bảng thông báo").

### 6.3 Panel xAPI → chip trạng thái 32 px

- Mặc định chỉ còn chip 1 dòng ở Z5: `● xAPI · 3 chờ · 12 đã gửi` (chấm xanh/
  vàng/đỏ theo lỗi). Bấm chip → mở panel đầy đủ như hiện tại. Ghi nhớ trạng
  thái mở/thu vào `localStorage`.
- Bỏ việc panel 300 px chiếm góc dưới-trái vĩnh viễn.

### 6.4 Panel camera tay → mini preview khi thu gọn

- Giữ vị trí dưới-phải (Z6) khi đang dùng. Thêm nút thu gọn → mini preview
  96×72 px + chấm trạng thái (đang nhận diện / mất tay). Toast không còn đè
  lên nữa (§6.2).

### 6.5 Nhãn số đọc trong cảnh → tối đa 6, theo ưu tiên

- Quy tắc mới: hiển thị tối đa **6 nhãn**, thứ tự ưu tiên:
  `thiết bị đang chọn` > `thiết bị đang hover` > `đồng hồ số có số đọc trực tiếp`
  > `thiết bị gần camera nhất`. Các thiết bị còn lại **không hiện nhãn** cho
  tới khi hover/chọn (hover vẫn hiện đầy đủ tooltip ở Z4 như hiện tại).
- Giữ cơ chế chống đè 32 px hiện có; khi đang kéo vật thì nhãn mờ 40%.
- Không đổi giá trị số đọc (chỉ đổi số lượng hiển thị).

### 6.6 Panel Neural / scene summary / kính lúp → một cột, một mở rộng

- Áp quy tắc §4.3: mở cái này thì cái kia trong cùng cột thu thành pill.
  Panel Neural khi thu thành pill 1 dòng: `🧠 Điện trở 10 Ω — 3 thiết bị tương thích`.
- Kính lúp (đang đo) được ưu tiên giữ mở rộng; scene summary tự thu lại.

### 6.7 Panel hướng dẫn học sinh (mobile) → bottom sheet

- Mobile (< 1024 px): thay `fixed inset-x-2 bottom-2 top-[56px]` bằng
  **bottom sheet**: mặc định cao 45% viewport, kéo lên để mở rộng tới 85%,
  kéo xuống để thu thành thanh 48 px. Viewport 3D luôn còn thấy phía trên.
- Desktop: giữ panel phải 305 px như hiện tại (đã mặc định ẩn).

### 6.8 Modal không chặn → thêm "thu nhỏ thành pill"

- GradeReportModal, CurriculumMapModal, NeuralDeviceNetworkModal,
  MicroMacroLensModal: thêm nút thu nhỏ → pill neo góc phải-trên (Z3),
  bấm để mở lại. Modal chặn (đồng ý camera, Socrates đang hỏi, lỗi tải)
  giữ nguyên toàn màn hình.

### 6.9 Tia neural khi đang thao tác → mờ, không tắt

- Khi kéo vật: tia mờ 50% (vẫn thấy hướng gợi ý, không rối mắt). Khi bí:
  tia sáng lại 100% + hint hiện (§4.2).

---

## 7. Phân việc triển khai (3 bước nhỏ)

### Bước 1 — Nền tảng: trạng thái người dùng + pill hướng dẫn + nút ẩn tất cả

**Việc:**
- Thêm `OverlayState` (trạng thái: `idle | dragging | stuck | reading | measuring |
  done-step`) + hàng đợi Z2, đặt trong `src/components/layout/` (file mới,
  ví dụ `OverlayStack.tsx` + `useUserActivityState.ts` — dùng state sẵn có:
  `dragStateRef`, `pendingWireConnection`, `guidePilot` fail-count,
  `showDeviceControlModal`, kính lúp).
- `GuideNextActionCard.tsx`: thêm biến thể pill 1 dòng (collapsed) + tự
  thu/mở theo trạng thái (§6.1); nút "Ẩn tất cả chú thích" + phím tắt `H`,
  lưu `localStorage` key `ol3d_annotations_v1`.
- `LabViewport3D.tsx:12497–12518` (vùng thẻ hướng dẫn) + `:12351–12535`
  (các pill giữa-trên): nối vào hàng đợi Z2 thay vì render rời rạc.

**Kiểm chứng:**
- Test logic (mới, `scripts/verify-vong19-layout.ts`): state machine chuyển
  đúng (kéo → `dragging`; 3 fail → `stuck`; mở modal thiết bị → `reading`);
  hàng đợi Z2 ưu tiên đúng (lỗi > wire > dock > Eureka > toast);
  pill hướng dẫn chỉ có 1 dòng ở trạng thái mặc định; lựa chọn ẩn ghi
  `localStorage` và khôi phục sau reload.
- Kiểm bằng mắt sau merge: kéo vật → thẻ hướng dẫn thu thành pill, không che
  giữa khung; bí 3 lần → hint tự mở.

### Bước 2 — Dọn các góc: toast, xAPI, camera, một cột — một mở rộng

**Việc:**
- `App.tsx:6908` (toast): dời vào Z2, tối đa 2, 4 s/8 s theo mức độ.
- `XapiPanel.tsx:168`: mặc định chip 32 px (Z5), bấm để mở; nhớ trạng thái.
- `HandCameraPanel.tsx:191`: thêm nút thu gọn → mini preview 96×72 px.
- `NeuralSynapseIntroPanel.tsx:145` + `LabViewport3D.tsx:11463–11474`
  (scene summary) + `:16035` (telemetry GV) + `:16106` (kính lúp): áp quy
  tắc một cột — một mở rộng (§4.3), các panel còn lại thành pill.

**Kiểm chứng:**
- Test logic: toast không bao giờ render cùng góc với panel camera (assert vị
  trí/vùng khác nhau); chip xAPI mặc định thu gọn; mở panel Neural → thẻ
  hướng dẫn ở dạng pill (assert không có 2 panel mở rộng cùng cột trái).
- Kiểm bằng mắt sau merge: bật camera + gây toast → không đè nhau; mở panel
  Neural khi đang làm WF-12 → thẻ hướng dẫn thu lại, không đè.

### Bước 3 — Nhãn trong cảnh + mobile bottom sheet + modal thu nhỏ

**Việc:**
- `LabViewport3D.tsx:3861–3960` (tính `projectedLabels`): áp cap 6 nhãn theo
  thứ tự ưu tiên §6.5; mờ nhãn khi đang kéo; tắt nhãn không đo khi kính lúp mở.
- `StudentGuidedStepPanel.tsx:145`: mobile → bottom sheet 45%/85%/48 px.
- `GradeReportModal` / `CurriculumMapModal` / `NeuralDeviceNetworkModal` /
  `MicroMacroLensModal`: thêm nút thu nhỏ thành pill (Z3).
- `LabViewport3D.tsx:11010` (tia): mờ 50% khi kéo, sáng lại khi bí.

**Kiểm chứng:**
- Test logic: với 11 thiết bị trên bàn, `projectedLabels` ≤ 6; thiết bị chọn
  và đồng hồ số luôn trong 6 nhãn; khi kính lúp mở chỉ còn nhãn vật đang đo.
- Kiểm bằng mắt sau merge (desktop + mobile < 1024 px): đặt 11 thiết bị →
  cảnh gọn, không còn 11 chip; mở hướng dẫn trên mobile → vẫn thấy phòng thí
  nghiệm phía trên bottom sheet.

**Sau mỗi bước:** `npx tsc --noEmit` exit 0; `npm run build` exit 0; chạy toàn
bộ script verify (kỳ vọng 56/56 exit 0, battery ≥ 2.090 PASS); chunk chính
vẫn dưới trần 1.048.576 B (hiện 969.909 B sau Vòng 18 — còn biên 78.667 B;
`OverlayStack` là code nhẹ, không lazy chunk mới; nếu vượt biên thì tách
`GradeReportModal`/`CurriculumMapModal` đã lazy sẵn, không thêm chunk).

---

## 8. Tiêu chí chấp nhận (checklist cuối vòng)

- [ ] Đang kéo/vặn/nối dây: vùng trung tâm Z0 trống — không panel nào che
      giữa khung (kiểm bằng mắt).
- [ ] Không bao giờ có 2 panel mở rộng trong cùng một cột (trái/phải/đáy).
- [ ] Toast tối đa 2, tự tắt ≤ 4 s (thông tin) / 8 s (lỗi), không đè panel camera.
- [ ] Nhãn số đọc trong cảnh ≤ 6; 11 thiết bị trên bàn không còn rối.
- [ ] Mobile: mở hướng dẫn vẫn thấy phòng thí nghiệm (bottom sheet, không
      che toàn màn hình).
- [ ] "Ẩn tất cả chú thích" + phím `H` hoạt động; lựa chọn ghi nhớ qua reload.
- [ ] Hint chỉ hiện khi bí (≥ 3 fail / ≥ 30 s) — không đổi ngưỡng
      (`guidePilot.ts:40–44`).
- [ ] `aria-live`/`role="status"` của toast và thẻ hướng dẫn còn nguyên (WCAG);
      nút thu/mở có `aria-expanded`, `:focus-visible` còn.
- [ ] tsc 0, build 0, 56/56 script verify exit 0, chunk chính < 1.048.576 B.

## 9. Rủi ro & điều không làm

- **Không đổi z-index toàn cục bừa bãi:** dùng một thang z thống nhất cho Z0–Z8
  (ghi trong `OverlayStack.tsx`), không sửa lẻ từng `z-30`/`z-50` khắp nơi —
  tránh vỡ thứ tự modal (Socrates, đồng ý camera phải luôn trên cùng).
- **Không đổi logic guard/khoa học:** chỉ đổi hiện/ẩn và số lượng hiển thị.
- **Không thêm telemetry theo dõi người dùng mới:** trạng thái trong §4.2 chỉ
  dùng state sẵn có trong app (kéo, fail-count, modal mở) — không ghi hành vi
  ra ngoài, đúng chính sách dữ liệu Vòng 15.
- **Rủi ro:** pill 1 dòng có thể làm người mới không thấy hướng dẫn → giảm
  thiểu bằng pulse nhẹ khi rảnh 5–10 s (§4.2) và nút mở rộng rõ ràng; kiểm
  bằng mắt sau merge sẽ quyết định có giữ pulse hay không.
- **Ngoài phạm vi vòng này:** sắp xếp lại bố cục 6 vùng chế độ học sinh
  (A–F) và đổi vị trí TopNavBar — chỉ dọn lớp phủ, không tái cấu trúc trang.
