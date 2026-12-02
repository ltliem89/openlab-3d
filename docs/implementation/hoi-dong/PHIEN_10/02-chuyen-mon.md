# BÁO CÁO ĐÁNH GIÁ CHUYÊN MÔN — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 10

**Ngày đánh giá:** 2026-11-28 (sau Vòng 39)
**Người lập:** AI Chuyên môn (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.2)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc đánh giá + phương pháp

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–39 + Iron Man GĐ1–GĐ5, local only, chưa đẩy GitHub.
- Vòng 39 (dọn chữ WF-04 + tài liệu giáo viên) **ĐÃ XONG**, parent kiểm chứng: script V39 62 PASSED/0 FAILED, tsc 0, build 0, chunk chính 1.001.898 B, battery 75/75 script exit 0, 0 FAIL, i18n 260/0/1.
- **Phương pháp:** đọc trực tiếp code + doc thật tại bản sao chạy thử, không làm việc từ bản tóm tắt của ai khác. Đã đọc toàn văn: điều lệ §1.2, biên bản Phiên 09 `05-dieu-hanh-quyet-dinh.md` (§1.3, §2 #8 mới + #15, §3 V39), báo cáo Chuyên môn Phiên 09, doc V39 `INTL_VONG39_WF04_CHU.md`, tài liệu giáo viên `HUONG_DAN_GIAO_VIEN_TAY.md`, ma trận `MA_TRAN_WF_TAY.md` (kể cả §4 bảng chủ "chưa đo"). Mọi số vật lý/hóa học dưới đây đều tính lại tay (bằng `python3`, xem số liệu ở từng mục); mọi số liệu không tính được đều ghi rõ "giả định — cần xác nhận". Không sửa code/doc/script; không git/push/merge; không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
- **Kết luận chung:** V39 dọn đúng và đủ phạm vi đã chốt — luồng chữ WF-04 nay trung thực, không còn cụm nào dạy sai vật lý trong instruction/hint/reason/mirror. Không phát hiện nghiêm trọng **mới**. S-17 vẫn MỞ (kế thừa, mức nghiêm trọng tiềm ẩn) với thêm 1 chi tiết nghịch lý mới (xem CM-10-N-1). Vòng solver V42 và V41 vẫn chưa đủ điều kiện chi tiết như Phiên 09 đã nêu — phiên này bổ sung 3 lỗ hổng trong đặc tả V42 và 1 chi tiết mới về backbone cho thiết kế V41. Tài liệu giáo viên dùng được làm **bản nháp chuẩn bị tiết**, với 2 lỗi nhỏ (tiêu đề lỗi thời, 1 câu chưa chính xác) cần sửa ở vòng doc gần nhất.

**Bảng tổng hợp phát hiện Phiên 10 (Chuyên môn): 1 nghiêm trọng (kế thừa S-17) / 5 nên sửa / 12 ghi chú.**

| Mức | Mã | Tóm tắt |
|---|---|---|
| Nghiêm trọng | CM-10-N-1 | S-17 vẫn MỞ (kế thừa, xác nhận lại + chi tiết nghịch lý mới: bỏ qua theo hướng dẫn = 0, thử rồi fail = 28,33) |
| Nên sửa | CM-10-S-1 | Solver vẫn phân loại sai (kế thừa CM-09-S-1, tính lại tay đủ 3 chiều) + 3 lỗ hổng trong đặc tả V42 |
| Nên sửa | CM-10-S-2 | WF-15 b.3 "~ 11" vẫn lệch 0,5 so với preset 11,50 (kế thừa CM-09-S-3) |
| Nên sửa | CM-10-S-3 | V41 vẫn chưa có file thiết kế (kế thừa CM-09-S-4) + chi tiết mới: bóng SOC không nằm trong backbone, comment "(V40)" lỗi thời |
| Nên sửa | CM-10-S-4 | Tài liệu giáo viên: tiêu đề "Vòng cập nhật: V37" lỗi thời sau V39 (mới) |
| Nên sửa | CM-10-S-5 | `WORKFLOW_CATALOG_MAP.md` vẫn ghi 5 bước không bao giờ pass (WF-04 b.1–b.3, WF-05 b.2–b.3) — lỗi thời từ V34/V35 (mới) |
| Ghi chú | CM-10-G-1…G-12 | Xem §4 |

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)"** — S-17 vẫn mở; V40/V41/V42 và các mục backlog sau vẫn còn.

---

## 1. NGHIÊM TRỌNG

### CM-10-N-1 — S-17 vẫn MỞ: bước chưa thử = 0 điểm bất chấp sàn 50%; trường `passed` ghi mà không dùng trong tính điểm; học sinh làm theo hướng dẫn bị phạt nặng hơn học sinh thử rồi fail (kế thừa Phiên 07/08/09, xác nhận lại + chi tiết mới)

- **Vị trí:** `src/packaging/autoGrader.ts:175–177` (bước chưa thử → 0 điểm), sàn 50% ở `:179–185`; trường `passed` ở `:69` (khai báo), `:137` (khởi tạo `false`), `:157` (gán `true` khi PASS); header comment ghi rõ quy tắc ở `:17–20`; rubric đã duyệt `AUTO_GRADER_RUBRIC.status: 'approved'`, `:52–62`.
- **Bằng chứng code thật (đọc lại trong phiên này, không sao chép số từ biên bản cũ):**
  ```ts
  // :175–177
  if (!row.attempted) {
    row.score = 0;
    continue;
  }
  // :179–185 — sàn chỉ áp khi đã thử:
  const floor = AUTO_GRADER_RUBRIC.stepFloorFraction * row.weight;
  row.score = Math.max(floor, row.weight - AUTO_GRADER_RUBRIC.failReasonDeduction * row.failReasons.length);
  ```
  Grep `passed` trong toàn file chỉ trúng đúng 3 dòng `:69/:137/:157` — không có dòng nào đọc `row.passed` để tính điểm. Cơ chế và số học y như Phiên 07/09, không đổi sau V39 (V39 không chạm file này).
- **Chi tiết nghịch lý MỚI của phiên này (chưa có trong Phiên 09):** với WF-04 (3 bước, trọng số 33,33/bước), hai học sinh làm đúng hai cách khác nhau bị chấm khác nhau tới 28,33 điểm:
  - Học sinh A làm **đúng theo hướng dẫn trong app** ("Bỏ qua bước này — sang bước 2", `ExperimentWorkflows.ts:389`) và theo tài liệu giáo viên §2.3: không bao giờ kích hoạt guard b.1 → không có log PASS/FAIL nào cho b.1 → `attempted = false` → b.1 = **0 điểm, mất trọn 33,33**.
  - Học sinh B tò mò bấm kiểm tra b.1 một lần: guard fail trung thực (`guard.wf04.s1a`) → 1 log FAIL → `attempted = true`, 1 lý do FAIL → max(16,67; 33,33 − 5) = **28,33 điểm, chỉ mất 5**.
  - Tức là làm theo hướng dẫn bị phạt nặng hơn thử một bước không thể làm được, chênh **28,33 điểm** cho cùng một kết cục sư phạm (b.1 không làm được). Đây không phải lỗi số học lẻ mà là hệ quả trực tiếp của việc `attempted` được định nghĩa bằng "có log" thay vì "đã cố gắng": bước không-bao-giờ-pass được vừa không thể "thử thành công", vừa bị phạt tối đa khi học sinh nghe lời hướng dẫn bỏ qua nó.
- **Kiểm lại trong phiên này — phạm vi ảnh hưởng thật (rà lại các workflow pilot):** pilot hiện tại vẫn đúng 3 workflow (`src/components/panels/guidePilotConfig.ts:24–33` — WF-08, WF-01, WF-12, không đổi sau V39). Đã đọc lại toàn bộ guard của cả 3 pilot:
  - WF-01 b.1–b.4 (`ExperimentWorkflows.ts:133–216`): mọi bước đều pass được bằng thao tác (b.1 thậm chí quá dễ pass — xem CM-10-G-7). Không có bước không-bao-giờ-pass.
  - WF-08 b.1–b.3 (`:785–868`): b.1 presence LEV-0001; b.2 chỉ cần đòn ở trạng thái không tải, θ ≤ 1°; b.3 cân bằng mô-men bất kỳ cặp nào (dung sai 5%). Mọi bước đều pass được.
  - WF-12 b.1–b.3 (`:1211–1337`): b.1 backbone kín + ampe kế nối tiếp + PSU bật; b.2 vôn kế song song qua RES + số đọc khớp ±0,1 V; b.3 đã vặn biến trở + I đo khớp I tính trong 5%. Mọi bước đều pass được bằng thao tác nối dây/bật nguồn thật.
  - **Kết luận: WF-04 b.1 (`WF04-STEP-01`, guard `:394–399`, comment "không bao giờ pass trong app hiện tại") vẫn là bước duy nhất trong toàn bộ 15 workflow không bao giờ pass được bằng bất kỳ thao tác nào (chuột hay tay).** WF-04 không phải pilot nên lỗi **vẫn đang ngủ** — nhưng cơ chế mất 1/3 điểm đã nằm sẵn trong code và kích hoạt ngay ngày WF-04 vào pilot.
- **Ràng buộc cho vòng rubric C-20 (giữ nguyên + tinh chỉnh theo chi tiết mới):** vòng C-20 phải kèm **quyết định sửa đổi rubric đã duyệt** (1 trong 3 phương án Phiên 07 — (a) loại bước không bao giờ pass được khỏi mẫu số, (b) tính như đã thử với sàn 50%, (c) đánh dấu "không tính điểm" hiển thị rõ) — parent nghiêng phương án (a)+(c) kết hợp, **quyết cuối cần user xác nhận** trước vòng C-20, vì rubric đã được user duyệt ở Vòng 24 và quy tắc "bước chưa làm = 0 điểm" nằm trong header comment chính file (`:17–20`). Chi tiết nghịch lý mới làm rõ thêm: **chỉ phương án (a) mới xóa hẳn hình phạt oan cho học sinh nghe lời hướng dẫn** (b.1 ra khỏi mẫu số thì A và B bằng điểm nhau); phương án (b) một mình vẫn để lại chênh lệch (bỏ qua → 16,67; thử rồi fail → 28,33); phương án (c) một mình chỉ là hiển thị, không sửa số học. Vòng C-20 phải có thêm (i) test khóa trường hợp "bỏ qua b.1 → không mất trọn 33,33" (và tốt nhất là khóa luôn trường hợp "bỏ qua = thử rồi fail" nếu chọn (a)), (ii) áp dụng cho mọi bước fail-trung-thực trong mọi workflow pilot tương lai (CM-07-S-4 — lỗ hổng chung, không riêng WF-04 b.1). Tài liệu giáo viên §2.3 đã trình bày trung thực điểm này ("điểm bước 1 tính thế nào thì chờ xác nhận — giáo viên đừng hứa trước"), nên không có giáo viên/học sinh nào đang bị hứa sai hôm nay.

---

## 2. NÊN SỬA

### CM-10-S-1 — Solver vẫn phân loại CH₃COOH 0,1 M là `acid_strong` (kế thừa CM-09-S-1, xác nhận lại bằng tính tay đủ 3 chiều) + 3 lỗ hổng trong đặc tả vòng solver V42 (mới)

- **Vị trí:** `src/scientific-solvers/ChemicalSolutionSolver.ts:217–235` (logic phân loại), `:275` (chuỗi `reasonVi` mang nhãn sai), kiểu trường `:41`; nhánh tính pH `ch3cooh` `:192–196`; kẹp nồng độ `:180/:185/:194`.
- **Hành vi hiện tại (đọc code thật, không đổi sau V39):** phân loại chỉ nhìn giá trị pH đã tính, hoàn toàn bỏ qua `sampleKind` và Ka — y như Phiên 09 mô tả. Tính lại tay trong phiên này (nguồn: chính solver + hằng số chuẩn Ka CH₃COOH = 1,75×10⁻⁵, pKa = 4,76):
  - CH₃COOH 0,1 M: [H⁺] = √(Ka·C) = √(1,75×10⁻⁶) ≈ 1,323×10⁻³ M → **pH ≈ 2,88** (giải đúng phương trình bậc hai x²/(C−x) = Ka → pH ≈ 2,881; sai số xấp xỉ 0,003 — không đáng kể). Solver gán `acid_strong` chỉ vì 2,88 < 3,5. **Sai:** CH₃COOH là axit yếu ở mọi nồng độ (SGK KHTN 8).
  - CH₃COOH 1 M: [H⁺] = √(1,75×10⁻⁵) ≈ 4,183×10⁻³ M → **pH ≈ 2,38** — vẫn axit yếu ở mọi pH.
  - HCl 10⁻⁴ M: phân li hoàn toàn → **pH = 4,00** → solver gán `acid_weak`. **Sai:** HCl luôn là axit mạnh.
  - NaOH loãng pH 8: [OH⁻] = 10⁻⁶ M → solver gán `base_weak`. **Sai:** NaOH luôn là bazơ mạnh.
  - Đối chứng hồi quy: HCl 0,1 M → pH = 1,00 → `acid_strong` (đúng do trùng ngưỡng); NaOH 0,1 M → pH = 13,00 (xem CM-10-G-8).
  - Chuỗi `reasonVi` `:275` vẫn ghi: `Mẫu dung dịch: CH3COOH -> pH = 2.88 (acid_strong), giấy quỳ chuyển màu Đỏ.` — số pH đúng, nhãn sai, màu quỳ đúng (quỳ tím đỏ trong axit — xem dưới).
- **Ảnh hưởng thật hôm nay — kiểm lại đường đi tới UI:** `phClassificationVi` vẫn có **0 nơi đọc** ngoài file solver (grep toàn `src/`; mọi `reasonVi` khác đều là của guard/`DeviceControlEngine`, không phải của solver). Guard WF-15 b.1/b.3 chỉ kiểm số pH, không đọc phân loại. **Lỗi vẫn đang ngủ, mức nên sửa, không leo nghiêm trọng** — nhưng là "mìn" cho mọi mặt hiển thị tương lai (inspector, nhật ký, module PHM).
- **Chuỗi `reasonVi` giữ từ "giấy quỳ" — xác nhận lại khái niệm (đồng ý với quyết định Phiên 09):** "giấy quỳ chuyển màu Đỏ/Xanh" nói về **giấy quỳ tím như một khái niệm** (đỏ trong axit, xanh trong bazơ) — đúng. Khác asset LIT-0001 là **giấy chỉ thị pH vạn năng** (cho dải màu, dùng để đọc pH số trong WF-15). Không đổi từ "giấy quỳ" trong chuỗi solver thành tên asset. Lưu ý thêm: màu `litmusPaperColorVi` (đỏ khi pH < 6,8; tím khi 6,8–7,2; xanh khi > 7,2) đúng với quỳ tím. Một chi tiết phạm vi: `reasonVi` về pH chỉ được dựng trong nhánh `soluteAddedG == 0` (`:274–275`); khi có chất tan thì `reasonVi` nói về hòa tan — tức nhãn sai chỉ lộ ra ở nhánh không-chất-tan, V42 sửa cả hai nhánh cho nhất quán thì càng tốt.
- **Kiểm phạm vi đề xuất V42 (Phiên 09 §2 #8 mới) — về cơ bản ĐÚNG hóa học, nhưng có 3 lỗ hổng cần vá trước khi giao vòng:**
  - **(a) Nhánh `vinegar` không có trong bất kỳ union `sampleKind` nào.** Đề xuất ghi "`ch3cooh`/`vinegar`/`lemon` → `acid_weak`", nhưng `sampleKind` trong `src/domain/types.ts:405` chỉ có `'hcl' | 'water' | 'naoh' | 'ch3cooh'` (loại mẫu của ống TUB-0001), và union của chính solver (`:41`) chỉ có `'water' | 'hcl' | 'naoh' | 'ch3cooh' | 'lemon' | 'soap' | 'limewater' | 'custom'` — **không nơi nào khai `'vinegar'`**, dù switch tính pH (`:191`) có `case 'vinegar'`. Grep toàn `src/`: `'vinegar'` chỉ xuất hiện đúng 1 lần, tại chính switch đó — không mặt UI nào đặt `sampleKind = 'vinegar'`. V42 phải quyết: hoặc thêm `'vinegar'` vào union (và ghi rõ nó tới từ đâu), hoặc bỏ nhánh `vinegar` khỏi đặc tả. Về hóa học, giấm là axit yếu (axit axetic) nên gán `acid_weak` là đúng — chỉ là nhánh này hôm nay không tới được từ UI.
  - **(b) Test khóa "NaOH loãng pH 8 → `base_strong`" chưa nói cách dựng pH 8.** Muốn pH 8 thì [OH⁻] = 10⁻⁶ M, tức `concentrationM = 1e-6` — nhưng nhánh `naoh` (`:185`) kẹp `cM = Math.max(1e-5, ...)` nên đường `concentrationM` chỉ xuống tới **pH 9,0** (tính lại: [H⁺] = 10⁻¹⁴/10⁻⁵ = 10⁻⁹ → pH 9,00). Test này chỉ dựng được qua `phSetting = 8` hoặc `hydrogenIonM = 1e-8` (hai đường override ở `:176–179`), không qua `concentrationM`. Đặc tả V42 phải ghi rõ đường dựng cho từng test, nếu không người viết test sẽ viết `concentrationM: 1e-6` rồi tưởng solver sai khi ra pH 9. (Đối chứng: test HCl 10⁻⁴ M thì dựng được qua `concentrationM` vì 10⁻⁴ > kẹp tối thiểu 10⁻⁵.)
  - **(c) 5 test khóa là đủ cho 2 chiều lỗi, nhưng thiếu 2 test biên:** đề xuất hiện có bao đủ chiều axit (CH₃COOH 0,1 M + 1 M → yếu; HCl 10⁻⁴ M → mạnh) và 1 chiều bazơ (NaOH pH 8 → mạnh) + hồi quy HCl 0,1 M. Nên thêm: **NaOH 0,1 M → `base_strong`, pH 13,00** (hồi quy phía bazơ, đối xứng với HCl 0,1 M — hôm nay đúng do trùng ngưỡng pH > 11, sau sửa phải vẫn đúng do bản chất) và **nước cất pH 7,00 → `neutral`** (khóa nhánh fallback `water`/`custom` theo pH). Đồng thời ghi rõ vào mục doc V42: nhánh fallback `water`/`custom` theo pH **vẫn giữ nguyên lỗi khái niệm cũ** (vd. nước có `phSetting = 2` sẽ bị gán `acid_strong`) — chấp nhận được chỉ vì `custom` không có bản chất chất để tra, và phải ghi rõ giới hạn đó trong doc thay vì trình bày nhãn fallback như "độ mạnh của chất".
- **Đề xuất:** giữ vòng solver riêng V42 sau V41 như Phiên 09 đã quyết (không chen trước V39/V40/V41 — lỗi đang ngủ). Phạm vi V42 = sửa switch `:217–235` theo `sampleKind` như đề xuất (đã đúng hóa học) + vá 3 lỗ hổng (a)(b)(c) trên + chuyển tripwire "giấy quỳ" trong script V38 §2 thành assert phủ định (KT-09-G-3 lưu ý 2) + lập bảng tổng giả định lab 34 mục (xem CM-10-G-5). Không đổi công thức tính pH (đã đúng) và không đổi guard WF-15.

### CM-10-S-2 — WF-15 b.3: "Bazơ pH ~ 11" lệch 0,5 so với preset 11,50 (kế thừa CM-09-S-3, chưa sửa)

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1641` (instructionVi b.3): `'Đối chiếu màu sắc của giấy pH với dải màu chuẩn: Đỏ cam (Axit pH 2,90), Xanh thẫm (Bazơ pH ~ 11), Vàng lục (Nước cất pH = 7).'` — không đổi sau V39 (V39 cố tình không chạm WF-15, đúng phạm vi).
- **Hành vi hiện tại:** cùng một dòng viết pH axit chính xác tới 2 chữ số (2,90) nhưng pH bazơ chỉ "~ 11", trong khi preset/guard/công thức đều là **11,50** (`:1643` công thức `pH_bazo = 11.5`, `:1658` preset `11.5`, dung sai ±0,05). Lệch 0,5 = **gấp 10 lần dung sai guard**; ngay trong cùng bước b.1 (`:1586`) đã viết chính xác "Kiềm NaOH (pH 11,50)". Dấu "~" làm câu này không dạy sai hẳn (11,50 ≈ 11 ở mức 1 chữ số) nên không gấp.
- **Đề xuất:** sửa "~ 11" → "~ 11,5" (1 dòng, không mở vòng riêng — gộp vào vòng nào chạm WF-15 tiếp theo, hoặc vòng doc sau; giữ phán xử Phiên 09).

### CM-10-S-3 — V41 (WF-05 bước 2) vẫn CHƯA đủ điều kiện giao vòng: không có file thiết kế (kế thừa CM-09-S-4) + 2 chi tiết mới

- **Vị trí:** backlog #8 (Phiên 09 §2); `docs/implementation/`; `ExperimentWorkflows.ts:569`, `:572–583`; `AssemblySystem.ts:1107–1108`, `:1177–1237`.
- **Kiểm trong phiên này:** tìm file thiết kế vòng WF-05 bước 2 trong `docs/implementation/` — **vẫn không có** (chỉ có `INTL_VONG35_WF05_STEP1.md` cho bước 1 và các biên bản hội đồng nhắc tới V41). Điều kiện tiên quyết Phiên 08 §1.3.7 ("phải có bản thiết kế trước khi giao vòng") **chưa thỏa**. Giữ phán xử Phiên 09 §2 #8: nếu tới lượt mà chưa có thiết kế thì không giao V41 bằng "viết lại guard" suông.
- **Hai điểm để lại còn nguyên như Phiên 09 mô tả (đọc lại code thật):** (1) công thức b.4 `:569` vẫn `'$K\\ \\text{dong} \\implies \\text{mach kin}$'` — "K đóng ⟹ mạch kín" là khẳng định sai (K đóng là điều kiện cần, không đủ: thiếu bóng/dây/hở mạch thì K đóng cũng không kín); (2) guard b.4 vẫn tìm `lamp` ở `:577` rồi không dùng, `return { isPassed: true, … }` ở `:582` chỉ cần khóa K đóng — mạch không có bóng vẫn pass (CM-07-S-2 còn nguyên). Backbone solver vẫn hardcode "PSU+→RHE→RES→PSU−" (`AssemblySystem.ts:1107–1108`, "Đường đi bắt buộc qua CẢ RHE lẫn RES"); `isCircuitClosed = backboneClosed && psuOn && !isShortCircuit` (`:1384`) nên với mạch WF-05 (không có RHE/RES) backbone không bao giờ kín.
- **Chi tiết MỚI (1) — bóng đèn SOC không nằm trong đồ thị backbone dù cạnh đã được dựng:** `AssemblySystem.ts:1196–1204` đã dựng `socketEdges` (cạnh từng bóng, R > 0 mới có cạnh) và comment ghi "Dùng chung cho phân tích nút (§3), bridge test (§4) và tính nhánh bóng" — nhưng hàm `existsBackbonePath` (`:1207–1236`) chỉ đưa vào `steps` 3 loại cạnh: RHE, RES và đồng hồ nối tiếp; **không có `socketEdges`**. Hệ quả: mạch WF-05 đúng kiểu PSU→SWT→SOC→PSU sẽ fail backbone tới **hai lần** (không có RHE/RES, và SOC không phải cạnh traversable) — chưa kể SWT cũng không phải cạnh trong đồ thị (trạng thái đóng/mở của khóa chỉ được guard b.4 đọc riêng qua `sw.instanceState.isClosed`). Thiết kế V41 phải quyết cả 3 điểm: tổng quát hóa backbone (SOC thành cạnh có R? SWT thành cạnh có điều kiện đóng?) hoặc định nghĩa kiểm mạch kín riêng cho WF-05 (đồ thị dây thực tế qua SWT/AMP/SOC) — và viết lại công thức b.4 `:569` trong cùng vòng.
- **Chi tiết MỚI (2) — comment trong guard b.4 trỏ nhầm số vòng:** comment `:574–576` viết "U/I để bước 2 (V40)" — nhưng sau khi chèn V39 dọn, **V40 nay là N-2**, còn WF-05 bước 2 là **V41**. Đây là drift đánh số do chính quyết định chèn vòng gây ra (cùng mẫu với "(N-2, V39)" mà V39 đã sửa ở tài liệu giáo viên). Sửa 1 từ "(V40)" → "(V41)" khi V41 có thiết kế / trong vòng V41; không sửa lẻ lúc này.
- **Đề xuất:** giữ điều kiện tiên quyết — không giao V41 khi chưa có thiết kế; thiết kế phải trả lời: hướng tổng quát hóa solver hay kiểm riêng cho WF-05, SOC/SWT vào đồ thị ra sao, công thức b.4 viết lại thế nào, và guard b.4 kiểm bóng bằng cách nào (dùng `lamp` đã tìm ở `:577` hay kiểm qua solver).

### CM-10-S-4 — Tài liệu giáo viên: tiêu đề "Vòng cập nhật: V37" lỗi thời sau V39 (mới)

- **Vị trí:** `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md:3`: `**Ngày:** 2026-11-27 · **Vòng cập nhật:** V37 (vòng doc, quyết định Hội đồng Phiên 07 §3 mục 17) · ...`
- **Hành vi hiện tại:** V39 đã sửa file này ở 4 chỗ (§1 phút 0–0:30; §2.3 thêm câu cảnh báo Δt; §2.4 viết lại; §3 gồm "(N-2, V40)" + câu nút kiềm) nhưng tiêu đề vẫn ghi "Vòng cập nhật: V37". Ngày 2026-11-27 thì vẫn đúng (V39 cũng ngày 27/11) nên chỉ số vòng là sai, không phải ngày sai.
- **Hành vi đúng:** tiêu đề phải ghi "Vòng cập nhật: V39" (kèm quyết định Phiên 09 §3) để giáo viên và phiên sau biết bản này đã gồm các sửa V39. Đây là lỗi doc nhỏ nhưng đúng loại drift mà hội đồng đã nhiều lần phải đính chính (số vòng, số i18n 256/260).
- **Đề xuất:** sửa 1 dòng ở vòng doc gần nhất (không mở vòng riêng; không sửa nội dung khác của file trong cùng lần này).

### CM-10-S-5 — `WORKFLOW_CATALOG_MAP.md` vẫn ghi 5 bước không bao giờ pass (WF-04 b.1–b.3, WF-05 b.2–b.3) — lỗi thời từ V34/V35 (mới)

- **Vị trí:** `docs/implementation/WORKFLOW_CATALOG_MAP.md` §2 (dòng tổng kết): "Bước **không bao giờ pass được** với catalog hiện tại | **5** bước: WF-04 bước 1–3, WF-05 bước 2–3".
- **Hành vi hiện tại:** bảng này lập ngày 2026-11-25, theo repo v2.4.0 commit `d64c8f1` (ghi rõ ở header) — lúc đó kết luận 5 bước là đúng (guard WF-04 b.2/b.3 cũ tìm asset `'TMR'/'TIM'` không tồn tại; WF-05 b.2/b.3 cũ chưa có asset công tắc/đồng hồ). Sau V34/V35, chỉ còn **1** bước không bao giờ pass được:
  - WF-04 b.2: guard tìm STW-0001 (`ExperimentWorkflows.ts:445–453`) — pass được khi đặt đồng hồ lên bàn.
  - WF-04 b.3: guard cần bóng SPH-0001 + `recordedTimeS` (`:457–468`) — pass được khi bấm giờ thật.
  - WF-05 b.2: guard chỉ cần AMP-0001 + SOC-0001 trên bàn (`:544–549`) — pass được (chỉ kiểm presence, xem CM-10-G-9).
  - WF-05 b.3: guard chỉ cần VOL-0001 trên bàn (`:559–565`) — pass được.
  - Chỉ WF-04 b.1 còn không bao giờ pass (thiếu máng/cổng — xem CM-10-N-1).
- **Vì sao đáng sửa:** bảng này là file tra cứu C-10 mà các vòng sau dùng để quyết định "bước nào không bao giờ pass" — con số 5 sai sẽ khiến một vòng sau tưởng WF-04 b.2/b.3 và WF-05 b.2/b.3 còn cần sửa guard, trong khi rà soát S-17 của Phiên 09/10 đã chứng minh chúng pass được. Mâu thuẫn trực tiếp với ma trận `MA_TRAN_WF_TAY.md:18` (WF-04 b.2/b.3 "Chưa rà / Làm được" bằng chuột) và với kết luận S-17.
- **Đề xuất:** sửa 1 dòng tổng kết thành "1 bước: WF-04 bước 1" + thêm 1 dòng ghi chú "đã lỗi thời từ V34/V35: b.2/b.3 WF-04 và b.2/b.3 WF-05 nay pass được — xem doc V34/V35". Không mở vòng riêng; gộp vào vòng doc gần nhất (cùng đợt với CM-10-S-4). Không sửa các bảng chi tiết bên trong file trong cùng lần này (cần rà lại toàn bộ 38 dòng đối chiếu — để vòng doc đầy đủ sau).

---

## 3. KIỂM LẠI CHỮ WF-04 SAU V39 (nhiệm vụ 1 — kết quả: ĐẠT, không còn cụm dạy sai)

- **Grep toàn bộ luồng WF-04** (`src/experiments/ExperimentWorkflows.ts:360–486` + mirror `src/i18n/vi.ts:381`, `src/i18n/en.ts:375`):
  - "thả viên bi" / "thả lại viên bi": **0 trúng** trong mọi chuỗi instruction/hint/reason/mirror. "Thả bi" còn đúng 1 lần trong ma trận `:18` **trong câu phủ định** ("Không có máng/vạch đích nên không có thao tác 'thả bi tới đích'") — đã được doc V39 §5 ghi rõ là giữ nguyên văn bản đóng băng, script V39 kiểm theo ý đồ (đúng 1 lần tại đó, = 0 mọi nơi khác). "tới đích": 0 trúng ngoài câu phủ định đó.
  - "cổng quang": còn lại toàn bộ trong khung trung thực "chưa có" — description `:375` ("Máng nghiêng và cổng quang điện chưa có trong app nên Δt là thời gian bấm tay, chưa phải thời gian đo bằng cổng quang"), title/instruction/concept b.1 (`:381/:383/:384`), reason guard (`:397/:398`), instruction b.3 (`:431`: "chưa đo chuyển động thật của viên bi"), reason s3f/s3d (`:480/:482`: "Δt bấm tay, chưa gắn với chuyển động của viên bi qua cổng quang"). Các comment `:360/:363/:366` nhắc "cổng quang" là ghi chú thiết kế phương án (b) dài hạn, không phải chuỗi học sinh thấy.
  - "Δt": title b.3 `:429` viết "Δt" Unicode (không còn `$…$`); titleEn `:430` tương tự; mirror vi `:381` / en `:375` giữ đúng params `{p0}/{p1}/{p2}`, không còn "release the ball again".
  - Điểm mềm duy nhất (xem CM-10-G-1): description `:375` mở đầu "đo khoảng thời gian viên bi đi qua quãng đường s" vẫn dùng khung "đi qua", rồi cùng câu mới đính chính ("Δt là thời gian bấm tay..."). Chấp nhận được — không dạy sai, chỉ còn dư âm của khung cũ.
- **Câu §2.4 tài liệu giáo viên "~50 cm / rơi ≈ 0,44 m" — ĐÚNG vật lý, đã tính lại (xem CM-10-G-2):** rơi tự do từ đứng yên s = ½·g·t² với g = 9,81 m/s²: sau 0,300 s rơi 0,441 m ≈ 0,44 m ✓; buông từ 30 cm thì chạm đất sau √(2·0,30/9,81) ≈ 0,247 s < 0,300 s ✓ (câu Phiên 08 cũ tự mâu thuẫn, V39 sửa "~30 cm" → "~50 cm" là đúng); buông từ 50 cm thì chạm đất sau ≈ 0,319 s, nên ở mốc 300 ms vật đã rơi 0,44 m và còn cách bàn ~6 cm, chưa đáp ✓. Kết luận của câu (ngoài tầm 20 cm nên chụm không ăn) đúng — với 1 chi tiết làm rõ ở CM-10-G-2 (khoảng cách hiệu dụng trong code nén chiều cao ×0,5 nên biên thực chỉ ~2 cm).

---

## 4. GHI CHÚ

### CM-10-G-1 — Chữ WF-04 sau V39: sạch, chỉ còn 1 điểm mềm ở description `:375` (xem §3)

Description `:375` mở đầu "Dùng đồng hồ bấm giây để đo khoảng thời gian viên bi đi qua quãng đường $s$ (giả định theo đề bài, s = 0,50 m)" — động từ "đi qua" vẫn gợi chuyển động thật của viên bi qua quãng đường, trong khi app không có chuyển động nào (bi đặt yên trên bàn, Δt bấm tay). Câu đính chính ngay trong cùng câu ("Δt là thời gian bấm tay, chưa phải thời gian đo bằng cổng quang") cứu nghĩa, nên không tính là dạy sai. Nếu vòng nào chạm description WF-04 thì viết lại mở đầu thành "đo khoảng thời gian bấm tay Δt (giả định ứng với quãng đường s = 0,50 m theo đề bài)" cho sạch hẳn. Không mở vòng riêng. Lưu ý hệ thống: `hintEn` vẫn = 0 trong toàn `ExperimentWorkflows.ts` (mọi hint — gồm hint WF-04 — chỉ có tiếng Việt; kế thừa CM-09-G-4, để vòng gộp KT-04+KT-05 hoặc vòng i18n sau xem xét).

### CM-10-G-2 — §2.4: số đúng, nhưng biên thực chỉ ~2 cm vì code nén chiều cao ×0,5 — giáo viên cần biết nếu tự kiểm số

- **Tính lại (xem §3):** rơi 0,44 m sau 300 ms ✓; buông từ 50 cm, ở 300 ms vật còn cách bàn ~6 cm ✓.
- **Chi tiết code:** `findNearestHandTarget` (`src/hand-tracking/handSession.ts:304–313`) tính khoảng cách tay–vật là `d = hypot(dx, dy·0,5, dz)` — thành phần chiều cao nhân 0,5. Vật rơi thẳng đứng 0,44 m dưới tay có khoảng cách **hiệu dụng** 0,22 m, so với bán kính cầm 0,20 m — **biên chỉ 0,02 m**. Vật thoát khỏi bán kính hiệu dụng sau √(2·0,20/(0,5·9,81)) ≈ **0,29 s**, tức gần như đúng bằng cửa sổ 300 ms (`HAND_REGRAB_WINDOW_MS = 300`, `handMath.ts:301`). Nói cách khác, ví dụ "~50 cm / 0,44 m" của tài liệu giáo viên được chọn rất khéo: ở đúng cuối cửa sổ 300 ms vật vừa ra ngoài tầm. Nhưng một giáo viên tự tính nhẩm "0,44 m so với 20 cm" sẽ tưởng biên an toàn lớn gấp đôi thực tế; nếu học sinh chụm ở 250 ms (vật rơi 0,31 m thật, 0,15 m hiệu dụng) thì vẫn cầm lại được — tài liệu không nói điều này, cũng không sai vì nó chỉ nêu trường hợp 300 ms.
- **Đề xuất (không bắt buộc):** khi vòng doc nào chạm §2.4 thì thêm nửa câu "(khoảng cách trong app tính theo chiều cao nén một nửa, nên biên thực chỉ vừa đủ)" — hoặc giữ nguyên vì ma trận §2a đã ghi rõ hệ số ×0,5. Không sửa trong phiên này.

### CM-10-G-3 — §2.3: "Cảnh báo Δt ≤ 0,90 s hiện không hiện trên màn hình học sinh" — chưa chính xác tuyệt đối

Câu này đúng ở mặt UI thường (card hướng dẫn `GuideNextActionCard.tsx:188–196` chỉ hiện hint/reason của **bước hiện tại**, không hiện reason pass của bước vừa xong). Nhưng chuỗi cảnh báo s3f **có tới được một mặt học sinh thấy được**: nhật ký sự kiện trong `LabEnvironmentSpecModal.tsx:119–137` (`renderLogSummary` hiện reason qua `reasonKey` cho cả event PASS). Học sinh nào mở nhật ký sẽ đọc được cảnh báo. Câu trong tài liệu nên viết chính xác hơn: "Cảnh báo Δt ≤ 0,90 s hiện không hiện ở card hướng dẫn — giáo viên nói miệng khi thấy học sinh bấm Δt nhỏ (cảnh báo chỉ nằm trong nhật ký sự kiện nếu mở ra xem)". Nội dung sư phạm không đổi; chỉ sửa chữ ở vòng doc gần nhất (gộp với CM-10-S-4).

### CM-10-G-4 — Gán D-23..D-28 trong bảng chủ "chưa đo": đủ rõ cho giáo viên làm buổi đo, rủi ro còn lại chỉ là đánh số

Bảng §4 ma trận liệt kê đủ 44 mục D-1..D-44 (đếm lại: 44 hàng, 44/44 "chưa đo"). Đoạn lưu ý trên bảng nói rõ: 6 hành vi xoay D-23..D-28 là chắc chắn **theo tập** (doc V32 §7 + Phiên 03), cách gán từng hành vi vào từng số không khôi phục chắc chắn được từ hồ sơ (chỉ D-25 đã xác nhận là dấu chiều xoay), bảng gán theo thứ tự doc V32 §7 điều chỉnh để D-25 là dấu xoay; nếu buổi đo phát hiện gán sai số thì **sửa bảng này, không đổi số D**. Với giáo viên, mỗi hàng D-23..D-28 đều có mô tả nhiệm vụ đo bằng ngôn ngữ thường (vd. D-25: "vặn theo chiều kim đồng hồ thì vật xoay cùng chiều hay ngược"; D-26: "xoay tới 45° ± 2° bằng tay, guard pass, tia khúc xạ hiển thị đúng") — đủ để chuẩn bị buổi đo. Rủi ro còn lại là **đánh số**, không phải nội dung đo, và đã được chứa bằng quy tắc "sửa bảng, không đổi số D". Một điểm nhỏ: đoạn lưu ý trích "Phiên 03:129/:228" và "Phiên 03:171" — giáo viên không tra được các số dòng biên bản này; chấp nhận được vì đây là doc nội bộ, không phải tài liệu phát cho giáo viên. Không cần sửa.

### CM-10-G-5 — Bảng giả định lab 34 mục (32 + #32 + #33) vẫn chưa có file chủ duy nhất; #33 vẫn mở; V39 không phát sinh giả định mới

- **#33 vẫn mở:** nồng độ mẫu WF-15 0,1 M — doc V39 §6 ghi rõ "cần lab xác nhận". Chuỗi "0,1 M" chưa từng xuất hiện trong code/UI trước V38; V38 ghi vào theo tính toán từ Ka (pH tính lại 2,87–2,88, preset 2,90 trong dung sai guard ±0,05), không phải số đo lab.
- **Bảng tổng vẫn thiếu:** không có file nào trong `docs/implementation/` liệt kê đủ 34 mục giả định lab (grep "giả định #33" chỉ trúng các doc V35/V38/V39 nhắc lẻ từng mục). V39 đã lập **bảng chủ "chưa đo"** (ma trận §4) nhưng **không** lập bảng tổng giả định lab — phần này vẫn thuộc mục doc của vòng solver V42 theo quyết định Phiên 09 §2 #8. Giữ nguyên phân công đó.
- **V39 không phát sinh giả định lab mới:** "0,44 m / ~50 cm" là vật lý suy ra từ g = 9,81 m/s² và cửa sổ 300 ms (đã tính lại ở §3), không phải số đo lab; "nút kiềm chưa ghi nồng độ" là sự thật về UI (xem CM-10-G-12); việc gán D-23..D-28 đã được gắn nhãn không chắc chắn (xem CM-10-G-4), không phải giả định lab. Kết luận: bảng giả định lab vẫn 34 mục, 0 đã xác nhận, không thêm mục mới ở V39.

### CM-10-G-6 — Số GUM của WF-04 kiểm lại: đúng; giới hạn U(s) = 0 đã được ghi rõ trong code

`SIM_DIGITAL_STOPWATCH` (`IsoGUMMetrologyEngine.ts:166–172`): tick 0,45 s, `instrumentalError = 0`. Comment `:712–715` ghi u_rand = 0,45/(2√3) ≈ 0,13 s → U95(Δt) = 2·u_rand ≈ 0,26 s. Tính lại: U95 tương đối ở Δt = 0,90 s là 0,26/0,90 ≈ **28,9% ≈ ~29%** ✓ — câu cảnh báo s3f "độ không đảm bảo tương đối ≥ ~29%" đúng; "Δt chỉ 1–2 tick (≤ 0,90 s)" đúng vì tick 0,45 s (1 tick = 0,45 s, 2 tick = 0,90 s). **Giới hạn đã ghi rõ, không bịa:** code (`ExperimentWorkflows.ts:470–472`) đặt U(s) = 0 vì s = 0,50 m là giả định danh nghĩa theo đề bài, chưa có máng để đo khoảng cách thật — tức U95(v) báo cáo chỉ tính từ lượng tử tick, chưa gồm sai số phản ứng bấm tay (code đã ghi rõ) và chưa gồm độ không đảm bảo của chính s (s là giả định, không phải số đo). Nếu lab xác nhận s khác 0,50 m thì v bị **lệch hệ thống**, không chỉ thiếu ±. D-37 (lab xác nhận s = 0,50 m theo SGK KHTN 7 Bài 9) vẫn mở. Không cần sửa code; ghi nhận cho vòng solver/GUM sau.

### CM-10-G-7 — Ngoài S-17: hai bước pilot pass được mà không cần thao tác — lưu ý cho vòng rubric C-20, không phải bước không-bao-giờ-pass

- WF-08 b.2 (`ExperimentWorkflows.ts:804–828`): guard chỉ kiểm "đòn không tải + |θ| ≤ 1°". Đòn sinh ra với `incidentAngleDeg: 0` (`App.tsx:1265`, `:1416`) nên bước này **pass ngay khi đặt đòn lên bàn mà học sinh chưa vặn ốc nào** — comment guard tự ghi rõ "panel không có nút trim... chỉ kiểm tra trạng thái không tải — ghi rõ, không bịa 'đã vặn ốc'". Đây là thiết kế đã biết (C-17), không phải lỗi mới.
- WF-01 b.1 (`:145–148`): `find(i => i.assetId.includes('BAL') || i.instanceState.isPoweredOn !== undefined)` rồi `isPoweredOn !== false` → pass — mệnh đề OR thứ hai có thể bắt nhầm instance khác có trường `isPoweredOn`, và `undefined !== false` là `true`. Đây là backlog #13 đã biết ("cân chưa bật vẫn pass được nếu có thiết bị khác đã bật đứng trước").
- Hệ quả cho chấm điểm: grader không phân biệt "pass do làm" với "pass do trạng thái ban đầu" — trường `passed` (đã ghi mà không dùng, xem CM-10-N-1) cũng không cứu được vì nó chỉ ghi có log PASS hay không. Vòng C-20 nên biết: ngoài bước không-bao-giờ-pass, còn có chiều ngược lại là bước pass-không-cần-làm. Không đề xuất sửa guard ở đây (WF-01 b.1 đã có backlog #13 riêng; WF-08 b.2 là thiết kế đã chốt ở C-17).

### CM-10-G-8 — Các preset pH cố định của solver chưa có nguồn trích dẫn — ghi rõ "giả định — cần xác nhận" nếu V42 chạm tới

- `lemon` → [H⁺] = 3,98×10⁻³ M, pH ≈ 2,40 (`:199–200`): nước chanh thật pH ~2–3 — preset hợp lý, chưa có nguồn đo lab. **Giả định.**
- `soap` → [H⁺] = 3,16×10⁻¹⁰ M, pH ≈ 9,50 (`:201–202`): dung dịch xà phòng thường pH ~9–10 — preset hợp lý, chưa có nguồn đo lab. **Giả định.** Gán `base_weak` cho soap trong đề xuất V42 là chấp nhận được ở trình độ KHTN 8 (xà phòng là muối của axit yếu, thủy phân cho môi trường kiềm yếu).
- `limewater` → [H⁺] = 10⁻¹² M, pH = 12,00 (`:203–204`): nước vôi trong bão hòa ở ~25 °C có pH ≈ 12,4 (tra cứu thường ghi; tính từ độ tan Ca(OH)₂ ~1,7 g/L → [OH⁻] ≈ 0,046 M → pH ≈ 12,7 theo tính toán thô — khoảng 12,4–12,7 tùy nguồn). Preset 12,0 thấp hơn ~0,4–0,7. **Giả định — cần xác nhận**, nhưng limewater không dùng trong WF-15 nên không gấp; nếu V42 chạm tới thì ghi nguồn hoặc ghi "giả định".
- `vinegar` dùng chung nhánh CH₃COOH với nồng độ mặc định 0,10 M → pH 2,88 (`:191–196`): giấm ăn thật ~5% axit axetic (~0,83 M) → pH ≈ 2,42 (tính lại: √(1,75×10⁻⁵·0,83) ≈ 3,81×10⁻³ M → pH ≈ 2,42). Solver hôm nay gọi "vinegar 0,1 M" — tức là giấm pha loãng, không phải giấm chai thường. Ghi nhận cho V42 (xem CM-10-S-1(a)).
- Đối chứng đã đúng: NaOH 0,1 M → pH 13,00 (preset 11,50 tương ứng [OH⁻] ≈ 3,16×10⁻³ M — vẫn chưa gắn nồng độ nào, kế thừa CM-09-G-2, không đề xuất suy ra lại preset).

### CM-10-G-9 — Công thức b.2/b.3 WF-05 dùng "⟹" ngược chiều sư phạm; b.1 có lỗi chính tả không dấu (để V41 sửa, đã nằm trong phạm vi backlog #4)

- b.2 `:540`: `'$R_A \\approx 0\\,\\Omega \\implies \\text{Mac noi tiep}$'` — đọc như "R_A ≈ 0 ⟹ mắc nối tiếp", trong khi quan hệ đúng là ngược lại: **vì** ampe kế có R ≈ 0 nên **phải** mắc nối tiếp (mắc song song sẽ đoản mạch). "⟹" ở đây là quy tắc thiết kế, không phải suy luận — học sinh đọc theo chiều mũi tên sẽ học ngược nhân quả.
- b.3 `:559`: `'$R_V \\to \\infty \\implies \\text{Mac song song}$'` — cùng mẫu: vì vôn kế có R rất lớn nên phải mắc song song (mắc nối tiếp sẽ chặn dòng).
- b.1 `:520`: `'$I_{\\text{ho mach}} = 0\\text{ A}$'` — "ho mach" là "hở mạch" viết không dấu (lỗi chính tả mức hiển thị).
- Cả ba đều nằm trong phạm vi viết lại công thức b.2/b.3/b.4 của V41 (backlog #4 đã liệt kê "công thức b.2/b.3/b.4"). Không mở vòng riêng, không sửa lẻ.

### CM-10-G-10 — INT-11 trong tài liệu giáo viên §3: có thật nhưng không có địa chỉ tra cứu; §4 còn 1 ghi chú lỗi thời

- §3 viết: "**Duyệt INT-11:** bảng đối chiếu chương trình (GDPT 2018 ↔ NGSS) cần giáo viên duyệt nội dung trước tiết chính thức dùng tay." Bảng này có thật: doc V16 `INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md` §4 — "INT-11 (trang 6): lập bảng đối chiếu chương trình cho 15 workflow". Nhưng tài liệu giáo viên không cho địa chỉ nào (file nào, trang nào, đường dẫn nào) — giáo viên đọc tới đây không biết mở bảng ở đâu. Đề xuất: vòng doc nào chạm §3 thì thêm địa chỉ ("xem bảng INT-11 trong lộ trình chuẩn quốc tế / doc V16 §4"). Không gấp vì tài liệu còn là bản nháp.
- §4: "Nếu V37 lại bị dời (đã dời 4 lần) thì 4 cập nhật §2 tách ra làm 1 doc nhỏ..." — V37 đã xong từ lâu, ghi chú này lỗi thời nhưng vô hại (ghi chú quy trình nội bộ). Dọn ở vòng doc sau, không cần vòng riêng.
- Khớp chương trình tổng thể: WF-04 ↔ KHTN 7 Bài 9 "Đo tốc độ" ✓; WF-15 ↔ KHTN 8 Bài 10 "Thang pH và chỉ thị axit - bazơ" ✓ (sau V38); WF-05 ↔ KHTN 8 Bài 22 "Mạch điện đơn giản" ✓. NGSS Practice 5 (dùng toán/tính toán) đòi nhãn phân loại phải đúng khái niệm, không chỉ số đúng — đúng là lý do cần V42 (CM-10-S-1). Không phát hiện lệch chuẩn mới.

### CM-10-G-11 — Tài liệu giáo viên sau V39: dùng được làm bản nháp chuẩn bị tiết — với 3 điểm cần sửa ở vòng doc gần nhất

- **Dùng được:** nội dung trung thực ở mọi điểm đã kiểm — S-17 trình bày đúng ở §2.3 (không hứa điểm trước); cảnh báo Δt ≤ 0,90 s đã có; giới hạn cầm lại 300 ms/20 cm + ví dụ ~50 cm/0,44 m đúng vật lý (xem §3); lấy đồ từ kệ bằng chuột, châm lửa bằng chuột, N-2, nút kiềm chưa ghi nồng độ đều ghi rõ. Header tự ghi "chưa chốt tới sau buổi đo D-23–D-28" và "thời gian 2 phút là ước tính, chưa đo" — thái độ trung thực đúng chuẩn.
- **3 điểm cần sửa (đã có mã):** tiêu đề "Vòng cập nhật: V37" (CM-10-S-4); câu §2.3 "không hiện trên màn hình học sinh" cần chính xác hơn (CM-10-G-3); §3 INT-11 thiếu địa chỉ tra cứu (CM-10-G-10).
- **Kết luận:** tài liệu dùng được làm **bản nháp chuẩn bị tiết** ngay sau khi sửa 3 điểm trên (đều là sửa chữ 1 dòng), vẫn phải kiểm lại bằng tay thật sau merge trước tiết đầu tiên dùng tay — đúng như chính header file đã ghi. Không cần viết lại tài liệu.

### CM-10-G-12 — Hai số thiết kế chưa đo trong tài liệu giáo viên vẫn được gắn nhãn đúng (kế thừa CM-09-G-5, kiểm lại)

- "Giữ tay yên ~0,5 s" (§1, hiệu chuẩn): số 0,5 s là ước tính thao tác — hiệu chuẩn lấy `HAND_CALIBRATION_FRAMES = 15` mẫu (`handMath.ts:719`) với điều kiện ổn định CV < 0,05 (`:726`), không có hằng số "0,5 s" nào trong code hiệu chuẩn; 0,5 s là thời gian ước tính để thu đủ 15 khung hình ổn định. D-8 trong bảng "chưa đo" ghi đúng việc cần đo ("Hiệu chuẩn 0,5 s dễ làm; Z sau hiệu chuẩn chính xác hơn" — học sinh thật hiệu chuẩn). Không bịa thành sự thật.
- "Thả lệch quá 5 cm thì cốc rơi" (§1): ngưỡng snap lưới 5 cm đã rà ở tầng logic (Vòng 31); D-18 trong bảng "chưa đo" ghi đúng việc cần đo cảm giác thật. Không bịa thành sự thật.

---

## 5. BẢNG GIẢ ĐỊNH LAB & BẢNG "CHƯA ĐO" SAU V39 (CHUYÊN MÔN CHỐT)

- **Bảng giả định lab: 32 + #32 + #33 = 34 mục, 0 mục đã xác nhận.** #33 mới nhất là nồng độ mẫu WF-15 0,1 M (doc V38 §3 mục 8 + §6, doc V39 §6, "còn mở — cần lab xác nhận"). V39 không khẳng định giả định nào thành sự thật và không thêm mục mới (xem CM-10-G-5). **Vẫn chưa có file bảng tổng duy nhất** để đếm lại 34 mục — để mục doc của vòng solver V42 lập (Phiên 09 §2 #8).
- **Bảng "chưa đo": 44 mục (D-1..D-44), 0 đã đo.** V39 đã lập file chủ duy nhất (`MA_TRAN_WF_TAY.md` §4) — đếm lại trong phiên này: 44 hàng, khớp. D-43 (kiểm bằng mắt render KaTeX trong card trên browser thật sau merge) và D-44 (nút chọn mẫu CH₃COOH trên UI thật) vẫn "chưa đo", cả hai đều chặn ở merge. Gán D-23..D-28: chỉ D-25 xác nhận là dấu chiều xoay; 5 số còn lại gán theo thứ tự doc V32 §7, đã ghi rõ không chắc chắn trong bảng (xem CM-10-G-4).
- **LIT-0001 xác nhận lại:** catalog `mockCatalog.ts:4181–4186` ghi asset là giấy chỉ thị pH vạn năng (slug `giay-chi-thi-ph`); tags có từ "litmus" (`:4191`) chỉ là tag tìm kiếm, không phải tên asset — việc V38 bỏ "giấy quỳ" khỏi instruction WF-15 b.3 là đúng; việc solver giữ từ "giấy quỳ" trong `reasonVi` là đúng ở tầng khái niệm (xem CM-10-S-1).

---

## 6. CHỈ 1 NGUỒN THẤY (phát hiện mới của phiên này, không có trong Phiên 09)

1. **Nghịch lý chấm điểm 0 vs 28,33 (CM-10-N-1):** học sinh bỏ qua b.1 đúng theo hướng dẫn trong app được 0 điểm, học sinh tò mò bấm kiểm tra b.1 một lần (fail trung thực) được 28,33 — chênh 28,33 điểm cho cùng kết cục sư phạm. Hệ quả: chỉ phương án (a) (loại khỏi mẫu số) mới xóa hẳn hình phạt oan; phương án (b) một mình vẫn để chênh lệch 16,67 vs 28,33.
2. **3 lỗ hổng trong đặc tả V42 (CM-10-S-1):** (a) nhánh `vinegar` không có trong bất kỳ union `sampleKind` nào và không tới được từ UI (chỉ 1 lần xuất hiện trong toàn `src/`); (b) test "NaOH pH 8" không dựng được qua `concentrationM` vì kẹp tối thiểu 10⁻⁵ M chỉ xuống tới pH 9,0 — phải dùng `phSetting`/`hydrogenIonM`; (c) thiếu 2 test biên (NaOH 0,1 M → `base_strong` pH 13,00; nước cất → `neutral`).
3. **Bóng SOC không nằm trong đồ thị backbone (CM-10-S-3):** `socketEdges` đã dựng (`AssemblySystem.ts:1196–1204`) nhưng `existsBackbonePath` (`:1207–1236`) không đưa vào `steps` — mạch WF-05 đúng kiểu fail backbone tới hai lần (không RHE/RES + SOC không traversable), chưa kể SWT cũng không phải cạnh.
4. **Comment guard b.4 "(V40)" lỗi thời (CM-10-S-3):** `ExperimentWorkflows.ts:575` viết "U/I để bước 2 (V40)" trong khi V40 nay là N-2, WF-05 bước 2 là V41 — drift đánh số do chèn vòng, cùng mẫu với "(N-2, V39)" mà V39 đã sửa.
5. **Tiêu đề tài liệu giáo viên lỗi thời (CM-10-S-4):** "Vòng cập nhật: V37" sau khi V39 sửa 4 chỗ trong cùng file.
6. **Bảng đối chiếu catalog lỗi thời (CM-10-S-5):** `WORKFLOW_CATALOG_MAP.md` vẫn ghi 5 bước không bao giờ pass (WF-04 b.1–b.3, WF-05 b.2–b.3) — đúng lúc lập (25/11, v2.4.0) nhưng sai sau V34/V35; nay chỉ còn 1 bước (WF-04 b.1).
7. **Biên thực của ví dụ §2.4 chỉ ~2 cm (CM-10-G-2):** code nén chiều cao ×0,5 (`handSession.ts:310`) nên vật rơi 0,44 m chỉ cách tay 0,22 m hiệu dụng so với bán kính 0,20 m; vật thoát tầm sau ~0,29 s, gần đúng bằng cửa sổ 300 ms.
8. **Câu §2.3 chưa chính xác tuyệt đối (CM-10-G-3):** cảnh báo s3f không hiện ở card hướng dẫn nhưng có trong nhật ký sự kiện (`LabEnvironmentSpecModal.tsx:119–137` hiện reason qua `reasonKey` cho cả event PASS).
9. **Hai bước pilot pass không cần thao tác (CM-10-G-7):** WF-08 b.2 pass ngay khi đặt đòn (θ₀ = 0, `App.tsx:1265/:1416`); WF-01 b.1 quá dễ pass do mệnh đề OR (`:145–148`, backlog #13) — chiều ngược của S-17, grader không phân biệt được.
10. **Preset pH solver chưa có nguồn (CM-10-G-8):** limewater 12,0 thấp hơn nước vôi bão hòa thật (~12,4–12,7) khoảng 0,4–0,7; "vinegar" của solver là axit axetic 0,1 M (pH 2,88), không phải giấm chai thường (~0,83 M, pH ≈ 2,42).
11. **Công thức WF-05 dùng "⟹" ngược chiều (CM-10-G-9):** b.2 `:540` và b.3 `:559` viết như suy luận trong khi đó là quy tắc thiết kế; b.1 `:520` viết "ho mach" không dấu.
12. **Xác nhận độc lập: V39 không để lại drift số liệu mới.** Doc V39 §0 khớp số parent kiểm chứng (62 PASSED, 75/75, chunk 1.001.898 B); bảng đếm §2 trung thực về chỗ đếm thiếu của quyết định Phiên 09 ("~29 dòng, 6 file" → thực tế 31 dòng, 12 file); 3 chỗ `:878` giữ nguyên có chủ ý đã ghi rõ lý do (§4). Điểm duy nhất V39 chưa làm là tiêu đề tài liệu giáo viên (CM-10-S-4) — ngoài ra không phát hiện drift mới do V39 gây ra.
