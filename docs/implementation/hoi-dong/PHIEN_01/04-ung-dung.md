# BÁO CÁO 04 — AI ỨNG DỤNG ĐÓNG GÓP (Hội đồng AI OpenLab 3D, Phiên 01)

**Ngày đánh giá:** 2026-11-27 (chiều, giờ Việt Nam)
**Vai trò:** AI Ứng dụng đóng góp — điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.4
**Ngôn ngữ:** tiếng Việt. **Phương pháp:** chỉ đọc tài liệu + code thật, không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.

## 0. Trạng thái hệ thống lúc đánh giá (theo bối cảnh parent đã kiểm chứng)

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–25 + Iron Man GĐ1–GĐ5 (tay ảo + cầm 1 tay, chiều sâu + hiệu chuẩn, 2 tay + zoom + cầm 2 tay, mượt + máy yếu, thả tay tìm chỗ trống + kéo rời + xoay).
- `tsc 0`, `build 0`, 66/66 script verify xanh, battery **3.049 PASS, 0 FAIL, 3 SKIP**, chunk chính **991.425 B** (trần 1.048.576 B → còn dư **57.151 B**).
- **QUAN TRỌNG — toàn bộ Vòng 6–25 + GĐ1–GĐ5 mới chỉ ở bản sao local, CHƯA đẩy lên GitHub; web chính vẫn chạy Batch 1 + Vòng 1–5** (theo quyết định của người dùng: tiếp tục cải tiến ở local). Nghĩa là: mọi nhận xét dưới đây về tay/camera là đánh giá **tiềm năng của code local**, không phải thứ học sinh đang dùng được hôm nay.

## Kết luận tóm tắt (1 đoạn)

Tay/camera là **phần bổ sung dùng được, không phải đường học chính** — và hiện tại nó chưa tới được tay học sinh vì chưa lên web. Điểm mạnh thật: camera mặc định tắt, xử lý on-device, chuột/chạm vẫn làm được mọi workflow (mouse/touch parity giữ nguyên), buông nhẹ + grace mất tay sửa được lỗi "vật lơ lửng" nguy hiểm nhất về sư phạm. Điểm yếu quyết định: (1) **chưa có bất kỳ số đo nào trên tay thật, máy thật, lớp thật** — mọi ngưỡng độ trễ/FPS/ánh sáng/cỡ tay đều là heuristic thiết kế; (2) **cơ chế đồng ý camera ghi theo trình duyệt, không theo học sinh/phụ huynh** — trên máy dùng chung, học sinh sau thừa hưởng cú bấm "Tôi đồng ý" của người trước; (3) **máy trường yếu — đúng đối tượng cần tối ưu nhất — có nguy cơ bị cổng hiệu năng loại khỏi chính các tính năng 2 tay làm nên "Iron Man"**. Trước khi dạy thật một tiết bằng tay, cần: đẩy code lên web, xin ý kiến nhà trường/pháp chế về camera, giáo viên duyệt INT-11, và đo một buổi thử trên máy trường + tay học sinh thật.

---

## (a) Một tiết học 45 phút với camera tay — học sinh làm được gì thật, vướng gì

### Kịch bản phút-by-phút (ước tính từ thiết kế — thời gian thật **chưa đo**)

| Phút | Việc | Làm được thật? | Vướng |
|---|---|---|---|
| 0–5 | Mở web, bật camera lần đầu | Modal đồng ý hiện 1 lần (`src/i18n/vi.ts:1295-1298` — chữ "Cần đồng ý của em và cha mẹ / người giám hộ (NĐ 13/2023 Điều 20)"); bấm "Tôi đồng ý" → camera bật | **Một cú bấm của chính học sinh được tính là đủ.** Không có bước xác minh phụ huynh, không hỏi tuổi, không ghi ai đã đồng ý — xem Phát hiện N-2. Trên máy dùng chung, lần sau bật thẳng không hỏi lại (cờ `ol3d_camera_consent_v1` lưu "đến khi xóa", `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73`). |
| 5–8 | Hiệu chuẩn tay (nút "Hiệu chuẩn tay", giữ yên ~0,5 s, 15 mẫu) | Có nút, có từ chối khi tay run (`HAND_GD2_DEPTH.md` §3.1: trung vị 15 mẫu, ổn định < 5% MAD) | **Mỗi học sinh trên máy dùng chung phải hiệu chuẩn lại** vì `s_ref` chỉ sống trong bộ nhớ phiên, không lưu (`HAND_GD2_DEPTH.md` §3.1 "Riêng tư"). Tay trẻ em chưa hiệu chuẩn sẽ lệch Z (tay nhỏ → Z âm hơn, tay to → Z dương hơn; `HAND_GD1_AVATAR_GRAB.md` §2). Tay run (trẻ nhỏ) có thể bị từ chối liên tục — **chưa đo** (`HAND_GD2_DEPTH.md` §5.4). |
| 8–35 | Làm thí nghiệm bằng tay: chụm cầm, kéo, buông, đặt nhẹ, xoay, kéo rời | Cầm/kéo/buông 1 tay, bóng đáp, tay ảo đổi màu cam khi cầm (`HAND_GD1_AVATAR_GRAB.md` §1.1, §1.8) — cơ chế đã verify bằng test pure | **Tư thế tay không tự nhiên:** camera `facingMode: 'user'` nhìn thẳng mặt (`src/hand-tracking/HandTrackingController.ts:144-151`, 640×480); tay phải giơ trong khung `[0,05, 0,95]`, lòng bàn tay hướng camera (`|n_z| ≥ 0,5` mới tin Z — `HAND_GD2_DEPTH.md` §3.2). Học sinh vừa nhìn màn hình vừa giơ tay trước mặt trong nhiều phút — **mỏi tay, che màn hình, chưa đo**. Ánh sáng lớp (ngược sáng cửa sổ, tối, nền rối) làm mất tay → grace 300 ms rồi tự buông nhẹ (lộ trình §7 R4, `HAND_ROADMAP_IRONMAN.md:457`) — an toàn nhưng làm gián đoạn bài; trong app **không có hướng dẫn ánh sáng/đặt máy nào** ngoài dòng "Không thấy tay — đưa tay vào khung camera" (`src/i18n/vi.ts:295`). |
| 35–40 | Phóng to 2 tay, cầm 2 tay, xoay | Chỉ khi máy qua cổng hiệu năng (xem N-4) | Tay trái/phải có thể bị ngược, dấu xoay có thể ngược — cả hai đều **chưa đo** (xem N-8). Học sinh thuận tay trái là nhóm rủi ro cao nhất. |
| 40–45 | Thu dọn, tắt camera | Tắt là dừng hẳn; cờ đồng ý vẫn còn trong trình duyệt | Giáo viên không có cách nào chắc chắn camera đã tắt trên mọi máy học sinh (công tắc giáo viên chỉ có hiệu lực trên máy giáo viên — xem N-2). |

### Máy trường yếu — ngưỡng degrade có đủ không?

Thang degrade hiện có (lộ trình §4.3, `HAND_GD4_PERF.md` §1): trung vị inference 30 frame > 50 ms → bỏ khung xen kẽ; > 100 ms → CPU + 320×240; > 150 ms kéo dài ~2 s **trong khi đã hạ cấp CPU** → 240×180 + inference 15 Hz + toast "máy yếu" (`src/hand-tracking/handMath.ts:1247-1255`). Nhận xét:

- **Thang này là heuristic, chưa đo trên máy trường thật nào.** Lộ trình tự ghi rõ: "Mọi ngưỡng 50/100 ms là heuristic từ mục tiêu 25–30 fps. Không có số đo nào trên máy trường thật" (`HAND_ROADMAP_IRONMAN.md` §1.4.4) và GĐ4 §5: "Không có máy trường yếu thật để đo… Không tuyên bố đạt mục tiêu nào" (`HAND_GD4_PERF.md:165`).
- **15 Hz ở nấc cuối là chậm cho thao tác tay.** Ở 15 Hz, khoảng cách giữa 2 lần inference là ~66 ms, cộng camera 33 ms + render — độ trễ cảm nhận sẽ vượt xa mục tiêu < 150 ms (GPU) / < 250 ms (CPU degrade) của lộ trình §4.1. Chưa đo nên không biết tay có còn "theo" được vật không, hay thành kéo giật cục. Đây là nấc "còn hơn đứng hình", không phải nấc "dùng được tốt" — cần nói thẳng với giáo viên như vậy.
- **Ngưỡng không đo render FPS của chính cảnh 3D khi quyết định degrade** (chỉ inference median). GĐ4 đã thêm đo FPS render vào HUD, nhưng quyết định hạ cấp vẫn chỉ dựa trên inference — máy render chậm vì cảnh nặng sẽ không được hạ cấp camera (và ngược lại, máy inference chậm nhưng render tốt vẫn bị hạ). **Chưa đo** mức độ vấn đề này.
- **Inference + render chung main thread** vẫn là rủi ro kiến trúc số 1 (lộ trình §1.4.1). Web Worker chỉ được đánh giá, chưa xây, và cổng xây Worker yêu cầu cả 3 điều kiện cùng xấu (render < 30 fps VÀ inference > 100 ms VÀ trễ > 250 ms — `HAND_GD4_PERF.md` §6). Quyết định hoãn Worker là đúng (chưa chứng minh main-thread là nút thắt), nhưng giáo viên cần biết: máy yếu nhất có thể vẫn giật dù đã hạ cấp hết nấc.

### HUD `?perf=1` có giúp giáo viên không?

**Gần như không, ở dạng hiện tại.** HUD chỉ hiện khi URL có `?perf=1` (`src/components/panels/PerfHud.tsx:2`, `src/App.tsx:7015-7017`) — giáo viên phải biết gõ tham số URL, đọc 5 số kỹ thuật (inference median, FPS render, trễ tay→vật, số khung bỏ, delegate + độ phân giải). Không có bản dịch ra câu tiếng Việt kiểu "máy này đủ dùng tay / chỉ dùng 1 tay / nên dùng chuột". Thêm cạm bẫy đọc sai: **FPS render = 0 lúc rảnh là đúng** (render theo nhu cầu) — giáo viên không biết sẽ tưởng máy hỏng (`HAND_GD4_PERF.md` §5). HUD là công cụ đo cho dev, đúng vai trò của nó; nhưng **thiếu một chỉ báo sức khỏe máy đơn giản cho giáo viên trong panel camera** (xem đề xuất ở N-6).

---

## (b) Tính năng nào đóng góp thật cho dạy học — cầm/kéo/xoay bằng tay so với chuột

Nguyên tắc phân biệt: **guard chấm cùng một kết quả thì tay không dạy thêm nội dung vật lý mới** — giá trị của tay nằm ở trực giác không gian, thao tác, hứng thú. Bảng dưới phân loại thẳng:

| Tính năng tay | Chuột làm được tương đương? | Tay dạy được điều chuột không dạy được? | Kết luận |
|---|---|---|---|
| Cầm/kéo/buông 1 tay, bóng đáp, tay ảo đổi màu | Có — kéo chuột cùng verdict dock, cùng `dropHeightM` (Vòng 16, GĐ1 §1.5) | **Một phần:** cảm giác "cầm thật", ước lượng điểm rơi bằng bóng đáp; nhưng kết quả chấm điểm giống hệt | **Đóng góp thật về trải nghiệm/hứng thú, chưa chứng minh đóng góp về điểm học tập — chưa đo.** Không dùng tay để dạy "đo" gì mới. |
| Chiều sâu Z (ra/vào) + chiều cao | Chuột kéo chủ yếu trên mặt bàn 2D; tay thêm trục sâu/cao trực quan | **Có, về trực giác không gian 3D** — nhưng Z là **proxy từ cỡ tay, không phải đo thật** (lộ trình §7 R1, `HAND_ROADMAP_IRONMAN.md:454`: "cỡ tay đổi cả khi xoay tay, xoè ngón, đổi ánh sáng"; "Z là trục kém chính xác nhất") | **Đóng góp thật nhưng chỉ ở mức định tính.** Tuyệt đối không dùng Z tay để dạy đo khoảng cách định lượng cho tới khi hiệu chỉnh bằng tay thật. |
| Đặt xuống nhẹ bằng nắm tay (G4) | Không có tương đương trực tiếp (chuột buông là buông) | **Có, nhỏ:** dạy thao tác cẩn thận đặt dụng cụ thủy tinh — đúng văn hóa phòng lab | **Đóng góp thật, nhỏ.** Chưa đo học sinh có phát hiện/dùng cử chỉ này không (cần hướng dẫn rõ, vì nắm tay không phải cử chỉ tự phát). |
| Zoom 2 tay (xòe mở rộng) | Có — zoom chuột dùng chung logic dolly (`HAND_GD3_TWO_HANDS.md` §5: `dollyCameraOffset` tái dùng `handleSmoothZoom`), và zoom tay **không scale vật** (lộ trình §6.7) nên không sai số đo | Không — cùng kết quả nhìn gần hơn | **Cho vui / tiện tay.** Giá trị là không rời tay khỏi thao tác, không phải nội dung mới. |
| Cầm 2 tay (nắm neo + chụm dẫn) | Không — chuột chỉ cầm 1 vật | **Tiềm năng:** cầm vật lớn/nặng chắc hơn, ổn định hơn | **Chưa chứng minh — hiện là "cho vui".** Không có workflow nào bắt buộc cầm 2 tay; chưa đo học sinh có cầm 2 tay tốt hơn 1 tay không (`HAND_GD3_TWO_HANDS.md:165` §5). Cần một bài học dùng nó (vd. vật nặng/cồng kềnh) thì mới thành đóng góp. |
| Xoay 2 tay SLB/PRM | Có — xoay ghi thẳng `incidentAngleDeg`, **khớp slider chuột** (GĐ5 rotate doc §8) | **Một phần:** trực giác góc xoay bằng tay; nhưng có quirk "tia tới đi 2Δ mỗi Δ vặn" vì mô hình "tay laser mang theo đèn" (`HAND_GD5_ROTATE.md` §10 / MEMORY) — lab thật đèn đứng riêng | **Đóng góp thật về trực giác góc, kèm rủi ro hiểu nhầm.** Phải kiểm bằng mắt trên UI thật trước khi dạy góc khúc xạ bằng tay (guard WF-07 tự đọc góc nên chấm đúng, nhưng học sinh có thể hiểu sai tia). Dấu chiều xoay `HAND_ROTATE_SIGN = -1` là ước lượng (`src/hand-tracking/handMath.ts:1449`) — **chưa đo**. |
| Kéo rời bộ phận (nhiệt kế khỏi cốc…) | Có — kéo thường vật con, ngưỡng tách 3 cm / gắn lại 1 cm; verdict dock tay = chuột (`HAND_GD5_PULL_APART.md` §6) | **Một phần:** cảm giác tách/gắn vật lý | **Đóng góp thật về thao tác, không về nội dung.** Ngưỡng 3 cm/1 cm, rung tay gây tách/gắn nhấp nháy — **chưa đo** (`HAND_GD5_PULL_APART.md` §10). |
| Tay ảo 21 khớp + bóng đáp | Không có trên chuột | **Có, về usability:** thấy "tay mình" trong thế giới ảo, đoán điểm rơi | **Đóng góp thật cho dùng được.** Nhưng gọn/đẹp/màu cam-xanh có đọc được không, tay ảo có che vật không — **chưa đo** (`HAND_GD1_AVATAR_GRAB.md:98` §6). |
| Mạng chỉ dẫn 1 bước, Socrates, rubric C-20 | Không liên quan tay — đây mới là lõi dạy học (đã duyệt rubric C-20 ngày 2026-11-27) | — | **Tay không thay thế lõi sư phạm.** Tay chỉ là cách nhập liệu mới cho cùng bài học. |

**Kết luận mục (b):** Không có tính năng tay nào thay đổi kết quả chấm (guard) hay thêm nội dung vật lý mới. Đóng góp thật nằm ở: trực giác không gian 3D, thao tác cẩn thận, phản hồi trực quan — tất cả đều **chưa đo mức tăng học tập**. Mọi tuyên bố "tay giúp học tốt hơn" lúc này đều là giả thuyết, phải ghi "chưa đo".

---

## (c) Rào cản triển khai

### c1. Code chưa lên web — rào cản số 1, chặn mọi thứ khác

Học sinh hôm nay chưa dùng được **bất cứ gì** của Vòng 6–25 + GĐ1–GĐ5. Web chính vẫn là Batch 1 + Vòng 1–5. Mọi rào cản dưới đây chỉ có ý nghĩa sau khi code lên web; trước đó, "dạy bằng tay" là không thể, không phải khó.

### c2. Merge/deploy cần gì (theo bối cảnh parent + MEMORY — tôi không chạy git để kiểm chứng lại)

- PR #7 đã merge (Batch 1 + Vòng 1–5 vào main, Vercel tự deploy khi push GitHub — theo đính chính của người dùng 2026-11-26, không cần link Vercel qua Muse).
- PR #6 đã đóng (bị #7 thay thế); **PR #3/#4/#5 vẫn mở, thừa, chưa đóng** — cần đóng để tránh merge nhầm code cũ chồng lên main.
- Vòng 6–25 + GĐ1–GĐ5 cần đi lên bằng **một PR duy nhất đã kiểm chứng đầy đủ** (tsc 0, build 0, battery xanh, chunk < trần), không phải đẩy lẻ từng vòng — vì các vòng nối nhau (Vòng 13 phụ thuộc Vòng 6–12, GĐ5 nối Vòng 25/29/30a).
- **Chunk chính chỉ còn dư 57.151 B** dưới trần 1.048.576 B (991.425 B hiện tại). Mỗi vòng tay thêm ~0,7–7 KB chunk chính; vòng sau chạm trần thì phải áp Plan A/C tách chunk của Vòng 12 **trước khi cắt tính năng** (lộ trình §8.1). Không phải blocker hôm nay, nhưng là trần deploy đang tới gần.
- Hội đồng **không quyết chuyện đẩy GitHub** (điều lệ §5) — quyết định thuộc về người dùng.

### c3. Pháp lý camera với học sinh — Nghị định 13/2023 Điều 20

Văn bản chính sách tự nhận "KHÔNG phải tư vấn pháp lý" và "cần nhà trường/pháp chế duyệt trước khi tuyên bố tuân thủ" (`docs/privacy/CHINH_SACH_DU_LIEU.md` §1; `INTL_VONG15_GUM_GUIDE_PRIVACY.md` §6). Những gì code đã làm đúng: camera mặc định TẮT, xử lý on-device, không gửi/không lưu khung hình hay landmark (chỉ 1 request HEAD kiểm tra file mô hình), cờ đồng ý + công tắc giáo viên (Vòng 15). Những gì **chưa đủ cho lớp học thật**:

- **Đồng ý không gắn với người đồng ý.** Cờ `ol3d_camera_consent_v1 = {v: 1, consentedAt}` không chứa danh tính, không tuổi, không phân biệt học sinh bấm hay phụ huynh bấm (`src/packaging/cameraConsent.ts`, `src/i18n/vi.ts:1295-1298`). Điều 20 yêu cầu đồng ý của trẻ (≥ 7 tuổi) **+** cha mẹ/người giám hộ đối với dữ liệu trẻ em, và dữ liệu sinh trắc học là dữ liệu nhạy cảm (lộ trình §7 R7, `HAND_ROADMAP_IRONMAN.md:460`). Một cú bấm "Tôi đồng ý" của học sinh lớp 6–8 trên máy trường **không chứng minh được phụ huynh đã đồng ý**.
- **Đồng ý lưu theo trình duyệt, không theo học sinh/phiên.** Cờ tồn tại "đến khi xóa" (`CHINH_SACH_DU_LIEU.md:34`) — học sinh B ngồi vào máy học sinh A vừa dùng sẽ bật camera thẳng, không hỏi lại. Trên máy dùng chung của trường, đây là lỗ hổng đồng ý thật, không phải lý thuyết.
- **Công tắc giáo viên không khóa được lớp.** Cờ `ol3d_teacher_camera_disabled_v1` chỉ có hiệu lực trên máy giáo viên (localStorage); học sinh mở trên máy khác vẫn bật được camera (Vòng 15 §4, `INTL_VONG15_GUM_GUIDE_PRIVACY.md:228-240`; chính sách §4). Giáo viên không có công tắc phía máy chủ / phía lớp học.
- **Chưa kiểm bằng tay trên giao diện thật:** modal đồng ý camera và công tắc giáo viên đều chưa từng bấm thử trên UI thật (Vòng 15 §6, `INTL_VONG15_GUM_GUIDE_PRIVACY.md:309-315`).
- **Trường cần chuẩn bị trước khi bật camera trong lớp (đề xuất, không phải tư vấn pháp lý):** (1) nhà trường/pháp chế duyệt chính sách dữ liệu + mẫu đồng ý của phụ huynh **bằng giấy/văn bản ngoài app** (app không thu được chữ ký phụ huynh); (2) quy trình đầu năm/kỳ: phụ huynh ký đồng ý dùng camera cho con, nhà trường lưu hồ sơ — app chỉ là công tắc kỹ thuật, không phải bằng chứng đồng ý; (3) quy định máy dùng chung: xóa dữ liệu trang web / cờ đồng ý khi đổi học sinh, hoặc dùng tài khoản trình duyệt riêng; (4) phương án không-camera luôn sẵn sàng (chuột/chạm/bàn phím — đã có, phải giữ); (5) giáo viên được tập huấn: khi nào tắt camera cả lớp, xử lý khi học sinh không đồng ý.

### c4. INT-11 chờ giáo viên duyệt — dùng trước khi duyệt thì rủi ro gì

- Bảng đối chiếu chỉ có **3/15 workflow khớp NGSS chắc chắn** (MS-PS4-2 cho WF-06/WF-07, MS-PS1-4 cho WF-11); 12 workflow còn lại là `null` → hiển thị "chưa đối chiếu"; `gdptCode` để trống **cho mọi dòng** (quyết định chống bịa — đúng); **không có cơ chế duyệt trong app** (`INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md:338-394` §4).
- Cột năng lực KHTN / thực hành / khái niệm xuyên suốt theo đúng chữ roadmap **chưa có** — doc ghi nhận là khoảng trống, không bịa cột (§4).
- Banner "CHỜ GIÁO VIÊN DUYỆT — chưa phải tuyên bố đạt chuẩn" + trạng thái chờ duyệt trên mọi dòng là rào chắn đúng — **phải giữ nguyên cho tới khi giáo viên duyệt thật**. Rủi ro nếu dùng trước khi duyệt: giáo viên/trường trình bảng này trong hồ sơ chuyên môn như bằng chứng "đạt chuẩn GDPT 2018/NGSS" trong khi nội dung chưa ai duyệt; học sinh/phụ huynh hiểu nhầm bài lab đã được công nhận đạt chuẩn. Phân biệt rõ: **rubric C-20 đã được người dùng duyệt (2026-11-27), INT-11 thì chưa** — không được gộp hai thứ thành "đã duyệt".
- Đề xuất: giáo viên bộ môn duyệt từng dòng (đặc biệt 3 mã NGSS + 12 dòng "chưa đối chiếu" có nên để trống hay ghi "không có PE trực tiếp"), ghi ngày + tên người duyệt vào doc, rồi mới bỏ banner chờ duyệt. Đây là việc "chờ người", không làm được ở local — ghi vào biên bản điều hành, không giấu.

---

## (d) Cái gì chỉ đẹp trên giấy

Danh sách này chỉ gồm thứ **chưa từng đo trên máy thật/tay thật/giáo viên thật** — không phải thứ sai, mà thứ chưa được chứng minh. Mỗi mục ghi rõ "chưa đo".

| # | Tính năng / mục tiêu | Tuyên bố trên giấy | Thực trạng | Cần đo gì |
|---|---|---|---|---|
| D-1 | Độ trễ tay→vật < 150 ms (GPU) / < 250 ms (CPU) | Lộ trình §4.1 | **Chưa đo.** Ngân sách là ước tính từ code: tổng cảm nhận GPU ~120–200 ms, CPU ~180–280 ms (lộ trình §1.2) — phía xấu đã vượt mục tiêu ngay trên giấy | Đo đầu-cuối bằng HUD trên máy trường (GĐ4 §7) |
| D-2 | Tracking thành công ≥ 90% ánh sáng tốt / ≥ 75% ánh sáng lớp thường; false grab/release < 5% / 20 lần thử | Lộ trình §4.3 | **Chưa đo.** Mục tiêu, không phải kết quả | Đo trong lớp thật, nhiều cỡ tay, tay trái |
| D-3 | Inference ≥ 25 fps, render ≥ 30 fps trên máy trường | GĐ4 §4.1 | **Chưa đo.** Không có tên máy nào | Đo + ghi tên máy/CPU/GPU/RAM (GĐ4 §7) |
| D-4 | Ngưỡng degrade 50/100/150 ms, nấc cuối 240×180 + 15 Hz "máy rất yếu vẫn dùng được" | GĐ4 §1.2 | **Chưa đo.** Heuristic; nấc cuối chưa từng kích hoạt trên máy thật; toast "máy yếu" chưa thấy hiện bao giờ | Kích hoạt nấc cuối trên máy yếu thật, xem tay còn dùng được không |
| D-5 | Cổng 2 tay: median GPU < 40 ms trong 5 s | GĐ3 §5 (`src/hand-tracking/handMath.ts:940-941`) | **Chưa đo.** Không biết máy trường nào qua cổng, máy nào không | Đếm % máy trường qua/không qua cổng |
| D-6 | Tay ảo gọn đẹp, đủ đốt ngón, màu cam/xanh đọc được, damp λ=20 mượt | GĐ1 §1.1 | **Chưa đo bằng mắt.** Chỉ có test pure | Nhìn trên màn laptop thật, nhiều cỡ tay |
| D-7 | Tách trục: tay lên = vật lên, tay lại gần = vật lại gần, không cross-talk | GĐ1 §6 | **Chưa đo.** Dấu Z tay ảo là "ước lượng tốt nhất" | Tay thật: nâng 20 cm, kéo về 20 cm, đo trôi chéo |
| D-8 | Hiệu chuẩn 0,5 s dễ làm; Z sau hiệu chuẩn chính xác hơn | GĐ2 §5 | **Chưa đo.** Tay run có bị từ chối liên tục không — chưa biết | Học sinh thật (đặc biệt lớp 6, tay nhỏ) hiệu chuẩn |
| D-9 | Tay trái/phải đúng sau mirror; `mirrorHandedness` = identity đúng | GĐ3 §5 | **Chưa đo.** Dựa vào tài liệu MediaPipe, chưa kiểm tay thật | Giơ tay trái/phải thật, xem avatar |
| D-10 | Dấu chiều xoay `HAND_ROTATE_SIGN = -1` đúng | GĐ5 rotate §7 (`src/hand-tracking/handMath.ts:1449`) | **Chưa đo.** Ước lượng 1 hằng số | Vặn 2 tay theo chiều kim đồng hồ, xem vật xoay cùng chiều không |
| D-11 | Cảm giác zoom ±3%/khung, tâm đúng vật chọn/điểm giữa; cầm 2 tay chậm ½, neo giữ | GĐ3 §5 | **Chưa đo.** Toàn bộ bằng mắt | Tay thật, cả thứ tự cầm đảo nhau |
| D-12 | Ngưỡng kéo rời 3 cm / gắn lại 1 cm không nhạy quá/lì quá, không nhấp nháy khi tay run | GĐ5 pull §10 | **Chưa đo** | Kéo nhiệt kế/giấy pH bằng tay thật |
| D-13 | HUD `?perf=1` đủ 5 số để chẩn đoán máy yếu | GĐ4 §1.1 | **Chưa đo bằng mắt.** Số liệu chưa từng hiện trên máy thật | Mở HUD trên máy trường, đọc số |
| D-14 | "80% học sinh hoàn thành không cần hỏi giáo viên" | Vòng 15 §6 | **Chưa đo.** Cần thử nghiệm học sinh thật | Thử nghiệm lớp thật |
| D-15 | One Euro β = 0 là đủ mượt; β > 0 sẽ tốt hơn | GĐ4 §6.4 | **Chưa đo.** Giữ β = 0 vì không có số đo — đúng quyết định, nhưng "mượt" vẫn là tuyên bố chưa kiểm | Đo nhiễu theo trục trên tay thật rồi mới tune |
| D-16 | Web Worker inference sẽ cứu máy yếu (nếu xây) | GĐ4 §6 | **Chưa đo, chưa xây.** Chỉ có cổng `shouldTryWebWorker` | Chỉ xây sau khi HUD chứng minh cả 3 điều kiện cùng xấu |
| D-17 | Học sinh học tốt hơn nhờ tay (hứng thú, trực giác không gian) | Ngầm trong tầm nhìn Iron Man | **Chưa đo.** Không có nhóm đối chứng tay vs chuột | So sánh lớp tay vs lớp chuột trên cùng workflow + rubric C-20 |

---

## Phát hiện xếp mức (mỗi phát hiện: vị trí + bằng chứng thật + đề xuất)

### NGHIÊM TRỌNG

**N-1. Học sinh chưa dùng được gì của Vòng 6–25 + GĐ1–GĐ5 — code chỉ ở local, web vẫn Batch 1 + Vòng 1–5.**
- Vị trí: toàn bộ bản sao `~/workspace/openlab-3d-v250-run` (trạng thái lúc đánh giá, xem §0); `HAND_GD5_ROTATE.md` §8; `HAND_GD4_PERF.md` §8.
- Bằng chứng: battery 3.049 PASS chỉ chứng minh code local đúng; người dùng đã 3 lần chọn "tiếp tục cải tiến ở local" thay vì đẩy (MEMORY 2026-11-27). Không có bước merge/deploy nào trong phạm vi hội đồng (§5 điều lệ: hội đồng không quyết chuyện đẩy).
- Đề xuất: Điều hành đưa "đóng PR #3/#4/#5 thừa + 1 PR merge Vòng 6–25 + GĐ1–GĐ5 đã kiểm chứng" vào backlog hạng cao; sau merge, chạy ngay checklist đo máy thật (GĐ4 §7) trước khi quảng bá tay cho giáo viên.

**N-2. Đồng ý camera ghi theo trình duyệt, không theo học sinh/phụ huynh — lỗ hổng đồng ý trên máy dùng chung + công tắc giáo viên không khóa được máy học sinh.**
- Vị trí: `src/packaging/cameraConsent.ts` (cờ `{v: 1, consentedAt}`, không PII/không danh tính); `src/i18n/vi.ts:1295-1298` (nút "Tôi đồng ý" — 1 cú bấm của người đang ngồi trước máy); `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73` (cờ lưu "đến khi xóa"); `INTL_VONG15_GUM_GUIDE_PRIVACY.md:228-240` (công tắc giáo viên chỉ localStorage máy giáo viên).
- Bằng chứng: Điều 20 NĐ 13/2023 yêu cầu đồng ý của trẻ ≥ 7 tuổi **+** cha mẹ/người giám hộ; dữ liệu sinh trắc là nhạy cảm (lộ trình §7 R7, `HAND_ROADMAP_IRONMAN.md:460`). Code không có trường nào ghi ai đồng ý, tuổi, hay phụ huynh. Học sinh B dùng máy của học sinh A được bật camera thẳng.
- Đề xuất (làm được ở local, trước khi dạy lớp): (a) đổi cờ đồng ý thành **theo phiên** (hết hạn khi đóng trang/tab, hỏi lại mỗi buổi) thay vì "đến khi xóa" — giảm rủi ro thừa hưởng đồng ý trên máy chung; (b) trong modal đồng ý, thêm ô xác nhận "đã có đồng ý của cha mẹ/người giám hộ" (checkbox riêng, không phải chữ nhỏ) + ghi rõ giáo viên đã thu đồng ý giấy; (c) tài liệu giáo viên: quy trình xóa dữ liệu trang web khi đổi học sinh; (d) **không** tự nhận đã tuân thủ NĐ 13/2023 cho tới khi nhà trường/pháp chế duyệt bằng văn bản (chính sách đã ghi đúng câu này — giữ nguyên).

**N-3. Chưa có số đo nào trên tay thật / máy thật / lớp thật — toàn bộ trải nghiệm tay là suy luận từ code.**
- Vị trí: `HAND_ROADMAP_IRONMAN.md:450-460` (§7 R1–R3, mức Cao); `HAND_GD1_AVATAR_GRAB.md:98` (§6); `HAND_GD2_DEPTH.md:172` (§5); `HAND_GD3_TWO_HANDS.md:165` (§5); `HAND_GD4_PERF.md:165` (§5), `:232` (§7 checklist).
- Bằng chứng: máy kiểm định không có camera (lộ trình §1: "không đo bằng tay thật — máy kiểm định không có camera"); mọi số hiệu năng là "ngân sách thiết kế + suy luận từ code, không phải số đo". 3.049 PASS là test pure + nối dây tĩnh, không phải đo cảm nhận.
- Đề xuất: Điều hành xếp "1 buổi đo trên máy trường yếu nhất + 5–10 học sinh thật (đủ cỡ tay, có tay trái)" thành mục bắt buộc sau merge, trước mọi tuyên bố "đạt" nào; cho tới lúc đó mọi doc/UI giữ chữ "chưa đo", không ghi "mượt/đạt/chính xác".

**N-4. Máy yếu bị loại khỏi đúng tính năng 2 tay làm nên "Iron Man" — cổng 40 ms chưa đo, nấc cuối 15 Hz chưa chứng minh dùng được.**
- Vị trí: `src/hand-tracking/handMath.ts:940-941` (`HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`); `:1247-1255` (nấc cuối 150 ms/2 s → 240×180 + 15 Hz); `HAND_GD3_TWO_HANDS.md:165` §5 ("chưa đo median inference thật trên máy trường yếu; chưa biết máy nào bật được 2 tay").
- Bằng chứng: máy không qua cổng thì giữ 1 tay + gợi ý — tức là không zoom 2 tay, không cầm 2 tay, không xoay 2 tay. Nấc cuối 15 Hz + 240×180 là mức "còn hơn đứng hình", độ trễ cảm nhận vượt mục tiêu 250 ms là gần như chắc chắn (66 ms chu kỳ inference + 33 ms camera + render) — **chưa đo** nên không khẳng định, nhưng không được quảng bá ngược lại.
- Đề xuất: đo và công bố "% máy trường qua cổng 2 tay" sau buổi đo (N-3); trong tài liệu giáo viên ghi rõ: máy yếu → chỉ dùng 1 tay + chuột, vẫn học đủ bài (parity); cân nhắc hạ cổng xuống sau khi có số đo thật, không hạ trước khi đo.

### NÊN SỬA

**S-1. Hiệu chuẩn theo phiên gây tốn thời gian đầu tiết trên máy dùng chung; tay trẻ em lệch Z nếu bỏ qua hiệu chuẩn.**
- Vị trí: `HAND_GD2_DEPTH.md` §3.1 (s_ref chỉ trong bộ nhớ phiên, không lưu); `HAND_GD1_AVATAR_GRAB.md` §2 (mặc định 0,19×videoWidth; tay to/nhỏ lệch Z); `HAND_GD2_DEPTH.md:172` §5.4–5.6.
- Bằng chứng: lớp 30 học sinh × máy dùng chung = mỗi em hiệu chuẩn lại; tay run bị từ chối ("giữ tay yên rồi bấm lại") có thể lặp nhiều lần — **chưa đo** tần suất.
- Đề xuất: viết **kịch bản 2 phút đầu tiết** cho giáo viên (bật camera → hiệu chuẩn → cầm thử 1 vật); trong app, khi chưa hiệu chuẩn thì gợi ý hiện rõ hơn (hiện chỉ là 1 dòng hint, `src/i18n/vi.ts:310`); **không** lưu s_ref ra storage để "tiện" — đó là dữ liệu suy ra từ sinh trắc, cần ý kiến pháp chế trước (đánh đổi tiện lợi vs riêng tư, ghi rõ trong biên bản).

**S-2. HUD `?perf=1` là công cụ dev, không giúp giáo viên chẩn đoán máy yếu trong lớp.**
- Vị trí: `src/components/panels/PerfHud.tsx:2`; `src/App.tsx:7015-7017`; `HAND_GD4_PERF.md` §5 (FPS render = 0 lúc rảnh là đúng — dễ đọc nhầm).
- Bằng chứng: giáo viên phải tự gõ tham số URL và đọc 5 số kỹ thuật; không có câu tiếng Việt kết luận máy đủ/không đủ.
- Đề xuất: thêm vào panel camera một **chấm trạng thái máy bằng tiếng Việt** (vd. "Máy chạy tốt / Máy hơi chậm — chỉ dùng 1 tay / Máy yếu — nên dùng chuột") suy ra từ cùng số đo `handPerfStats`; giữ HUD `?perf=1` nguyên cho dev. Làm được ở local, 1 vòng nhỏ.

**S-3. Không có hướng dẫn ánh sáng / đặt máy / tư thế tay trong app — trong khi ánh sáng lớp là rủi ro đã biết (R4).**
- Vị trí: `HAND_ROADMAP_IRONMAN.md:457` (R4, mức Trung bình); `src/i18n/vi.ts:293-296` (chỉ có "Không thấy tay — đưa tay vào khung camera"); `src/hand-tracking/HandTrackingController.ts:144-151` (camera trước 640×480).
- Bằng chứng: mất tay do ngược sáng/nền rối → grace 300 ms → tự buông nhẹ; an toàn nhưng cắt ngang bài làm; học sinh không được chỉ cách khắc phục (ngồi xuôi sáng, tay trên nền trơn, không che camera).
- Đề xuất: thêm 2–3 dòng hướng dẫn trong panel camera lúc mất tay ("Ngồi xuôi sáng, đưa tay ra trước nền trơn, lòng bàn tay hướng camera") + 1 trang hướng dẫn giáo viên (đặt máy, ánh sáng lớp) kèm theo đợt merge; kiểm chứng bằng lớp thật (N-3).

**S-4. Tay trái / dấu Z / dấu xoay đều chưa xác minh — nhóm học sinh thuận tay trái chịu rủi ro cao nhất.**
- Vị trí: `HAND_GD3_TWO_HANDS.md:165` §5 (`mirrorHandedness` = identity theo tài liệu, "phải kiểm bằng tay thật"); `HAND_GD1_AVATAR_GRAB.md:98` §6 (dấu Z tay ảo là ước lượng); `src/hand-tracking/handMath.ts:1449` (`HAND_ROTATE_SIGN = -1`); `HAND_GD5_ROTATE.md` §7 (checklist dấu chiều xoay đầu tiên).
- Bằng chứng: cả ba đều là hằng số/quy ước có thể sai dấu; nếu sai, học sinh tay trái học ngược chiều tay — lỗi sư phạm, không phải lỗi thẩm mỹ.
- Đề xuất: đưa 3 kiểm tra này lên đầu checklist buổi đo sau merge (N-3); nếu sai dấu thì sửa 1 hằng số + cập nhật test (doc GĐ5 đã ghi sẵn cách sửa) — rẻ, nhưng phải làm trước khi dạy lớp có học sinh thuận tay trái.

**S-5. INT-11 chờ giáo viên duyệt — chỉ 3/15 workflow có mã NGSS, `gdptCode` trống hết, không có cơ chế duyệt trong app.**
- Vị trí: `INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md:338-394` (§4); `:544-548` (giới hạn còn lại); `src/data/curriculumMap.ts` (status `'pending-teacher-review'` mọi dòng).
- Bằng chứng: banner chờ duyệt là rào chắn đúng; cột năng lực KHTN/thực hành/khái niệm xuyên suốt chưa có (doc tự nhận là khoảng trống).
- Đề xuất: giữ banner + trạng thái chờ duyệt cho tới khi giáo viên bộ môn duyệt từng dòng (ghi ngày + tên người duyệt); không dùng bảng làm bằng chứng đạt chuẩn trong hồ sơ; mục "chờ giáo viên" đưa vào biên bản điều hành, không phải việc làm ở local.

**S-6. Mini preview camera 96×72 + thẻ hướng dẫn tự thu thành pill đúng lúc bật camera — học sinh có thể không thấy tay mình để sửa tư thế.**
- Vị trí: `INTL_VONG19_LAYOUT_IMPL.md:199-206` ("mini preview camera 96×72 có đủ thấy tay không" — chỉ kiểm được bằng mắt, chưa kiểm); `HAND_GD4_PERF.md` §1.5 (`guideForceCollapsed` thêm `handCameraOn` — camera bật → thẻ hướng dẫn thu thành pill).
- Bằng chứng: GĐ4 tự ghi "cảm giác HUD / nấc cuối / mờ tia / thu panel chưa thử bằng mắt" (§5, `HAND_GD4_PERF.md:165`).
- Đề xuất: kiểm bằng mắt trên màn laptop 1366×768 (màn hình thường gặp ở trường) sau merge; nếu mini preview quá nhỏ thì cho phép phóng to preview khi đang hiệu chuẩn; cân nhắc không thu thẻ hướng dẫn khi học sinh đang ở bước đầu workflow (đang cần hướng dẫn nhất).

**S-7. Chunk chính còn dư 57.151 B — trần deploy đang tới gần.**
- Vị trí: `HAND_GD5_ROTATE.md` §6 (991.425 B, dư 57.151 B); `INTL_VONG15_GUM_GUIDE_PRIVACY.md:256` §5 (đã từng cảnh báo biên sát ngưỡng ở Vòng 15: dư 21.350 B).
- Bằng chứng: các vòng tay tăng chunk chính đều đặn (+667 B GĐ4, +4.070 B GĐ5 xoay); tính năng tay mới sẽ chạm trần nếu không tách chunk.
- Đề xuất: Điều hành đưa "Plan A/C tách chunk (Vòng 12 §6) khi biên < 20 KB" vào backlog dự phòng; không cắt tính năng tay để giữ chunk.

**S-8. Toast "máy yếu" và degrade một chiều có thể làm học sinh bối rối — tay chậm đi mà không hiểu vì sao.**
- Vị trí: `HAND_GD4_PERF.md` §1.2 (toast `layout.handWeakMachine`, một chiều, không tự quay lại); §5 (toast có hiện đúng lúc không — chưa thử bằng mắt).
- Bằng chứng: học sinh thấy tay chậm + toast kỹ thuật, giáo viên phải giải thích; nấc degrade không quay lại nghĩa là máy đã chậm thì chậm cả buổi dù sau đó nhẹ tải.
- Đề xuất: câu toast viết cho học sinh ("Máy hơi chậm nên tay chỉ nhận 1 tay — vẫn làm bài được bằng chuột"), giáo viên được hướng dẫn trước; ghi vào tài liệu giáo viên, không sửa code vội (cần đo trước).

### GHI CHÚ

**G-1. Chuột/chạm/bàn phím vẫn làm được mọi workflow — tay là tùy chọn, không phải yêu cầu.** Lộ trình §9 cuối: "mouse/touch parity (mọi workflow làm được…)". Đây là quyết định đúng nhất cho lớp học: lớp không có camera, học sinh không đồng ý camera, máy yếu — vẫn học đủ bài. **Giữ parity này trong mọi vòng sau; bất kỳ tính năng nào chỉ làm được bằng tay (không làm được bằng chuột) phải được gắn cờ và duyệt riêng.**

**G-2. Buông nhẹ + grace 300 ms + `findFreeBenchLanding` (Vòng 25/29) là bộ ba an toàn sư phạm tốt.** Vật không bao giờ lơ lửng, không đáp chồng lên đèn/vật khác. Lỗi máy trạng thái mất tay từng làm vật lơ lửng vĩnh viễn đã được test bắt và sửa ở GĐ1 (`HAND_GD1_AVATAR_GRAB.md` §4.1). Giữ nguyên các luật này; mọi vòng sau không được nới grace để "mượt hơn" mà không kiểm lại.

**G-3. Hai tay cùng nhãn (MediaPipe gán nhầm) + One Euro β = 0 chưa tune.** GĐ3 §5: tay sau bị bỏ qua 1 khung khi cùng nhãn — hiếm, chấp nhận được. GĐ4 §6.4: giữ β = 0 vì không có số đo — đúng; tune β sau khi đo nhiễu theo trục trên tay thật, không tune mò.

**G-4. Quyết định hoãn Web Worker là đúng.** Chưa chứng minh main-thread là nút thắt; xây Worker khi chưa đo sẽ tốn 1 vòng lớn với lợi ích không chắc (`HAND_GD4_PERF.md` §6). Giữ cổng `shouldTryWebWorker` làm công cụ đo, không phải lời hứa xây.

**G-5. Phân biệt rõ: rubric C-20 đã duyệt, INT-11 chưa duyệt.** Rubric C-20 được người dùng duyệt 2026-11-27 ("Duyệt rubric như đề xuất") — dùng được. INT-11 chờ giáo viên — chưa dùng làm bằng chứng đạt chuẩn (xem S-5). Không gộp hai trạng thái duyệt khác nhau.

---

## Bảng "chưa đo" — tổng hợp (máy thật / tay thật / giáo viên thật)

| # | Mục | Mục tiêu trên giấy | Trạng thái | Cần làm (sau merge) |
|---|---|---|---|---|
| 1 | Độ trễ tay→vật | < 150 ms GPU / < 250 ms CPU | **Chưa đo** | HUD `?perf=1` trên máy trường |
| 2 | Tracking thành công | ≥ 90% sáng tốt / ≥ 75% sáng lớp | **Chưa đo** | Lớp thật, đủ cỡ tay, tay trái |
| 3 | False grab/release | < 5% / 20 lần thử | **Chưa đo** | 20 lần thử tay thật |
| 4 | Inference / render FPS | ≥ 25 / ≥ 30 fps | **Chưa đo** | Ghi tên máy + bộ số HUD |
| 5 | Ngưỡng degrade 50/100/150 ms | Máy yếu vẫn dùng được | **Chưa đo** | Kích hoạt nấc cuối trên máy yếu thật |
| 6 | Cổng 2 tay 40 ms / 5 s | Biết máy nào bật được 2 tay | **Chưa đo** | Đếm % máy trường qua cổng |
| 7 | Tách trục X / cao / Z, cross-talk | Tay lên = vật lên, không trôi | **Chưa đo** | Tay thật 20 cm mỗi trục |
| 8 | Hiệu chuẩn 0,5 s | Dễ làm, Z chính xác hơn | **Chưa đo** | Học sinh lớp 6 tay nhỏ, tay run |
| 9 | Tay trái/phải, dấu Z, dấu xoay | Không ngược chiều | **Chưa đo** | Giơ tay trái, vặn 2 tay |
| 10 | Cảm giác zoom / cầm 2 tay / xoay / kéo rời | Mượt, tâm đúng, ngưỡng vừa | **Chưa đo** | Tay thật + mắt trên UI thật |
| 11 | Modal đồng ý camera, công tắc giáo viên | Bấm được, hiểu được | **Chưa đo trên UI thật** | Bấm thử vi+en trên màn thật |
| 12 | Mini preview 96×72, pill, HUD, toast "máy yếu" | Đọc được, không che nút | **Chưa đo bằng mắt** | Màn 1366×768 trường |
| 13 | INT-11 | Giáo viên duyệt | **Chưa duyệt** | Giáo viên bộ môn duyệt từng dòng |
| 14 | Chính sách dữ liệu + đồng ý phụ huynh | Nhà trường/pháp chế duyệt | **Chưa duyệt** | Văn bản ngoài app |
| 15 | "80% học sinh xong không cần hỏi GV" | Tiêu chí Vòng 15 | **Chưa đo** | Thử nghiệm lớp thật |
| 16 | Tay giúp học tốt hơn chuột | Giả thuyết Iron Man | **Chưa đo** | Đối chứng tay vs chuột + rubric C-20 |
| 17 | Mỏi tay / 45 phút giơ tay | Dùng được cả tiết | **Chưa đo** | 1 tiết thật, hỏi học sinh |

**Ghi chú về phương pháp:** Tôi không bịa bất kỳ số đo nào trong bảng trên. Mọi con số hiệu năng trong báo cáo này đều lấy từ tài liệu (ngân sách thiết kế/mục tiêu) và được ghi rõ là "chưa đo" khi chưa có số đo thật.

---

## Đề xuất gửi AI Điều hành (xếp hạng theo tác động lớp học)

1. **Sau merge, đo 1 buổi trên máy trường + tay học sinh thật** (N-3; checklist GĐ4 §7 + 3 kiểm tra dấu ở S-4) — chặn mọi tuyên bố "đạt".
2. **Sửa đồng ý camera thành theo phiên + checkbox phụ huynh** (N-2) — làm được ở local, trước khi dạy lớp.
3. **Đóng PR #3/#4/#5 + 1 PR merge Vòng 6–25 + GĐ1–GĐ5** (N-1) — nếu không, mọi mục khác vô nghĩa với học sinh.
4. **Chấm trạng thái máy bằng tiếng Việt trong panel camera** (S-2) — 1 vòng nhỏ, giúp giáo viên ra quyết định trong lớp.
5. **Giáo viên duyệt INT-11 + nhà trường duyệt chính sách camera** (S-5, c3) — việc "chờ người", ghi vào biên bản, không giấu.
6. **Kịch bản 2 phút đầu tiết + hướng dẫn ánh sáng/đặt máy** (S-1, S-3) — tài liệu giáo viên, rẻ, làm cùng đợt merge.

*— Hết báo cáo 04-ung-dung. AI Ứng dụng đóng góp, Phiên 01, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.*
