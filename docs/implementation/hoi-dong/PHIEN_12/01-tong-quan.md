# PHIÊN 12 — BÁO CÁO AI TỔNG QUAN

**Ngày:** 2026-11-28 (rạng sáng, sau khi Vòng 41 chốt kiểm chứng 02:46) ·
**Vai:** Tổng quan (§1.1 điều lệ — hệ thống có nhất quán không, các vòng đã làm
có khớp nhau không, tài liệu có đúng với code không, ưu tiên lớn nhất lúc này) ·
**Phạm vi:** chỉ đọc và đánh giá trên bản sao chạy thử
`~/workspace/openlab-3d-v250-run`; không sửa code/doc/script, không git/npm,
không push/merge, không chạm `public/hand-tracking/`, scorm zip,
`WF0708_NEW_BLOCK.ts.txt`.

## 0. Trạng thái hệ thống lúc đánh giá + số tự chạy trong phiên này

- V41 (A3 — không xoay vật con đang gắn khi đang cầm) đã CHỐT KIỂM CHỨNG XONG
  theo parent (02:33–02:46): script V41 49 PASSED / 0 FAILED / 0 SKIPPED,
  tsc 0, build 0, chunk chính 1.002.126 B (trần 1.048.576 B), battery parent
  77/77 script exit 0, 0 FAIL, i18n 260/0/1, V40 sau sửa §6: 78/0, V39: 62/0.
- **Tự chạy lại trong phiên này (bằng chứng gốc, không sao chép):**
  `scripts/verify-vong41-a3.ts` → **49 PASSED, 0 FAILED, 0 SKIPPED**
  (kèm check lồng: i18n exit 0, V40 exit 0, V39 exit 0);
  `scripts/verify-vong40-n2.ts` → **78 PASSED, 0 FAILED, 0 SKIPPED**.
- tsc / build / battery toàn bộ / chunk **không chạy lại trong phiên này** —
  các số đó dẫn theo doc V41 §0 + parent kiểm chứng 02:33–02:46.
- Số vòng hiện hành (parent xác nhận Phiên 11 §7.1): A3 = V41 (đã xong);
  WF-05 bước 2 → V42; solver → V43; PHM → V44. Biên bản Phiên 09/10 ghi số
  cũ ("V42 solver", "V43 A3"), không sửa ngược.

## Kết luận chung

1. **V41 đúng phạm vi quyết định Phiên 11 §3, không hồi quy code đo được.**
   Điều kiện A3 có thật trong code, đối xứng đúng với nhánh chưa cầm; 3 test
   khóa đọc đúng mô tả; harness V40 §6 đã sửa đúng tiêu chí (neo PHIÊN_01–10)
   và chạy lại 78/0; mục doc C1–C5 + C-bổ sung + D-45 + GOAL.md đều đúng chữ
   — trừ 2 điểm sót (TQ-12-S-1, TQ-12-S-2) và 1 cụm tham chiếu số cũ còn sống
   đủ ngưỡng dọn (TQ-12-S-3).
2. **Trigger điều lệ §6 KHÔNG kích hoạt ở V41** (xem §2) — 0/12 địa chỉ chuẩn
   bị dời, 0 địa chỉ chết mới, mục doc V41 đầy đủ. Nhưng cụm tham chiếu số
   vòng cũ còn sống đã đủ ngưỡng dọn theo quy tắc Phiên 09 §1.3.6 (≥ 5) —
   dọn ở vòng chỉ-chữ gần nhất, không chờ trigger (b).
3. **V42 (WF-05 bước 2) vẫn CHƯA đủ điều kiện giao** — không có file thiết
   kế (tìm `*STEP2*` / `*V42*` / `*BACKBONE*` trong toàn bộ bản sao = 0 kết
   quả; chỉ có `INTL_VONG35_WF05_STEP1.md`). Theo fallback Phiên 11 §7.4
   (parent đã xác nhận): **solver (V43) lên trước**.
4. **Không có phát hiện mới mức nghiêm trọng.** 2 nghiêm trọng kế thừa vẫn
   MỞ (S-17; UD-N-1 chưa lên web) — đều chờ người, không đóng được ở local
   (xem §6).

---

## 1. Đối chiếu V41 với quyết định Phiên 11 §3 (đọc code/doc thật)

| Mục quyết định | Kết quả kiểm tra | Kết luận |
|---|---|---|
| **A. Code — 1 điều kiện trong `decideRotateTarget`** | `src/hand-tracking/handMath.ts:1520`: `if (held.attachedToInstanceId) return null;` — nằm trong nhánh holding `if (held) {` :1517–1530, ngay sau 2 dòng comment V41 (:1518–1519). Nhánh chưa cầm bỏ qua vật con tại :1539 (`if (c.attachedToInstanceId) continue;`) và kệ tại :1540 — đối xứng đúng. Cơ chế được viện dẫn đúng: commit xoay mỗi 100 ms ở `handSession.ts:843` (`if (now - advanced.lastCommitMs >= 100)` — đọc thật). Phương án dự phòng (kiểm thêm `attachmentSlot`) không kích hoạt — `attachedToInstanceId` đủ, đúng như doc V41 §1. | **ĐÚNG** (chỉ sai số dòng trích dẫn trong doc — xem TQ-12-S-4) |
| **A. Test khóa (script mới)** | `scripts/verify-vong41-a3.ts` (244 dòng — đếm thật bằng `wc -l`): §1 có 3 test khóa đúng mô tả doc V41 §1 — Test 1: cầm vật con `inside-vessel` (nhiệt kế `INST-THM-0001` trong bình) + chụm 2 tay → `null`; Test 2: cầm vật top-level + chụm → vẫn xoay vật đó; Test 3: chưa cầm, vật con gần trung điểm → bỏ qua vật con, chọn vật top-level (test 3 có 2 assert, thêm trường hợp chỉ có vật con → `null`). Chạy lại: **49/0/0**. | **ĐÚNG** |
| **B. Harness — sửa check §6 script V40** | `scripts/verify-vong40-n2.ts:302–307`: `hoiDongDirs` neo danh sách cố định PHIÊN_01–10, không đếm phiên sau. Chạy lại trong phiên này: **78/0/0**. Tiêu chí "giữ xanh khi Phiên 12 thêm báo cáo" chưa chứng minh trọn vẹn trong phiên này (mới chỉ có file 01 này) — parent/Điều hành chạy lại script V40 sau khi Phiên 12 ghi đủ 5 file để chốt tiêu chí này. | **ĐÚNG** (chờ chạy lại cuối phiên) |
| **C1. Roadmap :13 + header :3 → "Vòng 1–41"** | `HAND_ROADMAP_IRONMAN.md:3` header "Vòng 1–41" ✓; `:13` "(Vòng 1–41, chưa lên" ✓. Script V41 kiểm đúng 2 dòng này (index 2 và 12) và xanh. | **ĐÚNG** — nhưng sót `:4` (TQ-12-S-2) |
| **C2. Doc V39 :93 "31" → "32"** | `INTL_VONG39_WF04_CHU.md:93` (đọc thật): "thực tế 32 dòng chạm, 12 file" ✓. | **ĐÚNG** |
| **C3. Guide §2.3 bỏ "nhà trường đang xem lại"** | `HUONG_DAN_GIAO_VIEN_TAY.md` §2.3 (đọc thật): "...cách tính này đang chờ xác nhận trước khi WF-04 vào pilot." — không còn chủ ngữ sai ✓. | **ĐÚNG** |
| **C4+C5. Guide §3 +2 câu** | `HUONG_DAN_GIAO_VIEN_TAY.md:36` (đọc thật): "Tắt camera rồi bật lại trong cùng tab KHÔNG hỏi lại — muốn hỏi lại khi đổi học sinh thì phải đóng tab." + "Lưu ý: xóa dữ liệu trang web cũng đặt lại công tắc giáo viên — bật lại công tắc sau khi xóa." — cả 2 câu đều có, trong cùng bullet S-11 ✓. | **ĐÚNG** |
| **C-bổ sung: ma trận :24, doc V36 :116, doc V38 :84, doc V40 :207–210** | Ma trận `:24` "Bước 2 (V42)" ✓; doc V36 `:116` "WF-05 bước 2 (V42), A3 (V41)" ✓; doc V38 `:84` "V41 A3 → V44 PHM" ✓; doc V40 `:207–210` "V42 WF-05 bước 2 ... A3 (V41) lên trước ... Thiết kế V42 ..." ✓. 2 dòng tường thuật doc V40 `:81`/`:83` giữ nguyên số cũ đúng phạm vi ✓. | **ĐÚNG** — trừ sót doc V38 `:83` (TQ-12-S-1); comment `ExperimentWorkflows.ts:575` là để V42, không phải sót (TQ-12-G-1) |
| **D1. D-45 mới trong ma trận §4** | `MA_TRAN_WF_TAY.md:108` có hàng D-45 (đồng ý camera trên trình duyệt thật — tick checkbox thì nút mở khóa; tắt/bật lại cùng tab không hỏi lại; đóng tab hỏi lại; công tắc giáo viên vẫn khóa được); header `:58` ghi **45/45 "chưa đo"** ✓. | **ĐÚNG** |
| **D2. Kế hoạch đo đợt đầu = nhóm mắt-browser + D-33** | Ghi trong doc V41 §4; D-32 rời đợt đầu theo UD-11-S-5 (Phiên 11 đã kiểm chứng bằng `PILOT_WORKFLOWS` — WF-04 chưa vào pilot). Kế thừa Phiên 11, không kiểm lại `guidePilotConfig.ts` trong phiên này. | **ĐÚNG** (kế thừa) |
| **E. Doc V41 + GOAL.md chốt vòng** | `INTL_VONG41_A3.md` tồn tại, 179 dòng (`wc -l`); có A–D + bảng đếm + bảng đối chiếu số cũ→mới + kiểm trigger §8 ✓. GOAL.md (goal workspace): tiêu đề "cập nhật tới Vòng 41", "Vòng 1–41", "77/77", "Đẩy Vòng 6–41", backlog "V41 A3 → V42 WF-05 bước 2 → V43 vòng solver → V44 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 gộp → rubric C-20 kèm S-17 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20" — khớp doc V41 §7 ✓. Bảng đếm §5: `wc -l` xác nhận doc V41 179 dòng, script V41 244 dòng; tổng 490 parent đã cộng lại đúng (7+30+10+2+1+1+1+7+3+244+5+179). | **ĐÚNG** (trừ chữ §8 — TQ-12-G-3; số dòng trích dẫn — TQ-12-S-4) |

---

## 2. Kiểm trigger điều lệ §6 (kéo vòng doc lên sớm) ở V41

- **(a) Địa chỉ chuẩn dời: 0.** V41 chỉ chạm code ở `handMath.ts` vùng
  :1500–1520 (doc-block + nhánh holding của `decideRotateTarget`). Địa chỉ
  chuẩn duy nhất trong file này là `mirrorHandedness` (`handMath.ts:933`) —
  nằm phía TRÊN điểm chèn nên không dời. 11 địa chỉ còn lại ở `App.tsx` /
  `handSession.ts` — V41 không chạm 2 file này. Kiểm lại toàn bộ bảng
  12/12 ở §4.1, tất cả còn đúng.
- **(b) Địa chỉ chết mới: 0.** Không phát hiện địa chỉ dòng chết mới. Cụm
  tham chiếu số vòng cũ còn sống (TQ-12-S-3) là **1 nguyên nhân gốc duy nhất**
  (đánh lại số Phiên 11 §7.1), không phải ≥ 2 địa chỉ chết phân biệt — nên
  không kích hoạt trigger (b). Nhưng cụm này đủ ngưỡng dọn theo quy tắc
  Phiên 09 §1.3.6 (≥ 5 tham chiếu) → dọn ở vòng chỉ-chữ gần nhất.
- **(c) Mục doc bắt buộc: đủ.** Doc V41 có A–D + bảng đếm + bảng đối chiếu +
  kiểm trigger.
- **Kết luận: trigger KHÔNG kích hoạt ở V41** — khớp kết luận doc V41 §8
  (đã kiểm chứng độc lập, trừ 1 sai số dòng trong chính §8 — TQ-12-S-4).

---

## 3. V42 (WF-05 bước 2) đã đủ điều kiện giao chưa — CHƯA

- Tìm file thiết kế trong toàn bộ bản sao (`find` theo tên `*STEP2*` /
  `*V42*` / `*BACKBONE*`, trừ `node_modules`/`.git`): **0 kết quả**.
  Trong `docs/implementation/` vẫn chỉ có `INTL_VONG35_WF05_STEP1.md`.
  Kết quả giống hệt Phiên 11 kiểm (§1.1.3) — không có gì thay đổi sau V41.
- 3 câu backbone Phiên 11 §2 #1 vẫn chưa có ai trả lời bằng văn bản thiết kế
  (kế thừa Phiên 11 CM-11-S-3, không đọc lại `AssemblySystem.ts` trong phiên
  này): (a) SOC — `socketEdges` :1195–1202 không có trong `steps` :1209–1213
  của `existsBackbonePath` :1203–1236; (b) SWT có phải cạnh BFS không; (c)
  cổng vào `:1204` trả false khi thiếu RHE/RES trước cả BFS. Thêm 2 điểm
  Phiên 11 ghi: công thức b.4 `:569` vẫn sai hướng; guard b.4 tìm `lamp` ở
  `:577` rồi không dùng — thiết kế phải trả lời cả 2.
- Điều kiện tiên quyết "có thiết kế" đã chốt 2 phiên (Phiên 10 §4,
  Phiên 11 §4). Giao V42 khi chưa có thiết kế là vi phạm điều kiện này.
- **Hệ quả: áp dụng fallback Phiên 11 §7.4 (parent đã xác nhận) — solver
  (V43) lên trước, WF-05 b2 lùi 1 vòng.** Xem đề xuất ở §7.

---

## 4. Nhất quán tổng thể

### 4.1 Bảng địa chỉ chuẩn 12/12 (doc V37 §1) — còn đúng sau V41

Đối chiếu từng địa chỉ bằng grep/sed thật trong phiên này:

| # | Địa chỉ chuẩn (doc V37 §1) | Kiểm lại | Kết luận |
|---|---|---|---|
| 1 | Reconcile kệ `App.tsx` 1732–1762 (comment :1732, `if` :1733, object đóng :1761, `}` :1762) | `:1732` comment "0. Nếu thiết bị đang nằm trong Khu trưng bày..."; `:1733` `if (inst.instanceState.attachmentSlot === 'shelf')`; `:1761` `};`, `:1762` `}` | ✓ đúng |
| 2 | `case 'commit-slot':` `App.tsx` :2709 | grep = :2709 | ✓ đúng |
| 3 | Wrapper `commitHandSlot` `App.tsx` :2560 | grep = :2560 | ✓ đúng |
| 4 | `findNearestHandTarget` `handSession.ts` :294–337 | `export function` :294; `}` đóng :337 | ✓ đúng |
| 5 | `stepHandDrop` `handSession.ts` :879 | `export function stepHandDrop(` :879 | ✓ đúng |
| 6 | `applySlotPatch` `handSession.ts` :213 | `export function applySlotPatch(` :213 | ✓ đúng |
| 7 | `shelfLanding` `handSession.ts` :980–985 | `const shelfLanding =` :980, khối điều kiện tới :985 | ✓ đúng |
| 8 | `tickHandDrop` `App.tsx` :2767–2781; comment :2760–2766 | Comment "Vòng 32: vỏ rAF..." :2760–2766; `const tickHandDrop` :2767; `}, [...]` đóng :2781 | ✓ đúng |
| 9 | `handleHandEvent` `App.tsx` :2784 | `const handleHandEvent = useCallback(` :2784 | ✓ đúng |
| 10 | `mirrorHandedness` `handMath.ts:933`, dùng ở `HandTrackingController.ts:290` (import :23) | Định nghĩa :933 ✓; lời gọi :290 ✓; import :23 ✓ | ✓ đúng |
| 11 | `startHandDrop` — đã chết | grep `startHandDrop` trong `src/` = 0 kết quả | ✓ đúng |
| 12 | `nearest()` — đã chết | grep `nearest(` trong `src/` chỉ còn nhắc trong comment doc (`handMath.ts:1450/:1472/:1507`), không còn định nghĩa/lời gọi code | ✓ đúng |

**12/12 còn đúng sau V41.** V41 không dời địa chỉ chuẩn nào (điểm duy nhất
V41 chạm trong `handMath.ts` nằm dưới :933).

### 4.2 Grep số vòng cũ hướng tới tương lai trong doc sống (trừ `hoi-dong/`)

- Mẫu `"V42 solver"` / `"A3 (V43)"` / `"solver (V42)"` / `"V43 A3"`: chỉ còn
  2 dòng tường thuật doc V40 `:81`/`:83` (giữ nguyên có chủ ý, đúng phạm vi)
  + các dòng trong chính doc V41 §0/§3/§7 trích lại số cũ để đối chiếu
  (không phải tham chiếu hướng tới tương lai) — **0 điểm sót theo 2 mẫu này**,
  khớp tuyên bố doc V41 §3.
- Nhưng grep rộng hơn bắt thêm các mẫu khác mà V41 không grep (xem TQ-12-S-1
  đến TQ-12-S-3): `"bước 2 (V41)"` còn ở doc V35 ×4 + doc V37 :5 (đã biết,
  có chủ ý, khóa bởi check script V40); `"V41 — WF-05 bước 2"` còn ở doc
  V38 :83 (sót); `"Vòng 1–40"` còn ở roadmap :4 (sót); `"V40 WF-05 bước 2 →
  V41 A3 → V42 PHM"` còn ở doc V37 :180 (ảnh chụp quyết định cũ — xem
  TQ-12-G-2). **Tuyên bố "0 điểm sạch" của doc V41 §3 chỉ đúng trong phạm vi
  2 mẫu đã grep, không bao quát toàn bộ cụm số cũ.**
- Catalog map: grep `"(V40)"` = đúng 1 tại `:60` (ghi chú V40) — khớp kỳ
  vọng check §6 script V40.

### 4.3 Roadmap / GOAL.md / ma trận có khớp số vòng hiện tại (V41) không

- Roadmap: header `:3` ✓, `:13` ✓ — nhưng `:4` còn "Vòng 1–40"
  (TQ-12-S-2). 2/3 điểm đã khớp, 1 điểm sót.
- GOAL.md: khớp V41 ở mọi điểm script kiểm (tiêu đề, "Vòng 1–41",
  "77/77", "Đẩy Vòng 6–41", "Vòng 33–41", backlog số mới) ✓. Các mục
  "Còn chờ" (đẩy Vòng 6–41, space, PDF v3, INT-11) vẫn đúng trạng thái chờ.
- Ma trận: `:24` "Bước 2 (V42)" ✓; §4 header "45/45 chưa đo" ✓, hàng D-45
  `:108` ✓; hàng WF-07 ghi "A3 không chặn WF-07" (đúng — SLB/PRM không phải
  vật con `inside-vessel`) ✓. Chưa phát hiện lệch ma trận sau V41.

---

## 5. Phát hiện

### 5.1 Mức nghiêm trọng — KHÔNG CÓ phát hiện mới

V41 đúng phạm vi, không hồi quy code đo được (script V41 49/0 + V40 78/0
chạy lại trong phiên này). 2 nghiêm trọng kế thừa vẫn mở — xem §6, cả 2 đều
chờ người nên không có gì để đóng trong phiên này.

### 5.2 Mức nên sửa

**TQ-12-S-1 — Doc V38 :83 còn số cũ "V41 — WF-05 bước 2", tự mâu thuẫn
với :84 ngay dòng dưới.**

- Vị trí: `docs/implementation/INTL_VONG38_WF15.md:83` (mục §7 "Việc chưa
  làm / việc còn lại cho parent", item 3).
- Hành vi hiện tại: "3. **V41 — WF-05 bước 2** (cần **thiết kế trước** khi
  giao vòng — chưa thấy file thiết kế trong `docs/implementation/`)." — trong
  khi item 4 ngay dòng dưới (`:84`, V41 vừa sửa) viết "V41 A3 → V44 PHM".
  Hai vòng khác nhau cùng mang số V41 trong cùng một danh sách — đúng mẫu
  lỗi V40 từng sửa ở doc V36 :116 ("dòng liệt kê 2 vòng khác nhau cùng số
  V41").
- Hành vi đúng: "3. **V42 — WF-05 bước 2** (cần **thiết kế trước** khi giao
  vòng — chưa thấy file thiết kế trong `docs/implementation/`)."
- Đề xuất sửa: sửa 1 dòng ở vòng doc sau. Không script nào khóa `:83`
  (script V41 §2 chỉ kiểm `:84` — đã xác minh bằng grep); V41 C-bổ sung sửa
  `:84` cùng §7 nhưng bỏ qua `:83` kề bên — đây là điểm sót thật của V41,
  không phải "còn lại có chủ ý".

**TQ-12-S-2 — Roadmap :4 còn "Vòng 1–40" trong khi :3 và :13 đã "Vòng 1–41".**

- Vị trí: `docs/implementation/HAND_ROADMAP_IRONMAN.md:4`.
- Hành vi hiện tại: "Bản sao làm việc: `~/workspace/openlab-3d-v250-run`
  (v2.5.0 + Vòng 1–40 + GĐ1–GĐ5, local only, chưa push)." — bản sao hiện
  chứa tới Vòng 1–41 nên câu này sai sự thật.
- Hành vi đúng: "(v2.5.0 + Vòng 1–41 + GĐ1–GĐ5, local only, chưa push)."
- Đề xuất sửa: sửa 1 dòng ở vòng doc sau; không script nào kiểm dòng 4
  (script V40/V41 chỉ kiểm dòng `:13` [index 12] và header `:3` [index 2]).
  Cùng mẫu TQ-11-S-1 (số tuyệt đối đóng băng trong roadmap) — V41 C1 sửa
  `:13` + `:3` nhưng bỏ qua `:4` kề bên.

**TQ-12-S-3 — Cụm tham chiếu số vòng cũ còn sống trong doc sống đủ ngưỡng
dọn (quy tắc Phiên 09 §1.3.6: cụm ≥ 5 thì dọn ở vòng chỉ-chữ gần nhất).**

- Vị trí: 8 tham chiếu / 7 dòng / 4 file, 1 nguyên nhân gốc duy nhất (đánh
  lại số Phiên 11 §7.1):
  - `INTL_VONG35_WF05_STEP1.md` :6, :91, :162, :168 — "bước 2 (V41)" ×4
    (đã biết; còn khóa bởi check `scripts/verify-vong40-n2.ts:273` đếm đúng 4).
  - `INTL_VONG37_DOC.md` :5 — "WF-05 bước 2 (V41)" (đã biết; còn khóa bởi
    check `scripts/verify-vong40-n2.ts:280`).
  - `INTL_VONG38_WF15.md` :83 — "V41 — WF-05 bước 2" (mới, TQ-12-S-1).
  - `HAND_ROADMAP_IRONMAN.md` :4 — "Vòng 1–40" (mới, TQ-12-S-2).
  - `INTL_VONG37_DOC.md` :180 — "V40 WF-05 bước 2 → V41 A3 → V42 PHM"
    (2 số cũ trong 1 dòng; xem TQ-12-G-2 về ranh giới ảnh chụp).
- Hành vi hiện tại: doc V41 §6 chỉ ghi 2 điểm đầu là "còn lại có chủ ý";
  3 điểm sau chưa được ghi ở đâu.
- Hành vi đúng: toàn bộ cụm được dọn gộp ở vòng chỉ-chữ gần nhất (vòng doc
  sau), sửa đồng thời check §6 script V40 (`:273`, `:280`) theo KT-08-S-1
  (vòng nào chạm nội dung script khóa thì cập nhật script đó).
- Đề xuất sửa: không mở vòng riêng chỉ vì chữ; không chờ trigger (b) vì đây
  là 1 nguyên nhân gốc, không phải ≥ 2 địa chỉ chết mới. Xác nhận cách xử lý
  "để vòng doc sau" của doc V41 §6 đối với 2 điểm đã biết — chỉ bổ sung 3
  điểm mới phát hiện vào cùng cụm.

**TQ-12-S-4 — Doc V41 §1/§8 trích sai số dòng sau khi chính V41 chèn dòng
vào `handMath.ts` (bài học TQ-07-S-1: trích dẫn phải grep xác minh, không
sao chép từ biên bản/quyết định).**

- Vị trí: `docs/implementation/INTL_VONG41_A3.md` §1 và §8.
- Hành vi hiện tại:
  - §1 viết "nhánh holding :1514–1524" và "nhánh chưa cầm (:1531–1533)".
  - §8 viết "findNearestHandTarget :292–335".
- Hành vi đúng (đọc thật trong phiên này):
  - Hàm `decideRotateTarget` bắt đầu `:1510`; nhánh holding `:1517–1530`,
    điều kiện A3 tại `:1520`; check chưa cầm tại `:1539` (attached) và
    `:1540` (shelf). Các số `:1514–1524` / `:1531–1533` là số dòng TRƯỚC khi
    V41 chèn dòng (quyết định Phiên 11 §3 trích theo trạng thái tiền-V41) —
    doc V41 đã sao chép mà không grep lại sau khi chèn.
  - `findNearestHandTarget` thật là `:294–337` (khớp bảng chuẩn doc V37
    §1), không phải `:292–335`.
- Đề xuất sửa: đính chính 3 chỗ trong doc V41 ở vòng doc sau. Không script
  nào khóa các số dòng này (grep `"1514"|"1524"|"1531"|"292"` trong
  `scripts/verify-vong41-a3.ts` và `verify-vong40-n2.ts` = 0 kết quả) nên
  sửa chữ không cần cập nhật script. Nội dung (1 điều kiện, đối xứng nhánh
  chưa cầm) vẫn đúng — chỉ sai số dòng trích dẫn, không ảnh hưởng code.

### 5.3 Mức ghi chú

**TQ-12-G-1 — Comment `ExperimentWorkflows.ts:575` "(V40)" KHÔNG phải sót
của V41 — ghi để phiên sau khỏi gắn cờ lại.**

- Vị trí: `src/experiments/ExperimentWorkflows.ts:575`: "// không khẳng
  định U/I số; U/I để bước 2 (V40)."
- Hành vi hiện tại: comment vẫn ghi "(V40)".
- Hành vi đúng: giữ nguyên tới V42. Bằng chứng: doc V40 `:207–210` (sau sửa
  V41) ghi "sửa comment "(V40)" → "(V42)" ở `ExperimentWorkflows.ts:575`
  **trong cùng vòng**" — tức vòng V42, không phải V41; Phiên 11 §2 #1 đưa
  việc này vào phạm vi V42. Script V41 `:167` chỉ kiểm doc V40 có ghi câu
  đó (`v40doc.includes('"(V40)" → "(V42)"')`), không kiểm code — nhất quán
  với cách hiểu này. Người rà ban đầu (tôi) đã suýt gắn cờ nhầm điểm này;
  ghi rõ lý do để phiên sau không lặp lại.

**TQ-12-G-2 — Ranh giới "ảnh chụp giữ nguyên" vs "tham chiếu hướng tới
tương lai sửa" chưa áp dụng đều.**

- Vị trí: `INTL_VONG37_DOC.md:76` và `:180`; `INTL_VONG40_N2.md:81`/`:83`.
- Hành vi hiện tại: doc V37 `:180` ("Backlog tiếp theo (Phiên 07 §2):
  V38 WF-15 → V39 N-2 → V40 WF-05 bước 2 → V41 A3 → V42 PHM") còn số cũ
  nhưng chưa được sửa, trong khi doc V38 `:84` (cùng loại câu — backlog
  Phiên 08) đã được V41 sửa. Doc V37 `:76` (ghi lại việc cập nhật GOAL.md
  lúc V37) và doc V40 `:81`/`:83` (ghi lại việc sửa của V40) là tường thuật
  về việc đã làm — giữ nguyên là đúng.
- Đề xuất: vòng doc sau chốt quy tắc bằng 1 câu ghi chú (ảnh chụp quyết
  định phiên cũ giữ số cũ + dẫn bảng đối chiếu doc V41 §7; chỉ sửa câu còn
  mang tính hướng dẫn hiện tại), không sửa số trong ảnh chụp. Không gắn
  `:180` thành drift mới — nó là ảnh chụp của quyết định Phiên 07, và quyết
  định đó vốn đã bị thay thế 2 lần (Phiên 09 chèn solver, Phiên 11 đánh lại
  số) trước cả V41.

**TQ-12-G-3 — Doc V41 §8 viết gọn "(+3 dòng comment)" gây hiểu lầm về số
dòng chạm.**

- Vị trí: `INTL_VONG41_A3.md` §8: "V41 chỉ thêm 1 dòng code trong
  `decideRotateTarget` (+3 dòng comment)".
- Hành vi hiện tại: đếm thật là 1 dòng code (`:1520`) + 6 dòng comment
  (doc-block :1499 sửa + :1500–1502 thêm = 4; thân hàm :1518–1519 = 2) =
  7 dòng chạm, khớp bảng đếm §5.
- Đề xuất: sửa chữ §8 khi chạm doc V41. Không ảnh hưởng tổng 490 (parent
  đã cộng lại đúng; `wc -l`: doc V41 179 dòng, script V41 244 dòng).

**TQ-12-G-4 — KT-11-S-2 và KT-11-S-3 vẫn mở, đúng hàng đợi.**

- `App.tsx:6751` vẫn `recordCameraConsent(window.sessionStorage,
  { parentConfirmed: true })` (đọc thật) — KT-11-S-2 (truyền
  `parentConfirmed` thật qua `onConsent`) vẫn chờ vòng chạm dây nối đồng ý.
  Cổng G6 nhạy wall-clock (KT-11-S-3) vẫn chờ vòng chạm registry/script
  equipment. Cả 2 đều không phải phạm vi V41 và không chặn V42/V43.
  KT-11-S-1 (check V40 §6 giòn) đã đóng trong V41.

**TQ-12-G-5 — Solver (V43) sẵn sàng về mặt đặc tả — đã đối chiếu lại vị trí.**

- `src/scientific-solvers/ChemicalSolutionSolver.ts` (đọc thật): union
  `sampleKind` ở `:37` (không có `'vinegar'` — đúng như Phiên 11 ghi; thêm
  `'vinegar'` là việc của V43); khối phân loại là if/else, khai báo
  `let phClassificationVi` ở `:217`, chuỗi bắt đầu `:220` (`if
  (calculatedPH < 3.5)`); nhánh override `phSetting` ở `:175–176` — khớp
  các đính chính Phiên 11 §1.3.1/§1.3.2. Đặc tả V43 viết lại vẫn nên grep
  lại toàn bộ range trước khi chốt (bài học TQ-12-S-4).

**TQ-12-G-6 — Ma trận :24 hàm ý thứ tự phụ thuộc solver → WF-05 b2.**

- `MA_TRAN_WF_TAY.md:24`: "Bước 2 (V42) còn viết lại theo solver" — nhất
  quán với doc V35 `:162` ("cần mở rộng solver ... rồi mới viết lại guard").
  Không phải lỗi; ghi để Điều hành nhớ: solver mở rộng trước (V43) thì V42
  sau đó viết guard trên nền đã mở rộng, tránh viết lại 2 lần. Đây là một
  lý do nữa để solver lên trước (xem §7).

---

## 6. Điều kiện dừng (§3 điều lệ) — CHƯA đạt "HOÀN THIỆN (local)"

- **2 nghiêm trọng kế thừa vẫn MỞ, đều chờ người — không đóng được ở local:**
  - **S-17** (ràng buộc bắt buộc cho vòng rubric C-20): tài liệu giáo viên
    §2.3 vẫn "chờ xác nhận (xem S-17)"; GOAL.md vẫn "S-17 MỞ". Cần user xác
    nhận phương án (a)+(c) với chia lại trọng số 100/2 (đã đưa vào báo cáo
    sáng 28/11) trước vòng C-20. Hội đồng không quyết rubric.
  - **UD-N-1** (chưa lên web): GOAL.md "Vòng 6–41 + GĐ1–GĐ5 CHƯA đẩy lên
    GitHub (local only; web vẫn Batch 1 + Vòng 1–5)". Cần user quyết
    merge/deploy (đã đưa vào báo cáo sáng 28/11).
- **Nên sửa còn lại, đều làm được ở local nhưng cần vòng sau:**
  TQ-12-S-1..S-4 (mới, gom vào vòng doc sau); KT-11-S-2/S-3 (hàng đợi gộp
  vào vòng chạm dây nối); CM-11-G-9 (2/3 hàng catalog map chưa đối chiếu
  guard hiện tại — vòng doc); UD-11-S-4 phần hướng dẫn từng trình duyệt
  (vòng doc); CM-09-S-3 (WF-15 `:1641` "~ 11" → "~ 11,5" — vòng chạm WF-15
  hoặc vòng doc).
- **Chờ người khác:** N-2-approval (nhà trường duyệt văn bản + mẫu đơn phụ
  huynh); INT-11 (giáo viên duyệt mapping chương trình).
- **Chưa đo:** 45/45 mục vẫn "Chưa đo" (0 đã đo); đợt đầu sau merge = nhóm
  mắt-browser + D-33 (D-32 đã rời đợt đầu).
- **Checkpoint chuẩn:** tsc 0, build 0, toàn bộ script xanh, chunk chính
  1.002.126 B < 1.048.576 B (95,6% trần; dư 46.450 B tới trần, 27.874 B tới
  ngưỡng báo động 1.030.000 B) — theo parent kiểm chứng 02:33–02:46, chưa
  chạy lại trong phiên này.
- **Kết luận:** chưa đủ điều kiện tuyên bố "HOÀN THIỆN (local)"; tiếp tục
  vòng lặp.

---

## 7. Đề xuất vòng tiếp theo (góc nhìn Tổng quan — Điều hành quyết cuối)

**Đề xuất: V43 solver lên trước; V42 WF-05 bước 2 lùi 1 vòng, giữ nguyên
điều kiện tiên quyết "có thiết kế".**

Lý do (theo thứ tự mạnh dần):

1. **V42 chưa đủ điều kiện — đây là lý do quyết định.** Không có file thiết
   kế WF-05 bước 2 (tìm `*STEP2*` / `*V42*` / `*BACKBONE*` = 0 kết quả).
   Điều kiện tiên quyết đã chốt 2 phiên; giao khi chưa có thiết kế là phá
   điều kiện do chính hội đồng đặt ra. Fallback Phiên 11 §7.4 (parent đã xác
   nhận) đã dự liệu đúng trường hợp này.
2. **Solver làm được ngay, không cần dữ liệu ngoài.** Đặc tả đã vá (Phiên 10
   §1.3.4 + §7.6) kèm 2 đính chính vị trí đã đối chiếu lại trong phiên này
   (`ChemicalSolutionSolver.ts`: union `sampleKind` :37, override :173–176,
   khai báo :217, if/else :220–235); 7 test theo đặc tả; không đổi cách tính
   pH, không đổi guard WF-15; chỉ cần ghi nhãn "giả định — cần xác nhận" cho
   4 preset pH cố định.
3. **Thứ tự phụ thuộc đúng.** Ma trận :24 + doc V35 :162 đều nói bước 2 viết
   lại guard "theo solver" / "cần mở rộng solver rồi mới viết lại guard" —
   solver mở rộng trước thì V42 viết guard trên nền đã mở rộng, tránh viết
   lại 2 lần (xem TQ-12-G-6).
4. **Rủi ro thấp, giá trị rõ.** Solver là vòng code độc lập (1 file solver +
   script verify mới + bảng giả định lab riêng); V41 vừa chứng minh vòng
   1-mục kiểm định đầy đủ chạy tốt ở local.

Lưu ý phạm vi kèm theo (để Điều hành ghi vào quyết định):

- V43 KHÔNG chạm: WF-05 b2 (kể cả comment `ExperimentWorkflows.ts:575` —
  để V42 sửa, xem TQ-12-G-1), guard WF-15, rubric, KT-04+KT-05, N-5b.
- Cụm số vòng cũ (TQ-12-S-1..S-3) KHÔNG mở vòng riêng: gộp vào vòng doc
  sau V43 (sửa đồng thời check §6 script V40 `:273`/`:280`).
- Nếu tới lượt V42 (sau V43) vẫn chưa có file thiết kế: giữ nguyên điều kiện
  tiên quyết, không giao khi chưa có thiết kế — xem xét PHM (V44) lên trước
  theo cùng logic fallback, thay vì nới điều kiện.
- Sau khi Phiên 12 ghi đủ 5 file, chạy lại script V40 để chốt tiêu chí
  "giữ xanh khi Phiên 12 thêm báo cáo" của V41 mục B.
