# VÒNG 39 — WF-04: dọn chữ + tài liệu giáo viên tay (chỉ chữ, không code logic)

> **Trạng thái:** đã triển khai + kiểm định ở bản sao chạy thử local (`~/workspace/openlab-3d-v250-run`), **CHƯA đẩy lên GitHub**. Quyết định gốc: Hội đồng Phiên 09 `hoi-dong/PHIEN_09/05-dieu-hanh-quyet-dinh.md` §3 (V39 = vòng dọn chữ WF-04 + tài liệu giáo viên, PHẠM VI MỞ RỘNG đã được parent xác nhận) + §1.3.5.
>
> **Phạm vi:** chỉ sửa chữ/doc (chuỗi WF-04, ma trận, tài liệu giáo viên, đính chính địa chỉ trong doc, GOAL.md) + lập bảng chủ "chưa đo". KHÔNG đổi guard/logic/số/preset; KHÔNG chạm WF-15 (CM-09-S-3 để vòng sau); KHÔNG chạm comment `handSession.ts:434`; KHÔNG chạm doc V36 §2.3; không git/push/merge; không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.

## 0. Kết quả kiểm định (số thật, chạy ở bản sao local)

| Kiểm tra | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0; chunk chính `dist/assets/index-*.js` = **1.001.898 B** (bằng đúng sau V38; trần 1.048.576 B, dư 46.678 B) |
| Battery `scripts/verify-*.ts` | **75/75 script exit 0, 0 FAIL** (gồm script V39 mới; baseline V38 là 74/74) |
| Script V39 `scripts/verify-vong39-wf04-chu.ts` | **62 PASSED, 0 FAILED, 0 SKIPPED** |
| `verify-i18n` | exit 0 (260 PASSED, 0 FAILED, 1 SKIPPED — N10 modal cần `window`) |

## 1. Vấn đề + phạm vi (mục A–L theo Phiên 09 §3)

V37 sửa chữ WF-04 (13 dòng, vượt cap 6 — parent đã chấp nhận làm ngoại lệ ghi sổ) nhưng để lại trạng thái tự mâu thuẫn trong cùng bước b.3: `suggestedAction` nói "Bỏ qua việc thả bi" trong khi hint s3b còn "thả viên bi", hint s3c còn "thả lại viên bi", reason s3f còn "thả lại viên bi và bấm giờ lại", title b.3 còn `$…$` (title render plain text, xem S-18). Ma trận + tài liệu giáo viên cũng còn chữ cũ (hàng WF-04 b.3 kể "thả bi tới đích", đếm 13/15, hàng WF-15 "V38 sắp sửa", §2a trích `:305`, header "42 mục"). Ngoài ra, các doc còn cụm restatement địa chỉ sai (`:878`, `HandCameraPanel.tsx:38`, `:2767–2780`) dù bảng "địa chỉ chuẩn" §1 doc V37 đã đúng.

**A. 14 sửa gốc (Phiên 08 §4):** code/i18n 8 dòng (`ExperimentWorkflows.ts` :429 titleVi + :430 titleEn bỏ `$…$` viết "Δt" Unicode; :455 hint s3b → 'Bấm Bắt đầu trên đồng hồ bấm giây rồi bấm Dừng ở mốc kết thúc do em tự quy ước'; :458/:472 hint s3c → 'Bấm lại đồng hồ bấm giây'; :480 reason pass s3f → '…bấm lại ngay tại chỗ: đặt lại đồng hồ rồi bấm giờ lại…'; `vi.ts:381` + `en.ts:375` s3f mirror tương ứng, giữ params `{p0}/{p1}/{p2}`); ma trận 2 dòng (:18 hàng WF-04 b.3 viết lại; §1 "13/15" → "14/15 workflow chưa rà xong toàn bộ (WF-11 mới xong bước s1)"); tài liệu giáo viên 4 sửa (§2.3 thêm 1 câu cảnh báo Δt; §2.4 viết lại; §1 phút 0–0:30; §3 INT-11).

**B. UD-09-S-2 (0 dòng thêm):** câu §2.4 viết lại thành: "Chụm lại trong 300 ms sau khi buông và vật còn trong 20 cm thì vật ở yên trong tay. Buông từ cao (~50 cm) rồi mới chụm: vật đã rơi ≈ 0,44 m, ngoài tầm 20 cm nên chụm không ăn, vật rơi tiếp — và app không báo gì lúc đó, không phải tay hỏng. Dặn học sinh chụm ngay khi vừa buông, hoặc buông sát mặt bàn." (Chỉ đổi "(~30 cm)" → "(~50 cm)" so với câu Phiên 08 đã đóng băng; 0,44 m = 0,5 × 9,81 × 0,3² — câu Phiên 08 tự mâu thuẫn: rơi 0,44 m trong 300 ms cần khoảng trống ≥ 44 cm, buông từ 30 cm thì vật đáp sau ~0,25 s, trước khi hết cửa sổ 300 ms.) Câu cuối §2.4 cũ ("Trước lúc cầm lại thành công, vật tụt xuống một chút rồi dừng là vật lý đúng…") được GIỮ NGUYÊN sau câu đóng băng (nội dung đúng, bổ sung cho câu đóng băng; không nằm trong văn bản đóng băng nhưng cũng không mâu thuẫn với nó) — ghi rõ để phiên sau khỏi tưởng V39 xóa nhầm.

**C. CM-09-S-2(a) (0 dòng thêm):** tài liệu giáo viên §3 "(N-2, V39)" → "(N-2, V40)" (nằm trong đúng dòng §3 V39 đang viết lại; drift đánh số do chính quyết định chèn V39 gây ra).

**D. UD-09-S-5 (1 dòng):** ma trận :32 "V38 sắp sửa mâu thuẫn HCl/CH₃COOH (b.1 vs b.3)." → "V38 đã sửa xong (local, chưa lên web): b.1 và b.3 cùng gọi CH₃COOH 0,1 M (pH 2,90)."

**E. TQ-09-S-1 (7 dòng doc):** `:878` → `:879` tại `HAND_ROADMAP_IRONMAN.md:15`; `HAND_GD5_ROTATE_PULL_DESIGN.md:39` và `:318`; `INTL_VONG29_HAND_DROP_LANDING.md:10`; `INTL_VONG31_HAND_GAUZE_DROP.md:10`; `HAND_GD5_PULL_APART.md:10`; `INTL_VONG37_DOC.md:47` (§2 mục 7). KHÔNG chạm comment `handSession.ts:434` (khóa cặp với script V37 §6).

**F. TQ-09-S-2 (2 dòng):** `HAND_ROADMAP_IRONMAN.md:215` (§2.3) và `INTL_VONG37_DOC.md` §2 mục 10: "dùng ở `HandCameraPanel.tsx:38`" → "dùng ở `HandTrackingController.ts:290`" + ghi chú đính chính vào doc V37 §2 mục 10 (mục này CHƯA xong ở điểm địa chỉ, chỉ xong ở điểm đổi thì tương lai → hoàn thành).

**G. TQ-09-S-3 (2 dòng):** `INTL_VONG37_DOC.md:43` (§2 mục 3) và `:61` (§2 mục 21): range rAF "thật" `:2767–2780` → `:2767–2781` (comment phía trên vẫn `:2760–2766`).

**H. TQ-09-S-4 — GOAL.md (2 dòng, file thứ 6):** tiêu đề trạng thái "cập nhật tới Vòng 37" → "cập nhật tới Vòng 38"; mục "Còn chờ" về space "Vòng 33–37" → "Vòng 33–38". **GOAL.md đã cập nhật** (ghi theo đề xuất TQ-09-G-4). Ghi rõ: dòng "Kiểm tra trực quan 10 builder 3D" đã được parent bỏ lúc 22:40 theo Phiên 08 §7.7 (không phải điểm mở — ghi nhận để phiên sau khỏi hỏi lại).

**I. UD-09-S-4 (1 câu):** thêm vào tài liệu giáo viên §3: "Nút kiềm hiện chưa ghi nồng độ — giáo viên đừng trả lời thay số lab (chỉ mẫu axit ghi 0,1 M, giả định #33 chờ lab xác nhận)."

**J. UD-09-G-3 (1 dòng):** `MA_TRAN_WF_TAY.md:42` trích `handSession.ts:305` cho `bestD = 0.2` → `:304`.

**K. CM-09-S-2(b) (1 dòng):** `MA_TRAN_WF_TAY.md:3` "bảng 'chưa đo' 42 mục" → "44 mục" (D-43 + D-44 đã xác nhận).

**L. Bảng chủ "chưa đo" duy nhất (1 mục doc, thêm §4 vào `MA_TRAN_WF_TAY.md`):** liệt kê đủ 44 mục D-1..D-44 kèm trạng thái từng mục (hiện tại: 44/44 "chưa đo"). Nguồn: Phiên 01 (D-1..D-17) + Phiên 02 (D-18..D-22) + doc V32 §7 / Phiên 03 (D-23..D-28) + Phiên 05 §6 (D-29..D-37) + Phiên 06 §6.2 (D-38..D-40) + Phiên 07 §6.2 (D-41/D-42) + D-43 (Phiên 08 §6.2) + D-44 (doc V38 §6). Từ V39 trở đi, ma trận là file chủ duy nhất cho bảng "chưa đo" — các phiên sau cập nhật trạng thái ở đó, không cộng dồn bằng trí nhớ biên bản. Lưu ý về D-23..D-28: 6 hành vi xoay sau V32 là chắc chắn theo tập (doc V32 §7 + Phiên 03:129/:228); cách gán từng hành vi vào từng số D-23..D-28 không khôi phục được chắc chắn từ hồ sơ (chỉ D-25 đã xác nhận là dấu chiều xoay — Phiên 03:171). Bảng gán theo thứ tự doc V32 §7, điều chỉnh để D-25 là dấu xoay; nếu buổi đo phát hiện gán sai số, sửa bảng này (không đổi số D).

**KHÔNG làm trong V39:** CM-09-S-3 (WF-15 b.3 :1641 "~ 11" → "~ 11,5" — để vòng chạm WF-15 tiếp theo hoặc vòng doc sau); tiêu đề WF-07 b.3 :734 (`$r$`, `$n$`); bọc RichMathText cho stepTitle/pill; LabEventLog UD-08-S-9; surface s3f lên UI học sinh (chỉ khi WF-04 vào pilot, kèm ràng buộc S-17); comment `handSession.ts:434`; doc V36 §2.3 range rAF; bất kỳ guard/logic/số nào. Sau V39, tài liệu giáo viên dùng được làm **bản nháp chuẩn bị tiết**, vẫn phải kiểm lại bằng tay thật sau merge (UD-09 kết luận).

**Quy tắc quy trình áp dụng từ V39 (TQ-09-S-5, Phiên 09 §1.3.5):** một địa chỉ chuẩn chỉ ghi số dòng ở một nơi (bảng doc V37 §1); mọi doc khác nhắc tới thì trích dẫn "xem doc V37 §1" thay vì ghi số dòng; vòng nào sửa 1 địa chỉ chuẩn thì grep toàn bộ `docs/` để sửa mọi chỗ nhắc lại.

## 2. Bảng đếm dòng chạm (đếm công khai, theo bài học vượt cap V37)

| Mục | Dòng chạm | File |
|---|---|---|
| A code/i18n | 8 (workflow :429, :430, :455, :458, :472, :480; vi :381; en :375) | `ExperimentWorkflows.ts`, `vi.ts`, `en.ts` |
| A ma trận | 2 (:18, :34) | `MA_TRAN_WF_TAY.md` |
| A tài liệu giáo viên | 4 (§1, §2.3, §2.4, §3 INT-11) | `HUONG_DAN_GIAO_VIEN_TAY.md` |
| B (§2.4, trong-câu) | 0 dòng thêm | — |
| C (§3 N-2, trong-dòng) | 1 (dòng §3 N-2) | `HUONG_DAN_GIAO_VIEN_TAY.md` |
| D (ma trận WF-15) | 1 (:32) | `MA_TRAN_WF_TAY.md` |
| E (restatement :878→:879) | 7 (roadmap :15; design :39, :318; V29 :10; V31 :10; PULL :10; V37 :47) | 6 file doc |
| F (mirrorHandedness) | 2 (roadmap :215; V37 §2 mục 10) | `HAND_ROADMAP_IRONMAN.md`, `INTL_VONG37_DOC.md` |
| G (range rAF) | 2 (V37 :43, :61) | `INTL_VONG37_DOC.md` |
| H (GOAL.md) | 2 (tiêu đề; space) | `GOAL.md` (ngoài repo) |
| I (câu nút kiềm) | 1 (dòng mới §3) | `HUONG_DAN_GIAO_VIEN_TAY.md` |
| J (ma trận §2a) | 1 (:42) | `MA_TRAN_WF_TAY.md` |
| K (ma trận header) | 1 (:3) | `MA_TRAN_WF_TAY.md` |
| L (bảng chủ "chưa đo") | 1 mục doc (§4 mới, 44 hàng D-1..D-44) | `MA_TRAN_WF_TAY.md` |
| **Tổng** | **32 dòng chạm + 1 bảng chủ + 1 ghi chú đính chính, 12 file** (+ 2 file mới: doc V39, script V39) | |

Ghi chú đếm (để khỏi lặp tranh cãi cap): quyết định Phiên 09 §3 ghi "~29 dòng chạm, 6 file" — con số đó đếm thiếu: (1) mục C sửa 1 dòng §3 N-2 nhưng ghi "0 dòng thêm" (đúng là 0 dòng MỚI, nhưng dòng đó vẫn là 1 dòng chạm); (2) "6 file" chỉ đếm các file mục A–D/H–L, chưa đếm 6 file doc của mục E/F/G (roadmap, design GĐ5, V29, V31, PULL, V37). Nội dung làm đúng y phạm vi đóng băng; chỉ bảng đếm của quyết định bị thiếu. Ngoài ra mục A ghi "Code/i18n (9 dòng)" nhưng liệt kê đủ 8 dòng (6 workflow + vi + en) — thực tế 8 dòng, tổng 14 sửa gốc vẫn đúng (8 + 2 + 4). Đính chính ở V40: tổng đúng là **32 dòng chạm** (cộng lại các hàng trong bảng: 8+2+4+0+1+1+7+2+2+2+1+1+1 = 32); "31" sai vì mục C đếm 0 dòng mới trong khi bảng đếm 1 dòng chạm. Quy ước đếm: dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa trong-câu 0 dòng mới.

## 3. Đính chính phân loại doc V38 §5 mục 2 (Phiên 09 §1.3.1)

Doc V38 §5 mục 2 viết: "Các nhắc `:878` khác trong doc V29/V30a/V31/design GĐ5 là nhãn 'ảnh chụp lúc thiết kế' — nội dung lịch sử, không sửa ngược theo tiền lệ V37." Phân loại này là **SAI** đối với 5 nhãn sau — chúng đều là ghi chú do **V37 gắn thêm** khẳng định địa chỉ hiện hành, **KHÔNG phải "ảnh chụp lúc thiết kế"**:
- `INTL_VONG29_HAND_DROP_LANDING.md:10` — "đường rơi nay là `stepHandDrop` (`handSession.ts:878`)" ("nay là" = khẳng định hiện hành; doc V29 viết trước V32, khi `stepHandDrop` chưa tồn tại trong `handSession.ts`, nên dòng này chỉ có thể là ghi chú V37 gắn thêm).
- `INTL_VONG31_HAND_GAUZE_DROP.md:10` — "là `stepHandDrop` (`handSession.ts:878`)" (cùng lý do: doc V31 viết trước V32).
- `HAND_GD5_ROTATE_PULL_DESIGN.md:39` — "(đường rơi nay là `stepHandDrop`, `handSession.ts:878`)" ("nay là").
- `HAND_GD5_ROTATE_PULL_DESIGN.md:318` — "`startHandDrop` trong mục này nay là `stepHandDrop` (`handSession.ts:878`)" ("nay là").
- `HAND_GD5_PULL_APART.md:10` — "(`handSession.ts:878`). Nội dung lịch sử bên dưới giữ nguyên." (câu "lịch sử" chỉ nội dung BÊN DƯỚI, không phải địa chỉ trong chính ghi chú).
- Cộng `HAND_ROADMAP_IRONMAN.md:15` (header sống, không phải snapshot) và `INTL_VONG37_DOC.md:47` (hàng ghi lại chính sửa của V37) — tổng 7 chỗ đã sửa thành `:879` ở V39 (mục E).

Đính chính này chỉ ghi chú ở đây, **không sửa ngược nội dung lịch sử của doc V38** (theo tiền lệ roadmap §8).

## 4. Ba chỗ `:878` giữ nguyên có chủ ý (đã kiểm, để phiên sau khỏi gắn cờ lại)

- `HAND_GD5_ROTATE_PULL_DESIGN.md:50` — hàng trong bảng §1.1 đã gắn nhãn "ảnh chụp lúc thiết kế" (ghi chú V37 dưới §1.1). Nội dung bảng viết lúc thiết kế GĐ5, đúng lúc viết.
- `INTL_VONG33_A2_SHELF.md:12` — tiêu đề doc V33 ("> `findNearestHandTarget` :294–337; `stepHandDrop` :878; `applySlotPatch` :213;") — đúng lúc V33 viết (trước V36 dời export sang :879).
- `INTL_VONG36_KT02_S4.md:32` — nội dung doc V36 — để vòng nào chạm doc V36 thì sửa (cùng quy tắc với range rAF §2.3 của doc V36).
- Cộng comment `handSession.ts:434` ("stepHandDrop (handSession.ts:878)") — khóa cặp với script V37 §6 (`verify-vong37-doc-s18.ts:308–309` assert đúng chuỗi đó); vòng nào chạm script V37 thì sửa cả hai cùng lúc. Script V39 assert từng chỗ mục E, KHÔNG assert ":878 = 0 toàn cục".

## 5. Địa chỉ chết / ghi nhận thêm phát hiện trong lúc làm

- **Lệch chuẩn script (ghi rõ, không giấu):** văn bản đóng băng của Hội đồng cho hàng WF-04 b.3 trong ma trận chứa cụm 'thả bi tới đích' TRONG CÂU PHỦ ĐỊNH ("Không có máng/vạch đích nên không có thao tác 'thả bi tới đích'"), trong khi đặc tả script ở Phiên 09 §3 viết "grep 'tới đích' = 0 trong `MA_TRAN_WF_TAY.md`". Hai yêu cầu đóng băng mâu thuẫn nhau theo đúng chữ. V39 giữ nguyên văn bản đóng băng (nội dung thắng) và script V39 kiểm theo Ý ĐỒ: "tới đích" xuất hiện ĐÚNG 1 lần trong ma trận, đúng tại hàng WF-04 b.3, trong câu phủ định đó — và = 0 ở mọi nơi khác (tài liệu giáo viên, khối WF-04, vi/en). Nếu parent/hội đồng muốn đổi chữ hàng ma trận để đạt grep = 0 theo đúng chữ, đó là quyết định vòng sau — V39 không tự đổi chữ đóng băng.
- **Đếm của quyết định Phiên 09 §3:** "~29 dòng chạm, 6 file" đếm thiếu (xem bảng đếm §2: thực tế 32 dòng chạm, 12 file). Nội dung làm đúng y phạm vi; chỉ bảng đếm của quyết định bị thiếu.
- **Câu cuối §2.4 cũ được giữ** (xem mục B): "Trước lúc cầm lại thành công, vật tụt xuống một chút rồi dừng là vật lý đúng…" không nằm trong văn bản đóng băng nhưng được giữ nguyên sau câu đóng băng vì nội dung đúng và bổ sung cho câu đóng băng.
- **Cập nhật script V37 (bắt buộc, không phải mở rộng phạm vi):** script `verify-vong37-doc-s18.ts` §3 (UD-S-14) khóa đúng chuỗi cũ `:480` "…rồi thả lại viên bi và bấm giờ lại" — chuỗi mà phạm vi đóng băng V39 (mục A) bắt buộc phải đổi. V39 đã cập nhật 1 chuỗi khóa đó trong script V37 thành "…rồi bấm giờ lại" (theo quy tắc KT-08-S-1 / Phiên 08 §1.3.4: vòng nào chạm nội dung script nào khóa thì sửa script đó). Không đổi logic hay số check nào của script V37; script V37 chạy lại xanh sau cập nhật.

## 6. Chỉ kiểm được bằng tay thật / giáo viên sau merge

- D-43 (kiểm bằng mắt render KaTeX trong card trên browser thật sau merge) và D-44 (nút chọn mẫu CH₃COOH trên UI thật) vẫn "chưa đo" — cả hai đều chặn ở merge, nay đã có file chủ duy nhất (§4 ma trận).
- Tài liệu giáo viên sau V39 dùng được làm **bản nháp chuẩn bị tiết**, vẫn phải kiểm lại bằng tay thật sau merge (UD-09 kết luận) — đặc biệt các câu mới: cảnh báo Δt ≤ 0,90 s (§2.3), giới hạn cầm lại ~50 cm / 0,44 m (§2.4), nút kiềm chưa ghi nồng độ (§3).
- Giả định lab **#33 vẫn mở**: nồng độ mẫu WF-15 0,1 M — cần lab xác nhận (chuỗi này chưa từng xuất hiện trong code/UI trước V38; V38 chỉ ghi vào description/instruction theo tính toán từ Ka, không phải số đo lab).
