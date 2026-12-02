# Thiết kế GĐ5 — Xoay vật 2 tay + kéo rời bộ phận (Iron Man)

- **Trạng thái:** Thiết kế (design-only) — CHƯA làm code. Trình user chốt rồi mới triển khai.
- **Ngày:** 2026-11-27.
- **Phạm vi:** GĐ5 của lộ trình Iron Man (`docs/implementation/HAND_ROADMAP_IRONMAN.md` §5).
  GĐ1–GĐ4 đã xong và đã kiểm định (battery 2.699 PASS, 64/64 script, chunk chính
  983.561 B, margin 65.015 B). GĐ5 là phase cuối của lộ trình chính.
- **Nguyên tắc không đổi (từ lộ trình §6 + tầm nhìn user 13:46):** camera CHỈ nhận
  diện bàn tay, không làm thay đổi không gian mô phỏng; khung camera chính là khung
  mô phỏng; tay ảo gọn đẹp, đủ đốt ngón, xanh dương/xanh lá khi chưa cầm, cam khi
  đang cầm; zoom = dolly camera (KHÔNG scale vật — scale vật làm sai số đo và guard);
  1 tay cầm tối đa 1 vật, tay nào cầm trước thắng; mọi thời gian tính bằng ms, không
  tính bằng khung hình; mọi cử chỉ cần xác nhận giữ 100–300 ms trước khi commit.

## 0. Tóm tắt — đọc 2 phút

| # | Quyết định | Tóm tắt |
|---|-----------|---------|
| D1 | **Trục xoay** | Chỉ xoay quanh trục dọc **Y qua tâm vật** (table yaw, giống tay cầm `rotate-y` của chuột). Không nghiêng/lật (không có mô hình đổ chất lỏng, không có guard cho nghiêng). |
| D2 | **Nguồn góc xoay** | Góc của **vector giữa 2 tay trong mặt phẳng ảnh** → Δyaw. Xoay 2 tay như vặn vô-lăng thì vật xoay theo. Dấu chiều (mirror) là **ước lượng ban đầu, phải kiểm bằng tay thật** sau merge (giống caveat dấu Z ở GĐ1). |
| D3 | **Xoay vật đang cầm vs trên bàn** | Cùng một tracker: vật đang cầm thì xoay **trên không** (vị trí vẫn theo tay 1, góc theo 2 tay); vật trên bàn thì xoay **tại chỗ** (vị trí không đổi). Buông 1 tay → dừng xoay, **góc giữ nguyên, không quay về**. |
| D4 | **Xoay lăng kính/tấm bán nguyệt = thay đổi góc tới** | Xoay SLB/PRM ghi thẳng vào `incidentAngleDeg` (SLB 0–85°, PRM 20–70°, bước 1°) — đó là thao tác thật trong phòng thí nghiệm. Guard WF-07 đọc `incidentAngleDeg` nên **không cần sửa guard**. |
| D5 | **Kéo rời = kéo vật con có ngưỡng** | Không có cử chỉ "kéo rời" riêng: kéo rời **là kéo thường của một vật con đang gắn** (thermometer, cành cây, giấy pH, quả nặng…), chỉ khác ở **ngưỡng tách 3 cm + gắn lại 1 cm** (hysteresis, cùng mẫu với pinch 0,30/0,45). |
| D6 | **Tách lúc nào** | Tách khi điểm tay đã đi **≥ 3 cm** khỏi điểm neo lúc chụm; gắn lại nếu kéo về **< 1 cm** mà chưa buông. Chạm nhanh (< 250 ms, < 6 mm) **không bao giờ tách**. |
| D7 | **Guard không đổi code** | Kéo rời chỉ đổi **trạng thái gắn** (`attachedToInstanceId`/`attachmentSlot`); các guard WF-11/14/15/03/01 đã đọc trạng thái này nên **tự lật đúng** (fail khi tách, pass khi cắm lại). Không sửa `ExperimentWorkflows.ts`. |
| D8 | **R10 làm vòng nhỏ riêng TRƯỚC GĐ5** | Nối hand drop với `findFreeBenchLanding` (Vòng 25) là thay đổi **hạ tầng rơi chung cho mọi lần buông tay** (GĐ1–GĐ4) → xứng đáng một checkpoint riêng, rồi GĐ5 mới xây trên đó. Đề xuất: R10 = **Vòng 29**, GĐ5 = **Vòng 30** (xem §6, §7). |
| D9 | **Thứ tự trong GĐ5** | **Kéo rời (thí điểm WF-11) trước, xoay sau.** Kéo rời có giá trị sư phạm trực tiếp (đổi trạng thái guard) và tái dùng hạ tầng dock/undock sẵn có; xoay cần tracker mới + sự kiện mới + tích hợp viewport. |
| D10 | **Hiệu năng** | Không thêm inference. Xoay/kéo rời là toán thuần trên landmark đã có (1 `atan2` + 1 event/khung, cùng bậc với zoom GĐ3). Cổng hiệu năng 2 tay GĐ3 (median GPU < 40 ms trong 5 s) **áp dụng nguyên vẹn**. |

**Câu hỏi cần user chốt trước khi làm code:** xem §11 (3 câu: thứ tự R10 → kéo rời →
xoay; xoay SLB/PRM có ghi vào góc tới không; ngưỡng tách 3 cm).

## 1. Bối cảnh — GĐ1–GĐ4 đã có gì (không thiết kế lại)

### 1.1. Hạ tầng tay hiện có (đã đọc code thật ngày 2026-11-27)

> **Đính chính (V37):** bảng này là ảnh chụp lúc thiết kế (2026-11-27). Hai hàng
> "App — sự kiện tay" / "App — rơi" đã sửa địa chỉ hiện hành ngay trong bảng
> (`handleHandEvent` :2784; đường rơi nay là `stepHandDrop`, `handSession.ts:879`).
> Mọi chỗ khác trong tài liệu này nhắc `startHandDrop`/`nearest()` đều chỉ đường
> rơi/tìm vật **trước refactor V32** — nay là `stepHandDrop` / `findNearestHandTarget`
> (`handSession.ts:294–337`). Không sửa ngược từng dòng thiết kế; đọc kèm bảng
> địa chỉ chuẩn ở doc V37 (`INTL_VONG37_DOC.md` §1).

| Thành phần | File | Cái GĐ5 tái dùng |
|-----------|------|------------------|
| Toán tay thuần | `src/hand-tracking/handMath.ts` (~1.293 dòng) | `HandIntentMachine` (idle/hover/grab-intent/dragging/lost, fist-confirm 100 ms, release-confirm 100 ms, lost grace 300 ms), `HandVelocityTracker` (EMA ~100 ms), `clampReleaseVelocity` (±0,5 m/s ngang, ±1,0 m/s dọc), `releaseDrift`, `applyGrabDelta`, `TwoHandGate` (median < 40 ms trong 5 s, latch), `TwoHandZoomTracker` (span đổi > 10% giữ ≥ 200 ms, factor kẹp ±3%/khung), `TwoHandGrabTracker` (chỉ rơi khi KHÔNG tay nào giữ; buông chủ động xác nhận 100 ms, mất dấu 300 ms), `DepthTrustTracker`, `decideUltraDegradation` |
| Panel camera | `src/components/hand-tracking/HandCameraPanel.tsx` | `HandSlotState` mỗi slot (intent machine, One Euro X/Z/H, depthTrust), `stateRef` (slotA/slotB, `zoom`, `grab2`, `holding`, `guideSlot`, `anchorSlot`, `pendingTwoHands`), vòng khung: `trackHand` mỗi slot → dispatch `openlab:hand-zoom` {factor, midX, midZ} chỉ khi KHÔNG cầm → cập nhật intent → routing cầm 2 tay (`anchorSlot`/`guideSlot`, `speedScale`) → dispatch `openlab:hand-cursor` với `heldPoint` |
| App — sự kiện tay | `src/App.tsx` `handleHandEvent` (:2784, vỏ mỏng ủy thác sang `handSession.ts`) | Nhánh `grab` (chọn vật gần nhất 3D có trọng số + ưu tiên vật workflow khi hòa < 1 cm + cầm lại vật vừa buông < 300 ms; `grabAnchor`; dispatch `openlab:hand-grab-state`), `move` (commit thưa 100 ms qua `handleUpdateInstanceTransform` + `clampToBench` theo mép bbox), `release` → `stepHandDrop` (quán tính kẹp), `place`/`tracking-lost` → `stepHandDrop` vận tốc 0, `tap` (< 250 ms + < 6 mm → chọn/mở mạng lưới chỉ dẫn) |
| App — rơi | `src/hand-tracking/handSession.ts` `stepHandDrop` (:878; đường rơi tay sau refactor V32, thay `startHandDrop` cũ ở `App.tsx`) | Tích phân rơi với g phòng lab, giữ `rotationRad`, verdict ống đong qua `openlab:hand-drop-verdict` → `handlePhysicalDockInteraction` slot `'inside-vessel'` cho trường hợp ống đong (nay verdict 5 tầng — xem ghi chú §3.5) |
| App — dock/undock | `src/App.tsx` `handlePhysicalDockInteraction` (~:2792) | Slot `'bench'`/`'shelf'`/`'pour-liquid'` → `assemblyGraph.detach(draggedInstanceId)` + xóa `attachedToInstanceId`/`attachmentSlot`; các slot dock (`'inside-vessel'`, `'balance-pan'`, `'dynamometer-hook'`, `'caliper-jaws'`, `'dispenser-outlet'`) → gắn + ghi `initialLiquidLevelMl` lần đầu (WF-14); reconcile đồng bộ vật con theo vật cha (~:2005–2042) |
| Viewport | `src/three-runtime/LabViewport3D.tsx` | Tay ảo 21 khớp + 21 capsule (damp λ=20, xanh #38BDF8 / cam #F59E0B), bóng đáp khi cao > 5 cm, vật đang cầm damp λ=14, settle loop bỏ qua vật đang cầm; tay cầm `rotate-y` của chuột (ring handle, `startYawRad`/`targetYawRad`, `dxPx * 0,015` rad/px, damp λ=36) — **mẫu trực tiếp cho G8** |
| Rơi tránh chồng | `src/three-runtime/gauzeSnap.ts` | `findFreeBenchLanding` (:218–350): tìm chỗ đáp trống gần nhất (8 hướng, bước 1 cm, tối đa 30 cm; kẹp vào bàn qua `clampToBench` 2,4×0,975 m; không chồng vật nào theo hình chữ nhật trục song song + khe 5 mm; đường đi không cắt ngọn lửa đang cháy khác; đèn ngay dưới điểm rơi được miễn); chân đế từ `mockCatalog` `boundingBoxM` đã xoay |

### 1.2. Sự thật về "kéo vật con" hôm nay (cần biết để thiết kế đúng)

- `handleUpdateInstanceTransform` (App.tsx:2433) **không xóa attachment** — nó chỉ ghi
  vị trí/xoay rồi chạy `reconcileCumulativeLabMeasurements`, mà reconcile này
  **đồng bộ lại vật con về vị trí của vật cha** (inside-vessel / dynamometer-hook).
  Nghĩa là: chỉ di chuyển vật con bằng commit vị trí thì reconcile sẽ **kéo nó về
  lại chỗ cũ** — kéo rời KHÔNG thể chỉ là "di chuyển vật con". Bắt buộc phải có một
  **commit undock tường minh** (`handlePhysicalDockInteraction` slot `'bench'` →
  `assemblyGraph.detach`) tại thời điểm tách. Đây là điểm thiết kế quan trọng nhất
  của phần kéo rời (§4.3).
- Chuột hôm nay tách vật con **lúc thả** (drop handler gọi dock với slot `'bench'`
  khi không có đích dock). Tay không thể bắt chước y hệt vì commit di chuyển thưa
  100 ms/lần của tay sẽ đánh nhau với reconcile trong suốt lúc kéo → tay tách
  **tại ngưỡng 3 cm trong lúc kéo** (D5/D6), không đợi tới lúc buông.
- Thả tay hôm nay **không dock lại vào bình** (trừ verdict ống đong): `startHandDrop`
  chỉ gọi `handlePhysicalDockInteraction` cho trường hợp ống đong. Thả nhiệt kế bằng
  tay xuống đúng miệng cốc hôm nay sẽ đáp xuống bàn (hoặc chồng lên cốc — chính là
  R10). GĐ5 phải **mở rộng kênh verdict** để cắm lại được (§4.4).

### 1.3. Guard liên quan (đã đọc `src/experiments/ExperimentWorkflows.ts`)

| Workflow | Guard đọc trạng thái gắn | Khi tách ra |
|----------|--------------------------|-------------|
| **WF-11** s1 (:1032–1262) | `THM attachedToInstanceId === BKR.instanceId && attachmentSlot === 'inside-vessel'` (fail key **s1c** "Nhiệt kế chưa cắm vào trong cốc nước") + chồng lưới s1g/s1h/s1i/s1j | s1c fail; s3 cũng fail (s3 yêu cầu cùng attachment + đèn cháy + T ≥ 99,5 °C + stopwatch ≥ 18 s) |
| **WF-14** s2 (:1426–1625) | TWG-0001 (có lá) và TWG-0002 (không lá) mỗi cành gắn `'inside-vessel'` vào một FLK-0001 **khác nhau** (fail s2c/s2d; s2e nếu cùng 1 bình); s3 tìm flaskA/flaskB qua `attachedToInstanceId`, cần `initialLiquidLevelMl` đã ghi lúc dock | Tách 1 cành → s2c/s2d fail; s3b fail ("Cành cây chưa cắm vào bình") |
| **WF-15** s2 | LIT-0001 gắn `'inside-vessel'` vào TUB-0001 có `samplePh` (fail key **s2b** "Giấy chỉ thị chưa nhúng vào ống mẫu nào") | s2b fail |
| **WF-03** s3 (:287–467) | WGT-0001 gắn `'dynamometer-hook'` vào DYN-0001 và `springExtensionN` ≈ 0,49 N (fail key **s3b** "Quả nặng chưa móc vào lực kế") | s3b fail |
| **WF-01** s2 (:121–287) | Đọc `balance.instanceState.measuredMassG > 10` (fail key **s2b**), KHÔNG đọc trực tiếp attachment; cốc trên cân có `attachmentSlot === 'balance-pan'` và khối lượng được reconcile từ vật con gắn vào | Cốc rời khỏi cân → reconcile đưa khối lượng về 0 → s2b fail (cơ chế **khác** 4 workflow trên: qua khối lượng, không qua cờ gắn) |
| **WF-09** s1 | OVF `baseLiquidLevelMl` ≥ 209,5 + P₁ = 0,65 N qua `springExtensionN` + tràn 24,5 ml; vật mẫu gắn `'inside-vessel'` vào overflow-can | Tách vật mẫu khỏi overflow-can → thể tích chiếm chỗ mất → mức tràn đổi (cần kiểm lúc làm: reconcile có trừ lại không — xem §10) |
| **WF-07** s2/s3 | Đọc `incidentAngleDeg` (slider, i = 45° ± 2°) + `readRefractedAngleDeg` độc lập (Vòng 16) | Xoay SLB ghi `incidentAngleDeg` → guard tự đọc giá trị mới (D4) |
| **WF-06** s3 | Đọc `objectDistanceDCm`, `focalLengthCm`, `screenDistanceCm` (chỉ vị trí) | Xoay thấu kính/màn **không đổi** d/d′ → yaw chỉ là thao tác xem (giới hạn đã biết, §10) |

## 2. G8 — Xoay vật 2 tay

### 2.1. Trigger (khi nào bắt đầu xoay)

- **Cả 2 tay cùng chụm (G2)** — mỗi tay: ngón trỏ + ngón cái chụm, **3 ngón còn lại xòe**
  (phân loại `classifyFingerPose` GĐ1 đã sửa lỗi nắm đấm cũng trigger chụm).
- **Cùng một đích:** 2 điểm chụm phải trỏ về **cùng 1 vật**:
  - *Đang cầm:* App có `handGrabRef` (tay 1 đang cầm vật X) và cả 2 điểm chụm đều nằm
    trong **0,20 m** (3D, cùng trọng số như `nearest()`) quanh tâm vật X → xoay vật X
    **trên không** (vị trí vẫn theo tay 1 như cầm 1 tay; góc theo 2 tay).
  - *Chưa cầm:* trung điểm 2 điểm chụm → `nearest()` ra 1 vật top-level trong 0,20 m
    → xoay vật đó **tại chỗ trên bàn** (vị trí không đổi, y không đổi).
  - *Không có đích* (2 tay chụm 2 vật khác nhau, hoặc chụm vào khoảng trống) → **không
    xoay** (giữ nguyên trạng thái; không bắt đầu cầm mới — GĐ3 đã chặn cầm tay 2).
- **Vật con đang gắn không bao giờ là đích xoay.** Nhiệt kế trong cốc, cành trong
  bình, quả nặng trên móc: xoay bình/cốc thì vật con xoay theo (reconcile đồng bộ
  vật con theo vật cha — **cần kiểm lúc làm**: reconcile có xoay offset của vật con
  theo yaw của cha không; nếu nó dùng offset cố định theo hệ thế giới thì vật con
  sẽ lệch sau khi cha xoay — xem §10).
- **Xác nhận 100 ms:** cả 2 tay chụm ổn định 100 ms mới vào `ROTATING` (cùng bậc với
  fist-confirm 100 ms của GĐ1). Trong lúc chuyển pose, trạng thái cặp tay hiện tại
  (nếu có) tiếp tục cho tới khi pose mới xác nhận — không nhảy trạng thái giữa chừng.

### 2.2. Nguồn góc — tính từ đâu

- **Góc của vector giữa 2 tay trong mặt phẳng ảnh:** đặt `dx = x_B − x_A`,
  `dy = y_B − y_A` (tọa độ ảnh chuẩn hóa của 2 điểm chụm, slot A/B ổn định cả phiên
  theo GĐ3). Góc ảnh `ψ = atan2(dy, dx)`. Mỗi khung: `Δψ = ψ − ψ_prev`.
- **Δyaw = −Δψ × ROTATE_SIGN** (hằng số dấu, giá trị khởi đầu −1). **Dấu này là ước
  lượng ban đầu, PHẢI kiểm bằng tay thật sau merge** — ảnh camera bị lật ngang trên
  màn hình (CSS) nhưng landmark là tọa độ ảnh thô, và trục y ảnh hướng xuống dưới,
  nên chiều quay "cùng chiều kim đồng hồ nhìn từ trên xuống" có thể bị ngược.
  Ghi rõ trong code + test: nếu kiểm tay thật chứng minh ngược thì **đổi dấu hằng
  số, không đổi kiến trúc** (tiền lệ: `mirrorHandedness = identity` ở GĐ3, dấu Z
  tay ảo ở GĐ1).
- **Ý nghĩa vật lý cần đạt:** xoay 2 tay như vặn vô-lăng theo chiều kim đồng hồ
  (nhìn từ trên xuống) → vật xoay cùng chiều kim đồng hồ (yaw tăng theo quy ước
  three.js). Xoay ngược → vật xoay ngược.
- **Vùng chết:** `|Δψ| < 1°`/khung → bỏ qua (nhiễu landmark).
- **Kẹp tốc độ:** `|Δyaw| ≤ 3°`/khung (cùng bậc với zoom kẹp ±3%/khung của GĐ3;
  ở 30 fps ≈ 90°/s tối đa — đủ nhanh để xoay 180° trong ~2 s, đủ chậm để không
  quay tít). Vượt kẹp → kẹp, không cộng dồn phần thừa.
- **Làm mượt:** tracker chỉ tích lũy góc đích (đã kẹp + vùng chết); viewport damp
  `rotation.y` về đích với **λ=36** (y hệt tay cầm `rotate-y` của chuột) — tay và
  chuột cho cùng một cảm giác xoay. One Euro trên điểm tay (đã có từ GĐ1) lo phần
  nhiễu đầu vào; không thêm bộ lọc góc.

### 2.3. Vật nào xoay được — bảng

| Vật / nhóm | Xoay ghi vào đâu | Guard bị ảnh hưởng | Ghi chú |
|-----------|------------------|--------------------|---------|
| Cốc, bình, ống đong, đĩa sứ, cân, đèn cồn, giá đỡ… (vật thường) | `transform.rotationRad[1]` (yaw) — bền vững, như chuột `rotate-y` | Không | Chỉ là thao tác xem/sắp xếp |
| **SLB-0001 tấm bán nguyệt** | `rotationRad[1]` **+ `incidentAngleDeg`** = clamp(round(i_bắt_đầu + ΣΔyaw), 0, 85) bước 1° | **WF-07 s2/s3** đọc `incidentAngleDeg` mới → guard tự đổi | Xem §2.4 |
| **PRM-0001 lăng kính** | `rotationRad[1]` **+ `incidentAngleDeg`** = clamp(round(i_bắt_đầu + ΣΔyaw), 20, 70) bước 1° | Chưa có workflow nào đọc PRM (WF-07 chỉ dùng SLB); số độ lệch D = i1×0,85+12 trong panel cập nhật theo | Xoay lăng kính là thao tác tự do, không guard |
| Thấu kính / màn (WF-06) | `rotationRad[1]` | **Không** (s3 chỉ đọc d/d′ theo vị trí) | Giới hạn đã biết: xoay thấu kính 90° vẫn pass s3 — không thêm luật nghiêng trong GĐ5 (§10) |
| Vật đang gắn (nhiệt kế, cành, giấy pH, quả nặng) | Không xoay trực tiếp | — | Xoay vật cha thì vật con đi theo (§2.1) |
| Vật trên kệ (`attachmentSlot === 'shelf'`) | Không xoay | — | Vật trên kệ không thao tác được bằng tay (như GĐ1: chỉ vật trên bàn) |

### 2.4. Xoay SLB/PRM — vì sao ghi vào góc tới (D4)

- Trong phòng thí nghiệm thật, **xoay tấm bán nguyệt / lăng kính chính là cách đổi
  góc tới i** (tia laser cố định, mặt phẳng tới xoay theo vật). Ghi `incidentAngleDeg`
  từ góc xoay tay là **tái hiện thao tác thật**, không phải gian lận: học sinh vẫn
  phải xoay đúng tới i = 45° ± 2° thì guard s2 mới pass, và vẫn phải nhập số đọc
  góc khúc xạ `readRefractedAngleDeg` độc lập thì s3 mới pass (Vòng 16).
- **Giới hạn của control được tôn trọng:** SLB 0–85°, PRM 20–70°, bước 1° (khớp đúng
  giới hạn slider trong `DeviceControlProfilesData.ts`: SLB `{min 0, max 85, step 1,
  default 30,0}`, PRM `{min 20, max 70, step 1, default 45,0}`). Vượt giới hạn →
  kẹp, tay xoay tiếp cũng không đổi i nữa (nhưng vật vẫn xoay hình — xem caveat dưới).
- **Caveat hình ảnh (cần kiểm lúc làm):** đĩa đo góc (protractor) có phải là node
  riêng khỏi thân tấm trong `ProceduralLabModels.ts` không? Nếu đĩa gắn chung vào
  group SLB thì xoay cả group sẽ xoay luôn vạch độ — vạch quay theo vật thì số đọc
  trên đĩa không còn ý nghĩa. Trong GĐ5 chấp nhận: **số đọc chuẩn là số trong panel
  + tia khúc xạ 3D** (tiền lệ Vòng 16: panel là chuẩn, tia 3D từng sai mà panel vẫn
  đúng). Nếu lúc làm thấy tách được node thân tấm khỏi đĩa thì tách (xoay thân,
  giữ đĩa cố định) — đó là cải tiến hình ảnh, không đổi thiết kế.
- **Kẹp i và yaw lệch nhau:** khi i đã kẹp ở 85° mà tay xoay tiếp, vật vẫn xoay
  hình nhưng i không đổi → hình và số lệch nhau. Chấp nhận trong GĐ5 (hiếm gặp,
  chỉ khi cố tình xoay quá giới hạn); ghi vào giới hạn đã biết. Không khóa xoay
  hình theo i vì sẽ làm tay bị "dính" đột ngột.
- **Cần user chốt:** §11 câu 2.

### 2.5. Buông 1 tay thì sao — góc giữ nguyên (D3)

- **Buông chủ động 1 tay** (mở chụm, xác nhận 100 ms như release-confirm GĐ1) →
  dừng xoay, **góc giữ nguyên tại giá trị hiện tại, không quay về vị trí cũ**.
  Vật đang cầm trên không → tay còn lại tiếp tục cầm 1 tay bình thường (GĐ1);
  vật trên bàn → nằm yên ở góc mới.
- **Mất dấu 1 tay** (không phải buông chủ động) → grace **300 ms** (như GĐ1) rồi
  mới kết thúc xoay; góc vẫn giữ nguyên. Vật đang cầm không rơi vì tay còn lại
  vẫn giữ (luật GĐ3: chỉ rơi khi KHÔNG tay nào giữ).
- **Cả 2 tay buông** → kết thúc xoay + `startHandDrop` bình thường (nếu vật đang
  cầm trên không) với quán tính đã kẹp; nếu vật trên bàn thì chỉ commit góc cuối.
- **Không có "quay về":** xoay là thao tác bền vững như di chuyển — đã xoay thì ở
  lại góc mới, giống như đã đặt vật xuống chỗ mới thì vật ở chỗ mới. Không có
  nút hoàn tác trong GĐ5.

### 2.6. Trạng thái ý định mới — ROTATE_INTENT / ROTATING

- **Không nhét vào `HandIntentMachine`** (máy đó là **mỗi tay một cái**; xoay là
  trạng thái **của cặp tay**). Làm theo mẫu `TwoHandZoomTracker`/`TwoHandGrabTracker`
  (GĐ3): một tracker thuần mới **`TwoHandRotateTracker`** trong `handMath.ts`,
  panel giữ một instance trong `stateRef` cạnh `zoom`/`grab2`.
- Trạng thái tracker: `idle → rotate-intent` (2 tay chụm, chưa đủ 100 ms) →
  `rotating` → `idle` (1 tay buông/mất dấu quá grace). Tracker giữ: `ψ_prev`,
  `yawAccumDeg` (tổng Δyaw từ lúc bắt đầu xoay — để App ghi `incidentAngleDeg`
  cho SLB/PRM), `targetInstanceId` (App quyết, panel chỉ gửi delta — xem §8).
- **Sự kiện mới:** `openlab:hand-rotate` `{deltaYawRad, pointA, pointB}` (mỗi khung
  khi đang `rotating`, theo mẫu `openlab:hand-zoom`). Viewport áp delta trực tiếp
  lên `Object3D.rotation.y` (tầng trực quan mỗi khung, như vị trí vật cầm);
  App nhận cùng sự kiện, tích lũy vào `rotationRad[1]` + `incidentAngleDeg`
  (SLB/PRM) với commit thưa 100 ms + commit cuối lúc kết thúc xoay.
- **Panel không cần biết instanceId:** panel chỉ tính góc giữa 2 tay và gửi delta
  + 2 điểm; **App quyết đích** (đang cầm vật nào? trung điểm trỏ về vật nào?
  trong 0,20 m không? vật con hay top-level?) — App là nơi duy nhất sở hữu
  `scene.instances`. Điều này giữ panel mỏng và mọi quyết định đích ở một chỗ.

### 2.7. Xoay có làm sai số đo không?

- **Không, với vật thường:** yaw là phép xoay quanh trục dọc — không đổi vị trí,
  không đổi kích thước, không đổi bất kỳ số đo nào mà guard đọc (d/d′ của WF-06,
  khối lượng, thể tích, nhiệt độ đều không phụ thuộc yaw).
- **Có, với SLB/PRM — và đó là chủ ý:** `incidentAngleDeg` **là** một số đo (góc
  tới i). Xoay vật đổi i thì guard WF-07 đổi theo — đúng như phòng thí nghiệm
  thật. Góc quay **không cần ghi riêng** vào log: `incidentAngleDeg` đã là số đo
  được ghi; `rotationRad[1]` đã lưu trong transform của vật. Không thêm trường
  đo mới.
- **Thấu kính:** yaw không đổi d/d′ nên guard không đổi — nhưng về mặt vật lý,
  thấu kính xoay 90° thì ảnh không còn rõ. GĐ5 **không** thêm luật fail cho
  trường hợp này (cần mô hình quang học nghiêng — ngoài phạm vi phase cử chỉ);
  ghi vào giới hạn (§10) để vòng sau xử lý nếu giáo viên yêu cầu.

## 3. Kéo rời bộ phận

### 3.1. Định nghĩa (D5)

**Kéo rời = kéo thường của một vật con đang gắn vào vật cha, với ngưỡng tách.**
Không có cử chỉ riêng, không có pose riêng, không thêm nút. Học sinh chụm đúng
vật con (nhiệt kế, cành cây, giấy pH, quả nặng) và kéo như kéo mọi vật khác —
hệ thống tự biết đó là kéo rời vì vật đang gắn.

**Vật con nào kéo rời được** — vật có `attachedToInstanceId` và `attachmentSlot`
thuộc 1 trong 4 slot "bộ phận" sau:

| Slot | Vật con | Vật cha | Workflow thí điểm |
|------|---------|---------|-------------------|
| `'inside-vessel'` | Nhiệt kế THM-0001 | Cốc BKR-0001 | **WF-11 (thí điểm GĐ5)** |
| `'inside-vessel'` | Cành có lá TWG-0001 / không lá TWG-0002 | Bình tam giác FLK-0001 | WF-14 |
| `'inside-vessel'` | Giấy pH LIT-0001 | Ống nghiệm TUB-0001 | WF-15 |
| `'inside-vessel'` | Vật mẫu (specimen) | Overflow-can OVF-0001 | WF-09 (xem §10) |
| `'dynamometer-hook'` | Quả nặng WGT-0001 | Lực kế DYN-0001 | WF-03 |
| `'caliper-jaws'` | Vật đo (khối hộp…) | Thước kẹp | WF-02 (phụ — xem §3.4) |
| `'balance-pan'` | Cốc BKR-0001 | Cân BAL-0001 | WF-01 (phụ — xem §3.4) |

**Không phải kéo rời** (kéo thường đã xử lý đúng, không chạm vào):

- Kéo **cốc khỏi lưới** (`'on-gauze'`): cốc là vật độc lập đặt trên lưới, kéo nó đi
  là di chuyển thường (luật Vòng 23/25: vật rơi xuống bàn, tìm chỗ trống).
- Kéo **cốc khỏi vòi nước** (`'dispenser-outlet'`): cốc là vật độc lập đặt dưới vòi.
- Kéo **vật cha** (cốc đang có nhiệt kế bên trong): vật con đi theo cha (reconcile
  Vòng 25: vật con dời cùng delta XZ với bình cha). Chỉ khi chụm **đúng vật con**
  (điểm tay gần đầu nhiệt kế thò lên khỏi miệng cốc hơn là gần thân cốc) thì mới
  là kéo rời — `nearest()` 3D có trọng số của GĐ1 đã phân biệt được.
- Kéo **dây nối mạch điện**: dây không phải instance — ngoài phạm vi GĐ5.

### 3.2. Ngưỡng tách 3 cm + gắn lại 1 cm (D6)

- **Tách:** từ lúc chụm vật con (`grabAnchor` đã có từ GĐ1), điểm tay đi được
  **≥ 3 cm** (khoảng cách 3D từ điểm neo) → commit undock tường minh
  (`handlePhysicalDockInteraction` slot `'bench'` → `assemblyGraph.detach` +
  xóa `attachedToInstanceId`/`attachmentSlot`). Từ đây vật con là **vật độc lập
  đang cầm** — commit di chuyển 100 ms/lần chạy bình thường, buông thì
  `startHandDrop` bình thường.
- **Gắn lại (chưa buông):** nếu kéo về **< 1 cm** so với vị trí dock cũ mà tay vẫn
  đang cầm → commit dock lại (`handlePhysicalDockInteraction` slot cũ + đích cũ,
  vị trí dock cũ đã lưu trong ref lúc chụm). Guard lật lại pass. Hysteresis
  3 cm / 1 cm ngăn guard nhấp nháy khi tay rung quanh ngưỡng (cùng mẫu với
  pinch 0,30/0,45 và zoom 10%/200 ms).
- **Chạm nhanh không tách:** tap (< 250 ms, < 6 mm — ngưỡng GĐ1/Vòng 2) không bao
  giờ vượt 3 cm → chạm vào nhiệt kế để **đọc số / mở mạng lưới chỉ dẫn** không
  làm rơi nó ra khỏi cốc. Đây là lý do ngưỡng tách phải lớn hơn nhiều so với
  ngưỡng tap.
- **Vì sao 3 cm, không phải lúc buông:** (a) commit di chuyển 100 ms/lần của tay
  sẽ đánh nhau với reconcile (nó kéo vật con về lại cha — §1.2) nên không thể
  "kéo rồi đợi tới lúc buông mới tách"; (b) tách lúc buông thì trong suốt lúc
  cầm trên không, guard vẫn báo "nhiệt kế đang trong cốc" trong khi mắt thấy nó
  đã ra ngoài — sai vật lý, đúng lỗi "vật lơ lửng" mà lộ trình đã coi là lỗi sư
  phạm nặng nhất; (c) 3 cm là khoảng kéo không thể nhầm với rung tay hay tap,
  nhưng đủ ngắn để cảm giác tách xảy ra gần như ngay khi bắt đầu kéo.
- **Giới hạn đã biết:** ở 3 cm, bầu nhiệt kế có thể vẫn còn ngập trong nước (cốc
  cao ~9,5 cm, bầu ở đáy). Guard lật ở 3 cm tức là guard theo **trạng thái gắn
  (ý định lấy ra)**, không theo vị trí bầu. Chấp nhận trong GĐ5: khoảng lệch chỉ
  tồn tại trong lúc đang kéo chủ động (người dùng đang visibly lấy nhiệt kế ra).
  Phương án chính xác hơn (tách khi bầu vượt miệng bình, cần chiều cao miệng
  từng loại bình + từng slot) để dành vòng sau nếu giáo viên yêu cầu — không
  làm trong GĐ5 để giữ luật tách thống nhất cho mọi slot.

### 3.3. Thí điểm WF-11 — kéo nhiệt kế ra/vào cốc (D7)

Trình tự trạng thái (guard WF-11 s1/s3 đọc đúng trạng thái gắn, không sửa code guard):

| Bước | Hành động tay | Trạng thái logic | Guard WF-11 |
|------|---------------|------------------|-------------|
| 0 | Nhiệt kế đang trong cốc, đèn cháy, nước đang sôi | `attachedToInstanceId = BKR-0001`, `attachmentSlot = 'inside-vessel'` | s1 pass (nếu đủ chồng lưới s1g–s1k); s3 pass khi T ≥ 99,5 °C + stopwatch ≥ 18 s |
| 1 | Chụm đầu nhiệt kế, kéo lên < 3 cm | Vẫn gắn (PULL_INTENT: chỉ tầng trực quan theo tay, **không commit vị trí** — tránh đánh nhau với reconcile) | Vẫn pass |
| 2 | Kéo qua 3 cm | **Undock commit** → `attachedToInstanceId = null`, `attachmentSlot = 'bench'` | s1 → **fail s1c** ("Nhiệt kế chưa cắm vào trong cốc nước"); s3 → fail (cần cùng attachment) |
| 3 | Cầm nhiệt kế trên không / đặt xuống bàn | Vật độc lập; buông → `startHandDrop` (+ R10 tìm chỗ trống, §5) | Vẫn fail s1c/s3 — đúng: thí nghiệm đã bị gián đoạn |
| 4 | Kéo về < 1 cm so với vị trí dock cũ (chưa buông) | **Dock lại** (slot `'inside-vessel'`, đích BKR-0001) | Pass lại s1/s3 (nếu các điều kiện khác còn đủ) |
| 5 | Cắm lại bằng cách thả xuống miệng cốc | Verdict lúc đáp (§3.5) → `handlePhysicalDockInteraction` slot `'inside-vessel'` | Pass lại s1/s3 |
| 6 | Nhiệt kế đã tách, học sinh tiếp tục đun | Không có nhiệt kế trong cốc | s3 **không thể pass** (thiếu attachment) — đúng sư phạm: không đo được nhiệt độ thì không kết luận được nước sôi ở 100 °C. Học sinh phải cắm lại nhiệt kế rồi đo lại từ đầu (stopwatch vẫn chạy, T phải lên lại ≥ 99,5 °C) |

**Nhiệt độ hiển thị sau khi tách:** `measuredTempC` của nhiệt kế giữ nguyên giá trị
cuối (không có mô hình nguội đi trong GĐ5 — ghi vào giới hạn §10). Guard không đọc
nó sau khi tách (s3 đã fail ở điều kiện attachment trước khi đọc T), nên không có
guard nào bị lừa. Không thêm mô hình nguội trong GĐ5.

### 3.4. Ít nhất 2 workflow khác có thể kéo rời (ngoài WF-11)

| Workflow | Kéo rời | Guard đổi ra sao | Lưu ý |
|----------|---------|------------------|-------|
| **WF-14** (sự bay hơi) | Kéo cành TWG-0001 hoặc TWG-0002 ra khỏi bình FLK | s2 → fail s2c/s2d (cành chưa cắm vào bình); s3 → fail s3b. Cắm lại đúng bình (mỗi cành 1 bình khác nhau) → pass lại. `initialLiquidLevelMl` chỉ ghi lần đầu lúc dock (App.tsx:3374–3400, "không ghi đè") nên cắm lại **không reset** mốc đo — phép đo tiếp tục từ mốc gốc, đúng khoa học | Cành nào cắm bình nào: verdict lúc đáp phải phân biệt flaskA/flaskB qua `attachedToInstanceId` như s3 đang làm |
| **WF-15** (pH) | Kéo giấy pH LIT-0001 ra khỏi ống nghiệm TUB-0001 | s2 → fail s2b ("Giấy chỉ thị chưa nhúng vào ống mẫu nào"). Màu giấy đã đổi **giữ nguyên** sau khi lấy ra (Vòng 18: `indicatorColorHex` bền vững) nên học sinh vẫn đọc được màu đã đo — đúng thực tế | Cắm lại ống khác → s2 đọc `samplePh` của ống mới |
| **WF-03** (lực kế) | Kéo quả nặng WGT-0001 khỏi móc DYN-0001 | s3 → fail s3b ("Quả nặng chưa móc vào lực kế"). Móc lại → `springExtensionN` về ≈ 0,49 N → pass lại | Ngưỡng 3 cm áp dụng như mọi slot (không cần ngưỡng riêng cho móc) |
| WF-01 (cân) — **phụ, cần kiểm lúc làm** | Kéo cốc BKR khỏi cân BAL | s2 đọc `measuredMassG` qua reconcile (không đọc cờ gắn). Cần xác minh lúc làm: reconcile có đưa khối lượng về 0 ngay khi cốc rời khỏi cân (theo vị trí) hay chỉ khi attachment bị xóa? Nếu chỉ khi xóa attachment thì ngưỡng tách 3 cm vẫn đúng; nếu theo vị trí thì kéo rời cân đã đúng sẵn, không cần thêm gì | Không đưa vào tiêu chí pass/fail bắt buộc của GĐ5 cho tới khi xác minh xong |
| WF-02 (thước kẹp) — phụ | Kéo vật đo khỏi `'caliper-jaws'` | Chưa có guard đọc trực tiếp attachment caliper (đo bằng vị trí) — kéo rời ở đây là thao tác dọn dẹp, không đổi guard | Ngoài phạm vi bắt buộc của GĐ5 |

### 3.5. Cắm lại — mở rộng kênh verdict lúc đáp

> **Đính chính (V37):** đoạn "chỉ verdict **ống đong**" dưới đây là đúng ở lúc
> thiết kế. Hiện hành kênh verdict lúc đáp có **5 tầng** (ống đong Vòng 16 >
> gắn lại Vòng 30a > lưới Vòng 31 > R10 Vòng 29 > hành vi cũ — doc V31 §1);
> `startHandDrop` trong mục này nay là `stepHandDrop` (`handSession.ts:879`).

- Hôm nay kênh `openlab:hand-drop-verdict` (viewport → App, đồng bộ trong lúc rơi)
  chỉ verdict **ống đong** (centreX/centreZ/dropHeightM → dock `'inside-vessel'`
  vào CYL). GĐ5 **mở rộng** kênh này: viewport lúc tính verdict cũng kiểm tra
  điểm đáp có nằm trên một đích dock hợp lệ không (miệng bình/cốc cho
  `'inside-vessel'`, mặt cân cho `'balance-pan'`, móc lực kế cho
  `'dynamometer-hook'`) và báo thêm `{slot, targetInstanceId}` khi có.
- `startHandDrop` tại lúc đáp: **verdict dock thắng** → gọi
  `handlePhysicalDockInteraction` với slot + đích đó (cắm lại); **không có
  verdict dock** → R10 tìm chỗ trống trên bàn (§5). Thứ tự ưu tiên lúc đáp:
  **dock verdict > R10 free landing > hành vi cũ**.
- **Cần kiểm lúc làm (parity chuột):** chuột thả vật gọi dock bằng đường nào
  (prop `onPhysicalDockInteraction`?) và ngưỡng phát hiện đích dock của chuột là
  bao nhiêu — verdict tay nên dùng **cùng ngưỡng** để tay và chuột cắm lại giống
  nhau. Không phát minh ngưỡng mới nếu chuột đã có.

### 3.6. Trạng thái ý định mới — PULL_INTENT / PULLING

- **Không thêm máy trạng thái mới.** PULL là trạng thái **của một lần cầm**
  (per-grab), không phải của tay hay của cặp tay → sống trong `handGrabRef`
  của App (cạnh `grabAnchor` đã có): thêm 3 trường —
  `attachedAtGrab: { parentInstanceId, slot, dockedPositionM } | null`
  (ghi lúc `grab` nếu vật vừa chụm đang gắn),
  `pullState: 'attached' | 'pull-intent' | 'pulled'` (bắt đầu `'attached'`),
  `pullAnchor` (điểm tay lúc chụm — tái dùng `grabAnchor.handPoint`).
- Chuyển đổi trong nhánh `'move'` của `handleHandEvent` (commit thưa 100 ms):
  - `attached` → `pull-intent`: điểm tay cách neo ≥ 6 mm (vượt nhiễu/tap) nhưng
    < 3 cm. **Không commit vị trí** trong pha này (tầng trực quan đã cho vật
    theo tay; commit sẽ bị reconcile kéo về — §1.2).
  - `pull-intent` → `pulled`: khoảng cách ≥ 3 cm → **commit undock** (§3.2),
    rồi commit di chuyển bình thường từ đây.
  - `pulled` → `attached`: khoảng cách về < 1 cm so với vị trí dock cũ (vẫn
    đang cầm) → **commit dock lại**, về `'attached'`.
  - `pulled` + buông → `startHandDrop` bình thường; `pullState` xóa cùng
    `handGrabRef`.
- **Panel không đổi cho kéo rời** (không thêm tracker, không thêm sự kiện):
  panel vẫn gửi `grab`/`move`/`release` như GĐ1; mọi logic tách/gắn lại nằm
  trong App vì App sở hữu `scene.instances` + `assemblyGraph`. Thêm duy nhất
  i18n + toast (§8): lúc tách, toast ngắn "Đã lấy nhiệt kế ra khỏi cốc" (1 lần,
  dùng `notify` sẵn có).

## 4. Phân biệt kéo rời với kéo thường (drag) + luật ưu tiên

### 4.1. Không có cử chỉ riêng — phân biệt bằng trạng thái, không bằng pose

| Tình huống | Pose tay | Vật đang cầm | Hệ thống hiểu là | Hành vi |
|-----------|----------|--------------|------------------|---------|
| Kéo vật tự do trên bàn | Chụm (G2) | Vật top-level, không gắn | Kéo thường | Di chuyển ngay, commit 100 ms/lần |
| Kéo vật con đang gắn | Chụm (G2) | Vật con (`inside-vessel` / `dynamometer-hook` / `caliper-jaws` / `balance-pan`) | **Kéo rời** | < 3 cm: chỉ trực quan theo tay; ≥ 3 cm: tách; < 1 cm: gắn lại |
| Kéo vật cha đang có vật con | Chụm (G2) | Vật cha (cốc, bình) | Kéo thường (cả cụm) | Vật con đi theo cha (reconcile) |
| Xoay | 2 tay chụm cùng vật | Vật top-level hoặc đang cầm | Xoay (G8) | §2 |
| Zoom | 2 tay xòe (G7) | Không cầm | Zoom khung nhìn | GĐ3, không đổi |
| Cầm 2 tay | 1 tay nắm (G4) + 1 tay chụm | Vật đang cầm | Cầm 2 tay (G9) | GĐ3, không đổi |
| Chạm | Chụm < 250 ms + < 6 mm | Bất kỳ | Tap | Chọn / mở mạng lưới chỉ dẫn; **không tách** |

### 4.2. Luật ưu tiên khi mơ hồ (theo §3 lộ trình + GĐ3)

1. **Đang cầm + tay mở ra = buông**, không phải zoom (giữ nguyên GĐ3).
2. **Đang cầm + tay 2 xuất hiện = bỏ qua tay 2**, trừ khi pose tay 2 rõ ràng là
   chụm cùng vật (→ xoay, §2.1) hoặc nắm (→ neo G9). Tay 2 xòe trong lúc đang
   cầm = bỏ qua (không zoom khi đang cầm — giữ nguyên GĐ3).
3. **2 vật gần nhau, hòa < 1 cm** → vật của workflow hiện tại thắng (luật GĐ1
   trong `nearest()`); hòa nữa → vật nào cầm trước thắng.
4. **Chụm vật con vs chụm vật cha:** điểm tay gần vật nào hơn (3D có trọng số)
   thì cầm vật đó — không có luật "cha luôn thắng". Đầu nhiệt kế thò lên khỏi
   miệng cốc là điểm chụm tự nhiên cho kéo rời; thân cốc là điểm chụm cho kéo
   cả cụm.
5. **Pose chưa rõ trong lúc chuyển** (một tay đang đổi từ xòe sang chụm): không
   kích hoạt trạng thái cặp tay mới; trạng thái hiện tại tiếp tục cho tới khi
   pose mới xác nhận đủ 100 ms (xoay) / 200 ms (zoom, đã có) / 100 ms (neo G9,
   đã có).
6. **Xoay vs cầm 2 tay:** phân biệt bằng pose tay 2 — chụm = xoay, nắm = neo.
   Không có trường hợp nào 1 pose vừa là xoay vừa là neo (G2 yêu cầu 3 ngón
   kia xòe; G4 là nắm — `classifyFingerPose` GĐ1 đã phân biệt).

### 4.3. Tổng hợp máy trạng thái sau GĐ5

- **Mỗi tay** (`HandIntentMachine`, không đổi): idle / hover / grab-intent /
  dragging / lost.
- **Cặp tay** (tracker thuần trong `handMath.ts`, panel giữ instance):
  `TwoHandZoomTracker` (GĐ3, không đổi) + `TwoHandGrabTracker` (GĐ3, không đổi)
  + **`TwoHandRotateTracker` (mới)**: idle / rotate-intent / rotating.
- **Mỗi lần cầm** (App `handGrabRef`, mở rộng): `pullState`
  attached / pull-intent / pulled (chỉ có ý nghĩa khi `attachedAtGrab ≠ null`).
- Ba tầng này độc lập và không xung đột: tay 1 có thể đang `dragging` (tầng tay)
  + cặp tay đang `rotating` (tầng cặp) + lần cầm đang `pulled` (tầng cầm) cùng
  lúc — ví dụ: cầm nhiệt kế đã tách bằng 1 tay, tay 2 chụm vào để xoay nó
  trên không.

## 5. R10 — nối hand drop với `findFreeBenchLanding` (Vòng 25)

### 5.1. Vấn đề (lộ trình §7, R10)

Đường rơi tay (`startHandDrop`) hôm nay đáp tại XZ sau khi tích phân quán tính,
**không kiểm tra chỗ đáp có trống không**. Vật thả bằng tay có thể đáp chồng lên
vật khác trên bàn. Đường rơi khi kéo lưới đi (`invalidateGauzeAttachments`, Vòng 25)
thì đã nối `findFreeBenchLanding` — hai đường rơi trong cùng một app đang không
nhất quán.

### 5.2. Đề xuất: vòng nhỏ riêng TRƯỚC GĐ5 (D8)

**Làm R10 thành một vòng nhỏ riêng (Vòng 29) trước GĐ5, không gộp vào GĐ5.**
Lý do:

1. **R10 đổi hạ tầng rơi chung.** `startHandDrop` là đường rơi của **mọi** lần buông
   tay (GĐ1–GĐ4, mọi vật, mọi workflow). Đổi nó là đổi hành vi của toàn bộ tính
   năng tay — xứng đáng một checkpoint riêng (tsc/build/battery/chunk) trước khi
   GĐ5 xây thêm tính năng mới lên trên. Gộp vào GĐ5 thì một lỗi hồi quy ở đường
   rơi sẽ lẫn với lỗi của xoay/kéo rời, khó truy nguyên.
2. **GĐ5 cần R10 sẵn.** Vật con sau khi tách (§3) buông xuống bằng `startHandDrop`;
   cắm lại (§3.5) cũng đi qua lúc đáp. Nếu R10 chưa có, GĐ5 phải tự xử lý chỗ đáp
   chồng trong lúc làm kéo rời — làm lại việc đã có sẵn ở Vòng 25.
3. **Nhỏ.** R10 chỉ là một điểm nối + resolver chân đế + test — nửa vòng, không
   phải một phase. Làm trước không làm chậm GĐ5 đáng kể; làm sau GĐ5 thì GĐ5 phải
   kiểm định lại toàn bộ đường rơi lần nữa.

Hệ quả đặt tên: R10 = `scripts/verify-vong29-hand-drop-landing.ts` (Vòng 29);
GĐ5 = `scripts/verify-vong30-hand-gd5.ts` (Vòng 30). Nếu user muốn nhanh và chấp
nhận gộp, R10 thành một mục trong script GĐ5 và script GĐ5 giữ tên
`verify-vong29-hand-gd5.ts` như nhiệm vụ gốc đã nêu — quyết định này thuộc về
user/parent, xem §11 câu 1 (thứ tự) và ghi chú ở §9.

### 5.3. Thiết kế nối (để Vòng 29 / GĐ5 dùng chung)

```
buông tay (release/place/tracking-lost)
  → startHandDrop(instanceId, point, velocity)
    1. Dự đoán điểm đáp: điểm buông + độ trôi quán tính (tái dùng `releaseDrift`:
       vx/vz kẹp ±0,5 m/s, decay τ = 0,15 s; vy kẹp ±1,0 m/s → thời gian rơi theo g
       phòng lab; ví dụ buông nhẹ 0,05 m/s → trôi ≤ ~1 cm; hất mạnh 0,5 m/s từ
       0,35 m, g Trái Đất → ≤ ~6 cm; Mặt Trăng vẫn ≤ ~7 cm nhờ decay)
    2. Viewport verdict lúc rơi: có đích dock không? (mở rộng §3.5)
       → CÓ: đáp = vị trí dock, gọi handlePhysicalDockInteraction (cắm lại)
       → KHÔNG: sang bước 3
    3. findFreeBenchLanding(điểm đáp dự đoán, falling = vật đang rơi,
       resolver chân đế từ mockCatalog boundingBoxM đã xoay — y hệt Vòng 25)
       → CÓ chỗ trống trong 30 cm: đáp = chỗ trống gần nhất
       → KHÔNG (bàn quá chật / không có resolver): giữ hành vi cũ (đáp tại điểm
         dự đoán), không lặp vô hạn
    4. Vòng lặp rơi (rAF hiện có) tích phân về điểm đáp đã chốt; commit cuối y=0
       tại XZ đã chốt; vật con inside-vessel dời cùng delta XZ với bình cha (Vòng 25)
```

- **Luật không qua lửa (tái dùng Vòng 25):** đường từ điểm buông tới chỗ đáp
  không cắt ngọn lửa đang cháy khác; đèn ngay dưới điểm rơi được miễn (vật đang
  ở ngay trên ngọn lửa đó, bắt buộc trượt ra bên — không tính là đi qua lửa);
  đèn tắt chỉ là vật cản khi đáp.
- **Bàn chật thì sao:** không còn chỗ trống trong 30 cm → vật vẫn rơi thẳng đứng
  như cũ (hiếm khi có thể chồng lên đèn — giới hạn đã biết của Vòng 25, giữ
  nguyên). Không thêm cơ chế "xếp chồng" hay "đẩy vật khác ra" trong R10/GĐ5.
- **Chân đế:** tái dùng đúng resolver Vòng 25 (`mockCatalog` `boundingBoxM`, đã
  xoay: BKR 0,075 · ALC 0,085 · FLK 0,085 · GRD 0,096 · DSH 0,095 · CYL 0,065 ·
  THM 0,025 m). Bbox là hình chữ nhật bao toàn bộ vật nên vùng cấm đáp hơi rộng
  hơn chân đế thật (bảo thủ, chấp nhận được — Vòng 25 đã chốt).
- **Im lặng:** không thêm toast khi vật trượt sang chỗ trống (hướng Vòng 19: tối
  thiểu thông báo; bóng đáp GĐ1 đã cho thấy chỗ đáp). Học sinh thấy vật đáp cạnh
  vật khác là đủ hiểu.
- **Hồi quy bắt buộc:** các suite rơi hiện có phải xanh (cylinder-drop 50,
  vong25-lamp-drop 56, vong23-follow 36, vong14-gauze-snap 30) + battery.

## 6. Thứ tự làm (D9)

| Bước | Việc | Vì sao ở vị trí này |
|------|------|---------------------|
| 0 | **Vòng 29 — R10** (nối hand drop với `findFreeBenchLanding`) | Hạ tầng rơi chung; GĐ5 xây trên đó (§5.2) |
| 1 | **GĐ5a — Kéo rời, thí điểm WF-11** (ngưỡng 3 cm/1 cm, undock/dock commit, mở rộng verdict cắm lại, WF-14/15/03 theo sau) | Giá trị sư phạm trực tiếp (đổi trạng thái guard — đúng việc học sinh làm trong phòng thí nghiệm); tái dùng dock/undock sẵn có; code mới tập trung ở App, không thêm tracker |
| 2 | **GĐ5b — Xoay 2 tay G8** (`TwoHandRotateTracker`, sự kiện `openlab:hand-rotate`, viewport yaw, SLB/PRM → `incidentAngleDeg`) | Cần tracker + sự kiện + tích hợp viewport mới; làm sau khi kéo rời đã ổn để hai tính năng không tranh nhau lúc kiểm định |
| 3 | Kiểm định tổng GĐ5 + checklist tay thật sau merge (§9.3) | Mỗi bước có checkpoint riêng (tsc/build/battery/chunk) như mọi vòng trước |

Không làm xoay trước kéo rời: xoay là thao tác xem/sắp xếp là chính (trừ SLB/PRM);
kéo rời là thao tác thí nghiệm (đổi guard). Lộ trình Iron Man đặt "xoay + kéo rời"
chung một phase nhưng không quy định thứ tự trong phase — thứ tự trên là đề xuất
của thiết kế này (cần user chốt cùng §11 câu 1).

## 7. Hiệu năng — xoay/kéo rời dùng hạ tầng 2 tay GĐ3 (D10)

- **Không thêm inference.** Xoay = 1 `atan2` + vài phép số học trên landmark đã có
  (điểm chụm 2 tay đã được tính cho GĐ1/GĐ3); kéo rời = vài phép đo khoảng cách
  3D trong nhánh `'move'` đã chạy sẵn 100 ms/lần. Chi phí thêm mỗi khung là bậc
  của zoom GĐ3 (1 event dispatch + 1 phép tính góc) — không đo được trên tổng
  inference 10–80 ms/khung.
- **Cổng hiệu năng GĐ3 áp dụng nguyên vẹn:** 2 tay chỉ bật khi median inference
  GPU < 40 ms trong 5 s (`TwoHandGate`); không đạt → giữ 1 tay + gợi ý; hạ cấp
  CPU ép về 1 tay; nấc cuối GĐ4 (240×180 + 15 Hz) ép về 1 tay. Xoay (cần 2 tay)
  tự động tắt cùng 2 tay — không cần cổng riêng. Kéo rời (1 tay) không bị cổng
  2 tay ảnh hưởng.
- **Không thêm degrade mới.** Nếu máy yếu tới mức 1 tay còn chậm, nấc GĐ4 đã lo.
  Không cần worker riêng cho xoay (tính góc rẻ; worker chỉ đáng làm cho inference
  — GĐ4 đã đánh giá và hoãn, giữ nguyên).
- **HUD đo (GĐ4, `?perf=1`):** không thêm chỉ số mới bắt buộc. Nếu lúc làm thấy
  xoay giật, thêm 1 dòng vào `handPerfStats` (số event rotate/khung bị bỏ) — tùy
  chọn, không phải tiêu chí pass/fail của GĐ5.
- **Ngân sách trễ:** xoay theo cùng tầng trực quan mỗi khung như vị trí vật cầm
  (GĐ1) nên trễ cảm nhận bằng trễ cầm hiện tại (< 150 ms mục tiêu, đã đo bằng HUD
  GĐ4). Commit logic xoay thưa 100 ms như commit vị trí — guard WF-07 đọc
  `incidentAngleDeg` sau commit nên chậm tối đa 100 ms so với tay, chấp nhận được
  (số đọc góc không cần real-time từng khung).

## 8. File sẽ đổi (dự kiến — không sửa trong thiết kế này)

| File | Thay đổi | Ước lượng |
|------|----------|-----------|
| `src/hand-tracking/handMath.ts` | Mới: `rotateAngleFromHands(a, b)` (góc vector 2 tay trong mặt phẳng ảnh, vùng chết 1°, hằng `ROTATE_SIGN` + ghi chú "kiểm tay thật"), `TwoHandRotateTracker` (idle / rotate-intent 100 ms / rotating, kẹp ±3°/khung, tích lũy `yawAccumDeg`), `pullDistanceFromAnchor(anchor, point)` (khoảng cách 3D + hướng, để test). Không sửa tracker GĐ1–GĐ4 | ~150 dòng mới |
| `src/components/hand-tracking/HandCameraPanel.tsx` | Vòng khung: thêm nhánh xoay — khi 2 tay cùng chụm (pose G2 cả 2 slot, đã qua cổng `TwoHandGate`) → cập nhật `stateRef.rotate` → dispatch `openlab:hand-rotate` {deltaYawRad, pointA, pointB} mỗi khung. Không đổi routing zoom/grab2; không thêm state React (qua ref như GĐ4) | ~60 dòng |
| `src/App.tsx` | `handleHandEvent`: nhánh `'rotate'` mới (quyết đích: đang cầm + 2 điểm trong 0,20 m → xoay vật cầm; chưa cầm → `nearest()` trung điểm trong 0,20 m → xoay tại chỗ; tích lũy yaw + `incidentAngleDeg` cho SLB/PRM, commit thưa 100 ms + commit cuối); nhánh `'move'`: logic `pullState` (§3.6 — skip commit khi pull-intent, undock khi ≥ 3 cm, dock lại khi < 1 cm); `startHandDrop`: nối R10 (§5.3) + verdict dock mở rộng; `handGrabRef` thêm 3 trường pull; i18n + toast tách/gắn lại | ~200 dòng |
| `src/three-runtime/LabViewport3D.tsx` | Handler `openlab:hand-rotate`: áp delta lên `Object3D.rotation.y` trực tiếp mỗi khung (damp λ=36 về đích, như `rotate-y` chuột); verdict lúc rơi mở rộng: báo thêm `{slot, targetInstanceId}` khi điểm đáp nằm trên đích dock (cùng ngưỡng với chuột — §3.5); kiểm tra node thân SLB vs đĩa đo góc (§2.4) | ~80 dòng |
| `src/experiments/ExperimentWorkflows.ts` | **Không đổi.** Guard đã đọc trạng thái gắn / `incidentAngleDeg` (D7/D4) | 0 |
| `src/i18n/vi.ts`, `src/i18n/en.ts` | Key mới: gợi ý xoay (`layout.handRotateHint`…), toast tách/gắn lại, gợi ý kéo rời khi chụm vật con lần đầu | ~10 key × 2 ngôn ngữ |
| `scripts/verify-vong30-hand-gd5.ts` (mới; xem §9 về tên) | Test xoay + kéo rời + hồi quy (§9.1) | ~600 dòng |
| `scripts/verify-vong29-hand-drop-landing.ts` (mới, Vòng 29) | Test R10 (§5.3 + §9.1) | ~200 dòng |
| `docs/implementation/HAND_GD5_ROTATE_PULL.md` (mới, lúc làm) | Doc triển khai GĐ5 (kết quả, số đo, giới hạn còn lại) | — |

**Không đổi:** `gauzeSnap.ts` (R10 tái dùng, không sửa), `CognitiveNeuralEngine`
(không thêm misconception mới trong GĐ5), `autoGrader.ts` (rubric C-20 đã chốt,
không đổi), `ExperimentWorkflows.ts` (D7), preset Socrates/QTI (không thêm mục).

## 9. Kế hoạch kiểm định

### 9.1. Script mới

- **Vòng 29 (R10): `scripts/verify-vong29-hand-drop-landing.ts`** — assert:
  điểm đáp dự đoán có vật → tìm được chỗ trống gần nhất (đúng thuật toán Vòng 25:
  8 hướng, bước 1 cm, ≤ 30 cm, khe 5 mm); điểm đáp trống → rơi thẳng đứng như cũ;
  đường đi cắt ngọn lửa đang cháy khác → không chọn chỗ đó; đèn ngay dưới điểm
  rơi được miễn; bàn chật (không còn chỗ trong 30 cm) → hành vi cũ; không có
  resolver chân đế → hành vi cũ; verdict dock (cắm lại vào bình) thắng R10.
- **GĐ5: `scripts/verify-vong30-hand-gd5.ts`** (nếu gộp R10 vào GĐ5 thì tên là
  `verify-vong29-hand-gd5.ts` và thêm mục R10 — xem §5.2). Assert theo nhóm:
  - **Xoay — toán góc:** 2 tay xoay 30° trong mặt phẳng ảnh → Δyaw ≈ 30° (±2°);
    xoay ngược chiều → dấu ngược; nhiễu < 1°/khung → bỏ qua; xoay nhanh > 3°/khung
    → kẹp đúng 3°; tích lũy nhiều khung = tổng (không mất góc khi khung rơi).
  - **Xoay — trạng thái:** 1 tay buông → dừng xoay, góc giữ nguyên; mất dấu 1 tay
    < 300 ms → vẫn xoay; > 300 ms → dừng, góc giữ nguyên; 2 tay chụm 2 vật khác
    nhau → không xoay; chụm vật con đang gắn → không xoay (phải kéo rời trước).
  - **Xoay — SLB/PRM:** Δyaw +20° từ i = 30° → `incidentAngleDeg` = 50°; vượt
    85° (SLB) / 70° (PRM) → kẹp đúng giới hạn; bước làm tròn 1°; guard WF-07 s2
    pass khi i về 45° ± 2° sau xoay, fail khi xoay ra ngoài.
  - **Xoay — phân biệt pose:** 2 tay xòe → zoom (không xoay); 1 nắm + 1 chụm →
    cầm 2 tay G9 (không xoay); 2 tay chụm → xoay (không zoom); hồi quy zoom
    GĐ3 (span > 10% giữ 200 ms, factor ±3%/khung) còn xanh.
  - **Kéo rời — ngưỡng:** kéo < 3 cm → vẫn gắn, guard WF-11 s1 vẫn pass; kéo
    ≥ 3 cm → tách, s1 fail **s1c**; kéo về < 1 cm (chưa buông) → gắn lại, s1
    pass lại; tap (< 250 ms, < 6 mm) → không tách.
  - **Kéo rời — guard theo workflow:** WF-11 s3 fail khi tách, pass lại khi cắm
    lại đủ điều kiện (T + stopwatch); WF-14 s2 fail s2c/s2d khi tách 1 cành,
    pass lại khi mỗi cành về đúng 1 bình khác nhau; WF-15 s2 fail s2b khi tách
    giấy pH; WF-03 s3 fail s3b khi tách quả nặng; WF-01 s2 (khối lượng) — chỉ
    assert sau khi xác minh cơ chế reconcile cân (§3.4).
  - **Kéo rời — cắm lại:** thả nhiệt kế đúng miệng cốc → verdict dock → gắn lại
    `'inside-vessel'`; thả lệch miệng cốc → R10 tìm chỗ trống, không gắn nhầm;
    `assemblyGraph.detach` được gọi đúng 1 lần lúc tách (không gọi lặp mỗi khung).
  - **Hồi quy GĐ1–GĐ4:** `verify-vong26-hand-depth` 126, `verify-vong27-hand-two`
    114, `verify-vong28-hand-perf` 66, `verify-hand-tracking` 31,
    `verify-vong16-hand-cylinder-drop` 50, `verify-vong16-hand-hardening` 30,
    `verify-i18n` 256, `verify-vong25-lamp-drop` 56, `verify-vong23-follow` 36,
    `verify-vong14-gauze-snap` 30, `verify-vong13-heater` 38, WF-09/WF-15 guards 71.
  - **Checkpoint chuẩn mỗi vòng:** tsc 0, build 0, toàn bộ script exit 0, battery
    PASS, chunk chính < 1.048.576 B (hiện 983.561 B, margin 65.015 B — GĐ5 thêm
    ~350 dòng, dự kiến +2–4 KB, vẫn an toàn).

### 9.2. Chỉ kiểm được bằng tay thật sau merge (checklist)

- [ ] Dấu chiều xoay: vặn 2 tay theo chiều kim đồng hồ (nhìn từ trên xuống) thì
      vật có xoay cùng chiều không? Nếu ngược → đổi dấu `ROTATE_SIGN`.
- [ ] Cảm giác xoay: 3°/khung có quá nhanh/chậm không? Damp λ=36 có mượt như
      chuột không? Xoay vật lớn (bình) có khó điều khiển không?
- [ ] Xoay SLB: vặn tấm có đổi góc tới theo đúng trực giác không (vặn phải thì i
      tăng hay giảm)? Vạch đĩa đo góc có quay theo vật gây khó đọc không?
- [ ] Ngưỡng tách 3 cm: kéo nhiệt kế ra có cảm giác "tách" đúng lúc không, hay
      quá sớm/muộn? Gắn lại ở 1 cm có dễ không?
- [ ] Cắm lại: thả nhiệt kế xuống miệng cốc có cắm lại được ngay không, hay phải
      căn chỉnh nhiều lần? Verdict dock có nhận đúng miệng cốc không?
- [ ] Tay trái/phải: xoay bằng tay trái cầm + tay phải chụm (đảo tay) có như tay
      phải cầm + tay trái chụm không?
- [ ] Máy yếu thật: xoay 2 tay trên máy trường có giật không (cổng 40 ms/5 s có
      bật/tắt đúng lúc không)?
- [ ] Vật đáp sau khi tách: nhiệt kế buông trên không có đáp đúng chỗ trống (R10)
      hay vẫn chồng lên vật khác?

## 10. Rủi ro + giới hạn

| # | Rủi ro / giới hạn | Mức | Giảm thiểu / ghi chú |
|---|-------------------|-----|----------------------|
| R1 | **Dấu chiều xoay bị ngược** (mirror + trục y ảnh) | Trung bình | Hằng `ROTATE_SIGN` tách riêng + test ghi rõ kỳ vọng; kiểm tay thật đầu tiên sau merge (§9.2). Không ảnh hưởng guard (góc sai dấu vẫn là góc, chỉ ngược hướng). |
| R2 | **Xoay gây khó chịu / chóng mặt** | Thấp | Xoay **vật**, không xoay camera — camera đứng yên nên không gây say như xoay khung nhìn. Kẹp 3°/khung + damp λ=36 ngăn quay tít. Zoom G7 (dolly camera) đã chấp nhận từ GĐ3 và chưa có phản hồi say. |
| R3 | **Vật con lệch sau khi cha xoay** | Trung bình | Reconcile đồng bộ vật con theo cha — cần kiểm lúc làm xem offset có xoay theo yaw cha không (§2.1). Nếu lệch, sửa reconcile trong GĐ5 (phạm vi nhỏ, đã khoanh vùng). |
| R4 | **Kéo rời chạm guard ngoài WF-11** | Thấp | WF-14/15/03 đã thiết kế (§3.4); WF-01 cần xác minh cơ chế reconcile cân; WF-09 (vật mẫu khỏi overflow-can) cần kiểm mức tràn có trừ lại không. Không workflow nào cần sửa code guard — chỉ cần test chứng minh guard lật đúng. |
| R5 | **Nhiệt kế không nguội sau khi tách** | Thấp | `measuredTempC` giữ nguyên sau tách (không có mô hình nguội). Guard không đọc nó sau tách nên không lừa guard. Ghi là giới hạn; mô hình nguội là việc của vòng vật lý sau, không phải phase cử chỉ. |
| R6 | **Bay hơi WF-14 tiếp tục khi cành đã tách** | Thấp | Vòng lặp bay hơi chạy theo đèn, không theo cành. Guard s3 đã fail (thiếu attachment) nên học sinh không thể kết luận sai. Cắm lại không reset `initialLiquidLevelMl` (ghi lần đầu) — phép đo tiếp tục từ mốc gốc. Ghi là hành vi đã biết. |
| R7 | **Thấu kính xoay 90° vẫn pass WF-06 s3** | Thấp | Yaw không đổi d/d′. Không thêm luật nghiêng trong GĐ5 (cần mô hình quang học nghiêng). Ghi là giới hạn; giáo viên có thể yêu cầu vòng sau. |
| R8 | **Ngưỡng tách 3 cm vs bầu nhiệt kế còn ngập** | Thấp | Guard lật theo trạng thái gắn, không theo vị trí bầu (§3.2). Khoảng lệch chỉ trong lúc đang kéo. Phương án chính xác theo miệng bình để dành vòng sau. |
| R9 | **Xoay + cầm 2 tay + zoom tranh nhau lúc chuyển pose** | Thấp | Pose loại trừ nhau (xòe/chụm/nắm) + xác nhận 100–200 ms + luật ưu tiên §4.2. Test phân biệt pose (§9.1) bắt hồi quy. |
| R10 | **R10 làm chậm đường rơi** | Thấp | `findFreeBenchLanding` đã chạy trong Vòng 25 (8 hướng × 30 bước, rẻ); chỉ chạy 1 lần lúc buông, không chạy mỗi khung rơi. Không ảnh hưởng FPS. |
| R11 | **Pháp lý camera** | Không đổi | Như GĐ1–GĐ4: camera mặc định TẮT, xử lý on-device, công tắc giáo viên `ol3d_teacher_camera_disabled_v1`, cần ý kiến nhà trường (Nghị định 13/2023 Điều 20) trước khi dùng với học sinh. GĐ5 không thêm dữ liệu sinh trắc mới. |

## 11. Câu hỏi mở cho user (chốt trước khi làm code)

**Câu 1 — Thứ tự làm.** Đề xuất: **Vòng 29 (R10) trước → GĐ5a kéo rời (thí điểm
WF-11) → GĐ5b xoay**. Lý do: R10 là hạ tầng rơi chung (§5.2); kéo rời có giá trị
sư phạm trực tiếp và tái dùng dock/undock sẵn có; xoay cần tracker mới nên làm
sau. Bạn có đồng ý thứ tự này, hay muốn **xoay trước** (vì xoay là cảm giác
Iron Man rõ nhất), hay **gộp R10 vào GĐ5** cho nhanh (khi đó script GĐ5 giữ tên
`verify-vong29-hand-gd5.ts`)?

**Câu 2 — Xoay tấm bán nguyệt / lăng kính có ghi vào góc tới không?** Đề xuất:
**Có** — xoay SLB/PRM ghi thẳng vào `incidentAngleDeg` (SLB 0–85°, PRM 20–70°,
bước 1°), vì trong phòng thí nghiệm thật xoay vật chính là cách đổi góc tới, và
guard WF-07 vẫn bắt học sinh xoay đúng 45° ± 2° + nhập số đọc góc khúc xạ độc
lập. Nếu bạn muốn xoay chỉ là **thao tác xem** (góc tới chỉ đổi bằng slider) thì
xoay SLB/PRM sẽ chỉ xoay hình, không đổi guard.

**Câu 3 — Ngưỡng kéo rời 3 cm, gắn lại 1 cm — OK không?** Đề xuất: tách khi kéo
**≥ 3 cm**, gắn lại khi kéo về **< 1 cm**, chạm nhanh không tách. Nếu bạn thấy
3 cm quá ngắn (dễ tách nhầm khi chỉ định nhấc nhẹ) hay quá dài (kéo mãi chưa
tách), cho mình một con số khác (ví dụ 5 cm) — mình sẽ đổi hằng số, không đổi
kiến trúc.

---

*Phụ lục — số liệu tham chiếu lúc thiết kế: battery 2.699 PASS / 0 FAIL / 3 SKIP
(KaTeX CSS); 64/64 script exit 0; chunk chính 983.561 B (margin 65.015 B);
`verify-vong26-hand-depth` 126, `verify-vong27-hand-two` 114,
`verify-vong28-hand-perf` 66. Tài liệu đã đọc: `HAND_ROADMAP_IRONMAN.md`,
`HAND_GD1_AVATAR_GRAB.md`, `HAND_GD2_DEPTH.md`, `HAND_GD3_TWO_HANDS.md`,
`HAND_GD4_PERF.md`; code đã đọc: `handMath.ts`, `HandCameraPanel.tsx`,
`App.tsx` (`handleHandEvent`, `startHandDrop`, `handlePhysicalDockInteraction`,
`handleUpdateInstanceTransform`), `LabViewport3D.tsx` (tay ảo, `rotate-y`),
`ExperimentWorkflows.ts` (WF-01/03/06/07/09/11/14/15), `gauzeSnap.ts`,
`DeviceControlProfilesData.ts` (SLB/PRM).*
