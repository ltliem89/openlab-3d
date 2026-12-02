# Vòng 43 — Solver: phân loại độ mạnh axit/bazơ theo bản chất chất

**Ngày:** 2026-11-28 · **Quyết định:** Hội đồng Phiên 12 §3 (parent xác nhận phạm vi §7.1–§7.3) · **Trạng thái:** đã triển khai + kiểm chứng ở bản sao local, chưa push · **Bản sao làm việc:** `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–41 + V43, local only, chưa push).

## 0. Đánh số — GIỮ NHÃN V43 triển khai trước V42

Solver = **V43 triển khai trước V42**; V42 (WF-05 bước 2) giữ nguyên số, chờ thiết kế. Lý do (Phiên 12 §7.1, parent xác nhận): fallback Phiên 11 §7.4 đã viết sẵn bằng nhãn này ("solver (V43) lên trước"); đánh lại nữa sẽ làm lỗi thời ngay các tham chiếu V41 vừa sửa (ma trận :24, doc V40 :207–210, bảng đối chiếu doc V41 §7, GOAL.md) — đợt lỗi thời thứ ba liên tiếp.

**Quy tắc mới (Phiên 12 §7.1): vòng bị chặn bởi điều kiện tiên quyết thì giữ số; đánh lại số chỉ áp cho xếp lại hàng đợi, không áp cho chặn bởi điều kiện tiên quyết.**

GOAL.md ghi **"Vòng 1–41 + V43 (V42 đang chờ thiết kế)"** — KHÔNG viết "Vòng 1–43" trơn, vì V42 chưa triển khai.

## 1. A. Code — viết lại khối phân loại theo `sampleKind`

`src/scientific-solvers/ChemicalSolutionSolver.ts`:

- **Union `sampleKind` :37:** thêm `'vinegar'` (1 dòng). Đây là union duy nhất của `sampleKind` trong code (inline trong interface `ChemicalSolutionDerivedOutputs`); input `SolverInput` không gõ cứng `sampleKind` (`Record<string, any>`), solver cast `sampleKind as any` ở :300 (nay :324). **KHÔNG** thêm vào union TUB ở `src/domain/types.ts:405` (union các nút chọn mẫu trên UI, không có nút giấm) — script V43 khóa.
- **Khối phân loại :220–235 → :223–259** (16 dòng thay bằng 37 dòng): bỏ if/else theo ngưỡng pH, thay bằng `switch (sampleKind)` — hcl → `acid_strong`; ch3cooh/vinegar/lemon → `acid_weak`; naoh/limewater → `base_strong`; soap → `base_weak`; water/custom → fallback theo pH như trước V43 (neutral 6,8–7,2). Khai báo nay ở :220, switch ở :228, `reasonVi` dời :275 → :299 (dời +24 = +3 comment giấm +21 khối mới).
- **Màu giấy quỳ vẫn theo pH thật** (quỳ đổi màu theo [H+], không theo bản chất chất): 3 dòng litmus giữ logic cũ (`< 6,8` đỏ, `≤ 7,2` tím, còn lại xanh) — CH₃COOH 0,1 M vẫn đỏ dù nay là `acid_weak`.
- **Vá CM-12-S-1** (+3 dòng comment ở nhánh `ch3cooh`/`vinegar` :192–194): `'vinegar'` = giấm **pha loãng 0,1 M** (pH ≈ 2,88), nhãn "giả định — cần xác nhận", khớp default `concentrationM ?? 0.10` sẵn có. Giấm chai ~0,83 M cho pH ≈ 2,42 — lệch 0,46 so với dung sai ±0,05 nên KHÔNG dùng nồng độ chai.
- **Không đổi:** cách tính pH (đã đúng), guard WF-15, không đổi `src/domain/types.ts:405`.

Lỗi cũ được sửa (đều là lỗi phân loại, không phải lỗi số pH): CH₃COOH 0,1 M (pH ≈ 2,88) từng bị gán `acid_strong`; HCl 10⁻⁴ M (pH 4) từng bị gán `acid_weak`; NaOH loãng pH 8 từng bị gán `base_weak`. Lỗi **dormant**: 0 nơi hiển thị output phân loại (xem Phiên 09 CM-09-S-1) — chỉ `reasonVi` nhúng nhãn này, mà `reasonVi` cũng không hiện trong luồng WF-15.

## 2. B. Test khóa — script mới `scripts/verify-vong43-solver.ts` (330 dòng)

7 test khóa + 3 assert hồi quy không đổi nhãn + 1 test khóa vinegar + 2 test thêm (lemon, giới hạn fallback):

| # | Mẫu | Kết quả khóa |
|---|---|---|
| 1 | ch3cooh 0,1 M | `acid_weak`, pH ≈ 2,88; quỳ đỏ; `reasonVi` chứa `acid_weak`, KHÔNG chứa `acid_strong` |
| 2 | ch3cooh 1 M, pH ≈ 2,38 | vẫn `acid_weak` |
| 3 | hcl 10⁻⁴ M, pH 4 | `acid_strong` |
| 4 | naoh loãng pH 8 (qua override `phSetting = 8` — KHÔNG qua `concentrationM`, vì kẹp `Math.max(1e-5, ...)` ở nhánh naoh chỉ xuống tới pH 9,0) | `base_strong` |
| 5 | hcl 0,1 M (hồi quy) | `acid_strong`, pH 1,00 |
| 6 | naoh 0,1 M (biên) | `base_strong`, pH 13,00 |
| 7 | nước cất pH 7,00 (biên) | `neutral` |
| R1 | soap pH 9,50 | vẫn `base_weak` |
| R2 | limewater pH 12,00 | vẫn `base_strong` |
| R3 | custom `phSetting` 7 | `neutral` (khóa ngưỡng fallback, không khóa bản chất) |
| V | vinegar mặc định | pH 2,88, `acid_weak` |
| + | lemon pH ≈ 2,40 | `acid_weak` (trước V43 bị gán `acid_strong` theo ngưỡng) |
| + | nước `phSetting` = 2 | vẫn gán `acid_strong` — **giới hạn fallback đã biết**, khóa lại để vòng sau không "sửa" im lặng mà không cập nhật doc |

**Chuyển tripwire "giấy quỳ" của script V38** (`verify-vong38-wf15.ts:137–143`) thành **assert phủ định** (7 sửa + 3 thêm = 10 dòng): với mẫu ch3cooh 0,1 M, `reasonVi` chứa `'acid_weak'` và KHÔNG chứa `'acid_strong'`. Từ "giấy quỳ" trong `reasonVi` giữ nguyên ở tầng khái niệm (CM-12-G-4). **Cập nhật doc V38 §2 theo comment trong script** (mục E1-dưới): thêm đính chính V43 + sửa địa chỉ `reasonVi` `:275` → `:299` trong cùng bullet (bullet đó là mô tả live, không phải ảnh chụp lịch sử).

Harness: script V43 theo quy ước (cond, msg) như V41; sub-run assert bằng exit 0 + FAILED == 0 (Phiên 08 §1.3.4).

## 3. C. Mục doc bắt buộc — bảng tổng giả định lab (file riêng)

File mới `docs/implementation/BANG_TONG_GIA_DINH_LAB.md` (70 dòng) — **file chủ duy nhất** cho bảng giả định lab từ V43 trở đi (cùng quy ước với bảng "chưa đo" ở ma trận từ V39).

**Đính chính số đếm (quan trọng):** biên bản Phiên 12 (và Phiên 09 §2 #8) ghi bảng tổng có **34 mục ("32 + #32 + #33")** — đếm lại từ bảng nguồn cho thấy con số đó **đếm trùng #32**: bảng Phiên 05 §9 có đúng **32 hàng (#1–#31 + #32 SWT-0001)** — Phiên 07 tự ghi rõ "(31 mục + #32)" = 32; V38 thêm **#33** (nồng độ mẫu WF-15 0,1 M). Không vòng nào từ V36 tới V42 thêm giả định lab mới. Vậy tổng kiểm chứng được là **32 + #33 = 33 mục, không phải 34**. Bảng này liệt kê đủ **33 mục, 0 mục đã xác nhận**, và **không bịa thêm mục thứ 34**. Các biên bản hội đồng ghi "34" giữ nguyên (biên bản lịch sử, đúng lúc viết theo cách đếm cũ); mọi trích dẫn từ nay dùng **33**.

Bảng ghi rõ **giới hạn fallback water/custom** (§1 của file): nhãn fallback theo pH KHÔNG phải "độ mạnh của chất" — vd. nước có `phSetting = 2` vẫn bị gán `acid_strong`; `custom` có `phSetting = 12` vẫn bị gán `base_strong`. Muốn nhãn đúng bản chất, mẫu phải có `sampleKind` cụ thể.

**Nhãn "giả định — cần xác nhận" cho 4 preset pH cố định** (§2 của file): lemon 2,40; soap 9,50; limewater 12,00; vinegar 0,1 M (pH 2,88). Ghi chú: limewater 12,00 **thấp hơn nước vôi bão hòa tính lại ~12,66 khoảng 0,4–0,7**.

## 4. D. Ma trận + kế hoạch đo — D-46

Ma trận `MA_TRAN_WF_TAY.md` (3 dòng chạm: header :3 45→46 mục, §4 :58 45/45→46/46, +1 hàng D-46):

| D-46 | Cầm nhiệt kế trong bình rồi chụm 2 tay trên tay thật — app không xoay **và có phản hồi giải thích** (đo sau khi CM-12-S-2/UD-12-S-1(a) xong); ≥ 8/10 học sinh nói được vì sao không xoay được (hoặc tự thả vật con ra rồi xoay bình) | Tay thật, cùng buổi với D-27/D-23–D-28 | Chưa đo |

Bảng chủ "chưa đo" lên **46/46** (45 + D-46; D-46 thêm ở V43, Phiên 12 §7.2).

## 5. E. Mục doc gộp (chỉ-chữ)

### E1. Dọn cụm số vòng cũ (TQ-12-S-3) — 10 dòng doc + 32 dòng script

- Doc V35 `:6/:91/:162/:168` "bước 2 (V41)" → "bước 2 (V42)" (4 dòng); **kèm "để V41 xử lý" → "để V42 xử lý" ở :168** — cùng dòng, cùng nguyên nhân (đánh lại số): để nguyên thì dòng đó tự mâu thuẫn ("bước 2 (V42)... để V41 xử lý"). V41 là A3 đã xong; WF-05 b2 nay là V42.
- **Bổ sung lúc parent kiểm chứng (cùng cụm E1, cùng nguyên nhân):** doc V35 còn 3 dòng "để V40" (`:13/:164/:167` — terminal khóa K hoãn sang bước 2) mà đặc tả E1 liệt kê sót (chỉ liệt kê 4 dòng "bước 2 (V41)"); sửa → "để V42" (3 dòng) + cập nhật script V35 khóa theo KT-08-S-1 (check `:291` 'V40' → 'V42', comment `:11/:41`) + thêm 1 check khóa vào script V43 §3. Sau sửa, doc V35 còn 0 chuỗi "V40" (grep = 0) và script V35 chạy lại 93/0.
- Doc V37 `:5` "WF-05 bước 2 (V41)" → "WF-05 bước 2 (V42)" (1 dòng).
- Doc V38 `:83` "V41 — WF-05 bước 2" → "V42 — WF-05 bước 2" (1 dòng).
- Roadmap `:4` "Vòng 1–40" → "Vòng 1–41" (1 dòng). Roadmap `:3/:13` vẫn "Vòng 1–41" (đúng — đó là trạng thái tầng tay GĐ1–GĐ5; trạng thái tổng thể "Vòng 1–41 + V43" ghi ở GOAL.md).
- **Doc V37 `:180` GIỮ NGUYÊN** số cũ — ảnh chụp quyết định Phiên 07 (quy tắc: ảnh chụp quyết định phiên cũ giữ số cũ + dẫn bảng đối chiếu doc V41 §7).
- **Cập nhật script khóa theo KT-08-S-1** (vòng nào chạm nội dung script khóa thì cập nhật script đó): script V40 §6 (:273/:280 + header + check GOAL 78/78 + check "để V42 xử lý"); script V41 §2 (ma trận 46/46 + header 46 mục + check GOAL 78/78); script V39 §2 (bảng chủ 46 hàng/mục). Xem §6 bảng đếm.

### E2. Đính chính số dòng doc V41 (TQ-12-S-4 + KT-12-S-2 + TQ-12-G-3) — 5 dòng

- §1 "nhánh holding :1514–1524" → "**:1517–1530**", điều kiện "**:1520**" (điều kiện A3 thật ở `handMath.ts:1520`, hàm `:1510`, nhánh holding `:1517–1530`).
- §1 "nhánh chưa cầm (:1531–1533)" → "(:1539–1540)".
- §8 "`findNearestHandTarget` :292–335" → "**:294–337**" (dời +2 từ V36).
- §8 "(+3 dòng comment)" → "**1 dòng code + 6 dòng comment**" (V41 thêm 7 dòng: 1 code + 6 comment — 2 comment code + 4 comment doc-block).
- **Không sửa:** "solver :220–235" ở doc V41 §8:160 — đó là ảnh chụp kiểm chứng lúc V41 (đúng lúc viết); khối solver nay là :223–259 sau khi V43 viết lại (xem §1). Tương tự §7:146 của doc V41 ("khối phân loại là if/else :220–235, khai báo :217") là ảnh chụp lúc V41 — giữ nguyên.

### E3. Tài liệu giáo viên — 1 dòng

Header `:3` "Vòng cập nhật: V40" → "Vòng cập nhật: V41" (V41 là vòng cuối cùng thay đổi nội dung file này). Script V40 §5 khóa header này nên cập nhật check theo KT-08-S-1 (V40→V41) — nếu không, script V40 fail 1 check (đã gặp lúc chạy V43 lần đầu, sửa ngay trong vòng).

## 6. Bảng đếm dòng chạm (quy ước V39: dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa trong-câu 0 dòng mới)

| Mục | File | Dòng chạm |
|---|---|---|
| A. Code solver | `src/scientific-solvers/ChemicalSolutionSolver.ts` | 41 (union :37: 1 sửa; comment giấm :192–194: 3 thêm; khối phân loại :220–235 → :223–259: 16 sửa + 21 thêm) |
| B. Tripwire → assert phủ định | `scripts/verify-vong38-wf15.ts` | 10 (7 sửa + 3 thêm) |
| B. Script mới V43 | `scripts/verify-vong43-solver.ts` | 330 |
| C. Bảng tổng giả định lab (file mới) | `docs/implementation/BANG_TONG_GIA_DINH_LAB.md` | 70 |
| D. Ma trận | `docs/implementation/MA_TRAN_WF_TAY.md` | 3 (header :3, §4 :58: 2 sửa; hàng D-46: 1 thêm) |
| E1. Dọn cụm số cũ | doc V35 (4+3) + doc V37 :5 (1) + doc V38 :83 (1) + roadmap :4 (1) | 10 |
| E1. Cập nhật script khóa (KT-08-S-1) | script V40 (13) + script V39 (6) + script V41 (9) + script V35 (3) + script V43 (1) | 32 |
| E2. Đính chính doc V41 | `docs/implementation/INTL_VONG41_A3.md` | 5 (:26, :33, :158–159, :160) |
| E3. Tài liệu giáo viên | `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md` | 1 (header :3) + 3 (script V40 §5 theo KT-08-S-1: header V40→V41) |
| B. Đính chính doc V38 §2 | `docs/implementation/INTL_VONG38_WF15.md` | 2 (:47: 1 sửa `:275`→`:299` + 1 dòng đính chính V43 thêm) |
| G. GOAL.md | `~/workspace/goals/.../GOAL.md` | 5 (tiêu đề, bullet trạng thái, bullet V43 thêm, bullet backlog, dòng "Đẩy") |
| F. Doc vòng này | `docs/implementation/INTL_VONG43_SOLVER.md` | 132 |
| **Tổng** | **17 file** | **641** |

## 7. Kiểm chứng vòng

- Script V43: **85 PASSED, 0 FAILED, 0 SKIPPED** (chạy lần 3 sau bổ sung E1 lúc parent kiểm chứng; lần 1: 80/3 — 3 lỗi đều là khóa script/doc chưa cập nhật theo E3 và doc V43 tự thêm chuỗi vòng-40 trong ngoặc; lần 2: 84/0; lần 3: 85/0 — thêm 1 check khóa 3 dòng "để V42" doc V35).
- tsc: exit 0. Build: exit 0. Chunk chính: **1.002.290 B** (+164 B so với V41, dưới ngưỡng báo động 1.030.000 B, trần 1.048.576 B).
- Battery: **78/78 script exit 0, 0 FAIL** (chạy 2026-11-28, log `hidden_files/battery-v43-parent-run.log`; lần 1: 75/78 — 3 fail đều do doc V43 §7/§7.1 tự thêm chuỗi vòng-40 trong ngoặc sau lần chạy script 84/0, đã bỏ chuỗi đó rồi chạy lại battery lần 2: 78/78). Parent kiểm chứng độc lập chạy lại battery 2026-11-28 ~04:06–04:25: **78/78 exit 0, 0 FAIL** (log `hidden_files/battery-v43-parent-verify.log`) — khớp số agent; battery này chạy trước bổ sung E1 (chỉ chạm chữ doc V35 + script V35/V43), sau bổ sung đã chạy lại script V35 93/0 + script V43 85/0.
- i18n: 260/0/1 (V43 không chạm i18n; kiểm lại trong battery).

### 7.1 Kết quả chạy script V43

Chạy lần 3 (sau bổ sung E1 lúc parent kiểm chứng): **85 PASSED, 0 FAILED, 0 SKIPPED**, exit 0. §1 solver 28/28 (7 test khóa + 3 assert hồi quy + vinegar + lemon + giới hạn fallback + 12 kiểm tĩnh); §2 doc 34/34; §3 harness 16/16 (11 khóa tĩnh + 5 sub-run V38/V39/V40/V41/i18n); §4 doc V43 7/7. Đính chính (V44 E2): check bổ sung E1 nằm trong §2 (script :232), không phải §3; test (1) §1 = 4 check (mô tả §1 cũ cộng lại chỉ 25, không phải 28). Lần 1: 80/3 — (1) check E3 dùng chuỗi không khớp định dạng bold của guide (`Vòng cập nhật: V41` thay vì `Vòng cập nhật:** V41`); (2) script V40 fail kiểm grep chuỗi vòng-40 vì doc V43 §9 tự thêm 1 chuỗi đó — đã bỏ chuỗi đó khỏi doc; (3) script V40 §5 khóa header guide ở V40 — đã cập nhật check lên V41 theo KT-08-S-1 (E3). Lần 2: 84/0. Bổ sung E1: parent phát hiện doc V35 còn 3 dòng "để V40" (:13/:164/:167) mà đặc tả E1 liệt kê sót — sửa → "để V42" + cập nhật script V35 + thêm 1 check khóa vào §3; lần chạy đầu của check mới fail do chuỗi check thiếu dấu bold `**` ở :13 (`**để V42** (bước 2)`), đã sửa chuỗi check rồi chạy lần 3: 85/0. Cả 4 lỗi đều là khóa/doc của chính vòng này, không phải hồi quy code.

## 8. Kiểm trigger cuối vòng

- **(a) Địa chỉ chuẩn dời: 0.** Bảng "địa chỉ chuẩn hiện hành" (doc V37 §1, 12 địa chỉ) không chứa khối solver; V43 không chạm `App.tsx`/`handSession.ts`/`handMath.ts` — commit-slot :2709, reconcile if :1733, `stepHandDrop` :879, `findNearestHandTarget` :294–337 đều nguyên. Khối solver :220–235 → :223–259 và `reasonVi` :275 → :299 **không phải địa chỉ chuẩn** nên không kích hoạt (a).
- **(b) Địa chỉ chết mới: 1 nguyên nhân gốc, dưới ngưỡng ≥ 2 — KHÔNG kích hoạt.** Doc V41 §7:146 + §8:160 còn viết "solver :220–235" (khai báo :217) — nay khối là :223–259, khai báo :220, switch :228. Đây là **ảnh chụp kiểm chứng lúc V41 (đúng lúc viết)**, không phải câu hướng dẫn live — giữ nguyên theo cùng quy tắc với doc V37 :180 và các điểm `:878` lịch sử. Không có địa chỉ chết live nào khác: doc V38 §2 `:275` đã sửa cùng vòng (→ :299); các chuỗi cũ "bước 2 (V41)" / "WF-05 bước 2 (V41)" / "V41 — WF-05 bước 2" còn lại trong doc sống chỉ là (a) tường thuật lịch sử trong doc V41 §6 (:77, :128–130 — ghi lại trạng thái trước E1, đúng lúc V41 viết) và (b) bản ghi trước→sau trong chính doc V43 này — không còn câu hướng dẫn live nào dùng số cũ.
- **(c) Mục doc bắt buộc của vòng: có** — bảng tổng giả định lab (mục C, file riêng).
- **Kết luận: trigger KHÔNG kích hoạt.** Không cần kéo vòng doc lên sớm.

## 9. Còn lại có chủ ý / ngoài phạm vi

- **Không chạm:** WF-05 b2 (kể cả comment ở `ExperimentWorkflows.ts:575` — để V42 sửa), guard WF-15, rubric (S-17 vẫn mở, cần user xác nhận trước vòng C-20), KT-04+KT-05, N-5b, cử chỉ kệ.
- **Hàng đợi sau V43 (giữ số):** V42 WF-05 b2 (điều kiện tiên quyết: có thiết kế; nếu chưa có thì xem xét PHM lên trước, không nới điều kiện — Phiên 12 §7.4) → V44 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 → rubric C-20 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20.
- **Chặn xoay im lặng (CM-12-S-2/UD-12-S-1) + KT-12-S-1 (attachmentSlot):** vẫn chờ vòng gần nhất chạm nhánh 'rotate' (`handSession.ts`/`decideRotateTarget`); nếu tới V44 vẫn không vòng nào chạm thì làm vòng nhỏ sau V44. D-46 đo sau khi fix đó xong.
- **Điều kiện dừng §3:** CHƯA đạt "HOÀN THIỆN (local)" — còn S-17 + UD-N-1 (chưa lên web) + backlog trên.
