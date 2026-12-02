# Vòng 52 — Trực quan + vật lý (cụm tay)

Phiên 15 §1.2 hàng V52. Tiêu chí: M3-đặt + M5 (hồi quy) + nhảy tâm vật
lúc cầm/buông = 0.

## §1 Tóm tắt

1. **G12 — điểm buông ở cuối cửa sổ xác nhận.** `HandIntentMachine`
   bỏ `releaseStartPoint`: 'release' phát với `input.point` (điểm tay
   lúc phát, sau 100 ms xác nhận) thay vì điểm lúc bắt đầu buông. Tay di
   chuyển trong 100 ms thì điểm cũ lệch tới ~10 cm (rơi sai chỗ/kệ sai).
   Thời gian xác nhận không đổi (100 ms; V26 7a giữ nguyên t=610).
2. **Vật bám mềm vào grabAnchor.** Thêm helper thuần
   `heldVisualTarget(anchor, heldPoint)` (handMath.ts): vị trí vật theo
   `applyGrabDelta` (giữ nguyên độ lệch lúc cầm) + cao độ kẹp [0, 0,35] m
   như logic. Viewport damp vật đang cầm về đích này (λ=20 như cũ), không
   còn damp về `heldPoint` thô (nhảy tâm ≤ 20 cm lúc cầm/buông).
   Neo đi qua effect `dispatch-grab-state`: 'grab' kèm anchor lúc chụm,
   'move' neo lại sau mất dấu > 400 ms thì đẩy neo mới (viewport đồng bộ
   với logic), 'release'/'place'/'tracking-lost' kèm `grabAnchor: null` +
   `drop` (điểm đáp dự đoán). App chuyển tiếp `grabAnchor` + `drop` qua
   event `openlab:hand-grab-state` trên cùng 1 dòng (net 0 — địa chỉ
   chuẩn `commit-slot`:2709 và reconcile kệ :1733 không dời).
3. **Rơi substep (hòa giải Phiên 15 với brief).** Phiên 15 §1.2 nói "bỏ
   kẹp dt 0,05 s" (rơi chậm ~2× ở 10 fps); brief V52 nói "giữ kẹp 0,05 s
   chống xuyên bàn". Hòa giải: dt thật chia thành các substep ≤ 0,05 s
   (`HAND_DROP_MAX_SUBSTEP_S = 0,05`) — thời gian mô phỏng = dt thật
   (buông ở 0,35 m, tick 100 ms → chạm đất sau 3 tick ≈ 267 ms thật)
   mà mỗi bước tích phân vẫn ≤ 0,05 s (không xuyên bàn, kể cả vy =
   −1,0 m/s). Một commit-position mỗi tick như cũ (không nhân commit).
4. **G13 — đáp kệ chỉ đúng vùng kệ.** Vòng đáp kệ kẹp X trong vùng kệ
   (|x| ≤ 0,69 m) suốt quá trình rơi — quán tính ngang mạnh không đẩy
   vật ra khỏi kệ. Buông ngoài vùng (x=0,8) vẫn rơi xuống bàn như cũ.
   Điểm buông ở cuối cửa sổ (mục 1) làm phép thử `isShelfZone` đúng
   lúc, không lệch theo điểm cũ.
5. **Điểm đáp dự đoán + đĩa ma lúc rơi.** `createHandDropSession` tính
   `landing` (cùng nguồn với vị trí đáp thật: tâm verdict / vị trí lưới /
   [x buông, 0,138, −0,450] khi đáp kệ / chỗ R10 / điểm buông + độ trôi).
   Viewport hiện đĩa ma ở điểm đáp trong lúc rơi (1,5 s,
   `HAND_DROP_GHOST_MS`), ẩn vạch nối; đĩa/vạch ma lúc cầm theo ĐÍCH
   VẬT (tx/tz), không theo tay. Điểm đáp dự đoán khớp vị trí đáp thật
   (< 2 cm, harness).
6. **Nhiễu giữa đoạn hiệu chuẩn 2 điểm — đo lại, bác cả 2 ứng viên,
   KHÔNG sửa lọc.** Xem §5 mục 2.
7. **A4 còn lại:** vòng rơi position-only — `stepHandDrop` không bao giờ
   phát `commit-rotation` (khóa bằng harness).

## §2 Bảng đếm

- Script `scripts/verify-vong52-truc-quan-vat-ly.ts`: **95 check** — §1
  harness 43 (§1a G12 6, §1b neo cầm 8, §1c substep 7, §1d G13 6, §1e
  nhiễu giữa đoạn 8, §1f trực quan + A4 8), §2 hằng số + nối dây 19,
  §3 runtime 5, §4 hồi quy sub-run 12, §5 doc + GOAL/roadmap 16.
- i18n: 260/0/1 (không thêm key — 260 là SỐ CHECK, không đổi).
- V26 giữ tổng 126 (đổi 3 check khóa luật cũ: điểm buông + đĩa ma);
  V27 giữ 114 (đổi 2 check đĩa ma); V31 giữ 54 (đổi 1 check tĩnh
  stepDrop sang dạng substep); V48 giữ 64 (đổi 1 check §2: đích damp
  từ heldPoint thô sang tx/ty/tz qua heldVisualTarget — λ = 20 không
  đổi); V30 giữ 256; V29 giữ 92; V32 giữ 89; V33 giữ 77.
- Battery: đích 88/88 script exit 0, 0 FAIL (chạy bằng
  `battery-checkpoint.sh` — xem §7 để biết kết quả thật; §2 chỉ ghi đích).
- Chunk chính: 1.014.702 B (< 1.048.576 B, dưới báo động 1.030.000 B;
  V51 là 1.013.993 B, +709 B).

## §3 Runtime (harness — chưa đo bằng tay thật)

- **G12:** tay di chuyển trong cửa sổ xác nhận (P1 → P2) → release ở
  t=610 với điểm P2; đứng yên → điểm P1; gián đoạn → 1 release duy nhất
  ở t=810 với điểm P2.
- **Neo cầm:** `heldVisualTarget` giữ đúng delta tay (vật (0,3; 0; 0,1)
  + tay đi (0,1; 0; 0,1) → vật (0,4; 0; 0,2)); cao kẹp [0, 0,35] m;
  luật cũ damp về heldPoint thô lệch đích neo 0,14 m (đối chứng).
- **Substep:** buông 0,35 m tick 100 ms → chạm đất tick 3; sau tick 1
  y = 0,2765 m (Euler bán-ẩn, 2 substep × 50 ms — không phải 0,3255 m
  của luật cũ kẹp 50 ms); rơi nhanh vy = −1 m/s từ 0,05 m → đáp ngay
  tick 1, y = 0; đúng 1 commit-position/tick.
- **G13:** buông trong vùng kệ + vx = +0,5 m/s → đáp kệ, |x| ≤ 0,69 m
  suốt vòng rơi; buông x=0,8 → rơi xuống bàn; buông mép kệ x=0,68 +
  vx = +0,5, cao 0,32 m → kẹp X giữ vật ở lại kệ (không kẹp sẽ trôi
  tới ~0,734 m).
- **Điểm đáp:** `drop.landing` khớp vị trí đáp thật < 2 cm (harness).
- **M3 (harness — chưa đo bằng tay thật):** 0 vật lơ lửng (mọi vòng rơi
  đều landed đúng dockY; mất dấu tay → đặt nhẹ, không lơ lửng — luật
  cũ giữ nguyên). **Đo bằng tay thật vẫn "chưa đo"** — script chỉ khóa
  harness; buổi đo tay thật với học sinh ở nghiệm thu mới chốt M3.

## §4 Trigger điều lệ §6

**KHÔNG kích hoạt trigger.** Vòng này không đổi phạm vi đóng băng
(Phiên 15 §1.2 hàng V52), không đổi rubric/guard/solver, không thêm
quyết định cần hội đồng duyệt lại. Bỏ `releaseStartPoint` và đổi đĩa ma
theo đích vật là sửa trong phạm vi đã chốt (G12/G13). Nhiễu giữa đoạn
KHÔNG sửa (bác ứng viên, ghi follow-up §5) nên không đổi quyết định
nào. Lỗi 3 check V26/V27/V31 khóa luật cũ là hồi quy có chủ ý trong
cùng vòng, đã sửa + chạy lại xanh trực tiếp.

## §5 Lệch khỏi thiết kế

1. **Substep thay cho "bỏ kẹp dt" (hòa giải).** Phiên 15 §1.2 hàng V52
   nói "bỏ kẹp dt 0,05 s"; brief V52 nói "giữ kẹp 0,05 s (không rơi
   xuyên bàn khi khung hình trễ)". Hai câu mâu thuẫn nhau nếu đọc theo
   chữ. V52 hòa giải bằng substepping: dt thật chia thành substep
   ≤ 0,05 s — thời gian mô phỏng = dt thật (đạt ý Phiên 15: không rơi
   chậm ~2× ở 10 fps) mà mỗi bước tích phân vẫn ≤ 0,05 s (đạt ý brief:
   không xuyên bàn). Không đổi luật nào khác (commit 50 ms, kẹp tốc
   độ, β One Euro giữ nguyên).
2. **Nhiễu giữa đoạn 2 điểm — ĐO LẠI, bác cả 2 ứng viên, KHÔNG sửa
   lọc (follow-up vòng riêng).** Đo lại bằng đúng harness V49 §1d
   (log `v52-noise-measure.log`):
   - Tái hiện V49 với code hiện tại (minCutoff Z 0,5 Hz): giữa đoạn
     5% → σ 10,25 / 13,65 / 11,10 / 11,16 / 12,64 mm (max 13,65);
     10% → 24,41 / 29,89 / 27,08 mm (max 29,89); mốc gần 5% → 6,09 mm.
     Khớp V49 (10–14 mm / 24–30 mm / 6,09 mm) — lỗi còn nguyên, vượt
     M6-a (10 mm).
   - Ứng viên 1 (hạ minCutoff Z 0,5 → 0,25 Hz chỉ ở chế độ 2 điểm):
     giữa đoạn 5% max 12,32 mm — vẫn > 10 mm (không đạt M6-a); lag
     dốc chậm 0,24 m/s tệ hơn (−40,4 mm so với −34,7 mm). BÁC: chỉ
     giảm σ ~10% mà tốn thêm ~6 mm lag. Nguyên nhân: jitter từng
     khung lớn nên β của One Euro mở cutoff (jitter trông như chuyển
     động thật) — hạ minCutoff gần như không có tác dụng. MinCutoff
     0,2 Hz cũng vậy (max 12,02 mm, lag −41,7 mm).
   - Ứng viên 2 (neo xa hơn 35↔75 cm, sNear/sFar = 150/70, K_eff
     1,28): giữa đoạn 5% max 11,82 mm — vẫn > 10 mm (chỉ giảm ~13%,
     đúng tỉ lệ K_eff). BÁC làm biện pháp đủ.
   - Kết luận: V52 KHÔNG sửa lọc (panel vẫn `filterZ` minCutoff
     0,5 Hz, không có `setMinCutoffHz`) và KHÔNG nới M6-a. Hướng sửa
     thật cần phân biệt jitter với chuyển động (ví dụ: lọc trung vị
     trên cỡ tay trước khi map, hoặc vùng chết trên đạo hàm) — đó là
     thiết kế mới, cần vòng riêng (hoặc hội đồng quyết) — ghi
     follow-up ở đây, không nhét vào V52.
3. **Đĩa ma lúc rơi mờ theo tay ảo.** Đĩa/vạch ma là con của
   `handAvatarGroup` nên mờ theo tay ảo khi tay rời khung (opacity →
   0 sau ~0,4 s). Bình thường tay vẫn trong khung trong ~0,3 s rơi
   nên đĩa hiện đủ lúc cần; nếu tay rút ngay sau khi buông thì đĩa mờ
   theo. Tách đĩa ma ra khỏi group cần vòng sau nếu muốn hiện đủ 1,5 s.
4. **Đích trực quan X/Z không kẹp theo bbox vật.** `heldVisualTarget`
   chỉ kẹp Y [0, 0,35] m; X/Z theo đúng delta tay như hôm nay (logic
   commit kẹp theo bbox mỗi 50 ms, lệch trực quan–logic bị chặn bởi
   một nhịp commit). Không sửa ở V52 — logic là nguồn thật.
5. **Neo cũ khi vật biến mất giữa lúc cầm.** Đường 'move' khi instance
   biến mất (`grab: null`, effects rỗng — hành vi cũ) không đẩy
   `dispatch-grab-state` nên viewport giữ neo cũ tới lần cầm/buông
   sau. Hiếm (chỉ khi xóa vật giữa lúc cầm); vật đã biến mất khỏi
   scene nên nhánh damp không vẽ gì. Ghi nhận, không sửa ở V52.
6. **Sửa 3 check V26/V27/V31 khóa luật cũ (hồi quy có chủ ý, giữ
   tổng):** V26:270 điểm buông (đầu → cuối cửa sổ) + 2 check đĩa ma
   (§2: đếm ghostDisc ×4/ghostLine ×5 → ×6/×6, đĩa theo đích vật);
   V27 2 check đĩa ma tương tự; V31:507 stepDrop sang dạng substep
   (`stepDrop(y - drop.dockY, vy, subDt, …)`). Tổng giữ nguyên
   126/114/54. Chạy lại trực tiếp: V26 126/0, V27 114/0, V31 54/0,
   V32 89/0 (sub-run V27/V31 xanh), V33 77/0, V30 256/0, V29 92/0.
7. **Lỗi tìm ra lúc viết harness (đã sửa trong vòng):** (a) stepDrop
   là Euler bán-ẩn — kỳ vọng y sau tick 100 ms đầu phải là 0,2765 m
   (2 substep × 50 ms), không phải 0,301 m (Euler tường minh); (b)
   vật kệ đo bằng vị trí HIỂN THỊ (slotX reconcile — 1 vật trên kệ
   thì hiển thị ở x=0) nên test G13 phải cầm ở x=0, và vật kệ hiển
   thị tối đa |x| = 0,62 m nên test mép kệ x=0,68 phải cầm cốc bàn
   mang lên kệ (không cầm vật kệ ở 0,68 được).
8. **Hồi quy V48 tìm ra trong battery (đã sửa, giữ tổng 64):** check
   §2 V48 khóa literal damp về heldPoint thô (`p.x` / `BENCH_SURFACE_Y
   + p.heightM` / `p.z`, λ = 20) — V52 đổi đích damp sang tx/ty/tz
   (qua heldVisualTarget) nên check fail (battery 63/1 lúc 20:54).
   λ = 20 không đổi, chỉ đổi biến đích; đã cập nhật check khóa dạng
   mới + nguồn đích `heldVisualTarget(anchor, hp)`. Chạy lại riêng
   (bản TEMP bỏ §4): **56/0** (§1–§3+§5; §4 lồng các script đã xanh
   riêng). V42 thoáng qua 51/1 lúc 14:40 cũng đã xanh lại 52/0 trong
   battery (không phải hồi quy — V42 không khóa gì V52 sửa).
9. **Bài học battery (nhóm 4 alphabet):** runner sắp xếp alphabet
   nên nhóm 4 chứa cả V48–V52 lẫn 12 script nhanh V5/V6/V7/V9/WF —
   chuỗi lồng V49/V50/V51/V52 chặn đường vào các script nhanh. Cách
   gỡ (đã dùng, xong trong 19 giây): batch `--only` với pattern
   CHÍNH XÁC có dấu gạch (`vong5-,vong6-,vong7-,vong7.ts,vong9-,
   wf07,wf09`). Pattern thô `vong5` khớp nhầm cả V50/V51/V52 (substring)
   — batch đó bị kẹt trong chuỗi lồng V50 và phải giết (kill cả cây
   process, đã sạch 0 process sót). Các vòng sau dùng mẫu này khi
   cần lấp script nhanh sau chuỗi lồng.

## §6 Nghiệm thu M3 + việc còn lại

- **M3 (harness — chưa đo bằng tay thật):** 0 vật lơ lửng; đặt lên kệ
  đúng vùng (G13); điểm buông cuối cửa sổ (G12); điểm đáp dự đoán
  khớp đáp thật < 2 cm. **Đo bằng tay thật vẫn "chưa đo"** — script
  chỉ khóa harness; buổi đo tay thật với học sinh ở nghiệm thu (cùng
  buổi D-46) mới chốt M3. M5 hồi quy qua §4 (V51 109 — xem §7).
- **Việc còn lại:** V53 con trỏ-tay→DOM → V54 UX dây nối → V55 tay robot
  khớp rõ → V56 chiều sâu → V57 xoay vật → V58 đặt chính xác lên cân →
  V59–V61 WF-11 → V62 WF-01 b.1 → V63 KT-04+KT-05 → V64 C-20 → V65
  nhóm guard → V66 S-9/S-10 → V67 cử chỉ kệ #19 → V68 mô hình nhiệt →
  V69–V71 photogate → V72 vòng doc (theo Phiên 16 §1.2).
- **Follow-up ghi trong §5:** sửa nhiễu giữa đoạn 2 điểm (vòng riêng
  — cần thiết kế phân biệt jitter/chuyển động, mục 2); tách đĩa ma
  khỏi handAvatarGroup nếu cần hiện đủ 1,5 s (mục 3); kẹp X/Z đích
  trực quan theo bbox (mục 4); xóa neo khi vật biến mất giữa lúc cầm
  (mục 5).

## §7 Kết quả kiểm chứng

- Script V52: §1–§3 trực tiếp 67/0, §5 trực tiếp 16/16 — tổng trực
  tiếp §1–§3+§5 = 83/0 (log `v52-run3.log`); §4 chứng minh bằng các
  sub-run xanh trong battery + V49/V50/V51 §1–§3/§5 xanh riêng với các
  sửa của V52 (theo mẫu khôi phục V47–V51 — chuỗi §4 lồng V49 ~3h40m +
  V50 ~5–6h + V51 vượt chu kỳ restart ~2h nên không chạy đơn).
- V49/V50/V51 §1–§3/§5 xanh riêng với các sửa của V52 (log
  `v52-separate-v49-v50-v51.log`): V49 **85/0** (bản TEMP bỏ §4, đã
  xóa), V50 **95/0** (bản TEMP bỏ §4, đã xóa), V51 **98/0**
  (`V51_SKIP_S4=1`). §4 của chúng chỉ lồng các sub-run đã xanh trong
  battery (xem dưới).
- `npx tsc --noEmit`: 0 lỗi.
- `npm run build`: 0 lỗi; chunk chính 1.014.702 B (< 1.048.576 B, dưới
  báo động 1.030.000 B).
- `scripts/verify-i18n.ts`: 260 PASSED, 0 FAILED, 1 SKIPPED.
- Battery (`battery-checkpoint.sh V52`, bắt đầu 2026-11-30 ~14:08):
  **83/88 PASS, 0 FAIL trong state lúc 01:21 (01/12)** (lần chạy 1
  ~55 phút; resume 2 ~9 phút; resume 3–7 mỗi lần ~2 giờ rồi bị
  SIGTERM). V42 thoáng qua 51/1 lúc 14:40 đã xanh lại trong battery
  (**52/0 lúc 15:15**); V48 fail 63/1 lúc 20:54 do check §2 khóa
  literal damp cũ — đã sửa check (giữ tổng 64), chạy lại riêng 56/0
  (TEMP bỏ §4). **Batch `--only` pattern chính xác đã lấp 12 script
  nhanh V5/V6/V7/V9/WF (xong trong 19 giây) → 83/88.** Chỉ còn
  V48–V52; V48 chạy đầy đủ trong battery 2 lần sau sửa check chưa
  xong trong chu kỳ (~1h36m lúc chạy 5 trước khi sửa; ~1h53m lúc
  chạy 7 sau khi sửa — chuỗi §4 lồng V47→V46→… rất dài, sát chu kỳ
  restart ~2h10m). Đang resume lần 8 bằng `V52 all` để lấy V48
  (64/0). Nếu V48 vẫn không xong trong chu kỳ, chốt ở **83/88** với
  V48 chứng minh riêng (56/0 §1–§3+§5 + §4 lồng toàn script đã xanh)
  — ghi rõ thiếu sót, không bịa số.
- Các sub-run §4 (trong battery, đều xanh): V47 162/0, V46 96/0, V45
  81/0, V44 66/0, V43 85/0, V42 52/0, V40 78/0, V41 53/0 (đã ghi
  state); V48 64/0 chờ battery (chứng minh riêng 56/0 §1–§3+§5 +
  §4 lồng: V47/V46/V45/V44/V43/V26/V27/i18n đều xanh); V49/V50/V51
  xanh riêng (§1–§3+§5: 85/95/98); V52 xanh riêng trực tiếp 83/0.
