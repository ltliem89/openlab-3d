# BÁO CÁO KỸ THUẬT — HỘI ĐỒNG AI CẢI TIẾN OPENLAB 3D, PHIÊN 11

**Ngày:** 2026-11-28 · **Vai:** AI Kỹ thuật · **Ngôn ngữ:** tiếng Việt

**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử
`~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–40 + Iron Man GĐ1–GĐ5,
local only, chưa đẩy GitHub; web vẫn Batch 1 + Vòng 1–5 (PR #7 đã merge).
Vòng 40 (N-2) đã được parent kiểm chứng độc lập 01:18–01:29 ngày 2026-11-28:
script V40 78 PASSED / 0 FAILED / 0 SKIPPED, tsc 0, build 0, chunk chính
1.002.088 B, battery 76/76 script exit 0, i18n 260/0/1, V15 58/0, V39 62/0,
V34 89/0. Doc V40 `docs/implementation/INTL_VONG40_N2.md` và biên bản Phiên 10
`docs/implementation/hoi-dong/PHIEN_10/05-dieu-hanh-quyet-dinh.md` đã đọc
toàn văn. Nhiệm vụ rà lại sau V40, quyết Vòng 41 (theo điều lệ §1.3: chỉ đọc
và đánh giá — không sửa code sản phẩm, không sửa script, không git/push/merge,
không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`).

## 0. Tổng số phát hiện

| Mức | Số lượng |
|---|---|
| Nghiêm trọng (mới) | **0** |
| Nên sửa | **3** (KT-11-S-1, KT-11-S-2, KT-11-S-3) |
| Ghi chú | **7** (KT-11-G-1 … KT-11-G-7) |

Không có nghiêm trọng mới ở tầng logic. Hai nghiêm trọng kế thừa vẫn MỞ và
không có bằng chứng mới trong phiên này: **S-17** (grader tính 0 điểm cho bước
không bao giờ pass được — WF-04 b.1) và **UD-N-1** (code Vòng 6–40 chưa lên
web — quyết merge/deploy thuộc về user). Cả hai đều không giải quyết được bằng
vòng code local tiếp theo mà không cần người khác quyết.

## 1. Kiểm định chạy lại thật trong phiên này

### 1.1 Phương pháp chạy battery (bài học Phiên 08/09/10)

- Mỗi script chạy **riêng bằng `npx tsx scripts/<file>.ts`**, exit code bắt
  **trực tiếp từ lệnh đó** (`ec=$?` ngay sau lệnh, không qua pipeline —
  `$?` sau pipeline trả exit của lệnh cuối pipeline, luôn 0).
- Không assert số PASSED tuyệt đối của script con; chỉ assert exit 0 +
  FAILED == 0 theo dòng tổng kết có neo (quy tắc KT-09-G-3: parse
  `/(\d+) PASSED, (\d+) FAILED/` lấy match cuối; riêng script V15 dùng định
  dạng cũ `"N PASS, N FAIL"` nên parse thêm neo đó).
- Battery chạy bằng vòng lặp shell ghi 1 dòng/script
  (`<exit> <file>`) vào `/tmp/kt11-battery.log`, tổng kết cuối
  `TOTAL n=<n> ok=<ok> bad=<bad>`.

### 1.2 Kết quả

| Kiểm tra | Kết quả chạy lại trong phiên này |
|---|---|
| `npx tsc --noEmit` | **exit 0** |
| `npm run build` | **exit 0** (3,93 s); chunk chính `dist/assets/index-Ck4EJOlS.js` = **1.002.088 B** — bằng đúng số parent kiểm chứng |
| Script V40 `scripts/verify-vong40-n2.ts` | **78 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 |
| `verify-i18n` | **260 PASSED, 0 FAILED, 1 SKIPPED**, exit 0 |
| V15 `verify-vong15-data-policy.ts` | **58 PASS, 0 FAIL**, exit 0 |
| V39 `verify-vong39-wf04-chu.ts` | **62 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 |
| V34 `verify-vong34-wf04-honest.ts` | **89 PASSED, 0 FAILED**, exit 0 |
| Battery toàn bộ `scripts/verify-*.ts` | **76 script: 74 exit 0, 2 exit 1** (chạy ~17 phút, log `/tmp/kt11-battery.log`). 2 script fail đều là **lỗi harness, không phải hồi quy code V40** — xem §1.3 |

Tất cả các số trên (trừ battery — xem §1.3) khớp đúng số parent kiểm chứng
01:18–01:29. Không có hồi quy code sản phẩm đo được ở tầng kiểm định.

### 1.3 Hai script fail trong battery — phân tích (cả hai đều là harness, không phải code V40)

**1. `scripts/verify-vong40-n2.ts` — exit 1, chỉ fail 1 check:**
`❌ FAIL: hoi-dong/ giữ nguyên 31 điểm "(V40)" lịch sử (không sửa) — đếm
được 41`. 77/78 check còn lại pass. Đây chính là KT-11-S-1 đã dự đoán ở
§2 (xem chi tiết tại đó): lúc chạy lại V40 riêng đầu phiên, đếm = 31 nên
pass 78/0; tới lúc battery chạy tới script này, các báo cáo Phiên 11
đang viết đã đẩy đếm lên 41; đếm lại sau đó còn tiếp tục tăng (57 lúc
viết xong báo cáo này) vì các báo cáo Phiên 11 vẫn đang được viết — con
số không bao giờ đứng yên trong lúc phiên chạy. Check này đếm cả báo cáo của
phiên đang chạy nên **không thể xanh ổn định** — false FAIL, không phản
ánh chất lượng code V40.

**2. `scripts/verify-standard-equipment-module.ts` — exit 1, fail cổng
hiệu năng HYD-0001 (KT-11-S-3, xem chi tiết dưới):**
`[✗ FAIL] GATE-G6_PERFORMANCE-OL3D-EQP-HYD-0001 | FAIL: 5112 tam giác ·
Build 45.73 ms · Update 0.02 ms` và cổng tổng thể `Overall Status:
PARTIAL`. Ngưỡng thật ở `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1803`:
pass khi `measuredTriangleCount <= 25000 && buildTimeMs <= 45 &&
updateTimeMs <= 8`. Lần chạy lại riêng ngay sau đó: **exit 0, toàn bộ
PASS** — cùng 5112 tam giác, Build chỉ **4,41 ms** (Update 0,01 ms).
Kết luận: fail do **đo wall-clock dưới tải** (battery chạy 76 script liên
tiếp trên cell CPU chia sẻ 1,5 core; lần đo 45,73 ms chỉ vượt ngưỡng
45 ms có **0,73 ms**), không phải do code đổi — số tam giác giống hệt
nhau, V40 không chạm đường dựng equipment nào. Đây là cổng kiểm định
nhạy thời gian có từ trước, không phải hồi quy V40.

**Lưu ý về chunk:** build vẫn in cảnh báo chunks > 500 kB sau minify
(`three-*` 825,76 kB, `LabViewport3D-*` 403,80 kB, `katex-*` 259,11 kB) —
cảnh báo có từ trước, không phải do V40 (V40 chỉ +190 B vào chunk chính).
Xem KT-11-G-2.

## 2. V40 code — kiểm lại hành vi đồng ý camera

### Kết quả chung: ĐÚNG ở tầng hành vi kiểm được ở local

- `src/packaging/cameraConsent.ts` (117 dòng — khớp doc V40 "71 → 117 dòng"):
  `hasCameraConsent` chỉ công nhận cờ có `v === 1` + `consentedAt` là ngày
  hợp lệ + `parentConfirmed === true` (:43–54); `recordCameraConsent`
  trả `false`, không ghi gì khi `opts.parentConfirmed` falsy (:67–69) —
  cờ cũ trước V40 (không có trường này) không được công nhận, hỏi lại;
  `clearLegacyCameraConsent` chỉ `removeItem` cùng key (:91).
- `src/components/modals/PrivacyPolicyModal.tsx`: checkbox chỉ render ở
  variant `consent` (:95–107) với key `privacy.parentConfirmLabel`; nút
  "Tôi đồng ý" `disabled={!parentConfirmed}` (:123) và handler chặn thêm
  `parentConfirmed && onConsent?.(true)` (:123); checkbox reset mỗi lần mở
  qua `useEffect` theo `isOpen` (:44–47). Nút "Không đồng ý" gọi
  `onConsent?.(false)` (:115) — không ghi cờ. Nút X đóng modal gọi
  `onClose`, không gọi `onConsent` — không ghi cờ.
- `src/App.tsx`: cổng bật camera kiểm tra cờ theo phiên
  `hasCameraConsent(window.sessionStorage)` (:6584) **sau** công tắc giáo
  viên (:6577); chỉ khi có cờ mới `setIsHandCameraEnabled(true)` (:6589).
  `onConsent` (:6742–6755): đồng ý → `recordCameraConsent(
  window.sessionStorage, { parentConfirmed: true })` (:6751) +
  `clearLegacyCameraConsent(window.localStorage)` (:6752) — đúng
  `App.tsx:6751–6752` như nhiệm vụ ghi.
- **Không còn đường nào đọc/ghi cờ đồng ý ở localStorage:**
  grep `CAMERA_CONSENT_KEY` / `ol3d_camera_consent_v1` trong `src/` chỉ còn
  comment + 3 hàm thuần trong `cameraConsent.ts`; grep kết hợp với
  `localStorage` = 0 trúng. Hai điểm dùng `localStorage` còn lại đều là
  **công tắc giáo viên** (`isTeacherCameraDisabledFlag` :325,
  `setTeacherCameraDisabled` :6598) — đúng thiết kế, không phải cờ đồng ý.
- **Không có đường nào bấm đồng ý mà không qua checkbox:** chỉ có một
  `onConsent` thật duy nhất (App.tsx:6742); `setIsHandCameraEnabled(true)`
  chỉ xuất hiện ở 2 chỗ trong `src/` — :6589 (sau khi cổng đồng ý đã
  pass) và :6753 (trong handler `onConsent` sau modal). `PrivacyPolicyModal`
  chỉ được dùng ở App.tsx:6738 (lazy-load :143–146). Không có đường tắt nào.
- **Công tắc giáo viên không bị đổi hành vi:** vẫn đọc/ghi
  `ol3d_teacher_camera_disabled_v1` ở `window.localStorage` trên máy giáo
  viên (:324–325, :6598), vẫn chặn trước cổng đồng ý (:6577), vẫn tắt camera
  đang bật khi bật công tắc (:6599–6605). Giới hạn đã biết giữ nguyên (chỉ
  khóa máy giáo viên, không phải chính sách phía máy chủ).
- i18n: `privacy.parentConfirmLabel` có ở cả `vi.ts:1301` và `en.ts:1295`;
  bản vi "Tôi là cha/mẹ/người giám hộ của học sinh và đồng ý cho em dùng
  camera để nhận diện bàn tay."; bản en "I am the parent/guardian of the
  student and I consent to camera use for hand recognition." — không lẫn
  ký tự tiếng Việt ở bản en (script V40 §4 + V15 khóa, chạy xanh).

### KT-11-S-1 — Check "hoi-dong/ giữ nguyên 31 điểm (V40)" trong script V40 §6 giòn theo thời gian, sẽ FAIL ở lần chạy lại sau Phiên 11

- **Vị trí:** `scripts/verify-vong40-n2.ts` §6 (check grep
  `(V40)` trong `docs/implementation/hoi-dong`, assert `n === 31`).
- **Hành vi hiện tại:** tại thời điểm V40 xong và tại lần chạy lại V40 riêng
  đầu phiên này, check pass (78/0). Nhưng đếm lại **sau đó** trong cùng phiên:
  `grep -rn --include='*.md' '(V40)' docs/implementation/hoi-dong | wc -l`
  = **35**, rồi **41 lúc battery chạy tới script này** (con số đóng băng
  trong log battery — bằng chứng chính), rồi tiếp tục tăng sau đó vì các
  báo cáo Phiên 11 vẫn đang được viết (57 lúc viết xong báo cáo này,
  gồm 6 dòng "(V40)" trong chính báo cáo này). Các dòng
  chênh đều là các báo cáo **Phiên 11 đang viết trong phiên này** —
  `PHIEN_11/01-tong-quan.md` 13 dòng, `02-chuyen-mon.md` 3 dòng (:107,
  :151, :218), `03-ky-thuat.md` (báo cáo này) 6 dòng, `04-ung-dung.md`
  1 dòng (:95) — đều là trích dẫn "(V40)" đúng nội dung (vd. comment
  `ExperimentWorkflows.ts:575` "(V40)" còn đó để V41 sửa), không phải
  drift do V40 gây ra. **Đã xác nhận bằng thực nghiệm trong phiên này:
  script V40 exit 1 trong battery (§1.3) chỉ vì check này**, 77/78 check
  còn lại pass.
- **Hành vi đúng:** một check khóa "không sửa biên bản lịch sử" chỉ nên đếm
  các file đã tồn tại lúc V40 xong (Phiên 04–10), hoặc assert theo danh
  sách file neo, không đếm toàn bộ thư mục `hoi-dong/` vốn còn nhận thêm
  báo cáo phiên sau. Nếu không, **mọi lần chạy lại battery sau Phiên 11
  đều fail script V40 ở đúng check này** (false FAIL), làm mất ý nghĩa
  "battery xanh" — đúng lỗi harness giòn mà KT-08-S-1 / KT-09-G-3 đã cảnh
  báo.
- **Đề xuất sửa:** khi vòng nào chạm script V40 (hoặc vòng doc gần nhất),
  đổi check thành đếm chỉ trong `PHIEN_04` … `PHIEN_10` (31 điểm), hoặc
  nới thành `n >= 31` kèm assert "không có file Phiên ≤ 10 nào đổi số
  dòng". Không sửa số 31 thành 35 (35 gồm cả báo cáo Phiên 11 chưa xong,
  sẽ còn đổi).
- **Mức:** nên sửa (harness, không phải code sản phẩm; nhưng làm sai lệch
  kết quả battery — cần sửa trước khi battery được dùng làm căn cứ chốt
  vòng sau).

### KT-11-S-2 — App.tsx:6751 hardcode `{ parentConfirmed: true }`: lớp phòng thủ thứ 2 ở module không bao giờ nhận `false` từ call site thật

- **Vị trí:** `src/App.tsx:6751` (call site duy nhất của
  `recordCameraConsent` ngoài script); `src/components/modals/PrivacyPolicyModal.tsx:26,123`
  (chữ ký `onConsent?: (agreed: boolean) => void`).
- **Hành vi hiện tại:** modal chặn đúng ở tầng UI (nút bị khóa + handler
  `parentConfirmed && onConsent?.(true)`), nhưng `onConsent` chỉ truyền
  `agreed: boolean` — App **không nhận được** trạng thái checkbox thật mà
  tự khẳng định `{ parentConfirmed: true }`. Nhánh `return false` của
  `recordCameraConsent` (đã test kỹ trong script V40 §1 / V15) **không bao
  giờ tới được từ đường chạy thật**. "Phòng thủ 2 lớp" như doc V40 §2 mô
  tả hôm nay thực chất là 1 lớp hiệu lực (UI modal) + 1 lớp tiềm ẩn
  (module, chỉ có tác dụng nếu có caller tương lai truyền `false`).
  Hành vi hôm nay vẫn đúng (không có đường bypass — xem §2 trên), nhưng
  hợp đồng giữa modal và App là hợp đồng ngầm: nếu một caller tương lai
  (hoặc một variant modal khác) gọi `onConsent(true)` mà không qua
  checkbox, App vẫn ghi cờ.
- **Hành vi đúng:** giá trị `parentConfirmed` phải chảy từ modal sang App
  thay vì App tự khẳng định: đổi chữ ký thành
  `onConsent?: (agreed: boolean, parentConfirmed?: boolean) => void`,
  modal gọi `onConsent(true, parentConfirmed)`, App ghi
  `recordCameraConsent(window.sessionStorage, { parentConfirmed:
  parentConfirmed === true })` và chỉ bật camera khi hàm trả `true`.
- **Đề xuất sửa:** gộp vào vòng code gần nhất chạm dây nối đồng ý
  (không mở vòng riêng; không phải V41 — V41 chạm WF-05). Cập nhật đồng
  thời 2 check tĩnh khóa chuỗi này trong script V40 §2 và V15 (:175) sang
  chuỗi mới (KT-08-S-1).
- **Mức:** nên sửa.

### KT-11-S-3 — Cổng hiệu năng G6 (`buildTimeMs <= 45`) nhạy wall-clock: fail do tải máy, chênh ngưỡng chỉ 0,73 ms

- **Vị trí:** `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1803`
  (điều kiện pass cổng G6); script `scripts/verify-standard-equipment-module.ts`
  (đo bằng `performance.now()` tại :1654–1662, không warm-up, đo 1 lần).
- **Hành vi hiện tại:** trong battery phiên này, HYD-0001 đo Build
  **45,73 ms** → FAIL (ngưỡng 45 ms), kéo cổng tổng thể thành PARTIAL,
  script exit 1. Chạy lại riêng ngay sau đó: Build **4,41 ms** → PASS,
  exit 0. Số tam giác giống hệt nhau (5112, ngưỡng 25000), Update
  0,02 ms → 0,01 ms (ngưỡng 8 ms). Lần fail vượt ngưỡng có **0,73 ms** —
  đúng kiểu nhiễu wall-clock khi battery chạy 76 script liên tiếp trên
  cell CPU chia sẻ (1,5 core), lần đo đầu / JIT lạnh.
- **Hành vi đúng:** cổng hiệu năng không nên fail vì nhiễu đo dưới tải:
  warm-up 1 lần trước khi đo, hoặc đo trung bình 3 lần, hoặc nới ngưỡng
  Build (vd. 45 → 100 ms) kèm ghi rõ ngưỡng là ngưỡng chống hồi quy thô
  chứ không phải SLA, hoặc hạ mức cổng này thành cảnh báo thay vì FAIL
  cứng. Phương án nào cũng phải giữ khả năng bắt hồi quy thật (vd. tăng
  tam giác vượt 25000 hay Build tăng gấp nhiều lần).
- **Đề xuất sửa:** vòng nào chạm `HtmlEquipmentModuleRegistry` hoặc
  script equipment thì sửa cùng lúc (không mở vòng riêng; không phải
  V41). Ghi chú: parent kiểm chứng V40 được battery 76/76 — cổng này
  thường pass, chỉ fail khi máy tải nặng; không phải hồi quy V40 và
  không chặn quyết V41.
- **Mức:** nên sửa (harness).

### Ghi chú V40 (không phải lỗi)

- **KT-11-G-1 — `recordCameraConsent` trả về bị App bỏ qua + lỗ hổng đổi học sinh cùng tab (đã biết, đã ghi trong doc V40):**
  App.tsx:6751 không kiểm giá trị trả về; nếu `sessionStorage.setItem`
  ném lỗi (chế độ ẩn danh/chặn storage hiếm gặp), camera vẫn bật trong
  phiên hiện tại dù cờ không được ghi — lần bật sau hỏi lại, không phải
  bypass đồng ý (người dùng đã tick checkbox + bấm đồng ý ở modal).
  Tương tự, đổi học sinh **trong cùng tab không đóng tab** thì cờ phiên
  vẫn còn — doc V40 §2 A1 đã ghi rõ giới hạn này ("đóng tab là hỏi lại").
  Cả hai đều thuộc phần N-2-approval / quy trình nhà trường, không sửa ở
  local. Khi sửa KT-11-S-2 thì kiểm luôn giá trị trả về (chỉ bật camera
  khi ghi cờ thành công) — cùng một lần chạm.
- Doc V40 §1 bảng đếm dòng chạm: kiểm được phần đếm được mà không cần git
  (không có git trong bản sao — không kiểm diff): `cameraConsent.ts` nay
  117 dòng (khớp "71 → 117 dòng"); import cameraConsent ở App.tsx đúng
  6 dòng (:155–160) như doc V40 §8(2) mô tả. Các số dòng chạm còn lại
  (25 dòng modal, 9 dòng App, 36 dòng script V15, 5 dòng script V39) ghi
  nhận theo doc, không kiểm độc lập được bằng diff — không phát hiện mâu
  thuẫn nội dung nào khi đọc code hiện tại.

## 3. Ba lỗi lúc kiểm chứng trong doc V40 §8 — kiểm lại từng lỗi

### (1) Check function script V40 sai thứ tự tham số ở lần chạy đầu — ĐÃ SỬA THẬT

Đọc toàn văn `scripts/verify-vong40-n2.ts`: hàm `check(ok: boolean,
name: string, extra = '')` (:64–73) đúng quy ước `(cond, msg)`; mọi lời
gọi §1–§6 đều truyền boolean trước, chuỗi sau. Không còn check pass rỗng
dạng "PASS: true" — chạy lại trong phiên này: **78 PASSED, 0 FAILED,
0 SKIPPED**, exit 0 (khớp số parent). Không còn lỗi.

### (2) Thêm import ở App.tsx lệch +1 dòng địa chỉ chuẩn — ĐÃ SỬA THẬT

- `case 'commit-slot':` vẫn ở **App.tsx:2709** (lời gọi
  `commitHandSlot` :2710); reconcile kệ comment **:1732**, `if` **:1733**
  — đúng bảng địa chỉ chuẩn. Import cameraConsent gộp đúng 6 dòng
  (:155–160), không lệch địa chỉ nào (kiểm toàn bộ 12 địa chỉ ở §4).
- Script V34 chạy lại trong phiên này: **89 PASSED, 0 FAILED**, exit 0.
  Không còn lỗi.

### (3) Script V15 định dạng tổng kết cũ "N PASS, N FAIL" — §7 script V40 parse thêm neo ĐÚNG, V15 chạy lại xanh

- Dòng tổng kết thật của V15 (`scripts/verify-vong15-data-policy.ts:205`):
  `` `== Vòng 15 (C) data-policy: ${passCount} PASS, ${failCount} FAIL ==` ``
  — đúng định dạng cũ, không có "PASSED/FAILED".
- Neo phụ trong script V40 §7 (`/(\d+) PASS, (\d+) FAIL/g`, lấy match cuối)
  khớp đúng dòng này; 4 sub-run §7 (i18n, V15, V37, V39) đều pass trong
  lần chạy V40 của phiên này.
- V15 chạy lại riêng: **58 PASS, 0 FAIL**, exit 0.

### Cập nhật script khóa theo KT-08-S-1 — ĐÃ XÁC NHẬN

- **V15:** header (:5–10) ghi rõ cập nhật V40; `recordCameraConsent` nhận
  opts `{ nowIso?, parentConfirmed }` (check :71/:80); App sessionStorage
  (:173/:175–176) + xóa cờ cũ (:177); key privacy 24 (check :131, danh
  sách :127–128 gồm `parentConfirmLabel`); check checkbox + nút bị khóa
  bằng render thật (:156–158). Chạy lại **58/0**.
- **V39:** header (:12–14) ghi V40 cập nhật 2 check GOAL.md; check
  GOAL.md "cập nhật tới Vòng 40" (:200) + check §2.3 câu cảnh báo Δt mới
  (:145–149). Chạy lại **62/0**.
- Cả hai script đều tuân thủ quy tắc harness (exit 0 + FAILED == 0 cho
  sub-run; số PASSED tuyệt đối chỉ cho chính check của mình).

## 4. Bảng địa chỉ chuẩn (doc V37 §1) — kiểm lại toàn bộ 12 địa chỉ bằng đọc code thật sau V40

| Địa chỉ chuẩn | Giá trị doc V37 §1 (+ đính chính V38/V39) | Đọc thật sau V40 | Kết quả |
|---|---|---|---|
| Reconcile kệ (`App.tsx`) | 1732–1762 (comment :1732, `if` :1733, `}` :1762) | comment :1732, `if` :1733, `};` :1761, `}` :1762 | ✅ đúng |
| `case 'commit-slot':` (`App.tsx`) | :2709 | :2709 (gọi `commitHandSlot` :2710) | ✅ đúng |
| Wrapper `commitHandSlot` (`App.tsx`) | :2560 | :2560 | ✅ đúng |
| `findNearestHandTarget` (`handSession.ts`) | :294–337 | `export function` :294, `}` đóng :337 | ✅ đúng |
| `stepHandDrop` (`handSession.ts`) | :879 | `export function stepHandDrop` :879 | ✅ đúng |
| `applySlotPatch` (`handSession.ts`) | :213 | :213 | ✅ đúng |
| `shelfLanding` (`handSession.ts`) | :980–985 | `const shelfLanding =` :980, điều kiện :981–985, `if (shelfLanding)` :986 | ✅ đúng |
| `tickHandDrop` (`App.tsx`) | :2767–2781 | `const tickHandDrop = useCallback` :2767, `}, [...]` :2781 | ✅ đúng |
| `handleHandEvent` (`App.tsx`) | :2784 | :2784 | ✅ đúng |
| `mirrorHandedness` | `handMath.ts:933`, dùng ở `HandTrackingController.ts:290` | định nghĩa :933, dùng :290 (import :23); `HandCameraPanel.tsx:38` chỉ là comment | ✅ đúng |
| `startHandDrop` | đã chết (0 trong `src/`) | grep `startHandDrop` trong `src/` = 0 trúng | ✅ đúng |
| `nearest()` | đã chết (chỉ còn comment) | chỉ còn 3 comment nhắc `nearest()` trong `handMath.ts:1450,1472,1504`, không còn định nghĩa/lời gọi | ✅ đúng |

**Trigger (a): KHÔNG kích hoạt — 0/12 địa chỉ bị dời.** V40 chỉ chạm
`cameraConsent.ts` (file riêng), `PrivacyPolicyModal.tsx` (file riêng) và
`App.tsx` ở import :155–160 (gộp đúng 6 dòng, net 0) + vùng
:6577–6755 (nằm dưới mọi địa chỉ chuẩn trong App.tsx). Không cần vòng doc
riêng sau V40 vì lý do này. (Lưu ý: `handSession.ts` nằm ở
`src/hand-tracking/handSession.ts`, không phải `src/packaging/` — các doc
cũ ghi tên file không kèm thư mục vẫn đúng vì chỉ có một file tên này.)

## 5. Chunk — dư địa cho V41–V44

- Chunk chính sau build V40 trong phiên này: **1.002.088 B** (file
  `dist/assets/index-Ck4EJOlS.js`), trần 1.048.576 B → **dư 46.488 B
  (4,43%)**; ngưỡng báo động 1.030.000 B → **dư 27.912 B**.
- V40 tăng +190 B so với V39 (1.001.898 B) — đúng số doc V40 §0/§8.
- Backlog V41–V44 theo biên bản Phiên 10 §2: V41 viết lại guard/công thức
  WF-05 b.2–b.4, V42 sửa switch phân loại solver + test khóa, V43 thêm
  1 điều kiện trong `decideRotateTarget`, V44 test runtime + toast khi
  fetch lỗi. **Không vòng nào trong 4 vòng này cần thêm dependency** theo
  đặc tả hiện tại — đều là sửa logic/test/chữ trong code đã có. Với tốc độ
  tăng gần đây (+190 B ở V40, các vòng logic trước đây tăng thấp), dư địa
  27.912 B tới ngưỡng báo động là đủ cho V41–V44 nếu không vòng nào thêm
  thư viện nặng hay asset lớn.
- **KT-11-G-2 — ghi chú (kế thừa KT-10-G-4, vẫn đúng):** quy tắc cảnh báo
  giữ nguyên — vòng nào thêm dependency phải ước lượng chunk trước; vượt
  1.030.000 B thì báo động trước khi chạm trần. Nếu V41 (thiết kế WF-05
  bước 2) đề xuất thêm thư viện (vd. thư viện mạch điện) thì phải ước
  lượng chunk trong chính file thiết kế, không đợi tới lúc build.

## 6. KT-04 + KT-05 — đếm lại outline-none + bằng chứng tĩnh cascade-layer

### 6.1 Đếm lại: vẫn đúng 17 dòng — 12 đầy đủ + 1 nửa vời + 4 không có

`grep -rn "outline-none" src/` = **17 dòng** (khớp đính chính
KT-10-S-3: 12/17, không phải 13/17 của Phiên 09 — 13+1+4=18 ≠ 17).

| Nhóm | Các điểm (đọc toàn bộ `className` đa dòng, không chỉ dòng grep) |
|---|---|
| **Đầy đủ (12):** có `focus:border-*` / `focus:ring-2` thay thế | `EquipmentPreviewPanel.tsx:579`, `NeuralDeviceNetworkModal.tsx:2094, :2201, :2228`, `ProjectStorageModals.tsx:110`, `AssetExplorerPanel.tsx:276, :354`, `BottomWorkspaceTray.tsx:360`, `DeviceControlInspector.tsx:815`, `StudentEquipmentSidebar.tsx:382, :628`, `LabViewport3D.tsx:13870` |
| **Nửa vời (1):** chỉ 1 theme có chỉ báo thay thế | `StudentGuidedStepPanel.tsx:236` — nhánh dark có `focus:border-[#41D9F5]`, nhánh light (`bg-white border-[#1D63E8]`) **không có** `focus:border` nào |
| **Không có (4):** `outline-none` trần, không `focus:*` thay thế | `LabVideoRecorderModal.tsx:552` (input sửa tên milestone), `NeuralDeviceNetworkModal.tsx:1979` (select), `LabViewport3D.tsx:13901` (input), `LabViewport3D.tsx:15415` (nút/select) |

### 6.2 Kiểm lại 5 điểm cần kiểm bằng trình duyệt thật — còn đúng cả 5

`:552 LabVideoRecorderModal`, `:1979 NeuralDeviceNetworkModal`,
`:13901 / :15415 LabViewport3D`, `:236 StudentGuidedStepPanel` — cả 5 vị
trí còn đúng số dòng sau V40 (V40 không chạm các file này). Quy tắc toàn
cục `:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }`
vẫn ở `src/index.css:36–39` (comment "chỉ báo focus nhìn thấy trên mọi
phần tử", từ Vòng 6).

### 6.3 Bằng chứng tĩnh cascade-layer trên file CSS build MỚI sau V40

File CSS build đã đổi tên + tăng kích thước sau build V40:
`dist/assets/index-DkkxAtAG.css`, **222.672 ký tự** (trước V40:
`index-DY5mffuK.css`, 222.284 ký tự — tăng 388 B). Đếm ngoặc cân bằng
bằng Python trên file mới:

| Mốc | Vị trí ký tự (file mới) | So với Phiên 10 (file cũ) |
|---|---|---|
| `@layer utilities` mở | 12339 | — |
| `@layer utilities` **đóng** | **215050** | 214662 (+388) |
| `.outline-none` | 179456 (trong utilities) | 179414 |
| `.focus\:outline-none:focus` | 207219 (trong utilities) | 206831 |
| Quy tắc `:focus-visible` toàn cục | **215652** — `:focus-visible{outline-offset:2px;outline:3px solid #38bdf8}` | 215264 (+388) |
| `.ol-skip-link:focus-visible` | 215905 | — |

Quy tắc `:focus-visible` toàn cục ở 215652 nằm **sau** điểm đóng
`@layer utilities` (215050) → unlayered, thắng mọi quy tắc trong layer
bất kể specificity — khớp luận điểm cascade-layer của Phiên 09/10, đã
kiểm lại trên bản build mới (không sao chép số cũ). Lưu ý phân biệt:
mốc `:focus-visible{` ở 207312 là utility Tailwind
`.focus-visible\:outline:focus-visible` **nằm trong** utilities, không
phải quy tắc toàn cục.

### 6.4 Kết luận KT-04+KT-05 (không đổi)

**KT-11-G-3 — ghi chú (kế thừa, nhấn mạnh): bằng chứng tĩnh chỉ là bằng
chứng tĩnh — 5 điểm vẫn CHƯA được coi là "đã đóng" cho tới khi kiểm
computed-style / bằng mắt trên trình duyệt thật ở cả 2 theme trong vòng
gộp KT-04+KT-05** (đúng như Phiên 09 §1.3.3 và Phiên 10 §1.3.5 đã kết
luận). Thêm 2 lưu ý đã ghi từ Phiên 10, vẫn đúng: `:focus-visible` chỉ
phủ focus bàn phím, không phủ click chuột — với WCAG 2.4.7 (tiêu chí về
bàn phím) thì đủ, nhưng người dùng chuột sẽ không thấy chỉ báo focus ở
4 điểm không có thay thế; và điểm :236 chỉ có chỉ báo ở theme tối, theme
sáng vẫn trông cậy hoàn toàn vào quy tắc toàn cục. Phạm vi vòng gộp
không đổi (live region cục bộ + dedup theo chuỗi đã có sẵn, không phải
debounce; 9 chuỗi KT-04; 5 điểm kiểm).

## 7. V42 từ phía code (chuẩn bị, không phải triển khai)

- **Union `sampleKind`: ở `ChemicalSolutionSolver.ts:37`, KHÔNG phải :41.**
  Dòng thật: `sampleKind: 'water' | 'hcl' | 'naoh' | 'ch3cooh' | 'lemon'
  | 'soap' | 'limewater' | 'custom';`. Biên bản Phiên 10 §1.3.4(a) và
  §2 #8 mới ghi ":41" là **sai vị trí** (biên bản lịch sử — không sửa
  ngược; đặc tả V42 phải ghi :37). Xem KT-11-G-4.
- **`'vinegar'` xuất hiện đúng 1 lần trong toàn `src/`** —
  `ChemicalSolutionSolver.ts:191` (`case 'vinegar':` trong switch tính
  pH, chung nhánh `ch3cooh`, Ka = 1,75e-5). Không có trong union solver
  (:37) và không mặt UI nào đặt `sampleKind = 'vinegar'` (đã kiểm ở
  Phiên 10, vẫn đúng sau V40 — V40 không chạm solver).
- **Kẹp `Math.max(1e-5, ...)` ở nhánh `naoh`: đúng ở :185** (nhánh `hcl`
  tương tự :180). Đường `concentrationM` chỉ xuống tới pH 9,0 — test
  NaOH pH 8 trong đặc tả V42 phải dựng qua `phSetting = 8` /
  `hydrogenIonM = 1e-8` (đường override :176–179), không qua
  `concentrationM`. Đúng như Phiên 10 §1.3.4(b).
- **Phân loại độ mạnh vẫn chỉ theo ngưỡng pH:** khối phân loại là **chuỗi
  if/else, không phải câu lệnh `switch`** — khai báo :217, chuỗi
  :220–235 (`< 3,5 → acid_strong`; `< 6,8 → acid_weak`; `≤ 7,2 →
  neutral`; `≤ 11,0 → base_weak`; còn lại `base_strong`). CH₃COOH 0,1 M
  (pH ≈ 2,88) vẫn bị gán `acid_strong`; lỗi vẫn đang ngủ (xem dưới).
  Đặc tả V42 nên ghi "if/else :220–235", không ghi "switch :217–235"
  (tránh để người triển khai đi tìm câu lệnh `switch` không tồn tại).
- **0 consumer hiển thị của `phClassificationVi` / `reasonVi` (solver):
  vẫn đúng.** Grep `phClassificationVi` trong `src/` ngoài
  `ChemicalSolutionSolver.ts` = 0 trúng. (Lưu ý phân biệt: `reasonVi`
  của **guard workflow** thì có consumer — `GuideNextActionCard`,
  `guidePilot`, `App.tsx:1936` — đó là trường khác, không phải
  `reasonVi` của solver; script V38 tripwire "giấy quỳ" vẫn là assert
  phủ định cần chuyển trong V42 theo kế hoạch.)
- **KT-11-G-4 — ghi chú:** 2 đính chính vị trí cho đặc tả V42 —
  union `sampleKind` ở **:37** (không phải :41 như biên bản Phiên 10);
  khối phân loại là **if/else :220–235** (không phải "switch :217–235").
  Nội dung đặc tả V42 đã vá ở Phiên 10 §1.3.4 (thêm `'vinegar'` vào
  union + map `acid_weak`; test NaOH pH 8 qua `phSetting`/
  `hydrogenIonM`; +2 test biên NaOH 0,1 M → `base_strong` pH 13,00 và
  nước cất → `neutral`, tổng 7 test; ghi rõ giới hạn fallback
  `water`/`custom` + nhãn "giả định — cần xác nhận" cho 4 preset pH cố
  định) vẫn đúng, không đổi. Vòng V42 giữ nguyên vị trí sau V41.

## 8. Kiến trúc, hiệu năng, i18n, WCAG — rà nhanh

- **Kiến trúc (App.tsx chỉ nói chuyện với engine nặng qua event/dynamic
  import):** `src/App.tsx` 7.536 dòng, 25 điểm `lazy()` — các module nặng
  đều lazy-load (`LabViewport3D` :56, `HandCameraPanel`, `PerfHud` :131,
  `PrivacyPolicyModal` :143, các modal/panel khác). `handSession.ts` là
  module thuần, App chỉ gọi qua `handleHandEvent` (:2784, vỏ mỏng ủy
  thác) + `tickHandDrop` rAF. V40 không thêm import tĩnh nặng nào vào
  chunk chính (chỉ thêm `clearLegacyCameraConsent` vào import đã có
  :155–160). Không phát hiện vi phạm kiến trúc mới.
  **KT-11-G-5 — ghi chú (kế thừa, không phải do V40):** App.tsx 7.536
  dòng vẫn là file shell quá lớn; mọi vòng chạm App.tsx đều có nguy cơ
  dời địa chỉ chuẩn (đã suýt xảy ra ở V40 §8(2)). Không đề xuất tách file
  trong vòng nào hiện tại — chỉ ghi nhận rủi ro cho người triển khai V41
  (chạm guard WF-05, không chạm App.tsx nhiều) và vòng doc sau.
- **Hiệu năng (FPS, độ trễ tay→vật): CHƯA ĐO trong phiên này.**
  **KT-11-G-6 — ghi chú (giới hạn phương pháp, không phải lỗi code):**
  Không có trình duyệt thật trong phiên subagent này nên không đo được
  FPS hay độ trễ tay→vật; HUD `PerfHud` chỉ render khi URL có `?perf=1`
  (`App.tsx` :128–132). Các số độ trễ (~120–200 ms cảm nhận, mục tiêu
  < 150 ms) trong doc Iron Man vẫn là số chưa đo lại sau V40. Không bịa
  số liệu: mục này ghi rõ "chưa đo", thuộc nhóm đo sau merge
  (D-1–D-13, D-18–D-31, D-41, D-42) theo kế hoạch Phiên 10 §6.
- **KT-11-G-7 — ghi chú: i18n / WCAG / dữ liệu-camera không hồi quy do
  V40:** verify-i18n 260/0/1 (N10 modal cần window — 1 SKIP
  đã biết); key mới `privacy.parentConfirmLabel` đủ vi+en, không lẫn
  ngôn ngữ; không phát hiện chuỗi hardcode mới do V40 (V40 chỉ thêm
  1 key qua `t()`).
  WCAG: skip link + `:focus-visible` toàn cục còn nguyên (xem §6);
  modal đồng ý có `role="dialog"` + `aria-modal="true"`; checkbox có
  `<label>` bọc + text rõ ràng; nút bị khóa có `disabled:opacity-50
  disabled:cursor-not-allowed`. Không phát hiện hồi quy WCAG do V40.
  Dữ liệu/camera đúng chính sách: cờ đồng ý không chứa PII
  (`{v, consentedAt, parentConfirmed}` — script V40 §1 khóa "không
  email/tên"); camera chỉ xử lý trên máy, không gửi/lưu khung hình hay
  điểm mốc (đã khóa ở V15, V40 không đổi); cờ cũ vĩnh viễn được xóa khi
  ghi cờ mới. Phần N-2-approval (nhà trường duyệt văn bản + mẫu đơn phụ
  huynh) **vẫn chờ người** — V40 không tuyên bố "xong N-2" (doc V40 §3
  ghi rõ, đúng).
- **Không phán xét nội dung khoa học/sư phạm** thay cho AI Chuyên môn;
  **không đề xuất tính năng mới** khi còn lỗi cũ chưa sửa (KT-11-S-1/S-2
  và các mục kế thừa trong backlog vẫn mở).

## 9. Đề xuất cho Điều hành (quyết Vòng 41)

1. **V40 đạt ở tầng code + kiểm định** (78/0, tsc/build/chunk/i18n khớp số
   parent; battery 74/76 — 2 fail đều là harness, xem §1.3, không phải
   hồi quy code; 12/12 địa chỉ chuẩn đúng; 3 lỗi §8 đã sửa
   thật). Không có hồi quy code sản phẩm đo được.
2. **KT-11-S-1 (check V40 giòn)** nên sửa cùng vòng chạm script V40 gần
   nhất (vòng doc sau hoặc vòng nào chạm harness) — nếu để nguyên,
   battery sẽ báo false FAIL cho script V40 sau Phiên 11 (đã xảy ra
   trong battery phiên này: V40 exit 1 chỉ vì check này).
3. **KT-11-S-3 (cổng G6 nhạy wall-clock)** sửa cùng vòng chạm
   `HtmlEquipmentModuleRegistry` hoặc script equipment gần nhất
   (warm-up / trung bình 3 lần / nới ngưỡng) — không mở vòng riêng,
   không chặn V41.
4. **KT-11-S-2 (hardcode `parentConfirmed: true` ở App)** gộp vào vòng
   code gần nhất chạm dây nối đồng ý; không mở vòng riêng, không chen
   trước V41.
5. **V41 (WF-05 bước 2) vẫn giữ điều kiện tiên quyết: có file thiết kế
   trước khi giao** (Phiên 10 §2 #8, §7.9). Thiết kế phải trả lời câu hỏi
   backbone SOC (`socketEdges` đã dựng nhưng `existsBackbonePath` không
   đưa vào) + sửa comment "(V40)" → "(V41)" ở
   `ExperimentWorkflows.ts:575` trong cùng vòng (comment này đã xác nhận
   còn đó ở :575 trong phiên này). Nếu tới lượt chưa có thiết kế thì A3
   (V43) lên trước — theo phương án dự phòng Phiên 10 §4.
6. **V42 giữ nguyên vị trí sau V41**, đặc tả đã vá vẫn đúng, kèm 2 đính
   chính vị trí ở KT-11-G-4 (union :37; if/else :220–235).
7. **KT-04+KT-05 gộp** giữ nguyên phạm vi (12/17 + 1 nửa vời + 4 không
   có; 5 điểm kiểm computed-style bằng trình duyệt thật ở cả 2 theme —
   chưa đóng).
8. Điều kiện dừng §3: **CHƯA đạt "HOÀN THIỆN (local)"** — 2 nghiêm trọng
   kế thừa MỞ (S-17; UD-N-1) + 3 nên sửa mới (KT-11-S-1/S-2/S-3) + backlog
   V41–V44 và các mục sau vẫn mở.

---
*Báo cáo viết từ kết quả chạy thật trong phiên này (tsc/build/script/
battery/grep/đọc code) và đối chiếu bằng chứng gốc; số liệu nào chưa đo
được ghi rõ "chưa đo", không bịa.*
