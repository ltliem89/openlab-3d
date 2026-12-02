# BÁO CÁO ĐÁNH GIÁ CHUYÊN MÔN — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 08

**Ngày đánh giá:** 2026-11-27 (buổi tối, sau Vòng 37)
**Trạng thái hệ thống lúc đánh giá (theo parent kiểm chứng độc lập ~22:10, sau V37):** tsc 0, build 0, chunk chính 1.001.898 B, battery 73/73 script exit 0, 0 FAIL, 1 SKIP (i18n N10), script V37 46/0/0, i18n 260/0/1. V37 là vòng doc + render S-18, local run copy only, chưa đẩy GitHub.
**Tài liệu đầu vào đã đọc:** điều lệ `HOI_DONG_AI_OPENLAB.md`, biên bản Phiên 07 `05-dieu-hanh-quyet-dinh.md` (đặc biệt §1.3.1 S-17, §1.3.2 CM-07-N-2, §2 backlog, §3 phạm vi V37), doc V37 `INTL_VONG37_DOC.md` (§7.1, §7.6). Mọi vị trí dưới đây đều đọc code thật tại bản sao chạy thử; số dòng là số dòng hiện tại sau V37.

---

## 1. KẾT LUẬN CHUNG

- **Không phát hiện nghiêm trọng mới.** Phạm vi V38 (WF-15) của Phiên 07 **được xác nhận là còn đúng và đủ**, với 2 bổ sung nhỏ trong cùng các dòng đã chốt (ghi rõ nồng độ 0,1 M; đổi "~3" → "2,90" ở dòng :1641 đã chạm).
- **S-17 vẫn MỞ, mức nghiêm trọng tiềm ẩn — xác nhận lại bằng code thật, không đổi trạng thái.** Ràng buộc cho vòng rubric C-20 còn đúng, và có thêm 1 căn cứ mới làm nó chặt hơn (xem CM-08-N-1).
- **Phát hiện mới quan trọng nhất:** cụm "thả viên bi" không chỉ còn sót 1 chỗ như doc V37 §7.6 ghi, mà còn **4 chỗ trong `ExperimentWorkflows.ts` + 2 bản mirror i18n**; và **chính file ma trận mới của V37 (`MA_TRAN_WF_TAY.md:18`) tái khẳng định "thả bi" và "bi tới đích"** — mâu thuẫn với đính chính S-3 mà V37 vừa ghi nhận. Đây là lỗi chữ hiển thị + tài liệu, không phải lỗi guard, nhưng cần sửa trước khi nó trở thành "sự thật" cho vòng sau.
- WF-05 bước 2 (V40) còn nguyên cả 2 điểm để lại; phạm vi V40 còn đúng, nhưng có thêm 1 điểm mới: **công thức b.4 tự nó khẳng định sai** ("K đóng ⟹ mạch kín"), và V40 vẫn chưa có bản thiết kế.
- Bảng giả định lab (32 + #32) và bảng "chưa đo" (42 mục, 0 đã đo) **không đổi sau V37**; V37 không khẳng định giả định nào thành sự thật, trừ 1 dòng ma trận nêu ở trên.

---

## 2. NGHIÊM TRỌNG

### CM-08-N-1 — S-17 vẫn MỞ: bước chưa thử = 0 điểm bất chấp sàn 50%; trường `passed` ghi mà không dùng trong tính điểm

- **Vị trí:** `src/packaging/autoGrader.ts:175–177` (số dòng theo đính chính của parent; biên bản Phiên 07 ghi ":174–177" là thừa 1 dòng), sàn 50% ở `:179–185`; trường `passed` ở `:69` (khai báo), `:137` (khởi tạo `false`), `:157` (gán `true` khi PASS).
- **Bằng chứng code thật:**
  ```ts
  // :175–177
  if (!row.attempted) {
    row.score = 0;
    continue;
  }
  // :179–183 — sàn chỉ áp khi đã thử:
  const floor = AUTO_GRADER_RUBRIC.stepFloorFraction * row.weight;
  row.score = Math.max(floor, row.weight - AUTO_GRADER_RUBRIC.failReasonDeduction * row.failReasons.length);
  ```
  Grep `passed` trong toàn file chỉ trúng đúng 3 dòng `:69/:137/:157` — không có dòng nào đọc `row.passed` để tính điểm. Số học vẫn đúng như Phiên 07: WF-04 có 3 bước, trọng số 33,33/bước; học sinh thử b.1 rồi fail 1 lý do → max(16,67; 28,33) = 28,33 (chỉ mất 5); học sinh **bỏ qua b.1 theo chính hướng dẫn V34** ("sang bước 2") → b.1 = **0, mất trọn 33,33 điểm**.
- **Đã kiểm thêm — WF-04 vẫn không phải workflow pilot nên lỗi đang ngủ:** `src/components/panels/guidePilotConfig.ts:24–33` — `PILOT_WORKFLOWS` chỉ có WF-08, WF-01, WF-12. WF-04 không có trong danh sách nên cơ chế mất 1/3 điểm chưa kích hoạt hôm nay. "Chưa kích hoạt" ≠ "đã giải quyết" — phán xử Phiên 07 §1.3.1 vẫn đứng.
- **Căn cứ mới làm ràng buộc chặt hơn (Chuyên môn phát hiện ở Phiên 08):** quy tắc "bước chưa làm = 0 điểm" không phải lỗi vô tình — nó được **ghi rõ trong header comment của chính file** (`autoGrader.ts:17–20`): "Bước chưa có log nào (chưa làm) = 0 điểm. Bước đã thử (có log PASS hoặc FAIL) áp dụng sàn 50%". Rubric này đã được user duyệt ở Vòng 24 ("các con số giữ nguyên", `AUTO_GRADER_RUBRIC.status: 'approved'`, `:52–62`). Vì vậy vòng rubric C-20 không thể chỉ "sửa code grader" — nó phải kèm **quyết định sửa đổi rubric đã duyệt** (loại bước không bao giờ pass được khỏi mẫu số, hoặc tính như đã thử với sàn 50%, hoặc đánh dấu "không tính điểm" hiển thị rõ), và quyết định đó cần parent/user xác nhận lại vì chạm quy tắc đã duyệt. Đây là điểm Điều hành cần ghi rõ khi giao vòng C-20, không để người làm vòng tự chọn 1 trong 3 phương án mà không có quyết định.
- **Đề xuất:** giữ S-17 MỞ ở mức nghiêm trọng tiềm ẩn; giữ nguyên ràng buộc bắt buộc cho vòng rubric C-20 (backlog #15) + mọi quyết định đưa WF-04 vào pilot; vòng C-20 phải có (a) quyết định sửa đổi rubric (phương án nào trong 3 phương án Phiên 07), (b) test khóa trường hợp "bỏ qua b.1 → không mất trọn 33,33", (c) áp dụng cho mọi bước fail-trung-thực trong mọi workflow pilot tương lai (CM-07-S-4 — lỗ hổng chung, không riêng WF-04 b.1).

---

## 3. NÊN SỬA

### CM-08-S-1 — "Thả viên bi" còn sót 4 chỗ trong WF-04 (không phải 1 như doc V37 §7.6 ghi) + 2 bản mirror i18n

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:455, :458, :472, :480`; mirror i18n `src/i18n/vi.ts:381` (s3f), `src/i18n/en.ts:375` (s3f, "release the ball again").
- **Bằng chứng code thật** (grep "thả viên bi|thả lại viên bi" trong file = 4 trúng):
  - `:455` hint s3b: `'Bấm Bắt đầu trên đồng hồ bấm giây rồi thả viên bi, bấm Dừng ở mốc kết thúc do em tự quy ước'`
  - `:458` hint s3c (nhánh `recordedTime <= 0`): `'Bấm lại đồng hồ bấm giây rồi thả lại viên bi'`
  - `:472` hint s3c (nhánh `!gum`): cùng chuỗi `'Bấm lại đồng hồ bấm giây rồi thả lại viên bi'` — trùng lặp nguyên văn, V37 bỏ sót cả hai
  - `:480` reason pass s3f: `'…bấm lại ngay tại chỗ: đặt lại đồng hồ rồi thả lại viên bi và bấm giờ lại…'`
  - `vi.ts:381` s3f mirror y hệt `:480`; `en.ts:375` s3f: `"…re-time on the spot: reset the stopwatch, release the ball again and time it again…"`.
- **Phán xử sư phạm:** đây **là lỗi dạy sai còn sót, mức nên sửa (không phải nghiêm trọng)**. Viên bi SPH-0001 là instance tĩnh đặt trên bàn; không có máng, không có vạch đích, Δt là thời gian bấm tay (instruction b.3 `:431` và concept `:432` đã nói đúng điều này). "Thả viên bi" kể chuyện một sự kiện không tồn tại trong app. Nặng nhất là `:480`/s3f: đó là **reason PASS** — học sinh đọc nó đúng lúc vừa được chấm đạt, tức app xác nhận câu chuyện sai ngay tại thời điểm thành công. Ngược lại, guard vẫn chấm đúng (chỉ cần Δt > 0 + có bi trên bàn), instruction `:431` đã trung thực, nên không có học sinh nào bị chặn hay bị chấm sai vì các dòng này — vì vậy không leo lên nghiêm trọng.
- **Xác nhận phần V37 đã làm đúng:** "tới đích" = 0 trúng toàn bộ `src/`; "quãng đường dài hơn" = 0 trúng; s3d/s3f đã có "(chưa kể sai số phản ứng bấm tay)" (`:480/:482`, `vi.ts:379/:381`); tiêu đề b.1 "(chưa có trong app)" đứng trước tên thiết bị (`:381`). Đính chính S-3 của parent vẫn đứng toàn bộ.
- **Đề xuất sửa (7 dòng, chỉ chữ hiển thị, không đổi guard/số/logic):**
  - `:455` → `'Bấm Bắt đầu trên đồng hồ bấm giây rồi bấm Dừng ở mốc kết thúc do em tự quy ước'`
  - `:458`, `:472` → `'Bấm lại đồng hồ bấm giây'` (hoặc `'Đặt lại đồng hồ rồi bấm giờ lại'`)
  - `:480` + `vi.ts:381` → `'…bấm lại ngay tại chỗ: đặt lại đồng hồ rồi bấm giờ lại…'`
  - `en.ts:375` → `"…re-time on the spot: reset the stopwatch and time it again…"` (giữ nguyên params `{p0}/{p1}/{p2}` để parity i18n không vỡ)
  - Kiểm định: grep `"thả viên bi|thả lại viên bi|tới đích|release the ball"` = 0 trong khối WF-04 + ma trận; `verify-i18n` xanh; script V34 hồi quy xanh.
- **Gộp vào V38 hay vòng riêng — phán xử của Chuyên môn: ĐỂ VÒNG RIÊNG NGAY SAU V38, không gộp.** Lý do: (1) phạm vi thật là **7 dòng, không phải 1 dòng** như nhiệm vụ mô tả — gộp vào V38 (~14 dòng) sẽ gần như tăng gấp rưỡi V38 và trộn 2 workflow + 1 file doc vào 1 vòng, vi phạm "1 mục/vòng" theo đúng chữ; tiền lệ gộp (V36 KT-02+S-4, V37 doc+S-18+chữ WF-04) đều là cùng 1 hàm / cùng 1 ngoại lệ đã được parent chấp thuận trước, không phải tiền lệ để gộp 2 workflow khác nhau; (2) lỗi này không chặn học sinh (guard/instruction đã đúng), trì hoãn 1 vòng là an toàn; (3) gói 7 dòng này vừa đúng mẫu "vòng chữ" mà V37 đã làm với ngân sách 6 dòng — xứng đáng 1 micro-round riêng với script khóa của nó. **Nếu parent vẫn muốn gộp** thì đó phải là ngoại lệ ghi rõ trong biên bản (như V37), với phạm vi đóng băng đúng 7 dòng trên + verify khóa cả 2 workflow; Chuyên môn không phản đối phương án này, nhưng không khuyến nghị.

### CM-08-S-2 — File ma trận mới của V37 tái khẳng định "thả bi" và "bi tới đích" (drift mới do chính V37 tạo)

- **Vị trí:** `docs/implementation/MA_TRAN_WF_TAY.md:18` (dòng WF-04 b.3).
- **Bằng chứng:** `"Thả viên bi bằng tay (cầm bi rồi buông) nằm trong khả năng tay đã có, nhưng \"bấm Dừng đúng lúc bi tới đích\" lại là nút bấm như b.2."` — hai khẳng định sai trong 1 câu: (a) "bi tới đích" là cụm mà doc V37 §7.1/§7.6 vừa xác lập là **không tồn tại** (0 trúng trong `src/`, không có vạch đích); (b) "thả viên bi … nằm trong khả năng tay" gợi ý thả bi là một thao tác có ý nghĩa của b.3, trong khi b.3 chỉ là bấm giờ bằng tay, viên bi chỉ cần đặt trên bàn (`:431`). Ngay tiêu đề dòng `"b.3 Thả bi + bấm giờ"` cũng còn dùng tên cũ, trong khi title b.3 đã được V37 đổi thành "Bấm giờ bằng tay…".
- **Đề xuất sửa (1 dòng, gộp vào micro-round WF-04 ở CM-08-S-1, không tách vòng):** viết lại dòng b.3 thành: `"Bấm giờ bằng tay (đặt bi lên bàn, tự quy ước mốc rồi bấm Bắt đầu/Dừng) — chưa rà; bấm nút trên đồng hồ chưa có đường tay (như b.2). Không có máng/vạch đích nên không có thao tác 'thả bi tới đích'."` Kiểm định: grep "tới đích" = 0 trong toàn bộ `docs/implementation/MA_TRAN_WF_TAY.md` và `HUONG_DAN_GIAO_VIEN_TAY.md` sau sửa.

### CM-08-S-3 — V38: nồng độ 0,1 M chưa từng xuất hiện trong code/UI — pH 2,90 chỉ đúng với giả định này; và :1641 còn "~3" sau khi đổi công thức

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1578` (description), `:1641` (instruction b.3), `:1643` (công thức).
- **Tính lại (nguồn: chính solver + hằng số chuẩn):** solver dùng Ka = 1,75×10⁻⁵ (`src/scientific-solvers/ChemicalSolutionSolver.ts:192–196`, `[H⁺] = √(Ka·C)`). Với C = 0,1 M: [H⁺] ≈ 1,32×10⁻³ M → **pH ≈ 2,88** (xấp xỉ √(Ka·C)); giải đúng phương trình bậc hai x²/(C−x) = Ka → **pH ≈ 2,88**. Với Ka chuẩn thường dùng 1,8×10⁻⁵ (SGK KHTN 8 / bảng hằng số chuẩn): pH ≈ 2,87–2,88. Preset **2,90 lệch 0,02–0,03** so với tính toán — **nằm trong dung sai guard ±0,05** (`:1658`, `presets.find(p => |v−p| ≤ 0,05)`), nên preset 2,90 được chấp nhận, không cần đổi số. Đối chứng: HCl 0,1 M là axit mạnh phân li hoàn toàn → pH = 1,00; HCl muốn có pH 2,90 thì nồng độ chỉ ~1,26×10⁻³ M — nhãn "Axit HCl (pH 2,90)" hiện tại sai về mặt hóa học ở cả hai chiều (tên chất và nồng độ ẩn), đúng như Phiên 07 kết luận.
- **Vấn đề:** chuỗi "0,1 M" **không xuất hiện ở bất cứ đâu trong `src/`** — chỉ xuất hiện trong biên bản hội đồng các phiên trước ("b.1 → CH₃COOH 0,1 M"). Nếu V38 chỉ đổi tên chất mà không ghi nồng độ, pH 2,90 vẫn là số treo không nguồn. **Đề xuất (không thêm dòng mới, chỉ viết trong các dòng đã chốt):** description `:1578` viết lại thành `'Xác định môi trường axit, bazơ và trung tính của 3 mẫu dung dịch (axit axetic CH₃COOH 0,1 M, nước cất, kiềm NaOH) bằng giấy chỉ thị pH vạn năng và bút đo pH.'` — vừa bỏ "giấm ăn, nước chanh, nước xà phòng" (hứa mà không có preset), vừa bỏ "giấy quỳ", vừa ghi rõ nồng độ làm cơ sở cho pH 2,90; đồng thời ghi "nồng độ mẫu 0,1 M" vào bảng giả định lab như **giả định mới (cần lab xác nhận)** trong mục doc của V38. Instruction b.1 `:1586` viết `'1 ống Axit CH₃COOH 0,1 M (pH 2,90)'`.
- **Bổ sung trong cùng dòng đã chạm:** `:1641` sau khi bỏ "giấy quỳ" thì đổi luôn `"Đỏ cam (Axit pH ~ 3)"` → `"Đỏ cam (Axit pH 2,90)"` — cùng 1 dòng, không tốn thêm dòng, để instruction b.3 khớp công thức `:1643` sau khi đổi 3,0 → 2,90 (nếu giữ "~3" thì vẫn đúng ở mức xấp xỉ 1 chữ số, nhưng đã chạm dòng này thì nên viết chính xác).

### CM-08-S-4 — WF-05 bước 2 (V40): công thức b.4 tự khẳng định sai; solver backbone hardcode RHE+RES khiến V40 vẫn cần thiết kế trước

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:569` (công thức b.4), `:572–583` (guard b.4), `:535–543` (guard b.2); `src/three-runtime/AssemblySystem.ts:1107–1108` (backbone solver).
- **Bằng chứng còn nguyên:**
  - Guard b.4: `const lamp = instances.find(...)` ở `:577`, sau đó `lamp` **không bao giờ được dùng**; `return { isPassed: true, … }` ở `:582` chỉ cần khóa K đóng (`isClosed === true`, `:580–581`). Mạch không có bóng vẫn pass b.4 — CM-07-S-2 xác nhận lại đúng.
  - **Điểm mới Phiên 08:** công thức b.4 `:569` là `'$K\\ \\text{dong} \\implies \\text{mach kin}$'` — tức "K đóng ⟹ mạch kín". Đây là khẳng định sai về mặt logic/vật lý: K đóng là điều kiện cần, không phải đủ (thiếu bóng, thiếu dây, hở mạch thì K đóng cũng không kín). V40 không được chỉ sửa hint/instruction mà **phải viết lại cả công thức này** (vd. "K đóng + đủ bóng/dây ⟹ mạch kín" hoặc công thức Ôm cho tải khi mạch kín thật).
  - Solver: `AssemblySystem.ts:1107–1108` comment `"Backbone kín: PSU+→RHE→RES→PSU− liên thông qua dây. Đường đi bắt buộc qua CẢ RHE lẫn RES"`. WF-05 không có RHE/RES trong bất kỳ bước nào (chỉ PSU, SWT, AMP, SOC, VOL) — backbone này **không bao giờ kín đối với mạch WF-05**. Chính guard b.1 đã ghi nhận điều này ở comment `:514–516`: "mạch WF-05 không có RHE/RES nên wiredCircuit.isClosed luôn false, không được dùng để chấm khóa K". V40 vì vậy không thể chỉ "viết lại guard theo solver" — phải quyết thiết kế trước: hoặc tổng quát hóa solver (backbone chấp nhận nhánh SOC làm tải), hoặc định nghĩa kiểm mạch kín riêng cho WF-05 (đồ thị dây thực tế qua SWT/AMP/SOC).
- **Đề xuất:** phạm vi V40 ở Phiên 07 §2 #8 còn đúng (CM-07-S-2 b.4 kiểm có bóng + `if (!lamp)` + test; CM-07-S-1 hint s4b + instruction b.4 + công thức b.2/b.3/b.4 gồm reason fail s4b "mạch chưa kín" khi chưa có dây; UD-07-S-5 câu chỉ chỗ nút quick-action trong hint b.1/b.4 — nút này có thật, `LabViewport3D.tsx:16193–16215`, `onQuickLabAction('toggle-switch', …)`, ghi `isClosed` trường khóa K), **cộng thêm**: viết lại công thức b.4 `:569` (đã nằm trong "công thức b.2/b.3/b.4" nên không thêm dòng mới ngoài phạm vi), và **bắt buộc có bản thiết kế V40 trước khi giao vòng** (hiện chưa thấy file thiết kế V40 trong `docs/implementation/` — chỉ có quyết định backlog). Không giao V40 như vòng "viết lại guard" không có thiết kế.

---

## 4. GHI CHÚ

### CM-08-G-1 — Đếm lại phạm vi V38: 14 dòng chạm, không phải "~12" — vẫn "rất nhỏ", không đổi bản chất

Đếm theo cách đếm dòng chạm thực tế: `ExperimentWorkflows.ts` 6 dòng (`:1578, :1586, :1600, :1605, :1641, :1643`) + `LabViewport3D.tsx` 3 dòng (`:16077, :16078, :16083`) + `vi.ts` 2 dòng (xóa `phHcl` + thêm `phCh3cooh`) + `en.ts` 2 dòng + `types.ts:405` 1 dòng = **14 dòng**. Phiên 07 ghi "~12 dòng" vì đếm "đổi key" là 1 việc/file. Chênh lệch 2 dòng là do cách đếm, không phải phạm vi phình — V38 vẫn là vòng rất nhỏ. Ghi rõ con số 14 để người làm vòng không bất ngờ.

### CM-08-G-2 — Preset NaOH 11,50 cũng không gắn với nồng độ nào — ghi nhận, KHÔNG đưa vào V38

NaOH 0,1 M sẽ cho pH 13,00, không phải 11,50 (11,50 tương ứng [OH⁻] ≈ 3,2×10⁻³ M). Tuy nhiên code không hề tuyên bố nồng độ NaOH, nên preset 11,50 không mâu thuẫn với bất cứ câu nào trong app — nó chỉ là giá trị preset như 2,90/7,00. Không mở rộng V38 sang việc suy ra lại toàn bộ preset; chỉ ghi nhận để hồ sơ trung thực: trong WF-15, **chỉ CH₃COOH 0,1 M là có cơ sở tính toán**; 11,50 và 7,00 là giá trị preset chưa gắn nồng độ.

### CM-08-G-3 — Drift nhỏ còn lại trong doc V37 §9.3 (đã biết, chưa sửa)

Doc V37 §9.3 viết "Cap 6 dòng chữ WF-04 — thực tế 12 file-dòng (xem §7.1)" trong khi §7.1 ghi sửa mới thật là 3 dòng (titleVi/titleEn/suggestedAction b.3) và không có bảng phân tích nào ra con số 12. Mâu thuẫn này đã được ghi trong MEMORY.md; Phiên 08 xác nhận nó vẫn còn đó. Không ảnh hưởng code; Điều hành ghi nhận để vòng doc sau làm rõ hoặc bỏ con số 12.

### CM-08-G-4 — Hint của mọi guard chỉ có `hintVi`, không có `hintEn` — khoảng trống i18n hệ thống, ngoài phạm vi V38

Grep `hintEn` trong `src/experiments/ExperimentWorkflows.ts` = 0 trúng. Mọi hint (gồm s3b/s3c ở CM-08-S-1 và hint WF-15 ở `:1600/:1605`) chỉ tồn tại bằng tiếng Việt. Đây là khoảng trống hệ thống (học sinh chế độ en thấy hint tiếng Việt hoặc không thấy hint), không phải lỗi của riêng WF-04/WF-15, và không nên nhét vào V38. Ghi nhận để vòng gộp KT-04+KT-05 (backlog #14) hoặc vòng i18n sau xem xét.

### CM-08-G-5 — Tài liệu giáo viên mới (HUONG_DAN_GIAO_VIEN_TAY.md) viết cẩn trọng — không phát hiện khẳng định sai thành sự thật

Đã đọc toàn file: S-17 được trình bày trung thực ở §2.3 ("điểm bước 1 tính thế nào thì chờ xác nhận — giáo viên đừng hứa trước"; nêu rõ mất 1/3 điểm nếu chấm theo rubric hiện tại); header file ghi rõ "chưa chốt tới sau buổi đo D-23–D-28", "thời gian 2 phút là ước tính, chưa đo". Hai số thiết kế chưa đo — "giữ tay yên ~0,5 s" (§1) và "thả lệch quá 5 cm thì cốc rơi" (§1, ngưỡng snap V31) — đều nằm trong file đã gắn nhãn chưa đo, nên chỉ ghi chú, không yêu cầu sửa. Không có giả định nào trong file này bị khẳng định thành sự thật.

### CM-08-G-6 — Solver `reasonVi` còn nhắc "giấy quỳ" — ghi nhận, không đưa vào V38

`src/scientific-solvers/ChemicalSolutionSolver.ts:275`: `reasonVi` mẫu dung dịch viết "giấy quỳ chuyển màu Đỏ/Xanh/Tím". Về mặt hóa học câu này **không sai** (giấy quỳ tím đúng là đỏ trong axit, xanh trong bazơ) — nó nói về giấy quỳ như một khái niệm, khác với asset LIT-0001 là **giấy chỉ thị pH vạn năng** (`mockCatalog.ts:4182–4186`, tên vi "Giấy chỉ thị pH vạn năng"). Chỉ ghi chú để phân biệt hai loại giấy; chưa rõ `reasonVi` của solver có hiện cho học sinh trong luồng WF-15 không, nên không đưa vào phạm vi V38. Vòng V38 nên kiểm bằng test rằng không còn chuỗi "giấy quỳ" trong **luồng hiển thị WF-15** (workflow + nút chọn mẫu), không cần chạm solver.

---

## 5. BẢNG GIẢ ĐỊNH LAB & BẢNG "CHƯA ĐO" SAU V37

- **Bảng giả định lab: 32 + #32, không đổi.** Giả định mới nhất vẫn là #32 (công tắc SWT-0001: kích thước 80×50×35 mm, khối lượng 120 g, kiểu cần gạt, điện trở tiếp xúc, dòng định mức — `INTL_VONG35_WF05_STEP1.md:20, :175`, mọi số ghi `status: 'reported'`, "cần phòng lab xác nhận"). V37 là vòng doc-only, không thêm giá trị catalog nào, không thêm/bớt mục nào. **Đề xuất thêm duy nhất:** V38 ghi "nồng độ mẫu CH₃COOH 0,1 M" làm giả định mới trong mục doc của V38 (xem CM-08-S-3) — do V38 là vòng code, việc ghi vào bảng là phần doc đi kèm, không phải mục giả định phát sinh từ V37.
- **Bảng "chưa đo": 42 mục, 0 đã đo, không đổi.** Không có D-43 nào được thêm trong V37 (`MA_TRAN_WF_TAY.md:53` và doc V37 §4 vẫn chỉ nhắc D-41/D-42 chưa đo; grep "D-43|D-44" trong 3 file mới của V37 = 0 trúng). Các file mới của V37 không khẳng định giả định nào thành sự thật, **ngoại trừ 1 dòng ma trận ở CM-08-S-2** ("thả bi"/"tới đích") — đó là khẳng định sai về thao tác WF-04, không phải khẳng định một số đo.
- **LIT-0001 xác nhận lại:** catalog `mockCatalog.ts:4181–4186` ghi asset là giấy chỉ thị pH vạn năng (slug `giay-chi-thi-ph`); tags có từ "litmus" (`:4191`) chỉ là tag tìm kiếm, không phải tên asset — việc V38 bỏ "giấy quỳ" khỏi instruction b.3 là đúng (giấy quỳ chỉ đỏ/xanh, không cho dải màu; LIT-0001 cho dải màu qua `getUniversalIndicatorHex`).

---

## 6. XÁC NHẬN PHẠM VI V38 (ĐỂ PARENT QUYẾT)

**Chuyên môn XÁC NHẬN phạm vi V38 như sau (địa chỉ đã kiểm lại sau V37 — không dòng nào trôi so với Phiên 07):**

| # | Vị trí (hiện tại) | Sửa |
|---|---|---|
| 1 | `src/experiments/ExperimentWorkflows.ts:1578` | descriptionVi: chỉ hứa 3 preset, ghi rõ CH₃COOH 0,1 M, bỏ "giấm ăn, nước chanh, nước xà phòng" + "giấy quỳ" |
| 2 | `:1586` | instructionVi b.1: "Axit HCl (pH 2,90)" → "Axit CH₃COOH 0,1 M (pH 2,90)" |
| 3 | `:1600` | hintVi s1b: "Axit HCl" → "Axit CH₃COOH" |
| 4 | `:1605` | hintVi s1c: "Axit HCl" → "Axit CH₃COOH" |
| 5 | `:1641` | instructionVi b.3: bỏ "giấy quỳ /" + "Axit pH ~ 3" → "Axit pH 2,90" |
| 6 | `:1643` | mathFormulaLatex b.3: 3.0 → 2,90 |
| 7 | `src/three-runtime/LabViewport3D.tsx:16077` | `sampleKind: 'hcl'` → `'ch3cooh'` (giữ `samplePh: 2.9`) |
| 8 | `:16078` | log: `t('vp.u.phHcl')` → `t('vp.u.phCh3cooh')` |
| 9 | `:16083` | nhãn nút: `t('vp.u.phHcl')` → `t('vp.u.phCh3cooh')` |
| 10 | `src/i18n/vi.ts:1609` | Xóa `phHcl: 'Axit HCl (pH 2,90)'`, thêm `phCh3cooh: 'Axit CH₃COOH 0,1 M (pH 2,90)'` |
| 11 | `src/i18n/en.ts:1604` | Xóa `phHcl: 'HCl acid (pH 2.90)'`, thêm `phCh3cooh: 'Acetic acid CH₃COOH 0.1 M (pH 2.90)'` |
| 12 | `src/domain/types.ts:405` | Union thêm `'ch3cooh'` (giữ `'hcl'` — solver vẫn hỗ trợ, không còn nơi nào gán `'hcl'` sau V38) |

**Kiểm chứng kèm theo xác nhận:**
- Key `phHcl` còn tồn tại **đúng 4 trúng**: `vi.ts:1609`, `en.ts:1604`, `LabViewport3D.tsx:16078` (log), `:16083` (nhãn nút). Đính chính Phiên 06 ("không thấy") tiếp tục đứng là sai.
- `phCh3cooh` vẫn **0 trúng** toàn `src/`.
- Grep `'hcl'` toàn `src/` (ngoài solver): chỉ còn `types.ts:405` + `LabViewport3D.tsx:16077` — không còn chỗ dùng `'hcl'` nào khác mà Phiên 07 chưa liệt kê. Solver đã hỗ trợ `'ch3cooh'` sẵn (Ka = 1,75×10⁻⁵, `:192–196`; union solver `:37` đã có `'ch3cooh'`), App reconcile chỉ đọc `samplePh` số (`App.tsx:2416–2417`), module PHM đã ghi "Axit CH₃COOH (pH 2.90)" (`may-do-ph-hien-so.html:106, :461`) — nên sau V38, b.1 và b.3 lần đầu nhất quán với nhau.
- **Không sửa trong V38:** preset 2,90; registry (địa chỉ `:1992/:2347` của Phiên 07 đã lỗi thời — không còn dòng nào như vậy trong file hiện tại, không có registry WF-15 riêng cần chạm); solver (Ka/công thức đã đúng); logic guard b.1/b.3; xóa key `phHcl` chỉ khi grep sau đổi = 0 (verify-i18n làm chứng).
- **Kiểm định đề xuất cho V38:** script verify mới assert nút ống nghiệm hiện "CH₃COOH" (không còn chuỗi "HCl" trong luồng WF-15), `sampleKind === 'ch3cooh'`, guard b.1/b.3 pass với preset 2,90, solver pH ≈ 2,88 trong dung sai ±0,05, `verify-i18n` xanh, grep `"giấy quỳ"` = 0 trong luồng hiển thị WF-15.

**Về hint s3b "thả viên bi" (CM-08-S-1/S-2): KHÔNG gộp vào V38.** Phạm vi thật là 7 dòng (4 dòng `ExperimentWorkflows.ts` + `vi.ts:381` + `en.ts:375` + `MA_TRAN_WF_TAY.md:18`), chỉ chữ hiển thị, không đổi guard/số/logic. Đề xuất **micro-round riêng ngay sau V38** với script khóa grep `"thả viên bi|thả lại viên bi|tới đích|release the ball"` = 0 trong khối WF-04 + ma trận. Gộp vào V38 sẽ vi phạm "1 mục/vòng" theo đúng chữ (2 workflow + 1 file doc trong 1 vòng); nếu parent muốn gộp thì cần ghi rõ ngoại lệ trong biên bản như tiền lệ V37.

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)"** — S-17 vẫn mở ở mức nghiêm trọng tiềm ẩn; V38/V39/V40 và các mục backlog sau vẫn còn.
