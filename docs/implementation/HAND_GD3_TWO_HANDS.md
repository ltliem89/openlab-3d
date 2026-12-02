# GĐ3 (Iron Man) — Hai tay: phóng to khung nhìn (G7) + cầm 2 tay (G9)

Lộ trình: `docs/implementation/HAND_ROADMAP_IRONMAN.md` §5 (GĐ3), §2.2 (cử chỉ
2 tay G7/G9), §3.3–§3.4 (máy trạng thái + luật ưu tiên), §4.2 thắng 4 (cổng
hiệu năng), §6.7 (phóng to khung nhìn), §8.1 (script GĐ3).
Nối tiếp: `HAND_GD1_AVATAR_GRAB.md`, `HAND_GD2_DEPTH.md` (GĐ1–GĐ2 — không làm lại).
Trạng thái: **IMPLEMENTED + VERIFIED 2026-11-27** (local run copy only, NOT yet pushed).
Script: `scripts/verify-vong27-hand-two.ts` — **114 PASSED, 0 FAILED**.

## 1. Phạm vi GĐ3 (đã làm)

1. **Cổng hiệu năng 2 tay** (lộ trình §4.2 thắng 4): chỉ bật 2 tay khi trung vị
   inference GPU < 40 ms duy trì 5 s liên tục (tái dùng trung vị cửa sổ 30
   frame của `decideHandDegradation` — không đo kiểu mới, không thêm chi phí).
   Không đạt → giữ 1 tay + gợi ý rõ "Máy này chỉ dùng được 1 tay" (i18n vi+en).
   Khi máy đang 1 tay, tay thứ hai bị bỏ qua hoàn toàn (landmarker vẫn `numHands: 1`,
   không inference thêm). Chuyển 1↔2 tay chỉ khi không cầm vật (đang cầm thì hoãn
   tới lúc buông). Hạ cấp CPU → ép về 1 tay ngay + reset cổng.
2. **G7 spread zoom — PHÓNG TO KHUNG NHÌN, KHÔNG scale vật** (§6.7): cả 2 tay mở
   (G1), span landmark 9–9 đổi > 10% giữ ≥ 200 ms → zoom camera (dolly theo cơ chế
   camera goal sẵn có của LabViewport3D, kẹp [0,28, 11,5] như `handleSmoothZoom`).
   Tâm zoom tại vật đang chọn, nếu chưa chọn gì thì tại điểm giữa 2 tay. Zoom mượt
   (hệ số mỗi khung kẹp ±3%, vòng camera goal damp λ=10 làm mượt tiếp). Đang cầm
   vật thì KHÔNG zoom (tay thứ hai xuất hiện khi đang cầm thì bị bỏ qua, luật tay
   đầu tiên thắng §3.4). 1 tay rời → zoom dừng tại mức hiện tại, không quay về.
3. **G9 cầm 2 tay**: 1 tay nắm (G4) + 1 tay chụm (G2) → cầm 2 tay (di chuyển chậm
   một nửa + ổn định hơn: lọc One Euro riêng + `clampHandDelta` speedScale 0,5).
   Tay nắm là NEO (giữ vật tại chỗ, không tự di chuyển vật), tay chụm là tay dẫn.
   Chỉ khi không đang zoom. Buông 1 trong 2 tay vẫn giữ vật bằng tay còn lại
   (không rơi), buông cả 2 mới rơi (quán tính có kẹp như GĐ1 — rơi với vận tốc 0
   vì vật đã đứng yên trong lúc neo giữ).
4. **Máy trạng thái ý định thêm ZOOM_INTENT/ZOOMING** (từ HOVER, 2 tay mở + span
   đổi ≥ 200 ms); 1 tay rời → về HOVER (zoom dừng tại mức hiện tại). Luật ưu
   tiên §3.4 giữ nguyên.
5. **`mirrorHandedness`**: tay trái/phải đúng sau lật gương (xem §3).
6. **i18n**: 4 key mới + 1 key cập nhật, vi+en đồng bộ, verify-i18n xanh.

## 2. File đã đổi

### 2.1 `src/hand-tracking/handMath.ts` — §GĐ3 mới (:884–1228) + 1 tham số
- `clampHandDelta` thêm tham số `speedScale = 1` (:427): cầm 2 tay truyền 0,5.
- `HandSide` + `mirrorHandedness` (:917): xem §3.
- `TwoHandGate` + hằng số (:942): `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`,
  `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`, `HAND_TWO_HANDS_GATE_MIN_SAMPLES = 30`.
  Một chiều (latched): đã bật thì giữ, trừ khi hạ cấp CPU thì tắt + đếm lại.
  Trung vị đúng 40 ms thì KHÔNG bật (phải < 40, chặt). Chưa đủ 30 mẫu / median
  NaN → không bật.
- `spanBetweenLm9` (:990): khoảng cách lm9–lm9 (chuẩn hoá ảnh).
- `TwoHandZoomTracker` + hằng số (:1021): `HAND_ZOOM_SPAN_CHANGE = 0.1`,
  `HAND_ZOOM_CONFIRM_MS = 200`, `HAND_ZOOM_FRAME_FACTOR_MIN/MAX = 0.97/1.03`.
  idle → intent (2 tay mở) → zooming (span đổi > 10% cùng hướng ≥ 200 ms);
  factor = span khung này / span khung trước, kẹp ±3%/khung; 1 tay rời hoặc
  1 tay không mở → idle (zoom dừng, không quay về).
- `TwoHandGrabTracker` + `TwoHandGrabMode` (:1143): xem §4 (nguyên tắc "chỉ rơi
  khi không tay nào giữ" + xác nhận 100 ms buông chủ động / 300 ms mất dấu).

### 2.2 `src/hand-tracking/HandTrackingController.ts`
- `HandFrame` → `{ hands: [{ landmarks, handedness }], timestampMs }` (:32–40).
- `numHands` field (:~70) + `setNumHands(1|2)` (:261): tạo lại landmarker giữ
  delegate hiện tại (GPU/CPU); thất bại thì giữ số cũ.
- Cổng hiệu năng trong vòng lặp (:~190–205): đánh giá gate từ
  `decision.medianMs`/`decision.sampleCount` của `decideHandDegradation`;
  báo `onTwoHandsGate` (tham số mới của `start()`, :118) chỉ khi đổi trạng thái.
- `degradeToCpu` (:307): ép `numHands = 1` + reset cổng + báo panel tắt 2 tay.
- `stop()` (:348): về 1 tay + reset cổng.
- Nhãn trái/phải qua `mirrorHandedness` (:229).

### 2.3 `src/components/hand-tracking/HandCameraPanel.tsx` — viết lại frame handler
- `HandSlotState` + `newHandSlotState()` (:~140): slot A giữ toàn bộ hành vi
  GĐ1/GĐ2 (máy trạng thái, bộ lọc, luật Z, hiệu chuẩn); slot B song song
  (không hiệu chuẩn riêng — dùng chung s_ref của slot A, tay trái/phải cỡ
  tương đương; xem §5).
- Slot theo tay trái/phải (:525): tay xuất hiện đầu tiên trong phiên thành slot A,
  ổn định cả phiên (không đổi khi tay ra/vào khung — tránh nhảy máy trạng thái).
  Cùng một nhãn (MediaPipe gán nhầm) thì tay sau bị bỏ qua 1 khung.
- `trackHand()` (:~330): GĐ1/GĐ2 giữ nguyên (cỡ pixel → hiệu chuẩn chỉ slot A →
  đóng băng Z → mapper mới → kẹp tốc độ → One Euro), thêm `speedScale`
  (tay dẫn 0,5 khi cầm 2 tay).
- Zoom (:~560): chỉ khi KHÔNG cầm + đủ 2 tay mở; dispatch `openlab:hand-zoom`
  `{factor, midX, midZ}` mỗi khung zooming.
- Định tuyến phát sự kiện (:~600): đang cầm thì chỉ tay DẪN được phát, tay kia
  bị bỏ qua hoàn toàn; `grab` khi đang cầm thì không phát (App sẽ cầm lại vật
  khác nếu nhận grab thứ hai — `handleHandEvent` ghi đè `handGrabRef`); 
  `release`/`tap`/`tracking-lost` của tay dẫn chỉ phát khi cầm 1 tay (cầm 2
  tay/neo giữ thì tracker giữ quyền rơi); `place` của tay dẫn luôn phát (G4).
- Tracker cầm 2 tay (:~640): tay dẫn = `guideSlot` (đặt lúc grab), tay neo =
  tay còn lại; chưa cầm thì neo là tay đang nắm (nếu có). Tracker drop → phát
  `release` vận tốc 0 + dọn trạng thái giữ.
- Vận tốc tay theo điểm tay DẪN khi đang cầm (reset khi cầm mới).
- `heldPoint` trong `openlab:hand-cursor` (:~690): điểm tay dẫn để viewport dẫn
  đúng vật đang cầm (tay dẫn có thể là tay 2).
- Cổng hiệu năng: `applyTwoHands()` + `pendingTwoHands` (:224, :248) — hoãn bật
  2 tay tới lúc buông nếu cổng bật trong lúc đang cầm.
- `draw()` 2 tay: tay neo vẽ màu cam (đậm hơn), tay dẫn chấm lm9 xanh dương.
  Không dùng chữ trên canvas (canvas đã lật ngang nên chữ sẽ ngược).
- Cleanup unmount: kiểm cả 2 máy trạng thái, buông nhẹ trước khi dừng track.
- Mini preview + panel chính: badge "2 TAY" khi 2 tay bật; dòng cuối đổi theo
  `twoHands` (handTwoHandsOn / handOneHandOnly).

### 2.4 `src/three-runtime/LabViewport3D.tsx`
- Helper module-level `createHandAvatarParts()` (:1060) + `poseHandAvatar()`
  (:1092, dùng chung tay 1 + tay 2; toán gương giữ nguyên GĐ1) + interface
  `HandAvatarParts` (:~1050).
- `handCursorRef` mở rộng (:2402): `point2`/`grabbing2`/`landmarks2`/
  `lastSeen2Ms`/`heldPoint`.
- `handAvatar2Ref` (:2437, material riêng — mờ/màu độc lập) +
  `lastManualOrbitMsRef` (:2440).
- Tạo tay ảo qua helper (:4375 tay chính, :4422 tay thứ hai — không bóng đáp
  riêng; bóng đáp vẫn 1 cặp ở tay chính, đếm `ghostDisc` ×4 / `ghostLine` ×5
  không đổi — script GĐ2 §9k vẫn xanh).
- Per-frame (:6317): tay chính qua `poseHandAvatar`; vật đang cầm + bóng đáp
  theo `heldPoint` (điểm tay dẫn) thay cho `point` — GĐ1: heldPoint = point lúc
  đang cầm nên hành vi 1 tay không đổi; tay thứ hai vẽ khi thấy gần đây, cam
  khi tay 2 đang cầm.
- Listener `openlab:hand-zoom` (:~10130): dolly camera (KHÔNG scale vật) —
  tâm zoom tại vật đang chọn (`selectedInstanceIdRef` + `instanceObjectsRef`),
  không thì điểm giữa 2 tay (`midX`/`midZ`, y = mặt bàn + 0,05); kẹp
  [0,28, 11,5]; qua `cameraGoalPosRef`/`cameraGoalTargetRef` (damp λ=10);
  bỏ qua khi vừa xoay/chuột thủ công < 300 ms (`lastManualOrbitMsRef`, ghi ở
  listener orbit 'start' + 'wheel' :4813/:4822).
- Cleanup: gỡ listener `openlab:hand-zoom`.

### 2.5 i18n — `src/i18n/vi.ts` (:299–302) + `src/i18n/en.ts` (:293–296)
- Mới: `handTwoHandsOn`, `handZooming`, `handTwoHandGrab`, `handAnchor`.
- Cập nhật: `handOneHandOnly` (GĐ1: "GĐ1 chỉ nhận 1 tay…" → "Máy này chỉ dùng
  được 1 tay (hiệu năng chưa đủ cho 2 tay).").

### 2.6 `src/App.tsx` — KHÔNG đổi
Panel phát cùng các loại HandEvent cũ; zoom đi thẳng panel → viewport, không
qua App. (App ghi đè `handGrabRef` nếu nhận grab thứ hai — panel chặn ở §2.3.)

## 3. mirrorHandedness — quyết định và bằng chứng

Tài liệu chính thức Hand Landmarker (developers.google.com — Task output):
"Handedness corresponds to the subject's hands, not the viewer; passing a
horizontally mirrored image inverts these labels." App đưa khung hình THÔ của
getUserMedia vào `detectForVideo` (chỉ màn hình hiển thị mới lật bằng CSS
`-scale-x-100`); mapping bench GĐ1 cũng giả định tọa độ thô chưa lật. Vì vậy
nhãn MediaPipe ĐÃ là tay thật của người dùng — `mirrorHandedness` là hàm
identity, là ĐIỂM DUY NHẤT được phép đổi (thành swap) nếu kiểm bằng tay thật
sau merge chứng minh ngược lại. Tài liệu legacy MediaPipe Hands v0.8.4 nói
ngược lại ("assuming the input image is mirrored… please swap") nhưng đó là
solution cũ, không phải tasks-vision HandLandmarker 0.10.14 đang dùng.
Blast radius nếu sai vẫn nhỏ: avatar dựng từ landmark (hình/vị trí đúng);
handedness chỉ key slot + vai trò dẫn/neo tính theo tư thế, không theo nhãn.

## 4. Tracker cầm 2 tay — nguyên tắc đã chốt trong lúc làm

Bản đầu của tracker có lỗi: tay dẫn mất dấu nhưng neo còn nắm thì vẫn đếm
grace rồi rơi — sai với luật "buông 1 tay vẫn giữ vật". Đã viết lại theo
nguyên tắc duy nhất: **VẬT RƠI CHỈ KHI KHÔNG TAY NÀO GIỮ** (dẫn chụm = giữ;
neo nắm = giữ). Mọi chuyển đổi khác chỉ đổi chế độ:
- two-hand + dẫn buông/mất, neo còn nắm → anchor-hold (không rơi).
- two-hand + neo mở/rời, dẫn còn chụm → single (không rơi).
- anchor-hold + dẫn chụm lại → two-hand.
- Không tay nào giữ → rơi CÓ XÁC NHẬN: 100 ms khi cả 2 tay còn trong khung
  (buông chủ động — cùng ngưỡng `HAND_RELEASE_CONFIRM_MS` GĐ1), 300 ms khi
  có tay mất dấu (cùng grace `HAND_LOST_GRACE_MS` GĐ1).
- Nắm < 100 ms không tính là neo (cùng ngưỡng `HAND_FIST_CONFIRM_MS` GĐ1).
Quyết định UX ghi lại: `place` (nắm tay dẫn lúc đang cầm, G4) VẪN phát trong
lúc cầm 2 tay/neo giữ (đặt xuống nhẹ, dọn tracker) — chỉ máy trạng thái của
tay dẫn (đang dragging) mới phát được `place`, tay neo không phát được nên
không xung đột với vai trò neo.

## 5. Điểm chưa xác minh (chỉ kiểm được bằng tay thật + camera thật sau merge)

- **Cổng hiệu năng**: 40 ms / 5 s là số thiết kế — chưa đo median inference
  thật trên máy trường yếu; chưa biết máy nào bật được 2 tay, máy nào không.
- **Cảm giác zoom**: tốc độ ±3%/khung + damp λ=10 là ước lượng; tâm zoom tại
  vật chọn / điểm giữa, giới hạn [0,28, 11,5], bỏ qua 300 ms sau xoay chuột
  chỉ kiểm được bằng mắt.
- **Tay trái/phải**: `mirrorHandedness` = identity theo tài liệu chính thức —
  phải kiểm bằng tay thật: giơ tay trái → avatar hiện tay trái (xem §3).
- **Cảm giác cầm 2 tay**: chậm một nửa + neo giữ + buông 1 tay vẫn giữ — chỉ
  kiểm được bằng tay thật; thứ tự cầm đảo nhau (tay nắm trước rồi chụm sau)
  cũng vậy.
- **Hiệu chuẩn tay 2**: slot B dùng chung s_ref của slot A (tay trái/phải cỡ
  tương đương, sai số nhỏ); chưa đo độ lệch Z giữa 2 tay.
- **2 tay cùng nhãn** (MediaPipe gán nhầm): tay sau bị bỏ qua 1 khung — hiếm,
  chấp nhận.
- **dollyCameraOffset** không test trực tiếp trong Node (import viewport kéo
  theo KaTeX .css) — chỉ kiểm tĩnh handler gọi đúng hàm + kẹp như
  `handleSmoothZoom`; toán dolly đã được dùng trong production.
- **GĐ3 chưa làm**: HUD đo + nấc degrade cuối (GĐ4), xoay 2 tay + kéo rời
  (GĐ5 — G8).

## 6. Sự cố trong lúc làm — ghi đè `handMath.ts` và khôi phục

Trong lúc nối §GĐ3 vào `handMath.ts`, tôi dùng `muse.write` không kèm
`mode: "append"` nên file bị GHI ĐÈ (chỉ còn 340 dòng §GĐ3, mất 881 dòng
GĐ1/GĐ2). Đã khôi phục ngay trong cùng phiên: viết lại toàn bộ 881 dòng gốc
từ nội dung đã đọc + §GĐ3, rồi kiểm chứng: `wc` 1221 dòng (881 + 340),
tsc 0, `verify-vong26-hand-depth` 126 PASSED, `verify-hand-tracking` 31 PASSED
— bản khôi phục giống hệt về hành vi. Bài học: **thêm nội dung vào file có
sẵn thì luôn dùng `mode: "append"`** (ghi đè chỉ khi viết lại toàn bộ file
có chủ đích — như panel GĐ3). Không có dữ liệu nào khác mất (run copy không
có .git; bản sao `pr6rebase-snap` chỉ có handMath Vòng 2 nên không dùng được).

## 7. Checkpoint

- Script mới `scripts/verify-vong27-hand-two.ts`: **114 PASSED, 0 FAILED**
  (gate, zoom, cầm 2 tay, clamp 0,5×, dây nối controller/panel/viewport,
  i18n 5 key, hồi quy tĩnh GĐ1/GĐ2).
- `npx tsc --noEmit`: **exit 0**.
- `npm run build`: **exit 0**, chunk chính `dist/assets/index-CD2CjLd0.js`
  **982.894 B** (GĐ2: 980.057 B → +2.837 B, margin 65.682 B dưới trần
  1.048.576 B).
- Toàn bộ battery: **63/63 script exit 0** → **2.632 PASS, 0 FAIL, 3 SKIP**
  (GĐ2: 2.518 + 114 mới; 3 SKIP là giới hạn KaTeX CSS tsx đã biết:
  2 ở verify-i18n + 1 ở verify-vong11-socratic-en).
- Hồi quy: `verify-vong26-hand-depth` 126 PASSED, `verify-hand-tracking`
  31 PASSED, `verify-i18n` 256 PASSED, `verify-vong16-hand-cylinder-drop`
  50 PASSED, `verify-vong16-hand-hardening` 30 PASSED.
- 2 check chuỗi GĐ2 trong `verify-vong26-hand-depth.ts` (§9) đã cập nhật theo
  cấu trúc per-slot mới (`slot.lastZ`, `slotA/B.depthTrust.reset()`) — hành vi
  freezeZ không đổi (check toán §9j vẫn xanh). Tiền lệ: Vòng 17/19 cập nhật
  check chuỗi lỗi thời khi implementation đổi có chủ đích.
- Không chạm: guard WF-01–WF-15, solver khoa học, GUM, trọng lực, đường dock
  ống đong, `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`;
  không git/push/merge.
