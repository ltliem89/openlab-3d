# Vòng 20 — Dọn 12 cảnh báo mesh-analysis còn lại trong `verify-mapping`

## Vấn đề

`scripts/verify-mapping.ts` kiểm tra mọi equipment trong
`scripts/full_equipment_details.json` (52 thiết bị) đều có mục trong
`scripts/archetype_mesh_analysis.json` (key theo archetype). Trước Vòng 20
file JSON chỉ có 36 mục, thiếu 12 archetype — script chỉ `console.warn`
(warning-only, không fail) nên tồn tại từ Vòng 17 tới sau Vòng 18:

| # | Archetype | Asset | Builder |
|---|-----------|-------|---------|
| 1 | `ruler-30` | RUL-0001 | `ProceduralLabModels.ts:6362` (inline) |
| 2 | `digital-stopwatch` | STW-0001 | `:6386` (inline) |
| 3 | `test-tube` | TUB-0001 | `:6426` (inline + `createGlassMaterial` / `createWaterMaterial`) |
| 4 | `alcohol-burner` | ALC-0001 | `:6279` (inline) |
| 5 | `chemical-sample` | NAC-0001 | `:7976` (inline + `createGlassMaterial`) |
| 6 | `resistor-sample` | RES-0001 | `:8038` (inline) |
| 7 | `rheostat` | RHE-0001 | `:8123` (inline) |
| 8 | `wire-gauze` | GRD-0001 | `:5885` (gọi helper `buildTripodWithGauze`) |
| 9 | `incandescent-lamp-socket` | SOC-0001 | `:8224` (inline) |
| 10 | `plant-twig-leafy` | TWG-0001 | `:8329` (gọi helper `buildTwigFlask` + `buildPlantTwig`) |
| 11 | `plant-twig-bare` | TWG-0002 | `:8339` (gọi helper `buildTwigFlask` + `buildPlantTwig`) |
| 12 | `ph-indicator-strip` | LIT-0001 | `:8348` (inline) |

## Cách sửa — không viết tay JSON, sửa bộ sinh

File JSON là output của `scripts/analyze-archetype-meshes.ts` (quét regex trên
`src/three-runtime/ProceduralLabModels.ts`: `case '<archetype>':` → trích
`.name = '...'`, `new THREE.Mesh*Material`, feature theo từ khóa). Vòng 20
sửa bộ sinh rồi chạy lại, thay vì bịa tay 12 mục:

1. **Thêm 12 archetype vào danh sách** (`analyze-archetype-meshes.ts`).
   Cả 12 đều có `case` thật trong `buildProceduralEquipmentGroup`.
2. **Theo helper builder** (`extractFunctionBody`, mới): khi case chỉ gọi
   helper (`buildTripodWithGauze`, `buildTwigFlask`, `buildPlantTwig`),
   trích tiếp thân hàm đó (đếm ngoặc nhọn, bỏ qua chuỗi/template literal
   `${}`/comment). Không có helper này thì 2 case cành cho ra mục rỗng
   (`nodeNames: []`) dù mesh thật nằm trong helper. `buildFRay` (arrow
   function lồng) và `customHtmlMod.buildEquipmentGroup` (method module
   HTML) không phải hàm top-level nên bỏ qua, không bịa dữ liệu.
3. **Theo helper vật liệu** (`create*Material`): thủy tinh/nước/kim loại
   phản chiếu dùng chung qua `createGlassMaterial` (`:2413` →
   `MeshPhysicalMaterial`), `createWaterMaterial` (`:2638` →
   `MeshPhysicalMaterial`), `createReflectiveMetalWeightMaterial` (`:442`
   → `MeshPhysicalMaterial`). Nhờ vậy `test-tube` không còn
   `materials: []` (thủy tinh + nước đều qua helper), và
   `erlenmeyer-flask` / `solid-block` (trước đây `materials: []`) cũng
   đủ vật liệu thật.
4. **Sửa 2 kích nhầm của bộ phát hiện feature** (phát hiện khi rà diff):
   - **Nhãn case không tính vào feature**: bỏ dòng `case '...': {` trước
     khi phát hiện — nếu không `wire-gauze` tự kích
     `Electrical Terminal / Wiring` dù lưới tản nhiệt không phải dây điện.
   - **`ray` không dùng `includes` nữa**: nó kích nhầm trên `Gray` (cân
     điện tử), `Tray` (khay hứng nước, hộp lens) và `Ray trượt` (ray
     trượt kim loại của biến trở — tiếng Việt, không phải tia quang học).
     Thay bằng regex token tia quang học thật:
     `incident[\s_]ray|laser[\s_]rays?|f_rays?|ray(offset|angle)|raycaster|refract|snell|ray\s*trace|raytrace|traceray`
     (không phân biệt hoa/thường).

## Kết quả: 12 mục mới (trích từ builder thật)

- `ruler-30` — nodes `[body]`; materials `[MeshStandardMaterial, MeshBasicMaterial]` (thân + mặt vạch).
- `digital-stopwatch` — nodes `[body, scale_display]`; materials `[MeshStandardMaterial, MeshBasicMaterial]`.
- `test-tube` — nodes `[body, liquid_surface]`; materials `[MeshPhysicalMaterial]` (thủy tinh qua helper); features `[Torus Chamfered Edge Reflectors, Dynamic Liquid Level & Meniscus]`.
- `alcohol-burner` — nodes `[body, flame_group, burner_flame, burner_flame_light]`; materials `[MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial]`; features `[Dynamic Liquid Level & Meniscus]` (cồn lỏng trong bình).
- `chemical-sample` — nodes `[body]`; materials `[MeshStandardMaterial, MeshPhysicalMaterial]` (lọ thủy tinh qua helper).
- `resistor-sample` — nodes `[body]`; materials `[MeshStandardMaterial, MeshBasicMaterial]`; features `[State Sync via userData, Electrical Terminal / Wiring]`.
- `rheostat` — nodes `[body, knob]`; materials `[MeshStandardMaterial, MeshBasicMaterial]`; features `[State Sync via userData, Electrical Terminal / Wiring]` (đã bỏ feature tia quang học kích nhầm).
- `wire-gauze` — nodes `[body]`; materials `[MeshStandardMaterial]`; features `[Torus Chamfered Edge Reflectors]` (vòng kiềng; đã bỏ feature dây điện kích nhầm).
- `incandescent-lamp-socket` — nodes `[body]`; materials `[MeshStandardMaterial, MeshBasicMaterial, MeshPhysicalMaterial]` (bóng thủy tinh); features `[Torus Chamfered Edge Reflectors, State Sync via userData, Electrical Terminal / Wiring]`.
- `plant-twig-leafy` / `plant-twig-bare` — nodes `[builtin-flask, liquid_body, body]` (bình gắn sẵn Vòng 18 + nước + cành); materials `[MeshStandardMaterial]`; features `[Torus Chamfered Edge Reflectors, Dynamic Liquid Level & Meniscus]`.
- `ph-indicator-strip` — nodes `[body, indicator_strip, indicator_pad]`; materials `[MeshStandardMaterial]`; features `[]` (11 ô thang màu `ph_scale_seg_00..10` đặt tên bằng template literal nên regex `.name = '...'` không bắt được — xem § Giới hạn).

## Thay đổi ở 24/36 mục cũ (đã rà từng cái, đều là sửa thật)

Bộ sinh mới cũng làm đầy các mục cũ — tất cả đều khớp code hiện tại, không
cái nào là artefact của regex:

- **Vật liệu `MeshPhysicalMaterial` bổ sung** (thủy tinh/nước/kim loại qua
  helper): `beaker-250`, `communicating-vessels-3way`,
  `distillation-flask`, `erlenmeyer-flask` (từ `[]`),
  `graduated-cylinder`, `magnifying-glass`, `optical-lens`,
  `optical-lens-box`, `optical-microscope`, `optical-prism`,
  `semicircular-slab`, `separatory-funnel`, `solid-block` (từ `[]`),
  `solid-sphere`, `spring-dynamometer`, `thermometer`, `vernier-caliper`,
  `water-dispenser`, `overflow-can`, `test-tube` (mục mới).
- **Node bổ sung**: `beaker-250` +`boiling_fx`
  (`ProceduralLabModels.ts:3783`, code đổi sau lần sinh JSON cũ);
  `overflow-can` +`pouring_lip` (`:3959`, code đổi sau lần sinh cũ);
  `frosted-f-object`, `optical-lamp`, `optical-lens`, `optical-screen`
  +`rider_saddle` (từ helper `buildOpticalRiderSaddle`, `:2329`).
- **Feature bổ sung (đúng)**: `digital-multimeter`
  +`Electrical Terminal / Wiring` (cọc đo thêm ở Vòng 13);
  `beaker-250` +`State Sync via userData` (`bubble.userData` /
  `puff.userData` ở phần sôi).
- **Feature gỡ bỏ (kích nhầm cũ)**: `electronic-balance`,
  `optical-lens-box`, `water-dispenser` mất
  `Optical Ray Tracing & Refraction` (trước đây kích nhầm trên `Gray` /
  `Tray`). `semicircular-slab`, `optical-lamp`, `optical-screen` GIỮ
  feature này (kích đúng trên `Laser Ray Box` / `Incident Ray` /
  `laser_rays` / `f_rays` / `rayOffset` / `rayAngle`).
- `distillation-flask`: chỉ đổi thứ tự materials (thứ tự chèn của Set),
  tập vật liệu không đổi + thêm `MeshPhysicalMaterial`.

## Giá trị danh nghĩa cần lab xác nhận

**Không có.** Vòng này không thêm số đo vật lý nào (không khối lượng,
kích thước, điện trở, chỉ số khúc xạ…): các mục mesh chỉ là tên node /
loại vật liệu / feature suy ra từ code builder. Không có gì cần lab đo
lại. (Các giá trị danh nghĩa cũ của Vòng 4/13/14 vẫn giữ nguyên trạng
thái `reported` ở nơi khác, không đụng tới.)

## Giới hạn đã biết của bộ sinh (ghi rõ, không giấu)

- Tên node đặt bằng **template literal** không được trích:
  `terminal_${terminalId}` (RES/RHE/SOC), `terminal_${id}_hitbox`,
  `ph_scale_seg_00..10` (LIT). Regex chỉ bắt `.name = '...'` dạng chuỗi
  thường. Muốn đủ phải đổi regex sang backtick — để lại cho vòng sau nếu
  cần, vì `verify-mapping` chỉ yêu cầu mục tồn tại, không yêu cầu đủ node.
- Feature `CanvasTexture Dynamic Readout` chỉ kích khi trong case có
  đúng chuỗi `CanvasTexture`. Thước (`createRulerScaleTexture`) và đồng
  hồ bấm giờ (`createStopwatchDisplayTexture`) tạo texture qua helper
  nên không có feature này dù mặt hiển thị là texture động — giới hạn
  của heuristic cũ, giữ nguyên để nhất quán với 36 mục trước.
- Feature vẫn là heuristic theo từ khóa (không phải phân tích ngữ nghĩa):
  `liquid` → `Dynamic Liquid Level & Meniscus` kích cả trên comment
  (`Ethanol spirit liquid inside` — đúng là có cồn lỏng nên chấp nhận).

## Checkpoint (parent chưa re-run; số dưới đây do agent triển khai đo)

- `npx tsx scripts/verify-mapping.ts`: **0 warning** —
  `Equipment count: 52`, `Mesh analysis count: 48`,
  `All equipment mapped to mesh analysis!`
- `npx tsx scripts/print-arch-analysis.ts`: exit 0 (đọc JSON mới bình thường).
- `npx tsc --noEmit`: exit 0.
- `npm run build`: exit 0; chunk chính `dist/assets/index-CFMhJEz1.js` =
  **971.285 B** (không đổi so với Vòng 19 — vòng này chỉ sửa
  `scripts/analyze-archetype-meshes.ts` + `scripts/archetype_mesh_analysis.json`,
  không chạm code sản phẩm).
- Toàn bộ script verify: **57/57 exit 0**; battery **2.195 PASS, 0 FAIL,
  3 SKIP** (không đổi — không thêm script mới; bản thân
  `verify-mapping.ts` là check của vòng này).

## File thay đổi

- `scripts/analyze-archetype-meshes.ts` — thêm 12 archetype; hàm
  `extractFunctionBody`; theo helper `build*` + `create*Material`;
  feature detection bỏ dòng nhãn + regex tia quang học.
- `scripts/archetype_mesh_analysis.json` — 36 → 48 mục (12 mới + 24 mục
  cũ được làm đầy/sửa kích nhầm như trên). Backup bản trước Vòng 20 đã
  lưu ở `/tmp/archetype_mesh_analysis.before-vong20.json` (chỉ để đối
  chiếu, không phải file giao).
- `docs/implementation/INTL_VONG20_MESH_WARNINGS.md` — doc này.
