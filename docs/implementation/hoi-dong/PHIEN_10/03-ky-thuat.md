# BÁO CÁO KỸ THUẬT — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 10

**Ngày:** 2026-11-28
**Người lập:** AI Kỹ thuật (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.3)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc đánh giá + phương pháp

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–39 + Iron Man GĐ1–GĐ5, local only, chưa đẩy GitHub.
- Vòng 39 (dọn chữ WF-04 + tài liệu giáo viên, phạm vi mở rộng theo Phiên 09 §3) đã xong; parent đã kiểm chứng: script V39 62/0, tsc 0, build 0, chunk 1.001.898 B, battery 75/75, i18n 260/0/1, V37 46/0, V34 89/0.
- **Phương pháp:** tự đọc code + tài liệu thật và chạy kiểm định thật; không làm việc từ bản tóm tắt của ai khác. Mọi số test/chunk dưới đây là số chạy lại trong phiên này. Chỉ đọc, đánh giá, chạy kiểm định — không sửa code/doc/script, không git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
- Đã đọc toàn văn: điều lệ §1.3 + §6, biên bản Phiên 09 (`05-dieu-hanh-quyet-dinh.md` toàn văn, gồm §1.3.3, §2 #14, §3), doc V39 (`INTL_VONG39_WF04_CHU.md`), script V39 (`scripts/verify-vong39-wf04-chu.ts` toàn văn), script V37 §3 (`scripts/verify-vong37-doc-s18.ts:221–275`).

**Tổng số phát hiện phiên này: 0 nghiêm trọng / 3 nên sửa / 6 ghi chú.**

| Mức | Số | Nhãn |
|---|---|---|
| Nghiêm trọng | 0 | — |
| Nên sửa | 3 | KT-10-S-1, KT-10-S-2, KT-10-S-3 |
| Ghi chú | 6 | KT-10-G-1 … KT-10-G-6 |

## 1. Lệnh đã chạy thật và kết quả (số thật phiên này, không sao chép số của parent/V39)

Chạy trong `~/workspace/openlab-3d-v250-run`, ngày 2026-11-28:

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0 (3,63 s); chunk chính `dist/assets/index-t3FqPVyj.js` = **1.001.898 B** (trần 1.048.576 B, dư **46.678 B** = 4,45%) |
| `npx tsx scripts/verify-vong39-wf04-chu.ts` | **62 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 |
| `npx tsx scripts/verify-i18n.ts` | **260 PASSED, 0 FAILED, 1 SKIPPED**, exit 0 |
| `npx tsx scripts/verify-vong32-rotate-race.ts` | **89 PASSED, 0 FAILED**, exit 0 |
| `npx tsx scripts/verify-vong33-a2-shelf.ts` | **73 PASSED, 0 FAILED**, exit 0 |
| `npx tsx scripts/verify-vong34-wf04-honest.ts` | **89 PASSED, 0 FAILED**, exit 0 |
| `npx tsx scripts/verify-vong35-wf05-step1.ts` | **93 PASSED, 0 FAILED**, exit 0 |
| `npx tsx scripts/verify-vong36-kt02-s4.ts` | **77 PASSED, 0 FAILED**, exit 0 |
| `npx tsx scripts/verify-vong37-doc-s18.ts` | **46 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 |
| `npx tsx scripts/verify-vong38-wf15.ts` | **55 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 |
| **Toàn bộ battery `scripts/verify-*.ts`** | **75/75 script exit 0, 0 FAIL** — chạy lại toàn bộ trong phiên này (xem ghi chú phương pháp dưới) |

Tất cả các số trên khớp đúng số parent đã kiểm chứng (V39 62/0, i18n 260/0/1, V32 89/0, V33 73/0, V34 89/0, V35 93/0, V36 77/0, V37 46/0, V38 55/0, chunk 1.001.898 B, battery 75/75). Đếm tĩnh: 75 file `scripts/verify-*.ts` tồn tại, khớp số battery.

**Ghi chú phương pháp về battery (ghi rõ, không giấu):** lần chạy battery đầu (xargs -P 4, ghi `exit=$?` sau pipeline `npx tsx … | tail | tr`) có lỗi harness của chính tôi — `$?` sau pipeline trả về exit của `tr` (luôn 0) chứ không phải của `tsx`, nên cột exit của lần đó không có giá trị chứng minh. Tôi đã khắc phục bằng cách kiểm tra nội dung log: 56 script in tổng kết dạng `N PASSED, 0 FAILED` (57 lượt nhắc `FAILED` trong log, tất cả đều là `0 FAILED`, không có lượt nào khác 0); 19 script còn lại không in tổng kết dạng đó trong 3 dòng cuối nên đã **chạy lại riêng từng script với exit code bắt đúng** (`npx tsx scripts/<file> > log 2>&1; echo $?`) — **19/19 exit 0**. Kết luận 75/75 đứng trên cả hai lớp bằng chứng này, không dựa vào cột exit lỗi của lần chạy đầu.

## 2. Phát hiện mức nên sửa

### KT-10-S-1 — Lệch chuẩn script "tới đích": văn bản đóng băng ma trận mâu thuẫn đặc tả grep = 0 (cần 1 quyết định ở vòng sau)

- **Vị trí:** `docs/implementation/MA_TRAN_WF_TAY.md:18` (hàng WF-04 b.3) vs đặc tả script ở Phiên 09 §3 ("grep 'tới đích' = 0 trong `MA_TRAN_WF_TAY.md`").
- **Hành vi hiện tại:** hàng ma trận :18 viết: "…Không có máng/vạch đích nên không có thao tác 'thả bi tới đích'." — cụm 'thả bi tới đích' nằm TRONG câu phủ định. Script V39 (§2) kiểm theo ý đồ: "tới đích" đúng 1 lần trong ma trận, đúng tại hàng WF-04 b.3 trong câu phủ định, = 0 ở mọi nơi khác — script chạy xanh 62/0. Doc V39 §5 đã ghi rõ lệch chuẩn này.
- **Hành vi đúng:** một trong hai phải đổi để hết mâu thuẫn theo đúng chữ: (a) đổi chữ hàng ma trận để đạt grep = 0 (vd. bỏ cụm trong ngoặc kép, viết "không có thao tác thả bi tới vạch đích" bằng cách khác không chứa chuỗi 'tới đích'), hoặc (b) sửa đặc tả script thành "đúng 1 lần trong câu phủ định" (tức là chuẩn hóa cách kiểm hiện tại của script V39).
- **Đề xuất sửa:** không sửa gì trong V39 (V39 giữ văn bản đóng băng là đúng — nội dung thắng đặc tả script). Ghi quyết định (a) hay (b) vào biên bản Phiên 10 để vòng nào chạm ma trận tiếp theo thực hiện; không để lệch chuẩn này trôi không quyết như S-3 đã từng trôi 2 phiên.

### KT-10-S-2 — Doc V39 §2: tổng "31 dòng chạm" sai số học, các hàng cộng lại = 32

- **Vị trí:** `docs/implementation/INTL_VONG39_WF04_CHU.md` §2, dòng tổng ("**31 dòng chạm** + 1 bảng chủ + 1 ghi chú đính chính, 12 file").
- **Hành vi hiện tại:** cộng các hàng trong chính bảng đó: A code/i18n 8 + A ma trận 2 + A tài liệu giáo viên 4 + B 0 + C 1 + D 1 + E 7 + F 2 + G 2 + H 2 + I 1 + J 1 + K 1 = **32**, không phải 31. Từng hàng kiểm lại đều đúng vị trí: C là dòng §3 N-2 (`HUONG_DAN_GIAO_VIEN_TAY.md:37`), khác dòng INT-11 của mục A (`:39`); I là dòng mới `:38` (câu nút kiềm) — 3 dòng §3 liên tiếp :37/:38/:39 đều đã chạm, không có trùng lặp nào để trừ 1. Số file "12 file" kiểm lại đúng (ExperimentWorkflows.ts, vi.ts, en.ts, MA_TRAN_WF_TAY.md, HUONG_DAN_GIAO_VIEN_TAY.md, HAND_ROADMAP_IRONMAN.md, HAND_GD5_ROTATE_PULL_DESIGN.md, INTL_VONG29…, INTL_VONG31…, HAND_GD5_PULL_APART.md, INTL_VONG37_DOC.md, GOAL.md).
- **Hành vi đúng:** tổng phải là **32 dòng chạm** (hoặc bảng phải chỉ ra hàng nào tính trùng — không có hàng nào trùng).
- **Đề xuất sửa:** đính chính 1 số trong doc V39 §2 ("31" → "32") bằng ghi chú, không sửa ngược nội dung khác. Bài học V37 (vượt cap 6 vì đếm sai) cho thấy đếm dòng chạm phải đúng tuyệt đối — con số này sẽ được các vòng sau dùng làm căn cứ cap.

### KT-10-S-3 — KT-09-S-1 đếm sai: "13/17 đầy đủ" — đếm đúng là 12/17 (12 đầy đủ + 1 nửa vời + 4 không có)

- **Vị trí:** biên bản Phiên 09 §1.2 (KT-09-S-1) và §1.3.3 ("13/17 đầy đủ + 1 nửa vời + 4 không có").
- **Hành vi hiện tại:** 13 + 1 + 4 = 18, trong khi `grep -rn "outline-none" src/` chỉ có **17 dòng**. Đếm lại từng điểm bằng cách đọc toàn bộ biểu thức `className` (nhiều chỗ là template literal đa dòng — đếm theo dòng đơn sẽ bỏ lọt `focus:border` ở dòng tiếp theo):
  - Đầy đủ (có `focus:border`/`focus:ring` trong cùng className): 12 — `EquipmentPreviewPanel.tsx:579`, `NeuralDeviceNetworkModal.tsx:2094, :2201, :2228`, `ProjectStorageModals.tsx:110` (focus:border cả 2 theme, :112–:114), `AssetExplorerPanel.tsx:276, :354`, `BottomWorkspaceTray.tsx:360`, `DeviceControlInspector.tsx:815`, `StudentEquipmentSidebar.tsx:382, :628` (focus:border cả 2 theme, :630–:632), `LabViewport3D.tsx:13870`.
  - Nửa vời: 1 — `StudentGuidedStepPanel.tsx:236` (chỉ nhánh dark có `focus:border-[#41D9F5]`; nhánh light không có `focus:*` nào).
  - Không có chỉ báo focus thay thế: 4 — `LabVideoRecorderModal.tsx:552`, `NeuralDeviceNetworkModal.tsx:1979`, `LabViewport3D.tsx:13901`, `LabViewport3D.tsx:15415` (xem KT-10-G-1 về luận điểm cascade-layer).
  - 12 + 1 + 4 = 17, khớp tổng số dòng grep.
- **Hành vi đúng:** "12/17 đầy đủ + 1 nửa vời + 4 không có". Nguyên nhân sai số có thể là đếm số lần xuất hiện `focus:border` thay vì đếm theo phần tử (vd. `:382` có `focus:border` ở cả 2 nhánh trên 2 dòng khác nhau).
- **Đề xuất sửa:** đính chính con số trong hồ sơ (biên bản Phiên 09, và §2 #14 khi giao vòng gộp). **Phạm vi vòng gộp KT-04+KT-05 không đổi** — danh sách 5 điểm cần kiểm (:552, :1979, :13901, :15415, :236 ở cả 2 theme) vẫn đúng y nguyên; chỉ tổng số "đầy đủ" là sai.

## 3. Phát hiện mức ghi chú

### KT-10-G-1 — Luận điểm cascade-layer (:focus-visible toàn cục thắng Tailwind outline-none): bằng chứng tĩnh nay mạnh hơn, nhưng VẪN CHƯA kiểm bằng trình duyệt thật

- **Vị trí:** `src/index.css:36–39` (`:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }`); các điểm `outline-none`/`focus:outline-none` (xem KT-10-S-3); Tailwind v4.3.3 (`package.json`: `tailwindcss: ^4.3.3`, `src/index.css:1` `@import "tailwindcss"`).
- **Hành vi hiện tại / bằng chứng mới trong phiên này:** kiểm tra file build thật `dist/assets/index-DY5mffuK.css` (222.284 ký tự) bằng đếm ngoặc cân bằng:
  - `@layer utilities` mở ở ký tự 12339, đóng ở 214662.
  - `.outline-none` (ký tự 179414) và `.focus\:outline-none:focus` (ký tự 206832) đều **nằm trong** `@layer utilities`.
  - Quy tắc `:focus-visible{outline-offset:2px;outline:3px solid #38bdf8}` ở ký tự 215264 — **nằm ngoài mọi `@layer`** (sau khi utilities đóng ở 214662), tức là unlayered.
  - Theo cascade CSS, style unlayered thắng style có layer **bất kể specificity** — nên quy tắc toàn cục thắng cả `.outline-none` (0,1,0) lẫn `.focus\:outline-none:focus` (0,2,0). Lưu ý thêm: Tailwind v4 biên dịch `outline-none` chỉ thành `outline-style: none`, trong khi quy tắc toàn cục dùng shorthand `outline:` (đặt cả style + width + color) nên khi thắng sẽ hiện outline 3 px #38bdf8 đầy đủ.
  - Đây là bằng chứng tĩnh mạnh hơn hẳn lập luận "đọc source" của Phiên 08/09.
- **Hành vi đúng:** vẫn cần **kiểm bằng trình duyệt thật** (computed-style khi focus bằng phím trên 5 điểm, cả 2 theme) trước khi coi 5 điểm là "đã đóng" — đúng như Phiên 09 §1.3.3 đã kết luận. **Ghi rõ: chưa kiểm bằng trình duyệt thật ở đây** (subagent không có trình duyệt live; chỉ kiểm được file CSS build).
- **Lưu ý thêm (không phải lỗi):** `:focus-visible` theo thiết kế chỉ khớp khi focus bằng bàn phím (hoặc focus lập trình) — bấm chuột vào input thường KHÔNG hiện outline. Với WCAG 2.4.7 (tiêu chí về bàn phím) thì phủ keyboard là đủ; nhưng về cảm nhận thì người dùng chuột sẽ không thấy chỉ báo focus ở 4 điểm không có thay thế. Vòng gộp vẫn phải làm kiểm tra bằng mắt/computed-style ở 5 điểm như Phiên 09 §2 #14 đã chốt — kiểm tra đó nay có cơ sở tĩnh ủng hộ, không phải để "chứng minh lại từ đầu".

### KT-10-G-2 — Cập nhật script V37 do V39 làm (1 chuỗi khóa UD-S-14): đúng 1 chuỗi, script chạy lại xanh — với giới hạn chứng minh

- **Vị trí:** `scripts/verify-vong37-doc-s18.ts:243–245` (§3, check UD-S-14).
- **Hành vi hiện tại:** check nay assert chuỗi mới `'bấm lại ngay tại chỗ: đặt lại đồng hồ rồi bấm giờ lại'` (khớp chuỗi V39 đổi ở `ExperimentWorkflows.ts:480`); grep `"thả lại viên bi"` trong toàn bộ script V37 = **0 trúng** (chuỗi cũ đã hết); các check khác trong §3 không đổi (CM-S4, UD-S-15, CM-S6 — khóa các chuỗi V39 không chạm: title b.1, suggestedAction b.1, "quãng đường dài hơn", "chưa kể sai số phản ứng bấm tay"); tổng `check(` trong file = 47 lượt (gồm 1 dòng định nghĩa hàm) → 46 check; chạy lại thật: **46 PASSED, 0 FAILED, 0 SKIPPED**, exit 0.
- **Hành vi đúng:** đúng quy tắc KT-08-S-1 (vòng nào chạm nội dung script khóa thì sửa script đó); không đổi logic/số check nào.
- **Giới hạn chứng minh (ghi rõ, không giấu):** bản sao chạy thử **không có `.git`** nên không tạo được diff thật để chứng minh "chỉ đổi đúng 1 chuỗi". Kết luận trên dựa trên trạng thái hiện tại (grep chuỗi cũ = 0, chuỗi mới đúng 1 chỗ, các check còn lại khớp nội dung V37 khóa) + chạy lại xanh — đủ để tin, nhưng không phải bằng chứng diff. Nếu parent cần diff tuyệt đối thì phải đối chiếu với bản V37 trước V39 (không có trong bản sao này).

### KT-10-G-3 — Trigger kéo vòng doc (§6 điều lệ, chữ (b) mới): KHÔNG kích hoạt ở V39

- **(a) Dời ≥ 2 địa chỉ chuẩn: 0.** V39 không thêm/xóa dòng nào trong file code chứa địa chỉ chuẩn. `ExperimentWorkflows.ts`/`vi.ts`/`en.ts` chỉ đổi chuỗi trong dòng (WF-04 vẫn đúng :429/:430/:455/:458/:472/:480, `vi.ts:381`, `en.ts:375` — kiểm bằng grep thật). Ma trận thêm §4 bảng chủ ở cuối file (`MA_TRAN_WF_TAY.md:56`, file 107 dòng) — thêm sau toàn bộ nội dung cũ nên không dời dòng nào phía trên; các vị trí ma trận V39 ghi (:18 hàng WF-04 b.3, :32 WF-15, :34 đếm 14/15, :42 §2a `:304`, header :3 "44 mục") kiểm lại bằng `grep -n` đều còn đúng vị trí. Tài liệu giáo viên thêm 1 dòng mới ở §3 (`:38`, câu nút kiềm) — file này không chứa địa chỉ chuẩn nào. GOAL.md sửa tại chỗ 2 dòng.
- **(b) ≥ 2 địa chỉ chết phân biệt mới: 0.** V39 không phát hiện địa chỉ chết mới nào trong lúc làm; các nhắc `:878` còn lại đều đã biết từ trước hoặc giữ có chủ ý (xem KT-10-G-6). 3 chỗ `:878` lịch sử + comment `handSession.ts:434` đã được ghi đầy đủ trong doc V39 §4.
- **(c) Mục doc có tên: có** — `docs/implementation/INTL_VONG39_WF04_CHU.md` đầy đủ (§0 số thật, §1 phạm vi A–L, §2 bảng đếm, §3 đính chính phân loại doc V38 §5 mục 2, §4 ba chỗ `:878` giữ nguyên, §5 ghi nhận thêm).
- **Kết luận:** trigger KHÔNG kích hoạt; không kéo vòng doc riêng sau V39. Điểm mở duy nhất liên quan là KT-10-S-1 (lệch chuẩn script "tới đích") — đó là mâu thuẫn đặc tả cần quyết, không phải địa chỉ chết, nên không tính vào trigger (b).

### KT-10-G-4 — Chunk 1.001.898 B, dư 46.678 B: đủ cho V40–V44, nhưng trần đã ở 95,5%

- **Vị trí:** `dist/assets/index-t3FqPVyj.js` = 1.001.898 B (đo thật sau build phiên này); trần điều lệ 1.048.576 B.
- **Hành vi hiện tại / lịch sử:** V34 997.770 B → V35 1.001.703 B (+3.933) → V36–V39 giữ nguyên 1.001.898 B (+195 ở V36, rồi phẳng 3 vòng chỉ-chữ liên tiếp). Các vòng sắp tới đều nhỏ và không thêm dependency: V40 N-2 (UI đồng ý camera + checkbox), V41 WF-05 bước 2 (viết lại guard/công thức), V42 solver (switch ~10–15 dòng + test), V43 A3 (1 điều kiện), V44 PHM (test runtime + cảnh báo). Ước lượng tổng V40–V44 thêm vài KB — dư 46.678 B là đủ.
- **Hành vi đúng / cảnh báo:** đủ dư cho V40–V44, nhưng bất kỳ vòng nào sau đó thêm thư viện mới (vd. thư viện xAPI, chart, đo lường) đều có thể thổi trần. Đề xuất: vòng nào thêm dependency phải ghi ước lượng chunk trước khi làm; nếu chunk vượt 1.030.000 B thì báo động trước khi chạm trần. Ngoài ra build vẫn in cảnh báo chunk > 500 kB (chunk `three` 825,76 kB, `LabViewport3D` 403,80 kB tách riêng) — cảnh báo có từ trước, không phải do V39 gây ra.

### KT-10-G-5 — i18n sau V39: sạch trong phạm vi V39; các mục còn lại đã hoãn đúng, không phải lỗi V39

- **Vị trí / bằng chứng:** `verify-i18n` chạy lại thật: **260 PASSED, 0 FAILED, 1 SKIPPED** (N10 modal cần `window`), exit 0. Grep toàn `src/`: `"thả viên bi"` / `"Thả viên bi"` / `"tới đích"` = 0 trúng; `"release the ball"` = 0; `phHcl` = 0 và `"giấy quỳ"` = 0 trong `ExperimentWorkflows.ts` (khớp kiểm chứng parent ở V38). Mirror i18n s3f đúng: `vi.ts:381` + `en.ts:375`, giữ params `{p0}/{p1}/{p2}`; title b.3 hai ngôn ngữ viết "Δt" Unicode, `$` = 0 (`ExperimentWorkflows.ts:429–430`).
- **Còn lại có chủ ý, không phải sót của V39:** (1) `"thả bi"` còn 2 chỗ trong `src/` — `suggestedActionVi` WF-04 b.3 (`ExperimentWorkflows.ts:435`, "Bỏ qua việc thả bi — …", hành động phủ định có chủ ý, script V37 §3 khóa) và câu an toàn trong `StudentModalsAndSubViews.tsx:315` ("Không thả bi thép rơi tự do…", ngữ cảnh khác). (2) WF-15 b.3 `:1641` vẫn "~ 11" (CM-09-S-3, đã quyết để vòng chạm WF-15 sau — V39 không chạm WF-15 là đúng). (3) Hint WF-15 b.3 `:1654` vẫn "(Axit / Nước cất / Kiềm)" chung chung (UD-09-G-6, để vòng chạm WF-15 sau). (4) KT-04: chuỗi tiếng Việt hardcode trong `HandCameraPanel.tsx` vẫn còn (vd. `:177` `'Đang nạp mô hình nhận diện tay…'`, `:469` `'Đang mở camera…'`) — đó chính là phạm vi vòng gộp KT-04+KT-05 sắp tới, không phải việc V39.
- **Đề xuất:** không sửa gì thêm ở V39; giữ các mục (2)(3)(4) trong backlog đúng vị trí đã chốt.

### KT-10-G-6 — Các nhắc `:878` / `:2767–2780` / `HandCameraPanel.tsx:38` còn lại trong docs: toàn bộ là lịch sử hoặc giữ có chủ ý — phiên sau không gắn cờ lại

- **Vị trí / bằng chứng:** grep toàn `docs/` + `src/` + `scripts/`:
  - `:878` còn lại: `HAND_GD5_ROTATE_PULL_DESIGN.md:50` (bảng snapshot §1.1), `INTL_VONG33_A2_SHELF.md:12` (tiêu đề doc V33), `INTL_VONG36_KT02_S4.md:32` (nội dung doc V36), comment `handSession.ts:434` (khóa cặp script V37 §6: `verify-vong37-doc-s18.ts:308–309` assert đúng chuỗi đó) — cả 4 đã ghi trong doc V39 §4; cộng các nhắc trong **biên bản các phiên cũ** (Phiên 07/08 — vd. `PHIÊN_07/01-tong-quan.md`, `PHIÊN_08/05-dieu-hanh-quyet-dinh.md`) và trong **điều lệ §6** (câu ví dụ trigger (b) trích `:878` làm ví dụ đếm — đó là chữ của điều lệ, không phải địa chỉ chết).
  - `:2767–2780` còn lại: doc V36 §2.3 (giữ có chủ ý theo doc V38 §5 mục 3) + biên bản phiên cũ.
  - `HandCameraPanel.tsx:38` còn lại: chỉ trong biên bản phiên cũ (Phiên 05/07/08) — là lịch sử của chính quá trình phát hiện lỗi.
- **Hành vi đúng:** biên bản các phiên là ảnh chụp lịch sử, không sửa ngược (cùng quy tắc với doc V36 §2.3). Quy tắc dọn cụm stale-reference (Phiên 09 §1.3.6, ≥ 5 tham chiếu trong doc đang sống) **chỉ áp cho doc đang sống**, không áp cho biên bản cũ. Ghi rõ ở đây để phiên sau grep thấy các nhắc này thì biết đã kiểm, khỏi gắn cờ lại thành "phát hiện mới".

## 4. Script V39 — tuân thủ quy tắc harness Phiên 08

Đọc toàn bộ `scripts/verify-vong39-wf04-chu.ts` (5 mục §1–§5, 62 check):

- **Tuân thủ quy tắc harness mới (Phiên 08 §1.3.4): CÓ.** §4 hồi quy sub-run (`verify-i18n`, V34, V37) assert bằng **exit 0 + FAILED == 0**, không assert số PASSED tuyệt đối của script con. Parse FAILED theo dòng tổng kết có neo `/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g` lấy match cuối — đúng lưu ý KT-09-G-3 (không parse bằng match cuối của "N FAILED" trần). Số PASSED tuyệt đối (62) chỉ dùng cho chính các check của V39. Trường hợp không parse được tổng kết (`matches.length === 0`) thì `f = -1` → FAIL — fail-closed, đúng.
- **Assert "tới đích đúng 1 lần trong ma trận tại câu phủ định": ĐÚNG Ý ĐỒ.** Văn bản đóng băng của Hội đồng cho hàng WF-04 b.3 chứa cụm đó trong câu phủ định, mâu thuẫn đặc tả script gốc ("grep = 0") theo đúng chữ. V39 giữ văn bản đóng băng (nội dung thắng) và script kiểm đúng ý đồ: `toiDichLines.length === 1 && dòng chứa '| WF-04 |' && dòng chứa "không có thao tác 'thả bi tới đích'"`, đồng thời = 0 ở tài liệu giáo viên, khối WF-04, vi/en. Xem KT-10-S-1 về quyết định còn mở.
- **KHÔNG có assert ":878 = 0 toàn cục" sai quy tắc.** Script §3 assert từng chỗ cụ thể đã sửa thành `:879` (7 chỗ mục E, kiểm bằng chỉ số dòng 0-based: design `:39`/`:318` → `[38]`/`[317]`, V29/V31/pull `:10` → `[9]`) + assert 3 chỗ `:878` lịch sử + comment `:434` được GIỮ NGUYÊN — đúng quy tắc Phiên 09 §1.3.2. Grep xác minh: không có dòng nào trong script assert `!includes(':878')` toàn cục.
- **Điểm nhỏ (không thành phát hiện):** §1 check `count(wf04, 'Bấm lại đồng hồ bấm giây') >= 2` dùng `>=` thay vì `==` — chấp nhận được (khóa tối thiểu 2 lần xuất hiện, không khóa cứng số lần nếu sau này thêm hint tương tự). Đường dẫn GOAL.md `'../goals/…'` tương đối theo CWD — đúng với cách chạy đã ghi trong header file (`npx tsx scripts/verify-vong39-wf04-chu.ts` từ thư mục run copy).

## 5. KT-04 + KT-05 (vòng gộp sắp tới) — kiểm lại toàn bộ bằng đọc code thật

### 5.1 Năm điểm outline-none: 4 chỗ không có chỉ báo thay thế + 1 nửa vời — CÒN ĐÚNG

Chi tiết ở KT-10-S-3 (đếm tổng đúng là 12 đầy đủ, không phải 13). 5 điểm cần kiểm ở vòng gộp không đổi:

| Điểm | Phần tử | Chỉ báo focus thay thế? |
|---|---|---|
| `LabVideoRecorderModal.tsx:552` | `<input>` sửa tiêu đề milestone, `outline-none`, border `#00BCEB` cố định, không `focus:*` | **Không có** |
| `NeuralDeviceNetworkModal.tsx:1979` | `<select>` lọc khối lớp, `focus:outline-none`, không `focus:*` | **Không có** |
| `LabViewport3D.tsx:13901` | `<input type="number">` nhập ml van, `outline-none`, border teal cố định, không `focus:*` | **Không có** |
| `LabViewport3D.tsx:15415` | `<select>` preset quang học, `outline-none`, border sky cố định, không `focus:*` | **Không có** |
| `StudentGuidedStepPanel.tsx:236` | `<select>` chọn thí nghiệm, `focus:outline-none` + `focus:border-[#41D9F5]` **chỉ nhánh dark** (`:238–:240`); nhánh light (`:241`) không có `focus:*` | **Nửa vời (dark-only)** |

### 5.2 Luận điểm cascade-layer: bằng chứng tĩnh mạnh hơn, vẫn chưa kiểm bằng trình duyệt thật

Xem KT-10-G-1. Kết luận giữ nguyên như Phiên 09: tác động sản phẩm hôm nay được cho là nil **nếu** luận điểm đúng — và luận điểm nay có bằng chứng tĩnh từ file build (quy tắc toàn cục unlayered, thắng utilities layer). Nhưng 5 điểm trên **không được coi là "đã đóng"** cho tới khi có kiểm tra computed-style/bằng mắt ở cả 2 theme.

### 5.3 Phương án panel-local: CÒN ĐÚNG

- `<p>` status thật ở `HandCameraPanel.tsx:1085`: `<p className="mt-2 text-[12px] leading-snug text-[#A8BCD5]">{status}</p>` — **chưa có** `role="status"`/`aria-live` (grep `role="status"|aria-live` trong file = 0 trúng). Đặt live region lên chính `<p>` này (2–4 dòng) vẫn là phương án đúng.
- **Dedup theo chuỗi đã có sẵn — KHÔNG phải debounce (đính chính KT-09-S-3 mục 2 còn đúng):** grep `debounce|setTimeout` trong `HandCameraPanel.tsx` = **0 trúng**; cơ chế có sẵn là dedup qua `st.lastStatus` — so sánh trước mỗi `setStatus` tại `:283–284`, `:549–550`, `:572–573`, `:836–837`, `:890–891`. Không cần thêm debounce vì dedup + miền giá trị status hữu hạn (key `layout.hand*`) đã chặn spam thông báo.
- **Props panel thật:** interface `Props` ở `HandCameraPanel.tsx:168–171`, chỉ `onHandEvent` + `onError`; function ở `:173`. Trích dẫn ":74–79" của Phiên 08 là sai (đó là import) — đính chính KT-09-S-3 mục 1 còn đúng.
- **Các đính chính KT-09-S-3 còn lại kiểm lại đúng:** toast `role="status"` ở `LabViewport3D.tsx:13355`, `aria-live="polite"` ở `:13356` (không phải :13356/:13357); biểu thức `shelfLanding` ở `handSession.ts:980–985` (không phải :980–984).
- **Phạm vi vòng gộp giữ nguyên theo Phiên 09 §2 #14:** live region cục bộ trong panel + dedup đã có + kiểm tra bằng mắt/computed-style (focus nút hiệu chuẩn panel phải thấy outline #38bdf8 3 px) tại 5 điểm trên ở cả 2 theme + 9 chuỗi KT-04 vào key `layout.*` vi+en. KHÔNG nối plumbing App → LabViewport3D `:12370`; KHÔNG còn việc focus-visible cho nút panel.

## 6. Kết luận về V39 (tầng kỹ thuật)

V39 triển khai đúng phạm vi mở rộng đã chốt (Phiên 09 §3, parent đã xác nhận): chỉ đổi chữ trong dòng + thêm §4 bảng chủ ở cuối ma trận + 1 dòng mới trong tài liệu giáo viên — không đổi guard/logic/số/preset, không chạm WF-15, không chạm comment `handSession.ts:434`, không dời địa chỉ chuẩn nào, không gây hồi quy đo được (tsc 0, build 0, battery 75/75 chạy lại trong phiên này, i18n 260/0/1, chunk không đổi 1.001.898 B). Script V39 tuân thủ quy tắc harness mới; cập nhật 1 chuỗi trong script V37 là bắt buộc và đúng quy tắc, script V37 chạy lại xanh 46/0/0. Trigger kéo vòng doc không kích hoạt. Ba điểm nên sửa còn lại đều ở tầng hồ sơ/đặc tả (KT-10-S-1 lệch chuẩn script, KT-10-S-2 tổng dòng doc V39, KT-10-S-3 đếm outline-none của Phiên 09) — không có lỗi code nào mới do V39 gây ra.

## 7. Chỉ 1 nguồn thấy

| Phát hiện | Nguồn duy nhất | Ghi chú |
|---|---|---|
| KT-10-S-2 — Doc V39 §2 tổng "31 dòng chạm" sai số học (các hàng cộng lại = 32) | Kỹ thuật (phiên này) | Đọc bảng đếm + đối chiếu từng dòng `:37`/`:38`/`:39` trong tài liệu giáo viên. Cần Điều hành/parent xác nhận đính chính "31" → "32" (hoặc chỉ ra hàng nào tính trùng — tôi không tìm thấy hàng trùng). |
| KT-10-S-3 — KT-09-S-1 đếm "13/17 đầy đủ" sai (đúng 12/17) | Kỹ thuật (phiên này) | Đếm lại từng điểm bằng đọc toàn bộ className đa dòng. Phạm vi vòng gộp không đổi. |
| KT-10-G-1 — Bằng chứng tĩnh mới cho luận điểm cascade-layer (brace-balance trên dist CSS: quy tắc `:focus-visible` unlayered ở ký tự 215264, ngoài `@layer utilities` đóng ở 214662) | Kỹ thuật (phiên này) | Chưa kiểm bằng trình duyệt thật — vẫn cần kiểm computed-style ở vòng gộp. |
| KT-10-G-2 — Giới hạn chứng minh "chỉ đổi 1 chuỗi" ở script V37 (không có `.git` trong bản sao nên không có diff thật) | Kỹ thuật (phiên này) | Kết luận dựa trên grep trạng thái hiện tại + chạy lại xanh, không phải diff. |

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 10, 2026-11-28. Chỉ đọc + đánh giá + chạy kiểm định; không sửa code/script/doc sản phẩm, không git/push/merge. DỪNG ở báo cáo — không viết code, không quyết định vòng tiếp theo.
