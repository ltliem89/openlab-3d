/**
 * OPENLAB 3D — Vòng 16 §1 (1a): kiểm định CYLINDER_DROP_HEAVY qua tay camera
 * (trigger parity tay–chuột).
 *
 * Chạy:  npx tsx scripts/verify-vong16-hand-cylinder-drop.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Phạm vi:
 * - Helper thuần decideHandCylinderDrop (src/three-runtime/cylinderDropCheck.ts):
 *   tái dùng ĐÚNG số dock chuột — XZ < 0.105 m, khẩu độ maxDim > 32 mm /
 *   minDim > 26 mm / archetype 'solid-block' → null, đáy 0.016 m,
 *   ống trên kệ / ẩn → null, đã gắn trong ống → null, ống gần nhất thắng.
 * - detectCylinderDropHeavy parity: cùng ngưỡng 50 g / 0,10 m cho cả tay
 *   lẫn chuột (66,25 g rơi 0,194 m → true; mẫu 33 g → false).
 * - Khóa tĩnh: App.tsx dispatch 'openlab:cylinder-drop-check' với
 *   source 'hand' trong nhánh 'release' của handleHandEvent, kèm
 *   releaseHeightM/releaseX/releaseZ/instanceId, và KHÔNG dùng fallback
 *   66.25 g trong đường tay; LabViewport3D có nhánh source 'hand' gọi
 *   decideHandCylinderDrop + dispatch 'openlab:hand-drop-verdict'.
 *
 * KHÔNG thuộc (1a): (1b) landing parity — App đọc verdict + dock vào ống
 * (script riêng ở bước sau); (1c) bỏ fallback ?? 66.25 đường chuột.
 *
 * Vòng 16 §1 (1b)+(1c) — bổ sung khóa tĩnh trong cùng script:
 * - (1b) App lắng nghe 'openlab:hand-drop-verdict' vào ref, nhánh
 *   'release' đọc verdict + dock vào ống qua handlePhysicalDockInteraction
 *   (qua ref vì khai báo sau handleHandEvent — TDZ).
 * - (1c) handlePhysicalDockInteraction không còn `?? 66.25` cho dryMassG;
 *   dispatch chuột yêu cầu typeof dryMassG === 'number'.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  decideHandCylinderDrop,
  CYLINDER_DOCK_XZ_RADIUS_M,
  CYLINDER_DOCK_BOTTOM_Y_M,
  CYLINDER_APERTURE_MAX_DIM_MM,
  CYLINDER_APERTURE_MIN_DIM_MM,
  type HandCylinderDropCandidate,
} from '../src/three-runtime/cylinderDropCheck';
import { detectCylinderDropHeavy } from '../src/domain/CognitiveNeuralEngine';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

let passCount = 0;
let failCount = 0;
function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${msg}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    failCount++;
  }
}

console.log('================================================================');
console.log('🧪 OPENLAB 3D — VÒNG 16 §1 (1a): CYLINDER_DROP_HEAVY QUA TAY');
console.log('================================================================\n');

// --- 1. Hằng số dock = số dock chuột (LabViewport3D §3) ---
console.log('--- 1. Hằng số helper = số dock chuột ---');
assert(CYLINDER_DOCK_XZ_RADIUS_M === 0.105, 'XZ radius = 0.105 m (như evaluateLabDockingTarget)');
assert(CYLINDER_DOCK_BOTTOM_Y_M === 0.016, 'đáy trong ống = 0.016 m (pos dock chuột [ox, 0.016, oz])');
assert(CYLINDER_APERTURE_MAX_DIM_MM === 32, 'khẩu độ maxDim = 32 mm');
assert(CYLINDER_APERTURE_MIN_DIM_MM === 26, 'khẩu độ minDim = 26 mm');

// --- 2. decideHandCylinderDrop: verdict hình học ---
console.log('\n--- 2. decideHandCylinderDrop ---');
const cyl = (over: Partial<HandCylinderDropCandidate> = {}): HandCylinderDropCandidate => ({
  instanceId: 'inst_cyl',
  positionM: [0, 0, 0],
  visible: true,
  shelved: false,
  archetype: 'graduated-cylinder',
  ...over,
});
const base = {
  releaseX: 0.02,
  releaseZ: -0.01,
  releaseHeightM: 0.21,
  heldBboxWidthMm: 25,
  heldBboxDepthMm: 25,
  heldArchetype: 'solid-cylinder',
  heldAttachedToInstanceId: null as string | null,
  cylinders: [cyl()],
};

const v1 = decideHandCylinderDrop(base);
assert(v1 !== null, 'thả mẫu trụ Ø25 mm trên miệng ống → có verdict');
assert(v1?.targetInstanceId === 'inst_cyl', 'verdict trỏ đúng ống đong');
assert(v1?.centreX === 0 && v1?.centreZ === 0, 'verdict lấy tâm ống (0, 0), không lấy điểm thả');
assert(
  v1 !== null && Math.abs(v1.dropHeightM - (0.21 - 0.016)) < 1e-9,
  'dropHeightM = releaseHeightM − 0.016 = 0.194 m (như đường chuột)',
);

assert(
  decideHandCylinderDrop({ ...base, releaseX: 0.2, releaseZ: 0 }) === null,
  'thả xa tâm ống 0,20 m (> 0,105 m) → null',
);
assert(
  decideHandCylinderDrop({ ...base, releaseX: 0.104, releaseZ: 0 }) !== null,
  'thả cách tâm 0,104 m (< 0,105 m) → có verdict (biên)',
);
assert(
  decideHandCylinderDrop({ ...base, cylinders: [cyl({ shelved: true })] }) === null,
  'ống đang trên kệ → null',
);
assert(
  decideHandCylinderDrop({ ...base, cylinders: [cyl({ visible: false })] }) === null,
  'ống đang ẩn → null',
);
assert(
  decideHandCylinderDrop({ ...base, cylinders: [cyl({ archetype: 'beaker-250' })] }) === null,
  'cốc (không phải ống đong) → null',
);
assert(
  decideHandCylinderDrop({ ...base, cylinders: [] }) === null,
  'không có ống nào → null',
);
assert(
  decideHandCylinderDrop({ ...base, heldAttachedToInstanceId: 'inst_cyl' }) === null,
  'vật đã gắn trong ống → không phải lần thả mới → null',
);
assert(
  decideHandCylinderDrop({ ...base, heldBboxWidthMm: 40, heldBboxDepthMm: 25 }) === null,
  'khối đồng 40×25 mm (maxDim 40 > 32) → không lọt miệng ống → null',
);
assert(
  decideHandCylinderDrop({ ...base, heldBboxWidthMm: 30, heldBboxDepthMm: 27 }) === null,
  'mẫu 30×27 mm (minDim 27 > 26) → không lọt miệng ống → null',
);
assert(
  decideHandCylinderDrop({ ...base, heldBboxWidthMm: 32, heldBboxDepthMm: 26 }) !== null,
  'mẫu đúng 32×26 mm (biên, không vượt) → lọt',
);
assert(
  decideHandCylinderDrop({ ...base, heldArchetype: 'solid-block' }) === null,
  "archetype 'solid-block' → null (như đường chuột)",
);
assert(
  decideHandCylinderDrop({ ...base, heldArchetype: 'solid-block', heldBboxWidthMm: 20, heldBboxDepthMm: 20 }) === null,
  "khối hộp nhỏ 20×20 mm vẫn null vì là 'solid-block'",
);
assert(
  decideHandCylinderDrop({ ...base, releaseHeightM: Number.NaN }) === null,
  'releaseHeightM NaN → null',
);
const twoCyl = decideHandCylinderDrop({
  ...base,
  releaseX: 0.09,
  cylinders: [cyl({ instanceId: 'far', positionM: [-0.5, 0, 0] }), cyl({ instanceId: 'near', positionM: [0.1, 0, 0] })],
});
assert(twoCyl?.targetInstanceId === 'near', 'nhiều ống → chọn ống gần điểm thả nhất');
const farShelved = decideHandCylinderDrop({
  ...base,
  releaseX: 0.02,
  cylinders: [cyl({ instanceId: 'near-shelved', positionM: [0, 0, 0], shelved: true }), cyl({ instanceId: 'far-ok', positionM: [0.09, 0, 0] })],
});
assert(farShelved?.targetInstanceId === 'far-ok', 'ống gần bị cất trên kệ → bỏ qua, chọn ống xa hơn trong bán kính');

// --- 3. Parity trigger: cùng ngưỡng 50 g / 0,10 m ---
console.log('\n--- 3. Parity trigger tay–chuột (detectCylinderDropHeavy) ---');
assert(detectCylinderDropHeavy(66.25, 0.194) === true, 'tay: mẫu 66,25 g rơi 0,194 m → trigger (như chuột)');
assert(detectCylinderDropHeavy(66.25, 0.21 - 0.016) === true, 'tay: thả ở 0,21 m → quãng rơi 0,194 m → trigger');
assert(detectCylinderDropHeavy(33, 0.194) === false, 'mẫu nhẹ 33 g → không trigger');
assert(detectCylinderDropHeavy(66.25, 0.05) === false, 'rơi thấp 0,05 m (< 0,10 m) → không trigger');
assert(detectCylinderDropHeavy(50, 0.1) === true, 'đúng ngưỡng 50 g / 0,10 m → trigger (biên)');
assert(detectCylinderDropHeavy(49.9, 0.2) === false, '49,9 g → không trigger (biên khối lượng)');

// --- 4. Khóa tĩnh: App dispatch tay + LabViewport3D nhánh tay ---
console.log('\n--- 4. Khóa tĩnh: wiring tay → viewport ---');
const appSrc = read('src/App.tsx');
const hsSrc = read('src/hand-tracking/handSession.ts');
const vpSrc = read('src/three-runtime/LabViewport3D.tsx');
const helperSrc = read('src/three-runtime/cylinderDropCheck.ts');
assert(appSrc.includes("source: 'hand'"), "App.tsx dispatch event có source: 'hand'");
assert(
  appSrc.includes("new CustomEvent('openlab:cylinder-drop-check'") &&
    appSrc.includes('releaseHeightM') &&
    // GĐ1: dispatch dời vào startHandDrop (dùng chung cho release/place/
    // tracking-lost) nên tham số là point.x/point.z thay vì e.point.x/z —
    // giá trị gửi đi không đổi (điểm buông).
    appSrc.includes('releaseX: point.x') &&
    appSrc.includes('releaseZ: point.z'),
  'App dispatch tay kèm releaseHeightM/releaseX/releaseZ',
);
// Đường tay không dùng fallback 66.25: khối dispatch tay nằm trong
// handleHandEvent — kiểm tra đoạn code lấy mass (từ "const dryMassG"
// tới "source: 'hand'") không chứa '?? 66.25'. (Comment giải thích
// phía trên có nhắc số 66.25 nên không xét comment.)
const handIdx = appSrc.indexOf("source: 'hand'");
const dryIdx = appSrc.lastIndexOf('const dryMassG', handIdx);
const handWindow = appSrc.slice(dryIdx, handIdx);
assert(!handWindow.includes('?? 66.25'), 'đường tay: không có fallback ?? 66.25 g khi lấy mass (không bịa mass)');
assert(
  vpSrc.includes("d?.source === 'hand'") || vpSrc.includes('source === \'hand\''),
  "LabViewport3D có nhánh source 'hand' trong handleCylinderDropCheck",
);
assert(vpSrc.includes('decideHandCylinderDrop'), 'LabViewport3D import + gọi decideHandCylinderDrop');
assert(vpSrc.includes("new CustomEvent('openlab:hand-drop-verdict'"), "LabViewport3D dispatch 'openlab:hand-drop-verdict'");
assert(vpSrc.includes('detectCylinderDropHeavy(d.dryMassG, verdict.dropHeightM)'), 'nhánh tay gọi detectCylinderDropHeavy với dropHeightM từ verdict');
assert(vpSrc.includes("tryTriggerMisconceptionOnce(\n                'cylinder_drop_heavy'") || vpSrc.includes("tryTriggerMisconceptionOnce('cylinder_drop_heavy')"), 'nhánh tay gọi tryTriggerMisconceptionOnce cylinder_drop_heavy');
assert(helperSrc.includes('CYLINDER_DOCK_XZ_RADIUS_M = 0.105'), 'helper ghi rõ hằng số 0.105 m');
// Đường chuột còn nguyên (hồi quy Vòng 12).
assert(appSrc.includes("slot === 'inside-vessel'") && appSrc.includes("targetArch === 'graduated-cylinder'"), 'đường chuột trong handlePhysicalDockInteraction còn nguyên');

// --- 5. Khóa tĩnh: (1b) landing parity + (1c) bỏ fallback ---
console.log('\n--- 5. Khóa tĩnh: (1b) landing parity + (1c) bỏ fallback ---');
assert(appSrc.includes("window.addEventListener('openlab:hand-drop-verdict'"), "App lắng nghe 'openlab:hand-drop-verdict'");
assert(appSrc.includes('handCylinderVerdictRef'), 'App có handCylinderVerdictRef (đọc verdict đồng bộ sau dispatch)');
assert(appSrc.includes('handCylinderVerdictRef.current = null'), 'App xóa verdict cũ trước khi dispatch (chống verdict stale)');
assert(appSrc.includes('handlePhysicalDockInteractionRef'), 'App giữ handlePhysicalDockInteraction qua ref (khai báo sau handleHandEvent — TDZ)');
assert(appSrc.includes("handlePhysicalDockInteractionRef.current?.("), "nhánh 'release' dock vào ống qua ref khi landed");
assert(hsSrc.includes("slot: 'inside-vessel',") && hsSrc.includes('[drop.handVerdict.centreX, 0.016, drop.handVerdict.centreZ]'), "dock tay dùng slot 'inside-vessel' tại [centreX, 0.016, centreZ] (Vòng 32: stepHandDrop)");
// GĐ1 (§2.6): vòng rơi bắt đầu tại điểm buông (curX/curZ = point.x/z) rồi
// trôi theo quán tính tay (tắt dần τ = 0,15 s); có verdict thì rơi đúng tâm ống.
assert(hsSrc.includes('curX: point.x') && hsSrc.includes('curZ: point.z'), 'vòng lặp rơi bắt đầu tại điểm buông (curX/curZ = point.x/z) (Vòng 32: createHandDropSession)');
assert(
  hsSrc.includes('drop.handVerdict?.centreX ??') &&
    hsSrc.includes('drop.handRedock?.centreX ??') &&
    hsSrc.includes('drop.handGauze?.pos[0] ??') &&
    hsSrc.includes('drop.handVerdict?.centreZ ??') &&
    hsSrc.includes('drop.handRedock?.centreZ ??') &&
    hsSrc.includes('drop.handGauze?.pos[2] ??'),
  'vòng lặp rơi dùng centreX/centreZ khi có verdict (ống đong Vòng 16 / gắn lại Vòng 30a / lưới Vòng 31), else điểm tay (+ quán tính)',
);
assert(
  !appSrc.includes('draggedAsset?.scientificProperties.referenceMass?.value ?? 66.25'),
  '(1c) handlePhysicalDockInteraction không còn fallback ?? 66.25 cho dryMassG',
);
assert(
  appSrc.includes('typeof dryMassG === \'number\'') || appSrc.includes('typeof dryMassG === "number"'),
  '(1c) dispatch chuột yêu cầu typeof dryMassG === number (không dispatch khi thiếu mass)',
);
assert(
  appSrc.includes("typeof dryMassG === 'number'\n          ? Number((dryMassG + waterMassG).toFixed(2))"),
  '(1c) singleItemMassG chỉ cộng dryMassG khi có số thật, else chỉ tính nước',
);

console.log('\n================================================================');
console.log(`🏁 VERIFICATION COMPLETE: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
