# BÁO CÁO AI TỔNG QUAN — Hội đồng AI cải tiến OpenLab 3D, Phiên 01

**Ngày đánh giá:** 2026-11-27 (chiều, sau GĐ5)
**Phạm vi:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–25 + Iron Man GĐ1–GĐ5)
**Trạng thái hệ thống lúc đánh giá (theo parent đã kiểm chứng, tôi không chạy lại battery):** tsc 0, build 0, 66/66 script verify exit 0, battery 3.049 PASS, 0 FAIL, 3 SKIP (KaTeX CSS tsx), chunk chính 991.425 B (trần 1.048.576 B, dư 57.151 B / ~5,5%).
**Tài liệu đã đọc:** điều lệ `HOI_DONG_AI_OPENLAB.md` (§1.1), `HAND_ROADMAP_IRONMAN.md` toàn bộ, `HAND_GD1_AVATAR_GRAB.md`, `HAND_GD2_DEPTH.md`, `HAND_GD3_TWO_HANDS.md`, `HAND_GD4_PERF.md`, `HAND_GD5_PULL_APART.md`, `HAND_GD5_ROTATE.md`, `HAND_GD5_ROTATE_PULL_DESIGN.md`, `INTL_VONG29_HAND_DROP_LANDING.md`, `INTL_VONG26_HAND_DEPTH_DESIGN.md` (phần đầu), `Ke_hoach_cai_tien_OpenLab3D.md` (đối chiếu C-01..C-25), `.src/index.html` của lộ trình chuẩn quốc tế v2 (đối chiếu INT-0..INT-4), `GOAL.md` của goal. Đối chiếu code thật tại mọi điểm nghi ngờ (không đoán từ doc).

**Lưu ý về `INTL_VONG31_AUDIT_DESIGN.md`:** nhiệm vụ giao cho tôi ghi bản thiết kế Vòng 31 "CHƯA có — không chờ nó", nhưng trong lúc tôi làm việc file này đã xuất hiện trong repo (419 dòng, design-only, chưa sửa code). Tôi đã đọc nó và **tự kiểm chứng độc lập từng phát hiện A1–A4 của nó bằng code thật** (số dòng tôi trích dưới đây là số dòng tôi tự đọc được, có chỗ lệch nhẹ so với V31). Kết luận của tôi trùng với V31 ở cả 4 phát hiện — đó là đồng thuận độc lập, không phải sao chép. V31 §10 về tài liệu lỗi thời tôi cũng kiểm chứng được một phần (GOAL.md — xem GHI CHÚ 11).

**Kết luận tổng thể trước:** hệ thống **nhất quán ở tầng quyết định đã chốt và tầng hạ tầng tay** (mapping, grab, degrade, zoom, mirror, calibration đều được thực thi đúng như doc), nhưng có **01 lỗ hổng chức năng nghiêm trọng** làm tay không hoàn thành được WF-11 (A1), cộng 03 lỗi nhất quán thành phần mức nên sửa (A2–A4) đều nằm ở giao nhau giữa các vòng (đường thả tay × lưới, `nearest()` × kệ, xoay × reconcile, rơi × xoay). Không có mâu thuẫn nào ở tầng guard/solver/trọng lực/GUM do các vòng tay gây ra. Điều kiện dừng §3 của điều lệ **chưa đạt**: còn 01 phát hiện nghiêm trọng làm được ở local.

---

## NGHIÊM TRỌNG

### 1. Tay không đặt được cốc/bình lên lưới → WF-11 s1 không làm được bằng tay

- **Vị trí:** `src/App.tsx` `startHandDrop` (:2705–:2900, capture `inst` tại :2705; chuỗi verdict tại :2721–:2795); đối chiếu `src/three-runtime/LabViewport3D.tsx:7151–7185` (`evaluateLabDockingTarget`, đường chuột) và `src/three-runtime/gauzeSnap.ts:68–95` (`computeGauzeSnapTarget`).
- **Bằng chứng code thật:** `startHandDrop` chỉ hỏi 2 verdict — verdict dock ống đong Vòng 16 (`handVerdict`, :2721–:2753, chỉ khi `kind === 'specimen'`) và verdict gắn lại Vòng 30a (`handRedock`, :2755–:2765, chỉ khi `!handVerdict`) — rồi rơi vào R10 (`if (!handVerdict && !handRedock)`, :2775). **Không có verdict lưới nào.** Trong khi đó đường chuột kiểm tra snap lưới trước bench fallback qua `computeGauzeSnapTarget` (lưới visible + không trên kệ + archetype vật thuộc `GAUZE_SNAP_VESSEL_ARCHETYPES` gồm `beaker-250`, `erlenmeyer-flask`, `porcelain-dish`, `graduated-cylinder` — `gauzeSnap.ts:50–55` — + XZ < 0,05 m → đáp tại `[gauzeX, 0,093, gauzeZ]` + slot `'on-gauze'`, `GAUZE_SURFACE_Y_M = 0,093` tại :46, `GAUZE_SNAP_XZ_THRESHOLD_M = 0,05` tại :48). R10 thu vật cản qua `collectBenchObstacles` (`gauzeSnap.ts:308+`, dùng tại :369/:430) — GRD visible trên bàn là vật cản (chân đế 0,096 m) — nên cốc bị trượt sang chỗ trống bên cạnh lưới và đáp xuống bàn y = 0.
- **Hành vi đúng:** học sinh cầm cốc bằng tay, đưa lên trên lưới (XZ < 0,05 m của tâm lưới), buông → vật đáp đúng mặt lưới y = 0,093 + dock `'on-gauze'` qua `handlePhysicalDockInteraction`, y hệt chuột. Sau đó cơ chế follow Vòng 23/25 (kéo lưới đi → vật rơi tìm chỗ trống; xóa lưới → fail s1g) áp dụng như cũ. Thả lệch > 5 cm → R10 như cũ.
- **Vì sao nghiêm trọng:** WF-11 là workflow thí điểm của cả kéo rời (Vòng 30a) lẫn đường thả tay, và s1 của nó bắt buộc cốc trên lưới (đáy cốc y ∈ [0,085, 0,100] mới pass s1k; y = 0 → fail s1h). Học sinh chỉ dùng tay (không chuột) **không thể hoàn thành WF-11 dù làm đúng mọi thao tác** — lỗ hổng chức năng, không phải cảm giác. Chuột vẫn làm được nên không phải blocker toàn hệ thống, nhưng là điểm nghẽn lớn nhất của tính năng tay sau GĐ5. Đây cũng là chỗ duy nhất tôi thấy đường tay **thua đường chuột về mặt chức năng** (mọi verdict khác — ống đong, gắn lại — tay đã parity với chuột).
- **Đề xuất sửa (mức tổng quan, chi tiết để AI Kỹ thuật quyết):** thêm **verdict lưới** vào chuỗi đáp của `startHandDrop`, vị trí sau verdict gắn lại và **trước R10** (bắt buộc trước R10 vì R10 coi GRD là vật cản). Thứ tự mới: **verdict ống đong > verdict gắn lại > verdict lưới > R10 > hành vi cũ**. Tái dùng `computeGauzeSnapTarget` thuần đã có (không viết hàm mới), vòng rơi đáp tới cao độ dock 0,093 m theo đúng mẫu `redockDockY` của Vòng 30a rồi gọi `handlePhysicalDockInteraction` slot `'on-gauze'` ở nhánh `landed`. Kèm script verify riêng (thả BKR trên tâm lưới → y = 0,093 + `'on-gauze'` + s1k pass; lệch 4 cm snap / 6 cm không snap; lưới trên kệ/ẩn → không snap; hồi quy Vòng 29/30 + gauze-snap + follow).

---

## NÊN SỬA

### 2. `nearest()` cầm được vật trên kệ và vật ẩn — trái thiết kế

- **Vị trí:** `src/App.tsx:2543–2572` (`nearest()` trong `handleHandEvent`, dùng chung cho `grab` và `tap`).
- **Bằng chứng code thật:** vòng lặp `for (const inst of scene.instances)` không lọc `inst.visible` và không loại `attachmentSlot === 'shelf'`. Trong khi vật trên kệ **có trong `scene.instances`** (`App.tsx:1441` tạo instance kệ với `attachmentSlot: 'shelf'`; reconcile nhánh kệ tại :1765–1791 kéo vật về đúng chỗ kệ mỗi lần reconcile). Điểm tay tới được Z = −0,435, cao tới 0,35 m (mapping GĐ1) → khoảng cách 3D tới vật trên kệ có thể ≈ 0,02 m, trong bán kính cầm 0,20 m → chụm gần kệ là cầm được vật trên kệ. Hậu quả: trực quan theo tay nhưng logic giật về kệ; buông → `startHandDrop` thả xuống bàn nhưng `attachmentSlot` vẫn `'shelf'` → reconcile kéo về kệ; toast "Đang cầm …" gây hiểu lầm. Vật ẩn (`visible === false`) cũng nằm trong `scene.instances` (nhiều chỗ reconcile lọc `!i.visible`, vd :2174, :2299, :2465) → tay có thể "cầm" vật không nhìn thấy. Trái thiết kế GĐ5 §2.3 ("vật trên kệ — Không xoay") và tinh thần GĐ1 ("chỉ vật trên bàn"); `decideRotateTarget` nhánh bench đã loại kệ/vật gắn đúng, nhưng `nearest()` thì không — **cùng một quy tắc lọc, hai nơi làm khác nhau**.
- **Hành vi đúng:** chụm gần vật trên kệ / vật ẩn → không cầm được (toast "Tay chưa chạm thiết bị nào" như khi không có vật trong tầm). Chỉ vật visible trên bàn (kể cả vật con đang gắn — kéo rời cần cầm được vật con) mới cầm được.
- **Đề xuất sửa:** thêm 1 điều kiện lọc trong `nearest()` (`!inst.visible` và `attachmentSlot === 'shelf'` thì bỏ qua, cùng mẫu các filter reconcile đã dùng); nhánh cầm lại vật vừa buông (`handLastReleasedRef`, :2558–2570) kiểm tra cùng điều kiện trước khi trả về (vật có thể đã bị đưa lên kệ bằng chuột sau khi buông). Kèm test: fixture có vật kệ trong tầm 0,02 m + vật bàn xa hơn → trả vật bàn; chỉ có vật kệ → null; vật ẩn trong tầm → null.

### 3. Xoay vật con `inside-vessel` đang cầm bị reconcile nuốt — tay ảo nhấp nháy, phiên xoay vô ích

- **Vị trí:** `src/hand-tracking/handMath.ts` `decideRotateTarget` nhánh holding (:1520–1530); `src/App.tsx:2087–2100` (reconcile nhánh `'inside-vessel'`).
- **Bằng chứng code thật:** nhánh holding chỉ kiểm 2 điểm chụm < 0,20 m quanh tâm vật cầm, **không kiểm `attachedToInstanceId`**; trong khi nhánh bench (:1536–1545) loại rõ vật gắn + vật trên kệ ("Vật con đang gắn … KHÔNG BAO GIỜ là đích") — lại một quy tắc, hai nơi làm khác nhau. Reconcile `'inside-vessel'` ghi đè mỗi lần: `positionM: [vX, vY + subY, vZ]`, `rotationRad: [0, vRotY, 0]` (yaw của cha, :2095–2099). Hệ quả: tay 1 cầm nhiệt kế đang cắm trong cốc, tay 2 chụm vào → đích xoay là nhiệt kế → viewport damp `rotation.y` trực quan theo delta, App commit yaw 100 ms/lần → reconcile ghi đè về yaw của cốc → góc xoay không bao giờ chốt, nhiệt kế nhấp nháy suốt phiên xoay. Guard không bị ảnh hưởng (không guard nào đọc yaw vật con) — chỉ lỗi trực quan + phiên xoay vô ích.
- **Hành vi đúng:** cầm vật con đang gắn + chụm tay 2 → **không bắt đầu xoay** (tracker về idle, không phát `'rotate'`). Xoay cốc (vật cha) thì nhiệt kế xoay theo qua reconcile — đã đúng từ Vòng 30b (R3). Lưu ý chỉ slot `'inside-vessel'` bị nuốt yaw; `balance-pan` / `caliper-jaws` / `dynamometer-hook` reconcile chỉ ghi đè `positionM` (App.tsx:1997–2031, 2033–2075, 2102–2125), không chạm `rotationRad` → xoay vật trên cân / vật kẹp / quả nặng vẫn chốt yaw bình thường, không cần loại.
- **Đề xuất sửa:** nhánh holding của `decideRotateTarget` trả `null` khi `held.attachedToInstanceId !== null && held.attachmentSlot === 'inside-vessel'` (ghi chú rõ vì sao chỉ loại slot này). Không đổi reconcile, không đổi panel. Kèm test: cầm THM đang gắn trong BKR + 2 điểm chụm trong 0,20 m → null; cầm BKR trên cân → trả BKR; cầm THM đã tách → trả THM.

### 4. Buông trong lúc xoay làm mất góc cuối — SLB lệch giữa yaw hình và `incidentAngleDeg` (ước lượng ≤ ~9°)

- **Vị trí:** `src/App.tsx` `startHandDrop` (capture `inst` tại :2705; `dropStep` ghi `rotationRad` tại :2861) và `commitHandRotation` (:2900–2943); `src/components/hand-tracking/HandCameraPanel.tsx:703–710` (thứ tự phát sự kiện trong cùng tick).
- **Bằng chứng code thật:** `dropStep` ghi vị trí mỗi khung bằng `handleUpdateInstanceTransform(instanceId, [dropX, y, dropZ], inst.transform.rotationRad)` (:2861), trong đó `inst` là **snapshot đã capture lúc bắt đầu rơi** (:2705). `commitHandRotation` ghi yaw qua `handleUpdateInstanceTransform` + ghi `incidentAngleDeg` (SLB/PRM) qua `setScene` riêng — `setScene` là cập nhật bất đồng bộ (React batch). Panel phát `'rotate-end'` **trước** `'release'` trong cùng tick (nhánh xoay :703–707 chạy trước máy trạng thái ý định từng tay và `deliver()` ở sau), nên khi `'release'` được xử lý ngay sau `'rotate-end'`, `scene.instances` trong closure vẫn là bản **trước** commit cuối → `startHandDrop` capture yaw cũ → `dropStep` ghi đè yaw cũ mỗi khung → **góc cuối từ `'rotate-end'` bị mất**. Với SLB/PRM, `incidentAngleDeg` được ghi qua `setScene` functional update nên vẫn chốt giá trị mới, còn yaw hình quay về cũ → hai số lệch nhau. Mức lệch ≤ ~9° là **ước lượng** (kẹp ±3°/khung × ~3 khung trong cửa sổ commit thưa 100 ms ở 30 fps), chưa đo bằng tay thật — ghi rõ là ước lượng, không phải số đo. Guard WF-07 đọc `incidentAngleDeg` nên vẫn pass đúng (không sai giả), nhưng hình/số không khớp — mâu thuẫn trực quan sư phạm.
- **Hành vi đúng:** vật đáp xuống với đúng yaw đã tích lũy tới lúc kết thúc xoay; với SLB/PRM, yaw hình và `incidentAngleDeg` khớp nhau (cùng một ΣΔyaw).
- **Đề xuất sửa:** `dropStep` đọc `rotationRad` từ ref live giữ `instances` mới nhất (cùng mẫu `handCylinderVerdictRef` / `handlePhysicalDockInteractionRef` đã dùng trong file) thay vì `inst` đã capture; chỉ đổi nguồn đọc yaw trong vòng rơi, không đổi luật rơi/quán tính/R10. Kèm test: xoay SLB tích lũy 30° rồi buông trong cửa sổ kết thúc xoay → yaw chốt 30° (±1°) **và** `incidentAngleDeg` khớp; hồi quy rơi thường yaw không đổi.

### 5. Thứ tự ưu tiên lúc đáp đã là 4 tầng trong code nhưng comment trong code + doc thiết kế vẫn ghi 3 tầng — dễ làm sai vòng sau

- **Vị trí:** `src/App.tsx:2767–2772` (comment trong `startHandDrop`); `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md` §3.5 (dòng ~315).
- **Bằng chứng:** comment tại :2767–2772 ghi "Thứ tự ưu tiên lúc đáp: verdict dock ống đong (Vòng 16) > R10 free landing > hành vi cũ" — **thiếu verdict gắn lại**, trong khi code ngay trên/dưới nó thực thi đúng 4 tầng: `if (!handVerdict)` cho redock (:2756) và `if (!handVerdict && !handRedock)` cho R10 (:2775); nhánh đáp cũng ưu tiên `handVerdict?.centreX ?? handRedock?.centreX ?? curX` (:2853–2855). Doc thiết kế GĐ5 §3.5 cũng ghi 3 tầng "dock verdict > R10 free landing > hành vi cũ" (đúng ở thời điểm viết, trước Vòng 30a tách verdict gắn lại). Doc Vòng 30a §2.7 ghi đúng 4 tầng — nhưng đó là doc vòng làm, không phải doc thiết kế gốc. V31 §7 xác nhận code đúng nhưng không nêu comment/doc lệch này.
- **Hành vi đúng:** mọi nơi ghi thứ tự ưu tiên đều ghi đủ 4 tầng: **verdict ống đong > verdict gắn lại > R10 > hành vi cũ** (và sau Vòng 31 sẽ là 5 tầng nếu thêm verdict lưới — xem phát hiện 1).
- **Đề xuất sửa:** sửa comment App.tsx:2767–2772 + cập nhật §3.5 của doc thiết kế GĐ5 cho khớp code hiện tại. Đây là sửa doc/comment, không chạm hành vi; nhưng xếp NÊN SỬA vì người làm Vòng 31 (thêm verdict lưới) sẽ đọc đúng chỗ này để quyết định vị trí chèn — ghi sai là rủi ro thật, không phải thẩm mỹ.

### 6. `HAND_ROADMAP_IRONMAN.md` đã lỗi thời toàn diện sau GĐ5 — cần cập nhật trạng thái, không viết lại đánh giá

- **Vị trí:** `docs/implementation/HAND_ROADMAP_IRONMAN.md` — header dòng 4; §1.1 bảng hiện trạng; §5 GĐ5; §8.1 checkpoint.
- **Bằng chứng:** header vẫn ghi "LỘ TRÌNH — chưa viết code" và "(v2.5.0 + Vòng 1–25; battery 2.391 PASS)"; §1.1 vẫn ghi "Tay ảo trong sim: CHƯA CÓ", "Cử chỉ 2 tay: CHƯA CÓ", "Suy luận ý định: CHƯA CÓ", "Đo hiệu năng: Thiếu"; §5 GĐ5 vẫn ghi "(chưa thiết kế chi tiết — chỉ khung)" và "Không hứa ngày"; §8.1 vẫn ghi chunk "hiện 973.245 B — biên ~75 KB" trong khi nay là 991.425 B (dư 57.151 B). Đây là tài liệu gốc của cả lộ trình — người mới đọc sẽ tưởng GĐ1–GĐ5 chưa làm.
- **Hành vi đúng:** thêm một khối trạng thái ở đầu doc (ngày cập nhật + GĐ1–GĐ5 đã implement + verify, trỏ sang các doc GĐ1–GĐ5 và Vòng 29/30), không viết lại nội dung đánh giá ban đầu (nó là ảnh chụp thời điểm 2026-11-27 trước khi làm — giá trị lịch sử còn nguyên).
- **Đề xuất sửa:** cập nhật header trạng thái + §5 GĐ5 + §8.1 số chunk/battery hiện tại. Cùng nhóm với GOAL.md (xem GHI CHÚ 11) — nên làm chung một lần cập nhật doc trạng thái, không tách thành vòng code.

---

## GHI CHÚ

### 7. Số dòng tham chiếu trong doc GĐ1/GĐ2 đã trôi sau các vòng GĐ3–GĐ5

- **Vị trí:** `HAND_GD1_AVATAR_GRAB.md` §1.1 (tạo avatar "sau selectionRing (~:4320)", khối per-frame "(~:6211)", refs "(~:2321)"); `HAND_GD2_DEPTH.md` §3.3 (bóng đáp tạo tại `LabViewport3D.tsx:4301`, đặt từ `hc.point` tại `:6287–6290`).
- **Bằng chứng code thật:** file `LabViewport3D.tsx` nay 17.859 dòng; tạo tay ảo nay ở ~:4375/:4422 (theo doc GĐ3 §2.4), khối per-frame tay ở ~:6317+ (theo doc GĐ3), `ghostDisc`/`ghostLine` nay tạo tại :4436–4437 và đặt tại :6396–6399 (tôi tự grep). Các số dòng cũ đúng ở thời điểm viết, đã trôi do GĐ3–GĐ5 chèn code.
- **Hành vi đúng:** doc tham chiếu theo tên symbol/hàm (`poseHandAvatar`, `ghostDisc`, khối per-frame trong `requestRender`) thay vì số dòng tuyệt đối, hoặc cập nhật số dòng mỗi vòng chạm file. Không ảnh hưởng hành vi; chỉ làm chậm người đọc code theo doc.
- **Đề xuất:** đổi quy ước tham chiếu trong các doc vòng sau sang symbol + tên hàm; cập nhật 2 chỗ trên khi có lần sửa doc gần nhất.

### 8. Thiết kế GĐ5 §3.2 về cách dock lại đã bị Vòng 30a thay bằng cơ chế khác — thay đổi đã được ghi trong doc vòng làm nhưng doc thiết kế chưa cập nhật

- **Vị trí:** `HAND_GD5_ROTATE_PULL_DESIGN.md` §3.2 (nói dock lại bằng "slot cũ + đích cũ, vị trí dock cũ đã lưu trong ref lúc chụm") đối chiếu `HAND_GD5_PULL_APART.md` §2.2 (bản làm dùng `checkHandRedock` tại điểm tay — cho phép cắm vào bình khác, không dock nhầm đích cũ khi vật cha đã bị dời).
- **Bằng chứng:** code thật theo bản làm: `src/App.tsx` `requestHandRedockVerdict` + `src/hand-tracking/handRedockCheck.ts` (`checkHandRedock` thuần, 261 dòng) + handler `handleHandRedockCheck` trong viewport. Thiết kế §3.2 và §3.6 (`pullAnchor` tái dùng `grabAnchor.handPoint`) cũng đã được bản làm điều chỉnh có ghi chú (`pullAnchor` cố định, khác `grabAnchor` neo lại khi mất tay > 400 ms — `HAND_GD5_PULL_APART.md` §2.1; `src/App.tsx:2947–2950` comment xác nhận). Đây là **độ lệch đã được ghi lại và có lý do**, không phải drift lặng — chỉ thiếu bước cập nhật ngược vào doc thiết kế.
- **Đề xuất:** ghi một dòng đính chính vào §3.2/§3.6 của doc thiết kế trỏ sang doc Vòng 30a §2.1–2.2. Không đổi code.

### 9. Hai mâu thuẫn từ vựng giữa lộ trình (§2/§5) và thiết kế GĐ5/code — chưa ai ghi lại

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md` §2.2 G8 và §5 GĐ5 đối chiếu `HAND_GD5_ROTATE_PULL_DESIGN.md` D1 (§2) và code.
- **Bằng chứng:** (a) Lộ trình G8 ghi kéo rời là "tay trái giữ, tay phải kéo" (2 tay), nhưng thiết kế GĐ5 + code Vòng 30a làm kéo rời bằng **1 tay** (kéo vật con đang gắn; ngưỡng 3 cm/1 cm đo theo điểm tay — `handMath.ts:1337–1339`). (b) Lộ trình §5 GĐ5 ghi xoay là "xoay vật quanh trục giữa 2 tay", nhưng thiết kế D1 chốt "chỉ xoay quanh trục dọc **Y qua tâm vật**" và code thực thi đúng vậy (`TwoHandRotateTracker` + `commitHandRotation` ghi yaw của vật; viewport damp `rotation.y` của đích). Cả hai đều là cách diễn đạt cũ của lộ trình trước khi thiết kế chi tiết — quyết định đúng đã thắng, chỉ từ vựng cũ còn sót.
- **Hành vi đúng:** lộ trình §2.2 G8 và §5 GĐ5 dùng đúng từ vựng đã chốt ở thiết kế GĐ5 (kéo rời 1 tay; xoay quanh trục Y qua tâm vật).
- **Đề xuất:** sửa 2 câu trong lộ trình khi cập nhật doc trạng thái (phát hiện 6). Không đổi code, không đổi test.

### 10. Ba giới hạn đã biết từ V31 §6 — tôi đồng thuận, có phân biệt mức xác minh

- **B1 — WF-06: xoay thấu kính/màn 90° vẫn pass s3 (guard không đọc yaw).** Cơ sở: thiết kế GĐ5 §2.7 đã ghi "cần mô hình quang học nghiêng — ngoài phạm vi phase cử chỉ". Tôi **chưa tự đọc guard WF-06** trong phiên này nên ghi theo V31 §6 + thiết kế — backlog dài hạn, không phải vòng tay.
- **B2 — Kéo rời 3 cm lật guard khi bầu nhiệt kế vẫn ngập nước.** Cơ sở tôi đã đọc: `HAND_GD5_PULL_APART.md` §3 ghi rõ guard lật theo **trạng thái gắn (ý định lấy ra)**, không theo vị trí bầu; cốc cao ~9,5 cm nên ở 3 cm bầu có thể vẫn ngập. Đã chấp nhận trong thiết kế §3.2; phương án chính xác (tách khi bầu vượt miệng bình) chỉ làm nếu giáo viên yêu cầu. Không sửa.
- **B3 — Tay không rót nước → WF-10 s2 không làm được hoàn toàn bằng tay.** Cơ sở: không có cử chỉ pour cho tay (chuột rót qua slot `'pour-liquid'`); V31 §6 phân tích vòi bình cấp +25 ml/lần sẽ vượt 92 ml nên dock vòi cho tay cũng không giải quyết s2. Tôi **chưa tự kiểm chứng WF-10** trong phiên này — ghi theo V31 §6. Cần thiết kế cử chỉ rót riêng — backlog, không phải Vòng 31.

### 11. `GOAL.md` và space quản lý dự án đã lỗi thời sau GĐ5 (tôi tự kiểm chứng GOAL.md; space thì theo V31 §10)

- **Vị trí:** `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md:13,16–19`.
- **Bằng chứng tôi tự đọc:** dòng 13 vẫn ghi "Vòng 1–16 đã làm + kiểm định xong ở bản sao local (tổng 2.041 test xanh, 0 lỗi, chunk chính 968.197 B); Vòng 6–16 CHƯA đẩy lên GitHub"; mục "Còn chờ" vẫn ghi "Đẩy Vòng 6–16 lên GitHub", "Rubric C-20: chờ user duyệt số" (rubric đã duyệt xong ở Vòng 24, 2026-11-27 ~11:59), "Follow mechanism: chờ user trả lời 6 câu hỏi UX" (Vòng 23 đã làm xong), "INT-11: chờ giáo viên duyệt". Nay đúng phải là: Vòng 1–30 + GĐ1–GĐ5, 3.049 PASS, chunk 991.425 B, 66/66 script; phạm vi chưa đẩy là Vòng 6–30 + GĐ1–GĐ5 (hướng vẫn tạm dừng theo lựa chọn của user). Space "Quản lý dự án OpenLab 3D": theo V31 §10, C-20 vẫn ở trạng thái `doing` và không có mục nào cho Iron Man GĐ1–GĐ5 — tôi **không tự mở space để kiểm chứng**, ghi theo V31.
- **Đề xuất:** cập nhật GOAL.md + space chung một lần với phát hiện 6 (cập nhật doc trạng thái), không tách thành vòng code.

### 12. Các mục còn mở chỉ kiểm được bằng tay thật / máy thật / lab / người ngoài — đã liệt kê đầy đủ, không giấu, không đưa vào vòng local

- Dấu Z tay ảo (landmark z → −z bàn, GĐ1); dấu `n_z` pháp tuyến lòng bàn tay (luật đóng băng chỉ dùng `|n_z|` nên hành vi không bị ảnh hưởng, GĐ2); dấu chiều xoay `HAND_ROTATE_SIGN = -1` (nếu ngược chỉ đổi 1 hằng số, `handMath.ts:1449`); hằng số mapping chưa hiệu chỉnh bằng tay thật (hệ số log 0,63; vùng chết 0,05; nhảy cỡ 25%; `|n_z| ≥ 0,5`; dải tỉ lệ [0,4, 2,5]; ổn định hiệu chuẩn 5%; 3 khung mở lại Z); hiệu chuẩn tay 2 dùng chung `s_ref` của tay 1; cổng 2 tay 40 ms/5 s; cảm giác zoom/kéo/xoay/trượt lúc đáp; β One Euro = 0 chưa tune (`handMath.ts:111`); cổng Web Worker `shouldTryWebWorker` cần số đo máy thật (render < 30 fps VÀ inference > 100 ms VÀ trễ > 250 ms cùng lúc); đo máy trường yếu thật theo checklist GĐ4 §7.
- Cần lab xác nhận (không làm được ở local): bóng đèn SOC 12Ω là giả định mô phỏng; khối lượng/kích thước danh nghĩa của 10 asset mới; module PHM HTML còn orphan (chưa đăng ký) — các mục này có từ trước GĐ1, không do vòng tay gây ra.
- C-24/C-25 (WebXR/AR + phygital) thuộc Giai đoạn 4 của kế hoạch — chỉ khi Giai đoạn 1–3 ổn định, không phải việc local lúc này. INT-40 (dùng thử học sinh thật, đo trước–sau) và INT-41 (đánh giá độc lập bên ngoài) cần người ngoài dự án. INT-11 (bảng đối chiếu chương trình, chờ giáo viên duyệt) vẫn chờ người — xem GOAL.md:19.

---

## KIỂM TRA ĐÃ ĐẠT (nhất quán — ghi để khỏi làm lại)

**Thứ tự ưu tiên lúc đáp — code đúng 4 tầng:** `src/App.tsx:2756` (`if (!handVerdict)` → redock) và `:2775` (`if (!handVerdict && !handRedock)` → R10) thực thi **verdict ống đong > verdict gắn lại > R10 > hành vi cũ**, khớp thiết kế GĐ5 §3.5 sau khi cộng thêm verdict gắn lại của Vòng 30a và doc Vòng 30a §2.7; nhánh đáp ưu tiên `handVerdict?.centreX ?? handRedock?.centreX ?? curX` (:2853–2855). Vật rơi sau tránh chỗ đáp mới của vật rơi trước (instances tại lúc buông — vị trí logic đã chốt, không dùng vị trí hoạt ảnh) — đúng như Vòng 29 §2.5.

**Các quyết định đã chốt — ghi + thực thi nhất quán (tôi tự grep code):**
- Zoom = zoom khung nhìn, không scale vật: `LabViewport3D.tsx:10252–10291` — `handleHandZoom` chỉ dolly camera qua `dollyCameraOffset(..., 1/f, 0,28, 11,5)` + `cameraGoalPosRef`/`cameraGoalTargetRef` (damp λ=10); không có `scale` nào của vật trong handler; tâm tại vật đang chọn, không thì điểm giữa 2 tay. Khớp lộ trình §6.7 + doc GĐ3 §1.
- Mirror kiểu soi gương: `mirrorHandedness` là identity có chủ đích (`handMath.ts:933`, kèm chú thích dài trích tài liệu Hand Landmarker + ghi rõ "ĐIỂM DUY NHẤT được phép đổi"), dùng tại `HandTrackingController.ts:290`. Khớp doc GĐ3 §3.
- Calibration session-only: `s_ref` sống trong `stateRef.sRef` của panel (`HandCameraPanel.tsx:242`, gán tại :413), không ghi storage — grep `sRef` trong panel không thấy `localStorage` nào cho `s_ref`; Vòng 15 data-policy 49 PASS giữ nguyên. Khớp doc GĐ2 §3.1.
- Cổng 2 tay: `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40` (`handMath.ts:941`), cửa sổ 5 s, tối thiểu 30 mẫu; median đúng 40 ms thì không bật (chặt). Khớp lộ trình §4.2 thắng 4 + doc GĐ3 §2.1.
- Ngưỡng kéo rời: `PULL_DETACH_DISTANCE_M = 0,03`, `PULL_REATTACH_DISTANCE_M = 0,01` (`handMath.ts:1337–1339`); máy trạng thái `attached | pull-intent | pulled | free` + `pullAnchor` cố định khác `grabAnchor` (App.tsx:2947–2950 comment). Khớp doc Vòng 30a §1–2.
- `HAND_ROTATE_SIGN = -1` (`handMath.ts:1449`, `rotateDeltaYawDeg` tại :1467: `−Δψ × SIGN` → Δyaw = +Δψ), kèm chú thích "ƯỚC LƯỢNG BAN ĐẦU — PHẢI kiểm bằng tay thật", test khóa hành vi hiện tại. Khớp doc Vòng 30b §3.1/§6.
- Ngưỡng degrade không đổi sau Vòng 29/30 (tôi tự grep): `HAND_DROP_FRAME_MEDIAN_MS = 50` (:209), `HAND_DEGRADE_MEDIAN_MS = 100` (:211), `HAND_ULTRA_DEGRADE_MEDIAN_MS = 150` / `SUSTAIN_MS = 2000` (:1255–1257). Khớp V31 §8.
- Xoay vs zoom vs cầm 2 tay loại trừ nhau bằng pose (xòe/chụm/nắm+chụm) — tôi đọc panel :648–710: nhánh xoay chạy sau nhánh zoom, `'grab'` bị chặn khi đang xoay (`deliver()`, :737), đang cầm thì zoom reset. Khớp doc Vòng 30b §4. Mất tay giữa lúc xoay/kéo: `'rotate-end'` phát trước `'tracking-lost'` trong cùng tick (panel :703–707 trước máy trạng thái) — thứ tự đúng, App commit góc cuối trước khi buông nhẹ.

**Completeness so với lộ trình (đánh giá tổng quan, không phải rà lại từng C):**
- HAND GĐ1–GĐ5: **hoàn tất về mặt code** (tay ảo + cầm 1 tay; chiều sâu + hiệu chuẩn; 2 tay + zoom + cầm 2 tay; mượt + máy yếu; R10 + kéo rời + xoay). Bằng chứng: `verify-vong26` 126, `verify-vong27` 114, `verify-vong28` 66, `verify-vong29` 92, `verify-vong30` 256 — tất cả xanh theo parent kiểm chứng.
- C-01..C-25: Batch 1 (C-01, C-08, C-09, C-10) đã merge main (PR #1 + PR #7); Vòng 1–30 đã xử lý phần lớn các hạng mục còn lại theo từng doc INTL_VONG. Tôi **không rà lại toàn bộ 25 hạng mục** trong phiên này (cần đối chiếu từng C với từng doc vòng — việc cho một phiên rà riêng nếu Điều hành yêu cầu). Những mục còn lại mà tôi thấy rõ từ doc: C-24/C-25 (WebXR/AR — hoãn có chủ đích tới Giai đoạn 4), C-20 rubric đã duyệt (Vòng 24) nhưng space chưa cập nhật, và các mục cần lab/người thật (xem GHI CHÚ 12).
- INT-0..INT-4 (lộ trình chuẩn quốc tế v2): INT-0/INT-1/INT-2 phần lớn đã làm ở local (guard thật 15 workflow, rubric C-20, trọng lực single-source, HAND-01..03 nay là GĐ1–GĐ5); INT-3 (LTI/xAPI/WCAG/i18n/chính sách dữ liệu) đã làm phần lớn ở Vòng 6/7/9/10/12/15/16; INT-4 (INT-40 dùng thử học sinh thật, INT-41 đánh giá độc lập) chưa làm được — cần người ngoài. Lưu ý: PDF lộ trình v2 (§7 HAND-00..03 vẫn ở dạng kế hoạch) nay đã lỗi thời sau GĐ1–GĐ5 — cần bản v3 nếu muốn cập nhật (không thuộc vòng local này).
- G6 (chỉ/point) chưa làm — đúng như lộ trình ghi "phase sau", không phải thiếu sót.

---

## ƯU TIÊN LỚN NHẤT LÚC NÀY (1 mục)

**A1 — Thêm verdict lưới cho đường thả tay (Vòng 31 theo đề xuất của V31 §11).**

Vì: (1) đây là phát hiện nghiêm trọng duy nhất còn lại làm được ở local — nó khóa cả workflow WF-11 đối với người chỉ dùng tay, trong khi mọi verdict khác tay đã parity với chuột; (2) phạm vi nhỏ nhất trong các mục nên sửa — tái dùng hàm thuần `computeGauzeSnapTarget` đã có, chỉ thêm 1 nhánh verdict vào `startHandDrop` + test, không chạm guard/solver/GUM/trọng lực; (3) không có rủi ro hồi quy chéo — chuỗi đáp đã có sẵn 2 verdict cùng mẫu (ống đong, gắn lại) để nối tiếp; (4) A2–A4 tuy thật nhưng đều là lỗi biên/trực quan (cầm nhầm vật kệ, xoay vật con vô ích, lệch yaw ≤ ~9° ước lượng) — không khóa workflow nào. Sau A1, các vòng dự phòng theo thứ tự: Vòng 32 = A2, Vòng 33 = A3, Vòng 34 = A4; cập nhật doc trạng thái (phát hiện 5, 6, 11) làm chung một lần, không tách thành vòng code riêng.

**Điểm bất đồng / lưu ý cho AI Điều hành:** tôi đồng thuận với đề xuất Vòng 31 của bản thiết kế V31 §11 (A1 làm trước) sau khi tự kiểm chứng — không có bất đồng với V31. Điểm duy nhất tôi bổ sung ngoài V31: comment/doc về thứ tự ưu tiên lúc đáp còn ghi thiếu verdict gắn lại (phát hiện 5) — người làm Vòng 31 cần đọc code (:2756/:2775), không đọc comment (:2767–2772), khi quyết định vị trí chèn verdict lưới. Ngoài ra tôi không đề xuất sửa code chi tiết (phần của AI Kỹ thuật) và không kết luận thay Điều hành — báo cáo này chỉ là đánh giá tổng quan.

**Giới hạn của báo cáo này (nói thẳng):** tôi không tự chạy tsc/build/battery (dùng số parent đã kiểm chứng + V31 tự chạy: 66/66 script, 3.049 PASS, chunk 991.425 B); tôi không rà lại toàn bộ C-01..C-25 từng hạng mục; B1/B3 tôi ghi theo V31 §6 + doc thiết kế, chưa tự đọc code guard WF-06/WF-10; mọi số test/chunk trong báo cáo đều lấy từ kết quả chạy thật đã ghi trong doc/parent, các số còn lại (vd ≤ ~9° ở A4) đã ghi rõ là ước lượng.

— AI Tổng quan, Hội đồng AI OpenLab 3D, Phiên 01, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.
