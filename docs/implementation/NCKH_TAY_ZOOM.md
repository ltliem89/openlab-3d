# NCKH — Zoom 2 tay (G7): vì sao phóng to chết hoặc yếu trên tay thật

- Ngày: 2026-11-28. Người viết: nghiên cứu viên #4 — ZOOM 2 TAY.
- Phạm vi: chỉ đọc code/doc trong `~/workspace/openlab-3d-v250-run`, chỉ viết file này.
  Không sửa code/script/file cũ, không chạm V42 hay chuyên gia phân tích nguyên nhân gốc.
- Nền tảng (không viết lại): `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md`
  §4 (4 nguyên nhân gốc), `HAND_ROADMAP_IRONMAN.md` (§2.2 G7, §4.2 thắng 4, §6.7),
  `INTL_VONG46_TAY_T1.md`, biên bản Phiên 14 (`hoi-dong/PHIEN_14/05-dieu-hanh-quyet-dinh.md`
  §2.3, §3.4, §4 mục 1 — V48 sửa zoom, chẩn đoán cổng trước, hint spread-while-holding).
- Kết luận một dòng: **zoom 2 tay là chuỗi 5 cửa nối tiếp (cổng hiệu năng → tạo lại
  landmarker 2 tay → pose 'open' ×2 → chờ xác nhận 200 ms → kẹp ±3%/khung → viewport),
  và cửa đầu tiên (cổng 40 ms/5 s) có thể chưa từng mở trên máy user — khi đó mọi bàn
  về gain đều vô nghĩa; dù cổng đã mở, luật mất mát của tracker vẫn vứt bỏ toàn bộ
  phần span đổi trong 200 ms chờ xác nhận, nên cử chỉ mở tay nhanh cho ra đúng 0% zoom.**

## §0. Bản đồ chuỗi zoom — 5 cửa nối tiếp, cửa nào đóng thì zoom chết

```
MediaPipe detectForVideo (numHands = 1 lúc đầu)
  → [CỬA 1] TwoHandGate: trung vị inference < 40 ms liên tục 5 s, đủ 30 mẫu
      → onTwoHandsGate → panel applyTwoHands(true) → controller.setNumHands(2)
         (tạo lại landmarker; đang cầm thì hoãn qua pendingTwoHands)
  → [CỬA 2] panel: 2 tay cùng pose 'open' (classifyFingerPose, cả 5 ngón xòe)
      → span lm9–lm9 (spanBetweenLm9)
  → [CỬA 3] TwoHandZoomTracker: span đổi > 10% cùng chiều, giữ ≥ 200 ms → 'zooming'
  → [CỬA 4] đang zooming: factor = span_khung-này / span_khung-trước, kẹp 0,97–1,03,
      lastSpan = span thật (phần vượt kẹp bị vứt)
  → [CỬA 5] LabViewport3D handleHandZoom: bỏ qua 300 ms sau orbit chuột,
      kẹp tiếp [0,9, 1,1], dolly camera (1/factor, kẹp khoảng cách 0,28–11,5 m),
      camera goal damp λ=10 (≈ 100 ms)
  → Zoom = PHÓNG TO KHUNG NHÌN, KHÔNG scale vật (lộ trình §6.7).
```

Điểm khác biệt với cầm nắm 1 tay: cầm nắm chỉ cần 1 tay + 1 cửa pose; zoom cần
**2 tay được phép tồn tại** (cửa 1, thuộc về hiệu năng máy) rồi mới tới 2 cửa cử chỉ.
Vì vậy "không phóng to được bằng 2 tay" (test lần 1, bản V43) và "xoay + phóng to yếu"
(test lần 2, bản V46) có thể là **hai bệnh khác nhau**: cổng đóng (chết hẳn) hoặc
kẹp/luật mất mát (yếu). Phải chẩn đoán theo đúng thứ tự Phiên 14 đã phán (KT-14-S-14):
đo cổng trước, rồi mới bàn gain.

---

## §1. (a) Cổng 2 tay — phân tích chi tiết điều kiện mở

### 1.1 Điều kiện mở, đọc từ code thật

Hằng số — `src/hand-tracking/handMath.ts:1009–1013`:

```ts
HAND_TWO_HANDS_GATE_MEDIAN_MS = 40;    // trung vị inference GPU < 40 ms (chặt: đúng 40 cũng KHÔNG bật)
HAND_TWO_HANDS_GATE_WINDOW_MS = 5000;  // duy trì liên tục 5 s
HAND_TWO_HANDS_GATE_MIN_SAMPLES = HAND_DEGRADATION_WINDOW; // = 30 mẫu (handMath.ts:216)
```

Máy trạng thái — `TwoHandGate.update(medianMs, sampleCount, nowMs, degraded)`
(`handMath.ts:1026–1060`):

| Trường hợp | Kết quả |
|---|---|
| `degraded === true` (đã hạ cấp CPU) | TẮT ngay + đếm lại từ đầu (`enabled = false`, `belowSinceMs = null`) |
| Đã bật (`enabled`) | Giữ (latched) **bất kể median sau đó** — chỉ tắt khi hạ cấp CPU |
| Chưa đủ 30 mẫu, hoặc median NaN | Không bật |
| Median < 40 ms | Bắt đầu/tiếp tục đếm; đủ 5 s liên tục → bật |
| Median ≥ 40 ms **dù chỉ 1 lần đo** | `belowSinceMs = null` — **đếm lại 5 s từ đầu** |

Lưu ý quan trọng: "trung vị" ở đây là trung vị của **cửa sổ trượt 30 frame**
(`decideHandDegradation`, `handMath.ts:216–280`) — một khung chậm lẻ không lật được
trung vị, nhưng một đợt chậm kéo dài ~1 s (nửa cửa sổ) thì lật được, và mỗi lần lật
là đếm lại trọn 5 s. Trên máy bận rộn (ứng dụng nền, thermal throttle, tab khác),
đồng hồ 5 s có thể bị reset lặp đi lặp lại mà user không bao giờ thấy lý do.

Vòng lặp gọi cổng — `HandTrackingController.ts:179–227` (`start()` → `loop()`):
cổng được đánh giá **mỗi khung video mới, trước khi chạy inference**, tái dùng đúng
trung vị của `decideHandDegradation` (không đo kiểu mới, không thêm chi phí).
Chỉ báo khi trạng thái đổi (edge-triggered) qua `onTwoHandsGate`.

Bật 2 tay không miễn phí — `HandTrackingController.setNumHands(n)`
(`HandTrackingController.ts:322–355`):

- Đổi `numHands` = **đóng landmarker cũ + tạo lại landmarker mới**
  (`close()` + `createFromOptions` với `numHands: 2`). Trong lúc tạo lại,
  `landmarker = null`, `recreating = true`, vòng lặp không detect được khung nào.
- Tạo lại thất bại → về lại `numHands` cũ, trả `false`; panel giữ 1 tay
  (`HandCameraPanel.tsx:292–305`, `applyTwoHands`).
- **Chốt chặn thứ hai:** `setNumHands(2)` trả `false` ngay nếu máy đã hạ cấp
  (`degraded || ultraDegraded` — `HandTrackingController.ts:327`) — cổng GĐ3
  chặn ở tầng panel, đây là chặn ở tầng controller.
- Panel: đang cầm vật thì **hoãn** bật 2 tay tới lúc buông (`pendingTwoHands`,
  `HandCameraPanel.tsx:279–281`, `:316–318`, `:980–986`); ngược lại, **tắt** 2 tay
  thì áp dụng ngay cả khi đang cầm (không đối xứng — xem §4.1).

Tắt 2 tay khi hạ cấp — `degradeToCpu` (`HandTrackingController.ts:373–375`) và
`degradeToUltra` (`:420–422`): `numHands = 1` + `gate.reset()` + báo panel tắt
2 tay. Một chiều, không tự bật lại.

### 1.2 Xác suất mở trên laptop cấu hình thấp — không có số đo thì không có xác suất

**Thẳng thắn: không thể cho một con số % xác suất mở cổng, vì chưa có một số đo
trung vị inference nào trên máy user** (HUD `?perf=1` đã nhờ user đọc từ 28/11,
chưa có số — PT §6.1). Mọi đánh giá dưới đây là có điều kiện, theo ước lượng
hiệu năng trong lộ trình (`HAND_ROADMAP_IRONMAN.md` §1.2, §4.1):

| Máy (ước lượng lộ trình) | Trung vị inference | Cổng 40 ms/5 s |
|---|---|---|
| Laptop GPU delegate chạy tốt | ~10–30 ms/khung | **Mở gần như chắc chắn** (cần thêm 5 s ổn định liên tục) |
| Laptop GPU yếu / integrated, median 35–39 ms | Sát ngưỡng | Mở nhưng mong manh: một đợt chậm 1 s là đếm lại 5 s |
| Laptop median 40–50 ms | Vùng chết (xem 1.3) | **Không bao giờ mở** |
| Laptop rơi CPU 320×240 | ~30–80 ms/khung | Không mở; nếu đã mở thì hạ cấp tắt + đếm lại |
| Máy rất yếu (nấc cuối 240×180, 15 Hz) | > 150 ms | Không mở, không bàn |

Hai điểm làm xác suất thực tế **tệ hơn con số trung vị 1 tay**:

1. **Trung vị đo lúc 1 tay, chi phí trả lúc 2 tay.** Cổng đo median khi
   `numHands = 1`; bật 2 tay xong, inference nặng hơn (2 bộ landmark, tracking
   2 tay) nên median sau khi mở sẽ cao hơn median đã mở cổng. Nếu median 1 tay
   là 35 ms thì median 2 tay có thể là 45–55 ms — đủ để rơi vào nấc bỏ khung
   (> 50 ms, `handMath.ts:218`) và làm tốc độ zoom còn một nửa (xem §4.3),
   hoặc tệ hơn, vượt 100 ms bền → hạ cấp CPU → cổng reset → zoom chết
   **giữa chừng một cử chỉ**. Cổng latched (giữ sau khi bật) không bảo vệ
   khỏi chuyện này: nó chỉ không tự tắt theo median, nhưng hạ cấp CPU thì tắt.
2. **Đồng hồ 5 s đếm lại từ đầu sau mỗi lần median ≥ 40 ms.** Máy "trung bình
   38 ms nhưng hay giật" có thể không bao giờ có 5 s liên tục dưới 40 ms,
   dù trung vị dài hạn của nó là 38 ms. Ngưỡng là **liên tục**, không phải
   trung bình.

Hệ quả thực tế cho test lần 1 ("không phóng to được bằng 2 tay"): khớp hoàn toàn
với cổng đóng — không phải zoom yếu, mà là **tay thứ hai chưa từng tồn tại**
(`numHands` giữ 1, `lm9B` luôn null, tracker zoom không bao giờ được gọi).
Bằng chứng phân biệt duy nhất: dòng chân panel (`HandCameraPanel.tsx:1190`)
hiện `"Đã bật 2 tay — …"` hay `"Máy này chỉ dùng được 1 tay (hiệu năng chưa
đủ cho 2 tay)"` (`vi.ts:299–301`), kèm trung vị inference trên HUD `?perf=1`.
Nếu footer hiện "1 tay" trong lúc user xòe 2 tay → cổng đóng, dừng chẩn đoán
gain. (Lưu ý: footer là dòng chữ nhỏ trong panel camera, không phải toast —
user không nhìn panel thì không biết zoom bị khóa vì máy.)

### 1.3 Vùng chết 40–50 ms — máy "đủ tốt cho 1 tay" nhưng "không đủ cho 2 tay"

Ngưỡng bỏ khung là 50 ms (`HAND_DROP_FRAME_MEDIAN_MS`, `handMath.ts:218`):
median ≤ 50 ms thì 1 tay chạy đủ 30 fps, không bỏ khung nào. Ngưỡng cổng 2 tay
là 40 ms. Tức **máy có median 40–50 ms chạy 1 tay hoàn hảo nhưng bị cấm 2 tay
vĩnh viễn** — một vùng chết 10 ms không có lý do hiệu năng trực tiếp nào biện
minh (máy 45 ms chạy 2 tay ở 30 fps có thể vẫn ổn; rủi ro thật chỉ bắt đầu khi
median 2 tay vượt 50 ms và rơi vào bỏ khung). Đây là chỗ nới cổng rẻ nhất (xem 1.4).

### 1.4 Các phương án nới cổng + đánh đổi từng phương án

| # | Phương án | Đổi gì (code) | Được gì | Đánh đổi / rủi ro |
|---|---|---|---|---|
| P1 | **Giữ nguyên 40 ms / 5 s** | Không đổi | An toàn nhất cho máy yếu; không thêm code, không thêm chunk | Zoom tiếp tục chết trên mọi máy median 40–80 ms — đúng đối tượng user lo ("nhiều máy cấu hình thấp"). Không sửa được điểm (4) test lần 2 |
| P2 | **Hạ ngưỡng xuống < 60 ms** | `HAND_TWO_HANDS_GATE_MEDIAN_MS` 40 → 60 (`handMath.ts:1009`) | Mở cổng cho cả vùng chết 40–50 ms lẫn máy CPU nhẹ 50–60 ms; 1 hằng số, ~0 KB chunk | Median 2 tay sau khi mở có thể vượt 100 ms → hạ cấp CPU → cổng reset → zoom chết giữa chừng + landmarker tạo lại 2 lần (tốn, giật). Cần thêm chốt: nếu median 2 tay vượt 100 ms trong N giây thì tắt 2 tay êm (đã có sẵn qua hạ cấp, nhưng hạ cấp còn hạ cả độ phân giải — nặng tay hơn là chỉ tắt tay 2). Không giải quyết máy > 60 ms |
| P3 | **Rút cửa sổ 5 s → 2 s** | `HAND_TWO_HANDS_GATE_WINDOW_MS` 5000 → 2000 (`handMath.ts:1011`) | Máy "38 ms nhưng hay giật" mở được cổng; vẫn chặn bật vì vài khung nhanh thoáng qua | Bật vì may mắn 2 s rồi median 2 tay leo lên → xem rủi ro P2. Không giúp máy median ≥ 40 ms bền |
| P4 | **P2 + P3 kết hợp (< 60 ms trong 2 s)** | Cả hai hằng trên | Mở rộng nhất trong các phương án chỉ đổi hằng | Rủi ro cộng gộp của P2 + P3; cần đo lại D-3 (tốc độ zoom sau khi nới) + M6 (máy trường) vì máy yếu nay gánh 2 tay |
| P5 | **Chế độ "thử" 2 tay ở 320×240 (GPU)** | Đường mới: landmarker GPU + `applyConstraints` 320×240, cổng riêng (vd. < 60 ms), user bật tay bằng nút; tắt khi hạ cấp | Giảm tải inference mà **không** rơi xuống CPU (hiện 320×240 chỉ đi kèm CPU — `degradeToCpu`, `HandTrackingController.ts:373–402`); có thể mở cổng cho máy median 50–80 ms ở 640×480 | Code mới thật (không phải đổi hằng): cần đường tạo lại landmarker GPU+320×240, cổng riêng, UI bật/tắt, test khóa. Độ phân giải thấp → landmark nhiễu hơn → span jitter → zoom giật/false zoom (xem §3). Cần đo lại M4/M6 trên chế độ thử |
| P6 | **Toast + số đo khi cổng đóng** (không nới cổng) | Panel: khi camera bật 30 s mà cổng chưa mở, hiện 1 toast "Máy chưa đủ nhanh cho 2 tay (trung vị … ms) — vẫn dùng được 1 tay" + footer đã có | User **biết** vì sao zoom không chạy, thay vì tưởng tay mình sai; không tốn hiệu năng, không rủi ro máy yếu; đo được: số toast = số máy không mở cổng | Không sửa được zoom — chỉ sửa được sự im lặng. Toast phải chống spam (1 lần/phiên, cùng họ V45) và không hiện với học sinh đang làm bài (chỉ khi user chủ động xòe 2 tay mà cổng đóng? — cần quyết ở V48, tránh toast vô cớ) |
| P7 | **Cổng thích ứng: mở 2 tay, đo lại, tự rút** | Sau khi mở, theo dõi median 2 tay 5 s; nếu > 100 ms thì tắt 2 tay + toast, nếu 50–100 ms thì giữ nhưng báo "zoom có thể chậm" | Vừa mở rộng (như P2) vừa có lưới an toàn riêng cho 2 tay, không đợi hạ cấp CPU toàn cục | Phức tạp nhất: thêm máy trạng thái + ngưỡng + test; tắt 2 tay giữa chừng vẫn làm gián đoạn user (nhưng có báo rõ, hơn là chết im) |

**Khuyến nghị của nghiên cứu viên (để V48 quyết, không tự quyết): P6 làm trước
cùng mọi phương án (rẻ, không rủi ro, cho số đo thật); nới cổng theo P2 (60 ms)
chỉ sau khi có số trung vị thật từ `?perf=1` — nếu median máy user là 41–59 ms
thì P2 sửa đúng bệnh, nếu median ≥ 80 ms thì P2 vô ích và phải sang P5.**
Không nới cổng mù khi chưa có số đo — đúng thứ tự Phiên 14 §4 mục 1.

---

## §2. (b) Luật mất mát của zoom — kẹp ±3%/khung + `lastSpan = span` thật

### 2.1 Cơ chế, đọc từ code thật

`TwoHandZoomTracker` (`handMath.ts:1105–1170`):

- `idle → intent`: thấy 2 tay cùng mở → ghi `spanAtIntent = span`,
  `intentSinceMs = nowMs`.
- `intent`: span đổi > 10% cùng chiều (`HAND_ZOOM_SPAN_CHANGE = 0.1`,
  `handMath.ts:1066`) giữ liên tục ≥ 200 ms (`HAND_ZOOM_CONFIRM_MS = 200`,
  `:1068`) → `zooming`. **Trong suốt 200 ms này, `factor` trả về luôn là 1
  (không zoom), nhưng `lastSpan` vẫn cập nhật theo span thật mỗi khung.**
- Vào `zooming`: khung đầu tiên trả `factor = 1` (không zoom), `lastSpan`
  đã bằng span hiện tại.
- Đang `zooming`: `factor = clamp(span / lastSpan, 0.97, 1.03)` rồi
  **`lastSpan = span`** (span thật, không phải span đã kẹp).

Hệ quả: **mọi phần span đổi trong giai đoạn chờ xác nhận (intent) bị vứt bỏ
vĩnh viễn, và mọi phần span đổi vượt 3%/khung trong lúc zooming cũng bị vứt
bỏ vĩnh viễn** — không có biến nào nhớ "còn nợ bao nhiêu zoom chưa áp".
Comment trong code tự nhận: kẹp ±3%/khung "≈ 2,4×/s ở 30 fps, đã đủ nhanh"
(`handMath.ts:1070–1071`) — con số 2,4×/s chỉ đúng khi user mở tay **đều tay
3%/khung trong cả giây**; cử chỉ nhanh thực tế không mở đều như vậy.

### 2.2 Ví dụ số — tính đúng, không ước lượng

Quy ước: span bắt đầu 0,30 (2 lòng bàn tay cách nhau 0,30 đơn vị chuẩn hoá ảnh
— cùng bậc fixture `verify-vong27-hand-two.ts`, span 0,2–0,3). Tốc độ tối đa
lý thuyết: 1,03^30 ≈ **2,43×/s** ở 30 fps; 1,03^15 ≈ **1,56×/s** ở 15 fps
(nấc bỏ khung / nấc cuối — xem §4.3).

| Ví dụ | Diễn biến tay thật | Zoom giữ được | Zoom mất | Giải thích |
|---|---|---|---|---|
| A — mở nhanh 1 nhịp | Span 0,30 → 0,36 (**+20% trong 0,2 s**), rồi giữ yên | **1,00× (giữ 0%, mất toàn bộ 20%)** | 20 điểm % | Toàn bộ 20% đổi xảy ra trong 200 ms chờ xác nhận; lúc vào `zooming`, `lastSpan` đã = 0,36 và factor khung đầu = 1. Tay giữ yên sau đó → factor = 1 mãi. User thấy **không có gì xảy ra** dù đã mở tay đúng |
| B — mở 20% trong 0,2 s, nhưng **đã đang zooming** (nhịp mở thứ hai, hoặc mở chậm rồi nhanh dần) | 6 khung @30 fps, mỗi khung span +3,1% | **1,194× (giữ 19,4/20 điểm)** | 0,6 điểm (mất tương đối 0,5%) | Mỗi khung bị kẹp 3,1% → 3,0%: 1,03^6 = 1,1941 vs mục tiêu 1,20 |
| C — mở 20% trong 0,1 s, đã đang zooming | 3 khung, mỗi khung span +6,3% | **1,093×** | Mất tương đối **9,8%** (1,20/1,0927) | 1,03^3 = 1,0927 |
| D — mở mạnh 40% trong 0,2 s, đã đang zooming | 6 khung, mỗi khung span +5,8% | **1,194×** | Mất tương đối **17,3%** (1,40/1,1941) — mất 20,6 điểm % | Kẹp 3%/khung là trần cứng: dù tay mở bao nhiêu trong 6 khung đó, zoom cũng chỉ được 1,194× |
| E — thu nhỏ (đổi hướng lần đầu) | Span giảm lần đầu từ lúc `idle` | Mất thêm **1 nhịp đếm lại** (xem 2.3) | — | `intentDir` khởi tạo = 1 (mở ra); thu nhỏ lần đầu bị coi là "đổi hướng" → đếm lại từ span mới |

**Kết luận số học: tổn thất lớn nhất không phải kẹp ±3%/khung (ví dụ B chỉ mất
0,5%), mà là 200 ms chờ xác nhận (ví dụ A mất 100%).** Mọi cử chỉ mở tay
nhanh-một-nhịp — đúng kiểu user làm khi test ("xòe hết rồi mở rộng ra") —
rơi trọn vào ví dụ A. Đây là lý do "phóng to yếu" ngay cả khi cổng đã mở:
user mở tay, không thấy gì, mở thêm nữa (đã qua intent, giờ mới zoom nhưng
span đã gần hết biên tay), rồi kết luận zoom yếu.

### 2.3 Hai chi tiết mất mát phụ (ít gặp hơn nhưng có thật)

1. **Thu nhỏ bị phạt 1 nhịp đếm lại.** `intentDir` khởi tạo bằng 1
   (`handMath.ts`, trường của `TwoHandZoomTracker`), nhưng lúc `idle → intent`
   code không đặt `intentDir` theo hướng span đầu tiên — chỉ khi span đã đổi
   > 10% mới so hướng. Nên nhịp thu nhỏ đầu tiên sau `idle`: hướng −1 ≠ 1 →
   "đổi hướng giữa chừng → đếm lại từ span hiện tại, hướng mới" — đồng hồ
   200 ms chạy lại từ đầu và `spanAtIntent` bị đặt lại. Mở ra thì không bị
   (hướng mặc định đã là +1). **Zoom ra và zoom vào không đối xứng.**
2. **Span về gần mức bắt đầu → đếm lại.** `|ratio − 1| ≤ 10%` thì
   `intentSinceMs = nowMs` (đếm lại). Tay run / mở không dứt khoát quanh
   ngưỡng 10% sẽ reset đồng hồ nhiều lần — user mở tay chậm, ngập ngừng thì
   không bao giờ đủ 200 ms liên tục.

### 2.4 So sánh hai phương án sửa luật mất mát

| Phương án | Cơ chế | Ví dụ A (+20%/0,2 s) | Ví dụ D (+40%/0,2 s) | Ưu điểm | Nhược điểm / rủi ro |
|---|---|---|---|---|---|
| **X — Tích lũy phần thừa (carryover)** | Thêm biến `spanDebt` (tỉ lệ span chưa áp). Mỗi khung: `raw = span/lastSpan`, áp `clamp(raw × debt, 0,97, 1,03)`, phần thừa cộng vào `debt`; `lastSpan = span` như cũ. Khi tay dừng, xả dần 3%/khung cho tới khi `debt ≈ 1` | Giữ đủ 1,20× sau ~7 khung (6 khung zoom + 1 khung xả nốt 0,6%) | Giữ đủ 1,40× sau ~12 khung (6 khung zoom 1,194× + ~6 khung xả nốt 17%) | Không mất cử chỉ nào; vẫn mượt (không nhảy nấc); kẹp 3%/khung vẫn chặn giật | **Zoom tiếp tục chạy sau khi tay đã dừng** (D: +0,2 s "quán tính zoom") — user có thể thấy khung hình tự phóng to thêm sau khi tay đứng yên, cảm giác mất kiểm soát. Cần: trần nợ (vd. tối đa 15–20% — nợ vượt trần thì xóa), hủy nợ khi đổi hướng / 1 tay rời / đang cầm. Code + test nhiều hơn tăng kẹp |
| **Y — Tăng kẹp lên ±6%/khung khi span đổi nhanh** | `factor = clamp(span/lastSpan, 0,94, 1,06)` khi `\|span/lastSpan − 1\|` lớn (hoặc luôn luôn 6%) | Vẫn **1,00×** — không sửa ví dụ A! (tổn thất A nằm ở 200 ms intent, không phải ở kẹp) | Giữ 1,06^6 = **1,419×** (mất tương đối 0,75% thay vì 17,3%) | Đơn giản (1–2 hằng số); sửa tốt ví dụ C/D; tốc độ tối đa 1,06^30 ≈ 5,74×/s | Không sửa bệnh chính (A). Nhiễu span (landmark jitter, tay run) nay được khuếch đại gấp đôi mỗi khung → zoom giật/false zoom khi tay đứng yên; cần thêm vùng chết span (vd. \|đổi\| < 1–2%/khung thì factor = 1) để bù. 5,74×/s là quá nhanh — user mở tay hơi mạnh là vọt qua mục tiêu, khó dừng đúng mức |

**Kết luận: X và Y sửa hai bệnh khác nhau — X sửa mất mát do intent + kẹp,
Y chỉ sửa mất mát do kẹp.** Riêng ví dụ A (bệnh chính trên tay thật) thì
**chỉ X sửa được** (hoặc rút ngắn/bỏ 200 ms chờ xác nhận — xem §3.4).
Khuyến nghị: làm X với trần nợ + hủy nợ khi đổi hướng, kèm vùng chết nhỏ
chống jitter; chỉ tăng kẹp lên 6% nếu sau khi có X mà đo M4 vẫn thấy cử chỉ
rất nhanh bị cắt ngọn. Không làm Y một mình rồi tuyên bố "đã sửa zoom nhanh".

---

## §3. (c) Cửa vào zoom — 2 tay cùng pose 'open' + span đổi > 10% cùng chiều ≥ 200 ms

### 3.1 Cửa pose 'open' — cùng họ lỗi với cửa pose 'pinch' (PT §1.3)

`classifyFingerPose` (`handMath.ts:449–467`):

```ts
extended(tip, mcp) = dist(tip, mcp) > 0,5 × handSize   // ngón duỗi nếu dài > nửa cỡ tay
thumbExt = dist(4, 9) > 0,6 × handSize
'open' ⇔ indexExt && middleExt && ringExt && pinkyExt && thumbExt  // CẢ 5 NGÓN
```

Tay xòe thật có đủ 5 ngón thẳng không? **Thường là không đủ, vì 3 lý do:**

1. **Ngón út + ngón áp út hay cuộn khi xòe rộng.** Khi user xòe hết cỡ để
   phóng to, gân tay kéo ngón út/áp út cong vào — `|20−17|` hoặc `|16−13|`
   dễ rơi xuống dưới 0,5 × handSize → pose = `'other'`, không phải `'open'`.
   Panel chỉ gọi `zoom.update(span, poseA === 'open' && poseB === 'open')`
   (`HandCameraPanel.tsx:711`) — **một ngón của một tay không thẳng là cả
   tracker về `idle`, `lastSpan = 0`, đồng hồ 200 ms mất trắng.** Không có
   trạng thái "gần mở" hay grace nào ở đây (khác với pinch có hysteresis
   0,30/0,45 và giữ 150 ms).
2. **Ngón cái.** `thumbExt` đo `|4−9| > 0,6 × handSize` — ngón cái xòe ngang
   thì đạt, nhưng ngón cái hay khép vào lòng bàn tay khi 2 tay mở rộng
   (đặc biệt khi tay xoay nghiêng). Ngón cái là ngón hay rớt nhất trong 5
   ngón vì nó không cùng mặt phẳng với 4 ngón kia.
3. **Tay xoay / nghiêng.** Ngưỡng `extended` đo khoảng cách Euclid 2D trong
   ảnh (`x, y` chuẩn hoá) — tay xoay cạnh thì các đốt ngón "ngắn lại" trong
   ảnh dù ngoài đời vẫn duỗi. Cùng họ với vấn đề đóng băng Z khi lòng bàn
   tay xoay cạnh (PT §1.2). User xòe 2 tay rồi mở rộng: 2 tay càng mở rộng
   càng nghiêng ra ngoài → càng dễ rớt pose.

Bằng chứng gián tiếp từ code: fixture tay tổng hợp trong
`scripts/verify-vong27-hand-two.ts:85–125` (`mkHand('open')`) đặt các đầu
ngón ở vị trí lý tưởng (ngón giữa `cy − 0,16`, ngón út `cy − 0,12`, ngón cái
`cx − 0,19`) — tay thật không bao giờ thẳng đều như vậy. Script V27 kiểm
tracker với `bothOpen = true` truyền thẳng vào `update()` — **không có check
nào qua `classifyFingerPose` với landmark xòe-thật** (cùng kiểu mù như script
V46 với pose pinch — PT §1.4). Vì vậy "2 tay mở → intent" trong script không
chứng minh được "2 tay xòe thật → intent".

### 3.2 Cửa span — phần này lành mạnh hơn cửa pose

- `spanBetweenLm9` (`handMath.ts:1073–1076`): khoảng cách **2 lòng bàn tay
  (landmark 9–9)**, không phải khoảng cách đầu ngón tay. Đây là lựa chọn đúng:
  span lòng bàn tay ít nhạy với việc ngón xòe/cuộn hơn span đầu ngón, và ít
  nhạy với tay xoay hơn. Span đổi vì 2 tay **di chuyển ra xa nhau**, không vì
  ngón duỗi thêm — nên cửa span và cửa pose đo hai thứ khác nhau, ít chồng chéo.
- Ngưỡng > 10% (`HAND_ZOOM_SPAN_CHANGE = 0.1`) + giữ hướng ≥ 200 ms là hợp lý
  để chống nhiễu: span jitter của MediaPipe ở tay đứng yên thường < 2–3%,
  nên 10% không quá thấp. Vấn đề không nằm ở 10% mà ở chỗ **200 ms này ăn
  mất toàn bộ span đổi trong lúc chờ** (xem §2.2 ví dụ A) và ở chỗ đổi hướng /
  về gần mức bắt đầu thì đếm lại (§2.3).
- Span khởi đầu không chuẩn hoá theo cỡ tay: 10% của span 0,20 (tay để gần
  nhau) chỉ là 0,02 đơn vị ảnh — dễ vượt do nhiễu hơn 10% của span 0,40.
  User bắt đầu với 2 tay sát nhau thì cửa vào nhạy hơn (cả nghĩa tốt lẫn
  nghĩa false positive). V48 nên cân nhắc ngưỡng tuyệt đối tối thiểu
  (vd. span đổi ≥ 0,02 đơn vị ảnh) kèm ngưỡng tương đối 10%.

### 3.3 Phương án nới cửa pose 'open' (cho V48)

| # | Phương án | Đánh đổi |
|---|---|---|
| Q1 | Giữ nguyên 'open' = cả 5 ngón | An toàn, không false zoom; nhưng tay thật xòe hay rớt 1 ngón → zoom không vào được, đúng bệnh test lần 1 |
| Q2 | 'open' nới: **4/5 ngón duỗi** (cho phép 1 ngón — thường là út hoặc cái — không đạt) | Mở được cho tay thật xòe; rủi ro: tay "gần mở" (vd. đang cầm hờ, 4 ngón duỗi + cái cuộn) có thể lọt vào zoom — nhưng zoom chỉ chạy khi span đổi > 10% cùng chiều 200 ms, nên false zoom vẫn cần thêm cử chỉ mở tay thật, rủi ro thấp |
| Q3 | Pose riêng cho zoom: chỉ cần **4 ngón (trừ cái) duỗi**, bỏ kiểm ngón cái | Ngón cái là ngón hay rớt nhất (§3.1 mục 2); bỏ nó là sửa đúng chỗ đau. Rủi ro thấp như Q2 vì còn cửa span |
| Q4 | Grace cho pose: 1–2 khung rớt pose thì giữ `intent`/`zooming` (không về `idle` ngay) | Chống nhấp nháy pose do nhiễu 1 khung; không nới ngưỡng, chỉ chống rớt thoáng qua. Rẻ, nên làm kèm Q2/Q3 |
| Q5 | Dùng riêng tỉ lệ xòe (vd. trung bình `\|tip−MCP\|/handSize` của 4 ngón > 0,45) thay vì pose rời rạc | Mịn hơn, ít rớt biên; nhưng là máy đo mới, cần test + hiệu chuẩn ngưỡng, tốn 1 vòng |

**Khuyến nghị: Q2 (4/5 ngón) + Q4 (grace 2 khung) — rẻ, sửa đúng chỗ đau,
rủi ro false zoom thấp vì cửa span vẫn đứng sau.** Q3 là phương án dự phòng
nếu đo M4 thấy ngón cái là ngón rớt nhiều nhất. Không nới cửa pose mà không
đo M4 trước: cần biết ngón nào rớt thì mới nới đúng ngón đó.

### 3.4 Có nên rút 200 ms chờ xác nhận?

200 ms là luật chống zoom nhầm (lộ trình §2.3: "không commit ngay ở khung đầu
thấy tín hiệu"). Nhưng vì tracker vứt bỏ span đổi trong 200 ms đó, 200 ms này
đắt gấp đôi: vừa trễ, vừa mất zoom. Hai cách giảm giá mà không bỏ luật:

- **Giữ 200 ms nhưng tích lũy span (carryover X, §2.4):** zoom bắt đầu muộn
  200 ms nhưng không mất phần đã mở — user thấy zoom "đuổi theo" tay sau
  0,2 s thay vì "không có gì xảy ra".
- **Rút xuống 100 ms:** giảm một nửa phần span bị ăn (ví dụ A: mở 20% trong
  0,2 s thì 100 ms đầu ≈ 10% bị ăn, còn 10% được zoom). Rủi ro false zoom
  tăng nhẹ; bù bằng ngưỡng span 10% giữ nguyên.
- **Không bỏ hẳn 200 ms:** span nhiễu 1–2 khung có thể vượt 10% thoáng qua
  (tay vào khung, tay đổi tư thế) → zoom giật không mời.

---

## §4. (d) Tương tác với các luật khác

### 4.1 G7 — chỉ zoom khi không cầm gì + hint spread-while-holding (chưa có)

- Panel (`HandCameraPanel.tsx:705–708`): `if (st.holding) { st.zoom.reset();
  st.zooming = false; }` — **mỗi khung đang cầm là tracker bị reset**,
  đồng hồ intent không tích lũy được gì trong lúc cầm. User phải buông vật,
  rồi xòe 2 tay, rồi chờ thêm 200 ms nữa mới zoom.
- **Không có hint nào khi spread-while-holding.** Grep toàn `src/` không có
  chuỗi hint "đang cầm vật nên chưa phóng to được"; thiết kế xoay khung nhìn
  (`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md:477`) xác nhận: "im lặng như
  zoom-while-holding trước V48; nếu V48 đã có hint spread-while-holding thì
  không thêm hint mới ở đây". Phiên 14 §2.2/§4 (CM-14-S-5) đã giao cho V48:
  thêm 1 hint "một lần mỗi lần thử" khi spread-while-holding
  ("Đang cầm vật nên chưa phóng to được — buông vật ra rồi xòe 2 tay để
  phóng to"), cùng cơ chế chống spam như V45; **không đổi luật G7**.
  Đây là lỗi im lặng cùng họ với lỗi chặn xoay im lặng mà V45 đã sửa —
  user xòe 2 tay trong lúc cầm sẽ tưởng tay hỏng.
- `pendingTwoHands` (§1.1): cổng bật trong lúc cầm thì hoãn bật 2 tay tới
  lúc buông — nhưng nếu user cầm lâu / cầm lại ngay sau khi buông (< 300 ms
  re-grab), 2 tay có thể không bao giờ được bật trong cả phiên làm bài.
  Ngược lại, cổng tắt thì ép về 1 tay ngay cả khi đang cầm (không hoãn).
- Trạng thái hiển thị: `layout.handZooming` ("Đang phóng to/thu nhỏ khung
  nhìn…", `vi.ts:302`) chỉ hiện khi đang zooming; lúc đang cầm + xòe 2 tay
  thì status hiện `handHolding`, không gợi ý gì về zoom.

### 4.2 Bỏ qua 300 ms sau orbit chuột

`handleHandZoom` (`LabViewport3D.tsx:10271–10304`): `if (performance.now() -
lastManualOrbitMsRef.current < 300) return;` — `lastManualOrbitMsRef` được
đặt ở sự kiện `orbit 'start'` (kéo chuột) và `wheel` (lăn chuột)
(`LabViewport3D.tsx:4840–4860`). Mỗi lần user chạm chuột vào camera là
**~9 khung zoom (@30 fps) bị vứt**, chồng lên 200 ms intent (§2.2): user vừa
chỉnh camera bằng chuột rồi xòe tay ngay thì tổng thời gian chết trước khi
zoom bắt đầu là 300 ms (bỏ qua) + 200 ms (intent) = **0,5 s**, chưa kể damp
λ=10 (§4.4). Luật này đúng mục đích (không để tay giật lại camera user vừa
chỉnh) nhưng cần biết nó tồn tại khi đo M4: đo mà không cấm user chạm chuột
trước mỗi lần thử thì số đo lẫn cả 300 ms này.

### 4.3 Nấc bỏ khung 15 Hz làm tốc độ zoom tối đa còn một nửa

- Median > 50 ms → bỏ khung xen kẽ (`HAND_DROP_FRAME_MEDIAN_MS`,
  `handMath.ts:218`; `HandTrackingController.ts` vòng `loop()`): inference
  còn 15 Hz → tracker zoom cập nhật 15 lần/s → tốc độ zoom tối đa
  1,03^15 ≈ **1,56×/s** thay vì 2,43×/s. Nấc cuối 240×180 cũng giới hạn
  inference 15 Hz (`HAND_ULTRA_INFERENCE_INTERVAL_MS = 66`,
  `handMath.ts:1327`) — cùng một nửa.
- Tệ hơn: ở 15 Hz, một cử chỉ mở 20% trong 0,2 s chỉ còn 3 khung để đo
  (thay vì 6) — mỗi khung span đổi ~6,3% → kẹp cắt mạnh hơn (ví dụ C:
  giữ 1,093× thay vì 1,194×). **Máy yếu bị phạt kép: vừa ít khung, vừa
  kẹp cắt nhiều hơn trên mỗi khung.**
- Chú ý: cổng 2 tay đo median lúc 1 tay; sau khi bật 2 tay, median tăng có
  thể đẩy máy từ 30 fps xuống 15 fps đúng lúc user cần zoom nhất (§1.2).

### 4.4 Camera goal damp λ=10 — trễ cảm nhận thêm ~100–300 ms

`LabViewport3D.tsx:4912–4955`: mỗi khung, `camera.position` và `orbit.target`
được `THREE.MathUtils.damp(..., 10, dt)` về goal — hằng số thời gian
1/10 = **0,1 s**; đạt 63% sau 0,1 s, 95% sau ~0,3 s. Trong lúc zooming, goal
bị đặt lại mỗi khung nên camera **luôn tụt lại sau goal** một khoảng tỉ lệ
với tốc độ zoom; khi tay dừng, camera còn trôi thêm ~0,3 s mới dừng hẳn.
Đây là trễ "mượt mà có chủ ý", khác với mất mát §2 (phần zoom bị vứt thì
không bao giờ tới). Kẹp viewport `[0,9, 1,1]` (`LabViewport3D.tsx:10285`)
**không bao giờ siết** vì factor tracker đã kẹp trong [0,97, 1,03] — kẹp này
là chết (dead code trên thực tế), chỉ có ý nghĩa nếu tracker sau này nới
kẹp lên 6% thì viewport vẫn chặn ở 10%/khung.
- Giới hạn dolly: khoảng cách camera kẹp [0,28, 11,5] m
  (`dollyCameraOffset`, `LabViewport3D.tsx:506–520`); khoảng cách mặc định
  preset ~0,92 m (`distanceM: 0,92`, `:3122`) → zoom vào tối đa ~3,29×
  từ mặc định rồi chạm trần 0,28 m im lặng (không báo). Zoom ra thì trần
  11,5 m praktisch không chạm tới.
- Tâm zoom: vật đang chọn thì tâm = vật đó, không thì điểm giữa 2 tay
  (`handleHandZoom`, `:10287–10297`) — và `orbit.target` bị dời về tâm đó
  vĩnh viễn sau khi zoom (không trả về tâm cũ). Zoom nhiều lần quanh các
  vật khác nhau sẽ làm tâm nhìn "trôi" theo vật chọn cuối cùng.
- Tương tác với xoay khung nhìn (V49, thiết kế đã có): bảng phân xử 9 hàng
  (`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` §3.5) — zoom và viewport-rotate
  cùng dùng 2 tay mở; nếu cả hai confirm cùng khung thì **zoom thắng**;
  trong lúc một cử chỉ đang chạy thì cử chỉ kia bị khóa. V48 không được
  đổi luật này, chỉ cần không phá nó (đặc biệt: carryover X mà xả nợ sau
  khi tay đã chuyển sang cử chỉ xoay sẽ làm 2 cử chỉ tranh nhau).

### 4.5 Xoay vật 2 tay dùng chung cổng — chết cùng zoom

`TwoHandRotateTracker` cũng chỉ chạy khi `st.twoHandsOn`
(`HandCameraPanel.tsx:746`, `bothPinching && st.twoHandsOn`). Cổng đóng thì
**cả zoom lẫn xoay vật 2 tay cùng chết** — đúng triệu chứng test lần 2
("xoay và phóng to yếu"). Không được chẩn đoán zoom và xoay như hai bệnh
riêng khi chúng chung một cổng.

---

## §5. Đề xuất hướng sửa cho V48 — theo thứ tự (đo cổng trước rồi mới bàn gain)

Thứ tự bắt buộc (Phiên 14 §4 mục 1, KT-14-S-14): **(1) đo → (2) quyết nới cổng
→ (3) sửa luật mất mát → (4) nới cửa pose → (5) hint → (6) test khóa M4 +
cam kết zoom-không-đổi-kích-thước-vật.** Không đảo bước 1 và 3.

### Bước 1 — Đo cổng trước (user/parent làm, trước hoặc song song V42)

Mở app với `?perf=1`, bật camera, ngồi tư thế bình thường, đọc 4 số
(PT §6.1; snapshot `HandPerfSnapshot`, `src/hand-tracking/handPerf.ts`):

1. **Trung vị inference (ms)** — quyết P1/P2/P5 ở §1.4.
2. **Delegate (GPU/CPU) + độ phân giải** (640×480 / 320×240 / 240×180).
3. **Dòng chân panel khi giơ 2 tay:** hiện "Đã bật 2 tay" hay "Máy này chỉ
   dùng được 1 tay"? (Nếu "1 tay" → cổng đóng, xác nhận §1 — dừng bàn gain.)
4. **`latencyMs` tay→vật** (đối chiếu ngân sách trễ; không phải số zoom
   nhưng cho biết máy có đang ở nấc 15 Hz không).

**Cây quyết định từ số đo:**

- Median < 40 ms + footer "2 tay" → cổng mở. Sang bước 3 (bệnh là luật mất
  mát + cửa pose, không phải cổng).
- Median 40–60 ms + footer "1 tay" → nới cổng P2 (60 ms) là sửa đúng bệnh.
- Median ≥ 60 ms bền, hoặc delegate CPU → P2 vô ích; cân nhắc P5 (chế độ
  thử 320×240 GPU) hoặc chấp nhận 1 tay + P6 (toast báo rõ).
- Median < 40 ms nhưng footer vẫn "1 tay" → cổng có lỗi khác (vd. `setNumHands`
  tạo lại thất bại) — báo parent, không nới ngưỡng.

### Bước 2 — Nới cổng (nếu số đo chỉ ra cổng đóng)

- P6 (toast khi cổng đóng + median trong toast) làm cùng mọi phương án.
- P2 (60 ms) nếu median máy user 40–60 ms; giữ cửa sổ 5 s (đừng rút xuống
  2 s cùng lúc — đổi 1 biến một lần để đo M4 quy được công cho đúng biến).
- Không làm P5 trong V48 trừ khi số đo chỉ rõ median ≥ 60 ms bền (P5 là
  vòng riêng về khối lượng).

### Bước 3 — Sửa luật mất mát (bệnh chính khi cổng đã mở)

1. **Carryover X (§2.4):** thêm `spanDebt`, trần nợ 15–20%, hủy nợ khi đổi
   hướng / 1 tay rời / bắt đầu cầm. Đây là sửa #1 của V48.
2. **Sửa bất đối xứng thu nhỏ (§2.3 mục 1):** đặt `intentDir` theo hướng span
   đầu tiên lúc `idle → intent` (1 dòng) — thu nhỏ không còn bị phạt 1 nhịp.
3. **Không tăng kẹp lên 6% trong V48** trừ khi M4 sau carryover vẫn thấy cử
   chỉ rất nhanh bị cắt ngọn (xem §2.4: Y không sửa ví dụ A).
4. **Giữ 200 ms chờ xác nhận** (đừng bỏ); carryover đã bù phần span bị ăn.

### Bước 4 — Nới cửa pose 'open' (Q2 + Q4, §3.3)

- 'open' = 4/5 ngón duỗi (cho phép 1 ngón rớt); grace 2 khung khi pose rớt
  thoáng qua (giữ `intent`/`zooming`, không về `idle` ngay).
- Ghi rõ trong doc V48: ngón nào được phép rớt (đề xuất: út hoặc cái) và
  vì sao — sau khi đo M4 biết ngón nào rớt nhiều nhất thì chỉnh lại nếu cần.

### Bước 5 — Hint spread-while-holding (CM-14-S-5, Phiên 14 §2.2/§4)

- 1 hint "một lần mỗi lần thử" khi user xòe 2 tay trong lúc đang cầm vật
  ("Đang cầm vật nên chưa phóng to được — buông vật ra rồi xòe 2 tay để
  phóng to"), cùng cơ chế chống spam như V45; không đổi luật G7.
- Panel đã có sẵn status `handZooming`; hint mới là toast qua kênh
  `openlab:toast` như V45, không thêm kênh mới.

### Bước 6 — Test khóa M4 + cam kết "zoom không đổi kích thước thật của vật"

**M4 — giao thức đo tay thật (10 lần thử, Phiên 14 §6.2 + PT §6.3):**

- Chuẩn bị: ghi máy (tên/CPU/RAM), ánh sáng, khoảng cách ngồi, tay trái/phải,
  median inference + delegate + footer "2 TAY" on/off **trước mỗi đợt 10 lần**
  (cổng có thể đổi giữa chừng — xem §1.2).
- Mỗi lần thử: 2 tay xòe hết, mở rộng ra trong ~0,5 s, giữ yên 1 s, ghi:
  (i) khung hình có phóng to rõ không (có/không); (ii) span tay lúc bắt đầu /
  kết thúc (ước lượng bằng khoảng cách 2 lòng bàn tay trong khung hình, hoặc
  đọc từ log nếu V48 thêm log span); (iii) tay có bị rớt pose không (1 tay
  hiện không còn "mở" — xem status panel); (iv) có chạm chuột trong 300 ms
  trước đó không (loại lần thử đó ra khỏi đếm nếu có — §4.2).
- Chỉ tiêu đạt (đề xuất cho V48 chốt): **≥ 8/10 lần kích hoạt zoom thấy rõ**,
  và **không có lần nào "mở tay nhanh 1 nhịp mà zoom = 0"** (bệnh ví dụ A
  phải biến mất — đây là chỉ tiêu riêng cho carryover, không gộp chung với
  tỉ lệ kích hoạt).
- Đo thêm: thời gian từ lúc bắt đầu mở tay tới lúc thấy khung hình động
  (kỳ vọng ≥ 200 ms intent + ~100 ms damp ≈ 0,3 s — nếu nhanh hơn thì
  intent đã bị bỏ, nếu chậm hơn nhiều thì cổng/khung đang kẹt ở đâu đó).
- Lặp lại M4 trên 1 máy trường thật (M6) sau khi máy user đạt — không tuyên
  bố đạt chỉ bằng máy user.

**Cam kết "zoom không đổi kích thước thật của vật" — đo bằng solver/guard
trước–sau (Phiên 14 §4 mục 1, CM §4.3):**

- Zoom chỉ đổi `camera.position` + `orbit.target` (dolly); **không đổi
  `transform.positionM` / rotation / scale của bất kỳ instance nào** và
  không đổi state solver. Test khóa trong script V48 phải assert cả hai:
  1. **Mức instance:** ghi `transform` (vị trí + góc + tỉ lệ) của vật đang
     chọn + 1 vật khác trên bàn trước khi zoom; chạy tracker zoom qua 2×
     phóng to rồi thu nhỏ về mức cũ; assert transform **bằng nhau tuyệt đối**
     trước–sau (không chỉ "bằng mắt").
  2. **Mức solver/guard:** ghi 1 số đo solver đang hiển thị trước khi zoom
     (vd. số đo mạch WF-05 / thể tích ống đong WF-04 — chọn 1 workflow đang
     mở, lấy đúng số guard/solver đang dùng để chấm) + verdict guard của
     bước hiện tại; zoom 2× rồi assert **số đo + verdict không đổi**.
     (Hiện chưa có test nào làm việc này: `verify-vong27-hand-two.ts`
     chỉ assert tracker thuần + chuỗi tĩnh, không assert solver/guard.)
- Nếu test (2) fail thì zoom đã chạm nhầm vào state vật/solver — dừng V48,
  báo parent, không "sửa cho có" bằng cách nới assert.

---

## §6. Những gì KHÔNG thuộc V48 (đừng mở rộng phạm vi)

- Xoay khung nhìn 2 tay (V49, đã có thiết kế riêng — không sửa tracker zoom
  để "kiêm" thêm; bảng phân xử 9 hàng §4.4 vẫn đứng).
- Xoay vật 2 tay (kẹp ±3°/khung, dấu `HAND_ROTATE_SIGN = −1` chưa xác minh —
  vòng riêng; chỉ lưu ý nó chung cổng với zoom, §4.5).
- Chế độ con trỏ-tay→DOM (chưa có code; vòng thiết kế riêng).
- Nới kẹp tốc độ tay / One Euro / commit 100 ms (thuộc cụm "di chuyển chậm",
  vòng tay khác; không trộn vào V48).
- Đổi mapping chiều sâu (cần xác nhận 30 giây bằng tay thật trước — PT §3.2).

## Phụ lục — Chỉ mục file:dòng dùng trong báo cáo này

| Nội dung | File:dòng |
|---|---|
| Hằng cổng 2 tay (40 ms / 5 s / 30 mẫu) | `src/hand-tracking/handMath.ts:1009–1013` |
| `TwoHandGate` (latched, đếm lại, tắt khi hạ cấp) | `src/hand-tracking/handMath.ts:1026–1060` |
| Hằng zoom (10% / 200 ms / ±3%) | `src/hand-tracking/handMath.ts:1066–1071` |
| `TwoHandZoomTracker` (intent, `lastSpan = span`) | `src/hand-tracking/handMath.ts:1105–1170` |
| `classifyFingerPose` ('open' = cả 5 ngón; `extended` > 0,5×) | `src/hand-tracking/handMath.ts:449–467` |
| Ngưỡng degrade (bỏ khung 50 ms / CPU 100 ms / cuối 150 ms) | `src/hand-tracking/handMath.ts:216–220`, `:1323–1330` |
| Vòng lặp controller: cổng + degrade + ultra | `src/hand-tracking/HandTrackingController.ts:179–227` |
| `setNumHands` (tạo lại landmarker; từ chối khi đã hạ cấp) | `src/hand-tracking/HandTrackingController.ts:322–355` |
| `degradeToCpu` / `degradeToUltra` (ép 1 tay + reset cổng) | `src/hand-tracking/HandTrackingController.ts:373–375`, `:420–422` |
| Panel: `applyTwoHands`, `pendingTwoHands`, `endHold` | `src/components/hand-tracking/HandCameraPanel.tsx:292–318`, `:980–986` |
| Panel: khối zoom G7 (reset khi cầm; `pose === 'open'` ×2; dispatch `openlab:hand-zoom`) | `src/components/hand-tracking/HandCameraPanel.tsx:705–726` |
| Panel: mất khung → `zoom.reset()` | `src/components/hand-tracking/HandCameraPanel.tsx:503–504` |
| Panel: footer "2 tay / 1 tay" + status `handZooming` | `src/components/hand-tracking/HandCameraPanel.tsx:1190`, `:891–900` |
| Viewport: `handleHandZoom` (bỏ qua 300 ms, kẹp [0,9, 1,1], dolly 0,28–11,5 m) | `src/three-runtime/LabViewport3D.tsx:10271–10304` |
| Viewport: `dollyCameraOffset` | `src/three-runtime/LabViewport3D.tsx:506–520` |
| Viewport: camera goal damp λ=10 | `src/three-runtime/LabViewport3D.tsx:4912–4955` |
| Viewport: orbit `start` / `wheel` đặt mốc 300 ms | `src/three-runtime/LabViewport3D.tsx:4840–4860` |
| i18n: `handOneHandOnly` / `handTwoHandsOn` / `handZooming` | `src/i18n/vi.ts:299–302` |
| HUD đo: `HandPerfSnapshot` (median, delegate, resolution, latencyMs) | `src/hand-tracking/handPerf.ts` |
| Test khóa hiện có: cổng + tracker zoom (thuần, fixture lý tưởng) | `scripts/verify-vong27-hand-two.ts:144–260` |
| Phân xử zoom vs viewport-rotate (zoom thắng nếu cùng confirm) | `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` §3.5 |
