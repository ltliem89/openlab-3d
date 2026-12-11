/**
 * OPENLAB 3D — Vòng 7 (B): kiểm định mô tả cảnh cho trình đọc màn hình
 * (WCAG 1.1.1) + 2 điểm nối phần (E) (R thang A, C%) + câu hint ρ WF-01.
 * File TẠM cho phần (B), người tích hợp sẽ gộp vào script Vòng 7 chung sau.
 * Chạy bằng:
 *   npx tsx scripts/verify-vong7-scene-tmp.ts
 *
 * Chạy trong ~/workspace/openlab-3d-v250-run. Thoát 0 khi 100% pass,
 * thoát 1 khi có test fail.
 *
 * LƯU Ý KIỂM CHỨNG: hàm thuần xoay/pan/dolly camera nằm trong
 * LabViewport3D.tsx, file này import dây chuyền tới katex.min.css nên tsx
 * Node KHÔNG import được module đó (ERR_UNKNOWN_FILE_EXTENSION ".css").
 * Vì vậy toán camera chỉ kiểm bằng ĐỌC CODE + grep (ghi rõ ở mục B4), không
 * import hàm thật — không bịa kết quả chạy.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSceneSummaryLines,
  formatSceneSummaryLine,
  SCENE_SUMMARY_ID,
  SCENE_SUMMARY_LIST_ID,
  SCENE_LIVE_REGION_ID,
} from '../src/components/panels/SceneSummaryList';
import { IsoGUMMetrologyEngine } from '../src/core-physics/IsoGUMMetrologyEngine';
import {
  formatMeasurementWithUncertainty,
  formatWithUncertainty,
} from '../src/core-physics/measurementDisplay';
import { ChemicalSolutionSolver } from '../src/scientific-solvers/ChemicalSolutionSolver';
import { experimentWorkflowEngine } from '../src/experiments/ExperimentWorkflowEngine';
import type { AssetDefinition, SceneInstance } from '../src/domain/types';
// Vòng 8: bảng vi tải lười trong LanguageContext — test phải preload trước
// khi gọi buildSceneSummaryLines / formatWithUncertainty (dịch qua translate).
import { ensureViTableLoaded } from '../src/i18n/LanguageContext';
await ensureViTableLoaded();

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed += 1;
    console.log(`  PASS — ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL — ${name}${detail ? ` — ${detail}` : ''}`);
  }
}
function read(p: string): string {
  return fs.readFileSync(path.join(ROOT, p), 'utf8');
}
function count(src: string, sub: string): number {
  return src.split(sub).length - 1;
}

function mkInst(partial: Partial<SceneInstance> & { instanceId: string }): SceneInstance {
  return {
    assetId: 'OL3D-EQP-BAL-0001',
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: {},
    ...partial,
  } as unknown as SceneInstance;
}
function mkAssets(): Map<string, AssetDefinition> {
  const m = new Map<string, AssetDefinition>();
  m.set('OL3D-EQP-BAL-0001', { assetId: 'OL3D-EQP-BAL-0001', name: { vi: 'Cân điện tử', en: 'Electronic balance' } } as unknown as AssetDefinition);
  m.set('OL3D-EQP-CYL-0001', { assetId: 'OL3D-EQP-CYL-0001', name: { vi: 'Ống đong 100 ml', en: 'Graduated cylinder' } } as unknown as AssetDefinition);
  return m;
}

// ===========================================================================
// (B1) Dòng tóm tắt cảnh — hàm thuần
// ===========================================================================
console.log('\n(B1) Dòng tóm tắt cảnh (formatSceneSummaryLine)');
{
  const assets = mkAssets();
  const bal = mkInst({
    instanceId: 'i-bal',
    assetId: 'OL3D-EQP-BAL-0001',
    parentZone: 'bench-scale',
    transform: { positionM: [0.12, 0, -0.05], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  });
  check(
    'ví dụ đề bài: "Cân điện tử — khu cân, x = 12,0 cm, z = −5,0 cm, cao 0 cm"',
    formatSceneSummaryLine(bal, assets) ===
      'Cân điện tử — khu cân, x = 12,0 cm, z = −5,0 cm, cao 0 cm',
    `got ${JSON.stringify(formatSceneSummaryLine(bal, assets))}`,
  );
  const hidden = mkInst({ instanceId: 'i-hide', visible: false });
  check('vật ẩn (visible: false) → null, không liệt kê', formatSceneSummaryLine(hidden, assets) === null);
  const locked = mkInst({ instanceId: 'i-lock', locked: true });
  check(
    'vật khóa ghi thêm "(đã khóa)"',
    (formatSceneSummaryLine(locked, assets) ?? '').endsWith('(đã khóa)'),
    `got ${JSON.stringify(formatSceneSummaryLine(locked, assets))}`,
  );
  const custom = mkInst({ instanceId: 'i-custom', customLabel: 'Cân của tổ 1' });
  check(
    'customLabel ưu tiên hơn tên catalogue',
    (formatSceneSummaryLine(custom, assets) ?? '').startsWith('Cân của tổ 1 —'),
    `got ${JSON.stringify(formatSceneSummaryLine(custom, assets))}`,
  );
  const unknown = mkInst({ instanceId: 'i-unknown', assetId: 'OL3D-EQP-XXX-9999' });
  check(
    'không có trong assetsMap → fallback assetId',
    (formatSceneSummaryLine(unknown, assets) ?? '').startsWith('OL3D-EQP-XXX-9999 —'),
    `got ${JSON.stringify(formatSceneSummaryLine(unknown, assets))}`,
  );
  const zones: Array<[SceneInstance['parentZone'], string]> = [
    ['bench-main', 'bàn chính'],
    ['bench-scale', 'khu cân'],
    ['bench-glassware', 'khu thủy tinh'],
    ['retort-holder', 'giá đỡ'],
  ];
  for (const [zone, label] of zones) {
    const inst = mkInst({ instanceId: `i-${zone}`, parentZone: zone });
    check(
      `parentZone ${zone} → "${label}"`,
      (formatSceneSummaryLine(inst, assets) ?? '').includes(`— ${label},`),
      `got ${JSON.stringify(formatSceneSummaryLine(inst, assets))}`,
    );
  }
  const cyl = mkInst({
    instanceId: 'i-cyl',
    assetId: 'OL3D-EQP-CYL-0001',
    parentZone: 'bench-glassware',
    transform: { positionM: [-1.15, 0.05, 0.435], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  });
  check(
    'tọa độ biên clamp: x = −115,0 cm, z = 43,5 cm, cao 5 cm',
    formatSceneSummaryLine(cyl, assets) ===
      'Ống đong 100 ml — khu thủy tinh, x = −115,0 cm, z = 43,5 cm, cao 5 cm',
    `got ${JSON.stringify(formatSceneSummaryLine(cyl, assets))}`,
  );
  const lines = buildSceneSummaryLines([bal, hidden, locked, cyl], assets);
  check(
    'buildSceneSummaryLines: 3 dòng (bỏ vật ẩn), giữ thứ tự',
    lines.length === 3 && lines[0] === formatSceneSummaryLine(bal, assets) && lines[2] === formatSceneSummaryLine(cyl, assets),
    `got ${lines.length} dòng`,
  );
  check('buildSceneSummaryLines([]) → []', buildSceneSummaryLines([], assets).length === 0);
}

// ===========================================================================
// (B2) Mount div + vùng sr-only + live region + toggle (kiểm bằng đọc source)
// ===========================================================================
console.log('\n(B2) Mount div / sr-only / live region / toggle (source)');
{
  const vp = read('src/three-runtime/LabViewport3D.tsx');
  const list = read('src/components/panels/SceneSummaryList.tsx');
  check('mount div có role="application"', vp.includes('role="application"'));
  check(
    'mount div có aria-describedby="ol3d-scene-summary"',
    vp.includes(`aria-describedby={${'SCENE_SUMMARY_ID'}}`) || vp.includes('aria-describedby="ol3d-scene-summary"'),
  );
  check('mount div có tabIndex={0}', vp.includes('tabIndex={0}'));
  check(
    'vùng sr-only id="ol3d-scene-summary" nằm trước mount div',
    vp.indexOf(`id={${'SCENE_SUMMARY_ID'}}`) > 0 &&
      vp.indexOf(`id={${'SCENE_SUMMARY_ID'}}`) < vp.indexOf('ref={mountRef}'),
  );
  check(
    'vùng sr-only có class sr-only',
    vp.includes(`id={${'SCENE_SUMMARY_ID'}} className="sr-only"`),
  );
  check(
    'live region duy nhất aria-live="polite" id="ol3d-scene-live" (đếm JSX, không đếm comment)',
    (vp.match(/<div aria-live="polite"/g) || []).length === 1 &&
      vp.includes(`id={${'SCENE_LIVE_REGION_ID'}}`),
  );
  check(
    'KHÔNG đặt aria-live trên danh sách (chỉ xét thẻ JSX, không đếm comment)',
    !/<[a-z][^>]*aria-live\s*=/.test(list) &&
      vp.includes('<div id={SCENE_SUMMARY_ID} className="sr-only">'),
  );
  check(
    'debounce 500 ms cập nhật text tóm tắt khi kéo',
    vp.includes('setTimeout(() => setDebouncedInstances(instances), 500)'),
  );
  check(
    'tóm tắt tính bằng useMemo theo debouncedInstances + assetsMap',
    // Vong 8 (B.6): them tham so lang (dich theo ngon ngu hien tai).
    vp.includes('buildSceneSummaryLines(debouncedInstances, assetsMap, lang)'),
  );
  check(
    'thông báo rời rạc tối đa 1/500 ms (throttle announceSceneEvent)',
    vp.includes('elapsed >= 500') && vp.includes('500 - elapsed'),
  );
  check(
    'nút toggle "Hiện/ẩn danh sách vật" có aria-expanded + aria-controls',
    // Vong 8 (B.6): nhan "Danh sách vật" nay qua key vp.u.listObjects (bang vi giu dung chu).
    (vp.includes("t('vp.u.listObjects')") || vp.includes('Danh sách vật')) &&
      vp.includes('aria-expanded={isSceneSummaryVisible}') &&
      vp.includes(`aria-controls={${'SCENE_SUMMARY_LIST_ID'}}`),
  );
  check(
    'danh sách nhìn thấy được render SceneSummaryList + mỗi dòng là <button>',
    vp.includes('<SceneSummaryList') && list.includes('<button') && list.includes('onSelectInstance(instanceId)'),
  );
  check(
    'ghi chú phương án dự phòng role="region" có trong code (không code 2 phương án)',
    vp.includes('role="region"') && (vp.match(/^\s+role="application"$/m) || []).length === 1,
  );
  check(
    'hằng id dùng chung: SCENE_SUMMARY_ID / LIST_ID / LIVE_REGION_ID',
    SCENE_SUMMARY_ID === 'ol3d-scene-summary' &&
      SCENE_SUMMARY_LIST_ID === 'ol3d-scene-summary-visible' &&
      SCENE_LIVE_REGION_ID === 'ol3d-scene-live',
  );
}

// ===========================================================================
// (B3) Phím camera — kiểm bằng ĐỌC CODE (không import được LabViewport3D
//      trong Node do dây chuyền import tới katex.min.css; xem đầu file)
// ===========================================================================
console.log('\n(B3) Phím xoay/pan camera (đọc code + grep)');
{
  const vp = read('src/three-runtime/LabViewport3D.tsx');
  const app = read('src/App.tsx');
  // Trích đúng khối handler camera để khẳng định không chạm scene/reconcile.
  const camStart = vp.indexOf('const handleCameraKeys');
  const camEnd = vp.indexOf('window.addEventListener(\'keydown\', handleCameraKeys)');
  const camBlock = camStart >= 0 && camEnd > camStart ? vp.slice(camStart, camEnd) : '';
  check('có handler phím camera riêng (handleCameraKeys)', camBlock.length > 0);
  check('W/A/S/D qua e.code KeyW/KeyA/KeyS/KeyD', ['KeyW', 'KeyA', 'KeyS', 'KeyD'].every((k) => camBlock.includes(`'${k}'`)));
  check(
    'W/A/S/D chưa handler nào dùng trước đây (ngoài handler camera mới không còn chỗ nào dùng)',
    (() => {
      const camStart = vp.indexOf('const handleCameraKeys');
      const camEnd = vp.indexOf("window.addEventListener('keydown', handleCameraKeys)");
      const outside = camStart >= 0 && camEnd > camStart ? vp.slice(0, camStart) + vp.slice(camEnd) : vp;
      return ['KeyW', 'KeyA', 'KeyS', 'KeyD'].every((k) => !outside.includes(`'${k}'`));
    })(),
  );
  check(
    'mũi tên/PageUp/PageDown chỉ xoay/dolly khi KHÔNG có vật được chọn',
    camBlock.includes('selectedInstanceIdRef.current') && camBlock.includes('if ((isArrow || isDolly) && selectedInstanceIdRef.current) return;'),
  );
  check(
    'App.tsx Vòng 6 vẫn giữ mũi tên di chuyển vật khi có vật được chọn',
    app.includes("case 'ArrowLeft'") && app.includes("case 'PageUp'"),
  );
  check(
    'xoay ±5°/lần, Shift ±15° (degToRad 5/15)',
    camBlock.includes('THREE.MathUtils.degToRad(e.shiftKey ? 15 : 5)'),
  );
  check(
    'xoay bằng rotateCameraOffset (giữ target, quay vector camera−target)',
    camBlock.includes('rotateCameraOffset(') && camBlock.includes('camera.position.x - target.x'),
  );
  check('pan W/A/S/D bằng panCamera (dịch cả camera + target)', camBlock.includes('panCamera('));
  check(
    'dolly PageUp/PageDown bằng dollyCameraOffset, kẹp min/maxDistance',
    camBlock.includes('dollyCameraOffset(') && camBlock.includes('orbit.minDistance') && camBlock.includes('orbit.maxDistance'),
  );
  check('sau xoay/pan/dolly gọi orbit.update()', camBlock.includes('orbit.update()'));
  check(
    'handler camera KHÔNG gọi setScene / reconcile* (chỉ chạm camera)',
    !camBlock.includes('setScene') && !camBlock.includes('reconcile'),
  );
  check(
    'handler camera chỉ chạy khi focus trong viewport (mount.contains)',
    camBlock.includes('mountRef.current') && camBlock.includes('mount.contains(document.activeElement)'),
  );
  check(
    'handler camera bỏ qua input/textarea/select + Alt/Ctrl/Meta',
    camBlock.includes("tag === 'input'") && camBlock.includes('e.altKey || e.ctrlKey || e.metaKey'),
  );
  check(
    'hàm thuần rotateCameraOffset/panCamera/dollyCameraOffset được export',
    vp.includes('export function rotateCameraOffset(') &&
      vp.includes('export function panCamera(') &&
      vp.includes('export function dollyCameraOffset('),
  );
  check(
    'rotateCameraOffset bảo toàn độ dài + kẹp góc cực (clampCameraPolar)',
    vp.includes('Math.hypot(offset.x, offset.y, offset.z)') && vp.includes('clampCameraPolar'),
  );
}

// ===========================================================================
// (B4) Điểm nối (E): R thang A vào readout DMM
// ===========================================================================
console.log('\n(B4) R = U/I thang A trong computeLiveEquipmentReadout');
{
  const vp = read('src/three-runtime/LabViewport3D.tsx');
  check(
    'LabViewport3D import IsoGUMMetrologyEngine',
    vp.includes("import { IsoGUMMetrologyEngine } from '../core-physics/IsoGUMMetrologyEngine'"),
  );
  check(
    'nhánh DMM gọi propagateResistanceUncertainty(U, I)',
    vp.includes('IsoGUMMetrologyEngine.propagateResistanceUncertainty('),
  );
  check(
    'findNearestSourceVoltageV: nguồn "optical-power-supply" gần nhất',
    vp.includes("!==\n      'optical-power-supply'") || vp.includes("'optical-power-supply'"),
  );
  check(
    'U lấy từ voltageSetting ?? supplyVoltageV (điện áp đặt của nguồn)',
    vp.includes('inst.instanceState.voltageSetting ??') && vp.includes('inst.instanceState.supplyVoltageV ??'),
  );
  check(
    'cả 4 call site truyền U (findNearestSourceVoltageV xuất hiện 4 lần + 1 định nghĩa)',
    count(vp, 'findNearestSourceVoltageV(') === 5,
  );
  check(
    'thiếu U → badge "± chưa rõ" (formatMeasurementWithUncertainty không uncertainty)',
    vp.includes("unit: 'A', status: 'verified'"),
  );
  // Kiểm chứng helper trực tiếp (đã có 30 test phần E; đây là spot-check nối).
  const gum = IsoGUMMetrologyEngine.propagateResistanceUncertainty(6.0, 0.6);
  check(
    'R = 6,00 V / 0,60 A → "R = 10,00 ± 0,50 Ω (k = 2)" (roundedU95, chuẩn phần E)',
    gum !== null &&
      `R = ${formatWithUncertainty({ value: gum.value, unit: 'Ω', uncertainty: gum.roundedU95, status: 'verified' }, gum.leastCount)}` ===
        'R = 10,00 ± 0,50 Ω (k = 2)',
    gum ? `got R = ${gum.value}, U95 = ${gum.expandedU95}, roundedU95 = ${gum.roundedU95}` : 'gum null',
  );
  check(
    'thiếu U → propagateResistanceUncertainty(null, I) = null',
    IsoGUMMetrologyEngine.propagateResistanceUncertainty(null, 0.6) === null,
  );
  check(
    'I = 0 → null (không chia cho 0)',
    IsoGUMMetrologyEngine.propagateResistanceUncertainty(6.0, 0) === null,
  );
  check(
    'số đọc A không U → "1,20 ± chưa rõ A"',
    formatMeasurementWithUncertainty({ value: 1.2, unit: 'A', status: 'verified' }) === '1,20 ± chưa rõ A',
  );
}

// ===========================================================================
// (B5) Điểm nối (E): C% vào chuỗi reasonVi
// ===========================================================================
console.log('\n(B5) C% trong reasonVi (ChemicalSolutionSolver)');
{
  const res = ChemicalSolutionSolver.solve({
    instanceId: 'beaker-test',
    state: { soluteType: 'nacl', waterMassG: 95.0, soluteAddedG: 5.0, temperatureC: 25.0 },
  });
  const reasonVi = (res.derived as unknown as { reasonVi: string }).reasonVi;
  check(
    '5,00 g / 95,00 g → reasonVi chứa "C% = 5,00 ± 0,03 % (k = 2)"',
    reasonVi.includes('C% = 5,00 ± 0,03 % (k = 2)'),
    `got ${JSON.stringify(reasonVi)}`,
  );
  check(
    'reasonVi vẫn giữ CM và trạng thái chưa bão hòa',
    reasonVi.includes('CM =') && reasonVi.includes('chưa bão hòa'),
    `got ${JSON.stringify(reasonVi)}`,
  );
  const res2 = ChemicalSolutionSolver.solve({
    instanceId: 'beaker-test-2',
    state: { soluteType: 'nacl', waterMassG: 80.0, soluteAddedG: 20.0, temperatureC: 25.0 },
  });
  const reasonVi2 = (res2.derived as unknown as { reasonVi: string }).reasonVi;
  check(
    '20,00 g / 80,00 g → reasonVi chứa "C% = 20,00 ±" và "(k = 2)"',
    reasonVi2.includes('C% = 20,00 ±') && reasonVi2.includes('(k = 2)'),
    `got ${JSON.stringify(reasonVi2)}`,
  );
  check(
    'mẫu không pha chất tan (soluteAddedG = 0) → nhánh pH, không có C% GUM',
    (() => {
      const r = ChemicalSolutionSolver.solve({
        instanceId: 'beaker-test-3',
        state: { soluteType: 'nacl', waterMassG: 100.0, soluteAddedG: 0, temperatureC: 25.0 },
      });
      const rv = (r.derived as unknown as { reasonVi: string }).reasonVi;
      return rv.includes('pH =') && !rv.includes('C% =');
    })(),
  );
}

// ===========================================================================
// (B6) Câu hint ρ — chỉ bước WF01-STEP-04 khi kẹt
// ===========================================================================
console.log('\n(B6) Câu hint ρ (getARNeuralRecommendation)');
{
  const RHO_SENTENCE =
    'Ống đong đang quyết định sai số của em: ±1 ml trên 24,5 ml (≈5,8%) áp đảo cân ±0,03 g trên 66,25 g (≈0,05%) — muốn ρ chính xác hơn, hãy đọc mực nước thật ngang tầm mắt, mắt ngang đáy mặt cong.';
  // Lane 4 (2026-12-11): fixture "passing" mô hình đúng trạng thái đã
  // trừ bì + đã rót theo hợp đồng guard hiện hành (V68 §2.3 dock đĩa,
  // V71 H1 s3 cần cốc trên đĩa, V71 §2.2 s4 cần stamp tare + delta rót):
  // cốc dock trên đĩa, tareLiquidLevelMl = 30 ml lúc trừ bì,
  // baseLiquidLevelMl = 50 ml sau rót (delta 20 ml ≥ 15), tịnh
  // 100 − 85 = 15 g ≥ 15 g. Fixture cũ (không dock, không stamp) kẹt ở
  // bước 2 từ khi guard đổi sang dock — không phải lỗi máy bước.
  const passing = [
    mkInst({
      instanceId: 't-bal',
      assetId: 'OL3D-EQP-BAL-0001',
      parentZone: 'bench-scale',
      instanceState: { isPoweredOn: true, measuredMassG: 100, tareOffsetG: 85, tareLiquidLevelMl: 30 },
    }),
    mkInst({
      instanceId: 't-bkr',
      assetId: 'OL3D-EQP-BKR-0001',
      parentZone: 'bench-main',
      instanceState: { liquidLevelMl: 50, baseLiquidLevelMl: 50, attachmentSlot: 'balance-pan', attachedToInstanceId: 't-bal' },
    }),
  ];
  // Kẹt ở bước 4 vì chưa rót sau khi trừ bì: cốc đã dock, đã tare ở
  // mực 50 ml, mực hiện tại vẫn 50 ml (delta 0 < 15) → guard s4b, hint
  // gốc "Cầm bình nước rót vào cốc đang trên cân" + câu ρ.
  const failingStep4 = [
    mkInst({
      instanceId: 't-bal',
      assetId: 'OL3D-EQP-BAL-0001',
      parentZone: 'bench-scale',
      instanceState: { isPoweredOn: true, measuredMassG: 96, tareOffsetG: 96, tareLiquidLevelMl: 50 },
    }),
    mkInst({
      instanceId: 't-bkr',
      assetId: 'OL3D-EQP-BKR-0001',
      parentZone: 'bench-main',
      instanceState: { liquidLevelMl: 50, baseLiquidLevelMl: 50, attachmentSlot: 'balance-pan', attachedToInstanceId: 't-bal' },
    }),
  ];
  const engine = experimentWorkflowEngine;
  engine.startWorkflow('WF-01');
  const a1 = engine.advanceStep(passing);
  const a2 = engine.advanceStep(passing);
  const a3 = engine.advanceStep(passing);
  check(
    'đi qua WF-01 bước 1→4 (advanceStep ×3 đều success)',
    a1.success && a2.success && a3.success,
    `got ${a1.success}/${a2.success}/${a3.success}`,
  );
  const rec4 = engine.getARNeuralRecommendation(failingStep4);
  check(
    'đang ở bước 4 (WF01-STEP-04) khi kẹt',
    rec4.stepIndex === 4,
    `got stepIndex ${rec4.stepIndex}`,
  );
  check(
    'hint bước ρ chứa câu sai số ống đong',
    (rec4.hintVi ?? '').includes(RHO_SENTENCE),
    `got ${JSON.stringify(rec4.hintVi)}`,
  );
  check(
    'hint bước ρ vẫn giữ hint gốc của guard',
    (rec4.hintVi ?? '').includes('Cầm bình nước rót vào cốc'),
    `got ${JSON.stringify(rec4.hintVi)}`,
  );
  // Bước 1 cùng workflow: không có câu ρ.
  engine.startWorkflow('WF-01');
  const rec1 = engine.getARNeuralRecommendation([]);
  check(
    'hint bước 1 WF-01 KHÔNG chứa câu ρ',
    !(rec1.hintVi ?? '').includes('Ống đong đang quyết định sai số'),
    `got ${JSON.stringify(rec1.hintVi)}`,
  );
  // Workflow khác (WF-08): không có câu ρ.
  engine.startWorkflow('WF-08');
  const rec8 = engine.getARNeuralRecommendation([]);
  check(
    'hint WF-08 KHÔNG chứa câu ρ',
    !(rec8.hintVi ?? '').includes('Ống đong đang quyết định sai số'),
    `got ${JSON.stringify(rec8.hintVi)}`,
  );
  // Khi pass: hint là 'Thao tác chuẩn xác!', không kèm câu ρ.
  engine.startWorkflow('WF-01');
  engine.advanceStep(passing);
  engine.advanceStep(passing);
  engine.advanceStep(passing);
  const recPass = engine.getARNeuralRecommendation(passing);
  check(
    'bước ρ pass → hint "Thao tác chuẩn xác!" (không kèm câu ρ)',
    recPass.hintVi === 'Thao tác chuẩn xác!',
    `got ${JSON.stringify(recPass.hintVi)}`,
  );
}

console.log(`\nVòng 7 (B) — TỔNG: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) {
  console.log(`Thất bại: ${failures.join(' | ')}`);
  process.exit(1);
}
