# PHIÊN 15 — BIÊN BẢN QUYẾT ĐỊNH CỦA ĐIỀU HÀNH

- Ngày: 28/11/2026. Trạng thái hệ thống lúc quyết: V42 đã chốt kiểm chứng độc lập (script 52/0, battery 82/82, chunk 1.006.865 B); V46 95/0, V45 81/0, V44 66/0, V43 85/0 — tất cả còn xanh trong battery V42. Vòng 6–46 + V42 chỉ ở bản sao local, chưa lên web.
- Điều hành đọc trực tiếp: 01-tong-quan.md (895 dòng), 02-chuyen-mon.md (505 dòng), 03-ky-thuat.md (1.509 dòng), 04-ung-dung.md (1.526 dòng), PT_NGUYEN_NHAN_TAY_THAT_V46.md (418 dòng), bản tổng hợp NCKH (140 dòng), NCKH_TAY_CHIEU_SAU.md §1.4 + §5.4, điều lệ hội đồng §2/§3/§5/§6, thiết kế xoay khung nhìn (bảng Q1–Q5).
- Các file NCKH cá thể còn lại (#1, #2, #4, #5, #6, #7) Điều hành đọc qua bản tổng hợp + các phụ lục đối chiếu của 01/02/03/04 (trích dẫn kèm file:dòng, kiểm chứng chéo độc lập) — đủ để quyết thứ tự và tiêu chí; chi tiết triển khai từng vòng lấy từ chính các file NCKH đó khi giao vòng.

## §0. Đối chiếu chéo báo cáo 01 + cờ đỏ 87/8 + trạng thái D0

### 0.1 Sự cố 01-tong-quan.md — đối chiếu được gì, còn nghi ngờ gì

Agent phụ lục từng ghi đè mất 718 dòng báo cáo chính của 01 rồi khôi phục (file hiện 895 dòng). Không còn bản gốc để diff từng byte, nên Điều hành đối chiếu chéo mọi luận cứ quyết định của 01 với 3 báo cáo còn lại + PT + NCKH:

- **Đối chiếu được (4/4 nguồn khớp):** bảng 8 nguyên nhân gốc ở 01 §3.2 khớp 02 §1/§B, 03 §3/§3b.1 và bản tổng hợp NCKH §1 trên từng cơ chế (ngưỡng kệ s/sRef ≤ 0,497; cửa pose loại chụm thật; cổng 2 tay 40 ms/5 s; trễ cộng dồn ~300–500 ms; dấu Z; dải Z nén; xoay khung nhìn 0 code; con trỏ-tay→DOM 0 code). Số liệu fixture V46 (script tự điền s/sRef = 0,49 so với ngưỡng 0,497; biên chỉ 1,5%) ở 01 §2.2 khớp 02 §1 (CM-15-N-2) và 03 §2.1 (KT-15-S-1) độc lập. 8 phát hiện P2 của phụ lục 01 khớp 02 phụ lục B1–B8 và 03 §3b.1 trên cả 8 điểm.
- **Điểm 01 đứng một mình, nay đã có nguồn thứ hai:** P2 phát hiện 6(b) — mâu thuẫn quy ước dấu giữa thiết kế GĐ5 §2.2 và quy ước yaw của codebase — nay được Kỹ thuật xác nhận độc lập ở 03 §3b.1 mục (6) (đồng ý, phát hiện mới của NCKH #5) và được chốt khung tham chiếu đo ở §3 (Q8) dưới đây. Không còn là luận cứ chỉ-01 nữa.
- **Điểm 01 đứng một mình, Điều hành phán lại:** 01 cho rằng M1 vẫn nên chạy kèm M3 (trái PT §6.6). Phán quyết: PT §6.6 đúng cho bản V46 không đổi map; nhưng V47/V49 đổi map/clamp nên M1 phải đo lại sau mỗi vòng đổi map/clamp (NCKH #8 §4.2), không phải đo kèm mọi buổi M3. Ghi rõ ở §6 (M1).
- **Còn nghi ngờ (ghi rõ, không giấu):** không chứng minh được từng byte của 01 §0–§10 giống bản gốc trước khi bị ghi đè. Các quyết định trong biên bản này KHÔNG dựa vào luận cứ nào chỉ có trong 01 mà không có nguồn thứ hai. Nếu phiên sau phát hiện một câu trong 01 mâu thuẫn với 3 báo cáo còn lại, lấy 3 báo cáo còn lại + PT + NCKH làm chuẩn.

### 0.2 Cờ đỏ 87/8 — ĐÃ GIẢI QUYẾT, không phải hồi quy thật

Lần chạy lại script V46 ra 87/8 diễn ra giữa lúc V42 đang sửa file (lỗi thoáng qua lúc sửa — bài học đã biết: chạy kiểm định trong lúc agent khác đang sửa cùng file cho lỗi giả). Battery V42 chạy lại sạch 82/82 gồm V46 95/0, V45 81/0, V44 66/0. Điều kiện tiên quyết trong báo cáo 03 ("V45/V44 xanh lại trước khi bàn giao V1") ĐÃ THỎA — không cần chạy lại riêng V45/V44 trước V47.

### 0.3 Trạng thái D0 (đo chẩn đoán) — cập nhật tới 28/11 ~20:12

| Mục D0 | Trạng thái | Hệ quả |
|---|---|---|
| D0(a): 4 số HUD `?perf=1` (median inference, delegate, resolution, latencyMs) + trạng thái "2 TAY" | **CHƯA CÓ** — đã nhờ user từ 28/11, chưa gửi | Không quyết gain zoom trước đáp án này (§1, V50). V48 (tốc độ) chỉ chuẩn bị phần sửa cơ chế trong lúc chờ; phần tune gain theo số đo chờ D0(a). |
| D0(b): thí nghiệm chiều sâu 30 giây | **ĐÃ CÓ ĐÁP ÁN (user, 28/11 ~20:12)** — tay lại gần camera → tay ảo đi RA (về phía người) là SAI; user muốn tay lại gần → tay ảo đi SÂU VÀO trong không gian mô phỏng | **QUYẾT ĐỊNH: lật dấu map Z theo hướng này, gán vào V49** (§1). Không hỏi lại. Quy tắc đọc kết quả NCKH #3 §1.4 cho đúng trường hợp này: kỳ vọng B (sâu vào trong) + quan sát "về phía bạn" → LẬT DẤU. |
| D0-3: chụm nhón thật (3 ngón giữa/áp út/út xòe hay cuộn) | CHƯA CÓ | V47 làm theo phương án P1 (tỉ lệ < 0,30 + ≥ 1 trong 3 ngón xòe + không phải fist) — phương án này đúng cho cả hai trường hợp (cuộn hay xòe), nên V47 không chờ D0-3. D0-3 chỉ quyết fixture chụm-thật dùng trong test khóa. |
| D0-4: 10 lần M3 nền (kệ + bàn) | CHƯA CÓ | V47 đo nghiệm thu so với M3 sau sửa; nếu có D0-4 trước V47 thì so sánh trước–sau mạnh hơn. Không chặn V47. |
| D0-5: tay trái/phải + đã hiệu chuẩn chưa | CHƯA CÓ | V49 (hiệu chuẩn 2 điểm) không chờ D0-5 để triển khai; D0-5 chỉ quyết sRef dùng trong phiếu đo. |

Lưu ý bắt buộc (4/4 đánh giá viên đồng thuận, Điều hành nhắc lại): **mọi con số ms trong các file NCKH là ngân sách tính từ hằng số code, KHÔNG phải số đo thật.** Chưa có số đo nào trên máy user hay máy trường. Không dùng các con số này như số đo nghiệm thu. `latencyMs` trên HUD KHÔNG đo trễ đầu-cuối thật — nó chỉ đo dispatch→render (thường < 16 ms); trễ thật đo bằng M6-b/M6-c (đếm khung hình trên clip). Cổng Web Worker đòi `latencyMs` > 250 ms nên gần như không bao giờ mở với cách đo hiện tại — ghi nhận, không sửa trong cụm tay.

## §1. QUYẾT ĐỊNH 1 — Thứ tự cụm tay + số vòng chính thức

### 1.1 Phán quyết bất đồng

| Bất đồng | Các bên | Phán quyết của Điều hành |
|---|---|---|
| V47 gộp hay tách | TQ chính: V47 gộp (kệ+pose+chiều sâu+tốc độ); TQ phụ lục + CM phụ lục + UD phụ lục + KT: tách | **TÁCH.** Lý do (UD phụ lục, Điều hành đồng ý): kệ là điểm chặn vào bài học (học sinh không lấy được đồ thì không làm được bài), còn tốc độ chờ D0(a); gộp thì phần chờ D0(a) làm chậm cả phần kệ. Kệ nghiệm thu bằng M3, tốc độ nghiệm thu bằng M6 — hai bộ tiêu chí khác nhau trong một vòng thì một phần fail sẽ giữ cả vòng lại. |
| V47 chẩn đoán riêng hay không | TQ phụ lục: giữ V47 chẩn đoán; CM/UD/KT: D0 là chẩn đoán, không cần vòng code riêng | **KHÔNG có vòng chẩn đoán riêng.** D0 (đo, không code) chính là chẩn đoán. 3 số HUD còn thiếu (s/sRef lúc tay ở kệ, span 2 tay lúc zoom, hiệu vi phân P lúc xoay khung nhìn) gộp vào V47 như một việc nhỏ, vì fixture V47 cần đọc s/sRef. |
| Thứ tự chiều sâu | TQ phụ lục: chiều sâu sau tốc độ, trước zoom; UD phụ lục: chiều sâu ngay sau kệ, trước tốc độ; CM phụ lục: không tách vòng chiều sâu riêng | **Chiều sâu = V49, sau tốc độ (V48), trước zoom (V50).** Lý do: (i) NCKH #3 §5.4 — dính kệ theo X+cao làm trước trong V47, hiệu chuẩn 2 điểm + lật dấu làm sau; (ii) dấu Z lan sang P (xoay khung nhìn) và dấu xoay vật, nên chiều sâu phải xong trước zoom/xoay; (iii) đặt chiều sâu trước tốc độ (như UD) thì vòng tốc độ phải đo lại sau khi map Z đổi — tốn một lần đo M6 thừa. CM không tách vòng chiều sâu là thiếu sót: lật dấu + hiệu chuẩn 2 điểm + freezeZ là một họ rủi ro riêng, nghiệm thu bằng M1-Z chứ không phải M6. |
| V49 (xoay khung nhìn) có gộp sửa xoay vật không | CM: tách — xoay vật là vòng riêng ngay sau; UD: gộp có điều kiện (fail battery thì tách twist ra); KT: gộp (38 asserts) | **GỘP CÓ ĐIỀU KIỆN (theo UD).** Cùng cổng 2 tay, cùng buổi đo M5/M5g, cùng họ kẹp/gain. Lo ngại của CM (hai họ rủi ro trong một battery) được chặn bằng fixture riêng cho twist (F1/F8) và điều kiện tách: **nếu phần twist fail battery thì tách twist ra thành vòng riêng ngay sau V51, không giữ V51 lại.** |
| Con trỏ-tay→DOM trước hay sau WF-11 | TQ phụ lục: sau WF-11 (blast radius lớn); UD/CM/KT: sau V52, trước WF-11 | **TRƯỚC WF-11 (V53).** Đây là điểm (3) trong phản hồi test tay thật lần 2 của user ("mở cả màn hình vào chỉnh khu vực nút bấm") và thuộc cụm tay mà user ra lệnh ưu tiên tối đa ngày 28/11 ~17:18. Đẩy sau WF-11 là đẩy yêu cầu trực tiếp của user xuống sau 3 vòng không-phải-tay. Lo ngại blast radius của TQ được chặn bằng: thiết kế viết song song với V47–V52, triển khai thành vòng riêng với battery riêng, nghiệm thu bằng M7. |
| Thứ tự WF-11 | TQ phụ lục: V54–V56; KT: WF11-2 phải chờ V47+V48 | **WF-11 = V55–V57** (xem §1.2 — dịch +1 vì V54 là vòng UX dây nối, hạng mục user báo chặn). Điều kiện của KT được thỏa: V47+V48 xong trước V56. |

### 1.2 Hàng đợi chính thức (số vòng chốt tại Phiên 15 — đợt đổi số này là đợt duy nhất theo quy tắc Phiên 12 §7.1)

**Đổi số so với Phiên 14 (ghi rõ để các vòng sau không nhầm):** "V48 zoom" ở Phiên 14 nay là **V50**; "V49 xoay khung nhìn" ở Phiên 14 nay là **V51**. Các doc đang sống nhắc "V48 zoom"/"V49 xoay khung nhìn" thì vòng V50/V51 sửa lại khi chạm tới (grep toàn bộ `docs/`, theo nguyên tắc Phiên 10); biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại.

| Vòng | Nội dung (phạm vi đóng băng) | Nghiệm thu |
|---|---|---|
| **V47** | **Lấy đồ kệ (cầm nắm).** Hàm thuần dùng chung `isGrabPinch()` theo phương án P1 (tỉ lệ chụm < 0,30 + ≥ 1 trong 3 ngón giữa/áp út/út xòe + không phải fist) — nới ở lối vào `HandIntentMachine`, không sửa `classifyFingerPose` dùng chung; dùng chung cho máy ý định + panel dispatch `pinching` (đồng bộ màu cam). Dính kệ theo X + cao (không chỉ Z sâu): tay ở mép sau bàn (Z ≤ −0,40 m) + cao trong dải nới [0,03, 0,32] m → coi như đã ở kệ; miễn trừ lọc/kẹp cho bước dính kệ; freezeZ tách lý do + mở lại từ cả 2 slot. Sửa G9 (tap cướp grab), G6 (điểm tay trễ pha tới `findNearest`), G11 (vật cầm bị kẹp Z −0,385 m), G10 (vị trí kệ hiển thị lệch logic 0,16 m); biên X vùng kệ `\|x\| ≤ 0,69` m; phản hồi ra-khỏi-khung chạy cả khi đang cầm vật. Thêm 3 số HUD còn thiếu. Test khóa T-1–T-11 bằng fixture chụm-thật (3 ngón cuộn) + xòe-thật — KHÔNG tự điền s/sRef lý tưởng; fixture phải đi qua `classifyFingerPose` với landmark chụm-thật. **Điều kiện T-3 (KT):** điểm kệ đã snap → qua kẹp+lọc 10 khung → `findNearest` vẫn chọn đúng vật kệ ở khung chụm; T-3 fail thì V47 chưa xong. | M3 (§6). Ghi tỉ lệ cầm trượt theo loại (tay xanh = pose chưa nhận; cam nhạt = chụm đã nhận nhưng chưa chạm vật). Tỉ lệ cầm nhầm ≤ 1/50 (test khóa chống dính nhầm: tay ở mép sau bàn, cao 0,10 m, không có ý định lấy đồ kệ → KHÔNG được snap lên kệ hay cầm vật kệ). |
| **V48** | **Tốc độ (trễ). Sửa CƠ CHẾ kẹp→lọc nối tiếp trước, rồi mới tune hằng số** (KT-15-S-2: kẹp rồi lọc với điểm đã lọc làm gốc khung sau bóp tốc độ hiệu dụng trục Z xuống ~0,094 m/s — nới kẹp một mình chỉ nâng Z lên ~0,14 m/s, không đủ). Sau đó, theo thứ tự: β One Euro → kẹp 1,0 → 1,5 m/s → damp vật λ 14 → 20 → commit 100 → 50 ms; đo lại sau mỗi bước, dừng khi đạt tiêu chí M6 (§6). Harness đo đầu-cuối + sửa cơ chế được CHUẨN BỊ song song trong lúc chờ D0(a) (không cần đáp án D0, chỉ cần hằng số code). Nếu median inference > 50 ms thì ưu tiên giảm tải inference trước, không tăng gain map. Không đụng: zoom tracker, twist, view-rotation, guard/solver/rubric, bestD 0,2 m. | M6 (§6). M6-b/M6-c đếm khung hình trên clip, không dùng `latencyMs`. |
| **V49** | **Map chiều sâu.** (1) **Lật dấu map Z theo đáp án D0(b): tay lại gần camera (to ra) → tay ảo đi SÂU VÀO trong không gian mô phỏng (Z−).** Đảo dấu trong `depthFromHandSize` (1 chỗ), kèm test khóa cả hai chiều. (2) Hiệu chuẩn 2 điểm (gần + xa) thay sRef đơn (NCKH #3 §5.2); dự phòng nếu UX 2 điểm quá nặng: map phi tuyến K_xa = 1,2 (§2.4 NCKH #3). (3) Sửa freezeZ (NCKH #3 §3.3): tách lý do đóng băng, mở lại từ cả 2 slot. (4) Xử lý phân giải khi tay gần camera (§8d): đo độ nhiễu Z ở vị trí gần nhất trong M1-Z trước, rồi chọn biện pháp (làm mượt / vùng chết / map theo phân giải) theo số đo trong cùng vòng — không chọn trước khi có số. | M1-Z (§6) + hỏi lại hướng chiều sâu sau khi lật dấu (kiểm tra kỳ vọng). |
| **V50** | **Zoom 2 tay (tên cũ ở Phiên 14: V48).** Chẩn đoán theo đúng thứ tự 6 cửa nối tiếp (KT-15-S-11): (0) đo HUD trước — đáp án D0(a); (1) cổng 40 ms/5 s có mở không; (2) pose `'open'` (nới: 4/5 ngón duỗi + grace 2 khung); (3) xác nhận + kẹp làm mất cử chỉ nhanh — sửa chính là **carryover (tích lũy phần thừa)**: thêm `spanDebt`, trần nợ 15–20%, hủy nợ khi đổi hướng / 1 tay rời / bắt đầu cầm; giữ 200 ms chờ xác nhận; đặt `intentDir` theo hướng span đầu tiên (sửa bất đối xứng thu–mở); tăng kẹp lên ±6%/khung KHÔNG làm một mình; (4) viewport bỏ qua < 300 ms sau orbit chuột — sửa race goal tay/chuột (đặt `cameraGoalPosRef = null` khi chuột kéo); (5) đang cầm vật → zoom reset + 1 hint/lần thử khi xòe tay lúc đang cầm ("Đang cầm vật nên chưa phóng to được — buông vật ra rồi xòe 2 tay để phóng to", cùng cơ chế chống spam như V45). **Gain zoom QUYẾT THEO DẠNG CÓ ĐIỀU KIỆN: đo cổng trước rồi mới sửa gain; nếu median ≥ 40 ms thì KHÔNG tune gain — quyết nới cổng (P2: < 60 ms) chỉ sau khi có số trung vị thật; P6 (toast khi cổng đóng + median trong toast) làm cùng mọi phương án.** Giữ luật G7 (đang cầm thì không zoom). Lock test: zoom không đổi kích thước thật của vật (đo bằng số solver/guard trước–sau zoom, không đo bằng mắt). | M4 (§6). Nếu cổng đóng thì M4 = 0/10 do cổng đóng, không đo gain. |
| **V51** | **Xoay khung nhìn + sửa xoay vật (tên cũ ở Phiên 14: V49, gộp có điều kiện).** Xoay khung nhìn theo thiết kế có sẵn: hiệu vi phân độ sâu P = d_phải − d_trái; ngưỡng vào 0,12 / ra 0,06; xác nhận 200 ms; tốc độ tỉ lệ với độ lệch tay, tối đa 60°/s; kẹp ±120°/phiên; quay quanh tâm bàn, giữ khoảng cách/cao; chỉ yaw (không pitch/dolly/quán tính/snap-back); Q1–Q5 giữ mặc định (§3) + Q6 ratchet chấp nhận + Q7 zero P₀ + Q8 khung tham chiếu; chip hướng + dòng panel; dừng ngay khi user chụm 1 tay để cầm vật giữa lúc xoay (M5h 5/5). Sửa xoay vật: kẹp ±5°/khung + xác minh dấu `HAND_ROTATE_SIGN` bằng M5g + tích lũy phần vặn dưới vùng chết (sửa `prevPsi` cập nhật trước vùng chết làm vặn chậm mất 100%). Fixture twist riêng (F1/F8). **Điều kiện tách:** nếu phần twist fail battery thì tách twist ra thành vòng riêng ngay sau V51, không giữ V51 lại. | M5 (§6) + M5g (§6). |
| **V52** | **Trực quan + vật lý.** Tầng trực quan damp vật về `applyGrabDelta(grabAnchor)` (hiện damp về `heldPoint` thô làm vật nhảy tâm tới 20 cm lúc cầm/buông); luật va chạm tối thiểu lúc cầm/lúc rơi; `dt` rơi (bỏ kẹp 0,05 s làm rơi chậm ~2× ở 10 fps); điểm buông lấy ở CUỐI cửa sổ xác nhận 100 ms (hiện lấy ở đầu, lệch tới 10 cm khi tay đang di chuyển); phần còn sót của A4. | M3-put + M5 (hồi quy) + quan sát nhảy tâm vật = 0. |
| **V53** | **Con trỏ-tay→DOM (chế độ riêng).** Thiết kế viết song song với V47–V52 (map X/Y ảnh → tọa độ màn hình, dwell/click bằng chụm, vùng chết quanh mép panel, luật vào/ra chế độ); triển khai sau V52. | M7 (§6). |
| **V54** | **UX dây nối (WF-05)** — xem §8(c). | User tháo được dây nối nhầm ngay lần đầu không cần hướng dẫn. |
| **V55** | **WF11-1** — thống nhất số liệu nhiệt + khóa false-pass s2/s3 (theo thiết kế WF-11; TRƯỚC khi triển khai phải tính lại công suất hiệu dụng từ vòng đun thật và grep lại địa chỉ — file thiết kế có ghi chú cẩn trọng này). | Theo thiết kế WF-11 (~38–42 asserts). |
| **V56** | **WF11-2** — tay đặt vật lên gauze (xây trên V47; KHÔNG đổi ngưỡng snap 5 cm). | Theo thiết kế WF-11 (~28–32 asserts). |
| **V57** | **WF11-3** — làm hoàn toàn bằng tay (N-5b: châm đèn bằng chụm-giữ + bấm đồng hồ bằng tay + detector HEATER_NO_PROTECTION). **§0 của vòng này PHẢI trả lời xung đột cử chỉ trước khi bàn giao** (KT): chụm-giữ 500 ms để châm đèn vs máy ý định phát 'grab' sau 150 ms giữ chụm (và `findNearestHandTarget` sẽ cầm đèn lên trước 500 ms vì đèn trong bán kính 0,2 m) — phương án: vùng cấm cầm quanh đèn khi tay trống và đứng yên, hoặc cử chỉ khác để châm đèn. Cùng xung đột cho tap trên đồng hồ bấm giây. N-5b nằm TRONG V57, không phải vòng riêng. | Theo thiết kế WF-11 (~28–32 asserts). |
| **V58** | WF-01 b.1 (guard bước 1). | — |
| **V59** | KT-04 + KT-05 gộp (live region panel-local + chuẩn hoá 4 điểm không có `focus:` + nhánh light của StudentGuidedStepPanel.tsx:236; kiểm tra computed-style thật trên trình duyệt, cả 2 theme). | — |
| **V60** | Rubric C-20 (đã duyệt số) + dự phòng S-17 "thử = 28,33" trong C-20 (xem §2). | — |
| **V61** | Nhóm guard (gồm vòng nối solver–hiển thị + các mục CM-13-S-4/S-5/G-3 gộp vào). | — |
| **V62** | S-9/S-10 (phần còn lại của hướng dẫn giáo viên — xem danh mục ở §9). | — |
| **V63** | Cử chỉ kệ #19 (double-tap vật trên kệ → rơi xuống bàn; gồm toast UD-N-6). | — |
| **V64** | Mô hình nhiệt #20. | — |
| **V65–V67** | Photogate P1–P3 (thiết bị + timer + beam-break → guard + GUM + i18n → kiểm chứng) — xem §2. | — |
| **V68** | Vòng doc đầy đủ (catalog map 6 dòng CM-12-S-4 + CM-12-G-9 mô tả WF-04:375 + cập nhật bảng địa chỉ chuẩn doc V37 §1 theo đợt đổi số này). | — |

**Mốc hoàn thành hàng đợi code: ~Vòng 68** (TQ phụ lục ước ~V69 — lệch 1 vòng vì N-5b gộp vào V57 thay vì vòng riêng). Đây là ước tính, không phải cam kết thời gian. Các mục "gộp vào vòng chạm gần nhất" vẫn giữ nguyên hàng đợi: KT-11-S-2 (dây consent), KT-11-S-3 (cổng G6 ở registry:1899), UD-07-S-1 (nới bán kính cầm lại / toast), gói banner/registry (CM-14-S-1/S-2, UD-14-S-1/S-2, UD-14-G-1, TQ-14-S-6, KT-14-G-1/G-2).

**Ghi chú về V47 — bắt đầu được NGAY, không chờ D0:** dính kệ theo X+cao và phương án P1 đều không phụ thuộc dấu Z và không phụ thuộc đáp án D0(a). Điều duy nhất V47 cần từ D0 là fixture chụm-thật (D0-3) — nếu chưa có thì dùng fixture landmark chụm-thật tổng hợp theo NCKH #8 §3.3 và đo lại bằng tay thật ở nghiệm thu.

## §2. QUYẾT ĐỊNH 2 — WF-04 b.1 (photogate) + S-17

- **Phán quyết (theo quyết định của user 28/11 ~07:28 — "cài bổ sung cho đầy đủ đảm bảo tốt nhất"):** bổ sung để b.1 LÀM ĐƯỢC và chấm được công bằng, thay vì để một bước không bao giờ pass kẹt giữa 0 và 28,33. Đường bổ sung là **photogate, 3 vòng P1–P3 (V65–V67), SAU vòng C-20** (V60) — vì C-20 không chờ photogate, và photogate cần 3 tài sản mới (máng TRK-0001 1,00 m + 2 cổng quang PHO-0001/0002 tại khấc A/B cách nhau 0,50 m), timer mô phỏng riêng 1 ms tách khỏi vòng tick 0,45 s, mô hình lăn không trượt (hệ số 5/7, góc ~8° — ghi là giả định), guard mới 6 kiểm tra (G1–G6); b.2/b.3 lấy Δt từ beam-break. Sau bổ sung, b.1 chấm như bước thường và trần WF-04 về 100 điểm; số rubric C-20 không đổi nên không cần duyệt lại số.
- **Dự phòng trong vòng C-20 (V60):** nếu photogate chưa xong thì dùng **"thử = 28,33"** (attempt-and-fail: 33,33 − 5 cho 1 lý do fail; sàn 50% = 16,67 không ràng buộc). Chỉ đổi 1 chuỗi hướng dẫn, giữ đúng 1 lý do fail s1a. Ghi rõ cảnh báo gaming trong doc V60 (học sinh thử cho có vẫn được 28,33). **Đính chính số học (parent đã kiểm chứng):** khoảng cách giữa "bỏ qua = 0" và "thử = 28,33" là 28,33; phần phạt bất công so với sàn 50% là 11,67 (28,33 − 16,67), KHÔNG phải 16,67 như Phiên 10 §7.7 đã viết.
- **S-17 VẪN MỞ sau dự phòng** — chỉ đóng khi photogate xong (V67). Lý do: dự phòng không sửa lỗi gốc trong `autoGrader.ts` (bước chưa thử = 0 điểm, sàn chỉ áp cho bước đã thử; trường `passed` khai báo nhưng không dùng trong tính điểm). Ngoài WF-04 b.1, hiện không có bước nào khác không bao giờ pass được bằng hành động, và WF-04 không nằm trong PILOT_WORKFLOWS nên lỗi đang ngủ — ghi rõ, không giấu.

## §3. QUYẾT ĐỊNH 3 — Q1–Q5 xoay khung nhìn (giữ mặc định thiết kế) + Q6–Q9

Đồng thuận 4/4: giữ mặc định thiết kế `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md`. Điều hành chốt thêm Q6–Q9 (mở trong Phiên 15):

| Câu | Quyết định |
|---|---|
| Q1 — Dấu chiều `HAND_VIEWPORT_ROTATE_SIGN` +1 (tay phải tới + tay trái lui → quẹo phải) | **Giữ +1** tới khi M5a chứng minh ngược thì đổi 1 hằng số. "Quẹo phải" = như bấm phím ArrowRight (quy ước đã chốt ở Phiên 14). |
| Q2 — Giới hạn góc ±120°/phiên | **Giữ ±120°.** 360° chỉ xem xét nếu M5f + giáo viên yêu cầu xem bàn từ phía sau. |
| Q3 — Tốc độ k = 150°/s/đơn vị P, tối đa 60°/s | **Giữ đề xuất;** hiệu chỉnh duy nhất bằng M5d (hỏi trực tiếp học sinh có chóng mặt không). |
| Q4 — Xoay khung nhìn khi đang cầm vật bằng 1 tay | **Không.** Giữ luật "đang cầm thì tay thứ hai bị bỏ qua". Tay đang cầm vật mà khung nhìn quay sẽ làm học sinh mất vật đang cầm. |
| Q5 — Cử chỉ reset góc nhìn về home | **Không làm trong V51.** Dễ nhầm với tap/cầm; reset bằng chuột/phím đã có. Thiết kế riêng sau khi M5 xong nếu cần. |
| Q6 — Ratchet (giữ góc khi tay dừng giữa chừng, quay tiếp từ góc đó) | **Chấp nhận trong V51, ghi rõ trong doc V51.** |
| Q7 — Zero P₀ khi vào intent | **Chọn zeroing:** P₀ = 0 lúc vào intent (không dùng P thô lúc vào làm gốc — tránh nhảy góc khi tay đã lệch sẵn). |
| Q8 — Khung tham chiếu đo dấu xoay VẬT (M5g) | **Chốt trước khi đo M5g:** "nhìn từ trên xuống, mép trước của vật đi sang phải" = xoay phải. Mâu thuẫn quy ước GĐ5 §2.2 vs quy ước yaw của codebase (phát hiện NCKH #5, KT xác nhận) được giải quyết bằng khung này, không bằng đoán. |
| Q9 — Vòng sửa xoay vật: tách hay gộp | **Gộp vào V51 có điều kiện tách** (xem §1.1). |

Thêm vào V51: chip hướng (hiện hướng quẹo + góc tích lũy + trạng thái mép) + 1 dòng trong panel. Từ V51 trở đi, mọi doc/toast/hướng dẫn phải phân biệt "xoay VẬT" vs "xoay KHUNG NHÌN", không dùng từ "xoay" trần (quy tắc TQ-14-S-2).

## §4. QUYẾT ĐỊNH 4 — Số vòng chính thức cho 3 vòng WF-11

**WF-11 = V55 (WF11-1) → V56 (WF11-2) → V57 (WF11-3)** (xem §1.2). Thứ tự giữ nguyên theo thiết kế (WF11-1 → WF11-2 → WF11-3); WF11-2 chờ V47+V48 xong (đã thỏa khi tới V56); WF11-3 chờ quyết định con trỏ-tay→DOM ở mức hẹp (2 cử chỉ trong §0 của V57 — xem §1.2), không chờ V53 hoàn thành. Lưu ý triển khai: tính lại công suất hiệu dụng từ vòng đun thật và grep lại toàn bộ địa chỉ trước khi làm WF11-1 (file thiết kế có ghi chú cẩn trọng này — số trong file đến từ vòng worker thứ hai sau khi vòng đầu bị loại bỏ).

## §5. QUYẾT ĐỊNH 5 — Bản nháp checklist "đủ điều kiện thương mại"

Bản nháp do Phiên 15 lập theo đề nghị của user (28/11 ~14:10: "vòng mấy xong mới hoàn thiện sản phẩm thương mại"). Đây là BẢN NHÁP — Phiên 16+ tinh chỉnh; không phải cam kết. Trạng thái tại Phiên 15: **chưa đạt mục nào.**

| # | Điều kiện | Trạng thái hiện tại | Còn thiếu / chủ |
|---|---|---|---|
| 1 | Toàn bộ hàng đợi code xong + kiểm chứng đầy đủ (tới ~V68) | Chưa — mới tới V42 (+V43–V46); còn V47–V68 | Các vòng V47–V68 |
| 2 | Đã đẩy lên web + kiểm tra trực tiếp trên site thật; PR #3–#5 đã đóng | Chưa — Vòng 6–46 + V42 chỉ ở local; web vẫn chạy Batch 1 + Vòng 1–5 | Quyết định đẩy của user (hội đồng không quyết chuyện đẩy) |
| 3 | Đo thực M1–M6 trên tay thật, máy trường thật, lớp thật | Chưa — 46 mục "chưa đo", 0 đã đo; mới chỉ có phản hồi định tính của 1 user, 1 máy, 2 buổi | Đo theo §6, trên ≥ 2 máy trường |
| 4 | Lab xác nhận 33 giả định (bảng tổng giả định lab) | Chưa — 0/33 xác nhận | Lab / giáo viên bộ môn |
| 5 | Trường duyệt INT-11 (map chương trình) + mẫu đơn phụ huynh đồng ý camera (N-2) | Chưa — chờ người (nhà trường + phụ huynh) | Nhà trường |
| 6 | LTI thật chạy trên LMS của trường (issuer/client_id/deployment_id/JWKS/lineitem/token endpoint/client_secret + Vercel KV) | Chưa — chưa có thông tin LMS | Nhà trường + triển khai |
| 7 | Không còn phát hiện nghiêm trọng / nên sửa nào làm được ở local (điều kiện dừng §7) | Chưa — UD-14-S-4 + S-17 + cụm tay còn mở | Các vòng V47–V68 |
| 8 | Sẵn sàng đánh giá độc lập theo chuẩn quốc tế | Chưa | Không có 1 chứng chỉ duy nhất cho virtual lab — mục tiêu là sẵn sàng để đơn vị độc lập đánh giá (theo lộ trình chuẩn quốc tế) |

**Ranh giới ghi rõ:** xong hàng đợi code (mục 1) = code xong + kiểm chứng + lên web — CHƯA phải sản phẩm thương mại. Các mục 3–6 chờ người thật / máy thật / nhà trường, không đếm bằng giờ làm code.

## §6. QUYẾT ĐỊNH 6 — Tiêu chí M1/M3/M4/M5/M6/M7 (số cuối trước khi đo nghiệm thu)

Trừ M2 (≥ 8/10, đã chốt ở Phiên 14). Các số dưới đây là QUYẾT ĐỊNH của Phiên 15, thay cho đề xuất của nghiên cứu viên #8. Mọi buổi đo ghi kèm: tên máy/CPU/RAM, ánh sáng lớp, khoảng cách ngồi, cỡ tay (khối lớp), tay trái/phải, đã hiệu chuẩn/chưa.

- **M1 — Full-frame (tới khắp bàn + kệ + khu vực điều khiển):** 7 điểm × 2 lần thử; **≥ 8/10 học sinh đạt 7/7 điểm trong 2 lần thử; 0 lần mất dấu tay.** "Tới được nhưng phải với tay > 80 cm" = đạt có điều kiện, không phải đạt sạch (ghi riêng). M1c (ra–vào khung hình + phản hồi): ≥ 8/10. Phần khu vực điều khiển (DOM) = N/A trên bản hiện tại (chưa có code — không ghi 0/10). **M1-Z (chiều sâu): tay ở khoảng cách 40–70 cm phải phủ được Z ≥ 0,80 m, từ ≤ −0,30 m tới ≥ +0,40 m.** M1 đo lại sau mọi vòng đổi map/clamp (V47/V49), không đo kèm mọi buổi M3.
- **M2 — Cam ngay khi chụm (nhắc lại, đã chốt Phiên 14):** ≥ 8/10. **Đo lại sau mọi vòng đổi cửa pose / luật màu** (UD-15-S-2 — PT §6.6 nói "không cần đo lại M2" là KHÔNG đồng ý khi cửa pose thay đổi ở V47).
- **M3 — Cầm nắm + di chuyển (bài đo quan trọng nhất):** **≥ 40/50 lần (80%) + ≥ 8/10 học sinh đạt trong 3 lần thử đầu, tính lần chụm ĐẦU TIÊN** (chụm lại sau khi trượt không tính vào 40/50, ghi riêng). M3-bàn (đối chứng): ≥ 45/50 (90%). M3a (cầm lên gauze): ≥ 8/10. M3-đặt-lên-kệ: ≥ 40/50 đặt đúng mặt kệ (y = 0,138 m). **0 vật lơ lửng.** Đếm riêng loại trượt: tay xanh (pose chưa nhận) vs cam nhạt (chụm đã nhận nhưng chưa chạm vật). Tỉ lệ cầm nhầm ≤ 1/50. Khối 6: ≥ 70%.
- **M4 — Zoom 2 tay:** **≥ 8/10 lần mở + ≥ 8/10 lần đóng, đếm riêng; 0 lần zoom ngược chiều.** Mở nhanh (~0,2 s, span +20%) phải đạt ~1,20×. **Nếu cổng 2 tay đóng thì M4 = 0/10 do cổng đóng — không đo gain.** Ghi trạng thái "2 TAY" trước mỗi loạt 10 lần.
- **M5 — Xoay khung nhìn (chỉ đo sau V51):** M5a (đúng chiều): **≥ 16/20 (80%, tức 8/10 mỗi chiều)**. M5b (nhầm với twist vật): **0 lần trong 20 lần** (giữ mức 0 của Ứng dụng, chặt hơn đề xuất ≤ 1/10 của nghiên cứu viên #8). M5c (dừng khi buông tay): ≤ 1/10. M5d (chóng mặt/kẹt): ghi số lần khựng + tự xoay, chưa đặt ngưỡng — đặt ngưỡng sau khi có số. M5e (ratchet): ghi lại, chưa đặt ngưỡng. M5f: chỉ ghi lại. **M5g (dấu xoay VẬT): ≥ 8/10, đo buổi riêng, khung tham chiếu chốt trước ở §3 (Q8).** M5h (đang xoay khung nhìn, chụm 1 tay để cầm vật → khung nhìn dừng ngay, giữ góc): **5/5 lần.**
- **M6 — Trễ + mượt:** `latencyMs` **KHÔNG còn là tiêu chí đạt** (sai phép đo — xem §0.3). Đạt khi cả ba đúng: **(i) M6-b (trễ đầu-cuối đếm khung hình trên clip) trung vị ≤ 5 khung (~165 ms ở 30 fps); (ii) M6-c − M6-b ≤ 3 khung (~100 ms); (iii) cảm nhận "theo kịp tay" ≥ 8/10 lần dừng.** M6-a (nhiễu trước khi tăng β): X/cao < 5 mm, Z < 10 mm. M6-d: tỉ lệ đóng băng Z > 20% thì β_Z vô nghĩa (phải sửa freezeZ trước). **Căng thẳng đã ghi rõ và phán quyết:** 5 khung ≈ 165 ms LỎNG HƠN mục tiêu < 150 ms của lộ trình Iron Man, và đếm khung có sai số ±1 khung (~33 ms). Phán quyết: **giữ < 150 ms làm MỤC TIÊU THIẾT KẾ; M6-b ≤ 5 khung là PHÉP ĐO THAY THẾ với sai số đã nêu, không hạ mục tiêu cho vừa phép đo.** Vòng tốc độ đạt khi M6-b ≤ 5 khung; khoảng lệch ~15 ms được ghi rõ trong doc vòng và đưa vào checklist thương mại (§5 mục 3) như một mục đo cần đóng bằng camera khung hình cao hơn trước khi gọi là thương mại.
- **M7 — Con trỏ-tay→DOM (chỉ đo sau V53):** M7a (vào chế độ): ≥ 8/10 vào được trong 3 s; 0 lần vào nhầm khi đang cầm vật. M7b (bấm nút): ≥ 8/10 mỗi nút; ≤ 1 lần bấm nhầm/50 lần thử. M7c (có nam châm hỗ trợ): ≥ 8/10. M7d (đi qua vùng cấm): 0 lần trong 50 lần đi qua. M7e (quay lại cầm vật): 10/10 quay lại + cầm được vật trong 5 s.

## §7. QUYẾT ĐỊNH 7 — Điều kiện dừng HOÀN THIỆN (local): CHƯA ĐẠT

Đối chiếu điều lệ §3 (tất cả phải đúng mới tuyên bố hoàn thiện):

| Điều kiện §3 | Trạng thái |
|---|---|
| Không còn phát hiện nghiêm trọng nào làm được ở local | **CHƯA** — UD-14-S-4 (tay ảo không tới khắp bàn + cầm/di chuyển khó → học sinh không làm được bài bằng tay) còn mở; 8 nguyên nhân gốc PT/NCKH mới xác nhận ở Phiên 15 chưa sửa (V47–V52). |
| Không còn phát hiện nên sửa nào có tác động rõ rệt và làm được ở local | **CHƯA** — S-17 mở; UX dây nối (§8c); banner PHM còn thô (hiện mã assetId, chưa nói bước hiện tại có bị chặn không, chưa có nút "Tải lại"); 3 đường `console.warn` còn lại trong registry. |
| Checkpoint chuẩn (tsc 0, build 0, toàn bộ script xanh, chunk < 1.048.576 B) | **ĐẠT** — V42: tsc 0, build 0, battery 82/82, chunk 1.006.865 B (dưới ngưỡng báo động 1.030.000 B). |
| Mọi mục còn lại đều thuộc loại "chỉ kiểm được bằng tay thật / máy thật / giáo viên / lab sau merge" — đã liệt kê rõ | **CHƯA LIỆT KÊ ĐỦ** — 46 mục "chưa đo", 0 đã đo; 33 giả định lab, 0 xác nhận; N-2-approval (văn bản trường + mẫu đơn phụ huynh) còn chờ người; LTI thật chưa có thông tin LMS. |
| Điều hành ghi rõ "HOÀN THIỆN (local)" + danh sách việc còn lại | **CHƯA GHI ĐƯỢC** — vì các điều trên chưa thỏa. |

**Kết luận:** chưa hoàn thiện (local). Còn thiếu: cụm tay V47–V53 (7 vòng) + V54–V68 (14 vòng) + đo thực M1–M7 + xác nhận lab + phê duyệt trường. Không tuyên bố hoàn thiện ở Phiên 15.

## §8. QUYẾT ĐỊNH 8 — Hạng mục UX dây nối (c) + lưu ý phân giải (d)

### 8(c). UX dây nối (WF-05) — user chưa xóa được dây nối nhầm

**Kiểm chứng trong code (Điều hành tự kiểm, không đoán):** cơ chế tháo dây **ĐÃ CÓ** trong code — bấm vào chốt đã cắm thì tháo dây đó ra: `LabViewport3D.tsx` (~:9063 chú thích "Tap chốt đèn/nguồn: tháo dây đó"; ~:9079 tháo khỏi `scene.circuitWires`; ~:9122–9145 cho chốt mạch RES/RHE/DMM, lọc dây gắn với chốt rồi gọi `onUpdateCircuitWires` bỏ dây đó), toast "Đã tháo dây khỏi {label}" (`i18n/vi.ts:1977`). **Nhưng không có bất kỳ dòng hướng dẫn nào nói cho user biết cách này** — grep "tháo dây" ngoài chuỗi toast = 0 trong hướng dẫn/bước làm/guide. Cơ chế là một công tắc tắt–mở im lặng (bấm chốt đã cắm = tháo), user không thể tự phát hiện ra. Nói "không có cách xóa dây" là SAI về mặt code, ĐÚNG về mặt trải nghiệm: user đã thử mà không tìm ra.

**Phán quyết:** xếp thành **V54 — vòng riêng, ngay sau cụm tay, trước WF-11** (không gộp vào V47–V53 vì khác họ rủi ro; không đẩy sau WF-11 vì user đang bị chặn ngay ở bài WF-05). Phạm vi V54: (1) kiểm chứng bằng bấm thật trong luồng WF-05 (mọi loại chốt, gồm chốt công tắc K mới thêm ở V42) rằng bấm-lại-chốt tháo được dây; kiểm tra cả khi đang ở chế độ "chờ nối" (bấm lại chốt nguồn có hủy chờ nối không); (2) thêm hướng dẫn thấy được: 1 dòng trong hướng dẫn bước WF-05 + 1 dòng trong banner chờ nối ("bấm lại chốt đã cắm để tháo dây"); (3) cân nhắc thêm danh sách dây đang cắm kèm nút xóa (nếu rẻ — nếu tốn thì chỉ làm (1)+(2) và ghi rõ lý do). Nghiệm thu: user tháo được dây nối nhầm ngay lần đầu không cần hướng dẫn miệng; 0 lần bấm nhầm làm mất dây đúng trong 10 lần thử.

### 8(d). Phân giải khi tay gần camera — vị trí sâu đúng là chỗ phân giải kém nhất

User (28/11 ~20:12): tay đến gần camera thì to ra, độ phân giải giảm, khó xác định vị trí vật thể. **Phán quyết (giao V49 — vòng chiều sâu):** (1) Sau khi lật dấu Z, vị trí gần camera = vị trí SÂU (về phía kệ) — tức vấn đề phân giải rơi đúng vào đường lấy đồ kệ, không phải chuyện bên lề. (2) V49 phải ĐO trước: trong M1-Z, ghi độ nhiễu Z (dao động vị trí tay ảo khi tay giữ yên) ở vị trí gần nhất, và ghi rõ "chưa có số" nếu HUD chưa hiện — **không bịa số đo.** (3) Chỉ sau khi có số mới chọn biện pháp trong cùng vòng V49: làm mượt mạnh hơn ở đầu gần / vùng chết ở đầu gần / map theo phân giải. Không chọn trước khi có số. (4) Nếu số đo cho thấy nhiễu ở đầu gần vượt ngưỡng M6-a (Z ≥ 10 mm) thì V49 phải ghi rõ giới hạn này trong doc vòng và đưa vào checklist thương mại (§5 mục 3) — không giấu bằng cách nới ngưỡng đo.

## §9. Bất đồng còn mở + việc chờ user + ghi chú cho vòng tiếp theo

### 9.1 Bất đồng còn mở sau phán quyết (ghi rõ, không giấu)

1. **DOM trước hay sau WF-11 (§1.1):** Tổng quan giữ ý kiến nên để DOM sau WF-11 (blast radius); Điều hành phán DOM trước WF-11 (V53) theo lệnh ưu tiên cụm tay của user 28/11 ~17:18. Ghi lại để Phiên 16 rà lại nếu V53 gặp khó.
2. **Twist gộp hay tách (§1.1):** Chuyên môn giữ ý kiến nên tách vòng sửa xoay vật riêng; Điều hành phán gộp có điều kiện tách (V51). Nếu phần twist fail battery ở V51 thì ý kiến của Chuyên môn thắng theo điều kiện đã ghi.
3. **M6-b 5 khung (~165 ms) vs mục tiêu < 150 ms (§6):** Chuyên môn đề xuất giữ < 150 ms làm mục tiêu và dùng 5 khung làm phép đo thay thế; Điều hành đồng ý và ghi rõ khoảng lệch ~15 ms + sai số ±1 khung. Khoảng lệch này chỉ đóng được bằng phép đo khung hình cao hơn — xếp vào checklist thương mại, không chặn vòng tốc độ.
4. **Đổi số V48→V50 / V49→V51:** là đợt đổi số duy nhất của đợt sắp xếp lại này (quy tắc Phiên 12 §7.1). Vòng sau không đổi số nữa cho tới khi có đợt sắp xếp lại mới do Điều hành tuyên bố.

### 9.2 Việc chờ user (không hỏi lại dồn dập — đã hỏi ở chat chính, nhắc lại ở đây để theo dõi)

- **D0(a): 4 số HUD `?perf=1` + trạng thái "2 TAY"** — chặn quyết định gain zoom (V50) và tune tốc độ theo số đo (V48). V47 bắt đầu được ngay không cần D0(a).
- **D0-3 (chụm nhón thật), D0-4 (10 lần M3 nền), D0-5 (tay trái/phải + hiệu chuẩn)** — làm mạnh thêm nghiệm thu V47/V49, không chặn triển khai.
- **Phê duyệt của nhà trường (INT-11) + mẫu đơn phụ huynh (N-2)** — chờ người, ngoài code.

### 9.3 Bàn giao V47 (vòng tiếp theo — bắt đầu ngay)

- Phạm vi đóng băng ở §1.2, hàng V47. Nhắc lại 3 điểm bắt buộc: (i) fixture chụm-thật phải đi qua `classifyFingerPose` với landmark 3 ngón cuộn — không tự điền s/sRef lý tưởng (bài học V46: script 95/0 mà tay thật fail cả 4 điểm); (ii) điều kiện T-3 (KT) là điều kiện đóng vòng; (iii) test khóa chống dính nhầm (UD-15-S-1) bắt buộc.
- Chuẩn kiểm định như mọi vòng: script mới exit 0 + tsc 0 + build 0 + chunk < 1.048.576 B + battery đầy đủ + i18n 260/0/1 (số check i18n — chạy `verify-i18n.ts` trực tiếp trước khi sửa bất kỳ lock đếm nào) + App.tsx sửa trước dòng :2784 phải net 0 dòng (địa chỉ chuẩn `case 'commit-slot'` :2709 và reconcile `if` :1733 không được dời).
- Không viết chuỗi cấm — tên vòng 40 đặt trong ngoặc đơn — vào bất kỳ file mới nào trong `docs/implementation/` (ngoại lệ: thư mục `hoi-dong/` và doc V40). Vòng V47–V53 chạm file tay thì grep lại toàn bộ địa chỉ tay trước khi sửa (địa chỉ đã dời qua V45/V46).
- Điều lệ trigger (§6 điều lệ): vòng nào dời ≥ 2 địa chỉ chuẩn, hoặc phát hiện ≥ 2 địa chỉ chết mới (đếm theo địa chỉ phân biệt), hoặc không kèm được mục doc có tên — thì vòng doc đầy đủ kéo lên ngay sau vòng đó.

### 9.4 Hồ sơ phiên

- 01-tong-quan.md (895 dòng) + 02-chuyen-mon.md (505 dòng) + 03-ky-thuat.md (1.509 dòng) + 04-ung-dung.md (1.526 dòng) + 05-dieu-hanh-quyet-dinh.md (biên bản này).
- Tổng 4 báo cáo đánh giá: 4.435 dòng. Đồng thuận 4/4: 8 nguyên nhân gốc PT/NCKH + phát hiện mới S-2 (kẹp→lọc bóp tốc độ Z) + lỗi phương pháp kiểm định là nghiêm trọng nhất (script V46 95/0 mà tay thật fail cả 4 điểm).
