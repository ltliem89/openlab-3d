# BÁO CÁO AI CHUYÊN MÔN — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 05

**Người đánh giá:** AI Chuyên môn (§1.2 điều lệ) — vật lý, sư phạm, chương trình
**Ngày đánh giá:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–34 + Iron Man GĐ1–GĐ5. Theo parent kiểm chứng: Vòng 34 (WF-04 phương án (a)) đã xong — script mới `scripts/verify-vong34-wf04-honest.ts` **89 PASSED**, tsc 0, build 0, **70/70 script verify exit 0**, chunk chính **997.770 B** (trần 1.048.576 B, dư 50.806 B).
**Phạm vi:** chỉ đọc + đánh giá. Không sửa code/script/doc, không git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
**Tài liệu đã đọc:** điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` (§1.2), `docs/implementation/hoi-dong/PHIEN_04/05-dieu-hanh-quyet-dinh.md` (toàn bộ, đặc biệt §2 backlog #4/#5/#8, §3 quyết định V34, §4 dự phòng V35/V36), `docs/implementation/hoi-dong/PHIEN_04/02-chuyen-mon.md` (toàn bộ — kế thừa, không rà lại từ số 0), `docs/implementation/INTL_VONG34_WF04_HONEST.md` (toàn bộ).
**Code đã đọc (thật, không qua doc trung gian):** `src/experiments/ExperimentWorkflows.ts` (WF-04 `:360–486`, WF-05 `:489–573`, WF-06 b.1/b.2 `:595–640`, WF-12 `:1181–1450`, WF-13 b.1–b.3, WF-15 `:1557–1657`), `src/data/mockCatalog.ts` (PSU `:1403–1445`, AMP `:3482+`, VOL `:3561+`, SOC `:3879+`, STW `:3015–3035`, SPH `:640–665`, đếm lại 52 assetId), `src/three-runtime/AssemblySystem.ts` (`CIRCUIT_TERMINALS_BY_ARCHETYPE` `:802–860`, `WIRED_ARCHETYPE_BY_ASSET_ID` `:836`, `solveWiredCircuit` `:968–1755`, `stampWiredCircuitReadings` `:1755–1815`), `src/App.tsx` (khởi tạo `isPoweredOn: false` `:1264`, `effectivePsuV` `:1910–1921`, stamp `wiredCircuit` `:1927`, quick-action `toggle-burner-flame` `:5369–5395`), `src/core-physics/IsoGUMMetrologyEngine.ts` (`DIGITAL_STOPWATCH_001S` `:156–162`, `SIM_DIGITAL_STOPWATCH` `:164–171`, `splitSystematicRandom` `:594–612`, `propagateVelocityUncertainty` `:722–756`), `src/scientific-solvers/ChemicalSolutionSolver.ts` (union `:37`, khối lượng mol `:95–105`, nhánh acid `:178–197`), `src/domain/types.ts:385` (`bulbResistanceOhms`), `:393` (union `sampleKind`), `:433` (`wiredCircuit.isClosed`), `src/three-runtime/LabViewport3D.tsx:16076–16102` (nút chọn mẫu pH), `src/i18n/vi.ts:371–392` (`guard.wf04/wf05`), `:1605` (`phHcl`), `src/i18n/en.ts:1600` (`phHcl`).

---

## 0. Kết luận chung

**Tổng số phát hiện phiên này: 4 nghiêm trọng, 6 nên sửa, 7 ghi chú** (chỉ tính những mục đã kiểm chứng lại bằng code thật trong phiên này; các mục kế thừa Phiên 04 không rà lại chi tiết xem §9).

**Vòng 34 đã đóng đúng 3 bổ sung S1–S3 của Phiên 04 ở góc chuyên môn** (xem §7): nhãn "đo tốc độ bằng đồng hồ bấm giây" đã sạch chữ "cổng quang" dạy sai (mọi lần nhắc còn lại đều gắn "chưa có trong app"); guard b.1 đã OR-đúng; b.3 đã yêu cầu viên bi + cảnh báo ≤ 2 tick; s = 0,50 m đã ghi rõ là giả định; catalog STW/SPH đã hết mâu thuẫn nội bộ ở mức chữ. **Không có phát hiện nghiêm trọng mới nào về WF-04.**

**Trọng tâm phiên này — chuẩn bị V35 — có 2 điểm mới quan trọng, cả hai đều làm thay đổi đặc tả V35 so với Phiên 04:**

1. **Bẫy `isClosed` hai trường (N3):** Phiên 04 §2 S4 viết "grep `isClosed`: chỉ `AssemblySystem.ts:1803` set từ mạch nối dây + guard đọc" — cách viết này gộp hai trường khác nhau thành một. Thực tế có **hai** `isClosed`: (i) `PSU.instanceState.wiredCircuit.isClosed` — trạng thái mạch nối dây, set ở `AssemblySystem.ts:1803` (+ stamp `App.tsx:1927`), guard WF-12 đọc; (ii) `switch.instanceState.isClosed` — trạng thái khóa K, **chỉ guard WF-05 b.4 đọc (`ExperimentWorkflows.ts:566`), không chỗ nào ghi**. Nếu V35 nối nhầm hai trường này thì b.4 vẫn chết (mạch WF-05 không có RHE/RES nên `wiredCircuit.isClosed` luôn `false` — xem N4).
2. **Bước 2 không gộp được vào V35 (N4):** `solveWiredCircuit` hardcode backbone PSU+→RHE→RES→PSU− (`AssemblySystem.ts:1112–1115`, `existsBackbonePath` `:1219–1255` trả `false` khi thiếu RHE hoặc RES; `currentA` chỉ tính khi `isCircuitClosed && rheEdge && resEdge` `:1387`). Mạch WF-05 (PSU→K→AMP→SOC→PSU) không có RHE/RES nên mọi guard đọc `wiredCircuit`/`meterWiring`-theo-backbone đều fail vĩnh viễn cho tới khi solver được mở rộng. Bước 2 là việc thiết kế + mở rộng solver, không phải "viết lại guard" — phải tách, giữ V40 như Phiên 04 đã quyết.

**Phạm vi V35 theo Phiên 04 còn đủ — với 2 đính chính (N3 + danh sách asset/tên) và 1 câu hỏi thiết kế mới (terminal K để V40 hay làm ngay trong V35 — khuyến nghị: để V40).** Chi tiết ở §4.

**Điểm sáng giữ nguyên:** WF-07 Snell, WF-09 Archimedes, WF-12/WF-13 mạch nối dây, WF-11 stack Vòng 13, GUM, `advanceStep` bắt guard pass mới sang bước; V34 không đổi solver/GUM/trọng lực (doc V34 §2.6).

---

## 1. Phát hiện mức NGHIÊM TRỌNG

### N1. WF-05 b.2 và b.4 không bao giờ pass trong app thật (còn nguyên, đã xác minh lại lần 4)
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:489–573` (WF-05); b.1 `:512–515`, b.2 `:529–532`, b.3 `:546–548`, b.4 `:562–568`; `src/data/mockCatalog.ts` (52 assetId riêng biệt — đếm lại trong phiên này, xem G2).
- **Hành vi hiện tại (đã xác minh lại):**
  - (a) **b.2 không bao giờ pass:** guard tìm ampe kế bằng `includes('AMM') || includes('MET')` (`:529`). Không assetId nào chứa AMM hay MET — đồng hồ thật là `OL3D-EQP-AMP-0001` và `OL3D-EQP-VOL-0001` (cùng archetype `digital-multimeter`, catalog `:3502`/`:3581`), thêm `OL3D-EQP-DMM-0001` (`:2067`, cùng archetype). `amm` luôn `undefined` → b.2 fail vĩnh viễn dù học sinh đặt đúng AMP-0001 lên bàn. Vế bóng đèn thì tìm được (`includes('LMP') || includes('SOC')` — SOC-0001 tồn tại), nên lỗi nằm đúng ở vế ampe kế.
  - (b) **b.4 không bao giờ pass:** guard tìm công tắc bằng `includes('SWT') || includes('KEY')` (`:562`). **Không asset nào chứa SWT hay KEY — không có công tắc nào trong catalog** (grep `SWT-0001|switch-spst` toàn `src/`: chỉ trúng 2 dòng `requiredArchetypes` của chính WF-05, `:509` và `:559`). `sw` luôn `undefined` → b.4 fail vĩnh viễn ở nhánh s4a.
  - (c) **b.1 pass khi không có công tắc (còn nguyên):** `sw` được tìm (`:513`) rồi **không dùng** — chỉ cần PSU là pass, reason s1b (`vi.ts:385`) khẳng định "Nguồn điện và công tắc đã sẵn sàng ở trạng thái an toàn" trong khi không có công tắc nào được kiểm tra. Xem thêm S1.
  - (d) **b.3 pass được trên asset thật** (tìm `VOL` — VOL-0001 tồn tại) nhưng chỉ kiểm tra **sự hiện diện**, không kiểm tra mắc song song, không kiểm tra thang đo. Xem S2.
- **Hành vi đúng:** b.1 kiểm tra khóa K đang MỞ (dùng asset công tắc thật, sau khi bổ sung — xem S1); b.2/b.3 kiểm tra sự hiện diện bằng `=== assetId` thật (AMP-0001/VOL-0001/SOC-0001/PSU-0001) + reason ghi rõ giới hạn (S2); b.4 đọc `isClosed` của công tắc thật (xem N3).
- **Đề xuất sửa (V35, xem §4):** bổ sung asset công tắc **kèm cơ chế đóng/mở + khởi tạo `isClosed: false`** + sửa guard tìm đúng assetId thật + xóa reason bịa (N2) + test với assetId thật + quét dead-asset tái dùng script V34.
- **Ảnh hưởng:** trực tiếp, chặn toàn bộ workflow (b.2, b.4) + khoảng trống kiểm định (không script nào kiểm guard WF-05 — Phiên 04 §1.2(e), còn nguyên).

### N2. [MỚI — nặng hơn Phiên 04 ghi] Reason b.4 6,0 V / 0,50 A không chỉ "không có nguồn" mà còn mâu thuẫn với mặc định của chính app
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:558` (công thức b.4 `$U = 6.0\text{ V}, I = 0.50\text{ A} \implies R = 12\,\Omega$`), `:568` (reason pass s4c `"Mạch kín: Bóng đèn sáng rực rỡ, $U = 6.0\text{ V}$, $I = 0.50\text{ A}$"`); `src/i18n/vi.ts:383–392` (khối `guard.wf05`, s4c); `src/App.tsx:1910–1921` (mặc định điện áp PSU); `src/domain/types.ts:385` (`bulbResistanceOhms` 12 Ω — giả định #1).
- **Hành vi hiện tại (đã xác minh lại + tính thêm):**
  - Phiên 04 đã ghi reason này "không bao giờ hiển thị trong app thật — dead code". Kiểm chứng thêm trong phiên này: **ngay cả khi b.4 pass được (sau V35), hai số này vẫn sai với trạng thái mặc định của app.** `App.tsx:1910–1921` tính `effectivePsuV` theo chuỗi fallback `voltageStepV → voltageSetting → supplyVoltageV → 12.0` — **mặc định PSU là 12 V**, không phải 6 V. Với R bóng = 12 Ω (giả định #1), định luật Ôm cho $I = 12/12 = 1{,}0$ A, $U = 12$ V — không phải 0,50 A / 6,0 V. Hai số 6,0 V / 0,50 A chỉ đúng **nếu** học sinh vặn PSU xuống đúng nấc 6 V (một trong 4 nấc 3/6/9/12 V — giả định #18), mà guard b.4 **không đọc `voltageSetting` ở bất cứ đâu** và instruction b.4 cũng không dặn vặn nguồn về 6 V. Nói cách khác: số bịa này sai cả ở tầng "không đo" lẫn tầng "không khớp mặc định sim".
  - Phép tính $R = U/I = 12\,\Omega$ thì đúng số học ($6{,}0/0{,}50 = 12$) và trùng giả định #1 — nhưng đó là trùng hợp số học, không phải đo: U và I đều không có nguồn.
- **Hành vi đúng:** xóa công thức `:558` + reason s4c `:568` (thay bằng khẳng định mạch kín + bóng sáng, **không** khẳng định U/I số — U/I để bước 2, khi guard đọc được số từ solver/đồng hồ đã reconcile). Nếu bước 2 muốn giữ cặp số 6 V / 0,5 A thì phải quy định rõ trong instruction "vặn PSU về nấc 6 V" + guard kiểm `voltageSetting === 6` + ghi rõ R = 12 Ω là giả định — đó là việc của V40, không phải V35.
- **Đề xuất sửa (V35):** xóa cả hai chỗ (workflow + i18n vi/en s4c), kèm test assert chuỗi `"6.0"` / `"0.50"` không còn trong khối WF-05.
- **Ảnh hưởng:** trực tiếp — số bịa trong code, dạy sai quan hệ U–I–R ở nấc mặc định của nguồn.

### N3. [MỚI — đính chính S4 Phiên 04] Hai trường `isClosed` khác nhau: bẫy đặt tên cho V35
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:566` (guard b.4 đọc `sw.instanceState.isClosed === true`); `src/domain/types.ts:433` (`wiredCircuit.isClosed`); `src/three-runtime/AssemblySystem.ts:1803` (stamp `isClosed: wired.isCircuitClosed`); `src/App.tsx:1927` (stamp tương tự trong reconcile); `src/experiments/ExperimentWorkflows.ts:1222`, `:1252`, `:1297` (guard WF-12 đọc `wired?.isClosed`).
- **Hành vi hiện tại (đã xác minh lại bằng grep toàn `src/`):**
  - Có **hai** trường tên `isClosed`, khác chủ thể, khác ngữ nghĩa:
    - (i) `PSU.instanceState.wiredCircuit.isClosed` — "mạch nối dây đã kín chưa", do `solveWiredCircuit` tính (`isCircuitClosed = backboneClosed && psuOn && !isShortCircuit`, `AssemblySystem.ts:1384`), ghi vào PSU ở `AssemblySystem.ts:1803` và `App.tsx:1927`. Guard WF-12 đọc trường này (`:1222/:1252/:1297`).
    - (ii) `switch.instanceState.isClosed` — "khóa K đang đóng hay mở", do **người học bấm toggle**. Guard WF-05 b.4 đọc trường này (`:566`). **Không chỗ nào trong codebase ghi trường này** (grep `isClosed` toàn `src/` chỉ trúng 8 dòng: 2 stamp + 1 khai báo type + 4 guard đọc + 1 dòng này).
  - Phiên 04 §2 S4 viết: "grep `isClosed`: chỉ `AssemblySystem.ts:1803` set từ `wired.isCircuitClosed` + guard WF-05 đọc" — câu này **gộp hai trường thành một** (đúng là chỉ có một chỗ *set*, nhưng chỗ set đó set trường (i) trên PSU, còn guard WF-05 đọc trường (ii) trên công tắc — hai trường không liên quan nhau). Một người triển khai V35 đọc câu đó có thể hiểu "đã có sẵn cơ chế set `isClosed`, chỉ cần nối công tắc vào" — **sai**: nối công tắc vào `wiredCircuit.isClosed` thì b.4 vẫn chết, vì mạch WF-05 không có RHE/RES nên `wiredCircuit.isClosed` luôn `false` (xem N4).
- **Hành vi đúng:** V35 phải tạo **trường mới** `instanceState.isClosed` trên instance công tắc, do toggle UI ghi trực tiếp (mẫu quick-action `toggle-burner-flame`, `App.tsx:5369–5395`), khởi tạo `false` khi đặt lên bàn (mẫu `App.tsx:1264` `isPoweredOn: false`), và **ghi rõ trong doc V35 rằng trường này khác `wiredCircuit.isClosed`**. Guard b.1 kiểm tra `isClosed !== true` (khóa đang MỞ); guard b.4 kiểm tra `isClosed === true`.
- **Đề xuất sửa (V35):** đưa phân biệt hai trường này vào đặc tả giao việc (xem §4 mục 2) + test assert: đặt công tắc lên bàn → `isClosed === false`; bấm toggle → `true`; bấm lại → `false`; và assert b.4 pass **không phụ thuộc** `wiredCircuit.isClosed` của PSU.
- **Ảnh hưởng:** trực tiếp tới phạm vi V35 — hiểu nhầm điểm này thì V35 "xong" mà b.4 vẫn chết.

### N4. [MỚI] WF-05 bước 2 cần mở rộng solver — không gộp vào V35 được
- **Vị trí:** `src/three-runtime/AssemblySystem.ts:968–1755` (`solveWiredCircuit`); `:1108–1115` (backbone bắt buộc qua RHE + RES); `:1219–1255` (`existsBackbonePath`); `:1384–1387` (`isCircuitClosed`, `currentA`); `:1398–1450` (`classifyEdgeTopology`); `src/experiments/ExperimentWorkflows.ts:1181–1450` (guard WF-12 đọc `meterWiring`/`branches` — mẫu mà bước 2 muốn tái dùng).
- **Hành vi hiện tại (đã xác minh lại):**
  - `solveWiredCircuit` hardcode backbone là đường PSU+→RHE→RES→PSU−: comment `:1112` "Đường đi bắt buộc qua CẢ RHE lẫn RES"; `existsBackbonePath` `:1221` trả `false` ngay khi `!rheEdge || !resEdge`; `isCircuitClosed = backboneClosed && psuOn && !isShortCircuit` (`:1384`); `currentA`/`voltageAtResistorV` chỉ tính khi `isCircuitClosed && rheEdge && resEdge` (`:1387`). **Mạch WF-05 (PSU→K→AMP→SOC→PSU) không có RHE, không có RES** → `backboneClosed = false`, `isClosed = false`, `currentA = 0` vĩnh viễn, dù học sinh nối dây hoàn hảo.
  - Phần **phân loại đồng hồ** (`classifyEdgeTopology`, bridge test + 3 luật, `:1398–1450`) thì viết tổng quát trên `componentNets` (gồm cả cạnh bóng SOC) nên *có thể* tái dùng cho AMP/VOL của WF-05 — **nhưng** khóa K hiện không có terminal nào trong `CIRCUIT_TERMINALS_BY_ARCHETYPE` (`:802–860` — chỉ có PSU/RES/RHE/DMM/SOC/OLP) nên trạng thái đóng/mở của K không thể đi vào đồ thị nối dây; và `meterWiring` chỉ được stamp khi solver chạy qua `stampWiredCircuitReadings` (`:1755–1815`) với `wired.meters` — muốn K tham gia thì solver phải có cạnh công tắc (đóng = 0 Ω, mở = hở) + một biến thể backbone chấp nhận tải là SOC thay vì RHE+RES.
  - Nói ngắn: bước 2 = **thiết kế + mở rộng solver** (cạnh công tắc + backbone cho mạch bóng + số U/I cho mạch bóng), rồi mới viết lại guard b.1–b.4 + test. Không phải "viết lại guard theo solver" như Phiên 04 §2 #8 viết gọn — solver hiện tại chưa có gì để guard WF-05 đọc cho đúng.
- **Hành vi đúng:** giữ bước 2 tách riêng (V40, xem §5). Bước 1 (V35) chỉ cần hiện diện + trung thực, không đọc solver.
- **Ảnh hưởng:** quyết định phạm vi V35/V40 — gộp bước 2 vào V35 sẽ tạo vòng 2 mục trá hình (solver + guard + asset + toggle + test), vi phạm quy tắc 1 mục/vòng (§2 điều lệ).

---

## 2. Phát hiện mức NÊN SỬA

### S1. WF-05 b.1: biến `sw` tìm rồi bỏ không dùng; không kiểm tra khóa đang MỞ (còn nguyên, đã xác minh lại)
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:509` (`requiredArchetypes: ['dc-power-supply', 'switch-spst']`), `:512–515` (guard b.1).
- **Hành vi hiện tại:** guard tìm `sw` (`:513`) rồi chỉ kiểm `if (!psu)` — `sw` không được dùng ở bất cứ nhánh nào. Title b.1 là "Bố trí nguồn điện DC và khóa K mở" và concept an toàn viết "Chỉ thao tác cắm nối khi khóa K đang mở để tránh đoản mạch" — nhưng guard pass cả khi K đang đóng (nếu công tắc đã tồn tại và mặc định đóng) hoặc khi không có công tắc nào. Sau V35 (đã có công tắc + toggle), lỗ này sẽ lộ ra: học sinh đóng K trước rồi vẫn pass bước "khóa K mở".
- **Hành vi đúng:** guard b.1 yêu cầu PSU **và** công tắc tồn tại **và** `sw.instanceState.isClosed !== true`; fail riêng (key mới, vd `s1c`) khi K đang đóng, kèm hint "Mở khóa K trước khi cắm nối". Đây là một nửa của S4 Phiên 04 (nửa còn lại — toggle + khởi tạo — xem N3).
- **Đề xuất:** đưa vào V35 (guard b.1 + i18n vi/en + test).

### S2. WF-05 reason pass b.2/b.3 nói quá — phải ghi rõ giới hạn ngay trong reason (còn nguyên, đã xác minh lại)
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:532` (s2b "Ampe kế đã mắc nối tiếp với bóng đèn"), `:548` (s3b "Vôn kế đã mắc song song với tải bóng đèn"); `src/i18n/vi.ts:386`, `:388`.
- **Hành vi hiện tại:** text y nguyên như Phiên 03/04 ghi. Sau V35 bước 1, guard vẫn chỉ kiểm tra **sự hiện diện** trên bàn (không kiểm tra mắc nối tiếp/song song, không kiểm tra thang đo DCA/DCV — đồng hồ vạn năng có mode, guard WF-12 đã kiểm mode, WF-05 chưa).
- **Hành vi đúng (điều kiện kèm, không đổi phạm vi V35):** reason pass b.2/b.3 phải ghi rõ "đã có đủ dụng cụ trên bàn — chưa kiểm tra cách mắc dây/thang đo" (đúng câu Phiên 03/04 đã chốt). Kiểm bằng test assert reason chứa câu giới hạn.
- **Đề xuất:** giữ điều kiện kèm này trong đặc tả V35; viết lại theo solver vẫn là bước 2 riêng (V40), không gộp.

### S3. WF-05 `requiredArchetypes`: 4 chuỗi chết + 1 chuỗi sống; AMP/VOL/DMM chung một archetype (còn nguyên + đính chính nhỏ)
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:509` (`'dc-power-supply'`, `'switch-spst'`), `:526` (`'ammeter-dc'`, `'incandescent-lamp-socket'`), `:543` (`'voltmeter-dc'`), `:559` (`'switch-spst'`); `src/data/mockCatalog.ts:1431` (PSU `'optical-power-supply'`), `:3502`/`:3581` (AMP/VOL `'digital-multimeter'`), `:2067` (DMM-0001, cùng archetype), `:3899` (SOC `'incandescent-lamp-socket'`).
- **Hành vi hiện tại:** 4/5 chuỗi `requiredArchetypes` của WF-05 không khớp archetype thật nào trong catalog (`'dc-power-supply'`, `'switch-spst'` ×2, `'ammeter-dc'`, `'voltmeter-dc'`), nên `matchesRequiredArchetype` luôn trượt → `sourceAssetId`/`targetAssetId` của các bước WF-05 luôn `undefined` (chỉ ảnh hưởng gợi ý highlight thiết bị trong guide, không chặn guard). **Đính chính Phiên 04 S6:** Phiên 04 viết "cả 4 chuỗi đều không khớp" — đếm đúng là **4 chuỗi chết trên tổng 5 chuỗi** (b.2 còn `'incandescent-lamp-socket'` là sống, khớp SOC-0001). Ngoài ra có **3** asset cùng archetype `'digital-multimeter'` (AMP-0001, VOL-0001, DMM-0001) chứ không phải 2 — guard sửa phải dùng `=== assetId`, tuyệt đối không dùng archetype để phân biệt ampe/vôn kế.
- **Hành vi đúng:** V35 sửa `requiredArchetypes` theo archetype thật: nguồn → `'optical-power-supply'` (giữ tên cũ — xem §6), công tắc → `'switch-spst'` (mới, theo asset mới), ampe/vôn kế → `'digital-multimeter'`; guard dùng `=== 'OL3D-EQP-AMP-0001'` / `=== 'OL3D-EQP-VOL-0001'`.
- **Đề xuất:** đưa vào V35 (4 dòng workflow + test highlight).

### S4. [MỚI — phần sót lại của V34] WF-04 b.2/b.3 vẫn kể chuyện "thả viên bi… tới đích" — sự kiện không tồn tại trong app
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:407` (concept b.2: "bấm Bắt đầu khi thả viên bi, bấm Dừng khi viên bi tới đích"), `:431` (instruction b.3: "Bấm Bắt đầu… khi thả viên bi, bấm Dừng khi viên bi tới đích"), `:455` (hint s3b: "…rồi thả viên bi, bấm Dừng khi viên bi tới đích"), `:458` và `:472` (hint s3c: "Bấm lại đồng hồ… rồi thả lại viên bi").
- **Hành vi hiện tại:** V34 đã sửa nhãn/reason/guard nhưng **chưa sửa lời kể hành động**: trong app không có máng để "thả" bi lăn, không có vạch đích nào để "tới đích", viên bi SPH-0001 là instance tĩnh đặt trên bàn (không lăn, không rơi). Học sinh làm theo instruction sẽ không tìm thấy "đích" nào để bấm Dừng — instruction mô tả một sự kiện vật lý không tồn tại, trong khi reason pass (s3d/s3f) lại ghi đúng "Δt bấm tay, chưa gắn với chuyển động của viên bi". Lời hướng dẫn và lời chấm mâu thuẫn nhau.
- **Hành vi đúng:** viết lại 4 chỗ trên theo sự thật: học sinh **tự quy ước một mốc bắt đầu/kết thúc** (vd "bấm Bắt đầu khi bắt đầu đếm, bấm Dừng sau một khoảng thời gian tự chọn") hoặc ghi rõ "luyện bấm giờ — chưa đo chuyển động thật của viên bi". Không đổi guard, không đổi số.
- **Đề xuất:** sửa trong vòng code gần nhất chạm WF-04 (hoặc vòng doc V37 nếu parent muốn giữ V35 sạch) — 4 dòng text + i18n nếu hint nằm trong bảng (hint b.3 là inline trong workflow nên chỉ sửa workflow; kiểm `verify-i18n` không bị ảnh hưởng).
- **Ảnh hưởng:** thấp–trung bình — không chặn guard, nhưng là chỗ dạy sai còn sót lại sau V34, đúng loại lỗi V34 được lập ra để diệt.

### S5. WF-15: phạm vi sửa còn đúng (~10 dòng, 4 file) — số dòng đã trôi sau V34, ghi lại địa chỉ mới
- **Vị trí (địa chỉ mới, đo trong phiên này):** `src/experiments/ExperimentWorkflows.ts` — description `:1564`, b.1 instruction `:1572`, hint s1b `:1586`, hint s1c `:1591`, b.3 instruction `:1627`, công thức b.3 `:1629`, guard b.3 label `:1646`; `src/three-runtime/LabViewport3D.tsx:16076–16082` (nút chọn mẫu); `src/domain/types.ts:393` (union); `src/i18n/vi.ts:1605` / `src/i18n/en.ts:1600` (key `phHcl`).
- **Hành vi hiện tại (đã xác minh lại toàn bộ, xem §8):** b.1 vẫn ghi HCl ở 3 chỗ (`:1572`, `:1586`, `:1591`); công thức b.3 vẫn ghi $\text{pH}_{\text{axit}} = 3.0$ (`:1629`) trong khi preset là 2,90; nút inspector vẫn `sampleKind: 'hcl'` (`:16076`); union vẫn thiếu `'ch3cooh'` (`types.ts:393`); key i18n vẫn `phHcl`. Phiên 04 trích `:1545`/`:1559`/`:1564` — các số đó đã trôi +7–9 dòng sau V34 (khối WF-04 dài thêm); nội dung không đổi.
- **Hành vi đúng / đề xuất:** giữ nguyên phạm vi Phiên 04 (sửa b.1 → CH₃COOH 0,1 M ở 3 chỗ + description `:1564` + b.3 `:1627` bỏ "giấy quỳ" + công thức `:1629` 3.0 → 2,90 + nút `:16076` → `'ch3cooh'` + union thêm `'ch3cooh'` + key `phHcl` → `phCh3cooh` vi+en + kiểm `verify-i18n`). Không phát sinh gì khác mới trong WF-15.
- **Ảnh hưởng:** trực tiếp tới nội dung hóa học học sinh học (dạy sai danh tính chất) — vẫn là vòng nhỏ nhất trong nhóm nghiêm trọng.

### S6. [MỚI — nhỏ] Cảnh báo GUM WF-04 đúng số học nhưng chưa kể thời gian phản ứng bấm tay
- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:479–482` (reason s3f/s3d); `src/core-physics/IsoGUMMetrologyEngine.ts:712–720` (doc `propagateVelocityUncertainty`: "thời gian phản ứng bấm tay của học sinh không có giá trị khả tín nên không cộng vào"); `src/i18n/vi.ts:379–380` (s3d/s3f).
- **Hành vi hiện tại:** tính lại từ code GUM thật — $u_{\text{rand}} = 0{,}45/(2\sqrt{3}) \approx 0{,}13$ s (`splitSystematicRandom` `:594–605`, entry `SIM_DIGITAL_STOPWATCH` `:164–171` leastCount 0,45, instrumentalError 0); $U_{95}(\Delta t) = 2u_{\text{rand}} \approx 0{,}26$ s; $U_{95}(v)/v = U_{95}(\Delta t)/\Delta t$: 1 tick (0,45 s) → **~58%**, 2 tick (0,90 s) → **~29%**, 3 tick (1,35 s) → **~19%** — khớp đúng số V34 ghi (ngưỡng `lowTick = recordedTime <= 0.9 + 1e-9` `:479` = đúng 1–2 tick vì `recordedTime` là bội số của 0,45 s; `roundedU95` lượng tử hóa theo 0,01 m/s, `:750–752`). **Cảnh báo "≥ ~29%" là đúng theo GUM** — nhưng đó là **cận dưới**: sai số phản ứng bấm tay (hai lần bấm, mỗi lần ~0,1–0,2 s — con số này là ước lượng ngoài, không có trong code nên chỉ nêu định tính) chưa được cộng vào, và code chỉ tiết lộ điều đó trong comment, không nói với học sinh.
- **Hành vi đúng:** thêm một cụm vào reason s3d/s3f (vd "(chưa kể sai số phản ứng bấm tay)") để "≥ ~29%" không bị đọc thành "chỉ ~29%". Không đổi logic pass/fail, không đổi số GUM.
- **Đề xuất:** 1 cụm từ, làm cùng vòng code gần nhất chạm WF-04 hoặc vòng doc V37.

---

## 3. Phát hiện mức GHI CHÚ

1. **WF-04 b.2/b.3 guard còn chuỗi chết TMR/TIM nhưng vô hại nhờ fallback (G1):** `ExperimentWorkflows.ts:419–424` (b.2) và `:443–448` (b.3) vẫn tìm `includes('TMR') || includes('TIM')` (chết) nhưng có vế `=== 'OL3D-EQP-STW-0001'` cứu — guard chạy đúng bằng đồng hồ thật. V34 đã ghi nhận ở doc §2.4. Giữ nguyên (xóa 2 chuỗi chết là việc dọn dẹp, không cần vòng riêng; có thể làm cùng vòng doc nếu parent muốn).
2. **Catalog đếm lại vẫn 52 assetId riêng biệt; quét dead-asset V34 còn đúng (G2):** đếm lại trong phiên này (`grep -o "assetId: '…'" | sort -u` = **52**); 15 chuỗi `includes()` chết không đổi (AMM, BAT, GAT, KEY, LMP, MET, OVR, PHO, RAL, SPG, SWT, TIM, TMR, TRK, VMT); 29 check `=== 'OL3D-…'` đều tồn tại (28 trước V34 + 1 check SPH-0001 mới `:450`). Script V34 §0 khóa các số này — V35 tái dùng script quét, chỉ cập nhật danh sách chết (SWT/KEY/AMM/MET phải hết chết sau V35).
3. **Phía solver của WF-15 đã sẵn, chỉ thiếu phía state (G3):** union riêng của solver `ChemicalSolutionSolver.ts:37` đã gồm `'ch3cooh'`; nhánh acid `:193–197` (Ka = 1,75×10⁻⁵, C = 0,10 M → [H⁺] = √(Ka·C) ≈ 1,32×10⁻³ M → **pH ≈ 2,88**); khối lượng mol 60,05 đã có (`:99`). Chỉ `src/domain/types.ts:393` chặn đổi `sampleKind` — đúng như Phiên 04 ghi, không phát sinh thêm file thứ 5.
4. **V34 không thêm giả định lab mới (G4):** V34 chỉ đổi text/guard WF-04 + ghi chú catalog STW/SPH + sửa 2 comment `handSession.ts:209/:942` (đính chính S-5) — không đổi vật lý, không đổi guard/solver khác, không đổi hằng số (doc V34 §2.6). Bảng giả định §9 chỉ cập nhật trạng thái #23/#24/#30/#31, không thêm mục mới do V34.
5. **Số dòng trôi sau V34 — trích dẫn theo tên hàm/vùng (G5):** khối WF-15 trôi +7–9 dòng (Phiên 04 `:1545`/`:1559`/`:1564` → nay `:1572`/`:1586`/`:1591`); `AssemblySystem.ts:1803` (`isClosed`) và `App.tsx:1927` (stamp) không trôi. Đề xuất cho vòng doc V37: khi trích dẫn, ghi kèm tên hàm/vùng như Phiên 04 G6 đã dặn.
6. **Reason pass s1b của WF-04 là nhánh không bao giờ tới được — chấp nhận được (G6):** `ExperimentWorkflows.ts:398` "Đã bố trí máng nghiêng và 2 cổng quang điện" chỉ hiển thị khi guard b.1 pass, mà guard luôn fail trong app thật (không có máng/cổng). Đây là văn bản cho trường hợp tương lai có thiết bị, không phải lời nói dối về trạng thái hiện tại; script V34 §1 đã khóa ("mọi dòng 'cổng quang' đều gắn 'chưa' trừ reason pass s1b"). Không sửa.
7. **WF-15 description hứa 4 mẫu, chỉ có 3 preset — sửa description trong vòng WF-15 (G7):** `ExperimentWorkflows.ts:1564` hứa "giấm ăn, nước chanh, nước xà phòng, nước cất" nhưng mẫu thực chỉ có 3 preset (axit/trung tính/kiềm); solver đã có nhánh `'lemon'` (pH ~2,4) và `'soap'` (pH ~9,5) nhưng inspector chỉ có 3 nút (`LabViewport3D.tsx:16076–16102`). Đề xuất: **không** thêm nút chanh/xà phòng vào vòng WF-15 (giữ vòng nhỏ); sửa description cho khớp 3 mẫu thực trong vòng đó, ghi "thêm nút chanh/xà phòng" vào backlog riêng (kế thừa Phiên 04 G4).

---

## 4. Chuẩn bị quyết định V35 — phạm vi khuyến nghị

### 4.1. Kết luận: phạm vi Phiên 04 còn đủ, với 2 đính chính + 1 câu hỏi mới

Phạm vi Phiên 04 (asset công tắc + cơ chế đóng/mở + sửa guard tìm đúng assetId thật + xóa reason bịa + reason ghi rõ giới hạn + sửa `requiredArchetypes` + test với assetId thật + quét dead-asset + mục doc có tên) **còn đủ** cho mục tiêu "b.2/b.4 pass được ở mức hiện diện + không còn số bịa". Hai đính chính bắt buộc:

- **(Đ1) Phân biệt hai trường `isClosed` (N3):** đặc tả giao việc phải ghi rõ trường mới `switch.instanceState.isClosed` khác `wiredCircuit.isClosed` trên PSU; test phải assert b.4 pass không phụ thuộc `wiredCircuit.isClosed`.
- **(Đ2) Tên asset/archetype công tắc (mới — Phiên 04 chưa đặt tên):** assetId đề xuất **`OL3D-EQP-SWT-0001`** (khớp chuỗi `'SWT'` mà guard b.1/b.4 đang tìm — `:513`/`:562` — nên guard tìm được ngay không cần đổi chuỗi tìm; chưa tồn tại trong catalog — grep 0 trúng); archetype **`'switch-spst'`** (đã được `requiredArchetypes` `:509`/`:559` đặt tên trước — catalog phải tạo đúng tên này); model procedural mới (không có builder công tắc rời nào trong `ProceduralLabModels.ts` — chỉ có công tắc tích hợp trong model nguồn/đèn, vd `:7343–7349` — cần builder mới hoặc model đơn giản); category `electrical-equipment`. Kích thước/khối lượng/kiểu gạt-bấm: **giả định — cần xác nhận** (ghi vào bảng giả định #32 mới, xem §9).

### 4.2. Checklist V35 khuyến nghị (để parent giao triển khai — không thêm ngoài danh sách này)

1. **Asset công tắc mới:** catalog entry `OL3D-EQP-SWT-0001` + procedural model + archetype `'switch-spst'`; mọi số kích thước/khối lượng ghi rõ "giả định — cần xác nhận" (mục #32).
2. **Cơ chế đóng/mở (S4 — bắt buộc):** toggle theo mẫu quick-action `toggle-burner-flame` (`App.tsx:5369–5395`, action đăng ký ở `LabViewport3D.tsx:266` + `:16176`) — nút trong inspector thiết bị hoặc quick-action trong viewport (parent quyết vị trí, xem §4.3); flip `instanceState.isClosed` (trường MỚI, xem N3); khởi tạo `isClosed: false` khi đặt lên bàn (mẫu `App.tsx:1264` `isPoweredOn: false`).
3. **Guard b.1 (S1):** yêu cầu PSU **và** công tắc tồn tại **và** `isClosed !== true` (khóa đang MỞ); fail riêng khi K đang đóng (key mới + hint "Mở khóa K trước khi cắm nối"); sửa reason s1b.
4. **Guard b.2/b.3:** tìm bằng `===` assetId thật (`OL3D-EQP-AMP-0001`, `OL3D-EQP-VOL-0001`, `OL3D-EQP-SOC-0001`, `OL3D-EQP-PSU-0001`); reason pass ghi rõ "đã có đủ dụng cụ trên bàn — chưa kiểm tra cách mắc dây/thang đo" (S2); test assert reason chứa câu giới hạn.
5. **Guard b.4 (N2):** xóa công thức `:558` + reason s4c `:568` (6,0 V / 0,50 A); reason pass mới chỉ khẳng định "Khóa K đã đóng" + ghi rõ "U/I chưa đo ở bước này — đo ở bước 2 sau khi nối dây đúng" (không khẳng định "bóng sáng" khi chưa kiểm `isLampLit` — xem câu hỏi (c) §4.3); đồng bộ i18n vi+en (s4c + key mới b.1).
6. **`requiredArchetypes` (S3):** nguồn → `'optical-power-supply'` (giữ tên cũ, xem §6); công tắc → `'switch-spst'`; ampe/vôn kế → `'digital-multimeter'`; b.2 giữ `'incandescent-lamp-socket'`.
7. **i18n vi+en:** `guard.wf05` đồng bộ (s1a/s1b mới + s2b/s3b/s4c + key fail K-đóng); kèm kiểm `verify-i18n`.
8. **Script verify mới:** guard WF-05 với assetId thật (b.1 K mở/đóng, b.2 AMP thật, b.3 VOL thật, b.4 toggle đóng/mở + assert b.4 không phụ thuộc `wiredCircuit.isClosed`) + quét dead-asset toàn bộ guard tái dùng script V34 (sau V35, SWT/KEY/AMM/MET phải hết chết; BAT/LMP/VMT còn chết nhưng vô hại nhờ vế còn lại — ghi rõ trong doc V35).
9. **Mục doc có tên, bắt buộc, trong V35** (theo cơ chế V33/V34): cập nhật địa chỉ đúng các file V35 chạm + sửa tuyên bố V35 chạm + ghi rõ địa chỉ cũ nào đã chết nếu có (đặc biệt: số dòng WF-15 trôi, xem G5) + mục "làm rõ phạm vi — cái gì KHÔNG làm".
10. **Doc V35 ghi rõ:** "V35 không chấm đúng mạch — b.2/b.3/b.4 mới chỉ kiểm tra hiện diện + trạng thái khóa; chấm đúng cách mắc dây/thang đo/U/I là bước 2 (V40)" (tương tự câu "V34 không mở khóa WF-04" của V34).

**Không làm trong V35:** viết lại guard theo solver (bước 2, V40); kiểm tra thang đo/mode DCA/DCV; terminal cho khóa K trong solver (xem câu hỏi (d) §4.3 — khuyến nghị để V40); đổi tên archetype PSU (xem §6); đổi số GUM/solver/trọng lực; không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.

**Kiểm định:** tsc 0, build 0, toàn bộ script verify xanh (gồm script verify guard WF-05 mới + quét dead-asset tái dùng), chunk chính < 1.048.576 B.

### 4.3. Câu hỏi parent quyết cuối trước khi code V35

1. **Tên asset công tắc:** chốt `OL3D-EQP-SWT-0001` + archetype `'switch-spst'` như đề xuất (§4.1 Đ2) hay tên khác? (Khuyến nghị chuyên môn: chốt như đề xuất — khớp chuỗi guard đang tìm, không phải đổi chuỗi tìm.)
2. **Toggle đặt ở đâu:** quick-action trong viewport (mẫu đèn cồn `toggle-burner-flame`) hay nút trong inspector thiết bị (mẫu nút chọn mẫu pH / nút Bắt đầu đồng hồ)? (Khuyến nghị chuyên môn: quick-action trong viewport — học sinh đóng/mở khóa ngay trong lúc làm bài, không phải mở inspector; nhưng quyết định thuộc về parent vì liên quan UX.)
3. **Wording reason pass b.4 mới:** "Khóa K đã đóng — mạch kín về mặt khóa; U/I chưa đo ở bước này" (khuyến nghị) hay có thêm khẳng định "bóng sáng"? (Khuyến nghị chuyên môn: **không** khẳng định "bóng sáng" ở bước 1 — chưa kiểm `isLampLit`, chưa kiểm nối dây; khẳng định đó sẽ là S2 thứ hai.)
4. **Terminal cho khóa K:** thêm `CIRCUIT_TERMINALS_BY_ARCHETYPE['switch-spst']` + `WIRED_ARCHETYPE_BY_ASSET_ID` ngay trong V35 hay để V40? (Khuyến nghị chuyên môn: **để V40** — terminal không có solver hỗ trợ thì chỉ là config chết: dây nối vào K không đi qua được K trong đồ thị (K chưa có cạnh nội bộ), học sinh nối dây vào K ở bước 1 sẽ thấy dây "không làm gì". V40 thêm terminal cùng lúc với cạnh công tắc trong solver.)
5. **Đổi tên archetype PSU:** giữ `'optical-power-supply'` (khuyến nghị chuyên môn — xem §6) hay đổi thành `'dc-power-supply'`? (Nếu parent muốn đổi thì đó là vòng riêng, không gộp V35.)

---

## 5. WF-05 bước 2: khuyến nghị TÁCH (giữ V40) — không gộp vào V35

**Khuyến nghị: TÁCH. Giữ bước 2 ở V40 như Phiên 04 đã quyết; không gộp vào V35.**

### 5.1. Lý do kỹ thuật (đã kiểm chứng bằng code thật — xem N4)

1. **Solver chưa có gì để guard bước 2 đọc cho đúng.** Backbone hardcode RHE+RES (`AssemblySystem.ts:1112–1115`, `:1219–1255`); `currentA` chỉ tính khi mạch có RHE+RES (`:1387`). Mạch WF-05 không có hai linh kiện đó nên `wiredCircuit.isClosed = false`, `currentA = 0` vĩnh viễn. Guard bước 2 muốn đọc `meterWiring`/`branches` + số U/I thì **solver phải được mở rộng trước**: cạnh công tắc (đóng = 0 Ω, mở = hở) + biến thể backbone chấp nhận tải là SOC thay vì RHE+RES + tính U/I cho mạch bóng.
2. **Khóa K chưa có terminal.** `CIRCUIT_TERMINALS_BY_ARCHETYPE` (`:802–860`) không có mục công tắc; trạng thái đóng/mở của K không thể đi vào đồ thị nối dây cho tới khi có terminal + cạnh solver.
3. **Phạm vi gộp = 2 mục trá hình.** V35 (asset + toggle + guard hiện diện + test) + bước 2 (thiết kế solver + mở rộng solver + viết lại 4 guard + test solver + i18n) là hai việc khác tầng (UI/catalog vs solver vật lý). Gộp vi phạm quy tắc 1 mục/vòng (§2 điều lệ) và làm V35 không kiểm định được gọn như V34 (89 check, 1 script).

### 5.2. Lý do sư phạm

1. **Bước 1 đã có giá trị thật ngay:** sau V35, học sinh đặt đủ dụng cụ + đóng/mở khóa đúng quy trình an toàn (K mở khi cắm nối, đóng khi đo) và được chấm pass ở mức hiện diện với reason ghi rõ giới hạn — không còn "không bao giờ pass" và không còn số bịa. Đó là tiến bộ đo được, không cần chờ bước 2.
2. **Bước 2 nâng chuẩn chấm, không phải sửa sai:** chuyển từ "có đủ đồ" sang "mắc đúng + đo đúng" là thay đổi tiêu chuẩn chấm — học sinh đã pass bước 1 theo chuẩn cũ không nên bị đánh trượt ngược bởi chuẩn mới trong cùng một vòng. Tách hai vòng giữ cho mỗi vòng có một tiêu chuẩn chấm rõ ràng, giáo viên giải thích được.
3. **Bước 2 cần thiết kế trước (như N-5b):** 4 câu hỏi chưa có đáp án, parent quyết lúc thiết kế V40 (không phải lúc này):
   - (a) Công tắc là cạnh nối tiếp có trạng thái (mở = hở mạch, đóng = 0 Ω) hay là nút riêng ngoài đồ thị dây?
   - (b) Backbone tổng quát hóa thành "đường PSU+→PSU− qua ≥ 1 tải" hay thêm biến thể riêng cho mạch bóng (PSU→K→AMP→SOC→PSU)?
   - (c) U/I b.4 lấy từ đâu — `branchVoltageV`/`branchCurrentA` của SOC đã reconcile hay `multimeterValue` của AMP/VOL — và dung sai khớp giữa hai nguồn là bao nhiêu (mẫu WF-12: ±0,1 V / ±5%)?
   - (d) PSU ở nấc nào khi đo — mặc định 12 V → I = 1,0 A (R = 12 Ω giả định), hay quy định nấc 6 V trong instruction để giữ cặp 6 V / 0,5 A (kèm guard kiểm `voltageSetting === 6`)?

### 5.3. Hệ quả cho backlog

Giữ thứ tự Phiên 04 §4: V35 (WF-05 bước 1) → V36 (KT-02) → V37 (vòng doc) → V38 (WF-15) → V39 (N-2) → **V40 (WF-05 bước 2)**. Không đổi thứ tự; chỉ bổ sung 4 câu hỏi thiết kế trên vào brief V40.

---

## 6. Đổi tên archetype PSU: khuyến nghị GIỮ `'optical-power-supply'`

**Khuyến nghị: GIỮ tên cũ. Không đổi trong V35; nếu muốn đổi thì làm vòng riêng (rename-only + sweep), không gộp.**

### 6.1. Kiểm chứng bằng code thật: WF-06/WF-12 có dùng archetype này không?

**Có — dùng nhiều, ở cả 3 tầng (workflow, solver, UI):**

| Tầng | Vị trí dùng `'optical-power-supply'` |
|---|---|
| Workflow | WF-06 `requiredArchetypes` `:595`, `:612`; WF-12 `:1204`, `:1334`, `:1404`; WF-13 (cùng các dòng WF-12/13) |
| Solver/nối dây | `AssemblySystem.ts:385`, `:408`, `:442`, `:465` (acceptedMates), `:803` (terminal), `:836` (`WIRED_ARCHETYPE_BY_ASSET_ID`), `:981` (solver tìm PSU), `ScientificSolverRegistry.ts:78` (comment) |
| UI/model | `App.tsx:1576`, `:1910`, `:5285`; `DeviceControlInspector.tsx:173`; `DeviceControlProfilesData.ts:1303`; `EquipmentThumbnailSvg.tsx:1126`; `HtmlEquipmentModuleRegistry.ts:24`, `:108`; `LabViewport3D.tsx:342`, `:520`, `:538`; `domain/neuralNetworkTopology.ts:509`, `:1142`, `:1272`, `:1602`, `:1620` |
| Type/catalog | `src/domain/types.ts:127` (union archetype); `mockCatalog.ts:1429` (`modelUri: 'procedural://openlab3d/optical-power-supply@1.0.0'`), `:1431` (archetype) |

Tổng cộng **~25 điểm chạm / 10+ file** (chưa kể test). Guard WF-06/WF-12 tìm PSU bằng `=== assetId` / `includes('PSU')` nên đổi tên không vỡ guard — nhưng `requiredArchetypes` (highlight thiết bị trong guide), terminal, solver `archOf`, thumbnail, module registry, neural topology đều vỡ theo. Đổi tên là việc lớn, lợi ích vật lý bằng 0 (tên archetype không đi vào số đo hay chấm điểm nào).

### 6.2. Lý do sư phạm: tên cũ không sai

Catalog ghi rõ PSU là "Biến áp nguồn hạ áp một chiều (DC 3V–12V)… cấp điện cho Đèn chiếu sáng (1)" theo **SGK KHTN 9 Hình 8.12, Bài 8/9** (`mockCatalog.ts:1403–1445`) — danh tính sách giáo khoa của thiết bị này **là** nguồn của giá quang học. WF-05 tái dùng cùng một hộp nguồn vật lý làm nguồn DC cho mạch bóng đèn; sự không khớp nằm ở `requiredArchetypes` của WF-05 (đòi `'dc-power-supply'` — chuỗi chưa từng tồn tại), không nằm ở catalog. Sửa workflow (V35 mục 6, §4.2) là đủ; đổi tên catalog để chiều theo một chuỗi sai trong workflow là sửa ngược chiều.

---

## 7. Kiểm lại WF-04 sau V34 (góc chuyên môn)

### 7.1. Nhãn mới "đo tốc độ bằng đồng hồ bấm giây" — đã sạch, trừ 1 chỗ kể chuyện (S4)

- **Đã đúng:** title `:372` "Đo tốc độ chuyển động bằng đồng hồ bấm giây"; description `:375` ghi rõ máng/cổng chưa có + "Δt là thời gian bấm tay"; b.1 `:381` "(chưa có trong app)"; b.2 `:403–426` bỏ "chế độ A-B"/"cáp 5 chân", công thức $\Delta t = t_{\text{dừng}} - t_{\text{bắt đầu}}$; b.3 `:428–486` yêu cầu SPH-0001 (`:450–451`, fail s3e) + reason ghi rõ giới hạn; i18n vi `:371–381` / en `:365–375` đồng bộ s1a/s1b/s2b/s3d/s3e/s3f; không còn chuỗi "cổng quang" nào dạy sai (kiểm bằng grep toàn khối — mọi lần nhắc còn lại đều gắn "chưa có trong app", trừ reason pass s1b `:398` là nhánh không tới được, xem G6).
- **Còn sót:** 4 chỗ kể chuyện "thả viên bi… tới đích" — xem S4. Đây là chỗ dạy sai duy nhất còn lại của WF-04 sau V34.

### 7.2. Cảnh báo Δt ≤ 0,90 s (U95 ~29%) — ĐÚNG GUM (xem S6)

Tính lại từ code GUM thật (không bịa số): $u_{\text{rand}} = 0{,}45/(2\sqrt{3}) \approx 0{,}13$ s; $U_{95}(\Delta t) = 2u_{\text{rand}} \approx 0{,}26$ s; $U_{95}(v)/v = U_{95}(\Delta t)/\Delta t$ → 1 tick ≈ **58%**, 2 tick ≈ **29%**, 3 tick ≈ **19%**. Ngưỡng `≤ 0,90 s` = đúng 1–2 tick (vì `recordedTime` là bội số của 0,45 s). Cảnh báo ghi "≥ ~29%" là đúng theo GUM — với lưu ý duy nhất là đó là cận dưới (chưa kể phản ứng bấm tay), xem S6.

### 7.3. s = 0,50 m ghi "giả định theo đề bài" — ĐÃ ĐỦ TRUNG THỰC ở mức chữ, còn 1 việc lab

- **Đã đúng:** reason s3d/s3f (`:480`/`:482`, i18n `vi.ts:379–380`) ghi "(s = 0,50 m — giả định theo đề bài, chưa có máng để đo khoảng cách thật; Δt bấm tay…)"; comment GUM `:459` sửa "theo bố trí" → "giả định theo đề bài"; description `:375` + concept `:384`/`:432` đồng bộ. Học sinh đọc reason sẽ không tưởng s đã được đo.
- **Còn lại (việc lab, không phải việc code):** "theo đề bài" ám chỉ đề bài KHTN 7 Bài 9 — chưa đối chiếu SGK thật (doc V34 §6 đã liệt kê: "cần đối chiếu SGK"). Giữ mục #23 trong bảng giả định (§9) ở trạng thái mở cho tới khi có đối chiếu SGK. Không đổi số trong vòng này.

---

## 8. Kiểm lại WF-15 (~10 dòng, 4 file): phạm vi còn đúng

| Hạng mục | Địa chỉ mới (đo trong phiên này) | Trạng thái |
|---|---|---|
| b.1 ghi HCl | `ExperimentWorkflows.ts:1572` (instruction), `:1586` (hint s1b), `:1591` (hint s1c) | Còn nguyên — sửa → CH₃COOH 0,1 M |
| Description hứa 4 mẫu | `:1564` ("giấm ăn, nước chanh, nước xà phòng, nước cất" + "giấy quỳ, giấy pH vạn năng") | Còn nguyên — sửa cho khớp 3 mẫu thực |
| b.3 instruction "giấy quỳ" | `:1627` ("Đối chiếu màu sắc của giấy quỳ / giấy pH… Đỏ cam (Axit pH ~ 3)…") | Còn nguyên — bỏ "giấy quỳ", giữ "giấy pH" |
| Công thức b.3 | `:1629` ($\text{pH}_{\text{axit}} = 3.0$) | Còn nguyên — sửa → 2,90 |
| Nút chọn mẫu | `LabViewport3D.tsx:16076–16082` (`{ sampleKind: 'hcl', samplePh: 2.9 }`, nhãn `t('vp.u.phHcl')`) | Còn nguyên — sửa → `'ch3cooh'` |
| Union `sampleKind` | `src/domain/types.ts:393` (`'hcl' \| 'water' \| 'naoh'` — thiếu `'ch3cooh'`) | Còn nguyên — thêm `'ch3cooh'` (nếu không, tsc lỗi) |
| Key i18n | `src/i18n/vi.ts:1605` ("Axit HCl (pH 2,90)"), `src/i18n/en.ts:1600` ("HCl acid (pH 2.90)") | Còn nguyên — đổi → `phCh3cooh` |
| Guard b.3 (không đổi) | `:1631–1650`, presets `[2.9, 7.0, 11.5]`, dung sai ±0,05; label `:1646` đã ghi `'Axit CH₃COOH'` | Không cần đổi — chỉ kiểm `samplePh` bằng số, không đọc `sampleKind` |

**Kiểm chứng số học lại (ủng hộ CH₃COOH 0,1 M):** nhánh `'hcl'` 0,10 M điện li mạnh hoàn toàn → [H⁺] = 0,10 M → **pH = 1,0** (`ChemicalSolutionSolver.ts:181–185`) — không phải 2,90 (để HCl cho pH 2,90 thì nồng độ phải ≈ 1,3×10⁻³ M — không có chỗ nào ghi nồng độ đó). Nhánh `'ch3cooh'` (Ka = 1,75×10⁻⁵, C = 0,10 M, `:193–197`) → [H⁺] = √(Ka·C) ≈ 1,32×10⁻³ M → **pH ≈ 2,88 ≈ 2,90** — lệch preset 0,02, trong dung sai khớp mẫu ±0,05 của guard b.3. Công thức b.3 ghi 3,0 lệch preset 0,10 — **lớn hơn dung sai ±0,05 của chính guard** — nên sửa thành 2,90 (instruction `:1627` ghi "pH ~ 3" với dấu ~ là đúng; chỉ công thức ghi "= 3.0" là sai).

**Kết luận:** phạm vi còn đúng — **~10 dòng, 4 file** (workflow + `LabViewport3D.tsx` + `types.ts` + i18n vi/en), kèm kiểm `verify-i18n`. Không phát sinh gì mới. Nhánh solver `'hcl'` giữ nguyên (đúng hóa học cho HCl 0,1 M → pH 1,0; chỉ không phải mẫu của bài này).

---

## 9. Bảng giả định lab cập nhật (sau Vòng 34)

Mức ảnh hưởng tới **kết quả chấm**: **Cao** = làm sai điểm/số đo học sinh nhận; **Trung bình** = làm lệch số hiển thị nhưng guard vẫn phân biệt đúng/sai; **Thấp** = chỉ ảnh hưởng hiển thị/phụ. Các mục 1–29 giữ nguyên nội dung Phiên 04 (V34 không chạm các mục này) — chỉ ghi tóm tắt; mục có thay đổi ghi đầy đủ. **V34 không thêm giả định lab mới** (xem G4).

| # | Giả định | Vị trí | Nguồn hiện tại | Ảnh hưởng tới chấm | Cần lab xác nhận cái gì | Thay đổi |
|---|---|---|---|---|---|---|
| 1 | Điện trở bóng đèn SOC = 12 Ω | `src/domain/types.ts:385`; `AssemblySystem.ts:1826` | Giả định mô phỏng, status 'reported' | **Cao** | Điện trở bóng thật ở điện áp làm việc (bóng vonfram: R thay đổi theo nhiệt độ — R nguội chỉ ~1–2 Ω) | Không đổi. Ghi thêm (Phiên 05): cặp số b.4 cũ 6,0 V/0,50 A đúng số học với R = 12 Ω nhưng U = 6 V không có nguồn (xem N2) |
| 2 | R_A (ampe kế) = 0,01 Ω | `AssemblySystem.ts:846–847` | Giả định mô phỏng | Trung bình | R trong của ampe kế thật (thang 10 A) | Không đổi |
| 3 | R_V (vôn kế) = 10 MΩ | `AssemblySystem.ts:849` | Giả định mô phỏng | Thấp | R vào của vôn kế/đồng hồ vạn năng thật | Không đổi |
| 4 | Ngưỡng đèn sáng 2,5 V | `CircuitSolver.ts:15`; `AssemblySystem.ts:766` | Ngưỡng cứng tự đặt | **Cao** — quyết định pass/fail WF-13 b.1/b.3 (mạch 3 V nối tiếp không thể pass) | Điện áp bắt đầu thấy sáng của bóng thật + độ sáng theo U (nên thay bằng đường cong sáng liên tục) | Không đổi |
| 5 | Khối lượng GRD (kiềng + lưới) = 180 g | `mockCatalog.ts:3842` | Danh nghĩa, 'reported', "Vòng 13 — cần lab xác nhận" | Thấp | Cân kiềng + lưới thật | Không đổi |
| 6 | Trụ nhôm SLD: 66,25 g / 24,54 cm³ / ρ = 2,70 g/cm³ | `mockCatalog.ts:~596–598` | Minh họa ('illustrative') | **Cao** — quyết định pass/fail WF-09 b.2/b.3 (0,65 N; 24,5 ml) | Cân + đo thể tích trụ thật; ρ nhôm 2,70 là đúng lý thuyết nhưng số đo mẫu phải đo thật | Không đổi |
| 7 | Cốc BKR: 96 g (đề WF-01 ghi m_bì ≈ 85,0 g) | `mockCatalog.ts:~213`; WF-01 b.2 | Minh họa; hai số mâu thuẫn nhau | Trung bình | Cân cốc 250 ml thật; thống nhất một số | Không đổi |
| 8 | Khối lượng/kích thước danh nghĩa 10 asset Vòng 4 (NAC, STR, TWG-0001/0002, TUB, LIT, FLK, OVF 112 g, PHM 285 g, …) | `ASSETS_VONG4_C18_C19.md:48–49`; `mockCatalog.ts` | Danh nghĩa, chưa đối chiếu thiết bị thật | Trung bình | Cân + đo kích thước từng asset thật | Không đổi |
| 9 | r_sys = +1 (sai số hệ thống tương quan hoàn toàn giữa các lần đọc cùng dụng cụ) | `IsoGUMMetrologyEngine.ts:~516–531, ~658–680, ~932–936` | Giả định, "cần phòng lab xác nhận" | Trung bình | Đo lặp bằng cùng dụng cụ để ước lượng tương quan sai số hệ thống thật | Không đổi |
| 10 | Sai số hệ thống đĩa chia độ 360° = 0 | `IsoGUMMetrologyEngine.ts` (PROTRACTOR_360: instrumentalError 0) | Giả định, 'reported' | Trung bình | Kiểm tra đĩa thật (vạch có đều không, tâm có lệch không) | Không đổi |
| 11 | Công suất lửa đèn cồn P ≈ 350 W | `ExperimentWorkflows.ts:1099` | Số công bố trong đề, không rõ nguồn | **Cao** — mâu thuẫn với tốc độ đun sim (~1.395 W hiệu dụng) | Đo công suất hữu ích thật (đun 100 ml nước, đo thời gian sôi) | Không đổi |
| 12 | Tốc độ đun +1,5 °C/0,45 s; sôi ở đúng 100 °C | `src/App.tsx` (vòng đun) | Quy ước sim, không ghi nén thời gian | **Cao** | Thời gian đun sôi 100 ml nước thật bằng đèn cồn + lưới; nhiệt độ sôi theo áp suất địa phương | Không đổi |
| 13 | Tốc độ thoát hơi: có lá 0,4 ml/phút, không lá 0,02 ml/phút (mô phỏng) | `src/App.tsx` (vòng thoát hơi) | Số tự đặt, ghi rõ là mô phỏng rút gọn | Trung bình | Đo tốc độ thoát hơi thật của cành có lá/không lá dưới đèn 30 phút | Không đổi |
| 14 | Ngưỡng vỡ ống đong: 50 g / rơi 10 cm | `CognitiveNeuralEngine.ts:227–228` | Ngưỡng sư phạm tự đặt | Thấp | Thử nghiệm va chạm thật hoặc ghi rõ "ngưỡng sư phạm, không phải ngưỡng vật lý" | Không đổi |
| 15 | Khuấy 10 s là đủ (WF-10 b.3) | `ExperimentWorkflows.ts` WF-10 b.3 | Ngưỡng tự đặt | Trung bình | Thời gian khuấy tan hết 10 g NaCl trong 90 ml nước thật | Không đổi |
| 16 | Chiết suất thủy tinh n = 1,50 (danh nghĩa) | `ExperimentWorkflows.ts` WF-07 b.2/b.3 | Giá trị làm tròn SGK | Thấp | Đo n của bản bán nguyệt thật (hoặc ghi "danh nghĩa") | Không đổi |
| 17 | Khối lượng riêng nước = 1,00 g/ml ở 20 °C (WF-01 b.4, WF-09, WF-10) | Nhiều guard (ml ↔ g) | Gần đúng (thật 0,9982 g/ml ở 20 °C) | Thấp | Không cần đo lại; chỉ cần ghi rõ giả định trong reason | Không đổi |
| 18 | Nguồn PSU thật "chỉ có 4 nấc 3/6/9/12 V" | `ExperimentWorkflows.ts` WF-12 b.3 instruction | Khẳng định về thiết bị thật, không rõ nguồn | Thấp | Kiểm tra nguồn DC thật trong phòng lab | Không đổi. Ghi thêm (Phiên 05): nấc 6 V là tiền đề duy nhất khiến cặp số b.4 cũ (6,0 V/0,50 A) có nghĩa — xem N2 + §5.2(d) |
| 19 | Dấu chiều xoay tay HAND_ROTATE_SIGN = −1 | `src/hand-tracking/handMath.ts:1449` | Ước lượng ban đầu, "cần kiểm bằng tay thật" | Trung bình | Kiểm bằng tay thật sau merge (đổi 1 hằng số nếu ngược) | Không đổi |
| 20 | Các hằng số mapping tay (log 0,63; vùng chết 0,05; nhảy cỡ 25%/khung; \|n_z\| ≥ 0,5; tỉ lệ [0,4, 2,5]; ổn định 5%; 3 khung mở lại; s_ref mặc định 0,19×videoWidth) | `src/hand-tracking/handMath.ts` (GĐ1/GĐ2) | Heuristic chưa hiệu chỉnh bằng tay thật | Thấp (về chuyên môn) | Hiệu chỉnh bằng tay thật nhiều cỡ tay (học sinh lớp 6–9 tay nhỏ hơn người lớn) | Không đổi |
| 21 | ĐCNN sim đồng hồ 0,45 s; ĐCNN ray quang 1 cm; vạch đĩa 5° | `IsoGUMMetrologyEngine.ts` TT38 (SIM_DIGITAL_STOPWATCH, OPTICAL_BENCH_RAIL_100CM, PROTRACTOR_360) | 'reported', chưa có số liệu lab | Trung bình | Đo/đối chiếu dụng cụ thật trong phòng lab | Không đổi |
| 22 | Điện trở mẫu RES = 10 Ω; biến trở 0–20 Ω | `mockCatalog.ts:3641–3652` (RES), `:3716–3727` (RHE) | Danh nghĩa catalog | Thấp | Đo điện trở thật bằng đồng hồ vạn năng | Không đổi |
| 23 | Khoảng cách cổng quang s = 0,50 m; máng + cổng quang tồn tại trong app | `ExperimentWorkflows.ts:375–401` (WF-04) | Không có asset nào — giả định sai ngay từ đầu | **Cao** — b.1 không bao giờ pass trong app thật | Bổ sung asset máng + 2 cổng quang thật (kích thước, khoảng cách lắp được) hoặc đổi đề bài | **Cập nhật (V34 — đã xong ở mức chữ):** s = 0,50 m nay ghi rõ là "giả định theo đề bài" trong description/reason/comment GUM; còn mở: đối chiếu SGK KHTN 7 Bài 9 để xác nhận 0,50 m có đúng đề bài không |
| 24 | Công tắc K và ampe kế rời tồn tại trong app (WF-05) | `ExperimentWorkflows.ts:489–573` (WF-05) | Không có asset nào — giả định sai ngay từ đầu | **Cao** — b.2/b.4 không bao giờ pass trong app thật | Bổ sung asset công tắc (+ ampe kế rời nếu muốn giữ thiết kế WF-05 gốc, hoặc chuyển sang dùng AMP-0001/VOL-0001) | **Cập nhật (Phiên 05):** ampe/vôn kế rời đã có (AMP-0001/VOL-0001/DMM-0001, cùng archetype `digital-multimeter`) — chỉ còn thiếu công tắc **kèm cơ chế đóng/mở** (xem N1/N3). Đóng mục này khi V35 xong |
| 25 | Vòng 31: verdict lưới tay dùng cùng ngưỡng snap chuột (XZ < 5 cm, y = 0,093 m) + điểm đáp dự đoán = điểm buông + releaseDrift | `src/three-runtime/gauzeSnap.ts`; `src/hand-tracking/handSession.ts` | Ngưỡng snap 5 cm / cao độ 0,093 m là quy ước sim (Vòng 14); `releaseDrift` là ước lượng quán tính trong sim | Thấp | Kiểm bằng tay thật sau merge: snap 5 cm có vừa tay không; buông thấp hơn mặt lưới thì cốc "nhảy lên" 0,093 m có giật không | Không đổi |
| 26 | Module PHM (và 20 module khác) được nạp qua fetch `/libraries3DLab/library-index.json` lúc khởi động | `HtmlEquipmentModuleRegistry.ts:592–608, :695–750` | Cơ chế runtime, im lặng khi fetch lỗi | Trung bình | Xác nhận bản deploy phục vụ đủ thư mục `public/libraries3DLab`; thêm báo lỗi khi fetch thất bại | Không đổi |
| 27 | Công thức thị sai meniscus ΔV = πR³tanθ với R = 13,5 mm | `src/domain/cognitiveTopology.ts` (`meniscus_parallax`) | R khớp bán kính trong suy ra từ catalog — CYL-0001: Ø ngoài thân ống 32 mm, chân đế 65 mm; R = 13,5 mm ⇔ Ø trong 27 mm ⇔ thành ống dày ~2,5 mm | Thấp — chỉ nằm trong gợi ý Socratic, không quyết định điểm bước | Xác nhận độ dày thành ống đong thật (~2,5 mm?) để chốt R; nếu thành dày khác thì sửa R trong preset | Không đổi |
| 28 | Nhiệt độ ngọn lửa đèn cồn 600–800 °C | `src/domain/cognitiveTopology.ts` (`microscope_near_fire`) | Ước lượng trong preset Socratic, chưa ghi nguồn | Thấp | Đối chiếu tài liệu an toàn lab (ngọn lửa cồn thường được ghi ~800 °C trở lên ở vùng nóng nhất) | Không đổi |
| 29 | Mô hình nhiệt ETF trong `MultiPhysicsCouplingBus`: đốt điện 12 V / R = 2 Ω (~72 W), 150 g nước, hiệu suất 0,88, nhiệt dung cốc 80 J/K, bán kính cốc 35 mm, h = 18 W/(m²·K) | `src/core-physics/MultiPhysicsCouplingBus.ts:152–161` (hằng số), `:383–410` (đạo hàm nhiệt) | Hằng số tự đặt trong code, không rõ nguồn; mô hình chạy thật mỗi khung hình nhưng **không nối với vòng đun WF-11** (100 ml, đèn cồn, +1,5 °C/450 ms) | Trung bình — không sai điểm trực tiếp (guard WF-11 đọc vòng App), nhưng là bộ giả định thứ hai cho cùng hiện tượng "đun nước" | Xác nhận hoặc ghi rõ: mô hình ETF phục vụ thí nghiệm nào (đốt điện, không phải WF-11); nếu dùng cho WF-11 thì thống nhất với vòng App (100 ml, đèn cồn) | Không đổi |
| 30 | Đường kính viên bi SPH-0001: summary ghi Ø28 mm, dimensions ghi Ø20 mm ('verified'), boundingBox 0,020 m | `src/data/mockCatalog.ts:640–665` (SPH-0001) | Mâu thuẫn nội bộ catalog; 28 mm có vẻ lẫn với khẩu độ ống đong Ø28 mm trong ghi chú dimensions | Thấp — đường kính bi không đi vào $v = s/\Delta t$; chỉ ảnh hưởng hiển thị | Đo viên bi thép thật (Ø20 mm hay Ø28 mm); thống nhất một số (phía Ø20 mm đã 'verified') | **Cập nhật (V34 — đã xong ở mức chữ):** summary đã sửa thành Ø20 mm (`:643`), khớp dimensions `verified` + boundingBox 0,020 m. Còn mở: đo viên bi thật để xác nhận Ø20 mm |
| 31 | ĐCNN đồng hồ STW-0001: catalog `measurementMetadata.leastCount` ghi 0,01 s 'verified', ĐCNN sim là 0,45 s | `src/data/mockCatalog.ts:3015–3035` (STW-0001) vs `src/core-physics/IsoGUMMetrologyEngine.ts:164–171` (SIM_DIGITAL_STOPWATCH 0,45 s) | Mâu thuẫn nội bộ: tên + summary STW đã sửa đúng từ Vòng 15 (sim 0,45 s), metadata chưa sửa | Trung bình — guard hiện dùng entry GUM nên chưa sai điểm; bẫy cho code/vòng sau đọc `leastCount` từ catalog | Ghi rõ 0,01 s là phần cứng thật, 0,45 s là độ phân giải trong mô phỏng | **Cập nhật (V34 — đã xong ở mức chữ + trả lời câu hỏi nguồn, Phiên 05):** `leastCount` nay có notes "Độ phân giải phần cứng thật; độ phân giải trong mô phỏng là 0,45 s/tick (xem SIM_DIGITAL_STOPWATCH)" (`mockCatalog.ts:3020`). **Nguồn của số 0,01 s:** entry `DIGITAL_STOPWATCH_001S` trong `IsoGUMMetrologyEngine.ts:156–162` (leastCount 0,01, instrumentalError 0,02, equipmentCodeTT38 `'TB-KHTN-11'`) — entry này **không có trường `status`** (khác entry SIM có `status: 'reported'`), và không có biên bản đo đồng hồ thật của trường đi kèm. Kết luận: 0,01 s là **giả định theo mã thiết bị TT38 — cần xác nhận** (đo/đối chiếu đồng hồ bấm giây thật trong phòng lab), không phải số đã đo. Giữ mục mở |
| 32 | **MỚI (Phiên 05) — Công tắc K (khóa đóng ngắt) cho WF-05: kích thước, khối lượng, kiểu tác động (gạt/bấm/vặn), điện trở tiếp xúc, dòng định mức** | Chưa có asset — V35 tạo mới (đề xuất `OL3D-EQP-SWT-0001`, archetype `'switch-spst'`) | Chưa có nguồn nào — mọi số catalog V35 ghi cho công tắc đều là danh nghĩa | Trung bình — kích thước sai thì model/terminal lệch vị trí nối dây ở V40; điện trở tiếp xúc sai thì U/I bước 2 lệch | Đo/kiểm tra công tắc thật trong phòng lab (hoặc ghi rõ "danh nghĩa" nếu trường chưa có công tắc rời và dùng công tắc trên hộp pin/nguồn thay thế) | **Mới (Phiên 05)** |

**Tác động của Vòng 34 lên bảng giả định:** V34 **không thêm giả định lab mới** — chỉ làm rõ chữ ở #23 (s là giả định), #30 (Ø20 mm), #31 (phân biệt phần cứng/sim). Không mục nào trong bảng bị đóng hẳn ở mức lab (các mục "đã xong ở mức chữ" vẫn còn mở ở mức đo thật).

---

## 10. Kế thừa Phiên 04 (không rà lại chi tiết trong phiên này) + hạn chế của báo cáo

**Kế thừa, còn nguyên (V34 không chạm guard/solver ngoài WF-04 — doc V34 §2.6):** WF-11 đun nóng + preset + công suất 3 số (Phiên 04 §1.3); WF-01 b.1 `find` quá rộng (S8); nhóm guard 2.1–2.8 + WF-13 Kirchhoff (S9); rubric C-20 cơ chế trừ điểm (S10 — đã duyệt, không đổi số); hai mô hình nhiệt song song (S11). Các mục này giữ nguyên hạng và vị trí backlog Phiên 04 §2; Phiên 05 không hạ mức hay đóng mục nào trong nhóm này vì không đọc lại từng guard chi tiết.

**Ưu tiên sửa (theo góc chuyên môn — để AI Điều hành quyết định vòng tiếp theo):**

1. **WF-05 bước 1 (V35 + checklist §4.2)** — workflow không hoàn thành được trong app thật; số bịa trong code; không có test bao phủ. Làm được ở local trong 1 vòng.
2. **WF-15 tên chất (~10 dòng, 4 file)** (§8) — sửa phía b.1 thành CH₃COOH 0,1 M. Làm được ở local, nhanh nhất trong nhóm nghiêm trọng (sau V35 theo Phiên 04 §4).
3. **WF-04 "thả… tới đích" (S4) + cụm GUM phản ứng bấm tay (S6)** — 5 dòng text, làm cùng vòng code gần nhất chạm WF-04 hoặc vòng doc V37.
4. **WF-11 đun nóng + preset + công suất** — tách 3 vòng nhỏ như Phiên 04.
5. **WF-01 b.1 + rà soát `!== false`** — 1–2 dòng + rà soát toàn bộ guard.
6. **Nhóm 2.1–2.8 + WF-13** — mỗi mục 1 vòng, sửa reason/instruction cho trung thực trước, mô hình vật lý sau.
7. **Rubric C-20 — cơ chế, không đổi số** — cần thiết kế nút "xem gợi ý" chủ động + event riêng trước khi đổi cơ chế trừ.
8. **WF-05 bước 2 (V40)** — cần thiết kế trước (4 câu hỏi §5.2), rồi mở rộng solver + viết lại guard.

**Không thuộc phạm vi chuyên môn (để AI Kỹ thuật/Ứng dụng):** hiệu năng, chunk, FPS/trễ tay, WCAG, i18n (trừ key `phHcl` thuộc về sửa WF-15 và `guard.wf04/wf05` thuộc về sửa V34/V35), deploy/merge, máy yếu, ánh sáng lớp học.

**Hạn chế của báo cáo này:** tôi không chạy app bằng tay thật/camera thật nên không kiểm chứng được cảm giác tay, hay nút preset pH có bấm được trong UI thật không; tôi không đối chiếu SGK thật cho INT-11 và cho s = 0,50 m (KHTN 7 Bài 9) trong phiên này; tôi không rà lại chi tiết từng guard nhóm 2.1–2.10, WF-11, rubric C-20 trong phiên này (kế thừa Phiên 04 — V34 không chạm guard/solver ngoài WF-04 nên việc kế thừa là có cơ sở); tôi không kiểm chứng bằng chạy thử rằng `meterWiring.topology` phân loại đúng cho mạch WF-05 (chưa có công tắc để nối dây thật — chỉ suy từ code `classifyEdgeTopology` tổng quát trên `componentNets`); mọi số liệu trong báo cáo đều lấy từ code/doc đã đọc hoặc tính lại và ghi rõ cách tính (pH HCl 0,1 M = 1,0; pH CH₃COOH 0,1 M ≈ 2,88; U95(Δt) ≈ 0,26 s → U95(v) ~58% ở 1 tick, ~29% ở 2 tick, ~19% ở 3 tick; PSU mặc định 12 V → I = 1,0 A với R = 12 Ω; 52 assetId riêng biệt); không bịa số liệu nào khác. Ba đính chính mới so với Phiên 04: (i) `isClosed` là hai trường khác nhau (N3); (ii) `requiredArchetypes` WF-05 là 4 chết / 5 chuỗi, không phải 4/4 (S3); (iii) số dòng WF-15 trôi +7–9 sau V34 (G5/S5).

— AI Chuyên môn, Hội đồng AI OpenLab 3D, Phiên 05, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.
