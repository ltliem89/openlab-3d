# Vòng 12 — Tách chunk: gỡ import tĩnh engine khỏi App.tsx (P0)

Ngày: 2026-11-27. Trạng thái: **HOÀN THÀNH, local run copy only, chưa push.**
Bản đọc: `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–11).

## 0. Vấn đề

Vòng 11 thêm trường `*En` song song cho 8 entry misconception, chunk chính
lên **1.058.471 B**, vượt trần 1.048.576 B đúng **9.895 B**. Hai test chunk
duy nhất fail: `verify-vong6-intl` (33/1) và `verify-vong7` (42/1).

## 1. Tiền đề ban đầu sai ở 2 điểm (đã đo thật, thiết kế Vòng 12 §0)

1. **Trường En chỉ ~12 KB, không phải ~20 KB** (doc Vòng 11 §7 ước cao gấp
   rưỡi): 81 literal, 10.441 byte nội dung chuỗi; bỏ trường En khỏi block
   preset tiết kiệm 12.212 byte.
2. **Nguyên nhân chính vượt trần KHÔNG phải trường En** mà là import tĩnh
   engine ở `App.tsx:155` (thêm ở Vòng 11 (b.3)):
   `import { cognitiveNeuralEngine, detectCylinderDropHeavy } from
   './domain/CognitiveNeuralEngine'` — đường duy nhất kéo engine
   (crude-min 28.718 B) + topology (crude-min 34.056 B) vào chunk chính.
   Bằng chứng: `MISCONCEPTION_BALANCE_NO_TARE` có mặt trong
   `dist/assets/index-l49IMp8R.js`; `detectMicroscopeNearFire` VẮNG MẶT
   (chỉ dùng trong LabViewport3D, chunk lazy riêng 439.368 B).
   Comment ở `App.tsx:140-141` ghi rõ ý đồ Vòng 7 (A3): lazy modal là để
   "kéo CognitiveNeuralEngine + cognitiveTopology ra khỏi chunk chính" —
   ý đồ này đã đúng cho tới khi Vòng 11 (b.3) thêm lại import tĩnh.

## 2. P0 — Gỡ import tĩnh, dùng event (làm trước, khuyến nghị)

- Xóa import `App.tsx:155`; cập nhật comment `App.tsx:140-141` (ý đồ
  Vòng 7 (A3) được khôi phục).
- Dock handler `App.tsx` (sau `setScene`): thay 2 dòng gọi trực tiếp bằng
  `window.dispatchEvent(new CustomEvent('openlab:cylinder-drop-check',
  { detail: { dryMassG, dropHeightM, slot, targetArch,
  kind: draggedAsset?.kind, isNewDock } }))`. Chỉ dispatch khi đủ điều
  kiện cũ (inside-vessel + graduated-cylinder + specimen + isNewDock +
  releaseHeightM hữu hạn) — giữ đúng guard, không dispatch bừa.
- Listener trong `LabViewport3D`, cạnh listener meniscus (`:9007`, cleanup
  `:9018` cùng nhóm): kiểm đúng guard rồi gọi
  `detectCylinderDropHeavy(dryMassG, dropHeightM)` +
  `cognitiveNeuralEngine.tryTriggerMisconceptionOnce('cylinder_drop_heavy')`.
  `detectCylinderDropHeavy` thêm vào import engine đã có sẵn ở
  `LabViewport3D.tsx:52` (nằm trong chunk lazy, không chạm chunk chính).
- Ngữ nghĩa giữ nguyên: `dispatchEvent` đồng bộ trong cùng tick — trigger
  vẫn xảy ra ngay sau `setScene` như cũ, không đổi thứ tự, không đổi hành
  vi `_firedMisconceptions` (chặn lặp 1 lần/mount). Giả định ghi trong
  comment: LabViewport3D luôn mounted khi dock có thể xảy ra (dock chỉ
  xảy ra trong view 3D); nếu viewport unmount thì không có dock nào.
- Không chạm: `detectCylinderDropHeavy`, `tryTriggerMisconceptionOnce`,
  guard WF-01/WF-04, `stepDrop` (giới hạn đã biết: thả tay camera không
  qua dock — không sửa ở Vòng 12).
- Phương án dự phòng (không dùng): dynamic import trong handler App —
  trigger thành bất đồng bộ (microtask) và tạo 1 chunk engine riêng thay
  vì share với chunk modal; kém hơn event ở cả 2 điểm.

## 3. Cổng quyết định — ĐO THẬT, DỪNG Ở P0

| Số đo | Vòng 11 | Sau P0 |
|---|---|---|
| Chunk chính `dist/assets/index-*.js` | 1.058.471 B | **1.008.852 B** |
| Trần | 1.048.576 B | 1.048.576 B |
| Biên | −9.895 B (vượt) | **+39.724 B** |

Giảm **49.619 B**. Biên 39.724 B ≥ 20.000 B → **DỪNG, không làm Plan A**
(tách preset En) và không làm Plan C (tách toàn bộ preset). Engine nay
là chunk lazy riêng `CognitiveNeuralEngine-*.js`; preset En vẫn ở trong
chunk lazy đó (không còn trần nào áp lên nó), nên tách En lúc này chỉ thu
nhỏ chunk lazy từ ~70 KB xuống ~58 KB — vô nghĩa.

## 4. Kiểm định (chạy thật, toàn bộ xanh)

- `npx tsc --noEmit` → exit 0. `npm run build` → exit 0 (3,11 s), không
  có INEFFECTIVE_DYNAMIC_IMPORT.
- Script mới `scripts/verify-vong12-chunk.ts`: **16 PASSED, 0 FAILED** —
  (a) chunk < trần + biên ≥ 20 KB; (b) chunk chính KHÔNG chứa
  `MISCONCEPTION_BALANCE_NO_TARE` / `tryTriggerMisconceptionOnce`,
  CÓ chứa `openlab:cylinder-drop-check`, chunk lazy
  `CognitiveNeuralEngine-*.js` + `SocraticTutorModal-*.js` tồn tại,
  chunk engine CÓ chứa preset; (c) nối dây tĩnh (App không import
  engine, dispatch đủ detail + guard cũ, LabViewport3D đăng ký +
  cleanup listener, handler gọi detect + trigger).
- Toàn bộ battery: verify-all-15 77, wf07-wf08 27, wf09-wf15 71, hand 31,
  vong4 96, vong5 62, vong6-intl **34/0** (chunk pass lại), vong6-xapi-gum
  60, vong7 **43/0** (chunk pass lại), vong7-scorm-tmp 40, i18n 204/0/2
  skip, vong9 (44+28+37+52), vong10 (26+26+43), vong11 (34+38+18+13),
  vong12-chunk 16.
- **Tổng: 1.120 PASS, 0 FAIL, 3 SKIP** (skip là giới hạn KaTeX CSS trong
  tsx/Node đã biết: i18n 2 + socratic-en 1).

## 5. File đã đổi (để parent đẩy)

- `src/App.tsx` — xóa import engine, dispatch event thay cho gọi trực
  tiếp, cập nhật comment ý đồ Vòng 7 (A3).
- `src/three-runtime/LabViewport3D.tsx` — thêm `detectCylinderDropHeavy`
  vào import engine, listener `openlab:cylinder-drop-check` + cleanup.
- `scripts/verify-vong12-chunk.ts` (mới, 16 test).

## 6. Giới hạn / chưa xong

- Kiểm tay trigger `CYLINDER_DROP_HEAVY` qua event trên UI thật (thả vật
  ≥ 50 g vào ống đong → modal mở đúng 1 lần) chỉ làm được trên browser
  thật sau merge (preview đang bị Vercel bắt đăng nhập); test tsx chỉ
  kiểm được logic `detectCylinderDropHeavy` + nối dây tĩnh, không kiểm
  được dispatch/listen trong App thật.
- Plan A (tách preset En) và Plan C (tách toàn bộ preset) KHÔNG làm —
  đã ghi rõ lý do ở §3 (P0 đủ biên). Nếu Vòng 13+ thêm nhiều vào chunk
  chính và biên lại tụt dưới 20 KB, thiết kế Plan A/C trong doc thiết kế
  Vòng 12 vẫn còn nguyên để dùng lại.
- Đẩy lên GitHub vẫn bị chặn ở người dùng (như Vòng 6–11): Vòng 6 chưa
  được phê duyệt create_branch + push-files; Vòng 7/8/9/10/11/12 xếp
  chồng lên Vòng 6. Khi người dùng trả lời, thứ tự đẩy: Vòng 6 → PR #7,
  Vòng 7, Vòng 8, Vòng 9, Vòng 10, Vòng 11, **Vòng 12**. Không đẩy
  `WF0708_NEW_BLOCK.ts.txt`, `openlab3d-scorm-2.5.0.zip`,
  `public/hand-tracking/`.

## 7. Bài học cho các vòng sau

Import tĩnh từ `App.tsx` vào một module lớn sẽ kéo cả module đó vào chunk
chính, bất kể module đó đã được lazy ở nơi khác. Quy tắc: **App.tsx chỉ
giao tiếp với engine/modal nặng qua event hoặc dynamic import, không bao
giờ import tĩnh.** Test `verify-vong12-chunk.ts` (b) sẽ bắt lại lỗi này
nếu ai đó thêm import tĩnh engine vào App.tsx trong tương lai.
