# THIẾT KẾ V56 — SỬA XOAY KHUNG NHÌN 2 TAY

- Ngày: 02/12/2026. Quyết định: Hội đồng Phiên 17 (`docs/implementation/hoi-dong/PHIEN_17/05-dieu-hanh-quyet-dinh.md` §1–§2).
- Lệnh user 13:38 (02/12, test tay thật trên web v2.6.0 — lỗi thật, KHÔNG phải cache): sửa lỗi xoay khung nhìn 2 tay + làm tay máy đẹp hơn, ưu tiên trước hàng đợi cũ; **sửa theo số liệu thật, không đoán**.
- Vòng này: V56 = sửa xoay khung nhìn 2 tay (làm trước). V57 = tay máy đẹp hơn (làm sau, thiết kế 2–3 phương án → user chọn → mới code).
- Quy tắc đặt tên (TQ-17-S-7): vòng này viết đầy đủ "sửa xoay khung nhìn 2 tay" trong mọi doc/commit/toast; V59 là "xoay vật"; V57 là "tay máy đẹp hơn". Không dùng chữ "xoay" trần.

## §0. Quyết định đã chốt

1. **Lỗi thật, đã xác nhận trên web v2.6.0:** user đưa 1 tay ra + 1 tay vào theo chiều sâu mà khung nhìn không xoay được (M5a thực tế = 0 lúc 13:34). V51 chỉ xong harness (M5a 20/20 trong script); M5 chưa từng đo bằng tay thật.
2. **Đo trước — đổi sau:** vòng này làm HUD chẩn đoán hiển thị số thật trên máy user TRƯỚC khi đổi bất kỳ ngưỡng/gain nào; đo 5 chỉ số tay thật + phiếu R 8 mục; rồi mới sửa theo số đo, theo thứ tự nghi phạm. Ngoại lệ duy nhất: mâu thuẫn 50 vs 60 ms chứng minh được bằng code + D0(a) nên được phép căn ngưỡng kill-switch theo cổng ngay, nhưng vẫn phải đo lại median 2 tay lúc xoay để chốt số cuối.
3. **Nghi phạm xếp hạng (4/4 báo cáo hội tụ):** (1) kill-switch G12 50 ms mâu thuẫn cổng 2 tay 60 ms; (2) intent không có grace; (3) P₀ = 0 + sRef chung gây lệch bẩm sinh.
4. **Đính chính (không tranh cãi lại):** cổng 2 tay KHÔNG nhấp nháy ở v2.6.0 (latched một chiều, chỉ tắt khi hạ cấp CPU median > 100 ms); "nhấp nháy" là hành vi cổng 40 ms cũ trước V50. Khi nhắc cổng 2 tay thì nói "cổng latched, mở sau 5 s khi median < 60 ms".
5. **V56 bắt đầu được NGAY, không chờ phiếu D.** Phiếu D thu song song / ngay sau V56, phải có trước V58 (chiều sâu).

## §1. Bảng đổi số đợt 3 (Phiên 17 §1.2 — dọn tham chiếu trong vòng này)

Đợt đổi số lần 3 do Điều hành tuyên bố theo Phiên 15 §1.2 (lệnh user 13:38 là đợt sắp xếp lại mới). 2 vòng mới nhận V56–V57; hàng đợi cũ dời +2. V56 grep toàn bộ `docs/` + sửa mọi chỗ nhắc số vòng cũ theo bảng dưới (như V55 đã làm ở đợt 2); biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại.

| Số mới | Nội dung | Số cũ |
|---|---|---|
| V56 | Sửa xoay khung nhìn 2 tay (vòng này) | — (mới) |
| V57 | Tay máy đẹp hơn (vòng sau) | — (mới) |
| V58 | Chiều sâu | V56 |
| V59 | Xoay vật | V57 |
| V60 | Đặt chính xác lên cân | V58 |
| V61–V63 | WF-11 | V59–V61 |
| V64 | WF-01 b.1 | V62 |
| V65 | KT-04/05 | V63 |
| V66 | C-20 | V64 |
| V67 | Nhóm guard | V65 |
| V68 | S-9/S-10 | V66 |
| V69 | Cử chỉ kệ #19 | V67 |
| V70 | Mô hình nhiệt | V68 |
| V71–V73 | Photogate | V69–V71 |
| V74 | Vòng doc đầy đủ | V72 |

Mốc hoàn thành hàng đợi code: ~V74 (ước tính, không phải cam kết thời gian).

## §2. Trạng thái hiện tại (địa chỉ chuẩn đã kiểm chứng 02/12)

### 2.1 Hằng số xoay khung nhìn (`src/hand-tracking/handMath.ts`)

| Hằng số | Dòng | Giá trị | Ghi chú |
|---|---|---|---|
| `HAND_VIEWPORT_ROTATE_SIGN` | :2386 | `+1` | Không đổi trong V56 (chờ M5a) |
| `HAND_VIEWPORT_ROTATE_DEADZONE` | :2388 | `0.05` | Vùng chết |
| `HAND_VIEWPORT_ROTATE_ENTER` | :2390 | `0.12` | Ngưỡng vào intent (≈ chênh cỡ tay 13% ⇔ s_phải/s_trái ≥ 1,128 ⇔ ±3 cm ở 50 cm) |
| `HAND_VIEWPORT_ROTATE_EXIT` | :2392 | `0.06` | Ngưỡng ra |
| `HAND_VIEWPORT_ROTATE_CONFIRM_MS` | :2394 | `200` | Xác nhận liên tục 200 ms |
| `HAND_VIEWPORT_ROTATE_STOP_MS` | :2396 | `100` | Grace dừng khi đang rotating |
| `HAND_VIEWPORT_ROTATE_K_DEG_PER_S` | :2398 | `150` | Gain: ω = 150 × (signalAbs − 0,05) |
| `HAND_VIEWPORT_ROTATE_MAX_DEG_PER_S` | :2402 | `60` | Kẹp tốc độ |
| `HAND_VIEWPORT_ROTATE_MAX_DEG` | :2406 | `120` | Kẹp tích lũy ±120°/phiên |
| `HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS` | :2409 | `50` | **Kill-switch G12 — nghi phạm số 1** |

Ở P = 0,12 tốc độ chỉ ~10°/s — người thử lần đầu tưởng không quay dù tracker đang quay đúng luật (CM-17-1.2). Đây là vấn đề cảm nhận, không phải lỗi tốc độ: sửa bằng phản hồi intent ngay (§5 mục 5), không tăng gain mù.

### 2.2 Ba nghi phạm (đã kiểm chứng bằng code + số đo D0(a))

**Nghi phạm 1 — Kill-switch G12 50 ms mâu thuẫn cổng 2 tay 60 ms (KT-17-S-1 / TQ-17-S-1 / CM-17-S-1).**
- `HandCameraPanel.tsx:1284–1285`: đang `rotating` mà median inference > `HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS` (50 ms) thì reset tracker về idle mỗi khung (chú thích G12 ở :1278).
- `handMath.ts:1503`: `HAND_TWO_HANDS_GATE_MEDIAN_MS = 60` (V50 nới 40 → 60 ms theo D0(a), chú thích :1500).
- Máy có median trong (50, 60] ms thì mở được cổng 2 tay, zoom được, twist được — nhưng mọi phiên xoay bị giết ngay khi vừa confirm. D0(a) trên máy user: **29/49/54 ms — mốc 54 ms nằm trong vùng chết (50, 60]**. Chứng minh được bằng code + số đo đã có, không cần đo thêm để kết luận mâu thuẫn.
- Zoom không có luật giết tương tự (grep chỉ trúng đúng chỗ xoay).

**Nghi phạm 2 — Intent không có grace (KT-17-S-2 / TQ-17-S-2).**
- `handMath.ts:2582–2590`: trong 200 ms xác nhận, bất kỳ khung nào có |P đã lọc| < 0,12 (hoặc mất pose mở / mất trust) là reset toàn bộ đồng hồ về 0 (`intentSinceMs` ở :2519, kiểm tra confirm ở :2597).
- Cộng lọc One Euro 1 Hz (τ ≈ 159 ms) → lần xoay đầu tiên ~350 ms sau khi bắt đầu cử chỉ.
- Nhiễu `s` đã biết (V49: σ 10–14 mm) → P lượn quanh ngưỡng có thể khiến 200 ms liên tục không bao giờ đủ. Cùng họ lỗi deadlock P₀ ở V51 §5.1, mới sửa một nửa. Zoom đã được sửa đúng lớp lỗi này ở V50 (`HAND_ZOOM_POSE_GRACE_FRAMES = 2` ở `handMath.ts:1573`, dùng ở :1643; spanDebt); xoay chưa có gì tương đương.
- Ước tính (KT §3, cần đo thật): P thô σ ≈ 0,07, sau lọc 1 Hz σ ≈ 0,03 — với P ổn định 0,15 thì xác suất confirm trong cửa sổ 200 ms chỉ ~50%; với P = 0,20 thì rớt hiếm.

**Nghi phạm 3 — P₀ = 0 + sRef chung: lệch bẩm sinh không trừ (KT-17-S-3).**
- `HandCameraPanel.tsx:630`: `const sRef = st.sRef ?? DEFAULT_HAND_SIZE_REF_RATIO * vw;` — **một sRef chung cho cả 2 tay**. Tay phải to hơn tay trái 5–10% thì P₀ ≈ 0,05–0,10: một chiều xoay cần biên gấp 5 lần chiều kia, chiều kia có thể tự vào intent khi đứng yên.
- V51 §5 mục 1 đã ghi follow-up này ("hiệu chuẩn riêng từng tay, nếu M5 thấy P₀ trôi") — nay M5 thấy rồi.

**Các nghi phạm mức "nên sửa":**
- Khóa chéo zoom↔xoay (TQ-17-S-4 / CM-17-S-3 / KT-17-S-4): `handMath.ts:2708` (khối khóa chéo, arbiter ở :2439) — tracker nào confirm trước thì khóa, tracker kia reset về idle và không được vào lại cho tới khi cả 2 tay về trung tính; hòa thì zoom thắng. Đẩy tay tới làm span tăng theo phối cảnh → zoom có thể confirm trước và khóa viewport; giữ tư thế đẩy/kéo thì |P| ≥ 0,12 nên "về trung tính" không bao giờ tới → kẹt. Cần đo spanRatio thật rồi quyết.
- Pose mở + trust không grace trong intent (KT-17-S-5): đề xuất grace 2 khung như zoom (phía tracker).
- Không có phản hồi nhìn thấy khi xoay lỗi (KT-17-S-6 / UD-17-S-4): chip chỉ hiện sau khi confirm; học sinh không biết đẩy chưa đủ mạnh, giữ chưa đủ lâu, hay cổng đang đóng. M5 không đo được vì thế.
- Xoay yêu cầu twist tracker idle, chưa kiểm chứng (KT-17-S-7).
- Trusted cả 2 tay + freezeZ có thể tự kích hoạt bởi chính cú đẩy nhanh (TQ-17-S-5) — V56 chỉ đo lý do freeze, không đụng DepthTrust/filterZ.

### 2.3 Cổng 2 tay — cơ chế thật (đính chính)

`TwoHandGate` latched một chiều (`handMath.ts:1520–1555`): đã bật thì giữ, chỉ tắt khi hạ cấp CPU (median > 100 ms). D0(a) 29/49/54 ms đều < 60 → cổng mở sau 5 s median < 60 ms liên tục và giữ. Phần còn đúng trong CM-17-S-2 / UD-17-S-2: (a) biên chỉ còn 6 ms (54 vs 60) — cổng mở chậm/không chắc lúc camera mới bật; (b) toast "cổng đóng" chỉ hiện sau camera ≥ 30 s + đã thấy 2 tay + 1 lần/phiên — user thử ngay trong 30 s đầu thì không có tín hiệu nào.

### 2.4 Sáu câu hỏi chẩn đoán (doc này phải trả lời TRƯỚC khi chốt hằng số mới — TQ §6 + KT §3)

1. Median live lúc xoay là bao nhiêu, hint "máy chậm" có hiện không? (Kill-switch có giết phiên không?)
2. Zoom 2 tay trên máy user có hoạt động không? (Nếu zoom được mà xoay không được → cổng đang mở, loại trừ nghi phạm cổng; nếu zoom cũng không được → nghi phạm cổng/máy lên hàng đầu.)
3. P đã lọc đạt bao nhiêu, tracker dừng ở trạng thái nào (idle/intent/rotating), có lần nào vào rotating rồi bị reset không?
4. Lý do freeze trong 20 lần đẩy/kéo thật (s nhảy bao nhiêu %/khung)?
5. Fixture chéo (đẩy/kéo kèm span đổi): zoom có confirm trước và khóa viewport không, mở khóa lại mất bao lâu?
6. Kênh đo live đặt ở đâu, hiện những gì, giữ hay gỡ sau vòng; tiêu chí M5-tay-thật cho V56 là gì? (Xem §3 + §8.)

## §3. HUD chẩn đoán (bước 0 — làm TRƯỚC khi đổi ngưỡng)

Một dòng/chip chẩn đoán hiển thị số thật trên máy user trong lúc làm cử chỉ. Dùng lại readout có sẵn (`?perf=1` đã có `rotateDepthDiff` ở `HandCameraPanel.tsx:1008` + `inferenceMedianMs` ở :1179–1186) nếu đủ; nếu không đủ thì thêm chip nhỏ luôn hiện ở chế độ 2 tay. HUD hiện đủ 6 trường:

| Trường | Nguồn | Để trả lời |
|---|---|---|
| P hiện tại + P_max mỗi lần thử | tracker (signalAbs) | Ngưỡng 0,12 vs P thật |
| Trạng thái tracker | idle / intent / rotating | Dừng ở cửa nào |
| Trạng thái cổng 2 tay (mở/đóng) + median inference hiện tại | TwoHandGate + handPerfStats | Cổng chưa mở vs P không đủ |
| Khóa nào đang giữ | zoom / viewport / không khóa | Khóa chéo có chặn không |
| Lý do chặn nếu không xoay | đang cầm / freezeZ tay nào / tay chưa mở đủ / máy chậm > 50 ms / P chưa tới ngưỡng / cổng chưa mở | Sửa đúng chỗ |
| Số lần intent / confirm / kill-switch giết phiên | bộ đếm trong phiên đo | Rớt ở cửa nào |

Sau vòng, quyết giữ hay gỡ HUD (không để debug readout thành tính năng vĩnh viễn nếu user không cần — TQ-17-S-6). HUD là **điều kiện** để M5 đo được bằng tay thật (KT-17-S-6). Không có HUD thì mọi lần thử sau đều là "thử mù" như lần 13:38.

## §4. Giao thức đo 5 chỉ số + phiếu R (bước 1)

### 4.1 Năm chỉ số tay thật (đo trên máy + tay thật của user bằng HUD)

| # | Chỉ số | Cách đo | Dùng để quyết |
|---|---|---|---|
| (a) | P₀ nghỉ khi 2 tay đứng yên | 2 tay mở, đứng yên 3 s, đọc P | Lệch bẩm sinh; ngưỡng làm hiệu chuẩn riêng từng tay: \|P₀\| ≥ 0,05 |
| (b) | P ổn định khi push/pull hết cỡ mỗi chiều | Đẩy phải tới + trái lui hết cỡ (giữ 2 s), rồi ngược lại; đọc P mỗi chiều | Ngưỡng vào 0,12 có đạt được tự nhiên không; chênh 2 chiều có đối xứng không |
| (c) | Median inference trong lúc xoay 2 tay | Đọc median trên HUD trong lúc làm cử chỉ; đếm số lần vượt 50 ms | Chốt số cuối kill-switch |
| (d) | spanRatio trong lúc push/pull | Đọc span lúc đẩy/kéo so với lúc nghỉ | Khóa chéo zoom↔xoay: zoom có đua không |
| (e) | Số lần intent vào / số lần confirm / số lần kill-switch giết phiên | Bộ đếm HUD trong 20 lần thử | Rớt ở cửa nào (grace vs kill-switch vs khóa) |

**Không đổi ngưỡng P / gain / kill-switch trước khi có 5 chỉ số này.** Fixture tay nhỏ ×0,8 như V55 (ngưỡng/gain chốt theo tay user phải kiểm lại với tay nhỏ).

### 4.2 Phiếu R mới (8 mục, thu trong lúc user thử lại V56 — UD-17-S-7)

| # | Số / câu hỏi | Để phân biệt |
|---|---|---|
| R-1 | User có thấy toast "cổng đóng" lúc thử không, sau bao lâu bật camera? | Cổng chưa mở vs P không đủ |
| R-2 | Median inference trên máy user lúc thử (đọc trên HUD) | G12 kill-switch vs các nghi phạm khác |
| R-3 | P đạt được khi đẩy 2 tay ra/vào tối đa (đọc trên HUD) + P lúc nghỉ (P₀) | Ngưỡng 0,12 vs P₀ lệch |
| R-4 | Số lần thử / thời gian để vào rotating lần đầu; tracker dừng ở trạng thái nào (idle/intent/rotating)? | Grace intent vs kill-switch |
| R-5 | Hướng quẹo có đúng ý không (M5a 10 lần/chiều) | Dấu +1 (không đổi trong V56, đo để chốt) |
| R-6 | Lúc thử xoay 13:34 có đang cầm vật không? (1 câu — KT-17-G-3) — **ĐÃ TRẢ LỜI 02/12 ~14:15: tay KHÔNG cầm vật → G6 không giải thích được triệu chứng; lỗi là thật trong tracker.** | G6 dừng-khi-cầm vs bug thật |
| R-7 | Zoom 2 tay trên máy user có hoạt động không? (TQ §6 câu 2) | Cổng/máy vs riêng xoay |
| R-8 | Mất dấu tay có thường xuyên không (ánh sáng lớp)? (UD-17-G-3) | Freeze/mất dấu vs ngưỡng |

Không có phiếu R thì vòng sửa không phân biệt được "cổng đóng" vs "P không đủ" vs "giữ không đủ 200 ms" — sẽ sửa sai chỗ. Phiếu R thu **trong** V56 (HUD cho số), không chờ trước V56. Phiếu D cũ vẫn cần trước V58 (chiều sâu), không thay đổi.

**Câu hỏi hỏi user TRƯỚC KHI CODE V56 (R-6):** lúc thử xoay 13:34 bạn có đang cầm vật không? Nếu có cầm thì G6 (dừng-khi-cầm) giải thích toàn bộ triệu chứng — đó là vấn đề dạy (hướng dẫn chưa nói rõ), không phải vấn đề code.

## §5. Sửa theo số đo (bước 2 — thứ tự ưu tiên nghi phạm)

| Thứ tự | Việc | Quyết theo số đo |
|---|---|---|
| (1) | **G12 kill-switch 50 ms** | Căn ngưỡng theo cổng 60 ms (nới về ≥ 60 ms, hoặc đổi kill-switch thành giảm ω thay vì reset — quyết theo median đo được ở §4.1(c)). |
| (2) | **Grace intent** | Grace 2 khung trong intent như zoom (`HAND_ZOOM_POSE_GRACE_FRAMES = 2`) + cân nhắc carryover kiểu spanDebt cho thời gian xác nhận đã mất. |
| (3) | **Khóa chéo zoom↔xoay** | Đo spanRatio thật (§4.1(d)) rồi quyết — giữ luật cũ, nới điều kiện mở khóa, hay đổi tie-break theo tín hiệu (P lớn + span biên → xoay). |
| (4) | **Hiệu chuẩn riêng từng tay** | Chỉ làm nếu \|P₀\| ≥ 0,05 (§4.1(a)). P₀ là hằng số đầu phiên, **KHÔNG** đuổi theo lọc — bài học deadlock V51 §5 mục 1: P₀ = P lúc vào làm tracker không bao giờ confirm. |
| (5) | **Phản hồi thấy ngay** | Chip + dòng panel từ lúc vào intent (không chờ rotating); lý do chặn hiện rõ ("đang cầm — không xoay", "tay chưa mở đủ", "máy chậm"). |
| (6) | **Ngưỡng vào 0,12** | Chỉ đổi nếu P_max tự nhiên đo được < 0,12 (§4.1(b)) — tuyệt đối không hạ ngưỡng chỉ để "cho chạy được" mà không đo (thiết kế V51 §7.3 đã cấm: hạ ngưỡng = quay sai hướng = dạy sai + gây say). |

Mỗi số đổi ghi rõ "số cũ → số mới, vì số đo X" trong doc V56. Không tune mò (lệnh user 13:38).

## §6. Ranh giới "không đụng"

- Dấu `HAND_VIEWPORT_ROTATE_SIGN` = +1 (chờ M5a — CM-17-1.1).
- Kẹp ±120°/phiên (chờ M5e — CM-17-1.3).
- Pitch/dolly/quán tính/snap-back (chống say — CM-17-1.4).
- Luật dừng-khi-cầm G6 (§1.1 mục 4 Phiên 17): không đổi trong V56; làm 3 việc chẩn đoán + đo M5h (hỏi R-6, HUD hiện "đang cầm — không xoay", đo M5h 5/5 ở nghiệm thu).
- DepthTrust/filterZ/hiệu chuẩn 2 điểm (thuộc V58 — §1.1 mục 5 Phiên 17). V56 được phép: thêm grace 2 khung cho pose/trust trong intent (phía tracker, như zoom) + log lý do freeze trong 20 lần đẩy/kéo thật. V56 **không được**: nới điều kiện freeze, đổi filterZ, đổi hiệu chuẩn.
- Ngưỡng cổng 2 tay 60 ms (chỉ thêm phản hồi, không đổi ngưỡng cổng khi chưa có số đo).
- Đổi bất kỳ mục nào trong danh sách này là vòng riêng, cần hội đồng.

## §7. Ngân sách chunk 2 mức

- Hiện tại: chunk chính **1.015.417 B** (v2.6.0, đã lên main). Ngưỡng cảnh báo (doc-only) 1.030.000 B — dư **14.583 B**. Trần cứng 1.048.576 B — dư **33.159 B**.
- V56 ước **+0,5–2 KB** (logic + HUD chữ). V57 ước +0,5–3 KB nếu geometry dùng chung. **Tổng 2 vòng V56+V57 ≤ 14.583 B** để không chạm cảnh báo; vượt thì ghi rõ công khai trong doc vòng.
- **Bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng** nếu chunk đổi (tiền lệ V53/V54/V55). Dọn tham chiếu số cũ đợt đổi số lần 3 (grep `docs/` theo bảng §1).

## §8. Nghiệm thu

### 8.1 Script verify mới (`scripts/verify-vong56-sua-xoay-khung-nhin.ts`)

Harness kiểm chứng 5 mục + kiểm tra mâu thuẫn ngưỡng + chunk 2 mức:
1. P = 0,15 + nhiễu σ 0,05 → đo tỉ lệ confirm (KT-17-S-2 — grace intent có tác dụng).
2. Median 54 ms → tracker không bị giết oan sau khi sửa ngưỡng (KT-17-S-1).
3. P₀ = +0,08 → xoay 2 chiều đều confirm được sau hiệu chuẩn (KT-17-S-3).
4. Span đổi +12% cùng lúc P = 0,2 → quyết định khóa nào thắng khớp thiết kế mới (KT-17-S-4).
5. Push/pull không đổi ψ → twist phải idle (KT-17-S-7).
6. HUD hiện đủ 6 trường (§3).
7. Fixture tay nhỏ ×0,8 như V55.

### 8.2 Hồi quy

Script V50 (zoom M4) + V51 (xoay khung nhìn + twist M5g) + V53 (con trỏ) xanh; battery; M4/M5g không vỡ vì sửa xoay đụng cổng chung (CM §4). Nếu zoom/twist hỏng vì sửa xoay thì V56 chưa xong.

### 8.3 M5 đo lại bằng tay thật (nghiệm thu chính, không phải việc thêm)

M5a ≥ 16/20 đúng chiều (10 lần/chiều, đo sau sửa); M5c ≤ 1/10 nhầm với zoom; M5h 5/5 dừng-khi-cầm; M5d dừng ≤ ~150 ms + 0 chóng mặt; M5e ratchet (thả tay rồi quay tiếp được không). M5 toàn bộ hiện "chưa đo" (doc V51 §6) — V56 chốt bằng M5 thật, không bằng harness.

**Ghi rõ trong doc V56:** "Xoay khung nhìn sửa xong không có nghĩa là xoay vật cũng xong — M5g đo riêng ở V59" (tiền lệ UD-16-G-4 ở V55).

## §9. V57 phác thảo song song

Doc thiết kế V57 (tay máy đẹp hơn) được phác thảo song song trong lúc V56 code, nhưng chỉ chốt sau khi xoay khung nhìn V56 chạy được (tiêu chí góc nghiêng phụ thuộc vào việc xoay có dùng thường xuyên không — CM §6 mục 1b). V57: thiết kế 2–3 phương án (A khớp cầu + vòng billboard; B tay liền khối; C ngón "xương ngoài") theo 6 tiêu chí "đẹp mà vẫn dạy được", ít nhất 1 phương án bám ảnh tham chiếu `~/workspace/user/media_library/image/image-1396de94.png`; trình user chọn rồi mới code, visual-only.
