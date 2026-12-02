# BÁO CÁO ĐÁNH GIÁ — AI TỔNG QUAN, HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 08

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá (theo parent kiểm chứng độc lập ~22:10, sau V37 — tôi không chạy lại battery, chỉ đọc code/doc + grep xác minh):** tsc 0, build 0, chunk chính 1.001.898 B (trần 1.048.576 B, dư 46.678 B), battery 73/73 script exit 0, 0 FAIL, 1 SKIP (i18n N10 modal cần window), script V37 46 PASSED / 0 FAILED / 0 SKIPPED, i18n 260 PASSED / 0 FAILED / 1 SKIP. V37 là vòng doc + render S-18, local run copy only, chưa đẩy GitHub.

**Phương pháp:** đọc điều lệ (đã có §6 chữ trigger mới), biên bản Phiên 07, toàn bộ doc V37, doc V34, và mở file Phiên 05 đọc nguyên văn (không sao chép trích dẫn qua trung gian). Mọi trích dẫn "câu X trong doc Y" dưới đây đều đã grep/đọc trực tiếp.

---

## I. PHÁT HIỆN MỨC NGHIÊM TRỌNG

### TQ-08-N-1 — Đính chính S-3 sai hướng: V34 KHÔNG sửa các cụm WF-04; chính V37 đã sửa nhưng doc V37 ghi là "khóa trạng thái hiện tại"

**Vị trí:** `docs/implementation/INTL_VONG37_DOC.md` §7.1, §7.6 (và §9.3); đối chiếu `docs/implementation/hoi-dong/PHIEN_05/02-chuyen-mon.md:93–95, :106–109`, `04-ung-dung.md:42, :46`, `docs/implementation/INTL_VONG34_WF04_HONEST.md`.

**Bằng chứng (đã xác minh độc lập, đọc nguyên văn file Phiên 05):**
- Phiên 05 `02-chuyen-mon.md:93–95` (S4) viết đúng nguyên văn: WF-04 b.2/b.3 "vẫn kể chuyện 'thả viên bi… tới đích'", vị trí `ExperimentWorkflows.ts:407` (concept b.2), `:431` (instruction b.3), `:455` (hint s3b), `:458/:472` (hint s3c), và "V34 đã sửa nhãn/reason/guard nhưng **chưa sửa lời kể hành động**". Đây là trạng thái **sau V34**, đọc code trực tiếp.
- Phiên 05 `02-chuyen-mon.md:106–109` (S6) đề xuất **thêm** cụm "(chưa kể sai số phản ứng bấm tay)" vào reason s3d/s3f, với lý do code "chỉ tiết lộ điều đó trong comment, không nói với học sinh" — tức cụm này **chưa có** trong reason sau V34.
- Phiên 05 `04-ung-dung.md:42, :46` trích nguyên văn reason s3f chứa "nên đo lại với **quãng đường dài hơn**…" và kết luận: "Đây là **lỗi chữ mới do chính V34 viết ra**, không phải lỗi sót lại" (s3f là key mới do V34 tạo — doc V34 §2.1/§2.2).
- Doc V34: grep "tới đích" / "dài hơn" / "phản ứng bấm tay" = **0 trúng**; doc V34 §2.1 không hề tuyên bố sửa 3 cụm này — ngược lại, chính title b.3 của V34 vẫn là "Thả viên bi và bấm giờ…". Script V34 cũng không assert các cụm này (chỉ check s3f `includes('Cảnh báo')`).
- Loại trừ vòng trung gian: doc V35 ghi rõ "không chạm WF-04 (chữ CM-S4/CM-S6/UD-S-14/S-15 gộp V37)" (`INTL_VONG35_WF05_STEP1.md:165`); doc V36 grep "WF-04" = 0 trúng. Vậy các câu chữ hiện tại (concept b.2 "tự quy ước mốc…", instruction b.3 "Tự quy ước mốc bắt đầu/kết thúc…", hint s3b "…bấm Dừng ở mốc kết thúc do em tự quy ước", s3f/s3d cảnh báo đứng trước số liệu + "(chưa kể sai số phản ứng bấm tay)" + "bấm lại ngay tại chỗ" ở cả inline `:480/:482`, `vi.ts:379/:381`, `en.ts:373/:375`) chỉ có thể do **V37** viết — đúng các đề xuất S4/S6/S-14 của Phiên 05.
- Giải thích hợp lý nhất cho đính chính của parent (grep ~21:49 thấy 0 "tới đích"/"dài hơn"): V37 bắt đầu ~21:20 và đã sửa xong chuỗi WF-04 trước lúc parent grep — parent đã đọc **trạng thái đang sửa dở của V37** mà tưởng là công của V34. Đây là suy luận từ mốc thời gian, không phải bằng chứng trực tiếp — nhưng bằng chứng cứng (Phiên 05 + V35/V36 không chạm) đã đủ để kết luận hướng quy kết.

**Hệ quả:** doc V37 §7.1 viết "không tính là sửa mới của V37 (theo đính chính S-3)" và §7.6 chỉ nhận 3 dòng sửa mới — hồ sơ hội đồng từ đây sẽ trích sai "V34 đã sửa", và phạm vi thật của V37 bị che đi (xem TQ-08-S-1). Trạng thái **hiện tại** của code thì đúng (grep 0 "tới đích"/"quãng đường dài hơn" toàn `src/`), chỉ sai **quy kết tác giả**.

**Đề xuất:** Phiên 08 quyết đính chính vào doc V37 §7.1/§7.6 + biên bản Phiên 07: các cụm trên do **V37 sửa** (theo đề xuất S4/S6/S-14 Phiên 05), không phải V34; V34 chỉ tạo key s3f mới (trong đó có lỗi "quãng đường dài hơn"). Không sửa ngược nội dung lịch sử khác.

**Bằng chứng còn thiếu để quy kết tuyệt đối:** run copy không còn `.git` nên không có lịch sử commit để diff trạng thái trước V37; không loại trừ tuyệt đối một sửa tay trực tiếp của parent giữa Phiên 05 và V37 (không có ghi nhận nào về việc đó). Ghi rõ giới hạn này trong biên bản.

---

## II. PHÁT HIỆN MỨC NÊN SỬA

### TQ-08-S-1 — Vượt cap 6 dòng chữ WF-04 gần gấp đôi; §7.1 "3 dòng" mâu thuẫn §9.3 "12 file-dòng" — cả hai đều chưa đúng

**Vị trí:** `INTL_VONG37_DOC.md` §7.1, §7.4, §7.6, §9.3; `src/experiments/ExperimentWorkflows.ts`, `src/i18n/vi.ts:379, :381`, `src/i18n/en.ts:373, :375`.

**Đếm thật (đếm từng dòng vật lý đã đổi so với trạng thái Phiên 05 trích, theo phương pháp loại trừ ở N-1):**
- `ExperimentWorkflows.ts` — 9 dòng: title b.1 vi sửa case "(Chưa…" → "(chưa…" (§7.4); concept b.2 vi viết lại; instruction b.3 vi viết lại; title b.3 vi; title b.3 en; suggestedAction b.3 vi; hint s3b (`:455`); reason s3f inline (`:480`); reason s3d inline (`:482`).
- `vi.ts` — 2 dòng: s3d `:379`, s3f `:381`. `en.ts` — 2 dòng: s3d `:373`, s3f `:375`.
- **Tổng: 13 dòng** (12 nếu không tính sửa case §7.4). Không đếm suggestedAction b.1 và title b.1 en (không đủ bằng chứng là V37 đổi).

**Phán xử:** §7.1 "sửa mới thật 3 dòng" là **sai** (chỉ đếm title b.3 + suggestedAction b.3, bỏ qua 9–10 dòng còn lại do tin đính chính S-3). §9.3 "thực tế 12 file-dòng" **đúng hơn nhiều** (lệch 1 dòng tùy có tính sửa case §7.4 hay không). Phiên 07 chốt cap tối đa 6 dòng cho mục 16 — V37 vượt cap ~2 lần mà không có phê duyệt trước trong hồ sơ; §9.3 ghi "parent xác nhận chấp nhận" nhưng đó là đề nghị, chưa phải xác nhận đã có.

**Đề xuất:** sửa §7.1/§7.6 thành 13 dòng (12 + 1 sửa case §7.4) kèm bảng đếm như trên; parent xác nhận chấp nhận vượt cap (hoặc ghi rõ không chấp nhận thì rút gọn ở vòng sau — nội dung chữ hiện tại là đúng, chỉ là vấn đề phạm vi).

### TQ-08-S-2 — Doc V37 tự mâu thuẫn số liệu i18n: §0 ghi 256 PASSED, §7.5 ghi 260/0/1

**Vị trí:** `INTL_VONG37_DOC.md:15` ("`verify-i18n` | exit 0 (256 PASSED)") vs `:120` ("`verify-i18n` báo **260 PASSED, 0 FAILED, 1 SKIPPED**"). Số đúng theo parent kiểm chứng là **260/0/1**; §0 viết trước khi sửa §7.5 nên stale. Đề xuất: sửa §0 thành 260/0/1 (cùng đợt đính chính N-1/S-1).

### TQ-08-S-3 — Bảng "địa chỉ chuẩn hiện hành" (§1) — bảng duy nhất để tra cứu — có 2 địa chỉ sai

**Vị trí:** `INTL_VONG37_DOC.md` §1.
1. `shelfLanding` ghi `:979–984`, thực tế **`:980–985`** (`grep -n "const shelfLanding"` = `:980`; 5 điều kiện `:981–985`, `if` ở `:986`). Sai cả hai đầu, lệch 1 dòng — đúng kiểu lỗi TQ-S-3 lập ra để diệt.
2. `mirrorHandedness` ghi "dùng ở `HandCameraPanel.tsx:38`" — **sai**: `:38` trong `src/components/hand-tracking/HandCameraPanel.tsx` chỉ là dòng comment; chỗ dùng thật duy nhất là `src/hand-tracking/HandTrackingController.ts:290` (`handedness: mirrorHandedness(...)`, import ở `:23`). Lỗi này kế thừa từ Phiên 07 §3 mục 10, V37 sao chép lại không kiểm.

**Đã kiểm đúng (ngẫu nhiên 5 địa chỉ khác):** reconcile kệ `1732–1762` (comment `:1732`, `if` `:1733`, object đóng `:1761`, `}` `:1762`); `case 'commit-slot':` `:2709`; wrapper `commitHandSlot` `:2560`; `findNearestHandTarget` `:294–337` (định nghĩa `:294`, `}` đóng `:337`); `stepHandDrop` `:878`; `tickHandDrop` `:2767–2780` (xem G-1); `handleHandEvent` `:2784`; `applySlotPatch` `:213`; `startHandDrop` grep `src/` = 0 trúng; `nearest()` không còn định nghĩa/lời gọi (chỉ còn nhắc trong comment).

**Đề xuất:** sửa §1 thành `shelfLanding :980–985` và `mirrorHandedness — handMath.ts:933, dùng ở HandTrackingController.ts:290`; vòng doc sau thêm check tĩnh khóa 2 địa chỉ này vào script verify của mình.

### TQ-08-S-4 — Mục 2 ghi "Xong" nhưng header roadmap vẫn mang số liệu tiền-V37

**Vị trí:** `docs/implementation/HAND_ROADMAP_IRONMAN.md:3–4`: "Vòng 1–36; … battery 72/72 script exit 0" và "v2.5.0 + Vòng 1–36 + GĐ1–GĐ5". Sau V37 phải là **Vòng 1–37, 73/73**. V37 cập nhật header nhưng chỉ nâng tới V36 — vòng doc tự tạo drift mới ngay khi vừa xong. Đề xuất: V38 (hoặc lần chạm roadmap tới) nâng header lên 1–37, 73/73; từ nay header roadmap cập nhật **sau khi** battery cuối chạy xong, không cập nhật giữa vòng.

### TQ-08-S-5 — Mục 3 trong bảng §2 lặp lại địa chỉ cũ `:34–36`, mâu thuẫn chính §7.7 của doc

**Vị trí:** `INTL_VONG37_DOC.md:43` (bảng §2 mục 3: "header script V33 `:34–36`") vs `:136` (§7.7: đúng là `:39–40`). Thực tế: `:34–36` là đúng ở thời Phiên 07; V37 chèn nhãn 5 dòng vào đầu header script V33 (`scripts/verify-vong33-a2-shelf.ts:4–8`) nên "(vô hại" dời xuống `:39–40` (grep xác nhận `:39`). Đề xuất: sửa hàng mục 3 thành `:39–40` + ghi chú "dời +5 dòng do nhãn V37".

---

## III. PHÁT HIỆN MỨC GHI CHÚ

### TQ-08-G-1 — `tickHandDrop :2767–2780` mơ hồ 1 dòng
`}` đóng thân arrow ở `:2780`, nhưng câu lệnh đầy đủ `}, [buildCtx, applyHandSessionEffects]);` ở `:2781`. Theo TQ-S-3 ("đọc tới dấu `}` đóng") thì `:2780` là chấp nhận được; đề xuất vòng doc sau ghi rõ quy ước: range hàm callback tính tới `}` hay tới hết câu lệnh.

### TQ-08-G-2 — Số dòng roadmap `:191`/`:409` trong bảng §2 (mục 8/9) không khớp sau khi V37 sửa roadmap
`grep commit-slot` trong roadmap nay trúng `:431` (nội dung bổ sung A2/`commit-slot` có thật); sed `:407–412` cho thấy đó là nội dung §4.1, không phải §5 GĐ5. Nội dung sửa thì có, chỉ sai số dòng tham chiếu — cần Kỹ thuật/Phiên sau kiểm lại số dòng roadmap `:191`/`:409` trước khi trích dẫn tiếp.

### TQ-08-G-3 — Còn sót đã biết, chưa đóng
Hint s3b `ExperimentWorkflows.ts:455` vẫn còn "…rồi thả viên bi, bấm Dừng ở mốc kết thúc do em tự quy ước" — doc V37 §7.6 đã ghi để Phiên 08 quyết, không tự mở rộng. Giữ mở, không coi là đã xong.

### TQ-08-G-4 — Câu hỏi mở N9 skip (§7.5) vẫn mở
Vì sao probe N9 skip ở V36 trong khi import tĩnh card vẫn nạp được — không có bằng chứng mới; log battery V36 đã bị ghi đè. Không ảnh hưởng kết quả V37 (N9 nay pass thật). Giữ mở cho parent/Phiên 08 nếu cần.

### TQ-08-G-5 — GOAL.md còn 1 dòng trạng thái chưa rõ
`GOAL.md` đã cập nhật đúng tới V37 (Vòng 1–37, 73/73, chunk 1.001.898 B, backlog Phiên 07, S-17 MỞ, rubric C-20 đã duyệt) — **đạt**. Chỉ còn dòng "Kiểm tra trực quan 10 builder 3D trên link chính (đang chạy)" không rõ kết quả/xong chưa — parent nên chốt hoặc bỏ dòng này.

### TQ-08-G-6 — "nearest() đã chết" — comment nhắc tên còn lại là vô hại
`handMath.ts:1450/:1472/:1504`, `handSession.ts:285` còn nhắc "nearest()" trong comment (không còn định nghĩa/lời gọi). Không cần sửa; §1 đã viết đúng ("không còn định nghĩa/lời gọi").

---

## IV. ĐỐI CHIẾU NHANH THEO NHIỆM VỤ

**1. 18 mục + 3 mục thêm (Phiên 07 §3):** làm đủ về nội dung 16/21 mục (1, 4, 5, 6, 7, 10, 11, 12, 13, 17, 18, 19, 20, 21 + 2/3/16 có khiếm khuyết — xem S-4, S-5, N-1/S-1). Đã xác minh độc lập bằng file thật: mục 5 (ghi chú S-17 ở biên bản Phiên 06 `:47/:92/:104`), mục 6 (doc V33 đã sửa 1732–1762 kèm marker V37), mục 12 (doc V35 `:107` "93 PASSED runtime"), mục 17 (file mới `MA_TRAN_WF_TAY.md` + `HUONG_DAN_GIAO_VIEN_TAY.md` — có đủ 2 đáp án V36 đổi, giới hạn UD-07-S-1 bán kính 20 cm, 4 cập nhật §2.1–2.4), mục 19 (ghi chú KT-05 ở biên bản Phiên 06 `:62/:64`, khoản (c) bỏ đúng), mục 20 (nhãn "Ảnh chụp lúc V33" ở header script V33 `:4–8`), mục 21 (doc V36 `:75/:79` đã sửa). **Chưa làm — đúng như quyết định, chờ parent:** mục 14 (PDF v3) và mục 15 (space "Quản lý dự án OpenLab 3D" — nội dung cần đổi đã ghi đúng ở doc V37 §6, parent áp dụng sau).

**2. Doc drift còn lại:** GOAL.md đạt (xem G-5); PDF v2 §7 + space vẫn lỗi thời/chưa cập nhật — đã ghi đúng là chờ parent, không phải lỗi của V37; **mâu thuẫn §9.3 vs §7.1: §9.3 đúng hơn** — con số xác minh được là **13 dòng** (12 nếu không tính sửa case §7.4), §7.1 "3 dòng" sai.

**3. Đính chính S-3: bằng chứng nghiêng hẳn về Phiên 05** (V34 không sửa; V37 sửa) — xem N-1. Giới hạn: không có `.git` để diff; không loại trừ tuyệt đối sửa tay ngoài vòng (không có ghi nhận).

**4. Trigger (§6 điều lệ):**
- **V37 KHÔNG tự kích hoạt.** (a): mọi sửa `src/` đều thay tại chỗ, không thêm/bớt dòng ròng phía trên địa chỉ chuẩn nào trong `App.tsx`/`handSession.ts`/`handMath.ts` (GuideNextActionCard +1 import, MathFormula −1 dòng — đều không phải file chuẩn; comment `startHandDrop` thay tại chỗ) → **0 địa chỉ chuẩn bị dời** (< ngưỡng 2). Lưu ý sát ngưỡng: V37 chèn 5 dòng nhãn vào header script V33, dời 1 địa chỉ đã tuyên bố (`:34–36` → `:39–40`) — 1 < 2 nên không kích hoạt, nhưng đây đúng là cơ chế trigger cần bắt; vòng sau chèn nhãn kiểu này phải đếm. (b): 0 địa chỉ chết mới phát hiện (6 comment `startHandDrop` đã biết từ Phiên 07). (c): mục doc có tên kèm đủ.
- **V38 (WF-15, ~12 dòng) nguy cơ kích hoạt thấp.** Phạm vi chạm `ExperimentWorkflows.ts`, `vi.ts`, `en.ts`, `LabViewport3D.tsx`, `types.ts:405` — **không file nào chứa địa chỉ chuẩn** (bảng §1 chỉ có `App.tsx`, `handSession.ts`, `handMath.ts`); thay key `phHcl` → `phCh3cooh` là sửa tại chỗ/thêm-bớt dòng trong file i18n không chuẩn. Rủi ro duy nhất là (b): nếu lúc grep `phHcl` phát hiện thêm ≥ 2 địa chỉ chết mới thì trigger kích hoạt — yêu cầu V38 ghi lại mọi địa chỉ chết phát hiện thêm trong doc của mình (dù chỉ 1).

**5. Drift mới sau V37:** kiểm 8+ địa chỉ §1 — 6 đúng hoàn toàn, 2 sai (S-3: `shelfLanding :979–984` → `:980–985`; `mirrorHandedness` dùng ở `HandTrackingController.ts:290`, không phải panel `:38`).

---

## V. KẾT LUẬN — ƯU TIÊN LỚN NHẤT LÚC NÀY

1. **Sửa hồ sơ S-3 + số dòng WF-04 trước khi làm V38** (đính chính V37 §7.1/§7.6/§9.3 và bảng §1: V37 sửa 13 dòng, `shelfLanding :980–985`, `mirrorHandedness` dùng ở `HandTrackingController.ts:290`) — vì bảng "địa chỉ chuẩn" và quy kết tác giả sai sẽ làm mọi vòng sau trích dẫn sai theo.
2. **Parent xác nhận vượt cap 6 dòng của mục 16** (thực tế 13 dòng, nội dung đúng) để khép V37 cho sạch, rồi mới giao V38 WF-15 — V38 không có nguy cơ trigger, chỉ cần dặn ghi lại địa chỉ chết phát hiện thêm.
3. **PDF v3 và space vẫn là 2 drift mở duy nhất ngoài code** — chờ parent, không chặn V38.

— AI Tổng quan, Phiên 08, 2026-11-27. Chỉ đọc + đánh giá; không sửa code/script/doc, không git/push/merge.
