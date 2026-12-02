# BÁO CÁO ĐÁNH GIÁ — AI CHUYÊN MÔN, PHIÊN 06

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–35 + Iron Man GĐ1–GĐ5 (sau Vòng 35). Checkpoint: tsc 0, build 0, battery 71/71 script xanh, chunk 1.001.703 B (chạy lại thật trong phiên).
**Lưu ý phương pháp:** phiên này không spawn được 4 subagent độc lập (điều phối viên depth 2/2, `can_spawn=no`) — báo cáo này do điều phối viên thực hiện ở vai Chuyên môn, mọi phát hiện đều đọc code thật; "đồng thuận độc lập" với các vai khác không áp dụng trong phiên này.

## 0. Kết luận tổng thể

Vòng 35 làm đúng checklist Phiên 05 ở tầng chuyên môn: guard WF-05 b.1–b.4 nay tìm đúng assetId thật, phân biệt đúng hai trường `isClosed` (Đ1), xóa hết số bịa 6,0 V/0,50 A trong khối WF-05, reason pass ghi rõ giới hạn. Không có lỗi khoa học mới do V35 gây ra. Còn lại 1 nghiêm trọng (WF-15, chờ V38) và 2 điểm V35 để lại cho V40 đã ghi nhận đúng mức — kiểm lại cả hai còn nguyên. Thêm 1 phát hiện mới: guard b.4 pass cả khi không có bóng đèn trên bàn. UD-S-17 (rubric C-20 có trừ điểm b.1 WF-04 không) **đã xác minh xong trong phiên này — ĐÓNG** (xem §4).

## 1. Phát hiện

### 1.1 Nghiêm trọng (1)

**CM-06-N-1 — WF-15: mâu thuẫn HCl vs CH₃COOH còn nguyên 100% (kiểm lại bằng code thật sau V35, không đổi một dòng).**
- b.1 gọi mẫu axit là HCl: `ExperimentWorkflows.ts:1586` instruction "1 ống Axit HCl (pH 2,90)"; hint `:1600` và `:1605` "Axit HCl / Nước cất / Kiềm NaOH".
- b.3 gọi cùng mẫu pH 2,90 là CH₃COOH: label `:1660` `'Axit CH₃COOH'`; preset máy đo pH `HtmlEquipmentModuleRegistry.ts:1992` "Đo Axit CH₃COOH (pH 2.90)" và `:2347` nút "Thử Axit CH₃COOH (pH 2.90)".
- Nút chọn mẫu ống nghiệm vẫn ghi `'hcl'`: `LabViewport3D.tsx:16077` `{ sampleKind: 'hcl', samplePh: 2.9 }`.
- Công thức b.3 vẫn sai số: `:1643` `$\text{pH}_{\text{axit}} = 3.0$` trong khi preset là 2,90 — lệch 0,10, lớn hơn dung sai ±0,05 của chính guard b.3 (`presets = [2.9, 7.0, 11.5]`, khớp trong ±0,05).
- Description `:1578` vẫn hứa giấm ăn / nước chanh / nước xà phòng nhưng preset chỉ có 3 mẫu (axit / nước cất / kiềm).
- Số học kiểm lại vẫn khớp Phiên 05: HCl 0,10 M cho pH = 1,0; CH₃COOH (Ka = 1,75×10⁻⁵, C = 0,10 M) cho pH ≈ 2,88 ≈ 2,90 — nên đáp án đúng của bài là CH₃COOH, b.1 sai tên chất.
- Phạm vi V38 còn đúng (~10 dòng): b.1 `:1586/:1600/:1605` HCl → CH₃COOH; b.3 `:1641` bỏ "giấy quỳ" trong instruction + `:1643` 3.0 → 2,90; nút `:16077` `'hcl'` → `'ch3cooh'`; description `:1578` sửa danh sách mẫu. **Đính chính nhỏ so với Phiên 05:** grep toàn `src/` không tìm thấy key i18n `phHcl`/`phCh3cooh` nào — V38 kiểm lại, có thể không cần đổi key i18n như Phiên 05 §2 #5 viết; không thêm việc khác vào V38.

### 1.2 Nên sửa (3)

**CM-06-S-1 — WF-05 sau V35: 2 điểm V35 để lại cho V40 đã ghi nhận đúng mức, kiểm lại còn nguyên (không leo, không hạ).**
- (a) Hint s4b vẫn hàm ý bóng sáng khi chưa nối dây nào: `ExperimentWorkflows.ts:581` hint "Bấm đóng khóa K để mạch kín và bóng đèn sáng"; instruction b.4 (dòng kề `:567`) "Đóng khóa K, quan sát bóng đèn phát sáng và đọc các chỉ số trên ampe kế và vôn kế." — cả hai vẫn dạy quá so với reason pass s4c đã sửa đúng ("Khóa K đã đóng — U/I chưa đo ở bước này").
- (b) Công thức b.2 vẫn khẳng định "mắc nối tiếp" ở tầng nguyên lý: `:534` `$R_A \approx 0\,\Omega \implies \text{Mac noi tiep}$` — trong khi guard b.2 chỉ kiểm hiện diện, chưa kiểm cách mắc dây nào. (Công thức b.3 `$R_V \to \infty \implies \text{Mac song song}$` cùng họ — ghi nhận kèm, cùng xử lý ở V40.)
- Cả hai thuộc về viết lại bước 2 (V40) cùng instruction — **giữ V40, không tách vòng riêng, không chen lên trước V36–V39**.

**CM-06-S-2 (mới) — Guard WF-05 b.4 pass cả khi không có bóng đèn trên bàn.**
- `ExperimentWorkflows.ts:576–583`: guard tìm `sw` (SWT-0001) và `lamp` (SOC-0001), nhưng biến `lamp` **không được dùng trong logic** — chỉ kiểm `!sw` → s4a, `!isClosed` → s4b, còn lại pass s4c. K đóng + không có SOC trên bàn → vẫn pass "Khóa K đã đóng — U/I chưa đo ở bước này".
- Mâu thuẫn với chính khẳng định "mạch kín" của reason: không có tải thì không có mạch để kín. Đây là lỗi trung thực nhỏ cùng họ với CM-S2 đã sửa ở V35 (reason nói quá so với điều kiện kiểm).
- Mức nên sửa, **gộp vào V40** (cùng guard b.4, ~1 dòng `if (!lamp)` + test) — không tách vòng riêng, không sửa vội trong V36–V39. Ghi nhận để V40 khỏi sót.

**CM-06-S-3 — Chữ WF-04 còn sót (CM-S4, CM-S6, UD-S-14, UD-S-15) còn nguyên, giữ gộp V37 theo quyết định Phiên 05 §3 mục 10.**
- V35 không chạm WF-04 (`ExperimentWorkflows.ts` khối WF-04 không đổi, số dòng giữ nguyên): 4 chỗ kể chuyện "thả viên bi… tới đích" (`:407`, `:431`, `:455`, `:458`, `:472` theo Phiên 05) vẫn cần viết lại theo sự thật; reason s3d/s3f vẫn chưa kể sai số phản ứng bấm tay (CM-S6); cảnh báo s3f vẫn khuyên "nên đo lại với quãng đường dài hơn" (không làm được vì s cố định 0,50 m) + chìm trong reason pass dài (UD-S-14); tiêu đề b.1 vẫn đặt "cổng quang" trước "(chưa có trong app)" (UD-S-15).
- Không đổi trạng thái, không đổi phạm vi V37 (tối đa 6 dòng chữ WF-04 đã liệt kê ở Phiên 05 — xem thêm đề xuất mở rộng ngoại lệ V37 cho UD-S-18 ở báo cáo Ứng dụng).

### 1.3 Ghi chú (3)

**CM-06-G-1 — WF-05 sau V35 chấm đúng ở mức đã cam kết (kiểm lại bằng code + battery).**
- b.1 yêu cầu PSU **và** công tắc **và** khóa MỞ (`:509–524`, fail mới s1c/s1d) ✓; b.2/b.3 tìm bằng `===` AMP/VOL/SOC thật, DMM-0001 fail cả hai (chứng tỏ `===` phân biệt được dù chung archetype `'digital-multimeter'`) ✓; b.4 chỉ đọc `switch.instanceState.isClosed`, assert pass không phụ thuộc `PSU.wiredCircuit.isClosed` ✓ (script V35 93 PASSED chạy lại xanh trong battery phiên này).
- Khối WF-05 không còn chuỗi `6.0` / `0.50` / `0,50` nào (grep lại trong phiên) ✓; `requiredArchetypes` WF-05 0 chuỗi chết ✓; i18n `guard.wf05` 11 key vi+en đồng bộ (`vi.ts:383–395`, đọc thật) ✓; tổng key guard 193 → 195 ✓.
- Đ1 được khóa bằng comment tường minh ở cả 3 chỗ: `types.ts:369–378`, `ExperimentWorkflows.ts:512–515` + `:573–574`, `App.tsx:5399–5402` ✓.

**CM-06-G-2 — Bảng giả định lab: 32 mục + #32 công tắc K, không thêm mục mới ở V35.**
- Mọi số catalog của SWT-0001 đều ghi "giá trị danh nghĩa, cần phòng lab xác nhận" (`mockCatalog.ts:3952–4026`, status `'reported'`, methodRef "Vòng 35 — giá trị danh nghĩa"): kích thước 80×50×35 mm, khối lượng 120 g, kiểu cần gạt, điện trở tiếp xúc, dòng định mức — đều chưa có nguồn. #32 còn mở, chờ lab xác nhận như 31 mục trước.

**CM-06-G-3 — UD-S-17 đã xác minh xong trong phiên này (xem §4) — ĐÓNG, hạ xuống ghi chú.**
- Cơ chế trừ điểm là thật (xem §4), nhưng không kích hoạt với WF-04 vì WF-04 không phải workflow pilot và nút "Xem điểm" không hiện cho WF-04. Không cần vòng sửa; không viết câu "bước 1 không tính điểm" vào tài liệu giáo viên (đã đúng vì không có điểm nào để tính với WF-04). Nếu WF-04 thành pilot sau này thì sàn 50%/bước đã chặn mất điểm oan (xem §4).

## 2. WF-15 — kiểm lại toàn bộ sau V35

Phạm vi V38 còn đúng như §1.1 (địa chỉ mới sau V35: `ExperimentWorkflows.ts:1586/:1600/:1605/:1641/:1643`, `LabViewport3D.tsx:16077`; `HtmlEquipmentModuleRegistry.ts:1992/:2347` đã đúng CH₃COOH — chỉ kiểm, không sửa). V35 không chạm WF-15 nên số dòng trong `ExperimentWorkflows.ts` giữ nguyên so với Phiên 05 (chỉ `App.tsx`/`LabViewport3D.tsx` dời +1 do chèn dòng — nút `:16077` ở trước điểm chèn `:16193` nên không dời).

## 3. Bảng giả định lab — có gì mới

Không có mục mới ngoài #32 (công tắc K, từ V35 — xem CM-06-G-2). Tổng **32 mục + #32**, 0 mục được đóng ở mức lab trong phiên này. Các mục "đã xong ở mức chữ" (vd. #23 s = 0,50 m, #30 SPH Ø20 mm, #31 STW 0,01 s) vẫn còn mở ở mức đo thật.

## 4. UD-S-17 — đã xác minh xong trong phiên này (truy vết đường tính điểm thật)

**Câu hỏi Phiên 05 §1.3.4:** rubric C-20 chia 100 điểm/bài theo bước; WF-04 b.1 không bao giờ pass — học sinh có mất ~1/3 điểm không?
**Kết quả truy vết (đọc code thật):**
1. `src/packaging/autoGrader.ts:125–230` (`gradeWorkflowFromLogs`): mỗi bước có `weight = 100 / totalSteps`; bước **không attempt** → 0 điểm; bước attempted nhưng chưa pass → `max(sàn 50% × weight, weight − 5 × số lý do fail riêng biệt)`. Với WF-04 (3 bước, weight ≈ 33,33): b.1 fail 1 lý do riêng biệt → 28,33/33,33 (chỉ mất 5 điểm, không phải 1/3); chỉ mất trọn 33,33 khi **không attempt** b.1 (điều hướng tự do cho phép bỏ qua bước — Phiên 05 đã kiểm chứng).
2. Nút "Xem điểm" chỉ hiện trong khối `guideNextAction` (`LabViewport3D.tsx:13535–13560`, nút ở `:13555`); `guideNextAction` chỉ tồn tại cho workflow pilot (`pickPilotWorkflow`, `guidePilotConfig.ts:59` trả null cho workflow không pilot). `PILOT_WORKFLOWS` chỉ có WF-08 / WF-01 / WF-12 (`guidePilotConfig.ts:24–35`) — **WF-04 không phải pilot** → học sinh làm WF-04 không bao giờ thấy nút điểm, không thấy điểm tự động nào.
3. Kết luận: **S-17 ĐÓNG.** Cơ chế trừ điểm là thật, nhưng chưa kích hoạt với WF-04 ở cả hai tầng (không có nút điểm; và nếu có chấm thì sàn 50% chặn mất điểm oan khi đã attempt). Không leo lên nghiêm trọng, không cần vòng sửa. Ghi chú phòng ngừa: nếu WF-04 thành pilot sau này, cần nhắc lại rằng b.1 không attempt = 0 điểm bước đó.

## 5. Tổng số phát hiện

| Mức | Số | Nhãn |
|---|---|---|
| Nghiêm trọng | 1 | CM-06-N-1 (WF-15 HCl vs CH₃COOH) |
| Nên sửa | 3 | CM-06-S-1 (WF-05 để lại V40), CM-06-S-2 (b.4 pass khi thiếu bóng — mới), CM-06-S-3 (chữ WF-04 gộp V37) |
| Ghi chú | 3 | CM-06-G-1 (WF-05 V35 đúng), CM-06-G-2 (giả định lab 32+#32), CM-06-G-3 (S-17 đóng) |

— AI Chuyên môn, Hội đồng AI OpenLab 3D, Phiên 06, 2026-11-27. Chỉ đọc + đánh giá; không sửa code/script, không git/push/merge.
