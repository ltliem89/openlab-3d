# Vòng 45 — Toast xoay A3 + KT-12-S-1

**Ngày:** 2026-11-28 · **Phạm vi đóng băng:** Phiên 14 §2.2 (parent đã xác nhận) · **Trạng thái:** đã triển khai + kiểm định ở bản sao local, chưa push.
**Sau V44 (PHM, đã chốt kiểm chứng); trước V46 (vòng tay T1) rồi mới V42.**

## §0. Vấn đề

- **Chặn xoay im lặng (CM-12-S-2 / UD-12-S-1):** học sinh đang cầm vật con gắn trong bình (vd. nhiệt kế trong bình) rồi chụm 2 tay → `decideRotateTarget` trả null (A3, V41) → nhánh `'rotate'` return sớm không hiệu ứng — không toast, không đổi panel, không hint. Học sinh tưởng tay hỏng.
- **KT-12-S-1 (rider bàn quang mồ côi):** rider có `attachmentSlot: 'optical-bench-rail'` + `attachedToInstanceId: null` (tới được khi `benchInstanceId` rỗng lúc lắp ráp) lọt cả 2 nhánh của `decideRotateTarget` — cầm rider rồi chụm 2 tay → bắt đầu phiên xoay, góc bị reconcile nuốt (cùng họ lỗi A3, khác slot).

## §1. A. Code — toast xoay A3 (`src/hand-tracking/handSession.ts`, nhánh `'rotate'`)

Nhánh `'rotate'` nay ở `:776–~:888` (dời +6 dòng do thêm trường state, +32 dòng do khối toast). Cơ chế:

- **Trường state mới** `HandSessionState.lastRotateBlockedNotify: { instanceId: string; atMs: number } | null` (`:145`; khởi tạo `null` ở `createHandSessionState` `:149`). Chỉ notify khi instanceId đổi hoặc sau `rotate-end` / lần chụm mới — **không dùng debounce thuần theo thời gian** (không có `setTimeout` nào trong file).
- **Phân biệt lý do chặn TRƯỚC khi gọi `decideRotateTarget`** (`:804–805`): `blockedByA3 = heldInst !== null && !!heldInst.instanceState.attachedToInstanceId` — gương đúng điều kiện A3 của `decideRotateTarget` (`handMath.ts:1520`). Chỉ toast đúng trường hợp A3; các trường hợp chặn khác giữ im lặng như cũ (không có đích gần, điểm chụm xa vật, rider mồ côi sau KT-12-S-1 — xem §2).
- **Notify 1 lần mỗi lần chụm** (`:813–849`): khi `!target` và `blockedByA3` và `lastRotateBlockedNotify?.instanceId !== heldInst.instanceId` → phát 1 effect `{ kind: 'notify', message: ctx.translateFn('layout.handRotateBlocked', { name: ctx.displayNameOf(heldInst.instanceId) }), level: 'info' }`, đồng thời ghi cờ. Các khung tiếp theo của cùng lần chụm thấy cờ trùng instanceId → im lặng.
- **Reset cờ ở cả 2 điểm xóa `rotate`:**
  - Đích biến mất giữa chừng (`:872`): `state: { ...nextState, rotate: null, lastRotateBlockedNotify: null }`.
  - `'rotate-end'` (`:890–901`): reset ở cả nhánh thường (`:900`) **và nhánh early-return khi `!rot` (`:896–897`)** — điểm này đặc tả Phiên 14 chỉ nói "reset ở rotate-end" mà không nói rõ: chụm bị chặn A3 thì không có phiên xoay nào (`state.rotate` vẫn null) nên `rotate-end` đi vào early-return; không reset ở đó thì lần chụm sau vào cùng vật bị chặn notify sai. Đây là chỗ sửa bắt buộc để test "chụm lại cùng vật sau rotate-end → notify lại" pass.
- **Không sửa logic A3** (`handMath.ts:1520` giữ nguyên điều kiện, chỉ thêm điều kiện slot ở §2). Không thêm loại effect (union `HandSessionEffect` đã có `notify` ở `:277`; App xử lý ở `App.tsx:2751`).

**Câu toast** (đủ 3 phần, vi + en đồng bộ, viết rõ "xoay VẬT") — key `layout.handRotateBlocked` (`src/i18n/vi.ts:319`, `src/i18n/en.ts:313`):

- vi: "‘{name}’ đang gắn trong bình nên không xoay VẬT được — tay bạn đang cầm vật con, không phải cầm bình. Buông ‘{name}’ ra rồi cầm bình để xoay"
- en: "‘{name}’ is attached inside a vessel, so this OBJECT cannot be rotated — you are holding the child object, not the vessel. Release ‘{name}’, then hold the vessel to rotate it"

**Kiểm tra `notify()` sẵn có (không xây hệ thống toast mới):** toast từ App đi vào hàng đợi Z2 của viewport (`LabViewport3D.tsx:12233` — toast là 1 mục trong overlay của khung 3D, nơi học sinh đang nhìn tay); TTL `info` = 4000 ms (`OverlayStack.tsx: TOAST_TTL_MS.info = 4000`) — giữ đủ 3–4 giây; hẹn giờ do App quản lý, không phụ thuộc trạng thái tay nên không biến mất ngay khi thả tay. Tối đa 2 toast cùng lúc (Vòng 19).

**Giới hạn đã biết:** panel chỉ phát sự kiện `'rotate'` khi tracker xoay đang ở trạng thái `'rotating'` và có delta góc khác 0 (`HandCameraPanel.tsx:695–702`) — tức toast hiện khi học sinh bắt đầu **vặn** 2 tay, không hiện khi chỉ chụm 2 tay giữ yên. Giao thức đo D-46 phải nói "chụm 2 tay rồi vặn" (xem §5). Từ "bình" trong câu toast theo đúng ví dụ đóng băng của đặc tả (trường hợp chuẩn là vật trong bình); với vật gắn không phải bình (vd. rider trên ray) thì toast không phát — trường hợp đó im lặng theo §2, nên từ "bình" không bao giờ sai trong ngữ cảnh toast này.

## §2. B. KT-12-S-1, phương án (a) — 2 nhánh nằm ở hàm nào

**Kết luận sau khi grep lại (không sửa theo trí nhớ từ biên bản): 2 nhánh của KT-12-S-1 nằm trong `decideRotateTarget` (`src/hand-tracking/handMath.ts:1510–1563`), KHÔNG nằm trong 2 nhánh `'grab'`/`'tap'` của `applyHandEvent`.** Bằng chứng:

- Đặc tả gốc Phiên 12 §1.2 viết đúng tên biến của `decideRotateTarget`: nhánh holding `if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;`, nhánh chưa cầm `if (c.attachmentSlot !== 'bench') continue;` — trong `applyHandEvent` không có biến nào tên `held` hay `c` (2 nhánh đó dùng `target`).
- Nhánh `'grab'` (`handSession.ts:564–609`) ĐÃ có điều kiện slot ở `:587–590`, nhưng đó là `isAttachedAtGrab` để tính trạng thái kéo rời (pullState), không phải guard đích xoay — rider mồ côi (attached null) vẫn được cầm như vật tự do ở đó, và đó là hành vi cầm, không phải lỗi xoay.
- Nhánh `'tap'` (`:747–766`) không có kiểm slot nào, nhưng nó chỉ chọn instance / mở modal mạng lưới — không bao giờ gọi `decideRotateTarget`, nên thêm kiểm slot ở đó không sửa được lỗi xoay (và sẽ đổi hành vi chọn vật con đang gắn, ngoài phạm vi).
- Hậu quả Phiên 12 mô tả là hậu quả **xoay** ("cầm rider trên ray rồi chụm 2 tay → bắt đầu phiên xoay, góc xoay bị reconcile nuốt") — chỉ `decideRotateTarget` quyết đích xoay.

**Sửa (phương án (a), net 0 dòng — địa chỉ `:1520` không dời):**

- Nhánh holding (`:1520`): `if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;` + comment 2 dòng viết lại tại chỗ.
- Nhánh chưa cầm (`:1540`): `if (c.attachmentSlot !== 'bench') continue;` — thay đúng 1 dòng check `'shelf'` cũ (vì `'shelf' !== 'bench'` nên luật mới bao luôn `'shelf'`; comment ghi rõ). Check `attachedToInstanceId` ở `:1539` giữ nguyên.
- Comment đầu hàm (`:1495–1509`) viết lại tại chỗ, cùng số dòng: luật mới là "slot gắn khác `'bench'` (kể cả khi `attachedToInstanceId` null) không bao giờ là đích xoay".

**Test mới trong script V41 (§1, Tests 4–6, theo KT-08-S-1):** rider `optical-bench-rail` + attached null → null ở cả 2 nhánh; hồi quy rider mồ côi + vật top-level → chọn vật top-level; nhánh chưa cầm khóa bởi 1 check tĩnh mới, nhánh holding khóa bởi 2 check A3 gốc (chuỗi điều kiện đã cập nhật kèm slot ở V45 — cùng việc KT-08-S-1 bắt cập nhật script khóa khi đổi chuỗi khóa). Gộp vào V41 không làm script khó đọc (thêm 1 khối 20 dòng vào §1) nên không đổi sang script khác.

## §3. Tập `dockToBench` đầy đủ (rà soát KT-13-S-6)

Blueprint lắp ráp bàn quang (`src/App.tsx:4967–5005`, 7 asset):

| Asset | `dockToBench` | Vai trò |
|---|---|---|
| OLP-0001 (đèn) | true | rider |
| FOB-0001 | true | rider |
| OPT-0001 (thấu kính) | true | rider |
| SCR-0001 (màn) | true | rider |
| OBN-0001 (bàn quang) | false | bàn, không phải rider |
| PSU-0001 (nguồn) | false | đặt cạnh bàn |
| LBX-0001 (hộp đèn) | false | đặt cạnh bàn |

Đúng **4 rider** (OLP/FOB/OPT/SCR) = true, 3 asset còn lại = false — không có asset `dockToBench` thứ 5 ngoài 4 rider. Hai chỗ tạo (`:5048–5053` nhánh existing, `:5087–5092` nhánh tạo mới) đều gán `attachmentSlot: spec.dockToBench ? 'optical-bench-rail' : 'bench'` kèm `attachedToInstanceId: spec.dockToBench ? benchInstanceId || null : null` — slot `'optical-bench-rail'` + attached null tới được khi `benchInstanceId` rỗng (rider tạo trước OBN). Repair pass (`:5099–5116`) chỉ sửa `attachedToInstanceId` (= `benchInstanceId || null`) cho đúng 4 assetId rider khi slot là `'optical-bench-rail'` — chỉ **đọc** `attachmentSlot` ở điều kiện (1 lần), không ghi lại slot. V45 không sửa repair pass (phương án (a) đã chọn chặn ở guard xoay thay vì ép bất biến ở pass).

## §4. Test khóa — script mới `scripts/verify-vong45-rotate-toast.ts`

- §1 reducer (qua `applyHandEvent` thật, `translateFn` thật với bảng vi đã nạp): cầm nhiệt kế trong bình → chụm xoay 10 khung → đúng 1 notify (kèm tên vật + đủ 3 phần + "xoay VẬT"); `rotate-end` → reset; chụm lại cùng vật → notify lại; đổi vật đang cầm → notify lại với instanceId mới; đích biến mất giữa phiên xoay → reset cờ + chụm lại báo lại; 3 trường hợp chặn khác im lặng (chưa cầm + không đích gần; cầm vật top-level + điểm chụm xa; cầm rider mồ côi); bản en đồng bộ qua `translate('en', …)`.
- §2 KT-12-S-1 + `dockToBench`: 2 điều kiện slot trong `handMath.ts`, check `'shelf'` riêng đã gộp, bảng blueprint 4 true / 3 false + thứ tự 7 asset, repair pass đúng 4 rider + chỉ sửa 1 trường.
- §3 harness + i18n: key `layout.handRotateBlocked` thay đúng `{name}` ở vi+en; test KT-12-S-1 nằm trong script V41; sub-run V44/V43/V41/i18n bằng exit 0 + FAILED == 0.
- §4 doc + GOAL/roadmap lên số V45 + ma trận giữ 46/46.

## §5. Mục doc

- GOAL.md: "Vòng 1–41 + V43 + V44 + V45 (V42 có thiết kế, triển khai sau V46)" (không viết "Vòng 1–45" trơn, vì V42 chưa triển khai); battery 80/80; chunk 1.003.993 B; thêm mục V45; backlog: V45 xong → V46 → V42 (Phiên 14 §2.2/§2.3).
- Roadmap: battery 80/80, chunk 1.003.993 B, ngoặc :4 có V45.
- **D-46 nay có ngày đo:** đo cùng buổi D-27/D-23–D-28 sau V45; giao thức hỏi học sinh **nói lại bằng lời của mình** vì sao không xoay VẬT (không chỉ tick "đã hiểu"), ghi nhận cả hai đường đạt: nói được vì sao HOẶC tự buông vật con ra rồi xoay bình. Lưu ý: học sinh phải **chụm 2 tay rồi vặn** (toast chỉ hiện khi bắt đầu vặn — xem §1).
- **Câu dặn miệng cho giáo viên trong tiết đầu dùng tay (chỉ ghi ở doc này, không sửa file guide):** "Xoay bằng 2 tay: nếu học sinh đang cầm vật gắn trong bình (vd. nhiệt kế trong bình) rồi chụm 2 tay thì app không xoay và hiện dòng giải thích — đó là hành vi đúng, không phải tay hỏng. Dặn học sinh thả vật con ra rồi xoay bình."

## §6. Bảng đếm dòng chạm

| File | Dòng chạm |
|---|---|
| `src/hand-tracking/handSession.ts` | +45 (trường state +6, nhánh rotate +32, đích biến mất +2, rotate-end +5; factory 0) |
| `src/hand-tracking/handMath.ts` | 10 dòng sửa tại chỗ, net 0 (comment đầu hàm ~6, comment + điều kiện holding 3, dòng slot nhánh chưa cầm 1) |
| `src/i18n/vi.ts` | +2 (comment + key `handRotateBlocked`) |
| `src/i18n/en.ts` | +2 (comment + key `handRotateBlocked`) |
| `scripts/verify-vong41-a3.ts` | +20 (Tests 4–6 + 1 check tĩnh nhánh chưa cầm; 2 check A3 gốc cập nhật chuỗi tại chỗ) + 2 dòng sửa (§2 battery 80/80) |
| `scripts/verify-vong40-n2.ts` | 2 dòng sửa (§6 battery 80/80) |
| `scripts/verify-vong43-solver.ts` | 3 dòng sửa (§2 battery + §3 meta-check V40/V41 80/80) |
| `scripts/verify-vong44-phm.ts` | 5 dòng sửa (§4 roadmap 80/80 + chunk + V45) |
| `scripts/verify-vong45-rotate-toast.ts` | mới, 491 dòng (§1 34 check + §2 19 check + §3 11 check + §4 17 check = 81 check — xem §7) |
| `docs/implementation/INTL_VONG45_ROTATE_TOAST.md` | mới, 119 dòng |
| `../goals/.../GOAL.md` | +1 (mục V45) + 4 dòng sửa (tiêu đề, dòng tổng, backlog, mục đẩy) |
| `docs/implementation/HAND_ROADMAP_IRONMAN.md` | 2 dòng sửa (:3 battery/chunk + V45, :4 +V45) |
| `docs/implementation/RUNBOOK_DAY_VONG6_45_LEN_GITHUB.md` | 1 dòng sửa tại chỗ (:314 bỏ dấu ngoặc — xem §9) |
| **Tổng** | **709 dòng chạm / 13 file** (680 dòng thêm mới + 29 dòng sửa tại chỗ) |

## §7. Kiểm chứng

- Script V45 `scripts/verify-vong45-rotate-toast.ts`: **81 PASSED, 0 FAILED, 0 SKIPPED, exit 0** (lần chạy 4 — log `hidden_files/v45-run4.log`). Phân bố: §1 34 + §2 19 + §3 11 + §4 17 = 81.
- Chạy lại trực tiếp: V44 **66/0**, V43 **85/0**, V41 **53/0**, i18n **260/0/1** (1 SKIP đã biết: KaTeX CSS cần window).
- V40 chạy trực tiếp sau sửa runbook (xem §9): **78/0** (log `hidden_files/v40-after-runbook-fix.log`).
- tsc exit 0; build exit 0; chunk chính `dist/assets/index-DerDFklL.js` = **1.003.993 B** (+518 B so với V44; dưới ngưỡng báo động 1.030.000 B; dưới trần 1.048.576 B).
- Battery toàn bộ: **80/80 script exit 0, 0 FAIL** (log `hidden_files/battery-v45-parent-run.log`).
- Số dòng: script V45 491 dòng; doc V45 xem §6 (đếm cuối sau khi điền §7).

## §8. Kiểm trigger (điều lệ §6)

- (a) 0 địa chỉ chuẩn dời: không chạm `App.tsx` (không sửa file này ở V45); `case 'commit-slot'` vẫn `:2709`, reconcile `if` vẫn `:1733`; `handMath.ts:1520` giữ nguyên dòng (chỉ sửa nội dung điều kiện tại chỗ, net 0 dòng trước đó). — **KHÔNG kích hoạt.**
- (b) 0 địa chỉ chết mới phân biệt: check `'shelf'` riêng trong `decideRotateTarget` được gộp vào luật slot (cùng 1 dòng, không phải địa chỉ chết mới); không xóa hàm/tham chiếu nào. — **KHÔNG kích hoạt.**
- (c) Mục doc có tên đầy đủ (`INTL_VONG45_ROTATE_TOAST.md`). — **KHÔNG kích hoạt.**
- **Kết luận: trigger KHÔNG kích hoạt.** Không kéo vòng doc đầy đủ lên sớm.

## §9. Ghi chú

- Không chạm: logic xoay (`decideRotateTarget` ngoài 2 điều kiện slot, `HAND_ROTATE_SIGN`), guard, solver, rubric, KT-04+KT-05, N-5b, cử chỉ kệ, tài liệu giáo viên (trừ câu dặn miệng §5), mapping tay, zoom, push/pull xoay khung nhìn.
- App.tsx không sửa ở vòng này nên quy tắc "mọi sửa ở App.tsx trước :2784 phải net 0 dòng" không phát sinh.
- Điều kiện dừng/hoãn không gặp: notify phát được từ reducer qua effect `notify` sẵn có (không cần state phiên chụm ở App); 2 nhánh KT-12-S-1 xác định được bằng grep (xem §2).
- **Sửa kề bên phạm vi (doc, 1 dòng — không phải code V45):** file runbook của làn deploy `RUNBOOK_DAY_VONG6_45_LEN_GITHUB.md:314` chứa chuỗi V40 trong ngoặc đơn — vi phạm quy tắc từ V43 (không bao giờ viết V40 trong ngoặc đơn vào doc sống). Hậu quả: script V40 fail đúng 1 check grep chuỗi đó (đếm được 2 thay vì 1) → dây chuyền V41 52/1 → V43 83/2 → V44 63/3 → script V45 lần chạy 2 chỉ đạt 78/3 (lần chạy 1 trước khi file runbook xuất hiện vẫn 81 check với 9 lỗi chỉ do lỗi cắt blueprint trong test). Đã sửa: bỏ dấu ngoặc quanh V40 tại :314 (không đổi nghĩa câu); grep chuỗi đó trong doc sống về đúng 1 điểm, V40 về 78/0. Quy tắc này cần nhắc lại cho các làn viết doc song song — mọi file `.md` mới trong `docs/implementation/` (trừ `hoi-dong/` + doc V40) đều phải tránh chuỗi đó (kể cả khi trích dẫn lại lỗi này trong doc — như chính bullet này).
