# Báo cáo AI Kỹ thuật — Hội đồng Phiên 17

- **Ngày:** 2026-12-02 (~13:40 +07).
- **Trạng thái hệ thống lúc đánh giá:** v2.6.0 đã lên main qua PR #8 merge ~13:30; Vercel xác nhận 13:37 web chạy đúng `index-BzJ7_x4t.js`. Chunk chính 1.015.417 B (cảnh báo doc-only 1.030.000 B — dư 14.583 B; trần cứng 1.048.576 B — dư 33.159 B). V55 tay robot đã lên web. M5 (xoay khung nhìn) harness xanh nhưng **chưa từng đo bằng tay thật**.
- **Việc user giao (13:38, test tay thật trên web v2.6.0, KHÔNG phải cache):** (1) sửa lỗi xoay khung nhìn 2 tay — đưa 1 tay ra + 1 tay vào theo chiều sâu mà khung nhìn không xoay; (2) tay máy V55 vẫn xấu — thiết kế 2–3 phương án đẹp hơn, user chọn rồi mới code.
- **Phạm vi báo cáo này (vai Kỹ thuật):** chẩn đoán kỹ thuật lỗi xoay từ code thật; cách đo bằng số liệu thật thay vì đoán ngưỡng; ngân sách chunk cho 2 vòng mới; ràng buộc kỹ thuật của tay đẹp hơn. Không phán xét sư phạm/khoa học thay AI Chuyên môn; không đề xuất tính năng mới khi còn lỗi cũ.

## Tóm tắt kết luận

Lỗi xoay có **3 nghi phạm nghiêm trọng xếp theo độ chắc của bằng chứng**, không phải 1:

1. **Kill-switch máy yếu 50 ms giết mọi phiên xoay ngay khi confirm** (HandCameraPanel.tsx:1284–1285), trong khi cổng 2 tay cho phép tới 60 ms (handMath.ts:1503) — hai ngưỡng mâu thuẫn nội bộ, tạo vùng chết (50, 60] ms. Số D0(a) trên máy user là 29/49/54 ms — **54 ms nằm trong vùng chết**. Đây là nghi phạm số 1 vì chứng minh được bằng code + số đo đã có, không cần đo thêm.
2. **Intent xoay không có grace** (handMath.ts:2583–2590): 1 khung rớt dưới 0,12 là reset toàn bộ đồng hồ xác nhận 200 ms. Cộng với lọc One Euro 1 Hz (trễ ~350 ms tới lần xoay đầu tiên), cử chỉ thật có biên P thấp sẽ không bao giờ confirm. P ổn định của user là **"chưa đo"** — phải đo trước rồi mới quyết ngưỡng.
3. **P₀ = 0 + sRef chung** (handMath.ts:2390–2394; HandCameraPanel.tsx:733–740): lệch bẩm sinh 2 tay không được trừ; một chiều xoay có thể cần biên gấp đôi, chiều kia có thể tự vào intent khi đứng yên. V51 §5 mục 1 đã ghi follow-up này ("hiệu chuẩn riêng từng tay, nếu M5 thấy P₀ trôi") — nay M5 thấy rồi (user báo xoay không được), tới lúc làm.

Đính chính 1 nghi phạm trong lệnh: **cổng 2 tay KHÔNG nhấp nháy ở v2.6.0** — nó latched (xem KT-17-G-1). "Nhấp nháy 1↔2" là hành vi của cổng 40 ms cũ trước V50.

## §1. Chẩn đoán lỗi xoay — chuỗi 7 cửa nối tiếp

Cử chỉ "1 tay ra + 1 tay vào" phải qua 7 cửa mới thành góc xoay. Rớt cửa nào cũng cho cùng 1 triệu chứng user thấy: **không xoay, không báo gì**.

| # | Cửa (vị trí) | Điều kiện | Bằng chứng / phân tích |
|---|---|---|---|
| 0 | Cổng 2 tay (handMath.ts:1503, :1520–1555; panel :1610–1625) | Median 30 khung < 60 ms duy trì 5 s, đủ 30 mẫu → bật 2 tay | **KHÔNG phải thủ phạm.** Cổng latched 1 chiều: đã bật thì giữ, chỉ tắt khi hạ cấp CPU (median > 100 ms, handPerf.ts:43, :48). D0(a) 29/49/54 ms đều < 60 → cổng mở sau 5 s và giữ. "Nhấp nháy" là cổng 40 ms cũ trước V50 (V50 nới 40 → 60 + latch chính vì D0(a)). Trừ khi máy user hạ cấp CPU giữa phiên (median > 100 ms — không có bằng chứng), cổng không rớt. |
| 1 | P₀ = 0, sRef chung (handMath.ts:2390–2394; panel :629–640, :733–740) | P = ln(s_phải/s_trái); sRef chung bị triệt tiêu trong P | Lệch bẩm sinh không trừ. V51 §5 mục 1 tự ghi: "tay phải to hơn 5–10% thì P₀ ≈ 0,05–0,10". Với P₀ = +0,08: xoay phải chỉ cần P ≥ +0,12 (biên thực +0,04); xoay trái cần P ≤ −0,12 (biên thực −0,20 — gấp 5 lần). Tay lệch ≥ 13% (P nghỉ ≥ 0,12) có thể **tự vào intent khi đứng yên**. User thử chiều nào chưa rõ — nếu đúng chiều khó thì cử chỉ phải rất lớn mới đủ biên. Xem KT-17-S-3. |
| 2 | Vào intent + xác nhận 200 ms (handMath.ts:2577–2620) | Cả 2 tay mở + depth tin được + |P đã lọc| ≥ 0,12 giữ liên tục cùng dấu ≥ 200 ms | **Không có grace.** Bất kỳ khung nào trong 200 ms có |P đã lọc| < 0,12, hoặc 1 tay mất pose mở / mất trust → reset về idle ngay, đồng hồ đếm lại từ 0 (handMath.ts:2583–2590). Lọc One Euro trên P: minCutoff 1,0 Hz, β = 0 → τ ≈ 159 ms; bước P 0 → 0,2 vượt 0,12 sau ~146 ms, rồi +200 ms xác nhận → **lần xoay đầu tiên ~350 ms sau khi bắt đầu cử chỉ** (nếu P giữ sạch). Zoom đã được sửa đúng lớp lỗi này ở V50 (spanDebt + grace 2 khung); xoay chưa có gì tương đương. Xem KT-17-S-2. |
| 3 | Kill-switch máy yếu (panel :1284–1308) | Đang `rotating` + median > 50 ms → reset tracker về idle, giữ góc | **Nghi phạm số 1.** Ngưỡng 50 ms (HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS, handMath.ts:2406) thấp hơn ngưỡng cổng 2 tay 60 ms. Máy có median trong (50, 60] ms: **vào được 2 tay nhưng không bao giờ xoay được** — mâu thuẫn nội bộ, 2 số đặt ở 2 vòng khác nhau (V50 đặt cổng 60; V51 đặt kill-switch 50) mà không kiểm tra nhất quán. D0(a) trên máy user: 29/49/54 ms — 54 ms nằm trong vùng chết. Median dùng chung cho cả 2 (trung vị cửa sổ 30 khung, HAND_DEGRADATION_WINDOW = 30, handMath.ts:221); lúc xoay 2 tay tải inference cao nhất nên median lúc đó có khả năng cao nhất vượt 50. Hệ quả: tracker có thể confirm rồi bị giết ngay khung sau — user thấy chip hướng lóe lên rồi tắt (hoặc không thấy gì), kèm toast "máy yếu" 1 lần/phiên camera. Xem KT-17-S-1. |
| 4 | Khóa chéo zoom ↔ xoay (handMath.ts:2711+; panel :1311–1330) | Confirm trước thì khóa; hòa cùng khung thì zoom thắng; mở khóa khi cả 2 tín hiệu về trung tính | Push/pull theo chiều sâu cũng đổi span 2 tay (phối cảnh: tay gần thì lm9 dịch ra ngoài, tay xa dịch vào trong). Zoom vào khi \|spanRatio − 1\| > 0,10 giữ 200 ms (HAND_ZOOM_SPAN_CHANGE = 0,1, handMath.ts:1560, :1666). Với tay đối xứng ±20 cm, tách sâu ±10 cm đổi span ~+4–8% (dưới ngưỡng); tay đặt lệch hoặc tách sâu hơn có thể vượt 10% → zoom confirm trước → xoay bị khóa tới khi trung tính. User báo "không điều khiển được" (không thấy gì) chứ không báo "nó zoom thay vì xoay" — nên đua này là ứng viên thứ yếu, cần đo spanRatio lúc push/pull thật mới kết luận. Xem KT-17-S-4. |
| 5 | Pose mở + trust (handMath.ts:754–769; panel :1260–1262) | Cả 2 tay `isZoomOpenPose` (≥ 4/5 ngón duỗi + không chụm) + depth cả 2 tay trusted | Đẩy tay tới, ngón tay thường hơi cuộn lại → pose rớt sang 'other' 1–2 khung → intent reset ngay (không grace — khác zoom có HAND_ZOOM_POSE_GRACE_FRAMES = 2, handMath.ts:1573). Tương tự trust: freezeZ 1 tay trong 1 khung cũng reset intent. Xem KT-17-S-5. |
| 6 | Đang cầm vật (G6, panel :1250–1257) | `st.holding` → reset tracker, không xoay | Thiết kế đúng (không phải bug). Nhưng báo cáo của user không nói lúc thử có đang cầm vật không. Nếu có cầm thì đây là toàn bộ lời giải — cần hỏi 1 câu hoặc HUD hiện rõ "đang cầm — không xoay". Xem KT-17-G-3. |
| 7 | Phản hồi (panel :1300–1308, :1330+) | Chip hướng + dòng panel chỉ hiện khi đã `rotating`; hint máy yếu 1 lần/phiên | Khi xoay lỗi ở bất kỳ cửa nào, user **không thấy gì** để phân biệt nguyên nhân: cổng đóng, P nhỏ, zoom khóa, máy yếu hay đang cầm. M5 không đo được bằng tay thật chính vì không có chỉ số nào đọc được lúc thử. Xem KT-17-S-6. |

## §2. Số liệu vật lý của P — ngưỡng 0,12 nghĩa là gì

- P = ln(s_phải/s_trái), s = `handSizePx` = max khoảng cách cổ tay→MCP giữa/ngón trỏ/ngón út, tính bằng pixel (handMath.ts:377–389). sRef chung bị triệt tiêu trong P.
- **0,12 ⇔ s_phải/s_trái ≥ e^0,12 ≈ 1,128** — chênh lệch kích thước biểu kiến ~13% ⇔ chênh lệch khoảng cách ~13%: tay còn lại ở 50 cm thì một tay 47 cm, tay kia 53 cm (±3 cm), hoặc một tay đứng yên, tay kia dịch ~6 cm. Cử chỉ nhỏ, làm được.
- **Nhiễu (ước tính từ số đo V49/V52, chưa đo trực tiếp trên P):** V49/V52 đo nhiễu Z giữa đoạn σ 10–14 mm ở jitter ≥ 5% (Z đã lọc). s thô chưa lọc nhiễu ít nhất tương đương: mỗi tay jitter ~5% → P thô σ ≈ 0,07; sau One Euro 1 Hz ở 15–20 fps, σ đã lọc ≈ 0,03. Với P ổn định 0,15, biên trên ngưỡng chỉ 0,03 = 1σ → ~16% khung rớt dưới 0,12 → trong cửa sổ 200 ms (3–4 khung) xác suất confirm chỉ ~50%, mỗi lần rớt là đếm lại từ đầu. Với P ổn định 0,20, biên 0,08 ≈ 2,7σ → rớt hiếm. **Kết luận: lỗi có thể chỉ là "biên P của user quá thấp" — và P của user là "chưa đo". Không được đổi ngưỡng khi chưa đo P.**
- **Tốc độ khi đã xoay:** ω = 150 × (|P| − 0,05), kẹp 60°/s (handMath.ts:2397–2401, :2666–2677). P = 0,2 → 22,5°/s (quay 90° mất 4 s); P = 0,4 → 52,5°/s. Nếu user xoay được mà thấy "không điều khiển được" vì quá chậm thì gain mới là vấn đề — nhưng báo cáo hiện tại là không xoay được gì, nên gain xếp sau đo P. Guardrail khi tune gain sau: M5d (delta/khung ≤ 2°).

## §3. Cách ĐO bằng số liệu thật (thay vì đoán ngưỡng)

Vòng sửa xoay phải làm theo thứ tự: **đo trước — đổi sau** (tiền lệ Phiên 15 §0.3: V48/V50 không tune gain trước đáp án D0(a)). Cụ thể:

1. **HUD chẩn đoán (làm ngay trong vòng sửa, trước khi đổi ngưỡng):** hiện P hiện tại + trạng thái tracker (idle/intent/rotating) + cổng 2 tay (bật/tắt) + median inference + tín hiệu zoom (spanRatio) + khóa nào đang giữ + "đang cầm" — ít nhất trong `?perf=1` (P đã có trong perf stats: `rotateDepthDiff`, panel :1005–1009; median đã có: `inferenceMedianMs`), tốt nhất là chip nhỏ luôn hiện ở chế độ 2 tay. Đây cũng là điều kiện để M5 đo được bằng tay thật ở nghiệm thu.
2. **Phiên đo tay thật của user (dùng HUD trên):** ghi 5 chỉ số — (a) P nghỉ khi 2 tay đứng yên (đo P₀ bẩm sinh); (b) P ổn định khi push/pull hết cỡ (đo biên thật); (c) median inference trong lúc xoay 2 tay (xem có vượt 50 không); (d) spanRatio trong lúc push/pull (xem zoom có đua không); (e) số lần intent vào / số lần confirm / số lần kill-switch giết phiên (đếm rớt ở cửa nào).
3. **Harness bổ sung (script vòng sửa):** P = 0,15 + nhiễu σ 0,05 → đo tỉ lệ confirm (kiểm chứng KT-17-S-2); median 54 ms → tracker phải không bị giết oan sau khi sửa ngưỡng (kiểm chứng KT-17-S-1); P₀ = +0,08 → xoay 2 chiều đều confirm được sau hiệu chuẩn riêng từng tay (kiểm chứng KT-17-S-3); span đổi +12% cùng lúc P = 0,2 → quyết định khóa nào thắng phải khớp thiết kế mới (kiểm chứng KT-17-S-4).
4. **Không đổi ngưỡng P / gain / kill-switch trước khi có 5 chỉ số trên.** Riêng mâu thuẫn 50 vs 60 ms (KT-17-S-1) chứng minh được bằng code + D0(a) nên vòng sửa được phép căn ngưỡng kill-switch theo cổng ngay (hoặc đổi kill-switch thành giảm ω thay vì reset), nhưng vẫn phải đo lại median 2 tay lúc xoay để chốt số cuối.

## §4. Ngân sách chunk cho 2 vòng mới

- Hiện tại 1.015.417 B; dư **14.583 B** tới cảnh báo 1.030.000 B, **33.159 B** tới trần cứng 1.048.576 B.
- **Vòng sửa xoay (logic + HUD chữ): ước +0,5–2 KB.** Thay đổi ngưỡng/grace/khóa là đổi hằng + vài nhánh (rẻ). Phần tốn nhất là HUD chẩn đoán — giữ dạng text/chip có sẵn, không thêm geometry/material.
- **Vòng tay đẹp: ước +0,5–3 KB nếu geometry dùng chung.** V55 chỉ tốn +127 B cho 3 geometry dùng chung. Đổi material tay từ `MeshBasicMaterial` (LabViewport3D.tsx:4460) sang `MeshStandardMaterial` (vẻ kim loại) tốn ~0 B vì class này đã có trong bundle (LabViewport3D.tsx: 10 chỗ; ProceduralLabModels.ts: 151 chỗ). Tốn chunk thật chỉ khi thêm loại geometry/material mới chưa có trong bundle, hoặc geometry riêng từng khớp (cấm — xem §5).
- **Tổng 2 vòng phải nằm trong 14.583 B** để không chạm cảnh báo. Nếu thiết kế tay đẹp vượt ngân sách thì cắt bớt chi tiết, không được xin thêm trần (trần cứng không đổi).

## §5. Ràng buộc kỹ thuật của tay đẹp hơn (gửi vòng thiết kế)

Tay V55 hiện tại (LabViewport3D.tsx:4467–4480; handMath.ts:318–330): 3 geometry dùng chung cho cả 2 tay — sphere khớp r = 0,009 m, cylinder đoạn r = 0,006 m, torus vòng r = 0,012 m / ống 0,0015 m; 1 material/tay (`MeshBasicMaterial`, màu đồng bộ qua `handAvatarColorHex`, handMath.ts:561); đoạn ngắn lại theo `handAvatarSegmentLen` (khe hở 2 mm, đoạn tối thiểu 4 mm). Overlay 2D bản nhẹ (chấm r=6 + vòng r=8 + khe 3 px).

1. **Geometry vẫn phải dùng chung** (1 instance/loại cho cả 2 tay). Geometry riêng từng khớp (21 × 2) tăng chunk + draw call — cấm.
2. **Màu giữ nguyên quy ước** (xanh dương/xanh lá khi chưa cầm, cam khi cầm, cam nhạt khi chụm-trượt): 1 material/tay, đổi màu đồng bộ toàn bộ chi tiết. Thiết kế nào cần ≥ 2 màu cùng lúc trên 1 tay (ví dụ khớp kim loại + vòng phát sáng khác màu) phải tách material riêng cho vòng — được, nhưng mỗi material thêm là thêm trạng thái đồng bộ màu + chunk.
3. **Vòng torus nằm mặt phẳng XY** — nhìn ngang thành elip/mất hút (V55 §6 đã ghi). Phương án đẹp hơn nên billboard vòng (quay theo camera) hoặc đổi dạng vòng; billboard = cập nhật quaternion 21 vòng × 2 tay mỗi khung — rẻ về JS nhưng phải đo FPS trước/sau (máy yếu).
4. **Trần khớp 9 mm vẫn ràng buộc mọi geometry khớp mới** (V55: 10 mm làm khe hở âm ở tay nhỏ ×0,8; đoạn tối thiểu 4 mm). Khớp to hơn chỉ được nếu đoạn còn đủ dài — kiểm chứng bằng fixture tay nhỏ trong script như V55.
5. **Overlay 2D phải theo kịp 3D** (bản nhẹ, cùng ngôn ngữ hình): V55 đã làm; tay đẹp hơn mà 2D không đổi thì camera và khung 3D nói 2 thứ tiếng khác nhau.
6. **Ảnh tham khảo của user KHÔNG có trên máy này** (không tìm thấy trong workspace media library / thư mục user). Vòng thiết kế tay đẹp phải xin lại ảnh hoặc thiết kế theo mô tả chữ (khớp rõ, gọn, Iron Man) — không được viện dẫn ảnh mà mình chưa thấy.

## §6. Phát hiện xếp mức

### Nghiêm trọng

- **KT-17-S-1 — Kill-switch 50 ms mâu thuẫn cổng 2 tay 60 ms.** Vị trí: HandCameraPanel.tsx:1284–1285 (kill-switch) vs handMath.ts:1503 (cổng 60). Hành vi hiện tại: máy có median trong (50, 60] ms vào được 2 tay nhưng mọi phiên xoay bị reset ngay khi confirm; user chỉ thấy toast "máy yếu" 1 lần/phiên. Hành vi đúng: 2 ngưỡng nhất quán — hoặc kill-switch ≥ cổng, hoặc kill-switch không reset mà giảm ω. Đề xuất: đo median 2 tay lúc xoay thật (HUD §3), căn ngưỡng theo số đo; cân nhắc đổi kill-switch thành giảm tốc độ thay vì giết phiên.
- **KT-17-S-2 — Intent xoay không có grace + lọc 1 Hz trễ ~350 ms.** Vị trí: handMath.ts:2577–2590 (reset ngay khi |P| < 0,12 / mất pose / mất trust), :2510 (One Euro 1,0 Hz trên P). Hành vi hiện tại: cử chỉ biên thấp không bao giờ confirm; lần xoay đầu tiên ~350 ms sau khi bắt đầu cử chỉ. Hành vi đúng: grace 2 khung trong intent như zoom (HAND_ZOOM_POSE_GRACE_FRAMES = 2, handMath.ts:1573) + cân nhắc carryover kiểu spanDebt cho thời gian xác nhận đã mất + hiện chip intent ngay để phản hồi thấy ngay. Đề xuất: đo P ổn định tay thật trước (HUD), rồi mới quyết ngưỡng/grace.
- **KT-17-S-3 — P₀ = 0 + sRef chung: lệch bẩm sinh không trừ.** Vị trí: handMath.ts:2390–2394 (P₀ = 0), HandCameraPanel.tsx:629–640, :733–740 (sRefMid chung 2 tay). Hành vi hiện tại: một chiều xoay cần biên gấp 5 lần chiều kia (P₀ = +0,08); tay lệch ≥ 13% có thể tự vào intent khi đứng yên. Hành vi đúng: hiệu chuẩn riêng từng tay (sRef riêng mỗi tay, hoặc P₀ cố định đo đầu phiên) — P₀ phải là hằng số đầu phiên, KHÔNG đuổi theo lọc (bài học deadlock V51 §5 mục 1: P₀ = P lúc vào làm tracker không bao giờ confirm). Đề xuất: đo P nghỉ tay thật (HUD), rồi chọn 1 trong 2 cách hiệu chuẩn, kiểm chứng bằng harness P₀ = +0,08.

### Nên sửa

- **KT-17-S-4 — Khóa chéo zoom có thể khóa xoay khi push/pull đổi span > 10%.** Vị trí: handMath.ts:1560, :1666 (zoom vào khi |spanRatio − 1| > 0,10 giữ 200 ms), :2711+ (hòa thì zoom thắng; khóa tới khi trung tính); panel :1311–1330. Hành vi hiện tại: chưa rõ span lúc push/pull thật là bao nhiêu — "chưa đo". Hành vi đúng: đo spanRatio lúc push/pull thật; nếu đua thật thì cân nhắc luật ưu tiên theo tín hiệu (P lớn + span biên → xoay) — đổi tie-break đụng M4 nên hồi quy zoom đầy đủ.
- **KT-17-S-5 — Pose mở + trust không grace trong intent.** Vị trí: handMath.ts:2577–2581 (reset ngay khi !bothOpen / !trusted trong intent). Hành vi hiện tại: đẩy tay tới làm ngón hơi cuộn → rớt pose 1–2 khung → intent reset. Hành vi đúng: grace 2 khung như zoom; tách pose "mở" của xoay khỏi pose zoom nếu cần.
- **KT-17-S-6 — Không có phản hồi nhìn thấy khi xoay lỗi.** Vị trí: panel :1300–1308 (hint chỉ khi đã rotating), chip hướng chỉ khi rotating. Hành vi hiện tại: rớt cửa nào cũng im lặng; M5 không đo được. Hành vi đúng: HUD chẩn đoán (§3 mục 1) — P, trạng thái tracker, cổng, median, khóa đang giữ, "đang cầm". Đây là điều kiện để nghiệm thu M5 bằng tay thật.
- **KT-17-S-7 — Xoay khung nhìn yêu cầu twist tracker idle (G5.3).** Vị trí: panel :1264–1266 (`viewportAllowed` cần `st.rotate.current === 'idle'`). Chưa kiểm chứng push/pull có làm twist non-idle không (ψ đổi khi đẩy/kéo?). Đề xuất: harness kiểm tra push/pull không đổi ψ thì twist phải idle.
- **KT-17-S-8 — Vòng torus mặt phẳng XY nhìn ngang thành elip.** Vị trí: LabViewport3D.tsx:4471–4476 (TorusGeometry, không billboard); V55 §6 đã ghi. Hành vi đúng: billboard vòng theo camera hoặc đổi dạng vòng; đo FPS trước/sau.

### Ghi chú

- **KT-17-G-1 — Cổng 2 tay KHÔNG nhấp nháy ở v2.6.0 (đính chính nghi phạm trong lệnh).** Vị trí: handMath.ts:1520–1555 (TwoHandGate latched 1 chiều; chỉ tắt khi hạ cấp CPU). "Nhấp nháy 1↔2" là cổng 40 ms cũ trước V50. D0(a) 29/49/54 ms đều < 60 → cổng mở sau 5 s và giữ.
- **KT-17-G-2 — Gain ω = 150, kẹp 60°/s chưa phải thủ phạm chính.** Chưa có bằng chứng xoay chạy mà chậm. Không tăng gain trước khi đo P (tiền lệ Phiên 15 §0.3). Guardrail khi tune sau: M5d (delta/khung ≤ 2°).
- **KT-17-G-3 — Đang cầm vật thì không xoay (G6).** Vị trí: panel :1250–1257. Hỏi user 1 câu: lúc thử xoay có đang cầm vật không. HUD nên hiện rõ "đang cầm — không xoay".
- **KT-17-G-4 — Ảnh tay robot user gửi sáng nay KHÔNG có trên máy này.** Vòng thiết kế tay đẹp phải xin lại ảnh hoặc làm theo mô tả chữ (khớp rõ, gọn, Iron Man).
- **KT-17-G-5 — Ngân sách chunk 2 vòng ≤ 14.583 B** (tới cảnh báo 1.030.000 B). Vòng sửa xoay +0,5–2 KB; tay đẹp +0,5–3 KB nếu geometry dùng chung; đổi sang MeshStandardMaterial ~0 B (đã có trong bundle).

## §7. Đề xuất số vòng / phạm vi (gửi AI Điều hành quyết)

1. **V56 = sửa xoay khung nhìn 2 tay — làm trước.** Tính năng hỏng hẳn trên tay thật (khác tay đẹp là thẩm mỹ). Phạm vi: HUD chẩn đoán trước → đo 5 chỉ số tay thật (§3) → đổi ngưỡng/grace/khóa chéo/hiệu chuẩn theo số đo → script kiểm chứng + hồi quy V50/V51/V53 + M5 đo lại bằng tay thật. Không gộp vào vòng chiều sâu: 2 bộ tiêu chí nghiệm thu khác nhau (M5 vs M1-Z); tiền lệ tách ở V47 (Phiên 15).
2. **V57 = tay máy đẹp hơn — làm sau V56.** Thiết kế 2–3 phương án → trình user chọn → mới code (lệ V55). Tiêu chí nghiệm thu khác V56 (M2/M7 + mắt user vs M5) nên không gộp.
3. **Hàng đợi cũ dời +2:** chiều sâu V56 → V58, xoay vật V57 → V59, đặt lên cân V58 → V60, WF-11 → V61–V63, WF-01 b.1 → V64, KT-04/05 → V65, C-20 → V66, guard → V67, S-9/S-10 → V68, kệ #19 → V69, mô hình nhiệt → V70, photogate → V71–V73, doc → V74. Đây là đợt đổi số lần 3 — cần Điều hành tuyên bố theo Phiên 15 §1.2 (như Phiên 16 đã làm cho đợt 2).
4. **Phiếu test D vẫn chưa có** — vòng V56 không chờ phiếu D mà tự đo bằng HUD chẩn đoán trong lúc user thử lại; phiếu D (cỡ tay, khoảng cách ngồi, Z phủ) vẫn cần trước vòng chiều sâu (nay là V58).
5. **Điều kiện dừng (§3 điều lệ): CHƯA ĐẠT.** Còn 3 phát hiện nghiêm trọng làm được ở local (KT-17-S-1/S-2/S-3); M5/M1-Z/M3-đặt-lên-cân "chưa đo" bằng tay thật.
