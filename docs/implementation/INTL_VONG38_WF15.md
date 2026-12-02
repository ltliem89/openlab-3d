# VÒNG 38 — WF-15: HCl (b.1) vs CH₃COOH (b.3) cho cùng mẫu pH 2,90

> **Trạng thái:** đã triển khai + kiểm định ở bản sao chạy thử local (`~/workspace/openlab-3d-v250-run`), **CHƯA đẩy lên GitHub**. Quyết định gốc: Hội đồng Phiên 08 `hoi-dong/PHIEN_08/05-dieu-hanh-quyet-dinh.md` §3 (V38 = WF-15, phạm vi đóng băng 12 mục / 14 dòng chạm / 5 file + mục doc có tên).
>
> **Phạm vi:** chỉ đổi tên chất trong luồng WF-15 (nhãn/chuỗi, không đổi logic guard/solver/số preset) + mục doc có tên (đính chính doc V37). KHÔNG đổi preset 2,90; solver; logic guard b.1/b.3; preset NaOH 11,50; hintEn; chữ WF-04 (→ V39); N-2; KT-04/KT-05; WF-05 bước 2; A3; không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.

## 0. Kết quả kiểm định (số thật, chạy ở bản sao local)

| Kiểm tra | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0; chunk chính `dist/assets/index-*.js` = **1.001.898 B** (bằng đúng sau V37; trần 1.048.576 B, dư 46.678 B) |
| Battery `scripts/verify-*.ts` | **74/74 script exit 0, 0 FAIL** (gồm script V38 mới; baseline V37 là 73/73) |
| Script V38 `scripts/verify-vong38-wf15.ts` | **55 PASSED, 0 FAILED, 0 SKIPPED** |
| `verify-i18n` | exit 0 (260 PASSED, 0 FAILED, 1 SKIPPED — N10 modal cần `window`) |

## 1. Vấn đề + phạm vi (12 mục / 14 dòng chạm / 5 file)

Cùng một mẫu pH 2,90 nhưng b.1 gọi là "Axit HCl", b.3 gọi là "Axit CH₃COOH" — mâu thuẫn danh tính chất trong cùng một bài; description còn hứa giấm/chanh/xà phòng nhưng chỉ có 3 preset; b.3 còn nhắc "giấy quỳ" trong khi LIT-0001 là giấy chỉ thị pH vạn năng (giấy quỳ chỉ đổi đỏ/xanh, không cho dải màu). Học sinh hoang mang về chất đang đo; sai nội dung hóa học.

| # | Vị trí | Sửa |
|---|---|---|
| 1 | `ExperimentWorkflows.ts:1578` descriptionVi | Viết lại: 'Xác định môi trường axit, bazơ và trung tính của 3 mẫu dung dịch (axit axetic CH₃COOH 0,1 M, nước cất, kiềm NaOH) bằng giấy chỉ thị pH vạn năng và bút đo pH.' — bỏ "giấm ăn, nước chanh, nước xà phòng" + bỏ "giấy quỳ". |
| 2 | `ExperimentWorkflows.ts:1586` instructionVi b.1 | '1 ống Axit CH₃COOH 0,1 M (pH 2,90)'. |
| 3 | `ExperimentWorkflows.ts:1600` hintVi s1b | "Axit HCl" → "Axit CH₃COOH". |
| 4 | `ExperimentWorkflows.ts:1605` hintVi s1c | "Axit HCl" → "Axit CH₃COOH". |
| 5 | `ExperimentWorkflows.ts:1641` instructionVi b.3 | Bỏ "giấy quỳ /" + "~ 3" → "2,90": "Đỏ cam (Axit pH 2,90)". |
| 6 | `ExperimentWorkflows.ts:1643` mathFormulaLatex b.3 | 3.0 → 2,90. |
| 7 | `LabViewport3D.tsx:16077` | `sampleKind: 'hcl'` → `'ch3cooh'` (giữ `samplePh: 2.9`). |
| 8 | `LabViewport3D.tsx:16078` (log) | `t('vp.u.phHcl')` → `t('vp.u.phCh3cooh')`. |
| 9 | `LabViewport3D.tsx:16083` (nhãn nút) | Key `phHcl` → `phCh3cooh`. |
| 10 | `vi.ts:1609` | Xóa `phHcl` + thêm `phCh3cooh: 'Axit CH₃COOH 0,1 M (pH 2,90)'`. |
| 11 | `en.ts:1604` | Xóa `phHcl` + thêm `phCh3cooh: 'Acetic acid CH₃COOH 0.1 M (pH 2.90)'`. |
| 12 | `types.ts:405` union `sampleKind` | Thêm `'ch3cooh'` (giữ `'hcl'` — solver vẫn hỗ trợ). |

Cách đếm 14 dòng chạm (xóa + thêm tính riêng, vi/en mỗi file 2 dòng): 6 dòng `ExperimentWorkflows.ts` + 3 dòng `LabViewport3D.tsx` + 4 dòng `vi.ts`/`en.ts` (xóa key cũ + thêm key mới) + 1 dòng `types.ts`.

**Cơ sở đã kiểm trước khi làm (parent kiểm chứng, không tính lại):** `phHcl` đúng 4 trúng (`vi.ts:1609`, `en.ts:1604`, `LabViewport3D.tsx:16078` log, `:16083` nhãn); `phCh3cooh` 0 trúng; solver đã hỗ trợ `'ch3cooh'` sẵn (Ka 1,75×10⁻⁵, `ChemicalSolutionSolver.ts:192–196`; union solver `:37` đã có `'ch3cooh'`); App reconcile chỉ đọc `samplePh` số (`App.tsx:2416–2417`); module PHM đã ghi "Axit CH₃COOH (pH 2.90)" (`may-do-ph-hien-so.html:106`, `:461`); guard b.1/b.3 chỉ kiểm số pH (`:1594–1607`) nên đổi nhãn không đổi logic pass/fail; guard b.3 `:1660` đã gán nhãn match === 2.9 ? 'Axit CH₃COOH' — không chạm. Preset 2,90 **được chấp nhận, không đổi số** (pH tính lại ≈ 2,88, lệch 0,02–0,03 trong dung sai guard ±0,05 tại `:1658`).

**Sau sửa (kiểm bằng grep):** `phHcl` = 0 trúng toàn `src/` (key đã xóa vì không còn chỗ dùng); `phCh3cooh` = 4 trúng (2 chỗ dùng + 2 key); "HCl" = 0 trong toàn `ExperimentWorkflows.ts`; "giấy quỳ" = 0 trong toàn `ExperimentWorkflows.ts`; `'hcl'` còn lại chỉ trong solver + union `types.ts` (giữ theo phạm vi).

## 2. Kiểm định bằng solver + guard (chạy thật trong script V38)

- Solver: `ChemicalSolutionSolver.solve({ sampleKind: 'ch3cooh', concentrationM: 0.1, soluteAddedG: 0 })` → `measuredPH = 2.87848` — lệch 0,02 so với preset 2,90, trong dung sai guard ±0,05.
- Guard b.1: 3 ống `samplePh` 2.9 / 7.0 / 11.5 → pass (`guard.wf15.s1d`); thiếu ống → fail s1a; ống chưa chọn mẫu → fail s1b.
- Guard b.3: PHM mode `'pH'` + `multimeterValue` 2.9 → pass, reason chứa 'Axit CH₃COOH'; 2.88 → pass (trong ±0,05); 3.5 → fail s3d; thiếu PHM → fail s3a; mode khác `'pH'` → fail s3b.
- ReasonVi solver `:299` ("giấy quỳ chuyển màu…"): **không hiện trong luồng hiển thị WF-15** — bằng chứng: `DeviceControlEngine.ts` chứa 0 lần "reasonVi" (solver result chỉ spread `derived` số, không render `reasonVi`); mọi dòng `.reasonVi` trong `LabViewport3D.tsx` đều là `evalResult.reasonVi` (reason của workflow guard, không phải solver); "giấy quỳ" = 0 trong `LabViewport3D.tsx` và trong module PHM `may-do-ph-hien-so.html`. Chuỗi vẫn tồn tại trong output `solve()` (ghi nhận, ngoài phạm vi — xem §5).
- **Đính chính V43 (solver):** tripwire "giấy quỳ" trong script V38 nay thành assert phủ định — với mẫu CH₃COOH 0,1 M, `reasonVi` chứa `'acid_weak'` và KHÔNG chứa `'acid_strong'` (solver phân loại theo bản chất chất từ V43). Từ "giấy quỳ" trong chuỗi solver giữ nguyên ở tầng khái niệm (CM-12-G-4) — chuỗi vẫn không hiện trong luồng WF-15.

## 3. Mục doc có tên — đính chính doc V37 (đã làm, mỗi số kiểm bằng grep/đọc code)

1. §0 doc V37: "256 PASSED" → **260 PASSED, 0 FAILED, 1 SKIPPED**.
2. §1 bảng "địa chỉ chuẩn": `shelfLanding` :979–984 → **:980–985** (const `:980`, biểu thức kết thúc `:985`); `mirrorHandedness` "dùng ở HandCameraPanel.tsx:38" → **dùng ở `HandTrackingController.ts:290`** (import `:23`; `:38` chỉ là comment); `stepHandDrop` :878 → **:879** (export; `:878` là dòng trống). Kiểm lại toàn bộ bảng §1 bằng đọc code lúc làm: reconcile kệ 1732–1762 ✓, `commit-slot` :2709 ✓, `commitHandSlot` :2560 ✓, `findNearestHandTarget` :294–337 ✓ (`return best;` `:336`, `}` `:337`), `applySlotPatch` :213 ✓, `handleHandEvent` :2784 ✓, `startHandDrop` đã chết ✓ (0 trúng `src/`), `nearest()` đã chết ✓ (chỉ còn 3 comment `handMath.ts:1450/:1472/:1504`), comment rAF `:2760–2766` ✓.
3. Bảng §2 mục 3: ":34–36" → **":39–40"** + ghi chú "dời +5 dòng do nhãn V37".
4. Bảng §2 mục 8/9: tham chiếu dòng roadmap `:191`/`:409` → **`:202`** (hàng G8 — xoay vật 2 tay V30b; kéo rời 1 tay V30a; điểm neo 2 tay ở `:193`) và **§5 GĐ5 `:421`**; `commit-slot` nay ở `:431` (không phải dòng 414–416).
5. §7.1/§7.6/§9.3: sửa thành **13 dòng** kèm bảng đếm (9 + 2 + 2 — xem doc V37 §7.1) và áp dụng **đính chính S-3 đã được parent quyết: các cụm WF-04 do V37 sửa, KHÔNG phải V34**; §9.3 sửa thành "parent CHẤP NHẬN vượt cap làm ngoại lệ ghi sổ (quyết ở V38)".
6. **TQ-08-G-1 — kết luận (đọc code):** `tickHandDrop` chuẩn là **:2767–2781** (doc V37 §1 đã sửa :2767–2780 → :2767–2781). Quy ước áp dụng (quy tắc TQ-S-3 — range đọc tới dấu `}` đóng của khối): với `useCallback`, dòng `}, [...]` ở `:2781` mới là dấu `}` đóng thân arrow-function; `:2780` chỉ là `}` đóng khối if/else trong thân. Comment phía trên vẫn `:2760–2766`.
7. Header roadmap (`HAND_ROADMAP_IRONMAN.md:3–4`) cập nhật **sau khi battery cuối V38 chạy xong**, bằng số liệu hậu-V38: Vòng 1–38, battery 74/74 script exit 0, chunk chính 1.001.898 B. Quy tắc để vòng sau noi theo: **header roadmap chỉ cập nhật SAU KHI battery cuối chạy xong, không điền số tiền-vòng**.
8. **Giả định lab mới #33 (còn mở):** nồng độ mẫu WF-15 0,1 M — cần lab xác nhận. Chuỗi "0,1 M" chưa từng xuất hiện trong code/UI trước V38; V38 chỉ ghi vào description/instruction theo tính toán từ Ka (solver: Ka 1,75×10⁻⁵, C = 0,1 M → pH ≈ 2,88), không phải số đo lab.

## 4. Quy tắc harness mới (áp dụng từ V38)

Script V38 tuân thủ quy tắc chốt ở Phiên 08 §1.3.4: assert sub-run bằng **exit 0 + FAILED == 0**, số PASSED tuyệt đối **chỉ cho chính các check của V38** (không assert số PASSED tuyệt đối của script con — bài học độ giòn ở V37: kỳ vọng i18n 260/0/1 rải 5 script). Sub-run hồi quy trong script V38: `verify-i18n`, `verify-vong34-wf04-honest`, `verify-vong35-wf05-step1`, `verify-vong37-doc-s18` — mỗi script chỉ cần exit 0 + FAILED == 0.

## 5. Địa chỉ chết / ghi nhận thêm phát hiện trong lúc làm

- **Địa chỉ chết phát hiện thêm (ghi lại theo quy tắc trigger, chưa sửa — ngoài phạm vi V38):**
  1. Comment `handSession.ts:434` vẫn viết `stepHandDrop (handSession.ts:878)` — số cũ, export thật ở `:879`. **Cố ý KHÔNG sửa ở V38:** script V37 §6 khóa đúng chuỗi đó (`hs.includes('stepHandDrop (handSession.ts:878)')`) — sửa comment mà không sửa script sẽ làm battery fail. Vòng nào chạm script V37 thì sửa cả hai cùng lúc (quy tắc §4).
  2. Roadmap `:15` vẫn viết `` `stepHandDrop` (`handSession.ts:878`) `` — số cũ (export thật `:879`). Các nhắc `:878` khác trong doc V29/V30a/V31/design GĐ5 là nhãn "ảnh chụp lúc thiết kế" — nội dung lịch sử, không sửa ngược theo tiền lệ V37.
  3. Doc V36 §2.3 ghi range rAF `:2767–2780` — cùng kết luận TQ-08-G-1 ở §3 mục 6 trên, đọc theo quy ước mới là `:2767–2781`. Ghi nhận để vòng nào chạm doc V36 thì sửa (không sửa ở V38 để khỏi chạm doc ngoài phạm vi).
- **Ghi nhận ngoài phạm vi (không fail, không mở rộng):** solver phân loại CH₃COOH 0,1 M là `(acid_strong)` trong `reasonVi` mẫu (`solve()` với `soluteAddedG: 0`) — CH₃COOH là axit yếu, nhãn này đáng ngờ về mặt hóa học; chuỗi đó không hiện trong luồng WF-15 (xem §2) nên không chặn V38; để vòng solver sau xem xét.
- **Trigger kéo vòng doc:** không kích hoạt ở V38. V38 không thêm/xóa dòng phía trên địa chỉ chuẩn nào (chỉ sửa tại chỗ trong `ExperimentWorkflows.ts`/`LabViewport3D.tsx`/`vi.ts`/`en.ts`/`types.ts`, không dời range chuẩn nào). 3 mục ở §5 trên là tham chiếu số dòng cũ trong doc/comment (không phải địa chỉ code chết mới phát hiện trong lúc làm theo nghĩa trigger (b) — trigger (b) nói về địa chỉ code chết như `startHandDrop`/`nearest()` sau refactor); cả 3 đã được ghi lại đầy đủ trong mục doc có tên này, và bảng §1 (nguồn tra cứu duy nhất) đã sửa đúng. Không kéo vòng doc riêng — các đính chính còn lại đi theo vòng sau như thường lệ.

## 6. Chỉ kiểm được bằng tay thật / giáo viên sau merge

- **D-44 (mới):** nút chọn mẫu "Axit CH₃COOH 0,1 M (pH 2,90)" trên UI thật — học sinh bấm nút có thấy nhãn đúng không, log có ghi đúng tên mẫu không, guard b.1 có pass đúng lúc không.
- **Giả định lab #33 (mới, còn mở):** nồng độ mẫu WF-15 0,1 M — cần lab xác nhận (xem §3 mục 8).
- Preset 2,90 vs pH tính lại 2,88: học sinh không thấy số 2,88 đâu (preset hiển thị 2,90); dung sai ±0,05 đã bao phủ — không cần đo lab trước khi merge, nhưng lab nên xác nhận nồng độ mẫu thật khi có dịp.

## 7. Việc chưa làm / việc còn lại cho parent

1. **V39 — vòng riêng dọn chữ WF-04 + tài liệu giáo viên** (quyết Phiên 08 §4, ngay sau V38): 14 sửa / 5 file — title b.3 :429/:430 bỏ `$…$` viết "Δt" Unicode; hint :455/:458/:472; reason s3f :480 + vi:381 + en:375; ma trận :18 + đếm 13/15→14/15; tài liệu giáo viên §2.3 + §2.4 + §1 + §3.
2. **V40 — N-2** (đồng ý camera theo phiên + checkbox phụ huynh).
3. **V42 — WF-05 bước 2** (cần **thiết kế trước** khi giao vòng — chưa thấy file thiết kế trong `docs/implementation/`).
4. **Backlog tiếp theo** (Phiên 08 §2): V41 A3 → V44 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 gộp 1 vòng (panel-local) → rubric C-20 (kèm ràng buộc S-17 + quyết định sửa đổi rubric đã duyệt — parent nghiêng loại bước không pass được khỏi mẫu số + đánh dấu "không tính điểm", quyết cuối cần user xác nhận) → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20.
