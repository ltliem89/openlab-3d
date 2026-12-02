# BIÊN BẢN QUYẾT ĐỊNH — HỘI ĐỒNG AI CẢI TIẾN OPENLAB 3D, PHIÊN 01

**Ngày:** 2026-11-27
**Người lập:** AI Điều hành (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.5, §2 bước 2, §3)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc quyết định

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–25 + Iron Man GĐ1–GĐ5.
- tsc 0, build 0 (3,80 s theo Kỹ thuật); chunk chính 991.425 B (trần 1.048.576 B, dư 57.151 B = 5,45%; gzip 263,79 kB).
- Battery: 66/66 script verify exit 0; `verify-i18n` 256 PASSED, 0 FAILED, 2 SKIP.
- **Lưu ý về con số tổng PASS:** brief phiên ghi 3.049 PASS; Kỹ thuật đếm lại được 2.837 theo định dạng tổng kết chuẩn, vì 19 script dùng định dạng tổng kết khác nên không cộng vào. Hai con số không mâu thuẫn về bản chất — battery sạch (0 FAIL) được cả hai phía xác nhận — nhưng **cần parent xác minh lại cách đếm trước khi trích dẫn 3.049 trong tài liệu chính thức** (xem §6).
- Tài liệu đầu vào: 4 báo cáo đánh giá (Tổng quan, Chuyên môn, Kỹ thuật, Ứng dụng) + bản thiết kế Vòng 31 `docs/implementation/INTL_VONG31_AUDIT_DESIGN.md` (419 dòng, design-only). AI Tổng quan đã tự kiểm chứng và xác nhận các phát hiện A1–A4 của V31 trùng với kết luận của mình.

---

## 1. Bảng đối chiếu 4 báo cáo + thiết kế V31

### 1.1 Đồng thuận độc lập (≥ 2 nguồn, kiểm chứng riêng)

| Phát hiện | Các nguồn | Kết luận đối chiếu |
|---|---|---|
| **A1 — Tay không đặt được cốc/bình lên lưới → WF-11 s1 không làm được bằng tay** | V31 §2 + Tổng quan (tự kiểm chứng code thật) | Đồng thuận hoàn toàn: nguyên nhân (startHandDrop thiếu verdict lưới, R10 coi GRD là vật cản), vị trí, cách sửa (verdict lưới sau verdict gắn lại, trước R10; tái dùng `computeGauzeSnapTarget`). |
| **A2 — `nearest()` cầm được vật trên kệ + vật ẩn** | V31 §3 + Tổng quan | Đồng thuận: cùng vị trí `App.tsx:2537–2572`, cùng cách sửa (lọc `visible` + `attachmentSlot === 'shelf'`). |
| **A3 = KT-03 — Xoay vật con `inside-vessel` đang cầm bị reconcile nuốt yaw** | V31 §4 + Tổng quan + Kỹ thuật (KT-03) | Đồng thuận 3 nguồn, cùng gốc, cùng đề xuất (nhánh holding của `decideRotateTarget` trả null khi vật cầm là inside-vessel). Chỉ loại slot này, giữ 3 slot kia. |
| **A4 ⊂ KT-01 — Buông/xoay mất góc cuối do `rotationRad` stale** | V31 §5 + Tổng quan + Kỹ thuật (KT-01) | Đồng thuận về gốc (snapshot/closure cũ), Kỹ thuật mở rộng (xem §1.3). |
| **Tài liệu/GOAL/space lỗi thời sau GĐ5** | V31 §10 + Tổng quan (phát hiện 6, 7, 12) | Đồng thuận: `HAND_ROADMAP_IRONMAN.md`, `GOAL.md` dòng 13, space C-20 vẫn `doing`, PDF lộ trình v2 §7. |
| **Chưa có số đo nào trên tay thật / máy thật / lớp thật** | V31 §9/§12 + Kỹ thuật + Ứng dụng (bảng 17 mục "chưa đo") | Đồng thuận hoàn toàn: mọi tuyên bố về độ trễ, FPS, cảm giác tay đều là suy luận từ code, chưa đo. |
| **Chuỗi đáp tay hiện tại đúng thiết kế** | V31 §7 + Tổng quan (phát hiện 5, ở chiều ngược) | Đồng thuận về code (verdict ống đong > gắn lại > R10 > cũ); chỉ comment/doc ghi sai số tầng (3 thay vì 4) — drift doc, không phải bug code. |

### 1.2 Chỉ 1 nguồn thấy (chưa có đối chiếu độc lập — không có nghĩa là sai, nhưng cần parent kiểm chứng khi triển khai)

- **Chỉ Kỹ thuật:** KT-01 (mở rộng của A4, xem §1.3), KT-02 (vòng rơi không hủy, race drop↔grab; rAF đơn, không có `cancelAnimationFrame` nào trong App.tsx), KT-04 (6 chuỗi tiếng Việt hardcode trong HandCameraPanel, verify-i18n không bắt được), KT-05 (WCAG: không `aria-live`, nút thiếu focus-visible), KT-06 (không script nào bao phủ race tầng App).
- **Chỉ Chuyên môn:** toàn bộ nhóm guard/số liệu — WF-05 (1.1), WF-04 (1.2), WF-01 b.1 (1.3), WF-11 đun nóng (1.4), WF-15 tên chất (1.5); nhóm 2.1–2.10 (WF-02 b.3, WF-03 b.2/b.3, WF-06 b.3, WF-08 b.2/b.3 + ngưỡng 2,5 V, WF-14, WF-10 b.3, WF-07 dung sai, module PHM); 5 vấn đề rubric C-20; các ghi chú INT-11, GUM, bảng 22 giả định lab.
- **Chỉ Ứng dụng:** N-1 (chưa merge/deploy — ngoài thẩm quyền hội đồng, xem §7), N-2 (đồng ý camera theo trình duyệt, không theo học sinh/phụ huynh), N-3/N-4 (chưa đo; cổng 40 ms loại máy yếu khỏi 2 tay), S-1–S-8 (hiệu chuẩn theo phiên, HUD ?perf=1, hướng dẫn ánh sáng, tay trái, INT-11, mini preview, toast "máy yếu").
- **Chỉ Tổng quan:** phát hiện 5 (comment App.tsx:2767–2772 + GĐ5 §3.5 ghi sai thứ tự đáp), phát hiện 8 (mâu thuẫn từ vựng: G8 "kéo rời 2 tay" vs 1 tay; xoay "quanh trục giữa 2 tay" vs trục Y qua tâm vật).

### 1.3 Mâu thuẫn / căng thẳng giữa các báo cáo (ghi rõ, không giấu)

1. **Thứ tự ưu tiên xuyên phạm vi — bất đồng thật, chưa được giải quyết trong nội bộ đánh giá viên.** Mỗi bên xếp đầu mục của phạm vi mình: Tổng quan + V31 → A1; Kỹ thuật → KT-01; Chuyên môn → WF-05; Ứng dụng → đo máy thật + N-2 + merge. Đây không phải mâu thuẫn về sự thật mà về tiêu chí xếp hạng. Điều hành giải quyết ở §3 bằng tiêu chí chung (tác động × tính chắc chắn của phạm vi × khả năng kiểm định), không bằng phiếu bầu.
2. **A4 vs KT-01 — cùng gốc, khác phạm vi.** A4 (V31/Tổng quan) chỉ nói vòng rơi `dropStep` ghi đè yaw cuối (lệch ≤ ~9°, ước lượng chưa đo). KT-01 mở rộng: nhánh `move` (App.tsx:2984–3050, commit :3027) cũng commit `rotationRad` cũ từ snapshot closure, ghi đè yaw nhánh `rotate` vừa commit trong cùng frame; sync effect (LabViewport3D:10530) kéo yaw trực quan về cũ trong khi damp λ=36 đuổi target đúng → yaw dao động chu kỳ ~100 ms trong suốt phiên xoay, không chỉ lúc buông. KT-01 còn thêm biến thể tắt camera/unmount đúng lúc xoay. **Kết luận: A4 là tập con của KT-01; sửa đúng KT-01 thì A4 biến mất, không cần vòng riêng cho A4.**
3. **KT-02 vs V31 §7 — căng thẳng chưa được V31 kiểm.** V31 §7 khẳng định "buông trong lúc pull-intent đã được lấp khoảng trống" và đường tay không tạo trạng thái sai cho guard. KT-02 phát hiện vòng rơi không kiểm tra cầm lại/xóa vật, cửa sổ cầm lại 300 ms chồng thời gian rơi ~270 ms từ 0,35 m → move và dropStep có thể ghi đè nhau, nhánh `landed` có thể dock trong lúc người dùng đang cầm vật. Hai khẳng định không trực tiếp phủ định nhau (khác cửa sổ thời gian), nhưng KT-02 là lỗ hổng V31 chưa xét tới — cần kiểm chứng khi làm V32.
4. **Tổng PASS 3.049 vs 2.837** — xem §0: khác nhau do định dạng tổng kết của 19 script, không phải do FAIL ẩn. Cả hai phía đều xác nhận 66/66 script exit 0, 0 FAIL.
5. **N-1 (đóng PR #3/#4/#5 + 1 PR merge) vs điều lệ §5.** Ứng dụng đề xuất việc merge/deploy; điều lệ cấm hội đồng quyết chuyện đẩy GitHub. Đề xuất được ghi nhận vào biên bản (việc thuộc về người dùng) nhưng **không đưa vào vòng local** (xem §7).
6. **WF-11 (1.4c) — mức độ chưa chắc chắn.** Chuyên môn tự ghi chú: nhánh thermometer (App.tsx:~4491) chưa đọc hết, mức độ lỗ hổng preset 'boiling' cần parent xác minh thêm (xem §6).
7. **Module PHM mồ côi — chưa chắc chắn.** Chuyên môn nêu "có dấu hiệu mồ côi — cần Kỹ thuật xác minh"; báo cáo Kỹ thuật phiên này **không xác minh điểm này**. Đây là khoảng trống kiểm chứng, không phải mâu thuẫn (xem §6).

---

## 2. Backlog xếp hạng (tác động / rủi ro / công sức / làm ở đâu)

Thứ tự xếp theo: (a) chặn được workflow thật hay chỉ lệch trực quan; (b) phạm vi đã thiết kế chắc chắn và kiểm định được ở local hay chưa; (c) rủi ro khoa học/pháp lý nếu để lâu.

| # | Mục | Tác động | Rủi ro nếu không làm | Công sức ước lượng | Làm ở local? |
|---|---|---|---|---|---|
| 1 | **A1 — verdict lưới cho đường thả tay (Vòng 31)** | Mở khóa toàn bộ WF-11 cho người chỉ dùng tay (s1 bắt buộc cốc trên lưới) | Học sinh dùng tay không bao giờ xong WF-11 dù làm đúng; tính năng tay bị coi là demo, không phải công cụ học | Nhỏ: 1 nhánh verdict + tái dùng hàm thuần có sẵn + 1 script verify mới | Local, đã có thiết kế đầy đủ |
| 2 | **KT-01 (+A4 gộp) — race xoay/cầm: `rotationRad` stale ghi đè yaw** | Mọi phiên xoay tay đều giật/lệch yaw (~100 ms chu kỳ); SLB lệch yaw hình vs `incidentAngleDeg` | Xoay tay không đáng tin; giáo viên/học sinh mất niềm tin vào GĐ5; sửa muộn thì test App-level càng khó | Trung bình: tách API commit vị trí khỏi rotation hoặc panel không phát move khi xoay + harness App-level mới (KT-06) để kiểm định | Local, nhưng cần thiết kế harness trước khi code |
| 3 | **WF-05 — số đo U = 6,0 V, I = 0,50 A là bịa; guard không kiểm dây** | Guard chấm "đúng" cho mạch chưa mắc; học sinh học sai bản chất đo điện | Sai khoa học cốt lõi, lan sang niềm tin vào mọi guard khác; rubric chấm điểm trên số bịa | Trung bình–lớn: viết lại b.1–b.4 theo mẫu WF-12 (đọc `wiredCircuit`/`meterWiring`) hoặc đổi thành fail-trung-thực nếu chưa có solver | Local **sau khi parent xác minh solver có sẵn cho WF-05 không** (xem §6) |
| 4 | **N-2 — đồng ý camera theo phiên + checkbox phụ huynh** | Lỗ hổng trên máy dùng chung: học sinh B dùng máy học sinh A được bật thẳng; công tắc giáo viên chỉ khóa máy giáo viên | Rủi ro pháp lý / Nghị định 13/2023; nhà trường có thể yêu cầu gỡ tính năng camera | Nhỏ–trung bình: cờ consent theo phiên + checkbox + i18n + doc giáo viên | Local (code); phần "nhà trường duyệt bằng văn bản" là việc chờ người (§7) |
| 5 | **WF-04 — nhãn "đo bằng cổng quang điện" nhưng Δt là bấm tay; ĐCNN sim thô gấp ~45 lần thật** | Học sinh tưởng mình dùng cổng quang; U95 vận tốc có thể ±0,64 m/s khi Δt chỉ 1–2 tick | Dạy sai phương pháp đo; số liệu thí nghiệm không trung thực | Trung bình: sửa title/instruction + kiểm đủ máng/2 cổng/dây/chế độ A-B + cảnh báo ít tick | Local (phần nối event cổng quang thật là dài hạn) |
| 6 | **WF-11 đun nóng (1.4) — 1.395 W vs 350 W công bố; vòng đun tăng nhiệt cho mọi vật; preset 'boiling' set thẳng 100 °C** | Mô hình nhiệt phi vật lý, không ghi nhãn nén thời gian | Học sinh hình thành quan niệm sai về công suất/nhiệt; guard sôi có thể pass sai ngữ cảnh | Trung bình: nhãn nén thời gian + vòng đun chỉ cho cốc thỏa stack b.1 + nhiệt kế cắm trong cốc đó + preset chỉ đặt cảnh | Local, sau xác minh §6 (nhánh thermometer) |
| 7 | **A2 — `nearest()` lọc kệ/ẩn** | Tay "cầm" được vật trên kệ/vật ẩn, trực quan theo tay nhưng logic giật về | Hiểu lầm thao tác; toast sai; học sinh tưởng cầm được đồ trên kệ | Rất nhỏ: 2 điều kiện lọc + test | Local |
| 8 | **A3 (= KT-03) — không xoay vật con inside-vessel đang cầm** | Nhiệt kế nhấp nháy mỗi 100 ms trong phiên xoay, phiên xoay vô ích (guard không bị ảnh hưởng) | Chỉ lỗi trực quan, nhưng làm xấu GĐ5 | Rất nhỏ: 1 điều kiện trong `decideRotateTarget` + test | Local |
| 9 | **WF-15 — HCl (b.1) vs CH₃COOH (b.3) cho cùng mẫu pH 2,90; hứa giấm/chanh/xà phòng nhưng chỉ 3 preset** | Mâu thuẫn tên chất trong cùng bài | Học sinh hoang mang về chất đang đo; sai nội dung hóa học | Nhỏ: thống nhất tên + nồng độ, sửa descriptionVi | Local |
| 10 | **WF-01 b.1 — `isPoweredOn !== false` → undefined cũng pass; rà soát mẫu `!== false` toàn bộ guard** | Cân chưa bật nguồn vẫn pass bước 1 | Lỗi guard 1 dòng nhưng làm mẫu sai lan sang guard khác | Rất nhỏ (1 dòng + rà soát) | Local |
| 11 | **KT-02 — vòng rơi không hủy / không kiểm cầm lại/xóa vật** | Race drop↔grab: có thể dock trong lúc đang cầm | Trạng thái scene sai lặng lẽ, khó tái hiện | Nhỏ–trung bình: rAF theo instanceId (Map) + cancel khi grab/rơi mới + kiểm tra trước mỗi ghi | Local (có thể gộp kiểm chứng cùng V32 vì cùng vùng startHandDrop) |
| 12 | **WF-02 b.3 / WF-03 b.2–b.3 / WF-06 b.3 / WF-08 b.2–b.3 + ngưỡng 2,5 V / WF-14 / WF-10 b.3 / WF-07 dung sai** | Nhóm guard chấm suông hoặc sai chẩn đoán (Hooke không có Δl; thấu kính d = f → ∞; mạch 3 V không thể pass ngưỡng 2,5 V; lớp dầu không tồn tại; "khuấy 10 s" ≠ tan) | Mỗi mục là một điểm sai khoa học riêng; gộp chung sẽ thành vòng quá lớn nên tách dần sau nhóm 1–10 | Mỗi mục nhỏ–trung bình; làm từng mục 1 vòng | Local (riêng WF-06 thấu kính nghiêng B1 và WF-14 khí khổng là backlog dài hạn) |
| 13 | **KT-04 — 6 chuỗi tiếng Việt hardcode trong HandCameraPanel; KT-05 — WCAG (aria-live, focus-visible)** | Chế độ en vẫn hiện tiếng Việt; screen reader không nghe được trạng thái tay | Lỗi i18n/a11y, nhưng không chặn học tập | Nhỏ: key layout.* vi+en + check verify-i18n; aria-live + focus-visible | Local |
| 14 | **Rubric C-20 — 5 vấn đề (cửa sổ log 50 mục; trừ hint chưa rõ tự động/chủ động; trừ meniscus bằng góc camera; −10 ngộ nhận không liên quan bước; nút "Xem điểm" chỉ 3 workflow pilot)** | Rubric đã duyệt — **không đổi số**; chỉ sửa cơ chế ghi log/xác minh GUIDE_HINT_SHOWN | Mất điểm oan; điểm tự động mất uy tín với giáo viên | Trung bình; cần xác minh cơ chế hint trước | Local (sau xác minh cơ chế hint) |
| 15 | **Doc trạng thái (HAND_ROADMAP, GOAL.md, space, comment thứ tự đáp, mâu thuẫn từ vựng G8/trục xoay, GĐ5 §3.2)** | Tài liệu lệch code, người đọc sau hiểu sai trạng thái | Drift tích lũy; phiên sau phải rà lại từ đầu | Nhỏ | Làm chung **một lần** cùng vòng gần nhất, **không tách vòng code riêng** (theo Tổng quan) |
| — | **INT-11, chính sách camera, đo máy thật/tay thật, merge/deploy, xác nhận lab (bảng 22 giả định)** | — | — | — | **Không phải vòng local — việc "chờ người/máy/lab", xem §7** |

---

## 3. QUYẾT ĐỊNH: Vòng 31 làm 1 mục

### Quyết định: **Vòng 31 = A1 — Thêm verdict lưới cho đường thả tay**

Thứ tự đáp mới: **verdict ống đong > verdict gắn lại > verdict lưới > R10 > hành vi cũ.**

### Vì sao chọn A1 (lập luận đầy đủ, không giấu các ứng viên nặng ký)

1. **A1 là lỗ hổng chức năng chặn cả một workflow; KT-01 và WF-05 tuy nghiêm trọng nhưng không chặn workflow nào ở mức "không thể làm".**
   - A1: người chỉ dùng tay **không có cách nào** hoàn thành WF-11 s1 (cốc bắt buộc trên lưới, mà tay không đặt được lên lưới). Đây là điểm nghẽn duy nhất trong 4 báo cáo + V31 mà "làm đúng mọi thao tác vẫn fail".
   - KT-01: xoay tay bị giật/lệch, nhưng WF-07 vẫn làm được bằng chuột/slider; học sinh không bị kẹt ở một bước bắt buộc.
   - WF-05: guard chấm sai (số bịa), nhưng học sinh vẫn "qua bài" được; thiệt hại là sai khoa học, không phải tắc thao tác. Hơn nữa phạm vi WF-05 chưa chắc chắn (xem điểm 3 dưới đây).
2. **A1 có phạm vi chắc chắn nhất và kiểm định được trọn vẹn ở local.** Thiết kế V31 §2 đã viết sẵn: tái dùng hàm thuần `computeGauzeSnapTarget` (đã có, không viết hàm mới), vị trí chèn duy nhất trong `startHandDrop`, script verify mới đã có đặc tả đầy đủ (ngưỡng 4 cm snap / 6 cm không snap, đĩa sứ + ống đong snap, DST kit không snap, lưới trên kệ/ẩn không snap, hồi quy Vòng 23/25/29/30). Không chạm guard, solver, GUM, trọng lực. Chunk còn dư 57.151 B, đủ cho 1 vòng nhỏ thuần logic.
3. **WF-05 chưa đủ điều kiện làm ngay.** Chuyên môn đề xuất "viết lại theo mẫu WF-12 (đọc `wiredCircuit`/`meterWiring`)" — nhưng chưa ai xác minh mô hình dây/mạch đó có tồn tại cho mạch WF-05 hay không. Nếu chưa có solver, Vòng 31 sẽ phình thành "xây solver + viết lại guard + viết lại test", vi phạm quy tắc 1 mục/vòng nhỏ. WF-05 được đưa lên V33 **sau khi parent xác minh** (xem §6). Đây là hoãn có lý do, không phải hạ ưu tiên khoa học.
4. **KT-01 cần harness kiểm định chưa tồn tại.** Chính Kỹ thuật (KT-06) ghi nhận: không script nào bao phủ race tầng App; 256 check verify-vong30 đều kiểm hàm thuần. Sửa race mà không có harness App-level (mô phỏng chuỗi HandEvent + assert `rotationRad`/`sceneRevision`) thì bản sửa không kiểm chứng được — đúng điều Kỹ thuật cảnh báo. V32 sẽ là vòng xây sửa + harness cho KT-01; làm A1 trước không cản trở việc đó vì khác nhánh code (verdict đáp vs commit xoay).
5. **N-2 là rủi ro pháp lý thật, nhưng phần code của nó nhỏ và không xung đột lịch trình; phần quyết định ("nhà trường duyệt bằng văn bản", quy trình xóa dữ liệu khi đổi học sinh) thuộc về người, không thể xong trong 1 vòng code.** N-2 xếp hạng 4 trong backlog và là ứng viên V34; không chọn làm V31 vì A1 chặn workflow học tập trực tiếp trong khi N-2 là rủi ro trên máy dùng chung, giảm thiểu được tạm thời bằng quy trình giáo viên (xem §7).
6. **A1 và KT-01 có gộp được không? Không.** Cùng nằm ở đường tay (`startHandDrop`/`move`) nhưng khác nhánh code, khác nguyên nhân (thiếu verdict vs stale closure), khác test (verdict đáp vs thứ tự rotate→move), khác rủi ro hồi quy. Gộp = 2 mục trá hình trong 1 vòng, vi phạm quy tắc 1 mục/vòng của điều lệ §2. Tách: V31 = A1, V32 = KT-01.
7. **Chuyên môn có 5 nghiêm trọng về guard — có nên làm guard trước tay không?** Không, trong phiên này, vì: (a) 5 mục guard chưa được kiểm chứng độc lập bởi Kỹ thuật/Tổng quan (chỉ 1 nguồn); (b) 2 trong 5 cần parent xác minh thêm trước (WF-11 nhánh thermometer; PHM mồ côi — xem §6); (c) WF-05/WF-04/WF-11 mỗi mục đều có nguy cơ phình phạm vi (solver, event cổng quang, vòng đun) lớn hơn A1 nhiều; (d) A1 là mục duy nhất có **đồng thuận độc lập 2 nguồn + thiết kế chi tiết sẵn**. Guard là nhóm ưu tiên cao tiếp theo (V33 trở đi), không bị bỏ quên — xem §4.

### Phạm vi cụ thể Vòng 31 (để parent giao triển khai)

- **Làm:** thêm verdict lưới vào `startHandDrop` (App.tsx, ~:2700–2900), vị trí **sau verdict gắn lại, trước R10**; tái dùng `computeGauzeSnapTarget` (`gauzeSnap.ts:68–95`) với điểm đáp dự đoán = điểm buông + `releaseDrift` (cùng điểm gốc R10 dùng); có verdict → vòng rơi đáp tới cao độ dock 0,093 m (cùng mẫu `redockDockY` Vòng 30a) rồi gọi `handlePhysicalDockInteraction` slot `'on-gauze'` (nhánh `landed`, cạnh nhánh `handRedock` hiện có). Người làm chọn 1 trong 2 cách gọi (App tự gọi trực tiếp hoặc hỏi viewport qua event đồng bộ như 2 verdict kia), ghi rõ trong doc triển khai.
- **Không làm:** không đổi `computeGauzeSnapTarget`, `findFreeBenchLanding`, guard WF-11, thứ tự 2 verdict đầu; không sửa A2/A3/A4/KT-01/KT-02; không sửa guard WF-05/WF-04/WF-11; không viết lại doc trạng thái thành vòng riêng (chỉ cập nhật các dòng trạng thái liên quan A1 trong doc Vòng 31, phần còn lại gộp chung một lần sau — xem backlog #15).
- **Test cần thêm:** script mới `scripts/verify-vong31-hand-gauze-drop.ts` theo đặc tả V31 §2: BKR trên tâm lưới → y = 0,093 + `attachmentSlot === 'on-gauze'` + WF-11 s1 pass s1k; lệch 4 cm → snap, 6 cm → không snap (R10 như cũ); đĩa sứ + ống đong snap; DST kit không snap; lưới trên kệ/ẩn không snap; thả lên lưới rồi kéo lưới đi → vật rơi tìm chỗ trống (hồi quy Vòng 23/25). Hồi quy: verify-vong29 (92), verify-vong30 (256), gauze-snap (30), follow (36), WF-09/WF-15 guards (71) vẫn xanh; tsc 0, build 0, chunk < 1.048.576 B.
- **Doc triển khai:** `docs/implementation/INTL_VONG31_HAND_GAUZE_DROP.md`.

---

## 4. Mục dự phòng cho Vòng 32–34 (theo thứ tự)

- **Vòng 32 — KT-01 (+ A4 gộp, không còn vòng riêng cho A4).** Sửa race xoay/cầm: nhánh `move`/`dropStep` không truyền `rotationRad` cũ từ snapshot closure mà đọc yaw mới nhất (ví dụ từ `handRotateRef` khi đang xoay, hoặc tách API commit vị trí riêng không chạm rotation); hoặc panel không phát `move` khi đang xoay. Kèm harness App-level mới (KT-06: mô phỏng chuỗi HandEvent rotate→move, release trong lúc xoay + assert `rotationRad`/`sceneRevision`, SLB khớp yaw hình vs `incidentAngleDeg`). Kiểm chứng luôn KT-02 trong cùng vòng ở mức đọc code (cùng vùng `startHandDrop`) nhưng **không** sửa KT-02 nếu vượt phạm vi — KT-02 sang V35 nếu cần vòng riêng.
- **Vòng 33 — WF-05 (viết lại b.1–b.4 theo mẫu WF-12, hoặc đổi thành fail-trung-thực).** Điều kiện tiên quyết: parent xác minh trước (xem §6) mô hình `wiredCircuit`/`meterWiring` có dùng được cho mạch WF-05 không. Nếu chưa có solver → V33 đổi thành "fail-trung-thực" (xóa reason cố định, guard chỉ pass khi mạch thật sự mắc đúng) và việc xây solver sang backlog dài hạn.
- **Vòng 34 — N-2 (đồng ý camera theo phiên + checkbox phụ huynh).** Đổi cờ `ol3d_camera_consent_v1` thành theo phiên (hết hạn khi đóng trang/tab, hỏi lại mỗi buổi); modal đồng ý thêm checkbox riêng "đã có đồng ý của cha mẹ/người giám hộ" + ghi rõ giáo viên đã thu đồng ý giấy; i18n vi+en; tài liệu giáo viên: quy trình xóa dữ liệu trang web khi đổi học sinh. Không tự nhận tuân thủ Nghị định 13/2023 cho tới khi nhà trường/pháp chế duyệt bằng văn bản (§7).
- Sau V34, thứ tự tiếp theo trong backlog: A2 → A3 → WF-04 → WF-11 (1.4) → WF-15 → WF-01 b.1 → KT-02 → nhóm guard 2.1–2.10 → KT-04/KT-05 → rubric C-20 (sau xác minh cơ chế hint).

---

## 5. Điểm bất đồng còn lại (không giấu)

1. **Xếp hạng xuyên phạm vi (xem §1.3.1):** Tổng quan/V31 chọn A1, Kỹ thuật chọn KT-01, Chuyên môn chọn WF-05, Ứng dụng chọn đo máy thật + N-2 + merge. Điều hành đã quyết theo §3; 3 bên còn lại không "thua" — mục của họ ở V32–V34 theo đúng thứ tự backlog.
2. **A4 có phải vòng riêng không:** V31/Tổng quan coi A4 là mục riêng (Vòng 34 dự phòng); Kỹ thuật chứng minh A4 ⊂ KT-01. Điều hành theo Kỹ thuật: **không còn vòng riêng cho A4**; test SLB khớp yaw/góc tới trở thành một assert trong V32.
3. **KT-02 có gộp vào V32 không:** chưa quyết — chỉ kiểm chứng đọc code cùng V32; nếu sửa vượt phạm vi thì tách V35. Ghi lại để phiên sau không quên.
4. **WF-05 sửa tới đâu:** Chuyên môn đề xuất viết lại theo mẫu WF-12; Kỹ thuật chưa xác minh tính khả thi. Quyết định cuối (viết lại đầy đủ vs fail-trung-thực) thuộc về parent sau xác minh §6, không phải hội đồng phiên này.
5. **Rubric C-20:** đã duyệt (không đổi số). 5 vấn đề cơ chế của Chuyên môn (đặc biệt trừ hint và cửa sổ log 50 mục) chưa được Tổng quan/Kỹ thuật đối chiếu — cần xác minh cơ chế `GUIDE_HINT_SHOWN` trước khi đưa vào vòng.

---

## 6. Điểm cần parent xác minh thêm trước khi triển khai

1. **WF-11 (1.4c):** đọc hết nhánh thermometer (App.tsx:~4491) — preset 'boiling' set thẳng `temperatureC = 100.0` ảnh hưởng tới đâu, và vòng đun tăng nhiệt cho mọi beaker/thermometer/dish (1.4b) có đúng như Chuyên môn mô tả không.
2. **Module PHM có mồ côi thật không:** xác minh đăng ký của module PHM trong app thật. Nếu mồ côi thật thì WF-15 b.3 không làm được trong app thật — mức nghiêm trọng tăng lên, cần đưa lên trước WF-05 trong backlog.
3. **WF-05:** mô hình `wiredCircuit`/`meterWiring` (mẫu WF-12) có áp dụng được cho mạch WF-05 không, hay cần xây solver mới. Quyết định phạm vi V33.
4. **Tổng PASS 3.049 vs 2.837:** đối chiếu cách đếm (19 script dùng định dạng tổng kết khác) để chốt con số trích dẫn trong tài liệu.
5. **WF-04:** có tồn tại event cổng quang nào có thể nối vào `recordedTimeS` không, hay "nối event" là việc dài hạn phải thiết kế mới.
6. **Cơ chế hint rubric C-20:** xác minh `GUIDE_HINT_SHOWN` là tự động hay học sinh chủ động, trước khi đưa 5 vấn đề rubric vào vòng.
7. **KT-01:** tính khả thi của harness App-level (KT-06) — mô phỏng chuỗi HandEvent trong script verify hiện tại có làm được không, hay cần hạ tầng test mới.

---

## 7. Đánh giá điều kiện dừng (§3 điều lệ)

**Kết luận: CHƯA đủ điều kiện "HOÀN THIỆN (local)".**

Còn phát hiện mức **nghiêm trọng** làm được ở local: A1 (→ V31), KT-01 (→ V32), WF-05, WF-04, WF-11 (1.4), WF-15, WF-01 b.1, N-2. Còn nhiều phát hiện mức **nên sửa** có tác động rõ rệt và làm được ở local: A2, A3, KT-02, KT-04, KT-05, nhóm guard 2.1–2.10, rubric C-20. Checkpoint chuẩn hiện đạt (tsc 0, build 0, 66/66 script xanh, chunk < trần), nhưng điều kiện dừng đòi hỏi cả 2 nhóm trên phải hết — chưa hết.

### Việc "chờ người / máy / lab" — đưa vào biên bản, không đưa vào vòng local

- **Chờ merge/deploy (thuộc về người dùng, hội đồng không quyết):** N-1 — code Vòng 6–25 + GĐ1–GĐ5 chỉ ở local, web vẫn Batch 1 + Vòng 1–5; đóng PR #3/#4/#5 thừa + 1 PR merge; sau merge chạy checklist đo máy thật (GĐ4 §7).
- **Chờ đo máy thật / tay thật / lớp thật (sau merge):** toàn bộ bảng 17 mục "chưa đo" của Ứng dụng + V31 §9/§12 — độ trễ tay→vật, FPS, tracking ≥ 90%/75%, ngưỡng degrade, cổng 2 tay 40 ms/5 s, dấu Z / dấu `n_z` / dấu xoay `HAND_ROTATE_SIGN = −1`, tay trái, cảm giác zoom/cầm 2 tay/xoay/kéo rời/đặt cốc lên lưới, hiệu chuẩn tay 2 chung `s_ref`, β One Euro, cổng Web Worker, mini preview 96×72 trên màn 1366×768, modal đồng ý, toast "máy yếu", mỏi tay 45 phút, "80% học sinh xong không cần hỏi GV", tay có giúp học tốt hơn không. Đề xuất 1 buổi đo trên máy trường yếu nhất + 5–10 học sinh thật, trước mọi tuyên bố "đạt".
- **Chờ giáo viên / nhà trường / pháp chế:** duyệt INT-11 (giữ banner chờ duyệt; số bài SGK không ghi bộ sách; WF-13 dạy nội dung lớp 9 mà ghi lớp 8; thiếu cột năng lực; không có cơ chế duyệt trong app); duyệt chính sách camera bằng văn bản (không tự nhận tuân thủ Nghị định 13/2023 trước đó); quy trình xóa dữ liệu trang web khi đổi học sinh; kịch bản 2 phút đầu tiết + hướng dẫn ánh sáng/đặt máy/tư thế tay.
- **Chờ lab xác nhận (bảng 22 giả định):** SOC 12 Ω, R_A 0,01 Ω, R_V 10 MΩ, ngưỡng đèn sáng 2,5 V, GRD 180 g, trụ nhôm 66,25 g/24,54 cm³, cốc BKR 96 g vs đề 85 g, 10 asset Vòng 4, r_sys = +1, sai số đĩa = 0, công suất lửa 350 W, tốc độ đun +1,5 °C/0,45 s, tốc độ thoát hơi 0,4/0,02 ml/phút, ngưỡng vỡ 50 g/10 cm, khuấy 10 s, n = 1,50, D nước 1,00 g/ml, PSU 4 nấc, hằng số mapping tay, ĐCNN sim.
- **Backlog dài hạn (không phải vòng tay):** B1 mô hình quang học thấu kính nghiêng (WF-06 xoay 90° vẫn pass), B2 tách nhiệt kế khi bầu vượt miệng bình (chỉ khi giáo viên yêu cầu), B3 cử chỉ rót nước cho tay (WF-10 s2 không làm được hoàn toàn bằng tay).

---

## 8. Ghi chú cuối

- Hội đồng **KHÔNG quyết chuyện đẩy GitHub** (điều lệ §5). Mọi đề xuất merge/deploy trong báo cáo Ứng dụng được ghi nhận ở §7, thuộc về người dùng.
- Cập nhật doc trạng thái (backlog #15) làm chung một lần cùng vòng gần nhất, không tách vòng code riêng.
- Phiên tiếp theo (Phiên 02) rà lại từ đầu sau khi Vòng 31 triển khai xong và kiểm định đầy đủ (tsc 0, build 0, toàn bộ script xanh, chunk < trần), theo điều lệ §2 bước 4.

— AI Điều hành, Hội đồng AI OpenLab 3D, Phiên 01, 2026-11-27
