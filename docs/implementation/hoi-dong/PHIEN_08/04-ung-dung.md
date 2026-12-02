# BÁO CÁO ĐÁNH GIÁ — AI ỨNG DỤNG ĐÓNG GÓP, PHIÊN 08

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–37 + Iron Man GĐ1–GĐ5 (sau V37, ở tầng logic, chưa lên web). Checkpoint theo parent kiểm chứng độc lập ~22:10: tsc 0, build 0, chunk chính **1.001.898 B**, battery **73/73 script exit 0, 0 FAIL, 1 SKIP** (i18n N10), script V37 **46/0/0**, i18n **260/0/1**. V37 là vòng doc + render S-18.
**Phương pháp:** chỉ đọc + đánh giá, không sửa code/script/doc, không git/push/merge; mọi phát hiện dưới đây đều đối chiếu code/doc thật bằng grep/đọc file. Chưa có đo tay thật/máy thật/lớp thật trong phiên này — chỗ nào chưa đo thì ghi "chưa đo".

## 0. Kết luận tổng thể

Hai file mới của V37 đúng hướng và phần lớn đúng sự thật so với code: ma trận ghi đúng cả 2 đáp án V36 đổi kèm giới hạn UD-07-S-1, tài liệu giáo viên nói đúng 4 cập nhật S-10 (kệ/chuột, N-5b, WF-04/S-17, cầm lại). Nhưng có 3 điểm giáo viên sẽ dùng sai nếu đọc nguyên văn: (1) học sinh WF-04 **không bao giờ thấy** cảnh báo Δt ≤ 0,90 s ở đâu trong UI thường — cảnh báo chỉ nằm trong code; (2) ma trận WF-04 b.3 viết lại cụm "bi tới đích" mà V37 vừa dọn sạch khỏi code; (3) tiêu đề b.3 mới của V37 chứa `$\Delta t$` nhưng card render tiêu đề dạng plain text — một ca S-18 tiềm ẩn mới do chính V37 tạo ra. Không phát hiện nghiêm trọng mới nào từ 2 file mới; N-5b, N-6, N-2, N-3/N-4 còn nguyên 100%; bảng "chưa đo" vẫn 42 mục, 0 đã đo.

## 1. Phát hiện

### 1.1 Nghiêm trọng (1 — kế thừa, còn nguyên)

**UD-08-N-1 — Chưa lên web: phạm vi nay là Vòng 6–37 + GĐ1–GĐ5.**
- Vị trí: toàn bộ bản sao chạy thử (local). Bằng chứng: doc V37 `INTL_VONG37_DOC.md` §6 mục 4 — "Vòng 6–37 + GĐ1–GĐ5 vẫn ở bản sao local, chưa đẩy lên GitHub; web hiện tại vẫn Batch 1 + Vòng 1–5 (PR #7 đã merge)". Hai file mới tự ghi rõ "chưa lên web" và "chưa chốt tới sau buổi đo D-23–D-28" — đã khai báo trung thực, nhưng toàn bộ tài liệu giáo viên mới vẫn chỉ là giấy cho tới khi merge/deploy. Thuộc về người dùng (hội đồng không quyết chuyện đẩy code).

### 1.2 Nên sửa (10)

**UD-08-S-1 — Học sinh WF-04 không thấy cảnh báo Δt ≤ 0,90 s ở bất kỳ mặt UI thường nào — cảnh báo s3f chỉ tồn tại trong code.**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:480` (reason s3f: "Cảnh báo: Δt chỉ 1–2 tick (≤ 0,90 s) nên độ không đảm bảo tương đối ≥ ~29%…").
- Bằng chứng: card hướng dẫn chỉ render cho workflow thí điểm — `src/components/panels/guidePilotConfig.ts:24–31` (chỉ WF-08/WF-01/WF-12), `src/three-runtime/LabViewport3D.tsx:13535–13538` (chỉ render khi có `guideNextAction` từ luồng pilot); WF-04 không phải pilot nên không có card. `src/components/modals/GradeReportModal.tsx`: grep `reason` = 0 trúng — modal điểm không hiện lý do guard. LabEventLog chỉ ghi từ luồng pilot (`LabViewport3D.tsx:11738–11757`). Kết quả: học sinh làm WF-04 bấm Δt = 0,45 s, pass, tính ra v — không thấy cảnh báo nào về độ không đảm bảo ~29% hay sai số phản ứng bấm tay, dù chuỗi s3f viết rất kỹ.
- Hệ quả: doc V37 §7.1 ghi "cảnh báo s3f đứng trước số liệu" chỉ đúng ở tầng chuỗi, không đúng ở tầng học sinh thấy. Tài liệu giáo viên `HUONG_DAN_GIAO_VIEN_TAY.md` §2.3 cũng không nhắc giáo viên phải nói miệng cảnh báo này.
- Đề xuất: (a) trước mắt, thêm 1 câu vào `HUONG_DAN_GIAO_VIEN_TAY.md` §2.3: "Cảnh báo Δt ≤ 0,90 s hiện không hiện trên màn hình học sinh — giáo viên nói miệng khi thấy học sinh bấm Δt nhỏ"; (b) về lâu dài, khi WF-04 được đưa vào pilot hoặc có mặt hiển thị lý do bước thì mới surface s3f (kèm ràng buộc S-17 — không tách vòng riêng ở đây).

**UD-08-S-2 — Tiêu đề b.3 mới của V37 chứa `$\Delta t$` nhưng card render tiêu đề dạng plain text — ca S-18 tiềm ẩn mới.**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:429` (`titleVi: 'Bước 3: Bấm giờ bằng tay và ghi nhận khoảng thời gian $\\Delta t$'`) và `:430` (titleEn tương tự); `src/components/panels/GuideNextActionCard.tsx` — `stepTitle` dùng `t('guide.stepTitle', {title})` (plain, không `RichMathText`), pill "xong bước" cũng dùng title plain qua `t('guide.doneStepPill', doneStep)`.
- Bằng chứng: V37 sửa render S-18 chỉ bọc `{instruction}` (`:230`) và `{hintText}` (`:237`) — tiêu đề và động từ hành động vẫn plain. Kiểm tra: grep `titleVi: '[^']*\$` toàn `ExperimentWorkflows.ts` chỉ trúng đúng 2 chỗ — WF-04 b.3 `:429` (mới, V37) và WF-07 b.3 `:734` (`$r$`, `$n$` — có từ trước). Không có `$` nào trong `suggestedActionVi` hay trong tiêu đề các workflow thí điểm (WF-08/WF-01/WF-12) — nên hôm nay chưa học sinh nào thấy nguyên mã ở tiêu đề.
- Hệ quả: ngay khi WF-04 (hoặc WF-07) được đưa vào pilot, tiêu đề bước sẽ hiện nguyên `$\Delta t$` trên card — đúng lỗi S-18 vừa sửa ở 2 chỗ kia.
- Đề xuất: vòng nào chạm card hoặc đưa WF-04 vào pilot thì xử lý 1 trong 2 cách — rẻ nhất: bỏ `$…$` khỏi tiêu đề bước (tiêu đề là heading, không phải chỗ đặt công thức; viết "delta t" hoặc "Δt" dạng Unicode như instruction b.2 đã làm); hoặc bọc `stepTitle`/pill title bằng `RichMathText`.

**UD-08-S-3 — Hint s3b và s3c vẫn dạy "thả viên bi", mâu thuẫn trực tiếp với suggestedAction mới "Bỏ qua việc thả bi".**
- Vị trí: `src/experiments/ExperimentWorkflows.ts:455` (hint s3b: "Bấm Bắt đầu trên đồng hồ bấm giây rồi thả viên bi, bấm Dừng ở mốc kết thúc do em tự quy ước"), `:458` và `:472` (hint s3c, lặp 2 lần: "Bấm lại đồng hồ bấm giây rồi thả lại viên bi").
- Bằng chứng: doc V37 §7.6 chỉ liệt kê `:455` là "còn sót" — bỏ lọt `:458/:472`. Viên bi SPH-0001 là instance tĩnh đặt trên bàn, không có máng để thả lăn, không có vạch đích/mốc kết thúc (chính lý do V37 sửa tiêu đề b.3). Học sinh đọc hint sẽ làm 1 trong 2 việc sai: thả bi rơi tự do khỏi bàn rồi bấm giờ việc khác, hoặc đi tìm "mốc kết thúc" không tồn tại. Mâu thuẫn nội bộ cùng một bước: suggestedAction `:435` bảo "Bỏ qua việc thả bi", hint s3b bảo "thả viên bi".
- Đề xuất: sửa cả 3 chỗ (không chỉ `:455`): s3b → "Bấm Bắt đầu trên đồng hồ bấm giây, bấm Dừng khi em tự quy ước hết khoảng thời gian cần đo"; s3c → "Bấm lại đồng hồ bấm giây (Bắt đầu rồi Dừng) để đo lại Δt". Gộp vào vòng nào chạm chữ WF-04 tiếp theo; không tách vòng riêng.

**UD-08-S-4 — Ma trận WF-04 b.3 viết lại cụm "bi tới đích" mà V37 vừa xác nhận là không tồn tại.**
- Vị trí: `docs/implementation/MA_TRAN_WF_TAY.md` §1, hàng WF-04 b.3: "Thả viên bi bằng tay (cầm bi rồi buông) nằm trong khả năng tay đã có, nhưng 'bấm Dừng đúng lúc bi tới đích' lại là nút bấm như b.2."
- Bằng chứng: doc V37 §7.1 (grep xác nhận): "tới đích" = 0 trúng trong toàn bộ `src/`; instruction b.3 thật (`ExperimentWorkflows.ts:431`) chỉ nói "Đặt viên bi thép SPH-0001 lên bàn… bấm Bắt đầu/Dừng" — đặt lên bàn, không thả lăn, không có đích. Hàng ma trận này mô tả một sự kiện không tồn tại, đúng lỗi V37 vừa sửa ở tiêu đề b.3.
- Đề xuất: viết lại hàng b.3 theo instruction thật: "Đặt bi lên bàn rồi bấm giờ bằng tay thì được; bấm Bắt đầu/Dừng trên đồng hồ là nút bấm — tay chưa có đường nào tới nút vật (tương tự N-5b). Không có sự kiện thả lăn hay mốc đích."

**UD-08-S-5 — Tài liệu giáo viên §2.4 (giới hạn cầm lại UD-07-S-1) thiếu 3 dữ kiện giáo viên cần để giải thích cho học sinh.**
- Vị trí: `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md` §2.4.
- Đối chiếu với quyết định Phiên 07 §1.3.4(1) (ghi "chụm lại ngay tại chỗ vật đang rơi" + giới hạn bán kính): §2.4 có tiêu đề đúng và có "(20 cm)", nhưng (a) **không ghi con số 300 ms** — chỉ viết "trong tích tắc"; (b) **không nói rõ app không báo gì** khi chụm trượt ("chụm lại không ăn, vật rơi tiếp" — giáo viên không biết là im lặng hoàn toàn, không toast); (c) **không có ví dụ định lượng** (buông từ cao ~30 cm → vật rơi ≈ 0,44 m, hiệu dụng ≈ 0,22 m > 0,2 m). Ma trận `MA_TRAN_WF_TAY.md` §2a có đủ cả 3 dữ kiện — nhưng giáo viên trong tiết đọc tài liệu giáo viên, không đọc ma trận. Câu đầu §2.4 ("Buông vật rồi chụm lại trong tích tắc thì vật ở yên trong tay") còn nói quá: chỉ đúng khi vật còn trong 20 cm — điều kiện này chỉ xuất hiện ở câu sau.
- Đề xuất: sửa §2.4 thành: "Chụm lại trong 300 ms sau khi buông và vật còn trong 20 cm thì vật ở yên trong tay. Buông từ cao (~30 cm) rồi mới chụm: vật đã rơi ≈ 0,44 m, ngoài tầm 20 cm nên chụm không ăn, vật rơi tiếp — và app không báo gì lúc đó, không phải tay hỏng. Dặn học sinh chụm ngay khi vừa buông, hoặc buông sát mặt bàn."

**UD-08-S-6 — Ma trận đếm "13/15 workflow chưa rà xong" mâu thuẫn với chính ghi chú của nó về WF-11.**
- Vị trí: `docs/implementation/MA_TRAN_WF_TAY.md` §1 (đếm cuối bảng) và câu "Chỉ WF-04 (3 dòng) và WF-11 s1 có đáp án tầng logic đầy đủ."
- Bằng chứng: WF-11 chỉ được rà s1; b.2 (châm lửa — chính là N-5b) và b.3 (theo dõi nhiệt độ) chưa rà. Đếm "13/15 chưa rà xong" tính WF-11 vào nhóm đã xong, trong khi workflow này mới xong 1/3 bước. Số thật: chỉ 1/15 workflow rà xong toàn bộ (WF-04), WF-11 mới xong s1 → 14/15 chưa rà xong toàn bộ.
- Đề xuất: sửa thành "14/15 workflow chưa rà xong toàn bộ (WF-11 mới xong bước s1)" hoặc giữ 13/15 nhưng ghi rõ "WF-11 tính theo s1".

**UD-08-S-7 — Câu cam kết camera ở đầu tiết nói quá sự thật kỹ thuật.**
- Vị trí: `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md` §1, phút 0–0:30: "Camera chỉ nhận diện bàn tay, không quay mặt các em, không gửi ảnh đi đâu."
- Bằng chứng: camera thu toàn bộ khung hình (mặt có thể lọt vào khung); code chỉ dùng landmark tay và xử lý on-device — `src/hand-tracking/HandTrackingController.ts:32–33,74` (WASM local trước, fallback CDN jsdelivr cho code thư viện; fetch duy nhất là `HEAD` kiểm tra file local `:53`, không upload ảnh). "Không gửi ảnh đi đâu" là đúng; "không quay mặt" là sai theo nghĩa đen — camera vẫn quay, chỉ là không dùng/không gửi hình mặt.
- Đề xuất: đổi thành: "Camera chỉ dùng để nhận diện bàn tay; hình ảnh xử lý ngay trên máy này, không gửi đi đâu. Ai không muốn bật camera thì dùng chuột." Tránh để học sinh/phụ huynh bắt bẻ câu "không quay mặt".

**UD-08-S-8 — Tài liệu giáo viên §3 viết "giữ banner chờ duyệt" cho INT-11 — không có banner nào như vậy trong app.**
- Vị trí: `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md` §3: "Duyệt INT-11: giữ banner chờ duyệt; chưa dùng tay trong tiết chính thức cho tới khi giáo viên/nhà trường duyệt."
- Bằng chứng: INT-11 trong code là modal bảng đối chiếu chương trình GDPT 2018 ↔ NGSS (`src/App.tsx:148, :322, :6719`; `src/components/modals/CurriculumMapModal.tsx:2`) — không phải banner, không có trạng thái "chờ duyệt" nào trong app; grep "chờ duyệt" toàn `src/` chỉ trúng banner lỗi tải catalog (`App.tsx:566`, không liên quan).
- Đề xuất: viết lại: "Duyệt INT-11: bảng đối chiếu chương trình (GDPT 2018 ↔ NGSS) cần giáo viên duyệt nội dung trước tiết chính thức dùng tay."

**UD-08-S-9 — S-18 còn 1 mặt chưa sửa: nhật ký sự kiện (LabEventLog) vẫn render lý do guard dạng plain text.**
- Vị trí: `src/components/modals/LabEnvironmentSpecModal.tsx:118–137` (`renderLogSummary` — reason dịch qua `t()` rồi chèn thẳng vào chuỗi, không qua `RichMathText`; fallback `:135` render `{log.summaryVi}` plain).
- Bằng chứng: reason pilot chứa `$…$` thật — WF-12 s2f (`ExperimentWorkflows.ts`, `$U_R = …$`), WF-12 s3f (`$U_R/I = 10,0\\,\\Omega$`), WF-01 s2c/s3c/s4c (`$m…$`). Mặt này chỉ lộ trong tab nhật ký của modal thông số (không phải luồng học sinh chính), nên mức thấp.
- Đề xuất: vòng nào chạm modal này hoặc S-18 thì bọc phần reason trong `renderLogSummary` bằng `RichMathText`; không tách vòng riêng.

**UD-08-S-10 — Doc V37 tự có 2 drift nhỏ ngay trong bảng checkpoint của chính nó.**
- Vị trí: `docs/implementation/INTL_VONG37_DOC.md:15` (§0: "`verify-i18n` | exit 0 (256 PASSED)") mâu thuẫn §7.5 cùng file (260 PASSED, 0 FAILED, 1 SKIPPED — số parent kiểm chứng ~22:10 cũng là 260/0/1); §9.3 ghi "thực tế 12 file-dòng" mâu thuẫn §7.1 "3 dòng" cho cùng việc sửa chữ WF-04.
- Đề xuất: Tổng quan ghi nhận vào hồ sơ Phiên 08; sửa §0 thành 260 và làm rõ §9.3 đếm "12 file-dòng" là đếm theo cách nào (hay sửa thành 3 dòng).

### 1.3 Ghi chú (7)

**UD-08-G-1 — N-5b, N-6, N-2, N-3/N-4 còn nguyên 100% sau V37 (kiểm lại bằng code thật).**

| Mục | Trạng thái sau V37 | Bằng chứng kiểm lại trong phiên này |
|---|---|---|
| N-5b (châm lửa bằng tay) | Còn nguyên | `src/hand-tracking/`: grep `quick` = 0 trúng; nhánh `tap` (`handSession.ts`, `if (event.type === 'tap')`) chỉ `select-instance` / `dispatch-neural-modal`, `if (!target) return { state, effects: [] }`; `toggle-burner-flame` chỉ tồn tại ở `App.tsx:5371` và `LabViewport3D.tsx:266, :16177` (đường chuột). V37 không chạm nhánh này (chỉ sửa comment). |
| N-6 (tap vật kệ im lặng) | Còn nguyên | Như trên: tap lên vật kệ → `findNearestHandTarget` bỏ qua slot kệ → `!target` → effects rỗng, không toast. Gộp vào vòng cử chỉ kệ #19 như đã quyết. |
| N-2 (đồng ý camera theo phiên + checkbox phụ huynh) | Còn nguyên | `src/packaging/cameraConsent.ts:14` (`ol3d_camera_consent_v1`), `:44` cờ `{ v: 1, consentedAt }` localStorage vĩnh viễn, không hạn theo phiên; comment `:11` ghi rõ giới hạn máy dùng chung. V37 không chạm file này. |
| N-3/N-4 (cổng 2 tay, máy yếu) | Còn nguyên | `handMath.ts:941–943` gate 40 ms / 5.000 ms; `:1255` nấc cuối 150 ms; `:1261–1262` 240×180; `vi.ts:314` toast "máy yếu" không đổi dòng. Không có đo thật nên vẫn không biết bao nhiêu máy trường qua cổng 40 ms. |
| N-5a (A2) | Còn hiệu lực | Lọc kệ/ẩn trong `findNearestHandTarget` không đổi sau V37; tay vẫn báo "Tay chưa chạm thiết bị nào" thay vì cầm giả. |

**UD-08-G-2 — Hai đáp án V36 đổi đã ghi ĐÚNG trong ma trận (kèm giới hạn UD-07-S-1).**
- (a) `MA_TRAN_WF_TAY.md` §2a: "vật ở yên trong tay, 0 commit-position/dock/commit-slot sau lúc cầm lại" + giới hạn bán kính 20 cm (`handSession.ts:305` `bestD = 0.2`) + tính toán "0,5 × 9,81 × 0,3² ≈ 0,44 m; hiệu dụng ≈ 0,22 m > 0,2 m" — kiểm lại số học: 0,5 × 9,81 × 0,09 = 0,44145 ≈ 0,44 m, đúng. (b) §2b: "không trượt về phía kệ trong lúc rơi, slot `'bench'` từ tick đầu" — khớp cơ chế V36 (`commit-slot` tick rơi đầu tiên, chỉ 1 lần). Phân biệt UD-07-G-2 cũng ghi đúng: vật tụt xuống một chút trước khi cầm lại thành công là vật lý đúng, không phải lỗi. Số check "77 PASSED"/"16 check" lấy theo doc V36, không đếm lại trong phiên này.

**UD-08-G-3 — Chữ WF-04 sau V37, từ góc học sinh (đọc `ExperimentWorkflows.ts:429–435, :455, :480/:482` + `vi.ts:379/:381`).**
- Đúng như doc V37 §7.1: s3d/s3f có "(chưa kể sai số phản ứng bấm tay)" (`:480/:482`, `vi.ts:379/:381`); "tới đích"/"quãng đường dài hơn" = 0 trúng trong `src/`; tiêu đề b.1 "(chưa có trong app)" đứng trước tên thiết bị (`:381`); concept b.2/instruction b.3 đã trung thực ("tự quy ước mốc", "chưa đo chuyển động thật của viên bi"). Học sinh đọc instruction b.3 (`:431`) hiểu được "đo bằng đồng hồ bấm giây" và "Δt là thời gian bấm tay" — phần này đạt. Nhưng cảnh báo Δt ≤ 0,90 s thì học sinh không thấy (xem UD-08-S-1), và hint s3b/s3c vẫn dạy thả bi (xem UD-08-S-3). Tiêu đề b.3 mới (`:429`) bỏ được "Thả viên bi" nhưng đưa `$\Delta t$` vào tiêu đề (xem UD-08-S-2).

**UD-08-G-4 — S-18 sau V37: người hưởng lợi thật là workflow thí điểm, không phải WF-04.**
- Đã sửa đúng: `GuideNextActionCard.tsx:23` (+1 import `RichMathText`), `:230` instruction và `:237` hintText qua `RichMathText`. Nạn nhân thật trên card là WF-12 (instruction b.1 `:1214` `$R = 10\\,\\Omega$`, b.2 `$R$`, b.3 `$I$`; reason s2f/s3f chứa `$…$`) và WF-01 (reason pass `:169/:189/:211` chứa `$m…$`) — nay render đúng. Lý do gộp "sửa chữ WF-04 mà không sửa renderer thì s3f vẫn hiện nguyên mã" đã được đính chính là sai (WF-04 không phải pilot; đính chính đã ghi trong `04-ung-dung.md` Phiên 07) — quyết định giữ render S-18 trong V37 vẫn đúng vì pilot thật sự cần, chỉ đổi bằng chứng. D-34 (KaTeX `\text{}` tiếng Việt có dấu) vẫn **chưa đo**; tiêu đề b.3 mới không ảnh hưởng D-34 (không có `\text{}` có dấu).

**UD-08-G-5 — Bảng "chưa đo": vẫn 42 mục, 0 đã đo; V37 không thêm, không bớt mục nào.**
- 40 mục chốt Phiên 06 + D-41/D-42 từ doc V36 §4 = 42; V37 là vòng doc nên không phát sinh mục đo lớp học nào. Hai thứ V37 để lại chưa có số D: (a) câu hỏi mở doc V37 §7.5 — vì sao probe N9 skip ở V36 (nay đã pass thật, +4 PASS) — đây là bí ẩn harness, không phải mục đo lớp học, không đưa vào bảng 42; (b) doc V37 §9.4 — kiểm bằng mắt render KaTeX trong card trên browser thật sau merge — là việc kiểm sau merge chưa có số D, đề xuất Điều hành ghi nhận và đánh số (không tự đặt số D mới trong báo cáo này).
- Các mục "chờ tay thật / máy thật / giáo viên / lab" còn nguyên sau V37, đưa vào biên bản: D-23–D-31 (xoay WF-07, cầm/buông, trượt kệ — gồm D-31 tiêu chí mở rộng), D-32–D-37 (WF-04 phương án b, lab), D-38–D-40 (WF-05, nút quick-action), D-41 (cầm lại < 300 ms + trường hợp biên buông từ cao, tỉ lệ trượt/10 lần), D-42 (buông 2 vật cầm lại 1), D-34 (KaTeX `\text{}` có dấu trên UI thật), N-2/V39 (nhà trường duyệt văn bản + checkbox phụ huynh), INT-11 (giáo viên duyệt bảng đối chiếu chương trình), xác nhận lab (bảng 32 giả định + #32), merge/deploy (quyết định người dùng).

**UD-08-G-6 — Hai điểm trong tài liệu giáo viên đã kiểm chứng là ĐÚNG, ghi nhận để khỏi sửa oan.**
- "Giữ tay yên ~0,5 s" khi hiệu chuẩn: đúng — `HandCameraPanel.tsx:991` thu 15 mẫu cỡ tay (~0,5 s ở 30 fps). "Thả lệch quá 5 cm thì cốc rơi xuống bàn": đúng — `gauzeSnap.ts:48` `GAUZE_SNAP_XZ_THRESHOLD_M = 0.05`. Câu S-17 ở §2.3 ("bỏ qua b.1… mất đúng 1/3 điểm WF-04 nếu chấm theo rubric hiện tại") viết đúng và có trách nhiệm ("giáo viên đừng hứa trước với học sinh"). Chưa kiểm chứng được trong phiên này: câu "Tay run bị từ chối thì bấm lại" (§1) — code đã đọc chỉ thấy nút hiệu chuẩn khóa khi chưa thấy tay, không thấy ngưỡng loại mẫu run; ghi là chưa kiểm chứng, không kết luận sai.

**UD-08-G-7 — Rào cản triển khai sau V37: không điểm nào thay đổi.**
- Merge/deploy vẫn chờ quyết định của người dùng (hội đồng không quyết; doc V37 §6 mục 4 ghi rõ web vẫn Batch 1 + Vòng 1–5). Máy yếu: hằng số cổng/degrade không đổi (xem G-1), 0 đo thật. Ánh sáng lớp học: vẫn nằm trong bảng chưa đo, 0 đã đo. Pháp lý camera (Nghị định 13/2023): N-2 còn nguyên, chờ V39 (code) + nhà trường duyệt văn bản (việc chờ người); tài liệu giáo viên §3 đã ghi đúng giới hạn này và tự nhận "không phải tư vấn pháp lý".

## 2. Trả lời 2 câu hỏi trọng tâm của nhiệm vụ

**2 đáp án V36 đổi đã ghi đúng chưa?** Đúng cả hai, kèm giới hạn UD-07-S-1 trong ma trận §2a/§2b (xem G-2). **Giới hạn UD-07-S-1 đã vào tài liệu giáo viên chưa?** Đã vào (§2.4, chỗ thứ 4 của S-10) nhưng chưa đủ rõ để giáo viên giải thích — thiếu con số 300 ms, thiếu "app không báo gì", thiếu ví dụ 0,44 m (xem S-5). **Có hứa hẹn quá mức về tay không?** Không thấy câu nào hứa "lấy đồ từ kệ bằng tay" — ma trận ghi "không làm được bằng tay — cần chuột" cho mọi workflow, tài liệu giáo viên §1/§2.1 nói rõ tay không cầm được đồ trên kệ. Chỗ hứa hẹn quá mức duy nhất nằm ở WF-04 b.3 ("thả bi"/"tới đích", xem S-4) và câu đầu §2.4 (xem S-5).

---

**Tài liệu giáo viên mới có dùng được thật trong lớp chưa?** Chưa — không phải vì viết sai nhiều, mà vì nó mô tả tính năng chưa lên web (UD-08-N-1) và chưa từng thử trong lớp thật (tự ghi "chưa chốt tới sau buổi đo D-23–D-28"); sau khi sửa 5 điểm S-4/S-5/S-6/S-7/S-8 thì dùng được làm bản nháp chuẩn bị tiết, vẫn phải kiểm lại bằng tay thật sau merge trước tiết đầu tiên.
**Ưu tiên ứng dụng lớn nhất lúc này:** đưa V38–V39 xong rồi quyết merge/deploy — vì mọi tài liệu lớp học (ma trận, hướng dẫn giáo viên, cảnh báo s3f) chỉ có giá trị khi code tới được tay học sinh; song song, lấp khoảng trống "học sinh không thấy lý do bước" (S-1) trước khi WF-04 vào pilot, nếu không cảnh báo đo lường và cả S-17 sẽ tiếp tục vô hình với người học.
