# PHIÊN 16 — BÁO CÁO AI CHUYÊN MÔN (vật lý / sư phạm / chương trình)

- Ngày: 2026-12-02.
- Trạng thái hệ thống lúc đánh giá: V53 (con trỏ tay→DOM) + V54 (UX dây nối) đã chốt kiểm định 2026-12-01 ~16:20 (local only, chưa đẩy lên GitHub); chunk chính 1.015.290 B; tsc 0, build 0. Hàng đợi Phiên 15: WF-11 V55–V57, WF-01 V58, KT-04/05 V59, C-20 V60, guard V61, S-9/S-10 V62, kệ #19 V63, mô hình nhiệt V64, photogate V65–V67, doc V68.
- **Phiếu test D buổi sáng (bảng D) CHƯA CÓ** — user chưa gửi. Mọi chỗ cần số đo tay thật trong báo cáo này đều ghi "chưa có phiếu test D", không bịa kết quả đo.
- Quyết định mới của user (chat chính, 2026-12-02 ~08:32, sau buổi test tay thật bản V54 — **đã chốt, phiên này không bàn lại**): (1) tay ảo = tay robot khớp rõ (phương án 1): cầu khớp to hơn + vòng phát sáng, đoạn ngón là thanh cứng riêng, khe hở nhỏ ở khớp; giữ mã màu cũ (xanh dương/xanh lá lúc chưa cầm, cam lúc đang cầm, amber nhạt lúc chụm trượt); (2) 3 điểm phản hồi tay thật, đều thuộc điều khiển di chuyển: ra/vào (chiều sâu) khó; chưa xoay vật bằng tay được; MỚI: đặt vật lên cân cũng khó; (3) hướng: tập trung vào điều khiển di chuyển bàn tay + hình dạng bàn tay; thứ tự: hình dạng tay robot trước, rồi sửa điều khiển di chuyển (chiều sâu, xoay vật, đặt chính xác lên cân); (4) lập kế hoạch vòng tiếp theo: thiết kế trước rồi mới code; hội đồng quyết số vòng/phạm vi.
- Đã đọc: điều lệ hội đồng §1.2/§2/§5; `HAND_ROADMAP_IRONMAN.md` (§0 tầm nhìn, §6 bảng cử chỉ G2/G4/G8/G9, §6.6 vai trò nắm tay); Phiên 15 `05-dieu-hanh-quyet-dinh.md` §1.2 (hàng đợi), §6 (tiêu chí M1–M7); doc V48 (`INTL_VONG48_TOC_DO.md`), V49 (`INTL_VONG49_MAP_CHIEU_SAU.md`), V51 (`INTL_VONG51_XOAY_KHUNG_NHIN.md` §1), V52 (`INTL_VONG52_TRUC_QUAN_VAT_LY.md` §1), V53 (`INTL_VONG53_CON_TRO_TAY_DOM.md`); code đã kiểm chứng trực tiếp: `LabViewport3D.tsx` (avatar tay 3D, đĩa ma), `HandCameraPanel.tsx` (overlay 2D), `handRedockCheck.ts` (verdict dock tay), `handSession.ts` (đường thả tay), `App.tsx` (dock đĩa cân, luồng hướng dẫn), `ExperimentWorkflows.ts` (guard WF-01), `ProceduralLabModels.ts` (mô hình cân OHAUS Scout).

## §0. Kết luận chính (đọc trước)

1. **Tay robot khớp rõ là cải tiến sư phạm thật, không chỉ đổi hình thức.** Tay hiện tại truyền trạng thái tay CHỈ bằng màu toàn tay (xanh → cam → amber nhạt); tư thế ngón (ngón nào cuộn, ngón nào xòe) chỉ đọc được qua hình học khung xương mà khớp nhỏ (r = 8 mm) cùng màu với đoạn ngón nên khó phân biệt. Tay robot (khớp to + vòng phát sáng + đoạn ngón là thanh cứng riêng có khe hở) làm cho **góc khớp đọc được bằng mắt** — học sinh thấy được chụm đang hình thành (khớp ngón trỏ + ngón cái khép lại) và thấy được 3 ngón kia đang xòe hay cuộn. Đây là khác biệt giữa "con trỏ" và "dụng cụ đọc được tư thế". Điều kiện: vòng phát sáng phải dùng **màu trạng thái** (không dùng màu cố định), và khớp to hơn không được che vật đang cầm / đĩa cân (xem CM-16-S-7).
2. **Ba điểm điều khiển là ba kỹ năng thao tác khác nhau, cần ba tiêu chí nghiệm thu khác nhau — không gộp được vào một vòng** (đồng ý TQ-16, tiền lệ Phiên 15 §1.1: tách khi tiêu chí khác nhau):
   - Ra/vào (chiều sâu): kỹ năng nhắm 1 bậc tự do theo Z, dùng cỡ tay làm thước đo sâu; tiêu chí M1-Z (độ phủ) + chỉ số chẩn đoán sai số Z lúc buông.
   - Xoay vật: kỹ năng phối hợp 2 tay (chụm 2 tay + vặn như vô-lăng) ánh xạ sang yaw vật; tiêu chí M5g (dấu xoay vật, ≥ 8/10, đo buổi riêng — hiện "chưa đo" bằng tay thật).
   - Đặt lên cân: kỹ năng nhắm 3 bậc tự do + thời điểm buông (ngắm + giữ yên + mở ngón); tiêu chí đề xuất **M3-đặt-lên-cân ≥ 40/50** — anh em ruột của M3-đặt-lên-kệ đã có trong Phiên 15 §6 (≥ 40/50 đặt đúng mặt kệ, y = 0,138 m), đo bằng cùng giao thức đếm (số lần dock đúng / 50 lần thử), không bịa tiêu chí không đo được.
3. **"Đặt vật lên cân khó" có cơ chế đã xác minh trong code, không phải do ngưỡng snap.** Bán kính snap đĩa cân 0,165 m (`HAND_REDOCK_PAN_RADIUS_M`, `handRedockCheck.ts`) bao gần hết đĩa cân (tấm 28,4 × 24,4 cm, `ProceduralLabModels.ts:3596`) — ngưỡng không phải nút thắt. Ba cơ chế gây khó (xem §3, CM-16-S-1/S-3/S-4): (i) đĩa ma — phản hồi đáp duy nhất — luôn ở cao độ mặt bàn nên bị tấm đĩa cân che khuất đúng lúc ngắm vào đĩa; (ii) điểm buông lấy ở CUỐI cửa sổ xác nhận 100 ms, tay còn di chuyển lúc mở ngón thì điểm đáp lệch tới ~10 cm (V52 §1.1) — ăn hết 60% ngân sách snap 0,165 m; (iii) verdict dock xét điểm TAY nhưng đĩa ma hiển thị đích VẬT — hai mốc tham chiếu khác nhau, lệch nhau bằng độ lệch lúc cầm (tới 20 cm theo G2).
4. **Guard WF-01 bước 2 chấm bằng khối lượng, không chấm vị trí đặt** (false-pass: vật khác lên đĩa trong khi cốc còn trên bàn vẫn pass). Guard bước 1 còn dạng yếu (chấp nhận bất kỳ instance nào có `isPoweredOn`). Xem §3, CM-16-S-2/S-8.
5. **Đề xuất số vòng/phạm vi (để Điều hành quyết): 4 vòng tay mới V55–V58** — V55 hình dạng tay robot; V56 chiều sâu; V57 xoay vật; V58 đặt chính xác lên cân — hàng đợi cũ dời +4 (đồng ý TQ-16-S-6; đây là đợt đổi số lần 2, cần ghi rõ như Phiên 15 §1.2 đã ghi đợt 1). Mỗi vòng điều khiển (V56/V57/V58) bắt đầu bằng mục "Chẩn đoán từ phiếu D" bắt buộc trước khi chọn biện pháp sửa (đồng ý TQ; tiền lệ Phiên 15 §0.3: V48/V50 không tune gain trước đáp án D0(a)).

## §1. (a) Tay robot khớp rõ — sư phạm: giúp đọc trạng thái tay hay chỉ đổi hình thức?

### 1.1 Tay hiện tại truyền trạng thái bằng cái gì

Tay ảo 3D hiện tại (`LabViewport3D.tsx:4432-4448`): một material chung cho cả tay (xanh dương `0x38bdf8` lúc chưa cầm, cam lúc đang cầm, mờ dần khi mất tay); khớp là cầu `SphereGeometry(0,008)` (bán kính 8 mm); đoạn ngón là capsule `CapsuleGeometry(0,006, 1, 4, 8)` (bán kính 6 mm); 21 khớp + 21 đoạn nối 21 landmark; **không có tấm lòng bàn tay, không có vòng phát sáng riêng, không phân biệt màu theo ngón**. Chú thích trong code ghi rõ: "không chi tiết từng khớp nhỏ" và "gộp luôn vai trò 'vòng phát sáng' của Vòng 26 §2.8 — không làm vòng riêng".

Overlay 2D trên camera (`HandCameraPanel.tsx:516-557`): nối 21 landmark bằng nét 2–3 px (xanh lá `#48D6A0`, tay neo cam `#F59E0B`); mọi landmark là chấm vàng `#F5C542` bán kính 4 px; chấm lm9 bán kính 9 px (xanh dương `#38BDF8` cho tay dẫn, cam cho tay neo).

Như vậy trạng thái tay (chưa cầm / đang chụm / đang cầm / chụm trượt) hiện được mã hoá bằng **hai kênh duy nhất**: (1) màu toàn tay (xanh dương/xanh lá → cam → amber nhạt); (2) hình học khung xương (vị trí tương đối của 21 landmark). Kênh (2) là kênh duy nhất cho học sinh biết *tư thế ngón* — ví dụ phân biệt "chụm thật" (ngón trỏ + cái khép, 3 ngón kia xòe — G2) với "nắm đấm" (cả 5 ngón cuộn — G4) hay "chụm trượt" (chụm đã nhận nhưng chưa chạm vật — cam nhạt). Nhưng khớp chỉ 8 mm, cùng màu với đoạn ngón 6 mm, nên trên màn hình khớp và đoạn ngón hoà vào nhau thành một "que xương" liền mạch — học sinh không đọc được góc khớp bằng mắt, chỉ suy ra từ màu.

### 1.2 Tay robot thay đổi kênh nào

Quyết định đã chốt: cầu khớp to hơn + vòng phát sáng, đoạn ngón là thanh cứng riêng, khe hở nhỏ ở khớp; giữ mã màu cũ. Thay đổi này tác động đúng vào kênh (2):

- **Khớp thành "điểm đọc" riêng biệt.** Cầu khớp to hơn + vòng phát sáng làm mỗi khớp thành một mốc thị giác riêng, tách khỏi đoạn ngón. Góc gập của từng ngón đọc được qua vị trí tương đối của 3 cầu khớp liên tiếp (MCP–PIP–DIP), thay vì phải suy ra từ đường cong của cả ngón. Học sinh thấy được chụm đang hình thành (hai cầu khớp ngón trỏ + ngón cái tiến lại gần nhau) trước khi hệ thống đổi màu sang cam — tức là thấy được *quá trình*, không chỉ *kết quả*.
- **Đoạn ngón thành "thanh cứng" có khe hở.** Khe hở nhỏ ở khớp ngắt tính liên tục thị giác của ngón thành các đoạn thẳng riêng — mắt đọc được hướng của từng đốt ngón, thay vì một đường cong liền. Đây chính là cách tay robot trong ảnh user gửi truyền đạt tư thế: mỗi đốt là một khối riêng, khớp là bản lề.
- **Chẩn đoán D0-3 trở nên nhìn thấy được.** D0-3 (chụm nhón thật: 3 ngón giữa/áp út/út xòe hay cuộn — Phiên 15 §0.3, vẫn CHƯA CÓ đáp án) là câu hỏi về tư thế ngón lúc chụm. Tay xương hiện tại không cho giáo viên/học sinh thấy rõ 3 ngón kia đang xòe hay cuộn; tay robot làm cho câu trả lời hiện ra trên màn hình — giáo viên nhìn tay ảo là biết học sinh đang chụm kiểu nào. Đây là lợi ích sư phạm phụ nhưng thật: hình dạng mới biến một câu hỏi chẩn đoán (D0-3) thành quan sát trực tiếp.

### 1.3 Hai điều kiện để lợi ích trên thành hiện thực (xem CM-16-S-7)

- **Vòng phát sáng phải dùng màu trạng thái.** Nếu vòng có màu cố định (ví dụ vàng phát sáng mọi lúc), học sinh nhận hai tín hiệu mâu thuẫn: màu tay nói "chưa cầm" (xanh) nhưng vòng nói "vàng" (không rõ nghĩa). Vòng phải dùng chung material trạng thái với tay (xanh/cam/amber nhạt) — điều này khớp với ràng buộc chunk của TQ (dùng chung geometry/material, không tạo material riêng cho từng khớp).
- **Khớp to hơn không được che vật.** Tay ảo di chuyển ngay trên vật đang cầm và trên đĩa cân. Khớp quá to sẽ che vật nhỏ (nhiệt kế, quả cân chuẩn, giấy pH) và che tâm đĩa cân lúc ngắm đặt. Cần trần bán kính khớp trong doc thiết kế V55 (đề xuất ≤ 12 mm, Kỹ thuật chốt số) + kiểm tra che khuất bằng harness.

### 1.4 M2 có phải đo lại sau V55 không

Phiên 15 §6 (M2): "Đo lại sau mọi vòng đổi cửa pose / luật màu". V55 không đổi cửa pose (tỉ lệ chụm < 0,30 của P1 giữ nguyên) và không đổi luật màu (xanh/cam/amber nhạt giữ nguyên) — theo chữ thì M2 **không bắt buộc** đo lại. Nhưng mã hoá trực quan đổi (khớp to + vòng phát sáng) nên tốc độ học sinh *nhận ra* màu cam có thể đổi (nhanh hơn vì diện tích màu lớn hơn, hoặc chậm hơn nếu vòng phát sáng gây nhiễu). Đề xuất: đo spot-check M2 (≥ 8/10) trong nghiệm thu V55, không cần buổi đo đầy đủ — đồng ý UD-16-S-6 (ghi chú CM-16-G-1).

## §2. (b) Ba điểm điều khiển — ba kỹ năng, ba tiêu chí

### 2.1 Ra/vào (chiều sâu) — kỹ năng nhắm theo Z bằng thước đo cỡ tay

- **Cơ chế hiện tại.** Z của tay ảo suy ra từ cỡ tay (`depthFromHandSize`, lật dấu ở V49 theo đáp án D0(b): tay lại gần camera → tay ảo đi SÂU VÀO, Z−); hiệu chuẩn 2 điểm (gần ~40 cm / xa ~70 cm); phủ M1-Z 0,975 m ≥ 0,80 m (`INTL_VONG49_MAP_CHIEU_SAU.md:121`); kẹp tốc độ 1,5 m/s, commit 50 ms, Z t90 = 429 ms (`INTL_VONG48_TOC_DO.md:51`).
- **Giới hạn đã đo (harness, chưa phải tay thật).** Nhiễu giữa đoạn hiệu chuẩn 2 điểm: jitter 5% → σ 10–14 mm, vượt M6-a (10 mm) (`INTL_VONG49_MAP_CHIEU_SAU.md:54`); V52 đo lại và bác cả 2 ứng viên lọc, không sửa lọc. Nghĩa là: tay ảo ở giữa đoạn có thể rung ±1 cm theo Z ngay cả khi tay thật đứng yên — học sinh ngắm vào một độ sâu cố định (tâm đĩa cân) sẽ thấy tay ảo rung quanh mục tiêu.
- **M1-Z đo độ phủ, không đo độ chính xác dừng.** M1-Z (Phiên 15 §6): tay ở 40–70 cm phải phủ được Z ≥ 0,80 m, từ ≤ −0,30 m tới ≥ +0,40 m. Đây là tiêu chí *phạm vi* — tay có tới được mọi độ sâu không. "Ra/vào khó" mà user báo không phải là không tới được, mà là **không dừng đúng độ sâu mục tiêu** (đĩa cân ở một Z cố định; kệ ở Z = −0,450 m). Không có tiêu chí nào hiện tại đo "dừng đúng độ sâu mục tiêu". Đề xuất (CM-16-S-6): V56 giữ M1-Z làm tiêu chí đạt + thêm chỉ số chẩn đoán "sai số Z lúc buông" (Z tay lúc buông − Z tâm đích, ghi từ log thả tay) trong 50 lần đặt; chưa đặt ngưỡng pass/fail cho chỉ số này trước khi có số đo — chỉ ghi lại, đặt ngưỡng sau (như tiền lệ M5d/M5e ở Phiên 15 §6: ghi lại, chưa đặt ngưỡng).

### 2.2 Xoay vật — kỹ năng phối hợp 2 tay, ánh xạ gián tiếp

- **Cơ chế hiện tại (V51).** Twist 2 tay: cả 2 tay chụm (`bothPinching`, nới sang `isGrabPinch` P1 ở V51 §1.3) + xoay như vặn vô-lăng trong mặt phẳng ảnh; góc lấy từ góc vector giữa 2 tay; vùng chết 1°/khung, kẹp ±5°/khung, nợ vặn `psiDebtDeg` tích lũy phần dưới vùng chết (`INTL_VONG51_XOAY_KHUNG_NHIN.md` §1.2); dấu: SIGN = −1, khung tham chiếu "nhìn từ trên xuống, mép trước vật đi sang phải" = xoay phải; M5g (dấu xoay vật ≥ 8/10, đo buổi riêng) **chưa đo bằng tay thật**.
- **Vấn đề sư phạm 1 — cử chỉ khó, trùng tư thế với cầm 2 tay.** Twist dùng tư thế khởi đầu *giống hệt* cầm nắm 2 tay (`guidePinching` — 1 tay nắm + 1 tay chụm cầm vật lớn, roadmap G9): cả hai đều bắt đầu bằng 2 tay chụm. Hệ thống phân biệt bằng *chuyển động* (xoay vs tịnh tiến) qua máy trọng tài (`TwoHandGestureArbiter`); học sinh phân biệt bằng *tư thế* — mà tư thế thì giống nhau. Học sinh muốn xoay vật sẽ chụm 2 tay rồi... di chuyển — và hệ thống có thể hiểu thành cầm 2 tay (hoặc ngược lại). Đây là mơ hồ cố hữu của "hai lệnh, một tư thế khởi đầu". Phiếu D phải ghi học sinh *thử* cử chỉ nào và hệ thống *hiểu* thành cử chỉ nào (xem CM-16-S-5).
- **Vấn đề sư phạm 2 — ánh xạ gián tiếp.** Học sinh vặn tay như vô-lăng trong mặt phẳng *đứng* (đối diện camera) và vật yaw quanh trục *đứng* Y. Mô hình tâm trí ("vặn vô-lăng") không trùng với hiệu ứng (vật quay ngang trên bàn) — đây là ánh xạ phải *học*, không phải ánh xạ hiển nhiên như cầm–kéo (tay đi đâu, vật đi đó). Với học sinh lớp 6, cần phản hồi trực quan cho thấy chiều xoay trước khi commit (ví dụ mũi tên cong trên vật) — nếu không học sinh không biết mình sắp xoay đúng chiều hay ngược chiều cho tới khi vật đã xoay sai.
- **Vấn đề 3 — dấu chưa đo.** M5g đo buổi riêng theo khung đã chốt, nhưng user báo "chưa xoay vật bằng tay được" — chưa phân biệt được là **lỗi dấu** (vật xoay ngược chiều mong muốn → học sinh thấy "hỏng" và dừng) hay **lỗi cổng** (twist-intent không vào → không có gì xảy ra → cũng thấy "hỏng"). Phiếu D buổi xoay vật phải ghi chiều xoay QUAN SÁT ĐƯỢC (mép trước vật đi sang trái/phải), không chỉ "được/không được" (xem CM-16-G-5). V57 bắt đầu bằng chẩn đoán này, rồi chọn nhánh A (sửa twist 2 tay) hay B (thiết kế xoay 1 tay mới) — không gộp 2 nhánh (đồng ý TQ-16-S-2).

### 2.3 Đặt lên cân — kỹ năng nhắm 3 bậc tự do + thời điểm buông

- **Tiêu chí đề xuất: M3-đặt-lên-cân ≥ 40/50.** Anh em ruột của M3-đặt-lên-kệ đã có trong Phiên 15 §6 ("M3-đặt-lên-kệ: ≥ 40/50 đặt đúng mặt kệ (y = 0,138 m)"). Định nghĩa: trong 50 lần thử đặt vật lên đĩa cân bằng tay, số lần vật dock đúng vào đĩa cân (`attachmentSlot === 'balance-pan'`, y = 0,068 m) ≥ 40. Đo bằng cùng giao thức đếm như M3-đặt-lên-kệ (tính lần buông đầu tiên; buông lại sau khi trượt không tính vào 40/50, ghi riêng — như quy tắc M3 ở Phiên 15 §6). 0 vật lơ lửng (như M3). Đếm riêng loại trượt như M3 (tay xanh = pose chưa nhận; cam nhạt = chụm đã nhận nhưng chưa chạm vật). Không bịa tiêu chí không đo được: mọi số đều đếm được từ log thả tay + trạng thái scene.
- **Ba kỹ năng là ba họ rủi ro khác nhau** (bảng đối chiếu):
  | Kỹ năng | Bậc tự do | Tín hiệu chính | Tiêu chí | Vòng đề xuất |
  |---|---|---|---|---|
  | Ra/vào (chiều sâu) | Z (1 DOF) | Cỡ tay s/sRef | M1-Z (phủ ≥ 0,80 m) + sai số Z lúc buông (chẩn đoán) | V56 |
  | Xoay vật | Yaw (1 DOF, 2 tay) | Góc vector 2 tay trong mặt phẳng ảnh | M5g (dấu ≥ 8/10, buổi riêng) | V57 |
  | Đặt lên cân | X + Z + thời điểm buông (3 DOF) | Điểm buông + verdict dock | M3-đặt-lên-cân ≥ 40/50 | V58 |
  Chiều sâu là tiền đề của đặt lên cân (muốn đặt lên đĩa ở Z cố định thì phải tới được Z đó và dừng đúng chỗ đó) nên V58 đi sau V56. Xoay vật độc lập với đặt lên cân (cử chỉ khác, tiêu chí khác) nên thứ tự V57/V58 là quyết định lịch, không phải phụ thuộc — CM đồng ý thứ tự user liệt kê (chiều sâu → xoay vật → đặt lên cân, tức V56 → V57 → V58), khác đề xuất của UD (xoay vật sau đặt lên cân) — Điều hành phán quyết, ghi rõ bất đồng (xem §6).

## §3. (c) "Đặt vật lên cân" — workflow nào, guard nào, cơ chế thả tay nào

### 3.1 Workflow: WF-01 (KHTN 6 · Bài 4), bước 2 là bước đặt

WF-01 "Đo khối lượng và trừ bì (TARE) bằng cân điện tử" (`ExperimentWorkflows.ts:119-230`): KHTN 6 · Bài 4 (và KHTN 8 · Bài 14 đo khối lượng riêng); 4 bước. Bước đặt là **bước 2**: "Đặt cốc đong lên đĩa cân để đọc khối lượng vỏ cốc" — hướng dẫn: "Đặt cốc đong (Beaker 250ml) vào **chính tâm đĩa cân** để ghi nhận khối lượng bì ban đầu" (`m_bi ≈ 85,0 g`).

Không phải WF-11: WF-11 dùng lưới (gauze, mặt lưới y = 0,093 m) và đèn cồn, không dùng cân. V56 trong hàng đợi Phiên 15 ("tay đặt vật lên gauze") là đặt lên *lưới*, khác với đặt lên *cân* mà user báo. Hai đích đặt khác nhau (lưới y = 0,093 m, kệ y = 0,138 m, đĩa cân y = 0,068 m) — không gộp.

### 3.2 Guard bước 2 chấm bằng khối lượng, không chấm vị trí (CM-16-S-2)

Guard WF-01 bước 2 (`ExperimentWorkflows.ts`, `validationGuard` của `WF01-STEP-02`): tìm cân (`assetId.includes('BAL')`) + cốc (`assetId.includes('BKR'`); pass khi `measuredMassG > 10,0 g`. **Không kiểm tra cốc có đang ở trên đĩa cân không** (không xét `attachmentSlot === 'balance-pan'`, không xét `attachedToInstanceId`).

- **False-pass đã xác minh bằng đọc code:** đặt một vật khác lên đĩa (ví dụ quả cân chuẩn 50 g) trong khi cốc đong còn trên bàn → `measuredMassG` = 50 g > 10 g → guard pass bước 2 dù cốc chưa lên cân. Học sinh được điểm cho bước mình chưa làm — vi phạm nguyên tắc "không guard tự pass" (C-09/C-17).
- **"Chính tâm đĩa cân" không được chấm — và cũng không cần chấm riêng.** Hướng dẫn bước 2 đòi đặt "vào chính tâm đĩa cân", nhưng vật lý cân (loadcell cộng tổng khối lượng mọi vật trên đĩa — `App.tsx:2096`) không phụ thuộc vị trí đặt trong đĩa; và cơ chế dock đã snap vật về tâm đĩa khi dock thành công (verdict `centreX/centreZ` = tâm đĩa, `handRedockCheck.ts`). Nghĩa là: "tâm" đã được dock lo, guard chỉ cần kiểm tra *cốc có dock trên đĩa không* — không cần thêm kiểm tra "tâm" riêng. Đề xuất sửa: guard bước 2 kiểm tra `beaker.instanceState.attachmentSlot === 'balance-pan'` (và `attachedToInstanceId` là cân) trước khi xét khối lượng (xem CM-16-S-2). Sửa này thuộc phạm vi V58 (vòng đặt lên cân, cùng workflow) — không tách vòng riêng.

### 3.3 Ba cơ chế thả tay gây "đặt lên cân khó" (đã xác minh trong code)

**Cơ chế 1 — Đĩa ma ở cao độ mặt bàn, bị đĩa cân che khuất (CM-16-S-1, nghiêm trọng).**
Đĩa ma (ghost disc) là phản hồi đáp duy nhất của tay: lúc cầm, đĩa theo đích vật (tx/tz); lúc rơi, đĩa ở điểm đáp dự đoán (`LabViewport3D.tsx:6462, 6478`). Nhưng cao độ đĩa **luôn** là `BENCH_SURFACE_Y + 0,003` (`LabViewport3D.tsx:4459, 6462, 6478`) — kể cả khi điểm đáp là đĩa cân (y = 0,068 m) hay kệ (y = 0,138 m). Đĩa cân là tấm đặc hình chữ nhật bo tròn 28,4 × 24,4 cm (`createRoundedRectShape(0,142, 0,122, 0,020)`, `ProceduralLabModels.ts:3596`), mặt trên ở y ≈ 0,068 m. Đĩa ma bán kính 0,05 m đặt ở tâm đĩa, cao độ 0,003 m — tức là **nằm dưới tấm đĩa**, bị che từ mọi góc nhìn trên cao. Học sinh ngắm đặt lên cân thì mất đúng phản hồi duy nhất cho biết vật sẽ đáp ở đâu — phải ngắm "mù" bằng cỡ tay. Đây là cơ chế trực tiếp nhất gây ra phản hồi "đặt lên cân cũng khó".

**Cơ chế 2 — Điểm buông lấy ở CUỐI cửa sổ xác nhận 100 ms (CM-16-S-4).**
V52 G12 (`INTL_VONG52_TRUC_QUAN_VAT_LY.md` §1.1): 'release' phát với điểm tay lúc *phát* (sau 100 ms xác nhận), không phải điểm lúc *bắt đầu* buông. "Tay di chuyển trong 100 ms thì điểm cũ lệch tới ~10 cm". Khi đặt chính xác, học sinh mở ngón trong lúc tay còn đang di chuyển về phía đĩa (động tác tự nhiên: mở ngón đồng thời với di chuyển tới đích) — điểm đáp lệch tới 10 cm so với chỗ ngắm. Bán kính snap đĩa cân chỉ 0,165 m: độ lệch 10 cm ăn hết ~60% ngân sách. Học sinh phải học kỹ năng phụ "giữ tay đứng yên trong lúc mở ngón" mà hệ thống không dạy, không báo.

**Cơ chế 3 — Verdict dock xét điểm TAY, đĩa ma hiển thị đích VẬT (CM-16-S-3).**
`queryDropVerdicts` → `requestHandRedockVerdict(instanceId, point.x, point.z, ...)` (`App.tsx`): verdict redock dùng **điểm tay lúc buông**. Đĩa ma lúc cầm theo **đích vật** (tx/tz = `heldVisualTarget`, `INTL_VONG52_TRUC_QUAN_VAT_LY.md` §1.5: "đĩa/vạch ma lúc cầm theo ĐÍCH VẬT (tx/tz), không theo tay"). Đích vật = điểm tay + độ lệch lúc cầm (grab delta, `applyGrabDelta`) — độ lệch này tới 20 cm theo G2 ("Cầm vật gần nhất trong 20 cm", roadmap §6). Học sinh ngắm đĩa ma (vật) vào tâm đĩa cân, nhưng hệ thống xét điểm tay: nếu độ lệch lúc cầm lớn, điểm tay có thể ra ngoài bán kính redock 0,165 m dù đĩa ma đã ở tâm đĩa → vật rơi xuống bàn cạnh cân thay vì dock lên đĩa. Tần suất phụ thuộc độ lệch lúc cầm (thường vài cm, hiếm khi > 16,5 cm) nên đây là cơ chế phụ — phiếu D phải đo độ lệch tay–vật lúc buông để xác nhận tần suất (xem CM-16-S-3).

**Ngưỡng snap không phải nút thắt — không đổi.** Bán kính redock đĩa cân 0,165 m (`HAND_REDOCK_PAN_RADIUS_M`, `handRedockCheck.ts`) bao gần hết đĩa 28,4 × 24,4 cm (nửa rộng 0,142 m, nửa sâu 0,122 m); chỉ góc đĩa (cách tâm 0,187 m) nằm ngoài vòng snap. Học sinh không cần chính xác từng cm — chỉ cần đưa tay tới vùng đĩa. Đồng ý TQ: V58 **không đổi ngưỡng 0,165 m** trừ khi fixture chứng minh cần (ngưỡng tái dùng đúng số dock chuột; đổi là vòng riêng, cần hội đồng).

### 3.4 Luồng hướng dẫn thí nghiệm tỉ trọng tự động đặt mẫu lên cân (CM-16-S-9)

Ngoài workflow WF-01, còn luồng hướng dẫn thí nghiệm tỉ trọng (`OL3D-EXP-DENSITY-0001`): sang bước 2 thì `handleQuickWeighSpecimen()` tự động đặt mẫu lên đĩa cân (`App.tsx:3979`); bấm hàng đo khối lượng ở thanh dưới cũng nhảy tới bước 2 (`App.tsx:7022` → `handleChangeStudentGuidedStep(2)`; `StudentBottomPanelsRow.tsx:452`). Nghĩa là: **trong luồng hướng dẫn tỉ trọng, kỹ năng "đặt vật lên cân" được hệ thống làm thay theo thiết kế** — học sinh không luyện, không bị chấm kỹ năng này ở đó. Kỹ năng này chỉ được luyện/chấm trong workflow WF-01. Đây không phải lỗi (luồng hướng dẫn có mục đích khác: đo khối lượng riêng, không phải luyện đặt cân) — nhưng phải ghi rõ trong doc V58 để không ai tưởng "đặt lên cân" đã được luyện ở luồng hướng dẫn. Không đổi luồng hướng dẫn trong cụm tay (ngoài phạm vi).

## §4. (d) Giả định về thao tác tay chưa xác nhận ở lab thật

| # | Giả định | Trạng thái | Hệ quả nếu sai |
|---|---|---|---|
| D0-3 | Chụm nhón thật: 3 ngón giữa/áp út/út xòe hay cuộn lúc chụm (quyết fixture chụm-thật + cửa pose P1) | **CHƯA CÓ** (Phiên 15 §0.3) | Nếu học sinh chụm với 3 ngón cuộn, cửa P1 (đòi ≥ 1 trong 3 ngón xòe) loại chụm thật → cầm không bắt đầu. Tay robot làm tư thế này nhìn thấy được (xem §1.2) nên V55 giúp chẩn đoán, không sửa cửa pose. |
| M5g | Dấu xoay vật (SIGN = −1, khung "mép trước đi sang phải") đúng trên tay thật | **CHƯA ĐO** (harness only, V51 §1.2) | Nếu dấu ngược, học sinh thấy vật xoay ngược chiều mong muốn và dừng — trông như "không xoay được". Phiếu D phải ghi chiều quan sát được (CM-16-G-5). |
| Z-nhiễu | Nhiễu Z giữa đoạn σ 10–14 mm (harness, jitter tổng hợp 5%) đại diện cho tay thật | **CHƯA ĐO** (tay thật, ánh sáng lớp, camera máy trường) | Nhiễu thật có thể lớn hơn (ánh sáng yếu, camera thấp) → "ra/vào khó" nặng hơn số harness. V56 phải đo lại trên tay thật trước khi chọn biện pháp (không dùng lại số harness làm đích). |
| Đĩa ma | Đĩa ma là phản hồi đáp hiệu quả (học sinh nhìn đĩa để ngắm) | **CHƯA ĐO** (không có tiêu chí nào đo việc học sinh *dùng* đĩa) | Nếu học sinh không nhìn đĩa (chỉ nhìn tay/vật), sửa đĩa không cải thiện đặt lên cân. Phiếu D nên hỏi "lúc đặt lên cân em nhìn vào đâu (tay / vật / đĩa ma / đĩa cân)?" |
| Twist | Học sinh lớp 6 học được cử chỉ twist 2 tay (chụm 2 tay + vặn vô-lăng) trong 1 buổi | **CHƯA ĐO** (giả định thiết kế GĐ3/G8) | Nếu cử chỉ quá khó, V57 phải thiết kế cử chỉ mới (nhánh B) thay vì sửa twist. Phiếu D phải ghi cử chỉ học sinh *thử* (1 tay hay 2 tay). |
| M1-Z | Tay ở 40–70 cm phủ Z ≥ 0,80 m (harness) = tay thật phủ được như vậy | **CHƯA ĐO** (M1-Z tay thật chưa đo) | Nếu tay thật (trẻ em, tay nhỏ) không phủ hết, đĩa cân ở Z xa có thể ngoài tầm với — lúc đó "đặt lên cân khó" là vấn đề tầm với, không phải vấn đề ngắm. Phiếu D ghi cỡ tay + khoảng cách ngồi (như Phiên 15 §6 đã yêu cầu). |

## §5. Bảng phát hiện (xếp mức)

### Nghiêm trọng

**CM-16-S-1 — Đĩa ma ở cao độ mặt bàn, bị đĩa cân che khuất đúng lúc ngắm đặt.**
- Vị trí: `src/three-runtime/LabViewport3D.tsx:4459` (tạo đĩa, y = `BENCH_SURFACE_Y + 0,003`), `:6462` (lúc cầm), `:6478` (lúc rơi); tấm đĩa `src/three-runtime/ProceduralLabModels.ts:3596` (`createRoundedRectShape(0,142, 0,122, 0,020)`, mặt trên y ≈ 0,068 m).
- Hành vi hiện tại: đĩa ma luôn ở y = 0,003 m, kể cả khi điểm đáp là đĩa cân (y = 0,068 m) hay kệ (y = 0,138 m). Đĩa ma ở tâm đĩa cân nằm dưới tấm đĩa đặc 28,4 × 24,4 cm → bị che từ mọi góc nhìn trên cao.
- Hành vi đúng: đĩa ma ở cao độ điểm đáp (đĩa cân 0,068 / kệ 0,138 / bàn 0), hoặc có dấu hiệu khác khi đáp lên mặt nâng.
- Đề xuất sửa: V56 (phản hồi chiều sâu) nâng đĩa ma lên cao độ verdict; khóa bằng test harness (y đĩa == y điểm đáp). V58 kiểm chứng đầu-cuối bằng M3-đặt-lên-cân.
- Mức: nghiêm trọng (phản hồi đáp duy nhất mất đúng lúc cần nhất; cơ chế trực tiếp của phản hồi user "đặt lên cân khó").

**CM-16-S-2 — Guard WF-01 bước 2 chấm bằng khối lượng, không chấm vị trí đặt (false-pass).**
- Vị trí: `src/experiments/ExperimentWorkflows.ts`, `validationGuard` của `WF01-STEP-02`: pass khi `measuredMassG > 10,0 g`; không xét `attachmentSlot` / `attachedToInstanceId` của cốc.
- Hành vi hiện tại: vật khác (quả cân 50 g) lên đĩa trong khi cốc còn trên bàn → guard pass bước 2 dù cốc chưa lên cân.
- Hành vi đúng: guard kiểm tra cốc (BKR) đang dock trên đĩa cân (`attachmentSlot === 'balance-pan'` và `attachedToInstanceId` là cân) rồi mới xét khối lượng.
- Đề xuất sửa: sửa guard trong V58 (cùng workflow với vòng đặt lên cân, không tách vòng riêng); khóa bằng test guard (cốc trên bàn + quả cân trên đĩa → fail).
- Mức: nghiêm trọng (guard chấm sai = điểm dối; WF-01 là workflow mẫu KHTN 6 Bài 4).

### Nên sửa

**CM-16-S-3 — Verdict dock xét điểm TAY, đĩa ma hiển thị đích VẬT (hai mốc tham chiếu khác nhau).**
- Vị trí: `src/App.tsx` (`queryDropVerdicts` → `requestHandRedockVerdict(instanceId, point.x, point.z, ...)`); `src/three-runtime/LabViewport3D.tsx:6462` (đĩa theo tx/tz = đích vật); độ lệch lúc cầm tới 20 cm (roadmap §6 G2).
- Hành vi hiện tại: học sinh ngắm đĩa ma (vật) vào tâm đĩa cân, nhưng verdict xét điểm tay; độ lệch tay–vật lớn có thể đẩy điểm tay ra ngoài bán kính redock 0,165 m dù đĩa ma đã ở tâm đĩa → vật rơi xuống bàn cạnh cân.
- Hành vi đúng: verdict xét vị trí vật (điểm đáp dự đoán), hoặc đĩa ma hiển thị cả điểm tay để học sinh biết mốc nào đang được xét.
- Đề xuất sửa: V58 chẩn đoán từ phiếu D (đo độ lệch tay–vật lúc buông) rồi chọn 1 trong 2 phương án; **không đổi ngưỡng 0,165 m** (đồng ý TQ).
- Mức: nên sửa (cơ chế thật nhưng tần suất chưa biết — phụ thuộc độ lệch lúc cầm, thường vài cm).

**CM-16-S-4 — Điểm buông ở CUỐI cửa sổ xác nhận 100 ms: tay còn di chuyển lúc mở ngón thì điểm đáp lệch tới ~10 cm.**
- Vị trí: `docs/implementation/INTL_VONG52_TRUC_QUAN_VAT_LY.md` §1.1 (G12); `src/hand-tracking/handSession.ts` (điểm buông = điểm tay lúc phát 'release').
- Hành vi hiện tại: học sinh mở ngón trong lúc tay còn di chuyển về phía đĩa → điểm đáp lệch tới 10 cm so với chỗ ngắm; bán kính snap 0,165 m chỉ còn ~6,5 cm ngân sách.
- Hành vi đúng: học sinh được dạy/báo "giữ tay đứng yên lúc mở ngón" (hint khi thả trên đĩa cân); phiếu D ghi vận tốc tay lúc buông.
- Đề xuất sửa: V58 thêm hint giữ-yên-lúc-buông khi thả trên đĩa cân + đo vận tốc tay lúc buông trong phiếu D. Không đổi cửa sổ 100 ms trong cụm tay (đổi là vòng riêng về máy ý định).
- Mức: nên sửa.

**CM-16-S-5 — Twist xoay vật: trùng tư thế với cầm 2 tay; dấu chưa đo; cử chỉ khó.**
- Vị trí: roadmap §6 G8/G9; `docs/implementation/INTL_VONG51_XOAY_KHUNG_NHIN.md` §1.2–1.3; Phiên 15 §6 (M5g chưa đo).
- Hành vi hiện tại: twist (2 tay chụm + vặn vô-lăng) trùng tư thế khởi đầu với cầm 2 tay (G9); hệ thống phân biệt bằng chuyển động, học sinh phân biệt bằng tư thế — mà tư thế thì giống nhau. Dấu xoay vật (SIGN = −1) chỉ đo trong harness, chưa đo tay thật.
- Hành vi đúng: V57 bắt đầu bằng chẩn đoán từ phiếu D (học sinh thử xoay bằng 1 tay hay 2 tay? twist-intent có vào không? chiều xoay quan sát được là gì?) rồi chọn nhánh A (sửa twist 2 tay) hay B (thiết kế xoay 1 tay mới). Không gộp 2 nhánh.
- Đề xuất sửa: doc thiết kế V57 có 2 nhánh + câu hỏi chẩn đoán bắt buộc; nghiệm thu bằng M5g đo buổi riêng.
- Mức: nên sửa (đồng ý TQ-16-S-2).

**CM-16-S-6 — M1-Z đo độ phủ chiều sâu, không đo độ chính xác dừng ở độ sâu mục tiêu.**
- Vị trí: Phiên 15 §6 (M1-Z: phủ Z ≥ 0,80 m, tay 40–70 cm).
- Hành vi hiện tại: không có tiêu chí nào đo "dừng đúng độ sâu mục tiêu" (đĩa cân ở Z cố định; kệ ở Z = −0,450 m). "Ra/vào khó" là khó dừng đúng chỗ, không phải khó phủ hết dải.
- Hành vi đúng: V56 giữ M1-Z làm tiêu chí đạt + thêm chỉ số chẩn đoán "sai số Z lúc buông" (Z tay lúc buông − Z tâm đích, ghi từ log thả tay) trong 50 lần đặt; chưa đặt ngưỡng pass/fail trước khi có số.
- Đề xuất sửa: ghi chỉ số chẩn đoán vào doc thiết kế V56; đặt ngưỡng sau khi có số (như tiền lệ M5d/M5e ở Phiên 15 §6).
- Mức: nên sửa.

**CM-16-S-7 — Tay robot: vòng phát sáng phải dùng màu trạng thái; khớp to không được che vật.**
- Vị trí: `src/three-runtime/LabViewport3D.tsx:4432-4448` (material chung hiện tại; khớp r = 0,008 m; đoạn r = 0,006 m).
- Hành vi hiện tại (thiết kế V55 chưa viết): chưa quy định màu vòng và trần cỡ khớp.
- Hành vi đúng: vòng phát sáng dùng chung material trạng thái với tay (xanh/cam/amber nhạt) — khớp với ràng buộc chunk của TQ (không tạo material riêng cho từng khớp); khớp có trần bán kính (đề xuất ≤ 12 mm, Kỹ thuật chốt số); kiểm tra che khuất vật nhỏ (nhiệt kế, quả cân, giấy pH) và tâm đĩa cân bằng harness.
- Đề xuất sửa: doc thiết kế V55 ghi rõ 3 điểm trên; script verify V55 khóa.
- Mức: nên sửa.

**CM-16-S-8 — Guard WF-01 bước 1 còn dạng yếu (chấp nhận bất kỳ instance nào có `isPoweredOn`).**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:144`: `instances.find((i) => i.assetId.includes('BAL') || i.instanceState.isPoweredOn !== undefined)`.
- Hành vi hiện tại: bật bất kỳ thiết bị có nguồn nào (đèn, bếp...) cũng pass bước 1 "bật nguồn cân" — vế thứ hai khớp bất kỳ instance nào có trường `isPoweredOn`. `WORKFLOW_CATALOG_MAP.md:343` đã ghi "Sửa ở C-17: chỉ chấp nhận `BAL`" nhưng code hiện tại vẫn còn dạng yếu (C-17 chỉ sửa WF-07..WF-15, WF-01 không nằm trong phạm vi đó).
- Hành vi đúng: chỉ chấp nhận `BAL` (như catalog map đã ghi).
- Đề xuất sửa: sửa cùng V58 (cùng WF-01 với CM-16-S-2); khóa bằng test guard (bật đèn, không có cân → fail bước 1).
- Mức: nên sửa.

**CM-16-S-9 — Luồng hướng dẫn thí nghiệm tỉ trọng tự động đặt mẫu lên cân (kỹ năng đặt cân bị bỏ qua theo thiết kế).**
- Vị trí: `src/App.tsx:3979` (`handleQuickWeighSpecimen()` khi sang bước 2 thí nghiệm tỉ trọng); `src/App.tsx:7022` + `src/components/student/StudentBottomPanelsRow.tsx:452` (bấm hàng đo khối lượng → nhảy tới bước 2 → tự động đặt).
- Hành vi hiện tại: trong luồng hướng dẫn tỉ trọng, kỹ năng "đặt vật lên cân" được hệ thống làm thay — học sinh không luyện, không bị chấm kỹ năng này ở đó. Kỹ năng chỉ được luyện/chấm trong workflow WF-01.
- Hành vi đúng: ghi rõ trong doc V58 rằng luồng hướng dẫn tỉ trọng KHÔNG luyện kỹ năng đặt lên cân (theo thiết kế); không đổi luồng hướng dẫn trong cụm tay (ngoài phạm vi).
- Mức: nên sửa (ghi rõ, không sửa code).

### Ghi chú

**CM-16-G-1 — M2 đo spot-check sau V55 (không bắt buộc theo chữ, prudent theo thực tế).**
V55 không đổi cửa pose (P1 giữ nguyên) và không đổi luật màu nên M2 không bắt buộc đo lại theo Phiên 15 §6. Nhưng mã hoá trực quan đổi (khớp to + vòng phát sáng) nên đo spot-check M2 (≥ 8/10) trong nghiệm thu V55. Đồng ý UD-16-S-6.

**CM-16-G-2 — Tay robot và overlay 2D phải thể hiện cùng một tư thế.**
Hai bề mặt vẽ tay: avatar 3D (`LabViewport3D.tsx`) và overlay 2D (`HandCameraPanel.tsx:516-557`). Overlay là nơi học sinh thấy tư thế tay THẬT (camera), avatar là nơi thấy tay ẢO — hai hình không khớp thì học sinh không biết hệ thống đang "thấy" tư thế nào. Đồng ý UD-16-S-4 (phạm vi V55 bao cả hai chỗ). Chấm con trỏ lm9 (V53/M7) không được vòng phát sáng ở khớp 9 nuốt mất (đồng ý UD-16-S-6).

**CM-16-G-3 — "Đặt vào chính tâm đĩa cân" (hướng dẫn WF-01 bước 2) là thực hành tốt, không cần guard kiểm tra "tâm" riêng.**
Vật lý cân (loadcell cộng tổng khối lượng) không phụ thuộc vị trí đặt trong đĩa; cơ chế dock đã snap vật về tâm đĩa khi dock thành công. Hướng dẫn không sai; vòng sau không thêm kiểm tra "tâm" thừa.

**CM-16-G-4 — Phiếu test D chưa có: V55 làm trước được, V56–V58 chờ chẩn đoán từ phiếu.**
V55 (hình dạng) không phụ thuộc phiếu D nên làm trước được — đúng thứ tự user chốt. V56–V58 mỗi vòng có mục "Chẩn đoán từ phiếu D" bắt buộc trước khi chọn biện pháp sửa (đồng ý TQ). Nếu phiếu D vẫn chưa về lúc giao vòng thì vòng đó hoãn phần sửa, chỉ làm phần chuẩn bị không phụ thuộc số đo.

**CM-16-G-5 — Phiếu D buổi xoay vật phải ghi chiều xoay QUAN SÁT ĐƯỢC.**
Không chỉ "được/không được": ghi mép trước vật đi sang trái hay phải (theo khung M5g "nhìn từ trên xuống, mép trước đi sang phải" = xoay phải, V51 §1.2). Nếu không, không phân biệt được lỗi dấu vs lỗi cổng.

## §6. Đề xuất số vòng/phạm vi (cho Điều hành quyết)

| Vòng | Nội dung | Nghiệm thu (Chuyên môn) |
|---|---|---|
| **V55** | **Hình dạng tay robot khớp rõ** (visual only; không đổi cửa pose P1, không đổi luật màu; bao cả avatar 3D + overlay 2D; vòng dùng màu trạng thái; trần cỡ khớp; ngân sách chunk) | M2 spot-check ≥ 8/10; checklist đọc tư thế (chụm/cầm/trượt phân biệt được bằng mắt); harness xanh; chunk < 1.030.000 B |
| **V56** | **Chiều sâu (ra/vào)** — chẩn đoán từ phiếu D trước (nhiễu giữa đoạn? gain K_eff = 1,41? hiệu chuẩn trôi? đóng băng Z sai lúc?); sửa theo chẩn đoán; nâng đĩa ma lên cao độ điểm đáp (CM-16-S-1, vì đĩa là phản hồi chiều sâu) | M1-Z (phủ ≥ 0,80 m) + chỉ số chẩn đoán sai số Z lúc buông (ghi, chưa đặt ngưỡng) |
| **V57** | **Xoay vật** — chẩn đoán từ phiếu D (1 tay hay 2 tay? twist-intent có vào không? chiều quan sát được?) rồi chọn nhánh A (sửa twist 2 tay) hay B (thiết kế xoay 1 tay mới); không gộp 2 nhánh | M5g (dấu xoay vật ≥ 8/10, đo buổi riêng, khung "mép trước đi sang phải") |
| **V58** | **Đặt chính xác lên cân** — M3-đặt-lên-cân; sửa guard WF-01 bước 1 + bước 2 (CM-16-S-2/S-8); hint giữ-yên-lúc-buông (CM-16-S-4); chẩn đoán độ lệch tay–vật lúc buông (CM-16-S-3); ghi rõ luồng hướng dẫn tỉ trọng không luyện kỹ năng này (CM-16-S-9) | **M3-đặt-lên-cân ≥ 40/50** (đặt đúng đĩa cân, y = 0,068 m; tính lần buông đầu tiên; 0 vật lơ lửng; đếm riêng loại trượt như M3) |

- Hàng đợi cũ dời +4: WF-11 → V59–V61, WF-01 (V58 cũ) → V62, KT-04/05 → V63, C-20 → V64, guard → V65, S-9/S-10 → V66, kệ #19 → V67, mô hình nhiệt → V68, photogate → V69–V71, doc → V72. Đây là **đợt đổi số lần 2** (Phiên 15 §1.2 ghi đợt đổi số ở Phiên 15 là đợt duy nhất theo quy tắc Phiên 12 §7.1) — cần Điều hành ghi rõ như Phiên 15 §1.2 đã ghi đợt 1 (đồng ý TQ-16-S-6).
- **Bất đồng ghi rõ (không giấu):** UD đề xuất vòng xoay vật đi SAU chiều sâu + đặt lên cân (tức V56 chiều sâu → V57 đặt lên cân → V58 xoay vật). CM đồng ý TQ và thứ tự user liệt kê (chiều sâu → xoay vật → đặt lên cân, tức V56 → V57 → V58): xoay vật độc lập với đặt lên cân (cử chỉ khác, tiêu chí khác, không phụ thuộc), nên thứ tự V57/V58 là quyết định lịch, không phải phụ thuộc — và thứ tự user liệt kê là chiều sâu, xoay vật, đặt lên cân. Điều hành phán quyết.
- Điều kiện dừng (§3 điều lệ): CHƯA ĐẠT — còn phát hiện nghiêm trọng (CM-16-S-1, CM-16-S-2) và nên sửa làm được ở local; M5g/M1-Z/M3-đặt-lên-cân vẫn "chưa đo" bằng tay thật; phiếu test D chưa có.

## §7. Nguồn (để Điều hành đối chiếu)

- Quyết định user 2026-12-02 ~08:32 (chat chính) + MEMORY.md (phiếu test D buổi sáng chưa gửi; tay robot khớp rõ phương án 1; đặt lên cân khó).
- Phiên 15 `05-dieu-hanh-quyet-dinh.md` §0.3 (D0), §1.2 (hàng đợi V55–V68), §6 (M1–M7), §3 Q8 (khung M5g).
- `HAND_ROADMAP_IRONMAN.md` §0 (tầm nhìn, mã màu), §6 (G2 chụm, G4 nắm, G8 xoay 2 tay, G9 cầm 2 tay), §6.6 (vai trò nắm tay: đặt xuống nhẹ / tay neo).
- `INTL_VONG48_TOC_DO.md:51` (Z t90 = 429 ms; kẹp 1,5 m/s); `INTL_VONG49_MAP_CHIEU_SAU.md:54,121` (σ giữa đoạn 10–14 mm vượt M6-a; phủ M1-Z 0,975 m); `INTL_VONG51_XOAY_KHUNG_NHIN.md` §1.2–1.3 (twist, SIGN = −1, M5g); `INTL_VONG52_TRUC_QUAN_VAT_LY.md` §1.1, §1.5 (G12 điểm buông cuối cửa sổ; đĩa ma theo đích vật).
- Code đã đọc trực tiếp (ngày 2026-12-02): `LabViewport3D.tsx:4432-4448` (avatar tay), `:4459/:6462/:6478` (đĩa ma), `:10214-10260` (redock); `HandCameraPanel.tsx:516-557` (overlay 2D); `handRedockCheck.ts` (bán kính redock 0,165 m; tâm đĩa lệch 0,02 m); `handSession.ts` (đường thả tay, dock y đĩa cân 0,068 m); `App.tsx:2096` (loadcell cộng tổng khối lượng), `:3979/:7022` (tự động đặt mẫu), `queryDropVerdicts` (verdict dùng điểm tay); `ExperimentWorkflows.ts:119-230` (WF-01 bước 1–4 + guard); `ProceduralLabModels.ts:3596` (đĩa cân 28,4 × 24,4 cm); `WORKFLOW_CATALOG_MAP.md:343` (guard WF-01 bước 1 yếu, ghi "Sửa ở C-17").
