# Kế hoạch tăng tốc song song — OpenLab 3D

**Ngày:** 2026-11-28 · **Trạng thái:** kế hoạch (chưa triển khai) · **Nguồn giao việc:** chỉ đạo của user 28/11 ~07:38 — huy động đội ngũ chia việc, song song được thì song song, cần tập trung thì tập trung, tối đa hiệu suất, hoàn thành dự án sớm.
**Bản sao làm việc duy nhất:** `~/workspace/openlab-3d-v250-run`. Không chạm `~/workspace/openlab-3d`, không chạy git/npm ở bản tải về.

## §0. Tóm tắt 1 trang

| Làn | Việc | Cách làm | Trạng thái 28/11 ~07:45 |
|---|---|---|---|
| Làn 1 — Triển khai | V45 → V46 → V42 → V48 → V49 | TUẦN TỰ, 1 agent triển khai + parent kiểm chứng độc lập mỗi vòng | V45 đang chạy (từ 07:14) |
| Làn 2 — Thiết kế | 3 thiết kế: xoay khung nhìn (V49), WF-11 (3 vòng), WF-04 b.1 photogate | SONG SONG, mỗi worker 1 file | XONG cả 3 (2.260 dòng) |
| Làn 3 — Kiểm chứng + Hội đồng | Battery + i18n + Hội đồng Phiên 15 | Tuần tự theo từng vòng, hội đồng họp sau mỗi cụm vòng | Phiên 15 chưa mở |
| Làn 4 — Deploy | Đẩy Vòng 6–45 lên GitHub + Vercel | 4 đợt, theo runbook, GATE 0 kiểm tra trước | Runbook xong (433 dòng); GATE 0 đã xác minh: rebase xong từ 27/11 |

**Mốc hoàn thành (user chốt 28/11 ~07:51):** làm hết toàn bộ hàng đợi rồi mới xong — V45→V46→V42→V48→V49→WF-11 (3 vòng)→WF-01 b.1→KT-04+KT-05→rubric C-20→nhóm guard→S-9/S-10→N-5b→cử chỉ kệ #19→mô hình nhiệt #20 + photogate P1–P3 + chế độ con trỏ-tay→DOM + đẩy hết lên web, đóng PR #3–#5. Không còn giai đoạn 2.

## §1. Làn 1 — Triển khai tuần tự (KHÔNG song song được)

Thứ tự đã chốt (Phiên 14): **V45 → V46 → V42 → V48 → V49**.

| Vòng | Nội dung | Điều kiện vào |
|---|---|---|
| V45 | Toast xoay A3 + KT-12-S-1 (toast đủ 3 phần: sự thật + vì sao + làm gì tiếp theo, ghi rõ "xoay VẬT"; reset chống spam ở rotate-end và khi rotate bị xóa) | Đang chạy từ 07:14, 28/11 |
| V46 | Tay T1: full-frame bàn + kệ, cam ngay khi chụm (phân biệt chụm-trượt/cầm-được), phản hồi mép khung/ra khỏi khung. KHÔNG gồm "khu vực điều khiển" (cần chế độ con trỏ-tay→DOM riêng) | V45 chốt kiểm chứng |
| V42 | WF-05 bước 2 | Thiết kế đã có: `INTL_VONG42_WF05_STEP2_DESIGN.md`, 678 dòng; dùng bảng địa chỉ App.tsx trừ 10 (:1264/:1283/:1590/:2333/:5399) |
| V48 | Zoom 2 tay | Cần số đo trung vị inference trên máy user trước (HUD `?perf=1`) — đo song song trong lúc triển khai V42 |
| V49 | Xoay khung nhìn 2 tay | Thiết kế đã có: `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md`, 671 dòng (§2) |

### Vì sao làn này KHÔNG song song được

1. **Cùng sửa `App.tsx`.** Mọi vòng tay/guard đều chạm `App.tsx`. Quy tắc rút ra từ V44 §9: mọi sửa trước `:2784` phải net 0 dòng, nếu không địa chỉ chuẩn dời (commit-slot `:2709`, reconcile if `:1733`) và script V34/V43 fail dây chuyền. 2 agent sửa cùng file cùng lúc = xung đột chắc chắn.
2. **Cùng trạng thái tay.** V45 (rotate), V46 (clamp + màu cam), V48 (zoom), V49 (xoay khung nhìn) đều chạm `HandSessionState` và cùng một máy trạng thái cử chỉ 2 tay. 3 cử chỉ 2 tay (twist / zoom / viewport-rotate) dùng chung cổng mở-không-cầm — thiết kế V49 đã phải viết bảng quyết định 9 hàng để phân xử. Chia 2 người làm 2 cử chỉ cùng lúc là tự tạo xung đột.
3. **Cùng guard + script khóa.** Mỗi vòng thêm script `verify-vong*.ts` mới và cập nhật check khóa ở script vòng trước (KT-08-S-1). Làm song song thì 2 vòng cùng sửa 1 script cũ.
4. **Kiểm chứng là nút cổ chai thật.** Mỗi vòng chỉ "xong" khi parent chạy lại battery độc lập (hiện 79/79 script, chunk 1.003.475 B, ngưỡng báo động 1.030.000 B) + tsc/build + i18n 260/0/1. Chạy 2 vòng song song không làm battery chạy nhanh hơn.

**Cách tăng tốc làn này (thay vì song song):** (a) thiết kế viết trước, triển khai không chờ (V42, V49 đã có thiết kế); (b) đo `?perf=1` song song trong lúc triển khai V42 để V48 vào thẳng; (c) không họp hội đồng sau từng vòng nhỏ — gom quyết định vào Phiên 15 sau cụm V45–V46.

## §2. Làn 2 — Thiết kế song song (ĐÃ XONG, 28/11 ~07:40–07:45)

3 worker chạy song song, mỗi worker chỉ viết 1 file mới, không sửa file cũ/code/script. Tổng **2.260 dòng** trong ~5 phút wall-clock (làm tuần tự ước tính gấp 3 lần).

### 2.1. Thiết kế xoay khung nhìn 2 tay (cho V49) — 671 dòng

File: `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md`

- Phân biệt rõ xoay VẬT (twist 2 tay chụm, `HAND_ROTATE_SIGN = -1` chỉ là ước lượng, đã có code) vs xoay KHUNG NHÌN (quay camera quanh bàn, chưa có code — grep `rotateViewport` = 0 trúng). User test tay thật 28/11 đã nhầm 2 khái niệm này.
- Cử chỉ theo quyết định user 28/11: hiệu vi phân độ sâu `P = d_phải − d_trái`, khử common-mode khi 2 tay cùng tiến/lùi; ngưỡng vào 0,12 / ra 0,06 (hysteresis 2:1), xác nhận 200 ms, tốc độ tỉ lệ độ lệch tay tối đa 60°/s, tự dừng ≤ ~150 ms.
- Toán camera tái dùng `rotateCameraOffset` + vòng camera-goal damp λ=10: quay yaw quanh tâm bàn, giữ khoảng cách/độ cao, kẹp ±120°/phiên; bảng quyết định 9 hàng phân xử twist/zoom/viewport-rotate; chống say (chỉ yaw, không pitch/dolly/quán tính/snap-back); 10 trường hợp biên; 30 assert + mục đo M5; 5 câu hỏi mở Q1–Q5 cho Phiên 15.
- **Nạp vào:** V49 (Làn 1), ngay sau V48.

### 2.2. Thiết kế WF-11 (3 vòng) — 637 dòng

File: `docs/implementation/THIET_KE_WF11_3_VONG.md`

- Trạng thái: bước 1 guard stack V13 (Option A: lưới) + snap `on-gauze` V14; A1/V31 đã sửa verdict lưới ở tầng logic nên bước 1 làm được bằng tay khi đồ đã ở trên bàn; bước 2 guard mỏng (không kiểm lại stack); bước 3 còn 2 điểm mở (preset `boiling` chưa audit tới cùng, ngưỡng 18 s không khớp thời gian đun thật ~22,5 s); mâu thuẫn số nhiệt lớn nhất: 350 W (guard) vs 250 W (toast App.tsx:4188) vs ~1,395 W hiệu dụng suy ra từ vòng đun — giả định #11/#12 mức Cao.
- 3 vòng (số V chính thức do hội đồng gán): WF11-1 thống nhất số nhiệt + khóa pass-giả s2/s3 (~38–42 assert, khuyến nghị phương án B: giữ tốc độ đun, sửa nhãn + công khai "đun nhanh hơn thực tế"); WF11-2 tay đặt bình lên lưới trên nền V46 (~28–32 assert, không đổi ngưỡng snap 5 cm); WF11-3 trọn vẹn bằng tay (N-5b châm lửa chụm-giữ 500 ms + bấm đồng hồ bằng tay + detector HEATER_NO_PROTECTION, ~28–32 assert).
- Thứ tự WF11-1 → WF11-2 → WF11-3 (WF11-1 khóa số mà 2 vòng sau assert theo; WF11-2 bắt buộc chờ V46; WF11-3 chờ thêm quyết định tay→DOM).
- **Nạp vào:** sau V46 (WF11-2) và sau quyết định tay→DOM (WF11-3). Thuộc phạm vi hoàn thành (không còn giai đoạn 2 — user chốt 28/11 ~07:51).
- **Lưu ý quá trình:** worker đầu tiên được giao file này kết thúc nhưng câu trả lời bị bộ lọc an toàn loại bỏ và lúc kiểm tra chưa có file; file hiện có trên đĩa (637 dòng) được giao trong đợt hoàn thành sau đó, nội dung theo đúng tóm tắt bàn giao. Người triển khai tính lại P hiệu dụng từ vòng đun thật thay vì copy số trong thiết kế; địa chỉ dòng là ảnh chụp 28/11, grep lại trước khi sửa.

### 2.3. Thiết kế bổ sung WF-04 b.1 (photogate) — 519 dòng

File: `docs/implementation/THIET_KE_WF04_B1_PHOTOGATE.md`

- Vấn đề: b.1 không pass được vì catalog (52 asset) không có máng (`TRK`/`RAL`) hay cổng quang (`PHO`/`GAT`), không có event beam-break hay mô hình lăn; timer duy nhất là đồng hồ STW tick 0,45 s; guard b.1 (`ExperimentWorkflows.ts:397`) fail trung thực 100% với 1 lý do s1a — hệ quả chấm điểm: bỏ qua = 0 điểm, thử rồi fail = 28,33 điểm, trần WF-04 chỉ 66,67 điểm.
- Thiết kế dài hạn: 3 asset mới (máng `TRK-0001` dài 1,00 m + 2 cổng `PHO-0001/0002` kẹp khấc A/B cách nhau 0,50 m), beam-break theo mép trước bi, timer sim riêng 1 ms tách khỏi vòng tick 0,45 s, mô hình lăn không trượt (hệ số 5/7, góc ~8° — ghi giả định), guard mới 6 kiểm tra b.1 (G1–G6) + b.2/b.3 lấy Δt từ beam-break, chống bịa số theo C-09. Sau bổ sung b.1 chấm như bước thường, WF-04 đạt trần 100 điểm; rubric C-20 không đổi số nào nên không cần duyệt lại số.
- Triển khai: vòng riêng 3 vòng con (P1 thiết bị+timer+beam-break → P2 guard+GUM+i18n → P3 kiểm định), SAU vòng C-20, không nằm trong C-20.
- Dự phòng theo quyết định user 28/11 ~07:28 ("bổ sung cho đầy đủ"): nếu không làm dài hạn, chọn "thử rồi fail = 28,33" (lỗi thuộc về app, đúng ý sàn 50%, chỉ sửa 1 chuỗi hướng dẫn, giữ đúng 1 lý do s1a) kèm cảnh báo gaming.
- **Nạp vào:** sau vòng C-20 (photogate P1–P3 thuộc phạm vi hoàn thành — không còn giai đoạn 2). Trong vòng C-20, WF-04 b.1 dùng phương án dự phòng 28,33 (§4) theo quyết định user 28/11 ~07:28.

## §3. Làn 3 — Kiểm chứng + Hội đồng Phiên 15

- **Kiểm chứng mỗi vòng (không rút ngắn):** script vòng mới chạy lại + battery toàn bộ (hiện 79/79 script, 0 fail) + tsc 0 + build 0 + chunk < 1.030.000 B + i18n 260/0/1 + parent chạy lại độc lập. Battery là việc chạy máy, không song song được với triển khai cùng vòng (cùng sửa file).
- **Hội đồng Phiên 15 (chưa mở):** quyết sau cụm V45–V46, gồm: số V chính thức cho 3 vòng WF-11; WF-04 b.1 — photogate dài hạn (sau C-20) + phương án dự phòng 28,33 trong vòng C-20; Q1–Q5 của thiết kế xoay khung nhìn; S-17 (theo quyết định user 28/11 ~07:28). Mốc hoàn thành đã do user chốt (28/11 ~07:51: làm hết toàn bộ hàng đợi), không cần Phiên 15 xác nhận lại.
- **Phụ thuộc:** Làn 3 nhận đầu vào từ Làn 1 (vòng đã triển khai) và Làn 2 (thiết kế để hội đồng xếp số vòng). Làn 3 là cổng ra duy nhất sang Làn 4: chỉ vòng đã chốt kiểm chứng mới được đẩy.

## §4. Làn 4 — Deploy (runbook đã xong, 433 dòng)

File: `docs/implementation/RUNBOOK_DAY_VONG6_45_LEN_GITHUB.md`

### Phát hiện quan trọng (đã kiểm chứng lại bằng GitHub CLI đọc, 28/11 ~07:45)

- **PR #7 "Vòng 2–5 (rebase)" đã merged: true, merge lúc 2026-11-27T02:10:43Z, head `feature/vong5-rebased-on-main @ 47d487e9`.**
- **PR #6 đã closed, không merge (cập nhật 2026-11-27T02:11:27Z).** PR #3, #4, #5 vẫn open.
- Nghĩa là: **việc rebase PR #6 đã xong từ 27/11** — khung "PR #6 đang dirty, 1 xung đột WF-08" trong trí nhớ cũ đã hết hiệu lực. Runbook đặt GATE 0 kiểm tra lại trước khi làm: nếu đúng như trên thì **bỏ qua §1 (rebase), đi thẳng sang đẩy Vòng 6–45**; §1 vẫn giữ đầy đủ quy trình rebase + cách sửa xung đột WF-08 (`getGravityMps2()` đúng, `9.8` cứng sai) làm phương án dự phòng.

### 4 đợt đẩy (theo runbook)

| Đợt | Nội dung | Điều kiện mở |
|---|---|---|
| A | Vòng 6–16 | GATE 0 xác nhận PR #7 đã merge (đã xác minh 28/11) |
| B | Vòng 17–30 | Đợt A merge xanh; làm rõ trước: V27/V28/V30 không có file INTL riêng |
| C | Vòng 31–44 | Đợt B merge xanh; V42 chỉ có file thiết kế — đợt C chỉ đẩy doc, ghi rõ chưa có code |
| D | Vòng 45 | V45 chốt kiểm chứng xong |

Mỗi đợt: nhánh mới → chép chọn lọc từ bản sao → tsc/build/verify/battery → PR → Vercel Preview → merge. Sau đó đóng PR #3, #4, #5 (đã gộp trong PR #7). Kiểm tra cuối: main đủ Batch 1 + Vòng 1–45, mở https://openlab-3d.vercel.app/ thử tính năng tay.

**Quyền + cấm:** user chỉ bấm "Luôn cho phép" 1 lần duy nhất trên thẻ GitHub ở lần ghi đầu tiên, và KHÔNG cần làm lại 3 bước sửa xung đột trên web. Tuyệt đối không đẩy 3 file cấm (`openlab3d-scorm-2.5.0.zip`, `WF0708_NEW_BLOCK.ts.txt`, `public/hand-tracking/`) — chặn qua `.gitignore` + kiểm tra `git status` mỗi đợt. Rollback: revert bằng PR, không sửa thẳng `main`, không merge đợt sau khi đợt trước chưa xanh.

## §5. Thứ tự và phụ thuộc giữa các làn

```
Làn 2 (thiết kế, song song) ──► Làn 1 (triển khai tuần tự) ──► Làn 3 (kiểm chứng + Phiên 15) ──► Làn 4 (deploy 4 đợt)
   V49 design ────────────────► V49 (sau V48)                    │                       │
   WF-11 design ──────────────► WF-11 (sau V46, trong phạm vi hoàn thành)      │                       │
   Photogate ─────────────────► sau vòng C-20 (trong phạm vi hoàn thành)      │                       │
   Runbook ─────────────────────────────────────────────────────► Làn 4 (GATE 0 đã xong) │
   Đo ?perf=1 (user) ─────────► V48 (song song với triển khai V42)                       │
```

- Làn 2 không chặn Làn 1: V45/V46/V42 triển khai được ngay vì thiết kế của chúng đã có từ trước; Làn 2 chỉ nạp thiết kế cho các vòng sau (V49, WF-11, photogate).
- Làn 4 không chờ Làn 1 xong hết: đợt A (V6–16) đẩy được ngay sau GATE 0, song song với triển khai V46/V42; đợt D chờ V45.
- Nút cổ chai duy nhất không song song hóa được: kiểm chứng độc lập của parent sau mỗi vòng (Làn 3) — đây là việc chạy máy + đọc kết quả, làm ẩu là mất khóa.

## §6. Mốc hoàn thành (user đã chốt 28/11 ~07:51)

**Mốc "HOÀN THIỆN": làm hết toàn bộ hàng đợi rồi mới xong — không còn giai đoạn 2, không còn mốc sớm.**

1. Làn 1: V45 → V46 → V42 → V48 → V49 (cụm tay xong, tay thật đã đo M1–M6).
2. WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 → rubric C-20 (WF-04 b.1 dùng phương án dự phòng 28,33 trong vòng C-20, ghi rõ lý do vào doc) → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20.
3. Photogate P1–P3 (WF-04 b.1 làm được thật, sau vòng C-20) + chế độ con trỏ-tay→DOM ("khu vực điều khiển").
4. Làn 4: đẩy hết các vòng lên web theo runbook (4 đợt V6–45 + các vòng sau), đóng PR #3–#5, Vercel tự deploy.
5. Điều kiện dừng §3 ghi "HOÀN THIỆN" khi toàn bộ hàng đợi trên đã chốt kiểm chứng và lên web.

## §7. Checklist việc tiếp theo

- [ ] V45 triển khai xong → parent kiểm chứng độc lập (script + battery + tsc/build + chunk + i18n).
- [ ] Mở Hội đồng Phiên 15 (sau V45–V46): gán số V cho WF-11, chốt WF-04 b.1 (photogate sau C-20 + dự phòng 28,33 trong C-20), trả lời Q1–Q5 xoay khung nhìn. Mốc hoàn thành đã do user chốt (làm hết toàn bộ hàng đợi), không cần chốt lại.
- [ ] User đọc số trung vị inference trên HUD `?perf=1` (cần cho V48) — làm trong lúc triển khai V42.
- [ ] Bắt đầu V46 ngay sau khi V45 chốt (không chờ Phiên 15 xong hết).
- [ ] Làn 4 đợt A (V6–16): kiểm tra lại GATE 0 (PR #7 merged) rồi đẩy — làm được song song với V46.
- [ ] Trước đợt B: làm rõ V27/V28/V30 (không có file INTL riêng).
- [ ] User bấm "Luôn cho phép" 1 lần trên thẻ GitHub ở lần ghi đầu tiên của đợt A.
- [ ] Đợt D (V45) chỉ mở khi V45 chốt kiểm chứng; đóng PR #3–#5 sau khi đợt D merge.
- [ ] Kiểm tra cuối trên https://openlab-3d.vercel.app/ (camera, chụm, zoom, xoay khung nhìn) rồi mới tuyên bố mốc HOÀN THIỆN đạt.
