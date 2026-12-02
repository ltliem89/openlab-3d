# VÒNG 18 — Sửa 5 lỗi builder phát hiện ở kiểm tra trực quan trên web chính

Ngày: 2026-11-27 · Bản sao chạy thử `~/workspace/openlab-3d-v250-run`
(v2.5.0 + Vòng 1–17 bước 1) · Chưa push.

Nguồn lỗi: kiểm tra trực quan 10 builder Vòng 4 trên web chính
2026-11-27 09:26–09:34 (bản mới sau merge PR #7, đã xác nhận trên link chính):
5/10 ĐẠT, 5/10 KHÔNG ĐẠT + 2 lỗi nhỏ ở thẻ xem trước. Vòng này sửa đúng 5
lỗi đó + 2 lỗi nhỏ. Không đổi logic guard, không đổi giá trị khoa học/GUM,
không làm follow mechanism / rubric / INT-11.

## §1. Từng lỗi đã sửa (file:dòng)

### (1) NAC-0001 — thiếu slider khối lượng mẫu 0–20 g
- Vấn đề: inspector "Điều khiển bộ phận" báo "chưa có bảng điều khiển chuyên
  biệt" vì NAC-0001 không có profile trong `DeviceControlProfilesData.ts`
  (thiết kế Vòng 4 đã ghi slider `sampleMassG` 0–20 g, catalog đã hẹn, nhưng
  chưa ai viết profile; reconcile ở `App.tsx` thì đã đọc `sampleMassG`).
- Sửa: thêm profile `OL3D-EQP-NAC-0001` (archetype `chemical-sample`, group
  G04) — `src/device-control/DeviceControlProfilesData.ts` (mục 38, cuối
  file): 1 part slider `sampleMassG`, limits 0–20 g, bước 0,1 g, mặc định 0;
  `initialState.sampleMassG = 0`. Archetype `chemical-sample` chỉ có NAC-0001
  dùng nên profile theo archetype cũng an toàn.
- Giữ nguyên: ô số "Khối lượng chuẩn m (g): 60" (ở
  `StudentModalsAndSubViews.tsx`, không nằm trong profile) và chip "KL: 60 g"
  — đó là khối lượng chuẩn của lọ (`referenceMass`), khác khối lượng mẫu.
- Kiểm chứng: `scripts/verify-vong18-visual-fixes.ts` (11 check NAC, gồm
  `referenceMass` lọ vẫn 60 g).

### (2) RHE-0001 — thiếu slider điện trở 0–20 Ω
- Vấn đề: như NAC — không có profile nên không có slider, trong khi solver
  WF-12 (`solveWiredCircuit`, `AssemblySystem.ts:1004`) đọc `rheostatOhms`
  thật và guard WF-12 bước 3 đòi `rheostatAdjusted = true` sau lần vặn đầu
  tiên (cờ này `App.tsx:5858` ghi khi patch `rheostatOhms` đổi giá trị).
- Sửa: thêm profile `OL3D-EQP-RHE-0001` (archetype `rheostat`, group G05) —
  `DeviceControlProfilesData.ts` (mục 39): 1 part slider `rheostatOhms`,
  limits 0–20 Ω, bước 0,1 Ω, mặc định 10 Ω; `initialState` gồm
  `rheostatOhms: 10`, `rheostatAdjusted: false`. Slider đi qua
  `handlePartChange` → `onUpdateInstanceState` → đúng đường patch mà
  `App.tsx` dùng để ghi cờ `rheostatAdjusted`, nên guard WF-12 bước 3 sẽ
  pass sau lần vặn đầu tiên như thiết kế.
- Giữ nguyên các trường khối lượng/kích thước hiện có trong catalog.
- Kiểm chứng: 10 check RHE trong script Vòng 18; guard WF-12 đã xanh sẵn
  trong battery (`verify-vong4-guards.ts`).

### (3) TWG-0001/TWG-0002 — thiếu bình tam giác chứa nước
- Vấn đề: builder chỉ có cành cắm thẳng xuống bàn; danh mục mô tả cành "cắm
  vào bình tam giác chứa nước".
- Sửa — `src/three-runtime/ProceduralLabModels.ts`:
  - Helper mới `buildTwigFlask(isSoftwareGl)` (~:3198): bình tam giác nhỏ
    theo đúng kích thước bình FLK-0001 (thân nón đáy Ø84 mm → miệng Ø34 mm,
    cao 0,095 m; cổ trụ cao 0,042 m; vành miệng ở y = 0,137 m) + nước sạch
    (`createWaterMaterial('clean-water')`, cao ~0,03 m), gọn hơn nhờ ít đoạn
    chia hơn. KHÔNG dùng dung dịch CuSO4 của bình FLK mẫu.
  - Hai case `plant-twig-leafy` / `plant-twig-bare` thêm
    `root.add(buildTwigFlask(isSoftwareGl))`; bóng tiếp xúc mở rộng 0,03 →
    0,045 m theo đáy bình.
  - Cành cao 0,15 m nên ngọn + lá vẫn nhô khỏi miệng bình (đo thật: leafy
    maxY = 0,174 m; bare maxY = 0,150 m > miệng bình 0,137 m).
- **Quyết định về guard WF-14 (quan trọng): KHÔNG sửa guard.**
  Bình gắn sẵn chỉ là hình học trong group của chính instance cành (tên
  `builtin-flask`), không phải instance FLK-0001 riêng và không ghi
  `attachmentSlot`. Guard WF-14 bước 2 chỉ đọc `instanceState`
  (`attachmentSlot === 'inside-vessel'` + `attachedToInstanceId` trỏ tới
  một FLK-0001 thật) nên vẫn chỉ pass khi học sinh kéo cành thả vào bình
  thật. Kiểm chứng bằng test: cành ở trên bàn (có bình gắn sẵn) → guard
  FAIL; 2 cành dock vào 2 bình FLK thật → PASS; 2 cành chung một bình →
  FAIL (`verify-vong18-visual-fixes.ts`).
- Tránh "bình trong bình": khi cành dock vào bình thật, vị trí dock đặt gốc
  cành ở y = +0,016 m trong lòng bình (`App.tsx` sync `inside-vessel`) —
  bình gắn sẵn sẽ chồng lên bình thật. Giải pháp: nhánh mới trong
  `applyInstanceStateToObject3D` (§10a) ẩn group `builtin-flask` khi
  `attachmentSlot === 'inside-vessel'`, hiện lại khi cành ở trên bàn. Chỉ
  đổi visibility, không đổi state.
- Catalog `src/data/mockCatalog.ts`: TWG-0001/0002 `boundingBoxM` rộng/sâu
  0,06/0,04 → 0,09 m (đáy bình Ø84 mm); `widthOrDiameter`/`depth` 60/40 →
  90 mm (ghi rõ Vòng 18, status `reported`); `triangleCount` 800 → 1400
  (có lá), 500 → 1100 (không lá); `materialCount` 2 → 4 / 3 (thêm thủy tinh
  + nước); `namedNodes` thêm `builtin-flask`. Các số này là danh nghĩa, cần
  phòng lab xác nhận như các số Vòng 4 khác.

### (4) LIT-0001 — giấy trơn, không màu chỉ thị hay thang màu
- Vấn đề: giấy hiện trắng/vàng nhạt trơn. Nguyên nhân kép: (a) builder
  không có thang màu; (b) reconcile ở `App.tsx:2305` đã tính
  `indicatorColorHex` từ `ChemicalSolutionSolver` khi giấy nhúng vào ống mẫu,
  nhưng `applyInstanceStateToObject3D` chưa từng có nhánh nào áp màu đó lên
  mesh 3D — ô thuốc thử không bao giờ đổi màu trên màn hình.
- Sửa — `src/three-runtime/ProceduralLabModels.ts`:
  - Builder case `ph-indicator-strip`: đặt tên mesh `indicator_strip` và
    `indicator_pad`; thêm thang màu chuẩn pH 1–14: 11 ô nhỏ xếp dọc bên phải
    dải giấy (mỗi ô 0,006 × 0,006 m), màu lấy từ
    `ChemicalSolutionSolver.getUniversalIndicatorHex` tại pH
    [0.5, 2, 4, 5, 6, 7, 8, 9, 10.5, 12, 13.5] — đúng 11 dải của solver,
    cùng một nguồn sự thật với màu giấy khi nhúng (import solver vào file
    builder; không có circular import — solver chỉ import types/metrology).
    Trạng thái mặc định (chưa chấm dung dịch) thấy được thang màu.
  - Nhánh mới trong `applyInstanceStateToObject3D` (§10b): khi
    `instanceState.indicatorColorHex` là chuỗi hex hợp lệ thì tô màu ô
    `indicator_pad` theo đó; chưa nhúng thì ô giữ màu vàng nhạt mặc định.
    Màu đã đổi thì giữ nguyên sau khi rút giấy ra (giấy chỉ thị đã phản ứng
    thì không trở lại như cũ — đúng hóa học). Không đổi guard WF-15 (guard
    chỉ đọc `indicatorColorHex` trong state, đã xanh sẵn).
- Kiểm chứng: 11 ô thang màu đúng số lượng + khớp từng màu solver; ô thuốc
  thử đổi sang #f87171 khi nhúng mẫu axit (test logic, xem §3).

### (5) Thẻ xem trước STR-0001 / AMP-0001 — dữ liệu sai mặc định thật
- STR-0001: thẻ ghi "600 RPM · 60°C" trong khi mặc định thật là 0 rpm ·
  25°C (`moduleControls` defaultValue 0, preset "Tắt khuấy (0 rpm · 25°C)").
  Sửa dữ liệu trong `src/three-runtime/HtmlEquipmentModuleRegistry.ts` (template
  module STR) + đồng bộ file public
  `public/libraries3DLab/OL3D-EQP-STR-0001_may-khuay-tu-gia-nhiet/may-khuay-tu-gia-nhiet.html`
  (cùng nội dung, 5 chỗ mỗi file):
  - Ảnh thật đối chiếu (SVG 680×420): "600 RPM · 60°C" → "0 RPM · 25°C".
  - Icon 2D: "600rpm" → "0 rpm".
  - Chú thích ảnh: "(600 RPM) và nhiệt độ mâm nhiệt (60°C)" →
    "(0–1500 RPM) và nhiệt độ mâm nhiệt (25–280°C)" (mô tả dải, trung thực).
  - Thanh trượt kiểm định độc lập: giá trị mặc định 600 → 0, nhãn đọc
    "600 RPM" → "0 RPM" (JS chỉ cập nhật nhãn khi kéo, nên nhãn tĩnh ban
    đầu phải khớp mặc định thật).
  - Không động vào fallback âm thanh `value : 600` trong code hiệu ứng
    (không phải dữ liệu hiển thị).
- AMP-0001: thẻ ghi "12.0V" sai đơn vị ampe kế (AMP dùng chung archetype
  `digital-multimeter` với DMM/VOL nên thumbnail SVG vẽ chung). Sửa trong
  `src/components/common/EquipmentThumbnailSvg.tsx` (nhánh
  `digital-multimeter`): nếu `assetId === 'OL3D-EQP-AMP-0001'` thì hiện
  "0.00A", ngược lại giữ "12.0V" cho DMM/VOL. 0.00 A là số đọc trung thực
  khi ampe kế chưa nối dây (Vòng 13: đồng hồ không nối dây thì không có số
  đọc). Đây là sửa dữ liệu hiển thị có kiểm chứng (test đọc source assert
  nhánh riêng tồn tại), không đổi sâu vào hệ thống thumbnail.

## §2. Không làm trong Vòng 18
- Không sửa logic guard (WF-10/12/14/15 giữ nguyên; riêng TWG đã chứng minh
  không cần sửa — xem §1(3)).
- Không đổi giá trị khoa học/GUM, không đổi solver, không chạm follow
  mechanism / rubric C-20 / INT-11.
- Không push/merge/nhánh/PR, không chạy git; không chạm
  `public/hand-tracking/`, `openlab3d-scorm-2.5.0.zip`,
  `WF0708_NEW_BLOCK.ts.txt`.

## §3. Checkpoint (tự chạy lại, 2026-11-27)
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0; chunk chính `dist/assets/index-*.js` =
  **969.909 B** (dưới trần 1.048.576 B, biên 78.667 B).
- Toàn bộ script verify: **56/56 exit 0** (55 script cũ + 1 script mới
  `scripts/verify-vong18-visual-fixes.ts` — **49 PASSED, 0 FAILED**).
- Battery (theo cách đếm của parent — 41 script: 36 script format
  `N PASSED` + 5 script format khác): **2.090 PASS, 0 FAIL, 3 SKIP**
  (2.041 cũ + 49 mới; 3 SKIP là giới hạn KaTeX CSS tsx đã biết:
  verify-i18n 2 + verify-vong11-socratic-en 1).
- Test mới kiểm được bằng logic: slider NAC/RHE (profile + limits +
  default), bình TWG (có bình + nước, ngọn nhô khỏi miệng, ẩn/hiện khi
  dock, guard WF-14 s2 FAIL/PASS/chung-bình), thang màu LIT (11 ô khớp
  solver + ô thuốc thử đổi màu), dữ liệu thẻ STR/AMP (đọc source + file
  public). Phần chỉ kiểm được bằng mắt sau merge: hình dạng thực tế của
  bình TWG trên bàn / khi dock, độ đọc được của thang màu LIT ở zoom
  thường, thẻ xem trước STR/AMP trên web chính — cần kiểm tra trực quan
  lại sau khi Vòng 18 lên main.

## §4. Ghi chú
- File test mới: `scripts/verify-vong18-visual-fixes.ts` (49 check).
- `verify-mapping` vẫn cảnh báo (không fail) 12 archetype thiếu mục mesh —
  trong đó có `plant-twig-leafy`, `plant-twig-bare`, `ph-indicator-strip`
  (đã có từ Vòng 17, chỉ là warning, không chặn xanh).
