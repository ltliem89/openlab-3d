# VÒNG 42 — THIẾT KẾ WF-05 BƯỚC 2: CHẤM ĐÚNG MẠCH (DÂY + THANG ĐO + U/I)

**Ngày:** 2026-11-28
**Quyết định:** Hội đồng AI Phiên 13 §2.3 (parent chỉ định viết thiết kế song song với V44)
**Trạng thái:** thiết kế, chưa triển khai (V42 giao triển khai khi thiết kế này được Phiên 14 duyệt)
**Bản sao làm việc:** `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–41 + V43, local only, chưa push)
**Phạm vi:** chỉ thiết kế — file này không đổi code, không đổi guard, không đổi solver.

> **Quy ước trong tài liệu này:** mọi địa chỉ code đều đã đọc thật và grep lại sau khi đọc
> (theo quy tắc TQ-12-S-4). "Bước 2" trong tài liệu này = WF-05 bước 2 (chấm đúng mạch),
> không phải "bước 2" của workflow khác. Không viết chuỗi số vòng cũ trong ngoặc đơn
> vào doc sống (bài học harness V43 — script V40 §6 chỉ cho phép đúng 1 điểm ở catalog map).

## 0. Kết luận trước — 6 quyết định thiết kế

1. **SOC không đưa vào `existsBackbonePath`.** Hàm backbone (`AssemblySystem.ts:1203–1236)
   giữ nguyên cho WF-12/13 (PSU+ → RHE → RES → PSU−). Thêm predicate riêng cho vòng đèn
   WF-05 (`lampLoopClosed` + `loopClosedWithoutSwitch` + `missingLampLoopSegment`) dùng
   chung máy móc net/cạnh của solver, không đụng tới ngữ nghĩa backbone hiện có.
2. **Khóa K là một nối 0 Ω có điều kiện, không phải một cạnh trở.** Khi K đóng, gộp 2 net
   đầu khóa K thành một net (tiền lệ Vòng 13: linh kiện 0 Ω là dây dẫn, gộp net trước khi
   dựng đồ thị). Khi K mở, không gộp gì. Solver không cần biết K tồn tại ở đâu khác.
3. **Để nối được dây qua K, phải thêm terminal cho công tắc trước — ở CẢ hai tầng.**
   `switch-spst` hiện không có terminal nào ở tầng solver (`CIRCUIT_TERMINALS_BY_ARCHETYPE`
   :802 không có mục này; `WIRED_ARCHETYPE_BY_ASSET_ID` :835 không map SWT-0001) VÀ
   cọc đồng của builder cũng không gắn `userData.terminalId`
   (`ProceduralLabModels.ts:5885–5931` — cọc/trụ/mũ cầu thêm vào `bodyGroup` trần, xem §3.2).
   V42 thêm cả hai nửa: (i) 2 cọc `a`/`b` vào bảng terminal solver tại đúng vị trí 2 cực
   đồng (x = ±0,025, đỉnh cọc y = 0,024); (ii) gắn `userData.terminalId` lên 2 cọc
   (và hitbox vô hình) trong builder — vì wire UI chỉ liệt kê terminal từ mesh userData
   (`collectInstanceTerminals`, `LabViewport3D.tsx:2293`), thêm mục bảng solver một mình
   thì dây vẫn không cắm được vào K.
4. **Vôn kế song song không được tính là đóng mạch.** `meterEdges` ở trong `steps` (:1212)
   vô hại cho BFS backbone (cạnh đồng hồ không đặt cờ RHE/RES nên không thay thế được
   RHE/RES), nhưng predicate vòng đèn CHỈ dùng cạnh nối tiếp trở thấp (AMP + SOC + RHE/RES
   nếu có) — loại cạnh VOL ra, nếu không vôn kế 10 MΩ bắc qua bóng sẽ "đóng mạch" giả.
5. **Guard b.4 là cây quyết định 10 nhánh, thứ tự cố định** (thiếu thiết bị → đoản mạch →
   nối tắt qua K → K mở → thang/mắc đồng hồ → thiếu dây → PSU tắt → I → U → pass).
   Mọi số U/I đều đọc từ trạng thái đã reconcile, không hardcode 12 V / 1,0 A.
6. **Công thức b.2/b.3/b.4 viết lại chiều suy luận** (xem §6): R ≈ 0 / R → ∞ là lý do
   PHẢI mắc nối tiếp / song song (cấm chiều còn lại), không phải "suy ra" cách mắc;
   K đóng là điều kiện cần, không đủ — chiều đúng là K mở ⟹ mạch hở.

## 1. Hiện trạng đã đọc thật

### 1.1 Solver `solveWiredCircuit` (`src/three-runtime/AssemblySystem.ts:968`)

| Thành phần | Địa chỉ | Trạng thái với WF-05 |
|---|---|---|
| `WiredCircuitState` | :920–952 | Có sẵn `meters`, `branches`, `lampVoltageV` (đèn OLP, không phải bóng SOC), `currentA`, `voltageAtResistorV` (chỉ cho WF-12/13) |
| §1 validate dây + union-find net | ~:1040–1130 | Dây hợp lệ (2 đầu tồn tại, trên bàn, dài ≤ 0,70 m — `MAX_ELECTRICAL_CABLE_LENGTH_M` :765) gộp thành net; dây lỗi bị loại |
| `connectedVia` (BFS trên net) | :1134 | Helper dùng chung cho bridge test và predicate vòng đèn mới |
| `meterEdges` | :1181–1189 | Cạnh 2 đầu đồng hồ khi cả 2 jack hoạt động đều có dây |
| `socketEdges` | :1195–1202 | Cạnh bóng R > 0 (mặc định 12 Ω — giả định #1, xem BANG) |
| `existsBackbonePath` | :1203–1236 | Cổng vào :1204 `if (!psuPos \|\| !psuNeg \|\| !rheEdge \|\| !resEdge) return false` — WF-05 không có RHE/RES nên luôn false; `steps` :1209–1213 = RHE + RES + meterEdges |
| `missingBackboneSegment` | :1240–1259 | Chẩn đoán đoạn thiếu cho backbone RHE/RES (3 đoạn + fallback) |
| `isShortCircuit` | :1262–1283 | Dây nối tắt 2 cọc nguồn, hoặc AMP-0001 bắc trực tiếp qua PSU+/PSU− |
| §3 phân tích nút | :1290–1380 | `resistorEdges` gồm RHE, RES, `socketEdges`, đồng hồ (R_A = 0,01 Ω :847; R_V = 10 MΩ :849); PSU là nguồn áp lý tưởng (neg = 0 V, pos = U) |
| `isCircuitClosed` | :1384 | `backboneClosed && psuOn && !isShortCircuit` |
| `currentA` / `voltageAtResistorV` | :1385–1396 | Chỉ tính khi kín VÀ có `rheEdge && resEdge` — WF-05 luôn 0 |
| `connEdges` | :1404–1410 | Cạnh liên thông cho bridge test: RHE + RES + meterEdges + socketEdges |
| `classifyEdgeTopology` | :1451–1510 | 3 luật (luật 1 trùng net → song song; luật 2 nối tiếp với C; luật 3 bridge test cũ); đồ thị luật 2 LOẠI cạnh đồng hồ khác |
| `meterReadings` | :1512–1583 | Mỗi đồng hồ: `topology` (`series`/`parallel`/`incomplete`/`invalid`), `measuredVoltageV`, `measuredCurrentA`, `parallelAcrossInstanceId`, `reasonKey` |
| `branchReadings` | :1585–1625 | Mỗi đui SOC: `voltageV`, `currentA`, `isLit` (U ≥ 2,5 V — `LAMP_IGNITION_THRESHOLD_VOLTAGE_V` :766), `topology` |
| Return sớm đoản mạch / hở / PSU tắt | :1666–1760 | Các return sớm VẪN kèm `meters` + `branches` (chỉ `currentA`/`voltageAtResistorV` về 0) |
| `stampWiredCircuitReadings` | :1764–1820 | Ghi `meterWiring` vào mỗi đồng hồ, `branchVoltageV`/`branchCurrentA`/`isLampLit`/`branchTopology` vào mỗi SOC, `wiredCircuit` vào PSU (`isClosed`, `backboneClosed`, `supplyVoltageV`, `currentA`, … :1803–1816) |

**Kết luận §1:** phân tích nút (§3) và phân loại đồng hồ/nhánh (§4) ĐÃ tính đúng cho vòng
đèn WF-05 mà không cần backbone — U/I của bóng và đồng hồ có sẵn trong `branches` /
`meters` ngay cả khi backbone hở. Cái thiếu duy nhất là (i) công tắc K chưa tồn tại
trong solver, và (ii) chưa có predicate "vòng đèn kín" cho guard đọc.

### 1.2 Guard WF-05 hiện tại (`src/experiments/ExperimentWorkflows.ts:489–583`)

| Bước | Công thức | Guard | Trạng thái |
|---|---|---|---|
| b.1 | :508 `$I_{\text{ho mach}} = 0\text{ A}$` | :517–522 | Đủ (V35): PSU + SWT tồn tại, K mở → pass s1b |
| b.2 | :532 `$R_A \approx 0\,\Omega \implies \text{Mac noi tiep}$` | :539–542 | CHỈ kiểm hiện diện AMP + SOC → pass s2b (chưa kiểm dây/thang đo) |
| b.3 | :552 `$R_V \to \infty \implies \text{Mac song song}$` | :557–559 | CHỈ kiểm hiện diện VOL → pass s3b (chưa kiểm dây/thang đo) |
| b.4 | :569 `$K\ \text{dong} \implies \text{mach kin}$` | :576–582 | CHỈ đọc `sw.instanceState.isClosed`; `lamp` tìm ở :577 rồi KHÔNG dùng (không bóng vẫn pass s4c); comment :573–575 ghi U/I để bước 2 |

### 1.3 Những gì V35 đã làm và đã để lại cho bước 2 (doc V35 §0 + §5)

- Asset SWT-0001 (`mockCatalog.ts:3952–4026`, archetype `switch-spst`, modelUri
  `procedural://switch-spst`), builder `ProceduralLabModels.ts:5885–5931` (đế bakelit
  80×50 mm, 2 cực đồng tại x = ±0,025, cần gạt quay quanh trục cực trái), toggle
  quick-action `toggle-switch` (`LabViewport3D.tsx:16193–16212`, handler
  `App.tsx:5409` flip `isClosed` + tăng `sceneRevision` → reconcile chạy lại solver).
- Khởi tạo `isClosed: false` (`App.tsx:1293`); PSU mặc định TẮT khi đặt lên bàn
  (`isPoweredOn: false`, `App.tsx:1274` — ICR-03); bật PSU bằng cách chọn nấc điện áp
  3/6/9/12 V (`LabViewport3D.tsx:9349–9362` đặt `isPoweredOn: true`).
- **Để lại cho V42 (doc V35 §0 quyết định 4 + §5):** terminal cho khóa K
  (`CIRCUIT_TERMINALS_BY_ARCHETYPE['switch-spst']`, `WIRED_ARCHETYPE_BY_ASSET_ID`) —
  vì terminal không có solver hỗ trợ thì chỉ là config chết; chấm đúng mạch
  (cạnh công tắc + backbone cho mạch bóng + số U/I cho mạch bóng).
- Đính chính Đ1 (doc V35 §1.3): hai trường `isClosed` khác chủ thể — `PSU.wiredCircuit.isClosed`
  (solver tính) vs `switch.instanceState.isClosed` (người học bấm toggle). V42 KHÔNG được
  nối nhầm hai trường này (guard b.4 tiếp tục đọc trường khóa K để biết K đóng/mở, và đọc
  trường mạch nối dây để biết vòng đèn kín hay chưa — hai nguồn khác nhau, hai ý nghĩa khác nhau).

### 1.4 Tiền lệ guard đọc trạng thái đã reconcile (WF-12, :1199–1327)

Guard WF-12 s1 (:1229–1237) đọc `psu.instanceState.wiredCircuit` (`backboneClosed`,
`isClosed`, `supplyVoltageV`, `resistanceTotalOhms`, `currentA`) và
`amp.instanceState.meterWiring.topology`; s2 (:1262–1283) kiểm thang đo V/DCV,
topology `parallel`, `parallelAcrossInstanceId === res.instanceId`, rồi so
`multimeterValue` với `wired.voltageAtResistorV` dung sai ±0,1 V; s3 (:1300–1321) kiểm I khớp
trong 5%. V42 dùng đúng mẫu này cho WF-05 (xem §7–§8). Reconcile gọi
`solveWiredCircuit(rawInstances, circuitWiresRef.current, assetsMap)` ở `App.tsx:1600`
và ghi `multimeterValue` (làm tròn 2 chữ số thập phân, `App.tsx:2343–2385`) — guard so
sánh số hiển thị với số solver tính, không tự tính lại.

## 2. Câu (a) — Đưa SOC vào backbone như thế nào

### 2.1 Đáp án: KHÔNG sửa `existsBackbonePath`; thêm predicate vòng đèn riêng

**Không làm:** thêm `socketEdges` vào `steps` (:1209–1213) kèm cờ `usedSoc`, hay nới cổng
vào :1204. Lý do (đã đọc code):

- Cổng :1204 yêu cầu RHE + RES — WF-05 không bao giờ có hai linh kiện này, nên muốn
  dùng chung hàm thì phải viết lại cả cổng vào lẫn không gian trạng thái BFS
  (net, usedRhe, usedRes) thành (net, usedRhe, usedRes, usedSoc, usedSwt…) — đụng tới
  ngữ nghĩa WF-12/13.
- `backboneClosed` nuôi `isCircuitClosed` (:1384), `currentA`, `voltageAtResistorV`
  và guard WF-12 (:1231) — đổi nó là đổi WF-12/13, rủi ro hồi quy cao, không cần thiết:
  số U/I của vòng đèn đã có sẵn ở `branches`/`meters` mà không cần backbone (xem §1.1).

**Làm:** thêm predicate riêng cho vòng đèn, tính cùng lúc với `backboneClosed` trong
`solveWiredCircuit`, dùng chung máy móc net/cạnh đã có:

```ts
// Tính SAU vòng validate dây (§1) và SAU khi gộp 0 Ω (Vòng 13), TRƯỚC §2.
// loopEdges: chỉ cạnh trở thấp nối tiếp — AMP + SOC (+ RHE/RES nếu có trên bàn).
// KHÔNG đưa meterEdges (VOL) vào đây (xem §5).
const lampLoopClosed = connectedVia(loopEdges, netOf(psuPos), netOf(psuNeg));
```

- `loopEdges`: cặp `[u, v]` của AMP (nếu AMP trên bàn và cả 2 jack hoạt động đều có dây),
  của SOC (nếu SOC trên bàn và cả 2 cọc đều có dây), của RHE/RES (nếu có trên bàn —
  học sinh thêm biến trở vào mạch WF-05 vẫn tính đúng, vì R_total lúc đó gồm cả RHE/RES
  và số kỳ vọng đọc từ `branches` chứ không hardcode).
- `connectedVia` (:1134) đã có sẵn — BFS trên net, đồ thị nhỏ (≤ 8 net), chi phí không
  đáng kể; không viết BFS mới.
- Công tắc K được gộp vào net TRƯỚC khi tính predicate này (xem §3) nên không cần
  cạnh SWT trong danh sách.

### 2.2 Trạng thái mới trên `WiredCircuitState` (:920–952) + stamp lên PSU

Thêm 3 trường (tên cuối do người triển khai chốt, ngữ nghĩa thì cố định theo thiết kế này):

| Trường mới | Ngữ nghĩa |
|---|---|
| `lampLoopClosed: boolean` | Vòng đèn kín: tồn tại đường PSU(+) → PSU(−) qua các cạnh nối tiếp trở thấp, CÓ tính K đóng (K đóng mới gộp net — xem §3). `false` khi K mở, thiếu dây, hoặc nối tắt qua K (xem §3.3) |
| `lampLoopSwitchBypassed: boolean` | Vòng đèn kín NGAY CẢ KHI KHÔNG TÍNH K — tức K bị nối tắt (học sinh nối dây vòng qua K). Xem §3.3 |
| `lampLoopMissingSegment: string` | Đoạn thiếu đầu tiên theo thứ tự §4 ('' khi `lampLoopClosed` là true). Analog `missingBackboneSegment` (:1240–1259) |

- `stampWiredCircuitReadings` (:1764–1820) ghi 3 trường này vào `psu.instanceState.wiredCircuit`
  (cùng chỗ đã ghi `isClosed`, `backboneClosed`, … :1803–1816) để guard WF-05 đọc theo mẫu WF-12.
- `WIRED_EMPTY` (:954–968) thêm giá trị mặc định `false`/`false`/`''` cho 3 trường.
- **Không đổi:** `backboneClosed`, `isCircuitClosed`, `currentA`, `voltageAtResistorV` —
  vẫn là của WF-12/13 (giữ cổng `rheEdge && resEdge`). Guard WF-05 KHÔNG đọc `currentA`
  (luôn 0 ở WF-05) mà đọc `branches[SOC].currentA` và `meters[AMP].measuredCurrentA`
  (xem §8). Không nhầm `lampVoltageV` (đèn quang học OLP, Vòng 14 §1g) với `branches[SOC].voltageV`
  (bóng đèn WF-05) — hai trường khác nhau.

## 3. Câu (b) — Công tắc K có phải cạnh trong BFS không

### 3.1 Đáp án: K là nối 0 Ω có điều kiện (union net), không phải cạnh trở, không vào `steps`

- **Không thêm SWT vào `steps` (:1209–1213) và không thêm vào `resistorEdges`.**
  Lý do: K đóng có điện trở tiếp xúc ≈ 0 (giá trị tiếp xúc thật là giả định #32, chưa
  xác nhận — mô hình lấy 0, ghi rõ trong doc V42); K mở có điện trở vô cùng. Một "cạnh"
  mà điện trở nhảy giữa 0 và ∞ theo trạng thái thì không phải cạnh trở — nó là một
  **nối có điều kiện**. Tiền lệ đúng là Vòng 13: "linh kiện 0 Ω là dây dẫn, không phải
  điện trở — gộp 2 đầu của nó thành một net TRƯỚC khi dựng đồ thị" (xem §1, trước §2).
- **Cách làm (trong `solveWiredCircuit`, ngay sau vòng validate dây §1, cùng chỗ gộp
  0 Ω của Vòng 13):**

```ts
// Tìm công tắc trên bàn (cần WIRED_ARCHETYPE_BY_ASSET_ID['OL3D-EQP-SWT-0001']
// = 'switch-spst' — xem §3.2). Chỉ gộp khi K ĐÓNG; K mở thì không gộp gì.
const swt = instances.find((i) => onBench(i) && archOf(i) === 'switch-spst');
const swtClosed = swt?.instanceState.isClosed === true;
if (swt && swtClosed) {
  union(nodeKey({ instanceId: swt.instanceId, terminalId: 'a' }),
        nodeKey({ instanceId: swt.instanceId, terminalId: 'b' }));
}
```

- Hệ quả tự động, không cần code riêng ở đâu khác:
  - **Phân tích nút (§3):** K đóng → 2 net đầu K thành một net → dòng chạy qua như dây
    dẫn. K mở → 2 phía K tách net; phía sau K chỉ nối với PSU(−) qua các cạnh trở
    (bóng 12 Ω, ampe kế 0,01 Ω) nên mọi nút sau K giải ra 0 V → U_bóng = 0, I = 0,
    đèn tắt. Đúng vật lý mà không cần nhánh `if` nào cho K trong §3.
  - **Bridge test (§4):** K đóng → cạnh AMP/SOC phân loại đúng như mạch nối tiếp bình
    thường. K mở → AMP vẫn phân loại `series` theo luật 3 (bỏ cạnh AMP thì đầu sau K
    mất liên thông — xem tính lại ở §7.1), VOL vẫn `parallel` theo luật 1 (trùng net
    với SOC). Guard b.2/b.3 vì vậy kiểm được topology mà không phụ thuộc trạng thái K.
  - **Backbone WF-12/13:** scene WF-12/13 không có công tắc nên union không bao giờ
    chạy — không hồi quy. Nếu học sinh đặt K lên bàn trong scene WF-12/13 rồi đóng K
    thì union vẫn đúng vật lý (K đóng đúng là một đoạn dây).

### 3.2 Terminal cho khóa K (điều kiện tiên quyết để nối dây qua K)

Hiện tại dây không thể cắm vào K vì công tắc không có terminal nào. V42 thêm:

| Thay đổi | Vị trí | Nội dung |
|---|---|---|
| Thêm mục `'switch-spst'` | `CIRCUIT_TERMINALS_BY_ARCHETYPE` (:802) | 2 cọc `a`/`b`, offset khớp đúng 2 cực đồng của builder: `a: [-0.025, 0.024, 0]`, `b: [0.025, 0.024, 0]`, `polarity: null`, nhãn vi 'Cọc A khóa K' / 'Cọc B khóa K', nhãn ngắn 'A' / 'B' |
| Thêm map asset | `WIRED_ARCHETYPE_BY_ASSET_ID` (:835) | `'OL3D-EQP-SWT-0001': 'switch-spst'` |

- Căn cứ offset: builder `ProceduralLabModels.ts:5885–5931` — 2 cực đồng tại x = ±0,025,
  trụ cao 0,012 (tâm y = 0,018), mũ cầu tại y = 0,024 (:5905–5911). Offset lấy đúng
  tâm mũ cầu (±0,025, 0,024, 0) — cùng mẫu cọc SOC (±0,024, 0,01, 0). Cọc `a` là phía
  trục cần gạt (x = −0,025, `lever-pivot` :5913–5923); cọc `b` là phía cần gạt chạm tới
  khi đóng. **Không phân biệt cực tính** (`polarity: null`): mạch chạy được cả hai chiều
  cắm — guard không chấm chiều cắm của K (chỉ chấm K có nằm trong vòng hay không).
- **Nửa thứ hai — gắn tag lên mesh trong builder (bắt buộc, dễ sót):** wire UI liệt kê
  terminal bằng cách duyệt mesh của thiết bị và đọc `userData.terminalId`
  (`collectInstanceTerminals`, `LabViewport3D.tsx:2293–2310`) — nó KHÔNG đọc bảng terminal
  của solver. Cọc đồng của công tắc hiện được thêm vào `bodyGroup` trần, không có
  `userData.terminalId` (`ProceduralLabModels.ts:5905–5911`), nên thêm mục bảng solver
  một mình thì dây vẫn không thấy cọc K để cắm. V42 phải gắn tag trong builder, theo
  đúng mẫu điện trở (`ProceduralLabModels.ts:8119–8139`): mỗi cọc `post`/`cap` và một
  hitbox vô hình quanh cọc đều có `name = 'terminal_a'` / `'terminal_b'`,
  `userData.terminalId = 'a'` / `'b'`, `userData.terminalLabel = 'Cọc A khóa K'` /
  `'Cọc B khóa K'`. Nhãn hiển thị khi đó lấy từ bảng solver qua
  `getTerminalLabelFromGroup` (`LabViewport3D.tsx:2321` — ưu tiên `getCircuitTerminalSpec`
  rồi mới tới `userData.terminalLabel`), nên hai nửa bổ sung cho nhau. **Không đổi hình
  học model 3D** (cực đồng đã có sẵn) — chỉ thêm metadata + hitbox; không đổi
  `MAX_ELECTRICAL_CABLE_LENGTH_M` (0,70 m — vòng đèn trên bàn vừa trong giới hạn).
- Toggle `toggle-switch` đã tăng `sceneRevision` (`App.tsx:5409`) nên reconcile chạy
  lại solver mỗi lần bấm K — V42 xác minh lại điểm này bằng test (bấm K → `wiredCircuit`
  đổi theo), không thêm cơ chế kích hoạt mới.

### 3.3 K mở / K đóng / nối tắt qua K — ba trạng thái guard phải phân biệt

Tính thêm predicate thứ hai, TRƯỚC khi gộp net của K (dùng net chỉ từ dây nối):

```ts
// Tính TRƯỚC union của K (xem §3.1): vòng có kín ngay cả khi không tính K không?
const loopClosedWithoutSwitch = connectedVia(loopEdges, netOf(psuPos), netOf(psuNeg));
// ... gộp net của K nếu đóng ...
// ... rồi mới tính lampLoopClosed (xem §2.1).
```

| Trạng thái | `loopClosedWithoutSwitch` | `lampLoopClosed` | Guard b.4 làm gì |
|---|---|---|---|
| K mở, dây đủ qua K | false | false | Fail s4b "K đang mở" (xem §8) |
| K đóng, dây đủ qua K | false | **true** | Đi tiếp tới kiểm PSU / U/I |
| K mở, dây vòng qua K (nối tắt) | **true** | true | Fail s4f "nối tắt qua K" — xem dưới |
| K đóng, vừa qua K vừa có dây vòng qua K | **true** | true | Fail s4f (K không điều khiển được mạch) |
| K đóng, thiếu dây | false | false | Fail s4g theo đoạn thiếu (§4) |

- **`lampLoopSwitchBypassed = loopClosedWithoutSwitch`** (đặt tên trường theo §2.2).
  K bị nối tắt khi vòng kín mà không cần K — học sinh nối PSU(+) thẳng tới ampe kế
  (hoặc tới bóng) bỏ qua K. Đây là lỗi mắc dây thật, không phải lỗi trạng thái K:
  guard phải báo đúng lỗi này (s4f), không được báo "K đang mở" trong khi đèn đang sáng
  (học sinh sẽ hoang mang vì đèn sáng mà guard bảo mạch hở).
- **Thứ tự kiểm trong guard b.4** (xem §8): đoản mạch trước (vì khi đoản mạch thì
  `posNet == negNet`, mọi predicate đều suy biến), rồi mới tới bypass, rồi mới tới K mở.
  Nếu K mở VÀ nối tắt: bypass thắng (s4f), vì đó mới là lỗi cần sửa đầu tiên.

## 4. Câu (c) — Cổng vào :1204 và thứ tự kiểm tra khi thiếu đoạn

### 4.1 Cổng :1204 giữ nguyên, không đụng tới

- `if (!psuPos || !psuNeg || !rheEdge || !resEdge) return false;` (:1204) là cổng của
  backbone WF-12/13: trả false TRƯỚC BFS nên `backboneClosed = false` mỗi khi thiếu
  RHE hoặc RES — bao gồm mọi scene WF-05. Nó không phân biệt "thiếu thiết bị" với
  "thiếu dây", và không cần phân biệt: nhiệm vụ của nó chỉ là chặn BFS vô nghĩa cho
  mạch không có RHE/RES. **V42 không sửa :1204, không sửa `missingBackboneSegment`
  (:1240–1259)** — cả hai vẫn phục vụ WF-12/13 như cũ.
- Chẩn đoán đoạn thiếu cho vòng đèn là hàm MỚI `missingLampLoopSegment()`, cùng hình
  dạng với `missingBackboneSegment` nhưng theo thứ tự vòng đèn (xem §4.2).

### 4.2 `missingLampLoopSegment()` — thứ tự đoạn theo đúng thứ tự mắc dây trong bài

Tính TRƯỚC union của K (dùng net chỉ từ dây nối — xem §3.3), trả về đoạn thiếu ĐẦU
TIÊN theo thứ tự vòng đèn PSU(+) → K → AMP → SOC → PSU(−) (đúng thứ tự instruction
b.2 :536 "Nối cực dương nguồn -> khóa K -> cực (+) ampe kế -> cực (-) ampe kế ->
bóng đèn -> cực (-) nguồn"):

| Thứ tự | Điều kiện (net chỉ từ dây nối) | Nhãn trả về |
|---|---|---|
| 0 | Thiếu PSU / SWT / AMP / SOC trên bàn | `'thiếu thiết bị'` (guard tự nêu tên thiết bị thiếu) |
| 1 | Net PSU(+) không trùng net cọc nào của K | `'PSU(+) → khóa K'` |
| 2 | Không cọc nào của K trùng net cọc nào của AMP | `'khóa K → ampe kế'` |
| 3 | Không cọc nào của AMP trùng net cọc nào của SOC | `'ampe kế → bóng đèn'` |
| 4 | Không cọc nào của SOC trùng net PSU(−) | `'bóng đèn → PSU(−)'` |
| 5 | Còn lại (mọi đoạn trên đều thông mà vòng vẫn hở) | `'kiểm tra lại các đầu dây'` |

- **Không phân biệt chiều cắm:** mỗi đoạn chấp nhận EITHER terminal (VD đoạn 2 đúng khi
  SWT-b nối AMP-com HOẶC SWT-b nối AMP-10a; đoạn 3 đúng khi AMP nối SOC-a HOẶC SOC-b).
  Chiều cực tính của ampe kế không chấm ở bước 2 (xem câu hỏi mở Q1, §13) — solver
  tính dòng bằng |ΔV| nên số đo không đổi theo chiều cắm.
- **Một đoạn tại một thời điểm:** hàm trả về đoạn đầu tiên thiếu; học sinh sửa xong đoạn
  đó thì lần chấm sau mới hiện đoạn tiếp theo (đúng nguyên tắc "một hành động tiếp theo
  tại một thời điểm" của mạng hướng dẫn thiết bị).
- **Không dùng `missingBackboneSegment` cho WF-05:** các nhãn của nó ('PSU(+) → biến trở',
  'biến trở → điện trở mẫu', …) sai hoàn toàn với mạch WF-05; guard WF-05 đọc
  `lampLoopMissingSegment` từ `wiredCircuit` đã reconcile.

### 4.3 Thứ tự kiểm tra tổng thể trong guard (áp cho cả b.2/b.3/b.4 — chi tiết ở §7–§8)

Thiếu thiết bị → đoản mạch → nối tắt qua K → trạng thái K → thang đo/mắc đồng hồ →
thiếu dây (theo §4.2) → PSU tắt → số đo U/I. Đoản mạch phải đứng trước bypass vì khi
đoản mạch thì `posNet == negNet` làm mọi predicate vòng đều suy biến (xem §3.3).

## 5. Câu (d) — `meterEdges` trong `steps` (:1212): vôn kế song song có tạo đường tắt BFS không

### 5.1 Đáp án: không tạo đường tắt cho BFS backbone — nhưng PHẢI loại khỏi predicate vòng đèn

- **BFS backbone (`existsBackbonePath` :1203–1236): không.** `steps` gồm RHE (đặt cờ
  `rhe`), RES (đặt cờ `res`) và `meterEdges` (cả hai cờ đều `false`). BFS chỉ trả true
  khi tới `goal` với `usedRhe && usedRes` — một cạnh đồng hồ không đặt cờ nào nên
  không thể thay thế RHE hay RES; nó chỉ rút ngắn đường giữa hai net đã nối qua các
  linh kiện bắt buộc. Vôn kế bắc qua bóng không làm BFS "tới đích" mà không qua RHE/RES.
  **Kết luận: giữ `meterEdges` trong `steps`, không đổi :1209–1213.**
- **Predicate vòng đèn (§2.1): CÓ tạo đường tắt giả — nên loại ra.** Nếu đưa `meterEdges`
  vào `loopEdges`, vôn kế 10 MΩ bắc qua bóng sẽ tự nó nối 2 net đầu bóng → `connectedVia`
  trả true ngay cả khi không có dây nào qua K và bóng: vòng "kín" giả, bóng tối (dòng qua
  10 MΩ ở 12 V chỉ ≈ 1,2 µA). Vì vậy `loopEdges` CHỈ gồm cạnh nối tiếp trở thấp
  (AMP + SOC + RHE/RES nếu có) — **không gồm meterEdges**. Đây là điểm khác biệt có chủ
  ý giữa predicate vòng đèn và `steps` của backbone, phải ghi rõ trong comment code để
  vòng sau không "sửa cho đồng nhất" mà làm hỏng.
- **Bridge test đã tự bảo vệ mình:** đồ thị luật 2 của `classifyEdgeTopology` (:1470–1500)
  LOẠI cạnh đồng hồ khác (`if (meterOwners.has(e.owner)) return false`) — chính vì vôn
  kế 10 MΩ bắc qua bóng không được tính là đường dẫn làm mất tính nối tiếp của bóng.
  V42 không sửa luật này; thiết kế chỉ ghi nhận nó đã đúng và dựa vào nó ở §7.
- **Dòng rò qua vôn kế là không đáng kể, đã tính trong solver:** vôn kế là một
  `resistorEdge` 10 MΩ trong phân tích nút (§3) nên U/I solver tính ĐÃ gồm dòng rò
  (≈ 1,2 µA ở 12 V — dưới 2 chữ số thập phân hiển thị). Không cần xử lý riêng; chỉ ghi
  nhận trong doc V42 để vòng sau không coi đó là lỗi số.
- **Ampe kế nối tiếp là một phần của R_total:** R_total = R_bóng + R_A = 12 + 0,01 =
  12,01 Ω (R_bóng lấy từ `bulbResistanceOhms` của instance, mặc định 12 Ω — giả định
  #1). I kỳ vọng = U / 12,01 ≈ 0,999 A ở 12 V (không phải đúng 1,000 A) — xem §8.3.
  Sai số 0,08% nằm dưới mọi dung sai chấm, nhưng công thức kỳ vọng phải ghi đủ R_A để
  guard không tự mâu thuẫn với solver.
- **Đoản mạch qua đồng hồ đã có sẵn:** AMP-0001 bắc trực tiếp qua PSU+/PSU− đã bị
  `isShortCircuit` bắt (:1271–1283). V42 không thêm luật đoản mạch mới; chỉ thêm nhánh
  guard b.4 đọc cờ có sẵn đó (s4e, xem §8).

## 6. Công thức b.1–b.4 viết lại (chiều suy luận đúng)

Quy ước sẵn có trong khối WF-05: `\text{}` viết không dấu (VD "Mac noi tiep", "K dong").
Giữ quy ước này — các công thức dưới đây đều không dấu trong `\text{}`.

| Bước | Hiện tại (:dòng) | Vấn đề | Viết lại |
|---|---|---|---|
| b.1 | :508 `$I_{\text{ho mach}} = 0\text{ A}$` | Lỗi chính tả "ho mach" | `$I_{\text{mach ho}} = 0\text{ A}$` ("mạch hở" — đúng thuật ngữ; K mở thì vòng hở nên I = 0 theo định nghĩa, không phụ thuộc cách nối dây) |
| b.2 | :532 `$R_A \approx 0\,\Omega \implies \text{Mac noi tiep}$` | Chiều suy luận sai: R_A ≈ 0 không "suy ra" mắc nối tiếp — nó là lý do PHẢI mắc nối tiếp (mắc song song sẽ đoản mạch nguồn) | `$R_A \approx 0\,\Omega \implies \text{Khong duoc mac song song}$` |
| b.3 | :552 `$R_V \to \infty \implies \text{Mac song song}$` | Cùng lỗi chiều, chiều ngược: R_V → ∞ là lý do PHẢI mắc song song (mắc nối tiếp sẽ chặn dòng) | `$R_V \to \infty \implies \text{Khong duoc mac noi tiep}$` |
| b.4 | :569 `$K\ \text{dong} \implies \text{mach kin}$` | Sai chiều: K đóng là điều kiện CẦN, không đủ (thiếu dây thì mạch vẫn hở). Chiều đúng là chiều đảo | `$K\ \text{mo} \implies \text{mach ho}$` (K mở ⟹ mạch hở — đúng với mọi cách nối dây; đây đúng là điều guard s4b kiểm đầu tiên) |

- Ghi chú cho người triển khai: chỉ sửa chuỗi `mathFormulaLatex`, không sửa `scientificConceptVi`
  (khái niệm b.2 "dòng qua các phần tử nối tiếp là như nhau" và b.3 "vôn kế điện trở rất lớn"
  đã đúng — chỉ công thức viết sai chiều). Công thức b.4 mới KHÔNG khẳng định "K đóng thì
  mạch kín" ở đâu nữa (kể cả hint s4b — xem §8.2).

## 7. Guard b.2 / b.3 viết lại

Cả hai guard đọc trạng thái đã reconcile (`meterWiring` trên instance đồng hồ,
`multimeterMode`, `multimeterValue`) theo mẫu WF-12 — không tự tính lại topology,
không dùng luật khoảng cách/proximity nào.

### 7.1 b.2 — Ampe kế nối tiếp với bóng đèn (guard :539–542 → viết lại)

Thứ tự kiểm (fail nhánh nào thì dừng ở nhánh đó, đúng nguyên tắc một hành động tiếp theo):

1. **Hiện diện** (giữ s2a): thiếu AMP hoặc SOC → fail `guard.wf05.s2a`
   "Cần có ampe kế và bóng đèn trên bàn".
2. **Thang đo** (MỚI, s2c): `amp.instanceState.multimeterMode` phải là `'A'` hoặc
   `'DCA'` (mặc định của AMP-0001 đã là DCA theo `activePairOf` — nhưng học sinh đổi
   thang được, phải kiểm). Sai thang → fail `guard.wf05.s2c`
   "Ampe kế chưa ở thang đo dòng điện (A)", hint "Bấm nút chọn thang A trên ampe kế".
3. **Topology nối tiếp** (MỚI, s2d): `amp.instanceState.meterWiring?.topology` phải là
   `'series'`. Khác → fail `guard.wf05.s2d` với `reasonParams.p0 = meterTopologyVi(topology)`
   (helper có sẵn `ExperimentWorkflows.ts:16`: 'song song' / 'nối tiếp' /
   'mắc sai (2 đầu dây chung một nút)' / 'chưa nối dây'), hint
   "Nối ampe kế nối tiếp vào mạch: COM → một đầu mạch, 10A → đầu còn lại"
   (theo mẫu hint WF-12 s1).
   - *Vì sao kiểm này đúng cả khi K mở:* bridge test luật 3 (§5) — bỏ cạnh AMP thì đầu
     sau K mất liên thông nên AMP vẫn phân loại `series` khi nối đúng, dù K đang mở.
     Guard b.2 vì vậy không phụ thuộc trạng thái K (đúng: b.2 chấm CÁCH MẮC, không chấm
     mạch kín).
   - *Thiếu dây 1 đầu* → topology `'incomplete'` → fail s2d với p0 "chưa nối dây".
   - *2 đầu chung một nút* → `'invalid'` → fail s2d với p0 "mắc sai (2 đầu dây chung một nút)".
4. **Pass** (s2b viết lại): "Ampe kế đã mắc nối tiếp trong mạch (thang A) — chưa kiểm tra
   số đo dòng điện" (số đo chấm ở b.4; b.2 chỉ chấm cách mắc + thang).

### 7.2 b.3 — Vôn kế song song với hai đầu bóng đèn (guard :557–559 → viết lại)

1. **Hiện diện** (giữ s3a): thiếu VOL → fail `guard.wf05.s3a` "Chưa đưa vôn kế vào mạch".
2. **Thang đo** (MỚI, s3c): `vol.instanceState.multimeterMode` phải là `'V'` hoặc
   `'DCV'`. Sai thang → fail `guard.wf05.s3c` "Vôn kế chưa ở thang đo điện áp (V)",
   hint "Bấm nút chọn thang V trên vôn kế" (mẫu WF-12 s2b).
3. **Topology song song** (MỚI, s3d): `vol.instanceState.meterWiring?.topology` phải là
   `'parallel'`. Khác → fail `guard.wf05.s3d` với p0 = `meterTopologyVi(topology)`,
   hint "Nối 2 dây vôn kế qua 2 đầu bóng đèn (COM một đầu, V đầu còn lại)"
   (mẫu WF-12 s2g).
4. **Song song qua đúng bóng đèn** (MỚI, s3e — mẫu WF-12 s2h):
   `volWiring.parallelAcrossInstanceId` phải bằng `soc.instanceId`. Khác →
   fail `guard.wf05.s3e`: nếu qua PSU thì "Vôn kế đang đo điện áp nguồn — bước này cần
   đo điện áp trên bóng đèn"; nếu qua linh kiện khác thì "Vôn kế đang đo qua linh kiện
   khác — bước này cần đo điện áp trên bóng đèn"; hint "Chuyển 2 dây vôn kế sang 2 đầu
   bóng đèn".
   - *Vì sao kiểm này đúng cả khi K mở:* luật 1 của bridge test phân loại VOL là
     `parallel` khi 2 đầu trùng net với SOC — không phụ thuộc K (xem §3.1).
5. **Pass** (s3b viết lại): "Vôn kế đã mắc song song qua bóng đèn (thang V) — chưa kiểm tra
   số đo hiệu điện thế" (số đo chấm ở b.4).

### 7.3 Lưu ý chung cho b.2/b.3

- `meterWiring` có thể `undefined` (solver chưa chạy / PSU chưa có trên bàn): guard
  coi như `'incomplete'` (fail với lý do topology, không crash) — dùng `?.` theo mẫu WF-12.
- Không kiểm chiều cực tính của ampe kế (COM/10A đảo nhau): solver tính dòng bằng |ΔV|
  nên số đo không đổi; xem câu hỏi mở Q1 (§13).
- Không kiểm khoảng cách/vị trí đặt thiết bị trên bàn (tiền lệ WF-12 đã bỏ luật
  proximity — vị trí gần không còn nghĩa khi đã nối dây thật).

## 8. Guard b.4 viết lại (đóng khóa K và ghi nhận giá trị đo)

### 8.1 Cây quyết định (thứ tự cố định — fail nhánh nào dừng ở đó)

| # | Kiểm tra | Fail → key | Lý do / hint |
|---|---|---|---|
| 1 | Đủ PSU + SWT + AMP + SOC trên bàn | SWT thiếu → **s4a** (giữ); PSU/AMP/SOC thiếu → **s4d** (MỚI) "Thiếu <tên thiết bị> trên bàn", hint "Đặt đủ nguồn, khóa K, ampe kế, vôn kế, bóng đèn lên bàn" | s4a giữ nguyên câu "Chưa có công tắc trên bàn" |
| 2 | `wired.isShortCircuit` | **s4e** (MỚI) "Đoản mạch: <lý do solver>" (đọc `wired.reasonVi`), hint "Tháo dây / ampe kế đang nối tắt hai cọc nguồn" | Đứng trước bypass vì khi đoản mạch thì `posNet == negNet` làm mọi predicate vòng suy biến (§3.3) |
| 3 | `wired.lampLoopSwitchBypassed` | **s4f** (MỚI) "Mạch kín nhưng khóa K không nằm trong mạch — kiểm tra lại cách mắc dây qua khóa K", hint "Nối dây qua khóa K: PSU(+) → khóa K → ampe kế → bóng đèn → PSU(−)" | Đứng trước K-mở: đèn đang sáng mà báo "K đang mở" sẽ sai sự thật (§3.3) |
| 4 | `sw.instanceState.isClosed !== true` | **s4b** (giữ key, sửa hint) "Khóa K đang mở — mạch chưa kín", hint MỚI "Bấm đóng khóa K" (bỏ vế "để mạch kín và bóng đèn sáng" — đóng K chưa đủ để đèn sáng, xem doc V35 §5) | |
| 5 | AMP: thang A/DCA + topology `series` | **s4k** (MỚI) "Ampe kế chưa đo đúng: <nguyên nhân>" (`p0` = "chưa ở thang A" / `meterTopologyVi(topology)`), hint theo nguyên nhân | Tái kiểm điều kiện b.2 vì học sinh có thể nhảy thẳng tới bước 4 (tiền lệ WF-12 s2 tự kiểm đầy đủ) |
| 6 | VOL: thang V/DCV + topology `parallel` + `parallelAcrossInstanceId === soc.instanceId` | **s4l** (MỚI) "Vôn kế chưa đo đúng: <nguyên nhân>" (`p0` tương tự), hint theo nguyên nhân | Tái kiểm điều kiện b.3, cùng lý do |
| 7 | `wired.lampLoopClosed !== true` | **s4g** (MỚI) "Chưa mắc đủ dây: <đoạn>" (`p0 = wired.lampLoopMissingSegment`, xem §4.2), hint "Nối dây đoạn <đoạn>" | Chỉ tới được đây khi K đã đóng và đồng hồ đã mắc đúng — đoạn thiếu lúc này là dây vòng đèn thật sự thiếu |
| 8 | PSU chưa bật (`psu.instanceState.isPoweredOn !== true`) | **s4h** (MỚI) "Nguồn PSU đang tắt — chưa có điện áp để đo", hint "Bấm vào nguồn để chọn nấc điện áp (3/6/9/12 V)" | PSU mặc định tắt khi đặt lên bàn (`App.tsx:1274`); đứng sau kiểm dây vì PSU tắt làm mọi số đo về 0 và sẽ che lỗi dây |
| 9 | I ampe kế khớp I tính từ mạch | **s4i** (MỚI) — xem §8.3 | |
| 10 | U vôn kế khớp U bóng tính từ mạch | **s4j** (MỚI) — xem §8.3 | |
| 11 | Pass | **s4c** (viết lại) — xem §8.4 | |

### 8.2 Những gì s4c cũ sai và phải bỏ

- s4c cũ pass khi chỉ K đóng ("Khóa K đã đóng — U/I chưa đo ở bước này") — đúng ở bước 1
  (V35) nhưng sai ở bước 2: không bóng, không dây, PSU tắt vẫn pass. s4c mới chỉ pass
  khi toàn bộ cây trên đã qua.
- `lamp` tìm ở :577 rồi không dùng — V42 DÙNG nó: mọi nhánh cần SOC (bước 1, bước 6,
  bước 9–10) đều đọc `lamp.instanceId` / `branches[lamp.instanceId]`. Không còn biến
  tìm rồi bỏ.
- Comment :573–575 (ghi U/I để bước 2) sửa trong cùng vòng V42 thành câu phản ánh
  trạng thái mới (VD "U/I nay chấm ở bước 2 — xem thiết kế này"), và sửa số vòng cũ
  trong comment đó theo số vòng hiện hành. (Chi tiết câu chữ do người triển khai chốt;
  yêu cầu duy nhất: không để lại câu "U/I chưa đo ở bước này" trong guard b.4.)

### 8.3 Số U/I kỳ vọng và dung sai (không hardcode 12 V / 1,0 A)

Mọi số đọc từ trạng thái đã reconcile (`psu.instanceState.wiredCircuit`,
`amp/vol.instanceState.meterWiring`, `multimeterValue` trên từng đồng hồ,
`branches[soc.instanceId]`):

- U nguồn: `U = wired.supplyVoltageV` (nấc học sinh đã chọn: 3/6/9/12 V — chấp nhận
  mọi nấc, không bắt buộc 12 V; xem câu hỏi mở Q2 §13).
- R bóng: `R_bóng = soc.instanceState.bulbResistanceOhms ?? 12` (Ω — mặc định 12 là
  giả định #1, cần lab xác nhận; guard đọc đúng giá trị solver đã dùng nên không tự
  mâu thuẫn với solver).
- R toàn mạch: `R_total = R_bóng + R_A`, `R_A = 0,01 Ω` (`AMMETER_INTERNAL_RESISTANCE_OHMS` :847).
- I kỳ vọng: `I* = U / R_total`. U_bóng kỳ vọng: `U_bóng* = I* × R_bóng`.
  (Tương đương đọc trực tiếp `branches[soc].currentA` / `branches[soc].voltageV` — người
  triển khai chọn một trong hai nguồn, nhưng phải ghi rõ trong doc V42 là đã chọn nguồn
  nào; khuyến nghị: so sánh số đồng hồ với số nhánh solver tính, theo mẫu WF-12 s2e.)
- Kiểm 9 (s4i): `|multimeterValue_AMP − I*| ≤ 0,05 A` (ngưỡng theo mẫu WF-12 s3: 5% —
  lấy max(0,05 A, 5% × I*) để nấc 3 V (I* ≈ 0,25 A) không bị siết quá chặt; số hiển thị
  làm tròn 2 chữ số thập phân).
- Kiểm 10 (s4j): `|multimeterValue_VOL − U_bóng*| ≤ 0,1 V` (theo mẫu WF-12 s2e).
- Kiểm đèn sáng: `branches[soc].isLit === true` (U_bóng ≥ 2,5 V). Gộp vào s4c (không
  cần key riêng): mọi nấc PSU 3/6/9/12 V đều cho U_bóng ≥ 2,99 V nên đèn sáng ở mọi nấc
  (nấc 3 V: I* ≈ 0,25 A, U_bóng ≈ 2,997 V — biên mỏng 0,5 V trên ngưỡng, ghi nhận để
  test khóa cover cả nấc 3 V).
- **Không hardcode lại 6,0 V / 0,50 A đã xóa ở V35:** hai số đó trùng khớp tình cờ với
  nấc 6 V (I = 0,50 A) nhưng đã bị xóa vì khẳng định không qua đo; V42 chỉ so sánh số
  đo với số solver tính từ trạng thái thật, không khẳng định số tuyệt đối nào trong code.

### 8.4 Pass s4c (viết lại)

`"Mạch kín: khóa K đã đóng, U = <U> V, I = <I> A, U_đèn = <U_bóng> V — bóng sáng"`
(với số lấy từ trạng thái đã reconcile, định dạng theo mẫu WF-12 s1c dùng
`formatViNumberTrimmed`; `reasonKey: 'guard.wf05.s4c'`, `reasonParams` mang 3 số).
Instruction b.4 sửa theo: "Đóng khóa K, bật nguồn PSU (chọn nấc điện áp), quan sát bóng
đèn phát sáng và đọc các chỉ số trên ampe kế và vôn kế." (thêm vế bật nguồn — vì PSU
mặc định tắt; xem §1.3). Hint s4b sửa như bảng §8.1 (bỏ vế "để mạch kín và bóng đèn sáng").

### 8.5 b.1 giữ nguyên (chỉ sửa công thức)

Guard b.1 (:517–522) giữ nguyên (đã đúng ở V35) — chỉ sửa công thức :508 theo §6.
`requiredArchetypes` b.1–b.4 giữ nguyên như V35 §1.7 (đã hết chuỗi chết).

## 9. Thay đổi solver chi tiết (người triển khai làm theo)

**File duy nhất:** `src/three-runtime/AssemblySystem.ts` (cộng `src/domain/types.ts` chỉ
để thêm map asset — xem §9.1). Không sửa `ExperimentWorkflows.ts` ngoài guard WF-05
(xem §10); không sửa WF-12/13; không sửa `existsBackbonePath`, `missingBackboneSegment`,
`isShortCircuit`, `classifyEdgeTopology`, `stampWiredCircuitReadings` ngoài việc thêm
trường (xem §9.4).

### 9.1 Terminal + map archetype (điều kiện tiên quyết, làm trước)

1. Thêm mục `'switch-spst'` vào `CIRCUIT_TERMINALS_BY_ARCHETYPE` (:802):
   `a: [-0.025, 0.024, 0]`, `b: [0.025, 0.024, 0]`, `polarity: null`,
   nhãn 'Cọc A khóa K' / 'Cọc B khóa K'. (Căn cứ builder §1.3.)
2. Thêm `'OL3D-EQP-SWT-0001': 'switch-spst'` vào `WIRED_ARCHETYPE_BY_ASSET_ID` (:835).
3. Gắn `userData.terminalId` lên 2 cọc (và hitbox vô hình) trong builder
   `ProceduralLabModels.ts:5885–5931`, theo mẫu điện trở :8119–8139 (xem §3.2) — nếu
   thiếu bước này thì wire UI không liệt kê được cọc K dù bảng solver đã có.
4. Không sửa `getTerminalWorldPosition` (:863) — đọc bảng là đủ.

### 9.2 Trong `solveWiredCircuit` (:968) — thứ tự tính toán bắt buộc

1. **Sau vòng validate dây §1, cùng chỗ gộp 0 Ω của Vòng 13:** tìm `swt` (archetype
   `switch-spst`, trên bàn), đọc `swtClosed`. Tính `loopClosedWithoutSwitch` và
   `missingLampLoopSegment()` TRƯỚC union của K (dùng net chỉ từ dây nối).
2. **Union có điều kiện của K** (xem §3.1): chỉ khi `swt && swtClosed`.
3. **Tính `lampLoopClosed`** sau union (xem §2.1). `lampLoopSwitchBypassed =
   loopClosedWithoutSwitch`.
4. **Không đổi thứ tự còn lại:** backbone (§2), phân tích nút (§3), bridge test (§4),
   short-circuit, các return sớm — tất cả chạy như cũ trên net đã gộp K (đúng vật lý).
5. **Thêm 3 trường vào `WiredCircuitState`** (:920) + mặc định vào `WIRED_EMPTY` (:954)
   + stamp vào PSU ở `stampWiredCircuitReadings` (:1764, cùng chỗ :1803–1816).

### 9.3 `missingLampLoopSegment()` — đặc tả (xem bảng §4.2)

- Hàm thuần trong solver, nhận các ref đã có (`psuPos`, `psuNeg`, `swtA`, `swtB`,
  AMP/VOL refs qua `activePairOf`, SOC refs `a`/`b`) và `netOf`; trả về đúng một nhãn
  theo thứ tự §4.2; trả `''` khi vòng kín. Tính TRƯỚC union của K.
- Không tái dùng `missingBackboneSegment` (:1240) — nhãn của nó sai mạch WF-05.

### 9.4 Không đổi (ghi rõ để người triển khai khỏi "sửa giúp")

- `existsBackbonePath` (:1203), cổng :1204, `steps` (:1209–1213), `missingBackboneSegment`
  (:1240), `isShortCircuit` (:1262), `classifyEdgeTopology` (:1451), `currentA` /
  `voltageAtResistorV` (vẫn WF-12/13-only), `lampVoltageV`/`lampConnected` (đèn OLP).
- Không thêm dependency, không thêm file solver mới. Chunk hiện 1.002.290 B (95,6% trần
  1.048.576 B; ngưỡng báo động 1.030.000 B) — V42 chỉ thêm logic đã có sẵn khuôn, ước
  tính +1–2 KB, phải đo lại ở kiểm chứng vòng.

## 10. Thay đổi workflow + i18n

### 10.1 `src/experiments/ExperimentWorkflows.ts` — khối WF-05 (:489–583)

| Thay đổi | Vị trí |
|---|---|
| Công thức b.1–b.4 | :508, :532, :552, :569 (xem §6) |
| Guard b.2 viết lại | :539–542 → thang đo (s2c) + topology (s2d) + pass s2b mới (§7.1) |
| Guard b.3 viết lại | :557–559 → thang đo (s3c) + topology (s3d) + across đúng bóng (s3e) + pass s3b mới (§7.2) |
| Guard b.4 viết lại | :576–582 → cây 11 bước §8.1 (key s4a–s4l, s4b/s4c giữ key đổi nội dung) |
| Comment :573–575 | Sửa câu "U/I để bước 2" thành câu phản ánh trạng thái mới + đúng số vòng hiện hành |
| Instruction b.4 | Thêm "bật nguồn PSU (chọn nấc điện áp)" (xem §8.4) |
| Hint s4b | Bỏ vế "để mạch kín và bóng đèn sáng" → "Bấm đóng khóa K" |
| Guard b.1 | Giữ nguyên (chỉ sửa công thức :508) |

### 10.2 i18n — key mới trong `guard.wf05` (`src/i18n/vi.ts:383–395`, `src/i18n/en.ts:377–389`)

- Mới: `s2c`, `s2d`, `s3c`, `s3d`, `s3e`, `s4d`, `s4e`, `s4f`, `s4g`, `s4h`, `s4i`,
  `s4j`, `s4k`, `s4l` (14 key) — vi + en đồng bộ, nội dung đúng câu reason đã chốt ở
  §7–§8 (kèm `reasonParams.p0` cho đoạn thiếu / tên thiết bị / nguyên nhân đồng hồ).
- Sửa: `s2b`, `s3b` (pass mới), `s4b` (hint), `s4c` (pass mới, có số U/I qua params).
- Giữ nguyên: `s1a–s1d`, `s2a`, `s3a`, `s4a` (câu chữ đã chốt ở V35).
- Cập nhật khóa đếm trong `scripts/verify-i18n.ts` theo số key guard mới (tiền lệ V35:
  193 → 195; V42 cộng thêm 14 key mới — số cuối do người triển khai đếm thật rồi cập
  nhật khóa, không đoán trước).

## 11. Kế hoạch test khóa (script mới `scripts/verify-vong42-wf05-step2.ts`)

Theo mẫu script V35 (fixture instances + wires gọi thẳng `solveWiredCircuit`, rồi gọi
guard WF-05 trực tiếp) + hồi quy sub-run (exit 0 + FAILED == 0, theo quy ước Phiên 08).

### 11.1 Solver (fixture trực tiếp, không qua UI)

| # | Fixture | Assert |
|---|---|---|
| S1 | Terminal công tắc tồn tại | `CIRCUIT_TERMINALS_BY_ARCHETYPE['switch-spst']` có `a`/`b` đúng offset (±0,025, 0,024); `WIRED_ARCHETYPE_BY_ASSET_ID['OL3D-EQP-SWT-0001'] === 'switch-spst'` |
| S1b | Cọc K xuất hiện trong wire UI | Builder công tắc gắn `userData.terminalId = 'a'` / `'b'` (+ hitbox) lên 2 cọc — assert theo nguồn (mẫu điện trở :8119–8139) và/hoặc `collectInstanceTerminals` trên group công tắc trả về 2 terminal `a`/`b` |
| S2 | Vòng đủ dây, K đóng, PSU 12 V | `lampLoopClosed === true`, `lampLoopSwitchBypassed === false`, `branches[SOC].voltageV ≈ 11,99 V`, `currentA ≈ 0,999 A`, `isLit === true` |
| S3 | Như S2 nhưng K mở | `lampLoopClosed === false`, U_bóng = 0, I = 0, `isLit === false`; `meters[AMP].topology === 'series'`, `meters[VOL].topology === 'parallel'` (topology không phụ thuộc K) |
| S4 | Nối tắt qua K (dây PSU+ → AMP, K mở) | `lampLoopSwitchBypassed === true`, `lampLoopClosed === true` (vòng kín nhưng không qua K) |
| S5 | Thiếu từng dây vòng (4 đoạn §4.2) | `lampLoopMissingSegment` trả đúng nhãn từng đoạn, theo đúng thứ tự |
| S6 | VOL bắc qua bóng, K mở, còn lại đủ dây | `lampLoopClosed === false` (VOL 10 MΩ không đóng mạch giả); `meters[VOL].topology === 'parallel'`, `parallelAcrossInstanceId === SOC` |
| S7 | AMP bắc trực tiếp qua PSU | `isShortCircuit === true` (luật có sẵn, hồi quy) |
| S8 | Nấc PSU 3/6/9/12 V (K đóng, đủ dây) | `branches[SOC]` khớp U/I tính từ U nấc (đặc biệt nấc 3 V: U_bóng ≈ 2,997 V, `isLit === true`) |
| S9 | Hồi quy WF-12/13 | `existsBackbonePath` + `missingBackboneSegment` + `currentA`/`voltageAtResistorV` không đổi khi không có công tắc trên bàn (scene WF-12 chuẩn vẫn cho số cũ) |

### 11.2 Guard b.2 / b.3 / b.4 (gọi guard trực tiếp trên fixture đã reconcile)

| # | Fixture | Assert |
|---|---|---|
| G1 | b.2: AMP sai thang (V) | Fail s2c |
| G2 | b.2: AMP song song qua bóng | Fail s2d (p0 "mắc song song") |
| G3 | b.2: AMP thiếu 1 dây | Fail s2d (p0 "chưa nối dây") |
| G4 | b.2: AMP nối tiếp đúng (K mở vẫn pass) | Pass s2b |
| G5 | b.3: VOL sai thang (A) | Fail s3c |
| G6 | b.3: VOL nối tiếp | Fail s3d |
| G7 | b.3: VOL song song qua PSU | Fail s3e (p0 "đo điện áp nguồn") |
| G8 | b.3: VOL song song qua bóng (K mở vẫn pass) | Pass s3b |
| G9 | b.4: thiếu từng thiết bị | Fail s4a (thiếu SWT) / s4d (thiếu PSU/AMP/SOC) |
| G10 | b.4: đoản mạch (AMP qua PSU) | Fail s4e |
| G11 | b.4: nối tắt qua K, K mở, đèn sáng | Fail s4f (không phải s4b) |
| G12 | b.4: K mở, dây đủ | Fail s4b (hint mới, không còn vế "bóng đèn sáng") |
| G13 | b.4: K đóng, AMP sai thang/mắc | Fail s4k |
| G14 | b.4: K đóng, VOL sai thang/mắc | Fail s4l |
| G15 | b.4: K đóng, thiếu từng đoạn dây | Fail s4g với đúng nhãn đoạn (§4.2) |
| G16 | b.4: K đóng, đủ dây, PSU tắt | Fail s4h |
| G17 | b.4: K đóng, đủ dây, PSU bật, I lệch (giả lập `multimeterValue` sai) | Fail s4i |
| G18 | b.4: K đóng, đủ dây, PSU bật, U lệch | Fail s4j |
| G19 | b.4: đúng hết, nấc 12 V | Pass s4c, reason chứa U/I/U_đèn đúng số solver |
| G20 | b.4: đúng hết, nấc 3 V | Pass s4c (biên mỏng 2,997 V vẫn sáng) |

### 11.3 Hồi quy + kiểm chứng vòng

- Sub-run: script V35 (93/0), script V43 (85/0), `verify-i18n` (260/0/1 + key mới),
  script WF-12/WF-13 liên quan (guard WF-12/WF-13 không đổi hành vi).
- tsc exit 0, build exit 0, chunk < 1.048.576 B (báo động nếu > 1.030.000 B),
  battery toàn bộ script exit 0, i18n 260/0/1 (cập nhật khóa đếm key).
- Doc vòng mới `docs/implementation/INTL_VONG42_WF05_STEP2.md` (theo quy tắc vòng từ V32)
  + kiểm trigger cuối vòng + GOAL.md ghi "Vòng 1–41 + V43 + V44 + V45 + V42" theo đúng
  thứ tự triển khai thực tế lúc chốt (không viết trơn nếu V42 chưa phải vòng cuối).

## 12. Phạm vi V42 triển khai từ thiết kế này

**Làm (đóng băng theo thiết kế này):** §9 (terminal K + map archetype + predicate vòng
đèn + 3 trường mới + stamp), §10 (công thức b.1–b.4, guard b.2/b.3/b.4, comment :575,
instruction b.4, hint s4b, i18n 14 key mới + sửa 4 key), §11 (script verify mới +
hồi quy). Doc vòng mới + kiểm trigger + GOAL.md.

**Không làm:** WF-15, rubric C-20, KT-04+KT-05, N-5b, cử chỉ kệ, tài liệu giáo viên
(để vòng S-9/S-10 — nội dung b.4 trong guide viết một lần ở đó, không sửa guide lẻ
trong V42); không đổi guard WF-12/13; không đổi hình học model 3D công tắc (chỉ thêm
`userData.terminalId` + hitbox cho 2 cọc — xem §3.2); không thêm asset;
không đổi `existsBackbonePath` / `missingBackboneSegment` / `isShortCircuit` /
`classifyEdgeTopology`; không đổi cách tính pH/solver hóa học; không chạm PHM (V44),
toast xoay (V45).

**Checklist kiểm chứng vòng (người triển khai + parent kiểm chứng độc lập):**
script V42 mới + chạy lại script V35 93/0 + script V43 85/0 + tsc 0 + build 0 +
chunk < 1.048.576 B (báo động > 1.030.000 B) + battery toàn bộ script exit 0 +
i18n 260/0/1. Phương án dự phòng: nếu predicate vòng đèn không dựng được trên máy
móc net/cạnh hiện có (VD union của K làm lệch backbone WF-12 trong fixture hồi quy
S9) thì dừng, báo parent, không mở rộng phạm vi sang WF-12/13 hay rubric.

## 13. Câu hỏi còn mở (để Phiên 14 phán — không tự quyết trong thiết kế này)

- **Q1 — Chiều cực tính ampe kế:** guard b.2 có nên fail khi học sinh cắm ngược COM/10A
  không? Solver tính dòng bằng |ΔV| nên số đo không đổi theo chiều cắm; thiết kế này
  chọn KHÔNG chấm chiều cực (chỉ chấm nối tiếp + thang + số). Nếu chương trình KHTN 8
  yêu cầu chấm cực tính thì cần thêm kiểm tra dấu của ΔV (solver hiện không xuất dấu)
  — quyết ở Phiên 14 (cần ý kiến chuyên môn, không phải lỗi kỹ thuật).
- **Q2 — Nấc điện áp PSU:** guard b.4 chấp nhận mọi nấc 3/6/9/12 V và tính kỳ vọng từ
  U thật (thiết kế này chọn vậy). Nếu giáo án KHTN 8 Bài 22 quy định một nấc cố định
  thì cần khóa nấc đó trong guard — chờ xác nhận giáo viên (INT-11).
- **Q3 — Nối tắt qua K có nên fail cứng không:** thiết kế này chọn fail s4f (K phải
  điều khiển được mạch). Nếu hội đồng muốn chỉ cảnh báo (pass kèm lưu ý) thì đổi s4f
  thành cảnh báo không chặn điểm — quyết ở Phiên 14 (ảnh hưởng rubric C-20).
- **Q4 — Thứ tự đoạn thiếu:** §4.2 theo đúng thứ tự instruction (PSU → K → AMP → SOC).
  Nếu giáo án dạy thứ tự mắc khác thì đổi thứ tự nhãn theo giáo án — chờ xác nhận giáo
  viên (INT-11).
- **Q5 — Thang Ω của đồng hồ:** b.2/b.3 fail khi đồng hồ không ở thang A/V. Đường đọc
  điện trở ở thang Ω khi PSU tắt (`App.tsx:2338–2372`) không thuộc WF-05 bước 2 — không
  chấm ở đây; nếu học sinh để thang Ω thì fail s2c/s3c với hint chọn lại thang.

## 14. Địa chỉ đã đọc (đối chiếu — không sao chép từ doc vòng trước)

| File | Địa chỉ đã đọc thật |
|---|---|
| `src/three-runtime/AssemblySystem.ts` | Terminal :802–860; hằng R_A :847, R_V :849, ngưỡng đèn :766, dây tối đa :765; `WiredMeterReading` :897, `WiredBranchReading` :909; `WiredCircuitState` :920–952; `solveWiredCircuit` :968; `getTerminalWorldPosition` :863; `activePairOf` :1080; validate đầu dây :1031; `connectedVia` :1134; `meterEdges` :1181; `socketEdges` :1195; `existsBackbonePath` :1203–1236; cổng :1204; `steps` :1209–1213; `missingBackboneSegment` :1240–1259; `isShortCircuit` :1262–1283; phân tích nút :1290–1380; `isCircuitClosed` :1384; `currentA` :1385–1396; `connEdges` :1404–1410; `classifyEdgeTopology` :1451; `meterReadings` :1512; `branchReadings` :1585; return sớm :1666–1760; `stampWiredCircuitReadings` :1764–1820 |
| `src/experiments/ExperimentWorkflows.ts` | WF-05 :489–583 (công thức :508/:532/:552/:569; guard :517–522/:539–542/:557–559/:576–582; comment :573–575); WF-12 mẫu guard đọc reconcile :1199–1327 (s1 :1229–1237; s2 :1262–1283, so U ±0,1 V :1282; s3 dung sai 5% :1320); helper `meterTopologyVi` :16 |
| `src/three-runtime/ProceduralLabModels.ts` | Builder `switch-spst` :5885–5931 (cực đồng ±0,025, mũ cầu y = 0,024; trục cần gạt :5913–5923; cọc đồng CHƯA có `userData.terminalId` — V42 phải thêm, mẫu điện trở :8119–8139) |
| `src/App.tsx` | PSU tắt mặc định :1274; khởi tạo K :1293; reconcile gọi solver :1600; ghi `multimeterValue` :2343–2385; đường đọc Ω :2338–2372; handler `toggle-switch` :5409 |
| `src/three-runtime/LabViewport3D.tsx` | Nút quick-action K :16193–16212; chọn nấc PSU :9349–9362 (3/6/9/12 V, bật nguồn); `collectInstanceTerminals` :2293 (liệt kê terminal từ userData mesh); `getTerminalLabelFromGroup` :2321 (nhãn từ bảng solver) |
| `src/i18n/vi.ts` / `en.ts` | `guard.wf05` vi :383–395 / en :377–389 (11 key) |
| `docs/implementation/INTL_VONG35_WF05_STEP1.md` | Toàn văn (quyết định parent §0, Đ1 §1.3, terminal để V42 §5) |
| `docs/implementation/hoi-dong/PHIEN_13/05-dieu-hanh-quyet-dinh.md` | §2.3 (4 nhóm câu hỏi) + §1.3.5 (câu mới `meterEdges` :1212) |
| `docs/implementation/BANG_TONG_GIA_DINH_LAB.md` | #1 (R bóng 12 Ω), #32 (công tắc K: kích thước/khối lượng/kiểu tác động/điện trở tiếp xúc/dòng định mức) |
