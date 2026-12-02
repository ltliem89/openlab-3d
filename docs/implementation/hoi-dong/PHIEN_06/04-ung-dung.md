# BÁO CÁO ĐÁNH GIÁ — AI ỨNG DỤNG ĐÓNG GÓP, PHIÊN 06

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–35 + Iron Man GĐ1–GĐ5 (sau Vòng 35, ở tầng logic, chưa lên web). Checkpoint: tsc 0, build 0, battery 71/71 script xanh, chunk 1.001.703 B (chạy lại thật trong phiên).
**Lưu ý phương pháp:** phiên này không spawn được 4 subagent độc lập (điều phối viên depth 2/2, `can_spawn=no`) — báo cáo này do điều phối viên thực hiện ở vai Ứng dụng, chỉ đánh giá logic/doc, **không bịa kết quả đo trên máy thật/tay thật** (chưa đo thì ghi "chưa đo").

## 0. Kết luận tổng thể

Vòng 35 làm WF-05 "trung thực hơn" ở tầng logic nhưng chưa làm WF-05 "dùng được trọn vẹn bằng tay": học sinh vẫn phải dùng chuột để chọn công tắc mới thấy nút đóng/mở (WF-05 không phải workflow pilot nên không có card hướng dẫn từng bước), và chưa có đo thật nào chứng minh nút quick-action dùng được trên UI thật (D-38–D-40 mới, chưa đo). N-5b, N-6, N-2, N-3/N-4 còn nguyên 100%. Bảng "chưa đo" nay là **40 mục, 0 mục đã đo**. Có 1 phát hiện mới quan trọng: UD-S-18 phần 2 đã truy vết xong — reason chứa LaTeX `$…$` **hiện nguyên mã** trên card hướng dẫn vì card render plain text (xem UD-06-S-2).

## 1. Phát hiện

### 1.1 Nghiêm trọng (6 — tất cả kế thừa Phiên 05, còn nguyên)

**UD-06-N-1 — Chưa lên web (UD-N-1): phạm vi nay là Vòng 6–35 + GĐ1–GĐ5.**
- V35 chỉ thêm vào bản local (chunk +3.933 B, 1 script verify mới), không thêm một tính năng nào lên web. Mọi tuyên bố về V35 phải kèm hậu tố "(ở tầng logic, chưa lên web)". Thuộc về người dùng (merge/deploy), hội đồng không quyết.

**UD-06-N-2 — N-2: đồng ý camera theo phiên + checkbox phụ huynh còn nguyên (chờ V39).**
- Đọc lại `src/packaging/cameraConsent.ts` sau V35 (không đổi): cờ đồng ý `ol3d_camera_consent_v1` ghi vào localStorage **vĩnh viễn** (chỉ có `v` + `consentedAt`, không có hạn theo phiên, không tự xóa khi đổi học sinh); công tắc giáo viên `ol3d_teacher_camera_disabled_v1` cũng là cờ localStorage **theo máy** (comment trong file ghi rõ giới hạn: "KHÔNG phải chính sách phía máy chủ — học sinh mở trên máy khác vẫn bật được camera"). Không có checkbox phụ huynh, không có cờ theo phiên. Phạm vi V39 còn đúng.

**UD-06-N-3 — Chưa có số đo tay thật / máy thật (bảng "chưa đo" nay 40 mục, 0 mục đã đo).**
- Đếm lại: 37 mục chốt Phiên 05 (31 cũ + D-32–D-37 từ doc V34 §6) + **3 mục mới D-38/D-39/D-40 từ doc V35 §6** = **40 mục, 0 mục đã đo** (xem §3). Không mục nào được đo trong phiên này (không có máy thật/tay thật trong phiên).

**UD-06-N-4 — Máy yếu bị loại khỏi tính năng 2 tay (N-4) còn nguyên.**
- Cổng 2 tay không đổi sau V35: `handMath.ts:941–943` — bật 2 tay khi trung vị inference GPU **< 40 ms**, cửa sổ **5.000 ms** (`HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`); nấc hạ cấp cuối 240×180 khi trung vị > 150 ms (`:1254`). Chưa có đo thật nên không biết bao nhiêu máy trường qua được cổng 40 ms.

**UD-06-N-5b — Châm lửa bằng tay (N-5b) còn nguyên 100%.**
- `grep` `quick` / `toggle-burner-flame` trong `src/hand-tracking/` = **0 trúng**. Nhánh `tap` trong `handSession.ts` chỉ làm 2 việc: chọn vật (`select-instance`) hoặc mở modal mạng chỉ dẫn khi đã chọn rồi (`dispatch-neural-modal`) — không có đường nào tới quick-action. Châm lửa đèn cồn bằng tay vẫn bắt buộc chuột. Thứ tự N-5b (#18) trước cử chỉ kệ (#19) vẫn giữ.

**UD-06-N-6 — Tap lên vật kệ im lặng (UD-N-6) còn nguyên.**
- `findNearestHandTarget` bỏ qua vật trên kệ (`handSession.ts:310–311`: `if (inst.instanceState.attachmentSlot === 'shelf') continue;`) — tap tay không chọn được vật kệ; và nhánh `tap` không có nhánh nào xử lý vật kệ (không toast, không giải thích) → tap lên vật kệ = **không gì xảy ra**. Hồi quy giao tiếp do V33 còn nguyên. Giữ gộp vào vòng cử chỉ kệ #19 (kèm toast giải thích + quy ước tap), không tách vòng riêng.

### 1.2 Nên sửa (4)

**UD-06-S-1 (mới) — WF-05 sau V35: học sinh có biết nút "Đóng khóa K" ở đâu không? (chỉ đánh giá logic/doc, chưa có đo thật).**
- Mặt tốt (đọc code thật): nút quick-action chỉ hiện khi **đã chọn đúng công tắc** (`LabViewport3D.tsx:16197–16212`, archetype `'switch-spst'`); nhãn đổi theo trạng thái (`vp.u.switchClose` "Đóng khóa K" / `vp.u.switchOpen` "Mở khóa K"); sau khi bấm có notify ghi rõ trạng thái + "U/I chưa đo ở bước này" (`App.tsx:5418–5424`); cần gạt 3D hạ xuống theo `isClosed` (`ProceduralLabModels.ts:8647–8656`).
- Mặt kẹt: học sinh phải **tự biết phải chọn công tắc trước** mới thấy nút — không có gợi ý nào trong app chỉ tới nút khi đang ở b.1/b.4. `suggestedAction` b.4 chỉ nói "Bấm đóng khóa K" mà không nói nút ở đâu; WF-05 **không phải workflow pilot** (`PILOT_WORKFLOWS` chỉ WF-08/01/12) nên không có card hướng dẫn từng bước chỉ tới quick-action; hint s4b cũng chỉ nói "Bấm đóng khóa K…". Học sinh mới có thể loay hoay tìm nút trong inspector (nơi V35 đã quyết KHÔNG đặt nút).
- Mức nên sửa (nhỏ): thêm 1 câu chỉ chỗ trong `suggestedAction`/hint b.1/b.4 ("chọn công tắc rồi bấm nút Đóng khóa K trong khung xem 3D") — gộp vào **V40** cùng lúc viết lại instruction b.4 (đã có trong phạm vi V40), hoặc vào tài liệu giáo viên ở V37 nếu parent muốn có ngay. Đo thật ở D-38/D-39 sẽ quyết định câu chữ cuối.

**UD-06-S-2 (mới, leo từ "chưa truy vết" lên "đã xác nhận") — UD-S-18 phần 2: reason chứa LaTeX `$…$` HIỆN NGUYÊN MÃ trên card hướng dẫn.**
- Phiên 05 §7.2 giao Kỹ thuật Phiên 06 xác nhận: panel verdict có render LaTeX qua `RichMathText` hay hiện nguyên mã. **Đã truy vết xong trong phiên này:** `GuideNextActionCard.tsx` có **0 lần** `RichMathText` (grep = 0; file chỉ import `React` + `useLanguage`); hint/reason/instruction được render plain text (`:225` `{instruction}`, `:228`, `:232–234` `{hintText}`).
- Hệ quả: mọi reason guard chứa `$…$` đều hiện nguyên mã cho học sinh — cụ thể WF-04 s3d/s3f (reason pass chứa `$\Delta t = … \implies v = …$`), và bất kỳ reason nào sau này viết LaTeX. Đây là lỗi hiển thị thật ở tầng code (không cần tay thật để khẳng định), tác động trực tiếp tới việc học sinh đọc reason pass.
- Đề xuất: render `hintText`/`instruction` trong `GuideNextActionCard` qua `RichMathText` (1 import + 2 chỗ JSX, display-only, không đổi guard/logic/điểm) + test render probe. **Đề nghị gộp vào V37 theo ngoại lệ mở rộng có giới hạn** (xem §5): V37 đã mở chữ WF-04 (trong đó có s3f chứa LaTeX) — sửa chữ mà không sửa renderer thì s3f vẫn hiện nguyên mã, công việc V37 chưa trọn. Nếu parent không chấp nhận mở rộng V37 thì tách thành vòng nhỏ riêng ngay sau V38 (không chen lên trước V36/V37).

**UD-06-S-3 — UD-S-18 phần 1: KaTeX `\text{}` tiếng Việt có dấu — render không throw nhưng cảnh báo thiếu glyph.**
- Chạy thử KaTeX thật trong phiên (node, `katex.renderToString` với `throwOnError: true`): công thức b.2 WF-04 `$\Delta t = t_{\text{dừng}} - t_{\text{bắt đầu}}$` **render OK không throw** (len 4.438); công thức b.4 WF-05 và b.2 WF-05 cũng OK.
- NHƯNG KaTeX cảnh báo: `Unrecognized Unicode character "ừ" (7915) [unknownSymbol]` + `No character metrics for 'ừ' in style 'Main-Regular' and mode 'text' [symbolNotInFont]` — chữ có dấu trong `\text{}` **không có glyph/metrics trong font KaTeX**. Hiển thị thực tế (rơi về font dự phòng hay ô vuông) vẫn chỉ kiểm được bằng mắt trên UI thật (D-34) — không khẳng định từ test này. Giữ D-34 trong checklist đo; khi viết công thức mới, ưu tiên không dấu trong `\text{}` như quy ước khối WF-05 đã làm.

**UD-06-S-4 — S-9/S-10 + chữ WF-04 (UD-S-14/S-15) còn nguyên, giữ theo Phiên 05.**
- UD-S-14 (cảnh báo s3f khuyên "quãng đường dài hơn" không làm được + chìm trong reason pass dài) và UD-S-15 (tiêu đề b.1 đặt "cổng quang" trước "(chưa có trong app)") — gộp V37 theo Phiên 05 §3 mục 10 (cần Chuyên môn duyệt câu chữ UD-S-14 trước V37, đặc biệt cụm "chưa tin cậy").
- UD-S-16 (trạng thái "bỏ qua" thay vì verdict fail) — vào thiết kế WF-04 phương án (b) dài hạn, không phải vòng gần.
- S-9 (ma trận WF×tay; WF-04 cần 3 dòng, một dòng mỗi bước; thêm cột "bước mở bài (lấy đồ từ kệ)" với đáp án "không làm được bằng tay — cần chuột") — làm cùng V37 (tạo file ma trận độc lập); S-10 (tài liệu giáo viên, 3 chỗ cập nhật) — làm cùng V37, không chốt cho tới sau buổi đo D-23–D-28.

### 1.3 Ghi chú (4)

**UD-06-G-1 — UD-S-17 ĐÓNG (xác minh trong phiên, khớp kết luận parent).**
- Nút "Xem điểm" chỉ hiện trong khối `guideNextAction` (pilot only); WF-04 không phải pilot → học sinh WF-04 không thấy điểm tự động nào; cơ chế trừ điểm có sàn 50%/bước (xem `02-chuyen-mon.md` §4). Không cần vòng sửa, không viết câu "bước 1 không tính điểm" vào tài liệu giáo viên.

**UD-06-G-2 — N-5a đã đóng, A2 còn hiệu lực.**
- Tay "cầm" được vật trên bàn (A2, V33) không đổi sau V35; `findNearestHandTarget` vẫn lọc vật ẩn/kệ như cũ. Còn lại kiểm bằng tay thật (D-29–D-31).

**UD-06-G-3 — Điều hướng bước tự do là tin tốt — giữ làm chuẩn.**
- Học sinh không kẹt kỹ thuật ở b.1 WF-04 (Phiên 05 đã kiểm chứng bằng code thật); không thêm cổng guard vào điều hướng bước nếu chưa có quyết định hội đồng (kế thừa UD-G-14).

**UD-06-G-4 — Nút châm lửa chỉ hiện khi chọn đĩa/bình, không hiện khi chọn đèn cồn (UD-G-15).**
- Quy ước này liên quan trực tiếp tới thiết kế N-5b (tap vào đèn cồn ALC có châm được không, hay giữ "chọn đĩa/bình trước") — parent quyết lúc thiết kế N-5b, không phải lúc này.

## 2. WF-05 sau khi có công tắc — học sinh hiểu cách đóng/mở khóa K bằng quick-action không?

Chỉ đánh giá logic/doc (chưa có đo thật — D-38/D-39/D-40 đều chưa đo):
- Hiểu được **cái gì**: nhãn nút đổi theo trạng thái (Đóng ↔ Mở), notify sau bấm nói rõ trạng thái, cần gạt 3D hạ/xoay theo trạng thái — 3 kênh phản hồi nhất quán (nút + notify + model 3D).
- Chưa rõ **tìm nút ở đâu**: xem UD-06-S-1. Đây là điểm duy nhất về khả năng hiểu cần sửa trước khi dạy WF-05 bằng tay; còn lại (cảm giác bấm, model có nhận ra là công tắc không) chờ D-38/D-40.

## 3. Bảng "chưa đo" — đếm lại: 40 mục, 0 mục đã đo

37 mục chốt Phiên 05 (31 cũ + D-32–D-37 từ doc V34 §6) + 3 mục mới từ doc V35 §6:
- **D-38 (mới):** nút quick-action "Đóng khóa K" trên UI thật — học sinh chọn công tắc có thấy nút không, bấm có đổi trạng thái + cần gạt 3D có hạ xuống không, nhãn nút có đổi thành "Mở khóa K" không.
- **D-39 (mới):** guard WF-05 b.1–b.4 trên UI thật — đặt đủ PSU + SWT + AMP + VOL + SOC lên bàn, đóng/mở khóa bằng nút quick-action, xem từng bước có pass đúng lúc không (đặc biệt b.1 fail khi K đang đóng rồi pass sau khi mở lại).
- **D-40 (mới):** công tắc trên bàn có bị nhầm với thiết bị khác không (model 3D đủ rõ là công tắc, thumbnail trong khay có nhận ra không).
- **Tổng: 40 mục, 0 mục đã đo.** Đưa D-38–D-40 vào checklist buổi đo sau merge (cùng đợt D-23–D-31 vì cùng quyết định "WF-05 có dạy được bằng tay không"); tiêu chí pass/fail viết trước (vd. D-38: 10 học sinh chọn công tắc → ≥ 8 em tìm thấy và bấm được nút trong 30 giây mà không hỏi giáo viên).

## 4. N-5b, N-6, N-2, N-3/N-4 — kiểm lại sau V35

| Mục | Trạng thái sau V35 | Bằng chứng kiểm lại |
|---|---|---|
| N-5b (châm lửa bằng tay) | Còn nguyên 100% | `src/hand-tracking/`: 0 `quick`/`toggle-burner-flame`; nhánh `tap` chỉ select/mở modal |
| N-6 (tap kệ im lặng) | Còn nguyên | `findNearestHandTarget` bỏ qua vật kệ; nhánh `tap` không có nhánh vật kệ |
| N-2 (đồng ý camera theo phiên) | Còn nguyên | `cameraConsent.ts`: cờ localStorage vĩnh viễn, theo máy; không checkbox phụ huynh |
| N-3/N-4 (cổng 2 tay, máy yếu) | Còn nguyên | `handMath.ts:941–943`: gate 40 ms / 5.000 ms; nấc cuối 240×180 khi > 150 ms |

## 5. Đề xuất mở rộng ngoại lệ V37 (để Điều hành quyết)

V37 đã có ngoại lệ "chỉ đổi chữ WF-04, tối đa 6 dòng" (Phiên 05 §3 mục 10). UD-06-S-2 (render `RichMathText` cho hint/reason trong `GuideNextActionCard`) là thay đổi display-only (1 file, không đổi guard/logic/điểm, kiểm bằng render probe + `verify-i18n`) và **là điều kiện để chữ WF-04 sửa trong V37 hiển thị đúng** (s3f chứa LaTeX). Đề nghị Điều hành chấp nhận mở rộng ngoại lệ V37 thêm mục này; nếu không, tách thành vòng nhỏ riêng ngay sau V38.

## 6. Tổng số phát hiện

| Mức | Số | Nhãn |
|---|---|---|
| Nghiêm trọng | 6 | UD-06-N-1 (web), UD-06-N-2 (N-2), UD-06-N-3 (40 chưa đo), UD-06-N-4 (máy yếu), UD-06-N-5b, UD-06-N-6 |
| Nên sửa | 4 | UD-06-S-1 (tìm nút khóa K), UD-06-S-2 (render LaTeX — đã xác nhận), UD-06-S-3 (KaTeX dấu), UD-06-S-4 (S-9/S-10 + chữ WF-04) |
| Ghi chú | 4 | UD-06-G-1 (S-17 đóng), UD-06-G-2 (N-5a đóng), UD-06-G-3 (điều hướng tự do), UD-06-G-4 (nút châm lửa) |

— AI Ứng dụng đóng góp, Hội đồng AI OpenLab 3D, Phiên 06, 2026-11-27. Chỉ đọc + đánh giá; không sửa code/script, không git/push/merge; không bịa kết quả đo thật.
