# PHIÊN 14 — BÁO CÁO AI TỔNG QUAN

**Ngày:** 2026-11-28 · **Sau Vòng 44 (PHM, đã chốt kiểm chứng) · Trước Vòng 45**
**Trạng thái hệ thống lúc đánh giá:** bản sao local `~/workspace/openlab-3d-v250-run`
(v2.5.0 + Vòng 1–41 + V43 + V44, V42 chưa triển khai, GĐ1–GĐ5 đã triển khai local,
local only, chưa push). Số kiểm chứng lấy từ parent kiểm chứng độc lập V44
(script V44 66/0, V43 chạy lại 85/0, tsc 0, build 0, chunk 1.003.475 B,
battery 79/79, i18n 260/0/1, trigger KHÔNG kích hoạt); mọi số khác trong báo
cáo này là do tôi tự grep/đọc thật trong phiên này, hoặc ghi rõ "chưa đo".
FPS/độ trễ tay→vật trên tay thật/máy thật: **chưa đo**.

**Phạm vi báo cáo:** nhất quán tổng thể + từng thành phần, V44 có khớp các vòng
trước không, doc có đúng code không (tự kiểm trigger §6), V45 còn nhất quán
không sau 4 quyết định thiết kế tay mới của user, 4 quyết định đó có mâu thuẫn
gì với quyết định đã chốt, xếp hạng ưu tiên. Tôi KHÔNG kết luận thay Điều hành
(không quyết vòng tiếp theo), chỉ xếp ưu tiên và đề xuất. Tôi KHÔNG làm lại
chủ đề "đánh giá sâu thao tác nhận diện tay" — chỉ xử lý phản hồi tay thật +
quyết định thiết kế của user ở dạng rà soát nhất quán và ưu tiên.

## 0. Kết luận trước (đọc 1 phút)

1. **V44 sạch, khớp các vòng trước, trigger KHÔNG kích hoạt — tôi xác minh
   lại độc lập, không chỉ tin doc V44.** Địa chỉ chuẩn còn nguyên
   (`commit-slot` :2709, reconcile `if` :1733, khớp bảng V37 §1); E1–E6 kiểm
   lại đúng hết; code banner/fetch khớp doc.
2. **Phát hiện mới quan trọng nhất phiên này: thiết kế V42 bị trôi toàn bộ
   địa chỉ `App.tsx` (+10 dòng)** — viết lúc `App.tsx` đang ở trạng thái bản
   thử V44. Đã xác minh 5/6 trích dẫn lệch đúng −10 (TQ-14-S-1). Phải grep
   lại trước khi giao V42; doc V44 §9 đã cảnh báo đúng, nay có số xác minh.
3. **V45 vẫn nhất quán sau 4 quyết định tay mới.** Toast xoay VẬT (V45) và
   cử chỉ xoay KHUNG NHÌN (quyết định 4) là hai thứ khác nhau, không xung đột
   code — nhưng từ "xoay" nay có hai nghĩa, và D-46 ("app không xoay") trở
   nên mơ hồ (TQ-14-S-2).
4. **Phản hồi tay thật đầu tiên là bằng chứng mạnh nhất phiên này:**
   GĐ1–GĐ3 có thiết kế + code đầy đủ nhưng 3/6 điểm user nêu (khắp bàn,
   zoom 2 tay, cầm nắm) không hoạt động trên tay thật. Đây không phải thiếu
   thiết kế mà là ngưỡng/giới hạn chưa hợp tay thật — cần **vòng sửa tay**,
   không thiết kế lại. Tôi xếp vòng tay này lên ngay sau V45, trước V42
   (xem §7).
5. **Điều kiện dừng §3: CHƯA đạt "HOÀN THIỆN (local)".** Còn 2 nghiêm trọng
   kế thừa (S-17, UD-N-1) + backlog mở + 6 phát hiện nên sửa mới/còn mở.

## 1. Nhất quán tổng thể

- **Đánh số vòng nhất quán.** GOAL.md ghi "Vòng 1–41 + V43 + V44 (V42 đang
  chờ thiết kế)" — đúng, không viết "Vòng 1–44" trơn. Roadmap
  `HAND_ROADMAP_IRONMAN.md` :3–:4 đã lên số V44 (battery 79/79, chunk
  1.003.475 B, "+ V43 + V44") — E4 của V44 đã xong, kể cả phần bổ sung lúc
  parent kiểm chứng.
- **Ma trận "chưa đo" giữ 46/46, 0 đã đo.** D-46 vẫn "Chưa đo", chờ V45 —
  đúng (V44 không thêm mục đo). "Đợt đầu" đã có 1 trúng tại
  `MA_TRAN_WF_TAY.md:60` (E6 xong).
- **Bảng tổng giả định lab giữ 33 mục, 0 đã xác nhận** (không phải 34 —
  đính chính đếm trùng #32 đã giữ nguyên ở GOAL.md và doc V43).
- **Không có mâu thuẫn mới giữa các vòng về mặt code:** V44 chỉ chạm
  registry fetch + banner + panel + 1 dòng `App.tsx` (:6956, sau mọi địa
  chỉ chuẩn nên không dời gì). V43 (solver) vẫn 0 consumer hiển thị —
  vòng nối solver vào WF-15 vẫn là việc tương lai, đã xếp vào nhóm guard.
- **Nút thắt hàng đợi đã đổi:** V42 nay ĐÃ có thiết kế (678 dòng,
  2026-11-28 ~05:12) nên đủ điều kiện quay lại sau V45 — nhưng thiết kế
  này mang drift địa chỉ `App.tsx` (TQ-14-S-1), cần dọn trước khi giao.

## 2. Rà lại Vòng 44 (PHM) từ đầu — tự kiểm, không chỉ tin doc

### 2.1 Code khớp doc

| Hạng mục doc V44 | Kiểm lại trong phiên này | Kết quả |
|---|---|---|
| Type `HtmlLibraryLoadFailure` (:14–20) | `HtmlEquipmentModuleRegistry.ts:14` | Đúng |
| Trạng thái + API (:610, :616, :621, :629–632) | Field :610, getter :616, `recordLibraryLoadFailure` :629–632, có `emitChange()` ở :631 | Đúng |
| Reset lỗi đầu lần nạp (:756) | `this.libraryLoadFailures = [];` ở :756 | Đúng |
| 6 nhánh ghi lỗi (:763/:771/:793/:802/:818/:836) | Cả 6 dòng đều là `recordLibraryLoadFailure({...})` | Đúng |
| Banner `LibraryLoadWarningBanner` (:87–132) | `ExperimentMetaStates.tsx:87`, `role="alert"`, `slice(0, 5)`, câu trấn an "Các dụng cụ có sẵn trong phòng thí nghiệm vẫn dùng được" | Đúng |
| Panel hiện banner (:214–217) | `StudentGuidedStepPanel.tsx:216` | Đúng |
| App nối prop (:6956, net +1 dòng) | `App.tsx:6956` `libraryLoadFailures={htmlEquipmentModuleRegistry.getLibraryLoadFailures()}` | Đúng |
| Verdict STR cùng đường nạp | S1 trong script V44 mock STR 404 → 1 lỗi kind `'module'` assetId STR (theo doc §1/§7; parent chạy 66/0) | Khớp — không kiểm lại bằng chạy script trong phiên này, dùng số parent |

### 2.2 Script V44 — đếm lại

- File 486 dòng (khớp doc). Đếm tĩnh: 65 lần xuất hiện `check(`; tổng
  runtime 66 (parent chạy). Chênh đúng 1, khớp mẫu §3 có 1 check trong
  thân vòng lặp sub-run (`for (const s of subs)` ở :408; tĩnh §3 = 8 →
  runtime 9) — cùng mẫu V43 §3, **không phải lỗi** (TQ-14-G-3).
- Check khóa E4 trong script (:464–467) đã khóa số mới (roadmap 79/79 +
  1.003.475 B + V44) — đúng số sau bổ sung của parent.

### 2.3 Doc V44 — kiểm lại E1–E6 bằng đọc thật

- **E1 đúng:** doc V43 §6 nay ghi "17 file | 641" (đọc thật :107), script
  V43 "330" dòng (`wc -l` = 330), doc V43 "132" dòng (`wc -l` = 132).
- **E2 đúng:** doc V43 §7.1 nay ghi §2 34/34, §3 16/16 (theo Phiên 13).
- **E3 đúng:** GOAL.md :16 ghi "script verify V43 **85 PASSED**".
- **E4 đúng:** roadmap :3 battery 79/79 + chunk 1.003.475 B; :4 có
  "+ V43 + V44".
- **E5 đúng:** doc V43 bảng §6 ghi comment giấm ":192–194" (2 chỗ).
- **E6 đúng:** grep `đợt đầu` trong ma trận = 1 trúng (:60).
- **Bảng đếm §6 tự cộng lại đúng:** 40+92+48+8+1+486+3+8+2+2+6+95 = 791.

### 2.4 Trigger cuối vòng V44 theo điều lệ §6 — tự kiểm lại

- **(a) Địa chỉ chuẩn dời: 0.** `case 'commit-slot'` vẫn `App.tsx:2709`;
  reconcile kệ vẫn 1732–1762, `if` :1733 — khớp bảng chuẩn duy nhất doc
  V37 §1 (comment :1732, `if` :1733). Bản thử đầu V44 từng dời 2 địa chỉ
  này đã được sửa về trước khi chốt (doc V44 §8–§9 kể đúng diễn biến;
  script V34 đã bắt được lúc đó). **Không kích hoạt (a).**
- **(b) Địa chỉ chết mới: 0 nguyên nhân gốc.** V44 không đổi địa chỉ nào
  trong code cũ ngoài khối fetch registry (không phải địa chỉ chuẩn);
  không câu hướng dẫn live nào dùng số cũ. **Không kích hoạt (b).**
- **(c) Mục doc có tên: có** — doc `INTL_VONG44_PHM.md` §1–§9 đầy đủ
  (chế độ lỗi được cảnh báo, chế độ còn im lặng, verdict STR, đường thành
  công không đổi). **Không kích hoạt (c).**
- **Kết luận: trigger KHÔNG kích hoạt — đồng ý với doc V44 §8.**

## 3. V45 còn nhất quán không sau 4 quyết định tay mới?

**Còn nhất quán. V45 không cần sửa đặc tả.**

- **Địa chỉ đặc tả V45 còn đúng sau V44** (tự grep lại): nhánh `'rotate'`
  `handSession.ts:771`, early-return `if (!target)` ở :801, `HandSessionState`
  :134–141 **không có** trường nhớ "đã báo chặn", `decideRotateTarget` trả
  null khi `held.attachedToInstanceId` ở `handMath.ts:1520`, union effect
  đã có `notify` ở `handSession.ts:277`, `held` có sẵn ở :790–799 để phân
  biệt lý do chặn trước khi gọi `decideRotateTarget`. V44 thêm +1 dòng ở
  `App.tsx:6956`, nằm sau mọi địa chỉ này nên không dời chúng.
- **KT-12-S-1 còn đúng:** `App.tsx:5048–5053` / `:5087–5092` (gán
  `attachmentSlot` + `attachedToInstanceId` theo `dockToBench`) và repair
  pass `:5098–5115` (chỉ sửa `attachedToInstanceId` cho đúng 4 rider
  OLP/FOB/OPT/SCR) — đọc thật khớp Phiên 13. Tập `dockToBench` đúng chỉ
  4 rider này vẫn là điều vòng V45 phải liệt kê rõ.
- **Không xung đột với 4 quyết định mới:**
  - Quyết định (1) full-frame, (2) chụm→cam, (3) zoom sửa: không chạm
    nhánh `'rotate'` hay `decideRotateTarget`.
  - Quyết định (4) xoay khung nhìn bằng 2 tay đẩy/kéo theo chiều sâu:
    là cử chỉ **mới, chưa có code** (grep `rotateViewport` /
    viewport-rotate = 0 trúng) — không chạm nhánh xoay vật. Hai cử chỉ
    xoay (xoay vật bằng twist 2 tay ở GĐ5, xoay khung nhìn bằng đẩy/kéo
    chiều sâu) dùng tín hiệu khác nhau (yaw trong mặt phẳng vs chênh lệch
    độ sâu 2 tay) nên không va chạm cử chỉ trực tiếp — nhưng cần thiết kế
    phân biệt rõ khi triển khai quyết định (4), vì cả hai đều là "xoay
    2 tay" trong mắt người dùng.
  - **Một điểm mơ hồ thật (TQ-14-S-2):** từ "xoay" nay có hai nghĩa.
    D-46 ghi "cầm nhiệt kế trong bình rồi chụm 2 tay trên tay thật — app
    không xoay **và có phản hồi giải thích**" (`MA_TRAN_WF_TAY.md:111`).
    Sau quyết định (4), "không xoay" có thể hiểu là không xoay vật,
    không xoay khung nhìn, hoặc cả hai. V45 chỉ sửa toast xoay **vật**;
    khi cử chỉ xoay khung nhìn triển khai, D-46 cần làm rõ lại. Đây là
    việc của Điều hành + vòng S-9/S-10 (câu chữ), không phải lý do hoãn V45.

## 4. 4 quyết định thiết kế tay của user vs quyết định đã chốt

| Quyết định mới của user (2026-11-28 ~05:31, ĐÃ CHỐT) | Đối chiếu quyết định cũ | Kết luận |
|---|---|---|
| (1) Khung camera lấy HẾT cỡ — tay ảo đi hết không gian camera (bàn, xung quanh, lên kệ, vào khu điều khiển) | Mapping hiện tại `handMath.ts:170–171` đã map toàn bộ `landmark9.x/y ∈ [0,1]` ra bàn, nhưng **clamp** ở `BENCH_LIMIT_X_M = 1,15` / `BENCH_LIMIT_Z_M = 0,435` trong khi bàn thật nửa rộng 1,20 m (`benchMath.ts:32`) và nửa sâu 0,4875 m (`benchMath.ts:33`); kệ ở Z = −0,450 m nằm ngoài clamp. Tay ảo hiện không tới được vành ~5 cm quanh bàn + kệ | **Không mâu thuẫn về hướng** (mapping vốn đã lấy hết khung), nhưng **giới hạn clamp hiện tại không đáp ứng được quyết định mới** — xem TQ-14-S-4. Cần vòng tay đối chiếu clamp với hình học bàn + kệ + khu điều khiển, không phải "thiết kế lại mapping" |
| (2) Chụm → tay ảo CAM ngay; đang cầm nắm → CAM (hiện chỉ cam khi đã cầm được vật) | Roadmap `:37`: "Chưa cầm vật: xanh dương/xanh lá; đang cầm vật: **màu cam**" — quy tắc màu hiện tại gắn cam với "đang cầm" | **Thay đổi ngữ nghĩa, không phải chỉ sửa bug.** Cam nay = "đang chụm HOẶC đang cầm". Quyết định của user vẫn giữ nguyên ý đồ (cam = tay đang tác động), nhưng quy tắc chữ trong roadmap + GĐ1 đã lỗi thời theo nghĩa đen, và có trường hợp chụm-trượt (xem TQ-14-S-3) |
| (3) 2 tay mở ra → phóng to, khép vào → thu nhỏ (đã có thiết kế GĐ3 mà không hoạt động trên tay thật — cần SỬA) | Đúng thiết kế GĐ3 + roadmap §6.7 "phóng to khung nhìn, không scale vật" + code `TwoHandZoomTracker` (`handMath.ts:1010`: idle → intent khi 2 tay cùng mở, intent → zooming khi span đổi > 10% cùng hướng ≥ 200 ms, factor kẹp ±3%/khung, dolly không scale vật) | **Khớp hoàn toàn về thiết kế.** Thất bại trên tay thật là vấn đề ngưỡng/cổng vào, không phải thiết kế sai (xem TQ-14-S-5). Không thiết kế lại, đúng như user dặn |
| (4) MỚI — 2 tay đẩy/kéo theo chiều sâu để xoay khung nhìn (phải tới + trái lui → quẹo phải; trái tới + phải lui → quẹo trái) | Chưa có trong bất kỳ quyết định nào trước đây; không có code; khác với xoay vật bằng twist 2 tay (GĐ5, `handMath.ts:1425` ghi dấu Δyaw chỉ là ước lượng ban đầu) và khác với zoom (dolly, không xoay) | **Quyết định mới, không mâu thuẫn với quyết định cũ.** Cần thiết kế riêng trước khi triển khai (phân biệt twist-xoay-vật vs đẩy/kéo-xoay-khung, tâm xoay, giới hạn góc, hành vi khi đang cầm vật). Không gộp vào vòng sửa tay |

**Nhận xét chung về phản hồi tay thật (~05:26):** 6 điểm user nêu thì (1)
khắp bàn, (3) cầm nắm khó, (4) zoom không chạy là 3 điểm thuộc GĐ1–GĐ3
đã triển khai nhưng chưa đạt trên tay thật; (2) mượt hơn là GĐ4 (chưa làm
xong, còn mở); (5) xoay không gian là quyết định mới (4); (6) "chưa đạt
Iron Man" là đánh giá tổng thể, không phải một lỗi cụ thể. Các mục đo
D-23–D-28 / D-33 / D-45 / D-46 vẫn "chưa đo" — phản hồi này là bằng chứng
định tính đầu tiên, chưa thay thế được các mục đo đó.

## 5. Phán quyết đề xuất cho 5 câu hỏi mở Q1–Q5 (thiết kế V42 §13)

Tôi chỉ đề xuất mặc định để Điều hành phán; các câu chờ giáo viên
(INT-11) thì giữ mặc định, không chặn V42.

- **Q1 — Cực tính ampe kế: GIỮ MẶC ĐỊNH (không chấm chiều cực).**
  Solver tính dòng bằng |ΔV| nên không xuất dấu; chấm cực tính đòi thêm
  đầu ra solver + guard mới. Không có bằng chứng chương trình KHTN 8 yêu
  cầu chấm cực tính ở bước này.
- **Q2 — Nấc PSU: GIỮ MẶC ĐỊNH (chấp nhận mọi nấc 3/6/9/12 V, tính kỳ
  vọng từ U thật).** Nếu giáo án Bài 22 quy định một nấc cố định thì khóa
  sau khi có xác nhận giáo viên (INT-11) — không chặn V42.
- **Q3 — Nối tắt qua K: GIỮ MẶC ĐỊNH (fail cứng s4f).** Nối tắt làm K
  mất tác dụng điều khiển mạch — đúng bản chất bài học "K điều khiển mạch
  kín". Đổi thành cảnh báo-không-chặn-điểm sẽ tương tác với rubric C-20
  (đang chờ user xác nhận phương án sửa) — không đổi lặng lẽ trong V42.
- **Q4 — Thứ tự đoạn thiếu: GIỮ MẶC ĐỊNH (theo thứ tự instruction:
  PSU → K → AMP → SOC).** Đổi theo giáo án chỉ khi có xác nhận giáo viên
  (INT-11).
- **Q5 — Thang Ω: GIỮ MẶC ĐỊNH (fail s2c/s3c khi đồng hồ ở thang Ω;
  đường đọc Ω khi PSU tắt không thuộc WF-05 bước 2).** Đúng phạm vi đã
  đóng băng.

## 6. Phát hiện xếp mức

### 6.1 Nghiêm trọng (kế thừa — chưa kiểm lại sâu trong phiên này, ghi rõ nguồn)

- **TQ-14-N-1 — S-17 (autoGrader) vẫn MỞ.** Nguồn: Phiên 13 §5.1/§6
  (rủi ro sư phạm lớn nhất: chấm sai điểm thật). Hành vi đúng: rubric
  C-20 sửa theo phương án user xác nhận (a)+(c) với chia lại trọng số.
  Đề xuất: giữ trong backlog sau KT-04+KT-05 như đã xếp; không mở vòng
  riêng trong phiên này vì đang chờ user xác nhận phương án sửa.
- **TQ-14-N-2 — UD-N-1: Vòng 6–41 + V43 + V44 + GĐ1–GĐ5 chưa lên web.**
  Nguồn: Phiên 13 §6 + GOAL.md (local only; web vẫn Batch 1 + Vòng 1–5).
  Hành vi đúng: merge/deploy theo quyết định của user. Đề xuất: giữ là
  việc chờ user (đã đưa vào báo cáo sáng 28/11), hội đồng không quyết
  chuyện đẩy code.

### 6.2 Nên sửa

- **TQ-14-S-1 — Thiết kế V42: toàn bộ địa chỉ `App.tsx` lệch +10 dòng.**
  Vị trí: `docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md` §1.3/§14
  (trích dẫn `:1274`, `:1293`, `:1600`, `:2338–2372`, `:2343–2385`,
  `:5409`). Hành vi hiện tại: `:1274` thật là comment về module HTML,
  không phải "PSU tắt mặc định"; `:1293` thật là `}`; `:1600` thật là
  `? optPsu.instanceState.voltageStepV`; `:5409` thật là `? {`.
  Hành vi đúng (đọc thật): PSU `isPoweredOn: false` ở `:1264`;
  khởi tạo K `isClosed = false` ở `:1283`; `solveWiredCircuit(` ở
  `:1590`; `multimeterValue` ở `:2333`; handler `toggle-switch` ở
  `:5399` — tất cả đều đúng bằng số thiết kế **trừ 10**. Các địa chỉ
  không phải `App.tsx` trong thiết kế còn đúng (AssemblySystem,
  `ExperimentWorkflows.ts:508/:532/:552/:569/:577`,
  `LabViewport3D.tsx:2293/:9349/:16193` — đã grep lại). Nguyên nhân:
  thiết kế viết lúc `App.tsx` đang +10 dòng (bản thử đầu V44) — đúng
  như doc V44 §9 đã cảnh báo. Đề xuất: **grep lại toàn bộ trích dẫn
  `App.tsx` trong thiết kế V42 trước khi giao triển khai** (kể cả range
  đường đọc Ω `:2338–2372` → khoảng `:2328–2362`, chưa xác minh từng
  dòng); không sửa lẻ từng số. Không chặn V45.
- **TQ-14-S-2 — D-46 và từ "xoay" mơ hồ sau quyết định (4).**
  Vị trí: `docs/implementation/MA_TRAN_WF_TAY.md:111` (D-46: "app không
  xoay") + mọi doc/toast dùng từ "xoay" không phân biệt. Hành vi hiện
  tại: "không xoay" chỉ có một nghĩa (không xoay vật). Hành vi đúng sau
  quyết định (4): phải tách "xoay vật" vs "xoay khung nhìn" trong doc,
  toast V45 và tiêu chí D-46 (D-46 đo "không xoay vật + có giải thích";
  khung nhìn có được xoay theo cử chỉ mới trong lúc đó hay không cần
  ghi rõ). Đề xuất: Điều hành làm rõ thuật ngữ + D-46 ở Phiên 14 trước
  khi đo D-46; không sửa code V45 vì V45 chỉ chạm xoay vật.
- **TQ-14-S-3 — Quyết định (2) đổi hợp đồng màu tay; trường hợp chụm-trượt
  chưa có quy tắc.** Vị trí: `HAND_ROADMAP_IRONMAN.md:37`
  ("Chưa cầm vật: xanh dương/xanh lá; đang cầm vật: màu cam") và
  `handMath.ts:62–84` (PinchState `open`/`pinching`, ngưỡng 0,30 vào /
  0,45 ra). Hành vi hiện tại: tay chỉ cam khi đã cầm được vật; chụm mà
  chưa cầm được thì không thấy cam (đúng phàn nàn của user). Hành vi
  đúng theo quyết định mới: chụm → cam ngay. Vấn đề còn lại: chụm trượt
  (không trúng vật) sẽ hiện cam nhưng tay trống — tín hiệu "đang cầm"
  giả, có thể làm học sinh tưởng đã cầm được vật. Đề xuất: vòng tay cập
  nhật quy tắc màu ở roadmap (cam = "đang chụm hoặc đang cầm") và định
  nghĩa hành vi chụm-trượt (vd. cam trong lúc chụm, về xanh khi mở tay
  mà không cầm được — chi tiết do vòng tay quyết, không đổi quyết định
  của user).
- **TQ-14-S-4 — Clamp tay hẹp hơn bàn + kệ, trái quyết định (1).**
  Vị trí: `src/hand-tracking/handMath.ts:170–171`
  (`x = clamp((0.5 - landmark9.x) * 2 * BENCH_LIMIT_X_M, …)`,
  `z = clamp((landmark9.y - 0.5) * 2 * BENCH_LIMIT_Z_M, …)`);
  `src/three-runtime/benchMath.ts:29–33, :41`
  (`BENCH_LIMIT_X_M = 1,15` vs nửa rộng bàn 1,20 m;
  `BENCH_LIMIT_Z_M = 0,435` vs nửa sâu 0,4875 m). Hành vi hiện tại:
  tay ảo không tới được vành ~5 cm quanh bàn; kệ (Z = −0,450 m) nằm
  ngoài clamp nên tay ảo không lên được kệ. Hành vi đúng theo quyết
  định (1): tay ảo đi hết không gian camera — trên bàn, xung quanh, lên
  kệ, vào khu điều khiển. Đề xuất: vòng tay đối chiếu lại giới hạn
  clamp với hình học bàn + kệ + khu điều khiển (kể cả kiểm tra phía
  camera có crop khung hình trước khi vào mapping không) và kiểm bằng
  tay thật. Lưu ý: vành 5 cm có thể từng là biên an toàn có chủ ý —
  vòng tay phải ghi rõ lý do nếu giữ lại bất kỳ biên nào.
- **TQ-14-S-5 — Zoom GĐ3: gate ý định có thể quá chặt trên tay thật;
  luật "đang cầm thì bỏ qua tay thứ hai" có thể chặn zoom.** Vị trí:
  `src/hand-tracking/handMath.ts:1010` (`TwoHandZoomTracker`: 2 tay cùng
  mở → intent → zooming khi span đổi > 10% cùng hướng ≥ 200 ms) và
  comment "đang cầm thì tay thứ hai bị bỏ qua, luật tay đầu tiên thắng
  §3.4". Hành vi hiện tại: zoom không hoạt động trên tay thật (user
  ~05:26). Hành vi đúng: 2 tay mở ra → phóng to, khép vào → thu nhỏ
  (quyết định 3, khớp thiết kế GĐ3). Đề xuất: vòng tay đo lại gate trên
  tay thật (ngưỡng 10%/200 ms, điều kiện "2 tay cùng mở", luật bỏ qua
  tay thứ hai khi đang cầm) và sửa ngưỡng/cổng vào; không thiết kế lại
  zoom, không đổi ngữ nghĩa dolly-không-scale-vật.
- **TQ-14-S-6 — V44 còn 2 chế độ im lặng + không có nút thử lại
  (doc V44 §9 đã thừa nhận).** Vị trí:
  `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1045, :1168, :1399`
  (`console.warn` ở đường quét ổ đĩa cục bộ / biên dịch module) và
  registry chỉ nạp 1 lần ở constructor (không có API thử lại). Hành vi
  hiện tại: lỗi đường ổ đĩa chỉ hiện ở console, user không thấy; lỗi
  fetch thư viện đã có banner nhưng không có nút thử lại. Hành vi đúng:
  mọi lỗi nạp đều thấy được + thử lại được. Đề xuất: mức thấp — gộp vào
  vòng nào chạm registry sau này, không mở vòng riêng.

### 6.3 Ghi chú

- **TQ-14-G-1 — V44 trigger §6 đã tự kiểm lại: KHÔNG kích hoạt**
  (xem §2.4). Không cần kéo vòng doc lên sớm.
- **TQ-14-G-2 — E1–E6 của V44 kiểm lại đúng hết** (xem §2.3). Không còn
  số đếm sai nào từ cụm lỗi doc V43 trong các file đã kiểm.
- **TQ-14-G-3 — Script V44 đếm tĩnh 65 `check(` vs runtime 66:**
  chênh đúng 1, khớp §3 có 1 check trong thân vòng lặp sub-run (tĩnh 8
  → runtime 9). Không phải lỗi.
- **TQ-14-G-4 — V45 không bị V44 dời địa chỉ:** mọi địa chỉ đặc tả V45
  đều nằm trước `App.tsx:6956` (điểm +1 duy nhất của V44) nên còn đúng.
- **TQ-14-G-5 — Cử chỉ xoay khung nhìn chưa có code, cần thiết kế
  trước khi triển khai** (xem §4, quyết định 4). Không gộp vào vòng sửa
  tay; cần phân biệt với twist xoay vật GĐ5.
- **TQ-14-G-6 — Q1–Q5: đề xuất giữ mặc định thiết kế** (xem §5).
  Q2/Q4 chờ xác nhận giáo viên (INT-11); Q3 tương tác với rubric C-20
  đang chờ user.
- **TQ-14-G-7 — Các mục còn mở kế thừa (không thay đổi):** catalog map
  6 dòng lỗi thời (CM-12-S-4 → vòng doc đầy đủ); tài liệu giáo viên còn
  thiếu 4 điểm (UD-13-S-4 → S-9/S-10); KT-11-S-2 (truyền
  `parentConfirmed` thật qua `onConsent`) + KT-11-S-3 (cổng G6 nhạy
  wall-clock) chờ vòng chạm dây nối đó; CM-13-G-3 (`.trim()` + warning
  khi solver rơi về default) gộp vào vòng nối hiển thị; rubric C-20 chờ
  user xác nhận phương án (a)+(c).

## 7. Xếp hạng ưu tiên (đề xuất cho Điều hành)

1. **V45 — toast xoay A3 + KT-12-S-1, như đã chốt ở Phiên 13.**
   Vì: vòng nhỏ, đặc tả đã đủ chi tiết và địa chỉ còn đúng (§3); mở
   khóa D-46 (đo cùng buổi D-27/D-23–D-28); không xung đột với 4 quyết
   định tay mới. Không có lý do gì để hoãn hay thay thế V45.
2. **Vòng tay theo phản hồi thật (đề xuất đánh số tiếp theo, sau V45):
   full-frame/clamp + chụm→cam ngay + sửa zoom.** Vì: đây là bằng chứng
   tay thật đầu tiên và user đã chốt thiết kế — GĐ1–GĐ3 đang không dùng
   được trên tay thật thì mọi vòng workflow khác đều "vô hình" với
   người dùng tay; 3/6 điểm phản hồi thuộc đúng vòng này. Phạm vi:
   TQ-14-S-3 + TQ-14-S-4 + TQ-14-S-5 (kèm kiểm bằng tay thật). Không
   gồm xoay khung nhìn (quyết định 4) — cần thiết kế riêng.
   **Xếp trước V42** vì V42 là đúng-sai guard (quan trọng nhưng học sinh
   chỉ thấy sau merge), còn tay là tính năng flagship user đang test
   trực tiếp ngay bây giờ. Bất đồng có thể có: Chuyên môn/Kỹ thuật có
   thể xếp V42 trước vì thiết kế đã sẵn và V42 là nút thắt workflow —
   tôi ghi nhận khả năng này để Điều hành phán; lập luận của tôi là
   ưu tiên bằng chứng tay thật + quyết định đã chốt của user.
3. **V42 — WF-05 bước 2 (thiết kế đã có).** Vì: điều kiện tiên quyết đã
   thỏa; Q1–Q5 giữ mặc định (§5). Điều kiện trước khi giao: grep lại
   toàn bộ địa chỉ `App.tsx` trong thiết kế theo TQ-14-S-1.
4. **Thiết kế cử chỉ xoay khung nhìn (quyết định 4) — làm song song
   hoặc ngay sau vòng tay, triển khai sau khi có thiết kế.** Vì: cử chỉ
   mới, cần trả lời: phân biệt twist-xoay-vật vs đẩy/kéo-xoay-khung,
   tâm xoay, giới hạn góc, hành vi khi đang cầm vật, và làm rõ D-46
   (TQ-14-S-2).
5. **Sau đó giữ backlog Phiên 13:** WF-11 (3 vòng) → WF-01 b.1 →
   KT-04+KT-05 → rubric C-20 (chờ user) → nhóm guard (vòng nối solver)
   → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20. Vòng doc
   (CM-12-S-4) kéo lên khi đủ trigger §6.

## 8. Điều kiện dừng (§3 điều lệ)

**CHƯA đạt "HOÀN THIỆN (local)".** Còn 2 phát hiện nghiêm trọng kế thừa
mở (S-17, UD-N-1) + 6 phát hiện nên sửa (§6.2, trong đó TQ-14-S-1 là
mới, TQ-14-S-2/S-3/S-4/S-5 gắn với phản hồi tay thật đầu tiên, TQ-14-S-6
kế thừa từ V44) + backlog V45 → vòng tay → V42 → WF-11… Mọi mục còn lại
thuộc loại "chỉ kiểm được bằng tay thật / máy thật / giáo viên / lab sau
merge" vẫn liệt kê trong bảng "chưa đo" 46/46, 0 đã đo — nay đã có bằng
chứng tay thật định tính đầu tiên nhưng chưa thay thế được mục đo nào.
