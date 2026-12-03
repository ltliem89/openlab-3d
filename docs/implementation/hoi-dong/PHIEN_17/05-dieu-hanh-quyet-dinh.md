# PHIÊN 17 — BIÊN BẢN QUYẾT ĐỊNH CỦA ĐIỀU HÀNH

- Ngày: 02/12/2026. Trạng thái hệ thống lúc quyết: v2.6.0 đã lên main qua PR #8 merge 2026-12-02 ~13:30 (nhánh release/v2.6.0 từ main 2d152fe5, 6 commit snapshot, 381 file); Vercel xác nhận 13:37 web chạy đúng bản mới `dist/assets/index-BzJ7_x4t.js` (chunk V55, 1.015.417 B). V55 tay robot khớp rõ đã lên web. **Lệnh user 13:38 (chat chính, test tay thật trên web v2.6.0 — lỗi thật, KHÔNG phải cache):** (1) sửa lỗi xoay khung nhìn 2 tay (1 tay ra + 1 tay vào theo chiều sâu mà khung nhìn không xoay được); (2) tay máy V55 vẫn xấu, làm đẹp hơn — ưu tiên 2 việc này trước hàng đợi cũ; sửa theo số liệu thật, không đoán; thiết kế 2–3 phương án tay đẹp, user chọn rồi mới code.
- Điều hành đọc trực tiếp: `01-tong-quan.md` (370 dòng), `02-chuyen-mon.md`, `03-ky-thuat.md`, `04-ung-dung.md` (348 dòng), điều lệ hội đồng §1.5/§2/§3/§5, biên bản Phiên 16 §1–§7 (đợt đổi số lần 2), Phiên 15 §1.2 dòng 168 (câu quy tắc đổi số).
- Phiếu test D buổi sáng **vẫn CHƯA CÓ** — mọi quyết định dưới đây không dựa vào số đo tay thật nào chưa có; vòng sửa xoay tự đo bằng HUD chẩn đoán trong lúc user thử lại (xem §2.1), không chờ phiếu D.

## §0. Đối chiếu chéo 4 báo cáo + 3 đính chính

### 0.1 Điểm 4/4 đồng thuận (đủ để quyết)

- **2 vòng mới, tách riêng, chen trước V56 chiều sâu:** V56 = sửa xoay khung nhìn 2 tay → V57 = tay máy đẹp hơn; hàng đợi cũ dời +2. Không gộp sửa xoay vào chiều sâu (2 họ rủi ro, 2 bộ tiêu chí — tiền lệ Phiên 15 §1.1 tách V47, Phiên 16 §0.1 không gộp V55 với V56); không gộp tay đẹp vào vòng sửa xoay (visual-only vs logic cử chỉ; tay đẹp có bước chờ user chọn, vòng sửa xoay cần code ngay).
- **Vòng sửa xoay chẩn đoán trước, sửa sau:** HUD chẩn đoán hiển thị số thật trên máy user TRƯỚC khi đổi bất kỳ ngưỡng/gain nào (tiền lệ Phiên 15 §0.3: V48/V50 không tune gain trước đáp án D0(a)); nghiệm thu bằng M5 đo lại bằng tay thật, không chỉ harness.
- **Vòng tay đẹp thiết kế trước, user chọn rồi mới code** (lệ V55); visual-only như V55; nghiệm thu bằng nhìn + M2/M7.
- **Ngân sách chunk 2 mức cho cả 2 vòng** (Phiên 16 §0.2): trần cứng 1.048.576 B (dư 33.159 B), ngưỡng cảnh báo 1.030.000 B (dư 14.583 B). V56 ước +0,5–2 KB; V57 ước +0,5–3 KB nếu geometry dùng chung. Tổng 2 vòng phải nằm trong 14.583 B để không chạm cảnh báo; vượt thì ghi rõ công khai trong doc vòng.
- **Điều kiện dừng (§3 điều lệ): CHƯA ĐẠT** — cả 4 báo cáo đồng ý (xem §6).

### 0.2 Đính chính 1 — Cổng 2 tay KHÔNG nhấp nháy ở v2.6.0 (CM-17-S-2 + UD-17-S-2 sai cơ chế)

- **Kiểm chứng (KT-17-G-1, TQ đồng ý, parent xác minh):** `TwoHandGate` latched một chiều (`handMath.ts:1520–1555`): đã bật thì giữ, chỉ tắt khi hạ cấp CPU (median > 100 ms). "Nhấp nháy 1↔2" là hành vi của cổng 40 ms cũ **trước V50**. D0(a) 29/49/54 ms đều < 60 → cổng mở sau 5 s và giữ.
- **Phần còn đúng trong CM-17-S-2 / UD-17-S-2 (ghi rõ, không vứt cả phát hiện):** (a) biên chỉ còn **6 ms** (54 ms vs cửa 60 ms) — cổng mở chậm/mở không chắc lúc camera mới bật, phải giữ median < 60 ms liên tục 5 s mới mở; (b) toast "cổng đóng" chỉ hiện sau camera ≥ 30 s + đã thấy 2 tay + 1 lần/phiên — user thử ngay trong 30 s đầu thì không có tín hiệu nào, cử chỉ "im lặng không làm gì". Vòng sửa xoay phải trả lời: cổng đã mở chưa lúc user thử 13:34 (HUD hiện trạng thái cổng + median), và thêm phản hồi mở cổng sớm hơn.
- **Hệ quả:** lệnh user 13:38 nói "cửa 2 tay nhấp nháy" là mô tả cũ (trước V50) — nghi phạm thật là 3 phát hiện nghiêm trọng ở §1.1, không phải cổng nhấp nháy. Từ phiên này, khi nhắc cổng 2 tay thì nói "cổng latched, mở sau 5 s khi median < 60 ms", không nói "nhấp nháy".

### 0.3 Đính chính 2 — Ảnh tay robot user gửi sáng nay CÓ trên máy này (KT-17-G-4 sai)

- **Kiểm chứng (parent đã xem trực tiếp):** ảnh ở `~/workspace/user/media_library/image/image-1396de94.png` (02/12 01:31): bàn tay robot vỏ trắng bóng, đoạn ngón loe dần về đầu ngón, khớp là chốt kim loại tối lõm giữa 2 tấm vỏ, lòng bàn tay + cổ tay là khối vỏ liền, ánh xanh dương; tay đang chụm giữ chuỗi DNA. TQ-17-S-3 mô tả đúng ảnh này.
- **Hệ quả:** KT-17-G-4 ("ảnh không có trên máy này") là SAI — KT tìm sai chỗ (không tìm trong media library của user). Vòng thiết kế tay đẹp dùng ảnh này làm tham chiếu chính, **không cần xin lại ảnh**. CM-17-G-3 ("tôi không xem được ảnh") cũng được giải quyết bằng cùng một ảnh — người viết thiết kế V57 phải đối chiếu trực tiếp ảnh này và ghi rõ mỗi phương án lấy yếu tố nào từ ảnh.

### 0.4 Đính chính 3 — Dòng giả thiết cache trong MEMORY.md đã lỗi thời (TQ-17-G-4)

- Dòng "Vercel ĐÃ triển khai v2.6.0 — … Chưa rõ user thử trên web hay bản local V54 … khả năng cao … cache" đã bị lệnh user 13:38 ghi đè (lỗi thật trên tay thật, không phải cache). **Parent sửa dòng đó khi ghi biên bản phiên này** (TQ không sửa MEMORY.md). Từ đây, lần test 13:34 được ghi là: xoay khung nhìn 2 tay fail hoàn toàn trên web v2.6.0 (M5a thực tế = 0), tay V55 vẫn bị chê xấu.

### 0.5 Điểm còn nghi ngờ (ghi rõ, không giấu)

- **P ổn định của user là "chưa đo"** — chưa biết P_max lúc đẩy tự nhiên, P₀ lúc đứng yên, median live lúc xoay, spanRatio lúc push/pull. Mọi biện pháp sửa ngưỡng/gain trong V56 đều chờ 5 chỉ số này (KT §3 mục 2). Chỉ có mâu thuẫn 50 vs 60 ms là chứng minh được bằng code + D0(a) mà không cần đo thêm.
- **Chưa biết user thử xoay lúc có đang cầm vật không** (KT-17-G-3) — nếu có cầm thì G6 (dừng-khi-cầm) giải thích toàn bộ triệu chứng. V56 phải hỏi 1 câu này + HUD hiện rõ "đang cầm — không xoay" trước khi kết luận thủ phạm.
- **Chưa biết zoom 2 tay trên máy user có hoạt động không** (TQ §6 câu 2) — nếu zoom được mà xoay không được thì cổng đang mở, loại trừ nghi phạm cổng; nếu zoom cũng không được thì nghi phạm cổng/máy lên hàng đầu. Phiếu R phải có câu này.

## §1. QUYẾT ĐỊNH 1 — Thứ tự 2 vòng mới + số vòng chính thức (đợt đổi số lần 3)

### 1.1 Phán quyết bất đồng (6 điểm, ghi rõ lý do)

| Bất đồng | Các bên | Phán quyết của Điều hành |
|---|---|---|
| **(1) Xoay trước hay tay đẹp trước** | Cả 4 báo cáo: xoay trước (TQ §4, CM §6, KT §7, UD §3). UD ghi thêm: xếp tay đẹp trước cũng chấp nhận được (vì thiết kế phương án tay cần thời gian user chọn, làm song song được) — miễn code tay đẹp sau khi user chọn. | **Xoay trước (V56), tay đẹp sau (V57).** Lý do, theo thứ tự mạnh dần: (a) **thứ tự user liệt kê là tín hiệu chính** — lệnh 13:38 liệt kê "sửa lỗi xoay + đổi tay máy đẹp hơn", xoay trước; hội đồng không đảo thứ tự user đã nêu khi không có lý do áp đảo. (b) **Xoay là khả năng hỏng hẳn** trên tay thật (M5a thực tế = 0) — trong khi tay đẹp là thẩm mỹ, không chặn bài học nào (UD-17-S-6 tự xếp mức "nên sửa"). Khả năng hỏng hẳn xếp trước thẩm mỹ (lý do Phiên 16 §1.1 mục 1 đã dùng cho xoay vật). (c) **Vòng tay đẹp có bước chờ user chọn** — để nó trước sẽ chặn vòng sửa xoay (việc cần code ngay) sau một bước chờ người (TQ §4). (d) **Lý do kỹ thuật phụ:** tiêu chí góc nghiêng của tay đẹp (CM §5.1 mục 4) chỉ đo đúng khi xoay khung nhìn đã chạy — thiết kế tay trước khi xoay chạy có nguy cơ làm lại (CM §6 mục 1b). **Bất đồng của UD được ghi lại nguyên vẹn ở §5** (lý do của UD là đúng về mặt song song hóa; phán quyết này là về thứ tự, không phải về tầm quan trọng của tay đẹp). |
| **(2) Cổng 2 tay có nhấp nháy không** | CM-17-S-2 + UD-17-S-2: cổng nhấp nháy theo từng nhịp đo (median 54 ms sát cửa 60 ms). KT-17-G-1 + TQ: cổng latched một chiều ở v2.6.0, không nhấp nháy. | **KT đúng (xem §0.2):** cổng không nhấp nháy. CM/UD sai cơ chế nhưng đúng về biên 6 ms + toast quá muộn — 2 điểm đó chuyển thành yêu cầu cho V56 (HUD trạng thái cổng + median; phản hồi mở cổng sớm hơn). Không ai được dùng từ "nhấp nháy" cho cổng 2 tay từ phiên này. |
| **(3) Gain có phải thủ phạm không** | CM-17-1.2: ở P = 0,12 tốc độ chỉ ~10°/s — người thử lần đầu tưởng không quay dù tracker đang quay đúng luật; đề xuất xem lại đường cong gain gần ngưỡng + phản hồi intent ngay. KT-17-G-2: gain chưa phải thủ phạm chính (chưa có bằng chứng xoay chạy mà chậm); không tăng gain trước khi đo P. | **Cả hai đều đúng một nửa, phán như sau:** V56 thêm **phản hồi intent ngay** (chip từ lúc vào intent, không chờ rotating) — CM đúng về cảm nhận; nhưng **không tăng gain mù** — KT đúng về thứ tự bằng chứng. Đường cong gain chỉ xem lại sau khi đo P ổn định của user; nếu P đo được đủ lớn mà user vẫn cảm thấy chậm thì mới tune gain (guardrail M5d: delta/khung ≤ 2°). |
| **(4) Luật dừng-khi-cầm (G6) có đổi không** | CM-17-S-7: đúng thiết kế, KHÔNG bỏ luật; nhưng bảng chẩn đoán phải hiện rõ lý do "đang cầm". UD-17-S-5: đo M5h bằng tay thật trước khi quyết đổi luật; tối thiểu phải báo rõ lý do thay vì im lặng. KT-17-G-3: hỏi user 1 câu (lúc thử có cầm vật không). | **Không đổi G6 trong V56.** V56 làm 3 việc: (a) hỏi user 1 câu (lúc thử xoay 13:34 có đang cầm vật không) + ghi vào phiếu R; (b) HUD hiện rõ "đang cầm — không xoay" khi rơi vào trường hợp này; (c) đo M5h bằng tay thật (5/5 dừng-khi-cầm) ở nghiệm thu. Nếu đa số lần thử của user rơi vào trường hợp đang cầm thì đó là vấn đề dạy (hướng dẫn chưa nói rõ), không phải vấn đề code — ghi rõ trong doc V56, không sửa luật. |
| **(5) FreezeZ thuộc vòng nào** | TQ-17-S-5: V56 chỉ đo lý do freeze, **không đụng** DepthTrust/filterZ (đó là việc V58-chiều sâu); nếu chẩn đoán chứng minh freeze là thủ phạm thì bàn giao cho V58. CM-17-S-8: đồng ý — nếu freezeZ là lý do chặn chính thì việc sửa thuộc kênh Z. KT-17-S-5: pose mở + trust không grace trong intent — đề xuất grace 2 khung như zoom (phía tracker, không phải DepthTrust). | **V56 đo + chỉ sửa phía tracker; DepthTrust/filterZ/hiệu chuẩn 2 điểm thuộc V58.** V56 được phép: thêm grace 2 khung cho pose/trust trong intent (như zoom `HAND_ZOOM_POSE_GRACE_FRAMES = 2`) + log lý do freeze trong 20 lần đẩy/kéo thật. V56 **không được**: nới điều kiện freeze, đổi filterZ, đổi hiệu chuẩn — đó là đổi map Z, thuộc V58. Nếu chẩn đoán chứng minh freezeZ là thủ phạm chính, V56 ghi số đo + bàn giao cho V58, không sửa lén trong V56. |
| **(6) P₀ lệch bẩm sinh xử lý ở vòng nào** | KT-17-S-3: hiệu chuẩn riêng từng tay (sRef riêng mỗi tay, hoặc P₀ cố định đo đầu phiên) — làm trong V56. CM-17-S-6: đo P₀ đứng yên; nếu \|P₀\| ≥ 0,05 thì ghi rõ và xem xét gộp hiệu chuẩn riêng vào vòng chiều sâu. TQ không quyết riêng (đề cập trong họ lỗi deadlock V51 §5.1). | **V56 đo P₀ rồi quyết trong V56, không hoãn mặc định sang V58.** HUD đo P₀ lúc đứng yên trong phiên đo; nếu \|P₀\| ≥ 0,05 thì V56 triển khai hiệu chuẩn riêng từng tay (P₀ là hằng số đầu phiên, **KHÔNG** đuổi theo lọc — bài học deadlock V51 §5 mục 1: P₀ = P lúc vào làm tracker không bao giờ confirm). Nếu \|P₀\| < 0,05 thì ghi số đo + không làm gì thêm. Harness kiểm chứng: P₀ = +0,08 → xoay 2 chiều đều confirm được. |

### 1.2 Hàng đợi chính thức (số vòng chốt tại Phiên 17 — đợt đổi số lần 3)

**TUYÊN BỐ đợt sắp xếp lại mới theo Phiên 15 §1.2 dòng 168** ("không đổi số nữa cho tới khi có đợt sắp xếp lại mới do Điều hành tuyên bố"): lệnh mới của user 02/12 ~13:38 (ưu tiên sửa xoay khung nhìn + tay đẹp hơn lên trước mọi việc khác, nối tiếp lệnh ưu tiên cụm tay 28/11 ~17:18) chính là một đợt sắp xếp lại mới; phiên 17 này là tuyên bố của Điều hành về đợt sắp xếp lại đó. Đợt đổi số lần 3 này **không vi phạm quy tắc** (xem Phiên 16 §0.3: quy tắc gốc cho phép đợt sắp xếp lại mới do Điều hành tuyên bố; tiền lệ Phiên 15, Phiên 16 đều đã đổi số).

**Đổi số so với Phiên 16:** 2 vòng mới (sửa xoay khung nhìn + tay đẹp) nhận **V56–V57**; hàng đợi cũ dời **+2**. Các doc đang sống nhắc số vòng cũ (GOAL.md, roadmap, doc V37 §1 bảng địa chỉ chuẩn, các doc vòng, thiết kế WF-11, doc V55/V56 cũ) phải grep + sửa theo bảng dưới trong vòng V56 (như V55 đã làm ở đợt 2 — xem §4); biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại (tiền lệ Phiên 15).

| Vòng | Nội dung (phạm vi đóng băng) | Nghiệm thu |
|---|---|---|
| **V56** | **Sửa xoay khung nhìn 2 tay.** Xem §2 (phạm vi đóng băng đầy đủ). | Script verify mới + hồi quy V50/V51/V53 + battery + **M5 đo lại bằng tay thật** (M5a ≥ 16/20, M5c ≤ 1/10, M5h 5/5, M5d dừng ≤ ~150 ms, M5e ratchet) + chunk 2 mức. |
| **V57** | **Tay máy đẹp hơn.** Xem §3 (phạm vi đóng băng đầy đủ). | Thiết kế 2–3 phương án → user chọn → code visual-only; nhìn + M2 ≥ 8/10 + hồi quy M7 + đọc trạng thái khi tắt màu + fixture tay nhỏ + chunk 2 mức. |
| V58 | Chiều sâu (V56 cũ — giữ nguyên phạm vi Phiên 16 §1.2, kể cả ranh giới §1.1 mục 5 trên đây + đĩa ma nâng cao độ ở V58-nay, CM-16-S-1). **Bắt đầu bằng mục "Chẩn đoán từ phiếu D" bắt buộc; phiếu D phải có trước V58.** | M1-Z ≥ 0,80 m + σ giữa đoạn ≤ 10 mm (M6-a) + chỉ số chẩn đoán "sai số Z lúc buông". |
| V59 | Xoay vật (V57 cũ — giữ nhánh A/B + quy tắc chọn nhánh Phiên 16 §1.1 mục 4; **không bị vòng sửa xoay khung nhìn lấn** — TQ-17-S-7). | M5g ≥ 8/10 (nhánh A) hoặc tiêu chí cử chỉ mới trong thiết kế V59 (nhánh B). |
| V60 | Đặt chính xác lên cân (V58 cũ — giữ M3-đặt-lên-cân ≥ 40/50 + cơ chế đặt chung + sửa guard WF-01 bước 1 + bước 2). | M3-đặt-lên-cân ≥ 40/50. |
| V61–V63 | WF-11 (V59–V61 cũ). | Theo thiết kế WF-11. |
| V64 | WF-01 b.1 (V62 cũ). | — |
| V65 | KT-04/05 (V63 cũ). | — |
| V66 | C-20 (V64 cũ). | — |
| V67 | Nhóm guard (V65 cũ). | — |
| V68 | S-9/S-10 (V66 cũ). | — |
| V69 | Cử chỉ kệ #19 (V67 cũ). | — |
| V70 | Mô hình nhiệt (V68 cũ). | — |
| V71–V73 | Photogate (V69–V71 cũ). | — |
| V74 | Vòng doc đầy đủ (V72 cũ — dọn tham chiếu số cũ đợt đổi số lần 3 + nit doc V51 §7 đã biết). | — |

**Mốc hoàn thành hàng đợi code: ~Vòng 74** (Phiên 16 ước ~Vòng 72 — lệch +2 vì 2 vòng mới). Đây là ước tính, không phải cam kết thời gian. Các mục "gộp vào vòng chạm gần nhất" vẫn giữ nguyên hàng đợi: KT-11-S-2, KT-11-S-3, UD-07-S-1, gói banner/registry, D0-3/D0-4/D0-5 vẫn mở.

**Ghi chú về V56 — bắt đầu được NGAY, không chờ phiếu D:** vòng sửa xoay tự đo bằng HUD chẩn đoán trong lúc user thử lại; nghiệm thu của nó là M5 đo lại bằng tay thật. Phiếu D thu song song / ngay sau V56, **phải có trước V58** (V58 cần cỡ tay, khoảng cách ngồi, độ phủ Z thật làm đích đo).

### 1.3 Quy tắc đổi số (ghi rõ để phiên sau không đọc sai)

- Đổi số chỉ xảy ra trong đợt sắp xếp lại do Điều hành tuyên bố (Phiên 15 §1.2 dòng 168); không đổi số lẻ tẻ từng vòng.
- Mỗi đợt đổi số phải ghi bảng đổi số đầy đủ vào biên bản (như §1.2 trên) + giao 1 vòng dọn tham chiếu cũ (grep toàn bộ `docs/`, sửa theo bảng) — vòng dọn của đợt này là V56.
- Biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại (tiền lệ Phiên 15).
- **Quy tắc đặt tên (TQ-17-S-7, TQ-14-S-2):** vòng sửa này viết đầy đủ "sửa xoay khung nhìn 2 tay" trong mọi doc/commit/toast; V59 là "xoay vật"; V57 là "tay máy đẹp hơn". Không dùng chữ "xoay" trần.

## §2. QUYẾT ĐỊNH 2 — V56 sửa xoay khung nhìn 2 tay: phạm vi đóng băng + nghiệm thu

### 2.1 Phạm vi đóng băng V56 (theo thứ tự bắt buộc: đo trước — đổi sau)

| Bước | Nội dung | Ràng buộc |
|---|---|---|
| **0. HUD chẩn đoán (làm TRƯỚC khi đổi ngưỡng)** | Một dòng/chip chẩn đoán hiển thị số thật trên máy user trong lúc làm cử chỉ: P hiện tại + P_max mỗi lần thử; trạng thái tracker (idle/intent/rotating); trạng thái cổng 2 tay (mở/đóng) + median inference hiện tại; khóa nào đang giữ (zoom / viewport / không khóa); lý do chặn nếu không xoay (đang cầm / freezeZ tay nào / tay chưa mở đủ / máy chậm > 50 ms / P chưa tới ngưỡng / cổng chưa mở). Dùng lại readout có sẵn (`?perf=1` đã có `rotateDepthDiff` + `inferenceMedianMs`) nếu đủ; nếu không đủ thì thêm chip nhỏ luôn hiện ở chế độ 2 tay. Sau vòng, quyết giữ hay gỡ HUD (không để debug readout thành tính năng vĩnh viễn nếu user không cần — TQ-17-S-6). | HUD là **điều kiện** để M5 đo được bằng tay thật (KT-17-S-6). Không có HUD thì mọi lần thử sau đều là "thử mù" như lần 13:38. |
| **1. Phiên đo tay thật (5 chỉ số, KT §3 mục 2)** | Dùng HUD đo trên máy + tay thật của user: (a) P nghỉ khi 2 tay đứng yên (P₀ bẩm sinh); (b) P ổn định khi push/pull hết cỡ mỗi chiều; (c) median inference trong lúc xoay 2 tay (có vượt 50 ms không, bao nhiêu lần); (d) spanRatio trong lúc push/pull (zoom có đua không); (e) số lần intent vào / số lần confirm / số lần kill-switch giết phiên (đếm rớt ở cửa nào). Kèm phiếu R (xem §2.3). | **Không đổi ngưỡng P / gain / kill-switch trước khi có 5 chỉ số này.** Ngoại lệ duy nhất: mâu thuẫn 50 vs 60 ms (KT-17-S-1) chứng minh được bằng code + D0(a) nên được phép căn ngưỡng kill-switch theo cổng ngay, nhưng vẫn phải đo lại median 2 tay lúc xoay để chốt số cuối (KT §3 mục 4). |
| **2. Sửa theo số đo (thứ tự ưu tiên nghi phạm)** | (1) **G12 kill-switch 50 ms** (KT-17-S-1/TQ-17-S-1/CM-17-S-1 — nghi phạm số 1): căn ngưỡng theo cổng 60 ms (nới về ≥ 60 ms, hoặc đổi kill-switch thành giảm ω thay vì reset — quyết theo median đo được). (2) **Grace intent** (KT-17-S-2/TQ-17-S-2): grace 2 khung trong intent như zoom + cân nhắc carryover kiểu spanDebt cho thời gian xác nhận đã mất. (3) **Khóa chéo zoom↔xoay** (TQ-17-S-4/CM-17-S-3/KT-17-S-4): đo spanRatio thật rồi quyết — giữ luật cũ, nới điều kiện mở khóa, hay đổi tie-break theo tín hiệu (P lớn + span biên → xoay). (4) **Hiệu chuẩn riêng từng tay** (KT-17-S-3, xem §1.1 mục 6): chỉ làm nếu \|P₀\| ≥ 0,05. (5) **Phản hồi thấy ngay** (CM-17-1.2/CM-17-S-5/UD-17-S-4): chip + dòng panel từ lúc vào intent (không chờ rotating); lý do chặn hiện rõ ("đang cầm — không xoay", "tay chưa mở đủ", "máy chậm"). (6) **Ngưỡng vào 0,12** (CM-17-S-4): chỉ đổi nếu P_max tự nhiên đo được < 0,12 — tuyệt đối không hạ ngưỡng chỉ để "cho chạy được" mà không đo (thiết kế §7.3 đã cấm: hạ ngưỡng = quay sai hướng = dạy sai + gây say). | Mỗi số đổi ghi rõ "số cũ → số mới, vì số đo X" trong doc V56. Không tune mò (lệnh user 13:38). |
| **3. Harness bổ sung (script V56)** | P = 0,15 + nhiễu σ 0,05 → đo tỉ lệ confirm (KT-17-S-2); median 54 ms → tracker không bị giết oan sau khi sửa ngưỡng (KT-17-S-1); P₀ = +0,08 → xoay 2 chiều đều confirm được sau hiệu chuẩn (KT-17-S-3); span đổi +12% cùng lúc P = 0,2 → quyết định khóa nào thắng khớp thiết kế mới (KT-17-S-4); push/pull không đổi ψ → twist phải idle (KT-17-S-7). | Fixture tay nhỏ ×0,8 như V55 (UD-17-G-2: ngưỡng/gain chốt theo tay user phải kiểm lại với tay nhỏ). |
| **Không đụng** | Dấu `HAND_VIEWPORT_ROTATE_SIGN` = +1 (chờ M5a — CM-17-1.1); kẹp ±120°/phiên (chờ M5e — CM-17-1.3); pitch/dolly/quán tính/snap-back (chống say — CM-17-1.4); luật dừng-khi-cầm G6 (xem §1.1 mục 4); DepthTrust/filterZ/hiệu chuẩn 2 điểm (thuộc V58 — xem §1.1 mục 5); cửa 2 tay 60 ms (chỉ thêm phản hồi, không đổi ngưỡng cổng khi chưa có số đo). | Đổi bất kỳ mục nào trong cột này là vòng riêng, cần hội đồng. |
| **Chunk** | Ước +0,5–2 KB (logic + HUD chữ). Ngân sách 2 mức trong doc thiết kế trước khi code. **Bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng** nếu chunk đổi (tiền lệ V53/V54/V55). Dọn tham chiếu số cũ đợt đổi số lần 3 (grep `docs/` theo bảng §1.2). | Tổng 2 vòng V56+V57 ≤ 14.583 B tới ngưỡng cảnh báo. |
| **Hồi quy** | Script V50 (zoom M4) + V51 (xoay khung nhìn + twist M5g) + V53 (con trỏ) xanh; battery; M4/M5g không vỡ vì sửa xoay đụng cổng chung (CM §4). | Nếu zoom/twist hỏng vì sửa xoay thì V56 chưa xong. |

### 2.2 Nghiệm thu V56

- **Script verify mới** (`scripts/verify-vong56-sua-xoay-khung-nhin.ts`): harness 4 mục ở §2.1 bước 3 + kiểm tra mâu thuẫn ngưỡng (kill-switch ≥ cổng) + grace intent + tie-break khóa chéo + hiệu chuẩn P₀ + HUD hiện đủ 6 trường; chunk 2 mức.
- **M5 đo lại bằng tay thật (nghiệm thu chính, không phải việc thêm):** M5a ≥ 16/20 đúng chiều (10 lần/chiều, đo sau sửa); M5c ≤ 1/10 nhầm với zoom; M5h 5/5 dừng-khi-cầm; M5d dừng ≤ ~150 ms + 0 chóng mặt; M5e ratchet (thả tay rồi quay tiếp được không). M5 toàn bộ hiện "chưa đo" (doc V51 §6) — V56 chốt bằng M5 thật, không bằng harness.
- **Ghi rõ trong doc V56:** "Xoay khung nhìn sửa xong không có nghĩa là xoay vật cũng xong — M5g đo riêng ở V59" (tiền lệ UD-16-G-4 ở V55).

### 2.3 Phiếu R mới (5 số + 2 câu, thu trong lúc user thử lại V56 — UD-17-S-7)

| # | Số / câu hỏi | Để phân biệt |
|---|---|---|
| R-1 | User có thấy toast "cổng đóng" lúc thử không, sau bao lâu bật camera? | Cổng chưa mở vs P không đủ |
| R-2 | Median inference trên máy user lúc thử (đọc trên HUD) | G12 kill-switch vs các nghi phạm khác |
| R-3 | P đạt được khi đẩy 2 tay ra/vào tối đa (đọc trên HUD) + P lúc nghỉ (P₀) | Ngưỡng 0,12 vs P₀ lệch |
| R-4 | Số lần thử / thời gian để vào rotating lần đầu; tracker dừng ở trạng thái nào (idle/intent/rotating)? | Grace intent vs kill-switch |
| R-5 | Hướng quẹo có đúng ý không (M5a 10 lần/chiều) | Dấu +1 (không đổi trong V56, đo để chốt) |
| R-6 | Lúc thử xoay có đang cầm vật không? (1 câu — KT-17-G-3) | G6 dừng-khi-cầm vs bug thật |
| R-7 | Zoom 2 tay trên máy user có hoạt động không? (TQ §6 câu 2) | Cổng/máy vs riêng xoay |
| R-8 | Mất dấu tay có thường xuyên không (ánh sáng lớp)? (UD-17-G-3) | Freeze/mất dấu vs ngưỡng |

Không có phiếu R thì vòng sửa không phân biệt được "cổng đóng" vs "P không đủ" vs "giữ không đủ 200 ms" — sẽ sửa sai chỗ. Phiếu R thu **trong** V56 (HUD cho số), không chờ trước V56. Phiếu D cũ vẫn cần trước V58 (chiều sâu), không thay đổi.

### 2.4 Câu hỏi cho doc thiết kế V56 (chẩn đoán trước khi chọn biện pháp sửa — TQ §6 + KT §3)

Doc thiết kế V56 phải trả lời **trước** khi chốt hằng số mới: (1) median live + hint chậm có hiện không; (2) zoom 2 tay có được không; (3) P đã lọc đạt bao nhiêu, tracker dừng ở trạng thái nào, có lần nào vào rotating rồi bị reset không; (4) lý do freeze trong 20 lần đẩy/kéo thật (s nhảy bao nhiêu %/khung); (5) fixture chéo (đẩy/kéo kèm span đổi): zoom có confirm trước và khóa viewport không, mở khóa lại mất bao lâu; (6) kênh đo live đặt ở đâu, hiện những gì, giữ hay gỡ sau vòng; tiêu chí M5-tay-thật cho V56 là gì.

## §3. QUYẾT ĐỊNH 3 — V57 tay máy đẹp hơn: phạm vi đóng băng + nghiệm thu

### 3.1 Phạm vi đóng băng V57 (thiết kế trước — user chọn — rồi mới code)

| Hạng mục | Quyết định |
|---|---|
| Thiết kế trước | Doc thiết kế V57 viết **2–3 phương án** (lệ V55), mỗi phương án ghi rõ: đạt 6 tiêu chí CM §5.1 ở mức nào + ước chunk + hình minh họa/phác thảo. Ít nhất 1 phương án bám ảnh tham chiếu (`~/workspace/user/media_library/image/image-1396de94.png` — xem §0.3): đoạn ngón loe dần (tapered), khớp là chốt kim loại tối lõm giữa 2 tấm vỏ, lòng bàn tay + cổ tay là khối vỏ liền. Trình user chọn rồi mới code. **Không chỉnh nhỏ rồi đẩy luôn** (vd. chỉ tăng bán kính khớp lên 12 mm — V55 §3.1 đã chứng minh 10 mm đã âm khe hở ở tay nhỏ ×0,8; lệnh user 13:38). |
| Hướng phương án (góc ứng dụng, UD-17-S-6) | (A) khớp cầu + vòng billboard (vòng luôn quay mặt về camera — nhìn góc nào cũng tròn, sửa đúng điểm yếu elip); (B) tay robot liền khối — mu bàn + ngón là khối liền, khớp là gờ/vòng nổi trên khối (gọn như ảnh user gửi, ít chi tiết rời rạc); (C) ngón "xương ngoài" — đoạn ngón to hơn + khớp cầu lớn hơn + khe hở rộng hơn (đọc được từ xa, tay nhỏ vẫn thấy khe). Hình học chi tiết do Kỹ thuật/parent chốt trong doc thiết kế (KT §5). |
| Trả lời dứt điểm | Vòng XY mặt phẳng XY (V55 §6.2): billboard, chốt lõm, hay bỏ vòng — **không để lại follow-up lần nữa** (TQ-17-G-1: khi xoay khung nhìn sửa xong, tay bị nhìn nghiêng thường xuyên hơn). |
| 6 tiêu chí "đẹp mà vẫn dạy được" (CM §5.1 — bắt buộc cho mọi phương án) | (1) Khớp đọc được ngay là khớp cơ khí; (2) trạng thái đọc được khi **tắt màu** (chụm đọc bằng hình dạng — V55 đã chứng minh 109,9 → 18,0 mm, chênh 91,9 mm ≥ 25 mm; cầm vs chụm-trượt đọc bằng vật gắn trên tay); (3) gọn, không rối (kể cả mini 96×72); (4) đọc được từ góc nghiêng; (5) giữ quy ước màu (xanh dương/xanh lá chưa cầm, cam khi cầm — không thêm màu thứ tư làm trạng thái thứ tư); (6) khớp tỉ lệ cỡ tay (`HAND_AVATAR_SCALE_M`). |
| Ràng buộc kỹ thuật (KT §5) | Geometry vẫn phải dùng chung (1 instance/loại cho cả 2 tay — cấm geometry riêng từng khớp); màu giữ nguyên quy ước, 1 material/tay đổi đồng bộ (phương án cần ≥ 2 màu/tay phải tách material riêng cho vòng + ghi chi phí đồng bộ màu); trần khớp 9 mm vẫn ràng buộc mọi geometry khớp mới (kiểm chứng bằng fixture tay nhỏ trong script như V55); overlay 2D phải theo kịp 3D (bản nhẹ, cùng ngôn ngữ hình); đổi material sang `MeshStandardMaterial` tốn ~0 B (đã có trong bundle). |
| Visual-only | Như V55: không đụng handMath map, handSession/máy ý định, guard/solver, cursor V53, luật màu, cửa pose P1. |
| Chunk | Ước +0,5–3 KB nếu geometry dùng chung. Mỗi phương án ghi kèm ước chunk; phương án nào vượt ngưỡng cảnh báo 1.030.000 B thì ghi rõ trong đề xuất trình user (để user chọn có biết — CM-17-G-4). **Bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng** nếu chunk đổi. |
| Thời điểm | V57 làm sau V56 (xem §1.1 mục 1). Doc thiết kế V57 được phác thảo song song trong lúc V56 code, nhưng chỉ chốt sau khi xoay khung nhìn V56 chạy được (tiêu chí góc nghiêng §3.1 mục 4 phụ thuộc vào việc xoay có dùng thường xuyên không — CM §6 mục 1b). Code V57 chỉ sau khi user chọn phương án. |

### 3.2 Nghiệm thu V57

- **Nhìn + M2 spot-check ≥ 8/10** (như V55) + **hồi quy M7** (chấm con trỏ lm9 r=9 vẫn đọc được, không bị chi tiết tay mới nuốt — UD-17-G-4); **đọc trạng thái khi tắt màu** (mở/chụm phân biệt bằng hình dạng); fixture tay nhỏ ×0,8 (khe hở/khớp đọc được); kiểm tra góc nghiêng (nhìn sau khi xoay khung nhìn — UD-17-S-6); phiếu nhìn của user (chọn phương án nào + nhìn nghiêng có đọc được khớp không + tắt màu có phân biệt chụm/cầm không — UD-17-S-7).
- **Script verify mới** (`scripts/verify-vong57-tay-may-dep.ts`): hình học phương án được chọn (số khớp/đoạn, bán kính khớp trong trần, khe hở > 0, billboard/chốt theo thiết kế); màu đồng bộ 3 trạng thái; kiểm tra "đọc trạng thái khi tắt màu"; fixture tay nhỏ; chunk 2 mức.
- **Ghi rõ trong doc V57:** "Tay đẹp hơn không có nghĩa là điều khiển tốt hơn — M5 đo riêng ở V56, M3/M1-Z đo riêng sau các vòng điều khiển" (tiền lệ UD-16-G-4 ở V55).

## §4. Backlog xếp hạng + mục dự phòng

**Backlog xếp hạng (tác động / rủi ro / công sức):**

1. **V56 sửa xoay khung nhìn 2 tay** — khả năng hỏng hẳn trên tay thật (M5a thực tế = 0); user lệnh ưu tiên; chặn điều khiển không gian bằng tay (lệnh 28/11).
2. **V57 tay máy đẹp hơn** — user lệnh ưu tiên; visual-only, rủi ro thấp; cần bước chờ user chọn nên đi sau V56.
3. **V58 chiều sâu** (V56 cũ) — chặn mọi đích (UD-16-S-2); tiền đề của V60; cần phiếu D.
4. **V59 xoay vật** (V57 cũ) — khả năng không hoạt động (hồi quy V51 hoặc cử chỉ chưa tồn tại); độc lập với V60; nhánh A/B hoãn quyết tới thiết kế V59.
5. **V60 đặt chính xác lên cân** (V58 cũ) — chặn việc học trung thực WF-01; phụ thuộc V58 (trục Z).
6. **V61–V63 WF-11 → V64 WF-01 b.1 → V65 KT-04/05 → V66 C-20 → V67 guard → V68 S-9/S-10 → V69 kệ #19 → V70 mô hình nhiệt → V71–V73 photogate → V74 doc.**

**Mục dự phòng (nếu V56–V57 xong sớm hoặc phiếu D/R lâu về):** (1) WF11-1 (V61) — thiết kế đã validate, không phụ thuộc phiếu D; (2) D0-3/D0-4/D0-5 — đo chẩn đoán còn mở từ Phiên 15, phiếu D có thể trả lời một phần; (3) vòng doc dọn số cũ (grep `docs/` theo bảng đổi số Phiên 17) — đã giao một phần trong V56, phần còn lại dời V74.

## §5. Bất đồng còn lại (ghi rõ, không giấu)

1. **Thứ tự V56/V57 (UD vs phán quyết Điều hành).** UD đề xuất thứ tự xoay trước nhưng ghi rõ: xếp tay đẹp trước cũng chấp nhận được (vì thiết kế phương án tay cần thời gian user chọn, làm song song được) — miễn code tay đẹp sau khi user chọn. Điều hành phán xoay trước (§1.1 mục 1): thứ tự user liệt kê + xoay là khả năng hỏng hẳn + vòng tay đẹp có bước chờ user chọn. Bất đồng này là về thứ tự, không phải về tầm quan trọng của tay đẹp — V57 vẫn là vòng bắt buộc ngay sau V56.
2. **Cổng 2 tay nhấp nháy hay latched (CM/UD vs KT/TQ).** CM-17-S-2 + UD-17-S-2 mô tả cổng nhấp nháy theo từng nhịp đo; KT-17-G-1 + TQ chứng minh bằng code là cổng latched một chiều ở v2.6.0. Điều hành phán KT đúng (§0.2); phần còn đúng trong CM/UD (biên 6 ms + toast quá muộn) chuyển thành yêu cầu cho V56. Bất đồng này đã được phán quyết bằng bằng chứng code, không còn mở — ghi lại để vòng sau không quay lại giả thiết nhấp nháy.
3. **Gain có phải thủ phạm không (CM vs KT).** CM-17-1.2 muốn xem lại đường cong gain gần ngưỡng + phản hồi intent ngay; KT-17-G-2 nói gain chưa phải thủ phạm chính, không tăng gain trước khi đo P. Điều hành phán: phản hồi intent ngay trong V56; đường cong gain chỉ xem lại sau khi đo P (§1.1 mục 3).
4. **Luật dừng-khi-cầm G6 (CM vs UD vs KT).** CM: không bỏ luật; UD: đo M5h trước khi quyết đổi luật, tối thiểu báo rõ lý do; KT: hỏi user 1 câu. Điều hành phán không đổi G6 trong V56; làm 3 việc chẩn đoán + đo M5h (§1.1 mục 4).
5. **FreezeZ thuộc vòng nào (TQ/CM vs KT).** TQ/CM: V56 chỉ đo, sửa kênh Z thuộc V58. KT: đề xuất grace 2 khung cho pose/trust trong intent (phía tracker). Điều hành phán: V56 đo + chỉ sửa phía tracker; DepthTrust/filterZ thuộc V58 (§1.1 mục 5).
6. **P₀ lệch bẩm sinh xử lý ở vòng nào (KT vs CM).** KT: hiệu chuẩn riêng từng tay trong V56. CM: đo P₀, nếu |P₀| ≥ 0,05 thì ghi rõ và xem xét gộp vào vòng chiều sâu. Điều hành phán: V56 đo P₀ rồi quyết trong V56 (§1.1 mục 6).
7. **Ảnh tay robot có trên máy không (KT vs TQ + parent).** KT-17-G-4 nói ảnh không có trên máy này; TQ + parent xác minh ảnh có ở `~/workspace/user/media_library/image/image-1396de94.png` và đã xem (§0.3). KT sai vì tìm sai chỗ. Ghi lại để vòng thiết kế V57 không xin lại ảnh.
8. **Đĩa ma nâng cao độ ở V56 hay V58 (CM vs KT, từ Phiên 16).** Bất đồng này đã phán ở Phiên 16 §1.1 mục 2 (V56-nay = V58-nay theo bảng mới: đĩa ma nâng cao độ ở vòng chiều sâu, nay là V58) — không mở lại ở phiên này; ghi lại vì V56-mới (sửa xoay) không được lấn phần đĩa ma của V58-nay.
9. **Drift roadmap GĐ1** ("không vẽ đủ 21 khớp" vs code vẽ đủ 21 khớp + 21 đoạn — TQ-16-G-1, Phiên 16 §5 mục 5): không sửa roadmap §5 (ảnh chụp lịch sử); doc thiết kế V57 ghi rõ "thu gọn" đã được thay bằng "khớp rõ" rồi "tay đẹp" theo quyết định user.
10. **Thiết kế xoay khung nhìn ghi sai "Vòng triển khai: Vòng 49"** (TQ-17-G-3): không sửa thiết kế cũ; doc V56 ghi rõ thiết kế này đã triển khai ở V51, không trích số vòng 49 nữa.

## §6. Điều kiện dừng (§3 điều lệ) — CHƯA ĐẠT

- Còn phát hiện mức **nghiêm trọng** làm được ở local: KT-17-S-1/S-2/S-3, TQ-17-S-1/S-2/S-3, CM-17-S-1/S-2, UD-17-S-1/S-2 (3 trong số này là mâu thuẫn nội bộ/thiếu grace/lệch bẩm sinh trong code — đo + sửa được ở local).
- Còn phát hiện mức **nên sửa** có tác động rõ rệt và làm được ở local: TQ-17-S-4/S-5/S-6, CM-17-S-3/S-4/S-5, KT-17-S-4/S-5/S-6/S-7/S-8, UD-17-S-3/S-4/S-5/S-6/S-7.
- Checkpoint chuẩn vẫn giữ sau mỗi vòng: tsc 0, build 0, toàn bộ script verify xanh, chunk < 1.048.576 B.
- Mọi mục còn lại thuộc loại "chỉ kiểm được bằng tay thật / máy thật / giáo viên / lab sau merge" đã liệt kê rõ: M5/M1-Z/M3-đặt-lên-cân/M2/M7 tay thật "chưa đo" (nay có 1 điểm dữ liệu: M5a thực tế = 0 lúc 13:38); phiếu test D chưa có; phiếu R chưa có; D0-3/D0-4/D0-5 vẫn mở; 46 mục "chưa đo" + 33 giả định lab chưa xác nhận từ các phiên trước.
- **Không tuyên bố "HOÀN THIỆN (local)".** Tiếp tục vòng lặp: V56 sửa xoay khung nhìn 2 tay → phiên 18 rà lại từ đầu.

## §7. Việc tiếp theo cho parent

1. **Kiểm chứng biên bản này** (đọc 4 báo cáo + 3 đính chính ở §0.2/§0.3/§0.4) rồi giao triển khai theo từng vòng như thường lệ.
2. **Sửa dòng giả thiết cache trong MEMORY.md** (TQ-17-G-4): lần test 13:34 là lỗi thật trên tay thật (M5a thực tế = 0), không phải cache. Ghi thêm vào MEMORY.md: lệnh user 13:38 (sửa xoay khung nhìn + tay đẹp hơn, ưu tiên trước hàng đợi cũ) + quyết Phiên 17 (V56 sửa xoay, V57 tay đẹp, hàng đợi cũ dời +2, mốc ~V74).
3. **Vòng tiếp theo: V56 sửa xoay khung nhìn 2 tay** — viết doc thiết kế trước (theo lệnh user: thiết kế trước rồi mới code), parent kiểm chứng rồi mới giao code. Doc thiết kế V56 phải có: bảng đổi số §1.2 để dọn tham chiếu cũ; ngân sách chunk 2 mức; 6 câu hỏi chẩn đoán §2.4; đặc tả HUD chẩn đoán (§2.1 bước 0); giao thức đo 5 chỉ số + phiếu R (§2.3); thứ tự nghi phạm + ranh giới "không đụng" (§2.1); tiêu chí M5-tay-thật (§2.2).
4. **Thu phiếu R** trong lúc user thử lại V56 (8 mục §2.3) + hỏi user 1 câu (lúc thử xoay 13:34 có đang cầm vật không) trước khi code V56 — hoặc ghi câu hỏi này vào đầu doc thiết kế V56 để parent hỏi user.
5. **Thu phiếu test D** song song / ngay sau V56, **phải có trước V58** (chiều sâu) — kèm các mục hỏi ở Phiên 16 §3.1 (hiệu chuẩn 2 điểm? trễ Z? cử chỉ xoay đã thử + chiều quan sát được? tỉ lệ đặt đúng đĩa + lần trượt rơi đi đâu? cỡ tay + khoảng cách ngồi + độ phủ Z 40/50/60/70 cm?).
6. **Doc thiết kế V57 (tay máy đẹp hơn)** phác thảo song song trong lúc V56 code, chốt sau khi xoay khung nhìn V56 chạy được; trình user chọn 2–3 phương án rồi mới code V57.
7. **Không quyết chuyện đẩy GitHub trong phiên này** (điều lệ §5) — đẩy V6–55 đã xong (PR #8 merge 2026-12-02 ~13:30); cụm V56–V57 lên web ở lần đẩy sau theo quyết định của user.
