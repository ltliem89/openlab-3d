# BÁO CÁO AI KỸ THUẬT — Hội đồng AI OpenLab 3D, Phiên 04

**Ngày đánh giá:** 27/11/2026 (giờ địa phương +07; kiểm định chạy thật trong phiên này).
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–33 + Iron Man GĐ1–GĐ5 (Vòng 33 là thay đổi mới nhất; parent đã kiểm chứng V33: script mới `verify-vong33-a2-shelf` 73 PASSED, tsc 0, build 0, 69/69 script xanh, chunk 997.640 B). Chỉ đọc + đánh giá + chạy kiểm định; không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
**Phạm vi theo điều lệ §1.3:** chỉ code/kiến trúc/hiệu năng; không phán xét nội dung khoa học/sư phạm thay cho AI Chuyên môn; không đề xuất tính năng mới khi còn lỗi cũ chưa sửa.

## 0. Số liệu chạy thật (tự chạy trong phiên này — không ước tính)

| Kiểm định | Kết quả thật |
|---|---|
| `npx tsc --noEmit` | **exit 0, 0 lỗi** |
| `npm run build` | **exit 0**, built in **3.03 s** |
| Chunk chính `dist/assets/index-Bf1g1JW2.js` | **997.640 B** (trần 1.048.576 B, **dư 50.936 B = 4,86%**; gzip 265,59 kB) — đúng số doc V33; +576 B so với V32 (997.064 B). Hash file đổi so với Phiên 03 (`index-Dgg_Imcl.js` → `index-Bf1g1JW2.js`), đúng vì V33 có code mới |
| `npx tsx scripts/verify-i18n.ts` (trong battery) | **256 PASSED, 0 FAILED, 2 SKIPPED** (2 SKIP là giới hạn KaTeX CSS, đã biết) |
| Script mới Vòng 33 | `verify-vong33-a2-shelf` **73 PASSED, 0 FAILED** (dòng tổng kết top-level; các dòng `✅ PASS` lồng bên trong là hồi quy chạy lại bằng `execSync`, không cộng dồn) |
| Toàn bộ battery `scripts/verify-*.ts` | **69/69 script exit 0, 0 FAILED, 3 SKIP** (SKIP: verify-i18n 2 + verify-vong11-socratic-en 1). Tổng PASSED theo định dạng tổng kết chuẩn (`"N PASSED"`, 49 script, chỉ lấy dòng tổng kết top-level mỗi script): **3.053** = 2.980 (Phiên 03) + 73 (Vòng 33) — khớp đúng, xem §5 |
| FPS / độ trễ tay→vật trên máy thật | **Chưa đo** (không có tay thật / máy thật trong phiên này; HUD `?perf=1` đã có sẵn nhưng chưa có số đo) |

**Tóm tắt đếm phát hiện:** **NGHIÊM TRỌNG 0** (không có lỗi mới do V33 gây ra; A2 đã đóng — xem §1) · **NÊN SỬA 4** (KT-02, KT-03, KT-04, KT-05 — cả 4 đều còn nguyên từ Phiên 03) · **GHI CHÚ 6** (KT-06 phần còn lại, KT-07, KT-08, 2 comment cũ, tick rơi giữa chừng kéo về kệ, nhánh `grab` ghi đè khi đang cầm) · **ĐÃ ĐÓNG 1** (A2 + N-5a ở tầng logic — xác minh lại bằng code thật + chạy lại script V33, xem §1).

---

## 1. Rà lại Vòng 33 (A2 + N-5a) — đọc code thật

**Kết luận: Vòng 33 triển khai đúng quyết định Phiên 03 §3, đúng phạm vi đã chốt; không phát hiện lỗi mới do V33 gây ra.** Các điểm đã kiểm bằng code thật (địa chỉ dưới đây là địa chỉ đo trong phiên này):

### 1.1 Lọc `findNearestHandTarget` — đúng phạm vi A2

- Vị trí: `src/hand-tracking/handSession.ts:292–335` (file nay 1.027 dòng, +60 so với V32 — do `applySlotPatch` + kind effect mới + lọc; khớp doc V33 §5.1 về việc đầu hàm dời +32 dòng).
- Vòng lặp chính (`:305–306`): đúng 2 điều kiện `continue` — `if (!inst.visible) continue;` và `if (inst.instanceState.attachmentSlot === 'shelf') continue;` — đặt trước mọi tính khoảng cách, nên vật kệ/ẩn không thể thành `best` dù ở gần nhất.
- Nhánh cầm lại < 300 ms (`:325`): guard đúng — chỉ trả `lastInst` khi `lastInst.visible && lastInst.instanceState.attachmentSlot !== 'shelf'`; vật đã lên kệ thì rơi về `best` như thường. Điều kiện `&& best` ở đầu nhánh (`:324`) là vô hại: vật vừa buông còn trong tầm 0,2 m thì bản thân nó đã là ứng viên `best` trong vòng lặp chính, nên không có trường hợp "chỉ có vật vừa buông trong tầm mà `best` lại null".
- **Không lọc `inside-vessel` / `balance-pan`:** grep toàn hàm không có điều kiện nào cho hai slot này — kéo rời Vòng 30a giữ nguyên. `tap` dùng chung hàm nên tap lên vật kệ cũng không chọn gì — đúng phạm vi.
- Mẫu lọc lấy đúng từ `App.tsx:1123` (chuột click) như doc V33 ghi — đã đối chiếu, mẫu khớp.

### 1.2 Effect `commit-slot` + `applySlotPatch` — thứ tự đúng, hàm thuần

- `applySlotPatch` (`handSession.ts:211`): **thuần, không mutate** — `instances.map` + spread hai tầng, chỉ đổi `instanceState.attachmentSlot` + `attachedToInstanceId = null`, giữ nguyên transform + mọi trường `instanceState` khác. Mẫu `attachedToInstanceId = null` khớp đúng đường chuột lấy đồ từ kệ (`App.tsx:1192–1225`: chuột cũng đặt `attachedToInstanceId: null` + `attachmentSlot: 'bench'` + `displayScale: [1,1,1]`).
- Kind effect `commit-slot` (`handSession.ts:261`): kiểu `{ kind: 'commit-slot'; instanceId: string; slot: 'bench' }` — slot khóa kiểu `'bench'`, không nhận slot tùy ý.
- Nhánh landed trong `stepHandDrop` (`:950–957`): điều kiện `shelfLanding` đúng — `res.landed && !drop.handVerdict && !drop.handRedock && !drop.handGauze && slot === 'shelf'`. **Có verdict thì không đổi slot** — dock effect đặt slot dock đúng, `commit-slot` không chen vào. `commit-slot` được push **trước** `commit-position` trong cùng mảng effects (`:956–963`), và `applyHandSessionEffects` (`App.tsx:2694–2755`) áp effects theo đúng thứ tự reducer phát bằng vòng `for` — thứ tự được giữ.
- Wrapper `commitHandSlot` (`App.tsx:2559`): **không reconcile**, đúng mẫu wrapper góc `commitHandIncidentAngle` (`:2544`) — comment giải thích đúng lý do (reconcile ở đây là thừa và có thể ghi đè vị trí trước khi `commit-position` kịp chạy). `case 'commit-slot'` (`App.tsx:2708–2709`) gọi đúng wrapper; wrapper có trong deps của `applyHandSessionEffects` (`:2756`) — khớp doc V33 §2.2.
- Cơ chế scale-restore đã đối chiếu: nhánh kệ trong reconcile (`App.tsx:1730–1756`, `if` tại `:1732`, Y = 0,138 m, Z = −0,450 m) `return` sớm nên khối scale-restore `[1,1,1]` (`:1758–1777`) chỉ chạy cho vật không còn slot `'shelf'` — tức sau khi `commit-slot` đổi slot sang `'bench'`, `commit-position` ngay sau đó chạy reconcile và khôi phục tỉ lệ 1:1. Chuỗi này đúng như doc V33 mô tả; đối chứng "bỏ qua commit-slot → reconcile kéo về kệ" đã có trong script V33 §4 (11 check).
- Vật bị xóa giữa chừng: `stepHandDrop` kiểm `inst` tồn tại trước mọi commit (`:876–886`) — session bị xóa khỏi map, **không** phát `commit-slot` cho vật đã xóa. Vật bị xóa không để lại slot treo.
- `commit-slot` phát đúng 1 lần cho mỗi lần đáp: sau tick landed, drop bị xóa khỏi map (`:978–981`), không còn tick nào sau đó để phát lại.

### 1.3 Các trường hợp biên đã xét — không tìm thấy slot đổi sai

| Trường hợp | Kết quả kiểm |
|---|---|
| Có verdict (lên lưới / vào ống / gắn lại) | Không `commit-slot` — dock đặt slot đúng (điều kiện `:951–954`) |
| Vật đang cầm 2 tay (xoay trong lúc cầm) | `rotate` không chạm slot; drop chỉ bắt đầu khi `grab` kết thúc (`release`/`place`/`tracking-lost`) — không có đường nào đổi slot trong lúc xoay |
| Vật bị chuột đưa lên kệ giữa lúc cầm, rồi buông xuống bàn | `commit-slot` đổi về `'bench'` ở tick landed — đúng hành vi V33 §2.2 (trạng thái dư mà đường cầm chính đã chặn) |
| Vật bị xóa giữa vòng rơi | Session kết thúc lặng lẽ, không `commit-slot`, không throw |
| `place` / `tracking-lost` (vận tốc 0) | Cùng đường `stepHandDrop` nên cùng được đổi slot — script V33 §4 khóa cả hai |
| Vật con `inside-vessel` / trên đĩa cân rơi xuống bàn | Không bị lọc ở `findNearestHandTarget`, không bị đổi slot oan — `shelfLanding` chỉ đúng khi slot là `'shelf'` |

### 1.4 Mục doc có tên của V33 — đã kiểm mẫu, không phải phát hiện code

Doc V33 §4–§5 tự đính chính 3 điểm so với quyết định Phiên 03 (địa chỉ `nearest()` chết; "2 đính chính" thực ra là 3 mục; câu "hoàn toàn bằng tay" không nằm trong doc V31; tham chiếu "doc V32 §6.3" không tồn tại). Đã đối chiếu nhanh: `findNearestHandTarget` nay ở `:292–335` (doc ghi đúng), reconcile kệ ở `App.tsx:1730–1756` (đúng), doc V33 §2.2 ghi `case 'commit-slot' :2708, deps :2756` (đúng). Không phát hiện đính chính nào sai thêm. Việc MEMORY.md chưa sửa câu cũ là ngoài phạm vi V33 (do main quản) — doc V33 §5.3 đã ghi rõ, không tính là lỗi của vòng này.

---

## 2. Phát hiện

### NGHIÊM TRỌNG

**Không có phát hiện nghiêm trọng mới.** V33 không gây lỗi mới (xem §1); A2 — phát hiện nghiêm trọng duy nhất của Phiên 03 — đã đóng ở tầng logic (xem mục ĐÃ ĐÓNG).

### NÊN SỬA

**KT-02 — Vòng rơi không hủy / không kiểm cầm lại. CÒN NGUYÊN sau V33; bề mặt rộng thêm một bậc nhỏ vì vòng rơi "ma" nay có thể đổi cả slot.**
- Vị trí: `src/App.tsx:333` (`handDropRafRef`), `:337` (`handDropLoopActiveRef`), `:2746–2762` (`tickHandDrop`); `src/hand-tracking/handSession.ts` nhánh `grab` (`:563–623`) + `stepHandDrop` (toàn hàm, `:866–1035`).
- Bằng chứng kiểm lại sau V33 (từng điểm Phiên 03, kiểm lại bằng code thật):
  1. **Vẫn 0 lần `cancelAnimationFrame` trong App.tsx** (grep toàn file). Hai lần duy nhất trong `src/` nằm ở `HandTrackingController.ts:305, 464` — vòng lặp camera, không phải vòng rơi. `handDropLoopActiveRef` vẫn chỉ chặn schedule 2 vòng lặp, không hủy drop của một vật cụ thể.
  2. **Cửa sổ cầm lại vẫn chồng thời gian rơi:** `HAND_REGRAB_WINDOW_MS = 300` (`handMath.ts:301`) > thời gian rơi từ 0,35 m ≈ 0,267 s (t = √(2h/g), g = 9,80665 — tính lại Phiên 03, hằng số không đổi). Buông ở độ cao tay tối đa rồi chụm lại trong 300 ms → vật vừa được cầm lại vừa đang rơi.
  3. **Nhánh `grab` vẫn không chạm `state.drops`:** grep nhánh `grab` (`:563–623`) — 0 lần nhắc `drops`; `return { state: { ...state, grab }, ... }` giữ nguyên map drop. Cầm lại vật đang rơi không xóa drop session của nó.
  4. **`stepHandDrop` vẫn không kiểm `state.grab`:** trích toàn hàm bằng awk — 0 lần nhắc `state.grab` / `.grab`. Vòng rơi tiếp tục phát `commit-position` mỗi khung trong lúc vật đang được cầm, và khi `landed` thì dock theo đúng 3 đường (ống đong > gắn lại > lưới).
  5. **Điểm mới do V33:** vòng rơi "ma" nay không chỉ ghi đè vị trí + dock oan — ở tick landed, nếu vật (bị chuột đưa lên kệ giữa lúc cầm) có slot `'shelf'` và không có verdict, `stepHandDrop` còn phát thêm `commit-slot` đổi slot sang `'bench'` trong lúc vật đang được cầm lại. Đây là hệ quả trực tiếp của việc `commit-slot` sống trong `stepHandDrop` mà `stepHandDrop` không biết vật đang được cầm — cùng một lỗi gốc KT-02, thêm một trường bị ghi sai (slot) vào danh sách hậu quả.
- Hành vi đúng: cầm lại vật đang rơi thì vòng rơi của vật đó dừng ngay (không commit, không dock, **không commit-slot**); xóa vật thì đã dừng (đạt rồi); bắt đầu rơi mới cho cùng vật thì rơi cũ dừng.
- Đề xuất sửa (vòng riêng, backlog Phiên 03 #10 — **không** gộp vào V34/V35, xem §3): phạm vi đã chốt ở Phiên 03 §1.2.1/§1.3.3 vẫn đúng sau V33, chỉ thêm 1 assert: (a) nhánh `grab` trong reducer xóa `state.drops[instanceId]` của vật vừa cầm; (b) `stepHandDrop` bỏ qua/kết thúc drop có `state.grab?.instanceId === instanceId` trước khi phát commit/dock/**commit-slot**; (c) **không cần thêm `cancelAnimationFrame`** — vòng rAF duy nhất tự dừng khi `drops` rỗng. Kèm test harness: buông → cầm lại trong 300 ms → assert 0 commit-position + 0 dock + **0 commit-slot** cho vật đó sau lúc cầm lại; buông 2 vật, cầm lại 1 → vật còn lại vẫn đáp bình thường (kể cả slot flip khi vật kia lên kệ).

**KT-03 — Xoay vật con đang gắn là no-op lặng lẽ. CÒN NGUYÊN (kiểm lại nhanh trong phiên này).**
- Vị trí: `src/hand-tracking/handMath.ts:1514–1526` (nhánh `held` của `decideRotateTarget` trả `held` mà không kiểm tra `attachedToInstanceId`) — nhánh chưa-cầm vẫn lọc đúng (`:1536`: `if (c.attachedToInstanceId) continue;` + lọc `'shelf'`).
- Bằng chứng: đọc lại đoạn `:1508–1540` — nhánh `held` chỉ kiểm khoảng cách 2 tay tới vật đang cầm, không kiểm gắn; comment trên hàm vẫn ghi "Vật con đang gắn … KHÔNG BAO GIỜ là đích" nhưng chỉ nhánh chưa-cầm thực thi. V33 không chạm `handMath.ts` nên lỗi đi nguyên vẹn.
- Đề xuất sửa: như Phiên 01/02/03 — nhánh `held` trả `null` khi `held.attachedToInstanceId !== null`. Rất nhỏ: 1 điều kiện + test (khóa cả hai nhánh trong cùng harness V32/V33).

**KT-04 — Chuỗi tiếng Việt hardcode: vẫn đúng 9 chuỗi (6 cũ + 3 do V32 thêm). V33 KHÔNG thêm chuỗi mới.**
- Vị trí cũ (kiểm lại bằng grep, đúng 6 vị trí như Phiên 02/03, số dòng không đổi): `src/components/hand-tracking/HandCameraPanel.tsx:177` (`'Đang nạp mô hình nhận diện tay…'`), `:468` (`'Mô hình: máy chủ local'` / `'Mô hình: CDN (Vòng 3 sẽ đưa về local)'`), `:469` (`'Đang mở camera…'`), `:1032` và `:1081` (badge `2 TAY`), `:1105` (đoạn hướng dẫn dài "Chụm ngón cái + ngón trỏ để cầm…").
- Vị trí trong reducer (3 chuỗi, **chỉ đổi số dòng** do V33 chèn code phía trên — nội dung không đổi): `src/hand-tracking/handSession.ts:576` (`'Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi chụm lại'` — Phiên 03 ghi `:538`), `:614` (`` `🤏 Đang cầm ${...} — di chuyển tay để di chuyển thiết bị` `` — Phiên 03 ghi `:576`), `:706` (`'Mất dấu tay — đã đặt vật xuống'` — Phiên 03 ghi `:668`). Grep toàn bộ literal tiếng Việt trong code `handSession.ts` (không tính comment) chỉ ra đúng 3 dòng này — **V33 không thêm chuỗi hardcode mới nào** (toast "Tay chưa chạm…" mà V33 dùng lại là chuỗi cũ từ trước, không phải chuỗi V33 viết mới; `commit-slot` không kèm message nào).
- Hệ quả không đổi: chế độ en vẫn hiện tiếng Việt ở 9 chỗ; `verify-i18n` 256 PASSED chỉ kiểm key parity vi/en nên không bắt được chuỗi literal nào.
- Đề xuất sửa: như Phiên 03 — đưa cả 9 chuỗi vào key `layout.*` vi+en (message `:614` cần key mới có tham số `{name}`; 3 key mới cho reducer); bổ sung check "không còn chuỗi vi hardcode trong JSX panel + effect `notify` của handSession" vào `verify-i18n` hoặc `verify-vong16-i18n-leftover`.

**KT-05 — WCAG: trạng thái tay không được thông báo cho screen reader. CÒN NGUYÊN.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx:1085` (`<p …>{status}</p>` không có `aria-live`/`role="status"`); grep toàn panel: **0 lần `aria-live`** — không đổi so với Phiên 03.
- Đối chiếu: app **đã có** mẫu live region đúng ở nơi khác (`LabViewport3D.tsx:12369` `aria-live="polite"`; `ExperimentMetaStates.tsx:16` `role="status" aria-live="polite"`) — chỉ panel tay là chưa áp dụng. Status tay đổi liên tục theo khung hình nên chỉ nên live-announce sự kiện rời rạc (bắt đầu cầm / mất dấu / đổi chế độ), không announce mọi thay đổi status.
- Đề xuất sửa: như Phiên 02/03 — thêm `aria-live="polite"` cho trạng thái rời rạc của tay (hoặc nối vào live region sẵn có của viewport); thêm `focus-visible:outline` cho các nút panel.

### GHI CHÚ

**KT-06 — Harness App-level: đã đóng phần cốt lõi (Phương án 1), còn lại giới hạn đã ghi rõ.**
- Script V33 (`scripts/verify-vong33-a2-shelf.ts`, 73 PASSED) nối tiếp đúng mẫu harness V32: import trực tiếp `handSession.ts` thuần + "fake App" mô hình đúng 2 nhánh App liên quan (reconcile kệ `App.tsx:1730–1756` + scale-restore `[1,1,1]`), kèm đối chứng bỏ qua `commit-slot`. Không script nào import `App.tsx` (đúng như Phiên 03).
- Còn lại (ghi chú, không phải lỗi): harness không kiểm được (a) thứ tự batching thật của React khi `commit-slot` + `commit-position` là 2 `setScene` riêng trong cùng tick, (b) thứ tự phát sự kiện thật của panel, (c) sync effect viewport, (d) reconcile thật — 4 giới hạn đã ghi trong thiết kế V32 §3.2. Thứ tự (a) dựa vào ngữ nghĩa functional-update của React (các `setScene` áp dụng tuần tự theo thứ tự gọi) — đúng theo thiết kế React 18, nhưng chỉ khóa bằng lập luận + fake-App, chưa có test hành vi nào assert trên scene thật. Ghi nhận như giới hạn bằng chứng của V33, cùng họ với giới hạn V32 §6 mà V33 vừa bổ sung dòng đính chính.

**KT-07 — `shouldTryWebWorker` vẫn không được gọi ở đâu ngoài test. Không đổi, đúng thiết kế.**
- Vị trí: `src/hand-tracking/handPerf.ts:46` định nghĩa cổng 3 điều kiện; grep toàn `src/` + `scripts/` chỉ thấy định nghĩa + `scripts/verify-vong28-hand-perf.ts` import để test. Đúng thiết kế GĐ4 §6 ("CHỈ đánh giá, không xây") — giữ lại làm tài liệu; cân nhắc dùng trong HUD dev (`?perf=1`).

**KT-08 — Ngân sách chunk: còn 50.936 B (4,86%). Tăng 2 vòng liên tiếp nhưng tốc độ đã chậm lại nhiều.**
- V31 → V32: 992.114 → 997.064 B (**+4.950 B**); V32 → V33: 997.064 → 997.640 B (**+576 B**). V33 chỉ tốn ~1/9 mức tăng của V32 — dễ hiểu vì V33 là vòng logic nhỏ (2 điều kiện lọc + 1 effect + 1 wrapper), không thêm module. Với dư 50.936 B: đủ cho nhiều vòng logic nhỏ cỡ V33, hoặc ~10 vòng cỡ V32; tính năng nào thêm > ~50 kB vào chunk chính sẽ vỡ trần — phải đo lại sau mỗi vòng (cơ chế đã có: `verify-vong12-chunk` 16 PASSED trong battery này). Không cần chuẩn bị tách chunk lúc này.

**Ghi chú — 2 comment cũ trong `gauzeSnap.ts` nhắc tên hàm đã xóa. CÒN NGUYÊN.**
- Vị trí: `src/three-runtime/gauzeSnap.ts:353` ("điểm nối mới cho đường rơi tay (startHandDrop, App.tsx)") và `:387` ("caller (startHandDrop, App.tsx) rơi tiếp theo R10 như cũ"). `startHandDrop` không còn tồn tại trong App.tsx sau V32 (nay là `createHandDropSession` trong `handSession.ts`). Chỉ là comment, không ảnh hưởng hành vi — sửa wording khi chạm file lần sau (doc drift nhỏ, cùng họ với drift Phiên 03 đã ghi). Lưu ý: doc V33 §2.2 không nhắc 2 comment này — chúng không thuộc phạm vi V33, vẫn chờ vòng chạm file.

**Ghi chú — Tick rơi giữa chừng: reconcile tạm kéo vị trí logic về kệ.**
- Vị trí: `stepHandDrop` chỉ phát `commit-slot` ở tick landed (`handSession.ts:950–957`); các tick rơi giữa chừng (chưa landed) vẫn chỉ `commit-position` nên reconcile (`App.tsx:1732`) tạm kéo vị trí logic của vật slot-`'shelf'` về kệ mỗi tick. Doc V33 §2.2 tự thừa nhận giới hạn này ("vô hại — mỗi tick bị supersede bởi tick sau; tầng trực quan theo tay, không đọc vị trí logic; chỉ tick landed mới quyết định trạng thái cuối"). Lập luận đúng ở tầng logic (vị trí cuối đúng, scale cuối 1:1), nhưng **chưa có test nào assert tầng trực quan không nhấp nháy** trong các tick giữa chừng — chỉ kiểm được bằng mắt sau merge. Ghi nhận là giới hạn bằng chứng, không phải lỗi code.

**Ghi chú — Nhánh `grab` ghi đè `grab` đang cầm mà không có guard.**
- Vị trí: `src/hand-tracking/handSession.ts:563–623` — nhánh `grab` không kiểm `state.grab` đã tồn tại hay chưa; nếu một sự kiện `grab` thứ hai tới trong lúc đang cầm, reducer tạo `grab` mới và ghi đè, vật cũ bị bỏ rơi giữa không trung (không có drop session nào cho nó, không có `release` nào dọn dẹp). Hiện tại panel chặn ở nguồn (`HandCameraPanel.tsx:726–728`: `'grab'` khi đang cầm thì không phát), nên đây chỉ là thiếu phòng thủ chiều sâu ở reducer — chưa phải lỗi kích hoạt được. Đề xuất (làm chung khi sửa KT-02, cùng vùng vòng đời grab/drop): nhánh `grab` bỏ qua sự kiện khi `state.grab` đã tồn tại (hoặc kết thúc grab cũ đúng luật trước khi nhận grab mới).

### ĐÃ ĐÓNG

**A2 (+ N-5a ở mức code) — tay không cầm vật trên kệ / vật ẩn + đổi slot khi buông xuống bàn. ĐÃ ĐÓNG ở tầng logic (V33).**
- Xác minh lại trong phiên này bằng code thật (§1.1–§1.3) + chạy lại script V33 (73 PASSED, 0 FAILED — xem §0) + hồi quy battery 69/69 xanh.
- Phạm vi đóng đúng như quyết định Phiên 03 §3: chỉ lọc `'shelf'` + `visible === false` (không lọc `inside-vessel`/`balance-pan`); `commit-slot` trước `commit-position`, chỉ khi không có verdict; kèm mục doc có tên (địa chỉ mới + sửa tuyên bố V31/roadmap + 3 đính chính doc V32).
- Phần còn lại không thuộc A2: lấy đồ từ kệ xuống bàn bằng tay vẫn cần chuột (chưa có thiết kế cử chỉ — doc V33 §5.5 đề xuất ghi backlog Phiên 04); châm lửa bằng tay (N-5b) vẫn chưa có — tuyên bố đã sửa trong roadmap §5 ghi rõ giới hạn này.

---

## 3. Đánh giá KT-02: vòng riêng hay gộp vào V34/V35?

**Kết luận: KT-02 là vòng riêng, KHÔNG gộp vào V34 (WF-04) hay V35 (WF-05 bước 1). Phạm vi sửa đã chốt ở Phiên 03 (§1.2.1/§1.3.3) vẫn đúng sau V33, chỉ thêm 1 assert về `commit-slot`.**

| Tiêu chí | Đánh giá |
|---|---|
| Phạm vi sửa sau V33 | Không đổi về bản chất: (a) nhánh `grab` xóa `state.drops[instanceId]`; (b) `stepHandDrop` bỏ qua drop đang được cầm trước mọi commit/dock/**commit-slot**; (c) không cần `cancelAnimationFrame`. Thêm đúng 1 assert mới vào test harness (0 `commit-slot` cho vật đang cầm lại) — vì V33 đã mở thêm bề mặt slot cho vòng rơi "ma" (xem KT-02 §2) |
| Vì sao không gộp V34 | V34 = WF-04: đổi nhãn/instruction workflow + sửa điều kiện fail `:385` thành OR + script quét dead-asset toàn bộ guard. Không chung file nào với KT-02 ngoài battery; gộp sẽ thành 2 mục trá hình, vi phạm quy tắc 1 mục/vòng (điều lệ §2) và làm V34 vượt phạm vi đã chốt |
| Vì sao không gộp V35 | V35 = WF-05 bước 1: bổ sung asset công tắc + sửa guard tìm đúng assetId + test với assetId thật. Cũng không chung file với KT-02; cùng lý do như V34 |
| Có nên kéo KT-02 lên sớm hơn V41 không | Đáng cân nhắc, để Điều hành quyết: KT-02 là vòng nhỏ (2 thay đổi trong 1 file thuần + harness test, không chạm guard/solver), và V33 vừa mở thêm bề mặt cho nó (slot flip). Nhưng thứ tự Phiên 03 đã chốt (V34 WF-04 → V35 WF-05 → … → V41 KT-02) vẫn có lý: WF-04/WF-05 chặn cả workflow trong app thật, còn KT-02 cần chuỗi thao tác hẹp (buông → chụm lại < 300 ms) mới kích hoạt. Đề xuất của Kỹ thuật: giữ KT-02 là vòng riêng, không gộp; nếu Điều hành muốn rút ngắn rủi ro thì kéo lên ngay sau V35 (trước WF-15/A3) thay vì đợi tới V41 — vì mọi vòng rơi tay sau này (kể cả WF-15/A3 không liên quan rơi) đều xây trên `stepHandDrop` mà KT-02 chưa khóa |

---

## 4. Kiểm tra bài học V12 (App chỉ nói với engine nặng qua event/dynamic import)

- **V33 không vi phạm.** `commitHandSlot` chỉ gọi `applySlotPatch` — hàm thuần trong `handSession.ts`, module đã được App import tĩnh từ V32 cùng nhóm `applyPositionPatch` / `applyRotationPatch` / `applyIncidentAnglePatch` (`App.tsx:174–182`). `handSession.ts` không import React/App, không có `requestAnimationFrame` / `setScene` / `window.` / `document.` / `localStorage.` trong code (khóa tĩnh §7 của script V33 chạy lại trong battery — 73 PASSED); các import của nó chỉ là type + hàm thuần (`clampToBench`, `stepDrop`, verdict types).
- **Không có đường mới nào từ App tới engine nặng:** `commit-slot` không chạm viewport, không dispatch event viewport, không dynamic import mới. Đường duy nhất từ tay tới viewport vẫn là các event `openlab:*` cũ.
- **Mẫu wrapper được giữ:** `commitHandSlot` đặt ngay sau 3 wrapper V32, không reconcile như wrapper góc, có comment giải thích đúng lý do — đúng mẫu đã chốt.

---

## 5. Cách đếm tổng PASS (chạy thật toàn bộ battery trong phiên này, theo cách chốt Phiên 02/03)

**Phương pháp:** chạy thật từng script `scripts/verify-*.ts` bằng `tsx`, lưu output từng script (`/tmp/phien04/*.log`), chỉ lấy **dòng tổng kết top-level** của mỗi script (không cộng dồn output lồng nhau của các script chạy lại suite con bằng `execSync` — V32/V33 đều làm vậy, xem lưu ý cuối §5).

| Nhóm | Số script | Cách đếm | Tổng |
|---|---|---|---|
| Định dạng chuẩn `"N PASSED, M FAILED"` (top-level) | 49 | cộng trực tiếp số PASSED | **3.053** (0 FAILED, 3 SKIP) |
| Định dạng khác, script tự báo tổng N/M hoặc "N PASS" | 16 | lấy số script tự báo | **424** (4+4+10+25+5+15+17+3+24+59+12+43+49+62+40+52 — khớp đúng Phiên 02/03, kiểm lại từng script) |
| Định dạng khác, script KHÔNG báo tổng số check | 4 | không có tổng số để cộng | — (all-formulas, assembly-acceptance, mapping, solution-and-optics-physics — đúng 4 script Phiên 02/03 đã liệt kê) |
| **Tổng cộng** | **69** | | **69/69 exit 0, 0 FAIL** |

- 3.053 = 2.980 (Phiên 03) + 73 (Vòng 33) — **khớp đúng**, phần đếm chuẩn của Phiên 03 được tái lập hoàn toàn. Script chuẩn tăng 48 → 49 (thêm verify-vong33).
- 16 script tự báo tổng vẫn là 424 như Phiên 02/03 (kiểm lại từng script, vd continuous-physics-core 4/4 modules, hermes-5-benchmarks 5/5, neural-network-layout 3/3, standard-equipment-module 59/59, fluid-micro 4, fluid-sim 10, full-system 25, host-image-bridge 15 test #1–#15, neural-link 17, scientific-interaction 24, ux-wiring 12, vong10-nonce 43, vong15-data-policy 49, vong7-scene 62, vong7-scorm 40, vong9-lti 52).
- **3.049 / 3.103 vẫn KHÔNG trích dẫn** làm "tổng số check PASS" trong tài liệu chính thức. Cách trích dẫn được: **"69/69 script verify exit 0, 0 FAIL; 3.053 PASSED (định dạng chuẩn) + 424 (16 script còn lại tự báo tổng) + 4 script không có tổng số check"**.
- Lưu ý cho phiên sau: `verify-vong32-rotate-race` và `verify-vong33-a2-shelf` đều chạy lại suite con bằng `execSync` bên trong — đếm battery chỉ dùng dòng tổng kết top-level của từng script (vd V32 top-level là `Vòng 32 rotate-race: 89 PASSED`, không phải dòng `256 PASSED` của V30 lồng bên trong; V33 top-level là `Vòng 33 a2-shelf: 73 PASSED`). Đề xuất dài hạn (như Phiên 02/03): chuẩn hóa mọi script in một dòng `"N PASSED, M FAILED"` duy nhất.

---

## 6. Kết luận kỹ thuật

Hệ thống **đạt checkpoint**: tsc 0, build 0 (3,03 s), 69/69 script xanh, chunk dưới trần (dư 50.936 B). **Vòng 33 triển khai đúng, A2 đã đóng ở tầng logic, không lỗi mới do V33 gây ra** (lọc đúng phạm vi, `commit-slot` đúng thứ tự, `applySlotPatch` thuần, wrapper đúng mẫu, không thêm chuỗi hardcode mới, không vi phạm bài học V12). Nhưng **CHƯA đủ điều kiện "hoàn thiện (local)"** vì còn **4 mục NÊN SỬA** (KT-02 — nay thêm bề mặt slot flip; KT-03; KT-04 — vẫn 9 chuỗi; KT-05 — vẫn 0 `aria-live`), trong đó KT-02 là mục nặng nhất còn lại ở tầng tay sau khi A2 đã đóng. Thứ tự đề xuất cho Điều hành (theo quyết định Phiên 03, không đổi): **V34 = WF-04** (đã chốt), **V35 = WF-05 bước 1** (đã chốt), rồi KT-02 làm vòng riêng (không gộp; cân nhắc kéo lên ngay sau V35 thay vì đợi V41 — xem §3), KT-03 (1 điều kiện), KT-04 + KT-05 (gộp được: cùng vùng i18n/a11y panel + reducer). Mọi mục còn lại đều thuộc loại "chỉ kiểm được bằng tay thật / máy thật sau merge" (dấu chiều xoay `HAND_ROTATE_SIGN = -1`, cảm giác cầm/buông/đặt lên lưới, tick rơi giữa chừng có nhấp nháy không, hằng số mapping Z, FPS/trễ thực tế) — đã ghi rõ, không giấu.

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 04, 2026-11-27. Chỉ đọc + đánh giá + chạy kiểm định; không sửa code, không git/push/merge.
