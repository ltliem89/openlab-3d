# Vòng 6 — Chuẩn quốc tế: WCAG 2.2 AA, SI/GUM, xAPI, hiệu năng

Ngày: 2026-11-26. Nhánh: `feature/vong6-intl-wcag-xapi-gum-perf` (xếp chồng Vòng 1–5).
Trạng thái: xong (A), (B), (C), (D) — trừ 1 mục tiêu hiệu năng chưa đạt (xem §D).

## (A) WCAG 2.2 AA — việc 1–5

1. **Di chuyển bằng phím (2.5.7):** vật đang chọn di chuyển bằng mũi tên 1 cm (Shift = 10 cm), PageUp/PageDown nâng/hạ 1 cm, Enter đặt xuống bàn; tái dùng `handleUpdateInstanceTransform` (cùng guard/reconcile như kéo chuột), clamp vào bàn ±1,15 m / ±0,435 m, cao tối đa 0,35 m. Phím tắt cũ Alt+N, Ctrl+S, Ctrl+O giữ nguyên. Hướng dẫn phím ghi trong card chỉ dẫn.
2. **Chỉ báo focus (2.4.7):** CSS toàn cục `:focus-visible { outline: 3px solid #38BDF8; outline-offset: 2px }` trong `src/index.css`; đã xóa 3 `focus:outline-none` trong TopNavBar.
3. **Skip link (2.4.1):** link "Bỏ qua tới phòng thí nghiệm" đầu App, `id="main-viewport"` trên cả 2 `<main>` (chế độ học sinh/giáo viên, chỉ 1 cái render tại một thời điểm), CSS chỉ hiện khi focus.
4. **Tên nút (4.1.2):** rà soát 47 nút TopNavBar + toolbar viewport — tất cả nút TopNavBar đã có chữ hiển thị hoặc aria-label/title; chỉ 1 nút chỉ có icon (fullscreen, Minimize2/Maximize2) đã thêm `aria-label` tiếng Việt.
5. **Tương phản (1.4.3):** `#6B7F99` (chỉ 3,9:1 trên nền tối — dưới chuẩn) → `#94A3B8` trong HandCameraPanel; `text-slate-500` → `text-slate-400` trong InspectorPanel (15 chỗ). Script `verify-vong6-intl.ts` tính tỉ lệ WCAG thật: các cặp đã sửa đều ≥ 4,5:1.
6. **Toast:** `notify()` trước đây không có `role`/`aria-live` — đã thêm `role="status" aria-live="polite"` vào toast trong App.tsx.

**Không làm trong vòng này:** việc 7 mô tả cảnh, việc 10 i18n đầy đủ — ghi chú để vòng sau.

## (C) SI/GUM — 3 số đo thí điểm

- Helper `src/core-physics/measurementDisplay.ts`: `formatWithUncertainty(q)` → "123,45 ± 0,03 g (k = 2)", số thập phân theo ĐCNN, U95 làm tròn **lên** tới 1 ĐCNN; thiếu uncertainty → "± chưa rõ", không bịa.
- U95 tính bằng `IsoGUMMetrologyEngine.evaluateMeasurement` từ entry TT38 (không tính lại tay).
- **Cân BAL:** ± 0,03 g (U95 thô 0,0238 → làm tròn lên theo ĐCNN 0,01). Lưu ý: đề bài ghi "± 0,02 g" — đó là sai số dụng cụ, không phải U95; giữ theo quy tắc làm tròn lên.
- **Ống đong CYL:** "90 ± 1 ml" (ĐCNN 1 ml → 0 chữ số thập phân theo quy tắc; "90,0" là cách hiển thị cũ).
- **Vôn kế VOL/DMM:** ± 0,03 V (sai số dụng cụ 0,02 V đã có trong TT38 `DIGITAL_MULTIMETER_DMM`, bổ sung vào catalog; fallback "± chưa rõ" vẫn có trong helper).
- Hiển thị ở cả 2 nơi: badge "± U95" trong viewport (`computeLiveEquipmentReadout`) và dòng "Độ không đảm bảo" trong DeviceControlInspector (tái dùng `renderQuantityRow`).
- **leastCount audit (51 asset):** 28 asset thiếu `leastCount` thì chỉ 2 là thiết bị đo (MAG 1x, MIC 300x — `status: 'reported'`, cần phòng lab xác nhận); 26 asset còn lại là dụng cụ/vật mẫu không đo nên **không** thêm ĐCNN giả; 8 asset ghi rõ `measuredQuantity: 'none'`; DMM/VOL bổ sung `uncertainty: 0,02 V` từ TT38. Tổng 12 asset đã sửa. Sau sửa: mọi asset đo lường đều có `leastCount`, mọi asset không đo đều có `isMeasuringInstrument: false`.
- **Không làm:** lan truyền GUM qua công thức tính gián tiếp (ρ = m/V) — để vòng sau.

## (B) xAPI — chỉ emitter + outbox (INT-30 bước 1)

- `src/packaging/xapiEmitter.ts`: `labEventToXapiStatement` tái dùng `createXApiStatement` làm lõi. Verb: PASS → completed (score = bước đã pass / tổng bước tính từ log), FAIL → attempted (success=false, `reasonVi` vào extensions `http://openlab.edu.vn/extensions/fail-reason`), HINT → experienced, SESSION_INIT → initialized, ENV_VAR_CHANGE → interacted; SIM_CLOCK/COORD_INSPECT không phát. Object `http://openlab.edu.vn/activities/{workflowId}/step-{n}`; timestamp lấy `realTimestampUtc` của log.
- Actor nhập 1 lần trong panel, lưu `ol3d_xapi_actor_v1`, có nút xóa; thiếu actor thì không phát, sự kiện xếp hàng chờ (`ol3d_xapi_pending_v1`) và tự chuyển khi có actor. UI ghi rõ tên/email chỉ dùng để ghi xAPI.
- Outbox `ol3d_xapi_outbox_v1`, tối đa 500 statement (FIFO — test enqueue 505 còn 500); panel có "Xuất file JSON" + "Xóa"; cấu hình LRS (URL + Basic Auth token) mặc định trống, chỉ khi điền đủ mới có nút "Gửi tới LRS" (POST từng statement, ghi trạng thái đã gửi/không gửi). Token chỉ giữ trong phiên nhập, không lưu localStorage, không log ra console. Emitter nối vào `appendLabEventLog` duy nhất trong LabViewport3D.
- `submitGradePassback(score 0–100, workflowId)` là stub, trả `not-configured`, chưa gọi đâu. Nhà trường cần cung cấp trước khi làm LTI thật: issuer, client_id, deployment_id, JWKS URL, lineitem URL.
- **Không làm:** LTI 1.3, cmi5, QTI, đóng gói SCORM zip.

## (D) Hiệu năng

- `vite.config.ts`: `manualChunks` tách three / katex / @mediapipe/tasks-vision thành chunk riêng.
- `React.lazy`: 3 modal nặng (NeuralDeviceNetworkModal, MicroscopeSimulationModal, StudentVideoGuideModal) + LabViewport3D + 3 panel lớn (AssetExplorerPanel, InspectorPanel, BottomWorkspaceTray), có Suspense fallback.
- **Kích thước thật (build 26/11/2026): chunk chính 1.253.097 byte ≈ 1.224 KB (1,19 MiB) — MỤC TIÊU < 1 MB CHƯA ĐẠT.** Tiến trình: 2.009.238 byte (chỉ manualChunks) → 1.585.328 (lazy viewport) → 1.253.097 (lazy 3 panel). Còn lại trong chunk chính là App + catalog 51 asset + registry module HTML + engine nơ-ron + solver — cần tách ở tầng route (lazy theo chế độ học sinh/giáo viên, tách catalog) ở vòng sau, không làm vội trong vòng này vì rủi ro vỡ UI.
- HUD FPS ẩn: `?perf=1` hiện FPS trung bình + ms/khung + draw call + triangles (ghi từ `renderer.info.render` mỗi frame).
- Vòng đun/khuấy/thoát hơi: vòng đun chỉ chạy khi có đèn cháy (`if (!hasLitBurner) return`); vòng khuấy/thoát hơi trả `prev` khi không đổi nên không reconcile khi rỗi; khi đun tích cực tối đa ~2,2 reconcile/giây (1 tick 450 ms) rồi dừng khi đạt 100 °C.
- Lưu project: ước lượng kích thước JSON trước khi ghi; > 4 MB thì ném lỗi "Bộ nhớ trình duyệt đầy — hãy xuất file ra ngoài" và modal hiện lỗi thay vì giả vờ đã lưu.
- Ảnh custom: nén trước khi lưu, giới hạn 200 KB/ảnh (`compressPhotoDataUrl`, WebP, tối đa 1024 px); đường 240×240 sẵn có vốn đã nhỏ.
- KaTeX: build vẫn ship cả woff2 (19 file) lẫn woff/ttf — Vite copy toàn bộ font trong `katex.min.css`; muốn chỉ giữ woff2 cần ghi đè CSS, để vòng sau (tổng font nhỏ, không ưu tiên).
- `dist/hand-tracking` không nhân đôi khi build lặp: build 2 lần liên tiếp vẫn đúng 5 file (26 MB).

## Kiểm định Vòng 6 (chạy local 26/11/2026, tự chạy lại)

- `npx tsc --noEmit`: exit 0. `npm run build`: exit 0.
- `scripts/verify-vong6-intl.ts`: **33 PASSED, 1 FAILED** — 1 fail duy nhất là chunk chính 1.224 KB > 1.024 KB (ghi rõ kích thước thật, xem §D).
- `scripts/verify-vong6-xapi-gum.ts`: **60 PASSED, 0 FAILED**.
- `verify-all-15-workflows.ts`: 77 PASSED. `verify-wf07-wf08-guards.ts`: 27 PASSED. `verify-wf09-wf15-guards.ts`: 71 PASSED. `verify-hand-tracking.ts`: 31 PASSED. `verify-vong4-guards.ts`: 96 PASSED. `verify-vong5-guide-gravity.ts`: 62 PASSED. Dev server HTTP 200.

## Giới hạn đã biết

- Chunk chính 1,19 MiB, chưa đạt < 1 MB (xem §D).
- Chưa kiểm định trên UI thật / tay thật / LRS thật: badge U95, panel xAPI, gửi LRS, HUD FPS, di chuyển bằng phím chỉ kiểm bằng test logic + tsc/build; chưa mở trình duyệt, chưa POST tới LRS thật (không có LRS).
- LTI 1.3, cmi5, QTI, SCORM zip, lan truyền GUM gián tiếp, mô tả cảnh, i18n đầy đủ — để vòng sau.
