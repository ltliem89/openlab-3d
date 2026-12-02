# GĐ4 (Iron Man) — Mượt mà + máy yếu: HUD đo + nấc degrade cuối

Lộ trình: `docs/implementation/HAND_ROADMAP_IRONMAN.md` §5 (GĐ4), §4.2
(thắng 2/3/5/6/7/8), §4.3 (HUD đo + ngưỡng degrade), §8.1 (script GĐ4).
Nối tiếp: `HAND_GD1_AVATAR_GRAB.md`, `HAND_GD2_DEPTH.md`,
`HAND_GD3_TWO_HANDS.md` (GĐ1–GĐ3 — không làm lại).
Trạng thái: **IMPLEMENTED + VERIFIED 2026-11-27** (local run copy only, NOT yet pushed).
Script: `scripts/verify-vong28-hand-perf.ts` — **66 PASSED, 0 FAILED**.

## 1. Phạm vi GĐ4 (đã làm)

1. **HUD đo cho dev** (lộ trình §4.3) — mở rộng `PerfHud` sẵn có của Vòng 6
   (chỉ hiện khi URL có `?perf=1` — cờ đã có, không làm cờ mới, không hiện
   với học sinh): FPS render thật (delta số frame viewport đã render —
   không phải rAF của HUD), trung vị inference 30 frame, độ trễ tay→vật
   đầu-cuối, số khung bỏ, delegate + độ phân giải. Khối tay chỉ hiện khi
   camera đã chạy (có mẫu inference). Kho số đo dùng chung mới
   `handPerfStats` (`three-runtime/perfStats.ts`): controller ghi số
   inference/delegate/độ phân giải, viewport ghi độ trễ, reset khi tắt
   camera (HUD không hiện số phiên cũ).
2. **Nấc degrade cuối** (lộ trình §4.2 thắng 3): trung vị inference
   > 150 ms kéo dài ~2 s TRONG KHI đã hạ cấp CPU → 240×180 + inference
   15 Hz + toast "máy yếu, đã giảm chất lượng" (i18n vi+en, hàng đợi toast
   Z2). Một chiều như các nấc cũ (không tự quay lại); nấc này cũng ép về
   1 tay (không bật 2 tay khi máy rất yếu). Ngưỡng cũ 50/100 ms KHÔNG đổi.
3. **Sửa vẽ overlay 2D** (thắng 5): `draw()` chỉ đặt lại `canvas.width/
   height` khi kích thước video đổi (trước đây đặt lại mỗi khung — ép
   resize + clear canvas); panel thu nhỏ (mini 96×72) vẽ khung xương tối
   đa mỗi 2 khung (qua `drawThrottled` + gương `minimizedRef` vì `draw`
   chạy trong closure effect mount 1 lần).
4. **Sửa state theo khung** (thắng 6): `setStatus`/`setGrabbing`/`setHandSeen`
   chỉ gọi khi giá trị đổi — GĐ1/GĐ3 đã khóa phần lớn; GĐ4 khóa nốt
   callback `onDegraded` (trước đây gọi trực tiếp — mỗi lần hạ cấp chỉ
   1 lần nên không lộ, nhưng nấc cuối gọi thêm 1 lần nữa nên khóa lại cho
   đúng luật). Vị trí tay, vận tốc, `s_ref`, trạng thái slot đã đi qua ref
   từ GĐ1–GĐ3 (không qua React state); script quét mọi call site để khóa.
5. **Giảm tải render khi tay bật** (thắng 7): camera tay bật → thẻ hướng
   dẫn tự thu thành pill (`guideForceCollapsed` thêm `handCameraOn` —
   tiền lệ Vòng 19: một cột chỉ một panel mở rộng; tắt camera trả lại theo
   lựa chọn tay); modal mạng nơ-ron đang mở → tự thu thành pill (App nghe
   `openlab:hand-camera-state`, chỉ thu khi modal đang mở — nếu modal đang
   đóng mà đặt minimized=true thì lần mở sau sẽ hiện pill thay vì modal);
   đang cầm vật bằng tay → tia neural mờ 50% (như lúc kéo chuột — gọi
   edge-triggered qua `handBeamDimRef`, không chạm material mỗi khung).
6. **Xác nhận tách inference khỏi render** (thắng 2): cơ chế có sẵn đã đúng
   — chỉ inference khi video có frame mới (`currentTime !==
   lastVideoTimeMs`), tab ẩn dừng hẳn (visibilitychange), khóa camera
   30 fps, vòng lặp inference chạy bằng rAF riêng. KHÔNG xây lại; chỉ xác
   nhận bằng test tĩnh + ghi vào doc.
7. **Đánh giá Web Worker inference** (thắng 8) — CHỈ ĐÁNH GIÁ, KHÔNG XÂY
   (xem §6).
8. **One Euro β giữ 0** — không tune (không có số đo máy thật — xem §6).

## 2. File đã đổi

### 2.1 `src/hand-tracking/handMath.ts` — §GĐ4 mới (append cuối file, :1231–1293)
- `decideUltraDegradation` + hằng số: `HAND_ULTRA_DEGRADE_MEDIAN_MS = 150`,
  `HAND_ULTRA_DEGRADE_SUSTAIN_MS = 2000`,
  `HAND_ULTRA_INFERENCE_INTERVAL_MS = 66` (15 Hz),
  `HAND_ULTRA_RESOLUTION_WIDTH/HEIGHT = 240/180`. Thuần, có test.
- Append bằng `mode: "append"` (bài học GĐ3 §6 — không ghi đè file).
- Ngưỡng cũ `HAND_DROP_FRAME_MEDIAN_MS = 50` / `HAND_DEGRADE_MEDIAN_MS =
  100` và `decideHandDegradation` KHÔNG đổi (hồi quy trong script §2).

### 2.2 `src/hand-tracking/handPerf.ts` (mới)
- `HandPerfSnapshot` (7 trường HUD) + `shouldTryWebWorker` — cổng quyết
  định Worker: true chỉ khi render < 30 fps VÀ inference > 100 ms VÀ
  trễ > 250 ms (xem §6). Thuần, có test.

### 2.3 `src/three-runtime/perfStats.ts`
- `perfRenderStats` thêm `renderCount` (tăng 1 trong
  `updatePerfRenderStats` — hàm này được gọi đúng 1 lần mỗi lần viewport
  render nên đây là số frame render thật).
- `handPerfStats` + `updateHandPerfStats(patch)` + `resetHandPerfStats()`.

### 2.4 `src/hand-tracking/HandTrackingController.ts`
- `degradeToUltra` (:414): không tạo lại landmarker (đã CPU) — chỉ giảm
  video 240×180 @ 15 fps + ép 1 tay + reset cổng + báo panel kind
  'ultra'. `onDegraded` thêm tham số `kind?: 'cpu' | 'ultra'` (start :130,
  degradeToCpu :363, degradeToUltra :415).
- Vòng lặp: đánh giá `decideUltraDegradation` mỗi frame (:232); throttle
  15 Hz khi ở nấc cuối (:249, bỏ khung + đếm `droppedFrames`); ghi
  `handPerfStats` sau mỗi lần detect (:274); đếm khung bỏ ở nấc
  drop-frames (:206). `setNumHands` chặn bật 2 tay khi đã hạ cấp (chốt
  chặn thứ hai sau cổng GĐ3).
- `stop()`: reset nấc cuối + `resetHandPerfStats()`.

### 2.5 `src/components/hand-tracking/HandCameraPanel.tsx`
- `draw()` chỉ resize khi đổi kích thước; `drawThrottled` (:344) + gương
  `minimizedRef`/`drawCountRef` (mini vẽ mỗi 2 khung); mọi lần vẽ qua
  `drawThrottled` (:551, :785).
- `onDegraded` khóa `setStatus` bằng `lastStatus` + kind 'ultra' dispatch
  `openlab:toast` (:800–819, key `layout.handWeakMachine`).
- Dispatch `openlab:hand-camera-state` {on: true} sau khi start thành công
  (:840), {on: false} lúc cleanup (:856).
- `HandCursorDetail` thêm `frameAtMs: number` (:91; 3 điểm dispatch
  :543, :767, :881) để viewport đo độ trễ.
- Kiểu mới export: `HandCameraStateDetail`, `HandToastDetail`.

### 2.6 `src/three-runtime/LabViewport3D.tsx`
- `handCursorRef` thêm `cursorSeq`/`cursorReceivedAtMs`/
  `latencySeqApplied` (:2416–2432); `handBeamDimRef` (:2436);
  `handCameraOn` state (:2439).
- Listener `handleHandCursor` (:10130): ghi mốc frameAtMs + mờ tia khi
  cầm (edge-triggered, kết hợp `dragStateRef.isDragging`).
- Per-frame (:6341): đo độ trễ khi có sự kiện cursor mới
  (`updateHandPerfStats({ latencyMs })`).
- Listener `openlab:hand-camera-state` + cleanup; `guideForceCollapsed`
  thêm `|| handCameraOn` (:11473).

### 2.7 `src/App.tsx`
- Effect mới (:824–851): nghe `openlab:hand-camera-state` → thu modal
  Neural thành pill (chỉ khi đang mở, đọc qua `showNeuralModalRef`);
  nghe `openlab:toast` → `notify()` vào hàng đợi Z2 (tối đa 2, tự tắt
  4 s/8 s như mọi toast khác).

### 2.8 `src/components/panels/PerfHud.tsx`
- Đọc `handPerfStats` + tính FPS render thật từ delta `renderCount` mỗi
  nhịp 1 s; khối tay chỉ hiện khi `hand.samples > 0`; key mới
  `perf.renderFps` / `perf.hand`.

### 2.9 i18n — `src/i18n/vi.ts` + `src/i18n/en.ts`
- `layout.handWeakMachine` (toast nấc cuối), `perf.renderFps`,
  `perf.hand` (placeholder {median} {latency} {dropped} {delegate}
  {resolution} khớp vi/en — verify-i18n xanh).

### 2.10 `scripts/verify-vong16-hand-hardening.ts` (1 check cập nhật)
- Check chuỗi `onDegraded?: (messageVi: string) => void` → signature mới
  có `kind` (hành vi không đổi: vẫn callback riêng, không dùng onError).
  Tiền lệ Vòng 17/19: cập nhật check chuỗi lỗi thời khi implementation
  đổi có chủ đích. Sau sửa: 30 PASSED (trước 29 + 1 fail).

## 3. Checkpoint

- Script mới `scripts/verify-vong28-hand-perf.ts`: **66 PASSED, 0 FAILED**
  (nấc cuối 9, ngưỡng cũ 6, cổng Worker 7, dây nối controller 10, panel 9,
  viewport 4, App/HUD/i18n 7, thắng 2 có 4, β = 0 có 2, hồi quy GĐ1–GĐ3 7).
- `npx tsc --noEmit`: **exit 0**.
- `npm run build`: **exit 0**, chunk chính `dist/assets/index-CaDtCiDw.js`
  **983.561 B** (GĐ3: 982.894 B → +667 B, margin 65.015 B dưới trần
  1.048.576 B).
- Toàn bộ battery: **64/64 script exit 0** → **2.699 PASS, 0 FAIL, 3 SKIP**
  (GĐ3: 2.632 + 66 mới + 1 check hardening sửa lại; 3 SKIP là giới hạn
  KaTeX CSS tsx đã biết).
- Hồi quy: `verify-vong26-hand-depth` 126 PASSED, `verify-vong27-hand-two`
  114 PASSED, `verify-hand-tracking` 31 PASSED, `verify-i18n` 256 PASSED
  (2 SKIP), `verify-vong16-hand-hardening` 30 PASSED.
- Không chạm: guard WF-01–WF-15, solver khoa học, GUM, trọng lực, đường
  dock ống đong, ngưỡng degrade cũ (50/100 ms), `public/hand-tracking/`,
  scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.

## 4. Sự cố trong lúc làm (đã sửa)

1. **Import sai đường dẫn** (`../../three-runtime/perfStats` trong
   controller — phải là `../three-runtime/perfStats`): tsc báo 2 lỗi,
   đã sửa + sửa luôn kiểu `onDegraded` của `degradeToCpu` (thiếu tham
   số `kind`). Sau sửa tsc 0.
2. **Script GĐ4 fail 1 check** (`draw(` trong comment bị regex đếm nhầm
   thành lời gọi): sửa check để bỏ dòng comment trước khi đếm. Sau sửa
   66/66.
3. **Battery fail 1 script cũ** (`verify-vong16-hand-hardening`, check
   chuỗi signature `onDegraded` lỗi thời sau khi GĐ4 thêm `kind`): cập
   nhật check theo tiền lệ Vòng 17/19 (xem §2.10). Sau sửa 64/64.

## 5. Điểm chưa xác minh — NÓI THẲNG (chỉ kiểm được bằng máy thật sau merge)

- **Không có máy trường yếu thật để đo.** Mọi ngưỡng (50/100/150 ms,
  2 s, 240×180, 15 Hz) là heuristic từ mục tiêu inference ≥ 25 fps /
  render ≥ 30 fps / trễ < 150 ms (GPU) / < 250 ms (CPU). **Không tuyên
  bố đạt mục tiêu nào** — HUD (?perf=1) giờ có đủ 5 số để đo thật, nhưng
  chưa có số đo nào. Cần: tên máy đo + bộ số HUD trên máy đó (xem §7).
- **Cảm giác HUD / nấc cuối / mờ tia / thu panel** chưa thử bằng mắt:
  toast "máy yếu" có hiện đúng lúc không, thẻ hướng dẫn có thu đúng khi
  camera bật không, modal Neural có thu thành pill đúng không, tia mờ
  khi cầm tay có đọc được không, FPS render thật có đúng không.
- **Độ trễ tay→vật đo được là trễ dispatch→render** (từ `frameAtMs` lúc
  panel dispatch tới lúc Object3D ghi xong) — chưa gồm thời gian
  camera + inference (inference ms đo riêng, hiện cùng HUD).
- **FPS render = 0 lúc rảnh là đúng** (render theo nhu cầu) — đừng đọc
  nhầm thành "máy yếu" khi không có gì chuyển động.
- **Hiệu năng thật của drawThrottled / setStatus khóa** chưa đo bằng
  profiler — chỉ là sửa theo suy luận code (tiết kiệm thật nhưng nhỏ).

## 6. Đánh giá Web Worker inference (thắng 8) — CHỈ ĐÁNH GIÁ, KHÔNG XÂY

### 6.1 Vì sao chưa xây

1. **Chưa chứng minh được main-thread là nút thắt.** Không có máy yếu
   thật, không có số đo nào cho thấy render FPS thấp TRONG KHI inference
   cao. Suy luận từ code không đủ: render chậm có thể do cảnh 3D nặng
   (Worker không giúp), inference chậm một mình thì thang degrade 4 nấc
   đã xử lý, trễ cao một mình có thể do commit logic (đã tách tầng trực
   quan ở GĐ1).
2. **Chi phí kỹ thuật cao, rủi ro lớn.** `detectForVideo` sang Worker cần
   ImageBitmap từ video frame + tasks-vision chạy trong Worker ESM
   (FilesetResolver + WASM trong worker context) — nghiên cứu cảnh báo
   "ESM worker + tasks-vision khó chịu". Thêm nữa: landmark phải postMessage
   về main thread mỗi khung (structured clone 21 landmark × 2 tay là rẻ,
   nhưng đồng bộ khung hình/video time giữa 2 thread là phức tạp mới).
3. **Lợi ích chưa chắc lớn.** Inference GPU 10–30 ms/khung đã nhỏ so với
   render ~16 ms; chỉ khi inference CPU 30–80 ms/khung chen render thì
   Worker mới đáng — đúng trường hợp máy yếu, nhưng đó cũng là trường
   hợp delegate CPU + 240×180 + 15 Hz (nấc cuối GĐ4) đã giảm tải xuống
   mức chấp nhận được.

### 6.2 Cổng quyết định (đã code, có test)

`shouldTryWebWorker(snapshot)` trong `src/hand-tracking/handPerf.ts`:
true chỉ khi cả 3 cùng xấu trên cùng một máy thật — render < 30 fps VÀ
inference trung vị > 100 ms VÀ trễ tay→vật > 250 ms. Một điều kiện xấu
riêng lẻ chưa đủ (xem chú thích trong code). Hàm này là cổng KIỂM TRA
trên một snapshot; việc "xấu bền bao lâu" là trách nhiệm của người quan
sát HUD trên máy thật — không tự động kích hoạt gì cả.

### 6.3 Điều kiện để xây sau

1. Đo HUD trên máy trường yếu nhất, thấy cả 3 điều kiện của cổng cùng
   xấu và duy trì qua nhiều phiên (ghi tên máy + bộ số vào doc).
2. Xác nhận bằng profiler rằng `detectForVideo` chiếm phần lớn thời gian
   main-thread trong lúc render chậm (chứ không phải draw call/triangles).
3. Thử nghiệm proof-of-concept Worker riêng (không chạm code chính):
   tasks-vision chạy được trong Worker ESM + ImageBitmap + đo được
   latency Worker→main. Chỉ merge khi PoC cho thấy render FPS tăng rõ
   trên cùng máy đo ở (1).

### 6.4 One Euro β

Giữ β = 0 (mặc định `OneEuroFilter`). Không có số đo nào cho thấy β > 0
giúp ích (β thích ứng theo tốc độ chỉ có ý nghĩa khi đã đo được nhiễu
theo trục trên tay thật). Tune sau khi đo, theo từng trục (Z nhiễu nhất).

## 7. Checklist đo máy thật sau merge (bắt buộc trước khi tuyên bố đạt)

- Máy trường yếu nhất (ghi tên máy + CPU/GPU/RAM): mở `?perf=1`, bật
  camera, cầm vật di chuyển 1 phút — ghi: inference trung vị, FPS
  render, trễ tay→vật, số khung bỏ, delegate + độ phân giải, nấc degrade
  nào đã kích hoạt, toast "máy yếu" có hiện không.
- Ánh sáng lớp thường + tay học sinh nhiều cỡ tuổi + tay trái: tracking
  thành công ≥ 90% ánh sáng tốt / ≥ 75% ánh sáng lớp (mục tiêu lộ trình
  §4.3 — đo rồi mới tuyên bố).
- False grab/release < 5% trên 20 lần thử (mục tiêu §4.3).
- Cảm giác: thu panel khi camera bật, mờ tia khi cầm, vẽ thưa ở mini
  preview có thấy giật không, HUD có đủ 5 số không.

## 8. GĐ4 xong — lộ trình Iron Man GĐ1–GĐ4 hoàn tất (code)

GĐ1 (tay ảo + 1 tay), GĐ2 (chiều sâu), GĐ3 (2 tay), GĐ4 (mượt + máy yếu)
đã implement + verify xong ở local run copy. Còn lại GĐ5 (xoay 2 tay +
kéo rời bộ phận — phase sau, không hứa ngày) và toàn bộ việc kiểm bằng
tay thật + camera thật + máy yếu thật sau merge (xem §5, §7).
