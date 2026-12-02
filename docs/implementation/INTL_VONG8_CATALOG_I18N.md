# Vòng 8 — Tách catalog (A7 phương án 1) + i18n bước (3)–(4) + sửa chunk vượt trần

Ngày: 27/11/2026. Bản sao chạy thử `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–7).
Trạng thái: làm + kiểm định xong ở local, **chưa đẩy lên GitHub, chưa tạo PR**.
(C) kiểm tra trực quan do parent làm riêng bằng trình duyệt.

## 0. Kết quả đo thật (sau build cuối)

| Hạng mục | Trước Vòng 8 | Sau (A) | Sau (B) | Sau sửa chunk |
|---|---|---|---|---|
| Chunk chính `dist/assets/index-*.js` | 1.046.052 B | **1.018.022 B** | 1.077.775 B (vượt trần) | **998.244 B** |
| Trần | 1.048.576 B | dư 30.554 B | **vượt 29.199 B** | **dư 50.332 B** |
| Chunk riêng | — | catalogMeta 28.954 B | en 70.591 B | vi 80.183 B, en 70.591 B, catalogMeta 28.954 B |

`tsc --noEmit` exit 0; `npm run build` exit 0 (2,66 s); không còn cảnh báo
`INEFFECTIVE_DYNAMIC_IMPORT`.

## 1. (A) A7 phương án (1) — tách metadata sau mount

**Đã tách:** `MOCK_EXPERIMENTS` (4 thí nghiệm, ~22.304 B) + `MOCK_EQUIPMENT_KITS`
(~11.734 B) ra file mới `src/data/catalogMeta.ts` (573 dòng). `mockCatalog.ts`
chỉ còn assets + environments + scene (static import như cũ).

**Tải sau mount:** `src/repositories/CatalogRepository.ts` thêm `loadCatalogMeta()`
(dynamic import, cache 1 lần) + `isCatalogMetaLoaded()`. Trước khi meta nạp xong,
kit/experiment repository trả danh sách rỗng / null. `App.tsx` gọi
`loadCatalogMeta()` trong `useEffect` sau mount, `kits`/`experiments` là `useMemo`
phụ thuộc `catalogMetaReady`.

**An toàn lần sơn đầu:** `headerProgressStep` (App.tsx:285) chỉ dùng
`studentGuidedStep`, không dùng `activeExperiment`. Nhưng 8 chỗ dùng
`activeExperiment.steps` / `.experimentId` (kể cả dep array `:3443`, `:3754` và
render `:5740`) sẽ throw nếu `activeExperiment` là `undefined` — nên App dùng
`FALLBACK_EXPERIMENT` (steps rỗng, `experimentId: ''`) cho tới khi meta nạp xong.
Cảnh demo 6 vật (static scene) hiện ngay lần sơn đầu; bộ chọn thí nghiệm đủ 4
sau khi meta nạp; chọn 1 thí nghiệm → kit nạp được, không lỗi `undefined`;
`assetsMap` đủ 51 asset.

**Không chạm:** `ExperimentWorkflowEngine.ts:9,13` vẫn import `MOCK_EQUIPMENT_ASSETS`
trực tiếp từ `mockCatalog` (assets vẫn static); Rollup không kéo `catalogMeta`
vào chunk chính qua đường này — đã kiểm chứng: `catalogMeta-*.js` là chunk riêng.

**Tags tiếng Anh cho 10 asset mới** (cùng commit A7; tìm kiếm qua
`equipmentRepository.list({search})` đã lọc theo `tags`, kiểm chứng ở mục (M)):
NAC `salt`, `sodium chloride`; STR `magnetic stirrer`, `stirrer`; RES `resistor`;
RHE `rheostat`; AMP `ammeter`; VOL `voltmeter`; SOC `lamp socket`, `bulb socket`;
TWG-0001 `twig`, `leafy twig`; TWG-0002 `twig`, `bare twig`; LIT `pH paper`,
`litmus`, `indicator paper`.

**Script phụ:** `scripts/verify-all-formulas-and-stages.ts` import `MOCK_EXPERIMENTS`
từ `mockCatalog` — đã đổi sang `../src/data/catalogMeta` (vẫn 0 issues).

**File (A):** `src/data/catalogMeta.ts` (mới), `src/data/mockCatalog.ts`,
`src/repositories/CatalogRepository.ts`, `src/App.tsx`,
`scripts/verify-all-formulas-and-stages.ts`.

## 2. (B) i18n bước (3)–(4)

**B.2 — 3 mảnh sót (hết nợ en):**
- WF-12/13: `solveResistiveCircuit` / `solveMultiBranchCircuit`
  (`AssemblySystem.ts`) trả `reasonKey` + `reasonParams` riêng; 6 site guard
  truyền key xuống thay vì `reasonVi`. Key `guard.wf12.s1b` còn trong bảng nhưng
  không còn guard nào dùng.
- WF-07 s3b: `i` không đặt → key mới `guard.wf07.s3bNotSet`, params `{}`.
- WF-14 s3g: `dropB <= 0` → key mới `guard.wf14.s3gMany` (`p0`=dropA, `p1`=dropB).
- Mở rộng: `solveElectricalCircuit` (mạch quang học, App dùng `isLampLit`) cũng
  theo mẫu B.2 — thêm `reasonKey`/`reasonParams` vào `ElectricalCircuitState`,
  7 key mới `solver.electrical.*`; `reasonVi` cũ tái hiện đúng qua
  `translate('vi', …)`.
- xAPI emitter: FAIL gửi lý do đã dịch theo ngôn ngữ hiện tại
  (`readCurrentLanguage()`), giữ `reasonVi` gốc ở extension phụ `fail-reason-vi`;
  5 lỗi gửi LRS (`xapi.err.*`) cũng dịch theo ngôn ngữ hiện tại.
- `measurementDisplay.ts`: `formatViNumber` nhận thêm `lang` (mặc định `'vi'`);
  `'± chưa rõ'` chuyển sang key `measure.unknown`; đầu ra vi giữ nguyên byte
  nên test cũ assert `'123,45 ± chưa rõ g'` vẫn xanh.
- LabViewport3D (B.2): payload log `STEP_FAIL` kèm `reasonKey`/`reasonParams`.

**B.6 — tách theo thứ tự (xong hết, 12 file + LabViewport3D B3-a/b/c/d):**
InspectorPanel → StudentEquipmentSidebar + AssetExplorerPanel →
StudentBottomPanelsRow → BottomWorkspaceTray + EquipmentPreviewPanel +
StudentHomeView + StudentGuidedStepPanel → SceneSummaryList + PerfHud +
XapiPanel → LabViewport3D (B3-a toolbar/aria/title, B3-b JSX, B3-c live-region
`announceSceneEvent`, B3-d `computeLiveEquipmentReadout` + drag/wire hints +
10 điểm `toFixed` hiển thị còn sót). Key vi/en **1462/1462, đồng bộ 100%**.
Mọi số UI qua `formatLocalizedNumber`; LabViewport3D dùng `langRef` +
`translate(langRef.current, …)` trong callback đăng ký lúc mount, `t()` trong JSX.

**verify-i18n.ts mở rộng H–M — 121 PASSED, 0 FAILED, 1 SKIPPED** (1 SKIPPED là lỗi
import `.css` của KaTeX dưới tsx, có từ trước): (H) đồng bộ key + placeholder 100%;
(I) 0 ký tự TV trong dòng code của cả 17 file (ngoại lệ có ghi chú: regex dữ liệu,
trường `*Vi`/`summaryVi`, nhãn canvas 3D, `validateAssembly` — hiện không có
caller —, `objectNameVi`/`noteVi` xAPI/LTI, display map verb xAPI `'vi-VN'`);
(J) 3 mảnh sót + solver electrical + lỗi LRS + `measure.unknown` đều dịch en sạch;
(K) 0 `toFixed()` ngoài `Number()`/`parseFloat()`/`pN:`; (L) `useLanguage()` ở mọi
component, 4 render probe vi/en; (M) `'ammeter'`→AMP-0001, `'ampe kế'`→DMM-0001+
AMP-0001, `'salt'`/`'muối'`→NAC-0001.

**File (B):** `src/i18n/vi.ts`, `src/i18n/en.ts`,
`src/three-runtime/AssemblySystem.ts`, `src/experiments/ExperimentWorkflows.ts`,
`src/packaging/xapiEmitter.ts`, `src/three-runtime/LabViewport3D.tsx`,
`src/core-physics/measurementDisplay.ts`, `src/components/panels/PerfHud.tsx`,
`src/components/panels/SceneSummaryList.tsx`,
`src/components/student/StudentEquipmentSidebar.tsx`,
`src/components/panels/AssetExplorerPanel.tsx`,
`src/components/panels/InspectorPanel.tsx`,
`src/components/student/StudentBottomPanelsRow.tsx`,
`src/components/panels/BottomWorkspaceTray.tsx`,
`src/components/common/EquipmentPreviewPanel.tsx`,
`src/components/student/StudentHomeView.tsx`,
`src/components/student/StudentGuidedStepPanel.tsx`,
`src/packaging/XapiPanel.tsx`, `scripts/verify-i18n.ts`,
`scripts/verify-vong6-intl.ts`, `scripts/verify-vong7-scene-tmp.ts`.

## 3. Sửa chunk vượt trần sau (B) — lazy-load cả vi.ts

**Vấn đề:** sau (B), `vi.ts` (1462 key, import tĩnh trong chunk chính) đẩy chunk
chính lên 1.077.775 B, vượt trần 29.199 B → `verify-vong6-intl` 33/1 FAILED,
`verify-vong7` 42/1 FAILED (chỉ mục chunk).

**Cách sửa (đề xuất (1) của subagent B):** `src/i18n/LanguageContext.tsx` —
`vi.ts` cũng tải bằng dynamic import như `en.ts` (thêm `ensureViTableLoaded()`,
chỉ còn `import type` cho kiểu). `translate()` dùng bảng đã tải (en → vi →
key). `LanguageProvider` chỉ render children khi bảng của ngôn ngữ hiện tại
đã tải xong; fallback là spinner không chữ (tránh flash key thô ở lần sơn đầu).
Đổi ngôn ngữ: bảng đích chưa tải thì `t()` fallback về bảng còn lại cho tới khi
tải xong rồi re-render (đúng hành vi cũ của en).

**Hồi quy do sửa này gây ra (đã sửa):** 4 script gọi `translate('vi', …)` /
`buildSceneSummaryLines` đồng bộ mà không preload vi → trả key thô
(`measure.unknown`, nhãn khu vực dạng key) → `verify-vong6-intl`,
`verify-vong6-xapi-gum`, `verify-vong7`, `verify-vong7-scene-tmp` rớt tổng 14
test. Đã thêm `await ensureViTableLoaded()` vào đầu 4 script (đúng mẫu
`ensureEnTableLoaded()` có sẵn trong `verify-i18n.ts`). Trong app thật không
có nguy cơ này vì children chỉ render sau khi bảng đã tải.

**Kết quả:** chunk chính 998.244 B (dư 50.332 B); `vi-*.js` 80.183 B và
`en-*.js` 70.591 B thành chunk riêng. Thêm 1 check vào `verify-i18n.ts`:
`LanguageContext` không import tĩnh `./vi` (chỉ `import type` + dynamic import).

**File (sửa chunk):** `src/i18n/LanguageContext.tsx`, `scripts/verify-i18n.ts`,
`scripts/verify-vong6-intl.ts`, `scripts/verify-vong6-xapi-gum.ts`,
`scripts/verify-vong7.ts`, `scripts/verify-vong7-scene-tmp.ts`.

## 4. Kiểm định tổng (tự chạy lại toàn bộ, không bịa)

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0 (2,66 s), không còn `INEFFECTIVE_DYNAMIC_IMPORT` |
| `verify-all-15-workflows.ts` | 77 PASSED, 0 FAILED |
| `verify-wf07-wf08-guards.ts` | 27 PASSED, 0 FAILED |
| `verify-wf09-wf15-guards.ts` | 71 PASSED, 0 FAILED |
| `verify-hand-tracking.ts` | 31 PASSED, 0 FAILED |
| `verify-vong4-guards.ts` | 96 PASSED, 0 FAILED |
| `verify-vong5-guide-gravity.ts` | 62 PASSED, 0 FAILED |
| `verify-vong6-intl.ts` | 34 PASSED, 0 FAILED |
| `verify-vong6-xapi-gum.ts` | 60 PASSED, 0 FAILED |
| `verify-vong7.ts` | 43 PASSED, 0 FAILED |
| `verify-vong7-scene-tmp.ts` | 62 PASSED, 0 FAILED |
| `verify-i18n.ts` (mở rộng) | 121 PASSED, 0 FAILED, 1 SKIPPED |
| `verify-all-formulas-and-stages.ts` | 0 issues |

Tổng 684 lượt kiểm tra xanh (+ audit formulas 0 issues).

## 5. Giới hạn / để vòng sau

- (C) kiểm tra trực quan do parent làm riêng (trình duyệt); lần sơn đầu có
  spinner ngắn trong lúc tải chunk `vi` + `catalogMeta` — cần nhìn thật để
  xác nhận không khó chịu.
- A7 phương án (2) (tách tiếp assets/environments/scene) để vòng sau nếu biên
  chunk < ~20 KB (hiện dư 50.332 B nên chưa cần).
- LTI backend `/api/lti/*` chờ nhà trường cung cấp 6 mục + secret.
- Còn dữ liệu chưa dịch (theo dõi cho vòng sau): `validateAssembly` (không
  caller), `objectNameVi`/`noteVi` xAPI/LTI, nhãn `listCategories()`/kit/env,
  tiêu đề bước thí nghiệm, `summaryVi` log, nhãn canvas 3D (texture nướng sẵn —
  dịch được thì phải rebuild portal/optics khi đổi ngôn ngữ).
- Hạn chế đã biết: `distancePointA/B` dùng `t()` trong `useState` khởi tạo
  (đổi ngôn ngữ sau mount thì nhãn cũ); `translate('en', …)` trong emitter
  fallback về vi nếu bảng en chưa tải xong.
- Do NOT push `openlab3d-scorm-2.5.0.zip` (build artifact) hay
  `WF0708_NEW_BLOCK.ts.txt` (draft ở gốc run copy).
