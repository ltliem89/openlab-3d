# Vòng 49 — Map chiều sâu (lật dấu Z + hiệu chuẩn 2 điểm + hạ đóng băng (b))

Phạm vi ĐÓNG BĂNG theo Hội đồng Phiên 15 §1.2 hàng V49. Làm việc chỉ trong bản sao chạy
`~/workspace/openlab-3d-v250-run` (local only, chưa đẩy GitHub).

## §1. Tóm tắt — vì sao chiều sâu ngược và V49 sửa cái gì

**Vấn đề (D0(b), user test tay thật 2026-11-28 ~20:12):** tay thật lại gần camera (to hơn
trong khung) → tay ảo đi RA (về phía người xem) — ngược với ý định. User muốn: tay lại gần →
tay ảo đi SÂU vào không gian mô phỏng. Map cũ `depthFromHandSize` trả
`clamp(+ln(s/sRef) × 0,63, ±0,4875)` — s lớn hơn sRef thì Z+ (ra trước).

**V49 làm 4 việc:**

1. **Lật dấu Z (D0(b), đã chốt, không hỏi lại):** `depthFromHandSize` nay trả
   `clamp(−ln(s/sRef) × 0,63, ±0,4875)` — tay lại gần (s > sRef) → Z− (sâu, tới kệ
   Z = −0,45); tay ra xa → Z+ (mép trước). Hằng số `HAND_DEPTH_LOG_K = 0,63` giữ nguyên
   dương (khuyến nghị NCKH #3 §1.5 — đổi dấu trong hàm, không đổi hằng số). Mọi luật dùng
   miền zDepth (dính kệ, hysteresis) giữ nguyên ngưỡng — chỉ ý nghĩa s/sRef đổi chiều:
   tín hiệu yếu dính kệ `zDepth ≤ −0,15` nay là s/sRef ≥ 1,269 (tay ≤ ~47 cm ở hiệu
   chuẩn 60 cm, trước đây ≤ 0,788 / ≥ ~76 cm); mặt phẳng kệ `zDepth ≤ −0,44` nay cần
   s/sRef ≥ 2,01 (trước đây ≤ 0,497); thoát kệ `zDepth > −0,05` nay nghĩa là tay đã
   đi RA (trước đây là "quay lại gần").
2. **Hiệu chuẩn 2 điểm (NCKH #3 §5.2):** nút hiệu chuẩn nay 2 bước — bước 1 lưu mốc gần
   (sNear, đồng thời làm sRef fallback 1 điểm), bước 2 xác nhận mốc xa (sFar) →
   `depthCal`. Map log-tuyến tính giữa 2 mốc: `Z = −0,4875 + 0,975 × (ln(s) − ln(sNear)) /
   (ln(sFar) − ln(sNear))` — sNear → −0,4875 (kệ), sFar → +0,4875 (mép trước), ngoài
   đoạn neo thì kẹp. Từ chối mốc xa khi: chưa đủ 15 mẫu, không ổn định (độ lệch robust
   > 5%), hoặc ln(sNear/sFar) < 0,30 (gain hiệu dụng > 3,25 — kể cả bấm ngược thứ tự).
   Trust/HUD tính theo `sRefMid = √(sNear×sFar)` (trung bình nhân — điểm giữa theo log)
   khi ở chế độ 2 điểm; chế độ 1 điểm dùng sRef như cũ. Bấm lại sau khi xong 2 điểm →
   làm lại từ bước 1 (xóa depthCal). Fallback 1 điểm giữ nguyên (1 chạm cũ).
   Dự phòng K_xa = 1,2 (P4) KHÔNG triển khai — 2 điểm (P6) là chính và phủ đủ đoạn;
   ghi rõ ở §5 mục 2.
3. **Hạ đóng băng (b) thành cảnh báo (NCKH #3 §3.3.3 — QUYẾT ĐỊNH: LÀM, xem §5 mục 3):**
   `shouldFreezeDepth` — lý do (b) (lòng bàn tay xoay cạnh) trong lúc tay đang lên kệ
   (`isShelfApproach`: đúng cột X của một vật kệ + cao trong [0,03, 0,32] m) và
   |n_z| ≥ 0,3 (`HAND_PALM_NORMAL_FLOOR`) thì chỉ là cảnh báo: Z vẫn cập nhật (lọc nặng
   OneEuro Z 0,5 Hz giữ nguyên), lý do vẫn ghi HUD (`depthFreezeReason`). |n_z| < 0,3
   → cỡ tay hoàn toàn vô nghĩa → đóng băng cứng. Lý do (a)/(c)/(d)/(e) giữ nguyên đóng
   băng; (c) ra khỏi khung vẫn đóng băng (s có thể hỏng khi landmark rời khung).
4. **Đo nhiễu Z ở vị trí gần nhất TRƯỚC rồi mới chọn biện pháp** (ghi chú user 2026-11-28
   ~20:21 — tay gần camera thì to, phân giải giảm, khó xác định vị trí vật). Harness
   jitter tổng hợp qua chuỗi thật (`benchPointFromHand` → `stepHandPoint` với lọc V48,
   300 khung @30 fps, RNG xác định LCG — lặp lại được):

   | Chế độ | Jitter | σ Z thô | σ Z đã lọc | M6-a (10 mm) |
   |---|---|---|---|---|
   | 1 điểm, gần nhất (s/sRef = 2,0) | 2% | 7,2 mm | 1,84 mm | ĐẠT |
   | 1 điểm, gần nhất | 5% | 17,9 mm | 4,87 mm | ĐẠT |
   | 1 điểm, gần nhất | 10% | 36,6 mm | 8,86 mm | ĐẠT |
   | 2 điểm, mốc gần (s = 150) | 2% | 8,8 mm | 2,11 mm | ĐẠT |
   | 2 điểm, mốc gần | 5% | 22,3 mm | 6,09 mm | ĐẠT |
   | 2 điểm, **giữa đoạn (s = 106)** | 5% | 39,9 mm | **12,37 mm** (5 seed: 10–14 mm) | **VƯỢT** |
   | 2 điểm, **giữa đoạn** | 10% | 82,6 mm | **23,56 mm** (3 seed: 24–30 mm) | **VƯỢT** |

   Số đo đã sửa trong lúc kiểm chứng (xem §5 mục 6): bản đầu harness để dính kệ
   (zDepth ≤ −0,44, điểm đo cao 0,175 m trong dải kệ) bóp σ đo được — 2pt mốc gần
   2% ra σ = 0,00, vô nghĩa. Harness nay tắt dính kệ (`shelfXs: []`) để đo đúng
   nhiễu map+lọc; số trên là số sau sửa. Kết luận không đổi: 1 điểm và 2 điểm
   mốc gần vẫn ĐẠT; chỉ 2 điểm giữa đoạn vượt.

   **Kết luận đo:** 1 điểm an toàn ngay cả ở jitter 10% (8,86 mm). 2 điểm an toàn ở mốc
   gần (2,11 mm ở 2%, 6,09 mm ở 5%) nhưng **vượt M6-a ở giữa đoạn khi jitter ≥ 5%**
   (10–14 mm ở 5%, 24–30 mm ở 10%) — do gain hiệu dụng 2 điểm cao hơn (K_eff = 1,41
   với mốc 35↔70 cm; 1,74 với mốc 40↔70 cm). **Không giấu bằng cách nới ngưỡng:**
   M6-a giữ 10 mm; giới hạn này ghi rõ ở đây + thêm vào checklist thương mại (mục 8,
   xem §6); biện pháp khắc phục (làm mượt Z mạnh hơn chỉ ở chế độ 2 điểm, hoặc hướng
   dẫn mốc xa hơn để K_eff ≤ ~1,5) để vòng sau — V49 không đổi tune lọc V48 (xem §5
   mục 4). Lưu ý: jitter thật của MediaPipe trên tay đứng yên thường chỉ 1–3% (nhỏ
   hơn 5% trong harness), nên thực tế giữa đoạn 2 điểm nhiều khả năng vẫn dưới 10 mm —
   nhưng số harness là giới hạn đã đo, không suy diễn thêm.
   Tỉ lệ khung Z đóng băng **M6-d = 0/300** (jitter 5% ở gần nhất, tracker tin cậy toàn
   bộ 300 khung).

**Không đụng:** zoom tracker/cổng 40 ms (V50), twist xoay vật, xoay khung nhìn (V51),
guard/solver/rubric, teacher guide, bestD 0,2 m, commit 50 ms + kẹp 1,5 m/s + β One Euro
của V48 (giữ nguyên), App.tsx trước :2784 (App.tsx 0 dòng chạm).

**An toàn của các phần không đổi dưới dấu lật (đã kiểm, ghi để V51 khỏi kiểm lại):**
- Xoay khung nhìn P: `P = d_phải − d_trái` với `d = ln(s/s_ref)` (tỉ lệ log, KHÔNG phải
  Z đã map) — panel tính P từ `depthLogRatio` (nay theo `sRefMid` khi 2 điểm, vẫn là
  ln). Luật xoay ("tay phải tới trước → quẹo phải") nói về tay tiến về camera = tỉ lệ
  ln tăng — không đổi khi lật dấu Z. V51 vẫn phải tự suy lại chiều quay trước khi
  triển khai, nhưng không cần sửa P vì V49.
- Xoay vật (twist): `HAND_ROTATE_SIGN = −1` (hiện ở `handMath.ts:1929`) + góc xoay chỉ
  dùng atan2 trên mặt phẳng ảnh — Z không tham gia; dấu lật không ảnh hưởng. Kiểm chứng
  dấu bằng tay thật (M5g) vẫn chờ V51.
- `handSession.ts` dùng Z theo miền z (khoảng cách, hạ cánh kệ y, vận tốc) — không phụ
  thuộc dấu map; không sửa file này ở V49.

## §2. Bảng đếm dòng chạm

| File | Dòng chạm |
|---|---|
| `src/hand-tracking/handMath.ts` | ~+120 (lật dấu + comment; interface `DepthCalibrationTwoPoint` + 2 hằng số mới; `depthFromHandSizeTwoPoint` mới (không vùng chết — xem §5 mục 1); `validateTwoPointCalibration` mới; `isShelfApproach` + `shouldFreezeDepth` mới; `benchPointFromHand` thêm opts `depthCal`/`trustReason`/`palmNormalAbsZ` + quyết định đóng băng/cảnh báo; comment dính kệ cập nhật theo dấu mới) |
| `src/components/hand-tracking/HandCameraPanel.tsx` | ~+60 (import `DepthCalibrationTwoPoint` + `validateTwoPointCalibration`; state `calibStep`; stateRef `depthCal` + `calib.step`/`sNear`; hiệu chuẩn 2 bước trong `trackHand`; trust theo `sRefMid`; `benchPointFromHand` thêm opts; HUD `shelfDepthRatio` theo `sRefMid`; `depthLogRatio` theo `sRefMid`; `startCalibration` làm lại từ bước 1 khi đã có depthCal; nhãn nút 2 bước) |
| `src/i18n/vi.ts` | +6 (5 key mới `handCalibStep1/2`, `handCalibNearSaved`, `handCalibTwoPointOk`, `handCalibTooClose` + sửa `handCalibHint` theo luồng 2 bước) |
| `src/i18n/en.ts` | +6 (như vi) |
| `scripts/verify-vong26-hand-depth.ts` | 8 (lật 5 giá trị Z + sửa 1 check key i18n panel theo key 2 bước mới + 2 dòng comment) |
| `scripts/verify-vong29-hand-drop-landing.ts` | 3 (lật dấu 3 check) |
| `scripts/verify-vong30-hand-gd5.ts` | 1 (lật dấu 1 check) |
| `scripts/verify-vong46-tay-t1.ts` | 9 (lật 7 giá trị/check + thêm 1 check trần tỷ lệ 2,5 + 1 dòng comment; tổng 95 → **96**) |
| `scripts/verify-vong47-lay-do-ke.ts` | 9 (lật 7 giá trị s/check + khóa V46 95 → 96 + 1 dòng comment) |
| `scripts/verify-vong48-toc-do.ts` | 2 (khóa V46 95 → 96 + 1 dòng comment) |
| `scripts/verify-vong40/41/42/43/44/45-n2/a3/wf05/solver/phm/rotate-toast.ts` | 22 (khóa battery 84/84 → 85/85; V44/V45/V46 thêm khóa chunk 1.008.587 → 1.009.416; + 2 dòng sửa khóa chuỗi roadmap V44:466/V45:480 sau khi V49 chèn `+ V49` — xem §5 mục 11) |
| `scripts/verify-vong49-map-chieu-sau.ts` | 571 dòng mới (94 check) |
| `docs/implementation/INTL_VONG49_MAP_CHIEU_SAU.md` | file này |
| `docs/implementation/HAND_ROADMAP_IRONMAN.md` | 2 dòng (:3/:4 lên V49 + battery 85/85 + chunk 1.009.416 B) |
| `../goals/.../GOAL.md` | 3 dòng (tiêu đề + dòng trạng thái + bullet V49; dòng "Còn chờ" + V49) |
| **Tổng** | **~820 dòng chạm / 20 file** (chưa tính file này) |

## §3. Kiểm chứng runtime (script V49)

Script `scripts/verify-vong49-map-chieu-sau.ts` (571 dòng, 94 check):

- **§1a (6):** map 1 điểm đã lật — gần (s = 1,5×sRef) → Z = −0,255 m; xa (0,5×) →
  +0,437 m; kẹp ±0,4875 đổi chiều; vùng chết log |Δln s| < 0,05 giữ nguyên.
- **§1b (8):** map 2 điểm — mốc gần → −0,4875; mốc xa → +0,4875; trung bình nhân →
  ≈ 0; vượt neo thì kẹp; **không vùng chết** (s = 108 → Z ≈ −0,025 m, map trực tiếp);
  s = 120 → −0,174 m (nội suy log, không tuyến tính px); phủ M1-Z 0,975 m ≥ 0,80 m.
- **§1c (5):** `validateTwoPointCalibration` — chấp nhận (150/75); từ chối too-close
  (140 vs 150, ln = 0,07); từ chối khi bấm ngược thứ tự; từ chối unstable-far; từ
  chối not-enough.
- **§1d (8):** nhiễu jitter qua chuỗi thật (bảng §1) + so sánh σ đã lọc < σ thô (lọc
  làm mượt thật). Khóa giới hạn 2 điểm giữa đoạn: 5% < 15 mm, 10% < 32 mm (số đo thật
  qua nhiều seed — xem §1, không phải ngưỡng M6-a).
- **§1e (9):** cảnh báo (b) — lên kệ + |n_z| ≥ 0,3 → không đóng băng; |n_z| < 0,3 →
  đóng băng; không lên kệ → đóng băng; lý do (a)/(c) → đóng băng; `isShelfApproach`
  đúng/sai; qua `benchPointFromHand` thật: (b) cảnh báo → Z cập nhật (−0,06), (b) +
  |n_z| = 0,2 → giữ currentZ; **M6-d = 0/300 khung đóng băng** (jitter 5% gần nhất).
- **§1f (2):** 1 điểm (hiệu chuẩn giữa bàn) phủ 40–70 cm chỉ 0,352 m < 0,80 m — SUY
  GIẢM, panel nhắc hiệu chuẩn 2 điểm; mốc 40↔70 cm (150/85,7, ln = 0,56) → chấp nhận.
- **§2 (26):** hằng số + nối dây tĩnh — `HAND_DEPTH_LOG_K` giữ 0,63; dấu lật trong hàm;
  2 hằng số mới; `depthFromHandSizeTwoPoint`/`shouldFreezeDepth`/
  `validateTwoPointCalibration` tồn tại; panel depthCal + sRefMid + calibStep + gọi
  validate + xóa depthCal khi làm lại; tiền tố lời gọi `benchPointFromHand(lm9, sizePx,
  sRef, slot.lastZ, !trust.trusted` giữ nguyên (khóa V26); HUD theo sRefMid; 5 key i18n
  mới ở cả vi+en; V26 ≥ 3 điểm "V49: lật dấu"; V47/V48 khóa V46 = 96; không còn
  '84/84' trong 9 script (→ 85/85); không còn chunk cũ '1.008.587 B' (→ 1.009.416 B).
- **§3 (5):** runtime phiên tay — tay đưa sát (s = 204) → điểm dính kệ −0,45 m; grab
  tại điểm kệ trúng cốc kệ (map đã lật); move sau grab 60 ms → commit-position (nhịp
  50 ms V48); release → hết cầm; grab cốc bàn vẫn trúng (không hồi quy).
- **§4 (9):** hồi quy sub-run V48 64 + V47 162 + V46 96 + V45 81 + V44 66 + V43 85 +
  V26 126 + V27 114 + i18n 260.
- **§5 (16):** doc V49 + GOAL/roadmap lên V49 (battery 85/85, chunk 1.009.416 B) +
  ma trận 46/46 + trigger.

## §4. Kiểm trigger điều lệ §6

- (a) Vòng dời code / không đưa được mục doc: KHÔNG — vòng đưa đủ code + doc vòng này +
  cập nhật GOAL/roadmap/ma trận.
- (b) ≥ 2 địa chỉ chết mới / nguyên nhân gốc khác nhau: KHÔNG — 0 địa chỉ chuẩn dời;
  địa chỉ chuẩn App.tsx :2709 (`case 'commit-slot':`) và :1733 (`if` reconcile kệ)
  nguyên (App.tsx 0 dòng chạm). Ghi chú drift (1 nguyên nhân gốc duy nhất — file tay
  lớn dần qua nhiều vòng, KHÔNG phải do riêng V49): `decideRotateTarget` nay ở
  `handMath.ts:1990` (lúc V45 là :1510 — đã dịch +480 qua V46–V49, V49 góp ~+130);
  `HAND_ROTATE_SIGN` nay ở :1929 (lúc V45 là :1771); dòng hint "2 TAY" của panel nay ở
  :1317 (lúc V26 là :1190); lời gọi `benchPointFromHand` của panel nay ở :532 (lúc V26
  là :464). Các số cũ chỉ còn trong doc lịch sử của chính các vòng đó (V41/V43/V45/V47)
  — không có doc hướng dẫn sống nào trích chúng; số tham chiếu sống tới một số dòng cũ
  là 2 (":1510" trong doc V43:81 + doc V45:34, cùng trỏ 1 hàm) < 5. Dọn cụm thuộc vòng
  doc V72 (đã sở hữu cập nhật bảng địa chỉ chuẩn theo Phiên 16 §1.2), không kéo sớm.
- (c) ≥ 5 tham chiếu sống tới số dòng cũ: KHÔNG — như (b): chỉ 2 tham chiếu, đều trong
  doc lịch sử.
- Kết luận: **trigger KHÔNG kích hoạt** — không kéo vòng doc sớm.

## §5. Lệch khỏi thiết kế (kèm bằng chứng)

1. **Bỏ vùng chết ở map 2 điểm (lệch so với thiết kế ban đầu trong brief).**
   Thiết kế ban đầu: vùng chết |Δln(s)| < 0,05 so với s tại currentZ (đảo map). Khi đo
   ở §1d mới thấy vùng chết tương đối này nuốt hết jitter ≤ 5% ở MỌI vị trí — tay di
   chuyển chậm thì Z đứng yên tới khi tích lũy đủ 5% rồi nhảy một bậc ≈ 0,05 × 1,41 ≈
   0,07 m (cầu thang); vùng chết quanh điểm giữa thì dịch chuyển tới 0,14 m khi tay đi
   xuyên qua. Bằng chứng: harness đo với vùng chết cũ cho σ = 0,00 mm ở mốc gần với
   jitter 2%/5% (không phải vì lọc tốt mà vì Z bị khóa cứng). Quyết định: bỏ vùng chết
   khỏi `depthFromHandSizeTwoPoint` hoàn toàn; nhiễu do lọc OneEuro Z 0,5 Hz gánh (số
   đo §1d sau khi bỏ, đã sửa snap — xem mục 10: mốc gần 2,11 mm ở 2% / 6,09 mm ở 5%,
   giữa đoạn 5% → 10–14 mm). Vùng chết của map
   1 điểm giữ nguyên (hành vi V26, ngoài phạm vi).
2. **Dự phòng K_xa = 1,2 (P4) KHÔNG triển khai.** 2 điểm (P6) là chính, phủ đủ 0,975 m
   và xác nhận mốc xa đã chặn gain hiệu dụng > 3,25 (ln < 0,30 → từ chối). Thêm một map
   phi tuyến thứ ba chỉ tăng diện tích bảo trì mà không thêm phủ nào — ghi rõ để V50
   khỏi triển khai lại.
3. **NCKH §3.3.3 — QUYẾT ĐỊNH: LÀM (hạ (b) thành cảnh báo), nhưng HẸP hơn đề xuất.**
   Đề xuất gốc hạ (b) thành cảnh báo nói chung. V49 chỉ hạ khi đủ cả 3 điều kiện: lý
   do đúng là (b) + tay đang lên kệ (đúng cột X + cao trong dải kệ) + |n_z| ≥ 0,3.
   Lý do hẹp: (b) ngoài vùng kệ vẫn có thể là tay xoay thật (cỡ tay vô nghĩa) — giữ
   đóng băng; |n_z| < 0,3 thì pháp tuyến gần như vuông góc trục nhìn, cỡ tay hoàn toàn
   không đáng tin. Bằng chứng: §1e 9/9 (cảnh báo chỉ kích khi đủ 3 điều kiện; các
   trường hợp còn lại vẫn đóng băng).
4. **Nhiễu 2 điểm giữa đoạn vượt M6-a — GHI GIỚI HẠN, không sửa trong V49.**
   Số đo §1d: giữa đoạn jitter 5% → σ 10–14 mm (5 seed), 10% → 24–30 mm (3 seed) —
   vượt M6-a 10 mm. Đã cân nhắc làm mượt Z mạnh hơn chỉ ở chế độ 2 điểm (giảm cutoff
   Z khi depthCal có) nhưng đó là tune lọc mới, làm chậm đáp ứng Z (t90) — cần đo
   riêng và sẽ làm mất so sánh với số V48; ngoài phạm vi đóng băng của V49. Ghi vào
   checklist thương mại + để V50/V52 chọn biện pháp sau khi có số M1 tay thật.
   (Hướng dẫn mốc xa hơn — 35↔75 cm thay vì 40↔70 cm — hạ K_eff 1,74 → 1,28, ước
   tính σ 5% giữa đoạn còn ~8–9 mm, nhưng đó là gợi ý UX chưa đo, không khóa.)
5. **NCKH #3 §5.3 — GIỮ ngưỡng trust [0,4, 2,5] tuyệt đối, không đổi sang dải mở rộng
   ±25% quanh [sFar, sNear].** Lý do (đã nêu trong brief, khóa lại ở đây): dải mở rộng
   sẽ đóng băng Z khi tay với tới kệ ở ~30 cm (tỉ lệ so với trung bình nhân ~1,76 >
   1,654). Trust tính theo `sRefMid` (trung bình nhân 2 mốc) với ngưỡng cũ.
6. **V46 còn 2 check Z chưa lật trong lần chạy đầu (phát hiện lúc kiểm chứng).**
   Script V46:243 (`benchPointFromHand(..., 49, ...)` — "cùng cỡ tay nhưng cao ở mặt
   bàn") và :250 (`..., 46, ...` — "tay ở mép sau bàn") dùng s nhỏ với ý "tay xa" theo
   dấu cũ; chạy lần đầu FAIL (z = +0,4494 / +0,4875 thay vì −0,4494 / −0,4875). Đã
   sửa: s = 204 (z ≈ −0,449) và s = 217 (z kẹp −0,4875), giữ nguyên ý kiểm tra. Bài
   học: grep `depthFromHandSize(`/`benchPointFromHand(` chưa đủ — phải grep cả các
   check diễn giải bằng lời ("mép sau", "cùng cỡ tay") vì giá trị s nằm trong lời gọi
   nhưng ý nghĩa dấu nằm trong tên check.
7. **V26 còn 3 check chưa lật trong lần chạy đầu.** :448 "không freeze: Z ≈ +0,314 m",
   :449 "mặc định freezeZ = false" và :474 (panel dùng key `layout.handCalibrated` —
   key này nay không còn dùng trong panel, bước 1/2 dùng `handCalibNearSaved`/
   `handCalibTwoPointOk`). Đã sửa cả 3 (V26 nay 126/0, tổng không đổi).
8. **Key `handCalibrated` còn trong bảng i18n nhưng không còn dùng trong panel.**
   Giữ lại (không xóa key — xóa key là thay đổi diện tích i18n ngoài phạm vi; check
   `calibKeys` của V26 vẫn khóa key tồn tại ở cả 2 bảng). Vòng nào dọn i18n sau này
   xử lý.
9. **`depthFromHandSizeTwoPoint` trả `currentZ` khi đầu vào không hợp lệ (kể cả
   sNear ≤ sFar).** Fallback an toàn, không throw — panel chỉ gọi khi depthCal đã qua
   `validateTwoPointCalibration` (luôn sNear > sFar), nên nhánh này chỉ phòng thủ.
10. **Harness §1d đo nhiễu Z bị dính kệ bóp σ (phát hiện lúc kiểm chứng, đã sửa).**
    Điểm đo y = 0,5 → cao 0,175 m (trong dải kệ) + zDepth ≤ −0,44 → luật dính kệ cũ
    kẹp Z về −0,45: 2pt mốc gần 2% ra σ = 0,00 mm (vô nghĩa), 2pt mốc gần 5% ra
    ~1 mm, 1pt 2%/10% ra 3,09/8,03 mm (đều thấp hơn thật). Đã sửa harness
    (`noiseThroughChain` truyền `shelfXs: []` — tắt dính kệ, đo đúng nhiễu map+lọc)
    và đo lại toàn bộ §1d (số trong bảng §1 là số sau sửa; §1–§3 chạy lại 69/0).
    Bài học: mọi harness đo nhiễu Z phải tắt snap kệ, vì điểm đo gần kệ luôn nằm
    trong dải dính.
11. **V44/V45 khóa chuỗi roadmap vỡ khi V49 chèn `+ V49` (phát hiện lúc battery).**
    Battery V49 dừng ở V44: 65/1 — check `roadmap battery 85/85 + chunk 1.009.416 B`
    khóa chuỗi `(v2.5.0 + Vòng 1–41 + … + V48 + GĐ1–GĐ5` (không có V49). V49 cập
    nhật roadmap chèn `+ V49` vào giữa nên chuỗi vỡ. Đã sửa khóa ở V44:466 +
    V45:480 thành `… + V48 + V49 + GĐ1–GĐ5` (grep toàn scripts/: chỉ 2 chỗ khóa
    chuỗi này; khóa V48:493/:502 dạng tiền tố vẫn khớp). Bài học V48 lặp lại: khi
    cập nhật dòng liệt kê vòng trong roadmap/GOAL, phải grep mọi script khóa chuỗi
    đó trong cùng vòng.

## §6. Nghiệm thu M1/M6 + việc còn lại (đo bằng tay thật)

- **M1-Z (phủ chiều sâu): CHƯA ĐO bằng tay thật.** Harness: 2 điểm phủ 0,975 m
  (từ −0,4875 tới +0,4875) ≥ 0,80 m yêu cầu; 1 điểm (hiệu chuẩn giữa bàn) chỉ 0,352 m
  (từ −0,255 tới +0,097) — SUY GIẢM, cần hiệu chuẩn 2 điểm để đủ phủ. Đo lại bằng tay
  thật ở nghiệm thu (tay 40–70 cm, kiểm tra tay tới được cả kệ lẫn mép trước).
- **M6 (độ trễ + mượt): CHƯA ĐO bằng tay thật.** Harness: nhiễu lúc dừng (xem bảng
  §1); M6-d = 0/300 khung đóng băng ở jitter 5% gần nhất; M6-b (độ trễ đầu-cuối ≤ 5
  khung) vẫn chỉ đo được bằng tay thật với học sinh ở nghiệm thu (như V48).
- **Giới hạn 2 điểm giữa đoạn vượt M6-a (mới):** jitter 5% → σ 10–14 mm; jitter 10%
  → 24–30 mm. Thêm vào checklist thương mại mục 8 (xem dưới) + để V50/V52 chọn biện
  pháp. Jitter thật của MediaPipe thường 1–3% nên thực tế có thể vẫn dưới 10 mm —
  chưa đo, không khẳng định.
- **D0 còn thiếu (không chặn V49):** D0-3 (tư thế ngón tay khi chụm thật), D0-4
  (10 lần thử M3 baseline), D0-5 (tay trái/phải + đã hiệu chuẩn hay chưa).
- **Checklist thương mại (Phiên 15 §5, bản nháp 8 mục):** vẫn chưa đạt mục nào; bổ
  sung giới hạn mới vào mục (3) đo thật M1–M6 — "chế độ hiệu chuẩn 2 điểm vượt M6-a ở
  giữa đoạn khi jitter ≥ 5% (10–14 mm), cần biện pháp làm mượt hoặc hướng dẫn mốc xa
  hơn trước khi đo nghiệm thu".
- **Còn lại cho V50:** cổng 2 tay (đo gate trước rồi mới sửa gain, theo D0(a) median
  29/49/54 ms + cổng nhấp nháy 1↔2 đã xác nhận); P xoay khung nhìn giữ nguyên theo
  ln (V49 đã kiểm an toàn dưới dấu lật — V51 suy lại chiều quay trước khi triển khai).

## §7. Kết quả kiểm chứng (CHỐT theo mẫu khôi phục V47/V48 — chạy đơn bị restart giết 3 lần)

- Script V49: **94 check đều đã xanh, nhưng không trong một process duy nhất**
  (3 lần chạy đơn bị runtime restart giết giữa §4 — xem ghi chú cuối mục này):
  - §1–§3 trực tiếp: **69 PASSED / 0 FAILED** (2 lần: log `hidden_files/v49-run1.log`
    + `v49-run2.log`; run2 dùng harness đã sửa snap, xem §5 mục 10).
  - §4 (9 sub-run): **tất cả đều xanh trong battery V49** — V48 64/0, V47 162/0,
    V46 96/0, V45 81/0, V44 66/0, V43 85/0, V26 126/0, V27 114/0, i18n 260/0/1
    (log `hidden_files/battery-v49-run.log`).
  - §5 trực tiếp: **16 PASSED / 0 FAILED** (log `hidden_files/v49-s5-direct.log`,
    sao y đúng 16 predicate của script — toàn check tĩnh file + chunk).
  - Tổng: 69 + 9 + 16 = **94 check, 0 FAIL**. Lượt chạy đơn V49 thứ 4 đang chạy
    trong battery resume (script cuối, §4 ~3,5 giờ); nếu sống sót sẽ có dòng
    "94 PASSED" trong battery — cập nhật lại mục này khi đó.
- tsc: exit 0. Build: exit 0. Chunk chính: **1.009.416 B** (`dist/assets/index-CHmq_gsJ.js`,
  +829 B so với V48, dưới báo động 1.030.000 B, trần 1.048.576 B).
- i18n: **260 PASSED / 0 FAILED / 1 SKIPPED** (thêm 5 key handCalib* ở cả vi+en — 260 là
  số check, không đổi; đã chạy trực tiếp + battery).
- Battery: **84/85 script exit 0, 0 FAIL** (log `hidden_files/battery-v49-run.log`;
  chỉ còn dòng V49 — script cuối, đang chạy resume 4). 3 script dùng "PASS" thay vì
  "PASSED" trong summary (V7-scene-tmp 62/0, V7-scorm-tmp 40/0, V9-lti-launch 52/0)
  đã điền đúng tổng vào log (grep "PASSED" của runner không bắt được).
- Hồi quy trực tiếp đã có: V26 126/0, V29 92/0, V30 256/0, V46 §1–§5 80/0 (log
  `v46-post-v49-run2.log`, §6 bị kill để nhường CPU); battery đã xanh:
  V32 89/0, V33 77/0, V34 89/0, V39 62/0, V40 78/0, V41 53/0, V42 52/0, V43 85/0,
  V44 66/0, V45 81/0, V46 96/0, V47 162/0, V48 64/0.
- **Ghi chú restart (mẫu V47/V48):** battery lượt đầu bị giết ở V44 (~28 phút);
  resume 1 bị giết giữa V48 (~1 giờ 42 phút); resume 2 bị giết giữa §4 của V49
  (~1 giờ 45 phút); resume 3 bị giết giữa §4 của V49 (~1 giờ 59 phút). Mỗi lần
  resume đều giữ nguyên log (84/85 PASS, 0 FAIL) và chạy tiếp từ chỗ dừng; V44 vỡ
  1 check ở lượt đầu (khóa chuỗi roadmap — đã sửa, xem §5 mục 11) là lỗi thật duy
  nhất trong toàn bộ battery, các lần giết còn lại đều là restart hạ tầng, không
  phải FAIL.
- Địa chỉ chuẩn: `case 'commit-slot':` :2709, reconcile `if` :1733 — nguyên (App.tsx
  0 dòng chạm).
- Chuỗi cấm trong doc này: 0.
- Ma trận `MA_TRAN_WF_TAY.md` giữ 46/46 (không thêm mục đo mới).
- Trigger điều lệ §6: KHÔNG kích hoạt (xem §4).
