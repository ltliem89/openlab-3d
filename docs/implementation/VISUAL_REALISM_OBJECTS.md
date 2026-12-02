# Hiện thực hóa ngoại hình vật thể — Visual Realism Objects

Song song với Vòng 52 (trực quan cầm–buông–rơi). Chỉ sửa ngoại hình vật thể
(material / màu / hình học / chi tiết) trong `src/three-runtime/ProceduralLabModels.ts`
— file V52 chưa chạm (mtime 2026-11-28, kiểm tra lại trước mỗi lượt sửa).
KHÔNG chạm logic tay, guards/solver/rubric, i18n, App.tsx.
KHÔNG chạm `LabViewport3D.tsx` (V52 đang sửa), `hand-tracking/*`.

## §1 Khảo sát — danh sách vật thể và chỗ định nghĩa ngoại hình

Nguồn sự thật: `src/data/mockCatalog.ts` (`MOCK_EQUIPMENT_ASSETS`,
`proceduralArchetype`) → `buildProceduralEquipmentGroup()` trong
`src/three-runtime/ProceduralLabModels.ts:3350–8491` (56 archetype).
Môi trường (bàn/sàn/tường/kệ): `src/three-runtime/LabEnvironmentEngine.ts`
— KHÔNG sửa trong vòng này (ảnh hưởng toàn cảnh, ngoài phạm vi "từng vật thể").
Scene đã có RoomEnvironment + PMREM + ACES (LabViewport3D.tsx:4312–4333) nên
`envMapIntensity` có tác dụng thật với kim loại/thủy tinh.

| # | Vật (archetype) | Định nghĩa ngoại hình | Trạng thái trước sửa |
|---|---|---|---|
| 1 | Cân điện tử (electronic-balance) | ProceduralLabModels.ts:3384 | Đã tốt: vỏ Physical clearcoat 1, đĩa inox, LCD canvas |
| 2 | Ống đong (graduated-cylinder) | :3633 | Đã tốt: thủy tinh `createGlassMaterial` + nước PBR + meniscus |
| 3 | Cốc (beaker-250) | :3716 | Đã tốt: thủy tinh, vạch chia, môi rót, bọt sôi + hơi nước |
| 4 | Bình tràn (overflow-can) | :3843 | Đã tốt: inox + thủy tinh + nước |
| 5 | Lực kế lò xo (spring-dynamometer) | :4085 | Ổn: thép + nhựa; vạch đỏ Basic (vạch in — đúng) |
| 6 | Thước cặp (vernier-caliper) | :4192 | Ổn: thép đen + vạch cyan Basic (vạch in — đúng) |
| 7 | Quả cân chuẩn (calibration-weight) | :4443 | Đã tốt: đồng thau vân xước canvas + clearcoat + envMapIntensity 1.9 |
| 8 | Trụ nhôm (solid-cylinder) | :4498 | Đã tốt: nhôm vân xước + viền sáng |
| 9 | Quả cầu thép (solid-sphere) | :4548 | Đã tốt: thép vân xước; vòng đế nhựa đen r=0.9 (đế cao su — đúng) |
| 10 | Hộp đồng (solid-block) | :4578 | Dùng helper kim loại chung |
| 11 | Trụ rỗng (hollow-cylinder) | :4628 | Đồng thau + lõi tối |
| 12 | Bình tam giác (erlenmeyer-flask) | :4666 | Đã tốt: thủy tinh + nước |
| 13 | Giá đỡ (retort-stand) | :4718 | Ổn: thép sơn đen + đế gang |
| 14 | Thấu kính (optical-lens) | :4780 | Đã tốt: thủy tinh + khung chrome/đồng |
| 15 | Nguồn laser (laser-source) | :4880 | Ổn: decal vàng Basic (tem in — đúng), LED xanh Basic (đèn báo — đúng), tia Basic (tia sáng — đúng) |
| 16 | Bán cầu thủy tinh (semicircular-slab) | :4936 | Ổn: 3 màu Basic đều là tem/LED/điểm sáng — không phải vật rắn |
| 17 | Lăng kính (optical-prism) | :5180 | Thủy tinh + đế |
| 18 | Kính lúp (magnifying-glass) | :5224 | Thủy tinh + vành đồng |
| 19 | Điện kế (galvanometer) | :5283 | Ổn: mặt số canvas + kim đỏ |
| 20 | Đồng hồ vạn năng (digital-multimeter) | :5396 | Ổn: vỏ vàng cao su r=0.55 (đúng chất cao su) |
| 21 | Cuộn cảm + LED (induction-coil-led) | :5504 | Ổn: LED emissive theo trạng thái (verify-scientific-interaction khóa) |
| 22 | Bát sứ (porcelain-dish) | :5576 | **SỬA**: sứ trắng dùng Standard r=0.14 — men sứ thật phải là Physical clearcoat (hồ sơ khoa học `scientific-profiles.ts:694` cũng ghi MeshPhysicalMaterial Glazed Porcelain r=0.1); ngọn lửa trong bát KHÔNG có đèn — đốt cồn trong bát không sáng cảnh xung quanh |
| 23 | Phễu chiết (separatory-funnel) | :5664 | Đã tốt: thủy tinh + khóa nhựa đỏ/xanh |
| 24 | Bình cầu (distillation-flask) | :5800 | Đã tốt: thủy tinh |
| 25 | Công tắc (switch-spst) | :5886 | Ổn: nhựa đen + đồng thau |
| 26 | Lưới thép (wire-gauze) | :5959 | Dùng texture lưới chung |
| 27 | Kính hiển vi (optical-microscope) | :5971 | Đã tốt: sơn trắng + chrome + đồng |
| 28 | Mô hình ADN (dna-double-helix) | :6192 | Ổn: nhựa màu |
| 29 | Nhiệt kế (thermometer) | :6283 | Ổn: cột cồn đỏ r=0.2 trong ống thủy tinh; vạch Basic (vạch in — đúng) |
| 30 | Đèn cồn (alcohol-burner) | :6353 | Đã tốt: bình thủy tinh vát + cồn xanh nhạt (tô màu cố ý để thấy mực) + bấc cotton + ngọn lửa + PointLight |
| 31 | Thước 30 cm (ruler-30) | :6433 | Ổn: thước thép |
| 32 | Đồng hồ bấm giây (digital-stopwatch) | :6460 | Ổn: nhựa đen + nút thép |
| 33 | Ống nghiệm (test-tube) | :6500 | Đã tốt: thủy tinh + nước + giá xám |
| 34 | Bình cấp nước (water-dispenser) | :6560 | Đã tốt: nước PBR + meniscus; vòng cổ vòi Basic cyan (vòng phát sáng — đúng), tay van cyan (mã màu — giữ) |
| 35 | Bàn quang học (optical-bench) | :6864 | Ổn: ray nhôm + rider |
| 36 | Đèn quang học (optical-lamp) | :6982 | Đã tốt: vỏ anodized + chrome + đồng + PointLight theo `isLampLit`; **SỬA NHỎ**: con trỏ núm xoay là khối Basic xanh phẳng (0x38bdf8) — phải là chi tiết phát sáng |
| 37 | Vật F mờ (frosted-f-object) | :7212 | Ổn: mặt F đổi texture theo đèn |
| 38 | Màn hứng (optical-screen) | :7296 | Ổn |
| 39 | Nguồn quang (optical-power-supply) | :7390 | Ổn: LED emissive theo trạng thái |
| 40 | Hộp thấu kính (optical-lens-box) | :7493 | Ổn: hộp gỗ nâu + lót nỉ đen |
| 41 | Đòn bẩy (lever-balance-apparatus) | :7627 | Ổn: gang sơn + thép |
| 42 | Bình thông nhau (communicating-vessels-3way) | :7851 | Đã tốt: thủy tinh + nước |
| 43 | Mẫu hóa chất (chemical-sample) | :8050 | Ổn: bột trắng mờ r=0.95 (đúng), nắp xanh r=0.5 (nhựa PP — đúng), nhãn giấy |
| 44 | Điện trở mẫu (resistor-sample) | :8111 | **SỬA**: thân gốm 0xd6a35c r=0.6 — điện trở thật là gốm/epoxy bóng (r~0.3 + clearcoat) |
| 45 | Biến trở (rheostat) | :8196 | Ổn: sứ + đồng |
| 46 | Đui đèn sợi đốt (incandescent-lamp-socket) | :8297 | **SỬA (lỗi thật)**: dây tóc `emissiveIntensity: 0.6` CỐ ĐỊNH — bóng sáng cả khi chưa có điện (trái P02 "đèn CHỈ sáng khi isLampLit"); đui đèn KHÔNG có PointLight nào — bóng sáng mà không chiếu sáng cảnh. App reconcile đã ghi `isLampLit: branch.isLit` cho linh kiện mạch (App.tsx:2401); sync `applyInstanceStateToObject3D` chưa có nhánh cho archetype này |
| 47–48 | Cành cây (plant-twig-leafy/bare) | :8350 | Dùng helper chung (bình tam giác + cành/lá) |
| 49 | Giấy pH (ph-indicator-strip) | :8403 | Ổn: giấy mờ r=0.9 |

Helper dùng chung (đã tốt, chỉ chỉnh nhẹ): `createGlassMaterial()` (:2413,
thủy tinh borosilicate PBR, opacity 0.26, clearcoat 1) — thêm
`envMapIntensity: 1.15` để thủy tinh bắt phản xạ môi trường;
`createReflectiveMetalWeightMaterial()` (:442, vân xước canvas);
`FLUID_PROFILES` (:2460) + `createWaterMaterial()` (:2638);
`createStreamMaterial()` (:2677).

## §2 Đã đổi (chỉ trong ProceduralLabModels.ts)

1. **Thủy tinh chung** (`createGlassMaterial`): thêm `envMapIntensity: 1.15` —
   mọi đồ thủy tinh (cốc, bình, ống nghiệm, bóng đèn…) bắt phản xạ phòng
   rõ hơn. Không đổi opacity/màu (giữ chất lỏng bên trong luôn thấy rõ).
2. **Bát sứ** (`porcelain-dish`): `porcelainMat` Standard → Physical,
   roughness 0.14 → 0.12, thêm `clearcoat: 1.0, clearcoatRoughness: 0.08,
   envMapIntensity: 1.1` — men sứ bóng đúng vật thật, khớp hồ sơ khoa học
   (`scientific-profiles.ts:694` đã ghi MeshPhysicalMaterial Glazed Porcelain).
   `MeshPhysicalMaterial` kế thừa `MeshStandardMaterial` nên mọi `instanceof`
   cũ vẫn đúng.
3. **Lửa bát sứ**: thêm PointLight `dish_flame_light` (0xfbbf24, 0.85, 0.6)
   trong `flame_group` — đốt cồn trong bát giờ chiếu sáng cảnh như đèn cồn.
   Nằm trong group ẩn mặc định nên khi lửa tắt thì đèn không chiếu.
4. **Đui đèn sợi đốt** (`incandescent-lamp-socket`) — sửa lỗi thật:
   - Dây tóc đặt tên `filament`, `emissiveIntensity` ban đầu 0.6 → 0.0
     (tối khi chưa có điện).
   - Thêm PointLight `socket_lamp_light` (0xffedd5, 0, 0.45, 1.8) tại bóng.
   - Thêm nhánh sync trong `applyInstanceStateToObject3D`:
     `isLampLit === true` → dây tóc emissiveIntensity 2.4 + đèn 0.6;
     ngược lại → 0 + 0. Cùng nguồn sự thật `isLampLit` như đèn quang học.
5. **Đèn quang học**: con trỏ núm xoay Basic xanh phẳng → Standard
   (color 0x0f172a, emissive 0x38bdf8, emissiveIntensity 0.9, roughness 0.4)
   — chi tiết phát sáng thay vì khối nhựa xanh phẳng.
6. **Điện trở mẫu**: thân gốm Standard r=0.6 → Physical r=0.32 +
   clearcoat 0.55 / clearcoatRoughness 0.25 (gốm epoxy bóng). Vạch màu giữ nguyên.

Không đổi: màu cồn xanh nhạt trong đèn cồn/bát sứ (tô màu cố ý để học sinh
thấy mực chất lỏng — cồn thật không màu nhưng đổi thành không màu thì mất
mực); mọi vạch chia/tem/LED/tia sáng dùng MeshBasicMaterial (đúng bản chất
vạch in / nguồn sáng); mọi số đo/hình học (không đổi kích thước vật nào).

## §3 Kiểm chứng

- `npx tsc --noEmit`: **0 lỗi** (exit 0, chạy trực tiếp; log
  `visual-realism-tsc.log` trống = không lỗi).
- `npm run build`: **0 lỗi**; chunk chính `dist/assets/index-DNHIrWc5.js`
  **1.015.290 B** theo KÍCH THƯỚC (< 1.048.576 B, dưới báo động 1.030.000 B;
  V51 là 1.013.993 B, +1.297 B cho nhánh sync + 2 PointLight). Build này chỉ
  dùng để đo chunk rồi khôi phục lại dist của V52 (`index-DfDX7Os_.js`) —
  không ghi đè dist của agent V52 đang chạy.
- Kiểm tra hành vi riêng (script throwaway
  `scripts/visual-realism-check-tmp.ts`, đã xóa sau khi chạy; log
  `visual-realism-check.log`): **16 PASSED, 0 FAILED, 0 SKIPPED** — dây tóc
  tối lúc dựng (0) → 2.4 khi `isLampLit=true` → 0 khi false; đèn đui 0 →
  0.6 → 0; bát sứ Physical clearcoat, roughness 0.12, có đèn lửa 0.85;
  thủy tinh envMapIntensity 1.15; thân điện trở Physical clearcoat 0.55,
  roughness 0.32; con trỏ núm đèn emissiveIntensity 0.9.
- i18n: KHÔNG chạm i18n (không thêm/sửa key nào) — không chạy lại
  `verify-i18n.ts`.
- Script chạy lại (khóa file đã sửa), tất cả xanh:
  - `scripts/verify-scientific-interaction.ts`: **24/24 PASS**
    (log `visual-realism-sci-interaction.log`).
  - `scripts/verify-fluid-micro-realism.ts`: **4/4 PASS**
    (log `visual-realism-fluid-micro.log`).
  - `scripts/verify-fluid-simulation-realism.ts`: **10/10 PASS**
    (log `visual-realism-fluid-sim.log`).
  - `scripts/verify-assembly-acceptance.ts`: **đạt nghiệm thu RWSS v1.1.1**
    (P0=0, P1=0, P2=0, P3=0; log `visual-realism-assembly.log`).
  - Script V52 `verify-vong52-truc-quan-vat-ly.ts` KHÔNG khóa vật nào trong
    danh sách sửa (đã grep: 0 khớp porcelain/filament/flame/liquid/glass) —
    không chạy lại vì V52 đang giữ script đó; V52 tự chạy khi xong.
- Kiểm tra xung đột V52: `ProceduralLabModels.ts` mtime 2026-11-28 lúc bắt
  đầu, 2026-11-30 14:14 UTC lúc kết thúc (chỉ đổi bởi lượt sửa này) —
  V52 không chạm file trong suốt quá trình. Không sửa `LabViewport3D.tsx`,
  `App.tsx`, `hand-tracking/*`.

## §4 Lệch / xung đột

- Không có xung đột với V52: mọi sửa nằm trong `ProceduralLabModels.ts`
  (build + sync), V52 làm trong `LabViewport3D.tsx` / `App.tsx` /
  `hand-tracking/*`. Không vùng nào bị ghi đè.
- Không lệch khỏi thiết kế: 6 điểm sửa đúng danh sách §2; không đổi kích
  thước/hình học vật nào, không đổi số đo, không đổi hành vi cầm/nắm/buông.
- Giới hạn còn lại (không làm trong vòng này, ghi để vòng sau):
  - Môi trường phòng (bàn/sàn/tường/kệ, `LabEnvironmentEngine.ts`) chưa
    chạm — bàn gỗ/sàn/tường vẫn vật liệu cũ.
  - Ngọn lửa vẫn là hình nón MeshBasicMaterial (đúng bản chất nguồn sáng
    nhưng chưa có hiệu ứng khói/lửa động); đèn cồn đã có PointLight, bát sứ
    nay cũng có.
  - Cồn trong đèn cồn/bát sứ vẫn tô xanh nhạt cố ý (xem §2) — cồn thật
    không màu.
  - Chưa có kiểm chứng trực quan bằng mắt trên trình duyệt (không mở được
    localhost từ VM này) — parent/user kiểm tra bằng mắt khi chạy bản local.
