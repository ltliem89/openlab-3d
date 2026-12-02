# PHIÊN 11 — BIÊN BẢN ĐIỀU HÀNH QUYẾT ĐỊNH

**Ngày:** 2026-11-28 · **Sau Vòng 40 (N-2) · Quyết Vòng 41**
**Điều hành:** đọc trực tiếp toàn văn 4 báo cáo (01: 262 dòng, 02: 218 dòng, 03: 516 dòng, 04: 129 dòng) + tự kiểm chứng các luận cứ đổi quyết định bằng đọc code/doc thật và chạy script (theo bài học Phiên 08 — không làm việc qua bản tóm tắt của người khác).

## 0. Trạng thái hệ thống lúc họp

- V40 (N-2) CHỐT KIỂM CHỨNG XONG (parent kiểm chứng độc lập 01:18–01:29): script V40 78 PASSED / 0 FAILED / 0 SKIPPED, tsc 0, build 0, chunk chính 1.002.088 B (trần 1.048.576 B, dư 46.488 B; +190 B so với V39), battery parent chạy lại 76/76 script exit 0, 0 FAIL, i18n 260/0/1, V15 58/0, V39 62/0, V34 89/0.
- Trong phiên này Điều hành chạy lại: script V40 = **77 PASSED / 1 FAILED** — FAILED duy nhất là check §6 đếm "(V40)" trong `hoi-dong/` (đếm được 63, kỳ vọng 31 — xem §1.3.4; lỗi harness, không phải hồi quy V40); script equipment chạy riêng = **59/59** (xem §1.3.5).
- Battery 76/76 của parent vẫn đúng tại thời điểm kiểm chứng (trước khi các file Phiên 11 được tạo). Battery trong phiên này: 74/76 — cả 2 fail đều là harness (check V40 §6 + cổng G6 nhạy wall-clock), không phải hồi quy code sản phẩm.

## 1. Đối chiếu 4 báo cáo

### 1.1 Đồng thuận độc lập (4/4 đánh giá viên)

1. **V40 đúng phạm vi Phiên 10 §3, không hồi quy code sản phẩm đo được.** Cờ theo phiên (sessionStorage), checkbox phụ huynh, khóa nút Đồng ý, phòng thủ ở tầng module, công tắc giáo viên giữ nguyên — đều đúng code thật; 3 lỗi §8 của doc V40 đã sửa thật; script khóa V15/V39 cập nhật đúng KT-08-S-1.
2. **Trigger §6 KHÔNG kích hoạt ở V40** — 0/12 địa chỉ chuẩn bị dời (KT kiểm lại toàn bộ; Điều hành kiểm lại 2 mốc hay dời nhất: `case 'commit-slot'` App.tsx:2709, reconcile kệ `if` :1733 — còn đúng), 0 địa chỉ chết mới, mục doc V40 đầy đủ. Không cần vòng doc riêng sau V40 vì lý do này.
3. **V41 (WF-05 bước 2) CHƯA đủ điều kiện giao — không có file thiết kế.** `ls docs/implementation/` chỉ có `INTL_VONG35_WF05_STEP1.md`, không có file `*V41*` / `*STEP2*` / `*BACKBONE*`.
4. **A3 là vòng code tiếp theo làm được ngay** (thiết kế đã rõ từ V31, 1 điều kiện + test).
5. **S-17 vẫn MỞ; solver vẫn đang ngủ (0 consumer hiển thị); bảng "chưa đo" 44/44 "Chưa đo".**

### 1.2 Mục một nguồn (Điều hành kiểm chứng từng mục bằng đọc code/doc thật)

- **TQ-11-S-1 (roadmap :13 lệch 1 vòng): ĐÚNG.** Đọc thật: header `:3` đã "Vòng 1–40" nhưng `:13` vẫn "(Vòng 1–39, chưa lên". Cùng mẫu "số tuyệt đối đóng băng" đã phân tích ở Phiên 10 §1.3.3. Gộp vào V41 (§3.C1).
- **TQ-11-S-2 (doc V39 :93 còn "31 dòng chạm"): ĐÚNG.** Đọc thật `:93`: "thực tế 31 dòng chạm, 12 file" — mâu thuẫn tổng 32 đã đính chính ở §2 (`:67`/`:69`); V40 mục D4 chỉ sửa 1 trong 2 chỗ nhắc. Gộp vào V41 (§3.C2).
- **TQ-11-S-4 / KT-11-S-1 (check V40 §6 giòn theo thời gian): ĐÚNG.** Đọc script `verify-vong40-n2.ts:287–296`: `check(n === 31, 'hoi-dong/ giữ nguyên 31 điểm "(V40)" lịch sử (không sửa)', ...)` đếm toàn bộ `hoi-dong/`. Đếm lúc giao phiên = 31 (script 78/0); sau 4 báo cáo Phiên 11 = **63** (Điều hành đếm bằng grep); chạy script V40 trong phiên = 77/1, FAILED duy nhất đúng là check này ("đếm được 63"). Lỗi harness họ KT-08-S-1, không phải hồi quy V40. Sửa trong V41 — vòng chạm script V40 gần nhất (§3.B).
- **KT-11-S-2 (App hardcode `parentConfirmed: true`): ĐÚNG.** `App.tsx:6751`: `recordCameraConsent(window.sessionStorage, { parentConfirmed: true })`. `PrivacyPolicyModal` (đường thật `src/components/modals/PrivacyPolicyModal.tsx`): `onConsent?: (agreed: boolean) => void` (:26) — chữ ký chỉ truyền `agreed`, không truyền `parentConfirmed`. Modal có khóa nút (`:122 disabled={!parentConfirmed}`, click `:123` chỉ gọi khi đã tick) nên hành vi hôm nay vẫn đúng (không có đường bypass — chỉ 1 `onConsent` thật), nhưng tầng module không bao giờ nhận `false` từ call site thật. Gộp vào vòng gần nhất chạm dây nối đồng ý — không phải V41, không mở vòng riêng.
- **KT-11-S-3 (cổng G6 nhạy wall-clock): ĐÚNG về cơ chế.** `HtmlEquipmentModuleRegistry.ts:1803`: `buildTimeMs <= 45`. Script equipment chạy riêng trong phiên này = 59/59 (Điều hành chạy); fail dưới tải (HYD-0001 45,73 ms) là do wall-clock, không phải hồi quy. Sửa ở vòng chạm registry/script equipment gần nhất — không mở vòng riêng, không chặn V41.
- **UD-11-S-1 ("phòng thủ 2 lớp" thực ra 1 lớp + checkbox chỉ là tự khai): ĐÚNG ở tầng phân tích.** Cùng gốc với KT-11-S-2 (module chỉ kiểm giá trị do caller khai); cộng thêm: không xác minh được ai đã tick checkbox. Giá trị thật nằm ở mẫu đơn giấy + duyệt của nhà trường (N-2-approval, chờ người). Đính chính cách gọi ở doc V40 §2 — xem §1.3.6.
- **UD-11-S-2 (đổi học sinh chỉ an toàn khi đóng tab): ĐÚNG.** `App.tsx:6572–6590`: tắt camera chỉ `setState(false)`; bật lại cùng tab thì `hasCameraConsent(sessionStorage)` vẫn true → không hỏi lại. Comment `:6580–6582` tự ghi "đổi học sinh trên máy dùng chung thì đóng tab là hỏi lại". Tài liệu giáo viên chưa nói rõ điểm này. Gộp 1 câu vào tài liệu giáo viên §3 trong V41 (§3.C4).
- **UD-11-S-3 (công tắc giáo viên): ĐÚNG một nửa.** UI đã nói rõ giới hạn (`vi.ts:1309`: "Chỉ có hiệu lực trên máy này (lưu trên trình duyệt), không phải chính sách phía máy chủ."); tài liệu giáo viên grep "công tắc" = 0 (Điều hành kiểm). Không phải lỗi UI — là thiếu sót của tài liệu. Gộp câu cảnh báo vào V41 (§3.C5).
- **UD-11-S-4 ("xóa dữ liệu trang web" thiếu bước từng trình duyệt + đặt lại công tắc): ĐÚNG.** `App.tsx:6598` công tắc lưu localStorage nên xóa dữ liệu trang web đặt lại công tắc. Phần cảnh báo 1 câu gộp V41 (§3.C5); phần hướng dẫn từng trình duyệt để vòng doc sau (cần đối chiếu UI trình duyệt hiện tại, không phải sửa 1 dòng).
- **UD-11-S-5 (D-32 tách khỏi đợt đầu): ĐÚNG.** Ma trận `:95` D-32: "Cảnh báo s3f trên UI thật (10 học sinh đọc s3f → ≥ 8 em nói được "nên đo lại" và cách đo lại)". s3f là reason của guard WF-04 b.3 (`ExperimentWorkflows.ts:475–480`, `reasonKey: 'guard.wf04.s3f'`, Δt ≤ 0,90 s). `PILOT_WORKFLOWS` (`src/components/panels/guidePilotConfig.ts`) chỉ WF-08/WF-01/WF-12 — WF-04 chưa vào pilot nên không đo được D-32 theo quy trình đợt đầu. **Đợt đầu = nhóm mắt-browser + D-33** (D-33 ở ma trận `:96`, mở WF-04 bằng tay — đo được không cần pilot).
- **UD-11-S-6 (mục đo mới cho đồng ý camera trên trình duyệt thật): CHẤP NHẬN đề xuất.** Script V40 §2 chỉ kiểm wiring bằng đọc chuỗi (`app.includes(...)`), không chạy trình duyệt thật — chưa có mục "chưa đo" nào khóa hành vi này. Thêm 1 mục đo (nội dung ở §3.D1). Số do parent chốt (§7.2); Ứng dụng yêu cầu không tự đánh số trong báo cáo để tránh làm lệch hồ sơ — Điều hành tuân thủ, ghi "chưa đánh số".
- **CM-11-S-3 (V41 chưa sẵn sàng + cổng vào backbone): ĐÚNG.** Không có file thiết kế (xem §1.1.3). Đọc `AssemblySystem.ts` thật: `socketEdges` :1195–1202; `existsBackbonePath` :1203–1236; cổng vào `:1204` trả false khi thiếu RHE/RES **trước cả BFS** — lý do fail đầu tiên, độc lập với SOC/SWT; `steps` :1209–1213 chỉ có RHE, RES và meter — không SOC, không SWT, không dùng `socketEdges`. Thiết kế V42 (số mới) phải trả lời 3 câu ở §2.
- **CM-11-N-1 (S-17 + 2 đính chính số học): ĐÚNG cả 2.** (a) Phương án (a) loại khỏi mẫu số chỉ xóa hẳn hình phạt oan nếu nói rõ **chia lại trọng số (100/2)** — tổng điểm = tổng điểm từng bước (`autoGrader.ts:218`, `weight = 100/totalSteps`), nếu giữ trọng số 100/3 mà chỉ bỏ b.1 thì trần WF-04 chỉ còn 66,67. (b) Chênh lệch của phương án (b) là **11,67** (28,33 − 16,67 = 35/3 = 11,666…), không phải 16,67 như Phiên 10 §7.7 viết (16,67 là giá trị sàn, không phải chênh lệch). Hội đồng **không quyết rubric** ở phiên này; chờ user xác nhận trước vòng C-20 (xem §6).
- **CM-11-S-1 (union sampleKind ở :37, không phải :41): ĐÚNG.** Đọc `ChemicalSolutionSolver.ts` thật: `sampleKind` :37, `phClassificationVi` :41. Trích dẫn ":41" ở Phiên 10 §1.3.4(a) và §2 #8 là sai vị trí (biên bản lịch sử — không sửa ngược). Đặc tả solver (nay V43) phải ghi :37. Lưu ý: **không** thêm 'vinegar' vào union TUB ở `types.ts:405` (`'hcl' | 'water' | 'naoh' | 'ch3cooh'` — không có 'vinegar').
- **CM-11-G-7 ("nhà trường đang xem lại"): ĐÚNG.** Tài liệu giáo viên §2.3 `:28`: "...nhà trường đang xem lại cách tính này trước khi WF-04 vào pilot". Chủ ngữ không đúng — thực tế là Hội đồng/parent/user đang xem lại; nhà trường chưa có văn bản nào. Sửa 1 câu trong V41 (§3.C3).
- **CM-11-G-9 (catalog map detail rows còn "không bao giờ pass" theo guard cũ): ĐÚNG một phần — 1/3 hàng đã kiểm.** Hàng WF04-STEP-02 (`:162`) nói "không bao giờ pass" theo guard cũ; guard b.2 hiện tại chấp nhận STW-0001 (`ExperimentWorkflows.ts:441–443`, sửa từ Vòng 15 A.0 — comment `:414–417` ghi rõ) nên hàng này đã lỗi thời. Hàng WF05-STEP-02/03 (`:175/:176`) chưa đối chiếu guard hiện tại trong phiên này — để vòng doc đầy đủ kiểm lại từng hàng theo guard hiện tại (xem §5.5).
- **CM-11-G-2 (đính chính trích dẫn): ĐÚNG một phần** — xem phán quyết của Điều hành ở §1.3.1/§1.3.2 (đọc code thật).
- **Doc V40 §1 (156 dòng chạm, 16 file): ĐÚNG.** Cộng lại: 55+25+9+4+36+5+1+1+1+3+4+1+7+2+2 = 156; đếm file = 16. TQ kiểm đúng.
- **Bảng địa chỉ chuẩn 12/12: ĐÚNG** (KT kiểm lại toàn bộ sau V40 — xem §1.1.2).
- **KT-04+KT-05 đếm 12/17: ĐÚNG.** KT đếm lại grep `outline-none` = 17 dòng (12 đầy đủ + 1 nửa vời + 4 không có); 5 điểm kiểm còn đúng số dòng; bằng chứng tĩnh kiểm lại trên CSS build mới `index-DkkxAtAG.css` (222.672 ký tự): utilities đóng 215050, quy tắc `:focus-visible` toàn cục 215652 (ngoài mọi @layer) — khớp luận điểm cascade-layer Phiên 09/10. **5 điểm vẫn CHƯA được coi là "đã đóng"** cho tới khi kiểm computed-style bằng trình duyệt thật ở cả 2 theme trong vòng gộp KT-04+KT-05. Lưu ý kế thừa: `:focus-visible` chỉ phủ focus bàn phím, người dùng chuột vẫn không thấy chỉ báo ở 4 điểm không có thay thế.

### 1.3 Mâu thuẫn / đính chính (Điều hành phán sau khi đọc code thật)

- **1.3.1 Khối phân loại solver — Phiên 10, CM-11-G-2 và KT-11 nói 3 khoảng khác nhau.** Phiên 10: "switch :217–235"; CM-11-G-2: ":220–234"; KT-11: "if/else :220–235". Đọc file thật: khai báo `let phClassificationVi` ở **:217**; chuỗi if/else **:220–235** (dấu `}` đóng ở :235). **Kết luận: KT đúng; CM sai 1 dòng ở cuối; Phiên 10 sai cả loại câu lệnh (if/else, không phải switch) và gộp khai báo vào khoảng.** Đặc tả solver (V43) ghi: "khai báo :217, chuỗi if/else :220–235".
- **1.3.2 Đường override solver — CM-11-G-2 và KT-11 §7 nói 2 khoảng khác nhau.** CM: ":173–176"; KT §7: ":176–179". Đọc thật: `hydrogenIonM` :173–174, `phSetting` :175–176, `} else {` :177, `switch (sampleKind)` :178, `case 'hcl'` :179. **Kết luận: CM đúng; KT §7 sai** (":176–179" thực ra là dòng gán phSetting + mở switch). Đặc tả V43 ghi override **:173–176**. (Các mốc khác KT kiểm đúng: kẹp NaOH `:185`, kẹp HCl `:180`, `case 'vinegar'` `:191`, nhánh ch3cooh/vinegar `:190–196`.)
- **1.3.3 Chênh lệch phương án (b) rubric — Phiên 10 §7.7 viết "(b) một mình còn chênh 16,67 vs 28,33".** 16,67 là **giá trị sàn**, chênh lệch thật là 28,33 − 16,67 = **11,67**. Đính chính theo CM-11-N-1 (Điều hành kiểm lại số học: weight 100/3 = 33,33/bước; 33,33 − 5 = 28,33; sàn 50% = 16,67; `autoGrader.ts:175–183` và `:218`/`:221`).
- **1.3.4 Check V40 §6 — không phải hồi quy V40.** Đếm "(V40)" trong `hoi-dong/`: 31 lúc giao phiên → **63** sau 4 báo cáo Phiên 11 (Điều hành đếm bằng grep: 4 báo cáo thêm 32 dòng — 01: 20, 03: 8, 02: 3, 04: 1; các file trước Phiên 11 vẫn đúng 31 dòng, không file lịch sử nào bị sửa). Script V40 chạy trong phiên = 77/1, FAILED duy nhất là check này. Battery 76/76 của parent vẫn đúng tại thời điểm kiểm chứng.
- **1.3.5 Cổng G6 — không phải hồi quy code.** Battery phiên này fail script equipment (HYD-0001 45,73 ms > 45 ms dưới tải); chạy riêng = 59/59 (Điều hành chạy lại). Ngưỡng `buildTimeMs <= 45` ở `HtmlEquipmentModuleRegistry.ts:1803` nhạy wall-clock.
- **1.3.6 "Phòng thủ 2 lớp" (doc V40 §2) — đính chính theo UD-11-S-1.** Tầng module chỉ kiểm giá trị do caller khai; chuỗi thật hôm nay là modal khóa nút → App hardcode `true` → module kiểm. Sau khi sửa KT-11-S-2, chuỗi sẽ là modal → `onConsent` truyền `parentConfirmed` thật → module kiểm. Phần "ai đã tick" vẫn thuộc về mẫu đơn giấy + duyệt của nhà trường (N-2-approval, chờ người). V40 **không** tuyên bố "xong N-2" — grep doc V40 chỉ có đúng 1 câu phủ định (doc V40:111).
- **1.3.7 Đường dẫn file (đính chính nhỏ).** `PrivacyPolicyModal.tsx` ở `src/components/modals/` (không phải `panels/`); `guidePilotConfig.ts` ở `src/components/panels/` (không phải `src/config/`). Các báo cáo sau dùng đường đúng.

## 2. Backlog cập nhật (đánh lại số — xem §3)

Thứ tự sau V41:

1. **V42 = WF-05 bước 2** — điều kiện tiên quyết: **có file thiết kế** trả lời 3 câu backbone: (a) SOC — `socketEdges` :1195–1202 hiện không có trong `steps` :1209–1213 của `existsBackbonePath` :1203–1236 — đưa vào backbone như thế nào; (b) SWT có phải là cạnh trong BFS không, trạng thái đóng/mở ảnh hưởng ra sao; (c) cổng vào `:1204` trả false khi thiếu RHE/RES trước cả BFS — thứ tự kiểm tra và thông báo nào cho học sinh khi từng đoạn thiếu (kể cả `missingBackboneSegment`). + sửa comment "(V40)"→"(V42)" ở `ExperimentWorkflows.ts:575` trong cùng vòng. Công thức b.4 `:569` vẫn sai hướng, guard b.4 tìm `lamp` ở `:577` rồi không dùng — thiết kế phải trả lời cả 2 điểm này. Nếu tới lượt chưa có thiết kế thì solver (V43) lên trước (xem §4).
2. **V43 = solver** — đặc tả đã vá (Phiên 10 §1.3.4 + §7.6) kèm 2 đính chính vị trí ở §1.3.1/§1.3.2: thêm `'vinegar'` vào union sampleKind **:37** (map → `acid_weak`; nhánh này hôm nay không tới được từ UI); khối phân loại **if/else :220–235** (khai báo :217) sửa theo sampleKind (hcl → acid_strong; ch3cooh/vinegar/lemon → acid_weak; naoh/limewater → base_strong; soap → base_weak; water/custom → theo pH như hiện tại, neutral 6,8–7,2); test NaOH pH 8 dựng qua `phSetting = 8` / `hydrogenIonM = 1e-8` (override :173–176; kẹp `Math.max(1e-5, ...)` ở :185 chỉ xuống tới pH 9,0 qua concentrationM); +2 test biên (NaOH 0,1 M → base_strong pH 13,00; nước cất → neutral), tổng **7 test**; ghi rõ giới hạn fallback water/custom; nhãn "giả định — cần xác nhận" cho 4 preset pH cố định; chuyển tripwire "giấy quỳ" của script V38 thành assert phủ định; lập bảng tổng giả định lab 34 mục thành file riêng. Không đổi cách tính pH (đã đúng), không đổi guard WF-15.
3. **V44 = PHM** (follow-up).
4. Sau đó: WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 gộp (live region cục bộ + dedup theo chuỗi; 5 điểm kiểm computed-style bằng trình duyệt thật ở cả 2 theme) → rubric C-20 (ràng buộc S-17 + quyết user ở §6) → nhóm guard → S-9/S-10 → N-5b (châm đèn bằng tay, cần thiết kế) → cử chỉ kệ #19 (gồm UD-N-6 toast) → mô hình nhiệt #20.
5. Hàng đợi **"gộp vào vòng gần nhất chạm dây nối đó, không mở vòng riêng"**: KT-11-S-2 (truyền `parentConfirmed` thật qua `onConsent` — vòng chạm dây nối đồng ý; kèm cập nhật comment header `PrivacyPolicyModal.tsx:9–10` mô tả hành vi cũ); KT-11-S-3 (cổng G6 nhạy wall-clock — vòng chạm `HtmlEquipmentModuleRegistry`/script equipment: warm-up / trung bình 3 lần / nới ngưỡng).
6. Hàng đợi **vòng doc**: CM-11-G-9 (catalog map detail rows — WF04-STEP-02 đã xác nhận lỗi thời; WF05-STEP-02/03 đối chiếu lại guard hiện tại); UD-11-S-4 phần hướng dẫn từng trình duyệt cho "xóa dữ liệu trang web"; CM-09-S-3 (WF-15 `:1641` "~ 11" → "~ 11,5" — vòng chạm WF-15 tiếp theo hoặc vòng doc sau).
7. UD-07-S-1 (mở rộng bán kính cầm lại / toast) chưa đánh số — vòng nào chạm nhánh cầm thì quyết.

**Bảng đánh lại số (để phiên sau khỏi nhầm):** A3: V43 cũ → **V41** · WF-05 b2: V41 cũ → **V42** · solver: V42 cũ → **V43** · PHM: V44 giữ nguyên. Mọi tham chiếu "V42 solver" / "V43 A3" trong biên bản Phiên 09/10 là theo số cũ; từ phiên này dùng số mới. Biên bản lịch sử không sửa ngược.

## 3. Quyết định: Vòng 41 = A3 (KT-03 — không xoay vật con đang gắn khi đang cầm)

**Phạm vi đóng băng:**

**A. Code — 1 điều kiện + test khóa.** `decideRotateTarget` (`handMath.ts:1507–1525`), nhánh holding `if (held)` :1514–1524: khi `held.attachedToInstanceId` khác null (vật con đang gắn — vd. slot `inside-vessel`) thì trả null (không bắt đầu phiên xoay), đối xứng với nhánh chưa cầm (:1531–1533) đã bỏ qua `attachedToInstanceId` và `shelf`. Không chạm logic khác. Test khóa (script mới `scripts/verify-vong41-a3.ts`): (1) cầm vật con inside-vessel + chụm 2 tay → `decideRotateTarget` trả null, không bắt đầu phiên xoay; (2) hồi quy: cầm vật top-level + chụm 2 tay → vẫn xoay được; (3) hồi quy: chưa cầm vật top-level gần trung điểm → vẫn xoay được. (Căn cứ: A3 từ V31; `handMath.ts:1507–1525` vs `:1531–1533`; góc xoay commit mỗi 100 ms `handSession.ts:843` — góc của vật con đang gắn bị reconcile nuốt nên không được commit xoay độc lập.)

**B. Harness — sửa check §6 script V40 (KT-11-S-1 / TQ-11-S-4).** `scripts/verify-vong40-n2.ts:287–296`: đếm "(V40)" chỉ trong các file `hoi-dong/` tới Phiên 10 (hoặc neo theo danh sách file cố định), không đếm các phiên sau. Tiêu chí nghiệm thu: script V40 về 78/0 **và giữ xanh khi Phiên 12 thêm báo cáo**. (Theo KT-08-S-1: vòng chạm nội dung script khóa thì cập nhật script đó.)

**C. Mục doc (5 sửa, mỗi sửa 1 dòng/câu).**
- C1. Roadmap `HAND_ROADMAP_IRONMAN.md` :13 "(Vòng 1–39)" → "(Vòng 1–41)" + header :3 → "Vòng 1–41" khi chốt vòng (TQ-11-S-1).
- C2. Doc V39 `INTL_VONG39_WF04_CHU.md` :93 "thực tế 31 dòng chạm" → "thực tế 32 dòng chạm" (TQ-11-S-2).
- C3. Tài liệu giáo viên §2.3 `:28`: "nhà trường đang xem lại cách tính này" → "cách tính này đang chờ xác nhận trước khi WF-04 vào pilot" (CM-11-G-7 — bỏ chủ ngữ sai).
- C4. Tài liệu giáo viên §3 +1 câu: tắt camera rồi bật lại trong cùng tab **KHÔNG** hỏi lại — muốn hỏi lại khi đổi học sinh thì phải đóng tab (UD-11-S-2).
- C5. Tài liệu giáo viên §3 +1 câu cảnh báo: xóa dữ liệu trang web cũng đặt lại công tắc giáo viên — bật lại công tắc sau khi xóa (UD-11-S-4, phần cảnh báo).

**D. Ma trận + kế hoạch đo.**
- D1. Thêm hàng mục đo mới về đồng ý camera trên trình duyệt thật (UD-11-S-6) với số parent chốt ở §7.2 — nội dung: mở modal, tick checkbox phụ huynh thì nút Đồng ý mở khóa; tắt camera rồi bật lại cùng tab không hỏi lại; đóng tab thì hỏi lại; công tắc giáo viên vẫn khóa được.
- D2. Doc V41 ghi kế hoạch đo đợt đầu đã sửa: **nhóm mắt-browser + D-33** (D-32 rời đợt đầu, chỉ đo được khi WF-04 vào pilot — UD-11-S-5).

**E. Mục doc bắt buộc của vòng.** Doc mới `docs/implementation/INTL_VONG41_A3.md` (theo quy tắc vòng từ V32) + kiểm trigger ở cuối vòng.

**Không chạm:** WF-05 b2 (chờ thiết kế), solver, rubric, KT-04+KT-05, N-5b, cử chỉ kệ.

**Kiểm chứng vòng:** script V41 mới + tsc 0 + build 0 + chunk < 1.048.576 B (báo động nếu > 1.030.000 B) + battery toàn bộ script exit 0 (kể cả V40 sau khi sửa §6) + i18n 260/0/1.

## 4. Phương án dự phòng

- Nếu V41 (A3) gặp vướng (vd. điều kiện `attachedToInstanceId` không đủ để phân biệt vật con đang gắn — cần kiểm thêm `attachmentSlot`): dừng, báo parent, không mở rộng phạm vi sang WF-05 hay solver.
- Nếu tới lượt V42 mà vẫn chưa có file thiết kế WF-05 b2: solver (V43) lên trước, WF-05 b2 lùi 1 vòng — giữ nguyên điều kiện tiên quyết, không giao khi chưa có thiết kế. (Kế thừa Phiên 10 §4, cập nhật số mới.)
- Nếu check V40 §6 sau khi sửa vẫn đỏ khi Phiên 12 chạy: đó là lỗi harness của V41, vòng chạm harness gần nhất sửa tiếp — không mở vòng riêng chỉ vì harness.

## 5. Bất đồng còn tồn tại (ghi rõ, không giấu)

- **5.1 Đánh số vòng.** Điều hành quyết A3 lấy số V41 (đánh lại WF-05 b2 → V42, solver → V43, PHM → V44) theo tiền lệ V39 (chèn vòng thì đánh lại theo thứ tự triển khai). Nhiệm vụ giao phiên gọi "A3 (V43)" theo nhãn cũ. Cần parent xác nhận ở §7.1 — nếu parent muốn giữ nhãn cũ thì A3 triển khai với tên V43 ngoài thứ tự, và mọi tham chiếu "V42 solver" trong biên bản Phiên 09/10 giữ nguyên.
- **5.2 Mục đo mới (UD-11-S-6) chưa đánh số.** Ứng dụng yêu cầu không tự đánh số D-45 trong báo cáo để tránh làm lệch hồ sơ; parent đánh số ở §7.2.
- **5.3 Rubric C-20.** Hội đồng không quyết (cần user xác nhận (a)+(c) với chia lại trọng số 100/2 — xem §6). Parent nghiêng (a)+(c) từ Phiên 10; CM-11-N-1 bổ sung điều kiện chia lại trọng số và sửa chênh lệch (b) thành 11,67.
- **5.4 Dissent kế thừa (không thay đổi).** Thời điểm vòng doc (dời 4 lần); xếp hạng xuyên phạm vi; Ứng dụng từng muốn V39 gộp vào vòng khác (đã phán tách riêng ở Phiên 09); thứ tự N-5b vs cử chỉ kệ có thể đổi cho nhau.
- **5.5 CM-11-G-9 chưa đóng hẳn.** Chỉ 1/3 hàng catalog map được kiểm trong phiên này (WF04-STEP-02 đã xác nhận lỗi thời); 2 hàng WF-05 để vòng doc đầy đủ — không coi là đã đóng.

## 6. Điều kiện dừng + việc chờ

- **CHƯA đạt "HOÀN THIỆN (local)"** (§3 điều lệ): 2 nghiêm trọng kế thừa MỞ (S-17; UD-N-1 chưa lên web) + 3 nên sửa mới (KT-11-S-1 gộp V41; KT-11-S-2/S-3 hàng đợi) + backlog V42–V44 và các mục sau vẫn mở.
- **Chờ người (không quyết ở hội đồng):** (1) rubric C-20 — user xác nhận (a)+(c) với chia lại trọng số 100/2 trước vòng C-20 (đã đưa vào báo cáo sáng 28/11); (2) merge/deploy Vòng 6–40 — user quyết (đã đưa vào báo cáo sáng 28/11); (3) N-2-approval — nhà trường duyệt văn bản + mẫu đơn phụ huynh; (4) INT-11 — giáo viên duyệt mapping chương trình.
- **"Chưa đo":** 44/44 mục vẫn "Chưa đo" (0 đã đo); đợt đầu sau merge = nhóm mắt-browser + D-33 (D-32 đã rời đợt đầu — §3.D2); mục đo mới (UD-11-S-6) chờ parent đánh số rồi thêm vào ma trận §4 trong V41.
- **Chunk:** 1.002.088 B = 95,6% trần; dư 46.488 B tới trần, 27.912 B tới ngưỡng báo động 1.030.000 B. V41–V44 theo đặc tả hiện tại không cần thêm dependency.

## 7. Điểm cần parent quyết cuối

- **7.1** Xác nhận A3 = Vòng 41 và đánh lại số (WF-05 b2 → V42, solver → V43, PHM → V44) — hay giữ nhãn cũ (A3 = V43, V41/V42 chờ)? (Điều hành đề xuất đánh lại theo thứ tự triển khai.)
- **7.2** Đánh số mục đo mới UD-11-S-6 (đề xuất D-45 — số tiếp theo còn trống) để V41 thêm hàng vào ma trận §4.
- **7.3** Xác nhận phạm vi V41 §3 (A–E), gồm việc gộp fix harness V40 §6 (B) và 5 sửa doc (C1–C5) vào vòng A3.
- **7.4** Xác nhận fallback mới ở §4: nếu tới lượt V42 vẫn chưa có thiết kế WF-05 b2 thì solver (V43) lên trước.
- **7.5** Xác nhận điều kiện dừng §6: chưa hoàn thiện, tiếp tục vòng lặp.
- **7.6** (Ghi nhận, không cần quyết mới) Việc chờ user — rubric C-20 và merge/deploy — đã đưa vào báo cáo sáng 28/11; hội đồng không quyết lại ở đây.

---

## Phụ lục — Bằng chứng kiểm chứng trong phiên này (Điều hành tự chạy/đọc)

- 4 báo cáo đọc trực tiếp toàn văn: 01 (262 dòng), 02 (218 dòng), 03 (516 dòng), 04 (129 dòng).
- Chạy script V40: 77 PASSED / 1 FAILED — FAILED duy nhất: `hoi-dong/ giữ nguyên 31 điểm "(V40)" lịch sử (không sửa) — đếm được 63` (lúc chạy; sau khi viết biên bản này đếm = 69 vì biên bản thêm 6 dòng — càng chứng minh check này không bao giờ xanh lại được nếu không sửa).
- Chạy script equipment riêng: 59/59.
- Đọc code thật: `ChemicalSolutionSolver.ts` (:37/:41, :173–176, :180/:185, :191, :217, :220–235); `AssemblySystem.ts` (:1195–1202, :1203–1236, :1204, :1209–1213); `handMath.ts` (RotateTargetCandidate :1487–1493; `decideRotateTarget` :1507–1525, nhánh holding :1514–1524, nhánh chưa cầm :1531–1533); `handSession.ts` (:843); `App.tsx` (:6572–6590, :6598, :6751); `PrivacyPolicyModal.tsx` (`src/components/modals/`: :26, :39, :89, :122–123); `HtmlEquipmentModuleRegistry.ts` (:1803); `autoGrader.ts` (:17–20, :175–183, :218, :221); `ExperimentWorkflows.ts` (:441–443, :475–480, :575); `guidePilotConfig.ts` (`src/components/panels/`); `MA_TRAN_WF_TAY.md` (:94–97, §4 :60); `HUONG_DAN_GIAO_VIEN_TAY.md` (:28, grep "công tắc" = 0); `INTL_VONG39_WF04_CHU.md` (:43, :93); `HAND_ROADMAP_IRONMAN.md` (:3, :13); `INTL_VONG40_N2.md` §1 (156 dòng / 16 file — cộng lại đúng).
