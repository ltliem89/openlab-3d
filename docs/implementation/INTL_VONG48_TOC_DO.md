# Vòng 48 — Tốc độ di chuyển tay: sửa cơ chế kẹp→lọc + tune β/kẹp/damp/commit

Ngày: 2026-11-28. Phạm vi ĐÓNG BĂNG: Hội đồng Phiên 15 §1.2 hàng V48.
Nguồn: `PT_NGUYEN_NHAN_TAY_THAT_V46.md` §2 (trễ cộng dồn ~300–500 ms),
`NCKH_TAY_TOC_DO.md` §3/§4/§6 (β, kẹp, damp, commit — thứ tự tune),
`hoi-dong/PHIEN_15/03-ky-thuat.md` KT-15-S-2 (cơ chế kẹp→lọc, phát hiện
mới của Phiên 15), KT-15-S-1 (harness end-to-end), biên bản Phiên 15
§1.2/§6 (tiêu chí M6).

## §1. Tóm tắt — vì sao tay chậm và V48 sửa cái gì

User test tay thật lần 2 (28/11 ~17:17): "di chuyển chậm quá" — tay ảo
đuổi theo tay thật rõ rệt, không phải giật. PT §2.1 liệt kê 5 tầng trễ
cộng dồn (~300–500 ms) nhưng chưa nêu tương tác NỐI TIẾP giữa 2 tầng:
KT-15-S-2 chứng minh bằng code thật rằng thứ tự kẹp→lọc trong `trackHand`
bóp tốc độ hiệu dụng xuống còn `alpha × tốc độ kẹp` — Z ~0,094 m/s,
X ~0,172 m/s ở 30 fps (thay vì 1,0 m/s như kẹp ghi). Đi hết chiều sâu
bàn (0,975 m) cần ~10 s ở tốc độ tối đa; đi hết chiều rộng bàn (2,4 m)
cần ~14 s. Đây là cơ chế chi phối tốc độ tay, không phải một hằng số.

**Cơ chế lỗi (đã đọc code + đo bằng sweep code thật):** `stepHandPoint`
cũ kẹp delta `(raw − điểm-đã-lọc)` — đích kẹp luôn neo vào đầu ra đã lọc,
nên đích chỉ được phép đi trước đầu ra tối đa một bước kẹp (33 mm/khung
ở 30 fps), rồi lọc One Euro chỉ lấy `alpha` phần của bước đó mỗi khung.
Nới kẹp một mình không đủ: sweep cho thấy kẹp 1,0 → 1,5 m/s mà giữ
nguyên cơ chế cũ thì tốc độ hiệu dụng X chỉ lên 0,172 → 0,258 m/s
(= 0,172 × 1,5 — đúng hệ số KT-15-S-2 dự đoán), bước nhảy Z 0 → −0,40 m
vẫn cần ~2,9 s mới tới 90%.

**Cơ chế sửa (V48 chọn phương án "kẹp theo gốc đích-đã-kẹp", 1 trong 3
phương án KT-15-S-2 nêu — xem §5 mục 1 vì sao không chọn 2 phương án
kia):** `stepHandPoint(prevClamped, raw, …)` trả `{ point, clamped }` —
gốc kẹp là ĐÍCH ĐÃ KẸP của khung trước, không phải điểm đã lọc. Đích đã
kẹp đuổi raw đúng tốc độ kẹp (1,5 m/s); lọc One Euro chỉ làm mượt đích
đó (trễ pha τ, không còn nhân tốc độ). Panel giữ `slot.lastClamped`
riêng với `slot.lastPoint` (điểm đã lọc vẫn là nguồn cho tay ảo/intent,
không đổi).

**Tune theo thứ tự (Phiên 15 §1.2 + NCKH #2 §6.2), đo lại bằng harness
sau mỗi bước — số đo bằng code thật (sweep `/tmp/sweep-v48.ts`, đã lưu
kết quả dưới đây; file tạm có thể mất sau restart, số đo ghi lại đầy đủ
trong doc này):**

| Bước | Thay đổi | Số đo harness (30 fps) |
|---|---|---|
| 0. Cơ chế cũ (đối chứng) | kẹp theo điểm đã lọc, β = 0, kẹp 1,0 | Z t90 > 3.960 ms (sau 120 khung mới tới −0,369 m); X t90 > 3.960 ms (mới tới 0,674 m); dốc 2 m/s → v hiệu dụng 0,172 m/s |
| 0b. Chỉ nới kẹp (đối chứng) | cơ chế cũ, kẹp 1,5 | Z t90 = 2.937 ms; dốc 2 m/s → v hiệu dụng 0,258 m/s — chứng minh nới kẹp một mình KHÔNG đủ |
| 0c. Đối chứng §1a (script V48) | cơ chế cũ, β mới, kẹp 1,5 | Z t90 = 1.287 ms; dốc 2 m/s → v hiệu dụng 0,506 m/s — β mới làm cơ chế cũ nhanh hơn (0,258 → 0,506 m/s) nhưng vẫn chậm gấp ~3 lần cơ chế mới (1,50 m/s / t90 396 ms): chỉ khác thứ tự kẹp→lọc |
| 1. Cơ chế mới | gốc kẹp = đích đã kẹp | (cùng β = 0, kẹp 1,0 — không đo riêng; bước 2 đo gộp) |
| 2. β One Euro | β X/H = 1,0, β Z = 0,5 + trần cutoff 4 Hz (X/H) / 3 Hz (Z) | Z t90 (β mới) nhanh hơn β = 0 ít nhất 300 ms (khóa script §1e); nhiễu lúc dừng không tăng (xem dưới) |
| 3. Kẹp 1,0 → 1,5 m/s (X/Z), cao giữ 0,6 | `HAND_MAX_SPEED_XZ_MPS` | Z t90 = 429 ms; X t90 = 792 ms; dốc 2 m/s → v hiệu dụng 1,504 m/s (bằng tốc độ kẹp) |
| 4. Damp vật λ 14 → 20 | vật cầm damp bằng tay ảo (λ = 20) | Vật tới điểm dừng gần như cùng lúc với tay ảo — đo bằng clip M6-b ở nghiệm thu (chưa đo, xem §6) |
| 5. Commit 100 → 50 ms | `HAND_COMMIT_INTERVAL_MS` (move + rotate) | 8 sự kiện 'move' cách 20 ms → đúng 3 commit (1000/1050/1100); độ cũ logic lúc buông ≤ 50 ms (khóa script §3) |

**Số đo hồi quy độ mượt (M6-a, tay yên — ngưỡng Phiên 15 §6):** raw X
rung ±5 mm → stddev 0,40 mm, đỉnh-đỉnh 1,23 mm (ngưỡng X/H < 5 mm);
raw Z rung ±30 mm → stddev 1,32 mm, đỉnh-đỉnh 4,27 mm (ngưỡng Z <
10 mm). β mới KHÔNG khuếch đại nhiễu lúc dừng trên cả 2 trục.
Overshoot bước X 0 → 1,2 m = 0,00 cm (ngưỡng < 2 cm). Máy hạ cấp
15 Hz (dt = 66 ms): Z t90 = 528 ms, X t90 = 858 ms (giới hạn nới trong
script §1h). Trần cutoff: cú nhảy landmark 10 m — có trần 4 Hz thì khung
đầu chỉ đi 4,53 m, không trần thì đi 9,17 m (khóa script §1j).

**D0(a) — đã có đáp án (user gửi 3 ảnh HUD 28/11 ~20:21, lúc hiện 1 lúc
hiện 2 tay):** median inference **29/49/54 ms** (dao động mạnh, 2/3 lần
trên ngưỡng cổng 40 ms), delegate GPU, độ phân giải 640×480, latencyMs
1 ms cả 3 lần (KHÔNG phải trễ thật — chỉ đo dispatch→render), bỏ khung
0/22/99, FPS 17–32. Máy user nằm trong vùng chết 40–50 ms: cổng 2 tay
mở ngắt quãng, khớp "lúc hiện 1 lúc hiện 2". **Hệ quả cho V48:** median
có 1/3 mẫu > 50 ms (ngưỡng bỏ khung) — theo quyết định Phiên 15, nếu
median inference > 50 ms thì giảm tải inference TRƯỚC khi tăng gain map.
V48 KHÔNG tăng gain map (chỉ sửa cơ chế kẹp→lọc + β/kẹp/damp/commit theo
phạm vi đóng băng) và KHÔNG đổi thang hạ cấp — đảo thứ tự nấc hạ cấp là
thay đổi lớn, NCKH #2 §6.2 bước 5 yêu cầu vòng riêng + đo lại toàn bộ
M6, không làm cùng lúc với bước 1–4. Trạng thái median dao động quanh
ngưỡng được ghi lại ở đây để V50 (zoom) và vòng hạ cấp sau này dùng.

Đừng đụng (giữ nguyên): zoom tracker/cổng 40 ms (V50), twist xoay vật,
xoay khung nhìn (V51), guard/solver/rubric, teacher guide, bestD 0,2 m,
`speedScale` = 0,5 khi cầm 2 tay (thiết kế an toàn — kẹp 1,5 m/s thì cầm
2 tay tối đa 0,75 m/s), holdMs chụm 150 ms / buông 100 ms (trễ cố ý
chống cầm/buông nhầm), `App.tsx` trước :2784.

## §2. Bảng đếm dòng chạm

Quy ước (theo V39): dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa trong-câu
0 dòng mới; khối viết lại tính theo dòng mới.

| File | Dòng chạm | Nội dung |
| --- | --- | --- |
| `src/hand-tracking/handMath.ts` | 54 | `OneEuroFilter` 7 (comment 5 + param `maxCutoff` 1 + công thức cutoff 1); comment + const kẹp XZ 5; `HAND_COMMIT_INTERVAL_MS` mới 5; `HandPointStep` mới 8; `stepHandPoint` comment cơ chế 11 + hàm 18 |
| `src/components/hand-tracking/HandCameraPanel.tsx` | 17 | `HandSlotState.lastClamped` 1 + init 1 + filter β/trần 3 + comment `trackHand` 2 + gọi `stepHandPoint` + ghi `lastClamped`/`point` 10 |
| `src/three-runtime/LabViewport3D.tsx` | 4 | Damp vật cầm λ 14 → 20 (3 dòng) + comment 1 |
| `src/hand-tracking/handSession.ts` | 3 | Import `HAND_COMMIT_INTERVAL_MS` 1 + nhịp commit move/rotate 100 → 50 ms (2 dòng) |
| `scripts/verify-vong48-toc-do.ts` | 510 | Script mới (§1–§5, 64 check: §1 17 + §2 21 + §3 5 + §4 8 + §5 13; runScript KHÔNG timeout) |
| `scripts/verify-vong28-hand-perf.ts` | 20 | §9 viết lại: khóa β = 0 cũ → khóa β/trần V48 |
| `scripts/verify-vong47-lay-do-ke.ts` | 9 | T-3 theo chữ ký `stepHandPoint` mới (`{ point, clamped }`) |
| `scripts/verify-vong30-hand-gd5.ts` | 1 | Khóa commit yaw 100 ms → `HAND_COMMIT_INTERVAL_MS` |
| `scripts/verify-vong26-hand-depth.ts` | 1 | :206 khóa kẹp mới 0,0495 m (1,5 m/s × 33 ms) |
| `scripts/verify-vong27-hand-two.ts` | 3 | §5 khóa kẹp mới (đơn 0,15 m / đôi 0,075 m) |
| `scripts/verify-vong32-rotate-race.ts` | 1 | Khóa V28 = 69 (V28 §9 viết lại) |
| `scripts/verify-vong33-a2-shelf.ts` | 1 | Khóa V28 = 69 (V28 §9 viết lại) |
| `scripts/verify-vong40-n2.ts` + `verify-vong41-a3.ts` + `verify-vong42-wf05-step2.ts` + `verify-vong43-solver.ts` + `verify-vong44-phm.ts` + `verify-vong45-rotate-toast.ts` + `verify-vong46-tay-t1.ts` + `verify-vong47-lay-do-ke.ts` | 23 | Khóa battery 83/83 → 84/84 (V40 2, V41 2, V42 1, V43 3, V44 4, V45 5, V46 4, V47 2) + chunk mới 1.008.587 B ở V44/V45/V46 |
| `../goals/.../GOAL.md` | 4 | Header + dòng trạng thái lên V48 + battery 84/84 + chunk mới + mục V48 |
| `docs/implementation/HAND_ROADMAP_IRONMAN.md` | 2 | :3/:4 lên V48 + battery 84/84 + chunk mới |
| **Tổng** | **653** | 21 file (không tính doc vòng này) |
| (chưa tính) | doc vòng này `INTL_VONG48_TOC_DO.md` | Ghi chép kiểm chứng, không tính vào dòng chạm triển khai |

Không chạm: `App.tsx` trước :2784 (0 dòng — địa chỉ chuẩn :2709/:1733
nguyên), zoom tracker/cổng 40 ms, twist xoay vật, xoay khung nhìn,
guard/solver/rubric, teacher guide, bestD 0,2 m, `MA_TRAN_WF_TAY.md`
(giữ 46/46, không thêm mục đo mới).

## §3. Kiểm chứng runtime (script V48)

Script `scripts/verify-vong48-toc-do.ts`: **xem §7** — 5 mục (§1–§5).

- §1 Harness đầu-cuối qua chuỗi thật (KT-15-S-1/S-2): dãy điểm thô theo
  thời gian → `stepHandPoint` thật → điểm đã lọc; KHÔNG tự điền điểm tay
  lý tưởng. §1a đối chứng cơ chế cũ (cùng hằng số mới β + kẹp 1,5, chỉ
  khác thứ tự) — v hiệu dụng dốc 2 m/s < 0,6 m/s (đo 0,506) + Z t90 >
  1 s (đo 1.287 ms); β mới làm cơ chế cũ nhanh hơn số sweep β = 0
  (0,258 m/s / 2.937 ms) nhưng vẫn chậm gấp ~3 lần cơ chế mới. §1b–1c bước nhảy
  qua cơ chế mới @33 ms: Z 0 → −0,40 m t90 ≤ 500 ms, X 0 → 1,2 m t90 ≤
  2 s (dùng −0,40 m thay −0,45 m vì raw.z = −0,45 kích hoạt miễn trừ dính
  kệ V47 — trường hợp −0,45 khóa riêng ở §1i). §1d dốc 2 m/s v hiệu dụng
  ≥ 1,4 m/s + tới đích 1,98 m. §1e β có tác dụng (t90 β mới nhanh hơn
  β = 0 ít nhất 300 ms). §1f nhiễu lúc dừng M6-a (X stddev < 5 mm, Z
  stddev < 10 mm). §1g overshoot < 2 cm. §1h máy hạ cấp 15 Hz (Z t90 ≤
  600 ms, X t90 ≤ 1 s). §1i miễn trừ dính kệ V47 qua chữ ký mới (T-3 hồi
  quy: khung đầu −0,450 m, 10 khung vẫn ở mặt phẳng kệ). §1j trần cutoff
  (nhảy 10 m: có trần < 5 m, không trần > 9 m).
- §2 Hằng số + nối dây tĩnh: kẹp X/Z 1,5, cao 0,6, commit 50 ms; panel
  filter β/trần; `lastClamped` + nối dây `stepped`; `handSession` 2
  nhánh commit theo hằng số, không còn literal 100 ms; viewport damp vật
  20, kéo chuột giữ 14.
- §3 Nhịp commit runtime: 8 sự kiện 'move' cách 20 ms → đúng 3
  commit-position (1000/1050/1100) + commit cuối 1100 ms (độ cũ lúc buông
  1120 chỉ 20 ms); 8 sự kiện 'rotate' → đúng 3 commit-rotation.
- §4 Hồi quy sub-run: V47 162, V46 95, V45 81, V44 66, V43 85, V26 126,
  V27 114, i18n 260 (xem §7 — toàn bộ exit 0; timeout sub-run 3.600 s
  vì V47 chạy rời ~45 phút, V46 > 15 phút — lần chạy run1 bị giết ở
  900 s dù code đúng).
- §5 Doc + GOAL/roadmap + ma trận: đúng 1 doc INTL_VONG48, không chuỗi
  cấm, nhắc M6 "chưa đo" + D0(a) 29/49/54; chunk tính từ dist/ thực tế;
  GOAL/roadmap lên V48 + battery 84/84 + chunk mới; ma trận giữ 46/46.

## §4. Kiểm trigger điều lệ §6

- (a) Vòng dời code / không đưa được mục doc: KHÔNG — vòng đưa đủ code +
  doc vòng này + cập nhật GOAL/roadmap/ma trận.
- (b) ≥ 2 địa chỉ chết mới / nguyên nhân gốc khác nhau: KHÔNG — 0 địa
  chỉ chết mới; địa chỉ chuẩn App.tsx :2709/:1733 nguyên (script §5
  không chạm App.tsx trước :2784); `App.tsx` 0 dòng chạm.
- (c) ≥ 5 tham chiếu sống tới số dòng cũ: KHÔNG — tham chiếu dòng trong
  doc này đều đo lại sau V48; khóa dòng trong script cũ chỉ đổi chuỗi
  khóa (V28 §9, V30 commit, V47 T-3, V26:206, V27 §5), không đổi số
  dòng tham chiếu.
- Kết luận: **trigger KHÔNG kích hoạt** — không kéo vòng doc sớm.

## §5. Lệch khỏi thiết kế (kèm bằng chứng)

1. **Chọn phương án kẹp-theo-đích-đã-kẹp (M1), không chọn lọc-trước-rồi-kẹp
   (M2).** KT-15-S-2 nêu 3 phương án (lọc trước rồi kẹp / kẹp delta thô
   theo thời gian thực / tăng cutoff). Sweep đo cả 2 phương án đầu bằng
   code thật ở kẹp 1,5 m/s: bước nhảy Z t90 M1 = 429 ms, M2 = 330 ms;
   bước nhảy X t90 M1 = 792 ms, M2 = 759 ms; dốc 2 m/s cả 2 đều 1,50 m/s;
   nhiễu lúc dừng và overshoot cả 2 giống nhau (stddev X 0,40 mm,
   overshoot 0,00 cm). M2 nhanh hơn một chút ở bước nhảy vì lọc thấy
   bước nhảy đủ ngay khung đầu (dxHat vọt → cutoff mở). Nhưng M2 đưa
   điểm THÔ trực tiếp vào lọc: cú nhảy landmark (nhiễu, mất dấu 1 khung)
   đi thẳng vào dxHat, mở cutoff đúng lúc nhiễu nhất — đúng vòng phản
   hồi NCKH #2 §3.3 cảnh báo (nhiễu → dxHat lớn → cutoff mở → nhiễu đi
   qua nhiều hơn). M1 giữ kẹp TRƯỚC lọc nên bước vào lọc mỗi khung ≤
   kẹp × dt — dxHat bị chặn bởi tốc độ kẹp, trần cutoff không bao giờ
   chạm trong vận hành thường (cutoff_Z ≤ 0,5 + 0,5 × 1,5 = 1,25 Hz < 3;
   cutoff_X ≤ 1,0 + 1,0 × 1,5 = 2,5 Hz < 4 — tính được từ hằng số, không
   phải ước lượng). M1 chậm hơn M2 99 ms ở bước nhảy Z nhưng an toàn hơn
   với nhiễu — và cả 2 đều qua khóa KT (Z t90 ≤ 500 ms). Đổi cơ chế sau
   này (nếu M5/M6 cho thấy cần nhanh hơn nữa) thì đo lại bằng cùng
   harness này.
2. **Trần cutoff đưa vào class `OneEuroFilter` (tham số thứ 4, mặc định
   không trần), không chỉ ghi trong panel.** NCKH #2 §3.2 yêu cầu "bắt
   buộc thêm trần cutoff" — đặt ở class thì mọi caller dùng β đều được
   bảo vệ, không riêng panel. Caller cũ `new OneEuroFilter()` /
   `new OneEuroFilter(0.5)` giữ nguyên hành vi (trần = vô cực).
3. **Commit rotate cũng rút 100 → 50 ms (chung hằng số
   `HAND_COMMIT_INTERVAL_MS` với move).** Phạm vi đóng băng viết "commit
   100 → 50 ms" không phân biệt move/rotate; NCKH #2 §4.2 nêu cả 2 nhánh
   cùng commit thưa 100 ms. Một hằng số chung giữ 2 nhịp đồng bộ (khỏi
   lệch nhau gây commit-position và commit-rotation so le). Khóa V30 cũ
   ("commit yaw thưa 100 ms") cập nhật sang hằng số mới.
4. **Không làm NCKH #2 §6.2 bước 5 (đảo thứ tự nấc hạ cấp) và bước 6 (Web
   Worker).** Bước 5 là thay đổi lớn (đổi thứ tự quyết định trong
   `decideHandDegradation` + `HandTrackingController.loop()`), NCKH yêu
   cầu vòng riêng + đo lại toàn bộ M6 — không làm cùng lúc với bước 1–4.
   Bước 6 chỉ mở khi cổng Worker mở trên máy thật (đòi `latencyMs` >
   250 ms — với cách đo `latencyMs` hiện tại gần như không bao giờ đúng;
   sửa cách đo là việc của vòng đo, không phải vòng tốc độ). Cả 2 ghi
   lại ở đây để vòng sau không tưởng V48 đã làm.
5. **Không đổi `HAND_MAX_SPEED_H_MPS` (giữ 0,6 m/s) và không nới kẹp lên
   2,0 m/s.** NCKH #2 §4.1 bước 2 (lên 2,0 m/s) chỉ làm "nếu M6-c cho
   thấy tay thường xuyên vượt 1,5 m/s" — chưa có số M6-c (vận tốc tay
   thật) nên dừng ở 1,5 m/s theo phạm vi đóng băng. Cao giữ 0,6 m/s vì
   trục cao đã có kẹp riêng + dải cao hẹp (0–0,35 m).
6. **V28 §9 viết lại (khóa β = 0 cũ bị thay thế).** Khóa cũ ("panel không
   truyền beta khi tạo bộ lọc") ra đời khi chưa có số đo (HAND_GD4_PERF
   §6.4: giữ β = 0 vì chưa đo). V48 là vòng tune có đo bằng harness —
   khóa mới ghi giá trị β/trần cụ thể để không ai tune lén sau này.
   Mặc định constructor `beta = 0` giữ nguyên (chỉ panel truyền β mới).
7. **Khóa cũ V26/V27 theo kẹp mới.** V26:206 (`|dx| ≤ 0,033` →
   `≤ 0,0495`, 1,5 m/s × 33 ms) và V27 §5 (`clampHandDelta` đơn 0,1 m →
   0,15 m, đôi 0,05 m → 0,075 m; dy giữ 0,06 m / 0,03 m vì kẹp cao
   không đổi 0,6 m/s). Số check giữ nguyên (V26 126, V27 114) — chỉ đổi
   giá trị khóa theo hằng số mới có chủ ý. Script V48 §2 khóa luôn 2
   giá trị mới này, §4 chạy thêm sub-run V27 114 (tổng §4 = 8 sub-run).
8. **V28 §9 viết lại làm tổng V28 66 → 69 (+3 check) — khóa V28 trong
   V32/V33 phải đổi theo.** §9 cũ có 2 check (khóa β = 0); §9 mới có 5
   check (β/trần từng trục + mặc định β = 0 + maxCutoff). V32:514 và
   V33:549 khóa `expected: 66` nên vỡ (V32 88/1, V33 vỡ theo) rồi lan
   lên V34 (87/2) → V39 (61/1) → V40 → V41 (51/2) → V43 (81/4) →
   V44 (63/3) → V45 (78/3) → V46 (92/3) → V47 (157/5 ở lần chạy nền
   đầu — cùng gốc với 2 khóa kẹp V26/V27, xem §1). Đã sửa V32/V33 sang
   `expected: 69`; chạy lại trực tiếp: V32 **89/0**, V33 **77/0**,
   V34 **89/0**, V39 **62/0**. Script V48 §2 khóa luôn 2 giá trị 69 này.
9. **runScript của script V48 KHÔNG đặt timeout (bỏ timeout 3.600 s).**
   Các script cũ V40–V47 đều để execSync chờ vô hạn; timeout cố định
   chỉ giết các chạy đúng khi battery lồng nhau đã quá chậm: V47 bị
   giết ở 900 s (run1) rồi ở 3.600 s (run3) dù code đúng — V47 chạy
   rời > 60 phút, V46 ~43 phút. Bỏ timeout theo đúng tiền lệ của các
   script cũ; lần chạy cuối (run4) không còn giới hạn này.

### Phát hiện trong lúc kiểm chứng (lần chạy V47 nền, 157/5)

Lần chạy `verify-vong47-lay-do-ke.ts` sau khi sửa xong (trước build) cho
**157 PASSED / 5 FAILED** — 5 check vỡ đều nằm ở §7 sub-run (V46, V45,
V44, V43, V26), và đều truy về đúng 2 khóa cũ của kẹp 1,0 m/s (thay đổi
CÓ CHỦ Ý của V48, xem §5 mục 7):

- V26:206 khóa `|dx| ≤ 0,033` (1,0 m/s × 33 ms) — giá trị thật nay là
  0,0495 m. V26 chạy trực tiếp: 125/1.
- V27 §5 khóa `clampHandDelta` 1,0 m/s (đơn 0,1 m / đôi 0,05 m) — giá trị
  thật nay là 0,15 m / 0,075 m. V27 chạy trực tiếp: 111/3.

Chuỗi lan truyền: V27 vỡ → V32, V33 vỡ (chạy V27 làm sub-run) → V34,
V35, V36, V37 vỡ → V43, V44, V45, V46 vỡ theo cây sub-run; cộng V26 vỡ
trực tiếp = đúng 5 check §7 của V47. Đã sửa 2 khóa (V26:206 →
0,0495 m; V27 §5 → 0,15 m / 0,075 m, số check giữ nguyên 126/114);
chạy lại trực tiếp: V26 **126/0**, V27 **114/0**. Lần chạy V47 đầy đủ
lại nằm trong §4 của script V48 (sub-run V47 162).

## §6. Nghiệm thu M6 + việc còn lại (đo bằng tay thật)

M6 (Phiên 15 §6) chỉ đo được bằng tay thật với học sinh — **chưa đo**
trong vòng này. Script V48 khóa cơ chế + harness bằng số đo code thật
(sweep), không tuyên bố M6 đã đạt:

- M6-b (trễ đầu-cuối đếm khung hình trên clip): trung vị ≤ 5 khung
  (~165 ms ở 30 fps); M6-c − M6-b ≤ 3 khung; cảm nhận "theo kịp tay" ≥
  8/10 lần dừng. Mục tiêu thiết kế < 150 ms giữ nguyên (M6-b ≤ 5 khung
  là phép đo thay thế, lệch ~15 ms + sai số ±1 khung đã ghi ở Phiên 15
  §6). Đo bằng clip: quay tay thật + màn hình cùng lúc, đếm khung từ lúc
  tay cử động tới lúc tay ảo/vật bắt đầu di chuyển.
- M6-a (nhiễu lúc dừng): X/cao < 5 mm, Z < 10 mm — script khóa bằng
  jitter tổng hợp (X 0,40 mm, Z 1,32 mm); đo lại bằng tay thật giữ yên
  5 s ở nghiệm thu.
- M6-d (tỉ lệ khung Z đóng băng > 20% thì β_Z vô nghĩa): chưa đo — cần
  HUD/log đếm khung freezeZ, hiện chưa có; V49 (freezeZ) cân nhắc cùng
  lúc với sửa freezeZ.
- Tác động FPS của commit 50 ms (gấp đôi số commit): chỉ đo được trên
  máy thật — nếu render FPS giảm > 10% sau khi rút commit thì hoàn lại
  100 ms (NCKH #2 §4.2). Ghi vào phiếu đo nghiệm thu.
- D0-3/D0-4/D0-5 vẫn chưa có đáp án (không chặn V48); D0(a) đã có
  (median 29/49/54 ms, cổng 2 tay mở ngắt quãng — V50 đo cổng trước rồi
  mới quyết nới cổng P2 < 60 ms); D0(b) đã có (lật dấu map Z — V49).
- Còn lại cho vòng sau: NCKH §3.3.3 (hạ đóng băng Z (b) thành cảnh báo)
  → V48/V49 cân nhắc khi có số M1 — V48 chưa làm vì cần số nhiễu Z ở vị
  trí gần nhất (M1-Z, thuộc V49); G8 còn lại (tỉ lệ nhảy > 0,45 một khung
  vẫn reset hold — doc V47 §6) → vòng sau; thang hạ cấp (bước 5) +
  Web Worker (bước 6) → vòng riêng sau khi có số M6.

## §7. Kết quả kiểm chứng

- Script V48: **64 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 (lần chạy cuối
  run6, log `hidden_files/v48-run6.log`, ~97 phút). Phân bố: §1 17 + §2 21
  + §3 5 + §4 8 + §5 13 = 64.
- tsc: exit 0. Build: exit 0. Chunk chính `dist/assets/index-*.js`:
  **1.008.587 B** (dưới báo động 1.030.000 B, dưới trần 1.048.576 B).
- i18n: **260/0/1** (chạy trực tiếp + trong §4 run6).
- Sub-run trong §4 run6: V47 162/0, V46 95/0, V45 81/0, V44 66/0, V43 85/0,
  V26 126/0, V27 114/0, i18n 260/0/1.
- Battery: **84/84** exit 0, 0 FAIL (log `hidden_files/battery-v48-run.log`).
- Địa chỉ chuẩn: `case 'commit-slot'` :2709, reconcile `if` :1733 — nguyên
  (App.tsx 0 dòng chạm trong V48).
- Chuỗi cấm trong doc V48: 0 (kiểm bằng grep; dòng này viết né để khỏi tự dính chuỗi).

Lịch sử chạy script V48:

- run1: §1a 2 FAIL (ngưỡng đối chứng cũ — đã sửa, xem §1 hàng 0c) + §4
  V47/V46 FAIL do timeout runScript 900 s (cả 2 chạy > 15 phút).
- run2: §1–§3 41/41, bị runtime restart giết ở ~21 phút trong cây V47.
- run3: §1–§3 41/41; V47 FAIL do timeout 3.600 s (21:46:45); V46 92/3 —
  gốc là khóa V28 = 66 trong V32/V33 (xem §5 mục 8).
- run4: §1–§3 43/43; V47 162/0 PASS; bị restart giết ở ~87 phút trong V46.
- run5: §1–§3 43/43; V47 162/0, V46 95/0, V45 81/0 PASS; bị restart giết
  ở ~93 phút trong V44.
- run6: **64/0 hoàn chỉnh**, exit 0, ~97 phút. Hai lần chạy bị restart
  giết (run4, run5) đều 0 FAIL tới điểm bị giết — lỗi là restart của
  runtime, không phải code.
- Xác nhận trực tiếp ngoài script V48 (sau khi sửa khóa V28): V32 89/0,
  V33 77/0, V34 89/0, V39 62/0, V41 53/0, V46 95/0 (log
  `hidden_files/v46-direct-postfix.log`), V26 126/0, V27 114/0,
  V28 69/0.
- Battery V48 chạy 3 lượt (runner `battery-v48-run.sh`, KHÔNG timeout từng
  script — bài học V48): lượt 1 tới 67/67 rồi bị restart giết trong V44;
  resume 1 tới 71/71 (V47 162/0) rồi bị restart giết trong V48 (~118
  phút); resume 2 chạy xong V48 64/0 + 12 script còn lại → **84/84**.
  Tổng cộng battery: 84 PASS, 0 FAIL. 0 FAIL ở mọi lượt, mọi điểm dừng
  đều do restart runtime, không phải code.
