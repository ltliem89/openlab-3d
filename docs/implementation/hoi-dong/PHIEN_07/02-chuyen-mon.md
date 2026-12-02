# BÁO CÁO ĐÁNH GIÁ — AI CHUYÊN MÔN, PHIÊN 07

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–36 + Iron Man GĐ1–GĐ5 (sau Vòng 36). Theo parent: script mới V36 77 PASSED, tsc 0, build 0, 72/72 script xanh, chunk chính 1.001.898 B. Doc V36: `docs/implementation/INTL_VONG36_KT02_S4.md`.
**Lưu ý phương pháp:** phiên này parent điều phối trực tiếp, 4 đánh giá viên độc lập — báo cáo này là kết luận riêng của vai Chuyên môn, đọc code thật độc lập (không dựa vào kết luận Phiên 06; những chỗ Phiên 06 sai được đính chính rõ ở §1.2 và §4). Chỉ đọc + đánh giá; không sửa code/script/doc, không git/push/merge.

## 0. Kết luận tổng thể

- Vòng 36 không chạm nhóm guard: mọi địa chỉ `ExperimentWorkflows.ts` của WF-15/WF-05 trong báo cáo này **giống hệt số dòng Phiên 06** (WF-15 `:1586/:1600/:1605/:1641/:1643`, WF-05 `:532/:567/:577/:581`) — V36 chỉ sửa `handSession.ts` + 1 comment `App.tsx` (doc V36 §2/§6), không gây drift số dòng trong khối workflow. Mọi phát hiện Phiên 06 của vai Chuyên môn còn nguyên, trừ **2 đính chính quan trọng**:
  1. **Phiên 06 SAI về key i18n `phHcl`** — key này **có tồn tại** (xem CM-07-N-2). Phạm vi V38 phải khôi phục mục đổi key i18n như Phiên 05 viết; làm theo Phiên 06 (bỏ qua key) thì nút chọn mẫu vẫn hiện "Axit HCl" dù guard đã đổi tên.
  2. **Phản đối việc Phiên 06 đóng S-17** (xem §4) — S-17 là nghiêm trọng **tiềm ẩn**, chưa được giải quyết, phải giữ mở làm ràng buộc cho vòng rubric C-20 và cho bất kỳ quyết định nào đưa WF-04 vào pilot.
- Còn **3 nghiêm trọng** (WF-15; đính chính sai `phHcl`; S-17 tiềm ẩn), **4 nên sửa**, **4 ghi chú**.

## 1. Phát hiện

### 1.1 Nghiêm trọng (3)

**CM-07-N-1 — WF-15: mâu thuẫn HCl vs CH₃COOH còn nguyên 100% sau V36 (kế thừa CM-06-N-1, kiểm lại bằng code thật).**
- Vị trí: `src/experiments/ExperimentWorkflows.ts` khối WF-15 (`:1571–1672`).
- Hành vi hiện tại:
  - b.1 gọi mẫu axit là HCl: instruction `:1586` "1 ống Axit HCl (pH 2,90)"; hint s1b `:1600` và hint s1c `:1605` "Axit HCl / Nước cất / Kiềm NaOH".
  - b.3 gọi cùng mẫu pH 2,90 là CH₃COOH: label `:1660` `'Axit CH₃COOH'`; preset máy đo pH `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1992` "Đo Axit CH₃COOH (pH 2.90)" và `:2347` nút "Thử Axit CH₃COOH (pH 2.90)".
  - Nút chọn mẫu ống nghiệm vẫn ghi `'hcl'`: `src/three-runtime/LabViewport3D.tsx:16077` `{ sampleKind: 'hcl', samplePh: 2.9 }`, nhãn nút lấy từ key `phHcl` (`:16083`).
  - Công thức b.3 vẫn sai số: `:1643` `$\text{pH}_{\text{axit}} = 3.0$` trong khi preset là 2,90 — lệch 0,10, lớn hơn dung sai ±0,05 của chính guard b.3 (`presets = [2.9, 7.0, 11.5]`, khớp trong ±0,05 tại `:1657–1658`).
  - Description `:1578` vẫn hứa giấm ăn / nước chanh / nước xà phòng / nước cất "bằng giấy quỳ, giấy pH vạn năng và bút đo pH", trong khi preset chỉ có 3 mẫu và app chỉ có giấy chỉ thị pH vạn năng (LIT-0001, archetype `'ph-indicator-strip'`), không có giấy quỳ thật (xem CM-07-S-3).
  - Guard b.1 **không kiểm `sampleKind`** — chỉ kiểm `samplePh` bằng số (`:1597–1606`); nên tên chất sai chỉ nằm ở tầng hiển thị/hướng dẫn, không làm sai pass/fail của guard. Đổi kind là đổi chữ hiển thị, không đổi logic chấm.
- Hành vi đúng: toàn bài thống nhất một chất cho mẫu axit pH 2,90 là CH₃COOH; công thức b.3 ghi đúng 2,90; description chỉ hứa đúng 3 mẫu preset có thật.
- Số học kiểm lại độc lập (tính bằng Python trong phiên, từ Ka trong solver): CH₃COOH 0,1 M, Ka = 1,75×10⁻⁵ → [H⁺] = √(Ka·C) = 1,323×10⁻³ M → **pH ≈ 2,88 ≈ preset 2,90** (lệch 0,02 < dung sai ±0,05 — khớp); HCl 0,1 M điện li hoàn toàn → [H⁺] = 0,1 M → **pH = 1,0** (không phải 2,90). Đáp án đúng của bài là CH₃COOH, b.1 sai tên chất. Nguồn Ka và công thức: `src/scientific-solvers/ChemicalSolutionSolver.ts:190–196` (`Ka = 1.75e-5`, `[H+] = sqrt(Ka * cM)`, mặc định C = 0,10 M).
- Đề xuất sửa: giữ V38, theo phạm vi chốt lần cuối ở §2 (gồm cả mục đổi key i18n đã khôi phục — xem CM-07-N-2).

**CM-07-N-2 (MỚI) — Phiên 06 đính chính SAI: key i18n `phHcl` CÓ tồn tại; V38 bắt buộc phải đổi key, phạm vi Phiên 06 thiếu đúng 1 mục.**
- Vị trí: `src/i18n/vi.ts:1609` (`phHcl: 'Axit HCl (pH 2,90)'`), `src/i18n/en.ts:1604` (`phHcl: 'HCl acid (pH 2.90)'`); dùng tại `src/three-runtime/LabViewport3D.tsx:16078` (chuỗi log `t('vp.n2.phSample', { ..., sample: t('vp.u.phHcl') })`) và `:16083` (nhãn nút chọn mẫu `{t('vp.u.phHcl')}`).
- Đính chính: Phiên 06 §1.3.3 (báo cáo Chuyên môn), biên bản Phiên 06 §1.3.3 + §2 #5 + §7.4 đều viết "grep toàn `src/` không tìm thấy key `phHcl`/`phCh3cooh`". Kiểm lại độc lập bằng grep toàn `src/` trong phiên này: **`phHcl` có 4 trúng** (2 định nghĩa + 2 chỗ dùng, liệt kê trên); **`phCh3cooh` có 0 trúng** (đúng là chưa tồn tại — phần này của Phiên 06 đúng). Có thể Phiên 06 grep sai phạm vi hoặc sai mẫu; dù nguyên nhân nào, kết luận "V38 có thể không cần đổi key" là **sai**.
- Hệ quả nếu làm theo Phiên 06: V38 đổi xong instruction/guard/nút `sampleKind` mà không đổi key thì nút chọn mẫu vẫn hiện chữ "Axit HCl (pH 2,90)" cho học sinh — mâu thuẫn HCl/CH₃COOH còn nguyên ở đúng chỗ học sinh bấm, vòng V38 coi như chưa xong.
- Đề xuất sửa: khôi phục phạm vi Phiên 05 — V38 thêm key `phCh3cooh` vi+en, đổi 2 chỗ dùng ở `LabViewport3D.tsx:16078/:16083` sang key mới, đổi `sampleKind: 'hcl'` → `'ch3cooh'` ở `:16077`, mở rộng union `sampleKind` ở `src/domain/types.ts:405` thêm `'ch3cooh'` (xem §2 mục 6–8). Key `phHcl` cũ xóa nếu sau đổi không còn chỗ dùng (V38 kiểm lại bằng grep trước khi xóa; `verify-i18n` làm chứng).

**CM-07-N-3 — S-17 (rubric × b.1 WF-04): phản đối việc Phiên 06 đóng — S-17 là nghiêm trọng TIỀM ẨN, chưa được giải quyết (xem §4 đầy đủ).**
- Tóm tắt: cơ chế trừ điểm là thật và đã được kiểm chứng độc lập trong phiên này (`src/packaging/autoGrader.ts:123–230`): bước **chưa từng thử được 0 điểm** (`:174–177`), bất chấp sàn 50%/bước (`:179–185`); trường `passed` được ghi nhưng **không bao giờ dùng trong tính điểm** (grep `passed`: chỉ `:69` khai báo kiểu, `:137` khởi tạo, `:157` gán — không có chỗ đọc). WF-04 có 3 bước → mỗi bước 33,33 điểm; học sinh làm đúng theo chính hướng dẫn V34 ("sang bước 2", bỏ qua b.1 không bao giờ pass) mất đúng **1/3 điểm WF-04**. Hôm nay chưa kích hoạt chỉ vì WF-04 không phải workflow pilot (PILOT_WORKFLOWS chỉ WF-08/WF-01/WF-12; event STEP_PASS/FAIL chỉ phát từ đường guide pilot; nút "Xem điểm" chỉ hiện trong khối guide pilot) — "chưa kích hoạt" không phải "đã giải quyết". Đóng S-17 gỡ mất rào chắn duy nhất trước ngày WF-04 được đưa vào pilot.
- Đề xuất: giữ S-17 mở ở mức nghiêm trọng tiềm ẩn; ghi thành ràng buộc bắt buộc cho vòng rubric C-20 (backlog #15) và cho mọi quyết định đưa WF-04 vào pilot: grader phải xử lý bước không bao giờ pass được (loại khỏi mẫu số, hoặc tính như đã thử với sàn 50%) **trước** lúc đó.

### 1.2 Nên sửa (4)

**CM-07-S-1 — WF-05 sau V35/V36: 2 điểm V35 để lại cho V40 còn nguyên đúng mức (kế thừa CM-06-S-1, kiểm lại — không leo, không hạ).**
- Vị trí: `src/experiments/ExperimentWorkflows.ts` khối WF-05.
- (a) Hint s4b `:581` "Bấm đóng khóa K để mạch kín và bóng đèn sáng" và instruction b.4 `:567` "Đóng khóa K, quan sát bóng đèn phát sáng và đọc các chỉ số trên ampe kế và vôn kế" — vẫn hàm ý bóng sẽ sáng khi chưa nối dây nào, trong khi reason pass s4c `:583` đã sửa đúng ("Khóa K đã đóng — U/I chưa đo ở bước này"). Thêm vào đó, chính reason fail s4b `:581` "Khóa K đang mở — mạch chưa kín" cũng khẳng định "mạch chưa kín" dù chưa có dây nào để thành mạch — cùng họ nói quá, xử lý chung ở V40.
- (b) Công thức b.2 `:532` `$R_A \approx 0\,\Omega \implies \text{Mac noi tiep}$` vẫn khẳng định "mắc nối tiếp" ở tầng nguyên lý trong khi guard b.2 chỉ kiểm hiện diện dụng cụ, chưa kiểm cách mắc dây nào; công thức b.3 `:552` `$R_V \to \infty \implies \text{Mac song song}$` cùng họ; công thức b.4 `:569` `$K\ \text{dong} \implies \text{mach kin}$` khẳng định "mạch kín" chỉ từ trạng thái khóa, dù chưa nối dây — cả ba cùng xử lý ở V40 khi viết lại b.1–b.4 theo solver.
- Đề xuất: giữ V40, không tách vòng riêng, không chen lên trước V37–V39.

**CM-07-S-2 — Guard WF-05 b.4 pass cả khi không có bóng đèn trên bàn (kế thừa CM-06-S-2, xác nhận bằng code thật sau V36).**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:577–583` (số dòng hiện tại; Phiên 06 ghi `:576–583` — lệch 1 dòng do cách đếm điểm bắt đầu, nội dung không đổi).
- Hành vi hiện tại: guard tìm `sw` (SWT-0001) ở `:576` và `lamp` (SOC-0001) ở `:577`, nhưng biến `lamp` **không được dùng trong bất kỳ điều kiện nào** — chỉ kiểm `!sw` → fail s4a, `!isClosed` → fail s4b (`:581`), còn lại pass s4c (`:583`). K đóng + không có SOC-0001 trên bàn → vẫn pass "Khóa K đã đóng". Đối chứng: guard b.2 **có** dùng `lamp` (`:540–541`, `if (!amm || !lamp)` → fail s2a) — b.4 là chỗ duy nhất tìm rồi bỏ.
- Hành vi đúng: không có tải thì không có mạch để kín; b.4 phải fail (reason mới, vd. s4d "chưa có bóng đèn") khi thiếu SOC-0001, hoặc ít nhất reason pass phải ghi rõ giới hạn "chưa kiểm có bóng".
- Đề xuất: gộp vào V40 (cùng guard b.4, ~1 dòng `if (!lamp)` + test), không tách vòng riêng.

**CM-07-S-3 — Chữ WF-04 còn sót (CM-S4, CM-S6, UD-S-14, UD-S-15) còn nguyên, giữ gộp V37 (kế thừa CM-06-S-3, kiểm lại — V36 không chạm WF-04).**
- Vị trí: khối WF-04, `src/experiments/ExperimentWorkflows.ts` (số dòng giữ nguyên so với Phiên 05/06 vì V35/V36 không chạm khối này).
- Hành vi hiện tại: 4 chỗ kể chuyện "thả viên bi… tới đích" không tồn tại trong app; reason s3d/s3f chưa kể sai số phản ứng bấm tay (CM-S6); cảnh báo s3f khuyên "nên đo lại với quãng đường dài hơn" trong khi s = 0,50 m cố định, không làm được (UD-S-14); tiêu đề b.1 đặt "cổng quang" trước "(chưa có trong app)" (UD-S-15).
- Đề xuất: giữ nguyên phạm vi V37 đã quyết (tối đa 6 dòng chữ WF-04 + mở rộng render S-18 nếu parent chấp nhận). Không đổi trạng thái.

**CM-07-S-4 — Cơ chế chấm có lỗ hổng chung, không chỉ WF-04 b.1: mọi bước "không bao giờ pass được" trong mọi workflow pilot đều mất trọn điểm nếu học sinh bỏ qua (ràng buộc cho vòng rubric C-20).**
- Vị trí: `src/packaging/autoGrader.ts:174–185` (xem §4).
- Hành vi hiện tại: `!attempted → score = 0` áp cho mọi bước của mọi workflow được chấm; sàn 50% chỉ cứu bước **đã thử**. Bất kỳ bước nào được thiết kế fail-trung-thực (không pass được bằng thao tác trong app) mà sau này lọt vào pilot đều lặp lại đúng bẫy S-17.
- Hành vi đúng: trước khi mở rộng pilot cho workflow mới, grader phải có quy tắc cho bước không pass được (loại khỏi mẫu số, hoặc tính như đã thử với sàn 50%, hoặc đánh dấu "không tính điểm" hiển thị rõ) — và quy tắc đó phải được test khóa.
- Đề xuất: đưa vào thiết kế vòng rubric C-20 (backlog #15), không sửa vội trong V37–V39; S-17 (§4) là trường hợp cụ thể đầu tiên của lỗ hổng này.

### 1.3 Ghi chú (4)

**CM-07-G-1 — WF-05 sau V35 chấm đúng ở mức đã cam kết (kiểm lại bằng code sau V36).**
- b.1 yêu cầu PSU **và** công tắc **và** khóa MỞ (`:509–524`, fail s1c/s1d) ✓; b.2/b.3 tìm bằng `===` AMP/VOL/SOC thật ✓; b.4 chỉ đọc `switch.instanceState.isClosed`, không đọc `PSU.wiredCircuit.isClosed` (Đ1 giữ nguyên, comment `:573–574`) ✓; khối WF-05 không còn `6.0`/`0.50` (đã kiểm ở V35, V36 không chạm khối này nên không đổi) ✓. Không có lỗi khoa học mới do V36 gây ra (V36 không chạm `ExperimentWorkflows.ts`).

**CM-07-G-2 — Solver đã sẵn sàng cho đáp án CH₃COOH của V38 (thuận lợi, không cần sửa solver).**
- `src/scientific-solvers/ChemicalSolutionSolver.ts:37` — union `sampleKind` của solver **đã có** `'ch3cooh'` (cùng `'water' | 'hcl' | 'naoh' | 'lemon' | 'soap' | 'limewater' | 'custom'`); nhánh `'ch3cooh'`/`'vinegar'` ở `:190–196` dùng đúng Ka = 1,75×10⁻⁵ và công thức [H⁺] = √(Ka·C), cho pH ≈ 2,88 ở C = 0,10 M. Chỉ union ở `src/domain/types.ts:405` (trạng thái instance) còn thiếu `'ch3cooh'` — đó là chỗ V38 phải mở (xem §2 mục 8). Không cần đổi solver, không cần đổi preset 2,90.

**CM-07-G-3 — Bảng giả định lab: 32 mục + #32, V36 không thêm giả định mới.**
- V36 chỉ sửa `src/hand-tracking/handSession.ts` + 1 comment `App.tsx:2760–2765` (doc V36 §2/§6) — không thêm số liệu vật lý/hóa học nào, không thêm asset, không đổi catalog. Tổng giữ nguyên **32 giả định lab + #32 công tắc K** (xem §5). Không mục nào được đóng ở mức lab trong phiên này.

**CM-07-G-4 — WF-11 (3 vòng a/b/c) và rubric C-20: rà nhanh, không có gì mới để đổi thứ tự (xem §6).**
- WF-11: không đổi trạng thái; công thức b.2 `$P_{\text{lửa}} \approx 350\text{ W}$` (`ExperimentWorkflows.ts:1140`) vẫn là giá trị danh nghĩa chưa có nguồn lab; guard b.3 (s3a–s3e) vẫn đòi đủ 4 điều kiện (nhiệt kế cắm trong cốc + đèn đang cháy + T ≥ 99,5 °C + ≥ 18 s đun thật) — pass-giả đã đóng ở vòng trước. Ghi nhận cho vòng WF-11 (b)/(c): trước khi chốt số công suất, đối chiếu 350 W với mô hình ETF (công suất tính bằng I²R, `src/core-physics/MultiPhysicsCouplingBus.ts:547`) — chỉ ghi nhận, không đào sâu trong phiên này.
- Rubric C-20: 5 vấn đề cơ chế kế thừa + ràng buộc mới CM-07-S-4/S-17; không có phát hiện mới, giữ backlog #15.

## 2. Chuẩn bị V38 WF-15 — phạm vi chốt lần cuối (sau kiểm chứng độc lập Phiên 07)

Phạm vi V38 còn đúng như Phiên 05, **cộng lại 1 mục i18n mà Phiên 06 bỏ sai** (CM-07-N-2). Địa chỉ đã kiểm lại sau V36 — không đổi so với Phiên 06. Tổng ~12 dòng thay đổi, toàn bộ ở tầng chữ/hiển thị + 1 mở rộng union kiểu:

| # | Chỗ sửa | Hiện tại | Sửa thành |
|---|---|---|---|
| 1 | `ExperimentWorkflows.ts:1586` instruction b.1 (vi; kiểm cả bản en tương ứng khi làm) | "1 ống Axit HCl (pH 2,90)" | "1 ống Axit CH₃COOH (pH 2,90)" |
| 2 | `ExperimentWorkflows.ts:1600` hint s1b | "(Axit HCl / Nước cất / Kiềm NaOH)" | "(Axit CH₃COOH / Nước cất / Kiềm NaOH)" |
| 3 | `ExperimentWorkflows.ts:1605` hint s1c | "1 ống Axit HCl, …" | "1 ống Axit CH₃COOH, …" |
| 4 | `ExperimentWorkflows.ts:1578` description | Hứa giấm ăn / nước chanh / nước xà phòng / nước cất "bằng giấy quỳ…" | Chỉ hứa đúng 3 mẫu preset (axit CH₃COOH / nước cất / kiềm NaOH) bằng giấy chỉ thị pH + bút đo pH; bỏ "giấy quỳ", "giấm ăn", "nước chanh", "nước xà phòng" |
| 5 | `ExperimentWorkflows.ts:1641` instruction b.3 | "giấy quỳ / giấy pH… Đỏ cam (Axit pH ~ 3)" | Bỏ "giấy quỳ" (giấy quỳ chỉ đổi đỏ/xanh, không cho dải màu chuẩn — LIT-0001 trong app là giấy chỉ thị pH vạn năng, archetype `'ph-indicator-strip'`); "Axit pH 2,90" cho khớp preset |
| 6 | `ExperimentWorkflows.ts:1643` công thức b.3 | `$\text{pH}_{\text{axit}} = 3.0$` | `$\text{pH}_{\text{axit}} = 2.90$` (7.0 và 11.5 đã khớp preset, giữ nguyên) |
| 7 | `LabViewport3D.tsx:16077` nút chọn mẫu | `{ sampleKind: 'hcl', samplePh: 2.9 }` | `{ sampleKind: 'ch3cooh', samplePh: 2.9 }` |
| 8 | `LabViewport3D.tsx:16078` + `:16083` | `t('vp.u.phHcl')` (log + nhãn nút) | `t('vp.u.phCh3cooh')` — **mục Phiên 06 bỏ sai, khôi phục** |
| 9 | `src/i18n/vi.ts:1609` + `src/i18n/en.ts:1604` | `phHcl: 'Axit HCl (pH 2,90)'` / `'HCl acid (pH 2.90)'` | Thêm `phCh3cooh: 'Axit CH₃COOH (pH 2,90)'` / `'Acetic acid (pH 2.90)'`; xóa `phHcl` nếu sau đổi không còn chỗ dùng (grep lại trước khi xóa) |
| 10 | `src/domain/types.ts:405` union `sampleKind` | `'hcl' \| 'water' \| 'naoh'` | Thêm `'ch3cooh'` (không thì TypeScript lỗi ở mục 7; solver đã có sẵn — xem CM-07-G-2) |

**Không sửa trong V38:** preset pH 2,90 (đúng solver 2,88 ± 0,05); `HtmlEquipmentModuleRegistry.ts:1992/:2347` (đã đúng CH₃COOH); solver (`ChemicalSolutionSolver.ts` đã đúng Ka/công thức); logic guard b.1/b.3 (b.1 chỉ kiểm `samplePh` bằng số, không kiểm `sampleKind` — đổi kind không đổi pass/fail); số dòng/mẫu khác.

**Kiểm định V38 (đề xuất):** script verify mới assert nút ống nghiệm hiện "CH₃COOH" (không còn chuỗi "HCl" trong luồng WF-15), `sampleKind === 'ch3cooh'`, guard b.1/b.3 pass với preset 2,90, solver pH 2,88 trong dung sai ±0,05 của preset; `verify-i18n` xanh (key mới vi+en đồng bộ, key cũ không còn chỗ dùng thì đã xóa).

## 3. WF-05 sau V35/V36 — tóm tắt trạng thái

| Điểm | Trạng thái sau kiểm lại Phiên 07 |
|---|---|
| Guard tìm đúng assetId + Đ1 hai trường `isClosed` | Đúng, giữ nguyên (CM-07-G-1) |
| Xóa số bịa 6,0 V/0,50 A | Đúng, giữ nguyên; V36 không chạm khối WF-05 |
| Hint s4b + instruction b.4 hàm ý "bóng sẽ sáng" (CM-06-S-1a) | Còn nguyên (`:581`, `:567`) → V40 |
| Công thức b.2 "mắc nối tiếp" + b.3 "mắc song song" + b.4 "mạch kín" (CM-06-S-1b + bổ sung `:569`) | Còn nguyên (`:532`, `:552`, `:569`) → V40 |
| Guard b.4 pass khi thiếu bóng (CM-06-S-2) | Còn nguyên, xác nhận lại (`:577` tìm `lamp` rồi không dùng; `:583` pass) → gộp V40 |
| Reason fail s4b "mạch chưa kín" khi chưa có dây (mới, cùng họ với S-1a) | Còn nguyên (`:581`) → xử lý chung ở V40, không tách vòng |

## 4. S-17: kết luận độc lập của Chuyên môn — PHẢN ĐỐI việc Phiên 06 đóng

**Câu hỏi:** rubric C-20 chia 100 điểm/bài theo bước; WF-04 b.1 không bao giờ pass — học sinh có mất ~1/3 điểm không? Phiên 06 kết luận "ĐÃ ĐÓNG". Chuyên môn Phiên 07 kiểm chứng độc lập lại toàn bộ đường tính điểm và **không đồng ý**.

### 4.1 Bằng chứng đọc code thật (phiên này)

1. **Cơ chế trừ điểm — `src/packaging/autoGrader.ts:123–230` (`gradeWorkflowFromLogs`):**
   - Mỗi bước `weight = 100 / totalSteps` (`:129`); hằng số rubric `:48–59`: tổng 100, trừ 5/lý do fail, sàn 50%/bước (`stepFloorFraction: 0.5`), ngộ nhận −10/loại, gợi ý −3/lần (tối đa −9), meniscus sai −5/lần (tối đa −10).
   - Bước **chưa từng thử → 0 điểm, không qua sàn**: `:174–177` (`if (!row.attempted) { row.score = 0; continue; }`).
   - Bước đã thử → `max(sàn 50% × weight, weight − 5 × số lý do fail riêng biệt)` (`:179–185`).
   - Trường `passed` được ghi nhưng **không bao giờ dùng trong tính điểm**: grep `passed` trong file chỉ có `:69` (khai báo kiểu), `:137` (khởi tạo `false`), `:157` (`row.passed = true`) — không có chỗ nào đọc `row.passed` để tính điểm. Điểm chỉ phụ thuộc `attempted` + `failReasons`.
2. **Số học với WF-04 (3 bước → weight ≈ 33,33/bước):**
   - Học sinh **thử b.1 rồi fail 1 lý do** → max(16,67; 33,33 − 5) = **28,33** (chỉ mất 5 điểm) — trường hợp duy nhất Phiên 06 xét.
   - Học sinh **bỏ qua b.1** (làm đúng theo chính hướng dẫn V34 "sang bước 2", vì b.1 không bao giờ pass trong app) → b.1 = **0** (mất trọn 33,33 = đúng 1/3 điểm WF-04) — trường hợp Phiên 06 ghi nhận bằng chữ trong §1.2.1 ("chỉ mất trọn 33,33 khi không attempt b.1") rồi vẫn kết luận đóng. Hai câu này mâu thuẫn nhau: cơ chế gây mất 1/3 điểm đã được chính Phiên 06 xác nhận là thật.
   - Trên đó còn cộng dồn các khoản trừ chung (gợi ý, ngộ nhận, meniscus) theo `:187–215`.
3. **Hôm nay chưa kích hoạt — nhưng chỉ vì WF-04 không phải pilot, không phải vì cơ chế đã sửa:**
   - `PILOT_WORKFLOWS` chỉ có WF-08 / WF-01 / WF-12 (`src/components/panels/guidePilotConfig.ts:24–35`) — **WF-04 không phải pilot**.
   - Event STEP_PASS/STEP_FAIL chỉ phát ra từ đường đánh giá guide pilot (`src/three-runtime/LabViewport3D.tsx:11718` PASS, `:11742` PASS/FAIL) — grep toàn `src/` không có chỗ phát event nào khác; `guideNextAction` chỉ tồn tại cho workflow pilot (`pickPilotWorkflow` trả null cho workflow không pilot, `guidePilotConfig.ts:59`).
   - Nút "Xem điểm" (`grade.viewButton`, `src/i18n/vi.ts:1328`) nằm trong khối `{guideNextAction && …}` (`LabViewport3D.tsx:13535–13558`, nút ở `:13558`) — WF-04 không bao giờ thấy nút điểm, không thấy điểm tự động nào **hôm nay**.

### 4.2 Kết luận

- **Phản đối việc đóng S-17.** "Chưa kích hoạt hôm nay" ≠ "đã giải quyết". Cơ chế gây mất 1/3 điểm là thật, đang nằm sẵn trong code, và sẽ kích hoạt **ngay lập tức, lặng lẽ** vào ngày WF-04 được đưa vào pilot (hoặc chấm mở rộng cho mọi workflow) — đúng lúc đó học sinh làm theo hướng dẫn chính thức của app lại là người mất điểm nặng nhất. Đóng S-17 bây giờ gỡ mất rào chắn duy nhất trước ngày đó.
- **Mức: nghiêm trọng tiềm ẩn** (CM-07-N-3). Giữ S-17 mở; ghi thành **ràng buộc bắt buộc** cho vòng rubric C-20 (backlog #15) và cho mọi quyết định đưa WF-04 vào pilot: grader phải xử lý bước không bao giờ pass được (loại khỏi mẫu số, hoặc tính như đã thử với sàn 50%, hoặc đánh dấu "không tính điểm" hiển thị rõ) **trước** lúc đó, kèm test khóa. Lỗ hổng này là chung cho mọi bước fail-trung-thực trong mọi workflow pilot tương lai (CM-07-S-4), không riêng WF-04 b.1.

## 5. Bảng giả định lab cập nhật

Tổng: **32 mục + #32 công tắc K, 0 mục đóng ở mức lab, 0 mục mới trong phiên này** (V36 không thêm giả định nào — xem CM-07-G-3). Kế thừa bảng Phiên 05 §9 / Phiên 06 (31 mục + #32), nhắc lại các mục liên quan trực tiếp tới phiên này:

| # | Giả định | Trạng thái |
|---|---|---|
| #23 | WF-04: s = 0,50 m theo đề bài; máng + cổng quang chưa có trong app | Còn mở (chữ UD-S-14 gộp V37) |
| #24 | Công tắc K + ampe/vôn kế rời (V35 đã có asset; số danh nghĩa) | Xem #32 |
| #28 | Nhiệt độ/công suất ngọn lửa đèn cồn (WF-11: P ≈ 350 W ở `:1140`) | Còn mở — cần lab xác nhận trước khi chốt số ở vòng WF-11 (b)/(c) |
| #29 | Hằng số ETF (mô hình nhiệt) | Còn mở |
| #30 | SPH Ø20 mm | Còn mở ở mức đo thật |
| #31 | STW ĐCNN 0,01 s | Còn mở ở mức đo thật |
| #32 | Công tắc K SWT-0001: kích thước 80×50×35 mm, khối lượng 120 g, kiểu cần gạt, điện trở tiếp xúc, dòng định mức — mọi số catalog đều "giá trị danh nghĩa, cần phòng lab xác nhận" (`mockCatalog.ts:3952–4026`, methodRef "Vòng 35 — giá trị danh nghĩa") | Còn mở |

Các mục #1–#22, #25–#27 giữ nguyên như Phiên 05/06 (không đối chiếu lại từng mục trong phiên này vì V36 không chạm vùng đó; không có căn cứ để đóng hay thêm mục nào).

## 6. WF-11 và rubric C-20 — rà nhanh (không đào sâu, theo brief)

- **WF-11 (3 vòng nhỏ a/b/c):** không có phát hiện mới. Trạng thái giữ nguyên như backlog Phiên 06 #12: mô hình nhiệt phi vật lý, 3 số công suất mâu thuẫn, preset tự làm thay học sinh (chi tiết đã có ở các phiên trước). Ghi nhận thêm cho vòng (b)/(c): đối chiếu công thức b.2 P ≈ 350 W (`:1140`, giả định #28) với mô hình ETF tính bằng I²R (`MultiPhysicsCouplingBus.ts:547`) trước khi chốt số; guard b.3 đã đòi đủ 4 điều kiện (s3a–s3e) nên pass-giả không còn là vấn đề cấp bách nhất của WF-11. Thứ tự không đổi: sau V42.
- **Rubric C-20:** không có phát hiện mới ngoài CM-07-S-4 và ràng buộc S-17 (§4). 5 vấn đề cơ chế kế thừa giữ nguyên; cần thiết kế nút "xem gợi ý" chủ động + event riêng trước khi đổi cơ chế trừ. Giữ backlog #15, sau KT-04.

## 7. Tổng số phát hiện

| Mức | Số | Nhãn |
|---|---|---|
| Nghiêm trọng | 3 | CM-07-N-1 (WF-15 HCl vs CH₃COOH — kế thừa), CM-07-N-2 (Phiên 06 sai về key `phHcl` — mới), CM-07-N-3 (S-17 tiềm ẩn, phản đối đóng — mới) |
| Nên sửa | 4 | CM-07-S-1 (WF-05 để lại V40), CM-07-S-2 (b.4 pass khi thiếu bóng), CM-07-S-3 (chữ WF-04 gộp V37), CM-07-S-4 (lỗ hổng chấm chung cho bước không pass được) |
| Ghi chú | 4 | CM-07-G-1 (WF-05 V35 đúng), CM-07-G-2 (solver đã sẵn sàng cho CH₃COOH), CM-07-G-3 (giả định lab 32+#32, V36 thêm 0), CM-07-G-4 (WF-11/C-20 rà nhanh) |

**Điều kiện dừng (§3 điều lệ): CHƯA hoàn thiện (local)** — còn 3 nghiêm trọng làm được ở local (WF-15 → V38; đính chính `phHcl` đi kèm V38; S-17 tiềm ẩn → ràng buộc vòng rubric C-20).

— AI Chuyên môn, Hội đồng AI OpenLab 3D, Phiên 07, 2026-11-27. Chỉ đọc + đánh giá; không sửa code/script, không git/push/merge.
