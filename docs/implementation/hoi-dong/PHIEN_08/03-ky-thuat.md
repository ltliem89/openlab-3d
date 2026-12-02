# BÁO CÁO KỸ THUẬT — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 08

**Ngày đánh giá:** 2026-11-27 (buổi tối, sau Vòng 37)
**Vai:** AI Kỹ thuật (code, kiến trúc, hiệu năng). Chỉ đọc + đánh giá, không sửa gì.

## 0. Trạng thái hệ thống lúc đánh giá (số chạy thật trong phiên này)

Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–37 + GĐ1–GĐ5, local only, chưa đẩy GitHub.

| Kiểm tra (tôi chạy thật) | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0 (3,34 s); chunk chính `dist/assets/index-DZRCxBSq.js` = **1.001.898 B**, trần 1.048.576 B, **dư 46.678 B (4,45%)** — khớp đúng số parent kiểm chứng ~22:10 |
| `verify-vong37-doc-s18` | **46 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 |
| `verify-vong32-rotate-race` | **89 PASSED, 0 FAILED**, exit 0 |
| `verify-vong33-a2-shelf` | **73 PASSED, 0 FAILED**, exit 0 |
| `verify-vong34-wf04-honest` | **89 PASSED, 0 FAILED**, exit 0 |
| `verify-vong35-wf05-step1` | **93 PASSED, 0 FAILED**, exit 0 |
| `verify-vong36-kt02-s4` | **77 PASSED, 0 FAILED**, exit 0 |
| `verify-i18n` | **260 PASSED, 0 FAILED, 1 SKIPPED** (SKIP N10 — SocraticTutorModal render probe, `window is not defined`), exit 0 |

Phạm vi chạy: **chỉ tập con 7 script trên** (V32–V37 + i18n, ~4,75 phút), KHÔNG chạy toàn bộ battery 73 script trong phiên này. Con số "73/73 script exit 0, 0 FAIL" lấy từ doc V37 §0/§8 (parent kiểm chứng ~22:10), tôi không chạy lại. Build vẫn cảnh báo chunk > 500 kB (three 825 kB, LabViewport3D 403 kB…) — cảnh báo có từ trước, không thuộc phạm vi phiên này.

## 1. Sửa gốc V37 §7.3 + render S-18 — XÁC NHẬN ĐÚNG

- `src/components/common/MathFormula.tsx`: **không còn import CSS KaTeX** — chỉ còn comment giải thích ở :14–19 ("KHÔNG import 'katex/dist/katex.min.css' ở đây (V37)"). Grep `katex.*css` toàn `src/` chỉ còn 2 trúng: comment đó + `src/main.tsx:4`.
- `src/main.tsx:4`: `import 'katex/dist/katex.min.css';` còn nguyên. Đây là entry duy nhất của app (vite mặc định; `index.html` → `/src/main.tsx`; không tìm thấy entry thứ hai nào trong `src/`).
- Sau build tôi vừa chạy: `dist/assets/katex-Bv5fr4tV.css` = **29.802 B** vẫn được bundle, `dist/index.html` có `<link rel="stylesheet" crossorigin href="/assets/katex-Bv5fr4tV.css">`. CSS KaTeX không mất khỏi bản build.
- Render S-18: `src/components/panels/GuideNextActionCard.tsx` import `RichMathText` ở **:23**, bọc `{instruction}` ở **:230** (`<RichMathText text={instruction} />`) và `{hintText}` ở **:237** — đúng 2 chỗ JSX, display-only. `RichMathText` render bằng `katex.renderToString` (`MathFormula.tsx:74`). Không thấy đổi logic nào khác trong card ở trạng thái hiện tại. Script V37 §2b probe render card đầy đủ nay PASS (46/46) thay vì SKIP như trước sửa §7.3.
- Rủi ro entry khác: chỉ tồn tại nếu sau này có thêm entry không qua `main.tsx` (vd entry test/SSR riêng) render `MathFormula` — lúc đó công thức hiện không có CSS KaTeX. Hiện tại không có entry như vậy, nên đây chỉ là ghi chú (KT-08-G-2), không phải lỗi.

## 2. KT-04/KT-05 sau định nghĩa lại — CÒN NGUYÊN (a)+(b); khoản (c) bỏ là đúng đối với panel

- `src/components/hand-tracking/HandCameraPanel.tsx` (1.112 dòng): **0 `aria-live`**, 0 `role="status"`. Dòng trạng thái là plain text `<p ...>{status}</p>` ở **:1085**. Status đã được chống spam sẵn: mọi `setStatus` đều qua cổng `lastStatus` (vd :283–285, :549–551, :836–838) — chỉ đổi khi chuỗi đổi, nên gắn live region không sợ spam theo khung hình.
- Live region sẵn có còn nguyên: `src/three-runtime/LabViewport3D.tsx:12370` (scene, `aria-live="polite"`, debounce 500 ms qua `announceSceneEvent` :3040–3058, chỉ báo sự kiện rời rạc chọn/thêm/xóa/đặt vật — callers :3086, :3102, :3105) và toast `:13356` (`role="status"`, `aria-live="polite"`). Cả hai đều KHÔNG nhận sự kiện tay rời rạc (buông/đặt, mất dấu, đổi 1↔2 tay) — đúng như định nghĩa KT-05 (a)+(b) còn mở.
- Khoản (c) focus-visible: **xác nhận lại bằng chứng và bổ sung một kẽ hở phương pháp** (xem KT-08-G-1 dưới đây). Kết luận "nút panel ĐÃ có chỉ báo focus" vẫn đứng: 3 nút panel (`HandCameraPanel.tsx:1036` mở rộng, `:1059` thu nhỏ, `:1090` hiệu chuẩn) đều KHÔNG dùng `outline-none`, nên quy tắc toàn cục `src/index.css:36–39` (`:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }`, từ Vòng 6) áp dụng được; `main.tsx:3` import `./index.css`; grep CSS `outline: none` toàn `src/` = 0 trúng (khớp parent).
- **Phạm vi vòng gộp KT-04+KT-05 (~10–20 dòng KT-05 + 9 chuỗi KT-04): xác nhận vẫn đúng, với một điều kiện về phương án nối.** Panel được mount ở `src/App.tsx:6697` (lazy), KHÔNG nằm trong `LabViewport3D`; props chỉ có `onHandEvent` + `onError` (`HandCameraPanel.tsx:74–79`). Phương án "nối vào live region viewport :12370" vì vậy cần đi plumbing App → LabViewport3D (App nhận `HandEvent` rồi phải chuyển tiếp sang `announceSceneEvent` của viewport) — vượt xa "nối vào" 1–2 dòng. Phương án giữ được phạm vi là **live region cục bộ trong panel**: thêm `role="status"` + `aria-live="polite"` lên chính `<p>` status :1085 (2–4 dòng) + debounce đã có sẵn. Đề xuất vòng gộp chốt phương án này trong thiết kế, không mặc định chọn phương án viewport.
- Vòng gộp **KHÔNG còn việc focus-visible nào**: đã xác nhận, không làm thêm.

## 3. KT-02 + S-4 sau V37 — VẪN ĐÓNG Ở TẦNG LOGIC

V37 không chạm logic rơi; đọc code thật xác nhận cả 3 cơ chế V36 còn nguyên (số dòng là địa chỉ mới đo trong phiên này):

- KT-02a — nhánh `grab` xóa drop: `src/hand-tracking/handSession.ts:615` (`delete nextDrops[target.instanceId]`, state trả về kèm `drops: nextDrops` :617–618). Trong khoảng :610–616 như doc V36 ghi.
- KT-02b — lưới an toàn thứ hai: `stepHandDrop`, kiểm `state.grab?.instanceId === instanceId` ở **:891**, ngay đầu vòng lặp, trước mọi commit-position/dock/`commit-slot`, gỡ drop khỏi map, 0 effect (:891–898).
- S-4 — `shelfLanding` ở **:980–984** (`!drop.shelfSlotFlipped && !drop.handVerdict && !drop.handRedock && !drop.handGauze && attachmentSlot === 'shelf'`), phát `commit-slot` 1 lần khi landed (:986–988); cờ `shelfSlotFlipped: boolean` khai báo :131, khởi tạo `false` :512, mang theo ở tick chưa landed :1006.
- Địa chỉ chuẩn khác kiểm lại: `findNearestHandTarget` export :294, 2 điều kiện lọc :307–308 (`!inst.visible`, `attachmentSlot === 'shelf'`); `applySlotPatch` :213; `case 'commit-slot':` `src/App.tsx:2709`; wrapper `commitHandSlot` `App.tsx:2560`; reconcile kệ `App.tsx:1732–1762` (comment :1732, `if` :1733, object đóng :1761, `}` :1762 — khớp doc V37 §1). **Chưa kiểm lại trong phiên này:** `tickHandDrop` :2767–2780, `handleHandEvent` :2784, `mirrorHandedness` `handMath.ts:933` / `HandCameraPanel.tsx:38`.

## 4. Phát hiện xếp mức

### Nghiêm trọng: 0

Không phát hiện mức nghiêm trọng nào trong phiên này. Không có lỗi code mới do V37 gây ra (V37 là vòng doc + display-only + 1 dòng bỏ import CSS thừa, đã kiểm chứng bằng build + 7 script xanh).

### Nên sửa: 2

**KT-08-S-1 — Harness assert số PASSED tuyệt đối của script con ở quá nhiều chỗ (độ giòn đã thành hiện thực ở V37).**
Bằng chứng: kỳ vọng `verify-i18n: 260 PASSED / 0 FAILED / 1 SKIP` còn rải ở **5 script**: `verify-vong32-rotate-race.ts:539`, `verify-vong33-a2-shelf.ts:562`, `verify-vong34-wf04-honest.ts:247`, `verify-vong35-wf05-step1.ts:276`, `verify-vong36-kt02-s4.ts:485`. Ngoài ra mỗi script §7 còn assert số tuyệt đối của sub-run cũ (vd `verify-vong32-rotate-race.ts:511` và `verify-vong33-a2-shelf.ts:531` cùng kỳ vọng `verify-vong30-hand-gd5: 256 PASSED`; V32/V33 kỳ vọng V16 cylinder-drop 50 + hand-hardening 30). V37 đã phải sửa kỳ vọng i18n ở cả 5 script chỉ vì probe N9 từ SKIP → PASS (+4). Cùng họ giòn: check đếm số lần nhắc range cũ trong doc (`verify-vong36-kt02-s4.ts` đã phải đổi 1 → 2 lần; `verify-vong35-wf05-step1.ts` còn check "range cũ nhắc 1 lần").
Đề xuất: đổi các assert hồi quy sub-run sang **exit 0 + FAILED == 0** (giữ số PASSED tuyệt đối chỉ trong script gốc của chính vòng đó, nơi con số thuộc về); nếu muốn giữ khả năng phát hiện thụt lùi số lượng thì assert **PASSED ≥ sàn** (vd i18n ≥ 250) thay vì bằng tuyệt đối; hoặc tập trung mọi kỳ vọng vào 1 file constants duy nhất để 1 lần đổi chỉ sửa 1 chỗ. Đây là phát hiện về test, không phải lỗi sản phẩm — battery hiện tại vẫn xanh, không ảnh hưởng người dùng.

**KT-08-S-2 — Bảng "địa chỉ chuẩn hiện hành" (doc V37 §1) tự sai 1 dòng: `stepHandDrop` ghi :878, thực tế export ở :879.**
Bằng chứng: `grep -n "export function stepHandDrop"` → `src/hand-tracking/handSession.ts:879`; dòng :878 là dòng trống trước `export`. Script V37 §6 cũng trích ":878" trong text check. Mức nên sửa vì bảng chuẩn là nguồn tra cứu duy nhất — sai ngay ở bảng chuẩn thì vòng sau đọc lệch (dù chỉ 1 dòng, không ảnh hưởng logic). Đề xuất: vòng doc sau (hoặc mục doc có tên của V38) sửa thành **:879** và kiểm lại toàn bộ bảng §1 bằng đọc code, không sao chép số cũ.

### Ghi chú: 5

**KT-08-G-1 — Bằng chứng bỏ khoản (c) KT-05 grep chưa đủ: `outline: none` = 0 nhưng class Tailwind `outline-none` có 17 trúng.**
Bằng chứng: `grep -rn "outline-none" src/` = 17 dòng. 14/17 có `focus:` thay thế (vd `focus:border-…`, `focus:ring-2`); 3 chỗ KHÔNG có chỉ báo focus thay thế trong cùng className: `src/components/modals/LabVideoRecorderModal.tsx:552` (input), `src/three-runtime/LabViewport3D.tsx:13901` (input số), `src/three-runtime/LabViewport3D.tsx:15415` (nút/select, `cursor-pointer`, không `focus:` nào). Kết luận "nút panel có focus" **vẫn đứng** vì (1) 3 nút panel không dùng `outline-none`, (2) quy tắc `:focus-visible` ở `index.css:36–39` viết ngoài mọi `@layer` (Tailwind v4, `@import "tailwindcss"` ở :1) nên theo cascade-layer nó thắng utility `.outline-none` trong `@layer utilities`. Nhưng (2) là suy luận về cascade, **chưa kiểm bằng trình duyệt thật** (computed style). Đề xuất: vòng gộp KT-04+KT-05 thêm 1 kiểm tra bằng mắt/computed-style — focus vào nút hiệu chuẩn panel phải thấy outline #38bdf8 3 px; 3 chỗ không có focus-thay-thế trên chỉ ghi nhận, không mở vòng riêng (chúng nằm ngoài panel tay và ngoài phạm vi KT-05).

**KT-08-G-2 — Rủi ro entry thứ hai đối với sửa gốc §7.3 (thấp, chưa xảy ra).**
`MathFormula.tsx` nay phụ thuộc hoàn toàn vào `main.tsx:4` để có CSS KaTeX. Hiện chỉ có 1 entry (`src/main.tsx`), các script tsx render probe vẫn PASS (chỉ là không có CSS trong Node, đúng như thiết kế). Nếu sau này thêm entry không qua `main.tsx` thì công thức render không có CSS. Giữ nguyên thiết kế; ghi nhận để entry mới (nếu có) tự import CSS KaTeX.

**KT-08-G-3 — Drift nhỏ còn sót trong doc V37: §9.3 ghi "thực tế 12 file-dòng" mâu thuẫn §7.1 "sửa mới thật 3 dòng" (chữ WF-04, mục 16).**
Đã đọc cả hai chỗ trong doc V37 (đã biết từ trước, phiên này đọc lại xác nhận mâu thuẫn chữ vẫn còn). Để vòng doc sau thống nhất 1 con số + giải thích "12 file-dòng" đếm theo gì (số file × dòng chạm, gồm cả check script?) hay sửa thành 3 dòng.

**KT-08-G-4 — KT-05: phương án nối live region (đã nêu ở §2).**
Nối vào viewport :12370 cần plumbing App → LabViewport3D; phương án panel-local (`role="status"` trên `<p>` :1085) giữ phạm vi ~10–20 dòng. Vòng gộp cần chốt phương án trong thiết kế trước khi làm.

**KT-08-G-5 — Chữ phạm vi V38 ở Phiên 07 §2 #5 lệch 1 chuỗi.**
Phiên 07 viết b.3 ":1641 bỏ 'giấy quỳ', 'Axit pH 2,90'" — thực tế `ExperimentWorkflows.ts:1641` viết "Axit pH ~ 3" (không có chuỗi "2,90"); số 3.0 nằm ở `mathFormulaLatex` **:1643** (`$\text{pH}_{\text{axit}} = 3.0…$`). Người làm V38 cần sửa cả :1641 (bỏ "giấy quỳ", "~ 3" → "2,90" cho khớp preset) và :1643 (3.0 → 2.90), không đi tìm chuỗi "2,90" ở :1641.

## 5. Xác nhận phạm vi code V38 (WF-15) — XÁC NHẬN, với hiệu chỉnh đếm

Đã đọc code thật, grep toàn `src/`:

- **Chuỗi "HCl" còn lại toàn `src/` (case-sensitive): đúng 5 trúng** — `ExperimentWorkflows.ts:1586, :1600, :1605` + `vi.ts:1609` + `en.ts:1604`. Không còn chỗ nào khác hiện "HCl" cho học sinh.
- **Key `phHcl` có 4 trúng** (khớp Phiên 07): `vi.ts:1609`, `en.ts:1604`, `LabViewport3D.tsx:16078` (log) + `:16083` (nhãn nút). `phCh3cooh` 0 trúng.
- **Union `sampleKind`**: `src/domain/types.ts:405` = `'hcl' | 'water' | 'naoh'` — cần thêm `'ch3cooh'`.
- **Nút chọn mẫu**: `LabViewport3D.tsx:16077` `{ sampleKind: 'hcl', samplePh: 2.9 }`, `:16078/:16083` dùng key `phHcl`.
- **Solver đã sẵn**: `ChemicalSolutionSolver.ts:37` union đã có `'ch3cooh'`, case `:99` và `:190` đã xử lý — V38 không chạm solver. Guard b.1/b.3 chỉ kiểm số pH (`ExperimentWorkflows.ts:1594–1607`), không kiểm chuỗi `sampleKind`, nên đổi nhãn không đổi logic pass/fail. Guard b.3 đã đúng: `:1660` gán nhãn `match === 2.9 ? 'Axit CH₃COOH'` — không chạm.
- **Không có bản En song sinh** cho các chuỗi WF-15 này (block :1576–1612 chỉ có `titleEn`; instruction/concept/hint/reason chỉ Vi) nên không nhân đôi số dòng.
- **Đếm lại phạm vi: 14 dòng chạm / 5 file** (Phiên 07 ghi "~12 dòng, 4 file" — đúng trong sai số làm tròn nếu không tính 2 dòng xóa, nhưng đếm đủ là): `ExperimentWorkflows.ts` 6 dòng (:1578 description, :1586 instruction, :1600 hint, :1605 hint, :1641 instruction, :1643 công thức) + `LabViewport3D.tsx` 3 dòng (:16077, :16078, :16083) + `vi.ts` 2 dòng (thêm `phCh3cooh`, xóa `phHcl` :1609) + `en.ts` 2 dòng (thêm key, xóa `phHcl` :1604) + `types.ts` 1 dòng (:405). Kiểm định V38 cần: nút hiện "CH₃COOH", không còn "HCl" trong luồng WF-15, `sampleKind === 'ch3cooh'`, guard b.1/b.3 pass với preset 2,90, `verify-i18n` xanh.
- **Trigger kéo vòng doc (điều lệ §6): KHÔNG kích hoạt.** V38 không chạm `App.tsx` / `handSession.ts` / `handMath.ts`; các sửa ở `LabViewport3D.tsx:16077+` nằm DƯỚI mọi địa chỉ chuẩn trong file đó (:12370, :13356) nên không dời dòng phía trên địa chỉ chuẩn nào; `vi.ts`/`en.ts`/`types.ts`/`ExperimentWorkflows.ts` không chứa địa chỉ chuẩn nào; thêm/xóa key i18n là thay dòng trong file không có địa chỉ chuẩn. Không phát hiện địa chỉ chết mới trong lúc rà V38.

## 6. Kết luận

- **Xác nhận phạm vi code V38 (WF-15): ~12–14 dòng, 5 file, như §5 trên; trigger vòng doc không kích hoạt.**
- Tổng kết phiên: **0 nghiêm trọng / 2 nên sửa (KT-08-S-1 harness giòn, KT-08-S-2 bảng chuẩn sai 1 dòng :878→:879) / 5 ghi chú.** KT-04+KT-05 còn nguyên (a)+(b), khoản (c) bỏ là đúng đối với panel; KT-02+S-4 vẫn đóng ở tầng logic. Điều kiện dừng §3 chưa đủ (còn backlog V38 trở đi + các mục nên sửa trên), nhưng không có gì chặn V38 làm vòng tiếp theo.
