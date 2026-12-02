# BÁO CÁO KỸ THUẬT — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 09

**Ngày:** 2026-11-27
**Người lập:** AI Kỹ thuật (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.3)
**Ngôn ngữ:** tiếng Việt
**Phạm vi làm việc:** chỉ đọc + chạy kiểm định trên bản sao `~/workspace/openlab-3d-v250-run`; KHÔNG sửa code/script/doc sản phẩm, KHÔNG git/push/merge, KHÔNG chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
**Trạng thái hệ thống lúc đánh giá:** Vòng 38 (WF-15: HCl → CH₃COOH 0,1 M, pH 2,90) đã xong, local only, chưa đẩy GitHub; parent đã kiểm chứng độc lập (script V38 55 PASSED/0 FAILED, tsc 0, build 0, chunk 1.001.898 B, battery 74/74 exit 0, i18n 260/0/1). Đã đọc biên bản Phiên 08 toàn văn (`hoi-dong/PHIEN_08/05-dieu-hanh-quyet-dinh.md`), điều lệ §6, doc V37 §1 + §3, doc V38 toàn văn. Không đọc báo cáo của 3 đánh giá viên Phiên 09 khác.

## 0. Số liệu chạy thật (giờ đo ghi rõ vì bản sao là mục tiêu động)

Chạy ở `~/workspace/openlab-3d-v250-run`, bắt đầu **2026-11-27 23:13:23 +07** (16:13:23 UTC), kết thúc **23:21:41 +07** (16:21:41 UTC). Log đầy đủ ở `/tmp/kt09-run.log` (phiên làm việc, không phải file sản phẩm).

| Kiểm tra | Kết quả (phiên này chạy lại) |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0, built in 3,34 s; chunk chính `dist/assets/index-Dp0DuTNR.js` = **1.001.898 B** (trần 1.048.576 B, dư **46.678 B** = 4,45%) — bằng đúng số hậu-V37/V38 |
| `scripts/verify-vong38-wf15.ts` | **55 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 |
| `scripts/verify-i18n.ts` | **260 PASSED, 0 FAILED, 1 SKIPPED** (N10 modal cần `window`), exit 0 |
| `scripts/verify-vong32-rotate-race.ts` | 89 PASSED, 0 FAILED, exit 0 |
| `scripts/verify-vong33-a2-shelf.ts` | 73 PASSED, 0 FAILED, exit 0 |
| `scripts/verify-vong34-wf04-honest.ts` | 89 PASSED, 0 FAILED, exit 0 |
| `scripts/verify-vong35-wf05-step1.ts` | 93 PASSED, 0 FAILED, exit 0 |
| `scripts/verify-vong36-kt02-s4.ts` | 77 PASSED, 0 FAILED, exit 0 |
| `scripts/verify-vong37-doc-s18.ts` | 46 PASSED, 0 FAILED, 0 SKIPPED, exit 0 |
| Toàn bộ battery | **KHÔNG chạy lại toàn bộ trong phiên này** (7 script trên + i18n). Số 74/74 script exit 0 lấy từ kiểm chứng của parent lúc giao V38; tổng số file `scripts/verify-*.ts` đếm lại = **74**, khớp. |

**Kết luận §0:** V38 không gây hồi quy nào đo được ở tầng kiểm định đã chạy: tsc/build/chunk/i18n và 6 script vòng gần nhất đều xanh với đúng số PASSED như parent đã ghi.

---

## 1. Bảng phát hiện

Mức: **nghiêm trọng / nên sửa / ghi chú**. Tổng: **0 nghiêm trọng / 3 nên sửa / 10 ghi chú**.

### 1.1 Mức nên sửa

#### KT-09-S-1 — Đếm `outline-none` của Phiên 08 sai: thật ra có 4 chỗ không có chỉ báo focus thay thế trong className, không phải 3 (thêm `NeuralDeviceNetworkModal.tsx:1979`; `StudentGuidedStepPanel.tsx:236` chỉ có thay thế ở dark mode)

- **Vị trí:** `src/components/modals/NeuralDeviceNetworkModal.tsx:1979`; `src/components/student/StudentGuidedStepPanel.tsx:236`; đối chiếu KT-08-G-1 / Phiên 08 §1.3.6.
- **Hành vi hiện tại:** Phiên 08 ghi "14/17 có `focus:` thay thế; 3 chỗ KHÔNG có chỉ báo focus thay thế (LabVideoRecorderModal :552, LabViewport3D :13901, :15415)". Đếm lại toàn bộ 17 trúng `outline-none` trong `src/` (grep, đã kiểm từng className kể cả phần nối trong template literal):
  - 13/17 có chỉ báo `focus:` đầy đủ trong cùng className (`focus:border-…` / `focus:ring-2`): EquipmentPreviewPanel :579, NeuralDeviceNetworkModal :2094/:2201/:2228, ProjectStorageModals :110 (cả 2 nhánh đều có `focus:border-…`), AssetExplorerPanel :276/:354, BottomWorkspaceTray :360, DeviceControlInspector :815, StudentEquipmentSidebar :382/:628, LabViewport3D :13870.
  - **4 chỗ KHÔNG có `focus:` nào khác trong className:** LabVideoRecorderModal :552 (input sửa tiêu đề milestone), **NeuralDeviceNetworkModal :1979 (`<select>` lọc lớp — Phiên 08 bỏ lọt)**, LabViewport3D :13901 (input số), LabViewport3D :15415 (nút/select).
  - 1 chỗ **nửa vời:** StudentGuidedStepPanel :236 (`<select>` chọn thí nghiệm) — nhánh dark có `focus:border-[#41D9F5]`, nhánh light KHÔNG có `focus:` nào.
- **Hành vi đúng:** đếm đúng 13/17 đầy đủ + 1 nửa vời + 4 không có; 2 chỗ mới (:1979, :236 light) phải vào danh sách kiểm của vòng gộp KT-04+KT-05.
- **Đề xuất:** (1) Đính chính KT-08-G-1 trong hồ sơ (không cần vòng riêng — ghi chú đính chính vào biên bản Phiên 09 là đủ). (2) Vòng gộp KT-04+KT-05 khi làm kiểm tra computed-style thì kiểm cả 5 điểm (:552, :1979, :13901, :15415, :236 ở cả 2 theme), không chỉ nút hiệu chuẩn panel. (3) Tác động sản phẩm hôm nay vẫn được cho là nil **nếu** luận điểm cascade-layer đúng (xem KT-09-G-5) — nhưng luận điểm đó vẫn chưa được kiểm bằng trình duyệt thật, nên 5 điểm trên không được coi là "đã đóng" cho tới khi có kiểm tra đó.
- **Mức:** nên sửa (thấp — sai số đếm trong biên bản + mở rộng phạm vi kiểm của vòng sau, không phải lỗi sản phẩm đo được).

#### KT-09-S-2 — Solver phân loại độ mạnh axit chỉ theo pH, không theo bản chất chất: CH₃COOH 0,1 M (pH 2,88) bị gắn nhãn `acid_strong` trong `derived`

- **Vị trí:** `src/scientific-solvers/ChemicalSolutionSolver.ts:217–233` (switch phân loại) + `:275` (`reasonVi`) + `:304` (trả `phClassificationVi` trong `derived`).
- **Hành vi hiện tại:** `phClassificationVi` được tính thuần theo ngưỡng pH — `calculatedPH < 3.5` → `'acid_strong'`, `< 6.8` → `'acid_weak'` — không xét `sampleKind`. Nhánh `case 'ch3cooh'` ở :192–196 tính đúng `[H+] = sqrt(Ka·C)` (Ka 1,75×10⁻⁵, pH ≈ 2,88), nhưng nhãn độ mạnh sau đó vẫn rơi vào `'acid_strong'` vì 2,88 < 3,5. Doc V38 §5 đã ghi nhận nhãn này "đáng ngờ về mặt hóa học" và để vòng solver sau xem xét — phát hiện này bổ sung **cơ chế gốc** (switch theo pH, không phải lỗi ở nhánh `ch3cooh`) và **phạm vi ảnh hưởng thật** (xem KT-09-G-6: hiện chưa có consumer nào hiển thị trường này, nên nhãn sai đang tiềm ẩn, chưa lộ ra UI).
- **Hành vi đúng:** độ mạnh axit phải suy từ bản chất chất (Ka / `sampleKind`), không suy từ pH đơn thuần — hoặc đổi tên trường thành nhãn theo pH cho đúng ngữ nghĩa. **Phán quyết hóa học cuối thuộc AI Chuyên môn** (tôi chỉ nêu cơ chế code + vị trí); không tự đổi số/ngưỡng ở đây.
- **Đề xuất:** vòng solver sau (đã có trong backlog chờ, không mở vòng mới ở đây) sửa switch :217–233 theo `sampleKind` (vd. `'ch3cooh'`/`'vinegar'` → `'acid_weak'` bất kể pH trong dải axit yếu) + test khóa: `solve({sampleKind:'ch3cooh', concentrationM:0.1})` → `phClassificationVi === 'acid_weak'`; đồng thời chuyển tripwire "giấy quỳ" trong script V38 §2 thành assert phủ định (xem KT-09-G-3) trong cùng vòng đó.
- **Mức:** nên sửa (nhãn sai trong output solver; chưa lộ ra UI nên không nghiêm trọng).

#### KT-09-S-3 — 4 trích dẫn dòng của Phiên 08 về KT-04/KT-05 và S-4 bị lệch — đính chính trước khi giao vòng gộp, kẻo vòng sau tra sai dòng

- **Vị trí:** biên bản Phiên 08 §1.3.6, §2 #14, §1.1 (KT-02/S-4).
- **Hành vi hiện tại (sai) / hành vi đúng (đọc code thật phiên này):**
  1. Phiên 08 §1.3.6 viết props panel "chỉ `onHandEvent` + `onError` (:74–79)" — **sai dòng**: `:74–79` trong `HandCameraPanel.tsx` hiện là import từ `handMath`; interface `Props` thật ở **:168–171**, function ở **:173**. Nội dung (chỉ 2 props) thì đúng, số dòng thì sai.
  2. Phiên 08 §1.3.6/§2 #14 viết vòng gộp có sẵn "**debounce** đã có sẵn" — **sai**: grep `debounce|setTimeout` trong `HandCameraPanel.tsx` = **0 trúng**, toàn file không có debounce/timeout nào. Cái có sẵn là **dedup theo chuỗi** (`st.lastStatus`, so sánh trước mỗi `setStatus` — vd. `:820–838`, `:548–552`, `:571–575`): chỉ `setStatus` khi chuỗi đổi. Kết luận "không cần thêm debounce" vẫn đứng (miền giá trị status là tập hữu hạn key `layout.hand*`, chỉ đổi khi chuyển trạng thái — xem KT-09-G-5), nhưng lý do phải viết đúng là dedup, không phải debounce.
  3. Phiên 08 §1.3.6 viết toast `role="status"` ở LabViewport3D **:13356** — lệch 1 dòng: `role="status"` thật ở **:13355**, `aria-live="polite"` ở **:13356** (đọc `sed -n '13350,13360p'`).
  4. Phiên 08 §1.1 viết S-4 ở `:980–984` — thiếu 1 dòng: biểu thức `shelfLanding` thật ở **:980–985** (const `:980`, điều kiện kết thúc `:985` `attachmentSlot === 'shelf'`; `if (shelfLanding)` ở `:986`). Doc V37 §1 ghi :980–985 là đúng.
- **Đề xuất:** Điều hành ghi 4 đính chính này vào biên bản Phiên 09 (không vòng riêng); vòng gộp KT-04+KT-05 khi giao thì dùng số dòng đã đính chính ở đây.
- **Mức:** nên sửa (đính chính hồ sơ; rẻ, ngăn vòng sau tra sai).

### 1.2 Mức ghi chú

#### KT-09-G-1 — V38 KHÔNG hồi quy: 12 mục / 14 dòng / 5 file khớp đúng phạm vi đóng băng

- **Bằng chứng (grep lại phiên này, 23:13 +07):** `phHcl` = **0** trúng toàn `src/`; `phCh3cooh` = **4** trúng (`LabViewport3D.tsx:16078` log, `:16083` nhãn nút, `vi.ts:1609`, `en.ts:1604`); `"HCl"` = **0** trong `src/experiments/ExperimentWorkflows.ts` (chỉ còn 1 trúng toàn `src/` là comment trong solver `ChemicalSolutionSolver.ts:181` "HCl điện li mạnh hoàn toàn" — ngoài luồng WF-15, đúng phạm vi giữ solver); `"giấy quỳ"` = **0** trong `ExperimentWorkflows.ts` (chỉ còn `ChemicalSolutionSolver.ts:275`, xem KT-09-S-2/KT-09-G-6); các dòng chạm khớp đúng số đóng băng — EW `:1578` description, `:1586` b.1, `:1600` s1b, `:1605` s1c, `:1641` instruction b.3 ("Đỏ cam (Axit pH 2,90)"), `:1643` `mathFormulaLatex` (`= 2,90`), LabViewport3D `:16077` `{ sampleKind: 'ch3cooh', samplePh: 2.9 }`, `types.ts:405` union đã thêm `'ch3cooh'` và giữ `'hcl'`.
- **Không mở rộng phạm vi:** `sampleKind` ngoài solver/types chỉ còn 3 nút chọn mẫu (`LabViewport3D.tsx:16077/:16090/:16103` — ch3cooh/water/naoh), không có switch nào khác phải xử lý `'ch3cooh'`; App reconcile chỉ đọc `samplePh` số (không kiểm lại ở phiên này vì Phiên 08 + doc V38 đã kiểm `App.tsx:2416–2417`, và V38 không chạm `App.tsx`).
- **Mức:** ghi chú (xác nhận, không cần hành động).

#### KT-09-G-2 — Trigger kéo vòng doc (điều lệ §6): KHÔNG kích hoạt ở V38

- **(a) Dời ≥ 2 địa chỉ chuẩn:** **0 địa chỉ bị dời.** V38 chỉ sửa tại chỗ (không thêm/xóa dòng) trong 5 file `ExperimentWorkflows.ts`, `LabViewport3D.tsx`, `vi.ts`, `en.ts`, `types.ts` — không file nào trong số đó chứa địa chỉ chuẩn nào trong bảng doc V37 §1 (các địa chỉ chuẩn nằm ở `App.tsx`, `handSession.ts`, `handMath.ts`, `HandTrackingController.ts`). Kiểm lại toàn bộ bảng §1 bằng đọc code phiên này: reconcile kệ `App.tsx` 1732–1762 ✓ (comment `:1732`, `if` `:1733`, object đóng `:1761`, `}` `:1762`); `case 'commit-slot':` `:2709` ✓; `commitHandSlot` `:2560` ✓; `findNearestHandTarget` `:294–337` ✓ (`return best;` `:336`, `}` `:337`); `stepHandDrop` `:879` ✓; `applySlotPatch` `:213` ✓; `shelfLanding` `:980–985` ✓; `tickHandDrop` `:2767–2781` ✓ (`}, [buildCtx, …]);` ở `:2781` — đúng quy ước TQ-S-3 đọc tới `}` đóng của `useCallback`); `handleHandEvent` `:2784` ✓; `mirrorHandedness` `handMath.ts:933`, chỗ dùng thật duy nhất `HandTrackingController.ts:290` ✓ (`HandCameraPanel.tsx:38` chỉ là comment); `startHandDrop` đã chết — 0 trúng `src/` ✓; `nearest()` đã chết — chỉ còn 4 comment (`handMath.ts:1450/:1472/:1504`, `handSession.ts:285`) ✓.
- **(b) ≥ 2 địa chỉ chết mới:** **không** theo nghĩa thực chất. Doc V38 §5 liệt kê 3 mục, nhưng cả 3 là **1 con số cũ duy nhất (`:878` thay vì `:879`) nhắc lại ở 3 chỗ** — comment `handSession.ts:434`, roadmap `:15`, range rAF trong doc V36 §2.3 (`:2767–2780`, đọc lại phiên này vẫn còn ở `INTL_VONG36_KT02_S4.md:48`) — không phải 3 địa chỉ code chết khác nhau sau refactor, và cả 3 đã được ghi lại đầy đủ trong mục doc có tên của V38. **Kẽ hở chữ (để Điều hành xem xét):** chữ trigger (b) hiện không phân biệt "3 lần nhắc của 1 số cũ" với "3 địa chỉ chết khác nhau" — nên làm rõ là đếm theo **địa chỉ chết phân biệt / nguyên nhân gốc**, tránh phiên sau đếm số lần nhắc.
- **(c) Không kèm mục doc có tên:** doc V38 tồn tại và đầy đủ (§0–§7), đã kiểm bằng script V38 §4 (pass).
- **Các tham chiếu cũ còn sót (đã ghi nhận ở doc V38 §5, cố ý chưa sửa — không phải phát hiện mới):** roadmap `:15` vẫn viết `` `stepHandDrop` (`handSession.ts:878`) ``; comment `handSession.ts:434` vẫn viết `:878` — chỗ này **bị khóa cặp** với script V37 §6 (`verify-vong37-doc-s18.ts:308–309` assert chuỗi `'stepHandDrop (handSession.ts:878)'`, script V37 vừa chạy lại 46 PASSED ở phiên này): sửa comment mà không sửa script sẽ làm battery fail — vòng nào chạm script V37 thì sửa cả hai cùng lúc, theo quy tắc doc V38 §5. Header roadmap đã cập nhật đúng số hậu-V38 (`:3–4`: Vòng 1–38, battery 74/74, chunk 1.001.898 B — đọc lại phiên này; các tham chiếu `:202` hàng G8, §5 GĐ5 `:421`, `commit-slot` `:431` trong doc V38 §3.4 kiểm lại đều khớp).
- **Mức:** ghi chú (không kéo vòng doc; chỉ đề xuất làm rõ chữ trigger (b)).

#### KT-09-G-3 — Script V38 tuân thủ quy tắc harness mới (Phiên 08 §1.3.4), với 2 lưu ý nhỏ

- **Tuân thủ:** đã đọc toàn văn `scripts/verify-vong38-wf15.ts`. §3 assert sub-run (`verify-i18n`, V34, V35, V37) bằng **exit 0 + FAILED == 0** — `execSync` throw khi exit ≠ 0 → fail; số PASSED tuyệt đối chỉ dùng cho chính các check của V38 (§1/§2/§4, tổng 55). Chạy lại phiên này: **55 PASSED, 0 FAILED**. §4 khóa doc V38 + đính chính doc V37 đều pass.
- **Lưu ý 1 — cách parse FAILED:** §3 lấy match **cuối cùng** của `/(\d+) FAILED/` trong stdout sub-run. Đúng với cả 4 sub-run hiện tại (dòng tổng kết in cuối), nhưng sẽ cho kết quả sai nếu một sub-run tương lai in thêm dòng chứa "N FAILED" sau dòng tổng kết, hoặc in tổng kết theo định dạng khác (khi đó `f = -1` → fail giả). Đây là điểm giòn còn lại duy nhất trong script mới — chấp nhận được, ghi nhận để vòng nào chạm §3 thì parse theo dòng tổng kết có neo (vd. `/(\d+) PASSED, (\d+) FAILED/` ở dòng cuối).
- **Lưu ý 2 — tripwire "giấy quỳ":** check §2 assert `reasonVi` solver mẫu **vẫn chứa** "giấy quỳ" (pass khi chuỗi xấu còn đó). Đây là tripwire có chủ ý, đã được doc V38 §2 ghi rõ ("nếu vòng solver sau sửa chuỗi này thì check này fail và doc V38 §2 phải cập nhật") — không phải bug, nhưng vòng solver sau (xem KT-09-S-2) phải nhớ chuyển nó thành assert phủ định thay vì xóa lặng.
- **Mức:** ghi chú.

#### KT-09-G-4 — KT-02 + S-4 vẫn ĐÓNG ở tầng logic (kiểm lại các điểm chạm V36)

- **Bằng chứng (đọc code phiên này, V38 không chạm `handSession.ts` nên không thể dời):** KT-02a — `delete nextDrops[target.instanceId]` ở `:615` (comment ở `:611–613`), kèm giải thích "vòng rơi ma không được commit/dock/commit-slot sau lúc cầm lại"; KT-02b — guard `if (state.grab?.instanceId === instanceId)` ở `:891–898` (comment `:888–890`), kết thúc drop lặng lẽ trước mọi commit; S-4 — cờ `shelfSlotFlipped` ở `:131` (khai báo), `:512` (khởi tạo `false`), `:1006` (cập nhật `|| shelfLanding`); `shelfLanding` `:980–985` (xem KT-09-S-3 mục 4 về lệch 1 dòng trong biên bản Phiên 08). Script V36 chạy lại phiên này: **77 PASSED, 0 FAILED**.
- **Còn lại:** kiểm bằng tay thật (D-41/D-42/D-31 mở rộng) — không phải việc local.
- **Mức:** ghi chú.

#### KT-09-G-5 — KT-04 + KT-05 vẫn còn nguyên (a)+(b); khoản (c) đã bỏ là đúng đối với panel; phương án panel-local khả thi (với 1 đính chính về "debounce")

- **(a)+(b) còn nguyên:** grep `role="status"|aria-live` trong `HandCameraPanel.tsx` = **0 trúng** — panel vẫn không có live region; trạng thái tay không được thông báo cho screen reader. Live region sẵn có ở viewport (`LabViewport3D.tsx:12370` `aria-live="polite"`, debounce 500 ms qua `announceSceneEvent` `:3040–3058` — đọc lại, đúng) và toast `role="status"` (`:13355`, xem KT-09-S-3 mục 3) đều không nhận sự kiện tay rời rạc — kết luận Phiên 08 còn đúng.
- **Khoản (c) đã bỏ là đúng đối với panel:** quy tắc toàn cục `src/index.css:36–39` (`:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }`, ngoài mọi `@layer` — `@layer base` bắt đầu ở `:59`, `@import "tailwindcss"` ở `:1`) còn nguyên; `main.tsx:3` import `./index.css` còn nguyên; grep `outline: none` trong `*.css` = **0**; grep `outline:` trong `*.tsx`/`*.ts` (trừ `outline-none`) = **0** (không có inline style tắt outline). 3 nút panel (hiệu chuẩn + 2 nút liên quan) không dùng `outline-none` — luận điểm cascade-layer (unlayered thắng utility trong `@layer utilities` của Tailwind v4) về lý thuyết đứng, nhưng **vẫn chưa kiểm bằng trình duyệt thật** — kiểm tra computed-style vẫn là việc mở cho vòng gộp (xem KT-09-S-1 về 5 điểm cần kiểm).
- **Phương án panel-local khả thi:** `<p>` status thật ở **`:1085`** (`<p className="mt-2 …">{status}</p>`, render vô điều kiện khi panel mount); `status` là state (`:177`, khởi tạo `'Đang nạp mô hình nhận diện tay…'` — chuỗi hardcode tiếng Việt này cũng là 1 trong 9 chuỗi của KT-04); mọi đường `setStatus` đều qua cổng dedup `s !== st.lastStatus` (vd. `:820–838` trong vòng xử lý khung hình — "Chỉ setStatus khi chuỗi đổi (tránh setState mỗi khung hình)"); miền giá trị là tập hữu hạn key `layout.hand*` (`handHolding`/`handHover`/`handZooming`/`handRotating`/`handTwoHandGrab`/`handAnchor`/`handLost`/`handNoHand`…). Thêm `role="status"` + `aria-live="polite"` lên chính `<p>` `:1085` là thay đổi 1 dòng thuộc tính, không cần plumbing App → LabViewport3D (panel mount ở `App.tsx:6697` dạng `lazy`, props chỉ 2 hàm — interface thật `:168–171`, xem KT-09-S-3 mục 1). Đính chính: không có "debounce đã có sẵn" trong panel (xem KT-09-S-3 mục 2) — nhưng cũng không cần thêm debounce vì dedup + miền hữu hạn đã chặn spam thông báo.
- **Mức:** ghi chú (xác nhận phương án Phiên 08, kèm 2 đính chính đã tách ra KT-09-S-1/S-3).

#### KT-09-G-6 — `reasonVi` / `phClassificationVi` của solver hiện không có consumer hiển thị nào — nhãn sai ở KT-09-S-2 đang tiềm ẩn, chưa lộ ra UI

- **Bằng chứng (grep toàn `src/` phiên này):** `DeviceControlEngine.ts` chứa **0** lần `reasonVi` (đúng như script V38 §2 assert); `evaluateOutputs` (`:69–80`) spread `solverRes.derived` (gồm cả `reasonVi`, `phClassificationVi` — `ChemicalSolutionSolver.ts:295–309`) vào outputs, nhưng consumer duy nhất `DeviceControlInspector.tsx:134–141` chỉ render các key trong `profile.outputs` + `scientificOutputs.fsmState` (`:230`, `:450–452`) — không key nào là `reasonVi`/`phClassificationVi`; grep `phClassificationVi` ngoài solver = **0 trúng**; mọi dòng `.reasonVi` còn lại trong `src/` đều là guard/circuit (`evalResult.reasonVi` trong LabViewport3D, `wiredState.reasonVi` ở `App.tsx:1936` / `AssemblySystem.ts:1813`, xapi/grader đọc payload guard) — không dòng nào đọc `derived.reasonVi` của solver; `evaluateScientificResult` không có caller nào ngoài class. `reasonVi` solver cũng không xuất hiện trong module PHM HTML (script V38 §2 assert `"giấy quỳ" = 0` ở đó — pass).
- **Hệ quả:** khẳng định "chuỗi solver không hiện trong luồng WF-15" của doc V38 §2 là đúng và còn đúng rộng hơn — không có luồng hiển thị nào đọc các trường giải trình của solver. Vòng solver sau có thể sửa thoải mái mà không sợ vỡ UI, chỉ cần cập nhật tripwire (KT-09-G-3).
- **Mức:** ghi chú.

#### KT-09-G-7 — i18n đồng bộ sau V38; khoảng trống `hintEn` hệ thống vẫn còn (ngoài phạm vi V38)

- **Đồng bộ:** key mới `phCh3cooh` có ở cả `vi.ts:1609` (`'Axit CH₃COOH 0,1 M (pH 2,90)'`) và `en.ts:1604` (`'Acetic acid CH₃COOH 0.1 M (pH 2.90)'`); key cũ `phHcl` đã xóa hết chỗ dùng (grep = 0, xem KT-09-G-1). `verify-i18n` chạy lại: **260 PASSED, 0 FAILED, 1 SKIPPED** (N10).
- **Còn nguyên:** grep `hintEn` trong `ExperimentWorkflows.ts` = **0** (CM-08-G-4) — mọi hint guard chỉ có `hintVi`. Đây là khoảng trống i18n hệ thống, Phiên 08 đã quyết không mở vòng riêng; ghi nhận lại để vòng KT-04 (9 chuỗi hardcode) khỏi tưởng i18n đã xong khi chỉ sửa panel.
- **Mức:** ghi chú.

#### KT-09-G-8 — Kiến trúc (spot-check): App.tsx vẫn nói chuyện với engine nặng qua lazy/event, chunk còn dư 4,45%

- **Bằng chứng:** `LabViewport3D` được `lazy()` ở `App.tsx:56–57` cùng loạt panel nặng (`:34–103`); comment `:130` ghi `HandTrackingController` ra khỏi chunk chính; grep `from 'three'` / `mediapipe` trong `App.tsx` = 0 trúng. `App.tsx` import trực tiếp `handSession`/`handMath` (`:162–182`) — nhưng đó là module trạng thái/thuật toán thuần (reducer + toán tay), không phải engine nặng (three/MediaPipe); comment `:2499` ghi rõ "Mọi quyết định nằm trong `handSession.ts`". Không phát hiện App chạm trực tiếp engine nặng trong spot-check này.
- **Hiệu năng:** chunk chính **1.001.898 B** (dư 46.678 B so với trần 1.048.576 B); build 3,34 s. FPS / độ trễ tay→vật: **chưa đo** (không có đo mới trong phiên này; vẫn thuộc bảng "chưa đo" — D-23–D-28 và các mục liên quan).
- **Mức:** ghi chú.

#### KT-09-G-9 — Các tham chiếu `:878` cũ còn sót là có chủ ý, đã ghi sổ ở doc V38 §5 — không phải phát hiện mới

- Xem KT-09-G-2: roadmap `:15`, comment `handSession.ts:434`, doc V36 §2.3. Cả 3 đều là 1 số cũ, đã ghi lại; riêng `handSession.ts:434` bị khóa cặp với script V37 §6. Không hành động ở phiên này.
- **Mức:** ghi chú.

#### KT-09-G-10 — Giới hạn của phiên này: không chạy lại toàn bộ battery

- Phiên này chạy tsc + build + V38 + i18n + 6 script vòng gần nhất (V32–V37), tổng cộng 8 lượt chạy, tất cả exit 0. **Không** chạy lại toàn bộ 74 script; số battery 74/74 lấy từ kiểm chứng của parent lúc giao V38. Không có cơ sở để tuyên bố battery toàn cục trong phiên này ngoài việc trích lại số đó + 8 lượt chạy lại đã xanh.
- **Mức:** ghi chú (giới hạn phương pháp, ghi rõ để Điều hành khỏi trích sai).

---

## 2. Chỉ mình thấy (không có trong biên bản Phiên 08 — kiểm bằng code thật phiên này)

1. **Chỗ `outline-none` thứ 4 không có chỉ báo thay thế** — `NeuralDeviceNetworkModal.tsx:1979` (`<select>` lọc lớp): Phiên 08 đếm 3 chỗ, bỏ lọt chỗ này; cộng thêm `StudentGuidedStepPanel.tsx:236` chỉ có thay thế ở dark mode (xem KT-09-S-1).
2. **Props panel trích sai dòng** — Phiên 08 viết `:74–79`, thật ra là import; interface `Props` ở `:168–171` (xem KT-09-S-3).
3. **"Debounce đã có sẵn" trong panel là sai** — `HandCameraPanel.tsx` không có `debounce`/`setTimeout` nào; cái có sẵn là dedup theo chuỗi `lastStatus`. Kết luận phương án panel-local vẫn đứng, lý do phải sửa (xem KT-09-S-3, KT-09-G-5).
4. **Toast `role="status"` ở `:13355`, không phải `:13356`** — lệch 1 dòng trong biên bản Phiên 08 (xem KT-09-S-3).
5. **Cơ chế gốc của nhãn `acid_strong` cho CH₃COOH** — switch phân loại chỉ theo pH (`ChemicalSolutionSolver.ts:221–233`), không theo `sampleKind`; và `phClassificationVi` có **0 consumer** ngoài solver — nhãn sai đang tiềm ẩn, chưa lộ (xem KT-09-S-2, KT-09-G-6).
6. **Script V38 §3 parse FAILED bằng match cuối** — đúng với 4 sub-run hiện tại nhưng giòn nếu định dạng tổng kết đổi (xem KT-09-G-3).
7. **Kẽ hở chữ trigger (b)** — không phân biệt "3 lần nhắc của 1 số cũ" với "3 địa chỉ chết phân biệt" (xem KT-09-G-2).

---

## 3. Kết luận kỹ thuật cho Điều hành

- **V38 đạt, không hồi quy:** code đổi đúng 12 mục / 14 dòng / 5 file, grep khớp tuyệt đối; tsc 0, build 0, chunk 1.001.898 B, V38 55/0, i18n 260/0/1, V32–V37 chạy lại đều xanh.
- **Trigger kéo vòng doc: KHÔNG kích hoạt** (0 địa chỉ chuẩn bị dời; 3 mục §5 doc V38 là 1 số cũ nhắc lại, đã ghi sổ; doc V38 đầy đủ).
- **KT-02 + S-4 vẫn đóng ở tầng logic; KT-04 + KT-05 vẫn mở (a)+(b), phương án panel-local khả thi** (cần đính chính 4 trích dẫn + đếm outline-none trước khi giao vòng gộp).
- **0 phát hiện mức nghiêm trọng.** 3 nên sửa (KT-09-S-1 đếm outline-none, KT-09-S-2 nhãn solver, KT-09-S-3 đính chính trích dẫn Phiên 08) — cả 3 đều không chặn V39 (vòng dọn chữ WF-04 đã chốt): S-1/S-3 là đính chính hồ sơ đi kèm biên bản Phiên 09; S-2 đã xếp vào vòng solver sau.
- **Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)"** — còn backlog V39–V43 + các vòng sau (WF-11, WF-01 b.1, KT-04+KT-05, rubric C-20 kèm ràng buộc S-17, nhóm guard, S-9/S-10, N-5b, cử chỉ kệ, mô hình nhiệt) và bảng "chưa đo" vẫn 0 mục đã đo; riêng về kỹ thuật, checkpoint tsc/build/script/chunk trong phạm vi đã chạy đều xanh.

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 09, 2026-11-27. Chỉ đọc + chạy kiểm định; không sửa code/script/doc sản phẩm, không git/push/merge.
