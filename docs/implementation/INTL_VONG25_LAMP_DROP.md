# Vòng 25 — Cốc rơi khỏi lưới không đáp chồng lên đèn cồn

Ngày: 2026-11-27. Trạng thái: đã làm + kiểm định xanh (local run copy, chưa push).
Người dùng chọn làm vòng này ngày 2026-11-27 ~12:05 (sau khi Vòng 23 ghi giới hạn đã biết).

## 1. Vấn đề

Khi lưới GRD bị kéo đi / cất lên kệ / xóa, reconcile hạ cốc đang `on-gauze`
thẳng đứng tại XZ cũ (`invalidateGauzeAttachments`, Vòng 14). Trong setup
WF-11 điển hình đèn cồn ALC ở đúng dưới tâm lưới nên cốc đáp **chồng lên
đèn**. Vòng 23 cố ý không tự đẩy cốc sang chỗ khác (can thiệp vị trí tùy
tiện, rủi ro guard); Vòng 25 xử lý đúng chỗ này theo hướng: tìm chỗ trống
**gần nhất** trên bàn, có kiểm chứng bằng số đo chân đế thật, thay vì đẩy
tùy tiện.

## 2. Thiết kế

### 2.1 Tìm chỗ đáp trống — `findFreeBenchLanding` (mới, pure, `gauzeSnap.ts`)

- **Đầu vào:** điểm rơi thẳng đứng (XZ cũ), nửa kích thước chân đế của vật
  đang rơi, danh sách vật cản trên bàn (vị trí + nửa kích thước + cờ
  `burningLamp`).
- **Điểm gốc còn trống → trả đúng điểm gốc** (chỉ kẹp vào bàn theo chân đế):
  hành vi Vòng 14/23 giữ nguyên khi không có gì ở dưới.
- **Ngược lại tìm dần ra ngoài theo vòng tròn:** 8 hướng/vòng, bước 1 cm,
  tối đa 30 cm. Ứng viên phải thỏa cả ba:
  1. **Kẹp trong bàn** (`clampToBench` theo chân đế vật rơi — mép vật không
     vượt mép bàn 2,4×0,975 m).
  2. **Không chồng lên bất kỳ vật cản nào** (hình chữ nhật trục song song,
     khe hở 5 mm).
  3. **Đường đi không cắt qua ngọn lửa đang cháy khác** (xem §2.2).
- **Không tìm được trong 30 cm → trả `null`;** caller giữ hành vi cũ (rơi
  thẳng đứng). Không lặp vô hạn, không đẩy vật đi xa khỏi chỗ làm việc.
- **Chân đế từ dữ liệu thật:** App truyền resolver đọc `boundingBoxM`
  trong `mockCatalog.ts` + `rotatedHalfExtentM` (đã xoay theo vật):
  BKR 0,075×0,075 · ALC 0,085×0,085 · FLK 0,085×0,085 · GRD 0,096×0,096 ·
  DSH 0,095×0,095 · CYL 0,065×0,065 · THM 0,025×0,025 (m). Không có
  resolver (hoặc bbox thiếu) → nửa kích thước mặc định 0,05 m (bảo thủ),
  hoặc rơi thẳng đứng khi không truyền resolver — không đoán mò kích thước.
- **Vật cản:** mọi instance đang thấy, không trên kệ, trừ chính vật đang
  rơi và trừ vật con gắn vào chính vật đang rơi (nhiệt kế trong cốc đi cùng
  cốc — tính nó thì điểm gốc không bao giờ còn trống). Vật trên lưới khác
  vẫn tính (chân kiềng của lưới đó chiếm chỗ trên bàn).

### 2.2 Luật "không đi qua lửa" (quyết định Q4B, Vòng 23)

Đường đi từ điểm rơi tới điểm đáp là đoạn thẳng XZ. Với mỗi đèn **đang
cháy** (`isFlameLit || isHeating`, archetype `alcohol-burner`), xét "vùng
lửa mở rộng" = footprint đèn + footprint vật rơi + khe hở 5 mm:

- **Đèn ngay dưới điểm rơi được miễn:** gốc đã nằm trong vùng lửa của nó —
  cốc đang ở ngay trên ngọn lửa đó và **bắt buộc** phải trượt ra; trượt ra
  không tính là "đi qua lửa". (Bản thân việc trượt sang chỗ trống bên cạnh
  là đúng ý Q6B — chuyển động mềm sang bên, không phải đường đi qua ngọn
  lửa.)
- **Đèn cháy khác:** đoạn thẳng mà cắt qua vùng lửa của nó → ứng viên bị
  loại. Đèn tắt chỉ là vật cản khi đáp (§2.1), không áp luật đường đi.

Kiểm chứng bằng test tường bao quanh (§5): chỉ chừa hành lang đông, đèn
thứ hai đang cháy chắn ngang hành lang → `null`; cùng setup, đèn thứ hai
tắt → đáp được ở `[0.29, 0]`.

### 2.3 Vật con đi cùng vật rơi

Reconcile đồng bộ vị trí vật `inside-vessel` theo bình cha từ **mảng gốc**
(`App.tsx`, khối sync `inside-vessel`) nên không tự kịp trong cùng một
lượt khi bình đổi XZ: nhiệt kế sẽ bị bỏ lại ở XZ cũ, lơ lửng trên đèn.
`invalidateGauzeAttachments` dời mọi vật có `attachedToInstanceId` trỏ vào
vật vừa rơi cùng delta XZ (chỉ XZ; y của vật con do sync `inside-vessel`
quyết). Lần reconcile sau sync lại về đúng XZ bình — nhất quán.

### 2.4 Đường xóa lưới — `handleDeleteInstance` (`App.tsx`)

Trước Vòng 25, xóa lưới thì hàm này hạ thẳng vật gắn vào lưới tại XZ cũ
**trước** khi reconcile chạy, nên `invalidateGauzeAttachments` không còn
cơ hội tìm chỗ trống (vật đã ở slot `bench`). Giờ: vật có slot `on-gauze`
được giữ nguyên để reconcile hạ bằng đường mới; các vật gắn khác (nhiệt kế
trong cốc bị xóa, v.v.) giữ hành vi cũ.

### 2.5 Guard không đổi

- Guard WF-11 s1 sau khi rơi **vẫn fail** (không pass): kéo lưới đi → fail
  `s1h` (đáy cốc y=0, chưa lên lưới); xóa lưới / lưới lên kệ → fail `s1g`
  (chưa có kiềng + lưới). XZ mới trên bàn không đổi kết quả pass/fail của
  bất kỳ guard nào (s1h/s1g fail trước khi xét XZ).
- Detector `HEATER_NO_PROTECTION` không đổi hành vi: cốc đáp cạnh đèn đang
  cháy mà không có lưới vẫn là trường hợp "đun không có bảo vệ" (trước Vòng
  25 cốc đáp lên đèn cũng trigger) — modal Socrates vẫn hiện đúng lúc, đó
  là hành vi dạy học có chủ ý, không phải hồi quy.
- Danh sách snap `on-gauze` không đổi (BKR + FLK + đĩa sứ + ống đong).
  Không đổi logic guard/khoa học/GUM.

## 3. File đã đổi

| File | Đổi gì |
|---|---|
| `src/three-runtime/gauzeSnap.ts` | Mới: `findFreeBenchLanding`, `ResolveFootprint`, `BenchObstacleM`, `FreeBenchLandingInput`, hằng số `GAUZE_DROP_*`, helper `rectsOverlap`/`segmentIntersectsRect`/`footprintOf`/`collectBenchObstacles`; viết lại `invalidateGauzeAttachments` (xử lý tuần tự + tìm chỗ trống + dời vật con cùng delta XZ); cập nhật comment đầu file |
| `src/App.tsx` | Import thêm `rotatedHalfExtentM`; reconcile truyền resolver chân đế (catalog `boundingBoxM` + xoay) vào `invalidateGauzeAttachments`; `handleDeleteInstance` hoãn hạ vật `on-gauze` để reconcile xử lý |
| `scripts/verify-vong14-gauze-snap.ts` | Truyền `resolveFootprint` fixture (chân đế từ catalog) để chạy đúng đường thật — assert cũ giữ nguyên, vẫn xanh |
| `scripts/verify-vong23-follow.ts` | Thêm ALC vào `resolveArch` + fixture `resolveFootprint`; truyền resolver ở các khối rơi; viết lại khối Q4B theo hành vi mới (cốc đáp sang chỗ trống gần nhất, không đáp lên đèn, không đi qua lửa) — 35 → 36 check |
| `scripts/verify-vong25-lamp-drop.ts` (mới) | 56 check (xem §5) |
| `docs/implementation/INTL_VONG25_LAMP_DROP.md` (mới) | Doc này |

## 4. Số đo dùng trong vòng này (nguồn)

Tất cả từ `mockCatalog.ts` `boundingBoxM` (width × depth), đã đối chiếu bằng
test §0 trong script mới (regex trên file catalog):

| Vật | BBox (m) | Nửa chân đế (m) |
|---|---|---|
| BKR-0001 cốc 250 ml | 0,075 × 0,075 | 0,0375 |
| ALC-0001 đèn cồn | 0,085 × 0,085 | 0,0425 |
| FLK-0001 bình tam giác | 0,085 × 0,085 | 0,0425 |
| GRD-0001 kiềng + lưới | 0,096 × 0,096 | 0,048 |
| DSH-0001 đĩa sứ | 0,095 × 0,095 | 0,0475 |
| CYL-0001 ống đong | 0,065 × 0,065 | 0,0325 |
| THM-0001 nhiệt kế | 0,025 × 0,025 | 0,0125 |

Ví dụ điển hình: cốc (0,0375) + đèn (0,0425) + khe hở (0,005) = tâm cốc
phải cách tâm đèn ≥ 0,085 m → cốc trượt sang 9 cm (vòng r=0,09 m) trong
setup WF-11 chuẩn. Không thêm số đo vật lý mới nên không có giá trị danh
nghĩa nào cần lab xác nhận thêm.

## 5. Kiểm định

Script mới `scripts/verify-vong25-lamp-drop.ts` — **56 PASSED, 0 FAILED**:

- **§0 (8):** số chân đế trong fixture khớp đúng `boundingBoxM` trong
  catalog (7 vật) + hằng số tìm kiếm (bước 1 cm, tối đa 30 cm, khe hở 5 mm).
- **§1 (8, pure `findFreeBenchLanding`):** điểm gốc trống → trả đúng điểm
  gốc; gốc bị đèn (cháy/tắt) chiếm → chỗ đáp gần nhất, không chồng đèn,
  lệch ≤ 10 cm; luật đường đi qua tường bao quanh (đèn thứ hai cháy →
  `null`, tắt → `[0.29, 0]`); bán kính giới hạn → `null`.
- **§2 (29, `invalidateGauzeAttachments`):** kéo lưới / xóa lưới / lên kệ
  với đèn cháy → cốc y=0, slot bench, không chồng đèn, trượt ≤ 15 cm, đèn
  không bị đụng, nhiệt kế dời cùng delta XZ; đèn tắt → vẫn không đáp lên
  đèn; điểm rơi trống → rơi thẳng đứng tại XZ cũ (giữ hành vi cũ); vật cản
  không phải đèn (cốc thứ hai) → cũng trượt; hai vật cùng rơi → không
  chồng nhau/đèn; mép bàn → chỗ đáp trong bàn; lưới còn đỡ → giữ nguyên;
  không resolver → fallback rơi thẳng đứng.
- **§3 (4, guard WF-11 s1):** setup chuẩn → s1k PASS trước khi rơi; kéo
  lưới đi → fail `s1h`; xóa lưới / lên kệ → fail `s1g`; không pass.
- **§4 (4, khóa tĩnh):** App truyền resolver (bbox + xoay); delete hoãn
  vật on-gauze; export `findFreeBenchLanding`; danh sách snap không đổi.

Checkpoint đầy đủ (chạy lại bởi parent — xem báo cáo bàn giao):

- `npx tsc --noEmit`: exit 0
- `npm run build`: exit 0; chunk chính 973.245 B (+2.339 B so với Vòng 24
  — code tìm chỗ đáp mới vào chunk chính; trần 1.048.576 B, biên 75.331 B)
- Toàn bộ script verify: 61/61 exit 0 (60 cũ + script mới)
- Battery: 2.391 PASS, 0 FAIL (2.334 + 56 mới + 1 từ khối Q4B Vòng 23
  viết lại), 3 SKIP (giới hạn KaTeX CSS tsx đã biết)
- Script liên quan vẫn xanh: Vòng 14 gauze-snap 30 PASSED, Vòng 23 follow 36 PASSED, WF-09/WF-15 guards 71 PASSED, Vòng 13 heater 38 PASSED

## 6. Chỉ kiểm được bằng mắt sau merge

- Cốc đáp xuống cạnh đèn (cách đèn ~9 cm) có hợp mắt không, hoạt ảnh trượt
  mềm có tự nhiên không (damp λ=14 đã có từ Vòng 23, không đổi).
- Nhiệt kế trong cốc có đi cùng cốc một cách mượt mà không (vị trí logic
  đúng ngay; hình ảnh damp theo).

## 7. Giới hạn đã biết

- Nếu bàn quá chật (không còn chỗ trống trong 30 cm quanh điểm rơi) thì
  cốc vẫn rơi thẳng đứng như cũ — có thể chồng lên đèn trong trường hợp
  hiếm đó; đã ghi rõ trong code + test (trả `null` → fallback).
- Hai vật rơi từ cùng một lưới: xử lý tuần tự nên vật rơi sau tránh vị trí
  đáp mới của vật rơi trước; nếu cả hai cùng tranh một chỗ trống duy nhất
  thì vật sau trượt tiếp ra vòng ngoài.
- BBox catalog là hình chữ nhật bao toàn bộ vật (kể cả phần nhô cao) nên
  vùng cấm đáp hơi rộng hơn chân đế thật — bảo thủ, chấp nhận được.
