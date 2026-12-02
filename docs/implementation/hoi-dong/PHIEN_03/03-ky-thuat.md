# BÁO CÁO AI KỸ THUẬT — Hội đồng AI OpenLab 3D, Phiên 03

**Ngày đánh giá:** 27/11/2026 (giờ địa phương +07; build kiểm chứng trong phiên này).
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–32 + Iron Man GĐ1–GĐ5 (Vòng 32 là thay đổi mới nhất). Chỉ đọc + đánh giá + chạy kiểm định; không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
**Phạm vi theo điều lệ §1.3:** chỉ code/kiến trúc/hiệu năng; không phán xét nội dung khoa học/sư phạm thay cho AI Chuyên môn; không đề xuất tính năng mới khi còn lỗi cũ chưa sửa.

## 0. Trạng thái hệ thống + số liệu chạy thật (tự chạy trong phiên này)

| Kiểm định | Kết quả thật |
|---|---|
| `npx tsc --noEmit` | **exit 0, 0 lỗi** |
| `npm run build` | **exit 0**, built in 3.14 s |
| Chunk chính `dist/assets/index-Dgg_Imcl.js` | **997.064 B** (trần 1.048.576 B, **dư 51.512 B = 4,91%**; gzip 265,50 kB) — **hash file không đổi so với doc Vòng 32**, tức không có code nào đổi sau V32 |
| `npx tsx scripts/verify-i18n.ts` | **256 PASSED, 0 FAILED, 2 SKIPPED** (2 SKIP là giới hạn KaTeX CSS, đã biết) |
| Script mới Vòng 32 | `verify-vong32-rotate-race` **89 PASSED, 0 FAILED** |
| Toàn bộ battery `scripts/verify-*.ts` | **68/68 script exit 0, 0 FAILED, 3 SKIP** (SKIP: verify-i18n 2 + verify-vong11-socratic-en 1). Tổng PASSED theo định dạng tổng kết chuẩn (`"N PASSED"`, 48 script): **2.980** = 2.891 (Phiên 02) + 89 (Vòng 32) — khớp đúng, xem §6 |
| FPS / độ trễ tay→vật trên máy thật | **Chưa đo** (không có tay thật / máy thật trong phiên này; HUD `?perf=1` đã có sẵn nhưng chưa có số đo) |

**Tóm tắt đếm phát hiện:** **NGHIÊM TRỌNG 1** (A2 — đã có quyết định V33, xem §4) · **NÊN SỬA 4** (KT-02, KT-03, KT-04, KT-05) · **GHI CHÚ 6** (KT-06 phần còn lại, KT-07, KT-08, comment cũ, check tĩnh §7 hẹp, FPS/trễ chưa đo) · **ĐÃ ĐÓNG 2** (KT-01, A4 — xác minh lại bằng code thật + harness, xem §1).

---

## 1. Rà lại Vòng 32 (module thuần + vỏ mỏng App)

**Kết luận: Vòng 32 triển khai đúng thiết kế, KT-01 + A4 đã đóng ở tầng logic; không phát hiện lỗi mới do refactor gây ra.** Các điểm đã kiểm bằng code thật:

### 1.1 Module thuần `src/hand-tracking/handSession.ts` (967 dòng, đúng số doc)

- **3 patch tách trường** (`:152–201`): `applyPositionPatch` chỉ đổi `positionM`, `applyRotationPatch` chỉ đổi `rotationRad[1]` (giữ `[0]`, `[2]`), `applyIncidentAnglePatch` chỉ đổi `instanceState.incidentAngleDeg`. Mỗi hàm `map` trả mảng mới, không mutate input. Tính giao hoán được khóa bằng test V32 §1 (deep-equal cả hai thứ tự).
- **Reducer `applyHandEvent`** (`:517–...`): 8 loại HandEvent. Nhánh `move` chỉ phát `commit-position` (không viết yaw — đúng chỗ cũ ghi đè yaw); nhánh `rotate`/`rotate-end` chỉ phát `commit-rotation` (+ `commit-incident-angle` cho SLB/PRM qua `commitRotationEffects`, `:481–...`); `stepHandDrop` chỉ phát `commit-position` (+ `dock` khi landed), **không bao giờ phát `commit-rotation`** — rơi không xoay vật nên A4 biến mất theo cấu trúc, không phải theo may rủi thứ tự sự kiện.
- **Tính thuần giữ nguyên:** module không import React/App, không có `requestAnimationFrame`/`setScene(`/`window.`/`document.`/`localStorage.` trong code (check V32 §7 khóa bằng regex trên code đã bỏ comment). Comment đầu file đã đổi wording né từ `localStorage` theo tiền lệ GĐ2 (V15 xanh 49 PASS — đã chạy lại trong battery này).
- **Thứ tự đáp 5 tầng giữ nguyên:** `createHandDropSession` hỏi lưới (`resolveHandGauzeDrop`) chỉ khi không có verdict ống đong/gắn lại, R10 (`resolveHandDropLanding`) chỉ khi không có cả 3 verdict; nhánh landed trong `stepHandDrop` theo đúng thứ tự ống đong > gắn lại > lưới (không có verdict → rơi tự do, không dock). Khớp doc V32 §3.5 và hồi quy V29 92 + V31 54 vẫn xanh.

### 1.2 3 wrapper commit + vỏ rAF trong `src/App.tsx`

- `handSessionRef` (`:332`) thay 3 ref cũ; `sceneInstancesRef` mirror-only (`:2506–2510`, `useEffect` không deps cập nhật sau mọi render); `commitHandPosition` (`:2517–2528`) và `commitHandYaw` (`:2529–2542`) đều functional `setScene(prev => …)` + `reconcileCumulativeLabMeasurements`; `commitHandIncidentAngle` (`:2543–2557`) **không** reconcile (giữ hành vi cũ của `commitHandRotation` — đúng, vì reconcile có thể ghi đè yaw con, xem KT-03).
- `applyHandSessionEffects` (`:2679–2744`): switch duy nhất, 10 loại effect, áp theo đúng thứ tự reducer phát. `tickHandDrop` (`:2746–2762`): **một** vòng rAF tick tất cả drop trong `state.drops`; `handleHandEvent` (`:2763–2820`) chỉ còn vỏ mỏng (hỏi verdict → reducer → áp effect → lên lịch rAF). `handleKeyMove` (`:2895`) dùng `commitHandPosition` — đường bàn phím đã về cùng API.
- **Grep khóa sau refactor — xác nhận đúng như doc V32 §2.2:** toàn `src/` chỉ còn nhắc `handGrabRef` / `handRotateRef` / `handLastReleasedRef` / `commitHandRotation` / `startHandDrop` / `evaluatePullTransition` **trong comment** (App.tsx:327; handSession.ts:71–76, 99, 111, 393, 475; handMath.ts:1321, 1346; gauzeSnap.ts:353, 387 — xem ghi chú §5.4 về 2 comment cũ trong gauzeSnap). Không còn một lời gọi code nào.
- **Đường tay không còn gọi `handleUpdateInstanceTransform`:** hàm chỉ còn định nghĩa (`:2462`) + 4 chỗ gọi ngoài đường tay (`:5713`, `:6858`, `:7098` — dock/chuột — và `:7204` truyền prop xuống viewport). Đúng thiết kế §2.3 (chuột commit một lần từ Object3D sống nên full-replace vẫn an toàn ở đó).

### 1.3 Panel + viewport có thật sự không đổi 1 dòng không

- **Không có `.git` trong bản sao chạy thử nên không diff trực tiếp được.** Bằng chứng gián tiếp, cả hai đều ủng hộ khẳng định của doc V32:
  - mtime: `HandCameraPanel.tsx` 10:07, `LabViewport3D.tsx` 10:08 — **trước** mọi file V32 (`App.tsx` 11:28, `handSession.ts` 11:38, script V32 11:36).
  - Cấu trúc còn nguyên: panel vẫn phát `rotate` (`:696`) trước `move` (`:813`) trong cùng khung, `rotate-end` (`:706`) trước `release` (`:803`); viewport vẫn có cả hai listener `openlab:hand-rotate-target` (`:10317`) và `openlab:hand-rotate` (`:10326`).
- Ghi nhận là "không chứng minh được bằng diff, nhưng mọi dấu vết đều khớp" — không phải phát hiện lỗi.

### 1.4 Ba đính chính so với thiết kế (doc V32 §3.3) — cả 3 đều ĐÚNG, có lý do chính đáng

| Đính chính | Vị trí code | Xác minh |
|---|---|---|
| **D1. `state.drop` đơn trị → `drops` map theo instanceId** | `handSession.ts:112–113`, `:132–143`; `stepHandDrop` tick tất cả drop, `dt` riêng theo `lastT` từng drop | **Đúng.** Trước V32, hai `dropStep` closure độc lập có thể chạy đồng thời (buông A rồi cầm + buông B trong ~270 ms). Ép đơn trị sẽ làm vật A lơ lửng khi B bắt đầu rơi — đúng thứ nguyên tắc 4 lộ trình Iron Man cấm. Khóa bằng test V32 §4 (hai drop đồng thời đều đáp). **Hệ quả cho KT-02:** diện ảnh hưởng của vòng rơi "ma" nay nhân theo số vật rơi đồng thời (xem §3). |
| **D2. ctx thêm 3 trường (`selectedInstanceId`, `translateFn`, `displayNameOf`)** | `HandSessionContext` `handSession.ts:224–226` (khai báo); `buildCtx` App.tsx:2652–2677 (truyền đủ 3) | **Đúng và cần thiết.** Nhánh `tap` cần `selectedInstanceId` để quyết định mở modal neural hay chọn vật; toast kéo rời/gắn lại trong `evaluatePull` cần `translateFn` + `displayNameOf`. Cả 3 đều là hàm thuần do App truyền vào — module vẫn không import i18n, tính thuần giữ nguyên. Không phải lệch thiết kế mà là thiếu sót liệt kê trong thiết kế §2.2. |
| **D3. Effect mới `dispatch-neural-modal`** | Kiểu effect `handSession.ts:230`; nhánh `tap` phát effect khi vật đã chọn; App áp bằng `window.dispatchEvent('openlab:open-neural-modal')` (`applyHandSessionEffects`) | **Đúng.** Thiết kế §2.2 liệt kê effect `dispatch-grab-state` / `dispatch-rotate-target` nhưng bỏ sót đường tap mở modal neural — reducer không có effect này thì nhánh tap không diễn đạt được quyết định của nó. App áp bằng đúng dispatch cũ, hành vi không đổi. |

### 1.5 Lỗi tsc lúc code (doc V32 §3.4) — đã sửa đúng

TS18047 `grabAnchor` possibly null tại `handSession.ts:627–628`, sửa bằng tách biến cục bộ để narrow. Lần chạy `tsc` trong phiên này: exit 0 — không còn dấu vết.

---

## 2. Phát hiện

### NGHIÊM TRỌNG

**A2 (N-5a ở mức code) — `findNearestHandTarget` cầm được vật trên kệ + vật ẩn. ĐÃ XÁC MINH BẰNG CODE THẬT, CÒN NGUYÊN sau V32.**
- Vị trí: `src/hand-tracking/handSession.ts:260–295` (`findNearestHandTarget`, tách nguyên văn `nearest()` cũ — **nguyên văn cả lỗi**).
- Bằng chứng code thật: vòng lặp `:270–285` xét **mọi** instance trong `ctx.instances` (mirror toàn bộ scene, App.tsx `buildCtx`), chỉ so khoảng cách `d < 0,2 m` và ưu tiên workflow khi hòa < 1 cm. **Không có một điều kiện nào** kiểm `inst.visible` hay `inst.instanceState.attachmentSlot`. Nhánh cầm lại `:288–295` cũng vậy: trả `lastInst` chỉ vì `dLast < 0,2 m`, không kiểm nó có còn trên bàn không (vật vừa buông có thể đã bị reconcile kéo về kệ ngay sau đó).
- Trường `visible` tồn tại (`src/domain/types.ts:356`, `SceneInstance.visible: boolean`) và mẫu lọc đúng đã có sẵn trong cùng App.tsx (`:1123` `presentAssetIdsSet`: `.filter((i) => i.visible && i.instanceState.attachmentSlot !== 'shelf')`; `:1361`, `:1558` dùng cùng mẫu). Đường xoay đã lọc kệ ở nhánh chưa-cầm (`handMath.ts` `decideRotateTarget`: `if (c.attachmentSlot === 'shelf') continue;`) — **cùng một codebase, đường xoay lọc kệ còn đường cầm thì không**.
- Hành vi hiện tại: tay chụm gần kệ → cầm được vật trên kệ (toast "Đang cầm …"); nhánh `grab` trong reducer (`:560–...`) tính `isAttachedAtGrab` loại trừ `'shelf'` nên vật trên kệ bị coi là `pullState: 'free'` → `move` commit vị trí → reconcile kéo vật về kệ. Đây chính là cơ chế N-5a của Phiên 02 §1.3.4 (mở bài kẹt ở bước lấy đồ). `tap` cũng dùng chung `findNearestHandTarget` nên chạm chọn vật trên kệ/vật ẩn cũng sai theo.
- Hành vi đúng: chỉ vật `visible === true` và `attachmentSlot !== 'shelf'` mới là đích cầm/chạm được bằng tay.
- Đề xuất sửa (đúng quyết định Phiên 02: V33 = A2): thêm 2 điều kiện `continue` ở đầu vòng lặp `findNearestHandTarget` **và** cùng guard trong nhánh cầm lại; **chỉ** lọc `'shelf'` + `visible === false` — không lọc các slot khác (`inside-vessel`, `balance-pan`, …) vì cầm vật đang gắn là hành vi có chủ ý của Vòng 30a (kéo rời). Kèm test fixture **kệ→bàn bằng tay** (bài học G-7 Phiên 02: fixture V31 đặt vật sẵn trên bàn nên không bắt được lỗ này) + sửa tuyên bố doc V31 thành "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm" (gộp vào V33, không tách vòng riêng).

### NÊN SỬA

**KT-02 — Vòng rơi không hủy / không kiểm cầm lại. CÒN NGUYÊN sau refactor; diện ảnh hưởng rộng hơn vì `drops` là map.**
- Vị trí: `src/App.tsx:333` (`handDropRafRef`, ref đơn), `:337` (`handDropLoopActiveRef`), `:2746–2762` (`tickHandDrop`), `:2789–2791` (lên lịch); `src/hand-tracking/handSession.ts` `applyHandEvent` nhánh `grab` + `stepHandDrop` (toàn hàm).
- Bằng chứng đọc lại sau refactor (3 điểm Phiên 02, kiểm lại từng điểm):
  1. **Vẫn 0 lần `cancelAnimationFrame` trong App.tsx** (grep toàn file). Hai lần duy nhất trong `src/` nằm ở `HandTrackingController.ts:305, 464` — vòng lặp camera, không phải vòng rơi. `handDropLoopActiveRef` **chỉ chặn schedule 2 vòng lặp** (đặt `true` khi lên lịch `:2790`, đặt `false` khi hết drop `:2749/:2758`) — đúng như doc V32 §5 nói, nó không hủy vòng đang chạy, không hủy drop của một vật cụ thể.
  2. **Cửa sổ cầm lại vẫn chồng thời gian rơi:** `HAND_REGRAB_WINDOW_MS = 300` (`handMath.ts:301`) > thời gian rơi từ 0,35 m ≈ 0,267 s (t = √(2h/g), g = 9,80665 — tính lại trong phiên này). Buông ở độ cao tay tối đa rồi chụm lại trong 300 ms → vật vừa được cầm lại vừa đang rơi.
  3. **Vòng rơi "ma" còn nguyên, nay dock được cả 3 đường:** nhánh `grab` của reducer **không chạm `state.drops`** — cầm lại vật đang rơi không xóa drop session của nó; `stepHandDrop` chỉ kiểm tra `inst` còn tồn tại trong `ctx.instances` (kết thúc lặng lẽ khi vật bị xóa — nửa này đã được đóng theo cấu trúc, khóa bằng test V32 §4), **không bao giờ kiểm `state.grab`**. Vòng rơi tiếp tục phát `commit-position` mỗi khung trong lúc vật đang được cầm (ghi đè commit `move` thưa 100 ms — rơi thắng vì tick mỗi khung), và khi `landed` thì dock theo đúng 3 đường: ống đong → gắn lại → **lưới** (V31 mở đường thứ ba, V32 giữ nguyên). Vật đang cầm có thể bị dock lên lưới / vào ống / gắn lại trong lúc tay vẫn giữ nó.
- Điểm mới do V32: vì `drops` là map, **nhiều vòng rơi ma có thể chạy đồng thời** (buông A, buông B, cầm lại cả hai) — KT-02 không còn là "một vòng rơi ma" mà là "mỗi vật một vòng rơi ma". Ngược lại, kiến trúc mới cũng làm cho cách sửa sạch hơn (xem dưới).
- Hành vi đúng: cầm lại vật đang rơi thì vòng rơi của vật đó dừng ngay (không commit, không dock); xóa vật thì đã dừng (đạt rồi); bắt đầu rơi mới cho cùng vật thì rơi cũ dừng.
- Đề xuất sửa (vòng riêng, backlog Phiên 02 #10 — **không** gộp vào V33/A2): (a) nhánh `grab` trong reducer: xóa `state.drops[instanceId]` của vật vừa cầm (và `lastReleased` nếu cần); (b) `stepHandDrop`: bỏ qua/kết thúc drop có `state.grab?.instanceId === instanceId` trước khi phát commit/dock; (c) **không cần thêm `cancelAnimationFrame`** — vòng rAF duy nhất tự dừng khi `drops` rỗng (`tickHandDrop` đã kiểm `Object.keys(state.drops).length`), nên "hủy" ở đây là xóa session khỏi map, không phải hủy rAF. Kèm test harness: buông → cầm lại trong 300 ms → assert 0 commit-position + 0 dock cho vật đó sau lúc cầm lại; buông 2 vật, cầm lại 1 → vật còn lại vẫn đáp bình thường.

**KT-03 — Xoay vật con đang gắn là no-op lặng lẽ. CÒN NGUYÊN sau V32 (V32 cố ý không sửa, backlog #9).**
- Vị trí: `src/hand-tracking/handMath.ts:1516–1526` (nhánh `held` của `decideRotateTarget` trả `held` mà không kiểm tra `attachedToInstanceId`) — reducer V32 gọi đúng hàm này (`handSession.ts`, nhánh `rotate`), nên lỗi đi theo nguyên vẹn vào kiến trúc mới.
- Bằng chứng: doc comment trên hàm (`handMath.ts:1508–1513`) ghi "Vật con đang gắn … KHÔNG BAO GIỜ là đích" — nhưng chỉ nhánh chưa-cầm thực thi (`:1536`: `if (c.attachedToInstanceId) continue;`); nhánh đang-cầm không kiểm tra. Đang cầm nhiệt kế trong cốc + chụm 2 tay → `commitHandRotationEffects` ghi yaw con → reconcile ở lần `setScene` tiếp theo ghi đè yaw con thành yaw cha. Cử chỉ xoay không có hiệu ứng gì, không báo lỗi.
- Đề xuất sửa: như Phiên 01/02 — nhánh `held` trả `null` khi `held.attachedToInstanceId !== null`. Rất nhỏ: 1 điều kiện + test (khóa cả hai nhánh trong cùng harness V32).

**KT-04 — Chuỗi tiếng Việt hardcode: 6 cũ CÒN NGUYÊN + 3 mới do V32 thêm vào reducer (tổng 9).**
- Vị trí cũ (kiểm lại bằng grep, đúng 6 vị trí như Phiên 02): `src/components/hand-tracking/HandCameraPanel.tsx:177` (`'Đang nạp mô hình nhận diện tay…'`), `:468` (`'Mô hình: máy chủ local'` / `'Mô hình: CDN (Vòng 3 sẽ đưa về local)'`), `:469` (`'Đang mở camera…'`), `:1032` và `:1081` (badge `2 TAY`), `:1105` (đoạn hướng dẫn dài "Chụm ngón cái + ngón trỏ để cầm…").
- Vị trí **mới** (V32 đưa toast vào reducer nhưng không dùng `translateFn` cho 3 message này): `src/hand-tracking/handSession.ts:538` (`'Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi chụm lại'`), `:576` (`` `🤏 Đang cầm ${target.customLabel ?? target.assetId} — di chuyển tay để di chuyển thiết bị` ``), `:668` (`'Mất dấu tay — đã đặt vật xuống'`). Đáng chú ý: ctx **đã có** `translateFn` và reducer **đã dùng** nó cho toast kéo rời (`layout.handPulledApart`, `layout.handRedocked` — key đủ vi+en, `vi.ts:316–317` / `en.ts:310–311`), nhưng 3 message trên lại viết literal. Key `layout.handHolding` đã tồn tại (`vi.ts:293` / `en.ts:287`) nhưng không có tham số tên thiết bị nên không dùng trực tiếp được cho message `:576`.
- Hệ quả: chế độ en vẫn hiện tiếng Việt ở 9 chỗ; `verify-i18n` 256 PASSED chỉ kiểm key parity vi/en nên không bắt được chuỗi literal nào.
- Đề xuất sửa: đưa cả 9 chuỗi vào key `layout.*` vi+en (message `:576` cần key mới có tham số `{name}`; 3 key mới cho reducer); bổ sung check "không còn chuỗi vi hardcode trong JSX panel + effect `notify` của handSession" vào `verify-i18n` hoặc `verify-vong16-i18n-leftover`. Lưu ý: `displayNameOf` trong `buildCtx` (App.tsx:2671) dùng `name.vi` bất kể ngôn ngữ — nhưng đó là mẫu chung của cả App (toasts khác cũng dùng `name.vi`, vd `:1312`), không phải hồi quy của V32, không tính vào mục này.

**KT-05 — WCAG: trạng thái tay không được thông báo cho screen reader. CÒN NGUYÊN.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx:1085` (`<p …>{status}</p>` không có `aria-live`/`role="status"`); grep toàn panel: **0 lần `aria-live`**.
- Đối chiếu: app **đã có** mẫu live region đúng ở nơi khác (`LabViewport3D.tsx:12369` `aria-live="polite"` cho sự kiện rời rạc; `ExperimentMetaStates.tsx:16` `role="status" aria-live="polite"`) — chỉ panel tay là chưa áp dụng. Lưu ý thiết kế: status tay đổi liên tục theo khung hình nên chỉ nên live-announce sự kiện rời rạc (bắt đầu cầm / mất dấu / đổi chế độ), không announce mọi thay đổi status (tránh spam như comment ở `LabViewport3D.tsx:12373` đã cảnh báo).
- Đề xuất sửa: như Phiên 02 — thêm `aria-live="polite"` cho trạng thái rời rạc của tay (hoặc nối vào live region sẵn có của viewport); thêm `focus-visible:outline` cho các nút panel.

### GHI CHÚ

**KT-06 — Harness App-level: đã đóng phần cốt lõi (Phương án 1), còn lại giới hạn đã ghi rõ trong thiết kế.**
- Đã đóng: `scripts/verify-vong32-rotate-race.ts` 89 PASSED (8 nhóm) import trực tiếp `handSession.ts` thuần + "fake App" mô phỏng ngữ nghĩa functional-update batching — đúng Phương án 1 của Kỹ thuật Phiên 02 §6b. Không script nào import `App.tsx` (grep `scripts/` = 0) — vẫn đúng, và nay không còn cần nữa cho tầng quyết định.
- Còn lại (ghi chú, không phải lỗi): harness **không** kiểm được (a) thứ tự batching thật của React, (b) thứ tự phát sự kiện thật của panel, (c) sync effect viewport, (d) reconcile thật — 4 giới hạn đã ghi trong thiết kế V32 §3.2, chỉ khóa bằng check tĩnh. Trong đó check tĩnh §7 có một chỗ hẹp (xem ghi chú riêng dưới): nó chỉ slice `handleHandEvent` shell khi assert "đường tay không gọi `handleUpdateInstanceTransform`" — kết luận thì đúng (grep toàn App chỉ còn 4 chỗ gọi ngoài đường tay, xem §1.2), nhưng lưới khóa thì hẹp hơn tuyên bố. Đề xuất: mở rộng slice §7 sang cả `applyHandSessionEffects` + `tickHandDrop` + 3 wrapper (việc nhỏ, làm chung khi chạm script V32 lần sau).

**KT-07 — `shouldTryWebWorker` vẫn không được gọi ở đâu ngoài test. Không đổi, đúng thiết kế.**
- Vị trí: `src/hand-tracking/handPerf.ts:46` định nghĩa cổng 3 điều kiện; grep toàn `src/` chỉ thấy định nghĩa + `scripts/verify-vong28-hand-perf.ts` import để test. Đúng thiết kế GĐ4 §6 ("CHỈ đánh giá, không xây") — giữ lại làm tài liệu; cân nhắc dùng trong HUD dev (`?perf=1`).

**KT-08 — Ngân sách chunk: còn 51.512 B (4,91%). Xu hướng tăng đáng theo dõi nhưng chưa nguy hiểm.**
- V32 tốn **+4.950 B** (992.114 → 997.064 B), gấp ~7 lần V31 (+689 B) — dễ hiểu vì V32 thêm cả module thuần 967 dòng + harness (harness không vào chunk) + 3 wrapper, nhưng đây là chi phí một lần của refactor kiến trúc, không phải tốc độ tăng thường xuyên. Với dư 51.512 B: đủ cho ~10 vòng logic nhỏ cỡ V32, hoặc 1 vòng tính năng vừa; tính năng nào thêm > ~50 kB vào chunk chính sẽ vỡ trần — phải đo lại sau mỗi vòng (cơ chế đã có: `verify-vong12-chunk` 16 PASSED trong battery này). Không cần chuẩn bị tách chunk lúc này.

**Ghi chú — 2 comment cũ trong `gauzeSnap.ts` nhắc tên hàm đã xóa.**
- Vị trí: `src/three-runtime/gauzeSnap.ts:353, 387` (comment "điểm nối mới cho đường rơi tay (startHandDrop, App.tsx)"). `startHandDrop` không còn tồn tại trong App.tsx sau V32 (nay là `createHandDropSession` trong `handSession.ts`). Chỉ là comment, không ảnh hưởng hành vi — sửa wording khi chạm file lần sau (doc drift nhỏ, cùng họ với drift Phiên 02 đã ghi).

**Ghi chú — FPS / độ trễ tay→vật vẫn "chưa đo".**
- Không có số đo mới trong phiên này (không tay thật / máy thật). Mọi hằng số hiệu năng (cổng 2 tay 40 ms/5 s, ngưỡng degrade 50/100/150 ms, `HAND_ROTATE_SIGN = -1`, β One Euro = 0) vẫn ở trạng thái ước lượng chờ đo sau merge, như Phiên 02 §6 đã liệt kê (bảng 22 mục "chưa đo").

---

## 3. Xác minh KT-02 (kết quả kiểm chứng đọc code cùng V32 — chi tiết đầy đủ ở §2 KT-02)

**Kết luận: KT-02 còn nguyên, không tệ hơn, không sửa. Là vòng riêng (backlog Phiên 02 #10).**

| Điểm Phiên 02 | Sau V32 | Kết quả |
|---|---|---|
| 0 lần `cancelAnimationFrame` trong App.tsx | Vẫn 0 lần (chỉ `HandTrackingController.ts:305, 464` — vòng camera) | Còn nguyên |
| `handDropRafRef` đơn trị, ghi đè id | Nay là **một vòng rAF duy nhất** + `handDropLoopActiveRef` (chỉ chặn schedule 2 vòng lặp, không hủy) | Còn nguyên về bản chất; hình thức đổi |
| Cửa sổ cầm lại 300 ms chồng thời gian rơi ~270 ms | `HAND_REGRAB_WINDOW_MS = 300` (`handMath.ts:301`) vs t(0,35 m) ≈ 0,267 s (tính lại) | Còn nguyên |
| Vòng rơi không kiểm cầm lại/xóa vật trước mỗi ghi/dock | `stepHandDrop` chỉ kiểm vật còn tồn tại (đóng nửa xóa-vật theo cấu trúc, test V32 §4); **không kiểm `state.grab`**; nhánh `grab` không xóa `state.drops` | Còn nguyên nửa cầm-lại; nửa xóa-vật đã đóng theo cấu trúc |
| V31 làm rộng diện ảnh hưởng (3 đường dock) | Vẫn 3 đường dock (ống đong > gắn lại > lưới); cộng thêm `drops` map → nhiều vòng rơi ma đồng thời | Rộng hơn một bậc |

**Phạm vi sửa KT-02 (đã chốt ở §2):** (a) nhánh `grab` xóa `state.drops[instanceId]`; (b) `stepHandDrop` bỏ qua/kết thúc drop đang được cầm trước mọi commit/dock; (c) **không cần `cancelAnimationFrame`** — vòng rAF tự dừng khi map rỗng. Test harness: buông → cầm lại < 300 ms → 0 commit + 0 dock; buông 2 vật, cầm lại 1 → vật kia vẫn đáp.

---

## 4. Xác minh N-5a / A2 (mức code — chi tiết đầy đủ ở §2 A2)

**Kết luận: A2 còn nguyên ở đúng vị trí Phiên 02 đã chỉ (`nearest()` cũ → nay là `findNearestHandTarget`, `handSession.ts:260–295`), tách nguyên văn cả lỗi. Đây là phát hiện NGHIÊM TRỌNG duy nhất của phiên này.**

- Không lọc `visible`, không lọc `attachmentSlot === 'shelf'` — cả vòng lặp chính lẫn nhánh cầm lại.
- Mẫu lọc đúng đã có sẵn trong codebase (`App.tsx:1123`, `handMath.ts` nhánh chưa-cầm của `decideRotateTarget`) — vòng sửa chỉ cần chép mẫu đó vào, không cần thiết kế mới.
- Phạm vi sửa đã chốt theo quyết định Phiên 02: **V33 = A2** (2 điều kiện lọc + test fixture kệ→bàn bằng tay + sửa tuyên bố doc V31). Không gộp N-5b (châm lửa bằng tay — thiết kế mới, backlog #18).

---

## 5. Xác minh 3 đính chính V32 — xem §1.4 (cả 3 ĐÚNG, có lý do chính đáng)

Tóm tắt: D1 `drops` map — đúng (tránh vật lơ lửng khi 2 vật rơi đồng thời; khóa bằng test §4). D2 ctx thêm 3 trường — đúng và cần thiết (tap cần `selectedInstanceId`; toast cần `translateFn` + `displayNameOf`; module vẫn thuần). D3 effect `dispatch-neural-modal` mới — đúng (thiết kế bỏ sót đường tap mở modal; hành vi không đổi).

---

## 6. Cách đếm tổng PASS (chạy thật toàn bộ battery trong phiên này, theo cách chốt Phiên 02 §0)

**Phương pháp:** chạy thật từng script `scripts/verify-*.ts` bằng `tsx`, lưu output từng script (`/tmp/phien03_*.log`), đếm bằng grep/awk trên dòng tổng kết (không cộng dồn từ doc các vòng).

| Nhóm | Số script | Cách đếm | Tổng |
|---|---|---|---|
| Định dạng chuẩn `"N PASSED, M FAILED"` | 48 | cộng trực tiếp số PASSED | **2.980** (0 FAILED, 3 SKIP) |
| Định dạng khác, script tự báo tổng N/M hoặc "N PASS" | 16 | lấy số script tự báo | **424** (4+4+10+25+5+15+17+3+24+59+12+43+49+62+40+52 — khớp đúng Phiên 02) |
| Định dạng khác, script KHÔNG báo tổng số check | 4 | không có tổng số để cộng | — (all-formulas, assembly-acceptance, mapping, solution-and-optics-physics — đúng 4 script Phiên 02 đã liệt kê) |
| **Tổng cộng** | **68** | | **68/68 exit 0, 0 FAIL** |

- 2.980 = 2.891 (Phiên 02) + 89 (Vòng 32) — **khớp đúng**, phần đếm chuẩn của Phiên 02 được tái lập hoàn toàn. Script chuẩn tăng 47 → 48 (thêm verify-vong32).
- 16 script tự báo tổng vẫn là 424 như Phiên 02 (kiểm lại từng script, vd host-image-bridge 15 test `#1–#15`, vong15-data-policy 49, vong7-scene-tmp 62, vong9-lti-launch 52).
- **3.049 / 3.103 vẫn KHÔNG trích dẫn được** — không có tổ hợp sạch nào cho ra chúng; cách trích dẫn được: **"68/68 script verify exit 0, 0 FAIL; 2.980 PASSED (định dạng chuẩn) + 424 (16 script còn lại tự báo tổng) + 4 script không có tổng số check"**.
- Lưu ý cho phiên sau: `verify-vong32-rotate-race` chạy lại 10 suite con bằng `execSync` bên trong (§8) — đếm battery chỉ dùng output top-level của từng script, không cộng dồn output lồng nhau. Đề xuất dài hạn (như Phiên 02): chuẩn hóa mọi script in một dòng `"N PASSED, M FAILED"` duy nhất.

---

## 7. Kết luận kỹ thuật

Hệ thống **đạt checkpoint**: tsc 0, build 0, 68/68 script xanh, chunk dưới trần (dư 51.512 B). **Vòng 32 triển khai đúng, KT-01 + A4 đã đóng ở tầng logic, không lỗi mới do refactor gây ra** (3 đính chính đều đúng; grep khóa sạch; panel/viewport không đổi theo mọi dấu vết kiểm được). Nhưng **CHƯA đủ điều kiện "hoàn thiện (local)"** vì còn **1 phát hiện NGHIÊM TRỌNG làm được ở local (A2 — đã có quyết định V33)** và 4 mục NÊN SỬA (KT-02, KT-03, KT-04, KT-05), trong đó KT-04 nặng thêm vì V32 đưa 3 chuỗi tiếng Việt hardcode mới vào reducer ngay trong lúc KT-04 đang mở. Thứ tự đề xuất cho Điều hành (theo quyết định Phiên 02, không đổi): **V33 = A2** (đã chốt), rồi KT-02 (vòng riêng, phạm vi đã chốt ở §3), KT-03 (1 điều kiện), KT-04 + KT-05 (gộp được: cùng vùng i18n/a11y panel + reducer). Mọi mục còn lại đều thuộc loại "chỉ kiểm được bằng tay thật / máy thật sau merge" (dấu chiều xoay `HAND_ROTATE_SIGN = -1`, cảm giác xoay/cầm 2 tay/đặt cốc lên lưới, hằng số mapping Z, FPS/trễ thực tế) — đã ghi rõ, không giấu.

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 03, 2026-11-27. Chỉ đọc + đánh giá + chạy kiểm định; không sửa code, không git/push/merge.
