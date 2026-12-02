# BÁO CÁO TỔNG QUAN — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 10

**Ngày:** 2026-11-28
**Người lập:** AI Tổng quan (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.1)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc đánh giá + phương pháp

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–39 + Iron Man GĐ1–GĐ5, **local only, chưa đẩy GitHub**; web hiện tại vẫn Batch 1 + Vòng 1–5 (PR #7 đã merge).
- Vòng 39 (dọn chữ WF-04 + tài liệu giáo viên, phạm vi mở rộng) **đã xong**, parent kiểm chứng độc lập: script V39 **62 PASSED / 0 FAILED**, tsc 0, build 0, chunk chính **1.001.898 B**, battery **75/75 script exit 0**, i18n **260/0/1**, V37 46/0 (sau cập nhật 1 chuỗi khóa), V34 89/0.
- **Kiểm chứng độc lập trong phiên này (TQ-10):** đọc code thật từng hàng bảng "địa chỉ chuẩn" doc V37 §1; grep toàn bộ `src/` + `docs/implementation/` cho các cụm V39 chạm; đếm lại 44 hàng bảng "chưa đo" trong ma trận; đọc GOAL.md + header roadmap + hộp snapshot roadmap; tìm file thiết kế WF-05 bước 2 trong `docs/implementation/`; đọc lại script V39 + script V37 (chuỗi đã cập nhật); **chạy lại script V39 thật: 62 PASSED, 0 FAILED, 0 SKIPPED — khớp đúng số parent.**
- **Không chạy lại trong phiên này:** tsc, build, toàn bộ battery, verify-i18n (lấy theo kiểm chứng của parent lúc giao V39; chỉ đếm tĩnh: 75 file `scripts/verify-*.ts` tồn tại, khớp con số 75/75). Không sửa code/doc/script, không git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
- Hồ sơ Phiên 09 đã đọc: `hoi-dong/PHIEN_09/05-dieu-hanh-quyet-dinh.md` toàn văn (§0–§7, gồm §2 backlog + §3 quyết định V39 + §1.3.5/§1.3.6) và doc V39 `INTL_VONG39_WF04_CHU.md` §0–§6 toàn văn.

**Tổng số phát hiện Phiên 10 (Tổng quan): 0 nghiêm trọng mới / 2 nên sửa / 5 ghi chú.**
Không có phát hiện nghiêm trọng mới nào do V39 gây ra. Các phát hiện nghiêm trọng kế thừa (S-17 MỞ, N-2 → V40, UD-N-1 chưa lên web) giữ nguyên trạng thái, không đổi sau V39 — xem mục 5.

**Quy ước nhãn:** `TQ-10-S-*` = nên sửa; `TQ-10-G-*` = ghi chú.

---

## 1. V39 có gây hồi quy / địa chỉ chết mới không — KHÔNG. Bảng "địa chỉ chuẩn" doc V37 §1 còn đúng toàn bộ. Trigger KHÔNG kích hoạt.

### 1.1 Bảng "địa chỉ chuẩn" doc V37 §1 — kiểm lại từng hàng bằng đọc code thật: ĐÚNG TOÀN BỘ (12/12)

| Địa chỉ chuẩn (doc V37 §1) | Kiểm bằng đọc code thật (TQ-10) | Kết quả |
|---|---|---|
| Reconcile kệ `App.tsx` 1732–1762 | Comment `:1732` ("0. Nếu thiết bị đang nằm trong Khu trưng bày…"); `if` `:1733` (`attachmentSlot === 'shelf'`); object đóng `:1761` (`};`); `}` `:1762` | ✓ đúng |
| `case 'commit-slot':` `App.tsx` :2709 | `:2709` đúng, gọi `commitHandSlot(fx.instanceId, fx.slot)` ở `:2710` | ✓ đúng |
| Wrapper `commitHandSlot` `App.tsx` :2560 | `const commitHandSlot = useCallback(` ở `:2560` | ✓ đúng |
| `findNearestHandTarget` `handSession.ts` :294–337 | `export function findNearestHandTarget(` ở `:294`; `return best;` `:336`, `}` `:337` | ✓ đúng |
| `stepHandDrop` `handSession.ts` :879 | `export function stepHandDrop(` ở `:879` (`:878` là dòng trống) | ✓ đúng |
| `applySlotPatch` `handSession.ts` :213 | `export function applySlotPatch(` ở `:213` | ✓ đúng |
| `shelfLanding` `handSession.ts` :980–985 | `const shelfLanding =` ở `:980`, biểu thức kết thúc `:985` (`attachmentSlot === 'shelf'`) | ✓ đúng |
| `tickHandDrop` `App.tsx` :2767–2781; comment `:2760–2766` | `const tickHandDrop = useCallback(` ở `:2767`; `}, [buildCtx, applyHandSessionEffects]);` ở `:2781` | ✓ đúng |
| `handleHandEvent` `App.tsx` :2784 | `const handleHandEvent = useCallback(` ở `:2784` | ✓ đúng |
| `mirrorHandedness` `handMath.ts:933`, dùng ở `HandTrackingController.ts:290` | Định nghĩa `export function mirrorHandedness` ở `handMath.ts:933`; lời gọi duy nhất ở `HandTrackingController.ts:290`; `HandCameraPanel.tsx:38` chỉ là comment ("Tay trái/phải theo nhãn MediaPipe qua mirrorHandedness (xem handMath) —") | ✓ đúng |
| `startHandDrop` đã chết | Grep `startHandDrop` toàn `src/` = **0 trúng** | ✓ đúng |
| `nearest()` đã chết | Grep `function nearest` / `const nearest` toàn `src/` = **0 trúng** | ✓ đúng |

Lưu ý đường dẫn: `handSession.ts` nằm ở `src/hand-tracking/handSession.ts` (không phải `src/engine/`); bảng §1 ghi đúng tên file, không ghi đường dẫn nên không lệch.

### 1.2 Trigger kéo vòng doc (§6 điều lệ, chữ (b) mới Phiên 09) — KHÔNG kích hoạt ở V39

- **(a) Dời ≥ 2 địa chỉ chuẩn: 0.** V39 không chạm bất kỳ file nào chứa địa chỉ chuẩn (`App.tsx`, `handSession.ts`, `handMath.ts`, `HandTrackingController.ts` đều không nằm trong 12 file V39 chạm). Các sửa trong file code (`ExperimentWorkflows.ts`, `vi.ts`, `en.ts`) đều là thay chuỗi tại chỗ, không thêm/bớt dòng — kiểm bằng đọc dòng thật: title b.3 vẫn ở `:429`/`:430` (đã viết "Δt" Unicode, bỏ `$…$`), hint/reason vẫn ở `:455`/`:458`/`:472`/`:480`, mirror `vi.ts:381` / `en.ts:375` vẫn đúng vị trí. Script V39 chạy lại 62/0 trong phiên này càng khẳng định các số dòng WF-04 không trôi.
- **(b) ≥ 2 địa chỉ chết mới (đếm theo địa chỉ chết phân biệt / nguyên nhân gốc): 0.** Doc V39 §5 không ghi địa chỉ chết mới nào; các `:878` còn lại đều đã biết từ trước (comment `handSession.ts:434` + 3 chỗ lịch sử §4, xem §6 dưới).
- **(c) Không kèm được mục doc có tên: không.** V39 có mục doc đầy đủ (`INTL_VONG39_WF04_CHU.md` §0–§6).
- Điểm cần ghi rõ: V39 có thêm **1 dòng mới** trong `HUONG_DAN_GIAO_VIEN_TAY.md` §3 (câu nút kiềm, dòng `:38`, giữa dòng N-2 `:37` và dòng INT-11 `:39`) — việc này dời số dòng phía dưới trong chính file tài liệu đó, nhưng **không có địa chỉ chuẩn nào trích số dòng của `HUONG_DAN_GIAO_VIEN_TAY.md`** (mọi doc khác chỉ trích theo mục §1/§2.3/§2.4/§3), nên không tính là dời địa chỉ chuẩn theo trigger (a). Đây cũng là lần đầu quy tắc "một địa chỉ chỉ ghi số dòng ở một nơi" (Phiên 09 §1.3.5) phát huy tác dụng ngược: vì không ai ghi số dòng của file này nên thêm dòng không gây drift.

**Kết luận mục 1:** V39 là vòng chỉ-chữ sạch ở tầng địa chỉ — không hồi quy, không địa chỉ chết mới, không dời range chuẩn nào, không cần kéo vòng doc riêng sau V39.

---

## 2. Lệch chuẩn "tới đích" do V39 để lại — ĐỀ XUẤT: GIỮ NGUYÊN câu phủ định ở ma trận :18

### TQ-10-G-2 — Hàng ma trận WF-04 b.3 giữ cụm 'thả bi tới đích' trong câu phủ định; script V39 kiểm theo ý đồ

- **Vị trí:** `docs/implementation/MA_TRAN_WF_TAY.md:18` — "Không có máng/vạch đích nên không có thao tác 'thả bi tới đích'."
- **Hành vi hiện tại (đã kiểm bằng grep thật):** "tới đích" = **0 trúng trong toàn bộ `src/`** (kể cả `ExperimentWorkflows.ts`, `vi.ts`, `en.ts`) và **0 trúng trong `HUONG_DAN_GIAO_VIEN_TAY.md`**; **đúng 1 lần trong ma trận**, đúng tại `:18`, đúng trong câu phủ định. Script V39 khóa đúng ý đồ này (`scripts/verify-vong39-wf04-chu.ts:121–125`: đúng 1 lần + đúng hàng `| WF-04 |` + đúng chuỗi câu phủ định; header script `:20–24` ghi rõ mâu thuẫn giữa văn bản đóng băng và đặc tả script gốc). Script V39 chạy lại trong phiên này: 62/0.
- **Hành vi đúng theo chữ đặc tả gốc (Phiên 09 §3):** grep 'tới đích' = 0 trong `MA_TRAN_WF_TAY.md` — hiện tại là 1, lệch 1 lần duy nhất tại câu này.
- **Đánh giá — nên GIỮ NGUYÊN, không đổi chữ hàng ma trận ở vòng sau chỉ để đạt grep = 0. Lập luận:**
  1. **Văn bản đóng băng thắng đặc tả script.** Parent đã quyết giữ nguyên văn bản đóng băng của hàng này (doc V39 §5 ghi rõ; parent kiểm chứng V39 đã chấp nhận script kiểm theo ý đồ). Đổi chữ đóng băng mà không có quyết định mới sẽ phá chính nguyên tắc "đóng băng" mà Phiên 09 vừa dùng để xử lý mâu thuẫn này.
  2. **Câu phủ định có giá trị sư phạm thật.** Cụm 'thả bi tới đích' là cụm sai cũ mà học sinh/giáo viên có thể đã đọc ở bản trước; câu "không có thao tác 'thả bi tới đích'" phủ định trực tiếp đúng cụm đó. Viết lại để né cụm (vd. "không có thao tác thả bi") vẫn giữ ý nhưng mất tính đối chiếu trực tiếp với cụm sai cũ.
  3. **Kiểm định không còn mù.** Script V39 khóa "đúng 1 lần, đúng hàng, đúng câu phủ định" — chặt hơn grep = 0 về mặt ý đồ (grep = 0 không phân biệt được "đã dọn sạch" với "câu phủ định bị xóa nhầm"). Lệch còn lại chỉ là lệch với chữ đặc tả gốc, mà đặc tả đó đã được ghi nhận là mâu thuẫn với văn bản đóng băng trong doc V39 §5.
  4. **Chi phí không xứng đáng làm vòng riêng.** Đổi câu này đồng nghĩa với sửa cả script V39 (khóa đúng chuỗi câu phủ định) — 1 vòng chỉ để đổi 1 cụm trong 1 câu, trong khi không còn việc gì khác đi kèm.
- **Đề xuất sửa:** **không mở vòng riêng; giữ nguyên câu.** Chỉ đổi chữ khi một vòng sau chạm hàng WF-04 b.3 trong ma trận vì lý do khác (S-9/S-10 follow-up, WF-04 vào pilot) — lúc đó viết lại thành "Không có máng/vạch đích nên không có thao tác thả bi." và cập nhật check `:121–125` của script V39 cùng lúc. Ghi ngoại lệ này vào hồ sơ (đã có ở doc V39 §5 + header script V39) để phiên sau khỏi gắn cờ lại.

---

## 3. Bảng chủ "chưa đo" 44 mục trong ma trận (§4) — ĐÚNG ĐỦ, GHI CHÚ D-23..D-28 RÕ RÀNG

- **Đếm (kiểm bằng grep thật):** đúng **44 hàng** `| D-*` (D-1..D-44, đếm `grep -c "^| D-"` = 44), **44/44 "Chưa đo"** (0 đã đo). Header ma trận `:3` ghi "bảng 'chưa đo' 44 mục" ✓; §4 ghi "Hiện tại: **44/44 'chưa đo'** (42 chốt Phiên 07 + D-43 + D-44, cả hai đã được parent xác nhận)" ✓. **Không còn chỗ nào ghi số mục cũ:** grep "42 mục" / "43 mục" trong ma trận = 0 trúng (chỉ còn "42 chốt Phiên 07" trong câu lịch sử ở §4, đúng ngữ cảnh); grep "13/15" = 0 trúng, chỉ còn "14/15" ở `:34` ✓.
- **Ghi chú D-23..D-28 — rõ ràng.** Ghi chú nằm ở `MA_TRAN_WF_TAY.md:60` (§4) và doc V39 §1 mục L: "6 hành vi xoay sau V32 là chắc chắn theo tập (doc V32 §7 + Phiên 03:129/:228); cách gán từng hành vi vào từng số D-23..D-28 không khôi phục được chắc chắn từ hồ sơ (chỉ D-25 đã xác nhận là dấu chiều xoay — Phiên 03:171). Bảng dưới gán theo thứ tự doc V32 §7, điều chỉnh để D-25 là dấu xoay; nếu buổi đo phát hiện gán sai số, sửa bảng này (không đổi số D)." Đối chiếu với bảng: D-25 `:88` đúng là "Dấu chiều xoay (`HAND_ROTATE_SIGN = -1`)" ✓. Mức độ không chắc chắn, phạm vi chắc chắn, và quy tắc sửa (sửa bảng, không đổi số D) đều được nói thẳng — đủ để phiên sau làm theo mà không cần hỏi lại.
- **Đính chính trích dẫn trong nhiệm vụ giao phiên này:** nhiệm vụ ghi ghi chú này ở "doc V39 §5 mục 3b" — **trích dẫn đó không tồn tại**: doc V39 §5 ("Địa chỉ chết / ghi nhận thêm phát hiện trong lúc làm") chỉ có 4 gạch đầu dòng, không có mục 3b; ghi chú thật nằm ở **doc V39 §1 mục L** và **ma trận §4 :60** như trên. Nội dung ghi chú thì đúng và rõ; chỉ trích dẫn vị trí trong nhiệm vụ là sai — ghi lại để parent khỏi đi tìm §5 mục 3b không có.
- **Một quy ước được nói rõ trong §4, đáng giữ:** D-35–D-37 là mục chờ **lab xác nhận** (không phải đo tay thật) nhưng vẫn đếm trong bảng theo quy ước các phiên trước. Không có lẫn lộn số đếm vì đã ghi rõ.

---

## 4. GOAL.md + header roadmap sau V39 — HEADER ROADMAP ĐÚNG; GOAL.md LỆCH 1 VÒNG (NÊN SỬA)

### TQ-10-S-1 — GOAL.md vẫn ở Vòng 38 trong khi V39 đã xong (nên sửa, 4 dòng, gộp vào V40)

- **Vị trí:** `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md`
- **Hành vi hiện tại (đọc thật):**
  - Tiêu đề trạng thái: "Status (2026-11-27, đã kiểm chứng — **cập nhật tới Vòng 38**)" (dòng `:11`).
  - `:13`: "**Vòng 1–38** + Iron Man GĐ1–GĐ5 đã làm + kiểm định xong ở bản sao local (**74/74** script verify exit 0, 0 FAIL…); **Vòng 6–38 + GĐ1–GĐ5 CHƯA đẩy lên GitHub**".
  - `:20` (Còn chờ): "Đẩy **Vòng 6–38** lên GitHub…".
  - `:21` (Còn chờ): "Space 'Quản lý dự án OpenLab 3D': C-20 `doing` → `done` + thêm trạng thái GĐ1–GĐ5, **Vòng 33–38**…".
- **Hành vi đúng:** sau V39, phải là "cập nhật tới Vòng 39", "Vòng 1–39", "**75/75** script", "Vòng 6–39", space "Vòng 33–39".
- **Nguyên nhân (đã đối chiếu hồ sơ):** Phiên 09 §3 mục H đóng băng cập nhật GOAL.md của V39 là "Vòng 37 → Vòng 38" — đúng lúc quyết định (V38 là vòng mới nhất lúc đó), nhưng V39 triển khai theo đúng chữ đó nên GOAL.md dừng ở V38 và nay lệch 1 vòng so với thực tế. Doc V39 §1 mục H ghi "GOAL.md đã cập nhật" là đúng theo phạm vi đóng băng, nhưng **nội dung cập nhật đã lỗi thời ngay khi V39 xong** — đây là khiếm khuyết của cách đóng băng số vòng tuyệt đối trong quyết định, không phải lỗi của người làm V39.
- **Hệ quả thêm — GOAL.md đang tự mâu thuẫn nội bộ:** đoạn backlog Phiên 09 trong cùng file đã mô tả V39 là vòng đã quyết ("V38 WF-15 xong → V39 dọn chữ WF-04…"), trong khi các dòng trạng thái vẫn nói chỉ tới V38. Người tra cứu lần sau phải đối chiếu tay mới biết V39 đã xong hay chưa.
- **Đề xuất sửa:** **không mở vòng riêng.** Gộp 4 dòng vào V40 (vòng N-2, vòng code tiếp theo) lúc chốt vòng — theo đúng tiền lệ V37/V38/V39 đều cập nhật GOAL.md lúc chốt vòng. Đồng thời rút bài học cho Điều hành Phiên 10: quyết định vòng sau nên ghi cập nhật GOAL.md theo dạng "tới vòng vừa xong (V<N>)" thay vì đóng băng số tuyệt đối từ trước khi vòng chạy.

### TQ-10-S-2 — Hộp snapshot trong roadmap vẫn ghi "Vòng 1–38" (nên sửa, 1 cụm từ, gộp vào lần chạm roadmap sau)

- **Vị trí:** `docs/implementation/HAND_ROADMAP_IRONMAN.md:13` — "> hành. Trạng thái hiện hành: GĐ1–GĐ5 đã làm ở tầng logic (**Vòng 1–38**, chưa lên web)…"
- **Hành vi hiện tại:** header roadmap `:3–4` đã đúng ("Vòng 1–39; … battery 75/75 script exit 0; chunk chính 1.001.898 B"), nhưng hộp chú thích ngay dưới header vẫn ghi "Vòng 1–38".
- **Hành vi đúng:** "Vòng 1–39".
- **Vì sao đây là drift thật, không phải "ảnh chụp lịch sử":** hộp này mang nhãn "Ảnh chụp lúc thiết kế", nhưng nội dung trong hộp là văn bản sống — chính V39 đã cập nhật địa chỉ `stepHandDrop` trong cùng hộp này từ `:878` → `:879` (mục E), và hộp tự xưng là "Trạng thái hiện hành". Một hộp vừa được sửa địa chỉ vừa giữ số vòng cũ là mâu thuẫn nội bộ: người đọc không biết "Vòng 1–38" là số liệu lúc viết hay số liệu hiện hành. (Quy tắc Phiên 08/V38: header roadmap cập nhật sau battery cuối bằng số hậu-vòng — header đã làm đúng, hộp chú thích bị sót.)
- **Đề xuất sửa:** đổi "Vòng 1–38" → "Vòng 1–39" trong hộp này ở lần chạm roadmap gần nhất (V40 nếu V40 chạm roadmap, hoặc vòng doc/chữ sau). Không mở vòng riêng cho 1 cụm từ.
- **Đã rà các chỗ "Vòng 1–38" / "74/74" khác:** chỉ còn trong doc V38 (`INTL_VONG38_WF15.md:13/:57`) — đúng ngữ cảnh lịch sử của V38, không sửa. Không còn drift số vòng nào khác trong các doc đang sống.

---

## 5. Rà lại backlog Phiên 09 §2/§4 từ đầu — KHÔNG CÓ BẰNG CHỨNG MỚI ĐỦ ĐỂ ĐẢO THỨ TỰ

Đã rà lại toàn bộ chuỗi. V39 là vòng chỉ-chữ, không chạm code logic, nên không tạo bằng chứng mới nào về code; các điều kiện tiên quyết giữ nguyên.

| # | Mục | Trạng thái sau V39 (TQ-10 kiểm lại) |
|---|---|---|
| 7 | **V40 N-2** — đồng ý camera theo phiên + checkbox phụ huynh | **Giữ làm vòng tiếp theo.** Không có bằng chứng mới; rủi ro pháp lý Nghị định 13/2023 vẫn là nghiêm trọng duy nhất làm được ngay ở local. |
| 8 | **V41 WF-05 bước 2** — viết lại b.1–b.4 theo solver | **Giữ điều kiện tiên quyết: CHƯA có file thiết kế.** Đã tìm trong `docs/implementation/`: chỉ có `INTL_VONG35_WF05_STEP1.md` (bước 1) + các nhắc "WF-05 bước 2" trong biên bản các phiên và `WORKFLOW_CATALOG_MAP.md:59` (chỉ liệt kê WF-05 bước 2–3 là "bước không bao giờ pass được", không phải thiết kế). Không có file thiết kế mới nào xuất hiện sau Phiên 09 (các file mới nhất trong `docs/implementation/` đều là file V39 đã chạm). Nếu tới lượt chưa có thiết kế thì A3 lên trước, theo đúng phán xử Phiên 09 §4. |
| 8 mới | **V42 vòng solver riêng** — phân loại độ mạnh axit/bazơ theo bản chất chất | **Giữ nguyên vị trí sau V41.** Đã kiểm code thật: switch phân loại ở `src/scientific-solvers/ChemicalSolutionSolver.ts:217–235` vẫn chỉ theo ngưỡng pH (`pH < 3,5 → acid_strong`), V39 không chạm solver. Lỗi vẫn đang ngủ (0 consumer hiển thị) nên không chen trước V40/V41. |
| 9 | **V43 A3** — không xoay vật con `inside-vessel` đang cầm | Giữ nguyên. Không có bằng chứng mới. |
| 10 | **V44 PHM** — test runtime + cảnh báo khi fetch thư viện lỗi | Giữ nguyên. Không có bằng chứng mới. |
| 12 | **WF-11** (3 vòng nhỏ) | Giữ nguyên sau V44. Không có bằng chứng mới. |
| 13 | **WF-01 b.1** | Giữ nguyên. Không có bằng chứng mới. |
| 14 | **KT-04 + KT-05 gộp 1 vòng** (panel-local) | Giữ nguyên. Không có bằng chứng mới; các đính chính Phiên 09 §1.3.3 (5 điểm outline-none, dedup không phải debounce) vẫn còn hiệu lực, chưa bị V39 chạm. |
| 15 | **Rubric C-20** (kèm ràng buộc S-17 + quyết định sửa đổi rubric đã duyệt) | Giữ nguyên. **S-17 vẫn MỞ** (kế thừa, không phải phát hiện mới): chỉ WF-04 b.1 là bước không bao giờ pass được, WF-04 không phải pilot nên lỗi vẫn đang ngủ; quyết cuối về phương án sửa rubric vẫn cần user xác nhận trước vòng này (Phiên 09 §7.6). |
| 16 | **Nhóm guard 2.1–2.8 + WF-13** | Giữ nguyên. |
| 17 | **S-9/S-10** (phần còn lại sau V39) | Giữ nguyên. V39 đã làm phần ma trận + tài liệu giáo viên của mình; phần còn lại vẫn là "không chốt S-10 cho tới sau buổi đo D-23–D-28". |
| 18 | **N-5b** — tap tay gọi quick-action | Giữ nguyên, vẫn cần thiết kế trước. |
| 19 | **Cử chỉ tay lấy đồ từ kệ** (kèm UD-N-6) | Giữ nguyên, vẫn cần thiết kế trước. |
| 20 | **Mô hình nhiệt song song** | Giữ nguyên. |
| — | CM-09-S-3 (WF-15 b.3 :1641 "~ 11" → "~ 11,5") | Giữ nguyên: chưa xếp vòng, chờ vòng chạm WF-15 hoặc vòng doc sau. V39 đã không chạm WF-15 đúng như quyết định. |

**Ưu tiên lớn nhất lúc này (Tổng quan):** hai tầng.
1. **Trong các vòng local:** V40 N-2 làm vòng tiếp theo — là nghiêm trọng duy nhất vừa làm được ngay ở local vừa không bị chặn bởi thiết kế hay người khác quyết (V41 chặn ở thiết kế, C-20 chặn ở user xác nhận, solver/A3/PHM đều nhỏ hơn về rủi ro).
2. **Vượt trên mọi vòng local:** quyết định merge/deploy (UD-N-1, thuộc về người dùng, hội đồng không quyết). Bảng "chưa đo" nay là 44 mục, 0 đã đo, và **mọi vòng xong đều chỉ thêm mục kiểm-bằng-mắt-sau-merge mà không đo được mục nào** — tới lúc merge, checklist mắt sẽ là 44 mục cộng dồn, cần 1 buổi đo gom nhóm như Phiên 09 §6.2 đã ghi. V39 không làm UD-N-1 nhẹ đi (thêm chữ đúng + 1 script vào bản local, không thêm tính năng nào lên web) — mọi tuyên bố về V39 vẫn phải kèm hậu tố "(ở tầng logic, chưa lên web)".

---

## 6. Kiểm doc V39 (`INTL_VONG39_WF04_CHU.md` §0–§6) có khớp thực tế không — KHỚP, TRỪ 1 LỖI SỐ ĐẾM Ở §2

### Khớp (đã kiểm bằng đọc/grep/chạy thật)

- **§0 (số kiểm định):** script V39 62/0 — **tôi chạy lại thật trong phiên này: 62 PASSED, 0 FAILED, 0 SKIPPED, khớp đúng số parent.** 75 file `scripts/verify-*.ts` tồn tại (khớp con số 75/75 ở mức đếm tĩnh). tsc 0 / build 0 / chunk 1.001.898 B / i18n 260/0/1: **không chạy lại trong phiên này**, lấy theo kiểm chứng của parent lúc giao V39 (ghi rõ để khỏi tưởng là số tôi đo).
- **§1 mục A (14 sửa gốc):** đọc dòng thật — title b.3 `:429`/`:430` đã viết "Δt" Unicode, bỏ `$…$` ✓; `:455`/`:458`/`:472`/`:480` đã sửa theo phạm vi ✓; mirror `vi.ts:381` / `en.ts:375` đúng vị trí ✓; ma trận `:18` (hàng WF-04 b.3 viết lại), `:34` ("14/15"), `:32` (WF-15 "V38 đã sửa xong"), `:42` (`:304`), `:3` ("44 mục") đều đúng ✓; tài liệu giáo viên §2.4 đã viết "~50 cm" + giữ câu cuối "Trước lúc cầm lại thành công…" (`HUONG_DAN_GIAO_VIEN_TAY.md:32`) ✓; §3 "(N-2, V40)" ở `:37` ✓, câu nút kiềm ở `:38` (dòng mới) ✓, INT-11 ở `:39` ✓.
- **§1 mục E/F/G (11 dòng restatement):** cả 7 chỗ `:878`→`:879` đã đúng vị trí (roadmap `:15`; design `:39`, `:318`; V29 `:10`; V31 `:10`; PULL `:10`; V37 `:47` — grep thật, xem §1.1); `mirrorHandedness` ở roadmap `:215` đã ghi `HandTrackingController.ts:290` ✓; range rAF ở doc V37 §2 mục 3 (`:43`) và mục 21 (`:61`) đã ghi `:2767–2781` ✓.
- **§3 (đính chính phân loại doc V38 §5 mục 2):** 7 chỗ đã sửa đúng như liệt kê; lập luận "nay là" = khẳng định hiện hành (không phải ảnh chụp) khớp với văn bản thật trên các dòng đó. Lưu ý phương pháp: không kiểm được bằng git (bản sao chạy thử không có `.git`) xem ghi chú V37 gắn vào lúc nào — kết luận dựa trên văn bản ("nay là", "Nội dung lịch sử bên dưới giữ nguyên") chứ không phải lịch sử commit.
- **§4 (3 chỗ `:878` giữ nguyên có chủ ý):** cả 3 còn `:878` đúng như ghi — design `:50` (bảng gắn nhãn "ảnh chụp lúc thiết kế"), V33 `:12` (tiêu đề doc V33), V36 `:32` — cộng comment `handSession.ts:434` vẫn `:878` (khóa cặp với script V37 §6) ✓.
- **§5 (lệch chuẩn script):** đúng — văn bản đóng băng và đặc tả script mâu thuẫn theo đúng chữ; script V39 kiểm theo ý đồ (xem TQ-10-G-2). Cập nhật script V37: chuỗi khóa đã đổi thành "…rồi bấm giờ lại" (`verify-vong37-doc-s18.ts:245`), parent chạy lại V37 46/0 sau cập nhật.
- **§6:** D-43/D-44 vẫn "Chưa đo" trong bảng chủ ✓; giả định lab #33 vẫn mở ✓.

### TQ-10-G-1 — Doc V39 §2: tổng "31 dòng chạm" không khớp tổng các hàng trong chính bảng (ghi chú)

- **Vị trí:** `docs/implementation/INTL_VONG39_WF04_CHU.md` §2 (bảng đếm) + dòng tổng.
- **Hành vi hiện tại:** các hàng trong bảng cộng lại là **32** (8 + 2 + 4 + 0 + 1 + 1 + 7 + 2 + 2 + 2 + 1 + 1 + 1 = 32), nhưng dòng tổng ghi "**31 dòng chạm** + 1 bảng chủ + 1 ghi chú đính chính, 12 file". Số file 12 thì đúng (đếm thật đủ 12 file phân biệt + 2 file mới là doc V39 và script V39).
- **Hành vi đúng:** tổng phải là 32 nếu mục C tính là 1 dòng chạm (như chính bảng ghi: "C (§3 N-2, trong-dòng) | 1"), hoặc bảng phải ghi mục C = 0 nếu quy ước đếm chỉ tính dòng mới. Nguyên nhân có thể thấy: §1 ghi mục C là "(0 dòng thêm)" theo chữ quyết định Phiên 09, còn bảng §2 lại tính C = 1 dòng chạm — tổng 31 chỉ đúng nếu lấy C = 0, tức là bảng và tổng đang dùng hai quy ước đếm khác nhau. (Đã kiểm: dòng N-2 `:37` và dòng INT-11 `:39` là hai dòng khác nhau trong `HUONG_DAN_GIAO_VIEN_TAY.md`, dòng nút kiềm `:38` là dòng mới chen giữa — nên không có chuyện C trùng dòng với mục A.)
- **Đề xuất sửa:** đính chính tổng §2 thành **32 dòng chạm** (giữ nguyên các hàng, vì mỗi hàng đã kiểm là đúng) kèm 1 câu ghi rõ quy ước đếm ("dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa trong-dòng 0 dòng mới") — làm ở vòng doc/chữ sau, không mở vòng riêng. Không ảnh hưởng phạm vi hay nội dung V39; chỉ là số đếm trong doc — nhưng chính loại số đếm này đã gây tranh cãi cap ở V37/V39 nên đáng sửa cho sạch.

---

## 7. Đánh giá điều kiện dừng (§3 điều lệ)

**CHƯA đủ "HOÀN THIỆN (local)".** Checkpoint chuẩn hiện đạt theo kiểm chứng của parent (tsc 0, build 0, 75/75 script xanh, chunk < trần, i18n 260/0/1), nhưng còn phát hiện mức nên sửa làm được ở local (TQ-10-S-1/S-2, gộp vào V40) và backlog §5 còn dài (V40–V44 + WF-11 + WF-01 b.1 + KT-04+KT-05 + C-20 + guard + S-9/S-10 + N-5b + cử chỉ kệ + mô hình nhiệt), cộng các mục nghiêm trọng kế thừa chưa đóng (N-2 → V40; S-17 MỞ, ràng buộc vòng C-20; UD-N-1 chờ người dùng quyết merge/deploy) và 44/44 mục "chưa đo" + 34 giả định lab đều chưa đo/xác nhận được ở local.

---

## 8. Chỉ 1 nguồn thấy (những gì chỉ mình Tổng quan Phiên 10 thấy — để parent kiểm chứng)

1. **TQ-10-S-1 (GOAL.md lệch 1 vòng):** chỉ mình tôi đối chiếu GOAL.md với trạng thái hậu-V39 — các đánh giá viên Phiên 09 không thể thấy vì lúc đó V39 chưa chạy. Parent kiểm chứng: đọc `GOAL.md:11/:13/:20/:21` (4 chỗ "Vòng 38"/"74/74"/"Vòng 6–38"/"Vòng 33–38") đối chiếu với doc V39 §0 (75/75, Vòng 1–39).
2. **TQ-10-S-2 (hộp snapshot roadmap :13 vẫn "Vòng 1–38"):** chỉ mình tôi đọc hộp chú thích sau khi header đã lên Vòng 1–39. Parent kiểm chứng: `HAND_ROADMAP_IRONMAN.md:3` (đã Vòng 1–39) so với `:13` (còn Vòng 1–38) — và xác nhận hộp này là văn bản sống (V39 đã sửa `:879` trong chính hộp đó), không phải ảnh chụp đóng băng.
3. **TQ-10-G-1 (tổng §2 doc V39: 31 ≠ 32):** chỉ mình tôi cộng lại các hàng trong bảng đếm. Parent kiểm chứng: cộng tay 8+2+4+0+1+1+7+2+2+2+1+1+1 trong `INTL_VONG39_WF04_CHU.md` §2; đối chiếu `HUONG_DAN_GIAO_VIEN_TAY.md:37/:38/:39` để xác nhận N-2, nút kiềm, INT-11 là 3 dòng khác nhau.
4. **TQ-10-G-2 (đề xuất giữ nguyên câu phủ định 'thả bi tới đích'):** là phán xét của riêng tôi (Tổng quan) về lệch chuẩn do V39 để lại — Chuyên môn / Kỹ thuật / Ứng dụng Phiên 10 có thể có góc khác (vd. Ứng dụng có thể muốn grep = 0 cho sạch). Điều hành quyết cuối; nếu Điều hành chọn đổi chữ thì đó là quyết định vòng sau, không phải lỗi của V39.
5. **Trích dẫn sai trong nhiệm vụ giao phiên ("doc V39 §5 mục 3b"):** chỉ mình tôi đối chiếu — doc V39 §5 không có mục 3b; ghi chú D-23..D-28 thật nằm ở doc V39 §1 mục L + ma trận §4 `:60`. Parent lưu ý khi giao nhiệm vụ cho phiên sau (tránh đi tìm mục không tồn tại).

---

— AI Tổng quan, Hội đồng AI OpenLab 3D, Phiên 10, 2026-11-28. Chỉ đọc + đánh giá; không sửa code/script/doc sản phẩm, không git/push/merge. DỪNG ở báo cáo — không viết code, không quyết định vòng tiếp theo.
