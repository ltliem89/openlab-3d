# BÁO CÁO AI KỸ THUẬT — Hội đồng AI OpenLab 3D, Phiên 01

**Ngày đánh giá:** 27/11/2026 (giờ địa phương +07; build kiểm chứng lúc 17:47).
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–25 + Iron Man GĐ1–GĐ5 (Vòng 30b là thay đổi mới nhất). Không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.

## 1. Kết quả chạy thật (tự chạy trong phiên này)

| Kiểm định | Kết quả thật |
|---|---|
| `npx tsc --noEmit` | **exit 0, 0 lỗi** |
| `npm run build` | **exit 0**, built in 3.80 s |
| Chunk chính `dist/assets/index-B4pdd0Wr.js` | **991.425 B** (trần 1.048.576 B, **dư 57.151 B = 5,45%**; gzip 263,79 kB) |
| `npx tsx scripts/verify-i18n.ts` | **256 PASSED, 0 FAILED, 2 SKIPPED** (2 SKIP là giới hạn KaTeX CSS, đã biết) |
| Toàn bộ battery `scripts/verify-*.ts` | **66/66 script exit 0, 0 FAILED** (log chi tiết: `battery-vong31.log` trong cùng thư mục hồ sơ phiên này). Tổng PASSED đếm được theo định dạng chuẩn: 2.837; 19 script dùng định dạng tổng kết khác (vd "100% pass", "0 issues") nên không cộng vào con số này — tất cả đều exit 0, không lỗi. Con số 3.049 trong brief của parent tôi không tự suy ra lại, chỉ ghi nhận battery sạch. |
| Các script tay mới | vong30-hand-gd5 **256**, vong29 **92**, vong28-hand-perf **66**, vong27-hand-two **114**, vong26-hand-depth **126**, vong25-lamp-drop **56**, hand-tracking **31**, vong16-hand-cylinder-drop **50**, vong16-hand-hardening **30**, vong13-heater **38**, wf09-wf15-guards **71** — tất cả 0 FAILED |
| FPS / độ trễ tay→vật trên máy thật | **Chưa đo** (không có tay thật / máy thật trong phiên này; HUD `?perf=1` đã có sẵn nhưng chưa có số đo) |

## 2. Kiến trúc — bài học Vòng 12 được giữ

- `src/App.tsx:138` `HandCameraPanel` vẫn **lazy**; `src/hand-tracking/HandTrackingController.ts:98,332,368` MediaPipe nạp bằng **dynamic import**; `src/App.tsx:165,178,184` App chỉ import **tĩnh các hàm thuần** từ `handMath.ts` (pure math, chỉ phụ thuộc `environmentStore` + `benchMath` nhẹ) và **type-only** từ `handRedockCheck.ts` / `HandCameraPanel`. Không có static import `CognitiveNeuralEngine` trong App.tsx (chỉ `neuralConnectionEngine` ở dòng 228 — module khác, đã có từ trước, không thuộc diện cấm của Vòng 12).
- i18n đã lazy: `src/i18n/LanguageContext.tsx:66,93` dynamic import `vi`/`en`; build tách thành `vi-*.js` 95,15 kB và `en-*.js` 84,14 kB riêng. **Plan A/C (lazy En preset) coi như đã xong — không cần chuẩn bị thêm.**
- Listener dọn sạch: `LabViewport3D.tsx:10361-10374` gỡ đủ 7 listener tay + các listener khác trong cleanup; cleanup unmount của `HandCameraPanel.tsx:≈960-990` phát `rotate-end` **trước** `tracking-lost` (đúng thứ tự: commit góc rồi mới buông).

## 3. Phát hiện

### NGHIÊM TRỌNG

**KT-01 — Xoay vật đang cầm bị giật/lệch yaw: nhánh `move` commit `rotationRad` cũ, ghi đè yaw vừa commit bởi nhánh `rotate`.**
- Vị trí: `src/App.tsx:2984-3050` (nhánh `move`, commit ở dòng 3027) + `src/App.tsx:2496-2524` (`handleUpdateInstanceTransform`) + `src/three-runtime/LabViewport3D.tsx:10530` (sync effect) + `src/three-runtime/LabViewport3D.tsx:11415-11424` (deps của sync effect gồm `instances`).
- Bằng chứng code thật: nhánh `move` gọi `handleUpdateInstanceTransform(grab.instanceId, [handX, clampedY, handZ], inst.transform.rotationRad)` — `inst` lấy từ snapshot `scene.instances` của closure, tức yaw **trước** lần commit xoay gần nhất. `handleUpdateInstanceTransform` thay **toàn bộ** `rotationRad` bằng mảng được truyền. Trong cùng 1 frame panel phát `rotate` trước rồi `move` sau (`HandCameraPanel.tsx`, khối xoay trước khối `move`), nên mỗi tick 100 ms: `rotate` commit yaw mới → `move` commit lại yaw cũ. Sync effect chạy lại sau mỗi lần `instances` đổi và đặt `group.rotation.y = inst.transform.rotationRad[1]` (dòng 10530), nên cả tầng trực quan cũng bị kéo yaw về giá trị cũ — trong khi vòng damp xoay (`LabViewport3D.tsx:6431-6456`, λ=36) vẫn đuổi theo `targetYawRad` đúng. Kết quả: yaw dao động/giật với chu kỳ ~100 ms trong đúng luồng thiết kế GĐ5b ("xoay vật cầm trên không, vị trí vẫn theo tay 1"). Chú thích ở `LabViewport3D.tsx:10305` ("effect đồng bộ… đặt rotation.y về giá trị logic mỗi lần commit (chênh tối đa ~100 ms delta)") chỉ đúng khi commit mang yaw mới — commit `move` mang yaw cũ nên lập luận này không bao phủ trường hợp này.
- Hành vi đúng: trong lúc đang xoay, commit vị trí không được chạm yaw; yaw logic và yaw trực quan cùng tiến đơn điệu theo `accumYawRad`.
- Biến thể cùng gốc: tắt camera/unmount đúng lúc đang xoay — cleanup panel phát `rotate-end` rồi `tracking-lost` trong cùng tick, cùng một closure cũ; `startHandDrop` (dòng 2700) khóa `inst.transform.rotationRad` cũ và vòng rơi ghi đè yaw cuối (mất tối đa ~1 nhịp commit 100 ms, vài độ) mà không còn `rotate-end` nào sửa lại.
- Đề xuất sửa: (a) nhánh `move`/`dropStep` không truyền `rotationRad` cũ mà đọc yaw mới nhất (vd từ `handRotateRef.current` khi đang xoay, hoặc tách API commit vị trí riêng không chạm rotation); hoặc (b) panel không phát `move` khi `st.rotating` (tay dẫn vẫn di chuyển vật qua tầng trực quan, logic commit lại khi hết xoay); kèm test App-level cho thứ tự `rotate`→`move` (xem KT-06).

### NÊN SỬA

**KT-02 — `startHandDrop` không hủy vòng rơi đang chạy; vòng rơi không kiểm tra cầm lại / xóa vật.**
- Vị trí: `src/App.tsx:371` (`handDropRafRef`), `2700-2892` (`startHandDrop`/`dropStep`); toàn App.tsx **không có `cancelAnimationFrame` nào**.
- Bằng chứng: `handDropRafRef` là một ref đơn — lần rơi thứ hai ghi đè id, vòng rơi thứ nhất không hủy được và vẫn chạy tới khi `landed`. `dropStep` chỉ kiểm tra `inst` tồn tại **lúc bắt đầu** (`if (!inst) return`), sau đó ghi transform mỗi khung rAF mà không kiểm tra `handGrabRef` hay vật còn tồn tại. Cửa sổ cầm lại 300 ms (`HAND_REGRAB_WINDOW_MS`, `App.tsx:≈2560`) chồng đúng thời gian rơi từ 0,35 m (~270 ms): buông → rơi → chụm lại cầm vật → `move` commit vị trí trong khi `dropStep` vẫn ghi vị trí rơi; nhánh `landed` còn có thể gọi `handlePhysicalDockInteraction` (dock vào ống/dock) **trong lúc người dùng đang cầm vật**.
- Hành vi đúng: bắt đầu cầm/rơi mới thì hủy vòng rơi cũ của cùng instance; `dropStep` dừng ngay khi vật đã được cầm lại hoặc đã bị xóa (không ghi transform, không dock).
- Đề xuất sửa: lưu rAF theo `instanceId` (Map) + `cancelAnimationFrame` khi `grab`/rơi mới; `dropStep` kiểm tra `handGrabRef.current?.instanceId !== instanceId` và `scene` còn vật trước mỗi lần ghi/dock.

**KT-03 — Xoay vật con đang gắn là no-op lặng lẽ.**
- Vị trí: `src/hand-tracking/handMath.ts:1536-1546` (nhánh `held` của `decideRotateTarget` không loại vật con đang gắn) + `src/App.tsx:2074-2103` (reconcile `inside-vessel`: con lấy XZ + yaw của cha).
- Bằng chứng: đang cầm nhiệt kế trong cốc + chụm 2 tay → `decideRotateTarget` trả về vật con (cả 2 điểm chụm trong 0,20 m) → `commitHandRotation` ghi yaw con → reconcile ở lần `setScene` tiếp theo ghi đè yaw con thành yaw cha. Cử chỉ xoay không có hiệu ứng gì, không báo lỗi. (Khi vật đã tách khỏi cha thì xoay hoạt động bình thường.)
- Hành vi đúng: hoặc từ chối xoay vật con đang gắn (trả `null`, kèm trạng thái/hint), hoặc xoay vật cha.
- Đề xuất sửa: nhánh `held` trả `null` khi `held.attachedToInstanceId !== null`.

**KT-04 — Chuỗi tiếng Việt hardcode trong `HandCameraPanel` (chế độ en vẫn hiện tiếng Việt).**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx:177` (`'Đang nạp mô hình nhận diện tay…'`), `:468` (`'Mô hình: máy chủ local'` / `'Mô hình: CDN (Vòng 3 sẽ đưa về local)'`), `:469` (`'Đang mở camera…'`), `:1032` và `:1081` (badge `2 TAY`), `:1105` (đoạn hướng dẫn "Chụm ngón cái + ngón trỏ để cầm…").
- Bằng chứng: các chuỗi trên không qua `translate()`/`t()`; `verify-i18n` 256 PASSED chỉ kiểm key parity vi/en nên không bắt được. Các key tay mới (`layout.handRotating`, `handPulledApart`, `handRedocked`, `handWeakMachine`, …) thì đã đủ cả vi+en (kiểm bằng grep: mỗi key 1 lần/vi + 1 lần/en).
- Đề xuất sửa: đưa 6 chuỗi trên vào key `layout.*` vi+en; bổ sung check "không còn chuỗi vi hardcode trong JSX panel" vào `verify-i18n` hoặc `verify-vong16-i18n-leftover`.

**KT-05 — WCAG: trạng thái tay không được thông báo cho screen reader; nút thiếu focus-visible.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx:1085` (`<p …>{status}</p>` không có `aria-live`/`role="status"`; grep toàn panel + App.tsx không có `aria-live` nào); các nút panel (thu nhỏ, hiệu chuẩn) chỉ có `hover:` mà không có `focus-visible:`.
- Bằng chứng: nút đã có `aria-label` đúng (`:≈1040,1075,1095`); chỉ thiếu thông báo thay đổi trạng thái và vòng focus thấy được. Tay/camera vốn là thao tác con trỏ, nhưng trạng thái (đang cầm/mất tay/máy yếu) là thông tin cần tới được với người dùng bàn phím/screen reader.
- Đề xuất sửa: thêm `aria-live="polite"` cho `<p>` status; thêm `focus-visible:outline` cho các nút panel.

**KT-06 — Test coverage: race ở tầng App (rotate↔move, drop↔grab) không có script nào bao phủ.**
- Bằng chứng: 256 check của `verify-vong30-hand-gd5.ts` (và 126/114/66 của vong26–28) đều kiểm hàm thuần (`decideRotateTarget`, `TwoHandRotateTracker`, `updatePullState`…); không script nào dựng `handleHandEvent` để kiểm thứ tự sự kiện `rotate`→`move` trong cùng tick hay `release`→cầm lại giữa lúc rơi. Chính vì vậy KT-01/KT-02 tồn tại dù battery xanh 100%.
- Đề xuất sửa: thêm harness kiểm định App-level (mô phỏng chuỗi `HandEvent` + assert `rotationRad`/`sceneRevision` cuối) hoặc ghi rõ trong doc GĐ5 đây là giới hạn kiểm định hiện tại, chỉ kiểm được bằng tay thật/UI thật sau merge.

### GHI CHÚ

**KT-07 — `shouldTryWebWorker` không được gọi ở đâu.** `src/hand-tracking/handPerf.ts:46` định nghĩa cổng 3 điều kiện (render < 30 fps + inference > 100 ms + latency > 250 ms) nhưng grep toàn `src/` chỉ thấy định nghĩa. Đây là **đúng thiết kế** GĐ4 §6 ("CHỈ đánh giá, không xây") — giữ lại làm tài liệu, không cần xóa gấp; cân nhắc dùng trong HUD dev (`?perf=1`) để hiện gợi ý thay vì để export chết.

**KT-08 — Ngân sách chunk: còn 57.151 B (5,45%).** Đủ cho 1–2 vòng nhỏ thuần logic; tính năng nào thêm > ~50 kB vào chunk chính sẽ vỡ trần — phải đo lại sau mỗi vòng. Không cần chuẩn bị Plan A/C nữa (i18n đã lazy, xem §2). Các chunk lớn khác đã tách tốt: `three` 825 kB, `LabViewport3D` 403 kB, `katex` 259 kB, `mediapipe-tasks-vision` 134 kB (lazy).

**KT-09 — Ngưỡng degrade nhất quán, không mâu thuẫn.** `decideHandDegradation` 50/100 ms (`handMath.ts:207-273`), cổng 2 tay 40 ms/5 s + latch (`:941-998`, `TwoHandGate`), nấc cuối 150 ms/2 s một chiều + 15 Hz/240×180 (`:1255-1310`, `HandTrackingController.ts:232-260,415-448`), One Euro β=0 (`handMath.ts:111`, giữ 0 vì chưa có số đo máy thật — đã ghi rõ trong doc GĐ4 §6). Lưu ý nhỏ: máy ở vùng 40–50 ms sẽ không bao giờ bật 2 tay nhưng cũng không hạ cấp — "vùng xám" có chủ đích, chấp nhận được.

**KT-10 — Không còn `setState` mỗi frame trong panel.** Đã kiểm: `setStatus`/`setGrabbing`/`setHandSeen`/`setCalibLine` đều chỉ gọi khi giá trị đổi (`HandCameraPanel.tsx:278-285,551-574,818-838,892`); canvas chỉ reset kích thước khi video đổi kích thước (GĐ4). `degradeToCpu`/`degradeToUltra` ép về 1 tay + reset cổng đúng (`HandTrackingController.ts:375-380,422-427`).

**KT-11 — Các điểm đã kiểm và ĐẠT (ghi để Điều hành không làm lại):** `decideRotateTarget` hòa workflow đã sửa đúng (`handMath.ts:1557-1570`: gap ≥ 0,01 giữ best; hòa < 1 cm chỉ đổi khi best không thuộc workflow mà cur thuộc); reconcile sau xoay R3 đúng (`App.tsx:≈2000-2060` balance-pan/caliper-jaws xoay theo yaw cha qua sin/cos; `:2074-2103` inside-vessel lấy XZ + yaw cha); `HandIntentMachine` nhánh `lost` có hết grace 300 ms (`handMath.ts:≈600-620` — lỗi GĐ1 đã sửa); `DepthTrustTracker` + hiệu chuẩn 15 mẫu/MAD/`s_ref` chỉ sống trong `stateRef` phiên, không lưu trữ/không gửi đi (`HandCameraPanel.tsx:238-242,401-413`); camera consent + kill-switch giáo viên đúng luồng (`App.tsx:6906-6935`: chưa consent → mở modal; giáo viên tắt → chặn bật + tắt camera đang chạy, panel unmount sẽ buông nhẹ vật); `TwoHandGate` latch + reset khi stop/degrade; pose zoom (2 tay xòe) / xoay (2 tay chụm) / cầm 2 tay (1 nắm + 1 chụm) loại trừ nhau; `deliver` chặn `grab` khi tracker xoay chưa idle.

**KT-12 — Ghi chú nhỏ:** `handLastReleasedRef` được ghi **trước** khi `evaluatePullTransition` ở nhánh `release`/`place`/`tracking-lost` (`App.tsx:3033-3051,3056-3073`), nên ưu tiên cầm lại 300 ms cũng áp cho vật vẫn còn gắn — tác động nhỏ, chấp nhận được. Mỗi commit `move` (10 Hz) chạy toàn bộ `reconcileCumulativeLabMeasurements` + sync effect (kể cả rebuild overlay quang học 3B) — cùng chi phí với kéo chuột hiện có, không phải lỗi riêng của tay, chỉ ghi nhận để cân nhắc tối ưu sau.

## 4. Kết luận kỹ thuật

Hệ thống **đạt checkpoint**: tsc 0, build 0, 66/66 script xanh, chunk dưới trần. Kiến trúc Vòng 12 được giữ, i18n key đồng bộ, data policy/camera đúng, listener dọn sạch. **Chưa đủ điều kiện "hoàn thiện (local)"** vì còn **1 phát hiện NGHIÊM TRỌNG (KT-01)** và 5 mục NÊN SỬA — trong đó KT-01 và KT-02 đều là race ở tầng App mà battery hiện tại không bao phủ (KT-06). Thứ tự đề xuất cho Điều hành: KT-01 trước (sửa gốc stale `rotationRad` trong commit `move`/`drop`), sau đó KT-02 (hủy vòng rơi cũ + guard cầm lại), rồi KT-03/KT-04/KT-05. Mọi mục còn lại đều thuộc loại "chỉ kiểm được bằng tay thật / máy thật sau merge" (dấu chiều xoay `HAND_ROTATE_SIGN = -1`, cảm giác zoom/cầm 2 tay, hằng số mapping Z, FPS/trễ thực tế) — đã ghi rõ, không giấu.

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 01, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.
