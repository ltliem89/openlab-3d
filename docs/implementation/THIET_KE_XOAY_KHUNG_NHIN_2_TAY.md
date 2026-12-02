# Thiết kế: xoay KHUNG NHÌN bằng 2 tay (chuẩn bị cho Vòng 49)

**Ngày:** 2026-11-28 · **Trạng thái:** THIẾT KẾ — chưa triển khai, chưa kiểm định
**Vòng triển khai:** Vòng 49 (sau Vòng 48 sửa zoom; theo hàng đợi Phiên 14 §2:
V45 → V46 → V42 → V48 → **thiết kế này** → V49 → WF-11…)
**Bản sao làm việc:** `~/workspace/openlab-3d-v250-run` (local only, chưa push)
**Tài liệu nền:**
- `docs/implementation/HAND_ROADMAP_IRONMAN.md` (lộ trình Iron Man, GĐ1–GĐ5)
- `docs/implementation/hoi-dong/PHIEN_14/05-dieu-hanh-quyet-dinh.md` (biên bản
  Phiên 14 — §4 mục 2 đặt ra 8 câu hỏi thiết kế này phải trả lời; §6.2 chốt
  nhóm đo tay M1–M6, trong đó M5 là mục đo của cử chỉ này)
- `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md` (thiết kế xoay VẬT 2 tay, G8)
- `docs/implementation/HAND_GD3_TWO_HANDS.md` (thiết kế zoom 2 tay G7 + cổng
  hiệu năng 2 tay)
- `docs/implementation/INTL_VONG26_HAND_DEPTH_DESIGN.md` (thiết kế chiều sâu
  GĐ2 — kênh tín hiệu Z mà cử chỉ này dựng lên)

> **Quy tắc dùng từ (Phiên 14, TQ-14-S-2 — bắt buộc từ V45 trở đi):** trong
> mọi doc/toast/hướng dẫn, phải viết rõ **"xoay VẬT"** hoặc **"xoay KHUNG
> NHÌN"**, không viết "xoay" trơn. Tài liệu này tuân thủ quy tắc đó toàn văn.

---

## 0. Tóm tắt thiết kế (đọc 1 phút)

- **Cử chỉ:** 2 tay cùng mở (G1), đẩy/kéo **theo chiều sâu** ngược nhau —
  tay phải đi tới (lại gần camera) + tay trái đi lui (ra xa camera) →
  **quẹo phải**; tay trái đi tới + tay phải đi lui → **quẹo trái**.
  (Quyết định của user, 2026-11-28 ~05:31 — xem §1.2.)
- **Hiệu ứng:** camera ảo **quay quanh tâm bàn** (yaw), giữ nguyên khoảng
  cách và độ cao camera. Thế giới không đổi: vật vẫn ở đúng chỗ, vẫn tuân
  trọng lực, guard/solver không đổi — chỉ **góc nhìn** đổi.
- **Tín hiệu:** hiệu vi phân độ sâu 2 tay `P = d_phải − d_trái`, với
  `d = ln(s / s_ref)` (cỡ tay chuẩn hoá — cùng kênh Z của GĐ2). Hai tay cùng
  tiến/lùi thì `P ≈ 0` nên **không xoay** (khử common-mode — xem §2.4).
- **Cổng vào:** chỉ khi **không cầm vật nào + 2 tay đều mở + chiều sâu cả 2
  tay đang tin được** (không `freezeZ`). Đang cầm vật thì cử chỉ này không
  chạy — đó là miền của twist xoay VẬT (xem §5, quy tắc ưu tiên).
- **Tốc độ:** tỉ lệ với độ lệch tay, tối đa **60°/s**, có vùng chết +
  hysteresis + làm mượt One Euro + damp camera λ = 10 sẵn có của viewport.
  Dừng là giữ nguyên góc — **không quay về** vị trí cũ.
- **Giới hạn góc:** yaw lệch tối đa **±120°** so với góc nhìn ban đầu
  (xem §3.3 — con số đề xuất, chờ kiểm tay thật).
- **Ước chi phí:** +1–2 KB chunk (cùng bậc V49 đã ước ở Phiên 14 §4 mục 3);
  chunk V44 đang 1.003.475 B, ngưỡng báo động 1.030.000 B — đo chunk ngay
  sau build đầu tiên (KT-14-S-3).
- **Rủi ro lớn nhất:** dựng trên tín hiệu Z từ cỡ tay — kênh nhiễu nhất
  của cả hệ tay (GĐ2 sinh ra `DepthTrust` + đóng băng Z chính vì kênh này).
  Phiên 14 xếp V49 rủi ro **trung bình-cao** vì lý do này.

---

## 1. Phân biệt xoay VẬT vs xoay KHUNG NHÌN — và nhầm lẫn của user

### 1.1 Hai cử chỉ, hai thứ bị xoay

| | **Xoay VẬT** (G8 — ĐÃ CÓ) | **Xoay KHUNG NHÌN** (thiết kế này — CHƯA CÓ) |
|---|---|---|
| Cái bị xoay | **Một vật** trong phòng thí nghiệm (quanh trục Y của chính nó) | **Camera ảo** (góc nhìn của người xem quanh bàn) |
| Cử chỉ | 2 tay cùng **chụm** (G2), vặn như vô-lăng trong mặt phẳng ảnh | 2 tay cùng **mở** (G1), đẩy/kéo **theo chiều sâu** ngược nhau |
| Tín hiệu | Góc `ψ = atan2(dy, dx)` của vector nối 2 điểm chụm (landmark 9–9) trong mặt phẳng ảnh | Hiệu vi phân độ sâu `P = d_phải − d_trái`, `d = ln(s/s_ref)` (cỡ tay) |
| Điều kiện | Đang cầm vật, hoặc 2 điểm chụm trong 0,20 m quanh tâm vật trên bàn | **Không cầm vật nào**, 2 tay đều mở, chiều sâu cả 2 tay tin được |
| Code hiện có | `TwoHandRotateTracker` (`src/hand-tracking/handMath.ts:1587`), `HAND_ROTATE_SIGN = -1` (`:1449`), `rotateDeltaYawDeg` (`:1467`), nhánh `'rotate'` (`src/hand-tracking/handSession.ts:776–902`), sự kiện `'openlab:hand-rotate'` | **Không có code nào.** Grep `rotateViewport` trong toàn bộ `src/` + `docs/implementation/` = **0 trúng** (Phiên 14 kiểm lại, §1.2 mục 2). Vòng 49 phải viết mới toàn bộ |
| Ảnh hưởng guard/solver | Có: góc cuối commit vào `incidentAngleDeg` (SLB/PRM); bị chặn A3 thì V45 toast giải thích | **Không:** chỉ đổi góc nhìn; vị trí/góc vật, số đo, guard, solver giữ nguyên |
| Dấu chiều | `Δyaw = −Δψ × HAND_ROTATE_SIGN`, `HAND_ROTATE_SIGN = -1` → `Δyaw = +Δψ`. Dấu này là **ƯỚC LƯỢNG BAN ĐẦU**, phải kiểm bằng tay thật, nếu ngược chỉ đổi hằng số (ghi chú trong code `handMath.ts:1420–1449`) | Dấu chiều là **quy ước cần dạy + đo** (Phiên 14 §4 mục 2, CM §4.4): nếu đo thấy đa số quẹo ngược thì đổi chiều mapping — 1 hằng số — chứ không đổi cử chỉ. Xem §2.6 |

### 1.2 Nhầm lẫn khi user test tay thật (2026-11-28 ~05:26) — vì sao thiết kế này tồn tại

Phản hồi tay thật đầu tiên của user, điểm (5): *"không xoay không gian mô
phỏng khi xoay tay trong không gian"*.

Sự thật lúc đó: **xoay tay trong không gian (vặn 2 tay như vô-lăng) chưa bao
giờ được thiết kế để xoay không gian** — nó là cử chỉ twist xoay VẬT (G8,
GĐ5, Vòng 30b). User xoay tay và trông đợi **khung nhìn quay**, nhưng hệ
thống (đúng thiết kế GĐ5) chỉ xoay **vật đang cầm / vật dưới 2 tay**, hoặc
không xoay gì nếu không có đích xoay hợp lệ. Hai khái niệm bị nhập làm một
trong cùng một động tác "xoay tay":

- **User nghĩ:** "xoay tay" → không gian quanh bàn quay theo tay.
- **Hệ thống làm:** "xoay tay" (vặn) → xoay vật; không có code nào xoay
  khung nhìn (`rotateViewport` = 0 trúng).

**Thiết kế này chỉ giải quyết xoay KHUNG NHÌN, bằng một cử chỉ KHÁC HẲN
(vặn → đẩy/kéo theo chiều sâu), để hai ý định không còn chung một động tác:**
vặn tay = xoay vật; đẩy/kéo ngược chiều theo chiều sâu = xoay khung nhìn.
Người triển khai V49 và người viết hướng dẫn (S-9/S-10) phải dạy hai cử chỉ
này như hai động tác khác nhau, không được gộp thành "xoay bằng 2 tay".

### 1.3 Những gì KHÔNG phải xoay khung nhìn (để khỏi nhập nhằng về sau)

- **Zoom 2 tay (G7):** xòe 2 tay + mở rộng/thu lại khoảng cách 2 tay →
  dolly camera lại gần/ra xa (đổi **khoảng cách**, không đổi góc). Đã có
  (GĐ3, Vòng 48 sửa).
- **Xoay camera bằng chuột/phím:** kéo chuột xoay (OrbitControls) và phím
  mũi tên (Vòng 7, `rotateCameraOffset` — xem §3.1) là đường chỉnh camera
  thủ công, không liên quan cử chỉ tay.
- **Xoay vật 1 tay:** không tồn tại — xoay vật chỉ có bằng 2 tay chụm (G8).
  Một tay chụm là cầm, không phải xoay.
- **Nghiêng/đổi độ cao camera (pitch):** cử chỉ này KHÔNG làm (xem §7 —
  ngoài phạm vi V49).

---

## 2. Cử chỉ: định nghĩa chính xác

### 2.1 Tư thế và hướng (quyết định của user, 2026-11-28 ~05:31)

> *"2 tay đẩy/kéo theo chiều sâu để xoay khung nhìn: tay phải đi tới + tay
> trái đi lui → quẹo phải; tay trái đi tới (đi vào) + tay phải đi lui (đi
> ra) → quẹo trái — như điều khiển trong phim Iron Man."*

- **Tư thế tay:** cả 2 tay **mở** (G1 — cả 5 ngón duỗi, theo phân loại
  `FingerPose` ở `handMath.ts`). Tay chụm hay nắm đều **không** kích hoạt
  cử chỉ này (xem §5).
- **"Đi tới / đi lui":** di chuyển **theo chiều sâu** — tức lại gần / ra xa
  **camera laptop** (người dùng ngồi đối diện camera). Không phải lên/xuống,
  không phải sang trái/phải trong mặt phẳng ảnh.
- **"Quẹo phải / quẹo trái":** góc nhìn quay sang phải/trái quanh bàn — tức
  camera di chuyển theo cung tròn quanh tâm bàn. "Quẹo phải" = khung nhìn
  quay sang phải (camera đi sang trái quanh bàn — xem §2.6 về quy ước dấu).
- **Tay trái / tay phải:** tay trái và tay phải **của người dùng**, sau khi
  đã qua `mirrorHandedness` (kiểu soi gương đã chốt ở lộ trình §6.8 —
  `handMath.ts:933`, dùng ở `HandTrackingController.ts:290`). Không dùng
  vị trí trái/phải trên ảnh thô, vì ảnh selfie đã lật.
- **Cả 2 tay phải cùng tham gia:** một tay đẩy/kéo một mình (tay kia đứng
  yên) **không** xoay khung nhìn. Tay đứng yên cũng là một tín hiệu: độ sâu
  của nó là mốc so sánh. Nếu chỉ có 1 tay trong khung → không có cử chỉ
  (xem §6.1).

### 2.2 Trục sâu Z lấy từ camera như thế nào

Không có cảm biến độ sâu thật. Chiều sâu là **proxy từ cỡ tay** — đúng kênh
Z của GĐ2 (Vòng 26 §2.1–§2.4), không đo thêm gì mới:

- **Cỡ tay `s`:** khoảng cách `|0−9|` (cổ tay → đốt giữa ngón giữa), tính
  bằng px trên khung video, cho **mỗi tay riêng** (slot A/B ổn định cả
  phiên theo GĐ3).
- **Tham chiếu `s_ref`:** cỡ tay lúc hiệu chuẩn 1 chạm (GĐ2); chưa hiệu
  chuẩn thì mặc định `0,19 × videoWidth` (`handMath.ts:283`). Dùng
  **s_ref riêng từng tay** nếu có (tay trái/phải cỡ khác nhau là bình
  thường); nếu chỉ có một s_ref chung thì dùng chung và ghi rõ trong doc V49.
- **Độ sâu chuẩn hoá mỗi tay:** `d = ln(s / s_ref)` — cùng công thức
  `depthFromHandSize` (`handMath.ts:335`). `d > 0` = tay gần camera hơn lúc
  hiệu chuẩn; `d < 0` = tay xa hơn. Tỉ lệ `s/s_ref` tin được trong
  `[0,4, 2,5]` (`HAND_DEPTH_RATIO_MIN/MAX`, `handMath.ts:731–732`).
- **Tín hiệu xoay (hiệu vi phân):**

  ```
  P = d_phải − d_trái        (d = ln(s / s_ref) của từng tay)
  P > 0  → tay phải gần hơn tay trái  → quẹo phải
  P < 0  → tay trái gần hơn tay phải  → quẹo trái
  ```

- **Vì sao dùng hiệu vi phân, không dùng độ sâu tuyệt đối của từng tay:**
  đây là điểm thiết kế quan trọng nhất của cử chỉ này. Hai tay cùng tiến
  lại gần camera (cả người nhoài tới) hay cùng lùi ra thì `d_phải` và
  `d_trái` cùng tăng/giảm một lượng gần bằng nhau → `P ≈ 0` → **không
  xoay**. Chỉ **chênh lệch** độ sâu giữa 2 tay mới tạo ra tín hiệu. Nhờ đó:
  - Người dùng nhoài người tới/lui (đổi độ sâu chung) không làm khung nhìn
    quay vô cớ.
  - Tay to/nhỏ khác nhau, ngồi gần/xa khác nhau đều bị trừ hết ở bước hiệu
    vi phân — chỉ còn **chuyển động tương đối** của 2 tay.
  - Đây cũng là lý do cử chỉ này **không** xung đột với Z của tay ảo
    (tay ảo vẫn đi theo từng tay; khung nhìn chỉ quay khi 2 tay lệch sâu
    ngược nhau).

### 2.3 Ngưỡng phát hiện, hysteresis, xác nhận (đề xuất — chờ tay thật hiệu chỉnh)

Mọi con số dưới đây là **đề xuất khởi đầu**, theo bậc thang của các tracker
đã có (zoom: span > 10% + giữ hướng ≥ 200 ms; twist: vùng chết 1° + xác
nhận 100 ms). Người triển khai V49 **không tune mò** các số này (Phiên 14
§1.2, KT-14-S-6): số nào cũng phải có test khóa bằng fixture + xác nhận
tay thật (M5) mới được đổi, và đổi thì ghi rõ lý do + số mới vào doc V49.

| Tham số | Đề xuất | Căn cứ / ghi chú |
|---|---|---|
| Vùng chết (deadzone) | `\|P\| < 0,05` → coi như 0 (không xoay) | Cùng bậc vùng chết Z của GĐ2: `\|ln(s/s_ref)\| < 0,05` ≈ ±5% cỡ tay (`handMath.ts:287`). Tay đứng yên mà cỡ tay nhiễu ±5% thì không được quay khung nhìn |
| Ngưỡng vào (enter) | `\|P\| ≥ 0,12` giữ liên tục | ≈ chênh lệch cỡ tay ~13% giữa 2 tay. Tương đương một tay tiến ~7 cm + một tay lùi ~7 cm ở khoảng cách ngồi thường (suy từ hệ số log 0,63 của GĐ2: `ln(1,13) ≈ 0,12`) — **con số cm này là ước lượng, phải đo lại bằng tay thật** |
| Ngưỡng ra (exit, hysteresis) | `\|P\| < 0,06` → dừng | Bằng một nửa ngưỡng vào (tỉ lệ 2:1 như pinch vào 0,30 / ra 0,45). Tránh nhấp nháy bật/tắt khi tay lượn ở ranh giới |
| Xác nhận vào | Giữ `\|P\| ≥ 0,12` **cùng dấu** liên tục **≥ 200 ms** mới bắt đầu quay | Cùng bậc zoom (giữ hướng ≥ 200 ms, `handMath.ts:999`). Không commit ngay ở khung đầu thấy tín hiệu (nguyên tắc lộ trình §2.3) |
| Xác nhận dừng | `\|P\| < 0,06` liên tục **≥ 100 ms** → dừng | Cùng bậc xác nhận buông của GĐ1 (100 ms). Dừng là giữ góc, không quay về |
| Mất tay giữa chừng | Grace **300 ms** (`HAND_LOST_GRACE_MS`, `handMath.ts:295`) như twist | Trong grace: giữ góc, không quay thêm. Hết grace mà tay chưa về → dừng hẳn, reset tracker về idle (xem §6.1) |

### 2.4 Tốc độ quay theo độ lệch tay

- **Luật tốc độ (đề xuất):** tốc độ góc tỉ lệ với độ lệch **vượt vùng chết**:

  ```
  ω = k × (|P| − 0,05)          (độ/s, chỉ tính khi |P| ≥ 0,12 đã xác nhận)
  k = 150°/s trên 1 đơn vị P    →  P = 0,12: ω ≈ 10°/s (quay chậm, chỉnh tinh)
                                  P = 0,25: ω ≈ 30°/s (quay vừa)
                                  P = 0,35: ω ≈ 45°/s (quay nhanh)
  ```

- **Kẹp tốc độ:** `|ω| ≤ 60°/s` (tức ≤ 2°/khung ở 30 fps). Cùng bậc kẹp
  twist (±3°/khung ≈ 90°/s) nhưng chặt hơn, vì **quay khung nhìn gây say
  nhanh hơn xoay vật** (xem §4.3). Quay 120° hết tối thiểu 2 s ở tốc độ tối
  đa — đủ nhanh để dùng, đủ chậm để không choáng.
- **Tăng tốc mềm:** khi mới vào trạng thái quay, tốc độ tăng tuyến tính từ
  0 lên tốc độ mục tiêu trong **~200 ms** (ramp-up); khi dừng, giảm về 0
  trong **~150 ms** (ramp-down). Không nhảy tốc độ đột ngột ở cả 2 đầu.
- **Tự dừng khi tay dừng:** tay dừng lại (P về dưới ngưỡng ra) → quay
  dừng theo sau tối đa ~150 ms (xác nhận dừng 100 ms + ramp-down). Không
  có quán tính quay tiếp sau khi tay đã dừng — khác với buông vật có quán
  tính (Q2 lộ trình): khung nhìn có quán tính sẽ làm người xem say và mất
  phương hướng.
- **Không cộng dồn phần thừa:** như twist (kẹp ±3°/khung, không cộng dồn),
  phần tốc độ vượt kẹp bị bỏ, không dồn sang khung sau.

### 2.5 Trạng thái tracker (theo mẫu `TwoHandZoomTracker` / `TwoHandRotateTracker`)

Tracker thuần mới `TwoHandViewportRotateTracker` trong `handMath.ts`,
trạng thái sống trong `stateRef` của panel cạnh `zoom`/`rotate`/`grab2`
(đúng mẫu GĐ3/GĐ5 — không nhét vào `HandIntentMachine` vốn mỗi tay một
cái):

```
idle ── 2 tay mở + |P| ≥ 0,12 cùng dấu ──▶ intent ── giữ ≥ 200 ms ──▶ rotating
  ▲                                          │                            │
  │                                          │ P đổi dấu / tay chụm/nắm   │ P < 0,06 giữ ≥ 100 ms
  │                                          ▼                            ▼
  └────────────── mất tay quá grace 300 ms ◀── (giữ góc, không quay) ──▶ idle
```

- `idle → intent`: ghi `P` lúc bắt đầu + dấu chiều lúc bắt đầu. Đổi dấu
  trong lúc `intent` → reset bộ đếm 200 ms về 0 (không lật chiều giữa
  chừng khi chưa bắt đầu quay).
- `rotating`: mỗi khung tính `ω` từ `P` hiện tại (đã qua One Euro — §4.2),
  phát delta yaw cho viewport. Đổi dấu `P` trong lúc `rotating` → **không**
  quay ngược ngay: dừng về 0 trước (qua ngưỡng ra), rồi muốn quay chiều
  ngược thì phải vào lại từ `idle` (tránh quay ngoặt đột ngột qua 0).
- `rotating + 1 tay ngừng mở (chụm/nắm/mất)` → cửa sổ kết thúc như twist:
  buông chủ động → xác nhận 100 ms; mất dấu → grace 300 ms. Chụm lại /
  mở lại trong cửa sổ → tiếp tục (neo lại mốc `P` để không nhảy góc).
- Hết cửa sổ → `idle`, panel phát `'viewport-rotate-end'` (xem §3.4).
  Góc giữ nguyên — **không có "quay về"**.

### 2.6 Quy ước dấu chiều (câu hỏi mở Q1 — phải đo bằng tay thật)

- **Đề xuất khởi đầu:** `P > 0` (tay phải tới + tay trái lui) →
  **quẹo phải**, với hằng số dấu riêng (theo mẫu `HAND_ROTATE_SIGN`):

  ```ts
  export const HAND_VIEWPORT_ROTATE_SIGN = 1; // đề xuất khởi đầu; CHỈ đổi khi M5 chứng minh ngược
  // ΔyawKhungNhìn = −P × HAND_VIEWPORT_ROTATE_SIGN × k  (dấu âm vì yaw camera
  // ngược chiều yaw vật nhìn từ trên xuống — xem rotateCameraOffset §3.1)
  ```

- **Vì sao đây là quy ước, không phải chân lý vật lý:** "quẹo phải" là cảm
  giác của người xem, phụ thuộc vào việc người dùng tưởng tượng mình đang
  **đẩy khung cảnh** hay đang **tự đi vòng quanh bàn**. Hai cách tưởng tượng
  cho dấu ngược nhau — giống hệt bài học của `HAND_ROTATE_SIGN = -1`
  (ước lượng ban đầu, chờ tay thật). Phiên 14 §4 mục 2 (CM §4.4) đã phán:
  hướng quẹo là quy ước cần dạy + đo; **nếu M5 đo thấy đa số quẹo ngược
  thì đổi chiều mapping — 1 hằng số — chứ không đổi cử chỉ**.
- **Cách đo (M5, §6.4):** 10 lần thử mỗi chiều; trước mỗi lần thử, nói
  trước với học sinh "quẹo phải" rồi xem khung nhìn có quay đúng hướng
  học sinh hiểu không. Tỉ lệ đúng chiều < 80% → xem xét đổi dấu.
- **Dạy trong hướng dẫn (S-9/S-10):** phải có 1 dòng về quy ước quẹo của
  cử chỉ này trong tài liệu giáo viên (Phiên 14 §4 mục 9) — ví dụ: "đẩy tay
  phải tới, kéo tay trái lui thì khung nhìn quẹo sang phải (như nghiêng
  người nhìn sang phải)". Câu chữ cuối do S-9/S-10 chốt sau khi M5 có số.

---

## 3. Toán quay camera

### 3.1 Cơ chế quay sẵn có — tái dùng, không viết đường thứ hai

Viewport đã có sẵn toán quay camera thuần (Vòng 7, `src/three-runtime/LabViewport3D.tsx:404–460`):

- `rotateCameraOffset(offset, yawRad, pitchRad)`: giữ `target` cố định,
  quay vector `(camera.position − target)` quanh trục Y (yaw) rồi kẹp góc
  cực; **bảo toàn độ dài vector** (khoảng cách camera không đổi).
  Quy ước dấu sẵn có: `yawRad > 0` = ngược chiều kim đồng hồ nhìn từ trên
  xuống (ArrowLeft).
- `CAMERA_MIN_POLAR_RAD = 0,05`, `CAMERA_MAX_POLAR_RAD = π/2 − 0,02`
  (khớp `orbit.maxPolarAngle`): camera không chui xuống dưới bàn, không
  lên đỉnh đầu.
- OrbitControls hiện tại (`LabViewport3D.tsx:4807–4812`): `minDistance
  0,22`, `maxDistance 12,5`, `enableDamping` (trừ máy software GL),
  `dampingFactor 0,08`. **Không có giới hạn azimuth** (`minAzimuthAngle` /
  `maxAzimuthAngle` chưa đặt) — nghĩa là chuột hiện quay 360° được; giới
  hạn góc của cử chỉ tay (§3.3) phải đặt ở **tầng tracker/sự kiện tay**,
  không đặt vào OrbitControls (để khỏi chặn chuột).

Vòng 49 **tái dùng** `rotateCameraOffset` + vòng camera-goal damp λ = 10
sẵn có (cùng cơ chế zoom tay dùng — `LabViewport3D.tsx:10253–10292`):
panel chỉ dispatch delta yaw mỗi khung; viewport cộng dồn vào
`cameraGoalPosRef`/`cameraGoalTargetRef`, không chạm trực tiếp
`camera.position` mỗi khung. Không viết đường quay camera thứ hai.

### 3.2 Tâm quay, khoảng cách, độ cao

| Thành phần | Quyết định | Lý do |
|---|---|---|
| **Tâm quay** | **Tâm bàn** `(0, BENCH_SURFACE_Y + 0,05, 0)` — cùng tâm zoom mặc định khi chưa chọn vật (handler zoom `:10275–10278`) | Phiên 14 §4 mục 2 phán rõ: tâm quay là **tâm bàn, không phải vật đang cầm** (CM-14-G-3). Quay quanh vật đang cầm sẽ làm bàn trượt khỏi khung hình; quay quanh tâm bàn thì bàn luôn ở giữa, vật nào cũng còn trong khung |
| **Khoảng cách camera** | **Giữ nguyên** (vector offset chỉ quay, không co/giãn) | Xoay khung nhìn đổi **góc**, không đổi **độ gần**. Đổi khoảng cách là việc của zoom (G7) — tách bạch 2 cử chỉ (xem §3.5) |
| **Độ cao / góc cực** | **Giữ nguyên** (pitch = 0 — chỉ yaw) | Cử chỉ chỉ có 1 bậc tự do (chênh lệch sâu 2 tay). Nghiêng camera lên/xuống là cử chỉ khác, ngoài phạm vi V49 (§7) |
| **Target của orbit** | **Giữ nguyên target hiện tại** (không ép target về tâm bàn nếu user đã pan) | Ép target sẽ giật khung hình. Chỉ có **điểm neo tính toán** là tâm bàn; nếu user đã pan target đi chỗ khác thì quay quanh target hiện tại, vẫn đúng cảm giác "quay quanh chỗ đang nhìn" |

### 3.3 Giới hạn góc (không quay xuyên bàn/kệ)

- **Giới hạn yaw:** tổng góc lệch so với **góc nhìn lúc bắt đầu phiên
  xoay** (home của phiên) bị kẹp trong **`±120°`**. Vượt giới hạn → dừng
  quay ở đúng giới hạn, không quay thêm dù tay vẫn đẩy (giữ góc ở biên,
  không bật ngược).
- **Vì sao ±120°, không phải 360°:** bàn dài 2,4 m, kệ ở lưng bàn
  (Z = −0,450 m). Quay quá 120° sẽ đưa camera ra phía sau kệ — nhìn bàn
  từ phía sau kệ, kệ che hết vật trên bàn, học sinh mất phương hướng
  (không còn biết đâu là "trước" của bàn). ±120° đủ để nhìn bàn từ 2 bên
  hông + chéo sau, vẫn thấy được mặt bàn.
- **Vì sao giới hạn tính theo phiên, không phải góc tuyệt đối:** user có
  thể đã xoay bằng chuột trước đó; kẹp tuyệt đối sẽ chặn cả chuột. Giới
  hạn phiên = home lúc bắt đầu + ±120°, reset mỗi phiên xoay mới.
- **Báo khi chạm biên:** chạm giới hạn thì hiện 1 hint (xem §4.1) "Đã xoay
  hết cỡ — thả tay ra rồi xoay ngược lại nếu muốn xem phía bên kia".
  Hint 1 lần mỗi phiên (cùng cơ chế chống spam như toast V45), không spam
  mỗi khung.
- **Góc cực (pitch):** không đổi trong cử chỉ này, nhưng kẹp sẵn có của
  `rotateCameraOffset` (0,05 … π/2 − 0,02) vẫn áp dụng — camera không bao
  giờ chui xuống dưới bàn trong bất kỳ trường hợp nào.

### 3.4 Luồng sự kiện (đề xuất tên — người triển khai V49 chốt tên cuối)

Theo mẫu zoom (`'openlab:hand-zoom'`, panel → viewport) và twist
(`'openlab:hand-rotate'` + HandEvent `'rotate'` cho App):

1. Panel (mỗi khung đang `rotating`, `deltaYawDeg ≠ 0`): dispatch
   `CustomEvent 'openlab:hand-viewport-rotate' { deltaYawDeg }`.
2. Viewport: handler cộng dồn delta vào camera goal qua
   `rotateCameraOffset` (yaw, pitch = 0), kẹp ±120° so với home phiên,
   `requestRender()`. Bỏ qua sự kiện trong **300 ms sau thao tác
   orbit/chuột thủ công** — cùng luật zoom (`LabViewport3D.tsx:10265`,
   `lastManualOrbitMsRef`) để tay không giật lại camera user vừa chỉnh.
3. Panel khi kết thúc (`rotating → idle`): dispatch
   `'openlab:hand-viewport-rotate-end'`; viewport xóa home phiên (phiên
   sau tính home mới).
4. **App (tầng logic) không cần biết cử chỉ này** — giống zoom, đây là
   thao tác **khung nhìn thuần túy**, không đổi scene, không commit logic,
   không guard. Không thêm HandEvent vào `handSession.ts`, không thêm
   trường vào `HandSessionState`. (Khác twist: twist đổi yaw vật nên phải
   qua App commit; viewport-rotate không đổi vật nào nên không cần.)
5. **Đồng bộ home phiên:** viewport là nơi duy nhất biết góc camera hiện
   tại; home phiên = góc azimuth lúc nhận delta đầu tiên của phiên.
   Panel không tự tính home (panel không biết camera đang ở đâu).

### 3.5 Tương tác với zoom 2 tay (G7) — 2 cử chỉ không được xung đột

Zoom và xoay khung nhìn **cùng cổng vào** (2 tay mở + không cầm vật) nên
đây là cặp xung đột thật — không như twist (cổng vào khác: 2 tay chụm).
Phân biệt bằng **tín hiệu trực giao**:

| | Zoom (G7) | Xoay khung nhìn (mới) |
|---|---|---|
| Tín hiệu | Khoảng cách 2 tay trong mặt phẳng ảnh (`span` = \|lm9_A − lm9_B\| trên ảnh) đổi > 10% | Hiệu vi phân độ sâu `P = d_phải − d_trái` |
| Hướng | Trong mặt phẳng ảnh (ngang/dọc) | Theo chiều sâu (ra/vào camera) |
| Hiệu ứng | Dolly (đổi khoảng cách camera) | Yaw (đổi góc camera, giữ khoảng cách) |

- **Trực giao về mặt hình học:** mở 2 tay ra (span tăng) mà giữ nguyên độ
  sâu từng tay thì `P ≈ 0` → chỉ zoom, không xoay. Đẩy 1 tay tới + kéo 1
  tay lui mà giữ nguyên khoảng cách 2 tay trên ảnh thì span ≈ const →
  chỉ xoay, không zoom. Đa số động tác thực tế tách được.
- **Trường hợp lẫn (tay di chuyển chéo — vừa mở rộng vừa lệch sâu):**
  cả 2 tracker có thể cùng vượt ngưỡng trong một cửa sổ. Quy tắc chốt
  (theo đề xuất KT ở Phiên 14 §4 mục 2 — **khóa cử chỉ đầu tiên đã
  confirm**):
  1. Tracker nào **confirm trước** (đủ 200 ms giữ hướng) thì **khóa**:
     tracker kia bị reset về `idle` và không được vào lại cho tới khi
     cả 2 tay về trạng thái trung tính (cả 2 tín hiệu dưới ngưỡng ra,
     hoặc 1 tay rời khung rồi quay lại).
  2. Nếu cả 2 confirm **cùng khung** (hiếm): **zoom thắng** — vì zoom là
     cử chỉ cũ, học sinh đã quen (GĐ3); xoay khung nhìn là cử chỉ mới,
     nhường trong trường hợp hòa.
  3. Trong lúc một cử chỉ đang `rotating`/`zooming`, cử chỉ kia **không
     được chen ngang** dù tín hiệu của nó mạnh hơn — phải đợi phiên hiện
     tại kết thúc hẳn.
- **Không đổi luật G7:** zoom vẫn chỉ chạy khi không cầm gì (lộ trình
  §3.4); hint "đang cầm vật nên chưa phóng to được" của V48 (CM-14-S-5)
  giữ nguyên, không gộp vào vòng này.
- **Test khóa phân biệt (bắt buộc, §6.3):** cùng một fixture tay, 3 cử
  chỉ (zoom / twist / viewport-rotate) phải cho ra đúng 1 hiệu ứng, 2 cái
  còn lại đứng yên — theo yêu cầu Phiên 14 §4 mục 2 ("test khóa phân biệt
  3 cử chỉ trên cùng fixture tay").

---

## 4. Phản hồi trực quan + chống say/choáng

### 4.1 Hiện gì khi đang xoay khung nhìn

Người dùng phải **luôn biết** khung nhìn đang quay, quay hướng nào, và quay
được bao xa — nếu không sẽ tưởng vật đang trượt trên bàn (ảo giác ngược:
khi camera quay, vật đứng yên trông như đang trôi). Phiên 14 §4 mục 2 yêu
cầu "dấu hiệu nhìn thấy được đang xoay khung nhìn sang phải/trái"
(CM-14-G-3, UD §4.4). Đề xuất 3 lớp phản hồi (người triển khai chọn tối
thiểu 2 trong 3, ghi rõ trong doc V49):

1. **Chip hướng trong viewport (bắt buộc):** một chip nhỏ ở góc trên
   viewport, chỉ hiện trong lúc đang xoay: mũi tên `◀ Quay trái` /
   `Quay phải ▶` + số độ lệch so với home phiên (vd. `+35°`). Chip biến
   mất ~1 s sau khi dừng. Góc lệch giúp học sinh biết mình đã quay bao xa
   và đường về là hướng nào.
2. **Dòng trạng thái trong panel camera (bắt buộc):** panel hiện
   `"Đang xoay khung nhìn sang phải — thả tay ra để dừng"` (vi + en).
   Cùng họ với dòng trạng thái zoom/cầm đã có (`HandCameraPanel.tsx:821`
   — thứ tự ưu tiên hiển thị: cầm 2 tay > neo giữ > đang zoom > đang cầm
   > lơ lửng; thêm "đang xoay khung nhìn" vào đúng vị trí ưu tiên này,
   trên "đang zoom" vì xoay khung nhìn dễ gây say hơn).
3. **Tay ảo đổi sắc thái (khuyến nghị):** trong lúc đang xoay khung nhìn,
   2 tay ảo hiện thêm viền/hào quang nhẹ khác màu tay thường (vd. viền
   tím — màu chưa dùng: xanh = chưa cầm, cam = chụm/cầm theo V46) để
   học sinh nhìn tay ảo là biết "2 tay mình đang điều khiển khung nhìn,
   không phải đang cầm vật". Không đổi màu nền tay (tránh lẫn với cam
   chụm/cầm).

**Ngoài ra (1 lần mỗi phiên, chống spam như toast V45):**

- Lần đầu tiên trong phiên học sinh kích hoạt thành công xoay khung nhìn:
  1 hint ngắn qua `notify()` sẵn có: `"Đang xoay khung nhìn — khung cảnh
  quay, vật vẫn đứng yên tại chỗ. Thả tay ra để dừng."` (vi + en). Mục
  đích: phá ảo giác "vật đang trôi" ngay lần đầu.
- Chạm biên ±120°: 1 hint `"Đã xoay hết cỡ — thả tay ra rồi xoay ngược
  lại nếu muốn xem phía bên kia."` (xem §3.3).

### 4.2 Làm mượt

- **Tầng tín hiệu:** `P` đi qua **One Euro** (cùng họ lọc panel đang dùng:
  minCutoff 1,0 Hz; β = 0 như hiện tại — không tune β khi chưa có số đo
  D-1, theo KT-14-S-7). Lọc **trước** ngưỡng vào/ra để nhiễu cỡ tay không
  làm tracker nhấp nháy intent. Lưu ý: One Euro làm chậm tín hiệu ~10–20
  ms (lộ trình §1.2) — chấp nhận được trong ngân sách < 150 ms.
- **Tầng camera:** vòng camera-goal damp λ = 10 sẵn có của viewport (cùng
  cơ chế zoom): mỗi khung panel chỉ đặt lại goal, viewport nội suy mượt
  về goal. Không đặt `camera.position` trực tiếp mỗi khung (sẽ giật).
- **Tầng tốc độ:** ramp-up ~200 ms + ramp-down ~150 ms (§2.4) — không
  nhảy tốc độ đột ngột.
- **Không dùng:** dự đoán 1 khung, Kalman filter (lộ trình §4.2 thắng 9 —
  đã cấm: tốn gấp ~2× One Euro, overshoot khi đổi hướng).

### 4.3 Chống say/choáng (motion sickness)

Quay khung nhìn là cử chỉ **dễ gây say nhất** trong các cử chỉ tay (cả
khung hình chuyển động, vật đứng yên). Các biện pháp — tất cả đều là
**giới hạn cứng**, không phải tùy chọn:

| Biện pháp | Giá trị | Lý do |
|---|---|---|
| Tốc độ tối đa | 60°/s (§2.4) | Chậm hơn twist (90°/s) vì quay cả khung hình |
| Chỉ yaw, không pitch | pitch = 0 (§3.2) | Nghiêng camera lên/xuống + quay cùng lúc gây say mạnh nhất |
| Không đổi khoảng cách trong lúc xoay | Giữ nguyên (§3.2) | Dolly + yaw cùng lúc = cảm giác "lao vào" bàn |
| Không quán tính sau khi dừng | Dừng ≤ ~150 ms (§2.4) | Khung nhìn trôi tiếp sau khi tay dừng là nguyên nhân say số 1 |
| Không quay về (snap-back) | Góc giữ nguyên khi dừng (§2.5) | Quay ngược đột ngột về home gây mất phương hướng |
| Giới hạn góc | ±120°/phiên (§3.3) | Không quay tít nhiều vòng; học sinh luôn biết đường về trong 120° |
| Dừng ngay khi mất tín hiệu tin cậy | freezeZ 1 tay → dừng (§5, §6.1) | Quay bằng tín hiệu nhiễu = quay giật cục = say |
| Dấu hiệu nhìn thấy được | Chip + panel (§4.1) | Biết mình đang quay thì ít say hơn quay mà không biết |

**Ghi rõ trong hướng dẫn giáo viên (S-9/S-10):** nếu học sinh thấy chóng
mặt thì thả tay ra (khung nhìn dừng ngay), nhìn ra chỗ khác vài giây rồi
mới xoay tiếp; không xoay liên tục nhiều vòng.

---

## 5. Quy tắc ưu tiên giữa 3 cử chỉ 2 tay

Ba cử chỉ 2 tay sau V49: **zoom (G7)** — xòe + đổi span; **twist xoay VẬT
(G8)** — chụm + vặn; **viewport-rotate (mới)** — mở + đẩy/kéo sâu ngược
nhau. Bảng quyết định đầy đủ (người triển khai V49 implement đúng bảng
này; test khóa §6.3 assert từng hàng):

| # | Trạng thái tay | Đang cầm vật? | Cử chỉ được phép | Các cử chỉ khác |
|---|---|---|---|---|
| 1 | 2 tay mở, span đổi > 10% giữ ≥ 200 ms | Không | **Zoom** | Viewport-rotate bị khóa tới khi zoom kết thúc (§3.5) |
| 2 | 2 tay mở, \|P\| ≥ 0,12 giữ ≥ 200 ms | Không | **Xoay khung nhìn** | Zoom bị khóa tới khi xoay kết thúc (§3.5) |
| 3 | 2 tay mở, cả span và P cùng vượt ngưỡng | Không | **Zoom thắng** (hòa cùng khung) | Viewport-rotate chờ phiên sau |
| 4 | 2 tay chụm (G2), vặn ψ | Có hoặc không | **Twist xoay VẬT** | Zoom + viewport-rotate đều về idle (pose chụm ⇒ `bothOpen = false` nên 2 tracker kia không vào được — cùng cơ chế panel `:647–668` + `:670–700` đã làm cho twist) |
| 5 | 2 tay mở, \|P\| ≥ 0,12 | **Có** (đang cầm) | **Không cử chỉ nào** (tay cầm thì khung nhìn đứng yên) | Đây là luật cũ: "đang cầm thì tay thứ hai bị bỏ qua" (lộ trình §3.4). Không hiện toast — im lặng như zoom-while-holding trước V48; nếu V48 đã có hint spread-while-holding thì **không** thêm hint mới ở đây, tránh 2 hint cùng lúc |
| 6 | 1 tay nắm (G4) + 1 tay chụm (G2) | Có | **Cầm 2 tay (G9)** — tay nắm là neo | Không zoom, không xoay vật, không xoay khung nhìn |
| 7 | 1 tay nắm (G4) + 1 tay mở | Không | **Không cử chỉ nào** | Tay nắm khi không cầm gì = bỏ qua (lộ trình §2.1 G4) |
| 8 | Chỉ 1 tay trong khung | — | **Không cử chỉ 2 tay nào** | Mọi tracker 2 tay về idle |
| 9 | 2 tay mở nhưng chiều sâu 1 tay **không tin** (`freezeZ`) | Không | **Không xoay khung nhìn** (zoom vẫn được — zoom không dùng Z) | Xem §6.1: điều kiện "không chạy khi depth không tin cậy / `freezeZ` đang đóng băng" (KT-14-S-15) |

**Nguyên tắc chung (Phiên 14 §4 mục 2):** xoay khung nhìn **chỉ khi không
cầm vật nào + 2 tay đều mở** (đề xuất UD); twist **chỉ khi đang cầm vật
hoặc 2 tay chụm quanh vật**; trong 2 cử chỉ cùng cổng (zoom vs
viewport-rotate) thì **khóa cử chỉ confirm trước** (đề xuất KT). Ba nguyên
tắc này không mâu thuẫn nhau — bảng trên là hợp của cả ba.

---

## 6. Trường hợp biên + kiểm định

### 6.1 Trường hợp biên (hành vi bắt buộc từng trường hợp)

| # | Trường hợp | Hành vi bắt buộc | Căn cứ |
|---|---|---|---|
| E1 | **Mất 1 tay giữa chừng** (đang xoay) | Grace 300 ms: giữ góc, không quay thêm. Tay quay lại trong grace → tiếp tục (neo lại mốc `P`). Hết grace → dừng hẳn, tracker về idle, phát `'viewport-rotate-end'` | Cùng mẫu twist (`TwoHandRotateTracker` — cửa sổ kết thúc 300 ms mất dấu / 100 ms buông chủ động, `handMath.ts:1587`) |
| E2 | **2 tay ra khỏi khung camera** | Dừng ngay (không grace — cả 2 tay đều mất thì không còn tín hiệu nào để giữ). Góc giữ nguyên. Không toast (đã có phản hồi "tay ra khỏi khung" của V46) | Fail-safe: không đoán ý định khi không thấy tay (lộ trình §3.2) |
| E3 | **Tay quá gần nhau** (span ảnh < 8% chiều rộng khung — 2 tay chập vào nhau) | Không bắt đầu phiên mới; phiên đang chạy thì dừng | 2 tay chập nhau thì landmark 2 tay lẫn nhau, `s` từng tay không còn đáng tin; cỡ tay đo sai → `P` sai → quay sai hướng. Ngưỡng 8% là đề xuất, đo lại bằng tay thật |
| E4 | **Chiều sâu không tin** (`freezeZ` 1 trong 2 tay: s nhảy > 25%/khung, lòng bàn tay xoay cạnh \|n_z\| < 0,5, tay ra khỏi khung, s/s_ref ngoài [0,4, 2,5] — `DepthTrustTracker`, `handMath.ts:821`) | **Không bắt đầu; phiên đang chạy thì dừng + giữ góc.** Mở lại chỉ khi cả 2 tay tin lại liên tục 3 khung (`HAND_DEPTH_RESTABLE_FRAMES`) — đúng luật mở lại của `DepthTrustTracker` | KT-14-S-15 (Phiên 14 §4 mục 2): điều kiện "không chạy khi depth không tin cậy". Đây là biên quan trọng nhất vì Z là kênh nhiễu nhất |
| E5 | **Tay đổi dấu P đột ngột** (đang quẹo phải, P nhảy sang âm trong 1–2 khung) | Không quay ngược ngay: dừng về 0 trước, rồi vào lại từ `idle` nếu dấu mới giữ đủ 200 ms (§2.5) | Tránh quay ngoặt đột ngột — chống say (§4.3) |
| E6 | **Tay vươn tới kệ / xa camera** (s nhỏ, s/s_ref gần 0,4) | Vẫn cho xoay nếu cả 2 tay còn trong dải tin [0,4, 2,5] và không freeze; ngoài dải → E4 | V46 cho tay ảo lên kệ; xoay khung nhìn không cấm vùng kệ — nhưng tín hiệu ở xa yếu hơn, M5 phải đo cả trường hợp tay ở xa |
| E7 | **Máy yếu** | Cổng hiệu năng 2 tay GĐ3 áp dụng nguyên vẹn: median inference GPU ≥ 40 ms trong 5 s → 2 tay không bật → cử chỉ này **không khả dụng** (đúng như zoom/twist). Thêm: nếu trong lúc xoay mà median vượt 50 ms (nấc bỏ khung) → **dừng xoay + 1 hint** "máy đang chậm nên tạm dừng xoay khung nhìn" (cùng họ toast "máy yếu" GĐ4). Không cố quay bằng tín hiệu thưa | Lộ trình §4.2 thắng 4 + §4.3. Cập nhật tay tối đa 30 Hz; nếu tần suất cập nhật tay < 15 Hz thì tạm dừng (tín hiệu cũ quá 66 ms không còn đáng tin để quay) |
| E8 | **Chuột/orbit thủ công chen ngang** | Bỏ qua delta tay trong 300 ms sau thao tác thủ công (cùng luật zoom, §3.4). Phiên tay đang chạy mà user kéo chuột → phiên tay **hủy** (về idle), chuột thắng | Tránh tay giật lại camera user vừa chỉnh bằng chuột |
| E9 | **Tay trái/phải không xác định được** (handedness NaN — MediaPipe không gán được) | Không bắt đầu phiên mới; phiên đang chạy thì dừng + giữ góc | Dấu chiều P phụ thuộc tay nào là tay phải; không biết tay nào thì không được đoán chiều (fail-safe). Ghi rõ trong doc V49 nếu trường hợp này xảy ra thường xuyên trên tay thật thì phải đổi sang mốc "tay ở phía màn hình trái/phải" — quyết sau M5, không đoán trước |
| E10 | **Chạm biên ±120°** | Dừng ở biên, giữ góc, 1 hint (§3.3). Tay đổi chiều → quay ngược lại bình thường (không cần về idle) | Biên là giới hạn mềm theo chiều, không phải khóa phiên |

### 6.2 Kế hoạch kiểm định — script mới (đề xuất)

Script mới `scripts/verify-vong49-xoay-khung-nhin.ts`, theo mẫu script
twist/zoom (pure, không cần camera — fixture landmark + `s` giả lập).
**Đề xuất 30 assert** (người triển khai chốt số cuối; mỗi assert phải có
tên + fixture rõ ràng trong doc V49):

| Nhóm | Assert (đề xuất) | Số |
|---|---|---|
| Tín hiệu `P` | P đúng dấu 2 chiều (phải tới/trái lui → +, ngược lại → −); 2 tay cùng tiến/lùi → \|P\| < 0,05 (khử common-mode); tay to/nhỏ khác nhau (s_ref khác nhau) vẫn cho cùng dấu; P không đổi khi cả người nhoài tới (d chung tăng) | 5 |
| Ngưỡng + hysteresis | Dưới 0,12 không vào intent; giữ 0,12 đủ 200 ms → rotating; 0,12 chưa đủ 200 ms mà rớt → về idle; vào rồi thì P = 0,08 vẫn quay (hysteresis), P < 0,06 đủ 100 ms → dừng | 5 |
| Tốc độ + giới hạn | ω tỉ lệ với \|P\| (3 mốc 0,12/0,25/0,35); kẹp 60°/s khi P lớn; tổng yaw kẹp ±120° (vượt → dừng ở biên); khoảng cách + độ cao camera không đổi sau khi quay (assert trên `rotateCameraOffset`: \|offset\| bảo toàn, y giữ nguyên khi pitch = 0) | 5 |
| Ưu tiên 3 cử chỉ | Fixture zoom (span đổi, P ≈ 0) → chỉ zoom; fixture viewport-rotate (P đổi, span ≈ const) → chỉ xoay khung nhìn; fixture chéo (cả 2 vượt ngưỡng) → zoom thắng nếu confirm cùng khung, tracker confirm trước khóa tracker sau; fixture twist (2 tay chụm) → chỉ xoay vật, viewport-rotate idle; đang cầm → viewport-rotate + zoom đều idle | 6 |
| Biên | Mất 1 tay → grace 300 ms rồi dừng, góc giữ nguyên; 2 tay mất → dừng ngay; freezeZ 1 tay → không bắt đầu / dừng phiên; span < 8% → không bắt đầu; handedness NaN → không bắt đầu; chuột chen ngang < 300 ms → delta tay bị bỏ qua | 6 |
| Hồi quy | Zoom không đổi kích thước thật của vật (đo bằng số đo solver/guard trước–sau — yêu cầu V48, CM §4.3, tái dùng ở đây vì cùng chạm camera goal); twist + `HAND_ROTATE_SIGN` không đổi; `rotateCameraOffset` + kẹp polar không đổi | 3 |
| **Tổng** | | **30** |

**Kiểm chứng vòng (theo mẫu mọi vòng):** script V49 mới + chạy lại script
V48/V46/V45/V44/V43 + tsc 0 + build 0 + chunk < 1.048.576 B (báo động
> 1.030.000 B; đo ngay sau build đầu) + battery toàn bộ script exit 0 +
i18n 260/0/1. Cập nhật GOAL.md + roadmap lên số V49 (không viết "Vòng
1–49" trơn nếu V42 chưa triển khai — theo mẫu GOAL V44/V45).

### 6.3 Mục đo tay thật — M5 (nhóm đo M1–M6, Phiên 14 §6.2)

M5 **xoay khung nhìn**: đo **sau V49**, cùng đợt với M1–M4/M6 (đo trước
khi sửa thì chỉ đo lại điểm hỏng đã biết). Giao thức đo (người đo ghi đầy
đủ: máy tên/CPU/RAM, ánh sáng lớp, khoảng cách ngồi, cỡ tay lớp 6/7/8,
tay trái/phải — không ghi thì số đo không tái lập được):

| Mục | Giao thức | Tiêu chí đạt (đề xuất) |
|---|---|---|
| M5a — đúng chiều | 10 lần thử mỗi chiều (20 lần tổng). Trước mỗi lần, nói trước "quẹo phải" / "quẹo trái" rồi xem khung nhìn có quay đúng hướng học sinh hiểu không | ≥ 16/20 lần đúng chiều (80%). Dưới 80% → xem xét đổi `HAND_VIEWPORT_ROTATE_SIGN` (§2.6) |
| M5b — nhầm với twist | Trong 20 lần thử M5a, đếm số lần hệ thống xoay **vật** thay vì xoay khung nhìn (hoặc ngược lại: khi học sinh twist thì khung nhìn quay) | 0 lần nhầm trong 20 lần thử. 1 lần nhầm cũng phải ghi rõ fixture gây nhầm để sửa ngưỡng/khóa |
| M5c — nhầm với zoom | 10 lần thử: học sinh làm cử chỉ xoay khung nhìn, đếm số lần hệ thống zoom thay vì xoay (và ngược lại) | ≤ 1/10 lần nhầm. Nhầm nhiều hơn → xem lại ngưỡng khóa confirm-trước (§3.5) |
| M5d — mượt + dừng đúng lúc | Học sinh xoay rồi thả tay: khung nhìn có dừng trong ~150 ms không; có say/chóng mặt không (hỏi trực tiếp); có hiện tượng vật "trôi" không | 10/10 lần dừng đúng lúc; 0 học sinh báo chóng mặt ở tốc độ thường; 0 lần ảo giác vật trôi sau khi đã đọc hint lần đầu (§4.1) |
| M5e — biên ±120° | Cố tình quay hết cỡ 1 chiều: có dừng ở biên không, hint biên có hiện không, quay ngược lại có bình thường không | Dừng đúng biên, hint hiện 1 lần, quay ngược bình thường |
| M5f — tay ở xa (kệ) | 5 lần thử xoay khi tay đang ở vùng kệ (xa camera): tỉ lệ kích hoạt thành công | Ghi số thật; nếu < 60% thì ghi rõ vào doc V49 là "xoay khung nhìn khi tay ở kệ chưa ổn định" — không tuyên bố đạt khi chưa đo |

**Làm rõ D-46 (TQ-14-S-2):** D-46 đo **xoay VẬT** ("không xoay VẬT +
có giải thích" — Phiên 14 §2.2 mục A). M5 đo **xoay KHUNG NHÌN**. Hai mục
đo khác nhau, không gộp, không thay thế nhau. Khi V49 xong, D-23–D-28
không tự động bao gồm M5 — M5 là mục đo riêng của nhóm M1–M6.

### 6.4 Tiêu chí nghiệm thu V49 (tất cả phải đạt mới chốt vòng)

1. Xoay **đúng hướng** theo quy ước §2.6 trong ≥ 80% lần thử M5a.
2. **Mượt:** không giật cục, không quay ngoặt, dừng ≤ ~150 ms sau khi tay
   dừng; 0 học sinh báo chóng mặt ở tốc độ thường (M5d).
3. **Không mất vật:** vật không đổi vị trí/góc/số đo sau khi xoay khung
   nhìn (assert hồi quy §6.2 + kiểm bằng mắt: vật vẫn ở đúng chỗ trên bàn).
4. **Không xung đột zoom:** M5c ≤ 1/10 lần nhầm; twist không bị kích hoạt
   nhầm (M5b = 0).
5. **Biên an toàn:** mất tay / freezeZ / tay quá gần nhau / máy yếu đều
   dừng + giữ góc (assert nhóm biên §6.2, 6/6 xanh).
6. Script V49 + battery + tsc/build/chunk/i18n xanh (mục §6.2).
7. Hướng dẫn trong doc V49 viết rõ "xoay KHUNG NHÌN" mọi chỗ (không viết
   "xoay" trơn — TQ-14-S-2); câu về quy ước quẹo đã chuyển cho S-9/S-10
   (§2.6).

---

## 7. Phạm vi Vòng 49 và các việc KHÔNG làm

### 7.1 Vòng 49 làm

- Tracker thuần mới `TwoHandViewportRotateTracker` (`handMath.ts`) + hằng
  số (`HAND_VIEWPORT_ROTATE_SIGN`, ngưỡng, tốc độ, giới hạn góc) + test
  khóa 30 assert (§6.2).
- Panel: tính `P` mỗi khung từ `s`/`s_ref` 2 tay, chạy tracker, dispatch
  `'openlab:hand-viewport-rotate'` / `'…-end'` (theo mẫu zoom/twist).
- Viewport: handler quay camera goal qua `rotateCameraOffset` (yaw,
  pitch = 0), kẹp ±120°/phiên, bỏ qua < 300 ms sau orbit chuột.
- Phản hồi trực quan §4.1 (chip hướng + dòng panel; viền tay ảo nếu kịp —
  nếu không kịp thì ghi rõ vào doc V49 là việc follow-up, không "sửa cho
  có").
- Hint 1 lần/phiên: lần đầu kích hoạt + chạm biên (§3.3, §4.1), vi + en.
- Doc vòng `INTL_VONG49_XOAY_KHUNG_NHIN.md` + kiểm trigger ở cuối vòng;
  GOAL.md + roadmap lên số V49.
- Đo M5 sau vòng (user/parent đo tay thật — không phải việc của code).

### 7.2 Vòng 49 KHÔNG làm

| Việc | Vì sao không làm / làm ở đâu |
|---|---|
| Xoay VẬT (twist G8) — không sửa `HAND_ROTATE_SIGN`, `TwoHandRotateTracker`, nhánh `'rotate'` | Đã có, đã kiểm định (GĐ5/Vòng 30b). Sửa dấu twist là việc của M5b nếu đo thấy twist ngược — vòng riêng, không gộp |
| Zoom 2 tay (G7) — không sửa tracker zoom, cổng 40 ms/5 s, luật G7 | Việc của V48. Chỉ **đọc** trạng thái zoom để khóa chéo (§3.5) |
| Pitch (nghiêng camera lên/xuống) bằng tay | Cử chỉ chỉ có 1 bậc tự do (chênh lệch sâu). Pitch cần cử chỉ khác — thiết kế riêng sau V49 nếu user yêu cầu |
| Pan camera bằng tay / reset về góc ban đầu bằng cử chỉ | Ngoài phạm vi. Reset góc nhìn (nếu cần) dùng chuột/phím đã có; cử chỉ reset riêng là việc follow-up, chưa thiết kế |
| "Khu vực điều khiển" (tay ảo đi vào nút/panel DOM) | Chưa định nghĩa (Phiên 14 §7.1). Xoay khung nhìn không chạm DOM |
| Cử chỉ kệ #19, N-5b (châm đèn bằng tay), WF-11, WF-01 b.1, rubric C-20, nhóm guard, S-9/S-10 | Hàng đợi sau V49 (Phiên 14 §4). Chỉ **chuyển** 1 dòng quy ước quẹo cho S-9/S-10 (§2.6), không tự sửa tài liệu giáo viên |
| Thay đổi mapping tay (Q1), hiệu chuẩn, One Euro β, commit 100 ms/lần | Thuộc GĐ4 / các vòng khác. V49 dùng nguyên các tham số hiện có |
| Web Worker inference | GĐ4 thắng 8 — chỉ làm khi đo được main-thread là nút thắt; không hứa trước |
| Đổi dấu `HAND_VIEWPORT_ROTATE_SIGN` | Chỉ đổi khi M5 đo thấy đa số quẹo ngược (§2.6) — quyết định bằng số đo, không bằng cảm giác lúc code |

### 7.3 Điều kiện dừng/hoãn V49

- Nếu tín hiệu `P` trên fixture nhiễu tới mức không phân biệt được
  "đẩy/kéo ngược chiều" với "2 tay cùng tiến/lùi" (common-mode không khử
  được — vd. `s` 2 tay nhiễu độc lập quá lớn) → **dừng, báo parent**,
  không hạ ngưỡng để "cho chạy được" (hạ ngưỡng = quay sai hướng = dạy
  sai + gây say).
- Nếu không dựng được khóa chéo zoom/viewport-rotate sạch trên máy móc
  tracker hiện có → dừng, báo parent, không mở rộng sang sửa zoom.
- Nếu chunk vượt ngưỡng báo động 1.030.000 B → dừng, báo parent (theo
  KT-14-S-3: đo chunk ngay sau build đầu tiên).

---

## 8. Câu hỏi mở cho Phiên 15 (hội đồng quyết sau V49 hoặc trước khi triển khai)

| # | Câu hỏi | Đề xuất của thiết kế này | Ai quyết |
|---|---|---|---|
| Q1 | Dấu chiều `HAND_VIEWPORT_ROTATE_SIGN` khởi đầu +1 có đúng trực giác đa số không? | Giữ +1 (phải tới/trái lui → quẹo phải) tới khi M5 chứng minh ngược thì đổi 1 hằng số (§2.6) | M5 đo tay thật (không phải hội đồng đoán) |
| Q2 | Giới hạn góc ±120°/phiên có đủ rộng không, hay nên ±135° / 360°? | Giữ ±120° (đủ nhìn 2 bên hông + chéo sau, không lộ mặt sau kệ). 360° chỉ xem xét nếu M5f + giáo viên yêu cầu xem bàn từ phía sau | Phiên 15 sau khi có M5e |
| Q3 | Tốc độ k = 150°/s/đơn vị P, tối đa 60°/s có vừa không (nhanh quá gây say, chậm quá bực)? | Giữ đề xuất; hiệu chỉnh duy nhất bằng M5d (hỏi trực tiếp học sinh có chóng mặt không) | M5 đo tay thật |
| Q4 | Có nên cho xoay khung nhìn khi đang cầm vật bằng 1 tay (tay kia mở đẩy/kéo)? | **Không** — giữ luật "đang cầm thì tay thứ hai bị bỏ qua" (bảng §5 hàng 5). Tay đang cầm vật mà khung nhìn quay sẽ làm học sinh mất vật đang cầm | Phiên 15 (nếu user yêu cầu thì thiết kế riêng, không gộp V49) |
| Q5 | Có cần cử chỉ reset góc nhìn về home (vd. 2 tay chụm rồi mở nhanh)? | **Không làm trong V49.** Dễ nhầm với tap/cầm; reset bằng chuột/phím đã có. Nếu cần thì thiết kế riêng sau khi M5 xong | Phiên 15 / user |

---

## Phụ lục A. Địa chỉ code tham chiếu (đọc lúc viết thiết kế này, 2026-11-28)

> Mọi địa chỉ dưới đây là **ảnh chụp lúc viết thiết kế**. Người triển khai
> V49 phải grep lại trước khi sửa (tiền lệ V44: `App.tsx` dời +10 dòng ở
> bản thử đầu; Phiên 14 §1.2: thiết kế V42 lệch −10 toàn bộ địa chỉ
> `App.tsx`).

| Thành phần | Địa chỉ |
|---|---|
| Twist xoay VẬT: `HAND_ROTATE_SIGN = -1`, `rotateDeltaYawDeg`, ghi chú "ước lượng" | `src/hand-tracking/handMath.ts:1420–1467` |
| `TwoHandRotateTracker` (mẫu tracker cho V49) | `src/hand-tracking/handMath.ts:1587` |
| Zoom: ngưỡng span > 10% + giữ hướng ≥ 200 ms, kẹp ±3%/khung; `TwoHandZoomTracker` | `src/hand-tracking/handMath.ts:999–1093` |
| Chiều sâu: `s_ref` mặc định, hệ số log, vùng chết; `depthFromHandSize`; `benchPointFromHand` | `src/hand-tracking/handMath.ts:283–368` |
| `DepthTrustTracker` (4 điều kiện đóng băng + mở lại 3 khung) | `src/hand-tracking/handMath.ts:821` |
| `HAND_DEPTH_RATIO_MIN/MAX = 0,4 / 2,5` | `src/hand-tracking/handMath.ts:731–732` |
| `HAND_LOST_GRACE_MS = 300`, `HAND_RELEASE_CONFIRM_MS = 100` | `src/hand-tracking/handMath.ts:295–297` |
| Panel: zoom dispatch + twist dispatch + thứ tự ưu tiên hiển thị | `src/components/hand-tracking/HandCameraPanel.tsx:647–700, :821` |
| Cổng hiệu năng 2 tay (median < 40 ms trong 5 s) | `src/components/hand-tracking/HandCameraPanel.tsx:29, :905` |
| Nhánh `'rotate'` + toast A3 (V45) | `src/hand-tracking/handSession.ts:776–902` |
| Toán camera thuần `rotateCameraOffset`, kẹp polar | `src/three-runtime/LabViewport3D.tsx:404–460` |
| Handler zoom tay (dolly, kẹp 0,28–11,5 m, bỏ qua < 300 ms sau orbit chuột, damp λ = 10) | `src/three-runtime/LabViewport3D.tsx:10253–10292` |
| OrbitControls (min/maxDistance, maxPolarAngle, damping) | `src/three-runtime/LabViewport3D.tsx:4807–4812` |
| Bàn 2,4 × 0,975 m; `BENCH_LIMIT_X_M 1,15`, `BENCH_LIMIT_Z_M 0,435`; kệ Z = −0,450 m, Y = 0,138 m | `src/three-runtime/benchMath.ts:29–41`; `src/App.tsx:1732` |
| Phiên 14: 8 câu hỏi thiết kế này phải trả lời; nhóm đo M1–M6 | `docs/implementation/hoi-dong/PHIEN_14/05-dieu-hanh-quyet-dinh.md` §4 mục 2, §6.2 |

## Phụ lục B. Lịch sử quyết định liên quan

- **2026-11-27 ~13:46 (user):** tầm nhìn tay ảo Iron Man; 2 tay xòe mở
  rộng → phóng to (tâm tại tay/vật đang chọn).
- **2026-11-27 (lộ trình):** phóng to = phóng to khung nhìn, không scale
  vật (§6.7); "AI hiểu ý định" = luật + ngữ cảnh, không model nặng (§6.9);
  zoom chỉ khi không cầm gì, luật tay đầu tiên thắng (§3.4).
- **2026-11-28 ~05:26 (user, test tay thật đầu tiên):** (5) không xoay
  không gian khi xoay tay trong không gian — điểm khởi đầu của thiết kế
  này (xem §1.2).
- **2026-11-28 ~05:31 (user, 4 quyết định thiết kế — ĐÃ CHỐT):**
  (4) 2 tay đẩy/kéo theo chiều sâu để xoay khung nhìn (phải tới/trái lui
  → quẹo phải; trái tới/phải lui → quẹo trái). Hội đồng chỉ xếp vòng,
  không quyết lại cử chỉ.
- **2026-11-28 ~07:12 (Phiên 14):** hàng đợi V45 → V46 → V42 → V48 →
  thiết kế xoay khung nhìn → V49; thiết kế phải trả lời 8 điểm (§4 mục 2);
  chốt nhóm đo M1–M6 (M5 = xoay khung nhìn); V49 ước +1–2 KB, rủi ro
  trung bình-cao (tín hiệu Z nhiễu nhất).
