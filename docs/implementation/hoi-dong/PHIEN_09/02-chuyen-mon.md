# BÁO CÁO ĐÁNH GIÁ CHUYÊN MÔN — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 09

**Ngày đánh giá:** 2026-11-27 (buổi tối, sau Vòng 38)
**Trạng thái hệ thống lúc đánh giá (theo parent kiểm chứng độc lập sau V38):** script V38 55 PASSED/0 FAILED, tsc 0, build 0, chunk chính 1.001.898 B, battery 74/74 script exit 0, 0 FAIL, i18n 260/0/1. V38 local run copy only, chưa đẩy GitHub; web hiện tại vẫn Batch 1 + Vòng 1–5 (PR #7 đã merge).
**Tài liệu đầu vào đã đọc:** điều lệ `HOI_DONG_AI_OPENLAB.md`, biên bản Phiên 08 `05-dieu-hanh-quyet-dinh.md` (đặc biệt §1.3, §2 backlog, §3 phạm vi V38, §4 V39–V41), doc V38 `INTL_VONG38_WF15.md`, báo cáo Chuyên môn Phiên 08. Mọi vị trí dưới đây đều đọc code thật tại bản sao chạy thử `~/workspace/openlab-3d-v250-run`; số dòng là số dòng hiện tại sau V38. Không đọc báo cáo của 3 đánh giá viên Phiên 09 khác.

---

## 1. KẾT LUẬN CHUNG

- **Không phát hiện nghiêm trọng mới.** V38 triển khai đúng phạm vi đóng băng của Phiên 08: hóa học WF-15 sau V38 **đúng** — tính lại từ Ka cho pH ≈ 2,88 (preset 2,90 lệch 0,02–0,03, trong dung sai guard ±0,05); grep thật: "HCl" = 0 và "giấy quỳ" = 0 trong toàn `ExperimentWorkflows.ts`; `'hcl'` chỉ còn trong solver + union `types.ts:405` (giữ theo phạm vi).
- **Phát hiện mới quan trọng nhất (CM-09-S-1):** solver phân loại CH₃COOH 0,1 M là `(acid_strong)` — không phải lỗi nhãn lẻ mà là **lỗi phân loại theo ngưỡng pH** trong `ChemicalSolutionSolver.ts:217–235`: mọi dung dịch pH < 3,5 đều thành "axit mạnh", bất kể bản chất chất. Lỗi này **đang ngủ** (không có mặt UI nào đọc trường `phClassificationVi`, guard WF-15 không dùng nó), nên mức nên sửa, không leo nghiêm trọng — nhưng cần 1 vòng solver riêng, vì nó mâu thuẫn trực tiếp với chính bài học WF-15 dạy (axit axetic là axit yếu — SGK KHTN 8).
- **S-17 vẫn MỞ, mức nghiêm trọng tiềm ẩn — xác nhận lại bằng code thật, không đổi trạng thái** (CM-09-N-1). Cơ chế, số học và phạm vi ảnh hưởng đều y như Phiên 07/08; bổ sung mới: đã rà soát các workflow pilot hiện tại — chỉ WF-04 b.1 là bước không bao giờ pass được bằng bất kỳ thao tác nào, và WF-04 không phải pilot nên lỗi vẫn đang ngủ.
- **Phạm vi V39 còn đúng toàn bộ 14 sửa** — kiểm lại từng dòng bằng grep thật, tất cả còn nguyên chưa sửa. Ngoài ra phát hiện thêm 2 dòng cùng file/cùng chủ đề nên gộp vào V39 (xem CM-09-S-2).
- **V41 vẫn CHƯA đủ điều kiện giao vòng** — không tìm thấy file thiết kế nào trong `docs/implementation/`; công thức b.4 sai + backbone hardcode còn nguyên như Phiên 08 mô tả (CM-09-S-4).
- **Bảng giả định lab và bảng "chưa đo" KHÔNG khớp** — con số 44 mục (42 + D-43 + D-44) hiện chỉ tồn tại trong biên bản Phiên 08 và nhiệm vụ phiên này; ma trận vẫn ghi "42 mục", D-43 không có mặt trong bất kỳ doc sản phẩm nào (CM-09-S-5).

**Bảng tổng hợp phát hiện Phiên 09 (Chuyên môn): 1 nghiêm trọng (kế thừa S-17) / 5 nên sửa / 6 ghi chú.**

| Mức | Mã | Tóm tắt |
|---|---|---|
| Nghiêm trọng | CM-09-N-1 | S-17 vẫn MỞ (kế thừa, xác nhận lại bằng code thật) |
| Nên sửa | CM-09-S-1 | Solver phân loại CH₃COOH 0,1 M là `acid_strong` — lỗi phân loại theo ngưỡng pH |
| Nên sửa | CM-09-S-2 | V39 còn đúng toàn bộ 14 sửa + 2 dòng mới nên gộp (nhãn N-2/V39 lỗi thời, header ma trận "42 mục") |
| Nên sửa | CM-09-S-3 | WF-15 b.3: "Bazơ pH ~ 11" lệch 0,5 so với preset 11,50 (gấp 10 lần dung sai guard) |
| Nên sửa | CM-09-S-4 | V41 chưa có file thiết kế — điều kiện tiên quyết Phiên 08 chưa thỏa |
| Nên sửa | CM-09-S-5 | Bảng "chưa đo" 44 mục chỉ tồn tại trong biên bản; ma trận vẫn ghi 42, D-43 vắng mặt khỏi doc sản phẩm |
| Ghi chú | CM-09-G-1…G-6 | Xem §4 |

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)"** — S-17 vẫn mở; V39/V40/V41 và các mục backlog sau vẫn còn.

---

## 2. NGHIÊM TRỌNG

### CM-09-N-1 — S-17 vẫn MỞ: bước chưa thử = 0 điểm bất chấp sàn 50%; trường `passed` ghi mà không dùng trong tính điểm (kế thừa Phiên 07/08, xác nhận lại)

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
  Grep `passed` trong toàn file chỉ trúng đúng 3 dòng `:69/:137/:157` — không có dòng nào đọc `row.passed` để tính điểm. Số học vẫn đúng như Phiên 07: WF-04 có 3 bước, trọng số 33,33/bước; học sinh thử b.1 rồi fail 1 lý do → max(16,67; 28,33) = 28,33 (chỉ mất 5); học sinh **bỏ qua b.1 theo chính hướng dẫn trong app** ("sang bước 2") → b.1 = **0, mất trọn 33,33 điểm**.
- **Kiểm thêm trong phiên này — phạm vi ảnh hưởng thật:** đã đọc lại guard WF-04 b.1 (`ExperimentWorkflows.ts`, `WF04-STEP-01`): comment ghi rõ "Máng/cổng đều không có asset thật trong catalog nên bước này không bao giờ pass trong app hiện tại — guard fail trung thực", `requiredArchetypes: []`, title "(chưa có trong app) Máng nghiêng và cổng quang điện". Đây là **bước duy nhất** trong toàn bộ 15 workflow không bao giờ pass được bằng bất kỳ thao tác nào (chuột hay tay). Các workflow pilot hiện tại (`guidePilotConfig.ts:24–33` — chỉ WF-08, WF-01, WF-12): không workflow nào có bước không-bao-giờ-pass — WF-01 b.1 (backlog #13, cân chưa bật vẫn pass nếu có thiết bị khác đứng trước) là lỗi guard nhưng bước vẫn pass được, khác bản chất với WF-04 b.1. Kết luận: S-17 **vẫn đang ngủ** (WF-04 không phải pilot), nhưng cơ chế mất 1/3 điểm đã nằm sẵn trong code và sẽ kích hoạt ngay ngày WF-04 vào pilot.
- **Ràng buộc cho vòng rubric C-20 (giữ nguyên + làm rõ thêm):** vòng C-20 phải kèm **quyết định sửa đổi rubric đã duyệt** (1 trong 3 phương án Phiên 07 — (a) loại bước không bao giờ pass được khỏi mẫu số, (b) tính như đã thử với sàn 50%, (c) đánh dấu "không tính điểm" hiển thị rõ) — parent nghiêng phương án (a)+(c) kết hợp, **quyết cuối cần user xác nhận** trước vòng C-20, vì rubric đã được user duyệt ở Vòng 24 và quy tắc "bước chưa làm = 0 điểm" nằm trong header comment chính file (`:17–20`). Vòng C-20 phải có thêm (i) test khóa trường hợp "bỏ qua b.1 → không mất trọn 33,33", (ii) áp dụng cho mọi bước fail-trung-thực trong mọi workflow pilot tương lai (CM-07-S-4 — lỗ hổng chung, không riêng WF-04 b.1). Tài liệu giáo viên §2.3 đã trình bày trung thực điểm này ("điểm bước 1 tính thế nào thì chờ xác nhận — giáo viên đừng hứa trước"), nên không có giáo viên/học sinh nào đang bị hứa sai hôm nay.

---

## 3. NÊN SỬA

### CM-09-S-1 — Solver phân loại CH₃COOH 0,1 M là `(acid_strong)` — lỗi phân loại theo ngưỡng pH, không theo bản chất chất (ĐIỂM MỚI của phiên này)

- **Vị trí:** `src/scientific-solvers/ChemicalSolutionSolver.ts:217–235` (logic phân loại), `:275` (chuỗi `reasonVi` mang nhãn sai), kiểu trường `:41`.
- **Hành vi hiện tại (đọc code thật):** phân loại chỉ nhìn giá trị pH đã tính, hoàn toàn bỏ qua `sampleKind` và Ka:
  ```ts
  // :217–235
  if (calculatedPH < 3.5) { phClassificationVi = 'acid_strong'; ... }
  else if (calculatedPH < 6.8) { phClassificationVi = 'acid_weak'; ... }
  else if (calculatedPH <= 7.2) { phClassificationVi = 'neutral'; ... }
  else if (calculatedPH <= 11.0) { phClassificationVi = 'base_weak'; ... }
  else { phClassificationVi = 'base_strong'; ... }
  ```
  Với CH₃COOH 0,1 M: solver tính đúng pH ≈ 2,88 (nhánh `'ch3cooh'` `:192–196`, `[H⁺] = √(Ka·C)`, Ka = 1,75×10⁻⁵) rồi gán nhãn `acid_strong` chỉ vì 2,88 < 3,5. Chuỗi `reasonVi` `:275` ghi: `Mẫu dung dịch: CH3COOH -> pH = 2.88 (acid_strong), giấy quỳ chuyển màu Đỏ.`
- **Hành vi đúng (nguồn: SGK KHTN 8 — axit mạnh/yếu phân biệt theo mức độ điện li, không theo pH):** CH₃COOH là axit yếu ở **mọi** nồng độ (Ka ≈ 1,75×10⁻⁵, phân li một phần); HCl là axit mạnh ở mọi nồng độ (điện li hoàn toàn); NaOH là bazơ mạnh ở mọi nồng độ. pH chỉ đo nồng độ [H⁺] hiện tại, không đo "độ mạnh" của chất. Bằng chứng lỗi này là lỗi hệ thống chứ không phải nhãn lẻ: cùng một logic sai cho ra **cả hai chiều ngược nhau** — HCl pha loãng 10⁻⁴ M (pH = 4,0) sẽ bị gán `acid_weak` (sai: HCl luôn mạnh), và NaOH loãng pH = 8 sẽ bị gán `base_weak` (sai: NaOH luôn mạnh). Mâu thuẫn trực tiếp với chính bài WF-15 dạy: học sinh vừa học CH₃COOH là axit yếu (Bài 10, KHTN 8) thì solver — nguồn số liệu của app — lại gọi nó là axit mạnh.
- **Ảnh hưởng thật hôm nay — đã kiểm đường đi của trường này tới UI:** `phClassificationVi` có **0 nơi đọc** ngoài file solver (grep toàn `src/` không trúng nơi nào khác); `reasonVi` của solver cũng không hiện trong luồng WF-15 — doc V38 §2 đã chứng minh (`DeviceControlEngine` chứa 0 lần `reasonVi`; mọi `.reasonVi` trong `LabViewport3D.tsx` đều là `evalResult.reasonVi` của guard). Kiểm thêm trong phiên này: `DeviceControlInspector.tsx` grep `reasonVi|phClassification|measuredPH|litmus` = 0 trúng — inspector không render các trường derived này, dù `DeviceControlEngine.evaluateOutputs` (`src/device-control/DeviceControlEngine.ts:78`) có spread `...solverRes.derived` vào state thiết bị. Guard WF-15 b.1/b.3 chỉ kiểm số pH (`ExperimentWorkflows.ts:1594–1607`, `:1658`), không đọc phân loại. **Kết luận: lỗi đang ngủ, học sinh không thấy hôm nay** — vì vậy mức nên sửa, không phải nghiêm trọng. Nhưng nó là "mìn" cho mọi mặt hiển thị tương lai (inspector, nhật ký, module PHM): mặt nào đầu tiên render `derived.reasonVi`/`phClassificationVi` sẽ dạy sai ngay.
- **Đề xuất:** mở **1 vòng solver riêng, nhỏ** (không chen trước V39/V40 — lỗi đang ngủ, không chặn học sinh; xếp sau V41 hoặc gộp vào vòng nào chạm solver/PHM): sửa phân loại theo bản chất chất, giữ ngưỡng pH chỉ cho màu giấy quỳ:
  - `hcl` → `acid_strong`; `ch3cooh`/`vinegar`/`lemon` → `acid_weak`; `naoh`/`limewater` → `base_strong`; `soap` → `base_weak`; `water`/`custom` → theo pH như hiện tại (trung tính khi 6,8–7,2).
  - Sửa cả chuỗi `reasonVi` `:275` (nhãn trong chuỗi sẽ đúng theo sau khi sửa phân loại) và ghi chú rằng "giấy quỳ" trong chuỗi này nói về giấy quỳ tím như một khái niệm (đỏ/xanh đúng), khác asset LIT-0001 là giấy chỉ thị pH vạn năng — không đổi từ "giấy quỳ" trong chuỗi solver thành tên asset.
  - Test khóa: `ch3cooh` 0,1 M → `acid_weak`, pH ≈ 2,88; `ch3cooh` 1 M (pH ≈ 2,38) → vẫn `acid_weak`; `hcl` 10⁻⁴ M (pH 4) → `acid_strong`; `naoh` loãng pH 8 → `base_strong`; `hcl` 0,1 M → `acid_strong`, pH 1,00 (hồi quy — trường hợp này trước đây đúng do trùng ngưỡng).
  - Không đổi công thức tính pH (đã đúng — xem CM-09-G-1) và không đổi guard WF-15.

### CM-09-S-2 — Phạm vi V39 (dọn chữ WF-04 + tài liệu giáo viên) còn đúng toàn bộ 14 sửa + phát hiện thêm 2 dòng nên gộp

- **Vị trí:** Phiên 08 §4 (phạm vi đóng băng 14 sửa / 5 file); các dòng kiểm lại trong phiên này.
- **Kiểm lại từng sửa bằng grep/đọc code thật — tất cả còn nguyên, chưa sửa:**
  - Code/i18n (9 dòng): title b.3 `:429`/` :430` vẫn chứa `$\Delta t$` (`titleVi: 'Bước 3: Bấm giờ bằng tay và ghi nhận khoảng thời gian $\\Delta t$'`, titleEn tương tự); hint s3b `:455` vẫn "…rồi thả viên bi, bấm Dừng…"; hint s3c `:458` và `:472` vẫn "Bấm lại đồng hồ bấm giây rồi thả lại viên bi" (trùng lặp nguyên văn cả hai nhánh); reason pass s3f `:480` vẫn "…đặt lại đồng hồ rồi thả lại viên bi và bấm giờ lại…"; mirror `vi.ts:381` và `en.ts:375` vẫn "release the ball again". Lưu ý kiểm định: grep "thả viên bi" (không có "lại") chỉ trúng `:455` + `en.ts:375` — script khóa của V39 phải grep cả "thả lại viên bi" như Phiên 08 §4 đã ghi, nếu không sẽ bỏ lọt `:458/:472/:480` + `vi.ts:381`.
  - Ma trận (2 dòng): `MA_TRAN_WF_TAY.md:18` vẫn "Thả viên bi bằng tay … 'bấm Dừng đúng lúc bi tới đích'"; `:34` vẫn "13/15 workflow chưa rà xong" (sai — xem UD-08-S-6, thật là 14/15 vì WF-11 mới xong s1).
  - Tài liệu giáo viên (4 sửa): §1 phút 0–0:30 vẫn "Camera chỉ nhận diện bàn tay, không quay mặt các em" (nói quá sự thật — UD-08-S-7); §2.3 vẫn thiếu câu "Cảnh báo Δt ≤ 0,90 s hiện không hiện trên màn hình học sinh" (UD-08-S-1); §2.4 vẫn thiếu 3 dữ kiện (300 ms, 20 cm kèm ví dụ rơi ≈ 0,44 m từ ~30 cm, "app không báo gì lúc đó" — UD-08-S-5; bản hiện tại chỉ viết chung "chụm lại trong tích tắc" và "20 cm" không kèm mốc thời gian); §3 vẫn "Duyệt INT-11: giữ banner chờ duyệt" (UD-08-S-8 — không có banner nào như vậy).
- **2 dòng mới phát hiện trong phiên này, đề xuất gộp vào V39 (cùng file, cùng chủ đề, mỗi dòng 1 sửa):**
  - (a) `HUONG_DAN_GIAO_VIEN_TAY.md` §3 viết "Chính sách camera + mẫu đồng ý phụ huynh **(N-2, V39)**" — nhãn vòng đã lỗi thời sau khi chèn V39 dọn: N-2 nay là **V40**, không phải V39. Sửa thành "(N-2, V40)". Nếu không sửa, tài liệu giáo viên sẽ trỏ giáo viên tới nhầm vòng.
  - (b) `MA_TRAN_WF_TAY.md:3` (header) vẫn "bảng 'chưa đo' 42 mục" — xem CM-09-S-5. Sửa thành 44 mục + liệt kê D-43/D-44 (hoặc ghi vào § "chưa đo" của ma trận).
  - Cả hai đều là sửa chữ trong đúng 2 file V39 đã chạm — Điều hành quyết có gộp hay để V40/doc sau; Chuyên môn đề xuất gộp vì rẻ và đúng chủ đề "dọn chữ + tài liệu".
- **KHÔNG làm trong V39 (giữ nguyên phán xử Phiên 08 §4):** tiêu đề WF-07 b.3 `:734` (`$r$`, `$n$` — đã kiểm lại trong phiên này, vẫn còn đó, ca S-18 tiềm ẩn còn mở); bọc RichMathText cho stepTitle/pill; LabEventLog UD-08-S-9; surface s3f lên UI học sinh (chỉ khi WF-04 vào pilot, kèm ràng buộc S-17); bất kỳ guard/logic/số nào.

### CM-09-S-3 — WF-15 b.3: "Bazơ pH ~ 11" lệch 0,5 so với preset 11,50 — V38 chạm đúng dòng này mà bỏ sót

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1641` (instructionVi b.3): `'Đối chiếu màu sắc của giấy pH với dải màu chuẩn: Đỏ cam (Axit pH 2,90), Xanh thẫm (Bazơ pH ~ 11), Vàng lục (Nước cất pH = 7).'`
- **Hành vi hiện tại:** cùng một dòng viết pH axit chính xác tới 2 chữ số (2,90) nhưng pH bazơ chỉ "~ 11", trong khi preset/guard/công thức đều là **11,50** (`:1643` công thức, `:1658` preset `11.5`, dung sai ±0,05). Lệch 0,5 = **gấp 10 lần dung sai guard** — học sinh đối chiếu số đọc 11,50 với hướng dẫn "~ 11" có thể tưởng máy sai, hoặc tưởng có 2 mẫu bazơ khác nhau. Dấu "~" làm câu này không sai hẳn về mặt logic (11,50 ≈ 11 ở mức 1 chữ số), nhưng trong cùng một câu đã viết chính xác 2,90 thì "~ 11" là thiếu nhất quán, và V38 đã chạm đúng dòng này để sửa "~ 3" → "2,90" mà không sửa "~ 11".
- **Đề xuất:** sửa "~ 11" → "~ 11,5" (1 dòng, không mở vòng riêng — gộp vào vòng nào chạm WF-15 tiếp theo, hoặc vòng doc sau; không chen trước V39/V40 vì "~" đã làm câu này không dạy sai hẳn).

### CM-09-S-4 — V41 (WF-05 bước 2) vẫn CHƯA đủ điều kiện giao vòng: không có file thiết kế

- **Vị trí:** backlog #8 (Phiên 08 §2, §1.3.7, §4); `docs/implementation/`; `ExperimentWorkflows.ts:569`, `:572–583`; `AssemblySystem.ts:1107–1108`, `:1384`.
- **Kiểm trong phiên này:** tìm file thiết kế vòng WF-05 bước 2 trong `docs/implementation/` — **không có** (chỉ có `INTL_VONG35_WF05_STEP1.md` cho bước 1 và các biên bản hội đồng nhắc tới V41; grep "thiết kế WF-05 bước 2" không trúng file thiết kế độc lập nào). Điều kiện tiên quyết Phiên 08 §1.3.7 ("phải có bản thiết kế trước khi giao vòng") **chưa thỏa**.
- **Hai điểm để lại còn nguyên như Phiên 08 mô tả (đọc lại code thật):** (1) công thức b.4 `:569` vẫn `'$K\\ \\text{dong} \\implies \\text{mach kin}$'` — "K đóng ⟹ mạch kín" là khẳng định sai (K đóng là điều kiện cần, không đủ: thiếu bóng/dây/hở mạch thì K đóng cũng không kín); (2) guard b.4 vẫn tìm `lamp` ở `:577` rồi không dùng, `return { isPassed: true, … }` ở `:582` chỉ cần khóa K đóng — mạch không có bóng vẫn pass (CM-07-S-2 còn nguyên). Backbone solver vẫn hardcode "PSU+→RHE→RES→PSU−" (`AssemblySystem.ts:1107–1108`, "Đường đi bắt buộc qua CẢ RHE lẫn RES"); `isCircuitClosed = backboneClosed && psuOn && !isShortCircuit` (`:1384`) nên với mạch WF-05 (không có RHE/RES) backbone không bao giờ kín — guard b.1 đã tự ghi nhận điều này ở comment `:514–516`.
- **Đề xuất:** giữ phán xử Phiên 08 §4 — **không giao V41 bằng "viết lại guard" suông**; parent quyết lúc tới lượt (giữ A3 ở V42 làm vòng tiếp theo hay chờ thiết kế). Thiết kế phải quyết 1 trong 2 hướng: tổng quát hóa solver (backbone chấp nhận nhánh SOC làm tải) hoặc định nghĩa kiểm mạch kín riêng cho WF-05 (đồ thị dây thực tế qua SWT/AMP/SOC) — và phải viết lại công thức b.4 `:569` trong cùng vòng.

### CM-09-S-5 — Bảng "chưa đo" 44 mục và bảng giả định lab không khớp giữa các file

- **Vị trí:** `MA_TRAN_WF_TAY.md:3`, `:53`; `INTL_VONG38_WF15.md:75–76`; biên bản Phiên 08 §6.2.
- **Hành vi hiện tại:** con số **44 mục** (42 chốt Phiên 07 + D-43 + D-44) hiện chỉ tồn tại trong biên bản Phiên 08 và nhiệm vụ phiên này. Kiểm bằng grep thật trong `docs/implementation/*.md`: **D-43 không trúng bất kỳ doc sản phẩm nào** (chỉ có trong biên bản Phiên 08 — D-43 là "kiểm bằng mắt render KaTeX trong card trên browser thật sau merge", đã được Điều hành Phiên 08 đồng ý đánh số); **D-44 chỉ trúng duy nhất doc V38 §6** (nút chọn mẫu CH₃COOH trên UI thật); header ma trận `:3` vẫn ghi "bảng 'chưa đo' 42 mục"; ma trận `:53` vẫn chỉ nhắc D-41/D-42. Tức là: người đọc ma trận (file được coi là nguồn tra cứu S-9) sẽ đếm 42, người đọc biên bản Phiên 08 sẽ đếm 43, người đọc nhiệm vụ Phiên 09 sẽ đếm 44 — ba con số cùng tồn tại, không file nào là nguồn chốt.
- **Về bảng giả định lab:** #33 (nồng độ mẫu WF-15 0,1 M) đã được ghi đúng chỗ trong doc V38 (§3 mục 8 + §6) với nhãn "còn mở — cần lab xác nhận". Nhưng **không tìm thấy file bảng tổng duy nhất** cho 32 giả định gốc + #32 + #33 trong `docs/implementation/` (grep "bảng giả định" chỉ trúng doc V35/V38 nhắc tới từng mục riêng lẻ) — con số "32 + #32 + #33" (= 34 mục, 0 mục đã xác nhận theo biên bản các phiên) hiện dựa trên biên bản, không dựa trên 1 file bảng có thể đếm lại được.
- **Đề xuất:** V39 (đã chạm ma trận) cập nhật header ma trận 42 → **44 mục** và thêm 1 dòng liệt kê D-43/D-44 (xem CM-09-S-2(b)); vòng doc sau hoặc V39 lập 1 file bảng tổng giả định lab (hoặc 1 mục cố định trong ma trận) liệt kê 1–33 để các phiên sau đếm lại được thay vì tin con số trong biên bản.

---

## 4. GHI CHÚ

### CM-09-G-1 — WF-15 sau V38: hóa học đã đúng — tính lại từ Ka, kiểm bằng grep thật

- **Tính lại (nguồn: chính solver + hằng số chuẩn):** solver dùng Ka = 1,75×10⁻⁵ (`ChemicalSolutionSolver.ts:192–196`, `[H⁺] = √(Ka·C)`). Với C = 0,1 M: xấp xỉ √(Ka·C) → [H⁺] ≈ 1,323×10⁻³ M → **pH ≈ 2,88**; giải đúng phương trình bậc hai x²/(C−x) = Ka → **pH ≈ 2,881** (sai số xấp xỉ chỉ 0,003 — không đáng kể). Với Ka chuẩn 1,8×10⁻⁵ → pH ≈ 2,87–2,88. Ka 1,75×10⁻⁵ của solver là đúng chuẩn (pKa CH₃COOH = 4,76 → Ka = 1,74×10⁻⁵). Preset **2,90 lệch 0,02–0,03** so với tính toán — **nằm trong dung sai guard ±0,05** (`ExperimentWorkflows.ts:1658`), nên preset 2,90 được chấp nhận, không cần đổi số. Đối chứng: HCl 0,1 M phân li hoàn toàn → pH = 1,00; HCl muốn pH 2,90 thì nồng độ chỉ ~1,26×10⁻³ M — nhãn cũ "Axit HCl (pH 2,90)" sai cả hai chiều (tên chất và nồng độ ẩn), V38 sửa là đúng.
- **Grep thật sau V38:** "HCl" = 0 trúng trong toàn `ExperimentWorkflows.ts`; "giấy quỳ" = 0 trúng trong toàn `ExperimentWorkflows.ts` và 0 trong `LabViewport3D.tsx`; `phHcl` = 0 trúng toàn `src/`; `phCh3cooh` = 4 trúng (2 key vi/en + 2 chỗ dùng — khớp doc V38); `'hcl'` còn lại chỉ trong solver (`ChemicalSolutionSolver.ts:95`, `:179–181` — nhánh tính pH cho HCl, vẫn cần vì solver hỗ trợ nhiều chất) + union `types.ts:405` (giữ theo phạm vi). Description `:1578` nay ghi đúng 3 preset + "CH₃COOH 0,1 M" + "giấy chỉ thị pH vạn năng"; guard b.3 `:1660` đã gán nhãn 'Axit CH₃COOH' khớp. **Không phát hiện chỗ nào trong luồng WF-15 còn nhắc HCl/giấy quỳ.**
- **Nồng độ 0,1 M vẫn là giả định lab #33, chưa xác nhận** — chuỗi "0,1 M" trước V38 chưa từng xuất hiện trong code/UI; V38 ghi vào description/instruction theo tính toán từ Ka, không phải số đo lab. Lab cần xác nhận nồng độ mẫu thật khi có dịp; tới lúc đó preset 2,90 vẫn đứng được nhờ dung sai ±0,05 (pH tính lại 2,87–2,88 với mọi Ka chuẩn).

### CM-09-G-2 — Preset NaOH 11,50 vẫn không gắn với nồng độ nào — ghi nhận, không mở rộng (CM-08-G-2 còn đúng)

NaOH 0,1 M sẽ cho pH 13,00, không phải 11,50 (11,50 tương ứng [OH⁻] ≈ 3,16×10⁻³ M). Code không hề tuyên bố nồng độ NaOH nên preset 11,50 không mâu thuẫn với câu nào trong app — nó chỉ là giá trị preset như 2,90/7,00. Không đề xuất suy ra lại toàn bộ preset; chỉ ghi nhận: trong WF-15, **chỉ CH₃COOH 0,1 M là có cơ sở tính toán**; 11,50 và 7,00 là giá trị preset chưa gắn nồng độ.

### CM-09-G-3 — Tiêu đề WF-07 b.3 `:734` vẫn chứa `$r$`, `$n$` — ca S-18 tiềm ẩn còn mở, đúng như Phiên 08 đã quyết để lại

Đã kiểm lại: `titleVi: 'Bước 3: Đọc góc khúc xạ $r$ và tính chiết suất $n$'` vẫn còn nguyên. Theo phán xử Phiên 08 §1.3.2, tiêu đề này **để lại** (không thuộc V39); vòng nào chạm card hoặc WF-07 thì xử lý. Hôm nay chưa học sinh nào thấy nguyên mã ở tiêu đề (không có `$` trong tiêu đề workflow thí điểm).

### CM-09-G-4 — Hint của mọi guard chỉ có `hintVi`, không có `hintEn` — khoảng trống i18n hệ thống, ngoài phạm vi (CM-08-G-4 còn đúng)

Grep `hintEn` trong `src/experiments/ExperimentWorkflows.ts` = 0 trúng (kiểm lại trong phiên này). Mọi hint — gồm hint WF-15 `:1600/:1605` và hint WF-04 ở CM-09-S-2 — chỉ tồn tại bằng tiếng Việt. Ghi nhận để vòng gộp KT-04+KT-05 (backlog #14) hoặc vòng i18n sau xem xét; không nhét vào V39/V40/V41.

### CM-09-G-5 — Tài liệu giáo viên mới viết cẩn trọng — không phát hiện khẳng định sai thành sự thật (CM-08-G-5 còn đúng)

Đã đọc lại `HUONG_DAN_GIAO_VIEN_TAY.md`: S-17 trình bày trung thực ở §2.3; header file ghi rõ "chưa chốt tới sau buổi đo D-23–D-28". Hai số thiết kế chưa đo — "giữ tay yên ~0,5 s" (§1) và "thả lệch quá 5 cm thì cốc rơi" (§1) — đều nằm trong file đã gắn nhãn chưa đo. Các điểm cần sửa trong file này đã liệt kê hết ở CM-09-S-2 (4 sửa cũ + 1 nhãn vòng lỗi thời mới); ngoài ra không có khẳng định nào bịa thành sự thật.

### CM-09-G-6 — Khớp GDPT 2018 / NGSS của WF-15 sau V38

WF-15 gắn `KHTN 8 · Bài 10: Thang pH và chỉ thị axit - bazơ` — đúng chương trình GDPT 2018 (KHTN 8, chủ đề axit–bazơ–pH). Sau V38, bài dạy nhất quán: mẫu axit là CH₃COOH 0,1 M (axit yếu, ví dụ chuẩn của SGK), giấy chỉ thị là giấy chỉ thị pH vạn năng (LIT-0001, cho dải màu — đúng với Bài 10 dạy so màu với thang chuẩn), máy đo pH cho số đọc. Điểm duy nhất lệch chuẩn là CM-09-S-1 (solver gọi CH₃COOH là "axit mạnh") — lệch này nằm ở tầng solver, không nằm ở nội dung bài học học sinh thấy, nhưng cần sửa trước khi bất kỳ mặt UI nào render trường phân loại (NGSS Practice 5 — dùng toán/tính toán — cũng đòi hỏi nhãn phân loại phải đúng khái niệm, không chỉ số đúng).

---

## 5. CHỈ MÌNH THẤY (phát hiện mới của phiên này, không có trong Phiên 08)

1. **Lỗi phân loại solver là lỗi đối xứng hai chiều, không phải nhãn lẻ (CM-09-S-1):** cùng một logic ngưỡng pH vừa gán axit yếu thành mạnh (CH₃COOH 0,1 M, pH 2,88 → `acid_strong`), vừa gán axit/bazơ mạnh thành yếu khi pha loãng (HCl 10⁻⁴ M, pH 4 → `acid_weak`; NaOH loãng pH 8 → `base_weak`). Hai chiều ngược nhau này chứng minh trường `phClassificationVi` đang đo **nồng độ [H⁺]**, không đo **độ mạnh của chất** — tức tên trường và nội dung trường mâu thuẫn nhau về mặt khái niệm. Test khóa của vòng solver phải bao cả hai chiều, không chỉ trường hợp CH₃COOH.
2. **Nhãn vòng lỗi thời "(N-2, V39)" trong tài liệu giáo viên (CM-09-S-2(a)):** việc chèn V39 dọn đã đổi số vòng của N-2 thành V40, nhưng tài liệu giáo viên §3 vẫn trỏ "(N-2, V39)" — drift đánh số do chính quyết định chèn vòng gây ra, chỉ phát hiện được khi đọc lại file sau khi đổi số.
3. **"Bazơ pH ~ 11" lệch 0,5 so với preset 11,50 (CM-09-S-3):** V38 chạm đúng dòng `:1641` để sửa "~ 3" → "2,90" nhưng bỏ sót "~ 11" ngay trong cùng câu — lỗi sót trong chính dòng vừa sửa, cùng mẫu với lỗi sót "thả viên bi" của V37.
4. **Không có file bảng tổng giả định lab (CM-09-S-5):** con số "32 + #32 + #33" không đếm lại được từ 1 file duy nhất; D-43 chỉ tồn tại trong biên bản Phiên 08. Cả hai bảng đếm (giả định lab, "chưa đo") hiện dựa vào trí nhớ biên bản thay vì 1 nguồn chốt — đúng loại drift mà hội đồng đã nhiều lần phải đính chính (S-3, số dòng V37, số i18n 256/260).
5. **Xác nhận độc lập: V38 không để lại drift số liệu mới.** Doc V38 §0 khớp số parent kiểm chứng (55 PASSED, 74/74, chunk 1.001.898 B); các đính chính doc V37 trong §3 đều có cơ sở grep/đọc code (đã đối chiếu mẫu: `stepHandDrop` :879, `shelfLanding` :980–985). Điểm duy nhất doc V38 chưa ghi là D-43 (xem CM-09-S-5) — D-43 được đồng ý đánh số ở Phiên 08 §6.2 nhưng doc V38 §6 chỉ liệt kê D-44.

---

## 6. BẢNG GIẢ ĐỊNH LAB & BẢNG "CHƯA ĐO" SAU V38 (CHUYÊN MÔN CHỐT)

- **Bảng giả định lab: 32 + #32 + #33 = 34 mục, 0 mục đã xác nhận.** #33 mới nhất là nồng độ mẫu WF-15 0,1 M (doc V38 §3 mục 8 + §6, "còn mở — cần lab xác nhận"). V38 không khẳng định giả định nào thành sự thật; #32 (công tắc SWT-0001, doc V35) vẫn mở. Lưu ý ở CM-09-S-5: không có file bảng tổng duy nhất để đếm lại 34 mục này.
- **Bảng "chưa đo": 42 + D-43 + D-44 = 44 mục, 0 đã đo.** D-43 (kiểm bằng mắt render KaTeX trong card trên browser thật sau merge — Phiên 08 §6.2) và D-44 (nút chọn mẫu CH₃COOH trên UI thật — doc V38 §6) đều chưa đo; nhưng 2 số này chưa được ghi vào bất kỳ file sản phẩm nào ngoài biên bản/doc V38 (xem CM-09-S-5).
- **LIT-0001 xác nhận lại:** catalog `mockCatalog.ts:4181–4186` ghi asset là giấy chỉ thị pH vạn năng (slug `giay-chi-thi-ph`); tags có từ "litmus" (`:4191`) chỉ là tag tìm kiếm, không phải tên asset — việc V38 bỏ "giấy quỳ" khỏi instruction b.3 là đúng (giấy quỳ chỉ đỏ/xanh, không cho dải màu).
