# Thiết kế bổ sung dài hạn WF-04 bước b.1 — Máng nghiêng + 2 cổng quang (photogate) + beam-break + timer mịn

**Ngày:** 2026-11-28 · **Loại:** thiết kế dài hạn (chưa triển khai) · **Trạng thái:** chờ hội đồng
quyết (Phiên 15) · **Phạm vi:** chỉ thiết kế — không sửa code, không sửa script, không chạm
bất kỳ file nào khác

**Quyết định gốc của user (28/11 ~07:28):** "cứ cài bổ sung cho đầy đủ đảm bảo tốt nhất" —
bổ sung phần còn thiếu để bước b.1 **LÀM ĐƯỢC** và chấm công bằng, thay vì kẹt giữa 0 và
28,33 điểm. Thiết kế này là hiện thực hóa quyết định đó.

**Căn cứ đã đọc (chỉ đọc, không sửa):**

| Nguồn | Nội dung dùng làm căn cứ |
|---|---|
| `docs/implementation/INTL_VONG34_WF04_HONEST.md` | V34 đổi WF-04 sang "đo bằng đồng hồ bấm giây" (phương án (a)); phương án (b) máng + 2 cổng + beam-break + đồng hồ mịn + mô hình lăn được xác định là dài hạn, cần thiết kế trước |
| `src/experiments/ExperimentWorkflows.ts:360–486` | Khối WF-04 hiện tại: b.1 `:380–401` (guard OR `:397`), b.2 `:403–426`, b.3 `:428–486` |
| `src/packaging/autoGrader.ts:52–60, :123–190` | Rubric C-20 đã duyệt (V24) + `gradeWorkflowFromLogs` |
| `src/data/mockCatalog.ts` (52 assetId) | Không có asset máng/cổng; STW-0001 `:2974–3020`, SPH-0001 `:632` |
| `src/App.tsx:4400–4416` + `src/core-physics/IsoGUMMetrologyEngine.ts:166–175` | Đồng hồ sim tick 0,45 s; entry `SIM_DIGITAL_STOPWATCH` ĐCNN sim 0,45 s |
| `src/three-runtime/benchMath.ts:29–44` | Bàn 2,4 × 0,975 m; giới hạn đặt vật ±1,15 m (X) / ±0,435 m (Z) |
| `docs/implementation/BANG_TONG_GIA_DINH_LAB.md` #23 | Giả định s = 0,50 m + "máng + cổng quang tồn tại trong app" — mức **Cao**, còn mở |

---

## 1. Vấn đề: vì sao bước b.1 hiện không làm được

### 1.1. Bước b.1 gốc dạy cái gì

WF-04 là bài **KHTN 7 · Bài 9: Đo tốc độ**. Phương pháp gốc trong SGK: viên bi lăn trên máng
nghiêng, đi qua 2 cổng quang điện A và B cách nhau s = 0,50 m; cổng quang ghi thời điểm tia bị
che (beam-break) t_A và t_B; Δt = t_B − t_A; tốc độ trung bình v = s/Δt. Để làm được bước này,
học sinh cần **cả 3 thứ cùng lúc**: (a) máng để cố định quãng đường s, (b) 2 cổng quang để đo
Δt tự động, (c) viên bi chuyển động thật qua 2 cổng.

### 1.2. Trong app hiện tại thiếu cả 3 thứ — trừ viên bi

| Thứ cần | Trạng thái trong app | Căn cứ |
|---|---|---|
| Máng nghiêng (track) | **Không có** — không asset nào có assetId chứa `TRK`/`RAL` | V34 §2.4 quét dead-asset: 15 chuỗi chết trong 27 mẫu `includes()`, gồm TRK, RAL, PHO, GAT |
| Cổng quang (photogate) | **Không có** — không asset nào chứa `PHO`/`GAT` | Như trên; grep `beam`/`photogate` toàn `src/` không ra cơ chế beam-break nào (chỉ có `beamMode` của tia sáng WF-07, không liên quan) |
| Cơ chế beam-break | **Không có** — không event, không timestamp t_A/t_B nào trong codebase | Grep `beam-break`, `breakTime` = 0 kết quả; `instanceState` của mọi thiết bị không có trường thời điểm che tia |
| Mô hình lăn trên máng nghiêng | **Không có** — không có mô hình vật lý lăn/dốc nào | Grep `rolling`/`incline`/`slope` trong `src/core-physics/` = 0 kết quả |
| Timer mịn | **Không có** — dụng cụ đo thời gian duy nhất là đồng hồ bấm giây STW-0001, tick **0,45 s** | `App.tsx:4410`: `recordedTimeS += 0.45` mỗi nhịp; `SIM_DIGITAL_STOPWATCH` ĐCNN sim 0,45 s |
| Viên bi thép SPH-0001 (Ø20 mm) | **Có** | `mockCatalog.ts:632`, đã `verified` Ø20 mm (V34 §2.3) |
| Quãng đường s = 0,50 m | **Chỉ là giả định theo đề bài**, chưa đo được | V34 §2.1 + bảng giả định lab #23 (mức Cao): "s = 0,50 m; máng + cổng quang tồn tại trong app" |

### 1.3. Guard b.1 tìm cái gì — và vì sao nó không bao giờ pass

Guard b.1 hiện tại (`ExperimentWorkflows.ts:390–399`):

```ts
const track = instances.find((i) => i.assetId.includes('TRK') || i.assetId.includes('RAL'));
const gates = instances.filter((i) => i.assetId.includes('PHO') || i.assetId.includes('GAT'));
if (!track || gates.length < 2) return { isPassed: false, reasonKey: 'guard.wf04.s1a', ... };
```

Guard tìm **máng + ít nhất 2 cổng** trong các instance đang đặt trên bàn. Vì catalog không có
asset nào khớp 4 chuỗi đó, `track` luôn `undefined` và `gates` luôn rỗng — guard **fail trung
thực 100% trường hợp**, với lý do duy nhất s1a: "Máng nghiêng và cổng quang điện chưa có trong
app — bước này chưa làm được". Đây là hành vi đúng sau V34 (trước V34, điều kiện AND cũ còn
cho **pass giả** khi chỉ một phía tồn tại), nhưng hệ quả là bước b.1 **không thể pass bằng
bất kỳ thao tác nào của học sinh**: đặt gì lên bàn cũng fail, vì thứ cần đặt không tồn tại.

V34 đã làm đúng phần ngắn hạn: đổi nhãn bài thành "đo bằng đồng hồ bấm giây", hướng học sinh
sang bước 2, và ghi rõ s = 0,50 m chỉ là giả định. Nhưng V34 **không mở khóa WF-04** — bài
vẫn chưa dạy được phương pháp cổng quang, và bước b.1 vẫn là một bước chết trong chấm điểm.

### 1.4. Hệ quả chấm điểm: 0 vs 28,33 — bất công theo cả hai hướng

Rubric C-20 đã duyệt (V24, `autoGrader.ts:52–60`): 100 điểm/bài, chia đều theo số bước;
−5 điểm / lý do FAIL khác nhau; sàn 50% trọng số bước. WF-04 có **3 bước** nên mỗi bước nặng
100/3 = **33,33 điểm**, sàn bước = 16,67 điểm. Logic chấm (`gradeWorkflowFromLogs`, `:175–190`):

- Bước **không có log nào** (học sinh bỏ qua, làm đúng như `suggestedActionVi` hiện tại
  "Bỏ qua bước này — sang bước 2") → `attempted = false` → **0 điểm**.
- Bước **có log FAIL với đúng 1 lý do khác nhau** (học sinh thử bấm kiểm tra b.1, nhận s1a) →
  max(16,67; 33,33 − 5×1) = **28,33 điểm**.
- Bước có log FAIL với ≥ 4 lý do khác nhau → chạm sàn **16,67 điểm**. (Hiện tại b.1 chỉ có
  đúng 1 lý do s1a nên trường hợp này không xảy ra — nhưng phải giữ nguyên 1 lý do duy nhất
  nếu dùng phương án dự phòng ở §5, xem §5.3.)

Vậy cùng một bước **không ai làm được**, học sinh nhận **0 điểm nếu nghe lời hướng dẫn** (bỏ
qua) và **28,33 điểm nếu cố thử** (fail) — chênh nhau 28,33 điểm, tức **28% tổng điểm bài**,
hoàn toàn không phản ánh năng lực mà chỉ phản ánh học sinh có bấm thử một bước không thể pass
hay không. Đây là bất công cấu trúc, không phải do học sinh:

- **Hướng 0 điểm là bất công:** học sinh làm đúng hướng dẫn vẫn mất trắng 1/3 bài vì lỗi
  thiếu thiết bị của app.
- **Hướng 28,33 điểm cũng bất công:** học sinh được gần trọn điểm bước (85% trọng số bước)
  mà không đo được gì cả — điểm này không đo năng lực, nó đo "đã bấm thử". Nó còn dạy sai
  hành vi: bấm thử một bước không làm được để lấy điểm sàn.
- **Trần điểm WF-04 hiện tại chỉ là 66,67 điểm** (b.2 + b.3), dù học sinh làm hoàn hảo mọi
  thứ làm được. Một bài không ai đạt 100 là bài chấm sai thang đo.

Kết luận §1: **không có cách chấm nào công bằng cho một bước không làm được** — mọi phương án
chỉ là chọn "bất công ít hơn" (§5). Cách sửa đúng là làm cho bước b.1 **làm được** (§2–§4),
theo đúng quyết định của user 28/11 ~07:28.

---

## 2. Thiết kế dài hạn: máng + 2 cổng quang + beam-break + timer mịn

Nguyên tắc thiết kế: **mọi số đo phải sinh ra từ sự kiện vật lý trong mô phỏng, không nhập tay,
không mặc định**. Nếu chưa có số đo thì guard fail — giống quy tắc C-09 (v2.5.0) đã áp cho
b.3: "không dùng giá trị mặc định 0,42 s — chưa có số đo thật thì guard phải fail".

### 2.1. Thiết bị mới trong catalog (3 asset)

| Asset | assetId đề xuất | Archetype mới | Vai trò |
|---|---|---|---|
| Máng nghiêng | `OL3D-EQP-TRK-0001` | `inclined-track` | Đường lăn cố định s; có vạch chia + 2 khấc định vị cổng A/B cách nhau 0,50 m |
| Cổng quang A | `OL3D-EQP-PHO-0001` | `photogate-sensor` | Cặp phát–thu tia hồng ngoại, kẹp lên máng tại khấc A |
| Cổng quang B | `OL3D-EQP-PHO-0002` | `photogate-sensor` | Cùng loại với A, kẹp tại khấc B (2 instance của cùng 1 archetype, khác assetId để guard đếm đủ 2) |

Ghi chú catalog:

- **assetId phải chứa đúng chuỗi guard tìm** (`TRK`, `PHO`) — guard b.1 hiện tại tìm
  `includes('TRK')/('RAL')` và `includes('PHO')/('GAT')` nên asset mới khớp ngay, không cần
  sửa chuỗi tìm của guard (chỉ sửa logic kiểm tra, xem §2.5). Chuỗi `RAL`/`GAT` giữ lại làm
  alias dự phòng, không dùng cho asset mới.
- **Archetype mới bắt buộc phải có model procedural thật.** Tiền lệ trong catalog
  (`mockCatalog.ts:3198`): archetype lạ không có model sẽ chỉ hiện **hộp xám fallback** —
  không chấp nhận được cho thiết bị học sinh phải thao tác chính xác (kẹp đúng khấc, tia phải
  cắt ngang đường lăn). Cần thêm 2 procedural model mới trong `ProceduralLabModels.ts`
  (`inclined-track`, `photogate-sensor`) + profile điều khiển trong
  `DeviceControlProfilesData.ts` nếu cổng có nút/chế độ (xem §2.4).
- **Kích thước phải vừa bàn:** bàn 2,4 × 0,975 m, giới hạn đặt vật ±1,15 m (X) / ±0,435 m
  (Z) (`benchMath.ts:29–44`). Máng dài **1,00 m** (đủ chứa s = 0,50 m + đoạn tăng tốc trước
  cổng A + đoạn dừng sau cổng B), đặt dọc trục X trên bàn, chân đế thấp. Cổng quang kẹp ngang
  máng, tia cắt vuông góc với đường lăn, cao vừa tầm viên bi Ø20 mm.
- **Mỗi asset cần mục từ đầy đủ như asset hiện có:** `summary` vi/en trung thực (ghi rõ độ
  phân giải sim — xem §2.3), `leastCount` với `status` (`verified` chỉ khi có số liệu phòng
  lab thật, không thì `reported` — theo quy ước V15), `geometry.dimensions` + `boundingBoxM`,
  `tags` (`khtn-7`, `do-toc-do`, `cong-quang`).

### 2.2. Bố trí trên bàn / kệ

1. **Máng đặt trên bàn** (không đặt trên kệ — kệ Z = −0,450 m đã ngoài clamp tay
   ±0,435 m, và thao tác thả bi cần không gian bàn). Máng nằm dọc trục X, đầu cao ở phía
   −X, đầu thấp ở phía +X (học sinh thả bi ở đầu cao, bi lăn về phía đầu thấp).
2. **2 cổng kẹp lên máng tại khấc A và khấc B**, cách nhau đúng 0,50 m theo vạch chia in trên
   máng. Khấc là vị trí **ràng buộc** (snap): cổng chỉ gắn được tại khấc, không đặt tự do —
   nhờ đó khoảng cách s giữa 2 cổng là **đo được từ vị trí khấc**, không phải số gõ tay.
   (Phiên bản sau có thể cho trượt tự do + đọc s trên thước; v1 giữ khấc cố định để s luôn
   đúng 0,50 m và guard đơn giản — xem câu hỏi mở Q2 §7.)
3. **Viên bi SPH-0001** đặt tại điểm thả ở đầu cao của máng (có khấc giữ bi trước khi thả).
4. **Đồng hồ STW-0001 không còn tham gia WF-04** sau khi bổ sung (xem §2.6): học sinh vẫn
   có thể để đồng hồ trên bàn, nhưng Δt chấm điểm chỉ lấy từ cổng quang.

### 2.3. Cơ chế beam-break + timer mịn

**Beam-break (sự kiện che tia) — định nghĩa chính xác, vì cả phép đo dựa vào nó:**

- Mỗi cổng có một tia (mô phỏng bằng đoạn thẳng phát–thu cắt ngang đường lăn, cao ngang tâm
  bi). Khi **mép trước của viên bi** cắt tia, cổng ghi một sự kiện beam-break với thời điểm
  `t_break` và cổng ghi `gateId` (`A`/`B`).
- **Mốc kích hoạt thống nhất mép trước** cho cả 2 cổng: nhờ đó đường kính bi (Ø20 mm) triệt
  tiêu trong Δt = t_B − t_A — không cần hiệu chỉnh đường kính. Nếu một cổng kích hoạt theo
  mép trước và cổng kia theo tâm bi thì Δt lệch đúng một bán kính bi — đây là lỗi phải khóa
  bằng assert (§6).
- Sự kiện chỉ sinh ra khi **bi đang lăn trên máng** (bi thuộc máng, xem §2.5). Bi lăn ngang
  qua cổng đang để trên bàn (không gắn máng) không sinh sự kiện — chống "đo" bằng cách vẫy
  bi qua cổng bằng tay.
- Mỗi cổng lưu tối đa **1 lần break cho 1 lượt thả** (lượt thả = từ lúc bi rời khấc giữ tới
  lúc bi dừng/rời máng). Bi lăn qua rồi lăn ngược lại (nếu có) không ghi đè t_A/t_B của lượt
  đó; muốn đo lại thì thả lại lượt mới (nút đặt lại trên cổng hoặc thả bi mới).

**Timer mịn — tách khỏi vòng tick 0,45 s của đồng hồ bấm giây:**

- **Vấn đề của timer cũ:** `App.tsx:4404–4412` tăng `recordedTimeS` thêm 0,45 s mỗi nhịp
  cho mọi `digital-stopwatch` đang chạy. Với Δt giữa 2 cổng cỡ ~0,5–2 s (xem §2.4), ĐCNN
  0,45 s cho U95 tương đối ~29% (Δt = 2 tick) tới ~58% (Δt = 1 tick) — V34 §2.1 đã tính.
  Timer này **không dùng được** cho cổng quang.
- **Timer mới:** đồng hồ cổng quang chạy trên **đồng hồ mô phỏng riêng, độ phân giải sim
  0,001 s (1 ms)**, hiển thị 3 chữ số thập phân (vd `Δt = 0,842 s`). Nguồn thời gian là thời
  gian mô phỏng (sim clock theo khung hình / `performance.now()` của phiên đo), **không phải**
  vòng tick 0,45 s. Khi beam-break xảy ra, timestamp lấy từ sim clock tại khung hình đó.
- **Độ phân giải sim 1 ms là đề xuất thiết kế, chưa phải số đã xác nhận:** cổng quang thật
  trong phòng lab của trường có độ phân giải bao nhiêu phải đối chiếu trước khi chốt
  (ghi vào `BANG_TONG_GIA_DINH_LAB.md` nếu chưa xác nhận — như quy ước V15: `reported`
  cho tới khi có số liệu thật). Nếu phòng lab không có cổng quang thật thì ghi rõ "độ phân
  giải sim 1 ms là lựa chọn thiết kế, chưa đối chiếu thiết bị thật" và **không** ghi
  `verified` vào catalog.
- **GUM:** thêm entry mới vào `TT38_METROLOGY_CATALOG` (vd `PHOTOGATE_TIMER`, ĐCNN sim
  0,001 s, `status: 'reported'`), lan truyền U95 cho v = s/Δt bằng đúng hàm
  `propagateVelocityUncertainty` đã dùng ở b.3. Với Δt ~0,8 s và U95(Δt) ~0,001 s, U95
  tương đối của v rơi về ~0,1% — lúc này nguồn không đảm bảo chính chuyển sang **s**
  (vạch chia trên máng, ĐCNN 1 mm → U95(s)/s ~0,2% với s = 0,50 m) và **mô hình lăn**
  (xem §2.4). Reason pass của b.3 mới phải ghi cả 3 nguồn này, không chỉ Δt.

### 2.4. Mô hình lăn + thao tác học sinh

**Mô hình lăn (tối thiểu, trung thực):**

- Bi bắt đầu đứng yên tại khấc giữ ở đầu cao, được thả (học sinh bấm "thả" hoặc dùng tay ảo
  gạt chốt giữ — tay ảo đã có ở GĐ1–GĐ3, dùng lại thao tác cầm/thả, không chế thao tác mới
  nếu không cần).
- Bi lăn xuống dốc với gia tốc không đổi theo mô hình lăn không trượt của khối cầu đặc
  (a = g·sinθ·5/7, g lấy từ biến trọng lực single-source đã có — Trái Đất 9,81 m/s² theo
  quyết định 26/11). Hệ số 5/7 và góc θ là **giả định mô hình, phải ghi vào bảng giả định
  lab** và đối chiếu khi có số liệu thật; **không** dùng hệ số này để "sửa" Δt đo được —
  Δt luôn là số đo từ beam-break, mô hình chỉ quyết định **hình ảnh chuyển động** (bi lăn
  nhanh dần đều) và kiểm tra tính hợp lý (Δt đo được có cùng bậc độ lớn với Δt mô hình
  không — lệch quá xa thì cảnh báo, không tự sửa số).
- **Góc nghiêng θ:** v1 cố định **một góc duy nhất** (đề xuất ~8°, chọn sao cho Δt giữa 2
  cổng rơi vào khoảng 0,5–2 s — đủ dài so với timer 1 ms, đủ ngắn để một tiết học đo nhiều
  lượt). Góc chính xác chốt sau khi chạy thử mô hình (tính Δt dự kiến từ a và s, ghi vào
  doc triển khai). Phiên bản sau có thể cho chỉnh góc 3 nấc — không làm ở v1 (xem Q3 §7).
- Bi dừng ở cuối máng (gờ chặn + đệm mềm mô phỏng) — không lăn rơi khỏi bàn.

**Thao tác học sinh (luồng chuẩn, 1 lượt đo):**

1. Đặt máng lên bàn → đặt 2 cổng vào khấc A/B (nghe "cạch" snap, đèn cổng sáng) → đặt bi
   vào khấc giữ ở đầu cao.
2. Bấm "Thả bi" (hoặc gạt chốt bằng tay ảo). Bi lăn qua cổng A (đèn A nháy, ghi t_A) rồi
   qua cổng B (đèn B nháy, ghi t_B). Màn hình cổng hiện Δt = t_B − t_A ngay sau khi qua B.
3. Đọc Δt, tính v = s/Δt (s = 0,50 m đọc trên vạch máng). Muốn đo lại: đặt lại bi, thả lại
   lượt mới — mỗi lượt là một số đo độc lập, không ghi đè lượt cũ trong log.

**Chống bịa số (bắt buộc, kế thừa quy tắc C-09 + V34-S1):**

- **Không có số đo thì không chấm:** b.3 mới chỉ pass khi cả t_A và t_B đều đã ghi trong
  lượt thả hiện tại. Không có trường nhập Δt tay, không có nút "điền số đo", không dùng
  `recordedTimeS` của đồng hồ bấm giây làm Δt cho WF-04 nữa.
- **Không đo hộ:** timestamp chỉ sinh từ beam-break khi bi lăn trên máng; không có API nội
  bộ nào cho phép guard/test "đặt sẵn" t_A/t_B ngoài fixture kiểm định (fixture chỉ tồn tại
  trong script verify, không lọt vào runtime).
- **Không sửa số sau đo:** t_A/t_B của một lượt là bất biến; đo lại = lượt mới. Log ghi đủ
  (lượt số mấy, t_A, t_B, Δt, s, v) để giáo viên kiểm tra lại.

### 2.5. Guard mới kiểm tra cái gì

**b.1 mới — "Bố trí máng nghiêng và 2 cổng quang điện"** (thay guard OR hiện tại):

| # | Kiểm tra | Fail khi | reasonKey đề xuất |
|---|---|---|---|
| G1 | Có máng `TRK` trên bàn | Không có máng | `guard.wf04.p1a` — "Chưa đặt máng nghiêng lên bàn" |
| G2 | Có ≥ 2 cổng `PHO` | Thiếu cổng (0 hoặc 1) | `guard.wf04.p1b` — "Chưa đủ 2 cổng quang điện (đang có n)" |
| G3 | Cổng **gắn trên máng** (vị trí cổng nằm trong biên máng, tại khấc) | Cổng để rời trên bàn/kệ | `guard.wf04.p1c` — "Cổng quang chưa kẹp vào máng — đặt cổng vào khấc A/B trên máng" |
| G4 | **Thứ tự cổng đúng**: A ở phía đầu cao (thượng lưu), B ở phía đầu thấp (hạ lưu) | A/B đảo ngược | `guard.wf04.p1d` — "Cổng A phải ở phía trên (đầu cao), cổng B ở phía dưới — đang bị đảo" |
| G5 | **Khoảng cách s đo được từ vị trí 2 khấc** = 0,50 m (sai số cho phép ±1 mm theo vạch chia) | s ≠ 0,50 m | `guard.wf04.p1e` — "Khoảng cách 2 cổng chưa đúng 0,50 m" (chỉ xảy ra nếu v1 cho trượt tự do — với khấc cố định, check này là chốt chặn) |
| G6 | Có bi SPH-0001 tại điểm thả (khấc giữ) | Chưa có bi | `guard.wf04.p1f` — "Chưa đặt viên bi vào điểm thả trên máng" (kế thừa check bi V34-S1 ở b.3 cũ, dời lên b.1 vì bi giờ là một phần của bố trí) |

Pass b.1 khi G1–G6 đều đạt → reason pass `guard.wf04.p1g`: "Đã bố trí máng nghiêng và
2 cổng quang điện (A–B cách nhau 0,50 m), viên bi đã ở điểm thả". Thứ tự kiểm tra G1→G6
theo đúng thứ tự học sinh bố trí, để hint đầu tiên học sinh nhận được luôn là việc cần làm
tiếp theo (không dội 6 lỗi cùng lúc).

**b.2 mới — "Thả bi và ghi nhận Δt bằng cổng quang"** (thay b.2 đồng hồ bấm giây cũ):

- Pass khi trong lượt thả hiện tại đã có **cả t_A và t_B**, t_B > t_A, Δt > 0.
- Fail `guard.wf04.p2a` khi chưa thả bi / chưa có beam-break nào; fail `guard.wf04.p2b`
  khi chỉ có t_A (bi dừng/kẹt giữa A và B — hint: kiểm tra bi có bị kẹt không, thả lại);
  fail `guard.wf04.p2c` khi t_B ≤ t_A (đảo cổng hoặc sự kiện lỗi — không bao giờ pass bằng
  số đảo).
- Reason pass ghi đủ: `Δt = t_B − t_A` (3 chữ số thập phân) + "đo bằng cổng quang, không
  phải bấm tay".

**b.3 mới — "Tính tốc độ v = s/Δt"** (thay b.3 bấm tay cũ):

- Lấy s từ vị trí khấc (0,50 m, **đo được**, không còn là "giả định theo đề bài") và Δt từ
  beam-break; tính v ± U95 bằng `propagateVelocityUncertainty` với entry `PHOTOGATE_TIMER`
  + U(s) từ vạch chia máng (ĐCNN 1 mm).
- Fail khi chưa có Δt hợp lệ từ b.2 (kế thừa s3b/s3c theo nghĩa mới: "chưa có số đo cổng
  quang"); **bỏ nhánh cảnh báo s3f** (Δt ≤ 0,90 s) vì timer 1 ms làm cảnh báo đó vô nghĩa —
  thay bằng cảnh báo mới khi Δt quá ngắn so với timer (vd Δt < 0,05 s: bi lăn quá nhanh hoặc
  cổng đặt sai — kiểm tra lại góc máng).
- Khi b.1–b.3 mới chạy, **bảng giả định lab #23 được đóng**: "máng + cổng quang tồn tại
  trong app" không còn là giả định; s = 0,50 m chuyển từ "giả định theo đề bài" sang "đo
  được từ vị trí khấc" (vẫn cần đối chiếu SGK KHTN 7 Bài 9 để xác nhận 0,50 m đúng đề bài —
  việc đối chiếu này giữ lại làm mục kiểm bằng tay, xem §6.4).

**i18n:** mọi reasonKey mới (`p1a`–`p1g`, `p2a`–`p2c`, b.3 mới) phải có đủ vi + en trong
`src/i18n/vi.ts` / `en.ts`, giữ mẫu tĩnh có param (p0/p1/p2) như quy ước V34-s3f — không
dùng param điều kiện. Các key cũ s1a/s1b/s2a/s2b/s3a–s3f **giữ lại** (không xóa) để log cũ
và script V34 vẫn đọc được; chỉ ngừng dùng trong guard mới.

### 2.6. Cái gì thay đổi, cái gì giữ nguyên

| Hạng mục | Thay đổi |
|---|---|
| Catalog `mockCatalog.ts` | +3 asset (TRK-0001, PHO-0001, PHO-0002) + 2 procedural archetype mới |
| `ProceduralLabModels.ts` | +2 model procedural (máng có vạch + khấc; cổng có tia + đèn) |
| Timer | +1 đồng hồ cổng quang sim 1 ms, tách khỏi vòng tick 0,45 s (`App.tsx:4404–4412` **giữ nguyên** cho STW — đồng hồ bấm giây vẫn dùng cho bài khác) |
| `IsoGUMMetrologyEngine.ts` | +1 entry `PHOTOGATE_TIMER` (ĐCNN sim 0,001 s, `reported`) |
| `ExperimentWorkflows.ts` WF-04 | Viết lại guard b.1/b.2/b.3 theo §2.5; title bài trở lại "Đo tốc độ bằng cổng quang điện" (bỏ nhãn "bằng đồng hồ bấm giây" của V34 — vì lúc đó phương pháp thật đã có) |
| `BANG_TONG_GIA_DINH_LAB.md` | Đóng #23 (máng/cổng tồn tại); thêm 2 giả định mới: hệ số lăn 5/7 + góc θ v1 (chưa đối chiếu lab) |
| Rubric C-20 (`autoGrader.ts`) | **Không đổi số nào** (xem §3.2) |
| Đồng hồ STW-0001, viên bi SPH-0001 | Giữ nguyên; STW không còn tham gia WF-04 nhưng vẫn là thiết bị hợp lệ cho bài khác |
| Script verify V34/V15 | Giữ nguyên, chạy hồi quy (xem §6.3) |

---

## 3. Chấm điểm công bằng sau khi bổ sung

### 3.1. Bước b.1 chấm như các bước khác

Sau khi bổ sung, b.1 là một bước **làm được bình thường**: học sinh đặt máng + 2 cổng + bi
(G1–G6) thì pass 33,33 điểm; làm sai thì fail với đúng lý do sai của mình (−5/lý do, sàn
16,67) — giống hệt mọi bước khác trong mọi workflow. Không còn bước nào "không bao giờ pass".

### 3.2. Điểm số thay đổi thế nào so với hiện tại

| Chỉ số | Hiện tại (sau V34) | Sau khi bổ sung | Thay đổi |
|---|---|---|---|
| Điểm tối đa WF-04 khi làm hoàn hảo | 66,67 (chỉ b.2 + b.3) | **100** (b.1 + b.2 + b.3) | +33,33 — bài lần đầu đạt được 100 |
| Điểm b.1 khi bỏ qua | 0 | 0 (không đổi — bỏ qua vẫn 0, đúng rubric) | 0 — nhưng giờ "bỏ qua" là lựa chọn của học sinh, không phải chỉ dẫn bắt buộc |
| Điểm b.1 khi thử rồi fail (1 lý do) | 28,33 (điểm "bấm thử") | 28,33 cho **1 lỗi thật** (vd thiếu 1 cổng) — cùng con số, khác ý nghĩa: giờ nó trừ cho lỗi cụ thể, không phải cho "thiết bị không tồn tại" | Ý nghĩa đổi: từ điểm sàn của bước chết → điểm trừ lỗi thật |
| Điểm b.1 khi fail ≥ 4 lý do khác nhau | 16,67 (sàn — hiện không xảy ra vì chỉ có 1 lý do s1a) | 16,67 khi mắc ≥ 4 lỗi bố trí khác nhau | Sàn giờ có ý nghĩa thật |
| Điểm b.1 khi pass | Không thể xảy ra | **33,33** | Mới hoàn toàn |
| Số trong rubric C-20 | 100 / −5 sàn 50% / −10 / −3 trần −9 / −5 trần −10 | **Không đổi** | Không cần user duyệt lại số rubric (V24 giữ nguyên hiệu lực); chỉ cần ghi chú trong doc triển khai rằng "b.1 đã làm được, thang 100 điểm của WF-04 giờ đạt được" và báo giáo viên biết điểm WF-04 cũ (tối đa 66,67) không so sánh trực tiếp được với điểm mới (tối đa 100) |
| Điểm các bài khác | Không ảnh hưởng | Không ảnh hưởng | Rubric dùng chung không đổi số; chỉ WF-04 đổi guard |

**Lưu ý cho giáo viên (ghi vào tài liệu giáo viên khi triển khai):** điểm WF-04 của học sinh
làm bài **trước** bổ sung (trần 66,67) và **sau** bổ sung (trần 100) không đặt chung một bảng
so sánh được. Nếu nhà trường đã chấm WF-04 bản đồng hồ bấm giây, giữ nguyên điểm cũ theo thang
cũ và chỉ áp thang mới cho lượt làm sau bổ sung — hoặc chấm lại. Đây là hệ quả của việc sửa
thang đo, không phải lỗi chấm.

---

## 4. Phương án triển khai: VÒNG RIÊNG sau vòng C-20 — không nằm trong vòng C-20

**Quyết định: thiết kế này triển khai thành VÒNG RIÊNG (cụm vòng riêng), SAU vòng chấm điểm
C-20. Không nằm trong vòng C-20.**

### 4.1. Lý do (phạm vi — rủi ro — phụ thuộc)

1. **Phạm vi khác hẳn nhau.** Vòng C-20 là vòng **chấm điểm** (rubric đã duyệt V24, logic
   `gradeWorkflowFromLogs`, hiển thị điểm, trừ ngộ nhận/gợi ý/meniscus). Cụm photogate là
   vòng **thiết bị + vật lý + đo lường**: 3 asset mới, 2 model procedural mới, 1 timer mới
   tách khỏi vòng tick 0,45 s, 1 mô hình lăn, guard viết lại cả 3 bước, 1 entry GUM mới.
   Gộp 2 phạm vi vào 1 vòng sẽ làm vòng đó vừa to vừa khó kiểm định (script verify phải khóa
   cả chấm điểm lẫn vật lý cùng lúc), đúng kiểu vòng "quá tải" mà các phiên hội đồng đã
   nhiều lần yêu cầu tách.
2. **Rủi ro chạm chéo cao.** Timer mới tách khỏi vòng tick `App.tsx:4404–4412` là vùng code
   dùng chung cho mọi đồng hồ đang chạy; model procedural mới tăng kích thước chunk chính
   (sau V44 chunk đã 1.003.475 B, ngưỡng báo động 1.030.000 B — V44 §3; thêm 2 model 3D +
   logic timer phải đo lại chunk sau mỗi vòng con). Vòng C-20 không chạm các vùng này —
   giữ C-20 sạch để nó về đích đúng hạn, rồi mới mở cụm photogate.
3. **Phụ thuộc một chiều, đúng thứ tự.** Cụm photogate **phụ thuộc** C-20 đã xong (điểm b.1
   mới chỉ có nghĩa khi rubric C-20 đang chạy đúng), nhưng C-20 **không phụ thuộc**
   photogate (C-20 chấm được mọi workflow khác ngay cả khi b.1 còn chết — chỉ là WF-04 bị
   trần 66,67 tạm thời). Thứ tự đúng là C-20 trước, photogate sau — không có phụ thuộc ngược
   nào bắt phải làm song song.
4. **Cần câu trả lời từ phòng lab trước khi code** (xem Q1–Q5 §7): độ phân giải cổng quang
   thật, s = 0,50 m có đúng SGK Bài 9 không, góc máng bao nhiêu là hợp lý. Vòng C-20 không
   cần các câu này; cụm photogate cần — chờ câu trả lời trong lúc C-20 chạy là đúng nhịp,
   không làm chậm C-20.

### 4.2. Ước lượng: 3 vòng con, thứ tự sau C-20

Thứ tự đề xuất trong backlog (sau vòng C-20; xen trước nhóm guard sau rubric nếu hội đồng
chốt — vì WF-04 là workflow duy nhất còn bước chết, ưu tiên hơn nhóm guard chung):

| Vòng con | Nội dung | Đầu ra chính |
|---|---|---|
| **P1 — Thiết bị + timer + beam-break** | 3 asset catalog + 2 model procedural + timer sim 1 ms + sự kiện beam-break (mép trước) + mô hình lăn v1 (góc cố định, hệ số 5/7 ghi giả định) + đặt được lên bàn, thả bi lăn qua 2 cổng thấy đèn nháy + Δt hiện | Asset + timer + beam-break chạy được bằng tay thật (chưa chấm điểm) |
| **P2 — Guard + GUM + i18n** | Viết lại guard b.1 (G1–G6) / b.2 / b.3 theo §2.5 + entry `PHOTOGATE_TIMER` + lan truyền U95 mới + reasonKey vi/en + đổi title bài về "cổng quang điện" + đóng giả định #23, thêm giả định hệ số lăn/góc | WF-04 chấm được bằng cổng quang; đồng hồ bấm giây rút khỏi WF-04 |
| **P3 — Kiểm định + doc + chốt** | Script verify mới (§6) + chạy battery + đo chunk + kiểm tay thật (thả bi thật trên UI, đọc Δt, đối chiếu Δt mô hình) + doc vòng + cập nhật tài liệu giáo viên (thang điểm mới §3.2) | Cụm photogate chốt kiểm chứng xong |

- **Tổng: 3 vòng.** Không gộp P1+P2 (P1 là vật lý/thiết bị, P2 là logic chấm — tách để khi
  P2 fail thì biết chắc không phải do model 3D; và để P1 có thể kiểm bằng tay thật trước khi
  khóa guard).
- **Không tách nhỏ hơn:** P1 đã là vòng lớn; tách timer ra khỏi asset sẽ tạo vòng "chỉ có
  timer không đo được gì" — không kiểm chứng được độc lập, không nên tách.
- **Điều kiện vào P1:** có câu trả lời Q1 (độ phân giải cổng thật) + Q4 (s = 0,50 m đúng SGK
  không) — nếu chưa có thì P1 vẫn làm được với giá trị thiết kế 1 ms / 0,50 m nhưng phải ghi
  `reported` (không `verified`) và để lại mục kiểm bằng tay sau merge; **không chặn P1**.
- **Điều kiện dừng cụm:** script §6 đạt 100% + battery xanh + kiểm tay thật đạt (§6.4) +
  chunk dưới ngưỡng báo động.

---

## 5. Phương án dự phòng nếu bổ sung vượt phạm vi

### 5.1. Khi nào dùng phương án này

Chỉ dùng nếu hội đồng **quyết không làm** thiết kế dài hạn (§2–§4) — vd chunk chạm trần,
hoặc phòng lab quyết định bỏ hẳn phương pháp cổng quang khỏi chương trình. Phương án này
**không thay code guard**, chỉ thay **chữ hướng dẫn + cách giáo viên đọc điểm** — làm được
ngay trong vòng C-20 với chi phí ~0 (1–2 chuỗi i18n + 1 ghi chú tài liệu giáo viên).

### 5.2. Lựa chọn: **thử rồi fail = 28,33 điểm** — công bằng nhất cho học sinh

Trong 2 lựa chọn (bỏ qua = 0 / thử rồi fail = 28,33), chọn **thử rồi fail = 28,33 điểm**.

**Lý do (4 điểm, theo thứ tự quan trọng):**

1. **Lỗi thuộc về app, không thuộc về học sinh — không được trừ hết điểm của học sinh vì
   lỗi của app.** Bước b.1 không pass được vì catalog thiếu thiết bị. Học sinh không có
   cách nào làm đúng bước này dù hiểu bài hoàn toàn. Cho 0 điểm là trừng phạt học sinh vì
   thiếu sót của nhà phát triển. 28,33 điểm (33,33 − 5) vẫn **trừ 5 điểm** để ghi nhận bước
   chưa đạt — không cho trọn điểm — nhưng không xóa trắng 1/3 bài.
2. **Đúng ý định của sàn 50% trong rubric đã duyệt.** Sàn bước (16,67) và mức trừ −5/lý do
   được duyệt để "học sinh đã cố gắng không về 0". Học sinh bấm kiểm tra b.1 là đã **thử**
   (attempted = true trong `gradeWorkflowFromLogs`); rubric phân biệt attempted/không
   attempted chính là để thưởng nỗ lực thử. Bỏ qua = 0 là hành vi rubric đã tính là "không
   làm gì cả" — không mô tả đúng học sinh đã đọc hướng dẫn và thử.
3. **Khuyến khích hành vi học đúng.** Nếu bỏ qua được 0 và thử được 28,33, học sinh học
   được "cứ thử đi, thử thì không mất gì" — đúng tinh thần thực nghiệm. Ngược lại, nếu
   hướng dẫn hiện tại ("Bỏ qua bước này") dẫn tới 0, học sinh học được "nghe lời thì mất
   điểm" — dạy sai hành vi, mất niềm tin vào hướng dẫn.
4. **Nhất quán với cách rubric đối xử với các bước khó khác.** Mọi bước khác trong app đều
   cho 28,33 khi thử và fail 1 lý do. Chỉ riêng b.1 là "thử cũng không có cửa pass". Đối xử
   b.1 như mọi bước khác (thử → 28,33) là cách duy nhất giữ **một thang đo cho mọi bước** mà
   không sửa code chấm điểm.

**Nhược điểm phải nói thẳng (không giấu):** 28,33 điểm cho một bước "không đo được gì" là
điểm **không đo năng lực** — học sinh được 85% trọng số bước mà chưa chứng minh được gì, và
nó tạo động cơ "bấm thử để lấy điểm sàn" (gaming). Đây là lý do phương án này chỉ là
**dự phòng tạm thời**, không phải đáp án: nó chọn "bất công ít hơn" chứ không hết bất công.
Phải ghi rõ trong tài liệu giáo viên rằng điểm WF-04 giai đoạn này **không phản ánh năng lực
đo bằng cổng quang**, và phải thay bằng thiết kế dài hạn ngay khi có thể.

### 5.3. Cách áp dụng dự phòng (không sửa guard, chỉ sửa chữ)

1. Đổi `suggestedActionVi` b.1 từ "Bỏ qua bước này — sang bước 2" thành: "Bấm kiểm tra bước
   này để hệ thống ghi nhận em đã thử — bước này chưa làm được vì máng và cổng quang chưa có
   trong app, nên em sẽ nhận 28,33/33,33 điểm cho nỗ lực thử (trừ 5 điểm vì bước chưa đạt),
   rồi sang bước 2". (EN tương ứng.)
2. Giữ nguyên **đúng 1 lý do fail duy nhất s1a** cho b.1 — không thêm lý do mới. Nếu thêm
   lý do thứ 2, học sinh thử sẽ bị trừ 10 (23,33 điểm) thay vì 5; nếu ≥ 4 lý do sẽ chạm sàn
   16,67. Một lý do duy nhất là điều kiện để "thử = 28,33" đúng với mọi học sinh.
3. Ghi chú trong `GradeReportModal` / tài liệu giáo viên: "Điểm WF-04 giai đoạn này tối đa
   66,67 + 28,33 = 95,00 nếu học sinh thử b.1; 28,33 điểm của b.1 là điểm ghi nhận nỗ lực,
   không phải điểm đo được — sẽ thay bằng chấm thật sau khi bổ sung cổng quang."
4. **Không** đổi `AUTO_GRADER_RUBRIC`, **không** đổi `gradeWorkflowFromLogs`, **không** đổi
   guard b.1. Mọi con số rubric đã duyệt V24 giữ nguyên.

---

## 6. Kế hoạch kiểm định

### 6.1. Script mới

**Tên file:** `scripts/verify-vongXX-wf04-photogate.ts` (XX = số vòng triển khai P2/P3 do
hội đồng gán khi giao việc — không tự gán số vòng trong doc thiết kế này; script ra đời ở
P3, khóa cả P1+P2).

**Số assert ước lượng: ~75–90 assert**, chia § như sau:

| § | Nội dung | Assert ước lượng |
|---|---|---|
| §0 | Catalog: 3 assetId mới tồn tại (`TRK-0001`, `PHO-0001`, `PHO-0002`); archetype `inclined-track`/`photogate-sensor` có model procedural (không phải hộp xám fallback); kích thước máng ≤ bàn; `leastCount` timer ghi rõ 0,001 s sim + status `reported` (chưa `verified` nếu chưa đối chiếu lab) | ~12 |
| §1 | Guard b.1 (G1–G6): fixture đủ máng+2 cổng+bi → pass p1g; thiếu máng → p1a; 1 cổng → p1b; cổng để rời bàn → p1c; đảo A/B → p1d; thiếu bi → p1f; mỗi fail đúng 1 reasonKey | ~18 |
| §2 | Beam-break: fixture lượt thả đầy đủ → t_A < t_B, Δt > 0; chỉ t_A (bi kẹt) → p2b; không thả → p2a; t_B ≤ t_A → p2c; bi vẫy qua cổng rời máng → không sinh sự kiện; 2 lượt thả → 2 bộ timestamp độc lập, không ghi đè | ~16 |
| §3 | Timer mịn: Δt hiển thị 3 chữ số thập phân; Δt không phải bội số 0,45 s (tripwire: assert Δt % 0,45 ≠ 0 với fixture Δt = 0,842 s — bắt nếu ai đó nối nhầm timer cổng quang vào vòng tick STW); `recordedTimeS` của STW không được dùng làm Δt cho WF-04 | ~8 |
| §4 | Guard b.3 + GUM: v = s/Δt với s = 0,50 m từ vị trí khấc; U95 lan truyền bằng entry `PHOTOGATE_TIMER`; reason pass ghi đủ v ± U95 + s đo được; không có Δt → fail (không bịa số — tripwire C-09); nhánh cảnh báo s3f cũ không còn kích hoạt | ~12 |
| §5 | i18n: mọi reasonKey mới có đủ vi + en; `translate() === reasonVi`; placeholder vi/en khớp; key cũ s1a–s3f còn tồn tại (không xóa) | ~10 |
| §6 | Hồi quy: script V34 chạy lại 89/0; script V15 (GUM) chạy lại không fail; `verify-i18n.ts` xanh; `tsc --noEmit` exit 0; `npm run build` exit 0; chunk chính dưới ngưỡng báo động 1.030.000 B | ~8 |
| §7 | Doc bắt buộc: doc vòng triển khai có bảng địa chỉ đã chạm (file + dòng, xác minh bằng grep, không ghi theo trí nhớ — theo quy ước V34 §4); bảng giả định #23 đã đóng + 2 giả định mới (hệ số lăn, góc θ) đã ghi | ~4 |

### 6.2. Tiêu chí nghiệm thu (cụm photogate chỉ "xong" khi đủ cả 6)

1. Script §6.1: **100% PASSED, 0 FAILED** (mục tiêu ~75–90 assert, không đặt trần dưới —
   thêm assert khi phát hiện thêm trường hợp biên trong lúc triển khai).
2. Toàn bộ battery `scripts/verify-*.ts`: **mọi script exit 0, 0 FAIL** (đặc biệt V34, V15,
   i18n — 3 script trực tiếp liên quan WF-04/GUM).
3. `tsc --noEmit` exit 0; `npm run build` exit 0; chunk chính **< 1.030.000 B** (ngưỡng báo
   động sau V44).
4. **Kiểm tay thật trên UI** (không chỉ fixture): thả bi thật bằng tay/chuột trên bản build,
   thấy đèn 2 cổng nháy theo thứ tự A→B, Δt hiện 3 chữ số thập phân, v tính ra cùng bậc độ
   lớn với v mô hình (lệch < 20% thì đạt; lệch hơn thì xem lại góc θ / hệ số lăn, không sửa
   Δt đo được).
5. **Kiểm tính công bằng chấm điểm:** 1 lượt làm mẫu hoàn hảo đạt **100 điểm WF-04**;
   1 lượt thiếu 1 cổng đạt đúng 28,33 ở b.1 (không phải 0, không phải 33,33); 1 lượt bỏ qua
   b.1 đạt 0 ở b.1.
6. Doc vòng triển khai + tài liệu giáo viên đã cập nhật (§3.2 — thang điểm mới, không so
   sánh điểm cũ/mới chung bảng).

### 6.3. Hồi quy bắt buộc (không được vỡ)

- `scripts/verify-vong34-wf04-honest.ts` (89 assert): các assert về nhãn trung thực V34
  phải được **cập nhật có chủ đích** ở P2 (title bài đổi về "cổng quang", key s1a/s1b ngừng
  dùng trong guard mới nhưng vẫn tồn tại cho log cũ) — cập nhật này phải ghi rõ trong doc
  P2, không được để script V34 fail âm thầm rồi sửa cho qua.
- `scripts/verify-vong15-gum-remaining.ts` (GUM v = s/Δt): fixture WF-04 s3 gắn bi vẫn chạy;
  thêm fixture Δt cổng quang.
- `scripts/verify-i18n.ts`: tổng key guard tăng theo số key mới (ghi số mới vào doc P2).

### 6.4. Chỉ kiểm được bằng tay thật / giáo viên sau merge

- Đọc to reason pass b.3 trên UI thật: học sinh có hiểu "v ± U95" và "s đo được từ khấc"
  không.
- Phòng lab xác nhận: s = 0,50 m đúng SGK KHTN 7 Bài 9 không (Q4); độ phân giải cổng
  quang thật là bao nhiêu (Q1); góc máng ~8° có cho Δt trong khoảng 0,5–2 s với bi Ø20 mm
  không (đo thật 5 lượt, lấy trung vị).
- Thả bi bằng tay ảo (GĐ1–GĐ3) trên máy cấu hình thấp: beam-break có kịp ghi khi khung hình
  thấp không (nếu mất khung hình đúng lúc bi qua cổng thì Δt sai — cần kiểm, xem Q5).

---

## 7. Câu hỏi mở cho hội đồng / phòng lab (chưa quyết trong thiết kế này)

| # | Câu hỏi | Mặc định nếu chưa có câu trả lời |
|---|---|---|
| Q1 | Độ phân giải cổng quang thật trong phòng lab là bao nhiêu (ms)? | Timer sim 1 ms, `status: 'reported'`, không ghi `verified` |
| Q2 | Cổng trượt tự do trên máng (đọc s trên thước, s thay đổi được) hay khấc cố định 0,50 m? | **Khấc cố định 0,50 m ở v1** (guard đơn giản, s luôn đúng); trượt tự do là phiên bản sau |
| Q3 | Góc máng cố định hay chỉnh được (3 nấc)? | **Cố định ~8° ở v1**, chốt số sau khi tính Δt dự kiến; chỉnh góc là phiên bản sau |
| Q4 | s = 0,50 m có đúng đề bài SGK KHTN 7 Bài 9 không? | Giữ 0,50 m theo đề bài hiện tại; nếu SGK ghi khác thì đổi khấc theo SGK, không đổi code đo |
| Q5 | Beam-break có cần bù khi khung hình thấp (bi qua cổng giữa 2 khung hình)? | v1: timestamp lấy tại khung hình phát hiện break đầu tiên + ghi chú giới hạn; bù nội suy là việc sau, chỉ làm nếu kiểm tay thật (§6.4) phát hiện lệch |
| Q6 | Có cần chế độ "chỉ 1 cổng" (đo Δt bằng 1 cổng + thả từ mốc) cho bài khác không? | Không — v1 chỉ làm đúng 2 cổng cho WF-04; chế độ 1 cổng (nếu cần) là thiết kế khác |

---

## 8. Tóm tắt quyết định cần hội đồng chốt (Phiên 15)

1. **Chốt phương án triển khai §4:** cụm 3 vòng riêng (P1→P2→P3) sau vòng C-20 — không nằm
   trong vòng C-20.
2. **Chốt thứ tự backlog:** cụm photogate xếp sau C-20, trước hay sau nhóm guard sau rubric
   (đề xuất: trước nhóm guard, vì WF-04 là workflow duy nhất còn bước chết).
3. **Chốt phương án dự phòng §5** (thử = 28,33) làm cầu tạm trong lúc chờ cụm photogate —
   kèm đổi 1 chuỗi `suggestedActionVi` + ghi chú tài liệu giáo viên; áp dụng ngay trong vòng
   C-20 nếu hội đồng đồng ý.
4. **Giao phòng lab trả lời Q1 + Q4** trước khi P1 khởi động (không chặn P1 nếu chưa có —
   làm với giá trị mặc định + `reported`).
5. **Ghi nhận:** rubric C-20 không đổi số nào; điểm WF-04 cũ (trần 66,67) và mới (trần 100)
   không so sánh chung bảng.
