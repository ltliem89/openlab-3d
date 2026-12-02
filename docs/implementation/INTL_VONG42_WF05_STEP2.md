# Vòng 42 — WF-05 bước 2: ampe kế + vôn kế + công tắc K trong mạch đèn

Ngày: 2026-11-28. Trạng thái: **đã triển khai + kiểm định ở local, chưa đẩy**.
Thiết kế: `docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md` (678 dòng, §0–§14).
Script: `scripts/verify-vong42-wf05-step2.ts` (554 dòng).
Phạm vi: đúng thiết kế đã đóng băng (Phiên 14 §2.2, Q1–Q5 giữ mặc định).

## §0. Tóm tắt

WF-05 bước 2 nay chấm được bằng solver thay vì chỉ kiểm tra hiện diện dụng cụ
(V35). Học sinh phải mắc đúng mạch đèn (PSU → K → AMP → SOC → PSU−), đặt
đúng thang đo và đọc đúng số U/I thì bước 2/3/4 mới pass:

- **Solver** (`src/three-runtime/AssemblySystem.ts`): predicate vòng đèn riêng
  `lampLoopClosed` / `lampLoopSwitchBypassed` / `lampLoopMissingSegment`
  (BFS `connectedVia` qua cạnh trở thấp, K là join 0 Ω có điều kiện, vôn kế
  loại khỏi cạnh vòng, vòng phải đi qua bóng); 3 trường mới trên
  `WiredCircuitState`, đóng dấu lên PSU; terminal K `switch-spst` (a/b
  ±0,025, 0,024) trong bảng terminal + asset map; builder gắn
  `userData.terminalId` lên 2 cọc công tắc (theo mẫu điện trở).
- **Guard** (`src/experiments/ExperimentWorkflows.ts`): b.2/b.3 chấm thang đo +
  topology theo trạng thái đã reconcile (mẫu WF-12); b.4 thành cây 10 nhánh
  thứ tự cố định (thiếu thiết bị → đoản mạch → nối tắt qua K → K mở →
  thang/mắc đồng hồ → thiếu dây → PSU tắt → I ±0,05 A → U ±0,1 V → pass
  với số thật). Mọi U/I đọc từ state đã reconcile, không hardcode 12 V;
  chấp nhận mọi nấc PSU 3/6/9/12 V.
- **Công thức**: b.1 `$I_{\text{mach ho}} = 0\text{ A}$`; b.2 cấm mắc song
  song; b.3 cấm mắc nối tiếp; b.4 `$K\ \text{mo} \implies \text{mach ho}$`
  (K đóng là cần, không đủ). Câu giới hạn Q1 trong instruction b.2.
- **i18n**: 14 key mới `guard.wf05` (s2c, s2d, s3c, s3d, s3e, s4d–s4l) +
  sửa s2b, s3b, s4c (vi+en); tổng key guard 195 → 209.
- **Khóa đếm**: script V35 viết lại 16 check theo hành vi mới (giữ tổng 93);
  battery 81/81 → 82/82; ma trận WF-05 cập nhật (bước 2 đã chấm được bằng
  solver); GOAL.md + roadmap lên V42, chunk 1.006.865 B.

## §1. Triển khai

### (a) SOC vào backbone — KHÔNG sửa `existsBackbonePath`

Predicate riêng trong `solveWiredCircuit` (AssemblySystem.ts:1186–1284),
sau `connectedVia`, trước `rheEdge`:

- `lampLoopEdges()`: chỉ cạnh nối tiếp trở thấp — RHE/RES (nếu có), AMP khi
  cặp jack hoạt động là cặp đo dòng (trở 0,01 Ω), SOC có điện trở bóng > 0.
  **KHÔNG gồm `meterEdges`**: vôn kế 10 MΩ bắc qua bóng sẽ "khép vòng" giả
  (thiết kế §5).
- `lampLoopClosedVia(edges)`: vòng phải ĐI QUA bóng — nối PSU+ tới một đầu
  đui VÀ đầu kia tới PSU−, chấp nhận cả 2 chiều mắc dây. (Lệch §5 — một
  đường PSU+→PSU− chỉ qua RHE/RES/AMP, vd mạch WF-12 không có bóng, KHÔNG
  phải vòng đèn; `connectedVia` trơn sẽ báo kín sai — S9 khóa hồi quy.)
- `lampLoopSwitchBypassed` = vòng kín tính TRƯỚC union của K (K bị nối tắt).
- `missingLampLoopSegment()` = đoạn thiếu đầu tiên theo thứ tự PSU(+) → K →
  AMP → SOC → PSU(−); trả `''` khi không thiếu đoạn dây nào, chỉ thành
  `'kiểm tra lại các đầu dây'` khi vòng vẫn hở dù đủ dây (vd K mở) — xem
  lệch §5. Tính TRƯỚC union của K.
- Thứ tự bắt buộc (§9.2): tính `loopClosedWithoutSwitch` + đoạn thiếu
  TRƯỚC union K → union K có điều kiện (chỉ khi đóng) → tính
  `lampLoopClosed`. Khi đoản mạch (`posNet === negNet`) thì `connectedVia`
  trả true theo nghĩa suy biến; guard b.4 kiểm `isShortCircuit` (s4e)
  TRƯỚC khi đọc `lampLoopClosed` nên không ảnh hưởng chẩn đoán.
- 3 trường mới trên `WiredCircuitState` (:920–952) + mặc định trong
  `WIRED_EMPTY` (:954–968) + `...lampLoopFields` vào cả 5 return sớm và
  return cuối của solver + đóng dấu lên PSU trong
  `stampWiredCircuitReadings` (cùng chỗ :1803–1816). Type `wiredCircuit`
  trong `src/domain/types.ts` thêm 3 trường optional.

### (b) Công tắc K — join 0 Ω có điều kiện, terminal 2 nửa

- K KHÔNG phải cạnh BFS: đóng → hợp 2 net (`union` có điều kiện sau khi
  tính bypass + đoạn thiếu); mở → không hợp.
- Terminal: `'switch-spst'` (a/b ±0,025, 0,024) vào bảng terminal :802 +
  asset map :835 (`'OL3D-EQP-SWT-0001': 'switch-spst'`).
- Nửa builder: `ProceduralLabModels.ts` case `switch-spst` nay gắn
  `userData.terminalId` (+ `terminalPolarity = null`, `terminalLabel`,
  `name = 'terminal_a'/'terminal_b'`) lên cọc đồng, mũ cầu và hitbox vô
  hình (theo mẫu điện trở :8119–8139) để `collectInstanceTerminals`
  (LabViewport3D.tsx:2296) liệt kê được cọc K. Test S1b kiểm runtime
  (builder thật → tag a/b đủ 3 mesh mỗi cọc).

### (c) Gate :1204 giữ nguyên; chẩn đoán thiếu đoạn là hàm mới

`missingLampLoopSegment()` (mới, xem §1(a)); `existsBackbonePath`,
`missingBackboneSegment`, `isShortCircuit`, `classifyEdgeTopology`,
`stampWiredCircuitReadings` (ngoài việc thêm trường) không đổi.

### (d) `meterEdges` trong `steps` (:1212) — giữ, nhưng loại khỏi predicate vòng đèn

Xem §1(a). R_A trong công thức kỳ vọng: R_total = 12 + 0,01 = 12,01 Ω,
I kỳ vọng ở 12 V ≈ 0,999 A — KHÔNG viết 1,000 A (S8 kiểm 4 nấc PSU).

### Công thức + Q1–Q5 (giữ mặc định thiết kế, Phiên 14 §2.2)

- b.1:508 `"ho mach"` → `$I_{\text{mach ho}} = 0\text{ A}$`.
- b.2:532 → `$R_A \approx 0\,\Omega \implies \text{Khong duoc mac song song}$`;
  b.3:552 → `$R_V \to \infty \implies \text{Khong duoc mac noi tiep}$`.
- b.4:569 → `$K\ \text{mo} \implies \text{mach ho}$`.
- Q1: không chấm cực tính ở b.2 (solver dùng |ΔV|) + 1 câu giới hạn trong
  instruction b.2 ("Trong mô phỏng này, đổi chiều hai dây ampe kế không làm
  đổi số đo; ngoài phòng lab thật, ampe kế kim cắm ngược sẽ lệch ngược —
  hỏi giáo viên khi dùng đồng hồ thật.") + ghi ở đây: solver không xuất dấu
  ΔV là giới hạn mô phỏng.
- Q2: chấp nhận mọi nấc PSU 3/6/9/12 V, chờ INT-11 (ở 3 V thì U bóng ≈
  2,997 V chỉ hơn ngưỡng sáng 2,5 V 0,5 V — G19 khóa pass ở 3 V).
- Q3: hard fail s4f + hint giải thích nối tắt qua K; thứ tự trong cây b.4
  giữ nối tắt → bypass → K-mở (K mở VÀ bị bypass → s4f, không phải s4b —
  G11 khóa).
- Q4: thứ tự thiếu đoạn PSU → K → AMP → SOC, chờ INT-11 (thứ tự thuộc
  GIÁO ÁN, không phải vật lý).
- Q5: fail s2c/s3c khi sai thang; thang Ω không chấm ở b.2/b.3 + hint chỉ
  nói "chọn thang A/V", không bao giờ mời đo Ω trên mạch đang có điện.
- Comment :573–575 sửa trong cùng vòng: đổi số vòng cũ thành "(V42)" (nội dung Đ1
  giữ nguyên ý, cập nhật số vòng).

### Guard b.2/b.3/b.4

- b.2: thang A/DCA (s2c) + topology `series` theo `meterWiring` (s2d) +
  hiện diện (s2a); pass s2b. Không chấm chiều cực tính (Q1).
- b.3: thang V/DCV (s3c) + topology `parallel` (s3d) + song song qua đúng
  bóng (s3e, phân biệt bắc qua nguồn / linh kiện khác); pass s3b.
- b.4 — cây 10 nhánh (thứ tự cố định, mẫu WF-12 s2e cho số):
  1. thiếu thiết bị s4a (không có K) / s4d (thiếu PSU/AMP/bóng);
  2. đoản mạch s4e (lý do từ solver, template chuyền qua `{p0}`);
  3. nối tắt qua K s4f (`lampLoopSwitchBypassed`);
  4. K mở s4b (kèm hint "Bấm đóng khóa K");
  5. thang/mắc đồng hồ s4k (AMP: thang A + nối tiếp) / s4l (VOL: thang V +
     song song + qua đúng bóng) — tái kiểm b.2/b.3 vì học sinh có thể nhảy
     thẳng tới bước 4;
  6. thiếu dây s4g (`lampLoopMissingSegment`, một đoạn một lần);
  7. PSU tắt s4h (đứng sau kiểm dây vì PSU tắt làm mọi số đo về 0 và sẽ
     che lỗi dây);
  8. I khớp ±max(0,05 A, 5% × I*) s4i (I* = `branchCurrentA` đã reconcile;
     dự phòng fixture chưa stamp: I* = U / (R_bóng + 0,01));
  9. U khớp ±0,1 V s4j (U* = `branchVoltageV`; đèn sáng U_bóng ≥ 2,5 V
     gộp vào nhánh này — xem lệch §5);
  10. pass s4c với số thật (U nguồn, I, U_đèn qua params p0/p1/p2).
- Dùng `lamp` đã tìm ở :577 (nay dùng thật ở các nhánh 5–10). Mọi U/I đọc
  từ state đã reconcile, không hardcode 12 V.

## §2. Bảng đếm dòng chạm

Quy ước (theo V39): dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa trong-câu
0 dòng mới; khối viết lại tính theo dòng mới.

| File | Dòng chạm | Nội dung |
| --- | --- | --- |
| `src/three-runtime/AssemblySystem.ts` | 135 | Bảng terminal switch-spst 7 + asset map 2 + 3 trường `WiredCircuitState` 14 + `WIRED_EMPTY` 3 + khối predicate vòng đèn 99 (:1186–1284) + `...lampLoopFields` 6 return + stamp PSU 4 |
| `src/experiments/ExperimentWorkflows.ts` | 136 | Công thức b.1 1 + b.2 instruction/công thức 2 + guard b.2 28 + công thức b.3 1 + guard b.3 23 + instruction/công thức b.4 2 + guard b.4 79 |
| `src/three-runtime/ProceduralLabModels.ts` | 39 | Tag `userData.terminalId` lên cọc/mũ cầu/hitbox công tắc (thay 8 dòng cũ) |
| `src/i18n/vi.ts` | 25 | 14 key mới + sửa s2b/s3b/s4c (khối guard.wf05 11 → 25 key) |
| `src/i18n/en.ts` | 25 | Như vi.ts |
| `src/domain/types.ts` | 5 | 3 trường vòng đèn optional trên `wiredCircuit` |
| `scripts/verify-vong42-wf05-step2.ts` | 554 | Script mới (mục §7) |
| `scripts/verify-vong35-wf05-step1.ts` | 41 | Viết lại 16 check theo hành vi V42 (giữ tổng 93) + ghi chú V42 ở header |
| `scripts/verify-vong39-wf04-chu.ts` | 1 | Khóa tiêu đề GOAL 'cập nhật tới Vòng 41' → 'Vòng 42' (KT-08-S-1; xem §5 mục 10) |
| `scripts/verify-vong45-rotate-toast.ts` | 8 | Khóa GOAL/roadmap lên 82/82 + chunk 1.006.865 B + V42 trong danh sách |
| `scripts/verify-vong46-tay-t1.ts` | 6 | Như trên |
| `scripts/verify-vong43-solver.ts` | 6 | Khóa GOAL lên 82/82 + tiêu đề/danh sách V42 + meta-check V40/V41 |
| `scripts/verify-vong44-phm.ts` | 4 | Khóa roadmap lên 82/82 + chunk + V42 trong ngoặc |
| `scripts/verify-vong41-a3.ts` | 4 | Khóa GOAL lên 82/82 + tiêu đề V42 + khóa ma trận mới |
| `scripts/verify-vong40-n2.ts` | 3 | Khóa GOAL lên 82/82 + tiêu đề V42 + khóa ma trận mới |
| `scripts/verify-i18n.ts` | 4 | Ngoại lệ (I) cho 4 nhãn đoạn vòng đèn + khóa guard 195 → 209 |
| `../goals/.../GOAL.md` | 6 | Tiêu đề V42 + dòng trạng thái 82/82 + chunk + mục V42 + backlog + danh sách đẩy |
| `docs/implementation/HAND_ROADMAP_IRONMAN.md` | 2 | :3/:4 lên V42 + battery 82/82 + chunk 1.006.865 B |
| `docs/implementation/MA_TRAN_WF_TAY.md` | 1 | Hàng WF-05 :24 — bước 2 đã chấm được bằng solver (V42) |
| **Tổng** | **999 dòng / 19 file** | |
| (chưa tính) | doc vòng này `INTL_VONG42_WF05_STEP2.md` = 314 dòng | Ghi chép kiểm chứng, không tính vào dòng chạm triển khai |

Không chạm: `App.tsx` (0 dòng — địa chỉ chuẩn :2709/:1733 nguyên), zoom
tracker/cổng 40 ms, twist xoay vật, xoay khung nhìn, giới hạn tay, guard
ngoài WF-05 b.2/b.3/b.4, rubric C-20, teacher guide, `existsBackbonePath`,
WF-12/13, `openlab-3d` đã tải.

## §3. Kiểm chứng runtime (script V42)

Script `scripts/verify-vong42-wf05-step2.ts`: **52 check** = 29 assert thiết
kế (S1–S9 + G1–G20) + S1b (nửa builder) + 22 check harness/công thức/
i18n/doc/hồi quy. `runScriptExpect` bắt lỗi sub-run exit != 0 (try/catch
quanh `execSync`) để fail check thay vì crash cả script — phát hiện khi
lần chạy đầu crash ở §6 vì V43 exit 1 (xem §5 mục 10).

- §0 Harness (2): WF-05 đúng 4 bước; file thiết kế tồn tại và nêu
  `lampLoopClosed`.
- §1 Solver (11): S1 terminal K trong bảng + map; S1b builder gắn tag a/b
  đủ 3 mesh mỗi cọc; S2 vòng kín đầy đủ → `lampLoopClosed` true +
  stamp lên PSU; S3 K mở → hở + đoạn thiếu là câu dự phòng; S4 nối tắt
  qua K → bypassed true + closed true; S5 thiếu từng đoạn → đúng 4 nhãn;
  S6 vôn kế bắc qua bóng không khép vòng + VOL song song qua bóng; S7 AMP
  bắc qua PSU → đoản mạch; S8 4 nấc PSU → U/I nhánh bóng đúng (R = 12,01 Ω),
  đèn sáng; S9 hồi quy WF-12 — backbone kín, I ≈ 0,5997 A, vòng đèn hở
  (không K/SOC).
- §2 Guard (20): G1 s2c (thang V) / G2 s2b (pass) / G3 s2d (song song) /
  G4 s2d (1 dây) / G5 s2a (thiếu AMP) / G6 s3c (thang A) / G7 s3e (bắc qua
  nguồn) / G8 s3d (nối tiếp) / G9 s3b (pass) / G10 s4b (K mở) / G11 s4f
  (bypass trước s4b) / G12 s4e (đoản mạch trước s4f) / G13 s4k (AMP thang V)
  / G14 s4l (VOL qua nguồn) / G15 s4g (thiếu SOC→PSU) / G16 s4h (PSU tắt)
  / G17 s4i (I sai) / G18 s4j (U sai) / G19 s4c ở 3 V / G20 s4c ở 12 V
  (U=12, I≈1, U_đèn≈11,99).
- §3 Công thức (4): b.1/b.2/b.3/b.4 đọc từ giá trị runtime + câu giới hạn
  Q1 + comment không còn chuỗi cũ.
- §4 i18n (5): 25 key vi/en khớp; vi tái hiện đúng reasonVi mọi mẫu
  guard; en không rỗng/không rơi về key; không còn '6.0' hardcode; s4e là
  template chuyền qua `{p0}`.
- §5 Doc + địa chỉ (4): doc V42 tồn tại, không chuỗi ngoặc cũ; địa chỉ
  chuẩn App.tsx :1733/:2709 nguyên; ma trận không còn câu cũ; GOAL.md ghi
  V42 + 82/82.
- §6 Hồi quy (6): V35 93/0, V43 85/0, V13 73/0, V14 77/0, V4 109/0,
  i18n 260/0/1 (sub-run, parse match cuối theo Phiên 13).

## §4. Kiểm trigger điều lệ §6

- (a) Vòng dời code / không đưa được mục doc: KHÔNG — vòng đưa đủ code +
  doc vòng này + cập nhật GOAL/roadmap/ma trận.
- (b) ≥ 2 địa chỉ chết mới / nguyên nhân gốc khác nhau: KHÔNG — 0 địa
  chỉ chết mới; địa chỉ chuẩn App.tsx :2709/:1733 nguyên (script §5);
  `App.tsx` không chạm.
- (c) ≥ 5 tham chiếu sống tới số dòng cũ: KHÔNG — các tham chiếu dòng
  trong doc này đều đo lại sau V42 (xem §1); khóa dòng trong script cũ
  chỉ đổi chuỗi khóa, không đổi số dòng tham chiếu.
- Kết luận: **trigger KHÔNG kích hoạt** — không kéo vòng doc sớm.

## §5. Lệch khỏi thiết kế (kèm bằng chứng)

1. **G15 — đoạn thiếu đổi từ AMP→SOC sang SOC→PSU−.** Thiết kế §9 ghi
   "K đóng + thiếu dây (AMP → SOC) → s4g 'ampe kế → bóng đèn'". Thực tế:
   thiếu dây AMP→SOC làm AMP chỉ nối 1 jack → topology `'incomplete'` →
   fail s4k TRƯỚC (kiểm thang/mắc đồng hồ đứng trước kiểm thiếu dây theo
   thứ tự §7.3 đã đóng băng). G15 nay kiểm thiếu SOC→PSU− (đoạn duy nhất
   giữ nguyên topology đồng hồ nên tới được s4g) với nhãn
   `'bóng đèn → PSU(−)'`. Cả 4 nhãn đoạn vẫn được khóa ở tầng solver (S5).
   Đổi fixture, không đổi thứ tự cây — thứ tự §7.3 giữ nguyên.
2. **Predicate vòng đèn phải đi qua bóng (S9).** Thiết kế §9.2 viết
   `connectedVia` trơn PSU+→PSU− qua cạnh trở thấp; một mạch WF-12
   (PSU→AMP→RHE→RES→PSU, không có bóng) sẽ báo `lampLoopClosed = true`
   sai. Triển khai `lampLoopClosedVia`: PSU+ tới một đầu đui VÀ đầu kia
   tới PSU− (chấp nhận cả 2 chiều). S9 khóa hồi quy WF-12.
3. **Đoạn thiếu trả `''` khi đủ dây.** Thiết kế không định nghĩa giá trị
   khi vòng kín. `missingLampLoopSegment()` trả `''` khi không thiếu đoạn
   nào; giá trị cuối chỉ thành `'kiểm tra lại các đầu dây'` khi vòng vẫn
   hở dù đủ dây (vd K mở — S3). S2 khóa `''` khi vòng kín.
4. **p0 của s4k/s4l mang cả từ "đang".** Thiết kế §8.1 phác p0 =
   `meterTopologyVi(topology)`; guard truyền p0 = `'đang ' +
   meterTopologyVi(topology)` cho trường hợp topology để câu hoàn chỉnh
   ("Ampe kế chưa đo đúng: đang mắc song song"). Template giữ nguyên
   `'...: {p0}'`; parity vi/en vẫn đúng (§4).
5. **s4e là template chuyền qua `{p0}`.** Lý do đoản mạch của solver đã
   bắt đầu bằng "Đoản mạch:" nên template không thêm tiền tố (tránh nhân
   đôi). Guard truyền `wired.reasonVi` (dự phòng câu chung khi thiếu).
6. **Đèn sáng gộp vào s4j.** Thiết kế §7.3 bước 9 chỉ nói U khớp ±0,1 V.
   Kiểm `isLampLit` (U_bóng ≥ 2,5 V) đặt sau kiểm ±0,1 V trong cùng nhánh
   s4j: với R bóng mặc định 12 Ω và mọi nấc PSU thì qua được ±0,1 V là
   bóng sáng; fail riêng chỉ fires khi R bóng bệnh lý. G19/G20 khóa cả 2
   chiều.
7. **Script V35 viết lại 16 check (KT-08-S-1), giữ tổng 93.** Guard
   b.2/b.3/b.4 mới chấm theo trạng thái đã reconcile nên fixture không dây
   của V35 đổi kết quả (pass s2b/s3b/s4c cũ → fail s2d/s3d/s4d mới). Viết
   lại đúng 16 check (§3: 6, §4: 7, §6: 3) + ghi chú V42 ở header; fixture
   có dây + pass đầy đủ nằm ở script V42 (G2/G9/G10/G19/G20). Đ1 nay theo
   nghĩa mới: b.4 V42 ĐỌC `wiredCircuit` (3 trường vòng đèn) nhưng KHÔNG
   dùng `wiredCircuit.isClosed` để quyết khóa K.
8. **Khóa chuỗi GOAL/roadmap ở V40/V41/V43/V44/V45/V46.** GOAL.md đổi
   tiêu đề/danh sách trạng thái sang V42 (chèn "V42 +" vào giữa) nên các
   khóa substring cũ ('cập nhật tới Vòng 41', 'Vòng 1–41 + V43',
   'Đẩy Vòng 6–41 + V43', trạng thái cũ '(V42 có thiết kế...)') đều được
   cập nhật theo (tổng ~30 dòng, xem §2); battery 81/81 → 82/82, chunk →
   1.006.865 B.
9. **Ngoại lệ (I) của verify-i18n.ts.** 4 nhãn đoạn vòng đèn
   ('PSU(+) → khóa K', 'khóa K → ampe kế', 'ampe kế → bóng đèn',
   'bóng đèn → PSU(−)') thêm vào danh sách ngoại lệ của AssemblySystem.ts
   — cùng giới hạn đã ghi ở V13 cho nhãn backbone (tiếng Việt trong
   `reasonParams.p0`, khung câu dịch qua `reasonKey`).
10. **Khóa tiêu đề GOAL trong script V39 (KT-08-S-1) — lỗi phát hiện lúc
    kiểm chứng.** V42 đổi tiêu đề GOAL.md thành 'cập nhật tới Vòng 42 +
    V43 + V44 + V45 + V46' nhưng script V39 §2 vẫn khóa tiêu đề cũ
    'cập nhật tới Vòng 41' → V39 61/1 → V40 (sub-run V39) 77/1 → V41
    (sub-run V39+V40) 51/2 → V43 (sub-run V39/V40/V41) 82/3. Đã sửa 1 dòng
    trong V39 (§2 khóa sang 'Vòng 42'); lần chạy đầu của script V42 còn
    crash ở §6 vì `runScriptExpect` không bắt `execSync` throw khi V43
    exit 1 — đã thêm try/catch (xem §3). Bài học: khi đổi tiêu đề GOAL,
    grep cả `scripts/verify-vong3*.ts` cũ, không chỉ các script V40+. (b)
    Timeout sub-run: lần chạy 2 của script V42 fail check V43
    ('got -1/-1') vì `execSync` timeout 180 s giết V43 giữa chừng (V43
    lồng V38/V39/V40/V41/i18n, chạy ~12 phút trực tiếp) — đã tăng timeout
    lên 900 s; lần chạy 3 (log `hidden_files/v42-run3.log`, 853 s) về
    52/0.

## §6. Hồi quy + battery + chunk

- Script V42: **52 PASSED / 0 FAILED** (xem §3).
- Hồi quy trong script V42 §6: V35 93/0, V43 85/0, V13 73/0, V14 77/0,
  V4 109/0, i18n 260/0/1.
- tsc exit 0; build exit 0; chunk chính `dist/assets/index-uHNvieuj.js` =
  **1.006.865 B** (+2.265 B so với V46; dưới báo động 1.030.000 B, dưới
  trần 1.048.576 B).
- Battery toàn bộ: **82/82 script exit 0, 0 FAIL** (log
  `hidden_files/battery-v42-parent-verify.log`).
- i18n trực tiếp: 260 PASSED / 0 FAILED / 1 SKIPPED (guard = 209 key).

## §7. Kết quả kiểm chứng + việc còn lại

- V42 ĐÓNG (local only, chưa đẩy). Script V42: **52 PASSED / 0 FAILED**
  (log `hidden_files/v42-run3.log`, 853 s); tsc exit 0; build exit 0; chunk
  chính 1.006.865 B. WF-05 bước 2 nay chấm được bằng solver:
  học sinh phải mắc đúng mạch + đúng thang + đọc đúng số; ma trận WF-05
  :24 cập nhật; bảng "chưa đo" giữ 46/46 (không mục đo mới — D-46 vẫn chờ
  buổi đo tay thật sau V45; M1–M6 đo sau V46/V48).
- Việc còn lại theo hàng đợi (Phiên 14, đã xếp lại theo lệnh ưu tiên cụm
  tay 2026-11-28 ~17:18 — V42 chạy xong rồi chuyển toàn lực sang cụm tay):
  V48 sửa zoom → V49 xoay khung nhìn → WF-11 (3 vòng) → WF-01 b.1 →
  KT-04+KT-05 → rubric C-20 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ
  #19 → mô hình nhiệt #20 + photogate P1–P3 + con trỏ-tay→DOM.
- Ghi chú cho vòng sau: (1) Đ1 mới — b.4 đọc `wiredCircuit` 3 trường vòng
  đèn, nhưng quyết khóa K vẫn chỉ đọc `switch.instanceState.isClosed`;
  (2) s4e/s4g/s4k/s4l mang tiếng Việt trong `reasonParams.p0` (giới hạn
  đã biết, như V13); (3) fixture b.4 có dây đầy đủ nằm ở script V42, các
  script cũ chỉ khóa fixture không dây.
