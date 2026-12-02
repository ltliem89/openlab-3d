# VÒNG 35 — WF-05 BƯỚC 1: CÔNG TẮC K + CƠ CHẾ ĐÓNG/MỞ + GUARD TÌM ĐÚNG ASSETID THẬT + XÓA SỐ BỊA 6,0 V / 0,50 A

**Ngày:** 2026-11-27
**Quyết định:** Hội đồng AI Phiên 05 §3 (Vòng 35 = WF-05 bước 1, theo checklist 10 mục Chuyên môn §4.2 + 2 đính chính bắt buộc Đ1/Đ2); parent đã đọc code thật và QUYẾT 5 câu hỏi cuối.
**Trạng thái:** triển khai + kiểm định xong ở tầng logic (bản sao chạy thử local), chưa lên web.
**V35 không chấm đúng mạch — b.2/b.3/b.4 mới chỉ kiểm tra hiện diện + trạng thái khóa; chấm đúng cách mắc dây/thang đo/U/I là bước 2 (V42).**

## 0. Quyết định của parent (5 câu, đã chốt — làm theo đúng)

1. **Tên asset công tắc:** `OL3D-EQP-SWT-0001`, archetype `'switch-spst'` (khớp chuỗi guard đang tìm; chưa tồn tại; không có builder công tắc rời nào — tạo asset mới theo mẫu asset đơn giản nhất trong catalog).
2. **Vị trí toggle đóng/mở khóa K:** **quick-action trong viewport** (theo mẫu `toggle-burner-flame` của đèn cồn), KHÔNG phải nút trong inspector.
3. **Wording reason b.4:** chỉ ghi **"Khóa K đã đóng — U/I chưa đo ở bước này"**, KHÔNG khẳng định "bóng sáng".
4. **Terminal cho khóa K:** **để V42** (bước 2), KHÔNG làm trong V35.
5. **Archetype PSU:** **GIỮ `'optical-power-supply'`** (không đổi tên — ~25 điểm chạm, tên cũ đúng theo SGK KHTN 9 Hình 8.12; lỗi nằm ở `requiredArchetypes` của WF-05, sửa workflow là đủ).

## 1. Thay đổi theo checklist 10 mục (Chuyên môn §4.2)

### 1.1 Asset công tắc mới (mục 1)

- `src/data/mockCatalog.ts:3952–4026` — entry `OL3D-EQP-SWT-0001` (slug `cong-tac-dong-ngat-khoa-k`, tên vi "Công tắc đóng ngắt (khóa K)", category `electrical-equipment`, archetype `'switch-spst'`, modelUri `procedural://switch-spst`, bbox 0,08 × 0,035 × 0,05 m, khối lượng 120 g). Mọi số kích thước/khối lượng/chất liệu đều ghi `status: 'reported'`, methodRef "Vòng 35 — giá trị danh nghĩa, cần phòng lab xác nhận" — **giả định #32 mới** trong bảng giả định lab (kích thước, khối lượng, kiểu tác động gạt/bấm/vặn, điện trở tiếp xúc, dòng định mức đều chưa có nguồn nào).
- `src/domain/types.ts:137` — thêm `'switch-spst'` vào union `ProceduralArchetype`.
- `src/three-runtime/ProceduralLabModels.ts:5885–5931` — builder mới `case 'switch-spst'`: đế bakelit 80×50 mm + 2 cực đồng + cần gạt quay quanh trục ở cực trái (node `'lever-pivot'`, cần gạt + núm); mặc định vẽ ở trạng thái MỞ (khớp khởi tạo `isClosed: false`).
- `src/three-runtime/ProceduralLabModels.ts:8647–8656` — `applyEquipmentState` xoay `'lever-pivot'` theo `instanceState.isClosed` (MỞ: 0,6 rad ≈ 34°; ĐÓNG: 0,02 rad). **Lưu ý vị trí:** block này đặt NGOÀI nhánh bình chứa (section 2, `ProceduralLabModels.ts:8528–8660`) — lần chèn đầu đặt nhầm vào trong nhánh đó, `tsc` báo `TS2367` vì `arch` đã bị thu hẹp về 8 archetype bình và `'switch-spst'` không bao giờ vào được; đã dời ra ngoài, `tsc` exit 0.
- `src/components/common/EquipmentThumbnailSvg.tsx:1229–1242` — thumbnail SVG cho `'switch-spst'` (đế + 2 cực + cần gạt + chữ K), để khay thiết bị không hiện ô trống.

### 1.2 Cơ chế đóng/mở khóa K (mục 2 — S4, bắt buộc)

- `src/three-runtime/LabViewport3D.tsx:267` — thêm `'toggle-switch'` vào union `QuickLabActionType`.
- `src/three-runtime/LabViewport3D.tsx:16193–16212` — nút quick-action cho archetype `'switch-spst'`, nhãn đổi theo trạng thái qua `t('vp.u.switchClose')` / `t('vp.u.switchOpen')`, gọi `onQuickLabAction('toggle-switch', instanceId)`.
- `src/App.tsx:5398–5427` — nhánh handler `toggle-switch` trong `handleQuickLabAction` (ngay sau nhánh `toggle-burner-flame`): flip `instanceState.isClosed`, tăng `sceneRevision`, phát âm `mechanical-click`, notify "Đã đóng khóa K … — U/I chưa đo ở bước này." / "Đã mở khóa K … — mạch hở, an toàn để cắm nối."
- `src/App.tsx:1283` — khởi tạo `assetInitState.isClosed = false` cho `OL3D-EQP-SWT-0001` khi đặt lên bàn (mẫu `isPoweredOn: false` ở `:1264`).

### 1.3 Đính chính bắt buộc Đ1 — phân biệt hai trường `isClosed`

Có hai trường tên `isClosed`, khác chủ thể, khác ngữ nghĩa — **không được nối nhầm**:

| Trường | Chủ thể | Ai ghi | Ai đọc |
|---|---|---|---|
| (i) `PSU.instanceState.wiredCircuit.isClosed` | Mạch nối dây đã kín chưa (solver tính) | `solveWiredCircuit` → stamp `AssemblySystem.ts:1803` + `App.tsx:1927` | Guard WF-12 (`ExperimentWorkflows.ts:1222/:1252/:1297`) |
| (ii) `switch.instanceState.isClosed` | Khóa K đang đóng hay mở (người học bấm toggle) | **Toggle quick-action `toggle-switch` mới (V35)**; khởi tạo `false` | **Guard WF-05 b.4 (`ExperimentWorkflows.ts:580`) + b.1 (`:521`)** |

- `src/domain/types.ts:369–378` — khai báo tường minh `isClosed?: boolean` trên `instanceState` kèm comment phân biệt hai trường (trước V35 trường này chỉ tồn tại nhờ index signature `[key: string]: any`, không có chỗ nào ghi).
- Nối nhầm hai trường thì b.4 vẫn chết: mạch WF-05 không có RHE/RES nên `wiredCircuit.isClosed` luôn `false` (backbone solver hardcode PSU+→RHE→RES→PSU−). Script verify assert b.4 pass không phụ thuộc `wiredCircuit.isClosed` của PSU (xem §3.4).

### 1.4 Guard b.1 (mục 3 — S1)

`src/experiments/ExperimentWorkflows.ts:509–524` — `requiredArchetypes` `['optical-power-supply', 'switch-spst']`; guard tìm bằng `===` assetId thật (`OL3D-EQP-PSU-0001`, `OL3D-EQP-SWT-0001`); yêu cầu PSU **và** công tắc tồn tại **và** khóa đang MỞ (`isClosed !== true`):

- Thiếu PSU → fail `s1a` (giữ nguyên).
- Thiếu công tắc → fail **`s1d` mới** ("Chưa có công tắc (khóa K) trên bàn", hint "Đặt công tắc (khóa K) lên bàn").
- K đang đóng → fail **`s1c` mới** ("Khóa K đang đóng — mở khóa K trước khi cắm nối", hint "Mở khóa K trước khi cắm nối").
- Pass `s1b` mới: "Nguồn điện và khóa K đã sẵn sàng — khóa K đang mở, an toàn để cắm nối" (bỏ câu cũ "Nguồn điện và công tắc đã sẵn sàng ở trạng thái an toàn" — câu cũ pass cả khi không có công tắc nào).

### 1.5 Guard b.2/b.3 (mục 4 — S2/S3)

- b.2 (`:526–545`): `requiredArchetypes` `['digital-multimeter', 'incandescent-lamp-socket']`; tìm bằng `=== 'OL3D-EQP-AMP-0001'` / `=== 'OL3D-EQP-SOC-0001'` (AMP/VOL/DMM-0001 chung archetype `'digital-multimeter'` nên không phân biệt bằng archetype hay mảnh assetId). Reason pass `s2b` mới: "Đã có đủ dụng cụ trên bàn (ampe kế và bóng đèn) — chưa kiểm tra cách mắc dây/thang đo" (bỏ khẳng định cũ "Ampe kế đã mắc nối tiếp với bóng đèn").
- b.3 (`:547–562`): `requiredArchetypes` `['digital-multimeter']`; tìm bằng `=== 'OL3D-EQP-VOL-0001'`. Reason pass `s3b` mới: "Đã có đủ dụng cụ trên bàn (vôn kế) — chưa kiểm tra cách mắc dây/thang đo" (bỏ khẳng định cũ "Vôn kế đã mắc song song với tải bóng đèn").

### 1.6 Guard b.4 + xóa số bịa (mục 5 — N2)

- Công thức b.4 (`:569`): `$U = 6.0\text{ V}, I = 0.50\text{ A} \implies R = 12\,\Omega$` → `$K\ \text{dong} \implies \text{mach kin}$` (chỉ khẳng định mạch kín, không có U/I số; viết không dấu trong `\text{}` theo quy ước sẵn có của khối WF-05).
- Guard b.4 (`:571–583`): tìm công tắc/bóng bằng `===` assetId thật; reason pass `s4c` mới đúng câu parent đã quyết: **"Khóa K đã đóng — U/I chưa đo ở bước này"** (bỏ "Mạch kín: Bóng đèn sáng rực rỡ, $U = 6.0\text{ V}$, $I = 0.50\text{ A}$"). Hai số cũ sai cả hai tầng: không có nguồn đo nào, và mâu thuẫn mặc định PSU 12 V của chính app (với R = 12 Ω thì I phải là 1,0 A, không phải 0,50 A).
- Khối WF-05 không còn chuỗi `6.0` / `0.50` / `0,50` nào (script assert).

### 1.7 `requiredArchetypes` (mục 6 — S3)

| Bước | Trước V35 | Sau V35 |
|---|---|---|
| b.1 | `'dc-power-supply'` (chết), `'switch-spst'` | `'optical-power-supply'` (**giữ tên cũ**, quyết định parent câu 5), `'switch-spst'` |
| b.2 | `'ammeter-dc'` (chết), `'incandescent-lamp-socket'` | `'digital-multimeter'`, `'incandescent-lamp-socket'` |
| b.3 | `'voltmeter-dc'` (chết) | `'digital-multimeter'` |
| b.4 | `'switch-spst'` | `'switch-spst'` (không đổi) |

Trước V35: 4/5 chuỗi chết (chỉ `'incandescent-lamp-socket'` sống). Sau V35: 0 chuỗi chết — mọi `requiredArchetypes` của WF-05 đều khớp archetype thật trong catalog (script assert qua tập archetype catalog).

### 1.8 i18n vi+en (mục 7)

- `src/i18n/vi.ts:383–395` / `src/i18n/en.ts:377–389` — khối `guard.wf05` đồng bộ 11 key (`s1a/s1b/s1c/s1d/s2a/s2b/s3a/s3b/s4a/s4b/s4c`; thêm mới `s1c`, `s1d`; sửa `s1b/s2b/s3b/s4c`). Tổng số key guard trong bảng: 193 → **195**.
- `src/i18n/vi.ts:1586–1587` / `src/i18n/en.ts:1581–1582` — key mới `vp.u.switchClose` ("Đóng khóa K" / "Close switch K") + `vp.u.switchOpen` ("Mở khóa K" / "Open switch K") cho nút quick-action.

### 1.9 Script verify mới (mục 8)

`scripts/verify-vong35-wf05-step1.ts` — **93 PASSED, 0 FAILED** (xem §3). Gồm: §0 quét dead-asset, §1 asset, §2 guard b.1, §3 guard b.2/b.3, §4 guard b.4 + Đ1, §5 requiredArchetypes, §6 i18n, §7 cơ chế toggle, §8 hồi quy, §9 doc.

**Quét dead-asset toàn bộ guard (tái dùng script V34):** catalog **53** assetId (52 + SWT-0001); mẫu `includes()` riêng biệt **18** (27 trước V35 − 8 mẫu WF-05 chuyển sang `===`: AMM, BAT, KEY, LMP, SOC, SWT, VOL, VMT); chuỗi chết còn **8**: GAT, OVR, PHO, RAL, SPG, TIM, TMR, TRK (OVR vẫn chỉ trong 1 dòng comment — tripwire); check `=== 'OL3D-…'` riêng biệt **30** (29 + SWT-0001), tất cả đều tồn tại trong catalog. **Đính chính so với kỳ vọng trong biên bản Phiên 05 §3 mục 8:** biên bản viết "BAT/LMP/VMT còn chết nhưng vô hại nhờ vế còn lại" — kỳ vọng đó giả định guard WF-05 giữ `includes()` ở b.1/b.2; V35 dùng `===` cho cả 5 assetId theo chỉ đạo của parent nên các mẫu BAT/LMP/VMT **không còn tồn tại trong code** (không phải "còn chết mà vô hại"). Tập chết thực tế sau V35 là 8 chuỗi trên, không còn BAT/LMP/VMT/MET/KEY/AMM/SWT.

**Các script cũ khóa đếm 52 đã cập nhật theo (số check không đổi):** `scripts/verify-vong4-guards.ts` (52→53), `scripts/verify-vong6-xapi-gum.ts` (52→53), `scripts/verify-vong13-heater-asset.ts` (52→53), `scripts/verify-vong34-wf04-honest.ts` §0 (52→53, 27→18 mẫu includes, 15→8 chuỗi chết, 29→30 check `===`), `scripts/verify-i18n.ts:277` (số key guard 193→195).

### 1.10 Mục doc có tên (mục 9) + câu giới hạn (mục 10)

Chính tài liệu này. **V35 không chấm đúng mạch — b.2/b.3/b.4 mới chỉ kiểm tra hiện diện + trạng thái khóa; chấm đúng cách mắc dây/thang đo/U/I là bước 2 (V42).** Học sinh pass b.1–b.4 sau V35 mới chỉ chứng tỏ đã đặt đủ dụng cụ + đóng/mở khóa đúng quy trình an toàn, chưa chứng tỏ đã mắc dây đúng hay đo đúng số.

## 2. Địa chỉ các file V35 chạm (đọc thật, không sao chép từ doc vòng trước)

| File | Dòng (sau V35) | Nội dung |
|---|---|---|
| `src/domain/types.ts` | :137, :369–378 | `'switch-spst'` trong union; trường `isClosed` + comment Đ1 |
| `src/data/mockCatalog.ts` | :3952–4026 (assetId :3955) | Entry `OL3D-EQP-SWT-0001` |
| `src/three-runtime/ProceduralLabModels.ts` | :5885–5931, :8647–8656 | Builder `case 'switch-spst'`; xoay `lever-pivot` theo `isClosed` |
| `src/experiments/ExperimentWorkflows.ts` | :489–583 (WF-05) | Guard b.1–b.4 + `requiredArchetypes` + công thức b.4 |
| `src/i18n/vi.ts` | :383–395, :1586–1587 | `guard.wf05` (11 key) + `vp.u.switchClose/switchOpen` |
| `src/i18n/en.ts` | :377–389, :1581–1582 | Như trên, bản en |
| `src/App.tsx` | :1283, :5398–5427 | Khởi tạo `isClosed: false`; nhánh `toggle-switch` |
| `src/three-runtime/LabViewport3D.tsx` | :267, :16193–16212 | `'toggle-switch'` trong union; nút quick-action công tắc |
| `src/components/common/EquipmentThumbnailSvg.tsx` | :1229–1242 | Thumbnail `'switch-spst'` |
| `src/hand-tracking/handSession.ts` | :209, :942 | Comment `App.tsx:1733` (xem §4) |
| `scripts/verify-vong35-wf05-step1.ts` | mới | Script verify V35 (93 PASSED runtime — đính chính V37, TQ-07-S-3: "(88 check)" cũ sai; đếm tĩnh `grep -c "check("` = 83 gồm cả helper) |
| `scripts/verify-vong34-wf04-honest.ts` | §0, §6, header | Cập nhật khóa đếm + số dòng dời (xem §4) |
| `scripts/verify-vong4-guards.ts`, `scripts/verify-vong6-xapi-gum.ts`, `scripts/verify-vong13-heater-asset.ts`, `scripts/verify-i18n.ts:277` | — | Khóa đếm 52→53; key guard 193→195 |

## 3. Kiểm định (chạy thật, số thật)

### 3.1 Script mới V35 — 93 PASSED, 0 FAILED

`npx tsx scripts/verify-vong35-wf05-step1.ts` → **93 PASSED, 0 FAILED**. Các assert đáng chú ý:

- **b.1:** bench trống → s1a; chỉ PSU → s1d; PSU + K đóng → s1c + hint; PSU + K mở → pass s1b; `isClosed` chưa set → pass (mặc định mở).
- **b.2/b.3:** DMM-0001 **fail** b.2 và b.3 (chứng tỏ `===` phân biệt được DMM với AMP/VOL dù chung archetype); VOL-0001 fail b.2; AMP-0001 fail b.3.
- **b.4 + Đ1:** K đóng → pass s4c với reason đúng từng chữ đã quyết; K đóng + `PSU.wiredCircuit.isClosed = false` → **vẫn pass**; K mở + `PSU.wiredCircuit.isClosed = true` → **vẫn fail s4b** — b.4 chỉ đọc trường khóa K, không đọc trường mạch nối dây.
- **i18n:** `translate('vi', 'guard.wf05.*')` tái hiện đúng `reasonVi` cho s1b/s1c/s1d/s2b/s3b/s4c; en không rỗng; key vi/en khớp nhau.

### 3.2 Hồi quy (trong script V35 §8)

| Script | Kết quả |
|---|---|
| `verify-vong34-wf04-honest` | **89 PASSED, 0 FAILED** |
| `verify-vong15-gum-remaining` | **82 PASSED, 0 FAILED** |
| `verify-vong32-rotate-race` | **89 PASSED, 0 FAILED** |
| `verify-vong33-a2-shelf` | **73 PASSED, 0 FAILED** |
| `verify-i18n` | **256 PASSED, 0 FAILED, 2 SKIP** |

### 3.3 tsc + build + battery toàn bộ

- `npx tsc --noEmit` → **exit 0**.
- `npm run build` → **exit 0**; chunk chính `dist/assets/index-*.js` = **1.001.703 B** (trần 1.048.576 B, dư **46.873 B** = 4,47%; +3.933 B so với Vòng 34 là 997.770 B).
- Toàn bộ battery `scripts/verify-*.ts` → **71/71 script exit 0, 0 FAIL** (chạy thật toàn bộ; tổng PASSED trích dẫn theo cách đã chốt Phiên 02: chỉ "71/71 script exit 0, 0 FAIL" + số PASSED định dạng chuẩn nếu đếm được — không dùng 3.049/3.103).

## 4. Đính chính kèm theo (đọc code thật, không giấu)

### 4.1 Range reconcile kệ dời +1 do V35 — nay là 1732–1762

V35 thêm **1 dòng** khởi tạo `isClosed` ở `App.tsx:1283` — phía trên nhánh reconcile kệ — nên mọi địa chỉ sau dòng đó dời +1:

- Nhánh reconcile kệ nay là **`App.tsx:1732–1762`**: comment mở đầu `:1732`, `if (inst.instanceState.attachmentSlot === 'shelf')` tại `:1733`, object literal đóng `:1761`, `}` đóng `if` tại `:1762`. Đã đọc tới dấu `}` đóng để xác minh (theo quy tắc TQ-S-3), không sao chép range cũ.
- `case 'commit-slot':` trong `App.tsx` nay ở **`:2709`** (trước V35 là `:2708`).
- Hệ quả: range `1731–1761` mà biên bản Phiên 05 §1.3.2/§7.8 tuyên bố là "chuẩn" **đúng ở thời điểm Phiên 05 nhưng đã lỗi thời sau V35** — không phải biên bản sai lúc viết, mà V35 đã dời code. Đây đúng là cái bẫy TQ-S-3 cảnh báo: range "chuẩn" chỉ đúng tới vòng tiếp theo chạm code phía trên nó.
- Đã sửa theo: comment `handSession.ts:209` và `:942` (`App.tsx:1732` → `:1733`); check §6 trong `scripts/verify-vong34-wf04-honest.ts` (commit-slot :2709, `if` kệ :1733, `appLines[1732]`); doc V33/V34 cũ vẫn ghi số dòng cũ — đó là tài liệu lịch sử của vòng đó, **không sửa ngược**; vòng doc V37 ghi nhận range mới 1732–1762 khi đối chiếu.
- Range `1731–1756` (doc V33/V34) vẫn sai như Phiên 05 đã kết luận — nay càng sai thêm 1 dòng ở cả hai đầu.

### 4.2 Khóa đếm i18n: số key guard 193 → 195

`scripts/verify-i18n.ts:277` khóa "số key guard trong bảng = 193". V35 thêm 2 key mới (`guard.wf05.s1c`, `s1d`) nên tổng thành **195** — đã cập nhật khóa; sau cập nhật `verify-i18n` về lại **256 PASSED, 0 FAILED, 2 SKIP** (trước cập nhật là 255 PASSED, 1 FAILED).

### 4.3 Lỗi gặp lúc chạy V35 (đều là lỗi triển khai, đã sửa — không phải lỗi sản phẩm khác)

1. **Chèn block xoay cần gạt nhầm vào nhánh bình chứa** (`ProceduralLabModels.ts`): `tsc` báo `TS2367` vì `arch` đã thu hẹp về 8 archetype bình. Đã dời block ra ngoài nhánh đó (§1.1).
2. **Comment trong guard b.2 chứa chuỗi `includes('MET')`** làm nhiễu quét dead-asset (regex đếm cả trong comment). Đã viết lại comment tránh chuỗi literal đó; mẫu MET biến mất khỏi tập includes (18 mẫu, 8 chết).
3. **Check trong script V35 dùng chữ thường `đã`** trong khi reason viết hoa `Đã` (`includes` phân biệt hoa/thường). Đã sửa check.

## 5. Làm rõ phạm vi — cái gì KHÔNG làm (V35 không làm)

- **V35 không chấm đúng mạch.** b.2/b.3/b.4 mới chỉ kiểm tra hiện diện + trạng thái khóa; chấm đúng cách mắc dây/thang đo/U/I là **bước 2 (V42)** — cần mở rộng solver (cạnh công tắc + backbone cho mạch bóng + số U/I cho mạch bóng) rồi mới viết lại guard.
- Không kiểm tra thang đo/mode DCA/DCV của đồng hồ; không đọc `meterWiring`/`branches` trong guard WF-05.
- Không thêm terminal cho khóa K (`CIRCUIT_TERMINALS_BY_ARCHETYPE['switch-spst']`, `WIRED_ARCHETYPE_BY_ASSET_ID`) — để V42, vì terminal không có solver hỗ trợ thì chỉ là config chết.
- Không đổi tên archetype PSU (`'optical-power-supply'` giữ nguyên); không đổi solver/GUM/trọng lực; không chạm WF-15, A3, KT-02, S-4, WF-04 (chữ CM-S4/CM-S6/UD-S-14/S-15 gộp V37).
- Không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.
- **V35 không mở khóa WF-05 ở mức "làm được mạch thật":** học sinh vẫn chưa nối dây trong app ở bước này (chưa có cơ chế nối dây vào công tắc — terminal để V42); b.4 pass khi đóng khóa K ngay cả khi chưa nối một sợi dây nào. Reason s4c đã ghi rõ "U/I chưa đo ở bước này" để không ai đọc pass thành "đo đúng".
- Câu hint s4b ("Bấm đóng khóa K để mạch kín và bóng đèn sáng") và instruction b.4 ("quan sát bóng đèn phát sáng") vẫn hàm ý bóng sẽ sáng khi đóng khóa — chưa sửa trong V35 vì thuộc về viết lại bước 2 (V42) cùng instruction; ghi nhận để V42 xử lý, không để sót.

## 6. Chỉ kiểm được bằng tay thật / giáo viên sau merge

- **D-38 (mới):** nút quick-action "Đóng khóa K" trên UI thật — học sinh chọn công tắc có thấy nút không, bấm có đổi trạng thái + cần gạt 3D có hạ xuống không, nhãn nút có đổi thành "Mở khóa K" không.
- **D-39 (mới):** guard WF-05 b.1–b.4 trên UI thật — đặt đủ PSU + SWT + AMP + VOL + SOC lên bàn, đóng/mở khóa bằng nút quick-action, xem từng bước có pass đúng lúc không (đặc biệt b.1 fail khi K đang đóng rồi pass sau khi mở lại).
- **D-40 (mới):** công tắc trên bàn có bị nhầm với thiết bị khác không (model 3D đủ rõ là công tắc, thumbnail trong khay có nhận ra không).
- **Giả định lab #32 (mới, còn mở):** kích thước 80×50×35 mm, khối lượng 120 g, kiểu cần gạt, điện trở tiếp xúc, dòng định mức của công tắc K thật — cần lab xác nhận; mọi số catalog V35 ghi cho SWT-0001 đều là danh nghĩa.
- Công thức b.4 `$K\ \text{dong} \implies \text{mach kin}$` render KaTeX trên UI thật (chưa render thử; viết không dấu theo quy ước sẵn có để tránh vấn đề UD-S-18).
