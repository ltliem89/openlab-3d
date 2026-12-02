# BÁO CÁO 04 — AI ỨNG DỤNG ĐÓNG GÓP (Hội đồng AI OpenLab 3D, Phiên 05)

**Ngày đánh giá:** 2026-11-27 (tối, giờ Việt Nam)
**Vai trò:** AI Ứng dụng đóng góp — điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.4
**Ngôn ngữ:** tiếng Việt. **Phương pháp:** chỉ đọc tài liệu + code thật, không sửa code/script/doc, không git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`. Không bịa số đo tay thật/máy thật/lớp thật — chưa đo thì ghi "chưa đo".

## 0. Trạng thái hệ thống lúc đánh giá (theo bối cảnh parent đã kiểm chứng)

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–34 + Iron Man GĐ1–GĐ5.
- Vòng 34 (WF-04 phương án (a) — đổi nhãn sang "đo tốc độ bằng đồng hồ bấm giây" + fail-trung-thực) đã xong và parent đã kiểm chứng: script mới `scripts/verify-vong34-wf04-honest.ts` **89 PASSED**, `tsc 0`, `build 0`, **70/70 script verify exit 0, 0 FAIL**, chunk chính **997.770 B** (trần 1.048.576 B → còn dư **50.806 B**; +130 B so với Vòng 33).
- **Như Phiên 01–04: toàn bộ Vòng 6–34 + GĐ1–GĐ5 mới chỉ ở bản sao local, CHƯA đẩy lên GitHub; web chính vẫn chạy Batch 1 + Vòng 1–5.** Mọi nhận xét dưới đây về tay/camera/WF-04 mới là đánh giá **tiềm năng của code local**, không phải thứ học sinh đang dùng được hôm nay.
- Tài liệu đầu vào: điều lệ §1.4; biên bản Phiên 04 (`05-dieu-hanh-quyet-dinh.md` — đặc biệt §2 #18 N-5b, #19 cử chỉ lấy đồ từ kệ kèm sửa N-6, #17 S-9/S-10, #7 N-2, §5.6–5.7); báo cáo Ứng dụng Phiên 04 (`04-ung-dung.md`); doc V34 (`INTL_VONG34_WF04_HONEST.md`).

## Kết luận tóm tắt (1 đoạn)

Vòng 34 làm đúng việc nó hứa ở tầng chữ + guard: WF-04 không còn dạy sai phương pháp đo (nhãn "đồng hồ bấm giây" nhất quán từ title tới reason, b.1 fail trung thực, b.3 đòi viên bi, cảnh báo s3f có mặt). Ở góc lớp học, **học sinh đọc chữ mới sẽ hiểu "đo bằng đồng hồ bấm giây"** — nhưng có 3 điểm chữ chưa tròn: (1) cảnh báo s3f khuyên "nên đo lại với quãng đường dài hơn" trong khi trong app không có quãng đường nào dài hơn để đo (s = 0,50 m cố định, không có máng) — lời khuyên không làm được; (2) cảnh báo nằm ở cuối một reason pass rất dài, cùng kiểu hiển thị với mọi reason pass khác, không có cờ cảnh báo riêng — học sinh dễ đọc tới "v = … m/s" rồi dừng; (3) b.1 "chưa làm được" vẫn hiển thị như một bước fail, trong khi chưa ai kiểm chứng rubric C-20 (100 điểm chia đều theo bước) có trừ điểm bước không bao giờ pass này không. Tin tốt đã kiểm chứng bằng code thật: **điều hướng bước là tự do** — học sinh bấm vào bước 2 hoặc nút "Tiếp theo" đều đi được dù b.1 đang fail, nên không có chuyện kẹt ở bước 1 về mặt kỹ thuật; chỉ còn rủi ro tâm lý "thấy fail thì tưởng mình sai". Kiểm lại bằng code thật sau V34: **N-5b còn nguyên 100%** (mọi địa chỉ Phiên 04 giữ nguyên số dòng), **N-6 còn nguyên** (nhánh tap chỉ trôi 2 dòng do V34 sửa comment), **N-2/N-3/N-4 còn nguyên** (không đổi một hằng số/cờ nào), **S-10 vẫn chưa cập nhật 2 chỗ sau V33**, ma trận WF×tay vẫn chưa có file. Bảng "chưa đo" tăng 31 → **37 mục** (6 mục mới từ doc V34 §6), **0 mục đã đo được**. Đề xuất giữ nguyên thứ tự **V35 = WF-05 bước 1**; N-5b và cử chỉ lấy đồ từ kệ vẫn cần thiết kế trước, không chen lên trước V35.

---

## (a) WF-04 sau V34 ở góc lớp học — đánh giá logic/doc, chưa có đo thật

### a1. Học sinh có hiểu "đo bằng đồng hồ bấm giây" không? — Hiểu, với 1 lưu ý về tiêu đề bước 1

Bằng chứng chữ mới đã nhất quán (đọc code thật `src/experiments/ExperimentWorkflows.ts:360–486`):

- Title: "Đo tốc độ chuyển động bằng đồng hồ bấm giây" (`:371`); description ghi rõ "Δt là thời gian bấm tay, chưa phải thời gian đo bằng cổng quang" (`:376`); năng lực "Bấm giờ đo khoảng thời gian Δt bằng tay" (`:377`).
- b.2: công thức `$\Delta t = t_{\text{dừng}} - t_{\text{bắt đầu}}$` (`:408`), concept "bấm Bắt đầu khi thả viên bi, bấm Dừng khi viên bi tới đích" (`:407`); b.3 instruction nhắc lại "Δt là thời gian bấm tay, chưa gắn với chuyển động của viên bi qua cổng quang" (`:431`).
- i18n đồng bộ vi/en (`src/i18n/vi.ts:371–381`, `src/i18n/en.ts:365–375`): s1a/s2b/s3d/s3e/s3f đều nói "by hand / bằng tay".

**Lưu ý duy nhất:** tiêu đề b.1 vẫn đặt "Máng nghiêng và cổng quang điện" lên trước — "Bước 1: Máng nghiêng và cổng quang điện (chưa có trong app)" (`:383`). Học sinh đọc lướt danh sách bước sẽ thấy "cổng quang" trước khi thấy "(chưa có trong app)". Đây không phải lỗi sai nội dung (chữ "chưa có" đã có trong tiêu đề), chỉ là thứ tự chữ chưa tối ưu cho kiểu đọc lướt của học sinh lớp 7. Xem đề xuất ở S-15.

### a2. Học sinh có chuyển sang bước 2 thay vì kẹt ở b.1 không? — Có, đã kiểm chứng bằng code thật

Đây là điểm tốt nhất của V34 ở góc lớp học, và là điểm doc V34 §6 hỏi nhưng trả lời được ngay ở tầng logic (không cần đợi UI thật):

- Instruction b.1 nói rõ đường đi: "Máng nghiêng và 2 cổng quang điện A, B chưa có trong app nên bước này chưa làm được. Viên bi thép và đồng hồ bấm giây đã có sẵn — **sang bước 2 để đo Δt bằng tay**." (`ExperimentWorkflows.ts:384`).
- **Điều hướng bước là tự do, không có cổng guard:** bấm trực tiếp vào bước 2 trong danh sách (`src/components/student/StudentGuidedStepPanel.tsx:282`, `onClick={() => onChangeGuidedStep(item.step)}`) và nút "Tiếp theo" ở đáy panel (`:352–360`, cộng 1 bước không điều kiện) đều **không kiểm guard của bước hiện tại**. Không có dòng code nào chặn chuyển bước khi b.1 đang fail.
- Hệ quả: học sinh không thể kẹt kỹ thuật ở b.1. Rủi ro còn lại chỉ là tâm lý: bước 1 hiển thị verdict fail (reason s1a "bước này chưa làm được") trong khi học sinh chưa làm gì sai — xem S-16 và câu hỏi rubric ở S-17.

### a3. Cảnh báo s3f (Δt ≤ 0,90 s) có rõ và có giúp học sinh hiểu "nên đo lại" không? — Chưa rõ, 2 lỗi chữ

Reason s3f (`ExperimentWorkflows.ts:478–482`, `src/i18n/vi.ts:381`): học sinh pass b.3 với Δt ≤ 0,90 s sẽ nhận reason pass chứa công thức `v = … ± … m/s` rồi mới tới đoạn "(…; Δt bấm tay, chưa gắn với chuyển động của viên bi qua cổng quang. **Cảnh báo: Δt chỉ 1–2 tick (≤ 0,90 s), độ không đảm bảo tương đối ≥ ~29% — nên đo lại với quãng đường dài hơn hoặc bấm giờ cẩn thận hơn.**)".

Hai vấn đề:

1. **"Nên đo lại với quãng đường dài hơn" là lời khuyên không làm được trong app.** s = 0,50 m là giả định cố định theo đề bài (không có máng để đo khoảng cách thật — chính reason s3f cũng ghi vậy). Học sinh không có cách nào đặt quãng đường dài hơn: không có máng, không có vạch đích di động, không có ô nhập s. Nửa sau "hoặc bấm giờ cẩn thận hơn" thì làm được (bấm lại Δt), nhưng học sinh đọc nửa đầu trước sẽ thử tìm cách kéo dài quãng đường rồi mới nhận ra không có cách nào. Đây là lỗi chữ mới do chính V34 viết ra, không phải lỗi sót lại.
2. **Cảnh báo chìm trong reason pass dài, không có hình thức riêng.** s3f trả về đúng cùng hình dạng với s3d (`isPassed: true`, chỉ khác `reasonKey` và chuỗi reason dài hơn) — không có trường "warning" riêng trong kiểu trả về của guard (chỉ `isPassed/reasonVi/reasonKey/reasonParams/hintVi`, xem `ExperimentWorkflows.ts:86–87`). Học sinh thấy verdict PASS với con số v rồi dừng đọc là hành vi đọc rất thường gặp; cảnh báo nằm sau công thức và sau 2 mệnh đề giải thích nên dễ bị bỏ qua. Ngoài ra s3f là PASS nên không có `hintVi` nào hiện kèm (hint chỉ gắn ở nhánh fail s3b/s3c) — học sinh không nhận được hướng dẫn "bấm lại như thế nào" ngay tại chỗ, dù hint s3c ("Bấm lại đồng hồ bấm giây rồi thả lại viên bi") đã có sẵn câu chữ dùng được.
3. **Chưa có nút "đo lại"** — doc V34 §6 đã ghi rõ giới hạn này; kiểm lại code thật xác nhận đúng: không có action/nút nào gắn với s3f, chỉ là câu chữ trong reason. Học sinh muốn đo lại phải tự nhớ: bấm Đặt lại trên đồng hồ, thả lại bi, bấm Bắt đầu/Dừng — không có đường tắt nào từ verdict pass.

Xem đề xuất sửa chữ ở S-14 (chỉ đề xuất, không sửa — theo nhiệm vụ).

### a4. b.1 fail-trung-thực có làm học sinh nản không? — Rủi ro thấp, nhưng có 1 câu hỏi chưa có đáp án

- Chữ fail s1a trung thực và ngắn: "Máng nghiêng và cổng quang điện chưa có trong app — bước này chưa làm được" (`vi.ts:373`). Không đổ lỗi cho học sinh ("em chưa làm…"), không giả vờ pass. So với trước V34 (pass giả / nhãn sai), đây là cải thiện thật về mặt tâm lý: học sinh không còn tưởng mình làm sai thao tác.
- Yếu tố chống nản đã có: instruction b.1 chỉ ngay sang bước 2 (xem a2) + điều hướng tự do, nên học sinh không bị "dán" ở bước fail.
- **Câu hỏi mở duy nhất — rubric C-20:** rubric đã duyệt chia "100 điểm/bài chia đều theo bước" (MEMORY.md, Vòng 24). WF-04 có 3 bước, b.1 không bao giờ pass trong app. Nếu bộ chấm điểm tự động chia điểm theo bước và trừ bước fail, học sinh mất ~1/3 điểm WF-04 vì một bước không ai làm được — đó mới là thứ làm nản thật, chứ không phải câu chữ fail. **Trong phiên này tôi không truy vết được đường tính điểm WF-04** (không khẳng định có trừ hay không), nên đây là câu hỏi kiểm chứng gửi Kỹ thuật/Chuyên môn, xem S-17. Cho tới khi có đáp án, không nên viết vào tài liệu giáo viên câu "bước 1 không tính điểm" (chưa biết có đúng không), và cũng không nên để học sinh tự phát hiện ra mình mất điểm ở bước không làm được.

---

## (b) Kiểm lại N-5b sau Vòng 34 — còn nguyên 100%

**Kết quả: N-5b CÒN NGUYÊN, không đổi một dòng hành vi nào sau V34.** V34 chỉ chạm `ExperimentWorkflows.ts` (WF-04), i18n wf04, catalog STW/SPH, 2 dòng comment trong `handSession.ts`, script verify và doc — không chạm cơ chế quick-action nào.

Bằng chứng đọc/grep lại code thật **sau** V34 (không dựa vào trí nhớ Phiên 04) — mọi địa chỉ giữ nguyên số dòng so với Phiên 04:

- `toggle-burner-flame` vẫn chỉ là nút DOM `onClick`: `src/three-runtime/LabViewport3D.tsx:16176` (nút trong inspector, `onClick={() => onQuickLabAction('toggle-burner-flame', activeInstance.instanceId)}`) và `src/components/student/StudentBottomPanelsRow.tsx:282, 905, 1135` (`onClick={onQuickIgniteBurner}` / `onClick: onQuickIgniteBurner`).
- Đầu bên App: `handleQuickToggleBurnerFlame` (`src/App.tsx:4221`), nhánh xử lý action `if (action === 'toggle-burner-flame' ...)` (`App.tsx:5369`), prop `onQuickIgniteBurner={handleQuickToggleBurnerFlame}` (`App.tsx:6988`) — đều là đường chuột, số dòng không đổi.
- Nhánh `tap` trong reducer (`src/hand-tracking/handSession.ts:737–762`): tap chỉ làm 2 việc — chọn vật (`select-instance`) hoặc mở mạng chỉ dẫn (`dispatch-neural-modal`) khi vật đã được chọn. Không có nhánh nào gọi quick-action.
- Grep toàn `src/hand-tracking/` cho `quick`: **0 kết quả**. Grep HandEvent → quick-action/ignite/burner/flame trong `src/hand-tracking/`: **0 kết quả**.
- **Chi tiết lớp học đáng ghi thêm (đã có từ Phiên 04 nhưng nay xác nhận lại vị trí):** nút châm lửa ở inspector chỉ hiện khi vật đang chọn là `porcelain-dish` / `distillation-flask` (`LabViewport3D.tsx:16170–16174`) — đèn cồn ALC tự nó không có nút châm riêng trên inspector. Học sinh muốn châm lửa bằng chuột còn phải biết "chọn đĩa/bình trước rồi mới thấy nút 🔥" — rào cản chuột này vẫn nguyên, và thiết kế tap → quick-action sau này phải quyết luôn "tap vào đèn cồn thì châm được không, hay vẫn phải chọn đĩa/bình trước".
- Mức độ chặn không đổi: N-5b vẫn là rào cản tay duy nhất còn lại của WF-11 khi đồ đã ở trên bàn (N-5a đã đóng ở tầng logic từ V33).

## (c) Kiểm lại N-6 sau Vòng 34 — còn nguyên, chỉ trôi 2 dòng

- Nhánh `tap` nay ở `src/hand-tracking/handSession.ts:737–762` (Phiên 04 ghi `:737–762` — trùng khớp); dòng im lặng nay là `:747` (`if (!target) return { state, effects: [] };`), **trôi từ `:749` (Phiên 04) xuống `:747`** do V34 sửa 2 dòng comment trong file này (`handSession.ts:209, :942` — đính chính S-5, ghi `App.tsx:1731` → `:1732`).
- Hành vi không đổi: tap lên vật trên kệ vẫn **im lặng hoàn toàn** — không chọn, không toast, không mở hướng dẫn — trong khi pinch (grab) lên cùng vật kệ thì có toast giải thích "Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi chụm lại" (`handSession.ts:576`, không đổi).
- V34 không chạm nghĩa tap nào (chỉ 2 comment), nên mọi lập luận Phiên 04 về N-6 còn nguyên: sửa N-6 vẫn cần quyết định "tap lên vật kệ nghĩa là gì", quyết định đó cũng là lõi của vòng cử chỉ lấy đồ từ kệ (#19). **Giữ nguyên phán xử Phiên 04 §3: gộp N-6 vào vòng #19, không tách vòng riêng.**

## (d) Kiểm lại thứ tự N-5b vs cử chỉ lấy đồ từ kệ (#19) sau V34 — còn hợp lý

Phiên 04 xếp #19 ngay sau N-5b (#18) với 4 lý do (WF-11 trọn vẹn có giá trị demo cao nhất; thiết kế N-5b tái dùng cho cả họ quick-action; rủi ro bấm nhầm của cử chỉ kệ cao hơn; workaround "dọn đồ trước tiết" giống chuẩn bị tiết thật còn "châm lửa sẵn" sai quy trình đun). Sau V34:

- **Không có sự kiện nào làm đổi thứ tự:** V34 không chạm tay, kệ, quick-action hay thiết kế cử chỉ nào (chỉ 2 dòng comment trong `handSession.ts`). Cả hai mục vẫn cùng trạng thái "cần thiết kế trước, chưa code được".
- **Một điểm mới nghiêng nhẹ về phía giữ nguyên thứ tự:** V34 chứng minh vòng "đổi nhãn + fail-trung-thực" làm xong vẫn để lại việc phải giải thích bằng lời cho học sinh (b.1 "chưa làm được" cần câu chữ + tài liệu giáo viên). Cử chỉ kệ nếu làm theo phương án 2 ("tap đúp → vật tự xuống bàn") cũng sẽ cần đúng loại câu chữ giải thích đó (quy ước tap) — mà quy ước tap lại là thứ thiết kế N-5b phải quyết trước (tap chọn vật vs tap bấm nút). Làm N-5b trước vẫn cho ra quy ước tap dùng chung, rồi cử chỉ kệ kế thừa. Đổi thứ tự (kệ trước, N-5b sau) thì vòng kệ phải tự quyết quy ước tap rồi vòng N-5b quyết lại — trùng việc.
- **Bất đồng đã ghi ở Phiên 04 §5.7 vẫn giữ nguyên:** nếu ưu tiên "số workflow được mở khóa ở bước đầu" hơn "WF-11 trọn vẹn" thì đổi hai mục cho nhau cũng hợp lý. Phiên này không có bằng chứng mới nào giải quyết bất đồng đó — ghi lại để Điều hành giữ nguyên ghi chú.
- **Kết luận:** thứ tự N-5b (#18) trước, cử chỉ kệ #19 (kèm sửa N-6) sau vẫn hợp lý sau V34. Cả hai vẫn đứng sau V35/V36/V37 theo backlog Phiên 04 §4 (V35 WF-05 bước 1 → V36 KT-02 → V37 vòng doc → V38 WF-15 → V39 N-2 → … → N-5b → #19).

---

## (e) Kiểm lại N-2, N-3/N-4, N-1 sau Vòng 34

### N-2 — còn nguyên (đã đọc lại `cameraConsent.ts` sau V34)

**Còn nguyên, không đổi một dòng nào.** V34 không chạm file đồng ý nào. Kiểm lại trong phiên này:

- `src/packaging/cameraConsent.ts`: cờ `ol3d_camera_consent_v1 = { v: 1, consentedAt }` — chỉ phiên bản + thời điểm, **không danh tính, không tuổi, không trường nào ghi phụ huynh đã đồng ý**; `hasCameraConsent()` trả true khi cờ hợp lệ (`v === 1` + `consentedAt` là ngày hợp lệ), **không có hết hạn**; `recordCameraConsent()` chỉ ghi 2 trường đó.
- Comment đầu file tự ghi giới hạn pháp lý: cần đồng ý của học sinh + cha mẹ/người giám hộ theo Nghị định 13/2023 Điều 20 (dữ liệu trẻ em; dữ liệu sinh trắc học là dữ liệu nhạy cảm) — nhưng code không có chỗ nào ghi nhận sự đồng ý đó.
- Công tắc giáo viên `ol3d_teacher_camera_disabled_v1` vẫn chỉ là localStorage trên máy giáo viên (comment trong file ghi rõ giới hạn này).
- S-11 còn nguyên: cờ theo phiên vẫn lọt đổi học sinh trong cùng tab chưa đóng.
- Đề xuất: không đổi (V39 theo backlog Phiên 04 §4: cờ theo phiên + checkbox phụ huynh + i18n + tài liệu giáo viên).

### N-3/N-4 — còn nguyên (đã grep lại các hằng số sau V34)

**Còn nguyên. V34 không đổi bất cứ hằng số nào trong nhóm này.** Grep lại trong phiên này, khớp đúng số Phiên 04:

- **Cổng 2 tay:** `src/hand-tracking/handMath.ts:941` vẫn `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `:943` `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`. **Không biết máy trường nào qua cổng — chưa đo.**
- **Ngưỡng degrade thường:** `HAND_DEGRADE_MEDIAN_MS = 100` (`handMath.ts:211`) không đổi.
- **Nấc degrade cuối:** `HAND_ULTRA_DEGRADE_MEDIAN_MS = 150`, `HAND_ULTRA_DEGRADE_SUSTAIN_MS = 2000` (`handMath.ts:1255–1257`) không đổi.
- **Toast "máy yếu":** `src/i18n/vi.ts:314` vẫn đúng 1 chuỗi cũ: `'Máy yếu — đã giảm chất lượng nhận diện tay (240×180, 15 Hz)'`. Không đổi câu chữ, không đổi logic kích hoạt.
- **N-3 cập nhật số:** bảng "chưa đo" tăng 31 → **37 mục** (6 mục mới từ V34 §6, xem bảng dưới). **Không mục nào trong 31 mục cũ đổi trạng thái** — chưa mục nào đo được, vì chưa merge và chưa có tay thật/máy thật nào được đo.

### N-1 — còn nguyên (phạm vi chưa đẩy nay là Vòng 6–34)

**Còn nguyên.** V34 thêm 1 script mới + 130 B chunk vào bản local, không thêm một tính năng nào lên web. Cập nhật số: phạm vi chưa đẩy nay là **Vòng 6–34** (thêm Vòng 34) + GĐ1–GĐ5; battery **70/70 script exit 0, 0 FAIL** (tổng chuẩn 3.146 PASSED theo doc V34 §3); chunk **997.770 B, dư 50.806 B**. Học sinh trên web hôm nay vẫn dùng hand-tracking đời đầu Vòng 1–5 — vẫn còn lỗi đổi trục tay lên → vật đi xa, chưa có verdict lưới, chưa có xoay 2 tay, chưa có A2, chưa có nhãn WF-04 mới. Mọi tuyên bố về V34 phải kèm hậu tố "(ở tầng logic, chưa lên web)".

---

## (f) S-9/S-10 sau Vòng 34

### S-9 — WF-04 sau V34 đổi gì trong ma trận? Chưa có file ma trận để đổi

- **Thực trạng ma trận:** grep toàn repo cho file ma trận WF×tay chỉ ra các biên bản hội đồng (`docs/implementation/hoi-dong/PHIEN_02–04/04-ung-dung.md`, `05-dieu-hanh-quyet-dinh.md`) — **không có file ma trận độc lập nào**. "S-9 làm được một nửa" ở Phiên 04 nghĩa là đã rà WF-07 ở tầng logic trong báo cáo, không phải đã có bảng. V34 không tạo thêm file ma trận.
- **Đáp án tầng logic cho WF-04 sau V34 (để ghi vào ma trận khi có file):**
  - b.1 "Máng/cổng (chưa có)": **không làm được bằng tay lẫn chuột — bước không làm được trong app** (không phải "chưa rà", cũng không phải "làm được bằng chuột"). Đây là đáp án mới, khác mọi workflow khác: cột tay và cột chuột cùng ghi "không làm được", lý do là thiếu thiết bị chứ không phải thiếu cử chỉ.
  - b.2 "Chuẩn bị đồng hồ": cần đặt STW-0001 lên bàn — làm được bằng chuột; **bằng tay thì chưa rà** (đặt đồng hồ lên bàn bằng tay thì được như mọi vật, nhưng thao tác bấm Bắt đầu/Dừng/Đặt lại trên đồng hồ là nút bấm — tay có bấm được nút trên vật không thì chưa có đường tay nào tới nút vật, tương tự N-5b nhưng chưa từng được ghi nhận riêng cho WF-04).
  - b.3 "Thả bi + bấm giờ": yêu cầu SPH-0001 trên bàn (s3e mới) + bấm giờ — **bằng tay thì chưa rà**; thao tác "thả viên bi" bằng tay (cầm bi rồi buông) thì nằm trong khả năng tay đã có, nhưng "bấm Dừng đúng lúc bi tới đích" lại là nút bấm như b.2.
- **Hệ quả cho S-9:** WF-04 không nên xếp vào nhóm "13/15 workflow chưa rà từng bước bằng tay" một cách chung chung nữa — b.1 của nó đã có đáp án cuối ở tầng logic ("không làm được"), chỉ b.2/b.3 là "chưa rà". Khi viết ma trận, WF-04 cần 3 dòng (một dòng mỗi bước) thay vì 1 dòng mỗi workflow, nếu không đáp án b.1 sẽ bị chìm.
- **Cột "bước mở bài (lấy đồ từ kệ)" (thêm từ Phiên 04):** đáp án cho WF-04 vẫn là **"không làm được bằng tay — cần chuột"** (đồng hồ STW và bi SPH đều là đồ gợi ý nằm trên kệ khi mở bài; V34 không đổi đường lấy đồ từ kệ). Không đổi so với Phiên 04.

### S-10 — cần cập nhật 2 chỗ sau V33 vẫn CHƯA làm; nay thêm chỗ thứ 3 (WF-04 b.1)

Kiểm tra trong phiên này: grep "lấy đồ bằng chuột" / "không cầm được đồ trên kệ" trong toàn repo chỉ ra các file hội đồng Phiên 04 — **không có file tài liệu giáo viên nào chứa 2 cập nhật sau V33**:

1. **(Chưa làm)** Thêm bước lấy đồ bằng chuột + câu giải thích "tay không cầm được đồ trên kệ; pinch gần kệ báo 'Tay chưa chạm thiết bị nào', không phải tay hỏng."
2. **(Chưa làm)** Giữ nguyên bước 0 bằng chuột (N-5b) + cảnh báo xoay chưa kiểm cảm giác cho tiết WF-07.
3. **(MỚI — từ V34)** Thêm hướng dẫn cho tiết WF-04: "Bước 1 hiện 'chưa làm được' là do app chưa có máng/cổng — không phải học sinh làm sai; cứ sang bước 2 đo Δt bằng tay. Điểm bước 1 tính thế nào thì chờ xác nhận (xem S-17) — giáo viên đừng hứa trước với học sinh."
- Đề xuất: cả 3 chỗ đều là doc, không code — làm cùng vòng doc V37 theo backlog Phiên 04 §4 (không cần vòng code riêng, không chen lên trước V35). Nhưng nếu V37 lại bị dời (đã dời 2 lần: Phiên 02 → 03 → 04), thì 3 chỗ này sẽ tiếp tục treo — Điều hành nên ghi rõ: nếu vòng doc dời thêm lần nữa thì 3 cập nhật S-10 tách ra làm 1 doc nhỏ đi kèm đợt merge, không chờ vòng doc đầy đủ.

---

## Phát hiện xếp mức

### NGHIÊM TRỌNG

**N-1. (Còn nguyên từ Phiên 01 — cập nhật số) Học sinh chưa dùng được gì của Vòng 6–34 + GĐ1–GĐ5 — code chỉ ở local, web vẫn Batch 1 + Vòng 1–5.**
- Vị trí: toàn bộ bản sao chạy thử; doc V34 `INTL_VONG34_WF04_HONEST.md` §3 (70/70 script, chunk 997.770 B).
- Cập nhật số: phạm vi chưa đẩy nay là Vòng 6–34 (thêm Vòng 34) + GĐ1–GĐ5; battery 70/70 script exit 0, 0 FAIL; chunk 997.770 B, dư 50.806 B.
- V34 không làm N-1 nhẹ đi: nó thêm 130 B chunk và 1 script mới vào bản local, không thêm một tính năng nào lên web.
- Đề xuất: không đổi (Điều hành đưa "đóng PR #3/#4/#5 thừa + 1 PR merge đã kiểm chứng" vào backlog hạng cao; sau merge chạy ngay checklist đo máy thật — nay là 37 mục — trước khi quảng bá tay hay nhãn WF-04 mới).

**N-2. (Còn nguyên, đã kiểm lại code thật trong phiên này) Đồng ý camera ghi theo trình duyệt, không theo học sinh/phụ huynh.**
- Vị trí: `src/packaging/cameraConsent.ts` (đọc lại trong phiên này); `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73` (không đổi theo Phiên 04).
- Bằng chứng mới trong phiên: V34 không chạm file nào liên quan đồng ý — lỗ hổng giữ nguyên 100%. Cờ vẫn chỉ `{ v: 1, consentedAt }`, không danh tính/tuổi/phụ huynh, không hết hạn. Xem §(e) đầy đủ.
- Đề xuất: không đổi (V39 theo Phiên 04 §4: cờ theo phiên + checkbox phụ huynh + i18n + tài liệu giáo viên; S-11 quy trình đổi học sinh là việc "chờ người").

**N-3. (Còn nguyên) Chưa có số đo nào trên tay thật / máy thật / lớp thật.**
- Cập nhật: bảng "chưa đo" tăng 31 → **37 mục** (6 mục mới D-32–D-37 từ doc V34 §6). Không mục nào đổi trạng thái sau V34 — chưa mục nào đo được.
- Đề xuất: không đổi (1 buổi đo trên máy trường yếu nhất + 5–10 học sinh thật sau merge, trước mọi tuyên bố "đạt"; ưu tiên D-23–D-31 (xoay + kệ) + D-32–D-34 (WF-04 trên UI thật) + kiểm N-5b bằng tay thật).

**N-4. (Còn nguyên, đã kiểm lại hằng số trong phiên này) Máy yếu bị loại khỏi đúng tính năng 2 tay làm nên "Iron Man" — cổng 40 ms chưa đo, nấc cuối 15 Hz chưa chứng minh dùng được.**
- Vị trí: `src/hand-tracking/handMath.ts:941,943` (grep trong phiên này — vẫn 40 ms / 5 s); `:211` (degrade thường 100 ms); `:1255–1257` (nấc cuối 150 ms / 2 s); `src/i18n/vi.ts:314` (toast "máy yếu" không đổi).
- Thêm lưu ý từ V34: V34 không chạm gì tới cổng 2 tay hay degrade — học sinh máy yếu vẫn không có xoay tay dù A2 đã xong; tuyên bố "V34 xong" phải luôn kèm "trên máy qua cổng 2 tay" khi nói về tay.
- Đề xuất: không đổi (đo và công bố "% máy trường qua cổng 2 tay" sau buổi đo; tài liệu giáo viên ghi rõ máy yếu → chỉ 1 tay + chuột, vẫn học đủ bài).

**N-5. (Chia đôi từ V33 — N-5a ĐÃ ĐÓNG ở tầng logic, N-5b CÒN NGUYÊN) "WF-11 hoàn toàn bằng tay" vẫn chưa đúng: lấy dụng cụ từ kệ xuống bàn và châm lửa đèn cồn vẫn bắt buộc chuột.**
- **N-5a — ĐÃ ĐÓNG (ở tầng logic, chờ kiểm tay thật D-29–D-31):** không đổi sau V34 (V34 chỉ sửa 2 dòng comment trong `handSession.ts`, không chạm logic lọc kệ/commit-slot).
- **N-5b — CÒN NGUYÊN, nay là rào cản tay duy nhất còn lại của WF-11:** `src/three-runtime/LabViewport3D.tsx:16176` (nút DOM `onClick` → `'toggle-burner-flame'`), `src/components/student/StudentBottomPanelsRow.tsx:282, 905, 1135` (`onClick={onQuickIgniteBurner}`), `src/App.tsx:4221` (handler), `:5369` (nhánh action), `:6988` (prop); `src/hand-tracking/handSession.ts:737–762` (tap tay chỉ chọn vật / mở hướng dẫn); grep HandEvent → quick-action = 0 kết quả; grep `quick` trong `src/hand-tracking/` = 0 kết quả. Mọi số dòng giữ nguyên so với Phiên 04.
- Đề xuất: N-5b giữ nguyên backlog #18 (cần thiết kế tap → quick-action trước); **giữ thứ tự #19 (cử chỉ lấy đồ từ kệ, kèm sửa N-6) ngay sau N-5b** (xem §(d)).

**N-6. (Còn nguyên từ Phiên 04 — trôi 2 dòng) Tap lên vật trên kệ nay im lặng hoàn toàn — học sinh tưởng tap hỏng.**
- Vị trí: `src/hand-tracking/handSession.ts:747` (was `:749` ở Phiên 04 — trôi do V34 sửa 2 comment trong file), trong nhánh `tap` `:737–762` — `if (!target) return { state, effects: [] };`: không effect nào, không toast nào.
- Hành vi hiện tại: không đổi — tap lên vật kệ không làm gì cả, trong khi pinch lên cùng vật kệ thì có toast giải thích (`handSession.ts:576`).
- Hành vi đúng: tap lên vật kệ cũng phải có phản hồi nhìn thấy được — tối thiểu là toast giải thích như pinch ("Đồ còn trên kệ — lấy xuống bàn bằng chuột"), hoặc chọn vật kệ để xem tên/hướng dẫn mà không cầm được (phương án này còn là tiền đề cho cử chỉ tap-đúp ở §a3 Phiên 04).
- Đề xuất: không đổi — sửa cùng vòng với cử chỉ lấy đồ từ kệ (#19) hoặc cùng vòng N-5b; không tách vòng riêng cho N-6.

### NÊN SỬA

**S-14. (MỚI — Phiên 05, từ doc V34 §6) Cảnh báo s3f khuyên việc không làm được ("quãng đường dài hơn") và chìm ở cuối reason pass dài — học sinh khó hiểu "nên đo lại".**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:478–482` (nhánh `lowTick`, key s3f); `src/i18n/vi.ts:381`, `src/i18n/en.ts:375`.
- Hành vi hiện tại: reason pass s3f là một chuỗi dài — công thức `v = … ± … m/s` trước, rồi 2 mệnh đề giải thích, rồi mới tới "Cảnh báo: Δt chỉ 1–2 tick (≤ 0,90 s), độ không đảm bảo tương đối ≥ ~29% — nên đo lại với quãng đường dài hơn hoặc bấm giờ cẩn thận hơn." Không có trường warning riêng (cùng hình dạng trả về với s3d, `isPassed: true`); không có nút "đo lại" (chỉ là câu chữ — doc V34 §6 đã ghi rõ); không có `hintVi` ở nhánh pass (hint chỉ có ở nhánh fail s3b/s3c).
- Hành vi đúng: (1) lời khuyên phải làm được trong app — học sinh chỉ có thể "bấm lại Δt" (Đặt lại đồng hồ → thả lại bi → bấm Bắt đầu/Dừng), không thể "đo với quãng đường dài hơn" vì s cố định 0,50 m và không có máng; (2) cảnh báo phải đặt trước kết quả số (hoặc tách thành dòng riêng có trọng số hiển thị khác), không chôn sau công thức; (3) kèm hướng dẫn bấm lại ngay tại chỗ (tái dùng câu chữ hint s3c "Bấm lại đồng hồ bấm giây rồi thả lại viên bi").
- Đề xuất (chỉ đề xuất chữ, không sửa): viết lại s3f theo mẫu "⚠ Δt chỉ 1–2 tick (≤ 0,90 s), độ không đảm bảo ≥ ~29% — kết quả này chưa tin cậy. Bấm Đặt lại rồi đo lại: thả lại viên bi, bấm Bắt đầu/Dừng cẩn thận hơn. (s = 0,50 m là giả định theo đề bài; Δt bấm tay.)" rồi mới tới con số v. Cần Chuyên môn duyệt câu chữ trước khi giao vòng (đặc biệt cụm "chưa tin cậy" — tránh học sinh hiểu là "kết quả sai, bỏ đi"). **Chưa đo trên UI thật** (D-32): câu chữ mới cũng phải đo lại bằng mắt sau merge.

**S-15. (MỚI — Phiên 05) Tiêu đề b.1 đặt "cổng quang" trước "chưa có trong app" — học sinh đọc lướt dễ hiểu nhầm bài vẫn dùng cổng quang.**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:383` (titleVi b.1); `:392` (suggestedActionVi "Chưa làm được — máng nghiêng và cổng quang chưa có trong app").
- Hành vi hiện tại: tiêu đề "Bước 1: Máng nghiêng và cổng quang điện (chưa có trong app)" — cụm phủ định nằm ở cuối, trong ngoặc. Học sinh lớp 7 đọc lướt danh sách bước thường chỉ đọc 3–4 từ đầu.
- Hành vi đúng: đưa phủ định lên đầu tiêu đề, vd. "Bước 1: (Chưa có trong app) Máng nghiêng và cổng quang điện" hoặc "Bước 1: Máng nghiêng và cổng quang — chưa có, bỏ qua bước này". Tương tự, suggestedAction nên viết thành hành động thay vì trạng thái: "Bỏ qua bước này — sang bước 2" thay cho "Chưa làm được — …".
- Đề xuất: chỉ đổi chữ (title + suggestedAction + i18n nếu cần), không đổi guard; có thể gộp vào vòng code gần nhất chạm WF-04 hoặc vòng doc V37 (doc, không code — nếu chỉ đổi chữ hiển thị thì vẫn cần qua i18n/workflow nên để Điều hành quyết có gộp vào V35 không; **không** tự ý chen thành vòng riêng).

**S-16. (MỚI — Phiên 05) b.1 fail hiển thị như bước "hỏng" trong khi học sinh không làm gì sai — cần nhãn "bỏ qua" thay vì verdict fail.**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:397` (guard b.1 luôn fail s1a trong app hiện tại); `src/components/student/StudentGuidedStepPanel.tsx:275–276` (`isCompleted = guidedStep > item.step` — bước chỉ được tính "xong" khi đi qua, không có trạng thái "bỏ qua có chủ ý").
- Hành vi hiện tại: b.1 không bao giờ pass; học sinh mở WF-04 thấy bước 1 fail đỏ (hoặc chưa pass) dù chưa làm gì. Điều hướng thì tự do (xem §(a) a2) nên không kẹt kỹ thuật — nhưng không có trạng thái hiển thị nào phân biệt "bước này fail vì em làm sai" với "bước này không làm được vì app chưa có thiết bị".
- Hành vi đúng: bước 1 cần một trạng thái hiển thị riêng ("không áp dụng / bỏ qua — app chưa có thiết bị"), không phải verdict fail. Nếu engine hiện tại không có trạng thái đó thì tối thiểu instruction/suggestedAction phải nói rõ "bỏ qua" (xem S-15) và tài liệu giáo viên phải dặn trước (xem S-10, chỗ thứ 3).
- Đề xuất: đưa vào thiết kế vòng WF-04 tiếp theo (phương án (b) dài hạn) hoặc vòng doc V37 ghi rõ giới hạn hiển thị này; không đổi engine trong V35 (ngoài phạm vi).

**S-17. (MỚI — Phiên 05, CẦN KIỂM CHỨNG trước khi xếp hạng) Rubric C-20 chia đều theo bước — b.1 không bao giờ pass có bị trừ ~1/3 điểm WF-04 không?**
- Vị trí: rubric C-20 đã duyệt (100 điểm/bài chia đều theo bước; −5/lý do FAIL, sàn 50% mỗi bước — MEMORY.md, Vòng 24); guard b.1 `ExperimentWorkflows.ts:397` (luôn fail s1a).
- Hành vi hiện tại: **chưa biết** — trong phiên này tôi không truy vết được đường tính điểm WF-04 (bộ chấm tự động có đọc verdict b.1 và trừ điểm bước 1 không). Không khẳng định có trừ hay không.
- Hành vi đúng: hoặc bộ chấm loại b.1 khỏi mẫu số WF-04 (vì bước không làm được), hoặc tài liệu giáo viên + UI nói rõ điểm bước 1 không tính — không để học sinh mất điểm vì thiết bị chưa có.
- Đề xuất: Kỹ thuật/Chuyên môn kiểm chứng ở Phiên 05 (đọc đường tính điểm + chạy fixture WF-04 b.1 fail → xem điểm). **Nếu xác nhận có trừ điểm thì mục này leo lên NGHIÊM TRỌNG** và cần vòng sửa trước khi dạy WF-04 trên lớp; nếu không trừ thì hạ xuống ghi chú. Không viết câu "bước 1 không tính điểm" vào tài liệu nào cho tới khi có đáp án.

**S-18. (MỚI — Phiên 05) Công thức b.2 dùng `\text{}` chứa tiếng Việt có dấu — lần đầu trong codebase, chưa biết KaTeX render có đúng không.**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:408` — `$\Delta t = t_{\text{dừng}} - t_{\text{bắt đầu}}$`; render qua `src/components/common/MathFormula.tsx` (KaTeX).
- Hành vi hiện tại: **chưa render thử** (doc V34 §6 đã ghi). Bằng chứng nghi ngờ: grep toàn `ExperimentWorkflows.ts` cho `\text{` cho thấy mọi chỗ khác chỉ dùng `\text{}` với đơn vị ASCII (`g`, `ml`, `N`, `m/s`) — b.2 là chỗ duy nhất đưa từ tiếng Việt có dấu ("dừng", "bắt đầu") vào `\text{}`. KaTeX `\text` thường giữ nguyên Unicode, nhưng font KaTeX có thể thiếu glyph có dấu tiếng Việt (ừ, ắ, ầ…) và rơi về font dự phòng xấu hoặc ô vuông — chưa biết.
- Hành vi đúng: công thức hiển thị "t_dừng − t_bắt đầu" đọc được, không ô vuông, không vỡ font. Nếu KaTeX không render tốt thì dùng chữ không dấu trong `\text{}` ("t_dung", "t_bat_dau") hoặc viết công thức bằng chữ thường ngoài KaTeX.
- Đề xuất: kiểm tra bằng cách render thử trên UI thật sau merge (D-34) hoặc render KaTeX thử ở local trước (không cần merge); không đổi chữ vội khi chưa có bằng chứng render hỏng.
- Ghi chú thêm (chưa truy vết trong phiên này): reason s3d/s3f chứa LaTeX `$…$` trong chuỗi reason — panel verdict có render LaTeX qua `RichMathText` hay hiện nguyên mã `$…$` thì chưa truy vết được; nếu hiện nguyên mã thì học sinh đọc reason pass sẽ thấy cả `$\\Delta t = …$` rối mắt. Ghi nhận để Kỹ thuật xác nhận ở Phiên 05.

**S-1–S-8. (Còn nguyên từ Phiên 01/02 — tóm tắt, không viết lại)**
| # | Nội dung | Trạng thái sau Vòng 34 |
|---|---|---|
| S-1 | Hiệu chuẩn theo phiên tốn thời gian đầu tiết; tay trẻ em lệch Z nếu bỏ qua | Còn nguyên; V34 không chạm hiệu chuẩn |
| S-2 | HUD `?perf=1` là công cụ dev, không giúp giáo viên chẩn đoán máy yếu | Còn nguyên |
| S-3 | Không có hướng dẫn ánh sáng / đặt máy / tư thế tay trong app | Còn nguyên |
| S-4 | Tay trái / dấu Z / dấu xoay chưa xác minh — học sinh thuận tay trái rủi ro cao nhất | Còn nguyên; vẫn chưa đo |
| S-5 | INT-11 chờ giáo viên duyệt (3/15 NGSS, `gdptCode` trống, không cơ chế duyệt) | Còn nguyên, không có gì mới (V34 không chạm `curriculumMap.ts`) |
| S-6 | Mini preview 96×72 + thẻ hướng dẫn thu thành pill — có thể không thấy tay để sửa tư thế | Còn nguyên |
| S-7 | Chunk chính còn dư ít — trần deploy tới gần | Còn nguyên, số cập nhật: dư **50.806 B** (was 50.936 B; V34 +130 B). Chưa phải blocker, nhưng biên thu hẹp 5 vòng liên tiếp (GĐ5 57.151 → V31 56.462 → V32 51.512 → V33 50.936 → V34 50.806 B). Plan A/C tách chunk vẫn là dự phòng khi biên < 20 KB. |
| S-8 | Toast "máy yếu" + degrade một chiều làm học sinh bối rối | Còn nguyên; câu toast không đổi (`vi.ts:314`) |

**S-9. (Còn nguyên, cập nhật đáp án WF-04 — xem §(f)) Chưa có ma trận WF×tay: 13/15 workflow chưa từng rà từng bước bằng tay.**
- Cập nhật sau V34: **không có file ma trận độc lập nào** (chỉ có nhắc trong biên bản hội đồng); đáp án tầng logic mới cho WF-04: b.1 = "không làm được bằng tay lẫn chuột (thiếu thiết bị)", b.2/b.3 = "chưa rà bằng tay" (nút bấm trên đồng hồ chưa có đường tay — tương tự N-5b nhưng chưa từng ghi nhận riêng); WF-04 cần 3 dòng (một dòng mỗi bước) trong ma trận, không gộp 1 dòng/workflow. Cột "bước mở bài (lấy đồ từ kệ)" cho WF-04 vẫn là "không làm được bằng tay — cần chuột".
- Chưa thể chốt ma trận cho WF-07 cho tới khi D-23–D-28 được đo bằng tay thật.

**S-10. (Còn nguyên, nay thêm chỗ thứ 3 — xem §(f)) Chưa có kịch bản 2 phút đầu tiết + tài liệu giáo viên cho tiết dùng tay.**
- Vị trí: không có file tài liệu giáo viên nào chứa các cập nhật này (grep "lấy đồ bằng chuột" chỉ ra file hội đồng Phiên 04).
- Cập nhật sau V34: 2 chỗ sau V33 vẫn chưa làm (bước lấy đồ bằng chuột + giải thích tay không cầm được đồ trên kệ; bước 0 bằng chuột + cảnh báo xoay WF-07) + **chỗ thứ 3 mới: hướng dẫn tiết WF-04** (bước 1 "chưa làm được" là do app thiếu thiết bị, cứ sang bước 2; chưa hứa gì về điểm bước 1 cho tới khi S-17 có đáp án).
- Đề xuất: cập nhật tài liệu giáo viên cùng vòng doc V37 (doc, không code); nếu V37 lại bị dời thì tách 3 cập nhật này thành 1 doc nhỏ đi kèm đợt merge, không chờ vòng doc đầy đủ.

**S-11. (Còn nguyên — bổ sung cho N-2) Cờ đồng ý theo phiên vẫn để lọt trường hợp đổi học sinh trong cùng tab chưa đóng.**
- Không đổi sau V34. Giữ phạm vi V39 như cũ; quy trình đóng tab/xóa dữ liệu khi đổi học sinh là việc "chờ người", đưa vào tài liệu giáo viên (S-10).

**S-12. (ĐÃ ĐÓNG MỘT PHẦN LỚN từ V33 — còn lại 2 đuôi nhỏ, không đổi sau V34) Tuyên bố cũ + đặc tả trỏ sai địa chỉ sau refactor.**
- Không đổi sau V34, trừ một điểm: V34 đã xử lý 1 trong 2 đuôi nhỏ — đính chính S-5 (comment `handSession.ts:209, :942` ghi `App.tsx:1731` → `:1732`; claim `case 'commit-slot'` ở `:2709` là sai, dòng thật `:2708`, doc V33 đúng — xem doc V34 §2.5/§5.3). Đuôi còn lại: câu "hoàn toàn bằng tay" vẫn còn trong MEMORY.md (chờ main); vòng doc đầy đủ sau V35 vẫn còn nguyên phạm vi.
- Ghi nhận mặt tốt: doc V34 có đủ mục doc có tên (§4, bảng địa chỉ đã xác minh bằng grep) + mục "làm rõ phạm vi — cái gì KHÔNG làm" (§2.6) + đính chính quyết định Phiên 04 (§5: tên file HONEST vs TRUTHFUL, số check `===` 29 không phải 28) — cơ chế containment từ V33 tiếp tục hoạt động tốt.

**S-13. (Còn nguyên, nay thêm 6 mục chưa có chủ) Các mục "chưa đo" mới chưa vào checklist buổi đo (GĐ4 §7).**
- Vị trí: `docs/implementation/INTL_VONG34_WF04_HONEST.md` §6 (4 mục WF-04: s3f, b.1 chuyển bước, KaTeX b.2, lab xác nhận STW/SPH/s) — chỉ nằm trong doc vòng, chưa được đưa vào checklist đo máy thật (GĐ4 §7) hay bảng "chưa đo" chung.
- Cập nhật phiên này: 6 mục D-32–D-37 đã đưa vào bảng "chưa đo" dưới (tổng 37 mục); còn lại là đưa chúng vào checklist buổi đo sau merge với tiêu chí pass/fail viết trước (vd. "10 học sinh đọc s3f → ≥ 8 em nói được 'nên đo lại' và nói được đo lại bằng cách nào"; "10 học sinh mở WF-04 → ≥ 9 em sang bước 2 trong 30 giây đầu mà không hỏi giáo viên").
- Đề xuất: Điều hành đưa D-32–D-37 vào checklist buổi đo khi quyết định phiên này (doc, không code); không để chúng chỉ sống trong doc V34 rồi bị quên khi làm V35–V36. Lưu ý: D-21 (WF-11 trọn vẹn bằng tay) nay phải tính cả bước mở bài mới — kỳ vọng sau V34 không đổi (mở bài lấy đồ bằng chuột, s1 bằng tay, s2–s3 kẹt ở châm lửa N-5b).

### GHI CHÚ

**G-1–G-5. (Còn nguyên từ Phiên 01)** — Chuột/chạm/bàn phím vẫn làm được mọi workflow (giữ parity); bộ ba an toàn buông nhẹ + grace 300 ms + `findFreeBenchLanding` giữ nguyên; hai tay cùng nhãn + One Euro β = 0 chưa tune (đúng là giữ β = 0 khi chưa đo); hoãn Web Worker là đúng; phân biệt rubric C-20 đã duyệt vs INT-11 chưa duyệt.

**G-6. (Còn nguyên) Vòng 34 không làm khó hơn bằng chuột — đã kiểm.** V34 không sửa đường dock chuột, guard ngoài WF-04, hay solver; chỉ đổi nhãn/guard WF-04 + 2 comment tay. Không workflow nào khó hơn bằng chuột sau V34.

**G-7. (Còn nguyên) Mẫu fixture reducer thuần (V33) nay đã có mẫu thứ hai: script quét dead-asset của V34.** Script V34 quét 27 mẫu `includes()` → 15 chuỗi chết + 29 check `===` đều tồn tại, và khóa hồi quy bằng 89 check. Mẫu này V35 tái dùng cho WF-05 (quét AMM/MET, BAT, SWT/KEY, LMP, VMT) như biên bản Phiên 04 §3 đã chốt.

**G-8. (Còn nguyên) `place` vs `release` lên lưới: cùng verdict, chỉ khác cảm giác.** Chưa đo (D-19).

**G-9. (Còn nguyên) Cốc thả lệch → modal Socrates HEATER_NO_PROTECTION là hành vi dạy học có chủ ý, không phải bug.** Chưa đo cảm giác học sinh (D-22).

**G-10. (Còn nguyên) V34 giữ nguyên hành vi rơi đồng thời 2 vật (không lơ lửng).** Không cần tuyên bố gì thêm — chỉ ghi nhận để phiên sau không "sửa" mất.

**G-11. (Còn nguyên) KT-02 còn nguyên sau V34, không tệ hơn, không sửa.**
- V34 không chạm `stepHandDrop`/drop session. Mục kiểm bằng tay thật cho KT-02 (cầm lại/xóa vật trong lúc rơi) vẫn chờ vòng riêng V36, không đếm vào bảng 37 mục dưới.

**G-12. (Còn nguyên, cập nhật số) Chunk tăng 130 B sau V34 — biên còn 50.806 B.**
- Số: 997.640 B (V33) → 997.770 B (V34). Vòng nhỏ mà vẫn tăng ~0,13 KB. Nếu V35 (WF-05, vòng trung bình: asset mới + cơ chế đóng/mở) tăng nhiều hơn, biên có thể xuống dưới 49 KB trước vòng doc — Điều hành nên nhắc parent đo chunk sau mỗi vòng (đã là checkpoint chuẩn) và cân nhắc Plan A/C tách chunk khi biên < 20 KB.

**G-13. (Còn nguyên) Giới hạn trung thực trong comment tick rơi giữa chừng (V33) vẫn nguyên sau V34.**
- V34 không chạm khối `shelfLanding` trong `handSession.ts`. D-31 (nhấp nháy mid-fall) vẫn chưa đo; phán quyết "trực quan đọc vị trí nào" vẫn chờ Kỹ thuật xác nhận ở Phiên 05 (Phiên 04 §7.4) — ngoài phạm vi vai Ứng dụng, chỉ ghi nhận để không quên.

**G-14. (MỚI — Phiên 05) Điều hướng bước tự do là tin tốt đã kiểm chứng — nên giữ làm chuẩn.**
- `StudentGuidedStepPanel.tsx:282` (bấm vào bước bất kỳ) + `:352–360` (nút "Tiếp theo" cộng 1 không điều kiện) đều không kiểm guard. Nhờ vậy b.1 fail không kẹt học sinh (xem §(a) a2). Đề xuất: mọi vòng sau không được thêm cổng guard vào điều hướng bước nếu chưa có quyết định hội đồng — học sinh phải luôn đi tiếp được khi một bước "chưa làm được" vì app thiếu thiết bị.

**G-15. (MỚI — Phiên 05) Nút châm lửa ở inspector chỉ hiện khi chọn đĩa/bình sứ, không hiện khi chọn đèn cồn.**
- Vị trí: `src/three-runtime/LabViewport3D.tsx:16170–16174` (điều kiện `porcelain-dish` / `distillation-flask`).
- Ý nghĩa lớp học: ngay cả bằng chuột, học sinh cũng phải biết "chọn đĩa/bình trước rồi mới thấy nút 🔥". Thiết kế tap → quick-action (N-5b) sau này phải quyết luôn: tap vào đèn cồn ALC có châm được lửa không, hay vẫn giữ quy ước "chọn đĩa/bình trước". Ghi nhận để lúc thiết kế N-5b không bỏ sót.

**G-16. (MỚI — Phiên 05) V34 chạm `handSession.ts` đúng 2 dòng comment — hành vi tay không đổi một chút nào.**
- `handSession.ts:209, :942` (đính chính S-5: `App.tsx:1731` → `:1732`). Mọi phát hiện tay của Phiên 04 (N-5b, N-6, cổng 2 tay, degrade) vì vậy còn nguyên vẹn sau V34 mà không cần đối chiếu lại logic — chỉ cần đối chiếu lại số dòng (N-6 trôi `:749` → `:747`).

---

## Bảng "chưa đo" — cập nhật (37 mục)

31 mục Phiên 04 **đều còn "chưa đo"** — không mục nào đổi trạng thái sau Vòng 34. Thêm 6 mục mới từ doc V34 §6 (đánh dấu ◆): D-32 (cảnh báo s3f trên UI thật), D-33 (b.1 chuyển sang bước 2), D-34 (KaTeX b.2), D-35–D-37 (lab xác nhận STW / SPH / s = 0,50 m). **Tổng: 37 mục, 0 mục đã đo được.**

Cách đếm mục mới: doc V34 §6 có 5 gạch đầu dòng; 4 gạch đầu là mục đo/kiểm (s3f, b.1, KaTeX, lab) — gạch lab tách thành 3 mục riêng (STW, SPH, s) vì mỗi mục cần một nguồn xác nhận khác nhau (đồng hồ thật / thước đo bi / SGK KHTN 7 Bài 9); gạch cuối ("WF-04 vẫn chưa làm được trọn vẹn — cần thiết kế dài hạn") không phải mục đo mà là việc "chờ thiết kế" (beam-break + máng + đồng hồ mịn + mô hình lăn), nên không đếm vào bảng này mà ghi ở mục "Chờ người / máy / lab" dưới.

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
| 18 | Cảm giác đặt cốc lên lưới bằng tay | Snap 5 cm vừa tay, cốc "dính" đúng tâm lưới | **Chưa đo** | Tay thật, WF-11 trên UI thật (V31 §7) |
| 19 | `place` (nắm tay đặt nhẹ) vs `release` (buông giữ quán tính) lên lưới | Cảm giác khác nhau ra sao | **Chưa đo** | Tay thật, so sánh 2 đường thả (V31 §7) |
| 20 | Snap nhảy lên 0,093 m khi buông thấp hơn mặt lưới | Không giật | **Chưa đo** | Tay thật, buông dưới mặt lưới (V31 §7) |
| 21 | WF-11 trọn vẹn bằng tay trên UI thật | Từ mở bài tới đo xong, không chuột | **Chưa đo** | Tay thật, cả tiết WF-11 — kỳ vọng sau V34 không đổi: mở bài lấy đồ bằng chuột, s1 bằng tay, s2–s3 kẹt ở châm lửa (N-5b) |
| 22 | Vật đáp cạnh đèn + modal Socrates HEATER_NO_PROTECTION khi thả lệch | Học sinh hiểu, không hoảng | **Chưa đo** | Tay thật, thả lệch cố ý (V31 §7) |
| 23 | Cảm giác vặn vừa xoay vừa di chuyển tay | Yaw không giật/lệch khi rotate + move cùng lúc | **Chưa đo** | Tay thật, vặn 2 tay đồng thời di chuyển tay (V32 §7) |
| 24 | Góc cuối sau khi buông trong lúc xoay | Góc vật giữ khớp góc tay dừng | **Chưa đo** | Tay thật, xoay rồi buông giữa chừng, so góc dừng vs góc giữ (V32 §7) |
| 25 | Dấu chiều xoay (`HAND_ROTATE_SIGN = -1`) | Vặn theo chiều kim đồng hồ → vật xoay cùng chiều | **Chưa đo** | Tay thật, vặn 2 chiều, ghi chiều vật xoay (V32 §7) |
| 26 | SLB xoay + guard WF-07 trên UI thật | Xoay tới 45° ± 2° bằng tay rồi xem guard pass và tia khúc xạ hiển thị đúng | **Chưa đo** | Tay thật, WF-07 trên UI thật (V32 §7); ghi số lần thử tới đúng góc |
| 27 | Xoay vật đang cầm 2 tay (tay 1 cầm, tay 2 chụm xoay) | Vị trí vật theo tay 1 trong lúc xoay | **Chưa đo** | Tay thật, cầm 1 tay + xoay tay 2 (V32 §7) |
| 28 | Chuyển zoom ↔ xoay (2 tay xòe → chụm lại) | Đích xoay đúng vật đang nhìn | **Chưa đo** | Tay thật, zoom rồi chụm xoay ngay (V32 §7) |
| 29 ★ | Pinch gần kệ (V33) | Không toast "Đang cầm…", chỉ toast "Tay chưa chạm thiết bị nào"; pinch vật bàn gần kệ → cầm đúng vật bàn | **Chưa đo** | Tay thật, pinch gần kệ 10 lần + pinch vật bàn gần kệ (V33 §6) |
| 30 ★ | Vật đang cầm bị chuột đưa lên kệ giữa lúc cầm (V33) | Buông xuống bàn → vật ở lại bàn, tỉ lệ 1:1, không bật về kệ | **Chưa đo** | Tay thật + chuột, 5 lần lặp (V33 §6) |
| 31 ★ | Thứ tự commit-slot → commit-position trong cùng tick (V33) | Không nhấp nháy vị trí/tỉ lệ trên viewport thật | **Chưa đo** | Tay thật + mắt trên UI thật, trường hợp D-30 (V33 §6; xem thêm G-13) |
| 32 ◆ | Cảnh báo s3f trên UI thật (V34) | Học sinh đọc reason pass s3f và hiểu "nên đo lại" + nói được đo lại bằng cách nào | **Chưa đo** | UI thật, 10 học sinh đọc s3f → ≥ 8 em nói được "nên đo lại" và cách đo lại (V34 §6; xem thêm S-14) |
| 33 ◆ | b.1 trên UI thật (V34) | Học sinh hiểu "bước này chưa làm được" và chuyển sang bước 2 thay vì kẹt ở bước 1 | **Chưa đo** | UI thật, 10 học sinh mở WF-04 → ≥ 9 em sang bước 2 trong 30 giây đầu mà không hỏi giáo viên (V34 §6; xem thêm §(a) a2 — điều hướng tự do đã kiểm chứng ở tầng logic) |
| 34 ◆ | Công thức b.2 render KaTeX (V34) | `$\Delta t = t_{\text{dừng}} - t_{\text{bắt đầu}}$` hiển thị đúng chữ Việt có dấu, không ô vuông/vỡ font | **Chưa đo** | UI thật sau merge, hoặc render KaTeX thử ở local trước (V34 §6; xem thêm S-18) |
| 35 ◆ | Lab xác nhận STW leastCount (V34) | leastCount 0,01 s là độ phân giải phần cứng thật (sim 0,45 s/tick đã ghi rõ) | **Chưa xác nhận** | Đối chiếu đồng hồ bấm giây thật / tài liệu lab |
| 36 ◆ | Lab xác nhận SPH Ø20 mm (V34) | Viên bi thép SPH-0001 đường kính 20 mm (summary cũ ghi Ø28 mm đã sửa) | **Chưa xác nhận** | Đo bi thật bằng thước kẹp / đối chiếu catalog lab |
| 37 ◆ | Lab xác nhận s = 0,50 m (V34) | s = 0,50 m đúng đề bài KHTN 7 Bài 9 (hiện là "giả định theo đề bài") | **Chưa xác nhận** | Đối chiếu SGK KHTN 7 Bài 9 |

**Ghi chú về phương pháp:** Tôi không bịa bất kỳ số đo nào trong bảng trên. Mọi con số hiệu năng trong báo cáo này đều lấy từ tài liệu (ngân sách thiết kế/mục tiêu) hoặc từ code đã đọc (grep trong phiên này), và được ghi rõ là "chưa đo" khi chưa có số đo thật. Ngoài 37 mục trên, còn 1 mục kiểm bằng tay thật cho KT-02 (cầm lại/xóa vật trong lúc rơi — vòng rơi "ma" có còn dock nhầm không): mục này thuộc vòng riêng KT-02 (backlog Phiên 04 #10, V36), không đếm vào bảng 37 mục cảm giác. Thêm 1 câu hỏi kiểm chứng ở tầng logic (không phải mục đo): S-17 (rubric C-20 có trừ điểm bước b.1 không bao giờ pass không) — làm được ở local, không cần tay thật.

---

## Chờ người / máy / lab — cập nhật (so với Phiên 04 §6)

- **Chờ merge/deploy (thuộc về người dùng, hội đồng không quyết):** không đổi — code Vòng 6–34 + GĐ1–GĐ5 chỉ ở local, web vẫn Batch 1 + Vòng 1–5; đóng PR #3/#4/#5 thừa + 1 PR merge; sau merge chạy checklist đo máy thật (GĐ4 §7 — nay thêm D-32–D-37).
- **Chờ đo máy thật / tay thật / lớp thật (sau merge):** bảng 37 mục "chưa đo" (31 cũ + 6 mới ◆). Thêm vào checklist buổi đo: **kiểm WF-04 trên UI thật** (D-32–D-34, kỳ vọng: học sinh hiểu s3f + sang bước 2 + công thức render đúng) và **kiểm N-5b bằng tay thật** (châm lửa bằng tay — kỳ vọng: không làm được cho tới khi có đường tay tới quick-action); đo cảm giác xoay sau V32 (D-23–D-28); chạy trọn WF-11 bằng tay trên UI thật (D-21, kỳ vọng không đổi sau V34).
- **Chờ giáo viên / nhà trường / pháp chế:** không đổi + bổ sung: (1) duyệt INT-11 (giữ banner chờ duyệt); (2) duyệt chính sách camera bằng văn bản + mẫu đồng ý phụ huynh (N-2); (3) quy trình máy dùng chung — đóng tab/xóa dữ liệu trang web khi đổi học sinh (S-11); (4) kịch bản 2 phút đầu tiết + hướng dẫn ánh sáng/đặt máy (S-10) — nay thêm chỗ thứ 3 là hướng dẫn tiết WF-04 (b.1 "chưa làm được" + chưa hứa gì về điểm bước 1 cho tới khi S-17 có đáp án); (5) **thiết kế cử chỉ lấy đồ từ kệ (#19) và thiết kế tap → quick-action (N-5b)** — hai thiết kế này cần người quyết trước khi code, không phải việc "chờ" mà là việc "quyết".
- **Chờ lab xác nhận (bảng 31 giả định Phiên 04 + 3 mục mới D-35–D-37):** không đổi trong phiên này ngoài 3 mục mới: STW leastCount 0,01 s phần cứng thật (D-35), SPH Ø20 mm (D-36), s = 0,50 m theo SGK KHTN 7 Bài 9 (D-37). V34 không thêm giả định lab mới ngoài 3 mục này (đã sửa 2/3 trong code: STW notes + SPH summary; s vẫn là "giả định theo đề bài" chờ đối chiếu SGK).
- **Backlog dài hạn / chờ thiết kế (không phải vòng tay):** không đổi — B1 (mô hình quang học thấu kính nghiêng, WF-06), B2 (tách nhiệt kế khi bầu vượt miệng bình — chỉ khi giáo viên yêu cầu), B3 (cử chỉ rót nước cho tay, WF-10 s2) + **thiết kế dài hạn WF-04 phương án (b)** (máng + 2 cổng + beam-break + đồng hồ mịn + mô hình lăn — doc V34 §6 gạch cuối, không đếm vào bảng "chưa đo"). Lưu ý: B3 và cử chỉ lấy đồ từ kệ (#19) nay là 2 cử chỉ tay còn thiếu có tên trong hồ sơ — khi thiết kế cử chỉ kệ, nên xem chung với B3 để quy ước cử chỉ tay nhất quán (không tạo 2 họ cử chỉ khác nhau).

---

## Đề xuất gửi AI Điều hành (xếp hạng theo tác động lớp học)

1. **Giữ V35 = WF-05 bước 1 theo quyết định Phiên 04** — không có phát hiện nào trong phiên này leo hạng trên V35. V34 không làm đổi thứ tự: N-5b và cử chỉ kệ (#19) vẫn cần thiết kế trước, không chen lên trước; S-14–S-18 về WF-04 đều là chữ/kiểm chứng, không phải vòng code mới (S-14/S-15 là chữ, có thể gộp vào vòng code gần nhất chạm WF-04 hoặc vòng doc V37 — Điều hành quyết; S-17 là kiểm chứng ở tầng logic, làm ngay trong Phiên 05 bởi Kỹ thuật/Chuyên môn, không chiếm vòng).
2. **Giữ thứ tự N-5b (#18) trước, cử chỉ lấy đồ từ kệ #19 (kèm sửa N-6) sau** — xem §(d): V34 không đổi gì trong cán cân hai mục; thiết kế N-5b cho ra quy ước tap dùng chung rồi cử chỉ kệ kế thừa. Bất đồng Phiên 04 §5.7 (ưu tiên "số workflow mở khóa ở bước đầu" thì đổi thứ tự) vẫn giữ nguyên, chưa có bằng chứng mới giải quyết.
3. **Đưa D-32–D-37 vào checklist buổi đo sau merge (S-13):** viết tiêu chí pass/fail trước cho từng mục (vd. D-32: 10 học sinh đọc s3f → ≥ 8 em nói được "nên đo lại" và cách đo lại; D-33: 10 học sinh mở WF-04 → ≥ 9 em sang bước 2 trong 30 giây đầu mà không hỏi giáo viên); ưu tiên đo D-32–D-34 cùng đợt với D-23–D-31 vì chúng cùng quyết định "chữ trong app có dạy được không".
4. **Kiểm chứng S-17 ngay trong Phiên 05 (không chiếm vòng):** Kỹ thuật/Chuyên môn đọc đường tính điểm + chạy fixture WF-04 b.1 fail → xem điểm. Nếu xác nhận có trừ điểm thì S-17 leo lên NGHIÊM TRỌNG và cần vòng sửa trước khi dạy WF-04 trên lớp; nếu không trừ thì hạ xuống ghi chú. Đây là câu hỏi duy nhất trong phiên này có thể đổi mức nghiêm trọng mà không cần tay thật.
5. **Cập nhật S-10 (doc, không code) cùng vòng doc V37:** 2 chỗ sau V33 + chỗ thứ 3 mới (hướng dẫn tiết WF-04, chưa hứa gì về điểm bước 1). Nếu V37 lại bị dời thì tách 3 cập nhật này thành 1 doc nhỏ đi kèm đợt merge, không chờ vòng doc đầy đủ.
6. **Sau merge, đo 1 buổi trên máy trường + tay học sinh thật** (N-3; 37 mục "chưa đo", ưu tiên D-23–D-34 mới + kiểm N-5b bằng tay thật) — chặn mọi tuyên bố "đạt". Nhắc lại: không tuyên bố nào về cảm giác kệ/xoay/WF-04 được đưa ra trước buổi đo này, dù V33/V34 đã đóng ở tầng logic.

*— Hết báo cáo 04-ung-dung. AI Ứng dụng đóng góp, Phiên 05, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.*
