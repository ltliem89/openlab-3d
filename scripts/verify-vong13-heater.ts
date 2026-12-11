/**
 * OPENLAB 3D — Vòng 13 (2b–c): kiểm định WF-11 dùng lưới (phương án A) +
 * detector đun cốc thủy tinh không lưới tản nhiệt.
 *
 * Chạy:  npx tsx scripts/verify-vong13-heater.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Phạm vi:
 * - (2c) detectHeaterNoProtection: true/false + biên XZ 0,35 m / dy
 *   [−0,05, 0,35] + stack lưới (XZ(BKR,GRD) < 0,05, đáy cốc y ∈
 *   [0,085, 0,100], XZ(ALC,GRD) < 0,08) + lưới lệch tâm = không bảo vệ
 *   + ALC tắt + FLK/DST/kệ không trigger + 1 lần/mount qua
 *   syncSceneInstances.
 * - (2b) Guard WF-11 bước 1: fixture đun trực tiếp kiểu cũ PHẢI FAIL
 *   (có chủ ý — WF-11 nay dùng lưới); đủ stack → pass; từng điều kiện
 *   stack thiếu thì fail với key riêng (s1g/s1h/s1i/s1j).
 * - i18n: key mới guard.wf11.s1g–s1k tồn tại vi+en; key cũ s1e/s1f đã xoá.
 *
 * KHÔNG thuộc vòng này: WF-11 bước 2/3 (giữ nguyên), kiểm thử tay thật
 * trên UI (snap cốc lên lưới, chip hover) — cần trình duyệt thật sau merge.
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

const { cognitiveNeuralEngine, detectHeaterNoProtection } = await import(
  '../src/domain/CognitiveNeuralEngine'
);
const { EXPERIMENT_WORKFLOWS } = await import('../src/experiments/ExperimentWorkflows');
const { STRINGS_VI: viTable } = await import('../src/i18n/vi');
const { STRINGS_EN: enTable } = await import('../src/i18n/en');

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

const BKR = 'OL3D-EQP-BKR-0001';
const THM = 'OL3D-EQP-THM-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const FLK = 'OL3D-EQP-FLK-0001';
const DST = 'OL3D-EQP-DST-0001';

const bkrAt = (x: number, y: number, z: number, state: Record<string, unknown> = {}) =>
  makeInst({ instanceId: 'inst_bkr', assetId: BKR, positionM: [x, y, z], instanceState: state });
const alcAt = (x: number, z: number, state: Record<string, unknown> = { isFlameLit: true }) =>
  makeInst({ instanceId: 'inst_alc', assetId: ALC, positionM: [x, 0, z], instanceState: state });
const grdAt = (x: number, z: number, state: Record<string, unknown> = {}) =>
  makeInst({ instanceId: 'inst_grd', assetId: GRD, positionM: [x, 0, z], instanceState: state });

const assetsMap = new Map<string, AssetDefinition>([
  [BKR, { name: { vi: 'Cốc đong 250 ml', en: 'Beaker 250 ml' } } as unknown as AssetDefinition],
  [ALC, { name: { vi: 'Đèn cồn', en: 'Alcohol lamp' } } as unknown as AssetDefinition],
  [GRD, { name: { vi: 'Lưới tản nhiệt', en: 'Wire gauze' } } as unknown as AssetDefinition],
]);

// ===================================================================== (2c)
console.log('-- (2c) detectHeaterNoProtection --');
check('true: BKR trên bàn + ALC cháy cách 0,10 m, không lưới',
  detectHeaterNoProtection([bkrAt(0, 0, 0), alcAt(0.1, 0)]) === true);
check('true: lửa qua isHeating (không isFlameLit)',
  detectHeaterNoProtection([bkrAt(0, 0, 0), alcAt(0.1, 0, { isHeating: true })]) === true);
check('false: đủ stack — BKR trên lưới y=0,093 + ALC dưới vòng (XZ 0,04)',
  detectHeaterNoProtection([bkrAt(0, 0.093, 0), alcAt(0.04, 0), grdAt(0, 0)]) === false);
check('true: lưới lệch tâm — XZ(BKR,GRD) = 0,06 m (tính là không bảo vệ)',
  detectHeaterNoProtection([bkrAt(0.06, 0.093, 0), alcAt(0.04, 0), grdAt(0, 0)]) === true);
check('true: đáy cốc y = 0,084 m (dưới biên 0,085) dù XZ đúng — không bảo vệ',
  detectHeaterNoProtection([bkrAt(0, 0.084, 0), alcAt(0.04, 0), grdAt(0, 0)]) === true);
check('false (biên): đáy cốc y = 0,085 m đúng biên dưới — có bảo vệ',
  detectHeaterNoProtection([bkrAt(0, 0.085, 0), alcAt(0.04, 0), grdAt(0, 0)]) === false);
check('true: đèn lệch khỏi vòng — XZ(ALC,GRD) = 0,10 m dù cốc đúng trên lưới',
  detectHeaterNoProtection([bkrAt(0, 0.093, 0), alcAt(0.1, 0), grdAt(0, 0)]) === true);
check('false (biên): XZ(ALC,GRD) = 0,07 m (< 0,08) — có bảo vệ',
  detectHeaterNoProtection([bkrAt(0, 0.093, 0), alcAt(0.07, 0), grdAt(0, 0)]) === false);
check('false: ALC tắt (không isFlameLit/isHeating)',
  detectHeaterNoProtection([bkrAt(0, 0, 0), alcAt(0.1, 0, {})]) === false);
check('false: BKR cách ALC 0,50 m (> 0,35 m)',
  detectHeaterNoProtection([bkrAt(0, 0, 0), alcAt(0.5, 0)]) === false);
check('true (biên): BKR cách ALC đúng 0,35 m — ngưỡng là ≤ 0,35',
  detectHeaterNoProtection([bkrAt(0, 0, 0), alcAt(0.35, 0)]) === true);
check('false: FLK trên bàn + ALC cháy — FLK chưa trong danh sách vật đựng',
  detectHeaterNoProtection([
    makeInst({ instanceId: 'inst_flk', assetId: FLK, positionM: [0, 0, 0] }),
    alcAt(0.1, 0),
  ]) === false);
check('false: kit DST + ALC cháy — kit đã có lưới tích hợp, không xét',
  detectHeaterNoProtection([
    makeInst({ instanceId: 'inst_dst', assetId: DST, positionM: [0, 0, 0] }),
    alcAt(0.1, 0),
  ]) === false);
check('false: không có BKR', detectHeaterNoProtection([alcAt(0.1, 0)]) === false);
check('false: không có ALC', detectHeaterNoProtection([bkrAt(0, 0, 0)]) === false);
check('false: BKR trên kệ (attachmentSlot shelf)',
  detectHeaterNoProtection([
    bkrAt(0, 0, 0, { attachmentSlot: 'shelf' }),
    alcAt(0.1, 0),
  ]) === false);
check('true: GRD trên kệ — lưới không tính là bảo vệ nên vẫn trigger',
  detectHeaterNoProtection([
    bkrAt(0, 0, 0),
    alcAt(0.1, 0),
    grdAt(0, 0, { attachmentSlot: 'shelf' }),
  ]) === true);
check('false: ALC trên kệ — không có lửa thật trên bàn',
  detectHeaterNoProtection([
    bkrAt(0, 0, 0),
    alcAt(0.1, 0, { isFlameLit: true, attachmentSlot: 'shelf' }),
  ]) === false);

// ===================================================================== (2b)
console.log('-- (2b) Guard WF-11 bước 1 (dùng lưới, phương án A) --');
function guard(step: number, instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS['WF-11'].steps.find((s) => s.stepIndex === step)!;
  return stepDef.validationGuard(instances);
}
const thmInBkr = makeInst({
  instanceId: 'inst_thm',
  assetId: THM,
  instanceState: { attachedToInstanceId: 'inst_bkr', attachmentSlot: 'inside-vessel' },
});
const fullStack = [
  bkrAt(0, 0.093, 0),
  thmInBkr,
  alcAt(0.04, 0),
  grdAt(0, 0),
];
const rStack = guard(1, fullStack);
check('pass: đủ stack (lưới + cốc y=0,093 + đèn dưới vòng 0,04 m)',
  rStack.isPassed === true && rStack.reasonKey === 'guard.wf11.s1k', rStack.reasonKey ?? '—');
check('fail (CÓ CHỦ Ý): đun trực tiếp kiểu cũ — cốc trên bàn + đèn sát, không lưới',
  guard(1, [bkrAt(0, 0, 0), thmInBkr, alcAt(0.1, 0)]).isPassed === false);
check('fail: kiểu cũ thiếu lưới → key s1g (chưa đặt kiềng + lưới)',
  guard(1, [bkrAt(0, 0, 0), thmInBkr, alcAt(0.1, 0)]).reasonKey === 'guard.wf11.s1g');
check('fail: có lưới nhưng cốc vẫn trên bàn y=0 → key s1h',
  guard(1, [bkrAt(0, 0, 0), thmInBkr, alcAt(0.04, 0), grdAt(0, 0)]).reasonKey === 'guard.wf11.s1h');
check('fail: cốc lệch khỏi lưới XZ 0,06 m → key s1i',
  guard(1, [bkrAt(0.06, 0.093, 0), thmInBkr, alcAt(0.04, 0), grdAt(0, 0)]).reasonKey === 'guard.wf11.s1i');
check('fail: đèn lệch khỏi vòng XZ 0,10 m → key s1j',
  guard(1, [bkrAt(0, 0.093, 0), thmInBkr, alcAt(0.1, 0), grdAt(0, 0)]).reasonKey === 'guard.wf11.s1j');
check('fail: lưới trên kệ → key s1g',
  guard(1, [bkrAt(0, 0.093, 0), thmInBkr, alcAt(0.04, 0), grdAt(0, 0, { attachmentSlot: 'shelf' })]).reasonKey === 'guard.wf11.s1g');
check('fail: không có gì → key s1a (giữ nguyên)', guard(1, []).reasonKey === 'guard.wf11.s1a');
check('fail: nhiệt kế chưa cắm → key s1c (giữ nguyên)',
  guard(1, [bkrAt(0, 0.093, 0), makeInst({ instanceId: 'inst_thm', assetId: THM }), alcAt(0.04, 0), grdAt(0, 0)]).reasonKey === 'guard.wf11.s1c');
check('pass: biên y=0,085 + XZ(BKR,GRD)=0,049 + XZ(ALC,GRD)=0,079 → pass',
  guard(1, [bkrAt(0, 0.085, 0), thmInBkr, alcAt(0.079, 0), grdAt(0, 0)]).isPassed === true);

// ===================================================================== i18n
console.log('-- i18n: key guard WF-11 mới --');
const guardVi = (viTable as unknown as { guard: Record<string, Record<string, string>> }).guard;
const guardEn = (enTable as unknown as { guard: Record<string, Record<string, string>> }).guard;
for (const k of ['s1g', 's1h', 's1i', 's1j', 's1k']) {
  check(`key guard.wf11.${k} tồn tại vi+en, không rỗng`,
    Boolean(guardVi.wf11?.[k]) && Boolean(guardEn.wf11?.[k]));
}
check('key cũ guard.wf11.s1e đã xoá khỏi cả 2 bảng',
  !('s1e' in (guardVi.wf11 ?? {})) && !('s1e' in (guardEn.wf11 ?? {})));
check('key cũ guard.wf11.s1f đã xoá khỏi cả 2 bảng',
  !('s1f' in (guardVi.wf11 ?? {})) && !('s1f' in (guardEn.wf11 ?? {})));

// ===================================================================== sync
console.log('-- syncSceneInstances: heater_no_protection chỉ mở modal 1 lần --');
{
  const scene: SceneInstance[] = [bkrAt(0, 0, 0), alcAt(0.1, 0)];
  // 11/12/2026: mặc định không tự bật Socrates; bật tường minh để kiểm đường mở modal.
  cognitiveNeuralEngine.setSocraticAutoPopupEnabled(true);
  cognitiveNeuralEngine.syncSceneInstances(scene, assetsMap);
  const stateAfter1 = cognitiveNeuralEngine.getSocraticState();
  check('sync lần 1 mở modal heater_no_protection',
    stateAfter1.isOpen === true && stateAfter1.activeMisconception?.triggerCondition === 'heater_no_protection',
    stateAfter1.activeMisconception?.triggerCondition ?? '—');
  cognitiveNeuralEngine.syncSceneInstances(scene, assetsMap);
  const stateAfter2 = cognitiveNeuralEngine.getSocraticState();
  check('sync lần 2: state không đổi (không mở lại)',
    JSON.stringify(stateAfter2) === JSON.stringify(stateAfter1));
  cognitiveNeuralEngine.closeSocraticDialog();
  check('sau close, modal đóng', cognitiveNeuralEngine.getSocraticState().isOpen === false);
}

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 13 HEATER TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
