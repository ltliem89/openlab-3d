# Vòng 13 — Mô hình dây nối mạch điện tường minh + asset GRD-0001

Ngày: 2026-11-27. Phạm vi: PHẦN (1) + PHẦN (2a) CHỈ. Không làm (2b–c) WF-11
— đang chờ người dùng / phòng lab quyết phương án A hay B (xem §6).

## 1. Vấn đề

Mạch OLP (đèn↔nguồn) đã có nối dây thật, nhưng topology của nó là "giả định
ẩn": `solveElectricalCircuit` chỉ biết 2 boolean `wirePosConnected` /
`wireNegConnected` và mặc định "chưa ghi = đã nối". Không có khái niệm "dây
này nối tới đâu", nên không thể phát hiện 2 quan niệm sai kinh điển:
ampe kế mắc song song và vôn kế mắc nối tiếp. Thêm nữa, handler đổi thang đo
của DMM từng ghi số đo không qua cổng proximity (ghi U_RES bất kể đồng hồ ở
đâu) — một lỗ hổng pass-giả.

## 2. Mô hình dây tường minh (1a–1b)

- **Data model** (`src/domain/types.ts`): `CircuitTerminalRef`
  `{instanceId, terminalId}`, `CircuitWire`
  `{id, from, to, color: 'red'|'black', createdAtRevision?}`; lưu ở
  `scene.circuitWires: CircuitWire[]` (một nguồn sự thật duy nhất, cạnh
  `scene.instances`). Save cũ thiếu `circuitWires` → mặc định `[]`
  (không crash, không tự sinh dây). `instanceState` thêm `meterWiring`
  `{topology, parallelAcrossInstanceId, reasonKey, reasonParams}` (optional)
  và `wiredCircuit` `{isClosed, backboneClosed, isShortCircuit, reasonKey,
  reasonParams}` (optional).
- **Bảng terminal cố định** (`CIRCUIT_TERMINALS_BY_ARCHETYPE`,
  `AssemblySystem.ts`): PSU pos/neg; RES a/b; RHE a/b; DMM com/v/10a.
  Cặp hoạt động theo thang đo: A/DCA → (com, 10a); V/DCV/Ω → (com, v).
  Dây cắm jack không hoạt động vẫn lưu, solver bỏ qua khi đo (UI báo
  "sai jack" là P1, Vòng 14).
- **Solver `solveWiredCircuit`** (`AssemblySystem.ts`, cạnh
  `solveResistiveCircuit` — solver cũ GIỮ NGUYÊN, không deprecate ở vòng
  này): validate dây (2 đầu tồn tại, trên bàn, dài ≤ 0,70 m
  `MAX_ELECTRICAL_CABLE_LENGTH_M`, tính từ vị trí terminal thế giới qua
  `getTerminalWorldPosition`); union-find gộp terminal thành net; BFS trạng
  thái (net, đã qua RHE, đã qua RES) kiểm tra backbone kín
  PSU+→RHE→RES→PSU−; phân tích nút (nodal analysis, khử Gauss, n ≤ 8) tính
  điện áp từng net; bridge test phân loại mỗi đồng hồ (bỏ cạnh đồng hồ,
  mất liên thông → series, còn liên thông → parallel; cạnh nguồn PSU KHÔNG
  tính là đường vòng). Đầu ra: `{isCircuitClosed, backboneClosed,
  isShortCircuit, meters: Record<instanceId, {topology,
  measuredVoltageV?, measuredCurrentA?, reasonKey, reasonParams}>,
  reasonKey, reasonParams}` + `stampWiredCircuitReadings` (pure) ghi kết
  quả vào `instanceState`.
- **Hằng số vật lý mới — GIẢ ĐỊNH MÔ PHỎNG, cần lab xác nhận** (mẫu SOC
  12 Ω, Vòng 4): `AMMETER_INTERNAL_RESISTANCE_OHMS = 0,01` (R_A ≈ 0 Ω,
  lấy 0,01 để tránh chia cho 0 và tính được dòng ngắn mạch hữu hạn);
  `VOLTMETER_INTERNAL_RESISTANCE_OHMS = 10_000_000` (10 MΩ, trở kháng vào
  chuẩn của DMM hiện số).
- **Kết quả vật lý đáng chú ý** (đã kiểm chứng bằng test): AMP nối tiếp
  trong vòng làm R_total = 20,01 Ω (I = 6/20,01 ≈ 0,29985 A, không phải
  0,3); AMP song song với RES shunt nó (U_RES sụt còn ~0,006 V, dòng nhánh
  ≈ 0,599 A — không phải 300 A); VOL song song qua RES đọc 2,9999985 V
  (sai số tải 10 MΩ ~2e-6 V).

## 3. Terminal builder + UI viewport (1c)

- **Builder** (`ProceduralLabModels.ts`): DMM 3 jack → `terminal_10a` /
  `terminal_v` / `terminal_com` + `userData.interactiveTerminal`,
  `terminalId`, `terminalPolarity` (com → 'neg', v/10a → 'pos') + hitbox
  cầu vô hình r = 0,02; RES 2 đầu dây → `terminal_a` / `terminal_b`
  (polarity null) + hitbox; RHE 2 cọc đồng → `terminal_a` / `terminal_b`
  (polarity null) + hitbox; OLP/PSU thêm `userData.terminalId`.
- **LabViewport3D.tsx** — tổng quát hoá flow kéo dây OLP (giữ nguyên các
  số liệu snap đã kiểm chứng: cùng cực < 0,22 m hoặc hover + tâm < 0,35 m;
  khác cực < 0,16 m; phải kéo ≥ 0,07 m mới snap; nhả trong 0,28 m quanh
  tâm thiết bị đích → cắm; chạm không kéo < 0,03 m → tháo/cắm tức thì):
  - Phát hiện quan trọng: `pendingWireConnection` trước đây KHÔNG BAO GIỜ
    được set non-null — click-to-connect là dead code, flow thật của OLP
    chỉ có kéo dây. Vòng 13 hồi sinh pending qua tap: tap chốt mạch chưa
    nối dây → vào chế độ chờ nối; tap chốt đích khác thiết bị → tạo dây;
    tap lại chính chốt nguồn → huỷ; nối vào chính thiết bị → toast
    `vp.w.selfWire`, không tạo dây.
  - Click/hover scan nay nhận diện bằng `terminalId` (không chỉ
    `terminalPolarity`) để chốt không phân cực (RES/RHE) cũng click/kéo
    được; hover chạy với mọi terminal (bỏ cổng "cả PSU và đèn đều trên
    bàn"); fallback theo khoảng cách tia vẫn chỉ cho cặp đèn↔nguồn.
  - Snap: terminal gần nhất trong các terminal của MỌI thiết bị khác
    (cùng cực ưu tiên hơn khác cực 0,05 điểm); thả chuột: terminal đã snap
    hoặc terminal gần nhất của thiết bị khác trong 0,28 m.
  - Vẽ dây (block B cạnh block A trong sync effect, `circuitWires` thêm
    vào dep array): duyệt `scene.circuitWires`, TubeGeometry trên
    CatmullRomCurve3 giữa 2 vị trí terminal thế giới đọc live từ mesh
    `terminal_*`, đỏ cho pos/v/10a, đen cho com/neg, r = 0,0022, y kẹp
    ≥ mặt bàn; dây > 0,70 m vẽ mờ opacity 0,35 (solver vẫn coi là chưa
    cắm; vẽ đứt nét + tooltip là P1, Vòng 14).
  - Chip hover hiện tên terminal + trạng thái nối ("Jack COM — đã nối tới
    PSU (−)"); icon 🔴/⚫ chỉ khi chốt có phân cực. Banner chờ nối tổng
    quát hoá (`vp.u.wireConnectGeneric` với tên chốt nguồn).
  - Cặp đèn↔nguồn GIỮ NGUYÊN hệ boolean cũ (OLP chưa migrate sang model
    dây mới — thống nhất ở Vòng 14).
  - Sửa kèm trong code đang chạm: chip hover của đèn trước đây đọc
    `wirePosConnected !== false` nên chốt chưa nối vẫn hiện "đã nối" —
    đổi sang `=== true`; nút huỷ banner trước đây chỉ clear state mà quên
    ref (pending vẫn âm thầm hoàn tất ở lần click sau) — nay clear cả hai.
- **i18n mới**: `solver.wiring.*` (11 key), `guard.wf12.s1w/s2g/s2h/s3g`,
  `vp.w.*` (draggingWireGeneric, wireCreated, wireRemoved, wireExists,
  selfWire, pendingWire), `vp.u.*` (wireConnectGeneric, connectedTo).
  Giới hạn đã ghi trong code: tên đoạn backbone / topology tiếng Việt nằm
  trong `reasonParams` (khung câu vẫn dịch qua `reasonKey`).

## 4. App reconcile + guard WF-12 + detect (1d–1f)

- **App.tsx**: `solveWiredCircuit` gọi 1 lần mỗi reconcile (cạnh
  `solveResistiveCircuit`); `circuitWiresRef` mirror `scene.circuitWires`
  (reconcile chỉ dep `[assetsMap]` nên ref là cách đọc dây hiện tại);
  `handleUpdateCircuitWires` set ref TRƯỚC `setScene` (không thì số đo
  trễ một tương tác); DMM ghi `multimeterValue` + `meterWiring` từ wired
  solver; đồng hồ không dây → KHÔNG dùng luật proximity cũ để ghi số
  (đóng lỗ hổng pass-giả) — ngoại trừ VOL gần SOC ở WF-13, giữ luật cũ
  tới Vòng 14 (ghi rõ ngoại lệ trong comment); handler đổi thang tính lại
  bằng cùng wired solver, không dây → giữ giá trị cũ (không ghi U_RES
  như trước); `handleDeleteInstance` lọc dây gắn thiết bị bị xoá;
  `handleLoadSavedProject` chuẩn hoá `circuitWires` thiếu → `[]`; props
  `circuitWires` + `onUpdateCircuitWires` xuống cả 2 LabViewport3D
  (student + teacher).
- **Guard WF-12** (`ExperimentWorkflows.ts`): cả 3 bước sang topology
  thật — s1: backbone kín qua dây VÀ AMP series (fail `guard.wf12.s1w`,
  nêu rõ thiếu đoạn nào); s2: bỏ proximity 0,35 m, đòi VOL parallel VÀ
  `parallelAcrossInstanceId === RES` (song song qua PSU → fail riêng
  `guard.wf12.s2h` "đang đo điện áp nguồn"; nối tiếp / chưa nối dây → fail
  `guard.wf12.s2g`); s3: giữ các số, thêm AMP series (song song → fail
  `guard.wf12.s3g` với lý do mắc sai, không phải "lệch 5%"). WF-13 KHÔNG
  đổi — vẫn toggle `circuitTopology` trên PSU + proximity 0,35 m cho VOL
  (trạng thái chuyển tiếp có chủ ý: SOC chưa có terminal, Vòng 14).
- **Detect** (`CognitiveNeuralEngine.ts`, đọc trạng thái đã reconcile,
  không tự tính lại): `detectAmmeterParallel` (AMP, `meterWiring.topology
  === 'parallel'`) và `detectVoltmeterSeries` (VOL, topology ===
  'series'), gọi trong `syncSceneInstances` qua
  `tryTriggerMisconceptionOnce('ammeter_parallel' |
  'voltmeter_series')`. Trigger KHÔNG đòi PSU bật (lỗi nằm ở cách mắc dây;
  tuỳ chọn chặt hơn — chỉ trigger khi PSU bật — là một dòng điều kiện
  thêm). Không đổi union trigger, preset, QTI (vẫn 8 file).

## 5. Asset GRD-0001 (2a)

- `OL3D-EQP-GRD-0001`, slug `luoi-tan-nhiet`, "Lưới tản nhiệt (lưới thép
  phủ sứ) trên kiềng ba chân" / "Wire Gauze on Tripod (Heat-Diffusion
  Gauze)", category `thermal-equipment`, categoryIds
  `['thermal-equipment', 'laboratory-glassware']`, subject physics, tags
  gồm `wire gauze`, `kiềng`, `khtn-8`, `khtn-9`; bbox 0,096×0,093×0,096 m;
  textbookRef SGK KHTN 9 Hình 1.9/1.10/24.1. Catalog 51 → **52 asset**.
- Archetype mới `'wire-gauze'` trong union `ProceduralArchetype`.
  Builder: tách đoạn vẽ kiềng+lưới trong case `distillation-flask` thành
  helper chung `buildTripodWithGauze(group)` (vòng torus r = 0,044 m, 3
  chân, lưới hộp 0,096×0,0025×0,096 m, tâm sứ r = 0,032 m) rồi gọi từ cả
  hai case — tránh hai bản geometry lệch nhau; `addContactShadow(root,
  0.065, 0.065)` như kit; procedural thuần, không HTML module.
- **Khối lượng 180 g là GIÁ TRỊ DANH NGHĨA, status `reported`**,
  methodRef "Vòng 13 — giá trị danh nghĩa, cần phòng lab xác nhận" (mẫu
  AMP/VOL 250 g, Vòng 4) — cần cân thật bộ kiềng+lưới trong phòng lab.
  `measurementMetadata.isMeasuringInstrument: false` nên audit leastCount
  Vòng 6 không vỡ.

## 6. Lỗi phát hiện trong lúc kiểm định (đã sửa)

1. **RHE = 0 Ω → điện áp NaN (lỗi solver thật).** Cạnh trở r = 0 cho dẫn
   nạp 1/0 = Infinity trong phân tích nút → mọi điện áp NaN → số đo
   NaN/0; guard WF-12 s3 (RHE=0, I ≈ 0,60 A) fail. Sửa trong
   `solveWiredCircuit`: (a) gộp 2 đầu linh kiện 0 Ω thành một net trước
   khi dựng đồ thị (coi như dây dẫn); (b) bỏ cạnh r = 0 khỏi phân tích
   nút; (c) chốt chặn `Number.isFinite` ở phép tính dòng/U (trường hợp
   bệnh lý cả hai điện trở đều 0 Ω). Sau sửa: RHE=0 → I = 6/10,01 ≈
   0,5994 A, U_RES ≈ 5,994 V. Hồi quy khóa lại trong
   `verify-vong13-wiring.ts` §13b (6 check).
2. **Fixture VOL đặt quá xa.** Dây RES-a → VOL-com dài 0,716 m > 0,70 m
   nên solver loại dây đúng luật → VOL 'incomplete'. Đây là hành vi đúng
   của solver, không phải lỗi — sửa fixture: dời VOL từ [0.6, 0, 0.2] về
   [0.1, 0, 0.2] trong `verify-vong4-guards.ts`.
3. **Test i18n cũ chưa theo kịp Vòng 13** (không phải lỗi sản phẩm):
   số key guard trong bảng 180 → **184** (4 key mới `guard.wf12.*`);
   12 dòng tiếng Việt trong `AssemblySystem.ts` (6 nhãn `labelVi` của
   bảng terminal + 6 chuỗi tên đoạn backbone trong `reasonParams.p0`) →
   thêm ngoại lệ đã ghi chú vào `verify-i18n.ts` (mẫu ngoại lệ
   `descriptionVi`/`reasonVi` đã có).

## 7. Chưa làm / giới hạn

- **WF-11 (2b–c) ĐÃ LÀM theo phương án A** (người dùng chọn 27/11/2026
  ~04:50, "Cập nhật WF-11 dùng lưới"). Xem §11 — detector
  `detectHeaterNoProtection` không có ngoại lệ workflow.
- WF-13 vẫn dùng toggle + proximity (chuyển tiếp có chủ ý, Vòng 14:
  terminal SOC + nối dây WF-13 + bỏ toggle + deprecate
  `solveResistiveCircuit`).
- OLP giữ hệ boolean riêng, chưa migrate sang model dây mới (Vòng 14).
- Vẽ dây quá dài đứt nét + tooltip cảnh báo và báo "sai jack" là P1
  (Vòng 14).
- R_A = 0,01 Ω, R_V = 10 MΩ và khối lượng GRD-0001 180 g là giả định /
  danh nghĩa — cần lab xác nhận / cân thật.
- Chưa kiểm thử tay thật trên UI: kéo/nối dây (click/drag, hover chip,
  banner), đặt GRD bằng PgUp, CYLINDER_DROP_HEAVY qua event; chưa test
  camera tay thật / screen reader / LMS thật.

## 8. Kiểm định (chạy trong `~/workspace/openlab-3d-v250-run`)

- `npx tsc --noEmit`: exit 0. `npm run build`: exit 0.
- **Chunk chính: 1.024.171 B** (< 1.048.576 B, **biên còn 24.405 B** —
  vẫn trên ngưỡng 20 KB của Vòng 12 nhưng đã thu hẹp từ 39.724 B; nếu
  Vòng 14 thêm UI dây (đứt nét/sai jack) thì đo lại, dùng lại Plan A/C
  trong doc Vòng 12 nếu biên rơi dưới 20 KB). LabViewport3D (lazy):
  447.624 B; three: 825.752 B.
- Battery (tất cả exit 0): verify-all-15 77, wf07/08 27, wf09/15 71,
  hand-tracking 31, **vong4 102** (96 cũ + 6: section WF-12 viết lại
  12 → 18 check), vong5 62, vong6-intl 34, vong6-xapi-gum 60, vong7 43,
  vong7-scorm-tmp 40, **i18n 204 PASSED / 2 SKIP**, vong9 bench-clamp 44,
  first-paint 28, gum-correlated 37, lti-launch 52, vong10
  misconception7 26, lti-session 26, lti-login-nonce 43, vong11 detect6
  34, meniscus 38, socratic-en 18 / 1 SKIP, number-format 13, vong12
  chunk 16, **vong13-wiring 72** (mới), **vong13-heater-asset 34**
  (mới). **Tổng: 1.232 PASS, 0 FAIL, 3 SKIP** (skip = giới hạn tsx
  import CSS KaTeX đã biết).
- Script mới `scripts/verify-vong13-wiring.ts` (72 check): solver thuần
  12 kịch bản (backbone đủ/thiếu dây, AMP đoản mạch qua PSU, AMP song
  song qua RES, VOL song song qua RES/PSU, VOL nối tiếp, 0–1 dây, cùng
  node, dây > 0,70 m, sai jack, PSU tắt, RHE=0), solver cũ hồi quy,
  detect 2 đồng hồ cùng lúc (chỉ cái sai trigger), guard WF-12 có dây
  (pass s1/s2/s3 + 6 fail có lý do riêng).
- Script mới `scripts/verify-vong13-heater-asset.ts` (34 check): catalog
  52, entry GRD-0001 đầy đủ, builder GRD (bbox thực của nhóm body ≈
  0,096×0,093×0,096 m — lưu ý mặt phẳng `contact_shadow` 0,1495 m KHÔNG
  tính vào bbox thiết bị), helper chung GRD ↔ DST-0001 cùng lưới,
  audit leastCount không vỡ.

## 9. File đã đổi (local, chưa push — xem §10)

- `src/domain/types.ts` — `'wire-gauze'` vào union archetype;
  `CircuitTerminalRef`, `CircuitWire`; `LabScene.circuitWires?`;
  `instanceState.meterWiring?` / `wiredCircuit?`.
- `src/three-runtime/AssemblySystem.ts` — bảng terminal, `wireColorFor`,
  `getTerminalWorldPosition`, `solveWiredCircuit`,
  `stampWiredCircuitReadings`, hằng số R_A/R_V; sửa lỗi RHE=0 (mục §6.1).
- `src/three-runtime/ProceduralLabModels.ts` — terminal DMM/RES/RHE/
  OLP/PSU; helper `buildTripodWithGauze`; case `'wire-gauze'`.
- `src/data/mockCatalog.ts` — entry GRD-0001 (catalog 51 → 52);
  `INITIAL_DEMO_SCENE.circuitWires = []`.
- `src/three-runtime/LabViewport3D.tsx` — UI nối dây tổng quát (click/
  drag/snap/render/hover/banner), props `circuitWires` /
  `onUpdateCircuitWires`, helper `collectInstanceTerminals` /
  `getTerminalLabelFromGroup`.
- `src/App.tsx` — reconcile wired solver, `circuitWiresRef`,
  `handleUpdateCircuitWires`, mode handler wired, xoá instance lọc dây,
  load save chuẩn hoá `circuitWires`, props xuống 2 viewport.
- `src/experiments/ExperimentWorkflows.ts` — guard WF-12 s1/s2/s3 sang
  topology + helper `meterTopologyVi`; instruction/suggestedAction wiring.
- `src/domain/CognitiveNeuralEngine.ts` — `detectAmmeterParallel`,
  `detectVoltmeterSeries`, gọi trong `syncSceneInstances`.
- `src/i18n/vi.ts`, `src/i18n/en.ts` — `solver.wiring.*` (11 key),
  `guard.wf12.s1w/s2g/s2h/s3g`, `vp.w.*`, `vp.u.*`.
- `scripts/verify-vong13-wiring.ts` (mới), `scripts/verify-vong13-heater-asset.ts` (mới).
- `scripts/verify-vong4-guards.ts` — fixture WF-12 sang có dây (12 → 18
  check), count 51 → 52.
- `scripts/verify-vong6-xapi-gum.ts` — count 51 → 52.
- `scripts/verify-i18n.ts` — count key guard 180 → 184; ngoại lệ
  AssemblySystem.ts (`labelVi` + tên đoạn backbone).
- Không đẩy lên GitHub: `WF0708_NEW_BLOCK.ts.txt` (bản nháp),
  `openlab3d-scorm-2.5.0.zip` (build artifact), `public/hand-tracking/`
  (generated).

## 10. Trạng thái push

Vòng 13 làm xong local, CHƯA push — phụ thuộc Vòng 6 push trước (branch
`feature/vong6-intl-wcag-xapi-gum-perf` chưa tồn tại trên GitHub; approval
card tạo branch + push-files đã timeout chưa được trả lời). Vòng 7/8/9/10/
11/12/13 xếp chồng lên Vòng 6 nên chưa đẩy được. PR #6 (Vòng 1–5) chưa
merge; live site vẫn v2.5.0. Cần người dùng: (a) merge PR #6 hoặc chọn
hướng đẩy Vòng 6 rồi merge chung, (b) tap "Luôn cho phép" một lần trên
thẻ GitHub để các lần push sau khỏi hỏi lại. (c) đã xong 27/11/2026:
người dùng chọn WF-11 phương án A (xem §11).

## 11. WF-11 dùng lưới (2b–c) — phương án A (làm sau, 27/11/2026)

Người dùng chọn phương án A ("Cập nhật WF-11 dùng lưới") lúc ~04:50
27/11/2026. Cả (2b) lẫn (2c) đều xong trong cùng một lượt làm; không
còn ngoại lệ workflow nào cho WF-11.

### (2b) Bài WF-11 (`ExperimentWorkflows.ts`)

- `descriptionVi`: bỏ parenthetical "(Kiềng sắt và lưới amiăng chưa có
  trong phòng thí nghiệm…)", viết lại thành đun trên kiềng + lưới.
- Bước 1 gộp việc đặt lưới (không thêm bước, không đánh số lại): kiềng +
  lưới → đèn dưới vòng kiềng → kéo cốc tới gần lưới (snap 'on-gauze'
  Vòng 14) → cắm nhiệt kế. `requiredArchetypes` thêm `'wire-gauze'`.
  `titleVi`/`titleEn`/`instructionVi`/`scientificConceptVi`/
  `suggestedActionVi` cập nhật theo. Bước 2 và 3 giữ nguyên.
- Guard bước 1 thay luật cũ "ALC trong 0,35 m của BKR" bằng 3 điều kiện
  stack, mỗi điều kiện thiếu fail với key riêng: GRD vắng/trên kệ →
  `guard.wf11.s1g`; đáy cốc y ∉ [0,085, 0,100] → `s1h`; XZ(BKR, GRD)
  ≥ 0,05 m → `s1i`; XZ(ALC, GRD) ≥ 0,08 m → `s1j`; đủ stack →
  `s1k` (pass). Key cũ `s1e`/`s1f` xoá khỏi cả 2 bảng i18n (không còn
  chỗ nào dùng); tổng key guard 186 → 189 (`verify-i18n.ts` cập nhật).
- `App.tsx`: biến cục bộ `isDirectlyHeated` ở khối cốc đổi tên thành
  `isFlameHeated` + ghi chú — cờ này chỉ nghĩa là "ngọn lửa đang truyền
  nhiệt vào bình", không phải "đun trực tiếp không lưới"; cốc trên lưới
  vẫn nóng qua lưới. Không có luật nào khác coi BKR + ALC gần nhau là
  đun trực tiếp (đã grep: `isHeating` của BKR không được đọc làm phán
  xét an toàn ở đâu; vòng đun sôi chỉ cần đèn cháy). Việc có lưới bảo vệ
  hay không do detector (2c) phán xét bằng stack, không phải cờ này.

### (2c) Detector `detectHeaterNoProtection` (`CognitiveNeuralEngine.ts`)

- **Preset đã có sẵn, không cần thêm mới:** entry
  `MISCONCEPTION_HEATER_NO_PROTECTION` (trigger `'heater_no_protection'`)
  đã có trong `SOCRATIC_MISCONCEPTIONS_PRESET`
  (`cognitiveTopology.ts:314`) từ trước, QTI XML cũng đã có — chỉ việc
  nối detector vào trigger đó qua `tryTriggerMisconceptionOnce` (1
  lần/mount). Không đổi union, không đổi preset, QTI vẫn 8 file, không
  cần regen.
- Điều kiện trigger (đọc trạng thái đã reconcile): BKR-0001 visible,
  không trên kệ + ALC đang cháy + XZ(BKR, ALC) ≤ 0,35 m, dy ∈ [−0,05,
  0,35] + KHÔNG có GRD nào thỏa stack (XZ(BKR, GRD) < 0,05 m, đáy cốc
  y ∈ [0,085, 0,100], XZ(ALC, GRD) < 0,08 m). Lưới lệch tâm XZ > 0,05 m
  tính là không có bảo vệ. Chỉ BKR-0001: FLK không nằm trong danh sách
  vòng này; kit DST đã có lưới tích hợp trong builder. Gọi trong
  `syncSceneInstances` cạnh `detectLampNoPower`, không có ngoại lệ
  `activeWorkflowId !== 'WF-11'`.

### Kiểm định (2b–c)

- Script mới `scripts/verify-vong13-heater.ts`: **38 PASSED, 0 FAILED**
  (detector 18 + guard s1 10 + i18n 7 + sync 1 lần/mount 3).
- `scripts/verify-wf09-wf15-guards.ts`: fixture WF-11 s1 viết lại (7
  check, giữ nguyên tổng 71) — fixture đun trực tiếp kiểu cũ giờ FAIL
  có chủ ý; đủ stack → pass.
- Full battery sau (2b–c) (chạy thật): tsc exit 0, build exit 0, chunk
  chính 1.023.352 B (không đổi so với Vòng 14 — guard/detector nằm ở
  chunk lazy), **tổng 1.452 PASS, 0 FAIL, 3 SKIP** (1.414 cũ + 38 mới;
  3 SKIP là giới hạn tsx với CSS KaTeX đã biết).

### File đổi thêm cho (2b–c)

- Sửa: `src/experiments/ExperimentWorkflows.ts`,
  `src/domain/CognitiveNeuralEngine.ts`, `src/App.tsx` (đổi tên biến
  cục bộ + ghi chú), `src/i18n/vi.ts`, `src/i18n/en.ts`,
  `scripts/verify-wf09-wf15-guards.ts`, `scripts/verify-i18n.ts`
  (count 186 → 189).
- Mới: `scripts/verify-vong13-heater.ts` (38 check).
- Không đổi: `src/domain/cognitiveTopology.ts` (preset đã có sẵn),
  QTI (8 file, không regen), WF-11 bước 2/3.

