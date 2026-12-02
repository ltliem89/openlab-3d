# BÁO CÁO 04 — AI ỨNG DỤNG ĐÓNG GÓP (Hội đồng AI OpenLab 3D, Phiên 02)

**Ngày đánh giá:** 2026-11-27 (tối, giờ Việt Nam)
**Vai trò:** AI Ứng dụng đóng góp — điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.4
**Ngôn ngữ:** tiếng Việt. **Phương pháp:** chỉ đọc tài liệu + code thật, không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`. Không bịa số đo tay thật/máy thật — chưa đo thì ghi "chưa đo".

## 0. Trạng thái hệ thống lúc đánh giá (theo bối cảnh parent đã kiểm chứng)

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–31 + Iron Man GĐ1–GĐ5.
- Vòng 31 (verdict lưới cho đường thả tay, A1) vừa xong và parent đã kiểm chứng: `tsc 0`, `build 0`, **67/67 script verify exit 0, battery 3.103 PASS, 0 FAIL, 3 SKIP**, chunk chính **992.114 B** (trần 1.048.576 B → còn dư **56.462 B**; +689 B so với GĐ5).
- **Lưu ý về con số tổng PASS (giữ nguyên cảnh báo Phiên 01 §6.4):** 3.103 là phép cộng baseline qua các vòng; Kỹ thuật Phiên 01 đếm được 2.837 theo định dạng tổng kết chuẩn vì 19 script dùng định dạng tổng kết khác. Battery sạch (0 FAIL, 67/67 exit 0) được xác nhận trực tiếp; con số tổng tuyệt đối vẫn là điểm parent cần chốt trước khi trích dẫn chính thức.
- **Vẫn như Phiên 01: toàn bộ Vòng 6–31 + GĐ1–GĐ5 mới chỉ ở bản sao local, CHƯA đẩy lên GitHub; web chính vẫn chạy Batch 1 + Vòng 1–5.** Mọi nhận xét dưới đây về tay/camera là đánh giá **tiềm năng của code local**, không phải thứ học sinh đang dùng được hôm nay.

## Kết luận tóm tắt (1 đoạn)

Vòng 31 sửa đúng lỗ hổng A1 và sửa sạch (54 check mới xanh, không đổi guard, không chạm đường chuột). Nhưng **tiêu đề "WF-11 giờ làm được HOÀN TOÀN bằng tay" cần hai dấu sao mà Vòng 31 không nói tới** — phát hiện mới N-5 của phiên này: (1) mở bài WF-11, dụng cụ gợi ý nằm trên **kệ trưng bày**, và tay không lấy được đồ từ kệ xuống bàn (A2 chưa sửa: reconcile kéo vật về kệ, `startHandDrop` không đổi `attachmentSlot`); (2) **châm lửa đèn cồn bằng tay không có đường nào** — `toggle-burner-flame` chỉ là nút DOM `onClick`, tap tay chỉ chọn vật/mở hướng dẫn. Nghĩa là: **bước s1 (đặt cốc lên lưới) thì xong hoàn toàn bằng tay khi dụng cụ đã ở trên bàn; còn đi trọn WF-11 từ lúc mở bài chỉ bằng tay thì chưa.** Giáo viên vẫn phải dùng chuột (hoặc bấm sẵn) cho hai thao tác đó, hoặc học sinh dùng chuột xen kẽ. Ngoài N-5, phiên này kiểm lại: **N-2 còn nguyên** (đọc lại code thật `cameraConsent.ts` — cờ vẫn theo trình duyệt, không danh tính/không hết hạn; công tắc giáo viên vẫn chỉ local); **N-3/N-4 còn nguyên** (cổng 2 tay 40 ms/5 s, toast "máy yếu", nấc degrade cuối không đổi một dòng nào sau Vòng 31 — Vòng 31 chỉ chạm `gauzeSnap.ts`, `startHandDrop` và 2 script verify); bảng "chưa đo" tăng từ 17 lên **22 mục** (5 mục đo mới từ V31 §7). INT-11 không có gì mới. Điều kiện dừng vẫn CHƯA đủ.

---

## (a) WF-11 bằng tay sau Vòng 31 — cái gì xong thật, cái gì còn kẹt

### a1. Vòng 31 làm được gì (đã kiểm chứng bằng test, không phải cảm giác)

- Thả tay cốc/bình/đĩa sứ/ống đong trong XZ < 0,05 m của tâm lưới (lưới visible, không trên kệ) → đáp đúng mặt lưới y = 0,093 m + dock `'on-gauze'` như chuột; guard WF-11 s1 đọc đúng ngay, pass s1k (`INTL_VONG31_HAND_GAUZE_DROP.md` §4; script mới 54 PASSED).
- Áp dụng cho cả 3 đường thả tay (`release` giữ quán tính, `place` đặt nhẹ, `tracking-lost`) — cả 3 đều qua `startHandDrop`.
- Thả lệch ≥ 5 cm → R10 đáp xuống bàn y = 0 → fail s1h — **giống hệt chuột** (không phải s1i; V31 §4 đính chính đúng).
- Cơ chế follow Vòng 23/25 áp dụng như cũ sau khi dock (kéo lưới đi → vật rơi tìm chỗ trống; xóa lưới → fail s1g).
- **Đường chuột không bị làm khó hơn:** Vòng 31 không sửa `computeGauzeSnapTarget`, `findFreeBenchLanding`, guard WF-11, hay đường dock chuột (`INTL_VONG31_HAND_GAUZE_DROP.md` §6). Thay đổi duy nhất ngoài code sản phẩm là 1 check chuỗi tĩnh trong script verify Vòng 16 (test-only). Không có workflow nào khó hơn bằng chuột sau Vòng 31.

### a2. Phát hiện mới N-5 — hai thao tác WF-11 vẫn bắt buộc chuột (xem mục Phát hiện, N-5)

Tóm tắt ở đây, bằng chứng đầy đủ ở N-5:

| Thao tác WF-11 | Bằng tay? | Bằng chứng |
|---|---|---|
| Lấy kiềng/lưới/đèn/cốc/nhiệt kế từ kệ xuống bàn | **KHÔNG** — kẹt (A2 chưa sửa) | Mở bài xếp dụng cụ gợi ý lên kệ (`App.tsx:6775-6785` → `populateShelfWithSuggestedAssets`; thông báo "Hãy kéo từng chi tiết xuống bàn"). Tay cầm được vật trên kệ (A2) nhưng reconcile kéo về kệ (`App.tsx:1766-1793`); nhánh `landed` của `startHandDrop` chỉ gọi `handlePhysicalDockInteraction` khi có verdict, còn rơi thường chỉ ghi vị trí (`App.tsx:2900-2930`) → `attachmentSlot` vẫn `'shelf'` → reconcile kéo về kệ. Chuột kéo kệ→bàn thì được (`App.tsx:1228-1264`, `handleAddAssetToScene` nhánh kệ). |
| Châm lửa đèn cồn (để đun, s2–s3) | **KHÔNG** — không có đường tay | `toggle-burner-flame` là nút DOM `onClick` (`LabViewport3D.tsx:16176`); `handleQuickToggleBurnerFlame` qua prop `onQuickIgniteBurner` (`App.tsx:7408`) — đều là bấm chuột. Tap tay chỉ chọn vật / mở mạng chỉ dẫn (`App.tsx:3133-3144`). Không có HandEvent nào tới quick-action. |
| Đặt kiềng + lưới, đèn dưới vòng, cốc lên lưới (s1) | **CÓ** — Vòng 31 | Verdict lưới mới; guard s1k pass bằng test. |
| Cắm nhiệt kế vào cốc | **CÓ** (theo logic) | Dock `'inside-vessel'` qua verdict gắn lại Vòng 30a; guard đọc đúng. Chưa kiểm bằng tay thật. |
| Đọc nhiệt độ / chờ sôi (s2–s3) | **CÓ** (theo logic) | Không cần thao tác tay sau khi đèn cháy; guard đọc solver. |

**Kết luận a2:** câu "WF-11 làm được HOÀN TOÀN bằng tay" chỉ đúng ở mức **guard s1 + đường thả**, với dụng cụ đã ở trên bàn và đèn đã châm. Từ lúc mở bài chỉ bằng tay thì **chưa trọn vẹn** — cần chuột cho 2 thao tác trên. Trong lớp, giáo viên phải bấm sẵn 2 thao tác đó bằng chuột (hoặc cho học sinh dùng chuột xen kẽ) rồi mới giao phần tay. Đây không phải lỗi của Vòng 31 (phạm vi V31 là verdict đáp, đã làm đúng), mà là **phần còn thiếu của tuyên bố "hoàn toàn"** — và là lý do A2 (Vòng 32 dự phòng cũ) giờ leo hạng: nó chặn chính workflow vừa được mở khóa.

**Mở rộng:** hai lỗ hổng này không riêng WF-11. (a) Mọi workflow có dụng cụ gợi ý trên kệ đều kẹt bước lấy đồ bằng tay. (b) Mọi quick-action bằng nút DOM (đổi thang đo, châm lửa, mở kính hiển vi…) đều ngoài tầm tay — tap tay không bấm được nút nào. Đây là khoảng trống parity tay–chuột mang tính hệ thống, không phải lỗi lẻ.

### a3. Workflow nào xong hoàn toàn bằng tay, workflow nào còn kẹt — bảng trung thực

Tôi **không** bịa ra bảng "WF-01..WF-15 đều xong/không xong bằng tay": **chưa từng có cuộc rà từng bước nào** cho 13 workflow còn lại (xem S-9). Bảng dưới chỉ ghi những gì có bằng chứng; còn lại ghi rõ "chưa rà".

| Workflow | Trạng thái bằng tay | Bằng chứng |
|---|---|---|
| **WF-11** (đun nóng) | **Xong s1 bằng tay khi dụng cụ đã ở trên bàn; chưa trọn vẹn từ lúc mở bài** (kẹt lấy đồ từ kệ + châm lửa — N-5) | V31: 54 check + guard s1k; N-5 §a2 |
| **WF-10** (đong thể tích) | **Chưa xong — kẹt s2** | B3 (`INTL_VONG31_AUDIT_DESIGN.md` §6): không có cử chỉ rót nước; ống ban đầu 50 ml, cần rót 2×20 ml; vòi bình cấp +25 ml/lần sẽ vượt (75 ml rồi 100 ml > 92 ml) nên dock vòi cũng không cứu được s2. Cần thiết kế cử chỉ rót riêng — backlog dài hạn. |
| **WF-07** (khúc xạ, SLB/PRM) | Chưa rà từng bước; **có rủi ro đã biết**: xoay tay bị KT-01/A4 (yaw giật/lệch ≤ ~9°, SLB lệch yaw hình vs `incidentAngleDeg`) | Phiên 01 §4: V32 = KT-01. Xoay bằng tay chỉ đáng tin sau V32. |
| **WF-01, WF-02, WF-03, WF-04, WF-05, WF-06, WF-08, WF-09, WF-12, WF-13, WF-14, WF-15** | **Chưa rà từng bước bằng tay** — không kết luận | Các thao tác tay chung (cầm/kéo/buông/dock/xoay/kéo rời/tap) plausibly phủ được phần lớn bước thao tác, nhưng chưa có test/doc nào chứng minh từng bước; một số bước còn vướng guard/số liệu sai đã biết (WF-05, WF-04, WF-15, WF-01 b.1 — thuộc Chuyên môn, Phiên 01). Xem S-9. |

### a4. Giáo viên cần hướng dẫn gì thêm cho tiết dùng tay — kịch bản 2 phút đầu tiết (đề xuất, chưa có trong tài liệu)

Phiên 01 (S-1) đã đề nghị viết kịch bản này; sau Vòng 31 + N-5, kịch bản phải thêm **bước 0 bằng chuột**:

| Thời điểm | Giáo viên làm/nói | Vì sao |
|---|---|---|
| Trước tiết (chuẩn bị) | Mở bài WF-11 bằng chuột; **kéo dụng cụ từ kệ xuống bàn bằng chuột** (hoặc bấm nút "đặt bổ sung dụng cụ lên bàn"); đặt kiềng + lưới sẵn nếu lớp yếu tay | Tay không lấy được đồ từ kệ (N-5a). Đừng để học sinh phát hiện ra giữa tiết. |
| Phút 0–0:30 | "Hôm nay làm bài đun nóng bằng tay. Camera chỉ nhận diện bàn tay, không quay mặt các em, không gửi ảnh đi đâu." + cho xem nút tắt camera | Đồng ý camera (N-2): học sinh cần biết mình có quyền không bật; phương án chuột luôn sẵn. |
| Phút 0:30–1:00 | Mỗi em bấm **"Hiệu chuẩn tay"**, giữ tay yên ~0,5 s cho tới khi nhận | `s_ref` chỉ sống trong phiên, tay trẻ em lệch Z nếu bỏ qua (S-1). Tay run bị từ chối thì bấm lại, không cố giữ quá lâu. |
| Phút 1:00–1:30 | Làm mẫu: chụm cầm cốc → đưa lên trên lưới → buông; chỉ bóng đáp; nói rõ "thả lệch quá 5 cm thì cốc rơi xuống bàn, phải làm lại" | Snap lưới 5 cm là ngưỡng mới của Vòng 31; học sinh cần thấy 1 lần trước khi tự làm. |
| Phút 1:30–2:00 | "Đèn cồn cô đã châm sẵn; các em chỉ đặt cốc và cắm nhiệt kế. Ai mỏi tay thì nghỉ, dùng chuột làm tiếp vẫn được điểm như nhau." | Châm lửa là thao tác chuột (N-5b); mỏi tay chưa đo (mục 17 bảng "chưa đo"); parity chuột–tay giữ nguyên. |

**Lưu ý:** kịch bản trên là đề xuất viết cho tài liệu giáo viên, **chưa từng thử trong lớp thật** — thời gian 2 phút là ước tính, chưa đo.

---

## (b) Kiểm lại N-2 (đồng ý camera) — đọc lại code thật trong phiên này

**Kết quả: N-2 CÒN NGUYÊN, không đổi một dòng nào sau Vòng 31.**

Bằng chứng đọc lại trong phiên này (không dựa vào trí nhớ Phiên 01):

- `src/packaging/cameraConsent.ts` (đọc lại toàn file): cờ `ol3d_camera_consent_v1 = { v: 1, consentedAt }` — chỉ phiên bản + thời điểm, **không danh tính, không tuổi, không trường nào ghi phụ huynh đã đồng ý**. `hasCameraConsent()` trả true khi cờ hợp lệ — không có hết hạn. Comment trong chính file thừa nhận giới hạn công tắc giáo viên: "KHÔNG phải chính sách phía máy chủ — học sinh mở trên máy khác vẫn bật được camera".
- `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73`: cờ đồng ý giữ "đến khi xóa"; công tắc giáo viên "chỉ có hiệu lực trên máy giáo viên (localStorage), không phải chính sách phía máy chủ".
- Vòng 31 không chạm file nào trong số này (chỉ `src/three-runtime/gauzeSnap.ts`, `src/App.tsx` vùng `startHandDrop`, 2 script verify — `INTL_VONG31_HAND_GAUZE_DROP.md` §3, §6). Không có thay đổi nào về modal đồng ý, cờ, hay i18n camera.
- Lỗ hổng máy dùng chung **còn nguyên**: học sinh B ngồi vào máy học sinh A (cờ còn trong trình duyệt) được bật camera thẳng, không hỏi lại; học sinh A bấm "Tôi đồng ý" vẫn được tính là đủ dù Điều 20 NĐ 13/2023 yêu cầu đồng ý của trẻ ≥ 7 tuổi **+** cha mẹ/người giám hộ, và dữ liệu sinh trắc là dữ liệu nhạy cảm.

**Đề xuất theo phiên + checkbox phụ huynh (backlog #4, V34) có còn đúng phạm vi không: CÓ, vẫn đúng — với 1 bổ sung.**

- Phạm vi V34 (Phiên 01 §4): cờ consent theo phiên (hết hạn khi đóng trang/tab, hỏi lại mỗi buổi) + checkbox riêng "đã có đồng ý của cha mẹ/người giám hộ" + i18n vi+en + tài liệu giáo viên (quy trình xóa dữ liệu trang web khi đổi học sinh). Phạm vi này vẫn đúng, vẫn làm được ở local, vẫn xếp hạng 4.
- **Bổ sung từ phiên này (S-11):** cờ theo phiên chỉ thu hẹp lỗ hổng, không bịt kín — nếu học sinh A đồng ý rồi **không đóng tab**, học sinh B ngồi vào cùng phiên trình duyệt vẫn thừa hưởng. Không có cách kỹ thuật nào trong app bịt kín lỗ này mà không có danh tính theo học sinh (app cố tình không có tài khoản — đúng quyết định riêng tư). Phần còn lại phải là **quy trình của giáo viên**: đóng tab / xóa dữ liệu trang web khi đổi học sinh, hoặc mỗi học sinh dùng tài khoản trình duyệt riêng. Quy trình đó thuộc về nhà trường, ghi vào "chờ người", không đưa vào vòng code.
- **Phần thuộc về nhà trường (ghi vào "chờ người", không đưa vào vòng code):** (1) nhà trường/pháp chế duyệt chính sách dữ liệu + mẫu đồng ý phụ huynh bằng văn bản ngoài app (chính sách tự ghi "KHÔNG phải tư vấn pháp lý", cần duyệt trước khi tuyên bố tuân thủ); (2) phụ huynh ký đồng ý dùng camera cho con theo đầu năm/kỳ, nhà trường lưu hồ sơ — app không thu được chữ ký phụ huynh, không được coi là bằng chứng đồng ý; (3) quy trình máy dùng chung (đóng tab/xóa dữ liệu khi đổi học sinh — xem S-11); (4) tập huấn giáo viên: khi nào tắt camera cả lớp, xử lý khi học sinh không đồng ý. Không tự nhận tuân thủ NĐ 13/2023 cho tới khi có (1).

---

## (c) Kiểm lại N-3/N-4 (chưa đo) — cổng 2 tay, toast "máy yếu", nấc degrade cuối

**Kết quả: N-3 và N-4 CÒN NGUYÊN. Vòng 31 không đổi bất cứ gì trong ba thứ này.**

Bằng chứng kiểm lại trong phiên này:

- **Cổng 2 tay:** `src/hand-tracking/handMath.ts:941` vẫn `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `:943` `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000` (kiểm bằng grep trong phiên này). Thiết kế V31 §8 đã xác nhận "còn nguyên, không đổi" ở thời điểm rà soát; Vòng 31 triển khai không chạm `handMath.ts` (`INTL_VONG31_HAND_GAUZE_DROP.md` §3, §6). Máy không qua cổng (trung vị inference GPU ≥ 40 ms trong 5 s) vẫn giữ 1 tay — không zoom 2 tay, không cầm 2 tay, không xoay 2 tay. **Không biết máy trường nào qua cổng — chưa đo.**
- **Toast "máy yếu":** `src/i18n/vi.ts:314` vẫn đúng 1 chuỗi cũ: `'Máy yếu — đã giảm chất lượng nhận diện tay (240×180, 15 Hz)'` (kiểm bằng grep). Không đổi câu chữ, không đổi logic kích hoạt.
- **Nấc degrade cuối:** ngưỡng 150 ms/2 s → 240×180 + inference 15 Hz không đổi (thiết kế V31 §8 xác nhận còn nguyên; Vòng 31 không chạm). Nấc cuối vẫn chưa từng kích hoạt trên máy thật; 15 Hz vẫn là mức "còn hơn đứng hình", độ trễ cảm nhận vượt mục tiêu 250 ms là gần như chắc chắn trên giấy nhưng **chưa đo** nên không khẳng định.
- **HUD `?perf=1`** vẫn là công cụ dev (S-2 còn nguyên); không có chỉ báo sức khỏe máy bằng tiếng Việt cho giáo viên.

**Bảng "chưa đo" cập nhật (xem mục riêng dưới): 17 mục Phiên 01 đều còn "chưa đo" — không mục nào đổi trạng thái sau Vòng 31 — cộng 5 mục đo mới từ V31 §7 → tổng 22 mục.**

---

## (d) Rào cản triển khai cập nhật + INT-11

### d1. Học sinh hiện dùng được gì trên web thật (không phóng đại)

- Web chính vẫn là **Batch 1 + Vòng 1–5** (PR #7 đã merge). Vòng 1–5 gồm: guard thật cho 15 workflow, hand-tracking camera đời đầu (chụm cầm/kéo, buông theo trọng lực, tap mở hướng dẫn), guide pilot WF-08, trọng lực single-source, tải model tay local.
- **Trên web, WF-11 bằng tay vẫn KHÔNG làm được** (không có verdict lưới Vòng 31), và hand-tracking đời đầu còn lỗi đổi trục (tay lên → vật đi xa — lộ trình §1, đã sửa ở GĐ1 local). Nói cách khác: **bản tay "Iron Man" như thiết kế (tay ảo, chiều sâu, 2 tay, mượt/máy yếu, đặt lên lưới, kéo rời, xoay) chỉ tồn tại ở local.**
- Học sinh trên web hôm nay học được: 15 workflow bằng chuột/chạm với guard thật + rubric C-20 đã duyệt (Vòng 24) + guide 1 bước. Đó là phần dùng được thật — không nhỏ, nhưng không có tay Iron Man.
- **PR #3/#4/#5:** Vòng 31 không chạm GitHub; theo Phiên 01 vẫn mở, thừa, chưa đóng. Hội đồng không quyết chuyện đẩy (§5 điều lệ) — ghi nhận để người dùng quyết.
- **Chunk:** 992.114 B, dư 56.462 B (was 57.151 B ở GĐ5). S-7 còn nguyên, số cập nhật: biên thu hẹp 689 B sau Vòng 31; Plan A/C tách chunk vẫn là dự phòng khi biên < 20 KB, không phải blocker hôm nay.

### d2. INT-11 chờ giáo viên duyệt — không có gì mới

- Vòng 31 không chạm `src/data/curriculumMap.ts` hay tài liệu chương trình. Mọi điểm Phiên 01 (S-5) còn nguyên: chỉ 3/15 workflow có mã NGSS chắc chắn, 12 dòng "chưa đối chiếu", `gdptCode` trống hết, không có cơ chế duyệt trong app, thiếu cột năng lực KHTN/thực hành/khái niệm xuyên suốt.
- Banner "CHỜ GIÁO VIÊN DUYỆT" phải giữ nguyên. Phân biệt vẫn đúng: **rubric C-20 đã duyệt (2026-11-27), INT-11 chưa duyệt** — không gộp.

---

## Phát hiện xếp mức

### NGHIÊM TRỌNG

**N-1. (Còn nguyên từ Phiên 01) Học sinh chưa dùng được gì của Vòng 6–31 + GĐ1–GĐ5 — code chỉ ở local, web vẫn Batch 1 + Vòng 1–5.**
- Cập nhật số: phạm vi chưa đẩy nay là Vòng 6–31 (thêm Vòng 31) + GĐ1–GĐ5; battery 67/67 script, 3.103 PASS; chunk 992.114 B, dư 56.462 B.
- Đề xuất: không đổi (Điều hành đưa "đóng PR #3/#4/#5 thừa + 1 PR merge đã kiểm chứng" vào backlog hạng cao; sau merge chạy ngay checklist đo máy thật trước khi quảng bá tay).

**N-2. (Còn nguyên từ Phiên 01, đã kiểm lại code thật trong phiên này) Đồng ý camera ghi theo trình duyệt, không theo học sinh/phụ huynh — lỗ hổng đồng ý trên máy dùng chung + công tắc giáo viên không khóa được máy học sinh.**
- Vị trí: `src/packaging/cameraConsent.ts` (đọc lại toàn file trong phiên này); `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73`.
- Bằng chứng mới trong phiên: Vòng 31 không chạm file nào liên quan đồng ý — lỗ hổng giữ nguyên 100%. Xem §(b) đầy đủ.
- Đề xuất: không đổi (V34, hạng 4) + bổ sung S-11 (quy trình đóng tab/xóa dữ liệu khi đổi học sinh — việc "chờ người").

**N-3. (Còn nguyên từ Phiên 01) Chưa có số đo nào trên tay thật / máy thật / lớp thật.**
- Cập nhật: bảng "chưa đo" tăng 17 → 22 mục (5 mục mới từ V31 §7). Không mục nào đổi trạng thái sau Vòng 31.
- Đề xuất: không đổi (1 buổi đo trên máy trường yếu nhất + 5–10 học sinh thật sau merge, trước mọi tuyên bố "đạt").

**N-4. (Còn nguyên từ Phiên 01, đã kiểm lại hằng số trong phiên này) Máy yếu bị loại khỏi đúng tính năng 2 tay làm nên "Iron Man" — cổng 40 ms chưa đo, nấc cuối 15 Hz chưa chứng minh dùng được.**
- Vị trí: `src/hand-tracking/handMath.ts:941,943` (grep trong phiên này — vẫn 40 ms / 5 s); `src/i18n/vi.ts:314` (toast "máy yếu" không đổi).
- Đề xuất: không đổi (đo và công bố "% máy trường qua cổng 2 tay" sau buổi đo; tài liệu giáo viên ghi rõ máy yếu → chỉ 1 tay + chuột, vẫn học đủ bài).

**N-5. (MỚI — Phiên 02) "WF-11 hoàn toàn bằng tay" chưa đúng từ lúc mở bài: lấy dụng cụ từ kệ xuống bàn và châm lửa đèn cồn vẫn bắt buộc chuột.**
- Vị trí: (a) `src/App.tsx:6775-6785` (mở bài → `populateShelfWithSuggestedAssets`), `:1385-1480` (đồ gợi ý lên kệ), `:1766-1793` (reconcile kéo vật `'shelf'` về kệ), `:2900-2930` (nhánh `landed` của `startHandDrop` chỉ dock khi có verdict, rơi thường chỉ ghi vị trí — `attachmentSlot` giữ `'shelf'`), `:1228-1264` (`handleAddAssetToScene` nhánh kệ — chỉ chuột mới gọi được); (b) `src/three-runtime/LabViewport3D.tsx:16176` (nút DOM `onClick` → `'toggle-burner-flame'`), `src/App.tsx:7408` (`onQuickIgniteBurner={handleQuickToggleBurnerFlame}`), `:3133-3144` (tap tay chỉ chọn vật / mở mạng chỉ dẫn, không gọi quick-action nào).
- Bằng chứng: script V31 (§0–§2 fixture) đặt BKR/GRD sẵn trên bàn — không có test nào phủ đường kệ→bàn bằng tay, nên khoảng trống này không bị bắt (xem G-7). Audit thiết kế V31 §3 (A2) đã mô tả đúng hành vi kẹt kệ nhưng chưa nối nó với tuyên bố "WF-11 hoàn toàn bằng tay".
- Tác động lớp học: học sinh chỉ dùng tay mở bài WF-11 sẽ kẹt ngay bước đầu (đồ nằm trên kệ, cầm lên được nhưng buông ra là vật về lại kệ — toast "Đang cầm …" càng gây hiểu lầm); tới bước đun thì không châm được lửa. Giáo viên không biết trước sẽ mất cả tiết xử lý.
- Đề xuất: (1) Điều hành **nâng hạng A2** — A2 không còn là "nên sửa" lẻ mà là phần còn lại của A1: sửa `nearest()` lọc kệ/ẩn + cho `startHandDrop` đổi `attachmentSlot` `'shelf'`→`'bench'` khi buông xuống bàn (hoặc verdict "lấy từ kệ" riêng), kèm test kệ→bàn bằng tay; (2) cho tap tay (hoặc cử chỉ riêng) gọi được quick-action của vật đang chọn — tối thiểu `toggle-burner-flame` cho WF-11 — hoặc ghi rõ trong tài liệu giáo viên rằng 2 thao tác này làm bằng chuột; (3) cho tới khi sửa xong, **sửa lại tuyên bố trong doc Vòng 31**: "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn" thay vì "hoàn toàn bằng tay" (doc, không phải code).

### NÊN SỬA

**S-1–S-8. (Còn nguyên từ Phiên 01 — tóm tắt, không viết lại)**
| # | Nội dung | Trạng thái sau Vòng 31 |
|---|---|---|
| S-1 | Hiệu chuẩn theo phiên tốn thời gian đầu tiết; tay trẻ em lệch Z nếu bỏ qua | Còn nguyên; kịch bản 2 phút ở §a4 bổ sung bước 0 bằng chuột |
| S-2 | HUD `?perf=1` là công cụ dev, không giúp giáo viên chẩn đoán máy yếu | Còn nguyên |
| S-3 | Không có hướng dẫn ánh sáng / đặt máy / tư thế tay trong app | Còn nguyên |
| S-4 | Tay trái / dấu Z / dấu xoay chưa xác minh — học sinh thuận tay trái rủi ro cao nhất | Còn nguyên; KT-01/A4 (V32) liên quan trực tiếp dấu xoay |
| S-5 | INT-11 chờ giáo viên duyệt (3/15 NGSS, `gdptCode` trống, không cơ chế duyệt) | Còn nguyên, không có gì mới (§d2) |
| S-6 | Mini preview 96×72 + thẻ hướng dẫn thu thành pill — có thể không thấy tay để sửa tư thế | Còn nguyên |
| S-7 | Chunk chính còn dư ít — trần deploy tới gần | Còn nguyên, số cập nhật: dư **56.462 B** (was 57.151 B) |
| S-8 | Toast "máy yếu" + degrade một chiều làm học sinh bối rối | Còn nguyên; câu toast không đổi (`vi.ts:314`) |

**S-9. (MỚI) Chưa có ma trận WF×tay: 13/15 workflow chưa từng rà từng bước bằng tay.**
- Vị trí: không có tài liệu nào liệt kê bước nào của WF-01..WF-15 làm được bằng tay (chỉ có WF-11 s1 qua V31 và WF-10 s2 qua B3).
- Bằng chứng: Phiên 01 và Phiên 02 đều phải suy luận từ thao tác tay chung thay vì đối chiếu từng bước. Các bước cần nút bấm/nút quick-action/nhập số/slider (vd. châm lửa N-5b, "Lắp bộ", đổi thang đo) là nhóm rủi ro chưa rà.
- Đề xuất: 1 vòng rà soát (không code): lập bảng 15 workflow × từng bước × (tay / chuột / chưa biết), đối chiếu code thật như V31 đã làm cho WF-11; đưa vào tài liệu giáo viên. Làm sau V32 (KT-01) vì xoay tay chưa ổn định thì rà WF-07 vô nghĩa.

**S-10. (MỚI) Chưa có kịch bản 2 phút đầu tiết + tài liệu giáo viên cho tiết dùng tay (nay phải gồm bước 0 bằng chuột).**
- Vị trí: không có file tài liệu giáo viên nào cho tiết tay; S-1 Phiên 01 đã đề nghị nhưng chưa có.
- Đề xuất: viết tài liệu giáo viên gồm kịch bản §a4 (bước 0 chuột + hiệu chuẩn + làm mẫu snap lưới + câu cho phép dùng chuột khi mỏi tay) và hướng dẫn ánh sáng/đặt máy (S-3). Làm cùng đợt merge, rẻ, không cần vòng code riêng — nhưng phải làm trước tiết đầu tiên dùng tay thật.

**S-11. (MỚI — bổ sung cho N-2/V34) Cờ đồng ý theo phiên vẫn để lọt trường hợp đổi học sinh trong cùng tab chưa đóng.**
- Vị trí: phạm vi V34 (Phiên 01 §4) — cờ theo phiên.
- Bằng chứng: "theo phiên" = hỏi lại khi đóng trang/tab; học sinh B ngồi vào máy học sinh A khi tab còn mở vẫn thừa hưởng đồng ý. App không có danh tính theo học sinh để phân biệt (đúng quyết định riêng tư — không tài khoản).
- Đề xuất: giữ phạm vi V34 như cũ (đừng phình thành hệ thống tài khoản); phần còn lại là **quy trình giáo viên** — đóng tab/xóa dữ liệu trang web khi đổi học sinh — ghi vào "chờ người", đưa vào tài liệu giáo viên (S-10), không đưa vào vòng code.

### GHI CHÚ

**G-1–G-5. (Còn nguyên từ Phiên 01)** — Chuột/chạm/bàn phím vẫn làm được mọi workflow (giữ parity; bất kỳ tính năng nào chỉ làm được bằng tay phải gắn cờ và duyệt riêng); bộ ba an toàn buông nhẹ + grace 300 ms + `findFreeBenchLanding` giữ nguyên; hai tay cùng nhãn + One Euro β = 0 chưa tune (đúng là giữ β = 0 khi chưa đo); hoãn Web Worker là đúng; phân biệt rubric C-20 đã duyệt vs INT-11 chưa duyệt.

**G-6. (MỚI) Vòng 31 không làm khó hơn bằng chuột — đã kiểm.** Vòng 31 không sửa đường dock chuột, guard, hay solver (`INTL_VONG31_HAND_GAUZE_DROP.md` §6). Không workflow nào khó hơn bằng chuột sau Vòng 31.

**G-7. (MỚI) Vì sao N-5 không bị test bắt: fixture Vòng 31 đặt vật sẵn trên bàn.** Script `verify-vong31-hand-gauze-drop.ts` §0–§2 fixture đặt BKR/GRD trên bàn (đúng phạm vi "verdict đáp"), không có fixture nào cho đường kệ→bàn bằng tay. Bài học: vòng sau sửa A2 phải thêm fixture kệ→bàn, và ma trận WF×tay (S-9) phải rà từ lúc mở bài, không chỉ từ lúc vật đã ở trên bàn.

**G-8. (MỚI) `place` vs `release` lên lưới: cùng verdict, chỉ khác cảm giác.** Cả 3 đường thả (`release`/`place`/`tracking-lost`) đều qua `startHandDrop` và cùng verdict lưới (V31 §4) — khác nhau chỉ là quán tính/vận tốc lúc buông. Cảm giác khác nhau ra sao là mục đo mới D-19, chưa đo.

**G-9. (MỚI) Cốc thả lệch → modal Socrates HEATER_NO_PROTECTION là hành vi dạy học có chủ ý, không phải bug.** V31 §4 + Vòng 25: cốc đáp cạnh đèn đang cháy không có lưới vẫn trigger detector — đúng thiết kế. Giáo viên nên biết trước để không tưởng là lỗi khi học sinh thả lệch.

---

## Bảng "chưa đo" — cập nhật (22 mục)

17 mục Phiên 01 **đều còn "chưa đo"** — không mục nào đổi trạng thái sau Vòng 31. Thêm 5 mục mới từ V31 §7 (đánh dấu ★).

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
| 18 ★ | Cảm giác đặt cốc lên lưới bằng tay | Snap 5 cm vừa tay, cốc "dính" đúng tâm lưới | **Chưa đo** | Tay thật, WF-11 trên UI thật (V31 §7) |
| 19 ★ | `place` (nắm tay đặt nhẹ) vs `release` (buông giữ quán tính) lên lưới | Cảm giác khác nhau ra sao | **Chưa đo** | Tay thật, so sánh 2 đường thả (V31 §7) |
| 20 ★ | Snap nhảy lên 0,093 m khi buông thấp hơn mặt lưới | Không giật | **Chưa đo** | Tay thật, buông dưới mặt lưới (V31 §7) |
| 21 ★ | WF-11 trọn vẹn bằng tay trên UI thật | Từ mở bài tới đo xong, không chuột | **Chưa đo** | Tay thật, cả tiết WF-11 (V31 §7) — và phải tính N-5 (kệ + châm lửa) |
| 22 ★ | Vật đáp cạnh đèn + modal Socrates HEATER_NO_PROTECTION khi thả lệch | Học sinh hiểu, không hoảng | **Chưa đo** | Tay thật, thả lệch cố ý (V31 §7) |

**Ghi chú về phương pháp:** Tôi không bịa bất kỳ số đo nào trong bảng trên. Mọi con số hiệu năng trong báo cáo này đều lấy từ tài liệu (ngân sách thiết kế/mục tiêu) hoặc từ code đã đọc, và được ghi rõ là "chưa đo" khi chưa có số đo thật.

---

## Chờ người / máy / lab — cập nhật (so với Phiên 01 §7)

- **Chờ merge/deploy (thuộc về người dùng, hội đồng không quyết):** không đổi — code Vòng 6–31 + GĐ1–GĐ5 chỉ ở local, web vẫn Batch 1 + Vòng 1–5; đóng PR #3/#4/#5 thừa + 1 PR merge; sau merge chạy checklist đo máy thật (GĐ4 §7).
- **Chờ đo máy thật / tay thật / lớp thật (sau merge):** bảng 22 mục "chưa đo" (17 cũ + 5 mới ★). Thêm vào checklist buổi đo: **kiểm N-5 bằng tay thật** — lấy đồ từ kệ xuống bàn bằng tay (kỳ vọng: kẹt cho tới khi A2 sửa) và châm lửa bằng tay (kỳ vọng: không làm được cho tới khi có đường tay tới quick-action); đo cảm giác đặt cốc lên lưới (D-18–D-20); chạy trọn WF-11 bằng tay trên UI thật (D-21).
- **Chờ giáo viên / nhà trường / pháp chế:** không đổi + bổ sung: (1) duyệt INT-11 (giữ banner chờ duyệt); (2) duyệt chính sách camera bằng văn bản + mẫu đồng ý phụ huynh (N-2); (3) quy trình máy dùng chung — đóng tab/xóa dữ liệu trang web khi đổi học sinh (S-11); (4) kịch bản 2 phút đầu tiết + hướng dẫn ánh sáng/đặt máy (S-10) — giáo viên duyệt trước tiết đầu tiên dùng tay.
- **Chờ lab xác nhận (bảng 22 giả định, Phiên 01 §7):** không đổi trong phiên này (Vòng 31 không chạm solver/giả định lab).
- **Backlog dài hạn (không phải vòng tay):** không đổi — B1 (mô hình quang học thấu kính nghiêng, WF-06), B2 (tách nhiệt kế khi bầu vượt miệng bình — chỉ khi giáo viên yêu cầu), B3 (cử chỉ rót nước cho tay, WF-10 s2).

---

## Đề xuất gửi AI Điều hành (xếp hạng theo tác động lớp học)

1. **Nâng hạng A2 — làm Vòng 32 thay cho (hoặc gộp kiểm chứng cùng) KT-01:** A2 giờ là phần còn lại của A1 — không sửa A2 thì "WF-11 bằng tay" vẫn dở dang từ lúc mở bài. Sửa `nearest()` + cho `startHandDrop` đổi slot kệ→bàn + test kệ→bàn bằng tay (G-7). Nếu Điều hành giữ V32 = KT-01 theo Phiên 01 §4, thì A2 phải là V33, trước WF-05 — vì A2 chặn workflow, WF-05 không chặn workflow nào ở mức không thể làm (lập luận Phiên 01 §3.1 vẫn đúng, chỉ đổi chủ thể).
2. **Sửa tuyên bố "WF-11 hoàn toàn bằng tay" trong doc Vòng 31** (N-5.3, doc-only, làm chung với vòng gần nhất, không tách vòng riêng): ghi rõ điều kiện "dụng cụ đã ở trên bàn, đèn đã châm".
3. **V34 (N-2) giữ nguyên phạm vi** — cờ theo phiên + checkbox phụ huynh + i18n + tài liệu giáo viên; quy trình đổi học sinh (S-11) là việc "chờ người", không phình phạm vi code.
4. **Ma trận WF×tay (S-9) + tài liệu giáo viên gồm kịch bản 2 phút (S-10)** — rà soát không code, làm sau khi tay xoay ổn định (V32 KT-01), trước tiết đầu tiên dùng tay thật.
5. **Sau merge, đo 1 buổi trên máy trường + tay học sinh thật** (N-3; 22 mục "chưa đo", ưu tiên D-18–D-22 mới + kiểm N-5 bằng tay thật) — chặn mọi tuyên bố "đạt".

*— Hết báo cáo 04-ung-dung. AI Ứng dụng đóng góp, Phiên 02, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.*
