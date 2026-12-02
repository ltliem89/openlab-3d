# Vòng 16 — Hand-drop parity, định luật Snell thật, chấm điểm C-20, i18n còn lại, HAND-02, bảng đối chiếu chương trình INT-11

> Trạng thái: ĐÃ IMPLEMENT + VERIFIED (local run copy, chưa push). Ngày: 27/11/2026.
> Tổng kiểm định cuối vòng (battery đếm được): **2.041 PASS, 0 FAIL, 3 SKIP**
> (3 SKIP = giới hạn kỹ thuật KaTeX CSS trong tsx: verify-i18n 2 + verify-vong11-socratic-en 1 — đã biết từ trước).
> `npx tsc --noEmit` = 0 lỗi · `npm run build` = 0 lỗi, không có cảnh báo
> INEFFECTIVE_DYNAMIC_IMPORT · chunk chính **968.197 B, biên 80.379 B**
> (trần 1.048.576 B, ngưỡng an toàn ≥ 20.000 B).

## 0. Điểm xuất phát và phát hiện gốc (§0.1)

Công thức Snell trong khối vẽ tia khúc xạ 3D bị **đảo ngược**:
`ProceduralLabModels.ts` (~:8616–8645) tính `sinR = sin(i) * 1.5` thay vì
`/ 1.5`. Ở i = 45° (đúng góc WF-07 yêu cầu) thì sin r = 1,06 ≥ 1 nên code
rơi vào nhánh TIR và **tia khúc xạ BIẾN MẤT** — học sinh làm đúng bài vẫn
không thấy tia để đọc r. Cùng công thức sai trong toast App.tsx. Số r trong
bảng điều khiển (`DeviceControlProfilesData.ts:1640–1646`) tính đúng
(`sinR = sin(i)/n`) nên chỉ tia 3D sai. Vòng 16 sửa tia trước khi cho đọc r
độc lập (§2 c.0).

Backlog §0.2 đã kiểm lại và ĐÓNG (không làm): xapiEmitter đã song ngữ từ
Vòng 9 (`objectNameEn` có sẵn); `anchors[].label` chỉ là metadata nội bộ.

## 1. §1 — CYLINDER_DROP_HEAVY qua tay camera (ngang bằng chuột)

### (1a) Trigger parity — DONE
- Module thuần mới `src/three-runtime/cylinderDropCheck.ts`:
  `decideHandCylinderDrop` tái dùng **đúng số dock chuột** từ
  `evaluateLabDockingTarget`: ống CYL visible + không trên kệ + archetype
  `graduated-cylinder`, XZ < 0,105 m, khẩu độ maxDim > 32 mm hoặc
  minDim > 26 mm → null, vật đang cầm đã gắn vào ống → null, ống gần nhất
  thắng, `dropHeightM = releaseHeightM − 0,016`.
- App `handleHandEvent` nhánh `'release'`: nếu vật đang cầm kind
  `'specimen'` **và** có `referenceMass` số thực thì dispatch đồng bộ
  `openlab:cylinder-drop-check` với
  `{ source: 'hand', dryMassG, releaseHeightM: Math.max(0, e.point.heightM),
  releaseX: e.point.x, releaseZ: e.point.z, kind: 'specimen', instanceId }`.
  Không tính vị trí ống ở App (App chỉ thêm ~20 dòng, không import
  engine/helper nặng).
- LabViewport3D `handleCylinderDropCheck`: nhánh `source === 'hand'` gọi
  helper, rồi `detectCylinderDropHeavy` + `tryTriggerMisconceptionOnce`
  như nhánh chuột, và dispatch `openlab:hand-drop-verdict`
  `{ instanceId, targetInstanceId, centreX, centreZ, dropHeightM }`.
  Verdict dispatch **không phụ thuộc** misconception trigger (vật nhẹ vẫn dock).

### (1b) Landing parity — DONE
- App: `handCylinderVerdictRef` (type `HandDropVerdictEventDetail`) +
  `handlePhysicalDockInteractionRef` (mẫu ref vì `handlePhysicalDockInteraction`
  khai báo SAU `handleHandEvent` — không đưa vào deps, tránh TDZ; ref gán
  mỗi render, mirror `onPhysicalDockRef` trong LabViewport3D).
- `useEffect` listener `openlab:hand-drop-verdict` ghi verdict vào ref.
  Nhánh `'release'`: ref xóa về null TRƯỚC dispatch (chống stale), đọc
  verdict ref ngay sau dispatch (đồng bộ); nếu có verdict, vòng lặp rơi
  dùng XZ = (centreX, centreZ), khi landed gọi
  `handlePhysicalDockInteraction(instanceId, targetInstanceId, 'inside-vessel',
  [centreX, 0.016, centreZ], releaseHeightM)`. Lần gọi này dispatch lại
  event chuột — vô hại vì `tryTriggerMisconceptionOnce` 1 lần/mount
  (ghi rõ trong comment).
- Bẫy TS tìm được và sửa trong (1b): gán `ref.current = null` rồi đọc
  `.current` trong cùng scope làm TS narrow về `null` → `never` ở dưới, và
  annotation kiểu tường minh KHÔNG cứu được (đã kiểm bằng repro tối giản);
  sửa bằng type assertion
  (`handCylinderVerdictRef.current as HandDropVerdictEventDetail | null`).
  `HandCylinderDropVerdict` không có `instanceId` nên thêm type
  `HandDropVerdictEventDetail extends HandCylinderDropVerdict { instanceId: string }`.
- **Giới hạn (ghi trong code + doc):** nếu LabViewport3D unmount thì không
  có verdict → vật rơi về bàn như hiện nay (không dock).

### (1c) Bỏ fallback `?? 66.25` — DONE
- Đã kiểm trước bằng script tsx tạm (đã xóa): cả 52 asset catalog đều có
  `referenceMass` số thực nên bỏ fallback an toàn trong thực tế.
- `handlePhysicalDockInteraction`: `dryMassG = draggedAsset?.scientificProperties.referenceMass?.value`
  (có thể undefined); `singleItemMassG` chỉ cộng dryMassG khi là số, còn
  không thì chỉ tính nước (comment giải thích 66,25 g cũ là khối lượng mẫu
  chuẩn của ống đong, gán sai cho mọi vật); dispatch chuột giờ yêu cầu
  `typeof dryMassG === 'number' && Number.isFinite(dryMassG)`; comment cũ
  "thả bằng tay không đi qua dock" đã cập nhật (nay tay ĐI qua dock nhờ (1b)).
- Các site `?? 66.25` khác trong App.tsx (:891, :1359, :1389) ngoài phạm vi,
  để nguyên cho Vòng 17.

## 2. §2 — Định luật Snell thật + U(n) thật

### (c.0) Sửa tia khúc xạ — DONE (giữ bằng mọi giá)
- `ProceduralLabModels.ts`: `sinR = Math.sin(incRad) / 1.5` (was `* 1.5`).
  **Xóa nhánh ẩn tia** khi `sinR >= 1.0` ở đường vào (không khí → thủy tinh
  không có TIR, sin r ≤ 1/1,5 < 1 với mọi i); tia khúc xạ luôn hiện + fade
  giữ nguyên; tia phản xạ giữ nguyên, opacity hằng 0,42 (bỏ `isTir` tăng
  sáng cũ — dead code trên đường vào).
- Toast App.tsx:4882: "sin r = 1,5·sin i" → "sin r = sin i / 1,5" (sửa
  luôn từ "ra không khí" thành "vào thủy tinh" vì tia đi vào thủy tinh).
- Giữ nguyên preset 41,8° + toast TIR (Bài 6).

### (c.1) Ô nhập r độc lập — DONE (giữ bằng mọi giá)
- `readRefractedAngleDeg?: number` thêm vào `instanceState`
  (`src/domain/types.ts`, cạnh `incidentAngleDeg`) — trường tường minh.
  Khác với `refractedAngleDeg` (số tính trong bảng điều khiển, KHÔNG ẩn).
- Ô nhập trong `DeviceControlInspector.tsx`, block riêng cho SLB sau phần
  parts, trước safety (theo tiền lệ stopwatch Vòng 15):
  `<input type="number" min 0 max 90 step 0.5>` id `slb-read-r`, nhãn/ghi chú
  qua `t('slb.readR')` / `t('slb.readRNote')`, ghi qua
  `onUpdateInstanceState` (clamp 0–90; xóa → `undefined` = chưa nhập).
- Lưu ý: thiết kế ghi "App.tsx:4718–4760" làm vị trí ô nhập, nhưng các dòng
  đó là setup demo-scene trong file hiện tại và **không có thanh trượt góc
  tới nào được render** (profile SLB `rotary` không render control trong
  inspector; góc đặt bằng nút preset trong App + kéo 3D) — ô nhập đặt trong
  inspector cạnh phần góc tới là vị trí đúng.
- Key i18n mới `slb.readR` / `slb.readRNote` (vi + en, section `slb` trước `vp`).

### (c.2) U(n) thật — DONE (giữ bằng mọi giá)
- Helper mới `IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(iDeg, rDeg)`:
  n = sin i / sin r; ∂n/∂i = cos i / sin r, ∂n/∂r = −sin i·cos r / sin²r
  (radian); u(i) = u(r) = 1,45° từ `PROTRACTOR_360` qua
  `splitSystematicRandom`; **không tương quan (r = 0 — hai lần đọc đĩa độc
  lập; sai số hệ thống của đĩa = 0 trong TT38, cần lab xác nhận nếu đĩa có
  sai số hệ thống)**. Quy ước `propagateUncertainty`: param `expandedU` là
  U95 (k=2), chia cho coverageK bên trong.
- Ví dụ kiểm chứng: i = 45°, r = 28,1° → **n = 1,50 ± 0,16 (k = 2)**.
- Guard WF-07 s3 viết lại (`ExperimentWorkflows.ts:700–713`): laser tắt →
  s3a (cũ); chưa có SLB → s1a; i chưa đặt → s3bNotSet; |i−45°| > 2° → s3b;
  chưa nhập r → fail key mới `guard.wf07.s3e`; |r_đọc − r_lý thuyết| > 3° →
  fail key mới `guard.wf07.s3f` (r_lý thuyết = asin(sin i / 1,5)); pass →
  n = sin i / sin r_đọc + U(n), template `guard.wf07.s3d` với param MỚI
  (p0 = r đọc, p1 = n, p2 = U(n), p3 = i — số thô, `translate()` format
  theo locale; câu cũ "KHÔNG phải đọc trực tiếp trên đĩa" bỏ, thay bằng
  "r đọc trên đĩa"). Instruction step 3 + suggestedActionVi sửa theo.
- Lệnh cấm Vòng 15 được dỡ CÓ ĐIỀU KIỆN: comment trên `protractorU95()`
  đã cập nhật — cấm chỉ dỡ cho tên helper mới + r độc lập;
  `propagateSnellUncertainty` (tự tính r) vẫn bị cấm và không tồn tại.
  Test khóa tĩnh: helper nhận `rDeg` làm tham số, thân không chứa `asin`
  và không chứa `/ 1.5`; guard bỏ qua `refractedAngleDeg` stale = 99.
- i18n: wf07 s3d viết lại + s3e/s3f (vi + en).
- Fixture cập nhật: `verify-wf07-wf08-guards.ts` (s3: chưa nhập r → s3e,
  r=35°/24° → s3f, r=28,1° → pass n=1,50 ± 0,16, r=30° → pass n≈1,41);
  `verify-all-15-workflows.ts` KHÔNG cần đổi (không có fixture WF-07 s3,
  giữ 77). **Phát hiện ở checkpoint cuối:** `verify-vong15-gum-remaining.ts`
  cũng có fixture WF-07 s3 theo hợp đồng cũ → đã sửa theo hợp đồng mới
  (slab(45, 28.1), param p0=28,1/p1≈1,50/p2≈0,16/p3=45, reason kiểm
  "r = 28,1°" + "n = 1,5 ± 0,16", thêm check fail s3e khi chưa nhập r) —
  suite này từ 77 → **78 PASS**.

## Plan A — ĐÃ ÁP DỤNG (điều chỉnh so với doc Vòng 12 §6)

- CK-A2 đo thật: main chunk **1.028.847 B, biên 19.729 B — DƯỚI ngưỡng
  20.000 B (thiếu 751 B)**; verify-vong12-chunk 15/16 (chỉ fail check biên).
- Plan A gốc (lazy-split preset En) **KHÔNG áp dụng được** cho cấu trúc hiện
  tại — engine + preset đã nằm trong chunk lazy `CognitiveNeuralEngine-*.js`
  (verify-vong12-chunk (b) xanh: chunk chính không chứa chuỗi preset).
- Sourcemap tạm (`npx vite build --sourcemap --outDir /tmp/bundle-v16`)
  cho thấy nguồn lớn nhất chunk chính: ProceduralLabModels.ts 313 KB,
  App.tsx 280 KB, mockCatalog.ts 196 KB, HtmlEquipmentModuleRegistry.ts
  152 KB, multiSourceEquipmentDossier.ts 85 KB, neuralNetworkTopology.ts
  73 KB, AssemblySystem.ts 66 KB, TopNavBar.tsx 60 KB,
  LabEnvironmentSpecModal.tsx 55 KB, IsoGUMMetrologyEngine.ts 41 KB,
  LocalDiskLibraryEngine.ts 36 KB, LabSoundEngine.ts 32 KB,
  neuralConnectionEngine.ts 31 KB, EquipmentImagePreviewController.ts
  26 KB, MicroMacroLensModal.tsx 19 KB, ProjectStorageModals.tsx 17 KB.
- Phát hiện hành động được: **`LabEnvironmentSpecModal` (55 KB source)
  nằm trong chunk chính chỉ vì barrel modals (`src/components/modals/index.ts:7`)
  re-export nó trong khi LabViewport3D import trực tiếp (:135) — Rollup
  hoist module dùng chung vào chunk chính.**
- Sửa (tiền lệ Vòng 6/7): xóa `export * from './LabEnvironmentSpecModal'`,
  `'./MicroMacroLensModal'`, `'./ProjectStorageModals'` khỏi barrel (file
  còn 13 dòng, giữ lại để import cũ không vỡ, kèm comment Vòng 16);
  lazy-load trong App 3 modal chỉ App dùng, render có điều kiện:
  `MicroMacroLensModal`, `SaveProjectModal`, `OpenProjectModal`
  (bỏ khỏi static barrel import App.tsx:170–174; `React.lazy` +
  `<Suspense fallback={null}>`, theo mẫu SocraticTutorModal).
  LabViewport3D giữ import trực tiếp LabEnvironmentSpecModal (ở lại chunk
  lazy LabViewport3D).
- Kết quả: chunk chính 1.028.847 → **967.222 B (biên 81.354 B)**;
  `MicroMacroLensModal-*.js` và `ProjectStorageModals-*.js` thành chunk
  riêng; không có cảnh báo INEFFECTIVE_DYNAMIC_IMPORT. 6 check tĩnh Plan A
  thêm vào verify-vong16-snells-law.ts (58 check).
- CK-A2 chạy lại: vong12-chunk 16/16, snells-law 58/58,
  hand-cylinder-drop 49/49, all-15 77, wf07/08 32, wf09/15 71, tsc 0, build 0.

## 3. §3 — C-20 chấm điểm tự động (grader lõi: giữ bằng mọi giá)

- **Event:** `LAB_EVENT_MISCONCEPTION_TRIGGERED = 'MISCONCEPTION_TRIGGERED'`
  thêm trong LabEnvironmentEngine.ts cạnh `LAB_EVENT_VOLUME_READING_CONFIRMED`.
  `tryTriggerMisconceptionOnce` (CognitiveNeuralEngine.ts) dispatch
  `openlab:misconception-triggered` `{ condition }`, guard
  `typeof window !== 'undefined'` (engine cũng import trong test Node).
  LabViewport3D lắng nghe trong cùng useEffect với listener cylinder-drop
  (register + cleanup) và append log qua `appendLabEventLogRef` với payload
  `{ condition, workflowId }` — workflowId lấy từ
  `experimentWorkflowEngine.getActiveWorkflow()?.workflowId` tại lúc log
  (import module-level, trong scope của effect); event không có workflow
  đang chạy thì grader bỏ qua. `VOLUME_READING_CONFIRMED` append (:9501)
  cũng được gắn `workflowId` (cùng lý do).
- **Grader:** module thuần `src/packaging/autoGrader.ts`,
  `gradeWorkflowFromLogs(events, workflowId)` →
  `{ workflowId, totalSteps, perStep[], deductions[], rawScore, score, eventsUsed }`.
  Rubric **ĐỀ XUẤT — người dùng CHƯA duyệt số**: 100/workflow chia đều
  (weight = 100/totalSteps); mỗi bước, mỗi lý do FAIL khác nhau
  (distinct reasonKey, fallback reasonVi) −5, sàn 50% trọng số bước;
  **quyết định diễn giải (ghi trong module + doc): bước KHÔNG có log = 0
  (chưa làm); bước có log (PASS hay FAIL) dùng công thức có sàn, kể cả
  bước chỉ toàn FAIL**; −10 mỗi loại misconception khác nhau
  (distinct payload.condition); −3 mỗi GUIDE_HINT_SHOWN, trần −9; −5 mỗi
  VOLUME_READING_CONFIRMED với accepted === false, trần −10; tổng clamp
  [0, 100], làm tròn số nguyên. Hằng số trong `AUTO_GRADER_RUBRIC`.
  Chuỗi event-type là const cục bộ (KHÔNG import từ LabEnvironmentEngine
  vì module đó kéo `three`); test assert chúng bằng const chuẩn. Workflow
  không biết → totalSteps 0, score 0. Cửa sổ log: app chỉ giữ 50 log mới
  nhất — điểm tính trên cửa sổ hiện tại; ghi rõ trong UI.
- **Modal:** lazy `src/components/modals/GradeReportModal.tsx` (mẫu
  PrivacyPolicyModal Vòng 15), props
  `{ isOpen, onClose, workflowId: string | null, eventLogs: LabEventLog[] }`;
  hiện tiêu đề workflow (từ EXPERIMENT_WORKFLOWS, theo lang), điểm lớn /100,
  bảng từng bước (bước, trọng số, số lỗi, điểm bước, đã làm/đạt/chưa đạt),
  danh sách trừ điểm (nhãn misconception qua
  `SOCRATIC_MISCONCEPTIONS_PRESET` hazardTitleVi/En theo triggerCondition),
  ghi chú về log. UI ghi: "Điểm tham khảo theo rubric của phòng lab —
  giáo viên duyệt." + cờ "Rubric chờ duyệt" (key `grade.referenceNote`,
  `grade.rubricPending`). Nút in gọi `window.print()` với `@media print`
  inline chỉ hiện card `.grade-report-print`; **KHÔNG có jsPDF ở đâu**
  (test assert không có `from 'jspdf'` / `new jsPDF` trong modal, autoGrader,
  App, LabViewport3D). 21 key `grade.*` mới (vi + en, section sau `slb`).
- **Wiring:** `eventLogs` nằm trong state LabViewport3D (:3010, cap 50,
  mới nhất trước), KHÔNG nằm trong App — nên modal render từ LabViewport3D
  (lazy `React.lazy`, state `showGradeReport`), nút "📊 Xem điểm" dưới
  GuideNextActionCard (hiện khi card pilot hiện; workflowId =
  `guideNextAction.workflowId`).
  **Giới hạn: nút chấm điểm chỉ hiện cho workflow pilot WF-08/WF-01/WF-12;
  workflow khác chưa có nút (đưa eventLogs lên App là việc Vòng 17).**
- Hai lỗi gặp trong lúc làm đều là lỗi test, không phải lỗi code:
  `__dirname` undefined trong ESM (dùng `fileURLToPath(import.meta.url)`);
  check jsPDF khớp từ trong comment (đổi sang pattern import/usage).

## 5. §5 — i18n còn lại

### (1) distancePointA/B stale — DONE
- Module thuần mới `src/three-runtime/distanceLabels.ts`:
  `getDistancePointLabels(lang, benchSurfaceY)` (dùng `translate()` +
  `formatLocalizedNumber`, benchSurfaceY do caller truyền vào để module
  thuần, không import LabEnvironmentEngine/`three`).
- LabViewport3D: import thêm; cả hai useState khởi tạo bằng helper;
  `useEffect` theo `[lang]` set lại label qua
  `setDistancePointA/B(prev => ({...prev, label}))`, giữ worldM.
  Nhãn: vi 'Gốc O (0, 0, 0)' / 'Tâm mặt bàn (0, 0,82, 0)'; en
  'Origin O (0, 0, 0)' / 'Bench centre (0, 0.82, 0)'.

### (2) toFixed trong reasonVi — DONE, VỚI ĐỘ LỆCH THIẾT KẾ (đã quyết định, ghi rõ)
- Thiết kế nói helper `formatViNumber(value, decimals)` theo mẫu
  `protractorU95()` (`.toFixed(1).replace('.', ',')`). Mẫu đó **SAI cho
  trường hợp này**: nó ép số 0 ở cuối ("88,0") trong khi `translate()`
  format param số với min 0 / max 2 chữ số thập phân ("88"), nên check
  vi-parity (D) (`translate('vi', reasonKey, reasonParams) === reasonVi`)
  sẽ FAIL trên fixture nguyên (WF-08 s2b θ=5°, s3g θ=0°, WF-11 s3e t=20 s —
  đã kiểm bằng suy luận trên các eval (D) chứa đúng các fixture này).
- **Quyết định đã thực hiện:** helper mới `formatViNumberTrimmed(value, decimals, lang='vi')`
  trong `src/core-physics/measurementDisplay.ts` (cạnh `formatViNumber`
  hiện có — hàm cũ ép thập phân qua `formatLocalizedNumber`, giữ nguyên cho
  caller cũ SceneSummaryList/StudentBottomPanelsRow) — dùng
  `Intl.NumberFormat` với `minimumFractionDigits: 0, maximumFractionDigits: decimals`,
  khớp đúng cách `translate()` format param, nên parity đúng với mọi giá trị
  (5 → "5", 5,5 → "5,5", 1,5 → "1,5"). Độ lệch ghi trong comment helper,
  doc này, và báo cáo cho parent.
- Đã chuyển trong `src/experiments/ExperimentWorkflows.ts` (thêm import):
  TẤT CẢ site hiển thị ngoài LaTeX — 34 site toFixed(1) + 8 site toFixed(2)
  trong cùng chuỗi (WF-03 s3d, WF-12 s1c/s2e/s2f/s3e/s3f, WF-13
  s1d/s1e/s3b/s3d/s3e, WF-15 s2f/s3d/s3e) + WF-08 s3g F1/F2 đổi từ chuỗi
  toFixed(2) sang số (`Math.round(x*100)/100`) + site §2 :714/:719 chuẩn hóa
  từ `.replace('.', ',')` sang helper (param vốn đã là số thô; sửa luôn
  một khe parity tiềm ẩn với n=1,50 — trước là "1,50" vs translate "1,5").
  reasonParams đổi sang số thô tại mọi site đã chuyển.
- **Giữ nguyên theo thiết kế:** site trong LaTeX `$...$` (dấu chấm cả hai
  ngôn ngữ; param giữ chuỗi toFixed để parity vi đúng) — WF-01 s2c/s3c/s4c,
  WF-02 s2c/s3a, WF-03 s3e, WF-04 s3d, WF-06 s3d, WF-09 s1d/s2d/s2e/s3d,
  WF-10 s1e/s2e, WF-11 s3c + phần temp của s3e, WF-12 s2f giá trị đầu;
  site toFixed(0) (số nguyên, không vấn đề dấu phân cách);
  `protractorU95()` (:49, u95=2,9 không nguyên theo cấu tạo);
  `const net = Number((raw-tare).toFixed(2))` (:964, làm tròn tính toán,
  không phải hiển thị); **site danh sách pH WF-15 :1561–1562
  (`nums.map(p => p.toFixed(2)).join(', ')`) ĐỂ LẠI Vòng 17** — param là
  chuỗi đã nối, không thể thành số thô nếu không quyết định dạng param
  (sẽ vỡ en vì dấu phẩy hoặc vỡ parity).
- Trong lúc làm: hai lỗi edit là hint-text không khớp (tái dựng hintVi từ
  grep bị cắt — bài học: đọc đúng dòng trước khi sửa); một lỗi (K) là
  chính comment của helper chứa chuỗi `toFixed(` (đổi câu chữ để tránh
  substring; check (K) quét cả dòng comment).

### (3) Tên tiêu bản kính hiển vi — DONE (số lượng khác thiết kế)
- `nameEn` thêm vào `SpecimenDefinition`
  (`src/data/microscopeSpecimenCatalog.ts`, sau `nameVi`) + helper thuần
  `specimenDisplayName(spc, lang)` (chỉ import type Lang) + dịch tay cho
  **8** tiêu bản trong catalog (**thiết kế nói 9 — catalog chỉ có 8; hiệu
  chỉnh cần ghi nhận**): Trùng giày → Paramecium; Trùng biến hình (Amip) →
  Amoeba; Trùng roi xanh → Euglena; Tế bào biểu bì vảy hành → Onion
  epidermis cells; Khí khổng và Lục lạp lá cây → Leaf stomata and
  chloroplasts; Tế bào niêm mạc miệng người → Human cheek epithelial cells;
  Tảo xoắn → Spirogyra; Vi khuẩn lên men Lactic → Lactic acid bacteria.
- `MicroscopeSimulationModal.tsx` (trước đó KHÔNG dùng i18n) nay import
  `useLanguage` + `specimenDisplayName`, `const { lang } = useLanguage()`,
  render tên tiêu bản theo lang tại 7 site: toast:312, header:356, list:491,
  auto-focus title:711, profile title:1036, dòng "Mẫu:":1109, hover card:1174.
- **Chú thích `activeAnnotation.nameVi` (:646) GIỮ NGUYÊN theo thiết kế
  (Vòng 17)** — danh sách site của thiết kế có :640/:646 nhưng đó là card
  chú thích nên cố ý không đổi. Text xung quanh modal vẫn tiếng Việt
  (phạm vi chỉ là tên tiêu bản).
- Check (K) của suite i18n-leftover: bản đầu dùng regex `$...$` ngây thơ,
  fail trên `${...}` nội suy trong LaTeX; viết lại bằng cách đếm dấu `$`
  phân cách, loại `$` theo sau bởi `{`, cộng rule reasonParams.

## 6. §6 — HAND-02 hardening (không có máy yếu thật)

- Helper thuần `decideHandDegradation(recentInferenceMs, alreadyDegraded)`
  trong `src/hand-tracking/handMath.ts`, hằng số
  `HAND_DEGRADATION_WINDOW = 30`, `HAND_DROP_FRAME_MEDIAN_MS = 50`,
  `HAND_DEGRADE_MEDIAN_MS = 100`: < 30 mẫu → 'none'; trung vị 30 mẫu cuối
  > 100 ms → 'degrade-to-cpu' (kéo dài ≈ cửa sổ 1 s, không phải một frame
  nhiễu); trung vị > 50 ms → 'drop-frames'; đã degrade → 'none' (một chiều).
  Trung vị kháng spike đơn frame (test: 29×20 ms + 1×500 ms → none).
  Ngưỡng là heuristic từ mục tiêu nghiên cứu 26/11/2026 (inference ≥ 25 fps,
  median latency < 150 ms) — **giới hạn đã ghi: fps/latency thật trên máy
  yếu cần kiểm chứng bằng máy thật sau merge; không tuyên bố con số hiệu năng.**
- `HandTrackingController.ts`: getUserMedia thêm
  `frameRate: { ideal: 30, max: 30 }`; vòng lặp đo thời gian mỗi
  `detectForVideo` (performance.now bao quanh), giữ 30 mẫu cuối, gọi helper;
  'drop-frames' bỏ inference trên frame xen kẽ (pose đứng yên một frame);
  'degrade-to-cpu' (một lần, cờ `degradedNotified`) gọi private mới
  `degradeToCpu()` — tạo lại landmarker với delegate 'CPU' (lưu
  `wasmUrlUsed`/`modelUrlUsed` từ init), áp constraint video 320×240
  (try/catch riêng — lỗi thì giữ landmarker CPU), đặt `degraded = true`,
  xóa mẫu, gọi `onDegraded('Máy yếu — đã giảm chất lượng nhận diện
  (CPU, 320×240)')`; tạo lại lỗi thì giữ landmarker GPU cũ để thử lại sau.
  An toàn vòng lặp: trong lúc `recreating`, loop lên lịch lại raf thay vì
  return vĩnh viễn (code cũ return khi landmarker null). Param thứ 4 mới
  của `start()`: `onDegraded?: (messageVi: string) => void` (tách khỏi
  `onError` — degrade là thông tin, không phải lỗi).
  **`visibilitychange` CHƯA có — đã thêm:** tab ẩn → `paused = true` +
  cancel raf (tiết kiệm CPU/pin, tránh dồn frame); hiện lại → resume raf
  nếu vẫn running; listener gỡ trong `stop()` + reset cờ.
  `HandCameraPanel.tsx` truyền onDegraded → `setStatus(msg)` (dòng status
  của panel, không phải toast lỗi).

## 4. §4 — INT-11 bảng đối chiếu chương trình

### Đọc lại roadmap PDF v2
- INT-11 (trang 6): "lập bảng đối chiếu chương trình cho 15 workflow: mỗi
  workflow một dòng gồm năng lực KHTN theo Chương trình 2018, thực hành và
  khái niệm xuyên suốt tương ứng của NGSS." Tiêu chí thoát: "bảng đối chiếu
  chương trình được giáo viên duyệt."
- Phụ lục A (trang 17): INT-1 gồm "INT-11 bảng đối chiếu Chương trình 2018
  và NGSS".
- **Phạm vi vòng này theo thiết kế:** dòng = bài KHTN verbatim + mã/tựa NGSS
  khi khớp chắc chắn + status chờ duyệt. Cột năng lực KHTN / thực hành /
  khái niệm xuyên suốt đầy đủ theo đúng chữ roadmap là bước sau (cần giáo
  viên duyệt nội dung) — ghi nhận là khoảng trống, không bịa cột.

### Tra cứu NGSS (kiểm chứng 27/11/2026, nguồn công khai)
- **MS-PS4-2** — "Develop and use a model to describe that waves are
  reflected, absorbed, or transmitted through various materials."
  (lớp 6–8, PS4.A + PS4.B, SEP-2; DCI PS4.B: "The path that light travels
  can be traced as straight lines, except at surfaces between different
  transparent materials (e.g., air and water, air and glass) where the
  light path bends. A wave model of light is useful for explaining
  brightness, color, and the frequency-dependent bending of light at a
  surface between media.") — **khớp chắc chắn WF-07** (đo góc khúc xạ tại
  mặt phân cách không khí–thủy tinh) và **WF-06** (thấu kính hội tụ: ánh
  sáng bẻ cong qua thủy tinh để hội tụ). Nguồn: nextgenscience.org + bản
  đăng lại của California Dept. of Education (www2.cde.ca.gov/cacs/science).
- **MS-PS1-4** — "Develop a model that predicts and describes changes in
  particle motion, temperature, and state of a pure substance when thermal
  energy is added or removed." (lớp 6–8, PS1.A + PS3.A, SEP-2; ví dụ có
  nước) — **khớp chắc chắn WF-11** (đun nước tới sôi: thêm năng lượng nhiệt
  → nhiệt độ tăng → đổi trạng thái lỏng → hơi của nước, chất tinh khiết).
- 12 workflow còn lại → null + hiển thị "chưa đối chiếu" (không có PE NGSS
  trực tiếp, không mơ hồ: đo khối lượng/thể tích, Hooke, tốc độ, mạch điện
  đơn giản, đòn bẩy, Archimedes, nồng độ, Ôm, nối tiếp/song song, thoát hơi
  nước, pH).
- Nguồn GDPT: Chương trình GDPT 2018 — Thông tư 32/2018/TT-BGDĐT; bài học
  lấy **verbatim** từ `curriculumLessonVi` hiện có (đã kiểm bằng test:
  khớp 15/15).
- **`gdptCode` để trống cho mọi dòng (quyết định chống bịa):** Chương trình
  khung 2018 không đánh mã từng bài học SGK; chuỗi bài học ở
  `gdptLessonVi` đã là tham chiếu đầy đủ. Bịa mã kiểu 'KHTN6-B4' là bịa.

### Implement
- Module dữ liệu lazy `src/data/curriculumMap.ts` (15 dòng
  `{ workflowId, gdptLessonVi, gdptCode?, ngssCode: string | null,
  ngssTitle: string | null, status: 'pending-teacher-review' }`; nguồn tra
  cứu + căn cứ từng mã trong comment đầu file).
- Modal lazy `src/components/modals/CurriculumMapModal.tsx` (mẫu
  PrivacyPolicyModal Vòng 15): banner "CHỜ GIÁO VIÊN DUYỆT — chưa phải
  tuyên bố đạt chuẩn" + trạng thái chờ duyệt trên mọi dòng + "chưa đối
  chiếu" cho dòng null + nguồn ở cuối. **Không có cơ chế duyệt trong app.**
- Mở từ link có sẵn: link "Bảng đối chiếu chương trình" trong XapiPanel
  (cạnh link "Chính sách dữ liệu" Vòng 15, cùng mẫu prop
  `onOpenCurriculumMap?: () => void` → App state `showCurriculumMap` →
  lazy modal trong Suspense). Không tạo trang mới.
- 11 key `curriculum.*` (vi + en). Dữ liệu + modal KHÔNG vào chunk chính
  (test assert chunk chính không chứa 'MS-PS1-4' / 'pending-teacher-review';
  `CurriculumMapModal-*.js` là chunk riêng).

## Kiểm định cuối vòng (checkpoint cuối)

| Suite | Kết quả |
|---|---|
| verify-all-15-workflows | 77 PASS |
| verify-wf07-wf08-guards | 32 PASS (27 → 32 nhờ fixture s3 mới) |
| verify-wf09-wf15-guards | 71 PASS |
| verify-hand-tracking | 31 PASS |
| verify-vong4-guards | 109 PASS |
| verify-vong5-guide-gravity | 62 PASS |
| verify-vong6-intl | 34 PASS |
| verify-vong6-xapi-gum | 60 PASS |
| verify-vong7 | 43 PASS |
| verify-vong7-scorm-tmp | 40 PASS |
| verify-vong9-bench-clamp | 44 PASS |
| verify-vong9-first-paint | 28 PASS |
| verify-vong9-gum-correlated | 37 PASS |
| verify-vong9-lti-launch | 52 PASS |
| verify-vong10-lti-login-nonce | 43 PASS |
| verify-vong10-lti-session | 26 PASS |
| verify-vong10-misconception7 | 26 PASS |
| verify-vong11-detect6 | 34 PASS |
| verify-vong11-meniscus | 38 PASS |
| verify-vong11-number-format | 13 PASS |
| verify-vong11-socratic-en | 18 PASS, 1 SKIP |
| verify-vong12-chunk | 16 PASS |
| verify-vong13-heater | 38 PASS |
| verify-vong13-heater-asset | 34 PASS |
| verify-vong13-wiring | 73 PASS |
| verify-vong14-gauze-snap | 30 PASS |
| verify-vong14-olp-wiring | 27 PASS |
| verify-vong14-polish | 20 PASS |
| verify-vong14-wf13-wiring | 77 PASS |
| verify-vong15-data-policy | 49 PASS |
| verify-vong15-guide-expand | 107 PASS |
| verify-vong15-gum-remaining | **78 PASS** (77 → 78: thêm check s3e, xem §2) |
| verify-i18n | 256 PASS, 2 SKIP |
| verify-scientific-interaction | 24 PASS |
| verify-vong16-hand-cylinder-drop | 49 PASS |
| verify-vong16-snells-law | 58 PASS |
| verify-vong16-grading | 67 PASS |
| verify-vong16-curriculum | 34 PASS |
| verify-vong16-i18n-leftover | 56 PASS |
| verify-vong16-hand-hardening | 30 PASS |
| **Tổng battery đếm được** | **2.041 PASS, 0 FAIL, 3 SKIP** |

So với tổng sau Vòng 15 (1.741): +300 check — 294 suite mới Vòng 16
(49+58+67+34+56+30) + 5 fixture WF-07 s3 (wf07/08 27→32) + 1 check s3e
mới trong gum-remaining. Ước tính thiết kế ~1.876 thấp hơn thực tế vì
i18n và các suite đã lớn hơn trong lúc làm.

### Script cũ KHÔNG nằm trong battery đếm được — trạng thái ở checkpoint cuối
Bốn script legacy audit (chưa từng nằm trong tổng đếm của bất kỳ vòng nào)
không xanh. **Không phải hồi quy Vòng 16** — Vòng 16 không chạm code/data
chúng kiểm; đều là stale từ vòng trước. Ghi lại để đưa vào Vòng 17, KHÔNG
sửa trong Vòng 16 (ngoài phạm vi thiết kế §8):

1. `verify-mapping` — crash `ENOENT: no such file or directory, open
   './scripts/full_equipment_details.json'`. File input chưa từng có trong
   bản sao chạy (được tạo ở repo gốc lúc audit). Lỗi môi trường có từ trước.
2. `verify-host-image-bridge` — "Phải có đúng 16 thiết bị có ảnh thực tế
   trong libraries3DLab, hiện có 19". Assertion hardcode 16 từ trước Vòng 4;
   Vòng 4 thêm module STR, library index 19 → 21. Stale từ Vòng 4.
3. `verify-ux-wiring-hud-controls` — 11 PASS, 2 FAIL: UX-05 (vicinity
   snap 6,5 cm, kiểm comment cũ + `dPos < 0.065`) và UX-07 (PSU on → cáp
   tự động cắm → đèn sáng, kiểm `isLampLit: willLight` +
   `wirePosConnected: nextCablesPlugged`). Cả hai kiểm **hành vi cũ đã bị
   Vòng 13/14 xóa có chủ ý** (Vòng 13: click-to-connect tường minh; Vòng 14:
   xóa `solveElectricalCircuit` + block A, OLP chuyển sang wired model —
   đèn chỉ sáng khi thực sự nối dây). Stale từ Vòng 13/14.
4. `verify-vong7-gum-tmp` — 25 PASS, 5 FAIL: 3 check ρ ±0,16 (Vòng 9 đổi
   có chủ ý thành ±0,09 nhờ tương quan — suite chuẩn
   verify-vong9-gum-correlated 37 PASS là nguồn đúng); 1 check C% U95 thô
   ≈ 0,0285 (giá trị Vòng 7, đã tinh chỉnh sau đó); 1 check
   `formatWithUncertainty(...)` trả '2,70 ± chưa rõ g/cm³' — thực tế trả
   '2,70 ± measure.unknown g/cm³' vì từ Vòng 8 bảng i18n lazy-load, `translate()`
   trong context Node trần (không load bảng) trả lại key; trong app bảng đã
   load nên hành vi đúng. Script tmp của Vòng 7, stale từ Vòng 8/9.

Các script legacy khác đã chạy và xanh (không nằm trong tổng đếm):
verify-all-formulas-and-stages, verify-assembly-acceptance,
verify-continuous-physics-core, verify-fluid-micro-realism,
verify-fluid-simulation-realism, verify-full-system-integration,
verify-hermes-5-benchmarks, verify-neural-link-introduction (17/17),
verify-neural-network-layout, verify-solution-and-optics-physics,
verify-standard-equipment-module (59/59), verify-vong7-scene-tmp (62/62).

## File đã đổi (bản sao chạy, chưa push)

**Mới:**
- `src/three-runtime/cylinderDropCheck.ts` (§1 helper thuần)
- `src/three-runtime/distanceLabels.ts` (§5 helper thuần)
- `src/packaging/autoGrader.ts` (§3 grader thuần)
- `src/components/modals/GradeReportModal.tsx` (§3)
- `src/components/modals/CurriculumMapModal.tsx` (§4)
- `src/data/curriculumMap.ts` (§4)
- `scripts/verify-vong16-hand-cylinder-drop.ts` (49 check)
- `scripts/verify-vong16-snells-law.ts` (58 check)
- `scripts/verify-vong16-grading.ts` (67 check)
- `scripts/verify-vong16-curriculum.ts` (34 check)
- `scripts/verify-vong16-i18n-leftover.ts` (56 check)
- `scripts/verify-vong16-hand-hardening.ts` (30 check)
- `docs/implementation/INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md` (doc này)

**Sửa:**
- `src/App.tsx` — §1 dispatch tay + verdict ref + dock tay; (1c) bỏ `?? 66.25`;
  toast Snell (c.0); Plan A lazy 3 modal; §4 state `showCurriculumMap` +
  lazy modal + prop XapiPanel.
- `src/components/three/LabViewport3D.tsx` — §1 nhánh hand + verdict
  dispatch; §3 listener misconception + gắn workflowId (cả meniscus);
  §5 distance labels theo lang.
- `src/three-runtime/ProceduralLabModels.ts` — (c.0) sinR `/ 1.5`, xóa nhánh
  ẩn tia TIR đường vào.
- `src/domain/types.ts` — (c.1) `readRefractedAngleDeg?`.
- `src/components/panels/DeviceControlInspector.tsx` — (c.1) ô nhập r
  (id `slb-read-r`); §5? không.
- `src/core-physics/IsoGUMMetrologyEngine.ts` — (c.2)
  `propagateRefractiveIndexUncertainty`.
- `src/experiments/ExperimentWorkflows.ts` — (c.2) guard WF-07 s3 + key
  s3e/s3f; §5 chuyển 34 toFixed(1) + 8 toFixed(2) sang
  `formatViNumberTrimmed` + param số thô.
- `src/core-physics/measurementDisplay.ts` — §5 `formatViNumberTrimmed`.
- `src/core-physics/LabEnvironmentEngine.ts` — §3
  `LAB_EVENT_MISCONCEPTION_TRIGGERED`.
- `src/domain/CognitiveNeuralEngine.ts` — §3 dispatch
  `openlab:misconception-triggered` trong `tryTriggerMisconceptionOnce`.
- `src/components/modals/index.ts` — Plan A: bỏ 3 re-export
  (LabEnvironmentSpecModal, MicroMacroLensModal, ProjectStorageModals).
- `src/data/microscopeSpecimenCatalog.ts` — §5 `nameEn` (8 tiêu bản) +
  `specimenDisplayName`.
- `src/components/microscope/MicroscopeSimulationModal.tsx` — §5 render tên
  tiêu bản theo lang (7 site).
- `src/hand-tracking/handMath.ts` — §6 `decideHandDegradation` + hằng số.
- `src/hand-tracking/HandTrackingController.ts` — §6 frameRate 30, đo
  inference, degrade-to-CPU, visibilitychange auto-pause.
- `src/components/hand-tracking/HandCameraPanel.tsx` — §6 onDegraded → status.
- `src/packaging/XapiPanel.tsx` — §4 prop + link `onOpenCurriculumMap`.
- `src/i18n/vi.ts`, `src/i18n/en.ts` — `slb.readR/readRNote`, wf07 s3d/s3e/s3f,
  21 key `grade.*`, 11 key `curriculum.*`.
- `scripts/verify-wf07-wf08-guards.ts` — §2 fixture s3 (27 → 32 check).
- `scripts/verify-i18n.ts` — CK-B: guard key count 189 → 191 (s3e/s3f).
- `scripts/verify-vong15-gum-remaining.ts` — checkpoint cuối: fixture WF-07
  s3 theo hợp đồng mới (77 → 78 check).

**Không push:** `WF0708_NEW_BLOCK.ts.txt`, `openlab3d-scorm-2.5.0.zip`,
`public/hand-tracking/` (như mọi vòng trước).

## Giới hạn còn lại (chưa làm — xem Vòng 17)

- Rubric C-20: **số chưa được người dùng duyệt** — UI ghi "rubric chờ duyệt",
  code vẫn chạy. Cần duyệt trước khi merge.
- INT-11: **chờ giáo viên duyệt** — mọi dòng + banner ghi rõ; không có cơ
  chế duyệt trong app. Cột năng lực KHTN / thực hành / khái niệm xuyên suốt
  đầy đủ theo roadmap chưa làm (chỉ có bài học + mã NGSS).
- Chưa kiểm thử tay thật trên UI/camera (hand-drop parity, gauze snap,
  meniscus, Socrates EN, CYLINDER_DROP_HEAVY qua event, consent modal,
  teacher switch, 3 nút stopwatch) — cần trình duyệt thật sau merge.
- Không có số fps/latency thật trên máy yếu (§6 chỉ là heuristic + degrade);
  cần máy yếu thật sau merge.
- Nút "📊 Xem điểm" chỉ cho workflow pilot WF-08/WF-01/WF-12 (đưa eventLogs
  lên App để mở cho mọi workflow — Vòng 17).
- WF-15 danh sách pH `:1561–1562` (param chuỗi nối) + annotation `nameVi`
  của kính hiển vi — để lại Vòng 17 (cần quyết định dạng param).
- 4 script legacy stale (mục trên) — sửa/cập nhật ở Vòng 17.
- Follow mechanism (vật con theo vật cha), A7 (chỉ khi biên < 20 KB —
  hiện biên 80.379 B nên không kích hoạt), LTI/KV end-to-end, KaTeX
  woff2-only — ngoài Vòng 16 theo §9.
- Các giả định lab chưa xác nhận giữ nguyên: SOC 12 Ω, khối lượng danh nghĩa
  10 asset Vòng 4, GRD 180 g, R_A = 0,01 Ω / R_V = 10 MΩ, ngưỡng đèn 2,5 V,
  ngưỡng vỡ kính 50 g / 10 cm, sai số hệ thống đĩa đo góc = 0, r_sys=+1.

## Lịch sử chunk chính trong Vòng 16

1.027.226 B (đầu vòng) → 1.027.568 (§1 CK-A1) → 1.028.270 (§1 CK-A1b) →
1.028.847 (§2 CK-A2, biên 19.729 B < 20 KB → Plan A) → **967.222 B**
(Plan A) → 972.920 (§3 CK-B) → 967.825 (§5+§6 CK-C) → **968.197 B**
(§4 CK-D + checkpoint cuối, biên 80.379 B).
