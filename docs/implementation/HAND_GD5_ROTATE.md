# Vòng 30b (GĐ5b) — Xoay 2 tay quanh trục dọc Y

> GĐ5 (Iron Man) bước cuối: Vòng 29 (R10) → Vòng 30a (kéo rời) → **Vòng 30b (xoay)**.
> Thiết kế: `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md` §2 (xoay),
> §5 (thứ tự), §10 (các điểm "cần kiểm lúc làm").
> User chốt thiết kế 2026-11-27 ~16:18 ("Chốt thiết kế như đề xuất, làm Vòng 29 → kéo rời → xoay").

## 1. Phạm vi

Xoay vật bằng 2 tay camera (cử chỉ G8):

- **Xoay = quay quanh trục dọc Y qua tâm vật** (table yaw, như tay xoay
  `rotate-y` của chuột). Không nghiêng/lật.
- **Góc xoay lấy từ vector giữa 2 tay trong mặt phẳng ảnh** — vặn 2 tay
  như vô-lăng (xoay vô-lăng). Góc ψ = atan2(Δy, Δx) của vector lm9A → lm9B.
- **Vùng chết 1°/khung, kẹp ±3°/khung, damp λ=36** như tay xoay chuột.
- **Dấu chiều xoay là ƯỚC LƯỢNG ban đầu** (`HAND_ROTATE_SIGN = -1`,
  Δyaw = +Δψ) — cần kiểm bằng tay thật sau merge, cùng hạng mục với dấu
  Z GĐ1. Nếu ngược, chỉ đổi 1 hằng số, không sửa kiến trúc (test khóa
  hành vi hiện tại để việc đổi dấu là chủ đích, không phải hồi quy lặng).
- **Buông 1 tay → dừng xoay, góc giữ nguyên, không snap về.** Vật đang
  cầm thì tay còn lại giữ vật; vật trên bàn thì ở yên góc mới.
- **Xoay SLB/PRM ghi thẳng vào `incidentAngleDeg`** (SLB 0–85°, PRM
  20–70°, bước 1°, khớp giới hạn slider): xoay vật CHÍNH LÀ cách đổi góc
  tới trong phòng thí nghiệm thật. Guard WF-07 tự đọc giá trị mới nên
  **KHÔNG sửa code guard**.
- **Trạng thái `ROTATE_INTENT`/`ROTATING` sống trong tracker thuần mới
  `TwoHandRotateTracker`** (per hand-pair, theo mẫu tracker GĐ3) —
  KHÔNG nhét vào `HandIntentMachine` (per-hand). Panel không cần biết
  instanceId cho xoay — App quyết định vật đích. **Sự kiện mới duy nhất
  `openlab:hand-rotate`** (+ `openlab:hand-rotate-target` App → viewport,
  cùng mẫu `openlab:hand-zoom` GĐ3 — không phải sự kiện tay mới).
- **Cổng hiệu năng 2 tay GĐ3 áp dụng như cũ** cho xoay: chưa bật 2 tay
  (trung vị GPU ≥ 40 ms trong 5 s) thì không có tay thứ hai để xoay.

Không đổi: solver khoa học, GUM, trọng lực, luật Vòng 25/29/30a, guard
(WF-07 chỉ đọc góc mới). Không chạm `public/hand-tracking/`, scorm zip,
`WF0708_NEW_BLOCK.ts.txt`. Không git/push/merge.

## 2. File đã đổi

| File | Đổi gì |
|---|---|
| `src/hand-tracking/handMath.ts` | +242 dòng (append, :1439–1679): hằng số xoay, `rotateAngleFromHands`, `rotateDeltaYawDeg`, `weightedBenchDistance`, `decideRotateTarget`, `TwoHandRotateTracker` (+ getter `yawAccumulatedDeg`). Sửa 1 hàm trong vòng này: `decideRotateTarget` (xem §5). |
| `src/components/hand-tracking/HandCameraPanel.tsx` | Import + `HandEvent` 'rotate'/'rotate-end' (:96–97) + `HandRotateDetail` (:133–141) + `stateRef.rotate` (:254) + nhánh xoay sau zoom (:672–708) + chặn 'grab' khi đang xoay + nhánh mất tay (:486–499) + trạng thái `layout.handRotating` (:829) + cleanup 'rotate-end' trước buông nhẹ (:948–955) + câu hướng dẫn (:1105). |
| `src/App.tsx` | Import `decideRotateTarget` (:170) + `handRotateRef` (:362–376) + helper `commitHandRotation` (:2900–2943) + nhánh 'rotate' (:3085–3165) + nhánh 'rotate-end' (:3166–3178). |
| `src/three-runtime/LabViewport3D.tsx` | `handRotateTargetRef` (:2450) + damp yaw λ=36 (:6436–6460) + 2 listener (:10301–10330, gỡ ở :10370–10373). |
| `src/i18n/vi.ts` (:302), `src/i18n/en.ts` (:296) | Key mới `layout.handRotating`. |
| `scripts/verify-vong30-hand-gd5.ts` | +§8 xoay (:637–903): 108 check mới; tổng script 148 → **256 PASSED**. Dòng tổng đổi thành "Vòng 30 (GĐ5) xoay + kéo rời". |

## 3. Hành vi chi tiết

### 3.1 `TwoHandRotateTracker` (handMath.ts:1597–1679)

Máy trạng thái 3 nấc, theo mẫu `TwoHandZoomTracker` (GĐ3):

```
idle --(2 tay cùng chụm)--> rotate-intent --(giữ ≥ 100 ms)--> rotating
rotating --(1 tay mở/mất, hết cửa sổ 100/300 ms)--> idle
rotating --(chụm lại trong cửa sổ)--> rotating (neo lại ψ, không nhảy góc)
```

- **Xác nhận 100 ms** (`HAND_ROTATE_CONFIRM_MS`): chống vặn vô tình khi
  2 tay vừa chụm. Góc vặn trong cửa sổ xác nhận KHÔNG tính — neo lại ψ
  lúc xác nhận xong (tránh xoay nhảy vì cử chỉ chuẩn bị). Chỉ tính từ
  khung `rotating` trở đi.
- **Vùng chết 1°/khung** (`HAND_ROTATE_DEADZONE_DEG`): |Δψ| < 1° → delta 0.
- **Kẹp ±3°/khung** (`HAND_ROTATE_MAX_DEG_PER_FRAME`): phần thừa bỏ,
  không bù khung sau.
- **Mối nối ±π**: Δψ chuẩn hoá về [−180°, 180°] nên 2 tay vặn qua đường
  ±π (179° → −179° = +2°) không nhảy −358°.
- **Cửa sổ kết thúc** (vẫn báo 'rotating', delta 0, góc giữ nguyên):
  buông chủ động (cả 2 tay còn trong khung) → xác nhận 100 ms
  (`HAND_RELEASE_CONFIRM_MS`); mất dấu (1 tay ra khỏi khung) → grace
  300 ms (`HAND_LOST_GRACE_MS`, như GĐ1). Hết cửa sổ → idle (panel phát
  'rotate-end', App commit góc cuối). Chụm lại trong cửa sổ → tiếp tục,
  neo lại ψ nên không nhảy góc.
- **Chưa bắt đầu xoay + mở tay → idle ngay**, không grace (chưa có gì
  để giữ).
- **`reset()` về idle + accum 0**: tracker reset góc tích lũy khi phiên
  kết thúc — góc vật do App giữ (đã commit ở 'rotate-end'), tracker chỉ
  giữ góc của phiên hiện tại. Không có "quay về": không đâu trừ góc.
- **Dấu chiều**: `rotateDeltaYawDeg(Δψ°) = −Δψ° × HAND_ROTATE_SIGN`,
  `HAND_ROTATE_SIGN = -1` → Δyaw = +Δψ (ước lượng ban đầu, xem §6).

### 3.2 Panel (HandCameraPanel.tsx)

- Nhánh xoay chạy **sau nhánh zoom, trước máy trạng thái ý định từng
  tay** (:672–708): ψ từ `rotateAngleFromHands(lm9A, lm9B)`;
  `bothPinching && st.twoHandsOn` mới đưa vào tracker (cổng 2 tay GĐ3).
- **Logic TRƯỚC, trực quan SAU trong cùng tick**: phát HandEvent
  'rotate' cho App quyết đích + gửi target cho viewport trước, rồi mới
  dispatch CustomEvent `openlab:hand-rotate` — viewport kịp áp delta
  ngay khung đầu tiên (không mất 1 khung).
- Chỉ dispatch khi `deltaYawDeg !== 0` (vùng chết / cửa sổ kết thúc
  không spam sự kiện).
- Khi rời 'rotating' → phát 'rotate-end' 1 lần (App commit góc cuối).
- **Chặn 'grab' mới khi đang xoay** (`deliver()`: `em.type === 'grab'
  && st.rotate.current !== 'idle'` → return): 2 tay cùng chụm = xoay,
  không phải cầm mới. Xoay xác nhận 100 ms, cầm xác nhận 150 ms nên
  xoay thắng một cách tất định khi 2 tay chụm cùng lúc. Đang cầm rồi thì
  'grab' tay 2 đã bị chặn bởi luật holding (GĐ3).
- **Mất tay** (khung null, :486–499): cập nhật tracker với
  `handMissing: true` để đếm grace 300 ms qua các khung null; hết grace
  → 'rotate-end'.
- **Tắt camera / unmount giữa lúc xoay** (:948–955): 'rotate-end'
  TRƯỚC khi buông nhẹ vật đang cầm — vật rơi với đúng góc vừa xoay.
- **Trạng thái**: cầm 2 tay > neo > **đang xoay** > zoom > đang cầm >
  hover (`layout.handRotating`: "Đang xoay vật — vặn 2 tay như vô-lăng,
  buông 1 tay để dừng").
- Hướng dẫn thêm câu: "Chụm 2 tay rồi vặn như vô-lăng để xoay vật."

### 3.3 App (App.tsx)

- **`handRotateRef`** (:362–376): phiên xoay hiện tại —
  `{instanceId, startYawRad, accumYawRad, startAngleDeg, angleMinDeg,
  angleMaxDeg, lastCommitMs}`. `startYawRad` = yaw logic lúc bắt đầu;
  `accumYawRad` = tổng Δyaw; `startAngleDeg` = `incidentAngleDeg` lúc
  bắt đầu (chỉ SLB/PRM, `null` = vật thường không ghi góc).
- **Nhánh 'rotate'** (:3085–3165): bỏ qua delta không hữu hạn / bằng 0.
  Sự kiện đầu tiên của phiên → quyết đích qua `decideRotateTarget`
  (xem §3.5), neo `startYawRad` từ `rotationRad[1]` hiện tại, giới hạn
  góc SLB 0–85° / PRM 20–70° (khớp slider
  `DeviceControlProfilesData.ts`), `startAngleDeg` = giá trị
  `incidentAngleDeg` hiện tại (số thật, không mặc định — nếu không phải
  số thì 0, đúng luật Vòng 1: giá trị khởi tạo thật của SLB là 0, không
  phải default 30 của profile). Dispatch
  `openlab:hand-rotate-target` {instanceId} cho viewport. Đích bị xóa
  giữa chừng → hủy phiên + báo viewport `null`. Tích lũy
  `accumYawRad += deltaYawRad`; **commit thưa 100 ms** (cùng nhịp logic
  commit tay GĐ1).
- **`commitHandRotation`** (:2900–2943): yaw qua
  `handleUpdateInstanceTransform` (reconcile đồng bộ vật con theo yaw
  cha — xem §4 R3); SLB/PRM ghi thêm `incidentAngleDeg` =
  kẹp(làm tròn(start + ΣΔyaw), min, max) qua `setScene` riêng — chỉ khi
  góc đổi (không `setScene` mỗi commit).
- **Nhánh 'rotate-end'** (:3166–3178): xóa ref + báo viewport `null` +
  commit góc cuối. Góc giữ nguyên, không quay về.

### 3.4 Viewport (LabViewport3D.tsx)

- **`handRotateTargetRef`** (:2450): `{instanceId, targetYawRad} | null`.
  App quyết đích; viewport chỉ damp yaw của đích đó.
- **Listener `openlab:hand-rotate-target`** (:10301–10317): neo
  `targetYawRad` từ `rotation.y` hiện tại của Object3D (như
  `startYawRad` của tcDrag) để tiếp nối mượt; `null` → xóa đích.
- **Listener `openlab:hand-rotate`** (:10318–10330): cộng dồn delta vào
  `targetYawRad` (bỏ qua delta không hữu hạn / bằng 0).
- **Damp mỗi khung** (:6436–6460, ngay sau khối handAvatar2, trước
  `orbit.update()`): `rotation.y = damp(rotation.y, targetYawRad, 36,
  dt)` — λ=36 như tay xoay 'rotate-y' của chuột, cùng cảm giác xoay.
  Bỏ qua khi chuột đang kéo tay xoay cùng vật (tcDrag 'rotate-y') để
  hai tầng không tranh nhau (cùng mẫu settle loop bỏ qua vật tcDrag
  đang kéo). Cập nhật vị trí vòng chọn khi đích đang được chọn.
- **Hai tầng như GĐ1**: tầng logic (App) commit yaw thưa 100 ms +
  commit cuối lúc kết thúc; effect đồng bộ instances đặt `rotation.y`
  về giá trị logic mỗi lần commit (chênh tối đa ~100 ms delta) — cùng
  mẫu vật cầm theo tay GĐ1. Settle loop không chạm `rotation.y` nên
  không giật lại.

### 3.5 Quyết đích xoay — `decideRotateTarget` (handMath.ts:1507–1553)

- **Đang cầm**: cả 2 điểm chụm trong 0,2 m (khoảng cách có trọng số,
  xem dưới) của tâm vật cầm → xoay vật đó trên không. 1 điểm xa → null
  (2 tay đang chụm 2 vật khác nhau thì không xoay).
- **Trên bàn**: điểm giữa 2 tay → vật TOP-LEVEL gần nhất trong 0,2 m.
  Vật con đang gắn (`attachedToInstanceId`) và vật trên kệ
  (`attachmentSlot === 'shelf'`) KHÔNG BAO GIỜ là đích (bỏ qua, lấy vật
  cha gần nhất trong bán kính; chỉ có vật con trong tầm → null).
- **Hòa < 1 cm → vật của workflow thắng** (cùng luật `nearest()` của
  App); không có workflow → vật đầu tiên thắng (ổn định).
- **Khoảng cách có trọng số** (`weightedBenchDistance`, handMath.ts:1476):
  cùng công thức `nearest()` của App — chiều cao × 0,5 (vật cầm cao
  không bị "xa" oan).

## 4. Các điểm §10 đã kiểm + kết quả

### R3 — Reconcile có xoay offset vật con theo yaw của vật cha không?

**ĐÃ KIỂM BẰNG ĐỌC TRỰC TIẾP CODE — CÓ, KHÔNG CẦN SỬA GÌ.**

- `inside-vessel` (App.tsx:2074–2100): vật con lấy vị trí XZ của cha +
  `rotationRad: [0, vRotY, 0]` — nhiệt kế cắm trong cốc xoay cùng cốc.
- `balance-pan` (App.tsx:1997–2031): tâm đĩa + vị trí các vật trên đĩa
  tính bằng sin/cos của `rotY` cha — xoay cân thì vật trên đĩa xoay theo.
- `caliper-jaws` (App.tsx:2033–2075): tâm kẹp xoay theo `rotY` cha
  (cos/sin).
- `dynamometer-hook`: vật móc ở tâm lực kế, không phụ thuộc yaw.

Hệ quả: xoay vật cha bằng tay thì vật con đi theo đúng yaw — không
cần sửa reconcile, không sửa guard. Xoay cốc đang có nhiệt kế cắm trong
thì nhiệt kế xoay cùng cốc (vị trí XZ giữ nguyên tâm cốc, yaw đồng bộ).

### §2.4 — Thân SLB có tách khỏi đĩa chia độ không?

**ĐÃ KIỂM BẰNG ĐỌC TRỰC TIẾP BUILDER — KHÔNG TÁCH (như thiết kế đã chấp nhận).**

- Builder `case 'semicircular-slab'`
  (`src/three-runtime/ProceduralLabModels.ts`:4935–5175): đế, viền,
  **đĩa chia độ `discMesh` (KHÔNG đặt tên)** (:5019–5022), bản bán trụ
  `slabMesh` (không đặt tên) (:5044–5047), chốt tâm, tay laser
  `laserArm` (tên `'handle'`) (:5059–5060) đều nằm trong MỘT `bodyGroup`
  (tên `'body'`) trong root của instance. Viewport xoay toàn bộ root
  theo `rotationRad[1]` nên đĩa xoay cùng thân — không tách được đĩa
  khỏi thân bằng xoay root.
- **Hệ quả quang học** (reconcile `ProceduralLabModels.ts`:8680–8745):
  `laserArm.rotation.y = incRad` (từ `incidentAngleDeg`);
  `incident_ray` là CON của `laserArm` ("con của laserArm để tự động
  quay đồng bộ!") nên góc thế giới của tia tới = yaw + i;
  `reflected_ray.rotation.y = −incRad` (góc thế giới yaw − i, mờ 0,42);
  `refracted_ray.rotation.y = rRad` với sin r = sin i / 1,5 (sửa Vòng 16).
- Khi vặn SLB bằng tay: yaw tăng Δ VÀ i tăng Δ → **kim chỉ trên tay
  laser so với vạch đĩa vẫn đọc đúng i** (kim ở yaw + i, vạch đĩa ở yaw
  — hiệu số = i, đúng số guard đo). Tia phản xạ giữ nguyên trong thế
  giới (yaw − i không đổi) — đúng vật lý phản xạ của tia tới (yaw + i)
  qua pháp tuyến (yaw). Tia tới trong thế giới đi 2Δ mỗi Δ vặn — đây là
  hệ quả của mô hình "tay laser mang theo đèn" (trong lab thật đèn laser
  là thiết bị riêng LSR-0001 đứng yên, còn tay laser trong sim là một
  phần của asset SLB). Đây là **quirk trực quan đã chấp nhận theo thiết
  kế** (§2.4), không ảnh hưởng guard (guard chỉ đọc `incidentAngleDeg`).
  Tách đĩa khỏi thân là cải tiến trực quan tùy chọn, KHÔNG làm trong
  Vòng 30b.

### Xoay vật đang cầm 2 tay vs xoay vật trên bàn — có khác nhau không?

**Có khác ở đích + vị trí, giống nhau ở luật xoay.**

- Đang cầm (1 tay chụm giữ vật, tay 2 chụm vào): đích = vật đang cầm
  (điều kiện cả 2 điểm chụm trong 0,2 m của tâm vật). Vị trí vật vẫn
  theo tay 1 (luồng cầm GĐ1/GĐ3 không đổi); chỉ yaw thay đổi. Buông 1
  tay → dừng xoay, tay còn lại vẫn giữ vật (luật cầm 2 tay GĐ3: vật
  chỉ rơi khi KHÔNG tay nào giữ).
- Trên bàn: đích = vật top-level gần điểm giữa 2 tay nhất. Vật xoay
  tại chỗ (vị trí không đổi, chỉ yaw đổi). Buông 1 tay → dừng xoay, vật
  ở yên góc mới.
- Cùng: xác nhận 100 ms, vùng chết 1°, kẹp ±3°/khung, damp λ=36,
  commit thưa 100 ms + commit cuối.

### Xoay trong lúc zoom G7 có xung đột không? Ưu tiên nào thắng?

**Không xung đột — pose loại trừ nhau, không cần cơ chế ưu tiên riêng.**

- Zoom G7 cần **2 tay XÒE** (`poseA === 'open' && poseB === 'open'`).
- Xoay G8 cần **2 tay CHỤM** (`poseA === 'pinch' && poseB === 'pinch'`).
- Cầm 2 tay G9 cần **1 NẮM + 1 CHỤM** (tay neo `anchorFisted`).
- Cùng 1 cặp tay, cùng 1 khung, không có pose nào thuộc 2 tracker cùng
  lúc. Nhánh xoay chạy sau nhánh zoom nên khi 2 tay chụm thì zoom đã về
  idle ở trên (bothOpen = false). Đang cầm thì zoom không chạy (GĐ3) và
  xoay không cướp vật cầm khi 2 tay xòe (tracker xoay idle với
  `bothPinching: false`).
- Đã kiểm bằng test (§8h): tracker xoay + 2 tay xòe → idle; tracker
  zoom GĐ3 hồi quy xanh (span +20% giữ ≥ 200 ms → zooming, kẹp
  ±3%/khung).

## 5. Lỗi test bắt được trong vòng này (2 lỗi — đều là lỗi code, không phải lỗi test)

1. **`decideRotateTarget`: nhánh hòa workflow không bao giờ chạy với
   hòa đúng bằng.** Code cũ: `if (d >= bestD) continue;` chạy TRƯỚC
   nhánh hòa, nên ứng viên thứ hai có khoảng cách bằng đúng `bestD`
   (hòa 0,1 m vs 0,1 m) bị bỏ qua trước khi kịp xét workflow — vật của
   workflow đứng sau trong mảng không bao giờ thắng hòa đúng bằng (và
   cả hòa lệch < 1 cm nhưng xa hơn best một chút). Sửa: so sánh bằng
   `gap = d − bestD` — `gap ≥ 0,01` mới bỏ (rõ ràng xa hơn); `|gap| <
   0,01` là hòa, chỉ đổi khi best không thuộc workflow mà cur thuộc;
   `gap ≤ −0,01` mới đổi vì rõ ràng gần hơn. Test §8e bắt được (1 FAIL
   → sửa code → xanh).
2. **Test §8d sai kỳ vọng về khung xác nhận** (lỗi test, không phải lỗi
   code): test ban đầu kỳ vọng khung chuyển intent → rotating phát delta
   kẹp 3° (tính cả góc vặn trong cửa sổ xác nhận). Code thật: khung xác
   nhận trả delta 0 và neo lại ψ (góc trong cửa sổ xác nhận bỏ — tránh
   xoay nhảy vì cử chỉ chuẩn bị). Sửa test theo code thật (đã ghi rõ
   trong §3.1) — đây là hành vi có chủ đích, không phải hồi quy.
   (Cùng vòng này còn 1 lỗi test nữa: `SLB` khai báo trong block §8e
   nên §8f không thấy — sửa bằng cách khai báo lại trong §8f.)

## 6. Checkpoint

- `npx tsx scripts/verify-vong30-hand-gd5.ts`: **256 PASSED, 0 FAILED**
  (148 Vòng 30a + 108 mới §8).
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0, main chunk **991.425 B** (+4.070 B so với
  Vòng 30a 987.355 B, dư 57.151 B dưới trần 1.048.576 B).
- Toàn bộ battery: **66/66 script verify exit 0** (không thêm script
  mới — §8 mở rộng script Vòng 30 có sẵn).
- Battery: **3.049 PASS, 0 FAIL, 3 SKIP** (2.941 + 108 mới; 3 SKIP là
  giới hạn KaTeX CSS tsx đã biết).

> Lưu ý đếm: battery theo phép cộng baseline đã lập (tổng trước + số
> check mới), không đếm bằng grep (định dạng output lẫn "N PASS" và
> "X/Y").

## 7. Chỉ kiểm được bằng tay thật + camera thật sau merge

- [ ] **Dấu chiều xoay** (`HAND_ROTATE_SIGN = -1`, Δyaw = +Δψ): vặn 2
  tay theo chiều kim đồng hồ (nhìn từ trên xuống) thì vật có xoay cùng
  chiều không? Nếu ngược, đổi `HAND_ROTATE_SIGN` thành `1` (1 dòng,
  không sửa kiến trúc) + cập nhật test §8b.
- [ ] **Cảm giác vặn 2 tay**: vùng chết 1° có quá nhạy / quá ì không?
  Kẹp ±3°/khung có làm xoay bị "giật cục" khi vặn nhanh không? Damp
  λ=36 có mượt như tay xoay chuột không?
- [ ] **SLB xoay + guard WF-07 trên UI thật**: xoay SLB bằng tay tới
  i = 45° → guard s2 pass ngay trên UI (số đọc trên đĩa + tia khúc xạ
  có khớp không? tia tới đi 2Δ trong thế giới có gây khó hiểu không?).
- [ ] **Xoay vật đang cầm 2 tay**: tay neo (nắm) + tay chụm dẫn hướng —
  vật có xoay đúng quanh tâm của nó không, hay bị lệch tâm vì tay neo
  giữ một đầu?
- [ ] **Đích xoay khi 2 tay chụm gần 2 vật khác nhau**: không xoay (null)
  — trên UI có rõ là "không có gì xảy ra" hay người dùng tưởng bị lag?
- [ ] **Thứ tự cầm đảo nhau**: tay 2 cầm trước, tay 1 chụm sau → xoay
  vật nào? (Đích cầm trên không lấy từ `handGrabRef` — tay nào cầm
  trước thì vật đó là đích, không phụ thuộc tay trái/phải.)
- [ ] **Xoay PRM**: PRM 20–70° — xoay tới giới hạn thì dừng đúng 20°/70°
  (kẹp trong `commitHandRotation`) hay có cảm giác "kẹt"?
- [ ] **Xoay trong lúc zoom**: 2 tay đang xòe zoom, 1 tay chụm lại giữa
  chừng → zoom dừng, xoay không bắt đầu (chỉ 1 tay chụm) — chuyển đổi
  có mượt không?

## 8. Kết thúc GĐ5

GĐ5 hoàn tất về mặt code: Vòng 29 (R10 — tay thả nối `findFreeBenchLanding`)
+ Vòng 30a (kéo rời 3 cm / gắn lại 1 cm, thí điểm WF-11) + Vòng 30b
(xoay 2 tay, ghi góc tới SLB/PRM). Lộ trình Iron Man chính GĐ1–GĐ5
hoàn tất. Còn lại sau merge: kiểm bằng tay thật + camera thật + máy
yếu thật (danh sách §7 + checklist GĐ4 doc §7), và push lên GitHub
(theo hướng đã chốt với user — code chỉ ở local run copy).
