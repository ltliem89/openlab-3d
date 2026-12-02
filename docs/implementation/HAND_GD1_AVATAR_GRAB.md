# GĐ1 — Tay ảo + 1 tay cầm/di chuyển/buông (Iron Man)

- Lộ trình: `docs/implementation/HAND_ROADMAP_IRONMAN.md` §5 (GĐ1), §2 (từ vựng cử chỉ), §3 (máy trạng thái ý định), §6 (quyết định đã chốt).
- Thiết kế chiều sâu: `docs/implementation/INTL_VONG26_HAND_DEPTH_DESIGN.md` §2 (mapping, grab delta, vật lý buông, mất tay, phản hồi trực quan, hai tầng cập nhật).
- Trạng thái: **ĐÃ LÀM + ĐÃ KIỂM ĐỊNH, local only, chưa đẩy** (như Vòng 6–25).
- Người dùng chốt 2026-11-27 ~14:29 ("Chốt, bạn triển khai đi") gồm vai trò tay nắm G4 + Q1–Q5 như đề xuất.

## 1. Phạm vi GĐ1 đã làm (10/10 mục)

### 1.1. Tay ảo 3D (HandAvatar) — LabViewport3D
- Nhóm 3D gọn, đủ đốt ngón: 21 khớp cầu (r = 8 mm) + 21 đoạn capsule nối theo `HAND_LANDMARK_CONNECTIONS` (khung xương chung với overlay 2D của panel), 1 material chung.
- Màu: **xanh dương `#38BDF8` lúc chưa cầm, CAM `#F59E0B` lúc đang cầm** (đổi trong `requestRender`, theo `handCursorRef.grabbing`).
- Vị trí: từng khớp damp λ=20 về tọa độ world tính từ landmark 9 (neo) + offset landmark (tỉ lệ `HAND_AVATAR_SCALE_M = 0,9`); gương X (x ảnh → −x bàn), Y ảnh (xuống) → +Y thế giới (lên); **dấu Z là ước lượng tốt nhất** (z landmark xa camera = + → −z bàn) — cần kiểm bằng tay thật sau merge (cùng caveat với dấu pháp tuyến lòng bàn tay trong thiết kế Vòng 26).
- Mờ dần: opacity damp về 0 khi mất tay > 500 ms, `group.visible = false` khi opacity < 0,01. Gộp luôn vai trò "vòng phát sáng" của Vòng 26 §2.8 — không làm vòng riêng.
- File: `src/three-runtime/LabViewport3D.tsx` — tạo avatar sau selectionRing (~:4320), helper `poseHandAvatarSegment` module-level, khối per-frame cuối `requestRender` (~:6211), refs `handCursorRef`/`handHeldRef`/`handAvatarRef` (~:2321).

### 1.2. Đổi mapping trục (Q1 đã chốt — ĐỔI)
- Ảnh y → độ cao: `h = clamp((0,70 − lm9.y) × 0,875, 0, 0,35)` m (tay lên = vật lên).
- Cỡ tay → bench Z (log, đúng vật lý phối cảnh `s ∝ 1/d`): `Z = clamp(ln(s/s_ref) × 0,63, −0,435, +0,435)` m, `s_ref` mặc định = **0,19 × videoWidth** (chưa hiệu chuẩn — xem ranh giới GĐ2).
- Ảnh x → bench X giữ nguyên (đã đảo dấu selfie = kiểu soi gương đã chốt).
- Vùng chết Z `|ln(s/s_ref)| < 0,05`; Z lọc One Euro 0,5 Hz, X/cao 1,0 Hz; kẹp tốc độ X/Z 1,0 m/s, cao 0,6 m/s.
- Sửa cách đo cỡ tay sang pixel: `handSizePx` = max(|0−9|, |0−5|, |0−17|) bằng pixel (sx = dx×videoWidth, sy = dy×videoHeight) — bỏ hypot chuẩn hoá cũ bị méo tỉ lệ (dx 0,2 → 128 px, dy 0,2 → 96 px ở 640×480).
- `landmarkToBench` cũ giữ lại, đánh dấu `@deprecated` (suite tay cũ vẫn kiểm nó) — code mới không dùng.
- File: `src/hand-tracking/handMath.ts` — `benchPointFromHand`, `depthFromHandSize`, `heightFromImageY`, `handSizePx`, hằng số `DEFAULT_HAND_SIZE_REF_RATIO`/`HAND_DEPTH_LOG_K`/`HAND_DEPTH_DEADZONE`/`HAND_AVATAR_SCALE_M`.

### 1.3. Grab delta (Vòng 26 §2.5)
- Lúc grab ghi `grabAnchor = {handPoint, objectPos}`; lúc move mục tiêu = objectPos lúc chụm + (handPoint hiện tại − handPoint lúc chụm) từng trục, kẹp bàn/cao như cũ — vật không nhảy tâm về tay.
- Neo lại grab nếu tay mất dấu > 400 ms rồi quay lại (vật ở đâu neo lại từ đó).
- File: `src/App.tsx` — `handGrabRef.grabAnchor`/`lastMoveMs`, `applyGrabDelta` trong nhánh `'move'`; `src/hand-tracking/handMath.ts` — `applyGrabDelta`, `clampHandDelta`.

### 1.4. Phân loại ngón G2 vs G4
- Chụm cầm (G2) yêu cầu ngón trỏ + ngón cái chụm (`|4−8|/|0−9| < 0,30`) **VÀ** 3 ngón kia (giữa, áp út, út) duỗi (`|đầu−MCP| > 0,5×cỡ tay`). Code Vòng 2 chỉ đo `|4−8|` nên nắm đấm cũng trigger chụm — lỗi này đã sửa: tỉ lệ chụm của nắm đấm tổng hợp ≈ 0,14 < 0,30 nhưng `classifyFingerPose` trả `'fist'`.
- Nắm tay (G4) đã chốt: đang cầm mà nắm lại giữ 100 ms = **ĐẶT XUỐNG NHẸ** (buông vận tốc 0). Vai trò "tay neo" khi tay kia chụm chỉ áp dụng khi có 2 tay (GĐ3) — GĐ1 chỉ làm đặt-xuống-nhẹ.
- File: `src/hand-tracking/handMath.ts` — `classifyFingerPose`, `HandIntentMachine` (nắm đấm ép tỉ lệ hiệu dụng về 1,0 nên không bao giờ tính là chụm).

### 1.5. Vật lý lúc buông (Vòng 26 §2.6)
- Vận tốc tay ước lượng bằng EMA (α = 0,35) trong panel (`HandVelocityTracker`), gửi kèm sự kiện `release`.
- Lúc buông: vx/vz kẹp ±0,5 m/s + tắt dần τ = 0,15 s, vy kẹp ±1,0 m/s, rơi bằng `stepDrop` với g live. Buông nhẹ (0,05 m/s) trôi ≈ 0,006 m (≤ 1 cm); vẩy mạnh (0,5 m/s) trôi ≈ 0,062 m Trái Đất / ≈ 0,074 m Mặt Trăng (≤ ~7–8 cm — tắt dần chặn lại dù rơi lâu).
- Xác nhận buông 100 ms: tỉ lệ pinch > 0,45 giữ liên tục 100 ms mới buông (chống buông nhầm do nhiễu); point buông lấy lúc BẮT ĐẦU buông, không phải lúc phát sự kiện.
- Giữ nguyên đường verdict dock ống đong (Vòng 16) và `dropHeightM` tính từ `releaseHeightM` (không đổi trigger ngộ nhận).
- File: `src/App.tsx` — helper `startHandDrop` dùng chung cho release/place/tracking-lost; `src/hand-tracking/handMath.ts` — `HandVelocityTracker`, `clampReleaseVelocity`, `releaseDrift` (thuần, để kiểm định).

### 1.6. Mất tay giữa lúc cầm (Vòng 26 §2.7 — sửa bắt buộc)
- Mất frame → đóng băng vật ở vị trí đã lọc cuối (tầng trực quan ngừng dẫn khi `handCursorRef.point === null`; tầng logic ngừng commit vì panel không phát `move`) + grace 300 ms; tay quay lại trong 300 ms → tiếp tục mượt (neo lại grab từ vị trí hiện tại, không nhảy); quá 300 ms → **TỰ BUÔNG NHẸ** (vận tốc 0, rơi thẳng đứng tại XZ cuối, không bao giờ lơ lửng), panel hiện "Mất dấu tay — đã đặt vật xuống".
- Tắt camera/unmount giữa lúc cầm → buông nhẹ tương tự trước khi dừng track (cleanup của panel dispatch `'tracking-lost'`).
- **Sửa kèm 2 chỗ ở App để lần buông này không bị nuốt:** (a) `handleToggleHandCamera` + công tắc giáo viên tắt camera không còn xóa `handGrabRef`/hủy rAF rơi trước khi panel unmount (xóa ở đó sẽ nuốt mất lần buông nhẹ, vật lơ lửng; vòng rơi không phụ thuộc camera nên cứ rơi nốt về bàn); (b) panel giữ `onHandEvent` mới nhất qua `onHandEventRef` (callback của App đổi identity theo `scene.instances`, effect mount 1 lần sẽ giữ bản cũ — stale closure tiền ẩn từ Vòng 2, phát hiện khi nối GĐ1).
- File: `src/hand-tracking/handMath.ts` — `HandIntentMachine` (trạng thái `'lost'`, `HAND_LOST_GRACE_MS = 300`); `src/components/hand-tracking/HandCameraPanel.tsx` — frame null + cleanup; `src/App.tsx` — nhánh `'tracking-lost'` + 2 handler toggle.

### 1.7. Hai tầng cập nhật (Vòng 26 §2.9)
- Tầng trực quan theo khung hình: panel dispatch `CustomEvent 'openlab:hand-cursor'` `{point, grabbing, landmarks}` mỗi khung hình; LabViewport3D cập nhật TRỰC TIẾP Object3D của vật đang cầm (damp λ=14, cùng hằng số với kéo chuột) + tay ảo + bóng đáp, KHÔNG qua React state, tái dùng cơ chế kéo chuột (không viết đường thứ hai). Listener chỉ gọi `requestRender()` khi có point thật hoặc vừa mất point (không render vô ích khi tay mất hẳn).
- Tầng logic giữ commit thưa 100 ms/lần + commit cuối lúc buông. Guard/reconcile/Log chỉ đọc tầng logic.
- Settle loop bỏ qua vật đang cầm bằng tay (`handHeldRef.current === inst.instanceId`) để không kéo ngược về vị trí logic; vòng chọn theo vật đang cầm tự dẫn trong khối tay.
- Giới hạn đã biết: vị trí logic (commit 100 ms) có thể chậm hơn vị trí trực quan tối đa ~1 khung commit — lúc buông có thể có một cú "khớp" nhỏ (vài mm với tay di chuyển bình thường, lớn hơn nếu vẩy nhanh). Chấp nhận ở GĐ1; GĐ4 đo độ trễ cảm nhận rồi tính tiếp.
- File: `src/components/hand-tracking/HandCameraPanel.tsx` — dispatch cursor; `src/three-runtime/LabViewport3D.tsx` — listener + khối per-frame + skip settle loop.

### 1.8. Bóng đáp (Vòng 26 §2.8)
- Đĩa mờ (Ø 10 cm, opacity 0,25) + kẻ dọc từ vật đang cầm xuống mặt bàn tại XZ hiện tại, chỉ hiện khi đang cầm và cao > 5 cm. Kẻ dọc cao bằng đúng khoảng từ đáy vật tới bàn.
- File: `src/three-runtime/LabViewport3D.tsx` — `ghostDisc`/`ghostLine` trong nhóm tay ảo.

### 1.9. Máy trạng thái ý định (lộ trình §3.3)
- `IDLE → HOVER → GRAB_INTENT → DRAGGING → LOST →` buông nhẹ; sở hữu `PinchStateMachine` bên trong (hold 150 ms) + xác nhận buông 100 ms + grace mất tay 300 ms + phân biệt chụm/nắm bằng tư thế ngón.
- Luật khử mơ hồ: đang cầm mà mở ra = buông (không phải zoom); tay 2 xuất hiện khi đang cầm = bỏ qua (GĐ1 chỉ 1 tay — controller vẫn `numHands: 1`); 2 vật gần nhau = gần nhất thắng theo khoảng cách 3D có trọng số (cao ×0,5), hòa < 1 cm → ưu tiên vật của bước workflow; chụm lại < 300 ms sau buông = cầm lại vật vừa buông.
- Tap vs release: chụm < 250 ms + di chuyển < 6 mm (đo từ lúc bắt đầu buông) → tap; còn lại → release.
- Tính trên landmark đã có, chi phí ≈ 0, không thêm inference.
- File: `src/hand-tracking/handMath.ts` — `HandIntentMachine`, `HAND_REGRAB_WINDOW_MS = 300`, `HAND_FIST_CONFIRM_MS = 100`, `HAND_RELEASE_CONFIRM_MS = 100`; `src/App.tsx` — `nearest()` 3D + `handLastReleasedRef`.

### 1.10. i18n
- Key mới trong `layout` (vi + en, đồng bộ 100%): `handHolding`, `handHover`, `handNoHand`, `handLost`, `handOneHandOnly` ("GĐ1 chỉ nhận 1 tay. Chụm 2 tay để phóng to sẽ có ở GĐ3.").
- Panel dùng `translate(langRef, …)` trong closure effect (tránh `t` stale khi đổi ngôn ngữ) và chỉ `setStatus` khi chuỗi đổi (không setState mỗi khung hình).
- File: `src/i18n/vi.ts`, `src/i18n/en.ts`, `src/components/hand-tracking/HandCameraPanel.tsx`.

## 2. Ranh giới với GĐ2 (CHƯA làm — để phase sau)
- **Nút hiệu chuẩn** một chạm (lấy `s_ref` = median 15 frame ~0,5 s): chưa có — GĐ1 dùng mặc định 0,19 × videoWidth. Tay to/nhỏ hơn mặc định sẽ thấy Z lệch (tay to → Z dương hơn, tay nhỏ → Z âm hơn) cho tới khi GĐ2 có hiệu chuẩn.
- **Luật đóng băng Z** (xoay cạnh lòng bàn tay, nhảy cỡ > 25%/khung, tỉ lệ ngoài [0,4, 2,5]): chưa có — GĐ1 chỉ có vùng chết ±5% + lọc Z 0,5 Hz. Xoay tay cạnh (palm edge-on) có thể làm Z nhảy; dấu pháp tuyến lòng bàn tay cần kiểm bằng landmark thật ở GĐ2.
- 2 tay (zoom khung nhìn, cầm 2 tay, tay neo), HUD đo (FPS/latency), nấc degrade cuối (240×180 + 15 Hz), xoay/kéo rời — GĐ3–GĐ5.
- Nối đường thả tay với `findFreeBenchLanding` của Vòng 25 (roadmap R10) — để vòng sau.

## 3. Quyết định đã chốt (từ lộ trình §6 + phê duyệt 2026-11-27 ~14:29)
- Đổi mapping trục (Q1): tay lên = vật lên, tay lại gần = vật lại gần.
- Buông giữ quán tính có kẹp (Q2): không rơi thẳng đứng tuyệt đối, trôi tối đa ~7 cm.
- Hiệu chuẩn: nút một chạm ở GĐ2, mặc định 0,19×W ở GĐ1 (Q3).
- Phản hồi trực quan gộp vào tay ảo (Q4): không vòng phát sáng riêng; bóng đáp chỉ là đĩa + kẻ dọc.
- 1 tay ở GĐ1–GĐ2; phóng to = phóng to khung nhìn, KHÔNG scale vật (Q5).
- Vai trò tay nắm (G4): đang cầm thì nắm = đặt xuống nhẹ; tay kia chụm thì nắm = tay neo (chỉ có nghĩa khi 2 tay — GĐ3).
- Mirror kiểu soi gương; AI hiểu ý định = luật + ngữ cảnh (không model nặng).

## 4. Lỗi bắt được trong lúc làm (đã sửa, có test)
1. **Máy trạng thái mất tay không bao giờ hết grace:** sau frame mất đầu tiên state đã là `'lost'` nên nhánh kiểm tra `nowMs - lostSinceMs >= 300` (chỉ chạy khi state là `'dragging'`/`'grab-intent'`) không bao giờ chạy — `tracking-lost` không phát, vật lơ lửng vĩnh viễn. Test GĐ1 bắt được (2 FAIL) trước khi sửa: tách nhánh `'lost'` riêng. Đây chính là lỗi sư phạm nặng nhất mà lộ trình §1 đã cảnh báo.
2. **Chèn nhầm khối per-frame vào hàm `setCameraView`** (audit hook) do `orbit.update();` xuất hiện 2 lần trong file — đã gỡ ra và chèn lại đúng cuối `requestRender` (trước `renderer.render`), khôi phục `setCameraView` nguyên vẹn. `tsc` xanh sau đó.
3. **Stale `onHandEvent` trong panel** (tiền ẩn từ Vòng 2): callback của App đổi identity theo `scene.instances`, effect mount 1 lần giữ bản cũ — vật đặt lên bàn sau khi bật camera sẽ không cầm được. Sửa bằng `onHandEventRef` cập nhật mỗi render.

## 5. Kiểm định (chạy trong bản sao chạy thử)
- Script mới `scripts/verify-vong26-hand-depth.ts`: **75 PASSED, 0 FAILED** (tách trục, grab delta, vận tốc buông ±10% + kẹp, trôi nhẹ ≤ 1 cm / mạnh ≤ 7–8 cm Trái Đất + Mặt Trăng, G2 vs G4, máy trạng thái 8 timeline, dây nối + i18n).
- Hồi quy: `verify-hand-tracking.ts` 31 PASSED (mapping cũ vẫn export); `verify-vong16-hand-cylinder-drop.ts` **50 PASSED, 0 FAILED** (47 + 2 check tĩnh cũ cập nhật theo tên biến mới của `startHandDrop` + 1 check mới `curX/curZ = point.x/z`; hành vi verdict/dock/mass không đổi, `dropHeightM` không đổi); `verify-i18n.ts` 256 PASSED, 0 FAILED, 2 SKIP.
- `npx tsc --noEmit` exit 0; `npm run build` exit 0; main chunk **978.697 B** (+5.452 B so với Vòng 25, margin 69.879 B dưới trần 1.048.576 B).
- Toàn bộ battery: **62/62 script exit 0, tổng 2.467 PASS, 0 FAIL, 3 SKIP** (2.391 Vòng 25 + 75 GĐ1 + 1 check mới suite Vòng 16; 3 SKIP là giới hạn KaTeX CSS tsx đã biết).

## 6. Chỉ kiểm được bằng tay thật + camera thật sau merge
- Cảm giác tay ảo: khớp/capsule có gọn đẹp không, màu cam/xanh có rõ không, tay ảo có theo tay mượt không (damp λ=20), mờ dần khi mất tay có tự nhiên không.
- Dấu Z của tay ảo (landmark z → −z bàn): ngón tay chỉ về phía camera có hiện đúng hướng trong thế giới ảo không; nếu ngược thì đổi dấu.
- Tách trục thật: tay lên/xuống có làm vật lên/xuống mà không trôi xa/gần không; tay lại gần/ra xa có làm vật lại gần/ra xa mà không bay lên không (cross-talk).
- Độ trễ cảm nhận (mục tiêu < 150 ms), độ ổn định khi chụm trong lúc di chuyển theo chiều sâu, ánh sáng lớp học, nhiều cỡ tay (chưa hiệu chuẩn nên tay nhỏ/to lệch Z), tay trái.
- Cầm lại vật vừa buông (< 300 ms), đặt xuống nhẹ bằng nắm tay, tự buông nhẹ khi mất tay (vật có rơi thẳng đứng tại chỗ không).
- Bóng đáp có giúp đoán điểm rơi không; tay ảo có che vật đang cầm không.
