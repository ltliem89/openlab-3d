# Vòng 33 — A2: tay không cầm vật trên kệ / vật ẩn + đổi slot khi buông xuống bàn (đóng N-5a)

**Ngày:** 2026-11-27 · **Quyết định:** Hội đồng Phiên 03 §3 (Vòng 33 = A2 + N-5a
+ một mục doc có tên) · **Phạm vi:** chỉ A2 — không N-5b, không A3, không
KT-02, không WF-04/WF-05, không đổi guard/solver/GUM/trọng lực · **Trạng
thái:** đã triển khai + kiểm định xong (local, chưa push — như mọi vòng 6–33)

> **Đính chính + nhãn ảnh chụp (V37):** tài liệu này là ảnh chụp lúc V33 — các
> địa chỉ file:dòng dưới đây đúng ở lúc V33, một số đã dời sau V35/V36. Địa chỉ
> chuẩn hiện hành (đọc thật ở V37): reconcile kệ `App.tsx:1732–1762` (`if`
> :1733, object đóng :1761, `}` :1762); `case 'commit-slot':` :2709;
> `findNearestHandTarget` :294–337; `stepHandDrop` :878; `applySlotPatch` :213;
> wrapper `commitHandSlot` :2560. Range reconcile trong doc đã sửa tại chỗ kèm
> marker "(đính chính V37, lúc V33 là …)"; các địa chỉ khác giữ nguyên số dòng
> lịch sử, tra bảng chuẩn ở doc V37 (`INTL_VONG37_DOC.md` §1).

## 1. Vấn đề (N-5a — Phiên 02 §1.3.4, Phiên 03 §1.3.1/§5.8)

Tay **cầm được vật trên kệ** dù kệ là tầng riêng không nằm trong khung hình
tương tác của tay, và khi buông vật xuống bàn thì `attachmentSlot` vẫn là
`'shelf'` — nhánh reconcile kệ (`App.tsx:1732–1762`, đã xác minh — đính chính V37, lúc V33 là 1730–1756) kéo vật về
kệ ngay sau đó. Học sinh pinch gần kệ → toast "Đang cầm…" giả → vật bật về
kệ: **cầm nhầm**, không phải lỗi guard. Đây là lỗ đầu tiên còn kẹt của mọi
workflow có dụng cụ gợi ý trên kệ (bắt đầu mọi workflow đều phải lấy đồ từ
kệ), nên Phiên 03 chọn A2 làm Vòng 33.

## 2. Sửa gì

### 2.1. `findNearestHandTarget` — lọc vật trên kệ + vật ẩn (cả 2 nhánh)

`src/hand-tracking/handSession.ts:292–335` (địa chỉ mới sau refactor V32 —
**không phải** `App.tsx:2539–2572` như biên bản Phiên 02 ghi sai; xem §5.1):

- Vòng lặp chính (`:305–306`):
  ```ts
  if (!inst.visible) continue;
  if (inst.instanceState.attachmentSlot === 'shelf') continue;
  ```
- Nhánh cầm lại < 300 ms (`:325`): chỉ trả vật vừa buông khi
  `lastInst.visible && lastInst.instanceState.attachmentSlot !== 'shelf'`.

Mẫu lọc lấy đúng từ code có sẵn (`App.tsx:1123` — chuột click:
`.filter((i) => i.visible && i.instanceState.attachmentSlot !== 'shelf')`).
**Không lọc** `inside-vessel` / `balance-pan` — kéo rời Vòng 30a cần cầm
được vật đang gắn (nhiệt kế trong cốc, vật trên đĩa cân). `tap` dùng chung
hàm nên tap lên vật kệ cũng không chọn gì.

Hành vi mới: pinch gần kệ mà không có vật bàn nào trong tầm → nhánh `grab`
trả về null → toast "Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết
bị rồi chụm lại" (`handSession.ts:576`, như khi tay chưa chạm gì) — thất bại
trung thực thay vì cầm nhầm.

### 2.2. `stepHandDrop` — buông xuống bàn thì đổi slot sang `'bench'` (Vòng 33 phần 2)

Nhánh landed trong `stepHandDrop` (`src/hand-tracking/handSession.ts:867`,
khối landed `:957`): khi **không có verdict** và slot hiện tại là `'shelf'`,
phát thêm effect `commit-slot` **trước** `commit-position` trong cùng tick:

```ts
if (!verdict && inst.instanceState.attachmentSlot === 'shelf') {
  effects.push({ kind: 'commit-slot', instanceId, slot: 'bench' });
}
```

Thứ tự bắt buộc: `commit-position` chạy reconcile — nếu slot vẫn `'shelf'`
lúc đó, nhánh kệ (`App.tsx:1733` — đính chính V37, lúc V33 là :1732) kéo vật về kệ; slot đổi trước thì vật ở
lại bàn, và khối scale-restore `[1, 1, 1]` ngay sau nhánh kệ khôi phục tỉ lệ
1:1. **Có verdict thì không đổi slot** — dock effect (`on-gauze` / …) đặt
slot dock đúng, `commit-slot` không chen vào.

Cơ chế effect mới (theo mẫu V32 — reducer thuần, App áp effect):

- `HandSessionEffect` thêm kind `commit-slot`
  (`handSession.ts:261`).
- `applySlotPatch(instances, instanceId, slot)` — hàm thuần mới
  (`handSession.ts:211`): chỉ đổi `instanceState.attachmentSlot` + đặt
  `attachedToInstanceId = null`, giữ nguyên mọi trường khác, không mutate.
- `App.tsx`: wrapper `commitHandSlot` (`:2559`, **không reconcile** — như
  wrapper góc; vị trí ngay sau đó reconcile) + `case 'commit-slot'` trong
  `applyHandSessionEffects` (`:2708`, deps `:2756`).

### 2.3. Không đổi

- Guard/solver/GUM/trọng lực: không chạm.
- KT-02 (rơi "ma" khi cầm lại trong lúc đang rơi): **không sửa** — vòng
  riêng; V33 không làm tệ hơn (drop session vẫn kết thúc lặng lẽ khi
  instance biến mất, không throw).
- N-5b (châm lửa bằng tay): không làm — châm lửa vẫn chỉ là DOM `onClick`,
  không có HandEvent; cần thiết kế riêng (backlog #18).
- A3, WF-04/WF-05, vòng doc đầy đủ: không làm.

## 3. Kiểm định (chạy thật)

Script mới `scripts/verify-vong33-a2-shelf.ts` — **73 PASSED, 0 FAILED**
(harness FakeApp mô hình đúng 2 nhánh App liên quan: reconcile kệ
`App.tsx:1732–1762` — đính chính V37, lúc V33 là 1730–1756 — + scale-restore `[1,1,1]`):

| § | Nội dung | Số check |
|---|---|---|
| §0 | Harness: grab/release/drop 30 tick + shelfSnap + scale-restore | 5 |
| §1 | Lọc vòng lặp chính: vật kệ/ẩn không cầm được; vật bàn xa hơn vẫn cầm đúng; vật kệ gần hơn không lấn vật bàn; lọc đúng theo loại vật + đúng 1 vật | 6 |
| §2 | Nhánh cầm lại < 300 ms: vật vừa buông đã lên kệ → không cầm lại; vật còn trên bàn → cầm lại đúng; quá 300 ms vẫn không trả vật kệ | 5 |
| §3 | Không lọc vật gắn: `inside-vessel` + `balance-pan` vẫn cầm được; tap kệ → không select, tap bàn → select | 4 |
| §4 | Buông vật slot shelf xuống bàn: slot → `bench`, ở lại bàn sau reconcile; **đối chứng** bỏ qua commit-slot → reconcile kéo về kệ; commit-slot đứng trước commit-position cuối, 1 lần, slot bench; place / tracking-lost cũng đổi slot | 11 |
| §5 | Có verdict (lên lưới): không commit-slot, có dock `on-gauze`, y đáp = 0,093 | 4 |
| §6 | `applySlotPatch` thuần: đổi slot + attachedTo null, giữ mọi thứ khác, không mutate, instance lạ → không đổi | 7 |
| §7 | Khóa tĩnh: guard có trong cả 2 nhánh; không lọc inside-vessel/balance-pan; commit-slot reducer→App; wrapper không reconcile; reconcile kệ chỉ khi slot shelf; module thuần (không rAF/setScene/window/document/localStorage) | 16 |
| §8 | Hồi quy: V32 89, V31 54, V30 256, V26 126, V27 114, V28 66, V29 92, hand-tracking 31, V16 cylinder-drop 50, V16 hand-hardening 30, i18n 256/0/2 SKIP | 11 |

Checkpoint đầy đủ:

- `npx tsc --noEmit`: **exit 0**
- `npm run build`: **exit 0**, chunk chính `dist/assets/index-*.js` =
  **997.640 B** < 1.048.576 B (dư 50.936 B; V32: 997.064 B, +576 B)
- Battery: **69/69 script `scripts/verify-*.ts` exit 0, 0 FAIL**
  (kỳ vọng 69 — gồm script mới V33)

## 4. Mục doc bắt buộc có tên (quyết định Phiên 03 §3 — đã làm đủ trong Vòng 33)

1. **Đính chính địa chỉ các file V33 chạm** — ghi trong doc này (§2, §5.1):
   `findNearestHandTarget` ở `handSession.ts:292–335` (không phải
   `App.tsx:2539–2572`); nhánh reconcile kệ ở `App.tsx:1732–1762`
   (đính chính V37, lúc V33 là 1730–1756)
   (xác minh: `if` tại `:1733`, scale-restore `[1,1,1]` ngay sau).
2. **Sửa tuyên bố V31/roadmap** — "WF-11 s1 làm được bằng tay khi dụng cụ
   đã ở trên bàn, đèn đã châm" (không còn "hoàn toàn bằng tay"):
   - Roadmap `docs/implementation/HAND_ROADMAP_IRONMAN.md` §5 dòng 414:
     đã sửa + ghi rõ Vòng 33 đóng N-5a, lấy đồ từ kệ + châm lửa (N-5b) vẫn
     cần chuột.
   - Doc Vòng 31 `docs/implementation/INTL_VONG31_HAND_GAUZE_DROP.md` §4:
     thêm mục "Giới hạn phạm vi (đính chính ở Vòng 33)".
   - Ghi rõ: **A2 chỉ đóng N-5a, không đóng N-5b** — châm lửa bằng tay vẫn
     chưa có.
3. **2 đính chính nhỏ của doc Vòng 32** (quyết định §3 mục 4c–4e — thực tế
   là 3 mục, xem §5.2):
   - `INTL_VONG32_KT01_ROTATE_YAW.md` §6 mục 3: thêm 2 dòng giới hạn bằng
     chứng (harness không kiểm được batching thật của React; sync viewport
     chỉ khóa bằng check tĩnh; không test nào assert Object3D ở đúng yaw).
   - Cùng doc §3.3 đính chính 2: ctx thêm **4** trường (thêm
     `pullRedockVerdict` — bản V32 ghi "3 trường" là thiếu).
   - `INTL_VONG32_ROTATE_RACE_DESIGN.md` §8: gắn nhãn "ảnh chụp lúc thiết
     kế" ở đầu bảng file:dòng (nhiều địa chỉ đã dời sau refactor V32).

## 5. Đính chính quyết định Phiên 03 (ghi rõ — parent kiểm chứng trước khi giao Phiên 04)

### 5.1. Địa chỉ `nearest()` trong biên bản Phiên 02 §4 là địa chỉ chết — V33 dùng địa chỉ mới

Biên bản Phiên 02 §4 ghi `nearest()` ở `App.tsx:2539–2572` và reconcile ở
`App.tsx:1766–1793`. Cả hai đều chết sau refactor V32: `nearest()` đã tách
thành `findNearestHandTarget` trong `handSession.ts` (nay `:292–335`, lúc
quyết định là `:260–295` — đầu hàm dời +32 dòng do `applySlotPatch` + effect
mới chèn phía trên); reconcile kệ đúng là `App.tsx:1732–1762` (`if` tại
`:1733` — đính chính V37, lúc V33 là 1730–1756, `if` tại :1732), không phải `:1766–1793`. Doc này + script V33 §7 khóa địa chỉ mới.

### 5.2. Quyết định ghi "2 đính chính nhỏ của doc V32" nhưng liệt kê 3 mục (4c, 4d, 4e)

§3 mục 4 của quyết định ghi "2 đính chính nhỏ" rồi liệt kê (c) giới hạn
bằng chứng §6, (d) thêm trường ctx thứ 4, (e) nhãn ảnh chụp §8 — thực tế
**3 mục**, đã làm đủ cả 3 (§4 mục 3). Không thiếu mục nào.

### 5.3. Câu V31 "hoàn toàn bằng tay" KHÔNG nằm trong doc V31 — nằm ở roadmap §5 + MEMORY.md

Quyết định §3 mục 4b ghi câu nằm "trong doc Vòng 31" — kiểm tra thực tế:
`INTL_VONG31_HAND_GAUZE_DROP.md` không chứa câu đó (chỉ có "WF-11 s1 làm
được bằng tay" ở §7 checklist, đúng phạm vi hẹp hơn). Câu sai nằm ở roadmap
`HAND_ROADMAP_IRONMAN.md` §5 dòng 414 (đã sửa) và trong MEMORY.md (không
sửa từ vòng này — MEMORY.md do main quản, ngoài phạm vi V33; parent ghi
nhận để sửa khi cập nhật memory). Đã thêm mục giới hạn phạm vi vào doc V31
thay vì sửa một câu không tồn tại ở đó.

### 5.4. Tham chiếu "doc V32 §6.3" không tồn tại

Quyết định §1.3.5 ghi giới hạn bằng chứng "ở §6.3" — doc V32 không có
§6.3; tuyên bố nằm ở **§6 mục 3** (mục "Số liệu đính chính theo Phiên 02").
Đã bổ sung 2 dòng giới hạn bằng chứng tại đúng chỗ đó (§4 mục 3).

### 5.5. Làm rõ phạm vi N-5a — A2 KHÔNG cho tay lấy đồ từ kệ xuống bàn

Lý do §3 mục 1 của quyết định viết "A2 mở khóa bước lấy đồ cho mọi
workflow" dễ đọc nhầm thành "tay lấy được đồ từ kệ". Thực tế A2 làm ngược
lại ở nửa đầu: **tay không cầm vật trên kệ nữa** — lấy đồ từ kệ xuống bàn
vẫn cần chuột (như trước). Cái A2 "mở khóa" là: học sinh không còn kẹt ở
cầm nhầm → vật bật về kệ → không hiểu vì sao; thay vào đó tay báo trung
thực "chưa chạm thiết bị nào", dùng chuột lấy đồ xuống bàn, rồi tay làm
được phần còn lại (khi dụng cụ đã ở trên bàn, đèn đã châm). Muốn tay lấy
được đồ từ kệ cần một thiết kế cử chỉ/động tác lấy đồ riêng — không nằm
trong A2, chưa có trong backlog (đề xuất ghi vào backlog Phiên 04 nếu
muốn làm: "cử chỉ lấy đồ từ kệ bằng tay", cần thiết kế trước như N-5b).

## 6. Chỉ kiểm được bằng tay thật sau merge

- Pinch gần kệ (vật kệ trong tầm nhìn) → không toast "Đang cầm…", chỉ
  toast "Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi
  chụm lại"; pinch vật bàn gần đó → cầm đúng.
- Vật đang cầm bị chuột đưa lên kệ giữa lúc cầm → buông xuống bàn → vật ở
  lại bàn (không bật về kệ), tỉ lệ 1:1.
- Cảm giác: thứ tự commit-slot → commit-position trong cùng tick không
  gây nhấp nháy vị trí/tỉ lệ trên viewport thật (harness chỉ kiểm logic,
  không kiểm frame).
- N-5b vẫn mở: châm lửa bằng tay chưa có — học sinh vẫn phải dùng chuột
  bấm đèn (đúng như tuyên bố đã sửa).

## 7. Tiếp theo (theo backlog Phiên 03)

Vòng 34 = WF-04 ngắn hạn (đổi nhãn + fail trung thực + sửa điều kiện fail
`:385` thành OR + script quét dead-asset toàn bộ guard); Vòng 35 = WF-05
bước 1; sau đó WF-15 (~8 dòng, 3 file), vòng doc đầy đủ (sau V35), N-2,
WF-05 bước 2, A3, KT-02, PHM follow-up, WF-11 (3 vòng nhỏ), WF-01 b.1,
KT-04/05, rubric C-20, guard nhóm 2.1–2.8 + WF-13, S-9/S-10, N-5b (cần
thiết kế trước).
