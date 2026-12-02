# Bảng tổng giả định lab — OpenLab 3D (file chủ)

**Ngày tạo:** 2026-11-28 · **Vòng tạo:** V43 (solver, quyết định Hội đồng Phiên 12 §3 mục C; đổi số V42 → V43 theo Phiên 11 §7.1) · **Trạng thái: 33 mục, 0 mục đã xác nhận** · **Phạm vi:** tầng logic (local, chưa lên web) — mọi giả định dưới đây đều cần lab/trường xác nhận bằng đo thật trước khi dùng làm căn cứ chấm chính thức.

## 0. Đính chính số đếm (quan trọng — đọc trước khi trích dẫn)

Biên bản Phiên 12 (và Phiên 09 §2 #8) ghi bảng tổng có **34 mục ("32 + #32 + #33")** — đếm lại từ bảng nguồn cho thấy con số đó **đếm trùng #32**: bảng Phiên 05 §9 có đúng **32 hàng (#1–#31 + #32 SWT-0001)** — Phiên 07 tự ghi rõ "(31 mục + #32)" = 32; V38 thêm **#33** (nồng độ mẫu WF-15 0,1 M). Không vòng nào từ V36 tới V42 thêm giả định lab mới (V36: không; V37: vòng doc; V39: không; V40: "V40 không thêm giả định lab mới"; V41: không). Vậy tổng kiểm chứng được là **32 + #33 = 33 mục, không phải 34**. Bảng này liệt kê đủ **33 mục** và **không bịa thêm mục thứ 34**. Các biên bản hội đồng ghi "34" giữ nguyên (biên bản lịch sử, đúng lúc viết theo cách đếm cũ); mọi trích dẫn từ nay dùng **33**.

## 1. Giới hạn fallback water/custom (V43 — đọc cùng solver)

Solver phân loại độ mạnh theo **bản chất chất** (`sampleKind`) từ V43: hcl → `acid_strong`; ch3cooh/vinegar/lemon → `acid_weak`; naoh/limewater → `base_strong`; soap → `base_weak`. Hai loại `water`/`custom` **không có bản chất chất để phân loại** nên vẫn dùng fallback theo pH như trước V43 (neutral 6,8–7,2). **Nhãn fallback theo pH KHÔNG phải "độ mạnh của chất"** — ví dụ: nước có `phSetting = 2` vẫn bị gán `acid_strong`; `custom` có `phSetting = 12` vẫn bị gán `base_strong`. Đây là giới hạn đã biết của fallback, không phải lỗi phân loại: muốn nhãn đúng bản chất, mẫu phải có `sampleKind` cụ thể. Màu giấy quỳ không bị ảnh hưởng (quỳ đổi màu theo [H+], không theo bản chất chất) nên vẫn tính theo pH thật.

## 2. Nhãn "giả định — cần xác nhận" cho 4 preset pH cố định (V43)

4 preset pH trong solver là số cứng trong code, **không có nguồn lab**, đều mang nhãn **"giả định — cần xác nhận"**:

| Preset | Giá trị trong code | Vị trí |
|---|---|---|
| lemon (nước chanh) | pH 2,40 (`hydrogenIonM = 3,98e-3`) | `ChemicalSolutionSolver.ts` nhánh `lemon` |
| soap (nước xà phòng) | pH 9,50 (`hydrogenIonM = 3,16e-10`) | `ChemicalSolutionSolver.ts` nhánh `soap` |
| limewater (nước vôi trong) | pH 12,00 (`hydrogenIonM = 1,0e-12`) | `ChemicalSolutionSolver.ts` nhánh `limewater` |
| vinegar (giấm pha loãng 0,1 M) | pH 2,88 (Ka 1,75e-5, C = 0,10 M) | `ChemicalSolutionSolver.ts` nhánh `ch3cooh`/`vinegar` (CM-12-S-1) |

Ghi chú limewater: pH 12,00 **thấp hơn nước vôi bão hòa tính lại ~12,66 khoảng 0,4–0,7** — cần lab đo pH nước vôi trong thật (pha theo đúng hướng dẫn SGK) để chốt số.

## 3. Bảng tổng 33 mục (0/33 đã xác nhận)

Mức ảnh hưởng tới **kết quả chấm**: **Cao** = làm sai điểm/số đo học sinh nhận; **Trung bình** = làm lệch số hiển thị nhưng guard vẫn phân biệt đúng/sai; **Thấp** = chỉ ảnh hưởng hiển thị/phụ. Nguồn "Bảng Phiên 05 §9" = `docs/implementation/hoi-dong/PHIEN_05/02-chuyen-mon.md` §9 (32 hàng #1–#32); #33 từ doc V38 §3 mục 8.

| # | Giả định | Vị trí | Ảnh hưởng tới chấm | Cần lab xác nhận cái gì |
|---|---|---|---|---|
| 1 | Điện trở bóng đèn SOC = 12 Ω | `src/domain/types.ts:385`; `AssemblySystem.ts:1826` | **Cao** | Điện trở bóng thật ở điện áp làm việc (bóng vonfram: R nguội chỉ ~1–2 Ω) |
| 2 | R_A (ampe kế) = 0,01 Ω | `AssemblySystem.ts:846–847` | Trung bình | R trong của ampe kế thật (thang 10 A) |
| 3 | R_V (vôn kế) = 10 MΩ | `AssemblySystem.ts:849` | Thấp | R vào của vôn kế/đồng hồ vạn năng thật |
| 4 | Ngưỡng đèn sáng 2,5 V | `CircuitSolver.ts:15`; `AssemblySystem.ts:766` | **Cao** — quyết định pass/fail WF-13 b.1/b.3 | Điện áp bắt đầu thấy sáng của bóng thật + độ sáng theo U (nên thay bằng đường cong sáng liên tục) |
| 5 | Khối lượng GRD (kiềng + lưới) = 180 g | `mockCatalog.ts:3842` | Thấp | Cân kiềng + lưới thật |
| 6 | Trụ nhôm SLD: 66,25 g / 24,54 cm³ / ρ = 2,70 g/cm³ | `mockCatalog.ts:~596–598` | **Cao** — quyết định pass/fail WF-09 b.2/b.3 | Cân + đo thể tích trụ thật; ρ nhôm 2,70 đúng lý thuyết nhưng số đo mẫu phải đo thật |
| 7 | Cốc BKR: 96 g (đề WF-01 ghi m_bì ≈ 85,0 g) | `mockCatalog.ts:~213`; WF-01 b.2 | Trung bình | Cân cốc 250 ml thật; thống nhất một số |
| 8 | Khối lượng/kích thước danh nghĩa 10 asset Vòng 4 (NAC, STR, TWG-0001/0002, TUB, LIT, FLK, OVF 112 g, PHM 285 g, …) | `ASSETS_VONG4_C18_C19.md:48–49`; `mockCatalog.ts` | Trung bình | Cân + đo kích thước từng asset thật |
| 9 | r_sys = +1 (sai số hệ thống tương quan hoàn toàn giữa các lần đọc cùng dụng cụ) | `IsoGUMMetrologyEngine.ts:~516–531, ~658–680, ~932–936` | Trung bình | Đo lặp bằng cùng dụng cụ để ước lượng tương quan sai số hệ thống thật |
| 10 | Sai số hệ thống đĩa chia độ 360° = 0 | `IsoGUMMetrologyEngine.ts` (PROTRACTOR_360: instrumentalError 0) | Trung bình | Kiểm tra đĩa thật (vạch có đều không, tâm có lệch không) |
| 11 | Công suất lửa đèn cồn P ≈ 350 W | `ExperimentWorkflows.ts:1099` | **Cao** — mâu thuẫn với tốc độ đun sim (~1.395 W hiệu dụng) | Đo công suất hữu ích thật (đun 100 ml nước, đo thời gian sôi) |
| 12 | Tốc độ đun +1,5 °C/0,45 s; sôi ở đúng 100 °C | `src/App.tsx` (vòng đun) | **Cao** | Thời gian đun sôi 100 ml nước thật bằng đèn cồn + lưới; nhiệt độ sôi theo áp suất địa phương |
| 13 | Tốc độ thoát hơi: có lá 0,4 ml/phút, không lá 0,02 ml/phút (mô phỏng) | `src/App.tsx` (vòng thoát hơi) | Trung bình | Đo tốc độ thoát hơi thật của cành có lá/không lá dưới đèn 30 phút |
| 14 | Ngưỡng vỡ ống đong: 50 g / rơi 10 cm | `CognitiveNeuralEngine.ts:227–228` | Thấp | Thử nghiệm va chạm thật hoặc ghi rõ "ngưỡng sư phạm, không phải ngưỡng vật lý" |
| 15 | Khuấy 10 s là đủ (WF-10 b.3) | `ExperimentWorkflows.ts` WF-10 b.3 | Trung bình | Thời gian khuấy tan hết 10 g NaCl trong 90 ml nước thật |
| 16 | Chiết suất thủy tinh n = 1,50 (danh nghĩa) | `ExperimentWorkflows.ts` WF-07 b.2/b.3 | Thấp | Đo n của bản bán nguyệt thật (hoặc ghi "danh nghĩa") |
| 17 | Khối lượng riêng nước = 1,00 g/ml ở 20 °C (WF-01 b.4, WF-09, WF-10) | Nhiều guard (ml ↔ g) | Thấp | Không cần đo lại; chỉ cần ghi rõ giả định trong reason |
| 18 | Nguồn PSU thật "chỉ có 4 nấc 3/6/9/12 V" | `ExperimentWorkflows.ts` WF-12 b.3 instruction | Thấp | Kiểm tra nguồn DC thật trong phòng lab |
| 19 | Dấu chiều xoay tay HAND_ROTATE_SIGN = −1 | `src/hand-tracking/handMath.ts:1449` | Trung bình | Kiểm bằng tay thật sau merge (đổi 1 hằng số nếu ngược) |
| 20 | Các hằng số mapping tay (log 0,63; vùng chết 0,05; nhảy cỡ 25%/khung; \|n_z\| ≥ 0,5; tỉ lệ [0,4, 2,5]; ổn định 5%; 3 khung mở lại; s_ref mặc định 0,19×videoWidth) | `src/hand-tracking/handMath.ts` (GĐ1/GĐ2) | Thấp (về chuyên môn) | Hiệu chỉnh bằng tay thật nhiều cỡ tay (học sinh lớp 6–9 tay nhỏ hơn người lớn) |
| 21 | ĐCNN sim đồng hồ 0,45 s; ĐCNN ray quang 1 cm; vạch đĩa 5° | `IsoGUMMetrologyEngine.ts` TT38 (SIM_DIGITAL_STOPWATCH, OPTICAL_BENCH_RAIL_100CM, PROTRACTOR_360) | Trung bình | Đo/đối chiếu dụng cụ thật trong phòng lab |
| 22 | Điện trở mẫu RES = 10 Ω; biến trở 0–20 Ω | `mockCatalog.ts:3641–3652` (RES), `:3716–3727` (RHE) | Thấp | Đo điện trở thật bằng đồng hồ vạn năng |
| 23 | Khoảng cách cổng quang s = 0,50 m; máng + cổng quang tồn tại trong app | `ExperimentWorkflows.ts:375–401` (WF-04) | **Cao** — b.1 không bao giờ pass trong app thật | Bổ sung asset máng + 2 cổng quang thật hoặc đổi đề bài; s = 0,50 m nay ghi rõ là "giả định theo đề bài" (V34) — còn mở: đối chiếu SGK KHTN 7 Bài 9 để xác nhận 0,50 m có đúng đề bài không |
| 24 | Công tắc K và ampe kế rời tồn tại trong app (WF-05) | `ExperimentWorkflows.ts:489–573` (WF-05) | **Cao** — b.2/b.4 không bao giờ pass trong app thật | Ampe/vôn kế rời đã có (AMP-0001/VOL-0001/DMM-0001); V35 đã tạo công tắc kèm cơ chế đóng/mở (SWT-0001) — còn mở: xác nhận số danh nghĩa của công tắc (xem #32) |
| 25 | Vòng 31: verdict lưới tay dùng cùng ngưỡng snap chuột (XZ < 5 cm, y = 0,093 m) + điểm đáp dự đoán = điểm buông + releaseDrift | `src/three-runtime/gauzeSnap.ts`; `src/hand-tracking/handSession.ts` | Thấp | Kiểm bằng tay thật sau merge: snap 5 cm có vừa tay không; buông thấp hơn mặt lưới thì cốc "nhảy lên" 0,093 m có giật không |
| 26 | Module PHM (và 20 module khác) được nạp qua fetch `/libraries3DLab/library-index.json` lúc khởi động | `HtmlEquipmentModuleRegistry.ts:592–608, :695–750` | Trung bình | Xác nhận bản deploy phục vụ đủ thư mục `public/libraries3DLab`; thêm báo lỗi khi fetch thất bại |
| 27 | Công thức thị sai meniscus ΔV = πR³tanθ với R = 13,5 mm | `src/domain/cognitiveTopology.ts` (`meniscus_parallax`) | Thấp — chỉ nằm trong gợi ý Socratic, không quyết định điểm bước | Xác nhận độ dày thành ống đong thật (~2,5 mm?) để chốt R |
| 28 | Nhiệt độ ngọn lửa đèn cồn 600–800 °C | `src/domain/cognitiveTopology.ts` (`microscope_near_fire`) | Thấp | Đối chiếu tài liệu an toàn lab (ngọn lửa cồn thường được ghi ~800 °C trở lên ở vùng nóng nhất) |
| 29 | Mô hình nhiệt ETF trong `MultiPhysicsCouplingBus`: đốt điện 12 V / R = 2 Ω (~72 W), 150 g nước, hiệu suất 0,88, nhiệt dung cốc 80 J/K, bán kính cốc 35 mm, h = 18 W/(m²·K) | `src/core-physics/MultiPhysicsCouplingBus.ts:152–161` (hằng số), `:383–410` (đạo hàm nhiệt) | Trung bình — không sai điểm trực tiếp (guard WF-11 đọc vòng App), nhưng là bộ giả định thứ hai cho cùng hiện tượng "đun nước" | Xác nhận hoặc ghi rõ: mô hình ETF phục vụ thí nghiệm nào (đốt điện, không phải WF-11); nếu dùng cho WF-11 thì thống nhất với vòng App (100 ml, đèn cồn) |
| 30 | Đường kính viên bi SPH-0001: summary ghi Ø28 mm, dimensions ghi Ø20 mm ('verified'), boundingBox 0,020 m | `src/data/mockCatalog.ts:640–665` (SPH-0001) | Thấp — đường kính bi không đi vào v = s/Δt; chỉ ảnh hưởng hiển thị | Đo viên bi thép thật (Ø20 mm hay Ø28 mm); summary đã sửa thành Ø20 mm (V34, `:643`) — còn mở: đo viên bi thật để xác nhận Ø20 mm |
| 31 | ĐCNN đồng hồ STW-0001: catalog `measurementMetadata.leastCount` ghi 0,01 s 'verified', ĐCNN sim là 0,45 s | `src/data/mockCatalog.ts:3015–3035` (STW-0001) vs `src/core-physics/IsoGUMMetrologyEngine.ts:164–171` (SIM_DIGITAL_STOPWATCH 0,45 s) | Trung bình — guard hiện dùng entry GUM nên chưa sai điểm; bẫy cho code/vòng sau đọc `leastCount` từ catalog | `leastCount` nay có notes "Độ phân giải phần cứng thật; độ phân giải trong mô phỏng là 0,45 s/tick" (`mockCatalog.ts:3020`, V34) — còn mở: 0,01 s là **giả định theo mã thiết bị TT38 — cần xác nhận** (đo/đối chiếu đồng hồ bấm giây thật); entry `DIGITAL_STOPWATCH_001S` (`IsoGUMMetrologyEngine.ts:156–162`) không có trường `status` và không có biên bản đo thật đi kèm |
| 32 | Công tắc K (khóa đóng ngắt) cho WF-05: kích thước, khối lượng, kiểu tác động (gạt/bấm/vặn), điện trở tiếp xúc, dòng định mức | Chưa có asset trước V35 — V35 tạo mới `OL3D-EQP-SWT-0001`, archetype `'switch-spst'` | Trung bình — kích thước sai thì model/terminal lệch vị trí nối dây; điện trở tiếp xúc sai thì U/I bước 2 lệch | Đo/kiểm tra công tắc thật trong phòng lab (hoặc ghi rõ "danh nghĩa" nếu trường chưa có công tắc rời và dùng công tắc trên hộp pin/nguồn thay thế) |
| 33 | Nồng độ mẫu WF-15 0,1 M — cần lab xác nhận | `ExperimentWorkflows.ts` WF-15 description/instruction (V38) | Trung bình — pH preset 2,90 của mẫu CH₃COOH tính từ Ka, không phải số đo lab | Đo/đối chiếu nồng độ mẫu axit axetic thật trong phòng lab (chuỗi "0,1 M" chưa từng xuất hiện trong code/UI trước V38; V38 chỉ ghi theo tính toán từ Ka 1,75×10⁻⁵, C = 0,1 M → pH ≈ 2,88) |

## 4. Quy ước cập nhật

- File này là **file chủ duy nhất** cho bảng giả định lab từ V43 trở đi — các phiên sau cập nhật trạng thái ở đây, không cộng dồn bằng trí nhớ biên bản (cùng quy ước với bảng "chưa đo" ở ma trận từ V39).
- Một mục chỉ được đánh "đã xác nhận" khi có **biên bản đo/đối chiếu thật** (ngày, người đo, dụng cụ, số đo) — không xác nhận bằng suy luận hay trích SGK.
- Vòng nào thêm giả định lab mới thì thêm hàng mới vào bảng này trong cùng vòng (số tiếp theo #34, #35, …) và cập nhật số đếm ở tiêu đề + §0.
