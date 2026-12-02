# PHIÊN 16 — BIÊN BẢN QUYẾT ĐỊNH CỦA ĐIỀU HÀNH

- Ngày: 02/12/2026. Trạng thái hệ thống lúc quyết: V53 (con trỏ tay→DOM) + V54 (UX dây nối) đã chốt kiểm định 2026-12-01 ~16:20 (local only, chưa đẩy lên GitHub; tsc 0, build 0, chunk chính **1.015.290 B**, đo lại trên đĩa `dist/assets/index-B507Of8L.js`, khớp doc V53/V54 §7). GĐ1–GĐ5 đã triển khai + kiểm định ở local. **Phiếu test D buổi sáng (bảng D) CHƯA CÓ** — user chưa gửi; mọi quyết định dưới đây không dựa vào số đo tay thật nào chưa có.
- Điều hành đọc trực tiếp: `01-tong-quan.md` (140 dòng), `02-chuyen-mon.md` (220 dòng), `03-ky-thuat.md` (198 dòng), `04-ung-dung.md` (332 dòng), điều lệ hội đồng §1.5/§2/§3/§5, biên bản Phiên 15 §1.2 (hàng đợi) + §6 (tiêu chí M1–M7), Phiên 12 §7.1, Phiên 11 §7.1, Phiên 15 §1.2 dòng 168 (câu quy tắc đổi số).
- Quyết định của user (chat chính, 2026-12-02 ~08:32, sau buổi test tay thật bản V54 — **đã chốt, phiên này không bàn lại**): (1) hình dạng tay ảo = **tay robot khớp rõ** (phương án 1): cầu khớp to hơn + vòng phát sáng, đoạn ngón là thanh cứng riêng, khe hở nhỏ ở khớp; giữ mã màu cũ (xanh dương/xanh lá lúc chưa cầm, cam lúc đang cầm, amber nhạt lúc chụm trượt); (2) 3 điểm phản hồi tay thật, đều thuộc điều khiển di chuyển: ra/vào (chiều sâu) khó; chưa xoay vật bằng tay được; MỚI: đặt vật lên cân cũng khó; (3) hướng: tập trung vào điều khiển di chuyển bàn tay + hình dạng bàn tay; thứ tự: hình dạng tay robot trước, rồi sửa điều khiển di chuyển (chiều sâu, xoay vật, đặt chính xác lên cân); (4) lập kế hoạch vòng tiếp theo: thiết kế trước rồi mới code; hội đồng quyết số vòng/phạm vi.

## §0. Đối chiếu chéo 4 báo cáo + 2 đính chính

### 0.1 Điểm 4/4 đồng thuận (đủ để quyết)

- **4 vòng tay mới, tách riêng:** V55 hình dạng tay robot → V56 chiều sâu → V57 xoay vật → V58 đặt chính xác lên cân; hàng đợi cũ dời +4. Không gộp V56+V57+V58 (3 họ rủi ro, 3 bộ tiêu chí — tiền lệ Phiên 15 §1.1 tách V47); không gộp V55 với V56 (visual-only vs logic map). Cả 4 báo cáo đề xuất cùng khung 4 vòng này (chỉ khác thứ tự V57/V58 — xem §1.1 mục 1).
- **V55 làm trước được, không phụ thuộc phiếu D** (hình dạng do user chốt; nghiệm thu bằng nhìn + harness). V56–V58 mỗi vòng bắt đầu bằng mục "Chẩn đoán từ phiếu D" bắt buộc trước khi chọn biện pháp sửa (tiền lệ Phiên 15 §0.3: không tune gain trước đáp án D0(a)).
- **Ngưỡng snap không đổi:** redock đĩa cân 0,165 m (`handRedockCheck.ts:105`) và snap lưới 0,05 m (WF11-2) giữ nguyên; đổi ngưỡng là vòng riêng, cần hội đồng.
- **Chunk là ràng buộc cứng:** V55 phải dùng chung geometry/material; vòng đầu đổi chunk phải bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng (tiền lệ V53/V54: 18 chỗ, 7 script).
- **Điều kiện dừng (§3 điều lệ): CHƯA ĐẠT** — cả 4 báo cáo đồng ý (xem §6).

### 0.2 Đính chính 1 — Ngưỡng báo động chunk 1.030.000 B KHÔNG khóa trong script (TQ-16-S-5 sai tiền đề)

- **Kiểm chứng của Điều hành (grep trực tiếp, 02/12):** `1030000` và `1.030.000` trong `scripts/` = **0 kết quả**. Ngưỡng 1.030.000 B chỉ xuất hiện trong doc V53 §2 và doc V54 §2 (mức cảnh báo từ review L5, P0-4). Check cứng trong script là chunk < **1.048.576 B**.
- **Hệ quả:** ngân sách V55 (và cả cụm) tính theo 2 mức: trần cứng 1.048.576 B (còn dư **33.286 B**), ngưỡng cảnh báo 1.030.000 B (còn dư **14.710 B**). Vượt ngưỡng cảnh báo không làm script fail, nhưng phải ghi rõ trong doc vòng + có biện pháp giảm chunk trong cùng vòng (không đẩy sang vòng sau). TQ-16-S-5 kết luận đúng (giữ dùng chung geometry/material) nhưng tiền đề "khóa trong script V53/V54 §5" là sai — ghi đính chính để vòng sau không đi tìm khóa không tồn tại.
- **Ước tính chunk V55 (~1,5–3 KB, KT §2) vừa dưới ngưỡng cảnh báo** — an toàn cả 2 mức. Ước tổng cả cụm V55–V58 ~6–12 KB: đủ dư tới trần cứng, sát ngưỡng cảnh báo — mỗi vòng phải ghi ngân sách chunk trong doc thiết kế.

### 0.3 Đính chính 2 — "Đợt đổi số duy nhất" (Phiên 12 §7.1) bị đọc sai — đợt đổi số lần 2 KHÔNG vi phạm quy tắc

- **Kiểm chứng của Điều hành (đọc trực tiếp):** Phiên 12 §7.1 là câu hỏi "Xác nhận solver giữ nhãn V43 và triển khai trước V42 — hay đánh lại số?" — một quyết định nhãn cụ thể, **không có quy tắc "chỉ đổi số một lần"**. Phiên 11 §7.1 cũng vậy (xác nhận A3 = V41 và đánh lại số, hay giữ nhãn cũ). Cả hai đều là quyết định nhãn từng trường hợp.
- **Câu gốc ở Phiên 15 §1.2 dòng 168:** "Đổi số V48→V50 / V49→V51: là đợt đổi số duy nhất **của đợt sắp xếp lại này** (quy tắc Phiên 12 §7.1). Vòng sau không đổi số nữa **cho tới khi có đợt sắp xếp lại mới do Điều hành tuyên bố**." — tức là quy tắc tự nó đã mở cửa: cấm đổi số lẻ tẻ, cho phép đổi khi có đợt sắp xếp lại mới do Điều hành tuyên bố.
- **Phán quyết:** đợt đổi số lần 2 này **không vi phạm quy tắc**, vì (a) quyết định mới của user 02/12 (ưu tiên cụm tay lên trước mọi việc khác, nối tiếp lệnh ưu tiên cụm tay 28/11 ~17:18) chính là một đợt sắp xếp lại mới; (b) phiên 16 này là tuyên bố của Điều hành về đợt sắp xếp lại đó; (c) tiền lệ: Phiên 15 tự nó đã đổi số (V48→V50, V49→V51) sau đợt đổi số ở Phiên 11 — đổi số không phải chuyện "một lần duy nhất trong đời dự án". Chi phí của đổi số (tham chiếu cũ lệch) được chặn bằng quy tắc grep + sửa theo Phiên 09 §1.3.5/§1.3.6 và Phiên 10 — giao cho V55 thực hiện (xem §2).
- **Ghi chú để tránh đọc sai lần sau:** trích dẫn "quy tắc Phiên 12 §7.1" trong Phiên 15 §1.2 là cách viết tắt cho nguyên tắc "tránh đổi số lẻ tẻ gây tham chiếu lỗi thời", không phải một điều cấm tuyệt đối. Từ phiên này, khi nhắc quy tắc đổi số thì trích nguyên văn Phiên 15 §1.2 dòng 168 (cả hai vế: "duy nhất của đợt sắp xếp lại này" + "cho tới khi có đợt sắp xếp lại mới do Điều hành tuyên bố").

### 0.4 Điểm còn nghi ngờ (ghi rõ, không giấu)

- **Phiếu D chưa về** nên mọi chẩn đoán chế độ lỗi của V56–V58 đều là ứng viên chưa xếp hạng (KT-16-S-1/S-2/S-3, CM-16-S-1/S-3/S-4, TQ-16-S-3/S-4). Biên bản này quyết **phạm vi + quy trình chẩn đoán**, không quyết **biện pháp sửa cụ thể** của V56–V58 — biện pháp do doc thiết kế từng vòng quyết sau khi đọc phiếu D.
- **"Đặt lên cân khó" chưa phân biệt được là khó ở khâu nào** (điểm buông trôi? nhiễu Z? thiếu tín hiệu dock? đĩa ma bị che?). Cả 4 báo cáo liệt kê cùng các ứng viên nhưng không có số đo để xếp hạng — V58 chẩn đoán rồi mới sửa.
- **Chưa biết user thử xoay vật bằng 1 tay hay 2 tay** (TQ-16-S-2, UD-16-G-6) — quyết định nhánh V57 hoãn tới khi phiếu D về (xem §1.1 mục 4).

## §1. QUYẾT ĐỊNH 1 — Thứ tự cụm tay + số vòng chính thức (đợt đổi số lần 2)

### 1.1 Phán quyết bất đồng (4 điểm, ghi rõ lý do)

| Bất đồng | Các bên | Phán quyết của Điều hành |
|---|---|---|
| **(1) Thứ tự V57/V58** — xoay vật trước hay đặt lên cân trước | UD: chiều sâu → đặt lên cân → xoay vật (đặt lên cân chặn WF-01 bước 2, xoay vật chưa chặn guard nào). TQ + CM + KT + thứ tự user liệt kê: chiều sâu → xoay vật → đặt lên cân (xoay vật độc lập với đặt lên cân). | **Chiều sâu → xoay vật → đặt lên cân (V56 → V57 → V58).** Lý do, theo thứ tự mạnh dần: (a) **thứ tự user liệt kê là tín hiệu chính** — user 02/12 liệt kê "chiều sâu, xoay vật, đặt chính xác lên cân"; hội đồng không đảo thứ tự user đã nêu khi không có lý do áp đảo. (b) **Xoay vật là khả năng không hoạt động** (hoặc là hồi quy của V51, hoặc là cử chỉ chưa tồn tại) — trong khi đặt lên cân là thao tác khó nhưng làm được (user đặt được, chỉ khó). Khả năng hỏng hẳn xếp trước thao tác khó. (c) **Lý do của UD là thật nhưng chưa đủ áp đảo:** đặt lên cân chặn việc học trung thực của WF-01 (KHTN 6 Bài 4) — nhưng guard bước 2 hiện false-pass (CM-16-S-2: pass khi khối lượng > 10 g dù cốc chưa lên đĩa), nên bài học không bị chặn cứng ở cổng phần mềm; vấn đề là trải nghiệm trung thực, không phải cổng chặn. (d) **Lý do phụ kỹ thuật:** tiêu chí M3-đặt-lên-cân đo trên tay thật và phụ thuộc Z ổn định; làm V57 ở giữa cho V56 một vòng vận hành tay thật trước khi đo chính xác M3-đặt-lên-cân ở V58. **Bất đồng của UD được ghi lại nguyên vẹn ở §5** (lý do của UD là đúng về tác động lớp học; phán quyết này là về thứ tự, không phải về tầm quan trọng của đặt lên cân). |
| **(2) V58 làm cơ chế đặt chung hay riêng cân** | TQ-16-G-3 + UD-16-G-5: cơ chế đáp cho đĩa cân nên thiết kế để dùng lại cho gauze (WF11-2). Không ai phản đối, chỉ chưa quyết phần chung đặt ở đâu. | **Cơ chế đặt CHUNG, làm ở V58.** V58 xây cơ chế phản hồi đặt chung (đĩa ma ở cao độ điểm đáp + tín hiệu dock cho tay + hint giữ-yên-lúc-buông), thiết kế để dùng lại cho gauze; vòng WF11-2 (nay V60) sau đó chỉ còn phần riêng lưới (hint trượt lưới, `place` vs `release` trên lưới). Phần riêng cân (guard WF-01, tiêu chí M3-đặt-lên-cân) ở lại V58. Ranh giới cứng: cơ chế chung **không đổi** thứ tự verdict 5 tầng (V31) và **không đổi** ngưỡng snap (đĩa cân 0,165 m; lưới 0,05 m) — hai ngưỡng này giữ nguyên theo thiết kế WF-11 và quyết định ở §0.1. |
| **(3) Đợt đổi số lần 2 có vi phạm quy tắc Phiên 12 §7.1 không** | TQ-16-S-6 nêu: Phiên 15 §1.2 ghi đợt đổi số đó là đợt duy nhất. | **KHÔNG vi phạm** (xem §0.3): quy tắc gốc cho phép đợt sắp xếp lại mới do Điều hành tuyên bố; quyết định user 02/12 là đợt sắp xếp lại mới và phiên 16 là tuyên bố đó. Ghi bảng đổi số đầy đủ ở §1.2 (như Phiên 15 §1.2 đã ghi đợt 1). |
| **(4) V57 nhánh A (sửa twist 2 tay) hay nhánh B (thiết kế xoay 1 tay mới)** | TQ-16-S-2 + CM-16-S-5 + UD-16-G-6: phụ thuộc phiếu D, chưa có dữ liệu để quyết. | **HOÃN QUYẾT tới bước thiết kế V57.** Quy tắc chọn nhánh (ghi vào doc thiết kế V57, không quyết trước): khi phiếu D về, trả lời 3 câu — (i) user đã thử cử chỉ nào (1 tay đang cầm, hay twist 2 tay)? (ii) twist-intent có vào không (có gì xảy ra không)? (iii) chiều xoay quan sát được là gì (mép trước vật đi sang trái/phải, theo khung M5g)? Nếu thử twist 2 tay → **nhánh A**: xác minh dấu `HAND_ROTATE_SIGN` trước (M5g), rồi mới nới cổng theo thứ tự (bán kính đích → thời gian xác nhận → điều kiện chụm), đo lại sau mỗi bước (như V48 tune theo thứ tự). Nếu thử xoay 1 tay → **nhánh B**: thiết kế cử chỉ mới (cổ tay xoay → yaw vật, sửa luật đóng băng Z cho trường hợp đang cầm). Nếu phiếu D không trả lời được 3 câu → parent hỏi user **một câu duy nhất** (1 tay hay 2 tay) trước khi viết thiết kế V57. **Người quyết nhánh: parent (Muse chính) ở bước thiết kế V57**, theo quy tắc trên — hội đồng không quyết trước khi có dữ liệu. |

### 1.2 Hàng đợi chính thức (số vòng chốt tại Phiên 16 — đợt đổi số lần 2)

**Đổi số so với Phiên 15 (ghi rõ để các vòng sau không nhầm):** cụm tay mới (hình dạng + chiều sâu + xoay vật + đặt lên cân) nhận **V55–V58**; hàng đợi cũ dời **+4**. Thiết kế WF-11 đã validate bởi L5 vẫn dùng được — chỉ dời số, không mất. Các doc đang sống nhắc số vòng cũ (GOAL.md, roadmap, doc V37 §1 bảng địa chỉ chuẩn, các doc vòng, thiết kế WF-11) phải grep + sửa theo bảng dưới trong vòng V55 (xem §2); biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại (tiền lệ Phiên 15).

| Vòng | Nội dung (phạm vi đóng băng) | Nghiệm thu |
|---|---|---|
| **V55** | **Tay robot khớp rõ (hình dạng tay ảo).** Visual-only: cầu khớp to hơn + vòng phát sáng (marker khớp, dùng màu trạng thái) + đoạn ngón thanh cứng riêng + khe hở nhỏ ở khớp; giữ mã màu (`handAvatarColorHex`), giữ mapping/logic tay→vật, giữ `poseHandAvatar` (chỉ đổi geometry/material tạo ở `createHandAvatarParts` + chỗ tạo avatar). Bao cả 2 chỗ vẽ (xem §2 — phán quyết về overlay 2D). Dùng chung geometry/material (tối đa 1–2 geometry dùng chung + 1 material dùng chung cho vòng). Không đụng: handMath map, handSession, guard, cursor V53. Kèm việc dọn số cũ (grep `docs/` theo bảng đổi số) + bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng. | Script verify mới (hình học avatar: số khớp/đoạn, bán kính khớp, vòng, khe hở; màu đồng bộ 3 trạng thái; kiểm tra "đọc trạng thái khi tắt màu"; fixture tay nhỏ) + hồi quy (V53/V54 + battery) + chunk ≤ 1.030.000 B (cảnh báo) và < 1.048.576 B (cứng). M2 spot-check ≥ 8/10; hồi quy M7 (con trỏ lm9 vẫn đọc được). M7 tay thật vẫn "chưa đo". |
| **V56** | **Chiều sâu ra/vào.** **Bắt đầu bằng mục "Chẩn đoán từ phiếu D" bắt buộc** (chế độ lỗi nào: nhiễu giữa đoạn? gain K_eff = 1,41? hiệu chuẩn 2 điểm trôi/mất theo phiên? đóng băng Z sai lúc? trễ lọc Z 0,5 Hz?), rồi mới chọn biện pháp sửa. Phạm vi: lưu hiệu chuẩn 2 điểm qua phiên (KT-16-S-2) + giảm trễ Z (KT-16-S-1) + hướng thứ ba cho nhiễu giữa đoạn (**không thử lại 2 ứng viên V52 đã bác** — KT-16-M-2) + **nâng đĩa ma lên cao độ điểm đáp** (CM-16-S-1: đĩa ma là phản hồi chiều sâu, sửa ở V56 để V58 đo M3-đặt-lên-cân trên phản hồi đã đúng). Không đổi map 1 điểm khi chưa có số đo. | M1-Z (độ phủ chiều sâu ≥ 0,80 m) + σ giữa đoạn ≤ 10 mm (M6-a) + chỉ số chẩn đoán "sai số Z lúc buông" (ghi từ log thả tay, 50 lần đặt; chưa đặt ngưỡng pass/fail trước khi có số — như tiền lệ M5d/M5e ở Phiên 15 §6). Đo bằng harness như V49, rồi đo tay thật ở nghiệm thu. |
| **V57** | **Xoay vật bằng tay.** **Bắt đầu bằng 3 câu chẩn đoán từ phiếu D** (xem §1.1 mục 4), rồi chọn **1 nhánh duy nhất**: nhánh A sửa twist 2 tay (xác minh dấu `HAND_ROTATE_SIGN` trước, rồi nới cổng theo thứ tự) hoặc nhánh B thiết kế cử chỉ xoay 1 tay mới (cổ tay xoay → yaw vật, sửa luật đóng băng Z cho trường hợp đang cầm). Không gộp 2 nhánh. Kiểm tra xung đột máy ý định tay B lúc twist (KT-16-G-2). | M5g (dấu xoay vật ≥ 8/10, đo buổi riêng, khung "mép trước đi sang phải") + tỉ lệ xoay thành công tay thật (nhánh A) hoặc tiêu chí cử chỉ mới ghi trong thiết kế V57 (nhánh B). |
| **V58** | **Đặt chính xác lên cân.** **Bắt đầu bằng mục "Chẩn đoán từ phiếu D" bắt buộc** (chế độ lỗi nào: điểm buông trôi? nhiễu Z? thiếu tín hiệu dock? đĩa ma bị che? độ lệch tay–vật lúc buông?). Phạm vi: **cơ chế phản hồi đặt chung** (tín hiệu dock cho tay — vòng snap + hint lúc cầm vật trên dock, KT-16-S-4; hint giữ-yên-lúc-buông, CM-16-S-4; chẩn đoán độ lệch tay–vật lúc buông, CM-16-S-3) — thiết kế để dùng lại cho gauze (xem §1.1 mục 2); **sửa guard WF-01 bước 1 + bước 2** (CM-16-S-2/S-8: bước 2 kiểm tra cốc dock trên đĩa trước khi xét khối lượng; bước 1 chỉ chấp nhận `BAL`); ghi rõ luồng hướng dẫn tỉ trọng không luyện kỹ năng này (CM-16-S-9). Không đổi ngưỡng redock 0,165 m; không đổi cửa sổ xác nhận buông 100 ms. | **M3-đặt-lên-cân ≥ 40/50** (tiêu chí mới, xem §3): đặt đúng đĩa cân (y = 0,068 m) trong 50 lần thử bằng tay; tính lần buông đầu tiên; 0 vật lơ lửng; đếm riêng loại trượt như M3. Hồi quy: V30/V31/V47/V52 không vỡ. |
| **V59** | **WF11-1** — thống nhất số liệu nhiệt + khóa false-pass s2/s3 (theo thiết kế WF-11; TRƯỚC khi triển khai phải tính lại công suất hiệu dụng từ vòng đun thật và grep lại địa chỉ — file thiết kế có ghi chú cẩn trọng này). | Theo thiết kế WF-11 (~38–42 asserts). |
| **V60** | **WF11-2** — tay đặt vật lên gauze (xây trên V47 + tái dùng cơ chế phản hồi đặt chung của V58; KHÔNG đổi ngưỡng snap 5 cm, không đổi thứ tự verdict 5 tầng V31). | Theo thiết kế WF-11 (~28–32 asserts). |
| **V61** | **WF11-3** — làm hoàn toàn bằng tay (N-5b: châm đèn bằng chụm-giữ + bấm đồng hồ bằng tay + detector HEATER_NO_PROTECTION). **§0 của vòng này PHẢI trả lời xung đột cử chỉ trước khi bàn giao** (KT Phiên 15): chụm-giữ 500 ms để châm đèn vs máy ý định phát 'grab' sau 150 ms giữ chụm — phương án: vùng cấm cầm quanh đèn khi tay trống và đứng yên, hoặc cử chỉ khác để châm đèn. Cùng xung đột cho tap trên đồng hồ bấm giây. N-5b nằm TRONG V61, không phải vòng riêng. | Theo thiết kế WF-11 (~28–32 asserts). |
| **V62** | WF-01 b.1 (guard bước 1). | — |
| **V63** | KT-04 + KT-05 gộp (live region panel-local + chuẩn hoá 4 điểm không có `focus:` + nhánh light của StudentGuidedStepPanel.tsx:236; kiểm tra computed-style thật trên trình duyệt, cả 2 theme). | — |
| **V64** | Rubric C-20 (đã duyệt số) + dự phòng S-17 "thử = 28,33" trong C-20. | — |
| **V65** | Nhóm guard (gồm vòng nối solver–hiển thị + các mục CM-13-S-4/S-5/G-3 gộp vào). | — |
| **V66** | S-9/S-10 (phần còn lại của hướng dẫn giáo viên). | — |
| **V67** | Cử chỉ kệ #19 (double-tap vật trên kệ → rơi xuống bàn; gồm toast UD-N-6). | — |
| **V68** | Mô hình nhiệt #20. | — |
| **V69–V71** | Photogate P1–P3 (thiết bị + timer + beam-break → guard + GUM + i18n → kiểm chứng). | — |
| **V72** | Vòng doc đầy đủ (catalog map 6 dòng CM-12-S-4 + CM-12-G-9 mô tả WF-04:375 + cập nhật bảng địa chỉ chuẩn doc V37 §1 theo đợt đổi số này + nit doc V51 §7 đã biết). | — |

**Mốc hoàn thành hàng đợi code: ~Vòng 72** (Phiên 15 ước ~Vòng 68 — lệch +4 vì cụm tay mới). Đây là ước tính, không phải cam kết thời gian. Các mục "gộp vào vòng chạm gần nhất" vẫn giữ nguyên hàng đợi: KT-11-S-2 (dây consent), KT-11-S-3 (cổng G6 ở registry:1899), UD-07-S-1 (nới bán kính cầm lại / toast), gói banner/registry (CM-14-S-1/S-2, UD-14-S-1/S-2, UD-14-G-1, TQ-14-S-6, KT-14-G-1/G-2). D0-3/D0-4/D0-5 vẫn mở (phiếu D có thể trả lời một phần).

**Ghi chú về V55 — bắt đầu được NGAY, không chờ phiếu D:** hình dạng tay robot không phụ thuộc số đo tay thật; nghiệm thu của nó là nhìn + harness. Phiếu D thu song song / ngay sau V55, **phải có trước V56** (V56 cần cỡ tay, khoảng cách ngồi, độ phủ Z thật làm đích đo — UD-16-S-8).

### 1.3 Quy tắc đổi số (ghi rõ để phiên sau không đọc sai)

- Đổi số chỉ xảy ra trong đợt sắp xếp lại do Điều hành tuyên bố (như Phiên 15 §1.2 dòng 168); không đổi số lẻ tẻ từng vòng.
- Mỗi đợt đổi số phải ghi bảng đổi số đầy đủ vào biên bản (như §1.2 trên) + giao 1 vòng dọn tham chiếu cũ (grep toàn bộ `docs/`, sửa theo bảng) — vòng dọn của đợt này là V55.
- Biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại (tiền lệ Phiên 15 §1.2).

## §2. QUYẾT ĐỊNH 2 — V55 tay robot khớp rõ: phạm vi đóng băng + nghiệm thu

### 2.1 Phán quyết về phạm vi 2D vs 3D (bất đồng UD/CM vs KT)

- **Các bên:** UD-16-S-4 + CM-16-G-2: bao cả hai chỗ vẽ (avatar 3D + overlay 2D) để học sinh nhận ra cùng một bàn tay. KT-16-M-5: chỉ làm 3D; overlay 2D là khung xương chẩn đoán, giữ nguyên.
- **Phán quyết: BAO CẢ HAI, nhưng không đối xứng.** Avatar 3D nhận đủ bộ robot (cầu khớp to + vòng phát sáng + thanh cứng riêng + khe hở). Overlay 2D nhận **bản nhẹ**: chấm khớp to hơn + vòng viền (stroke) quanh khớp + đoạn nối thành thanh riêng có khe hở nhỏ — cùng mã màu, chi phí chunk gần như bằng 0 (canvas). Lý do: học sinh nhìn panel camera rồi nhìn scene phải nhận ra cùng một bàn tay (UD/CM đúng về nhất quán); nhưng overlay vẫn phải giữ chức năng chẩn đoán — không được che video bằng chi tiết thừa (KT đúng về chức năng). Panel thu nhỏ 96×72 giữ khung xương đơn giản như hiện tại (UD-16-S-7), không ép chi tiết robot vào mini.
- **Bất đồng của KT được ghi lại ở §5** (KT đề xuất chỉ làm 3D; phán quyết này chấp nhận chi phí nhỏ ở 2D để đổi lấy nhất quán hình dạng).

### 2.2 Phạm vi đóng băng V55

| Hạng mục | Quyết định |
|---|---|
| Tay 3D (`LabViewport3D.tsx` :1092–:1165, :4436–:4495, :6396–:6470) | Cầu khớp to hơn (trần bán kính ≤ 12 mm, Kỹ thuật chốt số trong thiết kế — CM-16-S-7); vòng phát sáng quanh khớp (marker khớp, **dùng màu trạng thái**, không màu cố định); đoạn ngón đổi capsule → cylinder (thanh cứng, đầu phẳng); khe hở nhỏ ở khớp (rút ngắn mỗi đoạn 2×khe hở, giữ tâm — KT §2). |
| Overlay 2D (`HandCameraPanel.tsx` :495–:557) | Bản nhẹ: chấm khớp to hơn + vòng viền quanh khớp + đoạn nối có khe hở; cùng mã màu. Mini 96×72 giữ khung xương đơn giản. |
| Màu sắc | Giữ mã màu cũ (`handAvatarColorHex`, `handMath.ts`:532–:536): chưa cầm xanh dương (3D) / xanh lá (2D — ghi rõ khác màu theo bề mặt, không thống nhất ngầm, KT-16-M-4); chụm-trượt cam nhạt; đang cầm cam đặc. **Mọi bộ phận của một tay đổi màu đồng bộ** (khớp + đoạn + vòng cùng màu theo trạng thái — TQ-16-G-5). Vòng phát sáng là marker khớp, không phải vòng con trỏ 3D mà Q4/§6.10 cấm (TQ-16-G-2 — ghi rõ phân biệt này trong doc thiết kế V55). |
| Cỡ khớp | **Tỉ lệ với cỡ tay** (cùng hệ số scale với avatar, `HAND_AVATAR_SCALE_M` = 0,9) — khớp cố định sẽ nuốt ngón tay nhỏ (UD-16-G-2). Test harness với fixture tay nhỏ. |
| Không đụng | handMath map (Z, X/Y), handSession / máy ý định, guard/solver, cursor V53 (chế độ con trỏ), luật màu, cửa pose P1. |
| Chunk | Trần cứng < 1.048.576 B; ngưỡng cảnh báo 1.030.000 B (xem §0.2). Ước +1,5–3 KB. **Bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng** (KT-16-G-4, tiền lệ V53/V54). Nếu vượt ngưỡng cảnh báo thì có biện pháp giảm chunk trong cùng vòng. |
| Dọn số cũ | Grep toàn bộ `docs/` + sửa tham chiếu số vòng cũ theo bảng §1.2 (TQ-16-S-6). Cập nhật GOAL.md dòng 13 + roadmap dòng 3–4 (WF-11 V55–V57 → V59–V61). Không sửa biên bản các phiên cũ. |

### 2.3 Nghiệm thu V55

- **Script verify mới** (`scripts/verify-vong55-tay-robot.ts`): hình học avatar (21 khớp + 21 đoạn; bán kính khớp trong trần; vòng hiện diện ở khớp; khe hở > 0; đoạn là cylinder); màu đồng bộ 3 trạng thái (mọi bộ phận cùng màu); **kiểm tra "đọc trạng thái khi tắt màu"** (UD-16-G-1: render xám, chụm/cầm phân biệt được bằng hình dạng); fixture tay nhỏ (khớp không nuốt ngón); chunk 2 mức (cảnh báo + cứng).
- **Hồi quy:** V53/V54 + battery (đủ các vòng tay liên quan) xanh; **M2 spot-check ≥ 8/10** (CM-16-G-1, UD-16-S-6: luật màu không đổi nhưng kênh hình dạng đổi nên không giả định M2 tự đúng); **hồi quy M7** — chấm con trỏ lm9 (radius 9, V53) vẫn đọc được, không bị vòng phát sáng ở khớp 9 nuốt mất (UD-16-S-6, CM-16-G-2).
- **Ghi rõ trong doc V55:** "Tay đẹp hơn không có nghĩa là điều khiển tốt hơn — M3/M1-Z đo riêng sau các vòng điều khiển" (UD-16-G-4). M7 tay thật vẫn "chưa đo".
- **Thiết kế trước rồi mới code** (lệnh user 02/12): doc thiết kế V55 viết trước, parent kiểm chứng rồi mới giao triển khai — như nếp các vòng trước.

## §3. QUYẾT ĐỊNH 3 — V56–V58: quy tắc chẩn đoán trước + tiêu chí mới

### 3.1 Quy tắc chung (áp dụng cho cả 3 vòng điều khiển)

- Mỗi vòng có mục **"Chẩn đoán từ phiếu D" bắt buộc** ở đầu doc thiết kế: đọc phiếu D + đối chiếu D0-3/D0-4/D0-5, ghi rõ chế độ lỗi, rồi mới chọn biện pháp sửa. **Không bịa chế độ lỗi để làm sớm.** Nếu phiếu D vẫn chưa về lúc giao vòng thì vòng đó chỉ làm phần chuẩn bị không phụ thuộc số đo (ví dụ V56: lưu hiệu chuẩn; V58: tín hiệu dock), hoãn phần chốt hằng số.
- Phiếu D phải trả lời thêm (ghi vào yêu cầu thu phiếu): buổi sáng user có bấm hiệu chuẩn 2 điểm không (KT-16-S-2); trễ Z cảm nhận bao nhiêu (KT-16-S-1); cử chỉ xoay đã thử + chiều quan sát được (CM-16-G-5, UD-16-G-6); tỉ lệ đặt đúng đĩa trong 10 lần + lần trượt rơi đi đâu (UD-16-S-8); cỡ tay (khối lớp) + khoảng cách ngồi + độ phủ Z ở 40/50/60/70 cm (UD-16-S-2).

### 3.2 Tiêu chí mới: M3-đặt-lên-cân (M3-cân) ≥ 40/50

- **Định nghĩa (chấp nhận đề xuất của CM §2.3, UD-16-S-1):** trong 50 lần thử đặt vật lên đĩa cân bằng tay, số lần vật dock đúng vào đĩa cân (`attachmentSlot === 'balance-pan'`, y = 0,068 m) ≥ 40. Tính lần buông đầu tiên; buông lại sau khi trượt không tính vào 40/50, ghi riêng (quy tắc M3 ở Phiên 15 §6). 0 vật lơ lửng. Đếm riêng loại trượt như M3 (tay xanh = pose chưa nhận; cam nhạt = chụm đã nhận nhưng chưa chạm vật).
- **Ghi vào bảng tiêu chí M (Phiên 15 §6) ở vòng V58:** M3-đặt-lên-cân là anh em ruột của M3-đặt-lên-kệ (≥ 40/50, y = 0,138 m), đo bằng cùng giao thức đếm — không bịa tiêu chí không đo được.
- **M1-Z giữ nguyên + thêm chỉ số chẩn đoán** "sai số Z lúc buông" (CM-16-S-6): Z tay lúc buông − Z tâm đích, ghi từ log thả tay trong 50 lần đặt; chưa đặt ngưỡng pass/fail trước khi có số.

### 3.3 Phân công các phát hiện nghiêm trọng / nên sửa vào vòng

| Phát hiện | Vòng xử lý | Ghi chú |
|---|---|---|
| KT-16-S-1 (lọc Z 0,5 Hz, ì ~0,3 s) | V56 | Đo trễ Z đầu-cuối bằng tay thật (phiếu D) rồi mới chọn biện pháp. |
| KT-16-S-2 (hiệu chuẩn 2 điểm mất sau mỗi phiên) | V56 | Lưu hiệu chuẩn (sessionStorage như cờ camera V40, hoặc localStorage có nút xóa — thiết kế V56 quyết). Hỏi phiếu D buổi sáng có bấm hiệu chuẩn không. |
| KT-16-S-3 (cổng xoay vật 5 lớp, dấu chưa xác minh) | V57 | Xác minh dấu trước, rồi nới cổng theo thứ tự (bán kính đích → thời gian xác nhận → điều kiện chụm). |
| KT-16-S-4 (tay không có tín hiệu dock khi đặt lên cân) | V58 | Nối tín hiệu dock cho tay (tái dùng `evaluateLabDockingTarget`/`checkHandRedock` theo điểm tay đã lọc, cập nhật mỗi khung lúc đang cầm). |
| CM-16-S-1 (đĩa ma ở cao độ mặt bàn, bị đĩa cân che) | **V56** (không phải V58) | Đĩa ma là phản hồi chiều sâu — sửa ở V56 để V58 đo M3-đặt-lên-cân trên phản hồi đã đúng. KT đề xuất V58 (KT-16-M-3) — ghi bất đồng ở §5; Điều hành phán V56 vì đĩa ma phục vụ mọi đích cao (kệ 0,138 m, lưới 0,093 m, cân 0,068 m), không riêng cân. |
| CM-16-S-2 (guard WF-01 bước 2 false-pass) | V58 | Sửa guard trong V58 (cùng workflow); khóa bằng test guard (cốc trên bàn + quả cân trên đĩa → fail). |
| CM-16-S-8 (guard WF-01 bước 1 dạng yếu) | V58 | Cùng V58 (cùng WF-01); chỉ chấp nhận `BAL` (như catalog map đã ghi). |
| CM-16-S-3 (verdict xét điểm tay, đĩa ma hiển thị đích vật) | V58 | Chẩn đoán từ phiếu D (đo độ lệch tay–vật lúc buông) rồi chọn 1 trong 2 phương án; không đổi ngưỡng 0,165 m. |
| CM-16-S-4 (điểm buông cuối cửa sổ 100 ms, lệch tới ~10 cm) | V58 | Hint giữ-yên-lúc-buông khi thả trên đĩa cân + đo vận tốc tay lúc buông trong phiếu D. Không đổi cửa sổ 100 ms trong cụm tay. |
| CM-16-S-5 (twist trùng tư thế cầm 2 tay; dấu chưa đo) | V57 | Chẩn đoán từ phiếu D (cử chỉ đã thử + twist-intent có vào không + chiều quan sát được) rồi chọn nhánh A/B. |
| TQ-16-S-3 (đặt lên cân: redock đã có mà vẫn khó) | V58 | Chẩn đoán từ phiếu D; không đổi ngưỡng redock 0,165 m trừ khi fixture chứng minh cần. |
| TQ-16-S-4 (nhiễu giữa đoạn vượt M6-a) | V56 | Giữ M1-Z + σ ≤ 10 mm; hướng thứ ba, không thử lại 2 ứng viên đã bác. |
| UD-16-S-2 (chiều sâu chặn mọi đích; tay nhỏ khó hơn) | V56 | Đích đo phải đúng với tay học sinh lớp 6, không chỉ tay người lớn. |
| UD-16-S-3 (xoay vật 1 tay chưa có cử chỉ) | V57 | Xem §1.1 mục 4 (nhánh A/B). |

## §4. Backlog xếp hạng + mục dự phòng

**Backlog xếp hạng (tác động / rủi ro / công sức):**

1. **V55 tay robot khớp rõ** — user đã chốt; rủi ro thấp nhất (chỉ trực quan); mở đường cho phiếu D (giáo viên đọc được tư thế ngón — D0-3 thành quan sát trực tiếp).
2. **V56 chiều sâu** — chặn mọi đích (UD-16-S-2); 3 nguyên nhân gốc trong code (KT-16-S-1/S-2, TQ-16-S-4); tiền đề của V58.
3. **V57 xoay vật** — khả năng không hoạt động (hồi quy V51 hoặc cử chỉ chưa tồn tại); độc lập với V58.
4. **V58 đặt chính xác lên cân** — chặn việc học trung thực WF-01 (UD-16-S-1, CM-16-S-2); phụ thuộc V56 (trục Z) nên đi sau.
5. **V59 WF11-1** — thiết kế đã validate, không phụ thuộc phiếu D.
6. **V60 WF11-2** — tái dùng cơ chế đặt chung của V58.
7. **V61 WF11-3** — N-5b; §0 phải trả lời xung đột cử chỉ trước khi bàn giao.
8. **V62 WF-01 b.1 → V63 KT-04/05 → V64 C-20 → V65 guard → V66 S-9/S-10 → V67 kệ #19 → V68 mô hình nhiệt → V69–V71 photogate → V72 doc.**

**Mục dự phòng (nếu V55–V58 xong sớm hoặc phiếu D lâu về):** (1) WF11-1 (V59) — thiết kế validate, không phụ thuộc phiếu D; (2) D0-3/D0-4/D0-5 — đo chẩn đoán còn mở từ Phiên 15, phiếu D có thể trả lời một phần; (3) vòng doc dọn số cũ (grep `docs/` theo bảng đổi số Phiên 16) — đã giao một phần trong V55, phần còn lại dời V72.

## §5. Bất đồng còn lại (ghi rõ, không giấu)

1. **Thứ tự V57/V58 (UD vs TQ/CM/KT + user).** UD đề xuất chiều sâu → đặt lên cân → xoay vật vì đặt lên cân chặn WF-01 bước 2 (bài đầu tiên của chương đo lường) còn xoay vật chưa chặn bước guard nào. Điều hành phán ngược (chiều sâu → xoay vật → đặt lên cân) theo §1.1 mục 1: thứ tự user liệt kê + xoay vật là khả năng hỏng hẳn + guard WF-01 bước 2 hiện false-pass nên bài học không bị chặn cứng ở cổng phần mềm. Bất đồng này là về thứ tự, không phải về tầm quan trọng của đặt lên cân — V58 vẫn là vòng bắt buộc trong cụm.
2. **V55 chỉ 3D hay cả 2D (KT vs UD/CM).** KT đề xuất chỉ làm 3D, giữ overlay 2D nguyên (khung xương chẩn đoán). Điều hành phán bao cả hai, bản 2D nhẹ (§2.1) — đổi lấy nhất quán hình dạng với chi phí chunk gần bằng 0. Nếu lúc viết thiết kế V55 thấy bản 2D nhẹ vẫn che video chẩn đoán thì thiết kế được phép thu hẹp về "chỉ chấm khớp to hơn, không vòng viền" — nhưng không được bỏ 2D hoàn toàn mà không ghi lý do.
3. **Đĩa ma nâng cao độ ở V56 hay V58 (CM vs KT).** CM đặt ở V56 (phản hồi chiều sâu); KT đặt ở V58 (KT-16-M-3, cùng vòng đặt cân). Điều hành phán V56 (§3.3) vì đĩa ma phục vụ mọi đích cao, không riêng cân.
4. **Nhánh A/B của V57 hoãn quyết** (xem §1.1 mục 4) — không phải bất đồng về nội dung, mà là thiếu dữ liệu (phiếu D chưa có). Quy tắc chọn nhánh đã ghi rõ; người quyết là parent ở bước thiết kế V57.
5. **Drift roadmap GĐ1** ("không vẽ đủ 21 khớp" vs code vẽ đủ 21 khớp + 21 đoạn — TQ-16-G-1): không sửa roadmap §5 (ảnh chụp lịch sử, đã gắn nhãn ở V37); doc thiết kế V55 ghi rõ "thu gọn" đã được thay bằng "khớp rõ" theo quyết định user 02/12.

## §6. Điều kiện dừng (§3 điều lệ) — CHƯA ĐẠT

- Còn phát hiện mức **nghiêm trọng** làm được ở local: KT-16-S-1/S-2/S-3/S-4, CM-16-S-1/S-2, UD-16-S-1/S-2, TQ-16-S-1/S-2 (2 trong số này là thiếu dữ liệu/thiết kế, còn lại là lỗi/cơ chế trong code).
- Còn phát hiện mức **nên sửa** có tác động rõ rệt và làm được ở local (bảng §3.3).
- Checkpoint chuẩn vẫn giữ sau mỗi vòng: tsc 0, build 0, toàn bộ script verify xanh, chunk < 1.048.576 B.
- Mọi mục còn lại thuộc loại "chỉ kiểm được bằng tay thật / máy thật / giáo viên / lab sau merge" đã liệt kê rõ: M5g/M1-Z/M3-đặt-lên-cân/M2/M7 tay thật "chưa đo"; phiếu test D chưa có; D0-3/D0-4/D0-5 vẫn mở; 46 mục "chưa đo" + 33 giả định lab chưa xác nhận từ các phiên trước.
- **Không tuyên bố "HOÀN THIỆN (local)".** Tiếp tục vòng lặp: V55 → phiên 17 rà lại từ đầu.

## §7. Việc tiếp theo cho parent

1. **Kiểm chứng biên bản này** (đọc 4 báo cáo + 2 điểm kiểm chứng ở §0.2/§0.3) rồi giao triển khai theo từng vòng như thường lệ.
2. **Vòng tiếp theo: V55 tay robot khớp rõ** — viết doc thiết kế trước (theo lệnh user 02/12: thiết kế trước rồi mới code), parent kiểm chứng rồi mới giao code. Doc thiết kế V55 phải có: ngân sách chunk 2 mức (cảnh báo 1.030.000 B + cứng 1.048.576 B); bảng đổi số §1.2 để dọn tham chiếu cũ; trần bán kính khớp (đề xuất ≤ 12 mm); cách vẽ 2D nhẹ + mini; kiểm tra "đọc trạng thái khi tắt màu"; fixture tay nhỏ; ranh giới "không đụng" (§2.2).
3. **Thu phiếu test D** song song / ngay sau V55, **phải có trước V56** — kèm các mục hỏi ở §3.1 (hiệu chuẩn 2 điểm? trễ Z? cử chỉ xoay đã thử + chiều quan sát được? tỉ lệ đặt đúng đĩa + lần trượt rơi đi đâu? cỡ tay + khoảng cách ngồi + độ phủ Z 40/50/60/70 cm?).
4. **Không quyết chuyện đẩy GitHub trong phiên này** (điều lệ §5) — đẩy V6–54 theo kế hoạch đã chốt, cụm tay lên web ở lần đẩy sau (UD-16-G-3).
