# Vòng 24 — Chốt rubric chấm tự động C-20 (người dùng đã duyệt số)

Ngày duyệt: **2026-11-27 ~11:59** — người dùng chọn "Duyệt rubric như đề xuất"
(nguyên văn lựa chọn). Vòng này chỉ đổi **trạng thái** rubric từ đề xuất
sang đã duyệt; các con số giữ nguyên.

## 1. 5 số đã duyệt — và code có khớp không?

| # | Quy tắc đã duyệt | Giá trị trong code (`AUTO_GRADER_RUBRIC`) | Khớp? |
|---|---|---|---|
| 1 | 100 điểm/bài, chia đều theo số bước | `totalPoints: 100`, trọng số bước `100 / n` | ✅ Khớp — không sửa |
| 2 | −5 điểm / lý do FAIL khác nhau, sàn 50% trọng số bước | `failReasonDeduction: 5`, `stepFloorFraction: 0.5` | ✅ Khớp — không sửa |
| 3 | −10 điểm / loại ngộ nhận Socrates | `misconceptionDeduction: 10` | ✅ Khớp — không sửa |
| 4 | −3 điểm / lần hiện gợi ý, tối đa −9 | `hintDeduction: 3`, `hintCap: 9` | ✅ Khớp — không sửa |
| 5 | −5 điểm / lần xác nhận meniscus sai, tối đa −10 | `meniscusWrongDeduction: 5`, `meniscusCap: 10` | ✅ Khớp — không sửa |

**Kết luận: không có số nào trong code lệch với số đã duyệt.**
Không sửa bất kỳ con số nào. Logic chấm điểm (`gradeWorkflowFromLogs`)
không đổi.

## 2. Đã bỏ cờ "chờ duyệt" ở những chỗ nào?

| File | Thay đổi |
|---|---|
| `src/packaging/autoGrader.ts` | Header comment: "RUBRIC ĐỀ XUẤT (chờ người dùng duyệt số…)" → "RUBRIC ĐÃ ĐƯỢC DUYỆT (người dùng duyệt ngày 2026-11-27, Vòng 24; các con số giữ nguyên như đề xuất Vòng 16)". `AUTO_GRADER_RUBRIC` thêm `status: 'approved'` + `approvedAt: '2026-11-27'` (comment cũ "các con số CHƯA được người dùng duyệt" đã bỏ). |
| `src/components/modals/GradeReportModal.tsx` | Header comment cập nhật theo trạng thái đã duyệt. UI: cờ `<strong>{t('grade.rubricPending')}</strong>` → `<strong>{t('grade.rubricApproved')}</strong>` — modal giờ hiển thị "Rubric đã được duyệt ngày 27/11/2026" thay cho "Rubric chờ duyệt". |
| `src/i18n/vi.ts` | Comment section `grade` cập nhật. Key `rubricPending: 'Rubric chờ duyệt'` → `rubricApproved: 'Rubric đã được duyệt ngày 27/11/2026'`. |
| `src/i18n/en.ts` | Comment section `grade` cập nhật. Key `rubricPending: 'Rubric pending approval'` → `rubricApproved: 'Rubric approved on 2026-11-27'`. |
| `scripts/verify-vong16-grading.ts` | Header comment cập nhật. Assert modal gắn cờ chờ duyệt → assert gắn cờ đã duyệt + assert KHÔNG còn `t('grade.rubricPending')`. Key list `rubricPending` → `rubricApproved`. Assert cuối mở rộng: khóa đủ 5 số đã duyệt (100 / −5 sàn 50% / −10 / −3 trần −9 / −5 trần −10) + assert `status === 'approved'` và `approvedAt === '2026-11-27'`. |

Không đổi: `referenceNote` ("Điểm tham khảo theo rubric của phòng lab —
giáo viên duyệt") vẫn giữ — điểm chấm tự động vẫn là điểm tham khảo, giáo
viên vẫn duyệt điểm cuối; chỉ trạng thái **rubric** đổi từ chờ duyệt sang
đã duyệt. Không đổi logic chấm điểm, guard, GUM.

Kiểm tra còn sót: grep `rubricPending` trong `src/` + `scripts/` chỉ còn
đúng 1 dòng — assert phủ định trong chính script kiểm (cố ý, để bắt nếu
cờ cũ quay lại). Không còn chữ "RUBRIC ĐỀ XUẤT" / "rubric chờ duyệt" nào
trong code. Các cờ "chờ duyệt" còn lại trong code thuộc INT-11
(`CurriculumMapModal`, `curriculum.*`) — **không chạm**, vẫn chờ giáo viên
duyệt.

## 3. Checkpoint (tự chạy, đầy đủ)

- `npx tsx scripts/verify-vong16-grading.ts`: **69 PASSED, 0 FAILED**
  (67 cũ + 2 assert mới: đủ 5 số đã duyệt; trạng thái approved + ngày duyệt).
- `npx tsc --noEmit`: **exit 0**.
- `npm run build`: **exit 0**; chunk chính
  `dist/assets/index-Bw3KN88U.js` = **970.906 B** (không đổi so với Vòng 23;
  trần 1.048.576 B, biên 77.670 B — vòng này chỉ đổi chuỗi/trạng thái).
- Toàn bộ script verify: **60/60 exit 0**.
- Battery: **2.334 PASS, 0 FAIL, 3 SKIP** (2.332 + 2 assert mới ở suite
  grading; 3 SKIP là giới hạn KaTeX CSS tsx đã biết).

## 4. Chỉ kiểm được bằng mắt sau merge

- Mở modal "📊 Xem điểm" trên web chính: dòng cờ hiển thị "Rubric đã được
  duyệt ngày 27/11/2026" (vi) / "Rubric approved on 2026-11-27" (en),
  không còn "Rubric chờ duyệt".
- Đổi ngôn ngữ sang EN rồi mở lại modal: cờ hiển thị bản EN tương ứng.
