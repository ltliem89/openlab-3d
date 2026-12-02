# NCKH — Xoay không gian: xoay VẬT vs xoay KHUNG NHÌN (2 tay)

**Vai trò:** nghiên cứu viên #5 — XOAY KHÔNG GIAN, đội nghiên cứu điều khiển
vật thể + không gian mô phỏng · **Ngày:** 2026-11-28
**Bản sao làm việc:** `~/workspace/openlab-3d-v250-run` (chỉ đọc code/doc,
không sửa gì) · **Vòng triển khai:** V49 (sau V48 sửa zoom)
**Tài liệu nền đã đọc:** `PT_NGUYEN_NHAN_TAY_THAT_V46.md` (418 dòng),
`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` (671 dòng + Phụ lục),
`HAND_ROADMAP_IRONMAN.md`, `INTL_VONG46_TAY_T1.md`,
`HAND_GD5_ROTATE_PULL_DESIGN.md` (§2 xoay VẬT),
biên bản Phiên 14 `hoi-dong/PHIEN_14/05-dieu-hanh-quyet-dinh.md`.

**Quy tắc dùng từ (Phiên 14, TQ-14-S-2):** toàn văn chỉ viết "xoay VẬT"
hoặc "xoay KHUNG NHÌN", không viết "xoay" trơn.

**Phạm vi của file này — đào sâu phần còn thiếu, không viết lại:**
file phân tích nguyên nhân gốc đã kết luận xong 4 cơ chế hỏng
(kệ cần `s/sRef ≤ 0,497`; cửa pose `pinch` loại chụm thật; cổng 2 tay
40 ms/5 s có thể chưa từng mở; trễ cộng dồn ~300–500 ms) và thiết kế
xoay khung nhìn đã chốt xong khung chính (tín hiệu `P = d_phải − d_trái`,
ngưỡng vào 0,12/ra 0,06, tối đa 60°/s, tâm bàn, giới hạn ±120°/phiên,
bảng phân xử 9 hàng). File này **không lặp lại** các kết luận đó.
Nó làm 4 việc còn thiếu: (a) mổ xẻ code thật của xoay VẬT để chỉ ra
đúng chỗ nào làm mất cử chỉ vặn nhanh và vì sao dấu chưa thể tin;
(b) kiểm chứng lại từng giả định của thiết kế xoay khung nhìn bằng code
thật và liệt kê các lỗ hổng thiết kế chưa trả lời (đánh số G1–G12);
(c) đưa ra bộ fixture phân biệt 3 cử chỉ trên cùng một tay giả lập;
(d) siết lại giao thức đo M5 để một buổi đo tay thật là đủ quyết
định dấu chiều và thứ tự ưu tiên — thay vì đo rồi vẫn phải đoán.

---

## 0. Tóm tắt 1 phút

| | Xoay VẬT (twist, G8 — ĐÃ CÓ) | Zoom 2 tay (G7 — ĐÃ CÓ, V48 sửa) | Xoay KHUNG NHÌN (MỚI — V49) |
|---|---|---|---|
| Cái bị xoay | 1 vật quanh trục Y của nó | Camera dolly lại gần/ra xa | Camera yaw quanh tâm bàn |
| Cử chỉ | 2 tay cùng **chụm**, vặn như vô-lăng | 2 tay cùng **mở**, mở rộng/thu hẹp khoảng cách 2 tay | 2 tay cùng **mở**, 1 tay tiến + 1 tay lùi theo chiều sâu |
| Tín hiệu | Góc `ψ = atan2(dy, dx)` của vector lm9–lm9 trong mặt phẳng ảnh | Span `\|lm9_A − lm9_B\|` đổi > 10% | Hiệu vi phân độ sâu `P = d_phải − d_trái`, `d = ln(s/s_ref)` |
| Điều kiện | Đang cầm hoặc 2 điểm chụm trong 0,20 m quanh tâm vật trên bàn; **vật trên kệ không bao giờ là đích** | Không cầm vật + 2 tay mở | Không cầm vật + 2 tay mở + chiều sâu cả 2 tay tin được |
| Code | `TwoHandRotateTracker` (`handMath.ts:1671`), `HAND_ROTATE_SIGN = -1` (`:1517`) | `TwoHandZoomTracker` (`:1105`), kẹp ±3%/khung | **0 code** — grep `rotateViewport` trong toàn `src/` = **0 trúng** (kiểm lại 28/11) |

**3 phát hiện quan trọng nhất (chi tiết ở §1–§2):**

1. **Xoay VẬT vứt bỏ phần lớn cử chỉ vặn nhanh — theo đúng thiết kế,
   không phải lỗi code lẻ:** kẹp ±3°/khung + `prevPsi` cập nhật trước
   vùng chết 1° nên vặn 10°/khung trong 6 khung (định quay 60°) chỉ
   giao 18°, mất 42° vĩnh viễn; vặn chậm 0,5°/khung (= 15°/s) thì mất
   100% — tracker trả về 0 mà không tích lũy.
2. **Dấu xoay VẬT chưa thể tin, và có 1 mâu thuẫn quy ước cần tháo trước
   khi đo:** chuỗi dấu đo được từ code là vặn chiều kim đồng hồ *trên
   màn hình* → `Δψ > 0` → `Δyaw > 0` → `rotation.y` tăng → vật quay
   **ngược** chiều kim đồng hồ nhìn từ trên xuống (theo quy ước
   `yaw > 0 = ngược chiều kim đồng hồ` của `rotateCameraOffset`
   `:439–460`); trong khi thiết kế GĐ5 §2.2 viết "vặn chiều kim đồng hồ
   (nhìn từ trên xuống) → vật xoay cùng chiều kim đồng hồ (yaw tăng)".
   Hai câu này không thể cùng đúng với cùng một quy ước yaw — phải
   chốt khung tham chiếu trước khi đo M5, nếu không đo xong vẫn cãi
   nhau là "đúng" hay "ngược".
3. **Xoay KHUNG NHÌN có 3 lỗ hổng thiết kế mà V49 sẽ vấp phải nếu làm
   đúng thiết kế hiện tại:** (i) `s_ref` dùng chung cho cả 2 tay
   (chỉ slot A được hiệu chuẩn, `HandCameraPanel.tsx:261, :421–422`)
   nên tay phải to hơn tay trái 5–10% bẩm sinh đã tạo `P₀ ≈ 0,05–0,10`
   — gần bằng ngưỡng vào 0,12 — trước khi user làm gì; (ii) luật
   "cử chỉ nào confirm trước thì khóa" thiên về zoom, vì đồng hồ 200 ms
   của zoom chạy từ lúc 2 tay vừa mở, còn đồng hồ của viewport-rotate
   chỉ chạy từ lúc `|P|` vượt 0,12; (iii) giới hạn ±120° tính theo
   **phiên** nên user thả tay ra rồi nắm lại là quay tiếp được 120° nữa
   — giới hạn "không quay xuyên bàn/kệ" bị lách bằng cách bấm lại
   (ratchet), trừ khi chấp nhận đó là hành vi có chủ đích và ghi rõ.

---

## 1. Xoay VẬT 2 tay — mổ xẻ code thật

### 1.1 Chuỗi vào xoay: 4 cửa nối tiếp, cửa nào cũng có thể đóng

Đường đi của một cử chỉ vặn (đọc thật, không suy diễn):

```
MediaPipe 21 landmark/tay
  → classifyFingerPose (handMath.ts:449–466)
  → panel: bothPinching = poseA==='pinch' && poseB==='pinch'
      (HandCameraPanel.tsx:743) + st.twoHandsOn (cổng 40 ms/5 s, :746)
  → TwoHandRotateTracker.update (handMath.ts:1671–1780)
      idle → rotate-intent (ghi ψ) → rotating sau 100 ms
  → panel dispatch 'openlab:hand-rotate' {deltaYawRad} + HandEvent 'rotate'
  → App: decideRotateTarget (handMath.ts:1578) chọn đích ở sự kiện đầu tiên
      (handSession.ts:838), commit thưa 100 ms, commit cuối ở 'rotate-end'
  → viewport: handleHandRotate cộng dồn vào targetYawRad, damp λ=36
      (LabViewport3D.tsx:10330–10344)
```

**Cửa 1 — pose `pinch` × 2.** `classifyFingerPose` (`:463`):

```ts
if (pinchRatio < 0.30 && middleExt && ringExt && pinkyExt) return 'pinch';
```

trong đó mỗi ngón "xòe" nghĩa là `|đầu ngón − MCP| > 0,5 × cỡ tay`
(`:455–462`). Đây là **cùng một cửa pose** mà file phân tích nguyên nhân
gốc đã kết luận là loại chụm thật khi nhón đồ (3 ngón giữa/áp út/út cuộn
lại khi vặn/với). Với xoay VẬT, cửa này còn hẹp gấp đôi theo nghĩa xác
suất: nếu mỗi tay, khi vặn thật, chỉ có xác suất `p` được phân loại
`pinch` trong một khung hình, thì cả 2 tay cùng `pinch` trong cùng một
khung chỉ còn `p²`. Với `p = 0,8` (đã lạc quan) thì chỉ 64% số khung qua
được cửa; với `p = 0,6` thì còn 36%. Và tracker không có bộ nhớ cho pose:
chỉ cần **1 khung** 1 tay rớt khỏi `pinch` trong lúc `rotating` là cửa sổ
kết thúc 100 ms (buông chủ động) / 300 ms (mất dấu) bắt đầu chạy
(`:1747–1772`); hết cửa sổ thì về `idle`, `yawAccumDeg` reset về 0
(`reset() :1774–1781`) — phiên xoay sau phải xác nhận lại từ đầu 100 ms.

Hệ quả thực tế cho V49 và cho vòng sửa twist: **không thể sửa xoay VẬT
bằng cách chỉ tăng kẹp góc** — nếu cửa pose đóng 1/3 số khung thì phiên
xoay liên tục bị cắt thành các đoạn 100 ms, mỗi đoạn mất thêm 100 ms xác
nhận lại. Nới cửa pose (chỉ cần tỉ lệ chụm + 1 trong 3 ngón kia xòe,
theo hướng §1.5 của file nguyên nhân gốc) là điều kiện tiên quyết cho
cả grab lẫn twist; nhưng nới cửa này phải đi kèm phân biệt nắm đấm
(`fist`: cả 4 ngón cuộn + ngón cái ép — `:464`), nếu không nắm đấm sẽ
vào xoay. Đây là việc của vòng sửa twist riêng, **không gộp vào V49**
(theo thiết kế xoay khung nhìn §7.2 — V49 không sửa `HAND_ROTATE_SIGN`,
`TwoHandRotateTracker`, nhánh `'rotate'`).

**Cửa 2 — cổng 2 tay.** `bothPinching && st.twoHandsOn` (`:746`):
`twoHandsOn` chỉ bật khi trung vị inference GPU < 40 ms liên tục 5 s
(`TwoHandGate`, `handMath.ts:1026–1063`; `HAND_TWO_HANDS_GATE_MEDIAN_MS
= 40`, `WINDOW_MS = 5000`, cần đủ 30 mẫu). File nguyên nhân gốc §4.1 đã
kết luận cổng này có thể chưa từng mở trên máy user — nghĩa là twist
cũng chết hẳn chứ không chỉ "yếu". Mọi bàn về kẹp góc/dấu ở dưới đây đều
vô nghĩa nếu cổng đóng: **đo `?perf=1` + dòng "2 TAY" trước, rồi mới đo
twist** (checklist §4.1 của file nguyên nhân gốc).

**Cửa 3 — xác nhận 100 ms.** `HAND_ROTATE_CONFIRM_MS = 100` (`:1511`).
Ở 30 fps là ~3 khung, ở 15 fps (nấc bỏ khung khi median > 50 ms) chỉ
còn ~1,5 khung — một cú chụm thoáng qua 2 khung ở máy yếu vẫn confirm
được, trong khi ở máy khỏe cần 3 khung ổn định. Ngưỡng tính bằng ms
nhưng độ tin cậy thực tế phụ thuộc fps — fixture test phải chạy ở cả
30 fps và 15 fps (xem §3, fixture F9).

**Cửa 4 — đích xoay `decideRotateTarget` (`:1578–1645`).**
Hai nhánh, hai kiểu loại trừ khác nhau — đây là phần code đọc kỹ mới thấy:

- **Đang cầm:** cả 2 điểm chụm phải trong 0,20 m (3D có trọng số, cao
  tính 0,5×) quanh **tâm vật đang cầm** (`:1590–1598`). Nghĩa là 2 tay
  chụm phải chụm **quanh tâm vật**, không phải quanh 2 đầu vật. Với vật
  dài (vd. thước, ống nghiệm dài, thanh ray) mà user cầm ở một đầu và
  tay thứ hai chụm ở đầu kia để vặn, điểm chụm thứ hai cách tâm vật
  > 0,20 m → `decideRotateTarget` trả `null` → **không xoay, im lặng**
  (trừ trường hợp A3 đã có toast V45 — nhưng trường hợp "điểm chụm xa
  tâm" không thuộc A3 nên không có toast nào, user chỉ thấy "vặn mà vật
  không xoay"). Đây là một lý do "xoay yếu" chưa được file nguyên nhân
  gốc nêu: không phải kẹp góc, mà là **không có đích**.
- **Chưa cầm:** vật đích phải là top-level, `attachedToInstanceId`
  null **và** `attachmentSlot === 'bench'` (`:1605–1612`).
  `slot !== 'bench'` bị loại — **vật trên kệ không bao giờ là đích xoay**,
  kể cả khi user đã cầm nó lên khỏi kệ: nhánh đang-cầm cũng trả `null`
  ngay nếu `held.attachmentSlot !== 'bench'` (`:1587`). V46 cho phép
  cầm vật trên kệ, nhưng xoay VẬT từ chối vật kệ ở cả 2 nhánh — đây là
  **mâu thuẫn phạm vi V46 ↔ G8** cần ghi vào hàng đợi (không phải việc
  của V49; vòng sửa twist phải quyết: cho xoay vật kệ khi đang cầm trên
  không, hay giữ lệnh cấm và dạy rõ).
- Hòa < 1 cm thì ưu tiên vật của workflow đang làm (`:1614–1631`) —
  luật này ổn, không đào thêm.

### 1.2 Kẹp góc vứt bỏ phần vặn nhanh — tính bằng số

Code lúc `rotating` (`:1716–1734`, đã đọc nguyên văn):

```ts
let dPsiDeg = ((psiRad - this.prevPsiRad) * 180) / Math.PI;
this.prevPsiRad = psiRad;                       // ← cập nhật TRƯỚC vùng chết
dPsiDeg = ((dPsiDeg + 540) % 360) - 180;        // chuẩn hoá về [−180°, 180°]
if (Math.abs(dPsiDeg) < HAND_ROTATE_DEADZONE_DEG) return { rotating, 0 };
const deltaYawDeg = rotateDeltaYawDeg(
  clamp(dPsiDeg, -3, +3));                      // ← kẹp ±3°/khung, không cộng dồn
this.yawAccumDeg += deltaYawDeg;
```

Hai cơ chế mất mát khác nhau, cộng lại:

| Hành vi vặn thật | Ý định | Hệ thống giao | Mất |
|---|---|---|---|
| Vặn đều 2°/khung, 30 khung (60°) | 60° | 60° | 0% — trong kẹp, ngoài vùng chết |
| Vặn nhanh 10°/khung, 6 khung (60°) | 60° | 6 × 3° = 18° | **70%** — phần vượt kẹp vứt vĩnh viễn, `lastSpan`-kiểu tích lũy phần thừa không tồn tại ở đây |
| Vặn rất nhanh 30°/khung, 2 khung (60°) | 60° | 6° | **90%** |
| Vặn chậm, tinh chỉnh 0,5°/khung (= 15°/s), 20 khung (10°) | 10° | **0°** | **100%** — dưới vùng chết 1°/khung, và vì `prevPsiRad` đã cập nhật trước khi kiểm vùng chết nên 0,5° đó không được tích lũy sang khung sau; vặn chậm bao lâu cũng bằng 0 |
| Vặn 0,9°/khung, 60 khung (54°) | 54° | **0°** | **100%** — cùng lý do |
| Ở 15 fps (nấc bỏ khung): vặn 45°/s = 3°/khung | 45°/s | 45°/s | 0% tại đúng ngưỡng; vặn 90°/s ở 15 fps = 6°/khung → chỉ giao 45°/s, mất 50% |

Ba kết luận từ bảng này:

1. **Tốc độ tối đa lý thuyết 90°/s ở 30 fps (45°/s ở 15 fps) chỉ đạt
   được khi user vặn đều đúng 3°/khung trong cả giây** — cử chỉ vặn
   thật của người (nhanh lúc đầu, chậm lúc cuối, có đoạn tinh chỉnh
   chậm) luôn mất một phần lớn. User nói "xoay yếu" là đúng theo code,
   không phải cảm giác.
2. **Vùng chết 1°/khung giết chết vặn tinh chỉnh chậm.** Đây là lỗi
   thiết kế tinh vi hơn kẹp: kẹp thì mất phần *nhanh*, vùng chết +
   cập nhật `prevPsi` trước thì mất phần *chậm*. Một vòng sửa twist
   đúng phải sửa cả hai: (i) tích lũy phần dưới vùng chết thay vì vứt
   (cộng dồn `dPsi` chưa đủ ngưỡng rồi mới phát khi vượt 1°), (ii)
   tích lũy phần vượt kẹp rồi xả dần (như hướng sửa zoom ở §4.5 của
   file nguyên nhân gốc), hoặc tăng kẹp lên ±5°/khung như file đó đề
   xuất. Cả hai đều làm tracker có "bộ nhớ góc" — cần test khóa để
   bộ nhớ đó không biến thành trôi góc khi tay run (xem §3, fixture F8).
3. **`yawAccumDeg` chỉ tích lũy phần đã qua kẹp** (`:1733`) — nên góc
   cuối commit vào `incidentAngleDeg` (SLB/PRM, `handSession.ts:776+`)
   cũng thiếu đúng phần đã mất. Đo D-46 (xoay VẬT + giải thích) mà dùng
   vật SLB/PRM có giới hạn góc (0–85° / 20–70°) thì học sinh vặn 60°
   nhưng góc ghi chỉ 18° — trông như "xoay không ăn". Ghi rõ vào doc
   vòng sửa twist: đo góc ghi phải đối chiếu với góc tay thật, không
   chỉ đo "có xoay không".

Chuẩn hoá `((dPsi + 540) % 360) − 180` (`:1722`) xử lý đúng trường hợp
vặn qua đường ±π — không có lỗi ở đây. Đổi dấu `ψ` khi slot A/B đổi vai
cũng không ảnh hưởng `Δψ` (đổi A↔B chỉ cộng hằng số π vào ψ, trừ nhau
mất) — twist **không** nhạy với tay nào xuất hiện trước, khác với
viewport-rotate (§2.2). Ghi nhận điểm này để khỏi sửa thừa.

### 1.3 Dấu chiều `HAND_ROTATE_SIGN = -1` — chuỗi dấu đo được + 1 mâu thuẫn quy ước

Các mắt xích, mỗi mắt đều có địa chỉ code:

1. `ψ = atan2(dy, dx)` với `dx = x_B − x_A`, `dy = y_B − y_A`, tọa độ
   ảnh chuẩn hoá, **y hướng xuống** (`handMath.ts:1530–1532`).
   Vặn 2 tay theo chiều kim đồng hồ **như nhìn trên màn hình**
   (vector A→B quay từ phải → xuống → trái): `Δψ > 0`.
   (Kiểm tra: vector (1,0) → ψ = 0; quay CW trên màn hình tới (0,1)
   → ψ = +π/2 — khớp script V30 `verify-vong30-hand-gd5.ts:657–660`.)
2. `rotateDeltaYawDeg(Δψ) = −Δψ × HAND_ROTATE_SIGN = −Δψ × (−1) = +Δψ`
   (`:1517`, `:1534–1536`). Vậy vặn CW trên màn hình → `Δyaw > 0`.
3. `Δyaw > 0` cộng dồn vào `rotation.y` của vật (viewport
   `handleHandRotate`, `LabViewport3D.tsx:10339–10344`) và vào
   `accumYawRad` commit logic (`handSession.ts:776+`).
   Trong three.js, `rotation.y` tăng là quay **ngược** chiều kim đồng
   hồ nhìn từ trên xuống — cùng quy ước với `rotateCameraOffset`
   (`LabViewport3D.tsx:439–460`: "`yawRad > 0`: ngược chiều kim đồng
   hồ nhìn từ trên xuống (ArrowLeft)").
4. **Kết quả chuỗi:** vặn CW trên màn hình → vật quay CCW nhìn từ
   trên xuống.

Đối chiếu với ý định ghi trong thiết kế GĐ5 §2.2
(`HAND_GD5_ROTATE_PULL_DESIGN.md:115–123`): "xoay 2 tay như vặn vô-lăng
theo chiều kim đồng hồ (nhìn từ trên xuống) → vật xoay cùng chiều kim
đồng hồ (yaw tăng theo quy ước …)". Câu này đặt **hai** mệnh đề:
(a) vặn CW từ trên xuống → vật CW, và (b) vật CW ⟺ yaw tăng.
Theo mắt xích (3), (b) sai với quy ước yaw của chính codebase
(yaw tăng = CCW từ trên xuống) — **trừ khi** "nhìn từ trên xuống" ở
đây dùng hệ trục khác (trục Z hướng lên trên màn hình nhìn từ trên),
hoặc "chiều kim đồng hồ" ở đây được hiểu theo mặt đồng hồ đặt trên bàn
nhìn từ dưới lên. Không thể phân xử bằng đọc code thêm — đây là điểm
mơ hồ về **khung tham chiếu**, không phải lỗi số học.

**Hệ quả cho việc xác minh dấu (bắt buộc làm trước khi đổi hằng số):**

- Giao thức đo dấu twist phải chốt **một** khung tham chiếu duy nhất
  và viết nó vào phiếu đo, ví dụ: *"Đứng nhìn màn hình từ phía trước
  (góc nhìn mặc định của camera). Vặn 2 tay sao cho vật trên màn hình
  quay theo chiều kim đồng hồ **như nhìn từ trên xuống** — tức mép
  trước của vật đi sang phải. Ghi lại `rotation.y` / `incidentAngleDeg`
  tăng hay giảm."* Nếu không chốt câu này, 2 người đo sẽ cho 2 kết quả
  "ngược nhau" và cùng đúng theo khung của mình.
- Dụng cụ đo: dùng vật có dấu hiệu hướng đọc được — SLB/PRM có
  `incidentAngleDeg` hiện số (giới hạn 0–85° / 20–70°,
  `handSession.ts:866+`), hoặc vật có 1 mặt màu khác. **Không** đo bằng
  cảm giác "vật xoay cùng chiều tay tôi" — cảm giác đó lẫn cả mirror
  màn hình (`-scale-x-100`, `HandCameraPanel.tsx:1095`) và góc nhìn
  camera.
- Quy tắc đổi dấu: nếu đo thấy ngược theo đúng khung đã chốt thì chỉ
  đổi `HAND_ROTATE_SIGN` từ −1 thành +1 (1 hằng số), kèm test khóa ghi
  rõ kỳ vọng mới — đúng như ghi chú trong code (`:1500–1505`) và tiền
  lệ `mirrorHandedness`. Không sửa công thức, không sửa tracker.
- Lưu ý: dấu twist và dấu viewport-rotate là **2 hằng số độc lập**
  (`HAND_ROTATE_SIGN` vs `HAND_VIEWPORT_ROTATE_SIGN` đề xuất).
  Đo thấy twist ngược **không** suy ra viewport-rotate ngược, và
  ngược lại. Đo riêng, đổi riêng (§4).

---

## 2. Xoay KHUNG NHÌN — đào sâu phần còn thiếu của thiết kế

Thiết kế `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` đã chốt đúng khung chính.
Phần này kiểm chứng từng giả định của thiết kế bằng code thật và ghi
các lỗ hổng còn lại, đánh số **G1–G12** để V49 xử lý từng cái (không
phải để viết lại thiết kế).

### 2.1 G1 — `s_ref` dùng chung cho 2 tay: tín hiệu `P` mang sẵn độ lệch bẩm sinh

Thiết kế §2.2 viết: "Dùng `s_ref` riêng từng tay **nếu có**; nếu chỉ có
một `s_ref` chung thì dùng chung và ghi rõ trong doc V49." Code thật
cho thấy **chỉ có một `s_ref` chung, và đó là hiện trạng không có
"nếu có"**:

- `st.sRef` là 1 số duy nhất trong `stateRef`
  (`HandCameraPanel.tsx:261`); hiệu chuẩn chỉ chạy cho slot A
  (`trackHand(st.slotA, …, {calibrate: true})` vs slot B
  `{calibrate: false}`, `:674–700`; comment `:260–261`: "Chỉ hiệu
  chuẩn theo tay chính (slot A)").
- `trackHand` tính `sRef = st.sRef ?? 0,19 × vw` cho **cả 2 slot**
  (`:421–422`); `handSizePx` lấy max 3 đoạn lòng bàn tay
  (`handMath.ts:318–333`).

Với `s_ref` chung, `P = ln(s_phải/s_ref) − ln(s_trái/s_ref) =
ln(s_phải/s_trái)` — `s_ref` triệt tiêu, chỉ còn **tỉ lệ cỡ 2 bàn tay**.
Hai bàn tay người thật hiếm khi bằng nhau: tay thuận thường to hơn
5–10%. Độ lệch bẩm sinh:

| Tay phải to hơn tay trái | `P₀ = ln(s_phải/s_trái)` | So với ngưỡng vào 0,12 |
|---|---|---|
| 3% | 0,030 | 25% ngưỡng |
| 5% | 0,049 | 41% ngưỡng |
| 10% | 0,095 | **79% ngưỡng** — chỉ cần nhiễu thêm 0,025 nữa là tự vào intent |
| 13% | 0,122 | **vượt ngưỡng vào khi tay đứng yên** |

Chưa kể `handSizePx` lấy max 3 đoạn lòng bàn tay — tay nào xòe ngón
rộng hơn thì `|0−5|`/`|0−17|` lớn hơn, `s` đo được lớn hơn dù 2 tay
cách camera bằng nhau. **Hướng xử lý cho V49 (chọn 1, ghi rõ):**
(a) hiệu chuẩn riêng từng tay (thêm `sRefB`, nút hiệu chuẩn thu mẫu
cả 2 tay — tốn thêm UI + doc); hoặc (b) **zero `P` lúc vào intent**:
ghi `P₀` lúc 2 tay vừa mở đủ điều kiện, tín hiệu dùng là `P − P₀`
(cùng mẫu "neo lại mốc" của twist khi chụm lại trong cửa sổ kết thúc,
`handMath.ts:1704–1708`) — rẻ, không đổi UI, nhưng `P₀` phải neo lại
mỗi phiên (tay ra/vào khung là neo lại), không neo một lần cả buổi
(tay mỏi, tư thế đổi thì `P₀` trôi). Khuyến nghị (b) cho V49, (a) để
follow-up nếu M5 cho thấy `P₀` trôi nhiều trong phiên.

### 2.2 G2 — Trái/phải của `P` dựa vào nhãn MediaPipe: 1 điểm duy nhất được phép đổi, chưa xác minh

`P = d_phải − d_trái` chỉ đúng chiều khi "tay phải" trong code đúng là
tay phải của user. Chuỗi nhãn hiện tại:

- MediaPipe trả `categoryName` Left/Right → `mirrorHandedness` trả
  nguyên (`handMath.ts:1001–1005`, `HandTrackingController.ts:287–290`).
  Comment trong code đã ghi rõ lý do: ảnh đưa vào `detectForVideo`
  là stream thô **không lật** (chỉ màn hình hiển thị lật bằng CSS
  `-scale-x-100`), và tài liệu MediaPipe nói handedness theo tay của
  người được quay khi ảnh không lật — nên nhãn đã là tay thật.
  **Nhưng chính comment đó cũng ghi: "Chưa xác minh bằng tay thật —
  xem doc GĐ3 §5."** Đây là tiền lệ đã có: `mirrorHandedness` được
  thiết kế làm **điểm duy nhất** được phép đổi (swap Left↔Right tại
  đó, không sửa rải rác).
- Panel gom tay theo nhãn: `bySide` map keyed by `handedness`
  (`HandCameraPanel.tsx:661–663`); **2 tay cùng nhãn trong 1 khung
  thì tay sau bị bỏ qua 1 khung** (`if (!bySide.has(...))`). Khi 2 tay
  chéo nhau / chập vào nhau, MediaPipe hay gán nhầm nhãn — đúng lúc
  đẩy/kéo sâu thì 1 tay biến mất 1 khung, tracker viewport thấy
  `handMissing` → grace 300 ms → dừng. Không phải lỗi logic, nhưng
  M5 phải đo cả trường hợp tay chéo nhau (fixture F7, §3).
- Nếu nhãn bị hoán đổi giữa chừng (tay phải đang tiến bỗng thành
  "tay trái"), `P` đổi dấu ngay lập tức → khung nhìn quay ngoặt chiều.
  Thiết kế §6.1 E9 chỉ cấm trường hợp handedness **NaN**; trường hợp
  **nhãn sai nhưng có giá trị** còn nguy hiểm hơn vì tracker không
  biết là sai. **Hướng xử lý cho V49:** (i) kiểm tra 10 giây trước
  vòng: giơ riêng tay phải, xác nhận panel/slot nhận là Right
  (không cần code mới — quan sát `primarySide`/màu tay); nếu ngược thì
  đổi `mirrorHandedness` thành swap (1 chỗ) trước khi đo M5, nếu không
  mọi số M5 về chiều đều đảo; (ii) trong tracker, nếu nhãn 2 tay đổi
  trong lúc `rotating` thì **dừng + về idle** (không đoán chiều), cùng
  họ fail-safe với E9; (iii) follow-up: tính `P` từ **vị trí trái/phải
  trên màn hình** (lm9.x) thay vì nhãn — tay nào ở phía phải màn hình
  thì là "tay phải màn hình" — vì cử chỉ đẩy/kéo là đối xứng trái/phải
  trên màn hình, không cần biết đó là tay thật nào; quyết sau M5 nếu
  nhãn hay lỗi (thiết kế §6.1 E9 đã mở đường này).

### 2.3 G3 — Nhiễu của `P`: lọc cái gì, lọc ở đâu, và cái giá 0,5 Hz

`P` là hiệu của 2 logarit cỡ tay — nhiễu cộng theo căn bậc 2: nếu mỗi
tay có nhiễu `ln(s/s_ref)` độ lệch chuẩn σ ≈ 0,03–0,05 (suy từ vùng
chết Z 0,05 của GĐ2, `handMath.ts:297`), thì σ(P) ≈ 0,04–0,07 —
**cùng bậc với vùng chết đề xuất 0,05 và bằng 1/3–1/2 ngưỡng vào 0,12**.
Không lọc thì tracker nhấp nháy intent; lọc sai chỗ thì trễ.

Ba nguồn tín hiệu `P` có thể lấy, khác nhau về trễ:

| Nguồn | Trễ thêm | Nhận xét |
|---|---|---|
| `s` thô (`handSizePx` mỗi khung, chưa lọc) | 0 | Nhiễu nhất; phải lọc `P` sau đó |
| `point.z` đã qua `filterZ` One Euro 0,5 Hz (`HandCameraPanel.tsx:164–166`) | hằng số thời gian ≈ 0,32 s (file nguyên nhân gốc §2.1) | **Không dùng được:** tay dừng rồi khung nhìn còn quay thêm ~0,3 s — vi phạm "dừng ≤ ~150 ms" (thiết kế §2.4) và gây say |
| `P` thô → One Euro riêng 1,0 Hz (thiết kế §4.2) | ~10–20 ms theo thiết kế | Đúng chỗ. Nhưng lưu ý: One Euro là lọc thích ứng (cutoff theo vận tốc) — lọc riêng từng `d` rồi trừ nhau sẽ méo `P` khi 2 tay chuyển động với vận tốc khác nhau (đúng trường hợp đẩy/kéo). **Phải lọc `P` đã trừ, không lọc từng `d` rồi mới trừ** |

Thêm 1 nguồn nhiễu chưa có trong thiết kế: `handSizePx` dùng max 3
đoạn lòng bàn tay — khi tay đẩy tới, các ngón có thể co/duỗi làm
`|0−5|`/`|0−17|` đổi dù khoảng cách không đổi → `s` nhảy → `P` nhảy.
Fixture test phải dùng tay giả lập có ngón co/duỗi nhẹ (fixture F6)
để đo mức nhiễu này, không chỉ dùng tay "đẹp" như script V46 đã làm
(file nguyên nhân gốc §1.4 — bài học phải áp dụng sang V49).

### 2.4 G4 — `freezeZ`: điều kiện dừng đúng, nhưng phải lấy từ cả 2 slot, và ngưỡng nhảy 25% có thể cắn cử chỉ thật

Thiết kế §6.1 E4 đúng: không bắt đầu / dừng phiên khi 1 trong 2 tay
`freezeZ`. Code thật cần cho V49:

- `DepthTrustTracker` riêng mỗi slot (`HandCameraPanel.tsx:156–169`,
  `newHandSlotState`); `trusted = slot.depthTrust.update({s, sRef,
  palmNormalAbsZ, inFrame})` (`:444–449`); 4 điều kiện đóng băng:
  `s` nhảy > 25%/khung (`HAND_DEPTH_JUMP_MAX = 0.25`), lòng bàn tay
  xoay cạnh `|n_z| < 0,5`, tay ra khỏi khung, `s/s_ref` ngoài
  `[0,4, 2,5]` (`handMath.ts:796–801` + `:731–732`); mở lại cần 3 khung
  liên tiếp đạt (`HAND_DEPTH_RESTABLE_FRAMES = 3`).
- **Panel hiện không trả `trusted` ra ngoài `trackHand`**
  (`trackHand` trả `{point, pose, ratio}` — `:414–418`); V49 phải
  lấy trạng thái trust của **cả 2 slot** (thêm trường trả về hoặc đọc
  `slot.depthTrust` trực tiếp trong panel — quyết lúc triển khai, ghi
  vào doc V49). Chỉ lấy 1 slot là sai: tay trái freeze mà tay phải
  tin thì `P` vẫn sai một nửa.
- Ngưỡng nhảy 25%/khung: đẩy tay tới với tốc độ 0,5 m/s ở khoảng cách
  60 cm thì `s` đổi ≈ 2,8%/khung — an toàn. Nhưng **xoay lòng bàn tay
  trong lúc đẩy** (tay phải đẩy tới thường hơi xoay cổ tay) có thể làm
  `|n_z|` tụt dưới 0,5 trong 1–2 khung → freeze → dừng xoay khung nhìn
  giữa chừng, rồi mở lại sau 3 khung. Hành vi này đúng theo thiết kế
  (dừng khi không tin), nhưng user sẽ cảm thấy "xoay khựng khựng".
  M5 phải ghi số lần khựng/phiên (thêm vào M5d), và V49 không được
  "sửa" bằng cách nới `|n_z|` — đó là luật GĐ2, đổi thì ảnh hưởng cả
  chiều sâu tay ảo.
- Ngoại lệ kệ của V46 (`benchPointFromHand`: Z đã tới mặt phẳng kệ
  thì dính kệ **bất kể** freezeZ — `handMath.ts:430–433`) **không**
  áp dụng cho `P`: `P` phải dùng `s` thô, không dùng `z` đã dính kệ.
  Nếu V49 vô tình lấy `P` từ `point.z` thì tay ở kệ cho `P = 0` sai.
  Ghi rõ vào doc V49 để người triển khai không lấy nhầm nguồn.

### 2.5 G5 — Thứ tự ưu tiên 3 cử chỉ: luật "confirm trước thì khóa" thiên về zoom

Thiết kế §3.5/§5 chốt: tracker nào confirm trước thì khóa tracker kia
tới khi về trung tính; hòa cùng khung thì zoom thắng. Đọc code panel
thật (`HandCameraPanel.tsx:700–780`) cho thấy luật này **không đối
xứng trong thực tế**:

1. **Đồng hồ không chạy cùng lúc.** Zoom: `idle → intent` ngay khi
   thấy 2 tay cùng mở (`TwoHandZoomTracker.update`, `handMath.ts:1125–
   1131` — vào `intent` không cần span đổi), rồi đếm 200 ms giữ hướng
   span. Viewport-rotate (theo thiết kế §2.3): vào `intent` chỉ khi
   `|P| ≥ 0,12`. Trong một cử chỉ chéo (vừa mở rộng vừa lệch sâu),
   zoom đã đếm được một đoạn trước khi `P` vượt ngưỡng — zoom gần như
   luôn confirm trước, luật "hòa thì zoom thắng" gần như không bao giờ
   được dùng tới vì không có hòa thật. **Đề xuất sửa luật cho V49:**
   khóa theo **thứ tự vượt ngưỡng** (tín hiệu nào vượt ngưỡng vào của
   nó trước thì thắng), không theo thứ tự hết 200 ms xác nhận; hoặc
   cho cả 2 đồng hồ cùng chạy từ lúc 2 tay mở (viewport-rotate vào
   `intent` khi 2 tay mở, rồi mới kiểm `|P|` trong intent). Chọn 1,
   ghi rõ, test khóa bằng fixture chéo F4 (§3) — fixture này là
   **bắt buộc**, vì nếu không test thì luật ưu tiên chỉ tồn tại trên
   giấy.
2. **Thứ tự chạy trong panel:** zoom update chạy **trước** rotate
   update trong cùng tick (`:700–720` zoom, `:740–780` rotate).
   Viewport-rotate phải chèn vào đúng vị trí này: sau zoom, cùng chỗ
   với rotate, và phải đọc trạng thái `zoom`/`rotate` hiện tại để
   khóa chéo — không chạy song song mù. Đồng thời zoom reset khi
   `st.holding` (`:701–703`); viewport-rotate cũng phải reset khi
   holding (xem G6).
3. **Cửa sổ kết thúc của twist chồng lên intent của viewport-rotate.**
   Twist kết thúc không về `idle` ngay: còn `rotating` trong cửa sổ
   100 ms (buông chủ động) / 300 ms (mất dấu) (`handMath.ts:1747–
   1772`). Trong cửa sổ đó, 1 tay đã mở chụm ra (pose `open`) — đủ
   điều kiện pose cho viewport-rotate — nhưng App vẫn đang giữ phiên
   xoay VẬT (`state.rotate` chưa null cho tới `rotate-end`). Nếu
   viewport-rotate vào `rotating` trong cửa sổ này thì **camera quay
   trong khi vật vẫn đang được xoay** — 2 hiệu ứng cùng lúc, user mất
   phương hướng. **Quy tắc bổ sung cho V49:** viewport-rotate chỉ vào
   `intent` khi `rotate.current === 'idle'` **và** pose 2 tay mở —
   kiểm trạng thái tracker, không chỉ kiểm pose. Tương tự, twist chỉ
   vào `rotate-intent` khi viewport-rotate đang `idle` (đối xứng).
   Đây là điểm thiết kế hiện tại chưa viết rõ (bảng §5 hàng 4 chỉ nói
   pose chụm ⇒ `bothOpen = false`, không nói về cửa sổ kết thúc).
4. **Zoom và viewport-rotate cùng cổng `bothOpen`, nhưng twist thì
   khác cổng (`bothPinching`) nên không tranh** — thiết kế §5 hàng 4
   đúng ở đây. Tranh chấp thật chỉ có 1 cặp: zoom ↔ viewport-rotate.
   Đừng tốn test cho cặp twist ↔ zoom (pose loại trừ nhau hoàn toàn),
   dồn test cho cặp zoom ↔ viewport-rotate + chuyển trạng thái
   twist → viewport-rotate (fixture F4, F5).

### 2.6 G6 — Đang cầm vật: cổng phải là `st.holding`, không phải pose

Thiết kế §5 hàng 5: đang cầm thì không cử chỉ nào (tay cầm thì khung
nhìn đứng yên). Code thật có 2 lớp chặn mà V49 phải dùng cả 2:

- **Lớp pose:** tay đang cầm đang chụm (`pinch`) nên `bothOpen =
  false` → zoom/viewport-rotate không vào được. Lớp này đủ trong
  trường hợp thường.
- **Lớp trạng thái:** `st.holding` (`HandCameraPanel.tsx:279–296`) —
  đúng trong các cửa sổ chuyển tiếp: (i) vừa buông (release-confirm
  100 ms) mà tay đã mở ra — pose mở nhưng `holding` vẫn true;
  (ii) cầm 2 tay G9 (1 tay nắm `fist` + 1 tay chụm): tay nắm không
  phải `open`, tay chụm không phải `open` — pose đã chặn, nhưng nếu
  tay neo mở ra trong lúc tay dẫn vẫn cầm thì chỉ còn 1 tay mở + 1 tay
  chụm — vẫn chặn. Trường hợp lọt duy nhất: tay dẫn buông vật
  (release-confirm đang chạy) + tay kia mở sẵn → 2 tay mở, `holding`
  true, `P` vượt ngưỡng → viewport-rotate vào được trong 100 ms cửa
  sổ buông, camera quay ngay lúc vật vừa buông. **Quy tắc V49:**
  viewport-rotate (và zoom — đã có) chỉ chạy khi `!st.holding`,
  kiểm ở panel trước khi gọi tracker, không chỉ dựa vào pose.
- **Chiều ngược lại — đang xoay khung nhìn thì user cầm vật:**
  thiết kế chưa nói. Hành vi bắt buộc: nhận `grab` (tay chụm → pose
  không còn `open`) thì **hủy phiên viewport-rotate ngay** (về idle,
  phát `'viewport-rotate-end'`, giữ góc), không đợi `P` về dưới ngưỡng
  ra. Lý do: tay đang cầm vật mà khung nhìn còn quay thì học sinh mất
  vật đang cầm (thiết kế §8 Q4 đã phán không cho xoay khung nhìn khi
  đang cầm — hủy phiên là phía còn lại của cùng phán quyết đó).

### 2.7 G7 — Tâm quay và giới hạn góc: 2 mâu thuẫn nhỏ trong thiết kế

1. **Tâm quay: "tâm bàn" vs "giữ nguyên target hiện tại".**
   Thiết kế §3.2 nói cả hai: tâm quay là tâm bàn `(0, BENCH_SURFACE_Y
   + 0,05, 0)`, **đồng thời** "giữ nguyên target hiện tại (không ép
   target về tâm bàn nếu user đã pan)". Hai câu này chỉ cùng đúng khi
   target hiện tại **là** tâm bàn. Sau một lần zoom, handler zoom đã
   đặt `cameraGoalTargetRef` về điểm giữa 2 tay hoặc vật đang chọn
   (`LabViewport3D.tsx:10275–10278`) — target không còn là tâm bàn.
   **Chốt cho V49:** quay quanh `cameraGoalTargetRef` hiện tại (tức
   "quay quanh chỗ đang nhìn"), và tâm bàn chỉ là trường hợp mặc định
   khi chưa pan/zoom. Viết rõ trong doc V49 để khỏi có 2 tâm quay.
2. **Giới hạn ±120°/phiên có thể lách bằng ratchet.**
   Home phiên = góc azimuth lúc nhận delta đầu tiên (thiết kế §3.4);
   hết phiên thì home mới. User quay 120°, thả tay, nắm lại, quay tiếp
   120° nữa → tổng 240° — camera vẫn ra phía sau kệ, đúng điều thiết
   kế §3.3 muốn tránh ("kệ che hết vật, mất phương hướng"). Đây không
   phải lỗi code mà là **quyết định thiết kế còn mở**: hoặc chấp nhận
   ratchet (user cố tình quay nhiều vòng thì cho quay — như chuột hiện
   quay 360° được, `OrbitControls` không giới hạn azimuth,
   `LabViewport3D.tsx:4807–4812`), hoặc giới hạn tích lũy so với góc
   camera lúc bật camera/lúc vào trang. **Đề xuất:** V49 giữ ±120°/
   phiên như thiết kế (đơn giản, khớp M5e), nhưng doc V49 phải ghi rõ
   "giới hạn này không ngăn quay nhiều vòng bằng nhiều phiên" và M5e
   đo thêm 1 lần ratchet (quay 120° → thả → quay tiếp — có quay tiếp
   được không, có hint gì không). Phiên 15 quyết có siết thành giới
   hạn tích lũy hay không (câu Q6, §6).
3. **Góc azimuth cần định nghĩa bằng code, không bằng lời.**
   Home phiên là azimuth của vector nào — `camera.position −
   orbit.target` hay `cameraGoalPosRef − cameraGoalTargetRef`?
   Trong lúc damp λ=10 chưa hội tụ, 2 vector này lệch nhau. **Chốt:**
   tính home và góc tích lũy từ **goal** (vì handler chỉ viết goal —
   xem G8), dùng `atan2(offset.x, offset.z)`; kẹp trên tổng góc tích
   lũy của phiên, không kẹp trên azimuth tuyệt đối.

### 2.8 G8 — Cơ chế quay camera: viết goal, không viết `camera.position`

Vòng camera-goal sẵn có (`LabViewport3D.tsx:4912–4957`): mỗi khung
`camera.position` damp về `cameraGoalPosRef` với λ=10, `orbit.target`
damp về `cameraGoalTargetRef`; goal bị xóa khi cả 2 cách đích < 0,003.
Handler zoom làm đúng mẫu này: mỗi sự kiện tính offset mới từ
`camera.position − target` rồi **ghi đè goal** (`:10265–10302`).
Viewport-rotate phải làm theo, với 2 điểm khác zoom:

- **Quay offset của goal, không phải của camera hiện tại.**
  Nếu handler lấy `camera.position` (đang damp, còn cách goal một
  đoạn) làm gốc rồi cộng delta thì mỗi khung cộng dồn sai số damp —
  góc thực quay nhanh hơn/chậm hơn delta đã phát. Đúng: lấy
  `cameraGoalPosRef.current − cameraGoalTargetRef.current` (nếu goal
  đang tồn tại) làm offset gốc, quay bằng `rotateCameraOffset`
  (yaw, pitch = 0), ghi lại goal. Nếu goal không tồn tại (camera đã
  hội tụ) thì lấy `camera.position − orbit.target` làm gốc.
- **Giữ nguyên target goal** (không đổi khoảng cách/độ cao — thiết kế
  §3.2); chỉ `cameraGoalPosRef` đổi. `rotateCameraOffset` bảo toàn độ
  dài vector và kẹp góc cực (`CAMERA_MIN_POLAR_RAD = 0,05`,
  `MAX = π/2 − 0,02` — `:421–460`), nên pitch không đổi là tự nhiên.
- **Bỏ qua < 300 ms sau orbit chuột** (`lastManualOrbitMsRef`,
  cùng luật zoom `:10265`) + hủy phiên tay khi user kéo chuột giữa
  chừng (thiết kế §6.1 E8). Lưu ý: OrbitControls có damping riêng
  (`dampingFactor 0,08`, `:4807–4812`) — sau khi goal bị xóa, orbit
  vẫn có thể trôi nhẹ theo quán tính chuột; không phải lỗi của tay.
- **Dấu yaw:** `rotateCameraOffset` quy ước `yawRad > 0` = ngược
  chiều kim đồng hồ nhìn từ trên xuống (ArrowLeft). Thiết kế §2.6 đề
  xuất `Δyaw = −P × HAND_VIEWPORT_ROTATE_SIGN × k` với `SIGN = 1` —
  tức `P > 0` (tay phải tới) → `Δyaw < 0` → cùng chiều với phím
  **ArrowRight**. Đây là **mốc neo khách quan** cho "quẹo phải" (xem
  §2.9): thay vì hỏi học sinh "có quẹo phải không" (mơ hồ), hãy neo
  vào phím mũi tên mà user đã quen từ Vòng 7.

### 2.9 G9 — Dấu chiều viewport-rotate: 2 mô hình tưởng tượng cho dấu ngược nhau

Thiết kế §2.6 đã nhận đúng: "quẹo phải" là quy ước, vì user có thể
tưởng tượng mình đang **đẩy khung cảnh** (đẩy tay phải tới → cảnh
trôi sang trái → quẹo phải?) hay **tự đi vòng quanh bàn** (đi sang
phải → nhìn sang trái?). Thêm 1 lớp mơ hồ nữa từ code: camera quay
quanh bàn theo 1 chiều thì **vật trên màn hình trông như quay chiều
ngược lại** (camera đi sang trái quanh vật ⟺ vật xoay sang phải trên
màn hình). Người đo hỏi "khung nhìn quẹo phải chưa" mà không chốt là
hỏi **camera đi hướng nào** hay **vật trên màn hình xoay hướng nào**
thì 2 người trả lời ngược nhau mà cùng đúng.

**Đề xuất chốt cho M5 (ghi vào phiếu đo, §4):** "quẹo phải" =
**giống như bấm phím ArrowRight** (mũi tên phải) — tức camera quay
theo chiều của ArrowRight, và trên màn hình mép phải của bàn tiến lại
gần hơn. Phiếu đo hỏi đúng 1 câu sau mỗi lần thử: *"Nhìn trên màn
hình, bàn xoay sang phải hay sang trái?"* và ghi đáp án + `Δyaw` thực
(`HAND_VIEWPORT_ROTATE_SIGN` hiện tại). Quy tắc đổi dấu giữ nguyên
thiết kế §2.6: M5a < 80% đúng chiều → đổi `HAND_VIEWPORT_ROTATE_SIGN`
(1 hằng số), không đổi cử chỉ. Và đo dấu twist (§1.3) với đo dấu
viewport-rotate là 2 buổi đo độc lập — không suy từ cái này sang cái
kia.

### 2.10 G10 — Dấu hiệu nhìn thấy được: chip phải mang 3 thông tin, không chỉ 1

Thiết kế §4.1 đề xuất chip hướng + số độ lệch, dòng panel, viền tay
ảo tím (chọn tối thiểu 2 trong 3). Đào sâu thêm, dựa trên code thật:

- **Chip phải có: hướng + độ lệch tích lũy + trạng thái biên.**
  Chỉ có hướng thì học sinh không biết đường về; chỉ có độ thì không
  biết đang quay chiều nào. Khi chạm biên ±120° thì chip đổi trạng
  thái (vd. thêm "hết cỡ") thay vì chỉ hiện hint 1 lần rồi thôi —
  hint biến mất, chip ở lại. Vị trí: góc trên viewport (không che
  panel camera, không che vật giữa bàn).
- **Dòng panel:** thứ tự ưu tiên hiển thị hiện tại là cầm 2 tay >
  neo giữ > đang zoom > đang cầm > lơ lửng
  (`HandCameraPanel.tsx:821` theo thiết kế; V49 chèn "đang xoay khung
  nhìn" **trên** "đang zoom" — vì xoay khung nhìn dễ gây say hơn, đúng
  thiết kế §4.1). Nhưng dòng panel nằm ở preview camera (có thể thu
  nhỏ 96×72 — Vòng 19) nên **không được là dấu hiệu duy nhất**; chip
  trong viewport là bắt buộc, dòng panel là bổ sung.
- **Viền tay ảo tím:** màu tím chưa dùng (xanh = chưa cầm, cam nhạt =
  chụm-trượt, cam đặc = cầm được — `handAvatarColorHex`,
  `handMath.ts:396–404`; panel 2D: neo cam, còn lại xanh lá —
  `HandCameraPanel.tsx:344–360`). Viền tím chỉ hiện khi đang
  viewport-rotate, không đổi màu nền tay (tránh lẫn cam). Nếu không
  kịp làm viền trong V49 thì ghi rõ follow-up, không "sửa cho có"
  (thiết kế §7.1 đã nói).
- **Ảo giác "vật đang trôi":** khi camera quay, tay ảo (vẽ theo tọa độ
  bench) đứng yên trong thế giới nhưng trượt trên màn hình so với tay
  thật của user — đây là lúc học sinh tưởng vật trượt. Hint lần đầu
  ("khung cảnh quay, vật vẫn đứng yên tại chỗ. Thả tay ra để dừng.")
  phải hiện **ngay lần đầu kích hoạt thành công trong phiên**, không
  đợi tới khi user hoang mang. M5d đo ảo giác này bằng câu hỏi trực
  tiếp (thiết kế §6.3 M5d) — giữ nguyên.

### 2.11 G11 — Vùng chết chống tay run: 0,05 chưa chắc đủ, và phải đo nhiễu trước khi chốt

Thiết kế §2.3: vùng chết `|P| < 0,05`, ngưỡng vào 0,12, ra 0,06,
xác nhận vào 200 ms, dừng 100 ms. Đối chiếu với nhiễu ước tính ở G3
(σ(P) ≈ 0,04–0,07): vùng chết 0,05 chỉ bằng ~1σ — tay đứng yên vẫn
vượt vùng chết ~30% số khung (chưa tới ngưỡng vào 0,12 nên chưa quay,
nhưng bộ đếm intent sẽ nhấp nháy nếu không có xác nhận 200 ms giữ
cùng dấu). Xác nhận 200 ms giữ cùng dấu là lớp bảo vệ thật sự, không
phải vùng chết. **Đề xuất cho V49:** giữ nguyên các số đề xuất (không
tune mò — Phiên 14 KT-14-S-6), nhưng test khóa phải có fixture **tay
đứng yên 5 s** assert 0 lần vào `rotating` (fixture F6), và M5 phải
ghi số lần khung nhìn tự quay khi user chỉ giơ 2 tay đứng yên
(M5d bổ sung). Nếu M5 cho thấy tự quay > 0 thì tăng vùng chết lên
0,08 trước khi tăng ngưỡng vào (vùng chết rẻ hơn ngưỡng vào: ngưỡng
vào cao thì cử chỉ khó kích hoạt, vùng chết cao chỉ làm mất rung nhỏ).

### 2.12 G12 — Máy yếu: cổng chung + dừng giữa chừng

Cổng 2 tay GĐ3 áp dụng nguyên vẹn cho viewport-rotate (thiết kế
§6.1 E7): median ≥ 40 ms trong 5 s → không có tay thứ hai → cử chỉ
không khả dụng. Thêm 2 điểm:

- **Dừng giữa chừng khi median vượt 50 ms** (nấc bỏ khung → 15 Hz):
  thiết kế đề xuất dừng + 1 hint "máy đang chậm nên tạm dừng xoay
  khung nhìn". Ở 15 Hz, `P` cập nhật thưa, xác nhận 200 ms chỉ còn 3
  mẫu — dễ xác nhận nhầm do 1 mẫu nhiễu. Dừng là đúng; **không** cố
  quay bằng tín hiệu thưa.
- **Tốc độ tối đa 60°/s là giới hạn theo giây, không theo khung:**
  ở 15 fps thì 60°/s = 4°/khung. Nếu V49 implement kẹp theo khung
  (vd. 2°/khung như thiết kế §2.4) mà không nhân với `dt` thực thì ở
  15 fps tốc độ tối đa còn 30°/s — user máy yếu thấy xoay chậm một
  nửa. Kẹp phải tính theo `dt` thực (`ω_max × dt`), giống cách
  `clampHandDelta` dùng `dtMs` (`HandCameraPanel.tsx:455–470`).
  Cùng lưu ý cho twist: kẹp ±3°/**khung** của twist cũng đổi theo fps
  (90°/s ở 30 fps, 45°/s ở 15 fps — §1.2), nhưng đó là việc của vòng
  sửa twist, không gộp V49.

---

## 3. Phân biệt 3 cử chỉ trên cùng fixture tay — test khóa

Nguyên tắc: **1 fixture tay → đúng 1 hiệu ứng, 2 cái còn lại đứng
yên.** Fixture là landmark 21 điểm/tay tổng hợp + `s` từng tay (cỡ tay
là đầu vào của `P` và của `depthFromHandSize`, nên fixture **phải**
xây đủ 21 landmark với `|0−9|` kiểm soát được — chỉ điền lm9 như
script V46 đã làm là mù đúng chỗ cần đo; bài học §1.4 file nguyên nhân
gốc). Chạy tracker thuần (`TwoHandZoomTracker`, `TwoHandRotateTracker`,
`TwoHandViewportRotateTracker` mới) trên cùng 1 dãy khung giả lập,
assert cả 3 đầu ra mỗi khung. Không cần camera thật.

### 3.1 Ma trận tín hiệu (để viết fixture)

| | Zoom | Twist xoay VẬT | Viewport-rotate |
|---|---|---|---|
| Pose 2 tay | `open` + `open` | `pinch` + `pinch` | `open` + `open` |
| Span lm9–lm9 | đổi > 10%, giữ hướng ≥ 200 ms | ~const (vặn quanh tâm, span đổi ít) | ~const |
| `P = d_phải − d_trái` | ~0 | ~0 (2 tay cùng độ sâu khi vặn) | ≥ 0,12 giữ cùng dấu ≥ 200 ms |
| `ψ` (góc vector lm9–lm9) | ~const | đổi liên tục | ~const |
| Đang cầm (`st.holding`) | phải false | true/false đều được | phải false |
| `freezeZ` 1 tay | vẫn zoom được | không ảnh hưởng (twist không dùng Z) | **không chạy** |
| Cổng 2 tay | phải mở | phải mở | phải mở |

Lưu ý từ ma trận: twist tách khỏi 2 cử chỉ kia bằng **pose**
(chụm vs mở) — phân biệt chắc chắn, trừ cửa sổ kết thúc (§2.5 G5.3).
Zoom tách khỏi viewport-rotate bằng **trục tín hiệu** (span trong mặt
phẳng ảnh vs `P` theo chiều sâu) — phân biệt hình học, nhưng cử chỉ
chéo (tay di chuyển vừa mở rộng vừa lệch sâu) làm cả 2 tín hiệu cùng
vượt ngưỡng — đó là trường hợp phải có luật khóa (§2.5 G5.1).

### 3.2 Bộ fixture (đề xuất 10 fixture, chạy ở 30 fps và 15 fps)

| # | Fixture (dãy khung giả lập) | Kỳ vọng |
|---|---|---|
| F1 twist thuần | 2 tay `pinch`, ψ quay 30° trong 1 s, span const, `P` ≈ 0, không cầm, đích là vật bench trong 0,20 m | Chỉ twist: `deltaYaw ≠ 0`, zoom factor = 1, viewport `idle`. Ghi rõ `Δyaw` thực vs 30° ý định (đo mất mát §1.2) |
| F2 zoom thuần | 2 tay `open`, span +40% trong 1 s, `P` ≈ 0, ψ const | Chỉ zoom: factor > 1, twist `idle`, viewport `idle` |
| F3 viewport thuần | 2 tay `open`, `s_phải/s_trái` tách dần cho `P`: 0 → 0,25 trong 1 s, span const, ψ const | Chỉ viewport-rotate: `Δyaw ≠ 0` đúng dấu, zoom factor = 1, twist `idle` |
| F4 chéo (luật khóa) | 2 tay `open`, span +25% **và** `P` +0,20 cùng lúc trong 1 s | Đúng **1** cử chỉ thắng theo luật V49 chốt (§2.5 G5.1); cử chỉ còn lại về `idle` và không vào lại tới khi về trung tính. Assert cả 2 thứ tự vượt ngưỡng (span trước / `P` trước) |
| F5 twist → mở tay | F1 chạy 0,5 s, rồi 1 tay mở chụm ra (pose `open`) trong cửa sổ kết thúc twist 100/300 ms | Viewport-rotate **không** vào `intent` khi `rotate.current !== 'idle'`; sau `rotate-end` mới được vào |
| F6 tay đứng yên (nhiễu) | 2 tay `open` đứng yên 5 s, `s` mỗi tay nhiễu ±5% độc lập, ngón co/duỗi nhẹ | 0 lần vào `rotating`/`zooming`; `P` sau lọc One Euro không vượt 0,12 |
| F7 tay chéo nhau | 2 tay `open`, `P` +0,20, nhưng nhãn trái/phải hoán đổi giữa chừng (hoặc cùng nhãn 1 khung) | Tracker dừng + về `idle`, không quay ngoặt chiều; tay quay lại đúng nhãn thì vào lại từ đầu |
| F8 vặn chậm + vặn nhanh (twist) | 2 tay `pinch`, ψ đổi 0,5°/khung trong 20 khung, rồi 10°/khung trong 6 khung | Ghi `Δyaw` thực từng đoạn (đo mất mát §1.2) — fixture này **ghi số thật**, chưa đặt ngưỡng pass/fail cho tới khi vòng sửa twist chốt luật tích lũy phần thừa |
| F9 máy yếu 15 fps | Lặp lại F1–F3 ở 15 fps (dt = 66 ms/khung) | Twist confirm 100 ms ≈ 1,5 khung — ghi có confirm nhầm không; viewport ω_max tính theo `dt` thực (§2.12 G12), không phải 2°/khung cố định |
| F10 đang cầm + freezeZ | (a) `holding = true`, 2 tay mở, `P` +0,20 → viewport + zoom đều `idle`; (b) `holding = false`, 1 tay `freezeZ`, `P` +0,20 → viewport `idle`, zoom **vẫn chạy** (zoom không dùng Z) | Phân biệt đúng 2 luật: cầm thì khóa cả 2; freezeZ chỉ khóa viewport-rotate |

**Số assert đề xuất cho script V49:** 30 assert theo thiết kế §6.2
(tín hiệu `P` 5, ngưỡng + hysteresis 5, tốc độ + giới hạn 5, ưu tiên
3 cử chỉ 6, biên 6, hồi quy 3) **+ 8 assert mới** cho các lỗ hổng
§2: zero `P₀` (G1, 1), đổi nhãn giữa chừng → dừng (G2, 1), lọc `P`
sau trừ không lọc từng `d` (G3, 1), `freezeZ` 1 slot → dừng (G4, 1),
khóa theo thứ tự vượt ngưỡng (G5.1, 1), twist cửa sổ kết thúc chặn
viewport intent (G5.3, 1), ratchet ±120°/phiên ghi rõ hành vi (G7.2, 1),
ω_max theo `dt` thực ở 15 fps (G12, 1). Tổng **38 assert**. Người triển
khai chốt số cuối; mỗi assert có tên + fixture rõ ràng trong doc V49.

---

## 4. Đo tay thật — giao thức M5 siết lại

M5 đo **xoay KHUNG NHÌN** (không phải D-46 — D-46 đo xoay VẬT,
Phiên 14 §6.3). Đo **sau V49**, cùng đợt M1–M4/M6. Điều kiện ghi kèm
mỗi buổi đo (không ghi thì số không tái lập được — Phiên 14 §6.2):
máy (tên/CPU/RAM), ánh sáng lớp, khoảng cách ngồi, cỡ tay (lớp 6/7/8),
tay trái/phải, trung vị inference + dòng "2 TAY" từ HUD `?perf=1`
(nếu cổng chưa mở thì M5 không đo được gì — dừng đo, báo lại).

### 4.1 Chuẩn bị trước buổi đo (10 giây + 30 giây, làm 1 lần)

- [ ] **Kiểm tra nhãn tay (G2):** giơ riêng tay phải → xác nhận panel
      nhận là tay phải (slot/primarySide). Nếu ngược: đổi
      `mirrorHandedness` thành swap trước khi đo M5 (1 chỗ duy nhất),
      ghi rõ vào biên bản đo. Không đo M5 khi nhãn chưa đúng.
- [ ] **Kiểm tra cổng (file nguyên nhân gốc §6.1):** HUD `?perf=1` —
      trung vị inference + "2 TAY" có hiện khi giơ 2 tay không. Không
      hiện → dừng M5, chẩn đoán cổng trước (việc của V48).
- [ ] **Chốt khung tham chiếu dấu (G9 + §1.3):** đọc to cho học sinh:
      *"Quẹo phải nghĩa là giống như bấm phím mũi tên phải — bàn xoay
      sang phải trên màn hình."* Mọi câu hỏi trong buổi đo dùng đúng
      câu này, không hỏi "có đúng chiều bạn nghĩ không".

### 4.2 Các mục đo (mở rộng từ thiết kế §6.3)

| Mục | Giao thức | Tiêu chí đạt |
|---|---|---|
| M5a — đúng chiều | 10 lần mỗi chiều (20 lần). Trước mỗi lần, nói trước "quẹo phải" / "quẹo trái" (theo định nghĩa §4.1), xem khung nhìn quay đúng không. Ghi `Δyaw` thực mỗi lần | ≥ 16/20 (80%). Dưới 80% → đổi `HAND_VIEWPORT_ROTATE_SIGN` (1 hằng số), đo lại 20 lần |
| M5b — nhầm với twist | Trong 20 lần M5a, đếm số lần hệ thống xoay **VẬT** thay vì khung nhìn (hoặc ngược lại khi học sinh twist) | **0 lần.** 1 lần cũng ghi rõ fixture gây nhầm để sửa ngưỡng/khóa |
| M5c — nhầm với zoom | 10 lần làm cử chỉ xoay khung nhìn, đếm số lần hệ thống zoom thay vì xoay (và ngược lại) | ≤ 1/10. Nhiều hơn → xem lại luật khóa (§2.5 G5.1) |
| M5d — mượt + dừng + say | Xoay rồi thả tay: khung nhìn dừng trong ~150 ms không; có chóng mặt không (hỏi trực tiếp); có ảo giác vật "trôi" không (sau khi đọc hint lần đầu); **thêm:** số lần khựng giữa chừng do freezeZ (G4); số lần tự quay khi chỉ giơ 2 tay đứng yên (G11) | 10/10 dừng đúng lúc; 0 báo chóng mặt ở tốc độ thường; 0 ảo giác vật trôi; ghi số khựng + số tự quay (chưa đặt ngưỡng — để Phiên 15 chốt sau khi có số) |
| M5e — biên ±120° | Cố tình quay hết cỡ 1 chiều: dừng ở biên không, hint biên hiện 1 lần không, quay ngược lại bình thường không; **thêm:** thả tay rồi nắm lại quay tiếp có được không (ratchet G7.2) — ghi có/không | Dừng đúng biên, hint 1 lần, quay ngược bình thường; ratchet ghi hành vi thật |
| M5f — tay ở xa (kệ) | 5 lần xoay khi tay ở vùng kệ (xa camera) | Ghi số thật; < 60% thì ghi rõ "xoay khung nhìn khi tay ở kệ chưa ổn định", không tuyên bố đạt |
| M5g — đo dấu twist (riêng) | **Buổi riêng, không gộp M5a:** vật có dấu hướng (SLB/PRM đọc `incidentAngleDeg`). Vặn 2 tay chụm theo chiều kim đồng hồ **nhìn từ trên xuống** (mép trước vật đi sang phải), 10 lần. Ghi `rotation.y`/`incidentAngleDeg` tăng hay giảm mỗi lần | ≥ 8/10 cùng 1 hướng thì hướng đó là hướng thật của code; nếu ngược với ý định GĐ5 §2.2 thì đổi `HAND_ROTATE_SIGN` (1 hằng số). Đo này **không** suy ra dấu viewport-rotate |
| M5h — hủy phiên khi cầm vật | Đang xoay khung nhìn, chụm 1 tay để cầm vật → khung nhìn phải dừng ngay, giữ góc | 5/5 lần dừng ngay. Không dừng → lỗi G6, sửa ở V49 follow-up, không đợi vòng sau |

### 4.3 Quy tắc quyết định bằng số đo (không bằng cảm giác lúc code)

- Đổi `HAND_VIEWPORT_ROTATE_SIGN` **chỉ khi** M5a < 80% (thiết kế
  §2.6). Đổi `HAND_ROTATE_SIGN` **chỉ khi** M5g chứng minh ngược theo
  khung đã chốt (§1.3). Hai hằng số đổi riêng.
- Không hạ ngưỡng vào/ra, không tăng vùng chết, không nới `|n_z|`
  trong lúc đo để "cho chạy được" (Phiên 14 KT-14-S-6; thiết kế §7.3).
  Số nào đổi thì ghi lý do + số mới vào doc V49.
- Nếu `P` trên tay thật nhiễu tới mức không phân biệt được "đẩy/kéo
  ngược chiều" với "2 tay cùng tiến/lùi" (common-mode không khử được)
  → **dừng V49, báo parent** (thiết kế §7.3) — không hạ ngưỡng.

---

## 5. Hướng triển khai V49 (theo thiết kế, không sửa tracker zoom/xoay VẬT để "kiêm" thêm)

Thứ tự làm (mỗi bước có test khóa đi kèm, không làm xong mới test):

1. **Tracker thuần mới** `TwoHandViewportRotateTracker` trong
   `handMath.ts` (theo mẫu `TwoHandZoomTracker`/`TwoHandRotateTracker`):
   trạng thái `idle → intent → rotating`, `P` tính từ `s` thô 2 tay
   (không từ `point.z` đã lọc/dính kệ — G3/G4), One Euro riêng trên
   `P` đã trừ, zero `P₀` lúc vào intent (G1), hằng số
   `HAND_VIEWPORT_ROTATE_SIGN = 1` + ngưỡng 0,12/0,06 + xác nhận
   200 ms/100 ms + `ω = 150 × (|P| − 0,05)`, kẹp 60°/s theo `dt` thực
   (G12) + giới hạn ±120°/phiên tính từ goal (G7). Không sửa
   `TwoHandZoomTracker`, `TwoHandRotateTracker`, `HAND_ROTATE_SIGN`,
   cổng 40 ms/5 s, luật G7.
2. **Panel** (`HandCameraPanel.tsx`, chạy sau zoom, cùng chỗ rotate):
   tính `P` mỗi khung từ `s`/`s_ref` 2 tay + trạng thái trust cả 2 slot
   (G4 — `trackHand` hiện không trả `trusted`, phải thêm); chạy
   tracker với cổng `!st.holding` (G6) + `rotate.current === 'idle'`
   (G5.3) + khóa chéo zoom theo thứ tự vượt ngưỡng (G5.1); dispatch
   `'openlab:hand-viewport-rotate' {deltaYawDeg}` mỗi khung đang
   `rotating` + `'openlab:hand-viewport-rotate-end'` khi kết thúc;
   hủy phiên ngay khi nhận `grab` (G6).
3. **Viewport** (`LabViewport3D.tsx`, theo mẫu `handleHandZoom`):
   handler quay **offset của goal** bằng `rotateCameraOffset` (yaw,
   pitch = 0), giữ nguyên target goal, kẹp ±120°/phiên từ home goal
   (G7/G8), bỏ qua < 300 ms sau orbit chuột, hủy phiên khi chuột chen
   ngang (E8). Không chạm `camera.position` trực tiếp mỗi khung.
4. **Phản hồi trực quan** (§2.10 G10): chip hướng + độ lệch + trạng
   thái biên trong viewport (bắt buộc); dòng panel chèn trên "đang
   zoom" (bắt buộc); viền tay ảo tím nếu kịp (không kịp thì ghi
   follow-up, không sửa cho có). Hint 1 lần/phiên: lần đầu kích hoạt +
   chạm biên, vi + en.
5. **Test khóa:** script mới `scripts/verify-vong49-xoay-khung-nhin.ts`,
   38 assert (§3.2) trên fixture F1–F10 ở cả 30 fps và 15 fps.
   **Kiểm chứng vòng** (theo mẫu mọi vòng): script V49 + chạy lại
   V48/V46/V45/V44/V43 + tsc 0 + build 0 + chunk < 1.048.576 B
   (báo động > 1.030.000 B; đo ngay sau build đầu — ước +1–2 KB) +
   battery toàn bộ script exit 0 + i18n 260/0/1.
6. **Doc vòng** `INTL_VONG49_XOAY_KHUNG_NHIN.md`: ghi rõ mọi lựa chọn
   ở G1–G12 (zero `P₀` hay hiệu chuẩn riêng; luật khóa theo thứ tự
   vượt ngưỡng; tâm quay = target goal hiện tại; ratchet được phép
   hay không; nguồn `P` là `s` thô), số assert cuối, và kết quả M5.
   Chuyển 1 dòng quy ước quẹo cho S-9/S-10 (không tự sửa tài liệu
   giáo viên).
7. **Đo M5** sau vòng theo §4 (user/parent đo tay thật).

**V49 KHÔNG làm:** sửa twist/zoom/gate (việc của V48 + vòng sửa twist
riêng); pitch camera; pan/reset góc nhìn bằng cử chỉ; khu vực điều
khiển DOM; đổi dấu 2 hằng số khi chưa có số M5; thay đổi mapping tay,
hiệu chuẩn, One Euro β, commit 100 ms/lần.

---

## 6. Câu hỏi mở cho Phiên 15

| # | Câu hỏi | Đề xuất của file này | Ai quyết |
|---|---|---|---|
| Q1 (thiết kế §8) | Dấu `HAND_VIEWPORT_ROTATE_SIGN = +1` có đúng trực giác đa số không? | Giữ +1 tới khi M5a < 80% thì đổi 1 hằng số; neo "quẹo phải" vào phím ArrowRight (§2.9) | M5 đo tay thật |
| Q2 (thiết kế §8) | Giới hạn ±120°/phiên đủ rộng không? | Giữ ±120°/phiên; **ghi rõ ratchet được phép** (G7.2) hoặc siết thành giới hạn tích lũy — quyết sau khi có M5e | Phiên 15 sau M5e |
| Q3 (thiết kế §8) | Tốc độ k = 150°/s/đơn vị P, tối đa 60°/s có vừa không? | Giữ; hiệu chỉnh duy nhất bằng M5d (hỏi chóng mặt trực tiếp) | M5 đo tay thật |
| Q4 (thiết kế §8) | Cho xoay khung nhìn khi đang cầm vật bằng 1 tay? | **Không** — giữ luật "đang cầm thì tay thứ hai bị bỏ qua"; hủy phiên khi cầm giữa chừng (G6) | Phiên 15 (nếu user yêu cầu thì thiết kế riêng) |
| Q5 (thiết kế §8) | Cử chỉ reset góc nhìn về home? | Không làm trong V49 (dễ nhầm tap/cầm) | Phiên 15 / user |
| **Q6 (mới — G7.2)** | Ratchet ±120°/phiên: chấp nhận quay nhiều vòng bằng nhiều phiên, hay siết thành giới hạn tích lũy so với góc lúc bật camera? | Chấp nhận ratchet ở V49 (ghi rõ trong doc), siết sau nếu giáo viên yêu cầu | Phiên 15 |
| **Q7 (mới — G1)** | Zero `P₀` lúc vào intent, hay hiệu chuẩn `s_ref` riêng từng tay? | Zero `P₀` ở V49 (rẻ, không đổi UI); hiệu chuẩn riêng để follow-up nếu M5 thấy `P₀` trôi trong phiên | Phiên 15 / người triển khai V49 |
| **Q8 (mới — §1.3)** | Khung tham chiếu đo dấu twist: "chiều kim đồng hồ nhìn từ trên xuống" hay "nhìn trên màn hình"? Thiết kế GĐ5 §2.2 và quy ước yaw của codebase mâu thuẫn nhau ở điểm này | Chốt **nhìn từ trên xuống, mép trước vật đi sang phải** cho M5g; ghi kết quả kèm khung tham chiếu, không ghi "đúng/ngược" trơn | Phiên 15 (trước khi đo M5g) |
| **Q9 (mới — §1.1/§1.2)** | Vòng sửa twist riêng: nới cửa pose + tích lũy phần dưới vùng chết/vượt kẹp + cho xoay vật kệ khi đang cầm — gộp 1 vòng hay tách? | Tách khỏi V49; xếp sau cụm tay theo lệnh ưu tiên 28/11 (lấy đồ kệ, tốc độ, chiều sâu, gain zoom/xoay lên trước) | Phiên 15 |

---

## Phụ lục — Địa chỉ code đã đọc thật (ảnh chụp 2026-11-28, người triển khai V49 grep lại)

| Thành phần | Địa chỉ |
|---|---|
| Xoay VẬT: `HAND_ROTATE_SIGN = -1`, `rotateDeltaYawDeg`, vùng chết 1°, kẹp ±3°/khung, confirm 100 ms | `src/hand-tracking/handMath.ts:1507–1536` |
| `decideRotateTarget` (cả 2 điểm chụm trong 0,20 m; `slot !== 'bench'` bị loại cả 2 nhánh) | `src/hand-tracking/handMath.ts:1578–1645` |
| `TwoHandRotateTracker` (cập nhật `prevPsi` trước vùng chết; cửa sổ kết thúc 100/300 ms; `reset()` xóa `yawAccumDeg`) | `src/hand-tracking/handMath.ts:1671–1781` |
| `classifyFingerPose` (`pinch` bắt 3 ngón kia xòe; `open` bắt cả 5 ngón) | `src/hand-tracking/handMath.ts:449–466` |
| Zoom: `TwoHandZoomTracker`, span > 10% + 200 ms, kẹp 0,97–1,03, `lastSpan = span` thật | `src/hand-tracking/handMath.ts:1066–1178` |
| Cổng 2 tay `TwoHandGate` (median < 40 ms, 5 s, 30 mẫu, latch) | `src/hand-tracking/handMath.ts:1009–1063` |
| Chiều sâu: `depthFromHandSize` (`Z = ln(s/s_ref) × 0,63`), vùng chết 0,05; `handSizePx` max 3 đoạn | `src/hand-tracking/handMath.ts:283–350` |
| `DepthTrustTracker` (nhảy > 25%/khung, `\|n_z\| < 0,5`, ngoài `[0,4, 2,5]`, mở lại 3 khung) | `src/hand-tracking/handMath.ts:796–801`, `:731–732` |
| `mirrorHandedness` = identity + ghi chú "chưa xác minh bằng tay thật" | `src/hand-tracking/handMath.ts:979–1005` |
| Panel: `sRef` chung (chỉ slot A hiệu chuẩn); zoom trước rotate trong tick; `bothPinching && twoHandsOn`; chặn `grab` khi rotate ≠ idle; `trackHand` không trả `trusted` | `src/components/hand-tracking/HandCameraPanel.tsx:261, :414–451, :661–780, :821, :1095` |
| Nhánh `'rotate'` App (đích ở sự kiện đầu tiên, commit thưa 100 ms, toast A3 V45) | `src/hand-tracking/handSession.ts:776–902` |
| `rotateCameraOffset` (yaw > 0 = CCW từ trên xuống; bảo toàn độ dài; kẹp cực) + handler zoom/dolly + handler rotate VẬT | `src/three-runtime/LabViewport3D.tsx:404–460, :10265–10344` |
| Vòng camera-goal damp λ=10, xóa goal khi cách đích < 0,003; OrbitControls không giới hạn azimuth | `src/three-runtime/LabViewport3D.tsx:4912–4957, :4807–4812` |
| Thiết kế GĐ5 §2.2 (dấu twist là ước lượng; ý định "CW từ trên xuống → yaw tăng") | `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md:115–123, :581–582` |
| Xoay KHUNG NHÌN: grep `rotateViewport` = 0 trúng toàn `src/` | kiểm lại 28/11 (khớp Phiên 14 + file nguyên nhân gốc §4.4) |
