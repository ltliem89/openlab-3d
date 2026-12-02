# Vòng 34 — WF-04: đổi nhãn + fail-trung-thực + sửa điều kiện OR + quét dead-asset (phương án (a))

**Ngày:** 2026-11-27 · **Quyết định:** Hội đồng Phiên 04 §3, parent đã đọc code
thật và QUYẾT phương án (a) thay vì (b) · **Phạm vi:** chỉ WF-04 ngắn hạn +
mục doc có tên — không WF-05 (V35), không WF-15, không A3, không KT-02, không
bổ sung asset máng/cổng, không đổi solver/GUM/trọng lực · **Trạng thái:** đã
triển khai + kiểm định xong (local, chưa push — như mọi vòng 6–34)

## 0. Tóm tắt — V34 không mở khóa WF-04

**V34 không mở khóa WF-04.** Workflow vẫn không làm được trọn vẹn bằng cổng
quang thật: máng nghiêng và 2 cổng quang điện không có trong app, không có
event beam-break nào trong codebase, đồng hồ sim tick 0,45 s. Việc làm được
trọn vẹn là thiết kế mới dài hạn (máng + 2 cổng + beam-break + đồng hồ mịn +
mô hình lăn), không phải V34. V34 chỉ làm cho bài **không còn dạy sai phương
pháp đo**: đổi nhãn sang "đo tốc độ bằng đồng hồ bấm giây", guard fail trung
thực khi thiếu thiết bị, và ghi rõ mọi giới hạn (Δt bấm tay, s = 0,50 m là giả
định theo đề bài, U95 ~29–58% khi Δt ≤ 2 tick).

## 1. Vấn đề (Phiên 04 §1–§2)

WF-04 dạy "đo tốc độ bằng đồng hồ hiện số và cổng quang điện" trong khi:

- Không có asset máng nghiêng (`TRK`/`RAL`) hay cổng quang (`PHO`/`GAT`) nào
  trong catalog (52 assetId) — bước 1 không bao giờ làm được.
- Guard b.1 dùng AND (`!track && gates.length < 1`) nên **pass giả** nếu chỉ
  một phía tồn tại (ví dụ chỉ có cổng mà không có máng).
- b.2 dạy "chế độ A-B", "cáp 5 chân", công thức `t_B − t_A` — không có gì trong
  số đó tồn tại trong app; dụng cụ đo thời gian duy nhất là đồng hồ bấm giây
  STW-0001 (tick 0,45 s).
- b.3 chấp nhận **mọi Δt > 0** mà không cần viên bi — học sinh bấm giờ việc
  khác vẫn pass; reason cũ ghi "s = 0,50 m theo bố trí" như thể khoảng cách
  đã được đo, trong khi không có máng để cố định s.
- Catalog mâu thuẫn nội bộ: STW `leastCount` 0,01 s (phần cứng thật) nhưng sim
  chạy 0,45 s/tick — không ghi rõ; SPH summary ghi Ø28 mm trong khi
  dimensions đã `verified` Ø20 mm.

## 2. Sửa gì

### 2.1. `src/experiments/ExperimentWorkflows.ts:360–486` — khối WF-04

- Header (`:360–376`): title "Đo tốc độ chuyển động bằng đồng hồ bấm giây",
  description ghi rõ máng/cổng chưa có trong app và "Δt là thời gian bấm
  tay, chưa phải thời gian đo bằng cổng quang"; comment khối ghi rõ
  "V34 không mở khóa WF-04" và lý do loại phương án (b).
- Target competencies: "Vận hành đồng hồ bấm giây hiện số", "Bấm giờ đo
  khoảng thời gian Δt bằng tay", công thức `v = s/Δt` (giữ nguyên).
- b.1 (`:380–401`): title "Máng nghiêng và cổng quang điện (chưa có trong
  app)", instruction nói rõ bước này chưa làm được và hướng sang bước 2;
  concept giải thích cần cả s và Δt; công thức `$s = 0.50\text{ m}$`;
  `requiredArchetypes: []` (bỏ `inclined-track`, `photogate-sensor` chết);
  guard sửa AND → OR — `if (!track || gates.length < 2)` (`:397`), fail
  s1a "Máng nghiêng và cổng quang điện chưa có trong app — bước này chưa làm
  được", pass s1b "Đã bố trí máng nghiêng và 2 cổng quang điện".
- b.2 (`:403–426`): title "Chuẩn bị đồng hồ bấm giây để đo khoảng thời
  gian", bỏ "chế độ A-B" / "cáp 5 chân"; công thức
  `$\Delta t = t_{\text{dừng}} - t_{\text{bắt đầu}}$`;
  `requiredArchetypes: ['digital-stopwatch']`; pass s2b "Đồng hồ bấm giây đã
  sẵn sàng để đo khoảng thời gian bằng tay".
- b.3 (`:428–486`): title "Thả viên bi và bấm giờ ghi nhận khoảng thời gian
  Δt"; instruction yêu cầu đặt SPH-0001 lên bàn rồi bấm Bắt đầu/Dừng;
  **S1** — check viên bi mới (`:450–451`): không có SPH-0001 trên bàn → fail
  s3e "Chưa có viên bi thép trên bàn — cần viên bi để đo tốc độ của nó";
  hint s3b/s3c đổi sang hướng dẫn bấm giờ bằng tay; comment GUM đổi "s =
  0,50 m theo bố trí" → "s = 0,50 m là giả định theo đề bài" (**S2**);
  reason pass ghi rõ "Δt bấm tay, chưa gắn với chuyển động của viên bi qua
  cổng quang" + "s = 0,50 m — giả định theo đề bài, chưa có máng để đo
  khoảng cách thật"; **cảnh báo Δt ≤ 0,90 s** (≤ 2 tick, U95 tương đối
  ≥ ~29%; 1 tick ≈ 58%, tính từ GUM thật: ĐCNN sim 0,45 s, U95(Δt) ≈ 0,26 s)
  qua key riêng **s3f** (`:478–481` — đính chính V37, TQ-G-3: `:482` là return s3d, không cảnh báo) để i18n vi/en giữ mẫu tĩnh, không cần
  param điều kiện; Δt > 0,90 s dùng s3d (không cảnh báo).

### 2.2. i18n — `src/i18n/vi.ts:371–381`, `src/i18n/en.ts:365–375`

Đồng bộ s1a/s1b/s2b/s3d + thêm s3e/s3f, cả hai bảng. EN s3d/s3f dịch đầy đủ
("assumed from the problem statement", "timed by hand", "Warning: Δt is only
1–2 ticks (≤ 0.90 s), relative uncertainty ≥ ~29%"). Tổng số key guard trong
bảng tăng 191 → 193.

### 2.3. Catalog (S3) — `src/data/mockCatalog.ts`

- STW-0001 (`:3020`): `leastCount` giữ 0,01 s `verified` + thêm `notes`:
  "Độ phân giải phần cứng thật; độ phân giải trong mô phỏng là 0,45 s/tick
  (xem SIM_DIGITAL_STOPWATCH)". Summary STW đã ghi sẵn "độ phân giải sim
  0,45 s, không phải 0,01 s như đồng hồ thật" nên không mâu thuẫn nữa.
- SPH-0001 (`:643`): summary Ø28 mm → **Ø20 mm**, khớp
  `geometry.dimensions.widthOrDiameter` = 20,0 mm `verified` (`:657`) và
  `boundingBoxM` 0,020 m.

### 2.4. Quét dead-asset — `scripts/verify-vong34-wf04-honest.ts` §0

Quét toàn bộ guard trong `ExperimentWorkflows.ts` đối chiếu 52 assetId thật
trong catalog:

- 27 mẫu `includes()` riêng biệt → **15 chuỗi không tồn tại**: AMM, BAT,
  GAT, KEY, LMP, MET, OVR, PHO, RAL, SPG, SWT, TIM, TMR, TRK, VMT. `OVR`
  chỉ xuất hiện trong 1 dòng comment (tripwire theo thiết kế, Vòng 3).
  TIM/TMR chết nhưng b.2/b.3 vẫn chạy qua fallback `=== 'OL3D-EQP-STW-0001'`.
- 29 check `=== 'OL3D-…'` riêng biệt, **cả 29 đều tồn tại** trong catalog
  (28 trước V34 + 1 check SPH-0001 mới của V34 ở `:450`).
- Dead theo workflow: WF-04 b.1 TRK/RAL + PHO/GAT; WF-05 AMM/MET, BAT,
  SWT/KEY, LMP, VMT; WF-03 SPG. Các vòng sau (V35 WF-05, V38 WF-15) xử lý
  phần của mình — V34 chỉ quét + báo, không sửa guard ngoài WF-04.

### 2.5. Đính chính S-5 (Tổng quan, Phiên 04 §4.4) — ngoài checklist WF-04

- **Claim 1 của S-5 là SAI:** `case 'commit-slot'` ở `App.tsx:2708`
  (không phải 2709). Doc V33 ghi đúng `:2708` nên không sửa doc; script V34
  §6 khóa số 2708 bằng check tĩnh để lần sau không "sửa" nhầm.
  (Đính chính V37: claim này **đúng ở lúc V34** — sau V35/V36 số dòng dời,
  `case 'commit-slot':` hiện ở **:2709**. Script V34 §6 khóa số 2708 là khóa
  ảnh chụp lúc V34; Phiên 04 S-5 ghi `:2709` là sai ở lúc đó, đúng ở lúc này.)
- **Claim 2 của S-5 là ĐÚNG:** comment `handSession.ts:209` + `:942` ghi
  `App.tsx:1731` trong khi `if` kệ ở `:1732` (dòng 1731 là comment giải
  thích). Đã sửa cả 2 chỗ thành `:1732`. Reconcile kệ là
  `App.tsx:1732–1762` (comment mở đầu :1732, `if` :1733 — đính chính V37,
  lúc V34 là 1731–1756, comment :1731, `if` :1732) — ghi chú: doc V33
  ghi range này là 1730–1756, script V33 ghi 1731–1756; lệch 1 dòng ở
  comment mở đầu, không ảnh hưởng chức năng, V34 lấy 1731–1756 làm chuẩn.

### 2.6. Không đổi

Không bổ sung asset máng/cổng (phương án (b) đã loại); không WF-05/WF-15/A3/
KT-02; không đổi solver/GUM/trọng lực ngoài các số đã nêu; không chạm
`public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không
git/push/merge.

## 3. Kiểm định (chạy thật)

- Script mới `scripts/verify-vong34-wf04-honest.ts`: **89 PASSED, 0 FAILED** — bao quát §0 quét dead-asset (52 assetId,
  27 mẫu includes, 15 chuỗi chết, 29 check ===), §1 nhãn trung thực
  (13 chuỗi cấm vắng mặt, mọi dòng "cổng quang" đều gắn "chưa" trừ reason
  pass s1b), §2 b.1 OR (4 fixture giả TRK/PHO chứng minh pass giả cũ đã
  hết + không asset thật nào chứa TRK/RAL/PHO/GAT), §3 b.2, §4 b.3 S1
  (s3a–s3f, params p0/p1/p2, hint, parity vi `translate() === reasonVi`,
  en không rỗng, placeholder vi/en khớp), §5 catalog S2/S3, §6 khóa tĩnh +
  đính chính S-5, §7 hồi quy, §8 doc bắt buộc.
- `scripts/verify-vong15-gum-remaining.ts`: **82 PASSED, 0 FAILED** (78 cũ +
  4 check mới: s3e thiếu bi, s3f 1 tick, s3f 2 tick, s3d không cảnh báo;
  fixture WF-04 s3 đã gắn thêm viên bi).
- `scripts/verify-i18n.ts`: **256 PASSED, 0 FAILED, 2 SKIPPED** (KaTeX CSS
  tsx) — fixture WF-04 s3 đã gắn thêm viên bi (0,5 s → s3f) + thêm fixture
  1,35 s + bi (→ s3d); tổng key guard 191 → 193.
- `npx tsc --noEmit`: exit 0. `npm run build`: exit 0, chunk chính
  `dist/assets/index-bNXnraCR.js` = **997.770 B** (dư 50.806 B dưới trần
  1.048.576 B; trước V34 là 997.640 B, +130 B).
- Toàn bộ battery `scripts/verify-*.ts`: **70/70 script exit 0, 0 FAIL**;
  tổng chuẩn **3.146 PASSED** (50 script định dạng chuẩn; 20 script tự báo
  cáo riêng — khớp 3.053 sau V33 + 89 V34 + 4 check V15 mới).

## 4. Mục doc bắt buộc có tên (điều kiện của Tổng quan, như V33)

Doc này là mục doc có tên của V34. Địa chỉ V34 chạm (đã xác minh bằng grep,
không ghi theo trí nhớ):

| File | Địa chỉ | Nội dung |
|---|---|---|
| `src/experiments/ExperimentWorkflows.ts` | :360–486 | Khối WF-04 (header, b.1–b.3, guard OR, check bi, nhánh s3f) |
| `src/i18n/vi.ts` | :371–381 | wf04: s1a/s1b/s2b/s3d mới + s3e/s3f |
| `src/i18n/en.ts` | :365–375 | wf04: tương ứng |
| `src/data/mockCatalog.ts` | :3020, :643 | STW leastCount notes; SPH summary Ø20 mm |
| `src/hand-tracking/handSession.ts` | :209, :942 | Comment App.tsx:1731 → :1732 (đính chính S-5) |
| `scripts/verify-vong34-wf04-honest.ts` | mới | Script verify V34 (§0–§8) |
| `scripts/verify-vong15-gum-remaining.ts` | §A.0/a.1 | Fixture WF-04 s3 gắn thêm bi + 4 check s3e/s3f |
| `scripts/verify-i18n.ts` | fixture WF-04 s3, key count | Fixture gắn thêm bi + fixture s3d; 191 → 193 |

Địa chỉ cũ nào đã chết: không có địa chỉ cũ nào chết thêm ở V34 ngoài 2
tham chiếu dòng lệch 1 dòng trong doc V33 (Tổng quan S-5) — đã xử lý ở §2.5
(một sai, một đúng; chỉ sửa cái đúng).

## 5. Đính chính quyết định Phiên 04 (ghi rõ — parent kiểm chứng trước khi giao Phiên 05)

### 5.1. Tên file doc: quyết định ghi TRUTHFUL, brief giao việc ghi HONEST

Biên bản Phiên 04 §3 gọi doc triển khai là
`INTL_VONG34_WF04_TRUTHFUL.md`, nhưng brief giao việc của parent gọi là
`INTL_VONG34_WF04_HONEST.md`. V34 làm theo **brief của parent**
(HONEST.md) và ghi rõ mâu thuẫn này để Phiên 05 khỏi tìm file TRUTHFUL.

### 5.2. Số check `=== 'OL3D-…'` là 29, không phải 28

Phiên 04 đếm 28 check `===` trước V34 — đúng lúc đó. V34 thêm check
SPH-0001 (`:450`) nên tổng riêng biệt thành **29**, cả 29 đều tồn tại trong
catalog. Không phải parent đếm sai; số 28 đã cũ ngay khi V34 thêm check mới.

### 5.3. S-5: một claim sai, một claim đúng (xem §2.5)

Tổng quan S-5 nói doc V33 sai ở `case 'commit-slot'` (:2709) — **sai**,
dòng thật là :2708, doc V33 đúng. S-5 nói comment handSession.ts ghi sai
:1731 — **đúng**, đã sửa thành :1732.

## 6. Chỉ kiểm được bằng tay thật / giáo viên sau merge

- Đọc to reason s3f trên UI thật: cảnh báo Δt ≤ 0,90 s có hiện rõ và học
  sinh có hiểu "nên đo lại" không (chưa có nút "đo lại" — chỉ là câu chữ).
- b.1 trên UI thật: học sinh có hiểu "bước này chưa làm được" và có chuyển
  sang bước 2 thay vì kẹt ở bước 1 không.
- Công thức b.2 `$\Delta t = t_{\text{dừng}} - t_{\text{bắt đầu}}$` render
  KaTeX có đúng với chữ Việt có dấu trong `\text{}` không (chưa render thử).
- Phòng lab xác nhận: STW leastCount 0,01 s phần cứng thật; SPH Ø20 mm;
  s = 0,50 m có đúng đề bài KHTN 7 Bài 9 không (hiện là "giả định theo đề
  bài" — cần đối chiếu SGK).
- WF-04 vẫn chưa làm được trọn vẹn — cần thiết kế dài hạn (máng + 2 cổng +
  beam-break + đồng hồ mịn + mô hình lăn) trước khi dạy lại phương pháp
  cổng quang.

## 7. Tiếp theo (theo backlog Phiên 04)

V35 = WF-05 bước 1 (+ switch toggle + `isClosed: false` + reason limits);
V36 = KT-02 (kéo lên từ V41); V37 = vòng doc; V38 = WF-15 (~10 dòng,
4 file); V39 = N-2; V40 = WF-05 bước 2; V41 = A3; backlog #19 = cử chỉ tay
lấy đồ từ kệ xuống bàn (sau N-5b, cần thiết kế trước). V35 cũng bắt buộc kèm
mục doc có tên như V34.
