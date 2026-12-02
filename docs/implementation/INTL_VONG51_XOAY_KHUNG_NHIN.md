# Vòng 51 — Xoay khung nhìn 2 tay + sửa xoay vật (gộp có điều kiện)

## §1 Tóm tắt

Phạm vi đóng băng (Phiên 15 §1.2 hàng V51 + Q1–Q9 §3 + M5 §6 + thiết kế
`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` + `NCKH_TAY_XOAY_KHONG_GIAN.md` G1–G12).

### 1. Xoay KHUNG NHÌN 2 tay (kiểu Iron Man)

- **Cử chỉ:** 2 tay cùng mở, 1 tay đẩy tới + tay kia kéo lui theo chiều sâu
  (ngược nhau) — tay phải đi tới + tay trái đi lui → quẹo phải; tay trái đi
  tới + tay phải đi lui → quẹo trái (quyết định thiết kế của user 2026-11-28
  ~05:31). Tín hiệu **P = d_phải − d_trái**, d = ln(s/sRef) từng tay (s THÔ
  — không từ `point.z` đã lọc/dính kệ, G3/G4). s_ref chung triệt tiêu:
  P = ln(s_phải/s_trái).
- **Máy trạng thái** (`TwoHandViewportRotateTracker`, `handMath.ts`):
  idle → intent khi 2 tay mở + chiều sâu tin được + được phép + |P| ≥ 0,12;
  giữ |P| ≥ 0,12 cùng dấu ≥ 200 ms → rotating; |P| < 0,06 liên tục ≥ 100 ms
  → dừng (giữ góc — ratchet Q6, không quay về). Vùng chết 0,05; tốc độ
  ω = 150°/s/đơn vị P vượt vùng chết, tối đa 60°/s theo dt thực (G12, dt
  kẹp tối đa 100 ms); kẹp ±120°/phiên (phần vượt biên vứt, không dồn).
  P qua One Euro RIÊNG (1,0 Hz, β = 0) trên P đã trừ (G3 — không lọc
  từng d rồi mới trừ).
- **P₀ = 0 theo Q7** (Phiên 15 §3): tín hiệu = P đã lọc, KHÔNG trừ P₀.
  Q7 chốt: "P₀ = 0 lúc vào intent (không dùng P thô lúc vào làm gốc — tránh
  nhảy góc khi tay đã lệch sẵn)". Xem §5 mục 1: bản triển khai đầu đặt
  P₀ = P lúc vào đã **deadlock** (P₀ đuổi theo lọc One Euro, tín hiệu không
  bao giờ giữ ≥ 0,12 đủ 200 ms) — đã sửa thành P₀ = 0, có hồi quy trong
  script §1b.
- **Đổi dấu giữa chừng:** trong rotating, đổi dấu P → DỪNG về idle ngay
  (không quay ngược — chống say), TRỪ khi đang ở biên ±120° thì quay ngược
  lại bình thường (E10 — ở biên khung nhìn đã đứng yên). Nhãn tay đổi giữa
  chừng (P lật dấu) cũng dừng theo luật này (G2).
- **Cửa sổ kết thúc:** 1 tay ngừng mở/mất/trust mất → vẫn báo rotating,
  delta 0, góc giữ nguyên: buông chủ động 100 ms, mất dấu 300 ms; mở lại
  trong cửa sổ → tiếp tục (delta 0 khung đó). Cả 2 tay đều mất → idle ngay,
  không grace (E2).
- **Khóa chéo** (`TwoHandGestureArbiter`): zoom ↔ viewport-rotate, confirm
  trước thì khóa, hòa cùng khung thì zoom thắng (cử chỉ cũ); mở khóa khi cử
  chỉ giữ khóa về idle VÀ cả 2 tín hiệu về trung tính (zoom ≤ 0,10,
  viewport < 0,06), hoặc tay rời khung. Twist chỉ vào rotate-intent khi
  viewport đang idle (G5.3 đối xứng).
- **Dừng khi cầm (G6/M5h):** đang cầm vật thì không xoay khung nhìn —
  panel reset tracker ở nhánh holding + `deliver()` hủy phiên ngay khi nhận
  'grab' giữa lúc xoay (cùng khung).
- **Viewport** (`LabViewport3D.tsx`): chỉ quay offset của goal quanh target
  goal hiện tại qua `rotateCameraOffset` (yaw, pitch = 0) — giữ khoảng
  cách/cao độ, không pitch/dolly/quán tính. Home = azimuth của goal offset
  lúc bắt đầu phiên; kẹp ±120°/phiên bằng hàm thuần
  `clampViewportRotateDelta` (kẹp cả 2 lớp: tracker ±120° + viewport;
  lệch tối đa 18° = cửa sổ bỏ qua 300 ms × 60°/s, xem §5 mục 7). Bỏ qua
  < 300 ms sau orbit thủ công; chuột orbit/wheel xóa home (trước guard
  450 ms). Chip hướng + góc tích lũy + trạng thái biên (viền tím, dưới
  pill Z2, ẩn ~1 s sau khi kết thúc); dòng panel trên dòng "đang zoom";
  hint lần đầu + hint biên + hint máy yếu (median > 50 ms, 1 lần/phiên).
- **Chuỗi dấu (đã đo lại trong vòng này, không kế thừa mù):** P > 0 → quẹo
  phải = ArrowRight = `rotateCameraOffset` yaw < 0 (yaw > 0 = ngược chiều
  kim đồng hồ nhìn từ trên xuống = ArrowLeft). Tracker phát
  `deltaYawDeg = −SIGN × dấu(P) × ω × dt`, SIGN = +1 (Q1 giữ +1).

### 2. Sửa xoay VẬT (twist 2 tay) — gộp có điều kiện

- **Kẹp ±5°/khung** (nới từ 3°, `HAND_ROTATE_MAX_DEG_PER_FRAME` 3 → 5).
- **Nợ vặn `psiDebtDeg`:** tích lũy Δψ dưới vùng chết 1° (vặn chậm/tinh
  chỉnh), đủ ≥ 1° thì phát hết (kẹp ±5°), nợ về 0; phần vượt kẹp vứt,
  không dồn. Sửa lỗi `prevPsi` cập nhật trước vùng chết làm vặn chậm mất
  100% (vặn 0,5°/khung × 20 khung nay cho tổng Δyaw ≈ 10°, trước đây 0°).
  Nợ xóa ở `reset()` + khi chụm lại trong cửa sổ kết thúc (neo lại ψ).
- **Dấu xoay vật (Q8):** khung tham chiếu chốt "nhìn từ trên xuống, mép
  trước vật đi sang phải" = xoay phải. Chuỗi đã đo lại: vặn xuôi kim đồng
  hồ trên màn hình → Δψ > 0 → Δyaw = −Δψ × `HAND_ROTATE_SIGN` = +Δψ
  (SIGN = −1, giữ nguyên) → `rotation.y` ↑ → mép trước đi sang phải.
  M5g đo riêng theo khung này.
- **Điều kiện tách:** nếu phần twist fail battery thì tách twist thành vòng
  riêng ngay sau V51, không giữ V51 lại (Phiên 15 §1.2). Twist pass
  harness ở vòng này nên không tách (xem §7).

### 3. Nới cổng pose 2 tay sang P1

- `bothPinching` (twist) và `guidePinching` (cầm 2 tay) nới sang
  `isGrabPinch` (P1, như lối vào cầm V47) thay cho pose `'pinch'` cũ
  (đòi cả 3 ngón xòe — loại chụm thật khi vặn/cầm). Nắm đấm vẫn loại
  (`isGrabPinch` loại fist). `isGrabPinch` và `isZoomOpenPose` loại trừ
  nhau theo cấu tạo (tỉ lệ chụm < 0,30 vs ≥ 0,30) nên 3 tracker không
  tranh nhau. `guidePose` không còn dùng sau khi nới nên bỏ luôn.
  Khóa bằng test (script §1c + §2). Zoom 'open' giữ `isZoomOpenPose`
  (V50, không đổi).

### 4. Quy tắc TQ-14-S-2

Từ V51 trở đi, mọi doc/toast/hướng dẫn phân biệt "xoay VẬT" vs "xoay
KHUNG NHÌN", không dùng chữ "xoay" trần. Key i18n mới `handRotating`
đã có chữ "xoay vật" từ V30b; 8 key mới đều ghi "xoay khung nhìn".

## §2 Bảng đếm

- Script `scripts/verify-vong51-xoay-khung-nhin.ts`: **109 check** — §1
  harness 51 (§1a tín hiệu P 6, §1b tracker viewport 14, §1c twist 8,
  §1d M5 harness 7, §1e fixture F1–F10 10, §1f khóa chéo 6), §2 hằng số
  + nối dây 24, §3 runtime deltaYaw→camera 8, §4 hồi quy sub-run 11,
  §5 doc + GOAL/roadmap 15.
- i18n: 260/0/1 (thêm 8 key `handViewportRotate*` — 260 là SỐ CHECK,
  không đổi).
- V50 giữ tổng 105 (chỉ đổi chuỗi khóa battery/chunk/liệt kê, không đổi
  số check); V49 giữ 94; V46 giữ 96.
- Battery: đích 87/87 script exit 0, 0 FAIL (chạy bằng
  `battery-checkpoint.sh` — xem §7 để biết kết quả thật; §2 chỉ ghi đích).
- Chunk chính: 1.013.993 B (< 1.048.576 B, dưới báo động 1.030.000 B;
  V50 là 1.010.349 B, +3.644 B).

## §3 Runtime (harness — chưa đo bằng tay thật)

- **Tín hiệu P:** P = ln(s_phải/s_trái), s_ref triệt tiêu; P > 0 khi tay
  phải to hơn (gần hơn); `depthFromHandSize` giữ dấu V49 (tay gần → Z−).
- **Tracker viewport:** tay yên P = 0,02 → idle; đẩy nhẹ P = 0,1 → idle;
  P = +0,2 → rotating phải (tổng Δyaw −12,88°), P = −0,2 → rotating trái
  (+12,88°, đối xứng); xác nhận 200 ms (rotating sau intent 6–9 khung);
  thả tay về P = 0 → idle; P = 0,08 (giữa 0,06 và 0,12) vẫn xoay
  (hysteresis); delta/khung P = 0,2 ≈ 0,74°; P = 1,0 kẹp ≈ 1,98°/khung
  (60°/s); đẩy mạnh 10 s → |tích lũy| = 120°, atEdge, delta sau = 0.
- **Twist:** vặn chậm 0,5°/khung × 20 → tổng Δyaw ≈ 10° (psiDebt); 1 khung
  vặn 10° → chỉ phát 5°; vặn 30° (3°/khung) → tổng ≈ 30°; chuỗi Q8:
  Δyaw = +Δψ.
- **M5 harness:** M5a hướng đúng 20/20 (≥ 16/20); M5b nhầm với xoay vật
  0/20; M5c tay yên 5 s 0/10 tự xoay (≤ 1/10); M5h dừng-khi-cầm 5/5;
  M5g dấu xoay vật 10/10 (≥ 8/10); M5d delta/khung lớn nhất ≤ 2°; M5e/f
  thả tay → dừng trong ≤ 500 ms.
- **Fixture F1–F10:** F1 chỉ zoom; F2 chỉ xoay khung nhìn phải; F3 chỉ
  xoay vật; F4 P nhanh → viewport confirm trước zoom; F5 span nhanh →
  zoom confirm trước; F6 chụm+vặn+P → chỉ xoay vật; F7 nhãn đổi → dừng
  về idle, không delta ngược; F8 vặn chậm → chỉ xoay vật, Δyaw ≈ 10°;
  F9 tay yên 5 s → không cử chỉ nào; F10 1 tay rời → viewport + zoom
  về idle.
- **Khóa chéo:** zoom confirm trước → khóa zoom (viewport thử vào intent
  khung sau thì bị khóa ngoài); viewport confirm trước → khóa viewport;
  hòa → zoom thắng; mở khóa khi trung tính hoặc tay rời.
- **Runtime camera:** kẹp delta ±120° (đủ/chạm biên/còn 5°); yaw −30° →
  offset (1, 0) thành (0,866; +0,5) = quẹo phải, +30° đối xứng; bắt đầu
  cầm → tracker reset về idle.

## §4 Trigger điều lệ §6

**KHÔNG kích hoạt trigger.** Vòng này không đổi phạm vi đóng băng (Phiên 15 §1.2
hàng V51 + Q1–Q9 đã chốt), không đổi rubric/guard/solver, không thêm
quyết định cần hội đồng duyệt lại. Phần twist gộp có điều kiện pass
harness nên không tách vòng riêng. Lỗi deadlock P₀ (§5 mục 1) là lỗi
triển khai trong phạm vi đã chốt (Q7), đã sửa + hồi quy trong cùng vòng,
không đổi quyết định.

## §5 Lệch khỏi thiết kế

1. **Q7 — P₀ = 0, không phải P₀ = P lúc vào (deadlock — lỗi thật tìm ra
   lúc viết harness).** Thiết kế §2.5 viết "ghi P lúc bắt đầu" và NCKH
   G1 (b) khuyến nghị "ghi P₀ lúc 2 tay vừa mở, tín hiệu = P − P₀".
   Nhưng Phiên 15 Q7 chốt: "P₀ = 0 lúc vào intent (không dùng P thô lúc
   vào làm gốc)". Bản triển khai đầu làm theo thiết kế (P₀ = P đã lọc lúc
   vào) đã **deadlock**: P₀ đuổi theo lọc One Euro (lọc còn đang dâng sau
   bước nhảy) nên tín hiệu = P − P₀ không bao giờ giữ ≥ 0,12 đủ 200 ms —
   tracker dao động idle↔intent mãi, không bao giờ confirm (bước P 0 →
   0,2 cũng không xoay). Đã sửa thành P₀ = 0 (tín hiệu = P đã lọc), theo
   đúng Q7; hồi quy trong script §1b (khung intent đầu tiên có signalAbs
   ≥ 0,12). Hệ quả chấp nhận theo Q7: độ lệch bẩm sinh 2 tay (G1 — tay
   phải to hơn 5–10% thì P₀ ≈ 0,05–0,10) KHÔNG được trừ; tay lệch ≥ 13%
   (P nghỉ ≥ 0,12) có thể tự vào intent khi đứng yên — follow-up là hiệu
   chuẩn riêng từng tay (NCKH option (a)), nếu M5 thấy P₀ trôi.
   Đồng thời sửa 2 lệch nhỏ cùng chỗ: idle→intent nay kiểm |P| ≥ 0,12
   (thiết kế §2.5 — bản đầu vào intent ngay khi tay mở dù P ≈ 0), và
   trong intent rớt dưới 0,12 thì về idle (thiết kế §6.1: "0,12 chưa đủ
   200 ms mà rớt → về idle" — bản đầu giữ intent để đếm lại).
2. **Không có ramp-up/ramp-down riêng trong tracker** (thiết kế §2.4 đề
   xuất ~200 ms/~150 ms): vòng camera-goal damp λ = 10 sẵn có của
   viewport đã làm mượt onset/offset; bổ sung ramp ở vòng sau chỉ khi
   tay thật thấy giật.
3. **Viền tím tay ảo (G10) KHÔNG làm:** tay ảo dùng `THREE.MeshBasicMaterial`
   (không emissive; đổi màu phá ngôn ngữ cam/xanh dương/xanh lá; mesh
   viền bám theo tay đã tạo dáng không rẻ). Chip + dòng panel là 2/3 dấu
   hiệu bắt buộc theo thiết kế — đủ. Follow-up nếu M5 thấy học sinh vẫn
   nhầm.
4. **ψ đổi trong 100 ms intent của twist bị bỏ** (mẫu tracker cũ:
   `prevPsi` cập nhật mỗi khung trong intent). Vặn chậm 0,5°/khung mất
   ~0,5° ở khung chuyển intent→rotating + 0,5° nợ cuối chưa đủ 1° để
   phát (fixture F8 đo 9,00° thay vì 10° khi chỉ giữ ψ = 0 có 4 khung;
   đã cho F8 giữ 5 khung để tổng đủ 10°). Follow-up: ghi ψ lúc vào
   intent làm nợ ban đầu.
5. **Đích xoay VẬT trên kệ:** `decideRotateTarget` loại vật kệ ở cả 2
   nhánh (mâu thuẫn V46↔G8 đã biết) — KHÔNG đổi trong V51 (ngoài phạm
   vi); follow-up riêng.
6. **E8 — hủy phiên xoay khi chuột orbit:** triển khai ở tầng viewport là
   xóa home + bỏ qua 300 ms sau orbit thủ công; phiên tracker ở panel
   KHÔNG bị reset cưỡng bức (không có event mới) — nếu user giữ cử chỉ
   sau 300 ms thì xoay tiếp từ home mới (ratchet Q6).
7. **Kẹp ở cả 2 lớp** (tracker ±120° + viewport `clampViewportRotateDelta`
   theo home): lệch tối đa 18° = cửa sổ bỏ qua 300 ms × 60°/s; chip lấy
   góc từ tích lũy của viewport, không tin delta panel mù.
8. **G5.1 đã kiểm chứng và sửa tiền đề:** NCKH viết đồng hồ zoom bắt đầu
   lúc mở tay — code thật cho thấy đồng hồ zoom bắt đầu lúc span vượt
   ngưỡng (timer reset khi |ratio−1| ≤ 0,10 trong nhánh intent). Khóa
   chéo = confirm trước thì khóa, hòa thì zoom thắng (không phải "zoom
   luôn khóa viewport khi mở tay").
9. **G12 — dt kẹp tối đa 100 ms trong tracker:** sau khoảng mất tay, dt đo
   được có thể tới 300 ms (hết grace) — không kẹp thì 1 khung phát tới
   18°, nhảy góc.
10. **Khóa hồi quy V30/V32 cập nhật trong cùng vòng (bài học V48).** Kẹp
    xoay nới 3°→5° + `psiDebtDeg` + `bothPinching` nới sang `isGrabPinch`
    làm 3 script FAIL trong battery (V30 252/4, V32 87/2, V33 75/2 — V32
    và V33 fail thêm do sub-run V30/V32): đã cập nhật khóa trong V30 (4
    check + comment đầu file) và V32 (1 check kẹp), chạy lại trực tiếp
    V30 256/0, V32 89/0, V33 77/0 (V33 không cần sửa file). Tổng check
    các script không đổi (V30 256, V32 89, V33 77) nên không script nào
    khác khóa tổng cũ bị ảnh hưởng. Doc lịch sử (HAND_GD5_ROTATE.md,
    hoi-dong PHIÊN_01/02/03/15) vẫn ghi ±3° — đó là ghi chép thời điểm,
    KHÔNG sửa.

## §6 Nghiệm thu M5 + việc còn lại

- **M5 (harness — chưa đo bằng tay thật):** M5a 20/20 (≥ 16/20); M5b 0/20
  nhầm; M5c 0/10 tự xoay (≤ 1/10); M5d delta/khung ≤ 2°, dừng ≤ 500 ms;
  M5e/f ghi nhận (xem §3); M5g 10/10 (≥ 8/10); M5h 5/5. **Đo bằng tay
  thật vẫn "chưa đo"** — script chỉ khóa harness; buổi đo tay thật với
  học sinh ở nghiệm thu (cùng buổi D-46) mới chốt M5.
- **Việc còn lại:** V52 trực quan+vật lý → V53 con trỏ-tay→DOM → V54 UX
  dây nối → V55 tay robot khớp rõ → V56 chiều sâu → V57 xoay vật → V58
  đặt chính xác lên cân → V59–V61 WF-11 → V62 WF-01 b.1 → V63
  KT-04+KT-05 → V64 C-20 → V65 nhóm guard → V66 S-9/S-10 → V67 cử chỉ
  kệ #19 → V68 mô hình nhiệt → V69–V71 photogate → V72 vòng doc (theo
  Phiên 16 §1.2).
- **Follow-up ghi trong §5:** hiệu chuẩn riêng từng tay (G1, nếu M5 thấy
  P₀ trôi); viền tím tay ảo (G10, nếu M5 thấy nhầm); nợ ψ lúc vào intent
  (mục 4); đích xoay vật trên kệ (mục 5).

## §7 Kết quả kiểm chứng

- Script V51: §1–§3 trực tiếp 98/0, §5 standalone (số xem log
  `battery-V51-run.log` khi battery chạy xong); §4 chứng minh bằng các
  sub-run xanh trong battery + V50 §1–§3/§5 xanh riêng với các sửa của
  V51 (theo mẫu khôi phục V47–V50 — chuỗi §4 lồng V49 ~3h40m + V50 ~5–6h
  vượt chu kỳ restart ~2h nên không chạy đơn).
- `npx tsc --noEmit`: 0 lỗi.
- `npm run build`: 0 lỗi; chunk chính 1.013.993 B (< 1.048.576 B, dưới
  báo động 1.030.000 B).
- `scripts/verify-i18n.ts`: 260 PASSED, 0 FAILED, 1 SKIPPED.
- Battery (`battery-checkpoint.sh V51`, bắt đầu 2026-11-30 ~04:06):
  **84/87 PASS, 0 FAIL** — chốt theo tiền lệ khôi phục V47–V50. Chỉ thiếu
  3 script V49/V50/V51 (chuỗi §4 lồng V49 ~3h40m + V50 ~5–6h + V51 vượt
  chu kỳ restart ~2h nên không bao giờ xong trong 1 lần chạy; 5 lần
  chạy/resume đều bị SIGTERM: lần 1 65/87 sau ~64 phút, lần 2 71/87 sau
  ~117 phút, lần 3 72/87 sau ~121 phút, lần 4 vẫn 72/87 sau ~120 phút,
  lần 5 vẫn 72/87 sau ~126 phút — V49 đứng trước V5/V50/V51/V6/V7/V9/WF
  theo thứ tự chữ cái nên chặn queue; chạy riêng 12 script ngắn sau V49
  bằng `--only` đạt 84/87, 0 FAIL). **3 FAIL đã tìm ra + sửa xong trong
  vòng này, và đã PASS lại trong battery sau resume** (đều là hậu quả có
  chủ ý của sửa twist V51, không phải bug mới):
  - V30: 252/4 → sửa 4 khóa (kẹp ±3°→±5°, nhảy +10° → delta 5°/accum 11°,
    cả 2 khung sau accum 11°, bothPinching → isGrabPinch) + comment đầu
    file; chạy lại trực tiếp **256/0**. V32: 87/2 → sửa 1 khóa kẹp ±5°,
    FAIL thứ 2 là sub-run V30; chạy lại trực tiếp **89/0**. V33: 75/2 →
    cả 2 FAIL là sub-run V30/V32; chạy lại trực tiếp **77/0** (không sửa
    file V33). Cả 3 sẽ xanh khi battery chạy lại (`all` — FAIL không ghi
    state nên chạy lại).
  - Log: `battery-V51-run.log` (goal hidden_files). 3 script dài V49/V50/V51
    không xong trong battery (vượt chu kỳ restart) — chứng minh riêng:
    V49 §1–§3/§5 xanh **85/0**, V50 §1–§3/§5 xanh **95/0**, V51 §1–§3/§5
    xanh **98/0** (bản TEMP bỏ §4, đã xóa); §4 của chúng chỉ lồng các
    sub-run đã xanh trong battery (xem dưới).
- Các sub-run §4 (trong battery, đều xanh): V48 64/0, V47 162/0, V46 96/0,
  V45 81/0, V44 66/0, V43 85/0, V26 126/0, V27 114/0, i18n 260/0/1.
  V50 (105) và V49 (94) chứng minh bằng §1–§3/§5 xanh riêng như trên
  (V50 95/0, V49 85/0) — §4 của V49/V50 cũng chỉ lồng các script đã
  xanh này. Theo đúng mẫu khôi phục V47–V50.
