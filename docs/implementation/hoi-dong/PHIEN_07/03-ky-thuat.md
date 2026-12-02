# BÁO CÁO ĐÁNH GIÁ — AI KỸ THUẬT, PHIÊN 07

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–36 + Iron Man GĐ1–GĐ5 (sau Vòng 36).
**Vai trò theo điều lệ §1.3:** code, kiến trúc, hiệu năng, test, i18n, WCAG, dữ liệu/camera; không phán xét nội dung khoa học/sư phạm thay Chuyên môn; không đề xuất tính năng mới khi còn lỗi cũ chưa sửa.
**Phương pháp:** đánh giá viên độc lập (Phiên 07 do parent điều phối trực tiếp 4 đánh giá viên, khôi phục đúng điều lệ §2 bước 1 sau lệch quy trình Phiên 06). Mọi phát hiện đều đọc code thật + chạy kiểm định thật. Chỉ đọc + đánh giá; không sửa code/script/doc, không git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.

## 0. Số liệu chạy thật (kiểm định lại toàn bộ trong phiên này)

| Kiểm định | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0, build trong 3,37 s |
| Chunk chính | `dist/assets/index-DJQ1UY91.js` = **1.001.898 B** (trần 1.048.576 B, dư **46.678 B** = 4,45%; **+195 B** so với Vòng 35) |
| Toàn bộ battery `scripts/verify-*.ts` | **72/72 script exit 0, 0 FAIL** (chạy thật toàn bộ, ~12 phút; grep toàn bộ log: không có dòng nào "N FAILED" với N > 0) |
| Tổng PASSED (cách chốt Phiên 02: chỉ đếm dòng top-level định dạng chuẩn "N PASSED, M FAILED", lấy dòng tổng kết cuối mỗi script; 20 script cũ không có dòng tổng kết chuẩn nên đóng góp 0 — cùng cách đếm với mốc 3.146) | **3.316 PASSED** (3.146 + 93 của V35 + 77 của V36 = 3.316, khớp đúng số học) |
| Script V36 `scripts/verify-vong36-kt02-s4.ts` | **77 PASSED, 0 FAILED** (chạy lại độc lập, exit 0) |
| `scripts/verify-i18n.ts` | **256 PASSED, 0 FAILED, 2 SKIP** (2 SKIP đều là KaTeX CSS tsx, như mọi phiên trước) |
| FPS / độ trễ tay→vật | **chưa đo** (thuộc bảng "chưa đo" của Ứng dụng, không bịa) |

Hai dòng log `[lti/launch] id_token verification failed` trong `verify-vong9-lti-launch.log` là đầu ra kỳ vọng của test phủ định (assert token sai bị từ chối); script exit 0.

## 1. Kết luận tổng thể

Vòng 36 triển khai đúng kỹ thuật, không gây lỗi mới: KT-02a/KT-02b/S-4 đều khớp đặc tả Phiên 06 §3, battery chạy lại xanh hoàn toàn, chunk chỉ tăng 195 B. **KT-02 ĐÃ ĐÓNG ở tầng logic** (xem §5). Không có phát hiện nghiêm trọng mới. Phát hiện quan trọng nhất của phiên này là **KT-05 ĐÃ ĐƯỢC ĐỊNH NGHĨA LẠI** (xem §4) — Phiên 06 giao bắt buộc, nay đã xác nhận độc lập bằng grep + truy vết đường thông báo thật: KT-05 không phải "0 lần `aria-live`" (đã sai), cũng không phải "đã đóng" — nó là "trạng thái tay chưa được thông báo đầy đủ/có chủ ý cho screen reader", mức nên sửa, gộp lại được với KT-04.

**Tóm tắt đếm phát hiện:** **NGHIÊM TRỌNG 0** · **NÊN SỬA 3** (KT-07-S-1 KT-03; KT-07-S-2 KT-05 định nghĩa lại; KT-07-S-3 KT-04) · **GHI CHÚ 7** (KT-07-G-1…G-7).

## 2. Phát hiện

### 2.1 Nghiêm trọng (0)

Không có phát hiện nghiêm trọng mới. V36 không gây regression nào (battery 72/72 xanh, tsc/build 0, chunk +195 B).

### 2.2 Nên sửa (3)

**KT-07-S-1 — KT-03 (= A3) còn nguyên; phạm vi V41 vẫn đúng.**
- Vị trí: `src/hand-tracking/handMath.ts:1507–1557` (`decideRotateTarget`), nhánh `held` `:1519–1528`; call site `src/hand-tracking/handSession.ts:793–798`.
- Hành vi hiện tại: nhánh `held` chỉ kiểm khoảng cách 2 tay tới vật đang cầm (`dA`/`dB < HAND_ROTATE_TARGET_RADIUS_M`), **không kiểm `attachedToInstanceId`/`attachmentSlot`** — trả `held` nguyên vẹn. Call site đưa `heldInst` nguyên trạng vào (kể cả khi đang ở slot `'inside-vessel'`). Nhánh chưa-cầm vẫn lọc đúng (`:1536`: `if (c.attachedToInstanceId) continue;` + lọc `'shelf'` ở `:1537`).
- Hành vi đúng: comment trên hàm ghi "Vật con đang gắn … KHÔNG BAO GIỜ là đích" — nhánh `held` phải thực thi câu đó như nhánh chưa-cầm.
- Đề xuất sửa: như Phiên 01–06 — nhánh `held` trả `null` khi `held.attachedToInstanceId !== null`. Rất nhỏ: 1 điều kiện + test. Giữ ở backlog #9 (V41 A3). V36 không chạm `handMath.ts` nên lỗi đi nguyên vẹn.

**KT-07-S-2 — KT-05 ĐỊNH NGHĨA LẠI (xem §4 đầy đủ): trạng thái tay chưa được thông báo đầy đủ/có chủ ý cho screen reader.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx:1085` (`<p …>{status}</p>` không có `aria-live`/`role="status"`); panel có **0 lần `aria-live`**; **0 lần `focus-visible`** trong panel (và 0 lần trong `LabViewport3D.tsx`).
- Hành vi hiện tại: status panel không được báo cho screen reader; các sự kiện tay rời rạc (buông/đặt/mất dấu/đổi chế độ 1↔2 tay) không có kênh thông báo riêng có chủ ý — chỉ "ké" qua toast live region và announce chọn vật (xem §4).
- Hành vi đúng: sự kiện tay rời rạc được announce qua live region có chủ ý (chỉ sự kiện rời rạc, không announce mọi thay đổi status theo khung hình, theo đúng mẫu `sceneLiveMessage` debounce 500 ms của viewport); nút panel có `focus-visible`.
- Đề xuất sửa: thêm `aria-live="polite"`/`role="status"` cho trạng thái rời rạc của tay (hoặc nối vào live region sẵn có của viewport `LabViewport3D.tsx:12370`) + `focus-visible:outline` cho các nút panel; ~10–20 dòng + test render probe. **Gộp lại được với KT-04 thành 1 vòng** (cùng vùng i18n/a11y panel + reducer, như Phiên 04 §6 đã nêu; Phiên 06 tách tạm thời chỉ vì chờ định nghĩa — nay định nghĩa đã có).

**KT-07-S-3 — KT-04 (9 chuỗi tiếng Việt hardcode) còn nguyên; V36 không thêm chuỗi mới.**
- Vị trí (đếm lại bằng grep trong phiên này, nội dung không đổi so với Phiên 05; số dòng trôi do V35/V36 chèn dòng): panel `src/components/hand-tracking/HandCameraPanel.tsx:177` (`'Đang nạp mô hình nhận diện tay…'`), `:468` (`'Mô hình: máy chủ local'` / `'Mô hình: CDN (Vòng 3 sẽ đưa về local)'`), `:469` (`'Đang mở camera…'`), `:1032` và `:1081` (badge `2 TAY`), `:1105` (đoạn hướng dẫn dài "Chụm ngón cái + ngón trỏ để cầm…"); reducer `src/hand-tracking/handSession.ts:579` (`'Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi chụm lại'`), `:622` (`` `🤏 Đang cầm ${...} — di chuyển tay để di chuyển thiết bị` ``), `:714` (`'Mất dấu tay — đã đặt vật xuống'`).
- Hành vi hiện tại: chế độ en vẫn hiện tiếng Việt ở 9 chỗ; `verify-i18n` 256 PASSED chỉ kiểm key parity vi/en nên không bắt được chuỗi literal nào.
- Đề xuất sửa: như Phiên 04 — đưa cả 9 chuỗi vào key `layout.*` vi+en (message `:622` cần key mới có tham số `{name}`; 3 key mới cho reducer); bổ sung check "không còn chuỗi vi hardcode trong JSX panel + effect `notify` của handSession" vào `verify-i18n` hoặc `verify-vong16-i18n-leftover`. Giữ ở backlog #14, gộp với KT-05 (KT-07-S-2).

### 2.3 Ghi chú (7)

**KT-07-G-1 — V36 triển khai đúng kỹ thuật (đối chiếu từng điểm chạm, xem §5).**
- KT-02a: nhánh `grab` `handSession.ts:610–616` (`delete nextDrops[target.instanceId]`, state trả về kèm `drops: nextDrops`) ✓. KT-02b: `stepHandDrop` `:887–896` kiểm `state.grab?.instanceId === instanceId` ngay đầu vòng lặp mỗi drop, TRƯỚC mọi commit/dock/`commit-slot`, gỡ drop khỏi map, 0 effect ✓. S-4 phương án A: `shelfLanding` `:979–984` (bỏ `res.landed`, thêm `!drop.shelfSlotFlipped`), cờ `shelfSlotFlipped: boolean` (`:131`), khởi tạo `false` (`:511`), mang theo ở tick chưa landed (`:1005`) ✓. Không thêm `cancelAnimationFrame`: vòng rAF tự dừng khi map rỗng (`App.tsx:2766–2780` `tickHandDrop` kiểm `Object.keys(s.drops).length === 0`) ✓. Comment `App.tsx:2760–2765` đã cập nhật ghi V36 sửa KT-02 (không đổi logic rAF) ✓.
- Range reconcile kệ hiện hành đọc lại tới dấu `}` đóng: comment `:1732`, `if` `:1733`, object đóng `:1761`, `}` `:1762`; `slotY = shelfRaisedTierLocalY = 0.138` (`App.tsx:1562`); `case 'commit-slot':` ở `:2709` — khớp doc V36 §2. Mục doc có tên của V36 ĐẠT ĐỦ (đã kiểm các check §7 của script V36 bằng mắt: range `1732–1762`, đính chính V33 §2.2, cờ `shelfSlotFlipped`, mục "KHÔNG làm", trigger không kích hoạt).
- Không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge ✓.

**KT-07-G-2 — Câu "vô hại" cũ: đã sửa đúng chỗ trong code, nhưng vẫn còn sót 1 chỗ trong header script V33 (để V37).**
- Kiểm độc lập lại khẳng định của Phiên 06: cụm "vô hại" **KHÔNG** nằm trong doc V33 (`grep "vô hại" docs/implementation/INTL_VONG33_A2_SHELF.md` → 0 kết quả) — Phiên 06 đính chính đúng. Nó **CÓ** trong header script V33 (`scripts/verify-vong33-a2-shelf.ts:39–40`: "vô hại: mỗi tick bị supersede").
- Trong `handSession.ts`, comment cũ `:942–948` đã viết lại thành khối `:958–977`: ghi đúng glitch ~200–300 ms + ghi rõ câu "vô hại" cũ là SAI ở tầng trực quan + ghi đúng cơ chế mới (commit-slot ngay tick rơi đầu tiên, chỉ 1 lần). Cụm "mỗi tick bị supersede" không còn trong `handSession.ts` (script V36 §5 khóa bằng check tĩnh, đã chạy xanh).
- Còn sót: header script V33 `:39–40` vẫn giữ nguyên chữ cũ — doc V36 §5 đã ghi rõ "không sửa ngược … script verify V33 cũ — drift đó thuộc vòng doc V37". Ghi nhận cho V37, không phải lỗi code.

**KT-07-G-3 — Nhánh `grab` ghi đè grab đang cầm vẫn không có guard ở tầng reducer; panel chặn ở nguồn nên chưa kích hoạt được.**
- Vị trí: `src/hand-tracking/handSession.ts:563–617` (nhánh `grab` không kiểm `state.grab` trước khi tạo grab mới; vật đang cầm cũ sẽ bị bỏ lại không grab, không drop — lơ lửng).
- Bằng chứng chặn ở nguồn: `src/components/hand-tracking/HandCameraPanel.tsx:739–741` — khi `st.holding`, mọi event `'grab'` đều `return` sớm ("'grab' khi đang cầm thì không phát"). Đây là guard duy nhất; không có guard tầng reducer làm lưới an toàn thứ hai (khác với KT-02b, vốn có lưới thứ hai trong `stepHandDrop`).
- Đề xuất: không đưa vào vòng riêng; nếu vòng nào chạm nhánh `grab` thì thêm 1 dòng guard (`if (state.grab) return { state, effects: [] }` hoặc tạo drop cho vật cũ) + test. Mức ghi chú, kế thừa Phiên 05/06.

**KT-07-G-4 — KT-06 (giới hạn harness) còn nguyên, thêm 2 giới hạn mới phát hiện khi rà script V36.**
- 5 giới hạn cũ (Phiên 05) + giới hạn (e) do S-4 còn nguyên: harness không kiểm được (a) thứ tự batching thật của React khi `commit-slot` + `commit-position` là 2 `setScene` riêng trong cùng tick, (b) thứ tự phát sự kiện thật của panel, (c) sync effect viewport, (d) reconcile thật, (e) hành vi trực quan trong các tick rơi giữa chừng (chỉ đọc vị trí logic, không đọc `Object3D`; độ nhấp nháy chỉ kiểm được bằng mắt sau merge, D-31).
- **Mới (f):** check §0 của script V36 `check('re-grab window = 300 ms (HAND_REGRAB_WINDOW_MS)', true)` là hằng đúng — không chứng minh gì. Hằng `HAND_REGRAB_WINDOW_MS = 300` có thật (`handMath.ts:301`, dùng ở `handSession.ts:322`), nhưng test cầm lại chỉ thử ở 50 ms sau release, không thử biên 299 ms / 301 ms. Nếu vòng sau chạm cửa sổ cầm lại thì bổ sung test biên.
- **Mới (g):** mô hình `shelfSnap()` của FakeApp giả định 1 vật trên kệ (vị trí `[0, 0.138, -0.45]`, slotX = 0); reconcile thật tính `slotX` theo chỉ số trong `shelfItems` (`App.tsx:1734–1741`), nhiều vật thì slotX ≠ 0. Test §4 chỉ dùng 1 vật nên mô hình đúng trong phạm vi test; không phải lỗi, chỉ là giới hạn mô hình cần ghi rõ khi tái dùng harness.
- Không script nào import `App.tsx` (đúng như Phiên 03/04/05/06).

**KT-07-G-5 — KT-07 còn nguyên: `shouldTryWebWorker` vẫn chỉ gọi trong test.**
- `grep` toàn `src/` + `scripts/`: định nghĩa duy nhất tại `src/hand-tracking/handPerf.ts:46`, 0 caller ngoài `scripts/verify-vong28-hand-perf.ts`. Đúng thiết kế (cổng Web Worker chưa bật, GĐ4 §6 "CHỈ đánh giá, không xây") — không phải lỗi. Giữ nguyên, không đưa vào vòng.

**KT-07-G-6 — KT-08 chunk: dư 46.678 B (4,45%), tốc độ tăng chậm lại sau V36.**
- Chuỗi tăng: V34 997.770 B → V35 1.001.703 B (**+3.933 B**) → V36 1.001.898 B (**+195 B**). V36 chỉ tốn ~1/20 mức tăng của V35 — dễ hiểu vì V36 là vòng logic nhỏ trong 1 hàm thuần + test harness (harness không vào chunk).
- Với dư 46.678 B: đủ cho nhiều vòng logic nhỏ cỡ V36, hoặc ~10 vòng cỡ V32; tính năng nào thêm > ~46 kB vào chunk chính sẽ vỡ trần — phải đo lại sau mỗi vòng (cơ chế đã có: `verify-vong12-chunk` 16 PASSED trong battery này). Không cần chuẩn bị tách chunk lúc này.

**KT-07-G-7 — Bài học V12 còn giữ: App.tsx chỉ nói với engine nặng qua event/dynamic import; V36 không thêm đường nào.**
- V36 chỉ chạm `handSession.ts` (module thuần: không import React, không import App; chỉ import type-only từ `LabViewport3D` — `PhysicalDockTargetSlot`, bị xóa lúc biên dịch, không phải phụ thuộc runtime) + 1 khối comment `App.tsx:2760–2765` (không đổi logic).
- `App.tsx` vẫn lazy-load engine nặng qua dynamic import (`LabViewport3D` `:57`, `HandCameraPanel` `:135`, các panel/modals `:35–203`); nhóm import tĩnh `handSession` (`App.tsx:174–182`) vẫn là các hàm thuần + type, như từ V32. Không thêm import, event hay dynamic import mới.

## 3. Vòng 36 có lỗi mới không — rà script verify mới (audit assert)

Đã đọc toàn bộ `scripts/verify-vong36-kt02-s4.ts` (509 dòng) và đối chiếu từng nhóm assert với code thật:

| Nhóm | Assert | Kết luận audit |
|---|---|---|
| §0 fixture | Vật bàn slot `bench`, vật kệ slot `shelf` tại `[0, 0.138, -0.45]` | Đúng; vị trí kệ khớp `App.tsx:1562` (`slotY = 0.138`) + `:1732–1762`. Trừ check `re-grab window = 300 ms` là hằng đúng — xem KT-07-G-4 (f). |
| §1 KT-02a | Buông → cầm lại 50 ms sau release → drop bị xóa ngay; 30 tick sau: 0 commit-position/dock/commit-slot cho vật đó; map rỗng; grab giữ nguyên | **Đúng thứ nó khẳng định.** Đây là assert cốt lõi của KT-02a và nó bắt đúng hành vi (nhánh `grab` xóa drop). Lưu ý: chỉ thử cầm lại ở 50 ms, không thử biên 300 ms. |
| §2 KT-02b | State tổng hợp (grab + drop "sống sót" qua đường không qua reducer) → `stepHandDrop` phát 0 effect cho vật đang cầm, gỡ drop khỏi map; vật còn lại đúng 1 commit-position; tick sau vẫn 0 effect | **Đúng thứ nó khẳng định.** Cách dựng state tổng hợp là đúng để kiểm lưới an toàn thứ hai độc lập với KT-02a. |
| §3 hai vật | Buông 2 vật, cầm lại A → drop A xóa, drop B còn; B đáp xong: slot flip `bench`, đáp đúng điểm buông, đúng 1 commit-slot tổng cộng; A sau lúc cầm lại: 0 effect | **Đúng thứ nó khẳng định.** Bao cả hồi quy slot-flip của V33. |
| §4 S-4 | Tick rơi đầu tiên phát commit-slot `bench` TRƯỚC commit-position; 4 tick giữa chừng sau reconcile: vị trí logic ≠ tọa độ kệ; landed: tổng cộng đúng 1 commit-slot; ctx đóng băng (slot mãi `shelf`): 30 tick chỉ 1 commit-slot (khóa cờ `shelfSlotFlipped` độc lập với slot thật); có verdict lưới: 0 commit-slot + dock `on-gauze` + y = 0,093 | **Đúng thứ nó khẳng định.** Trường hợp ctx đóng băng là assert mạnh nhất của nhóm này — nó chứng minh cờ làm việc ngay cả khi slot không bao giờ flip trong ctx. |
| §5 khóa tĩnh | Thứ tự check grab < commit-slot/commit-position/dock trong source; `shelfLanding` không còn `res.landed`, có `!drop.shelfSlotFlipped`, đủ điều kiện không-verdict + slot shelf; cờ mang theo ở tick chưa landed; comment cũ đã xóa, comment mới ghi đúng; không `requestAnimationFrame`/`cancelAnimationFrame` trong code (đã lược comment, đúng mẫu V33 §7); `tickHandDrop` dừng khi map rỗng; range kệ `1732–1762`, `commit-slot` `:2709` | **Đúng.** Check thứ tự dùng chỉ số chuỗi trong thân `stepHandDrop` — grab check ở `:887–896` đứng trước mọi effect, đúng. |
| §6 hồi quy | V35 93, V34 89, V32 89, V33 73 PASSED; i18n 256/0/2 | **Đúng.** Các số khớp parent đã kiểm chứng; battery toàn bộ 72/72 xanh trong phiên này xác nhận lại. |
| §7 doc | Doc V36 có range hiện hành, đính chính V33 §2.2, cờ `shelfSlotFlipped`, mục "KHÔNG làm", trigger không kích hoạt, giới hạn mắt-thường | **Đúng.** Đã đối chiếu bằng mắt với `docs/implementation/INTL_VONG36_KT02_S4.md`. |

**Kết luận §3: V36 không có lỗi mới.** Script 77 PASSED là thật (chạy lại độc lập exit 0), các assert kiểm đúng thứ chúng khẳng định; 2 điểm yếu duy nhất của harness là check hằng đúng ở §0 và mô hình kệ 1 vật (xem KT-07-G-4), đều là giới hạn bằng chứng, không phải lỗi sản phẩm.

## 4. KT-05 ĐỊNH NGHĨA LẠI (bắt buộc, Phiên 06 giao)

### 4.1 Kiểm độc lập lại cả hai điểm parent đã xác minh

- **`aria-live` trong app (không phải 0):** grep toàn `src/` thấy thuộc tính `aria-live=` thật ở **4 chỗ**: `src/components/student/ExperimentMetaStates.tsx:16` (`role="status" aria-live="polite"`, skeleton tải bài); `src/three-runtime/LabViewport3D.tsx:12370` (live region riêng `id={SCENE_LIVE_REGION_ID}`, `aria-live="polite"`, báo sự kiện rời rạc chọn/thêm/xóa/đặt vật, tối đa 1 thông báo/500 ms); `src/three-runtime/LabViewport3D.tsx:13356` (toast Z2, `role="status" aria-live="polite"`); `src/i18n/LanguageContext.tsx:271` (spinner tải bảng i18n, `role="status" aria-live="polite"`). `SceneSummaryList.tsx` chỉ nhắc `aria-live` trong comment — không tính. **Khẳng định "0 lần `aria-live`" của Phiên 05 là SAI ở tầng app — xác nhận độc lập, khớp Phiên 06.**
- **Panel tay vẫn 0 `aria-live`:** `grep -c "aria-live" src/components/hand-tracking/HandCameraPanel.tsx` = **0**. Panel chỉ có 5 `aria-label` (`:1015`, `:1041`, `:1055`, `:1064`, `:1094`) và `role="region"` (`:1014`, `:1054`). **Xác nhận độc lập, khớp parent.**

### 4.2 Phát hiện làm rõ định nghĩa: một phần trạng thái tay ĐÃ được thông báo — nhưng là "ké", không có chủ ý

Truy vết đường thông báo thật của các sự kiện tay:

1. **Notify tay đi qua toast live region.** `applyHandEvent` phát effect `notify` → `App.tsx:2751` (`case 'notify': notify(fx.message, fx.level)`) → `notify` (`App.tsx:781–801`) đẩy vào state `toasts` → truyền xuống viewport (`App.tsx:6932`, `:7172`, `toasts={toasts}`) → hàng đợi Z2 (`LabViewport3D.tsx:12233–12247`) → render tại `:13356` với `role="status" aria-live="polite"`. Nghĩa là các message "🤏 Đang cầm X…", "Tay chưa chạm thiết bị nào…", "Mất dấu tay — đã đặt vật xuống" **được screen reader nghe** qua toast. Nhưng đây là kênh toast chung, không phải kênh trạng thái tay có thiết kế riêng; toast chỉ tối đa 2 cái, cái mới đẩy cái cũ ra.
2. **Cầm vật được announce gián tiếp qua chọn vật.** Nhánh `grab` phát `select-instance` → `announceSceneEvent(t('vp.l.selected', …))` (`LabViewport3D.tsx:3086`) → live region `:12370`. Học sinh nghe "đã chọn X" khi cầm — nhưng không nghe "đang cầm", không nghe "đã buông/đặt", không nghe "mất dấu tay" ở tầng scene (các caller duy nhất của `announceSceneEvent` là chọn/thêm/xóa — `:3086`, `:3102`, `:3105`).
3. **Status panel không được báo.** `<p>` status tại `HandCameraPanel.tsx:1085` là plain text, không `aria-live`/`role="status"`; `App.tsx` tự thân có 0 `aria-live`. Trạng thái camera/model tay (đang nạp, đang mở camera, lỗi) không tới được screen reader.
4. **`focus-visible` = 0** trong cả panel tay và `LabViewport3D.tsx`.

### 4.3 Định nghĩa lại KT-05 (chốt)

> **KT-05 (định nghĩa lại, Phiên 07): "Trạng thái tay chưa được thông báo đầy đủ và có chủ ý cho screen reader; nút panel thiếu chỉ báo focus nhìn thấy được."**

- **Phạm vi đúng:** (a) status panel tay (`HandCameraPanel.tsx:1085`) không có live region; (b) các sự kiện tay rời rạc — buông/đặt (`release`/`place`), mất dấu (`tracking-lost`), đổi chế độ 1↔2 tay, bắt đầu/kết thúc phiên xoay — không có thông báo có chủ ý (hiện chỉ ké qua toast + announce chọn vật); (c) 0 `focus-visible` trên nút panel tay. **Không** còn bao gồm "app không có aria-live" (đã sai) và **không** bao gồm live region sẵn có của viewport/toast/skeleton (đã đúng).
  > **Đính chính (V37, Bổ sung 3 — parent kiểm chứng):** khoản (c) ở trên là **SAI** — xem Phụ lục kiểm chứng độc lập cuối báo cáo này (ĐÍNH CHÍNH 1): quy tắc `:focus-visible` toàn cục đã có từ Vòng 6 (`src/index.css:36–39`), nút panel ĐÃ có chỉ báo focus. KT-05 chỉ còn (a)+(b); **bỏ phần "`focus-visible:outline` cho các nút panel" ở mục "Phạm vi vòng sửa" dưới đây** — vòng gộp KT-04+KT-05 (#14) không làm việc focus-visible. Định nghĩa sửa xem doc V37 (`INTL_VONG37_DOC.md` §2, mục 19).
- **Mức độ: NÊN SỬA** (không phải nghiêm trọng — vì 2 đường ké ở §4.2 đang hoạt động: học sinh khiếm thị vẫn nghe được "Đang cầm X" qua toast và "đã chọn X" qua scene region; cái thiếu là tính đầy đủ + chủ ý, không phải toàn bộ kênh).
- **Phạm vi vòng sửa:** `HandCameraPanel.tsx` là chính (thêm `aria-live="polite"`/`role="status"` cho trạng thái rời rạc của tay — chỉ announce sự kiện rời rạc, không announce mọi thay đổi status theo khung hình, theo đúng mẫu debounce 500 ms của `sceneLiveMessage`; hoặc nối vào live region sẵn có của viewport thay vì tạo region mới) + `focus-visible:outline` cho các nút panel; ước lượng ~10–20 dòng + 1 test render probe. **Gộp lại được với KT-04 thành 1 vòng** (cùng vùng i18n/a11y panel + reducer) — Phiên 06 tách tạm thời chỉ vì chờ định nghĩa; nay định nghĩa đã có, đề xuất khôi phục gộp như Phiên 04 §6.
- **Ghi vào vòng doc V37:** đính chính định nghĩa KT-05 theo mục này (thay cho dòng "0 lần `aria-live`" của Phiên 05 và dòng đính chính chưa kết luận của Phiên 06 §1.3.2).

## 5. KT-02 ĐÃ ĐÓNG CHƯA (mục riêng)

**Kết luận: KT-02 ĐÃ ĐÓNG ở tầng logic.** Bằng chứng:

1. **(a) Nhánh `grab` xóa drop:** `handSession.ts:610–616` — `delete nextDrops[target.instanceId]`, state trả về kèm `drops: nextDrops`. Script V36 §1 khóa bằng hành vi (cầm lại → drop biến mất ngay, 30 tick sau 0 effect).
2. **(b) Lưới an toàn thứ hai:** `stepHandDrop` `:887–896` kiểm `state.grab?.instanceId === instanceId` ngay đầu vòng lặp mỗi drop, TRƯỚC mọi commit-position/dock/`commit-slot`, gỡ drop khỏi map, 0 effect. Script V36 §2 khóa bằng state tổng hợp (drop "sống sót" qua đường không qua reducer vẫn bị chặn).
3. **(c) Không cần `cancelAnimationFrame`:** vòng rAF duy nhất (`App.tsx:2766–2780`) tự dừng khi map rỗng; script V36 §1 khóa "sau 30 tick map rỗng".
4. **Không còn đường nào tạo vòng rơi "ma":** grep toàn `src/` — chỉ có **một** nơi tạo `HandSessionGrab` là nhánh `grab` trong `applyHandEvent` (`handSession.ts:590`); `App.tsx` không bao giờ gán trực tiếp `grab` — chỉ gán nguyên state trả về từ reducer (`:2774`, `:2806`); `createHandSessionState` khởi tạo `grab: null`; drop session chỉ được tạo ở nhánh release/place/tracking-lost (`:740`) và chỉ `applyHandEvent`/`stepHandDrop` chạm `state.drops`. Mọi đường tạo grab đều qua nhánh đã sửa; mọi drop của vật đang cầm đều bị chặn bởi (a) hoặc (b). Không có đường thứ ba.
5. **S-4 gộp cùng vòng cũng đóng ở tầng logic:** commit-slot ngay tick rơi đầu tiên, chỉ 1 lần (cờ `shelfSlotFlipped`), script V36 §4 khóa cả trường hợp ctx đóng băng; reconcile không còn kéo vị trí logic về kệ trong các tick sau.
6. **Giới hạn còn lại (không phải lỗi mở):** như mọi vòng tay trước — độ nhấp nháy trên màn hình thật chỉ kiểm được bằng mắt sau merge (D-31, KT-07-G-4 (e)); cửa sổ cầm lại 300 ms chưa có test biên (KT-07-G-4 (f)); nhánh `grab` ghi đè khi đang cầm thiếu guard reducer (KT-07-G-3, panel chặn ở nguồn).

## 6. Đề xuất thứ tự

1. **Giữ V37 = vòng doc** (như Phiên 06 §4) — vòng doc nay thêm 3 mục bắt buộc từ phiên này: (i) đính chính KT-05 theo định nghĩa lại §4 (thay cho "0 lần `aria-live`"); (ii) sửa câu "vô hại" còn sót trong header script V33 `:39–40` (KT-07-G-2); (iii) làm rõ trigger (a) theo TQ-06-S-2 (bao gồm "thêm/xóa dòng phía trên một range đã tuyên bố chuẩn"). Ngoại lệ chữ WF-04 + render S-18 giữ nguyên như parent đã chấp nhận.
2. Sau V37 giữ nguyên backlog Phiên 06: **V38 WF-15 → V39 N-2 → V40 WF-05 bước 2 → V41 A3 (KT-03) → KT-04 + KT-05 gộp 1 vòng** (nay đã có định nghĩa KT-05 đúng, khôi phục gộp như Phiên 04 §6; thứ tự trong backlog #14 giữ sau V41) → rubric C-20 → nhóm guard 2.1–2.8 + WF-13 → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20.
3. **Không có mục nào trong báo cáo này chen lên trước V37.** KT-03/KT-04/KT-05 đều là "nên sửa" có phạm vi chắc chắn nhưng không chặn workflow nào; vòng doc đã dời 4 lần, trigger kéo sớm không kích hoạt (V36 không dời code sang file khác, 0 địa chỉ chết mới, mục doc có tên kèm đủ — kẽ hở chữ về dời số dòng vẫn để V37 làm rõ).

## 7. Ghi nhận ngoài phạm vi kỹ thuật (để Điều hành đối chiếu, không phải phát hiện mới của vai này)

- Parent đã đính chính ở Phiên 06: **S-17 KHÔNG "ĐÃ ĐÓNG"** như biên bản Phiên 06 §1.2.1 ghi — cơ chế trừ điểm là thật (bước chưa từng thử được 0 điểm), nhưng hôm nay chưa kích hoạt vì WF-04 không phải workflow pilot; S-17 là nghiêm trọng TIỀM ẨN, ràng buộc cho vòng rubric C-20. Kỹ thuật không truy vết lại đường tính điểm trong phiên này (đã có kiểm chứng của parent + Chuyên môn Phiên 06 khớp); ghi nhận để Điều hành sửa lại trạng thái S-17 trong biên bản Phiên 07.

## 8. Tổng số phát hiện

| Mức | Số | Nhãn |
|---|---|---|
| Nghiêm trọng | 0 | — |
| Nên sửa | 3 | KT-07-S-1 (KT-03, giữ V41), KT-07-S-2 (KT-05 định nghĩa lại), KT-07-S-3 (KT-04, vẫn 9 chuỗi) |
| Ghi chú | 7 | KT-07-G-1 (V36 đúng), KT-07-G-2 ("vô hại" sót ở header script V33), KT-07-G-3 (grab ghi đè thiếu guard reducer), KT-07-G-4 (KT-06 + 2 giới hạn mới), KT-07-G-5 (KT-07), KT-07-G-6 (KT-08 chunk), KT-07-G-7 (V12 còn giữ) |

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 07, 2026-11-27. Chỉ đọc + đánh giá; không sửa code/script, không git/push/merge.

---

## PHỤ LỤC — KIỂM CHỨNG ĐỘC LẬP (bổ sung sau, không ghi đè nội dung trên)

**Người kiểm chứng:** AI Kỹ thuật (phiên kiểm chứng độc lập), **21:52 ICT 2026-11-27**.
**Bối cảnh đo:** triển khai Vòng 37 đang chạy song song trong cùng bản sao (GuideNextActionCard.tsx sửa 21:20, script verify-vong37-doc-s18.ts tạo 21:24, MathFormula.tsx sửa 21:37) — bản sao là mục tiêu động, mọi số dưới đây đều gắn thời điểm đo. Kiểm chứng bằng đọc code thật + chạy kiểm định thật; không sửa code/script.

### KẾT LUẬN CHUNG
Kết luận thực chất của báo cáo **đứng vững**: V36 đúng kỹ thuật ở tầng logic, KT-02 đóng ở tầng logic, KT-03/KT-04 còn nguyên, KT-05 cần định nghĩa lại theo hướng §4. Nhưng **3 điểm trong báo cáo là sai / không còn tái lập được** (xem dưới). Phần sửa ở đây chỉ là đính chính trong file này; mọi nội dung gốc phía trên giữ nguyên.

### ĐÍNH CHÍNH 1 (nội dung nghiêm trọng) — KT-05, khoản (c) "nút panel thiếu chỉ báo focus" là SAI
- Báo cáo §4.2.4, §4.3(c) và KT-07-S-2 kết luận nút panel tay "thiếu chỉ báo focus nhìn thấy được" vì grep `focus-visible` = 0 trong `HandCameraPanel.tsx` và `LabViewport3D.tsx`. Grep theo file là đúng, nhưng kết luận là sai: **quy tắc toàn cục đã có sẵn** — `src/index.css:36-39` (Vòng 6, WCAG 2.2 AA): `:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }`, ghi rõ "chỉ báo focus nhìn thấy trên mọi phần tử"; `src/main.tsx:3` import `./index.css`; grep toàn `src/` chỉ thấy `focus-visible` ở `index.css:36` và `:55` (skip link), và **không có `outline: none`/`outline: 0` nào ghi đè** trong panel tay hay `LabViewport3D.tsx`. Nút panel **đã có** chỉ báo focus nhìn thấy qua quy tắc toàn cục.
- Hệ quả: **bỏ khoản (c) khỏi định nghĩa KT-05**; định nghĩa đúng chỉ còn (a) status panel tay thiếu live region + (b) sự kiện tay rời rạc chưa được thông báo có chủ ý. Vòng sửa KT-05 (+ gộp KT-04) **không cần** làm `focus-visible:outline` cho nút panel — phần việc đó đã có sẵn, ước lượng dòng của vòng sửa thu hẹp tương ứng.

### ĐÍNH CHÍNH 2 — Số liệu §0 không còn tái lập được (do V37 chạy song song + drift số đếm)
| Chỉ số | Báo cáo ghi | Kiểm chứng lại (giờ đo) |
|---|---|---|
| Battery 72 script | 72/72 exit 0, 0 FAIL | **71/72, 1 FAIL** — chỉ `verify-vong36-kt02-s4.ts` fail (battery chạy ~21:02–21:09, trước sửa V37) |
| Script V36 | 77 PASSED, 0 FAILED | **72/5** (chạy ~21:12–21:15) rồi **71/6** (chạy ~21:2x) — không lần nào ra 77/0 |
| `verify-i18n` | 256 PASSED, 0 FAILED, 2 SKIP | Lúc ~21:05 đúng 256/0/2; sau sửa V37: crash `ERR_UNKNOWN_FILE_EXTENSION` (.css) lúc ~21:2x; **sau fix V37 (MathFormula.tsx 21:37 bỏ import CSS): 260 PASSED, 0 FAILED, 1 SKIPPED, exit 0** (đo lại ~21:48) |
| Tổng PASSED 3.316 | 3.146 + 93 + 77 | Không tái lập được — đầu vào V35 (93) và V36 (77) đều đã drift (xem dưới) |

- **Nguyên nhân fail §7 (xác định, không phải lỗi sản phẩm):** script V36 dòng 499–500 bắt doc V36 nhắc range cũ `'1730–1756'` đúng 1 lần; doc hiện nhắc **2 lần** — `:75` (bảng) và `:79` (đoạn đính chính nguồn trích, có nhắc nhãn TQ-07-S-1 nên được thêm sau khi V36 chạy 77/0). Bảng trong doc tự ghi "nhắc ở đây 1 lần duy nhất" là sai. Check §7 fail là do nội dung doc, không phải code.
- **Nguyên nhân fail §6 (thiết kế harness giòn, không phải lỗi sản phẩm):** §6 của V36/V35/V34/V32/V33 đều `execSync('npx tsx …')` chạy script khác rồi assert **đúng số PASSED** của script con. Bất kỳ drift số nào cũng đổ domino: i18n 256→260 (V37 thêm 4 check render S-18, bớt 1 SKIP) làm V32 §8 fail (88/1: "260 PASSED, 0 FAILED, 1 SKIPPED" ≠ kỳ vọng 256/0/2) → V34 fail (85/4) → V35 fail (89/4) → V36 fail. **Các check lõi §0–§5 của script V36 (71–72 check) đều xanh trong cả 2 lần chạy lại** — code V36 không hồi quy; chỉ các check meta (§6 đếm số + §7 đếm nhắc) fail.
- **Nguyên nhân crash i18n lúc ~21:2x (đã được V37 sửa):** V37 thêm `import { RichMathText }` vào `GuideNextActionCard.tsx:23` → kéo `MathFormula.tsx:14` `import 'katex/dist/katex.min.css'` (tsx/Node không nạp được `.css`) → `verify-i18n.ts:57` import tĩnh `GuideNextActionCard` nên crash ngay lúc nạp. V37 đã sửa lúc 21:37 bằng cách bỏ import CSS khỏi `MathFormula.tsx:14` (CSS KaTeX đã có ở `main.tsx:4`). Bài học: vòng doc/render vẫn có thể phá battery qua chuỗi import — cần chạy lại i18n sau mỗi lần chạm import.
- **Kết luận §2.1 "V36 không gây regression" vẫn đứng** ở tầng sản phẩm (check lõi xanh), nhưng **căn cứ trích dẫn "battery 72/72 xanh" đã sai** — cần trích lại là "check lõi V36 xanh; battery fail ở check meta do drift số/doc".

### ĐÍNH CHÍNH 3 (lệch dòng, nhỏ) — chuỗi "vô hại" trong header script V33
- Báo cáo KT-07-G-2 ghi `scripts/verify-vong33-a2-shelf.ts:34`; **đúng là `:39–40`** (grep thật: dòng 39 `* trí logic về kệ (vô hại: mỗi tick bị supersede; chỉ tick landed mới`). Doc V36 §2.6 (:79) ghi `:34–36` cũng sai theo. Parent đã ghi đính chính này vào MEMORY.md; V37 sửa luôn cả 2 chỗ khi chạm mục này.

### ĐÃ XÁC NHẬN ĐÚNG (không cần sửa)
- `npx tsc --noEmit` exit 0; `npm run build` exit 0 (~3,19 s); chunk chính `dist/assets/index-DJQ1UY91.js` = **1.001.898 B** (dư 46.678 B) — đo trước sửa V37; V37 đã chạm code nên chunk cần đo lại sau V37.
- KT-02a (`handSession.ts:610–616`), KT-02b (`:887–896`), S-4 (`:979–984`, cờ `:131`, khởi tạo `:511`, mang theo `:1005`), không `cancelAnimationFrame`, comment `App.tsx:2760–2765`, `tickHandDrop :2766–2780`, reconcile kệ `:1732–1762`, `case 'commit-slot': :2709` — khớp báo cáo.
- KT-03 còn nguyên (nhánh `held` `handMath.ts:1519–1528` không kiểm `attachedToInstanceId`); KT-04 còn đúng 9 chuỗi hardcode tại các dòng báo cáo nêu; `shouldTryWebWorker` 0 caller ngoài test; KT-05: `aria-live` có thật ở 4 chỗ (không phải 0), panel tay 0 `aria-live` — khớp §4.
- KT-07-G-4 (f) check §0 hằng đúng + (g) mô hình kệ 1 vật; KT-07-G-3 (grab ghi đè thiếu guard reducer); KT-07-G-5/G-6/G-7 — khớp.

### GHI NHẬN CHO V37 / VÒNG SAU
1. Sửa doc V36: bảng §2.6 bỏ chữ "1 lần duy nhất" (thực tế 2 lần: :75 + :79) hoặc sửa script V36 §7 cho phép nhắc 2 lần đều "với tư cách là cái sai" — chọn 1 trong 2, đừng để check và doc mâu thuẫn nhau.
2. Các script §6 assert số PASSED tuyệt đối của script khác là giòn theo thiết kế — vòng sau chạm số check của script nào thì phải cập nhật kỳ vọng ở mọi script cha (V32–V36) hoặc đổi sang assert "exit 0" thay vì số tuyệt đối.
3. Bỏ khoản (c) focus-visible khỏi phạm vi vòng KT-04+KT-05 (đã có quy tắc toàn cục).
4. Sau V37: chạy lại toàn bộ battery + đo lại chunk (V37 đã chạm code + i18n đã đổi 256→260) trước khi chốt số cho Phiên 08.
