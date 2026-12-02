# Lộ trình phát triển tương tác bàn tay kiểu Iron Man cho OpenLab 3D

Ngày: 2026-11-28. Trạng thái: **GĐ1–GĐ5 ĐÃ TRIỂN KHAI + KIỂM ĐỊNH ở local** (Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52 + V53 + V54 + V55; cập nhật ở Vòng 52 — trực quan + vật lý: điểm buông ở cuối cửa sổ xác nhận, vật cầm damp về grabAnchor, rơi substep ≤ 0,05 s, đáp kệ chỉ đúng vùng kệ, đĩa ma ở điểm đáp lúc rơi; nhiễu giữa đoạn 2 điểm đo lại và 2 ứng viên đều bác nên không sửa lọc; V53 con trỏ tay điều khiển DOM, V54 UX tháo dây nối, V55 tay robot khớp rõ (cầu khớp 9 mm + vòng phát sáng + đoạn cylinder có khe hở, overlay 2D bản nhẹ) — xem §7 mỗi vòng); battery 88/88 script exit 0; chunk chính 1.015.417 B.
Bản sao làm việc: `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52 + GĐ1–GĐ5, local only, chưa push).
Tài liệu nền: `docs/implementation/HAND_TRACKING_VONG2.md` (Vòng 2, HAND-01),
`INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md` §1/§6 (Vòng 16, HAND-02),
`INTL_VONG26_HAND_DEPTH_DESIGN.md` (Vòng 26, HAND-03 — thiết kế chiều sâu,
đã đọc kỹ và kế thừa toàn bộ), `~/workspace/research_notes/openlab-3d-hand-tracking-20261126-1255/report.md`
(nghiên cứu sâu 26/11/2026).

> **Ảnh chụp lúc thiết kế — nhãn gắn ở V37:** §1.1, §3.2 và §9 dưới đây mô tả
> kiến trúc **tiền-lộ trình** (lúc viết 2026-11-27), không phải trạng thái hiện
> hành. Trạng thái hiện hành: GĐ1–GĐ5 đã làm ở tầng logic (Vòng 1–41, chưa lên
> web); guard WF-04 đổi ở V34, guard WF-05 đổi ở V35; đường rơi tay nay là
> `stepHandDrop` (`handSession.ts:879`); `nearest()`/`startHandDrop` đã chết.
> Địa chỉ chuẩn hiện hành xem doc V37 (`INTL_VONG37_DOC.md` §1).

---

## 0. Tầm nhìn + nguyên tắc

**Tầm nhìn (người dùng chốt 2026-11-27):** tương tác bàn tay với môi trường mô
phỏng giống phim Iron Man — Tony Stark dùng tay thao tác trực tiếp mô hình 3D
giữa không trung (chụp, xoay, kéo rời bộ phận, phóng to), không chuột không
nút. Trong OpenLab 3D: camera laptop nhận diện tay, tay ảo hiện ra trong thế
giới ảo và làm đúng mấy thao tác đó — chụm tay để cầm vật, kéo để di chuyển,
hai tay mở ra để phóng to, buông ra vật rơi nhẹ xuống bàn. Tay chạm trực tiếp
vào vật là cái hay nhất của phim, không phải đồ họa đẹp.

**Tầm nhìn chi tiết (user 2026-11-27 ~13:46):**

- Camera CHỈ nhận diện bàn tay, không làm thay đổi không gian mô phỏng.
- Khung camera chính là khung mô phỏng: tay ra/vào/trái/phải ngoài đời thì tay
  ảo đi y như vậy trong thế giới ảo. Camera laptop nhìn thẳng mặt người dùng.
- Có nút bật/tắt camera (đã có từ Vòng 2, mặc định TẮT).
- Tay ảo gọn đẹp, đủ đốt ngón, di chuyển nhẹ nhàng trong khu vực mô phỏng.
- Chưa cầm vật và chưa chụm: xanh dương/xanh lá; đang chụm (kể cả chụm trượt) hoặc đang cầm vật: **màu cam** — chụm-trượt = cam nhạt (amber-300), cầm được = cam đặc (amber-500).
- Buông: vật rơi nhẹ ngay tại vị trí đó trên bàn.
- Nhiều chức năng, 1 tay và 2 tay: 1 tay chụm ngón trỏ + ngón cái (3 ngón kia
  xòe) → cầm nắm; 1 tay nắm lại + tay kia chụm → cầm nắm (xem §6.6 — vai trò
  nắm tay); 2 tay xòe hết rồi mở rộng ra → phóng to (tâm tại vị trí tay / tại
  vật đang chọn); chọn vật rồi phóng to bằng tay.

**Nguyên tắc (bất di bất dịch, theo yêu cầu hiệu năng của user 2026-11-27 ~13:55):**

1. **Tối ưu đúng một chuyện: vị trí + cử chỉ bàn tay để điều khiển vật.**
   Mọi thứ khác là phụ. Không thêm model AI nặng, không thêm hiệu ứng thừa,
   không thêm tính năng ngoài lề chỉ vì "cho hay".
2. **Mượt > đẹp.** Tương tác phải mượt mà, tốc độ cao, ít tốn tài nguyên —
   vì nhiều máy tính trong trường không có cấu hình cao. Một tính năng đẹp mà
   giật thì không ship.
3. **Máy yếu quyết định trải nghiệm, không phải máy dev.** Mọi ngưỡng degrade
   và mục tiêu FPS/độ trễ đều đo trên máy yếu, không đo trên máy lập trình.
4. **Thất bại an toàn.** Mất tay, ánh sáng yếu, máy yếu → vật rơi nhẹ xuống
   bàn hoặc đứng yên, không bao giờ lơ lửng, không bao giờ nhảy lung tung.
5. **Camera chỉ nhận diện.** Video + landmark chỉ xử lý trên máy, không
   upload, không lưu; tắt là dừng hẳn. Giữ nguyên cam kết Nghị định 13/2023.

---

## 1. Đánh giá tổng thể hệ thống hiện tại

Đánh giá đọc từ code thật (không đo bằng tay thật — máy kiểm định không có
camera; mọi con số hiệu năng dưới đây là ngân sách thiết kế + suy luận từ code,
không phải số đo).

### 1.1 Có gì rồi — bảng hiện trạng

> **Ảnh chụp lúc thiết kế (2026-11-27):** bảng này mô tả hệ thống trước lộ
> trình — nhiều dòng đã đổi sau GĐ1–GĐ5 (mapping trục đã đổi, tay ảo đã có,
> 2 tay đã có, `nearest()`/`startHandDrop` đã chết). Xem ghi chú ở đầu tài liệu.

| Hạng mục | Hiện trạng (file:dòng) | Đánh giá |
|---|---|---|
| Model nhận diện | MediaPipe HandLandmarker 0.10.14, on-device, GPU delegate → CPU fallback; `numHands: 1`; VIDEO mode; 640×480, 30 fps (`HandTrackingController.ts`) | **Mạnh.** Đúng stack theo nghiên cứu; model + WASM ưu tiên local, CDN dự phòng |
| Pinch | Tỉ lệ `\|4−8\| / \|0−9\|`, vào < 0,30 / ra > 0,45, giữ 150 ms, nguội 150 ms (`handMath.ts: PinchStateMachine`) | **Mạnh.** Đúng nghiên cứu; chuẩn hoá theo cỡ tay nên không phụ thuộc khoảng cách |
| Tap | Pinch < 250 ms + dịch < 6 mm → chọn/mở chỉ dẫn (`isTap`) | **Mạnh.** Đúng discriminator nghiên cứu (6 px) |
| Lọc nhiễu | One Euro 1,0 Hz riêng cho x/z/cao (`HandCameraPanel.tsx`) | **Khá.** Đúng thuật toán; nhưng β = 0 (không thích ứng theo tốc độ) và 3 bộ lọc độc lập có thể làm méo đường chéo |
| Mapping trục | X = lm9.x (đúng); **lm9.y → bench Z; cỡ tay → độ cao** (`landmarkToBench`) | **YẾU — lỗi thiết kế, không phải lỗi đo.** Hai trục cao/sâu bị đổi chỗ so với trực giác (Vòng 26 §1.2). Tay nâng lên → vật đi xa; tay lại gần camera → vật bay lên. Đây là nút thắt UX số 1 |
| Cầm (grab) | Tìm vật gần nhất trong bán kính 20 cm XZ 2D, không xét cao (`App.tsx handleHandEvent`, `nearest()`) | **Trung bình.** Bán kính 20 cm là heuristic chưa đo; không xét cao nên có thể cầm nhầm vật ở dưới tay đang giơ cao; không có grab offset → vật nhảy tâm về tay lúc cầm |
| Di chuyển | Commit logic 100 ms/lần qua `handleUpdateInstanceTransform` | **YẾU — nút thắt độ trễ số 1.** 10 Hz + không có cập nhật trực quan theo khung hình → tay–vật trễ ~100 ms chỉ riêng ở commit, chưa kể camera + inference |
| Buông | `vy = 0, vx = vz = 0` — rơi thẳng đứng thuần túy, `stepDrop` với g live | **Trung bình.** Đúng yêu cầu "rơi tại chỗ" nhưng mất hoàn toàn quán tính — ném nhẹ hay đặt nhẹ đều rơi như nhau, mất cảm giác thật |
| Dock ống đong | Tay thả vật mẫu → dispatch `openlab:cylinder-drop-check`, verdict đồng bộ, dock `inside-vessel` (Vòng 16 §1) | **Mạnh.** Ngang bằng chuột; `dropHeightM` tính từ `releaseHeightM`, không dùng fallback bịa |
| Mất tay giữa lúc cầm | `onFrame(null)` chỉ đổi status, không gửi sự kiện; `handGrabRef` giữ nguyên | **YẾU — lỗi sư phạm nặng nhất.** Vật lơ lửng giữa không trung cho tới khi tay quay lại hoặc tắt camera. Dạy sai vật lý |
| Giảm tải máy yếu (HAND-02) | Trung vị inference 30 frame: > 50 ms → bỏ khung xen kẽ; > 100 ms → CPU + 320×240; tab ẩn → tạm dừng; frameRate khóa 30 | **Mạnh về thiết kế, chưa đo thật.** Đúng thang degrade; nhưng chỉ có 2 nấc, không có nấc cuối cho máy rất yếu, và không đo render FPS |
| Panel camera | Video selfie + khung xương 2D + con trỏ tay; mini preview 96×72; trạng thái đồng bộ qua `ol3d_annotations_v1` | **Khá.** Đủ dùng; nhưng `draw()` đặt lại `canvas.width/height` mỗi khung hình (ép canvas resize + clear — tốn), và `setStatus` chạy mỗi frame |
| Tay ảo trong sim | **CHƯA CÓ.** Chỉ có con trỏ chấm trên panel 2D + vật tự di chuyển | **Thiếu hoàn toàn.** Đây là phần lõi của tầm nhìn Iron Man — người dùng không thấy "tay mình" trong thế giới ảo |
| Cử chỉ 2 tay | **CHƯA CÓ.** `numHands: 1`, tay thứ hai bị bỏ qua | **Thiếu.** Phóng to bằng 2 tay là yêu cầu trực tiếp của user |
| Suy luận ý định | **CHƯA CÓ.** Chỉ map trực tiếp landmark → vị trí + pinch on/off | **Thiếu hoàn toàn.** Không có máy trạng thái cử chỉ, không dùng ngữ cảnh (vật dưới tay, vật đang chọn, vận tốc, workflow), không có luật khử mơ hồ |
| Đo hiệu năng | Chỉ đo thời gian inference (median 30 frame) cho degrade | **Thiếu.** Không đo render FPS, không đo độ trễ tay→vật đầu-cuối, không có HUD đo (kể cả chỉ cho dev) |

### 1.2 Nút thắt hiệu năng — chi phí CPU hiện tại đến từ đâu

Thứ tự theo mức độ ảnh hưởng (suy luận từ code + nghiên cứu; chưa đo bằng máy
thật — GĐ4 sẽ đo):

| # | Nguồn chi phí | Mức độ | Ghi chú |
|---|---|---|---|
| 1 | **Inference MediaPipe trên main thread** (`detectForVideo` mỗi rAF, 640×480, GPU) | **Cao nhất** | Chạy cùng thread với Three.js render — hai việc nặng nhất tranh nhau một thread. Nghiên cứu §1.2: GPU ~10–30 ms/khung; CPU 320×240 ~30–80 ms/khung. Đây là chi phí không tránh được, chỉ giảm được bằng độ phân giải / bỏ khung / delegate |
| 2 | **Commit logic 100 ms/lần + không có tầng trực quan** | **Cao (về cảm nhận)** | Không tốn CPU nhiều, nhưng cộng thẳng ~100 ms vào độ trễ tay→vật cảm nhận được. Sửa bằng tầng trực quan theo khung hình (§4, thắng 1) — không tốn thêm inference |
| 3 | **Vòng lặp render Three.js** (cảnh lab đầy đủ + damp settle tất cả vật mỗi khung) | Trung bình | Settle loop quét mọi instance mỗi khung nhưng bỏ qua vật đã đứng yên (`distSq > 0.000004`) — đã tối ưu vừa đủ; khi tay không hoạt động thì `requestRender` không chạy liên tục (render theo nhu cầu) |
| 4 | **Vẽ khung xương 2D mỗi khung hình** (`draw()` trong panel) | Nhỏ–trung bình | 21 khớp + 21 đoạn thẳng là rẻ; nhưng đặt lại `canvas.width/height` **mỗi khung** ép trình duyệt resize + clear canvas — lãng phí thật, sửa rẻ (§4, thắng 5) |
| 5 | **React state mỗi khung** (`setStatus`, `setGrabbing`, `setHandSeen`) | Nhỏ | `setStatus` với cùng chuỗi thì React bỏ qua render, nhưng vẫn là lời gọi mỗi khung; dữ liệu tay theo khung phải đi qua ref, không qua state |
| 6 | **One Euro × 3 trục + pinch** | Không đáng kể | Vài phép tính số học mỗi khung — không phải nút thắt, không cần tối ưu |

**Ngân sách độ trễ hiện tại (ước tính từ code, chưa đo):**

| Đoạn | Chi phí | Ghi chú |
|---|---|---|
| Camera 30 fps | ~33 ms | Khóa 30 fps (HAND-02) |
| Inference GPU | ~10–30 ms | CPU 320×240: ~30–80 ms |
| One Euro (1,0 Hz) | ~10–20 ms | |
| Commit logic 100 ms | ~0–100 ms (trung bình 50 ms, tối đa 100 ms) | **Đoạn này làm tổng vượt mục tiêu** |
| Render | ~16 ms | |
| **Tổng cảm nhận (GPU)** | **~120–200 ms** | **Vượt mục tiêu < 150 ms ở phía xấu** |
| **Tổng cảm nhận (CPU degrade)** | **~180–280 ms** | Chấp nhận được chỉ khi có báo "máy yếu" rõ ràng |

Kết luận: nút thắt cảm nhận được nhất KHÔNG phải inference mà là **commit
100 ms + thiếu tầng trực quan theo khung hình** — sửa được mà không tốn thêm
CPU. Nút thắt CPU thật sự là **inference trên main thread** — chỉ giảm được
bằng độ phân giải, bỏ khung, delegate, và (về sau) Web Worker.

### 1.3 Ý định hiện được hiểu tới mức nào

**Mức 0 — chưa có suy luận ý định.** Hệ thống hiện tại là map trực tiếp:

- Landmark → vị trí bàn (công thức cố định).
- Tỉ lệ pinch qua 2 ngưỡng → cầm/buông.
- Không có khái niệm "người dùng đang muốn làm gì": không dùng vật đang ở
  dưới tay, vật đang chọn, vận tốc/lịch sử chuyển động, bước workflow đang
  làm, hay cử chỉ vừa xảy ra để suy luận.
- Hậu quả thấy được trong code:
  - Cầm nhầm: `nearest()` lấy vật gần nhất trong 20 cm mà không xét cao,
    không xét workflow đang yêu cầu vật nào, không xét vật nào đang được
    chọn.
  - Buông nhầm: pinch vượt ngưỡng 0,45 là buông ngay, không xác nhận giữ
    (~100 ms) — nhiễu giữa lúc kéo có thể buông nhầm.
  - Mất tay = vật lơ lửng (không có trạng thái LOST).
  - Tap vs grab chỉ phân biệt bằng thời gian + quãng đường — đúng nhưng là
    luật duy nhất; không có ngữ cảnh hỗ trợ (ví dụ chụm trên vật đang chọn
    thì khả năng cao là muốn cầm, chụm trên khoảng trống thì khả năng cao là
    muốn chạm mở chỉ dẫn).

**"AI hiểu ý định" trong lộ trình này KHÔNG phải model AI lớn.** Đó là máy
trạng thái cử chỉ + ngữ cảnh + luật ưu tiên, tính trên landmark đã có sẵn
(không thêm inference nào — chi phí ≈ 0). Xem §3. Lý do: bất kỳ model nào
thêm vào cũng tốn CPU đúng chỗ user cấm tốn (máy yếu), và độ trễ của nó cộng
thẳng vào đường tay→vật. Luật + ngữ cảnh đủ để khử 90% trường hợp mơ hồ
thực tế trong phòng lab.

### 1.4 Điểm yếu lớn nhất với máy cấu hình thấp

1. **Inference và render chung một thread.** Máy yếu: inference CPU 320×240
   có thể ăn 30–80 ms/khung, render Three.js cũng cần ~16–33 ms/khung — hai
   việc chen nhau, cả hai cùng chậm. Đây là rủi ro kiến trúc lớn nhất.
2. **Chỉ có 2 nấc degrade, không có nấc cuối.** Máy rất yếu (median > 150 ms
   kéo dài) hiện chỉ dừng ở CPU 320×240 — không có 240×180, không giảm tần
   suất inference xuống 15 Hz, không có chế độ "chỉ nhận pinch, không cập
   nhật vị trí liên tục".
3. **Không đo render FPS.** Hệ thống biết inference chậm (đo rồi) nhưng mù
   về render chậm — không biết khi nào cảnh 3D (chứ không phải camera) là
   thủ phạm.
4. **Chưa từng đo trên máy yếu thật.** Mọi ngưỡng 50/100 ms là heuristic từ
   mục tiêu 25–30 fps. Không có số đo nào trên máy trường thật.
5. **Hai tay sẽ nhân đôi chi phí.** Bật `numHands: 2` mà không có cổng kiểm
   tra hiệu năng trước sẽ làm máy yếu chậm gấp đôi đúng lúc user cần phóng to
   — phải có cổng hiệu năng (chỉ bật 2 tay khi máy đủ khỏe).

---

## 2. Bảng từ vựng cử chỉ (gesture vocabulary)

Một cử chỉ = tín hiệu nhận diện (landmark) + điều kiện kích hoạt + hành động
trong sim. Mọi cử chỉ đều tính từ 21 landmark đã có — không thêm model.

### 2.1 Một tay

| # | Cử chỉ | Tín hiệu nhận diện (landmark) | Hành động trong sim | Điều kiện kích hoạt | Xung đột có thể → cách phân biệt |
|---|---|---|---|---|---|
| G1 | **Mở bàn tay (open palm)** — rê/chuẩn bị | 5 đầu ngón duỗi: `\|tip−MCP\|` lớn với cả 5 ngón; lòng bàn tay hướng camera (`\|n_z\| ≥ 0,5`, xem Vòng 26 §2.3) | Di chuyển con trỏ tay / tay ảo (không cầm gì); hiện vật ứng cử (highlight) khi con trỏ ở gần vật | Tay thấy rõ, không chụm, không nắm | — (trạng thái mặc định) |
| G2 | **Chụm cầm (pinch)** — ngón trỏ + ngón cái chụm, **3 ngón kia xòe** (đúng tư thế user mô tả 13:46) | Tỉ lệ `\|4−8\| / \|0−9\|` < 0,30 (giữ 150 ms) **VÀ** ngón giữa/áp út/út duỗi (`\|12−10\|, \|16−14\|, \|20−18\|` lớn) | Cầm vật gần nhất trong 20 cm (xét cả cao, xem §3); vật theo delta tay (§2.5 Vòng 26) | Đang ở G1 + con trỏ gần vật | **Chụm vs nắm đấm (G4):** nắm đấm cũng làm `\|4−8\|` nhỏ → bắt buộc kiểm 3 ngón kia xòe, nếu không thì đó là nắm đấm, không phải chụm cầm. Đây là sửa bắt buộc so với Vòng 2 (Vòng 2 chỉ đo `\|4−8\|`) |
| G3 | **Buông (mở chụm)** | Tỉ lệ `\|4−8\| / \|0−9\|` > 0,45 **giữ liên tục 100 ms** (mới — chống buông nhầm do nhiễu) | Buông vật: giữ quán tính có kẹp + tắt dần (Vòng 26 §2.6); rơi thẳng đứng tại chỗ khi buông nhẹ (trôi ≤ ~1 cm) | Đang cầm vật | **Buông vs bắt đầu phóng to (G7):** mở chụm 1 tay không bao giờ bắt đầu phóng to — phóng to cần CẢ HAI tay mở (G7), nên không xung đột |
| G4 | **Nắm tay (fist)** — cả 5 ngón cuộn | 4 đầu ngón gần lòng bàn tay: `\|tip−MCP\|` nhỏ với cả 4 ngón + ngón cái ép vào (`\|4−5\|` nhỏ) | **Vai trò chốt (§6.6): "đặt xuống nhẹ" khi đang cầm 1 tay; "tay neo" khi tay kia đang chụm cầm** — xem chi tiết dưới bảng | Đang cầm (1 tay) hoặc tay kia đang chụm | **Nắm đấm vs chụm cầm (G2):** phân biệt bằng 3 ngón kia (xòe = chụm, cuộn = nắm). **Nắm đấm vs mất tay:** nắm đấm vẫn thấy đủ landmark; mất tay thì không thấy landmark nào |
| G5 | **Chạm nhanh (tap)** — chụm ngắn + ít di chuyển | Pinch < 250 ms + dịch con trỏ < 6 mm (giữ Vòng 2) | Chọn vật / mở mạng chỉ dẫn của thiết bị đó | Đang ở G1, chụm rồi mở nhanh trên một vật | **Tap vs grab:** chỉ phân biệt lúc buông (thời gian + quãng đường); không mở chỉ dẫn lúc bắt đầu chụm — chỉ mở khi tap đã đủ điều kiện lúc buông |
| G6 | **Chỉ (point)** — ngón trỏ duỗi, các ngón khác cuộn | Ngón trỏ duỗi, giữa/áp út/út + cái cuộn | (Phase sau) Chọn vật từ xa / chỉ vào vật để xem tên | Tay thấy rõ, tư thế chỉ giữ ≥ 300 ms | Chưa làm ở GĐ1–GĐ3 — ghi để dành, tránh xung đột với G2 (chụm) về sau: chụm cần ngón cái chạm trỏ, chỉ thì ngón cái cuộn xa trỏ |

**Vai trò nắm tay (G4) — giải thích quyết định (§6.6):** câu của user ("1 tay
nắm lại + tay kia chụm → cầm nắm") có thể đọc hai cách. Thiết kế này chốt:
- **Nắm 1 tay khi đang cầm vật = đặt xuống nhẹ:** buông vật tại chỗ với vận
  tốc = 0 (không quán tính), như đặt cốc xuống bàn cẩn thận. Khác buông
  thường (G3) ở chỗ không giữ quán tính — đặt là đặt, không trôi.
- **Nắm 1 tay trong lúc tay kia chụm cầm = tay neo:** tay nắm giữ vai trò
  điểm neo cho thao tác 2 tay ở GĐ3/GĐ5 (xoay quanh tay neo, phóng to quanh
  tay neo). Tay neo không tự di chuyển vật.
- Nắm 1 tay khi không cầm gì = không làm gì (an toàn, bỏ qua).

### 2.2 Hai tay

| # | Cử chỉ | Tín hiệu nhận diện | Hành động trong sim | Điều kiện kích hoạt | Xung đột có thể → cách phân biệt |
|---|---|---|---|---|---|
| G7 | **Xòe 2 tay + mở rộng / thu lại (spread)** — phóng to/thu nhỏ | Cả 2 tay mở (G1), khoảng cách giữa 2 lòng bàn tay (landmark 9–9) tăng/giảm liên tục; tỉ lệ span thay đổi > 10% | **Phóng to/thu nhỏ KHUNG NHÌN** (camera ảo zoom, tâm tại vật đang chọn hoặc điểm giữa 2 tay) — xem §6.7 vì sao không phóng to vật | Cả 2 tay mở + span đổi có hướng, giữ ≥ 200 ms | **Phóng to vs 2 tay đang cầm 2 vật:** không thể cầm 2 vật cùng lúc ở GĐ3 (1 tay cầm tối đa 1 vật, tay kia xòe = zoom). **Phóng to vs buông (G3):** zoom chỉ bắt đầu từ trạng thái không cầm gì (IDLE/HOVER); đang cầm thì tay thứ hai xuất hiện cũng bị bỏ qua cho tới khi buông (luật "tay đầu tiên thắng", §3) |
| G8 | **Chụm 2 tay (2 tay cùng chụm)** | Cả 2 tay đều ở trạng thái chụm (G2) cùng lúc | (GĐ5) Xoay vật 2 tay (Vòng 30b): tay trái giữ, tay phải xoay quanh tay trái — kéo rời bộ phận là thao tác 1 tay (Vòng 30a), không thuộc G8 | GĐ5 — đã làm (Vòng 29/30a/30b; KT-01/A4 đóng ở Vòng 32) | Ghi trước để tránh thiết kế GĐ3 khóa mất: G7 (xòe) và G8 (chụm) phân biệt bằng trạng thái ngón, không xung đột |
| G9 | **1 tay nắm + 1 tay chụm** (đúng câu user 13:46) | 1 tay nắm (G4) + 1 tay chụm (G2) | **Cầm nắm 2 tay** (vật lớn/nặng — cầm chắc hơn, di chuyển chậm + ổn định hơn); tay nắm là neo, tay chụm dẫn hướng | GĐ3 — sau khi G7 ổn định | **Cầm 2 tay vs zoom (G7):** phân biệt bằng trạng thái ngón tay nắm (cuộn) vs xòe; nếu tay thứ hai nắm thì không phải zoom |

### 2.3 Luật chung của từ vựng

- **Một tay cầm tối đa 1 vật.** Tay thứ hai xuất hiện trong lúc tay đầu đang
  cầm → bị bỏ qua cho tới khi tay đầu buông (luật "tay đầu tiên thắng" —
  theo nghiên cứu §2.2, tránh tranh vật).
- **Mọi thời gian tính bằng ms, không tính bằng khung hình** — máy 15 fps và
  máy 60 fps phải cho cùng cảm giác (nghiên cứu §3.2).
- **Mọi cử chỉ đều có trạng thái "đang chờ xác nhận"** (giữ 100–300 ms) trước
  khi commit — không commit ngay ở khung hình đầu tiên thấy tín hiệu.
- **Tay trái (ĐÃ LÀM ở GĐ1 — đính chính V37):** MediaPipe gán trái/phải theo khung hình chưa lật (ảnh selfie
  đã lật) — đã xử lý bằng `mirrorHandedness` (`handMath.ts:933`, dùng ở `HandTrackingController.ts:290`):
  tay trái của người dùng không bị map ngược thành tay phải trong sim.

---

## 3. "AI hiểu ý định" — máy trạng thái cử chỉ + ngữ cảnh

### 3.1 Định nghĩa

"AI hiểu ý định" ở đây là **máy trạng thái + ngữ cảnh + luật ưu tiên**, tính
trên landmark đã có sẵn. Không thêm model, không thêm inference, không gọi
mạng, không LLM trong vòng lặp tay→vật (LLM chậm hàng trăm ms — cộng thẳng
vào độ trễ, vi phạm nguyên tắc 1). Chi phí tính toán ≈ 0 so với inference
MediaPipe.

### 3.2 Đầu vào của bộ suy luận (đều đã có sẵn, không đo thêm)

> **Ảnh chụp lúc thiết kế:** dòng `nearest()` ở `handleHandEvent` đã chết sau
> refactor V32 — nay là `findNearestHandTarget` (`handSession.ts:294–337`).

| Đầu vào | Nguồn trong code | Dùng để suy luận gì |
|---|---|---|
| Trạng thái cử chỉ hiện tại (G1–G9) | Pinch state machine + bộ phân loại tư thế ngón (mới, pure) | Ý định thô: đang rê / đang cầm / đang phóng to / đang đặt |
| Vật dưới con trỏ (nearest, bán kính 20 cm, xét cả cao) | `nearest()` ở `handleHandEvent` (mở rộng thêm cao) | Cầm vật nào; chụm trên khoảng trống thì không phải cầm |
| Vật đang cầm / vật đang chọn | `handGrabRef`, `selectedInstanceId` | Tay thứ hai xuất hiện thì có phải zoom không; chụm lại có phải cầm lại vật vừa buông không |
| Vận tốc tay (EMA ~100 ms) + lịch sử 500 ms | Mới (Vòng 26 §2.6) | Buông nhẹ = đặt; vẩy mạnh = ném (có kẹp); di chuyển nhanh + chụm = kéo; di chuyển chậm + chụm = đặt cẩn thận |
| Bước workflow đang làm + vật bước đó yêu cầu | Workflow state sẵn có (WF-01–WF-15) | Ưu tiên vật đúng bước khi 2 vật gần nhau; gợi ý khi cầm nhầm vật (nối với guide pilot Vòng 5/15) |
| Lịch sử cử chỉ gần nhất | Bộ đệm 500 ms | Tap (chụm ngắn) vs grab (chụm dài); chụm lại ngay sau buông (< 300 ms) = cầm lại vật vừa buông, không phải vật khác |
| Độ tin cậy tracking (có tay không, landmark đủ không) | `onFrame(null)` / số landmark | Mất tay → grace → buông nhẹ; không đoán ý định khi không thấy tay |

### 3.3 Máy trạng thái ý định

```
IDLE ──thấy tay──▶ HOVER ──chụm + gần vật──▶ GRAB_INTENT ──giữ 150ms──▶ DRAGGING
  ▲                   │                         │                          │
  │                   │ chụm + trống           │ mở chụm (giữ 100ms)    │ mở chụm (giữ 100ms)
  │                   ▼                         ▼                          ▼
  │               TAP_INTENT ──buông <250ms + <6mm──▶ TAP (chọn/mở chỉ dẫn)
  │                   │                         │                          │
  └──── buông nhẹ / hết grace ◀──── LOST (mất tay, grace 300ms) ◀────────┘
                                  (tay quay lại → về DRAGGING, neo lại)

HOVER ──2 tay mở + span đổi──▶ ZOOM_INTENT ──giữ 200ms──▶ ZOOMING ──1 tay rời──▶ HOVER
DRAGGING ──tay thứ 2 xuất hiện──▶ (bỏ qua tay 2, ở lại DRAGGING — luật tay đầu tiên thắng)
DRAGGING ──nắm tay (G4)──▶ PLACING (đặt nhẹ, vận tốc = 0 khi buông)
```

### 3.4 Luật ưu tiên khi cử chỉ mơ hồ (quyết định khó — ghi rõ)

| Tình huống mơ hồ | Quyết định | Lý do |
|---|---|---|
| Tay đang cầm mà mở ra: buông hay chuẩn bị phóng to? | **Buông.** Phóng to cần CẢ HAI tay mở cùng lúc; 1 tay mở không bao giờ bắt đầu zoom | Không giật vật khỏi tay user vì hiểu nhầm |
| Tay thứ 2 xuất hiện trong lúc tay 1 đang cầm | **Bỏ qua tay 2** cho tới khi tay 1 buông | Tránh tranh vật; zoom chỉ bắt đầu từ trạng thái không cầm |
| 2 vật trong bán kính cầm | **Vật gần nhất thắng;** hòa nhau (< 1 cm chênh) thì ưu tiên vật bước workflow hiện tại yêu cầu | Gần nhất là trực giác; workflow là ngữ cảnh phụ, không lấn trực giác |
| Chụm trên khoảng trống (không có vật gần) | **Không cầm;** hiện gợi ý 1 lần "đưa tay tới gần thiết bị rồi chụm lại" (đã có), không spam | Tránh cầm nhầm vật xa |
| Chụm lại < 300 ms sau khi buông | **Cầm lại vật vừa buông** (ưu tiên vật đó trong bán kính) | Ý định thường là "cầm lại vì chưa đặt đúng chỗ" |
| Mất tay giữa lúc cầm | **Grace 300 ms → tự buông nhẹ tại chỗ** (Vòng 26 §2.7) | Không bao giờ lơ lửng |
| Tay xoay cạnh / nắm đấm trong lúc kéo | **Đóng băng Z, giữ X/cao** (Vòng 26 §2.3); pinch vẫn tính theo tỉ lệ chuẩn hoá | Thà đứng yên còn hơn nhảy lung tung |
| Vẩy mạnh lúc buông | **Giữ quán tính có kẹp** (ngang ±0,5 m/s, tắt dần τ = 0,15 s) — trôi tối đa ~6 cm (Vòng 26 §2.6) | Vừa "giữ quán tính" vừa "rơi tại chỗ" khi buông nhẹ |

### 3.5 Giới hạn của bộ suy luận (nói thẳng, không giấu)

- Nó là luật + ngữ cảnh, không phải học máy — không học được thói quen riêng
  của từng học sinh, không đoán được ý định chưa từng thấy trong luật.
- Không dùng giọng nói, không dùng khuôn mặt, không dùng lịch sử dài hạn —
  chỉ cử chỉ + ngữ cảnh phiên hiện tại.
- Nếu một cử chỉ mới xuất hiện (ví dụ vẫy tay), hệ thống sẽ bỏ qua nó (an
  toàn) chứ không đoán bừa.
- Mọi luật đều phải có test pure (script verify) — luật không test được thì
  không ship.

---

## 4. Hiệu năng cho máy yếu — ngân sách độ trễ + thang tối ưu

### 4.1 Ngân sách độ trễ (mục tiêu: < 150 ms trung vị, tay cử động → vật phản hồi)

| Đoạn | Mục tiêu | Cách đạt | Đo ở đâu |
|---|---|---|---|
| Camera 30 fps | ~33 ms | Giữ khóa 30 fps (HAND-02) | `getUserMedia` constraints |
| Inference GPU | 10–30 ms | Delegate GPU; model local; 640×480 | `performance.now()` quanh `detectForVideo` (đã đo cho degrade) |
| Inference CPU (degrade) | 30–80 ms | 320×240, chỉ 1 tay | Như trên |
| One Euro | 10–20 ms | minCutoff 1,0 Hz (X/cao), 0,5 Hz (Z); β > 0 khi đã đo (xem GĐ4) | Tính từ tham số, không đo trực tiếp |
| Cập nhật trực quan theo khung hình | ≤ 16 ms | Ghi trực tiếp Object3D, không qua React state (thắng 1) | Timestamp landmark → ghi Object3D |
| Render | ~16 ms | Render theo nhu cầu (đã có); không render lại khi tay đứng yên | rAF delta |
| Commit logic | Không tính vào cảm giác | Tách khỏi tầng trực quan (thắng 1) — logic vẫn 100 ms/lần | — |
| **Tổng mục tiêu (GPU)** | **< 150 ms** | | Đo đầu-cuối bằng HUD dev (§4.3) |
| **Tổng chấp nhận (CPU degrade)** | **< 250 ms + báo rõ "máy yếu"** | Kèm trạng thái UI rõ ràng, không im lặng chậm | Như trên |

### 4.2 Thang tối ưu — làm theo đúng thứ tự (thắng lớn trước, rẻ trước)

| # | Thắng | Việc | Chi phí làm | Hiệu quả |
|---|---|---|---|---|
| 1 | **Tầng trực quan theo khung hình** | Lúc cầm, panel dispatch vị trí tay đã lọc mỗi khung hình; LabViewport3D ghi trực tiếp vị trí Object3D của vật đang cầm + tay ảo + bóng đáp, **không qua React state, không chờ commit 100 ms**. Tái dùng đúng cơ chế kéo chuột hiện có (LabViewport3D §B: `dragStateRef` ghi Object3D trực tiếp mỗi khung) — không viết đường thứ hai. Logic vẫn commit thưa 100 ms như cũ; guard/log chỉ đọc tầng logic | Trung bình (1 đường event/ref mới) | **Lớn nhất về cảm nhận:** trừ ~50–100 ms khỏi độ trễ tay→vật, không tốn thêm inference |
| 2 | **Tách inference khỏi render** | Inference chạy theo nhịp riêng tối đa 30 Hz, không chặn rAF render; đã có kiểm `currentTime !== lastVideoTimeMs` (bỏ khung trùng) — giữ; khi tab ẩn thì dừng hẳn (đã có) | Nhỏ | Render không bị inference chen ngang |
| 3 | **Thang độ phân giải + delegate (mở rộng HAND-02)** | Nấc hiện có: GPU 640×480 → bỏ khung (median > 50 ms) → CPU 320×240 (median > 100 ms). **Thêm nấc cuối (GĐ4):** median > 150 ms kéo dài → 240×180 + inference 15 Hz + toast "máy yếu, đã giảm chất lượng". Một chiều (không tự quay lại) như HAND-02 | Nhỏ | Máy rất yếu vẫn dùng được thay vì đứng hình |
| 4 | **Chỉ 1 tay cho tới GĐ3; 2 tay có cổng hiệu năng** | `numHands: 2` chỉ bật khi median inference GPU < 40 ms trong 5 s liên tục (máy đủ khỏe). Không đạt → giữ 1 tay + gợi ý "máy này chỉ dùng được 1 tay" | Nhỏ | Tránh nhân đôi chi phí đúng lúc máy yếu |
| 5 | **Rẻ: sửa vẽ overlay 2D** | `draw()`: chỉ đặt lại `canvas.width/height` khi kích thước video đổi (hiện đặt lại mỗi khung — ép resize + clear); vẽ khung xương tối đa mỗi 2 khung khi panel thu nhỏ (mini 96×72) | Rất nhỏ | Bớt lãng phí CPU mỗi khung |
| 6 | **Rẻ: dữ liệu tay theo khung đi qua ref, không qua state** | `setStatus`/`setGrabbing` chỉ gọi khi giá trị đổi (hiện `setStatus` chạy mỗi khung dù chuỗi giống nhau); vị trí tay, vận tốc, `s_ref` để trong ref | Rất nhỏ | Bớt lời gọi React mỗi khung |
| 7 | **Giảm tải render khi tay bật** | Khi camera đang bật: tự thu gọn panel mạng nơ-ron / chỉ dẫn (đã có tiền lệ Vòng 19: mở panel Neural thì guide thành pill); không chạy animation tia nơ-ron khi tay đang cầm vật (dim beam đã có — `setBeamGroupDimmed`) | Nhỏ | Dành khung hình cho tay + vật |
| 8 | **Web Worker inference (thử nghiệm, GĐ4)** | Chuyển `detectForVideo` sang Worker bằng ImageBitmap từ video frame. **Chỉ làm khi đo được main-thread là nút thắt** (GĐ4 đo trước, làm sau). Nghiên cứu cảnh báo: ESM worker + tasks-vision khó chịu; không hứa trước | Lớn | Lớn nếu thành công (render và inference song song thật) — nhưng rủi ro kỹ thuật cao, để cuối |
| 9 | **Không làm** | Kalman filter (tốn gấp ~2× One Euro, overshoot khi đổi hướng — nghiên cứu §2.4); dự đoán 1 khung (khuếch đại nhiễu, overshoot khi dừng); tăng độ phân giải lên 720p/1080p; model nặng hơn; LLM trong vòng lặp tay→vật | — | — |

### 4.3 Đo bằng gì (không đo thì không tối ưu được)

- **HUD đo cho dev** (mới, GĐ4; chỉ bật bằng cờ, không hiện với học sinh):
  inference ms (trung vị 30 frame — đã có), render FPS (rAF delta), độ trễ
  tay→vật đầu-cuối (timestamp từ lúc landmark về tới lúc Object3D ghi xong),
  số khung bị bỏ, delegate + độ phân giải hiện tại.
- **Ngưỡng degrade (giữ + mở rộng HAND-02):**

  | Trung vị inference 30 frame | Hành động |
  |---|---|
  | ≤ 50 ms | Bình thường (GPU 640×480, 30 fps) |
  | > 50 ms | Bỏ khung xen kẽ (đã có) |
  | > 100 ms kéo dài ~1 s | CPU + 320×240 (đã có) |
  | > 150 ms kéo dài ~2 s | **Mới (GĐ4):** 240×180 + inference 15 Hz + toast "máy yếu" |
  | Tab ẩn | Tạm dừng hẳn (đã có) |

- **Mục tiêu đo trên máy trường thật (GĐ4, bắt buộc):** inference ≥ 25 fps,
  render ≥ 30 fps, độ trễ tay→vật < 150 ms (GPU) / < 250 ms (CPU degrade),
  tracking thành công ≥ 90% ánh sáng tốt / ≥ 75% ánh sáng lớp thường, false
  grab/release < 5% (theo nghiên cứu §5.2). Không có máy trường thật thì
  không tuyên bố đạt — ghi rõ "chưa đo".

---

## 5. Các phase (mỗi phase ship chỉ khi tiêu chí xong đạt)

Thứ tự đã điều chỉnh so với đề xuất ban đầu: **GĐ1 làm tay ảo + sửa trục
trước** (vì đó là lõi cảm giác Iron Man — không có tay ảo thì mọi cử chỉ khác
đều vô hình), GĐ2 chiều sâu, GĐ3 hai tay, GĐ4 mới đo hiệu năng máy yếu (vì
phải có tay ảo + 2 tay rồi mới đo đúng tải thật), GĐ5 xoay/kéo rời.

### GĐ1 — Tay ảo + 1 tay cầm/di chuyển/buông đúng trực giác (**ĐÃ LÀM** — xem `HAND_GD1_AVATAR_GRAB.md`, ở tầng logic, chưa lên web)

- **Mục tiêu:** người dùng thấy "tay mình" trong thế giới ảo, cầm vật đúng
  trực giác, buông rơi nhẹ tại chỗ.
- **Phạm vi:**
  - Tay ảo 3D trong LabViewport3D: gọn, đủ đốt ngón (21 landmark → xương
    tay thu gọn: lòng bàn tay + 5 ngón, mỗi ngón 2–3 đốt — không vẽ đủ 21
    khớp cho rối), di chuyển nhẹ nhàng theo tay thật; màu xanh dương/xanh lá
    lúc chưa cầm và chưa chụm, **màu cam lúc đang chụm hoặc đang cầm**; mờ dần khi mất tay.
  - Đổi mapping trục (Vòng 26 §2.1): ảnh y → độ cao, cỡ tay → bench Z (chỉ
    lấy phần "cỡ tay đổi theo khoảng cách" ở mức thô cho GĐ1; công thức log
    đầy đủ + hiệu chuẩn để GĐ2), ảnh x → bench X.
  - Grab delta (Vòng 26 §2.5): vật không nhảy tâm lúc cầm.
  - Buông có quán tính kẹp + tắt dần (Vòng 26 §2.6); xác nhận buông 100 ms;
    grace mất tay 300 ms → tự buông nhẹ (Vòng 26 §2.7).
  - Tầng trực quan theo khung hình (§4 thắng 1) + tầng logic commit 100 ms.
  - Phân loại tư thế ngón cho G2 vs G4 (3 ngón kia xòe = chụm; cuộn = nắm).
  - Máy trạng thái ý định §3.3 (IDLE/HOVER/GRAB_INTENT/DRAGGING/LOST/TAP_INTENT).
- **Tiêu chí xong:** script verify mới xanh (tách trục, grab delta, buông
  trôi ≤ 1 cm khi nhẹ, mất tay → buông nhẹ, không lơ lửng); tsc/build xanh;
  chunk < trần; kiểm bằng tay thật: nâng tay = vật lên, kéo tay về = vật
  lại gần, tay ảo đổi màu đúng lúc cầm/buông.
- **Đo lường:** độ trễ tay→vật cảm nhận < 150 ms (máy dev); false
  grab/release < 5% trên 20 lần thử.

### GĐ2 — Chiều sâu ra/vào tách khỏi nâng/hạ (**ĐÃ LÀM** — xem `HAND_GD2_DEPTH.md`, ở tầng logic, chưa lên web)

- **Mục tiêu:** ra/vào (sâu) và nâng/hạ (cao) không lẫn nhau, đo được bằng tay
  thật.
- **Phạm vi:** toàn bộ Vòng 26 §2.2–§2.4 (proxy log `Z = clamp(ln(s/s_ref)
  × 0,63)`, hiệu chuẩn 1 chạm, vùng chết, luật đóng băng Z, kẹp tốc độ) +
  bóng đáp (landing ghost) + con trỏ sâu (nay gộp vào tay ảo GĐ1 — không làm
  thêm vòng phát sáng riêng).
- **Tiêu chí xong:** script `verify-vong26-hand-depth.ts` xanh (theo Vòng 26
  §6.1); kiểm bằng tay thật: kéo tay về phía mình 20 cm → vật tiến lại
  ~20 cm; nâng tay không làm Z trôi quá vài cm; tay xoay cạnh không làm Z
  nhảy.
- **Đo lường:** sai số Z trong kiểm tay thật (ghi số thật, không tuyên bố
  trước); tỉ lệ Z đóng băng đúng lúc (không nhảy sai).

### GĐ3 — Hai tay: phóng to/thu nhỏ + cầm 2 tay (**ĐÃ LÀM** — xem `HAND_GD3_TWO_HANDS.md`, ở tầng logic, chưa lên web)

- **Mục tiêu:** 2 tay xòe mở rộng/thu lại → phóng to/thu nhỏ khung nhìn, tâm
  tại vật đang chọn (hoặc điểm giữa 2 tay).
- **Phạm vi:**
  - `numHands: 2` + **cổng hiệu năng** (§4.2 thắng 4): chỉ bật khi median
    inference GPU < 40 ms trong 5 s; không đạt → giữ 1 tay + gợi ý.
  - G7 spread zoom (camera ảo zoom, **không scale vật** — §6.7); G9 cầm 2
    tay (tay nắm neo + tay chụm dẫn); luật tay đầu tiên thắng (§3.4); máy
    trạng thái thêm ZOOM_INTENT/ZOOMING.
  - Nhận diện tay trái/phải đúng sau khi lật gương (`mirrorHandedness`).
- **Tiêu chí xong:** script verify 2 tay xanh (zoom không giật vật đang cầm,
  tâm zoom đúng vật đang chọn, tay 2 bị bỏ qua khi tay 1 đang cầm); kiểm
  bằng tay thật: mở 2 tay → khung nhìn phóng to mượt, tâm đúng chỗ.
- **Đo lường:** inference FPS khi 2 tay (phải ≥ 25 fps trên máy dev, nếu
  không thì cổng hiệu năng đã chặn đúng); độ trễ zoom < 150 ms.

### GĐ4 — Mượt mà + máy yếu (đo thật, tối ưu thật) (**ĐÃ LÀM** — xem `HAND_GD4_PERF.md`, ở tầng logic, chưa lên web)

- **Mục tiêu:** đạt ngân sách §4.1 trên máy trường thật, degrade êm khi máy
  rất yếu.
- **Phạm vi:** HUD đo (§4.3); nấc degrade cuối 240×180 + 15 Hz; sửa vẽ
  overlay (thắng 5) + state theo khung (thắng 6) + giảm tải render khi tay
  bật (thắng 7); đo trên máy trường yếu nhất (cần máy thật — không có máy
  thì ghi rõ "chưa đo", không tuyên bố); đánh giá Web Worker (thắng 8) —
  chỉ làm khi đo được main-thread là nút thắt; tune One Euro β theo trục
  sau khi đo.
- **Tiêu chí xong:** trên máy trường mục tiêu: inference ≥ 25 fps, render
  ≥ 30 fps, độ trễ < 150 ms (GPU) / < 250 ms + báo rõ (CPU); degrade nấc
  cuối hoạt động (không đứng hình); battery verify xanh.
- **Đo lường:** bộ số đo đầy đủ (§4.3) ghi vào doc vòng làm, kèm tên máy đo.

### GĐ5 — Xoay vật 2 tay + kéo rời bộ phận (**ĐÃ LÀM** — thiết kế `HAND_GD5_ROTATE_PULL_DESIGN.md`, triển khai Vòng 29/30a/30b)

- **Mục tiêu:** thao tác kiểu Stark: 2 tay xoay vật (G8, Vòng 30b); kéo rời bộ phận bằng 1 tay (Vòng 30a).
- **Phạm vi đã triển khai:** G8 chụm 2 tay → xoay vật quanh trục Y (Vòng 30b);
  kéo rời: ngưỡng tách 3 cm / gắn lại 1 cm (Vòng 30a, thí điểm WF-11 kéo nhiệt
  kế ra/vào cốc — guard WF-11 s1 đổi trạng thái đúng); R10 nối đường rơi tay
  với `findFreeBenchLanding` (Vòng 29); verdict lưới cho đường thả tay (Vòng
  31, WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm —
  Vòng 33 đóng N-5a: tay không cầm vật trên kệ nên không còn cầm nhầm rồi bị
  kéo về; lấy đồ từ kệ xuống bàn và châm lửa (N-5b) vẫn cần chuột). A2 (V33):
  `findNearestHandTarget` lọc vật trên kệ/vật ẩn + effect `commit-slot` đổi
  slot kệ→bàn khi buông xuống bàn (lúc V33: ở tick landed; V36 dời lên tick
  rơi đầu tiên — slot `'bench'` từ tick đầu nên vật không trượt về phía kệ
  trong lúc rơi; range reconcile kệ hiện hành 1732–1762).
- **Race xoay/cầm đã đóng ở Vòng 32 (KT-01 + A4):** `handleHandEvent` tách
  thành module thuần `handSession.ts` + commit tách trường — xoay + di chuyển
  cùng lúc không còn giật/lệch yaw, buông trong lúc xoay giữ đúng góc cuối
  (tầng logic; vẫn cần kiểm bằng tay thật sau merge).
- **Tiêu chí xong:** 1 workflow thí điểm WF-11 chạy đúng guard (đạt ở tầng
  kiểm định thuần); kiểm bằng tay thật sau merge (xem §8.2).

---

## 6. Quyết định đã chốt

### 6.1 Q1–Q5 của thiết kế Vòng 26 — lấy đề xuất làm mặc định

| # | Câu hỏi | Quyết định | Lý do |
|---|---|---|---|
| Q1 | Đổi mapping trục? | **ĐỔI** (tay lên = vật lên; tay lại gần = vật lại gần) | Code + tầm nhìn user 13:46 (khung camera = khung mô phỏng) đều khẳng định mapping cũ ngược trực giác. Không làm công tắc 2 mapping |
| Q2 | Buông nhẹ hay được ném? | **Giữ quán tính có kẹp + tắt dần** (Vòng 26 §2.6) | Hòa hợp cả hai ý của user ("giữ quán tính" + "rớt ngay vị trí buông"): buông nhẹ trôi ≤ ~1 cm, vẩy mạnh trôi ≤ ~6 cm |
| Q3 | Hiệu chuẩn: nút bấm hay tự động? | **Nút bấm một lần chạm**, có `s_ref` mặc định khi chưa bấm | Minh bạch với dữ liệu sinh trắc (không âm thầm đo tay); nút bấm là hành động chủ động, đúng tinh thần "camera chỉ khi user bật" |
| Q4 | Phản hồi trực quan 2 yếu tố? | **Đồng ý — nhưng gộp vào tay ảo GĐ1:** tay ảo thay cho "vòng phát sáng", bóng đáp giữ nguyên. Không thêm yếu tố thứ 3 | Tay ảo đã thể hiện độ sâu (to/nhỏ theo `s/s_ref`) + trạng thái cầm (đổi màu) — làm thêm vòng nữa là thừa, vi phạm tối giản |
| Q5 | Giữ 1 tay? | **Giữ 1 tay ở GĐ1–GĐ2; 2 tay ở GĐ3 có cổng hiệu năng** | 2 tay nhân đôi chi phí inference; bật vô điều kiện sẽ giết máy yếu đúng lúc cần zoom |

### 6.2 Quyết định bổ sung của lộ trình này

| # | Quyết định | Lý do |
|---|---|---|
| 6.6 Vai trò nắm tay (G4) | Nắm 1 tay khi đang cầm = **đặt xuống nhẹ** (buông vận tốc 0); nắm 1 tay trong lúc tay kia chụm = **tay neo** cho thao tác 2 tay; nắm khi không cầm gì = bỏ qua | Cần một vai trò không xung đột với chụm (G2) và mở (G3); "đặt nhẹ" là thao tác lab cần (đặt cốc xuống bàn cẩn thận) mà buông thường không có |
| 6.7 Phóng to = **phóng to khung nhìn, không phóng to vật** | Phóng to vật (scale vật) làm sai thể tích/khối lượng/kích thước — guard WF sẽ chấm sai (ví dụ cốc to gấp đôi thì 90 ml thành bao nhiêu?). Camera ảo zoom thì vật vẫn đúng số đo, chỉ nhìn gần hơn. Tâm zoom tại vật đang chọn (hoặc điểm giữa 2 tay nếu chưa chọn gì) | Quyết định kỹ thuật bắt buộc, không phải sở thích |
| 6.8 Gương (mirror) | Tay bạn sang trái → tay ảo sang trái (kiểu soi gương) | Camera laptop nhìn thẳng mặt nên ảnh thô bị lật; soi gương là trực giác duy nhất đúng ("khung camera = khung mô phỏng") |
| 6.9 "AI hiểu ý định" = luật + ngữ cảnh, không model nặng | Bất kỳ model nào thêm vào cũng tốn CPU đúng chỗ user cấm + cộng độ trễ vào đường tay→vật. Luật + ngữ cảnh (§3) đủ cho phòng lab | Ghi rõ để không ai về sau "nâng cấp" thành LLM trong vòng lặp tay |
| 6.10 Tay ảo thay con trỏ tay 3D | Không làm cả 2 (tay ảo + vòng phát sáng) — trùng chức năng | Tối giản; tay ảo đã mang đủ thông tin (vị trí + sâu qua kích thước + trạng thái qua màu) |

*Lưu ý: mọi quyết định trên user đều có thể đổi — nhưng đổi Q1/Q2/Q3/Q4/Q5
sau khi đã làm sẽ tốn 1 vòng làm lại. Đổi trước GĐ1 là rẻ nhất.*

---

## 7. Rủi ro + giới hạn đã biết

| # | Rủi ro / giới hạn | Mức độ | Giảm thiểu |
|---|---|---|---|
| R1 | **Chiều sâu là proxy, không phải đo thật** — cỡ tay đổi cả khi xoay tay, xoè ngón, đổi ánh sáng | Cao | Luật đóng băng Z (Vòng 26 §2.3); Z là trục kém chính xác nhất theo thiết kế; không tuyên bố số mét chính xác khi chưa đo |
| R2 | **Chưa có test tay thật + camera thật** — mọi vòng tay trước đều vậy (máy kiểm định không có camera) | Cao | Mỗi phase đều có mục "kiểm bằng tay thật" bắt buộc sau merge; không tuyên bố cảm giác mượt khi chưa thử tay thật |
| R3 | **Máy yếu thật chưa từng đo** — ngưỡng degrade là heuristic | Cao | GĐ4 đo trên máy trường thật; nếu không có máy thì ghi "chưa đo" |
| R4 | **Ánh sáng lớp học** (ngược sáng, tối, nền rối) làm mất tay | Trung bình | Grace 300 ms + buông nhẹ (§3.4); hướng dẫn "đưa tay vào khung, đủ sáng" trong panel; không bịa chỉ số ánh sáng |
| R5 | **Tay trái / nhiều cỡ tay / nhiều tông da** — model card ghi sai số khác nhau theo vùng/tông da (~10% / ~5%) | Trung bình | Hiệu chuẩn theo từng người (GĐ2) giảm sai số cỡ tay; kiểm với học sinh thật nhiều cỡ tay, tay trái (GĐ4) |
| R6 | **2 tay nhân đôi chi phí + che khuất lẫn nhau** | Trung bình | Cổng hiệu năng (§4.2 thắng 4); luật tay đầu tiên thắng |
| R7 | **Pháp lý camera với học sinh** — NĐ 13/2023 Điều 20: dữ liệu trẻ em (≥ 7 tuổi) cần đồng ý của trẻ + cha mẹ/người giám hộ; dữ liệu sinh trắc là dữ liệu nhạy cảm | Cao (pháp lý) | Đã có: camera mặc định TẮT, chỉ bật khi bấm nút, xử lý on-device, không lưu/upload; công tắc giáo viên tắt camera (`ol3d_teacher_camera_disabled_v1`, Vòng 15); chính sách dữ liệu (Vòng 15) — **vẫn cần ý kiến nhà trường/pháp lý trước khi dùng trong lớp**. Doc này không phải tư vấn pháp lý |
| R8 | **Web Worker inference khó** (ESM worker + tasks-vision) | Trung bình | Để cuối GĐ4, chỉ làm khi đo được main-thread là nút thắt; không hứa trước |
| R9 | **Đổi mapping Q1 làm người đã quen Vòng 2 phải học lại** | Thấp | Một mapping duy nhất đúng trực giác; người mới không bị ảnh hưởng; người cũ học lại 1 lần |
| R10 | **Vật thả bằng tay có thể đáp chồng lên vật khác** (đường rơi tay chưa nối `findFreeBenchLanding` của Vòng 25) | Thấp | **Đã nối ở Vòng 29** (`resolveHandDropLanding`); verdict lưới nối thêm ở Vòng 31 |

---

## 8. Kế hoạch kiểm định từng phase

### 8.1 Script verify (pure, không cần camera) — viết theo từng phase

| Phase | Script | Assert chính |
|---|---|---|
| GĐ1 | `scripts/verify-vong26-hand-depth.ts` (theo Vòng 26 §6.1, mở rộng) + cập nhật `scripts/verify-hand-tracking.ts` | Tách trục (y đổi → chỉ cao đổi; cỡ đổi → chỉ Z đổi); grab delta (không nhảy tâm); buông nhẹ trôi ≤ 1 cm, vẩy mạnh ≤ ~7 cm; mất tay → grace 300 ms → buông nhẹ, không lơ lửng; phân loại ngón G2 vs G4 (3 ngón xòe = chụm, cuộn = nắm); máy trạng thái ý định (chuyển trạng thái đúng, tay 2 bị bỏ qua khi đang cầm) |
| GĐ2 | Cùng script trên (nhóm depth/calibration) | `s = s_ref` → Z = 0; `s/s_ref = 2` → Z = +0,435; vùng chết; ngoài [0,4, 2,5] → đóng băng; hiệu chuẩn trung vị kháng outlier, tay không ổn định → từ chối |
| GĐ3 | `scripts/verify-vong27-hand-two.ts` (mới) | Spread 2 tay → zoom đúng tâm (vật đang chọn / điểm giữa); zoom không giật vật đang cầm; tay 2 bị bỏ qua khi tay 1 cầm; cổng hiệu năng (median < 40 ms mới bật 2 tay); tay trái/phải không bị lật ngược sau mirror |
| GĐ4 | `scripts/verify-vong28-hand-perf.ts` (mới, mock timing) + checklist đo máy thật | Thang degrade đủ 4 nấc (50/100/150 ms); nấc cuối 240×180 + 15 Hz; HUD đo có đủ số; canvas không reset mỗi khung; state theo khung không qua React |
| GĐ5 | Theo từng workflow thí điểm | Guard đổi đúng khi kéo rời bộ phận (ví dụ WF-11) |

Checkpoint mỗi phase (như mọi vòng trước, parent kiểm chứng lại độc lập):
tsc 0, build 0, toàn bộ script verify exit 0, chunk chính < 1.048.576 B
(hiện 1.001.898 B sau Vòng 36, battery 72/72 script — biên 46.678 B; code tay mới chủ yếu ở chunk
panel/viewport lazy nên tăng nhỏ; nếu chạm trần thì tách chunk theo Plan A/C
của Vòng 12 trước khi cắt tính năng).

### 8.2 Chỉ kiểm được bằng tay thật + camera thật (sau merge, bắt buộc)

- GĐ1: tay ảo có gọn/đẹp/đủ đốt không; nâng tay = vật lên có đúng cảm giác
  không; đổi màu cam/xanh có đọc được không; buông nhẹ có rơi đúng chỗ
  không; mất tay có buông nhẹ không.
- GĐ2: kéo tay về 20 cm → vật tiến ~20 cm? Nhiễu chéo nâng/hạ ↔ ra/vào ở
  mức cm nào? Tay xoay cạnh có làm Z nhảy không? Hiệu chuẩn 0,5 s có dễ
  không?
- GĐ3: mở 2 tay → zoom có mượt không, tâm đúng không; tay trái có bị ngược
  không; máy yếu có bị cổng hiệu năng chặn đúng không.
- GĐ4: máy trường yếu nhất: inference/render FPS thật, độ trễ cảm nhận,
  ánh sáng lớp thật, tay học sinh nhiều cỡ tuổi, tay trái, tay thứ hai lọt
  khung.
- GĐ5: xoay/kéo rời có đúng guard không.

---

## 9. Phụ lục — file sẽ đổi theo phase (tóm tắt)

> **Ảnh chụp lúc thiết kế:** dòng "Không đổi…" cuối bảng đã lỗi thời sau
> V34/V35 — xem đính chính ngay trong dòng đó.

| Phase | File chính | Việc (tóm tắt — chi tiết trong doc từng vòng làm) |
|---|---|---|
| GĐ1 | `src/hand-tracking/handMath.ts` | Mapper mới `benchPointFromHand` (ảnh y → cao, cỡ tay → Z thô), `classifyFingerPose` (G2 vs G4), `estimateReleaseVelocity`, máy trạng thái ý định (pure); giữ `landmarkToBench` deprecated để tương thích |
| GĐ1 | `src/components/hand-tracking/HandCameraPanel.tsx` | Trạng thái hiệu chuẩn (chuẩn bị cho GĐ2), vận tốc tay, xác nhận buông 100 ms, grace 300 ms + tự buông, dispatch vị trí trực quan mỗi khung hình; mở rộng `HandEvent` (release + velocity, tracking-lost) |
| GĐ1 | `src/App.tsx` | `handGrabRef` + grab anchor (delta), nhánh release dùng vận tốc, nhánh tracking-lost = buông nhẹ; giữ nguyên đường verdict ống đong + `dropHeightM` |
| GĐ1 | `src/three-runtime/LabViewport3D.tsx` | Tay ảo 3D (xây từ landmark, gọn, đổi màu cam/xanh) + bóng đáp; nhận vị trí trực quan theo khung hình, tái dùng cơ chế kéo chuột (§B) |
| GĐ1 | `src/i18n/vi.ts`, `src/i18n/en.ts` | Key mới (hiệu chuẩn, mất dấu tay, chỉ nhận 1 tay); đồng bộ vi+en |
| GĐ2 | Như GĐ1 + `handMath.ts` | Công thức log đầy đủ + `calibrateDepthReference` + `shouldTrustDepth` (Vòng 26 §5 bước 1–2) |
| GĐ3 | `HandTrackingController.ts` + panel + App | `numHands: 2` có cổng hiệu năng; zoom camera (tâm vật đang chọn); G9 cầm 2 tay |
| GĐ4 | Controller + panel + HUD mới | Nấc degrade cuối, HUD đo, sửa vẽ overlay, đánh giá Worker |
| GĐ5 | Theo workflow | Xoay/kéo rời theo từng workflow + guard tương ứng |

**Không đổi trong toàn lộ trình tay (đính chính V37 — câu gốc "guard WF-01–WF-15" đã lỗi thời: guard WF-04 đổi ở V34, guard WF-05 đổi ở V35, ngoài phạm vi lộ trình tay):** guard WF-01–WF-03, WF-06–WF-15 (tính tới V36), solver khoa học, GUM,
trọng lực single-source (`environmentStore`, preset Earth/Moon/Mars),
`cylinderDropCheck.ts` (số dock giữ nguyên), `decideHandDegradation` (chỉ
thêm nấc, không đổi ngưỡng cũ), mouse/touch parity (mọi workflow làm được
đầy đủ không cần camera — yêu cầu bắt buộc, không phải fallback).
