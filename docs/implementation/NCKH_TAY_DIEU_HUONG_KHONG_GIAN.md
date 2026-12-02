# NCKH — Điều hướng không gian mô phỏng bằng tay (nghiên cứu viên #6)

- Ngày: 2026-11-28. Phạm vi: chỉ đọc code/doc trong `~/workspace/openlab-3d-v250-run`, chỉ viết 1 file này. Không sửa code/script/file cũ, không chạy git/push, không chạm agent V42 hay chuyên gia phân tích nguyên nhân gốc.
- Nền tảng (không viết lại): `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md` — 4 kết luận chính của file đó được dùng làm tiền đề: (1) tới kệ cần `s/sRef ≤ 0,497` + dải cao kệ kéo ngược tư thế; (2) cửa pose `'pinch'` loại chụm thật (3 ngón cuộn); (3) trễ cộng dồn ~300–500 ms qua 5 tầng; (4) cổng 2 tay (trung vị inference < 40 ms trong 5 s) có thể chưa từng mở nên zoom/xoay chết hẳn, cộng kẹp zoom ±3%/khung; xoay khung nhìn = 0 code. Tài liệu này **không kết luận lại** 4 điểm đó; nó trả lời câu hỏi riêng: **tay ảo đi được tới đâu trong không gian mô phỏng, đi bằng cơ chế nào, và còn góc chết nào**.
- Tài liệu nền khác: `HAND_ROADMAP_IRONMAN.md` (GĐ1–GĐ5), `INTL_VONG46_TAY_T1.md`, biên bản Phiên 14 `hoi-dong/PHIEN_14/05-dieu-hanh-quyet-dinh.md`, thiết kế xoay khung nhìn `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md`.
- Quy ước dùng từ (Phiên 14, TQ-14-S-2): viết rõ **"xoay VẬT"** vs **"xoay KHUNG NHÌN"**, không viết "xoay" trơn.
- Cách đọc các con số: mọi hằng số dưới đây trích từ code thật (file:dòng tại thời điểm đọc, bản V46 local). Số đo tay thật vẫn chưa có (nhóm M1–M6, Phiên 14 §6.2) — chỗ nào là suy luận từ code mà chưa đo thì ghi rõ "chưa đo".

## 0. Bản đồ 3 hệ tọa độ — phải phân biệt trước khi bàn "đi tới đâu"

Có 3 không gian khác nhau, và tay ảo chỉ sống trong không gian thứ nhất:

| # | Không gian | Đơn vị / miền | Ai sở hữu |
|---|---|---|---|
| 1 | **Tọa độ bàn (bench)** — `BenchPoint {x, z, heightM}` | mét, gốc tâm bàn, mặt bàn `BENCH_SURFACE_Y = 0,82 m` (`LabEnvironmentEngine.ts:15`) | `benchPointFromHand` (`handMath.ts:416-436`) → `openlab:hand-cursor` → tay ảo 3D |
| 2 | **Không gian camera/viewport** — vị trí + góc nhìn của camera ảo | mét + radian, target mặc định `(0; 0,87; -0,01)` (`LabViewport3D.tsx:4819`) | OrbitControls + `cameraGoalPosRef`/`cameraGoalTargetRef` (`LabViewport3D.tsx:2603-2604`) |
| 3 | **Không gian DOM** — nút/panel HTML trên trang | pixel CSS, gốc góc trên-trái cửa sổ | React/App (`src/App.tsx`), không có cầu nối nào từ (1) sang (3) — xem §4 |

Nhầm lẫn phổ biến nhất khi đọc phản hồi user: "di chuyển rộng hơn / mở cả màn hình" là yêu cầu **nhảy từ không gian (1) sang không gian (3)**, không phải nới thêm vài cm trong không gian (1). Nới clamp không bao giờ tới được nút bấm — xem §4.1.

---

## §1. Full-frame bàn + kệ sau V46 — tay ảo tới được đâu, còn chỗ nào chưa tới

### 1.1 Cơ chế map hiện tại (đọc từ code, không suy diễn)

`benchPointFromHand` (`src/hand-tracking/handMath.ts:416-436`):

```ts
x = clamp((0.5 - lm9.x) * 2 * HAND_LIMIT_X_M, ±HAND_LIMIT_X_M)   // :423
heightM = heightFromImageY(lm9.y) = clamp((0.7 - y) * 0.875, 0, 0.35) // :355, HAND_MAX_HEIGHT_M = 0.35 (:40)
zDepth = depthFromHandSize(s, sRef, currentZ)                     // :347-350: clamp(ln(s/sRef) × 0.63, ±0.4875)
z = onShelf ? -0.450 : freezeZ ? currentZ : zDepth               // :430-433, SHELF_SNAP_Z_M = -0.44
```

Hình học bàn thật (`src/three-runtime/benchMath.ts:29-61`): bàn render 2,4 × 0,975 m, nửa bàn X ±1,20 / Z ±0,4875; giới hạn **tâm vật** `BENCH_LIMIT_X/Z_M = 1,15 / 0,435` (giữ margin 5 cm cho bbox vật); giới hạn **tay** `HAND_LIMIT_X/Z_M = 1,20 / 0,4875` (V46 tách riêng, tay là con trỏ không bbox nên được tới mép). Kệ (`src/three-runtime/LabEnvironmentEngine.ts:1958-1963, :2041-2049`): **duy nhất 1 tầng**, mặt kệ cao 0,135 m trên mặt bàn (world Y ≈ 0,955 m), rộng 1,38 m (|X| ≤ 0,69 m), sâu 0,076 m, tâm Z = −0,450 m, lưng kệ sát mép sau bàn Z = −0,4875 m, khung kệ cao 0,32 m.

Bảng miền tới được sau V46 (theo code, chưa đo tay thật):

| Vùng | Tay ảo tới được? | Bằng chứng |
|---|---|---|
| Mặt bàn, X ±1,20 | Có — hết chiều rộng ảnh = hết chiều rộng bàn | `handMath.ts:423` |
| Mặt bàn, Z ±0,4875 | Có **trên lý thuyết map** — nhưng xem §1.2: Z thực tế bị nén bởi log cỡ tay (PT §3.3), tay ngồi thật chỉ chạy Z ≈ [−0,10, +0,26] m | `handMath.ts:350` |
| Kệ Z −0,450 / Y 0,138 | Có **nếu đủ điều kiện dính** (`zDepth ≤ −0,44` + cao ∈ [0,05, 0,25]) — và chính điều kiện này là cửa hỏng số 1 của PT §1.2 (cần `s/sRef ≤ 0,497`) | `handMath.ts:367-376, :430-433` |
| Trên cao, heightM tới 0,35 m | Có, tối đa 0,35 m trên mặt bàn (world Y tới 1,17 m) | `handMath.ts:40, :355` |
| Vật đang cầm | Không đi xa hơn tâm vật: vật vẫn kẹp `BENCH_LIMIT_*` qua `clampToBench` (`benchMath.ts:127-128`) — tay tới mép 1,20 nhưng vật chỉ tới 1,15 | `INTL_VONG46_TAY_T1.md §3` |

### 1.2 Năm chỗ chưa tới được (phát hiện của góc này, không trùng PT)

**N1 — "Xung quanh bàn" không tồn tại trong tọa độ bench: tay ảo không bao giờ rời khỏi hình chiếu của mặt bàn.**
X/Z đều bị clamp cứng vào hình chữ nhật bàn (`handMath.ts:423, :350`). Tay ảo chỉ chạm được *mép* bàn, không đi được ra *bên hông, phía sau hay gầm bàn* — không có tọa độ nào cho "bên cạnh bàn" trong `BenchPoint`. Câu "tay đi được xung quanh bàn" trong doc V46 §3 phải đọc là "tới được mép bàn ở mọi phía", không phải "đi vòng quanh bàn". Hệ quả: camera chuột quay 360° được (OrbitControls không đặt `min/maxAzimuthAngle` — `LabViewport3D.tsx:4811-4819`), nhưng tay không bao giờ theo được camera ra phía sau bàn; tay và camera đi hai miền khác nhau. Nếu user muốn "đi xung quanh bàn" theo nghĩa đen thì đó là việc của **xoay khung nhìn** (§3) hoặc của một miền tọa độ mới, không phải nới clamp.

**N2 — Trần cao 0,35 m: tay không với lên trên khung kệ.**
Khung kệ cao 0,32 m trên mặt bàn (`LabEnvironmentEngine.ts:1959`); tay tối đa 0,35 m — chỉ cao hơn đỉnh khung kệ đúng 3 cm. Tay không thể "với lên trên kệ" hay thao tác bất cứ thứ gì cao hơn ~35 cm trên mặt bàn (vật cao, giá treo, thiết bị dựng đứng). Trần này lấy từ ảnh Y, không phải từ cỡ tay, nên cũng không thể vượt bằng cách đưa tay lại gần camera.

**N3 — Vùng kệ không có biên X: `isShelfZone` nhận cả 2 góc sau của bàn dù kệ chỉ rộng 1,38 m.**
`isShelfZone` (`handMath.ts:372-376`) chỉ kiểm `z ≤ −0,40` + cao ∈ [0,05, 0,25] — **không kiểm X**. Tay ở (X = ±1,20; Z = −0,45) được tính là "đang ở vùng kệ" và được dính Z = −0,450, trong khi kệ thật chỉ phủ |X| ≤ 0,69 m. Đây là lỗi đối xứng với lỗi V46 đã sửa (kệ ngoài clamp Z): vùng kệ logic rộng hơn kệ render 0,51 m mỗi bên. Hậu quả thực tế: tay ở góc sau bàn có thể cầm nhầm vật trên kệ dù tay đang ở ngoài kệ (và ngược lại, `findNearestHandTarget` cho phép vật kệ làm đích ở vị trí tay không hề ở trên kệ). Sửa rẻ: thêm điều kiện `|x| ≤ 0,69` (nửa rộng kệ 1,38 m) vào `isShelfZone` + nhánh dính kệ; cần test khóa vì `isShelfZone` còn dùng ở `handSession.ts:500` (đường đáp kệ).

**N4 — Sau kệ không có gì để tới — và cũng không cần tới.**
Lưng kệ đã sát mép sau bàn (Z = −0,4875 = đúng clamp Z tay). Không có "phía sau kệ" trong không gian bench. Ghi rõ để khỏi xếp vòng sửa cho một vùng không tồn tại: nếu user nói "sau kệ" thì họ đang nói về **góc nhìn** (xoay khung nhìn nhìn bàn từ phía sau — xem §3.3), không phải vị trí tay.

**N5 — Dải chết theo chiều dọc ảnh: 65% khung hình không map ra cao.**
`heightFromImageY` (`handMath.ts:355`): cao chỉ đổi khi `lm9.y ∈ [0,30, 0,70]`; y < 0,30 bão hòa ở 0,35 m, y > 0,70 bão hòa ở 0 m. Tức **tay giơ lên 1/3 trên khung hình hoặc hạ xuống 30% dưới khung hình đều không làm vật cao thêm/thấp đi** — tay ảo "dừng" dù tay thật vẫn di chuyển. Cộng với vùng chết Z `|ln(s/sRef)| < 0,05` (`handMath.ts:297, :347`) và dải Z thực tế bị nén (PT §3.3), không gian tay *cảm nhận được* nhỏ hơn nhiều so với không gian tay *tính được*. Đây là một phần của cảm giác "di chuyển hẹp" ở test lần 2, độc lập với clamp V46.

### 1.3 Kết luận §1

V46 đã mở đúng cửa nó nhắm tới (clamp tay = mép bàn + kệ, script 95/0). Nhưng "full-frame" sau V46 vẫn là **full-frame của hình chữ nhật bàn + 1 tầng kệ**, không phải full-frame của toàn bộ không gian mô phỏng: không có bên hông/sau bàn, không trên 0,35 m, vùng kệ logic lệch khỏi kệ render ở 2 biên X, và ~65% chiều dọc khung hình là dải chết chiều cao. Ba việc thuộc về vòng tay tiếp theo (theo thứ tự rẻ → đắt): (i) thêm biên X cho vùng kệ (N3 — sửa 1 hàm + test khóa); (ii) quyết có mở trần cao hay không — chỉ mở nếu có vật nào cần với cao hơn 0,35 m, nếu không thì ghi rõ trần này là thiết kế; (iii) N1/N5 không sửa bằng clamp mà bằng thiết kế lại miền (xoay khung nhìn / map cao phi tuyến) — xem §3, §5.

---

## §2. Hành vi mép khung / ra khỏi khung — phản hồi V46 có đủ không, tay quay lại thì sao

### 2.1 Ba đồng hồ không khớp nhau (phát hiện chính của §2)

V46 thêm phản hồi mép/ra khỏi khung, nhưng hệ thống đang chạy **ba đồng hồ khác nhau cho cùng một sự kiện "mất tay"**, và chúng không đồng bộ:

| Đồng hồ | Ngưỡng | Code | Hậu quả |
|---|---|---|---|
| Grace logic mất tay | **300 ms** | `HAND_LOST_GRACE_MS = 300` (`handMath.ts:304`); hết grace → phát `'tracking-lost'` (`handMath.ts:669-670`) → App buông nhẹ vật tại chỗ (`handSession.ts:736-749`) | Vật đã rơi lúc 300 ms |
| Mờ dần tay ảo | **~500 ms + damp λ=8** | `seenRecently = now - lastSeenMs < 500` (`LabViewport3D.tsx:6365`); opacity damp về 0 với λ=8 (`:6367-6373`, hằng số thời gian ~125 ms, mờ hẳn sau ~0,5 s) | Tay ảo còn thấy được sau khi vật đã rơi |
| Toast + viền đỏ "ra khỏi khung" | **> 500 ms** | `HandCameraPanel.tsx:596-616`: `handSeenBefore && now - lastHandSeenMs > 500` → status `layout.handOutOfFrame` + 1 toast `openlab:toast` + `frameOut` → viền đỏ | Cảnh báo tới lúc tay ảo vừa mờ hẳn — đúng như doc V46 §1 mục 4 tính toán, nhưng **sau** khi vật đã rơi 200 ms |

Ba mốc này mỗi cái đều có lý do riêng (300 ms chống lơ lửng, 500 ms chống nhấp nháy 1 khung MediaPipe), nhưng ghép lại thành một trình tự ngược trực giác: **vật rơi trước, cảnh báo tới sau**. Học sinh đang cầm vật, tay trượt khỏi khung: lúc 300 ms vật rơi nhẹ xuống bàn (đúng, an toàn), lúc 500 ms mới nghe "tay bạn đã ra khỏi khung" — cảnh báo giải thích một việc đã xảy ra, không còn là cảnh báo sớm. Với trường hợp **không cầm vật** thì thứ tự này ổn (không có gì để rơi); với trường hợp **đang cầm** thì phản hồi V46 tới muộn một nhịp.

### 2.2 Lỗ hổng lớn hơn: đang cầm vật thì phản hồi "ra khỏi khung" không chạy

Đọc kỹ nhánh mất khung (`HandCameraPanel.tsx:590-616`):

```ts
if (!st.lostShown && st.slotA.intent.current === 'idle' && st.slotB.intent.current === 'idle') {
  if (st.handSeenBefore && nowMs - st.lastHandSeenMs > 500) { /* handOutOfFrame + toast + frameOut */ }
}
```

Khối này chỉ chạy khi **cả hai máy trạng thái ý định đều `idle` và chưa hiện `lostShown`**. Nhưng khi đang cầm vật mà mất tay, nhánh trên đó (`:564-575`) đã phát `'tracking-lost'`, đặt `st.lostShown = true` và hiện status `layout.handLost` ("Mất dấu tay — đã đặt vật xuống") rồi gọi `endHold()`. Hệ quả:

- **Đang cầm + tay ra khỏi khung → không có viền đỏ, không có toast `handOutOfFrame`.** Chỉ có dòng `handLost` trong panel (chữ nhỏ, ở góc dưới-phải màn hình, trong panel camera 280 px — không phải nơi học sinh đang nhìn tay ảo). Viền video đỏ (`frameOut`, `:1091, :1151`) không bao giờ bật trong trường hợp này vì `frameOutRef` chỉ được đặt trong khối bị chặn bởi `!lostShown`.
- Đây chính là trường hợp cần phản hồi nhất (vật vừa rơi khỏi tay), và cũng là trường hợp V46 §4 mô tả là "khi đang cầm → panel status thành `handLost`" như thể đã đủ — nhưng `handLost` không nói **vì sao** mất tay (ra khỏi khung? ánh sáng? tay xoay cạnh?), không nói **làm gì tiếp theo** (đưa tay vào lại rồi cầm lại), và không hiện ở viewport.
- Đề xuất sửa (vòng tay tiếp theo, rẻ): tách điều kiện — `frameOut`/toast `handOutOfFrame` được đặt **bất kể đang cầm hay không** (chỉ cần `handSeenBefore && > 500 ms`), còn status chữ thì giữ phân biệt `handLost` (đang cầm) vs `handOutOfFrame` (không cầm). Toast vẫn 1 lần/đợt (`outToastShown`, reset khi tay quay lại `:650-656`).

### 2.3 Cảnh báo mép khung: đúng hướng, nhưng mù hướng và mù viewport

- Cơ chế (`handMath.ts:381-391`): `isHandNearFrameEdge(lm9)` — landmark 9 trong 10% bất kỳ mép ảnh nào (`HAND_FRAME_EDGE_MARGIN = 0,1`); panel đổi state khi giá trị đổi (`HandCameraPanel.tsx:882-885`) → viền video amber (`:1091, :1151`).
- Hạn chế 1 — **mù hướng**: hàm trả boolean, không nói tay đang ở mép nào (trái/phải/trên/dưới). Học sinh ở mép trái nhận cùng một viền vàng như ở mép trên, không biết phải đưa tay về hướng nào. Sửa rẻ: trả về phía mép (hoặc 4 cờ) + tô viền theo phía, hoặc thêm mũi tên trong panel.
- Hạn chế 2 — **chỉ hiện trên panel camera, không hiện ở viewport**: viền amber/đỏ nằm trên khung video nhỏ ở góc dưới-phải (`fixed bottom-3 right-3`, 280 px mở / 96 px thu nhỏ — `HandCameraPanel.tsx:1083, :1129`), trong khi học sinh đang nhìn **viewport 3D ở giữa màn hình**. Tay ảo trong viewport không có dấu hiệu mép nào: nó chỉ mờ dần rồi biến mất (`LabViewport3D.tsx:6365-6373`). Đề xuất: thêm dấu hiệu mép ngay trên tay ảo (vd. tay ảo đổi viền/đậm dần khi `isHandNearFrameEdge`, hoặc một mũi tên ở mép viewport chỉ hướng tay đã đi) — cùng họ với đề xuất chip hướng của thiết kế xoay khung nhìn (§4.1 trong `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md`).
- Hạn chế 3 — **ngưỡng 10% là một số duy nhất cho cả 4 mép**, trong khi rủi ro không đối xứng: ra mép trái/phải thì X bão hòa (tay ảo dừng ở mép bàn), ra mép trên/dưới thì cao bão hòa (N5, §1.2) — nhưng mất tay theo chiều sâu (tay xa dần, nhỏ dần) thì không có mép nào báo trước cả: tay chỉ nhỏ dần rồi rơi vào `freezeZ`/mất dấu. Không có "mép sâu".

### 2.4 Tay mất dấu rồi quay lại — neo 400 ms là gì, và cái gì không quay lại được

Cần phân biệt 3 khái niệm hay bị nhập làm một:

| Khái niệm | Giá trị thật | Code |
|---|---|---|
| Grace mất tay giữa lúc cầm (logic) | **300 ms** (`HAND_LOST_GRACE_MS`) — quay lại trong grace thì tiếp tục cầm (neo lại điểm tay), quá grace thì `'tracking-lost'` → buông nhẹ | `handMath.ts:304, :633, :669-670`; `handSession.ts:736-749` |
| "Neo grab 400 ms" trong đề bài | **Không có hằng 400 ms nào trong code tay.** Con số gần nhất: tay ảo mờ hẳn sau ~500 ms (`LabViewport3D.tsx:6365` + damp λ=8), và toast ra-khỏi-khung sau > 500 ms (`HandCameraPanel.tsx:596`). Có thể đề bài nhớ nhầm 500 ms thành 400 ms, hoặc "400 ms" là thời gian mờ cảm nhận được (damp λ=8: opacity từ 0,95 về < 0,1 mất ~0,3–0,4 s). **Kết luận: không có neo 400 ms; chỉ có grace 300 ms (logic) và mờ ~500 ms (trực quan).** Vòng sau phải ghi đúng 2 số này, không dùng "400 ms" nữa. | — |
| Quay lại sau khi đã buông | **Không tự cầm lại.** Vật đã rơi theo `stepHandDrop` và nằm trên bàn/kệ; tay quay lại phải chụm lại từ đầu (cửa pose + giữ 150 ms như cầm mới). Không có trạng thái "cầm dở" nào được giữ sau `'tracking-lost'`. | `handSession.ts:736-749`; `HAND_REGRAB_WINDOW_MS = 300` (`handMath.ts:311`) chỉ ưu tiên vật vừa buông khi chụm lại < 300 ms sau buông — không phải tự cầm lại |

Chi tiết quay lại đáng chú ý:
- **Reset cờ**: tay quay lại → `lastHandSeenMs = now`, `outToastShown = false`, `frameOut = false` (`HandCameraPanel.tsx:650-656`) — đợt ra sau báo lại đầy đủ. Tốt.
- **Slot tay ổn định**: `primarySide` giữ cả phiên (`HandCameraPanel.tsx:~665-675`); tay quay lại cùng phía thì về đúng slot A/B, máy trạng thái ý định tiếp tục; nếu MediaPipe gán nhầm phía thì tay sau bị bỏ qua 1 khung (cùng nhãn trái/phải thì `bySide` chỉ giữ 1 tay). Tay quay lại **không** được "ưu tiên" gì so với tay mới vào.
- **Tay ảo quay lại không tức thì**: opacity damp λ=8 từ 0 về 0,95 mất ~0,3–0,4 s — tay thật đã vào khung nhưng tay ảo còn mờ trong ~1/3 giây đầu. Cộng với grace logic 300 ms, tổng "thời gian chết" mỗi lần tay ra/vào lại là ~0,5–0,8 s. Đo M3 phải ghi cả khoảng này, không chỉ ghi "cầm được hay trượt".
- **Hai tay**: mỗi tay có `lastSeenMs` riêng (`lastSeenMs` / `lastSeen2Ms`, `LabViewport3D.tsx:2415, :2426`) và mờ độc lập — một tay ra khỏi khung không làm tay kia mờ. Nhưng `'tracking-lost'` của tay dẫn chỉ phát khi cầm 1 tay (`HandCameraPanel.tsx:786-800`); cầm 2 tay có đường xử lý riêng (`grab2`, `:529-560`) — vòng sau kiểm tra riêng trường hợp 2 tay mất 1 tay giữa lúc cầm 2 tay (grace nào áp dụng?).

### 2.5 Kết luận §2

Phản hồi V46 **đủ cho trường hợp không cầm vật, chưa đủ cho trường hợp đang cầm** — đúng trường hợp quan trọng nhất. Thứ tự ưu tiên sửa (rẻ → đắt): (1) cho `frameOut`/toast chạy cả khi đang cầm (§2.2); (2) thêm hướng mép (trái/phải/trên/dưới) + dấu hiệu mép trên tay ảo trong viewport (§2.3); (3) ghi đúng 2 đồng hồ 300 ms / ~500 ms vào doc, bỏ con số "400 ms" (§2.4); (4) đo M3 ghi thời gian chết ra/vào lại, không chỉ tỉ lệ cầm được.

---

## §3. Camera dolly — phóng to = dolly khung nhìn, không scale vật

### 3.1 Cơ chế hiện tại (3 lớp kẹp chồng nhau)

Đường zoom tay (`LabViewport3D.tsx:10271-10304`, handler `handleHandZoom`):

1. **Tracker** (`TwoHandZoomTracker`, `handMath.ts:1066-1071, :1110-1160`): vào zoom khi 2 tay cùng `'open'` + span đổi > 10% cùng chiều ≥ 200 ms; mỗi khung `factor = span_này / span_trước`, **kẹp [0,97, 1,03]** rồi `lastSpan = span` thật — phần span đổi vượt 3%/khung bị vứt vĩnh viễn (PT §4.2, không nhắc lại chi tiết).
2. **Viewport** (`handleHandZoom`): bỏ qua factor không hợp lệ; **bỏ qua mọi zoom trong 300 ms sau khi user xoay/chỉnh camera bằng chuột** (`performance.now() - lastManualOrbitMsRef.current < 300`); kẹp tiếp factor vào **[0,9, 1,1]**; tính target = vị trí vật đang chọn (nếu có), không thì điểm giữa 2 tay ở `BENCH_SURFACE_Y + 0,05`; rồi `dollyCameraOffset(offset, 1/f, 0,28, 11,5)` và đặt `cameraGoalPosRef`/`cameraGoalTargetRef`.
3. **Vòng camera-goal** (`LabViewport3D.tsx:4912-4955`): nội suy `camera.position` + `orbit.target` về goal bằng `THREE.MathUtils.damp(..., λ=10, dt)` — hằng số thời gian ~100 ms, dừng khi cách goal < 3 mm rồi xóa goal. Đây là lớp làm mượt duy nhất của zoom tay.

`dollyCameraOffset` (`LabViewport3D.tsx:506-517`): giữ nguyên hướng offset, chỉ co/giãn độ dài về `clamp(len × factor, minDistance, maxDistance)`. **Không chạm scale vật nào** — đúng quyết định lộ trình §6.7 (phóng to vật sẽ làm sai thể tích/số đo, guard chấm sai). Vật giữ nguyên kích thước thật; chỉ camera lại gần/ra xa.

### 3.2 Giới hạn dolly — tay zoom hẹp hơn chuột zoom

| Đường | minDistance | maxDistance | Ghi chú |
|---|---|---|---|
| Zoom **tay** (`handleHandZoom`) | **0,28 m** | **11,5 m** | `LabViewport3D.tsx:10290-10294` |
| OrbitControls **chuột** | 0,22 m | 12,5 m | `LabViewport3D.tsx:4816-4817` |
| Phím PageUp/PageDown | 0,22 m (orbit.min/max) | 12,5 m | `LabViewport3D.tsx:3013-3023`, factor 0,9/lần |
| Khoảng cách camera lúc mở app | ~2,05–3,55 m (tính từ FOV 42° + tỉ lệ khung hình) | | `LabViewport3D.tsx:4297-4310` |

Tay không bao giờ zoom sát bằng chuột (0,28 so với 0,22 — chênh 6 cm, nhỏ) và không zoom xa bằng chuột (11,5 so với 12,5). Chênh lệch này nhỏ, không phải nguyên nhân "zoom yếu" (nguyên nhân chính là cổng 2 tay + kẹp ±3%/khung — PT §4). Nhưng có 2 giới hạn **không nằm ở min/max** mà đáng chú ý hơn:

- **Zoom tay đổi cả target, không chỉ khoảng cách.** Khi có vật đang chọn, target nhảy về vị trí vật đó (`:10278-10284`); khi không có, target về điểm giữa 2 tay. Mỗi lần zoom là một lần **dolly + retarget** — khung hình vừa lại gần vừa trượt ngang về phía vật. Nếu vật ở mép bàn, target trượt ~1 m trong lúc zoom; cảm giác "phóng to" lẫn với cảm giác "quay/pan sang vật". Chuột thì khác: `orbit.zoomToCursor = true` (`:4814`) — zoom lấy con trỏ chuột làm tâm, không nhảy target về vật đang chọn. Hai đường zoom có **tâm khác nhau** (vật đang chọn/điểm giữa 2 tay vs con trỏ chuột) — user đổi qua lại giữa chuột và tay sẽ thấy tâm zoom nhảy.
- **Zoom tay không có giới hạn góc nhìn riêng, nhưng cũng không có "quay về".** Dolly chỉ đổi khoảng cách; góc/pitch giữ nguyên. Không có nút "trở về góc mặc định" bằng tay — muốn về phải dùng chuột/phím hoặc preset camera (`LabViewport3D.tsx:12081-12140`, các pose sẵn có). Sau nhiều lần zoom/xoay, user tay-không có đường về ngoài việc... dùng chuột. Đây là lỗ hổng điều hướng, không phải lỗi zoom.

### 3.3 Quan hệ zoom tay ↔ orbit chuột — luật 300 ms chỉ chặn một chiều

- **Chuột → tay (có chặn):** zoom tay bị bỏ qua trong 300 ms sau thao tác orbit thủ công (`LabViewport3D.tsx:10280`). Lý do ghi trong comment: "để tay không giật lại camera người dùng vừa chỉnh".
- **Tay → chuột (không chặn):** zoom tay **không** cập nhật `lastManualOrbitMsRef` — chuột kéo ngay sau zoom tay không bị chặn gì, và OrbitControls (damping 0,08, `:4813-4814`) sẽ tiếp tục nội suy từ vị trí camera hiện tại (đang được vòng camera-goal damp λ=10 kéo về goal). Hai vòng làm mượt (goal λ=10 vs orbit damping 0,08) cùng chạm `camera.position`/`orbit.target` — nếu user vừa zoom tay vừa kéo chuột, camera nhận 2 lệnh mượt chồng nhau; goal chỉ bị xóa khi camera về < 3 mm từ goal (`:4951-4955`). Thực tế: chuột "thắng" vì OrbitControls ghi trực tiếp mỗi khung, còn goal tay vẫn còn đó sẽ kéo camera trở lại sau khi user thả chuột (trừ khi goal đã kịp xóa). Đây là một **race tay/chuột chưa được xử lý đối xứng** — thiết kế xoay khung nhìn đã đề xuất "phiên tay đang chạy mà user kéo chuột → phiên tay hủy" (E8, `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md §6.1`); zoom tay chưa có luật hủy tương đương. Đề xuất: zoom tay cũng hủy goal khi có thao tác orbit thủ công (đặt `cameraGoalPosRef = null` khi OrbitControls thay đổi do chuột), hoặc ít nhất ghi rõ luật hiện tại vào doc V48.
- **Phím (WASD pan / mũi tên xoay / PageUp-Down dolly, `LabViewport3D.tsx:2942-3023`)** là đường thứ ba chỉnh camera, không qua `lastManualOrbitMsRef` (chỉ OrbitControls cập nhật mốc này — cần grep xác nhận trước khi khẳng định: nếu phím không cập nhật mốc thì zoom tay không bị chặn 300 ms sau khi user bấm phím). Vòng sau xác minh 1 dòng này trước khi chốt luật 300 ms.

### 3.4 Xoay khung nhìn — cơ chế đã có sẵn một nửa, cử chỉ thì chưa có

- **Toán quay đã có, tái dùng được:** `rotateCameraOffset(offset, yawRad, pitchRad)` (`LabViewport3D.tsx:439-460`) — giữ target cố định, quay vector `(camera.position − target)` quanh trục Y, bảo toàn độ dài, kẹp góc cực `[0,05, π/2 − 0,02]` (không chui xuống dưới bàn). Phím mũi tên đã dùng nó (±5°/lần, Shift ±15° — `:3002-3011`). Thiết kế V49 (`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md §3.1`) chốt tái dùng đúng hàm này + vòng camera-goal damp λ=10, không viết đường quay thứ hai.
- **Cử chỉ thì bằng 0:** grep `rotateViewport` trong toàn bộ `src/` = 0 trúng (Phiên 14 kiểm lại; PT §4.4). Không tracker, không listener, không ngưỡng. Thiết kế V49 đã có đầy đủ (hiệu vi phân độ sâu `P = d_phải − d_trái`, ngưỡng vào 0,12 / ra 0,06, xác nhận 200 ms, tối đa 60°/s, giới hạn ±120°/phiên so với home phiên, tâm quay tâm bàn, bảng phân xử 3 cử chỉ 2 tay 9 hàng, chống say) — V49 chỉ việc triển khai theo, không thiết kế lại.
- **Điểm cần lưu ý khi triển khai V49 (góc điều hướng):** giới hạn ±120°/phiên tính theo **home phiên** (góc lúc bắt đầu xoay), không phải góc tuyệt đối — vì user có thể đã xoay bằng chuột trước đó; kẹp tuyệt đối sẽ chặn cả chuột. Và giới hạn này phải đặt ở **tầng tracker/sự kiện tay**, không đặt vào OrbitControls (chuột hiện quay 360° được vì không có `min/maxAzimuthAngle`) — thiết kế §3.1 đã ghi rõ, nhắc lại ở đây để người triển khai V49 không vô tình khóa chuột.

### 3.5 Kết luận §3

Dolly tay đúng nguyên tắc (không scale vật), nhưng là đường zoom **hẹp hơn, trượt target, và không đối xứng với chuột**: kẹp [0,28, 11,5] hẹp hơn chuột, target nhảy về vật đang chọn, luật 300 ms chỉ chặn tay-sau-chuột chứ không hủy goal tay-khi-chuột. Ưu tiên sửa trong V48 (theo thứ tự Phiên 14: đo cổng trước — PT §4.5): (1) đo cổng 2 tay; (2) sửa luật mất mát zoom (tích lũy phần thừa thay vì vứt); (3) trong cùng V48, ghi rõ + xử lý race goal tay/chuột (§3.3) và tâm zoom (§3.2) — 2 việc nhỏ, cùng chạm `handleHandZoom`, đừng để thành vòng riêng.

---

## §4. Mở rộng sang khu vực nút bấm DOM — chế độ con trỏ-tay→DOM chưa hề có code

### 4.1 Bằng chứng "chưa hề có code" (3 lớp, kiểm bằng grep + đọc)

1. **Không có cầu nối tọa độ:** grep `elementFromPoint` trong toàn bộ `src/` = **0 trúng**; grep `dispatchEvent(new MouseEvent` / `new PointerEvent` = **0 trúng**. Không có dòng code nào biến vị trí tay thành một lần bấm chuột DOM.
2. **Sự kiện tay chỉ có 1 listener:** `'openlab:hand-cursor'` chỉ được nghe ở `LabViewport3D.tsx:10257` (đăng ký `:10257`, hủy `:10382`). `HandCursorDetail` (`HandCameraPanel.tsx:100-121`) chỉ mang `BenchPoint` (mét, tọa độ bàn) + landmark + trạng thái cầm/chụm — **không có trường tọa độ màn hình nào** (không `clientX/clientY`, không `screenX/screenY`). Tay ảo chỉ sống trong tọa độ bàn; mọi thứ ngoài bàn đều vô hình với nó.
3. **Các nút/panel DOM nằm ngoài hệ tọa độ bench — liệt kê đầy đủ các mục tiêu cần tới được:**
   - Header/TopBar (`src/App.tsx:6628`, `headerProgressStep :436-437`) — thanh trên cùng, tiến độ bài.
   - `AssetExplorerPanel` (`App.tsx:~7050`) — panel trái: tìm/thêm dụng cụ (chế độ teacher).
   - `StudentGuidedStepPanel` (`App.tsx:~6950`, rộng 310 px, panel phải) — hướng dẫn từng bước, nút chuyển bước.
   - `HandCameraPanel` tự nó (`HandCameraPanel.tsx:1083, :1129`) — `fixed bottom-3 right-3 z-50`, 280 px (mở) / 96 px (thu nhỏ): nút thu nhỏ/mở rộng, nút bật/tắt camera.
   - Toolbar trong viewport (`LabViewport3D.tsx:12879` top-right compact toolbar; `:16932-16958` vertical right toolbar, nút mở/ẩn) — các nút này là DOM phủ trên canvas, không phải vật 3D.
   - Pills modal thu nhỏ (`App.tsx:7499`, `fixed top-16 right-3 z-40`) — khôi phục/đóng curriculum/neural/lens.
   - Toast Z2 + `notify()` — chỉ đọc, không bấm.
   - Khi `isViewportFullscreen` thì panel trái/phải bị ẩn — tập mục tiêu DOM thay đổi theo chế độ toàn màn hình.

Kết luận: Phiên 14 §7.1 đã phán đúng — V46 **không** làm "khu vực điều khiển"; đây là tính năng chưa tồn tại, không phải lỗi. Không thể "mở rộng clamp" mà tới được nút bấm.

### 4.2 Thiết kế chế độ riêng — đề xuất (để Phiên 15 quyết, không phải code)

**Nguyên tắc 0 — hai chế độ, không nhập nhằng:** tay không thể vừa cầm vật trên bàn vừa bấm nút DOM cùng lúc — 2 hệ tọa độ, 2 bộ luật, 2 phản hồi khác nhau. Chế độ phải **rõ ràng, chuyển đổi tường minh, và luôn cho biết đang ở chế độ nào**. Mọi thiết kế dưới đây tuân nguyên tắc này.

| Thành phần | Đề xuất | Lý do / căn cứ |
|---|---|---|
| **Tên chế độ** | `CURSOR` (con trỏ-tay→DOM) ↔ `BENCH` (mặc định, như hiện tại) | Tránh dùng từ "chuột" trơn — đây là con trỏ điều khiển bằng tay, không phải chuột thật |
| **Vào chế độ (entry)** | **Cử chỉ tay, không phải nút DOM** — vì đang ở chế độ bàn thì tay không bấm được nút DOM (bài toán bootstrap). Đề xuất: **1 tay mở (G1), giữ yên ở dải trên cùng của khung hình (lm9.y < 0,15) liên tục ≥ 800 ms** → vào `CURSOR`. Đồng thời giữ nút DOM "Điều khiển con trỏ" trong `HandCameraPanel` cho người dùng chuột (đường vào thứ hai, không phải đường chính). | Dải trên khung hình hiện là dải chết chiều cao (N5, §1.2: y < 0,30 bão hòa) nên dùng nó làm vùng cử chỉ không xung đột với cầm vật (vật cao nhất 0,35 m, tay ở y < 0,15 là đang giơ cao quá vật). 800 ms dài hơn mọi xác nhận hiện có (150–200 ms) để tránh vào nhầm khi tay chỉ lướt qua mép trên. **Cần Phiên 15 chốt cử chỉ vào — đây là quyết định thiết kế, không phải chi tiết code.** |
| **Ra chế độ (exit)** | 3 đường, đường nào cũng được: (a) cùng cử chỉ giữ ở dải trên ≥ 800 ms; (b) dwell/click vào chip "Về bàn" (chip luôn hiện ở góc viewport trong chế độ `CURSOR`); (c) tay ra khỏi khung > 2 s, hoặc bấm Esc, hoặc tắt camera → về `BENCH` (fail-safe). | (c) là bắt buộc: không được kẹt ở chế độ con trỏ khi mất tay — học sinh sẽ tưởng tay hỏng. 2 s dài hơn grace mất tay 300 ms để tránh thoát nhầm khi tay chỉ chớp mất 1 khung. |
| **Map X/Y ảnh → tọa độ màn hình** | `cursorX = (1 − lm9.x) × innerWidth`, `cursorY = lm9.y × innerHeight` — dùng **toàn cửa sổ**, không chỉ viewport, vì mục tiêu DOM nằm khắp trang (header, panel trái/phải, pills góc phải). Dấu `(1 − x)` là mirror soi gương đã chốt (lộ trình §6.8; X bench dùng `(0,5 − lm9.x)` — cùng chiều mirror). **Hiệu chuẩn riêng:** lần đầu vào chế độ, hiện khung "đưa tay tới 4 góc màn hình" 1 lần để đo biên thực (tay mỗi người với tới đâu trong khung camera) rồi map tuyến tính theo biên đó — thay vì giả định tay nào cũng với hết khung hình. | Map toàn cửa sổ là điểm khác biệt lớn nhất với map bench: bench map dùng hết khung hình ngang = 2,4 m bàn (tỉ lệ cố định); DOM map phải theo **cửa sổ trình duyệt** (đổi kích thước khi resize/fullscreen) nên phải tính lại trên `resize` + mỗi lần vào chế độ. Không hiệu chuẩn thì tay nhỏ/tay trẻ em không với tới nút ở góc xa. |
| **Làm mượt + tốc độ** | One Euro riêng cho cursor (minCutoff 1,0 Hz, β = 0 như panel hiện tại — không tune khi chưa có số đo, theo KT-14-S-7); kẹp tốc độ con trỏ ~1.500 px/s (tương đương kẹp tay 1,0 m/s đã có — `HAND_MAX_SPEED_XZ_MPS`); **không** dùng lại `benchPointFromHand` (nó clamp vào bàn) — viết mapper riêng `screenPointFromHand` (pure, test được như `benchPointFromHand`). | Con trỏ DOM cần mượt hơn tay ảo (mắt nhìn con trỏ trực tiếp, không qua vật trung gian); nhưng β = 0 + 1,0 Hz sẽ cho trễ ~160 ms như trục X hiện tại (PT §2.1) — đo M7 (xem §4.4) rồi mới tune. |
| **Click — 2 cơ chế, dùng 1 lúc** | (a) **Dwell (chính):** giữ con trỏ trên một nút ≥ **700 ms** → click. (b) **Chụm (phụ):** chụm (tỉ lệ < 0,30, giữ 150 ms như grab) trong lúc con trỏ trên nút → click ngay, không chờ dwell. Dwell là chính vì chụm dễ nhầm với cầm vật khi vừa chuyển chế độ; chụm là phụ cho người đã quen. | Dwell 700 ms là con số khởi đầu (dài hơn xác nhận grab 150 ms để tránh click nhầm khi tay chỉ đi ngang; ngắn hơn 1 s để không mỏi). Phải đo M7 rồi hiệu chỉnh — không tune mò. |
| **Vùng chết quanh mép panel** | (a) **Vùng chết vào (entry deadzone):** con trỏ không click được trong 12 px ngoài cùng của cửa sổ (tay ở mép khung camera là vùng nhiễu nhất — lm9 trong 10% mép đã là cảnh báo, §2.3). (b) **Vùng chết quanh mép panel:** khi con trỏ rời khỏi một panel (vd. trượt khỏi `StudentGuidedStepPanel` 310 px), giữ "đang ở panel đó" thêm 150 ms (hysteresis) rồi mới thôi highlight — tránh highlight nhấp nháy khi tay run ở mép. (c) **Nam châm (magnet):** trong 24 px quanh tâm nút, con trỏ hút về tâm nút (hiện vòng highlight) — nút nhỏ (icon toolbar ~32 px) mới bấm được bằng tay run. | Nút DOM nhỏ hơn nhiều so với vật 3D (bán kính cầm 20 cm — `bestD`): không có nam châm thì tay run ±20 px sẽ không dwell đủ 700 ms trên nút 32 px. Nam châm + dwell là cặp bắt buộc, không phải tùy chọn. |
| **Phản hồi — dấu hiệu đang ở chế độ nào (bắt buộc, 3 lớp)** | 1. **Con trỏ riêng:** một `div` `position: fixed; pointer-events: none; z-index: 100` vẽ vòng tròn + vòng tiến trình dwell (arc 0→100% trong 700 ms) — **màu tím** (màu chưa dùng: xanh = chưa cầm, cam = chụm/cầm theo V46). 2. **Chip trong viewport:** "Đang điều khiển con trỏ — giơ tay lên cao 1 giây để về bàn" (vi + en), hiện suốt chế độ `CURSOR`. 3. **Panel camera:** dòng trạng thái `layout.handCursorMode` + viền panel đổi màu tím (cùng họ viền amber/đỏ V46 — `HandCameraPanel.tsx:1091, :1151`). | Học sinh phải luôn biết tay mình đang điều khiển **cái gì** (bàn hay nút). Không có dấu hiệu này thì chụm trong chế độ `CURSOR` sẽ click nhầm nút trong lúc học sinh tưởng mình đang cầm vật — lỗi sư phạm tương đương vật lơ lửng. Màu tím phân biệt với cam chụm/cầm. |
| **An toàn — allowlist, không blocklist** | Giai đoạn 1 chỉ cho click các nút **an toàn, không phá bài**: chuyển bước hướng dẫn (tiến/lùi), mở/ẩn panel, mở rộng/thu nhỏ camera, chuyển tab explorer, chọn dụng cụ (chưa thêm vào bàn — thêm vào bàn vẫn cần xác nhận bằng chuột hoặc dwell lần 2). **Cấm ở giai đoạn 1:** xóa vật, xóa dữ liệu, đóng bài/thoát, nút "thử lại" catalog, mọi nút trong modal đồng ý/phụ huynh (N-2), nút bật/tắt camera (tránh tự tắt camera bằng tay rồi kẹt). Cấm = con trỏ đi qua thì không highlight, dwell không click, hiện hint "nút này cần dùng chuột". | Click nhầm nút phá bài (xóa vật giữa thí nghiệm) tệ hơn không bấm được nút. Allowlist là fail-safe: nút mới thêm sau này mặc định **không** bấm được bằng tay cho tới khi được đưa vào allowlist có chủ ý. |
| **Tương tác với chế độ bàn** | Vào `CURSOR` → **buông nhẹ vật đang cầm trước** (nếu đang cầm: phát `release` như buông thường, vật rơi tại chỗ — không mang vật sang chế độ con trỏ). Trong `CURSOR`, panel **không dispatch** `openlab:hand-cursor` với `BenchPoint` (hoặc dispatch `point: null`) để tay ảo ẩn đi và `handSession` không nhận `move/grab`; chỉ dispatch vị trí màn hình qua kênh mới `'openlab:hand-screen-cursor' {clientX, clientY, pinching, dwellMs}`. Ra `CURSOR` → tay ảo hiện lại, `BenchPoint` tiếp tục. | Mang vật sang chế độ con trỏ là lỗi thiết kế: vật sẽ lơ lửng trong lúc tay bấm nút. Buông trước là luật an toàn, cùng họ với "mất tay → buông nhẹ" (lộ trình §3.4). Kênh sự kiện mới tách khỏi `openlab:hand-cursor` để viewport không nhầm tọa độ màn hình thành tọa độ bàn. |
| **Kỹ thuật click** | Dùng `document.elementFromPoint(clientX, clientY)` + `el.closest('[data-hand-clickable]')` (allowlist bằng attribute, không phải class) rồi gọi `el.click()` — **không** tự dispatch `MouseEvent` tổng hợp (tránh bypass handler React `onClick` + tránh click vào phần tử đã bị `pointer-events: none`). Nút nào muốn bấm được bằng tay thì gắn `data-hand-clickable="tên"`; nút không gắn thì không bấm được. | `elementFromPoint` là API chuẩn, không cần thư viện; `data-hand-clickable` làm allowlist **nhìn thấy được trong code** (grep được, test được: script verify assert đúng tập nút có attribute). |

### 4.3 Thứ tự làm — thiết kế trước hay triển khai cùng V49?

**Khuyến nghị: thiết kế trước (vòng thiết kế riêng, song song với V42/V48 như tiền lệ thiết kế V42 viết song song V44), triển khai SAU V49 — không gộp vào V49, không triển khai cùng V49.**

| Phương án | Đánh giá |
|---|---|
| **A. Thiết kế trước, làm sau V49 (khuyến nghị)** | V49 đã có thiết kế đầy đủ + hàng đợi Phiên 14 §2.2 đã chốt (V45→V46→V42→V48→thiết kế xoay→V49). Chế độ con trỏ chạm **App-level** (state chế độ, allowlist khắp các panel, kênh sự kiện mới, `elementFromPoint`) — blast radius lớn hơn V49 (chỉ chạm `handMath` + panel + viewport). Làm song song 2 vòng cùng chạm `HandCameraPanel` dispatch + `LabViewport3D` listener sẽ xung đột merge/chuỗi kiểm định. Thiết kế viết song song được (chỉ đọc code + viết doc, như đội NCKH này), triển khai đợi V49 xong. |
| B. Triển khai cùng V49 | Không nên: V49 đã rủi ro trung bình-cao (tín hiệu Z nhiễu nhất); cộng thêm chế độ con trỏ (cử chỉ vào chưa chốt, allowlist chưa chốt, dwell chưa đo) vào cùng một vòng thì vòng đó có 2 rủi ro lớn + 2 bộ test khóa + 2 mục đo tay thật (M5 + M7) — vi phạm nguyên tắc "một vòng, một rủi ro chính" của các vòng trước. |
| C. Làm trước V49 | Không nên: V49 đã có thiết kế sẵn, chỉ chờ lượt; chế độ con trỏ chưa có thiết kế nào, chưa có quyết định của Phiên 15 về cử chỉ vào + allowlist. Đảo thứ tự sẽ hoãn một vòng đã sẵn sàng để làm một vòng chưa thiết kế. |

Thứ tự cụ thể đề xuất (để Phiên 15 chốt số vòng):
1. **Phiên 15 quyết 3 điểm** (không cần code): cử chỉ vào/ra chế độ (§4.2), tập allowlist giai đoạn 1, dwell khởi đầu 700 ms (hay 600/800 ms).
2. **Vòng thiết kế** (song song V48/V49, như thiết kế V42 song song V44): doc `THIET_KE_CON_TRO_TAY_DOM.md` — chốt mapper `screenPointFromHand`, kênh `'openlab:hand-screen-cursor'`, attribute `data-hand-clickable`, bảng allowlist, giao thức đo M7, test khóa.
3. **Vòng triển khai sau V49** (ước +2–3 KB chunk — lớn hơn V49 vì chạm nhiều panel; đo chunk ngay sau build đầu, KT-14-S-3): mapper pure + tracker dwell + con trỏ tím + chip + allowlist + script verify mới.
4. **Đo M7 sau triển khai** (xem §4.4) — không tuyên bố đạt khi chưa đo.

### 4.4 Mục đo mới M7 (đề xuất, để Phiên 15 đánh số)

| Mục | Giao thức | Tiêu chí đạt (đề xuất) |
|---|---|---|
| M7a — vào/ra chế độ | 10 học sinh: vào `CURSOR` bằng cử chỉ, rồi ra bằng cử chỉ. Ghi số lần vào nhầm (đang cầm vật mà vào chế độ) + số lần không vào được trong 3 s | ≥ 8/10 vào được trong 3 s; 0 lần vào nhầm khi đang cầm vật |
| M7b — bấm nút bằng dwell | 10 học sinh × 5 nút allowlist (chuyển bước, mở/ẩn panel, mở rộng camera, chuyển tab, chọn dụng cụ): tỉ lệ bấm đúng nút trong 3 s; số lần bấm nhầm nút bên cạnh | ≥ 8/10 bấm đúng mỗi nút; ≤ 1 lần bấm nhầm/50 lần thử |
| M7c — vùng chết/nam châm | Bấm nút icon toolbar nhỏ (~32 px) 10 lần: tỉ lệ thành công có/không có nam châm 24 px (bật/tắt bằng cờ để đo đối chứng) | Có nam châm ≥ 8/10; không nam châm ghi số thật để chứng minh nam châm cần thiết |
| M7d — không click nhầm | Học sinh di chuyển con trỏ ngang qua 5 nút cấm (xóa/đóng): số lần click nhầm | 0 lần trong 50 lần đi ngang |
| M7e — quay về bàn | Sau khi bấm nút xong, học sinh về chế độ bàn rồi cầm vật lại: thời gian từ lúc ra chế độ tới lúc cầm được vật; có bị kẹt ở chế độ con trỏ không | 10/10 về được; cầm lại được trong 5 s |

---

## §5. Điều khiển hết không gian camera — còn góc chết nào

"Khai thác hết khung camera" có 2 nghĩa, cần tách ra: (i) **tay ảo dùng hết miền map** (khung hình → bàn) — đã bàn ở §1; (ii) **camera nhận diện được tay ở mọi vị trí trong khung hình** — bàn ở §5 này. Video vào là 640×480, 30 fps (`HandTrackingController.ts:144-149, :85`).

### 5.1 Bảng góc chết (theo code + thiết kế, chưa đo tay thật)

| # | Góc chết | Cơ chế (file:dòng) | Tay ảo thấy gì / làm gì |
|---|---|---|---|
| D1 | **Tay ra ngoài khung hình** (trái/phải/trên/dưới) | MediaPipe không trả landmark → nhánh mất khung (`HandCameraPanel.tsx:529-616`) | Tay ảo mờ dần ~500 ms rồi tắt (§2.1); vật rơi sau grace 300 ms nếu đang cầm; toast sau > 500 ms. Không có dự đoán vị trí tay ngoài khung (đúng — lộ trình cấm dự đoán 1 khung, §4.2 thắng 9). |
| D2 | **Tay quá gần / to quá** — `s/sRef > 2,5` | `DepthTrustTracker`: tỉ lệ ngoài [0,4, 2,5] → `freezeZ` (`handMath.ts:800-801, :931`); cổ tay (landmark 0) ra khỏi khung → `handSizePx` NaN → `depthFromHandSize` giữ Z cũ (`handMath.ts:347-350`) | Z đóng băng ở giá trị cũ (tay ảo dừng theo chiều sâu, X/cao vẫn chạy); nếu cả bàn tay tràn khung thì mất dấu hẳn (D1). Tay trẻ em tay nhỏ thì ít gặp; người lớn đưa tay sát camera thì gặp ngay. |
| D3 | **Tay quá xa / nhỏ quá** — `s/sRef < 0,4` | Cùng `DepthTrustTracker` (`handMath.ts:800-801`); sàn 0,4 ↔ Z = −0,577 m, sâu hơn cả mép bàn — xem V46 §1 mục 5 | Z đóng băng; nhánh dính kệ cứu được **chỉ khi** `zDepth` thô đã ≤ −0,44 (`handMath.ts:430-433`) — tức cứu khi đã tới nơi, không giúp đi tới nơi (PT §1.2). |
| D4 | **Hai tay chồng nhau / quá gần nhau** — span ảnh < 8% chiều rộng khung | Thiết kế xoay khung nhìn E3 (`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md §6.1`): 2 tay chập nhau thì landmark 2 tay lẫn nhau, `s` từng tay không đáng tin → không bắt đầu phiên mới / dừng phiên đang chạy. Cùng nhãn trái/phải thì tay sau bị bỏ qua 1 khung (`HandCameraPanel.tsx:~665-675`, `bySide` map) | Tay ảo 2 có thể nhảy sang vị trí tay 1 (slot nhầm) hoặc biến mất 1 khung; zoom/twist/viewport-rotate đều dừng (đúng fail-safe). Chưa có code nào **phân biệt** 2 tay chồng nhau với 1 tay (ngoài slot theo handedness) — MediaPipe tự gán handedness, sai thì slot sai. |
| D5 | **Tay xoay cạnh / lòng bàn tay quay đi** — `\|n_z\| < 0,5` | `DepthTrustTracker` đóng băng Z (`handMath.ts:796-801`); `classifyFingerPose` vẫn tính theo tỉ lệ chuẩn hóa nên pinch ít ảnh hưởng hơn | X/cao vẫn chạy, Z đứng yên — tay ảo "trượt ngang" trong lúc tay thật đang xoay. Đúng thiết kế (thà đứng yên còn hơn nhảy lung tung — lộ trình §3.4), nhưng user cảm nhận là "tay ảo không theo tay". |
| D6 | **Tay đổi cỡ nhanh** — `\|Δs\|/s > 25%/khung` | `HAND_DEPTH_JUMP_MAX = 0,25` (`handMath.ts:796`); mở lại cần 3 khung tốt liên tiếp (`HAND_DEPTH_RESTABLE_FRAMES = 3`, `:798`) | Z đóng băng đúng lúc tay vung nhanh về phía kệ (PT §1.2). Vung tay nhanh = mất chiều sâu trong ~100 ms. |
| D7 | **Một tay che tay kia / che mặt** | MediaPipe trả 1 tay hoặc gán nhầm handedness; không có code xử lý che khuất nào trong `HandCameraPanel`/`HandTrackingController` | Tay bị che biến mất (D1) hoặc slot đổi tay (tay ảo nhảy). Không sửa được bằng code tay — chỉ giảm bằng hướng dẫn tư thế (tay không che nhau, xem S-9/S-10). |
| D8 | **Ánh sáng yếu / ngược sáng / nền rối** | Không có đo ánh sáng trong code; grace 300 ms + buông nhẹ là giảm thiểu duy nhất (lộ trình R4) | Mất tay chập chờn → grace 300 ms hết → vật rơi → tay quay lại → cầm lại — vòng lặp rơi/cầm nếu ánh sáng xấu kéo dài. Chưa đo ở ánh sáng lớp thật (Phiên 14 §6.2). |
| D9 | **Dải chết chiều cao** (y < 0,30 / y > 0,70) | `heightFromImageY` bão hòa (`handMath.ts:355`) — xem N5 §1.2 | Tay ở 1/3 trên + 30% dưới khung hình không làm vật cao/thấp thêm — **khung camera không được khai thác hết theo chiều dọc**. Đây là góc chết "mềm" (tay vẫn thấy, nhưng cử động vô nghĩa), khác D1–D8 (tay mất hẳn). |
| D10 | **Máy yếu → nấc hạ cấp** | Trung vị inference > 50 ms → bỏ khung (15 Hz); > 100 ms → CPU 320×240; > 150 ms kéo dài → 240×180 @ 15 Hz (PT §2.1) | Khung hình nhận diện **thu nhỏ** (240×180): tay ở mép khung dễ mất hơn, landmark thô hơn, 2 tay càng dễ chồng (D4). Góc chết **mở rộng** khi máy yếu — đúng lúc học sinh cần tay nhất. Chưa đo trên máy trường (M6). |

### 5.2 Thứ tự ưu tiên xử lý góc chết (cho vòng tay tiếp theo)

1. **D9 trước (rẻ, không cần tay thật):** map cao phi tuyến hoặc mở dải Y (vd. y ∈ [0,15, 0,85] thay vì [0,30, 0,70]) + test khóa — vì đây là góc chết duy nhất sửa được bằng 1 hằng số mà không đụng tín hiệu nhiễu.
2. **D2/D3/D6 cùng nhau (trung bình):** nới `HAND_DEPTH_RATIO_MIN/MAX` hay tăng `HAND_DEPTH_LOG_K` vùng xa — nhưng **chỉ sau khi có số đo M1** (s/sRef thật trên máy user), theo đúng cảnh báo PT §1.5 "không tune mò".
3. **D4 (theo V49):** ngưỡng span < 8% + luật dừng phiên đã có trong thiết kế xoay khung nhìn — triển khai cùng V49, đo M5f (tay ở xa/kệ).
4. **D1/D5/D7/D8 (không sửa bằng code):** hướng dẫn tư thế + ánh sáng trong S-9/S-10; đo M6 trên máy trường + ánh sáng lớp thật. Không xếp vòng code cho các góc chết này.
5. **D10 (GĐ4):** đo M6 trước; nếu máy trường rơi vào nấc 240×180 thì cân nhắc hạ ngưỡng cổng 2 tay (V48) thay vì "sửa" góc chết.

---

## §6. Bảng tổng hợp — 8 phát hiện, xếp theo độ chắc chắn

| # | Phát hiện | Độ chắc chắn | Bằng chứng mạnh nhất | Vòng đề xuất |
|---|---|---|---|---|
| 1 | **Đang cầm + ra khỏi khung → không có viền đỏ, không toast ra-khỏi-khung** (khối `!lostShown && idle` chặn) | **Cao** — đọc code trực tiếp | `HandCameraPanel.tsx:590-616` vs `:564-575` | Vòng tay tiếp theo (sửa 1 điều kiện) |
| 2 | **Vùng kệ logic không có biên X** — tay ở X = ±1,20, Z = −0,45 vẫn tính là "ở kệ" dù kệ chỉ \|X\| ≤ 0,69 m | **Cao** | `handMath.ts:372-376` (không kiểm X); kệ rộng 1,38 m `LabEnvironmentEngine.ts:1958` | Vòng tay tiếp theo (thêm `\|x\| ≤ 0,69` + test khóa) |
| 3 | **Ba đồng hồ mất tay không khớp: vật rơi 300 ms → tay ảo mờ ~500 ms → toast > 500 ms** | **Cao** | `handMath.ts:304`; `LabViewport3D.tsx:6365-6373`; `HandCameraPanel.tsx:596` | Vòng tay tiếp theo (ghi rõ + cho toast chạy cả khi đang cầm) |
| 4 | **Không có "neo grab 400 ms"** — chỉ có grace logic 300 ms và mờ trực quan ~500 ms; đề bài có thể nhớ nhầm 500 ms | **Cao** — grep không có hằng 400 ms nào trong code tay | `HAND_LOST_GRACE_MS = 300` (`handMath.ts:304`); `seenRecently < 500` (`LabViewport3D.tsx:6365`) | Ghi đúng 2 số vào doc vòng sau, bỏ "400 ms" |
| 5 | **Tay ảo không bao giờ rời hình chiếu mặt bàn** — "xung quanh bàn" chỉ là "tới mép bàn"; camera quay 360° nhưng tay không theo được | **Cao** | `handMath.ts:423, :350` (clamp XZ); OrbitControls không giới hạn azimuth (`LabViewport3D.tsx:4811-4819`) | Thiết kế (xoay khung nhìn V49 cover phần góc nhìn; vị trí tay quanh bàn cần miền mới nếu user thực sự muốn) |
| 6 | **Zoom tay hẹp + trượt target + race goal tay/chuột một chiều** (dolly [0,28, 11,5] vs chuột [0,22, 12,5]; target nhảy về vật đang chọn; luật 300 ms chỉ chặn tay-sau-chuột) | **Cao** | `LabViewport3D.tsx:10271-10304, :4816-4817, :4912-4955` | V48 (cùng lúc sửa luật mất mát zoom) |
| 7 | **Chế độ con trỏ-tay→DOM = 0 code** (grep `elementFromPoint` = 0; `openlab:hand-cursor` chỉ 1 listener; `HandCursorDetail` không có tọa độ màn hình) | **Chắc chắn** | `LabViewport3D.tsx:10257`; `HandCameraPanel.tsx:100-121`; grep §4.1 | Thiết kế trước (song song V48/V49) → triển khai sau V49 |
| 8 | **Dải chết chiều cao: y < 0,30 / y > 0,70 bão hòa** — 65% chiều dọc khung hình không map ra cao; tay quá gần/xa, 2 tay chồng, xoay cạnh đều đóng băng Z hoặc mất dấu | **Cao** (D9) / **Trung bình** (D2–D8, chưa đo tay thật) | `handMath.ts:355`; `handMath.ts:796-801` | D9: vòng tay tiếp theo (1 hằng số); D2/D3/D6: sau M1; D4: cùng V49; D1/D5/D7/D8/D10: đo M6, không xếp vòng code |

---

## §7. Hướng sửa ưu tiên #1 (cho Phiên 15 / vòng tay tiếp theo)

**Sửa 1 điều kiện ở `HandCameraPanel.tsx:590` — cho phản hồi "ra khỏi khung" (viền đỏ + toast `handOutOfFrame`) chạy cả khi đang cầm vật, không chỉ khi 2 máy trạng thái đều `idle`.**

Lý do chọn #1 (không phải N3 hay D9 dù chúng cũng rẻ): đây là **lỗi an toàn-cảm nhận duy nhất trong 8 phát hiện mà user sẽ gặp ngay trong tiết đầu dùng tay** — đang cầm vật, tay trượt khỏi khung, vật rơi mà không có bất kỳ dấu hiệu nào ở viewport giải thích vì sao (chỉ có dòng `handLost` nhỏ trong panel góc màn hình). Mọi phát hiện khác hoặc là sai số biên (N3: chỉ sai khi tay ở 2 góc sau bàn), hoặc là giới hạn thiết kế đã biết (N1/N2/N5), hoặc là tính năng chưa có (chế độ con trỏ — cần thiết kế trước). Sửa #1 là 1 điều kiện + test khóa, không đụng mapping/clamp/guard, không cần số đo tay thật trước, và làm cho cả 3 đồng hồ §2.1 trở nên nhất quán về mặt cảm nhận (vật rơi + cảnh báo cùng giải thích một sự kiện).

Kèm theo trong cùng vòng (không mở vòng riêng): thêm biên X cho vùng kệ (phát hiện #2 — 1 điều kiện trong `isShelfZone` + test khóa) và ghi đúng 2 đồng hồ 300 ms / ~500 ms, bỏ "400 ms" (phát hiện #4 — chỉ sửa doc). D9 (mở dải Y chiều cao) để vòng sau vì nó đổi cảm giác map cao và cần test khóa riêng.

---

## §8. Những gì tài liệu này KHÔNG kết luận (cần đo tay thật)

- Dấu map chiều sâu có ngược trực giác user không ("đưa vào = đi vào trong Z−") — cần câu hỏi 30 giây M3 (PT §3.2, §6.2). Tài liệu này không lật dấu.
- Cổng 2 tay có mở trên máy user không; trung vị inference + `latencyMs` — cần HUD `?perf=1` (PT §6.1). Mọi bàn về gain zoom/xoay trước khi có 4 số này đều vô nghĩa (PT §4.5).
- Dwell 700 ms, ngưỡng nam châm 24 px, vùng chết 12 px, cử chỉ vào chế độ con trỏ (giữ tay ở dải trên ≥ 800 ms) — toàn bộ là **đề xuất khởi đầu** (§4.2), chờ Phiên 15 chốt + đo M7 mới được đổi.
- Giới hạn góc xoay khung nhìn ±120°/phiên, tốc độ 60°/s — đã chốt trong thiết kế V49, chờ đo M5 (không phải kết luận của tài liệu này).
- Mọi con số "cảm nhận" (tay ảo mờ trong ~0,3–0,4 s, thời gian chết ra/vào lại ~0,5–0,8 s) là suy từ hằng số damp/grace, chưa đo bằng tay thật — đo M3 ghi số thật rồi hiệu chỉnh.

## §9. Nguồn trích dẫn (file:dòng tại thời điểm đọc, bản V46 local)

- `src/hand-tracking/handMath.ts` — `:40` trần cao; `:297, :347-350` map Z + vùng chết; `:355` map cao; `:372-376` `isShelfZone`; `:381-391` mép khung; `:416-436` `benchPointFromHand`; `:304, :669-670` grace 300 ms; `:796-801` `DepthTrustTracker`; `:1009-1046` cổng 2 tay; `:1066-1071, :1110-1160` zoom tracker.
- `src/three-runtime/benchMath.ts` — `:29-33` nửa bàn; `:40-41` giới hạn tâm vật; `:53-54` giới hạn tay; `:60-61` kệ.
- `src/three-runtime/LabEnvironmentEngine.ts` — `:15` mặt bàn 0,82 m; `:1958-1963` kệ (1 tầng, rộng 1,38 m); `:2041-2049` mặt kệ.
- `src/three-runtime/LabViewport3D.tsx` — `:439-460` `rotateCameraOffset`; `:506-517` `dollyCameraOffset`; `:2942-3023` phím camera; `:4297-4310` camera lúc mở app; `:4811-4819` OrbitControls; `:4912-4955` vòng camera-goal λ=10; `:6365-6373` mờ tay ảo; `:10204-10257` listener `openlab:hand-cursor`; `:10271-10304` `handleHandZoom`.
- `src/components/hand-tracking/HandCameraPanel.tsx` — `:100-121` `HandCursorDetail`; `:197-200` state mép khung; `:529-616` nhánh mất khung; `:650-656` reset khi tay quay lại; `:882-885` cảnh báo mép; `:1091, :1151` viền video; `:1083, :1129` vị trí panel.
- `src/hand-tracking/handSession.ts` — `:319-328` đích kệ; `:500, :521` đáp kệ; `:736-749` buông/tracking-lost.
- `src/App.tsx` — `:6700` `HandCameraPanel`; `:~6950` `StudentGuidedStepPanel` (310 px); `:~7050` `AssetExplorerPanel`; `:7499` pills modal.
- Doc: `PT_NGUYEN_NHAN_TAY_THAT_V46.md` §1–§6; `INTL_VONG46_TAY_T1.md` §1–§3; `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` §2–§6; Phiên 14 `05-dieu-hanh-quyet-dinh.md` §2.3, §4, §6.2, §7.1.
