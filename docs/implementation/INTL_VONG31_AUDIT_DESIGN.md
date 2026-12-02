# Vòng 31 — Rà soát toàn bộ hệ thống tay sau GĐ5 (thiết kế kiểm định)

- **Trạng thái:** Thiết kế (design-only) — CHƯA sửa code. Trình user chốt rồi mới triển khai.
- **Ngày:** 2026-11-27.
- **Phạm vi:** Rà soát sau khi GĐ5 hoàn tất (Vòng 29 + 30a + 30b). Bản sao chạy thử
  `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–25 + Iron Man GĐ1–GĐ5).
- **Tài liệu đã đọc:** `HAND_ROADMAP_IRONMAN.md` (§7 rủi ro + §8 kiểm định),
  `HAND_GD1_AVATAR_GRAB.md`, `HAND_GD2_DEPTH.md`, `HAND_GD3_TWO_HANDS.md`,
  `HAND_GD4_PERF.md`, `HAND_GD5_ROTATE_PULL_DESIGN.md`, `HAND_GD5_PULL_APART.md`,
  `HAND_GD5_ROTATE.md`, `INTL_VONG29_HAND_DROP_LANDING.md`. Mọi phát hiện dưới đây
  đều đối chiếu code thật (không đoán từ doc).

## 0. Hiện trạng (tự chạy trong vòng này — không sửa gì)

- Toàn bộ battery: **66/66 script verify exit 0**.
- Chunk chính `dist/assets/index-B4pdd0Wr.js` = **991.425 B** (trần 1.048.576 B,
  dư 57.151 B / 5,5% — hash không đổi so với GĐ5 nên tổng battery vẫn
  **3.049 PASS, 0 FAIL, 3 SKIP** theo phép cộng baseline đã lập).
  **Đính chính (V37):** tổng PASS tuyệt đối 3.049 **không trích dẫn nữa** theo quy tắc đếm chốt Phiên 02 — chỉ trích "66/66 script exit 0, 0 FAIL" (+ 54 check suite V31 ở doc triển khai). Số 3.049 giữ nguyên ở trên với tư cách lịch sử.
- `verify-i18n.ts`: **256 PASSED, 0 FAILED, 2 SKIP** — vi/en vẫn đồng bộ 100%.
- Hằng số GĐ1–GĐ4 còn nguyên (xem §8): cổng 2 tay 40 ms, degrade 50/100 ms,
  nấc cuối 150 ms/2 s, `shouldTryWebWorker`, One Euro β = 0.

## 1. Bảng phát hiện (xếp theo mức độ)

| # | Mức độ | Phát hiện (1 dòng) | Vị trí |
|---|--------|---------------------|--------|
| A1 | **Nghiêm trọng** | Tay không đặt được cốc/bình lên lưới → **WF-11 s1 không làm được bằng tay** (chỉ làm được bằng chuột) | `src/App.tsx` `startHandDrop` (~:2700–2900); đối chiếu `src/three-runtime/LabViewport3D.tsx:7151–7185` |
| A2 | Nên sửa | `nearest()` không loại vật trên kệ + vật ẩn → tay có thể "cầm" vật trên kệ (trái thiết kế GĐ5 §2.3) | `src/App.tsx:2537–2572` |
| A3 | Nên sửa | Xoay vật con `inside-vessel` đang cầm → yaw bị reconcile nuốt, tay ảo nhấp nháy mỗi 100 ms | `src/hand-tracking/handMath.ts` `decideRotateTarget` nhánh holding; `src/App.tsx:2087–2100` |
| A4 | Nên sửa | Buông tay trong lúc xoay → góc cuối (residual ≤ ~9°) bị vòng rơi ghi đè bằng yaw cũ; với SLB: `incidentAngleDeg` chốt giá trị mới nhưng yaw hình quay về cũ → lệch nhau | `src/App.tsx` `startHandDrop` `dropStep` (~:2867); `commitHandRotation` (:2900–2943) |
| B1 | Ghi chú | Xoay thấu kính/màn 90° vẫn pass WF-06 s3 (guard không đọc yaw) — giới hạn đã biết từ thiết kế GĐ5 §2.7 | `src/experiments/ExperimentWorkflows.ts` WF-06 s3 |
| B2 | Ghi chú | Kéo rời 3 cm: guard lật theo trạng thái gắn trong khi bầu nhiệt kế vẫn ngập nước — giới hạn đã chấp nhận | Thiết kế GĐ5 §3.2; doc `HAND_GD5_PULL_APART.md` §3 |
| B3 | Ghi chú | Tay không rót nước (không có cử chỉ pour) → WF-10 s2 không làm được hoàn toàn bằng tay | Không có cử chỉ pour trong `HandCameraPanel.tsx` / `App.tsx` |

## 2. A1 — Tay không đặt được vật lên lưới (NGHIÊM TRỌNG)

### Vị trí code

- Đường thả tay: `src/App.tsx` `startHandDrop` (~:2700–2900). Thứ tự ưu tiên lúc
  đáp hiện tại: verdict ống đong (Vòng 16) > verdict gắn lại (Vòng 30a) > R10
  free landing (Vòng 29) > hành vi cũ. **Không có verdict lưới.**
- Đường thả chuột (đối chiếu): `src/three-runtime/LabViewport3D.tsx:7151–7185`
  (`evaluateLabDockingTarget`) kiểm tra snap lưới **trước** bench fallback, qua
  hàm thuần `computeGauzeSnapTarget` (`src/three-runtime/gauzeSnap.ts:68–95`):
  archetype vật kéo thuộc `GAUZE_SNAP_VESSEL_ARCHETYPES` (BKR/FLK + đĩa sứ/ống
  đong, Vòng 23) + lưới visible + lưới không trên kệ + XZ < `GAUZE_SNAP_XZ_THRESHOLD_M`
  = 0,05 m → đáp tại `[gauzeX, GAUZE_SURFACE_Y_M = 0,093, gauzeZ]` + slot
  `'on-gauze'`.

### Hành vi hiện tại (đọc code thật)

1. Học sinh cầm cốc bằng tay, đưa lên trên lưới, buông.
2. `startHandDrop` hỏi verdict ống đong (không — cốc không phải specimen) →
   hỏi verdict gắn lại (không — trên lưới không có miệng bình/đĩa cân/móc) →
   R10 `resolveHandDropLanding`.
3. R10 thu vật cản qua `collectBenchObstacles` — GRD là instance visible trên
   bàn nên **là vật cản** (chân đế 0,096 m). Cốc trượt sang chỗ trống bên cạnh
   lưới, đáp xuống bàn (y = 0).
4. Guard WF-11 s1: đáy cốc y = 0 → **fail s1h** ("đáy cốc y ∉ [0,085, 0,100]").
   Không có cách nào bằng tay để cốc nằm trên lưới.

### Hành vi đúng

Thả cốc/bình/đĩa sứ/ống đong trong XZ < 0,05 m của tâm lưới (lưới visible,
không trên kệ) → vật đáp đúng mặt lưới y = 0,093 + dock `'on-gauze'` qua
`handlePhysicalDockInteraction` — y hệt chuột. Sau đó cơ chế follow Vòng 23/25
(kéo lưới đi → vật rơi tìm chỗ trống; xóa lưới → fail s1g) áp dụng như cũ, vì
trạng thái `'on-gauze'` đã đúng. Thả lệch > 5 cm → R10 như cũ. DST kit không
snap (không thuộc archetype list — `computeGauzeSnapTarget` đã loại).

### Vì sao nghiêm trọng

WF-11 là workflow thí điểm của cả kéo rời (Vòng 30a) lẫn đường thả tay, và s1
của nó **bắt buộc** cốc trên lưới (s1g/s1h/s1i/s1j/s1k). Một học sinh chỉ dùng
tay (không chuột) không thể hoàn thành WF-11 dù làm đúng mọi thao tác — đây là
lỗ hổng chức năng, không phải cảm giác. Chuột vẫn làm được nên không phải
blocker toàn hệ thống, nhưng là điểm nghẽn lớn nhất của tính năng tay sau GĐ5.

### Cách sửa đề xuất (1 vòng nhỏ)

- Thêm **verdict lưới** vào chuỗi đáp của `startHandDrop`, vị trí: sau verdict
  gắn lại, **trước R10** (bắt buộc trước R10 vì R10 coi GRD là vật cản).
  Thứ tự mới: **verdict ống đong > verdict gắn lại > verdict lưới > R10 >
  hành vi cũ**.
- Tái dùng `computeGauzeSnapTarget` (thuần, đã có — không viết hàm mới):
  App tự gọi trực tiếp (đã có `scene.instances` + `assetsMap` trong tay, cùng
  mẫu `resolveHandDropLanding`) với điểm đáp dự đoán = điểm buông + `releaseDrift`
  (cùng điểm gốc R10 dùng — nhất quán), hoặc hỏi viewport qua event đồng bộ
  như 2 verdict kia. Người làm chọn 1 trong 2, ghi rõ trong doc triển khai.
- Có verdict lưới → vòng lặp rơi đáp tới cao độ dock 0,093 m (cùng mẫu
  `redockDockY` của Vòng 30a) rồi gọi `handlePhysicalDockInteraction` slot
  `'on-gauze'` (nhánh `landed`, cạnh nhánh `handRedock` hiện có).
- Không đổi: `computeGauzeSnapTarget`, `findFreeBenchLanding`, guard, thứ tự
  ưu tiên cũ của 2 verdict đầu.

### Test cần thêm (script mới `scripts/verify-vong31-hand-gauze-drop.ts`)

- Thả BKR trên tâm lưới → y = 0,093 + `attachmentSlot === 'on-gauze'` + WF-11
  s1 setup chuẩn pass s1k (guard đọc fixture thật).
- Thả BKR lệch 4 cm khỏi tâm lưới → vẫn snap (ngưỡng 0,05 m); lệch 6 cm →
  không snap, R10 như cũ.
- Thả đĩa sứ + ống đong lên lưới → snap (Vòng 23 mở rộng); thả DST kit → không snap.
- Lưới trên kệ / lưới ẩn → không snap, R10 như cũ.
- Thả cốc lên lưới rồi kéo lưới đi → vật rơi tìm chỗ trống (Vòng 23/25 hồi quy).
- Hồi quy: verify-vong29 (92), verify-vong30 (256), gauze-snap (30), follow (36),
  WF-09/WF-15 guards (71) vẫn xanh.

## 3. A2 — `nearest()` cầm được vật trên kệ + vật ẩn (NÊN SỬA)

### Vị trí code

`src/App.tsx:2537–2572` — `nearest()` trong `handleHandEvent` (dùng chung cho
`grab` và `tap`). Vòng lặp `for (const inst of scene.instances)` **không lọc**
`inst.visible` và không loại `attachmentSlot === 'shelf'`.

### Hành vi hiện tại (đọc code thật)

- Vật trên kệ **có trong `scene.instances`** (App.tsx:1406–1441: kệ 2 tầng đưa
  vào `instances` với `attachmentSlot: 'shelf'`, vị trí Z = −0,45, Y = 0,138).
- Điểm tay tới được Z = −0,435, cao tới 0,35 m (mapping GĐ1) → khoảng cách 3D
  tới vật trên kệ có thể ≈ 0,02 m, trong bán kính cầm 0,20 m → **chụm gần kệ
  là cầm được vật trên kệ**.
- Sau khi cầm: nhánh `'move'` commit vị trí, nhưng reconcile nhánh kệ
  (App.tsx:1764–1791) kéo vật về đúng chỗ kệ mỗi lần reconcile → trực quan
  theo tay, logic giật về. Buông → `startHandDrop` thả vật xuống bàn nhưng
  `attachmentSlot` vẫn `'shelf'` → reconcile kéo về kệ. Toast "Đang cầm …"
  gây hiểu lầm.
- Vật ẩn (`visible === false`) cũng nằm trong `scene.instances` (nhiều chỗ
  reconcile lọc `!i.visible`, vd App.tsx:2174, 2299, 2465, 4690) → tay có thể
  "cầm" vật không nhìn thấy.
- Trái thiết kế: GĐ5 §2.3 "Vật trên kệ (`attachmentSlot === 'shelf'`) — Không
  xoay" và GĐ1 "chỉ vật trên bàn"; `decideRotateTarget` nhánh bench đã loại
  kệ/vật gắn, nhưng `nearest()` thì không.

### Hành vi đúng

Chụm gần vật trên kệ / vật ẩn → không cầm được (toast "Tay chưa chạm thiết bị
nào" như khi không có vật trong tầm). Chỉ vật visible trên bàn (kể cả vật con
đang gắn — kéo rời cần cầm được vật con) mới cầm được.

### Cách sửa đề xuất

- Thêm 1 điều kiện lọc trong `nearest()`: `if (!inst.visible) continue;` và
  `if (inst.instanceState.attachmentSlot === 'shelf') continue;` (cùng mẫu
  các filter reconcile đã dùng).
- Nhánh cầm lại vật vừa buông (`handLastReleasedRef`, :2558–2570) kiểm tra
  cùng điều kiện trước khi trả về (vật có thể đã bị đưa lên kệ bằng chuột sau
  khi buông).
- Không đổi `decideRotateTarget` (đã loại đúng).

### Test cần thêm

- Fixture có vật trên kệ trong tầm 0,02 m + vật trên bàn xa hơn → `nearest()`
  trả vật trên bàn (không trả vật kệ); chỉ có vật kệ trong tầm → null.
- Vật `visible: false` trong tầm → null.
- Hồi quy: grab/tap/re-grab < 300 ms vẫn đúng (suite tay cũ xanh).

## 4. A3 — Xoay vật con `inside-vessel` đang cầm bị reconcile nuốt (NÊN SỬA)

### Vị trí code

- `src/hand-tracking/handMath.ts` `decideRotateTarget` — nhánh **holding**
  (:1520–1530) chỉ kiểm khoảng cách 2 điểm chụm < 0,20 m quanh tâm vật cầm,
  **không kiểm `attachedToInstanceId`**; trong khi nhánh **bench** (:1536–1545)
  loại rõ vật gắn + vật trên kệ ("Vật con đang gắn … KHÔNG BAO GIỜ là đích").
- `src/App.tsx:2087–2100` — reconcile nhánh `'inside-vessel'`: vật con lấy
  vị trí XZ của cha + `rotationRad: [0, vRotY, 0]` (yaw của cha) **mỗi lần
  reconcile**.

### Hành vi hiện tại (đọc code thật)

1. Tay 1 cầm nhiệt kế đang cắm trong cốc (pull-intent hoặc attached), tay 2
   chụm vào → cả 2 điểm chụm trong 0,20 m của tâm nhiệt kế → `decideRotateTarget`
   trả nhiệt kế làm đích xoay.
2. Panel phát `'rotate'` mỗi khung; viewport damp `rotation.y` của nhiệt kế
   theo delta (trực quan xoay).
3. App commit yaw 100 ms/lần qua `commitHandRotation` →
   `handleUpdateInstanceTransform` → reconcile ghi đè `rotationRad` của nhiệt
   kế về yaw của cốc → **góc xoay không bao giờ chốt**.
4. Kết quả: nhiệt kế nhấp nháy (xoay trực quan rồi snap về) suốt phiên xoay.
   Guard không bị ảnh hưởng (không guard nào đọc yaw vật con) — chỉ lỗi trực
   quan + phiên xoay vô ích.

### Hành vi đúng

Cầm vật con đang gắn + chụm tay 2 → **không bắt đầu xoay** (tracker về idle,
không phát `'rotate'`). Xoay cốc (vật cha) thì nhiệt kế xoay theo qua
reconcile — đã đúng từ Vòng 30b (R3). Lưu ý: chỉ slot `'inside-vessel'` bị
nuốt yaw; `balance-pan` / `caliper-jaws` / `dynamometer-hook` reconcile chỉ
ghi đè `positionM` (App.tsx:1997–2031, 2033–2075, 2102–2125), không chạm
`rotationRad` → xoay cốc trên cân / vật kẹp / quả nặng vẫn chốt yaw bình
thường, không cần loại.

### Cách sửa đề xuất

- Nhánh holding của `decideRotateTarget`: trả `null` khi
  `held.attachedToInstanceId !== null && held.attachmentSlot === 'inside-vessel'`
  (ghi chú rõ vì sao chỉ loại slot này — 3 slot kia giữ yaw riêng).
- Không đổi reconcile, không đổi panel (panel chỉ gửi delta; App quyết đích).

### Test cần thêm

- Cầm THM đang gắn trong BKR + 2 điểm chụm trong 0,20 m → `decideRotateTarget`
  trả null (mới); cầm BKR trên cân + 2 điểm chụm → trả BKR (hồi quy — yaw
  chốt được); cầm THM đã tách (attached null) → trả THM.
- Hồi quy: verify-vong30 §8 (108 check xoay) vẫn xanh.

## 5. A4 — Buông trong lúc xoay mất góc cuối, SLB lệch yaw/góc tới (NÊN SỬA)

### Vị trí code

- `src/App.tsx` `startHandDrop` — `dropStep` ghi vị trí mỗi khung bằng
  `handleUpdateInstanceTransform(instanceId, [dropX, y, dropZ], inst.transform.rotationRad)`
  (~:2867), trong đó `inst` là **snapshot đã capture lúc bắt đầu rơi**
  (`const inst = scene.instances.find(...)` ở đầu `startHandDrop`).
- `src/App.tsx` `commitHandRotation` (:2900–2943) — ghi yaw qua
  `handleUpdateInstanceTransform` + ghi `incidentAngleDeg` (SLB/PRM) qua
  `setScene` riêng.

### Hành vi hiện tại (đọc code thật)

1. Đang xoay vật cầm, tay dẫn mở ra → panel phát `'release'` (intent machine,
   xác nhận buông 100 ms) và `'rotate-end'` (tracker xoay, cửa sổ kết thúc
   100 ms) — cùng tick hoặc lệch nhau ≤ 1 tick, và panel luôn phát
   `'rotate-end'` trước `'release'` trong cùng tick (nhánh xoay :706 chạy
   trước `deliver()` :737+; null-frame :488–497 trước :545).
2. Nhưng `handleHandEvent` là `useCallback` đóng trên `scene` của lần render
   gần nhất: `setScene` trong `commitHandRotation` là cập nhật **bất đồng bộ**
   (React batch) — khi `'release'` được xử lý ngay sau `'rotate-end'` trong
   cùng tick, `scene.instances` trong closure vẫn là bản **trước** commit cuối.
   `startHandDrop` capture `inst.transform.rotationRad` cũ.
3. `dropStep` ghi đè `rotationRad` bằng giá trị đã capture mỗi khung → **góc
   cuối từ `'rotate-end'` (residual kể từ commit thưa 100 ms trước đó, tối đa
   ~9° ở 30 fps) bị mất**; vật đáp xuống với yaw lúc buông.
4. Với SLB/PRM: `incidentAngleDeg` được ghi qua `setScene` riêng (functional
   update — vẫn áp dụng được) nên **góc tới chốt giá trị mới, nhưng yaw hình
   quay về cũ → hai số lệch nhau tối đa ~9°**. Panel hiện i = 45° trong khi
   hình SLB xoay 36° — mâu thuẫn trực quan, guard WF-07 đọc `incidentAngleDeg`
   nên vẫn pass đúng (không sai giả), nhưng hình/số không khớp.

### Hành vi đúng

Vật đáp xuống với đúng yaw đã tích lũy tới lúc kết thúc xoay; với SLB/PRM,
yaw hình và `incidentAngleDeg` khớp nhau (cùng một ΣΔyaw).

### Cách sửa đề xuất

- `dropStep` đọc `rotationRad` từ **ref live** (vd `sceneRef` giữ `instances`
  mới nhất — cùng mẫu `handCylinderVerdictRef`/`handlePhysicalDockInteractionRef`
  đã dùng trong file) thay vì `inst` đã capture; hoặc `startHandDrop` nhận
  `rotationRad` qua getter. Chỉ đổi nguồn đọc yaw trong vòng rơi, không đổi
  luật rơi/quán tính/R10.
- Phương án thay thế (nếu ref live phức tạp): `'rotate-end'` commit xong thì
  `startHandDrop` (nếu đang rơi cùng vật) cập nhật lại `inst.transform`
  — phức tạp hơn, không khuyến nghị.

### Test cần thêm

- Xoay SLB tích lũy 30° rồi buông trong cửa sổ kết thúc xoay → yaw chốt
  30° (±1°) **và** `incidentAngleDeg` = i_bắt_đầu + 30° (khớp nhau, không lệch).
- Hồi quy: rơi thường (không xoay) yaw không đổi; verify-vong29 (92) +
  verify-vong30 (256) xanh.

## 6. Ghi chú (không đưa vào Vòng 31)

### B1 — WF-06: xoay thấu kính/màn không đổi guard

Guard WF-06 s3 chỉ đọc `objectDistanceDCm` / `focalLengthCm` /
`screenDistanceCm` theo vị trí — xoay thấu kính 90° vẫn pass. Đây là giới hạn
đã biết từ thiết kế GĐ5 §2.7 ("cần mô hình quang học nghiêng — ngoài phạm vi
phase cử chỉ"). Sửa đúng cần mô hình tia qua thấu kính nghiêng — backlog dài
hạn, không phải vòng tay.

### B2 — Kéo rời 3 cm lật guard khi bầu nhiệt kế vẫn ngập nước

Cốc cao ~9,5 cm; ở 3 cm bầu nhiệt kế có thể vẫn ngập. Guard lật theo **trạng
thái gắn (ý định lấy ra)**, không theo vị trí bầu — đã chấp nhận trong thiết kế
GĐ5 §3.2 và doc `HAND_GD5_PULL_APART.md` §3 (phương án chính xác — tách khi
bầu vượt miệng bình — chỉ làm nếu giáo viên yêu cầu). Không sửa trong Vòng 31.

### B3 — Tay không rót nước

Không có cử chỉ pour cho tay (chuột rót qua slot `'pour-liquid'`). WF-10 s2
(đong 90 ml): ống ban đầu 50 ml, cần rót từ cốc 2 lần × 20 ml; vòi bình cấp
+25 ml/lần sẽ vượt (75 ml rồi 100 ml > 92 ml) nên dock vòi cho tay cũng không
giải quyết được s2. Cần thiết kế cử chỉ rót riêng — backlog, không phải Vòng 31.

## 7. Đã kiểm và KHÔNG phải bug (ghi để khỏi làm lại)

- **Xoay vs zoom vs cầm 2 tay:** pose loại trừ nhau (zoom = 2 tay xòe, xoay =
  2 tay chụm, cầm 2 tay = 1 nắm + 1 chụm) — đọc code panel :648–710 + test
  §8h. Chuyển đổi giữa chừng: 1 tay đổi pose → tracker cũ về idle, tracker
  mới cần xác nhận đủ 100 ms (xoay) / 200 ms (zoom) — không nhảy trạng thái.
- **Mất tay giữa lúc xoay/kéo:** `'rotate-end'` phát **trước** `'tracking-lost'`
  trong cùng tick (null-frame panel :488–497 trước :545; live-frame :706 trước
  `deliver()`; cleanup unmount :950–953 trước :969) → App commit góc cuối
  trước khi buông nhẹ. Thứ tự đúng.
- **Cổng 2 tay tắt giữa lúc xoay:** `bothPinching && st.twoHandsOn` → false →
  cửa sổ kết thúc 100 ms → `'rotate-end'` sạch, tracker không kẹt.
- **Buông trong lúc pull-intent:** nhánh `'release'`/`'place'`/`'tracking-lost'`
  đánh giá kéo rời tại điểm tay cuối (App.tsx:3037–3048, :3071, :3088) — lấp
  khoảng trống throttle 100 ms. Vật còn gắn thì ở yên, không rơi.
- **2 tay chụm 2 vật khác nhau khi xoay:** holding → 1 điểm xa > 0,20 m → null;
  bench → trung điểm không có vật trong 0,20 m → null. Không xoay, không cầm
  mới (`'grab'` bị chặn khi `rotate.current !== 'idle'`, panel :737).
- **Kéo rời trong lúc xoay:** `pullAnchor` cố định theo điểm tay, không phụ
  thuộc yaw → không xung đột (trừ A3: xoay chính vật con đang gắn).
- **Zoom trong lúc xoay:** pose loại trừ (xem trên); đang cầm thì zoom đã bị
  chặn từ GĐ3 (`st.holding` → `zoom.reset()`, panel :652).
- **Đường tay không tạo trạng thái "đúng giả"/"sai giả" cho guard:** 
  `commitHandRotation` ghi `incidentAngleDeg` là thao tác thật (guard WF-07
  đọc đúng — xoay SLB tới 45° bằng tay cũng phải đủ điều kiện như xoay bằng
  slider); kéo rời chỉ đổi attachment (guard đọc đúng); mọi verdict lúc đáp
  đều qua `handlePhysicalDockInteraction` như chuột; `tap` không ghi state;
  `'place'`/`'tracking-lost'` đi qua `startHandDrop` đủ verdicts.
  `CYLINDER_DROP_HEAVY`: `startHandDrop` dispatch `'openlab:cylinder-drop-check'`
  trước khi tính verdicts, chỉ khi có `referenceMass` thật (không fallback
  66,25 g bịa — Vòng 16 §1 (1c)).
- **Thứ tự ưu tiên lúc đáp đúng trong code:** `if (!handVerdict)` cho redock,
  `if (!handVerdict && !handRedock)` cho R10 (App.tsx ~:2745–2765) — verdict
  ống đong > verdict gắn lại > R10 > hành vi cũ, đúng thiết kế GĐ5 §3.5.
  Vật rơi sau tránh chỗ đáp mới của vật rơi trước (instances tại lúc buông —
  vị trí logic đã chốt, không dùng vị trí hoạt ảnh).

## 8. Hồi quy chéo GĐ1–GĐ4 sau Vòng 29/30 (đã kiểm bằng grep + chạy script)

| Mục GĐ1–GĐ4 | Trạng thái sau Vòng 29/30 |
|---|---|
| Ngưỡng degrade 50/100 ms (`HAND_DROP_FRAME_MEDIAN_MS`, `HAND_DEGRADE_MEDIAN_MS`, handMath.ts:209–211) | Còn nguyên, không đổi |
| Cổng 2 tay 40 ms/5 s (`HAND_TWO_HANDS_GATE_MEDIAN_MS`, handMath.ts:941) | Còn nguyên, không đổi |
| Nấc cuối 150 ms/2 s (`HAND_ULTRA_DEGRADE_MEDIAN_MS/SUSTAIN_MS`, handMath.ts:1255–1257) | Còn nguyên, không đổi |
| `shouldTryWebWorker` (handPerf.ts:46) | Còn nguyên, không đổi |
| One Euro β = 0 (handMath.ts:111) | Còn nguyên, không đổi |
| i18n vi/en | `verify-i18n.ts` 256 PASSED, 0 FAILED, 2 SKIP |
| Chunk chính | 991.425 B, dư 57.151 B dưới trần 1.048.576 B |
| Battery | 66/66 script exit 0 (tự chạy trong vòng này) |

## 9. Điểm mở GĐ1–GĐ4 — cái nào Vòng 29/30 đã giải quyết, cái nào còn mở

### Đã giải quyết bởi Vòng 29/30 (không làm lại)

- R10 — tay thả nối `findFreeBenchLanding` (Vòng 29).
- Kéo rời 3 cm / gắn lại 1 cm + verdict gắn lại (Vòng 30a).
- Xoay 2 tay + ghi góc tới SLB/PRM (Vòng 30b).
- WF-01: reconcile cân dùng attachment, không dùng vị trí (xác minh Vòng 30a §5).
- WF-09: tách vật mẫu → fail s3a trước khi đọc tràn; nước đã tràn ở lại cốc hứng.
- Verdict dock tay = chuột (0,105 / 0,165 / 0,105 m + kẹp khẩu độ 32/26 mm).
- R3: reconcile xoay offset vật con theo yaw cha (inside-vessel / balance-pan /
  caliper-jaws — xác minh Vòng 30b §4).

### Còn mở, làm được ở local (chính là A1–A4 ở §2–§5)

- A1 (verdict lưới), A2 (`nearest()` lọc kệ/ẩn), A3 (xoay vật con đang gắn),
  A4 (yaw cuối bị vòng rơi ghi đè).

### Còn mở, chỉ kiểm được bằng tay thật / máy thật sau merge (không đưa vào Vòng 31)

- Dấu Z tay ảo (landmark z → −z bàn); dấu `n_z` pháp tuyến lòng bàn tay (luật
  đóng băng chỉ dùng `|n_z|` nên hành vi không bị ảnh hưởng).
- Hằng số mapping chưa hiệu chỉnh bằng tay thật: hệ số log 0,63; vùng chết
  0,05; nhảy cỡ 25%; `|n_z| ≥ 0,5`; dải tỉ lệ [0,4, 2,5]; ổn định hiệu chuẩn
  5%; 3 khung mở lại Z.
- Dấu chiều xoay `HAND_ROTATE_SIGN = -1` (nếu ngược chỉ đổi 1 hằng số).
- Hiệu chuẩn tay 2 dùng chung `s_ref` của tay 1 (chưa đo độ lệch Z giữa 2 tay).
- Cổng 2 tay 40 ms/5 s; cảm giác zoom/kéo/xoay; β One Euro chưa tune.
- Web Worker inference: cổng `shouldTryWebWorker` cần số đo máy thật (render
  < 30 fps VÀ inference > 100 ms VÀ trễ > 250 ms cùng lúc) — chưa có máy đo.
- Đo máy trường yếu thật (checklist GĐ4 §7): inference trung vị, FPS render,
  trễ tay→vật, nấc degrade nào kích hoạt, tracking ≥ 90%/75%.

## 10. Tài liệu / GOAL / space đã lỗi thời sau GĐ5 (liệt kê để parent cập nhật, không sửa ở đây)

- `GOAL.md` (workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md):
  dòng 13 vẫn ghi "Vòng 1–16 … tổng 2.041 test xanh, chunk chính 968.197 B" →
  nay là **Vòng 1–30 + GĐ1–GĐ5, 3.049 PASS, chunk 991.425 B, 66/66 script**;
  mục "Còn chờ" vẫn ghi đẩy Vòng 6–16 — nay phạm vi chưa đẩy là Vòng 6–30 +
  GĐ1–GĐ5 (hướng vẫn là tạm dừng theo lựa chọn của user).
  **Đính chính (V37):** tổng PASS tuyệt đối 3.049 ở dòng trên **không trích dẫn
  nữa** theo quy tắc đếm chốt Phiên 02 (chỉ trích "66/66 script exit 0, 0 FAIL");
  trạng thái GOAL.md hiện hành xem doc V37 (`INTL_VONG37_DOC.md` §3) — GOAL.md
  đã cập nhật tới Vòng 36 ở V37.
- Space "Quản lý dự án OpenLab 3D" (slug `quan-ly-du-an-openlab-3d`): C-20 vẫn
  ở trạng thái `doing` (rubric đã duyệt xong ở Vòng 24 — chưa cập nhật); không
  có mục nào cho Iron Man GĐ1–GĐ5 (space chỉ có GĐ0 + C-01..C-25).
- `docs/implementation/HAND_ROADMAP_IRONMAN.md`: §5 "GĐ5 — Xoay vật 2 tay + kéo
  rời bộ phận (phase sau)" + "(chưa thiết kế chi tiết — chỉ khung)" → nay đã có
  thiết kế (`HAND_GD5_ROTATE_PULL_DESIGN.md`) + implement xong (Vòng 29/30);
  dòng 191 G8 "GĐ5 — chưa làm ở GĐ1–GĐ3" → nay đã làm; §7 R10 → đã xong Vòng 29;
  §8 checklist GĐ5 → đã xong (`verify-vong30-hand-gd5.ts` 256 PASS).
- PDF lộ trình chuẩn quốc tế v2 (26/11): §7 HAND-00..03 vẫn ở dạng kế hoạch —
  nay GĐ1–GĐ5 đã implement; cần bản v3 nếu muốn cập nhật (không thuộc Vòng 31).

## 11. Đề xuất Vòng 31 + dự phòng Vòng 32–34

### Vòng 31 (đề xuất — 1 mục duy nhất)

**A1 — Verdict lưới cho đường thả tay.** Vì: (a) tác động sư phạm lớn nhất —
mở khóa cả workflow WF-11 cho người chỉ dùng tay; (b) phạm vi nhỏ nhất —
tái dùng hàm thuần `computeGauzeSnapTarget` đã có, chỉ thêm 1 nhánh verdict
vào `startHandDrop` + test; (c) không chạm guard/solver/GUM/trọng lực; (d)
không có rủi ro hồi quy chéo (chuỗi đáp đã có sẵn 2 verdict cùng mẫu).
Script mới: `scripts/verify-vong31-hand-gauze-drop.ts`.
Doc triển khai: `docs/implementation/INTL_VONG31_HAND_GAUZE_DROP.md`.

### Dự phòng

- **Vòng 32 — A2** (`nearest()` lọc vật trên kệ + vật ẩn): 1 điều kiện lọc +
  test. Nhỏ, độc lập với Vòng 31.
- **Vòng 33 — A3** (không xoay vật con `inside-vessel` đang cầm): 1 điều kiện
  trong `decideRotateTarget` nhánh holding + test. Độc lập với Vòng 31/32.
- **Vòng 34 — A4** (vòng rơi đọc yaw từ ref live): đổi nguồn đọc `rotationRad`
  trong `dropStep` + test SLB khớp yaw/góc tới. Độc lập, nhưng nên làm sau A3
  (cùng vùng xoay).
- **Backlog dài hạn (không phải vòng tay):** B1 (mô hình quang học thấu kính
  nghiêng cho WF-06), B2 (tách nhiệt kế khi bầu vượt miệng bình — chỉ khi giáo
  viên yêu cầu), B3 (thiết kế cử chỉ rót nước cho tay).

## 12. Chỉ kiểm được bằng tay thật / máy thật sau merge (không đưa vào Vòng 31)

- Dấu chiều xoay, dấu Z tay ảo, dấu `n_z` (xem §9).
- Cảm giác: kéo 3 cm / gắn lại 1 cm, vặn 2 tay, trượt lúc đáp, đặt cốc lên lưới
  bằng tay (sau khi có Vòng 31), vật đáp cạnh đèn + modal Socrates.
- Đo máy yếu thật + cổng Web Worker + β One Euro (xem §9).
