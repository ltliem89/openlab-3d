# NCKH — Tay: CHIỀU SÂU (map độ to tay → Z)

- Vai trò: nghiên cứu viên #3 — CHIỀU SÂU, đội nghiên cứu điều khiển vật thể +
  không gian mô phỏng OpenLab 3D.
- Ngày: 2026-11-28. Bản sao làm việc: `~/workspace/openlab-3d-v250-run`
  (local only, chưa push). Chỉ đọc code/doc, chỉ viết file này.
- Nền tảng (không viết lại): `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md`
  (418 dòng, 4 kết luận chính đã kiểm chứng bằng code) — file này chỉ đào sâu
  **một góc: chiều sâu**, và chỉ dùng các kết luận của file đó làm điểm xuất phát.
- Tài liệu đã đọc: `HAND_ROADMAP_IRONMAN.md` (GĐ1–GĐ5, Q1–Q5),
  `INTL_VONG26_HAND_DEPTH_DESIGN.md` (thiết kế chiều sâu gốc, Vòng 26),
  `INTL_VONG46_TAY_T1.md` (V46 §1 mục 5, §3, §5.1/§5.7),
  `hoi-dong/PHIEN_14/05-dieu-hanh-quyet-dinh.md` (§2.3 V46, §6.2 nhóm đo M1–M6),
  `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` (chỉ để ghi nhận phụ thuộc dấu Z, xem §8).
- Code đã đọc (bằng chứng `file:dòng` trong toàn file này):
  `src/hand-tracking/handMath.ts` (map Z, `DepthTrustTracker`, kệ, pose),
  `src/three-runtime/benchMath.ts` (hình học bàn/kệ),
  `src/components/hand-tracking/HandCameraPanel.tsx` (`trackHand`, hiệu chuẩn,
  `filterZ`, `clampHandDelta`),
  `src/hand-tracking/handSession.ts` (`findNearestHandTarget`, `createHandDropSession`),
  `src/App.tsx:1732–1762` (reconcile kệ — vị trí X/Y/Z thật của vật trên kệ),
  `scripts/verify-vong26-hand-depth.ts`, `scripts/verify-vong46-tay-t1.ts`,
  `scripts/verify-vong33-a2-shelf.ts` (các khóa kiểm định hiện hành).

## §0. Kết luận trước (đọc 1 phút)

1. **Dấu map chưa được quyết bằng tay thật — và lật dấu một mình không sửa
   được gì.** Code hiện tại: tay to ra (lại gần camera) → Z+ (về phía người
   xem, mép trước bàn). Lời user 2 lần test ("tay đưa vào to ra thì tay ảo
   phải đi vào") đọc theo nghĩa tự nhiên nhất là Z− (đi sâu vào trong, về
   phía kệ) — ngược code. Nhưng "đi vào" còn một cách đọc khác ("đi vào phía
   mình" = Z+, đúng code hiện tại), và quyết định GĐ1/Q1 ("tay lại gần = vật
   lại gần") được chốt **trước khi có bất kỳ lần test tay thật nào**. Vì vậy
   bắt buộc thí nghiệm 30 giây (§1.4) **trước** khi lật dấu.
2. **Dải Z bị nén là lỗi cấu trúc, không phải lỗi hiệu chuẩn.** Với tư thế
   ngồi thật (tay cách camera 40–70 cm) và `HAND_DEPTH_LOG_K = 0,63`, Z chỉ
   chạy được **0,35 m trên tổng 0,975 m sâu bàn (36%)**; kệ (−0,45 m) cần tay
   ở **~121 cm** khỏi camera — sau lưng người ngồi. Mọi cách chỉnh một điểm
   `sRef` chỉ **trượt** cửa sổ 0,35 m đó đi chỗ khác, không mở rộng nó.
3. **Tăng hệ số log toàn cục không cứu được kệ.** Muốn kệ vào tới 70 cm thì
   cần K ≈ 2,5 — lúc đó nhiễu cỡ tay ±5% thành nhiễu Z ±0,125 m, vùng chết
   thành ±0,125 m, tay gần bị kẹp bão hòa ngay. Kệ chỉ tới được bằng **dính
   kệ theo X + cao** (mặt phẳng kệ đã biết), không phải bằng gain.
4. **V46 §5 đã cứu "đích đến" của kệ nhưng chưa cứu "hành trình".**
   Nhánh dính kệ trong `benchPointFromHand` chạy trên độ sâu thô bất chấp
   `freezeZ` — nhưng chỉ khi `zDepth ≤ −0,44` **và** cao trong [0,05, 0,25]
   **cùng một khung**, trong khi tay đang với ra kệ thì Z vẫn đóng băng
   (không có phản hồi tiến dần), và bước nhảy dính kệ còn bị `filterZ`
   0,5 Hz + kẹp tốc độ 1,0 m/s kéo dài thêm ~0,3–1,0 s.
5. **Phương án tổng hợp đề xuất (§5): giữ nguyên dấu cho tới khi thí nghiệm
   30 giây ngã ngũ; hiệu chuẩn 2 điểm (gần + xa) thay cho 1 điểm `sRef`;
   dính kệ theo X (gần vật kệ thật) + cao (dải nới [0,03, 0,32] m) thay vì
   chỉ theo Z sâu; tách lý do đóng băng Z và cho "ý định lên kệ" vượt qua
   đóng băng do xoay lòng bàn tay/ra mép khung.**

---

## §1. (a) Dấu map hiện tại vs trực giác user

### 1.1 Code hiện tại làm gì — bằng chứng

`src/hand-tracking/handMath.ts:344–351` (`depthFromHandSize`):

```ts
r = Math.log(s / sRef);
if (Math.abs(r) < HAND_DEPTH_DEADZONE) return currentZ;   // HAND_DEPTH_DEADZONE = 0,05 (:297)
return clamp(r * HAND_DEPTH_LOG_K, -HAND_LIMIT_Z_M, HAND_LIMIT_Z_M);
// HAND_DEPTH_LOG_K = 0,63 (:295); HAND_LIMIT_Z_M = 0,4875 (benchMath.ts:54)
```

`s > sRef` (tay to ra = lại gần camera) → `r > 0` → **Z+**. Comment ngay trên
hàm (:341–343) viết rõ: "s > s_ref (tay gần hơn lúc hiệu chuẩn) → Z+ (vật
tiến về phía người xem)". X và cao không dính tới dấu này:
`benchPointFromHand` (:416–436) — X từ `lm9.x`, cao từ `lm9.y`
(`heightFromImageY`, :353–356: `cao = (0,7 − y) × 0,875`).

Quy ước trục bàn (benchMath.ts:29–33): bàn rộng 2,4 m × sâu 0,975 m;
**Z+ = mép gần (phía người xem/người ngồi), Z− = mép xa (phía kệ)**; kệ ở
`SHELF_Z_M = −0,45`, `SHELF_Y_M = 0,138` (benchMath.ts:60–61;
App.tsx:1732–1733: vật kệ "sát mép sau bàn (Z = −0,450 m)").

Vậy hiện tại: **tay tiến lại gần camera → tay ảo/vật tiến về phía người ngồi
(mép trước)**. Đây chính là quyết định đã chốt ở Vòng 26 §2.1–§2.2 và
`HAND_ROADMAP_IRONMAN.md` §6.1 Q1: "tay lại gần = vật lại gần", "tay kéo về
phía mình = vật tiến lại gần".

### 1.2 Hai cách đọc "tay đưa vào to ra thì tay ảo phải đi vào"

Lời user được ghi lại ở 2 lần test (PT_NGUYEN_NHAN §0/§3.2):

| Lần test | Lời user (nguyên văn theo hồ sơ) |
|---|---|
| Lần 1, 28/11 ~05:26, bản V43 | "tay đưa vào thì tay ảo phải đưa vào theo" |
| Lần 2, 28/11 ~17:17, bản V46 | "tay đưa vào to ra thì tay ảo phải đi vào" |

Cụm "to ra" ở lần 2 khóa chặt nghĩa vật lý: tay **to ra trong khung hình =
lại gần camera** (cỡ tay `s` tăng). Chỉ còn mơ hồ ở "đi vào":

- **Cách đọc B1 — "đi vào" = đi sâu vào trong cảnh (Z−, về phía kệ).**
  Đây là nghĩa tự nhiên nhất của "vào" khi nhìn một cảnh 3D trên màn hình:
  "vào trong" = vào sâu trong màn hình, ra xa người xem. Lần 1 nói "đưa vào
  theo" — tay thật "đưa vào", tay ảo "đưa vào theo" cùng hướng — cũng khớp
  B1 nếu "đưa vào" ngoài đời là đẩy tay về phía trước (ra xa khỏi người,
  về phía laptop/màn hình). **B1 ⇒ code hiện tại ngược dấu.**
- **Cách đọc B2 — "đi vào" = đi vào phía mình (Z+, về phía người xem).**
  "Đưa tay vào" có thể được hiểu là đưa tay vào **khung làm việc / vào gần
  mình** — tay to ra thì vật "vào" tới gần mình. **B2 ⇒ code hiện tại đúng
  dấu.** Đây cũng chính là cách đọc mà thiết kế Vòng 26 đã ngầm chọn
  ("tay kéo về phía mình = vật tiến lại gần", Vòng 26 §2.1).
- Cách đọc B3 (yếu hơn, ghi để loại trừ): "đưa vào" = đưa tay **vào trong
  khung hình** (từ ngoài khung vào) — tay ảo "đi vào" = xuất hiện/đi vào
  khung mô phỏng. Lần 2 có "to ra" nên B3 không phải ý chính; không dùng B3
  để quyết dấu.

### 1.3 Vì sao B1 nặng ký hơn — nhưng vẫn chưa đủ để lật dấu ngay

Ba lý do nghiêng về B1:

1. **Ngôn ngữ:** trong cả 2 lần test user đều dùng động từ "đưa vào / đi
   vào", không lần nào dùng "lại gần / về phía mình / ra ngoài". Nếu ý user
   là vật tiến về phía mình, cách nói tự nhiên là "tay ảo phải lại gần /
   ra phía mình" — user không nói vậy. (Bằng chứng ngôn ngữ, không phải
   bằng chứng đo — xem §1.4.)
2. **Hình học cơ thể:** người ngồi trước laptop, camera nhìn thẳng mặt
   (HAND_ROADMAP §0). Tay ở giữa người và laptop. **Đẩy tay về phía trước
   (ra xa khỏi người, về phía laptop) = tay lại gần camera = to ra.**
   Bàn mô phỏng là phần kéo dài của mặt bàn thật trước mặt user: đẩy tay về
   phía trước trên mặt bàn thật thì tay đi **sâu vào trong bàn = Z−**.
   Code hiện tại map cú đẩy về phía trước đó thành Z+ (về phía người) —
   tức **ngược hướng đẩy thật**. Mô hình tâm lý của Vòng 26 ("màn hình là
   cửa sổ, tay lại gần camera = tay chui ra khỏi màn hình về phía người
   xem") cũng tự nhất quán, nhưng nó đòi hỏi user tưởng tượng mình đang
   **nhìn xuyên qua** màn hình thay vì **đẩy tay trên mặt bàn** — và lời
   user 2 lần đều nói theo mô hình mặt bàn, không phải mô hình cửa sổ.
3. **Quyết định Q1 chưa từng được kiểm bằng tay thật.** Vòng 26 §6.2 và
   HAND_ROADMAP §8.2 đều ghi rõ phần kiểm bằng tay thật là "bắt buộc sau
   merge" và tới nay vẫn "chưa đo" (Phiên 14 §0: bảng "chưa đo" 46/46).
   Tiêu chí GĐ2 ("kéo tay về phía mình 20 cm → vật tiến lại ~20 cm",
   HAND_ROADMAP §5 GĐ2) thực chất **mã hóa sẵn đáp án B2 vào tiêu chí
   kiểm** — nếu B1 mới đúng thì tiêu chí đó sai, không phải code sai. Một
   quyết định thiết kế chưa đo không được dùng làm bằng chứng chống lại lời
   user đã đo bằng tay thật 2 lần.

Ba lý do chưa đủ để lật dấu ngay:

1. B2 vẫn là một cách đọc tiếng Việt hợp lệ, và toàn bộ test khóa hiện hành
   khóa theo B2 (Vòng 26 §6.1: "`s/sRef = 2` → Z = +0,435"; script
   `verify-vong26-hand-depth.ts:176–177` kẹp ±0,4875 theo dấu hiện tại;
   `verify-vong46-tay-t1.ts:226–230` assert `depthFromHandSize(100·e) =
   +HAND_LIMIT_Z_M`). Lật dấu là lật cả chùm khóa + doc Q1 + tiêu chí GĐ2
   — rẻ về code (1 dòng) nhưng đắt về kiểm định nếu lật sai.
2. **Lật dấu không sửa được kệ hay dải nén — nó chỉ đổi đầu nào bị kẹt**
   (xem §1.5 và §2.5). Lật vội mà không kèm mở dải sẽ chỉ dời phàn nàn từ
   "không tới được kệ" sang "không tới được mép trước".
3. Lời user là phản hồi cảm giác sau 2 buổi test ngắn, chưa có giao thức
   hỏi–đáp tách kỳ vọng khỏi quan sát (xem §1.4 bước 0–1). Một thí nghiệm
   30 giây đúng cách rẻ hơn mọi vòng sửa sai dấu.

### 1.4 Thí nghiệm xác nhận 30 giây — làm TRƯỚC khi lật dấu

**Nguyên tắc:** hỏi **kỳ vọng trước khi cử động** (tránh quan sát dẫn dắt
câu trả lời), rồi mới hỏi **quan sát**, rồi hỏi **chiều ngược** để kiểm tra
nhất quán. Làm trên bản V46 local, máy user, camera laptop thường dùng,
ngồi tư thế bình thường, không cầm vật, đã hiệu chuẩn (ghi lại `sRef`).

| Bước | Làm gì (người hướng dẫn đọc đúng câu này) | Ghi gì |
|---|---|---|
| 0. Kỳ vọng | "Khi bạn đưa tay thẳng về phía laptop, tay to dần lên trên màn hình, bạn **muốn** tay ảo đi đâu? **A: tiến về phía bạn, ra mép trước bàn. B: đi sâu vào trong, về phía kệ.**" | A hay B (hỏi TRƯỚC khi tay cử động) |
| 1. Quan sát, chiều tới | "Giữ tay ở giữa khung, giữ nguyên độ cao, từ từ đưa tay về phía laptop trong ~2 giây, **nhìn tay ảo trong mô phỏng, không nhìn tay thật**. Vừa rồi tay ảo đi về phía bạn hay đi sâu vào trong?" | Về phía bạn / sâu vào trong |
| 2. Chiều ngược | "Giờ kéo tay về phía ngực, tay nhỏ dần lại. Lần này tay ảo đi đâu? Có ngược với lần trước không?" | Hướng + có ngược không |
| 3. Đối chứng X | "Đưa tay sang trái. Tay ảo sang trái hay sang phải?" | Trái/phải (kiểm tra user hiểu cách trả lời + mirror X đúng; nếu X đã ngược thì mọi câu trên đều nghi ngờ) |

**Cách đọc kết quả và quyết định (ghi sẵn, không quyết lại lúc đo):**

| Kỳ vọng (bước 0) | Quan sát (bước 1) | Quyết định |
|---|---|---|
| B (sâu vào trong) | Về phía bạn (= code hiện tại, Z+) | **LẬT DẤU** — kỳ vọng và thực tế ngược nhau, đúng như nghi ngờ §1.3 |
| A (về phía bạn) | Về phía bạn | **GIỮ DẤU** — code đã đúng ý user; điểm (3) của user nằm ở dải nén (§2), không phải dấu |
| B | Sâu vào trong | **GIỮ DẤU** — code đã đúng, user tưởng sai do lần test trước nhớ nhầm; kiểm lại dải nén |
| A | Sâu vào trong | Không thể xảy ra với code hiện tại — nếu ghi được kết quả này thì có lỗi khác (hiệu chuẩn/mirror), dừng, báo parent, không lật dấu |
| Bất kỳ | Bước 2 **không ngược** với bước 1, hoặc bước 3 trả lời sai hướng X | **Chưa quyết được** — hỏi lại bằng vật thật trên bàn ("chỉ tay vào mép trước / kệ, tay ảo phải đi về phía nào?"); cần 2/3 bước nhất quán mới quyết |

**Ghi kèm khi đo:** khoảng cách ngồi (~cm), `s/sRef` lúc tay gần nhất và xa
nhất trong bước 1–2 (đọc HUD, xem §7 — nếu HUD chưa hiện thì ghi "chưa có
số"), tay trái/phải. **Không lật dấu khi chưa có bảng này.**

### 1.5 Lật dấu đổi những gì — không chỉ 1 dòng

Nếu thí nghiệm ngã ngũ B1 (lật dấu), thay đổi lan ra:

- **Code:** `depthFromHandSize` (handMath.ts:344–351) đổi dấu `r` (hoặc
  `HAND_DEPTH_LOG_K` 0,63 → −0,63 — khuyến nghị **đổi dấu trong hàm, giữ
  `HAND_DEPTH_LOG_K` dương** để hằng vẫn đọc là "độ nhạy", tránh K âm làm
  mọi công thức suy ra từ K bị ngược theo).
- **Kệ đổi phía tiếp cận:** kệ ở Z = −0,45. Dưới dấu mới, `zDepth ≤ −0,44`
  cần `s/sRef ≥ 2,01` (tay ở ≤ ~30 cm khỏi camera nếu hiệu chuẩn ở 60 cm,
  thay vì ≥ ~121 cm như hiện tại). Kệ trở nên **tới được bằng tay đưa sát
  laptop** — hợp lý về công thái học (với tay về phía laptop + nâng cao),
  nhưng chạm 2 biên mới: tỉ lệ 2,01 gần trần tin cậy 2,5
  (`HAND_DEPTH_RATIO_MAX`, handMath.ts:801) và tay to trong khung dễ vi
  phạm lề `palmLandmarksInFrame` ([0,05, 0,95], handMath.ts:889–903) →
  đóng băng Z đúng lúc với kệ (xem §3). Vòng lật dấu phải nới/kiểm lại cả
  hai biên này, không chỉ đổi dấu.
- **Mép trước đổi phía:** mép trước Z = +0,4875 dưới dấu mới cần
  `s/sRef ≤ 0,461` → tay ở ~130 cm (sau lưng) — **mép trước trở thành đầu
  không tới được** (xem §2.5). Lật dấu bắt buộc đi kèm mở dải (§2) hoặc
  hiệu chuẩn 2 điểm (§5); lật dấu đứng một mình là đổi chỗ kẹt.
- **Cử chỉ 2 tay dùng dấu Z:** thiết kế xoay khung nhìn
  (`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` — hiệu vi phân độ sâu 2 tay, tay
  phải tiến + tay trái lùi → quẹo phải) đổi chiều quẹo nếu Z lật dấu;
  `HAND_ROTATE_SIGN = −1` (xoay vật, PT §4.3 — "ước lượng ban đầu, chưa
  xác minh") cũng phải kiểm lại vì nó được chọn dưới dấu Z hiện tại.
  **Không lật dấu Z mà quên 2 chỗ này.**
- **Doc + test khóa phải đi theo:** Vòng 26 §2.2/§6.1, HAND_ROADMAP §6.1 Q1
  + §5 tiêu chí GĐ2, `verify-vong26-hand-depth.ts:176–177`,
  `verify-vong46-tay-t1.ts:226–230` và mọi check suy ra từ dấu. Ghi rõ
  trong doc vòng lật dấu: "đổi dấu theo thí nghiệm 30 giây ngày …, kỳ vọng
  B / quan sát …".

---

## §2. (b) Dải Z bị nén — tính lại bằng số

### 2.1 Công thức và giả định (ghi rõ để kiểm lại)

`Z = ln(s/sRef) × 0,63`, kẹp ±0,4875 (handMath.ts:344–351). Vì `s ∝ 1/d`
(phối cảnh, Vòng 26 §2.2), với `sRef` hiệu chuẩn ở khoảng cách `dRef`:
`s/sRef = dRef/d`. Mọi số dưới đây lấy **`dRef = 60 cm`** (ngồi bình thường
trước laptop; PT §1.2 ước lượng tay ở 60 cm cho `s ≈ 85–95 px` so với
`sRef` mặc định `0,19 × 640 = 121,6 px` — handMath.ts:293,
HandCameraPanel.tsx:422). Nếu user hiệu chuẩn ở khoảng cách khác, toàn bộ
bảng trượt theo `dRef` nhưng **độ rộng cửa sổ Z không đổi** (xem §2.3).

Bảng 1 — Khoảng cách tay–camera → Z hiện tại (`dRef = 60 cm`, K = 0,63):

| d (cm) | s/sRef | ln(s/sRef) | Z (m) | Vị trí trên bàn |
|---|---|---|---|---|
| 30 | 2,00 | +0,693 | **+0,437** | Gần chạm mép trước (+0,4875) |
| 40 | 1,50 | +0,405 | **+0,255** | Nửa trước bàn |
| 50 | 1,20 | +0,182 | **+0,115** | Giữa bàn, lệch trước |
| 60 | 1,00 | 0 | 0 | Giữa bàn (điểm hiệu chuẩn) |
| 70 | 0,857 | −0,154 | **−0,097** | Giữa bàn, lệch sau |
| 80 | 0,75 | −0,288 | −0,181 | Nửa sau bàn |
| 90 | 0,667 | −0,405 | −0,255 | Sát mép sau |
| 100 | 0,60 | −0,511 | −0,322 | — (đã cần tay ở 1 m) |
| 110 | 0,545 | −0,606 | −0,382 | — |
| 120 | 0,50 | −0,693 | −0,437 | Vẫn chưa đủ dính kệ (−0,44) |
| **120,7** | **0,497** | −0,698 | **−0,440** | Ngưỡng dính kệ `SHELF_SNAP_Z_M` |

### 2.2 Tư thế ngồi thật chạy được bao xa

Tay người ngồi trước laptop di chuyển thoải mái trong khoảng **40–70 cm**
khỏi camera (tay co về ngực ~70 cm, tay duỗi về phía laptop ~40 cm; xa hơn
là rướn người, gần hơn là chạm laptop). Từ Bảng 1:

- **Z thực tế: [−0,097, +0,255] m — rộng 0,352 m, bằng 36% sâu bàn
  (0,975 m).**
- **Không bao giờ tới được:** nửa sau bàn từ Z = −0,097 tới mép sau
  −0,4875 (rộng **0,39 m, 40% bàn — gồm toàn bộ vùng kệ −0,45**), và dải
  mép trước từ +0,255 tới +0,4875 (rộng **0,23 m, 24% bàn**).
- Tính bất đối xứng này không phải lỗi làm tròn: điểm hiệu chuẩn 60 cm
  nằm gần mép trước của dải khoảng cách thoải mái (40–70) nên Z lệch về
  phía trước; nửa sau bàn bị "xa" gấp đôi nửa trước theo tỉ lệ log.

Đối chiếu: X dùng hết khung hình (`lm9.x` 0→1 cho X ±1,20 m,
handMath.ts:423) và cao dùng hết dải ảnh (`lm9.y` 0,30→0,70 cho cao
0→0,35 m, :353–356) — **Z là trục duy nhất bị nén**. User cảm thấy "di
chuyển hẹp" là đúng, và không phải do clamp tay hẹp (V46 đã mở clamp tới
mép bàn — INTL_VONG46 §1 mục 1): tay ảo **được phép** tới mép nhưng **map
không đưa nó tới được**.

### 2.3 Vì sao hiệu chuẩn 1 điểm không mở được dải

Độ rộng cửa sổ Z chỉ phụ thuộc K và tỉ số khoảng cách tay làm được:

```
rộng cửa sổ = K × ln(d_xa_nhất / d_gần_nhất) = 0,63 × ln(70/40) = 0,63 × 0,560 = 0,352 m
```

Đổi `sRef` (hiệu chuẩn ở 45 cm hay 70 cm) chỉ **trượt** cửa sổ 0,352 m này
dọc bàn: hiệu chuẩn gần (40 cm) thì cửa sổ phủ [+0,10, +0,45] — tới được
mép trước, mất hẳn nửa sau; hiệu chuẩn xa (70 cm) thì phủ [−0,35, 0] —
tới gần mép sau, mất hẳn mép trước. **Không có điểm hiệu chuẩn 1 điểm nào
phủ được cả bàn.** Muốn phủ hết 0,975 m cần `K × ln(70/40) ≥ 0,975`, tức
**K ≥ 1,74** — gấp 2,8 lần K hiện tại.

### 2.4 So sánh các phương án mở dải

Bảng 2 — Các phương án (tính với dải ngồi 40–70 cm, `dRef = 60 cm`):

| Phương án | Z ở 40 cm | Z ở 70 cm | Rộng cửa sổ | Kệ (−0,44) cần tay ở | Đánh đổi chính |
|---|---|---|---|---|---|
| **P0. Giữ K = 0,63 (hiện tại)** | +0,255 | −0,097 | 0,352 m (36%) | 120,7 cm — không tới | Chuẩn so sánh |
| **P1. Tăng K toàn cục → 0,9** | +0,365 | −0,139 | 0,504 m (52%) | 97,9 cm — vẫn không tới | Nhiễu Z ±5% cỡ tay: ±0,045 m (từ ±0,032 m); vùng chết Z: ±0,045 m |
| **P2. Tăng K toàn cục → 1,2** | +0,487 (kẹp) | −0,185 | 0,672 m (69%) | 86,6 cm — vẫn không tới | Nhiễu ±0,060 m; tay 40 cm đã kẹp bão hòa → mất phân biệt ở nửa trước |
| **P3. Tăng K toàn cục → 1,74** | +0,487 (kẹp) | −0,268 | 0,975 m (100%) | 74,7 cm — vừa chạm | Nhiễu ±0,087 m; vùng chết ±0,087 m — tay run ±5% cỡ tay làm vật nhảy ~9 cm; OneEuro Z 0,5 Hz phải gánh hết; **không khuyến nghị đứng một mình** |
| **P4. Phi tuyến: K_gần = 0,63 (r ≥ 0), K_xa = 1,2 (r < 0)** | +0,255 | −0,185 | 0,440 m | 86,6 cm — vẫn không tới | Giữ độ mịn nửa trước (nơi làm việc chính); nửa sau nhạy hơn nhưng vẫn thiếu kệ; gãy khúc tại r = 0 (Z liên tục, đạo hàm nhảy 2× — tay đi qua giữa bàn thấy "giựt" nhẹ độ nhạy; cần làm mịn quanh 0) |
| **P5. Phi tuyến mạnh: K_xa = 2,0** | +0,255 | −0,308 | 0,563 m | 74,7 cm — vừa chạm | Nhiễu nửa sau ±0,10 m; kệ chỉ tới được ở mép ngoài cùng của tầm với (tay 75 cm = rướn); không có biên an toàn |
| **P6. Hiệu chuẩn 2 điểm (gần + xa)** — map tuyến tính theo ln(s) giữa 2 mốc neo (§5) | +0,4875 tại mốc gần | −0,4875 tại mốc xa | **0,975 m (100%) theo định nghĩa** | Tới được — kệ ở 96% quãng đường ra mốc xa | Xem §2.5: tốn 2 lần hiệu chuẩn; gain hiệu dụng K_eff = 0,975/ln(d_xa/d_gần) ≈ 1,41–1,74 (nhiễu ±0,07–0,09 m như P3) nhưng **gain đo theo tay từng người**, không phải hằng chung; cần cơ chế dự phòng khi 2 mốc quá gần nhau |

**Kết luận §2:** P1–P2 cải thiện nửa bàn nhưng **không phương án tăng gain
nào đưa kệ vào tầm ngồi thoải mái với biên an toàn** — kệ cần K ≥ ~2,5
(`exp(−0,44/2,5) = 0,839` → d = 71,5 cm) và ở K đó nhiễu đã ±0,125 m.
Kệ bắt buộc phải giải bằng dính kệ theo X + cao (§4), không phải bằng gain.
Gain chỉ giải bài toán "đi được khắp mặt bàn", và trong các phương án gain
thì **P6 (2 điểm) là phương án duy nhất vừa phủ hết bàn vừa tự thích ứng
từng người**; P4 là phương án dự phòng rẻ nhất nếu P6 bị coi là quá nặng
về UX hiệu chuẩn.

### 2.5 Lật dấu đổi bài toán dải nén như thế nào

Dưới dấu lật (tay to ra → Z−), Bảng 1 đảo dấu toàn bộ: tay 40–70 cm cho Z
∈ **[−0,255, +0,097]**. Đầu không tới được đổi bên: **mép trước
(+0,255 → +0,4875) thành đầu chết**, kệ thành đầu dễ (tay ≤ ~30 cm).
Nghĩa là: **lật dấu một mình chỉ đổi chỗ kẹt, không mở dải**. Mọi phương án
P1–P6 đều phải tính lại dưới dấu mới (P6 không phụ thuộc dấu — xem §5 —
nên P6 là phương án duy nhất "miễn nhiễm" với quyết định dấu: 2 mốc neo
gán vào 2 đầu bàn theo kết quả thí nghiệm §1.4).

---

## §3. (c) DepthTrustTracker / freezeZ — đóng băng đúng lúc cần Z nhất

### 3.1 Luật đóng băng hiện tại — bằng chứng

`DepthTrustTracker` (handMath.ts:918–962), 5 điều kiện đóng băng (bất kỳ
điều nào cũng đóng băng; mở lại cần **3 khung liên tiếp** mọi điều kiện đều
đạt — `HAND_DEPTH_RESTABLE_FRAMES = 3`, :798):

| # | Điều kiện đóng băng | Hằng / code | Khi nào gặp lúc với tay ra kệ |
|---|---|---|---|
| (a) Nhảy cỡ | `\|s − s_prev\| / s_prev > 0,25` trong 1 khung | `HAND_DEPTH_JUMP_MAX = 0,25` (:796) | Hiếm khi là thủ phạm chính: với tay ra 60→110 cm trong 0,5 s (≈15 khung), mỗi khung s đổi ~4% — dưới xa ngưỡng. Chỉ phát khi landmark glitch hoặc vung tay > ~3,6 m/s theo sâu (vượt cả kẹp tốc độ 1,0 m/s — handMath.ts:301–302 — nên thực tế (a) gần như chỉ bắt glitch, không bắt tay nhanh) |
| (b) Lòng bàn tay xoay cạnh | `\|n_z\| < 0,5` (pháp tuyến lòng bàn tay, `palmNormalAbsZ`, :860–880) | `HAND_PALM_NORMAL_MIN_ABS_Z = 0,5` (:803) | **Thủ phạm chính.** Với tay ra kệ, cổ tay ngửa/duỗi + lòng bàn tay xoay từ hướng về camera sang hướng xuống/trước (tư thế nhón đồ từ trên xuống) → `\|n_z\|` tụt dưới 0,5 → đóng băng và **giữ đóng băng suốt thời gian giữ tư thế nhón** (điều kiện mở lại đòi `\|n_z\| ≥ 0,5` liên tục 3 khung — tay đang nhón không bao giờ đạt) |
| (c) Tay ra khỏi khung | 1 landmark lòng bàn tay (0/5/9/13/17) ngoài [0,05, 0,95] theo x hoặc y | `HAND_PALM_IN_FRAME_MARGIN = 0,05` (:805); `palmLandmarksInFrame` (:889–903) | Với tay lên kệ, tay vươn cao trong khung (lm9.y nhỏ) → ngón/cổ tay chạm lề trên 0,05 → đóng băng. Cộng hưởng với bẫy cao §4.2 (tay với cao thì lm9.y nhỏ) |
| (d) Tỉ lệ ngoài dải | `s/sRef` ngoài [0,4, 2,5] | `HAND_DEPTH_RATIO_MIN/MAX = 0,4/2,5` (:800–801) | Chỉ phát nếu `sRef` hiệu chuẩn lúc tay gần (lúc đó vươn xa cho tỉ lệ < 0,4 — V46 §1 mục 5 đã nêu). Với `sRef` mặc định 121,6 px, kệ ở tỉ lệ 0,497 vẫn trong dải — (d) không phải thủ phạm trong ca test V46 |
| (e) Số liệu không hợp lệ | s/sRef NaN hoặc ≤ 0 | :927–931 | Glitch/hiếm |

Khi đóng băng, `HandCameraPanel.tsx:443–451` (`trackHand`) truyền
`freezeZ = !trusted` vào `benchPointFromHand`, và :433: `z = freezeZ ?
currentZ : zDepth` — **Z giữ nguyên, X và cao vẫn cập nhật bình thường**.
`reset()` khi mất tay (panel :501–502) — tay quay lại sau mất dấu thì hết
đóng băng (đúng), nhưng tay **đang với mà không mất dấu** thì không có
đường nào reset.

### 3.2 V46 §5 đã cứu được gì — và còn thiếu gì

V46 (`benchPointFromHand`, handMath.ts:428–433; INTL_VONG46 §1 mục 5):

```ts
const zDepth = depthFromHandSize(...);          // độ sâu THÔ, chưa qua đóng băng
const onShelf = zDepth <= SHELF_SNAP_Z_M        // −0,44
  && heightM >= 0,05 && heightM <= 0,25;
const z = onShelf ? SHELF_Z_M : freezeZ ? currentZ : zDepth;
```

**Đã cứu:** trường hợp tay đã tới được mặt phẳng kệ theo cỡ tay thô
(`zDepth ≤ −0,44`) thì Z dính vào −0,450 m **bất chấp freezeZ** — đúng
tinh thần "kệ là mặt phẳng đã biết, không cần ước lượng độ sâu". Test khóa:
`verify-vong46-tay-t1.ts:235` (`benchPointFromHand(lm9(0,5, 0,542), 49, 100,
0).z === −0,45`).

**Còn thiếu — 4 lỗ:**

1. **Chỉ cứu đích đến, không cứu hành trình.** Trong suốt quãng với tay từ
   giữa bàn ra kệ, (b)/(c) đóng băng Z ở giá trị cũ (~−0,10 m). Tay ảo
   không tiến sâu dần theo tay thật — user không có phản hồi tiến dần để
   lái tay (đi thêm bao nhiêu nữa? đã gần kệ chưa?), chỉ thấy tay ảo đứng
   yên rồi (nếu may mắn) nhảy một phát tới kệ. Đây là một phần của cảm giác
   "di chuyển chậm/hẹp" ở điểm (2)/(3) của user, không phải chỉ do trễ.
2. **Điều kiện dính kệ đòi 2 điều kiện cùng 1 khung, trong khi 2 điều kiện
   kéo ngược nhau** (PT §1.2 — "bẫy kép"): `zDepth ≤ −0,44` đòi tay xa
   camera (nhỏ lại), còn `cao ∈ [0,05, 0,25]` đòi `lm9.y ∈ [0,414, 0,643]`
   (giữa khung); tay với xa thường **vươn lên cao** trong khung (`lm9.y`
   nhỏ → cao > 0,25) → rớt khỏi dải kệ đúng lúc `zDepth` vừa đủ. V46 cứu
   freezeZ nhưng không cứu bẫy kép này — xem §4.2.
3. **Bước nhảy dính kệ không tức thì.** `z` dính −0,45 là **mục tiêu
   (target)**, chưa phải Z hiển thị: panel :471 `point.z =
   filterZ.filter(target.z)` với `filterZ = new OneEuroFilter(0,5)`
   (:165) — α ≈ 0,094/khung ở 30 fps (τ ≈ 0,32 s) — cộng `clampHandDelta`
   kẹp 1,0 m/s (handMath.ts:498–500). Bước nhảy 0,30 m (từ −0,15 về
   −0,45) cần **≥ 0,30 s do kẹp tốc độ, và ~0,3–1,0 s để lọc hội tụ
   63–95%**. Trong lúc đó `findNearestHandTarget` (handSession.ts:312–342,
   `bestD = 0,2 m`) tính khoảng cách bằng Z **đã lọc** — vật kệ vẫn ngoài
   tầm cầm cho tới khi lọc hội tụ. Nói cách khác: V46 dính Z ở tầng
   `benchPointFromHand` nhưng **không miễn trừ bước dính kệ khỏi lọc Z
   và kẹp tốc độ** — 2 tầng sau vẫn ghìm nó.
4. **Bypass tin số liệu đúng lúc hệ thống nói không tin.** `onShelf` dùng
   `zDepth` thô — tức dùng `s` để quyết "tay đã ở kệ" — trong khi lý do
   đóng băng (b) là "s không đáng tin vì lòng bàn tay xoay cạnh làm
   `|0−9|` co lại". Foreshortening làm tay trông **nhỏ hơn = xa hơn = Z
   âm hơn thật** → có thể dính kệ nhầm khi tay mới ở giữa bàn nhưng xoay
   cạnh. (`handSizePx` lấy max 3 đoạn lòng bàn tay — handMath.ts:326–340 —
   giảm nhẹ chứ không triệt tiêu hiệu ứng này.) Thiết kế đúng phải là:
   **dính kệ theo tín hiệu không dùng `s`** (X + cao, §4), chứ không phải
   tin `s` thô ngay khi vừa tuyên bố không tin `s`.

### 3.3 Đề xuất sửa freezeZ (cho vòng triển khai)

1. **Tách lý do đóng băng, đừng gộp thành 1 bit.** `DepthTrustTracker`
   trả về **mã lý do** (`jump | palm-normal | out-of-frame | ratio |
   invalid`) thay vì chỉ boolean; panel ghi lý do vào HUD (§7) và truyền
   xuống `benchPointFromHand`. Không có mã lý do thì mọi lần Z đứng yên
   đều trông giống nhau và không sửa đúng chỗ được.
2. **"Ý định lên kệ" vượt qua đóng băng (b) + (c), không vượt qua (a) +
   (d).** Khi X nằm gần một vật trên kệ thật (xem §4.3) **và** cao trong
   dải kệ (nới, §4.4) thì coi như tay đang lên kệ: cho phép dính Z vào
   −0,450 m **bất kể** (b)/(c) — vì quyết định dính lúc này dựa vào X +
   cao (không dùng `s`), nên việc `s` không tin được không còn liên quan.
   Giữ (a)/(d) làm đóng băng cứng (số liệu nhảy/glitch hoặc ngoài dải
   thiết kế thì không dính gì cả).
3. **Cho Z chạy trong hành trình, không chỉ nhảy ở đích:** khi tay đang ở
   trạng thái "đang tới kệ" (X gần vật kệ + cao trong dải + `zDepth` đang
   âm dần qua các khung), **nới (b) thành cảnh báo thay vì đóng băng**:
   vẫn cập nhật Z từ `zDepth` nhưng với lọc nặng hơn (giữ OneEuro Z
   0,5 Hz) thay vì đứng yên hoàn toàn. Tay ảo tiến dần → user lái được.
   Chỉ đóng băng hoàn toàn khi (a)/(d) hoặc khi `|n_z| < 0,3` (xoay gần
   như vuông góc — `s` hoàn toàn vô nghĩa). Ngưỡng 0,3 là đề xuất khởi
   đầu, cần đo M1 (ghi `|n_z|` lúc với kệ) rồi chỉnh.
4. **Miễn trừ bước dính kệ khỏi lọc + kẹp tốc độ.** Khi `onShelf` vừa
   chuyển false → true, panel cho `filterZ` **nhảy thẳng** tới −0,450 m
   (reset/truyền trực tiếp, không lọc bước nhảy) và `clampHandDelta`
   không kẹp bước này — vì đây là **chuyển mặt phẳng rời rạc** (bàn → kệ),
   không phải chuyển động liên tục. (Tương tự, lúc rời kệ về bàn cũng nhảy
   thẳng về `zDepth`.) Nếu không miễn trừ, dính kệ vẫn chậm 0,3–1,0 s
   như §3.2.3.
5. **Mở lại sau đóng băng theo từng nguyên nhân, không chung 3 khung.**
   (a) nhảy cỡ: mở lại sau 1 khung tốt (glitch 1 khung không nên khóa 3
   khung); (b)/(c): mở lại sau 3 khung tốt như hiện tại; (d): mở lại ngay
   khi tỉ lệ về trong dải (không đếm khung). Hiện tại mọi nguyên nhân đều
   3 khung (handMath.ts:942–948) — tay với kệ bị (b) khóa liên tục nên 3
   khung không bao giờ đủ, và tay glitch 1 khung thì bị khóa thừa.

---

## §4. (d) Vùng kệ theo Z — dính kệ theo X + cao thay vì chỉ theo Z sâu

### 4.1 Các cổng hiện tại (đủ cả 5 mới cầm được — PT §1.1)

| # | Cổng | Code | Giá trị |
|---|---|---|---|
| 1 | Tay ở vùng kệ | `isShelfZone`, handMath.ts:367–376 | `Z ≤ −0,40` VÀ `cao ∈ [0,05, 0,25]` |
| 2 | Z dính mặt phẳng kệ | `benchPointFromHand`, :428–433 | `zDepth ≤ −0,44` VÀ `cao ∈ [0,05, 0,25]` → Z = −0,450 |
| 3 | Vật kệ chỉ là đích khi tay ở vùng kệ | `findNearestHandTarget`, handSession.ts:324–328 | `slot === 'shelf' && !inShelfZone → continue` |
| 4 | Khoảng cách tới tâm vật < 20 cm (cao tính 0,5×) | handSession.ts:312–342 | `bestD = 0,2`; `dy = (y − heightM) × 0,5` |
| 5 | Chụm + giữ 150 ms → 'grab' | handMath.ts:463, :710 | Cửa pose — **ngoài phạm vi file này** (nghiên cứu viên cầm nắm); ghi nhận: sửa Z mà không sửa pose thì kệ vẫn không lấy được (PT §1.3) |

Cổng 1 + 2 đều dùng Z ước lượng từ `s` làm điều kiện chính — tức **cả
đường tới kệ phụ thuộc vào kênh đo kém chính xác nhất** (Vòng 26 §8: "Z là
trục kém chính xác nhất theo thiết kế"). Trong khi đó **mặt phẳng kệ đã
biết hoàn toàn**: Z = −0,450, Y = 0,138, và X của từng vật kệ cũng biết
(App.tsx:1732–1745 — reconcile xếp vật kệ theo X: `slotX =
(inShelfIdx − (shelfCount−1)/2) × stepX`, `stepX = min(0,16;
1,24/shelfCount)`, tức vật kệ nằm thành hàng ngang **quanh X = 0**, bề rộng
mỗi vật cách nhau ≤ 0,16 m; với 5 vật thì span X ∈ [−0,32, +0,32]).

### 4.2 Bẫy kép: dải cao kệ kéo ngược tư thế với tay

Cao từ ảnh: `cao = (0,7 − lm9.y) × 0,875` (handMath.ts:355). Dải kệ hiện
tại [0,05, 0,25] m ⟺ **`lm9.y ∈ [0,414, 0,643]`** — tay phải ở khoảng giữa
khung hình theo chiều dọc. Nhưng tư thế với tay thật ra kệ (tay xa camera,
vươn về phía trước–lên trên) thường **đưa tay lên cao trong khung**
(`lm9.y` nhỏ → cao > 0,25 m) → rớt khỏi vùng kệ đúng lúc Z vừa đủ sâu.
Hai điều kiện Z-sâu và cao-thấp kéo ngược nhau (PT §1.2).

Chưa có số đo `lm9.y` thật lúc với kệ — đây là **số đo bắt buộc trong M1/M3**
(§7): 10 lần với tay lấy cốc trên kệ, ghi `lm9.y` + cao từng lần. Trước khi
có số đó, đề xuất nới dải cao kệ từ **[0,05, 0,25] → [0,03, 0,32] m**
(tức `lm9.y ∈ [0,334, 0,666]`) với lý do:

- Trên: 0,32 m = mặt kệ 0,138 + 0,18 m — tay cầm vật cao ~10 cm trên kệ
  rồi nhấc lên thêm ~8 cm vẫn trong dải (V46 đã chấp nhận vật "nâng" tối
  đa 8,8 cm lúc buông trên kệ — INTL_VONG46 §1 mục 2 — cùng bậc).
- Dưới: 0,03 m (thay vì 0,05) — tay hơi thấp lúc với tới vẫn trong dải;
  tay ở mặt bàn (cao 0) vẫn ngoài dải nên không dính nhầm khi tay lướt
  trên bàn ở mép sau (cần giữ biên dưới > 0 — **không nới xuống 0**).
- Nới cao một mình là an toàn vì cao **không bao giờ dính kệ một mình**:
  nó luôn đi kèm điều kiện X (§4.3) và cổng 3–4 (khoảng cách tới vật thật
  < 20 cm) vẫn chặn cầm nhầm.

### 4.3 Đề xuất: dính kệ theo X (vật kệ thật) + cao

**Luật dính kệ mới (thay cho cổng 2 hiện tại, giữ cổng 1 + 3 + 4):**

```
dính kệ  ⟺  (tay ở gần X của MỘT vật trên kệ thật: |x_tay − x_vật_kệ| ≤ 0,20 m)
         VÀ (cao trong dải kệ nới [0,03, 0,32] m)
         VÀ (tay đang ở nửa sau bàn theo ít nhất một tín hiệu yếu:
              zDepth ≤ −0,15  HOẶC  lm9.y ≤ 0,643 (tức cao ≥ 0,05))
         →  Z = −0,450 m (SHELF_Z_M), bất kể freezeZ do (b)/(c) — xem §3.3.2
```

Vì sao luật này tốt hơn luật cũ:

- **X là trục tin cậy nhất** (map 1:1 từ `lm9.x`, không qua `s`, không qua
  lọc nặng) và **vật kệ có X thật đã biết** — dính theo X là dính theo
  **vật**, không phải dính theo **ước lượng sâu**. Tay ở X = 0,1 (ngay trên
  cốc kệ) + cao 0,15 m thì gần như chắc chắn đang với cốc kệ, dù `s` nói
  Z = −0,20 hay −0,44.
- Điều kiện "nửa sau bàn" yếu (`zDepth ≤ −0,15`, tức `s/sRef ≤ 0,788`,
  tay ở ≥ ~76 cm — vẫn xa nhưng là **điều kiện phụ**, không phải điều kiện
  chính) chỉ để chặn trường hợp tay ở mép trước bàn nhưng cao trong dải kệ
  (ví dụ tay nâng vật ở mép trước lên cao 0,15 m — X có thể trùng X vật kệ
  do vật kệ xếp quanh X = 0). Nếu M1 cho thấy `zDepth ≤ −0,15` vẫn chặn
  tay thật (tay với kệ mà `s` chưa kịp nhỏ), hạ tiếp thành "HOẶC" với
  `lm9.y` như trên — tức chỉ cần **một trong hai** tín hiệu yếu.
- **Thoát kệ (hysteresis):** rời trạng thái dính khi cao ra khỏi dải nới
  cộng biên (cao < 0,01 hoặc > 0,36) **hoặc** `|x_tay − x_vật_kệ| > 0,30 m`
  **hoặc** `zDepth > −0,05`. Biên vào/ra khác nhau để tay không nhấp nháy
  dính–nhả khi lượn ở ranh giới (cùng mẫu hysteresis pinch 0,30/0,45).

**Rủi ro cầm nhầm và cách chặn (nói thẳng, không giấu):** ở mép sau bàn,
một vật cao trên bàn (ví dụ bình cao 0,20 m, tâm cao ~0,10 m, ở Z = −0,40)
và một vật trên kệ (tâm cao 0,138 m, Z = −0,45) chỉ cách nhau ~5 cm theo
Z và ~4 cm theo cao (tính theo `dy × 0,5` thì còn ~2 cm) — **tư thế tay
không phân biệt được 2 vật này**. Vì vậy luật dính không được quyết vật
đích một mình; đề xuất thêm **đánh giá 2 ứng viên** trong
`findNearestHandTarget`: tính khoảng cách tới vật kệ bằng **điểm đã dính
kệ**, tới vật bàn bằng **điểm thô**; chọn vật gần hơn, với **biên ưu tiên
điểm thô 0,05 m** (vật kệ chỉ thắng khi gần hơn hẳn ≥ 0,05 m — vì dính kệ
là suy luận, điểm thô là đo). Biên 0,05 m là đề xuất khởi đầu, chỉnh theo
M3 (đếm số lần cầm nhầm kệ/bàn).

**Thay đổi giao diện hàm (ghi rõ cho vòng triển khai):**
`benchPointFromHand` hiện là hàm thuần chỉ biết (lm9, s, sRef, currentZ,
freezeZ) — **không biết vật kệ ở X nào**. Luật mới cần thêm tham số tùy
chọn `shelfXs: number[]` (danh sách X các vật trên kệ, lấy từ state lúc
gọi) hoặc chuyển quyết định dính kệ ra caller (panel/handSession — nơi đã
biết danh sách vật). Không nhét danh sách vật vào `handMath.ts` dưới dạng
hằng — X vật kệ thay đổi theo số vật (App.tsx:1736–1741).

### 4.4 Vùng kệ sau sửa — tóm tắt bằng số

| | Hiện tại (V46) | Đề xuất |
|---|---|---|
| Điều kiện chính để dính kệ | `zDepth ≤ −0,44` (tay ở ~121 cm) | `\|x − x_vật_kệ\| ≤ 0,20 m` (X tin cậy) + cao trong dải |
| Dải cao kệ | [0,05, 0,25] m (`lm9.y` 0,414–0,643) | **[0,03, 0,32] m** (`lm9.y` 0,334–0,666) |
| Tay ở 70 cm có dính kệ được không? | Không (`zDepth` = −0,097) | **Có**, nếu X đúng trên vật kệ + cao đúng |
| Tay ở mép trước + cao 0,15 m có dính nhầm không? | Không (`zDepth` dương) | Không — chặn bởi điều kiện "nửa sau bàn" yếu + đánh giá 2 ứng viên |
| Phụ thuộc vào `s` (kênh nhiễu nhất) | Hoàn toàn | Chỉ còn điều kiện phụ yếu; quyết định chính không dùng `s` |

---

## §5. (e) Map chiều sâu mới tổng hợp — đề xuất

### 5.1 Nguyên tắc

1. **Dấu: chưa đổi** — chờ thí nghiệm 30 giây §1.4. Mọi hằng dưới đây viết
   theo dấu hiện tại; nếu thí nghiệm quyết lật dấu thì đảo vai trò 2 mốc
   neo (§5.2) và kiểm lại §1.5 — **không đổi cấu trúc**.
2. **Dải: hiệu chuẩn 2 điểm thay cho 1 điểm** — vì §2.3 chứng minh 1 điểm
   không bao giờ phủ hết bàn.
3. **Kệ: dính theo X + cao** (§4) — vì §2.4 chứng minh gain không cứu
   được kệ.
4. **Tin cậy: tách lý do + vượt qua có điều kiện** (§3.3) — vì đóng băng
   gộp 1 bit đang khóa đúng lúc cần Z nhất.
5. **Không động tới:** công thức cao (`heightFromImageY`), map X, `bestD`
   = 0,2 m, commit 100 ms, OneEuro X/cao, cổng 2 tay, cửa pose 'pinch' —
   thuộc vòng khác (pose: nghiên cứu viên cầm nắm; trễ/commit: nghiên cứu
   viên tốc độ; cổng 2 tay: nghiên cứu viên zoom/xoay).

### 5.2 Hiệu chuẩn 2 điểm (thay `sRef` đơn)

**Luật mới:** thay vì 1 mốc `sRef` (giữa bàn), lấy 2 mốc theo từng người:

- **Mốc gần** `sNear`: user đưa tay tới vị trí gần camera nhất còn thoải
  mái (tay duỗi về phía laptop, ~35–40 cm), giữ yên, bấm "Hiệu chuẩn
  (1/2) — tay gần". Lấy trung vị 15 mẫu như `calibrateDepthReference`
  hiện tại (handMath.ts:823–847, `HAND_CALIBRATION_FRAMES = 15`,
  ổn định MAD < 5%).
- **Mốc xa** `sFar`: user kéo tay về vị trí xa camera nhất còn thoải mái
  (tay co về ngực, ~65–75 cm), giữ yên, bấm "Hiệu chuẩn (2/2) — tay xa".
- **Map:** tuyến tính theo `ln(s)` giữa 2 mốc:
  `Z = +0,4875 − 0,975 × (ln(s) − ln(sNear)) / (ln(sFar) − ln(sNear))`
  (dấu hiện tại: `s` lớn = gần = Z+; nếu thí nghiệm §1.4 lật dấu thì đảo
  2 đầu: `sNear → −0,4875`, `sFar → +0,4875` — cùng một công thức, chỉ
  đổi gán đầu). Ngoài đoạn [sFar, sNear] thì kẹp ±0,4875 như cũ.
- **Vùng chết:** giữ `|Δln(s)| < 0,05` → giữ Z cũ, nhưng tính theo
  `ln(s)` tuyệt đối (không chia cho `sRef` nữa).
- **Dự phòng:** chưa hiệu chuẩn đủ 2 mốc → dùng luật cũ 1 điểm
  (`sRef` mặc định 0,19 × videoWidth, K = 0,63) + gợi ý hiệu chuẩn như
  hiện tại (HandCameraPanel.tsx:422, :426–444). Hiệu chuẩn 1 mốc (chỉ
  gần hoặc chỉ xa) → dùng mốc đó làm `sRef` cũ, không bịa mốc còn lại.
- **Từ chối:** nếu `ln(sNear/sFar) < 0,30` (2 mốc quá gần nhau — tay user
  chỉ di chuyển được < ~35% khoảng cách, ví dụ 50→65 cm) thì **từ chối
  dùng 2 điểm** (gain hiệu dụng sẽ > 3,25 — nhiễu không chấp nhận được),
  giữ luật 1 điểm + báo rõ "hai vị trí hiệu chuẩn quá gần nhau — hãy đưa
  tay gần hơn / xa hơn rồi thử lại". Ngưỡng 0,30 là đề xuất khởi đầu.
- **Số liệu kỳ vọng:** mốc 35↔70 cm → `ln(70/35) = 0,693` →
  K_eff = 0,975/0,693 = **1,41**; mốc 40↔70 cm → K_eff = **1,74**; nhiễu Z
  với cỡ tay dao động ±5% = K_eff × 0,05 = **±0,07–0,09 m** (so với ±0,03 m
  hiện tại) — **đánh đổi bắt buộc**: muốn phủ hết bàn bằng tay từng người
  thì phải chấp nhận nhiễu Z gấp ~2–3 lần, và OneEuro Z 0,5 Hz + vùng chết
  phải gánh phần đó. Nếu đo M1 cho thấy nhiễu thực tế lớn hơn ±5% (tay trẻ
  em, ánh sáng lớp), K_eff phải kẹp trần ở ~1,5 và chấp nhận không phủ hết
  2 đầu bàn — ghi rõ trong doc vòng triển khai.

### 5.3 Bảng hằng số — cũ → mới

| Hằng / hàm | Cũ (file:dòng) | Mới đề xuất | Ghi chú |
|---|---|---|---|
| `HAND_DEPTH_LOG_K` | 0,63 (handMath.ts:295) | **Giữ 0,63 cho chế độ 1 điểm** (dự phòng); chế độ 2 điểm dùng K_eff tính từ 2 mốc, không dùng hằng này | Không xóa hằng — test cũ + dự phòng còn dùng |
| `depthFromHandSize(s, sRef, currentZ)` | handMath.ts:344–351 | Thêm `depthFromHandSizeTwoPoint(s, sNear, sFar, currentZ, flipSign)`; hàm cũ giữ nguyên cho dự phòng | `flipSign` = kết quả thí nghiệm §1.4 |
| `HAND_DEPTH_DEADZONE` | 0,05 (:297) | Giữ 0,05 (theo ln) | Vùng chết theo Z thành K_eff × 0,05 ≈ 0,07–0,09 m ở chế độ 2 điểm — ghi rõ trong doc vòng |
| `SHELF_SNAP_Z_M` | −0,44 (:367) | Giữ −0,44 cho đường dính cũ (dự phòng khi không có danh sách vật kệ) | Đường dính mới (§4.3) không dùng hằng này |
| `SHELF_ZONE_Z_M` | −0,40 (:368) | Giữ (cổng `isShelfZone` không đổi) | Vùng kệ trong `findNearestHandTarget` vẫn cần Z ≤ −0,40 sau khi đã dính |
| `SHELF_ZONE_HEIGHT_MIN/MAX_M` | 0,05 / 0,25 (:369–370) | **0,03 / 0,32** | §4.2; `lm9.y` 0,334–0,666 |
| `SHELF_SNAP_X_M` (mới) | — | **0,20 m** | Khoảng cách X tới vật kệ gần nhất để dính kệ (§4.3) |
| `HAND_DEPTH_JUMP_MAX` | 0,25 (:796) | Giữ | Chỉ đổi cách mở lại (§3.3.5) |
| `HAND_DEPTH_RESTABLE_FRAMES` | 3 (:798) | Giữ cho (b)/(c); (a) → 1 khung, (d) → 0 khung | §3.3.5 |
| `HAND_PALM_NORMAL_MIN_ABS_Z` | 0,5 (:803) | Giữ 0,5 làm ngưỡng đóng băng; thêm ngưỡng **0,3** làm ngưỡng "s hoàn toàn vô nghĩa" (§3.3.3) | Đo M1 ghi `\|n_z\|` lúc với kệ rồi chỉnh |
| `HAND_DEPTH_RATIO_MIN/MAX` | 0,4 / 2,5 (:800–801) | Giữ cho chế độ 1 điểm; chế độ 2 điểm kiểm tỉ lệ `s` so với đoạn [sFar, sNear] mở rộng ±25% thay vì [0,4, 2,5] tuyệt đối | Tỉ lệ tuyệt đối vô nghĩa khi mốc đã theo từng người |
| `filterZ` (OneEuro 0,5 Hz) | HandCameraPanel.tsx:165 | Giữ 0,5 Hz cho chuyển động liên tục; **nhảy thẳng khi dính/rời kệ** (§3.3.4) | Miễn trừ chuyển mặt phẳng, không nới lọc chung |
| `clampHandDelta` Z 1,0 m/s | handMath.ts:301–302, :498–500 | Giữ; **không kẹp bước dính/rời kệ** (§3.3.4) | Cùng lý do |

### 5.4 Thứ tự triển khai đề xuất (cho vòng tay tiếp theo)

1. **Thí nghiệm 30 giây (§1.4) + đo M1 (§7) trước mọi sửa** — 2 việc này
   không cần code mới (chỉ cần bản V46 + thước + bảng ghi).
2. **Dính kệ theo X + cao (§4) + tách lý do freeze + miễn trừ lọc/kẹp cho
   bước dính kệ (§3.3)** — sửa đúng điểm đau "không lấy được đồ kệ" mà
   không đụng dấu Z hay gain toàn cục; rủi ro thấp nhất, giá trị cao nhất.
3. **Hiệu chuẩn 2 điểm (§5.2)** — mở dải Z ra khắp bàn; làm sau (2) vì nó
   đổi UX hiệu chuẩn + test khóa nhiều nhất.
4. **Lật dấu (nếu thí nghiệm §1.4 quyết)** — làm cùng (3) (cùng chạm
   `depthFromHandSize` + test khóa dấu) hoặc làm riêng 1 vòng nhỏ nếu (3)
   đã xong; **không lật dấu trước (2)** — kệ đang kẹt do X/cao, không phải
   do dấu.
5. Phương án dự phòng nếu (3) bị coi là quá nặng UX: **P4 phi tuyến
   K_xa = 1,2** (§2.4) + dính kệ X + cao — phủ ~69% bàn + kệ qua dính,
   không cần hiệu chuẩn 2 bước.

---

## §6. Test khóa đề xuất (cho script verify của vòng triển khai)

Viết theo mẫu các script hiện hành (pure, không cần camera). Mỗi check ghi
rõ số kỳ vọng — **không tự điền số đo tay thật** (bài học PT §1.4: script
V46 tự điền `s/sRef = 0,49` nên mù).

| # | Nhóm | Check (số kỳ vọng) |
|---|---|---|
| T1 | Dấu (sau thí nghiệm §1.4) | `depthFromHandSize(2 × sRef)` = **±0,4875** với dấu theo quyết định thí nghiệm (ghi ngày + kết quả thí nghiệm trong comment test); `depthFromHandSize(0,5 × sRef)` = ∓0,4875; `s = sRef` → Z = 0 |
| T2 | Hai điểm | Mốc (sNear, sFar) = (150, 75) px (tỉ lệ 2,0): `depthFromHandSizeTwoPoint(150)` = +0,4875; (75) = −0,4875; (106,1 = trung bình nhân) = 0 ± 0,01; ngoài đoạn kẹp ±0,4875 |
| T3 | Hai điểm — từ chối | `ln(sNear/sFar) = 0,2` (< 0,30) → từ chối, giữ luật 1 điểm |
| T4 | Phi tuyến dự phòng (P4) | r = −0,154 (tay 70 cm, `dRef` 60 cm) → Z ≤ −0,18 (K_xa = 1,2); r = +0,405 (40 cm) → Z = +0,255 (K_gần = 0,63 không đổi); Z liên tục tại r = 0 |
| T5 | Dính kệ theo X + cao | Điểm tay (x = x_vật_kệ, cao = 0,15, zDepth = −0,20) → z = −0,450; cùng điểm nhưng `\|x − x_vật_kệ\| = 0,5` → z giữ −0,20; cùng điểm nhưng cao = 0 → không dính; cao = 0,03 và 0,32 → dính (biên dải mới); cao = 0,36 → không dính |
| T6 | Dính kệ — hysteresis thoát | Đang dính, tay hạ cao xuống 0,005 → rời kệ (z về `zDepth`); đang dính, X lệch 0,35 m khỏi vật kệ → rời kệ |
| T7 | Freeze — tách lý do | Nhảy cỡ 30%/khung → frozen với lý do `jump`; `\|n_z\|` = 0,4 → frozen lý do `palm-normal`; tay trong khung + `\|n_z\|` = 0,6 + nhảy 4% → không frozen |
| T8 | Freeze — ý định lên kệ vượt (b)/(c) | (b) frozen nhưng X trên vật kệ + cao trong dải → dính kệ vẫn phát (z = −0,450); (a) frozen (nhảy 30%) → dính kệ **không** phát |
| T9 | Freeze — mở lại theo nguyên nhân | (a) frozen → 1 khung tốt → mở; (b) frozen → 2 khung tốt vẫn frozen, khung tốt thứ 3 → mở |
| T10 | Dính kệ — miễn trừ lọc/kẹp | Bước dính: target nhảy −0,15 → −0,45 thì `filterZ` + `clampHandDelta` không kéo dài — assert ở tầng `benchPointFromHand` + panel: Z hiển thị đạt −0,45 trong ≤ 2 khung (không phải ~10–30 khung như lọc 0,5 Hz) |
| T11 | Đánh giá 2 ứng viên (§4.3) | Tay dính kệ nhưng vật bàn gần điểm thô hơn vật kệ ≥ 0,05 m → chọn vật bàn; vật kệ gần hơn hẳn ≥ 0,05 m → chọn vật kệ |
| T12 | Hồi quy | V26 (126 check), V33 (77), V46 (95) chạy lại xanh sau khi cập nhật khóa dấu/dải theo quyết định thí nghiệm; X full-frame + cao + `bestD` không đổi |

---

## §7. Giao thức đo M1 — chiều sâu, trên máy user (lấy số thật)

Mục tiêu: thay các ước lượng "ngồi 40–70 cm", "tay ở 60 cm cho s ≈ 85–95
px", "tay với kệ thì lm9.y nhỏ" bằng **số đo trên máy user, tay user**.
Nhóm M1 của Phiên 14 §6.2 là "tay ảo tới 4 góc bàn + kệ + khu điều khiển";
giao thức dưới đây là **phần chiều sâu của M1** (M1-Z) — làm cùng buổi với
M1-X/Y, không thay thế chúng.

### 7.1 Chuẩn bị (5 phút)

- Bản V46 local, camera laptop thường dùng, ngồi tư thế bình thường (ghi
  khoảng cách ghế–laptop ~cm, ánh sáng, tay trái/phải).
- **Thước đo khoảng cách tay–camera:** thước dây/thước kẻ đặt từ mép
  camera tới lòng bàn tay (đo lúc tay giữ yên ở mỗi mốc, sai số ±2 cm
  chấp nhận được — ghi rõ sai số này trong bảng).
- Hiệu chuẩn 1 chạm **trước** đo (ghi `sRef` px + khoảng cách hiệu chuẩn
  cm); rồi **không hiệu chuẩn lại** giữa các mốc (nếu không, `s/sRef`
  không so được với nhau).
- **HUD cần thêm (việc nhỏ cho vòng triển khai, dev-only, không hiện với
  học sinh):** 1 dòng depth vào HUD `?perf=1` hiện có (đã có trung vị
  inference, delegate, độ phân giải, `latencyMs` — PT §6.1): `s (px) |
  sRef | s/sRef | Z_thô | Z_hiển_thị | freezeZ + lý do | |n_z| |
  lm9.y`. **Không có dòng này thì M1-Z không đo được bằng mắt** — hiện
  tại HUD chưa có trường depth nào, đây là thiếu sót phải sửa trước buổi
  đo, không phải trong buổi đo.

### 7.2 Bảng đo 1 — Dải Z theo khoảng cách (mỗi mốc giữ tay yên 2 giây)

| Mốc (tay–camera) | s (px) | s/sRef | Z_thô (m) | Z_hiển_thị (m) | lm9.y | Tay ảo ở đâu trên bàn? (mép trước/giữa/nửa sau/không tới) |
|---|---|---|---|---|---|---|
| ~40 cm (duỗi hết về laptop) | | | | | | |
| ~50 cm | | | | | | |
| ~60 cm (ngồi thường) | | | | | | |
| ~70 cm (co về ngực) | | | | | | |
| Xa nhất còn thoải mái (… cm) | | | | | | |

Đọc từ bảng này: **Z thực tế chạy được bao xa** (so với 0,352 m tính ở
§2.2), **điểm hiệu chuẩn nằm ở đâu trong dải**, và **tay user có tới được
Z = −0,30 / −0,40 bằng tay không hay không** (quyết P4/P6, §2.4).

### 7.3 Bảng đo 2 — Với tay lấy đồ kệ (10 lần, giao thức M3 — lấy cốc trên kệ → kéo xuống bàn → buông)

Mỗi lần ghi: **cầm được hay trượt**; lúc trượt thì tay màu gì (xanh / cam
nhạt / cam đặc — theo luật màu V46); `s/sRef` lúc tay ở kệ; `lm9.y` lúc
tay ở kệ; `|n_z|` (nếu HUD hiện); `freezeZ` có bật không + lý do gì;
tay có phải vươn cao trong khung không (có/không).

| Lần | Cầm được? | Màu tay lúc trượt | s/sRef ở kệ | lm9.y ở kệ | Cao (m) | freezeZ? Lý do? | Ghi chú |
|---|---|---|---|---|---|---|---|
| 1–10 | | | | | | | |

Đọc từ bảng này: **cửa nào đóng nhiều nhất** — Z không tới (−0,44),
cao ngoài dải, hay freezeZ (b)/(c) — để sửa đúng cửa (§3–§4). Đặc biệt:
`lm9.y` lớn nhất lúc với kệ quyết định **biên trên dải cao** (§4.2:
đề xuất 0,32 m có đủ không); `|n_z|` nhỏ nhất lúc với kệ quyết định
**ngưỡng 0,3/0,5** (§3.3.3).

### 7.4 Tiêu chí đạt (sau vòng sửa, đo lại cùng giao thức)

- M1-Z bảng 1: tay 40–70 cm phủ Z ≥ 0,80 m (từ ≤ −0,30 tới ≥ +0,40) —
  chưa cần 100% nếu 2 đầu bàn còn lại cho dính kệ + kẹp mép.
- M1-Z/M3 bảng 2: ≥ 8/10 lần lấy được cốc trên kệ trong 1 lần chụm (không
  tính lần chụm lại sau khi trượt); 0 lần dính kệ nhầm khi tay chỉ định
  lấy vật bàn ở mép sau.
- Thí nghiệm dấu §1.4: kỳ vọng và quan sát nhất quán 2/3 bước (bước 0–2).

### 7.5 Những gì KHÔNG cần đo lại ở đây

- Tay tới mép bàn theo X (±1,20 m — V46 đã khóa bằng synthetic + clamp
  `HAND_LIMIT`; đo M1-X chỉ cần khi nghi clamp sai).
- Màu cam khi chụm (V46 đã khóa nhạt/đặc) — chỉ ghi màu trong bảng 2 như
  dấu hiệu phụ.
- Trung vị inference / cổng 2 tay / trễ tay→vật — thuộc M4/M6 và nghiên
  cứu viên tốc độ + zoom/xoay, không đo lại trong M1-Z.

---

## §8. Rủi ro, giới hạn và việc cho vòng khác (không giấu)

1. **Chiều sâu là proxy, không phải đo thật** (Vòng 26 §8, HAND_ROADMAP
   R1): `s` đổi cả khi xoay tay, xoè ngón, đổi ánh sáng. Mọi số trong file
   này đều là **ước lượng từ công thức + giả định ngồi 40–70 cm** — chỉ
   M1 (§7) mới biến chúng thành số thật. Không tuyên bố độ chính xác mét
   nào trước khi có M1.
2. **Nhiễu chéo nâng/hạ ↔ ra/vào** (Vòng 26 §2.4): nâng tay, cánh tay quay
   quanh vai nên tay cũng dịch nhẹ theo sâu (vài cm) → Z trôi nhẹ theo.
   Hiệu chuẩn 2 điểm không sửa được nhiễu chéo này; nó vẫn cần Z lọc nặng
   + vùng chết. Đo M1-Z bảng 1 phải ghi `lm9.y` ở mỗi mốc để tách nhiễu
   chéo ra khỏi map Z.
3. **Tay trẻ em / nhiều cỡ tay** (HAND_ROADMAP R5): `s` tuyệt đối khác nhau
   theo cỡ tay — hiệu chuẩn 2 điểm theo từng người giảm sai số này, nhưng
   trẻ lớp 6 tay nhỏ + tầm với ngắn hơn (dải 40–70 cm có thể thành 35–60
   cm) → K_eff lớn hơn, nhiễu lớn hơn. M1 phải đo lại trên tay học sinh
   lớp 6/7/8, không chỉ tay user (Phiên 14 §6.2 đã yêu cầu ghi cỡ tay
   theo lớp).
4. **Lật dấu lan sang 2 tay:** xoay khung nhìn dùng hiệu vi phân độ sâu 2
   tay và `HAND_ROTATE_SIGN = −1` dùng dấu Z hiện tại (§1.5) — vòng lật
   dấu (nếu có) phải kiểm lại cả 2, và vòng V49 (xoay khung nhìn) không
   được chốt dấu quẹo trước khi thí nghiệm §1.4 ngã ngũ.
5. **Ngoài phạm vi file này (chuyển cho đúng nghiên cứu viên):** cửa pose
   'pinch' loại chụm thật (PT §1.3 — cầm nắm); trễ cộng dồn 300–500 ms và
   kẹp tốc độ/commit 100 ms (PT §2 — tốc độ); cổng 2 tay 40 ms/5 s + kẹp
   zoom ±3%/khung (PT §4 — zoom/xoay); chế độ con trỏ-tay→DOM (PT §3.4 —
   chưa có code). **Sửa Z mà không sửa pose thì kệ vẫn không lấy được**
   (PT §5: #1 và #2 cùng gây ra điểm (1)) — vòng tay tiếp theo phải sửa
   cả hai cửa cùng lúc, không sửa lẻ Z.
6. **Không sửa file này sau khi giao:** nếu thí nghiệm §1.4 hoặc M1 cho
   số khác giả định (ngồi không phải 40–70 cm, `lm9.y` với kệ ngoài
   [0,334, 0,666], `|n_z|` lúc nhón trên 0,5), vòng triển khai ghi số thật
   vào doc vòng của mình và chỉnh hằng theo số thật — không sửa ngược
   file NCKH này.

---

## Phụ lục — Cách tính lại mọi số trong file này

- `Z(d) = ln(dRef/d) × 0,63` với `dRef = 60 cm` (vì `s/sRef = dRef/d`).
- Ngưỡng dính kệ: `ln(s/sRef) = −0,44/0,63 = −0,698` → `s/sRef = 0,497`
  → `d = 60/0,497 = 120,7 cm`.
- Rộng cửa sổ: `0,63 × ln(70/40) = 0,63 × 0,560 = 0,352 m`.
- K phủ hết bàn: `0,975/ln(70/40) = 1,74`.
- Kệ ở K bất kỳ: `d = 60/exp(−0,44/K)` — K = 0,9 → 97,9 cm; 1,2 → 86,6 cm;
  1,5 → 80,4 cm; 2,0 → 74,7 cm; 2,5 → 71,5 cm.
- Cao ⟺ `lm9.y`: `y = 0,7 − cao/0,875` — cao 0,05 → 0,643; 0,138 → 0,542;
  0,25 → 0,414; 0,03 → 0,666; 0,32 → 0,334.
- Lọc Z bước nhảy: OneEuro 0,5 Hz → τ = 1/(2π×0,5) ≈ 0,32 s →
  α ≈ 0,094/khung ở 30 fps → bước 0,30 m đạt 63% sau ~10 khung (0,33 s),
  95% sau ~30 khung (1 s); cộng kẹp 1,0 m/s → tối thiểu 0,30 s.
- K_eff 2 điểm: `0,975/ln(d_xa/d_gần)` — 35↔70 cm → 1,41; 40↔70 cm → 1,74;
  nhiễu Z = K_eff × 0,05 (±5% cỡ tay).
