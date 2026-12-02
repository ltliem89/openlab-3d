# BÁO CÁO AI CHUYÊN MÔN — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 01

**Người đánh giá:** AI Chuyên môn (§1.2 điều lệ) — vật lý, sư phạm, chương trình
**Ngày đánh giá:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–25 + Iron Man GĐ1–GĐ5. Theo parent kiểm chứng: tsc 0, build 0, 66/66 script verify xanh, battery 3.049 PASS, 0 FAIL, 3 SKIP (KaTeX), chunk chính 991.425 B (trần 1.048.576 B, dư 57.151 B).
**Phạm vi:** chỉ đọc + đánh giá. Không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
**Tài liệu đã đọc:** `src/experiments/ExperimentWorkflows.ts` (toàn bộ WF-01–WF-15, 1.625 dòng), `docs/implementation/GUARDS_VONG3_WF09_WF15.md`, `INTL_VONG13_WIRING_GRD.md` (đối chiếu qua code), `INTL_VONG14_WF13_GAUZE_POLISH.md` (đối chiếu qua code), `INTL_VONG15_GUM_GUIDE_PRIVACY.md` (đối chiếu qua `IsoGUMMetrologyEngine.ts`), `INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md` (toàn bộ, gồm §3 rubric C-20 và §4 INT-11), `HAND_GD5_ROTATE_PULL_DESIGN.md` + `HAND_GD5_ROTATE.md` (§2.4), `ASSETS_VONG4_C18_C19.md`, `src/core-physics/IsoGUMMetrologyEngine.ts` (mục TT38 + các hàm lan truyền), `src/packaging/autoGrader.ts`, `src/three-runtime/AssemblySystem.ts` (solver mạch, :846–849, :1826–1830), `src/domain/cognitiveTopology.ts` (preset Socratic, 8 loại ngộ nhận), `src/domain/CognitiveNeuralEngine.ts` (detector + ngưỡng rơi vỡ), `src/App.tsx` (vòng đun ~:4693–4725, preset nhiệt ~:4423–4520, đồng hồ ~:4744–4780, thoát hơi ~:4790–4800), `src/data/mockCatalog.ts` (khối lượng/dung tích các asset chính), `src/experiments/ExperimentWorkflowEngine.ts` (`advanceStep` :204–245). Đối chiếu chương trình có kiểm chứng thêm bằng tìm kiếm web công khai (KHTN 9: định luật Ôm + mạch nối tiếp/song song thuộc lớp 9).

---

## 0. Kết luận chung

Hệ thống đã sửa được nhiều lỗi khoa học nghiêm trọng của các vòng trước (đặc biệt tia Snell bị đảo ở Vòng 16, guard pass-giả ở Vòng 3, mạch "đặt gần là mắc xong" ở Vòng 13/14). **Nhưng vẫn còn 5 phát hiện mức NGHIÊM TRỌNG**, trong đó 2 cái là **số đo bịa trình bày như số đo thật** (WF-05 b.4) và **thí nghiệm ghi nhãn sai phương pháp đo** (WF-04 "cổng quang" nhưng thực chất là bấm giờ tay). Ba cái còn lại là pass-khi-chưa-làm (WF-01 b.1), đun nóng phi vật lý + preset đặt thẳng 100 °C (WF-11), và mâu thuẫn tên chất HCl/CH₃COOH (WF-15). Cả 5 đều làm được ở local, nên theo §3 điều lệ, hệ thống **chưa đạt "hoàn thiện (local)"**.

**Điểm mạnh ghi nhận (đúng, nên giữ):**
- WF-07: công thức Snell đã đúng (`sin r = sin i / 1,5`, sửa Vòng 16); r là số đọc độc lập của học sinh; U(n) lan truyền đúng — tôi kiểm lại bằng tay: i = 45°, r = 28,1° → n = sin45°/sin28,1° ≈ 1,50; ∂n/∂i ≈ 1,50/rad, ∂n/∂r ≈ −2,81/rad, u = 1,45° = 0,0253 rad → U95 ≈ 0,16. Khớp doc Vòng 16.
- WF-09: bộ số nội bộ nhất quán — trụ nhôm 66,25 g / 24,54 cm³ / 2,70 g/cm³ (66,25/24,54 = 2,70 ✓); F_A = 24,5 ml nước × g = 0,24 N ✓; P₂ ghi rõ là "tính ra, KHÔNG phải đọc trên lực kế" — trung thực.
- WF-12/WF-13: mạch nối dây thật (backbone + topology từ solver), kiểm tra đúng luật Ôm/Kirchhoff, số đọc khớp số tính trong 5%/0,1 V/0,2 V.
- WF-11 (Vòng 13, phương án A): đòi đủ stack kiềng + lưới + cốc trên lưới + đèn dưới vòng + nhiệt kế cắm trong cốc; guard b.3 đòi đủ 4 điều kiện (kể cả đồng hồ ≥ 18 s) để chặn pass-giả bằng preset.
- GUM: toán lan truyền đúng và ghi rõ giả định (r_sys = +1, sai số hệ thống đĩa = 0); SIM_DIGITAL_STOPWATCH ĐCNN 0,45 s được ghi rõ là của mô phỏng, không mạo nhận là 0,01 s của đồng hồ thật.
- WF-10 b.3, WF-15 b.3: ghi rõ giới hạn ("tan hoàn toàn chưa có cảm biến xác nhận", "CHỌN BẰNG NÚT PRESET, chưa phải nhúng đầu dò") — mẫu trung thực cần nhân rộng sang WF-05/WF-04/WF-11.
- Cơ chế chống "hướng dẫn làm thay": `advanceStep` (`ExperimentWorkflowEngine.ts:204–221`) bắt buộc guard pass mới cho sang bước — hướng dẫn viên chỉ gợi ý "một hành động tiếp theo", không bấm thay học sinh. Socratic preset có cấu trúc hỏi → lựa chọn → phản hồi → insight, đúng tinh thần POER/Socratic (đã đọc 2/8 mục đầy đủ: `ammeter_parallel`, `lamp_no_power`; 6 mục còn lại chưa đối chiếu từng câu — xem GHI CHÚ).

---

## 1. Phát hiện mức NGHIÊM TRỌNG

### 1.1. WF-05 b.4 — Số đo U = 6,0 V, I = 0,50 A là bịa, không đo từ đâu cả
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:531` (công thức) và `:541` (reason pass); các bước 1–3 ở `:488`, `:505`, `:521`.
- **Bằng chứng thật:** guard b.4 chỉ kiểm tra công tắc đã đóng (`isClosed === true`), rồi trả pass với reason cố định `"Mạch kín: Bóng đèn sáng rực rỡ, $U = 6.0\text{ V}$, $I = 0.50\text{ A}$"`. Không có dòng code nào đọc vôn kế, ampe kế hay `voltageSetting` của nguồn. Trong khi nguồn PSU có các nấc 3/6/9/12 V — học sinh để nguồn 12 V thì reason vẫn khẳng định 6,0 V / 0,50 A. Các bước 1–3 còn tệ hơn: chỉ kiểm tra **sự có mặt** của thiết bị trên bàn (`if (!psu) fail; return pass` — b.1 thậm chí tìm thấy công tắc rồi không kiểm tra nó; b.2/b.3 pass khi ampe kế/vôn kế chỉ "có trên bàn", không kiểm tra dây nối nào), trong khi WF-12/WF-13 cùng hệ thống đã kiểm tra dây thật. Học sinh mắc sai cực tính, mắc ampe kế song song, hay không nối dây gì cả vẫn pass WF-05 b.1–b.3.
- **Hành vi đúng:** b.1 phải kiểm tra khóa K đang MỞ (an toàn điện — đúng như instruction); b.2/b.3 phải kiểm tra topology dây như WF-12 (ampe kế nối tiếp, vôn kế song song qua bóng); b.4 phải đọc U/I từ solver/đồng hồ đã reconcile (như WF-12 b.2/b.3) rồi mới khẳng định, hoặc ghi rõ "tính ra từ U/R với R = 12 Ω giả định".
- **Đề xuất sửa:** viết lại WF-05 b.1–b.4 theo mẫu WF-12 (đọc `wiredCircuit`/`meterWiring`), xóa reason cố định 6,0 V/0,50 A; nếu chưa có solver cho mạch WF-05 thì đổi b.4 thành fail-trung-thực như tiền lệ Vòng 3 (ghi rõ "chưa đo được U/I"), không giữ pass bịa.
- **Ảnh hưởng tới chấm điểm:** trực tiếp — học sinh được điểm bước và thấy "số đo" giả trong khi chưa đo gì; vi phạm tiêu chí scientific honesty nặng nhất trong toàn hệ thống.

### 1.2. WF-04 — Ghi nhãn "đo bằng cổng quang điện" nhưng Δt thực chất là bấm giờ tay
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:386` (b.1), b.2 (chỉ kiểm tra có đồng hồ), b.3 `:435` (đọc `recordedTimeS`); `src/App.tsx:4744–4780` (vòng đồng hồ).
- **Bằng chứng thật:** `recordedTimeS` chỉ tăng (+0,45 s mỗi tick 450 ms) khi học sinh bấm **Bắt đầu** trên đồng hồ bấm giờ tay (`isTimerRunning === true`). Tôi grep toàn bộ `src`: không có chỗ nào cổng quang (PHO/GAT) ghi thời gian vào `recordedTimeS`, không có event ngắt tia nào. Nghĩa là "thả viên bi qua cổng A và B" trong instruction không xảy ra ở runtime — học sinh bấm giờ bằng tay rồi guard dùng số đó tính v = s/Δt. Ngoài ra b.1 pass khi chỉ có máng *hoặc* chỉ 1 cổng (`if (!track && gates.length < 1) fail`); b.2 pass khi chỉ có đồng hồ trên bàn, không kiểm tra chế độ A-B hay dây tín hiệu; khoảng cách s = 0,50 m là giả định bố trí, không đo (U(s) = 0 — ghi rõ trong code, nhưng học sinh không được cho biết).
- **Hành vi đúng:** hoặc nối cổng quang thật vào đồng hồ (cổng A start, cổng B stop, Δt từ event), hoặc đổi tên/đề bài thành "đo tốc độ bằng đồng hồ bấm giây" và ghi rõ sai số bấm tay; s phải đo bằng thước trên máng (hoặc ghi rõ "s = 0,50 m theo bố trí, chưa đo").
- **Đề xuất sửa:** (a) ngắn hạn: sửa title/instruction WF-04, đổi b.1/b.2 thành kiểm tra đủ máng + 2 cổng + dây + chế độ A-B, ghi rõ trong reason "Δt bấm tay, không phải cổng quang"; (b) dài hạn: nối event cổng quang vào `recordedTimeS`. Lưu ý thêm: ĐCNN sim 0,45 s là thô gấp ~45 lần đồng hồ thật (0,01 s) — với Δt = 0,45 s (1 tick), v = 1,11 m/s có U95 ≈ ±0,64 m/s (tính từ u(Δt) = 0,13 s); guard vẫn pass và báo số — nên thêm cảnh báo khi Δt chỉ có 1–2 tick ("quá ít tick để kết luận").
- **Ảnh hưởng tới chấm điểm:** trực tiếp — học sinh được điểm cho một phép đo mà phương pháp ghi trong đề không phải phương pháp thực hiện.

### 1.3. WF-01 b.1 — Pass khi chưa bật nguồn cân
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:146`: `const isPoweredOn = balance.instanceState.isPoweredOn !== false;`
- **Bằng chứng thật:** nếu `isPoweredOn` là `undefined` (chưa từng bấm ON — trạng thái mặc định khi đặt cân lên bàn), biểu thức trên là `true` → guard pass, reason khẳng định "Cân đã bật nguồn và sẵn sàng ở điểm 0.00 g". Học sinh không cần làm gì ở bước 1. (Cùng lỗi mẫu `!== false` đã được Vòng 3 sửa ở WF-11 b.2 bằng `=== true` — WF-01 còn sót.)
- **Hành vi đúng:** `isPoweredOn === true` mới pass; chưa có trường thì fail "Cân chưa được bật nguồn".
- **Đề xuất sửa:** đổi `:146` thành `=== true`; kiểm tra rà soát toàn bộ guard còn dùng mẫu `!== false` cho trạng thái bật/tắt.
- **Ảnh hưởng:** trực tiếp (bước 1 của WF-01, bài đầu tiên học sinh gặp).

### 1.4. WF-11 — Đun nóng phi vật lý + preset đặt thẳng 100 °C
- **Vị trí:** `src/App.tsx:~4693–4725` (vòng đun: `+1,5 °C` mỗi tick 450 ms, kẹp ở 100,0 °C); `src/App.tsx:4459–4466` (preset `'boiling'` set `temperatureC: 100.0`, `'heating'`/`'boiling'` set `isFlameLit/isHeating: true`); `src/experiments/ExperimentWorkflows.ts:1099` (công bố `P_lửa ≈ 350 W`).
- **Bằng chứng thật:**
  - (a) **Năng lượng không khớp công suất công bố.** 100 ml nước (m = 0,10 kg theo chính đề WF-11 b.1) từ 25 °C lên 100 °C cần Q = 0,1 × 4184 × 75 ≈ 31.380 J. Sim làm việc này trong 50 tick × 0,45 s = 22,5 s → công suất hiệu dụng ≈ 1.395 W, gấp **~4 lần** công suất ngọn lửa 350 W mà đề bài công bố — và đó là chưa tính tổn thất nhiệt ra môi trường. Ngoài phòng thí nghiệm thật, đun 100 ml nước bằng đèn cồn mất nhiều phút, không phải 22,5 s. Thời gian sim bị nén nhưng **không ghi nhãn nén thời gian** (khác WF-14 ghi rõ "1 giây thật = 1 phút mô phỏng").
  - (b) **Nhiệt truyền không cần lửa, không cần khoảng cách.** Vòng đun tăng nhiệt cho **mọi** instance `beaker-250`/`thermometer`/`porcelain-dish` trong cảnh khi bất kỳ đèn cồn nào cháy — không kiểm tra cốc có ở trên lửa không, không kiểm tra nhiệt kế có cắm trong cốc không. Một nhiệt kế nằm trên bàn cũng nóng lên tới 100 °C; một cốc ở góc bàn xa cũng sôi. Học sinh có thể rút ra kết luận sai về truyền nhiệt (nhiệt "tự" tăng khi đèn cháy ở đâu đó).
  - (c) **Preset đặt thẳng 100 °C.** `placeThermalBenchIfOnShelf(..., 'boiling')` ghi `temperatureC = 100.0` và bật lửa trực tiếp — số hiển thị trên nhiệt kế không phải số đo. Guard b.3 giảm nhẹ bằng điều kiện đồng hồ ≥ 18 s, nhưng đồng hồ chạy độc lập (bấm Bắt đầu trước khi châm lửa cũng tính) nên chuỗi "bấm Bắt đầu → chờ 18 s → bấm preset boiling" vẫn pass mà không đun giây nào. (Tôi chưa xác minh preset có tự cắm nhiệt kế vào cốc không — nhánh thermometer ở `App.tsx:~4491` chưa đọc hết — nên mức độ lỗ hổng này cần parent xác minh thêm; riêng (a) và (b) là chắc chắn.)
- **Hành vi đúng:** tốc độ đun phải nhất quán với công suất công bố (hoặc ghi rõ "thời gian mô phỏng được rút ngắn ×N lần" như WF-14); chỉ vật nào đang nhận nhiệt (cốc trên lưới + đèn cháy dưới, nhiệt kế cắm trong cốc) mới tăng nhiệt; preset 'boiling' không được ghi thẳng 100 °C (hoặc ghi rõ là "đặt cảnh mẫu", không tính là số đo).
- **Đề xuất sửa:** (a) thêm hệ số nén thời gian vào đề/hint WF-11 b.3 ("trong mô phỏng, 22,5 s tương đương ~X phút ngoài đời" — con số X cần tính từ công suất thật, không bịa); (b) vòng đun chỉ tăng nhiệt cho cốc thỏa stack WF-11 b.1 và nhiệt kế đang cắm trong cốc đó; (c) preset 'boiling' đổi thành đặt cảnh (đèn cháy, cốc trên lưới) nhưng để nhiệt độ tăng theo vòng đun, không set 100 °C.
- **Ảnh hưởng tới chấm điểm:** trực tiếp (b.3 WF-11) + dạy sai khái niệm truyền nhiệt/cân bằng nhiệt lượng.

### 1.5. WF-15 — Mâu thuẫn tên chất: HCl (b.1) vs CH₃COOH (b.3); mô tả bài không khớp mẫu thực
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1545` (instruction b.1: "1 ống Axit HCl (pH 2,90)") và `:1619` (guard b.3: `match === 2.9 ? 'Axit CH₃COOH' : ...`); `descriptionVi` WF-15 (nhắc "giấm ăn, nước chanh, nước xà phòng, nước cất").
- **Bằng chứng thật:** cùng một mẫu pH 2,90 được gọi là HCl ở bước 1 và axit axetic (CH₃COOH) ở bước 3. Về mặt hóa học cả hai đều có thể cho pH ≈ 2,9 ở nồng độ phù hợp (HCl ~1,3×10⁻³ M; CH₃COOH 0,1 M với Ka ≈ 1,8×10⁻⁵ cho pH ≈ 2,87) — nhưng bài thực hành không thể dạy một mẫu là hai chất khác nhau. Ngoài ra mô tả bài hứa hẹn giấm ăn/nước chanh/nước xà phòng nhưng mẫu thực hiện chỉ có 3 preset HCl/NaOH/nước cất; instruction b.3 còn viết "giấy quỳ / giấy pH" lẫn lộn — giấy quỳ (litmus) chỉ phân biệt axit/bazơ, không đọc được giá trị pH; thiết bị trong sim là giấy pH vạn năng.
- **Hành vi đúng:** thống nhất một tên chất cho mẫu pH 2,90 ở mọi bước (khuyến nghị CH₃COOH 0,1 M nếu muốn gắn với giấm ăn, hoặc HCl loãng nếu giữ theo SGK — quyết định thuộc về giáo viên, nhưng phải một tên duy nhất + ghi nồng độ); sửa mô tả bài cho khớp 3 mẫu thực; phân biệt rõ "giấy quỳ" vs "giấy chỉ thị pH vạn năng".
- **Đề xuất sửa:** sửa `:1619` (hoặc `:1545`) cho khớp; bổ sung nồng độ mẫu vào instruction (vd "CH₃COOH 0,1 M, pH ≈ 2,9"); sửa descriptionVi.
- **Ảnh hưởng:** trực tiếp tới nội dung hóa học học sinh học (dạy sai danh tính chất).

---

## 2. Phát hiện mức NÊN SỬA

### 2.1. WF-02 b.3 — Không đánh giá kỹ năng cốt lõi của bài (đặt mắt ngang đáy mặt khum)
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts`, guard `WF02-STEP-03` (`return { isPassed: vol > 0, ... }`).
- **Bằng chứng:** guard chỉ cần thể tích > 0 ml là pass — học sinh rót 5 ml (trong khi đề yêu cầu ~50 ml) vẫn pass bước "đọc thể tích". Không có kiểm tra nào về góc nhìn/thị sai, dù đó chính là khái niệm của bước ("triệt tiêu sai số thị sai"). Hệ thống đã có cơ chế góc camera cho meniscus (`LAB_EVENT_VOLUME_READING_CONFIRMED`, chấp nhận khi |θ| < 7,5° — `LabEnvironmentEngine.ts:1297–1298`) nhưng guard b.3 không dùng nó.
- **Hành vi đúng:** b.3 yêu cầu thể tích trong khoảng hợp lý (vd ≥ 20 ml như b.2) **và** xác nhận số đọc từ góc nhìn ngang (tái dùng event meniscus), hoặc ít nhất ghi rõ "bước này chưa kiểm tra được góc đặt mắt".
- **Đề xuất:** nối guard b.3 với xác nhận meniscus; nếu chưa nối được thì đổi reason thành fail-trung-thực khi chưa có xác nhận góc nhìn.

### 2.2. WF-03 b.2 pass vô điều kiện; b.3 không có độ dãn lò xo nào được quan sát
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:326` (b.2: `return { isPassed: true, reasonVi: 'Kim chỉ thị lực kế đã ở đúng vạch số 0 N' }` — không kiểm tra gì); b.3 (`WF03-STEP-03`, F từ `springExtensionN` = Σ khối lượng móc × 0,00980665).
- **Bằng chứng:** không có nút/trường nào ghi "đã vặn ốc chỉnh 0" (chính code đã thừa nhận trong comment) — học sinh không làm gì vẫn pass b.2. Ở b.3, "số đọc lực kế" được **tính từ khối lượng quả nặng** chứ không từ độ dãn lò xo: không có hằng số đàn hồi k, không có Δl nào xuất hiện trong sim. Bài mang tên "khảo sát độ dãn lò xo — định luật Hooke" nhưng học sinh không bao giờ thấy lò xo dãn; công thức $F_{đh} = k·|Δl| = m·g$ trong đề là khẳng định suông.
- **Hành vi đúng:** b.2 cần một thao tác chỉnh 0 thật (hoặc ghi rõ "bước kiểm tra trạng thái", như WF-08 b.2 đã làm); b.3 cần mô hình lò xo có Δl quan sát được (k từ catalog, Δl = F/k hiển thị trên lực kế) thì mới gọi là khảo sát Hooke; nếu chưa làm được thì đổi tên bài/đề thành "đo trọng lượng bằng lực kế" cho đúng với cái sim đang làm.
- **Đề xuất:** ưu tiên đổi tên + đề bài cho trung thực (làm được ở local); mô hình Δl là việc lớn hơn, đưa vào backlog.

### 2.3. WF-06 b.3 — Trường hợp d = f và d < f cho kết quả/chẩn đoán sai vật lý
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts`, guard `WF06-STEP-03` (`expectedDPrime = (f*d)/(d-f)`, dung sai |màn − d′| ≤ 0,8 cm; f cố định 10 cm — `src/App.tsx:1456` `focalLengthCm: 10`).
- **Bằng chứng:** (a) d = f = 10 cm → chia cho 0 → d′ = ∞; reason sẽ báo "vị trí nét lý thuyết = ∞ cm" — vô nghĩa với học sinh. (b) d < f (vd d = 5 cm) → d′ âm (ảnh ảo, không hứng được trên màn) nhưng guard chỉ báo "Ảnh đang bị mờ" — chẩn đoán sai bản chất (không phải mờ mà là không có ảnh thật). (c) f là **đầu vào cố định** (10 cm), nên "tiêu cự tính từ d và d′" luôn ≈ 10 cm theo cấu tạo — đây là bài kiểm chứng công thức, không phải phép đo khám phá f; reason nên nói rõ điều đó thay vì trình bày như kết quả đo.
- **Hành vi đúng:** guard chặn riêng d ≤ f với lý do đúng vật lý ("d ≤ f không tạo ảnh thật trên màn — xem lại lý thuyết ảnh ảo"); reason pass ghi "kiểm chứng f = 10 cm (giá trị danh nghĩa của thấu kính)" thay vì "đo được f".
- **Đề xuất:** thêm 2 nhánh fail riêng cho d = f và d < f; sửa câu reason pass.

### 2.4. WF-08 b.2 pass khi chưa vặn ốc; b.3 đặt quả bằng nút, không treo quả thật
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts`, guard `WF08-STEP-02` (pass khi không tải và |θ| ≤ 1° — θ mặc định 0 nên pass ngay khi đặt đòn lên bàn) và `WF08-STEP-03` (khối lượng/lỗ treo đổi qua nút "+50g"/chọn lỗ, không đếm instance WGT — code đã ghi rõ).
- **Bằng chứng:** học sinh không cần chạm vào ốc vi chỉnh vẫn pass b.2. Ở b.3, quy tắc mô-men được kiểm bằng số học (m₁·x₁ = m₂·x₂, dung sai 5%) — đúng toán, nhưng thao tác "treo quả nặng" chỉ là bấm nút; học sinh không trải nghiệm treo/móc vật thật. (Mức này nhẹ hơn WF-03 vì code và reason đã ghi rõ giới hạn; phần mô-men + dung sai 5% + g triệt tiêu hai phía là đúng.)
- **Hành vi đúng:** b.2 cần thao tác chỉnh 0 thật hoặc ghi rõ là "kiểm tra trạng thái ban đầu" trong instruction (hiện instruction vẫn viết "Vặn ốc vi chỉnh…"); b.3 nên ghi rõ trong reason "khối lượng đặt bằng nút điều khiển, không phải treo quả nặng thật".
- **Đề xuất:** sửa instruction/reason cho trung thực; thao tác ốc chỉnh là việc backlog.

### 2.5. Ngưỡng đèn sáng 2,5 V là ngưỡng cứng — bóng thật vẫn sáng mờ dưới ngưỡng; mạch nối tiếp ở 3 V không thể pass
- **Vị trí:** `src/scientific-solvers/CircuitSolver.ts:15` và `src/three-runtime/AssemblySystem.ts:766` (`LAMP_IGNITION_THRESHOLD_VOLTAGE_V = 2.5`); guard WF-13 b.1/b.3 (`ExperimentWorkflows.ts:1322`, `:1393`).
- **Bằng chứng:** bóng đèn sợi đốt thật không có ngưỡng bật/tắt đột ngột ở 2,5 V — ở 1,5 V dây tóc vẫn nóng đỏ mờ (nhìn được trong phòng tối). Sim dùng ngưỡng cứng nên: mạch nối tiếp 2 bóng 12 Ω ở nguồn 3 V cho mỗi bóng 1,5 V → **không bao giờ sáng** → b.1 WF-13 fail vĩnh viễn ở nấc 3 V, trong khi ngoài đời thật bóng vẫn sáng mờ và U₁+U₂ = U vẫn đo được. Hint đã bảo "tăng điện áp nguồn lên" nhưng đề bài b.1/b.3 không nêu nên dùng nấc nào — học sinh làm đúng mạch ở 3 V sẽ fail oan và tưởng mình mắc sai.
- **Hành vi đúng:** hoặc mô hình độ sáng liên tục theo công suất (P = U²/R, sáng mờ dưới 2,5 V), hoặc ghi rõ trong đề/hint WF-13: "dùng nguồn ≥ 6 V cho mạch nối tiếp (ở 3 V mỗi bóng chỉ nhận 1,5 V, dưới ngưỡng phát sáng của mô phỏng)".
- **Đề xuất:** ngắn hạn sửa đề/hint; dài hạn thay ngưỡng cứng bằng độ sáng liên tục.

### 2.6. WF-14 — Lớp dầu không tồn tại; tốc độ thoát hơi là số bịa; mốc ban đầu reset được
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts`, guard `WF14-STEP-01` (reason: "lớp dầu giả định đã có"); `src/App.tsx:4793–4795` (có lá −0,4 ml/phút mô phỏng, không lá −0,02 ml/phút); `WF14-STEP-03` (mốc `initialLiquidLevelMl` ghi lúc cắm cành).
- **Bằng chứng:** khái niệm trung tâm của bài — màng dầu ngăn bay hơi tự do để "lượng nước mất đi chỉ do cây hút" — không có trong sim: học sinh không nhỏ dầu, không có trạng thái "đã có dầu". Bình đối chứng mất 0,02 ml/phút là do code quy định, không phải do dầu ngăn. Tỉ lệ 20:1 và các tốc độ tuyệt đối chưa có cơ sở lab nào (doc Vòng 4/16 ghi rõ là mô phỏng rút gọn — tốt — nhưng học sinh chỉ thấy reason "đo được", không thấy cảnh báo này ở bước 1–2). Ngoài ra cắm lại cành sẽ ghi lại mốc ban đầu → học sinh có thể reset phép đo.
- **Hành vi đúng:** thêm thao tác "nhỏ dầu" thật (trạng thái có/không dầu, guard b.1 kiểm tra) hoặc sửa đề thành "giả định đã có màng dầu" ngay trong instruction (không chỉ trong reason); ghi rõ tốc độ là số minh họa, không phải số đo sinh học thật; mốc ban đầu chỉ ghi lần đầu, không ghi lại khi cắm lại.
- **Đề xuất:** sửa instruction b.1 + reason b.3 cho trung thực ngay; thao tác nhỏ dầu đưa vào backlog.

### 2.7. WF-10 b.3 — "Khuấy 10 giây" chưa phải "tan"; ngưỡng 10 s tùy tiện
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts`, guard `WF10-STEP-03` (cần `stirTimeS ≥ 10`); tiêu đề bước "Đổ vào cốc và khuấy tan bằng máy khuấy từ".
- **Bằng chứng:** 10 g NaCl trong 90 ml nước (dưới độ tan ~36 g/100 ml ở 20 °C nên tan được về mặt hóa học) nhưng khuấy 10 s ngoài đời thật thường chưa tan hết — ngưỡng 10 s không có cơ sở lab nào, chỉ là số chọn trong code. Reason đã ghi rõ "việc tan hoàn toàn chưa có cảm biến xác nhận" (tốt), nhưng tiêu đề bước vẫn khẳng định "khuấy tan" và công thức C% = 10,0% được trình bày như kết quả của việc tan hoàn toàn.
- **Hành vi đúng:** đổi tiêu đề thành "khuấy bằng máy khuấy từ ≥ 10 s (mô phỏng)"; ghi rõ trong instruction rằng 10 s là quy ước mô phỏng, ngoài đời cần khuấy tới khi không còn hạt muối.
- **Đề xuất:** sửa tiêu đề/instruction; ngưỡng thời gian tan thật cần lab xác nhận thì mới đổi số.

### 2.8. WF-07 — n = 1,5 là giá trị danh nghĩa; dung sai r ±3° chật hơn U95
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts`, guard `WF07-STEP-03` (`rTheory = asin(sin i / 1.5)`, fail khi |r_đọc − r_lý thuyết| > 3°); `IsoGUMMetrologyEngine.ts` (PROTRACTOR_360: vạch 5°, u(i) = u(r) = 1,45°, U95 = 2,9°).
- **Bằng chứng:** thủy tinh crown thật ở bước sóng laser 650 nm có n ≈ 1,51–1,52 (không phải đúng 1,50); 1,5 là giá trị danh nghĩa làm tròn — chấp nhận được cho SGK nhưng nên ghi "n ≈ 1,50 (danh nghĩa)". Dung sai ±3° so với độ lệch chuẩn đọc đĩa u = 1,45°: xác suất học sinh đọc đúng mà vẫn lệch > 3° là P(|z| > 3/1,45 ≈ 2,07) ≈ 4% — tức khoảng 1/25 học sinh làm đúng vẫn trượt oan ở bước này. (Ngược lại, học sinh đọc sai tới 3° vẫn pass — dung sai và độ không đảm bảo đo là cùng bậc, ranh giới pass/fail mang tính may rủi.)
- **Hành vi đúng:** nới dung sai lên ±4° (≈ U95 × 1,4) hoặc giữ ±3° nhưng ghi rõ trong hint rằng đây là dung sai sư phạm, không phải độ chính xác của phép đo; ghi n = 1,50 là danh nghĩa trong instruction.
- **Đề xuất:** sửa instruction + cân nhắc nới dung sai; quyết định thuộc về giáo viên (đây là ngưỡng sư phạm, không phải lỗi toán).

### 2.9. Xoay 2 tay (GĐ5) — dấu chiều xoay là ước lượng; tia tới quét 2Δ trong không gian thế giới
- **Vị trí:** `src/hand-tracking/handMath.ts:1449` (`HAND_ROTATE_SIGN = -1`, ghi rõ là ước lượng ban đầu); `docs/implementation/HAND_GD5_ROTATE.md:210–222` (quirk đã chấp nhận).
- **Bằng chứng:** khi vặn SLB bằng tay, yaw tăng Δ **và** góc tới i tăng Δ → tia tới trong không gian thế giới quay 2Δ, trong khi đèn laser LSR-0001 (thiết bị riêng, đứng yên ngoài đời thật) không di chuyển — tia sáng trong sim tách khỏi vị trí đèn thật. Góc đọc trên đĩa vẫn đúng (kim và vạch đĩa cùng quay, hiệu số = i) và định luật phản xạ vẫn đúng trong hệ quy chiếu của bản (góc tới/góc phản xạ so với pháp tuyến đều tăng Δ) — nên **guard không sai**, nhưng hình ảnh tia "rời khỏi đèn" có thể khiến học sinh hiểu sai quan hệ tia–nguồn sáng. Dấu chiều −1 chưa kiểm bằng tay thật: nếu ngược, học sinh sẽ học thao tác vặn ngược với trực giác.
- **Hành vi đúng:** tia tới phải xuất phát từ đèn laser; nếu giữ mô hình "tay laser gắn trên SLB" thì phải ghi rõ trong hướng dẫn đây là mô hình rút gọn; dấu chiều phải kiểm bằng tay thật trước khi dùng dạy WF-07.
- **Đề xuất:** kiểm tay thật sau merge (đã nằm trong danh sách chờ); nếu ngược chỉ đổi 1 hằng số + test §8b (doc đã ghi). Không dùng xoay tay để dạy WF-07 trước khi kiểm dấu chiều.

### 2.10. Module máy đo pH (WF-15 b.3) có dấu hiệu mồ côi — nút preset có thể không tới được tay học sinh
- **Vị trí:** `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1884–1887` (`SAMPLE_PH_METER_HTML_MODULE` được export); `src/data/mockCatalog.ts:3195` (chỉ nhắc trong comment).
- **Bằng chứng:** tôi grep toàn bộ `src` — ngoài dòng export và một comment trong catalog, không thấy nơi nào import/register module PHM. Doc Vòng 3 đã ghi "Module HTML PHM vẫn là hằng số mồ côi… nút preset pH chỉ xuất hiện khi module được nạp… Việc nối module vào app là việc vòng sau" — và tôi không tìm thấy bằng chứng việc đó đã làm xong. Nếu đúng là mồ côi thì **WF-15 b.3 không thể làm được trong app thật** (chỉ pass trong script verify) — học sinh kẹt ở bước cuối của bài pH.
- **Hành vi đúng:** module PHM phải đăng ký vào registry/library thì guard mới có ý nghĩa; hoặc guard phải fail-trung-thực với lý do "máy đo pH chưa có trong app".
- **Đề xuất:** parent/AI Kỹ thuật xác minh đăng ký module (tôi không kết luận chắc chắn vì cơ chế quét thư mục của registry có thể nạp module mà grep không thấy); nếu mồ côi thật thì đây là lỗi mức NGHIÊM TRỌNG về khả năng làm bài, không chỉ GHI CHÚ.

---

## 3. Phát hiện mức GHI CHÚ

1. **WF-01 b.2** — ngưỡng `measuredMassG > 10,0 g` (`WF01-STEP-02`): bất kỳ vật nào trên 10 g đặt lên cân cũng pass "đã đặt cốc đong". Ngoài ra công thức trong đề ghi $m_{bi} ≈ 85,0$ g nhưng catalog BKR-0001 ghi khối lượng 96 g (`mockCatalog.ts:~213`, status 'illustrative') — lệch 11 g, cần thống nhất một số.
2. **WF-01 b.4** — pass khi `fluidLevel ≥ 15 ml` **hoặc** `netMass ≥ 15 g`; reason dùng số ml làm số g ("khối lượng tịnh… g") — ngầm giả định D = 1,0 g/ml, nên ghi rõ.
3. **WF-11 b.2** — tiêu đề "Đặt đèn cồn sát cốc" và câu "đặt đèn sát dưới đáy cốc" còn mô tả cách đun trực tiếp cũ, mâu thuẫn với phương án A (đèn dưới vòng kiềng, đáy cốc cao 9,3 cm trên lưới). Sửa câu chữ cho khớp hình học thật.
4. **WF-12 b.3** — reason ghi "$U_R/I = 10,0\,\Omega$ (tính ra)" như một hằng số văn bản; đúng theo cấu tạo (R mẫu = 10 Ω) nhưng nếu sau này đổi điện trở mẫu thì câu này sai — nên tính từ số thật.
5. **WF-13** — năng lực ghi "Định luật Kirchhoff 1 và 2" nhưng workflow không kiểm tra định luật nút Kirchhoff một cách định lượng (chỉ có kiểm tra tùy chọn ampe kế ở b.3, ±5%). Hoặc bỏ khỏi năng lực, hoặc thêm bước đo I₁, I₂, I tổng.
6. **WF-01 b.3** — câu khái niệm "Quy không cảm ứng tải trọng để đo trực tiếp khối lượng tịnh" là tiếng Việt khó hiểu (có lẽ ý là "quy zero/khử tải"); sửa câu chữ.
7. **WF-11 và áp suất** — `MultiPhysicsCouplingBus.ts:403` có công thức nhiệt độ sôi theo áp suất ($T_{sôi} = 100·(P/101,325)^{0,285}$), nhưng guard WF-11 b.3 dùng ngưỡng cứng 99,5 °C. Nếu app cho đổi áp suất thì ngưỡng này sai; nếu không cho đổi thì công thức trong engine là dead code gây hiểu lầm. Cần thống nhất một chỗ.
8. **WF-09** — các số đã nhất quán (xem §0); chỉ còn trạng thái 'illustrative' của SLD (66,25 g / 24,54 cm³ / 2,70 g/cm³) cần lab xác nhận (xem bảng §5).
9. **WF-14** — tỉ lệ 20:1 và nén thời gian đã ghi rõ trong reason b.3 (tốt). Lưu ý sư phạm: bài này dạy "thoát hơi nước qua khí khổng" nhưng sim không mô hình khí khổng đóng/mở theo ánh sáng — học sinh thấy "bật đèn → mực tụt nhanh" mà không thấy cơ chế khí khổng. Nên có một câu ghi chú trong instruction.
10. **Socratic** — đã đọc kỹ 2/8 mục preset; 6 mục còn lại (`voltmeter_series`, `heater_no_protection`, `cylinder_drop_heavy`, `microscope_near_fire`, `balance_no_tare`, `meniscus_parallax`) chưa đối chiếu từng câu hỏi/phản hồi — cần một vòng đọc rà soát xem có mục nào "cho đáp án thay vì gợi hỏi" không. Không phát hiện sai trong 2 mục đã đọc.
11. **GUM** — hai giả định sau làm U báo cáo có thể thấp hơn thực tế ~2 lần nếu sai: xem bảng §5 (r_sys = +1; sai số hệ thống đĩa = 0). Reason hiển thị U mà không ghi "giả định" — học sinh thấy ±0,09 tưởng là sự thật đo được. Đề xuất thêm chữ "(giả định…)" vào reason WF-09 b.3/WF-07 b.3 cho tới khi lab xác nhận.
12. **Tay/camera (chuyên môn, không phải hiệu năng)** — các hằng số mapping tay (log 0,63; vùng chết 0,05; nhảy cỡ 25%/khung; |n_z| ≥ 0,5; tỉ lệ [0,4, 2,5]; ổn định 5%; s_ref mặc định 0,19×videoWidth) chưa hiệu chỉnh bằng tay thật — đã được ghi rõ trong doc GĐ1/GĐ2. Về chuyên môn: Z sai không làm guard sai (guard đọc tọa độ sim, tự nhất quán), chỉ ảnh hưởng học vận động tay–mắt; riêng dấu chiều xoay (§2.9) thì ảnh hưởng trực tiếp việc dạy góc tới WF-07. Zoom G7 phóng to khung nhìn, không scale vật — đúng, bảo toàn kích thước thật.
13. **CYLINDER_DROP_HEAVY** — ngưỡng 50 g / 10 cm (`CognitiveNeuralEngine.ts:227–228`) là tùy tiện, chưa có cơ sở lab: năng lượng va chạm chỉ 0,05 × 9,81 × 0,1 ≈ 0,05 J — ngoài đời đó là một cú chạm nhẹ, chưa chắc vỡ ống đong thủy tinh. Định tính ("vật nặng rơi vào ống có thể làm vỡ") thì đúng hướng; định lượng thì chưa có căn cứ. Nên ghi là ngưỡng sư phạm, không phải ngưỡng vật lý.
14. **WF-05 vs WF-12/13 không nhất quán về chuẩn "mắc mạch"** — WF-05 cho pass khi chỉ đặt thiết bị gần nhau, WF-12/13 đòi nối dây thật. Học sinh học WF-05 trước sẽ mang theo quan niệm sai ("đặt gần là mắc xong") sang WF-12/13. Sửa WF-05 (§1.1) sẽ đồng thời sửa điểm này.
15. **WF-02** — ĐCNN 1 ml / GHD 100 ml khớp catalog (ống Borosilicate 3.3, vạch 1 ml). Tốt. Chỉ lưu ý: bài chỉ dạy mặt khum lõm (nước); không nhắc mặt khum lồi (thủy ngân) — ngoài phạm vi lớp 6, không cần thêm.

---

## 4. Đánh giá rubric C-20 (đã được người dùng duyệt ngày 2026-11-27, Vòng 24)

Rubric trong `src/packaging/autoGrader.ts` (đã duyệt, không đề xuất đổi số): 100 điểm/bài chia đều theo bước; −5/lý do FAIL khác nhau (sàn 50%/bước); −10/loại ngộ nhận; −3/lần hiện gợi ý (trần −9); −5/lần xác nhận meniscus sai (trần −10); tổng kẹp [0, 100]. Đánh giá công bằng:

- **Công bằng về cơ bản.** Chia đều theo bước là đơn giản, dễ hiểu; sàn 50% cho bước đã thử (kể cả chỉ toàn FAIL) là quyết định sư phạm có lý — khuyến khích kiên trì, không phạt tới 0 vì thử nhiều cách. Trần trừ điểm cho hint/meniscus ngăn một lỗi nhỏ kéo điểm xuống quá sâu.
- **Vấn đề 1 — cửa sổ log 50 mục có thể làm mất điểm oan.** App chỉ giữ 50 log mới nhất; điểm tính trên cửa sổ hiện có. Học sinh làm bài dài (nhiều lần FAIL ở bước đầu + nhiều hint) có thể bị đẩy mất log PASS của bước đầu → bước đó thành "chưa làm" = 0 điểm dù đã đạt. Đây là lỗi công bằng thật, không phải giả thuyết: WF-11 có 3 bước nhưng mỗi bước có 4–5 lý do FAIL khác nhau, cộng hint và ngộ nhận — một học sinh vụng về dễ vượt 50 log trước khi xong bài. **Đề xuất:** tính điểm trên toàn bộ log của phiên làm bài (hoặc tăng cửa sổ / lưu log theo workflow), ghi rõ trong UI khi điểm tính trên cửa sổ cắt ngắn.
- **Vấn đề 2 — trừ điểm hint (−3/lần) khi chưa rõ hint hiện tự động hay do học sinh yêu cầu.** Nếu hệ thống tự hiện gợi ý khi học sinh "bí" (guide pilot) rồi trừ điểm vì gợi ý đó thì là phạt học sinh vì sự giúp đỡ mà hệ thống tự đưa ra. Tôi chưa xác minh được cơ chế kích hoạt `GUIDE_HINT_SHOWN` (tự động hay bấm nút). **Đề xuất:** chỉ trừ điểm khi học sinh chủ động bấm "xem gợi ý"; gợi ý tự động khi bí không trừ (hoặc trừ ít hơn). Cần parent/AI Kỹ thuật xác minh cơ chế này.
- **Vấn đề 3 — trừ điểm meniscus đo bằng góc camera, không phải số đọc.** `VOLUME_READING_CONFIRMED` chấp nhận khi |θ| < 7,5° — hệ thống không biết học sinh đọc số nào, chỉ biết góc nhìn. Học sinh đọc đúng số nhưng xác nhận từ góc hơi lệch → −5; đọc sai số nhưng xác nhận từ góc đúng → không trừ. **Đề xuất:** meniscus chỉ nên trừ điểm khi số đọc học sinh nhập sai so với giá trị thật (cần ô nhập số đọc như WF-07 b.3 đã làm cho góc r); nếu chưa có ô nhập thì bỏ khoản trừ này hoặc hạ xuống cảnh báo.
- **Vấn đề 4 — ngộ nhận bị trừ −10 kể cả khi kích hoạt ngoài bài đang làm.** Event ngộ nhận được gắn `workflowId` tại thời điểm log; học sinh nghịch tự do (không chạy workflow nào) rồi sau đó mở bài thì event cũ có thể đã bị bỏ qua (tốt) — nhưng nếu ngộ nhận kích hoạt trong lúc đang chạy workflow mà không liên quan tới bước đang làm (vd làm rơi vật nặng trong lúc làm WF-08) thì vẫn −10. Chấp nhận được về mặt kỷ luật phòng thí nghiệm, nhưng nên ghi rõ trong UI: "điểm trừ ngộ nhận tính mọi thao tác trong phiên làm bài, không chỉ bước hiện tại".
- **Vấn đề 5 — nút "Xem điểm" chỉ có ở 3 workflow pilot (WF-08/WF-01/WF-12).** Học sinh làm 12 workflow còn lại không xem được điểm — bất bình đẳng tính năng, dù rubric đã duyệt cho mọi workflow. Đề xuất đưa `eventLogs` lên App (đã nằm trong kế hoạch Vòng 17) trước khi dùng điểm này chính thức.
- **Lưu ý:** điểm tự động vẫn ghi là "điểm tham khảo — giáo viên duyệt" (giữ nguyên câu này; đó là chốt chặn công bằng cuối cùng và đã được giữ qua Vòng 24).

## 5. Đánh giá curriculum INT-11 (chờ giáo viên duyệt — chưa có cơ chế duyệt trong app)

- **Đúng và trung thực:** chỉ 3 mã NGSS được gắn (MS-PS4-2 cho WF-07/WF-06, MS-PS1-4 cho WF-11), 12 workflow còn lại ghi "chưa đối chiếu" thay vì bịa mã; `gdptCode` để trống với lý do đúng (Chương trình khung 2018 không đánh mã từng bài SGK); banner "CHỜ GIÁO VIÊN DUYỆT" trên mọi dòng; cột năng lực KHTN / thực hành / khái niệm xuyên suốt chưa làm được ghi nhận là khoảng trống, không bịa cột. Đây là cách làm đúng.
- **Rủi ro nếu giáo viên/học sinh dùng trước khi duyệt:**
  - (a) **Số bài SGK không ghi rõ bộ sách.** GDPT 2018 có 3 bộ SGK (Kết nối tri thức / Chân trời sáng tạo / Cánh Diều) với số bài khác nhau, nhưng `curriculumLessonVi` chỉ ghi "KHTN 6 · Bài 40" mà không ghi bộ nào. Hai chỗ tôi thấy có vấn đề: WF-03 ghi "KHTN 6 · Bài 40: Lực tiếp xúc và lực không tiếp xúc | Định luật Hooke" — gộp hai chủ đề khác nhau vào một số bài; WF-13 ghi "KHTN 8 · Bài 23: Tác dụng của dòng điện | Đoạn mạch nối tiếp & song song" — phần nối tiếp/song song định lượng (U = U₁+U₂, I = I₁+I₂) thuộc chương trình **lớp 9** (đã kiểm chứng bằng tìm kiếm web: định luật Ôm + mạch nối tiếp/song song là nội dung KHTN 9), trong khi Bài 23 KHTN 8 là về tác dụng của dòng điện (định tính). Học sinh/lớp 8 dùng WF-13 sẽ học trước nội dung lớp 9 mà tưởng là bài lớp 8.
  - (b) **Không có cơ chế duyệt trong app** — banner là chốt chặn duy nhất; không có cách nào để giáo viên bấm "đã duyệt" hay sửa một dòng sai. Một giáo viên bận có thể bỏ qua banner và dùng bảng như tài liệu chính thức.
  - (c) **Thiếu cột năng lực/thực hành/khái niệm xuyên suốt** (đã ghi trong doc Vòng 16 §4) — bảng hiện tại chỉ chứng minh "bài này thuộc bài SGK nào", chưa chứng minh "bài này đạt năng lực nào của Chương trình 2018 hay NGSS". Dùng để báo cáo đạt chuẩn thì chưa đủ.
- **Đề xuất:** (1) bổ sung tên bộ sách vào mọi dòng GDPT (vd "KNTT") và sửa WF-03/WF-13 sau khi đối chiếu SGK thật; (2) thêm cơ chế duyệt tối thiểu (giáo viên tick duyệt từng dòng, lưu trạng thái — không cần phức tạp); (3) không dùng bảng này trong tài liệu đối ngoại cho tới khi giáo viên duyệt.

## 6. Số đo nào trong UI/log có thể bị học sinh hiểu là đo thật trong khi chỉ là mô phỏng

| # | Số hiển thị | Nguồn thật | Nguy cơ hiểu lầm | Đã ghi rõ giới hạn? |
|---|---|---|---|---|
| 1 | WF-05 b.4: U = 6,0 V, I = 0,50 A | Không đo từ đâu (hằng số trong reason) | Cao — học sinh ghi vào vở làm số đo | **Không** → xem §1.1 |
| 2 | WF-11: nhiệt độ 25 → 100 °C trong 22,5 s; preset 'boiling' = 100 °C | Vòng đun +1,5 °C/tick; preset ghi thẳng | Cao — học sinh tưởng đun thật 22,5 s là đủ sôi | **Không** (không ghi nén thời gian) → xem §1.4 |
| 3 | WF-04: Δt, v = s/Δt ± U | Bấm giờ tay, tick 0,45 s | Cao — tưởng cổng quang đo | **Không** (đề ghi cổng quang) → xem §1.2 |
| 4 | WF-12/13: U, I, R từ solver | Tính từ mạch đã nối + R giả định (12 Ω) | Trung bình — số "tính ra" nhưng hiển thị như số đo | Có ghi "tính ra" trong reason; cần thêm "(R = 12 Ω giả định)" vào UI |
| 5 | WF-06: f = 10,00 ± … cm "tính từ d và d′" | f là đầu vào cố định 10 cm | Trung bình — tưởng đo được f | **Không** → xem §2.3 |
| 6 | WF-01: khối lượng trên cân (vd 96 g) | Tổng khối lượng danh nghĩa trong catalog | Thấp–trung bình — số "đo" chỉ đúng khi khối lượng catalog đúng | Không ghi trong UI; catalog ghi 'illustrative' |
| 7 | WF-07: n = 1,50 ± 0,16 | Tính từ số đọc r của học sinh + n danh nghĩa 1,5 | Thấp — đây là phép đo thật trong sim, U ghi rõ | Có (U95, k = 2) ✓ |
| 8 | WF-09: F_A = 0,24 N, P₂ = 0,41 N | Tính từ thể tích tràn đo được | Thấp — reason ghi rõ "tính ra" ✓ | Có ✓ |
| 9 | WF-14: mực tụt 10 ml sau "30 phút" | Tốc độ 0,4/0,02 ml/phút do code quy định, 1 s thật = 1 phút mô phỏng | Trung bình — học sinh tưởng cành thật thoát hơi nhanh vậy | Có trong reason b.3; **không** có ở b.1–b.2 |
| 10 | WF-15: pH 2,90 / 7,00 / 11,50 | Nút preset chọn mẫu | Thấp — reason ghi rõ "chọn bằng nút preset" ✓ | Có ✓ (nhưng tên chất mâu thuẫn, §1.5) |
| 11 | WF-10: C% = 10,0% | Tính từ 10,0 g + 90 ml đã cân/đong | Thấp — đúng toán; "tan hoàn toàn" chưa xác nhận đã ghi rõ ✓ | Có ✓ |
| 12 | WF-03: F = 0,49 N "đo được trên lực kế" | Tính từ khối lượng quả (m·g), không từ độ dãn | Trung bình — tưởng lực kế đo lực đàn hồi | **Không** → xem §2.2 |

---

## 7. Bảng giả định chưa xác nhận ở phòng thí nghiệm (đầy đủ)

Mức ảnh hưởng tới **kết quả chấm**: **Cao** = làm sai điểm/số đo học sinh nhận; **Trung bình** = làm lệch số hiển thị nhưng guard vẫn phân biệt đúng/sai; **Thấp** = chỉ ảnh hưởng hiển thị/phụ.

| # | Giả định | Vị trí | Nguồn hiện tại | Ảnh hưởng tới chấm | Cần lab xác nhận cái gì |
|---|---|---|---|---|---|
| 1 | Điện trở bóng đèn SOC = 12 Ω | `src/domain/types.ts:385`; `AssemblySystem.ts:1826` | Giả định mô phỏng, status 'reported' | **Cao** — mọi U/I của WF-05/WF-12/WF-13 (khi dùng bóng) đều tính từ số này | Điện trở bóng thật ở điện áp làm việc (bóng vonfram: R thay đổi theo nhiệt độ — R nguội chỉ ~1–2 Ω) |
| 2 | R_A (ampe kế) = 0,01 Ω | `AssemblySystem.ts:846–847` | Giả định mô phỏng | Trung bình — ảnh hưởng I tính trong mạch có ampe kế | R trong của ampe kế thật (thang 10 A) |
| 3 | R_V (vôn kế) = 10 MΩ | `AssemblySystem.ts:849` | Giả định mô phỏng | Thấp — 10 MΩ ≫ R mạch nên ảnh hưởng nhỏ | R vào của vôn kế/đồng hồ vạn năng thật |
| 4 | Ngưỡng đèn sáng 2,5 V | `CircuitSolver.ts:15`; `AssemblySystem.ts:766` | Ngưỡng cứng tự đặt | **Cao** — quyết định pass/fail WF-13 b.1/b.3 (mạch 3 V nối tiếp không thể pass) | Điện áp bắt đầu thấy sáng của bóng thật + độ sáng theo U (nên thay bằng đường cong sáng liên tục) |
| 5 | Khối lượng GRD (kiềng + lưới) = 180 g | `mockCatalog.ts:3842` | Danh nghĩa, 'reported', "Vòng 13 — cần lab xác nhận" | Thấp — dùng cho cân/tổng khối lượng, không quyết định guard WF-11 | Cân kiềng + lưới thật |
| 6 | Trụ nhôm SLD: 66,25 g / 24,54 cm³ / ρ = 2,70 g/cm³ | `mockCatalog.ts:~596–598` | Minh họa ('illustrative') | **Cao** — quyết định pass/fail WF-09 b.2/b.3 (0,65 N; 24,5 ml) | Cân + đo thể tích trụ thật; ρ nhôm 2,70 là đúng lý thuyết nhưng số đo mẫu phải đo thật |
| 7 | Cốc BKR: 96 g (đề WF-01 ghi m_bì ≈ 85,0 g) | `mockCatalog.ts:~213`; `ExperimentWorkflows.ts` WF-01 b.2 | Minh họa; hai số mâu thuẫn nhau | Trung bình — ngưỡng guard b.2 (>10 g) quá lỏng nên chưa gây fail oan, nhưng số dạy sai | Cân cốc 250 ml thật; thống nhất một số |
| 8 | Khối lượng/kích thước danh nghĩa 10 asset Vòng 4 (NAC, STR, TWG-0001/0002, TUB, LIT, FLK, OVF 112 g, PHM 285 g, …) | `ASSETS_VONG4_C18_C19.md:48–49`; `mockCatalog.ts` (vd OVF 112 g `:292`, PHM 285 g — `HtmlEquipmentModuleRegistry.ts:2012`) | Danh nghĩa, chưa đối chiếu thiết bị thật | Trung bình — quyết định cân/đong ở WF-10/WF-14/WF-15 (qua reconcile khối lượng) | Cân + đo kích thước từng asset thật |
| 9 | r_sys = +1 (sai số hệ thống tương quan hoàn toàn giữa các lần đọc cùng dụng cụ) | `IsoGUMMetrologyEngine.ts:~516–531, ~658–680, ~932–936` | Giả định, "cần phòng lab xác nhận" | Trung bình — U(ρ): ±0,09 thay vì ±0,16 (r = 0); U(F_A): ±0,08 thay vì ±0,18 — U báo cáo có thể thấp ~2 lần nếu sai | Đo lặp bằng cùng dụng cụ để ước lượng tương quan sai số hệ thống thật |
| 10 | Sai số hệ thống đĩa chia độ 360° = 0 | `IsoGUMMetrologyEngine.ts` (PROTRACTOR_360: instrumentalError 0) | Giả định, 'reported' | Trung bình — U(i) = U(r) = 1,45° chỉ tính phần ngẫu nhiên | Kiểm tra đĩa thật (vạch có đều không, tâm có lệch không) |
| 11 | Công suất lửa đèn cồn P ≈ 350 W | `ExperimentWorkflows.ts:1099` | Số công bố trong đề, không rõ nguồn | **Cao** — mâu thuẫn với tốc độ đun sim (~1.395 W hiệu dụng, §1.4) | Đo công suất hữu ích thật (đun 100 ml nước, đo thời gian sôi) |
| 12 | Tốc độ đun +1,5 °C/0,45 s; sôi ở đúng 100 °C | `src/App.tsx:~4693–4725` | Quy ước sim, không ghi nén thời gian | **Cao** — xem §1.4 | Thời gian đun sôi 100 ml nước thật bằng đèn cồn + lưới; nhiệt độ sôi theo áp suất địa phương |
| 13 | Tốc độ thoát hơi: có lá 0,4 ml/phút, không lá 0,02 ml/phút (mô phỏng) | `src/App.tsx:4793–4795` | Số tự đặt, ghi rõ là mô phỏng rút gọn | Trung bình — quyết định pass/fail WF-14 b.3 (≥10 ml, gấp >5 lần) | Đo tốc độ thoát hơi thật của cành có lá/không lá dưới đèn 30 phút |
| 14 | Ngưỡng vỡ ống đong: 50 g / rơi 10 cm | `CognitiveNeuralEngine.ts:227–228` | Ngưỡng sư phạm tự đặt | Thấp — chỉ trigger ngộ nhận Socratic, không quyết định điểm bước (nhưng trừ −10 điểm ngộ nhận trong rubric!) | Thử nghiệm va chạm thật hoặc ghi rõ "ngưỡng sư phạm, không phải ngưỡng vật lý" |
| 15 | Khuấy 10 s là đủ (WF-10 b.3) | `ExperimentWorkflows.ts` WF-10 b.3 | Ngưỡng tự đặt | Trung bình — quyết định pass/fail WF-10 b.3 | Thời gian khuấy tan hết 10 g NaCl trong 90 ml nước thật |
| 16 | Chiết suất thủy tinh n = 1,50 (danh nghĩa) | `ExperimentWorkflows.ts` WF-07 b.2/b.3 | Giá trị làm tròn SGK | Thấp — thủy tinh crown thật ~1,51–1,52 ở 650 nm; trong dung sai ±3° | Đo n của bản bán nguyệt thật (hoặc ghi "danh nghĩa") |
| 17 | Khối lượng riêng nước = 1,00 g/ml ở 20 °C (WF-01 b.4, WF-09, WF-10) | Nhiều guard (ml ↔ g) | Gần đúng (thật 0,9982 g/ml ở 20 °C) | Thấp — sai số ~0,2%, nhỏ hơn dung sai guard | Không cần đo lại; chỉ cần ghi rõ giả định trong reason |
| 18 | Nguồn PSU thật "chỉ có 4 nấc 3/6/9/12 V" | `ExperimentWorkflows.ts` WF-12 b.3 instruction | Khẳng định về thiết bị thật, không rõ nguồn | Thấp — ảnh hưởng hướng dẫn, không ảnh hưởng guard | Kiểm tra nguồn DC thật trong phòng lab |
| 19 | Dấu chiều xoay tay HAND_ROTATE_SIGN = −1 | `src/hand-tracking/handMath.ts:1449` | Ước lượng ban đầu, "cần kiểm bằng tay thật" | Trung bình — nếu ngược, học sinh học thao tác xoay ngược khi làm WF-07 | Kiểm bằng tay thật sau merge (đổi 1 hằng số nếu ngược) |
| 20 | Các hằng số mapping tay (log 0,63; vùng chết 0,05; nhảy cỡ 25%/khung; \|n_z\| ≥ 0,5; tỉ lệ [0,4, 2,5]; ổn định 5%; 3 khung mở lại; s_ref mặc định 0,19×videoWidth) | `src/hand-tracking/handMath.ts` (GĐ1/GĐ2) | Heuristic chưa hiệu chỉnh bằng tay thật | Thấp (về chuyên môn) — guard đọc tọa độ sim nên tự nhất quán; chỉ ảnh hưởng cảm giác tay–mắt | Hiệu chỉnh bằng tay thật nhiều cỡ tay (học sinh lớp 6–9 tay nhỏ hơn người lớn) |
| 21 | ĐCNN sim đồng hồ 0,45 s; ĐCNN ray quang 1 cm; vạch đĩa 5° | `IsoGUMMetrologyEngine.ts` TT38 (SIM_DIGITAL_STOPWATCH, OPTICAL_BENCH_RAIL_100CM, PROTRACTOR_360) | 'reported', chưa có số liệu lab | Trung bình — quyết định U báo cáo ở WF-04/WF-06/WF-07 | Đo/đối chiếu dụng cụ thật trong phòng lab |
| 22 | Điện trở mẫu RES = 10 Ω; biến trở 0–20 Ω | `mockCatalog.ts:3641–3652` (RES), `:3716–3727` (RHE) | Danh nghĩa catalog | Thấp — WF-12 tự nhất quán nếu số catalog đúng | Đo điện trở thật bằng đồng hồ vạn năng |

---

## 8. Ưu tiên sửa (theo góc chuyên môn — để AI Điều hành quyết định vòng tiếp theo)

1. **WF-05 b.1–b.4** (§1.1) — số đo bịa + pass khi chưa mắc dây. Làm được ở local, tác động lớn nhất tới scientific honesty.
2. **WF-04** (§1.2) — sửa nhãn phương pháp đo (cổng quang → bấm giờ tay) + kiểm tra đủ thiết bị/dây/chế độ. Làm được ở local.
3. **WF-11** (§1.4) — vòng đun chỉ tăng nhiệt cho vật đang nhận nhiệt + ghi nhãn nén thời gian + bỏ preset set thẳng 100 °C. Làm được ở local.
4. **WF-15** (§1.5) — thống nhất tên chất HCl/CH₃COOH + sửa mô tả bài. Làm được ở local, sửa trong 2 dòng.
5. **WF-01 b.1** (§1.3) — `!== false` → `=== true`. Một dòng.
6. **WF-02 b.3 + WF-03 b.2/b.3 + WF-06 b.3 + WF-08 b.2** (§2.1–§2.4) — các guard pass-khi-chưa-làm và chẩn đoán sai; sửa reason/instruction cho trung thực trước, mô hình vật lý (Δl, ốc chỉnh 0) sau.
7. **Rubric C-20** (§4) — cửa sổ log 50, cơ chế trừ điểm hint, trừ điểm meniscus bằng góc camera, nút điểm cho mọi workflow. Cần parent/AI Kỹ thuật xác minh cơ chế `GUIDE_HINT_SHOWN` trước.
8. **INT-11** (§5) — ghi rõ bộ SGK, sửa WF-03/WF-13, thêm cơ chế duyệt tối thiểu. Cần giáo viên — đưa vào mục "chờ".
9. **Xác minh module PHM** (§2.10) — nếu mồ côi thật thì WF-15 b.3 không làm được trong app thật; cần AI Kỹ thuật xác minh trước khi xếp hạng.

**Không thuộc phạm vi chuyên môn (để AI Kỹ thuật/Ứng dụng):** hiệu năng, chunk, FPS/trễ tay, WCAG, i18n, deploy/merge, máy yếu, ánh sáng lớp học.

**Hạn chế của báo cáo này:** tôi không chạy app bằng tay thật/camera thật nên không kiểm chứng được cảm giác tay, dấu chiều xoay, hay nút preset pH có hiện trong UI thật không (§2.9, §2.10); tôi đã đọc 2/8 mục preset Socratic đầy đủ, 6 mục còn lại chưa đối chiếu từng câu; tôi không xác minh được preset nhiệt có tự cắm nhiệt kế vào cốc không (nhánh `App.tsx:~4491` chưa đọc hết) nên mức độ lỗ hổng preset WF-11 (§1.4c) cần parent kiểm chứng thêm. Mọi số liệu trong báo cáo đều lấy từ code/doc đã đọc hoặc tính lại và ghi rõ cách tính; không bịa số liệu nào khác.

— AI Chuyên môn, Hội đồng AI OpenLab 3D, Phiên 01, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.
