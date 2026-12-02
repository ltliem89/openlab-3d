# GĐ2 Iron Man — Chiều sâu ra/vào: hiệu chuẩn tay + luật đóng băng Z

> Lộ trình: `docs/implementation/HAND_ROADMAP_IRONMAN.md` §5 (GĐ2).
> Thiết kế: `docs/implementation/INTL_VONG26_HAND_DEPTH_DESIGN.md` §2.2–§2.4.
> GĐ1: `docs/implementation/HAND_GD1_AVATAR_GRAB.md` (tay ảo + 1 tay cầm/di
> chuyển/buông; mapper log Z + `s_ref` mặc định + vùng chết + One Euro Z
> 0,5 Hz + bóng đáp đã có từ GĐ1 — GĐ2 KHÔNG làm lại những thứ đó).
>
> Trạng thái: **đã implement + kiểm chứng trong bản sao chạy thử
> `~/workspace/openlab-3d-v250-run`, chưa đẩy lên GitHub** (như Vòng 6–25
> và GĐ1).

## 1. Phạm vi GĐ2 (chỉ làm đúng 5 mục này)

1. **Nút hiệu chuẩn "Hiệu chuẩn tay"** trong `HandCameraPanel`: người dùng
   giơ tay ở khoảng cách thoải mái, lòng bàn tay hướng về camera, bấm nút
   → lấy trung vị `s` của 15 khung hình (~500 ms ở 30 fps) trong lúc tay
   ổn định (độ lệch chuẩn < 5%) → `s_ref` (px).
2. **Luật đóng băng Z** (Vòng 26 §2.3): khi không tin chiều sâu thì đóng
   băng Z (giữ giá trị cuối), X và cao vẫn cập nhật bình thường.
3. **Đo cỡ tay chắc hơn**: `max(|0−9|, |0−5|, |0−17|)` tính bằng pixel
   thay cho `|0−9|` đơn lẻ — **GĐ1 đã làm xong**, GĐ2 chỉ khóa lại bằng test
   (không sửa lại code).
4. **Bóng đáp**: đã có từ GĐ1 — kiểm tra chạy đúng với chiều sâu mới
   (không làm trùng, không tạo thêm bóng thứ hai).
5. **i18n**: key mới vi+en cho hiệu chuẩn — đồng bộ vi+en, verify-i18n xanh.

Không đổi: guard WF-01–WF-15, solver khoa học, GUM, trọng lực, đường dock
ống đong, pipeline inference. Không chạm `public/hand-tracking/`, scorm zip,
`WF0708_NEW_BLOCK.ts.txt`. Không git/push/merge. Không làm GĐ3–GĐ5.

## 2. File đã đổi

| File | Đổi gì |
|---|---|
| `src/hand-tracking/handMath.ts` | `benchPointFromHand` thêm tham số `freezeZ = false` (:355–369); § GĐ2 mới (:687–876): `calibrateDepthReference`, `palmNormalAbsZ`, `palmLandmarksInFrame`, `DepthTrustTracker` + hằng số `HAND_CALIBRATION_FRAMES = 15`, `HAND_CALIBRATION_STABILITY_CV = 0,05`, `HAND_DEPTH_JUMP_MAX = 0,25`, `HAND_DEPTH_RESTABLE_FRAMES = 3`, `HAND_DEPTH_RATIO_MIN/MAX = 0,4/2,5`, `HAND_PALM_NORMAL_MIN_ABS_Z = 0,5`, `HAND_PALM_IN_FRAME_MARGIN = 0,05` |
| `src/components/hand-tracking/HandCameraPanel.tsx` | Import GĐ2 (:18–33); state `calibrating`/`calibLine` (:87–89); `stateRef` thêm `sRef` (null = mặc định), `depthTrust`, `calib` (:120–135); mất tay → reset trust + hủy hiệu chuẩn (:201–213); frame loop: thu mẫu hiệu chuẩn (:279–297), `depthTrust.update(...)` + truyền `freezeZ = !trusted` vào `benchPointFromHand` (:295–302); handler `startCalibration` (:412–426); JSX nút + dòng trạng thái (:497–516) |
| `src/i18n/vi.ts` | 6 key `layout.handCalibrate / handCalibrating / handCalibrated / handCalibHint / handCalibUnstable / handCalibLost` (:298–305) |
| `src/i18n/en.ts` | 6 key tương ứng (:292–299) |
| `scripts/verify-vong26-hand-depth.ts` | §9 mới (:342–464): 51 assert GĐ2; tổng script 75 → **126**; dòng tổng kết đổi thành `GĐ1+GĐ2 hand-depth` |

Không đổi: `src/three-runtime/LabViewport3D.tsx` (bóng đáp + tay ảo đã đúng
với chiều sâu mới — Z đóng băng chảy qua cùng `hc.point`, không cần sửa),
`src/App.tsx`, guard, solver, GUM, trọng lực.

## 3. Thiết kế đã chốt trong GĐ2

### 3.1 Hiệu chuẩn tay

- **Thu mẫu trong frame loop của panel** (không tạo timer riêng): khi
  `calib.active`, mỗi khung hình có tay thì đẩy `sizePx` vào `samples`;
  đủ 15 mẫu thì tính ngay trong cùng khung hình.
- **`s_ref` = trung vị 15 mẫu** — kháng 1–2 outlier (tay cử động thoáng
  qua / landmark glitch) mà không cần bỏ mẫu bằng tay.
- **Ổn định = độ lệch robust / trung vị < 5%**, trong đó độ lệch robust =
  `1,4826 × MAD` (trung vị |s_i − trung vị|). Dùng MAD thay cho độ lệch
  chuẩn thường vì cùng lý do: 1–2 outlier không được làm hỏng cả đợt hiệu
  chuẩn của một bàn tay đang giữ yên.
- **Từ chối thì giữ `s_ref` cũ** (hàm trả `sRef: null`, panel không gán),
  báo rõ "Tay chưa ổn định — giữ tay yên rồi bấm lại".
- **Bấm lại nút → `s_ref` mới thay số cũ ngay** (gán `st.sRef = res.sRef`).
- **Chưa hiệu chuẩn**: `sRef = 0,19 × videoWidth` (mặc định GĐ1) + hiện
  gợi ý "Chưa hiệu chuẩn — bấm 'Hiệu chuẩn tay' để ra/vào chính xác hơn",
  chức năng vẫn chạy bình thường.
- **Riêng tư**: `s_ref` chỉ sống trong bộ nhớ phiên (ref trong panel).
  Không ghi vào bộ nhớ trình duyệt, không gửi đi đâu, không lưu sinh trắc.
  Nút khóa khi đang thu mẫu hoặc chưa thấy tay (không hiệu chuẩn được khi
  không có tay trong khung).
- **Mất tay giữa lúc hiệu chuẩn** → hủy đợt thu mẫu, giữ `s_ref` cũ, báo
  "Mất dấu tay trong lúc hiệu chuẩn — bấm lại để thử lại".

### 3.2 Luật đóng băng Z (`DepthTrustTracker`, có trạng thái theo khung hình)

Đóng băng (trả `false` → panel truyền `freezeZ = true`, Z giữ `lastZ`)
khi **bất kỳ** điều nào xảy ra:

| # | Luật (Vòng 26 §2.3) | Ngưỡng |
|---|---|---|
| (a) | `s` nhảy > 25% trong một khung hình | `HAND_DEPTH_JUMP_MAX = 0,25` |
| (b) | Lòng bàn tay xoay cạnh | `\|n_z\| < 0,5` (`HAND_PALM_NORMAL_MIN_ABS_Z`) |
| (c) | Tay ra khỏi khung | 1 landmark lòng bàn tay (0, 5, 9, 13, 17) ngoài `[0,05, 0,95]` |
| (d) | Tỉ lệ ngoài dải thiết kế | `s/s_ref` ngoài `[0,4, 2,5]` |
| — | `s`/`sRef` không hợp lệ (NaN / ≤ 0) | Không tin |

**Mở lại: cần 3 khung liên tiếp mọi điều kiện đều đạt** — áp dụng chung
cho mọi nguyên nhân đóng băng (không riêng nhảy cỡ), để tay lượn ở ranh
giới không làm Z nhấp nháy mở/đóng liên tục. Nhảy đúng 25% vẫn tin
(ngưỡng `≤ 0,25`); tỉ lệ đúng biên 0,4 và 2,5 vẫn tin (dải bao hàm).

**Pháp tuyến lòng bàn tay**: `n = normalize((lm5−lm0) × (lm17−lm0))`,
chỉ dùng `|n_z|`. Tích chéo suy biến (≈ 0 — 3 điểm gần thẳng hàng) →
`NaN` → không tin (đóng băng), không đoán hướng.

**Mất tay → `reset()`**: `prevS` cũ không còn ý nghĩa; khung đầu tiên
sau khi tay quay lại được tin ngay (không so nhảy với `s` của lần cầm
trước đó).

**X và cao vẫn cập nhật bình thường khi Z đóng băng** — `benchPointFromHand`
chỉ giữ Z (`freezeZ = true`), X/cao tính như thường. Tay ảo + bóng đáp
trong viewport không cần sửa: chúng đọc cùng `hc.point` nên Z đóng băng
tự chảy xuống.

### 3.3 Bóng đáp (kiểm tra, không sửa)

- Viewport vẫn chỉ có **1 cặp** `ghostDisc`/`ghostLine` (tạo 1 lần tại
  `LabViewport3D.tsx:4301`, đặt từ `hc.point` tại `:6287–6290`, hiện khi
  đang cầm + cao > 5 cm). Panel không chứa `ghostDisc` — không có bóng
  thứ hai.
- Z đóng băng chảy qua `hc.point` nên bóng đáp tự đứng yên theo Z khi
  chiều sâu không tin — đúng hành vi mong muốn (bóng không nhảy lung tung
  theo cỡ tay nhiễu).

## 4. Kết quả kiểm chứng (chạy trong bản sao chạy thử)

- `npx tsx scripts/verify-vong26-hand-depth.ts`: **126 PASSED, 0 FAILED**
  (75 assert GĐ1 cũ vẫn xanh + **51 assert GĐ2 mới**).
- `npx tsc --noEmit`: exit **0**.
- `npm run build`: exit **0**; chunk chính `dist/assets/index-*.js` =
  **980.057 B** (+1.360 B so với GĐ1 978.697 B; margin 68.519 B dưới trần
  1.048.576 B).
- Toàn bộ battery: **62/62 script verify exit 0**, tổng **2.518 PASS,
  0 FAIL, 3 SKIP** (2.467 GĐ1 + 51 GĐ2; 3 SKIP là giới hạn KaTeX CSS tsx
  đã biết).
- `verify-i18n.ts`: 256 PASSED, 0 FAILED, 2 SKIP.
- `verify-vong15-data-policy.ts`: 49 PASS, 0 FAIL.

### 4.1 Nội dung 51 assert GĐ2 (§9)

- **Hiệu chuẩn (§9a–9e)**: trung vị 15 mẫu có 2 outlier (200/60) → `s_ref
  = 120` đúng; `sampleCount = 15`; tay không ổn định (độ lệch robust
  ≈ 12,4% > 5%) → từ chối, `sRef = null`; chưa đủ 15 mẫu → không hiệu
  chuẩn; hiệu chuẩn lại → `s_ref` mới 150 thay số cũ; chưa hiệu chuẩn →
  mặc định `0,19 × 640 = 121,6 px`.
- **Đo cỡ tay (§9f)**: `handSizePx` lấy max 3 đoạn — `|0−5| = 96 px`
  thắng `|0−9| = 32 px` (khóa lại hành vi GĐ1).
- **Pháp tuyến (§9g)**: lòng bàn tay hướng camera → `|n_z| ≈ 1`; xoay
  cạnh (xây bằng landmark thật: cổ tay + 2 MCP lệch z ±0,1) → `|n_z|
  ≈ 0 < 0,5`; 3 điểm thẳng hàng → `NaN`; thiếu landmark → `NaN`.
- **Trong khung (§9h)**: tay giữa khung → `true`; `lm9.x = 0,02` →
  `false`; cổ tay `y = 0,98` → `false`; thiếu landmark → `false`.
- **DepthTrustTracker (§9i)**: tay ổn định tin Z; nhảy 120→160 (> 25%)
  → đóng băng, 2 khung ổn định vẫn đóng băng, khung thứ 3 mở lại;
  xoay cạnh → đóng băng + cần 3 khung ổn định mới mở lại; ra khỏi khung
  → đóng băng + mở lại sau 3 khung; leo dần 120→310 từng bước ≤ 25% →
  chỉ tỉ lệ > 2,5 mới đóng băng (cô lập luật tỉ lệ khỏi luật nhảy cỡ);
  hạ dần 120→40 → chỉ tỉ lệ < 0,4 mới đóng băng; tỉ lệ đúng biên 2,5 và
  0,4 vẫn tin; `s = NaN` → đóng băng + mở lại sau 3 khung; `reset()`
  sau đóng băng → khung sau tin ngay.
- **freezeZ (§9j)**: Z giữ 0,1 m, X = 0,23 m, cao = 0,175 m vẫn đổi;
  không freeze → Z từ log cỡ tay ≈ +0,314 m; mặc định `freezeZ = false`
  (lời gọi 4 tham số như GĐ1 vẫn đúng).
- **Dây nối (§9k, kiểm tĩnh trên source)**: panel có nút hiệu chuẩn +
  khóa khi đang thu/chưa thấy tay; thu 15 mẫu + dùng
  `calibrateDepthReference`; dùng `s_ref` hiệu chuẩn, mặc định khi chưa
  hiệu chuẩn; dùng `DepthTrustTracker` + `palmNormalAbsZ` + `palmLandmarksInFrame`;
  truyền `freezeZ` vào `benchPointFromHand`; reset trust + hủy hiệu chuẩn
  khi mất tay; **không lưu `s_ref` ra bộ nhớ trình duyệt** (không có khóa
  lưu `s_ref`); **không tạo bóng đáp thứ hai**; viewport vẫn 1 cặp bóng
  đáp; bóng đáp đặt từ điểm con trỏ tay; 6 key i18n có ở cả vi + en;
  panel dùng key `layout.handCalib*`.

### 4.2 Hồi quy phát hiện và đã sửa trong lúc làm GĐ2

- Script `verify-vong15-data-policy.ts` fail 1 check sau khi thêm code
  GĐ2: regex cấm của Vòng 15 quét source hand-tracking tìm chuỗi
  `localStorage` — comment của tôi trong panel ("KHÔNG ghi localStorage")
  và trong i18n chứa đúng token đó (chỉ là chữ trong comment, code không
  hề ghi storage). **Đã sửa bằng cách đổi wording comment** ("không ghi
  vào bộ nhớ trình duyệt") — không sửa script Vòng 15. Sau sửa:
  data-policy 49 PASS, 0 FAIL; i18n 256 PASS; hand-depth 126 PASS.

## 5. Điểm chưa xác minh — BẮT BUỘC kiểm bằng tay thật sau merge

1. **Dấu của `n_z` (pháp tuyến lòng bàn tay)** — CHƯA XÁC MINH BẰNG TAY
   THẬT. Luật đóng băng chỉ dùng `|n_z|` nên dấu không ảnh hưởng hành vi
   GĐ2, nhưng dấu phụ thuộc tay trái/phải + ảnh selfie đã lật — cần kiểm
   bằng landmark thật trước khi dùng dấu cho bất kỳ quyết định nào khác
   (ví dụ: phân biệt tay trái/phải ở GĐ3).
2. **Hằng số mapping** — hệ số log `0,63`, vùng chết `0,05`, ngưỡng nhảy
   `25%`, ngưỡng `|n_z| ≥ 0,5`, dải tỉ lệ `[0,4, 2,5]`, ngưỡng ổn định
   hiệu chuẩn `5%`, 3 khung mở lại — đều là giá trị thiết kế từ Vòng 26,
   **chưa hiệu chỉnh bằng tay thật**. Tay to/nhỏ, tay trẻ em, ánh sáng
   lớp học có thể đòi chỉnh số.
3. **Dấu Z của tay ảo** (GĐ1, còn nguyên): landmark z → −bench z là ước
   lượng tốt nhất — cần kiểm bằng tay thật sau merge.
4. **Hiệu chuẩn có dễ làm không**: giữ tay yên 0,5 s có đủ dễ với học
   sinh không; tay run nhẹ (người già/trẻ nhỏ) có bị từ chối liên tục
   không; `s_ref` mặc định có đủ dùng khi không hiệu chuẩn không.
5. **Cảm nhận khi Z đóng băng**: vật đứng yên theo Z trong lúc tay xoay
   cạnh/ra khỏi khung có gây cảm giác "kẹt" khó chịu không; 3 khung mở
   lại (~100 ms) có đủ nhanh không.
6. **Nhiễu cỡ tay khi cầm vật**: khi tay nắm vật, các ngón co lại làm
   `|0−9|`/`|0−5|` thay đổi — `max 3 đoạn` giảm nhạy nhưng chưa đo thực
   tế xem Z có bị trôi khi đang cầm hay không.

## 6. Phần chỉ kiểm được bằng tay thật + camera thật sau merge

- Bấm nút "Hiệu chuẩn tay" bằng tay thật: nút khóa/mở đúng lúc, dòng
  trạng thái đổi đúng (đang hiệu chuẩn → đã hiệu chuẩn / tay chưa ổn
  định), bấm lại thay `s_ref` mới, ra/vào chính xác hơn sau hiệu chuẩn.
- Tay xoay cạnh / ra khỏi khung / lại gần quá / xa quá: Z đóng băng
  (vật không nhảy theo Z), X/cao vẫn đi theo tay, mở lại mượt sau ~100 ms.
- Tay ảo + bóng đáp khi Z đóng băng: bóng đứng yên theo Z, không nhảy.
- Cảm giác tổng thể: ra/vào mượt, không giật, không "kẹt" khó chịu.
- Nhiều cỡ tay / tay trái / ánh sáng lớp học / chuyển động nhanh.

## 7. Ranh giới GĐ2 → GĐ3 (KHÔNG làm ở GĐ2)

- 2 tay, zoom 2 tay (G7), cầm 2 tay (G9), tay neo — GĐ3.
- HUD đo (độ trễ, FPS, inference) + nấc degrade cuối — GĐ4.
- Xoay + kéo rời — GĐ5.
- Nối đường thả tay với `findFreeBenchLanding` của Vòng 25 (R10) — vòng
  sau.
