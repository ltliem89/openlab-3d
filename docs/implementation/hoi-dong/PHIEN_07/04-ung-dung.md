# BÁO CÁO ĐÁNH GIÁ — AI ỨNG DỤNG ĐÓNG GÓP, PHIÊN 07

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–36 + Iron Man GĐ1–GĐ5 (sau Vòng 36, ở tầng logic, chưa lên web). Checkpoint theo doc V36 §3 (parent đã kiểm chứng lại): script mới `scripts/verify-vong36-kt02-s4.ts` **77 PASSED**, tsc 0, build 0, battery **72/72 script xanh**, chunk chính **1.001.898 B** (trần 1.048.576 B, dư 46.678 B).
**Lưu ý phương pháp:** phiên này parent điều phối trực tiếp 4 đánh giá viên độc lập (khôi phục đúng điều lệ §2 bước 1 sau lệch quy trình Phiên 06). Báo cáo này là vai Ứng dụng, làm việc riêng, chỉ đọc + đánh giá logic/doc, **không sửa code/script/doc, không git/push/merge, không bịa kết quả đo trên máy thật/tay thật/lớp thật** (chưa đo thì ghi "chưa đo"). Các số checkpoint (tsc/build/battery/chunk) lấy từ doc V36 §3 đã được parent kiểm chứng; phiên này không chạy lại battery, chỉ chạy lại 1 kiểm định KaTeX (xem UD-07-S-3) và grep/đọc code thật cho mọi phát hiện dưới đây.

## 0. Kết luận tổng thể

Vòng 36 sửa đúng 2 lỗi tầng tay ở tầng logic: buông rồi chụm lại < 300 ms thì vật không còn bị vòng rơi "ma" commit/dock/đổi slot oan; vật slot kệ buông xuống bàn thì `commit-slot` phát ngay tick rơi đầu tiên nên không còn trượt về phía kệ trong lúc rơi. Cả hai đều còn lại đúng một việc: **kiểm bằng mắt trên tay thật sau merge** (D-41/D-42 mới + D-31 mở rộng tiêu chí). Có 1 phát hiện mới ở góc lớp học: cửa sổ cầm lại 300 ms chỉ là điều kiện cần — cầm lại còn bị chặn bởi bán kính 20 cm quanh vật đang rơi, nên buông từ cao rồi chụm lại tại chỗ cũ có thể trượt trong im lặng (UD-07-S-1). S-18 phần 2 đã kiểm độc lập lại bằng code thật: `GuideNextActionCard` vẫn 0 `RichMathText`, reason chứa `$…$` vẫn hiện nguyên mã ở cả 2 ngôn ngữ — giữ đề xuất gộp V37 theo ngoại lệ đã chấp nhận. N-5b, N-6, N-2, N-3/N-4 còn nguyên 100%. Bảng "chưa đo" nay là **42 mục, 0 mục đã đo**.

## 1. Phát hiện

### 1.1 Nghiêm trọng (6 — tất cả kế thừa, còn nguyên sau V36)

**UD-07-N-1 — Chưa lên web (UD-N-1): phạm vi nay là Vòng 6–36 + GĐ1–GĐ5.**
- Vị trí: toàn bộ bản sao chạy thử (local). Bằng chứng: doc V36 §3 — V36 thêm 195 B chunk (1.001.703 → 1.001.898 B) + 1 script verify mới vào bản local, không thêm một tính năng nào lên web. Mọi tuyên bố về V36 phải kèm hậu tố "(ở tầng logic, chưa lên web)". Thuộc về người dùng (merge/deploy), hội đồng không quyết.

**UD-07-N-2 — N-2: đồng ý camera theo phiên + checkbox phụ huynh còn nguyên (chờ V39).**
- Vị trí: `src/packaging/cameraConsent.ts:14` (`CAMERA_CONSENT_KEY = 'ol3d_camera_consent_v1'`), `:44` (cờ `{ v: 1, consentedAt }` ghi localStorage, không có hạn theo phiên, không tự xóa khi đổi học sinh); `:11` comment ghi rõ giới hạn: "KHÔNG phải chính sách phía máy chủ — học sinh mở trên máy khác vẫn bật được camera". V36 không chạm file này (grep "Vòng 36" trong `src/` chỉ trúng `handSession.ts`, `App.tsx` và 1 dương tính giả ở `vi.ts:1410` "Vòng 360°" — xem UD-07-G-4). Không có checkbox phụ huynh, không có cờ theo phiên. Phạm vi V39 còn đúng.

**UD-07-N-3 — Chưa có số đo tay thật / máy thật (bảng "chưa đo" nay 42 mục, 0 mục đã đo).**
- Đếm lại: 40 mục chốt Phiên 06 + **2 mục mới D-41/D-42 từ doc V36 §4** = **42 mục, 0 mục đã đo** (xem §3). Không mục nào được đo trong phiên này (không có máy thật/tay thật trong phiên). Lưu ý: mục kiểm bằng tay thật cho KT-02 mà Phiên 06 §6 để ngoài bảng 40 ("không đếm vào bảng 40 mục") nay đã được đưa vào bảng dưới dạng D-41/D-42 — không còn mục tay thật nào nằm ngoài bảng.

**UD-07-N-4 — Máy yếu bị loại khỏi tính năng 2 tay (N-4) còn nguyên — không đổi một dòng hằng số nào sau V36.**
- Vị trí (đọc lại trong phiên này): `src/hand-tracking/handMath.ts:941–943` — cổng 2 tay `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`; `:1254–1255` — nấc cuối `HAND_ULTRA_DEGRADE_MEDIAN_MS = 150`; `:1261` — `HAND_ULTRA_RESOLUTION_WIDTH = 240` (240×180, 15 Hz); `src/i18n/vi.ts:314` — toast `handWeakMachine: 'Máy yếu — đã giảm chất lượng nhận diện tay (240×180, 15 Hz)'` (đúng số dòng Phiên 04 đã trích, không trôi). Chưa có đo thật nên không biết bao nhiêu máy trường qua được cổng 40 ms — vẫn là câu hỏi mở lớn nhất về triển khai (N-3/N-4).

**UD-07-N-5b — Châm lửa bằng tay (N-5b) còn nguyên 100%.**
- Vị trí: `src/hand-tracking/` — grep `quick` / `toggle-burner-flame` = **0 trúng** (kiểm lại trong phiên này, không đổi sau V36). Nhánh `tap` (`handSession.ts:745–773`) chỉ làm 2 việc: chọn vật (`select-instance`) hoặc mở modal mạng chỉ dẫn khi đã chọn rồi (`dispatch-neural-modal`) — không có đường nào tới quick-action. Châm lửa đèn cồn bằng tay vẫn bắt buộc chuột. Thứ tự N-5b (#18) trước cử chỉ kệ (#19) vẫn giữ.

**UD-07-N-6 — Tap lên vật kệ im lặng (UD-N-6) còn nguyên.**
- Vị trí: `findNearestHandTarget` (`handSession.ts:292–335`) bỏ qua vật trên kệ ở `:308` (`if (inst.instanceState.attachmentSlot === 'shelf') continue;`); nhánh `tap` (`:745–773`) không có nhánh nào xử lý vật kệ — `if (!target) return { state, effects: [] };` ở `:757` nghĩa là tap lên vật kệ = **không gì xảy ra, không toast, không giải thích**. Hồi quy giao tiếp do V33 còn nguyên. Giữ gộp vào vòng cử chỉ kệ #19 (kèm toast giải thích + quy ước tap), không tách vòng riêng.

### 1.2 Nên sửa (5 — 1 mới, 4 kế thừa)

**UD-07-S-1 (MỚI) — Cửa sổ cầm lại 300 ms chỉ là điều kiện cần: cầm lại còn bị chặn bởi bán kính 20 cm quanh vật đang rơi.**
- Vị trí: `src/hand-tracking/handSession.ts:305` (`bestD = 0.2` — chỉ cầm/chạm vật trong bán kính 20 cm quanh con trỏ tay, cao ×0,5), `:322–340` (nhánh cầm lại: chỉ chạy khi `nowMs - lastReleased.atMs < HAND_REGRAB_WINDOW_MS` **và** vật vừa buông còn trong 0,2 m hiệu dụng: `if (dLast < 0.2) return lastInst;`); `src/hand-tracking/handMath.ts:301` (`HAND_REGRAB_WINDOW_MS = 300`).
- Hành vi hiện tại: học sinh buông vật từ cao (tay giữ nguyên chỗ) rồi chụm lại trong 300 ms — nhưng vật đã rơi một đoạn theo trọng lực sim 9,81 m/s²: buông từ trạng thái đứng yên, sau 300 ms vật rơi ≈ 0,5 × 9,81 × 0,3² ≈ 0,44 m theo chiều dọc; với hệ số nén cao ×0,5 thì khoảng cách hiệu dụng ≈ 0,22 m > 0,2 m → **không cầm lại được, vật rơi tiếp, không toast giải thích**. Học sinh chụm lại đúng thời gian mà vật vẫn rơi — tưởng tay hỏng.
- Hành vi đúng: hoặc mở rộng bán kính cho riêng nhánh cầm lại (vật vừa buông được ưu tiên trong một bán kính lớn hơn 20 cm), hoặc phát toast khi chụm lại trong cửa sổ 300 ms mà không trúng vật nào ("Vật đã rơi khỏi tầm tay — chụm lại ngay khi vừa buông"); tối thiểu phải ghi giới hạn này vào tài liệu giáo viên (S-10) và doc V36 §4 không nhắc tới nó.
- Phạm vi và mức độ: trường hợp biên — trong tiết học thường buông sát mặt bàn (vật đáp trong ~100 ms rồi session kết thúc, cầm lại sau đó là cầm vật đã đáp như grab thường). Nhưng buông từ cao là thao tác bình thường của học sinh (nhấc cao rồi thả), nên không thể coi là "không xảy ra". Đề xuất: ghi vào tài liệu giáo viên ở V37 trước (doc, không code); việc mở rộng bán kính/toast để vòng code sau quyết — và D-41 phải gồm trường hợp biên buông từ cao (xem §3). Không leo lên nghiêm trọng vì chưa có tay thật để đo tần suất gặp trong lớp.

**UD-07-S-2 (kế thừa UD-06-S-2, đã kiểm độc lập lại trong phiên này) — S-18 phần 2: reason chứa LaTeX `$…$` HIỆN NGUYÊN MÃ trên card hướng dẫn — chờ V37.**
- Vị trí: `src/components/panels/GuideNextActionCard.tsx` — grep `RichMathText` = **0** (kiểm lại độc lập trong phiên này; file chỉ import `React` + `useLanguage` ở `:21–22`); `{instruction}` render plain text ở `:228`, `{hintText}` render plain text ở `:234`; `hintText` lấy từ `hintVi`, nếu không có thì lấy reason đã dịch qua `reasonKey` (`:193–197`: `action.hintVi ?? (action.reasonKey ? t(action.reasonKey, action.reasonParams) : null)`).
- Ví dụ cụ thể (đọc code thật trong phiên này — cả 3 đều đi qua `hintText` khi không có `hintVi`):
  1. `src/i18n/vi.ts:379` — `guard.wf04.s3d`: `Thời gian ghi nhận: $\\Delta t = {p0}\\text{ s} \\implies v = {p1} \\pm {p2}\\text{ m/s}$ (s = 0,50 m — …)` → học sinh đọc reason pass b.3 thấy nguyên chuỗi `$\\Delta t = …$`.
  2. `src/i18n/vi.ts:381` — `guard.wf04.s3f`: cùng công thức + cảnh báo s3f dài ("nên đo lại với quãng đường dài hơn…") → reason pass dài nhất trong app hiện nguyên mã LaTeX ngay từ đầu.
  3. `src/i18n/vi.ts:405` — `guard.wf06.s3d`: `Ảnh thật rõ nét thu được trên màn tại $d\' = {p0}\\text{ cm}$; tiêu cự … $f = {p1} \\pm {p2}\\text{ cm}$` → reason pass WF-06 b.3 cũng hiện nguyên mã.
  - Lỗi cả 2 ngôn ngữ: `src/i18n/en.ts:375` — `guard.wf04.s3f` bản en cũng chứa `$\\Delta t = …$`.
  - > **[Đính chính — kiểm chứng độc lập sau Phiên 07]: 3 ví dụ trên SAI về mặt "học sinh thấy". Card chỉ render cho workflow thí điểm (WF-08/WF-01/WF-12, `guidePilotConfig.ts:24–31`; `LabViewport3D.tsx:13537` chỉ render khi có `guideNextAction` từ `pickPilotWorkflow`), nên reason WF-04/WF-06 không bao giờ tới card; `GradeReportModal.tsx` có 0 chuỗi `reason`; không toast nào render `reasonVi` (reason chỉ vào `LabEventLog`). Nạn nhân thật của S-18 trên card là workflow thí điểm: instruction WF-12 b.1 `:1214` (`$R = 10\,\Omega$`), b.2 `:1245` (`$R$`), b.3 `:1291` (`$I$`) + reason pass WF-01 `:169/:189/:211` (`$m…$`). Đề xuất sửa renderer vẫn đúng và V37 đã làm (`GuideNextActionCard` +1 import `RichMathText`, `:230`/`:237`) — chỉ đổi bằng chứng, không đổi quyết định. Lý do "sửa chữ WF-04 mà không sửa renderer thì s3f vẫn hiện nguyên mã" (§5 dưới) cũng sai theo cùng lý do.**
- Hành vi đúng: render `hintText`/`instruction` qua `RichMathText` (đã có sẵn ở `src/components/common/MathFormula.tsx:107`, tách `$…$`/`$$…$$` rồi render từng đoạn bằng KaTeX) — 1 import + 2 chỗ JSX display-only trong `GuideNextActionCard`, không đổi guard/logic/điểm, kèm test render probe.
- Đề xuất: **giữ quyết định Phiên 06 — gộp vào V37 theo ngoại lệ đã chấp nhận** (parent đã chấp nhận mở rộng ngoại lệ V37 cho render S-18 với giới hạn chặt). Lưu ý nhỏ cho người làm V37: số dòng Phiên 06 trích (`:225`/`:228`/`:232–234`) đã trôi — `{hintText}` nay ở `:234`, `{instruction}` ở `:228`; lúc làm phải đọc lại số dòng, không sao chép từ biên bản cũ.

**UD-07-S-3 (kế thừa UD-06-S-3, đã chạy lại độc lập trong phiên này) — S-18 phần 1: KaTeX `\text{}` tiếng Việt có dấu — render không throw nhưng cảnh báo thiếu glyph; hiển thị thực tế vẫn chờ D-34.**
- Kiểm định chạy lại trong phiên này (node, KaTeX thật, `throwOnError: true`, công thức b.2 WF-04 `$\Delta t = t_{\text{dừng}} - t_{\text{bắt đầu}}$`): **render OK, len 4438** (khớp đúng con số Phiên 06) nhưng KaTeX cảnh báo `Unrecognized Unicode character "ừ" (7915) [unknownSymbol]` + `No character metrics for 'ừ' in style 'Main-Regular' and mode 'text' [symbolNotInFont]` — chữ có dấu trong `\text{}` không có glyph/metrics trong font KaTeX.
- Hành vi đúng: hiển thị thực tế (rơi về font dự phòng hay ô vuông) vẫn chỉ kiểm được bằng mắt trên UI thật — **D-34, chưa đo**. Giữ D-34 trong checklist đo; khi viết công thức mới, ưu tiên không dấu trong `\text{}` như quy ước khối WF-05 đã làm.

**UD-07-S-4 (kế thừa) — S-9/S-10 + chữ WF-04 còn nguyên; V36 đổi 2 đáp án ma trận nhưng vẫn chưa có file ma trận để ghi.**
- Ma trận WF×tay: grep "ma trận WF" toàn repo trong phiên này chỉ ra các biên bản hội đồng Phiên 02–06 — **vẫn không có file ma trận độc lập nào**. V36 không tạo thêm file ma trận.
- Đáp án tầng logic V36 đổi (để ghi vào ma trận khi V37 tạo file — 2 ô đổi đáp án so với Phiên 05):
  - Buông → chụm lại < 300 ms: trước V36 là "có thể dock/đổi slot oan trong lúc đang cầm"; **nay là "vật ở yên trong tay, 0 commit-position/dock/commit-slot sau lúc cầm lại"** (xem UD-07-G-1). Kèm giới hạn mới UD-07-S-1 (bán kính 20 cm) — ma trận phải ghi cả giới hạn này, không chỉ ghi "làm được".
  - Vật slot kệ buông xuống bàn: trước V36 là "trượt về phía kệ ~200–300 ms trong lúc rơi"; **nay là "không trượt về phía kệ trong lúc rơi, slot 'bench' từ tick đầu"** (xem UD-07-G-1).
  - Không đổi: WF-04 b.2/b.3 "bấm nút trên vật bằng tay thì chưa rà" (bấm Bắt đầu/Dừng trên đồng hồ là nút bấm — tay chưa có đường nào tới nút vật, tương tự N-5b); cột "bước mở bài (lấy đồ từ kệ)" vẫn là "không làm được bằng tay — cần chuột" (V36 không đổi đường lấy đồ từ kệ).
- S-10 (tài liệu giáo viên) vẫn **3 chỗ chưa làm**, chờ V37: (1) thêm bước lấy đồ bằng chuột + câu "tay không cầm được đồ trên kệ; pinch gần kệ báo 'Tay chưa chạm thiết bị nào', không phải tay hỏng"; (2) giữ nguyên bước 0 bằng chuột (N-5b) + cảnh báo xoay chưa kiểm cảm giác cho tiết WF-07; (3) hướng dẫn tiết WF-04 (b.1 "chưa làm được" là do app chưa có máng/cổng, cứ sang bước 2; chưa hứa gì về điểm bước 1). Nay thêm chỗ thứ 4 nên ghi cùng lúc: giới hạn cầm lại UD-07-S-1 ("chụm lại ngay tại chỗ vật đang rơi"). Nếu V37 lại bị dời thì tách 3 (+1) cập nhật này thành 1 doc nhỏ đi kèm đợt merge, không chờ vòng doc đầy đủ (đề xuất kế thừa Phiên 05 §(f)).

**UD-07-S-5 (kế thừa UD-06-S-1) — WF-05 sau V35: học sinh có biết nút "Đóng khóa K" ở đâu không? Còn nguyên, V36 không chạm.**
- Học sinh phải tự biết chọn công tắc trước mới thấy nút quick-action; WF-05 không phải workflow pilot (`PILOT_WORKFLOWS` kiểm lại trong phiên này: `src/components/panels/guidePilotConfig.ts:24–31` chỉ có WF-08/WF-01/WF-12) nên không có card hướng dẫn từng bước chỉ tới nút. Đề xuất giữ nguyên: thêm 1 câu chỉ chỗ trong `suggestedAction`/hint b.1/b.4, gộp vào **V40** cùng lúc viết lại instruction b.4. Đo thật ở D-38/D-39 sẽ quyết định câu chữ cuối.

### 1.3 Ghi chú (6)

**UD-07-G-1 — V36 ở góc lớp học: theo logic mới, học sinh không còn thấy vật nhảy/dock lạ khi cầm lại, không còn thấy trượt về kệ khi buông vật kệ — còn lại kiểm bằng mắt.**
- Buông → chụm lại < 300 ms: nhánh `grab` xóa drop của vật vừa cầm (`handSession.ts:610–616`, `delete nextDrops[target.instanceId]` ở `:614`); `stepHandDrop` bỏ qua/kết thúc drop đang cầm ngay đầu vòng lặp, TRƯỚC mọi commit-position/dock/`commit-slot` (`:887–896`); script V36 §1 (10 check) assert 0 commit-position + 0 dock + 0 commit-slot sau lúc cầm lại. Sau lúc cầm lại, đường dẫn-theo-tay là đường grab thường (cùng effect `select-instance` + `dispatch-grab-state` như grab mới, `:617–626`), nên theo logic vật theo tay lại ngay; khi cầm lại thành công học sinh thấy ngay phản hồi: toast "🤏 Đang cầm …" (`:621`) + tay ảo chuyển cam (`LabViewport3D.tsx:6369`, `hc.grabbing ? 0xf59e0b : 0x38bdf8`).
- Vật slot kệ buông xuống bàn: `shelfLanding` nay không chờ `landed` (`handSession.ts:979–984`: `!drop.shelfSlotFlipped && !drop.handVerdict && !drop.handRedock && !drop.handGauze && attachmentSlot === 'shelf'`), cờ `shelfSlotFlipped` (`:131`, khởi tạo `false` ở `:511`, mang theo ở `:1005`) bảo đảm `commit-slot` phát đúng 1 lần ở tick rơi đầu tiên, trước `commit-position` cùng tick; slot đã là `'bench'` từ tick đầu nên nhánh reconcile kệ (`App.tsx:1732–1762`, `if` ở `:1733`, object đóng `:1761`, `}` đóng `:1762` — kiểm lại đúng range doc V36) không còn kéo vị trí logic về kệ `[slotX, 0,138, −0,450]` trong các tick sau. Trạng thái cuối đúng như trước (slot `'bench'`, vị trí đáp bàn, tỉ lệ 1:1).
- Còn lại sau sửa — chỉ kiểm được bằng mắt sau merge: D-41 (cầm lại < 300 ms), D-42 (buông 2 vật, cầm lại 1), D-31 mở rộng (không trượt về kệ trong lúc rơi) — xem §3. Harness V36 chỉ assert được vị trí logic sau reconcile, không assert được `Object3D` không nhấp nháy trên màn hình thật (doc V36 §4 ghi rõ, đúng).

**UD-07-G-2 — Trước lúc cầm lại, vật đã rơi một đoạn thật theo trọng lực — đó là vật lý đúng, không phải nhảy.**
- Giữa lúc buông và lúc chụm lại (< 300 ms), các tick rơi vẫn commit vị trí đúng luật rơi — vật tụt xuống một chút rồi dừng trong tay khi cầm lại. Học sinh thấy vật "tụt xuống một chút rồi dừng" là hành vi đúng; tài liệu giáo viên nên nói rõ để giáo viên không tưởng đó là lỗi còn sót của KT-02. Khác với UD-07-S-1 (cầm lại trượt hẳn vì ngoài bán kính): đây là cầm lại thành công nhưng vật đã rơi một đoạn ngắn trước đó.

**UD-07-G-3 — S-17 MỞ (nghiêm trọng tiềm ẩn) — đính chính của parent vẫn đứng. [Đính chính kiểm chứng: tiêu đề gốc ghi "S-17 vẫn đóng" là SAI — parent đã phán S-17 MỞ (nghiêm trọng tiềm ẩn, ràng buộc bắt buộc cho vòng rubric C-20) trước Phiên 07; xem doc V37 §10.]**
- Phiên 06 đóng S-17 ("thử rồi fail chỉ mất 5 điểm"); parent đã đính chính: S-17 là nghiêm trọng **tiềm ẩn** (học sinh bỏ qua b.1 theo chính hướng dẫn V34 thì mất đúng 1/3 điểm WF-04), ràng buộc cho vòng rubric C-20 vẫn đứng — grader phải xử lý bước không bao giờ pass được trước khi WF-04 được đưa vào pilot. V36 không chạm `autoGrader.ts` hay pilot. Ghi nhận, không tranh luận lại trong phiên này.

**UD-07-G-4 — Drift nhỏ ghi nhận cho V37 (3 điểm, đều đã kiểm bằng code thật trong phiên này).**
- (a) Doc V36 §2.3 ghi vòng rAF `App.tsx:2766–2780`; thực tế `const tickHandDrop` ở `:2767`, comment khối ở `:2760–2766` — lệch 1 dòng ở đầu range. Không ảnh hưởng logic (vòng rAF tự dừng khi map rỗng, `:2767–2780` đọc lại đúng cơ chế).
- (b) Nhiệm vụ Phiên 07 ghi "doc V36 §6" — **doc V36 chỉ có §1–§5, không có §6**; các mục kiểm bằng tay thật nằm ở **§4 ("Giới hạn còn lại sau sửa")**, không phải §6. §6 của script verify V36 là bảng hồi quy (5 check), không chứa mục "chưa đo" mới. Ghi rõ để tránh vòng sau đi tìm §6 không tồn tại.
- (c) Grep "V36" trong `src/` trúng `src/i18n/vi.ts:1410` ("Vòng 360° mặt bàn") — dương tính giả do chuỗi con "V36" trong "360°". V36 chỉ chạm `handSession.ts` + 1 comment `App.tsx`, đúng như doc V36 §2 tuyên bố.

**UD-07-G-5 — N-5a (A2) còn hiệu lực sau V36; D-29/D-30 vẫn chưa đo.**
- Lọc kệ/ẩn trong `findNearestHandTarget` (`:305–308`) và nhánh cầm lại (`:322–340`, giữ nguyên điều kiện "không cầm lại vật trên kệ/vật ẩn") không đổi sau V36. Tay báo trung thực "Tay chưa chạm thiết bị nào" thay vì cầm giả — còn lại kiểm bằng tay thật D-29–D-31 (xem §3).

**UD-07-G-6 — Điều hướng bước tự do vẫn là tin tốt — giữ làm chuẩn.**
- V36 không chạm điều hướng bước; học sinh không kẹt kỹ thuật ở b.1 WF-04 (đã kiểm chứng bằng code thật từ Phiên 05). Không thêm cổng guard vào điều hướng bước nếu chưa có quyết định hội đồng.

## 2. Vòng 36 ở góc lớp học — trả lời 3 câu hỏi của nhiệm vụ

| Câu hỏi | Trả lời theo logic mới (chưa có đo thật) |
|---|---|
| Buông → chụm lại < 300 ms: học sinh còn thấy vật nhảy/dock lạ không? | **Không, theo logic mới** — sau lúc cầm lại thì 0 commit-position/dock/commit-slot (UD-07-G-1). Còn 2 điểm: (i) vật đã rơi một đoạn ngắn trước khi cầm lại (vật lý đúng — UD-07-G-2); (ii) cầm lại có thể trượt hẳn nếu tay ngoài bán kính 20 cm (trường hợp biên buông từ cao — UD-07-S-1). Cả hai đều chờ đo thật D-41. |
| Vật slot kệ buông xuống bàn: còn thấy trượt về phía kệ không? | **Không, theo logic mới** — `commit-slot` ngay tick rơi đầu tiên, slot `'bench'` từ tick đầu nên reconcile không kéo về kệ nữa (UD-07-G-1). Còn lại kiểm bằng mắt: D-31 mở rộng (xem §3). |
| D-31 (Object3D không nhấp nháy) vẫn chỉ kiểm được bằng mắt sau merge? | **Đúng, ghi rõ** — harness V36 chỉ assert vị trí logic sau reconcile, không assert `Object3D` trên màn hình thật (doc V36 §4). D-31 vẫn **chưa đo**; tiêu chí nay mở rộng thêm "không trượt về phía kệ trong lúc rơi" (xem §3). |

## 3. Bảng "chưa đo" — đếm lại: 42 mục, 0 mục đã đo

40 mục chốt Phiên 06 (31 cũ + D-32–D-37 từ doc V34 §6 + D-38–D-40 từ doc V35 §6) + **2 mục mới từ doc V36 §4** (lưu ý: nhiệm vụ ghi "§6" nhưng doc V36 không có §6 — các mục kiểm bằng tay thật nằm ở §4, xem UD-07-G-4b):

- **D-41 (mới):** buông → chụm lại < 300 ms trên tay thật — vật ở yên trong tay, không nhảy về bàn/kệ, không dock/đổi slot oan; toast "Đang cầm …" + tay ảo chuyển cam xuất hiện ngay khi cầm lại. Gồm trường hợp biên: buông từ cao (vật rơi > 40 cm theo chiều dọc trước khi chụm lại) — kỳ vọng theo UD-07-S-1 là có thể trượt; ghi lại tỉ lệ trượt trong 10 lần thử.
- **D-42 (mới):** buông 2 vật, cầm lại 1 trên tay thật — vật còn lại đáp bình thường (kể cả slot flip khi vật kia lên kệ); vật cầm lại không bị kéo theo vật đang rơi.
- **D-31 (mở rộng tiêu chí, KHÔNG đếm mục mới):** "vật slot kệ buông xuống bàn không nhấp nháy Object3D" trong nhiệm vụ **trùng một phần** với D-31 đã có — D-31 (Phiên 05, hàng 31): "Thứ tự commit-slot → commit-position trong cùng tick (V33) | Không nhấp nháy vị trí/tỉ lệ trên viewport thật | Chưa đo | Tay thật + mắt trên UI thật, trường hợp D-30". Cùng một buổi đo, cùng trường hợp D-30 (vật đang cầm bị chuột đưa lên kệ giữa lúc cầm, buông xuống bàn), cùng tiêu chí mắt — nên **không tách mục mới**. Nhưng tiêu chí pass của D-31 phải viết lại trước buổi đo, bao cả 2 quan sát: (i) không trượt về phía kệ trong lúc rơi (~200–300 ms, glitch S-4 cũ — cái V36 sửa); (ii) không nhấp nháy vị trí/tỉ lệ (cùng tick, cái V33 sửa). Nếu chỉ kiểm (ii) mà bỏ (i) thì buổi đo sẽ bỏ lọt đúng thứ V36 thay đổi.
- **Tổng: 42 mục, 0 mục đã đo.** Đưa D-41/D-42 + D-31 (tiêu chí mới) vào checklist buổi đo sau merge, cùng đợt D-23–D-31 vì cùng quyết định "tay có cầm/buông đáng tin không"; tiêu chí pass/fail viết trước (vd. D-41: 10 học sinh buông rồi chụm lại ngay → ≥ 9 lần vật ở yên trong tay, không nhảy/dock lạ, không cần hỏi giáo viên).

## 4. N-5b, N-6, N-2, N-3/N-4 — kiểm lại sau V36

| Mục | Trạng thái sau V36 | Bằng chứng kiểm lại trong phiên này |
|---|---|---|
| N-5b (châm lửa bằng tay) | Còn nguyên 100% | `src/hand-tracking/`: 0 `quick`/`toggle-burner-flame`; nhánh `tap` chỉ select/mở modal (`handSession.ts:745–773`) |
| N-6 (tap kệ im lặng) | Còn nguyên | `findNearestHandTarget` bỏ qua vật kệ (`handSession.ts:308`); nhánh `tap` không có nhánh vật kệ, `!target` → effects rỗng (`:757`) |
| N-2 (đồng ý camera theo phiên) | Còn nguyên | `cameraConsent.ts`: cờ localStorage vĩnh viễn, theo máy; không checkbox phụ huynh; V36 không chạm file này |
| N-3/N-4 (cổng 2 tay, máy yếu) | Còn nguyên | `handMath.ts:941–943`: gate 40 ms / 5.000 ms; `:1254–1255`: nấc cuối 150 ms / 240×180; `vi.ts:314`: toast "máy yếu" không đổi dòng |
| N-1 (chưa lên web) | Phạm vi nay Vòng 6–36 + GĐ1–GĐ5 | Doc V36 §3: chunk 1.001.898 B, 72/72 script — tất cả ở local |

## 5. Đề xuất thứ tự — giữ V37 = vòng doc + render S-18

- **Đồng ý giữ V37 = vòng doc + render S-18** theo ngoại lệ đã chấp nhận (1 import + 2 chỗ JSX display-only trong `GuideNextActionCard.tsx` + test render probe; không đổi guard/logic/điểm). Lý do giữ nguyên từ Phiên 06: V37 sửa chữ WF-04 trong đó có reason s3f chứa LaTeX — sửa chữ mà không sửa renderer thì s3f vẫn hiện nguyên mã, công việc V37 chưa trọn. S-18 phần 2 đã được kiểm độc lập 2 phiên (Phiên 06 truy vết, Phiên 07 kiểm lại bằng code thật + ví dụ cụ thể 3 reason, cả 2 ngôn ngữ) — không cần thêm vòng xác minh nào nữa.
- V37 làm thêm, theo thứ tự trong vòng: (1) nhóm doc drift TQ-N-1 (đã có danh sách Phiên 06 §4); (2) tạo file ma trận WF×tay độc lập S-9 (ghi 2 đáp án V36 đổi ở UD-07-S-4 + giới hạn UD-07-S-1); (3) S-10: 3 chỗ cũ + chỗ thứ 4 mới (giới hạn cầm lại UD-07-S-1); (4) sửa chữ WF-04 (CM-S4/CM-S6/UD-S-14/S-15); (5) render S-18; (6) làm rõ trigger kéo vòng doc lên sớm (kẽ hở "dời số dòng" TQ-06-S-2) + đính chính 3 drift nhỏ UD-07-G-4; (7) đính chính KT-05 sau khi parent xác nhận định nghĩa.
- Không chen mục nào lên trước V37. Sau V37 giữ thứ tự Phiên 06 §4: V38 WF-15 → V39 N-2 → V40 WF-05 bước 2 (đã mở rộng) → V41 A3 → V42 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04 → rubric C-20 → nhóm guard 2.1–2.8 + WF-13 → S-9/S-10 (phần còn lại sau V37) → N-5b (sau thiết kế) → cử chỉ kệ #19 (kèm UD-N-6) → mô hình nhiệt #20.

## 6. Tổng số phát hiện

| Mức | Số | Nhãn |
|---|---|---|
| Nghiêm trọng | 6 | UD-07-N-1 (web), UD-07-N-2 (N-2), UD-07-N-3 (42 chưa đo), UD-07-N-4 (máy yếu), UD-07-N-5b, UD-07-N-6 |
| Nên sửa | 5 | UD-07-S-1 (bán kính cầm lại 20 cm — MỚI), UD-07-S-2 (render LaTeX S-18 — đã xác nhận độc lập), UD-07-S-3 (KaTeX dấu — chạy lại độc lập), UD-07-S-4 (S-9/S-10 + chữ WF-04), UD-07-S-5 (tìm nút khóa K WF-05) |
| Ghi chú | 6 | UD-07-G-1 (V36 ở góc lớp học), UD-07-G-2 (vật tụt trước khi cầm lại), UD-07-G-3 (S-17 vẫn đóng), UD-07-G-4 (3 drift nhỏ cho V37), UD-07-G-5 (N-5a còn hiệu lực), UD-07-G-6 (điều hướng tự do) |

— AI Ứng dụng đóng góp, Hội đồng AI OpenLab 3D, Phiên 07, 2026-11-27. Chỉ đọc + đánh giá; không sửa code/script/doc, không git/push/merge; không bịa kết quả đo thật.
