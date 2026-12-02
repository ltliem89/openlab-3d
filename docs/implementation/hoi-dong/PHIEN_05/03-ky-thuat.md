# BÁO CÁO AI KỸ THUẬT — Hội đồng AI OpenLab 3D, Phiên 05

**Ngày đánh giá:** 27/11/2026 (giờ địa phương +07; kiểm định chạy thật trong phiên này).
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–34 + Iron Man GĐ1–GĐ5 (Vòng 34 là thay đổi mới nhất; parent đã kiểm chứng V34: script mới `verify-vong34-wf04-honest` 89 PASSED, tsc 0, build 0, 70/70 script xanh, chunk 997.770 B). Chỉ đọc + đánh giá + chạy kiểm định; không sửa code/script/doc, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
**Phạm vi theo điều lệ §1.3:** chỉ code/kiến trúc/hiệu năng; không phán xét nội dung khoa học/sư phạm thay cho AI Chuyên môn; không đề xuất tính năng mới khi còn lỗi cũ chưa sửa.

## 0. Số liệu chạy thật (tự chạy trong phiên này — không ước tính)

| Kiểm định | Kết quả thật |
|---|---|
| `npx tsc --noEmit` | **exit 0, 0 lỗi** |
| `npm run build` | **exit 0**, built in **4,63 s** |
| Chunk chính `dist/assets/index-bNXnraCR.js` | **997.770 B** (trần 1.048.576 B, **dư 50.806 B = 4,85%**; gzip 265,65 kB) — đúng số doc V34; +130 B so với V33 (997.640 B). Hash file không đổi so với doc V34 (`index-bNXnraCR.js`), đúng vì V34 là thay đổi mới nhất và không có code mới nào sau đó |
| `npx tsx scripts/verify-i18n.ts` (trong battery) | **256 PASSED, 0 FAILED, 2 SKIPPED** (2 SKIP là giới hạn KaTeX CSS, đã biết); tổng key guard trong bảng = **193** (191 → 193 sau V34) |
| Script mới Vòng 34 | `verify-vong34-wf04-honest` **89 PASSED, 0 FAILED** (dòng tổng kết top-level) |
| `verify-vong15-gum-remaining` (fixture V34) | **82 PASSED, 0 FAILED** (78 cũ + 4 check mới s3e/s3f) |
| Toàn bộ battery `scripts/verify-*.ts` | **70/70 script exit 0, 0 FAILED, 3 SKIP** (SKIP: verify-i18n 2 + verify-vong11-socratic-en 1). Tổng PASSED theo định dạng tổng kết chuẩn (`"N PASSED, M FAILED"`, 50 script, chỉ lấy dòng tổng kết top-level mỗi script): **3.146** = 3.053 (Phiên 04) + 89 (V34) + 4 (V15 mới) — khớp đúng, xem §5 |
| FPS / độ trễ tay→vật trên máy thật | **Chưa đo** (không có tay thật / máy thật trong phiên này; HUD `?perf=1` đã có sẵn nhưng chưa có số đo) |

**Tóm tắt đếm phát hiện:** **NGHIÊM TRỌNG 0** · **NÊN SỬA 5** (S-4 mid-fall — phán xử xong ở §4, kết luận (ii); KT-02; KT-03; KT-04; KT-05 — cả 4 KT đều còn nguyên từ Phiên 04) · **GHI CHÚ 6** (KT-06 phần còn lại + giới hạn bằng chứng mới do S-4, KT-07, KT-08, 3 nhóm comment cũ nhắc `startHandDrop`, nhánh `grab` ghi đè khi đang cầm, chuỗi `reasonVi` của guard WF-04 theo mẫu cũ).

---

## 1. Rà lại Vòng 34 (WF-04 phương án (a)) — đọc code thật

**Kết luận: Vòng 34 triển khai đúng quyết định Phiên 04 §3 và phạm vi đã chốt; không phát hiện lỗi mới do V34 gây ra; fixture V15/i18n gắn thêm bi không làm vỡ suite nào (battery 70/70 xanh).** Các điểm đã kiểm bằng code thật (địa chỉ đo trong phiên này):

### 1.1 Guard WF-04 mới — đúng đặc tả

- Khối WF-04: `src/experiments/ExperimentWorkflows.ts:360–486` (header `:360–376` ghi rõ "V34 không mở khóa WF-04").
- Guard b.1 (`:397`): `if (!track || gates.length < 2)` — **OR đúng**; ngưỡng 2 cổng (không phải `< 1` như trước). `requiredArchetypes: []` (`:390–392`) — đã bỏ `inclined-track`/`photogate-sensor` chết. Fail s1a / pass s1b đúng văn bản đã duyệt.
- Check bi b.3 (`:450–451`): `instances.find((i) => i.assetId === 'OL3D-EQP-SPH-0001')` — dùng `===` với assetId thật (không phải `includes`, nên không dính chuỗi chết); thiếu bi → fail s3e. Thứ tự check đúng: đồng hồ (`:443–448`) → bi (`:450–451`) → `recordedTime` (`:453–460`) → GUM (`:462–472`) → nhánh cảnh báo.
- Nhánh s3f (`:478–482`): `lowTick = recordedTime <= 0.9 + 1e-9`; Δt ≤ 0,90 s → key riêng `s3f` (có cảnh báo), Δt > 0,90 s → `s3d`. Hai nhánh dùng chung `reasonParams: { p0, p1, p2 }` — parity vi/en giữ được (script V34 §4 khóa bằng `translate() === reasonVi`).
- Không còn "cổng quang" dạy sai: script V34 §1 (13 chuỗi cấm vắng mặt) xanh trong battery lần này; đọc nhanh b.1–b.3 không thấy chuỗi "cổng quang" nào đứng một mình ngoài ngữ cảnh "chưa có trong app".

### 1.2 Script quét dead-asset — số liệu khớp với log chạy thật

- Script: `scripts/verify-vong34-wf04-honest.ts` §0 — **89 PASSED** trong battery phiên này. Các dòng PASS trong log xác nhận trực tiếp: catalog **52 assetId** riêng biệt (đính chính 51 của Phiên 03); **27 mẫu `includes()`** riêng biệt; **29 check `=== 'OL3D-…'`** riêng biệt (28 trước V34 + 1 check SPH-0001 mới ở `:450`), cả 29 đều tồn tại; doc ghi đúng số quét (52 assetId, 15 chuỗi chết).
- 15 chuỗi chết (AMM, BAT, GAT, KEY, LMP, MET, OVR, PHO, RAL, SPG, SWT, TIM, TMR, TRK, VMT) — **không đổi** so với Phiên 04; V34 chỉ quét + báo, không sửa guard ngoài WF-04 (đúng phạm vi). Lưu ý: b.1 WF-04 vẫn dùng `includes('TRK'/'RAL'/'PHO'/'GAT')` — có chủ ý (fail-trung-thực: không asset thật nào khớp nên bước 1 không bao giờ pass); script quét liệt chúng vào nhóm "chết đã biết", không phải lỗi mới.
- Đính chính S-5 đã khóa bằng test: script V34 §6 assert `case 'commit-slot'` ở `App.tsx:2708` (không phải 2709) — đọc code thật phiên này xác nhận `:2708` (`case 'commit-slot'`), `:2709` là dòng gọi wrapper; comment `handSession.ts:209` và `:942` nay ghi `App.tsx:1732` (đúng `if` kệ) — V34 chỉ chạm `handSession.ts` ở đúng 2 dòng comment này (grep "Vòng 34" trong file = 0 kết quả, nội dung comment đã đổi đúng).

### 1.3 Cập nhật fixture V15 / i18n — không vỡ suite nào

- `verify-vong15-gum-remaining`: **82 PASSED** (78 + 4 check mới s3e thiếu bi, s3f 1 tick, s3f 2 tick, s3d không cảnh báo) — fixture WF-04 s3 gắn thêm bi đúng như doc V34 §4.
- `verify-i18n`: **256 PASSED, 2 SKIPPED** — số PASSED không đổi so với Phiên 04 dù thêm 2 key (s3e/s3f) và 1 fixture s3d (1,35 s + bi); tổng key guard 191 → **193** (dòng log `key: guard=193`, `so key guard trong bang = 193`). i18n vi `src/i18n/vi.ts:371–381` (`wf04` đủ s1a/s1b/s2b/s3d/s3e/s3f) đã đối chiếu nhanh — s3f vi có đủ cảnh báo "≤ 0,90 s … ≥ ~29%".
- Catalog: STW-0001 `src/data/mockCatalog.ts:3020` — `leastCount` giữ 0,01 s `verified` + notes "độ phân giải phần cứng thật; độ phân giải trong mô phỏng là 0,45 s/tick"; SPH-0001 summary `:643` nay "đường kính 20 mm" (khớp `dimensions.widthOrDiameter` 20,0 mm `verified` ở `:657`).

### 1.4 V34 không chạm vùng tay ngoài 2 comment — KT-02 không bị ảnh hưởng (xem §2)

- V34 không sửa `handSession.ts` ngoài 2 comment `:209`/`:942`; không chạm `App.tsx`, `handMath.ts`, `HandCameraPanel.tsx`, `gauzeSnap.ts`. Mọi phát hiện KT-02/KT-03/KT-04/KT-05 dưới đây đều được kiểm lại bằng code thật sau V34, không suy từ Phiên 04.

---

## 2. Phát hiện

### NGHIÊM TRỌNG

**Không có phát hiện nghiêm trọng mới.** V34 không gây lỗi mới (xem §1). S-4 mid-fall (§4) được phán xử là glitch hiển thị ~200–300 ms trong trường hợp biên, trạng thái cuối đúng, không sai guard/điểm — xếp **NÊN SỬA đầu bảng**, không xếp nghiêm trọng (lý do đầy đủ ở §4.3).

### NÊN SỬA

**S-4 (mới phán xử ở Phiên 05 — xem §4 đầy đủ) — Tick rơi giữa chừng: reconcile tạm kéo vị trí logic về kệ, trực quan trượt theo.**
- Vị trí: `src/hand-tracking/handSession.ts:942–957` (comment khẳng định "vô hại" + `shelfLanding` chỉ đúng khi `res.landed`); `src/App.tsx:1732` (nhánh kệ trong `reconcileCumulativeLabMeasurements`, định nghĩa ở `:1499`); `src/three-runtime/LabViewport3D.tsx:5836` (settle loop bỏ qua vật đang cầm) + `:6375–6397` (dẫn vật theo tay khi đang cầm).
- Kết luận ngắn: **(ii) — glitch hiển thị thật ~200–300 ms trong trường hợp biên** (chuột đưa vật lên kệ giữa lúc tay đang cầm, rồi buông xuống bàn). Bằng chứng và phương án sửa đầy đủ ở §4.

**KT-02 — Vòng rơi không hủy / không kiểm cầm lại. CÒN NGUYÊN sau V34; phạm vi sửa ở Phiên 04 §1.2.1 vẫn đúng, không cần thêm gì.**
- Vị trí: `src/App.tsx:334` (`handDropRafRef`), `:338` (`handDropLoopActiveRef`), `:2765–2779` (`tickHandDrop`); `src/hand-tracking/handSession.ts` nhánh `grab` (`:560–620`) + `stepHandDrop` (`:866–1027`).
- Bằng chứng kiểm lại sau V34 (từng điểm Phiên 04, kiểm lại bằng code thật):
  1. **Vẫn 0 lần `cancelAnimationFrame` trong App.tsx** (grep toàn file). Hai lần duy nhất trong `src/` nằm ở `HandTrackingController.ts:305, 464` — vòng lặp camera, không phải vòng rơi. `handDropLoopActiveRef` vẫn chỉ chặn schedule 2 vòng lặp, không hủy drop của một vật cụ thể.
  2. **Cửa sổ cầm lại vẫn chồng thời gian rơi:** `HAND_REGRAB_WINDOW_MS = 300` (`handMath.ts:301`, không đổi) > thời gian rơi từ 0,35 m ≈ 0,267 s (t = √(2h/g), g = 9,80665 — hằng số không đổi). Buông ở độ cao tay tối đa rồi chụm lại trong 300 ms → vật vừa được cầm lại vừa đang rơi.
  3. **Nhánh `grab` vẫn không chạm `state.drops`:** đọc nhánh `grab` (`:560–620`) — `return { state: { ...state, grab }, ... }` giữ nguyên map drop; grep `drops` trong file chỉ thấy ở `stepHandDrop` (`:872–875`) và nhánh release (`:741` tạo drop mới). Cầm lại vật đang rơi không xóa drop session của nó.
  4. **`stepHandDrop` vẫn không kiểm `state.grab`:** trích toàn hàm `:866–1027` — **0 lần nhắc `grab`**. Vòng rơi tiếp tục phát `commit-position` mỗi khung trong lúc vật đang được cầm, và khi `landed` thì dock theo đúng 3 đường (ống đong > gắn lại > lưới) + `commit-slot` (V33) nếu slot là `'shelf'`.
  5. **V34 không thêm/bớt gì cho KT-02:** V34 chỉ sửa 2 comment `:209`/`:942` trong `handSession.ts` (đổi `App.tsx:1731` → `:1732`, đã kiểm ở §1.2); không chạm logic grab/drop. Phạm vi sửa đã chốt vẫn đủ, **không cần thêm điểm mới** — chỉ bổ sung: vòng sửa KT-02 nên làm chung S-4 (§4.4) vì cùng hàm `stepHandDrop` và cùng harness.
- Hành vi đúng: cầm lại vật đang rơi thì vòng rơi của vật đó dừng ngay (không commit, không dock, **không commit-slot**); xóa vật thì đã dừng (đạt rồi); bắt đầu rơi mới cho cùng vật thì rơi cũ dừng.
- Đề xuất sửa (vòng riêng V36 theo quyết định Phiên 04 §4 — **không** gộp vào V35, xem §6): (a) nhánh `grab` trong reducer xóa `state.drops[instanceId]` của vật vừa cầm; (b) `stepHandDrop` bỏ qua/kết thúc drop có `state.grab?.instanceId === instanceId` trước khi phát commit/dock/**commit-slot**; (c) **không cần thêm `cancelAnimationFrame`** — vòng rAF duy nhất tự dừng khi `drops` rỗng. Kèm test harness: buông → cầm lại trong 300 ms → assert 0 commit-position + 0 dock + **0 commit-slot** cho vật đó sau lúc cầm lại; buông 2 vật, cầm lại 1 → vật còn lại vẫn đáp bình thường (kể cả slot flip khi vật kia lên kệ). **Thêm vào V36 (xem §4.4):** sửa S-4 cùng vòng — phát `commit-slot` ngay tick rơi đầu tiên (khi slot `'shelf'` và không có verdict) thay vì chỉ ở tick landed, kèm assert vị trí logic giữa chừng không bị kéo về kệ.

**KT-03 — Xoay vật con đang gắn là no-op lặng lẽ. CÒN NGUYÊN (kiểm lại trong phiên này).**
- Vị trí: `src/hand-tracking/handMath.ts:1507–1557` (`decideRotateTarget`). Nhánh `held` (`:1519–1528`): chỉ kiểm khoảng cách 2 tay tới vật đang cầm (`dA`/`dB < HAND_ROTATE_TARGET_RADIUS_M`), **không kiểm `attachedToInstanceId`** — trả `held` nguyên vẹn. Nhánh chưa-cầm vẫn lọc đúng (`:1536`: `if (c.attachedToInstanceId) continue;` + lọc `'shelf'` ở `:1537`).
- Bằng chứng: đọc lại toàn hàm — comment trên hàm vẫn ghi "Vật con đang gắn … KHÔNG BAO GIỜ là đích" nhưng chỉ nhánh chưa-cầm thực thi. V34 không chạm `handMath.ts` nên lỗi đi nguyên vẹn. (Số dòng trôi nhẹ so với Phiên 04 ghi `:1514–1526` — nay nhánh `held` là `:1519–1528`, hàm bắt đầu `:1507`.)
- Đề xuất sửa: như Phiên 01/02/03/04 — nhánh `held` trả `null` khi `held.attachedToInstanceId !== null`. Rất nhỏ: 1 điều kiện + test (khóa cả hai nhánh trong cùng harness V32/V33). Giữ ở backlog #9 (V41 A3 theo Phiên 04 §4).

**KT-04 — Chuỗi tiếng Việt hardcode: vẫn đúng 9 chuỗi (6 cũ + 3 do V32 thêm). V34 KHÔNG thêm chuỗi mới trong phạm vi này.**
- Vị trí panel (kiểm lại bằng grep, số dòng không đổi so với Phiên 04): `src/components/hand-tracking/HandCameraPanel.tsx:177` (`'Đang nạp mô hình nhận diện tay…'`), `:468` (`'Mô hình: máy chủ local'` / `'Mô hình: CDN (Vòng 3 sẽ đưa về local)'`), `:469` (`'Đang mở camera…'`), `:1032` và `:1081` (badge `2 TAY`), `:1105` (đoạn hướng dẫn dài "Chụm ngón cái + ngón trỏ để cầm…").
- Vị trí reducer (3 chuỗi, số dòng không đổi so với Phiên 04): `src/hand-tracking/handSession.ts:576` (`'Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi chụm lại'`), `:614` (`` `🤏 Đang cầm ${...} — di chuyển tay để di chuyển thiết bị` ``), `:706` (`'Mất dấu tay — đã đặt vật xuống'`).
- V34 không thêm chuỗi hardcode mới nào trong panel/reducer tay. Lưu ý phạm vi: các `reasonVi` inline mới của WF-04 (s1a/s3e/s3f trong `ExperimentWorkflows.ts`) là chuỗi tiếng Việt trong code, nhưng chúng đi kèm `reasonKey` + key i18n vi/en đầy đủ và theo đúng mẫu `reasonVi`-fallback đã có của mọi guard (223 lần `reasonVi` trong file) — không tính vào 9 chuỗi của KT-04, không phải lỗi mới.
- Hệ quả không đổi: chế độ en vẫn hiện tiếng Việt ở 9 chỗ; `verify-i18n` 256 PASSED chỉ kiểm key parity vi/en nên không bắt được chuỗi literal nào.
- Đề xuất sửa: như Phiên 04 — đưa cả 9 chuỗi vào key `layout.*` vi+en (message `:614` cần key mới có tham số `{name}`; 3 key mới cho reducer); bổ sung check "không còn chuỗi vi hardcode trong JSX panel + effect `notify` của handSession" vào `verify-i18n` hoặc `verify-vong16-i18n-leftover`.

**KT-05 — WCAG: trạng thái tay không được thông báo cho screen reader. CÒN NGUYÊN.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx:1085` (`<p …>{status}</p>` không có `aria-live`/`role="status"`); grep toàn panel: **0 lần `aria-live`** — không đổi so với Phiên 04.
- Đối chiếu: app **đã có** mẫu live region đúng ở nơi khác (`LabViewport3D.tsx:12369` `aria-live="polite"`; `LabViewport3D.tsx:13355` `aria-live="polite"`) — chỉ panel tay là chưa áp dụng. Status tay đổi liên tục theo khung hình nên chỉ nên live-announce sự kiện rời rạc (bắt đầu cầm / mất dấu / đổi chế độ), không announce mọi thay đổi status.
- Đề xuất sửa: như Phiên 02/03/04 — thêm `aria-live="polite"` cho trạng thái rời rạc của tay (hoặc nối vào live region sẵn có của viewport); thêm `focus-visible:outline` cho các nút panel. Gộp được với KT-04 (cùng vùng i18n/a11y panel + reducer) như Phiên 04 §6 đã nêu.

### GHI CHÚ

**KT-06 — Harness App-level: đã đóng phần cốt lõi (Phương án 1), còn lại giới hạn đã ghi rõ + 1 giới hạn mới do S-4.**
- Script V34 (`scripts/verify-vong34-wf04-honest.ts`, 89 PASSED) là script guard-level (gọi trực tiếp guard + quét tĩnh source), không phải harness App-level — không thêm/không bớt giới hạn nào của KT-06.
- Còn lại (ghi chú, không phải lỗi): harness không kiểm được (a) thứ tự batching thật của React khi `commit-slot` + `commit-position` là 2 `setScene` riêng trong cùng tick, (b) thứ tự phát sự kiện thật của panel, (c) sync effect viewport, (d) reconcile thật — 4 giới hạn từ V32/V33, không đổi. **Mới (do S-4):** (e) không có test nào assert hành vi trực quan trong các tick rơi giữa chừng — harness chỉ đọc vị trí logic (`scene.instances`), không đọc `Object3D` trong viewport; glitch trượt về kệ chỉ khóa được ở tầng logic (vị trí sau reconcile), còn độ nhấp nháy trên màn hình vẫn chỉ kiểm được bằng mắt sau merge. Ghi nhận như giới hạn bằng chứng, cùng họ với giới hạn V32 §6.
- Không script nào import `App.tsx` (đúng như Phiên 03/04).

**KT-07 — `shouldTryWebWorker` vẫn không được gọi ở đâu ngoài test. Không đổi, đúng thiết kế.**
- Vị trí: `src/hand-tracking/handPerf.ts:46` định nghĩa cổng 3 điều kiện; grep toàn `src/` + `scripts/` chỉ thấy định nghĩa + `scripts/verify-vong28-hand-perf.ts` import để test. Đúng thiết kế GĐ4 §6 ("CHỈ đánh giá, không xây") — giữ lại làm tài liệu; cân nhắc dùng trong HUD dev (`?perf=1`).

**KT-08 — Ngân sách chunk: còn 50.806 B (4,85%). Tăng chậm, vẫn an toàn.**
- V32 → V33: 997.064 → 997.640 B (**+576 B**); V33 → V34: 997.640 → 997.770 B (**+130 B**). V34 chỉ tốn ~1/4 mức tăng của V33 — dễ hiểu vì V34 là vòng text + guard nhỏ, không thêm module. Với dư 50.806 B: đủ cho nhiều vòng logic nhỏ cỡ V34, hoặc ~10 vòng cỡ V32; tính năng nào thêm > ~50 kB vào chunk chính sẽ vỡ trần — phải đo lại sau mỗi vòng (cơ chế đã có: `verify-vong12-chunk` 16 PASSED trong battery này). Không cần chuẩn bị tách chunk lúc này.

**Ghi chú — Comment cũ nhắc tên hàm `startHandDrop` đã xóa: còn nguyên, nay đếm được 6 chỗ (không chỉ 2).**
- `startHandDrop` **không còn tồn tại** trong `src/` (grep `const startHandDrop` / `function startHandDrop` = 0 kết quả; chỉ còn comment nhắc tên). Các chỗ còn nhắc tên cũ:
  - `src/three-runtime/gauzeSnap.ts:353` ("điểm nối mới cho đường rơi tay (startHandDrop, App.tsx)") và `:387` ("caller (startHandDrop, App.tsx) rơi tiếp theo R10 như cũ") — đã ghi từ Phiên 04.
  - `src/App.tsx:1479` ("(đường rơi lưới Vòng 25) và startHandDrop (đường rơi tay)") và `:2600` ("đúng thứ tự hôm nay trong startHandDrop: …").
  - `src/hand-tracking/handSession.ts:111` ("toàn bộ biến cục bộ của startHandDrop/dropStep hôm nay") và `:431` ("Tạo session rơi — startHandDrop hôm nay (App.tsx:2702-2846)…").
- Chỉ là comment, không ảnh hưởng hành vi — sửa wording khi chạm file lần sau (doc drift nhỏ, cùng họ với drift Phiên 04 đã ghi). Lưu ý: `handSession.ts:431` ghi khoảng `App.tsx:2702-2846` cho "startHandDrop hôm nay" — khoảng này bao trùm shell tay (`applyHandSessionEffects` `:2695`, `tickHandDrop` `:2765`, `handleHandEvent` `:2783`), không sai rõ rệt nên không tính là địa chỉ chết; chỉ tên hàm là cũ.

**Ghi chú — Nhánh `grab` ghi đè `grab` đang cầm mà không có guard. CÒN NGUYÊN.**
- Vị trí: `src/hand-tracking/handSession.ts:560–620` — nhánh `grab` không kiểm `state.grab` đã tồn tại hay chưa; nếu một sự kiện `grab` thứ hai tới trong lúc đang cầm, reducer tạo `grab` mới và ghi đè, vật cũ bị bỏ rơi giữa không trung (không có drop session nào cho nó, không có `release` nào dọn dẹp). Hiện tại panel chặn ở nguồn (`HandCameraPanel.tsx:726–728`: `'grab'` khi đang cầm thì không phát — theo Phiên 04; chưa kiểm lại dòng này trong phiên này), nên đây chỉ là thiếu phòng thủ chiều sâu ở reducer — chưa phải lỗi kích hoạt được. Đề xuất (làm chung khi sửa KT-02, cùng vùng vòng đời grab/drop): nhánh `grab` bỏ qua sự kiện khi `state.grab` đã tồn tại (hoặc kết thúc grab cũ đúng luật trước khi nhận grab mới).

**Ghi chú — Tên file doc V34 (HONEST vs TRUTHFUL) đã được ghi nhận trong doc V34 §5.1, không phải phát hiện code.**
- Biên bản Phiên 04 §3 gọi doc triển khai là `INTL_VONG34_WF04_TRUTHFUL.md`, brief parent gọi `INTL_VONG34_WF04_HONEST.md`; V34 làm theo brief (HONEST) và ghi rõ mâu thuẫn. Kỹ thuật chỉ ghi nhận để Phiên 05 khỏi tìm file TRUTHFUL — thuộc phạm vi Tổng quan, không có hành động code.

---

## 3. Kiểm tra bài học V12 (App chỉ nói với engine nặng qua event/dynamic import)

- **V34 không vi phạm.** V34 không chạm `App.tsx` (chỉ 2 comment trong `handSession.ts`); không thêm import, event hay dynamic import nào mới. `commitHandSlot` vẫn chỉ gọi `applySlotPatch` — hàm thuần trong `handSession.ts` (`App.tsx:2559–2567`), module đã được App import tĩnh từ V32 cùng nhóm `applyPositionPatch` / `applyRotationPatch` / `applyIncidentAnglePatch` (`App.tsx:174–182`).
- **Không có đường mới nào từ App tới engine nặng:** các import tĩnh nặng vẫn là những import cũ (`neuralConnectionEngine` `:226`, `labSoundEngine` `:241`, `IsoGUMMetrologyEngine` `:250` — đều có từ trước V34); `LabViewport3D` vẫn lazy (`:56`), `NeuralDeviceNetworkModal` vẫn lazy (`:118`). Đường duy nhất từ tay tới viewport vẫn là các event `openlab:*` cũ.
- **Mẫu wrapper được giữ:** `commitHandSlot` không reconcile như wrapper góc, có comment giải thích đúng lý do — đúng mẫu đã chốt từ V32/V33.

---

## 4. PHÁN XỬ S-4 mid-fall (Phiên 04 §1.3.7 giao cho Kỹ thuật ở Phiên 05 — BẮT BUỘC)

### 4.1 Câu hỏi

Các tick rơi giữa chừng chỉ phát `commit-position` nên reconcile tạm kéo vị trí logic về kệ; comment trong code khẳng định "vô hại" nhưng không có test nào assert tầng trực quan không nhấp nháy. Tổng quan giao Kỹ thuật xác nhận: **(i)** trực quan thật sự theo tay thì chỉ cần sửa comment thành "chưa có test hành vi mid-fall"; hay **(ii)** trực quan đọc vị trí logic thì đây là glitch hiển thị ~200–300 ms trong trường hợp biên (chuột đưa vật lên kệ giữa lúc tay đang cầm) và cần vòng sửa riêng.

### 4.2 Chuỗi bằng chứng (đọc code thật, địa chỉ đo trong phiên này)

**Bước 1 — Trong lúc cầm, trực quan đúng là theo tay, không đọc vị trí logic.**
- `LabViewport3D.tsx:5836–5838` (settle loop): vật đang cầm (`handHeldRef.current === inst.instanceId`) được `continue` — settle loop **không** kéo ngược về vị trí logic.
- `LabViewport3D.tsx:6375–6397` (khối dẫn vật theo tay): `heldObj.position` được damp (λ=14) về `hc.heldPoint` (điểm tay), không về `inst.transform.positionM`.
- Comment ở `handSession.ts:950–957` ("tầng trực quan theo tay, không đọc vị trí logic") **đúng — nhưng chỉ trong lúc cầm**.

**Bước 2 — Ngay khi buông, trực quan ngừng theo tay và chuyển sang đọc vị trí logic.**
- Nhánh release trong reducer phát `{ kind: 'dispatch-grab-state', heldInstanceId: null }` (`handSession.ts:706–708` — phát cho cả `release`/`place`/`tracking-lost`).
- App chuyển tiếp thành event `openlab:hand-grab-state` (`App.tsx:2714–2717`); viewport nhận ở `LabViewport3D.tsx:10246–10247` và đặt `handHeldRef.current = null`.
- Hệ quả: từ tick rơi đầu tiên trở đi, cả hai cơ chế ở Bước 1 đều tắt — settle loop không còn bỏ qua vật (`:5836` sai điều kiện), khối dẫn theo tay không còn chạy (`heldId` null → `heldObj` undefined, `:6375–6397` bỏ qua). **Vật rơi được vẽ hoàn toàn từ vị trí logic** `inst.transform.positionM`, qua `instancesRef.current` (mirror prop, `:2630`) với damp λ=14 về `[tx, ty, tz]` (`:5840–5858`).

**Bước 3 — Trong các tick rơi giữa chừng, vị trí logic bị reconcile kéo về kệ.**
- `stepHandDrop` chỉ phát `commit-slot` khi `res.landed` (`handSession.ts:950–957`: `shelfLanding = res.landed && !drop.handVerdict && !drop.handRedock && !drop.handGauze && slot === 'shelf'`); các tick chưa landed chỉ push `commit-position` với vị trí rơi (`:958–962`).
- `commitHandPosition` luôn chạy reconcile (`App.tsx:2523–2532`: `reconcileCumulativeLabMeasurements(applyPositionPatch(...))`).
- Nhánh kệ trong reconcile (`App.tsx:1732–1756`, trong hàm định nghĩa ở `:1499`) ghi đè `positionM` thành `[slotX, 0,138, -0,45]` (Y = 0,138 m, Z = −0,450 m) mỗi khi `attachmentSlot === 'shelf'` — tức **mọi tick rơi giữa chừng, vị trí logic của vật = vị trí kệ, không phải vị trí rơi**.
- Chỉ ở tick landed, `commit-slot` (đi trước `commit-position` trong cùng mảng effects, `:956–963`) mới đổi slot sang `'bench'`, và `commit-position` ngay sau đó mới chạy reconcile với slot `'bench'` (khôi phục scale 1:1, vị trí đáp bàn).

**Bước 4 — Độ lớn và thời lượng của glitch (ước tính từ hằng số thật, không đo tay thật).**
- Thời gian rơi từ độ cao tay tối đa 0,35 m ≈ 0,267 s (t = √(2h/g), g = 9,80665 — đã tính ở Phiên 03/04, hằng số không đổi); buông thấp hơn thì ngắn hơn, nhưng cửa sổ 300 ms của KT-02 cho thấy độ cao buông thường gặp vẫn trong khoảng này.
- Settle loop damp λ=14: sau ~71 ms đã đi được ~63% quãng đường từ vị trí buông về vị trí kệ; sau ~215 ms đi được ~95%. Vị trí kệ (Z = −0,450 m, mép sau bàn) thường cách vị trí buông trên bàn vài chục cm theo Z — tức **vật trượt thấy được về phía kệ trong suốt thời gian rơi**, rồi ở tick landed lại damp ngược về vị trí đáp bàn. Tổng cửa sổ glitch ~200–300 ms (một lần trượt đi + một lần trượt về).
- Trường hợp biên hẹp: chỉ xảy ra khi **chuột đưa vật lên kệ giữa lúc tay đang cầm** (đường cầm chính đã bị chặn ở `findNearestHandTarget` từ V33; đây là trạng thái dư do chuột tạo ra) rồi buông xuống bàn. Không xảy ra trong luồng tay thuần túy.

### 4.3 Kết luận: **(ii) — glitch hiển thị thật, cần vòng sửa riêng (nhỏ)**

- Khẳng định "vô hại" trong comment `handSession.ts:942–948` là **sai ở tầng trực quan**: lập luận "mỗi tick bị supersede bởi tick sau" chỉ đúng ở tầng logic (vị trí cuối đúng, scale cuối 1:1), còn tầng trực quan **đọc vị trí logic trong suốt thời gian rơi** (Bước 2) nên mỗi tick giữa chừng đều đẩy vật về phía kệ trên màn hình. Comment cũng sai về tiền đề: "tầng trực quan theo tay" chỉ đúng khi đang cầm, không đúng khi đang rơi.
- Không xếp nghiêm trọng vì: (a) trạng thái cuối sau tick landed là đúng (slot `'bench'`, vị trí đáp bàn, scale 1:1); (b) trường hợp biên hẹp — cần chuột can thiệp giữa lúc cầm; (c) không sai guard, không sai điểm, không mất dữ liệu; (d) chỉ lỗi trực quan ~200–300 ms rồi tự hết. Xếp **NÊN SỬA, đầu bảng trong tier này**.
- Hệ quả cho doc V33: doc V33 §2.2 câu "vô hại — … tầng trực quan theo tay, không đọc vị trí logic" cần được đính chính trong doc của vòng sửa (mục doc có tên), không phải chỉ sửa comment code.

### 4.4 Phương án sửa (đề xuất cho vòng sửa — cùng vòng KT-02, xem §6)

- **Phương án A (khuyến nghị, nhỏ):** trong `stepHandDrop`, phát `commit-slot` ngay ở **tick rơi đầu tiên** (thay vì chỉ tick landed) khi `slot === 'shelf'` và không có verdict nào — tức nới điều kiện `shelfLanding` (`:950–957`) thành `(!drop.handVerdict && !drop.handRedock && !drop.handGauze && slot === 'shelf')` cho mọi tick, nhưng chỉ phát 1 lần (đánh dấu đã flip trong session để tick sau không phát lại). Khi slot đã là `'bench'` từ tick đầu, reconcile không còn kéo vị trí logic về kệ trong các tick sau; vị trí rơi giữa chừng được giữ nguyên. Thay đổi ~5 dòng trong 1 hàm thuần + 2–3 assert harness: (1) sau release với slot `'shelf'`, tick rơi đầu tiên phát đúng 1 `commit-slot` **trước** `commit-position`; (2) vị trí logic sau reconcile ở các tick giữa chừng ≠ tọa độ kệ `[*, 0,138, −0,450]`; (3) tick landed vẫn chỉ có 1 `commit-slot` tổng cộng (không phát trùng).
- **Phương án B (không khuyến nghị):** dạy reconcile bỏ qua nhánh kệ khi vật đang có drop session đang chạy — cần truyền trạng thái drop vào `reconcileCumulativeLabMeasurements` (hàm dùng chung cho cả chuột), phạm vi lớn hơn, rủi ro lan sang đường chuột. Chỉ xem xét nếu phương án A gặp vấn đề về thứ tự `setScene`.
- **Giới hạn bằng chứng còn lại sau sửa:** harness vẫn chỉ assert được vị trí logic sau reconcile, không assert được `Object3D` không nhấp nháy trên màn hình thật — độ trơn tru cuối cùng vẫn chỉ kiểm được bằng mắt sau merge (xem KT-06 (e)). Comment "vô hại" phải sửa thành mô tả đúng cơ chế mới, không chỉ đổi thành "chưa có test".

---

## 5. Cách đếm tổng PASS (chạy thật toàn bộ battery trong phiên này, theo cách chốt Phiên 02/03/04)

**Phương pháp:** chạy thật từng script `scripts/verify-*.ts` bằng `tsx`, lưu output từng script (`/tmp/phien05/*.log`), chỉ lấy **dòng tổng kết top-level** của mỗi script (không cộng dồn output lồng nhau của các script chạy lại suite con bằng `execSync` — V32/V33 đều làm vậy).

| Nhóm | Số script | Cách đếm | Tổng |
|---|---|---|---|
| Định dạng chuẩn `"N PASSED, M FAILED"` (top-level) | 50 | cộng trực tiếp số PASSED | **3.146** (0 FAILED, 3 SKIP) |
| Định dạng khác, script tự báo tổng N/M hoặc "N PASS" | 16 | lấy số script tự báo | **424** (4+5+3+59+4+10+25+15+17+24+12+43+49+62+40+52 — khớp đúng Phiên 02/03/04, kiểm lại từng script trong phiên này: continuous-physics-core 4/4 modules, hermes-5 5/5, neural-layout 3/3, standard-equipment 59/59, fluid-micro 4, fluid-sim 10, full-system 25, host-image-bridge 15 test #1–#15, neural-link 17, scientific-interaction 24, ux-wiring 12, vong10-nonce 43, vong15-data-policy 49, vong7-scene 62, vong7-scorm 40, vong9-lti 52) |
| Định dạng khác, script KHÔNG báo tổng số check | 4 | không có tổng số để cộng | — (all-formulas, assembly-acceptance, mapping, solution-and-optics-physics — đúng 4 script Phiên 02/03/04 đã liệt kê) |
| **Tổng cộng** | **70** | | **70/70 exit 0, 0 FAIL** |

- 3.146 = 3.053 (Phiên 04) + 89 (Vòng 34) + 4 (V15 mới) — **khớp đúng**, phần đếm chuẩn của Phiên 04 được tái lập hoàn toàn. Script chuẩn tăng 49 → 50 (thêm verify-vong34).
- 16 script tự báo tổng vẫn là 424 như Phiên 02/03/04 (kiểm lại từng script trong phiên này).
- **3.049 / 3.103 vẫn KHÔNG trích dẫn** làm "tổng số check PASS" trong tài liệu chính thức. Cách trích dẫn được: **"70/70 script verify exit 0, 0 FAIL; 3.146 PASSED (định dạng chuẩn) + 424 (16 script còn lại tự báo tổng) + 4 script không có tổng số check"**.
- Lưu ý cho phiên sau: `verify-vong32-rotate-race` và `verify-vong33-a2-shelf` đều chạy lại suite con bằng `execSync` bên trong — đếm battery chỉ dùng dòng tổng kết top-level của từng script (vd V32 top-level là `Vòng 32 rotate-race: 89 PASSED`, không phải dòng `256 PASSED` của V30 lồng bên trong; V33 top-level là `Vòng 33 a2-shelf: 73 PASSED`). Đề xuất dài hạn (như Phiên 02/03/04): chuẩn hóa mọi script in một dòng `"N PASSED, M FAILED"` duy nhất.

---

## 6. Kết luận kỹ thuật + đề xuất thứ tự

Hệ thống **đạt checkpoint**: tsc 0, build 0 (4,63 s), 70/70 script xanh, chunk dưới trần (dư 50.806 B). **Vòng 34 triển khai đúng, không lỗi mới do V34 gây ra** (guard OR đúng, check bi đúng, nhánh s3f đúng, quét dead-asset khớp số, fixture V15/i18n không vỡ suite nào, catalog + i18n đồng bộ). Nhưng **CHƯA đủ điều kiện "hoàn thiện (local)"** vì còn **5 mục NÊN SỬA** (S-4 mid-fall nay đã phán xử xong là glitch thật — đầu bảng; KT-02 — phạm vi đã chốt vẫn đúng sau V34; KT-03; KT-04 — vẫn 9 chuỗi; KT-05 — vẫn 0 `aria-live`), trong đó S-4 + KT-02 là hai mục nặng nhất còn lại ở tầng tay.

Thứ tự đề xuất cho Điều hành (theo quyết định Phiên 04, không đổi về V35; chỉ bổ sung S-4 vào V36):

1. **Giữ V35 = WF-05 bước 1** (đã chốt Phiên 04 §4). Không có phát hiện nào trong phiên này leo hạng trên WF-05 bước 1: S-4/KT-02 đều là lỗi tầng tay cần chuỗi thao tác biên mới kích hoạt, còn WF-05 bước 1 chặn workflow thật (b.2/b.4 không bao giờ pass).
2. **V36 = KT-02 + S-4 gộp trong cùng một vòng.** Lý do gộp (không phải 2 mục trá hình): cùng đúng 1 hàm `stepHandDrop` (`handSession.ts:866–1027`) + cùng test harness (1 script, 2 nhóm assert: 0 commit oan khi cầm lại + `commit-slot` sớm khi rơi từ kệ); S-4 chỉ là ~5 dòng nới điều kiện `shelfLanding` trong cùng hàm KT-02 đã phải mở ra. Nếu Điều hành giữ nghiêm quy tắc "1 mục/vòng" thì tách ra: S-4 làm V36, KT-02 dời sang V37, vòng doc dời sang V38 — Kỹ thuật không khuyến nghị phương án tách này vì nó dời cả chuỗi doc/WF-15/N-2 thêm 1 vòng chỉ để tách 2 thay đổi trong cùng 1 hàm.
3. **V37 = vòng doc riêng** (giữ theo Phiên 04 §4; kèm đính chính doc V33 §2.2 về S-4 + 6 comment `startHandDrop` cũ + tên doc V34 HONEST/TRUTHFUL nếu Tổng quan thấy cần).
4. Sau đó giữ nguyên backlog Phiên 04: V38 WF-15 → V39 N-2 → V40 WF-05 bước 2 → V41 A3 (KT-03) → KT-04 + KT-05 gộp 1 vòng (cùng vùng i18n/a11y panel + reducer) → các mục còn lại theo backlog.

Mọi mục còn lại đều thuộc loại "chỉ kiểm được bằng tay thật / máy thật sau merge" (dấu chiều xoay `HAND_ROTATE_SIGN = -1`, cảm giác cầm/buông/đặt lên lưới, độ trơn tru mid-fall sau khi sửa S-4, hằng số mapping Z, FPS/trễ thực tế) — đã ghi rõ, không giấu.

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 05, 2026-11-27. Chỉ đọc + đánh giá + chạy kiểm định; không sửa code, không git/push/merge.
