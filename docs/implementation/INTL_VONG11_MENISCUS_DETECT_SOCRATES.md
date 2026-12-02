# Vòng 11 — Meniscus + điểm phát hiện ngộ nhận + Socrates EN + localize số

**Ngày:** 2026-11-27 · **Phạm vi:** INT (chuẩn quốc tế) · **Trạng thái:** đã cài đặt + kiểm định local, CHƯA đẩy lên GitHub (chờ Vòng 6–10 được đẩy trước — xem cuối doc).

Vòng 11 hoàn thiện 3 việc còn dở của Vòng 10 và 1 việc mới: (b) nối điểm phát hiện runtime cho 3 ngộ nhận cũ (MICROSCOPE_NEAR_FIRE, LAMP_NO_POWER, CYLINDER_DROP_HEAVY), (a) ngộ nhận thứ 8 MENISCUS_PARALLAX, (d) localize tham số số của `translate()`, (c) dịch modal Socrates sang EN.

## 1. (b.0) Helper chống lặp — `tryTriggerMisconceptionOnce`

`src/domain/CognitiveNeuralEngine.ts` (cạnh `triggerSocraticMisconception`):

```ts
tryTriggerMisconceptionOnce(condition): boolean
```

- Nếu `_firedMisconceptions.has(condition)` → return `false`.
- Ngược lại: add vào Set, gọi `triggerSocraticMisconception(condition)`, return `true`.
- `triggerSocraticMisconception` giữ nguyên. Các điểm gọi trong `syncSceneInstances` (mẫu TARE) thu gọn thành 1 dòng qua helper này.

Hệ quả: mỗi ngộ nhận chỉ mở modal đúng 1 lần trong một mount — học sinh phải reload trang mới được thử lại (ghi rõ cho việc kiểm tay).

## 2. (b.1) MICROSCOPE_NEAR_FIRE — kính hiển vi gần lửa

Preset `cognitiveTopology.ts:221-243` (cảnh báo khi khoảng cách ngọn lửa–kính hiển vi < 35 cm; corrective: giữ ≥ 50 cm).

Hàm pure mới `detectMicroscopeNearFire(instances)` (export để test, cạnh `detectBalanceNoTare`):

- MIC-0001 (`OL3D-EQP-MIC-0001`) visible, không trên kệ + ALC-0001 (`OL3D-EQP-ALC-0001`) visible + (`isFlameLit === true` || `isHeating === true`) + khoảng cách ngang `hypot(dx, dz) < 0,35 m` (dùng XZ, không dùng 3D; ngưỡng 0,35 m khớp đúng con số trong câu hỏi preset).
- Đã kiểm tra khi code: không workflow nào đặt MIC và ALC cùng lúc (WF-11 đặt ALC sát cốc, không có MIC) — detector không false-positive trên workflow hiện có.
- Gọi trong `syncSceneInstances` qua helper b.0.

## 3. (b.2) LAMP_NO_POWER — đèn halogen trên ray quang học không sáng

Preset `cognitiveTopology.ts:198-220` (đáp án đúng: nối 2 dây vào hộp nguồn DC 6–12 V và bật công tắc).

Hàm pure mới `detectLampNoPower(instances)` (không đổi signature `syncSceneInstances` — cách 2):

- OLP-0001 visible, không trên kệ + PSU-0001 (archetype `optical-power-supply`) visible + công tắc đèn bật (`instanceState.isPoweredOn !== false`, mặc định BẬT) + `instanceState.isLampLit === false` (chỉ khi là `false` tường minh; `undefined` = chưa reconcile, không trigger).
- **Bẫy đã xử lý (App.tsx:1397):** `isLampLit = hasPsuOnBench ? circuitState.isLampLit : isLampSwitchOn` — khi chưa có PSU trên bàn, đèn sáng theo công tắc (mặc định bật). Trigger CHỈ khi đã có PSU trên bàn mà đèn vẫn tối; trường hợp chưa có PSU thì đèn đang sáng nên không có ngộ nhận để phát hiện.
- **Thứ tự reconcile đã xác nhận khi code:** App render ghi `isLampLit` (App.tsx:1700) TRƯỚC effect `syncSceneInstances` của LabViewport3D (:10408) trong cùng tick, nên đọc trạng thái đã reconcile là đúng.
- Gọi trong `syncSceneInstances` qua helper b.0.

## 4. (b.3) CYLINDER_DROP_HEAVY — thả vật nặng vào ống đong

Preset `cognitiveTopology.ts:290-312` (thả rơi tự do khối kim loại đặc từ miệng ống xuống đáy chứa nước → xung lực vỡ đáy; thao tác đúng: nghiêng ống 45°, trượt nhẹ dọc thành).

**Sai lệch so với thiết kế — ghi rõ:** công thức thiết kế `dropHeightM = draggedY − rimY` KHÔNG thể chạy: trong lúc kéo chuột, app giữ vật ở `carryY = 0,21 m` khi hover inside-vessel (LabViewport3D pointermove) — THẤP HƠN miệng ống CYL ở 0,255 m (CYL-0001 boundingBoxM height 0,255, anchor base-center, mockCatalog.ts:91-165); và `scene.instances` không cập nhật trong lúc kéo nên `draggedInst.transform.positionM[1]` là giá trị trước khi kéo. Đã cài đặt thay bằng **quãng rơi từ lúc thả tới đáy bình**:

- `LabViewport3D` prop `onPhysicalDockInteraction` thêm tham số thứ 5 tùy chọn `releaseHeightM?: number`; pointerup truyền `ds.targetPos.y − BENCH_SURFACE_Y` (0,21 m khi hover inside-vessel).
- `App.tsx` `handlePhysicalDockInteraction` nhận tham số thứ 5; sau `setScene` kiểm tra: slot === `'inside-vessel'` && đích là graduated-cylinder && vật là specimen (`kind: 'specimen'`) && mới thả vào (`attachedToInstanceId !== targetInstanceId`) && `releaseHeightM` hữu hạn; `dropHeightM = releaseHeightM − finalPositionM[1]` (0,016 m cho inside-vessel) → 0,194 m.
- Hàm pure export `detectCylinderDropHeavy(massG, dropHeightM)` trong engine; trigger khi `referenceMass ≥ 50 g` VÀ `dropHeightM ≥ 0,10 m` (hằng `CYLINDER_DROP_HEAVY_MIN_MASS_G = 50`, `CYLINDER_DROP_HEAVY_MIN_DROP_M = 0.1`). Khối lượng qua `dryMassG` sẵn có (`referenceMass ?? 66.25`).
- **Ngưỡng 50 g / 10 cm là heuristic — cần lab xác nhận:** năng lượng va chạm m·g·h và ngưỡng vỡ thủy tinh chưa có số liệu phòng lab (vd 50 g từ 10 cm ≈ 0,05 J). Ngưỡng 50 g loại vỏ nhôm rỗng 18,6 g và mẫu 33 g.
- Không cần event type mới — trigger gọi trực tiếp `cognitiveNeuralEngine.tryTriggerMisconceptionOnce('cylinder_drop_heavy')` từ handler dock trong App (App đã import engine). Chống lặp nhờ helper b.0.
- **Giới hạn:** thả bằng tay camera (`stepDrop`, App.tsx:2364) KHÔNG đi qua handler dock, nên thả tay vào CYL lần đầu sẽ không trigger. Ghi rõ, không sửa `stepDrop` ở vòng này.

## 5. (a) Meniscus — ngộ nhận thứ 8, phát hiện theo SỰ KIỆN

### Vì sao phải theo sự kiện

Góc nhìn mặc định của camera ≈ 30° từ trên xuống (LabViewport3D.tsx:3810-3820), ngưỡng thị sai chỉ ~7,5°. Kiểm tra theo trạng thái scene sẽ mở modal cho MỌI học sinh ngay từ đầu. Meniscus chỉ được phát hiện lúc học sinh bấm **"Xác nhận số đọc"** — không có trong `syncSceneInstances`.

### Công thức

`calculateParallaxError(innerRadiusMm = 13,5, viewAngleDeg)` (IsoGUMMetrologyEngine.ts:411-440, không sửa — chỉ gọi): Δh = R·tan θ; ΔV = π·R²·Δh/1000 = π·R³·tan θ/1000 ml. Với R = 13,5 mm: ΔV ≈ 7,73·tan θ ml. ĐCNN ống đong CYL ±1 ml (Vòng 6): ΔV = 1 ml ⇔ θ = 7,37°. **Ngưỡng trigger: |θ| ≥ 7,5°** (ΔV ≈ 1,02 ml; θ = 8° → ΔV ≈ 1,09 ml, khớp test sẵn có verify-continuous-physics-core.ts:290-292). Ngưỡng 0,25° trong `guidelineVi` của engine là ngưỡng "coi như chính xác", không phải ngưỡng phát hiện.

### Góc nhìn (helper pure mới `src/three-runtime/meniscusMath.ts`)

```ts
computeMeniscusViewAngleDeg(camWorldPosM, cylBaseWorldPosM, baseLiquidLevelMl)
```

- Cả 2 đầu vào là tọa độ WORLD (Y đã gồm BENCH_SURFACE_Y).
- `meniscusY = cyl.transform.positionM[1] + baseLiquidLevelMl × 0,001746` (m; tiết diện ống π·13,5² ≈ 5,726 cm² → 1 ml ≈ 0,1746 cm; giả định R = 13,5 mm giống default của engine).
- `θ = atan2(camY − meniscusY, hypot(camX − cylX, camZ − cylZ))` (độ; > 0 = nhìn từ trên xuống); khoảng cách ngang < 0,05 m → θ = 85° (coi là "không đọc được").
- KHÔNG dùng `90° − getPolarAngle()` làm góc chính (góc cực đo quanh target cao hơn mặt bàn 5 cm, mặt cong cao hơn đáy ống ~8,7 cm ở 50 ml — sai số proxy tới vài độ).
- Camera không bao giờ nhìn từ dưới lên (`orbit.maxPolarAngle = Math.PI/2 − 0,02`) → nhánh "đọc thiếu" (θ âm) không tới được trong app thật, nhưng helper vẫn trả θ âm đúng toán học.

### Nút "Xác nhận số đọc"

- `BottomWorkspaceTray` thêm prop tùy chọn `onConfirmVolumeReading?: (cylInstanceId: string) => void`, memo `confirmCylInstance` (ống đong visible có chất lỏng > 0, không trên kệ), nút "Xác nhận số đọc" (key i18n mới `reading.confirmVolume`, song ngữ) cạnh dòng thể tích live.
- App truyền callback xuống tray → dispatch `window.dispatchEvent(new CustomEvent('openlab:confirm-volume-reading', { detail: { cylInstanceId } }))`.
- Handler đặt trong `LabViewport3D` (nơi duy nhất có cả `cameraRef`/`orbitRef` và `cognitiveNeuralEngine` — import sẵn :46), đăng ký trong mount effect cạnh các neural-drag listener: đọc camera + instances, tính θ, gọi `IsoGUMMetrologyEngine.calculateParallaxError(13,5, θ)`, log `VOLUME_READING_CONFIRMED` (mọi lần bấm, `accepted = |θ| < 7,5`), notify `reading.confirmedOk` khi chấp nhận, ngược lại `tryTriggerMisconceptionOnce('meniscus_parallax')`.
- Không chạm guard WF-02/WF-01.

### Log

Hằng mới `LAB_EVENT_VOLUME_READING_CONFIRMED = 'VOLUME_READING_CONFIRMED'` (LabEnvironmentEngine.ts:1288-1292, cạnh 3 hằng Vòng 5). Payload: `{ cylInstanceId, readVolumeMl, trueVolumeMl, viewAngleDeg, parallaxMl, accepted: boolean }`. `readVolumeMl = trueVolumeMl = baseLiquidLevelMl` lúc bấm — số đọc và số thật trùng nhau trong mô phỏng, cái sai là góc đọc, không phải số; `parallaxMl = ΔV` tính từ θ là thước đo sai số. Key tóm tắt mới `log.volumeReadingOk` / `log.volumeReadingBad` (vi/en, params `{v, angle, dv}`); `LabEventLogSummaryParams` thêm 3 trường phẳng tùy chọn; `renderLogSummary` trong LabEnvironmentSpecModal thêm nhánh dịch trực tiếp khi có `summaryKey` + params phẳng (không cần `reasonKey`).

### Preset

- Union `cognitiveTopology.ts:80` thêm `'meniscus_parallax'` (thành 8 giá trị); entry `MISCONCEPTION_MENISCUS_PARALLAX` cuối mảng (sau BALANCE_NO_TARE).
- 3 options `m_opt1/m_opt2/m_opt3`, đúng 1 (m_opt2): "Phải đặt mắt ngang đáy mặt cong, tia nhìn vuông góc thành ống thì mới đọc đúng vạch" (corrective: "Hạ camera/xoay góc nhìn xuống ngang mực nước rồi bấm Xác nhận số đọc lại.").
- Sai 1: "Nhìn từ trên xuống vẫn đọc đúng vì vạch chia rõ" (tia nhìn xiên chiếu mặt cong lên cao hơn, đọc thừa ΔV ml). Sai 2: "Cứ đọc vạch cao nhất của mặt cong là đúng" (với nước — mặt cong lõm — phải đọc đáy mặt cong).
- Insight: ΔV = πR³tan θ; ở θ = 8°, ΔV ≈ 1,09 ml > ĐCNN ±1 ml; chỉ đúng khi θ < 7,5°. **Phạm vi: nước/dung dịch nước (mặt cong lõm). Thủy ngân (mặt cong lồi, đọc đỉnh) ngoài phạm vi — không làm.**
- Đếm lại: 8 entry; QTI generator chạy lại → 8 file (`scripts/output/qti/MISCONCEPTION_MENISCUS_PARALLAX.xml`, correctResponse = m_opt2). Các assertion đếm 7 → 8: `verify-all-formulas-and-stages.ts:282-283`, `verify-vong7-scorm-tmp.ts:181-186`, `verify-vong7.ts:252`, `verify-vong10-misconception7.ts` (preset + QTI + "7 mục còn lại"); comment `generate-qti-items.ts:34-36`; doc `INTL_VONG7_CHUNK_SCENE_I18N_LTI_GUM.md:153-154` (preset 7 → 8).

## 6. (d) Localize tham số số — `translate()` format theo locale

Hai thay đổi đúng 2 chỗ:

1. **`translate()` (LanguageContext.tsx:122-143):** trong nhánh `value.replace`, nếu `typeof v === 'number'` thì format bằng `new Intl.NumberFormat(LOCALE_BY_LANG[lang], { useGrouping: false, minimumFractionDigits: 0, maximumFractionDigits: 2 })`. `useGrouping: false` là BẮT BUỘC (không có nó, param nguyên 1450/2026 sẽ render "1.450"/"2.026" (vi) — sai hoàn toàn); `minimumFractionDigits: 0` để 1 → "1", 800 → "800"; `maximumFractionDigits: 2` đủ cho mọi param hiện tại (0,03 / 66,25 cần 2 chữ số). **Giới hạn:** param cần > 2 chữ số thập phân thì tiếp tục truyền chuỗi định dạng sẵn (escape hatch hiện tại, không phá). Mọi param số hiện tại đều nguyên nên render giống hệt `String(v)` — chỉ rhoHint (sau thay đổi 2) là đổi từ sai thành đúng. An toàn cho test (J) (verify-i18n.ts:498-540).
2. **`rhoHintParams` thành số thô + đưa ± vào template (ExperimentWorkflowEngine.ts:310-311):** `{ vU: 1, v: 24.5, vRel: 5.8, mU: 0.03, m: 66.25, mRel: 0.05 }`; template vi (vi.ts:220) / en (en.ts:216) nhận `±` trước placeholder. Kết quả: vi → `±1 ml trên 24,5 ml (≈5,8%) … ±0,03 g trên 66,25 g (≈0,05%)` — giống hệt chuỗi Vi gốc (ExperimentWorkflowEngine.ts:303); en → `±1 ml out of 24.5 ml (≈5.8%) … ±0.03 g out of 66.25 g (≈0.05%)` — hết dấu phẩy.
- Test N8/N9 trong verify-i18n.ts cập nhật sang param số + assert en có '24.5 ml'/'0.03 g', không có '24,5'.
- **Ngoài phạm vi Vòng 11 (ghi chú, không làm):** các chuỗi `reasonVi` fallback nhúng `toFixed(1)` với dấu chấm (vd WF-01 s2c "85.0 g") — hiển thị vi cũng đang dùng dấu chấm; muốn sửa phải format lúc sinh `reasonVi` (guard không biết lang). Để vòng sau.

## 7. (c) Modal Socrates song ngữ EN — thiết kế C1

- **Hiện trạng trước vòng:** modal render trực tiếp các trường `*Vi`; `answerSocraticQuestion` trả `{ isCorrect, feedbackVi, actionVi }`; 9 chuỗi chrome hard-code; modal không import LanguageContext, không có trong `splitFilesI` của verify-i18n.ts.
- **Chọn C1 (trường `*En` song song), KHÔNG chọn C2 (key i18n):** thêm trường `*En` vào `SocraticMisconception` (hazardTitleEn, socraticQuestionEn, scientificInsightEn; mỗi option: answerTextEn, socraticFeedbackEn, correctiveActionEn); `answerSocraticQuestion` trả thêm `feedbackEn`, `actionEn`; modal dùng `useLanguage()` + `pick(vi, en)` = `lang === 'en' && en ? en : vi` cho từng chuỗi (fallback về Vi, không bao giờ render trống). Vì sao không C2: QTI generator đọc trực tiếp các trường Vi từ preset — C2 bắt generator phải resolve key qua bảng vi.ts (chạm vào pipeline QTI/SCORM đang xanh). C1 giữ QTI KHÔNG đổi một dòng nào. Chrome modal (9 chuỗi) đưa vào vi.ts/en.ts dưới section `socratic.*`.
- **Đếm chính xác:** 8 entry × 3 trường (hazard, question, insight) = 24; options tổng = 3+2+2+2+2+2+3+3 = 19 options × 3 trường (answer, feedback, corrective) = 57; tổng preset = **81 chuỗi** + 9 chuỗi chrome = **90 chuỗi** toàn vòng (c). Dịch tay toàn bộ (thuật ngữ: "short-circuit" = đoản mạch, "meniscus" = mặt cong, "wire gauze" = lưới tản nhiệt, "tare" = trừ bì). Không dùng máy dịch. LaTeX `$...$` giữ nguyên qua RichMathText (dùng được cả 2 ngôn ngữ).
- **Rủi ro chunk:** `cognitiveTopology.ts` 22.208 byte trước vòng; thêm En gần như nhân đôi preset → +~20 KB. Engine được import bởi LabViewport3D.tsx:46 (chunk chính) nên ăn vào biên 40.392 B còn lại sau Vòng 10. **Kết quả đo thật sau build: xem §8.** Nếu vượt trần 1.048.576 B thì KHÔNG cắt tính năng — tách preset En sang chunk lazy (theo mẫu vi.ts/en.ts lazy ở Vòng 8) ở Vòng 12.
- **Kiểm chứng:** verify-i18n.ts thêm `'src/components/modals/SocraticTutorModal.tsx': []` vào `splitFilesI` + probe N10 (render modal ở lang='en', assert không còn ký tự Việt trừ LaTeX — cắt `<annotation>` + attribute + tag trước khi quét; import modal kéo `katex.min.css` nên tsx/Node skip phần render, kiểm tay trên browser thật). Script mới `verify-vong11-socratic-en.ts`: 8/8 entry đủ trường En; mỗi entry đúng 1 option đúng; `answerSocraticQuestion` trả feedbackEn/actionEn khớp option; QTI vẫn 8 file Vi không đổi.

## 8. Kiểm định (chạy trong `~/workspace/openlab-3d-v250-run`)

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0 — chunk chính **1.058.471 B** (file `dist/assets/index-*.js`), **VƯỢT trần 1.048.576 B đúng 9.895 B**. Nguyên nhân: preset En song song (+~20 KB minified) + entry meniscus + code handler mới. Theo thiết kế: KHÔNG cắt tính năng — tách preset En sang chunk lazy ở **Vòng 12** (theo mẫu vi.ts/en.ts lazy ở Vòng 8). |
| `npx tsx scripts/verify-all-15-workflows.ts` | 77 PASSED |
| `npx tsx scripts/verify-wf07-wf08-guards.ts` | 27 PASSED |
| `npx tsx scripts/verify-wf09-wf15-guards.ts` | 71 PASSED |
| `npx tsx scripts/verify-hand-tracking.ts` | 31 PASSED |
| `npx tsx scripts/verify-vong4-guards.ts` | 96 PASSED |
| `npx tsx scripts/verify-vong5-guide-gravity.ts` | 62 PASSED |
| `npx tsx scripts/verify-vong6-intl.ts` | **33 PASSED / 1 FAILED** — fail duy nhất là kiểm tra chunk chính < 1.048.576 B (đo thật 1.058.471 B). Đã dự kiến trong thiết kế; fix = tách preset En sang chunk lazy ở Vòng 12. |
| `npx tsx scripts/verify-vong6-xapi-gum.ts` | 60 PASSED |
| `npx tsx scripts/verify-vong7.ts` | **42 PASSED / 1 FAILED** — fail duy nhất là kiểm tra chunk chính < 1.048.576 B (cùng nguyên nhân với vong6-intl, đo thật 1.058.471 B). |
| `npx tsx scripts/verify-vong7-scorm-tmp.ts` | 40 PASSED |
| `npx tsx scripts/verify-i18n.ts` | **204 PASSED, 0 FAILED, 2 SKIPPED** (mở rộng: N8/N9 param số + N10 modal EN + splitFilesI thêm SocraticTutorModal; 2 skip là render probe bị chặn bởi KaTeX CSS trong tsx/Node — giới hạn đã biết). |
| `npx tsx scripts/verify-vong9-bench-clamp.ts` | 44 PASSED |
| `npx tsx scripts/verify-vong9-first-paint.ts` | 28 PASSED |
| `npx tsx scripts/verify-vong9-gum-correlated.ts` | 37 PASSED |
| `npx tsx scripts/verify-vong9-lti-launch.ts` | 52 PASSED |
| `npx tsx scripts/verify-vong10-misconception7.ts` | 26 PASSED |
| `npx tsx scripts/verify-vong10-lti-session.ts` | 26 PASSED |
| `npx tsx scripts/verify-vong10-lti-login-nonce.ts` | 43 PASSED |
| `npx tsx scripts/verify-vong11-detect6.ts` | 34 PASSED |
| `npx tsx scripts/verify-vong11-meniscus.ts` | 38 PASSED |
| `npx tsx scripts/verify-vong11-socratic-en.ts` | 18 PASSED / 1 SKIPPED (render modal — KaTeX CSS, tsx/Node) |
| `npx tsx scripts/verify-vong11-number-format.ts` | 13 PASSED |

*(Số liệu trong bảng là kết quả chạy thật của battery cuối vòng — xem §8b. Hai dòng verify-i18n và vong6-intl đã điền số thật; các dòng còn lại là kết quả battery.)*

### 8b. Tổng kết battery Vòng 11

- **Tổng: 1.102 PASS, 2 FAIL, 3 SKIP** (tsc exit 0, build exit 0).
- **2 FAIL cùng 1 nguyên nhân:** kiểm tra chunk chính < 1.048.576 B trong verify-vong6-intl (33/1) và verify-vong7 (42/1) — đo thật 1.058.471 B, vượt 9.895 B. Đã dự kiến trong thiết kế Vòng 11 (c); fix là tách preset En sang chunk lazy ở Vòng 12, KHÔNG cắt tính năng.
- **3 SKIP (cùng nguyên nhân KaTeX CSS trong tsx/Node, giới hạn đã biết):** verify-i18n 2 skip (TopNavBar render smoke + SocraticTutorModal N10 render probe) + verify-vong11-socratic-en 1 skip (render modal). Kiểm tay trên browser thật sau merge.

## 9. File đã đổi (local, chưa push)

**Nguồn:**
- `src/domain/CognitiveNeuralEngine.ts` — helper `tryTriggerMisconceptionOnce`; `detectMicroscopeNearFire`; `detectLampNoPower`; `detectCylinderDropHeavy` (+ hằng ngưỡng); `answerSocraticQuestion` trả thêm `feedbackEn`/`actionEn`; TARE + 3 điểm gọi mới qua helper.
- `src/domain/cognitiveTopology.ts` — union thêm `'meniscus_parallax'`; entry `MISCONCEPTION_MENISCUS_PARALLAX`; trường `*En` song song cho cả 8 entry (interface + dữ liệu).
- `src/three-runtime/meniscusMath.ts` — **mới**: `computeMeniscusViewAngleDeg`, `MENISCUS_TRIGGER_ANGLE_DEG = 7.5`, `MENISCUS_CYL_INNER_RADIUS_MM = 13.5`, `MENISCUS_ML_TO_HEIGHT_M = 0.001746`.
- `src/three-runtime/LabEnvironmentEngine.ts` — hằng `LAB_EVENT_VOLUME_READING_CONFIRMED`; `LabEventLogSummaryParams` thêm `v`/`angle`/`dv`.
- `src/three-runtime/LabViewport3D.tsx` — handler `openlab:confirm-volume-reading` (tính θ, log, notify/trigger; `summaryVi` format số bằng `formatLocalizedNumber` theo luật (K)); prop `onPhysicalDockInteraction` thêm tham số thứ 5 `releaseHeightM`.
- `src/App.tsx` — `handlePhysicalDockInteraction` nhận `releaseHeightM`, trigger `cylinder_drop_heavy`; truyền `onConfirmVolumeReading` xuống tray (dispatch event).
- `src/components/panels/BottomWorkspaceTray.tsx` — prop `onConfirmVolumeReading`, memo `confirmCylInstance`, nút "Xác nhận số đọc".
- `src/i18n/LanguageContext.tsx` — `translate()` format param số theo locale (Intl.NumberFormat, useGrouping: false).
- `src/i18n/vi.ts` / `src/i18n/en.ts` — key `reading.confirmVolume`/`reading.confirmedOk`, `log.volumeReadingOk`/`log.volumeReadingBad`, section `socratic.*` (9 key); `±` đưa vào template `guide.wf01.rhoHint`.
- `src/components/modals/SocraticTutorModal.tsx` — `useLanguage` + `pick(vi, en)`; chrome qua `t('socratic.*')`; feedback state thêm `feedbackEn`/`actionEn`.
- `src/components/modals/LabEnvironmentSpecModal.tsx` — `renderLogSummary` thêm nhánh params phẳng.
- `src/core-physics/ExperimentWorkflowEngine.ts` — `rhoHintParams` thành số thô.

**Script kiểm định:**
- `scripts/verify-vong11-detect6.ts` — **mới** (34 test).
- `scripts/verify-vong11-meniscus.ts` — **mới** (38 test).
- `scripts/verify-vong11-socratic-en.ts` — **mới** (18 test + 1 skip render).
- `scripts/verify-vong11-number-format.ts` — **mới** (13 test).
- `scripts/verify-i18n.ts` — N8/N9 param số, `splitFilesI` thêm SocraticTutorModal + exception `'Xác nhận số đọc ống đong'` cho LabViewport3D (summaryVi của log, theo mẫu `'Khởi tạo Môi trường'`), probe N10.
- `scripts/verify-all-formulas-and-stages.ts`, `scripts/verify-vong7.ts`, `scripts/verify-vong7-scorm-tmp.ts`, `scripts/verify-vong10-misconception7.ts` — đếm preset/QTI 7 → 8.
- `scripts/generate-qti-items.ts` — comment preset 7 → 8 (không sửa logic).
- `scripts/output/qti/MISCONCEPTION_MENISCUS_PARALLAX.xml` — **mới** (sinh bởi generator).

**Doc:**
- `docs/implementation/INTL_VONG11_MENISCUS_DETECT_SOCRATES.md` — file này.
- `docs/implementation/INTL_VONG7_CHUNK_SCENE_I18N_LTI_GUM.md:153-154` — preset 7 → 8.

## 10. Giới hạn + việc chưa làm (không thuộc Vòng 11)

1. **AMMETER_PARALLEL + VOLTMETER_SERIES** vẫn chưa có điểm phát hiện runtime — cần mô hình dây nối mạch điện mới (instanceState không có `connectedTo`/`connections`; `solveResistiveCircuit` chỉ giả định nối tiếp theo role) — vòng riêng, lớn hơn một vòng thường.
2. **HEATER_NO_PROTECTION** chưa làm: không có vật lưới tản nhiệt rời trong catalog (chỉ trong kit DST-0001 gộp), và WF-11 được duyệt đun trực tiếp không lưới (ExperimentWorkflows.ts:934, 972-975) — detector ngây thơ sẽ false-positive 100% trên WF-11. Cần asset GRD-0001 + quyết định sư phạm (người dùng/phòng lab quyết, không quyết trong code).
3. **Ngưỡng vỡ thủy tinh 50 g / 10 cm là heuristic** — năng lượng va chạm m·g·h và ngưỡng vỡ chưa có số liệu phòng lab, cần xác nhận.
4. **Thả bằng tay camera (stepDrop) không qua điểm dock** — thả tay vào CYL lần đầu không trigger CYLINDER_DROP_HEAVY.
5. **Meniscus chưa kiểm tay trên UI thật:** camera mặc định ~30° → bấm "Xác nhận số đọc" phải mở modal 1 lần; hạ camera xuống ngang mực nước → chấp nhận. Lưu ý `_firedMisconceptions` chặn lần thử thứ 2 trong cùng mount — reload giữa 2 lần thử tay.
6. **Modal Socrates EN chưa render thật trong Node** (KaTeX CSS) — kiểm tay trên browser thật sau khi merge: đổi ngôn ngữ sang EN, đặt cốc lên cân chưa TARE → toàn modal EN.
7. **Chunk:** nếu build vượt trần 1.048.576 B thì tách preset En sang chunk lazy ở Vòng 12 — KHÔNG cắt tính năng.
8. **reasonVi fallback nhúng `toFixed(1)` với dấu chấm** (vd WF-01 s2c "85.0 g") — để vòng sau.
9. **Thủy ngân** (mặt cong lồi, đọc đỉnh) ngoài phạm vi meniscus.

## 11. Trạng thái đẩy lên GitHub

Vòng 11 chỉ sửa file local trong `~/workspace/openlab-3d-v250-run`. **KHÔNG merge, KHÔNG tạo PR.** Vòng 6–10 cũng đang chờ đẩy (Vòng 6 bị chặn ở thẻ phê duyệt create_branch + push-files chưa được trả lời; Vòng 7/8/9/10/11 xếp chồng lên Vòng 6). Khi người dùng trả lời (gộp PR #6 ngay hay đẩy Vòng 6 trước rồi gộp chung + chạm "Luôn cho phép" trên thẻ GitHub), thứ tự đẩy: Vòng 6 → PR #7, Vòng 7 → PR, Vòng 8 → PR, Vòng 9 → PR, Vòng 10 → PR, **Vòng 11 → PR** (branch từ branch Vòng 10).

**KHÔNG đẩy:** `WF0708_NEW_BLOCK.ts.txt` (bản nháp ở gốc run copy), `openlab3d-scorm-2.5.0.zip` (build artifact), `public/hand-tracking/` (sinh tự động, đã gitignore).
