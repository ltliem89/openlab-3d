# NCKH — Cầm nắm vật thể bằng tay (góc #1: chụm → cầm → giữ → buông)

- Ngày: 2026-11-28. Bản đọc: V46 local (`~/workspace/openlab-3d-v250-run`).
- Phạm vi: CHỈ ĐỌC code/doc, CHỈ VIẾT file này. Không sửa code/script/file cũ.
- Nền tảng: `PT_NGUYEN_NHAN_TAY_THAT_V46.md` (418 dòng) — file này KHÔNG viết
  lại 4 kết luận của nó, chỉ đào sâu thêm BEYOND chúng, theo chuỗi
  chụm → cầm → giữ → buông. Các số sau đây lấy từ code thật (file:dòng);
  chỗ nào là suy luận từ code mà chưa có test tay thật thì ghi rõ độ chắc chắn.
- Tài liệu đã đọc: `PT_NGUYEN_NHAN_TAY_THAT_V46.md` (toàn văn),
  `HAND_ROADMAP_IRONMAN.md` (§2.1, §3.3, §5 GĐ1), `INTL_VONG46_TAY_T1.md`
  (toàn văn), biên bản Phiên 14 `05-dieu-hanh-quyet-dinh.md` (§2.3 V46).

## §0. Bản đồ chuỗi cầm nắm — 5 cửa đã biết + 7 cửa mới

File phân tích đã chốt 5 cửa để cầm vật trên kệ (PT §1.1): (1) tay ở vùng kệ
`isShelfZone`, (2) Z dính mặt phẳng kệ, (3) vật kệ chỉ là đích khi tay ở vùng
kệ, (4) khoảng cách tới tâm vật < 0,2 m (cao tính 0,5×), (5) chụm + giữ đủ
150 ms → `'grab'`. Đọc lại toàn bộ chuỗi từ panel tới reducer cho thấy chuỗi
thật dài hơn: từ lúc tay vào khung tới lúc vật đáp xuống có **ít nhất 12
điểm có thể đóng**, trong đó 7 điểm file phân tích chưa nêu (đánh dấu ★):

```
Camera → trackHand (HandCameraPanel.tsx:410-470)
    ★ G6  điểm tay tới findNearest là điểm ĐÃ LỌC (One Euro Z 0,5 Hz +
          kẹp tốc độ 1,0 m/s) — tay đã tới kệ nhưng điểm lọc còn ở lưng chừng
  → classifyFingerPose + computePinchRatio (handMath.ts:449-471)
    ★ G7  cửa pose 'pinch' — xem §2 (đã biết, đào sâu phương án nới)
  → HandIntentMachine (handMath.ts:639-770)
    ★ G8  hai đồng hồ giữ 150 ms cùng reset khi 1 khung nhiễu (pose/ratio)
    ★ G9  tap cướp grab ngắn (isTap < 250 ms + < 6 mm) — xem §1.4
  → deliver (HandCameraPanel.tsx:800-830): grab bị chặn khi đang xoay
  → applyHandEvent 'grab' (handSession.ts:585-660)
    ★ G10 vị trí kệ HIỂN THỊ ≠ vị trí kệ LOGIC (reconcile slotX) — xem §1.3
    ★ G11 vật đang cầm bị clampToBench kẹp tâm (không tới được mặt kệ) — §1.2
  → 'move' commit thưa 100 ms (handSession.ts:671) + neo lại > 400 ms (:677)
  → 'release'/'place'/'tracking-lost' (handSession.ts:736-781)
    ★ G12 buông xác nhận 100 ms + điểm buông lấy ở ĐẦU cửa sổ xác nhận
  → createHandDropSession (handSession.ts:460-540) + stepHandDrop (:955-1150)
    ★ G13 đáp kệ chỉ khi điểm BUÔNG (đã lọc, đã trễ) còn trong vùng kệ
```

Hệ quả quan trọng nhất của bản đồ này: **các cửa nhân với nhau, không cộng.**
5 cửa đã biết đều mở vẫn chưa đủ — chỉ cần 1 trong 7 cửa ★ đóng là tay thật
vẫn không lấy được đồ kệ, đúng như test lần 2 (script V46 95/0 mà tay thật
fail). Mọi hướng sửa ở §4 đều nhắm vào việc đo từng cửa ★ riêng, không sửa
mù theo cảm giác.

---

## §1. (a) Vì sao lấy đồ kệ fail tay thật — BEYOND 2 cửa đã biết

### 1.1 Cửa ★ G6 — điểm tay tới `findNearest` bị trễ pha: tay đã ở kệ, điểm chưa tới

`benchPointFromHand` (handMath.ts:416-436) dính Z vào kệ trên độ sâu THÔ
(`zDepth ≤ −0,44`, bất chấp `freezeZ` — V46 §1 mục 5). Nhưng điểm đó KHÔNG
phải điểm `findNearestHandTarget` nhìn thấy. Panel `trackHand`
(HandCameraPanel.tsx:410-470) đưa điểm thô qua 2 tầng nữa trước khi phát
`'grab'`:

1. `clampHandDelta` — kẹp delta Z 1,0 m/s (`HAND_MAX_SPEED_XZ_MPS`,
   handMath.ts:301-302);
2. `OneEuroFilter` Z 0,5 Hz (`HandCameraPanel.tsx:164-166`) — hằng số thời
   gian ≈ 0,32 s.

Tức là: tay vươn ra kệ trong ~0,3 s thì điểm lọc Z mới đi được ~63% quãng
đường; tay tới kệ rồi chụm ngay thì `event.point.z` lúc phát `'grab'` có thể
còn ở −0,30 m — **chưa đủ `isShelfZone` (đòi Z ≤ −0,40 m,
handMath.ts:367-376)** — nên `findNearestHandTarget` (handSession.ts:324-328)
loại vật kệ ngay từ vòng lặp, và `'grab'` rơi vào nhánh `!target` → chỉ phát
toast "Tay chưa chạm thiết bị nào" (handSession.ts:596-605). Tay ảo lúc này
vẫn hiển thị ở điểm lọc (chưa tới kệ), còn tay thật thì đã ở kệ — user thấy
tay mình "chạm" cốc trên màn hình nhưng app bảo chưa chạm. Đây là cửa độc
lập với cửa Z-sâu (PT §1.2): **ngay cả khi tay thật đạt được s/sRef ≤ 0,497,
cửa G6 vẫn đóng trong ~0,3-0,5 s đầu sau khi tay tới kệ.** Độ chắc chắn: cao
(tính được từ tham số lọc + thứ tự code; chưa đo trên máy user vì chưa có
`latencyMs`).

Hệ quả phụ: cùng một độ trễ làm **màu cam nhạt cũng tới muộn** — `pinching`
phát theo pose (tức thời) nhưng tay ảo ở vị trí cũ, nên user chụm trên cốc
kệ mà tay ảo cam còn đứng trước kệ, khó biết mình đã chụm đúng chỗ chưa.

### 1.2 Cửa ★ G11 — vật đang cầm không bao giờ tới được mặt phẳng kệ

V46 nới giới hạn TAY tới mép bàn (`HAND_LIMIT_Z_M = 0,4875`,
benchMath.ts:53-54) nhưng **giữ nguyên giới hạn TÂM VẬT** (`BENCH_LIMIT_Z_M
= 0,435`, benchMath.ts:29-33) — đúng quyết định Phiên 14/V46 vì vật có bbox.
Hậu quả chưa ai nêu: nhánh `'move'` (handSession.ts:700-720) kẹp mọi vị trí
vật cầm qua `clampToBench`, với `limitZ = 0,435 − halfZ'` (benchMath.ts:106-
150; `halfZ'` là nửa sâu bbox đã xoay). Với một cái cốc sâu ~10 cm
(`halfZ' ≈ 0,05 m`), tâm vật cầm sâu nhất chỉ tới **Z ≈ −0,385 m** — cách
mặt phẳng kệ (−0,450 m) tới 6,5 cm, trong khi tay thì ở −0,450 m. Nghĩa là:

- Cầm vật trên kệ rồi kéo: vật "lệch" khỏi tay 6,5 cm theo Z ngay từ lúc
  cầm (grab delta neo ở vị trí vật lúc chụm, nhưng mọi commit sau đều kẹp
  Z về −0,385) — tay và vật tách nhau thấy được.
- Cầm vật dưới bàn đưa LÊN kệ: vật không bao giờ tới được mặt kệ trong lúc
  cầm; chỉ tới lúc BUÔNG, tick landed của `stepHandDrop` mới nhảy về
  `[curX, 0,138, −0,450]` (handSession.ts:1075) — một cú nhảy 6,5 cm ở đúng
  tick cuối, sau khi các tick rơi giữa chừng vẫn dùng `[dropX, y, dropZ]` đã
  kẹp (handSession.ts:1030-1040). Vật "nhảy" lên kệ thay vì được đặt lên kệ.
- Ngược lại, lấy vật khỏi kệ: ngay commit `'move'` đầu tiên sau `'grab'`,
  vật đã bị kéo từ Z −0,450 về −0,385 (nhảy 6,5 cm về phía người dùng) dù
  tay chưa di chuyển — user thấy vật giật lúc vừa cầm.

Độ chắc chắn: cao (công thức kẹp + địa chỉ commit; con số 6,5 cm lấy ví dụ
cốc sâu 10 cm — vật cụ thể khác nhau thì số khác nhau, cần đo theo bbox thật
của vật trên kệ). Cửa này KHÔNG chặn được việc cầm (grab đã phát trước khi
kẹp), nhưng nó giải thích một phần cảm giác "cầm nắm gặp khó / vật không theo
tay" ở test lần 2, và nó làm cửa G13 (§1.5) tệ hơn.

### 1.3 Cửa ★ G10 — vị trí kệ hiển thị ≠ vị trí kệ logic: tay tới đúng ô kệ nhìn thấy vẫn có thể đo sai

`findNearestHandTarget` đo khoảng cách tới `inst.transform.positionM` trong
`ctx.instances` — tức **state thô** (`sceneInstancesRef`, App.tsx:2504-2512).
Nhưng vị trí kệ user NHÌN thấy là vị trí sau reconcile
(App.tsx:1732-1762): mỗi lần render, vật slot `'shelf'` bị xếp lại vào ô kệ
`slotX` tính từ **thứ tự + số lượng** vật trên kệ
(`stepX = min(0,16, 1,24/shelfCount)`, `slotX` căn giữa theo chỉ số,
App.tsx:1736-1743). Hai vị trí này lệch nhau trong 2 trường hợp:

1. **Số lượng kệ thay đổi** (lấy 1 vật khỏi kệ, hoặc thêm 1 vật): các vật
   còn lại được reconcile xếp lại, mỗi ô dịch tới `stepX` (tối đa 0,16 m) —
   nhưng `positionM` thô không đổi cho tới khi có commit-position mới.
   Tay tới đúng ô kệ MỚI trên màn hình thì `findNearest` vẫn đo tới vị trí
   thô CŨ, lệch tới 0,16 m — đã gần hết `bestD` 0,2 m, chỉ cần thêm vài cm
   lệch Z/cao nữa là vượt ngưỡng.
2. **Vật vừa đặt lên kệ bằng tay**: tick landed commit vị trí
   `[curX, 0,138, −0,450]` (handSession.ts:1075), rồi reconcile xếp hiển thị
   về `slotX` — lệch `|curX − slotX|` tới `stepX/2` (≈ 0,08 m). Lấy lại
   ngay vật vừa đặt lên thì tay phải tới vị trí thô `curX`, không phải ô kệ
   đang hiển thị.

Thêm một chi tiết: vật kệ được reconcile xếp **căn giữa quanh X = 0**
(`slotX` đối xứng qua 0), tức các vật trên kệ không nằm rải khắp bàn mà cụm
quanh giữa kệ — tay vươn tới X = ±0,8 trên kệ sẽ không có vật nào trong tầm
dù kệ trông "đầy". Và vật kệ hiển thị nhỏ (`displayScale` 0,28-0,52,
App.tsx:1748-1752) nên user ngắm vào tâm vật nhỏ càng khó trúng
`bestD` 0,2 m tính từ tâm.

Độ chắc chắn: trung bình-cao (cơ chế lệch là chắc chắn từ code; mức lệch
thực tế 0-0,16 m tùy số vật trên kệ lúc test — cần M3 ghi lại số vật trên kệ
+ `slotX` từng lần). Script V46 mù cửa này hoàn toàn: fixture `SHELF_CUP`
đặt `[0,1, 0,138, −0,45]` và điểm tay `P_SHELF` cũng đúng `[0,1, −0,45,
0,138]` (verify-vong46-tay-t1.ts:154-184) — khoảng cách 0, ngắm hoàn hảo,
không có reconcile, không đổi số lượng kệ.

### 1.4 Cửa ★ G9 — tap cướp grab ngắn: chụm thử rồi buông nhanh thì vật "dính" vào tay

Đây là cửa mới nghiêm trọng nhất trong chuỗi giữ→buông, và nó đánh trúng
đúng hành vi thử-cầm trên kệ (chụm, nhìn xem đã cầm chưa, buông ra thử lại).

Cơ chế (handMath.ts:639-770, `HandIntentMachine`):

- `'grab'` chỉ phát sau khi `PinchStateMachine` giữ đủ 150 ms; lúc đó
  `grabStartMs = nowMs` (handMath.ts:723).
- Lúc buông, `duration = releaseStartMs − grabStartMs` (handMath.ts:741) và
  `movedMm` chỉ tính theo X/Z (`hypot(dx, dz) × 1000`, bỏ qua cao —
  handMath.ts:742-744). Nếu `duration < 250 ms` VÀ `movedMm < 6 mm` thì
  phát `'tap'` thay vì `'release'` (`isTap`, handMath.ts:203-210).
- Tức là **tổng thời gian chụm < 150 + 250 = 400 ms, tay gần như đứng yên**
  → hệ thống hiểu là "chạm để chọn", không phải "cầm rồi buông".

Hậu quả (đã truy vết qua 2 tầng):

- Nhánh `'tap'` của reducer (handSession.ts:783-800) KHÔNG xóa `state.grab`
  — nó chỉ `select-instance` hoặc mở modal chỉ dẫn. Panel `deliver`
  (HandCameraPanel.tsx:811-826) cũng KHÔNG gọi `endHold()` cho `'tap'`
  (chỉ `'release'`/`'place'`/`'tracking-lost'` gọi) — `st.holding` vẫn
  `true`.
- Từ đó vật ở trạng thái **dính ma**: `handSession.grab` còn, panel vẫn
  phát `'move'` mỗi khung (HandCameraPanel.tsx:871) với điểm tay dẫn, và
  reducer commit vị trí vật theo tay (handSession.ts:671-720) — **vật đi
  theo tay dù tay đã mở**. Thoát duy nhất mà user tự tìm được: chụm lại rồi
  mở ra (máy ý định về `dragging` rồi phát `'release'` thật) — nhưng lần
  chụm lại đó bị `deliver` chặn phát `'grab'` mới (đang `holding` thì
  `'grab'` bị bỏ qua, HandCameraPanel.tsx:807-810), nên không có phản hồi
  nào cho thấy cách thoát. Hai lối thoát thiết kế khác đều chết: nắm đấm
  `'place'` chỉ xét khi máy ý định đang ở `dragging`
  (handMath.ts:700-710) mà sau tap nó đã về `hover`; `'tracking-lost'` chỉ
  phát khi đang `dragging`/`grab-intent` (handMath.ts:664-672), sau tap cũng
  không phát nữa. Tracker cầm 2 tay (`TwoHandGrabTracker.noHolder`,
  handMath.ts:1293-1305) chỉ rơi khi mode là `two-hand`/`anchor-hold`, còn
  ở mode `single` thì không.

Độ chắc chắn: cao về mặt code (đã đọc cả 3 tầng: intent → deliver →
reducer); **cần 1 test khóa để xác nhận hành vi đầu-cuối** vì chưa chạy
script (xem §4, test T-9). Trên kệ, cửa này đặc biệt dễ gặp: user chụm thử
ngắn để kiểm tra đã chạm cốc chưa (vì không chắc tay đã tới kệ — xem G6),
thấy vật "không cầm được" nên buông tay ra, rồi thấy vật vẫn dính theo tay
hoặc không cầm lại được nữa — đúng triệu chứng "cầm nắm gặp khó" ở test lần 2
mà không cửa nào trong PT giải thích được.

### 1.5 Cửa ★ G8 + G12 + G13 — ba đồng hồ giữ/xác nhận cùng reset khi 1 khung nhiễu, và điểm buông trễ 100 ms

**G8 — hai đồng hồ 150 ms chồng nhau, cùng reset.** Để phát `'grab'` cần cả
hai: (i) `PinchStateMachine` giữ `ratio < 0,30` liên tục 150 ms
(handMath.ts:77-95 — 1 khung `ratio ≥ 0,30` là `pinchSinceMs` về 0); (ii)
máy ý định ở `grab-intent` — thoát ngay khi `ratio > 0,45` HOẶC
`pose !== 'pinch'` (handMath.ts:728-732 — 1 khung pose rơi về `'other'` là
`grabIntentSinceMs` về 0). Ở xa camera tay nhỏ, landmark nhiễu tương đối lớn
hơn (cùng một nhiễu tuyệt đối chia cho `handSize` nhỏ hơn), nên 1 khung
pose/ratio nhảy là chuyện thường; mỗi lần nhảy là làm lại 150 ms từ đầu.
Ở 30 fps cần ~5 khung liên tục sạch; ở nấc bỏ khung 15 Hz (median > 50 ms,
PT §2.1) chỉ còn ~2-3 khung cho 150 ms — **1 khung nhiễu duy nhất cũng đủ
làm grab không bao giờ phát** dù tay giữ chụm cả giây. Đây là bản sao của
vấn đề pose (§2) nhưng ở tầng thời gian, không phải tầng ngưỡng.

**G12 — buông xác nhận 100 ms lấy điểm ở ĐẦU cửa sổ.** Nhánh `dragging`
(handMath.ts:734-750) bắt đầu đếm khi `ratio > 0,45`, nhưng `releaseStartMs`
/ `releaseStartPoint` được chốt ngay khung ĐẦU TIÊN đó — và sự kiện
`'release'`/`'tap'` phát ra mang `point: start` (điểm 100 ms trước, lúc tay
vừa bắt đầu mở). Cộng với commit thưa 100 ms (handSession.ts:671), vị trí
buông trong logic trễ tay thật tới ~200 ms chuyển động. Buông trong lúc tay
đang di chuyển (kéo vật khỏi kệ rồi buông) thì vật rơi từ chỗ tay đã rời
khỏi — user cảm giác "buông không đúng chỗ".

**G13 — đáp kệ chỉ khi điểm BUÔNG còn trong vùng kệ.** `createHandDropSession`
(handSession.ts:499-502) tính `shelfLanding = !verdict && !redock && !gauze
&& isShelfZone(point)` trên chính điểm buông đã trễ (G12) và đã lọc (G6).
Buông ở mép vùng kệ: trong 100 ms xác nhận, tay (và điểm lọc) có thể đã
trôi ra khỏi vùng kệ (Z > −0,40 hoặc cao ra khỏi [0,05, 0,25]) → `shelfLanding
= false` → chạy R10 tìm chỗ đáp BÀN + tick rơi đầu tiên lật slot về `'bench'`
(handSession.ts:1061-1069) → vật rơi xuống bàn dù user buông "trên kệ".
Ngược lại, buông thấp trong vùng kệ (cao < 0,138 m) thì `stepDrop` trả
`landed` ngay và vật **nhảy LÊN tối đa 8,8 cm** tới mặt kệ (V46 §1 mục 2 đã
ghi nhận, chấp nhận) — nhưng cộng với G11 thì cú nhảy cuối này là lần duy
nhất vật "tới" được mặt kệ, và nó xảy ra sau khi vật đã rơi tự do một phần.

**Cửa phụ — cooldown 150 ms ăn mất nửa cửa sổ cầm lại.** `PinchStateMachine`
nguội 150 ms sau buông (handMath.ts:77, :99-103) trong khi cửa sổ cầm lại
`HAND_REGRAB_WINDOW_MS = 300 ms` (handMath.ts:310) — cửa sổ cầm lại hiệu
dụng chỉ còn 150-300 ms sau buông. Buông trượt rồi chụm lại ngay (< 150 ms)
thì máy chụm còn đang nguội, grab không phát, và tới khi hết nguội thì đã
gần hết cửa sổ cầm lại — vật vừa buông có thể đã rơi/dock xong.

**Cửa phụ — hòa < 1 cm ưu tiên workflow.** `findNearestHandTarget`
(handSession.ts:334-338): hai vật chênh nhau < 1 cm thì vật thuộc workflow
thắng dù xa hơn một chút. Trên kệ chật (vật cụm quanh X = 0, §1.3), một vật
workflow ở kệ có thể "cướp" grab khỏi vật user đang ngắm — user chụm đúng
cốc mình cần mà cầm phải cốc khác. Độ chắc chắn: trung bình (cần fixture 2
vật kệ gần nhau để xác nhận).

---

## §2. (b) Cửa pose `'pinch'` — phân tích phương án nới

### 2.1 Cửa hiện tại khóa ở đâu (đọc lại chính xác)

```ts
// handMath.ts:449-471 — classifyFingerPose
extended(tip, mcp) = dist(tip, mcp) > 0.5 * handSize   // handSize = |0−9|
pinchRatio = dist(4, 8) / handSize
if (pinchRatio < 0.30 && middleExt && ringExt && pinkyExt) return 'pinch';
if (!indexExt && !middleExt && !ringExt && !pinkyExt && !thumbExt) return 'fist';
if (indexExt && middleExt && ringExt && pinkyExt && thumbExt) return 'open';
return 'other';
```

Và máy ý định chỉ vào `'grab-intent'` khi `pose === 'pinch' && pinchRatio <
0,30` (handMath.ts:710-720), rồi `PinchStateMachine` (chỉ đo tỉ lệ) giữ đủ
150 ms mới phát `'grab'`. Tức là **cùng một lần chụm phải qua 2 bộ lọc độc
lập**: tỉ lệ (PinchStateMachine) và tư thế 3-ngón (classify). Tay thật nhón
đồ — ngón cái + trỏ chụm, 3 ngón còn lại cuộn để nhón — qua được bộ lọc 1,
rớt bộ lọc 2, về `'other'`.

Điểm mấu chốt mà PT chưa nhấn mạnh: **bộ lọc 2 không chỉ khóa grab — nó còn
khóa cả PHẢN HỒI.** Panel dispatch `pinching: poseA === 'pinch'`
(HandCameraPanel.tsx:624, :915) và màu cam nhạt tính từ `pinching` đó
(`handAvatarColorHex`, handMath.ts:398-402). Tay nhón thật (3 ngón cuộn) thì
tay ảo vẫn XANH dù tỉ lệ chụm đã < 0,30 — user không nhận được tín hiệu nào
cho biết "app đã thấy bạn chụm", nên cứ chụm mạnh hơn / giữ lâu hơn / đổi tư
thế lung tung. **Mọi phương án nới cửa pose mà không đồng bộ tín hiệu
`pinching` ở panel sẽ sửa được logic mà vẫn để user mù.**

### 2.2 Bảng phương án (đánh đổi từng phương án)

| # | Phương án | Nhón thật (3 ngón cuộn) | Nắm đấm còn bị loại? | Rủi ro mới chính | Độ chắc chắn |
|---|-----------|------------------------|----------------------|------------------|-------------|
| P0 | Giữ nguyên (baseline) | ❌ Không qua | ✅ Loại chắc (3 ngón xòe là phủ định của nắm) | Giữ nguyên fail tay thật — không phải phương án sửa | Cao |
| P1 | Chỉ cần tỉ lệ + **≥ 1 trong 3 ngón xòe** (middle/ring/pinky, ngưỡng 0,5× giữ nguyên) | ✅ Qua nếu ≥ 1 ngón còn xòe (thường là ngón giữa duỗi nhẹ khi nhón) | ✅ Loại: nắm đấm có 0 ngón xòe → rớt. Trừ nắm đấm lỏng: 1 ngón hơi duỗi > 0,5× thì lọt (xem dưới) | Nới quá tay cho tư thế "chỉ tay" biến thể: ngón trỏ duỗi + ngón giữa hơi duỗi + cái chạm trỏ → ratio có thể < 0,30? Thường ratio của tư thế chỉ > 0,30 vì cái cuộn xa trỏ — nhưng chưa đo, cần fixture | Cao (logic); trung bình (tần suất nắm-lỏng) |
| P2 | **Chỉ tỉ lệ** (bỏ kiểm pose ở lối vào grab-intent) + giữ veto nắm đấm sẵn có (`effectiveRatio = 1,0` khi pose `'fist'`, handMath.ts:~700) | ✅ Qua mọi kiểu nhón | ⚠️ **Phụ thuộc hoàn toàn vào `classifyFingerPose` trả `'fist'` đúng.** Định nghĩa fist hiện tại: 4 ngón cuộn + `thumbExt` sai (`dist(4,9) ≤ 0,6×`). Nắm đấm mà ngón cái chìa ra ngoài (thumbExt đúng) → pose `'other'`, veto không kích → grab giả. Đây là lỗ hổng có thật trong code, không phải giả thuyết | Grab giả khi tay nắm chặt đồ thật / vung tay nắm đấm qua vật; và `'other'` nào có ratio < 0,30 cũng thành grab (vd. tay cầm bút, tay OK) | Cao (lỗ hổng veto); cần đo tần suất |
| P3 | Giữ 3 ngón, hạ ngưỡng duỗi 0,5× → **0,35×** cỡ tay | ⚠️ Qua một phần: ngón cuộn "một nửa" (tỉ lệ duỗi 0,35-0,5) thì qua; ngón cuộn chặt (~0,25×, theo comment handMath.ts:452-456) vẫn rớt | ✅ Loại: ngón nắm ~0,25× < 0,35× vẫn rớt — nhưng biên chỉ còn 0,10×, nhiễu landmark ở tay xa dễ đẩy 0,25× lên > 0,35× trong 1 khung | Biên an toàn mỏng; hiệu quả phụ thuộc phân bố tỉ lệ duỗi thật của học sinh (chưa đo) — nới mù 0,35 không có cơ sở đo | Trung bình |
| P4 | **Phân tầng theo ngữ cảnh**: gần vật (< 0,2 m) hoặc trong vùng kệ → dùng P1 (≥ 1 ngón); xa vật / trên khoảng trống → giữ P0 (3 ngón) | ✅ Qua đúng chỗ cần (trên kệ, gần vật); xa vật vẫn chặt | ✅ Loại ở khoảng trống (nơi grab giả nguy hiểm nhất vì có thể cầm nhầm vật xa qua tie-break) | Phức tạp: 2 luật pose theo ngữ cảnh, khó giải thích cho giáo viên; ngữ cảnh "gần vật" lại dùng chính điểm tay đang trễ (G6) nên có thể phân tầng sai ngay lúc cần nới nhất | Trung bình |
| P5 | Đổi bộ phân loại: chụm = tỉ lệ + **ngón cái–trỏ chạm nhau VÀ lòng bàn tay hướng camera** (`|nz| ≥ 0,5` đã có ở DepthTrust) thay vì đếm ngón xòe | ✅ Qua mọi kiểu nhón | ⚠️ Nắm đấm cũng có cái–trỏ gần nhau — phải cộng thêm 1 điều kiện loại nắm (vd. ngón giữa cuộn sâu < 0,3× HOẶC `thumbExt`): thực chất là P2 + veto mạnh hơn | Thêm điều kiện hướng lòng bàn tay: tay nhón đồ trên kệ thường xoay cạnh (lòng bàn tay không hướng camera) → lại rớt đúng chỗ cần qua nhất | Thấp-trung bình (chưa đo hướng tay lúc nhón kệ) |

### 2.3 Kết luận phương án nới (đề xuất cho vòng tay tiếp theo)

**Khuyên dùng: P1, nhưng triển khai ở đúng tầng — lối vào `HandIntentMachine`,
không sửa `classifyFingerPose` dùng chung.**

Lý do:

1. `classifyFingerPose` là hàm dùng chung: zoom 2 tay cần `'open'` (5 ngón),
   xoay 2 tay cần 2× `'pinch'`, nắm tay cần `'fist'`. Nới định nghĩa
   `'pinch'` trong hàm này sẽ nới luôn cả cửa vào xoay vật 2 tay (2 tay cùng
   chụm với 1 ngón xòe mỗi tay thì xoay giả dễ hơn) — không ai muốn.
   Sửa ở `HandIntentMachine` (điều kiện vào `grab-intent`,
   handMath.ts:710-720) thì chỉ ảnh hưởng cầm nắm 1 tay.
2. P1 giữ được **1 bit phân biệt nắm đấm**: nắm đấm thật có 0 ngón xòe.
   P2 bỏ luôn bit đó và đặt cược tất cả vào veto `'fist'` — mà veto này đã
   có lỗ hổng ngón cái chìa (P2, §2.2). Nếu sau này muốn P2 thì phải sửa
   veto trước (xem §4, test T-7: nắm đấm với ngón cái chìa các góc).
3. P1 + đồng bộ phản hồi: định nghĩa lại tín hiệu `pinching` ở panel theo
   **cùng một vị từ** với lối vào grab (tỉ lệ < 0,30 + ≥ 1 ngón xòe + không
   phải fist) — tốt nhất bằng cách export 1 hàm thuần mới, vd.
   `isGrabPinch(landmarks)` trong `handMath.ts`, để cả `HandIntentMachine`
   và `HandCameraPanel` (dispatch `pinching`, tô màu) cùng gọi. Hiện tại
   `pinching` ở panel là `pose === 'pinch'` còn grab ở máy ý định cũng là
   `pose === 'pinch'` — hai chỗ đang đồng bộ một cách mong manh (cùng gọi
   1 hàm); nới một chỗ mà quên chỗ kia là lỗi chắc chắn xảy ra.
4. P4 là phương án dự phòng nếu P1 đo thấy grab giả tăng: thêm điều kiện
   "chỉ nới khi `findNearestHandTarget` có đích trong 0,2 m" — tức nới có
   điều kiện theo đích, không theo khoảng cách điểm tay (tránh dùng điểm
   đang trễ G6 làm ngữ cảnh).

**Không khuyên:** P3 (nới ngưỡng 0,5× mà không có phân bố đo thật — đoán mò),
P5 (thêm điều kiện hướng lòng bàn tay, xung đột với tư thế nhón kệ xoay
cạnh), P2 đứng một mình (chỉ làm sau khi veto nắm đấm được siết + đo grab
giả trên 20 lần nắm đấm).

---

## §3. (c) Chuỗi giữ → buông: buông xác nhận 100 ms, neo grab khi mất tay > 400 ms, vật rơi nhẹ đúng chỗ — chỗ nào yếu

### 3.1 Buông xác nhận 100 ms — đúng hướng, sai điểm neo thời gian

`HAND_RELEASE_CONFIRM_MS = 100` (handMath.ts:306) chống buông nhầm do nhiễu:
chỉ buông khi `ratio > 0,45` giữ liên tục 100 ms (handMath.ts:734-750).
Thiết kế này đúng, nhưng có 2 điểm yếu:

1. **Điểm buông lấy ở đầu cửa sổ, không phải cuối** (G12, §1.5): vật rơi từ
   `releaseStartPoint` — chỗ tay ở 100 ms trước khi buông được xác nhận.
   Tay đang kéo vật (vận tốc tay thật 0,5-1 m/s sau khi đã nới kẹp) thì vật
   rơi lệch 5-10 cm so với chỗ tay đang ở lúc buông thật. Sửa rẻ: phát
   `'release'` mang `point` hiện tại (khung xác nhận đủ), giữ
   `releaseStartPoint` chỉ để tính `isTap` (movedMm + duration).
2. **Buông chỉ xét tỉ lệ, không xét pose.** Mở chụm nhưng 3 ngón kia vẫn
   cuộn (pose `'other'`) vẫn buông được — tốt cho nhón thật. Nhưng ngược
   lại: tay đang cầm mà **xoay cạnh làm tỉ lệ đo nhảy > 0,45 trong 100 ms**
   (tỉ lệ `|4−8|` đo trên ảnh 2D, xoay cạnh làm 2 đầu ngón xa nhau trên ảnh
   dù tay vẫn chụm) thì buông giả. Không có tầng nào phân biệt "mở chụm
   thật" với "tỉ lệ nhảy do xoay cạnh" — `DepthTrustTracker` đóng băng Z khi
   xoay cạnh (handMath.ts:796-900) nhưng không đóng băng pose/ratio. Đây là
   ứng viên cho "đang cầm thì vật tự rơi" nếu user báo thêm.

### 3.2 Neo grab khi mất tay — hai đồng hồ 300 ms vs 400 ms không khớp nhau

Hai cơ chế cùng xử lý "mất tay giữa lúc cầm" nhưng đếm khác nhau:

| Cơ chế | Ngưỡng | File:dòng | Hành vi |
|---|---|---|---|
| Grace mất tay (máy ý định) | 300 ms | `HAND_LOST_GRACE_MS`, handMath.ts:304; máy ý định :664-672 | Quá 300 ms → phát `'tracking-lost'`, App buông nhẹ tại `lastPoint` (vận tốc 0) |
| Neo lại grab (reducer) | > 400 ms | handSession.ts:677-690 | `'move'` tới sau > 400 ms kể từ `lastMoveMs` thì neo lại (anchor = vị trí vật hiện tại + điểm tay hiện tại), chống vật nhảy |

Vấn đề: **đồng hồ 400 ms gần như không bao giờ tới lượt chạy trong trường
hợp mất tay thật.** Tay mất > 300 ms thì máy ý định đã phát
`'tracking-lost'` và App đã tạo drop session (vận tốc 0, rơi tại
`lastPoint`); lúc tay quay lại sau 400 ms thì `state.grab` đã `null`, các
`'move'` sau đó bị bỏ qua (handSession.ts:665-668) — neo 400 ms chỉ có ích
khi **luồng `'move'` ngừng mà không có khung `hasHand: false` nào** (vd.
MediaPipe trả cùng frame cũ, controller nghẽn, hoặc tab giật) — tức là nó
chữa trường hợp "không có sự kiện mất tay", không chữa trường hợp "mất tay
thật". Hai đồng hồ cần một con số thống nhất + một test khóa đi qua cả hai
đường (mất tay có báo `null` vs luồng move ngừng im lặng).

Thêm một điểm yếu: **`'tracking-lost'` buông tại `lastPoint`** — điểm tay
đã lọc CUỐI CÙNG THẤY ĐƯỢC, tức là trước lúc mất tay tới 300 ms + trễ lọc
(G6). Tay đang vươn ra kệ thì mất dấu (tay ra mép khung / xoay cạnh): vật
rơi tại chỗ tay ở ~0,5 s trước, cộng R10 lái về chỗ đáp trống
(`resolveHandDropLanding`, handSession.ts:502-510) — vật có thể đáp cách
chỗ user tưởng là "chỗ tay biến mất" cả chục cm. Đúng luật "không lơ lửng"
(roadmap §3.4) nhưng sai cảm giác "rơi nhẹ ngay tại vị trí đó".

### 3.3 Vật rơi nhẹ đúng chỗ — 3 chỗ yếu còn lại

1. **Vận tốc buông lấy từ EMA đã lọc + trễ 1 khung.** Panel tính vận tốc
   từ điểm tay dẫn đã qua One Euro + kẹp tốc độ (`HandVelocityTracker`,
   EMA α = 0,35, handMath.ts:540-575), rồi kẹp tiếp ±0,5 m/s ngang
   (`clampReleaseVelocity`, handMath.ts:577-585). Vận tốc này bị làm mượt
   2 lần nên **buông vẩy mạnh vẫn rơi gần như buông nhẹ** — đúng yêu cầu
   "rơi tại chỗ" khi buông nhẹ (roadmap Q2) nhưng làm mất cảm giác quán tính
   khi user cố tình đặt vật ra xa một chút. Ngoài ra panel gọi
   `st.velocity.add(movePoint)` SAU khi `deliver` phát `'release'`
   (HandCameraPanel.tsx:811-871), nên vận tốc buông lúc nào cũng trễ 1 khung
   so với điểm buông — nhỏ (~33 ms) nhưng cộng dồn với G12 thành ~130 ms
   lệch.
2. **Rơi chậm hơn thời gian thật ở máy yếu.** `stepHandDrop` kẹp
   `dt = min(0,05, dtMs/1000)` (handSession.ts:985-990). Ở nấc bỏ khung
   15 Hz (khung 66 ms), mỗi tick chỉ tích phân 50 ms — **vật rơi chạy ở
   ~76% tốc độ thời gian thật** trên máy yếu, đúng lúc user đã thấy mọi thứ
   chậm (PT §2). Chưa ai đo, nhưng công thức là chắc chắn.
3. **Đáp kệ nhảy 2 lần** (G11 + G13): tick giữa chừng kẹp Z về ≤ 0,435 −
   halfZ', tick landed nhảy về −0,450 (handSession.ts:1075). Cộng với
   reconcile xếp lại X về `slotX` ở lần render sau (App.tsx:1732-1762), vật
   đặt lên kệ có thể nhảy 2 lần (Z rồi X) trong ~1-2 khung sau khi đáp —
   user thấy vật "giật" vào ô kệ thay vì "đặt" vào ô kệ. Sửa rẻ: tick landed
   đã đúng thì cho các tick giữa chừng dùng chung `landPos` kệ khi
   `shelfLanding` (không qua `clampToBench`), hoặc chấp nhận như hiện tại
   và ghi rõ vào doc vòng (hiện V46 §1 mục 2 chỉ ghi "đáp ngay, nâng tối đa
   8,8 cm", không ghi cú nhảy Z 6,5 cm).

### 3.4 Cái đã ĐÚNG, không nên đụng

- `'place'` (nắm tay → đặt nhẹ, vận tốc 0) và `'tracking-lost'` (vận tốc 0)
  đúng ranh giới "không bao giờ lơ lửng" (handSession.ts:760-775).
- Cầm lại vật đang rơi xóa drop session 2 lớp (KT-02a ở nhánh `'grab'`,
  KT-02b ở `stepHandDrop`, handSession.ts:636-640, :965-975) — đã khóa, đừng
  sửa.
- `commit-slot 'bench'` ngay lúc cầm (handSession.ts:650) và ngay tick rơi
  đầu tiên (handSession.ts:1061-1069) — đã sửa glitch trượt về kệ của V36,
  đừng dời lại về tick landed.
- Buông xác nhận 100 ms (không bỏ để "buông nhanh hơn" — bỏ là mở cửa cho
  buông nhầm do nhiễu tỉ lệ, tệ hơn).

---

## §4. (d) Đề xuất hướng sửa cho vòng tay tiếp theo (thứ tự + test khóa)

### 4.1 Thứ tự sửa (làm theo đúng thứ tự — cửa nào chặn nhiều nhất + đo được trước)

**Ưu tiên #1 — Nới cửa pose tại lối vào grab + đồng bộ tín hiệu cam (P1, §2.3).**
Sửa `HandIntentMachine` (handMath.ts:710-720): vào `'grab-intent'` khi
`pinchRatio < 0,30` VÀ `(≥ 1 trong 3 ngón giữa/áp út/út duỗi)` VÀ `pose !==
'fist'`; export 1 hàm thuần `isGrabPinch(landmarks)` dùng chung cho máy ý
định + panel dispatch `pinching` (HandCameraPanel.tsx:624, :915) để màu cam
nhạt đi cùng logic. KHÔNG sửa `classifyFingerPose` dùng chung (giữ cửa xoay
2 tay chặt). Đo trước/sau bằng M3 (§4.2, test T-1/T-2/T-7).

**Ưu tiên #2 — Trị trễ pha điểm tay trước khi đo vùng kệ (G6).** Không sửa
ngưỡng vùng kệ trước khi sửa trễ — vì mọi đo vùng kệ đều đo qua điểm lọc.
Hai việc rẻ, làm cùng vòng: (a) đánh giá `isShelfZone` cho mục đích CHỌN
ĐÍCH trên điểm thô đã dính kệ (`benchPointFromHand` trả về đã có
`z = −0,450` khi dính — dùng chính điểm đó, không dùng điểm sau One Euro
cho `findNearest` lúc grab); hoặc (b) nới `isShelfZone` theo hướng trễ
(Z ≤ −0,35 trong 500 ms đầu sau khi Z thô đã dính). (a) sạch hơn: 1 điểm
duy nhất cho chọn đích. Kèm tăng `beta` One Euro Z (hiện 0) sau khi có M6 —
xem PT §2.3, không tune mù.

**Ưu tiên #3 — Chặn tap cướp grab (G9).** Một trong hai, chọn 1 (không làm
cả hai): (i) `'tap'` chỉ phát khi **chưa từng vào `dragging`** trong lần
chụm này — tức tách hẳn 2 đường: chụm < 150 ms rồi buông = tap; chụm ≥ 150
ms (đã grab) rồi buông = release, không bao giờ là tap nữa (sửa
`HandIntentMachine` handMath.ts:734-750: chỉ gọi `isTap` khi chưa phát
grab); hoặc (ii) nhánh `'tap'` của reducer + `deliver` của panel phải dọn
`grab`/`holding` như `'release'` (gọi `endHold()`, xóa `state.grab`) —
nhưng (ii) giữ lại hành vi "tap trong lúc cầm thì chọn vật", là hành vi
không ai thiết kế. **Khuyên (i):** tap là cử chỉ của tay CHƯA cầm, không
phải của tay ĐANG cầm.

**Ưu tiên #4 — Đồng bộ vị trí kệ hiển thị/logic + kẹp vật cầm (G10, G11).**
(a) Khi reconcile đổi `slotX` (số vật kệ thay đổi), commit luôn `positionM`
thô về `slotX` (1 lần, không mỗi render) để `findNearest` đo đúng chỗ hiển
thị — hoặc `findNearestHandTarget` nhận thêm vị trí kệ đã reconcile từ ctx.
(b) Vật đang cầm: cho tâm vật tới `SHELF_Z_M` khi tay đang trong vùng kệ
(ngoại lệ kẹp theo vùng, như V46 đã làm cho tay), thay vì kẹp cứng
`BENCH_LIMIT_Z_M − halfZ'`; và cho tick rơi giữa chừng của `shelfLanding`
dùng chung `landPos` kệ (không qua `clampToBench`). Hai việc này đều chạm
ranh giới V46 "vật tuân trọng lực + vùng đặt hợp lệ" nên phải ghi rõ trong
doc vòng + test khóa vật không xuyên kệ/bàn.

**Ưu tiên #5 — Thống nhất đồng hồ mất tay 300/400 ms + điểm buông hiện tại
(G12, §3.2).** Chọn 1 số (đề xuất 300 ms theo máy ý định, sửa neo reducer
400 → 300 ms, handSession.ts:679) + phát `'release'` mang `point` hiện tại
thay vì `releaseStartPoint`. Việc nhỏ, làm cùng vòng với #3 (cùng file
`handMath.ts`/`handSession.ts`, cùng test T-9/T-10).

**Không làm trong vòng tay tiếp theo:** nới `bestD` 0,2 m (Phiên 14 cấm nới
mù; sau #1/#2/#4 mà vẫn fail mới đo lại rồi quyết); lật dấu map Z (cần câu
xác nhận 30 giây của user trước — PT §3.2); hạ ngưỡng cổng 2 tay 40 ms
(việc của V48, không phải vòng cầm nắm).

### 4.2 Test khóa cần thêm — để script không mù nữa (bổ sung cho script V46)

Script V46 mù đúng 4 chỗ: tự điền `s/sRef = 0,49` (:235), tự điền
`P_SHELF` trùng khít vị trí vật (:184), không fixture chụm-thật, không chạy
qua `HandIntentMachine`/`deliver`. Các test sau vá đúng 4 lỗ đó (tên T-1…
là tên gợi ý cho script vòng tay tiếp theo):

| Test | Fixture / chuỗi | Assert | Vá lỗ mù nào |
|---|---|---|---|
| T-1 | Landmark chụm-thật: cái–trỏ chạm, 3 ngón cuộn (tỉ lệ duỗi ~0,25×) qua `classifyFingerPose` + `isGrabPinch` mới | `'pinch'` cũ = `'other'` (ghi nhận), `isGrabPinch` = true; nắm đấm (4 ngón cuộn + cái ép) = false | Pose — PT §1.4 đã nêu, V46 không có |
| T-2 | 20 biến thể tay: nhón (1 ngón xòe / 0 ngón xòe / 2 ngón xòe), nắm đấm (cái ép / cái chìa / cái duỗi), chỉ tay, tay OK, tay cầm bút | Chỉ nhón (≥ 1 ngón xòe) + không phải fist → grab; mọi biến thể nắm → không grab | P1 vs P2 — đo grab giả, không đoán |
| T-3 | Điểm thô đã dính kệ (Z −0,45) → qua `clampHandDelta` (1,0 m/s) + One Euro Z 0,5 Hz, 10 khung 33 ms → điểm lọc → `findNearestHandTarget` với cốc kệ | Vật kệ được chọn ngay khung chụm (không chờ điểm lọc tới −0,40) sau sửa #2; trước sửa thì ghi nhận fail (test khóa hành vi, không khóa fail) | G6 — trễ pha |
| T-4 | `SHELF_CUP` ở vị trí thô cũ, reconcile đổi `slotX` ±0,16 m (giả lập lấy 1 vật khỏi kệ) → `findNearest` từ điểm tay ở ô kệ MỚI | Vật kệ được chọn (sau sửa #4a) | G10 — hiển thị/logic |
| T-5 | Cầm cốc kệ (bbox sâu 10 cm) → `'move'` tay ở Z −0,45 → vị trí commit | Tâm vật tới được Z −0,45 khi tay trong vùng kệ (sau sửa #4b); trước sửa ghi nhận −0,385 | G11 — kẹp tâm vật |
| T-6 | Chụm 150 ms → grab → giữ chụm, 1 khung pose rơi về `'other'` (nhiễu) rồi lại `'pinch'` → tiếp tục giữ | Grab vẫn phát sau tổng ~150-200 ms (không reset về 0 từ đầu) — hoặc ghi rõ hành vi hiện tại là reset, để quyết có sửa G8 không | G8 — reset đồng hồ |
| T-7 | Nắm đấm các biến thể qua veto fist (`effectiveRatio`) | Nắm + cái chìa → không grab (sau khi siết veto, nếu chọn P2; nếu chọn P1 thì test này là hồi quy) | Veto nắm đấm |
| T-8 | Buông trong vùng kệ nhưng điểm lọc trôi ra ngoài trong 100 ms xác nhận → `createHandDropSession` | `shelfLanding` theo điểm buông ĐẦU hay CUỐI cửa sổ — ghi rõ quyết định (sau sửa #5: theo điểm cuối) | G13 — đáp kệ |
| T-9 | Chuỗi đầy đủ qua `HandIntentMachine` + `deliver` + `applyHandEvent`: chụm 150 ms → grab → giữ yên < 6 mm → buông ở tổng 350 ms | Phát `'release'` (không phải `'tap'`); sau sự kiện, `state.grab = null` và panel `holding = false`; vật không dính theo tay ở các `'move'` sau đó | G9 — tap cướp grab |
| T-10 | Mất tay 350 ms giữa lúc cầm (khung `null`) rồi quay lại | `'tracking-lost'` phát ở 300 ms (không chờ 400 ms); neo 400 ms không cứu được vật đã rơi; grab lại vật đang rơi xóa drop (KT-02 hồi quy) | §3.2 — 300/400 ms |
| T-11 | Buông vẩy mạnh (vận tốc tay 0,5 m/s) ở cao 0,2 m, máy 15 Hz (dt 66 ms) | Thời gian rơi mô phỏng ≈ thời gian thật (sau khi sửa kẹp dt 0,05 s) hoặc ghi rõ độ chậm 76% nếu giữ | §3.3 — rơi chậm ở máy yếu |

### 4.3 Đo thực cần user làm kèm vòng sửa (bổ sung M3 — PT §6.2 đã có khung)

M3 hiện tại ghi "cầm được hay trượt + màu tay + s/sRef + tay có vươn cao
không". Bổ sung 4 cột ghi cho mỗi lần thử (10 lần lấy cốc trên kệ), để phân
biệt các cửa ★ với nhau — nếu không ghi thì vòng sửa vẫn đoán mò:

- **Màu tay lúc chụm TRƯỚC khi cầm được** (xanh / cam nhạt / cam đặc):
  xanh + không cầm được → cửa pose (G7/P1) đóng; cam nhạt + không cầm được
  → pose qua rồi, cửa khác (G6/G10/G11/bestD) đóng; cam đặc rồi vật giật/
  dính → G9/G11.
- **Tay đã giữ chụm bao lâu trước khi buông** (< 0,4 s / > 0,4 s): < 0,4 s
  + vật dính theo tay sau khi mở → nghi G9 (tap cướp grab).
- **Vật có nhảy lúc vừa cầm không** (giật về phía người ~6 cm): có → G11
  (kẹp tâm vật), đo thêm bbox vật đó.
- **Sau khi lấy 1 vật khỏi kệ, lấy vật thứ hai có khó hơn không**: có → G10
  (slotX dịch), ghi số vật trên kệ trước/sau.

---

## §5. Bảng tổng kết — 7 cửa mới, xếp theo độ chắc chắn

| # | Cửa mới | Điểm user | Độ chắc chắn | Bằng chứng mạnh nhất |
|---|---|---|---|---|
| G9 | Tap cướp grab ngắn (< 400 ms, < 6 mm) → vật dính ma, không cầm lại được | (1) cầm nắm khó | **Cao** (code 3 tầng) / cần test T-9 xác nhận đầu-cuối | handMath.ts:741-745 (`isTap` từ `grabStartMs`); handSession.ts:784-800 (tap không xóa grab); HandCameraPanel.tsx:811-826 (tap không `endHold`) |
| G6 | Điểm tay tới `findNearest` trễ pha (One Euro Z 0,5 Hz + kẹp 1,0 m/s): tay tới kệ rồi, điểm còn ở −0,30 m | (1) không lấy được đồ kệ | **Cao** (tham số + thứ tự code) | HandCameraPanel.tsx:410-470 (`trackHand` lọc sau mapper); handMath.ts:367-376 (`isShelfZone` trên điểm đã lọc) |
| G11 | Tâm vật cầm kẹp ở −0,385 m (cốc 10 cm), không tới mặt kệ −0,450 m; vật nhảy 6,5 cm lúc cầm/buông | (1)+(2) cầm khó, vật không theo tay | **Cao** (công thức) / số 6,5 cm theo ví dụ cốc | benchMath.ts:106-150 (`limitZ = 0,435 − halfZ'`); handSession.ts:700-720 (move qua `clampToBench`) |
| G8 | Hai đồng hồ 150 ms cùng reset khi 1 khung nhiễu pose/ratio; ở 15 Hz chỉ còn 2-3 khung | (1) cầm khó (đặc biệt khi tay xa, nhiễu lớn) | **Cao** (code) / tần suất nhiễu cần đo M3 | handMath.ts:77-95 (`PinchStateMachine`); :728-732 (thoát `grab-intent` khi `pose !== 'pinch'`) |
| G10 | Vị trí kệ hiển thị (reconcile `slotX`) lệch vị trí logic tới 0,16 m khi số vật kệ đổi | (1) không lấy được đồ kệ (vật thứ 2 trở đi) | **Trung bình-cao** (cơ chế chắc, mức lệch tùy số vật) | App.tsx:1732-1762 (reconcile) vs :2504-2512 (ctx dùng state thô); verify-vong46-tay-t1.ts:154-184 (fixture trùng khít) |
| G13 | Đáp kệ chỉ khi điểm BUÔNG (trễ 100 ms + lọc) còn trong vùng kệ; buông ở mép → rơi xuống bàn | (1) đặt lên kệ fail | **Cao** (code) | handSession.ts:499-502 (`shelfLanding` trên điểm buông); :1061-1069 (lật slot `'bench'` tick đầu) |
| G12 | Điểm buông lấy ở ĐẦU cửa sổ xác nhận 100 ms → vật rơi lệch 5-10 cm khi tay đang di chuyển | (1)+(2) buông không đúng chỗ | **Cao** (code) / mức lệch tùy vận tốc tay | handMath.ts:734-750 (`releaseStartPoint`); handSession.ts:671 (commit 100 ms) |
| Phụ | Cooldown 150 ms ăn nửa cửa sổ cầm lại 300 ms; hòa < 1 cm ưu tiên workflow; rơi chậm 76% ở 15 Hz; vận tốc buông trễ 1 khung + EMA 2 lần lọc | (1)+(2) | Trung bình | handMath.ts:77, :310, :540-585; handSession.ts:334-338, :985-990 |

Lưu ý cuối: G9 + G6 + G7 (pose, PT §1.3) là 3 cửa **độc lập và cùng đóng
trên tay thật nhón đồ kệ** — sửa chỉ 1 cửa thì tay vẫn không lấy được đồ kệ,
giống như PT đã kết luận cho 2 cửa của nó. Thứ tự §4.1 (#1 pose → #2 trễ pha
→ #3 tap → #4 vị trí/kẹp → #5 đồng hồ) là thứ tự làm, không phải thứ tự quan
trọng: cả 5 đều cần trước khi tuyên bố "lấy đồ kệ được bằng tay thật".
