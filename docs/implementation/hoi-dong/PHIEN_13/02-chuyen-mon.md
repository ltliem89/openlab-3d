# PHIÊN 13 — BÁO CÁO AI CHUYÊN MÔN (vật lý, sư phạm, chương trình)

**Ngày:** 2026-11-28 · **Trạng thái hệ thống lúc đánh giá:** Vòng 43 (solver: phân loại độ mạnh axit/bazơ theo bản chất) vừa CHỐT kiểm chứng (parent kiểm chứng độc lập ~04:43): script V43 85/0, tsc 0, build 0, chunk chính 1.002.290 B, battery 78/78 script exit 0, i18n 260/0/1, trigger KHÔNG kích hoạt. Doc V43: `docs/implementation/INTL_VONG43_SOLVER.md` (639 dòng chạm / 13 file). Bảng tổng giả định lab 33 mục, 0 đã xác nhận; bảng "chưa đo" 46/46 (D-46 mới).

**Phạm vi đọc độc lập của báo cáo này:** điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md`; biên bản Phiên 12 `docs/implementation/hoi-dong/PHIEN_12/05-dieu-hanh-quyet-dinh.md` (toàn bộ); doc V43 `docs/implementation/INTL_VONG43_SOLVER.md` (toàn bộ); bảng tổng giả định lab `docs/implementation/BANG_TONG_GIA_DINH_LAB.md` (toàn bộ). Mọi số liệu dưới đây đều đối chiếu bằng code/doc thật (grep + tính lại bằng python); số test/chunk/battery là số parent đã kiểm chứng — chuyên môn **không chạy lại toàn bộ battery** (có chạy thử script V43 nhưng hết timeout 120 s ở phần sub-run harness, chỉ thấy các check §3 đang PASS; không dùng lần chạy dở đó làm bằng chứng số).

## Kết luận chung

**Solver V43 ĐÚNG về khoa học.** Phân loại theo `sampleKind` sửa đúng cả 3 lỗi cũ (CH₃COOH 0,1 M, HCl 10⁻⁴ M, NaOH loãng pH 8); 7 test khóa + 3 assert hồi quy + vinegar/lemon/fallback đều tính lại khớp code thật; 4 preset pH đã gắn nhãn "giả định — cần xác nhận" và giới hạn fallback water/custom đã ghi rõ trong bảng tổng. **Không phát hiện nghiêm trọng mới nào do V43 gây ra.**

Tuy nhiên có **1 phát hiện mới mức nên sửa** do chính V43 làm lộ ra (CM-13-S-3): các nhánh phân loại mới (`lemon`/`soap`/`limewater`/`vinegar`) **không tới được từ UI lớp học** — nút chọn mẫu trên ống nghiệm chỉ có 3 mẫu, union TUB chỉ có 4 loại — nên phần lớn giá trị sư phạm của V43 hiện vẫn "ngủ" cùng với đầu ra phân loại (0 nơi hiển thị, kế thừa CM-09-S-1). Đây không phải lỗi phân loại, mà là lỗi **đường đi sư phạm**: học sinh không bao giờ gặp được nhãn đúng mới này trong luồng WF-15 thật.

**S-17 vẫn MỞ, vẫn là nghiêm trọng duy nhất** — số học kiểm lại bằng code thật vẫn đúng y nguyên như Phiên 11 đính chính (xem §3). V42 (WF-05 bước 2) vẫn chưa đủ điều kiện giao: không có file thiết kế (find `*STEP2*` / `*V42*` / `*BACKBONE*` = 0 kết quả, xác minh lại trong phiên này) và mọi địa chỉ chuyên môn Phiên 12 nêu vẫn còn nguyên sau V43 (V43 không chạm `ExperimentWorkflows.ts` hay `AssemblySystem.ts`).

**Bảng tổng hợp phát hiện Phiên 13 (Chuyên môn): 1 nghiêm trọng (kế thừa S-17) / 5 nên sửa (1 mới, 4 kế thừa) / 8 ghi chú.**

| Mức | Mã | Nội dung vắn tắt |
|---|---|---|
| Nghiêm trọng | CM-13-N-1 | S-17 vẫn MỞ (kế thừa) — số học kiểm lại đúng: bỏ qua b.1 = 0, thử rồi fail = 28,33; (b) còn chênh 11,67 |
| Nên sửa | CM-13-S-1 | WF-05 b.4: công thức "K đóng ⟹ mạch kín" sai chiều + guard tìm `lamp` rồi không dùng (kế thừa CM-12-S-3) |
| Nên sửa | CM-13-S-2 | WF-05 b.2/b.3 dùng "⟹" ngược chiều sư phạm + typo b.1 "ho mach" (kế thừa CM-12-S-3) |
| Nên sửa | CM-13-S-3 | **MỚI:** nhánh lemon/soap/limewater/vinegar của solver không tới được từ UI (TUB union + nút chọn mẫu chỉ có 3 mẫu) |
| Nên sửa | CM-13-S-4 | WF-15: pH CH₃COOH ghi 2,90 trong đề/guard nhưng solver tính 2,88 (lệch 0,02, trong dung sai ±0,05 nên guard vẫn pass) |
| Nên sửa | CM-13-S-5 | WF-15 b.3 "~ 11" lệch 0,5 so với preset 11,50 (kế thừa CM-12-S-5) |
| Ghi chú | CM-13-G-1 | Limewater 12,00 vs bão hòa tính lại ~12,67: ghi chú trong bảng đã đúng khoảng lệch 0,4–0,7 |
| Ghi chú | CM-13-G-2 | NaOH pH 8 chỉ dựng được qua override `phSetting`, không qua `concentrationM` (kẹp tới pH 9,0) — test tổng hợp, không phải luồng lớp học |
| Ghi chú | CM-13-G-3 | `sampleKind` lạ/không có trong union rơi im lặng về fallback theo pH, không báo gì |
| Ghi chú | CM-13-G-4 | Xà phòng → `base_weak`: đúng ở mức sư phạm phổ thông nhưng `reasonVi` không giải thích cơ chế thủy phân |
| Ghi chú | CM-13-G-5 | Chanh (axit citric đa nấc) → `acid_weak`: đúng, nhưng preset pH cố định 2,40 bỏ qua nồng độ |
| Ghi chú | CM-13-G-6 | Công thức xấp xỉ √ (Ka·C) cho CH₃COOH/giấm: đủ chính xác ở 0,1 M và 1 M, không cần sửa |
| Ghi chú | CM-13-G-7 | Catalog map 6 hàng lỗi thời vẫn để vòng doc đầy đủ (kế thừa CM-12-S-4) |
| Ghi chú | CM-13-G-8 | Doc V43 §8 giữ ảnh chụp "solver :220–235" trong doc V41: đúng quy tắc ảnh chụp, không phải địa chỉ chết live |

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)"** — S-17 vẫn mở; V42–V44 và các mục backlog sau vẫn còn; 46/46 mục đo vẫn "Chưa đo".

---

## 1. V43 rà lại — khoa học của solver mới

### 1.1 Đối chiếu code thật

Đọc thật `src/scientific-solvers/ChemicalSolutionSolver.ts`:

- Union `sampleKind` :37 đã có `'vinegar'` (đủ 9 loại: water, hcl, naoh, ch3cooh, vinegar, lemon, soap, limewater, custom). **Không** thêm vào union TUB ở `src/domain/types.ts:405` (`'hcl' | 'water' | 'naoh' | 'ch3cooh'`) — đúng như đặc tả V43 §3.A (đó là union nút chọn mẫu trên UI).
- Khối phân loại nay là `switch (sampleKind)` :228 (khai báo :220, `reasonVi` :299) — khớp doc V43 §1 (khối cũ :220–235 → :223–259, `reasonVi` :275 → :299, dời +24).
- Vá CM-12-S-1 có thật ở :193–195: comment ghi `'vinegar'` = giấm pha loãng 0,1 M, nhãn "giả định — cần xác nhận", giấm chai ~0,83 M → pH ≈ 2,42.
- Màu giấy quỳ vẫn theo pH thật (:260–262: `< 6,8` đỏ, `≤ 7,2` tím, còn lại xanh) — đúng vật lý: quỳ đổi màu theo [H⁺], không theo bản chất chất. CH₃COOH 0,1 M nay là `acid_weak` nhưng quỳ vẫn đỏ — nhất quán.
- Cách tính pH không đổi; guard WF-15 không đổi (xác minh bằng grep: `ExperimentWorkflows.ts` không có thay đổi nào thuộc V43; các địa chỉ WF-05 §4 dưới đây còn nguyên).

### 1.2 Tính lại độc lập bằng python (Ka = 1,75×10⁻⁵; pH = −log₁₀[H⁺])

| Trường hợp | Tính lại | Code / doc V43 | Kết luận |
|---|---|---|---|
| CH₃COOH 0,1 M: √ (1,75e-5 × 0,1) | pH **2,878** | `acid_weak`, pH ≈ 2,88 | ĐÚNG — lỗi cũ (gán `acid_strong` vì pH < 3,5) đã sửa |
| CH₃COOH 1 M: √ (1,75e-5 × 1) | pH **2,378** | `acid_weak`, pH ≈ 2,38 | ĐÚNG — vẫn yếu dù pH thấp; đúng bản chất (Ka nhỏ, điện li một phần) |
| HCl 10⁻⁴ M | pH **4,00** | `acid_strong` | ĐÚNG — lỗi cũ (gán `acid_weak` vì pH ≥ 3,5) đã sửa; HCl điện li hoàn toàn ở mọi nồng độ loãng |
| HCl 0,1 M | pH **1,00** | `acid_strong`, pH 1,00 | ĐÚNG (hồi quy) |
| NaOH 0,1 M: pOH 1 → pH 13,00 | pH **13,00** | `base_strong` | ĐÚNG (biên) |
| NaOH loãng pH 8 (qua override `phSetting = 8`, :173–176) | — | `base_strong` | ĐÚNG — lỗi cũ (gán `base_weak`) đã sửa; NaOH là bazơ mạnh dù loãng |
| Nước cất pH 7,00 | — | `neutral` | ĐÚNG (biên; ngưỡng neutral 6,8–7,2 giữ nguyên cho fallback) |
| Giấm pha loãng 0,1 M | pH **2,878** | `acid_weak`, pH 2,88 | ĐÚNG |
| Giấm chai ~0,83 M: √ (1,75e-5 × 0,83) | pH **2,419** | không dùng (ghi trong comment) | ĐÚNG — lệch 0,46 so với 2,88, gấp ~9 lần dung sai ±0,05; quyết định không dùng nồng độ chai là đúng |
| Soap pH 9,50 (preset `[H⁺]` = 3,16e-10) | pH 9,50 | `base_weak` (không đổi nhãn) | ĐÚNG |
| Limewater pH 12,00 (preset `[H⁺]` = 1,0e-12) | pH 12,00 | `base_strong` (không đổi nhãn) | ĐÚNG |
| Lemon pH 2,40 (preset `[H⁺]` = 3,98e-3) | pH 2,40 | `acid_weak` (trước V43 bị gán `acid_strong`) | ĐÚNG |
| Nước `phSetting = 2` (fallback) | — | vẫn gán `acid_strong` | ĐÚNG như giới hạn đã biết — đã ghi rõ trong bảng tổng §1 và khóa lại bằng test, không sửa im lặng |

**Kết luận §1: solver đúng/sai — ĐÚNG.** Không còn lỗi phân loại nào trong 9 loại của union. Không có mẫu nào trong union bị sót khỏi `switch` (cả 9 loại đều có nhánh: hcl; ch3cooh/vinegar/lemon; naoh/limewater; soap; water/custom/default).

### 1.3 Fallback water/custom — đã ghi rõ giới hạn chưa?

**Có.** Bảng tổng `BANG_TONG_GIA_DINH_LAB.md` §1 ghi đúng: "Nhãn fallback theo pH KHÔNG phải 'độ mạnh của chất' — vd. nước có `phSetting = 2` vẫn bị gán `acid_strong`; `custom` có `phSetting = 12` vẫn bị gán `base_strong`", kèm hướng dẫn "muốn nhãn đúng bản chất, mẫu phải có `sampleKind` cụ thể". Comment trong code ở nhánh default của `switch` (:247–250) cũng ghi cùng giới hạn. Doc V43 §2 bảng test khóa test fallback này. Đủ.

### 1.4 4 preset pH — đã gắn nhãn chưa? Limewater?

**Có, đủ cả 4.** Bảng tổng §2 có bảng riêng 4 preset với cột vị trí code và nhãn "giả định — cần xác nhận": lemon 2,40; soap 9,50; limewater 12,00; vinegar 0,1 M (pH 2,88). Đối chiếu code: lemon :202–203 `[H⁺]` = 3,98e-3 (pH 2,40 ✓); soap :205–206 `[H⁺]` = 3,16e-10 (pH 9,50 ✓); limewater :208–209 `[H⁺]` = 1,0e-12 (pH 12,00 ✓); vinegar/ch3cooh :193–199 Ka 1,75e-5, C mặc định 0,10 M ✓.

Ghi chú limewater kiểm lại: độ tan Ca(OH)₂ ~0,173 g/100 ml ở 20 °C → 1,73 g/L ÷ 74,09 g/mol ≈ 0,0234 M → [OH⁻] ≈ 0,0467 M → pH ≈ **12,67** (với 0,16 g/100 ml thì 12,64). Bảng ghi "~12,66, thấp hơn khoảng 0,4–0,7" — **đúng** (12,00 lệch 0,64–0,67 so với 12,64–12,67; khoảng 0,4–0,7 bao đúng). Xem CM-13-G-1. Không đổi số preset — đúng, vì số đúng phải chờ lab đo nước vôi pha theo SGK, không phải tính từ độ tan sách giáo khoa.

---

## 2. V43 rà lại — bảng tổng giả định lab 33 mục

Đếm lại bằng grep `^| [0-9]` trong `BANG_TONG_GIA_DINH_LAB.md`: **33 hàng, số #1–#33 liên tục, không trùng, không thiếu**. Tiêu đề file ghi "33 mục, 0 mục đã xác nhận"; §0 đính chính đếm trùng #32 đúng: bảng Phiên 05 §9 có 32 hàng (#1–#31 + #32 SWT-0001), V38 thêm #33 — tổng 33, không phải 34. **0 mục đã xác nhận là đúng**: không hàng nào ghi trạng thái đã xác nhận; §4 quy ước "chỉ đánh 'đã xác nhận' khi có biên bản đo thật" — chưa có biên bản nào.

Kiểm tra điểm các mục liên quan:

- **#33 (WF-15, nồng độ mẫu 0,1 M): đúng trạng thái.** Vị trí `ExperimentWorkflows.ts` WF-15 description/instruction (V38) có thật: description :1578 ghi "axit axetic CH₃COOH 0,1 M"; instruction :1586 ghi "pH 2,90". Mức "Trung bình" hợp lý (pH preset tính từ Ka, không phải số đo lab). Xem thêm CM-13-S-4 về 2,90 vs 2,88.
- **#32 (WF-05, công tắc K): đúng trạng thái.** V35 đã tạo `OL3D-EQP-SWT-0001` (guard b.1 tìm đúng asset này ở `ExperimentWorkflows.ts:518`); phần "còn mở" ghi đúng: kích thước/khối lượng/kiểu tác động/điện trở tiếp xúc/dòng định mức chưa có số đo thật.
- **#23 (WF-04, s = 0,50 m) và #24 (WF-05, công tắc + ampe kế rời): đúng trạng thái "Cao".** #23 còn mở đúng (đối chiếu SGK KHTN 7 Bài 9 chưa làm); #24 ghi đúng ampe/vôn kế rời đã có, công tắc đã có từ V35, còn mở số danh nghĩa (xem #32).
- **Điểm tra chéo #30 (bi SPH-0001 Ø20 mm): đúng.** `mockCatalog.ts:643` summary nay ghi "đường kính 20 mm" (đã sửa ở V34 như bảng ghi); còn mở "đo viên bi thật" là đúng vì summary sửa bằng chữ, chưa có biên bản đo.
- **Không bịa mục thứ 34:** §0 ghi rõ "không bịa thêm mục thứ 34"; §4 quy ước vòng sau thêm giả định mới thì đánh #34, #35… — đúng quy ước.

**Kết luận §2: bảng 33 mục ĐÚNG (đủ hàng, không trùng/thiếu/bịa, 0 đã xác nhận đúng).**

---

## 3. S-17 kiểm lại số học (bằng code thật)

Vị trí thật: `src/packaging/autoGrader.ts` (không phải `src/domain/` — tên file trong biên bản các phiên trước ghi vắn tắt là `autoGrader.ts`). Header comment :9–20 ghi đúng rubric đã duyệt (Vòng 24, 2026-11-27): 100 điểm/bài chia đều theo bước; mỗi lý do FAIL −5, sàn 50% mỗi bước; bước chưa thử = 0; ngộ nhận −10/loại; gợi ý −3/lần (tối đa −9); meniscus sai −5/lần (tối đa −10). Hằng số `AUTO_GRADER_RUBRIC` (:60–71): `totalPoints: 100`, `failReasonDeduction: 5`, `stepFloorFraction: 0.5` — khớp. Vòng tính điểm bước chưa thử (:175–183): `if (!row.attempted) { row.score = 0; continue; }`, ngược lại `max(floor, weight − 5 × số lý do FAIL)`. Tổng `stepsSum` (:218, đúng địa chỉ task giao): `perStep.reduce((acc, r) => acc + r.score, 0)`; tổng cuối kẹp [0, 100], làm tròn nguyên.

Tính lại cho WF-04 (3 bước — `ExperimentWorkflows.ts` WF-04 có đúng 3 step; b.1 :389–401 instruction "Bỏ qua bước này — sang bước 2", guard :397–400 fail trung thực `guard.wf04.s1a`):

- Trọng số bước w = 100/3 = **33,33**; sàn 50% = **16,67**.
- Học sinh A làm đúng hướng dẫn (bỏ qua b.1): không log nào cho b.1 → `attempted = false` → b.1 = **0 điểm, mất trọn 33,33**.
- Học sinh B bấm kiểm tra b.1 một lần, guard fail: `attempted = true`, 1 lý do FAIL → max(16,67; 33,33 − 5) = **28,33 điểm, chỉ mất 5**.
- Chênh A–B = **28,33 điểm** cho cùng một kết cục sư phạm (b.1 không làm được trong app).
- Phương án (b) một mình (bước chưa thử hưởng sàn 50%): A = 16,67, B = 28,33 → **khoảng chênh còn lại = 28,33 − 16,67 = 11,67 điểm — KHÔNG phải 16,67** như Phiên 10 §7.7 đã viết sai (đính chính Phiên 11 CM-11-N-1, Phiên 12 CM-12-N-1). **Kiểm lại lần này: 11,67 ĐÚNG.**
- Phương án (a) (bỏ qua bước không làm được / loại khỏi chấm): **bắt buộc phải chia lại trọng số 100/2 = 50 điểm/bước** — giữ 100/3 mà bỏ b.1 thì trần WF-04 chỉ còn 66,67 (`autoGrader.ts:218` cộng điểm các bước còn lại). Đây là điểm vòng C-20 phải ghi rõ trong quyết định sửa rubric, vì rubric đã duyệt ghi "chia đều theo số bước" mà không định nghĩa "số bước" khi có bước bị loại.

**Kết luận §3: S-17 số học ĐÚNG (11,67; 28,33; 0; 100/2).** Vấn đề không phải số học sai mà là quy tắc "chưa thử = 0" phạt học sinh nghe lời hướng dẫn nặng hơn học sinh thử rồi fail — bất công sư phạm trực tiếp, 28,33 điểm/bài. Quyết cuối vẫn cần **user xác nhận** trước vòng C-20 (parent nghiêng (a)+(c)); hội đồng không quyết rubric.

### CM-13-N-1 — S-17 vẫn MỞ (kế thừa CM-12-N-1 / CM-11-N-1 / CM-10-N-1) — NGHIÊM TRỌNG

- **Vị trí:** `src/packaging/autoGrader.ts:175–183` (bước chưa thử = 0), `:218` (tổng = tổng điểm các bước); `src/experiments/ExperimentWorkflows.ts:389` (hướng dẫn "Bỏ qua bước này"), `:397–400` (guard b.1 fail trung thực).
- **Hành vi hiện tại:** học sinh làm đúng hướng dẫn trong app (bỏ qua b.1 WF-04 vì máng/cổng chưa có) mất trọn 33,33 điểm; học sinh bấm thử rồi fail chỉ mất 5 điểm (còn 28,33). Chênh 28,33 điểm cho cùng kết cục.
- **Hành vi đúng:** bước không làm được vì app chưa có thiết bị (fail trung thực, đã hướng dẫn bỏ qua) không được tính 0 theo cách phạt người nghe lời; hoặc loại khỏi mẫu số và chia lại trọng số 100/2, hoặc tính như đã thử (hưởng sàn) + ghi rõ "không tính điểm" cho học sinh/giáo viên thấy.
- **Đề xuất sửa:** vòng rubric C-20, sau khi user xác nhận (a)+(c): (i) định nghĩa rõ phương án (a) là **loại b.1 khỏi mẫu số, trọng số 100/2** (không phải chỉ "cho điểm sàn"); (ii) test khóa "bỏ qua b.1 → không mất trọn 33,33" + "trần WF-04 vẫn 100 sau chia lại"; (iii) áp dụng cho mọi bước fail-trung-thực trong mọi workflow pilot tương lai; (iv) hiển thị (c) "bước này không tính điểm vì thiết bị chưa có trong app". Tài liệu giáo viên §2.3 hiện đã nói trung thực ("điểm bước 1 tính thế nào thì chờ xác nhận — giáo viên đừng hứa trước") nên chưa có ai bị hứa sai hôm nay — nhưng càng để lâu, càng nhiều bài chấm xong với điểm sai.

---

## 4. V42 (WF-05 bước 2) — kiểm tra chuyên môn

**Thiết kế vẫn không có:** find `*STEP2*` / `*V42*` / `*BACKBONE*` trong toàn bộ bản sao = 0 kết quả (xác minh lại trong phiên này). V43 không chạm `ExperimentWorkflows.ts` hay `AssemblySystem.ts` — mọi địa chỉ dưới đây còn nguyên như Phiên 12 ghi.

### CM-13-S-1 — WF-05 b.4: công thức sai chiều + guard tìm `lamp` rồi không dùng (kế thừa CM-12-S-3) — NÊN SỬA

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:569` (công thức), `:576–582` (guard b.4); đối chiếu `AssemblySystem.ts:1195–1236` (backbone).
- **Hành vi hiện tại:** công thức b.4 :569 viết `$K\ \text{dong} \implies \text{mach kin}$` ("K đóng ⟹ mạch kín"). Guard :577 tìm `lamp` (`OL3D-EQP-SOC-0001`) rồi **không dùng** — chỉ kiểm `sw` (:576, :580–582): không có công tắc → fail s4a; khóa mở → fail s4b; khóa đóng → pass s4c. **Không có bóng đèn trên bàn vẫn pass s4c.**
- **Hành vi đúng:** "K đóng" là **điều kiện cần, không đủ** của mạch kín: còn cần dây nối đủ (backbone PSU→…→PSU kín), bóng đèn có mặt và tiếp xúc tốt, nguồn bật. Chiều đúng phải viết: "K mở ⟹ mạch hở" (hoặc "mạch kín ⟹ K đóng"). Guard b.4 phải dùng `lamp` đã tìm: không có bóng → fail với reason riêng (không được pass s4c rồi để học sinh tưởng "mạch kín, bóng sáng" trong khi không có bóng để sáng).
- **Đề xuất sửa (thiết kế V42 phải trả lời trước khi giao):** (i) viết lại công thức b.4 theo chiều đúng; (ii) quyết guard b.4 kiểm bóng bằng cách nào (dùng `lamp` ở :577: thiếu bóng → fail s4d riêng, không pass); (iii) quyết quan hệ giữa `isClosed` của công tắc và `backboneClosed`/`isClosed` của `wiredCircuit` (guard b.4 hiện chỉ đọc `instanceState.isClosed` của công tắc, comment :573–575 ghi rõ không đọc `wiredCircuit.isClosed` của PSU — thiết kế phải nói rõ khi nào thì đọc cái nào, và thông báo nào cho học sinh khi từng đoạn thiếu, kể cả `missingBackboneSegment`).
- **Rủi ro sư phạm nếu làm sai:** dạy học sinh mệnh đề logic sai chiều (điều kiện cần tưởng là điều kiện đủ) + cho điểm pass khi mạch chưa đủ điều kiện sáng — đúng loại lỗi mà guard WF-05 sinh ra để ngăn.

### CM-13-S-2 — WF-05 b.2/b.3 dùng "⟹" ngược chiều sư phạm + typo b.1 (kế thừa CM-12-S-3) — NÊN SỬA

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:532` (b.2), `:552` (b.3), `:508` (b.1).
- **Hành vi hiện tại:** b.2 :532 `$R_A \approx 0\,\Omega \implies \text{Mac noi tiep}$` — "điện trở ampe kế ≈ 0 ⟹ mắc nối tiếp" là suy luận ngược: R_A nhỏ là **lý do chọn** mắc nối tiếp (để không làm lệch mạch), không phải điều suy ra cách mắc. Cùng mẫu b.3 :552 `$R_V \to \infty \implies \text{Mac song song}$`. b.1 :508 `$I_{\text{ho mach}} = 0\text{ A}$` — "ho mach" thiếu dấu (phải là "hở mạch").
- **Hành vi đúng:** viết theo chiều sư phạm đúng: "Muốn đo I mà không làm lệch mạch ⟹ chọn ampe kế R_A ≈ 0 mắc nối tiếp" (mục đích → lựa chọn), hoặc ghi tính chất "ampe kế mắc nối tiếp vì R_A ≈ 0". Sửa typo "ho mach" → "hở mạch".
- **Đề xuất sửa:** gộp vào thiết kế/vòng V42 (cùng file, cùng workflow, sửa chữ 3 dòng).

### 4.3 Ba câu backbone (thiết kế V42 phải trả lời — xác minh địa chỉ còn đúng)

Đối chiếu `src/three-runtime/AssemblySystem.ts` (V43 không chạm file này):

- (a) `socketEdges` :1195–1202 có thật (cạnh từng bóng, R > 0 mới có cạnh); `existsBackbonePath` :1203–1236 có thật; `steps` :1209–1213 chỉ gồm `rheEdge`, `resEdge`, `meterEdges` — **không có `socketEdges`** trong `steps`. Câu hỏi Phiên 11/12 còn nguyên: đưa cạnh bóng vào backbone như thế nào (bóng là tải của WF-05, không phải RHE/RES của WF-12)?
- (b) SWT có phải là cạnh trong BFS không, trạng thái đóng/mở ảnh hưởng ra sao — `existsBackbonePath` hiện không nhắc tới SWT; thiết kế phải quyết.
- (c) Cổng vào :1204 `if (!psuPos || !psuNeg || !rheEdge || !resEdge) return false;` — trả false khi thiếu RHE/RES trước cả BFS; thứ tự kiểm tra và thông báo nào cho học sinh khi từng đoạn thiếu (kể cả `missingBackboneSegment` :1240+)? Chưa trả lời.
- Cộng: comment "(V40)" ở `ExperimentWorkflows.ts:575` ("U/I để bước 2 (V40)") vẫn để V42 sửa thành "(V42)" trong cùng vòng — đúng như Phiên 12 đã phán, không sửa lẻ ở V43.

**Kết luận §4: V42 vẫn CHƯA đủ điều kiện giao.** Không có thiết kế thì không giao; fallback Phiên 12 §7.4 giữ nguyên (xem xét PHM V44 lên trước, không nới điều kiện).

---

## 5. Các phát hiện khác

### CM-13-S-3 — MỚI: nhánh lemon/soap/limewater/vinegar của solver không tới được từ UI lớp học — NÊN SỬA

- **Vị trí:** `src/domain/types.ts:405` (union TUB chỉ `'hcl' | 'water' | 'naoh' | 'ch3cooh'`); `src/three-runtime/LabViewport3D.tsx:16077` (nút ch3cooh, `samplePh: 2.9`), `:16090` (nút water, 7.0), `:16103` (nút naoh, 11.5); `src/scientific-solvers/ChemicalSolutionSolver.ts:228–244` (switch có đủ nhánh lemon/soap/limewater/vinegar).
- **Hành vi hiện tại:** học sinh trong luồng WF-15 thật chỉ chọn được 3 mẫu (CH₃COOH / nước cất / NaOH). 4 nhánh phân loại còn lại của solver (`lemon`, `soap`, `limewater`, `vinegar`) không có nút chọn nào đặt được `sampleKind` tương ứng; union TUB cũng không chứa 4 loại này (V43 cố ý không thêm `'vinegar'` vào TUB vì "không có nút giấm" — nhưng hệ quả là cả 4 loại đều ngoài tầm với của UI). Thêm nữa, đầu ra phân loại `phClassificationVi` vẫn **0 nơi hiển thị** (kế thừa CM-09-S-1 / Phiên 12 §1.1.4: `DeviceControlEngine` gọi registry solver và `App.tsx:2425` chỉ dùng `getUniversalIndicatorHex`, không dùng nhãn phân loại; `reasonVi` nhúng nhãn này cũng không hiện trong luồng WF-15).
- **Hành vi đúng:** hoặc (i) UI có đường chọn đủ mẫu mà solver phân loại (ít nhất lemon/soap/limewater nếu muốn dạy "axit yếu/bazơ yếu" bằng ví dụ đời sống), hoặc (ii) ghi rõ trong doc vòng + tài liệu giáo viên rằng các nhánh đó hiện chỉ phục vụ kiểm thử solver trực tiếp, chưa phải nội dung lớp học — và không quảng bá V43 như "học sinh nay thấy nhãn đúng" khi học sinh thực tế không thấy nhãn nào.
- **Đề xuất sửa:** không mở vòng riêng; gộp vào vòng gần nhất chạm luồng WF-15/UI ống nghiệm (hoặc vòng S-9/S-10 tài liệu giáo viên nếu chỉ ghi rõ bằng chữ): quyết mỗi loại mẫu có nút chọn hay không, đồng bộ union TUB với solver nếu có nút, và quyết nơi hiển thị `phClassificationVi` (hoặc xác nhận tiếp tục để dormant có chủ ý kèm lý do sư phạm). Lưu ý: thêm nút chọn mẫu là thay đổi UI + guard WF-15 (preset pH [2.9, 7.0, 11.5] ở guard s3 `:1659–1660`), không phải sửa chữ — cần thiết kế nhỏ trước khi làm.
- **Mức:** nên sửa, không phải nghiêm trọng — vì phân loại sai cũ cũng đang dormant (0 nơi hiển thị), nên việc nhánh mới chưa tới được UI không làm sai điểm học sinh hôm nay; nhưng nó làm V43 chưa tạo ra giá trị sư phạm thật nào trong lớp học.

### CM-13-S-4 — WF-15: pH CH₃COOH ghi 2,90 nhưng solver tính 2,88 — NÊN SỬA

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1586` (instruction "pH 2,90"), `:1641`–`:1643` (b.3 "~ 11" và công thức `pH_axit = 2,90`), `:1659` (guard preset `[2.9, 7.0, 11.5]`, dung sai `≤ 0.05`); `src/three-runtime/LabViewport3D.tsx:16077` (`samplePh: 2.9`); `src/scientific-solvers/ChemicalSolutionSolver.ts:196–199` (√ (Ka·C) → pH 2,878).
- **Hành vi hiện tại:** cùng một mẫu CH₃COOH 0,1 M được ghi 2,90 ở đề/guard/nút chọn mẫu, nhưng solver tính 2,88 (làm tròn 2 chữ số: 2,88). Lệch 0,02 — **trong dung sai guard ±0,05 nên guard vẫn pass**, không sai điểm hôm nay. Bảng tổng #33 tự ghi cả hai số trong cùng một hàng ("pH preset 2,90 … → pH ≈ 2,88") mà không giải thích.
- **Hành vi đúng:** thống nhất một số (2,88 theo tính toán từ Ka, hoặc ghi rõ "2,90 là số làm tròn 1 chữ số thập phân của 2,88") ở cả 4 nơi (description, instruction b.3, guard preset, nút chọn mẫu) + bảng tổng #33.
- **Đề xuất sửa:** gộp vào vòng chạm WF-15 tiếp theo (cùng vòng với CM-13-S-5); 1–2 dòng chữ, không đổi logic guard (dung sai ±0,05 đã bao 0,02).

### CM-13-S-5 — WF-15 b.3 "~ 11" lệch 0,5 so với preset 11,50 (kế thừa CM-12-S-5) — NÊN SỬA

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1641` ("Bazơ pH ~ 11") đối chiếu `:1586` / `:1659` (preset 11,50, dung sai ±0,05).
- **Hành vi hiện tại:** b.3 ghi "~ 11" trong khi số khớp guard là 11,50 — lệch 0,5, gấp 10 lần dung sai. Học sinh đọc "~ 11" rồi thấy máy hiện 11,50 có thể tưởng sai.
- **Hành vi đúng:** "~ 11,5" (như Phiên 10/11 đã xếp).
- **Đề xuất sửa:** gộp vào vòng chạm WF-15 tiếp theo hoặc vòng doc sau; 1 dòng chữ.

### CM-13-G-1 — Limewater: ghi chú lệch 0,4–0,7 trong bảng đã đúng — GHI CHÚ

- Tính lại: nước vôi bão hòa ~12,64–12,67 (tùy độ tan 0,16–0,173 g/100 ml); preset 12,00 lệch 0,64–0,67 — trong khoảng 0,4–0,7 bảng ghi. Không đổi số preset; chờ lab đo nước vôi pha theo SGK. Không hành động thêm.

### CM-13-G-2 — NaOH pH 8 chỉ dựng được qua override, không phải luồng lớp học — GHI CHÚ

- Nhánh naoh :185–189 kẹp `cM = max(1e-5, …)` → [H⁺] = 1e-14/cM, thấp nhất tới pH 9,0 qua `concentrationM`; test khóa số 4 dựng pH 8 qua override `phSetting = 8` (:173–176, ưu tiên trước nhánh nồng độ). Test đúng cho logic phân loại, nhưng trong luồng lớp học không bao giờ xuất hiện NaOH pH 8 (nút NaOH preset 11,5). Ghi để vòng sau khỏi hiểu nhầm test này là ca lớp học thật. Không sửa.

### CM-13-G-3 — `sampleKind` lạ rơi im lặng về fallback theo pH — GHI CHÚ

- `sampleKind` được `.toLowerCase()` ở :170 (không trim khoảng trắng) rồi vào `switch`; chuỗi lạ (vd. gõ sai, `'HCL '` có khoảng trắng) rơi về `default` → fallback theo pH, không cảnh báo. Vì `sampleKind` hiện chỉ tới từ nút chọn mẫu cố định (3 nút) và test trực tiếp, rủi ro thấp. Đề xuất (không bắt buộc): vòng nào chạm solver thì thêm `.trim()` và/hoặc ghi `warning` khi rơi về default với `sampleKind` không rỗng và không phải water/custom. Không mở vòng riêng.

### CM-13-G-4 — Xà phòng → `base_weak`: đúng ở mức phổ thông, nhưng `reasonVi` không giải thích — GHI CHÚ

- Xà phòng không phải bazơ theo nghĩa chất tan là bazơ; dung dịch xà phòng có tính bazơ yếu do muối của axit yếu + bazơ mạnh bị thủy phân. Nhãn `base_weak` là đúng ở mức SGK KHTN 8 (phân loại theo pH/môi trường), nhưng `reasonVi` (:299) chỉ in nhãn + màu quỳ, không nói cơ chế. Nếu sau này nhãn hiển thị cho học sinh (xem CM-13-S-3), câu giải thích phải thêm "do thủy phân" để khỏi dạy học sinh rằng "xà phòng là một bazơ". Hiện dormant nên chỉ ghi chú.

### CM-13-G-5 — Chanh (axit citric đa nấc) → `acid_weak`: đúng, preset bỏ qua nồng độ — GHI CHÚ

- Axit citric là axit yếu đa nấc (Ka1 ≈ 7,4×10⁻⁴) nên `acid_weak` đúng bản chất. Preset pH cố định 2,40 ([H⁺] = 3,98e-3) không phụ thuộc nồng độ — đã gắn nhãn "giả định — cần xác nhận" trong bảng §2, đủ. Không sửa.

### CM-13-G-6 — Công thức xấp xỉ √(Ka·C) cho CH₃COOH/giấm: đủ chính xác — GHI CHÚ

- Xấp xỉ bỏ qua tự điện li của nước và hệ số hoạt độ: ở C = 0,1 M, [H⁺] ≈ 1,32×10⁻³ M ≫ 10⁻⁷ nên sai số < 0,01 pH; ở C = 1 M cũng tương tự. Không cần công thức đầy đủ. Ghi để vòng sau khỏi "cải tiến" công thức đã đúng.

### CM-13-G-7 — Catalog map 6 hàng lỗi thời vẫn để vòng doc đầy đủ (kế thừa CM-12-S-4) — GHI CHÚ

- 6 hàng (`:162/:163/:174/:175/:176/:177` trong file catalog map) vẫn mâu thuẫn guard thật (đã đối chiếu đủ ở Phiên 12). Không sửa lẻ trong phiên này; để vòng doc đầy đủ theo quyết định Phiên 10/12. Không coi là đã đóng.

### CM-13-G-8 — Doc V43 §8 giữ ảnh chụp "solver :220–235" trong doc V41: đúng quy tắc — GHI CHÚ

- Doc V41 §7:146 + §8:160 còn viết "solver :220–235" (khai báo :217) — nay khối là :223–259, khai báo :220. Đây là ảnh chụp kiểm chứng lúc V41 (đúng lúc viết), giữ nguyên theo cùng quy tắc với doc V37 :180 — doc V43 §8 đã phán đúng (1 nguyên nhân gốc, dưới ngưỡng trigger (b) ≥ 2, trigger KHÔNG kích hoạt). Không hành động.

---

## 6. Các mục sư phạm đang chờ — rủi ro nếu làm sai thứ tự

Xếp theo **rủi ro sư phạm** (mức độ làm sai điểm / dạy sai khái niệm cho học sinh), không phải theo thứ tự backlog hiện tại:

1. **Rubric C-20 (gắn S-17) — rủi ro lớn nhất.** Chấm sai điểm thật của học sinh (28,33 điểm/bài), phạt người làm đúng hướng dẫn. Mọi vòng chấm điểm khác đều vô nghĩa nếu rubric còn bất công này. Nhưng **bị chặn bởi quyết của user** (xác nhận (a)+(c) + định nghĩa rõ (a) = loại khỏi mẫu số, chia lại 100/2). Không được tự quyết thay user.
2. **V42 / WF-05 bước 2 — rủi ro lớn thứ hai.** Dạy sai logic mệnh đề (điều kiện cần tưởng đủ) + cho pass khi mạch chưa đủ điều kiện sáng (không bóng vẫn pass b.4). Bị chặn bởi **thiết kế** (3 câu backbone + công thức + kiểm bóng). Làm V42 khi chưa có thiết kế = lặp lại lỗi V41 từng suýt mắc (giao khi chưa đủ điều kiện).
3. **WF-11 (3 vòng) — rủi ro trung bình-cao.** Hai bộ giả định cho cùng hiện tượng "đun nước" chưa thống nhất (bảng #29: mô hình ETF đốt điện 12 V/R = 2 Ω ~72 W, 150 g nước, hiệu suất 0,88; bảng #11/#12: đèn cồn ~350 W danh nghĩa vs ~1,395 W hiệu dụng trong sim, đun 100 ml). Học sinh có thể nhận hai tốc độ đun mâu thuẫn nhau từ hai nơi trong cùng app. Vòng WF-11 phải thống nhất trước khi dạy, không chỉ sửa số lẻ.
4. **WF-01 b.1 — rủi ro trung bình.** Cùng họ với S-17 (bước fail-trung-thực / chưa làm được): cách tính điểm và hướng dẫn "bỏ qua" phải nhất quán với quyết rubric C-20, nên làm **sau** C-20 (hoặc cùng vòng nếu user đã quyết), không làm trước rồi sửa lại.
5. **S-9/S-10 (tài liệu giáo viên) — rủi ro trung bình, nhưng là "chữ" không phải "điểm".** Thiếu: 5 nhóm UD-10-S-1 + vị trí/cách dùng công tắc (UD-12-S-3) + bước theo trình duyệt (UD-12-S-2) + checkbox N-2 là tự khai không phải bằng chứng xác minh (UD-12-S-6) + 1–2 dòng §2.2 về A3/chặn xoay im lặng (CM-12-S-2/UD-12-S-1). Giáo viên dạy sai quy trình hoặc hứa sai về điểm/camera nếu tài liệu thiếu — nhưng không làm sai điểm tự động. Làm sau C-20/V42 để tài liệu ghi đúng quyết cuối, tránh viết rồi sửa lại.
6. **N-5b (châm đèn bằng tay) — rủi ro trung bình, cần thiết kế.** Liên quan an toàn (lửa) + thao tác tay; làm khi chưa có thiết kế sẽ lặp bài học V42. Đứng sau S-9/S-10 vì cần tài liệu giáo viên nói rõ quy trình an toàn trước.
7. **Cử chỉ kệ #19 (gồm UD-N-6 toast) — rủi ro thấp-trung bình.** Chủ yếu là phản hồi thao tác (toast/hint), không chấm điểm; làm sau N-5b vì cùng họ thao tác tay trên kệ.
8. **Mô hình nhiệt #20 — rủi ro thấp nhất trong danh sách (về sư phạm trực tiếp).** Là mô hình nền (ETF, bảng #29); sai số của nó hiện chưa đi vào điểm guard WF-11 (guard đọc vòng App). Nhưng nếu WF-11 làm trước mà không thống nhất với #20 thì #20 thành nợ khó đòi — nên **quyết hướng thống nhất ở vòng WF-11**, rồi mới làm #20 theo hướng đó.

**Thứ tự đề xuất (góc chuyên môn):** C-20 (sau quyết user) → V42 (sau thiết kế) → WF-11 (kèm quyết thống nhất mô hình nhiệt) → WF-01 b.1 → S-9/S-10 → N-5b (sau thiết kế) → cử chỉ kệ #19 → mô hình nhiệt #20. Thứ tự này khác backlog hiện tại ở chỗ **đưa C-20 lên trước V42** về mặt rủi ro sư phạm — nhưng C-20 bị chặn bởi user, V42 bị chặn bởi thiết kế; vòng nào hết chặn trước thì làm trước, không chờ vòng kia. Ghi rõ để Điều hành cân nhắc, không phải quyết định thay Điều hành.

---

## 7. Bất đồng

- **Không có bất đồng mới trong phiên này** (chỉ có 1 báo cáo chuyên môn; bất đồng với các vai khác do Điều hành tổng hợp).
- **Bất đồng kế thừa còn mở:** (i) S-17: parent nghiêng (a)+(c), quyết cuối cần user — chuyên môn lưu ý thêm: phương án (a) có **hai biến thể** (loại khỏi mẫu số, chia lại 100/2 — đề xuất ở đây; hoặc tính bước chưa thử như đã thử rồi cộng (c)) và user cần xác nhận đúng biến thể, vì hai biến thể cho số khác nhau (WF-04: loại khỏi mẫu số → các bước còn lại 50 điểm/bước; tính như đã thử → b.1 = 16,67 sàn); (ii) thứ tự C-20 vs V42 (xem §6 — chuyên môn xếp C-20 rủi ro cao hơn, nhưng cả hai đều đang bị chặn bởi điều kiện ngoài hội đồng); (iii) CM-12-S-4 (catalog map) vẫn để vòng doc đầy đủ, chưa đóng.
- **Điểm chuyên môn đồng thuận với Phiên 12:** giữ nhãn V43 triển khai trước V42 (không đánh lại số); `'vinegar'` = giấm pha loãng 0,1 M; D-46 đã thêm đúng; bảng 33 mục (không phải 34) — cả ba đều xác minh đúng bằng code/doc thật trong phiên này.
