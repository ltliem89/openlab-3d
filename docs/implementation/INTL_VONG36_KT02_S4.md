# Vòng 36 — KT-02 + S-4 mid-fall gộp: vòng rơi không hủy / không kiểm cầm lại + glitch hiển thị mid-fall

**Ngày:** 2026-11-27 · **Quyết định:** Hội đồng Phiên 06 §3 (giữ quyết định Phiên 05 §4 + §1.2.1); parent đã chấp nhận ngoại lệ gộp S-4 vào V36 (cùng 1 hàm `stepHandDrop` + cùng 1 harness + ~5 dòng — ngoại lệ có lý do, không phải tiền lệ) · **Phạm vi:** chỉ KT-02 + S-4 — không WF-15, không N-2, không WF-05 bước 2, không A3, không KT-04/KT-05, không đổi guard/solver/GUM/trọng lực · **Trạng thái:** đã triển khai + kiểm định xong (local, chưa push — như mọi vòng 6–36)

## 1. Vấn đề

### 1.1. KT-02 — vòng rơi không hủy / không kiểm cầm lại

Buông vật rồi chụm lại < 300 ms (cầm lại vật đang rơi) nhưng drop session trong `state.drops` không bị xóa: nhánh `grab` trong reducer không xóa, `stepHandDrop` không kiểm `state.grab`. Vòng rơi "ma" tiếp tục commit vị trí / dock / đổi slot (`commit-slot`) trong lúc vật đang cầm — nay cả lên lưới + đổi slot oan sang `'bench'`; buông 2 vật thì 2 vòng rơi chạy đồng thời theo map. Trạng thái scene sai lặng lẽ, khó tái hiện.

### 1.2. S-4 mid-fall — glitch hiển thị ~200–300 ms (Phiên 05 §1.3.1, phán quyết (ii))

Vật slot `'shelf'` rơi xuống bàn: các tick rơi giữa chừng chỉ phát `commit-position` nên reconcile nhánh kệ (`App.tsx:1733`) tạm kéo vị trí logic về kệ `[slotX, 0,138, −0,450]`; trực quan đọc vị trí logic trong suốt thời gian rơi (LabViewport3D tắt dẫn-theo-tay ngay khi buông) nên vật trượt thấy được về phía kệ ~200–300 ms rồi ở tick landed lại damp ngược về vị trí đáp bàn. Trạng thái cuối sau tick landed vẫn đúng (slot `'bench'`, vị trí đáp bàn, tỉ lệ 1:1); trường hợp biên hẹp — cần chuột đưa vật lên kệ giữa lúc tay đang cầm; không sai guard, không sai điểm.

## 2. Sửa gì

### 2.1. KT-02 (a) — nhánh `grab` xóa drop của vật vừa cầm

`src/hand-tracking/handSession.ts:558` (`applyHandEvent`, nhánh `grab`; xóa ở `:610–615`):

```ts
const nextDrops = { ...state.drops };
delete nextDrops[target.instanceId];
return {
  state: { ...state, grab, drops: nextDrops },
  ...
};
```

### 2.2. KT-02 (b) — `stepHandDrop` bỏ qua/kết thúc drop đang được cầm

`src/hand-tracking/handSession.ts:878` (`stepHandDrop`; kiểm ở `:887–896`, ngay đầu vòng lặp mỗi drop, TRƯỚC mọi commit-position/dock/`commit-slot`):

```ts
if (state.grab?.instanceId === instanceId) {
  const next = { ...drops };
  delete next[instanceId];
  drops = next;
  changed = true;
  continue;
}
```

Đây là lưới an toàn thứ hai — nhánh `grab` đã xóa drop (KT-02a), nhưng mọi đường tạo grab khác (nếu có) cũng bị chặn ở đây.

### 2.3. KT-02 (c) — KHÔNG thêm `cancelAnimationFrame`

Vòng rAF duy nhất tự dừng khi map `drops` rỗng — `App.tsx:2767–2780` (`tickHandDrop` kiểm `Object.keys(s.drops).length === 0` rồi dừng, không lên lịch khung tiếp). Comment ở `App.tsx:2760–2766` đã cập nhật: trước đây ghi "KT-02 là vòng riêng", nay ghi V36 đã sửa KT-02. Không chạm logic rAF. (Đính chính V37: doc viết ":2766–2780" / ":2760–2765" — `tickHandDrop` thật ở `:2767`, comment khối thật `:2760–2766`, xem UD-07-G-4a.)

### 2.4. S-4 phương án A (~5 dòng) — `commit-slot` ngay tick rơi đầu tiên, chỉ 1 lần

`src/hand-tracking/handSession.ts:979–984` — nới điều kiện `shelfLanding` (bỏ `res.landed`, thêm cờ `!drop.shelfSlotFlipped`):

```ts
const shelfLanding =
  !drop.shelfSlotFlipped &&
  !drop.handVerdict &&
  !drop.handRedock &&
  !drop.handGauze &&
  inst.instanceState.attachmentSlot === 'shelf';
```

Cờ `shelfSlotFlipped: boolean` — trường mới trong `HandSessionDrop` (`handSession.ts:131`), khởi tạo `false` trong `createHandDropSession` (`:511`), mang theo ở tick chưa landed (`:1005`: `shelfSlotFlipped: drop.shelfSlotFlipped || shelfLanding`). Slot đã là `'bench'` từ tick đầu nên reconcile không còn kéo vị trí logic về kệ trong các tick sau. Có verdict thì không đổi slot — dock effect đặt slot dock đúng (hồi quy V33 §5 giữ nguyên). Header comment `stepHandDrop` (`:863–876`) cập nhật theo cơ chế mới.

### 2.5. Sửa comment khẳng định "vô hại" (sai sau phán xử S-4)

Comment cũ `handSession.ts:942–948` đã viết lại thành khối `:958–977`: ghi đúng glitch hiển thị ~200–300 ms trong trường hợp biên, ghi rõ câu "vô hại" cũ là SAI ở tầng trực quan (trực quan đọc vị trí logic trong suốt thời gian rơi), và ghi đúng cơ chế mới (commit-slot ngay tick rơi đầu tiên, chỉ 1 lần).

### 2.6. Đính chính doc V33 §2.2 (mục doc có tên bắt buộc)

Doc V33 §2.2 ghi nhánh reconcile kệ sai cả hai đầu (đầu là dòng `const arch = …`, không thuộc nhánh kệ; cuối là dòng giữa object literal). Range đúng, đọc tới dấu `}` đóng (quy tắc TQ-S-3):

| Nguồn | Range ghi | Trạng thái |
|---|---|---|
| Doc V33 §2.2 | `App.tsx:1730–1756` | **Sai** — nhắc ở đây 2 lần (bảng này + §2.6 dưới đây), cả 2 với tư cách là cái sai |
| Phiên 05 §1.3.2 | `App.tsx:1731–1761` | Đúng ở thời điểm đó (trước V35) |
| **Hiện hành (sau V35, V36 không dời)** | **`App.tsx:1732–1762`** | **Chuẩn** — comment `:1732`, `if` `:1733`, object đóng `:1761`, `}` đóng `:1762`; `case 'commit-slot':` ở `:2709` |

Câu "vô hại — tầng trực quan theo tay, không đọc vị trí logic" mà Phiên 05 §1.3.1 trích là **sai ở tầng trực quan** (xem §1.2 trên đây): trực quan đọc vị trí logic trong suốt thời gian rơi, nên vị trí logic bị kéo về kệ là thấy được. V36 sửa đúng chỗ đó bằng phương án A (§2.4), không chỉ sửa comment. **Đính chính nguồn trích (V37, TQ-07-S-1):** câu này **không nằm trong doc V33 §2.2** (grep "vô hại" trong toàn bộ doc V33 = 0 lần) — nguồn thật là comment code cũ `handSession.ts:942–948` (trước V36) và một nửa câu trong header script V33 (`:39–40`, không có cụm "tầng trực quan theo tay, không đọc vị trí logic"). Phần đính chính đúng của §2.2 chỉ là **range reconcile `1730–1756` sai cả hai đầu** (bảng trên). Doc V33/V34 cũ giữ nguyên số dòng lịch sử (không sửa ngược) — đính chính này nằm ở doc V36, vòng doc V37 xử lý drift còn lại.

Lưu ý: script verify V33 (`scripts/verify-vong33-a2-shelf.ts` header + §7) vẫn trích range cũ `1731–1756` và câu "vô hại" trong comment — đó là tài liệu lịch sử của vòng cũ, không sửa ngược; drift này ghi nhận cho vòng doc V37.

### 2.7. Điều kiện kích hoạt kéo vòng doc lên sớm — kiểm tra, không kích hoạt

Theo Phiên 05 §3 mục 11 (giữ nguyên ở Phiên 06 §3 mục 11): (a) V36 không dời code sang file khác (chỉ sửa `handSession.ts` + 1 comment `App.tsx`); (b) không phát hiện thêm ≥ 2 địa chỉ chết mới trong lúc làm — các địa chỉ trong `handSession.ts` dời do chính V36 chèn dòng đã được ghi mới ở §2 trên đây, không phải địa chỉ chết phát hiện thêm; (c) mục doc có tên đã kèm đủ (doc này). → **không kích hoạt** kéo vòng doc lên sớm; vòng doc giữ V37. (Kẽ hở chữ ở trigger (a) — thêm/xóa dòng phía trên một range đã tuyên bố chuẩn — đã được Phiên 06 §1.3.1 ghi nhận, để V37 làm rõ.)

## 3. Kiểm định (chạy thật)

Script mới `scripts/verify-vong36-kt02-s4.ts` — **77 PASSED, 0 FAILED** (harness FakeApp mẫu V33 + mô hình nhánh reconcile kệ `App.tsx:1732–1762`):

| § | Nội dung | Số check |
|---|---|---|
| §0 | Fixture + hằng số | 3 |
| §1 | KT-02a: buông → cầm lại < 300 ms → 0 commit-position + 0 dock + 0 commit-slot sau lúc cầm lại | 10 |
| §2 | KT-02b: stepHandDrop trực tiếp bỏ qua drop đang cầm; vật còn lại vẫn tick | 6 |
| §3 | Buông 2 vật, cầm lại 1 → vật còn lại đáp bình thường (kể cả slot flip) | 9 |
| §4 | S-4: commit-slot ngay tick rơi đầu tiên, trước commit-position; vị trí logic sau reconcile ≠ tọa độ kệ; tổng 1 commit-slot; ctx đóng băng vẫn 1 lần; có verdict lưới → 0 commit-slot | 16 |
| §5 | Khóa tĩnh: grab xóa drop, kiểm grab trước mọi effect, shelfLanding không chờ landed + cờ 1 lần, comment "vô hại" đã sửa, rAF tự dừng, range kệ 1732–1762 + commit-slot :2709 | 20 |
| §6 | Hồi quy: V35 93, V34 89, V32 89, V33 73, verify-i18n 256/0/2 SKIP | 5 |
| §7 | Mục doc có tên bắt buộc | 8 |

Checkpoint đầy đủ:

- `npx tsc --noEmit`: **exit 0**
- `npm run build`: **exit 0**, chunk chính `dist/assets/index-*.js` = **1.001.898 B** < 1.048.576 B (dư 46.678 B; V35: 1.001.703 B, +195 B)
- Battery: **72/72 script `scripts/verify-*.ts` exit 0, 0 FAIL**, 3 SKIP (KaTeX CSS tsx — như các vòng trước; gồm script mới V36)

## 4. Giới hạn còn lại sau sửa

- Harness chỉ assert được vị trí logic sau reconcile, không assert được `Object3D` không nhấp nháy trên màn hình thật — độ trơn tru cuối cùng vẫn chỉ kiểm được bằng mắt sau merge (D-31, như Phiên 06 §3 mục 7).
- Kiểm bằng tay thật/giáo viên sau merge: buông → chụm lại < 300 ms (vật ở yên trong tay, không nhảy về bàn/kệ); buông 2 vật, cầm lại 1 (vật còn lại đáp bình thường); vật slot kệ buông xuống bàn (không thấy trượt về phía kệ trong lúc rơi).
- KT-05 vẫn tách ra chờ định nghĩa lại (Phiên 06 §1.3.2) — V36 không chạm.

## 5. Làm rõ phạm vi — cái gì KHÔNG làm

- WF-15 (V38), N-2 (V39), WF-05 bước 2 (V42), A3 (V41), KT-04/KT-05: không làm.
- Không đổi guard/solver/GUM/trọng lực; không đổi tên archetype; không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.
- Không sửa ngược doc V33/V34 cũ hay script verify V33 cũ (xem §2.6) — drift đó thuộc vòng doc V37.
- Không thêm `cancelAnimationFrame` (KT-02c — vòng rAF tự dừng khi map rỗng).
