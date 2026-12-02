# NCKH — Tay: tốc độ & độ trễ di chuyển

- Ngày: 2026-11-28. Nghiên cứu viên #2 — góc **tốc độ & độ trễ di chuyển**.
- Bản sao làm việc: `~/workspace/openlab-3d-v250-run`. Chỉ đọc code/doc, chỉ viết file này; không sửa code/script/file cũ.
- Nền tảng: `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md` (phân tích nguyên nhân gốc — file này **không viết lại** các kết luận của PT, chỉ đào sâu mục §2 của PT: ngân sách trễ 5 tầng), `HAND_ROADMAP_IRONMAN.md` (§4 ngân sách < 150 ms, §4.2 thang tối ưu, GĐ4), `HAND_GD4_PERF.md` (§6.4 giữ β = 0 vì chưa có số đo), `INTL_VONG46_TAY_T1.md`, biên bản Phiên 14.
- Trạng thái số đo: **chưa có một số đo thật nào trên máy user hay máy trường** — trung vị inference, `latencyMs`, render FPS, độ trễ đầu-cuối đều chưa từng được đọc từ HUD `?perf=1` (PT §6.1 đã nhờ user đọc từ 28/11, chưa có số). Mọi con số ms trong file này là **ngân sách tính từ hằng số code**, không phải số đo; chỗ nào là tính toán thì ghi rõ là tính toán.

## §0. Kết luận ngắn (đọc 1 phút)

1. **Không có một tầng "thủ phạm" duy nhất — có hai chế độ khác nhau.** Trên máy còn chạy GPU ~30 ms/khung, tầng nặng nhất là **One Euro trục Z 0,5 Hz (τ ≈ 0,32 s, ổn định 95% ≈ 0,95 s)** — lớn hơn inference + commit cộng lại. Trên máy yếu đã rơi vào thang hạ cấp, tầng nặng nhất là **inference + dây chuyền hạ cấp**: inference 100–150 ms/khung vừa cộng thẳng vào trễ, vừa ép toàn bộ chuỗi xuống 15 Hz, khiến mọi tầng sau nhận dữ liệu thưa gấp đôi.
2. **`latencyMs` trên HUD `?perf=1` KHÔNG đo độ trễ tay→vật đầu-cuối.** Nó chỉ đo từ lúc panel dispatch sự kiện cursor tới lúc viewport ghi xong Object3D (thường < 1 khung hình) — tức là nó bỏ qua đúng 4 tầng nặng nhất (camera, inference, One Euro, kẹp tốc độ). Đọc `latencyMs` nhỏ mà kết luận "hệ thống nhanh" là sai phép đo. Phải đo đầu-cuối bằng cách khác (xem §7).
3. **Vật "lết" sau tay không phải do commit 100 ms.** Vật đang cầm được dẫn **trực quan theo từng khung hình** (damp λ = 14), không chờ commit logic; cảm giác "lết" tới từ **One Euro (τ 0,16–0,32 s) + damp λ = 14 (τ ≈ 0,07 s) + kẹp tốc độ 1,0 m/s** — tức là sửa commit 100 ms → 50 ms một mình sẽ **không làm hết cảm giác này**. Thứ tự sửa đúng là: lọc → kẹp tốc độ → damp trực quan → commit (xem §6).

## §1. Bản đồ chuỗi tay — 5 tầng trễ + 2 tầng trực quan (bằng chứng file:dòng)

Chuỗi theo thứ tự thời gian (mỗi khung hình đi qua tất cả):

```
Camera 30 fps
  → [A] Inference detectForVideo (main thread, cùng thread render)
  → [B] Hạ cấp tự động (trung vị 30 khung → bỏ khung / CPU 320×240 / ultra 240×180 @15 Hz)
  → [C] trackHand: DepthTrust → benchPointFromHand → clampHandDelta (kẹp tốc độ)
        → One Euro X 1,0 Hz / Z 0,5 Hz / H 1,0 Hz (β = 0)
  → [D] Máy trạng thái ý định: chụm giữ 150 ms → 'grab'; buông xác nhận 100 ms
  → [E] Logic App: applyHandEvent 'move' commit thưa 100 ms (vật), 'rotate' commit thưa 100 ms
  → [V] Tầng trực quan (song song với E, không chờ E):
        'openlab:hand-cursor' mỗi khung → tay ảo + vật đang cầm (damp λ = 14)
```

| Tầng | Code (file:dòng) | Hằng số | Vai trò trong trễ |
|---|---|---|---|
| A. Camera + inference | `HandTrackingController.ts:148-150` (640×480, frameRate ideal/max 30); `:262-275` (`detectForVideo` đồng bộ trong vòng `loop()` rAF) | Chu kỳ khung 33 ms | Tuổi dữ liệu 0–33 ms + thời gian inference (chưa đo; GPU 10–30 ms, CPU 30–80 ms theo nghiên cứu 26/11) |
| B. Hạ cấp tự động | `handMath.ts:218-221` (ngưỡng 50/100 ms); `:1323-1330` (ultra 150 ms/2 s, 66 ms, 240×180); `HandTrackingController.ts:230-260` (vòng `loop()` áp quyết định) | Xem §2 | Không cộng ms cố định — **nhân đôi chu kỳ cập nhật** (30 → 15 Hz) và **xóa mẫu đo** mỗi lần hạ cấp |
| C1. Kẹp tốc độ | `handMath.ts:301-302` (`HAND_MAX_SPEED_XZ_MPS = 1.0`, `HAND_MAX_SPEED_H_MPS = 0.6`); `:498-500` (`clampHandDelta`); `HandCameraPanel.tsx:456-472` (kẹp rồi mới lọc) | 1,0 m/s (X/Z), 0,6 m/s (cao) | Cắt ngọn mọi chuyển động nhanh hơn 1 m/s — tay ảo **đuổi theo** tay thật với tốc độ tối đa 1 m/s |
| C2. One Euro | `handMath.ts:113-145` (lớp `OneEuroFilter`, mặc định `minCutoff = 1.0, beta = 0, dCutoff = 1.0`); `HandCameraPanel.tsx:164-166` (`filterX = new OneEuroFilter()`, `filterZ = new OneEuroFilter(0.5)`, `filterH = new OneEuroFilter()`) | X/H 1,0 Hz, Z 0,5 Hz, β = 0 | τ = 0,16 s (X/H), 0,32 s (Z) — xem §3 |
| D. Ý định (chụm/buông) | `handMath.ts:72-78` (`PinchStateMachine`: `holdMs = 150`, `cooldownMs = 150`); `:306` (`HAND_RELEASE_CONFIRM_MS = 100`); `:304` (`HAND_LOST_GRACE_MS = 300`) | 150 ms (cầm), 100 ms (buông) | Trễ **cầm/buông**, không phải trễ **di chuyển** — không cộng vào trễ tay ảo đang rê (xem §5) |
| E. Commit logic | `handSession.ts:671` (`if (now - grab.lastCommitMs < 100) return`); `:914-915` (xoay cũng commit thưa 100 ms) | 100 ms | Vị trí logic của vật cập nhật tối đa 10 Hz: trễ trung bình 50 ms, tối đa 100 ms, dạng bậc thang |
| V. Trực quan | `HandCameraPanel.tsx:915` / `:1039` (dispatch `'openlab:hand-cursor'` mỗi khung có tay); `LabViewport3D.tsx:10204-10257` (listener chỉ ghi ref + `requestRender()`); `:6392-6394` (vật cầm damp λ = 14); `:6360-6362` (ghi `latencyMs`) | damp λ = 14 (τ ≈ 0,07 s) | Tay ảo + vật cầm đi theo khung hình, **không chờ commit 100 ms** — đây là tầng quyết định cảm giác "lết" (§5) |

Hai lưu ý về thứ tự trong `trackHand` (`HandCameraPanel.tsx:411-472`): **kẹp tốc độ chạy trước lọc One Euro** (kẹp `:456-461`, lọc `:470-472`). Hệ quả: (i) tín hiệu vào lọc đã bị cắt ngọn — tăng β mà không nới kẹp thì lọc chỉ mở nhanh tới đúng trần 1,0 m/s; (ii) nới kẹp mà không tăng β thì lọc vẫn ghìm với τ cũ. **Hai hằng này phải tune cùng nhau, không tune riêng lẻ** (xem §6 bước 1–2).

## §2. (a) Tầng nào đóng góp trễ lớn nhất trên máy cấu hình thấp — và hiệu ứng dây chuyền của thang hạ cấp

### 2.1 Hai chế độ: máy "còn GPU" vs máy "đã hạ cấp"

| Chế độ | Dấu hiệu nhận biết (HUD `?perf=1`) | Tầng nặng nhất | Vì sao |
|---|---|---|---|
| **Còn GPU** (trung vị inference ≤ 50 ms, delegate GPU, 640×480) | `inferenceMedianMs ≤ 50`, `droppedFrames` ≈ 0 | **One Euro, đặc biệt trục Z** — τ = 0,32 s, ổn định 95% ≈ 0,95 s; X/H τ = 0,16 s | Inference chỉ 10–30 ms, commit trung bình 50 ms — cả hai cộng lại vẫn nhỏ hơn một mình τ của lọc Z. Đây là chế độ mà PT §2.1 gọi "trễ ~300–500 ms": lọc chiếm quá nửa ngân sách |
| **Đã hạ cấp** (trung vị > 50 ms, hoặc đã CPU/ultra) | `delegate = CPU`, `resolution = 320×240` hoặc `240×180`, `droppedFrames` tăng đều | **Inference + dây chuyền hạ cấp** — inference 100–150 ms/khung **cộng thẳng**, và ép chuỗi xuống 15 Hz khiến mọi tầng sau đói dữ liệu | Ở chế độ này inference một mình đã bằng hoặc vượt mục tiêu < 150 ms; lọc Z (τ 0,32 s) vẫn còn đó nhưng không còn là số lớn nhất nữa — và mọi phép đo "trung vị" đều bị nhiễu bởi chính thang hạ cấp (xem §2.3) |

Không có số đo máy user/máy trường nên **chưa thể khẳng định máy user đang ở chế độ nào** — đây là điều phải đo đầu tiên (§7, bước 0). Mọi bàn luận "tầng nào lớn nhất" mà không có số này đều là đoán.

### 2.2 Thang hạ cấp — 3 nấc, một chiều, và hiệu ứng dây chuyền của từng nấc

Quyết định hạ cấp dùng **trung vị trượt 30 khung gần nhất** (`handMath.ts:213-221`, `decideHandDegradation` `:262-280`):

| Nấc | Điều kiện vào | Hành động trong code | Hiệu ứng dây chuyền lên trễ |
|---|---|---|---|
| **Nấc 1 — bỏ khung** | Trung vị > 50 ms (`HAND_DROP_FRAME_MEDIAN_MS = 50`) | `HandTrackingController.ts:230-244`: cờ `dropNext` xen kẽ — bỏ 1 khung, chạy 1 khung; `droppedFrames += 1` để HUD thấy | Inference vẫn chạy **mỗi khung thứ hai → dữ liệu tay mới chỉ về 15 Hz**. Mọi tầng sau nhận mẫu thưa gấp đôi: tuổi dữ liệu trung bình tăng từ ~16 ms lên ~33 ms, tối đa 66 ms; `clampHandDelta` tính theo `dtMs` thực nên trần m/s không đổi nhưng bước nhảy mỗi khung to gấp đôi (66 mm thay vì 33 mm ở 1,0 m/s); One Euro tính `alpha` theo `dt` thực nên τ giữ nguyên theo thời gian, nhưng cập nhật thưa hơn → đường đi bậc thang rõ hơn. **Quan trọng: bỏ khung không làm trung vị inference giảm** — thời gian mỗi lần inference không đổi, chỉ số lần chạy giảm. Nên máy ở nấc 1 sẽ **kẹt ở nấc 1** cho tới khi trung vị tự vượt 100 ms hoặc tự hồi dưới 50 ms (mà nó không tự hồi vì tải/render không đổi) |
| **Nấc 2 — hạ cấp CPU** | Trung vị > 100 ms kéo dài cả cửa sổ 30 khung ≈ 1 s (`HAND_DEGRADE_MEDIAN_MS = 100`) | `HandTrackingController.ts:376-423` (`degradeToCpu`): tạo lại landmarker delegate CPU + video 320×240; **ép `numHands = 1`, reset cổng 2 tay** (`gate.reset()`, báo panel tắt 2 tay); `inferenceSamples = []` (xóa toàn bộ mẫu đo) | (i) **Khoảng trống tạo lại model:** trong lúc `recreating = true`, landmarker = null, vòng `loop()` chỉ `requestAnimationFrame(loop)` rồi về — **không có khung tay nào** trong thời gian tạo lại (không đo được từ code là bao lâu; thường hàng trăm ms). Đây là một cú "đứng hình" tay, không phải trễ mượt. (ii) **Mù đo sau hạ cấp:** xóa mẫu khiến trung vị = NaN cho tới khi đủ 30 mẫu mới (~1–2 s ở 15–30 Hz) — trong khoảng đó không có quyết định hạ cấp nào nữa, và cổng 2 tay cũng phải đếm lại từ đầu (`HAND_TWO_HANDS_GATE_MIN_SAMPLES = 30`, `handMath.ts:1013`). (iii) **CPU chưa chắc nhanh hơn GPU yếu:** 320×240 giảm số pixel 4×, nhưng delegate CPU trên máy không có GPU tốt có thể vẫn cho trung vị 80–150 ms/khung — tức nấc 2 giảm tải nhưng không đảm bảo thoát khỏi vùng chậm; nó chỉ đổi loại chậm. (iv) **Mất 2 tay vĩnh viễn trong phiên:** `setNumHands(2)` bị chặn khi `degraded` (`HandTrackingController.ts:340-343` và `degradeToCpu` ép về 1 tay) — zoom/xoay 2 tay chết theo, đúng như PT §4.1 nghi ngờ |
| **Nấc 3 — ultra** | Đã CPU mà trung vị vẫn > 150 ms kéo dài 2 s (`HAND_ULTRA_DEGRADE_MEDIAN_MS = 150`, `HAND_ULTRA_DEGRADE_SUSTAIN_MS = 2000`, `handMath.ts:1323-1330`, `decideUltraDegradation` `:1360-1385`) | `HandTrackingController.ts:426-460` (`degradeToUltra`): **không** tạo lại landmarker — chỉ `applyConstraints` 240×180 @ 15 fps + giới hạn inference 15 Hz trong vòng lặp (`HAND_ULTRA_INFERENCE_INTERVAL_MS = 66`, `:249-260`); ép về 1 tay, reset cổng 2 tay; `inferenceSamples = []` lần nữa | Đây là **nấc cuối — không còn nấc nào sau đó**. Tần suất inference bị kẹp cứng 15 Hz kể cả khi camera cho 30 fps; tuổi dữ liệu tối đa 66 ms + thời gian inference 150 ms + lọc Z τ 320 ms → trễ cảm nhận vượt 500 ms là bình thường ở nấc này. Video 240×180 còn làm landmark nhiễu hơn (ít pixel cho cùng bàn tay) → nhiễu vào One Euro và DepthTrust nhiều hơn → Z đóng băng thường xuyên hơn (xem §2.4). Toast "máy yếu" hiện ở nấc này (`onDegraded` kind `'ultra'`) — là tín hiệu duy nhất user thấy được rằng máy mình đang ở chế độ chậm nhất |

Ba tính chất chung của cả thang — đều làm trễ tệ hơn theo cách khó đo:

1. **Một chiều, không tự quay lại.** Cả 3 nấc đều không có đường về: `decideHandDegradation` trả `'none'` khi `alreadyDegraded` (`handMath.ts:271-272`), ultra cũng vậy (`:1367`). Một đợt chậm thoáng qua (mở thêm tab nặng, máy nóng) khóa máy ở nấc thấp **hết phiên camera**. Muốn về nấc cao phải tắt/bật lại camera. Hệ quả cho đo lường: số đo HUD cuối phiên không cho biết máy *đang* chậm hay *đã từng* chậm.
2. **Ngưỡng đo bằng trung vị của chính thứ nó điều khiển.** Trung vị 30 khung là trung vị *thời gian mỗi lần inference*, không phải tần suất cập nhật tay. Sau nấc 1, trung vị vẫn ~60 ms dù tay chỉ cập nhật 15 Hz — thang đo không thấy được mình vừa làm tay thưa đi. Sau nấc 2/3, mẫu bị xóa nên trung vị mất 1–2 s — đúng lúc cần biết máy có hồi không thì lại mù.
3. **Hạ cấp và cổng 2 tay dùng chung một trung vị, nhưng ngược chiều nhau.** Cổng 2 tay đòi trung vị < 40 ms trong 5 s (`handMath.ts:1009-1011`); nấc 1 bật ở > 50 ms. Khoảng 40–50 ms là vùng xám: cổng chưa mở, nấc chưa bật — máy chạy 1 tay 30 Hz, không báo gì. Trên máy trường yếu, khả năng cao là **cổng không bao giờ mở** (PT §4.1) và máy kẹt ở nấc 1–2 — tức zoom/xoay chết *và* di chuyển chậm cùng một nguyên nhân gốc là inference chậm.

### 2.3 Vì sao inference chậm lại nhân trễ lên nhiều lần (không chỉ cộng ms)

`detectForVideo` chạy **đồng bộ trên main thread, trong cùng vòng `requestAnimationFrame` với render Three.js** (`HandTrackingController.ts:262-275`; roadmap §1.2 đã chỉ ra inference + render tranh nhau một thread). Hệ quả dây chuyền:

- Một lần inference 100 ms **chặn luôn render** trong 100 ms đó: viewport không vẽ khung mới, damp trực quan không tiến (mà `dt` trong `requestRender` còn bị kẹp tối đa 0,05 s — `LabViewport3D.tsx:4904`, `dt = Math.min(0.05, …)` — nên sau một lần inference dài, damp chỉ được tính như 50 ms dù thời gian thật đã trôi 100+ ms: vật trực quan **tụt lại thêm một nhịp** so với thời gian thật).
- Panel `draw()` khung xương 2D + `setStatus`/`setGrabbing` (đã giảm thiểu ở GĐ4: chỉ set khi đổi — `HandCameraPanel.tsx:206-214`, vẽ thưa khi mini) là chi phí nhỏ so với inference; **không nên đổ lỗi cho overlay 2D** khi inference đang chiếm 100+ ms/khung.
- Cổng Web Worker đã có sẵn nhưng chưa bao giờ được kích hoạt: `shouldTryWebWorker(snapshot)` (`handPerf.ts:46-55`) chỉ true khi cả 3 cùng xấu trên cùng máy thật — render < 30 fps **và** trung vị > 100 ms **và** `latencyMs` > 250 ms. Vì `latencyMs` như đo hiện tại gần như không bao giờ > 250 ms (xem §7.1 — nó chỉ đo dispatch→ghi Object3D), **cổng Worker trên thực tế gần như không thể mở** dù render + inference đều chậm. Đây là lỗi đo, không phải lỗi cổng — sửa cách đo `latencyMs` (§7) sẽ tự sửa cổng Worker.

### 2.4 Tầng phụ chỉ nặng trên trục Z: đóng băng độ sâu (DepthTrust)

`DepthTrustTracker` (`handMath.ts:796-801` theo PT §1.2; `HandCameraPanel.tsx:442-448` áp dụng trước mapper) đóng băng Z khi cỡ tay nhảy > 25%/khung, lòng bàn tay xoay cạnh, tay ra khỏi khung, hoặc s/sRef ngoài [0,4, 2,5]; mở lại cần **3 khung tốt liên tiếp**. Trên máy hạ cấp (15 Hz), 3 khung = 200 ms thay vì 100 ms — thời gian Z bị đóng băng **tăng gấp đôi** chỉ vì nấc hạ cấp, trong khi user đang vung tay nhanh về phía kệ (đúng lúc s nhảy mạnh nhất). Z đóng băng không cộng ms cố định mà **biến trễ Z thành "đứng yên rồi nhảy"**: tay đã tới nơi, Z vẫn ở chỗ cũ, rồi bật một bước khi đủ 3 khung tốt. Đây là một phần của cảm giác "chiều sâu chậm/lạ" — và là lý do β cho trục Z phải thấp hơn X/H (§3.3), không được tune chung một số.

## §3. (b) One Euro β = 0 — phân tích phương án tăng β

### 3.1 Toán của bộ lọc hiện tại (tính từ code, chưa đo)

`OneEuroFilter.filter` (`handMath.ts:124-144`):

```
tau = 1 / (2π · cutoff);  alpha = 1 / (1 + tau/dt);  cutoff = minCutoff + β · |dxHat|
```

Với `dt = 33 ms` (30 fps), β = 0:

| Trục | minCutoff | τ = 1/(2πf) | α/khung | Ổn định 95% (≈ 3τ) | Trễ pha ở vận tốc đều v (lag ≈ τ·v) |
|---|---|---|---|---|---|
| X, cao (H) | 1,0 Hz | **0,159 s** | 0,173 | ≈ 0,48 s | v = 0,5 m/s → **8 cm**; v = 1,0 m/s → **16 cm** |
| Z (sâu) | 0,5 Hz | **0,318 s** | 0,095 | ≈ 0,95 s | v = 0,5 m/s → **16 cm**; v = 1,0 m/s → **32 cm** |

Đọc bảng này đúng nghĩa: khi user dừng tay, tay ảo **còn trôi 0,5–1,0 s nữa mới tới hẳn nơi tay dừng** (đuôi trễ), và khi user đang di chuyển đều, tay ảo **chạy sau tay thật một khoảng τ·v** (8–32 cm ở tốc độ thường). Đây là tầng duy nhất có τ tới hàng trăm ms mà **không tốn thêm CPU** — vì vậy nó là tầng đáng tune nhất, không phải tầng tốn kém nhất.

Một chi tiết hay bị bỏ qua: `dxHat` (vận tốc đã lọc, dùng để tính `cutoff`) bản thân nó cũng qua một lọc thông thấp `dCutoff = 1,0 Hz` (`handMath.ts:134-136`). Nghĩa là khi tay bắt đầu di chuyển đột ngột, `dxHat` phải mất ~0,16 s mới "nhận ra" tay đang nhanh — **β chỉ mở lọc sau khi tay đã nhanh được một lúc**. β không giúp gì cho ~150 ms đầu của một cú vung nhanh; nó chỉ giúp phần giữa–cuối của chuyển động dài. Đừng kỳ vọng β xóa được trễ lúc bắt đầu di chuyển.

### 3.2 β làm gì — và bảng giá trị đề xuất (tính toán, chưa đo)

`cutoff = minCutoff + β · |dxHat|`, với `dxHat` tính bằng **m/s trên tọa độ bàn** (vì lọc chạy trên `BenchPoint` sau mapper — `HandCameraPanel.tsx:470-472`). Tốc độ tay thường gặp: rê chậm ~0,2 m/s, di chuyển thường 0,5 m/s, vung nhanh 1–2 m/s (kẹp tốc độ hiện chặn ở 1,0 m/s — xem §4).

| β | v = 0,2 m/s (rê chậm) | v = 0,5 m/s | v = 1,0 m/s | v = 2,0 m/s (sau khi nới kẹp) |
|---|---|---|---|---|
| **0 (hiện tại)** | X/H: 1,00 Hz, τ 159 ms · Z: 0,50 Hz, τ 318 ms | như cột trái | như cột trái | như cột trái |
| **0,5** | X/H: 1,10 Hz, τ 145 ms · Z: 0,60 Hz, τ 265 ms | X/H: 1,25 Hz, τ 127 ms · Z: 0,75 Hz, τ 212 ms | X/H: 1,50 Hz, τ 106 ms · Z: 1,00 Hz, τ 159 ms | X/H: 2,00 Hz, τ 80 ms · Z: 1,50 Hz, τ 106 ms |
| **1,0** | X/H: 1,20 Hz, τ 133 ms · Z: 0,70 Hz, τ 227 ms | X/H: 1,50 Hz, τ 106 ms · Z: 1,00 Hz, τ 159 ms | X/H: 2,00 Hz, τ 80 ms · Z: 1,50 Hz, τ 106 ms | X/H: 3,00 Hz, τ 53 ms · Z: 2,50 Hz, τ 64 ms |
| **2,0** | X/H: 1,40 Hz, τ 114 ms · Z: 0,90 Hz, τ 177 ms | X/H: 2,00 Hz, τ 80 ms · Z: 1,50 Hz, τ 106 ms | X/H: 3,00 Hz, τ 53 ms · Z: 2,50 Hz, τ 64 ms | X/H: 5,00 Hz, τ 32 ms · Z: 4,50 Hz, τ 35 ms |

**Đề xuất (để vòng tune thử, theo thứ tự):**

1. **Thử đầu tiên: β = 1,0 cho X/H, β = 0,5 cho Z.** Lý do: ở tốc độ di chuyển thường (0,5 m/s) τ X/H giảm 159 → 106 ms (−33%), τ Z giảm 318 → 212 ms (−33%); ở tốc độ vung (1 m/s) τ X/H còn 80 ms, Z còn 159 ms. Khi tay đứng yên (v ≈ 0), cutoff về gần minCutoff cũ — **tính chống nhiễu lúc dừng được giữ nguyên**, đúng ý đồ "mở lọc khi tay nhanh, thu hẹp khi dừng". Chỗ sửa trong code chỉ là tham số khởi tạo: `HandCameraPanel.tsx:164-166` — `new OneEuroFilter()` → `new OneEuroFilter(1.0, 1.0)` cho X/H, `new OneEuroFilter(0.5)` → `new OneEuroFilter(0.5, 0.5)` cho Z (đúng thứ tự tham số constructor `minCutoff, beta, dCutoff` — `handMath.ts:117-122`).
2. **Chỉ tăng tiếp lên β = 2,0 (X/H) / 1,0 (Z) nếu sau bước 1 mà M6 vẫn cho trễ > 150 ms VÀ nhiễu lúc dừng vẫn trong ngưỡng (§3.4).** β = 2,0 ở tốc độ 2 m/s đẩy cutoff X/H lên 5 Hz (τ 32 ms) — gần như bỏ lọc khi vung nhanh; chỉ có ý nghĩa sau khi đã nới kẹp tốc độ lên 2,0 m/s (§4), nếu không tay không bao giờ đạt vận tốc để β = 2,0 phát huy.
3. **Bắt buộc thêm trần cutoff (hiện code không có trần).** `cutoff = minCutoff + β·|dxHat|` trong `handMath.ts:137` là không giới hạn: một cú nhảy landmark (nhiễu, mất dấu 1 khung) cho `|dxHat|` lớn → cutoff vọt lên → lọc mở toang đúng lúc nhiễu nhất, để cú nhảy đi thẳng qua. Đề xuất trần `cutoff ≤ 4 Hz` (τ ≥ 40 ms) cho X/H và `≤ 3 Hz` (τ ≥ 53 ms) cho Z. Trần này là **biên an toàn mới**, phải ghi vào doc vòng tune và khóa bằng test thuần (fixture: `dxHat` lớn → cutoff không vượt trần).

### 3.3 Rủi ro nhiễu/rung khi tăng β — và vì sao Z phải thấp hơn X/H

1. **Nhiễu tự khuếch đại (rủi ro chính).** `dxHat` là đạo hàm của tín hiệu đã có nhiễu. Nhiễu landmark: chỉ cần lm9 rung ±5 mm trong ảnh (tương đương ±12 mm trên bàn 2,4 m) giữa 2 khung 33 ms là đã tạo vận tốc giả ~0,36 m/s — đủ để β = 1,0 mở cutoff X/H từ 1,0 lên 1,36 Hz **ngay cả khi tay đứng yên**. Vòng phản hồi: nhiễu → `dxHat` lớn → cutoff mở → nhiễu đi qua nhiều hơn → `dxHat` càng lớn. `dCutoff = 1,0 Hz` làm mềm vòng này một phần (đạo hàm đã lọc), nhưng không triệt tiêu. **Giữ `dCutoff = 1,0 Hz`, không tăng** (tăng `dCutoff` làm `dxHat` nhạy nhiễu hơn, đúng ngược điều cần).
2. **Rung khi dừng (overshoot giả).** Khi tay dừng đột ngột sau cú vung, `dxHat` còn lớn trong ~0,16 s (do `dCutoff`), lọc vẫn mở trong lúc tay đã dừng → tay ảo **vượt quá điểm dừng rồi mới quay lại** (overshoot), thay vì trôi từ từ tới điểm dừng như β = 0. Học sinh sẽ thấy tay ảo "quá đà" khi đặt vật xuống — tệ hơn trễ đều trong thao tác đặt chính xác (đặt cốc lên lưới, lên kệ). Đây là đánh đổi thật: β giảm trễ pha nhưng tăng overshoot lúc dừng.
3. **Z nhiễu gấp đôi X/H — vì Z không phải đo, mà là proxy.** X/H lấy từ vị trí lm9 trên ảnh (đo trực tiếp); Z lấy từ `ln(s/sRef)` — cỡ tay đổi cả khi tay xoay, xòe ngón, đổi ánh sáng (roadmap §7 R1; PT §1.2). Nhiễu cỡ tay ±5% đã cho nhiễu Z ±0,03 m; ±10% cho ±0,06 m — cùng bậc với cả dải cao kệ [0,05, 0,25] m. Vì vậy **β_Z phải bằng một nửa β_X/H** (0,5 so với 1,0), và **không bao giờ tune β_Z trước khi có số nhiễu Z lúc dừng** (M6-b dưới đây). Nếu nhiễu Z lúc dừng đã lớn, tăng β_Z sẽ làm Z nhảy nhiều hơn là làm Z nhanh hơn.
4. **Tương tác với DepthTrust (§2.4).** β_Z lớn làm Z phản ứng nhanh hơn với cú nhảy cỡ tay — nhưng chính cú nhảy đó là thứ DepthTrust dùng để đóng băng Z. Hai cơ chế kéo ngược nhau: β_Z mở, DepthTrust đóng. Kết quả có thể là Z **nhảy–đóng băng–nhảy** thay vì mượt. Vòng tune β_Z phải đo kèm tỉ lệ khung bị đóng băng Z (cần HUD hiện thêm số này — hiện không có).

### 3.4 Cần đo gì trước khi tăng β (M6 — giao thức đo, xem thêm §7)

Đo trên **máy user trước, rồi 1 máy trường thật** (Phiên 14 §6.2, M6), bản V46, camera laptop thường dùng, ngồi tư thế bình thường. Ghi kèm khoảng cách ngồi, ánh sáng, tay trái/phải:

- **M6-a — nhiễu lúc dừng (quyết định β có an toàn không):** đặt tay yên giữa khung 5 s, ghi độ lệch chuẩn + biên độ đỉnh-đỉnh của điểm tay đã lọc theo từng trục (X/H/Z). Ngưỡng dừng đề xuất: nếu độ lệch chuẩn lúc dừng đã > 5 mm (X/H) hoặc > 10 mm (Z) ở β = 0 thì **không tăng β** cho trục đó — tăng β chỉ khuếch đại nhiễu đã có.
- **M6-b — đáp ứng bước (quyết định β có hiệu quả không):** di chuyển tay nhanh 20 cm sang ngang rồi dừng hẳn; đo thời gian từ lúc tay dừng tới lúc tay ảo tới trong 2 cm của điểm dừng (thời gian ổn định 95%). Lặp 10 lần, lấy trung vị. Đây là số duy nhất cho biết β mới có thực sự rút ngắn đuôi trễ hay không — không có số này thì tune β là đoán.
- **M6-c — vận tốc tay thật (quyết định kẹp tốc độ + β cần tới đâu):** di chuyển tay như lúc làm thí nghiệm thật (không vung cố ý nhanh); ghi vận tốc đỉnh của điểm tay **trước kẹp** (cần HUD/log thêm — hiện `HandVelocityTracker` EMA α = 0,35, `handMath.ts:527-551`, chỉ dùng cho quán tính buông, không hiện ra ngoài). Nếu vận tốc đỉnh thường xuyên > 1,0 m/s thì kẹp 1,0 m/s là nút thắt thật (§4); nếu hiếm khi vượt 1,0 m/s thì kẹp không phải vấn đề và chỉ cần tune β.
- **M6-d — tỉ lệ khung Z đóng băng:** đếm số khung `freezeZ = true` trên tổng số khung trong 1 phút di chuyển thường (cần HUD/log thêm — hiện không đo). Nếu tỉ lệ > 20% thì β_Z vô nghĩa cho tới khi DepthTrust được nới/đo lại.

Không có M6-a/b thì **không tune β** — đây là điểm HAND_GD4_PERF.md §6.4 đã chốt ("giữ β = 0, không có số đo máy thật nên không tune") và PT §2.3 nhắc lại ("chỉ tune sau khi có số đo M6"). File này đồng ý với quyết định đó và chỉ bổ sung **giá trị β cụ thể để thử khi đã có số**.

## §4. (c) Kẹp tốc độ 1,0 m/s và commit 100 ms — phương án nới kèm đánh đổi

### 4.1 Kẹp tốc độ: 1,0 m/s cắt ngọn ở đâu

`clampHandDelta` (`handMath.ts:494-504`): mỗi khung, delta mỗi trục bị kẹp ở `HAND_MAX_SPEED_* × dt`. Ở 30 fps: tối đa **33 mm/khung (X/Z), 20 mm/khung (cao)**; ở 15 Hz (nấc hạ cấp): 66 mm/khung, 40 mm/khung — cùng trần m/s, bước nhảy thưa hơn.

| Tốc độ tay thật | Cần/khung @30 fps | Kẹp hiện tại cho qua | Hậu quả cảm nhận |
|---|---|---|---|
| 0,5 m/s (rê thường) | 17 mm | đủ 33 mm | Không bị kẹp — chậm lúc này không phải do kẹp |
| 1,0 m/s | 33 mm | vừa đủ | Sát trần — mọi nhiễu nhỏ cũng bị cắt |
| 2,0 m/s (vung nhanh, tay người dễ đạt — PT §2.1) | 67 mm | chỉ 33 mm (mất một nửa) | Tay ảo đi **đúng một nửa tốc độ tay thật**, rồi đuổi theo sau khi tay đã dừng: quãng 0,5 m vung trong 0,25 s thì tay ảo cần 0,5 s — **thừa 0,25 s trễ đuổi theo**, cộng thêm lên trên đuôi lọc One Euro |
| 3,0 m/s (vẩy mạnh) | 100 mm | chỉ 33 mm (mất 2/3) | Tay ảo gần như "bò" theo tay thật |

**Phương án nới (theo thứ tự, mỗi bước đo lại bằng M6-b/M6-c rồi mới đi tiếp):**

1. **Bước 1: 1,0 → 1,5 m/s (X/Z), giữ cao 0,6 m/s.** Cho qua 50 mm/khung @30 fps. Đủ cho hầu hết di chuyển thí nghiệm (0,5 m trong 0,33 s thay vì 0,5 s). Rủi ro thấp: nhiễu landmark từng khung hiếm khi vượt 50 mm nên kẹp vẫn chặn được cú nhảy nhiễu. Đây là bước nên làm cùng lúc với β = 1,0/0,5 (§3.2 bước 1) — hai thay đổi này bổ sung nhau (β mở lọc, kẹp cho tín hiệu qua).
2. **Bước 2 (chỉ nếu M6-c cho thấy tay thường xuyên vượt 1,5 m/s): 1,5 → 2,0 m/s (X/Z), cao 0,6 → 0,8 m/s.** Cho qua 67 mm/khung. Rủi ro trung bình — xem §4.3.
3. **Không nới quá 2,0 m/s.** Trên bàn chỉ rộng 2,4 m, sâu 0,975 m: 2,0 m/s đã là đi hết chiều sâu bàn trong 0,5 s. Nới hơn nữa thì kẹp mất tác dụng chặn nhiễu — một khung mất dấu rồi bắt lại có thể nhảy nửa bàn trong 1 khung.

**Giữ nguyên:** `speedScale = 0,5` khi cầm 2 tay (`HandCameraPanel.tsx:687-695`, `handMath.ts:494-504` — tay dẫn đi chậm một nửa khi cầm 2 tay, G9). Nới kẹp chung không được nới luôn hệ số này: cầm 2 tay chậm là **thiết kế an toàn** (vật lớn/nặng), không phải nút thắt tốc độ. Sau khi nới trần lên 1,5 m/s, cầm 2 tay vẫn chỉ tối đa 0,75 m/s — đúng ý đồ.

### 4.2 Commit logic 100 ms → 50 ms

`applyHandEvent` nhánh `'move'` (`handSession.ts:671-672`): mọi sự kiện `'move'` tới trong 100 ms kể từ lần commit trước đều **bị bỏ qua hoàn toàn** (`return { state, effects: [] }`) — panel vẫn phát `'move'` mỗi khung (`HandCameraPanel.tsx:856-860`, `emitHandEvent({ type: 'move', … })` mỗi khung có `movePoint`), nhưng App chỉ nhận 1/3 số đó ở 30 fps. Nhánh `'rotate'` cũng commit thưa 100 ms (`handSession.ts:914-915`).

| | 100 ms (hiện tại) | 50 ms (đề xuất) |
|---|---|---|
| Tần suất commit vị trí logic | tối đa 10 Hz | tối đa 20 Hz |
| Trễ trung bình cộng vào vị trí logic | 50 ms | 25 ms (tiết kiệm 25 ms) |
| Trễ tối đa | 100 ms | 50 ms |
| Dạng cập nhật logic | bậc thang 10 Hz | bậc thang 20 Hz — mượt hơn cho guard/log/reconcile |
| Chi phí | — | Gấp đôi số lần `handleUpdateInstanceTransform` + reconcile/guard chạy theo commit; trên máy yếu đây là chi phí React/state thật, không phải miễn phí |

**Đánh giá thẳng:** tiết kiệm 25 ms trung bình là **nhỏ so với τ lọc 159–318 ms** — commit không phải nút thắt của cảm giác chậm. Nhưng commit 50 ms có một lợi ích khác không đo bằng ms: **vị trí logic đuổi kịp vị trí trực quan nhanh hơn**, nên lúc buông vật, vị trí rơi (logic) gần hơn với chỗ user thấy vật đang đứng (trực quan) — giảm hiện tượng "buông ở đây, vật đáp lệch sang chỗ khác một đoạn". Ngược lại, rủi ro khi commit 50 ms trên máy đã hạ cấp (15 Hz): panel chỉ phát `'move'` 15 lần/s, commit 50 ms không có thêm dữ liệu để commit — **nới commit vô nghĩa ở nấc hạ cấp**; nó chỉ có tác dụng khi máy còn 30 Hz.

**Thứ tự thử (bắt buộc):** làm **sau** β + kẹp tốc độ (§6), không làm trước. Lý do: (i) lợi ích nhỏ (25 ms) so với rủi ro (gấp đôi tải commit trên máy yếu); (ii) nếu sửa commit trước mà cảm giác chậm không đổi (đúng như §5 dự đoán), sẽ kết luận sai là "commit không phải vấn đề" rồi bỏ qua, trong khi thực ra là chưa sửa đúng tầng. Điều kiện thử commit 50 ms: máy đo còn ở chế độ GPU 30 Hz (chưa hạ cấp) **và** β + kẹp đã xong **và** M6-b cho trễ còn > 150 ms. Nếu máy đo đã ở nấc hạ cấp thì **đừng thử commit 50 ms** — sửa inference trước (§2.2).

### 4.3 Đánh đổi khi nới kẹp + rút commit (ghi rõ để vòng tune không bất ngờ)

| Đánh đổi | Cơ chế | Cách nhận biết khi đo | Cách kiềm |
|---|---|---|---|
| **Rung/nhiễu đi qua nhiều hơn** | Kẹp tốc độ là bộ lọc nhiễu thô cuối cùng trước One Euro: một khung landmark nhảy 40 mm hiện bị cắt còn 33 mm, nới lên 1,5 m/s thì cho qua 50 mm — cú nhảy nhiễu đi thẳng vào lọc | M6-a: độ lệch chuẩn lúc dừng tăng sau khi nới kẹp | Nới từng bước 0,5 m/s, đo M6-a sau mỗi bước; dừng khi nhiễu lúc dừng vượt ngưỡng §3.4 |
| **Overshoot khi dừng** | Tay ảo tới điểm dừng với vận tốc cao hơn (do kẹp cao + β mở) rồi mới dừng — vượt quá điểm dừng rồi quay lại | M6-b: tay ảo vượt quá điểm dừng > 2 cm trước khi ổn định | Giảm β (không giảm kẹp) nếu overshoot > 2 cm — overshoot là lỗi của lọc, không phải của kẹp |
| **Xuyên vật / cầm nhầm khi vung nhanh** | Tay ảo đi nhanh hơn qua vùng có 2 vật gần nhau trong 1–2 khung; `findNearestHandTarget` (bán kính 20 cm, `handSession.ts:312-342`) chỉ chạy lúc `'grab'`, không chạy lúc `'move'` — nên vung nhanh **không** làm cầm nhầm vật đang cầm; nhưng vật đang cầm có thể quét qua vật khác trên bàn nhanh hơn, va chạm trực quan rõ hơn | Quan sát: vật cầm quét xuyên qua vật khác khi vung nhanh | Không phải lỗi kẹp — va chạm vật–vật là luật khác (không đổi trong vòng tốc độ); ghi nhận, không dùng làm lý do giữ kẹp thấp |
| **Tải CPU tăng khi commit 50 ms** | Gấp đôi số commit → gấp đôi số lần App cập nhật transform + reconcile kiểm tra | Render FPS giảm hoặc trung vị inference tăng sau khi rút commit (do main thread bận hơn) | Chỉ thử commit 50 ms trên máy GPU 30 Hz; nếu render FPS giảm > 10% thì hoàn lại 100 ms |
| **Quán tính buông mạnh hơn (gián tiếp)** | Vận tốc tay lúc buông được tính bằng EMA trên điểm **đã lọc + đã kẹp** (`HandVelocityTracker`, `handMath.ts:527-551`); tay đi nhanh hơn → vận tốc EMA cao hơn → vật trôi xa hơn lúc buông — nhưng đã bị kẹp bởi `clampReleaseVelocity` (±0,5 m/s ngang, `handMath.ts:315-317`) nên trôi tối đa vẫn ≈ 7,5 cm (τ = 0,15 s). Không vượt ranh giới "buông nhẹ trôi ≤ 1 cm, vẩy mạnh ≤ ~7 cm" của roadmap | Đo trôi sau buông (M3) sau khi nới kẹp | Không cần sửa gì thêm — kẹp vận tốc buông đã chặn sẵn; chỉ cần đo lại để xác nhận |

## §5. (d) Trễ tay ảo vs trễ vật đang cầm — hai tầng khác nhau, sửa khác nhau

Đây là điểm PT §2.1 đã nêu nhưng chưa tách bạch hết — và là điểm user cảm nhận rõ nhất ("vật lết sau tay").

### 5.1 Hai đường đi khác nhau của cùng một điểm tay

| | **Tay ảo (trực quan)** | **Vật đang cầm — tầng trực quan** | **Vật đang cầm — tầng logic** |
|---|---|---|---|
| Đường đi | Panel `trackHand` → dispatch `'openlab:hand-cursor'` mỗi khung (`HandCameraPanel.tsx:915`) → viewport vẽ tay ảo | Cùng sự kiện `'openlab:hand-cursor'` (`heldPoint`) → viewport damp vị trí Object3D của vật (`LabViewport3D.tsx:6392-6394`) | Panel phát `'move'` mỗi khung → `applyHandEvent` → commit thưa 100 ms (`handSession.ts:671`) → `handleUpdateInstanceTransform` |
| Tần suất | Mỗi khung hình có tay (30 Hz, hoặc 15 Hz khi hạ cấp) | Mỗi khung hình (cùng nhịp với tay ảo) | Tối đa 10 Hz |
| Trễ gồm | Camera + inference + kẹp + One Euro + 1 khung render | Camera + inference + kẹp + One Euro + **damp λ = 14 (τ ≈ 0,07 s)** + 1 khung render | Camera + inference + kẹp + One Euro + **commit (trung bình 50 ms, tối đa 100 ms)** |
| User thấy gì | Tay ảo đi sau tay thật một khoảng = τ lọc + tuổi dữ liệu | Vật đi sau **tay ảo** thêm một nhịp damp (τ 0,07 s, ổn định 95% ≈ 0,21 s) — tức vật luôn chậm hơn tay ảo, và chậm hơn tay thật nhiều nhất | User **không thấy trực tiếp** tầng này — chỉ thấy hậu quả lúc buông (vật đáp ở vị trí logic, có thể lệch khỏi chỗ vừa thấy) hoặc khi guard/log chấm |

### 5.2 "Vật lết sau tay" — sửa tầng nào thì hết

Cảm giác "lết" = vật **chuyển động mượt nhưng luôn ở phía sau**, không phải vật **nhảy cóc/giật**. Chẩn đoán từ bảng trên:

1. **Nguyên nhân chính: One Euro (§3).** τ 0,16 s (X/H) / 0,32 s (Z) là đuôi dài nhất trong cả hai đường trực quan. Tay dừng rồi, cả tay ảo lẫn vật còn trôi 0,5–1,0 s. **Sửa tầng này thì cả tay ảo lẫn vật đều nhanh lên cùng lúc** — đây là tầng sửa đầu tiên.
2. **Nguyên nhân thứ hai: damp λ = 14 của vật cầm (`LabViewport3D.tsx:6392-6394`).** `THREE.MathUtils.damp(x, target, 14, dt)` có τ = 1/14 ≈ 0,071 s; ổn định 95% ≈ 0,21 s. Tay ảo (vẽ qua `poseHandAvatar`, damp λ = 20 ở `:1118-1120`, τ = 0,05 s) tới nơi nhanh hơn vật — nên user thấy **tay ảo tới trước, vật tới sau**, đúng cảm giác "vật lết sau tay". Đề xuất thử: tăng λ vật cầm từ 14 → 20 (τ 0,05 s, bằng tay ảo) **sau khi β đã tune xong** — nếu tăng λ trước khi tune β, vật sẽ rung theo nhiễu mà β chưa lọc hết. Không tăng quá 20: λ càng lớn, vật càng "dính cứng" vào điểm tay đã lọc (kể cả nhiễu), mất tác dụng làm mượt của damp.
3. **Không phải nguyên nhân: commit 100 ms.** Commit không nằm trên đường trực quan — vật user nhìn thấy không chờ commit. **Rút commit 100 → 50 ms sẽ không làm hết cảm giác "lết"** (chỉ làm vị trí logic đuổi kịp vị trí trực quan nhanh hơn 25 ms trung bình). Vòng nào tuyên bố "sửa commit để hết lết" là sửa sai tầng — phải đo lại bằng M6-b (thời gian tay ảo/vật tới điểm dừng) chứ không phải bằng cảm giác chung chung.
4. **Không phải nguyên nhân: `grabAnchor` neo lại.** `handSession.ts:679`: nếu không có `'move'` nào trong 400 ms thì neo cầm được đặt lại theo vị trí hiện tại — cơ chế này chỉ chạy khi tay đứng yên lâu hoặc mất dấu, không ảnh hưởng chuyển động liên tục. Nhưng lưu ý: ở nấc hạ cấp 15 Hz + commit 100 ms, khoảng cách giữa các `'move'` được commit có thể tới 100 ms — chưa tới 400 ms nên neo không bị đặt lại oan trong lúc kéo bình thường.

### 5.3 Trễ cầm/buông (150 ms / 100 ms) — đừng nhầm với trễ di chuyển

- **Chụm → cầm: 150 ms** (`PinchStateMachine.holdMs`, `handMath.ts:77`). Đây là trễ **cố ý** chống cầm nhầm do nhiễu — user chụm, phải giữ đủ 150 ms vật mới "dính" vào tay. Cảm giác: chụm rồi mà vật chưa đi theo ngay. **Không nên rút xuống dưới 100 ms** nếu chưa đo tỉ lệ false-grab: rút holdMs làm tăng cầm nhầm (chạm nhẹ cũng thành cầm). Nếu M6 cho thấy false-grab < 5% ở holdMs = 150 ms thì có thể thử 100 ms — tiết kiệm 50 ms ở đúng thời điểm bắt đầu cầm, là lúc user nhạy cảm nhất với trễ.
- **Mở chụm → buông: 100 ms** (`HAND_RELEASE_CONFIRM_MS`, `handMath.ts:306`). Cũng là trễ cố ý chống buông nhầm. Rút xuống 50 ms thì vật rơi sớm hơn 50 ms nhưng tăng nguy cơ buông nhầm khi tay rung giữa lúc kéo. **Giữ 100 ms** cho tới khi có số false-release.
- Cả hai số này **không cộng vào trễ di chuyển liên tục** — chúng chỉ cộng một lần lúc bắt đầu/kết thúc cầm. Đừng cộng 150 + 100 ms vào ngân sách trễ di chuyển rồi kết luận "tổng 500 ms" — ngân sách di chuyển (§6.1) và ngân sách cầm/buông là hai ngân sách riêng.

## §6. (e) Lộ trình tăng tốc theo thứ tự + ngưỡng dừng

### 6.1 Ngân sách trễ cảm nhận — tính lại từ hằng số code (chưa đo)

Các thành phần **không cộng thẳng** thành một tổng (τ lọc là trễ pha, không phải độ trễ cố định; kẹp tốc độ là trễ đuổi theo, phụ thuộc quãng đường). Bảng dưới cho khoảng, không cho một số duy nhất:

| Thành phần | Máy GPU 30 Hz (chưa hạ cấp) | Máy hạ cấp CPU 15 Hz | Ghi chú |
|---|---|---|---|
| Tuổi khung camera (0–33 ms, trung bình ~16 ms) | 0–33 ms | 0–66 ms | Khóa 30 fps (`HandTrackingController.ts:150`); ultra ép 15 fps (`:428`) |
| Inference `detectForVideo` | 10–30 ms | 80–150 ms | Chưa đo — số GPU/CPU là ước tính nghiên cứu 26/11 |
| One Euro (trễ pha τ) | X/H 159 ms · Z 318 ms | như cột trái (τ không đổi theo thời gian) | Tầng lớn nhất ở chế độ GPU |
| Kẹp tốc độ (trễ đuổi theo, quãng 0,5 m vung 2 m/s) | ~250 ms | ~250 ms | Chỉ khi vung nhanh hơn 1,0 m/s; rê chậm thì 0 ms |
| Commit logic (vật, tầng logic) | trung bình 50 ms, tối đa 100 ms | như cột trái (nhưng dữ liệu vào đã thưa) | Không nằm trên đường trực quan (§5.2) |
| Damp trực quan vật cầm (λ = 14) | τ 71 ms | τ 71 ms | Cộng thêm sau lọc |
| Render 1 khung | ~16 ms | ~16–33 ms (render bị inference chặn) | |
| **Cảm nhận gộp (ước tính, chưa đo)** | **~250–450 ms** (Z chậm nhất) | **~400–700 ms** | Vượt mục tiêu < 150 ms ở cả hai chế độ — đúng triệu chứng user báo "chậm quá" |

So với ước tính cũ trong roadmap §1.2 ("GPU ~120–200 ms"): ước tính đó chỉ cộng camera + inference + commit + render, **không tính τ One Euro (159–318 ms) và không tính trễ đuổi theo của kẹp tốc độ**. Đó là lý do roadmap tưởng "vượt mục tiêu ở phía xấu" trong khi thực tế có thể tệ hơn nhiều — PT §2.1 đã sửa ước tính này thành ~300–500 ms; bảng trên giữ nguyên hướng sửa đó và tách riêng hai chế độ máy.

### 6.2 Thứ tự làm — đo trước, tune từng tầng, mỗi bước đo lại

**Bước 0 — ĐO TRƯỚC (không tune gì cả).** Lấy 4 số HUD `?perf=1` trên máy user + 1 máy trường thật (PT §6.1) + giao thức M6 (§7). Mục đích duy nhất: biết máy đang ở chế độ nào (§2.1) và nhiễu lúc dừng là bao nhiêu (M6-a). **Nếu không có số này, mọi bước sau đều là đoán mò — dừng lại ở bước 0.** Ghi tên máy/CPU/RAM, ánh sáng, khoảng cách ngồi vào doc đo.

**Bước 1 — One Euro β (rẻ nhất, hiệu quả lớn nhất ở chế độ GPU).** β X/H = 1,0, β Z = 0,5, thêm trần cutoff 4 Hz (X/H) / 3 Hz (Z) (§3.2). Đo lại M6-a (nhiễu lúc dừng) + M6-b (thời gian ổn định). **Dừng bước 1 khi:** M6-b cho thời gian ổn định X/H < 0,3 s và Z < 0,5 s, **hoặc** M6-a vượt ngưỡng nhiễu (§3.4) — vượt ngưỡng thì **hoàn lại β cũ**, không cố tăng tiếp.

**Bước 2 — Kẹp tốc độ 1,0 → 1,5 m/s (X/Z), giữ cao 0,6 m/s.** Làm cùng hoặc ngay sau bước 1 (hai hằng bổ sung nhau — §1). Đo lại M6-b + M6-c (vận tốc đỉnh) + trôi sau buông (M3). **Dừng khi:** M6-c cho thấy tay hiếm khi vượt 1,5 m/s (kẹp không còn là nút thắt), **hoặc** nhiễu lúc dừng tăng vượt ngưỡng. Chỉ lên 2,0 m/s nếu M6-c cho thấy tay thường xuyên vượt 1,5 m/s.

**Bước 3 — Damp vật cầm λ = 14 → 20.** Chỉ sau bước 1–2 (vật chỉ nên "dính" hơn khi tín hiệu vào đã sạch). Đo lại M6-b riêng cho vật (thời gian vật tới điểm dừng so với tay ảo). **Dừng khi:** vật tới điểm dừng chậm hơn tay ảo không quá 0,1 s, **hoặc** vật rung theo nhiễu (quay lại λ = 14).

**Bước 4 — Commit 100 ms → 50 ms (chỉ trên máy còn 30 Hz).** Chỉ khi sau bước 1–3 mà trễ logic–trực quan vẫn thấy được lúc buông (vật đáp lệch khỏi chỗ vừa thấy > 2 cm). Đo render FPS trước/sau — giảm > 10% thì hoàn lại 100 ms. **Không làm bước 4 trên máy đã hạ cấp** (§4.2).

**Bước 5 — Thang hạ cấp (chỉ nếu máy đo rơi vào nấc 1–2).** Không hạ ngưỡng 50/100 ms một cách mù — thay vào đó, đo xem máy kẹt ở nấc nào và vì sao: nếu trung vị 50–100 ms kéo dài, thử **giảm độ phân giải trước khi bỏ khung** (đảo thứ tự nấc 1–2: 320×240 trước, bỏ khung sau) — vì bỏ khung làm tay thưa mà không giảm được ms/khung (§2.2). Đây là thay đổi lớn hơn 4 bước trên (đổi thứ tự quyết định trong `decideHandDegradation` + `HandTrackingController.loop()`), cần vòng riêng + đo lại toàn bộ M6. **Không làm bước 5 cùng lúc với bước 1–4** — thay đổi hai tầng cùng lúc thì không biết tầng nào có tác dụng.

**Bước 6 — Web Worker (chỉ khi cổng mở trên máy thật).** Điều kiện đã code sẵn: render < 30 fps **và** trung vị > 100 ms **và** `latencyMs` > 250 ms (`handPerf.ts:42-55`, `HAND_GD4_PERF.md` §6.2). Nhưng cổng này chỉ mở được sau khi sửa cách đo `latencyMs` (§7.1) — với cách đo hiện tại, điều kiện thứ ba gần như không bao giờ đúng. **Không xây Worker trước khi cổng mở trên máy trường thật** — roadmap §4.2 thắng 8 và HAND_GD4_PERF.md §6.3 đã chốt điều này; file này đồng ý.

**Không làm (ghi rõ để khỏi làm lại):** Kalman filter thay One Euro (tốn ~2×, overshoot khi đổi hướng — roadmap §4.2 thắng 9); dự đoán 1 khung (khuếch đại nhiễu, overshoot khi dừng); tăng độ phân giải lên 720p/1080p; tăng `minCutoff` toàn cục thay cho β (mất chống nhiễu lúc dừng — β là cách đúng để "mở khi nhanh, hẹp khi dừng", tăng `minCutoff` thì mở cả lúc dừng).

### 6.3 Ngưỡng dừng — khi nào thì "đủ nhanh"

Mục tiêu lộ trình: **< 150 ms trung vị, tay cử động → vật phản hồi** (roadmap §4.1). Vì `latencyMs` hiện tại không đo được điều này (§7.1), ngưỡng dừng phải định nghĩa bằng **đo đầu-cuối thật**, không bằng HUD:

| Chỉ số dừng | Mục tiêu (máy GPU 30 Hz) | Chấp nhận (máy CPU hạ cấp) | Cách đo |
|---|---|---|---|
| Trễ đầu-cuối tay→vật (tay thật cử động → tay ảo/vật bắt đầu di chuyển, trung vị 10 lần thử) | **< 150 ms** | **< 250 ms + toast "máy yếu" hiện rõ** (roadmap §4.1) | Đo ngoài: quay video tay + màn hình cùng lúc, hoặc thêm mốc thời gian từ lúc landmark về (xem §7.1). **Không dùng `latencyMs` HUD làm chỉ số này** |
| Thời gian ổn định sau khi tay dừng (M6-b, trung vị) | X/H < 0,3 s · Z < 0,5 s | X/H < 0,5 s · Z < 0,8 s | M6-b: tay di chuyển 20 cm rồi dừng, đo tới khi tay ảo trong 2 cm điểm dừng |
| Nhiễu lúc dừng (M6-a, độ lệch chuẩn) | X/H < 5 mm · Z < 10 mm | như cột trái (nhiễu không được tăng theo nấc hạ cấp) | Tay yên 5 s, thống kê điểm đã lọc |
| Overshoot lúc dừng | < 2 cm | < 2 cm | M6-b: độ vượt quá điểm dừng trước khi ổn định |
| Tỉ lệ false grab / false release | < 5% / 20 lần thử (roadmap §4.3) | như cột trái | M3: 10 lần cầm–di chuyển–buông |
| Render FPS khi tay bật | ≥ 30 fps | ≥ 25 fps (mục tiêu nghiên cứu 26/11: inference ≥ 25 fps) | HUD `?perf=1` (`renderFps`, `perfStats.ts`) |

**Quy tắc dừng chung:** dừng tune một tầng ngay khi **bất kỳ** chỉ số nào trong bảng trên vượt ngưỡng xấu đi sau khi tune tầng đó — dù trễ có giảm. Ví dụ: β = 2,0 làm thời gian ổn định giảm từ 0,4 s xuống 0,25 s nhưng nhiễu lúc dừng tăng từ 4 mm lên 9 mm → **hoàn lại β = 1,0**. Tốc độ không được mua bằng nhiễu — học sinh đặt cốc lên lưới cần tay đứng yên, không cần tay nhanh thêm 100 ms.

**Dừng toàn bộ cụm tốc độ khi:** máy GPU đạt < 150 ms đầu-cuối **và** máy trường (CPU hạ cấp) đạt < 250 ms + toast rõ ràng — lúc đó chuyển sang V48/V49 (zoom/xoay), không tune thêm. Nếu máy trường không đạt < 250 ms dù đã làm hết bước 1–5 thì **ghi rõ "máy này chỉ đạt X ms" vào doc + giữ toast "máy yếu"**, không hạ mục tiêu xuống cho vừa số đo.

## §7. Đo trước bằng HUD `?perf=1` — và lỗi đo phải sửa trước khi tin HUD

### 7.1 `latencyMs` — số đo sai nghĩa, phải sửa trước khi dùng làm ngưỡng

`latencyMs` được ghi ở `LabViewport3D.tsx:6358-6362`:

```ts
if (hc.cursorSeq !== hc.latencySeqApplied) {
  const latMs = performance.now() - hc.cursorReceivedAtMs; // cursorReceivedAtMs = frameAtMs panel dispatch
  updateHandPerfStats({ latencyMs: Math.round(latMs) });
}
```

`cursorReceivedAtMs` là `frameAtMs` — thời điểm **panel dispatch sự kiện** (`HandCameraPanel.tsx:915`, `frameAtMs: nowMs` lúc panel nhận frame). Tức `latencyMs` = thời gian từ **panel dispatch → viewport ghi Object3D xong** — chỉ gồm: chờ `requestRender()` + 1 khung render (thường 0–16 ms). Nó **không gồm**: tuổi khung camera (0–33 ms), inference (10–150 ms), kẹp tốc độ, One Euro (τ 159–318 ms), damp vật (τ 71 ms). Nói cách khác, `latencyMs` đo đúng **1/6 chuỗi**, và là 1/6 nhẹ nhất.

Hệ quả thực tế:

- User cảm thấy chậm 300–500 ms nhưng HUD có thể hiện `latencyMs = 8 ms` — hai số không mâu thuẫn, vì chúng đo hai thứ khác nhau. **Đừng dùng `latencyMs` để bác bỏ phản hồi "chậm quá" của user.**
- Cổng Web Worker (`handPerf.ts:44`, `HAND_PERF_WORKER_LATENCY_MS = 250`) đòi `latencyMs > 250 ms` — với cách đo hiện tại, điều kiện này gần như không bao giờ đúng, nên **cổng Worker bị khóa chết bởi lỗi đo** (§2.3).
- PerfHud đọc `handPerfStats.latencyMs` (`PerfHud.tsx:60`) và hiện ra như "độ trễ tay→vật" — nhãn này sai nghĩa, cần đổi nhãn hoặc đổi cách đo.

**Đề xuất sửa đo (cho vòng đo/tune, không phải vòng tốc độ):** ghi thêm mốc thời gian từ **lúc `detectForVideo` bắt đầu** (hoặc từ `timestampMs` của video frame) qua `HandFrame` → panel → `frameAtMs`, để `latencyMs` đo từ **lúc inference bắt đầu → Object3D ghi xong**. Vẫn chưa gồm τ One Euro (là trễ pha, không đo bằng mốc thời gian đơn), nhưng ít nhất gồm camera + inference + render. Trễ pha của lọc phải đo riêng bằng M6-b (thời gian ổn định), không đo bằng mốc thời gian. **Cho tới khi sửa xong, mọi doc/vòng phải ghi rõ "`latencyMs` HUD chỉ đo dispatch→render, không phải đầu-cuối"** — không được viết "`latencyMs` = độ trễ tay→vật" trơn.

### 7.2 Checklist đo M6 (giao cho user + máy trường — trước mọi vòng tune)

Đo trên **máy user, bản V46 local**, rồi lặp lại trên **1 máy trường thật** (ghi tên máy/CPU/RAM). Camera laptop thường dùng, ngồi tư thế bình thường, ghi khoảng cách ngồi + ánh sáng + tay trái/phải.

**Bắt buộc trước mọi vòng sửa tốc độ — HUD `?perf=1` (PT §6.1, nhắc lại vì vẫn chưa có số):**

- [ ] Trung vị inference (ms) — quyết định máy ở chế độ nào (§2.1) và cổng 2 tay có mở không (ngưỡng 40 ms).
- [ ] Delegate (GPU/CPU) + độ phân giải video (640×480 / 320×240 / 240×180) + nấc hạ cấp nào đã kích hoạt (dựa vào `droppedFrames` có tăng không + toast "máy yếu" có hiện không).
- [ ] `latencyMs` — ghi kèm chú thích "chỉ đo dispatch→render" (§7.1), không dùng làm trễ đầu-cuối.
- [ ] Render FPS (`renderFps` — HUD tính từ `renderCount`, `perfStats.ts:24-30`).
- [ ] Dòng trạng thái panel khi giơ 2 tay: có hiện "2 TAY" không (quyết định zoom/xoay có chết vì cổng không — PT §4.1).

**M6-a — nhiễu lúc dừng (cho §3.4, quyết định β):** tay yên giữa khung 5 s → độ lệch chuẩn + biên độ đỉnh-đỉnh của điểm đã lọc theo từng trục X/H/Z. Ngưỡng: X/H < 5 mm, Z < 10 mm thì mới được tăng β.

**M6-b — đáp ứng bước (cho §3.2 + §5.2, đo hiệu quả tune):** di chuyển tay nhanh 20 cm sang ngang rồi dừng hẳn → thời gian tới khi tay ảo trong 2 cm điểm dừng; lặp 10 lần, lấy trung vị; đo riêng cho tay ảo và cho vật đang cầm (vật tới sau tay ảo bao lâu). Đây là số duy nhất chứng minh tune có tác dụng.

**M6-c — vận tốc tay thật (cho §4.1, quyết định kẹp):** di chuyển tay như lúc làm thí nghiệm thật → vận tốc đỉnh của điểm tay **trước kẹp** (cần HUD/log thêm — hiện `HandVelocityTracker` chỉ dùng nội bộ cho quán tính buông). Tay thường xuyên > 1,0 m/s thì kẹp là nút thắt; hiếm khi vượt thì kẹp không phải vấn đề.

**M6-d — tỉ lệ khung Z đóng băng (cho §2.4, quyết định β_Z):** đếm khung `freezeZ = true` / tổng khung trong 1 phút di chuyển thường (cần HUD/log thêm). Tỉ lệ > 20% thì β_Z vô nghĩa cho tới khi DepthTrust được đo lại.

**Những gì KHÔNG cần đo lại ở cụm tốc độ:** tay tới mép bàn (V46 đã khóa bằng synthetic); màu cam khi chụm (V46 đã khóa); cầm được vật trên kệ hay không (thuộc góc cầm nắm — nghiên cứu viên #1 + M3, không thuộc M6).

## §8. Những gì file này KHÔNG kết luận (giới hạn)

- **Chưa có số đo thật nào** — mọi ngưỡng β, kẹp tốc độ, commit trong file này là **đề xuất để thử theo thứ tự §6.2, có đo lại sau mỗi bước**, không phải hằng số chốt. Vòng tune nào áp dụng mà không đo M6 trước/sau thì vi phạm chính phương pháp file này đề xuất.
- **Dấu map Z, cửa pose 'pinch', cổng 2 tay, dính kệ** thuộc các góc khác (PT §1/§3/§4, nghiên cứu viên #1/#3/#4) — file này không quyết lại, chỉ ghi chú chỗ chúng tương tác với tốc độ (DepthTrust §2.4, cổng 2 tay §2.2, `speedScale` 2 tay §4.1).
- **Máy trường thật chưa từng đo** — mọi nhận định về "máy cấu hình thấp" trong §2 đều suy từ ngưỡng code + ước tính nghiên cứu 26/11, chưa có tên máy/CPU/RAM nào. M6 trên máy trường là phép đo bắt buộc, không phải đo thêm cho có.
- **Trễ pha One Euro không đo bằng mốc thời gian** — §7.1 sửa `latencyMs` vẫn không đo được τ lọc; τ lọc chỉ đo bằng M6-b. Đừng nhầm "latencyMs đã sửa" với "đã đo hết trễ".

## §9. Tóm tắt 3 phát hiện quan trọng nhất (cho điều phối viên)

1. **One Euro Z 0,5 Hz (τ ≈ 0,32 s) là tầng nặng nhất trên máy còn GPU; inference + thang hạ cấp là tầng nặng nhất trên máy yếu — hai chế độ, hai thủ phạm, phải đo HUD trước mới biết máy nào đang ở chế độ nào.**
2. **`latencyMs` trên HUD không đo trễ đầu-cuối (chỉ đo panel-dispatch → ghi Object3D, thường < 16 ms) — nó vừa làm người đọc tưởng hệ thống nhanh, vừa khóa chết cổng Web Worker (đòi > 250 ms).**
3. **Vật "lết" sau tay là do One Euro + damp λ = 14, không phải commit 100 ms — rút commit một mình sẽ không hết cảm giác này; thứ tự sửa đúng là β → kẹp 1,5 m/s → damp λ = 20 → commit 50 ms, mỗi bước đo lại bằng M6.**

## Tài liệu tham khảo (file:dòng đã trích)

- `src/hand-tracking/handMath.ts:113-145` (OneEuroFilter), `:213-221` + `:262-280` (ngưỡng hạ cấp 50/100 ms), `:301-302` + `:494-504` (kẹp tốc độ), `:306` (buông 100 ms), `:1323-1330` + `:1360-1385` (ultra), `:1009-1013` (cổng 2 tay), `:527-551` (vận tốc EMA).
- `src/hand-tracking/HandTrackingController.ts:148-150` (camera 30 fps), `:230-260` (vòng loop + bỏ khung + ultra 66 ms), `:262-275` (detectForVideo), `:376-423` (degradeToCpu), `:426-460` (degradeToUltra).
- `src/components/hand-tracking/HandCameraPanel.tsx:164-166` (khởi tạo 3 lọc), `:411-472` (trackHand: kẹp rồi lọc), `:856-860` (phát 'move' mỗi khung), `:915` (dispatch hand-cursor).
- `src/hand-tracking/handSession.ts:671-672` (commit move 100 ms), `:914-915` (commit rotate 100 ms), `:679` (neo lại sau 400 ms).
- `src/three-runtime/LabViewport3D.tsx:4904` (dt kẹp 0,05 s), `:6358-6362` (ghi latencyMs), `:6392-6394` (damp vật cầm λ = 14), `:10204-10257` (listener hand-cursor), `:1118-1120` (damp tay ảo λ = 20).
- `src/three-runtime/perfStats.ts:44-53` (HandPerfStats), `src/hand-tracking/handPerf.ts:42-55` (cổng Web Worker), `src/components/panels/PerfHud.tsx:60` (hiện latencyMs).
- `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md` §2 (ngân sách 5 tầng — nền tảng của file này), `docs/implementation/HAND_ROADMAP_IRONMAN.md` §4 (ngân sách < 150 ms), `docs/implementation/HAND_GD4_PERF.md` §6.4 (giữ β = 0 vì chưa đo).
