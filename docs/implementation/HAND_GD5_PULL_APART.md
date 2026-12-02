# Vòng 30a (GĐ5a) — Kéo rời bộ phận (pull-apart) bằng tay camera

Thí điểm WF-11 (kéo nhiệt kế ra/vào cốc) + WF-14, WF-15, WF-03. Chỉ kéo rời —
**không làm xoay** (Vòng 30b, làm sau). Local run copy only, chưa đẩy.

> **Ảnh chụp trước refactor V32 (nhãn gắn ở V37):** doc này trích địa chỉ
> `handGrabRef (:327–350)`, `handleHandEvent (:2565–2700)`, `startHandDrop
> (:2735–2880)` — tất cả đã lệch sau refactor V32 + V35 + V36. Địa chỉ hiện
> hành: `handleHandEvent` :2784 (vỏ mỏng), đường rơi `stepHandDrop`
> (`handSession.ts:879`). Nội dung lịch sử bên dưới giữ nguyên.

## §0. Phạm vi + quyết định đã chốt

- User chốt thiết kế GĐ5 ngày 2026-11-27 ~16:18: thứ tự Vòng 29 → kéo rời →
  xoay; ngưỡng tách **3 cm** / gắn lại **1 cm**.
- Vòng 29 (R10) đã xong và parent đã kiểm chứng (battery 2.791 PASS, chunk
  984.395 B). Vòng này nối tiếp đúng thứ tự đó.
- Kéo rời = kéo thường vật con đang gắn, khác ở ngưỡng. Không sửa code guard
  (guard chỉ lật theo trạng thái gắn); không đổi solver khoa học, GUM, trọng
  lực, luật Vòng 25/29; không chạm `public/hand-tracking/`, scorm zip,
  `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.

## §1. Đã làm — file thay đổi

| File | Đổi gì |
|------|--------|
| `src/hand-tracking/handMath.ts` (+103 dòng, :1310–1412, append) | `PULL_DETACH_DISTANCE_M = 0,03`, `PULL_REATTACH_DISTANCE_M = 0,01`, `PULL_INTENT_DISTANCE_M = 0,006`, `PULL_TAP_MAX_MS = 250`; `PullState = 'attached' \| 'pull-intent' \| 'pulled' \| 'free'`; `pullDistanceFromAnchor` (khoảng cách 3D từ neo tay); `updatePullState` (trễ hai ngưỡng 3 cm / 1 cm); `isPullTap` (tap < 250 ms + < 6 mm không tách). |
| `src/hand-tracking/handRedockCheck.ts` (mới, 261 dòng) | `checkHandRedock` thuần: verdict gắn lại (miệng bình / đĩa cân / móc lực kế) tái dùng đúng số dock chuột; `canRedockIntoVessel` (đúng điều kiện chuột); `HandRedockVerdict` (có `instanceId` echo như verdict ống đong). |
| `src/App.tsx` | `handGrabRef` thêm `attachedAtGrab`, `pullState`, `pullAnchor` (cố định), `grabStartedMs`, `maxPullDistanceM` (:327–350); `handRedockVerdictRef` (:364); `requestHandRedockVerdict` + `evaluatePullTransition` trong `handleHandEvent` (:2565–2700); `startHandDrop` hỏi verdict gắn lại + đáp đúng cao độ dock (:2735–2880); nhánh `'grab'` ghi trạng thái gắn lúc cầm (:2888–2920); nhánh `'move'` đánh giá kéo rời mỗi commit (:2950–2956); nhánh `'release'`/`'place'`/`'tracking-lost'` đánh giá tại điểm tay cuối (:2982–3015); listener `'openlab:hand-redock-verdict'` (:3056–3083); thêm `lang` vào deps `handleHandEvent` (toast kéo rời). |
| `src/three-runtime/LabViewport3D.tsx` | `handleHandRedockCheck` (:10096–10153) + đăng ký `'openlab:hand-redock-check'` (:10155) + gỡ khi unmount (:10296); import `checkHandRedock` (:70–74). |
| `src/i18n/vi.ts`, `src/i18n/en.ts` | 2 key mới: `layout.handPulledApart` ("Đã kéo ‘{name}’ ra khỏi ‘{parent}’"), `layout.handRedocked` ("Đã cắm ‘{name}’ lại vào ‘{parent}’"). |
| `scripts/verify-vong30-hand-gd5.ts` (mới, 615 dòng) | 148 checks (xem §7). |
| `scripts/verify-vong16-hand-cylinder-drop.ts` (1 dòng) | Check chuỗi vòng rơi cập nhật theo dạng mới (`handVerdict?.centreX ?? handRedock?.centreX ?? curX`) — hành vi không đổi, chỉ cách viết. |
| `scripts/verify-vong29-hand-drop-landing.ts` (1 check) | Đếm `resolveCatalogFootprint,` 2 → 3: dấu phẩy thứ 3 là deps `handleHandEvent` (Vòng 30a thêm `lang` sau resolver); resolver vẫn chỉ TRUYỀN ở 2 chỗ (reconcile + startHandDrop). |

## §2. Làm rõ thiết kế (khác / bổ sung so với doc GĐ5 §3)

1. **pullAnchor CỐ ĐỊNH, khác grabAnchor.** `grabAnchor` neo lại khi mất tay
   > 400 ms (GĐ1 §2.7); neo lại `pullAnchor` sẽ reset khoảng cách kéo và gây
   tách/gắn sai. `pullAnchor` = điểm tay lúc chụm, không đổi suốt lần cầm.
   Sau khi gắn lại vào dock **mới** (vật cha khác), `pullAnchor` reset về điểm
   tay lúc gắn lại — nếu không, khoảng cách đo từ neo cũ ở vật cha trước sẽ
   tách vật ngay lập tức ở commit sau.
2. **Gắn lại qua verdict (§3.5), không qua slot/đích đã lưu.** Thiết kế §3.2
   nói "commit dock lại (slot cũ + đích cũ, vị trí dock cũ đã lưu trong ref
   lúc chụm)". Bản làm dùng `checkHandRedock` tại điểm tay: trường hợp thường
   (không gì di chuyển) verdict trả đúng slot + đích cũ; trường hợp vật cha
   đã bị dời (tay kia/chuột) thì không dock nhầm vào đích cũ; và cho phép cắm
   vào bình **khác** nếu tay đang ở trên bình đó. Gắn lại chỉ lật khi có
   verdict (`canRedock = true`) — gần mà không có dock thì vẫn `'pulled'`
   (vật độc lập, không tự nhận đã gắn).
3. **Khoảng cách đo theo điểm TAY, không theo vị trí logic của vật.** Vật con
   đang gắn không di chuyển ở tầng logic (chỉ tầng trực quan theo tay) nên đo
   theo vật sẽ luôn ≈ 0 và không bao giờ tách. Đo 3D (X + Z + cao): kéo nhiệt
   kế LÊN khỏi cốc và kéo cành cây SANG NGANG khỏi bình đều tính.
4. **Đánh giá kéo rời cả ở `'release'`/`'place'`/`'tracking-lost'`.** Throttle
   commit 100 ms: tay kéo nhanh rồi buông trong một nhịp thì `'move'` chưa
   kịp lật ngưỡng. Nhánh buông đánh giá lại tại điểm tay cuối — kéo ≥ 3 cm
   thì undock rồi mới rơi; còn gắn thì ở yên, không rơi.
5. **Vật còn gắn thì KHÔNG commit vị trí** (reconcile sẽ kéo về cha — commit
   cũng vô ích); chỉ tầng trực quan đi theo tay. Vật đã tách/vốn tự do thì
   commit như cũ.
6. **Buông trên dock hợp lệ: rơi tới đúng cao độ dock rồi dock** (miệng bình
   0,016 m / đĩa cân 0,068 m / móc lực kế 0,025 m — như chuột truyền vào dock
   handler; reconcile chuẩn hoá lại sau: nhiệt kế 0,035 m, vật khác 0,016 m
   trong bình; đĩa cân 0,068 m). Không rơi tới mặt bàn rồi mới bật lên
   (xuyên qua đĩa cân). Vòng lặp rơi dùng `stepDrop(y − cao độ dock, …)`.
7. **Thứ tự ưu tiên lúc đáp** (thiết kế §3.5 + Vòng 29): verdict dock ống đong
   (Vòng 16, specimen) > verdict gắn lại này > R10 free landing (Vòng 29) >
   hành vi cũ. `startHandDrop` chỉ hỏi verdict gắn lại khi KHÔNG có verdict
   ống đong; có verdict gắn lại thì không tìm chỗ trống R10.
8. **Tap không tách là hệ quả của ngưỡng**, không cần nhánh riêng: tap
   (< 250 ms + < 6 mm) không bao giờ tới 6 mm nên máy trạng thái ở yên
   `'attached'`. `isPullTap` là hàm thuần để test luật này (App không gọi —
   máy trạng thái đã chứa luật).
9. **Toast tách không trùng toast cân.** Dock handler đã toast riêng khi tháo
   khỏi đĩa cân ("Đã lấy … khỏi đĩa cân → khối lượng còn lại …") nên
   `evaluatePullTransition` bỏ toast của mình trong trường hợp đó; các slot
   khác (bình / móc / lưới) thì toast `layout.handPulledApart`.

## §3. Thí điểm WF-11 — bảng trạng thái 7 bước (thiết kế §3.3)

| Bước | Hành động tay | Trạng thái logic | Guard WF-11 (không sửa code) |
|------|---------------|------------------|------------------------------|
| 0 | Nhiệt kế trong cốc, đèn cháy, T = 100 °C, stopwatch 20 s | `attachedToInstanceId = BKR-0001`, `inside-vessel` | s1 pass (s1k); s3 pass (s3e) |
| 1 | Chụm + kéo lên < 3 cm | `pull-intent`, vẫn gắn, không commit vị trí | Vẫn pass |
| 2 | Kéo qua 3 cm | Undock commit → `attachedToInstanceId = null`, `attachmentSlot = 'bench'` | s1 → **fail s1c**; s3 → fail s1c |
| 3 | Cầm trên không / đặt xuống bàn | Vật độc lập; buông → `startHandDrop` (+ R10) | Vẫn fail s1c/s3 — đúng: thí nghiệm đã gián đoạn |
| 4 | Kéo về < 1 cm (chưa buông) + verdict | Dock lại (`inside-vessel`, BKR-0001) | Pass lại s1/s3 |
| 5 | Cắm lại bằng cách thả xuống miệng cốc | Verdict lúc đáp → dock `inside-vessel` | Pass lại s1/s3 |
| 6 | Nhiệt kế đã tách, tiếp tục đun | Không có nhiệt kế trong cốc | s3 **không thể pass** (fail s1c trước khi đọc T) — đúng sư phạm |

Cả 7 bước đều có assert trong `verify-vong30-hand-gd5.ts` §2 (guard đọc fixture
thật, không mock guard).

**Giới hạn đã biết (thiết kế §3.2):** ở 3 cm, bầu nhiệt kế có thể vẫn ngập trong
nước (cốc cao ~9,5 cm). Guard lật ở 3 cm tức là guard theo **trạng thái gắn (ý
định lấy ra)**, không theo vị trí bầu. Chấp nhận trong GĐ5: khoảng lệch chỉ tồn
tại trong lúc đang kéo chủ động. Phương án chính xác hơn (tách khi bầu vượt
miệng bình) để dành vòng sau nếu giáo viên yêu cầu. `measuredTempC` của nhiệt
kế giữ nguyên giá trị cuối sau khi tách (không có mô hình nguội đi trong GĐ5);
guard không đọc nó sau khi tách (s3 đã fail ở điều kiện attachment trước khi
đọc T), nên không có guard nào bị lừa.

## §4. WF-14, WF-15, WF-03 — guard lật theo trạng thái gắn

| Workflow | Vật con kéo rời | Guard lật |
|----------|-----------------|-----------|
| WF-14 s2 | Cành có lá TWG-0001 / cành không lá TWG-0002 ra khỏi bình tam giác | s2c (thiếu cành có lá) / s2d (thiếu cành không lá); cắm lại → pass s2f; 2 cành chung 1 bình → s2e |
| WF-15 s2 | Giấy pH LIT-0001 ra khỏi ống nghiệm TUB-0001 | s2b (chưa nhúng vào ống mẫu nào); nhúng lại → pass s2f |
| WF-03 s3 | Quả nặng WGT-0001 khỏi móc lực kế DYN-0001 | s3b (chưa móc vào lực kế); móc lại → pass s3e (F = 0,49 N; `springExtensionN` do reconcile tính từ attachment — fixture đặt sẵn 0,49 N như reconcile sẽ tính) |

## §5. WF-01 / WF-02 (phụ) + WF-09 (R4) — xác minh cơ chế reconcile

- **WF-01 (cân): ĐÃ XÁC MINH — reconcile dùng attachment, không dùng vị trí.**
  `panItemsByBalance` trong `reconcileCumulativeLabMeasurements`
  (App.tsx:1560–1571) chỉ xây từ `attachedToInstanceId` +
  `attachmentSlot === 'balance-pan'`; `measuredMassG` = tổng
  `computeItemTotalMassG` của vật trên đĩa. Tách cốc khỏi cân (undock commit)
  → `measuredMassG` → 0 ngay → WF-01 s2 fail s2b. Không cần sửa guard, không
  còn điểm chờ.
- **WF-02: không có vật con để kéo rời.** s2 đọc thể tích trong ống đong
  (`liquidLevelMl`), không đọc attachment. Ghi nhận, không có guard lật.
- **WF-09 (R4 — mức tràn khi tách vật mẫu): ĐÃ XÁC MINH.** Reconcile bình
  tràn (App.tsx:2186–2200): `submergedVolCm3` chỉ tính vật gắn
  `inside-vessel` (trừ nhiệt kế); tách trụ SLD khỏi bình tràn → thể tích chìm
  → 0, `overflowingVolumeMl` → 0, mực nước trong bình = mực còn lại sau tràn.
  Nước đã tràn vào cốc hứng thì **ở lại cốc hứng** (dock handler cộng vào
  `baseLiquidLevelMl` của cốc lúc cắm, không hoàn lại khi rút ra — giống hệt
  đường chuột). Guard WF-09 s3 kiểm attachment **trước** khi đọc tràn (s3a),
  nên tách là fail s3a ngay cả khi số tràn trong fixture vẫn còn 24,5 ml.
  Hành vi nhất quán, không cần sửa code.

## §6. Ngưỡng verdict dock tay vs chuột (§3.5) — parity

| Slot | Ngưỡng tay (Vòng 30a) | Ngưỡng chuột (`evaluateLabDockingTarget`) |
|------|------------------------|------------------------------------------|
| `inside-vessel` (miệng bình) | XZ < 0,105 m | XZ < 0,105 m |
| `balance-pan` (đĩa cân) | < 0,165 m từ tâm đĩa (lệch 2 cm theo yaw) | < 0,165 m từ tâm đĩa (cùng công thức) |
| `dynamometer-hook` (móc lực kế) | < 0,105 m từ tâm móc | < 0,105 m từ tâm móc |
| Khẩu độ ống đong | maxDim > 32 mm hoặc minDim > 26 mm → không lọt (trừ nhiệt kế) | Cùng số, cùng miễn trừ nhiệt kế |
| Điều kiện vào bình | nhiệt kế, hoặc kind `specimen`, hoặc vật nặng/đặc (`calibration-weight`, `solid-cylinder`, `solid-sphere`, `solid-block`, `hollow-cylinder`), hoặc `canSubmergeInVessel` | `isSpecimenOrWeight` — cùng danh sách (giấy pH đi qua cờ `canSubmerge`) |

Kéo rời rồi cắm lại dock đúng: bước 4–5 bảng §3 (verdict tại điểm tay +
dock qua `handlePhysicalDockInteraction` như thả chuột).

## §7. Vật con sau khi tách là vật độc lập — đã kiểm

- Sau undock commit: `attachedToInstanceId = null`, `attachmentSlot =
  'bench'`, `assemblyGraph.detach` đã gọi (nhánh `slot === 'bench'` trong
  `handlePhysicalDockInteraction`, App.tsx:3797–3798). Vật có transform riêng,
  commit di chuyển 100 ms/lần chạy bình thường, buông thì `startHandDrop`
  bình thường (+ R10).
- Guard đọc đúng trạng thái độc lập: WF-11 s1c/s3 fail ngay sau tách; WF-14
  s2c/s2d, WF-15 s2b, WF-03 s3b fail ngay sau tách; gắn lại thì pass lại
  (assert trong script §2–§3).
- Vật con `inside-vessel` của vật cha vẫn dời cùng cha trong cùng một lượt
  reconcile (Vòng 25/29, không đổi).

## §8. Checkpoint (chạy lại bởi subagent — parent kiểm chứng độc lập sau)

- Script mới `scripts/verify-vong30-hand-gd5.ts`: **148 PASSED, 0 FAILED**
  (§0 hằng số + export; §1 khoảng cách 3D; §1b máy trạng thái; §1c tap;
  §2 bảng 7 bước WF-11; §3 WF-14/15/03; §4 WF-01/02/09; §5 verdict gắn lại;
  §6 nối dây + i18n tĩnh; §7 hồi quy GĐ1–GĐ4 + Vòng 29).
- `npx tsc --noEmit`: **exit 0** (1 lỗi ban đầu: TS narrowing của biến `best`
  gán trong closure ở `checkHandRedock` — sửa bằng cách làm `consider` thuần,
  trả về best mới).
- `npm run build`: **exit 0**, chunk chính `dist/assets/index-*.js` =
  **987.355 B** (+2.960 B so với Vòng 29, margin 61.221 B dưới trần 1.048.576 B).
- Toàn bộ battery: **66/66 script exit 0**. Tổng: **2.941 PASS, 0 FAIL,
  3 SKIP** (2.791 sau Vòng 29 + 148 mới + 1 check Vòng 16 sửa lại + 1 check
  Vòng 29 sửa lại; 3 SKIP là giới hạn KaTeX CSS tsx đã biết). Lưu ý đếm: tổng
  naive bằng `grep "[0-9]+ PASSED"` cho 2.729 vì một số script in dạng khác
  ("N PASS", "X/Y") — theo quy ước battery bấy lâu, tổng lấy theo phép cộng
  baseline (tổng trước + suite mới), không lấy số grep.
- 2 check cũ fail trong lúc chạy battery, đều là check chuỗi tĩnh lỗi thời
  (không phải hồi quy hành vi) — đã cập nhật: `verify-vong16-hand-cylinder-drop`
  (dạng ternary cũ → dạng `??` mới; hành vi rơi về tâm verdict không đổi) và
  `verify-vong29-hand-drop-landing` (đếm dấu phẩy resolver 2 → 3 vì deps thêm
  `lang`; resolver vẫn chỉ truyền ở 2 chỗ).
- `verify-i18n` xanh (2 key mới có mặt ở cả vi + en).

## §9. Các điểm §10 đã kiểm + kết quả

| Điểm §10 | Kết quả |
|----------|---------|
| R4 — mức tràn WF-09 khi tách vật mẫu | Đã kiểm (§5): tách → chìm 0, tràn 0, fail s3a trước khi đọc tràn; nước đã tràn ở lại cốc hứng (như chuột). |
| §3.5 — verdict dock tay vs chuột | Đã kiểm (§6): cùng số 0,105 / 0,165 / 0,105 m + kẹp khẩu độ 32/26 mm; cắm lại dock đúng. |
| Vật con sau tách: độc lập hay vẫn là con? | Đã kiểm (§7): độc lập hoàn toàn (attachment null + `assemblyGraph.detach` + transform riêng + guard đọc đúng). |
| WF-01/WF-02 phụ | WF-01 đã xác minh (reconcile cân dùng attachment); WF-02 không có vật con để kéo rời. |
| i18n | 2 key mới vi+en đồng bộ, verify-i18n xanh. |

## §10. Chỉ kiểm được bằng tay thật + camera thật sau merge

- Cảm giác kéo 3 cm / gắn lại 1 cm bằng tay thật (ngưỡng có quá nhạy hay quá
  lì không; rung tay có gây tách/gắn nhấp nháy không).
- Nhiệt kế kéo lên: tầng trực quan có theo tay mượt không trong lúc logic vẫn
  gắn (pull-intent); lúc tách có "bật" ra khỏi cốc một cách tự nhiên không.
- Cắm lại bằng cách thả xuống miệng cốc: verdict có bắt đúng khi tay hơi lệch
  khỏi tâm cốc không; vật rơi tới cao độ dock có mượt không (đặc biệt đĩa cân
  0,068 m và móc lực kế 0,025 m).
- Kéo cành cây / giấy pH / quả nặng bằng tay: cảm giác tách có giống nhiệt kế
  không; giấy pH mỏng có khó chụm không.
- Toast tách/gắn lại có xuất hiện đúng lúc, đúng tên vật/cha không (cả vi + en).
- Dấu hiệu tay: tay trái/phải, tay to/nhỏ có ảnh hưởng gì tới ngưỡng 3 cm
  (khoảng cách đo theo điểm tay đã map ra bàn, không theo cỡ tay) không.
- Hai tay: kéo rời bằng tay 2 (tay chụm dẫn) trong lúc tay 1 neo — chưa kiểm
  (GĐ3 hai tay + Vòng 30a chưa giao nhau trong test).
- Không có máy yếu thật nên không tuyên bố gì về FPS/trễ của đường verdict
  mới (dispatch đồng bộ, chi phí ≈ 0 — một lần duyệt danh sách instances).

## §11. Chưa làm (Vòng 30b — xoay, làm sau)

- Xoay 2 tay (`TwoHandRotateTracker`, event `openlab:hand-rotate`, SLB/PRM ghi
  `incidentAngleDeg`) — theo thiết kế GĐ5 §2, chưa chạm vào trong vòng này.
- Mô hình nguội của nhiệt kế sau khi tách (ghi trong giới hạn §3).
- Tách khi bầu nhiệt kế vượt miệng bình thay vì theo trạng thái gắn (ghi trong
  giới hạn §3 — chỉ làm nếu giáo viên yêu cầu).
