# Vòng 23 — Follow mechanism "vật con đi theo vật cha" (snap 'on-gauze')

## 0. Quyết định của người dùng (nguyên văn, 2026-11-27 ~11:40)

`"1.b, 2b, 3A,4b5b6b"` — trả lời 6 câu hỏi UX ở `INTL_VONG17_LEGACY_SCRIPTS_FOLLOW.md` §3a:

| Câu | Hỏi | Đáp | Nghĩa |
|-----|-----|-----|-------|
| 1 | Kéo lưới sang chỗ khác thì cốc đi theo hay rơi xuống bàn? | **B** | Cốc RƠI XUỐNG BÀN, không đi theo lưới |
| 2 | Lưới lên kệ thì cốc đi theo hay ở lại bàn? | **B** | Cốc Ở LẠI TRÊN BÀN |
| 3 | Xóa lưới thì cốc rơi về bàn, đi theo vào thùng rác, hay bị xóa cùng? | **A** | Cốc RƠI VỀ BÀN |
| 4 | Lưới đang có đèn cháy bên dưới, kéo lưới đi — cốc đi theo qua lửa có sao không? | **B** | Cốc KHÔNG đi theo qua lửa |
| 5 | Phạm vi: chỉ BKR + FLK, hay mở rộng DST kit / đĩa sứ / ống đong? | **B** | MỞ RỘNG cho DST kit / đĩa sứ / ống đong |
| 6 | Cách di chuyển: snap ngay lập tức hay hoạt ảnh/độ trễ? | **B** | HOẠT ẢNH mềm với độ trễ nhẹ |

**Cách hiểu đã chốt:** cốc KHÔNG đi theo lưới khi lưới bị kéo/cất/xóa/qua lửa
(an toàn là trên hết — giữ nguyên quyết định ở `gauzeSnap.ts:16`); nhưng snap
'on-gauze' được mở rộng cho nhiều vật hơn, và mọi chuyển động của vật do hệ
thống thực hiện (rơi về bàn khi lưới dời, đặt lên lưới khi snap) phải có hoạt
ảnh mềm với độ trễ nhẹ thay vì nhảy tức thì.

## 1. Q1B/Q2B/Q3A/Q4B — không follow: đã đúng, không đổi code

Hành vi không-follow đã có từ Vòng 14 và đã đúng cả 4 trường hợp; vòng này
chỉ thêm test chứng minh (script mới, §4):

- **Q1B kéo lưới:** `invalidateGauzeAttachments` (gọi cuối
  `reconcileCumulativeLabMeasurements`, `App.tsx:2362`) — khi XZ(cốc, lưới)
  ≥ 0,05 m thì cốc về y=0 + slot `'bench'` + clear `attachedToInstanceId`,
  **XZ giữ nguyên** (không di chuyển ngang theo lưới).
- **Q2B lưới lên kệ:** cùng hàm — điều kiện `stillSupported` yêu cầu
  `gauze.attachmentSlot !== 'shelf'`; lưới lên kệ → cốc về bàn tại XZ cũ.
- **Q3A xóa lưới:** lưới vắng khỏi danh sách → `stillSupported = false` →
  cốc về bàn; cộng thêm `handleDeleteInstance` (`App.tsx:5972-5992`) hạ mọi
  vật đang gắn vào vật bị xóa về y=0 + `'bench'` trước khi reconcile.
- **Q4B qua lửa:** hệ quả trực tiếp của không-follow — cốc không di chuyển
  ngang nên không bao giờ đi qua lửa; nó rơi thẳng đứng tại XZ cũ. Đèn
  không bị đụng tới (vị trí + trạng thái cháy giữ nguyên — test kiểm tra).

## 2. Q5B — mở rộng snap 'on-gauze'

### Đã thêm (`gauzeSnap.ts`, `GAUZE_SNAP_VESSEL_ARCHETYPES`)

- `porcelain-dish` — bát sứ Ø95 mm vừa mặt lưới 96×96 mm
  (`buildTripodWithGauze`: `BoxGeometry(0.096, 0.0025, 0.096)`). Logic đốt
  của bát (`App.tsx:2172-2198`: gần đèn đang cháy, `dy ∈ [-0,05, 0,35]`)
  vẫn đúng khi bát ở trên lưới (`dy = 0,093`) — giờ là đun qua lưới đúng
  vật lý thay vì đun trực tiếp.
- `graduated-cylinder` — chân đế lục giác rộng 65 mm vừa mặt lưới 96 mm.

### KHÔNG thêm — quyết định về DST kit

`distillation-flask` (kit DST-0001) **không được snap**, mặc dù người dùng
chọn 5B ghi "DST kit". Lý do (kiểm chứng bằng code): builder của DST-0001
đã gọi `buildTripodWithGauze` (`ProceduralLabModels.ts:5888-5892`) — cả bộ
đã là kiềng + lưới + đèn + bình cầu trong **một asset**. Đặt cả bộ lên một
lưới GRD khác là chồng hai kiềng: chân kiềng của kit sẽ lơ lửng 9,3 cm trên
mặt bàn (anchor `base-center` ở chân kiềng). Snap là thừa và sai vật lý.
Người dùng chọn 5B nhưng ý của lựa chọn là "mở rộng cho nhiều vật hơn" —
phần DST của lựa chọn đó xung đột với cấu trúc thật của asset nên không áp
dụng; đĩa sứ + ống đong (phần còn lại của 5B) đã mở rộng. Bình tràn
(`overflow-can`) vẫn không snap như cũ.

### Guard WF-11: không đổi

Guard bước 1 WF-11 tìm đúng `BKR-0001` theo `assetId` (không theo
archetype), nên đĩa sứ/ống đong trên lưới không ảnh hưởng gì: test chứng
minh đĩa sứ trên lưới + không có BKR → vẫn fail `s1a`. Các key `s1g`–`s1k`
giữ nguyên.

## 3. Q6B — hoạt ảnh mềm: thiết kế "logic là đích ngay, hình ảnh trượt theo"

### Phát hiện khi đọc code

Vòng lặp render đã có sẵn cơ chế nội suy vị trí — "Smoothly settle any
non-dragged objects toward their World Space transform"
(`LabViewport3D.tsx`, `MathUtils.damp(..., 14, dt)`): mọi vật không đang bị
kéo đều trượt về vị trí logic với λ=14 (τ ≈ 71 ms; ~95% trong ~215 ms,
~99% trong ~330 ms). Vòng lặp chạy theo nhu cầu (`requestRender` +
`needsMoreFrames` khi còn lệch > 2 mm).

- **Rơi về bàn khi lưới dời/xóa:** đã mềm sẵn — reconcile chỉ đổi vị trí
  logic (y=0), không có chỗ nào set trực tiếp vị trí 3D; vòng lặp damp đưa
  vật rơi xuống trong ~215 ms. Không đổi code.
- **Snap lên lưới khi thả chuột:** CHƯA mềm — handler thả chuột
  (`LabViewport3D.tsx`, khối drop) gọi `obj.position.set(finalPos...)`
  trực tiếp nên vật nhảy tức thì tới đích, damp không còn gì để làm.

### Thay đổi duy nhất (LabViewport3D.tsx, khối drop)

Khi `dock.slot === 'on-gauze'`, handler thả **không set trực tiếp**
`obj.position` nữa; các slot khác giữ nguyên hành vi cũ. Vật thể ở lại vị
trí lúc thả (đang lơ lửng gần lưới, trong ngưỡng XZ 0,05 m) rồi damp trượt
về đích. Reset xoay (`rotation.x/z = 0`, `liquid_surface`) giữ nguyên —
đó là hướng, không phải vị trí, và damp xoay cũng đưa về 0.

```ts
if (dock.slot !== 'pour-liquid') {
  // Vòng 23 (Q6B): snap 'on-gauze' không set trực tiếp vị trí hiển thị.
  if (dock.slot !== 'on-gauze') {
    obj.position.set(finalPos[0], BENCH_SURFACE_Y + finalPos[1], finalPos[2]);
  }
  obj.rotation.x = 0;
  obj.rotation.z = 0;
  ...
}
```

### Vì sao guard vẫn đúng trong lúc hoạt ảnh đang chạy

Vị trí **logic** (`SceneInstance.transform.positionM`) được commit là đích
ngay từ đầu qua `handlePhysicalDockInteraction` (`App.tsx:3010-3040`:
`positionM: effectiveFinalPosM`, `attachmentSlot: slot`). Guard chỉ đọc vị
trí logic — test chứng minh WF-11 s1 PASS `s1k` ngay với vị trí logic trên
lưới, không chờ hoạt ảnh. Không có chuyện pass sai hay fail sai trong lúc
trượt: hình ảnh chỉ là hiển thị, logic đã là đích. Đường thả bằng tay
camera cũng đi qua cùng `handlePhysicalDockInteraction` nên cùng hưởng
hoạt ảnh mềm (đường tay không set trực tiếp vị trí 3D).

### Vừa vật lý

Bát sứ Ø95 mm và chân đế ống đong 65 mm đều vừa mặt lưới 96×96 mm (số đo
từ `mockCatalog.ts`: DSH bbox 0,095 m, CYL chân đế 0,065 m). Ống đong cao
0,255 m đứng trên lưới cao 0,093 m — trong mô phỏng không có vật lý đổ
ngã, chấp nhận như đặt vật lên lưới; kiểm bằng mắt sau merge.

## 4. Kiểm định

Script mới `scripts/verify-vong23-follow.ts` — **35 PASSED, 0 FAILED**:

- Q5B: danh sách snap đủ 4 archetype, DST + bình tràn ngoài danh sách;
  đĩa sứ/ống đong snap y=0,093 slot `'on-gauze'`; BKR/FLK như cũ; vừa vật
  lý (Ø95 ≤ 96, 65 ≤ 96); ngưỡng XZ vẫn 0,05 m.
- Q1B/Q2B/Q3A/Q4B: lưới dời 0,2 m / lên kệ / bị xóa → cốc y=0, slot
  bench, clear attachment, **XZ không đổi**; lưới dời 0,04 m (trong
  ngưỡng) → còn on-gauze; `handleDeleteInstance` hạ vật gắn kèm; đèn
  không bị đụng tới.
- Q6B: damp λ=14 — sau frame đầu đã di chuyển nhưng chưa tới đích; sau
  250 ms còn ≤ 5%, sau 300 ms còn ≤ 2%; khóa tĩnh (handler thả không set
  trực tiếp khi on-gauze; damp λ=14 còn trong vòng lặp); WF-11 s1k PASS
  ngay với vị trí logic trên lưới; đĩa sứ trên lưới không giả làm cốc
  (fail s1a).

Script cũ `verify-vong14-gauze-snap.ts`: 2 kỳ vọng "đĩa sứ/ống đong không
snap" đã bị quyết định Q5B của người dùng thay thế — cập nhật thành snap,
ghi rõ "Vòng 23 Q5B". Sau cập nhật: **30 PASSED, 0 FAILED**.

Checkpoint (parent chạy lại độc lập):

- `npx tsc --noEmit`: exit 0
- `npm run build`: exit 0; chunk chính `dist/assets/index-D7Cs7E6G.js` =
  **970.906 B** (trần 1.048.576 B, biên 77.670 B; +38 B so với Vòng 22)
- Toàn bộ script verify: **60/60 exit 0** (59 cũ + script mới)
- Battery: **2.332 PASS, 0 FAIL** (2.297 + 35 mới; 3 SKIP là giới hạn
  KaTeX CSS tsx đã biết)
- Guard liên quan vẫn xanh: WF-09/WF-15 71 PASSED, Vòng 13 heater 38 PASSED

## 5. Chỉ kiểm được bằng mắt sau merge

- Cảm giác hoạt ảnh: thả cốc/đĩa/ống lên lưới có trượt mềm ~0,2 s không,
  hay vẫn cảm giác nhảy; rơi về bàn khi kéo lưới đi có mềm không.
- Đĩa sứ Ø95 mm / ống đong cao 0,255 m đặt lên lưới có hợp mắt không (đĩa
  có che hết mặt lưới không, ống có trông chênh vênh không).
- Kéo lưới khỏi đèn đang cháy: cốc rơi thẳng xuống có chồng lên đèn không
  (hiện tại cốc rơi tại XZ cũ; nếu đèn ở đúng dưới tâm lưới thì cốc rơi
  xuống vị trí đèn — xem §6).

## 6. Giới hạn đã biết

- **Cốc rơi xuống vị trí đèn:** khi kéo lưới đi, cốc rơi thẳng đứng tại XZ
  cũ; trong setup WF-11 điển hình đèn cồn ở đúng dưới tâm lưới nên cốc có
  thể rơi xuống chồng lên đèn (hành vi có từ Vòng 14, không phải do Vòng
  23). Không tự đẩy cốc sang chỗ khác — đó là can thiệp vị trí tùy tiện,
  có rủi ro guard; để vòng sau nếu người dùng yêu cầu (ví dụ dùng va chạm
  mặt bàn lúc reconcile).
- **Hai tab ghi cùng một trường cùng lúc** thì lần ghi sau thắng
  (last-write-wins, từ Vòng 22) — không liên quan vòng này.
- Hoạt ảnh chỉ kiểm được bằng logic + khóa tĩnh ở đây; cảm giác thật cần
  trình duyệt sau merge (§5).
