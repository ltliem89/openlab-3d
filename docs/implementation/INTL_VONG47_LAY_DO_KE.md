# Vòng 47 — Lấy đồ kệ (cầm nắm): chụm cầm thật P1 + dính kệ X+cao + sửa G9/G6/G11/G10 + 3 số HUD

Ngày: 2026-11-28. Phạm vi ĐÓNG BĂNG: Hội đồng Phiên 15 §1.2 hàng V47 +
§9.3 bàn giao. Nguồn: `PT_NGUYEN_NHAN_TAY_THAT_V46.md` (4 nguyên nhân gốc),
`NCKH_TAY_CAM_NAM.md` (7 cửa G6–G13 + test T-1–T-11),
`NCKH_TAY_CHIEU_SAU.md` §3.3/§4/§5.4 (freezeZ + dính kệ X+cao),
`NCKH_TAY_DO_THUC.md` §3.3 (fixture chụm-thật),
`BAO_CAO_NCKH_DIEU_KHIEN_VAT_THE_KHONG_GIAN.md` §2 (hàng Vòng 1),
biên bản Phiên 15 §1.2/§6/§9.3.

## §1. Tóm tắt — vì sao V46 script 95/0 mà tay thật vẫn không lấy được đồ kệ

V46 khóa đúng luật (dải kệ, snap s/sRef = 0,49, pinching, tracker) nhưng
fixture script tự điền s/sRef lý tưởng và tư thế ngón lý tưởng — không qua
điều kiện tay thật. Tay thật test lần 2 vẫn không lấy được đồ kệ vì 4
nguyên nhân gốc (PT): (1) tới kệ cần s/sRef ≤ 0,497 (~121 cm, ngoài tầm
với); (2) cửa pose 'pinch' loại chụm thật (3 ngón cuộn → pose 'other');
(3) cổng 2 tay chập chờn + kẹp zoom; (4) trễ cộng dồn ~300–500 ms qua 5
tầng. V47 sửa đúng điều kiện tay thật: cửa pose P1, dính kệ X+cao (không
cần Z sâu), miễn trừ lọc/kẹp cho bước dính kệ, FreezeZ tách lý do, sửa 4
cửa phụ G9/G6/G11/G10, thêm 3 số HUD còn thiếu. Nghiệm thu bằng đo M3
(Phiên 15 §6) — xem §6.

Thay đổi chính (8 mục phạm vi đóng băng):

1. **P1 — `isGrabPinch()`** (thuần, dùng chung): tỉ lệ chụm < 0,30 + ≥ 1
   trong 3 ngón giữa/áp út/út XÒE + không phải nắm đấm. Nới ở lối vào
   `HandIntentMachine` (trường tùy chọn `grabPinch`, fallback điều kiện cũ
   khi không có), KHÔNG sửa `classifyFingerPose` dùng chung (khỏi nới luôn
   cửa xoay 2 tay). Panel dispatch `pinching`/`pinching2` dùng
   `isGrabPinch` — đồng bộ màu cam khi chụm.
2. **Dính kệ X+cao** (NCKH #3 §4.3): |x − x_vật_kệ| ≤ 0,20 m + cao trong
   dải nới [0,03, 0,32] m + tín hiệu yếu zDepth ≤ −0,15 (tức s/sRef ≤
   0,788, tay ở ≥ ~76 cm) — AND, KHÔNG dùng nhánh OR với lm9.y (OR cho tay
   ở mép trước cao ≥ 0,05 m dính nhầm). Hysteresis thoát: cao ngoài [0,01,
   0,36] hoặc xa cột > 0,30 m hoặc zDepth > −0,05. Biên X vùng kệ |x| ≤
   0,69 m. `benchPointFromHand` thêm `opts: { shelfXs?, wasSnapped?,
   freezeOverridable? }` — có `shelfXs` thì luật mới (kể cả `[]` = kệ
   trống → không dính); không có thì luật cũ V46 (Z sâu) để tương thích
   ngược.
3. **FreezeZ tách lý do** (NCKH #3 §3.3): `DepthTrustTracker.update()`
   trả `{ trusted, reason }`, reason ∈ ok | jump | palm-normal |
   out-of-frame | ratio | invalid, ưu tiên invalid > ratio > jump >
   palm-normal > out-of-frame. Mở lại theo từng nguyên nhân: jump/invalid
   1 khung tốt, palm-normal/out-of-frame 3 khung tốt, ratio ngay khi tỉ lệ
   về trong dải (0 khung). Dính kệ chỉ vượt đóng băng mềm (b)/(c), KHÔNG
   vượt (a)/(d)/(e) — panel tính `freezeOverridable` từ lý do qua helper
   `isDepthFreezeOverridable`; caller cũ không truyền thì mặc định true
   (hành vi V46).
4. **G9 — tap cướp grab**: nhánh `dragging` luôn phát `'release'`, không
   bao giờ `'tap'`; `'tap'` chỉ từ chụm 100–150 ms chưa từng vào dragging
   (sàn tap `HAND_TAP_MIN_MS` = 100 ms — V26 7h giữ nguyên: chụm 50 ms
   không phát gì), và không chạm grab/holding nên không còn vật "dính ma".
   Bỏ dùng `isTap` trong máy (giữ export); bỏ các trường chết
   `grabStartMs`/`grabStartPoint`/`releaseStartMs` (giữ
   `releaseStartPoint` — điểm buông lấy ở đầu cửa sổ xác nhận, G12 không
   thuộc V47).
5. **G6 — điểm tay trễ pha**: hàm thuần mới `stepHandPoint(prev, raw,
   filters, dtMs, nowMs, speedScale)` — đúng đường code panel dùng (kẹp
   delta + lọc One Euro), panel gọi nó, script T-3 cũng gọi nó (test đúng
   đường code thật). Khi snap (raw.z === SHELF_Z_M): bỏ kẹp Z +
   `filterZ.reset()` rồi lọc — điểm tới ngay mặt phẳng kệ. KHÔNG nhảy khi
   rời kệ (xem §5 mục 3).
6. **G11 — kẹp tâm vật cầm**: `clampToBench` thêm tùy chọn `shelfZ` —
   khi true, giới hạn sau (Z âm) thành 0,45 m đúng mặt phẳng kệ (không trừ
   halfZ, vì tâm vật trên kệ reconcile đặt đúng −0,45), phía trước giữ
   0,435 − halfZ; nhánh 'move' chỉ truyền khi điểm tay trong vùng kệ.
   `stepHandDrop`: tick rơi giữa chừng của `drop.shelfLanding` dùng
   `[curX, y, SHELF_Z_M]` (tick landed giữ `[curX, 0,138, −0,450]`).
7. **G10 — vị trí kệ hiển thị**: `findNearest` đo vật kệ theo vị trí HIỂN
   THỊ từ công thức slotX reconcile (`stepX = min(0,16, 1,24/count)`,
   `slotX = (idx − (count−1)/2) × stepX`, Y = 0,138, Z = −0,450), không đo
   vị trí thô đã lưu. Đính chính NCKH #1 (xem §5 mục 1): viewport KHÔNG
   xếp lại kệ lúc render — hiển thị == state đã lưu trong code hiện tại;
   sửa G10 vẫn làm vì phòng thủ + lũy đẳng + đóng cửa sổ pre-reconcile.
8. **2 ứng viên** (NCKH #3 §4.3): vật kệ đo bằng điểm đã dính, vật bàn đo
   bằng điểm thô (`rawPoint` dẫn qua trackHand → `HandIntentInput` →
   `HandIntentEmission` → `HandEvent` 'grab' → `applyHandEvent` →
   `findNearest`); vật kệ chỉ thắng khi gần hơn hẳn ≥ 0,05 m
   (`SHELF_WIN_MARGIN_M`). Không có rawPoint thì đo cả 2 bằng điểm đã cho.
9. **HUD — 3 số còn thiếu + lý do đóng băng Z**: `HandPerfStats` thêm
   `shelfDepthRatio` (s/sRef lúc tay ở kệ), `zoomSpan` (span 2 tay lúc
   zoom), `rotateDepthDiff` (P = d_phải − d_trái, d = ln(s/sRef) từng tay
   — V51 mới dùng P để xoay khung nhìn, V47 chỉ thêm số HUD),
   `depthFreezeReason` (null = Z tin được); `PerfHud` thêm key
   `perf.handExtra` (vi + en), hiện khi có ít nhất 1 số. Ngữ nghĩa "giá
   trị đo cuối" (giữ số cuối, chỉ xóa khi tắt camera). P tính theo nhãn
   handedness (tay phải trừ tay trái).
10. **Panel khác**: prop mới `shelfXs?` (App truyền từ
    `scene.instances` đã reconcile — filter slot 'shelf' → map
    positionM[0] — tại App.tsx:6700, sau :2784 nên không vướng net-0);
    panel giữ qua `shelfXsRef` (mẫu `onHandEventRef`). Phản hồi
    ra-khỏi-khung khi đang cầm: nhánh mất tay > 500 ms chạy bất kể
    intent/lostShown; nhánh `handNoHand` (< 500 ms) giữ guard idle cũ.

Đừng đụng (giữ nguyên): zoom tracker, twist, view-rotation,
guard/solver/rubric, teacher guide, bestD 0,2 m, 100 ms commit + One Euro
beta (trừ miễn trừ lọc/kẹp cho bước dính kệ), `App.tsx` trước :2784.

## §2. Bảng đếm dòng chạm

Quy ước (theo V39): dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa trong-câu
0 dòng mới; khối viết lại tính theo dòng mới.

| File | Dòng chạm | Nội dung |
| --- | --- | --- |
| `src/hand-tracking/handMath.ts` | 457 | Hằng kệ + `isShelfZone`/`isShelfSnapPoint`/`isStillShelfSnapped` 70 + `benchPointFromHand` opts 29 + `isGrabPinch` 29 + `stepHandPoint`/`HandPointFilters` 39 + `HAND_TAP_MIN_MS`/`HAND_PINCH_HOLD_MS` 7 + `PinchStateMachine` hold 1 + máy ý định (interfaces 32 + doc 21 + thân ~90) + `DepthTrustTracker` (type/helper/const/class) 133 + comment V46 6 |
| `src/hand-tracking/handSession.ts` | 122 | `findNearest` 2 ứng viên + slotX hiển thị + `SHELF_WIN_MARGIN_M` 109 + grab kèm `rawPoint` 2 + move `shelfZ` 3 + `stepHandDrop` landPos kệ 8 |
| `src/components/hand-tracking/HandCameraPanel.tsx` | ~170 | Import 5 + prop `shelfXs` 7 + `shelfXsRef` 6 + `shelfSnapped` 3 + `trackHand` viết lại 90 + zoom span 4 + P 9 + intent feed `grabPinch`/`rawPoint` 6 + deliver grab 1 + `pinching` P1 6 + ra-khỏi-khung khi cầm 33 |
| `src/three-runtime/benchMath.ts` | 7 | `clampToBench` tùy chọn `shelfZ` 4 + giới hạn sau 0,45 m 3 |
| `src/three-runtime/perfStats.ts` | 20 | 4 trường HUD mới 12 + giá trị khởi tạo 4 + reset 4 |
| `src/components/panels/PerfHud.tsx` | 34 | State `handExtra` 6 + `setHand` 16 + render `perf.handExtra` 12 |
| `src/i18n/vi.ts` | 2 | Key `perf.handExtra` |
| `src/i18n/en.ts` | 2 | Key `perf.handExtra` |
| `src/App.tsx` | 9 | Prop `shelfXs` cho panel tại :6700 (sau :2784) |
| `scripts/verify-vong47-lay-do-ke.ts` | 907 | Script mới (mục §7) |
| `scripts/verify-vong26-hand-depth.ts` | 12 | 7b tap→release + 9i `.trusted` + mở lại 1 khung (jump/invalid) + lý do + 9k chuỗi gọi panel mới (giữ tổng 126) |
| `scripts/verify-vong46-tay-t1.ts` | 14 | §1 biên dải cao [0,03, 0,32] + §3 chuỗi `pinching` → `isGrabPinch` + §5 tracker `.trusted` + §7 lock 83/83 + chunk 1.008.465 B + tiêu đề V47 (giữ tổng 95) |
| `scripts/verify-vong27-hand-two.ts` | 1 | Tracker `.trusted === false` thay `update() === false` (kiểu trả về đổi ở V47 — xem §5 mục 10; giữ tổng 114) |
| `scripts/verify-vong28-hand-perf.ts` | 1 | Như trên (giữ tổng 66) |
| `scripts/verify-vong33-a2-shelf.ts` | 1 | Check tĩnh `findNearest` sang dạng `isShelf` mới (xem §5 mục 12; giữ tổng 77) |
| `src/hand-tracking/handSession.ts` | 122 + 2 | (thêm 2) comment G10 bỏ literal `App.tsx:1732` → `(khối kệ App.tsx, reconcile từ dòng 1733)` (xem §5 mục 11; không đổi logic) |
| `scripts/verify-vong40-n2.ts` | 2 | Lock battery 83/83 |
| `scripts/verify-vong41-a3.ts` | 2 | Lock battery 83/83 |
| `scripts/verify-vong42-wf05-step2.ts` | 1 | Lock battery 83/83 |
| `scripts/verify-vong43-solver.ts` | 3 | Lock battery 83/83 + meta-check V40/V41 theo chuỗi mới |
| `scripts/verify-vong44-phm.ts` | 3 | Lock battery 83/83 + chunk 1.008.465 B + tiêu đề roadmap V47 |
| `scripts/verify-vong45-rotate-toast.ts` | 4 | Lock battery 83/83 + chunk 1.008.465 B + tiêu đề roadmap V47 |
| `../goals/.../GOAL.md` | 4 | Header + dòng trạng thái lên V47 + battery 83/83 + chunk 1.008.465 B + mục V47 |
| `docs/implementation/HAND_ROADMAP_IRONMAN.md` | 2 | :3/:4 lên V47 + battery 83/83 + chunk 1.008.465 B |
| **Tổng** | **~1.782 dòng / 23 file** | |
| (chưa tính) | doc vòng này `INTL_VONG47_LAY_DO_KE.md` | Ghi chép kiểm chứng, không tính vào dòng chạm triển khai |

Không chạm: `App.tsx` trước :2784 (0 dòng — địa chỉ chuẩn :2709/:1733
nguyên), zoom tracker/cổng 40 ms, twist xoay vật, xoay khung nhìn,
guard/solver/rubric, teacher guide, bestD 0,2 m, 100 ms commit + One Euro
beta (trừ miễn trừ lọc/kẹp cho bước dính kệ), `MA_TRAN_WF_TAY.md` (giữ
46/46, không thêm mục đo mới), `openlab-3d` đã tải.

## §3. Kiểm chứng runtime (script V47)

Script `scripts/verify-vong47-lay-do-ke.ts`: **xem §7** — 8 mục (§1–§8).
Fixture CHỤM-THẬT (3 ngón cuộn, ngón giữa duỗi nhẹ 0,55× — NCKH #1 §2.3
"thường là ngón giữa duỗi nhẹ khi nhón") + xòe-thật + nắm đấm đối chứng;
KHÔNG tự điền s/sRef lý tưởng; fixture đi qua `classifyFingerPose` với
landmark chụm-thật. Quy tắc đỏ-xanh: chạy lần đầu trên code cũ → lỗi
import (export mới chưa có) — đỏ đã xác nhận; sau triển khai mới xanh.

- §1 Cửa pose P1 (9 + 11 biến thể + veto fist): PINCH_CURLED → pose
  'other' + `isGrabPinch` true; FIST → pose 'fist' + `isGrabPinch` false;
  OPEN_REAL → pose 'open' + false; chụm 0-ngón-xòe → false (T-2 dạng
  không-grab); chỉ tay + cái chạm trỏ → true; nắm cái chìa (cái duỗi xa)
  → false; ngón giữa duỗi mạnh 0,9× → pose 'pinch' + true; 11 biến thể
  chỉ-duỗi-1-ngón (giữa/áp út/út × duỗi nhẹ/vừa/mạnh) + 4 biến thể nắm;
  `handAvatarColorHex` giữ 3 màu (cam đặc/cam nhạt/xanh).
- §2 Máy ý định (T-9/G9/tap/T-6/T-10): chụm-thật 150 ms → grab ở t=360
  (vào bằng `grabPinch`, pose chỉ là 'other'); buông sau grab (tổng 350
  ms, đứng yên) → 'release', KHÔNG 'tap'; đầu-cuối grab → cầm cốc kệ,
  release → grab = null, move sau → không effect; chụm 120 ms rồi buông
  (chưa từng dragging) → 'tap', không grab; chụm 50 ms → không phát gì
  (sàn tap 100 ms); 'tap' ở reducer chỉ select-instance, không tạo grab;
  T-6: tỉ lệ nhảy 1 khung → hold reset, grab phát lại sau 150 ms giữ mới
  (t=490); pose flicker 'other' không thoát grab-intent (đã khóa ở T-9);
  T-10: mất tay quá grace 300 ms → tracking-lost đúng t=710, về idle;
  cầm lại vật đang rơi → xóa drop (KT-02 hồi quy).
- §3 Dính kệ X+cao + hysteresis + chống dính nhầm: hằng (SHELF_SNAP_WEAK_Z
  −0,15, COLUMN_TOL 0,20, EXIT 0,30/−0,05/[0,01, 0,36], ZONE_X_MAX 0,69);
  `isShelfZone` biên X 0,69/0,70 + cao 0; dính khi đúng cột + cao 0,138 +
  s/sRef = 0,75 (zDepth −0,18, không cần 0,49); s/sRef = 0,80 → không dính;
  chống dính nhầm (cột/biên X/cao); hysteresis giữ khi zDepth −0,10, thoát
  khi −0,03 / cao 0,37 / xa cột 0,45; dự phòng luật cũ (không shelfXs:
  0,49 dính, 0,75 không); kệ trống `[]` → không dính; vượt đóng băng mềm
  (b)/(c) → dính, cứng (a)/(d) → giữ currentZ; test khóa chống dính nhầm
  đầu-cuối: tay mép sau + cao 0,10 + xa cột → không snap, không cầm.
- §4 FreezeZ tách lý do: ổn định → `{ trusted: true, reason: 'ok' }`;
  nhảy cỡ → 'jump', mở lại sau 1 khung tốt; xoay cạnh → 'palm-normal',
  mở lại sau 3 khung tốt; ra khỏi khung → 'out-of-frame', 3 khung;
  tỉ lệ ngoài dải → 'ratio', mở lại ngay khi về trong dải; NaN →
  'invalid', 1 khung; ưu tiên cứng thắng mềm (nhảy + xoay cạnh cùng lúc
  → 'jump'); mở lại theo slot (A đóng băng không khóa B); `reset()` xóa
  cả lý do; `isDepthFreezeOverridable` chỉ (b)/(c) + 'ok'.
- §5 G6/G10/G11: **T-3 (điều kiện đóng vòng)** — điểm kệ đã snap → qua
  `stepHandPoint` 10 khung → vẫn ở mặt phẳng kệ + `findNearest` chọn đúng
  vật kệ ở khung chụm; đối chứng G6: không miễn trừ thì sau 10 khung Z
  vẫn > −0,40 (chưa tới vùng kệ). T-4: 2 vật kệ ở vị trí thô ±0,32 → hiển
  thị ±0,08; tay ở ô mới +0,08 → chọn đúng cốc B, −0,08 → cốc A. 2 ứng
  viên: tay thô ở cốc bàn → cốc BÀN thắng (biên 0,05 m); tay thô ở nửa sau
  bàn → cốc KỆ thắng; không rawPoint → đo cả 2 bằng điểm đã cho. T-5:
  `clampToBench` thường kẹp tâm cốc sâu 10 cm ở −0,385 (đối chứng),
  `shelfZ` tới −0,450, phía trước vẫn 0,385; cầm cốc kệ, tay ở Z −0,45 →
  tâm vật commit −0,450; tay ngoài vùng kệ (cao 0,35) → vẫn kẹp −0,385;
  buông trong vùng kệ → vòng rơi đáp kệ (dockY = mặt kệ); mọi tick rơi
  đều ở Z = −0,450, y ≥ 0,138, vị trí đáp cuối y = 0,138 (không lơ lửng).
- §6 HUD + panel + App (kiểm tra tĩnh): 4 trường `HandPerfStats` + reset
  về null; `PerfHud` render `perf.handExtra` khi có ít nhất 1 số; key
  vi + en đủ 3 số kệ/zoom/xoay; panel ghi 4 số + `depthLogRatio`; panel
  dùng `isGrabPinch` cho `pinching`/`pinching2`, `shelfXs`,
  `stepHandPoint`, `freezeOverridable`; ra-khỏi-khung không còn guard
  idle/intent chặn khi cầm; App truyền `shelfXs` sau :2784,
  `case 'commit-slot'` vẫn ở :2709; `clampToBench` có `shelfZ`;
  `findNearest` nhận `rawPoint` + biên 0,05 + slotX; move truyền shelfZ;
  tick rơi dùng landPos kệ; `handMath` export đủ hằng/hàm mới.
- §7 Hồi quy sub-run: V46 95, V45 81, V44 66, V43 85, V26 126, i18n 260
  (xem §7 — toàn bộ exit 0).
- §8 Doc + GOAL/roadmap + ma trận: đúng 1 doc INTL_VONG47, không chuỗi
  cấm, nhắc T-3 + M3; chunk tính từ dist/ thực tế; GOAL/roadmap lên V47 +
  battery 83/83 + chunk mới; ma trận giữ 46/46.

## §4. Kiểm trigger điều lệ §6

- (a) Vòng dời code / không đưa được mục doc: KHÔNG — vòng đưa đủ code +
  doc vòng này + cập nhật GOAL/roadmap/ma trận.
- (b) ≥ 2 địa chỉ chết mới / nguyên nhân gốc khác nhau: KHÔNG — 0 địa
  chỉ chết mới; địa chỉ chuẩn App.tsx :2709/:1733 nguyên (script §6);
  `App.tsx` chỉ chạm sau :2784 (prop `shelfXs` tại :6700).
- (c) ≥ 5 tham chiếu sống tới số dòng cũ: KHÔNG — các tham chiếu dòng
  trong doc này đều đo lại sau V47 (xem §1); khóa dòng trong script cũ
  chỉ đổi chuỗi khóa, không đổi số dòng tham chiếu.
- Kết luận: **trigger KHÔNG kích hoạt** — không kéo vòng doc sớm.

## §5. Lệch khỏi thiết kế (kèm bằng chứng)

1. **G10 — đính chính cơ chế hiển thị/logic.** Thiết kế NCKH #1 nói
   "mỗi lần render xếp lại slotX, khác state thô" (lệch tới 0,16 m).
   Kiểm tra bằng code: viewport KHÔNG xếp lại kệ lúc render — nó damp vị
   trí object về `inst.transform.positionM` đã lưu (LabViewport3D
   ~:5848–5850), và mọi `setScene` qua `commitHandPosition`/
   `commitHandYaw` đều chạy `reconcileCumulativeLabMeasurements` — nên
   hiển thị == state đã lưu trong code hiện tại. Tiền đề của NCKH là sai
   về cơ chế. Sửa G10 vẫn làm theo thiết kế (đo theo slotX) vì phòng thủ +
   lũy đẳng trên state đã reconcile, và đóng cửa sổ pre-reconcile
   (`commitHandSlot` KHÔNG reconcile, theo V33 cố ý) + mirror ref cũ. Doc
   ghi trung thực phát hiện này, không tuyên bố sửa một lệch hiển thị/
   logic đang chạy.
2. **Không làm NCKH §3.3.3** (hạ (b) thành cảnh báo để Z chạy trong hành
   trình). Cần số M1 để chỉnh ngưỡng 0,3 (độ nhiễu Z ở vị trí gần nhất) —
   không có trong phạm vi đóng băng; ghi vào đây để V48/V49 cân nhắc.
3. **Không nhảy khi rời kệ** (lệch NCKH §3.3.4, có lý do): nhảy ra sẽ làm
   vật đang cầm teleport ~0,30 m vượt chuyển động thật của tay, vì điểm đã
   bị giữ ở mặt phẳng kệ trong khi zDepth thật của tay chỉ −0,15; rời kệ
   thì glide bình thường qua kẹp+lọc.
4. **P1 loại hình "3 ngón cuộn, 0 ngón xòe".** Đính chính NCKH #8 §3.3:
   fixture "3 ngón cuộn < 0,5×" theo nghĩa đen (0 ngón xòe) là hình P1 cố
   tình LOẠI (không phân biệt được với nắm lỏng — khóa ở T-2 dạng
   không-grab, không phải T-1); T-1 dùng hình nhón thật có ≥ 1 ngón duỗi
   nhẹ theo NCKH #1 §2.3. P2 (chỉ tỉ lệ + veto fist) đã bị loại vì veto
   fist có lỗ ngón cái chìa.
5. **Cửa 2 tay giữ pose cũ** (hạn chế đã biết): `bothPinching` (xoay 2
   tay), cổng zoom `'open'`, `guidePinching` (grab2) vẫn dùng
   `pose === 'pinch'` — không nới theo P1 để khỏi nới luôn cửa xoay 2 tay
   (đúng phạm vi: chỉ nới lối vào `HandIntentMachine` + panel dispatch
   `pinching`). Tay thật chụm kiểu nhón có thể không mở được xoay 2 tay —
   ghi để V51 cân nhắc khi sửa xoay vật.
6. **Tap sàn 100 ms** (`HAND_TAP_MIN_MS`, quyết định V47): chụm 100–150
   ms chưa từng dragging → 'tap'; chụm < 100 ms → không phát gì (giữ
   nguyên V26 7h: chụm 50 ms không phát gì). Ngưỡng trên 150 ms =
   `HAND_PINCH_HOLD_MS` (giữ chụm đủ 150 ms mới grab).
7. **Ưu tiên lý do đóng băng**: invalid > ratio > jump > palm-normal >
   out-of-frame — lý do cứng (khóa lâu) thắng lý do mềm khi cùng fail.
   Hysteresis thoát cao [0,01, 0,36]: trên 0,36 không đạt được qua lm9
   (cao tay bị kẹp tối đa 0,35 bởi `HAND_MAX_HEIGHT_M`) nên test trực tiếp
   `isStillShelfSnapped` với điểm tổng hợp; giữ 0,36 làm biên an toàn.
8. **i18n (K)**: `PerfHud` dùng `toFixed(2)` trần cho 2 số HUD mới →
   `verify-i18n` FAIL 1 (259/1/1) vì luật (K) cấm `toFixed()` ngoài
   `Number()`/`parseFloat()`/`pN`. Đã sửa sang `Math.round(x*100)/100`
   (cả comment cũng không được chứa chuỗi `toFixed()` vì check quét chuỗi
   thô) → i18n về 260/0/1. Thêm key không đổi số check 260 (260 là số
   CHECK).
9. **App.tsx — `shelfXs` từ positionM đã reconcile.** Theo thiết kế, App
   map positionM[0] của vật slot 'shelf' (đã reconcile). Cửa sổ
   pre-reconcile (commitHandSlot không reconcile) được bù bởi G10
   (findNearest đo theo slotX). Không đổi thiết kế.
10. **Đổi kiểu trả về `DepthTrustTracker.update()` làm vỡ V27/V28.**
    V47 đổi `update()` từ `boolean` sang `{ trusted, reason }` (tách lý do
    freezeZ) nhưng chỉ cập nhật V26 + V46; V27 và V28 còn check
    `update(...) === false` → mỗi script fail 1 check, lan qua V32/V33 →
    V43/V44/V45 → V46 §6 fail 3. Đã sửa cả 2 thành `.trusted === false`
    (giữ tổng 114/66, chỉ sửa test, không sửa code sản phẩm). Bài học: khi
    đổi kiểu trả về của hàm dùng chung, grep toàn bộ `scripts/` chứ không
    chỉ script vòng hiện tại.
11. **Comment G10 chứa literal `App.tsx:1732` làm vỡ V34.** Comment
    `findNearest` ghi `(App.tsx:1732–1762)` → chuỗi `App.tsx:1732` xuất
    hiện trong `handSession.ts`, vỡ khóa S-5 của V34 (`!includes(
    'App.tsx:1732')` — V35 dời địa chỉ +1, `if` kệ nay ở :1733). Đã đổi
    comment thành `(khối kệ App.tsx, reconcile từ dòng 1733)`. V34 về
    89/0. (Comment tương tự trong `benchMath.ts:56` không vỡ check nào vì
    V34 chỉ đọc `handSession.ts` — giữ nguyên.)
12. **Viết lại `findNearest` làm vỡ check tĩnh V33.** V33:512 khóa chuỗi
    cũ `if (inst.instanceState.attachmentSlot === 'shelf' &&
    !inShelfZone) continue;`; V47 tách thành biến `isShelf` +
    `if (isShelf && !inShelfZone) continue;` (hành vi giữ nguyên: vật kệ
    chỉ bị bỏ khi tay không ở vùng kệ). Đã cập nhật check V33 sang dạng
    mới (giữ tổng 77 → 77/0). V33 fail 1 check đã lan qua V34 §7 → V39 →
    V40/V41 → V43 (81/4 ở run2) → V44/V45/V46. Run2 của script V47 kết
    thúc 158/4 chỉ vì 4 sub-run này chạy TRƯỚC khi các fix mục 10–12
    được lưu; chạy lại toàn bộ (run3) để xác nhận.

## §6. Nghiệm thu M3 + việc còn lại (đo bằng tay thật)

Điều kiện T-3 (KT) là điều kiện ĐÓNG VÒNG: điểm kệ đã snap → qua kẹp+lọc
10 khung → `findNearest` vẫn chọn đúng vật kệ ở khung chụm — script §5
khóa T-3 (xem §3 §5). T-3 PASS thì V47 xong ở tầng code; M3 (§6 Phiên 15)
chỉ đo được bằng tay thật với học sinh — chưa đo trong vòng này:

- M3: ≥ 40/50 lần (80%) + ≥ 8/10 học sinh đạt trong 3 lần thử đầu, tính
  lần chụm ĐẦU TIÊN; M3-bàn ≥ 45/50; M3a (cầm lên gauze) ≥ 8/10;
  M3-đặt-lên-kệ ≥ 40/50 đặt đúng mặt kệ (y = 0,138 m); 0 vật lơ lửng.
  Ghi tỉ lệ cầm trượt theo loại (tay xanh = pose chưa nhận; cam nhạt =
  chụm đã nhận nhưng chưa chạm vật). Tỉ lệ cầm nhầm ≤ 1/50 (test khóa
  chống dính nhầm ở script §3).
- D0-3 (chụm nhón thật), D0-4 (10 lần M3 nền), D0-5 (tay trái/phải +
  hiệu chuẩn) vẫn chưa có đáp án — dùng fixture landmark chụm-thật tổng
  hợp theo NCKH #8 §3.3, đo lại bằng tay thật ở nghiệm thu.
- D0(a) đã có: median inference 29/49/54 ms, cổng 2 tay mở NGẮT QUÃNG
  ("lúc hiện 1 lúc hiện 2") — V50 đo cổng trước rồi mới quyết (nới cổng
  P2 < 60 ms + toast khi cổng đóng). D0(b) đã có: lật dấu map Z — V49.
- Còn lại cho vòng sau: G13 (đáp kệ chỉ khi điểm buông còn trong vùng kệ)
  → V52; T-8 (G13) và T-11 (kẹp dt rơi) không thuộc V47; T-6 còn lại: tỉ
  lệ nhảy > 0,45 1 khung vẫn reset hold (G8 còn lại, vòng sau); NCKH
  §3.3.3 (hạ (b) thành cảnh báo) → V48/V49 cân nhắc khi có số M1; cửa 2
  tay giữ pose cũ → V51 cân nhắc.
- Test tay thật lần 2 đã cho 2 điểm (đưa vào Phiên 15): (1) chưa xóa được
  dây nối nhầm — cơ chế tháo dây ĐÃ CÓ trong code nhưng không có dòng
  hướng dẫn nào → V54 sửa; (2) tay đến gần camera thì to ra, độ phân giải
  giảm → V49 đo độ nhiễu Z ở vị trí gần nhất trong M1-Z trước rồi mới
  chọn biện pháp.

## §7. Kết quả kiểm chứng

- Script V47 `scripts/verify-vong47-lay-do-ke.ts`: **162 PASSED / 0 FAILED / 0 SKIPPED** (run3, exit 0 — §1–§6 142 + §7 6 sub-run + §8 14; run2 kết thúc 158/4 chỉ vì 4 sub-run V46/V45/V44/V43 chạy trước khi các fix §5 mục 10–12 được lưu, xem §5 mục 12)
  (điền sau lần chạy cuối — §1–§6 đã 139 PASSED / 3 FAILED ở lần chạy
  đầu, cả 3 đều là lỗi test đã sửa: hysteresis cao 0,37 qua lm9 bị kẹp
  0,35; check i18n tìm chuỗi 'perf.handExtra'; check tìm 'shelfZ: true'
  trong khi code truyền `isShelfZone(event.point)`).
- tsc exit 0; build exit 0; chunk chính `dist/assets/index-C1bs4In0.js`
  **1.008.465 B** (+1.600 B so với V42, dưới báo động 1.030.000 B, dưới
  trần 1.048.576 B).
- Battery: **83/83 script verify exit 0, 0 FAIL** (log bền dưới
  `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/hidden_files/`).
- i18n: **260/0/1** (thêm key `perf.handExtra` — 260 là số check, không đổi).
- Địa chỉ chuẩn App.tsx `case 'commit-slot'` :2709 và reconcile `if`
  :1733 nguyên (script §6); chuỗi cấm 0.
