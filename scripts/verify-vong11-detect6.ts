/**
 * OPENLAB 3D — Vòng 11 (b): kiểm định điểm phát hiện runtime cho 3 ngộ nhận
 * cũ + helper chống lặp dùng chung.
 *
 * Chạy:  npx tsx scripts/verify-vong11-detect6.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Phạm vi:
 * - (b.0) tryTriggerMisconceptionOnce: true lần 1, false lần 2 cùng
 *   condition; triggerSocraticMisconception không đổi hành vi.
 * - (b.1) detectMicroscopeNearFire: true/false + biên 0,35 m + kệ + lửa tắt.
 * - (b.2) detectLampNoPower: true/false + bẫy PSU vắng (App.tsx:1398) +
 *   công tắc tắt + isLampLit undefined.
 * - (b.3) detectCylinderDropHeavy: true/false + biên 50 g / 0,10 m.
 * - syncSceneInstances: mỗi condition chỉ mở modal đúng 1 lần.
 *
 * KHÔNG thuộc Vòng 11 (ghi rõ): AMMETER_PARALLEL + VOLTMETER_SERIES
 * (cần mô hình dây nối mới — vòng riêng), HEATER_NO_PROTECTION (cần asset
 * lưới rời GRD-0001 + quyết định sư phạm WF-11).
 */

import type { AssetDefinition, SceneInstance } from '../src/domain/types';

// --- Mock window + CustomEvent TRƯỚC khi import engine (Node không có). ---
const dispatched: { type: string; detail: unknown }[] = [];
const memStore = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  dispatchEvent: (e: { type: string; detail?: unknown }) => {
    dispatched.push({ type: e.type, detail: e.detail });
    return true;
  },
  localStorage: {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
  },
};
if (typeof (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent === 'undefined') {
  (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class CustomEvent {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
}

const {
  cognitiveNeuralEngine,
  detectMicroscopeNearFire,
  detectLampNoPower,
  detectCylinderDropHeavy,
  CYLINDER_DROP_HEAVY_MIN_MASS_G,
  CYLINDER_DROP_HEAVY_MIN_DROP_M,
} = await import('../src/domain/CognitiveNeuralEngine');

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`✅ ${name}`);
  } else {
    failed++;
    console.error(`❌ ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

function makeInst(partial: {
  instanceId: string;
  assetId: string;
  visible?: boolean;
  positionM?: [number, number, number];
  instanceState?: Record<string, unknown>;
}): SceneInstance {
  return {
    instanceId: partial.instanceId,
    assetId: partial.assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: {
      positionM: partial.positionM ?? [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: partial.visible ?? true,
    locked: false,
    labelVisible: false,
    instanceState: partial.instanceState ?? {},
  } as unknown as SceneInstance;
}

const assetsMap = new Map<string, AssetDefinition>([
  ['OL3D-EQP-MIC-0001', { name: { vi: 'Kính hiển vi', en: 'Microscope' } } as unknown as AssetDefinition],
  ['OL3D-EQP-ALC-0001', { name: { vi: 'Đèn cồn', en: 'Alcohol lamp' } } as unknown as AssetDefinition],
  ['OL3D-EQP-OLP-0001', { name: { vi: 'Đèn halogen', en: 'Halogen lamp' } } as unknown as AssetDefinition],
  ['OL3D-EQP-PSU-0001', { name: { vi: 'Hộp nguồn DC', en: 'DC power supply' } } as unknown as AssetDefinition],
]);

console.log('== Vòng 11 (b.0) — helper tryTriggerMisconceptionOnce ==');
{
  // 11/12/2026: mặc định không tự bật Socrates; bật tường minh để kiểm đường mở modal.
  cognitiveNeuralEngine.setSocraticAutoPopupEnabled(true);
  const first = cognitiveNeuralEngine.tryTriggerMisconceptionOnce('lamp_no_power');
  check('lần 1 trả true + mở modal đúng misconception', first === true
    && cognitiveNeuralEngine.getSocraticState().isOpen === true
    && cognitiveNeuralEngine.getSocraticState().activeMisconception?.triggerCondition === 'lamp_no_power');
  const second = cognitiveNeuralEngine.tryTriggerMisconceptionOnce('lamp_no_power');
  check('lần 2 cùng condition trả false', second === false);
  cognitiveNeuralEngine.closeSocraticDialog();
  check('sau close, modal đóng', cognitiveNeuralEngine.getSocraticState().isOpen === false);
  const third = cognitiveNeuralEngine.tryTriggerMisconceptionOnce('lamp_no_power');
  check('sau close vẫn không mở lại (Set giữ cả mount)', third === false);
}

console.log('-- (b.1) detectMicroscopeNearFire --');
const micAt = (x: number, z: number) =>
  makeInst({ instanceId: 'inst_mic', assetId: 'OL3D-EQP-MIC-0001', positionM: [x, 0, z] });
const alcAt = (x: number, z: number, state: Record<string, unknown> = { isFlameLit: true }) =>
  makeInst({ instanceId: 'inst_alc', assetId: 'OL3D-EQP-ALC-0001', positionM: [x, 0, z], instanceState: state });
check('true: MIC + ALC cháy, cách 0,20 m', detectMicroscopeNearFire([micAt(0, 0), alcAt(0.2, 0)]) === true);
check('true: lửa qua isHeating (không isFlameLit)', detectMicroscopeNearFire([micAt(0, 0), alcAt(0.2, 0, { isHeating: true })]) === true);
check('false: ALC tắt (không isFlameLit/isHeating)', detectMicroscopeNearFire([micAt(0, 0), alcAt(0.2, 0, {})]) === false);
check('false: cách 0,50 m (> 0,35 m)', detectMicroscopeNearFire([micAt(0, 0), alcAt(0.5, 0)]) === false);
check('false (biên): cách đúng 0,35 m — ngưỡng là < 0,35', detectMicroscopeNearFire([micAt(0, 0), alcAt(0.35, 0)]) === false);
check('true: khoảng cách chéo XZ 0,34 m (dùng hypot XZ, không dùng 3D)',
  detectMicroscopeNearFire([micAt(0, 0), alcAt(0.24, 0.24)]) === true);
check('false: không có MIC', detectMicroscopeNearFire([alcAt(0.2, 0)]) === false);
check('false: không có ALC', detectMicroscopeNearFire([micAt(0, 0)]) === false);
check('false: MIC trên kệ (attachmentSlot shelf)', detectMicroscopeNearFire([
  makeInst({ instanceId: 'inst_mic', assetId: 'OL3D-EQP-MIC-0001', positionM: [0, 0, 0], instanceState: { attachmentSlot: 'shelf' } }),
  alcAt(0.2, 0),
]) === false);
check('false: MIC bị ẩn', detectMicroscopeNearFire([
  makeInst({ instanceId: 'inst_mic', assetId: 'OL3D-EQP-MIC-0001', visible: false }),
  alcAt(0.2, 0),
]) === false);

console.log('-- (b.2) detectLampNoPower --');
const lampWith = (state: Record<string, unknown>) =>
  makeInst({ instanceId: 'inst_olp', assetId: 'OL3D-EQP-OLP-0001', instanceState: state });
const psu = makeInst({ instanceId: 'inst_psu', assetId: 'OL3D-EQP-PSU-0001' });
check('true: OLP + PSU có mặt + công tắc bật + isLampLit false',
  detectLampNoPower([lampWith({ isPoweredOn: true, isLampLit: false }), psu]) === true);
check('true: công tắc mặc định (isPoweredOn undefined = BẬT)',
  detectLampNoPower([lampWith({ isLampLit: false }), psu]) === true);
check('false: PSU vắng — bẫy App.tsx:1398 (đèn sáng theo công tắc)',
  detectLampNoPower([lampWith({ isPoweredOn: true, isLampLit: false })]) === false);
check('false: đèn đang sáng (isLampLit true)',
  detectLampNoPower([lampWith({ isPoweredOn: true, isLampLit: true }), psu]) === false);
check('false: công tắc đèn tắt (isPoweredOn false)',
  detectLampNoPower([lampWith({ isPoweredOn: false, isLampLit: false }), psu]) === false);
check('false: isLampLit undefined (chưa reconcile — không đoán)',
  detectLampNoPower([lampWith({ isPoweredOn: true }), psu]) === false);
check('false: không có đèn OLP', detectLampNoPower([psu]) === false);
check('false: đèn trên kệ', detectLampNoPower([
  makeInst({ instanceId: 'inst_olp', assetId: 'OL3D-EQP-OLP-0001', instanceState: { isPoweredOn: true, isLampLit: false, attachmentSlot: 'shelf' } }),
  psu,
]) === false);

console.log('-- (b.3) detectCylinderDropHeavy --');
check('ngưỡng khối lượng = 50 g', CYLINDER_DROP_HEAVY_MIN_MASS_G === 50);
check('ngưỡng độ cao = 0,10 m', CYLINDER_DROP_HEAVY_MIN_DROP_M === 0.1);
check('true: 100 g từ 0,194 m (thả chuột ở 0,21 m xuống đáy 0,016 m)',
  detectCylinderDropHeavy(100, 0.194) === true);
check('true (biên): đúng 50 g từ đúng 0,10 m', detectCylinderDropHeavy(50, 0.1) === true);
check('true: mẫu nặng 1450 g từ 0,15 m', detectCylinderDropHeavy(1450, 0.15) === true);
check('false: mẫu 33 g (dưới ngưỡng khối lượng)', detectCylinderDropHeavy(33, 0.194) === false);
check('false: vỏ nhôm 18,6 g', detectCylinderDropHeavy(18.6, 0.194) === false);
check('false: 100 g thả từ sát miệng (0,05 m)', detectCylinderDropHeavy(100, 0.05) === false);
check('false: khối lượng NaN', detectCylinderDropHeavy(Number.NaN, 0.194) === false);
check('false: độ cao NaN', detectCylinderDropHeavy(100, Number.NaN) === false);

console.log('-- syncSceneInstances: mỗi condition chỉ mở modal 1 lần --');
{
  const scene: SceneInstance[] = [micAt(0, 0), alcAt(0.2, 0)];
  const stateBefore = JSON.stringify(cognitiveNeuralEngine.getSocraticState());
  cognitiveNeuralEngine.syncSceneInstances(scene, assetsMap);
  const stateAfter1 = cognitiveNeuralEngine.getSocraticState();
  check('sync lần 1 mở modal microscope_near_fire',
    stateAfter1.isOpen === true && stateAfter1.activeMisconception?.triggerCondition === 'microscope_near_fire',
    stateBefore);
  cognitiveNeuralEngine.syncSceneInstances(scene, assetsMap);
  const stateAfter2 = cognitiveNeuralEngine.getSocraticState();
  check('sync lần 2: state không đổi (không mở lại)',
    JSON.stringify(stateAfter2) === JSON.stringify(stateAfter1));
  cognitiveNeuralEngine.closeSocraticDialog();
}

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 11 DETECT-6 TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
