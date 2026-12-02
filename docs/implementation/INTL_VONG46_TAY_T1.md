# Vòng 46 — Vòng tay T1: full-frame bàn + kệ, cam ngay khi chụm, phản hồi mép khung

Ngày: 2026-11-28. Phạm vi đóng băng: Hội đồng Phiên 14 §2.3. Trạng thái: **đã triển
khai + kiểm định ở local** (chưa push). Script: `scripts/verify-vong46-tay-t1.ts`.

## §0. Vấn đề

Phản hồi tay thật đầu tiên của user (2026-11-28 ~05:26, bản build V43 trên máy
user): (1) tay ảo không di chuyển được khắp bàn; (2) cầm nắm + di chuyển vật
gặp khó; (3) chụm chưa thấy cam; (4) không phóng to được bằng 2 tay (V48);
(5) không xoay không gian mô phỏng khi xoay tay (V49). V46 sửa 3 điểm đầu +
phản hồi mép khung. Động lực hội đồng: UD-14-S-4 (nghiêm trọng mới, Phiên 14)
— tay ảo không tới khắp bàn + cầm nắm khó → học sinh không làm được thí
nghiệm bằng tay (chuột vẫn làm được nên bài học không tắc hẳn).

Nguyên nhân gốc (đã xác minh trước khi sửa):

- Clamp tay hẹp hơn bàn thật: `BENCH_LIMIT_X_M` = 1,15 m trong khi nửa rộng
  bàn = 1,20 m; `BENCH_LIMIT_Z_M` = 0,435 m trong khi nửa sâu bàn = 0,4875 m
  (`benchMath.ts:29–33` / `:41`). Kệ ở Z = −0,450 m nằm NGOÀI clamp Z.
  Mapping X 1:1 đã full-frame từ trước (handMath.ts:170–171 cũ) — chỉ clamp
  chặn tay lại.
- Vật trên kệ bị loại khỏi đích cầm tay: `findNearestHandTarget` bỏ qua mọi
  vật `attachmentSlot === 'shelf'` (handSession.ts:302 cũ), và reconcile kệ
  (App.tsx:1733) kéo vật có slot 'shelf' về kệ mỗi lần render — tay có cầm
  được thì vật cũng bị giật về.
- Tay ảo chỉ đổi cam khi đã cầm được vật; chụm trượt không có tín hiệu màu
  nào. Khi tay ra khỏi khung camera, panel chỉ đổi status chữ ở thẻ phụ,
  viewport (nơi học sinh nhìn) im lặng — tay ảo chỉ mờ dần rồi biến mất.
- Vươn tới kệ = xa camera, tay nhỏ lại, dễ rơi vào vùng không tin cậy
  s/sRef < 0,4 → Z đóng băng đúng lúc cần Z nhất (KT-14-S-12).

## §1. Code theo từng mục

### Mục 1 — Full-frame: nới clamp tay theo hình học bàn + kệ

**Quyết định thiết kế (lệch khỏi chữ đặc tả, xem §5.1): không sửa
`BENCH_LIMIT_*`.** Hai hằng này là giới hạn TÂM VẬT dùng chung, bị khóa bởi
script Vòng 9 (`verify-vong9-bench-clamp.ts:47–50`: tâm tối đa 1,15/0,435)
và script Vòng 29 (`verify-vong29-hand-drop-landing.ts:621–622`: kẹp Z
`depthFromHandSize` ở ±0,435). Sửa chúng sẽ phá 2 khóa và nới cả vật (vật
được đặt sát mép, mép bbox vượt mép bàn). Thay vào đó, tách giới hạn TAY
riêng trong `benchMath.ts:45–61`:

- `HAND_LIMIT_X_M = BENCH_HALF_WIDTH_M` (1,20 m), `HAND_LIMIT_Z_M =
  BENCH_HALF_DEPTH_M` (0,4875 m) — tay (con trỏ, không có bbox) được tới
  đúng mép bàn.
- `SHELF_Z_M = -0.45`, `SHELF_Y_M = 0.138` — mặt phẳng kệ, khớp
  App.tsx:1732 (comment) / :1370.
- `BENCH_LIMIT_*` giữ nguyên cho tâm vật; `clampToBench` không đổi.

`handMath.ts`:

- `benchPointFromHand` (:416–436): X kẹp ở ±`HAND_LIMIT_X_M`; Z tính từ
  `depthFromHandSize` (nay kẹp ở ±`HAND_LIMIT_Z_M`, :350) rồi qua nhánh
  dính kệ: nếu độ sâu THÔ zDepth ≤ −0,44 (`SHELF_SNAP_Z_M`) và cao trong
  dải kệ [0,05, 0,25] m thì z = −0,450 m; ngoài vùng kệ thì `freezeZ ?
  currentZ : zDepth` như GĐ2.
- Không đổi mapping 1:1, không đổi hiệu chuẩn 1 chạm.
- `landmarkToBench` (:170–171 cũ, deprecated) giữ nguyên, không dùng.

### Mục 2 — Cầm vật trên kệ, cả 2 chiều

**Lựa chọn (theo đặc tả cho tự quyết): loại CÓ ĐIỀU KIỆN theo vùng kệ,
không bỏ hẳn.** Bỏ hẳn sẽ cho tay ở mặt bàn dưới kệ cầm vật trên kệ: tay ở
(Z −0,30, cao 0,05) cách vật trên kệ (Z −0,45, cao 0,138) khoảng
dz 0,15 + dy (0,138−0,05)×0,5 = 0,044 → d ≈ 0,156 m < `bestD` 0,2 m —
cầm được vật mà tay chưa hề lên kệ, sai vật lý. Điều kiện vùng kệ giữ đúng
nghĩa "tay phải thực sự ở trên kệ mới chạm được vật trên kệ".

`handSession.ts`:

- `findNearestHandTarget` (:319–325): tính `inShelfZone` từ điểm tay; vật
  slot 'shelf' chỉ bị loại khi tay KHÔNG ở vùng kệ — áp dụng cả nhánh
  chính lẫn nhánh cầm lại < 300 ms.
- Chiều 1 — lấy vật khỏi kệ: nhánh 'grab' (:643–651) phát `commit-slot
  'bench'` NGAY LÚC CẦM, là effect đầu tiên, trước mọi commit-position.
  Lý do: reconcile (App.tsx:1733) kéo vật slot 'shelf' về kệ mỗi lần
  render; nếu không lật slot lúc cầm, tay không kéo vật ra khỏi kệ được.
  Cùng mẫu "lấy từ kệ xuống bàn" của chuột (App.tsx:1192–1225).
  displayScale về 1:1 nhờ khối scale-restore của reconcile (App.tsx:1758).
- Chiều 2 — đặt vật lên kệ: `createHandDropSession` (:499–502, :521, :538)
  tính `shelfLanding` (không verdict nào + `isShelfZone(point)`); vòng rơi
  này có `dockY = SHELF_Y_M` (0,138 m), KHÔNG chạy R10 (chỗ đáp bàn trống).
  `stepHandDrop`: tick đầu tiên, lật V33 được giữ bằng `!drop.shelfLanding`
  (:1061–1069) — phân biệt 2 nghĩa của tên `shelfLanding` (xem §1 ghi chú
  trong code); tick landed dùng `[curX, SHELF_Y_M, SHELF_Z_M]` (:1075) và
  phát `commit-slot 'shelf'` (:1141). Buông thấp trong vùng kệ (cao < 0,138)
  thì đáp ngay, vật "nâng" tối đa 8,8 cm lên mặt kệ — cùng bậc với snap
  lưới (gauze snap), chấp nhận được.
- `HandSessionDrop` thêm trường `shelfLanding: boolean` (:140, kèm comment
  4 dòng); effect union `commit-slot` và `applySlotPatch` nới slot thành
  `'bench' | 'shelf'` (:230, :277).
- `App.tsx`: `commitHandSlot` (:2561) nới tham số thành `(instanceId:
  string, slot: 'bench' | 'shelf')` — SỬA 1 DÒNG TẠI CHỖ, net 0 dòng
  trước :2784. Địa chỉ chuẩn sau sửa: `case 'commit-slot'` vẫn :2709,
  reconcile `if` vẫn :1733 (đã kiểm tra bằng grep sau sửa).

### Mục 3 — Cam ngay khi chụm

**Lựa chọn (theo đặc tả cho tự quyết): cam NHẠT cho chụm-trượt, không
thêm hint chữ mới.** Lý do: tín hiệu nằm ngay trên tay ảo, nơi học sinh
đang nhìn; không tốn thêm key i18n; toast chụm-trượt có sẵn trong reducer
("Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi chụm lại")
đã là tín hiệu chữ thứ hai, phân biệt rõ với cam đặc khi cầm được.

- `handMath.ts:398–402` — hàm thuần `handAvatarColorHex(grabbing,
  pinching)`: cầm được → cam đặc 0xf59e0b (amber-500); chụm mà chưa cầm →
  cam nhạt 0xfcd34d (amber-300); chưa chụm chưa cầm → xanh 0x38bdf8.
  Cầm thắng chụm (cầm + chụm = cam đặc).
- `HandCameraPanel.tsx:104–115` — `HandCursorDetail` thêm
  `pinching`/`pinching2`; cả 3 điểm dispatch `openlab:hand-cursor` đều gán
  (chính: `poseA === 'pinch'` / `poseB === 'pinch'`; mất khung + unmount:
  false).
- `LabViewport3D.tsx` — `handCursorRef` thêm `pinching`/`pinching2` vào
  kiểu (:2413/:2419) + khởi tạo false (:2432/:2437) + listener (:10212/
  :10219/:10227); 2 điểm tô màu dùng `handAvatarColorHex(hc.grabbing,
  hc.pinching)` (:6376) và `(hc.grabbing2, hc.pinching2)` (:6430).
- Luật màu cập nhật ở `HAND_ROADMAP_IRONMAN.md:37` (cam = "đang chụm hoặc
  đang cầm" + phân biệt nhạt/đặc) và :357 (câu GĐ1 "màu cam lúc đang cầm" →
  "màu cam lúc đang chụm hoặc đang cầm" — sửa kèm cho nhất quán, cùng luật
  màu, xem §5.4).

### Mục 4 — Phản hồi mép khung / ra khỏi khung

Trạng thái trước V46: tay ra khỏi khung khi không cầm → panel status thành
`handNoHand` ("Không thấy tay — đưa tay vào khung camera"); khi đang cầm →
`handLost` ("Mất dấu tay — đã đặt vật xuống"); viewport chỉ cho tay ảo mờ
dần (opacity damped về 0). Panel đã có chữ, nhưng viewport — nơi học sinh
nhìn — không có gì.

- `handMath.ts:381–391` — hàm thuần `isHandNearFrameEdge(lm9)`: landmark 9
  trong 10% bất kỳ mép ảnh nào (`HAND_FRAME_EDGE_MARGIN = 0.1`, biên chặt
  `< 0.1`, đúng 0,10 không tính là mép).
- `HandCameraPanel.tsx`:
  - State mới `frameEdge`/`frameOut` + ref tương ứng; `stateRef` thêm
    `lastHandSeenMs: 0`, `handSeenBefore: false`, `outToastShown: false`.
  - Nhánh có khung: ghi `lastHandSeenMs`/`handSeenBefore`, reset
    `outToastShown` + `frameOut` khi tay quay lại, tính cảnh báo mép
    (`isHandNearFrameEdge(lm9A) || isHandNearFrameEdge(lm9B)`, chỉ đổi
    state khi giá trị đổi).
  - Nhánh mất khung: nếu `handSeenBefore && nowMs - lastHandSeenMs >
    500` ms → status = key mới `layout.handOutOfFrame`, phát 1 toast qua
    kênh `openlab:toast` có sẵn (tone 'warning', cùng key), viền video đỏ;
    ngược lại (chưa từng thấy tay trong phiên) giữ `handNoHand` như cũ.
    Ngưỡng 500 ms: tránh nhấp nháy 1 khung của MediaPipe (grace mất dấu
    của intent machine là 300 ms; tay ảo mờ dần mất ~500 ms nên toast rơi
    đúng lúc tay vừa mờ hẳn). Toast 1 lần mỗi đợt ra khỏi khung
    (`outToastShown`, reset khi tay quay lại).
  - Container video (chính + thu nhỏ) thêm class viền có điều kiện: đỏ
    khi ra khỏi khung, amber khi gần mép.
- i18n: key mới `layout.handOutOfFrame` — vi "Tay bạn đã ra khỏi khung
  camera — đưa tay vào lại" (vi.ts:297), en "Your hand has left the camera
  frame — bring it back in" (en.ts:291). **Đếm i18n giữ 260/0/1** — con số
  260 là số CHECK trong `verify-i18n.ts`, không phải số key; thêm 1 key
  không thêm check mới (key được bao bởi check đồng bộ vi/en chung :113,
  placeholder :126, và "mọi khóa t() trong code đều có trong vi+en" :170).
  Xem §5.2.

### Mục 5 — Rà lại luật tin cậy độ sâu cho vùng kệ

`DepthTrustTracker` (handMath.ts:850–900) đóng băng Z khi: nhảy cỡ > 25%,
|pháp tuyến lòng bàn tay z| < 0,5, tay ngoài khung, `s/sRef` ngoài
[0,4, 2,5], hoặc s/sRef không hợp lệ; mở lại sau 3 khung tốt liên tiếp.
Rà soát cho vùng kệ:

- Sàn tỷ lệ 0,4 ↔ z = ln(0,4)×0,63 ≈ −0,577 m, SÂU HƠN cả mép bàn
  −0,4875 m — với hiệu chuẩn ở giữa bàn, sàn không bao giờ kẹp trước khi
  tay chạm mép bàn. Vươn tới kệ ở s/sRef ≈ 0,49 → z ≈ −0,449, vẫn trong
  vùng tin cậy.
- Nhưng nếu sRef hiệu chuẩn lúc tay GẦN (tay nhỏ lại nhiều khi vươn xa),
  vươn tới kệ có thể cho s/sRef < 0,4 → đóng băng đúng lúc cần Z nhất —
  đúng như KT-14-S-12 cảnh báo.
- **Cách sửa: không chỉnh ngưỡng nào.** Nhánh dính kệ trong
  `benchPointFromHand` chạy trên độ sâu THÔ (chưa qua đóng băng): nếu độ
  sâu thô nói tay đã ở mặt phẳng kệ và cao trong dải kệ thì Z dính vào
  −0,450 m BẤT CHẤP `freezeZ`, vì kệ là mặt phẳng ĐÃ BIẾT (không cần ước
  lượng độ sâu); X/cao lấy từ tọa độ ảnh, vốn tin cậy. Ngoài vùng kệ,
  `freezeZ` giữ Z như GĐ2.
- Khóa bằng test: `HAND_DEPTH_RATIO_MIN` 0,4 / `MAX` 2,5 /
  `HAND_DEPTH_JUMP_MAX` 0,25 / `HAND_DEPTH_RESTABLE_FRAMES` 3 đều assert
  giữ nguyên giá trị trong script V46 §5.

## §2. Bảng đếm dòng chạm

Cách đếm: dòng thêm + dòng sửa tại chỗ (kể cả sửa trong-câu 0 dòng mới),
theo quy ước doc V39 §2. Script mới tính riêng. GOAL/roadmap tính riêng.

| File | Dòng chạm | Nội dung |
| --- | --- | --- |
| `src/three-runtime/benchMath.ts` | 17 thêm | Comment giới hạn tay (8) + `HAND_LIMIT_*` (2) + comment kệ (5) + `SHELF_*` (2) |
| `src/hand-tracking/handMath.ts` | ~54 | Header (2 sửa) + import (1 comment + 4 dòng) + re-export (1 sửa) + `depthFromHandSize` (2 comment + 1 sửa) + khối hằng/hàm mới kệ–mép–màu (~34) + `benchPointFromHand` (3 comment + 7 dòng Z) + comment `BenchPoint` (2 sửa) |
| `src/hand-tracking/handSession.ts` | ~42 | Import (3) + union `commit-slot` (1 sửa) + `applySlotPatch` (1 sửa) + trường `shelfLanding` + comment (5) + `findNearestHandTarget` (4) + `createHandDropSession` (6) + nhánh grab (10) + `stepHandDrop` (12) |
| `src/App.tsx` | 1 sửa | `commitHandSlot` nới slot, tại chỗ, net 0 dòng |
| `src/components/hand-tracking/HandCameraPanel.tsx` | ~41 | Interface (4) + import (1 sửa) + `stateRef` (3) + state/ref mép khung (4) + dispatch pinching 3 điểm (6) + nhánh có khung (11) + nhánh mất khung (10) + viền video 2 điểm (2) |
| `src/three-runtime/LabViewport3D.tsx` | ~15 | Import (1 sửa) + kiểu ref (4) + khởi tạo (2) + listener (4) + 2 điểm tô màu (4) |
| `src/i18n/vi.ts` + `en.ts` | 2 + 2 | Key `layout.handOutOfFrame` mỗi file |
| `scripts/verify-vong29-hand-drop-landing.ts` | 8 | Import `HAND_LIMIT_Z_M` (thay `BENCH_LIMIT_Z_M`, 2) + 2 check Z + comment (4) + khóa chuỗi R10 (2, §5.7) |
| `scripts/verify-vong30-hand-gd5.ts` | 2 | Khóa chuỗi R10 (1) + khóa kẹp Z 0,435 → 0,4875 (1, §5.7) |
| `scripts/verify-vong31-hand-gauze-drop.ts` | 4 | Khóa chuỗi R10 (2) + khóa chuỗi dockY (2, §5.7) |
| `scripts/verify-vong26-hand-depth.ts` | 5 | Khóa kẹp Z ±0,435 → ±0,4875 (2) + khóa X 0,23 → 0,24 (3, §5.7) |
| `scripts/verify-vong33-a2-shelf.ts` | ~20 | Viết lại test A2 theo hợp đồng V46 (tay ở mặt bàn vs ở vùng kệ) + 4 check mới + khóa tĩnh guard (3, §5.7) |
| `scripts/verify-vong34/35/36-*.ts` | 1 mỗi file | Khóa tổng V33 73 → 77 (§5.7) |
| `scripts/verify-vong40-n2.ts` | 2 | Khóa battery 80/80 → 81/81 (§6) |
| `scripts/verify-vong41-a3.ts` | 2 | Khóa battery 80/80 → 81/81 (§2) |
| `scripts/verify-vong43-solver.ts` | 3 | Khóa battery (§2) + meta-check V40/V41 (§3) |
| `scripts/verify-vong44-phm.ts` | 3 | Khóa roadmap 80/80 → 81/81 + chunk + V46 (§4) |
| `scripts/verify-vong45-rotate-toast.ts` | 3 | Khóa GOAL + roadmap 80/80 → 81/81 + chunk + V46 (§4) |
| `scripts/verify-vong46-tay-t1.ts` | 589 mới | Script kiểm định V46 (§1–§7) |
| `docs/implementation/HAND_ROADMAP_IRONMAN.md` | 4 sửa | :3 (V46 + 81/81 + chunk) + :4 (V46 trong ngoặc) + :37 (luật màu) + :357 (câu GĐ1) |
| `GOAL.md` | 5 sửa + 1 bullet | Tiêu đề trạng thái + dòng Vòng 1–41 + backlog V46 + "Còn chờ" + bullet V46 |
| **Tổng** | **~830** | (không tính doc V46 này: 417 dòng) |

## §3. Ranh giới tay/vật + lý do các biên an toàn còn giữ

**RANH GIỚI (CM-14-G-4): TAY được đi khắp nơi, nhưng VẬT vẫn tuân trọng lực
và vùng đặt hợp lệ — buông tay → vật rơi nhẹ tại chỗ trên bề mặt hợp lệ,
không bao giờ lơ lửng, không xuyên qua kệ/bình.**

- Tay ảo đi được: toàn bộ mặt bàn (X ±1,20, Z ±0,4875), xung quanh bàn, lên
  kệ (Z −0,450, Y 0,138). "Khu vực điều khiển" (nút/panel DOM) KHÔNG gồm
  trong V46 — tay ảo 3D không "đi vào" được nút DOM; cần chế độ con
  trỏ-tay→DOM riêng với thiết kế riêng (quyết định của parent, Phiên 14
  §7.1).
- Vật vẫn bị kẹp bởi `BENCH_LIMIT_*` qua `clampToBench` (tâm vật tối đa
  1,15/0,435, Vòng 9) và chỉ đáp ở 2 mặt hợp lệ: mặt bàn (y = 0) hoặc mặt
  kệ (y = 0,138). Buông vật trong vùng kệ → đáp mặt kệ; buông ngoài vùng
  kệ → đáp mặt bàn; không có mặt đáp thứ ba, không lơ lửng ở cao buông.
- Vật không xuyên kệ: vòng rơi kệ có dockY = 0,138, y không bao giờ dưới
  mặt kệ (test §2 assert min y ≥ 0,137 qua mọi tick). Vật không xuyên bình:
  không đổi luật va chạm/gauze (V31/V29 giữ nguyên).
- Biên an toàn còn giữ + lý do:
  - Margin 5 cm của tâm vật (1,15/0,435): vật có bbox, đặt sát mép thì mép
    bbox vượt mép bàn — giữ nguyên, chỉ tay (không bbox) được tới mép.
  - `bestD` 0,2 m: không nới (đặc tả cấm nới mù; cầm nhầm vật gần nhau
    vẫn cần ngưỡng này).
  - Ngưỡng độ sâu (0,4/2,5/25%/3 khung): không chỉnh (xem §1 mục 5 —
    dính kệ trên độ sâu thô đã giải quyết đúng điểm đau mà không đụng
    ngưỡng chung).
  - Ngưỡng dính kệ z ≤ −0,44 (sâu hơn biên vùng kệ −0,40 đúng 4 cm):
    tránh dính nhầm khi tay chỉ mới tới gần kệ nhưng chưa tới mặt phẳng
    kệ; 4 cm ≈ độ nhiễu ước lượng độ sâu ở xa (ln(0,44/0,40)×0,63 ≈
    0,06 m — cùng bậc).
  - Dải cao kệ [0,05, 0,25] m quanh mặt kệ 0,138 m: đủ rộng cho tay cầm
    vật cao ~10 cm trên kệ, đủ hẹp để tay ở mặt bàn (cao 0) không dính
    nhầm.
  - Ngưỡng cảnh báo ra-khỏi-khung 500 ms: tránh nhấp nháy 1 khung của
    MediaPipe; khớp thời gian tay ảo mờ dần (~500 ms).
  - Biên mép khung 10%: đủ sớm để học sinh kịp đưa tay vào lại trước khi
    mất dấu, đủ nhỏ để không cảnh báo liên tục khi tay làm việc gần mép.

## §4. Kiểm trigger điều lệ §6

- (a) Một vòng dời code làm địa chỉ chuẩn thay đổi: **KHÔNG kích hoạt.**
  Địa chỉ chuẩn `case 'commit-slot'` :2709 và reconcile `if` :1733 giữ
  nguyên sau sửa (App.tsx chỉ sửa 1 dòng tại chỗ :2561, net 0 dòng trước
  :2784 — đã grep xác minh). Không vòng nào khác dời code trong V46.
- (b) ≥ 2 địa chỉ chết khác nhau / nguyên nhân gốc khác nhau: **KHÔNG kích
  hoạt.** V46 không phát hiện địa chỉ chết mới. Các doc sống được chạm
  (GOAL, roadmap) chỉ cập nhật số vòng/chunk/luật màu, không để lại số
  dòng cũ sai.
- (c) Một vòng không đưa được mục doc bắt buộc vào: **KHÔNG kích hoạt.**
  Mục doc bắt buộc của V46 (bảng đếm + trigger + ranh giới tay/vật + lý do
  biên an toàn + lựa chọn mục 2/3) đều có trong doc này (§2, §4, §3, §1).

Kết luận: trigger KHÔNG kích hoạt — không kéo vòng doc.

## §5. Điểm lệch khỏi đặc tả (kèm bằng chứng)

### §5.1. Không sửa `BENCH_LIMIT_*` — tách giới hạn TAY riêng (mục 1)

Đặc tả viết "BENCH_LIMIT_X_M 1,15 → 1,20 m; BENCH_LIMIT_Z_M 0,435 →
0,4875 m". Sửa trực tiếp 2 hằng này sẽ phá khóa Vòng 9 (tâm vật tối đa
1,15/0,435, `verify-vong9-bench-clamp.ts:47–50`) và khóa Vòng 29
(`verify-vong29-hand-drop-landing.ts:621–622`), đồng thời nới cả vật (vật
đặt sát mép, mép bbox vượt mép bàn). V46 giữ `BENCH_LIMIT_*` cho tâm vật
và thêm `HAND_LIMIT_X_M = 1,20` / `HAND_LIMIT_Z_M = 0,4875` chỉ cho tay
(`benchMath.ts:53–54`, dùng trong `benchPointFromHand` và
`depthFromHandSize`). Kết quả fixture GIỐNG hệt đặc tả yêu cầu: tay ảo
tới mép bàn X ±1,20 / Z ±0,4875 và kệ Z −0,450/Y 0,138 (script §1). Script
V29 cập nhật 2 check sang `HAND_LIMIT_Z_M` (KT-08-S-1); doc V29 không có
chuỗi "0.435" nào nên không sửa doc. `landmarkToBench` (deprecated) giữ
nguyên.

### §5.2. Đếm i18n: GIỮ 260/0/1, không phải 261 — giả định ban đầu SAI, đã sửa

Đặc tả bước (e) ghi "i18n 260/0/1" và ghi chú chuẩn bị của V46 suy ra "thêm
1 key → 261". Suy luận đó SAI: con số 260 là số CHECK trong
`scripts/verify-i18n.ts` (dòng tổng kết "260 PASSED, 0 FAILED, 1 SKIPPED"),
không phải số key. Thêm key `layout.handOutOfFrame` không thêm check mới
— key được bao bởi các check đồng bộ chung (`vi/en có cùng tập key` :113,
placeholder khớp :126, "mọi khóa t() trong code đều có trong vi+en" :170);
namespace `layout` cũng không nằm trong danh sách namespace kiểm tra riêng
ở (H) (`guard, solver, side, …`, không có `layout`). Chạy trực tiếp
`verify-i18n.ts` sau khi thêm key vẫn ra **260 PASSED, 0 FAILED, 1
SKIPPED** — bằng chứng quyết định.

Hậu quả của giả định sai (đã sửa xong): 5 script khóa đếm (V32:535–544,
V33:558–567, V34:244–249, V35:276–278, V36:481–490) đã bị sửa 260 → 261
theo KT-08-S-1, khiến V32/V33 fail check i18n của chính chúng → V34/V35
fail sub-run V32/V33 → V38 fail sub-run V34/V35/V37 → V39/V40/V41 fail
dây chuyền → V43 fail 4 sub-run (V38 53/2, V39 61/1, V40 77/1, V41 51/2)
→ V44 fail 3 (2 sub-run + 1 khóa) → V45 fail sub-run V44. Toàn bộ đã
được sửa bằng cách revert 5 script về 260 (sed đảo ngược, grep xác minh
không còn "261 PASSED" nào; 5 file về đúng nội dung trước V46, net 0
dòng) và khóa sub-run i18n trong script V46 ở 260/0/1. Bài học kép:
(1) khi thêm key i18n, chạy `verify-i18n.ts` trực tiếp trước khi sửa
bất kỳ khóa đếm nào — số check chỉ tăng khi script thêm check mới;
(2) `runScript` catch phải parse `e.stdout` (xem §5.6) — lần đầu chẩn
đoán mất ~1 giờ vì catch cũ chỉ in "exit != 0" và nuốt mất tổng kết
của script con.

### §5.3. Sed cập nhật khóa battery chạm nhầm 1 chuỗi — đã sửa

Khi cập nhật '80/80' → '81/81', lệnh sed `s/(V45)/(V46)/g` áp cho cả 4
file V40/V41/V43/V44 đã đổi nhầm tên check trong
`verify-vong41-a3.ts:123` — chuỗi `'handMath.ts nhánh chưa cầm KT-12-S-1:
bỏ qua ứng viên slot khác bench (V45)'` thành "(V46)" (KT-12-S-1 là việc
của V45, không phải V46). Đã sửa lại thành "(V45)" và kiểm tra bằng grep:
không còn "(V46)" sai vị trí nào trong 4 file (chỉ còn 2 chỗ đúng ở
V43:283/:289 — meta-check khóa battery của V40/V41). Bài học: cập nhật
khóa hàng loạt phải grep lại từng điểm chạm, không sed mù cả file.

### §5.4. Roadmap :357 sửa kèm (ngoài dòng :37 trong đặc tả)

Đặc tả chỉ yêu cầu cập nhật luật màu ở roadmap :37. Câu GĐ1 ở :357 ("màu
cam lúc đang cầm") sẽ mâu thuẫn với luật mới nếu để nguyên, nên sửa kèm
thành "màu cam lúc đang chụm hoặc đang cầm" — cùng một luật màu, không
thêm phạm vi. Không script nào khóa :357.

### §5.5. Chữ "Vòng 46" trong comment khóa của V40/V41

Comment khóa battery ở V40:269 và V41:200 nay ghi "V46 (KT-08-S-1):
battery 81/81 sau khi thêm script verify-vong46-tay-t1.ts" — đúng vòng
hiện tại. Comment lịch sử trong V45:21 (mô tả số của chính V45: 80/80)
và check doc V45 ở V45:448 GIỮ NGUYÊN (doc V45 là bản ghi lịch sử, số
80/80 của nó đúng với thời điểm V45).

### §5.6. `runScript` trong script V46: catch phải parse `e.stdout`

Bản đầu của `runScript` (script V46) ở nhánh catch chỉ in "script exit !=
0" mà không parse `e.stdout` — 1 script con fail thật (có tổng kết đầy
đủ) cũng chỉ hiện đúng câu đó, khiến lần chẩn đoán đầu tưởng V45/V44
"chết không tổng kết" (nghi OOM) trong khi thực chất là fail check dây
chuyền từ §5.2. Đã sửa: catch parse `e.stdout + e.stderr` bằng
`parseSummary` và in "N PASSED, M FAILED (script exit != 0)".

### §5.7. Dây chuyền khóa do đổi giới hạn tay + đảo guard kệ (KT-08-S-1)

Đổi `HAND_LIMIT_*` và điều kiện loại kệ làm vỡ 3 lớp khóa cũ — tất cả đều
là khóa ĐÚNG hành vi cũ, nay hành vi đã đổi theo quyết định Phiên 14 §2.3
nên khóa phải đi theo (không phải lỗi code V46):

- (a) Khóa chuỗi tĩnh trên `createHandDropSession` (V29:528, V30:530,
  V31:420–421): điều kiện R10 cũ `if (!handVerdict && !handRedock &&
  !handGauze) {` nay thêm `&& !shelfLanding` (buông trong vùng kệ không
  chạy R10). Đã cập nhật cả 3 file theo chuỗi mới.
- (b) Khóa chuỗi dockY (V31:502–503): `const dockY = handGauze ?
  GAUZE_SURFACE_Y_M : redockDockY;` nay thành `const dockY =
  shelfLanding ? SHELF_Y_M : handGauze ? GAUZE_SURFACE_Y_M :
  redockDockY;`. Đã cập nhật.
- (c) Khóa giá trị kẹp Z tay (V26:176–177, V30:590): `depthFromHandSize`
  kẹp cũ ±0,435 m nay ±0,4875 m (mép bàn). Đã cập nhật 3 check.
- (d) Khóa mapping X (V26:172/:438/:440): `benchPointFromHand` với x
  ảnh 0,4 cho X bàn 0,23 m (hệ số 1,15) nay 0,24 m (hệ số 1,20). Đã cập
  nhật 3 check. (Các check khác của V26 dùng giá trị tính từ `Math.log`
  nên vẫn xanh.)
- (e) Suite A2 của V33 (11 check fail): V33 khóa hành vi "tay KHÔNG BAO
  GIỜ cầm vật trên kệ" — V46 đảo ngược có điều kiện (tay ở vùng kệ thì
  cầm được). Đã viết lại các test A2: điểm tay chuyển xuống mặt bàn
  (cao 0) cho các trường hợp "không cầm được vật kệ" (giữ nguyên ý
  nghĩa A2 gốc: tay chưa lên kệ thì không với tới vật kệ), và thêm 4
  check mới cho hành vi V46 (tay ở vùng kệ → cầm/chọn được vật kệ:
  findNearest, grab, tap) + khóa tĩnh guard mới (`'shelf' &&
  !inShelfZone`, `isShelfZone`, nhánh cầm lại `!== 'shelf' ||
  inShelfZone`). Tổng V33: 73 → **77 check**. Khóa tổng V33 trong
  V34:228 / V35:260 / V36:463 cập nhật 73 → 77 theo KT-08-S-1.
- (f) Giới hạn TÂM VẬT không đổi: các khóa 1,15/0,435 cho tâm vật
  (V9, V25:329, V29:325) vẫn xanh, không sửa.

## §6. Kiểm chứng

- Script V46 `scripts/verify-vong46-tay-t1.ts` (597 dòng): **95 PASSED / 0
  FAILED / 0 SKIPPED**, exit 0 (lần chạy 4, sau khi sửa xong dây chuyền
  khóa §5.7). Phân bố (đếm từ log `hidden_files/v46-run4.log`): §1
  clamp/kệ/độ sâu 22, §2 kệ 2 chiều + trọng lực 18, §3 chụm→cam 13, §4
  mép khung/ra khỏi khung 17, §5 tin cậy độ sâu vùng kệ 9, §6 sub-run 4,
  §7 doc/GOAL/roadmap/ma trận 12 — cộng lại 95.
- Lần chạy 3 của script V46 (94/1) chỉ fail ở sub-run V45 (79/2) — 2
  check §4 của script V45 khóa tiêu đề trạng thái GOAL và chunk cũ
  (1.003.993 B) chưa được cập nhật sang số V46; đã sửa 2 dòng
  (`verify-vong45-rotate-toast.ts`:464/:468) và chạy lại V45 trực tiếp:
  **81 PASSED / 0 FAILED** (log `hidden_files/v45-direct3.log`).
- Hồi quy trực tiếp sau dây chuyền khóa §5.7: V26 126/0, V29 92/0, V30
  256/0, V31 54/0, V32 89/0, V33 77/0 (73 + 4 check mới), V34 89/0,
  V35 93/0, V44 66/0, V45 81/0, V43 85/0 (qua sub-run), i18n 260/0/1.
- tsc: exit 0. Build: exit 0. Chunk chính `dist/assets/index-CSCWA7tk.js`
  = **1.004.600 B** (+607 B so với V45; dưới trần 1.048.576 B và dưới
  báo động 1.030.000 B — còn ~25.400 B headroom).
- Địa chỉ chuẩn không dời: `case 'commit-slot'` vẫn :2709, reconcile
  `if` vẫn :1733 (grep sau sửa App.tsx).
- Battery toàn bộ: **81/81 script exit 0, 0 FAIL** (log
  `hidden_files/battery-v46-parent-run.log`). Lưu ý: lần chạy battery
  đầu bị runtime restart cắt ở script 68 (V45 xong, V46 đang chạy) —
  đã chạy nốt 13 script còn lại theo mẫu V44/V45 (rest pass=13 fail=0),
  cộng lại 68 + 13 = 81/81.

## §7. Tóm tắt số

- Script V46: 95 PASSED / 0 FAILED / 0 SKIPPED.
- tsc: exit 0. Build: exit 0. Chunk chính: 1.004.600 B (trần 1.048.576 B,
  báo động > 1.030.000 B).
- Battery toàn bộ: 81/81 script exit 0, 0 FAIL (log
  `hidden_files/battery-v46-parent-run.log`; 68 + 13 chạy nốt sau
  restart).
- i18n: 260 PASSED / 0 FAILED / 1 SKIP (giữ nguyên — xem §5.2).
- Sub-run khóa: V45 81/0, V44 66/0, V43 85/0, i18n 260/0/1.
- Ma trận "chưa đo": 46/46, 0 đã đo (không thêm mục đo mới).
- Trigger điều lệ §6: KHÔNG kích hoạt (§4).
- Backlog tiếp theo: V42 (đã có thiết kế, triển khai ngay sau V46) → V48
  (cần số trung vị inference trên máy user, HUD `?perf=1` — vẫn chưa có).
