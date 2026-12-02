# VÒNG 15 — GUM còn lại (WF-04/06/07) + Mở rộng mạng chỉ dẫn (WF-01/WF-12) + Chính sách dữ liệu INT-33

> Ngày: 27/11/2026. Trạng thái: **HOÀN THÀNH + ĐÃ KIỂM ĐỊNH** (bản sao chạy thử
> `~/workspace/openlab-3d-v250-run` — local only, chưa đẩy lên GitHub).
> Tổng kiểm định cuối vòng: **1.741 PASS, 0 FAIL, 3 SKIP** (tsc 0, build 0,
> chunk chính 1.027.226 B, biên 21.350 B — xem §5).

Vòng 15 làm 3 phần theo thiết kế §0–§7 (không có tài liệu thiết kế riêng —
thiết kế nằm trong handoff). Không có mục nào của thiết kế bị cắt sang Vòng 16;
các mục §6 của thiết kế (INT-11, C-20, U(n), CYLINDER_DROP_HEAVY qua tay,
HAND-02, LTI/KV end-to-end, A7, follow mechanism, kiểm thử tay thật) vẫn ở
backlog Vòng 16+ như cũ.

---

## (A) GUM còn lại cho WF-04 / WF-06 / WF-07

### (A.0) Chuỗi đo Δt — phát hiện gốc

Chuỗi Δt của WF-04 **không tồn tại ở runtime**: `recordedTimeS` chỉ được ghi
trong boiling loop (chỉ chạy khi đèn cồn đang cháy); không có photogate, không
có nút Start/Stop; catalog ghi 0,01 s nhưng sim tick 450 ms.

- Tách increment đồng hồ khỏi boiling loop: effect riêng trong `App.tsx`
  (cạnh boiling loop), `setInterval` 450 ms, chỉ khi có instance
  `digital-stopwatch` với `instanceState.isTimerRunning === true`; mỗi tick
  `recordedTimeS += 0,45`.
- Xoá nhánh đồng hồ khỏi boiling loop và `isTimerRunning: false` trong handler
  làm nguội — làm nguội nước không dừng đồng hồ của học sinh nữa; chỉ
  Start/Stop/Reset bằng tay mới đổi trạng thái.
- Preset demo đặt đồng hồ `isTimerRunning: false, recordedTimeS: 0` (preset
  tự chạy cũ là lý do WF-11 s3d từng không tin được số thời gian).
- Guard WF-04 s2/s3 chấp nhận cả `STW-0001` (digital-stopwatch — dụng cụ đo
  thời gian duy nhất; đã kiểm chứng không tồn tại archetype `digital-timer`
  hay assetId `TMR`/`TIM`).
- `DeviceControlInspector.tsx`: 3 nút cho archetype `digital-stopwatch`
  (▶ Bắt đầu → `isTimerRunning: true`, giữ số cũ; ⏸ Dừng → `false`;
  ↺ Đặt lại → `recordedTimeS: 0, isTimerRunning: false`) + hiển thị Δt trực
  tiếp. LCD 3D đã hiện `recordedTimeS` nên không sửa hiển thị 3D.
- Catalog `mockCatalog.ts`: bỏ "(0.01 s)" khỏi tên đồng hồ, ghi rõ độ phân
  giải sim 0,45 s/tick.
- Entry TT38 mới `SIM_DIGITAL_STOPWATCH` (leastCount 0,45, instrumentalError 0,
  `status: 'reported'`). **CẤM** tái dùng `DIGITAL_STOPWATCH_001S` cho Δt WF-04.
- Sửa honesty WF-11 s3d: lý do cũ nói thời gian ngắn "có thể do bấm nút
  preset hoặc bấm chuyển bước" — nay không còn khả thi (preset không tự chạy,
  chuyển bước không chạm đồng hồ); lý do mới hướng dẫn bấm Bắt đầu khi châm
  lửa, Dừng khi nước sôi (guard + template vi/en, param p0/p1 không đổi).

### (a.1) U(v) — WF-04

- Helper `propagateVelocityUncertainty(sM, dtS, uDtS)` trong
  `IsoGUMMetrologyEngine.ts` (cạnh `propagateDensityUncertainty`): v = s/Δt,
  ∂v/∂s = 1/Δt, ∂v/∂Δt = −s/Δt², qua `propagateUncertainty`. U(Δt) từ entry
  `SIM_DIGITAL_STOPWATCH` qua `splitSystematicRandom` (u_rand = 0,45/(2√3)
  ≈ 0,13 s; U95 ≈ 0,26 s). s = 0,50 m danh nghĩa theo bố trí, U(s) = 0 (ghi rõ).
- Hiện trong reason pass guard WF-04 s3, template `guard.wf04.s3d` thêm param
  p2 = U95(v): "Δt = {p0} s ⟹ v = {p1} ± {p2} m/s (s = 0,50 m theo bố trí)".
  Ví dụ test: Δt = 1,35 s → **v = 0,37 ± 0,07 m/s**.
- p1/p2 truyền dạng chuỗi `toFixed` (không phải số) để parity vi/en không vỡ.
- **Giới hạn (ghi trong code + doc):** U(v) chỉ tính từ lượng tử tick, **chưa
  kể thời gian phản ứng bấm tay** — không có giá trị khả tín, không bịa số.

### (a.2) U(f) — WF-06

- Entry TT38 `OPTICAL_BENCH_RAIL_100CM` (leastCount 1,0 cm — vạch ray 1 vạch/cm
  trên 90 cm, nhãn mỗi 5 cm, `ProceduralLabModels.ts:1613`; instrumentalError 0,
  `status: 'reported'`).
- Helper `propagateLensUncertainty(dCm, dPrimeCm)`: f = d·d′/(d+d′);
  ∂f/∂d = d′²/(d+d′)², ∂f/∂d′ = d²/(d+d′)²; U(d) = U(d′) = U95 ≈ 0,58 cm
  (tính trong helper từ entry qua `splitSystematicRandom`).
- Hiện trong reason pass guard WF-06 s3 (param f và U(f) thêm vào template
  `guard.wf06.s3d`). Ví dụ test: d = d′ = 20,0 cm → **f = 10,00 ± 0,20 cm**.
- DCI không có section thấu kính (đã kiểm chứng bằng grep) nên chỉ reason guard.
- **Ghi rõ (không đổi dung sai):** dung sai nét ảnh của guard 0,8 cm trong khi
  U95(d′) = 0,58 cm — vùng nét/mờ gần biên không phân giải được bằng số đo;
  đây là quyết định sư phạm. KHÔNG làm U cho `computedMag`.

### (a.3) U(i) — WF-07

- Entry TT38 `PROTRACTOR_360` (leastCount 5° — vạch nhỏ 5°, vạch lớn 10°,
  `ProceduralLabModels.ts:888–910`; instrumentalError 0, `status: 'reported'`).
- U95(i) ≈ 2,9° (2·5/(2√3) = 2,8868, làm tròn 1 chữ số thập phân). Hiện trong
  reason guard WF-07 s2e/s3d (param U(i), dạng "i = 45° ± 2,9° (đọc trên đĩa
  chia độ)"); U(i) truyền dạng SỐ để `translate()` định dạng theo locale
  (vi "2,9", en "2.9").
- **Ghi rõ trong doc + comment (không đổi dung sai ±2°):** dung sai guard
  |i−45°| ≤ 2° áp cho giá trị đặt bằng thanh trượt (chính xác trong sim),
  không phải số đọc trên đĩa (U95 ≈ 2,9°). Đã kiểm chứng i = 48° vẫn fail s2d.
- **CẤM:** KHÔNG thêm helper `propagateSnellUncertainty` — r suy ra từ i với
  n = 1,5 giả định sẵn, lan truyền U(n) là sai toán học. Test khóa tĩnh: assert
  helper không tồn tại (runtime `undefined` + không có `static
  propagateSnellUncertainty` + không có lời gọi trong engine).

### Kiểm định (A)

- Script mới `scripts/verify-vong15-gum-remaining.ts` — **77 PASS**.
- `verify-all-15-workflows` 77 (fixture WF-04 s3 / WF-06 s3 / WF-07 s3 với
  reason mới; số check giữ 77), `verify-wf09-wf15-guards` 71,
  `verify-vong13-heater` 38 (hồi quy WF-11).
- CHECKPOINT A1 và A2 đều xanh. Bài học (gặp 2 lần): file dùng `\\` cho LaTeX
  trong chuỗi TS; `muse.edit` nhận tham số verbatim — kiểm chứng bằng
  `od -c` / sed trước khi sửa dòng LaTeX.

---

## (B) Mở rộng mạng chỉ dẫn WF-08 → WF-01 + WF-12

- Module thuần mới `src/components/panels/guidePilotConfig.ts` (test được
  trong tsx): `PILOT_WORKFLOWS` — WF-08 [OL3D-EQP-LEV-0001] (giữ nguyên),
  WF-01 [OL3D-EQP-BAL-0001, OL3D-EQP-BKR-0001] (cần cả cân + cốc),
  WF-12 [OL3D-EQP-PSU-0001, OL3D-EQP-RES-0001] (nguồn + điện trở mẫu);
  assetId đã xác nhận trong `mockCatalog.ts`. Thứ tự bảng = độ ưu tiên
  (WF-08 đầu, giữ hành vi Vòng 5).
- `pickPilotWorkflow(instances, activeWorkflowId)`: entry đầu tiên đủ trigger
  trên bàn VÀ (không có workflow đang chạy HOẶC workflow đang chạy chính là
  entry đó) thì kích hoạt; workflow đang chạy là workflow không-thí-điểm thì
  không kích hoạt gì; trigger dỡ xuống thì stop workflow thí điểm đó + tắt card.
- `LabViewport3D.tsx` `refreshGuidePilot` tổng quát hoá theo bảng; mọi
  hard-code `'WF-08'` trong hàm thay bằng `entry.workflowId` (log, workflowId,
  `summaryKey`, card hoàn thành). Cap tia neural (tối đa 3 tia, chỉ ứng viên
  khớp `requiredArchetypes` của bước hiện tại) tổng quát hoá từ
  `=== 'WF-08'` thành `isPilotWorkflow(...)`.
- `GuideNextActionCard.tsx`: `GuideNextAction` thêm `workflowId` (tùy chọn);
  nhánh hoàn thành lấy workflowId từ props (fallback 'WF-08'); body hoàn thành
  qua map tĩnh WF-08 → `guide.wf08.completedBody`, WF-01 →
  `guide.wf01.completedBody`, WF-12 → `guide.wf12.completedBody`, còn lại
  `guide.completedBody` chung (đã đổi câu trung tính).
- `ExperimentWorkflows.ts`: 7 bước mới có `instructionKey`/`actionKey` song
  song (WF-01: 4 bước; WF-12: 3 bước) + `hintKey` cho nhánh fail CỐT LÕI của
  mỗi bước (WF-01 s1b/s2b/s3b/s4b; WF-12 s1w/s2g/s3b). **Quyết định (ghi trong
  code):** hint mỗi bước = `hintVi` của nhánh fail cốt lõi, nguyên văn; các
  nhánh khác giữ `hintVi` riêng KHÔNG có `hintKey` (card fallback về `hintVi`
  như hành vi trước Vòng 10). Lý do: `hintKey` mỗi bước phải thỏa parity N8
  (`translate('vi', hintKey) === hintVi`), và các hint riêng có giá trị sư
  phạm; trigger thí điểm bảo đảm các fail khi pilot đang chạy chủ yếu là fail
  cốt lõi (ví dụ WF-01 s1a không xảy ra khi pilot đang chạy vì BAL là trigger).
- i18n: 21 key mới `guide.wf01.s{1-4}.{instruction,action,hint}` +
  `guide.wf12.s{1-3}.{instruction,action,hint}` trong vi.ts/en.ts, **dịch tay**
  từ `instructionVi`/`suggestedActionVi`/`hintVi` hiện có (không dùng máy dịch;
  WF-12 s1 instruction giữ LaTeX `$R = 10\,\Omega$` ở vi cho parity N8 — card
  không render công thức, như trước; en dùng 'R = 10 Ω' thuần). + 3 key
  `completedBody` (wf08/wf01/wf12). `scientificConceptVi` KHÔNG dịch.
- `verify-i18n.ts`: exception (I) cho LabViewport3D đổi từ `'WF-08 bước'`
  thành `'bước ${'` (log là summaryVi — audit trail); N8 mở rộng vòng lặp
  WF-01/WF-12 + 7 trường hợp hint → verify-i18n 200 → **256 PASS, 2 SKIP**.
- Script mới `scripts/verify-vong15-guide-expand.ts` — **107 PASS** (bảng 3
  entry, `pickPilotWorkflow` 17 trường hợp incl. hidden `visible=false`,
  workflow không-thí-điểm đang chạy, trigger dỡ xuống; 24 key vi+en + en sạch;
  parity N8 từng bước; 7 trường hợp hint cốt lõi qua engine singleton
  `getInstance()`; render card hoàn thành 3 workflow × 2 ngôn ngữ; dây nối
  LabViewport3D). Hồi quy pilot WF-08: `verify-vong5-guide-gravity` 62 PASS
  (hành vi không đổi).

---

## (C) Chính sách dữ liệu học sinh INT-33

### Kiểm kê dữ liệu (grep toàn repo, cả 2 kiểu quote + `document.cookie` + `sessionStorage` + `fetch(`)

- **localStorage (không rời khỏi máy theo mặc định):** `ol3d_language_v1` (vi/en);
  `ol3d_xapi_actor_v1` (tên + mbox email hoặc tài khoản LMS, nhập tay trong
  XapiPanel); `ol3d_xapi_outbox_v1` (tối đa 500 FIFO) + `ol3d_xapi_pending_v1`;
  `ol3d_xapi_lrs_url_v1` (URL LRS do giáo viên nhập); `ol3d_cmi5_config_v1`;
  `ol3d_lti_session_v1` (cờ {v, expiresAt}, không PII);
  `openlab_saved_projects_v1` (dự án đã lưu);
  `ol3d_recent_equipment_searches_v1` (5 từ khóa tìm thiết bị gần nhất);
  `ol3d_custom_real_photos_v1` (ảnh thật do giáo viên tải lên, nén ≤ 200 KB);
  `ol3d_readout_font_scale_v1`; `openlab_neural_guide_enabled`,
  `openlab_epistemic_layer_enabled`; khóa thư viện `ol3d_library_base_path`,
  `ol3d_library_path_applied_v1`, `ol3d_library_auto_dl`,
  `ol3d_library_main_pulse_v1`, `ol3d_library_sync_pulse_v1` +
  BroadcastChannel `ol3d_library_live_sync_v1` (giữa các tab cùng máy) +
  IndexedDB `OpenLab3D_LibrariesDisk_DB_v1` (thư viện 3D đã tải, không phải dữ
  liệu học sinh). Mới ở Vòng 15: `ol3d_camera_consent_v1`,
  `ol3d_teacher_camera_disabled_v1`.
- **Cookie (máy chủ Vercel, HttpOnly, Secure):** `ol3d_lti_session` (JWT phiên
  LTI: sub, name, email chỉ khi LMS cung cấp; hết hạn 4 giờ),
  `ol3d_lti_state` (state+nonce đăng nhập, 600 s, dùng một lần, xóa sau khi dùng).
- **Mạng ra ngoài (chỉ khi nhà trường đã cấu hình):** statement xAPI → LRS đã
  cấu hình (mặc định KHÔNG có LRS — outbox nằm trên máy); `POST /api/lti/score`
  + `GET /api/lti/session` (trả điểm LTI); `/libraries3DLab/library-index.json`
  (chỉ mục thư viện cục bộ).
- **Camera:** `HandTrackingController.ts:81–86` getUserMedia chỉ sau khi người
  dùng bấm; fetch duy nhất là HEAD kiểm tra file model local (`urlExists`, :29
  — không gửi dữ liệu); khung hình / điểm mốc không bao giờ gửi hay lưu (0
  `fetch`/`XHR`/`localStorage`/`sessionStorage`/`IndexedDB`/`sendBeacon` trong
  `src/hand-tracking/` và `src/components/hand-tracking/` ngoài HEAD đó).
- **LabEventLog:** chỉ trong bộ nhớ (`eventLogs` useState trong LabViewport3D);
  chỉ thành statement xAPI khi đã cấu hình LRS (dây nối Vòng 6 B).
  `scormRteShim.ts` không có fetch/postMessage/localStorage.
- **Không thu thập:** không tài khoản/mật khẩu, không vị trí, không quảng cáo /
  theo dõi bên thứ ba.

### Tài liệu chính sách

- `docs/privacy/CHINH_SACH_DU_LIEU.md` (tiếng Việt, ~1 trang + bảng kiểm kê
  đầy đủ) và `docs/privacy/PRIVACY_POLICY.md` (tiếng Anh song song): thu gì,
  để làm gì, giữ bao lâu, xóa thế nào (nút xóa trong panel xAPI + xóa dữ liệu
  trang web trong trình duyệt), camera (xử lý hoàn toàn trên máy, không gửi /
  không lưu khung hình hay điểm mốc, tắt mặc định, đồng ý theo Nghị định
  13/2023 Điều 20). Đầu văn bản ghi rõ: do đội dự án soạn từ hành vi code thực
  tế, cần nhà trường / pháp chế duyệt trước khi tuyên bố tuân thủ — **không
  phải tư vấn pháp lý**.

### Code

- Module thuần `src/packaging/cameraConsent.ts` (nhận storage dạng
  `Pick<Storage,...>` để test được trong tsx):
  `CAMERA_CONSENT_KEY = 'ol3d_camera_consent_v1'`,
  `TEACHER_CAMERA_DISABLED_KEY = 'ol3d_teacher_camera_disabled_v1'`,
  `hasCameraConsent` / `recordCameraConsent` / `isTeacherCameraDisabled` /
  `setTeacherCameraDisabled` (cờ hỏng / v ≠ 1 / ngày không hợp lệ → chưa đồng
  ý; tắt công tắc thì xóa cờ).
- `src/components/modals/PrivacyPolicyModal.tsx` (lazy, mẫu các modal Vòng 7
  (A)): 2 variant dùng chung — `'policy'` (bản tóm tắt có cấu trúc, mở từ link
  "Chính sách dữ liệu" trong XapiPanel; bản đầy đủ ở file doc trong repo) và
  `'consent'` (cổng đồng ý camera, thêm banner vàng + 2 nút "Tôi đồng ý" /
  "Không đồng ý"). Mọi câu chữ qua key `privacy.*`.
- 23 key `privacy.*` mới trong vi.ts/en.ts (title, 4 mục stored/sent/camera/
  delete, reviewNote, fullDocNote, consentTitle/consentBody/consentAgree/
  consentDisagree, 3 toast, teacherSwitchLabel/Hint, teacherDisabledNote).
- **Consent gate** trong handler toggle camera `App.tsx` (trước
  `setIsHandCameraEnabled(true)`): giáo viên đã tắt → toast từ chối;
  lần đầu bật (chưa có cờ) → mở modal consent; đồng ý → ghi cờ
  `{ v: 1, consentedAt: <ISO> }` (không PII) rồi bật camera; không đồng ý → giữ
  tắt + toast giải thích dùng chuột/chạm/bàn phím thay thế. Các lần sau có cờ
  thì bật thẳng. `HandTrackingController.ts:81–86` không đổi.
- **Công tắc giáo viên:** cờ `ol3d_teacher_camera_disabled_v1` (localStorage
  boolean), đặt trong tab environment của `LabEnvironmentSpecModal` (không tạo
  trang cài đặt mới), **chỉ hiện khi `!isStudentMode`** (học sinh mở được modal
  nhưng không thấy/không đổi được công tắc). Khi cờ bật: nút camera TopNavBar
  mờ + `disabled` kèm chú thích "Giáo viên đã tắt camera cho lớp này"; handler
  toggle ở App cũng từ chối bật; tắt công tắc khi camera đang bật thì tắt luôn
  camera. State thuộc App, truyền qua cả 2 điểm render LabViewport3D
  (student + teacher).
- XapiPanel: link "Chính sách dữ liệu" (prop `onOpenPrivacyPolicy` từ App)
  đặt dưới nút Export/Clear outbox.
- **Giới hạn (ghi trong code + doc):** cờ localStorage trên máy giáo viên,
  không phải chính sách phía máy chủ — học sinh mở trên máy khác vẫn bật được
  camera (và sẽ lại hỏi đồng ý).

### Kiểm định (C)

- Script mới `scripts/verify-vong15-data-policy.ts` — **49 PASS, 0 FAIL**
  (module thuần 13 check incl. cờ hỏng/v≠1/ngày sai; doc 8 check; key 5 check;
  render modal policy+consent × vi+en 7 check; dây nối 12 check; camera không
  gửi/không lưu 3 check).
- Hồi quy: `verify-i18n` 256 PASS / 2 SKIP (đã sửa 1 FAIL do comment tiếng
  Việt của tôi trong TopNavBar.tsx — file i18n-clean, kể cả chữ "Vòng" trong
  comment; đổi sang "Round 15 (C)" + comment tiếng Anh), `verify-vong6-xapi-gum`
  60, `verify-vong5-guide-gravity` 62, `verify-hand-tracking` 31,
  `verify-vong12-chunk` 16.

---

## §5. Chunk + tổng kiểm định cuối vòng

- `npx tsc --noEmit`: exit 0. `npm run build`: exit 0.
- Chunk chính `dist/assets/index-*.js`: **1.027.226 B** (trước Vòng 15:
  1.023.352 B; A2/B: 1.024.982 B; (C) thêm ~2.244 B — module cameraConsent
  tĩnh trong App + handler toggle). Trần 1.048.576 B → **biên 21.350 B**,
  trên ngưỡng 20 KB nhưng chỉ dư **870 B**.
  ⚠️ **Cảnh báo cho Vòng 16:** biên đã sát ngưỡng. Nếu vòng sau thêm trọng
  lượng vào chunk chính và biên tụt dưới 20 KB thì áp Plan A trong doc Vòng 12
  §6 (lazy En preset) rồi đo lại; App.tsx vẫn chỉ nói chuyện với engine/modal
  nặng qua event hoặc dynamic import (bài học Vòng 12).
- Full battery cuối vòng — **1.741 PASS, 0 FAIL, 3 SKIP** (3 SKIP = giới hạn
  KaTeX CSS trong tsx đã biết: i18n 2 + socratic-en 1):

| Suite | Kết quả |
|---|---|
| verify-all-15-workflows | 77 |
| verify-wf07-wf08-guards | 27 |
| verify-wf09-wf15-guards | 71 |
| verify-hand-tracking | 31 |
| verify-vong4-guards | 109 |
| verify-vong5-guide-gravity | 62 |
| verify-vong6-intl | 34 |
| verify-vong6-xapi-gum | 60 |
| verify-vong7 | 43 |
| verify-vong7-scorm-tmp | 40 |
| verify-i18n | 256 / 2 SKIP |
| verify-vong9-bench-clamp | 44 |
| verify-vong9-first-paint | 28 |
| verify-vong9-gum-correlated | 37 |
| verify-vong9-lti-launch | 52 |
| verify-vong10-misconception7 | 26 |
| verify-vong10-lti-session | 26 |
| verify-vong10-lti-login-nonce | 43 |
| verify-vong11-detect6 | 34 |
| verify-vong11-meniscus | 38 |
| verify-vong11-socratic-en | 18 / 1 SKIP |
| verify-vong11-number-format | 13 |
| verify-vong12-chunk | 16 |
| verify-vong13-wiring | 73 |
| verify-vong13-heater-asset | 34 |
| verify-vong13-heater | 38 |
| verify-vong14-wf13-wiring | 77 |
| verify-vong14-olp-wiring | 27 |
| verify-vong14-gauze-snap | 30 |
| verify-vong14-polish | 20 |
| verify-scientific-interaction | 24/24 |
| verify-vong15-gum-remaining | 77 |
| verify-vong15-guide-expand | 107 |
| verify-vong15-data-policy | 49 |

---

## §6. Giới hạn còn tồn tại (không kiểm được ở vòng này)

- Tiêu chí "80% học sinh hoàn thành không cần hỏi giáo viên" **không kiểm
  được ở vòng này** — cần thử nghiệm với học sinh thật trên giao diện thật.
- Chính sách dữ liệu cần nhà trường / pháp chế duyệt trước khi tuyên bố tuân
  thủ (ghi trong cả 2 file doc + key `privacy.reviewNote` trong app).
- Chưa kiểm thử bằng tay trên giao diện thật: modal đồng ý camera, công tắc
  giáo viên, nút Bắt đầu/Dừng/Đặt lại của đồng hồ, nút "Xác nhận số đọc"
  meniscus, Socrates modal EN, CYLINDER_DROP_HEAVY qua event.
- Các giả định cần phòng lab xác nhận vẫn giữ nguyên: SOC 12 Ω, R_A = 0,01 Ω,
  R_V = 10 MΩ, ngưỡng vỡ kính 50 g / 10 cm, r_sys=+1, khối lượng/kích thước
  danh nghĩa của 10 asset Vòng 4, GRD 180 g, U(v) chưa kể thời gian phản ứng
  bấm tay, dung sai nét ảnh 0,8 cm vs U95(d′) = 0,58 cm (quyết định sư phạm).
- Không đẩy lên GitHub trong vòng này (theo nhiệm vụ): KHÔNG push
  `WF0708_NEW_BLOCK.ts.txt` (bản nháp ở gốc run copy),
  `openlab3d-scorm-2.5.0.zip` (build artifact), `public/hand-tracking/`
  (generated).

## §7. File đã đổi (Vòng 15 — để đẩy lên GitHub)

**Mới:** `src/packaging/cameraConsent.ts`,
`src/components/modals/PrivacyPolicyModal.tsx`,
`src/components/panels/guidePilotConfig.ts`,
`docs/privacy/CHINH_SACH_DU_LIEU.md`, `docs/privacy/PRIVACY_POLICY.md`,
`scripts/verify-vong15-gum-remaining.ts`,
`scripts/verify-vong15-guide-expand.ts`,
`scripts/verify-vong15-data-policy.ts`,
`docs/implementation/INTL_VONG15_GUM_GUIDE_PRIVACY.md` (file này).

**Sửa:** `src/App.tsx` (stopwatch effect riêng, preset demo, handler toggle
camera + consent gate, state công tắc giáo viên, lazy PrivacyPolicyModal,
props xuống TopNavBar/XapiPanel/LabViewport3D ×2),
`src/core-physics/IsoGUMMetrologyEngine.ts` (3 entry TT38 + 2 helper lan
truyền), `src/experiments/ExperimentWorkflows.ts` (reason U(v)/U(f)/U(i),
WF-11 s3d honesty, instructionKey/actionKey/hintKey 7 bước),
`src/i18n/vi.ts` + `src/i18n/en.ts` (21 key guide + 23 key privacy + param
mới cho guard.wf04.s3d / guard.wf06.s3d / guard.wf07.s2e/s3d),
`src/data/mockCatalog.ts` (tên đồng hồ bỏ "(0.01 s)"),
`src/components/inspector/DeviceControlInspector.tsx` (3 nút đồng hồ),
`src/components/panels/GuideNextActionCard.tsx` (workflowId + body hoàn thành
tham số hoá), `src/three-runtime/LabViewport3D.tsx` (refreshGuidePilot theo
bảng, chuyển tiếp props camera giáo viên),
`src/components/navigation/TopNavBar.tsx` (nút camera disabled khi giáo viên
tắt), `src/components/modals/LabEnvironmentSpecModal.tsx` (công tắc giáo
viên, tab environment, chỉ chế độ giáo viên),
`src/packaging/XapiPanel.tsx` (link chính sách dữ liệu),
`scripts/verify-i18n.ts` (exception (I) + N8 mở rộng WF-01/WF-12),
`scripts/verify-all-15-workflows.ts` (fixture reason mới WF-04/06/07).
Không cần sửa `scripts/verify-vong6-xapi-gum.ts` (chỉ assert từng entry TT38
cụ thể, không assert tổng số entry — 60 PASS nguyên vẹn).
