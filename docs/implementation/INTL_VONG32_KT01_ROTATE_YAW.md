# Vòng 32 — Sửa race xoay/cầm: `rotationRad` stale ghi đè yaw (KT-01 + A4 gộp)

Ngày: 2026-11-27. Thiết kế: `docs/implementation/INTL_VONG32_ROTATE_RACE_DESIGN.md` (407 dòng).
Quyết định: Hội đồng AI Phiên 02 — Vòng 32 = KT-01 (+ A4 gộp).
Trạng thái: **ĐÃ TRIỂN KHAI + KIỂM ĐỊNH — local only, chưa push** (như mọi vòng 6–31 + GĐ1–GĐ5).

> Lưu ý về doc: doc này là ảnh chụp thời điểm Vòng 32. Thứ tự/trạng thái hiện tại
> xem code (`src/hand-tracking/handSession.ts` + `src/App.tsx`); doc các vòng cũ
> không cập nhật ngược trừ dòng trạng thái mà V32 chạm trực tiếp (xem §6).

## 1. Phạm vi (thiết kế §4 — làm / không làm)

**Làm, đúng thứ tự (thứ tự là một phần của thiết kế):**

1. Module thuần mới `src/hand-tracking/handSession.ts` — state thuần
   `HandSessionState {grab, rotate, drops, lastReleased}` + 3 hàm patch tách
   trường + reducer `applyHandEvent` (8 loại HandEvent) + `stepHandDrop` +
   `findNearestHandTarget`.
2. 3 wrapper commit trong App + 1 ref mirror `sceneInstancesRef`.
3. Vỏ mỏng `handleHandEvent` — chỉ hỏi verdict, dock/reconcile, notify/dispatch,
   `setScene` qua 3 wrapper. `evaluatePullTransition` tách đôi (quyết định →
   reducer, dock/notify → effect). `startHandDrop`/`dropStep` thành session +
   `stepHandDrop` + vỏ rAF. Xóa `commitHandRotation` cũ. Panel và viewport
   **không đổi một dòng**.
4. Đường bàn phím dùng `commitHandPosition` (cùng API, cùng test).
5. Harness: script mới `scripts/verify-vong32-rotate-race.ts` (89 checks, 8 nhóm).
6. Doc triển khai này + checklist doc §5.4.

**Không làm:** luật xoay, `HAND_ROTATE_SIGN`, guard WF-07, A3, WF-04/WF-05/A2,
vòng doc riêng; KT-02 **chỉ kiểm chứng đọc code cùng V32, không sửa** (xem §5);
không đổi guard/solver/GUM/trọng lực; không chạm `public/hand-tracking/`,
scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.

## 2. File đã đổi (file:dòng — đo lúc viết doc)

### 2.1 File mới

| File | Dòng | Nội dung |
|---|---|---|
| `src/hand-tracking/handSession.ts` | 967 | Module thuần: state + patch + reducer + `stepHandDrop` + `findNearestHandTarget` |
| `scripts/verify-vong32-rotate-race.ts` | 546 | Harness V32: 89 checks, 8 nhóm (đặc tả thiết kế §5) |

### 2.2 `src/App.tsx` — refactor đường tay

| Vùng | Dòng | Nội dung |
|---|---|---|
| `handSessionRef` (thay 3 ref cũ) | :332 | `useRef<HandSessionState>(createHandSessionState())` — thay `handGrabRef`/`handRotateRef`/`handLastReleasedRef` |
| `handDropLoopActiveRef` | :337 | Chặn schedule 2 vòng rAF (vòng rơi cũ không có chốt này) |
| `sceneInstancesRef` + mirror effect | :2506–:2510 | Mirror-only; vỏ rAF đọc instances tươi mỗi tick |
| `commitHandPosition` | :2517–:2528 | Chỉ đổi vị trí; reconcile + `updatedAt`/`sceneRevision` |
| `commitHandYaw` | :2529–:2542 | Chỉ đổi yaw; reconcile + `updatedAt`/`sceneRevision` |
| `commitHandIncidentAngle` | :2543–:2557 | Chỉ đổi góc tới; **KHÔNG** reconcile (giữ hành vi cũ của `commitHandRotation`) |
| `queryDropVerdicts` | :2587–:2629 | Hỏi verdict ống đong (dispatch `openlab:cylinder-drop-check`) rồi gắn lại — thứ tự cũ giữ nguyên |
| `queryPullRedockIfNeeded` | :2631–:2650 | Hỏi verdict gắn lại khi `pullState === 'pulled'` + về gần neo < 1 cm |
| `buildCtx` | :2652–:2677 | Dựng ctx reducer: instances từ mirror ref, `translateFn`, `displayNameOf` |
| `applyHandSessionEffects` | :2679–:2744 | Switch duy nhất nối quyết định thuần với side effect (10 loại effect) |
| `tickHandDrop` | :2746–:2762 | Một vòng rAF tick TẤT CẢ drop đang chạy |
| `handleHandEvent` (vỏ mỏng) | :2763–:2820 | Build ctx → hỏi verdict → reducer → áp effect → schedule rAF |
| `handleKeyMove` | :2860–:2895 | Dùng `commitHandPosition(selectedInstanceId, [nx, ny, nz])` thay full-replace cũ |

**Đã xóa khỏi App.tsx:** toàn bộ `handleHandEvent` cũ (~710 dòng: `nearest`,
`displayNameOf`, `requestHandRedockVerdict` nội bộ, `evaluatePullTransition`,
`startHandDrop`+`dropStep`, `commitHandRotation`, 8 nhánh event), 3 ref cũ,
import tay chỉ dùng cho đường tay (`stepDrop`, `applyGrabDelta`,
`clampReleaseVelocity`, `decideRotateTarget`, `fallTimeToGroundS`,
`HAND_REGRAB_WINDOW_MS`, `HAND_RELEASE_DECAY_TAU_S`, `releaseDrift`,
`updatePullState`, `GAUZE_SURFACE_Y_M`, `resolveHandDropLanding`,
`resolveHandGauzeDrop`, type `HandVelocity`/`PullState`/`RotateTargetCandidate`).

**Grep khóa sau refactor:** 0 lần `handGrabRef.current` / `handRotateRef.current` /
`handLastReleasedRef.current` / `commitHandRotation(` / `startHandDrop(` /
`evaluatePullTransition(` (chỉ còn trong comment); `handleUpdateInstanceTransform`
chỉ còn cho chuột/dock (định nghĩa + ~4 chỗ gọi ngoài đường tay).

### 2.3 Script verify cũ — cập nhật check tĩnh cũ (không đổi hành vi)

Refactor chuyển logic tay từ App.tsx sang `handSession.ts` nên các check chuỗi tĩnh
trong script cũ trỏ sai chỗ (hành vi không đổi — đúng mẫu Vòng 30a). Đã cập nhật
check trỏ sang vị trí mới, giữ nguyên ý khóa:

| Script | Check cập nhật |
|---|---|
| `scripts/verify-vong30-hand-gd5.ts` | §6 (13 check: pull-state, undock, verdict, toast) + §8f (4 check: kẹp SLB/PRM, công thức góc, ghi góc) + §8g (7 check: HandSessionRotate, commitRotationEffects, rotate/rotate-end, throttle 100 ms, đích bị xóa) |
| `scripts/verify-vong31-hand-gauze-drop.ts` | §3 (thứ tự hỏi verdict: shell ống đong → gắn lại, reducer lưới → R10; thứ tự nhánh landed) + §5 (import verdict lưới/dockY/stepDrop/dockCentre/comment 5 tầng — nay trong handSession.ts) |
| `scripts/verify-vong29-hand-drop-landing.ts` | §5 (resolveHandDropLanding/releaseDrift/fallTimeToGroundS/handFreeLanding — nay trong handSession.ts; resolver dùng chung: 5 lần, truyền ở reconcile + buildCtx) |
| `scripts/verify-vong16-hand-cylinder-drop.ts` | 3 assert (dock inside-vessel, vòng rơi bắt đầu tại điểm buông, chuỗi centreX/centreZ — nay trong handSession.ts) |
| `scripts/verify-vong26-hand-depth.ts` | 1 check (grab delta applyGrabDelta + grabAnchor — nay trong handSession.ts) |

### 2.4 Sửa comment trong `handSession.ts` (không sửa script Vòng 15)

Lần chạy battery đầu: `verify-vong15-data-policy` FAIL 1 check — comment đầu file
`handSession.ts:22` nhắc tên `localStorage` nên regex Vòng 15 (cấm
`sendBeacon|localStorage|sessionStorage|IndexedDB|XMLHttpRequest|postMessage`
trong nguồn hand-tracking) bắt. Đã đổi wording comment thành
"không chạm API trình duyệt (cửa sổ / tài liệu / bộ nhớ web)" — cùng tiền lệ
GĐ2 (đổi comment, không sửa script Vòng 15). Sau sửa: V15 49 PASS, 0 FAIL.

## 3. Cách sửa (thiết kế §2 đã thực thi — lệch so với thiết kế, ghi rõ)

### 3.1 Bất biến giữ nguyên

Mỗi commit logic chỉ viết đúng **một** trường (vị trí HOẶC yaw HOẶC góc tới),
đọc trường còn lại từ `prev` của functional `setScene` — không bao giờ đọc
transform từ snapshot closure. Hai commit tách trường giao hoán nên race biến
mất theo cấu trúc. Vòng rơi thành position-only (rơi không xoay vật) → A4 biến
mất theo cấu trúc. Viewport **không đổi**: khi yaw logic đúng, sync effect đặt
đúng giá trị, giật biến mất.

### 3.2 Cấu trúc module thuần `handSession.ts`

- **State** (`HandSessionState`, :132–:143): `grab: HandSessionGrab | null`
  (:77), `rotate: HandSessionRotate | null` (:100), `drops: Record<string,
  HandSessionDrop>` (:112), `lastReleased: { instanceId, atMs } | null`.
- **3 patch** (:152–:201): `applyPositionPatch` / `applyRotationPatch` /
  `applyIncidentAnglePatch` — mỗi hàm chỉ đổi đúng một trường, giao hoán
  (khóa bằng test §1: đổi thứ tự commit cho kết quả deep-equal, input không
  bị mutate).
- **Reducer** `applyHandEvent(state, event, ctx) → {state, effects}` — 8 loại
  HandEvent + `stepHandDrop(state, ctx)` tick tất cả drop đang chạy.
- **`findNearestHandTarget`** (:260) — tách nguyên văn `nearest()` (3D có
  trọng số + ưu tiên vật của workflow khi hòa < 1 cm + re-grab < 300 ms).
- **`evaluatePull`** (:306) — nửa quyết định của `evaluatePullTransition` cũ
  (ngưỡng tách 3 cm / gắn lại 1 cm / vùng ý định 6 mm / tap < 250 ms).
- **`createHandDropSession`** (:398) — tạo session rơi từ verdict đã hỏi
  (ống đong > gắn lại > lưới > R10 > cũ — thứ tự hỏi giữ nguyên, reducer chỉ
  nhận verdict đã có).
- **Effect** (`HandSessionEffect`, :230): 10 loại — commit-position /
  commit-rotation / commit-incident-angle / select-instance /
  dispatch-grab-state / dispatch-rotate-target / dispatch-neural-modal /
  undock / dock / notify. App áp effect qua `applyHandSessionEffects`.

### 3.3 Lệch so với thiết kế — 3 điểm, ghi rõ lý do

**Đính chính 1 — `state.drop` đơn trị → `state.drops` là map theo instanceId.**
Thiết kế §2.2 để `drop` là đơn trị. Code hiện tại cho phép **hai vòng rơi chạy
đồng thời**: buông vật A rồi nhanh tay cầm + buông vật B trong ~270 ms → hai
`dropStep` closure độc lập trước đây, mỗi cái rơi vật của mình. Nếu ép đơn trị,
vật A sẽ đứng lơ lửng giữa không trung khi B bắt đầu rơi (vật lơ lửng — đúng
thứ nguyên tắc 4 của lộ trình Iron Man cấm). Nên `drops: Record<string,
HandSessionDrop>` — mỗi vật đang rơi có session riêng, một vòng rAF tick tất
cả (`stepHandDrop` tính `dt` riêng cho từng drop từ `lastT` của nó). Hành vi
rơi đồng thời giữ nguyên đúng như trước V32. Khóa bằng test §4 (hai drop đồng
thời — cả hai đều đáp, không vật nào lơ lửng).

**Đính chính 2 — ctx thêm 4 trường.** Thiết kế §2.2 chưa liệt kê
`selectedInstanceId`, `translateFn`, `displayNameOf`, `pullRedockVerdict`
trong ctx. Reducer cần cả bốn: nhánh tap cần `selectedInstanceId` (quyết
định mở modal neural hay chọn vật), toast kéo rời/gắn lại cần `translateFn`
+ `displayNameOf`, đánh giá kéo rời cần `pullRedockVerdict` (verdict gắn lại
cho lần đánh giá kéo rời — App hỏi viewport trước rồi đưa vào ctx, reducer
không chạm window — đúng ranh giới thiết kế §2.3). Cả bốn đều là giá trị /
hàm thuần, module không import i18n — tính thuần giữ nguyên.
(Đính chính ở Vòng 33: bản V32 ghi "3 trường", thiếu `pullRedockVerdict` —
ghi chú 10, báo cáo Tổng quan Phiên 03.)

**Đính chính 3 — effect `dispatch-neural-modal` mới.** Thiết kế §2.2 liệt kê
effect `dispatch-grab-state` / `dispatch-rotate-target` nhưng không có effect
cho nhánh tap mở modal neural (`openlab:open-neural-modal`). Reducer cần phát
nó nên thêm loại effect `dispatch-neural-modal` — App áp bằng
`window.dispatchEvent` như cũ, không đổi hành vi.

### 3.4 Lỗi thật bắt được lúc code (tsc)

Lần chạy `tsc --noEmit` đầu tiên sau refactor: 2 lỗi TS18047
`'nextGrab.grabAnchor' is possibly 'null'` tại `handSession.ts:627–628` —
TypeScript không narrow được qua spread reassign. Sửa bằng cách tách
`grabAnchor` ra biến cục bộ `let` mà TS narrow được, rồi dùng biến đó trong
`applyGrabDelta`. Lần chạy sau: tsc exit 0.

### 3.5 Thứ tự hỏi verdict sau refactor (khóa chuỗi đáp 5 tầng)

- App `queryDropVerdicts` hỏi **ống đong trước** (dispatch
  `openlab:cylinder-drop-check`, chỉ khi vật là specimen có `referenceMass`
  thật), rồi **gắn lại** (`requestHandRedockVerdict`) khi không có verdict ống
  đong.
- Reducer `createHandDropSession` hỏi **lưới** (`resolveHandGauzeDrop`) khi
  không có 2 verdict đầu, rồi **R10** (`resolveHandDropLanding`) khi không có
  cả 3 verdict.
- Nhánh landed trong `stepHandDrop`: ống đong → gắn lại → lưới (đúng thứ tự
  ưu tiên 5 tầng: ống đong > gắn lại > lưới > R10 > cũ).
- Khóa bằng test §8 hồi quy (V29 92 + V31 54 + V30 256 giữ nguyên số).

## 4. Kết quả checkpoint (thiết kế §5.2 — số thật đã chạy)

| Checkpoint | Kết quả |
|---|---|
| Script mới `scripts/verify-vong32-rotate-race.ts` | **89 PASSED, 0 FAILED** (thiết kế ước ~90–110; 89 là số thật — đặc tả §5 đếm theo nhóm, không phải thiếu check) |
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0 (built 3.08 s) |
| Chunk chính `dist/assets/index-Dgg_Imcl.js` | **997.064 B** (trước V32: 992.114 B; **+4.950 B**; dư 51.512 B dưới trần 1.048.576 B — tăng < ~10 kB nên không cần tách chunk) |
| Toàn bộ battery | **68/68 script verify exit 0, 0 FAIL** (67 cũ + 1 mới); 3 SKIP KaTeX giữ nguyên |
| Hồi quy §8 trong script V32 | V30 256, V26 126, V27 114, V28 66, hand-tracking 31, V31 54, V29 92, cylinder-drop 50, hardening 30, i18n 256 PASSED / 0 FAILED / 2 SKIP — **giữ nguyên số cũ** |

**Cách trích dẫn tổng PASS (theo Phiên 02 §0, đã chốt — không cộng dồn kiểu cũ):**
"68/68 script exit 0, 0 FAIL" là con số trích được. Tổng 3.049/3.103 kiểu cộng
dồn cũ **không trích được** (19 script dùng định dạng tổng kết khác — Phiên 02
đã đếm lại: 2.891 PASSED định dạng chuẩn + 424 script tự báo tổng + 4 script
không có tổng).

### 4.1 Nội dung 89 check (8 nhóm — tóm tắt)

- **§0** fixture/hằng số (`HAND_ROTATE_SIGN = -1` khóa).
- **§1** patch tách trường + giao hoán (deep-equal, không mutate input,
  instance lạ = no-op).
- **§2** fake-App mô phỏng đúng ngữ nghĩa functional-update batching: 10 tick
  rotate +2° rồi move +1 cm X → **yaw +20° không mất độ nào, vị trí +10 cm X**;
  đảo thứ tự cho cùng kết quả; move-only → yaw bit-identical 0; rotate-only →
  vị trí bit-identical.
- **§3** A4: cầm SLB, xoay 9×3° = 27°, rotate-end + release cùng tick, 30 tick
  rơi 1/60 s → **yaw giữ 27°, `incidentAngleDeg` 72**, parity
  |angle − (45 + yawDeg)| < 0,5°, đáp đúng điểm buông.
- **§4** tắt camera/mất tay giữa lúc xoay (yaw 10° giữ, đáp y=0); xóa instance
  giữa vòng rơi → kết thúc lặng lẽ, không throw, không effect thêm; **hai drop
  đồng thời** — cả hai đều đáp, không lơ lửng.
- **§5** kẹp SLB/PRM: yaw KHÔNG kẹp (SLB +60° → yaw 60°, góc kẹp 85°; PRM
  −30° → yaw −30°, góc kẹp 20°); guard WF-07 s2 đọc `incidentAngleDeg` mới
  (pass s2e tại 45°, fail s2d tại 72°); commit góc giữ nguyên instanceState
  khác (không reconcile).
- **§6** bàn phím trong lúc xoay: vị trí +1 cm, yaw bit-identical; tĩnh:
  `handleKeyMove` gọi `commitHandPosition`, không gọi
  `handleUpdateInstanceTransform`, vẫn kẹp `clampToBench`.
- **§7** khóa tĩnh: đường tay không gọi `handleUpdateInstanceTransform`; 3
  wrapper reconcile đúng 2 lần (chỉ đếm lời gọi, không đếm tên trong deps);
  `commitHandIncidentAngle` không reconcile; `tickHandDrop` không tham chiếu
  `rotationRad`; `handSession.ts` không có `requestAnimationFrame`/`setScene(`/
  `window.`/`document.`/`localStorage.` (bỏ dòng comment khi kiểm);
  `createHandDropSession` không đọc `rotationRad`; `stepHandDrop` lookup
  instance tươi từ `ctx.instances` mỗi tick; panel giữ thứ tự rotate-trước-move,
  không thêm loại HandEvent mới.
- **§8** hồi quy 10 suite (số ở bảng checkpoint).

**3 check trong script V32 từng FAIL ở lần chạy đầu — đều là lỗi test, không
phải lỗi code** (đã sửa trong script, hành vi không đổi):
`reconcile` đếm cả tên trong deps (4) thay vì chỉ lời gọi (2); `setScene`
kiểm `includes('setScene')` bắt cả comment (đổi thành `setScene(`); `window.`
kiểm cả comment đầu file nhắc tên API (bỏ dòng `//` khi kiểm).

## 5. KT-02 — kết quả kiểm chứng đọc code cùng V32 (thiết kế §4.1, không sửa)

Đã đọc lại code thật **sau** refactor V32 — KT-02 còn nguyên, không tệ hơn,
không sửa:

- Toàn App.tsx vẫn **0 lần `cancelAnimationFrame`** (grep xác nhận);
  `handDropRafRef` vẫn là một ref đơn, ghi đè mỗi lần schedule vòng rơi mới;
  vỏ rAF mới thêm chốt `handDropLoopActiveRef` (chỉ chặn schedule 2 vòng lặp
  — không phải cancel, không hủy vòng đang chạy).
- `stepHandDrop` nhận instances tươi qua mirror ref nên **instance đã xóa →
  kết thúc lặng lẽ, không ghi** (khóa bằng test §4: xóa instance giữa vòng rơi
  → không còn effect, không throw) — đây là hệ quả của tính thuần, không phải
  sửa KT-02.
- Cửa sổ cầm lại 300 ms (`HAND_REGRAB_WINDOW_MS = 300`, handMath.ts:301) vẫn
  chồng thời gian rơi từ 0,35 m (~270 ms) — phần cầm lại/xóa vật trong lúc
  rơi chưa sửa, không thêm `cancelAnimationFrame`.
- V31 đã làm rộng diện ảnh hưởng vẫn đúng: vòng rơi "ma" có thể dock vật lên
  lưới trong lúc người dùng đang cầm vật — V32 không thu hẹp cũng không mở
  rộng thêm.
- **Ranh giới:** KT-02 là vòng riêng (backlog Phiên 02 #10). V32 không được
  tính là đã sửa KT-02.

## 6. Checklist doc §5.4 (cơ chế mới từ Phiên 02 §3)

1. **Cập nhật dòng trạng thái trong `HAND_ROADMAP_IRONMAN.md`:** khối trạng
   thái đầu file (GĐ1–GĐ5 + Vòng 29–32 đã xong ở local, battery 68/68,
   chunk 997.064 B); §5 GĐ5 (phase sau → đã thiết kế + triển khai Vòng
   29/30a/30b; KT-01/A4 đóng ở Vòng 32); hàng R10 (đã nối ở Vòng 29); hàng G8
   (GĐ5 đã làm); §8 checkpoint (chunk 973.245 B → 997.064 B). Xem diff của
   file đó.
2. **Doc triển khai này** (§5.3) — doc vòng làm là ảnh chụp thời điểm; không
   cập nhật ngược doc vòng cũ trừ dòng trạng thái chạm trực tiếp (xem lưu ý đầu
   doc).
3. **Số liệu đính chính theo Phiên 02** (ghi rõ ở §4): cách trích dẫn tổng
   PASS — chỉ trích "68/68 script exit 0, 0 FAIL", không cộng dồn kiểu cũ
   (3.049/3.103 không trích được). Tuyên bố về tay đã thay đổi sau V32: **xoay
   + di chuyển cùng lúc không còn giật/lệch yaw** (KT-01 đã đóng ở tầng logic);
   **buông trong lúc xoay giữ đúng góc cuối** (A4 đã đóng ở tầng logic) — cả
   hai vẫn cần kiểm bằng tay thật sau merge (§7) trước khi tuyên bố cảm giác.
   Giới hạn bằng chứng (bổ sung ở Vòng 33 — quyết định Phiên 03 §1.3.5):
   harness V32 không kiểm được thứ tự batching thật của React, và sync effect
   viewport chỉ khóa bằng check tĩnh — không có test nào assert Object3D kết
   thúc ở đúng yaw. Nên "không còn giật/lệch yaw" chỉ đúng ở tầng logic
   (reducer + harness), chưa phải bằng chứng cảm giác. (Biên bản Phiên 03 ghi
   "doc V32 §6.3" — doc này không có §6.3; tuyên bố nằm ở §6 mục 3, sửa tại
   đây.)

## 7. Chỉ kiểm được bằng tay thật + camera thật sau merge

- Cảm giác vặn 2 tay: yaw còn giật/lệch không (đặc biệt khi **vừa xoay vừa di
  chuyển tay** — đúng trường hợp lỗi cũ); góc cuối sau khi buông có khớp góc
  tay dừng không.
- Dấu chiều xoay (`HAND_ROTATE_SIGN = -1`): vặn theo chiều kim đồng hồ thì
  vật xoay cùng chiều hay ngược (chỉ đổi 1 hằng số + cập nhật test §8b của
  Vòng 30b nếu ngược).
- SLB xoay + guard WF-07 trên UI thật: xoay tới 45° ± 2° bằng tay rồi xem
  guard pass và tia khúc xạ hiển thị đúng.
- Xoay vật đang cầm 2 tay (tay 1 cầm, tay 2 chụm xoay) — vị trí vật có theo
  tay 1 trong lúc xoay không.
- Chuyển zoom ↔ xoay: 2 tay xòe (zoom) rồi chụm lại (xoay) — đích xoay có đúng
  vật đang nhìn không.
- KT-02 (vòng riêng): cầm lại vật trong lúc nó đang rơi / xóa vật trong lúc
  rơi — vòng rơi "ma" có còn dock nhầm không (V32 không sửa phần này).
