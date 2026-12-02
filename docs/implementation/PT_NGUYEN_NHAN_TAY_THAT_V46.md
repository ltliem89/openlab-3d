# Phân tích nguyên nhân gốc — tay thật LẦN 2 trên bản V46

- Ngày: 28/11/2026. Bản test: V46 local (zip gửi 17:11, chunk 1.004.600 B).
- Người test: user, tay thật, lần 2. Phản hồi 4 điểm lúc ~17:17:
  (1) tay không lấy được đồ trên kệ; (2) di chuyển chậm quá;
  (3) tay đưa vào to ra thì tay ảo phải đi vào, di chuyển rộng hơn, kể cả mở
  cả màn hình vào chỉnh khu vực nút bấm; (4) xoay và phóng to yếu quá,
  tăng/giảm chưa nhanh.
- Phương pháp: chỉ đọc code/doc thật trong `~/workspace/openlab-3d-v250-run`,
  trích đúng file:dòng + hằng số. Không sửa code, không chạy lại kiểm định.
- Kết luận ngắn: **không phải 1 lỗi, mà là 4 cơ chế khác nhau cùng hỏng** —
  và kiểm định tổng hợp (synthetic) của V46 mù đúng 3 chỗ: nó tự điền sẵn
  tỉ lệ cỡ tay, tự điền sẵn tư thế ngón lý tưởng, và không bao giờ đo tốc
  độ/trễ trên máy thật. Vì vậy 95/0 vẫn pass trong khi tay thật fail cả 4 điểm.

## §0. Bản đồ chuỗi tay (để đọc 4 mục dưới)

```
Camera 30 fps (HandTrackingController.ts: getUserMedia frameRate ideal 30)
  → detectForVideo mỗi khung video (median inference → drop-frames / hạ cấp CPU)
  → trackHand (HandCameraPanel.tsx): handSizePx → DepthTrustTracker (đóng băng Z)
      → benchPointFromHand (map X/Z/cao) → clampHandDelta (kẹp tốc độ)
      → OneEuroFilter X 1,0 Hz / Z 0,5 Hz / H 1,0 Hz
  → HandIntentMachine (pose + tỉ lệ chụm + giữ 150 ms → 'grab')
  → App handleHandEvent (App.tsx:2784) → applyHandEvent (handSession.ts:585)
      → findNearestHandTarget (bán kính 20 cm) → commit vị trí vật, thưa 100 ms
  → Tầng trực quan: 'openlab:hand-cursor' mỗi khung → LabViewport3D vẽ tay ảo
```

Điểm mấu chốt để hiểu cả 4 mục: **tay ảo (trực quan) đi theo khung hình, còn
VẬT ĐANG CẦM (logic) chỉ commit thưa 100 ms** (handSession.ts:671) và bị kẹp
tốc độ 1,0 m/s. Tay ảo có thể trông mượt mà vật vẫn ì — user cảm nhận đúng
cả hai tầng.

---

## §1. Lấy đồ kệ — tay không chạm được vật dù script 95/0

### 1.1 Chuỗi điều kiện cầm vật trên kệ (đủ cả 5 cửa mới cầm được)

| # | Điều kiện | Code | Giá trị |
|---|-----------|------|---------|
| 1 | Tay ở vùng kệ: Z ≤ −0,40 m VÀ cao ∈ [0,05, 0,25] m | `isShelfZone`, handMath.ts:367-376 | `SHELF_ZONE_Z_M = -0.4`, `SHELF_ZONE_HEIGHT_MIN_M/MAX_M = 0.05/0.25` |
| 2 | Z dính mặt phẳng kệ: Z_ước-lượng ≤ −0,44 m VÀ cao ∈ [0,05, 0,25] m → Z = −0,450 m | `benchPointFromHand`, handMath.ts:430-433 | `SHELF_SNAP_Z_M = -0.44`, `SHELF_Z_M = -0.45` |
| 3 | Vật trên kệ chỉ là đích khi tay đang ở vùng kệ | `findNearestHandTarget`, handSession.ts:324-328 | `attachmentSlot === 'shelf' && !inShelfZone → continue` |
| 4 | Khoảng cách tới tâm vật < 20 cm (cao tính 0,5×) | handSession.ts:312-342 | `bestD = 0.2`, `dy = (y − heightM) × 0.5` |
| 5 | Tư thế chụm + giữ đủ 150 ms → phát 'grab' | `classifyFingerPose` handMath.ts:463; `HandIntentMachine` handMath.ts:710; `PinchStateMachine` holdMs = 150 | `PINCH_ON_RATIO = 0.3` (handMath.ts:42), pose 'pinch' bắt buộc 3 ngón giữa/áp út/út XÒE |

Chỉ cần **một** cửa đóng là không cầm được — và trên tay thật, cửa 1, 2 và 5
đều có vấn đề cùng lúc (xem 1.2–1.4).

### 1.2 Cửa 1+2: để tới được kệ, tay phải ở xa camera gấp ~2 lần khoảng cách hiệu chuẩn — ngoài tầm với thực tế

Chiều sâu từ cỡ tay (handMath.ts:347-350):

```ts
r = ln(s / sRef);  if (|r| < 0.05) giữ Z cũ;  Z = clamp(r × 0.63, ±0.4875)
```

- `HAND_DEPTH_LOG_K = 0.63` (handMath.ts:295), `HAND_DEPTH_DEADZONE = 0.05`
  (handMath.ts:297).
- Muốn Z ≤ −0,44 m (đủ dính kệ): cần `ln(s/sRef) ≤ −0,44/0,63 = −0,698`
  → **`s/sRef ≤ 0,497` — tay phải nhỏ còn một nửa so với lúc hiệu chuẩn**,
  tức xa camera gấp ~2 lần khoảng cách hiệu chuẩn.
- `sRef` mặc định = `0,19 × videoWidth` = 0,19 × 640 ≈ **121,6 px**
  (handMath.ts: `DEFAULT_HAND_SIZE_REF_RATIO = 0.19`; HandCameraPanel.tsx dùng
  `sRef = st.sRef ?? 0.19 × vw`). Nếu user không bấm nút hiệu chuẩn, sRef là
  con số này.
- Ước lượng thực tế: lòng bàn tay |0−9| dài ~10 cm; ngồi cách laptop ~60 cm,
  khung 640 px, tay cho `handSizePx ≈ 85–95 px` → s/sRef ≈ 0,70–0,78
  → **Z ≈ ln(0,74) × 0,63 ≈ −0,19 m** — mới tới nửa đường ra kệ.
  Muốn s/sRef ≤ 0,497 thì tay phải ở ~110–120 cm khỏi camera, tức **sau lưng
  người ngồi** — vừa ngoài tầm tay, vừa sắp ra khỏi khung hình.

**Bẫy kép (double bind) với điều kiện cao:** cao = `(0,7 − lm9.y) × 0,875`
(handMath.ts:355). Vùng kệ đòi cao ∈ [0,05, 0,25] → lm9.y ∈ [0,414, 0,643]
(giữa khung hình). Nhưng khi user với tay ra xa về phía kệ, tay thường **vươn
lên cao trong khung hình** (lm9.y nhỏ → cao > 0,25 m) → rớt khỏi vùng kệ dù Z
đã đủ sâu. Hai điều kiện Z-sâu và cao-thấp kéo ngược nhau trong tư thế với tay
thật.

**Đóng băng Z càng khóa chặt:** `DepthTrustTracker` (handMath.ts:796-801)
đóng băng Z khi s nhảy > 25%/khung (`HAND_DEPTH_JUMP_MAX = 0.25`), lòng bàn
tay xoay cạnh (`|nz| < 0,5`), tay ra khỏi khung, hoặc s/sRef ngoài [0,4, 2,5];
mở lại cần **3 khung liên tiếp** đều đạt (`HAND_DEPTH_RESTABLE_FRAMES = 3`).
User với tay nhanh về phía kệ → s co nhanh > 25%/khung → Z đóng băng đúng lúc
cần nó chạy nhất. (V46 §5 cho kệ dính Z bất chấp freezeZ — nhưng chỉ khi
`zDepth` đã ≤ −0,44, tức chỉ cứu được khi đã tới nơi, không giúp đi tới nơi.)

### 1.3 Cửa 5: chụm thật bị máy trạng thái tư thế loại — dù tỉ lệ chụm đã đạt

`classifyFingerPose` (handMath.ts:463):

```ts
if (pinchRatio < 0.30 && middleExt && ringExt && pinkyExt) return 'pinch';
```

'pinch' bắt buộc **3 ngón giữa/áp út/út XÒE** (mỗi ngón |đầu−MCP| > 0,5 × cỡ tay).
Nhưng người thật chụm ngón cái + ngón trỏ để nhón đồ thì 3 ngón kia **thường
cuộn lại** → pose = 'other', không phải 'pinch'.

`HandIntentMachine` (handMath.ts:710) chỉ vào 'grab-intent' khi
`pose === 'pinch' && pinchRatio < 0,30`, rồi `PinchStateMachine` giữ đủ 150 ms
mới phát 'grab'. Tức là: **tỉ lệ chụm có đạt 0,20 đi nữa, tay thật vẫn không
cầm được nếu 3 ngón kia cuộn** — đúng kiểu nhón đồ trên kệ (tay vươn xa, ngón
co lại để nhón).

### 1.4 Vì sao script V46 95/0 mà vẫn mù cả 3 chỗ trên

Script `scripts/verify-vong46-tay-t1.ts` (94 check) tự điền đầu vào lý tưởng:

- Dòng 235: `benchPointFromHand(lm9(0.5, 0.542), 49, 100, 0)` — **tự điền
  s = 49 px, sRef = 100 px, tức s/sRef = 0,49 đúng ngưỡng cần thiết**, rồi kiểm
  Z có dính −0,450 m không. Script không bao giờ hỏi: tay thật ở laptop có
  cho ra s/sRef = 0,49 được không, trong khi vẫn giữ lm9.y = 0,542 và lòng bàn
  tay không xoay cạnh.
- Các check `findNearestHandTarget` (dòng 283…) **tự điền sẵn BenchPoint**
  `P_SHELF = {x: 0.1, z: -0.45, heightM: 0.138}` (dòng 184) — tức giả định tay
  ĐÃ ở vùng kệ, rồi kiểm vật kệ có được chọn không. Chuỗi "tay thật → điểm
  tay ở vùng kệ" không được kiểm.
- Không có check nào qua `classifyFingerPose` với landmark chụm-thật (3 ngón
  cuộn) — fixture dùng tư thế lý tưởng nên cửa pose luôn mở.

Nói cách khác: V46 kiểm chứng **logic sau khi đã có điểm tay đúng**, không kiểm
**điểm tay thật có tới được vùng kệ hay không** và **chụm thật có qua được máy
trạng thái hay không**.

### 1.5 Hướng sửa (cho vòng tay tiếp theo)

1. **Nới đường tới kệ, đừng bắt tay đi xa gấp đôi:** hạ `SHELF_SNAP_Z_M`
   (hiện −0,44) hoặc tăng `HAND_DEPTH_LOG_K` (hiện 0,63) cho vùng xa, hoặc
   tốt nhất: **dính kệ theo X + cao chứ không chỉ theo Z sâu** — tay ở mép sau
   bàn (Z ≤ −0,40) và cao trong dải kệ thì coi như đã ở kệ (mặt phẳng kệ đã
   biết, không cần ước lượng Z từ cỡ tay nữa — đúng tinh thần V46 §5).
   Kèm nới dải cao kệ (hiện [0,05, 0,25] quá hẹp cho tư thế với tay).
2. **Nới cửa pose:** cho 'pinch' chỉ cần tỉ lệ chụm + 1 trong 3 ngón kia xòe,
   hoặc dùng riêng `PinchStateMachine` (chỉ tỉ lệ) để phát grab và dùng pose
   chỉ để phân biệt nắm đấm. Ghi rõ: nắm đấm vẫn phải bị loại (tỉ lệ hiệu dụng
   = 1,0 khi pose 'fist' — handMath.ts, máy ý định).
3. **Đo thực M3 trước khi sửa xong:** 10 lần lấy cốc trên kệ, ghi lại s/sRef,
   lm9.y, pose, màu tay (cam nhạt/đặc) từng lần — để biết cửa nào đóng nhiều
   nhất, sửa đúng cửa đó. Không sửa rồi chỉ chạy lại script cũ.

---

## §2. Di chuyển chậm — ngân sách trễ cộng dồn qua 5 tầng, không phải 1 chỗ

### 2.1 Các thành phần gây trễ (theo thứ tự thời gian)

| Tầng | Cơ chế | File:dòng | Số liệu |
|------|--------|-----------|---------|
| A. Inference | Camera khóa 30 fps; detectForVideo mỗi khung video mới | HandTrackingController.ts: `getUserMedia({frameRate: {ideal: 30, max: 30}})` | Chu kỳ khung 33 ms; trung vị inference trên máy user **chưa từng được đo** (HUD `?perf=1` đã nhờ user đọc từ 28/11, chưa có số) |
| B. Hạ cấp tự động | Trung vị > 50 ms → bỏ khung xen kẽ (còn 15 Hz); > 100 ms → hạ CPU 320×240; > 150 ms kéo dài 2 s → nấc cuối 240×180 @ 15 Hz | handMath.ts: `HAND_DROP_FRAME_MEDIAN_MS = 50`, `HAND_DEGRADE_MEDIAN_MS = 100`, `HAND_ULTRA_DEGRADE_MEDIAN_MS = 150` (dòng ~182-280); HandTrackingController.ts: vòng lặp `loop()` | Nếu máy user rơi vào nấc bỏ khung, mọi tầng sau nhận dữ liệu 15 Hz — trễ tăng gấp đôi mà không báo rõ cho user |
| C. Làm mượt One Euro | X 1,0 Hz, **Z 0,5 Hz**, H 1,0 Hz; beta = 0 (không tăng tốc theo vận tốc) | handMath.ts: `OneEuroFilter` mặc định `minCutoff = 1.0, beta = 0`; HandCameraPanel.tsx:164-166 (`filterZ: new OneEuroFilter(0.5)`) | Z 0,5 Hz → alpha ≈ 0,094/khung ở 30 fps → hằng số thời gian ≈ 0,32 s. X 1,0 Hz → ≈ 0,16 s. Tức tay dừng rồi, tay ảo còn trôi ~0,2–0,3 s nữa mới tới nơi |
| D. Kẹp tốc độ tay | Delta mỗi khung kẹp ở **1,0 m/s (X/Z), 0,6 m/s (cao)** | handMath.ts:301-302 `HAND_MAX_SPEED_XZ_MPS = 1.0`, `HAND_MAX_SPEED_H_MPS = 0.6`; `clampHandDelta` dòng 498-500 | Tay người vung nhanh dễ đạt 2–3 m/s. Mọi chuyển động nhanh hơn 1 m/s đều bị cắt ngọn — tay ảo **đi chậm hơn tay thật một cách có chủ ý trong code**, rồi đuổi theo sau |
| E. Máy trạng thái + commit logic | Chụm giữ đủ 150 ms mới cầm; buông xác nhận 100 ms; **vị trí vật đang cầm commit thưa 100 ms** | handMath.ts: `PinchStateMachine` holdMs = 150, `HAND_RELEASE_CONFIRM_MS = 100` (dòng 306); handSession.ts:671 `if (now - grab.lastCommitMs < 100) return` | Vật đang cầm cập nhật logic tối đa 10 Hz. Tay ảo (trực quan) đi theo khung hình qua `'openlab:hand-cursor'`, nhưng vật thì ì ở 10 Hz — user thấy vật "lết" sau tay |

**Ngân sách trễ cảm nhận (ước tính, chưa đo):** inference (30–80 ms, tùy máy)
+ lọc One Euro (160–320 ms) + kẹp tốc độ (trôi thêm khi vung nhanh)
+ commit logic (tới 100 ms) ≈ **300–500 ms**, vượt xa mục tiêu < 150 ms của
lộ trình Iron Man. Con số "độ trễ cảm nhận ~120–200 ms" trong
HAND_ROADMAP_IRONMAN.md là ước tính cũ, chưa đo trên máy user — thực tế
có thể tệ hơn.

### 2.2 Vì sao user cảm thấy "chậm" chứ không phải "giật"

- Không có tầng nào làm rơi khung hay nhảy vị trí — mọi tầng đều **làm mượt
  bằng cách đi chậm lại**: lọc nặng (C), kẹp tốc độ (D), commit thưa (E).
  Kết quả là chuyển động mượt nhưng trễ pha — đúng triệu chứng user mô tả
  ("di chuyển chậm quá", không phải "giật/lag").
- Riêng chiều sâu (Z) chậm nhất: lọc 0,5 Hz + đóng băng Z (xem §1.2) + kẹp
  1,0 m/s — ba lớp cùng ghìm một trục.

### 2.3 Hướng tăng tốc (cho vòng tay tiếp theo)

1. **Đo trước, tune sau:** lấy trung vị inference + `latencyMs` tay→vật từ HUD
   `?perf=1` trên máy user (perfStats.ts: `latencyMs`) — không có số này thì
   mọi tune đều đoán mò. Nếu median > 50 ms, ưu tiên giảm tải inference
   trước (độ phân giải/điểm lấy mẫu), không phải tăng gain map.
2. **Tăng beta One Euro** (hiện beta = 0): cho lọc mở rộng khi tay di chuyển
   nhanh, thu hẹp khi tay đứng yên — giảm trễ pha mà vẫn chống nhiễu khi dừng.
   Chỉ tune sau khi có số đo M6.
3. **Nới kẹp tốc độ tay** `HAND_MAX_SPEED_XZ_MPS` 1,0 → 1,5–2,0 m/s (kèm giữ
   kẹp 0,5 m/s khi cầm 2 tay — `speedScale = 0,5`, handMath.ts, G9) và **rút
   commit logic 100 ms → 50 ms** (handSession.ts:671) sau khi đo thấy ổn.
   Hai hằng này là "phanh tay" trực tiếp nhất của cảm giác chậm.
4. **Tầng trực quan đã đúng hướng** (tay ảo theo khung hình, không chờ commit
   100 ms — HandCameraPanel.tsx, comment GĐ1) — giữ nguyên, đừng "sửa" nó
   thành đồng bộ với logic.

---

## §3. Chiều sâu — dấu map ngược với trực giác user + dải Z bị nén + chưa có đường ra nút bấm DOM

### 3.1 Map độ to tay → Z hiện tại làm thế nào

- `depthFromHandSize` (handMath.ts:347-350): `Z = ln(s/sRef) × 0,63`, kẹp ±0,4875.
  **Tay to ra (lại gần camera) → s > sRef → Z+ (về phía mép GẦN của bàn, phía
  người xem). Tay nhỏ lại (xa camera) → Z− (về phía mép SAU/kệ).**
- Cao không lấy từ cỡ tay nữa (mapper cũ `landmarkToBench` đã deprecated):
  cao = `(0,7 − lm9.y) × 0,875` (handMath.ts:355) — tay lên cao trong ảnh thì
  vật lên cao.
- X = `(0,5 − lm9.x) × 2 × 1,20` (handMath.ts, `benchPointFromHand`) — hết
  khung hình ngang = hết chiều rộng bàn 2,4 m.

### 3.2 Dấu map ngược với điều user nói — ứng viên số 1 của mục (3)

User nói: **"tay đưa vào to ra thì tay ảo phải đi vào"** — tay tiến lại gần
camera (to ra trong khung hình) thì tay ảo phải **đi vào** trong không gian
mô phỏng.

- "Đi vào" trong một cảnh 3D nhìn trên màn hình có nghĩa tự nhiên nhất là
  **đi sâu vào trong cảnh, ra xa người xem = Z− (về phía kệ)**.
- Code hiện tại làm ngược lại: tay to ra → Z+ (về phía người xem, mép trước
  bàn). Quyết định GĐ1 ghi rõ "cỡ tay → bench Z (tay lại gần = vật lại gần)"
  — tức nhóm thiết kế đã chốt "lại gần = lại gần người xem", còn user đang
  nói "đưa vào = đi vào trong".
- **Chưa kết luận vội:** "đi vào" cũng có thể được user hiểu là "đi vào phía
  mình" (vật tiến về phía người xem). Nhưng theo ngôn ngữ test lần 1
  ("tay đưa vào thì tay ảo phải đưa vào theo") + lần 2, hướng đọc Z− là
  hợp lý hơn. **Bắt buộc xác nhận bằng tay thật 30 giây trước khi đổi dấu:**
  giữ tay yên, đưa tay lại gần camera, hỏi user "tay ảo đang đi về phía bạn
  hay đi sâu vào trong?" — rồi mới lật dấu `HAND_DEPTH_LOG_K` (hoặc đảo dấu
  trong `depthFromHandSize`). Lật dấu sai còn tệ hơn giữ nguyên.

### 3.3 Dải Z bị nén trong tư thế ngồi thật

Toàn bộ sâu bàn 0,975 m (Z ±0,4875) cần s/sRef ∈ [0,46, 2,17]
(ln ±0,778 × 0,63). Nhưng tay người ngồi trước laptop chỉ di chuyển thoải mái
trong khoảng cách ~40–70 cm khỏi camera → s/sRef chỉ dao động khoảng
[0,86, 1,5] quanh điểm hiệu chuẩn 60 cm → **Z thực tế chỉ chạy khoảng
[−0,10, +0,26] m** — chưa tới một nửa bàn. Phần sâu còn lại (kể cả kệ) đòi
tay phải ra/vào ngoài tầm thoải mái, đúng như §1.2 tính.

Hệ quả: user cảm thấy "di chuyển hẹp" không phải vì clamp tay hẹp
(HAND_LIMIT đã mở tới mép bàn ở V46) mà vì **map log nén toàn bộ bàn vào một
dải cỡ tay mà tay thật ít khi đi hết**. Hướng sửa: tăng `HAND_DEPTH_LOG_K`
cho vùng xa, hoặc map phi tuyến (nhạy hơn ở xa, mịn hơn ở gần), hoặc hiệu
chuẩn 2 điểm (gần + xa) thay vì 1 điểm sRef duy nhất.

### 3.4 "Mở cả màn hình vào chỉnh khu vực nút bấm" — chưa có đường nào đi được

- Tay ảo chỉ sống trong tọa độ bàn (X ±1,20, Z ±0,4875, cao ≤ 0,35 m).
  Các nút/panel DOM (thanh công cụ, bảng điều khiển, nút camera…) nằm ngoài
  hệ tọa độ này.
- Sự kiện `'openlab:hand-cursor'` chỉ có **một** listener là LabViewport3D
  (LabViewport3D.tsx:10257); không có listener nào map vị trí tay → con trỏ
  DOM. **Chế độ con trỏ-tay→DOM chưa hề có code** — Phiên 14 đã quyết cần
  chế độ riêng, chưa làm.
- Đây không phải lỗi mà là **tính năng chưa tồn tại**: cần vòng thiết kế +
  triển khai riêng (map X/Y ảnh → tọa độ màn hình, dwell/click bằng chụm,
  vùng chết quanh mép panel). Không thể "mở rộng clamp" mà tới được nút bấm.

---

## §4. Zoom / xoay yếu — cổng 2 tay có thể chưa từng mở + gain kẹp làm mất phần lớn cử chỉ nhanh

### 4.1 Cổng hiệu năng 2 tay: nghi vấn lớn nhất — có thể zoom/xoay chưa bao giờ được bật trên máy user

`TwoHandGate` (handMath.ts): chỉ bật 2 tay khi **trung vị inference GPU
< 40 ms duy trì liên tục 5 s** (`HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`,
`HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`, cần đủ 30 mẫu). Một chiều (latched);
máy hạ cấp CPU thì tắt + đếm lại từ đầu.

- Nếu trung vị inference trên máy user ≥ 40 ms (rất có thể với laptop cấu
  hình thấp — đúng đối tượng user lo "nhiều máy cấu hình thấp"), **cổng
  không bao giờ mở → numHands giữ 1 → không có tay thứ hai → zoom, xoay vật
  2 tay, cầm 2 tay đều chết hẳn**, không phải "yếu". Triệu chứng test lần 1
  ("không phóng to không gian bằng 2 tay") khớp hoàn toàn với cổng đóng.
- Bằng chứng cần đo ngay: HUD `?perf=1` — trung vị inference + dòng trạng
  thái panel có hiện "2 TAY" không. **Chưa có số này thì mọi bàn về gain
  zoom đều vô nghĩa** — có thể gain đúng mà cổng đóng.
- Lưu ý: cổng chỉ xét khi KHÔNG cầm vật; đang cầm mà cổng bật thì hoãn tới
  lúc buông (`pendingTwoHands`, HandCameraPanel.tsx).

### 4.2 Dù cổng đã mở, gain zoom vẫn làm mất cử chỉ nhanh

`TwoHandZoomTracker` (handMath.ts):

- Vào zoom: 2 tay cùng pose **'open'** (cả 5 ngón xòe — cùng vấn đề cửa pose
  như §1.3, tay xòe thật hiếm khi đủ 5 ngón thẳng) + span đổi > 10% cùng
  chiều liên tục ≥ 200 ms (`HAND_ZOOM_SPAN_CHANGE = 0.1`,
  `HAND_ZOOM_CONFIRM_MS = 200`).
- Đang zoom: `factor = span_khung-này / span_khung-trước`, **kẹp ±3%/khung**
  (`HAND_ZOOM_FRAME_FACTOR_MIN/MAX = 0.97/1.03`), rồi `lastSpan = span`
  (cập nhật theo span thật).
  → **Phần span đổi vượt 3% trong một khung bị vứt bỏ vĩnh viễn.** User mở
  tay nhanh (span tăng 20% trong 0,2 s): chỉ ~1,03^6 ≈ 1,19× được giữ, ~phần
  còn lại mất. Tốc độ tối đa lý thuyết 1,03^30 ≈ 2,43×/s ở 30 fps — nhưng
  chỉ khi user mở tay đều tay 3%/khung trong cả giây; cử chỉ nhanh thực tế
  bị kẹp mất phần lớn.
- Viewport (LabViewport3D.tsx, `handleHandZoom`): kẹp tiếp factor [0,9, 1,1],
  dolly camera (không scale vật — đúng thiết kế), camera goal damp λ=10
  (hằng số thời gian ~100 ms), và **bỏ qua zoom trong 300 ms sau khi user
  xoay/chỉnh camera bằng chuột**.
- Nếu máy rơi vào nấc bỏ khung (15 Hz), tốc độ zoom tối đa còn một nửa.

### 4.3 Xoay vật 2 tay: cùng cổng + kẹp góc + dấu chưa xác minh

`TwoHandRotateTracker` (handMath.ts):

- Vào xoay: **cả 2 tay cùng pose 'pinch'** (cửa pose ×2 — xem §1.3) + giữ đủ
  100 ms (`HAND_ROTATE_CONFIRM_MS = 100`).
- Đang xoay: vùng chết 1°/khung (`HAND_ROTATE_DEADZONE_DEG = 1`), **kẹp
  ±3°/khung** (`HAND_ROTATE_MAX_DEG_PER_FRAME = 3`) → tối đa 90°/s ở 30 fps,
  45°/s ở 15 fps; phần vặn vượt 3°/khung bị vứt (không cộng dồn).
- Đích xoay `decideRotateTarget` (handMath.ts): khi đang cầm, cả 2 điểm chụm
  phải trong 0,20 m quanh tâm vật cầm; khi chưa cầm, vật đích phải là vật
  top-level trên bàn trong 0,20 m quanh trung điểm — **vật trên kệ không bao
  giờ là đích xoay** (slot khác 'bench' bị loại, kèm V45 KT-12-S-1).
- **`HAND_ROTATE_SIGN = -1` là ước lượng ban đầu, chưa xác minh bằng tay thật**
  (handMath.ts, comment thiết kế GĐ5 §2.2): nếu dấu ngược, user vặn tay một
  chiều mà vật xoay chiều ngược — cảm giác "xoay yếu/lạ" có thể một phần do
  dấu sai, không chỉ do kẹp góc.

### 4.4 Xoay KHUNG NHÌN (cử chỉ user mới chốt): chưa có code

- User chốt 28/11: một tay tiến + một tay lùi theo chiều sâu → quẹo phải/trái.
- Grep toàn `src/`: **không có `rotateViewport`**; chỉ có `rotateCameraOffset`
  (LabViewport3D.tsx:439) là helper quay offset camera cho phím mũi tên/chuột.
  Cử chỉ xoay khung nhìn 2 tay chưa có tracker, chưa có listener, chưa có
  ngưỡng — bằng 0, không phải "yếu".
- Thiết kế đã có sẵn: `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md`
  (671 dòng, viết sáng 28/11) — hiệu vi phân độ sâu 2 tay, ngưỡng vào 0,12 /
  ra 0,06, tối đa 60°/s, bảng phân xử twist/zoom/viewport-rotate 9 hàng.
  Vòng triển khai (V49) chỉ việc làm theo, không thiết kế lại.

### 4.5 Hướng sửa (cho V48/V49)

1. **Đo cổng trước:** `?perf=1` — trung vị inference + trạng thái "2 TAY".
   Nếu median ≥ 40 ms: hạ ngưỡng cổng (ví dụ < 60 ms) hoặc cho 2 tay chạy ở
   chế độ "thử" với video 320×240; đừng để cả cụm 2 tay chết vì một ngưỡng.
2. **Sửa luật mất mát của zoom:** thay kẹp ±3%/khung + `lastSpan = span thật`
   bằng **tích lũy phần thừa** (giữ phần span đổi chưa kịp áp, xả dần
   3%/khung) — cử chỉ nhanh vẫn mượt mà không mất độ phóng to. Hoặc tăng kẹp
   lên ±6%/khung khi span đổi nhanh. Đo lại bằng M4.
3. **Xoay vật:** tăng kẹp lên ±5°/khung + xác minh dấu `HAND_ROTATE_SIGN`
   bằng tay thật (vặn 2 tay theo chiều kim đồng hồ, hỏi vật xoay chiều nào).
   Nới cửa pose 'pinch' như §1.5 (áp dụng chung cho cả grab, xoay, zoom).
4. **Xoay khung nhìn:** triển khai theo thiết kế có sẵn (V49), không sửa
   tracker zoom/xoay vật để "kiêm" thêm — 3 cử chỉ 2 tay phải phân xử rõ
   ràng (bảng 9 hàng trong thiết kế), nếu không sẽ tranh nhau.

---

## §5. Bảng 4 nguyên nhân gốc — xếp theo độ chắc chắn

| # | Nguyên nhân gốc | Điểm user | Độ chắc chắn | Bằng chứng mạnh nhất |
|---|-----------------|-----------|--------------|----------------------|
| 1 | **Tới kệ cần s/sRef ≤ 0,497 — tay phải xa camera gấp ~2 lần khoảng cách hiệu chuẩn**, ngoài tầm với thực tế; cộng thêm dải cao kệ [0,05, 0,25] m kéo ngược với tư thế với tay | (1) không lấy được đồ kệ | **Cao** — tính được từ công thức | handMath.ts:347-350 (`Z = ln(s/sRef)×0,63`); SHELF_SNAP_Z_M = −0,44; script V46 tự điền s/sRef = 0,49 (verify-vong46-tay-t1.ts:235) mà không hỏi tay thật có ra được số đó không |
| 2 | **Cửa pose 'pinch' loại chụm thật** (bắt 3 ngón kia xòe; tay thật nhón đồ thì 3 ngón cuộn) → 'grab' không bao giờ phát, dù điểm tay đã đúng | (1) không lấy được đồ kệ (+ cầm nắm khó nói chung) | **Cao** | handMath.ts:463 (`pinchRatio < 0,30 && middleExt && ringExt && pinkyExt`); HandIntentMachine handMath.ts:710 đòi `pose === 'pinch'` |
| 3 | **Cổng 2 tay (median < 40 ms trong 5 s) có thể chưa từng mở trên máy user** → zoom + xoay 2 tay chết hẳn, không phải yếu; cộng thêm kẹp zoom ±3%/khung vứt bỏ phần lớn cử chỉ nhanh | (4) xoay/phóng to yếu | **Cao** (cổng) / **Cao** (kẹp) | handMath.ts: `TwoHandGate`, `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`; `TwoHandZoomTracker` kẹp 0,97–1,03 + `lastSpan = span` thật; test lần 1 "không phóng to được bằng 2 tay" khớp cổng đóng |
| 4 | **Ngân sách trễ cộng dồn ~300–500 ms**: One Euro X 1,0 Hz / Z 0,5 Hz (beta 0) + kẹp tốc độ tay 1,0 m/s + commit vị trí vật thưa 100 ms (+ inference chưa đo, có thể đã rơi vào nấc 15 Hz) | (2) di chuyển chậm | **Cao** | HandCameraPanel.tsx:164-166 (Z 0,5 Hz); handMath.ts:301-302 (1,0 m/s); handSession.ts:671 (commit 100 ms); mục tiêu < 150 ms chưa từng đo trên máy thật |
| 5 | **Dấu map chiều sâu ngược trực giác user**: tay to ra → Z+ (về phía người xem); user nói "đưa vào = đi vào trong (Z−)" | (3) chiều sâu | **Trung bình** — cần xác nhận 30 giây bằng tay thật trước khi lật dấu | handMath.ts:347-350; quyết định GĐ1 "tay lại gần = vật lại gần" vs lời user 28/11 (2 lần test đều nói "đưa vào") |
| 6 | **Dải Z bị nén**: toàn bộ sâu bàn cần s/sRef ∈ [0,46, 2,17]; tư thế ngồi thật chỉ cho ~[0,86, 1,5] → Z thực tế chỉ ~[−0,10, +0,26] m | (3) di chuyển hẹp | **Trung bình** (ước lượng từ khoảng cách ngồi, chưa đo) | Cùng công thức §5#1; cần đo M1 để có số thật |
| 7 | **Xoay khung nhìn = 0 code** (chưa có tracker/listener); xoay vật kẹp ±3°/khung + dấu `HAND_ROTATE_SIGN = −1` chưa xác minh | (4) xoay yếu | **Chắc chắn** (viewport rotate) / **Trung bình** (dấu xoay vật) | Grep `rotateViewport`: 0 kết quả; handMath.ts: `HAND_ROTATE_SIGN = -1` + comment "ước lượng ban đầu" |
| 8 | **Chưa có chế độ con trỏ-tay→DOM** — nút bấm ngoài tọa độ bàn, không thể tới bằng cách nới clamp | (3) mở rộng ra nút bấm | **Chắc chắn** | `'openlab:hand-cursor'` chỉ LabViewport3D nghe (LabViewport3D.tsx:10257); Phiên 14 đã quyết cần chế độ riêng |

Lưu ý: #1 và #2 cùng gây ra điểm (1) — sửa chỉ một cửa thì tay vẫn không
lấy được đồ kệ. #3 và #7 cùng gây ra điểm (4) — phải đo cổng trước rồi mới
bàn gain. #4 là nguyên nhân duy nhất của điểm (2) nhưng là tổng của 4 tầng,
không có "một hằng sửa là xong".

---

## §6. Checklist đo thực cần user làm (trước/kèm vòng sửa — nhóm M1–M6, Phiên 14 §6.2)

Đo trên **máy user, bản V46 local**, camera laptop thường dùng, ngồi tư thế
bình thường. Ghi kèm: khoảng cách ngồi (~cm), ánh sáng, tay trái/phải.

### 6.1 Bắt buộc trước mọi vòng sửa tay — HUD `?perf=1`

Mở app với `?perf=1`, bật camera, đọc và gửi 4 số (đã nhờ từ 28/11, chưa có):

- [ ] **Trung vị inference (ms)** — quyết định cổng 2 tay có mở được không
      (ngưỡng 40 ms) và máy có rơi vào nấc bỏ khung 15 Hz không (ngưỡng 50 ms).
- [ ] **Delegate (GPU/CPU) + độ phân giải video** (640×480 / 320×240 / 240×180).
- [ ] **`latencyMs` tay→vật (ms)** — độ trễ đầu-cuối thật, đối chiếu ngân sách
      §2.1 (mục tiêu < 150 ms).
- [ ] Dòng trạng thái panel khi giơ 2 tay: có hiện **"2 TAY"** không? (Nếu
      không → cổng đóng, xác nhận §4.1.)

### 6.2 M3 — cầm nắm + di chuyển (cho §1: lấy đồ kệ)

- [ ] 10 lần: chụm tay trên cốc đặt trên kệ → kéo xuống bàn → buông. Ghi mỗi
      lần: **cầm được hay trượt**; lúc trượt thì tay màu gì (xanh / cam nhạt /
      cam đặc — cam nhạt = chụm đã nhận nhưng chưa cầm được vật); s/sRef
      khoảng bao nhiêu lúc tay ở kệ (nếu HUD hiện); tay có phải vươn cao
      trong khung hình không.
- [ ] 1 lần xác nhận hướng chiều sâu (§3.2): giữ tay yên giữa khung, **đưa tay
      lại gần camera**, trả lời 1 câu: "tay ảo đi về phía tôi hay đi sâu vào
      trong?" — câu này quyết định có lật dấu map Z hay không.
- [ ] 1 lần chụm nhón đồ bình thường trên bàn: 3 ngón giữa/áp út/út có xòe
      không, hay cuộn lại? (Quyết định có nới cửa pose §1.3 hay không.)

### 6.3 M4 — zoom 2 tay (cho §4.2)

- [ ] 10 lần: 2 tay xòe hết rồi mở rộng ra → ghi mấy lần thấy khung hình
      phóng to rõ; mấy lần không có gì xảy ra. Ghi span tay lúc bắt đầu/kết
      thúc (nếu đo được) và trạng thái "2 TAY" có hiện không.

### 6.4 M5 — xoay khung nhìn (cho §4.4)

- [ ] Chưa đo được trên bản V46 (chưa có code). Đo sau V49: 10 lần mỗi chiều
      (phải tiến + trái lùi → quẹo phải và ngược lại); tỉ lệ đúng chiều +
      tỉ lệ nhầm với twist vật.

### 6.5 M6 — trễ + mượt trên máy trường (cho §2)

- [ ] Đo sau khi có bản sửa tốc độ: chạy cùng bài M3 trên 1 máy trường thật
      (ghi tên máy/CPU/RAM), so trung vị inference + latencyMs với máy user.

### 6.6 Những gì KHÔNG cần đo lại

- Tay tới mép bàn X ±1,20/Z ±0,4875 (V46 đã khóa bằng synthetic + clamp
  HAND_LIMIT — đo M1 chỉ cần khi nghi clamp sai).
- Màu cam khi chụm (V46 đã khóa: nhạt = chụm-trượt, đặc = cầm được) — chỉ
  ghi màu trong lúc đo M3 như dấu hiệu phụ, không đo riêng.
