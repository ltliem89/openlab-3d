# NCKH — Đo thực & kiểm chứng tay thật (nghiên cứu viên #8)

- Ngày: 28/11/2026. Phạm vi: chỉ đọc code/doc trong `~/workspace/openlab-3d-v250-run`,
  chỉ viết file này. Không sửa code/script/file cũ, không chạy git/push, không chạm
  `~/workspace/openlab-3d`, không can thiệp V42 hay chuyên gia phân tích nguyên nhân gốc.
- Nền tảng (KHÔNG viết lại): `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md`
  (418 dòng) đã kết luận 4 cơ chế hỏng + §6 checklist đo thực; file này đào sâu
  **giao thức đo M1–M6, checklist trước buổi đo, và điểm mù kiểm định** bằng
  bằng chứng file:dòng từ code + script thật.
- Các nguồn chính khác: `docs/implementation/HAND_ROADMAP_IRONMAN.md`,
  `docs/implementation/INTL_VONG46_TAY_T1.md`, biên bản Phiên 14 §6.2 (nhóm đo
  M1–M6), `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md`,
  `scripts/verify-vong46-tay-t1.ts` (94 lệnh `check(` tĩnh, 95 PASSED runtime —
  chênh 1 đúng mẫu "1 check trong thân vòng lặp sub-run", cùng mẫu Phiên 14
  ghi cho V44: tĩnh 65 vs runtime 66), `scripts/verify-vong26-hand-depth.ts`,
  `scripts/verify-vong27-hand-two.ts`, `scripts/verify-vong28-hand-perf.ts`,
  `scripts/verify-vong30-hand-gd5.ts`, `scripts/verify-hand-tracking.ts` (Vòng 2),
  `src/hand-tracking/handMath.ts`, `src/hand-tracking/handSession.ts`,
  `src/hand-tracking/handPerf.ts`, `src/three-runtime/perfStats.ts`,
  `src/components/panels/PerfHud.tsx`,
  `src/components/hand-tracking/HandCameraPanel.tsx`,
  `src/three-runtime/LabViewport3D.tsx`.

## §0. Tóm tắt — 5 điều người đọc chỉ cần nhớ

1. **Script V46 kiểm logic sau khi đã có điểm tay đúng, không kiểm điểm tay
   thật có tới được vùng kệ hay không** — nó tự điền `s/sRef = 0,49`
   (`verify-vong46-tay-t1.ts:235`), tự điền sẵn `P_SHELF`
   (`:184`), và §3 chỉ kiểm hàm màu + chuỗi code, không gọi
   `classifyFingerPose` với landmark chụm-thật lần nào (PT §1.4).
2. **`latencyMs` trên HUD KHÔNG phải độ trễ cảm nhận** — nó chỉ đo từ lúc panel
   dispatch cursor tới lúc viewport render xong tay ảo
   (`LabViewport3D.tsx:6362`, `performance.now() - hc.cursorReceivedAtMs`),
   không gồm thời gian inference trước đó và không gồm commit logic 100 ms
   (`handSession.ts:671`). HUD có thể hiện số nhỏ trong khi tay vẫn ì
   300–500 ms. M6 phải đo thêm bằng đếm khung hình trên clip (xem §2 M6).
3. **Có 4 số đo bắt buộc TRƯỚC mọi vòng sửa tay** (xem §1 + §4): trung vị
   inference, delegate + độ phân giải, `latencyMs`, trạng thái "2 TAY" — vì
   3 trong 4 điểm hỏng (cổng 2 tay, nấc hạ cấp, trễ) chỉ phân biệt được bằng
   4 số này, và không có chúng thì mọi tune đều đoán mò (PT §2.3 mục 1).
4. **Chưa có "số thật" nào cho 3 đại lượng quyết định sửa:** `s/sRef` thực tế
   lúc với tay lên kệ (ước tính 0,70–0,78, chưa đo), `lm9.y` thực tế lúc với
   tay (dải kệ [0,05, 0,25] m ↔ `lm9.y ∈ [0,414, 0,643]`, chưa đo), và dấu
   map chiều sâu theo trực giác user (cần xác nhận 30 giây, PT §3.2).
   Vòng sửa nào cũng phải lấy 3 số này trước, không được tự điền như script.
5. **Máy trường sẽ tệ hơn máy user theo cả 5 trục** (tay học sinh nhỏ hơn,
   CPU yếu hơn, ánh sáng lớp xấu hơn, khoảng cách ngồi không chuẩn, không
   hiệu chuẩn lại theo từng học sinh) — xem §5. Mọi ngưỡng đạt của M1–M6
   phải đo lại trên máy trường, không suy từ máy user.

### Bảng hằng số quyết định đo (để tra nhanh khi đọc số)

| Đại lượng | Giá trị | Nguồn |
|---|---|---|
| Tới kệ cần `s/sRef ≤ 0,497` | `ln(s/sRef) ≤ −0,698` | `handMath.ts:347-350`, `SHELF_SNAP_Z_M = −0,44` |
| `s/sRef` thực tế ước tính lúc ngồi 60 cm | 0,70–0,78 → Z ≈ −0,19 m | PT §1.2 (chưa đo) |
| Dải cao kệ [0,05, 0,25] m ↔ `lm9.y` | [0,414, 0,643] | `handMath.ts:355`, `:367-376` |
| Cửa pose `pinch` | tỉ lệ < 0,30 VÀ 3 ngón giữa/áp út/út xòe | `handMath.ts:463` |
| Giữ chụm → grab / xác nhận buông | 150 ms / 100 ms | `handMath.ts` (`PinchStateMachine`), `:306` |
| One Euro X / Z / H | 1,0 Hz / 0,5 Hz / 1,0 Hz, beta = 0 | `handMath.ts`, `HandCameraPanel.tsx:164-166` |
| Kẹp tốc độ tay X/Z / cao | 1,0 m/s / 0,6 m/s | `handMath.ts:301-302` |
| Commit vị trí vật đang cầm | thưa 100 ms | `handSession.ts:671` |
| Cổng 2 tay: trung vị < 40 ms, đủ 30 mẫu, giữ 5 s | một chiều (latched); hạ cấp CPU tắt + đếm lại | `handMath.ts:1009-1013`, `:1041-1046` |
| Nấc hạ cấp: bỏ khung / hạ CPU / nấc cuối | > 50 ms / > 100 ms / > 150 ms bền 2 s | `handMath.ts:218`, `:220`, `:1323-1327` |
| Zoom: vào khi span đổi > 10% cùng chiều ≥ 200 ms; kẹp ±3%/khung | `lastSpan = span` thật (phần thừa bị vứt) | `handMath.ts:1066-1071`, `:1133-1158` |
| Xoay vật: vùng chết 1°/khung, kẹp ±3°/khung, giữ 100 ms, dấu −1 chưa xác minh | vật kệ không bao giờ là đích xoay | `handMath.ts:1507-1519`, `:1535` |
| Xoay khung nhìn (thiết kế, chưa có code) | vào `\|P\| ≥ 0,12` giữ 200 ms; ra `\|P\| < 0,06` giữ 100 ms; ω = 150×(\|P\|−0,05), tối đa 60°/s | `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md:178-195`; grep `rotateViewport` trong `src/` = 0 trúng |
| Mục tiêu trễ (roadmap) | < 150 ms (GPU) / < 250 ms (CPU degrade); inference ≥ 25 fps, render ≥ 30 fps trên máy trường | `HAND_ROADMAP_IRONMAN.md:290-301`, `:335`, `:416-417` |
| `sRef` mặc định (chưa hiệu chuẩn) | `0,19 × videoWidth` (≈ 121,6 px ở 640 px) | `handMath.ts:293`; `HandCameraPanel.tsx:422` |
| Hiệu chuẩn tay | nút "Hiệu chuẩn tay", 15 mẫu (~0,5 s), chỉ tay chính (slot A) | `HandCameraPanel.tsx:209-211`, `:262`, `:432` |

---

## §1. User cần làm gì TRƯỚC buổi đo (checklist D0 — bắt buộc)

Buổi đo dùng **bản V46 local** (zip đã gửi 17:11 ngày 28/11, link Muse hết hạn
30/11 ~17:11): giải nén, chạy máy chủ tĩnh (`npx serve .` hoặc
`python -m http.server 8000`), mở `localhost` — không mở trực tiếp file
`index.html`. Làm checklist này **trước** mọi vòng sửa tay, trên đúng máy +
đúng camera + đúng tư thế ngồi sẽ dùng để test.

### 1.1. Bốn số HUD bắt buộc — mở app với `?perf=1`, bật camera

HUD chỉ hiện khi URL có `?perf=1` (`PerfHud.tsx:2`). Số tay đọc mỗi ~1 s
(`PerfHud.tsx:56-60`); trung vị inference là trung vị 30 khung gần nhất
(`perfStats.ts`: `inferenceMedianMs`, `inferenceSamples` tối đa 30). Đọc khi
tay đang cử động nhẹ đều (không để tay yên hoàn toàn — lúc rảnh viewport
render theo nhu cầu nên FPS render = 0 là đúng, xem `PerfHud.tsx:48-49`).

| # | Số cần đọc | Đọc ở đâu / cách đọc | Ngưỡng quyết định |
|---|---|---|---|
| 1 | **Trung vị inference (ms)** + số mẫu | HUD `?perf=1`, dòng inference; ghi cả `inferenceSamples` (phải = 30 mới đủ cửa sổ; < 30 thì cổng 2 tay chưa đủ mẫu để mở) | < 40 ms: cổng 2 tay mở được; 40–50 ms: cổng đóng, chưa bỏ khung; > 50 ms: bỏ khung xen kẽ (15 Hz); > 100 ms: hạ CPU 320×240; > 150 ms bền 2 s: nấc cuối 240×180 @ 15 Hz |
| 2 | **Delegate + độ phân giải video** | HUD: `GPU/CPU` + `640×480` / `320×240` / `240×180` (mặc định `GPU` + `640×480` khi chưa hạ cấp, `perfStats.ts`) | `CPU` hoặc không phải `640×480` = máy đã rơi vào nấc hạ cấp — ghi rõ nấc nào, vì mọi đo sau đó (M4/M5/M6) đều chạy ở nấc đó, không phải ở 30 fps đầy đủ |
| 3 | **`latencyMs` tay→vật (ms)** | HUD: số latency; ghi 3 giá trị trong 10 s tay cử động đều: nhỏ nhất / thường gặp / lớn nhất (số này là giá trị khung render gần nhất, nhiễu theo từng khung — đọc 1 lần không có nghĩa) | Mục tiêu < 150 ms (GPU) / < 250 ms (CPU degrade). **Cảnh báo đọc số:** đây chỉ là trễ tầng trực quan (dispatch cursor → render tay ảo, `LabViewport3D.tsx:6362`), KHÔNG gồm inference và KHÔNG gồm commit logic 100 ms — xem §0 mục 2. Số này nhỏ không chứng minh tay không chậm |
| 4 | **Trạng thái "2 TAY"** | Giơ cả 2 tay xòe trước camera ≥ 6 s, nhìn panel camera: có hiện huy hiệu **"2 TAY"** không (`HandCameraPanel.tsx:1106-1108`, `:1161-1163`) và dòng trạng thái có phải `layout.handTwoHandsOn` thay vì `layout.handOneHandOnly` không (`:1190`)? | Hiện "2 TAY" = cổng đã mở (trung vị < 40 ms đủ 5 s). Không hiện = cổng đóng → zoom/xoay 2 tay chết hẳn, không phải "yếu" (PT §4.1). Lưu ý: đang cầm vật thì cổng bật bị hoãn tới lúc buông (`pendingTwoHands`, `HandCameraPanel.tsx:980-986`) — đo lúc tay trống, không cầm gì |

Ghi kèm 3 số phụ cùng lúc (cùng một lần đọc HUD, đừng đo riêng lẻ rồi ghép):
`droppedFrames` (số khung đã bỏ — tăng nhanh = đang ở nấc bỏ khung),
FPS render thật (mục tiêu ≥ 30 fps), và số mẫu inference (đủ 30 chưa).

### 1.2. Ba xác nhận 30 giây — làm ngay trong buổi đo D0, trước khi sửa

| # | Xác nhận | Cách làm (30 giây mỗi cái) | Quyết định nó khóa |
|---|---|---|---|
| D0-a | **Hướng chiều sâu** | Giữ tay yên giữa khung hình, **đưa tay lại gần camera** (to ra). Trả lời 1 câu, nói lại bằng lời của mình: "tay ảo đi về phía tôi hay đi sâu vào trong?" (PT §3.2, §6.2). Không gợi ý đáp án trước. | Có lật dấu map Z (`HAND_DEPTH_LOG_K`, `handMath.ts:295`) hay không. Lật dấu sai còn tệ hơn giữ nguyên — bắt buộc có câu trả lời này trước vòng sửa chiều sâu |
| D0-b | **Chụm nhón thật** | Chụm ngón cái + ngón trỏ để nhón một vật nhỏ trên bàn như nhón đồ thật (không cố xòe 3 ngón kia). Nhìn vào tay mình / nhờ người khác nhìn: 3 ngón giữa/áp út/út có xòe không, hay cuộn lại? Thử thêm 1 lần chụm "cố xòe 3 ngón" để đối chứng. | Có nới cửa pose `pinch` (`handMath.ts:463`) hay không. Nếu chụm thật luôn cuộn 3 ngón thì cửa hiện tại loại gần như mọi lần nhón — sửa đúng cửa này, không sửa tỉ lệ chụm |
| D0-c | **Tay trái / tay phải + hiệu chuẩn** | Ghi tay nào đang test (trái/phải), và đã bấm nút **"Hiệu chuẩn tay"** chưa (15 mẫu, chỉ tay chính slot A). Nếu đã hiệu chuẩn: ghi khoảng cách ngồi lúc hiệu chuẩn (cm). Nếu chưa: `sRef` đang là mặc định `0,19 × videoWidth` — ghi rõ "chưa hiệu chuẩn". | `sRef` là mẫu số của mọi số `s/sRef` trong M1/M3. Đổi tay hoặc đổi người mà không hiệu chuẩn lại thì mọi số Z lệch hệ thống (xem §5). Đo M1/M3 phải hiệu chuẩn lại mỗi khi đổi người test |

### 1.3. Quay clip lại buổi test? Gửi log nào?

- **Quay clip: CÓ, bắt buộc cho M3/M6.** Quay bằng điện thoại thứ hai (không
  quay bằng chính máy đang chạy app): khung hình gồm **cả màn hình app
  (viewport + panel camera + HUD `?perf=1`) và tay thật của người test**
  trong cùng một khung. Lý do: chỉ có clip mới đếm được trễ tay→tay-ảo
  bằng khung hình (M6 §2) và mới thấy được tư thế ngón lúc trượt (M3).
  Quay 30 fps trở lên, đủ sáng để thấy tay. Mỗi bài đo quay 1 clip riêng,
  đặt tên theo mã bài (`M3-ke-01.mp4`…).
- **Log: app không có nút xuất log tay trong phạm vi file đã đọc** — kênh gửi
  chính là **ảnh chụp HUD + clip + phiếu ghi §2.7** (điền số bằng tay).
  Không gửi "cảm giác chung" không kèm số. Nếu hội đồng muốn log có cấu
  trúc (chuỗi `s/sRef`, `lm9`, pose theo thời gian), đó là một tính năng
  mới cần vòng riêng — không có sẵn để đòi user gửi.
- **Ảnh chụp HUD:** chụp 2 ảnh mỗi buổi: (1) lúc tay yên (số nền), (2) lúc
  đang làm bài đo (số tải). Kèm giờ chụp.
- **Gửi kèm mỗi buổi đo:** phiếu §2.7 đã điền + 4 số HUD (§1.1) + 3 câu trả
  lời D0 (§1.2) + clip. Thiếu phiếu điều kiện buổi đo thì số đo không tái
  lập được (Phiên 14 §6.2) — coi như chưa đo.

---

## §2. Giao thức đo M1–M6 chi tiết (máy user)

Quy ước chung mọi bài M1–M6:

- **Điều kiện buổi đo ghi kèm mọi lần (không ghi = không tái lập được,
  Phiên 14 §6.2):** máy (tên máy / CPU / RAM / trình duyệt), ánh sáng
  (trong nhà ban ngày / đèn lớp / ngược sáng cửa sổ / tối), khoảng cách
  ngồi (cm, đo bằng thước từ camera tới ngực), cỡ tay (đo `handSizePx`
  lúc hiệu chuẩn hoặc ghi lớp 6/7/8 + tay trái/phải), đã hiệu chuẩn chưa
  + khoảng cách lúc hiệu chuẩn, bản app (V46 local, chunk 1.004.600 B).
- **Tay thuận trước, tay không thuận sau (nếu có thời gian):** ghi riêng
  2 cột. Tay trái/phải không chỉ là "đổi bên" — mirror + hiệu chuẩn chỉ
  theo tay chính (slot A) nên tay phụ có thể cho số khác.
- **Tiêu chí đạt dưới đây là ĐỀ XUẤT của nghiên cứu viên #8, chưa phải quyết
  định hội đồng** — trừ M2 (≥ 8/10, Phiên 14 §6.2 đã chốt). Hội đồng Phiên 15
  chốt số cuối trước khi đo nghiệm thu. Ngưỡng đề xuất lấy theo bậc đã có
  trong hệ thống (8/10 như M2/D-46; < 150 ms như roadmap).
- **Đo chẩn đoán (D0, §1) khác đo nghiệm thu (M1–M6):** D0 đo TRƯỚC sửa để
  biết sửa cái gì; M1–M6 đo SAU vòng sửa tương ứng để biết sửa có xong
  không (thứ tự đầy đủ xem §4). Phiên 14 §6.2 nói "M1–M6 đo sau V46/V48"
  là nói về **đo nghiệm thu**, không cấm đo chẩn đoán D0 trước sửa.

### M1 — Full-frame: tay ảo tới khắp bàn + kệ (sau V46; đo lại sau mọi vòng đổi map/clamp)

- **Mục đích:** kiểm tra tay ảo có tới được mọi điểm làm việc không —
  **bằng tay thật**, vì clamp tay đã mở tới mép bàn (`HAND_LIMIT_X_M = 1,20`,
  `HAND_LIMIT_Z_M = 0,4875`, V46) nhưng map log nén toàn bộ sâu bàn vào dải
  `s/sRef` mà tay thật ít khi đi hết (PT §3.3): Z thực tế chỉ ~[−0,10, +0,26] m.
  Clamp mở ≠ tới được.
- **Thao tác:** đưa tay ảo (không cầm vật) lần lượt tới 7 điểm, mỗi điểm giữ
  yên 2 giây: 4 góc bàn (trái-trước, phải-trước, trái-sau, phải-sau), giữa
  bàn, mặt kệ (giữa kệ), mép sau bàn. Mỗi điểm làm **2 lần**.
- **Ghi số gì mỗi lần:** tới được hay không (tay ảo chạm đúng điểm / dừng
  trước điểm / mất dấu); nếu dừng trước: ước lượng còn cách bao nhiêu cm;
  có hiện viền amber (gần mép khung) hay toast đỏ "ra khỏi khung" không;
  `s/sRef` khoảng bao nhiêu lúc ở điểm sâu nhất (nếu HUD hiện — HUD hiện
  tại không hiện `s/sRef`, xem §3.4: ghi "không có số" thay vì bịa số).
- **Tiêu chí đạt (đề xuất):** 7/7 điểm tới được trong cả 2 lần thử; 0 lần
  mất dấu giữa chừng. Riêng 2 góc sau + kệ: chấp nhận "tới được nhưng phải
  vươn tay ra xa quá 80 cm" thì ghi là **đạt có điều kiện** (ghi khoảng
  cách ngồi lúc đó) — vì đó chính là bằng chứng map Z bị nén, không phải
  clamp hẹp.
- **Lưu ý:** tới 2 mép ngang X đòi `lm9.x ≈ 0 / 1`, tức tay nằm trong 10%
  mép khung → viền amber sẽ hiện (`isHandNearFrameEdge`,
  `handMath.ts:381-391`). Đó là hành vi đúng, không phải lỗi — ghi nhận
  chứ không trừ điểm. Phần "khu vực điều khiển" (nút/panel DOM) trong M1
  gốc của Phiên 14 **chưa đo được**: chưa có chế độ con trỏ-tay→DOM
  (PT §3.4) — ghi N/A, đo sau khi chế độ đó có code.

### M2 — Cam ngay khi chụm (sau V46; đo lại sau mọi vòng đổi luật màu/pose)

- **Mục đích:** học sinh có phân biệt được "đang chụm, chưa cầm" (cam nhạt
  `0xfcd34d`) với "đã cầm được" (cam đặc `0xf59e0b`) không
  (`handMath.ts:398-402`).
- **Thao tác:** (a) 10 lần: chụm tay **trên khoảng trống** (không cầm vật),
  giữ 2 giây; (b) 10 lần: chụm trúng cốc trên bàn, cầm lên, giữ 2 giây.
  Sau mỗi lần, người test **nói lại bằng lời của mình** (không tick chọn):
  "tay em đang chụm, chưa cầm gì" hay "tay em đang cầm vật".
- **Ghi số gì:** mỗi lần: màu tay quan sát được (xanh / cam nhạt / cam đặc /
  không đổi màu), câu nói lại đúng hay sai, có toast "chưa chạm" hiện
  không (phần (a)).
- **Tiêu chí đạt (ĐÃ CHỐT, Phiên 14 §6.2):** phần (a) ≥ 8/10 nói đúng
  "đang chụm, chưa cầm gì"; phần (b) ≥ 8/10 phân biệt được đã cầm.
  Bản lớp học: 10 học sinh thay cho 10 lần của 1 người, cùng ngưỡng 8/10.
- **Bẫy đo:** nếu chụm thật bị cửa pose loại (D0-b), phần (a) sẽ cho tay
  **xanh** (không nhận chụm) chứ không phải cam nhạt — ghi đúng màu quan
  sát được, đừng ghi "cam nhạt" theo kỳ vọng. Xanh ở phần (a) là bằng chứng
  cho vòng sửa pose, không phải "học sinh không hiểu màu".

### M3 — Cầm nắm + di chuyển (bài đo quan trọng nhất; đo chẩn đoán D0-M3 trước sửa + đo nghiệm thu sau mọi vòng sửa cầm/kệ/tốc độ)

- **Mục đích:** tái hiện điểm hỏng (1) "không lấy được đồ trên kệ" bằng số,
  và phân biệt **cửa nào đóng** trong 5 cửa (PT §1.1): vùng kệ, dính kệ,
  đích kệ, khoảng cách 20 cm, pose + giữ 150 ms.
- **Thao tác — 3 bài con, mỗi bài 10 lần:**
  - **M3-kệ (bài chính):** chụm tay trên cốc đặt trên kệ → kéo xuống bàn →
    buông. 10 lần.
  - **M3-bàn (đối chứng):** chụm tay trên cốc đặt trên bàn → kéo sang chỗ
    khác → buông. 10 lần. Đối chứng này bắt buộc: nếu cả bàn cũng trượt
    nhiều thì lỗi là cầm-nắm chung (pose/tốc độ), không phải lỗi kệ-riêng.
  - **M3-đặt-lên-kệ:** cầm cốc trên bàn → đặt lên kệ → buông. 10 lần
    (kiểm chiều 2 của V46).
- **Ghi số gì mỗi lần (phiếu M3, xem §2.7):** cầm được hay trượt; nếu trượt
  thì tay màu gì lúc trượt (xanh / cam nhạt / cam đặc — cam nhạt = chụm đã
  nhận nhưng chưa cầm được vật; xanh = chụm chưa được nhận); tay có phải
  vươn cao trong khung hình không (ước lượng `lm9.y`: cao / giữa / thấp —
  vì cao > 0,25 m thì rớt khỏi vùng kệ dù Z đã đủ, PT §1.2); tay có phải
  vươn xa quá 80 cm không; vật có rơi giữa đường không (M3-kệ/M3-bàn) /
  có đáp đúng mặt kệ không (M3-đặt-lên-kệ: y = 0,138 m, không lơ lửng).
  Nếu HUD hiện `s/sRef` (hiện chưa hiện — xem §3.4) thì ghi số; nếu không,
  ghi khoảng cách ngồi lúc với tay (cm) làm số thay thế.
- **Tiêu chí đạt (đề xuất):** M3-kệ ≥ 8/10 cầm được ngay lần chụm đầu (không
  tính lần chụm lại sau khi trượt); M3-bàn ≥ 9/10; M3-đặt-lên-kệ ≥ 8/10 đáp
  đúng mặt kệ; 0 lần vật lơ lửng sau khi buông. **Trượt do màu xanh
  (pose không nhận) và trượt do cam nhạt (chụm nhận nhưng không chạm vật)
  đếm riêng** — hai loại trượt này sửa bằng hai vòng khác nhau.
- **Đo chẩn đoán trước sửa (D0-M3):** chỉ cần 10 lần M3-kệ + 10 lần M3-bàn
  trên bản V46 hiện tại, ghi đúng phiếu trên. Đây là số nền để vòng sửa
  so sánh — không có số nền thì sau sửa không biết mình cải thiện bao nhiêu.

### M4 — Zoom 2 tay (sau V48; KHÔNG đo nghiệm thu trước V48 vì cổng có thể đang đóng)

- **Mục đích:** phân biệt 3 tầng hỏng nối tiếp (Phiên 14 §4 mục 1): cổng 2 tay
  đóng → tracker không vào → viewport kẹp gain. Đo sai thứ tự sẽ kết luận
  sai tầng.
- **Thao tác:** (a) kiểm tra cổng trước: giơ 2 tay xòe, ghi "2 TAY" có hiện
  không (§1.1 mục 4). **Nếu không hiện: dừng bài M4, ghi 0/10 do cổng
  đóng, không đo gain.** (b) Nếu cổng mở: 10 lần mở rộng 2 tay (xòe hết rồi
  mở ra) + 10 lần khép lại (mở rộng rồi khép vào), mỗi lần làm chậm rãi
  trong ~1 giây rồi giữ 1 giây.
- **Ghi số gì mỗi lần:** khung hình có phóng to/thu nhỏ rõ không (rõ /
  hơi / không); có hiện tượng zoom ngược chiều không; span 2 tay lúc bắt
  đầu/kết thúc (ước lượng bằng khoảng cách 2 tay trên màn hình, cm — HUD
  không hiện span, xem §3.4); có đang cầm vật không (luật G7: đang cầm thì
  không zoom — nếu quên buông vật thì lần đó không tính, ghi "đang cầm").
- **Tiêu chí đạt (đề xuất):** cổng mở + ≥ 8/10 lần mở rộng thấy phóng to rõ
  + ≥ 8/10 lần khép thấy thu nhỏ rõ + 0 lần zoom ngược chiều. Tốc độ đo
  thêm ở M6: mở tay nhanh (~0,2 s, span tăng ~20%) thì độ phóng to cuối
  phải đạt gần hết (~1,20×), không được mất phần lớn do kẹp ±3%/khung
  (PT §4.2) — đo bằng mắt trên clip: so khung hình trước/sau, ghi "đạt
  gần hết / chỉ được một phần / gần như không đổi".
- **Theo lớp 6/7/8 (Phiên 14 §6.2):** ghi riêng tỉ lệ theo lớp, vì tay nhỏ
  hơn → span nhỏ hơn → cùng cử chỉ mở tay cho tỉ lệ span đổi khác nhau.

### M5 — Xoay khung nhìn bằng đẩy/kéo chiều sâu (CHỈ đo sau V49 — trên bản V46 chưa có code để đo)

- **Mục đích:** kiểm tra cử chỉ mới của user (tay phải tiến + tay trái lùi →
  quẹo phải; ngược lại → quẹo trái) đúng chiều, không nhầm với twist xoay
  vật, và đủ nhanh.
- **Thao tác:** 10 lần quẹo phải (tay phải đi tới + tay trái đi lui) + 10 lần
  quẹo trái (ngược lại). Mỗi lần giữ tư thế đẩy/kéo ≥ 1 giây. Làm thêm
  10 lần twist xoay vật (2 tay chụm, vặn) làm đối chứng nhầm lẫn.
- **Ghi số gì mỗi lần:** khung nhìn có quẹo không; quẹo đúng chiều hay ngược
  chiều; có vô tình xoay VẬT thay vì khung nhìn không (nhầm twist); có vô
  tình zoom không (nhầm với mở/khép 2 tay); độ chênh lệch cỡ 2 tay lúc
  đẩy/kéo (ước lượng: một tay to ra / một tay nhỏ lại rõ hay không — vì
  ngưỡng vào là `|P| ≥ 0,12`, tương đương chênh cỡ tay ~13%, tức một tay
  tiến ~7 cm + một tay lùi ~7 cm ở khoảng cách ngồi thường; con số cm này
  là ước lượng trong thiết kế, phải đo lại bằng tay thật).
- **Tiêu chí đạt (đề xuất):** ≥ 8/10 đúng chiều mỗi hướng + ≤ 1/10 lần nhầm
  với twist + ≤ 1/10 lần nhầm với zoom. **Trước V49, M5 = "chưa đo được"**,
  không được ghi 0/10 (0/10 ám chỉ cử chỉ có mà hỏng, trong khi thực tế là
  chưa có code — grep `rotateViewport` trong `src/` = 0 trúng, PT §4.4).
- **Dấu quẹo:** hướng quẹo là quy ước cần dạy + đo (Phiên 14 §4 mục 2): nếu
  đa số quẹo ngược thì đổi chiều mapping (1 hằng số), không đổi cử chỉ.
  Ghi lại câu nói của người test ("tôi đẩy tay phải tới mà khung quẹo
  trái — ngược với tôi nghĩ") nguyên văn.

### M6 — Trễ + mượt (đo chẩn đoán D0-M6 trước sửa tốc độ + đo nghiệm thu sau vòng sửa tốc độ; đo lại trên máy trường)

- **Mục đích:** đo trễ cảm nhận thật — thứ mà không script nào đo được
  (xem §3.1) — và phân biệt trễ do inference (máy yếu) với trễ do lọc/kẹp/
  commit (code).
- **Thao tác — 3 phép đo, làm cả 3:**
  - **M6-a (HUD):** tay cử động đều trái–phải ~1 Hz trong 10 giây, đọc HUD
    (§1.1): trung vị inference, `latencyMs` (nhỏ nhất / thường gặp /
    lớn nhất), `droppedFrames` tăng bao nhiêu trong 10 giây, FPS render.
    Lặp 3 lần, lấy trung vị của 3 lần.
  - **M6-b (đếm khung hình trên clip — phép đo chính):** quay clip 30 fps
    (điện thoại thứ hai, thấy cả tay thật và màn hình). Tay đang di chuyển
    đều thì **dừng đột ngột**. Đếm số khung hình từ lúc tay thật dừng tới
    lúc tay ảo dừng hẳn. Mỗi khung = ~33 ms. Làm 10 lần dừng đột ngột,
    ghi số khung mỗi lần. Phép này đo trễ tầng trực quan (lọc One Euro +
    kẹp tốc độ), không đo commit logic.
  - **M6-c (vật đang cầm):** cầm cốc, di chuyển nhanh sang chỗ khác rồi dừng
    đột ngột; đếm khung hình từ lúc tay dừng tới lúc **vật** dừng hẳn trên
    clip (10 lần). Phép này đo thêm commit 100 ms — vật sẽ dừng sau tay ảo
    một nhịp. Chênh lệch M6-c − M6-b ≈ phần trễ do commit logic.
- **Ghi số gì:** M6-a: 4 số HUD × 3 lần; M6-b: số khung/lần (10 số) → trung
  vị; M6-c: số khung/lần (10 số) → trung vị; cảm nhận nói lại bằng lời:
  "tay theo kịp / hơi chậm / chậm rõ".
- **Tiêu chí đạt (đề xuất, theo roadmap §4.1):** `latencyMs` thường gặp
  < 150 ms (GPU) / < 250 ms (CPU degrade); M6-b trung vị ≤ 5 khung
  (~165 ms); M6-c − M6-b ≤ 3 khung (~100 ms, đúng 1 nhịp commit); cảm nhận
  "theo kịp" ở ≥ 8/10 lần dừng. **Chưa đạt thì chưa tune tiếp:** tune
  One Euro/kẹp tốc độ/commit mà không có M6-b/M6-c thì không biết mình
  đang sửa tầng nào (PT §2.3 mục 1–2).
- **Bẫy đo:** đừng đo trễ lúc tay yên (lúc đó mọi số đều đẹp); đừng đo 1 lần
  rồi kết luận (latencyMs nhiễu theo khung); đừng dùng `latencyMs` thay
  cho M6-b (nó không gồm inference — xem §0 mục 2).

### §2.7. Mẫu phiếu ghi buổi đo (copy ra dùng cho mọi buổi M1–M6)

```
BUỔI ĐO: ngày ___ / bản app ___ / người test ___ (lớp ___ / tay trái-phải ___)
MÁY: tên ___ / CPU ___ / RAM ___ / trình duyệt ___ / camera ___
ÁNH SÁNG: ___ / KHOẢNG CÁCH NGỒI: ___ cm / HIỆU CHUẨN: rồi (lúc ___ cm) / chưa
HUD ?perf=1: inference trung vị ___ ms (mẫu ___/30) / delegate ___ / độ phân giải ___
  latencyMs: nhỏ ___ / thường ___ / lớn ___ ms / droppedFrames ___ / FPS render ___
  "2 TAY": có / không (sau ___ giây giơ 2 tay)
D0-a hướng chiều sâu: tay ảo đi về phía tôi / đi sâu vào trong (ghi nguyên văn: ___)
D0-b chụm nhón: 3 ngón kia xòe / cuộn (ghi nguyên văn: ___)
BÀI ĐO: M___ / KẾT QUẢ: ___/10 đạt / GHI CHÚ TỪNG LẦN TRƯỢT: ___
CLIP: tên file ___ / ẢNH HUD: ___
```

---

## §3. Điểm mù của script hiện tại trước tay thật + test khóa mới

### 3.1. Điểm mù chung của TẤT CẢ script tay (không script nào đo được)

1. **Không script nào chạy MediaPipe hay camera thật.** Mọi script đều là toán
   thuần trên landmark/điểm đã điền sẵn + kiểm chuỗi code (`fs.readFileSync`
   + `.includes(...)`). Vì vậy không script nào đo được: inference thật,
   trễ thật, tốc độ thật, độ nhiễu landmark thật, tư thế ngón thật.
2. **Thời gian trong script là giả lập.** `tick()` trong V46 mặc định tăng
   16 ms mỗi lần gọi (`verify-vong46-tay-t1.ts`, `tick = (ms = 16) => ...`).
   Các check "giữ đủ 150 ms / 200 ms" chỉ chứng minh **logic đếm thời gian**
   đúng, không chứng minh trên máy thật tay giữ được tư thế đó 150 ms
   (tay run, landmark nhảy, MediaPipe mất khung 1–2 khung là chuyện thường).
3. **Không script nào đọc HUD hay `handPerfStats`.** Mọi ngưỡng hiệu năng
   (40/50/100/150 ms) chỉ được kiểm bằng số đưa vào trực tiếp — xem §3.2.
4. **HUD thiếu 3 số mà giao thức đo cần:** `s/sRef` lúc tay ở kệ, span 2 tay
   lúc zoom, và hiệu vi phân độ sâu `P` lúc xoay khung nhìn — cả 3 đều
   không hiện trên HUD hiện tại (`PerfHud.tsx:56-60` chỉ có inference,
   latency, dropped, delegate, resolution, renderFps). Người đo phải ghi
   ước lượng bằng mắt/thước thay vì đọc số — hoặc vòng sửa HUD bổ sung 3
   số này trước buổi đo nghiệm thu (đề xuất cho Phiên 15: thêm 3 dòng HUD
   là việc nhỏ, giá trị đo lớn; không bắt buộc trong vòng sửa tay nào).

### 3.2. Điểm mù từng script (file:dòng) và test khóa mới cho mỗi vòng sửa tay

#### (a) `scripts/verify-vong46-tay-t1.ts` — 94 check tĩnh / 95 runtime, 7 mục

| Mục | Check mù chỗ nào | Bằng chứng | Test khóa mới cho vòng sửa tương ứng |
|---|---|---|---|
| §1 full-frame (22 check) | Tự điền `s = 49, sRef = 100` → `s/sRef = 0,49` đúng ngưỡng kệ, rồi kiểm Z có dính −0,450 m không; không hỏi tay thật có ra được 0,49 không trong khi giữ `lm9.y = 0,542` và lòng bàn tay không xoay cạnh | `:235` `benchPointFromHand(lm9(0.5, 0.542), 49, 100, 0)` | **Fixture `s/sRef` thực tế:** `benchPointFromHand(lm9(0.5, 0.542), 74, 100, 0)` (0,74) và `(…, 78, 100, 0)` (0,78) — assert Z ≈ −0,19 m (chưa tới kệ) trên code CŨ (test phải FAIL trước sửa, PASS sau sửa theo cách sửa đã chọn: dính kệ theo X + cao, hoặc hạ `SHELF_SNAP_Z_M`, hoặc tăng `HAND_DEPTH_LOG_K` vùng xa). Thêm biến thể `lm9.y` theo dải đo thật từ D0-M3 (không dùng 0,542 cố định) |
| §1 (tiếp) | Chỉ kiểm `depthFromHandSize` với `100×e` / `100/e` (tay rất gần/rất xa) — hai đầu cực đoan, không kiểm dải ngồi thật `s/sRef ∈ [0,86, 1,5]` | `:230-233` (kiểm kẹp ±0,4875) | **Fixture dải ngồi thật:** với `s/sRef` từ 0,86 tới 1,5, assert Z nằm trong [−0,10, +0,26] m trên code cũ (khóa "map bị nén" làm số nền), rồi sau vòng sửa map phi tuyến/hiệu chuẩn 2 điểm thì assert dải Z phủ rộng hơn — số phủ mới lấy từ M1 đo thật |
| §2 cầm vật kệ (18 check) | Tự điền sẵn `P_SHELF = {x: 0.1, z: -0.45, heightM: 0.138}` (`:184`) rồi kiểm `findNearestHandTarget`/`applyHandEvent` với điểm đó — giả định tay ĐÃ ở vùng kệ; chuỗi "tay thật → điểm tay ở vùng kệ" không được kiểm | `:184`, `:283-290` (`grab` với `point: P_SHELF`) | **Test đầu-cuối (end-to-end) điểm tay:** đưa landmark + cỡ tay thật (fixture §3.3) qua `benchPointFromHand` rồi mới qua `findNearestHandTarget` — không được điền `BenchPoint` trực tiếp. Test PASS chỉ khi cả chuỗi (map → vùng kệ → chọn vật → grab) thông |
| §3 cam khi chụm (13 check) | Chỉ kiểm hàm màu thuần `handAvatarColorHex` (5 check giá trị) + chuỗi code `panel.includes("pinching: poseA === 'pinch'")` — không gọi `classifyFingerPose` với landmark chụm-thật lần nào; `pinching` chỉ true khi pose đã là `'pinch'` | `:430-470` (màu + `.includes`) | **Fixture chụm-thật (xem §3.3):** landmark chụm 3 ngón cuộn → `classifyFingerPose` phải trả `'pinch'` (sau khi nới cửa) VÀ `HandIntentMachine` phát `'grab'` trong 150 ms tick giả lập; kèm đối chứng nắm đấm → KHÔNG grab (xem §3.3 cuối) |
| §4 mép khung (17 check) | Chỉ kiểm hàm thuần `isHandNearFrameEdge` với `lm9` điền sẵn (x = 0,05/0,95…) + chuỗi class CSS (`ring-amber-400`/`ring-red-400`) — không kiểm panel thật sự đổi state sau 500 ms mất tay | `:470-500` | Không thêm test script cho phần này (hành vi 500 ms + toast 1 lần là hành vi theo thời gian của React, khó khóa bằng unit test) — khóa bằng **M1 đo thật**: ghi viền amber/toast đỏ có hiện đúng lúc không, 10 lần ra/vào khung |
| §5 tin cậy độ sâu (9 check) | Chỉ khóa hằng số giữ nguyên (`HAND_DEPTH_RATIO_MIN = 0,4`…) — đúng vai trò "khóa không đụng ngưỡng", nhưng không kiểm hành vi `DepthTrustTracker` với chuỗi `s` thật lúc với tay nhanh (nhảy > 25%/khung → đóng băng đúng lúc cần Z nhất, PT §1.2) | `:540-560` | **Fixture chuỗi `s` với tay nhanh:** `s` giảm 30%/khung trong 3 khung → assert `DepthTrustTracker` đóng băng hay không theo thiết kế vòng sửa (nếu vòng sửa chọn "dính kệ bất chấp freezeZ" thì assert `benchPointFromHand` vẫn dính kệ với chuỗi `s` đó) |
| §6 sub-run (4 check) + §7 doc (12 check) | Chỉ kiểm script con exit 0 + chuỗi trong doc/GOAL/roadmap + ma trận `46/46` — không liên quan tay thật | `:560-597` | Không thêm test tay ở đây. Lưu ý: ma trận giữ `46/46` "chưa đo" (`:590`) — M1–M6 đo xong thì vòng đo phải cập nhật ma trận, không để script khóa số cũ thành "đo xong" giả |

#### (b) `scripts/verify-vong26-hand-depth.ts` — 126 check (GĐ2: độ sâu)

- **Mù:** fixture tay lý tưởng (landmark vẽ theo công thức, `handSizePx`
  tính ra đúng 70/96/128 px như kỳ vọng, `:137-150`); hiệu chuẩn kiểm bằng
  số đưa sẵn (trung vị 120/150, `:349-361`); 2 check panel chỉ là chuỗi
  (`panel.includes('st.sRef ?? DEFAULT_HAND_SIZE_REF_RATIO')`, `:450`) —
  không kiểm `sRef` thật trên máy user là bao nhiêu khi user không bấm hiệu
  chuẩn (mặc định `0,19 × vw`).
- **Test khóa mới:** fixture hiệu chuẩn với `s` đo thật từ D0 (ghi `sRef`
  thực tế của user và của 1 học sinh lớp 6/7/8) — assert `depthFromHandSize`
  với `sRef` đó cho Z đúng dải ngồi thật; và test "không hiệu chuẩn → dùng
  mặc định" phải assert Z lệch bao nhiêu so với đã hiệu chuẩn (số nền cho
  §5: sai số do không hiệu chuẩn lại theo từng người).

#### (c) `scripts/verify-vong27-hand-two.ts` — GĐ3: 2 tay

- **Mù 1 — fixture pose lý tưởng:** `mkHand` (`:91-133`) vẽ tay `pinch` với
  3 ngón giữa/áp út/út **duỗi thẳng** (`lm[12]` ở `cy − 0,16`, `lm[16]` ở
  `cy − 0,14`, `lm[20]` ở `cy − 0,12`) — đúng tư thế lý tưởng mà tay thật
  nhón đồ không làm (PT §1.3). Không có fixture nào với 3 ngón cuộn.
- **Mù 2 — cổng 2 tay kiểm bằng số đưa sẵn, không bằng inference thật:**
  `g.update(39, 30, …)` → bật, `g.update(40, 30, …)` → không bật,
  `g.update(50, …)` → đếm lại (`:147-165`) — chứng minh logic cổng đúng,
  không chứng minh cổng mở được trên máy user (trung vị thật chưa từng đo).
- **Mù 3 — zoom kiểm bằng boolean, không bằng pose:** `z.update(0.2, true, …)`
  với `true` = "2 tay mở" đưa sẵn (`:179-180`) — không qua
  `classifyFingerPose` (tay xòe thật hiếm khi đủ 5 ngón thẳng, PT §4.2);
  kẹp ±3%/khung được kiểm như **tính năng đúng** (`:195-197`: "factor kẹp ở
  −3%/khung"), trong khi trên tay thật nó là **cơ chế mất mát** (phần span
  vượt 3% bị vứt vì `lastSpan = span` thật).
- **Test khóa mới (cho V48):** (i) fixture chụm-thật/xòe-thật (§3.3) qua
  `classifyFingerPose` → `TwoHandZoomTracker`/`TwoHandRotateTracker` đầu-cuối;
  (ii) **test tích lũy phần thừa:** span tăng 20% trong 6 khung → tổng
  factor áp dụng phải ≥ 1,18 (không mất phần thừa) — test này FAIL trên
  code cũ (chỉ được ~1,19× rồi dừng? — tính đúng: kẹp 3%/khung × 6 khung
  = 1,03^6 ≈ 1,19× nhưng phần span vượt trong từng khung bị vứt nên tổng
  cuối **không bao giờ đạt 1,20×** nếu span nhảy nhanh rồi dừng; assert
  "factor cuối ≥ 1,19× VÀ bằng span cuối/span đầu ±0,01" để khóa "không mất
  độ phóng to"); (iii) **test cổng với median giả lập ≥ 40 ms:**
  `TwoHandGate.update(45, 30, …)` giữ đóng sau 5 s, và panel (qua test
  tích hợp nếu có) không vào zoom dù 2 tay mở — khóa "cổng đóng thì zoom
  chết hẳn, không phải yếu"; nếu V48 nới ngưỡng cổng (vd. < 60 ms) thì
  test phải assert cổng mở ở 45 ms và vẫn đóng ở ≥ 60 ms (khóa ngưỡng mới,
  không khóa ngưỡng cũ).

#### (d) `scripts/verify-vong28-hand-perf.ts` — GĐ4: hiệu năng

- **Mù:** mọi ngưỡng degrade kiểm bằng số đưa sẵn (`median 160 → hạ`,
  `:157-207`); `shouldTryWebWorker` kiểm bằng snapshot **tự viết tay**
  (`:223-233`, vd. "render 30 fps → false", "latency null → false") —
  snapshot này không lấy từ máy thật; các check controller chỉ là chuỗi
  (`ctrl.includes('degradeToUltra')`, `:243-258`).
- **Test khóa mới:** không thể khóa hiệu năng thật bằng unit test — khóa
  bằng **hằng số + giao thức M6**: assert 4 ngưỡng (50/100/150 ms) giữ
  nguyên sau vòng sửa tốc độ (để vòng sửa không "đạt" bằng cách nới ngưỡng
  hạ cấp), và mọi tune One Euro/kẹp tốc độ/commit phải kèm số M6-a/M6-b/M6-c
  trước–sau trong doc vòng (không có số đo thì coi như chưa kiểm chứng).

#### (e) `scripts/verify-vong30-hand-gd5.ts` — GĐ5: kéo rời / xoay vật

- **Mù:** `pullDistanceFromAnchor` kiểm bằng toán thuần trên `BenchPoint`
  (`:174-179`: kéo 3 cm → 0,03) — không có tay thật; xoay vật kiểm bằng
  góc đưa sẵn, không kiểm dấu `HAND_ROTATE_SIGN = −1` bằng tay thật
  (PT §4.3: dấu là "ước lượng ban đầu, chưa xác minh").
- **Test khóa mới (cho vòng sửa xoay):** fixture vặn 2 tay theo chiều kim đồng
  hồ (landmark 2 tay xoay quanh nhau) → assert dấu góc xoay vật khớp với
  **hướng đã xác nhận bằng tay thật** (ghi ngày xác nhận + câu trả lời của
  user vào comment test — test khóa quyết định, không khóa phỏng đoán);
  tương tự cho xoay khung nhìn sau V49 (P dương → quẹo phải hay trái theo
  quyết định đã xác nhận, xem M5).

#### (f) `scripts/verify-hand-tracking.ts` — Vòng 2 (HAND-01), 114 dòng

- **Mù nặng nhất về pose:** fixture `hand()` (`:35-47`) đặt **mọi landmark
  khác ở cùng một điểm (0.5, 0.5)** — chỉ 4 và 8 là có nghĩa; tỉ lệ chụm
  chỉ kiểm 2 giá trị 0 và ~1,05; `PinchStateMachine` được cho tỉ lệ trực
  tiếp (0,1 / 0,35 / 0,5) chứ không qua `classifyFingerPose`. Script này
  không thể phát hiện cửa pose loại chụm thật — và nó cũng không được thiết
  kế để làm vậy (Vòng 2 chỉ kiểm toán tỉ lệ). Đừng trích script này làm
  bằng chứng "chụm đã được kiểm".
- **Test khóa mới:** không sửa script Vòng 2 (nó là bản ghi lịch sử) — viết
  fixture mới trong script của vòng sửa pose (xem §3.3).

### 3.3. Fixture mới bắt buộc: landmark chụm-thật (3 ngón cuộn) + xòe-thật

Đây là test khóa quan trọng nhất của cả cụm tay — vì nó là cầu nối duy nhất
giữa script và tay thật ở tầng pose. Viết trong script của vòng sửa pose
(không sửa script cũ), theo mẫu `mkHand` của V27 (`:91-133`) nhưng đổi tư
thế ngón:

- **Fixture `pinch-curled` (chụm nhón thật):** ngón cái (4) và ngón trỏ (8)
  gần nhau sao cho `pinchRatio = |4−8| / handSize < 0,30`; đồng thời 3 ngón
  giữa/áp út/út **cuộn**: đầu ngón (12/16/20) gần MCP của nó (9/13/17) sao
  cho `dist(tip, MCP) < 0,5 × handSize` (tức `middleExt = ringExt =
  pinkyExt = false` theo `classifyFingerPose`, `handMath.ts:455-463`).
  Lấy đúng ngưỡng `0,5 × handSize` trong code làm ranh giới fixture — không
  tự bịa ngưỡng khác.
- **Fixture `open-real` (xòe thật):** 5 ngón xòe nhưng **không thẳng tuyệt
  đối** — đầu ngón hơi cong (vd. `dist(tip, MCP)` chỉ ~0,6–0,8 × handSize
  thay vì duỗi hết như `mkHand` V27). Dùng cho cổng vào zoom (2 tay `'open'`).
- **Fixture `fist` (đối chứng âm, bắt buộc):** cả 5 ngón cuộn, tỉ lệ
  `|4−8|` nhỏ (nắm đấm cũng làm `|4−8|` nhỏ — roadmap §G2 đã cảnh báo).
  **Test phải assert `fist` → KHÔNG grab.** Nới cửa pose mà không có đối
  chứng này thì nắm đấm sẽ cầm vật nhầm — sửa một lỗi bằng một lỗi khác.
  (Lưu ý: `HandIntentMachine` đã có `effectiveRatio = 1,0` khi pose là
  `'fist'` — `handMath.ts:688` — test phải khóa hành vi này còn nguyên sau
  khi nới cửa `pinch`.)
- **Chuỗi assert đầu-cuối (không assert lẻ từng hàm):**
  `classifyFingerPose(landmark chụm-thật)` → `'pinch'` (sau nới cửa) →
  `HandIntentMachine` → phát `'grab'` trong 150 ms tick giả lập →
  `applyHandEvent` với điểm tay từ `benchPointFromHand` (không điền
  `BenchPoint` trực tiếp) → cầm đúng vật. Một mắt xích fail thì cả test
  fail — đúng như tay thật (một cửa đóng là không cầm được, PT §1.1).
- **Quy tắc đỏ-xanh (red-green):** fixture mới phải được chạy trên code CŨ
  trước và **FAIL** (chứng minh nó bắt được lỗi thật), rồi mới sửa code cho
  PASS. Fixture nào PASS ngay trên code cũ thì vô giá trị với vòng sửa đó
  (nó không đo được gì mới) — ghi kết quả chạy trên code cũ vào doc vòng.

### 3.4. Những gì script KHÔNG BAO GIỜ khóa được (đừng cố viết test giả vờ khóa)

- Trễ thật, tốc độ thật, FPS thật, inference thật trên máy user/máy trường
  → chỉ M6 đo được.
- `s/sRef` thật, `lm9.y` thật lúc với tay, span thật lúc zoom, `P` thật lúc
  xoay khung nhìn → chỉ D0/M1/M3/M4/M5 đo được.
- Hướng chiều sâu theo trực giác user, hướng quẹo theo trực giác user, dấu
  xoay vật → chỉ hỏi user bằng tay thật mới biết (D0-a, M5).
- Học sinh có hiểu màu cam / hiểu toast không → chỉ hỏi học sinh nói lại
  bằng lời của mình mới biết (M2, D-46).
- Ánh sáng lớp, tay trẻ em, máy cấu hình thấp → chỉ đo trên máy trường mới
  biết (§5).

---

## §4. Thứ tự đo: cái gì đo TRƯỚC khi sửa vs SAU vòng sửa

### 4.1. Bắt buộc TRƯỚC mọi vòng sửa tay (đo chẩn đoán — không có thì không sửa)

| # | Đo gì | Vì sao bắt buộc trước sửa | Nguồn |
|---|---|---|---|
| D0-1 | 4 số HUD `?perf=1` (§1.1) | Quyết định cổng 2 tay có mở không, máy có ở nấc hạ cấp nào, trễ nền bao nhiêu. Không có thì V48/V49 tune mù; sửa xong cũng không có số nền để so | PT §6.1; Phiên 14 §6.1 mục 6 |
| D0-2 | Hướng chiều sâu 30 giây (§1.2 D0-a) | Quyết định có lật dấu map Z không. Lật dấu là thay đổi 1 hằng nhưng đảo toàn bộ cảm giác chiều sâu — sai thì mọi đo sau đều sai hướng | PT §3.2 |
| D0-3 | Chụm nhón 3 ngón cuộn (§1.2 D0-b) + 10 lần M3-kệ/M3-bàn chẩn đoán (§2 M3) | Quyết định có nới cửa pose không + cho số nền tỉ lệ trượt theo từng loại (xanh/cam nhạt). Không có số nền thì vòng sửa pose không chứng minh được cải thiện | PT §1.5 mục 3; §6.2 |
| D0-4 | `s/sRef` + `lm9.y` lúc với tay lên kệ (ghi khoảng cách ngồi nếu HUD chưa hiện số) | Quyết định cách nới đường tới kệ (hạ `SHELF_SNAP_Z_M` / tăng `HAND_DEPTH_LOG_K` vùng xa / dính kệ theo X + cao). Mỗi cách sửa cần một dải số thật khác nhau | PT §1.2, §1.5 mục 1 |

### 4.2. Đo SAU từng vòng sửa (đo nghiệm thu — đo đúng bài của vòng đó + hồi quy bài liên quan)

| Sau vòng nào | Đo nghiệm thu | Hồi quy kèm (không được bỏ) |
|---|---|---|
| Vòng sửa pose / cầm nắm (chưa đánh số) | M3 đầy đủ (kệ + bàn + đặt-lên-kệ) + M2 (màu cam có còn phân biệt được không sau khi nới cửa pose) | M1 (map có đổi theo không) |
| Vòng sửa tốc độ / trễ (chưa đánh số) | M6 đầy đủ (a + b + c) + M3 (tay nhanh hơn có làm cầm trượt nhiều hơn không — tốc độ đổi lấy độ ổn định?) | M2 (không liên quan trực tiếp, đo nhanh 10 lần phần (a) là đủ) |
| Vòng sửa map chiều sâu / Z (chưa đánh số) | M1 đầy đủ + D0-a lặp lại (hỏi lại hướng chiều sâu sau khi đổi dấu/map) + M3-kệ | M5 (sau V49 — map Z đổi thì P đổi theo) |
| V48 (zoom) | M4 đầy đủ + kiểm tra cổng trước (§2 M4-a) | M5 sau V49 (zoom và xoay khung nhìn dùng chung 2 tay — sửa zoom có thể làm lệch phân xử 3 cử chỉ) |
| V49 (xoay khung nhìn) | M5 đầy đủ + đối chứng twist 10 lần | M4 (phân xử zoom vs xoay khung nhìn còn đúng không — bảng 9 hàng trong thiết kế) |
| Chế độ con trỏ-tay→DOM (chưa có vòng) | M1 phần khu vực điều khiển (lúc đó mới đo được — trước đó ghi N/A, xem §2 M1) | M3 (tay đi vào panel DOM có làm mất vật đang cầm không) |

### 4.3. Làm rõ một mâu thuẫn tưởng chừng có trong biên bản

Phiên 14 §6.2 nói "nhóm M1–M6 đo sau V46/V48 (đo trước khi sửa thì chỉ đo
lại điểm hỏng đã biết)". Điều này **đúng cho đo nghiệm thu** (đo M4 nghiệm
thu trước V48 thì chỉ đo lại "zoom không chạy" đã biết; đo M5 trước V49 thì
không có gì để đo) và **không mâu thuẫn** với §4.1 ở đây: D0 là **đo chẩn
đoán** (4 số HUD + 3 xác nhận 30 giây + 10 lần M3 nền), không phải đo
nghiệm thu M1–M6. Phân biệt này phải giữ trong Phiên 15: **đo chẩn đoán
trước sửa, đo nghiệm thu sau sửa; không dùng lý do "đo sau" để hoãn đo
chẩn đoán.**

---

## §5. Đo trên máy trường khác máy user ra sao (M6 + đo lại M1–M5)

Phiên 14 §6.2 đã cảnh báo: phản hồi tay thật lần này trên máy user, chưa phải
máy trường; ánh sáng lớp + tay trẻ em + tư thế ngồi đều là biến số chưa đo —
các điểm hỏng trên máy trường + ánh sáng lớp + tay học sinh lớp 6–8 **có thể
tệ hơn — chưa đo**, không khẳng định. Cụ thể 5 trục tệ hơn, mỗi trục kèm cơ
chế code và cách đo đối phó:

| # | Trục khác biệt | Cơ chế làm tệ hơn (code) | Cách đo đối phó |
|---|---|---|---|
| 1 | **Tay học sinh nhỏ hơn** (lớp 6 < 7 < 8 < tay người lớn) | `handSizePx` nhỏ hơn ở cùng khoảng cách → `s/sRef` nhỏ hơn → Z lệch sâu hơn (tay trẻ ngồi 60 cm có thể cho `s/sRef` như người lớn ngồi 80 cm); ít pixel hơn → nhiễu landmark tương đối lớn hơn → `DepthTrustTracker` đóng băng Z thường hơn (`handMath.ts:796-801`); tỉ lệ chụm chuẩn hoá theo cỡ tay nên ít lệch, nhưng ngưỡng duỗi ngón `0,5 × handSize` trên tay nhỏ chỉ còn vài pixel → pose nhảy nhót | Đo riêng theo lớp 6/7/8 (Phiên 14 M4 đã yêu cầu); **hiệu chuẩn lại theo từng học sinh** (nút "Hiệu chuẩn tay", 15 mẫu — `sRef` của giáo viên KHÔNG dùng cho học sinh); ghi `sRef` từng em vào phiếu |
| 2 | **Máy cấu hình thấp** (máy trường thường yếu hơn máy user) | Trung vị inference ≥ 40 ms → cổng 2 tay **không bao giờ mở** (M4/M5 = 0/10 do cổng, không phải do gain); ≥ 50 ms → bỏ khung 15 Hz (tốc độ zoom/xoay tối đa còn một nửa); ≥ 100 ms → CPU 320×240; ≥ 150 ms bền 2 s → 240×180 @ 15 Hz + ép về 1 tay + reset cổng (`verify-vong28-hand-perf.ts:243-258` mô tả nấc cuối) | **Đo máy yếu nhất trước, không đo máy tốt nhất.** M6-a trên máy trường là bài đo đầu tiên của buổi đo trường; nếu máy trường ở nấc cuối thì ghi rõ "M4/M5 đo ở 15 Hz" — đừng so tỉ lệ M4 máy trường với M4 máy user như cùng điều kiện |
| 3 | **Ánh sáng lớp** (ngược sáng cửa sổ, đèn huỳnh quang, bóng râm) | MediaPipe mất tay / landmark nhảy → `DepthTrustTracker` đóng băng Z, `PinchStateMachine` rớt khỏi `'pinch'` giữa chừng (buông trước 150 ms → không cầm), tay ảo mờ dần sau 500 ms + toast "ra khỏi khung" hiện sai lúc (ngưỡng 500 ms, V46 §4) | Đo dưới ánh sáng lớp thật (không đo trong phòng tối/văn phòng rồi suy ra lớp); ghi rõ hướng sáng (cửa sổ sau lưng / trước mặt / đèn trần); nếu mất tay > 2 lần/10 lần thử thì ghi "điều kiện ánh sáng không đạt" thay vì ghi "tay hỏng" |
| 4 | **Khoảng cách ngồi không chuẩn** (bàn ghế lớp học, máy đặt chung, học sinh ngồi xê dịch) | Mọi số `s/sRef` dịch chuyển theo khoảng cách: ngồi xa hơn 10 cm → `s/sRef` giảm ~15% → Z sâu thêm ~0,1 m; ngồi gần hơn thì ngược lại. Kệ "tới được" ở 50 cm có thể "không tới được" ở 70 cm trên cùng một máy | Ghi khoảng cách ngồi từng lần đo (thước, cm); đo M3-kệ ở 2 khoảng cách (50 cm và 70 cm) thay vì 1 — nếu kết quả đảo ngược theo khoảng cách thì đó là bằng chứng map Z nhạy khoảng cách, cần hiệu chuẩn 2 điểm hoặc map phi tuyến |
| 5 | **Không hiệu chuẩn lại theo từng người** (lớp học đổi học sinh liên tục, không ai bấm nút hiệu chuẩn) | `sRef` mặc định `0,19 × videoWidth` hoặc `sRef` của người trước giữ lại → mọi Z lệch hệ thống theo tỉ lệ `sRef_cũ / sRef_mới`; kệ có thể "tới được" với giáo viên nhưng "không tới được" với học sinh lớp 6 trên cùng máy | Quy trình buổi đo lớp: **mỗi học sinh bấm "Hiệu chuẩn tay" 1 lần trước bài đo của mình** (15 mẫu, ~0,5 s); phiếu ghi "đã hiệu chuẩn / chưa" cho từng em; 1 lần đo đối chứng "không hiệu chuẩn" để biết sai số khi giáo viên quên bước này |

**Thứ tự đo trường (đề xuất):** máy trường yếu nhất + ánh sáng lớp thật →
M6-a trước (xem máy ở nấc nào) → D0 (hiệu chuẩn theo từng em) → M3 →
M1 → M2 → M4 → M5 (sau V49). **Không đo M4/M5 trước khi biết máy ở nấc
nào** — nếu máy ở nấc cuối (240×180 @ 15 Hz) thì M4/M5 gần như chắc chắn
0/10 do cổng + 15 Hz, đo cũng chỉ xác nhận lại điều đã biết từ M6-a.

---

## §6. Hạn chế của giao thức này (ghi rõ, không giấu)

1. **Mẫu đo nhỏ:** D0/M3/M4/M5/M6 trên máy user là 1 người, 1 máy, 1 buổi
   (n = 1) — đủ để quyết hướng sửa (sửa cửa nào), không đủ để kết luận tỉ
   lệ đạt cho học sinh nói chung. Tỉ lệ lớp học cần 10 học sinh/bài (như
   M2) và ít nhất 2 máy trường khác nhau.
2. **`latencyMs` không đo được trễ cảm nhận đầy đủ** (§0 mục 2) — M6-b/M6-c
   bằng đếm khung hình là phép thay thế thủ công, sai số ±1 khung (~33 ms),
   và phụ thuộc người đếm. Nếu sau này có đo tự động (ghi timestamp tay
   dừng → vật dừng trong app), thay thế M6-b/M6-c bằng số đó.
3. **HUD thiếu 3 số** (`s/sRef`, span, `P`) — xem §3.1 mục 4. Tới khi HUD
   bổ sung, các số này trong M1/M3/M4/M5 là ước lượng, không phải số đo
   chính xác.
4. **M1 phần khu vực điều khiển và M5 chưa đo được** trên bản V46 (chưa có
   code) — ghi N/A, không ghi 0/10 (xem §2 M1, §2 M5).
5. **Ngưỡng đạt M1/M3/M4/M5/M6 trong §2 là đề xuất** (trừ M2 đã chốt) —
   cần Phiên 15 chốt trước khi đo nghiệm thu, nếu không "đạt/không đạt"
   sẽ tranh cãi sau khi đo xong.
6. **Giao thức này không thay thế đo sư phạm** (D-23–D-28, D-46): M1–M6 đo
   "tay có làm được không", không đo "học sinh có hiểu bài không". Hai
   nhóm đo chạy song song, không gộp số vào nhau.

---

## Phụ lục A. Bảng quyết định nhanh từ 4 số HUD (đem theo khi đo)

| Trung vị inference | "2 TAY" | Kết luận nhanh | Vòng sửa nào được mở |
|---|---|---|---|
| < 40 ms | Hiện (sau ≤ 5 s giơ 2 tay) | Cổng mở; zoom/xoay hỏng thì lỗi ở tracker/gain/dấu — đo M4/M5 tiếp | V48 (gain), V49 (xoay khung nhìn) |
| 40–50 ms | Không hiện | Cổng đóng; zoom/xoay chết do cổng — đừng tune gain trước | V48 phải quyết nới cổng trước (vd. < 60 ms) hoặc báo "máy chưa đủ nhanh cho 2 tay" |
| 50–100 ms | Không hiện | Đang bỏ khung 15 Hz; mọi cử chỉ 2 tay chậm một nửa; trễ tăng | Ưu tiên giảm tải inference trước, không tăng gain map (PT §2.3 mục 1) |
| 100–150 ms | Không hiện | Đã hạ CPU 320×240 | Như trên, nặng hơn |
| > 150 ms bền 2 s | Không hiện | Nấc cuối 240×180 @ 15 Hz, ép 1 tay | Đo M6 trên máy này chỉ để ghi nhận giới hạn; vòng sửa phải tính tới máy yếu, không chỉ máy user |

## Phụ lục B. Đối chiếu với checklist PT §6 (không trùng lặp — file này bổ sung gì)

- PT §6.1 (4 số HUD): file này giữ nguyên 4 số, thêm **cách đọc** (đọc 3
  giá trị latency trong 10 s, ghi `inferenceSamples`, ghi `droppedFrames` +
  FPS render kèm) + bảng quyết định Phụ lục A.
- PT §6.2 (M3 10 lần + xác nhận hướng chiều sâu + chụm nhón): file này giữ
  nguyên, thêm **phiếu ghi từng lần** (màu tay lúc trượt, `lm9.y`, vươn xa),
  bài đối chứng M3-bàn, bài M3-đặt-lên-kệ, và tiêu chí đạt đề xuất.
- PT §6.3–6.5 (M4/M5/M6): file này viết thành giao thức đầy đủ (số lần,
  tiêu chí, bẫy đo), thêm M6-b/M6-c bằng đếm khung hình — thứ PT chưa có.
- PT §6.6 (những gì không cần đo lại): file này đồng ý, và thêm 2 mục
  **chưa đo được** (M1-khu-điều-khiển, M5-trước-V49) để không ai ghi 0/10
  nhầm.
- Mới hoàn toàn trong file này: §1.2 D0-c (hiệu chuẩn/tay trái-phải), §1.3
  (clip/log), §3 (điểm mù từng script + fixture chụm-thật + test khóa mới
  cho mỗi vòng sửa), §4 (thứ tự đo trước/sau sửa), §5 (máy trường 5 trục).
