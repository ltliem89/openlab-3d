# Vòng 29 — Thả vật bằng tay nối với chỗ đáp trống (R10)

- **Ngày:** 27/11/2026
- **Thiết kế:** `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md` §5.3 (R10/D8) — lộ trình Iron Man §7.
- **Phạm vi:** chỉ R10. Không làm kéo rời / xoay (GĐ5, Vòng 30 — làm sau).
- **Trạng thái:** implemented + verified ở bản sao chạy thử, chưa đẩy lên GitHub.

> **Ảnh chụp trước refactor V32 (nhãn gắn ở V37):** doc này mô tả đường rơi tay
> qua `startHandDrop` ở `App.tsx` như kiến trúc hiện tại — sau refactor V32,
> đường rơi nay là `stepHandDrop` (`handSession.ts:879`); 6 comment nhắc
> `startHandDrop` trong code đã sửa ở V37. Nội dung lịch sử bên dưới giữ nguyên.

## 1. Vấn đề

Vật buông tay rơi thẳng đứng tại điểm trôi quán tính (GĐ1): nếu dưới đó đã
có vật khác — kể cả đèn cồn đang cháy/tắt — thì đáp **chồng lên vật kia**.
Vòng 25 đã sửa đúng lỗi này cho đường rơi lưới (`findFreeBenchLanding` +
`invalidateGauzeAttachments`), nhưng đường thả tay (`startHandDrop`) chưa
được nối vào — R10 trong lộ trình ghi rõ là làm vòng nhỏ riêng trước GĐ5
vì nó chạm vào hạ tầng thả chung của mọi lần buông tay (GĐ1–GĐ4).

## 2. Cách sửa

### 2.1. Điểm nối mới — `resolveHandDropLanding` (`src/three-runtime/gauzeSnap.ts`)

Wrapper thuần quanh đúng `findFreeBenchLanding` của Vòng 25 (không sửa
luật: vòng 8 hướng, bước 1 cm, tối đa 30 cm, kẹp trong bàn qua
`clampToBench`, không chồng vật nào theo hình chữ nhật trục song song +
khe hở 5 mm, đường đi không cắt qua ngọn lửa đang cháy khác; đèn ngay
dưới điểm rơi được miễn). Vật cản thu từ `instances` hiện tại qua đúng
`collectBenchObstacles` của đường rơi lưới (bỏ qua chính vật đang rơi, vật
ẩn, vật trên kệ, vật con gắn vào chính vật đang rơi). Trả về `[x, z]` chỗ
đáp (điểm gốc đã kẹp trong bàn khi còn trống) hoặc `null` khi giữ hành vi
cũ: không tìm thấy vật, không có resolver chân đế, hoặc không còn chỗ trống
trong 30 cm.

### 2.2. `startHandDrop` (`src/App.tsx`) — release / place / tracking-lost

Thứ tự ưu tiên lúc đáp (thiết kế D8): **verdict dock ống đong (Vòng 16) >
R10 free landing > hành vi cũ**.

- Điểm đáp dự đoán = điểm buông + độ trôi quán tính — tái dùng đúng
  `releaseDrift` (GĐ1): cùng `stepDrop` + tắt dần τ = 0,15 s như vòng lặp
  rơi, nên điểm dự đoán khớp đường rơi thật. Buông nhẹ (0,05 m/s) trôi
  ≤ ~1 cm; vẩy mạnh (0,5 m/s) trôi ≤ ~7,5 cm kể cả Mặt Trăng.
- Chỉ khi **không có verdict dock** mới gọi `resolveHandDropLanding`
  (`if (!handVerdict)`): tay thả vật mẫu vào ống đong vẫn dock như cũ,
  không bị R10 đẩy đi chỗ khác.
- Vòng lặp rơi lái dần về chỗ đáp: mỗi khung đi một phần quãng đường còn
  lại theo thời gian rơi còn lại (`fallTimeToGroundS` — giải tích
  y(t) = y + vy·t − ½·g·t² = 0, g live), nên đường rơi là đường chéo mượt
  về chỗ đáp, không nhảy tức thì; lúc chạm đất thì đúng tại chỗ đáp.
  Không có chỗ đáp trống (`null`) → giữ hành vi cũ (chỉ trôi quán tính).
- `place` (đặt nhẹ, vận tốc 0) và `tracking-lost` (mất tay, vận tốc 0)
  đi chung đường này: drift ≈ 0 nên điểm đáp dự đoán ≈ điểm buông, và
  R10 vẫn cứu khi ngay dưới điểm đặt đã có vật khác.

### 2.3. Một resolver chân đế dùng chung (không viết 2 lần)

`resolveCatalogFootprint` mới trong `App.tsx` (useCallback, dep
`assetsMap`): chân đế từ `mockCatalog` `boundingBoxM` + xoay theo vật qua
`rotatedHalfExtentM`. Dùng chung cho:

- `reconcileCumulativeLabMeasurements` → `invalidateGauzeAttachments`
  (đường rơi lưới Vòng 25 — thay cho resolver inline cũ, hành vi không đổi);
- `startHandDrop` → `resolveHandDropLanding` (đường rơi tay Vòng 29).

Không có bbox → `undefined` → caller giữ hành vi cũ, không đoán mò kích
thước. `rotatedHalfExtentM(` chỉ còn xuất hiện 1 lần trong `App.tsx`
(trong resolver dùng chung) — khóa bằng assert trong script kiểm định.

### 2.4. Vật con `inside-vessel` — không cần sửa thêm

Kiểm chứng trong lúc làm: reconcile đọc vật cha từ `rawInstances` (mảng
đầu vào, đã mang vị trí mới của cha) nên vật con dời cùng delta XZ với
cha **trong cùng một lượt** — độ trễ một nhịp của Vòng 25 chỉ xảy ra trong
`invalidateGauzeAttachments` (dời cha SAU bước đồng bộ trong cùng một lần
gọi reconcile). Đường tay commit qua `handleUpdateInstanceTransform` rồi
reconcile chạy, nên nhiệt kế không chậm một nhịp. Không đổi code ở đây;
script kiểm định khóa lại bằng case Vòng 25 §2A + case cha–con cùng lượt.

### 2.5. Vật rơi sau tránh chỗ đáp mới của vật rơi trước

`resolveHandDropLanding` nhận `scene.instances` tại thời điểm buông —
vị trí logic đã chốt của vật rơi trước (đã commit qua
`handleUpdateInstanceTransform` trước khi vật sau được buông). Vật sau
thấy vật trước ở chỗ đáp mới và trượt đi chỗ khác. Không dùng vị trí hoạt
ảnh đang chạy (viewport damp λ=14 chỉ là hình ảnh, logic đã chốt ngay).

### 2.6. Không đổi guard / detector

- Không sửa guard WF-01–WF-15, solver, GUM, trọng lực,
  `findFreeBenchLanding` / `clampToBench`.
- Vị trí logic mới sau khi đáp lệch cho cùng kết quả guard như Vòng 25
  đã đính chính: cốc trên bàn (không lên lưới) → fail s1h; không có lưới
  → fail s1g; setup chuẩn → s1k PASS (kiểm trong script §4).
- `HEATER_NO_PROTECTION` không đổi: vật đáp cạnh đèn đang cháy không có
  lưới vẫn trigger (hành vi dạy học có chủ ý) — detector còn nguyên trong
  `src/domain/CognitiveNeuralEngine.ts`, suite Vòng 13 heater vẫn 38 PASS.

## 3. Hàm mới

- `fallTimeToGroundS(heightM, vy0, g)` — `src/hand-tracking/handMath.ts`
  (thuần, cạnh `releaseDrift`): thời gian rơi tới mặt bàn, nghiệm dương
  của y(t) = 0. y = 0 & vy ≤ 0 → 0; vy > 0 → lên rồi xuống; g ≤ 0 → 0.
  Khớp `stepDrop` (tích phân rời rạc) trong 1 khung hình (≤ 0,012 s) —
  kiểm trong script §2.
- `resolveHandDropLanding(instances, fallingInstanceId, originXZ, resolveArchetype, resolveFootprint?)`
  — `src/three-runtime/gauzeSnap.ts` (thuần, export).

## 4. File đã đổi

| File | Đổi |
|---|---|
| `src/three-runtime/gauzeSnap.ts` | Thêm `resolveHandDropLanding` (export). Không sửa `findFreeBenchLanding`, `collectBenchObstacles`, `invalidateGauzeAttachments`. |
| `src/hand-tracking/handMath.ts` | Thêm `fallTimeToGroundS`. Không sửa `releaseDrift`, `stepDrop`, mapper, máy trạng thái, tracker 2 tay, degrade. |
| `src/App.tsx` | Thêm `resolveCatalogFootprint` (useCallback dùng chung); reconcile dùng resolver chung (deps thêm `resolveCatalogFootprint`); `startHandDrop` tính `handFreeLanding` qua `releaseDrift` + `resolveHandDropLanding` (chỉ khi không có verdict) và lái dần trong `dropStep` qua `fallTimeToGroundS`; deps `handleHandEvent` thêm `assetsMap`, `resolveCatalogFootprint`. |
| `scripts/verify-vong29-hand-drop-landing.ts` | **Mới** — 92 checks (xem §5). |
| `docs/implementation/INTL_VONG29_HAND_DROP_LANDING.md` | **Mới** — doc này. |

## 5. Kết quả checkpoint (parent kiểm chứng lại)

- Script mới `scripts/verify-vong29-hand-drop-landing.ts`: **92 PASSED, 0 FAILED**
  - §0 (5): fixture khớp `mockCatalog` bbox + hằng số Vòng 25 + 2 export mới.
  - §1 (17): `resolveHandDropLanding` — gốc trống → trả gốc; đèn cháy/tắt
    ở gốc → trượt [0.39, 0.1] (9 cm, như Vòng 25); cốc khác ở gốc → trượt;
    hành lang đông + đèn thứ hai cháy → null / tắt → [0.29, 0]; bàn quá
    chật → null; vật rơi không có trong danh sách → null; không resolver
    → null; vật con gắn trong vật rơi / vật trên kệ / vật ẩn không chặn;
    mép bàn → chỗ đáp vẫn trong bàn.
  - §2 (13): `fallTimeToGroundS` (Trái Đất 0,267 s; Mặt Trăng 0,657 s;
    ném lên/xuống; g ≤ 0; khớp `stepDrop` trong 1 khung) + `releaseDrift`
    (buông nhẹ ≤ 1 cm, vẩy mạnh ≤ 7,5 cm kể cả Mặt Trăng, chéo đối xứng).
  - §3 (8): R10 (tay) và Vòng 25 (lưới) cho **cùng** chỗ đáp [0.39, 0.1];
    vật rơi sau tránh chỗ đáp mới của vật trước (vật 2 → [0.48, 0.1]);
    vật con inside-vessel dời cùng cha trong cùng lượt.
  - §4 (4): guard WF-11 — setup chuẩn s1k PASS; cốc đáp lệch trên bàn
    → s1h FAIL; không lưới → s1g FAIL; detector `detectHeaterNoProtection`
    còn nguyên.
  - §5 (11): khóa tĩnh — `resolveHandDropLanding` + `releaseDrift` +
    `fallTimeToGroundS` trong `startHandDrop`; `if (!handVerdict)`; snap
    đúng chỗ đáp lúc chạm đất; 1 resolver dùng chung (định nghĩa 1 lần,
    xuất hiện 5 lần, truyền 2 chỗ, `rotatedHalfExtentM(` 1 lần);
    `parentVessel = rawInstances.find(` (con dời cùng cha cùng lượt).
  - §6 (34): hồi quy mẫu GĐ1–GĐ4 (chụm/nắm/mở, grab delta, kẹp vận tốc,
    cao từ ảnh y; depth log + vùng chết + hiệu chuẩn trung vị kháng
    outlier + cỡ tay pixel; cổng 2 tay 40 ms + zoom 10%/200 ms; degrade
    50/100 ms + nấc cuối 150 ms/2 s). Toàn bộ suite cũ vẫn chạy trong
    battery (xem dưới).
- `npx tsc --noEmit`: **exit 0**
- `npm run build`: **exit 0** — main chunk `dist/assets/index-*.js`
  **984.395 B** (trần 1.048.576 B, dư 64.181 B; +834 B so với GĐ4 983.561 B)
- Toàn bộ battery: **65/65 script verify exit 0, 2.791 PASS, 0 FAIL,
  3 SKIP** (2.699 GĐ4 + 92 Vòng 29; 3 SKIP là giới hạn KaTeX CSS tsx đã
  biết). Suite liên quan giữ nguyên số: Vòng 25 lamp-drop 56, Vòng 14
  gauze-snap 30, Vòng 23 follow 36, Vòng 26 hand-depth 126, Vòng 27
  hand-two 114, Vòng 28 hand-perf 66, Vòng 13 heater 38, WF-09/WF-15
  guards 71, Vòng 16 grading 69, hand-tracking 31, Vòng 16 cylinder-drop 50.

### Lưu ý trong lúc kiểm định (đều là lỗi test, không phải code sản phẩm)

- Ứng viên [0.47, 0.1] cho vật rơi thứ hai bị loại vì 0,47 − 0,39 =
  0,07999999999999996 m < 0,08 m (nửa cốc + nửa cốc + khe 5 mm) — số học
  dấu phẩy động, hành vi bảo thủ đúng luật; chỗ đáp đúng là [0.48, 0.1].
- Truyền `undefined` tường minh vào tham số có default của helper test sẽ
  kích hoạt default (JS) — case "không resolver" phải gọi thẳng hàm pure.
- So sánh JSON strict sai khi cộng số thập phân (0,3 + 0,05 =
  0,35000000000000003) — các assert số thực dùng dung sai.

## 6. Chỉ kiểm được bằng tay thật + camera thật sau merge

- Cảm giác trượt lúc đáp: vật có trượt mượt về chỗ trống hay giật; đường
  chéo lái dần có tự nhiên không (đặc biệt khi buông từ cao 0,35 m với
  vận tốc ngang lớn).
- Vật đáp cạnh đèn đang cháy: bóng đáp + modal `HEATER_NO_PROTECTION`
  (Socrates) có hiện đúng lúc không; học sinh có hiểu vì sao vật không
  đáp lên đèn không.
- `place` (đặt nhẹ) khi ngay dưới điểm đặt đã có vật: vật có trượt sang
  chỗ trống thay vì chồng lên không.
- Mất tay giữa lúc cầm (`tracking-lost`) trên bàn đông vật: vật có hạ
  nhẹ xuống chỗ trống gần nhất không.
- Bàn quá chật (không còn chỗ trống trong 30 cm): vật rơi thẳng đứng như
  cũ — hiếm, chỉ kiểm được khi cố tình xếp kín bàn.

## 7. Giới hạn đã biết (giữ nguyên từ Vòng 25 / GĐ1)

- Bàn quá chật → giữ hành vi cũ (rơi thẳng đứng), hiếm khi có thể chồng
  lên đèn.
- Bbox catalog là hình chữ nhật bao toàn bộ vật nên vùng cấm đáp hơi rộng
  hơn chân đế thật (bảo thủ, chấp nhận được).
- Điểm đáp dự đoán dùng drift tích phân trước khi rơi; nếu tay đổi vận tốc
  trong khung cuối trước khi buông, điểm dự đoán lệch một chút so với
  đường rơi thật — vòng lặp lái dần vẫn đưa vật về đúng chỗ đáp đã chốt
  lúc chạm đất (snap cuối), chỉ đường đi hơi khác dự đoán.
- R10 chỉ xử lý lúc **đáp**: không ngăn vật đang cầm đi xuyên qua vật
  khác giữa chừng (va chạm lúc di chuyển là việc khác, không thuộc vòng này).
