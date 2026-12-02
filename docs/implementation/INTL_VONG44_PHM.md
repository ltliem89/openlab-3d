# Vòng 44 (PHM) — test runtime + hiện cảnh báo khi fetch thư viện lỗi

**Ngày:** 2026-11-28 · **Quyết định:** Hội đồng Phiên 13 §3 (parent xác nhận phạm vi §7.1–§7.3) · **Trạng thái:** đã triển khai + kiểm chứng ở bản sao local, chưa push · **Bản sao làm việc:** `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–41 + V43 + V44, local only, chưa push).

## 0. Đánh số — GIỮ NHÃN V44 triển khai trước V42

PHM = **V44 triển khai trước V42** (fallback Phiên 12 §7.4 đã kích hoạt tại Phiên 13 §7.1: V42 giữ số + điều kiện tiên quyết — cần file thiết kế WF-05 bước 2; thiết kế đã xong 2026-11-28 ~05:12, `docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md`, nên V42 quay lại ngay sau V45).

**Quy tắc (Phiên 12 §7.1): vòng bị chặn bởi điều kiện tiên quyết thì giữ số; đánh lại số chỉ áp cho xếp lại hàng đợi.**

GOAL.md ghi **"Vòng 1–41 + V43 + V44 (V42 đang chờ thiết kế)"** — KHÔNG viết "Vòng 1–44" trơn, vì V42 chưa triển khai.

## 1. A. Code — đường nạp module thư viện không còn im lặng khi lỗi

`src/three-runtime/HtmlEquipmentModuleRegistry.ts` (`restoreFromLocalDiskLibrary` :736–~845; trước V44 là :710–748, fetch index :713, fetch từng module :726, nuốt im lặng ở :736–738 và :742–744):

- **Type mới `HtmlLibraryLoadFailure` (:14–20, comment giải thích :5–13):** `{ kind: 'index' | 'module'; assetId?: string; url: string; status?: number; reason: string }`. `kind: 'index'` = lỗi tải `/libraries3DLab/library-index.json` (toàn bộ danh sách); `kind: 'module'` = lỗi tải 1 file `.html` của 1 module (ghi rõ `assetId`). `status` chỉ có khi fetch trả về `!ok` (vd. 404/500); fetch throw (offline) thì `status` vắng, `reason` giữ message lỗi.
- **Trạng thái + API (:610, :616, :621, :629–632):** field `libraryLoadFailures`, `getLibraryLoadFailures()` (trả bản sao), `hasLibraryLoadFailures()`, `recordLibraryLoadFailure()` (ghi 1 lỗi + `emitChange()` để UI cập nhật ngay).
- **Khối fetch viết lại (:751–842):** mỗi nhánh lỗi trước đây nuốt im lặng nay ghi lại — index fetch throw (:763), index fetch `!ok` (:771), module fetch throw (:793), module fetch `!ok` (:802), lỗi parse file `.html` của module (:818, ghi đúng kind `'module'` để không rơi ra catch ngoài rồi bị ghi nhầm thành lỗi index); catch ngoài (:836) ghi lỗi ngoài 2 nhánh fetch (vd. index JSON hỏng) thành kind `'index'`. Danh sách lỗi **reset ở đầu mỗi lần nạp** (:756) — là trạng thái của lần nạp gần nhất, nên lần nạp sau thành công sẽ xóa cảnh báo cũ.
- **Đường thành công không đổi:** fetch ok → parse + `registerModule(pkg, null, { skipDiskSave: true })`, `restoredCount` như cũ; `restoredCount > 0 → emitChange()` giữ nguyên.
- **Hiển thị — banner ở panel phải** (theo tiền lệ Vòng 9 `catalogMetaError`): `LibraryLoadWarningBanner` mới ở `src/components/student/ExperimentMetaStates.tsx` (:87–132, pure, song ngữ hard-code tĩnh như `CatalogMetaErrorBanner`, `role="alert"`, liệt kê tối đa 5 mục lỗi + dòng "…và N mục khác", câu trấn an "Các dụng cụ có sẵn trong phòng thí nghiệm vẫn dùng được"); `StudentGuidedStepPanel.tsx` nhận prop `libraryLoadFailures` (:29, :69) và hiện banner trên mọi trạng thái meta (:214–217); `App.tsx` :6956 truyền thẳng `libraryLoadFailures={htmlEquipmentModuleRegistry.getLibraryLoadFailures()}` (đọc lúc render — **không thêm state riêng**, xem §9: state riêng đã làm dời địa chỉ chuẩn, đã bỏ).
- **Không có nút thử lại trong vòng này:** registry chỉ nạp 1 lần ở constructor; nút thử lại cần thêm API gọi lại `restoreFromLocalDiskLibrary()` + khóa chống spam — để vòng sau nếu cần (ghi chú, không phải lỗi).

## 2. B. Test khóa — script mới `scripts/verify-vong44-phm.ts`

- **§1 runtime (32 check, fetch bị mock, file `.html` + index thật):** S1 module STR fetch `!ok` 404, PHM ok → `restoredCount` 1, đúng 1 lỗi kind `'module'` assetId STR status 404, không đăng ký module ma, PHM đã đăng ký, `hasLibraryLoadFailures()` true, subscriber được báo; S2 hồi quy thành công (STR + BAL ok) → `restoredCount` 2, không còn cảnh báo; S3 index fetch throw → `restoredCount` 0, 1 lỗi kind `'index'`, module đã nạp trước vẫn còn; S4 index fetch `!ok` 500 → 1 lỗi kind `'index'` status 500; S5 module THM fetch throw → 1 lỗi kind `'module'` assetId THM, không module ma; S6 verdict STR — STR có trong `library-index.json` thật + file `.html` thật tồn tại, vòng lặp fetch là chung (`lib.assetId`, không nhánh riêng cho STR). Polyfill DOMParser/Canvas sao y từ `scripts/verify-standard-equipment-module.ts`; import registry chạy trước polyfill (constructor bỏ qua lần nạp tự động vì `window` chưa tồn tại — xem ghi chú đầu script).
- **§2 UI + GOAL khóa (11 check):** registry xuất type + 2 getter, comment nuốt im lặng cũ đã bỏ; App truyền trực tiếp + không thêm state + subscription vẫn bump revision; `recordLibraryLoadFailure` gọi `emitChange()`; panel hiện banner khi có lỗi; banner `role="alert"` + câu tiếng Việt; GOAL.md khóa "script verify V43 85 PASSED" (KT-13-S-2).
- **§3 harness (9 check):** script V43 đọc đúng `src/domain/types.ts` + không còn đọc file 66 dòng (KT-13-S-1); parse sub-run bằng `matchAll` + lấy match cuối (KT-13-S-4); union solver :37 và union TUB :405 là 2 union khác nhau (solver có `'vinegar'`, TUB không); hồi quy sub-run V43/V40/V41/i18n bằng exit 0 + FAILED == 0.
- **§4 doc + E1–E6 (14 check):** doc này + E1/E2/E4/E5/E6 + ma trận 46/46.

## 3. C. Harness gộp (KT-13-S-1, KT-13-S-4, KT-13-S-2)

- **KT-13-S-1:** script V43 :189–191 nay đọc `src/domain/types.ts` (dòng 405 = union TUB thật, 4 loại, không có `'vinegar'`); doc V43 §1 (:17, :21) ghi rõ đường dẫn đầy đủ `src/domain/types.ts:405`. Không thêm check (script V43 giữ nguyên tổng 85).
- **KT-13-S-4:** script V43 §3 parse sub-run sang `matchAll` + lấy match cuối (`.pop()`), kèm neo cũ `"N PASS, N FAIL"` cho script V15 — viết **inline, net 0 dòng** để script V43 giữ đúng 330 dòng (bản helper 9 dòng đã bỏ; xem §9). Không thêm check.
- **KT-13-S-2:** 1 check khóa GOAL.md "85 PASSED" đặt ở script V44 §2 (script V43 giữ nguyên 85).

## 4. D. Ma trận + kế hoạch đo

Không thêm mục đo mới (PHM là hành vi nạp module, kiểm bằng test runtime, không phải mục đo tay thật/lớp thật). Bảng chủ "chưa đo" giữ **46/46**; D-46 vẫn chờ V45 (toast xoay + KT-12-S-1).

## 5. E. Mục doc gộp (E1–E6)

- **E1 — đính chính doc V43 §6:** tổng "639" → **"641"**; "13 file" → **"17 file"**; script V43 "328" → **"330"** dòng (theo `wc -l`, giữ đúng sau sửa harness inline net 0); doc vòng "131" → **"132"** dòng.
- **E2 — đính chính doc V43 §7.1:** "§2 doc 33/33" → **"§2 doc 34/34"**; "§3 harness 17/17 (12 khóa + 5 sub-run)" → **"§3 harness 16/16 (11 khóa tĩnh + 5 sub-run)"**; ghi rõ check bổ sung E1 nằm trong **§2** (script :232), không phải §3; ghi rõ test (1) §1 = 4 check (mô tả §1 cũ cộng lại chỉ 25, không phải 28).
- **E3 — GOAL.md :16:** "script verify V43 **84 PASSED**" → **"85 PASSED"**.
- **E4 — roadmap (HAND_ROADMAP_IRONMAN.md):** :3 "battery 77/77" → **"78/78"**, "chunk chính 1.002.126 B" → **"1.002.290 B"**; :4 "(v2.5.0 + Vòng 1–41 + GĐ1–GĐ5" → **"(v2.5.0 + Vòng 1–41 + V43 + GĐ1–GĐ5"**. Không sửa "Vòng 1–41" ở :3/:13 với nghĩa trạng thái tầng tay (vẫn đúng).
- **E5 — doc V43 §1 + §6:** comment giấm ":193–195" → **":192–194"** (2 chỗ: :20 và bảng §6).
- **E6 — ma trận:** thêm 2 dòng vào header §4 — đợt đầu sau merge = nhóm mắt-browser (D-34, D-43, D-44, D-38, D-39, D-40) + D-33 + D-45; D-32 chờ WF-04 vào pilot (sau vòng rubric C-20). Không đổi số D, không đổi định nghĩa mục nào. Sau khi sửa, grep `đợt đầu` trong ma trận = 1 (kiểm trong script V44 §4).

## 6. Bảng đếm dòng chạm (quy ước V39: dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa trong-câu 0 dòng mới)

| Mục | File | Dòng chạm |
|---|---|---|
| A. Type + trạng thái + API lỗi nạp | `src/three-runtime/HtmlEquipmentModuleRegistry.ts` | 40 (interface :5–20: 16; field + getter + record :609–632: 24) |
| A. Khối fetch viết lại | `src/three-runtime/HtmlEquipmentModuleRegistry.ts` | 92 (khối :751–842; khối cũ 39 dòng) |
| A. Banner cảnh báo | `src/components/student/ExperimentMetaStates.tsx` | 48 |
| A. Panel nhận prop + hiện banner | `src/components/student/StudentGuidedStepPanel.tsx` | 8 (import 1; prop 2; destructure 1; render 4) |
| A. App nối prop | `src/App.tsx` | 1 (:6956; import về lại nguyên dòng — 0) |
| B. Script mới V44 | `scripts/verify-vong44-phm.ts` | 486 |
| B. Harness V43 | `scripts/verify-vong43-solver.ts` | 3 (:189 đường dẫn; §3 2 dòng matchAll inline) |
| C. Doc V43 (KT-13-S-1 + E1 + E2 + E5) | `docs/implementation/INTL_VONG43_SOLVER.md` | 8 (:17, :21, :25, :95, :97, :106, :107, §7.1) |
| E4. Roadmap | `docs/implementation/HAND_ROADMAP_IRONMAN.md` | 2 (:3, :4) |
| E6. Ma trận | `docs/implementation/MA_TRAN_WF_TAY.md` | 2 (header §4: 1 dòng trống + 1 dòng "đợt đầu") |
| E3 + G. GOAL.md | `~/workspace/goals/.../GOAL.md` | 6 (E3 :16; tiêu đề; bullet trạng thái; bullet V44 mới; bullet backlog; dòng "Đẩy") |
| F. Doc vòng này | `docs/implementation/INTL_VONG44_PHM.md` | 95 |
| **Tổng** | **11 file** | **791** |

## 7. Kiểm chứng vòng

- Script V44: **66 PASSED, 0 FAILED, 0 SKIPPED** (chạy lần 3; lần 1: §1–§3 52/0 rồi crash ở §4 vì doc này chưa tồn tại lúc script chạy tới §4 (ENOENT); lần 2: 65/1 — check E6 fail do ma trận viết "Đợt đầu" hoa, grep thường "đợt đầu" = 0, đã sửa thành chữ thường; lần 3: 66/0).
- Script V43 chạy lại (harness đã sửa): **85 PASSED, 0 FAILED, 0 SKIPPED** (sub-run trong script V44 §3; lần chạy độc lập trước đó 81/4 do App.tsx dời địa chỉ chuẩn — xem §9, đã sửa rồi chạy lại).
- tsc: exit 0. Build: exit 0. Chunk chính: **1.003.475 B** (+1.185 B so với V43, dưới ngưỡng báo động 1.030.000 B, trần 1.048.576 B).
- Battery: **79/79 script exit 0, 0 FAIL** (log `hidden_files/battery-v44-parent-run.log`). Bổ sung E4 lúc parent kiểm chứng: roadmap :3/:4 lên số V44 (battery 79/79 + chunk 1.003.475 B + V44) thay vì số V43 trong đặc tả E4 (đặc tả viết lúc V43 là mới nhất); sửa 2 dòng roadmap + cập nhật check khóa trong script V44 §4 (số check không đổi), chạy lại script V44 vẫn 66/0.
- i18n: 260/0/1 (V44 không chạm i18n; kiểm lại trong battery: "🏁 I18N TESTS: 260 PASSED, 0 FAILED, 1 SKIPPED").

### 7.1 Kết quả chạy script V44

Chạy lần 3 (sau khi sửa E6 — ma trận "Đợt đầu" hoa → "đợt đầu" thường): **66 PASSED, 0 FAILED, 0 SKIPPED**, exit 0. §1 runtime 32/32; §2 UI + GOAL khóa 11/11; §3 harness 9/9 (sub-run V43/V40/V41/i18n exit 0 + FAILED == 0); §4 doc + E1–E6 14/14. Chạy lần 1: §1 32/32 + §2 11/11 + §3 9/9 = 52/0 rồi crash ở §4 (doc V44 chưa tồn tại — thứ tự viết doc sau script). Chạy lần 2: 65/1 (chỉ check E6 fail, xem §7).

## 8. Kiểm trigger cuối vòng

- **(a) Địa chỉ chuẩn dời: 0.** Bản thử đầu của vòng này đã dời 2 địa chỉ chuẩn (`commit-slot` :2709 → :2719, reconcile if :1733 → :1743) do thêm state + subscription ở `App.tsx` — script V34 khóa 2 check fail, kéo theo V35/V38/V39/V40/V41 (xem §9). Đã sửa về cách nối không thêm dòng trước :2784 (đọc trực tiếp registry lúc render, không state riêng): kiểm lại `case 'commit-slot'` = :2709, reconcile if = :1733. Trạng thái cuối vòng: 0/12 địa chỉ chuẩn dời — **KHÔNG kích hoạt (a)**.
- **(b) Địa chỉ chết mới: 0 nguyên nhân gốc — KHÔNG kích hoạt.** Không đổi địa chỉ nào trong code cũ ngoài khối fetch registry (không phải địa chỉ chuẩn); không có câu hướng dẫn live nào dùng số cũ.
- **(c) Mục doc bắt buộc của vòng: có** — doc này (§1–§9: chế độ lỗi được cảnh báo, chế độ còn im lặng, verdict STR, đường thành công không đổi).
- **Kết luận: trigger KHÔNG kích hoạt.** Không cần kéo vòng doc lên sớm.

## 9. Còn lại có chủ ý / ngoài phạm vi / bài học

- **Không chạm:** WF-05 b2 (kể cả comment `ExperimentWorkflows.ts:575` — để V42 sửa; thiết kế V42 đã có, xem §0), guard WF-15, solver, rubric, KT-04+KT-05, N-5b, cử chỉ kệ, tài liệu giáo viên.
- **Chế độ lỗi còn im lặng (nếu còn):** (1) lỗi parse file `.html` của module nay được ghi đúng kind `'module'` (không còn im lặng); (2) `LocalDiskLibraryEngine.initialize` / `tryAutoScanSavedDirectoryHandle` (IndexedDB / thư mục ổ đĩa) vẫn chỉ `console.warn` — ngoài phạm vi vòng này (đường nạp ổ đĩa cục bộ, không phải fetch thư viện web); (3) không có nút thử lại (xem §1).
- **Verdict STR (máy khuấy từ gia nhiệt, OL3D-EQP-STR-0001): cùng đường nạp, cùng cảnh báo bao phủ.** STR có trong `library-index.json` thật (21 module) và file `.html` thật tồn tại; vòng lặp fetch là chung cho mọi module (`lib.assetId`, không nhánh riêng cho STR); runtime S1 chứng minh: STR fetch `!ok` 404 → đúng 1 lỗi kind `'module'` ghi đúng assetId STR. Không có đường nạp riêng cho STR.
- **Bài học — dời địa chỉ chuẩn (lần thử đầu):** thêm `useState` + sửa subscription effect ở `App.tsx` đã thêm +10 dòng trước :2709 (import +3, state +2, effect +5) → `commit-slot` :2709 → :2719, reconcile if :1733 → :1743; script V34 fail 2 check, kéo theo V35 (sub-run V34), V38 (sub-run V34+V35), V39 (sub-run V34), V40 (sub-run V39), V41 (sub-run V40+V39) — script V43 chạy lại 81/4 thay vì 85/0. Sửa: bỏ state riêng, đọc `getLibraryLoadFailures()` trực tiếp lúc render (subscription sẵn có đã bump `moduleRegistryRevision` mỗi lần registry `emitChange`, kể cả khi chỉ ghi lỗi) + import về 1 dòng → `App.tsx` chỉ +1 dòng ở :6956 (sau mọi địa chỉ chuẩn). Quy tắc rút ra: **mọi sửa ở `App.tsx` trước dòng :2784 phải net 0 dòng** (gộp dòng hoặc dời xuống sau :2784); script V34 là khóa chặn tốt — nó bắt được lỗi này trước khi vòng chốt.
- **Lưu ý cho Phiên 14:** doc thiết kế V42 (`INTL_VONG42_WF05_STEP2_DESIGN.md`, xong ~05:12) được viết trong lúc `App.tsx` đang ở trạng thái +10 dòng (bản thử đầu của V44) — các số dòng `App.tsx` trong doc đó cần grep lại sau V44 (bản cuối V44 chỉ +1 dòng ở :6956). V42 đủ điều kiện (đã có thiết kế), quay lại ngay sau V45.
- **Hàng đợi sau V44 (giữ số):** V45 toast xoay A3 + KT-12-S-1 → V42 WF-05 bước 2 (đã có thiết kế) → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 → rubric C-20 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20.
- **Điều kiện dừng §3:** CHƯA đạt "HOÀN THIỆN (local)" — còn S-17 + UD-N-1 (chưa lên web) + backlog trên.
