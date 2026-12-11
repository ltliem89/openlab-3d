/**
 * Vòng 18 — Kiểm định 5 lỗi builder phát hiện ở kiểm tra trực quan trên web
 * chính 2026-11-27 (sau merge PR #7): slider NAC-0001, slider RHE-0001,
 * bình tam giác TWG-0001/0002, thang màu LIT-0001, thẻ xem trước STR/AMP.
 * Chạy: npx tsx scripts/verify-vong18-visual-fixes.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDeviceControlProfile } from '../src/device-control/DeviceControlProfilesData';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import {
  buildProceduralEquipmentGroup,
  applyInstanceStateToObject3D,
} from '../src/three-runtime/ProceduralLabModels';
import { ChemicalSolutionSolver } from '../src/scientific-solvers/ChemicalSolutionSolver';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { SceneInstance } from '../src/domain/types';
import * as THREE from 'three';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown, detail = '') {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}${detail ? ` — ${detail}` : ''}`);
}
function checkTrue(name: string, cond: boolean, detail = '') {
  if (cond) passed++;
  else failed++;
  console.log(`${cond ? '  ✅ PASS' : '  ❌ FAIL'}: ${name}${detail ? ` — ${detail}` : ''}`);
}

function asset(assetId: string) {
  const a = MOCK_EQUIPMENT_ASSETS.find((x) => x.assetId === assetId);
  if (!a) throw new Error('missing asset ' + assetId);
  return a;
}
function inst(
  assetId: string,
  state: Record<string, unknown> = {},
  pos: [number, number, number] = [0, 0, 0],
  instanceId?: string,
): SceneInstance {
  return {
    instanceId: instanceId ?? 'test-' + assetId + '-' + pos.join(','),
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: state as SceneInstance['instanceState'],
  };
}
function guard(wf: string, step: number, instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!;
  return stepDef.validationGuard(instances);
}

// ============================================================================
// (1) NAC-0001: profile + slider sampleMassG 0–20 g, mặc định 0
// ============================================================================
const nacProfile = getDeviceControlProfile('OL3D-EQP-NAC-0001');
checkTrue('NAC có profile điều khiển (không còn fallback)', nacProfile !== null);
if (nacProfile) {
  const slider = nacProfile.parts.find((p) => p.stateKey === 'sampleMassG');
  checkTrue('NAC có part slider sampleMassG', !!slider);
  if (slider) {
    check('NAC slider controlType', slider.controlType, 'slider');
    check('NAC slider min', slider.limits?.min, 0);
    check('NAC slider max', slider.limits?.max, 20);
    check('NAC slider step', slider.limits?.step, 0.1);
    check('NAC slider unit', slider.limits?.unit, 'g');
    check('NAC slider defaultValue', slider.defaultValue, 0);
  }
  check('NAC initialState.sampleMassG', (nacProfile.initialState as any).sampleMassG, 0);
  check('NAC archetype', nacProfile.archetype, 'chemical-sample');
}
// Khối lượng chuẩn của lọ (60 g) vẫn nằm ở catalog, không bị slider đè.
const nacAsset = asset('OL3D-EQP-NAC-0001');
check(
  'NAC referenceMass lọ vẫn 60 g',
  (nacAsset.scientificProperties.referenceMass as any)?.value,
  60,
);

// ============================================================================
// (2) RHE-0001: profile + slider rheostatOhms 0–20 Ω, mặc định 10 Ω
// ============================================================================
const rheProfile = getDeviceControlProfile('OL3D-EQP-RHE-0001');
checkTrue('RHE có profile điều khiển (không còn fallback)', rheProfile !== null);
if (rheProfile) {
  const slider = rheProfile.parts.find((p) => p.stateKey === 'rheostatOhms');
  checkTrue('RHE có part slider rheostatOhms', !!slider);
  if (slider) {
    check('RHE slider controlType', slider.controlType, 'slider');
    check('RHE slider min', slider.limits?.min, 0);
    check('RHE slider max', slider.limits?.max, 20);
    check('RHE slider step', slider.limits?.step, 0.1);
    check('RHE slider unit', slider.limits?.unit, 'Ω');
    check('RHE slider defaultValue', slider.defaultValue, 10);
  }
  check('RHE initialState.rheostatOhms', (rheProfile.initialState as any).rheostatOhms, 10);
  check('RHE initialState.rheostatAdjusted', (rheProfile.initialState as any).rheostatAdjusted, false);
  check('RHE archetype', rheProfile.archetype, 'rheostat');
}

// ============================================================================
// (3) TWG-0001/0002: bình tam giác + nước gắn sẵn; guard WF-14 vẫn trung thực
// ============================================================================
for (const twgId of ['OL3D-EQP-TWG-0001', 'OL3D-EQP-TWG-0002']) {
  const group = buildProceduralEquipmentGroup(asset(twgId), false);
  const flask = group.getObjectByName('builtin-flask');
  checkTrue(`${twgId} có bình tam giác gắn sẵn (builtin-flask)`, !!flask);
  if (flask) {
    // Bình có thân thủy tinh + nước (liquid_body) bên trong.
    let hasWater = false;
    flask.traverse((o) => {
      if (o.name === 'liquid_body') hasWater = true;
    });
    checkTrue(`${twgId} bình gắn sẵn có nước (liquid_body)`, hasWater);
    // Cành vẫn cao hơn miệng bình: ngọn cành ở y ≈ 0,15 m > miệng bình 0,137 m.
    let maxY = 0;
    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const box = new THREE.Box3().setFromObject(o);
        if (box.max.y > maxY) maxY = box.max.y;
      }
    });
    checkTrue(`${twgId} ngọn cành nhô khỏi miệng bình (maxY > 0,137)`, maxY > 0.137, `maxY=${maxY.toFixed(3)}`);
  }
  // Ẩn bình gắn sẵn khi dock vào bình FLK thật; hiện lại khi ở trên bàn.
  const docked = inst(twgId, { attachmentSlot: 'inside-vessel', attachedToInstanceId: 'flk-A' });
  applyInstanceStateToObject3D(group, docked, asset(twgId));
  checkTrue(`${twgId} bình gắn sẵn ẨN khi đã dock vào bình thật`, flask ? flask.visible === false : false);
  const onBench = inst(twgId, { attachmentSlot: 'bench' });
  applyInstanceStateToObject3D(group, onBench, asset(twgId));
  checkTrue(`${twgId} bình gắn sẵn HIỆN khi cành ở trên bàn`, flask ? flask.visible === true : false);
}
// Catalog TWG mở rộng theo bình: bề rộng 0,09 m (đáy bình Ø84 mm).
for (const twgId of ['OL3D-EQP-TWG-0001', 'OL3D-EQP-TWG-0002']) {
  const a = asset(twgId);
  check(`${twgId} boundingBox width 0,09 m`, a.geometry.boundingBoxM.width, 0.09);
  check(`${twgId} boundingBox depth 0,09 m`, a.geometry.boundingBoxM.depth, 0.09);
}

// Guard WF-14 bước 2 vẫn trung thực với bình gắn sẵn:
// cành ở trên bàn (không dock) → FAIL; dock vào 2 bình FLK thật → PASS.
const FLK = 'OL3D-EQP-FLK-0001';
const flkA = inst(FLK, { baseLiquidLevelMl: 100 }, [0.2, 0, 0], 'flk-A');
const flkB = inst(FLK, { baseLiquidLevelMl: 100 }, [-0.2, 0, 0], 'flk-B');
const twigBench = [
  flkA,
  flkB,
  inst('OL3D-EQP-TWG-0001', { attachmentSlot: 'bench' }, [0.2, 0, 0]),
  inst('OL3D-EQP-TWG-0002', { attachmentSlot: 'bench' }, [-0.2, 0, 0]),
];
check(
  'WF-14 s2 FAIL khi cành chưa dock (dù đã có bình gắn sẵn)',
  guard('WF-14', 2, twigBench).isPassed,
  false,
);
const twigDocked = [
  flkA,
  flkB,
  inst(
    'OL3D-EQP-TWG-0001',
    { attachmentSlot: 'inside-vessel', attachedToInstanceId: 'flk-A' },
    [0.2, 0, 0],
  ),
  inst(
    'OL3D-EQP-TWG-0002',
    { attachmentSlot: 'inside-vessel', attachedToInstanceId: 'flk-B' },
    [-0.2, 0, 0],
  ),
];
check(
  'WF-14 s2 PASS khi 2 cành dock vào 2 bình FLK thật',
  guard('WF-14', 2, twigDocked).isPassed,
  true,
);
const twigSameFlask = [
  flkA,
  flkB,
  inst(
    'OL3D-EQP-TWG-0001',
    { attachmentSlot: 'inside-vessel', attachedToInstanceId: 'flk-A' },
    [0.2, 0, 0],
  ),
  inst(
    'OL3D-EQP-TWG-0002',
    { attachmentSlot: 'inside-vessel', attachedToInstanceId: 'flk-A' },
    [0.2, 0, 0],
  ),
];
check(
  'WF-14 s2 FAIL khi 2 cành chung một bình',
  guard('WF-14', 2, twigSameFlask).isPassed,
  false,
);

// ============================================================================
// (4) LIT-0001: thang màu pH 1–14 + tô màu ô thuốc thử khi nhúng
// ============================================================================
const litGroup = buildProceduralEquipmentGroup(asset('OL3D-EQP-LIT-0001'), false);
const segs: THREE.Object3D[] = [];
litGroup.traverse((o) => {
  if (o.name.startsWith('ph_scale_seg_')) segs.push(o);
});
check('LIT có đúng 11 ô thang màu pH', segs.length, 11);
// Màu từng ô khớp đúng dải của ChemicalSolutionSolver.
const phScaleValues = [0.5, 2, 4, 5, 6, 7, 8, 9, 10.5, 12, 13.5];
let scaleOk = segs.length === 11;
if (scaleOk) {
  segs.sort((a, b) => a.name.localeCompare(b.name));
  for (let i = 0; i < 11; i++) {
    const mesh = segs[i] as THREE.Mesh;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const expected = ChemicalSolutionSolver.getUniversalIndicatorHex(phScaleValues[i])
      .slice(1)
      .toLowerCase();
    if (mat.color.getHexString().toLowerCase() !== expected) {
      scaleOk = false;
      console.log(`  ❌ FAIL: ô thang ${i} màu #${mat.color.getHexString()} ≠ #${expected}`);
    }
  }
}
checkTrue('LIT 11 ô thang màu khớp đúng solver pH', scaleOk);
// Ô thuốc thử đổi màu theo indicatorColorHex khi nhúng; chưa nhúng giữ vàng nhạt.
const pad = litGroup.getObjectByName('indicator_pad') as THREE.Mesh | undefined;
checkTrue('LIT có ô thuốc thử indicator_pad', !!pad);
if (pad) {
  const acidInst = inst('OL3D-EQP-LIT-0001', { indicatorColorHex: '#f87171' });
  applyInstanceStateToObject3D(litGroup, acidInst, asset('OL3D-EQP-LIT-0001'));
  check(
    'LIT ô thuốc thử đổi sang màu axit #f87171 khi nhúng',
    (pad.material as THREE.MeshStandardMaterial).color.getHexString().toLowerCase(),
    'f87171',
  );
}

// ============================================================================
// (5) Thẻ xem trước STR-0001 / AMP-0001: dữ liệu khớp mặc định thật
// ============================================================================
const registrySrc = fs.readFileSync(
  path.join(ROOT, 'src/three-runtime/HtmlEquipmentModuleRegistry.ts'),
  'utf-8',
);
checkTrue('STR thẻ xem trước ghi 0 RPM · 25°C (mặc định thật)', registrySrc.includes('0 RPM · 25°C'));
checkTrue('STR không còn 600 RPM · 60°C trong registry', !registrySrc.includes('600 RPM · 60°C'));
checkTrue('STR icon không còn 600rpm', !registrySrc.includes('>600rpm<'));
const strPublic = fs.readFileSync(
  path.join(
    ROOT,
    'public/libraries3DLab/OL3D-EQP-STR-0001_may-khuay-tu-gia-nhiet/may-khuay-tu-gia-nhiet.html',
  ),
  'utf-8',
);
checkTrue('STR file public đồng bộ: 0 RPM · 25°C', strPublic.includes('0 RPM · 25°C'));
checkTrue('STR file public không còn 600 RPM · 60°C', !strPublic.includes('600 RPM · 60°C'));
const thumbSrc = fs.readFileSync(
  path.join(ROOT, 'src/components/common/EquipmentThumbnailSvg.tsx'),
  'utf-8',
);
checkTrue(
  'AMP thumbnail có nhánh riêng 0.00A (DCA)',
  thumbSrc.includes("OL3D-EQP-AMP-0001") && thumbSrc.includes("'0.00A'"),
);

// ============================================================================
console.log(`\n==== KẾT QUẢ: ${passed} PASSED, ${failed} FAILED ====`);
process.exit(failed === 0 ? 0 : 1);
