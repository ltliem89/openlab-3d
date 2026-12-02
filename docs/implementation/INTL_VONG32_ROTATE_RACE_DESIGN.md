# Vòng 32 — Thiết kế sửa race xoay/cầm: `rotationRad` stale ghi đè yaw (KT-01 + A4 gộp)

- **Ngày:** 2026-11-27.
- **Trạng thái:** Design-only, CHỜ parent duyệt rồi mới giao code. Không sửa code/script trong vòng thiết kế này.
- **Quyết định:** Hội đồng AI Phiên 02, biên bản `docs/implementation/hoi-dong/PHIEN_02/05-dieu-hanh-quyet-dinh.md` §3 — Vòng 32 = KT-01 (+ A4 gộp, không còn vòng riêng cho A4). Điều kiện tiên quyết: **thiết kế refactor + harness trước khi code** (Phương án 1 của Kỹ thuật Phiên 02 §6b). Tài liệu này là thiết kế đó.
- **Trạng thái hệ thống lúc thiết kế:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–31 + Iron Man GĐ1–GĐ5. tsc 0, build 0; chunk chính 992.114 B (trần 1.048.576 B, dư 56.462 B). Battery: **67/67 script verify exit 0, 0 FAIL, 3 SKIP**; 2.891 PASSED theo định dạng tổng kết chuẩn (47 script) + 424 (16 script còn lại tự báo tổng) + 4 script không có tổng số check (cách trích dẫn đã chốt Phiên 02 §0 — **không dùng 3.049 / 3.103** nữa).
- **Tài liệu đầu vào đã đọc:** biên bản Phiên 02 `05-dieu-hanh-quyet-dinh.md` (§3, §4), báo cáo Kỹ thuật Phiên 02 `03-ky-thuat.md` (KT-01, KT-02, KT-06), doc Vòng 31 `INTL_VONG31_HAND_GAUZE_DROP.md` (mẫu hàm thuần), và code thật các file dưới đây (mọi file:dòng trong doc này đều đã đọc trực tiếp, không đoán).

## 0. Tóm tắt (đọc 1 phút là đủ để duyệt)

**Bệnh:** trong một phiên xoay tay, yaw logic bị giật/lệch — vật xoay trên màn hình (tầng trực quan đuổi đúng đích) nhưng yaw logic (guard đọc) đứng yên hoặc nhảy về giá trị cũ theo chu kỳ ~100 ms; buông vật trong lúc xoay thì góc cuối bị mất (residual ≤ ~9°/cửa sổ 100 ms, nhưng lệch có hệ thống chứ không chỉ lúc buông).

**Gốc (3 cơ chế, cùng một gốc rễ — xem §1):** `handleHandEvent` (App.tsx:2533) là một closure đọc snapshot `scene.instances`; trong cùng một khung hình panel phát `rotate` rồi `move`, cả hai gọi cùng closure đó. Cả hai nhánh đều commit **toàn bộ transform** (vị trí + yaw) qua `handleUpdateInstanceTransform` (App.tsx:2498) — nhánh `rotate` commit yaw mới, nhánh `move` ngay sau đó commit lại yaw cũ từ snapshot, ghi đè yaw mới. `dropStep` (App.tsx:2847) làm điều tương tự suốt vòng rơi: nó khóa `inst` từ lúc bắt đầu rơi và ghi `inst.transform.rotationRad` (yaw trước lúc buông) mỗi khung rAF. Sync effect viewport (LabViewport3D.tsx:10418, deps `[instances, …]`) đặt `group.rotation.y = inst.transform.rotationRad[1]` (:10530) mỗi lần commit nên tầng trực quan cũng bị kéo về yaw cũ, trong khi vòng damp λ=36 (:6436) đuổi đích đúng — giật qua lại.

**Thuốc (Phương án 1 — xem §2):** tách logic `handleHandEvent` thành module thuần mới `src/hand-tracking/handSession.ts` (reducer + hàm patch tách trường), và tách API commit thành **commit tách trường**: commit vị trí KHÔNG BAO GIỜ chạm yaw, commit yaw KHÔNG BAO GIỜ chạm vị trí — cả hai đọc trường còn lại từ `prev` của functional `setScene` (nguồn sự thật duy nhất), không đọc từ snapshot closure. Sau sửa, hai commit **giao hoán** (thứ tự rotate→move hay move→rotate cho cùng kết quả cuối) nên race biến mất theo cấu trúc, không còn phụ thuộc thứ tự phát sự kiện hay nhịp throttle. Vòng rơi trở thành **position-only** (rơi không xoay vật — đúng vật lý của sim này) nên A4 biến mất theo cấu trúc. Harness tsx mới kiểm reducer + hàm patch (không cần vitest/jest/jsdom — xem §3).

**Không đổi trong V32:** luật xoay (vùng chết 1°/khung, kẹp ±3°/khung, damp λ=36), `HAND_ROTATE_SIGN = -1`, guard WF-07, solver/GUM/trọng lực, luật đáp 5 tầng, kéo rời, panel (không thêm loại HandEvent), viewport (không đổi listener/sync effect).

---

## 1. Nguyên nhân gốc (đọc code thật)

### 1.1 Cơ chế 1 — `rotate` → `move` trong cùng tick: hai writer full-replace, writer sau thắng cả hai trường (KT-01)

**Chuỗi sự kiện trong một khung hình** (đã đọc cả hai đầu):

1. Panel `HandCameraPanel.tsx` — trong callback `onFrame`, khối xoay chạy TRƯỚC máy trạng thái ý định: `:680–708` phát `rotate` (khi `ru.state === 'rotating'` và `deltaYawDeg !== 0`, `:696`) rồi `rotate-end` (khi vừa hết xoay, `:706`); cuối khung mới phát `move` (`:813`, `emitHandEvent({ type: 'move', point: movePoint })` — mỗi khung có điểm tay, không throttle ở panel).
2. Cả hai đều qua `emitHandEvent = (e) => onHandEventRef.current(e)` (`:269`). `onHandEventRef` được cập nhật trong `useEffect` không deps (`:206–209`) nên luôn giữ closure mới nhất **sau mỗi lần render** — nhưng trong cùng một JS task (một khung panel) không có render React nào xảy ra giữa `rotate` và `move`, nên **cả hai gọi cùng một instance của `handleHandEvent` với cùng snapshot `scene.instances`**.
3. `handleHandEvent` là `useCallback` với deps gồm `scene.instances` (App.tsx:3237). Nhánh `rotate` (`:3147–3223`): tích lũy `rot.accumYawRad += deltaYawRad` (`:3202`), commit thưa 100 ms (`:3219–3223`) qua `commitHandRotation(rot)` (`:2959`), trong đó `handleUpdateInstanceTransform(rot.instanceId, inst.transform.positionM, [inst.transform.rotationRad[0], nextYaw, inst.transform.rotationRad[2]])` (`:2965–2970`) — **ghi toàn bộ transform**: vị trí lấy từ snapshot + yaw mới.
4. Nhánh `move` (`:3044–3090`): commit thưa 100 ms (`:3069–3072`, `grab.lastCommitMs`), rồi `handleUpdateInstanceTransform(grab.instanceId, [handX, clampedY, handZ], inst.transform.rotationRad)` (`:3086–3089`) — **ghi toàn bộ transform**: vị trí mới + **yaw lấy từ snapshot** (`inst` là `scene.instances.find(...)` trong cùng closure, `:3055`).
5. `handleUpdateInstanceTransform` (`:2498–2528`) dùng functional `setScene((prev) => …)` và **thay toàn bộ `transform`** (`positionM`, `rotationRad`, `displayScale`). Hai `setScene` trong cùng task được React áp dụng **theo thứ tự gọi**: update của `rotate` viết yaw mới (vị trí cũ), update của `move` viết lên trên nó vị trí mới + **yaw cũ**. Kết quả cuối mỗi tick: vị trí mới, yaw cũ. **Commit yaw của `rotate` bị xóa hoàn toàn.**

**Vì sao yaw logic không chỉ "mất một ít" mà "đứng yên/giật":** hai throttle đều 100 ms nhưng lệch pha nhau. Tick nào `move` và `rotate` cùng commit trong một khung → yaw quay về giá trị snapshot (mất toàn bộ Δyaw của tick đó). Tick nào `move` bị throttle chặn (`:3070` return sớm) → commit của `rotate` sống sót, React render lại, closure mới có snapshot yaw mới — tick `move` tiếp theo (từ closure mới) lại viết đúng yaw mới đó. Yaw logic vì vậy tiến theo bậc thang thất thường, tụt lại so với yaw trực quan (xem 1.3), và góc cuối sau `rotate-end` chỉ đúng khi tick cuối rơi vào trường hợp may mắn. Đây là **lỗi có hệ thống trong toàn bộ phiên xoay**, không phải lỗi biên lúc buông — đúng như Tổng quan Phiên 02 đã nâng A4 lên nghiêm trọng khi đọc gộp với KT-01.

**Điểm mấu chốt để thiết kế:** lỗi không nằm ở throttle 100 ms, không nằm ở `HAND_ROTATE_SIGN`, không nằm ở tracker (xem 1.5) — mà nằm ở **API commit full-replace + hai writer độc lập đọc cùng snapshot**. Sửa throttle hay đổi thứ tự phát sự kiện chỉ đổi pha của race, không diệt được race.

### 1.2 Cơ chế 2 — `dropStep` khóa `inst` từ lúc bắt đầu rơi, ghi yaw cũ suốt vòng rơi (A4)

- `startHandDrop` (App.tsx:2702) khóa `const inst = scene.instances.find((i) => i.instanceId === instanceId)` (`:2707`) **ngay lúc bắt đầu rơi**, từ snapshot của closure lúc đó.
- `dropStep` (`:2847–2951`) mỗi khung rAF gọi `handleUpdateInstanceTransform(instanceId, [dropX, y, dropZ], inst.transform.rotationRad)` (`:2908`) — `inst.transform.rotationRad` là yaw **tại thời điểm bắt đầu rơi**, đóng băng suốt vòng rơi (~270 ms từ độ cao 0,35 m, `t = √(2h/g) ≈ 0,267 s` với g = 9,80665).
- Thứ tự lúc buông trong khi xoay: panel phát `rotate-end` TRƯỚC `release` trong cùng tick (khối xoay `:703–706` chạy trước máy trạng thái + `deliver` phát `release`, `:753–760`). `rotate-end` gọi `commitHandRotation(rot)` (`:3234`) → `setScene` **bất đồng bộ** — snapshot `scene` trong closure của `startHandDrop` vẫn là snapshot **trước** commit `rotate-end`. Vì vậy `inst` bị khóa mang yaw trước góc cuối, và `dropStep` ghi đè commit góc cuối **mỗi khung trong suốt vòng rơi**. Góc cuối mất — đúng residual ≤ ~9° mà Phiên 01 đo (Δyaw tích lũy trong cửa sổ throttle 100 ms cuối, tối đa ~3°/khung × ~3 khung).
- Cùng cơ chế cho cả 3 đường thả (`release`, `place`, `tracking-lost` — cả ba đều qua `startHandDrop`, `:3110/3132`), cho mất tay giữa lúc xoay (panel `:488–499`: hết grace 300 ms mới phát `rotate-end`, rồi máy trạng thái phát `tracking-lost` — cùng tick, cùng snapshot cũ), và cho cleanup unmount (panel `:950–953`: phát `rotate-end` trước `tracking-lost` trong cùng hàm cleanup).
- Phụ: `clampToBench` trong `dropStep` (`:2901–2904`) cũng dùng `inst.transform.rotationRad[1]` cũ để kẹp theo mép bbox — sai số nhỏ (bbox xoay sai vài mm khi yaw lệch ~9°), sẽ hết khi `dropStep` không còn đọc `inst` đã khóa (xem §2.5).

### 1.3 Cơ chế 3 — sync effect viewport kéo yaw trực quan về cũ, damp λ=36 đuổi đích đúng: giật qua lại

- Viewport neo đích xoay trực quan đúng cách: listener `openlab:hand-rotate-target` (`LabViewport3D.tsx:10301–10314`) neo `targetYawRad = obj.rotation.y` lúc bắt đầu; listener `openlab:hand-rotate` (`:10321–10330`) cộng dồn mọi `deltaYawRad` vào đích. Đích trực quan vì vậy tích lũy **toàn bộ** Δyaw, không mất gì.
- Vòng damp trong render loop (`:6436–6460`) đuổi `rotObj.rotation.y` về đích với λ=36 mỗi khung — đúng.
- Nhưng sync effect "Sync Scene Instances" (`:10418`, deps `:11415–11421` gồm `instances, assetsMap, circuitWires, viewMode, …`) chạy **mỗi lần `instances` đổi** — tức mỗi lần logic commit — và đặt `group.rotation.y = inst.transform.rotationRad[1]` (`:10530`) khi không rót/châm. Mỗi commit `move` (yaw cũ) vì vậy **snap yaw trực quan về giá trị cũ**, rồi vòng damp lại kéo về đích đúng. Kết quả nhìn thấy: yaw trực quan giật qua lại với chu kỳ ~100 ms trong suốt phiên xoay; sau khi dừng, nó lắng về yaw logic (cũ, sai) thay vì đích trực quan (đúng).
- Lưu ý: sync effect này là đúng và cần thiết cho mọi đường khác (chuột, bàn phím, dock, reconcile) — **V32 không sửa viewport**. Sau khi yaw logic đúng (cơ chế 1+2 được sửa), sync effect tự động đặt đúng giá trị và damp loop hết việc phải "đuổi" — giật biến mất mà không cần chạm viewport.

### 1.4 Vì sao đường chuột KHÔNG bị (đối chứng quan trọng nhất)

- Chuột xoay (`rotate-y`): pointermove tính `nextYaw = tcDrag.startYawRad + dxPx * 0.015` (`LabViewport3D.tsx:8263–8273`) từ **một drag-state duy nhất** (`tcDrag.startYawRad` lấy từ `rotation.y` trực tiếp của Object3D lúc bắt đầu kéo), ghi thẳng `tcObj.rotation.y = nextYaw` (chỉ trực quan, không commit logic trong lúc kéo); lúc pointerup mới commit **một lần duy nhất**, đọc vị trí VÀ yaw **từ cùng một Object3D sống** (`:9231–9246`, `onUpdateTransformRef.current(finishedInstId, [tcObj.position…], [tcObj.rotation…])`). Một nguồn, một commit, không có writer thứ hai.
- Chuột di chuyển và chuột xoay là **hai mode loại trừ nhau** của cùng một `tcDrag.mode` (`'elevate-y' | 'tilt-pour' | 'rotate-y' | null`, `:2523`) — không bao giờ có hai nhánh cùng commit trong một tick như tay.
- Chuột di chuyển vị trí cũng commit từ Object3D sống (các `onUpdateTransformRef.current` tại `:6508/:7488/:7663/:9204/:9701`), không từ snapshot closure.
- Kết luận: **chuột miễn nhiễm vì mọi commit của nó đều đọc từ một nguồn sống duy nhất tại thời điểm commit; tay bị vì mọi commit của nó đều đọc từ snapshot closure đã cũ.** Thiết kế sửa phải đưa tay về cùng tính chất đó — nhưng không thể "đọc Object3D sống" từ App (App không sở hữu Object3D), nên cách tương đương trong App là **functional `setScene` đọc `prev` + commit tách trường** (xem §2).

### 1.5 Vì sao bàn phím cũng có nguy cơ (nhỏ, gộp vào V32)

- Di chuyển bằng phím (App.tsx:3299–3338, WCAG Vòng 6): `handleUpdateInstanceTransform(selectedInstanceId, [nx, ny, nz], inst.transform.rotationRad)` (`:3334`) — full-replace với yaw từ snapshot, cùng mẫu lỗi. Bình thường vô hại (không có phiên xoay tay đang chạy khi bấm phím), nhưng nếu người dùng vừa xoay tay vừa bấm phím mũi tên thì commit phím sẽ ghi đè yaw mới đúng như cơ chế 1. V32 gộp luôn: phím dùng API commit vị trí mới (cùng API, cùng test khóa — xem §2.6, §5 §6).

### 1.6 Những gì KHÔNG phải nguyên nhân (đã kiểm, đừng sửa nhầm)

| Nghi phạm | Kết luận sau khi đọc code thật |
|---|---|
| `HAND_ROTATE_SIGN = -1` (handMath.ts:1449) | Chỉ quyết định **dấu** chiều xoay (Δyaw = +Δψ). Không liên quan đến mất yaw. **Không đổi** — vẫn là ước lượng chờ kiểm tay thật. |
| `TwoHandRotateTracker` (handMath.ts:1597–1679) | Tích lũy đúng: `yawAccumDeg` cộng mọi Δψ qua vùng chết 1° + kẹp ±3° (`:1640–1650`); cửa sổ kết thúc 100 ms (buông chủ động) / 300 ms (mất dấu) trả delta 0, góc giữ nguyên (`:1652–1675`). Panel gửi đúng delta App tích lũy. Tracker không mất góc nào. **Không đổi.** |
| Throttle 100 ms (`move` :3069, `rotate` :3219) | Chỉ là **nhịp** lộ lỗi (chu kỳ dao động ~100 ms), không phải gốc. Bỏ throttle cũng không sửa được race (hai commit cùng tick vẫn ghi đè nhau). **Không đổi.** |
| `onHandEventRef` (HandCameraPanel.tsx:202–209) | Đúng: `useEffect` không deps cập nhật ref sau **mọi** render nên panel luôn gọi closure mới nhất. Vấn đề không phải "panel giữ closure cũ" mà "trong cùng một task không có render nào" — hai sự kiện chia sẻ đúng một closure. **Không đổi panel.** |
| `decideRotateTarget` + reconcile con (R3) | Đích xoay đúng; reconcile `inside-vessel` lấy yaw cha (`App.tsx:2074–2103`, `rotationRad: [0, vRotY, 0]`), `balance-pan` xoay slot theo `rotY` (`:1997–2031`) — đúng. Lỗi A3 (xoay vật con đang cầm là no-op) là **nguyên nhân khác** (nhánh `held` của `decideRotateTarget` không kiểm `attachedToInstanceId`, handMath.ts:1516–1526) — **không sửa trong V32**, vòng riêng (§2 #9 backlog). |
| `HAND_ROTATE_CONFIRM_MS` / cửa sổ kết thúc tracker | Góc trong cửa sổ xác nhận bị bỏ là hành vi đã ghi rõ (Vòng 30b §8d) — tránh xoay nhảy vì cử chỉ chuẩn bị. **Không đổi.** |

---

## 2. Phương án đã chọn — Phương án 1: tách `handleHandEvent` thành module thuần + commit tách trường

### 2.1 Bất biến thiết kế (invariant) — câu duy nhất mà mọi quyết định dưới đây phục vụ

> **Mỗi commit logic chỉ viết đúng một trường (vị trí HOẶC yaw HOẶC góc tới), và đọc trường còn lại từ `prev` của functional `setScene` (nguồn sự thật duy nhất lúc commit) — không bao giờ đọc transform từ snapshot closure. Hai commit tách trường giao hoán với nhau, nên thứ tự phát sự kiện và nhịp throttle không còn ảnh hưởng kết quả cuối.**

Hệ quả trực tiếp: `move` không thể ghi đè yaw (nó không viết yaw); `rotate` không thể ghi đè vị trí (nó không viết vị trí); `dropStep` không viết yaw (rơi không xoay vật); `rotate-end` + `release` cùng tick cho cùng kết quả cuối bất kể thứ tự áp dụng.

### 2.2 Module thuần mới: `src/hand-tracking/handSession.ts`

Một module thuần duy nhất, import được trực tiếp bằng `tsx` (không import React, không import App, không chạm `window`/`document`/`localStorage`). Nó chứa 3 nhóm:

**a) Trạng thái phiên — dữ liệu thuần, thay 3 ref của App:**

```ts
export interface HandSessionGrab { // = nội dung handGrabRef.current hôm nay (App.tsx:331-363)
  instanceId: string; lastCommitMs: number;
  grabAnchor: { handPoint: BenchPoint; objectPos: [number, number, number] } | null;
  lastMoveMs: number;
  attachedAtGrab: { parentInstanceId: string; slot: string } | null;
  pullState: PullState; pullAnchor: BenchPoint | null;
  grabStartedMs: number; maxPullDistanceM: number;
}
export interface HandSessionRotate { // = nội dung handRotateRef.current hôm nay (App.tsx:364-376)
  instanceId: string; startYawRad: number; accumYawRad: number;
  startAngleDeg: number | null; angleMinDeg: number; angleMaxDeg: number;
  lastCommitMs: number;
}
export interface HandSessionDrop { // = toàn bộ biến cục bộ của startHandDrop/dropStep hôm nay (App.tsx:2702-2951)
  instanceId: string;
  y: number; vy: number; vx: number; vz: number; curX: number; curZ: number; lastT: number;
  dockY: number;
  handVerdict: HandDropVerdictEventDetail | null; handRedock: HandRedockVerdict | null;
  handGauze: { pos: [number, number, number]; targetInstanceId: string } | null;
  handFreeLanding: [number, number] | null;
  releaseHeightM: number;
}
export interface HandSessionState {
  grab: HandSessionGrab | null;
  rotate: HandSessionRotate | null;
  drop: HandSessionDrop | null;
  lastReleased: { instanceId: string; atMs: number } | null; // = handLastReleasedRef hôm nay
}
export function createHandSessionState(): HandSessionState; // tất cả null
```

App giữ **một ref duy nhất** `handSessionRef = useRef<HandSessionState>(createHandSessionState())` thay cho `handGrabRef` + `handRotateRef` + `handLastReleasedRef` (xóa 3 ref cũ; `handDropRafRef` giữ lại — nó chỉ giữ id rAF, không giữ trạng thái quyết định). Panel không đổi (nó không biết App giữ state kiểu gì).

**b) Hàm patch tách trường — đơn vị nhỏ nhất mà harness khóa:**

```ts
export function applyPositionPatch(instances: SceneInstance[], instanceId: string, positionM: [number, number, number]): SceneInstance[];
// Trả về mảng MỚI; chỉ đổi transform.positionM của đúng 1 instance, giữ nguyên rotationRad + displayScale + instanceState + mọi instance khác.
export function applyRotationPatch(instances: SceneInstance[], instanceId: string, yawRad: number): SceneInstance[];
// Chỉ đổi transform.rotationRad[1] (giữ [0] và [2] nguyên), giữ nguyên positionM + displayScale + instanceState.
export function applyIncidentAnglePatch(instances: SceneInstance[], instanceId: string, angleDeg: number): SceneInstance[];
// Chỉ đổi instanceState.incidentAngleDeg, giữ nguyên transform + mọi trường instanceState khác.
```

Tính chất bắt buộc (harness §1 khóa bằng test): `applyPositionPatch` rồi `applyRotationPatch` cho **cùng kết quả cuối** với thứ tự ngược lại (giao hoán); mỗi hàm không bao giờ đọc hay viết trường còn lại.

**c) Reducer — toàn bộ quyết định của `handleHandEvent` + `dropStep`, không có side effect:**

```ts
export interface HandSessionContext {
  instances: SceneInstance[];            // App đưa vào tường minh mỗi lần gọi (xem 2.4 về nguồn tươi)
  workflowAssetIds: ReadonlySet<string>; // = requiredExperimentAssetIdsSet
  getAsset: (assetId: string) => { boundingBoxM?: …; archetype?: string } | undefined; // bọc assetsMap, để module không import catalog
  gravityMps2: number;                   // = getLiveGravityMps2() lúc gọi
  nowMs: number;                         // = performance.now() lúc gọi
  resolveArchetype: (inst: SceneInstance) => string | undefined;
  resolveFootprint?: ResolveFootprint;   // = resolveCatalogFootprint (đã có ở App)
  // Verdict đã hỏi xong ở App (xem 2.3): reducer KHÔNG tự hỏi verdict.
  dropVerdicts?: { cylinder: HandDropVerdictEventDetail | null; redock: HandRedockVerdict | null };
}
export type HandSessionEffect =
  | { kind: 'commit-position'; instanceId: string; positionM: [number, number, number] }
  | { kind: 'commit-rotation'; instanceId: string; yawRad: number }
  | { kind: 'commit-incident-angle'; instanceId: string; angleDeg: number }
  | { kind: 'select-instance'; instanceId: string }
  | { kind: 'dispatch-grab-state'; heldInstanceId: string | null }
  | { kind: 'dispatch-rotate-target'; instanceId: string | null }
  | { kind: 'undock'; instanceId: string; point: BenchPoint }                       // kéo rời tách (Vòng 30a)
  | { kind: 'dock'; instanceId: string; targetInstanceId: string | null; slot: string; positionM: [number, number, number]; releaseHeightM: number }
  | { kind: 'notify'; message: string; level: 'info' | 'success' };
export function applyHandEvent(state: HandSessionState, event: HandEvent, ctx: HandSessionContext): { state: HandSessionState; effects: HandSessionEffect[] };
export function stepHandDrop(state: HandSessionState, dtMs: number, ctx: HandSessionContext): { state: HandSessionState; effects: HandSessionEffect[] };
// stepHandDrop: 1 tick vật lý của vòng rơi (thay dropStep). Chỉ phát commit-position (+ dock khi landed). KHÔNG BAO GIỜ phát commit-rotation.
export function findNearestHandTarget(instances: SceneInstance[], x: number, z: number, heightM: number, workflowAssetIds: ReadonlySet<string>, lastReleased: { instanceId: string; atMs: number } | null, nowMs: number): SceneInstance | null;
// = hàm nearest() hôm nay (App.tsx:2539-2572) tách ra nguyên văn: bán kính 20 cm, cao ×0,5, hòa < 1 cm ưu tiên workflow, cầm lại < 300 ms.
```

Reducer bao phủ toàn bộ 8 loại HandEvent (`grab`/`move`/`release`/`place`/`tracking-lost`/`tap`/`rotate`/`rotate-end`) với **cùng luật như code hôm nay**, chỉ khác 3 điểm (đây chính là phần sửa lỗi):

1. `move` → chỉ phát `commit-position` (tính từ `applyGrabDelta` + `clampToBench` như hôm nay; `rotationRadY` đưa vào `clampToBench` lấy từ **yaw phiên xoay nếu đang xoay cùng vật** (`rotate.startYawRad + rotate.accumYawRad`), nếu không lấy từ `inst.transform.rotationRad[1]` trong ctx — không còn đọc yaw từ snapshot để **ghi** nữa).
2. `rotate`/`rotate-end` → chỉ phát `commit-rotation` (yaw = `startYawRad + accumYawRad`) + `commit-incident-angle` khi SLB/PRM và góc đổi (cùng công thức làm tròn 1° + kẹp [min, max] như `commitHandRotation` hôm nay, App.tsx:2971–2990). Không phát `commit-position` — vị trí do `move` lo.
3. `release`/`place`/`tracking-lost` → tạo `drop` session (không rơi ngay trong reducer); `stepHandDrop` mỗi tick chỉ phát `commit-position` (tích phân `stepDrop` + tắt dần quán tính + lái R10 + `clampToBench` như hôm nay — tái dùng đúng code, chỉ đổi **cách ghi**), và khi `landed` phát `dock` theo đúng thứ tự ưu tiên 5 tầng (ống đong > gắn lại > lưới > R10 > cũ — verdict đã có trong session, không hỏi lại).

### 2.3 Ranh giới refactor — cái gì ra khỏi App, cái gì ở lại (chính xác)

| Phần | Đi đâu | Lý do |
|---|---|---|
| `nearest()` (App.tsx:2539–2572) | → `findNearestHandTarget` thuần trong `handSession.ts` | Chỉ đọc `instances` + set workflow + ref cầm lại — tách nguyên văn, truyền tường minh. |
| Quyết định `grab`/`move`/`release`/`place`/`tracking-lost`/`tap`/`rotate`/`rotate-end` (App.tsx:2998–3235) | → `applyHandEvent` (reducer) | Đây là phần chứa race — phải tách thì harness mới gọi được. |
| `evaluatePullTransition` (App.tsx:2611–2700) | → **tách đôi**: phần quyết định trạng thái (`updatePullState`, đã thuần trong handMath.ts) + điều kiện hỏi verdict ở lại App (xem dưới); reducer chỉ phát effect `undock`/`dock`/`notify` khi ngưỡng lật | Dock/notify là side effect — reducer phát effect, App thực thi. Neo `pullAnchor`/`grabAnchor` và luật neo lại > 400 ms là tính toán thuần → vào reducer. |
| `startHandDrop` + `dropStep` (App.tsx:2702–2951) | → `createHandDropSession` (phần tính verdict + điểm đáp, thuần) + `stepHandDrop` (reducer); **vỏ rAF ở lại App** | Vòng lặp rAF cần `requestAnimationFrame` + ref — ở lại App, nhưng mỗi tick gọi reducer với state tươi (xem 2.4). |
| `commitHandRotation` (App.tsx:2959–2992) | → **xóa**; thay bằng `applyRotationPatch` (thuần) + wrapper App `commitHandYaw` (xem 2.4) | Helper cũ chính là nơi trộn vị trí snapshot + yaw mới trong một commit full-replace. |
| `handleUpdateInstanceTransform` (App.tsx:2498) | **Ở lại, không đổi** — chỉ dùng cho đường chuột/bàn phím-cũ/dock (xem 2.6) | Chuột commit một lần từ Object3D sống (1.4) nên full-replace là an toàn ở đó. Đường tay sau refactor **không gọi nó nữa** (khóa tĩnh §5 §7). |
| Hỏi verdict ống đong (`openlab:cylinder-drop-check`) + verdict gắn lại (`openlab:hand-redock-check`) — dispatch window đồng bộ + đọc ref | **Ở lại App**, trước khi gọi reducer cho `release`/`place`/`tracking-lost` | Cần `window` + listener viewport (chunk lazy) — không thể thuần. App hỏi xong, đưa verdict vào `ctx.dropVerdicts` rồi mới gọi reducer tạo drop session. Thứ tự hỏi không đổi (ống đong > gắn lại > lưới — lưới đã thuần qua `resolveHandGauzeDrop`, vào reducer luôn). |
| `handlePhysicalDockInteraction` (dock/undock thật) + `reconcileCumulativeLabMeasurements` | **Ở lại App** | Dock chạy reconcile + engine + log; reconcile cần `assetsMap` và là closure App. App thực thi effect `dock`/`undock` bằng đúng các hàm này. |
| `notify` / toast, `window.dispatchEvent` (`openlab:hand-grab-state`, `openlab:hand-rotate-target`) | **Ở lại App** — reducer chỉ phát effect `notify`/`dispatch-*` | Side effect DOM. |
| `setScene` + `sceneRevision`/`updatedAt` | **Ở lại App** — trong 3 wrapper commit (xem 2.4) | Chỉ App sở hữu state React. |
| Panel `HandCameraPanel.tsx`, viewport `LabViewport3D.tsx` | **Không đổi một dòng** | Không thêm loại HandEvent; listener `openlab:hand-rotate[-target]` giữ nguyên; sync effect giữ nguyên (sau sửa nó tự đặt đúng giá trị). |

### 2.4 App sau refactor — 3 wrapper commit + 1 ref mirror + vỏ rAF (phần code App mới)

```ts
// (a) 3 wrapper commit tách trường — mỗi wrapper là functional setScene đọc trường còn lại từ prev:
const commitHandPosition = (instanceId: string, positionM: [number, number, number]) =>
  setScene((prev) => ({ ...prev, sceneRevision: prev.sceneRevision + 1, updatedAt: new Date().toISOString(),
    instances: reconcileCumulativeLabMeasurements(applyPositionPatch(prev.instances, instanceId, positionM)) }));
const commitHandYaw = (instanceId: string, yawRad: number) =>
  setScene((prev) => ({ ...prev, sceneRevision: prev.sceneRevision + 1, updatedAt: new Date().toISOString(),
    instances: reconcileCumulativeLabMeasurements(applyRotationPatch(prev.instances, instanceId, yawRad)) }));
const commitHandIncidentAngle = (instanceId: string, angleDeg: number) =>
  setScene((prev) => ({ ...prev, sceneRevision: prev.sceneRevision + 1,
    instances: applyIncidentAnglePatch(prev.instances, instanceId, angleDeg) }));
// Lưu ý: reconcile vẫn chạy trong wrapper vị trí/yaw (như handleUpdateInstanceTransform hôm nay) để vật con
// đồng bộ theo cha (R3); wrapper góc tới giữ nguyên hành vi commitHandRotation hôm nay (không reconcile —
// nó chỉ đổi instanceState, như code :2976-2989 hôm nay).
// (b) Áp effect: applyHandSessionEffects(effects) — switch theo kind, gọi 3 wrapper / dock / notify / dispatch.
// (c) handleHandEvent mới — chỉ còn vỏ mỏng:
const handleHandEvent = useCallback((e: HandEvent) => {
  // Hỏi verdict TRƯỚC khi gọi reducer, chỉ cho release/place/tracking-lost (đúng thứ tự hôm nay):
  // cylinder verdict (nếu specimen có referenceMass) → redock verdict (nếu !cylinder) → đưa vào ctx.
  const { state, effects } = applyHandEvent(handSessionRef.current, e, buildCtx());
  handSessionRef.current = state;
  applyHandSessionEffects(effects);
  // Nếu state.drop vừa được tạo (release/place/tracking-lost) thì chạy vỏ rAF (xem (e)).
}, [/* deps giảm: không còn scene.instances — xem 2.5 */]);
// (d) Mirror ref — ref MỚI DUY NHẤT, chỉ mirror, không bao giờ ghi từ nơi khác:
const sceneInstancesRef = useRef(scene.instances);
useEffect(() => { sceneInstancesRef.current = scene.instances; });
// buildCtx() lấy instances từ sceneInstancesRef.current (tươi nhất sau mọi render) thay vì snapshot closure.
// (e) Vỏ rAF cho vòng rơi — thay dropStep closure:
const tickHandDrop = () => {
  const s = handSessionRef.current;
  if (!s.drop) return;
  const { state, effects } = stepHandDrop(s, performance.now() - s.drop.lastT, buildCtx());
  handSessionRef.current = state;
  applyHandSessionEffects(effects);
  if (state.drop) handDropRafRef.current = requestAnimationFrame(tickHandDrop);
};
// stepHandDrop đọc instance từ ctx.instances (mirror ref — tươi mỗi tick); instance biến mất → trả drop: null,
// không effect (kết thúc lặng lẽ, không ghi gì thêm). Xem §6 về ranh giới KT-02.
```

### 2.5 Vì sao đọc snapshot vẫn được phép sau refactor (điểm tinh tế cần ghi rõ để vòng code không sửa thừa)

Sau refactor, `handleHandEvent` vẫn là closure đọc snapshot — nhưng **chỉ đọc để quyết định, không đọc để ghi trường còn lại**. Điều này an toàn vì:

- Mọi **ghi** đều tách trường + đọc trường còn lại từ `prev` (functional update) — snapshot cũ không còn lọt vào bất kỳ commit nào.
- `startYawRad` đọc lúc bắt đầu phiên xoay: sau refactor không còn writer nào khác viết yaw ngoài reducer (move không viết yaw, drop không viết yaw, phím không viết yaw — xem 2.6), nên snapshot yaw lúc bắt đầu phiên luôn là yaw đã commit mới nhất. An toàn theo cấu trúc, không cần đồng bộ thêm.
- `nearest()` / `decideRotateTarget` đọc vị trí từ snapshot: sai số tối đa một khung render (~16–100 ms) cho việc **chọn vật** — cùng độ trễ như hôm nay, không gây sai guard (guard đọc vị trí logic sau commit, không đọc snapshot chọn vật).
- **Cấm:** bất kỳ code App mới nào trong đường tay đọc `inst.transform.rotationRad` (hay `positionM`) từ snapshot để đưa vào một commit. Khóa bằng check tĩnh §5 §7.

### 2.6 Đường bàn phím — gộp vào V32 (cùng API, cùng test)

`handleKeyMove` (App.tsx:3304–3338) đổi `handleUpdateInstanceTransform(selectedInstanceId, [nx, ny, nz], inst.transform.rotationRad)` (`:3334`) thành `commitHandPosition(selectedInstanceId, [nx, ny, nz])`. Giữ nguyên luật kẹp (`clampToBench` + `ny ∈ [0, 0.35]`) và deps effect. Đường chuột **không đổi** (full-replace từ Object3D sống là an toàn — xem 1.4).

### 2.7 Phương án loại (đã so sánh, ghi rõ vì sao loại)

**P2 — Panel không phát `move` khi đang xoay (loại).** Sửa được cơ chế 1 ở bề mặt (không còn commit `move` trong lúc xoay), nhưng: (a) vật cầm sẽ **đứng yên vị trí trong lúc xoay**, vi phạm thiết kế GĐ5 §2 ("xoay vật cầm trên không, vị trí vẫn theo tay 1"); (b) **không sửa A4** — `dropStep` vẫn khóa `inst` cũ và ghi đè góc cuối suốt vòng rơi; (c) không sửa được sync-jitter hoàn toàn (rotate-end + move sau đó vẫn có thể cùng tick); (d) logic vẫn nằm trong closure App nên **không có harness** — vi phạm điều kiện tiên quyết của quyết định Phiên 02. Loại.

**P3 — Vá tối thiểu: `move` đọc yaw mới nhất từ `handRotateRef` khi đang xoay (loại làm phương án chính; chỉ chấp nhận làm hotfix tạm).** Sửa được cơ chế 1 (`move` viết yaw = `startYawRad + accumYawRad` thay vì snapshot), nhưng: (a) `dropStep` vẫn phải vá riêng (đọc yaw từ ref lúc kết thúc xoay) — vá rời rạc, mỗi writer một cách đọc khác nhau; (b) `rotate` vẫn viết vị trí snapshot cũ, ghi đè vị trí `move` vừa commit khi thứ tự đảo (race đảo chiều, chỉ chưa lộ vì panel luôn phát rotate trước move); (c) logic vẫn trong closure → **không harness được** (KT-06 vẫn mở); (d) phím (`:3334`) vẫn full-replace. P3 là tập con của P1 trừ đi tính kiểm chứng được — mà tính kiểm chứng được chính là lý do V32 tồn tại. Loại.

**P4 — Harness React thật: thêm vitest + jsdom + @testing-library/react, render App, dispatch event, assert scene (Phương án 2 của KT-06 — loại cho V32, giữ làm dự phòng).** Nặng: App mount kéo theo LabViewport3D (~17.800 dòng), MediaPipe dynamic import, localStorage, `window` đầy đủ — cần mock sâu; repo hiện **không có** test runner nào (xem §3.1). Chỉ làm nếu P1 chứng minh không đủ (ví dụ phát hiện race nằm ở tầng React batching chứ không phải tầng quyết định — harness P1 sẽ cho biết). Dự phòng, không làm trong V32.

---

## 3. Harness kiểm định (KT-06)

### 3.1 Kết luận hạ tầng: KHÔNG cần hạ tầng test mới

Đã kiểm chứng lại bằng đọc trực tiếp (khớp Kỹ thuật Phiên 02 §6b):

- `package.json`: **không có** vitest/jest/jsdom/`@testing-library/*` (grep toàn file trả về 0); script `"test"` chỉ chạy 4 script `tsx` nối nhau. Không có test runner, không có DOM giả lập.
- Không script verify nào import được `App.tsx` (grep `from '../src/App` trong `scripts/` = 0) — App là component React ~7.900 dòng, hooks + JSX + import tĩnh module UI/engine, `tsx` Node thuần không dựng được.
- Nhưng **không cần** import App: sau refactor, toàn bộ quyết định nằm trong `src/hand-tracking/handSession.ts` thuần (không React, không window, không DOM) — import trực tiếp bằng `tsx` như mọi script hiện tại (mẫu `verify-vong30-hand-gd5.ts:29–60` import `handMath`/`gauzeSnap`/`ExperimentWorkflows`, `verify-vong31-hand-gauze-drop.ts` import `gauzeSnap`). Harness V32 chạy được bằng hạ tầng hiện tại, không thêm dependency nào.

### 3.2 Kiến trúc harness — script mới `scripts/verify-vong32-rotate-race.ts`

Script gồm 2 tầng:

**Tầng 1 — test trực tiếp hàm thuần** (không cần App): gọi `applyPositionPatch` / `applyRotationPatch` / `applyIncidentAnglePatch` / `applyHandEvent` / `stepHandDrop` với fixture instances tự chế, assert trên mảng trả về + state + effects. Đây là tầng khóa hành vi.

**Tầng 2 — "fake App" tí hon (~40 dòng trong script):** mô phỏng đúng cách App áp effect — giữ một mảng `instances` cục bộ; mỗi effect được áp dụng **tuần tự** bằng đúng hàm patch thuần (mô phỏng React functional-update batching: các `setScene` trong cùng task áp dụng theo thứ tự gọi, mỗi cái đọc `prev` là kết quả của cái trước). Fake App này cho phép mô phỏng **chuỗi sự kiện cùng tick** (`rotate` → `move` → `rotate` → `move` …) và assert trạng thái cuối — chính là thứ mà battery hiện tại không làm được (KT-06).

**Giới hạn trung thực của harness (ghi rõ, không giấu):** harness KHÔNG kiểm được (a) thứ tự batching thật của React (tin vào ngữ nghĩa functional update đã ghi trong tài liệu React — thứ tự áp dụng = thứ tự gọi); (b) thứ tự phát sự kiện thật của panel (khóa bằng check tĩnh: trong `HandCameraPanel.tsx`, khối xoay `:680–708` đứng trước `deliver`/`move` `:731–813`); (c) sync effect viewport (khóa bằng check tĩnh: deps `:11415–11421` chứa `instances` + dòng `:10530` chỉ đọc `rotationRad[1]` — sau sửa, giá trị nó đọc đã đúng nên không cần test hành vi); (d) reconcile thật (nằm trong App, không export — khóa bằng check tĩnh wrapper vẫn gọi `reconcileCumulativeLabMeasurements` + battery hồi quy §5 §8). Harness khóa **tầng quyết định + ngữ nghĩa commit** — đúng nơi bug sống.

### 3.3 Đặc tả script (chi tiết ở §5)

Tên file: `scripts/verify-vong32-rotate-race.ts`. Chạy: `npx tsx scripts/verify-vong32-rotate-race.ts`. Tổng số check dự kiến ~90–110 (tầng 1 + tầng 2 + check tĩnh). In đúng một dòng tổng kết `"N PASSED, M FAILED"` (theo đề xuất chuẩn hóa Phiên 02 §6c — script mới phải theo chuẩn này ngay từ đầu để tổng battery tái lập được).

---

## 4. Phạm vi Vòng 32 (làm / không làm)

### Làm (theo thứ tự — thứ tự này là một phần của thiết kế, vòng code làm đúng thứ tự)

1. **Module thuần `src/hand-tracking/handSession.ts`** (§2.2): state + 3 hàm patch + reducer + `stepHandDrop` + `findNearestHandTarget`. Tái dùng nguyên văn luật hiện tại (nearest, pull, drop verdict, drop physics, dock 5 tầng) — chỉ đổi cách ghi.
2. **3 wrapper commit tách trường trong App** (§2.4a) + `applyHandSessionEffects` + `sceneInstancesRef` (mirror-only).
3. **Vỏ mỏng `handleHandEvent`**: gọi reducer, hỏi verdict trước cho release/place/tracking-lost (đúng thứ tự hôm nay), áp effect, chạy vỏ rAF khi có drop session. Xóa `handGrabRef`/`handRotateRef`/`handLastReleasedRef` (thay bằng `handSessionRef`); xóa `commitHandRotation` cũ; xóa `dropStep` closure (thay bằng `tickHandDrop` + `stepHandDrop`).
4. **Bàn phím** dùng `commitHandPosition` (§2.6).
5. **Harness mới** (§3, §5) + chạy toàn bộ battery hồi quy.
6. **Doc triển khai** `docs/implementation/INTL_VONG32_KT01_ROTATE_YAW.md` (theo tên quyết định Phiên 02 §3) + checklist doc §5.4.

### Không làm

- Không đổi luật xoay (vùng chết 1°/khung, kẹp ±3°/khung, damp λ=36), `HAND_ROTATE_SIGN = -1`, guard WF-07, solver/GUM/trọng lực.
- Không sửa A3 (xoay vật con đang cầm — nguyên nhân khác, vòng riêng, backlog #9).
- **KT-02: chỉ kiểm chứng đọc code cùng V32, không sửa** (quyết định Phiên 02 §3 + §1.3.6). Kết quả kiểm chứng đọc code trong vòng thiết kế này (xem §4.1 dưới) — ghi vào doc V32; sửa ở vòng riêng (backlog #10).
- Không sửa WF-04/WF-05/N-5b/A2 (V33/V34/V35…); không làm vòng doc riêng (chỉ checklist doc §5.4 gắn vào V32).
- Không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.

### 4.1 KT-02 — kết quả kiểm chứng đọc code cùng V32 (không sửa)

Đã đọc code thật trong vòng thiết kế này, xác nhận KT-02 còn nguyên như Kỹ thuật Phiên 02 mô tả:

- Toàn App.tsx vẫn **0 lần `cancelAnimationFrame`** (grep xác nhận); `handDropRafRef` là một ref đơn (`:373`), bị ghi đè ở `:2910` và `:2951` — lần rơi thứ hai làm mất id vòng rơi thứ nhất, vòng rơi thứ nhất không hủy được.
- `dropStep` chỉ kiểm tra `inst` tồn tại lúc bắt đầu (`:2707`), sau đó ghi transform mỗi khung rAF mà không kiểm tra `handGrabRef` hay vật còn tồn tại; nhánh `landed` dock theo 3 đường (ống đong/gắn lại/lưới) mà không kiểm tra lại trạng thái cầm.
- Cửa sổ cầm lại 300 ms (`HAND_REGRAB_WINDOW_MS`, GĐ1 §3.3) vẫn chồng thời gian rơi từ 0,35 m (~270 ms).
- V31 đã làm rộng diện ảnh hưởng (nhánh `landed` 3 đường dock thay vì 2 — vòng rơi "ma" giờ có thể dock vật lên lưới trong lúc người dùng đang cầm vật).
- **Ranh giới với V32:** refactor V32 **không làm KT-02 tệ hơn** (vỏ rAF mới vẫn dùng một id ref như cũ; `stepHandDrop` nhận instances tươi qua mirror ref nên instance đã xóa → kết thúc lặng lẽ, không ghi — đây là hệ quả của tính thuần, không phải sửa KT-02); nhưng **không sửa** phần cầm lại/xóa vật trong lúc rơi và không thêm `cancelAnimationFrame` — đó là vòng riêng (backlog #10). Ghi rõ ranh giới này trong doc triển khai V32 để vòng sau không nhầm V32 đã sửa KT-02.

---

## 5. Đặc tả test

### 5.1 Script mới: `scripts/verify-vong32-rotate-race.ts` (~90–110 checks, 8 nhóm)

| Nhóm | Nội dung assert | Nguồn |
|---|---|---|
| §0 Fixture + hằng số | Fixture 3 instance (BKR trên bàn, SLB trên bàn, THM trong cốc) đúng catalog (assetId/archetype/bbox thật); `HAND_ROTATE_DEADZONE_DEG = 1`, `HAND_ROTATE_MAX_DEG_PER_FRAME = 3`, `HAND_ROTATE_CONFIRM_MS = 100` không đổi | Khóa chống sửa nhầm luật xoay |
| §1 Patch tách trường (tầng 1) | `applyPositionPatch` giữ nguyên `rotationRad` từng phần tử; `applyRotationPatch` giữ nguyên `positionM` + chỉ đổi `[1]` (giữ `[0]`, `[2]`); `applyIncidentAnglePatch` chỉ đổi `incidentAngleDeg`; **giao hoán**: position→rotation và rotation→position cho cùng mảng cuối (deep-equal); patch instance không tồn tại → trả mảng không đổi (không throw) | Bất biến §2.1 |
| §2 Chuỗi rotate→move cùng tick (tầng 2, fake App) | 10 tick, mỗi tick `rotate(+2°)` rồi `move(+1 cm X)`: yaw cuối = yaw đầu + 20° (không mất độ nào), vị trí cuối = vị trí đầu + 10 cm X; thứ tự đảo (`move` rồi `rotate`) cho cùng kết quả cuối; `move` liên tục không xoay → yaw không đổi từng bit; `rotate` liên tục không di chuyển → vị trí không đổi từng bit | KT-01 — test chính của vòng |
| §3 Buông trong lúc xoay — A4 (tầng 2) | Phiên xoay tích lũy 27° rồi `rotate-end` + `release` cùng tick, mô phỏng 30 tick `stepHandDrop` (dt = 1/60 s, g = 9,80665): yaw cuối **sau khi landed** = yaw lúc `rotate-end` (không mất độ nào); SLB: `incidentAngleDeg` cuối = làm tròn(startAngle + ΣΔyaw°) và khớp `rotationRad[1]` (sai số < 0,5° do làm tròn 1°); vật đáp đúng điểm (không lái sai vì yaw) | A4 — test chính thứ hai |
| §4 Tắt camera / mất tay giữa lúc xoay (tầng 2) | `rotate-end` (cleanup) + `tracking-lost` cùng tick → như §3 (giữ góc cuối suốt vòng rơi); `rotate` đang chạy mà tay mất dấu quá grace 300 ms → `rotate-end` phát, góc giữ nguyên, không quay về | Cleanup panel :950–953, mất tay :488–499 |
| §5 SLB/PRM — parity yaw hình vs góc tới + khóa hành vi kẹp | Xoay SLB từ 45° thêm +60°: `rotationRad[1]` tăng đủ 60° (yaw **không kẹp** — hành vi hiện tại), `incidentAngleDeg` kẹp ở 85° (khóa hành vi hiện tại, KHÔNG "sửa" thành kẹp yaw — xem §6); xoay PRM từ 20° thêm −30°: góc kẹp ở 20°; guard WF-07 đọc `incidentAngleDeg` mới (dùng `EXPERIMENT_WORKFLOWS` thật như verify-vong30 §8) | Khóa chống sửa nhầm luật kẹp |
| §6 Bàn phím trong lúc xoay | `commitHandPosition` (mô phỏng `handleKeyMove`) trong lúc phiên xoay đang chạy: vị trí đổi ±1 cm theo phím, yaw không đổi; phím PageUp/Enter đổi Y, yaw không đổi | §2.6 |
| §7 Khóa tĩnh (đọc source) | Nhánh `move`/`rotate`/`dropStep` của App **không còn** gọi `handleUpdateInstanceTransform` (grep trong `handleHandEvent` = 0 lần gọi từ đường tay; hàm vẫn tồn tại cho chuột); `stepHandDrop`/`tickHandDrop` không tham chiếu `inst.transform.rotationRad` đã khóa; 3 wrapper commit vẫn gọi `reconcileCumulativeLabMeasurements`; `HandCameraPanel.tsx` không đổi thứ tự khối xoay → `move` (khối xoay trước `:680`, `move` ở `:813`); không thêm `requestAnimationFrame` mới ngoài vỏ rAF đã có (KT-02 không mở rộng) | Khóa hồi quy cấu trúc |
| §8 Hồi quy | Chạy lại (không sửa) các suite liên quan và assert số cũ còn nguyên: verify-vong30-hand-gd5 **256**, verify-vong26-hand-depth **126**, verify-vong27-hand-two **114**, verify-vong28-hand-perf **66**, verify-hand-tracking **31**, verify-vong31-hand-gauze-drop **54**, verify-vong29-hand-drop-landing **92**, verify-vong16-hand-cylinder-drop **50**, verify-vong16-hand-hardening **30**, verify-i18n **256 PASSED / 2 SKIP** | Hồi quy GĐ1–GĐ5 + V29/30/31 |

### 5.2 Checkpoint vòng (vòng code phải đạt đủ mới báo xong)

- Script mới: **~90–110 PASSED, 0 FAILED** (số chính xác chốt lúc code xong theo đặc tả trên).
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0; chunk chính < 1.048.576 B (hiện 992.114 B, dư 56.462 B — module thuần + wrapper dự kiến tăng nhỏ, đo lại sau vòng; nếu tăng > ~10 kB thì ghi rõ lý do trong doc triển khai).
- Toàn bộ battery: **68/68 script verify exit 0, 0 FAIL** (67 cũ + 1 mới); 3 SKIP KaTeX giữ nguyên. Trích dẫn tổng PASS theo cách đã chốt Phiên 02 §0 (định dạng chuẩn + 16 script tự báo tổng + 4 script không có tổng) — **không cộng dồn kiểu cũ**.
- Doc triển khai `docs/implementation/INTL_VONG32_KT01_ROTATE_YAW.md` (xem 5.3).

### 5.3 Doc triển khai V32 phải có (mục lục bắt buộc)

`docs/implementation/INTL_VONG32_KT01_ROTATE_YAW.md`: phạm vi (§4) + file đã đổi (file:dòng) + cách sửa (§2 đã thực thi, ghi lệch nếu có so với thiết kế này và lý do) + kết quả checkpoint (§5.2) + kết quả kiểm chứng đọc code KT-02 (§4.1) + checklist doc §5.4 + phần chỉ kiểm được bằng tay thật sau merge (§7).

### 5.4 Checklist doc gắn vào V32 (cơ chế mới từ Phiên 02 §3 — áp dụng từ vòng này)

Vòng code V32 phải làm đủ 3 việc doc sau (vòng sau kiểm lại bằng checklist này):

1. Cập nhật đúng các dòng trạng thái nó chạm trong `docs/implementation/HAND_ROADMAP_IRONMAN.md` (khối trạng thái đầu file: GĐ5b/xoay + KT-01/A4 đã đóng, số battery/chunk mới).
2. Viết doc triển khai của chính mình (§5.3) — doc vòng làm là ảnh chụp thời điểm; **không** cập nhật ngược doc vòng cũ trừ dòng trạng thái nó chạm trực tiếp (nếu không cập nhật ngược thì ghi rõ trong doc mới: "thứ tự/trạng thái hiện tại xem code, doc cũ là ảnh chụp thời điểm").
3. Ghi rõ trong doc mới những số liệu đã đính chính theo Phiên 02 (cách trích dẫn battery §0; tuyên bố nào về tay đã thay đổi sau V32).

---

## 6. Rủi ro hồi quy (và cách khóa bằng test)

| Rủi ro | Vì sao dễ vỡ khi refactor | Cách khóa |
|---|---|---|
| Chuỗi đáp 5 tầng (ống đong > gắn lại > lưới > R10 > cũ) | `startHandDrop` bị xé thành query (App) + session (reducer) — sai thứ tự hỏi verdict hoặc truyền sai verdict vào ctx sẽ đổi đường đáp | Vòng code giữ nguyên thứ tự hỏi trong App (ống đong → gắn lại → lưới thuần → R10); reducer chỉ nhận verdict đã có. Khóa: §8 hồi quy (V29 92 + V31 54 + V30a pull 148) + §3 mô phỏng thả có verdict (ống đong thắng R10, lưới thắng R10) |
| Kéo rời (Vòng 30a) | `evaluatePullTransition` bị tách đôi (quyết định → reducer, dock/notify → App effect) — sai ranh giới sẽ làm mất toast, mất neo `pullAnchor`, hoặc tách/gắn sai ngưỡng 3 cm / 1 cm | Reducer test riêng: chuỗi move qua ngưỡng 3 cm → effect `undock` đúng 1 lần; về < 1 cm + verdict → effect `dock`; tap < 250 ms + < 6 mm → không effect. Hồi quy V30a 148 |
| Drop physics / quán tính | `stepHandDrop` viết lại vòng lặp rơi — sai một dấu trong tích phân `stepDrop`, tắt dần τ = 0,15 s, hay lái R10 sẽ đổi đường rơi (đã đúng từ V29) | Tái dùng đúng `stepDrop`/`releaseDrift`/`fallTimeToGroundS` thuần (không viết lại); test §3 so sánh quỹ đạo rơi với V29 (cùng điểm buông + vận tốc → cùng điểm đáp, sai số < 1 mm); hồi quy V29 92 |
| Cầm 2 tay (GĐ3) | Reducer phải giữ đúng luật định tuyến (tay dẫn thắng, tay neo không phát move, `place` luôn phát) — panel không đổi nhưng App đổi cách nhận | Reducer test: chuỗi event 2 tay (grab tay A → pinch tay B → move → release tay B) cho đúng effect; hồi quy V27 114 |
| Reconcile vật con (R3) | Patch tách trường đổi đầu vào reconcile (trước đây reconcile nhận transform đầy đủ; nay nhận patch từng trường) — nếu wrapper quên gọi reconcile, nhiệt kế/cân/kẹp sẽ lệch theo cha | Check tĩnh §7 (wrapper gọi reconcile) + hồi quy V30 §8 (R3) + guard WF-11 s1c (nhiệt kế theo cốc) trong §8 |
| Guard WF-07 + kẹp góc SLB/PRM | `commitHandRotation` cũ vừa ghi yaw vừa ghi góc trong một hàm — tách ra có thể làm lệch nhịp giữa yaw và góc (góc commit trước/sau yaw một tick) | §5 khóa hành vi hiện tại (yaw không kẹp, góc kẹp); test §3 assert sau mỗi tick yaw và góc khớp nhau (sai số < 0,5° do làm tròn 1°) |
| `incidentAngleDeg` commit không reconcile | Wrapper góc giữ nguyên hành vi cũ (không reconcile) — nếu vòng code "sửa cho đồng bộ" mà thêm reconcile vào wrapper góc thì đổi hành vi (reconcile có thể ghi đè yaw con) | Ghi rõ trong §2.4a: wrapper góc KHÔNG reconcile; test §5 assert instanceState khác không đổi sau commit góc |
| Chunk | Module thuần mới + wrapper + reducer tăng chunk chính (dư chỉ 56.462 B) | Đo sau vòng (§5.2); nếu tăng > ~10 kB, vòng code phải ghi rõ lý do + cân nhắc tách (không tự ý lazy-split trong V32) |
| KT-02 mở rộng | Vỏ rAF mới + mirror ref có thể vô tình làm vòng rơi "ma" khó hủy hơn (vd: mirror ref giữ instance đã xóa) | `stepHandDrop` trả drop: null khi instance không còn trong ctx.instances (khóa bằng test §4 biến thể: xóa instance giữa vòng rơi → không còn effect, không throw); KHÔNG thêm cancel — KT-02 vòng riêng (§4.1) |
| Đọc snapshot trong reducer | Vòng code có thể vô tình đưa `scene.instances` snapshot vào ctx rồi dùng nó để ghi (quay lại lỗi cũ dưới tên mới) | Bất biến §2.1 + check tĩnh §7: trong `handSession.ts`, không có lời gọi `setScene` nào (module thuần không import React); trong App, đường tay không gọi `handleUpdateInstanceTransform` |

---

## 7. Chỉ kiểm được bằng tay thật + camera thật sau merge

- Cảm giác vặn 2 tay: yaw còn giật/lệch không (đặc biệt khi vừa xoay vừa di chuyển tay — đúng trường hợp lỗi cũ); góc cuối sau khi buông có khớp góc tay dừng không.
- Dấu chiều xoay (`HAND_ROTATE_SIGN = -1`): vặn theo chiều kim đồng hồ thì vật xoay cùng chiều hay ngược (chỉ đổi 1 hằng số + cập nhật test §8b của Vòng 30b nếu ngược).
- SLB xoay + guard WF-07 trên UI thật: xoay tới 45° ± 2° bằng tay rồi xem guard pass và tia khúc xạ hiển thị đúng.
- Xoay vật đang cầm 2 tay (tay 1 cầm, tay 2 chụm xoay) — vị trí vật có theo tay 1 trong lúc xoay không (P2 đã loại vì lý do này).
- Chuyển zoom ↔ xoay: 2 tay xòe (zoom) rồi chụm lại (xoay) — đích xoay có đúng vật đang nhìn không.

---

## 8. Phụ lục — bản đồ file:dòng hiện trạng (đã đọc, dùng để đối chiếu lúc code)

> **Nhãn "ảnh chụp lúc thiết kế" (thêm ở Vòng 33 — quyết định Phiên 03 §3
> mục 4e):** bảng dưới đây là ảnh chụp file:dòng **lúc viết thiết kế V32**
> (trước khi code) — sau refactor V32 nhiều địa chỉ đã dời (vd.
> `handleHandEvent` / `nearest()` / `commitHandRotation` đã tách sang
> `handSession.ts`, `startHandDrop`/`dropStep` đã thành session +
> `stepHandDrop`). Thứ tự hiện tại xem code, không xem bảng này. Doc vòng
> làm là ảnh chụp thời điểm — không cập nhật ngược bảng này sau V32.

| Vị trí | Nội dung liên quan V32 |
|---|---|
| `src/App.tsx:2498–2528` | `handleUpdateInstanceTransform` — full-replace transform (giữ cho chuột, tay không gọi nữa) |
| `src/App.tsx:2533–3237` | `handleHandEvent` — closure chứa race; deps `:3237` gồm `scene.instances` |
| `src/App.tsx:2539–2572` | `nearest()` — tách nguyên văn thành `findNearestHandTarget` |
| `src/App.tsx:2611–2700` | `evaluatePullTransition` — tách đôi (quyết định → reducer, dock/notify → effect) |
| `src/App.tsx:2702–2951` | `startHandDrop` + `dropStep` — tách thành session + `stepHandDrop` + vỏ rAF |
| `src/App.tsx:2707` | `inst` bị khóa lúc bắt đầu rơi (gốc A4) |
| `src/App.tsx:2847–2951` | `dropStep` — ghi `inst.transform.rotationRad` cũ mỗi khung (`:2908`), rAF `:2910/:2951` |
| `src/App.tsx:2959–2992` | `commitHandRotation` cũ — xóa, thay bằng patch + wrapper |
| `src/App.tsx:3044–3090` | Nhánh `move` — commit full-replace (`:3086`), throttle 100 ms (`:3069–3072`) |
| `src/App.tsx:3147–3235` | Nhánh `rotate`/`rotate-end` — accum (`:3202`), throttle 100 ms (`:3219–3223`), commit cuối (`:3234`) |
| `src/App.tsx:331–376` | `handGrabRef` / `handRotateRef` / `handDropRafRef` — thay bằng `handSessionRef` (+ giữ `handDropRafRef`) |
| `src/App.tsx:3299–3338` | `handleKeyMove` — phím dùng `commitHandPosition` (`:3334` đổi) |
| `src/App.tsx:1997–2031`, `:2074–2103` | Reconcile `balance-pan` / `inside-vessel` — giữ nguyên trong wrapper |
| `src/components/hand-tracking/HandCameraPanel.tsx:202–209` | `onHandEventRef` — đúng, không đổi |
| `src/components/hand-tracking/HandCameraPanel.tsx:680–708` | Khối xoay phát `rotate` (`:696`) rồi `rotate-end` (`:706`) TRƯỚC `move` (`:813`) |
| `src/components/hand-tracking/HandCameraPanel.tsx:488–499`, `:950–953` | Mất tay / cleanup unmount: `rotate-end` trước `tracking-lost` |
| `src/three-runtime/LabViewport3D.tsx:10301–10330` | Listener `hand-rotate-target` / `hand-rotate` — không đổi |
| `src/three-runtime/LabViewport3D.tsx:6436–6460` | Damp yaw λ=36 — không đổi |
| `src/three-runtime/LabViewport3D.tsx:10418`, `:11415–11421`, `:10530` | Sync effect deps `[instances, …]` + `group.rotation.y = rotationRad[1]` — không đổi |
| `src/three-runtime/LabViewport3D.tsx:8263–8273`, `:9231–9246` | Chuột rotate-y: tính từ drag-state, commit một lần từ Object3D sống — không đổi, là đối chứng |
| `src/hand-tracking/handMath.ts:1432–1679` | `TwoHandRotateTracker` (+ `HAND_ROTATE_SIGN = -1` tại `:1449`) — không đổi |
| `src/hand-tracking/handMath.ts:178`, `:405`, `:493`, `:530` | `stepDrop`, `applyGrabDelta`, `releaseDrift`, `fallTimeToGroundS` — tái dùng nguyên |
| `src/three-runtime/gauzeSnap.ts:77`, `:356`, `:395` | `computeGauzeSnapTarget`, `resolveHandDropLanding`, `resolveHandGauzeDrop` — mẫu hàm thuần V29/31, tái dùng |
| `package.json` | Không vitest/jest/jsdom/testing-library; `"test"` = 4 script tsx — không thêm dependency |

— Hết thiết kế. Chờ parent duyệt rồi mới giao code. —
