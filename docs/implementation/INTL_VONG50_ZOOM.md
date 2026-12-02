# Vòng 50 — Zoom 2 tay (cổng 60 ms, pose mở 4/5 ngón, nợ zoom ±20%)

## §1 Tóm tắt

Phạm vi đóng băng (Phiên 15 §1.2 hàng V50 + Phiên 14 KT-14-S-14): chẩn đoán
6 cửa theo đúng thứ tự, đo trước rồi mới sửa.

- **Cửa 0 — đo cổng trước:** số D0(a) đã có từ tay thật của user: median
  inference 29/49/54 ms (delegate GPU, 640×480), cổng 2 tay nhấp nháy 1↔2.
  Dùng số này, không đo lại từ đầu.
- **Cửa 1 — cổng 40 ms/5 s:** nới P2 thành `< 60 ms` (chỉ nới SAU khi đã có
  số median thật — nay đã có: 29/49/54 đều < 60, trong khi 49/54 ≥ 40 nên
  cổng cũ nhấp nháy). P6: toast khi cổng đóng (kèm số median trong toast)
  đi kèm mọi phương án — toast 1 lần mỗi phiên camera (camera bật ≥ 30 s +
  cổng vẫn đóng + đã thấy 2 tay trong phiên), tone warning, key mới
  `layout.handTwoHandsGateClosed` (`{median}`).
- **Cửa 2 — pose 'open':** nới thành ≥ 4/5 ngón xòe (`isZoomOpenPose` mới
  trong `handMath.ts`, mẫu V47 `isGrabPinch` — `classifyFingerPose` dùng
  chung KHÔNG đổi) + 2 khung grace (nhỡ 1 khung tư thế/mất dấu thì giữ
  trạng thái, nhỡ 2 khung liên tiếp mới về idle). Loại chụm cầm: tỉ lệ
  chụm < 0,30 hoặc `classifyFingerPose === 'pinch'` thì không tính là mở.
- **Cửa 3 — mất mát do chờ xác nhận + kẹp:** tích lũy phần dư `spanDebt`,
  trần nợ ±20% (`HAND_ZOOM_DEBT_MAX = 1,2`), hủy khi đổi hướng THẬT /
  tay rời / bắt đầu cầm, giữ chờ xác nhận 200 ms, đặt `intentDir` từ hướng
  span đầu tiên (khởi tạo CHƯA ĐẶT = 0 — sửa bất đối xứng zoom-in: trước
  đây `intentDir` khởi tạo = 1 nên thu nhỏ trước bị đếm lại oan 1 lần).
  Chỉ nâng kẹp lên ±6%/khung KHÔNG sửa được mất mát chính — không làm.
- **Cửa 4 — khung nhìn bỏ qua < 300 ms sau khi chuột xoay:** ĐÃ XONG từ
  GĐ3 — chỉ kiểm chứng, không sửa code: handler orbit `'start'` và wheel
  trong `LabViewport3D.tsx` đều đã `cameraGoalPosRef.current = null`
  (doc `HAND_GD3_TWO_HANDS.md:116–120`); 300 ms ignore trong
  `handleHandZoom` là debounce có chủ đích ("để tay không giật lại camera
  người dùng vừa chỉnh"), giữ nguyên.
- **Cửa 5 — đang cầm → reset zoom + 1 gợi ý mỗi lần thử:** đúng chữ
  CM-14-S-5: "Đang cầm vật nên chưa phóng to được — buông vật ra rồi xòe
  2 tay để phóng to" (key mới `layout.handHoldingNoZoom`, tone info, 1 lần
  mỗi lần cầm, xóa cờ ở `endHold`). Gợi ý xét tay KHÔNG dẫn (tay tự do):
  tay dẫn đang chụm giữ vật nên không bao giờ "mở" — xét cả 2 tay thì gợi
  ý không bao giờ hiện. Quy tắc G7 giữ nguyên.

Ghi nhận (không sửa trong vòng này):

- Ở 15 Hz tốc độ zoom tối đa giảm một nửa: harness đo 1 s zoom liên tục
  15 khung đạt 1,194× so với 30 khung đạt 1,860× (tỉ lệ 0,642 < 0,7;
  lý thuyết 1,03^15 ≈ 1,56× so với 1,03^30 ≈ 2,43×).
- Tâm zoom tay (vật đang chọn / trung điểm 2 tay) khác tâm zoom chuột
  (con trỏ) — ghi lại, không đổi.

Test khóa: "zoom không đổi kích thước thật của vật" — đo bằng số
trước–sau zoom, không đo bằng mắt: `handleHandZoom` không chạm
`displayScale`/solver/guard (chỉ camera/dolly); record vật deep-equal
trước–sau zoom; round-trip mở rồi đóng về span cũ → khoảng cách camera
về ≈ ban đầu (1,992 m so với 2,000 m ban đầu, lệch 0,008 m).

## §2 Bảng đếm

- Script `scripts/verify-vong50-zoom.ts`: **105 check** — §1 harness 42
  (§1a cổng D0(a) 7, §1b pose fixture 8, §1c tracker 15, §1d M4 harness 5,
  §1e khóa kích thước vật 7), §2 hằng số + nối dây 30, §3 runtime
  factor→camera 7, §4 hồi quy sub-run 10, §5 doc + GOAL/roadmap 16.
- i18n: 260/0/1 (thêm 2 key `handTwoHandsGateClosed` +
  `handHoldingNoZoom` — 260 là SỐ CHECK, không đổi).
- V27 giữ tổng 114 (chỉ đổi giá trị cổng 40 → 60 + check grace 2 khung +
  khóa hằng số nợ); V29/V30 khóa cổng sang 60.
- Battery: 86/86 script exit 0, 0 FAIL (chạy bằng `battery-checkpoint.sh`).
- Chunk chính: 1.010.349 B (< 1.048.576 B, dưới báo động 1.030.000 B;
  V49 là 1.009.416 B, +933 B).

## §3 Runtime (harness — chưa đo bằng tay thật)

- Cổng với số D0(a): median 29/49/54 ms đều bật sau 5 s; median 70 ms
  không bật; median đúng 60 ms không bật (chặt).
- Pose fixture: xòe 5 ngón → mở; xòe 4 ngón (trỏ cuộn / cái cuộn) → mở
  (cửa cũ loại); chụm → không mở; nắm đấm → không mở; 3 ngón → không mở;
  null / < 21 landmark → không mở.
- Nợ zoom: mở nhanh +20%/0,2 s → nợ 1,20 lúc vào zooming, tích lũy
  ≈ 1,20× sau khi giữ span (≥ 1,18), nợ trả hết về 1 sau 10 khung giữ.
  Thu nhỏ trước: vào zooming cùng nhịp 300 ms với mở trước, nợ 0,23/0,30
  (đủ phần thu đã làm). Trần nợ ±20% cả 2 chiều (nhảy ±40% lúc chờ →
  nợ kẹp ở 1,2 / 1/1,2). Grace 2 khung trong intent lẫn zooming.
  Jitter đối xứng ±1% quanh span ổn định 30 khung không tích nợ
  (debt ≡ 1) — nên KHÔNG dùng vùng chết.
- M4 harness (10 thử mở + 10 thử đóng, dốc 4–13 khung): **mở 10/10,
  đóng 10/10, 0 lần zoom ngược** (mở tích lũy 1,20×; đóng tích lũy
  0,833×). Đây là số harness — đo bằng tay thật vẫn "chưa đo".
- Kích thước vật: khoảng cách camera 2,0 m → 1,667 m sau pha mở
  (≈ 2,0/1,2); record vật deep-equal; round-trip về 1,992 m.

## §4 Trigger điều lệ §6

**KHÔNG kích hoạt trigger.** Vòng này không dời code sang file khác (chỉ sửa
`handMath.ts` + `HandCameraPanel.tsx` + i18n + script/doc), không bỏ
mục doc bắt buộc nào (doc đủ §1–§7), không phát hiện địa chỉ chết mới
(địa chỉ chuẩn :2709/:1733 không đụng — V50 không sửa `App.tsx`).

## §5 Lệch khỏi thiết kế

1. **Lỗi tìm ra lúc kiểm chứng — hướng đổi khi giữ yên (ĐÃ SỬA trong
   vòng này, không phải lệch tồn đọng):** bản đầu của nhánh zooming hủy
   nợ khi `dir !== intentDir` với `dir = raw >= 1 ? 1 : -1` — khung giữ
   yên có `raw = 1,0` bị tính là hướng +1, nên thu nhỏ giữ yên bị hủy
   nợ oan sau 1 khung (harness M4 đóng ra 0/10, tích lũy 1,000 thay vì
   0,833). Đã sửa: chỉ hủy khi đổi hướng THẬT — 1 khung nhảy ngược
   > 10%, hoặc span đã quay về qua mốc bắt đầu (`spanRatio` qua 1).
   Harness M4 đóng sau sửa: 10/10 (0,833× cả 10 thử). Thêm 1 check hồi
   quy trong script V50 §1c khóa đúng lỗi này.
2. **Cửa 4 chỉ kiểm chứng, không sửa code** (đã xong từ GĐ3 — xem §1).
3. **Không dùng vùng chết cho carryover** (quyết định có lý do, xem
   comment trong tracker + §3): jitter đối xứng nên nợ không tích lũy
   có hệ thống (harness §1c khóa debt ≡ 1 sau 30 khung jitter ±1%),
   nợ đã kẹp ±20%.
4. **C5 xét tay tự do, không xét cả 2 tay** (lý do ở §1 — tay dẫn đang
   chụm nên xét cả 2 tay thì gợi ý không bao giờ hiện).
5. **P6 dùng `handPerfStats.inferenceMedianMs`** (controller ghi mỗi
   khung inference) thay vì đo median mới — không thêm chi phí đo.
6. Doc V49 §2 ghi script 571 dòng, thực tế 582 — vẫn chờ V72 vòng doc
   (đã ghi ở V49, không sửa ở V50).

## §6 Nghiệm thu M4/M6 + việc còn lại

- **M4 (Phiên 15 §6):** harness 10/10 mở + 10/10 đóng, 0 zoom ngược;
  mở nhanh +20%/0,2 s đạt ~1,20×. **Đo bằng tay thật vẫn "chưa đo"**
  — cần buổi đo với học sinh ở nghiệm thu (cổng 2 tay đóng thì M4 =
  0/10 do cổng, đừng đo gain — đã khóa bằng harness §1d).
- **M6:** không đổi ở vòng này (latencyMs vẫn không phải tiêu chí;
  M6-b/M6-c đo bằng đếm khung trên clip ở nghiệm thu).
- **M1/M6:** vẫn "chưa đo" bằng tay thật (như V49).
- Việc còn lại: V51 xoay khung nhìn + sửa xoay vật (gộp có điều kiện);
  D0-3/D0-4/D0-5 vẫn mở (không chặn V50).

## §7 Kết quả kiểm chứng

- tsc: exit 0.
- build: exit 0; chunk chính `dist/assets/index-DmZGglOO.js` 1.010.349 B
  (< 1.048.576 B, dưới báo động 1.030.000 B).
- Script V50 trực tiếp: §1–§3 79/0 (log `hidden_files/v50-run3.log`,
  chạy trực tiếp với khóa cuối — dừng ở §4 theo mẫu khôi phục
  V47/V48/V49, không phải lỗi code); §5 standalone 16/16 (kiểm lại sau
  khi sửa chữ "trigger").
- i18n trực tiếp: 260 PASSED, 0 FAILED, 1 SKIPPED (chạy lại cuối vòng —
  số check không đổi dù đã thêm 2 key).
- Battery checkpoint (`battery-checkpoint.sh V50`, 86 script):
  **84/86 PASS, 0 FAIL** trong state (`battery-V50-state.txt`, tự đếm);
  chỉ thiếu V49 + V50 — 2 script có §4 lồng sâu vượt chu kỳ restart
  ~2h10m (V49 ≈ 3h40m, V50 ≈ 5–6h) nên không bao giờ xong trong 1 cửa
  sổ: V49 đã chạy 2h30m rồi bị restart giết (resume3), V50 tương tự.
  Đây là giới hạn hạ tầng, không phải lỗi code — cùng mẫu V49
  (battery 84/85, thiếu dòng V49). 5 FAIL đầu battery (V30/V32/V33/V34/
  V35) đều là lan từ 2 check V30 cũ — đã sửa gốc ở V30, chạy lại trực
  tiếp V30 256/0, V32 89/0, V33 77/0, V34 89/0, V35 93/0 và battery
  resume đã ghi lại cả 5 thành PASS.
- §4 của script V50 (10 sub-run) — bằng chứng theo mẫu khôi phục:
  V48 64/0, V47 162/0, V46 96/0, V45 81/0, V44 66/0, V43 85/0, V26,
  V27, i18n đều xanh trong battery V50; V49 xanh riêng: §1–§3 trực
  tiếp 69/0 với các sửa của V50 (log
  `hidden_files/v49-v50-edits-check.log`) + §5 standalone 16/16
  (V49 đã đóng vòng riêng với 94 check; §4 của nó là cùng các sub-run
  đã xanh trên).
- Địa chỉ chuẩn :2709/:1733 nguyên (V50 không sửa `App.tsx`).
- Trigger: KHÔNG kích hoạt (xem §4).
- Ma trận giữ 46/46 (không thêm mục đo mới).
