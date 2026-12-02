# BÁO CÁO AI KỸ THUẬT — Hội đồng AI OpenLab 3D, Phiên 02

**Ngày đánh giá:** 27/11/2026 (giờ địa phương +07; build kiểm chứng trong phiên này).
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–31 + Iron Man GĐ1–GĐ5 (Vòng 31 là thay đổi mới nhất). Chỉ đọc + đánh giá; không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.

## 1. Kết quả chạy thật (tự chạy trong phiên này)

| Kiểm định | Kết quả thật |
|---|---|
| `npx tsc --noEmit` | **exit 0, 0 lỗi** |
| `npm run build` | **exit 0**, built in 3.14 s |
| Chunk chính `dist/assets/index-BCnZXmiY.js` | **992.114 B** (trần 1.048.576 B, **dư 56.462 B = 5,38%**; gzip 264,01 kB) — đúng con số doc Vòng 31, hash file không đổi |
| `npx tsx scripts/verify-i18n.ts` | **256 PASSED, 0 FAILED, 2 SKIPPED** (2 SKIP là giới hạn KaTeX CSS, đã biết) |
| Toàn bộ battery `scripts/verify-*.ts` | **67/67 script exit 0, 0 FAILED, 3 SKIP** (SKIP: verify-i18n 2 + verify-vong11-socratic-en 1). Tổng PASSED theo định dạng tổng kết chuẩn (`"N PASSED"`, 47 script): **2.891**. 20 script còn lại dùng định dạng khác — xem §6c: con số 3.103 trong doc Vòng 31 **không tái lập được** từ output hiện tại, không nên trích dẫn làm tổng số check PASS |
| Script mới Vòng 31 | verify-vong31-hand-gauze-drop **54 PASSED, 0 FAILED** |
| FPS / độ trễ tay→vật trên máy thật | **Chưa đo** (không có tay thật / máy thật trong phiên này; HUD `?perf=1` đã có sẵn nhưng chưa có số đo) |

## 2. Rà lại Vòng 31 (vùng `startHandDrop`, `src/App.tsx` ~:2700–2951 + `src/three-runtime/gauzeSnap.ts:395-430`)

**Kết luận: triển khai Vòng 31 đúng thiết kế, không phát hiện lỗi mới trong delta Vòng 31.** Các điểm đã kiểm bằng code thật:

- **Vị trí verdict đúng:** verdict lưới chỉ hỏi khi `!handVerdict && !handRedock` (`App.tsx:2783-2801`), tức sau verdict gắn lại, trước R10 (`App.tsx:2818-2828` R10 chỉ chạy khi cả 3 verdict đều null). Thứ tự đáp thực tế: ống đong > gắn lại > lưới > R10 > hành vi cũ, khớp quyết định Phiên 01 §3 và comment `App.tsx:2808-2817` (đã sửa đủ 5 tầng).
- **Điểm đáp dự đoán tính 1 lần, dùng chung:** `releaseDrift(...)` gọi duy nhất một lần trong khối verdict lưới (`App.tsx:2784-2792`), `driftX/driftZ` dùng chung cho `resolveHandGauzeDrop` và `resolveHandDropLanding`. Không có đường nào tính drift 2 lần hay dùng 2 điểm gốc khác nhau. (Trường hợp `handVerdict`/`handRedock` đã có thì drift giữ 0 — vô hại vì khi đó cả verdict lưới lẫn R10 đều không chạy.)
- **Nhánh `landed` mới không xung đột:** chuỗi `if (handVerdict) … else if (handRedock) … else if (handGauze)` (`App.tsx:2912-2950`) loại trừ nhau theo đúng điều kiện tạo verdict; `dockCentreX/Z` (`App.tsx:2886-2897`) dùng cùng thứ tự ưu tiên `handVerdict?.centreX ?? handRedock?.centreX ?? handGauze?.pos[0] ?? curX`. `dockY = handGauze ? GAUZE_SURFACE_Y_M : redockDockY` (`App.tsx:2836`) đúng — hai verdict không bao giờ cùng tồn tại nên không có trường hợp `handGauze` + `handRedock` tranh cao độ đáp.
- **Parity tay–chuột đúng, kể cả trường hợp biên:** `resolveHandGauzeDrop` (`gauzeSnap.ts:395-430`) tìm lưới GRD đầu tiên còn trên bàn (`visible`, không trên kệ, archetype `wire-gauze`) rồi tái dùng `computeGauzeSnapTarget` (`gauzeSnap.ts:77-95`, ngưỡng XZ 0,05 m, y = 0,093 m, chỉ 4 archetype BKR/FLK/DSH/CYL). Đường chuột dùng **đúng cùng luật "lưới đầu tiên trong danh sách"** (`LabViewport3D.tsx:7155-7175`) — không có lệch parity nào do Vòng 31 gây ra.
- **Không có race mới do Vòng 31 tạo ra:** Vòng 31 không thêm `requestAnimationFrame`, không thêm ref, không đổi nhánh `move`/`rotate`. Nó chỉ thêm một nhánh verdict + một nhánh `landed` vào vòng rơi đã có — nên mọi race của vòng rơi vẫn là KT-02 cũ (xem §3), không phải race mới.

**Ghi chú nhỏ trong vùng Vòng 31 (không phải lỗi):** nếu trên bàn có 2 lưới GRD, cả đường tay lẫn đường chuột đều chỉ xét lưới đầu tiên trong danh sách instances — cốc thả gần lưới thứ hai nhưng xa lưới đầu sẽ không snap (trả null → R10). Đây là giới hạn chung của cả hai đường, không phải hồi quy của Vòng 31; sửa (chọn lưới gần nhất) là việc nhỏ, có thể gộp khi sửa vùng này lần sau.

## 3. Phát hiện

### NGHIÊM TRỌNG

**KT-01 — Xoay vật đang cầm bị giật/lệch yaw: nhánh `move` commit `rotationRad` cũ, ghi đè yaw nhánh `rotate`. CÒN NGUYÊN sau Vòng 31.**
- Vị trí: `src/App.tsx:3086` (nhánh `move`, commit `inst.transform.rotationRad`) + `src/App.tsx:2498-2528` (`handleUpdateInstanceTransform` thay toàn bộ `rotationRad`) + `src/components/hand-tracking/HandCameraPanel.tsx:696` (phát `rotate`) trước `:813` (phát `move`) trong cùng một khung hình + `src/three-runtime/LabViewport3D.tsx:10530` (sync effect).
- Bằng chứng code thật (đọc lại từ đầu, không dựa vào báo cáo cũ): `handleHandEvent` là `useCallback` với deps gồm `scene.instances` (`App.tsx:3237`) — trong một khung hình, panel phát `rotate` rồi `move`, cả hai gọi cùng một closure với cùng snapshot `scene.instances`. Nhánh `move` đọc `inst.transform.rotationRad` từ snapshot đó, tức yaw **trước** lần commit xoay gần nhất, và `handleUpdateInstanceTransform` ghi đè toàn bộ mảng `rotationRad` bằng giá trị cũ. Cả hai nhánh đều commit thưa 100 ms (`move`: `App.tsx:3069-3072`; `rotate`: `App.tsx:3219-3223`), nên mỗi tick: `rotate` commit yaw mới → `move` commit lại yaw cũ → sync effect kéo yaw trực quan về cũ trong khi vòng damp xoay (λ=36) đuổi target đúng. Yaw dao động với chu kỳ ~100 ms trong đúng luồng thiết kế GĐ5b. Vòng 31 không chạm nhánh này (chỉ sửa `startHandDrop` + thêm hàm thuần `gauzeSnap.ts`), nên lỗi còn nguyên vẹn.
- Hành vi đúng: trong lúc đang xoay, commit vị trí không được chạm yaw; yaw logic và yaw trực quan cùng tiến đơn điệu theo `accumYawRad`.
- Đề xuất sửa: như Phiên 01 — (a) nhánh `move`/`dropStep` không truyền `rotationRad` cũ mà đọc yaw mới nhất (vd từ `handRotateRef.current` khi đang xoay, hoặc tách API commit vị trí riêng không chạm rotation); hoặc (b) panel không phát `move` khi `st.rotating`. Kèm harness App-level (KT-06).

**KT-13 (MỚI, xác minh §6a) — Module PHM mồ côi thật ở runtime: WF-15 b.3 không làm được trên máy mới / bản deploy mới.**
- Vị trí: `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1887` (`SAMPLE_PH_METER_HTML_MODULE` chỉ là hằng export, không ai đăng ký) + `:586-640` (constructor chỉ khôi phục từ thư viện ổ đĩa local) + `src/three-runtime/LabViewport3D.tsx:15985-15995` (nút preset chỉ render khi `getModule(assetId)` khác null) + `src/experiments/ExperimentWorkflows.ts:1606-1626` (guard WF-15 b.3).
- Chuỗi bằng chứng đầy đủ (đọc code thật):
  1. `SAMPLE_PH_METER_HTML_MODULE` được export ở `HtmlEquipmentModuleRegistry.ts:1887` nhưng **không có lời gọi nào** tới `parseAndRegisterHtmlModule` / `importHtmlModules` ở ngoài chính class registry (grep toàn `src/` trả về 0 caller). Hằng mẫu này là code chết về mặt đăng ký.
  2. Map `modules` của registry chỉ được nạp qua: (a) `restoreFromLocalDiskLibrary()` — đọc thư mục do người dùng cấp quyền qua File System Access API (`showDirectoryPicker`, `LocalDiskLibraryEngine.ts:506-524`, `library-index.json` của thư mục local đó); (b) upload thủ công của người dùng. **Không có chỗ nào trong `src/` fetch `public/libraries3DLab/library-index.json`, manifest hay file `.html` đã ship** (grep `library-index` trong `src/` chỉ thấy code ghi index ra ổ đĩa local, không thấy code đọc index đã ship).
  3. Nút preset "Axit / Nước cất / Kiềm" — con đường duy nhất đặt `multimeterMode='pH'` + `multimeterValue ∈ {2.9, 7.0, 11.5}` — chỉ render khi `htmlEquipmentModuleRegistry.getModule(activeAsset.assetId)` trả về module (`LabViewport3D.tsx:15985-15995`: `if (!customMod) return null;`). Không có `DeviceControlProfile` nào cho PHM (`DeviceControlProfilesData.ts` / `DeviceControlInspector.tsx`: grep `PHM` trả về 0) nên không có UI dự phòng nào đặt được chế độ pH.
  4. Guard WF-15 b.3 (`ExperimentWorkflows.ts:1610-1626`) yêu cầu: tìm instance `OL3D-EQP-PHM-0001` → `multimeterMode === 'pH'` (key s3b) → `multimeterValue` khớp một trong {2.9, 7.0, 11.5} (key s3d). Trạng thái khởi tạo khi đặt máy lên bàn là `multimeterMode: 'V'`, `multimeterValue: 0.0` (`App.tsx:1308-1312`). Không có module → không có nút preset → mode mãi là `'V'` → b.3 **không bao giờ pass** → WF-15 không hoàn thành được.
  5. Phần đã đúng (đừng nhầm): catalog **đã có** entry PHM (`src/data/mockCatalog.ts:3201`, thêm ở Vòng 3 — comment "mở khóa module" ở `:3196-3199` chỉ đúng một nửa), file đã ship đủ (`public/libraries3DLab/OL3D-EQP-PHM-0001_may-do-ph-hien-so/` có `manifest.json` + `.html` + `library-index.json:894-903`), thân máy 3D vẫn hiện qua fallback procedural `digital-multimeter` (`AssetLoader.ts:53-72`, archetype map `HtmlEquipmentModuleRegistry.ts:50`). Học sinh thấy máy, đặt được máy lên bàn, nhưng không bấm được preset đo — lỗi chỉ lộ ra ở bước guard, không lộ ra ở bước đặt máy.
  6. Battery không bắt được lỗi này: `scripts/verify-vong4-guards.ts:407-413` chỉ đọc `manifest.json` trên đĩa và gọi guard với `instanceState` tự chế — không kiểm tra `getModule()` ở runtime.
- Tính chất nguy hiểm nhất: **lỗi phụ thuộc môi trường, lặng lẽ.** Trên máy của tác giả (thư viện ổ đĩa local đã nối, `restoreFromLocalDiskLibrary` nạp được module) thì PHM hoạt động bình thường; trên máy học sinh / máy trường / bản Vercel mới thì b.3 không làm được. Đây là cùng lớp lỗi với A1 (chặn cả một workflow dù làm đúng mọi thao tác) — chỉ khác là A1 chặn ở thao tác tay, còn đây chặn ở mọi thao tác.
- Hành vi đúng: trên trình duyệt mới tinh (không nối thư viện local, không upload tay), đặt PHM lên bàn → panel điều khiển hiện 3 nút preset đo pH → bấm → guard b.3 pass.
- Đề xuất sửa (chọn 1 trong 2, vòng riêng): (a) **seed runtime**: đăng ký `SAMPLE_PH_METER_HTML_MODULE` (và các module mẫu khác nếu có) vào registry lúc khởi tạo app, hoặc fetch + parse `public/libraries3DLab/library-index.json` + manifest đã ship khi khởi động; (b) **fallback điều khiển**: khi `getModule()` trả null nhưng asset có `moduleControls` mặc định theo archetype (`resolveDefaultModuleControls`, `HtmlEquipmentModuleRegistry.ts:207`), vẫn render nút preset + slider từ controls mặc định đó. Kèm test runtime: assert `getModule('OL3D-EQP-PHM-0001')` khác null (hoặc preset render được) trong môi trường không có localStorage/ổ đĩa local. Kiểm tra luôn module STR có cùng lỗi không (cùng cơ chế ship Vòng 4).
- **Đề xuất xếp hạng:** đưa KT-13 lên **trước WF-05** trong backlog (đúng như §6 Phiên 01 gợi ý nếu mồ côi thật): KT-13 chặn hoàn toàn WF-15 b.3 trên máy mới (không có cách nào làm được), trong khi WF-05 là guard chấm sai nhưng học sinh vẫn "qua bài" được.

**A4 là tập con của KT-01 — ĐÃ KIỂM CHỨNG LẠI BẰNG CODE THẬT (xem §6, mục KT-01/A4).** `dropStep` (`App.tsx:2908`) truyền `inst.transform.rotationRad` với `inst` được khóa từ lúc vào `startHandDrop` (`App.tsx:~2720`) — cùng gốc stale snapshot / full-replace commit như nhánh `move`. Sửa đúng KT-01 (commit vị trí không chạm yaw, hoặc đọc yaw mới nhất) thì A4 biến mất; không cần vòng riêng cho A4. Thứ tự sự kiện lúc buông trong khi xoay: panel phát `rotate-end` trước `release` trong cùng tick (`HandCameraPanel.tsx:696-706` khối xoay trước khối `deliver`, và cleanup unmount `:953` phát `rotate-end` trước `tracking-lost`) — nhưng `setScene` là bất đồng bộ nên snapshot `scene` trong closure của `startHandDrop` vẫn là snapshot trước commit `rotate-end`, tức yaw cuối vẫn bị `dropStep` ghi đè. Cơ chế này đúng như Phiên 01 mô tả, không có gì mới.

### NÊN SỬA

**KT-02 — `startHandDrop` không hủy vòng rơi đang chạy; vòng rơi không kiểm tra cầm lại / xóa vật. CÒN NGUYÊN sau Vòng 31.**
- Vị trí: `src/App.tsx:373` (`handDropRafRef`), `:2910` và `:2951` (ghi đè id rAF), `:2860-2951` (`dropStep`); toàn App.tsx vẫn **0 lần `cancelAnimationFrame`** (grep xác nhận).
- Bằng chứng (đọc lại): `handDropRafRef` là một ref đơn — lần rơi thứ hai ghi đè id, vòng rơi thứ nhất không hủy được và vẫn chạy tới khi `landed`. `dropStep` chỉ kiểm tra `inst` tồn tại lúc bắt đầu, sau đó ghi transform mỗi khung rAF mà không kiểm tra `handGrabRef` hay vật còn tồn tại. Cửa sổ cầm lại 300 ms (`HAND_REGRAB_WINDOW_MS`, `App.tsx:~2560`) vẫn chồng thời gian rơi từ 0,35 m (~270 ms).
- **Vòng 31 làm rộng diện ảnh hưởng của KT-02 (không tạo race mới, nhưng tăng hậu quả):** nhánh `landed` giờ có 3 đường dock (`handVerdict` → ống đong, `handRedock` → gắn lại, `handGauze` → lên lưới) thay vì 2 — vòng rơi "ma" giờ có thể dock vật lên lưới trong lúc người dùng đang cầm vật, đúng như nó đã có thể dock vào ống/gắn lại trước đây.
- Đề xuất sửa: như Phiên 01 — lưu rAF theo `instanceId` (Map) + `cancelAnimationFrame` khi `grab`/rơi mới; `dropStep` kiểm tra `handGrabRef.current?.instanceId !== instanceId` và vật còn trong `scene` trước mỗi lần ghi/dock.

**KT-03 — Xoay vật con đang gắn là no-op lặng lẽ. CÒN NGUYÊN sau Vòng 31.**
- Vị trí: `src/hand-tracking/handMath.ts:1516-1526` (nhánh `held` của `decideRotateTarget` trả `held` mà không kiểm tra `attachedToInstanceId`) + `src/App.tsx:2074-2103` (reconcile `inside-vessel` ghi đè yaw con bằng yaw cha).
- Bằng chứng mới trong phiên này: doc comment ngay trên hàm (`handMath.ts:1508-1513`) đã ghi rõ "Vật con đang gắn (attachedToInstanceId) và vật trên kệ KHÔNG BAO GIỜ là đích" — nhưng chỉ nhánh chưa-cầm thực thi điều đó (`:1536`: `if (c.attachedToInstanceId) continue;`); nhánh đang-cầm không kiểm tra. Đây là **drift giữa doc và code trong cùng một hàm**. Đang cầm nhiệt kế trong cốc + chụm 2 tay → `commitHandRotation` ghi yaw con → reconcile ở lần `setScene` tiếp theo ghi đè yaw con thành yaw cha. Cử chỉ xoay không có hiệu ứng gì, không báo lỗi.
- Đề xuất sửa: như Phiên 01 — nhánh `held` trả `null` khi `held.attachedToInstanceId !== null`.

**KT-04 — Chuỗi tiếng Việt hardcode trong `HandCameraPanel` (chế độ en vẫn hiện tiếng Việt). CÒN NGUYÊN.**
- Vị trí (kiểm lại bằng grep, đúng 6 vị trí như Phiên 01): `src/components/hand-tracking/HandCameraPanel.tsx:177` (`'Đang nạp mô hình nhận diện tay…'`), `:468` (`'Mô hình: máy chủ local'` / `'Mô hình: CDN (Vòng 3 sẽ đưa về local)'`), `:469` (`'Đang mở camera…'`), `:1032` và `:1081` (badge `2 TAY`), `:1105` (đoạn hướng dẫn "Chụm ngón cái + ngón trỏ để cầm…").
- `verify-i18n` 256 PASSED chỉ kiểm key parity vi/en nên không bắt được các chuỗi này.
- Đề xuất sửa: như Phiên 01 — đưa 6 chuỗi vào key `layout.*` vi+en; bổ sung check "không còn chuỗi vi hardcode trong JSX panel" vào `verify-i18n` hoặc `verify-vong16-i18n-leftover`.

**KT-05 — WCAG: trạng thái tay không được thông báo cho screen reader; nút thiếu focus-visible. CÒN NGUYÊN.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx:1085` (`<p …>{status}</p>` không có `aria-live`/`role="status"`); grep toàn panel + App.tsx: **0 lần `aria-live`**.
- Đề xuất sửa: như Phiên 01 — thêm `aria-live="polite"` cho `<p>` status; thêm `focus-visible:outline` cho các nút panel.

**KT-06 — Test coverage: race ở tầng App (rotate↔move, drop↔grab) không có script nào bao phủ. CÒN NGUYÊN — và nay thêm 1 điểm mù (PHM runtime). Xem §6b.**
- Bằng chứng: 67 script verify đều thuộc một trong hai loại — (a) kiểm hàm thuần / guard / solver bằng `import` trực tiếp từ `src/...` (vd `verify-vong30-hand-gd5.ts:1-40` import `handMath`, `gauzeSnap`, `ExperimentWorkflows`); (b) kiểm chuỗi tĩnh trong source (`appSrc.includes(...)`, vd `verify-vong29-hand-drop-landing.ts:519`). Không script nào import `App.tsx` (grep `from '../src/App` trong `scripts/` trả về 0) và không script nào dựng `handleHandEvent` để kiểm thứ tự sự kiện. Chính vì vậy KT-01/KT-02 tồn tại dù battery xanh 100% — và KT-13 cũng tồn tại dù `verify-vong4-guards` xanh (nó chỉ đọc manifest trên đĩa, không kiểm tra đăng ký runtime).

### GHI CHÚ

**KT-07 — `shouldTryWebWorker` vẫn không được gọi ở đâu ngoài test.** `src/hand-tracking/handPerf.ts:46` định nghĩa cổng 3 điều kiện; grep toàn `src/` chỉ thấy định nghĩa + `scripts/verify-vong28-hand-perf.ts` import để test. Đúng thiết kế GĐ4 §6 ("CHỈ đánh giá, không xây") — giữ lại làm tài liệu; cân nhắc dùng trong HUD dev (`?perf=1`).

**KT-08 — Ngân sách chunk: còn 56.462 B (5,38%).** Vòng 31 tốn +689 B so với GĐ5. Đủ cho 1–2 vòng nhỏ thuần logic; tính năng nào thêm > ~50 kB vào chunk chính sẽ vỡ trần — phải đo lại sau mỗi vòng. Không cần chuẩn bị Plan A/C (i18n đã lazy).

**KT-09 — Các điểm đã kiểm và ĐẠT trong Phiên 01, không có thay đổi trong vùng Vòng 31 nên giữ nguyên kết luận (không rà lại chi tiết trong phiên này):** `decideRotateTarget` hòa workflow; reconcile sau xoay R3; `HandIntentMachine` nhánh `lost` hết grace; `DepthTrustTracker` + hiệu chuẩn; camera consent + kill-switch giáo viên; `TwoHandGate` latch; pose zoom/xoay/cầm 2 tay loại trừ nhau; `deliver` chặn `grab` khi tracker xoay chưa idle; ngưỡng degrade nhất quán; không còn `setState` mỗi frame trong panel.

**KT-12 (bổ sung) — `handLastReleasedRef` vẫn ghi trước `evaluatePullTransition`** như Phiên 01 ghi nhận; tác động nhỏ, chấp nhận được.

## 4. Xác minh §6 Phiên 01 (thuộc phạm vi Kỹ thuật)

### a) Module PHM có mồ côi thật không — KẾT LUẬN: MỒ CÔI THẬT Ở RUNTIME (xem KT-13)

Mồ côi thật, nhưng cần nói chính xác ở tầng nào: **catalog có, file đã ship có, đăng ký runtime không có.** Chuỗi bằng chứng đầy đủ ở KT-13 §3. Hệ quả: WF-15 b.3 không làm được trên máy mới / bản deploy mới (mode kẹt ở `'V'`, không có nút preset để chuyển sang `'pH'`). Trên máy tác giả đã nối thư viện ổ đĩa local thì module được khôi phục và hoạt động — lỗi phụ thuộc môi trường, lặng lẽ, battery không bắt được. **Đề xuất đưa KT-13 lên trước WF-05 trong backlog** (chặn workflow hoàn toàn > guard chấm sai nhưng vẫn qua bài). Cần kiểm tra thêm module STR có cùng lỗi không khi làm vòng sửa (cùng cơ chế ship Vòng 4).

### b) Tính khả thi của harness App-level cho KT-01 (KT-06) — KẾT LUẬN: KHÔNG LÀM ĐƯỢC VỚI HẠ TẦNG HIỆN TẠI, CẦN HẠ TẦNG TEST MỚI

**Không làm được bằng cách viết thêm một script `verify-*.ts` theo mẫu hiện tại.** Bằng chứng:

1. **Không script nào import được `App.tsx`:** `App.tsx` là component React với ~7.700 dòng, dùng hooks (`useState`, `useCallback`, `useRef`, `useEffect`), JSX, và import tĩnh nhiều module UI/engine. `tsx` chạy script Node thuần — không có React renderer, không có DOM, không có `window` đầy đủ. Grep `from '../src/App` trong `scripts/` trả về 0; các script hiện tại chỉ import hàm thuần (`handMath`, `gauzeSnap`, `ExperimentWorkflows`, solver) hoặc đọc source dạng text (`fs.readFileSync` + `includes`, vd `verify-vong12-chunk.ts`, `verify-vong29-hand-drop-landing.ts:519`).
2. **`handleHandEvent` không tách được ra khỏi component:** nó là closure trong `App`, đọc `scene`, `assetsMap`, `handGrabRef`, `handRotateRef`, `setScene`, `reconcileCumulativeLabMeasurements` — tất cả đều là state/ref nội bộ của component. Không có export nào cho phép script ngoài gọi `handleHandEvent({type:'rotate',…})` rồi `handleHandEvent({type:'move',…})` và đọc `rotationRad` cuối.
3. **`package.json` không có test runner:** không có vitest/jest/jsdom/`testing-library` (grep trả về 0); script `"test"` chỉ chạy 4 script `tsx` nối nhau. Không có hạ tầng render React hay DOM giả lập trong repo.

**Phác thảo cách làm (3 phương án, theo thứ tự công sức tăng dần):**

- **Phương án 1 — Tách logic khỏi component (khuyến nghị, sửa gốc luôn KT-01):** tách phần quyết định của `handleHandEvent` (nhánh `move`/`rotate`/`release`/`dropStep`) thành các hàm thuần nhận vào một state object tường minh (`{ instances, grab, rotate, … }`) và trả về patch `scene` — cùng mẫu `resolveHandGauzeDrop`/`resolveHandDropLanding` đã làm ở Vòng 29/31. Khi đó script `tsx` import trực tiếp các hàm này, mô phỏng chuỗi `rotate → move` trong cùng tick và assert `rotationRad[1]` cuối bằng yaw mới (không bị ghi đè), assert `release` trong lúc xoay giữ được góc cuối. Đây cũng chính là bước tái cấu trúc mà bản sửa KT-01 cần (tách API commit vị trí khỏi rotation), nên làm chung một vòng: refactor + harness cùng lúc, test khóa hành vi mới.
- **Phương án 2 — Harness React thật:** thêm vitest + jsdom + `@testing-library/react`, render `App` với scene fixture, dispatch `CustomEvent('openlab:hand-rotate')` / gọi `onHandEvent` qua ref, assert `sceneRevision`/`rotationRad`. Nặng hơn nhiều (App mount kéo theo LabViewport3D, MediaPipe dynamic import, localStorage, v.v. — cần mock sâu), chỉ nên làm nếu Phương án 1 không đủ.
- **Phương án 3 — Kiểm chuỗi tĩnh (tạm, yếu nhất):** mở rộng mẫu `verify-vong29` — assert trong source rằng nhánh `move` không truyền `inst.transform.rotationRad` trực tiếp mà đọc yaw từ `handRotateRef` (hoặc gọi API commit-vị-trí-mới). Chỉ khóa được hình thức code, không khóa được hành vi; dùng làm lưới an toàn tạm thời trong lúc chờ Phương án 1, không thay thế harness thật.

**Kết luận cho Điều hành:** V32 (KT-01) cần được giao kèm **thiết kế refactor + harness theo Phương án 1** trước khi code — sửa race mà không có harness thì bản sửa không kiểm chứng được, đúng như Phiên 01 đã cảnh báo. Ước lượng công sức: trung bình–lớn (lớn hơn A1 nhiều, vì đụng tới cấu trúc `handleHandEvent`).

### c) CHỐT cách đếm tổng PASS — KẾT LUẬN: 3.049 / 3.103 KHÔNG TÁI LẬP ĐƯỢC, KHÔNG TRÍCH DẪN

**Phương pháp:** chạy thật toàn bộ 67 script trong phiên này, lưu output (`/tmp/battery-phien02.txt`), đếm bằng `awk` trên cột tổng kết, rồi chạy riêng 20 script không có `"N PASSED"` để đọc tổng kết riêng của từng script (`/tmp/nonsstd-phien02.txt`).

**Kết quả đếm:**

| Nhóm | Số script | Cách đếm | Tổng |
|---|---|---|---|
| Định dạng chuẩn `"N PASSED"` | 47 | cộng trực tiếp số PASSED (awk) | **2.891** (0 FAILED, 3 SKIP) |
| Định dạng khác, script tự báo tổng N/M hoặc "N PASS" | 16 | lấy số script tự báo | **424** (4+4+10+25+5+15+17+3+24+59+12+49+62+40+52+43) |
| Định dạng khác, script KHÔNG báo tổng số check | 4 | không có tổng số để cộng | — (xem dưới) |
| **Tổng cộng** | **67** | | **67/67 exit 0, 0 FAIL** |

- 2.891 khớp với 2.837 của Phiên 01 + 54 của Vòng 31 (2.837 + 54 = 2.891) — phần đếm theo định dạng chuẩn của Phiên 01 là **đúng**, và Vòng 31 cộng đúng 54.
- 20 script dùng định dạng khác (Phiên 01 ghi 19 — thiếu 1: `verify-vong10-lti-login-nonce.ts` in `"43 PASS"` chứ không phải `"43 PASSED"` nên lọt khỏi grep của Phiên 01). 16 trong 20 script tự báo tổng (vd `59/59`, `24/24`, `49 PASS`, `62 PASS`, `43 PASS`), cộng lại được 424.
- 4 script không báo tổng số check nào: `verify-all-formulas-and-stages.ts` (chỉ báo "0 issues"), `verify-assembly-acceptance.ts` (audit chấm điểm 100/100, không phải bộ check đếm được), `verify-mapping.ts` (1 assert duy nhất, exit 0 là tín hiệu), `verify-solution-and-optics-physics.ts` (10 dòng `✅ [PASS]` nhưng không có dòng tổng kết).
- **3.049 không tái lập được:** 3.049 − 2.837 = 212, nhưng không có tổ hợp sạch nào của các số trên cho ra 212 (riêng 16 script tự báo tổng đã là 424 > 212; 4 script "N PASS" 49+62+40+52 = 203, cộng thêm 4+5 = 212 chỉ là một trong nhiều tổ hợp trùng hợp, không có cơ sở). Rất có thể 3.049 được cộng dồn qua các vòng từ số liệu từng doc vòng (mỗi vòng chỉ cộng suite mới của mình, các suite cũ dùng định dạng khác không được cộng đủ) — tức nó chưa bao giờ là tổng số check của toàn bộ battery. 3.103 = 3.049 + 54 kế thừa sai số đó.
- **Con số trích dẫn được trong tài liệu chính thức (đề xuất, tái lập được bằng lệnh dưới đây):**
  - **"Battery: 67/67 script verify exit 0, 0 FAILED, 3 SKIP; 2.891 PASSED theo định dạng tổng kết chuẩn (47 script); 16 script còn lại tự báo tổng 424 PASS; 4 script không có tổng số check (all-formulas, assembly-acceptance, mapping, solution-and-optics-physics)."**
  - Cách tái lập: chạy toàn bộ `scripts/verify-*.ts` bằng `tsx`, cộng các số sau `"N PASSED"` (47 script = 2.891), đọc tổng kết riêng của 20 script còn lại.
  - **Không trích dẫn 3.049 / 3.103 làm "tổng số check PASS"** trong bất kỳ tài liệu chính thức nào nữa; các doc cũ ghi 3.103 (doc Vòng 31 §5, MEMORY) nên được đính chính khi cập nhật doc trạng thái (backlog #15).
  - Đề xuất dài hạn (việc nhỏ, làm chung một lần): chuẩn hóa mọi script verify in một dòng tổng kết `"N PASSED, M FAILED"` duy nhất — khi đó tổng toàn battery mới có một con số duy nhất, tái lập được.

## 5. Kết luận kỹ thuật

Hệ thống **đạt checkpoint**: tsc 0, build 0, 67/67 script xanh, chunk dưới trần (dư 56.462 B). **Vòng 31 triển khai đúng, không lỗi mới.** Nhưng **CHƯA đủ điều kiện "hoàn thiện (local)"** vì còn **2 phát hiện NGHIÊM TRỌNG làm được ở local (KT-01 + KT-13 mới)** và 5 mục NÊN SỬA (KT-02, KT-03, KT-04, KT-05, KT-06). Trong đó KT-13 là phát hiện mới quan trọng nhất của phiên này: WF-15 b.3 không làm được trên máy mới vì module PHM không được đăng ký ở runtime — cùng lớp "làm đúng mọi thao tác vẫn fail" như A1, nhưng lặng lẽ và phụ thuộc môi trường nên khó phát hiện hơn. Thứ tự đề xuất cho Điều hành: **KT-13 trước** (chặn workflow hoàn toàn trên máy mới, phạm vi nhỏ: seed runtime hoặc fallback controls + test runtime), **KT-01 sau** (cần thiết kế refactor + harness Phương án 1 trước khi code), rồi KT-02, KT-03, KT-04/KT-05. Mọi mục còn lại đều thuộc loại "chỉ kiểm được bằng tay thật / máy thật sau merge" (dấu chiều xoay `HAND_ROTATE_SIGN = -1`, cảm giác zoom/cầm 2 tay/xoay/kéo rời/đặt cốc lên lưới, hằng số mapping Z, FPS/trễ thực tế) — đã ghi rõ, không giấu.

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 02, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.
