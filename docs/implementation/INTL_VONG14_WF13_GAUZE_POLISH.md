# Vòng 14 — WF-13 qua model dây + snap lên lưới + polish dây nối

Ngày: 2026-11-27. Trạng thái: **HOÀN THÀNH, đã kiểm định** (local run copy, chưa đẩy lên GitHub).
Phạm vi: thiết kế Vòng 14 §0–§7 — (1) WF-13 wiring + bỏ toggle + xoá solver cũ + migrate OLP,
(2) snap "đặt lên lưới" (on-gauze), (3) polish dây quá dài + cảnh báo sai jack.
**WF-11 (2b–c) KHÔNG làm** — vẫn chờ quyết định A/B của người dùng/phòng lab.

## 1. Kết quả kiểm định (CHECKPOINT CUỐI)

- `npx tsc --noEmit`: **exit 0, 0 lỗi**.
- `npm run build`: **exit 0**; chunk chính `dist/assets/index-*.js` = **1.023.352 B**,
  trần 1.048.576 B, **biên còn 25.224 B** (≥ cổng 20 KB — KHÔNG cần Plan A doc Vòng 12).
  Diễn biến chunk: 1.024.171 B (Vòng 13) → 1.024.186 B (Checkpoint 1) → 1.022.333 B
  (Checkpoint 2, sau khi xoá solver cũ + block A) → 1.023.352 B (cuối vòng).
- Full battery: **1.414 PASS, 0 FAIL, 3 SKIP** (3 SKIP là giới hạn tsx với CSS KaTeX, đã biết
  từ các vòng trước: verify-i18n 2 SKIP, verify-vong11-socratic-en 1 SKIP).
  Chi tiết: all-15 77, wf07/08 27, wf09/15 71, hand 31, vong4 109, vong5 62,
  vong6-intl 34, vong6-xapi-gum 60, vong7 43, vong7-scorm-tmp 40, i18n 200 / 2 SKIP,
  vong9 44+28+37+52, vong10 26+26+43, vong11 34+38+18(+1 skip)+13, vong12-chunk 16,
  vong13-wiring 73, vong13-heater-asset 34, **vong14-wf13-wiring 77, vong14-olp-wiring 27,
  vong14-gauze-snap 30, vong14-polish 20**, scientific-interaction 24/24.
- i18n giảm 203 → 200: trừ đúng 3 check `solver.electrical.*` đã xoá ở (1g).

## 2. (1) WF-13 qua model dây + dọn solver cũ

### (1a) Terminal SOC/OLP
- Builder `ProceduralLabModels.ts` (case `'incandescent-lamp-socket'`): 2 cọc kim loại
  thành terminal `a`/`b` (`userData.interactiveTerminal`, `terminalPolarity: null`,
  label 'Cọc A/B đui đèn') + hitbox cầu r 0,02 (`terminal_a_hitbox`/`terminal_b_hitbox`).
- `CIRCUIT_TERMINALS_BY_ARCHETYPE`: thêm `'incandescent-lamp-socket'` (a/b tại ±0.024, 0.01, 0,
  polarity null) và `'optical-lamp'` (pos (-0.046, 0.087, 0.018), neg (-0.046, 0.087, -0.018),
  **polarity pos/neg** — theo quy ước PSU, vì cọc đèn phân cực theo dây đỏ/đen; SOC mới là null).
  Offset y = 0.087 đã kiểm chứng đúng trong không gian positionM (block A cũ cộng
  `BENCH_SURFACE_Y + OPTICAL_BENCH_AXIS_Y − 0.008` = 0.82 + 0.095 − 0.008; solver làm việc
  trong không gian positionM nên 0.087 là đúng).
- `WIRED_ARCHETYPE_BY_ASSET_ID`: thêm `'OL3D-EQP-SOC-0001'` + `'OL3D-EQP-OLP-0001'`.

### (1b) Tổng quát hoá `solveWiredCircuit` — ĐIỀU CHỈNH QUAN TRỌNG SO VỚI THIẾT KẾ
**Tiền đề thiết kế "phân loại bóng bằng cùng bridge test như đồng hồ" là SAI với mạch
nhiều nhánh** (phát hiện bằng smoke test, đã sửa trong lúc làm):
- Bridge test thuần ("bỏ cạnh đi, còn nối = song song") phân loại sai 2 trường hợp:
  (i) vôn kế (10 MΩ) bắc qua bóng làm bóng thành "song song" — guard WF-13 s2 sẽ fail sai
  ngay khi học sinh nối đúng vôn kế (s2 yêu cầu `wiredTopology === 'series'`);
  (ii) ampe kế nối tiếp trong một nhánh song song bị gọi là "song song" (còn đường vòng
  qua nhánh kia + bóng).
- Thay bằng **bộ phân loại 3 luật** `classifyEdgeTopology(netA, netB, owner)`
  (AssemblySystem.ts ~1717):
  **Luật 1** — 2 đầu trùng với net của linh kiện KHÁC → song song qua linh kiện đó
  (VOL qua RES/bóng/PSU; bóng bắc thẳng qua PSU; AMP qua PSU/RES);
  **Luật 2** — nối tiếp với linh kiện C nào đó: có cạnh này thì có đường PSU+→PSU− qua C,
  bỏ cạnh này thì mất đường → nối tiếp;
  **Luật 3** — dự phòng: bridge test cũ.
  Đồ thị nối của Luật 2 chỉ chứa cạnh linh kiện (RHE/RES/bóng) + cạnh đang phân loại —
  **cạnh đồng hồ bị loại**, vì dây dẫn 10 MΩ của vôn kế không được tính là đường dẫn.
  Ngoại lệ PSU của AMP (Vòng 13) đã bỏ — Luật 1 bao trùm nó.
- 2 bug tìm thấy khi sửa: (a) Luật 1 ban đầu quên loại linh kiện đang phân loại khỏi
  `componentNets` → mọi bóng/đồng hồ trùng với chính nó → luôn song song; (b) Luật 2
  tính `pathThroughC(false)` vẫn đếm cạnh của đồng hồ KHÁC (VOL) là đường dẫn → SOC1
  không còn "nối tiếp với" SOC2. Cả 2 đã sửa (lọc `owner` + loại cạnh đồng hồ).
- Đầu ra mới: `branches` (voltageV/currentA/isLit/topology từng SOC, isLit = U ≥ 2,5 V) +
  `wiredTopology` ('series'|'parallel'|'mixed'|'open'|'none', xét 2 SOC đầu tiên; < 2 SOC
  → 'none'; bóng chưa nối đủ dây → 'incomplete'; 2 đầu chung net (gồm bóng 0 Ω đã gộp)
  → 'invalid'; đoản mạch → nhánh về 0 V/0 A/tắt, giữ topology).
  Bóng R = 12 Ω mặc định (cùng giả định với solver cũ); R ≤ 0 gộp net theo cơ chế Vòng 13.
- `stampWiredCircuitReadings` mở rộng: SOC nhận branchVoltageV/branchCurrentA/isLampLit/
  branchTopology; PSU `wiredCircuit` thêm wiredTopology/supplyVoltageV/resistanceTotalOhms/
  currentA/voltageAtResistorV. Guard WF-13 KHÔNG đọc backboneClosed.
- Smoke test (file tạm, đã xoá): nối tiếp 6 V → U1=U2=3 V, I=0,25 A; song song 6 V →
  U1=U2=6 V, I=0,5 A/bóng; mixed (RES bắc qua SOC1 trong mạch nối tiếp) → SOC1 song song
  1,875 V (không sáng), SOC2 nối tiếp 4,125 V (sáng); AMP nối tiếp trong 1 nhánh song song
  → 'series', đọc 0,4996 A; VOL qua SOC1 trong mạch nối tiếp → parallel, 3,0 V,
  `parallelAcrossInstanceId='soc1'`, `wiredTopology='series'` (bóng vẫn nối tiếp).

### (1c) Reconcile (App.tsx)
- Xoá toàn bộ khối `resistiveNodes`/`resistiveState`/`multiBranchState` (kể cả helper
  `dist3D` chỉ dùng cho ngoại lệ proximity) + nhánh ngoại lệ VOL-gần-SOC (cũ :2199–2212).
- Khối SOC 8b đọc `wiredState.branches` (cùng tên trường, cùng làm tròn 2 chữ số) +
  `branchTopology`; PSU `wiredSummary` mở rộng theo (1b).
- Thêm `bulbResistanceOhms` vào đường đọc thang Ω ở cả reconcile và mode handler
  (Ω qua bóng đọc 12 Ω) — quyết định lúc làm, không có trong thiết kế.

### (1d) Guard WF-13 (ExperimentWorkflows.ts)
- s1: `wiredTopology === 'series'` (key mới `guard.wf13.s1w`) → PSU bật → cả 2 bóng sáng
  → U1+U2 = U_psu ± 0,2 V → pass. s2: topology series → PSU bật → mode V/DCV →
  `meterWiring.topology === 'parallel'` (mới `s2g`) → `parallelAcrossInstanceId` là 1
  trong 2 SOC (mới `s2h`: qua PSU → 'đo điện áp nguồn', qua linh kiện khác / chưa bắc qua
  → fail riêng) → số đọc khớp U của đúng bóng đó ± 0,1 V → pass. s3: `wiredTopology ===
  'parallel'` (mới `s3w`) → PSU bật → cả 2 sáng → U1=U2=U_psu ± 0,2 V → s3e tuỳ chọn:
  chỉ kiểm khi AMP tồn tại + mode A/DCA + `meterWiring.topology === 'series'` + có số đọc
  hữu hạn — số đọc phải khớp I1, I2 hoặc I1+I2 trong 5% (chấp nhận cả vị trí thân chính).
  Check tổng dòng s3c cũ đã xoá (nay là hệ quả hiển nhiên). Instruction/suggestedAction
  viết lại (nối tiếp 3 dây, song song 4 dây, s2 nối 2 dây vôn kế qua 2 đầu một bóng).
  `stepId`/`titleEn`/`scientificConceptVi`/`mathFormulaLatex`/`requiredArchetypes` giữ nguyên.

### (1e) Bỏ toggle `circuitTopology` + dọn key
- Xoá ở đủ 6 chỗ: types.ts:383, App.tsx:1136 (PSU spawn init), App.tsx:1465 (trong khối
  multiBranchState đã xoá), ExperimentWorkflows.ts:1203/1229/1257, LabViewport3D.tsx
  nút panel PSU, verify-vong4-guards.ts:274/282 (fixture viết lại).
- Key i18n xoá (đã grep lại lần cuối, 0 lượt dùng trong `src/` trừ `i18n/`):
  `vp.n2.topology`, `vp.u.topoToPar`/`topoToSer`, `vp.u.parallel`/`series`,
  `solver.resistive.*` (5 key) + `solver.multi.*` (4 key). WF-13: xoá s1b/s3a/s3c;
  thêm s1w/s2g/s2h/s3w/s3e; sửa s2b (thêm {p0}), s2c (2 tham số).
- **Đếm key guard thực tế: 186** (was 184; +5 −3), không phải 188/189 như thiết kế ước tính.

### (1f) Xoá hẳn 2 solver cũ + viết lại test — CÓ SỰ CỐ, ĐÃ KHÔI PHỤC
- Guard WF-12 (:1078/:1108/:1153) đổi sang đọc `wiredCircuit` đã mở rộng. Trong lúc làm
  phát hiện guard đọc sai tên trường (`isCircuitClosed` thay vì `isClosed`) — đã sửa 3 chỗ.
  Thêm `reasonVi?: string` vào interface `wiredCircuit` (types.ts), ghi từ App PSU block +
  `stampWiredCircuitReadings`; comment IsoGUMMetrologyEngine.ts:501/683 cập nhật.
- **SỰ CỐ (ghi để đời sau không lặp lại):** lệnh xoá theo khoảng dòng bằng Python từ
  `export interface ResistiveCircuitNode {` tới `export interface WiredCircuitState {`
  đã nuốt luôn toàn bộ hạ tầng wiring Vòng 13 nằm giữa (~10.683 ký tự): `solverReason`,
  `CIRCUIT_TERMINALS_BY_ARCHETYPE`, `WIRED_ARCHETYPE_BY_ASSET_ID`, `getTerminalWorldPosition`,
  `getCircuitTerminalSpec`, `wireColorFor`, `AMMETER_INTERNAL_RESISTANCE_OHMS`,
  `VOLTMETER_INTERNAL_RESISTANCE_OHMS`, các type `WiredMeterReading`/`WiredBranchReading`/
  `WiredCircuitTopology`. tsc báo 50 lỗi. Không có bản sao lưu (run copy không có .git;
  `~/workspace/openlab-3d` là v2.4.0; dist không có sourcemap).
  **Khôi phục:** tái tạo khối từ bản build Vòng 13 `dist/assets/index-BnUbk1Vk.js`
  (minified — hằng số + bảng terminal + 3 hàm chính xác) + doc INTL_VONG13_WIRING_GRD.md,
  rồi cộng thêm entry SOC/OLP (1a) + 2 type nhánh bóng (1b). Hằng số khôi phục chính xác:
  R_A = 0,01 Ω, R_V = 10.000.000 Ω; terminal PSU pos [0.036, 0.02, 0.059] / neg
  [0.053, 0.02, 0.059], RES a/b [∓0.045, 0.006, 0], RHE a/b [∓0.045, 0.065, 0],
  DMM 10a [−0.024, 0.042, 0.052] / v [0, 0.042, 0.052] / com [0.024, 0.042, 0.052].
  Sau khôi phục: **tsc 0 lỗi**. Khối tái tạo có header comment ghi rõ nguồn khôi phục.
  Bài học: **không bao giờ xoá theo khoảng dòng khi giữa 2 mốc còn code khác** — xoá theo
  tên hàm/interface riêng lẻ, chạy tsc ngay sau mỗi lần xoá.
- Trong lúc sửa (a) ở (1b), một lần sửa làm rơi khối `if/return 'parallel'` trong Luật 1
  gây lỗi esbuild `TransformError` (Unexpected "export") — đã sửa bằng cách khôi phục
  khối if; nếu tsc/tsx lỗi cú pháp ở vùng này, kiểm tra `classifyEdgeTopology` trước.
- Test viết lại: verify-vong4-guards.ts (mục solver điện trở + 2 bóng + WF-13 sang fixture
  có dây; lưu ý: `isCircuitClosed`/`currentA` là trường backbone WF-12 — mạch chỉ có bóng
  thì đúng là false/0, test đọc dòng từ branches; guard WF-13 không đọc 2 trường này);
  verify-vong13-wiring.ts (3 check "solver cũ vẫn kín" → 3 check wired tương đương, 72 → 73
  vì thêm 1 check U_RES); verify-i18n.ts (guard 184 → 186; mục (J) solver cũ → wired).

### (1g) Migrate OLP sang model dây — HOÀN THÀNH CẢ 3 BƯỚC (không cắt sang Vòng 15)
- Bước 1: bảng terminal OLP (xem 1a).
- Bước 2 (dual-write): 4 site trong LabViewport3D ghi cả boolean cũ + CircuitWire
  (click-to-connect, drag-release, tap tháo/cắm tức thì, PSU-toggle auto-plug).
- Bước 3 (đổi nguồn + xoá cũ): solver thêm `lampVoltageV` (= |ΔV| giữa 2 cọc đèn từ
  phân tích nút, **đèn là tải áp, KHÔNG đưa vào resistorEdges**) + `lampConnected`
  (cả 2 cọc nối dây hợp lệ) vào `WiredCircuitState`/`WIRED_EMPTY`/mọi return/stamp/
  interface `wiredCircuit`. App: `isLampLit = hasPsuOnBench ? lampVoltageV >= 2.5 &&
  isLampSwitchOn : isLampSwitchOn` — nhánh không-PSU (đèn sáng theo công tắc riêng) là
  **cố ý, giữ nguyên** (Vòng 11 (b.2) `detectLampNoPower` dựa vào đó).
  `activeSupplyVoltageV`: lampVoltageV khi > 0, else chuỗi voltageStepV → voltageSetting →
  supplyVoltageV → 12. Xoá: block A vẽ dây đèn (140 dòng, hard-code offset), mọi chỗ
  ghi/đọc boolean, 3 trường boolean types.ts, `solveElectricalCircuit` + interface
  `ElectricalCircuitState` (giữ 2 hằng `MAX_ELECTRICAL_CABLE_LENGTH_M` = 0,70 và
  `LAMP_IGNITION_THRESHOLD_VOLTAGE_V` = 2,5), test của nó (verify-scientific-interaction.ts
  7 fixture SCI-01/02/03/07/08/09/24 viết lại bằng fixture có dây — 24/24 PASS;
  verify-i18n.ts 3 check electrical xoá), comment ngoại lệ types.ts:590–591.
- **Phát hiện thêm khi làm bước 3 (3 site ngoài thiết kế):**
  - Panel quang học (JSX) có 3 nút cắm/rút dây (cả 2 dây / riêng đỏ / riêng đen) + 1 nút
    bật/tắt PSU — đều ghi boolean cũ → đã chuyển sang plug/unplugLampWire.
  - `ProceduralLabModels.ts` (logic phát sáng đèn) có nhánh fallback đọc boolean cũ:
    `isCablesConnected !== false` → boolean không còn thì luôn đúng → đèn sáng cả khi
    chưa nối dây. Đã sửa thành `isLit = instanceState.isLampLit === true` (App reconcile
    ghi isLampLit cho mọi instance OLP nên là nguồn sự thật duy nhất).
  - Chip hover terminal đèn/PSU đọc boolean cũ → đã chuyển sang đọc chung từ circuitWires
    cho mọi cọc (xoá luôn nhánh đặc biệt cho đèn).
- **Bài học scope:** helper `findLampAndPsu`/`plugLampWire`/`unplugLampWire`/`lampWireConnected`
  ban đầu đặt trong `useEffect` chứa pointer handlers → panel (render) không thấy
  (`Cannot find name`). Đã dời lên **component-body** (sau các ref, LabViewport3D.tsx ~2407)
  để cả handlers lẫn panel đều dùng được.
- `src/scientific-solvers/CircuitSolver.ts` **không đụng tới** (module riêng, ngoài phạm vi
  thiết kế): nó vẫn giữ interface boolean riêng và đọc qua `Record<string, any>`;
  verify-all-15 dùng nó với state literal nên không ảnh hưởng (77 PASS).

## 3. (2) Snap "đặt lên lưới" (on-gauze)

- `'on-gauze'` thêm vào cả 2 union types.ts (`attachmentSlot`, `PhysicalDockTargetSlot`)
  **và** bản local trùng tên trong LabViewport3D.tsx:183 (phát hiện khi tsc báo lỗi —
  viewport có type local riêng, thiết kế chỉ liệt kê types.ts).
- Module pure mới `src/three-runtime/gauzeSnap.ts`: `GAUZE_SURFACE_Y_M = 0.093`
  (mặt gốm cao nhất 0.0931 — xem header file), ngưỡng XZ 0,05 m, chỉ BKR-0001 + FLK-0001
  (`beaker-250`/`erlenmeyer-flask`); `computeGauzeSnapTarget` trả `{pos, slot, snapRingPos}`;
  `invalidateGauzeAttachments` hạ cốc về y=0 + slot 'bench' + clear attachment khi lưới
  dời/xoá/lên kệ/bị ẩn.
- Dock check trong `evaluateLabDockingTarget`: sau check kệ, trước bench fallback (mục 6);
  trả `targetInstanceId` = lưới, hint `vp.d.onGauze`.
- (2b) Reconcile: `invalidateGauzeAttachments` chạy cuối `reconcileCumulativeLabMeasurements`
  (App.tsx). `handleDeleteInstance` KHÔNG cần sửa — luật generic sẵn có đã hạ mọi vật gắn
  kèm về y=0 + slot 'bench' khi vật cha bị xoá (bao phủ GRD bị xoá).
- (2c) i18n: `vp.d.onGauze` — vi "Đặt {name} lên lưới tản nhiệt (đáy cách mặt bàn 9,3 cm)",
  en "Place {name} on the wire gauze (base 9.3 cm above the bench)".
- **Không làm cơ chế "cốc đi theo lưới"** (tính năng mới, không phải sửa lỗi) — theo thiết kế.
- Lưu ý test: ngưỡng đúng 0,05 là biên nhạy float (0.35 − 0.3 = 0.04999999999999999) nên
  test dùng 0,050000001 thay vì đúng 0,05.

## 4. (3) Polish dây nối

- (3a) Dây quá dài (> 0,70 m): block B vẽ `THREE.Line` + `LineDashedMaterial`
  (dashSize 0,008, gapSize 0,006, đỏ 0xef4444 / đen 0x0f172a, opacity 0,9) từ
  `CatmullRomCurve3.getPoints(36)` + `computeLineDistances()` (tiền lệ
  `addDashedVirtualRay`); bỏ vẽ mờ opacity 0,35. Chip hover terminal đầu mút hiện thêm
  dòng `solver.wiring.cableTooLong` đã dịch (tính độ dài thực từ vị trí world của 2 mesh
  terminal).
- (3b) Sai jack: chip hover DMM hiện dòng `solver.wiring.wrongJack` khi
  `meterWiring.reasonKey === 'solver.wiring.wrongJack'` (đọc từ trạng thái đã reconcile);
  toast `vp.w.wrongJackHint` ngay khi tạo dây sai jack, qua helper ~10 dòng
  `warnWrongJackIfAny` (thang A/DCA dùng com+10a, thang V/DCV/Ω dùng com+v — cùng luật
  `inactiveTerminalsOf` của solver), gọi ở cả 2 site tạo dây (click-to-connect +
  drag-release). **Không import solver vào viewport** (bài học Vòng 12 — viewport chỉ
  import `getCircuitTerminalSpec`, `MAX_ELECTRICAL_CABLE_LENGTH_M`, `wireColorFor`).

## 5. File đã đổi

- `src/three-runtime/AssemblySystem.ts` — bảng terminal SOC/OLP; solver tổng quát (3 luật
  phân loại, branches/wiredTopology, lampVoltageV/lampConnected); xoá solveResistiveCircuit,
  solveMultiBranchCircuit, solveElectricalCircuit + interface ElectricalCircuitState;
  stamp mở rộng; khôi phục hạ tầng wiring Vòng 13 (xem §2 (1f)).
- `src/domain/types.ts` — branchTopology, mở rộng `wiredCircuit`, union 'on-gauze' ×2,
  xoá 3 field boolean đèn, cập nhật comment ngoại lệ OLP.
- `src/App.tsx` — reconcile (1c/1g/2b), bỏ toggle + resistiveNodes, nguồn isLampLit mới.
- `src/experiments/ExperimentWorkflows.ts` — guard WF-13 mới, guard WF-12 sang wiredCircuit.
- `src/three-runtime/LabViewport3D.tsx` — bỏ nút toggle PSU; (1g) 4 site + 3 nút panel +
  chip hover + block A (xoá) + helper đèn (component-body); (2a) dock check + union local;
  (3a) dashed wire + chip cableTooLong; (3b) chip wrongJack + toast helper.
- `src/three-runtime/ProceduralLabModels.ts` — terminal SOC + hitbox; logic phát sáng đèn
  chỉ đọc isLampLit.
- `src/three-runtime/gauzeSnap.ts` — **mới** (predicate + invalidation pure).
- `src/i18n/vi.ts`, `src/i18n/en.ts` — key WF-13 mới, xoá key toggle/solver cũ,
  `vp.d.onGauze`, `vp.w.wrongJackHint`.
- `scripts/verify-vong14-wf13-wiring.ts` — **mới, 77 check** (terminal SOC/OLP, solver
  series/parallel/mixed/open, stamp, guard WF-13, khóa tĩnh circuitTopology/solver cũ,
  mode-handler DMM).
- `scripts/verify-vong14-olp-wiring.ts` — **mới, 27 check** (terminal OLP, lampVoltageV/
  lampConnected, chia áp 2,0 V, dây quá dài, stamp, WF-06 s2, detectLampNoPower,
  khóa tĩnh solver cũ/boolean cũ).
- `scripts/verify-vong14-gauze-snap.ts` — **mới, 30 check** (predicate, invalidation,
  khóa tĩnh union/dock check, i18n).
- `scripts/verify-vong14-polish.ts` — **mới, 20 check** (dashed, chip, helper + luật jack).
- `scripts/verify-vong4-guards.ts`, `scripts/verify-vong13-wiring.ts`,
  `scripts/verify-i18n.ts`, `scripts/verify-scientific-interaction.ts` — viết lại theo (1f)/(1g).
- `src/scientific-solvers/CircuitSolver.ts` — **không đổi** (ngoài phạm vi).
- `scripts/verify-vong12-chunk.ts` — **không đổi**.

## 6. Giới hạn + việc chưa làm (sang Vòng 15+)

- Chưa kiểm thử tay thật trên UI: kéo nối dây WF-13, snap lên lưới, chip wrongJack/
  cableTooLong, đèn OLP qua solver dây, nút "Xác nhận số đọc" meniscus, modal Socrates EN,
  CYLINDER_DROP_HEAVY qua event — chỉ kiểm được trên trình duyệt thật sau khi merge
  (preview Vercel bị chặn bởi Deployment Protection).
- WF-11 (2b–c) vẫn chờ quyết định A/B của người dùng/phòng lab.
- Giả định chưa có xác nhận lab (giữ nguyên từ các vòng trước): bóng SOC 12 Ω, R_A = 0,01 Ω,
  R_V = 10 MΩ, ngưỡng kích sáng đèn 2,5 V, ngưỡng vỡ kính CYLINDER_DROP_HEAVY 50 g / 10 cm,
  khối lượng GRD-0001 180 g (nominal).
- Không đẩy lên GitHub trong vòng này (theo nhiệm vụ: chỉ sửa local + kiểm định).
  **KHÔNG đẩy**: `WF0708_NEW_BLOCK.ts.txt`, `openlab3d-scorm-2.5.0.zip`, `public/hand-tracking/`.
