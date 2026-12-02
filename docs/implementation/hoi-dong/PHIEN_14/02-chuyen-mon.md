# PHIÊN 14 — BÁO CÁO AI CHUYÊN MÔN (vật lý, sư phạm, chương trình)

**Ngày:** 2026-11-28 · **Trạng thái hệ thống lúc đánh giá:** Vòng 44 (PHM: test runtime + hiện cảnh báo khi fetch thư viện lỗi) vừa CHỐT KIỂM CHỨNG XONG (parent kiểm chứng độc lập 2026-11-28 ~06:58): script V44 66/0, V43 chạy lại 85/0, tsc 0, build 0, chunk chính 1.003.475 B, battery 79/79 script exit 0, i18n 260/0/1, trigger KHÔNG kích hoạt. Vòng 45 (toast xoay A3 + KT-12-S-1) đã chốt ở Phiên 13 §2.2, chưa triển khai. Thiết kế Vòng 42 đã có (`docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md`, 678 dòng, xong 2026-11-28 ~05:12) — V42 đủ điều kiện, quay lại ngay sau V45. Bảng tổng giả định lab 33 mục, 0 đã xác nhận; bảng "chưa đo" 46/46, 0 đã đo.

**Phạm vi đọc độc lập của báo cáo này:** điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` (§1.2 vai trò Chuyên môn, §2 quy trình, §3 điều kiện dừng); doc V44 `docs/implementation/INTL_VONG44_PHM.md` (toàn bộ); biên bản Phiên 13 `docs/implementation/hoi-dong/PHIEN_13/05-dieu-hanh-quyet-dinh.md` (toàn bộ, gồm đặc tả V45 §2.2 và §2.3); thiết kế V42 `docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md` (toàn bộ, gồm §13 Q1–Q5); báo cáo chuyên môn Phiên 13 `docs/implementation/hoi-dong/PHIEN_13/02-chuyen-mon.md` (để kế thừa, không viết lại); bảng tổng giả định lab `docs/implementation/BANG_TONG_GIA_DINH_LAB.md` (đếm lại bằng grep: 33 hàng); ma trận `docs/implementation/MA_TRAN_WF_TAY.md` §4 (D-23–D-28, D-46). Đọc code thật để xác minh: banner V44 `src/components/student/ExperimentMetaStates.tsx:87–132`; guard WF-15 `src/experiments/ExperimentWorkflows.ts:1601–1606` (b.1) và `:1659–1660` (preset b.3); nhánh xoay `src/hand-tracking/handSession.ts:771–803`; lộ trình tay `docs/implementation/HAND_ROADMAP_IRONMAN.md` §6.7 + bảng G7. Mọi số liệu dưới đây đều đối chiếu bằng code/doc thật; số test/chunk/battery là số parent đã kiểm chứng — chuyên môn **không chạy lại battery** và **không bàn hiệu năng** (không thuộc vai Chuyên môn).

**Giới hạn ghi rõ:** báo cáo này KHÔNG làm lại chủ đề "đánh giá sâu thao tác nhận diện tay" dưới bất kỳ hình thức nào. Phản hồi tay thật của user (2026-11-28 ~05:26) và 4 quyết định thiết kế tay của user (2026-11-28 ~05:31) chỉ được xử lý ở góc vật lý/sư phạm như nhiệm vụ giao: các quyết định đã chốt thì hội đồng XẾP VÒNG triển khai, KHÔNG quyết lại cử chỉ.

## Kết luận chung

**V44 ĐÚNG về sư phạm ở mức cơ chế.** Banner cảnh báo lỗi nạp thư viện không làm sai lệch nội dung dạy học: nó chỉ báo "thiếu dụng cụ nào", không đổi guard, solver hay rubric (xác minh ở §1). Hai khiếm khuyết còn lại đều ở mức nên sửa, không phải nghiêm trọng: banner hiện mã nội bộ `assetId` thay vì tên tiếng Việt của dụng cụ (CM-14-S-1), và banner không nói bước học hiện tại có bị chặn không khi đúng dụng cụ của bước đó bị thiếu (CM-14-S-2).

**V45 cần sửa một dòng chữ trước khi triển khai.** Câu toast phác trong đặc tả Phiên 13 §2.2 — "vật này đang gắn trong bình, không xoay được" — nói ĐƯỢC CÁI GÌ (không xoay được) nhưng chưa nói VÌ SAO và chưa nói LÀM GÌ TIẾP THEO, trong khi tiêu chí D-46 đo đúng hai thứ đó: ≥ 8/10 học sinh nói được vì sao không xoay, hoặc tự buông vật con ra rồi xoay bình (CM-14-S-3). Sửa câu toast là sửa 1 dòng chữ, không đổi cơ chế chống spam đã chốt.

**4 quyết định thiết kế tay của user KHÔNG vi phạm nguyên tắc trung thực khoa học — với 3 điều kiện giữ.** (1) "Phóng to không gian" phải được triển khai đúng như nguyên tắc đã chốt: **phóng to KHUNG NHÌN (dolly camera), không scale vật** (lộ trình §6.7) — lời user nói "phóng to không gian" được hiểu là phóng to khung nhìn; mọi chữ trong UI phải viết "phóng to khung nhìn / nhìn gần hơn", không bao giờ viết "phóng to vật" (CM-14-G-2). (2) Xoay khung nhìn bằng đẩy/kéo 2 tay theo chiều sâu không làm sai lệch kích thước thật của vật — quay camera quanh bàn cũng giống học sinh đi vòng quanh bàn thật, vật vẫn đúng số đo; điều kiện là quỹ đạo quay giữ nguyên tỉ lệ (không dolly trong lúc quay) và có dấu hiệu nhìn thấy được cho biết KHUNG NHÌN đang xoay chứ không phải VẬT đang xoay (CM-14-G-3). (3) Tay ảo đi lên kệ/khu điều khiển không phá vỡ ranh giới vật lý của bàn — vì tay ảo là con trỏ, không phải bàn tay vật lý; bàn tay thật của học sinh vốn với được tới kệ và bảng điều khiển; điều kiện là VẬT vẫn tuân thủ trọng lực và vùng đặt hợp lệ, không bao giờ "bay" hay lơ lửng ngoài vùng (CM-14-G-4).

**Phán quyết Q1–Q5 của V42 (xem §4):** Q1 giữ mặc định thiết kế — KHÔNG chấm cực tính ampe kế ở b.2, kèm điều kiện bắt buộc: chữ hướng dẫn không được dạy "cắm chiều nào cũng được" như một sự thật vật lý (đó chỉ là giới hạn của mô phỏng, xem CM-14-S-9). Q2 giữ mặc định — chấp nhận mọi nấc PSU 3/6/9/12 V, tính kỳ vọng từ U thật. Q3 FAIL CỨNG s4f — nối tắt qua K là lỗi mắc dây thật, không được chỉ cảnh báo. Q4 giữ mặc định — thứ tự đoạn thiếu theo đúng thứ tự instruction, chờ xác nhận giáo viên (INT-11) mới đổi. Q5 giữ mặc định — fail s2c/s3c khi sai thang, thang Ω không chấm ở WF-05 b.2/b.3, kèm điều kiện: hint không được mời học sinh đo Ω trên mạch đang có điện (CM-14-S-10).

**S-17 vẫn MỞ, vẫn là nghiêm trọng duy nhất** — số học kiểm lại đúng như Phiên 13 (xem §5). Chuyên môn giữ phương án (a)+(c) với biến thể (a) = **loại b.1 khỏi mẫu số, chia lại trọng số 100/2**; quyết cuối vẫn cần user xác nhận đúng biến thể này.

**Bảng tổng hợp phát hiện Phiên 14 (Chuyên môn): 1 nghiêm trọng (kế thừa S-17) / 10 nên sửa (6 mới, 4 kế thừa) / 10 ghi chú.**

| Mức | Mã | Nội dung vắn tắt |
|---|---|---|
| Nghiêm trọng | CM-14-N-1 | S-17 vẫn MỞ (kế thừa) — bỏ qua b.1 = 0, thử rồi fail = 28,33; chênh 28,33 điểm/bài |
| Nên sửa | CM-14-S-1 | **MỚI:** banner V44 hiện mã nội bộ `assetId` ("Module STR"), không phải tên tiếng Việt của dụng cụ |
| Nên sửa | CM-14-S-2 | **MỚI:** banner V44 không nói bước học hiện tại có bị chặn không khi đúng dụng cụ của bước đó bị thiếu |
| Nên sửa | CM-14-S-3 | **MỚI:** câu toast V45 phác thảo thiếu VÌ SAO + LÀM GÌ TIẾP THEO — D-46 đo đúng hai thứ đó |
| Nên sửa | CM-14-S-4 | **MỚI:** chụm → cam ngay: một màu cam mang hai nghĩa ("đang cố cầm" vs "đã cầm") — học sinh tưởng đã cầm được vật |
| Nên sửa | CM-14-S-5 | **MỚI:** xòe 2 tay phóng to trong lúc đang cầm vật bị bỏ qua im lặng — cùng họ lỗi với chặn xoay im lặng |
| Nên sửa | CM-14-S-6 | Solver vẫn dormant: 0 consumer hiển thị, guard WF-15 b.1 vẫn tự phân loại bằng ngưỡng pH (kế thừa CM-13-S-3) |
| Nên sửa | CM-14-S-7 | WF-15: pH CH₃COOH ghi 2,90 nhưng solver tính 2,88 (kế thừa CM-13-S-4) |
| Nên sửa | CM-14-S-8 | WF-15 b.3 "~ 11" lệch 0,5 so với preset 11,50 (kế thừa CM-13-S-5) |
| Nên sửa | CM-14-S-9 | **MỚI (Q1):** không chấm cực tính thì phải ghi rõ đó là giới hạn mô phỏng, không dạy thành sự thật vật lý |
| Nên sửa | CM-14-S-10 | **MỚI (Q5):** hint sai thang không được mời đo Ω trên mạch đang có điện |
| Ghi chú | CM-14-G-1 | V44 xác minh không chạm guard/solver/rubric |
| Ghi chú | CM-14-G-2 | Nguyên tắc phóng to = dolly khung nhìn, không scale vật — giữ nguyên, ghi rõ chữ UI |
| Ghi chú | CM-14-G-3 | Xoay khung nhìn bằng đẩy/kéo chiều sâu: phối cảnh thật, không sai kích thước — cần dấu hiệu nhìn thấy được |
| Ghi chú | CM-14-G-4 | Tay ảo lên kệ/khu điều khiển: tay là con trỏ, được đi khắp khung camera; vật vẫn tuân trọng lực |
| Ghi chú | CM-14-G-5 | Khung camera lấy hết cỡ: không phát sinh vấn đề đồng ý camera mới (N-2 theo phiên không đổi) |
| Ghi chú | CM-14-G-6 | Thiết kế V42 trả lời xong CM-13-S-1/S-2; Q2/Q4 giữ mặc định chờ INT-11 |
| Ghi chú | CM-14-G-7 | Nấc PSU 3 V: U_bóng ≈ 2,997 V, biên mỏng 0,5 V trên ngưỡng sáng 2,5 V; R bóng 12 Ω vẫn là giả định #1 |
| Ghi chú | CM-14-G-8 | D-46 đo được sau V45 (cần thêm giao thức hỏi); D-23–D-28 phải chờ các vòng sửa cử chỉ |
| Ghi chú | CM-14-G-9 | Ghi chú kế thừa: limewater, xà phòng, chanh, `sampleKind` lạ, công thức √(Ka·C) |
| Ghi chú | CM-14-G-10 | Bảng giả định 33 mục đếm lại đúng; catalog map 6 hàng vẫn để vòng doc đầy đủ |

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)"** — S-17 vẫn mở; V45, V42 và backlog sau vẫn còn; 46/46 mục đo vẫn "Chưa đo".

---

## 1. V44 rà lại — banner cảnh báo có làm sai lệch nội dung dạy học không?

### 1.1 Xác minh "không chạm guard/solver/rubric" (xem CM-14-G-1)

Đọc thật doc V44 §6 (bảng đếm dòng chạm, 11 file) và §9 ("Không chạm: WF-05 b2, guard WF-15, solver, rubric, KT-04+KT-05, N-5b, cử chỉ kệ, tài liệu giáo viên") + đọc code banner. Các file V44 chạm: `src/three-runtime/HtmlEquipmentModuleRegistry.ts` (type + trạng thái lỗi + khối fetch), `src/components/student/ExperimentMetaStates.tsx` (banner mới :87–132), `src/components/student/StudentGuidedStepPanel.tsx` (nhận prop + hiện banner), `src/App.tsx:6956` (truyền prop lúc render, net +1 dòng, sau mọi địa chỉ chuẩn). Không file nào trong số đó là `src/experiments/ExperimentWorkflows.ts` (guard), `src/scientific-solvers/` (solver) hay `src/packaging/autoGrader.ts` (rubric). Guard WF-15 b.1 đọc thật vẫn tự phân loại bằng ngưỡng pH (`ExperimentWorkflows.ts:1601–1606`: `hasAcid = pH < 7`, `hasNeutral = |pH − 7,0| ≤ 0,05`, `hasBase = pH > 7`) — không qua solver, đúng như trước V44. **Kết luận: V44 không chạm guard/solver/rubric — xác minh đúng.**

### 1.2 Banner có làm sai lệch nội dung dạy học không? — KHÔNG, ở mức cơ chế

Banner chỉ báo trạng thái nạp thư viện; nó không sửa, không che, không thay thế bất kỳ nội dung dạy học nào: guard vẫn chấm như cũ, solver vẫn tính như cũ, số đo vẫn là số đo. Câu trấn an "Các dụng cụ có sẵn trong phòng thí nghiệm vẫn dùng được" (`ExperimentMetaStates.tsx:127–129`) là đúng và cần thiết về sư phạm: học sinh không hoảng khi thấy cảnh báo, và biết phần còn lại vẫn học được. Banner có `role="alert"`, liệt kê tối đa 5 mục + "…và N mục khác" — đủ để giáo viên biết có lỗi nạp mà không bị ngập danh sách. Hai khiếm khuyết dưới đây là về **độ rõ của thông tin**, không phải về tính đúng của nội dung.

### CM-14-S-1 — Banner hiện mã nội bộ `assetId`, không phải tên dụng cụ học sinh biết — NÊN SỬA

- **Vị trí:** `src/components/student/ExperimentMetaStates.tsx:117–124` (mỗi lỗi module render thành `<li>Module {f.assetId} (HTTP {status}) chưa tải được.</li>`); nguồn `assetId` từ `src/three-runtime/HtmlEquipmentModuleRegistry.ts` (type `HtmlLibraryLoadFailure`, V44 §1).
- **Hành vi hiện tại:** học sinh/giáo viên thấy "Module STR chưa tải được" (test V44 S1 dùng assetId `STR`; doc V44 §1 ghi đúng assetId). "STR" là mã nội bộ của máy khuấy từ gia nhiệt (OL3D-EQP-STR-0001), không phải tên dụng cụ trong chương trình. Học sinh lớp 8 không biết STR là gì; giáo viên phải tra mã mới biết đó là máy khuấy — trong giờ học, đó là một bước tra cứu thừa.
- **Hành vi đúng:** mỗi mục lỗi phải nêu **tên tiếng Việt của dụng cụ** như trong catalog (vd. "Máy khuấy từ gia nhiệt (STR) chưa tải được"), mã chỉ là phần bổ sung trong ngoặc để giáo viên/kỹ thuật tra cứu. Học sinh nhận ra ngay dụng cụ nào thiếu; giáo viên quyết ngay được bài học có tiếp tục được không.
- **Đề xuất sửa:** vòng follow-up nhỏ (không mở vòng riêng nếu có vòng nào chạm banner/registry — gộp vào vòng đó): map `assetId` → tên hiển thị tiếng Việt từ catalog khi render banner; khi không map được thì giữ nguyên assetId kèm chữ "không rõ tên". Test khóa: banner render tên tiếng Việt cho STR (và ít nhất 1 module khác), không chỉ mã. Không đổi cơ chế ghi lỗi của V44.

### CM-14-S-2 — Banner không nói bước học hiện tại có bị chặn không — NÊN SỬA

- **Vị trí:** `src/components/student/ExperimentMetaStates.tsx:105–129` (banner chung ở panel phải, hiện trên mọi trạng thái meta — doc V44 §1); `src/components/student/StudentGuidedStepPanel.tsx:214–217` (hiện banner trên mọi trạng thái).
- **Hành vi hiện tại:** banner báo "một phần thư viện chưa tải được" + "dụng cụ có sẵn vẫn dùng được", nhưng không phân biệt hai trường hợp sư phạm khác nhau hoàn toàn: (a) dụng cụ thiếu KHÔNG thuộc workflow đang làm — học sinh học tiếp bình thường, cảnh báo chỉ là thông tin nền; (b) dụng cụ thiếu LÀ dụng cụ bắt buộc của bước đang làm (vd. STR thiếu mà đang làm WF-11 đun nước) — học sinh sẽ đi tới bước đó rồi mới kẹt, không có hướng thay thế. Câu trấn an chung "vẫn dùng được" trong trường hợp (b) là **nửa đúng**: đúng là dụng cụ có sẵn vẫn dùng được, nhưng bài học hiện tại thì không làm xong được.
- **Hành vi đúng:** khi module thiếu nằm trong danh sách thiết bị bắt buộc của workflow/bước hiện tại, banner (hoặc hint của bước đó) phải nói rõ: "Dụng cụ [tên] của bước này chưa tải được — thử tải lại trang; nếu vẫn không được, báo giáo viên / chuyển sang [phương án thay thế nếu có]". Khi module thiếu không thuộc bài hiện tại, giữ nguyên câu trấn an chung.
- **Đề xuất sửa:** vòng follow-up (gộp vào vòng gần nhất chạm banner hoặc workflow, không mở vòng riêng): đối chiếu danh sách `assetId` lỗi với `requiredArchetypes`/danh sách thiết bị của workflow đang mở; nếu trùng thì thêm 1 dòng cảnh báo riêng cho bước đó. Test khóa: fixture workflow cần STR + STR lỗi → banner bước hiện dòng chặn; workflow không cần STR + STR lỗi → chỉ banner chung. Ghi chú: V44 đã chọn đúng "hiện cảnh báo thấy được" thay vì im lặng; phát hiện này là bước tiếp theo của cùng nguyên tắc đó, không phải lỗi của V44.

### 1.3 Các chế độ lỗi còn im lặng — ghi nhận, không nâng mức

Doc V44 §9 ghi đúng 2 chế độ còn im lặng có chủ ý: (1) `LocalDiskLibraryEngine.initialize` / `tryAutoScanSavedDirectoryHandle` (đường nạp ổ đĩa cục bộ) vẫn chỉ `console.warn`; (2) không có nút thử lại. Ở góc chuyên môn: (1) là đường nạp khác, học sinh không gặp trong giờ học bình thường trên web — ghi chú, không phải lỗi sư phạm; (2) thiếu nút thử lại thì học sinh chỉ còn cách tải lại trang (banner đã hướng dẫn vậy) — chấp nhận được ở vòng này, để vòng sau nếu cần. Không mở phát hiện riêng.

---

## 2. V45 rà lại — tính sư phạm của toast xoay A3 và D-46

Đặc tả Phiên 13 §2.2: nhánh `'rotate'` (`src/hand-tracking/handSession.ts:771–803`, early-return :801) thêm 1 effect `notify` **một lần mỗi lần chụm** khi `held.attachedToInstanceId` chặn đích xoay; phân biệt lý do chặn trước khi gọi `decideRotateTarget` để toast trung thực ("vật này đang gắn trong bình, không xoay được"); không sửa logic A3 (`handMath.ts:1520` giữ nguyên); gộp KT-12-S-1 phương án (a) + rà soát tập `dockToBench`.

### CM-14-S-3 — Câu toast phác thảo thiếu VÌ SAO + LÀM GÌ TIẾP THEO — NÊN SỬA

- **Vị trí:** đặc tả Phiên 13 §2.2 (câu toast "vật này đang gắn trong bình, không xoay được"); tiêu chí đo `MA_TRAN_WF_TAY.md:111` (D-46): "≥ 8/10 học sinh nói được vì sao không xoay được (hoặc tự thả vật con ra rồi xoay bình)".
- **Hành vi hiện tại (theo đặc tả):** toast nói ĐƯỢC CÁI GÌ: vật đang gắn trong bình, không xoay được. Học sinh đọc xong biết "không xoay được" — nhưng không biết VÌ SAO không xoay được, và không biết LÀM GÌ TIẾP THEO. D-46 đo đúng hai thứ mà toast chưa dạy: (i) nói được vì sao; (ii) tự buông vật con ra rồi xoay bình. Một toast chỉ nêu sự thật thì học sinh có thể nhớ câu chữ mà vẫn không hiểu lý do — D-46 đo "nói được vì sao" sẽ fail không phải vì học sinh không học được, mà vì phản hồi chưa dạy điều đó.
- **Hành vi đúng:** toast phải chứa cả ba phần trong 1–2 câu ngắn: **sự thật + vì sao + hành động tiếp theo**. Ví dụ (câu chữ cuối do người triển khai chốt, vi + en đồng bộ): "Vật này đang gắn trong bình nên không xoay được — tay bạn đang cầm vật con, không phải cầm bình. Buông vật con ra rồi cầm bình để xoay." Lý do vật lý cần truyền đạt: tay đang cầm vật con (nhiệt kế trong bình), mà vật con gắn chặt trong bình; xoay lúc này sẽ kéo vật con theo bình, không phải xoay bình độc lập. Muốn xoay bình thì phải cầm đúng vật cần xoay.
- **Đề xuất sửa:** sửa câu toast trong lúc triển khai V45 (1 dòng chữ, không đổi cơ chế chống spam "một lần mỗi lần chụm" đã chốt); test khóa V45 assert nội dung toast chứa cả lý do ("đang cầm vật con" / "gắn trong bình") và hành động ("buông … ra rồi … xoay bình"); D-46 giữ nguyên tiêu chí. Tài liệu giáo viên §2.2 (1–2 dòng về A3) vẫn để vòng S-9/S-10 như Phiên 13 đã phán — nhưng câu toast trong app phải tự nó đã đủ rõ, không được trông chờ giáo viên giải thích hộ.
- **Lưu ý chống spam vẫn đúng:** cơ chế "chỉ notify khi instanceId đổi hoặc sau `rotate-end` / lần chụm mới" (Phiên 13 §1.2, KT-13-S-5) là đúng về sư phạm — toast bắn mỗi khung sẽ dạy học sinh bỏ qua thông báo. Học sinh bỏ lỡ toast thì chụm lại sẽ thấy lại; đó là hành vi chấp nhận được, không cần debounce theo thời gian.

### 2.1 KT-12-S-1 gộp trong V45 — đồng ý ở góc chuyên môn

Rider bàn quang mồ côi (gán `attachmentSlot: 'optical-bench-rail'` nhưng `attachedToInstanceId: null`) là lỗi trung thực trạng thái: học sinh thấy vật "trên ray bàn quang" trong khi thật ra nó không gắn vào đâu — thao tác sau đó (xoay, di chuyển) sẽ cho kết quả khó hiểu. Phương án (a) + rà soát đầy đủ tập `dockToBench` ngoài 4 rider (OLP/FOB/OPT/SCR) là đúng hướng; danh sách đầy đủ phải được liệt kê rõ trong doc V45 để vòng sau không phải đoán tập này gồm những gì. Không thêm phát hiện.

### 2.2 D-46 có đo được đúng nghĩa sau V45 không? — CÓ, với 2 điều kiện (xem CM-14-G-8)

V45 là điều kiện cần: trước V45, D-46 chỉ đo được "phản ứng bối rối" trước một chặn im lặng; sau V45, D-46 đo được "hiểu phản hồi giải thích" — đúng nghĩa của tiêu chí. Nhưng V45 một mình chưa đủ: (i) câu toast phải sửa theo CM-14-S-3 (không thì D-46 đo trí nhớ câu chữ, không đo hiểu vì sao); (ii) giao thức đo phải hỏi học sinh **nói lại bằng lời của mình** vì sao không xoay (không chỉ tick "đã hiểu" hay log đã hiện toast), và ghi nhận cả hai đường đạt: nói được vì sao HOẶC tự buông vật con ra rồi xoay bình. Cả hai điều kiện đều làm được trong buổi đo D-23–D-28 mà không cần thêm vòng code.

---

## 3. Phản hồi tay thật đầu tiên — góc vật lý/sư phạm

User test bản build V43 trên máy thật, 2026-11-28 ~05:26: camera nhận diện được tay nhưng (1) tay ảo không di chuyển được khắp bàn; (2) tay đưa vào thì tay ảo phải đưa vào theo và mượt hơn nữa; (3) cầm nắm + di chuyển vật gặp khó; (4) không phóng to không gian bằng 2 tay; (5) không xoay không gian mô phỏng khi xoay tay; (6) chưa đạt thao tác như Iron Man. Đây là bằng chứng tay thật đầu tiên; các mục đo D-23–D-28/D-33/D-45/D-46 đều đang "chưa đo" (ma trận §4: 46/46 "chưa đo").

Ở góc chuyên môn, 6 điểm này phân thành 3 nhóm: (a) điểm (1) + (4) + (5) đã được 4 quyết định thiết kế của user (§4) trả lời trực tiếp — chuyên môn chỉ rà tính đúng đắn khoa học/sư phạm của các quyết định đó, không quyết lại; (b) điểm (2) về độ mượt là hiệu năng — **không thuộc vai Chuyên môn**, để AI Kỹ thuật đánh giá (chỉ ghi nhận: độ trễ tay→vật vượt ngưỡng sẽ phá vỡ phối hợp tay–mắt, là điều kiện sư phạm chứ không phải chỉ là con số kỹ thuật); (c) điểm (3) cầm nắm khó + (6) cảm giác chung là hệ quả gộp của (a) + (b) — khi mapping đúng, phản hồi ý định rõ (CM-14-S-4) và cử chỉ thất bại có giải thích (CM-14-S-5), độ khó cầm nắm sẽ giảm mà không cần đổi bản chất cử chỉ chụm.

Một điểm phương pháp: phản hồi tay thật lần đầu này là **1 người, 1 máy, 1 buổi, không có giao thức đo** — nó đủ để xếp vòng sửa, nhưng không đủ để kết luận "cử chỉ X hỏng trên mọi tay/mọi máy". Các mục đo D-23–D-28/D-46 (10 học sinh, tiêu chí ≥ 8/10) mới là bằng chứng đo có giao thức. Không suy diễn quá mức từ 1 buổi test; cũng không được bỏ qua nó với lý do "chưa đo chính thức".

---

## 4. Bốn quyết định thiết kế tay của user (2026-11-28 ~05:31) — rà tính đúng đắn khoa học/sư phạm

Các quyết định đã chốt; hội đồng XẾP VÒNG triển khai, KHÔNG quyết lại cử chỉ. Chuyên môn chỉ phán: quyết định có vi phạm nguyên tắc trung thực khoa học nào không, và điều kiện giữ nào phải kèm theo khi triển khai.

### 4.1 Quyết định (1) — Khung camera lấy HẾT cỡ của cam; tay ảo di chuyển hết không gian camera (trên bàn, xung quanh, lên kệ, vào khu điều khiển)

**Phán: ĐÚNG, không vi phạm nguyên tắc nào — kèm điều kiện ở CM-14-G-4 và CM-14-G-5.**

- **Về không gian di chuyển:** tay ảo là con trỏ điều khiển, không phải bàn tay vật lý bị giới hạn bởi mép bàn. Trong phòng thí nghiệm thật, bàn tay học sinh vốn với được tới kệ dụng cụ và bảng điều khiển — bàn thí nghiệm không phải cái lồng. Cho tay ảo đi khắp khung camera là đúng với thực tế lớp học, và là điều kiện cần cho các mục đo D-29/D-30 (chụm gần kệ, đưa vật lên kệ).
- **Điều kiện giữ (CM-14-G-4):** tay được đi khắp nơi, nhưng VẬT thì không. Vật đang cầm vẫn tuân thủ trọng lực và vùng đặt hợp lệ: buông ở đâu thì rơi nhẹ tại đó trên bề mặt hợp lệ (quy tắc GĐ1 đã chốt: buông nhẹ, trôi ≤ ~1 cm, không lơ lửng); vật không được "bay" qua không gian, không được xuyên qua kệ/bình/thành dụng cụ để tới đích; buông ngoài vùng đặt hợp lệ thì vật rơi theo trọng lực (về bàn/sàn theo luật rơi hiện có), không được đứng yên giữa không trung. Vòng triển khai quyết định (1) phải ghi rõ ranh giới này trong doc vòng — nếu không, một tay ảo đi khắp nơi + một vật lơ lửng sẽ dạy học sinh rằng vật trong phòng thí nghiệm không cần mặt đỡ.
- **Về ánh xạ (mapping):** lấy hết cỡ khung camera chỉ đúng khi ánh xạ vẫn 1:1 và có hiệu chuẩn một chạm (GĐ2 đã chốt): tay ở mép khung camera = tay ảo ở mép không gian làm việc tương ứng, không vượt ra ngoài. Nếu khung camera rộng hơn mà ánh xạ không hiệu chuẩn lại, tay ảo sẽ dừng trước mép bàn hoặc vượt khỏi bàn — đúng lỗi (1) của phản hồi tay thật, chỉ đổi dạng. Vòng triển khai phải kiểm lại hiệu chuẩn sau khi đổi khung.
- **Về đồng ý camera (CM-14-G-5):** lấy hết cỡ khung hình không phát sinh vấn đề đồng ý mới: vẫn cùng một camera, cùng một phiên, cùng mục đích nhận diện tay; cờ đồng ý theo phiên + checkbox phụ huynh (V40) không đổi phạm vi. Tài liệu giáo viên có thể thêm nửa câu "camera dùng toàn bộ khung hình để nhận diện tay" ở vòng S-9/S-10, không cần vòng riêng.

### 4.2 Quyết định (2) — Chụm → tay ảo CAM ngay; đang cầm nắm → CAM

**Phán: ĐÚNG hướng (phản hồi ý định phải thấy ngay), nhưng MỘT MÀU CAM MANG HAI NGHĨA — cần phân biệt (CM-14-S-4).**

### CM-14-S-4 — Chụm → cam ngay: "đang cố cầm" và "đã cầm" dùng chung một màu — NÊN SỬA

- **Vị trí:** quyết định thiết kế của user 2026-11-28 ~05:31 mục (2); quy ước màu đã chốt trước đó: chưa cầm vật: xanh dương/xanh lá; đang cầm vật: màu cam (tầm nhìn tay ảo 2026-11-27 ~13:46).
- **Hành vi hiện tại (theo quyết định mới):** chụm tay → tay ảo chuyển cam ngay, kể cả khi chưa cầm được vật nào; đang cầm nắm → cam. Trước quyết định này, cam chỉ hiện khi đã cầm được vật — chụm mà chưa cầm được thì không thấy cam (user nêu rõ đây là điểm cần sửa).
- **Hành vi đúng:** phản hồi ý định phải thấy ngay là đúng — học sinh cần biết hệ thống đã "thấy" cái chụm của mình. Nhưng một màu cam cho cả hai trạng thái sẽ dạy học sinh một suy luận sai: "tay cam = tôi đang cầm vật". Học sinh chụm gần vật (chưa chạm), thấy tay cam, di chuyển tay đi — vật ở lại — và kết luận hệ thống "làm rơi" vật hoặc "cầm không chắc", trong khi thật ra chưa hề cầm được. Đây là cùng họ lỗi với chặn xoay im lặng: phản hồi không phân biệt được trạng thái thật.
- **Đề xuất sửa (giữ nguyên quyết định của user, chỉ thêm phân biệt):** giữ "chụm → cam ngay" như user chốt, nhưng phân biệt **ý định** với **trạng thái** bằng một tín hiệu thứ hai, không đổi màu chủ đạo: (i) chụm nhưng chưa cầm được vật → cam + hint ngắn ("Chưa chạm vật nào — đưa tay tới gần vật hơn", cùng họ với D-29 "Tay chưa chạm thiết bị nào"); (ii) đã cầm được vật → cam đặc (trạng thái cầm như hiện tại). Hoặc: chụm → cam nhạt/nhấp nháy nhẹ, cầm được → cam đặc. Cách cụ thể do vòng triển khai chọn; yêu cầu duy nhất: học sinh nhìn vào tay ảo phải phân biệt được "tôi đang cố cầm" với "tôi đang cầm". Test khóa ở vòng triển khai: chụm xa vật → tín hiệu "chưa cầm được" hiện; chụm trúng vật → tín hiệu "đã cầm" hiện; hai tín hiệu khác nhau rõ ràng.
- **Mức:** nên sửa, không phải nghiêm trọng — vì đây là phản hồi trực quan, không chấm điểm; nhưng nó nằm đúng trên đường cầm nắm (điểm (3) của phản hồi tay thật: "cầm nắm + di chuyển vật gặp khó"), nên sửa cùng đợt với các vòng sửa tay, không để lại sau.

### 4.3 Quyết định (3) — 2 tay mở ra → phóng to, khép vào → thu nhỏ (đã có thiết kế GĐ3 mà không hoạt động trên tay thật — cần SỬA, không thiết kế lại)

**Phán: ĐÚNG, sửa theo thiết kế GĐ3 đã có — kèm 2 điều kiện (CM-14-G-2, CM-14-S-5).**

- **Về nguyên tắc (CM-14-G-2):** "phóng to không gian" theo lời user được hiểu và triển khai là **phóng to KHUNG NHÌN (dolly camera), không scale vật** — nguyên tắc đã chốt ở lộ trình §6.7 và bảng G7 ("Phóng to/thu nhỏ KHUNG NHÌN (camera ảo zoom, tâm tại vật đang chọn hoặc điểm giữa 2 tay) — xem §6.7 vì sao không phóng to vật"). Lý do vật lý: phóng to vật (scale vật) làm sai thể tích/khối lượng/kích thước thật — guard sẽ chấm sai (cốc to gấp đôi thì 90 ml thành bao nhiêu?). Camera ảo zoom thì vật vẫn đúng số đo, chỉ nhìn gần hơn. **Nguyên tắc này phải giữ nguyên trong mọi vòng triển khai; mọi chữ trong UI/hướng dẫn phải viết "phóng to khung nhìn" / "nhìn gần hơn", không bao giờ viết "phóng to vật" / "phóng to không gian" theo nghĩa đen.** Vòng sửa cử chỉ phải có test khóa "zoom không đổi kích thước thật của vật" (đo bằng số đo solver/guard trước–sau zoom, không chỉ bằng mắt).
- **Vì sao không hoạt động trên tay thật (góc sư phạm, không phải chẩn đoán kỹ thuật):** thiết kế G7 có 2 điều kiện mà học sinh không nhìn thấy: (i) phóng to chỉ bắt đầu từ trạng thái không cầm gì (IDLE/HOVER); đang cầm thì tay thứ hai xuất hiện cũng bị bỏ qua ("tay đầu tiên thắng", lộ trình §3); (ii) span 2 tay phải đổi có hướng > 10%, giữ ≥ 200 ms. Học sinh đang cầm vật mà xòe tay thứ hai để phóng to sẽ thấy… không gì xảy ra. Không có phản hồi nào giải thích vì sao. Đó là lỗi sư phạm, không phải lỗi cử chỉ.

### CM-14-S-5 — Xòe 2 tay phóng to trong lúc đang cầm vật bị bỏ qua im lặng — NÊN SỬA

- **Vị trí:** luật G7 (lộ trình §3, bảng G7): "zoom chỉ bắt đầu từ trạng thái không cầm gì (IDLE/HOVER); đang cầm thì tay thứ hai xuất hiện cũng bị bỏ qua cho tới khi buông"; phản hồi tay thật (4): "không phóng to không gian bằng 2 tay".
- **Hành vi hiện tại:** học sinh đang cầm vật, xòe tay thứ hai ra để phóng to → hệ thống bỏ qua, không phản hồi gì. Học sinh lặp lại cử chỉ, vẫn không gì xảy ra, và kết luận "phóng to hỏng" — đúng như phản hồi tay thật ghi nhận. Cùng họ lỗi với chặn xoay im lặng mà V45 đang sửa: **cử chỉ hợp lệ bị bỏ qua mà không giải thích**.
- **Hành vi đúng:** khi hệ thống nhận ra ý định phóng to (2 tay xòe + span đổi) trong lúc đang cầm vật, hiện hint ngắn một lần: "Đang cầm vật nên chưa phóng to được — buông vật ra rồi xòe 2 tay để phóng to". Học sinh hiểu luật ngay trong lúc làm, không cần giáo viên giải thích; lần sau sẽ buông trước khi phóng to.
- **Đề xuất sửa:** gộp vào vòng sửa cử chỉ phóng to (quyết định (3) — vòng triển khai do Điều hành xếp): thêm 1 phản hồi "một lần mỗi lần thử" cho trường hợp spread-while-holding, cùng cơ chế chống spam như V45 (không bắn mỗi khung); test khóa: đang cầm + spread → đúng 1 hint, không zoom; buông + spread → zoom bình thường, không hint. Không đổi luật G7 (vẫn chỉ zoom khi không cầm gì) — chỉ thêm phản hồi giải thích.

### 4.4 Quyết định (4) — MỚI: 2 tay đẩy/kéo theo chiều sâu để xoay khung nhìn (tay phải đi tới + tay trái đi lui → quẹo phải; tay trái đi tới + tay phải đi lui → quẹo trái, kiểu Iron Man)

**Phán: ĐÚNG, không vi phạm nguyên tắc nào — kèm 2 điều kiện (CM-14-G-3 + phân biệt xoay khung nhìn với xoay vật).**

- **Về cảm nhận không gian/kích thước (CM-14-G-3):** xoay KHUNG NHÌN (quay camera quanh bàn) không làm sai lệch kích thước thật của vật — vật vẫn đúng số đo, chỉ góc nhìn đổi; đó cũng là điều xảy ra khi học sinh đi vòng quanh bàn thật để nhìn từ phía khác. Phối cảnh thay đổi theo khoảng cách là phối cảnh thật, không phải bóp méo. Điều kiện giữ: (i) quỹ đạo quay giữ nguyên tỉ lệ/khoảng cách camera tới tâm bàn (không dolly trong lúc quay — nếu vừa quay vừa zoom thì học sinh không phân biệt được cái nào đổi); (ii) tâm quay là tâm bàn (hoặc điểm giữa 2 tay), không phải vật đang cầm — quay quanh vật đang cầm sẽ khiến học sinh tưởng vật đang di chuyển trong khi thật ra chỉ camera đổi chỗ.
- **Phân biệt xoay khung nhìn với xoay vật — bắt buộc về sư phạm:** hệ thống hiện có 2 loại "xoay" khác nhau hoàn toàn: xoay VẬT (twist 2 tay, thiết kế GĐ5, `HAND_ROTATE_SIGN = -1` chỉ là ước lượng — mục đo D-25 chưa đo) và xoay KHUNG NHÌN (quyết định (4) mới này). Học sinh phải biết mình đang làm loại nào, nếu không sẽ học sai: "tôi xoay tay thì vật xoay" trong khi thật ra chỉ camera xoay. Vòng triển khai phải có dấu hiệu nhìn thấy được cho biết khung nhìn đang xoay (vd. góc camera/góc nhìn hiện trên UI, hoặc vật giữ nguyên hướng trong khi nền/bàn xoay tương đối), và hướng dẫn phải gọi tên đúng: "xoay khung nhìn", không gọi chung là "xoay". Mục đo D-23–D-28 hiện đo xoay VẬT — sau quyết định (4) cần thêm mục đo riêng cho xoay KHUNG NHÌN (góc quay có khớp hướng tay đẩy/kéo không, có trôi không), hoặc ghi rõ D-23–D-28 không bao gồm xoay khung nhìn; việc thêm mục đo do Điều hành quyết, chuyên môn chỉ nêu nhu cầu.
- **Về hướng quẹo:** "tay phải đi tới + tay trái đi lui → quẹo phải" là quy ước tay lái/vô-lăng (đẩy tay phải ra xa thì khung nhìn quay phải, như đẩy vô-lăng). Quy ước này trực giác được với người đã quen vô-lăng, nhưng chưa chắc trực giác với học sinh chưa từng lái xe — và chiều sâu ước lượng từ cỡ tay trên camera 2D vốn nhiễu (đánh giá kỹ thuật để AI Kỹ thuật). Ở góc chuyên môn: hướng quẹo phải là **một quy ước cần dạy và cần đo**, không phải sự thật vật lý tự hiển nhiên; buổi đo phải kiểm tra hướng (học sinh đẩy đúng kiểu thì khung nhìn có quẹo đúng hướng đã nói không), và hướng dẫn phải nêu rõ quy ước bằng chữ + hình, không để học sinh tự đoán. Nếu đo thấy đa số học sinh quẹo ngược, đổi chiều mapping (1 hằng số) chứ không đổi cử chỉ.
- **Không mâu thuẫn với thiết kế GĐ3/GĐ5:** quyết định (4) là cử chỉ MỚI (đẩy/kéo chiều sâu), không phải sửa twist xoay vật; hai cử chỉ dùng hai tín hiệu khác nhau (twist = xoay quanh trục tay; push/pull = tịnh tiến ngược chiều theo sâu). Vòng triển khai phải kiểm xung đột: đẩy/kéo chiều sâu không được kích hoạt nhầm spread zoom (span đổi) hay xoay vật (twist); test khóa phân biệt 3 cử chỉ trên cùng fixture tay.

---

## 5. S-17 / rubric C-20 — nhắc lại phương án và điều kiện cần user xác nhận

### CM-14-N-1 — S-17 vẫn MỞ (kế thừa CM-13-N-1 / CM-12-N-1 / CM-11-N-1 / CM-10-N-1) — NGHIÊM TRỌNG

- **Vị trí:** `src/packaging/autoGrader.ts:175–183` (bước chưa thử = 0), `:218` (tổng = tổng điểm các bước); `src/experiments/ExperimentWorkflows.ts:389` (hướng dẫn "Bỏ qua bước này"), `:397–400` (guard b.1 fail trung thực). V44 không chạm rubric (xác minh §1.1) nên mọi số dưới đây còn nguyên như Phiên 13.
- **Hành vi hiện tại:** học sinh làm đúng hướng dẫn trong app (bỏ qua b.1 WF-04 vì máng/cổng chưa có) mất trọn 33,33 điểm; học sinh bấm thử rồi fail chỉ mất 5 điểm (còn 28,33). Chênh 28,33 điểm cho cùng một kết cục sư phạm (b.1 không làm được trong app).
- **Hành vi đúng:** bước không làm được vì app chưa có thiết bị (fail trung thực, đã hướng dẫn bỏ qua) không được tính 0 theo cách phạt người nghe lời; hoặc loại khỏi mẫu số và chia lại trọng số 100/2, hoặc tính như đã thử (hưởng sàn) + ghi rõ "không tính điểm" cho học sinh/giáo viên thấy.
- **Số học kiểm lại (Phiên 13, vẫn đúng):** trọng số bước WF-04 w = 100/3 = **33,33**; sàn 50% = **16,67**; bỏ qua b.1 = **0**; thử rồi fail 1 lý do = max(16,67; 33,33 − 5) = **28,33**; chênh A–B = **28,33**; phương án (b) một mình còn chênh **11,67** (28,33 − 16,67 — KHÔNG phải 16,67 như Phiên 10 từng viết sai); phương án (a) bắt buộc chia lại **100/2 = 50 điểm/bước** (giữ 100/3 mà bỏ b.1 thì trần WF-04 chỉ còn 66,67).
- **Phương án chuyên môn ủng hộ — nhắc lại, không đổi:** **(a)+(c) với biến thể (a) = loại b.1 khỏi mẫu số, chia lại trọng số 100/2** (không phải biến thể "tính bước chưa thử như đã thử rồi cộng (c)" — biến thể đó cho b.1 = 16,67 sàn, khác hẳn 50 điểm/bước của biến thể loại khỏi mẫu số). **Điều kiện cần user xác nhận trước vòng C-20:** (i) đúng biến thể (a) nào (loại khỏi mẫu số + chia lại 100/2); (ii) (c) hiển thị "bước này không tính điểm vì thiết bị chưa có trong app" cho học sinh/giáo viên thấy. Hội đồng không quyết rubric thay user. WF-01 b.1 cùng họ (bước fail-trung-thực / chưa làm được) phải làm SAU khi quyết rubric C-20 đã rõ, không làm trước rồi sửa lại — giữ thứ tự backlog Phiên 13 §2.
- **Rủi ro nếu để lâu:** tài liệu giáo viên §2.3 hiện đã nói trung thực ("điểm bước 1 tính thế nào thì chờ xác nhận — giáo viên đừng hứa trước") nên chưa ai bị hứa sai hôm nay — nhưng càng để lâu, càng nhiều bài chấm xong với điểm sai. Đây vẫn là rủi ro sư phạm lớn nhất (chấm sai điểm thật), xếp trên V42 về mặt điểm số — nhưng cả hai đều đang bị chặn bởi điều kiện ngoài hội đồng (C-20 chờ user; V42 chờ triển khai sau V45), nên thứ tự làm theo vòng nào hết chặn trước (Phiên 13 §1.3.2, §5.1).

---

## 6. V42 — phán quyết Q1–Q5 ở góc vật lý/sư phạm

Thiết kế V42 (`INTL_VONG42_WF05_STEP2_DESIGN.md`) đã trả lời xong 4 nhóm câu hỏi của Phiên 13 §2.3 (SOC vào backbone bằng predicate vòng đèn riêng, không sửa `existsBackbonePath`; K là nối 0 Ω có điều kiện, không phải cạnh BFS; cổng `:1204` giữ nguyên + hàm `missingLampLoopSegment` mới; `meterEdges` trong `steps` vô hại cho BFS nhưng phải loại khỏi predicate vòng đèn — xem CM-14-G-6) và viết lại công thức b.1–b.4 + cây guard b.4 10 nhánh. Hai phát hiện Phiên 13 (CM-13-S-1 công thức b.4 sai chiều + guard tìm `lamp` rồi không dùng; CM-13-S-2 công thức b.2/b.3 ngược chiều + typo "ho mach") nay **đã có thiết kế trả lời, chờ V42 triển khai** — không đóng cho tới khi code + test khóa xong. 5 câu hỏi mở §13 cần phán quyết; chuyên môn phán như sau (không tự quyết thay Điều hành, chỉ phán ở góc vật lý/sư phạm):

### Q1 — Chiều cực tính ampe kế: KHÔNG chấm cực tính ở b.2 (giữ mặc định thiết kế) — kèm điều kiện CM-14-S-9

- **Căn cứ vật lý:** trong mạch một chiều, độ lớn dòng điện qua ampe kế không đổi theo chiều cắm — chỉ dấu của hiệu điện thế hai đầu đổi. Solver tính dòng bằng |ΔV| nên số đo không đổi; guard b.2 chấm "nối tiếp + thang + số" là đủ cho mục tiêu của bước 2 (học sinh biết mắc ampe kế nối tiếp và đọc I). Chấm cực tính ở bước này sẽ bắt học sinh lo một chi tiết mà số đo không phản ánh — sai trọng tâm bài.
- **Nhưng:** trong phòng thí nghiệm thật, cực tính CÓ hậu quả: ampe kế kim cắm ngược thì kim lệch ngược (quá vạch 0 về phía âm); ampe kế số cắm ngược thì hiện số âm. Nếu hướng dẫn viết "cắm chiều nào cũng được" mà không ghi rõ phạm vi, học sinh sẽ mang suy luận đó ra phòng lab thật và tưởng kim lệch ngược là "đồng hồ hỏng". Đó là dạy sai bằng cách lược bỏ.

### CM-14-S-9 — Không chấm cực tính thì phải ghi rõ đó là giới hạn mô phỏng — NÊN SỬA

- **Vị trí:** thiết kế V42 §7.3 ("Không kiểm chiều cực tính của ampe kế (COM/10A đảo nhau): solver tính dòng bằng |ΔV| nên số đo không đổi") + §13 Q1.
- **Hành vi hiện tại (theo thiết kế):** guard không chấm cực tính; instruction/hint không nói gì về cực tính.
- **Hành vi đúng:** thêm 1 câu vào instruction hoặc hint b.2 (câu chữ do V42 chốt): "Trong mô phỏng này, đổi chiều hai dây ampe kế không làm đổi số đo; ngoài phòng lab thật, ampe kế kim cắm ngược sẽ lệch ngược — hỏi giáo viên khi dùng đồng hồ thật." Và ghi rõ trong doc V42 rằng solver không xuất dấu của ΔV (giới hạn mô phỏng, không phải sự thật vật lý). Nếu chương trình KHTN 8 yêu cầu chấm cực tính sau này thì cần thêm bước riêng với solver xuất dấu — không gộp vào b.2.
- **Đề xuất sửa:** gộp vào V42 (cùng file workflow, 1–2 dòng chữ + 1 dòng doc); không đổi logic guard.

### Q2 — Nấc điện áp PSU: chấp nhận mọi nấc 3/6/9/12 V, tính kỳ vọng từ U thật (giữ mặc định thiết kế)

- **Căn cứ vật lý:** định luật Ohm I = U/R_total đúng ở mọi nấc; không có lý do vật lý nào bắt buộc một nấc duy nhất cho bài "mắc mạch kín, đọc U/I". Khóa một nấc sẽ là quy định hành chính, không phải yêu cầu khoa học — và sẽ fail oan học sinh chọn nấc khác mà mạch vẫn đúng.
- **Điều kiện giữ (CM-14-G-7):** nấc 3 V cho U_bóng ≈ 2,997 V (thiết kế §8.3: I* ≈ 0,25 A, U_bóng ≈ 2,997 V), chỉ cao hơn ngưỡng sáng 2,5 V (`LAMP_IGNITION_THRESHOLD_VOLTAGE_V`, `AssemblySystem.ts:766`) đúng 0,5 V — biên mỏng. R bóng 12 Ω vẫn là **giả định #1, chưa xác nhận** (BANG #1). Nếu bóng thật có R khác 12 Ω, nấc 3 V có thể không sáng trong khi mô phỏng bảo sáng. Test khóa G20 (pass s4c ở nấc 3 V) là đủ cho mô phỏng; xác nhận bằng bóng thật vẫn chờ lab (BANG #1, mục D-35–D-37 cùng họ). Không khóa nấc, không đổi ngưỡng sáng trong V42.
- **Chờ xác nhận giáo viên (INT-11):** nếu giáo án KHTN 8 Bài 22 quy định một nấc cố định cho tiết này thì khóa nấc đó trong guard — nhưng đó là quyết của giáo án, không phải của vật lý; tới khi INT-11 có câu trả lời thì giữ mặc định chấp nhận mọi nấc.

### Q3 — Nối tắt qua K: FAIL CỨNG s4f (giữ mặc định thiết kế) — KHÔNG chỉ cảnh báo

- **Căn cứ vật lý/sư phạm:** nối tắt qua K (dây PSU+ → AMP bỏ qua K) là lỗi mắc dây thật: vòng kín, đèn sáng, nhưng **khóa K không điều khiển được mạch** — bấm K không có tác dụng gì. Bài WF-05 dạy đúng vai trò của công tắc trong mạch kín; một mạch mà công tắc là đồ trang trí thì chưa đạt mục tiêu bài, dù đèn có sáng. Cho pass kèm cảnh báo sẽ dạy học sinh rằng "mạch sáng là đạt", trong khi mục tiêu bài là "công tắc điều khiển được mạch".
- **Về rubric:** fail s4f là fail ở mức bước (một lý do FAIL −5, sàn 50% bước theo rubric đã duyệt), không phải fail cả bài — mức phạt tương xứng với lỗi. Thứ tự kiểm trong cây b.4 (đoản mạch → bypass → K mở, thiết kế §8.1) là đúng: khi K mở VÀ nối tắt thì phải báo s4f (lỗi cần sửa đầu tiên), không được báo s4b "K đang mở" trong khi đèn đang sáng — báo sai sự thật sẽ làm học sinh hoang mang.
- **Phán:** giữ s4f là fail cứng. Nếu sau này đo lớp thật thấy học sinh hay mắc lỗi này vì chưa hiểu (không phải vì ẩu) thì sửa bằng cách dạy lại (hint/instruction), không hạ fail thành cảnh báo.

### Q4 — Thứ tự đoạn thiếu: giữ thứ tự theo instruction PSU(+) → K → AMP → SOC (giữ mặc định thiết kế)

- **Căn cứ sư phạm:** thứ tự đoạn thiếu (§4.2) theo đúng thứ tự mắc dây trong instruction b.2 — học sinh sửa xong đoạn đầu mới thấy đoạn tiếp theo, đúng nguyên tắc "một hành động tiếp theo tại một thời điểm" của mạng hướng dẫn thiết bị. Đổi thứ tự tùy tiện sẽ làm hướng dẫn và chẩn đoán lệch nhau: instruction bảo nối PSU → K trước, guard lại báo thiếu đoạn AMP → SOC trước.
- **Điều kiện giữ:** thứ tự này là thứ tự của GIÁO ÁN, không phải của vật lý — mạch nối tiếp thì đoạn nào thiếu cũng làm mạch hở như nhau. Nếu giáo án dạy thứ tự mắc khác thì đổi thứ tự nhãn theo giáo án; chờ xác nhận giáo viên (INT-11). Tới khi đó, giữ mặc định thiết kế.

### Q5 — Thang Ω: fail s2c/s3c khi sai thang; thang Ω không chấm ở WF-05 b.2/b.3 (giữ mặc định thiết kế) — kèm điều kiện CM-14-S-10

- **Căn cứ vật lý:** b.2/b.3 chấm cách mắc đồng hồ đo U/I; thang Ω đo điện trở là kỹ năng khác, thuộc bài khác (đường đọc Ω khi PSU tắt ở `App.tsx:2338–2372` không thuộc WF-05 bước 2). Học sinh để thang Ω ở b.2/b.3 thì fail s2c/s3c với hint chọn lại thang A/V là đúng.
- **Điều kiện giữ:**

### CM-14-S-10 — Hint sai thang không được mời đo Ω trên mạch đang có điện — NÊN SỬA

- **Vị trí:** thiết kế V42 §7.1 (s2c) / §7.2 (s3c): hint "Bấm nút chọn thang A/V trên đồng hồ"; đường đọc Ω `App.tsx:2338–2372`.
- **Hành vi hiện tại (theo thiết kế):** hint chỉ bảo chọn lại thang A/V — đúng. Rủi ro nằm ở bước triển khai: nếu người viết hint/instruction ghi thêm kiểu "hoặc đo điện trở ở thang Ω" thì sẽ dạy sai an toàn: **đồng hồ ở thang Ω không được dùng trên mạch đang có điện** (đo Ω là đo bằng nguồn pin trong của đồng hồ; mắc vào mạch có nguồn ngoài có thể làm hỏng đồng hồ và cho số sai). Học sinh lớp 8 chưa phân biệt được "đo Ω khi PSU tắt" với "đo Ω lúc nào cũng được".
- **Hành vi đúng:** hint s2c/s3c chỉ nói "chọn thang A/V", không nhắc thang Ω; nếu có câu nào trong instruction đề cập thang Ω thì phải kèm điều kiện "chỉ khi nguồn đã tắt". Ghi rõ trong doc V42: thang Ω ngoài phạm vi WF-05 b.2/b.3.
- **Đề xuất sửa:** gộp vào V42 (kiểm câu chữ hint/instruction lúc triển khai, 0–1 dòng); test khóa không cần thêm (chỉ là kiểm chữ), nhưng doc V42 phải ghi rõ quy tắc này để vòng sau không "bổ sung" hint Ω.

### 6.1 Câu (d) mới — `meterEdges` trong `steps`: chuyên môn đồng ý với thiết kế

Thiết kế §5 trả lời đúng: BFS backbone không bị vôn kế tạo đường tắt (cạnh đồng hồ không đặt cờ RHE/RES nên không thể thay thế linh kiện bắt buộc); nhưng predicate vòng đèn PHẢI loại `meterEdges` ra, vì vôn kế 10 MΩ bắc qua bóng sẽ tự nối 2 net đầu bóng → vòng "kín" giả trong khi bóng tối. Tính lại: dòng rò qua vôn kế ở 12 V là 12 / 10⁷ = **1,2 µA** — dưới 2 chữ số thập phân hiển thị, solver đã tính trong phân tích nút nên không cần xử lý riêng. Ampe kế nối tiếp là một phần của R_total: R_total = 12 + 0,01 = **12,01 Ω**, I kỳ vọng ở 12 V ≈ **0,999 A** (không phải đúng 1,000 A) — công thức kỳ vọng phải ghi đủ R_A để guard không tự mâu thuẫn với solver. Đồng ý toàn bộ; không thêm phát hiện.

---

## 7. Các phát hiện kế thừa (rà lại nhanh sau V44)

### CM-14-S-6 — Solver vẫn dormant: 0 consumer hiển thị, guard WF-15 b.1 vẫn tự phân loại bằng ngưỡng pH (kế thừa CM-13-S-3) — NÊN SỬA

- **Vị trí:** `src/domain/types.ts:405` (union TUB chỉ 4 loại); nút chọn mẫu `src/three-runtime/LabViewport3D.tsx:16077/:16090/:16103` (chỉ 3 mẫu CH₃COOH / nước cất / NaOH); guard WF-15 b.1 `src/experiments/ExperimentWorkflows.ts:1601–1606` (tự phân loại bằng ngưỡng pH, không qua solver — đọc thật lại trong phiên này, còn nguyên sau V44); grep `phClassificationVi` ngoài file solver = 0 trúng (xác minh lại trong phiên này).
- **Hành vi hiện tại:** V43 sửa đúng logic phân loại nhưng học sinh không bao giờ gặp được nhãn đúng mới trong luồng WF-15 thật: 4 nhánh lemon/soap/limewater/vinegar không có nút chọn; đầu ra phân loại không nơi nào hiển thị. V44 không chạm gì ở đây nên trạng thái này còn nguyên.
- **Đề xuất sửa:** giữ quyết Phiên 13 §2.5 — xếp vào nhóm guard sau rubric C-20, tên "vòng nối solver vào hiển thị/chấm WF-15": (i) nối nhãn mạnh/yếu từ solver làm single source (guard WF-15 hoặc gọi solver, hoặc ghi rõ trong doc là guard cố tình chỉ dùng 3 nhóm pH); (ii) quyết mỗi loại mẫu có nút chọn hay không + đồng bộ union TUB nếu có nút; (iii) quyết nơi hiển thị `phClassificationVi`; (iv) test khóa "guard WF-15 và solver đồng ý nhãn mạnh/yếu trên cùng mẫu". Cần thiết kế nhỏ trước khi làm (thêm nút chọn mẫu là đổi UI + guard WF-15, preset pH [2.9, 7.0, 11.5] ở guard `:1659–1660`). Không quảng bá V43 như "học sinh nay thấy nhãn đúng" — V43 vẫn là vòng "sửa đúng để khỏi sai sau này, ở tầng logic, chưa lên web, học sinh chưa thấy".

### CM-14-S-7 — WF-15: pH CH₃COOH ghi 2,90 nhưng solver tính 2,88 (kế thừa CM-13-S-4) — NÊN SỬA

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1586` (instruction "pH 2,90"), `:1641–:1643` (b.3), `:1659` (guard preset `[2.9, 7.0, 11.5]`, dung sai `≤ 0.05`); `src/three-runtime/LabViewport3D.tsx:16077` (`samplePh: 2.9`); `src/scientific-solvers/ChemicalSolutionSolver.ts:196–199` (√(Ka·C) → pH 2,878).
- **Hành vi hiện tại:** cùng một mẫu CH₃COOH 0,1 M được ghi 2,90 ở đề/guard/nút chọn mẫu, solver tính 2,88. Lệch 0,02 — **trong dung sai guard ±0,05 nên guard vẫn pass**, không sai điểm hôm nay. Bảng tổng #33 tự ghi cả hai số trong cùng một hàng mà không giải thích.
- **Đề xuất sửa:** gộp vào vòng nối hiển thị (§7, CM-14-S-6): thống nhất một số (2,88 theo tính toán từ Ka, hoặc ghi rõ "2,90 là số làm tròn 1 chữ số thập phân của 2,88") ở cả 4 nơi + bảng tổng #33. 1–2 dòng chữ, không đổi logic guard.

### CM-14-S-8 — WF-15 b.3 "~ 11" lệch 0,5 so với preset 11,50 (kế thừa CM-13-S-5) — NÊN SỬA

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1641` ("Bazơ pH ~ 11") đối chiếu `:1586` / `:1659` (preset 11,50, dung sai ±0,05).
- **Hành vi hiện tại:** b.3 ghi "~ 11" trong khi số khớp guard là 11,50 — lệch 0,5, gấp 10 lần dung sai. Học sinh đọc "~ 11" rồi thấy máy hiện 11,50 có thể tưởng sai.
- **Đề xuất sửa:** gộp vào vòng nối hiển thị (§7, CM-14-S-6) hoặc vòng doc sau; 1 dòng chữ ("~ 11,5").

### CM-14-G-9 — Ghi chú kế thừa (không cần hành động mới)

- **Limewater:** preset pH 12,00 vs nước vôi bão hòa tính lại ~12,64–12,67 (độ tan Ca(OH)₂ ~0,16–0,173 g/100 ml ở 20 °C); lệch 0,64–0,67 nằm trong khoảng 0,4–0,7 bảng ghi — đúng, không đổi số preset; chờ lab đo nước vôi pha theo SGK.
- **Xà phòng → `base_weak`:** đúng ở mức SGK KHTN 8, nhưng `reasonVi` không giải thích cơ chế thủy phân (muối của axit yếu + bazơ mạnh bị thủy phân nên dung dịch có tính bazơ yếu). Nếu sau này nhãn hiển thị cho học sinh (CM-14-S-6), câu giải thích phải thêm "do thủy phân" để khỏi dạy "xà phòng là một bazơ".
- **Chanh (axit citric đa nấc, Ka1 ≈ 7,4×10⁻⁴) → `acid_weak`:** đúng bản chất; preset pH cố định 2,40 bỏ qua nồng độ — đã gắn nhãn "giả định — cần xác nhận", đủ.
- **`sampleKind` lạ rơi im lặng về fallback:** `.toLowerCase()` không trim; chuỗi lạ rơi về `default` không cảnh báo. Rủi ro thấp (chỉ tới từ 3 nút cố định + test trực tiếp). Gộp vào vòng nối hiển thị: thêm `.trim()` và/hoặc ghi `warning` khi rơi về default với `sampleKind` không rỗng và không phải water/custom.
- **Công thức xấp xỉ √(Ka·C):** đủ chính xác ở 0,1 M và 1 M (sai số < 0,01 pH); không cần công thức đầy đủ; vòng sau khỏi "cải tiến" công thức đã đúng.
- **NaOH pH 8 chỉ dựng được qua override `phSetting`:** test đúng cho logic phân loại, không phải ca lớp học thật (nút NaOH preset 11,5); ghi để vòng sau khỏi hiểu nhầm.

### CM-14-G-10 — Bảng giả định 33 mục đếm lại đúng; catalog map 6 hàng vẫn để vòng doc

- Đếm lại bằng grep `^| [0-9]` trong `BANG_TONG_GIA_DINH_LAB.md`: **33 hàng, số #1–#33 liên tục, 0 đã xác nhận** — đúng như tiêu đề file; đính chính "34 → 33" (đếm trùng #32) vẫn đứng. Không mục nào được xác nhận thêm trong phiên này (chưa có biên bản đo thật nào mới).
- Catalog map 6 hàng lỗi thời (`:162/:163/:174/:175/:176/:177` trong file catalog map, mâu thuẫn guard thật) vẫn để vòng doc đầy đủ theo quyết định Phiên 10/12 — không sửa lẻ, không coi là đã đóng.

---

## 8. Các mục sư phạm đang chờ — rủi ro nếu làm sai thứ tự

Xếp theo **rủi ro sư phạm** (mức độ làm sai điểm / dạy sai khái niệm cho học sinh), không phải theo thứ tự backlog hiện tại; giữ nguyên xếp hạng Phiên 13 §6, chỉ cập nhật trạng thái sau V44 + thiết kế V42:

1. **Rubric C-20 (gắn S-17) — rủi ro lớn nhất.** Chấm sai điểm thật (28,33 điểm/bài). Bị chặn bởi quyết của user (xác nhận biến thể (a) = loại khỏi mẫu số + chia lại 100/2, kèm (c)). Không tự quyết thay user.
2. **V42 / WF-05 bước 2 — rủi ro lớn thứ hai.** Nay đã có thiết kế trả lời đầy đủ + 5 câu hỏi mở chờ phán (Phiên 14 phán Q1–Q5 ở §6). Sau V45 thì triển khai V42 ngay — không còn bị chặn bởi thiết kế, chỉ còn chờ lượt.
3. **Các vòng sửa cử chỉ tay theo phản hồi tay thật + 4 quyết định của user — rủi ro trung bình-cao, MỚI lên hạng.** Học sinh không cầm được vật, không phóng to được, không xoay được khung nhìn thì không làm được bất kỳ bài thí nghiệm nào bằng tay — mọi guard đúng cũng vô nghĩa nếu học sinh không thao tác được. Các vòng này cần phản hồi giải thích (CM-14-S-4, CM-14-S-5) đi kèm ngay từ đầu, không để lại sau như V45 đã phải sửa cho xoay.
4. **WF-11 (3 vòng) — rủi ro trung bình-cao.** Hai bộ giả định cho cùng hiện tượng "đun nước" chưa thống nhất (bảng #29: ETF đốt điện 12 V/R = 2 Ω ~72 W, 150 g nước, hiệu suất 0,88; bảng #11/#12: đèn cồn ~350 W danh nghĩa vs ~1,395 W hiệu dụng trong sim, đun 100 ml). Học sinh có thể nhận hai tốc độ đun mâu thuẫn nhau từ hai nơi trong cùng app. Vòng WF-11 phải thống nhất trước khi dạy.
5. **WF-01 b.1 — rủi ro trung bình.** Cùng họ với S-17; làm SAU quyết rubric C-20.
6. **Nhóm guard (vòng nối solver WF-15, CM-14-S-6/S-7/S-8) — rủi ro trung bình.** Phân loại đúng vẫn đang ngủ; làm sau C-20 để tránh sửa guard hai lần.
7. **S-9/S-10 (tài liệu giáo viên) — rủi ro trung bình, nhưng là "chữ" không phải "điểm".** Thiếu: 5 nhóm UD-10-S-1 + vị trí/cách dùng công tắc + bước theo trình duyệt + checkbox N-2 là tự khai + 1–2 dòng §2.2 về A3/chặn xoay + (mới) nửa câu "camera dùng toàn bộ khung hình" + câu về quy ước quẹo của quyết định (4). Làm sau C-20/V42 để tài liệu ghi đúng quyết cuối.
8. **N-5b (châm đèn bằng tay) — rủi ro trung bình, cần thiết kế.** Liên quan an toàn (lửa) + thao tác tay; làm khi chưa có thiết kế sẽ lặp bài học V42.
9. **Cử chỉ kệ #19 (gồm UD-N-6 toast) — rủi ro thấp-trung bình.** Chủ yếu là phản hồi thao tác; làm sau N-5b vì cùng họ thao tác tay trên kệ. Lưu ý: quyết định (1) cho tay ảo lên kệ làm cử chỉ kệ #19 càng cần sớm hơn trước — nhưng vẫn sau N-5b vì N-5b liên quan an toàn.
10. **Mô hình nhiệt #20 — rủi ro thấp nhất (về sư phạm trực tiếp).** Quyết hướng thống nhất ở vòng WF-11, rồi mới làm #20 theo hướng đó.

**Thứ tự đề xuất (góc chuyên môn):** C-20 (sau quyết user) → V42 (sau V45) → các vòng sửa cử chỉ tay (quyết định (1)–(4) + CM-14-S-4/S-5) → WF-11 (kèm quyết thống nhất mô hình nhiệt) → WF-01 b.1 → nhóm guard WF-15 → S-9/S-10 → N-5b (sau thiết kế) → cử chỉ kệ #19 → mô hình nhiệt #20. Thứ tự này khác backlog Phiên 13 ở chỗ **đưa các vòng sửa cử chỉ tay lên ngay sau V42** (trước WF-11) — vì phản hồi tay thật đầu tiên cho thấy học sinh hiện không thao tác được, và mọi bài thí nghiệm bằng tay đều phụ thuộc vào đó. Đây là đề xuất xếp hạng, không phải quyết định thay Điều hành.

---

## 9. Bất đồng

- **Không có bất đồng mới trong phiên này** (chỉ có 1 báo cáo chuyên môn; bất đồng với các vai khác do Điều hành tổng hợp).
- **Bất đồng kế thừa còn mở:** (i) S-17: parent nghiêng (a)+(c), quyết cuối cần user — chuyên môn lưu ý thêm biến thể (a) có hai dạng cho số khác nhau (loại khỏi mẫu số → 50 điểm/bước; tính như đã thử → b.1 = 16,67 sàn) và user cần xác nhận đúng biến thể loại khỏi mẫu số + chia lại 100/2; (ii) thứ tự C-20 vs V42 (xem §8 — chuyên môn giữ C-20 rủi ro cao hơn, nhưng cả hai đều đang bị chặn bởi điều kiện ngoài hội đồng; vòng nào hết chặn trước thì làm trước); (iii) thứ tự mới: chuyên môn đề xuất đưa các vòng sửa cử chỉ tay lên ngay sau V42, trước WF-11 — Điều hành cân nhắc; (iv) CM-12-S-4 (catalog map) vẫn để vòng doc đầy đủ, chưa đóng.
- **Điểm chuyên môn đồng thuận với Phiên 13:** giữ nhãn V44 triển khai trước V42 (không đánh lại số); V44 không chạm guard/solver/rubric; V45 ngay sau V44 trước buổi đo D-23–D-28; bảng 33 mục (không phải 34); D-46 đo sau V45; fallback Phiên 12 §7.4 đã kích hoạt tại Phiên 13, không cần kích hoạt lại.

---

## 10. Điều kiện dừng + việc chờ

- **CHƯA đạt "HOÀN THIỆN (local)"** (§3 điều lệ): 1 nghiêm trọng kế thừa MỞ (S-17) + 10 nên sửa (6 mới, 4 kế thừa) + backlog V45, V42, các vòng sửa cử chỉ tay, WF-11 và các mục sau vẫn mở + 46/46 mục đo vẫn "Chưa đo".
- **Chờ người (không quyết ở hội đồng):** (1) rubric C-20 — user xác nhận biến thể (a) = loại khỏi mẫu số + chia lại 100/2 kèm (c) hiển thị "không tính điểm" (đã đưa vào báo cáo sáng 28/11); (2) merge/deploy Vòng 6–41 + V43 + V44 — user quyết (đã đưa vào báo cáo sáng 28/11); (3) N-2-approval — nhà trường duyệt văn bản + mẫu đơn phụ huynh; (4) INT-11 — giáo viên duyệt mapping chương trình (quyết Q2 khóa nấc và Q4 thứ tự đoạn thiếu nếu giáo án quy định khác).
- **"Chưa đo":** 46/46 mục vẫn "Chưa đo" (0 đã đo); sau V45: D-46 có ngày đo (cùng buổi D-27/D-23–D-28, kèm giao thức hỏi "nói lại bằng lời của mình"); D-23–D-28 phải chờ các vòng sửa cử chỉ tay (quyết định (3)–(4)) xong mới đo đúng nghĩa — đo ngay bây giờ sẽ chỉ đo lại đúng các lỗi user đã báo.
- **Chunk:** 1.003.475 B = 95,7% trần 1.048.576 B; dư 45.101 B tới trần, 26.525 B tới ngưỡng báo động 1.030.000 B (số parent kiểm chứng V44).
