# Vòng 26 (HAND-03) — Thiết kế: phân biệt chiều sâu ra/vào với nâng/hạ khi cầm vật bằng tay camera

Ngày: 2026-11-27. Trạng thái: **CHỈ THIẾT KẾ — chưa sửa code.**
Bản sao làm việc: `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–25; battery 2.391 PASS).

## 0. Yêu cầu của người dùng (2026-11-27 ~13:26, diễn đạt lại cho rõ)

> Rà soát vòng cải tiến mới: bật camera nhận diện bàn tay, nắm vật di chuyển
> tới/lui, trái/phải; phân biệt được di chuyển ra/vào (chiều sâu) với nâng/hạ
> vật; khi buông, vật rơi thẳng đứng ngay tại vị trí buông; tương tác mượt mà,
> giống thật nhất, như phim viễn tưởng.

Bốn yêu cầu cụ thể:
1. Bật camera → nhận diện tay → pinch nắm vật → di chuyển tới/lui (ra/vào =
   chiều sâu), trái/phải, lên/xuống (nâng/hạ) → buông.
2. **Phân biệt được** ra/vào (chiều sâu) với nâng/hạ (chiều cao).
3. Khi buông: vật rơi thẳng đứng ngay tại vị trí buông, giữ quán tính tay lúc
   buông rồi rơi theo trọng lực (single-source, preset Earth/Moon/Mars đã có).
4. Mượt mà, giống thật, cảm giác phim viễn tưởng (phản hồi trực quan rõ ràng,
   độ trễ thấp).

## 1. Hiện trạng — mapping hiện tại và chỗ mơ hồ

### 1.1 Mapping hiện tại (đọc từ code thật)

`src/hand-tracking/handMath.ts` — `landmarkToBench(lm9, handSizeNorm)`:

| Trục tay (thật) | Tín hiệu đo | Map sang bàn | Công thức hiện tại |
|---|---|---|---|
| Trái/phải | `lm9.x` (ngang ảnh) | Bench X | `x = (0.5 − lm9.x) × 2 × 1,15` (đảo dấu selfie), clamp ±1,15 m |
| Lên/xuống (thật) | `lm9.y` (dọc ảnh) | **Bench Z (xa/gần)** | `z = (lm9.y − 0.5) × 2 × 0,435`, clamp ±0,435 m |
| Ra/vào (thật, tới gần/xa camera) | Cỡ tay `\|0−9\|` | **Độ cao** | `heightM = clamp((handSize − 0,12) × 2,5, 0, 0,35)` |
| z thô MediaPipe | — | Không dùng | Đúng: nhiễu, không đơn vị thực (ghi trong comment) |

`src/components/hand-tracking/HandCameraPanel.tsx`:
- Cỡ tay tính bằng `Math.hypot(lm[0].x − lm[9].x, lm[0].y − lm[9].y)` — khoảng
  cách 2D trong tọa độ chuẩn hoá (x chia theo chiều rộng ảnh, y chia theo chiều
  cao ảnh — hai đơn vị khác nhau, có méo tỷ lệ khung hình).
- Ba bộ lọc One Euro riêng cho x / z / height (mặc định minCutoff 1,0 Hz,
  beta 0, dCutoff 1,0 Hz).
- Pinch: tỉ lệ `|4−8| / |0−9|`, vào < 0,30, ra > 0,45, giữ 150 ms, nguội
  150 ms (`PinchStateMachine`).
- Tap: pinch < 250 ms + dịch con trỏ < 6 px (tính theo mm bàn × 1000 —
  thực chất là 6 mm, xem §1.3).

`src/App.tsx` — `handleHandEvent` (dòng ~2416):
- `grab`: tìm vật gần nhất trong bán kính 20 cm quanh con trỏ
  (`nearest()`, XZ 2D, không xét cao); lưu `handGrabRef = { instanceId,
  lastCommitMs }`. **Không có grab offset** — vật nhảy tâm về tay ở lần
  commit `move` đầu tiên.
- `move`: commit thưa **100 ms/lần** qua `handleUpdateInstanceTransform`
  (vị trí logic `[handX, heightM, handZ]`, kẹp theo mép bbox vật qua
  `clampToBench`). Không cập nhật Object3D trực tiếp theo từng khung hình.
- `release`: **vy = 0, vx = vz = 0** — rơi thẳng đứng thuần túy tại XZ buông,
  tích phân `stepDrop` với g live (`getLiveGravityMps2()`), `requestAnimationFrame`
  từng bước, kẹp XZ theo mép bbox mỗi bước. **Không giữ vận tốc tay.**
  Nếu là tiêu bản + có `referenceMass` thật thì dispatch đồng bộ
  `openlab:cylinder-drop-check` (source `'hand'`) để LabViewport3D kiểm tra
  dock vào ống đong qua `decideHandCylinderDrop` (XZ < 0,105 m, khẩu độ
  32/26 mm, đáy 0,016 m) — có verdict thì rơi đúng tâm ống và dock
  `inside-vessel` khi chạm đáy (Vòng 16 §1).
- `tap`: chọn vật / mở mạng chỉ dẫn (double-tap).

`src/hand-tracking/HandTrackingController.ts`: 1 tay, VIDEO mode,
640×480, 30 fps (Vòng 16 HAND-02 khóa frameRate), GPU delegate → CPU
fallback + 320×240 khi trung vị inference > 100 ms, bỏ khung xen kẽ khi
> 50 ms, `visibilitychange` tạm dừng.

### 1.2 Chỗ mơ hồ cốt lõi (vì sao yêu cầu #2 chưa đạt)

Người dùng ngồi trước laptop, camera nhìn thẳng vào tay. Tay chuyển động
trong 3 chiều thật: trái/phải (ảnh x), lên/xuống (ảnh y), tới gần/xa camera
(cỡ tay trên ảnh). Mapping hiện tại gán:

- **Tay nâng lên thật (ảnh y giảm) → vật đi XA trên bàn (Z−)**, chứ không
  phải vật bay lên. Ngược trực giác: "nâng tay = nâng vật".
- **Tay đưa tới gần camera (cỡ tay lớn) → vật bay lên cao**, chứ không phải
  vật tiến lại gần người xem. Ngược trực giác: "kéo tay về phía mình = kéo
  vật về phía mình".

Tức là hai trục thật (cao và sâu) đang bị **đổi chỗ cho nhau** so với mô hình
tâm lý của người dùng. Học sinh phải học một quy ước ngược ("muốn nâng vật
thì đưa tay lại gần camera") — vừa khó nhớ, vừa không "giống thật". Đây là
điểm thiết kế Vòng 26 phải sửa, không phải lỗi đo lường.

### 1.3 Các khoảng trống khác (đọc từ code)

1. **Không giữ vận tốc lúc buông** (App.tsx `release`: `vy = 0`). Ném nhẹ
   hay đặt nhẹ đều rơi như nhau — mất cảm giác quán tính.
2. **Không có grab offset / kéo theo delta** — vật nhảy tâm về tay lúc cầm
   (nghiên cứu §2.1 đã cảnh báo: dùng landmark 9 làm neo thì đỡ nhảy lúc
   chụm, nhưng gán thẳng vị trí tâm vật = vị trí tay vẫn nhảy một lần).
3. **Mất tay giữa lúc đang cầm → vật lơ lửng.** `onFrame(null)` trong panel
   chỉ đổi status, không gửi sự kiện gì; `handGrabRef` vẫn giữ, vật đứng yên
   ở vị trí commit cuối — giữa không trung. Đây là trường hợp tệ nhất về mặt
   sư phạm (dạy sai vật lý: vật lơ lửng). Nghiên cứu §3.2 đã cảnh báo.
4. **Buông tức thì khi tỉ lệ pinch vượt 0,45** — không có xác nhận giữ
   (~100 ms) nên pinch nhiễu giữa lúc kéo có thể buông nhầm.
5. **Commit logic 100 ms/lần** — vị trí logic cập nhật ở 10 Hz; vị trí
   hiển thị cũng chỉ đổi theo commit nên cảm giác trễ tay–vật ~100 ms cộng
   thêm vào độ trễ camera + inference. Chưa có đường cập nhật trực quan
   theo từng khung hình như kéo chuột.
6. Cỡ tay tính bằng hypot 2D trên tọa độ chuẩn hoá (méo tỷ lệ khung hình);
   không có hiệu chuẩn theo người dùng — hằng số 0,12 trong công thức cao
   là giá trị chung cho mọi tay, mọi khoảng cách ngồi.

## 2. Thiết kế

### 2.1 Nguyên tắc: tay là "hình đại diện" của vật (hand-as-avatar)

Mỗi bậc tự do thật của tay map sang đúng bậc tự do tương ứng của vật:

| Trục tay (thật) | Tín hiệu đo | Map sang bàn | Lý do |
|---|---|---|---|
| Trái/phải | `lm9.x` | Bench X | Giữ nguyên Vòng 2 — đã đúng trực giác |
| **Lên/xuống** | **`lm9.y`** | **Độ cao (Y)** | **ĐỔI: tay nâng lên = vật bay lên** |
| **Ra/vào** | **Cỡ tay (proxy chiều sâu)** | **Bench Z (xa/gần)** | **ĐỔI: tay kéo về phía mình = vật tiến lại gần** |

Ba tín hiệu độc lập (x, y, cỡ tay) → ba trục độc lập (X, cao, Z). Đây là
toàn bộ ý của yêu cầu #2. Hệ quả: **đây là thay đổi hành vi so với Vòng 2**
— người nào đã quen mapping cũ phải học lại. Không làm công tắc đổi mapping
(hai mapping gây nhầm lẫn, tăng gánh kiểm định gấp đôi); một mapping duy
nhất, đúng trực giác. Cần người dùng chốt ở §7 Q1.

### 2.2 Proxy chiều sâu: cỡ tay chuẩn hoá theo hiệu chuẩn từng phiên

Một camera thường không đo được mét chiều sâu. Tín hiệu duy nhất có tương
quan vật lý là **cỡ tay trên ảnh tỉ lệ nghịch với khoảng cách tay–camera**
(cùng một bàn tay, càng gần camera càng lớn). Thiết kế dùng tỉ lệ logarit —
đúng vật lý của phép chiếu phối cảnh (`kích thước ảnh ∝ 1/khoảng cách`):

**Đo cỡ tay (mới, tính bằng pixel — bỏ hypot chuẩn hoá cũ):**

```
sx = (x0 − x9) × videoWidth        // cổ tay → MCP giữa, theo px
sy = (y0 − y9) × videoHeight
s  = hypot(sx, sy)                 // px; dùng max(|0−9|, |0−5|, |0−17|)
                                   // thay cho |0−9| đơn lẻ để bớt nhạy
                                   // với độ xoè ngón (xem §2.3)
```

**Hiệu chuẩn một lần chạm (mới):**

- Nút "Hiệu chuẩn tay" trong panel. Người dùng giơ tay ở khoảng cách thoải
  mái, lòng bàn tay hướng về camera, bấm nút → lấy **trung vị `s` của 15
  khung hình (~500 ms ở 30 fps)** trong lúc tay ổn định (độ lệch chuẩn
  < 5%) → `s_ref` (px).
- `s_ref` chỉ sống trong bộ nhớ của phiên (ref trong panel), **không ghi
  localStorage, không gửi đi đâu, không lưu sinh trắc** — mỗi lần bật camera
  lại hiệu chuẩn lại (vị trí ngồi/camera thay đổi thì số cũ sai).
- Chưa hiệu chuẩn: dùng `s_ref` mặc định = 0,19 × videoWidth (≈ 122 px ở
  640×480 — điểm giữa dải 0,12–0,26 của công thức cao cũ) và hiện gợi ý
  "Chưa hiệu chuẩn — bấm 'Hiệu chuẩn tay' để ra/vào chính xác hơn". Chức
  năng vẫn chạy, chỉ kém chính xác.

**Công thức chiều sâu (mới):**

```
Z = clamp( ln(s / s_ref) × 0,63 , −0,435 , +0,435 )   // m
```

- `s > s_ref` (tay gần hơn lúc hiệu chuẩn) → Z+ (vật tiến về phía người
  xem, mép gần của bàn). `s < s_ref` → Z− (vật đi xa).
- Hệ số 0,63 m = 0,435 / ln 2: tay lại gần gấp đôi khoảng cách hiệu chuẩn
  (tỉ lệ cỡ tay = 2) thì Z chạm mép gần; tay xa gấp đôi thì chạm mép xa.
  Đối xứng theo log — đúng bản chất `s ∝ 1/d`.
- Vùng chết: `|ln(s/s_ref)| < 0,05` (≈ ±5% cỡ tay ≈ ±3 cm khoảng cách) →
  giữ Z hiện tại, không cập nhật (chống nhiễu đứng yên).
- Z lọc One Euro riêng, minCutoff **0,5 Hz** (làm mượt nặng hơn X/cao
  1,0 Hz — vì Z là trục nhiễu nhất), và chỉ cập nhật khi tín hiệu đáng tin
  (§2.3).

**Ví dụ số (để kiểm bằng tay thật, chưa đo):** `s_ref` = 122 px ở ~60 cm.
Tay 40 cm → s ≈ 183 px → ln(1,5) × 0,63 ≈ +0,26 m. Tay 80 cm → s ≈ 92 px
→ ln(0,75) × 0,63 ≈ −0,18 m. Toàn dải ngồi 40–80 cm bao phủ phần lớn bàn
(±0,435 m) mà không chạm mép đột ngột.

### 2.3 Khi nào KHÔNG tin chiều sâu — đóng băng Z, giữ X/cao

Cỡ tay còn đổi vì lý do khác ngoài khoảng cách: lòng bàn tay xoay nghiêng
(foreshortening — `|0−9|` co lại khi tay xoay cạnh), ngón xoè/khép, tay
chuyển động nhanh mờ. Luật tin cậy (pure, test được):

| Điều kiện | Hành động |
|---|---|
| `s` nhảy > 25% trong một khung hình | **Đóng băng Z** (giữ giá trị cuối), chờ ổn định 3 khung liên tiếp mới mở lại |
| Lòng bàn tay xoay cạnh (pháp tuyến lòng bàn tay không hướng về camera) | **Đóng băng Z**. Pháp tuyến từ `n = normalize((lm5−lm0) × (lm17−lm0))`; tin khi `\|n_z\| ≥ 0,5`. Dấu chính xác của `n_z` (tay trái/phải, ảnh selfie đã lật) phải kiểm bằng landmark thật lúc làm — ghi rõ là điểm chưa xác minh |
| Tay ra khỏi khung (bất kỳ landmark lòng bàn tay nào ngoài [0,05, 0,95]) | **Đóng băng Z**; X/cao vẫn chạy theo landmark còn thấy (nếu còn) |
| Chưa hiệu chuẩn + `s` ngoài dải hợp lý (tỉ lệ `s/s_ref` ngoài [0,4, 2,5]) | **Đóng băng Z** (tay quá xa/gần — ngoài dải thiết kế) |

Khi Z bị đóng băng, X và cao vẫn cập nhật bình thường (hai trục đó không
dùng cỡ tay). Người dùng thấy con trỏ sâu dừng lại — đúng hành vi an toàn:
thà đứng yên còn hơn nhảy lung tung.

### 2.4 Bảng mapping đầy đủ (đề xuất — các hằng số là điểm khởi đầu, cần đo bằng tay thật)

| Trục | Công thức | Dải | Vùng chết | Tốc độ tối đa (kẹp delta/khung) |
|---|---|---|---|---|
| X (trái/phải) | `x = (0,5 − lm9.x) × 2 × 1,15` (giữ Vòng 2) | ±1,15 m | — (One Euro lo) | 1,0 m/s |
| Cao (nâng/hạ) | `h = clamp((0,70 − lm9.y) × 0,875, 0, 0,35)` | 0–0,35 m | Δh < 0,005 m giữ nguyên | 0,6 m/s |
| Z (ra/vào) | `Z = clamp(ln(s/s_ref) × 0,63, −0,435, +0,435)` | ±0,435 m | `\|ln(s/s_ref)\| < 0,05` | 0,6 m/s |
| Pinch | Giữ Vòng 2: vào < 0,30, ra > 0,45, giữ 150 ms, nguội 150 ms | — | — | — |
| Buông | Tỉ lệ > 0,45 **giữ liên tục 100 ms** mới buông (mới — chống buông nhầm do nhiễu) | — | — | — |

Ghi chú công thức cao: tay ở y = 0,70 (thấp, gần mép dưới khung hình) →
vật ở bàn (0 m); tay ở y = 0,30 (cao) → vật ở 0,35 m. Dải y thoải mái khi
ngồi trước laptop khoảng 0,3–0,7 — khớp tầm tay tự nhiên. **Tồn dư nhiễu
chéo (ghi rõ, không giấu):** khi nâng tay, cánh tay quay quanh vai nên tay
cũng dịch nhẹ theo chiều sâu (vài cm) → Z trôi nhẹ theo. Giảm bằng Z lọc
nặng (0,5 Hz) + vùng chết ±5%; phần còn lại chấp nhận ở mức cm — kiểm bằng
tay thật (§6).

### 2.5 Kéo theo delta — không nhảy tâm lúc cầm (sửa khoảng trống §1.3.2)

Lúc `grab`, ghi lại cả hai:

```
grabAnchor = { handPoint, objectPos }   // vị trí tay + vị trí vật lúc chụm
```

Lúc `move`, mục tiêu = `objectPos_grab + (handPoint_now − handPoint_grab)`
(từng trục), rồi kẹp bàn/cao như cũ. Vật bắt đầu di chuyển **từ chỗ nó
đang đứng**, theo đúng delta tay — không nhảy tâm về tay, không nhảy cao
lúc chụm (cao lúc chụm thường ≠ cao vật). Đây cũng là cách kéo chuột vẫn
làm (giữ offset). Áp dụng cho cả X, Z và cao.

### 2.6 Vật lý lúc buông — giữ quán tính, rơi thẳng đứng tại chỗ buông

**Ước lượng vận tốc tay (mới, trong panel):** từ các điểm bàn đã lọc, mỗi
khung hình: `v_inst = (p_now − p_prev) / dt`; làm mượt bằng trung bình trượt
mũ (EMA, α = 0,35) trên ~100 ms gần nhất. Vận tốc gửi kèm sự kiện
`release` (mở rộng kiểu `HandEvent` — xem §5 bước 2).

**Lúc buông (mới, trong App — nhánh `release`):**

```
vx0, vz0 = kẹp(v_tay_x, v_tay_z, ±0,5 m/s)     // ngang
vy0      = kẹp(v_tay_y, −1,0, +1,0 m/s)         // dọc (ném lên giữ được)
y(t):  vy -= g·dt;  y += vy·dt;  chạm 0 → dừng    // stepDrop đã có, thêm vy0
x(t):  vx *= exp(−dt / 0,15);  x += vx·dt        // tắt dần ngang, τ = 0,15 s
z(t):  tương tự vx
```

- Buông nhẹ (v ≈ 0,05 m/s): trôi ngang ≤ ~1 cm — **rơi thẳng đứng ngay tại
  vị trí buông** như yêu cầu #3.
- Vẩy mạnh (v = 0,5 m/s, từ cao 0,35 m, g Trái Đất → thời gian rơi
  ≈ 0,27 s): trôi tối đa ≈ 0,5 × 0,15 × (1 − e^(−0,27/0,15)) ≈ **6 cm** —
  đọc được là "ném nhẹ", không bay khỏi bàn, không phá cảm giác "rơi tại
  chỗ".
- Mặt Trăng (g = 1,62): thời gian rơi từ 0,35 m ≈ 0,66 s → trôi tối đa
  ≈ 7 cm (τ tắt dần chặn lại — không trôi vô hạn dù rơi lâu).
- Kẹp XZ mỗi bước theo mép bbox như hiện tại (`clampToBench`).
- **Giữ nguyên đường dock ống đong (Vòng 16):** có verdict thì XZ rơi đúng
  tâm ống, dock `inside-vessel` khi chạm đáy — verdict thắng quán tính
  (ống đong là đích hẹp, không thể để trôi 6 cm làm lệch).
- **Giữ nguyên số ngộ nhận:** `dropHeightM` cho `CYLINDER_DROP_HEAVY` vẫn
  tính từ `releaseHeightM − 0,016` (như hiện tại), KHÔNG tính từ đỉnh ném
  lên (nếu vy0 > 0) — tránh đổi trigger ngộ nhận vì một thay đổi vật lý
  tay cầm. Ghi rõ trong comment lúc làm.

### 2.7 Mất tay giữa lúc cầm — không bao giờ để vật lơ lửng (sửa §1.3.3)

| Trạng thái | Hành động |
|---|---|
| Mất frame tay (frame null) | Đóng băng vật ở vị trí đã lọc cuối cùng; bắt đầu đếm grace **300 ms** |
| Tay quay lại trong 300 ms | Tiếp tục mượt: neo lại grab từ vị trí hiện tại (không nhảy về chỗ cũ) |
| Quá 300 ms vẫn mất | **Tự buông nhẹ**: gửi sự kiện buông với vận tốc = 0 → vật rơi thẳng đứng tại XZ cuối cùng (như buông tay thật). Panel hiện "Mất dấu tay — đã đặt vật xuống" |
| Tắt camera / unmount panel giữa lúc cầm | Buông nhẹ tương tự trước khi dừng track (không để vật treo) |

Hiện tại không có cơ chế này — đây là sửa bắt buộc của Vòng 26, không phải
tùy chọn.

### 2.8 Mượt mà + cảm giác phim viễn tưởng — ngân sách độ trễ và 2 yếu tố trực quan

**Ngân sách độ trễ (mục tiêu < 150 ms trung vị tay→vật, theo nghiên cứu §5.2):**

| Đoạn | Chi phí | Cách giữ thấp |
|---|---|---|
| Camera 30 fps | ~33 ms | Giữ 30 fps (HAND-02) |
| Inference GPU | ~10–30 ms | Giữ GPU delegate; degrade HAND-02 khi yếu |
| One Euro (X/cao 1,0 Hz, Z 0,5 Hz) | ~10–20 ms | Không tăng minCutoff; Z nặng hơn là có chủ ý |
| Cập nhật trực quan theo khung hình (mới, §2.9) | ≤ 16 ms | Không qua React state |
| Render | ~16 ms | — |
| **Tổng điển hình** | **~90–110 ms** | Dưới mục tiêu 150 ms |
| Commit logic 100 ms | Không tính vào cảm giác tay–vật (chỉ trạng thái logic) | Giữ 100 ms như Vòng 2 |

**Phản hồi trực quan — tối đa 2 yếu tố, đều là vật thể 3D trong khung hình
(không phải nhãn chú thích, nên không tốn ngân sách tối đa 3 nhãn của Vòng 19):**

1. **Con trỏ tay 3D** (mới, trong LabViewport3D): một vòng phát sáng nhỏ +
   chấm tâm tại vị trí tay trong không gian bàn. Vòng **to ra khi tay lại
   gần camera** (tỉ lệ theo `s/s_ref`, kẹp 0,7–1,4×) và **đổi màu khi đang
   cầm** (xanh cyan lúc rê → vàng hổ phách lúc cầm — cùng mã màu với panel
   hiện tại). Người dùng *nhìn thấy* chiều sâu bằng mắt: vòng to = vật
   đang gần mình. Mờ dần khi mất tay.
2. **Bóng đáp (landing ghost)** (mới): một đĩa mờ + đường kẻ mảnh thẳng
   đứng từ vật đang cầm xuống mặt bàn tại XZ hiện tại — chỉ hiện khi vật
   đang cầm và cao > 5 cm. Cho thấy chính xác "buông ra sẽ rơi xuống đâu",
   đúng yêu cầu #3 của người dùng.

Không thêm thanh đo sâu trong panel, không thêm nhãn số 3D (giữ hướng tối
giản: gợi ý chỉ khi kẹt, tối đa 3 nhãn). Panel giữ nguyên dòng trạng thái +
huy hiệu "ĐANG CẦM" đã có, thêm nút "Hiệu chuẩn tay" + một dòng gợi ý hiệu
chuẩn khi chưa hiệu chuẩn.

### 2.9 Hai tầng cập nhật — trực quan theo khung hình, logic commit thưa

- **Tầng trực quan (mới):** trong lúc cầm, panel dispatch vị trí tay đã lọc
  mỗi khung hình qua một kênh nhẹ (event `openlab:hand-cursor` hoặc ref
  chia sẻ — lúc làm chọn theo mẫu sẵn có); LabViewport3D cập nhật trực
  tiếp vị trí Object3D của vật đang cầm + con trỏ tay + bóng đáp, **không
  qua React state**. Lúc làm phải đối chiếu đúng đường kéo chuột hiện có
  trong LabViewport3D (kéo chuột được cho là đã cập nhật Object3D trực
  tiếp — Vòng 2 doc §giới hạn 5) và tái dùng cùng cơ chế, không viết đường
  thứ hai.
- **Tầng logic (giữ):** commit qua `handleUpdateInstanceTransform` thưa
  100 ms/lần như hiện tại + commit cuối lúc buông. Guard, reconcile,
  LabEventLog chỉ đọc tầng logic — không đổi.

## 3. Hiệu chuẩn UX (một lần chạm)

1. Người dùng bấm nút camera (như hiện tại) → panel hiện, trạng thái
   "Đưa tay vào khung hình".
2. Thấy tay ổn định → bấm **"Hiệu chuẩn tay"** (nút mới trong panel) →
   giữ tay yên ~0,5 s → trạng thái "Đã hiệu chuẩn — di chuyển tay để thử
   ra/vào, nâng/hạ".
3. Chưa bấm: dùng `s_ref` mặc định + dòng gợi ý nhỏ (không chặn).
4. Đổi người / đổi chỗ ngồi: bấm lại nút — `s_ref` mới thay số cũ ngay.
5. Không lưu gì ra ngoài bộ nhớ phiên; không thu thập thêm dữ liệu nào so
   với Vòng 2 (video + landmark vẫn chỉ xử lý trên máy, không upload —
   giữ nguyên cam kết Nghị định 13/2023, cần ý kiến nhà trường trước khi
   dùng với học sinh như đã ghi ở Vòng 2).

## 4. Chế độ lỗi

| Tình huống | Hành vi (thiết kế) | Ghi chú |
|---|---|---|
| Mất tay giữa lúc cầm | §2.7: đóng băng 300 ms → tự buông nhẹ tại chỗ | Sửa bắt buộc |
| Ánh sáng yếu | Không đo được trực tiếp (MediaPipe không báo ánh sáng) — dựa vào mất tay (§2.7) + dòng trạng thái "Không thấy tay" đã có | Không bịa chỉ số ánh sáng |
| Tay thứ hai xuất hiện | Giữ `numHands: 1` — tay thứ hai bị bỏ qua (landmarker chỉ trả tay rõ nhất). Ghi rõ trong panel: "Chỉ nhận 1 tay" | Hai tay (span = sâu) để phase sau, theo nghiên cứu §2.3 |
| Chuyển động nhanh, mờ | One Euro + kẹp tốc độ (§2.4) + đóng băng Z khi nhảy cỡ (§2.3) → vật không nhảy theo nhiễu | Vẩy nhanh vẫn giữ quán tính có kẹp (§2.6) |
| Pinch nhiễu giữa lúc kéo | Xác nhận buông 100 ms (§2.4) + hysteresis đã có | — |
| Tay xoay cạnh / nắm đấm | Z đóng băng (§2.3); pinch vẫn tính theo tỉ lệ đã chuẩn hoá | — |
| Máy yếu | Giữ nguyên HAND-02 (drop-frames / CPU + 320×240 / tạm dừng khi tab ẩn) | Z nặng lọc hơn nên khi degrade, Z là trục đầu tiên cảm thấy chậm — chấp nhận, ghi trong doc làm |
| Không có camera / từ chối quyền / HTTP | Giữ nguyên xử lý lỗi hiện tại + chuột/cảm ứng vẫn dùng được đầy đủ | Không đổi |

## 5. File sẽ đổi theo từng bước (lúc làm)

| Bước | File | Việc |
|---|---|---|
| 1 | `src/hand-tracking/handMath.ts` | Hàm pure mới: `handSizePx` (từ landmarks + kích thước video), `calibrateDepthReference` (trung vị 15 mẫu), `depthFromHandSize` (công thức log §2.2 + vùng chết), `heightFromImageY` (§2.4), `estimateReleaseVelocity` (EMA vận tốc), `shouldTrustDepth` (nhảy cỡ + pháp tuyến lòng bàn tay), `clampHandDelta` (kẹp tốc độ), `releaseDrift` (tắt dần ngang §2.6). Kiểu mới `HandVelocity {x,y,z}`. Giữ `landmarkToBench` export để tương thích nhưng đánh dấu deprecated, chuyển panel sang hàm mới `benchPointFromHand`. Không đổi `stepDrop`, `PinchStateMachine`, `decideHandDegradation` |
| 2 | `src/components/hand-tracking/HandCameraPanel.tsx` | Trạng thái hiệu chuẩn (`s_ref` ref + nút + dòng gợi ý); tính `s` bằng px; dùng mapper mới; theo dõi vận tốc; xác nhận buông 100 ms; grace timer 300 ms + sự kiện tự buông; dispatch vị trí trực quan mỗi khung hình. Mở rộng `HandEvent`: `release` thêm `velocity: HandVelocity`; thêm `tracking-lost` (App tự buông). Giữ skeleton overlay + mini preview + prefs Vòng 19/21/22 |
| 3 | `src/App.tsx` | `handGrabRef` thêm `grabAnchor {handPoint, objectPos}` (§2.5); nhánh `move` dùng delta; nhánh `release` dùng vận tốc + tắt dần ngang (§2.6), giữ nguyên đường verdict ống đong + `dropHeightM` tính từ `releaseHeightM` (không đổi trigger ngộ nhận); nhánh `tracking-lost` = buông nhẹ vận tốc 0 |
| 4 | `src/three-runtime/LabViewport3D.tsx` | Con trỏ tay 3D + bóng đáp (§2.8); nhận vị trí trực quan theo khung hình, tái dùng cơ chế kéo chuột hiện có (đối chiếu lúc làm — không viết đường thứ hai) |
| 5 | `src/i18n/vi.ts`, `src/i18n/en.ts` | Key mới: hiệu chuẩn, "mất dấu tay — đã đặt vật xuống", "chỉ nhận 1 tay", gợi ý hiệu chuẩn; đồng bộ vi+en (verify-i18n phải xanh) |
| 6 | `scripts/verify-vong26-hand-depth.ts` (mới) + cập nhật `scripts/verify-hand-tracking.ts` | §6 |

Không đổi: guard WF-01–WF-15, solver khoa học, GUM, trọng lực
(`environmentStore`, preset Earth/Moon/Mars), `cylinderDropCheck.ts`
(số dock giữ nguyên), `HandTrackingController.ts` (chỉ thêm xuất kích
thước video nếu panel cần — không đổi pipeline inference).

## 6. Kế hoạch kiểm định

### 6.1 Script mới `scripts/verify-vong26-hand-depth.ts` (pure, không cần camera)

| Nhóm | Assert |
|---|---|
| Chiều sâu từ cỡ tay | `s = s_ref` → Z = 0; `s/s_ref = 2` → Z = +0,435 (kẹp); `s/s_ref = 0,5` → Z = −0,435; `s/s_ref = 1,5` → Z ≈ +0,26; vùng chết `\|ln(s/s_ref)\| < 0,05` → giữ Z cũ; `s/s_ref` ngoài [0,4, 2,5] → không tin |
| Tách trục (quan trọng nhất) | Chuỗi landmark giả: tay đi lên trong ảnh (y giảm) + cỡ không đổi → cao đổi, Z không đổi; cỡ tăng + y không đổi → Z đổi, cao không đổi; tay sang trái/phải → chỉ X đổi; tay xoay cạnh (pháp tuyến đổi) → Z đóng băng, X/cao vẫn đổi |
| Hiệu chuẩn | Trung vị 15 mẫu (có 1–2 outlier) → `s_ref` đúng; tay không ổn định (độ lệch > 5%) → từ chối hiệu chuẩn, giữ `s_ref` cũ |
| Vận tốc buông | Mẫu vị trí có vận tốc biết trước → `estimateReleaseVelocity` trả đúng ±10%; kẹp ngang ±0,5 m/s, dọc ±1,0 m/s |
| Rơi sau buông | `releaseDrift`: buông nhẹ (vx = 0,05) từ 0,35 m → trôi ≤ 1 cm; vẩy mạnh (vx = 0,5) → trôi ≤ ~7 cm, vẫn trong bàn; vy0 hướng lên → vật lên rồi rơi, vẫn đáp tại XZ (trong sai số trôi); Mặt Trăng g = 1,62 → thời gian rơi dài hơn, trôi vẫn bị chặn bởi tắt dần |
| Grab delta | Neo lúc chụm + delta tay → vật không nhảy tâm về tay (vị trí mục tiêu = vị trí vật cũ + delta) |
| Mất tay | Grace 300 ms: tay quay lại trong 300 ms → tiếp tục không nhảy; quá 300 ms → tự buông, vật đáp tại XZ cuối, không lơ lửng |
| Hồi quy | Suite tay cũ (verify-hand-tracking) + suite thả ống đong Vòng 16 (hand-cylinder-drop) vẫn xanh; `dropHeightM` ngộ nhận vẫn tính từ `releaseHeightM` |

Checkpoint vòng làm: tsc 0, build 0, toàn bộ script verify exit 0, chunk
chính < 1.048.576 B (hiện 973.245 B — còn biên ~75 KB; code mới chủ yếu ở
chunk lazy/panel nên dự kiến tăng nhỏ).

### 6.2 Chỉ kiểm được bằng tay thật + camera thật (sau merge, không test bằng script)

- Hiệu chuẩn có dễ làm không (0,5 s giữ tay yên có khó với học sinh không);
  `s_ref` mặc định có đủ dùng khi chưa hiệu chuẩn không.
- Z có đúng cảm giác không: kéo tay về phía mình 20 cm thì vật tiến lại
  ~đúng 20 cm trên bàn? Nhiễu chéo nâng/hạ ↔ ra/vào ở mức cm nào?
- Tay xoay cạnh / nắm đấm có làm Z nhảy không (luật đóng băng có đủ không).
- Độ trễ tay→vật cảm nhận được (mục tiêu < 150 ms); con trỏ tay 3D + bóng
  đáp có đọc được không, có rối mắt không.
- Pinch có ổn định khi di chuyển theo chiều sâu không (tỉ lệ pinch đổi theo
  cỡ tay? — tỉ lệ đã chuẩn hoá theo cỡ tay nên về lý thuyết không đổi, cần
  kiểm thật).
- Ánh sáng lớp học thật, tay học sinh nhiều cỡ tuổi, tay trái, chuyển động
  nhanh, tay thứ hai lọt vào khung.
- Mặt Trăng/Mặt Trời: cảm giác rơi chậm có đúng không (g đã có sẵn).
- Không có camera thật ở máy kiểm định — như mọi vòng tay trước, phần này
  bắt buộc kiểm sau merge.

## 7. Câu hỏi cần người dùng chốt trước khi làm

| # | Câu hỏi | Đề xuất của mình | Vì sao hỏi |
|---|---|---|---|
| Q1 | **Đổi mapping trục?** Tay nâng lên = vật bay lên; tay kéo về phía mình = vật tiến lại gần (thay mapping Vòng 2: tay lên = vật đi xa, tay lại gần = vật bay lên). | **Đổi** (đây chính là yêu cầu "phân biệt ra/vào với nâng/hạ"). Không làm công tắc hai mapping. | Đổi hành vi người dùng có thể đã quen từ Vòng 2 — quyết định thuộc UX lớn |
| Q2 | **Buông nhẹ hay được ném?** Buông nhẹ → rơi thẳng đứng tại chỗ; vẩy mạnh → giữ quán tính, trôi tối đa ~6 cm. Hay buông luôn rơi thẳng đứng tuyệt đối (vận tốc ngang = 0 mọi lúc)? | **Giữ quán tính có kẹp + tắt dần** (§2.6) — vừa "giữ quán tính" vừa "rơi tại chỗ buông" trong sai số ~1 cm khi buông nhẹ | Người dùng yêu cầu cả hai ("giữ quán tính" và "rớt ngay vị trí buông") — hai ý này chỉ hoà hợp được bằng kẹp + tắt dần |
| Q3 | **Hiệu chuẩn:** nút bấm một lần chạm trong panel (người dùng chủ động), hay tự hiệu chuẩn khi thấy tay ổn định lần đầu (không cần bấm)? | **Nút một lần chạm**, có `s_ref` mặc định dự phòng khi chưa bấm | Tự động thì tiện nhưng âm thầm lấy "số đo tay" — nút bấm rõ ràng và minh bạch hơn với dữ liệu sinh trắc |
| Q4 | **Phản hồi trực quan:** con trỏ tay 3D (to theo sâu, đổi màu khi cầm) + bóng đáp (đĩa mờ + kẻ dọc) — 2 yếu tố, không thêm nhãn? | **Đồng ý làm 2 yếu tố này** | Thuộc hướng tối giản chú thích của người dùng — cần xác nhận 2 yếu tố 3D này là đủ và không bị coi là "chú thích dư thừa" |
| Q5 | **Giữ 1 tay?** Tay thứ hai vẫn bị bỏ qua; span hai tay để chỉnh sâu để phase sau. | **Giữ 1 tay** | Thêm tay thứ hai tăng gấp đôi tải inference + nguy cơ che khuất; nghiên cứu cũng xếp phase sau |

## 8. Giới hạn đã biết (ghi trước, không giấu)

- **Chiều sâu là proxy, không phải đo thật.** Một camera thường không đo
  được mét chiều sâu; `s/s_ref` tương quan với khoảng cách nhưng cũng đổi
  theo góc xoay tay, độ xoè ngón, ánh sáng. Z là trục kém chính xác nhất
  theo thiết kế — luôn kẹp trong bàn, luôn có luật đóng băng. Không tuyên
  bố độ chính xác mét nào khi chưa đo bằng tay thật.
- **Nhiễu chéo nâng/hạ ↔ ra/vào** ở mức cm (§2.4) — chấp nhận, kiểm thật.
- **Vật thả bằng tay vẫn có thể đáp chồng lên vật khác** (giới hạn Vòng 2
  #3): đường rơi tay không đi qua `findFreeBenchLanding` của Vòng 25
  (chỉ reconcile lưới dùng). Có thể nối vào vòng sau — ngoài phạm vi Vòng 26.
- **Dấu pháp tuyến lòng bàn tay** (§2.3) và **hằng số mapping** (§2.4) là
  điểm khởi đầu chưa đo — bắt buộc hiệu chỉnh bằng tay thật sau merge.
- **Độ trễ < 150 ms là mục tiêu thiết kế**, chưa đo được ở máy kiểm định
  (không camera thật).
- Pháp lý: camera với học sinh vẫn cần ý kiến nhà trường (Nghị định
  13/2023 Điều 20) trước khi dùng trong lớp — như đã ghi từ Vòng 2, không
  thay đổi ở vòng này.
