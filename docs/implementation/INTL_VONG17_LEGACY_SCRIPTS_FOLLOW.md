# Vòng 17 — Sửa 4 script kiểm định cũ + trạng thái follow / rubric / INT-11

- Ngày làm: 2026-11-27 (buổi sáng, sau Vòng 16).
- Phạm vi vòng này (bước 1): chỉ sửa 4 script kiểm định legacy bị stale. **Không chạm code sản phẩm** (cả 4 đều là script/fixture cũ lỗi thời, không phải lỗi sản phẩm), không đổi giá trị GUM, không khôi phục code cũ Vòng 13/14 đã xóa, không làm follow mechanism / rubric / INT-11 (3 mục này vẫn chờ quyết định — xem §3).
- Cơ sở: thiết kế/chẩn đoán Vòng 17 (chạy toàn bộ 56 script, xác định đúng 4 script lỗi, không phải hồi quy Vòng 16).

## §1. Bốn script đã sửa/xóa

### 1.1. `scripts/verify-host-image-bridge.ts` — assert hardcode 16 → đếm động (stale từ Vòng 4)

- **Lỗi cũ:** `assert(count === 16)` tại `:238–239` (`Object.keys(PREINSTALLED_LIBRARY_REAL_PHOTOS).length === 16`), nhưng map hiện có 19 entry (Vòng 4 thêm module STR, library index 19 → 21). Cả 19 file ảnh thật đều tồn tại.
- **Sửa (Vòng 17, `verify-host-image-bridge.ts:238–258`):** bỏ số tuyệt đối, đếm động số thư mục trong `public/libraries3DLab/` có file ảnh thật (`assets/*.{webp,png,jpg,jpeg}`) rồi assert số entry trong map == số thư mục đó; log Test #13 in số đếm được (`${count}`) thay cho "16" cứng.
- **Kết quả chạy lại:** exit 0 — `[PASS] Test #13: Toàn bộ 19 gói thiết bị trong /public/libraries3DLab có đủ ảnh 240×240 (1:1 contain) và manifest.json`.
- Lần sau thêm ảnh thật không phải sửa số tay nữa.

### 1.2. `scripts/verify-mapping.ts` — tự sinh input khi thiếu (lỗi môi trường có từ trước)

- **Lỗi cũ:** đọc `./scripts/full_equipment_details.json` ngay dòng 3; file này là output của `scripts/generate-equipment-report-data.ts` và chưa từng có trong bản sao chạy → crash `ENOENT`.
- **Sửa (Vòng 17, `verify-mapping.ts:1–13`):** nếu file JSON chưa tồn tại, script tự chạy `npx tsx scripts/generate-equipment-report-data.ts` (qua `execSync`, `stdio: 'inherit'`) rồi mới đọc. Script tự đủ, không phụ thuộc file sinh ra có được commit hay không.
- **Kiểm chứng tự sinh:** đã dời file JSON đi, chạy lại → script tự sinh ("Generated detailed report for all 52 equipment items"), in "Equipment count: 52, Mesh analysis count: 36" và "All equipment mapped to mesh analysis!", **exit 0**. File `scripts/full_equipment_details.json` (142.215 byte, 52 mục) hiện có lại trong bản sao do script tự sinh.
- **Mở rộng chưa làm:** 12 archetype thiếu mục trong `scripts/archetype_mesh_analysis.json` chỉ là cảnh báo (`console.warn`, không fail): `ruler-30`, `digital-stopwatch`, `test-tube`, `alcohol-burner`, `chemical-sample`, `resistor-sample`, `rheostat`, `wire-gauze`, `incandescent-lamp-socket`, `plant-twig-leafy`, `plant-twig-bare`, `ph-indicator-strip`. Bổ sung cần dữ liệu mesh thật từng archetype — stretch goal, không chặn xanh.

### 1.3. `scripts/verify-ux-wiring-hud-controls.ts` — viết lại UX-05/UX-07 theo implementation hiện tại (10/12 → 12/12)

- **Lỗi cũ:** cả hai check đều string-match vào code cũ, fail dù hành vi còn nguyên hoặc đã đổi có chủ ý. Đo thật trước sửa: **10/12 PASS** (hiệu chỉnh doc Vòng 16: doc ghi "11 PASS, 2 FAIL" là cộng sai — 10 + 2 = 12).
- **UX-05 — "Bắt nhạy cọc cắm 2 chiều trong 6.5cm":** check cũ đòi comment cũ + `dPos < 0.065 || dNeg < 0.065` (`:66–68` cũ). Sửa (`verify-ux-wiring-hud-controls.ts:66–74`): assert `instObj.getObjectByName('terminal_pos')` + `('terminal_neg')` + `if (minD < 0.065)` — phát hiện gần cọc bằng raycaster trong luồng click-to-connect Vòng 13 (`src/three-runtime/LabViewport3D.tsx:7299–7314`).
- **UX-07 — "Bật nguồn đèn sáng ngay tức thì":** check cũ đòi `wirePosConnected: nextCablesPlugged` (`:74–76` cũ) — biến này đã bị Vòng 14 xóa có chủ ý. Sửa (`verify-ux-wiring-hud-controls.ts:85–96`): assert handler `toggle-psu-power` (`LabViewport3D.tsx:8860–8890`) có `plugLampWire('pos')` + `plugLampWire('neg')` + `isLampLit: willLight` kèm điều kiện `wiresClosed && psuV >= 2.5`. **Không khôi phục `wirePosConnected`/`nextCablesPlugged`.** Ghi nhận chẩn đoán: hành vi "bật nguồn → đèn sáng" không hề bị xóa — Vòng 14 (1g) ghi dây thật vào `scene.circuitWires` (doc Vòng 16 §7 về mục này là chưa đủ).
- **Kết quả chạy lại:** **12/12 tiêu chí PASS (100.0%)**, exit 0. 10 check còn lại không động vào.

### 1.4. `scripts/verify-vong7-gum-tmp.ts` — XÓA (script tmp Vòng 7, đã có suite chuẩn phủ)

- **Lỗi cũ:** 25 PASS, 5 FAIL — kỳ vọng Vòng 7 đã lỗi thời: 3 check ρ ±0,16 (Vòng 9 đổi có chủ ý thành ±0,09 nhờ tương quan), 1 check C% U95 thô ≈ 0,0285 (đã tinh chỉnh thành 0,0271), 1 check "± chưa rõ" (lỗi setup test: script tmp không preload bảng i18n lazy-load từ Vòng 8 nên `translate()` trả lại key).
- **Xóa theo phương án (a) của thiết kế:** mọi hành vi nó kiểm đều đã có suite chuẩn xanh phủ — `verify-vong9-gum-correlated.ts` (37 PASS, ρ = 2,70 ± 0,09), `verify-vong15-gum-remaining.ts` (78 PASS), `verify-vong6-xapi-gum.ts` (60 PASS, case "± chưa rõ").
- **Kiểm tra trước khi xóa:** grep toàn repo — không có battery/runner/package.json nào gọi tên nó; chỉ hai doc nhắc tới như tài liệu lịch sử (`docs/implementation/INTL_VONG7_CHUNK_SCENE_I18N_LTI_GUM.md:203`, `docs/implementation/INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md:467`) — **để nguyên hai doc đó, không sửa doc cũ**.
- **Không đổi giá trị GUM:** ρ ±0,09 / C% 0,0271 (Vòng 9) là đúng, giữ nguyên.

## §2. Checkpoint C1 — kết quả kiểm định cuối bước (1)

- `npx tsc --noEmit`: **exit 0**.
- Chạy toàn bộ script `scripts/verify-*.ts`: **55/55 script exit 0** (trước Vòng 17 là 56 script, 52 xanh + 4 lỗi; sau Vòng 17 còn 55 script vì đã xóa 1 script tmp theo §1.4 — hiệu chỉnh nhỏ so với thiết kế ghi "56/56": con số đúng là 55/55 sau khi xóa).
- Battery đếm được (41 script theo bảng Vòng 16): **2.041 PASS, 0 FAIL, 3 SKIP** — không lệch script nào so với bảng Vòng 16 (kiểm tra từng dòng tổng: 36 script khớp format `N PASSED, M FAILED[, K SKIPPED]` = 1.833 PASS; 5 script format khác — `verify-vong7-scorm-tmp` 40, `verify-vong9-lti-launch` 52, `verify-vong10-lti-login-nonce` 43, `verify-vong15-data-policy` 49, `verify-scientific-interaction` 24/24 — cộng thêm 208; tổng 1.833 + 208 = 2.041).
- Chunk chính: không chạm code sản phẩm nên không đổi; `verify-vong12-chunk` 16 PASS (trần 1.048.576 B vẫn giữ).
- Log đầy đủ từng script: `/tmp/vong17-verify/logs/` (bản ghi tạm trên máy kiểm định, không commit).

## §3. Ba mục còn lại của Vòng 17 — CHỜ QUYẾT ĐỊNH, không làm code

### 3a. Follow mechanism "vật con đi theo vật cha" — chờ quyết định UX của người dùng

- Trạng thái hiện tại (đã kiểm chứng): `src/three-runtime/gauzeSnap.ts:16` ghi rõ quyết định có chủ ý: **"KHÔNG có cơ chế cốc đi theo lưới: khi GRD dời/xoá/lên kệ thì reconcile hạ cốc về y = 0 + clear attachment"**. Hành vi hiện tại an toàn (không vật bay/lơ lửng), là quyết định thiết kế, không phải bug.
- 6 câu hỏi cần người dùng quyết trước khi làm code:
  1. Kéo lưới sang chỗ khác thì cốc đi theo, hay rơi xuống bàn (hành vi hiện tại)?
  2. Lưới lên kệ thì cốc đi theo lên kệ, hay ở lại bàn?
  3. Xóa lưới thì cốc rơi về bàn (hiện tại), hay đi theo vào thùng rác / bị xóa cùng?
  4. Lưới đang có đèn cháy bên dưới thì kéo lưới đi — cốc đi theo qua lửa có sao không?
  5. Phạm vi: chỉ BKR + FLK (như snap 'on-gauze' hiện tại), hay mở rộng cho DST kit / đĩa sứ / ống đong?
  6. Cách di chuyển: cốc snap theo ngay lập tức, hay có hoạt ảnh/độ trễ đi theo?
- Không có câu trả lời thì Vòng 17 chỉ ghi thiết kế chờ quyết, không viết code follow.

### 3b. Rubric C-20 (chấm tự động) — chờ người dùng duyệt số

- Số đề xuất (từ Vòng 16, chưa đổi): **100 điểm/bài** chia đều theo số bước; **−5 điểm / lý do FAIL khác nhau** (sàn 50% trọng số bước); **−10 / loại ngộ nhận** Socrates; **−3 / lần hiện gợi ý, tối đa −9**; **−5 / lần xác nhận meniscus sai, tối đa −10**; nút "📊 Xem điểm", áp dụng WF-08/WF-01/WF-12; xuất PDF mặc định `window.print` (không jsPDF); giao diện ghi **"rubric chờ duyệt"**.
- Code đã xong (Vòng 16), chỉ chờ người dùng duyệt hoặc sửa các con số trên trước khi merge. Không có việc code nào khác cho mục này trong Vòng 17.

### 3c. INT-11 (bản đồ chương trình) — chờ giáo viên duyệt

- `src/data/curriculumMap.ts` (lazy) + `CurriculumMapModal` đã xong (Vòng 16); GDPT lấy nguyên văn từ `curriculumLessonVi`, NGSS chỉ điền khi khớp chắc chắn, **mọi dòng đều `status: 'pending-teacher-review'`**, viewer có banner "CHỜ GIÁO VIÊN DUYỆT". Không có việc code nào khác cho tới khi giáo viên duyệt (duyệt = đổi cờ trong data module ở vòng sau). Không tự tuyên bố đạt chuẩn.

## §4. KHÔNG làm trong Vòng 17 (bước 1)

- Khôi phục `wirePosConnected`/`nextCablesPlugged` hay bất kỳ code cũ nào Vòng 13/14 đã xóa có chủ ý.
- Đổi giá trị GUM ρ/C% về số Vòng 7 (±0,16 / 0,0285) — giá trị Vòng 9 (±0,09 / 0,0271) là đúng và đã có suite chuẩn.
- Bổ sung 12 mục mesh-analysis (chỉ là warning) trừ khi còn thời gian sau checkpoint C1.
- Follow mechanism khi chưa có quyết định UX (§3a); rubric số mới khi chưa duyệt (§3b); tuyên bố đạt chuẩn INT-11 (§3c).
- LTI/KV end-to-end, kiểm thử tay thật trên UI/camera/screen-reader (cần thiết bị thật sau merge).
- Push / merge / tạo nhánh / PR (ngoài phạm vi vòng này).
