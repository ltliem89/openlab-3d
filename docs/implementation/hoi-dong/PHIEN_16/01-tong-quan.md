# PHIÊN 16 — BÁO CÁO AI TỔNG QUAN

- Ngày: 2026-12-02. Trạng thái hệ thống lúc đánh giá: V53 (con trỏ tay→DOM) + V54 (UX dây nối) đã chốt kiểm định 2026-12-01 ~16:20, local only, chưa đẩy lên GitHub; tsc 0, build 0, chunk chính **1.015.290 B** (trần 1.048.576 B, báo động 1.030.000 B — chỉ còn **14.710 B** dư tới báo động). GĐ1–GĐ5 đã triển khai + kiểm định ở local.
- Quyết định mới của user (chat chính, 2026-12-02 ~08:32, sau buổi test tay thật bản V54 — **đã chốt, phiên này không bàn lại**): (1) hình dạng tay ảo = **tay robot khớp rõ** (phương án 1): cầu khớp to hơn + vòng phát sáng, đoạn ngón là thanh cứng riêng, khe hở nhỏ ở khớp; giữ mã màu cũ (xanh dương/xanh lá lúc chưa cầm, cam lúc đang cầm, amber nhạt lúc chụm trượt); (2) 3 điểm phản hồi tay thật, đều thuộc điều khiển di chuyển: ra/vào (chiều sâu) khó; chưa xoay vật bằng tay được; MỚI: đặt vật lên cân cũng khó; (3) hướng: tập trung vào điều khiển di chuyển bàn tay + hình dạng bàn tay; thứ tự: hình dạng tay robot trước, rồi sửa điều khiển di chuyển (chiều sâu, xoay vật, đặt chính xác lên cân); (4) lập kế hoạch vòng tiếp theo: thiết kế trước rồi mới code, theo nếp các vòng trước; hội đồng quyết số vòng/phạm vi.
- **Chưa có phiếu test D buổi sáng (bảng D)** — user chưa gửi. Mọi chỗ cần số đo tay thật trong báo cáo này đều ghi **"chưa có phiếu test D"**, không bịa kết quả đo. Phiếu D khi về cần đối chiếu thêm với D0-3 (chụm nhón thật), D0-4 (10 lần M3 nền), D0-5 (tay trái/phải + hiệu chuẩn) — cả 3 vẫn mở từ Phiên 15.
- Tài liệu + code đã đọc trực tiếp: điều lệ hội đồng §1.1/§2/§5; `HAND_ROADMAP_IRONMAN.md` (toàn bộ §0–§8.1); biên bản Phiên 15 §1.2 (hàng đợi) + §6 (tiêu chí M); doc V51 §7, V52 §7, V53 §7, V54 §7; `THIET_KE_WF11_3_VONG.md` §4 (WF11-2); `src/three-runtime/LabViewport3D.tsx` (`createHandAvatarParts` :1092, `poseHandAvatar` :1124, avatar :4430–4485); `src/hand-tracking/handMath.ts` (`HAND_LANDMARK_CONNECTIONS` :289, `HAND_AVATAR_SCALE_M` :304, `handAvatarColorHex` :532); `src/hand-tracking/handSession.ts` (thứ tự verdict thả tay :570–620); `src/hand-tracking/handRedockCheck.ts` (verdict gắn lại, đĩa cân 0,165 m); `src/three-runtime/gauzeSnap.ts` (snap lưới + `resolveHandGauzeDrop`).

---

## §1. Tóm tắt đánh giá

1. **Tay ảo hiện tại ("tay xương") không sai so với thiết kế GĐ1 về mặt cơ chế, nhưng đã lệch khỏi ý "thu gọn" của lộ trình** (vẽ đủ 21 khớp + 21 đoạn, trong khi roadmap GĐ1 nói không vẽ đủ 21 khớp cho rối). Quyết định tay robot 02/12 giải quyết lệch này theo hướng khớp rõ hơn — đúng hướng, không cần sửa lại roadmap §5 (là ảnh chụp lịch sử).
2. **Ba điểm điều khiển di chuyển là ba họ rủi ro khác nhau, không gộp được vào một vòng** (tiền lệ Phiên 15 §1.1: tách khi tiêu chí nghiệm thu khác nhau): chiều sâu = map Z + nhiễu (M1-Z); xoay vật = cử chỉ (M5g, và có thể là cử chỉ mới); đặt lên cân = verdict thả tay + phản hồi (tỉ lệ đặt đúng). Mỗi vòng cần chẩn đoán từ phiếu D trước khi chọn biện pháp sửa.
3. **Hai trong ba điểm có điểm mù thiết kế, không phải bug đơn thuần:** xoay vật 1 tay chưa từng được thiết kế (chỉ có xoay 2 tay G8; cổ tay xoay bị đóng băng theo roadmap §3.4); đặt lên cân đã có cơ chế redock `'balance-pan'` (V30a) mà user vẫn thấy khó — nguyên nhân chưa biết, phải chẩn đoán.
4. **Đề xuất (để Điều hành quyết): 4 vòng tay mới V55–V58** — V55 hình dạng tay robot; V56 chiều sâu; V57 xoay vật; V58 đặt chính xác lên cân — rồi hàng đợi cũ (WF-11 trở đi) dời +4. Việc dời này là **đợt đổi số thứ hai**, cần hội đồng quyết rõ vì Phiên 15 §1.2 ghi đợt đổi số ở Phiên 15 là đợt duy nhất theo quy tắc Phiên 12 §7.1.
5. **Chunk là ràng buộc cứng cho V55:** chỉ còn 14.710 B dư tới báo động. Tay robot phải dùng chung geometry/material như avatar hiện tại; nếu vượt báo động thì phải có biện pháp giảm chunk trong cùng vòng.
6. **Không còn phát hiện mức nghiêm trọng nào về code hiện tại** (V53/V54 vừa chốt sạch). Hai phát hiện mức nghiêm trọng dưới đây là về **thiếu dữ liệu chẩn đoán + thiếu thiết kế**, không phải lỗi code đang chạy.

---

## §2. Phát hiện mức nghiêm trọng

### TQ-16-S-1 — Chưa có phiếu test D: không được chọn biện pháp sửa điều khiển trước khi có số chẩn đoán

- **Vị trí:** toàn bộ cụm tay mới (V56–V58). Nguồn: quyết định user 02/12 ~08:32 (chat chính) + MEMORY.md (phiếu test D buổi sáng chưa gửi).
- **Hành vi hiện tại:** 3 điểm phản hồi tay thật chỉ là 3 câu mô tả ("ra/vào khó", "chưa xoay vật được", "đặt lên cân khó") — không có số đo, không có clip, không có phiếu D. Không biết chế độ lỗi cụ thể của từng điểm (ví dụ chiều sâu khó vì nhiễu? vì gain? vì hiệu chuẩn trôi? vì đóng băng Z sai lúc?).
- **Hành vi đúng:** mỗi vòng điều khiển (V56/V57/V58) bắt đầu bằng **bước chẩn đoán từ phiếu D** (đọc phiếu + đối chiếu D0-3/D0-4/D0-5), ghi rõ chế độ lỗi vào doc thiết kế vòng đó, rồi mới chọn biện pháp sửa. Tiền lệ: Phiên 15 §0.3 — V48/V50 không tune gain trước khi có đáp án D0(a); V49 không chọn biện pháp xử lý phân giải khi tay gần camera trước khi có số đo (thiết kế GĐ2).
- **Đề xuất sửa (quy trình, không phải code):** doc thiết kế của V56/V57/V58 mỗi vòng có mục "Chẩn đoán từ phiếu D" bắt buộc; nếu phiếu D vẫn chưa về lúc giao vòng thì vòng đó hoãn phần sửa, chỉ làm phần chuẩn bị không phụ thuộc số đo (ví dụ V55 hình dạng tay không phụ thuộc phiếu D nên làm trước được — đúng thứ tự user đã chốt).
- **Mức:** nghiêm trọng (chặn phạm vi, không chặn V55).

### TQ-16-S-2 — Xoay vật 1 tay chưa từng được thiết kế: "chưa xoay vật được" có thể là thiếu cử chỉ, không phải bug

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md` §2.2 (G8: xoay vật 2 tay) + §3.4 ("Tay xoay cạnh / nắm đấm trong lúc kéo: Đóng băng Z, giữ X/cao"); `docs/implementation/INTL_VONG51_XOAY_KHUNG_NHIN.md` §7 (V51 sửa xoay vật = kẹp ±5°/khung + dấu `HAND_ROTATE_SIGN` + tích lũy phần vặn dưới vùng chết — đều cho twist 2 tay).
- **Hành vi hiện tại:** xoay vật chỉ có **2 tay chụm cùng lúc (G8)** — tay trái giữ, tay phải xoay quanh tay trái (Vòng 30b, V51). Không có cử chỉ xoay vật 1 tay. Cổ tay xoay trong lúc kéo bị đóng băng có chủ ý (để Z không nhảy).
- **Hành vi đúng:** phải làm rõ từ phiếu D xem user đã thử xoay bằng **1 tay hay 2 tay**. Nếu user thử 1 tay (cầm vật rồi vặn cổ tay — trực giác Iron Man), thì đây là **cử chỉ mới cần thiết kế** (cổ tay xoay → yaw vật, và phải sửa lại luật đóng băng Z cho trường hợp đang cầm), không phải sửa bug twist 2 tay. Nếu user thử 2 tay mà không được, thì mới là sửa twist (gain/vùng chết/dấu).
- **Đề xuất sửa:** V57 bắt đầu bằng câu hỏi chẩn đoán "1 tay hay 2 tay" từ phiếu D; doc thiết kế V57 có 2 nhánh (A: sửa twist 2 tay; B: thiết kế xoay 1 tay mới) và chỉ chọn 1 nhánh sau khi có đáp án. Không gộp 2 nhánh vào 1 vòng (2 họ rủi ro, 2 bộ tiêu chí).
- **Mức:** nghiêm trọng (quyết định phạm vi V57; nếu là nhánh B thì V57 là vòng thiết kế cử chỉ mới, tốn hơn vòng sửa).

---

## §3. Phát hiện mức nên sửa

### TQ-16-S-3 — Đặt vật lên cân: cơ chế redock `'balance-pan'` đã có (V30a) mà user vẫn thấy khó — nguyên nhân chưa biết

- **Vị trí:** `src/hand-tracking/handRedockCheck.ts` :1–30 (verdict gắn lại: đĩa cân `'balance-pan'` < 0,165 m từ tâm đĩa, tái dùng đúng ngưỡng dock chuột); `src/hand-tracking/handSession.ts` :570–620 (thứ tự verdict thả tay: ống đong > gắn lại > lưới > kệ > R10); `src/three-runtime/gauzeSnap.ts` :395 (`resolveHandGauzeDrop` — verdict lưới riêng cho đường thả tay, V31).
- **Hành vi hiện tại:** đặt vật lên cân bằng tay đi qua verdict gắn lại `'balance-pan'` (0,165 m từ tâm đĩa, cao độ đáp 0,068 m). Cơ chế tồn tại từ V30a. Nhưng user test tay thật 02/12 báo "đặt vật lên cân khó".
- **Hành vi đúng:** cần chẩn đoán từ phiếu D xem khó ở khâu nào — các ứng viên (chưa đo, chỉ liệt kê để chẩn đoán, không kết luận): (a) điểm buông trôi khỏi đĩa do tay đang di chuyển (V52 đổi điểm buông sang cuối cửa sổ xác nhận 100 ms); (b) nhiễu Z giữa đoạn (V49: σ 10–14 mm) làm khó căn đúng tâm đĩa nhỏ; (c) thiếu phản hồi trực quan khi tay đang ở trên đĩa (lưới có snap ring + verdict riêng V31; đĩa cân chưa rõ có highlight khi tay ở trên không — cần kiểm code, không khẳng định); (d) tâm đĩa lệch 2 cm khỏi tâm vật cân theo góc xoay (ghi trong `handRedockCheck.ts`), user nhắm vào tâm vật cân thay vì tâm đĩa.
- **Đề xuất sửa:** V58 bắt đầu bằng chẩn đoán từ phiếu D + kiểm tra phản hồi trực quan của đĩa cân trong code; phạm vi V58: phản hồi khi tay ở trên đĩa + điểm đáp/snapping cho đĩa cân (tương tự V31 đã làm cho lưới), **không đổi ngưỡng redock 0,165 m** trừ khi fixture chứng minh cần (ngưỡng này tái dùng đúng số dock chuột — đổi là vòng riêng, cần hội đồng, theo tiền lệ WF11-2 không đổi ngưỡng snap lưới).
- **Mức:** nên sửa (chặn phạm vi V58, không chặn V55–V57).

### TQ-16-S-4 — Chiều sâu ra/vào: giới hạn thật V49 vẫn chưa sửa, user vẫn thấy khó

- **Vị trí:** `docs/implementation/INTL_VONG49_MAP_CHIEU_SAU.md` §7 (bảng nhiễu: giữa đoạn s = 106, jitter 5% → σ Z đã lọc **12,37 mm** (5 seed: 10–14 mm), **vượt M6-a (10 mm)**; K_eff 2 điểm = 1,41 cao hơn nên khuếch đại nhiễu); `docs/implementation/INTL_VONG52_TRUC_QUAN_VAT_LY.md` §7 (2 ứng viên lọc đều bác, không sửa lọc).
- **Hành vi hiện tại:** map Z 2 điểm (V49) + lọc One Euro; nhiễu giữa đoạn vượt chuẩn M6-a; user test tay thật 02/12 vẫn báo ra/vào khó.
- **Hành vi đúng:** V56 chẩn đoán từ phiếu D xem khó ở chế độ nào (nhiễu giữa đoạn? gain K_eff = 1,41 quá cao? hiệu chuẩn 2 điểm trôi theo người dùng? đóng băng Z sai lúc?), rồi mới chọn biện pháp (giảm gain giữa đoạn / hiệu chuẩn lại / vùng chết theo phân giải / lọc khác — các ứng viên V52 đã bác cần đo lại, không dùng lại mù).
- **Đề xuất sửa:** V56 giữ tiêu chí M1-Z (độ phủ chiều sâu ≥ 0,80 m + σ giữa đoạn ≤ 10 mm theo M6-a) làm nghiệm thu; doc thiết kế V56 ghi rõ chế độ lỗi từ phiếu D trước khi chọn biện pháp.
- **Mức:** nên sửa.

### TQ-16-S-5 — Chunk chỉ còn 14.710 B dư tới báo động: V55 tay robot phải thiết kế trong ngân sách

- **Vị trí:** chunk chính 1.015.290 B (doc V53 §7 + doc V54 §7, build 01/12 ~11:55); báo động 1.030.000 B (khóa trong script V53/V54 §5 + ghi chú L5); avatar hiện tại `LabViewport3D.tsx` :4437–4446 (1 material + 2 geometry dùng chung cho cả 2 tay).
- **Hành vi hiện tại:** avatar dùng chung 1 `MeshBasicMaterial` + 1 `SphereGeometry` + 1 `CapsuleGeometry` cho tất cả khớp/đoạn của cả 2 tay — rẻ về chunk và draw call.
- **Hành vi đúng:** tay robot (cầu khớp to hơn + vòng phát sáng + đoạn ngón thanh cứng riêng + khe hở ở khớp) phải giữ nguyên tắc dùng chung geometry/material (thêm tối đa 1–2 geometry dùng chung + 1 material dùng chung cho vòng), không tạo material/geometry riêng cho từng khớp (21 khớp × material riêng = tăng chunk + draw call, vi phạm nguyên tắc "Mượt > đẹp" của roadmap §0). Nếu thiết kế V55 vượt báo động 1.030.000 B thì phải có biện pháp giảm chunk trong cùng vòng (không đẩy sang vòng sau).
- **Đề xuất sửa:** doc thiết kế V55 có mục ngân sách chunk (ước lượng dòng code + geometry thêm vào, trần 1.030.000 B); script verify V55 khóa chunk như mọi vòng.
- **Mức:** nên sửa (ràng buộc thiết kế V55).

### TQ-16-S-6 — Hàng đợi Phiên 15 (V55–V68) bị dời bởi quyết định mới của user: cần đổi số chính thức lần 2

- **Vị trí:** `docs/implementation/hoi-dong/PHIEN_15/05-dieu-hanh-quyet-dinh.md` §1.2 (hàng đợi: WF-11 V55–V57, WF-01 V58, KT-04/05 V59, C-20 V60, guard V61, S-9/S-10 V62, kệ #19 V63, mô hình nhiệt V64, photogate V65–V67, doc V68; ghi "đợt đổi số này là đợt duy nhất theo quy tắc Phiên 12 §7.1"); `docs/implementation/THIET_KE_WF11_3_VONG.md` (thiết kế WF-11 đã validate bởi L5, vẫn dùng được — chỉ dời, không mất).
- **Hành vi hiện tại:** user 02/12 ra lệnh ưu tiên cụm tay (hình dạng + điều khiển di chuyển) lên trước mọi việc khác (nối tiếp lệnh ưu tiên cụm tay 28/11 ~17:18). WF-11 V55–V57 không còn đứng ở V55–V57 được nữa.
- **Hành vi đúng:** hội đồng quyết đợt đổi số lần 2 (ghi rõ như Phiên 15 §1.2 đã ghi đợt 1): cụm tay mới nhận V55–V58, hàng đợi cũ dời +4 (WF-11 → V59–V61, WF-01 → V62, KT-04/05 → V63, C-20 → V64, guard → V65, S-9/S-10 → V66, kệ #19 → V67, mô hình nhiệt → V68, photogate → V69–V71, doc → V72). Mọi doc nhắc số vòng cũ (roadmap, GOAL.md, doc V37 §1 bảng địa chỉ chuẩn, các doc vòng) phải grep + sửa theo bảng đổi số — không để số cũ sống (tiền lệ Phiên 15 §1.2: các doc nhắc "V48 zoom"/"V49 xoay khung nhìn" phải sửa khi chạm tới).
- **Đề xuất sửa:** Điều hành ghi bảng đổi số vào biên bản Phiên 16 §1 (như Phiên 15 §1.2) + giao 1 việc dọn số cũ trong vòng V55 (grep toàn bộ `docs/`).
- **Mức:** nên sửa (quyết định của Điều hành; Tổng quan chỉ nêu, không tự quyết đổi số).

---

## §4. Phát hiện mức ghi chú

### TQ-16-G-1 — Drift: roadmap GĐ1 nói "không vẽ đủ 21 khớp", code vẽ đủ 21 khớp + 21 đoạn

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md` §5 GĐ1 ("xương tay thu gọn: lòng bàn tay + 5 ngón, mỗi ngón 2–3 đốt — không vẽ đủ 21 khớp cho rối") vs `LabViewport3D.tsx` :1092–1123 (`createHandAvatarParts`: 21 khớp + `HAND_LANDMARK_CONNECTIONS.length` = 21 đoạn).
- **Nhận xét:** lệch này không gây lỗi chạy — avatar vẽ đủ 21 khớp vẫn gọn vì khớp nhỏ (r = 0,008 m) + capsule mỏng (r = 0,006 m). Quyết định tay robot 02/12 (khớp to hơn + vòng phát sáng) giải quyết lệch theo hướng khớp rõ hơn, tức là **ngược với ý "thu gọn"** của roadmap. Không sửa roadmap §5 (là ảnh chụp lịch sử, đã gắn nhãn ở V37); ghi rõ vào doc thiết kế V55 rằng "thu gọn" đã được thay bằng "khớp rõ" theo quyết định user 02/12.

### TQ-16-G-2 — Vòng phát sáng ở khớp vs Q4/§6.10 (tay ảo thay vòng phát sáng)

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md` §6.1 Q4 + §6.2 mục 6.10 ("Tay ảo thay con trỏ tay 3D — không làm cả 2 (tay ảo + vòng phát sáng)").
- **Nhận xét:** vòng phát sáng trong quyết định tay robot là **marker khớp** (vòng quanh từng cầu khớp), không phải vòng con trỏ 3D mà Q4 cấm. Chức năng khác nhau nên không vi phạm Q4 — nhưng phải ghi rõ phân biệt này trong doc thiết kế V55, nếu không người đọc sau sẽ tưởng Q4 bị phá vỡ. Kỹ thuật làm "phát sáng" (màu sáng trên `MeshBasicMaterial` hay material riêng) để AI Kỹ thuật quyết trong thiết kế V55.

### TQ-16-G-3 — WF11-2 (đặt lên lưới) vs V58 (đặt lên cân): cùng họ cơ chế, phạm vi ai làm phần chung?

- **Vị trí:** `THIET_KE_WF11_3_VONG.md` §4 (WF11-2: phản hồi + trường hợp biên của đường thả tay lên lưới; **không đổi** thứ tự verdict 5 tầng V31, không đổi ngưỡng snap 0,05 m / y = 0,093 m) vs V58 đề xuất (phản hồi + điểm đáp cho đĩa cân).
- **Nhận xét:** cả hai đều chạm đường thả tay (`handSession.ts` :570–620) + phản hồi khi trượt. Nếu V58 làm **cơ chế đặt chính xác chung** (phản hồi khi tay ở trên dock target + điểm đáp dự đoán chính xác), WF11-2 sau đó chỉ còn phần riêng lưới (hint trượt lưới, `place` vs `release` trên lưới). Nếu V58 chỉ làm riêng cân, WF11-2 giữ nguyên phạm vi. Điều hành quyết hướng này; Tổng quan ghi nhận cả hai hướng đều nhất quán, chỉ khác chỗ đặt phần chung.

### TQ-16-G-4 — Nit đã biết: doc V51 §7 ghi 98 là §1–§3

- **Vị trí:** `INTL_VONG51_XOAY_KHUNG_NHIN.md` §7 (ghi 98 là §1–§3; thực tế 98 = §1–§3+§5 trực tiếp).
- **Nhận xét:** nit đã biết, dời tới V68 (vòng doc) theo quyết định trước. Không làm gì ở phiên này.

### TQ-16-G-5 — Mã màu tay robot giữ nguyên là đúng, nhưng cần khóa bằng test

- **Vị trí:** `handMath.ts` :532 (`handAvatarColorHex`: cam khi chụm HOẶC cầm; chụm-trượt cam nhạt, cầm được cam đặc) + quyết định user 02/12 (giữ mã màu cũ).
- **Nhận xét:** tay robot thêm nhiều bộ phận (khớp, đoạn, vòng) — tất cả phải đổi màu đồng bộ theo cùng một luật (không để vòng vẫn xanh trong khi khớp đã cam). Script verify V55 phải khóa: mọi bộ phận của một tay cùng màu theo trạng thái (chưa cầm / chụm-trượt / đang cầm).

---

## §5. Đề xuất số vòng + phạm vi (để Điều hành quyết)

| Vòng | Nội dung (phạm vi đề xuất) | Nghiệm thu đề xuất |
|---|---|---|
| **V55** | **Tay robot khớp rõ (hình dạng tay ảo).** Visual-only: cầu khớp to hơn + vòng phát sáng (marker khớp) + đoạn ngón thanh cứng riêng + khe hở nhỏ ở khớp; giữ mã màu (`handAvatarColorHex`), giữ mapping/logic tay→vật, giữ `poseHandAvatar` (chỉ đổi geometry/material tạo ở `createHandAvatarParts` + chỗ tạo avatar). Dùng chung geometry/material (TQ-16-S-5). Không đụng: handMath map, handSession, guard, cursor V53. | Script verify mới (hình học avatar: số khớp/đoạn, bán kính khớp, vòng, khe hở; màu đồng bộ 3 trạng thái — TQ-16-G-5) + hồi quy (V53/V54 + battery) + chunk ≤ 1.030.000 B. M7 tay thật vẫn "chưa đo" (hình dạng chỉ đo bằng mắt + clip). |
| **V56** | **Chiều sâu ra/vào.** Chẩn đoán từ phiếu D trước (TQ-16-S-1), rồi sửa theo chế độ lỗi (gain K_eff / hiệu chuẩn 2 điểm / nhiễu giữa đoạn / đóng băng Z). Không chọn biện pháp trước khi có phiếu D. | M1-Z (độ phủ chiều sâu ≥ 0,80 m) + σ giữa đoạn ≤ 10 mm (M6-a) — đo bằng harness như V49, rồi đo tay thật ở nghiệm thu. |
| **V57** | **Xoay vật bằng tay.** Chẩn đoán "1 tay hay 2 tay" từ phiếu D trước (TQ-16-S-2). Nhánh A: sửa twist 2 tay (gain/vùng chết/dấu). Nhánh B (nếu user mong 1 tay): thiết kế cử chỉ mới — cổ tay xoay → yaw vật, sửa luật đóng băng Z cho trường hợp đang cầm. Chỉ chọn 1 nhánh. | M5g mở rộng (nhánh A) hoặc tiêu chí cử chỉ mới (nhánh B, ghi trong thiết kế V57) + đo tay thật. |
| **V58** | **Đặt chính xác lên cân.** Chẩn đoán từ phiếu D (TQ-16-S-3): phản hồi trực quan khi tay ở trên đĩa + điểm đáp/snapping cho đĩa cân (tương tự V31 cho lưới); không đổi ngưỡng redock 0,165 m trừ khi fixture chứng minh cần. | Tỉ lệ đặt đúng (định nghĩa trong thiết kế, theo mẫu M1: ≥ 8/10 lần đặt đúng trong 2 lần thử) + hồi quy (V30/V31/V47/V52 không vỡ). |
| **Dời +4** | WF-11 V55–V57 → **V59–V61**; WF-01 V58 → **V62**; KT-04/05 V59 → **V63**; C-20 V60 → **V64**; guard V61 → **V65**; S-9/S-10 V62 → **V66**; kệ #19 V63 → **V67**; mô hình nhiệt V64 → **V68**; photogate V65–V67 → **V69–V71**; doc V68 → **V72**. Thiết kế WF-11 vẫn dùng được (L5 đã validate), chỉ dời số. | Điều hành ghi bảng đổi số vào biên bản (TQ-16-S-6). |

**Thứ tự:** V55 trước (không phụ thuộc phiếu D, đúng lệnh user) → V56/V57/V58 sau khi có phiếu D (chẩn đoán rồi mới sửa). Không gộp V56+V57+V58 (3 họ rủi ro, 3 bộ tiêu chí — tiền lệ Phiên 15 §1.1 tách V47). Không gộp V55 với V56 (visual-only vs logic map — 2 họ rủi ro khác nhau).

**Mục dự phòng (nếu V55–V58 xong sớm hoặc phiếu D lâu về):** (1) WF11-1 (V59 mới) — đã có thiết kế validate, không phụ thuộc phiếu D; (2) D0-3/D0-4/D0-5 — đo chẩn đoán còn mở từ Phiên 15, phiếu D có thể trả lời một phần; (3) vòng doc dọn số cũ (grep `docs/` theo bảng đổi số Phiên 16).

---

## §6. Rủi ro + điều kiện tiên quyết

| # | Rủi ro / điều kiện | Ghi chú |
|---|---|---|
| R1 | Phiếu D lâu về → V56–V58 không chẩn đoán được, phải chờ | V55 làm trước được (không phụ thuộc phiếu D). Không bịa chế độ lỗi để làm V56–V58 sớm. |
| R2 | Nhánh B của V57 (xoay 1 tay) là cử chỉ mới — tốn 1 vòng thiết kế + 1 vòng triển khai nếu tách | Điều hành cân nhắc: nếu nhánh B thì V57 là vòng thiết kế + triển khai gộp (như V53 đã làm: thiết kế viết song song), hoặc tách thiết kế ra trước. |
| R3 | Chunk 14.710 B dư — V55 vượt báo động thì phải giảm chunk trong cùng vòng | Không đẩy việc giảm chunk sang vòng sau; không vượt trần 1.048.576 B trong bất kỳ trường hợp nào. |
| R4 | Đổi số lần 2 — doc cũ nhắc số vòng cũ sẽ lệch nếu không dọn | Giao việc grep + sửa số cũ trong V55 (TQ-16-S-6); biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại (tiền lệ Phiên 15). |
| R5 | V58 đụng WF11-2 (cùng đường thả tay) | Điều hành quyết phần chung đặt ở V58 hay WF11-2 (TQ-16-G-3); không để 2 vòng sửa cùng 1 hàm mà không ghi rõ ranh giới. |

---

## §7. Kết luận (cho Điều hành)

- **Không có phát hiện mức nghiêm trọng nào về code hiện tại** — V53/V54 vừa chốt sạch, hệ thống nhất quán ở mức tổng thể.
- **Hai phát hiện nghiêm trọng đều là thiếu dữ liệu/thiết kế** (phiếu D chưa về; xoay 1 tay chưa từng thiết kế) — chúng quyết định **phạm vi**, không phải **chất lượng code hiện tại**.
- **Đề xuất chính:** 4 vòng tay mới V55–V58 (hình dạng → chiều sâu → xoay vật → đặt lên cân), hàng đợi cũ dời +4, đợt đổi số lần 2 ghi rõ trong biên bản.
- **Điều kiện dừng (§3 điều lệ): CHƯA ĐẠT** — còn phát hiện mức nên sửa có tác động rõ rệt và làm được ở local (TQ-16-S-3/S-4/S-5/S-6), và còn 46 mục "chưa đo" + 33 giả định lab chưa xác nhận từ các phiên trước.
- **Điểm bất đồng để Điều hành phán:** (1) V58 làm cơ chế đặt chung hay riêng cân (TQ-16-G-3); (2) đợt đổi số lần 2 có vi phạm quy tắc Phiên 12 §7.1 không, và nếu có thì sửa quy tắc như thế nào (TQ-16-S-6); (3) nhánh A hay B của V57 (TQ-16-S-2) — phụ thuộc phiếu D, Điều hành có thể hoãn quyết tới khi phiếu D về.
