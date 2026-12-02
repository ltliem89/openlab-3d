# RUNBOOK — Đưa Vòng 6–45 từ local lên GitHub + Vercel

> **Repo:** `ltliem89/openlab-3d` · **Deploy:** Vercel tự động deploy từ GitHub khi push lên `main`
> (không cần liên kết Vercel qua Muse).
> **Bản sao làm việc duy nhất:** `~/workspace/openlab-3d-v250-run`
> **Ngày viết runbook:** 28/11/2026 · **Trạng thái kiểm chứng lúc viết:** xem §0.1
> **Phạm vi:** CHỈ CHUẨN BỊ — runbook này không tự thực hiện bất kỳ thao tác ghi nào lên
> GitHub. Mọi bước ghi (tạo nhánh, push, mở/merge/đóng PR) đều do Muse thực hiện theo
> từng bước dưới đây, với phê duyệt của user ở các điểm đã đánh dấu.

---

## 0. RÀNG BUỘC TUYỆT ĐỐI (đọc trước khi làm bất cứ bước nào)

| # | Ràng buộc | Hậu quả nếu vi phạm |
|---|-----------|---------------------|
| R1 | Chỉ làm việc trong bản sao `~/workspace/openlab-3d-v250-run`. | — |
| R2 | **TUYỆT ĐỐI KHÔNG** chạm `~/workspace/openlab-3d` (bản tải về gốc) — không mở, không sửa, không chạy lệnh trong đó. | Bản gốc bị bẩn, mất căn cứ đối chiếu. |
| R3 | **KHÔNG** chạy `git push`, `git merge`, tạo PR thật, hay sửa code / script kiểm định trong lúc chuẩn bị. Runbook này chỉ đọc và viết đúng file này. | — |
| R4 | **KHÔNG ĐẨY** 3 file/thư mục cấm (§0.4) lên GitHub dưới bất kỳ hình thức nào. | Rò rỉ file rác / model tay nặng lên repo. |
| R5 | Mỗi bước ghi lên GitHub đều cần user phê duyệt trên thẻ xin phép (§5). Không tự ý "lách" bằng cách khác. | — |
| R6 | Không merge đợt sau khi đợt trước chưa xanh (§6). | Lỗi chồng lỗi, không biết đợt nào gây ra. |

---

## 0.1. Ảnh chụp trạng thái đã kiểm chứng (28/11/2026 ~07:43, bằng GitHub CLI chế độ đọc)

> ⚠️ **ĐIỂM KHÁC BIỆT QUAN TRỌNG SO VỚI GIẢ ĐỊNH BAN ĐẦU:** Khi viết runbook này,
> kiểm tra thực tế cho thấy **PR #6 đã ĐÓNG (không merge) và PR #7 đã MERGE thay thế
> nó**. Nghĩa là công việc "rebase PR #6" ở §1 **về thực chất đã xong từ 27/11/2026**.
> §1 dưới đây vẫn giữ đầy đủ quy trình rebase — để dùng làm **phương án dự phòng**
> nếu lúc thực hiện, kiểm tra lại cho thấy tình hình đã đổi khác — nhưng **mốc kiểm
> tra đầu tiên (§0.2) sẽ xác nhận có cần làm §1 hay bỏ qua thẳng sang §2**.

| Hạng mục | Trạng thái kiểm chứng lúc viết runbook |
|---|---|
| PR #6 — "Vòng 5: mạng chỉ dẫn WF-08 + trọng lực nguồn duy nhất + model tay về local" | `state: closed`, `merged: false`, `mergeable_state: unknown`. Head: nhánh `feature/vong5-guide-gravity-hand-local`, SHA `2c7b28573eb4f6721742bd0254bc707abe42354f`. Base: `main` SHA `be281f166ed245908d1d4db59913da0dad28f824`. **48 file đổi, +6.783 / −286, 4 commit.** Đóng lúc `2026-11-27T02:11:27Z`. |
| PR #7 — "Vòng 2–5 (rebase): … (thay PR #6)" | `state: closed`, **`merged: true`**, merged bởi `ltliem89`. Head: nhánh `feature/vong5-rebased-on-main`, SHA `47d487e9dfe39c117fb8819e986665297c71cd7e`. Đây chính là bản rebase thay thế PR #6. |
| PR #3 — Vòng 2 (HAND-01) | `state: open`. Head `feature/hand-tracking-hand-01` SHA `4f7728818b66668c7dcc60801bd68b96433129d5`. |
| PR #4 — Vòng 3 (guards WF-09–WF-15) | `state: open`. Head `feature/vong3-guards-wf09-wf15` SHA `939611e1101abcf7875b952623abc78000b7ee7f`. |
| PR #5 — Vòng 4 (C-18/C-19) | `state: open`. Head `feature/vong4-assets-c18-c19` SHA `fd46721ef1486679244ef08a77edf1a023d1e7cf`. |
| PR đang mở (tổng) | **Chỉ còn #3, #4, #5.** Không còn PR mở nào khác. |
| `main` trên GitHub | Có đủ **Batch 1 + Vòng 1–5** (nhờ PR #7 đã merge). |
| Local `~/workspace/openlab-3d-v250-run/docs/implementation/INTL_VONG*.md` | **40 file**, phủ Vòng 6–45 (xem §0.3). Vòng 6–44 đã kiểm chứng xong ở local; **Vòng 45 đang triển khai** (chưa chốt kiểm chứng). |
| File cấm (§0.4) | Cả 3 đều **đang có mặt** trong bản sao local — phải chặn trước mọi lệnh push. |

---

## 0.2. BƯỚC 0 — Kiểm tra lại ngay trước khi làm (GATE 0, bắt buộc)

Làm lại toàn bộ các lệnh đọc dưới đây **ngay trước khi bắt đầu §1/§2**, vì trạng thái
GitHub có thể đã đổi kể từ lúc viết runbook (ví dụ: user tự merge/đóng PR trên web).

```bash
# 1. Trạng thái PR #6 và PR #7 (chế độ đọc)
/opt/hatch/bin/github call-read-tool --name pull_request_read \
  --arguments-json '{"method":"get","owner":"ltliem89","repo":"openlab-3d","pullNumber":6}'
/opt/hatch/bin/github call-read-tool --name pull_request_read \
  --arguments-json '{"method":"get","owner":"ltliem89","repo":"openlab-3d","pullNumber":7}'

# 2. Danh sách PR đang mở
/opt/hatch/bin/github call-read-tool --name list_pull_requests \
  --arguments-json '{"owner":"ltliem89","repo":"openlab-3d","state":"open"}'

# 3. Danh sách vòng đã xong ở local
ls -1 ~/workspace/openlab-3d-v250-run/docs/implementation/INTL_VONG*.md
```

**Mốc kiểm tra GATE 0 — quyết định rẽ nhánh:**

| Kết quả kiểm tra | Hành động |
|---|---|
| PR #7 vẫn `merged: true` và PR #6 vẫn `closed`, `merged: false` (giống §0.1) | ✅ **Bỏ qua §1, đi thẳng §2.** Công việc rebase đã xong từ 27/11, không làm lại. |
| PR #7 chưa merge (hoặc bị revert) nhưng PR #6 còn mở/dirty | ➡️ Làm **§1 đầy đủ** (rebase PR #6 → PR mới → merge → đóng #6). |
| User đã commit sửa xung đột **trực tiếp trên web** vào PR #6 và PR #6 giờ merge được (mergeable) | ➡️ **Merge trực tiếp PR #6**, không rebase nữa; sau đó bỏ qua §1, sang §2. Ghi rõ vào biên bản: "PR #6 merge trực tiếp ngày …, không qua PR mới". |
| `main` đã có hơn Vòng 1–5 (ai đó đã đẩy thêm) | ⏸️ **DỪNG.** Đối chiếu lại danh sách vòng ở §0.3 với `main` mới rồi mới chia lại đợt ở §2. Không đẩy chồng. |

---

## 0.3. Danh sách vòng ở local đối chiếu với GitHub

`main` trên GitHub hiện có: **Batch 1 + Vòng 1–5**.
Local có thêm các vòng sau (căn cứ 40 file `INTL_VONG*.md` trong bản sao):

| Đợt đẩy (§2) | Vòng | File thiết kế / biên bản ở local | Ghi chú |
|---|---|---|---|
| **Đợt A** | Vòng 6 | `INTL_VONG6_WCAG_XAPI_GUM_PERF.md` | Đã kiểm chứng xong |
| | Vòng 7 | `INTL_VONG7_CHUNK_SCENE_I18N_LTI_GUM.md` | Đã kiểm chứng xong |
| | Vòng 8 | `INTL_VONG8_CATALOG_I18N.md` | Đã kiểm chứng xong |
| | Vòng 9 | `INTL_VONG9_CLAMP_SPINNER_GUM_LTI.md` | Đã kiểm chứng xong |
| | Vòng 10 | `INTL_VONG10_TARE_GUIDE_LTI.md` | Đã kiểm chứng xong |
| | Vòng 11 | `INTL_VONG11_MENISCUS_DETECT_SOCRATES.md` | Đã kiểm chứng xong |
| | Vòng 12 | `INTL_VONG12_CHUNK_SPLIT.md` | Đã kiểm chứng xong |
| | Vòng 13 | `INTL_VONG13_WIRING_GRD.md` | Đã kiểm chứng xong |
| | Vòng 14 | `INTL_VONG14_WF13_GAUZE_POLISH.md` | Đã kiểm chứng xong |
| | Vòng 15 | `INTL_VONG15_GUM_GUIDE_PRIVACY.md` | Đã kiểm chứng xong |
| | Vòng 16 | `INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md` | Đã kiểm chứng xong |
| **Đợt B** | Vòng 17 | `INTL_VONG17_LEGACY_SCRIPTS_FOLLOW.md` | Đã kiểm chứng xong |
| | Vòng 18 | `INTL_VONG18_VISUAL_FIXES.md` | Đã kiểm chứng xong |
| | Vòng 19 | `INTL_VONG19_LAYOUT_DESIGN.md` + `INTL_VONG19_LAYOUT_IMPL.md` | Thiết kế + triển khai, 2 file |
| | Vòng 20 | `INTL_VONG20_MESH_WARNINGS.md` | Đã kiểm chứng xong |
| | Vòng 21 | `INTL_VONG21_ANNOTATION_PREFS.md` | Đã kiểm chứng xong |
| | Vòng 22 | `INTL_VONG22_CROSS_TAB_SYNC.md` | Đã kiểm chứng xong |
| | Vòng 23 | `INTL_VONG23_FOLLOW_MECHANISM.md` | Đã kiểm chứng xong |
| | Vòng 24 | `INTL_VONG24_RUBRIC_APPROVED.md` | Rubric C-20 đã duyệt |
| | Vòng 25 | `INTL_VONG25_LAMP_DROP.md` | Đã kiểm chứng xong |
| | Vòng 26 | `INTL_VONG26_HAND_DEPTH_DESIGN.md` | Đã kiểm chứng xong |
| | Vòng 29 | `INTL_VONG29_HAND_DROP_LANDING.md` | Đã kiểm chứng xong |
| | Vòng 30 | *(không có file INTL_VONG30\*.md riêng)* | ⚠️ Xem lưu ý L1 bên dưới |
| **Đợt C** | Vòng 31 | `INTL_VONG31_AUDIT_DESIGN.md` + `INTL_VONG31_HAND_GAUZE_DROP.md` | 2 file |
| | Vòng 32 | `INTL_VONG32_KT01_ROTATE_YAW.md` + `INTL_VONG32_ROTATE_RACE_DESIGN.md` | 2 file |
| | Vòng 33 | `INTL_VONG33_A2_SHELF.md` | Đã kiểm chứng xong |
| | Vòng 34 | `INTL_VONG34_WF04_HONEST.md` | Đã kiểm chứng xong |
| | Vòng 35 | `INTL_VONG35_WF05_STEP1.md` | Đã kiểm chứng xong |
| | Vòng 36 | `INTL_VONG36_KT02_S4.md` | Đã kiểm chứng xong |
| | Vòng 37 | `INTL_VONG37_DOC.md` | Đã kiểm chứng xong |
| | Vòng 38 | `INTL_VONG38_WF15.md` | Đã kiểm chứng xong |
| | Vòng 39 | `INTL_VONG39_WF04_CHU.md` | Đã kiểm chứng xong |
| | Vòng 40 | `INTL_VONG40_N2.md` | Đã kiểm chứng xong (78/0) |
| | Vòng 41 | `INTL_VONG41_A3.md` | Đã kiểm chứng xong |
| | Vòng 42 | `INTL_VONG42_WF05_STEP2_DESIGN.md` | ⚠️ **CHỈ CÓ FILE THIẾT KẾ** — xem lưu ý L2 |
| | Vòng 43 | `INTL_VONG43_SOLVER.md` | Đã kiểm chứng xong (85/0) |
| | Vòng 44 | `INTL_VONG44_PHM.md` | Đã kiểm chứng xong (66/0) |
| **Đợt D** | Vòng 45 | `INTL_VONG45_ROTATE_TOAST.md` | ⚠️ **ĐANG TRIỂN KHAI, chưa chốt kiểm chứng** — xem lưu ý L3 |

**Lưu ý bắt buộc trước khi chia đợt:**

- **L1 — Vòng 27, 28, 30 không có file `INTL_VONG*.md` riêng.** Trước khi đẩy Đợt B,
  kiểm tra trong local xem 3 vòng này là (a) vòng con đã gộp trong doc vòng khác,
  (b) vòng chỉ có code không có doc riêng, hay (c) vòng chưa làm. Chỉ đẩy những gì
  có code + kiểm chứng tương ứng; **không bịa doc** cho vòng không có hồ sơ.
- **L2 — Vòng 42 chỉ có thiết kế, chưa có code triển khai** (theo quyết định Phiên 13/14:
  V42 chờ thiết kế — thiết kế đã xong 28/11, triển khai xếp sau V46). Đợt C **chỉ đẩy
  file thiết kế** `INTL_VONG42_WF05_STEP2_DESIGN.md` lên GitHub, và ghi rõ trong mô tả
  PR: "V42: chỉ thiết kế, chưa có code — code triển khai đi riêng một PR sau (sau V46)".
  Không được ghi trong PR rằng V42 "đã xong".
- **L3 — Vòng 45 đang triển khai.** Đợt D **chỉ mở khi Vòng 45 đã chốt kiểm chứng**
  (script `verify-vong45-*.ts` xanh, tsc 0, build 0, hội đồng Phiên 15 quyết xong nếu có).
  Nếu V45 chưa xong lúc Đợt C merge xong thì **dừng lại, chờ V45**, không đẩy "bản dở".

---

## 0.4. Danh sách CẤM ĐẨY (kiểm tra trước MỌI lệnh push)

| File / thư mục trong bản sao local | Vì sao cấm |
|---|---|
| `openlab3d-scorm-2.5.0.zip` (~2,9 MB, ở gốc bản sao) | Gói zip xuất SCORM, không phải mã nguồn |
| `WF0708_NEW_BLOCK.ts.txt` (~14,8 KB, ở gốc bản sao) | File nháp `.txt`, không phải code |
| `public/hand-tracking/` (thư mục) | Model + WASM tay được tải lại lúc build bằng script `scripts/download-hand-tracking-assets.mjs` (prebuild/postinstall); Vercel tự tạo lại lúc build, CDN làm dự phòng — **không commit model vào repo** |

**Cách chặn (làm trước mỗi đợt đẩy, §2):**

1. Kiểm tra `.gitignore` của repo đã có 3 dòng này chưa (đọc file, nếu thiếu thì thêm
   — đây là sửa file cấu hình repo, được phép trong đợt đẩy, không phải sửa code):
   ```gitignore
   openlab3d-scorm-2.5.0.zip
   WF0708_NEW_BLOCK.ts.txt
   public/hand-tracking/
   ```
2. Trước mỗi `git push`, chạy `git status --porcelain` và đối chiếu: nếu thấy 1 trong
   3 cái trên trong danh sách file sẽ commit → **DỪNG, gỡ khỏi staging ngay**
   (`git restore --staged <đường-dẫn>`), không push.
3. Sau mỗi PR merge, mở tab **Files changed** của PR trên web và tìm 3 chuỗi trên —
   phải bằng 0 kết quả.

---

## 0.5. Cách đưa code từ bản sao local lên GitHub (quan trọng)

Bản sao `~/workspace/openlab-3d-v250-run` **không phải là git repo làm việc để push**
(đây là bản sao chạy kiểm chứng, đã tách `.git`). Vì vậy **không push trực tiếp từ
bản sao này**. Quy trình chuẩn cho mỗi đợt (§2):

1. Clone mới `ltliem89/openlab-3d` từ GitHub vào một thư mục tạm **ngoài**
   `~/workspace/openlab-3d` (ví dụ `~/workspace/openlab-3d-push-tmp`), checkout `main` mới nhất.
2. Tạo nhánh đợt (ví dụ `release/vong6-16`) từ `main` mới nhất.
3. **Chép có chọn lọc** chỉ các file thay đổi của đợt đó từ bản sao
   `~/workspace/openlab-3d-v250-run` sang thư mục tạm — theo đúng danh sách file của
   từng vòng trong doc `INTL_VONG*.md` (§7.1 trong mỗi doc). Không chép bừa cả thư mục.
4. Chạy kiểm tra ở thư mục tạm (§2.3) rồi mới commit → push nhánh → mở PR.
5. Sau khi PR merge, **xóa thư mục tạm** để không để lại 2 bản code lệch nhau.

---

## 1. REBASE PR #6 (CHỈ LÀM NẾU GATE 0 RẼ VÀO NHÁNH NÀY)

> **Trạng thái lúc viết runbook: BƯỚC NÀY ĐÃ XONG** (PR #7 đã merge thay PR #6 ngày
> 27/11/2026). Chỉ thực hiện lại §1 nếu GATE 0 (§0.2) cho kết quả khác — ví dụ PR #7
> bị revert, hoặc PR #6 được mở lại. Nếu GATE 0 cho đi thẳng §2 thì **bỏ qua toàn bộ §1**.

### 1.1. Bối cảnh xung đột (đã biết, ghi lại để khỏi làm lại sai)

- PR #6 (nhánh `feature/vong5-guide-gravity-hand-local`, 48 file, +6.783/−286) bị **dirty**
  vì `main` đã merge Vòng 1 từ PR #2 sau khi nhánh Vòng 5 được tạo.
- **Đúng 1 xung đột duy nhất**, ở guard WF-08 trong file:
  `src/experiments/ExperimentWorkflows.ts` — đoạn tính **F1/F2** (lực đòn bẩy).
- Hai phía xung đột:
  - **Phía nhánh Vòng 5 (ĐÚNG — lấy phía này):** dùng `getGravityMps2()` — trọng lực
    live từ `environmentStore`, nguồn duy nhất (`STANDARD_GRAVITY_MPS2 = 9.80665`,
    preset Trái Đất / Mặt Trăng 1,62 / Sao Hỏa 3,71).
  - **Phía main (SAI — bỏ phía này):** dùng `9.8` cứng.
- **Cách sửa:** giữ nguyên phía nhánh (dòng `getGravityMps2()`), bỏ dòng `9.8` cứng của
  main. Lấy phía nhánh thì file gộp **giống hệt bản trên nhánh Vòng 5** — không cần sửa
  thêm gì khác trong file này.
- ⚠️ **User KHÔNG cần làm lại 3 bước sửa xung đột trên web.** Việc sửa xung đột đã
  xong trong PR #7 (merge commit trên `main`). 3 bước web đó là chuyện của quá khứ;
  nếu ai đó yêu cầu làm lại thì đó là làm trùng — từ chối và trỏ về PR #7 đã merge.

### 1.2. Các bước (chỉ khi GATE 0 yêu cầu)

| Bước | Làm gì | Mốc kiểm tra sau bước |
|---|---|---|
| 1.1 | Clone mới repo (theo §0.5), checkout `main` mới nhất, tạo nhánh mới `feature/vong5-rebased-on-main-2` (thêm `-2` để không trùng nhánh PR #7 cũ). | `git log --oneline -1` đúng commit mới nhất của `main`. |
| 1.2 | Đưa toàn bộ 48 file của PR #6 sang nhánh mới (cherry-pick 4 commit của PR #6, hoặc chép file theo danh sách `Files changed` của PR #6). | `git status` liệt kê đúng 48 file; không có file cấm (§0.4). |
| 1.3 | Giải quyết đúng 1 xung đột ở `src/experiments/ExperimentWorkflows.ts` (đoạn F1/F2) theo §1.1 — lấy phía nhánh `getGravityMps2()`. | Mở file, tìm `9.8` cứng trong đoạn F1/F2: phải bằng 0; tìm `getGravityMps2()`: phải có mặt. |
| 1.4 | Chạy kiểm tra ở thư mục tạm: `tsc` (phải exit 0), `build` (exit 0), script verify Vòng 5 (62 PASSED), `verify-all-15` (77 PASSED) — theo đúng con số trong mô tả PR #6. | Cả 4 đều xanh mới được đi tiếp. Đỏ → quay lại 1.2/1.3, không mở PR. |
| 1.5 | Push nhánh mới, mở **PR mới** với tiêu đề `Vòng 2–5 (rebase lần 2): mạng chỉ dẫn WF-08 + trọng lực nguồn duy nhất + tay local (thay PR #6)`, mô tả ghi rõ: thay PR #6, chỉ sửa 1 xung đột §1.1, kiểm định §1.4. | PR mới hiện trên GitHub, tab Checks chạy; Vercel Preview deploy xong. |
| 1.6 | Merge PR mới (merge commit, giữ lịch sử 4 commit của Vòng 2–5). | `main` có đủ Batch 1 + Vòng 1–5; kiểm tra nhanh trên Vercel (§4 rút gọn). |
| 1.7 | **Đóng PR #6 cũ** (nếu nó còn mở) với comment: "Đã thay bằng PR #<số-mới> (rebase, đã merge). Đóng PR này." | PR #6 `state: closed`. |
| 1.8 | **Đóng PR #3, #4, #5** — xem §3 (chỉ đóng sau khi PR mới đã merge). | Chỉ còn 0 PR mở thừa. |

---

## 2. ĐẨY VÒNG 6–45 THEO ĐỢT

### 2.1. Cách chia đợt (đề xuất)

| Đợt | Vòng | Nhánh đề xuất | PR đề xuất | Vì sao chia vậy |
|---|---|---|---|---|
| **A** | Vòng 6–16 (11 vòng) | `release/vong6-16` | "Vòng 6–16: WCAG/xAPI/GUM/perf + chunk + catalog + tay rơi/Snell + chấm điểm" | Nhóm nền tảng chuẩn quốc tế + tay GĐ1–GĐ2; các vòng liền mạch, ít phụ thuộc chéo ra ngoài nhóm |
| **B** | Vòng 17–30 (14 vòng, trừ V27/28/30 xem L1) | `release/vong17-30` | "Vòng 17–30: layout/mesh/rubric + tay GĐ2–GĐ3" | Nhóm hoàn thiện giao diện + rubric C-20 + tay chiều sâu |
| **C** | Vòng 31–44 (14 vòng, V42 chỉ thiết kế — xem L2) | `release/vong31-44` | "Vòng 31–44: audit tay + WF-04/WF-05/WF-15 + solver + PHM" | Nhóm audit + guard workflow + solver + cảnh báo tải thư viện |
| **D** | Vòng 45 (1 vòng) | `release/vong45` | "Vòng 45: toast xoay A3 + KT-12-S-1" | Vòng nhỏ, đi riêng để không kẹt Đợt C; **chỉ mở khi V45 chốt kiểm chứng (L3)** |

> Nếu một đợt quá lớn gây khó review (GitHub báo hàng trăm file), được phép tách nhỏ
> hơn nữa **trong nội bộ đợt** (ví dụ Đợt B tách thành B1: V17–23, B2: V24–30) —
> nhưng **không được gộp 2 đợt thành 1**, và **không được đẩy đợt sau khi đợt trước
> chưa merge xanh** (§6).

### 2.2. Quy trình chung cho MỖI đợt (lặp lại cho A → B → C → D)

| Bước | Làm gì | Mốc kiểm tra sau bước |
|---|---|---|
| 2.1 | Chuẩn bị thư mục tạm theo §0.5: clone mới, checkout `main` mới nhất (đã gồm các đợt trước đã merge). | `git log` thấy commit merge của đợt trước (với đợt B/C/D). |
| 2.2 | Tạo nhánh đợt (tên ở §2.1) từ `main` mới nhất. | `git branch --show-current` đúng tên nhánh. |
| 2.3 | Chép có chọn lọc file của đợt từ bản sao local sang thư mục tạm, theo danh sách file trong từng doc `INTL_VONG*.md` (§7.1 mỗi doc) + `GOAL.md` + ma trận (nếu vòng đó có cập nhật). Áp dụng chặn file cấm §0.4. | `git status --porcelain` — đếm file đổi, đối chiếu với tổng số file các doc vòng đó liệt kê; **không có** 3 file cấm. |
| 2.4 | Chạy kiểm tra ở thư mục tạm (xem §2.3): `tsc`, `build`, script verify của từng vòng trong đợt, battery tổng. | Tất cả xanh mới được commit. Đỏ → sửa ở **bản sao local trước**, chép lại, chạy lại — không sửa vặt trong thư mục tạm rồi quên đồng bộ ngược. |
| 2.5 | Commit (1 commit cho cả đợt, message `Vòng X–Y: <tóm tắt 1 dòng>` + liệt kê số vòng), push nhánh lên GitHub. | Push thành công; nhánh hiện trên GitHub. |
| 2.6 | Mở PR đợt: base `main`, head nhánh đợt. Mô tả PR liệt kê từng vòng + link doc `INTL_VONG*.md` + kết quả kiểm định (§2.3). Ghi rõ các lưu ý L1/L2/L3 nếu áp dụng. | PR hiện, tab Checks bắt đầu chạy. |
| 2.7 | Chờ CI + **Vercel Preview** của PR deploy xong; mở link Preview, kiểm tra nhanh tính năng của đợt (xem checklist §2.4). | Preview mở được, tính năng đợt chạy đúng, không lỗi console nghiêm trọng. |
| 2.8 | Merge PR đợt (merge commit — giữ 1 commit/đợt cho lịch sử gọn, dễ revert theo đợt). | `main` cập nhật; Vercel production bắt đầu deploy (§4). |
| 2.9 | Xóa nhánh đợt trên GitHub + xóa thư mục tạm. Ghi biên bản: ngày merge, SHA merge commit, số file. | Nhánh đợt không còn; sang đợt sau. |

### 2.3. Kiểm tra sau mỗi đợt (bắt buộc, không bỏ qua)

Chạy ở thư mục tạm, **trước khi commit** (bước 2.4) và **chạy lại sau khi merge**
để xác nhận `main` vẫn xanh:

| Kiểm tra | Tiêu chí đạt |
|---|---|
| `tsc` (TypeScript) | exit 0 |
| `build` (production build) | exit 0 |
| Script verify của **từng vòng** trong đợt (`scripts/verify-vong*.ts`) | Số PASSED đúng như doc vòng đó ghi (ví dụ V40: 78/0, V43: 85/0, V44: 66/0); 0 FAILED |
| Battery tổng (chạy toàn bộ script verify) | Toàn bộ xanh; con số tham chiếu lúc viết runbook: **79/79** (sau V44). Sau mỗi đợt, con số này tăng theo số script mới của đợt — ghi con số mới vào biên bản, không cứng nhắc giữ 79/79 |
| `i18n` check | 260/0/1 (tham chiếu sau V44) — không tăng lỗi |
| Kích thước chunk chính | Dưới ngưỡng báo động **1.030.000 B**; tham chiếu sau V44: **1.003.475 B** (~97,4% trần). Nếu vượt ngưỡng → DỪNG, báo user trước khi merge |
| Vercel Preview của PR | Deploy xong, mở được, không lỗi trắng trang |

### 2.4. Checklist kiểm tra nhanh trên Vercel Preview (mỗi đợt)

- [ ] Trang chính mở được, không trắng trang, không lỗi console đỏ nghiêm trọng.
- [ ] Đợt A: chuyển preset trọng lực (Trái Đất / Mặt Trăng / Sao Hỏa) đổi số đọc lực kế;
  menu/tab chuẩn WCAG điều hướng được bằng bàn phím.
- [ ] Đợt B: rubric C-20 hiển thị đúng thang điểm; layout mới không vỡ trên màn hình hẹp.
- [ ] Đợt C: solver phân loại axit/bazơ đúng (giấm → axit yếu); banner cảnh báo hiện khi
  thư viện tải lỗi (V44); WF-04/WF-05 chạy đúng guard mới.
- [ ] Đợt D: xoay vật A3 hiện toast đủ 3 phần (sự thật + vì sao + làm gì tiếp theo),
  ghi rõ "xoay VẬT"; toast không spam mỗi khung hình.

---

## 3. ĐÓNG CÁC PR THỪA #3, #4, #5

**Thời điểm:** chỉ đóng **sau khi** PR thay thế đã merge xong:

- Nếu GATE 0 rẽ vào §1: đóng sau khi PR mới ở §1.6 merge.
- Nếu GATE 0 đi thẳng §2 (trường hợp hiện tại — PR #7 đã merge): đóng sau khi
  **Đợt A merge** (vì Đợt A chứa Vòng 6+, mà Vòng 2–5 trong #3/#4/#5 đã có trong
  `main` từ PR #7; đóng ngay sau Đợt A để repo gọn, không chờ hết Đợt D).

**Cách đóng (mỗi PR #3, #4, #5):** để lại 1 comment rồi đóng, dùng đúng mẫu sau
(thay `<…>` bằng số thật):

> "Nội dung PR này đã có trong `main` (Vòng 2–5 qua PR #7 đã merge, cộng thêm các
> vòng tiếp theo qua PR #<số-PR-đợt-A>). Đóng PR này vì đã thừa, không phải vì nội
> dung bị loại bỏ."

**Mốc kiểm tra:** sau khi đóng cả 3, chạy lại lệnh liệt kê PR mở (§0.2 bước 2) —
kết quả phải là **danh sách rỗng** (trừ khi đang có PR đợt B/C/D đang mở để review,
thì chỉ còn đúng PR đợt đó).

**Không đóng:** PR #6 (đã đóng sẵn từ 27/11), PR #7 (đã merge — GitHub tự đóng).

---

## 4. KIỂM TRA VERCEL TỰ DEPLOY (sau Đợt D merge)

| Bước | Làm gì | Mốc kiểm tra |
|---|---|---|
| 4.1 | Xác nhận `main` trên GitHub có đủ **Batch 1 + Vòng 1–45**: kiểm tra commit mới nhất của `main` là merge commit của PR Đợt D; đối chiếu file `docs/implementation/INTL_VONG45_ROTATE_TOAST.md` đã có trên `main`. | File V45 có trên `main`. |
| 4.2 | Chờ Vercel tự deploy từ `main` (thường vài phút). Mở trang Deployments của project `openlab-3d` trên Vercel, xác nhận deployment mới nhất từ commit Đợt D ở trạng thái **Ready**. | Deployment **Ready**, không Failed. |
| 4.3 | Mở **https://openlab-3d.vercel.app/** (production). | Trang mở được, không trắng trang. |
| 4.4 | Kiểm tra tính năng tay trên production (nên thử bằng tay thật, camera laptop): | — |
| | (a) Bật camera (nút 📷 Tay): modal đồng ý theo phiên + checkbox xác nhận phụ huynh hiện ra — V40; tick checkbox mới bấm được "Tôi đồng ý". | Modal + checkbox hoạt động đúng. |
| | (b) Chụm ngón cái + trỏ: tay ảo **đổi màu CAM ngay khi chụm** (kể cả khi chưa cầm được vật) (V46 — nếu V46 đã triển khai xong thì kiểm tra; nếu chưa, ghi chú "chờ V46" chứ không tính là lỗi của đợt này). | Tay ảo cam khi chụm. |
| | (c) Chụm + cầm vật, di chuyển khắp bàn, buông: vật rơi nhẹ tại chỗ, không lơ lửng. | Cầm/di chuyển/buông mượt. |
| | (d) 2 tay mở rộng → phóng to khung nhìn; khép lại → thu nhỏ (phóng to khung nhìn, **không** scale vật). | Zoom 2 tay hoạt động. |
| | (e) Xoay vật 2 tay (twist): toast hiện đủ 3 phần, ghi rõ "xoay VẬT", không spam (V45). | Toast đúng mẫu, không spam. |
| | (f) Tắt camera: tay ảo biến mất, chuột/cảm ứng vẫn điều khiển được như thường. | Camera off = chuột/touch bình thường. |
| 4.5 | Kiểm tra nhanh 2 tính năng không phải tay: solver axit/bazơ (V43) và banner cảnh báo tải thư viện lỗi (V44). | Cả hai đúng như §2.4. |
| 4.6 | Ghi biên bản cuối: ngày deploy xong, SHA commit `main`, link Vercel production, kết quả 4.4(a)–(f). Cập nhật `GOAL.md` + roadmap: "Vòng 1–45 đã lên GitHub + Vercel". | Biên bản đủ 4 mục. |

**Nếu production lỗi (trắng trang / deployment Failed):** xem §6.2, không tự sửa
vội trên `main`.

---

## 5. BƯỚC NÀO CẦN USER BẤM "LUÔN CHO PHÉP" — VÀ VIỆC USER KHÔNG CẦN LÀM LẠI

### 5.1. Vì sao có bước này

Quyền ghi GitHub của Muse hiện ở chế độ **hỏi từng lần ("Ask")**. Mỗi lần Muse thực
hiện một thao tác ghi lên GitHub (push nhánh, mở PR, merge, đóng PR), một **thẻ xin
phép GitHub** hiện lên cho user. Lời "Luôn cho phép" nói trong chat **KHÔNG tự thành
quyền bền** — quyền bền chỉ có khi user bấm nút đó **trên chính cái thẻ** lúc nó hiện lên.

### 5.2. Khi nào thẻ hiện lên — và user làm gì (chỉ 1 lần duy nhất)

| Thời điểm | Thẻ nào hiện | User làm gì |
|---|---|---|
| **Lần đầu tiên** Muse bắt đầu thao tác ghi GitHub trong toàn bộ runbook này — tức là ở **bước push nhánh đầu tiên** (§1.5 nếu làm §1, nếu không thì §2.5 của **Đợt A**) | Thẻ xin phép GitHub (ghi `mcp.write` / ghi GitHub) | **Bấm "Luôn cho phép" / "Always allow" ngay trên thẻ đó — 1 lần duy nhất** — rồi nhắn cho Muse: **"xong"**. |
| Các lần ghi sau (push Đợt B/C/D, mở PR, merge, đóng #3/#4/#5) | Không hiện thẻ nữa (nếu bước trên đã bấm đúng) — Muse tự chạy tiếp | User không cần làm gì thêm. Nếu thẻ lại hiện (quyền chưa bền), bấm "Luôn cho phép" trên thẻ đó thêm 1 lần và nhắn "xong". |

**Lưu ý:**

- Chỉ bấm trên **thẻ xin phép GitHub** (thẻ ghi GitHub). Không bấm "luôn cho phép"
  trên thẻ của công cụ khác (đọc file, chạy lệnh local…) — các thẻ đó không liên quan.
- Nếu user chỉ bấm "Cho phép 1 lần" (Allow once) thay vì "Luôn cho phép", Muse sẽ
  lại hỏi ở mỗi lần ghi sau — công việc vẫn làm được, chỉ chậm hơn (mỗi đợt dừng
  chờ 1 lần bấm). Không phải lỗi, chỉ là chậm.
- **User KHÔNG cần làm lại 3 bước sửa xung đột trên web.** Ba bước đó (mở PR #6 trên
  web → sửa xung đột WF-08 → commit) đã được thay thế hoàn toàn bằng PR #7 đã merge
  ngày 27/11/2026 (§1.1). Làm lại sẽ tạo commit trùng, gây nhiễu lịch sử. Nếu màn
  hình GitHub còn gợi ý "Resolve conflicts" ở PR #6 thì bỏ qua — PR #6 đã đóng.

### 5.3. Tóm tắt cho user (copy-paste gửi user trước khi bắt đầu)

> Khi mình bắt đầu đẩy code, màn hình sẽ hiện 1 thẻ xin phép GitHub — bạn bấm
> **"Luôn cho phép"** trên chính thẻ đó 1 lần duy nhất rồi nhắn "xong" là mình chạy
> tiếp hết các đợt, không hỏi lại nữa. Bạn **không cần** sửa xung đột trên web nữa
> (phần đó xong rồi, PR #7 đã merge thay PR #6).

---

## 6. KẾ HOẠCH DỰ PHÒNG (ROLLBACK)

### 6.1. Nguyên tắc chung

1. **Không merge đợt sau khi đợt trước chưa xanh.** Đợt đỏ thì dừng toàn bộ dây chuyền,
   sửa cho xanh rồi mới đi tiếp.
2. **Không sửa trực tiếp trên `main`.** Mọi sửa chữa đều làm trên nhánh đợt (hoặc nhánh
   hotfix mới từ `main`), qua PR, có kiểm tra.
3. **Không force-push lên `main`.** Không rewrite lịch sử `main` dưới bất kỳ hình thức nào.
4. Mọi sự cố đều ghi biên bản: đợt nào, lỗi gì, log nào, đã làm gì, kết quả ra sao.

### 6.2. Bảng xử lý sự cố

| Sự cố | Làm gì (theo thứ tự) |
|---|---|
| **Đợt X fail kiểm tra ở bước 2.4** (tsc/build/verify đỏ) | 1. Dừng, không commit/push. 2. Đọc log, xác định vòng nào gây lỗi. 3. Sửa ở **bản sao local** (đúng vòng đó), chạy lại script verify của vòng đó ở local cho xanh. 4. Chép lại file sang thư mục tạm, chạy lại toàn bộ §2.3. 5. Chỉ push khi xanh hết. |
| **PR đợt X fail CI trên GitHub** (Checks đỏ) | 1. Không merge. 2. Đọc log CI: nếu lỗi do môi trường (Vercel/CI) thì chạy lại Checks 1 lần; nếu lỗi code thì sửa trên nhánh đợt, push thêm commit, chờ Checks xanh. 3. Vẫn đỏ sau 2 lần sửa → dừng đợt, báo user, không mở đợt sau. |
| **Vercel Preview lỗi / trắng trang** | 1. Không merge PR. 2. Mở console trình duyệt trên link Preview, ghi lại lỗi. 3. Nếu lỗi do file tĩnh/model tay thiếu → kiểm tra script `download-hand-tracking-assets.mjs` + `.gitignore` (§0.4). 4. Sửa trên nhánh đợt, push lại, chờ Preview mới. |
| **Đợt X đã merge nhưng production lỗi** (Vercel Failed / trắng trang / tính năng gãy) | 1. **Revert ngay bằng 1 PR revert** (GitHub: Revert của merge commit đợt X, hoặc `git revert -m 1 <merge-commit>` trên nhánh hotfix mới) — không sửa tay trên `main`. 2. Merge PR revert → `main` về trạng thái đợt trước, Vercel tự deploy lại bản lành. 3. Xác nhận production lành (§4.3). 4. Sau đó mới quay lại sửa đợt X trên nhánh riêng, kiểm tra lại từ §2.4, mở PR lại. |
| **Đẩy nhầm file cấm** (§0.4) lên GitHub | 1. Nếu PR chưa merge: gỡ file khỏi PR bằng commit mới xóa file + bổ sung `.gitignore` (§0.4), push lại. 2. Nếu đã merge: mở PR hotfix xóa file khỏi `main` ngay, merge gấp (không chờ đợt sau). 3. Ghi biên bản, kiểm tra lại `.gitignore`. |
| **Xung đột (conflict) khi tạo PR đợt** | 1. Không merge bằng nút "Resolve conflicts" trên web nếu xung đột nằm trong code tay/guard (dễ sửa sai). 2. Rebase nhánh đợt lên `main` mới nhất ở local (thư mục tạm), giải quyết từng xung đột theo đúng phía đúng của vòng đó (hỏi lại doc vòng nếu không chắc phía nào đúng), chạy lại §2.3, push lại. 3. Chỉ dùng nút web khi xung đột chỉ là doc/markdown. |
| **Chunk vượt ngưỡng 1.030.000 B sau 1 đợt** | 1. Dừng trước khi merge. 2. Báo user + hội đồng (Phiên tiếp theo) quyết: tách code-split thêm (như Vòng 12) hay hoãn 1 phần của đợt sang đợt sau. 3. Không merge "cố" khi chunk vượt ngưỡng. |
| **V45 chưa chốt kiểm chứng mà Đợt C đã xong** | Dừng ở Đợt C, **không mở Đợt D**. Chờ V45 chốt (L3), rồi mới làm Đợt D. Repo ở trạng thái `main` = Vòng 1–44 là trạng thái lành, chấp nhận được. |
| **User bấm nhầm / thẻ quyền chưa bền** | Làm lại §5.2 ở lần ghi tiếp theo. Công việc không mất — chỉ chậm lại. Không tự tìm cách vượt qua thẻ phê duyệt. |

### 6.3. Điểm dừng khẩn (STOP — báo user ngay, không tự quyết)

- `main` bị sửa trực tiếp (ai đó push thẳng, không qua PR).
- Phát hiện file cấm đã nằm trên `main` từ trước (không phải do đợt này đẩy).
- Vercel production sập sau merge mà revert cũng không lành.
- Số liệu kiểm định sau merge khác hẳn số liệu trước merge (nghi ngờ lẫn code lạ).

---

## 7. PHỤ LỤC

### 7.1. Link tham chiếu

- Repo: https://github.com/ltliem89/openlab-3d
- PR #3 (mở): https://github.com/ltliem89/openlab-3d/pull/3
- PR #4 (mở): https://github.com/ltliem89/openlab-3d/pull/4
- PR #5 (mở): https://github.com/ltliem89/openlab-3d/pull/5
- PR #6 (đã đóng, không merge): https://github.com/ltliem89/openlab-3d/pull/6
- PR #7 (đã merge, thay PR #6): https://github.com/ltliem89/openlab-3d/pull/7
- Production: https://openlab-3d.vercel.app/

### 7.2. Bảng tổng kết các mốc kiểm tra (checklist toàn runbook)

- [ ] GATE 0 (§0.2) đã chạy lại ngay trước khi làm — quyết định: bỏ qua §1 / làm §1 / merge trực tiếp #6.
- [ ] §0.4: `.gitignore` đã chặn 3 file cấm; `git status` mỗi đợt không có file cấm.
- [ ] §1 (nếu phải làm): xung đột WF-08 sửa theo phía nhánh; PR mới merge; PR #6 đóng.
- [ ] Đợt A (V6–16) merge — kiểm tra §2.3 xanh, Preview OK.
- [ ] Đợt B (V17–30) merge — L1 đã làm rõ V27/28/30.
- [ ] Đợt C (V31–44) merge — L2: V42 chỉ thiết kế, đã ghi rõ trong PR.
- [ ] Đợt D (V45) merge — L3: V45 đã chốt kiểm chứng trước khi mở đợt.
- [ ] §3: PR #3, #4, #5 đã đóng (sau Đợt A) — danh sách PR mở còn 0 (trừ PR đợt đang chạy).
- [ ] §4: Vercel production Ready; `main` đủ Batch 1 + Vòng 1–45; kiểm tra tay (a)–(f) xong.
- [ ] §5: user đã bấm "Luôn cho phép" 1 lần duy nhất ở lần ghi đầu tiên.
- [ ] Biên bản cuối (§4.6) đã ghi + cập nhật GOAL.md / roadmap.

### 7.3. Lịch sử runbook

| Ngày | Nội dung |
|---|---|
| 28/11/2026 | Tạo mới. Kiểm chứng bằng GitHub CLI chế độ đọc: PR #6 đã đóng (không merge), PR #7 đã merge thay thế; PR mở còn #3/#4/#5; local có 40 file `INTL_VONG*.md` phủ V6–45 (thiếu file riêng V27/V28/V30; V42 chỉ thiết kế; V45 đang triển khai). |

---

*Hết runbook. Chỉ chuẩn bị — chưa thực hiện bất kỳ thao tác ghi nào lên GitHub.*
