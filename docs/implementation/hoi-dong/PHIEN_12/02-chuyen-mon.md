# BÁO CÁO ĐÁNH GIÁ CHUYÊN MÔN — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 12

**Ngày đánh giá:** 2026-11-28 (sau Vòng 41)
**Người lập:** AI Chuyên môn (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.2)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc đánh giá + phương pháp

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–41 + Iron Man GĐ1–GĐ5, local only, chưa đẩy GitHub.
- Vòng 41 (A3 — không xoay vật con đang gắn khi đang cầm) **CHỐT KIỂM CHỨNG XONG**, parent kiểm chứng độc lập 02:33–02:46 ngày 2026-11-28: script V41 **49 PASSED / 0 FAILED / 0 SKIPPED**, tsc 0, build 0, chunk chính **1.002.126 B**, battery parent **77/77 script exit 0, 0 FAIL**, i18n **260/0/1**, V40 sau sửa §6: **78/0**, V39: **62/0**.
- Số mới (parent xác nhận Phiên 11 §7.1): A3 = V41 (đã xong); WF-05 bước 2 → V42; solver → V43; PHM → V44.
- **Phương pháp:** đọc trực tiếp code + doc thật tại bản sao chạy thử, đối chiếu từng mốc bằng đọc file (không sao chép số dòng từ biên bản phiên trước mà chưa đối chiếu). Đã đọc: `src/scientific-solvers/ChemicalSolutionSolver.ts` (toàn file), `src/packaging/autoGrader.ts:118–224`, `src/hand-tracking/handMath.ts:1495–1555`, `src/hand-tracking/handSession.ts:780–860`, `src/experiments/ExperimentWorkflows.ts:380–485` (WF-04), `:489–585` (WF-05), `:1636–1665` (WF-15 b.3), `src/three-runtime/AssemblySystem.ts:1107–1115, :1180–1236`, `src/App.tsx:2042–2070, :2293–2307`, `docs/implementation/INTL_VONG41_A3.md` (toàn văn), `docs/implementation/WORKFLOW_CATALOG_MAP.md:55–62, :150–185`, `docs/implementation/MA_TRAN_WF_TAY.md:20–30, :58, :108`, `scripts/verify-vong38-wf15.ts:40–145`, tài liệu giáo viên `HUONG_DAN_GIAO_VIEN_TAY.md:28, :36–37`, báo cáo Chuyên môn Phiên 11. Mọi số hóa học dưới đây đều tính lại bằng `python3` (xem số liệu ở từng mục); mọi số liệu không tính được đều ghi rõ "giả định — cần xác nhận". Không sửa code/doc/script; không git/push/merge; không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
- **Kết luận chung:** V41 triển khai đúng phạm vi đã chốt; về mặt vật lý/sư phạm, hành vi "không xoay vật con đang gắn" là đúng (xem §3), chỉ còn thiếu phản hồi cho học sinh khi thao tác bị chặn im lặng (CM-12-S-2). Đặc tả solver V43 **về cơ bản đã đủ để giao** — mọi mốc địa chỉ và mọi số pH trong 7 test khóa đều đối chiếu đúng với code thật — nhưng còn **1 điểm thiếu trong đặc tả** cần vá trước khi giao: ngữ nghĩa nồng độ của nhánh `'vinegar'` (CM-12-S-1). WF-05 bước 2 (V42) **vẫn chưa đủ điều kiện giao**: không có file thiết kế, và cả 3 câu hỏi backbone vẫn chưa được trả lời (CM-12-S-3). S-17 vẫn MỞ, không thay đổi (CM-12-N-1).

**Bảng tổng hợp phát hiện Phiên 12 (Chuyên môn): 1 nghiêm trọng (kế thừa S-17) / 5 nên sửa / 9 ghi chú.**

| Mức | Mã | Tóm tắt |
|---|---|---|
| Nghiêm trọng | CM-12-N-1 | S-17 vẫn MỞ (kế thừa CM-11-N-1) — số học đã đính chính ở Phiên 11 vẫn đúng y nguyên: (b) còn chênh 11,67; (a) phải chia lại trọng số 100/2 |
| Nên sửa | CM-12-S-1 | Đặc tả solver V43 thiếu 1 điểm: nhánh `'vinegar'` chưa chốt ngữ nghĩa nồng độ (0,1 M mặc định ≠ giấm chai thật ~0,83 M, pH 2,88 ≠ 2,42) |
| Nên sửa | CM-12-S-2 | V41 chặn xoay im lặng: `handSession.ts:801` trả effects rỗng khi đang cầm vật con — học sinh có thể tưởng tay hỏng; chưa có gợi ý nào giải thích |
| Nên sửa | CM-12-S-3 | V42 (WF-05 b2) CHƯA đủ điều kiện giao: vẫn không có file thiết kế; 3 câu backbone chưa trả lời; công thức b.4 :569 sai hướng; guard b.4 tìm `lamp` :577 rồi không dùng |
| Nên sửa | CM-12-S-4 | Catalog map: 6 hàng chi tiết (:162/:163/:174/:175/:176/:177) vẫn ghi theo guard cũ, mâu thuẫn dòng tổng kết :59 đã sửa ở V40 |
| Nên sửa | CM-12-S-5 | WF-15 b.3 "~ 11" vẫn lệch 0,5 so với preset 11,50 (kế thừa CM-11-S-4) |
| Ghi chú | CM-12-G-1…G-9 | Xem §5–§6 |

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)"** — S-17 vẫn mở; V42/V43 và các mục backlog sau vẫn còn.

---

## 1. NGHIÊM TRỌNG

### CM-12-N-1 — S-17 vẫn MỞ: bước chưa thử = 0 điểm bất chấp sàn 50%; trường `passed` ghi mà không dùng; học sinh làm theo hướng dẫn bị phạt nặng hơn học sinh thử rồi fail (kế thừa CM-11-N-1, xác nhận lại độc lập — không thay đổi sau V41)

- **Vị trí:** `src/packaging/autoGrader.ts:175–177` (bước chưa thử → 0 điểm), sàn 50% ở `:179–185`; tổng điểm = tổng điểm từng bước ở `:218`; trọng số bước `w = 100/n` ở `:129`; trường `passed` ở `:69` (khai báo), `:137` (khởi tạo `false`), `:157` (gán `true` khi PASS); header comment ghi rõ quy tắc ở `:12–23`; rubric đã duyệt `AUTO_GRADER_RUBRIC.status: 'approved'`, `:48–60`. V41 không chạm file này (bảng file doc V41 không có `autoGrader.ts`) nên cơ chế y nguyên Phiên 11.
- **Bằng chứng code thật (đọc lại trong phiên này, khớp đúng số dòng Phiên 11):**
  ```ts
  // :175–177
  if (!row.attempted) {
    row.score = 0;
    continue;
  }
  // :218 — tổng điểm là tổng điểm từng bước, không có chia lại mẫu số:
  const stepsSum = perStep.reduce((acc, r) => acc + r.score, 0);
  ```
  Grep `passed` trong toàn file vẫn chỉ trúng đúng 3 dòng `:69/:137/:157` — không có dòng nào đọc `row.passed` để tính điểm.
- **Tính lại tay (khớp Phiên 11, kể cả 2 đính chính):** WF-04 có 3 bước, trọng số bước w = 100/3 = **33,33**; sàn 50% = **16,67**; 1 lý do FAIL trừ 5 điểm.
  - Học sinh A làm **đúng theo hướng dẫn trong app** ("Bỏ qua bước này — sang bước 2", `ExperimentWorkflows.ts:389`) và theo tài liệu giáo viên §2.3: không bao giờ kích hoạt guard b.1 → không có log nào cho b.1 → `attempted = false` → b.1 = **0 điểm, mất trọn 33,33**.
  - Học sinh B tò mò bấm kiểm tra b.1 một lần: guard fail trung thực (`guard.wf04.s1a`, `:397`) → 1 log FAIL → `attempted = true`, 1 lý do FAIL → max(16,67; 33,33 − 5) = **28,33 điểm, chỉ mất 5**.
  - Chênh lệch A–B = **28,33 điểm** cho cùng một kết cục sư phạm (b.1 không làm được).
  - **Phương án (b)** (bước chưa thử hưởng sàn 50%) cho A = 16,67, B = 28,33 — **khoảng chênh còn lại là 28,33 − 16,67 = 11,67 điểm**, không phải 16,67 (đính chính Phiên 11, vẫn đúng).
  - **Phương án (a)** (loại bước không bao giờ pass được khỏi mẫu số) chỉ xóa hẳn hình phạt oan **nếu chia lại trọng số 100/2 = 50 điểm/bước** cho 2 bước còn lại — vì tổng điểm = tổng điểm từng bước (`:218`), chỉ "bỏ bước khỏi tử số" mà không chia lại mẫu số thì trần WF-04 chỉ còn 66,67. Vòng C-20 phải khóa cả hai vế.
- **Phạm vi ảnh hưởng thật (không đổi sau V41):** WF-04 b.1 (`WF04-STEP-01`, guard `:390–399`, comment "không bao giờ pass trong app hiện tại" ở `:394`) vẫn là bước duy nhất trong toàn bộ 15 workflow không bao giờ pass được bằng bất kỳ thao tác nào; WF-04 không phải pilot nên lỗi **vẫn đang ngủ** — nhưng cơ chế mất 1/3 điểm đã nằm sẵn trong code và kích hoạt ngay ngày WF-04 vào pilot.
- **Ràng buộc cho vòng rubric C-20 (giữ nguyên):** vòng C-20 phải kèm **quyết định sửa đổi rubric đã duyệt** (1 trong 3 phương án Phiên 07) — parent nghiêng (a)+(c), **quyết cuối cần user xác nhận** trước vòng C-20, vì rubric đã được user duyệt ở Vòng 24. Hội đồng **KHÔNG quyết rubric ở phiên này**. Tài liệu giáo viên §2.3 sau V41 vẫn trình bày trung thực điểm này ("cách tính này đang chờ xác nhận trước khi WF-04 vào pilot", `:28`) nên không có giáo viên/học sinh nào đang bị hứa sai hôm nay.

---

## 2. NÊN SỬA

### CM-12-S-1 — Đặc tả solver V43 thiếu 1 điểm cần vá trước khi giao: nhánh `'vinegar'` chưa chốt ngữ nghĩa nồng độ (0,1 M mặc định ≠ giấm chai thật)

- **Vị trí:** `src/scientific-solvers/ChemicalSolutionSolver.ts:190–196` (nhánh chung `ch3cooh`/`vinegar`), `:37` (union `sampleKind` — nơi V43 thêm `'vinegar'`).
- **Hành vi hiện tại (đọc code thật):**
  ```ts
  // :190–196
  case 'ch3cooh':
  case 'vinegar': {
    const cM = Math.max(1e-5, Number(state.concentrationM ?? 0.10));
    const Ka = 1.75e-5;
    hydrogenIonM = Math.sqrt(Ka * cM);
  ```
  Nhánh `'vinegar'` hôm nay không có nồng độ riêng: nếu không truyền `concentrationM`, nó mặc định **0,10 M** → pH ≈ **2,88** (tính lại: √(1,75×10⁻⁵ · 0,10) ≈ 1,32×10⁻³ M → pH ≈ 2,88; nghiệm bậc hai đúng 2,881 — xem CM-12-G-1).
- **Hành vi đúng / vấn đề:** giấm ăn chai thường ~5% axit axetic, tức ~**0,83 M** → pH ≈ **2,42** (tính lại: √(1,75×10⁻⁵ · 0,83) ≈ 3,80×10⁻³ M → pH ≈ 2,42; nghiệm bậc hai đúng 2,420). Đặc tả V43 hiện chỉ nói "thêm `'vinegar'` vào union `:37` + gán `acid_weak`" mà không chốt `'vinegar'` là giấm pha loãng 0,1 M hay giấm chai thường. Nếu người triển khai chỉ thêm vào union và map nhãn, hệ thống sẽ âm thầm gọi một dung dịch pH 2,88 là "giấm" — học sinh nào đo giấm thật ở nhà (pH ~2,4) rồi đối chiếu với app sẽ thấy lệch 0,46 đơn vị pH, tức **gấp ~9 lần dung sai guard WF-15 (±0,05)**. Đây là đúng loại "số không có nguồn, không ghi rõ là giả định" mà tiêu chí scientific honesty cấm.
- **Đề xuất:** trước khi giao V43, vá đặc tả thêm 1 dòng chốt ngữ nghĩa, chọn 1 trong 2 (không làm cả hai): (i) ghi rõ trong doc V43 rằng `'vinegar'` = **giấm pha loãng 0,1 M** (pH 2,88), không phải giấm chai thường, kèm test khóa assert pH 2,88; hoặc (ii) tách nhánh `'vinegar'` có nồng độ mặc định riêng 0,83 M (pH 2,42) với test khóa tương ứng. Dù chọn hướng nào cũng ghi nhãn "giả định — cần xác nhận" cho nồng độ đó (xem CM-12-G-2). Không đổi công thức tính pH, không đổi guard WF-15.
- **Phần còn lại của đặc tả — đã đủ (đối chiếu từng mốc bằng đọc file thật, xem CM-12-G-1):** union `sampleKind` ở `:37` (không phải `:41` — `:41` là union `phClassificationVi`, đính chính Phiên 11 vẫn đúng); khối phân loại là **if/else :220–235** (khai báo `let` ở `:217`; `if` ở `:220`, các `else if` ở `:223/:226/:229`, `else` ở `:232–234`, đóng khối ở `:235`); đường override **:173–176** (`hydrogenIonM` ưu tiên trước `:173–174`, `phSetting` sau `:175–176`); kẹp `Math.max(1e-5, ...)` ở `:185` (nhánh `naoh`; cùng kẹp ở `:180` HCl và `:194` CH₃COOH/vinegar) chỉ xuống tới pH 9,0 nên test NaOH pH 8 **bắt buộc** dựng qua `phSetting = 8` / `hydrogenIonM = 1e-8`; +2 test biên (NaOH 0,1 M → `base_strong`, pH 13,00; nước cất → `neutral`, pH 7,00), tổng 7 test; ghi rõ giới hạn fallback `water`/`custom`; nhãn "giả định — cần xác nhận" cho 4 preset pH cố định; chuyển tripwire "giấy quỳ" của script V38 thành assert phủ định (xem CM-12-G-4); lập bảng tổng giả định lab 34 mục thành file riêng (xem CM-12-G-7).

### CM-12-S-2 — V41 chặn xoay im lặng: đang cầm vật con mà chụm 2 tay thì không có bất kỳ phản hồi nào — học sinh có thể tưởng tay hỏng

- **Vị trí:** `src/hand-tracking/handSession.ts:794–801` (gọi `decideRotateTarget`, trả null thì về sớm); `src/hand-tracking/handMath.ts:1517–1520` (điều kiện V41: `if (held.attachedToInstanceId) return null;`).
- **Hành vi hiện tại (đọc code thật):**
  ```ts
  // handSession.ts:801
  if (!target) return { state, effects: [] };
  ```
  Khi đang cầm vật con đang gắn (vd. nhiệt kế trong bình) rồi chụm 2 tay, `decideRotateTarget` trả null và hàm xử lý xoay trả về **state không đổi, effects rỗng** — không bắt đầu phiên xoay, không đẩy event nào, không hiện gợi ý nào. Học sinh chụm tay mà vật không nhúc nhích và app cũng không nói gì.
- **Hành vi đúng (sư phạm):** chính doc V41 §1 nêu vấn đề gốc là "học sinh xoay mà vật không xoay: phản hồi sai sự thật". V41 sửa được nửa sau (không còn phiên xoay giả không commit được) nhưng thay bằng **im lặng hoàn toàn** — học sinh không phân biệt được "tay không nhận diện được cử chỉ" với "vật này không xoay được vì đang gắn". Đúng phản hồi phải là một gợi ý ngắn, vd. "Nhiệt kế đang gắn trong bình — xoay cả bình thay vì xoay riêng nhiệt kế" (hoặc tương đương), hiện 1 lần khi thao tác bị chặn.
- **Mức độ và phạm vi:** đây **không phải hồi quy do V41 gây ra** mà là mở rộng một mẫu im lặng đã có sẵn: nhánh chưa cầm ở `handMath.ts:1539–1540` cũng bỏ qua vật con/kệ trong im lặng từ trước. Nhưng trường hợp đang cầm nặng hơn về kỳ vọng: học sinh đang chủ động cầm vật và chụm tay có chủ đích, nên xác suất hiểu lầm "tay hỏng" cao hơn hẳn trường hợp chưa cầm. Ngoài ra cần ghi nhận: xoay vật cha vẫn hoạt động đúng — cầm bình (top-level) thì `held.attachedToInstanceId` là null nên vẫn xoay được bình, vật con xoay theo qua reconcile (`App.tsx:2051–2064`, xem CM-12-G-5) — gợi ý trên là đúng vật lý và khả thi ngay.
- **Đề xuất:** không chặn V43; ghi vào backlog tay/GĐ (không mở vòng riêng): thêm 1 effect/hint khi `decideRotateTarget` trả null **trong khi đang cầm vật con** (phân biệt với trường hợp chưa cầm — chỉ gợi ý khi học sinh đang cầm, tránh spam gợi ý mỗi lần chụm tay gần vật con trên bàn). Kiểm bằng mắt trên browser thật sau merge (D-mới hoặc gộp vào D-23–D-28 nhóm xoay). Tài liệu giáo viên không cần sửa lúc này (chưa có tiết nào dạy xoay vật con).

### CM-12-S-3 — V42 (WF-05 bước 2) CHƯA đủ điều kiện giao: vẫn không có file thiết kế; 3 câu hỏi backbone chưa được trả lời; công thức b.4 sai hướng; guard b.4 tìm `lamp` rồi không dùng

- **Vị trí:** backlog (WF-05 b2 → V42, điều kiện tiên quyết: có thiết kế); `docs/implementation/`; `src/experiments/ExperimentWorkflows.ts:508/:532/:552/:569/:575/:577–582`; `src/three-runtime/AssemblySystem.ts:1107–1108, :1195–1202, :1203–1236`.
- **Kiểm trong phiên này — tìm thật trong thư mục:** tìm file thiết kế WF-05 bước 2 trong `docs/implementation/` — **vẫn không có** (chỉ có `INTL_VONG35_WF05_STEP1.md` là bước 1; `ls` không trúng `*V42*` / `*STEP2*` / `*BACKBONE*`). Điều kiện tiên quyết Phiên 08 §1.3.7 ("phải có bản thiết kế trước khi giao vòng") **chưa thỏa**. **Kết luận của phiên này: không giao V42; nếu tới lượt vẫn chưa có thiết kế thì solver V43 lên trước** theo phương án dự phòng đã chốt ở Phiên 11 §7.4.
- **3 câu hỏi backbone — đối chiếu lại bằng đọc code thật, cả 3 vẫn chưa có đáp án trong thiết kế (vì chưa có thiết kế) và code thì vẫn như Phiên 11 mô tả:**
  1. **SOC `socketEdges` :1195–1202 không trong `steps` :1209–1213 của `existsBackbonePath` :1203–1236.** Cạnh từng bóng (R > 0) đã được dựng ở `:1195–1202` (dùng chung cho phân tích nút, bridge test, tính nhánh bóng — comment `:1192–1194`), nhưng mảng `steps` trong hàm chỉ gồm RHE (`:1210`), RES (`:1211`) và đồng hồ (`:1212`) — **không có `socketEdges`**. Mạch WF-05 (PSU→SWT→SOC→PSU) không có đường backbone nào đi qua bóng.
  2. **SWT có phải cạnh BFS không? Không — SWT không có mặt trong đồ thị chút nào.** Grep `SWT`/`switch` trong toàn `AssemblySystem.ts` chỉ trúng `:1803` (`isClosed: wired.isCircuitClosed` — truyền trạng thái ra ngoài, không phải cạnh đồ thị). Trạng thái đóng/mở của khóa K chỉ được guard b.4 đọc riêng qua `sw.instanceState.isClosed` (`ExperimentWorkflows.ts:580`), không tham gia BFS.
  3. **Cổng vào :1204 trả false trước cả BFS.** `if (!psuPos || !psuNeg || !rheEdge || !resEdge) return false;` — mạch WF-05 không có RHE/RES nên hàm trả `false` ngay, **chưa bao giờ chạy tới BFS**. Đây là lý do fail thứ nhất, độc lập với lý do thứ hai (SOC/SWT không phải cạnh). Sửa một trong hai vẫn chưa đủ — thiết kế V42 phải quyết cả hai: tổng quát hóa backbone (bỏ cổng bắt buộc RHE/RES? SOC thành cạnh có R? SWT thành cạnh có điều kiện đóng?) hoặc định nghĩa kiểm mạch kín riêng cho WF-05.
  - Bổ sung: backbone vẫn hardcode "PSU+→RHE→RES→PSU−" (`AssemblySystem.ts:1107–1108`, "Đường đi bắt buộc qua CẢ RHE lẫn RES"); `isCircuitClosed = backboneClosed && psuOn && !isShortCircuit` (Phiên 11 trích `:1384` — không đối chiếu lại số dòng trong phiên này, nội dung khớp với cổng vào `:1204`). Guard WF-05 b.4 không đọc `isCircuitClosed` — đúng vì đọc nó sẽ fail vĩnh viễn — nhưng đó chính là lý do b.4 hôm nay chỉ là kiểm trạng thái khóa.
- **Công thức b.4 :569 sai hướng (đọc lại code thật, không đổi sau V41):** `'$K\\ \\text{dong} \\implies \\text{mach kin}$'` — "K đóng ⟹ mạch kín" là khẳng định sai: K đóng là điều kiện cần, không đủ (thiếu bóng/dây/hở mạch thì K đóng cũng không kín). Chiều ngược lại mới đúng: K mở ⟹ mạch hở — và guard b.4 `:581` viết đúng chiều này ("Khóa K đang mở — mạch chưa kín"). Instruction b.4 `:567` ("Đóng khóa K, quan sát bóng đèn phát sáng…") cũng mặc định bóng sẽ sáng khi đóng K — sai khi bóng chưa được nối dây hoặc chưa có trên bàn.
- **Guard b.4 tìm `lamp` ở :577 rồi không dùng (đọc lại code thật, không đổi sau V41):** `const lamp = instances.find((i) => i.assetId === 'OL3D-EQP-SOC-0001');` ở `:577`, nhưng các điều kiện pass/fail ở `:579–582` chỉ dùng `sw` (`if (!sw)` fail s4a; `isClosed === true` thì pass s4c) — mạch không có bóng vẫn pass. Reason pass `:582` ("Khóa K đã đóng — U/I chưa đo ở bước này") thì trung thực, đúng như V35 đã chốt wording.
- **Ghi rõ để phiên sau khỏi gắn cờ lại:** comment ở `ExperimentWorkflows.ts:575` vẫn viết "U/I để bước 2 (V40)" — **đây KHÔNG phải sót của V41**. Doc V40 :209–210 đã giao việc này cho vòng V42 ("Thiết kế V42 phải trả lời câu hỏi backbone SOC + sửa comment "(V40)" → "(V42)" ở `ExperimentWorkflows.ts:575` trong cùng vòng"), và doc V41 §3 chỉ sửa đoạn "Vòng sau" trong doc V40 (nơi chứa câu "(V40)" → "(V42)" đó — script V41 :167 khóa đúng chuỗi doc này), không sửa code `:575`. Sửa comment code trong V42, cùng vòng với công thức b.4 (xem CM-12-G-6).
- **Đề xuất:** giữ điều kiện tiên quyết — không giao V42 khi chưa có thiết kế; thiết kế phải trả lời cả 3 câu backbone trên + công thức b.4 viết lại thế nào + guard b.4 kiểm bóng bằng cách nào (dùng `lamp` đã tìm ở `:577` hay kiểm qua solver). Lưu ý cho người viết thiết kế: doc V35 §0 mục 4 đã ghi "Terminal cho khóa K: để V40 (bước 2)" — nay bước 2 là V42, terminal cho khóa K vẫn nằm trong phạm vi thiết kế V42.

### CM-12-S-4 — Catalog map: 6 hàng chi tiết vẫn ghi theo guard cũ, mâu thuẫn dòng tổng kết :59 đã sửa ở V40 (kế thừa CM-11-G-9, đối chiếu đủ 3 hàng còn lại trong phiên này)

- **Vị trí:** `docs/implementation/WORKFLOW_CATALOG_MAP.md:161–177` (hàng chi tiết) đối chiếu `src/experiments/ExperimentWorkflows.ts` (guard hiện tại) và `:59–60` (dòng tổng kết đã sửa ở V40: "1 bước: WF-04 bước 1" + ghi chú "Đã lỗi thời từ V34/V35: b.2/b.3 WF-04 và b.2/b.3 WF-05 nay pass được").
- **Đối chiếu từng hàng bằng đọc guard thật:**
  | Hàng catalog | Ghi trong catalog | Guard hiện tại | Kết luận |
  |---|---|---|---|
  | WF04-STEP-01 `:161` | Không bao giờ pass (không có máng/cổng) | Guard `:390–399` tìm `TRK`/`RAL` + 2 cổng `PHO`/`GAT`, không asset nào khớp → fail trung thực | **Đúng, giữ nguyên** |
  | WF04-STEP-02 `:162` | "Không bao giờ pass" — guard tìm `TMR`/`TIM` | Guard `:416–421` tìm `TMR`/`TIM` **hoặc `OL3D-EQP-STW-0001`** (Vòng 15 A.0) — STW-0001 có trong catalog → **pass được** | **Lỗi thời, phải sửa** |
  | WF04-STEP-03 `:163` | "Không bao giờ pass" — như b.2 | Guard `:439–444` tìm STW-0001 như b.2 + `:450` yêu cầu bi SPH-0001 + `:453–458` yêu cầu `recordedTimeS > 0` → **pass được** khi đủ dụng cụ + bấm giờ | **Lỗi thời, phải sửa** |
  | WF05-STEP-01 `:174` | `PSU` khớp sai vai trò + `SWT`/`KEY` không khớp asset nào | Guard b.1 `:517–518` tìm đúng `OL3D-EQP-PSU-0001` **và `OL3D-EQP-SWT-0001`** (SWT-0001 đã có từ V35, `mockCatalog.ts:3955`) → phần công tắc nay **sai**; phần PSU vẫn đúng (PSU-0001 là nguồn đèn quang học 3–12 V mượn tạm, xem D-04) | **Lỗi thời một nửa, phải sửa** |
  | WF05-STEP-02 `:175` | "Không bao giờ pass" — không asset nào chứa `AMM`/`MET`/`LMP`/`SOC` | Guard b.2 `:539–542` tìm đúng `OL3D-EQP-AMP-0001` **và `OL3D-EQP-SOC-0001`** (cả hai đều có trong catalog: AMP `:3482`, SOC `:3879` trong `mockCatalog.ts`) → chỉ cần đặt đủ 2 dụng cụ lên bàn là **pass được** (chưa kiểm cách mắc dây — đúng như doc V35 đã ghi) | **Lỗi thời, phải sửa** |
  | WF05-STEP-03 `:176` | "Không bao giờ pass" — không asset nào chứa `VOL`/`VMT` | Guard b.3 `:557–559` tìm đúng `OL3D-EQP-VOL-0001` (có trong catalog, `mockCatalog.ts:3561`) → **pass được** | **Lỗi thời, phải sửa** |
  | WF05-STEP-04 `:177` | "Không có công tắc; guard dùng `sw ? … : true` nên mặc định pass" | Guard b.4 `:579–582` nay **fail khi không có công tắc** (`if (!sw)` → s4a, theo C-09 v2.5.0) — không còn mặc định pass | **Lỗi thời, phải sửa** |
- **Hành vi đúng:** các hàng chi tiết phải viết lại theo guard hiện tại (pass được bằng hiện diện dụng cụ, chưa kiểm cách mắc dây/thang đo/U/I — phần đó thuộc V42), cho khớp dòng tổng kết `:59` ("chỉ 1 bước không bao giờ pass") và kết luận S-17 (chỉ WF-04 b.1 là bước không-bao-giờ-pass).
- **Đề xuất:** không sửa lẻ 6 hàng lúc này — để **vòng doc đầy đủ** rà lại toàn bộ file (Phiên 10 đã dặn: 38 dòng đối chiếu, sửa lẻ sẽ tạo cảm giác file đã sạch trong khi chưa sạch). Ghi nhận ở đây để vòng doc đó có bảng đối chiếu sẵn: 6 hàng trên + số dòng guard tương ứng.

### CM-12-S-5 — WF-15 b.3: "Bazơ pH ~ 11" lệch 0,5 so với preset 11,50 (kế thừa CM-11-S-4, chưa sửa)

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1641` (instructionVi b.3): `'Đối chiếu màu sắc của giấy pH với dải màu chuẩn: Đỏ cam (Axit pH 2,90), Xanh thẫm (Bazơ pH ~ 11), Vàng lục (Nước cất pH = 7).'` — không đổi sau V41 (V41 cố tình không chạm WF-15, đúng phạm vi).
- **Hành vi hiện tại:** cùng một dòng viết pH axit chính xác tới 2 chữ số (2,90) nhưng pH bazơ chỉ "~ 11", trong khi preset/guard/công thức đều là **11,50** (`:1643` công thức `pH_bazo = 11.5`, `:1657` preset `11.5`, dung sai ±0,05 ở `:1658`). Lệch 0,5 = **gấp 10 lần dung sai guard**; ngay trong cùng bước b.1 đã viết chính xác "Kiềm NaOH (pH 11,50)". Dấu "~" làm câu này không dạy sai hẳn (11,50 ≈ 11 ở mức 1 chữ số) nên không gấp.
- **Đề xuất:** sửa "~ 11" → "~ 11,5" (1 dòng, không mở vòng riêng — gộp vào vòng nào chạm WF-15 tiếp theo, hoặc vòng doc sau; giữ phán xử Phiên 10/11). Cùng vòng đó sửa luôn hint b.3 viết "Axit CH₃COOH" cho nhất quán (hint hiện tại ở `:1654` dùng nhãn "Axit" chung, đối chiếu label ở `:1660`).

---

## 3. V41 (A3) VỀ MẶT SƯ PHẠM / VẬT LÝ — ĐÁNH GIÁ (nhiệm vụ 3)

**Kết luận: hành vi V41 là đúng vật lý; doc V41 §1 mô tả đúng cơ chế; chỉ còn thiếu phản hồi cho học sinh (CM-12-S-2).**

- **Vật lý đúng:** vật con đang gắn (vd. nhiệt kế trong bình, slot `inside-vessel`) không thể xoay độc lập trong thực tế — thân nhiệt kế bị miệng bình và chất lỏng giữ, xoay riêng nó đồng nghĩa với bẻ/vặn nó khỏi vị trí gắn. Code reconcile khẳng định điều này bằng hành vi, không chỉ bằng lời: `App.tsx:2051–2064` ghi đè góc xoay của vật con bằng góc xoay của bình cha (`rotationRad: [0, vRotY, 0]`, vị trí cũng đồng bộ theo bình ở `:2059–2065`) mỗi lần reconcile — mọi góc xoay độc lập gán cho vật con đều bị nuốt. Ngoài ra nhiệt kế còn đồng bộ nhiệt độ với bình chứa (`App.tsx:2295–2305`: `temperatureC` lấy từ bình cha). Trả null thay vì bắt đầu một phiên xoay không bao giờ commit được là **trung thực hơn** trạng thái trước V41 (phiên xoay bắt đầu rồi góc bị nuốt — học sinh xoay mà vật không xoay).
- **Không gây hiểu lầm về nội dung khoa học:** học sinh không học sai khái niệm nào từ hành vi này — vật con đi theo vật cha khi vật cha xoay là đúng vật lý. Trường hợp học sinh cầm bình (top-level) thì vẫn xoay được bình và nhiệt kế xoay theo — đúng và khả thi ngay, nên gợi ý ở CM-12-S-2 ("xoay cả bình") là hướng dẫn đúng, không phải mẹo lách.
- **Hiểu lầm còn lại duy nhất là về giao diện, không phải về vật lý:** chặn im lặng (xem CM-12-S-2) — học sinh có thể tưởng tay/cử chỉ hỏng, nhất là vì trước V41 cùng một cử chỉ chụm 2 tay **có** bắt đầu phiên xoay (dù không commit được). Tài liệu giáo viên không cần sửa lúc này vì chưa có tiết nào dạy xoay vật con; nhưng nếu tiết xoay (WF-07) vào pilot thì phải dặn trước điểm này.
- **Doc V41 §1 — đối chiếu:** mô tả "góc xoay của vật con bị reconcile nuốt nên không commit xoay độc lập được (góc commit mỗi 100 ms, `handSession.ts:843`)" — khớp code thật: commit xoay chỉ chạy khi `now - lastCommitMs >= 100` (`handSession.ts:843`), và reconcile ở `App.tsx:2051–2064` ghi đè góc. 3 test khóa trong script V41 (cầm vật con → null; cầm vật top-level → vẫn xoay; chưa cầm, vật con gần trung điểm → không chọn) bao phủ đúng 3 trường hợp sư phạm cần khóa. Không phát hiện lỗi sư phạm/vật lý nào trong doc V41 §1.

---

## 4. GHI CHÚ

### CM-12-G-1 — Tính lại tay đủ 7 test khóa của đặc tả solver V43: mọi số pH đều đúng (sai số xấp xỉ √(Ka·C) ≤ 0,003, không đáng kể ở 2 chữ số thập phân)

| Test khóa (đặc tả V43) | Tính lại (nghiệm bậc hai đúng x²/(C−x) = Ka; HCl/NaOH phân li hoàn toàn) | Solver hôm nay gán (if/else theo pH) | Đúng phải là |
|---|---|---|---|
| `ch3cooh` 0,1 M | [H⁺] ≈ 1,314×10⁻³ M → **pH ≈ 2,88** | `acid_strong` (2,88 < 3,5) | `acid_weak` |
| `ch3cooh` 1 M | [H⁺] ≈ 4,175×10⁻³ M → **pH ≈ 2,38** | `acid_strong` | `acid_weak` |
| `hcl` 10⁻⁴ M | phân li hoàn toàn → **pH = 4,00** | `acid_weak` (4,00 ≥ 3,5) | `acid_strong` |
| `naoh` loãng pH 8 (qua `phSetting = 8`) | [OH⁻] = 10⁻⁶ M → **pH = 8,00** | `base_weak` (8,00 ≤ 11,0) | `base_strong` |
| `hcl` 0,1 M (hồi quy) | **pH = 1,00** | `acid_strong` (đúng do trùng ngưỡng) | `acid_strong` |
| `naoh` 0,1 M (biên) | [H⁺] = 10⁻¹⁴/0,1 = 10⁻¹³ → **pH = 13,00** | `base_strong` (đúng do trùng ngưỡng) | `base_strong` |
| Nước cất pH 7,00 (biên) | [H⁺] = 10⁻⁷ → **pH = 7,00** | `neutral` (6,8–7,2) | `neutral` |

- **Kiểm đường dựng từng test (đặc tả đã vá còn đủ):** nhánh `naoh` kẹp `cM = Math.max(1e-5, ...)` (`:185`) nên đường `concentrationM` chỉ xuống tới **pH 9,0** ([H⁺] = 10⁻¹⁴/10⁻⁵ = 10⁻⁹) — test NaOH pH 8 **bắt buộc** dựng qua `phSetting = 8` hoặc `hydrogenIonM = 1e-8`, hai đường override có thật ở `:173–176` (`hydrogenIonM` ưu tiên trước, `phSetting` sau — đừng truyền cả hai trong cùng một test, cái trước thắng âm thầm). Test HCl 10⁻⁴ M dựng được qua `concentrationM` vì 10⁻⁴ > kẹp tối thiểu 10⁻⁵. Test `ch3cooh` 1 M dựng được qua `concentrationM` (kẹp chỉ chặn dưới, không chặn trên). Test nước cất dựng qua `sampleKind = 'water'` mặc định → nhánh `default` `:207–210` cho pH 7,00.
- **4 kind đổi nhãn sau sửa, 3 kind không đổi trong trường hợp thường:** đổi nhãn là `ch3cooh`/`vinegar` (2,88: mạnh→yếu), `lemon` (2,40: mạnh→yếu), `hcl` loãng (pH 4: yếu→mạnh), `naoh` loãng (pH 8: yếu→mạnh). Không đổi trong trường hợp thường: `soap` (pH 9,50 vốn đã `base_weak`), `limewater` (pH 12,00 vốn đã `base_strong`), `water` (pH 7,00 vốn đã `neutral`). Test khóa nên assert cả 3 trường hợp không đổi này để khóa hồi quy ngược (đặc biệt `limewater`: pH 12,00 > 11,0 nên cả trước và sau sửa đều `base_strong` — test này khóa ngưỡng, không khóa bản chất).
- **Ảnh hưởng thật hôm nay:** `phClassificationVi` vẫn có **0 nơi đọc** ngoài file solver (grep toàn `src/` không trúng consumer nào ngoài `ChemicalSolutionSolver.ts`). Guard WF-15 b.1/b.3 chỉ kiểm số pH, không đọc phân loại. **Lỗi vẫn đang ngủ, mức nên sửa, không leo nghiêm trọng** — nhưng là "mìn" cho mọi mặt hiển thị tương lai (inspector, nhật ký, module PHM).

### CM-12-G-2 — Các preset pH cố định của solver chưa có nguồn trích dẫn — ghi rõ "giả định — cần xác nhận" khi V43 chạm tới (kế thừa CM-11-G-6, tính lại)

- `lemon` → [H⁺] = 3,98×10⁻³ M, pH ≈ 2,40 (`:198–199`): nước chanh thật pH ~2–3 — preset hợp lý, chưa có nguồn đo lab. **Giả định.**
- `soap` → [H⁺] = 3,16×10⁻¹⁰ M, pH ≈ 9,50 (`:201–202`): dung dịch xà phòng thường pH ~9–10 — preset hợp lý, chưa có nguồn đo lab. **Giả định.** Gán `base_weak` cho soap trong đề xuất V43 là chấp nhận được ở trình độ KHTN 8 (xà phòng là muối của axit yếu, thủy phân cho môi trường kiềm yếu).
- `limewater` → [H⁺] = 10⁻¹² M, pH = 12,00 (`:204–205`): nước vôi trong bão hòa ở ~25 °C có pH ≈ 12,4–12,7 theo các nguồn tra cứu thường ghi. Tính lại từ độ tan Ca(OH)₂ ~1,7 g/L: 1,7/74,09 ≈ 0,0229 mol/L → [OH⁻] ≈ 0,0459 M → pH ≈ **12,66** (chưa kể hệ số hoạt độ và CO₂ hòa tan làm giảm pH thực tế). Preset 12,0 thấp hơn ~0,4–0,7. **Giả định — cần xác nhận**, nhưng limewater không dùng trong WF-15 nên không gấp; nếu V43 chạm tới thì ghi nguồn hoặc ghi "giả định".
- `vinegar` dùng chung nhánh CH₃COOH với nồng độ mặc định 0,10 M → pH 2,88 (`:190–196`): giấm ăn thật ~5% axit axetic (~0,83 M) → pH ≈ 2,42. Solver hôm nay gọi "vinegar 0,1 M" — tức là giấm pha loãng, không phải giấm chai thường. Xem CM-12-S-1 (điểm này nay leo lên "nên sửa" vì đặc tả V43 sắp giao mà chưa chốt ngữ nghĩa).
- Hằng số Ka = 1,75×10⁻⁵ (pKa 4,76) cho CH₃COOH (`:193`) là giá trị chuẩn trong sách giáo khoa — trong repo nó chỉ là hằng số trong code, không có trích dẫn nguồn; V43 không cần đổi số, chỉ cần ghi rõ Ka là giá trị sách giáo khoa (không phải số đo lab) nếu doc V43 nhắc tới.
- Đối chứng đã đúng: NaOH 0,1 M → pH 13,00; preset kiềm WF-15 11,50 tương ứng [OH⁻] ≈ 3,16×10⁻³ M — vẫn chưa gắn nồng độ nào (kế thừa CM-09-G-2, không đề xuất suy ra lại preset).

### CM-12-G-3 — Ranh giới fallback `water`/`custom` và phạm vi của nhánh `'vinegar'` (kế thừa CM-11-G-1, kiểm lại)

1. Sau V43, nhãn đúng theo bản chất chỉ áp cho 7 `sampleKind` có bản chất (`hcl`, `ch3cooh`, `vinegar`, `lemon`, `naoh`, `limewater`, `soap`). Với `water`/`custom`, và với mọi kind khi test truyền `phSetting`/`hydrogenIonM` lạ (đường override `:173–176` chạy trước switch), nhãn fallback theo pH vẫn giữ nguyên giới hạn khái niệm cũ — doc V43 phải ghi rõ ranh giới này, không trình bày nhãn fallback như "độ mạnh của chất" (vd. nước có `phSetting = 2` sẽ bị gán `acid_strong`).
2. `'vinegar'` hôm nay chỉ xuất hiện **đúng 1 lần trong toàn `src/`** — `ChemicalSolutionSolver.ts:191` (`case 'vinegar'` chung nhánh `ch3cooh`). Không có trong union nào (`:37` solver, `types.ts:405` TUB) và không mặt UI nào đặt `sampleKind = 'vinegar'` (3 nút ống ở `LabViewport3D.tsx` chỉ đặt `ch3cooh`/`water`/`naoh` — trích Phiên 11, không đối chiếu lại số dòng trong phiên này). **Không** thêm `'vinegar'` vào union ống TUB-0001 ở `src/domain/types.ts:405` (`'hcl' | 'water' | 'naoh' | 'ch3cooh'`) — đó là union các nút chọn mẫu trên UI, thêm vào đó sẽ ngụ ý có một nút chọn giấm không tồn tại. Nhánh `'vinegar'` chỉ sống trong solver (`:191`) và trong test.
3. `sampleKind` lúc trả về còn bị ép `as any` (`ChemicalSolutionSolver.ts:300`), nên TypeScript hôm nay không bắt được nhánh `'vinegar'` chạy ngoài union — càng cần sửa đúng địa chỉ `:37` (xem CM-12-S-1).

### CM-12-G-4 — Tripwire "giấy quỳ" trong script V38 vẫn đang pass hôm nay; V43 phải chuyển thành assert phủ định (kế thừa, kiểm lại)

- Script `verify-vong38-wf15.ts:137–143` vẫn giữ tripwire: `reasonVi` của solver mẫu vẫn chứa 'giấy quỳ' thì check pass — kèm comment "nếu vòng solver sau sửa chuỗi này thì check này fail và doc V38 §2 phải cập nhật". Chuỗi đó vẫn còn ở `ChemicalSolutionSolver.ts:275` (`...giấy quỳ chuyển màu Đỏ...`), grep đếm đúng 1 lần trong file solver.
- Phân biệt rõ 2 tầng (không mâu thuẫn): giữ từ "giấy quỳ" trong `reasonVi` solver là **đúng ở tầng khái niệm** (giấy quỳ tím đỏ/xanh là khái niệm hóa học thật; màu quỳ ở đây đúng: axit → đỏ, bazơ → xanh, trung tính → tím — khớp chuỗi if/else `:220–235` gán `litmusPaperColorVi`), khác với asset LIT-0001 là **giấy chỉ thị pH vạn năng** (cho dải màu, không phải giấy quỳ) mà V38 đã bỏ khỏi instruction WF-15 b.3. V43 sửa nhãn phân loại trong `reasonVi` thì đồng thời chuyển tripwire này thành assert phủ định (vd. assert `reasonVi` không còn chứa nhãn sai `acid_strong` cho CH₃COOH) và cập nhật doc V38 §2 theo comment trong script.
- Không đổi guard WF-15 trong V43 (guard chỉ kiểm số pH).

### CM-12-G-5 — V41: doc §1 mô tả đúng cơ chế; 3 test khóa bao phủ đủ trường hợp; tài liệu giáo viên sau V41 đã sửa đúng CM-11-G-7

- Doc V41 §1 nêu đúng: góc xoay vật con bị reconcile nuốt (`App.tsx:2051–2064` ghi đè `rotationRad` bằng góc của bình cha — đối chiếu lại trong phiên này, xem §3), commit mỗi 100 ms (`handSession.ts:843`). Điều kiện 1 dòng `if (held.attachedToInstanceId) return null;` (`handMath.ts:1520`) đối xứng nhánh chưa cầm (`:1539–1540` đã bỏ qua vật con/kệ). Phương án dự phòng (kiểm thêm `attachmentSlot`) không kích hoạt — `attachedToInstanceId` đủ, đúng như doc V41 §1 ghi.
- Tài liệu giáo viên sau V41 — đối chiếu: §2.3 `:28` nay viết "cách tính này đang chờ xác nhận trước khi WF-04 vào pilot" — **đã sửa đúng CM-11-G-7** (bỏ chủ ngữ sai "nhà trường đang xem lại"); §3 `:36` đủ 2 câu mới V41 C4/C5 (tắt/bật lại cùng tab KHÔNG hỏi lại — phải đóng tab; xóa dữ liệu trang web đặt lại công tắc giáo viên). Không phát hiện drift mới do V41 gây ra trong file này.

### CM-12-G-6 — Hai điểm chữ còn lỗi thời có chủ ý sau V41 — ghi rõ để phiên sau khỏi gắn cờ lại

1. **Comment code `ExperimentWorkflows.ts:575` vẫn "(V40)" — có chủ ý, để V42 sửa** (xem CM-12-S-3). Doc V41 §3 mục C-bổ sung viết "comment ở `ExperimentWorkflows.ts:575` đổi số vòng cũ thành "(V42)"" — câu này dễ đọc nhầm là code đã đổi; thực tế chỉ có **doc V40 :207–210** (đoạn "Vòng sau") được sửa để ghi "(V40)" → "(V42)", còn code `:575` vẫn "(V40)" theo đúng giao việc của doc V40 :209–210 cho V42. Script V41 :167 khóa đúng chuỗi doc ("`(V40)` → `(V42)`" trong doc V40), không khóa code — nên script V41 vẫn xanh là đúng, không phải sót kiểm. Đề xuất: doc V42 ghi rõ câu này để tránh phiên sau đọc nhầm lần nữa.
2. **Doc V35 ("bước 2 (V41)" ×4 tại :6, :91, :162, :168) và doc V37 :5 ("WF-05 bước 2 (V41)") vẫn lỗi thời theo số mới** — còn khóa bởi check §6 script V40 (check đếm đúng 4 lần "bước 2 (V41)" trong doc V35 và check doc V37 §2), để vòng doc sau xử lý cùng lúc với check, theo tiền lệ KT-08-S-1. Doc V41 §6 đã ghi rõ điểm này. Không gắn cờ lại ở phiên này.

### CM-12-G-7 — Bảng giả định lab 34 mục vẫn chưa có file chủ duy nhất; V41 không thêm giả định mới; bảng "chưa đo" nay 45/45 (kế thừa CM-11-G-8, kiểm lại sau V41)

- **#33 vẫn mở:** nồng độ mẫu WF-15 0,1 M — cần lab xác nhận. Doc V41 không nhắc tới giả định lab nào mới (grep "giả định" trong doc V41 = 0 trúng) và V41 không đổi số preset nào — tổng vẫn **32 + #32 + #33 = 34 mục, 0 mục đã xác nhận**.
- **Bảng tổng vẫn thiếu:** không có file nào trong `docs/implementation/` liệt kê đủ 34 mục giả định lab. Phần này vẫn thuộc mục doc của vòng solver V43 theo quyết định Phiên 09 §2 #8 (đổi số V42 → V43 sau đánh lại số).
- **Bảng "chưa đo":** đếm lại trong phiên này — ma trận §4 có **45 hàng** `| D-*`, 45/45 "Chưa đo", header `:58` ghi đúng "45/45" (42 chốt Phiên 07 + D-43 + D-44 + D-45); D-45 (đồng ý camera trên trình duyệt thật) thêm ở V41, hàng `:108` khớp mô tả trong doc V41 §4. Không mục nào đo được ở local trong V41.
- **Khớp chương trình tổng thể (không phát hiện lệch chuẩn mới):** WF-04 ↔ KHTN 7 Bài 9 "Đo tốc độ" ✓; WF-15 ↔ KHTN 8 Bài 10 "Thang pH và chỉ thị axit - bazơ" ✓ (sau V38); WF-05 ↔ KHTN 8 Bài 22 "Mạch điện đơn giản" ✓. NGSS Practice 5 (dùng toán/tính toán) đòi nhãn phân loại phải đúng khái niệm, không chỉ số đúng — đúng là lý do cần V43 (CM-12-S-1/CM-12-G-1).

### CM-12-G-8 — Công thức WF-05 b.2/b.3 dùng "⟹" ngược chiều sư phạm; b.1 có lỗi chính tả không dấu (kế thừa CM-11-G-5, để V42 sửa)

- b.2 `:532`: `'$R_A \\approx 0\\,\\Omega \\implies \\text{Mac noi tiep}$'` — đọc như "R_A ≈ 0 ⟹ mắc nối tiếp", trong khi quan hệ đúng là ngược lại: **vì** ampe kế có R ≈ 0 nên **phải** mắc nối tiếp (mắc song song sẽ đoản mạch).
- b.3 `:552`: `'$R_V \\to \\infty \\implies \\text{Mac song song}$'` — cùng mẫu: vì vôn kế có R rất lớn nên phải mắc song song (mắc nối tiếp sẽ chặn dòng).
- b.1 `:508`: `'$I_{\\text{ho mach}} = 0\\text{ A}$'` — "ho mach" là "hở mạch" viết không dấu (lỗi chính tả mức hiển thị).
- Cả ba đều nằm trong phạm vi viết lại công thức b.2/b.3/b.4 của V42 (cùng với b.4 :569 ở CM-12-S-3). Không mở vòng riêng, không sửa lẻ. (Số dòng `:508/:532/:552` đã đính chính ở Phiên 11 — đối chiếu lại trong phiên này qua grep, khớp.)

### CM-12-G-9 — Chữ WF-04 sau V41: sạch, chỉ còn 1 điểm mềm ở description `:375` (kế thừa CM-11-G-3, chưa sửa)

Description `:375` mở đầu "Dùng đồng hồ bấm giây để đo khoảng thời gian viên bi đi qua quãng đường $s$ (giả định theo đề bài, s = 0,50 m)" — động từ "đi qua" vẫn gợi chuyển động thật của viên bi qua quãng đường, trong khi app không có chuyển động nào (bi đặt yên trên bàn, Δt bấm tay). Câu đính chính ngay trong cùng câu ("Δt là thời gian bấm tay, chưa phải thời gian đo bằng cổng quang") cứu nghĩa, nên không tính là dạy sai. Nếu vòng nào chạm description WF-04 thì viết lại mở đầu thành "đo khoảng thời gian bấm tay Δt (giả định ứng với quãng đường s = 0,50 m theo đề bài)" cho sạch hẳn. Không mở vòng riêng.

---

## 5. BẢNG GIẢ ĐỊNH LAB & BẢNG "CHƯA ĐO" SAU V41 (CHUYÊN MÔN CHỐT)

- **Bảng giả định lab: 32 + #32 + #33 = 34 mục, 0 mục đã xác nhận.** #33 mới nhất là nồng độ mẫu WF-15 0,1 M ("còn mở — cần lab xác nhận"). V41 không khẳng định giả định nào thành sự thật và không thêm mục mới. **Vẫn chưa có file bảng tổng duy nhất** để đếm lại 34 mục — để mục doc của vòng solver V43 lập.
- **Bảng "chưa đo": 45 mục (D-1..D-45), 0 đã đo.** Ma trận §4 là file chủ duy nhất — đếm lại trong phiên này: 45 hàng, khớp header `:58`. D-43 (kiểm bằng mắt render KaTeX trong card trên browser thật sau merge), D-44 (nút chọn mẫu CH₃COOH trên UI thật) và D-45 (đồng ý camera trên trình duyệt thật) vẫn "chưa đo", cả ba đều chặn ở merge.
- **LIT-0001 xác nhận lại (không đổi):** catalog `mockCatalog.ts:4181–4186` ghi asset là giấy chỉ thị pH vạn năng (trích Phiên 11, không đối chiếu lại số dòng trong phiên này); việc V38 bỏ "giấy quỳ" khỏi instruction WF-15 b.3 là đúng; việc solver giữ từ "giấy quỳ" trong `reasonVi` là đúng ở tầng khái niệm (xem CM-12-G-4).

---

## 6. ĐỀ XUẤT VÒNG TIẾP THEO (góc nhìn Chuyên môn)

**Đề xuất: solver V43 lên trước; WF-05 bước 2 (V42) vẫn chờ thiết kế.**

Lý do, theo thứ tự ưu tiên chuyên môn:

1. **V42 chưa đủ điều kiện giao theo đúng điều lệ.** Điều kiện tiên quyết (có bản thiết kế trước khi giao vòng, Phiên 08 §1.3.7) vẫn chưa thỏa — không có file thiết kế nào xuất hiện sau V41, và cả 3 câu hỏi backbone vẫn chưa có đáp án (CM-12-S-3). Giao V42 lúc này là giao một vòng mà người triển khai không có đáp án cho 2 lý do fail backbone độc lập + công thức b.4 sai hướng + guard b.4 thiếu kiểm bóng — đúng trường hợp phương án dự phòng Phiên 11 §7.4 đã chốt (tới lượt V42 vẫn chưa có thiết kế thì solver lên trước).
2. **V43 đã đủ điều kiện giao, chỉ cần vá 1 dòng đặc tả.** Mọi mốc địa chỉ (union `:37`, override `:173–176`, kẹp `:185`, if/else `:220–235`) và mọi số pH trong 7 test khóa đều đối chiếu đúng với code thật (CM-12-G-1); lỗi phân loại vẫn đang ngủ (0 consumer) nên vòng này không gây hồi quy hiển thị nào; phạm vi đã khóa (không đổi công thức tính pH, không đổi guard WF-15). Điểm thiếu duy nhất — ngữ nghĩa nồng độ của `'vinegar'` (CM-12-S-1) — là 1 dòng chốt trong đặc tả, parent/điều hành vá được ngay lúc giao vòng, không cần thêm phiên rà lại.
3. **Giá trị sư phạm của V43 là thật, dù lỗi đang ngủ.** Nhãn `acid_strong` cho CH₃COOH 0,1 M (pH 2,88) là dạy sai khái niệm "độ mạnh axit" theo đúng nghĩa NGSS Practice 5 — số đúng nhưng nhãn sai thì học sinh vẫn học sai. V43 sửa đúng 1 khái niệm (phân loại theo bản chất chất, không theo ngưỡng pH) với 7 test khóa đã tính sẵn, công sức nhỏ, rủi ro thấp. Để càng lâu, càng nhiều mặt hiển thị tương lai (inspector, nhật ký, module PHM) có thể đọc nhầm nhãn sai này.
4. **V41 đã chứng minh thứ tự này không tốn gì:** A3 lên trước ở V41 không ảnh hưởng lớp học (lỗi xoay vật con cũng đang ở mức "phản hồi sai sự thật" chứ không chặn tiết học), và V42 vẫn chờ thiết kế mà không mất gì thêm — thiết kế V42 cần thời gian trả lời 3 câu backbone + terminal khóa K, không nên ép giao khi chưa có đáp án.
5. **Phạm vi V43 đề xuất (khóa lại):** sửa if/else `:220–235` theo `sampleKind` (`hcl` → `acid_strong`; `ch3cooh`/`vinegar`/`lemon` → `acid_weak`; `naoh`/`limewater` → `base_strong`; `soap` → `base_weak`; `water`/`custom` → theo pH như hiện tại, ghi rõ giới hạn fallback) + thêm `'vinegar'` vào union **:37** (không thêm vào `types.ts:405`) + **chốt ngữ nghĩa nồng độ `'vinegar'`** (CM-12-S-1) + 7 test khóa (CM-12-G-1) + chuyển tripwire "giấy quỳ" script V38 thành assert phủ định + lập bảng tổng giả định lab 34 mục thành file riêng + ghi nhãn "giả định — cần xác nhận" cho 4 preset pH cố định (lemon 2,40; soap 9,50; limewater 12,00; vinegar theo nồng độ đã chốt). Không đổi công thức tính pH, không đổi guard WF-15. Sau V43: V42 (khi có thiết kế) → V44 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 → rubric C-20 (cần user xác nhận phương án trước vòng, xem CM-12-N-1).

---

## 7. CHỈ 1 NGUỒN THẤY (phát hiện mới của phiên này, không có trong Phiên 11)

1. **Đặc tả V43 thiếu ngữ nghĩa nồng độ của `'vinegar'` (CM-12-S-1):** nhánh solver mặc định 0,1 M → pH 2,88, trong khi giấm chai thật ~0,83 M → pH 2,42 — lệch 0,46, gấp ~9 lần dung sai guard WF-15. Cần chốt 1 dòng trong đặc tả trước khi giao V43.
2. **V41 chặn xoay im lặng (CM-12-S-2):** `handSession.ts:801` trả effects rỗng khi đang cầm vật con — học sinh có thể tưởng tay hỏng; cần 1 gợi ý giải thích ("xoay cả bình") ở vòng tay sau, không chặn V43.
3. **Comment code `:575` vẫn "(V40)" là có chủ ý, để V42 sửa (CM-12-S-3/CM-12-G-6):** doc V41 §3 dễ đọc nhầm là code đã đổi; thực tế chỉ doc V40 được sửa, code để V42 — ghi rõ để phiên sau khỏi gắn cờ lại.
4. **Catalog map: đủ 6 hàng lỗi thời, không chỉ 3 hàng Phiên 11 đã nêu (CM-12-S-4):** ngoài `:162/:175/:176` còn `:163` (WF-04 b.3), `:174` (WF-05 b.1 — nửa sai về công tắc) và `:177` (WF-05 b.4 — không còn mặc định pass). Có bảng đối chiếu guard đầy đủ để vòng doc sau dùng.
5. **Tài liệu giáo viên §2.3 đã sửa đúng CM-11-G-7 (CM-12-G-5):** "cách tính này đang chờ xác nhận" (bỏ chủ ngữ "nhà trường") + đủ 2 câu C4/C5 ở §3 — V41 đóng điểm mềm này.
6. **Bảng "chưa đo" nay 45/45 (CM-12-G-7):** đếm lại ma trận §4 = 45 hàng, khớp header; D-45 thêm ở V41.
7. **Xác nhận độc lập: V41 không để lại drift số liệu mới.** Doc V41 §0 khớp số parent kiểm chứng (49 PASSED, 77/77, chunk 1.002.126 B); doc V41 §1 mô tả đúng cơ chế reconcile (`App.tsx:2051–2064`); tài liệu giáo viên sau V41 trung thực ở mọi điểm đã kiểm (§3/CM-12-G-5); V41 không thêm giả định lab mới và không đổi số preset nào.
