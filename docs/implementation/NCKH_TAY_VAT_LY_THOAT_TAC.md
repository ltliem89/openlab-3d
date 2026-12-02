# NCKH — Vật lý thao tác vật thể bằng tay (OpenLab 3D)

- Vai trò: nghiên cứu viên #7 — VẬT LÝ THAO TÁC VẬT THỂ, đội nghiên cứu điều khiển vật thể + không gian mô phỏng.
- Ngày: 2026-11-28. Bản đọc: `~/workspace/openlab-3d-v250-run` (local, V46).
- Phương pháp: CHỈ ĐỌC code/doc thật, trích file:dòng + hằng số. Không sửa code/script/file cũ, không chạy kiểm định, không chạm V42 hay chuyên gia nguyên nhân gốc.
- Nền tảng (không viết lại): `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md` (4 kết luận gốc về kệ / cửa pose / trễ / cổng 2 tay), `HAND_ROADMAP_IRONMAN.md`, `INTL_VONG46_TAY_T1.md`, biên bản Phiên 14.
- Phạm vi file này: CHỈ vật lý của vật thể khi tay thao tác nó — vật đi theo tay ra sao, xoay ra sao, rơi/đáp ở đâu, quán tính, trọng lực, va chạm. Không bàn lại mapping tay→bàn, cửa pose pinch, cổng 2 tay, gain zoom (đã có trong file phân tích nguyên nhân gốc), trừ chỗ nào vật lý thao tác chạm trực tiếp vào chúng.
- Quy ước: "tầng logic" = vị trí/yaw/slot trong `scene.instances` (guard, solver, reconcile, log đọc tầng này); "tầng trực quan" = Object3D trong `LabViewport3D.tsx` (mắt học sinh thấy tầng này). Hai tầng KHÔNG đồng bộ tức thời — phần lớn phát hiện dưới đây nằm đúng ở khe giữa hai tầng.

## §0. Bản đồ đường vật lý (để đọc các mục dưới)

```
grab (chụm đủ 150 ms, đích trong 20 cm — handSession.ts:590, findNearestHandTarget :308)
  → grabAnchor = {điểm tay lúc chụm, vị trí vật lúc chụm} (handSession.ts:620)
  → move: applyGrabDelta(anchor) → commit-position thưa 100 ms (handSession.ts:667–733)
  → tầng trực quan: vật damp theo điểm tay thô mỗi khung, λ=14 (LabViewport3D.tsx:6383–6395)
  → release/place/tracking-lost: tạo HandSessionDrop (handSession.ts:736–781)
  → stepHandDrop tick qua rAF: stepDrop + tắt dần quán tính τ=0,15 s + lái R10
     (handSession.ts:955–1150) → landed: dock theo thứ tự ưu tiên 5 tầng
  → reconcile App.tsx:1732–1762 (kệ) chạy lại sau MỖI commit-position
```

Ba sự thật nền cần nhớ suốt file:

1. **Khi đang cầm, vật không có vật lý.** Không trọng lực, không khối lượng, không va chạm, không quán tính — vị trí vật = vị trí lúc chụm + delta tay (`applyGrabDelta`, handMath.ts:473–484), kẹp Y trong [0, 0,35] m và kẹp XZ theo mép bbox (`clampToBench`, benchMath.ts:106+). Trọng lực chỉ "bật lại" đúng lúc buông.
2. **Tầng trực quan và tầng logic đi hai đường khác nhau khi cầm.** Logic theo `grabAnchor` (giữ offset lúc chụm, không nhảy tâm); trực quan damp thẳng tâm vật về điểm tay thô `heldPoint` (xem §1.4 — đây là phát hiện mới của file này).
3. **Vật còn gắn thì tầng logic đứng yên.** Vật con đang gắn vào cha không commit vị trí nào trong lúc tay kéo nó (handSession.ts:694–708) — chỉ tầng trực quan đi theo tay. Mọi kết luận về "kéo rời" phải đọc cả hai tầng cùng lúc.

---

## §1. Kéo / di chuyển vật đang cầm

### 1.1 Vật theo tay bằng delta từ điểm chụm — đúng, nhưng logic "lết" sau tay bao nhiêu

- Công thức (handMath.ts:473–484): `target = objectPos_lúc_chụm + (hand_hiện_tại − hand_lúc_chụm)`, từng trục. Vật không nhảy tâm về tay lúc cầm (GĐ1 §2.5) — quyết định đúng, giữ nguyên.
- Cửa commit (handSession.ts:667–675): nhánh `'move'` trả về rỗng nếu `now − lastCommitMs < 100` ms. **Vị trí logic của vật đang cầm cập nhật tối đa 10 Hz.** Ở tốc độ tay tối đa cho phép 1,0 m/s (`HAND_MAX_SPEED_XZ_MPS`, handMath.ts:301), mỗi khoảng commit 100 ms tay đi được tới 10 cm mà logic chưa biết — **vật (logic) lết sau tay tới ~10 cm trong lúc kéo nhanh**, chưa kể trễ lọc One Euro phía trước (file nguyên nhân gốc §2: X 1,0 Hz ≈ 0,16 s, Z 0,5 Hz ≈ 0,32 s). Ở tốc độ tay thường 0,3–0,5 m/s, độ lết logic là 3–5 cm mỗi nhịp commit.
- Tầng trực quan che một phần: `LabViewport3D.tsx:6383–6395` damp vị trí Object3D của vật đang cầm thẳng về `heldPoint` mỗi khung với λ=14 (hằng số thời gian ≈ 1/14 ≈ 71 ms), và settle loop bỏ qua vật đang cầm (`LabViewport3D.tsx:5843–5846` — không kéo ngược về vị trí logic). Nên **mắt thấy vật đi gần như theo tay (≈ 7 cm lết ở 1 m/s), nhưng guard/solver/log/reconcile thấy vật ở vị trí logic cũ hơn 100 ms**. Hệ quả sư phạm: học sinh "thả" vật theo mắt thì vị trí logic lúc buông có thể lệch khỏi chỗ mắt thấy tới vài cm — đúng chỗ V36 từng sửa cho đường rơi (vật trượt về kệ ~200–300 ms vì reconcile đọc vị trí logic), nay cùng một họ lỗi còn nằm ở đường cầm.
- Neo lại âm thầm (handSession.ts:678–688): nếu không có `move` logic nào trong > 400 ms (mất dấu rồi quay lại, hoặc máy yếu bỏ khung), `grabAnchor` được neo lại bằng vị trí logic hiện tại + điểm tay hiện tại. Offset lúc chụm bị **xóa lặng lẽ** — vật nhảy một bước bằng đúng độ lệch đã tích lũy giữa tay và logic trong 400 ms đó (tới ~10–40 cm trong trường hợp xấu, tay 1 m/s × 0,4 s). Không có toast, không có test khóa nào cho bước nhảy này (chỉ có test cho "không nhảy tâm lúc cầm" ban đầu). Đây là điểm cần test khóa trước mọi vòng tay tiếp theo (xem §7, T1).

### 1.2 Kéo rời (pull) khỏi vật gắn — Vòng 30a: cơ chế đúng, cảm giác sai ở tầng trực quan

- Neo kéo `pullAnchor` = điểm tay lúc cầm, CỐ ĐỊNH suốt lần cầm, không neo lại khi mất tay (handSession.ts:96–97, 633; handMath.ts:1383). Khoảng cách kéo đo theo điểm TAY 3D (X/Z/cao), không theo vị trí logic của vật — vì vật gắn không di chuyển ở tầng logic nên đo theo vật sẽ luôn ≈ 0 (handMath.ts:1428–1440).
- Trễ hai ngưỡng (handMath.ts:1405–1409, 1449–1467): ≥ 6 mm → `'pull-intent'` (chưa commit gì); ≥ 3 cm → `'pulled'` + effect `undock` tường minh (`handlePhysicalDockInteraction` slot `'bench'` + `assemblyGraph.detach`, handSession.ts:367–430); về < 1 cm + có verdict dock hợp lệ (`checkHandRedock`, App hỏi trước qua `queryPullRedockIfNeeded`, App.tsx:2659–2667) → gắn lại, neo kéo reset về điểm tay lúc gắn lại.
- **Vật còn gắn thì không commit vị trí** (handSession.ts:694–708, comment ghi rõ: "vật còn gắn thì KHÔNG commit vị trí (reconcile sẽ kéo về cha); chỉ tầng trực quan đi theo tay"). Hệ quả:
  - (i) **Mắt thấy vật con đã rời khỏi cha từ 6 mm trở đi** (trực quan damp theo tay, không biết pullState), trong khi logic vẫn gắn chặt tới đúng 3 cm. Học sinh kéo 2 cm rồi buông (chưa tới ngưỡng tách): mắt thấy vật con lơ lửng ngoài cha 2 cm, buông xong vật "nhảy" về lại cha — cảm giác vật bị giật khỏi tay, đúng kiểu "cầm nắm gặp khó" ở test tay thật lần 1–2, nhưng không phải do cửa pose mà do hai tầng nói khác nhau.
  - (ii) Ngược lại, ở ngưỡng tách 3 cm: undock commit vị trí `[point.x, 0, point.z]` (App.tsx:2727–2733, effect `undock`) — y = 0 bất kể tay đang ở cao bao nhiêu; vật tách ra rồi mới đi theo `applyGrabDelta` từ vị trí dock cũ. Không sai logic, nhưng là một bước nhảy y nữa nếu tay đang cầm cao.
  - (iii) Đánh giá kéo rời cũng chạy ở điểm buông (handSession.ts:736–781): buông khi còn gắn (chưa tới 3 cm, hoặc đã gắn lại) thì **không rơi** — vật ở yên trong cha, `stillAttached → return`, không tạo drop session. Đúng vật lý (vật gắn không rơi), nhưng cùng với (i) nó dạy học sinh một bài sai: "kéo ra rồi buông thì vật tự về chỗ cũ" — trong lab thật, kéo một nhiệt kế ra khỏi cốc 2 cm rồi buông tay thì nhiệt kế rơi/tựa, không tự chui lại vào cốc. Ranh giới này cần được dạy rõ bằng phản hồi trực quan (xem §7, P2), không thể để trực quan "nói dối" rồi logic "sửa lại lặng lẽ".

### 1.3 Vật đang cầm không bao giờ bị kẹp bởi vật khác — chỉ bị kẹp bởi mép bàn

- `applyGrabDelta` xong, vị trí qua `clampToBench` với bbox đã xoay theo yaw (`yawForClamp` lấy yaw phiên xoay nếu đang xoay, không thì yaw logic — handSession.ts:716–733). Chỉ kẹp XZ theo mép bbox, Y kẹp [0, 0,35] m (`clampedY`, handSession.ts:714). Không có kiểm tra nào với vật khác, thành bình, mặt kệ (xem §6).

### 1.4 PHÁT HIỆN MỚI — tầng trực quan KHÔNG dùng grabAnchor: vật nhảy tâm về tay ở tầng mắt thấy

- `HandCameraPanel.tsx:866–868, 908–926`: `heldPoint = guidePoint` = điểm tay DẪN thô (BenchPoint của tay đang cầm), **không trừ offset lúc chụm**. `LabViewport3D.tsx:6383–6395` damp tâm Object3D của vật đang cầm thẳng về `heldPoint` (`position.x → p.x`, `y → BENCH_SURFACE_Y + p.heightM`, `z → p.z`).
- Trong khi tầng logic giữ offset (`applyGrabDelta`, handMath.ts:473). Nghĩa là: chụm lệch tâm vật 15 cm (trong bán kính cầm 20 cm) thì **mắt thấy vật nhảy tâm về tay ngay lúc cầm** (tới 15–20 cm), còn logic thì không. Lúc buông, settle loop (`LabViewport3D.tsx:5843` trở đi, vật không còn là `handHeldRef`) damp Object3D ngược về vị trí logic — **vật nhảy trở lại một bước bằng đúng offset lúc chụm**, ngay sau khi buông. Đây là ứng viên giải thích cho cảm giác "cầm nắm + di chuyển vật gặp khó" ở cả 2 lần test tay thật mà file nguyên nhân gốc chưa nêu (file đó chỉ xét tầng logic + cửa pose): người dùng thấy vật nhảy khỏi chỗ lúc cầm và nhảy về lúc buông, dù script verify chỉ khóa tầng logic.
- Mức chắc chắn: cao (đọc trực tiếp 2 đầu đường truyền, không suy diễn). Chưa đo bằng tay thật — cần đo M3 kèm ghi "vật có nhảy tâm lúc chụm không" (xem §7, T1). Sửa: viewport phải damp vật về `applyGrabDelta(anchor)` chứ không về `heldPoint` thô — cần truyền `grabAnchor` qua event `hand-grab-state` (hiện chỉ có `heldInstanceId`, App.tsx:2716–2724) hoặc tính offset trong panel lúc phát `grab`. Không sửa bằng cách bỏ `grabAnchor` ở logic (bỏ offset sẽ làm vật nhảy tâm ở cả hai tầng — tệ hơn).

---

## §2. Xoay vật đang cầm

### 2.1 Chuỗi xoay vật — yaw không bao giờ viết ở applyGrabDelta, đúng như thiết kế V32

- Nhánh `'move'` chỉ phát `commit-position`; comment tại chỗ ghi rõ "yaw không bao giờ viết ở đây (KT-01…)" (handSession.ts:709–716). Nhánh `'rotate'`/`'rotate-end'` chỉ phát `commit-rotation` (+ `commit-incident-angle` cho SLB/PRM) qua `commitRotationEffects` (handSession.ts:549–575, 808–940). Ba wrapper commit tách trường đọc trường còn lại từ `prev` của `setScene` (App.tsx:2519–2557). Race KT-01 (move ghi đè yaw mới của rotate trong cùng tick) đã đóng theo cấu trúc ở tầng logic.
- Yaw tích lũy: `accumYawRad += deltaYawRad` mỗi sự kiện `'rotate'`; commit thưa 100 ms (`lastCommitMs`, handSession.ts:905–918); **`'rotate-end'` commit góc cuối** (handSession.ts:922–940) — góc giữ nguyên, không quay về. Tầng trực quan damp yaw về `targetYawRad` λ=36 (LabViewport3D.tsx:6445–6458), neo từ `rotation.y` hiện tại lúc nhận đích xoay (`:10308–10336`).
- Giới hạn xoay (handMath.ts:1507–1519): vùng chết 1°/khung, kẹp ±3°/khung (≈ 90°/s ở 30 fps, 45°/s ở 15 fps — file nguyên nhân gốc §4.3), xác nhận 100 ms, bán kính đích 0,20 m, `HAND_ROTATE_SIGN = -1` (ước lượng ban đầu, chưa xác minh tay thật). Góc tới SLB 0–85°, PRM 20–70°, làm tròn 1° (handSession.ts:549–575).

### 2.2 A4 (góc cuối mất khi buông) — đã đóng ở tầng logic, còn 1 kẽ hở

- Vòng rơi `stepHandDrop` là position-only: **không bao giờ phát `commit-rotation`** (handSession.ts:941–955, comment đầu hàm). A4 gốc (dropStep ghi yaw cũ suốt vòng rơi) đã biến mất theo cấu trúc — khẳng định trong doc V32 và code hiện tại khớp.
- **Kẽ hở còn lại (mới): đích xoay biến mất giữa phiên.** Nhánh `'rotate'` khi vật đích không còn trong `ctx.instances` thì xóa `rotate` + reset cờ toast A3, nhưng **không commit góc cuối đã tích lũy từ lần commit 100 ms gần nhất** (handSession.ts:900–904 — nhánh này return trước khi tới `commitRotationEffects`). Lượng mất tối đa: 100 ms × 90°/s ≈ **9°**. Kịch bản thật: vật đích bị xóa/hết hạn giữa lúc đang xoay (hiếm), hoặc panel gửi `'rotate'` sau khi App đã xóa vật. Nhỏ nhưng là A4 thu nhỏ còn sót — test khóa: xoay 150 ms rồi xóa đích, assert yaw logic = yaw lúc xóa (xem §7, T4).
- Một kẽ hở thứ hai, ở tầng trực quan: `targetYawRad` của viewport được neo từ `rotation.y` của Object3D lúc nhận đích (`LabViewport3D.tsx:2454–2457, :10327`) — nếu Object3D đang damp dở (chưa tới yaw logic) lúc neo, trực quan xoay từ một góc lệch vài độ so với logic; khi `'rotate-end'` commit góc cuối, settle loop kéo trực quan về — lệch nhỏ, tự hết, không mất góc logic. Ghi nhận, không cần vòng riêng.

### 2.3 Vật trong bình thì A3 chặn xoay — đúng, và chặn cả 2 nghĩa "xoay"

- `decideRotateTarget` (handMath.ts:1578–1630): đang cầm vật con có `attachedToInstanceId` khác null HOẶC slot khác `'bench'` → trả null (V41 A3 + V45 KT-12-S-1: "góc xoay của vật con bị reconcile nuốt nên không commit xoay độc lập được"). Chưa cầm: chỉ vật top-level slot `'bench'` trong 0,20 m quanh trung điểm 2 điểm chụm mới là đích — **vật trên kệ không bao giờ là đích xoay** (slot khác `'bench'` bị loại). V45 thêm toast 3 phần khi chặn đúng A3, reset cờ ở `'rotate-end'` (handSession.ts:847–860, 922–940).
- Hệ quả sư phạm cần nói rõ: học sinh cầm nhiệt kế trong cốc rồi vặn 2 tay thì **bình không xoay, nhiệt kế không xoay, không có gì xoay** — chỉ có toast giải thích. Đúng theo quyết định Phiên 14 (V45), nhưng là một trong những chỗ "xoay yếu" mà user cảm nhận ở test lần 2: một phần "xoay yếu" không phải do kẹp góc mà do đích xoay bị loại lặng lẽ trong các trường hợp A3/kệ. Đo M5 phải tách riêng "xoay không chạy vì bị chặn đúng luật" khỏi "xoay chạy nhưng chậm/yếu".

### 2.4 Xoay không có quán tính góc — đúng, đừng thêm

- Yaw là tổng thuần các delta đã kẹp, không có vận tốc góc, không có tắt dần, không có spin-down khi buông giữa lúc xoay: buông tay thì góc đóng băng ngay tại góc cuối đã commit. Đây là hành vi đúng cho "đặt vật xuống chỗ mới" (quyết định GĐ5), khác hẳn với quán tính tịnh tiến ở §4 — không được "sửa cho nhất quán" bằng cách thêm quán tính xoay: một cốc đang xoay mà buông ra rồi còn quay thêm thì sai vật lý đặt vật, và guard WF-05/WF-11 đọc góc tới sẽ chấm sai.

---

## §3. Đặt / buông vật — rơi ở đâu, đáp mặt nào

### 3.1 Luật rơi hiện có — một tích phân, không bao giờ lơ lửng

- `stepDrop(y, vy, dt, g)` (handMath.ts:187–199): Euler bán ẩn `vy -= g·dt; y += vy·dt; y ≤ 0 → landed, vy = 0`. `stepHandDrop` (handSession.ts:955–1150) tick TẤT CẢ drop trong `state.drops` (nhiều vật rơi đồng thời được — đính chính V32 đầu file `handSession.ts`), `dt` kẹp 0,05 s, mỗi drop có `lastT` riêng.
- Buông thấp hơn cao độ dock thì `stepDrop` trả `landed` ngay — **snap lên** mặt dock (xem §3.2). Buông ở cao tối đa 0,35 m (Y tay kẹp ở `benchPointFromHand`/`clampedY`) nên thời gian rơi tối đa ở Trái Đất ≈ 0,27 s, Mặt Trăng ≈ 0,66 s (xem §5).
- Không lơ lửng theo cấu trúc: mọi đường buông (`release`/`place`/`tracking-lost`, handSession.ts:736–781) đều tạo drop session hoặc giữ vật gắn (xem §1.2(iii)); mất tay > 300 ms grace → `'tracking-lost'` với vận tốc 0 (handMath.ts:648–675); vật đang rơi mà được cầm lại thì drop bị xóa ở cả 2 lớp (nhánh `'grab'` xóa khỏi map, `stepHandDrop` bỏ qua drop của vật đang cầm — handSession.ts:643–651, 968–978).

### 3.2 Bảng mặt đáp — 5 tầng ưu tiên lúc landed, và 2 chỗ "đáp không đúng chỗ buông"

Thứ tự ưu tiên lúc landed (handSession.ts:1115–1150): **ống đong > gắn lại (redock) > lưới > kệ > bàn trống (R10)**. Cao độ dock:

| Mặt đáp | dockY (m) | Nguồn |
|---|---|---|
| Mặt bàn | 0 | `createHandDropSession`, handSession.ts:521–538 |
| Mặt kệ | 0,138 (`SHELF_Y_M`) | handSession.ts:499–502, 538; V46 |
| Mặt lưới (gauze) | 0,093 (`GAUZE_SURFACE_Y_M`) | gauzeSnap.ts:46; handSession.ts:538 |
| Gắn lại: đĩa cân | 0,068 | handSession.ts:521–527 |
| Gắn lại: móc lực kế | 0,025 | handSession.ts:521–527 |
| Gắn lại khác / trong ống đong | 0,016 | handSession.ts:521–527, 1120–1130 |

- **Buông trên kệ:** `shelfLanding = !verdict && !gauze && isShelfZone(point)` tại lúc tạo session (handSession.ts:499–502) — tức chỉ tính điểm TAY lúc buông có trong vùng kệ (Z ≤ −0,40 m, cao ∈ [0,05, 0,25] m) hay không. Tick landed phát `commit-slot 'shelf'` (handSession.ts:1141–1149); reconcile sau đó xếp vật vào ô kệ (App.tsx:1732–1757). Buông thấp trong vùng kệ (cao < 0,138) thì đáp ngay, vật "nâng" tối đa **8,8 cm** lên mặt kệ (V46 §1 mục 2 — cùng bậc snap lưới, chấp nhận được nhưng phải dạy rõ: buông dưới mặt kệ không rơi xuyên kệ).
- **Buông trên bàn:** `resolveHandDropLanding` (R10, gauzeSnap.ts:353–366) tìm chỗ trống gần nhất: vòng tròn 8 hướng, bước 1 cm, tối đa 30 cm, khe hở 5 mm, đường đi không cắt ngọn lửa đang cháy (gauzeSnap.ts:218–288). Trong lúc rơi, vị trí XZ lái dần về chỗ đáp đã chốt theo `k = dt / tRem` (handSession.ts:1013–1040).
- **Chỗ đáp không đúng chỗ buông — 2 trường hợp:**
  1. **R10 lái ngang tới 30 cm trong lúc rơi.** "Buông ở đâu thì rơi nhẹ tại đó" (ranh giới CM-14-G-4, Phiên 14 §2.3) chỉ đúng khi điểm gốc còn trống. Khi điểm gốc bị chiếm, vật rơi theo đường chéo về chỗ trống cách tới 30 cm — học sinh buông cốc lên chỗ đã có cốc khác thì thấy cốc của mình "tự trượt" sang chỗ trống. Đúng luật an toàn (không chồng vật), sai lời hứa "rơi tại chỗ". Cần bóng đáp (ghost) hiện ĐÚNG điểm đáp đã lái, không phải điểm dưới tay (xem §7, P3).
  2. **Reconcile kệ xếp lại lưới X sau khi đáp kệ.** Vật đáp kệ ở X do tay chọn, nhưng reconcile (App.tsx:1732–1757) xếp lại `positionM = [slotX, 0,138, −0,450]` theo thứ tự `shelfItems` (bước X tối đa 0,16 m) và thu nhỏ `displayScale` về 0,28–0,52 (tượng trưng). Vật không chỉ đáp không đúng X đã buông mà còn **nhỏ lại** trên kệ — kích thước tượng trưng, không phải kích thước thật. Lấy xuống thì scale-restore về 1:1 (App.tsx:1758–1770). Đây là thiết kế cũ (không phải lỗi V46), nhưng vòng tay nào cũng phải dạy rõ: kệ là "khu trưng bày tượng trưng", không phải mặt bàn thứ hai.
- **Buông ngoài vùng đặt hợp lệ:** thực ra không có vùng nào như vậy trên bàn — mọi điểm XZ đều kẹp về bàn qua `clampToBench` (handSession.ts:1041–1055); nếu R10 không tìm được chỗ trống trong 30 cm thì trả null và vật rơi thẳng đứng xuống chỗ đã có vật (gauzeSnap.ts:218–288, "giữ hành vi cũ… không đẩy vật đi xa"). Tức là luật chống chồng vật có giới hạn 30 cm, ngoài đó chồng vật vẫn xảy ra. Ngoài bàn thì không buông được: tay không ra khỏi bàn (HAND_LIMIT), vật không ra khỏi bàn (BENCH_LIMIT + bbox). "Ngoài vùng đặt hợp lệ" duy nhất còn lại là **trong bình / trên lưới / trên dock** — và 3 trường hợp đó đều có verdict riêng thắng R10 (ống đong > gắn lại > lưới, handSession.ts:460–538).

### 3.3 Vật đáp đúng mặt kệ y = 0,138 m ra sao — đúng ở tick landed, lệch ở các tick giữa

- Tick landed của vòng đáp kệ dùng vị trí `[curX, SHELF_Y_M, SHELF_Z_M]` **không qua `clampToBench` ±0,435 của bàn** (handSession.ts:1075–1085) — đúng mặt kệ. Các tick rơi giữa chừng vẫn dùng `[dropX, y, dropZ]` đã qua clamp bàn (Z kẹp ±0,435, tức trước mặt kệ −0,450) — vật rơi "dừng" ở Z −0,435 rồi nhảy 1,5 cm về −0,450 ở tick landed. Lệch nhỏ, chỉ 1 tick, nhưng là cùng họ với §1.4: mắt thấy một bước nhảy nhỏ lúc đáp kệ.
- V36 đã dời `commit-slot 'bench'` lên tick rơi đầu tiên (cờ `shelfSlotFlipped`, handSession.ts:1057–1074) để reconcile không kéo vật về kệ trong lúc rơi xuống bàn — bài học này (trực quan đọc vị trí logic trong suốt thời gian rơi) áp dụng nguyên vẹn cho §1.4 và §3.2: mọi lệch logic–trực quan trong lúc rơi/cầm đều thấy được trên màn hình, không "vô hại".

---

## §4. Quán tính khi buông

- Luật hiện có (handMath.ts:306–314, 546–551): `'release'` giữ vận tốc tay đã kẹp — ngang ±0,5 m/s, dọc ±1,0 m/s (`clampReleaseVelocity`); `'place'` (nắm tay G4 giữ 100 ms, handMath.ts:693–703) và `'tracking-lost'` vận tốc 0 — đặt/rơi thẳng đứng tại chỗ. Vận tốc tay là EMA α = 0,35 trên ~100 ms gần nhất (`HandVelocityTracker`, handMath.ts:520–544), tức thời kẹp ±5 m/s trước EMA.
- Tắt dần (handSession.ts:1000–1012): mỗi tick `vx, vz *= exp(−dt / 0,15)` (τ = 0,15 s); `vy` KHÔNG tắt dần (chỉ chịu g). Độ trôi ngang tối đa = `vx0 × τ ≈ 0,5 × 0,15 = 7,5 cm` (tích phân `releaseDrift`, handMath.ts:561–592); buông nhẹ 0,05 m/s → trôi ≤ ~1 cm. Đúng quyết định Iron Man Q2 ("buông giữ quán tính có kẹp", HAND_ROADMAP_IRONMAN.md §6.1): buông nhẹ trôi ≤ 1 cm, vẩy mạnh trôi ≤ ~7,5 cm.
- **Trôi tối đa không phụ thuộc g** (comment tại `releaseDrift`: "kể cả Mặt Trăng, vì tắt dần chặn lại dù rơi lâu") — đúng: ∫vx dt hội tụ về `vx0·τ` dù thời gian rơi dài gấp 2,46 lần. Học sinh đổi preset Mặt Trăng rồi vẩy mạnh sẽ thấy vật rơi chậm hơn nhưng trôi ngang gần như cũ — đây là hành vi đúng của mô hình (không có lực cản không khí ngang), không phải lỗi. Cần dạy rõ, nếu không học sinh sẽ báo "đổi Mặt Trăng mà trôi ngang không đổi là sai".
- **Điểm buông stale tới 100 ms:** `'release'` phát ra với `point = releaseStartPoint` — điểm tay lúc pinch VỪA vượt 0,45, không phải điểm lúc xác nhận đủ 100 ms (handMath.ts:726–750). Vận tốc thì lấy ở lúc phát (tươi), vị trí thì cũ tới 100 ms — ở 1 m/s, vật bắt đầu rơi cách chỗ tay đang ở tới **10 cm**. Đây là kẽ hở chưa ai nêu: "buông ở đâu thì rơi tại đó" đang dùng "ở đâu" của 100 ms trước. Sửa rẻ: phát release với điểm hiện tại (hoặc điểm trung bình trong cửa sổ xác nhận), test khóa bằng fixture (xem §7, P4).
- **Ném lên / ném xuống:** `vy` kẹp ±1,0 m/s — ném vật lên mạnh hơn 1 m/s bị cắt ngọn; vật bay lên tối đa `vy²/(2g) ≈ 5 cm` ở Trái Đất (10 cm ở Sao Hỏa, 31 cm ở Mặt Trăng — cùng một cái vẩy tay, bay cao khác nhau theo g, đúng vật lý). Ném xuống mạnh cũng bị cắt ở −1,0 m/s. Giới hạn này chưa từng được dạy cho học sinh; vòng tài liệu nên ghi 1 dòng.

---

## §5. Trọng lực khi cầm

### 5.1 Nguồn duy nhất + preset — đúng, và đổi preset giữa chừng CÓ tác dụng ngay

- Nguồn duy nhất: `STANDARD_GRAVITY_MPS2 = 9.80665` (LabEnvironmentEngine.ts:273). Preset: Trái Đất 9,80665 / Mặt Trăng 1,62 / Sao Hỏa 3,71 / Sao Mộc 24,79 / Vi trọng lực 0,001 (LabEnvironmentEngine.ts:289–310); biến môi trường `gravityMps2` min 0, max 20 — Sao Mộc 24,79 vượt max nên không có trong modal (comment tại chỗ). Kho `environmentStore.getGravityMps2()` fallback về hằng chuẩn khi chưa có giá trị (environmentStore.ts:63).
- Đường tay đọc g live: `getLiveGravityMps2()` (handMath.ts:34–36) → `buildCtx` mỗi lần gọi (App.tsx:2669–2674) → `stepDrop`/`releaseDrift`/`fallTimeToGroundS` nhận `ctx.gravityMps2`. **Đổi preset lúc đang cầm thì lần rơi sau đó dùng g mới ngay** (ctx dựng mới mỗi event/tick rAF — App.tsx:2760–2781); đổi preset GIỮA lúc rơi thì các tick sau dùng g mới (g đọc lại mỗi tick), chỉ có điểm đáp R10 + độ trôi dự đoán (tính một lần lúc tạo session, handSession.ts:460–538) là còn dùng g cũ. Thời gian rơi từ cao tối đa 0,35 m: Trái Đất 0,27 s / Sao Hỏa 0,43 s / Mặt Trăng 0,66 s (t = √(2h/g), vy0 = 0); từ cao thường 0,10 m: 0,14 s / 0,23 s / 0,35 s. Tỉ lệ Mặt Trăng/Trái Đất = √(9,81/1,62) ≈ 2,46 — học sinh thấy rõ bằng mắt.
- **Lúc đang cầm, g không làm gì cả.** Vị trí vật = delta tay thuần túy (§1); không có độ võng, không có giới hạn tốc độ theo khối lượng, không có rung tay khi cầm vật "nặng". Đổi preset lúc đang cầm: vật trên tay không nặng thêm/nhẹ đi, không rơi chậm hơn — vì nó chưa rơi. Chỉ khi buông mới thấy khác biệt. Đây là hành vi đúng của mô hình hiện tại (không có haptic), nhưng là điểm cần dạy: "cầm" trong sim là di chuyển hình học, "nặng" chỉ đọc được qua dụng cụ đo (xem §5.2).

### 5.2 Đòn bẩy WF-08 không đổi vì g triệt tiêu 2 bên — đúng, và là bài kiểm tra tốt nhất cho preset

- `MechanicsSolver.solve` (MechanicsSolver.ts:43, 86–88): `F_trái = m_trái·g`, `F_phải = m_phải·g`, `M = F·d`; `isLeverBalanced ⇔ |M_trái − M_phải| ≤ 1e-4`. g là thừa số chung 2 vế nên **đòn bẩy thăng bằng hay không không đổi theo preset** — chỉ giá trị mô-men tuyệt đối đổi theo g. Học sinh đổi sang Mặt Trăng: đòn bẩy vẫn thăng bằng, lực kế lò xo (F = m·g, MechanicsSolver.ts:66–77, k = 50 N/m) chỉ còn ~1/6, cân điện tử vẫn chỉ khối lượng (g) như cũ (massNetG không qua g). Đây là bộ ba đọc số phân biệt đúng: **cân → không đổi, lực kế → đổi theo g, đòn bẩy → thăng bằng không đổi**. Vòng tài liệu/S-9 nên dùng đúng bộ ba này làm bài kiểm tra hiểu g, thay vì chỉ nói "vật rơi chậm hơn".
- **Tay cầm vật nặng có cảm nhận khác nhau theo preset không? Không — và không nên bịa ra.** Không có dữ liệu khối lượng trong đường tay (`HandSessionGrab` không có trường khối lượng; `applyGrabDelta` không nhận khối lượng), không có haptic, không có giới hạn tốc độ theo vật. Một vật mẫu 66 g và một bình 500 g di chuyển bằng tay giống hệt nhau ở mọi preset — đúng vật lý về mặt "di chuyển hình học không phụ thuộc khối lượng khi đã thắng trọng lực", nhưng **sai cảm giác** so với tay thật (tay thật mỏi hơn khi cầm nặng, và ở Mặt Trăng thì đỡ mỏi hơn). Đề xuất: KHÔNG thêm "cảm giác nặng giả" (không có haptic thì mọi cách giả đều dạy sai — ví dụ làm vật nặng đi chậm hơn sẽ dạy "vật nặng rơi chậm hơn", sai hẳn). Thay vào đó, cho cảm nhận khác nhau qua **dụng cụ đo, không qua tay**: khi đang cầm vật có khối lượng, panel hiện F = m·g live theo preset (đọc từ solver), để học sinh "thấy nặng bằng số" thay vì "thấy nặng bằng tay". Đây là hướng duy nhất trung thực với mô hình hiện tại (xem §7, P5).

### 5.3 Kẽ hở thời gian rơi — dt kẹp 0,05 s làm rơi chậm lại trên máy yếu

- `stepHandDrop`: `dt = min(0,05, dtMs/1000)` (handSession.ts:995–1000). Trên máy yếu rAF 10 fps, dt thật 0,10 s bị kẹp còn 0,05 s — **đồng hồ rơi chạy bằng một nửa thời gian thật**: vật rơi chậm gấp đôi mà không phải do g. Trên máy 15 fps (nấc bỏ khung của HAND-02), rơi chậm ~1,3 lần. Lỗi này trộn lẫn với hiệu ứng preset Mặt Trăng (rơi chậm 2,46 lần) — học sinh trên máy yếu có thể "thấy Mặt Trăng" ngay cả khi đang ở Trái Đất. Sửa: tích lũy thời gian thừa thay vì vứt (sub-step tối đa 2 bước 0,025 s), hoặc kẹp dt ở 0,10 s kèm cảnh báo. Test khóa: mock rAF 10 fps, assert thời gian rơi từ 0,35 m ≈ 0,27 s ± 10% ở g Trái Đất (xem §7, T5). Mức chắc chắn: cao (đọc trực tiếp dòng kẹp).

---

## §6. Va chạm — gần như không có luật nào trong lúc cầm và lúc rơi

### 6.1 Có gì rồi (duy nhất 3 chỗ, đều chỉ chạy lúc buông)

1. **Kẹp mép bàn theo bbox** (`clampToBench`, benchMath.ts:106+): mép bbox không vượt mép bàn; chỉ kẹp XZ, không phải va chạm.
2. **R10 — chỗ đáp trống** (`findFreeBenchLanding`, gauzeSnap.ts:218–288): hình chữ nhật song song trục + khe hở 5 mm, 8 hướng, bước 1 cm, tối đa 30 cm; đường đi không cắt ngọn lửa đang cháy; bỏ qua chính vật rơi, vật ẩn, vật trên kệ, vật con gắn vào chính vật rơi (`collectBenchObstacles`, gauzeSnap.ts:311–352). Chỉ tính **lúc tạo session rơi**, không tính lại trong lúc rơi.
3. **Verdict dock** (ống đong / gắn lại / lưới — handSession.ts:460–538, `checkHandRedock` ở viewport): snap vật vào tâm dock hợp lệ, thắng R10.

### 6.2 Vật cầm CÓ xuyên qua vật khác / bình / kệ không — CÓ, ở mọi chỗ ngoài 3 luật trên

- **Lúc cầm:** không có kiểm tra nào. Vật đang cầm đi xuyên qua vật khác trên bàn, xuyên qua thành bình, xuyên qua mặt kệ (chỉ cần Y tay < 0,138 m khi đi qua vùng kệ là vật "đi xuyên" tấm kệ), xuyên qua đèn cồn đang cháy. `applyGrabDelta` + `clampToBench` không biết vật khác tồn tại. Học sinh có thể "cầm" một cốc đi xuyên qua một cốc khác rồi buông xuống — lúc buông R10 mới đẩy ra chỗ trống (hoặc không đẩy được nếu hết 30 cm, xem §3.2). Đây là lỗi sư phạm nặng thứ hai sau mất-tay-lơ-lửng (đã sửa ở V26/GĐ1): **mô phỏng dạy rằng vật rắn đi xuyên nhau được**, trong khi bài học về thể tích/vật rắn thì ngược lại.
- **Lúc rơi:** không có va chạm trên đường rơi. `handFreeLanding` chốt lúc tạo session; nếu một vật khác di chuyển vào đường rơi trong ~0,3 s đó (tay kia, chuột, reconcile), không tính lại. Hai vật buông gần nhau cùng lúc (2 drop session đồng thời) có thể chốt cùng một chỗ đáp — mỗi session tính vật cản từ `instances` lúc tạo, vật đang rơi kia vẫn ở vị trí cũ trong instances nên không tính là vật cản của nhau. Chồng vật lúc đáp là có thể xảy ra, không chỉ trên lý thuyết.
- **Rider trên ray quang / vật trên đĩa cân:** có luật riêng ngoài đường tay (ray quang không cho rider chồng nhau, LabViewport3D.tsx:7049; đĩa cân xếp vật không chồng, :6730) — nhưng đường tay không gọi các luật đó lúc cầm; chỉ lúc dock/redock mới qua `checkHandRedock`. Cầm một rider đi xuyên qua rider khác trên cùng ray là làm được bằng tay, không làm được bằng chuột (chuột có luật riêng) — **tay và chuột không cùng luật va chạm**, học sinh đổi công cụ thì đổi vật lý.

### 6.3 Cần thêm luật nào — thứ tự rẻ trước, đắt sau

1. **(Rẻ, làm trước) Cảnh báo, không chặn:** bóng đáp (ghost) đỏ + hint 1 lần khi vật đang cầm chồng lên vật khác ở cùng cao độ (dùng đúng `rectsOverlap` + footprint đã có trong gauzeSnap.ts:143). Không đổi vị trí vật — chỉ cho học sinh thấy "chỗ này không đặt được". Dùng lại đúng hàm R10 đã có, không viết luật mới.
2. **(Vừa) Chặn xuyên kệ + xuyên thành bình lúc cầm:** mặt kệ là mặt phẳng đã biết (y = 0,138, Z ≤ −0,40): vật đang cầm không được đi từ trên kệ xuống dưới kệ (hoặc ngược lại) mà không đi vòng qua mép kệ — kẹp Y tối thiểu 0,138 khi Z trong vùng kệ và đang ở trên kệ, hoặc đơn giản hơn: cấm đáp/kéo qua mặt phẳng kệ. Tương tự, vật đang cầm không đi xuyên thành bình đang chứa vật khác (dùng footprint + chiều cao bình đã có trong `checkHandRedock`). Chỉ chặn ở tầng logic (commit), tầng trực quan đi theo (không cho trực quan đi xuyên rồi logic kéo về — bài học §1.4).
3. **(Đắt, để sau) Va chạm đầy đủ lúc cầm:** đẩy trượt (slide) vật đang cầm dọc theo vật cản thay vì chặn đứng; va chạm trong lúc rơi (tính lại R10 mỗi tick thay vì một lần lúc tạo session). Chỉ làm khi (1)–(2) đã đo được học sinh còn xuyên vật thường xuyên (M3 ghi "số lần vật đi xuyên vật khác trong 10 lần thử" — hiện chưa có mục đo nào cho va chạm).

---

## §7. Đề xuất hướng sửa vật lý thao tác (thứ tự + test khóa)

Thứ tự theo "sai sư phạm nặng trước, rẻ trước": P1–P3 sửa cảm giác tay thật lần 2 đã báo; P4–P5 sửa số đo; P6 là luật mới.

| # | Sửa | Vì sao trước | Test khóa (script verify, fixture thuần, không cần camera) |
|---|---|---|---|
| P1 | **Tầng trực quan dùng đúng `grabAnchor`** — viewport damp vật đang cầm về `applyGrabDelta(anchor)` thay vì `heldPoint` thô; truyền anchor qua `hand-grab-state` (hiện chỉ có `heldInstanceId`) | §1.4: vật nhảy tâm tới 20 cm lúc cầm + nhảy về lúc buông — ứng viên số 1 cho "cầm nắm gặp khó" mà script V46 không bắt được (script chỉ khóa logic) | T1: chụm lệch tâm 15 cm → assert Object3D logic (vị trí commit) và vị trí trực quan (hàm tính đích damp) chênh < 1 cm trong suốt lần cầm; buông → assert không có bước nhảy > 1 cm giữa vị trí trực quan lúc buông và vị trí logic lúc landed |
| P2 | **Vật còn gắn: trực quan không đi theo tay quá 6 mm** — khi `pullState` là `'attached'`/`'pull-intent'`, damp trực quan về vị trí dock (hoặc hiện dây neo đàn hồi), chỉ cho đi theo tay sau khi tách (≥ 3 cm) | §1.2(i): mắt thấy vật đã rời cha từ 6 mm, logic vẫn gắn tới 3 cm — dạy sai "kéo ra rồi buông thì vật tự về" | T2: kéo vật gắn 2 cm rồi buông → assert trực quan không rời cha quá 6 mm trong lúc kéo; kéo 4 cm → assert undock + vật theo tay; buông ở 2 cm → assert vật ở yên trong cha, không tạo drop session |
| P3 | **Bóng đáp hiện điểm đáp THẬT (đã tính drift + R10), không hiện điểm dưới tay** — ghost disc di chuyển tới `handFreeLanding` (hoặc tâm verdict) ngay khi tay di chuyển; nếu điểm đáp lái > 5 cm khỏi điểm dưới tay thì ghost đổi màu + 1 hint | §3.2(1): R10 lái tới 30 cm — "rơi tại chỗ" là sai khi điểm gốc bị chiếm; học sinh phải thấy trước vật sẽ đáp đâu | T3: buông trên chỗ đã có vật → assert ghost = điểm R10 đã chốt (không phải XZ tay); buông trên chỗ trống → assert ghost = XZ tay ± 1 cm; buông trên kệ → assert ghost ở y = 0,138, Z = −0,450 |
| P4 | **Điểm buông lấy ở lúc xác nhận xong, không lấy `releaseStartPoint`** — phát `'release'` với điểm tay hiện tại (hoặc trung bình cửa sổ 100 ms); rút commit logic 100 ms → 50 ms sau khi có số M6 (đã đề xuất ở file nguyên nhân gốc §2.3) | §4: vật bắt đầu rơi cách tay tới 10 cm; §1.1: logic lết tới 10 cm mỗi nhịp commit | T4: giả lập tay 1 m/s, pinch vượt 0,45 rồi giữ 100 ms → assert điểm rơi cách điểm tay lúc phát release < 2 cm; assert commit-position trong lúc kéo nhanh không chậm hơn 50 ms sau vòng sửa (kèm số M6) |
| P5 | **Trọng lực: dạy qua dụng cụ đo, không qua tay** — khi đang cầm vật có khối lượng, panel hiện F = m·g live theo preset (đọc solver, không bịa haptic); test bất biến đòn bẩy + bộ ba cân/lực kế/đòn bẩy (xem §5.2) | §5.2: tay không có cảm giác nặng theo preset; bịa cảm giác nặng sẽ dạy sai "vật nặng rơi chậm hơn" | T5a: đổi preset Trái Đất → Mặt Trăng giữa lúc rơi → assert thời gian rơi từ 0,35 m tăng ×2,46 ± 10%; T5b: đòn bẩy thăng bằng ở cả 3 preset, mô-men tuyệt đối đổi theo g; T5c: rAF 10 fps → assert thời gian rơi không chậm hơn 10% (sửa dt kẹp §5.3: sub-step thay vì vứt thời gian thừa) |
| P6 | **Va chạm: cảnh báo trước, chặn sau** — (a) ghost đỏ + hint khi vật đang cầm chồng vật khác (dùng `rectsOverlap` đã có); (b) chặn xuyên mặt kệ lúc cầm; (c) tính lại R10 mỗi tick rơi thay vì một lần lúc tạo session | §6: vật xuyên nhau được là lỗi sư phạm nặng còn mở; (a) rẻ, dùng lại code đã có | T6: cầm vật đi xuyên qua vật khác ở cùng cao độ → assert ghost đỏ + hint 1 lần; buông 2 vật cùng lúc vào cùng ô → assert 2 điểm đáp khác nhau (không chồng); cầm vật xuyên mặt kệ → assert Y không đi qua 0,138 m khi Z trong vùng kệ |
| — | **Kẽ hở A4 còn sót** (gộp vào vòng xoay gần nhất, không mở vòng riêng) | §2.2: mất tới 9° khi đích xoay biến mất giữa phiên | T7: xoay 150 ms rồi xóa đích → assert yaw logic = yaw lúc xóa (commit góc cuối trước khi xóa `rotate`) |

### Đo thực cần user làm (bổ sung cho nhóm M1–M6 của Phiên 14 — chỉ phần vật lý, không lặp lại M1/M2/M4/M5/M6)

- **M3-bổ sung (cầm nắm + di chuyển, 10 lần):** mỗi lần ghi thêm: (i) vật có nhảy tâm lúc chụm không (vật "nhảy" về tay hay ở yên — kiểm §1.4); (ii) kéo vật gắn ra 2 cm rồi buông, vật có "nhảy về cha" không (kiểm §1.2); (iii) số lần vật đi xuyên qua vật khác/bình trong lúc kéo (kiểm §6); (iv) buông trên chỗ đã có vật, vật đáp đúng chỗ buông hay trượt sang chỗ trống (kiểm §3.2).
- **M-g (trọng lực, 5 phút, không cần học sinh):** cầm một vật lên cao 0,35 m, đổi preset Mặt Trăng rồi buông → vật rơi chậm hơn rõ không; đổi preset giữa lúc rơi → thời gian rơi có đổi ngay không; đòn bẩy WF-08 ở 3 preset có giữ thăng bằng không.
- **Không cần đo lại:** thời gian rơi ở g Trái Đất trên máy khỏe (công thức `stepDrop` đã khóa bằng script); ngưỡng tách/gắn lại 3 cm/1 cm (đã khóa V30a); thứ tự ưu tiên dock 5 tầng (đã khóa V29/V31/V33/V36/V46).

### Những gì KHÔNG nên sửa (ghi rõ để vòng sau không "sửa cho nhất quán")

- Đừng thêm quán tính xoay / spin-down khi buông (§2.4) — góc đóng băng lúc buông là đúng.
- Đừng thêm "cảm giác nặng giả" theo khối lượng/preset (§5.2) — không có haptic thì mọi cách giả đều dạy sai.
- Đừng bỏ `grabAnchor` để trực quan và logic "khớp nhau" (§1.4) — bỏ offset làm vật nhảy tâm ở cả hai tầng.
- Đừng nới ngưỡng tách 3 cm hay bán kính cầm 20 cm để "dễ cầm hơn" khi chưa có số M3 — 2 ngưỡng này là ranh giới sư phạm (tách nhầm vs cầm nhầm), không phải núm chỉnh cảm giác.

---

## Phụ lục — Bảng hằng số vật lý thao tác (đọc từ code, không đo)

| Hằng / luật | Giá trị | File:dòng |
|---|---|---|
| `STANDARD_GRAVITY_MPS2` | 9,80665 m/s² | LabEnvironmentEngine.ts:273 |
| Preset Mặt Trăng / Sao Hỏa / Sao Mộc / Vi trọng lực | 1,62 / 3,71 / 24,79 / 0,001 | LabEnvironmentEngine.ts:289–310 |
| Biến `gravityMps2` min/max | 0 / 20 m/s² | LabEnvironmentEngine.ts:361–367 |
| `applyGrabDelta` | vật = vị trí lúc chụm + delta tay | handMath.ts:473–484 |
| Commit vị trí vật đang cầm | thưa 100 ms | handSession.ts:667–675 |
| Neo lại grab khi mất `move` | > 400 ms | handSession.ts:678–688 |
| Cao tối đa tay nâng vật | 0,35 m | handMath.ts:41 (`HAND_MAX_HEIGHT_M`) |
| Kẹp tốc độ tay | 1,0 m/s XZ, 0,6 m/s cao | handMath.ts:301–302 |
| Tách / gắn lại / ý định kéo | 3 cm / 1 cm / 6 mm | handMath.ts:1405–1409 |
| Kẹp vận tốc buông | ngang ±0,5 m/s, dọc ±1,0 m/s | handMath.ts:312–314 |
| Tắt dần quán tính τ | 0,15 s → trôi tối đa ~7,5 cm | handMath.ts:314; handSession.ts:1000–1012 |
| Xác nhận buông / nắm đặt / grace mất tay | 100 ms / 100 ms / 300 ms | handMath.ts:306–308 |
| `stepDrop` | Euler bán ẩn, dt kẹp 0,05 s trong `stepHandDrop` | handMath.ts:187–199; handSession.ts:995–1000 |
| Mặt đáp: bàn / kệ / lưới / đĩa cân / móc lực kế / trong ống | 0 / 0,138 / 0,093 / 0,068 / 0,025 / 0,016 m | handSession.ts:499–538, 1115–1150 |
| R10 tìm chỗ trống | bước 1 cm, tối đa 30 cm, khe hở 5 mm | gauzeSnap.ts:218–288 |
| Xoay: vùng chết / kẹp / xác nhận / bán kính đích / dấu | 1° / ±3°/khung / 100 ms / 0,20 m / −1 (chưa xác minh) | handMath.ts:1507–1519 |
| Góc tới SLB / PRM | 0–85° / 20–70°, làm tròn 1° | handSession.ts:549–575 |
| Trực quan dẫn vật cầm | damp λ=14 về `heldPoint` thô | LabViewport3D.tsx:6383–6395 |
| Trực quan damp yaw xoay | λ=36 về `targetYawRad` | LabViewport3D.tsx:6445–6458 |
| Settle loop bỏ qua vật đang cầm | — | LabViewport3D.tsx:5843–5846 |
| Reconcile kệ: xếp X theo lưới + thu nhỏ tượng trưng | scale 0,28–0,52; Y 0,138; Z −0,450 | App.tsx:1732–1757 |
| Đòn bẩy WF-08 | `M = m·g·d`, g triệt tiêu 2 bên | MechanicsSolver.ts:43, 86–88 |
