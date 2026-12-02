# Ma trận WF×tay — workflow nào làm được bằng tay, tới đâu (S-9)

**Ngày:** 2026-11-27 · **Vòng tạo:** V37 (vòng doc, quyết định Hội đồng Phiên 07 §3 mục 17) · **Trạng thái:** ma trận độc lập đầu tiên (trước đây chỉ có trong biên bản hội đồng, không có file riêng) · **Phạm vi:** tầng logic (local, chưa lên web) — mọi đáp án "làm được" đều cần kiểm lại bằng tay thật sau merge (bảng "chưa đo" 46 mục) · **Không chốt** tài liệu giáo viên (S-10) cho tới sau buổi đo D-23–D-28.

## Cách đọc

- **Tay (tầng logic):** đáp án theo code + test thuần, chưa có đo tay thật. "Chưa rà" = chưa từng rà từng bước bằng tay, không phải "không làm được".
- **Chuột:** đáp án theo thiết kế workflow (chuột là đường mặc định của app).
- **Bước mở bài (lấy đồ từ kệ):** mọi workflow đều có bước này (đồ gợi ý nằm trên kệ khi mở bài). Sau V33 đáp án là **"không làm được bằng tay — cần chuột"** (trước V33 đáp án là "cầm nhầm — sai"). Khi cử chỉ lấy đồ từ kệ (backlog #19) xong thì cột này mới đổi đáp án.
- WF-04 cần **3 dòng (một dòng mỗi bước)** thay vì 1 dòng mỗi workflow, vì b.1 đã có đáp án cuối ở tầng logic ("không làm được") trong khi b.2/b.3 chỉ là "chưa rà".

## 1. Ma trận

| Workflow | Bước | Tay (tầng logic) | Chuột | Bước mở bài (lấy đồ từ kệ) | Bằng chứng / ghi chú |
|---|---|---|---|---|---|
| WF-04 | b.1 Máng/cổng (chưa có) | **Không làm được** | **Không làm được** | Không làm được bằng tay — cần chuột | Bước không làm được trong app (thiếu máng/cổng, V34 phương án (a)). Đây là đáp án mới, khác mọi workflow khác: cột tay và cột chuột cùng ghi "không làm được", lý do là thiếu thiết bị chứ không phải thiếu cử chỉ. |
| WF-04 | b.2 Chuẩn bị đồng hồ | Chưa rà | Làm được | Không làm được bằng tay — cần chuột | Đặt đồng hồ lên bàn bằng tay thì được như mọi vật, nhưng bấm Bắt đầu/Dừng/Đặt lại trên đồng hồ là nút bấm — tay chưa có đường nào tới nút vật (tương tự N-5b). |
| WF-04 | b.3 Thả bi + bấm giờ | Chưa rà | Làm được | Không làm được bằng tay — cần chuột | Bấm giờ bằng tay (đặt bi lên bàn, tự quy ước mốc rồi bấm Bắt đầu/Dừng) — chưa rà; bấm nút trên đồng hồ chưa có đường tay (như b.2). Không có máng/vạch đích nên không có thao tác 'thả bi tới đích'. |
| WF-11 | s1 Đun nóng (kéo nhiệt kế, đặt cốc, verdict lưới) | **Làm được khi dụng cụ đã ở trên bàn, đèn đã châm** | Làm được | Không làm được bằng tay — cần chuột | Verdict lưới V31; A2/V33 khóa kệ→bàn (73 check); V36 chốt slot `'bench'` từ tick rơi đầu tiên. Châm lửa đèn cồn (N-5b) vẫn cần chuột. |
| WF-07 | Xoay bản bán trụ / đọc góc (toàn workflow) | Đã rà ở tầng logic, **chưa chốt** | Làm được | Không làm được bằng tay — cần chuột | Yaw ổn định, guard đọc góc mới, SLB/PRM không phải vật con `inside-vessel` nên A3 không chặn WF-07. Chưa chốt tới sau buổi đo D-23–D-28 (xoay chưa kiểm cảm giác). |
| WF-01 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | — |
| WF-02 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | — |
| WF-03 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | — |
| WF-05 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | Bước 2 đã chấm được bằng solver (V42 — guard b.2/b.3/b.4 theo trạng thái đã reconcile); học sinh phải tự biết chọn công tắc mới thấy nút quick-action (UD-07-S-5). |
| WF-06 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | — |
| WF-08 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | Workflow pilot (có card hướng dẫn + nút "Xem điểm"). |
| WF-09 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | — |
| WF-10 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | — |
| WF-12 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | Workflow pilot (có card hướng dẫn + nút "Xem điểm"). |
| WF-13 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | — |
| WF-14 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | — |
| WF-15 | (toàn workflow) | Chưa rà từng bước bằng tay | Làm được (theo thiết kế — chưa rà lại trong ma trận này) | Không làm được bằng tay — cần chuột | V38 đã sửa xong (local, chưa lên web): b.1 và b.3 cùng gọi CH₃COOH 0,1 M (pH 2,90). |

**Đếm:** 14/15 workflow chưa rà xong toàn bộ (WF-11 mới xong bước s1).

## 2. Hai đáp án V36 đổi (ghi vào ma trận ở V37 — UD-07-S-4)

### (a) Buông → chụm lại < 300 ms (KT-02, V36)

- **Trước V36:** có thể dock/đổi slot oan trong lúc đang cầm (vòng rơi "ma").
- **Nay:** **vật ở yên trong tay, 0 commit-position/dock/commit-slot sau lúc cầm lại** (script V36 77 PASSED, §1).
- **Giới hạn kèm theo — UD-07-S-1 (mới, ghi rõ ở đây, không chỉ ghi "làm được"):** cầm lại còn bị chặn bởi **bán kính 20 cm** quanh vật đang rơi (`handSession.ts:304` `bestD = 0.2`). Buông từ cao rồi chụm lại trong 300 ms mà vật đã rơi ngoài 20 cm → **không cầm lại được, vật rơi tiếp, không toast giải thích**. Tính: buông từ trạng thái đứng yên, sau 300 ms vật rơi ≈ 0,5 × 9,81 × 0,3² ≈ 0,44 m theo chiều dọc; với hệ số nén cao ×0,5 thì khoảng cách hiệu dụng ≈ 0,22 m > 0,2 m. Trong tiết học thường buông sát mặt bàn (vật đáp trong ~100 ms rồi session kết thúc, cầm lại sau đó là grab thường) nên trường hợp này là biên — nhưng buông từ cao là thao tác bình thường của học sinh nên không coi là "không xảy ra". Phần code (mở rộng bán kính / toast khi chụm trượt) để vòng code sau chạm nhánh `grab`/cầm lại quyết; tài liệu giáo viên ghi giới hạn này trước (xem `HUONG_DAN_GIAO_VIEN_TAY.md`).
- **Lưu ý phân biệt (UD-07-G-2):** trước lúc cầm lại thành công, vật đã rơi một đoạn ngắn thật theo trọng lực — đó là vật lý đúng, không phải nhảy. Học sinh thấy vật "tụt xuống một chút rồi dừng" là hành vi đúng.

### (b) Vật slot kệ buông xuống bàn (S-4, V36)

- **Trước V36:** trượt về phía kệ ~200–300 ms trong lúc rơi (glitch S-4).
- **Nay:** **không trượt về phía kệ trong lúc rơi, slot `'bench'` từ tick đầu** (`commit-slot` ngay tick rơi đầu tiên, chỉ 1 lần; script V36 §4, 16 check).

## 3. Chưa chốt / chờ đo

- Không chốt S-10 (tài liệu giáo viên) cho tới sau buổi đo D-23–D-28.
- D-41 (buông → chụm lại < 300 ms trên tay thật, gồm trường hợp biên buông từ cao — ghi tỉ lệ trượt trong 10 lần thử) và D-42 (buông 2 vật, cầm lại 1) chưa đo; D-31 mở rộng tiêu chí (không trượt về kệ trong lúc rơi + không nhấp nháy vị trí/tỉ lệ).
- Ma trận này chỉ rà ở tầng logic; đáp án "làm được" có thể đổi sau khi đo tay thật.

## 4. Bảng chủ "chưa đo" duy nhất (lập ở V39 — Phiên 09 §3 mục L)

Từ V39 trở đi, bảng này là **file chủ duy nhất** cho bảng "chưa đo" — các phiên sau cập nhật trạng thái ở đây, không cộng dồn bằng trí nhớ biên bản. Hiện tại: **46/46 "chưa đo"** (42 chốt Phiên 07 + D-43 + D-44 + D-45 + D-46, đã được parent xác nhận — D-45 thêm ở V41, Phiên 11 §7.2; D-46 thêm ở V43, Phiên 12 §7.2). D-35–D-37 là mục chờ **lab xác nhận** (không phải đo tay thật) nhưng vẫn đếm trong bảng theo quy ước các phiên trước.

**Kế hoạch đo đợt đầu sau merge (V44 E6):** nhóm mắt-browser (D-34, D-43, D-44, D-38, D-39, D-40) + D-33 + D-45. D-32 chờ WF-04 vào pilot (sau vòng rubric C-20).

Lưu ý về D-23–D-28: 6 hành vi xoay sau V32 là chắc chắn theo tập (doc V32 §7 + Phiên 03:129/:228); cách gán từng hành vi vào từng số D-23..D-28 không khôi phục được chắc chắn từ hồ sơ (chỉ D-25 đã xác nhận là dấu chiều xoay — Phiên 03:171). Bảng dưới gán theo thứ tự doc V32 §7, điều chỉnh để D-25 là dấu xoay; nếu buổi đo phát hiện gán sai số, sửa bảng này (không đổi số D).

| # | Mục cần đo / xác nhận | Cần làm gì | Trạng thái |
|---|---|---|---|
| D-1 | Độ trễ tay→vật < 150 ms (GPU) / < 250 ms (CPU) | Đo đầu-cuối bằng HUD trên máy trường (GĐ4 §7) | Chưa đo |
| D-2 | Tracking ≥ 90% ánh sáng tốt / ≥ 75% ánh sáng lớp thường; false grab/release < 5% / 20 lần thử | Đo trong lớp thật, nhiều cỡ tay, tay trái | Chưa đo |
| D-3 | Inference ≥ 25 fps, render ≥ 30 fps trên máy trường | Đo + ghi tên máy/CPU/GPU/RAM (GĐ4 §7) | Chưa đo |
| D-4 | Ngưỡng degrade 50/100/150 ms, nấc cuối 240×180 + 15 Hz "máy rất yếu vẫn dùng được"; toast "máy yếu" | Kích hoạt nấc cuối trên máy yếu thật, xem tay còn dùng được không | Chưa đo |
| D-5 | Cổng 2 tay: median GPU < 40 ms trong 5 s | Đếm % máy trường qua/không qua cổng | Chưa đo |
| D-6 | Tay ảo gọn đẹp, đủ đốt ngón, màu cam/xanh đọc được, damp λ=20 mượt | Nhìn trên màn laptop thật, nhiều cỡ tay | Chưa đo |
| D-7 | Tách trục: tay lên = vật lên, tay lại gần = vật lại gần, không cross-talk (dấu Z) | Tay thật: nâng 20 cm, kéo về 20 cm, đo trôi chéo | Chưa đo |
| D-8 | Hiệu chuẩn 0,5 s dễ làm; Z sau hiệu chuẩn chính xác hơn | Học sinh thật (đặc biệt lớp 6, tay nhỏ) hiệu chuẩn | Chưa đo |
| D-9 | Tay trái/phải đúng sau mirror; `mirrorHandedness` = identity đúng | Giơ tay trái/phải thật, xem avatar | Chưa đo |
| D-10 | Dấu chiều xoay `HAND_ROTATE_SIGN = -1` đúng | Vặn 2 tay theo chiều kim đồng hồ, xem vật xoay cùng chiều không | Chưa đo |
| D-11 | Cảm giác zoom ±3%/khung, tâm đúng vật chọn/điểm giữa; cầm 2 tay chậm ½, neo giữ | Tay thật, cả thứ tự cầm đảo nhau | Chưa đo |
| D-12 | Ngưỡng kéo rời 3 cm / gắn lại 1 cm không nhạy quá/lì quá, không nhấp nháy khi tay run | Kéo nhiệt kế/giấy pH bằng tay thật | Chưa đo |
| D-13 | HUD `?perf=1` đủ 5 số để chẩn đoán máy yếu | Mở HUD trên máy trường, đọc số | Chưa đo |
| D-14 | "80% học sinh hoàn thành không cần hỏi giáo viên" | Thử nghiệm lớp thật | Chưa đo |
| D-15 | One Euro β = 0 là đủ mượt; β > 0 sẽ tốt hơn | Đo nhiễu theo trục trên tay thật rồi mới tune | Chưa đo |
| D-16 | Web Worker inference sẽ cứu máy yếu (nếu xây) | Chỉ xây sau khi HUD chứng minh cả 3 điều kiện cùng xấu | Chưa đo |
| D-17 | Học sinh học tốt hơn nhờ tay (hứng thú, trực giác không gian) | So sánh lớp tay vs lớp chuột trên cùng workflow + rubric C-20 | Chưa đo |
| D-18 | Cảm giác đặt cốc lên lưới bằng tay (snap 5 cm vừa tay, cốc "dính" đúng tâm lưới) | Tay thật, WF-11 trên UI thật | Chưa đo |
| D-19 | `place` (nắm tay đặt nhẹ) vs `release` (buông giữ quán tính) lên lưới — cảm giác khác nhau ra sao | Tay thật, so sánh 2 đường thả | Chưa đo |
| D-20 | Snap nhảy lên 0,093 m khi buông thấp hơn mặt lưới (không giật) | Tay thật, buông dưới mặt lưới | Chưa đo |
| D-21 | WF-11 trọn vẹn bằng tay trên UI thật (từ mở bài tới đo xong, không chuột — tính N-5 kệ + châm lửa) | Tay thật, cả tiết WF-11 | Chưa đo |
| D-22 | Vật đáp cạnh đèn + modal Socrates HEATER_NO_PROTECTION khi thả lệch (học sinh hiểu, không hoảng) | Tay thật, thả lệch cố ý | Chưa đo |
| D-23 | Vừa xoay vừa di chuyển tay — yaw có giật/lệch không, góc có trôi không | Tay thật, vừa xoay vừa di chuyển | Chưa đo |
| D-24 | Góc cuối sau khi buông có khớp góc tay dừng không | Tay thật, xoay rồi buông, so góc cuối | Chưa đo |
| D-25 | Dấu chiều xoay (`HAND_ROTATE_SIGN = -1`): vặn theo chiều kim đồng hồ thì vật xoay cùng chiều hay ngược | Tay thật, vặn theo chiều kim đồng hồ | Chưa đo |
| D-26 | SLB xoay + guard WF-07 trên UI thật: xoay tới 45° ± 2° bằng tay, guard pass, tia khúc xạ hiển thị đúng | Tay thật, xoay tới 45° ± 2° | Chưa đo |
| D-27 | Xoay vật đang cầm 2 tay (tay 1 cầm, tay 2 chụm xoay) — vị trí vật có theo tay 1 trong lúc xoay không | Tay thật, cầm 2 tay rồi xoay | Chưa đo |
| D-28 | Chuyển zoom ↔ xoay (2 tay xòe rồi chụm lại) — đích xoay có đúng vật đang nhìn không | Tay thật, chuyển zoom → xoay | Chưa đo |
| D-29 | Pinch gần kệ (tay báo trung thực "Tay chưa chạm thiết bị nào", không cầm nhầm đồ trên kệ) | Tay thật, chụm gần kệ | Chưa đo |
| D-30 | Vật bị đưa lên kệ giữa lúc cầm (không dock/đổi slot oan) | Tay thật, cầm vật rồi đưa lên kệ | Chưa đo |
| D-31 | Thứ tự commit-slot → commit-position không nhấp nháy (mở rộng: không trượt về phía kệ trong lúc rơi + không nhấp nháy vị trí/tỉ lệ) | Tay thật, buông vật có slot kệ | Chưa đo |
| D-32 | Cảnh báo s3f trên UI thật (10 học sinh đọc s3f → ≥ 8 em nói được "nên đo lại" và cách đo lại) | Lớp thật, đọc s3f WF-04 | Chưa đo |
| D-33 | b.1 WF-04 trên UI thật (10 học sinh mở WF-04 → ≥ 9 em sang bước 2 trong 30 giây đầu mà không hỏi giáo viên) | Lớp thật, mở WF-04 | Chưa đo |
| D-34 | Công thức b.2 render KaTeX (hiển thị đúng dạng toán, không còn nguyên mã) | Browser thật sau merge, cả 2 ngôn ngữ | Chưa đo |
| D-35 | Lab xác nhận STW leastCount 0,01 s | Lab xác nhận | Chưa đo |
| D-36 | Lab xác nhận SPH Ø20 mm | Lab xác nhận | Chưa đo |
| D-37 | Lab xác nhận s = 0,50 m theo SGK KHTN 7 Bài 9 | Lab xác nhận | Chưa đo |
| D-38 | Nút quick-action "Đóng khóa K" trên UI thật (10 học sinh → ≥ 8 em tìm thấy và bấm được trong 30 giây mà không hỏi giáo viên) | UI thật sau merge | Chưa đo |
| D-39 | Guard WF-05 b.1–b.4 trên UI thật | UI thật sau merge | Chưa đo |
| D-40 | Model công tắc có nhận ra không (trên UI thật) | UI thật sau merge | Chưa đo |
| D-41 | Buông → chụm lại < 300 ms trên tay thật — vật ở yên trong tay, không nhảy về bàn/kệ, không dock/đổi slot oan; gồm trường hợp biên buông từ cao (vật rơi > 40 cm) — ghi tỉ lệ trượt trong 10 lần thử | Tay thật, buông rồi chụm lại ngay + buông từ cao | Chưa đo |
| D-42 | Buông 2 vật, cầm lại 1 trên tay thật — vật còn lại đáp bình thường; vật cầm lại không bị kéo theo vật đang rơi | Tay thật, buông 2 vật | Chưa đo |
| D-43 | Kiểm bằng mắt render KaTeX trong card hướng dẫn trên browser thật sau merge (vd. WF-12 instruction b.1, reason s2f/s3f — hiển thị đúng dạng toán, không còn nguyên mã, ở cả 2 ngôn ngữ) | Browser thật sau merge | Chưa đo |
| D-44 | Nút chọn mẫu "Axit CH₃COOH 0,1 M (pH 2,90)" trên UI thật — học sinh bấm nút có thấy nhãn đúng không, log có ghi đúng tên mẫu không, guard b.1 có pass đúng lúc không | UI thật sau merge | Chưa đo |
| D-45 | Đồng ý camera trên trình duyệt thật — mở modal đồng ý, tick checkbox phụ huynh thì nút Đồng ý mở khóa; tắt camera rồi bật lại trong cùng tab không hỏi lại; đóng tab thì hỏi lại; công tắc giáo viên vẫn khóa được | Browser thật sau merge | Chưa đo |
| D-46 | Cầm nhiệt kế trong bình rồi chụm 2 tay trên tay thật — app không xoay **và có phản hồi giải thích** (đo sau khi CM-12-S-2/UD-12-S-1(a) xong); ≥ 8/10 học sinh nói được vì sao không xoay được (hoặc tự thả vật con ra rồi xoay bình) | Tay thật, cùng buổi với D-27/D-23–D-28 | Chưa đo |
