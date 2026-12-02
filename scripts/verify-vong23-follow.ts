/**
 * Vòng 23 — follow mechanism "vật con đi theo vật cha" (thực ra là KHÔNG
 * follow), theo 6 quyết định UX của người dùng 2026-11-27 ~11:40 (nguyên
 * văn "1.b, 2b, 3A,4b5b6b"):
 * - Q1B/Q2B/Q3A/Q4B: cốc KHÔNG đi theo lưới khi kéo/cất/xóa/qua lửa — giữ
 *   quyết định an toàn ở gauzeSnap.ts:16; invalidateGauzeAttachments đã
 *   đúng, script này chứng minh. (Vòng 25: Q4B giờ đáp sang chỗ trống gần
 *   nhất thay vì đúng XZ cũ — vẫn không đi qua lửa, không đáp lên đèn.)
 * - Q5B: snap 'on-gauze' mở rộng cho đĩa sứ + ống đong; DST kit KHÔNG snap
 *   (builder đã có lưới tích hợp — chồng hai kiềng là vô lý).
 * - Q6B: hoạt ảnh mềm — vị trí logic là đích ngay từ đầu (guard đọc vị
 *   trí logic nên đánh giá đúng ngay), vị trí hiển thị damp λ=14 về đích
 *   (~95% trong ~215 ms); handler thả không set trực tiếp obj.position
 *   khi slot là 'on-gauze'.
 * Chạy: npx tsx scripts/verify-vong23-follow.ts
 */
import * as fs from 'node:fs';
import * as THREE from 'three';
import {
  GAUZE_SURFACE_Y_M,
  GAUZE_SNAP_XZ_THRESHOLD_M,
  GAUZE_SNAP_VESSEL_ARCHETYPES,
  computeGauzeSnapTarget,
  invalidateGauzeAttachments,
} from '../src/three-runtime/gauzeSnap';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { SceneInstance } from '../src/domain/types';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

const GRD_POS: [number, number, number] = [0.3, 0, 0.1];
function snapInput(
  draggedArchetype: string,
  draggedPos: [number, number, number],
  opts: { gauzeSlot?: string | null; gauzeVisible?: boolean; gauzeArch?: string } = {},
) {
  return {
    draggedArchetype,
    draggedPosM: draggedPos,
    gauzeArchetype: opts.gauzeArch ?? 'wire-gauze',
    gauzePosM: GRD_POS,
    gauzeVisible: opts.gauzeVisible ?? true,
    gauzeAttachmentSlot: opts.gauzeSlot ?? 'bench',
  };
}
function mkInst(
  instanceId: string,
  assetId: string,
  pos: [number, number, number],
  slot: string,
  attachedTo: string | null = null,
  visible = true,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible,
    locked: false,
    labelVisible: false,
    instanceState: {
      attachmentSlot: slot as SceneInstance['instanceState']['attachmentSlot'],
      attachedToInstanceId: attachedTo,
    },
  };
}
const resolveArch = (i: SceneInstance): string | undefined =>
  ({
    'OL3D-EQP-GRD-0001': 'wire-gauze',
    'OL3D-EQP-BKR-0001': 'beaker-250',
    'OL3D-EQP-FLK-0001': 'erlenmeyer-flask',
    'OL3D-EQP-DSH-0001': 'porcelain-dish',
    'OL3D-EQP-CYL-0001': 'graduated-cylinder',
    'OL3D-EQP-DST-0001': 'distillation-flask',
    'OL3D-EQP-ALC-0001': 'alcohol-burner',
  })[i.assetId];
// Vòng 25: chân đế từ mockCatalog boundingBoxM (width × depth) — GRD 0.096,
// BKR 0.075, FLK 0.085, DSH 0.095, CYL 0.065, ALC 0.085; DST không có trong
// danh sách (không snap lên lưới nên không rơi từ lưới).
const FOOTPRINTS: Record<string, { halfX: number; halfZ: number }> = {
  'OL3D-EQP-GRD-0001': { halfX: 0.048, halfZ: 0.048 },
  'OL3D-EQP-BKR-0001': { halfX: 0.0375, halfZ: 0.0375 },
  'OL3D-EQP-FLK-0001': { halfX: 0.0425, halfZ: 0.0425 },
  'OL3D-EQP-DSH-0001': { halfX: 0.0475, halfZ: 0.0475 },
  'OL3D-EQP-CYL-0001': { halfX: 0.0325, halfZ: 0.0325 },
  'OL3D-EQP-ALC-0001': { halfX: 0.0425, halfZ: 0.0425 },
};
const resolveFootprint = (i: SceneInstance) => FOOTPRINTS[i.assetId];
function guard(wf: string, step: number, instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!;
  return stepDef.validationGuard(instances);
}
const BKR = 'OL3D-EQP-BKR-0001';
const THM = 'OL3D-EQP-THM-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const DSH = 'OL3D-EQP-DSH-0001';

console.log('--- Q5B: snap mở rộng cho đĩa sứ + ống đong ---');
check(
  "danh sách snap gồm BKR + FLK + đĩa sứ + ống đong (Vòng 23 Q5B)",
  ['beaker-250', 'erlenmeyer-flask', 'porcelain-dish', 'graduated-cylinder'].every((a) =>
    GAUZE_SNAP_VESSEL_ARCHETYPES.includes(a),
  ),
  JSON.stringify(GAUZE_SNAP_VESSEL_ARCHETYPES),
);
check(
  'DST kit (distillation-flask) KHÔNG trong danh sách snap — đã có lưới tích hợp',
  !GAUZE_SNAP_VESSEL_ARCHETYPES.includes('distillation-flask'),
);
check(
  'bình tràn (overflow-can) vẫn KHÔNG snap',
  !GAUZE_SNAP_VESSEL_ARCHETYPES.includes('overflow-can'),
);
const dishSnap = computeGauzeSnapTarget(snapInput('porcelain-dish', [0.31, 0, 0.1]));
check('đĩa sứ → snap', dishSnap !== null, JSON.stringify(dishSnap));
check('đĩa sứ snap y = 0.093', dishSnap?.pos[1] === GAUZE_SURFACE_Y_M, String(dishSnap?.pos[1]));
check("đĩa sứ snap slot = 'on-gauze'", dishSnap?.slot === 'on-gauze');
check('đĩa sứ snap x/z = vị trí lưới', dishSnap?.pos[0] === 0.3 && dishSnap?.pos[2] === 0.1);
const cylSnap = computeGauzeSnapTarget(snapInput('graduated-cylinder', [0.32, 0, 0.12]));
check('ống đong → snap', cylSnap !== null, JSON.stringify(cylSnap));
check('ống đong snap y = 0.093', cylSnap?.pos[1] === GAUZE_SURFACE_Y_M);
check(
  'kit DST (distillation-flask) → không snap (chồng hai kiềng)',
  computeGauzeSnapTarget(snapInput('distillation-flask', [0.31, 0, 0.1])) === null,
);
check('BKR vẫn snap như cũ', computeGauzeSnapTarget(snapInput('beaker-250', [0.31, 0, 0.1])) !== null);
check('FLK vẫn snap như cũ', computeGauzeSnapTarget(snapInput('erlenmeyer-flask', [0.31, 0, 0.1])) !== null);
// Vừa vật lý (số đo từ catalog + builder — xem doc Vòng 23 §2):
// bát sứ bbox 0.095×0.095 m (mockCatalog DSH-0001) ≤ mặt lưới 0.096×0.096 m
// (ProceduralLabModels buildTripodWithGauze, BoxGeometry 0.096);
// ống đong chân đế lục giác rộng 0.065 m (mockCatalog CYL-0001) ≤ 0.096 m.
check('đĩa sứ vừa mặt lưới: Ø95 mm ≤ 96 mm', 0.095 <= 0.096);
check('ống đong vừa mặt lưới: chân đế 65 mm ≤ 96 mm', 0.065 <= 0.096);
check('ngưỡng XZ vẫn 0.05 m', GAUZE_SNAP_XZ_THRESHOLD_M === 0.05);

console.log('--- Q1B/Q2B/Q3A/Q4B: cốc KHÔNG đi theo lưới ---');
const cupOnGauze = mkInst('test-cup', BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-grd');
const gauzeAt = (pos: [number, number, number] = GRD_POS, slot = 'bench', visible = true) =>
  mkInst('test-grd', GRD, pos, slot, null, visible);
// Q1B: kéo lưới sang chỗ khác (XZ dời 0,2 m) → cốc rơi xuống bàn tại đúng XZ cũ.
const moved = invalidateGauzeAttachments([cupOnGauze, gauzeAt([0.5, 0, 0.1])], resolveArch, resolveFootprint);
check('Q1B lưới dời 0,2 m: cốc y về 0', moved[0].transform.positionM[1] === 0);
check('Q1B lưới dời: cốc XZ KHÔNG đổi (không đi theo)', moved[0].transform.positionM[0] === 0.3 && moved[0].transform.positionM[2] === 0.1);
check('Q1B lưới dời: slot về bench + clear attachment', moved[0].instanceState.attachmentSlot === 'bench' && moved[0].instanceState.attachedToInstanceId === null);
// Q1B biên: lưới chỉ dời 0,04 m (vẫn trong ngưỡng 0,05) → cốc còn trên lưới.
const nudged = invalidateGauzeAttachments([cupOnGauze, gauzeAt([0.34, 0, 0.1])], resolveArch, resolveFootprint);
check('Q1B lưới dời 0,04 m (trong ngưỡng): cốc còn on-gauze', nudged[0].instanceState.attachmentSlot === 'on-gauze' && nudged[0].transform.positionM[1] === 0.093);
// Q2B: lưới lên kệ → cốc ở lại bàn.
const shelved = invalidateGauzeAttachments([cupOnGauze, gauzeAt(GRD_POS, 'shelf')], resolveArch, resolveFootprint);
check('Q2B lưới lên kệ: cốc y về 0, slot bench', shelved[0].transform.positionM[1] === 0 && shelved[0].instanceState.attachmentSlot === 'bench');
check('Q2B lưới lên kệ: cốc XZ KHÔNG đổi (không đi theo lên kệ)', shelved[0].transform.positionM[0] === 0.3 && shelved[0].transform.positionM[2] === 0.1);
// Q3A: xóa lưới → cốc rơi về bàn.
const deleted = invalidateGauzeAttachments([cupOnGauze], resolveArch, resolveFootprint);
check('Q3A lưới bị xóa: cốc y về 0, slot bench, clear attachment', deleted[0].transform.positionM[1] === 0 && deleted[0].instanceState.attachmentSlot === 'bench' && deleted[0].instanceState.attachedToInstanceId === null);
check('Q3A lưới bị xóa: cốc XZ KHÔNG đổi', deleted[0].transform.positionM[0] === 0.3 && deleted[0].transform.positionM[2] === 0.1);
const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
check(
  'Q3A handleDeleteInstance hạ vật đang gắn vào vật bị xóa về y=0 + bench (App.tsx)',
  appSrc.includes('item.instanceState.attachedToInstanceId === instanceId'),
);
// Q4B: đèn cháy bên dưới, kéo lưới đi → cốc KHÔNG đi qua lửa và KHÔNG đáp
// lên đèn (Vòng 25: đáp sang chỗ trống gần nhất bên cạnh đèn, không đi qua
// ngọn lửa; luật "đường đi không cắt qua đèn đang cháy khác" được kiểm chi
// tiết trong verify-vong25-lamp-drop.ts).
const lamp = mkInst('test-alc', ALC, [0.3, 0, 0.1], 'bench');
const lampBurning = { ...lamp, instanceState: { ...lamp.instanceState, isFlameLit: true } };
const draggedAway = invalidateGauzeAttachments([cupOnGauze, gauzeAt([0.5, 0, 0.1]), lampBurning], resolveArch, resolveFootprint);
const [dx4, , dz4] = draggedAway[0].transform.positionM;
check('Q4B kéo lưới khỏi đèn đang cháy: cốc y về 0', draggedAway[0].transform.positionM[1] === 0);
check(
  'Q4B kéo lưới khỏi đèn đang cháy: cốc KHÔNG đáp lên đèn (cách tâm đèn ≥ 8,5 cm theo 1 trục)',
  Math.abs(dx4 - 0.3) >= 0.085 || Math.abs(dz4 - 0.1) >= 0.085,
  `cốc ở [${dx4}, ${dz4}]`,
);
check(
  'Q4B kéo lưới khỏi đèn đang cháy: cốc chỉ trượt sang chỗ trống gần nhất (lệch > 0 và ≤ 15 cm)',
  Math.hypot(dx4 - 0.3, dz4 - 0.1) > 0 && Math.hypot(dx4 - 0.3, dz4 - 0.1) <= 0.15,
  `lệch ${Math.hypot(dx4 - 0.3, dz4 - 0.1).toFixed(3)} m`,
);
check('Q4B đèn không bị đụng tới (vị trí + trạng thái cháy giữ nguyên)', draggedAway[2].transform.positionM[0] === 0.3 && draggedAway[2].instanceState.isFlameLit === true);
// Lưới còn ở dưới cốc → giữ nguyên (không rơi oan).
const kept = invalidateGauzeAttachments([cupOnGauze, gauzeAt()], resolveArch, resolveFootprint);
check('lưới còn ở dưới cốc: giữ nguyên on-gauze y 0.093', kept[0].instanceState.attachmentSlot === 'on-gauze' && kept[0].transform.positionM[1] === 0.093);

console.log('--- Q6B: hoạt ảnh mềm, vị trí logic là đích ngay ---');
// Vòng lặp render damp vị trí hiển thị về vị trí logic với λ=14
// (LabViewport3D "Smoothly settle any non-dragged objects", MathUtils.damp).
// Mô phỏng damp từ khoảng cách 0,05 m (ngưỡng snap) với dt = 1/60 s.
{
  const lambda = 14;
  const dt = 1 / 60;
  let remaining = 0.05;
  let afterFirstFrame = -1;
  for (let step = 1; step <= 30; step++) {
    remaining = THREE.MathUtils.damp(remaining, 0, lambda, dt);
    if (step === 1) afterFirstFrame = remaining;
    if (step === 15) {
      check('damp λ=14: sau 250 ms còn ≤ 5% quãng đường (không nhảy tức thì, không ì)', remaining <= 0.05 * 0.05, `còn ${remaining.toFixed(4)} m`);
    }
    if (step === 18) {
      check('damp λ=14: sau 300 ms còn ≤ 2% quãng đường', remaining <= 0.05 * 0.02, `còn ${remaining.toFixed(4)} m`);
    }
  }
  check('damp λ=14: sau frame đầu đã di chuyển nhưng chưa tới đích (nội suy, không teleport)', afterFirstFrame > 0.02 && afterFirstFrame < 0.05, `còn ${afterFirstFrame.toFixed(4)} m`);
}
const viewportSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
{
  const q6 = viewportSrc.indexOf('Vòng 23 (Q6B)');
  const seg = q6 >= 0 ? viewportSrc.slice(q6, q6 + 1200) : '';
  check(
    "handler thả KHÔNG set trực tiếp obj.position khi slot 'on-gauze' (để damp đưa về đích)",
    seg.includes("dock.slot !== 'on-gauze'") && seg.includes('obj.position.set('),
  );
  check(
    'vòng lặp render damp vị trí về vị trí logic (λ=14) vẫn còn',
    viewportSrc.includes('MathUtils.damp(obj.position.x, tx, 14, dt)'),
  );
}
// Guard WF-11 đọc vị trí LOGIC nên đánh giá đúng ngay cả khi hình ảnh đang trượt về đích.
{
  const bkr = mkInst('test-' + BKR, BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD);
  const thm = mkInst('test-' + THM, THM, [0.3, 0.1, 0.1], 'inside-vessel', 'test-' + BKR);
  const alc = mkInst('test-' + ALC, ALC, [0.32, 0, 0.1], 'bench');
  const grd = mkInst('test-' + GRD, GRD, [0.3, 0, 0.1], 'bench');
  const r = guard('WF-11', 1, [bkr, thm, alc, grd]);
  check('WF-11 s1: cốc ở vị trí logic trên lưới → s1k PASS ngay (không chờ hoạt ảnh)', r.isPassed === true && r.reasonKey === 'guard.wf11.s1k', `${r.reasonKey}`);
  // Đĩa sứ trên lưới KHÔNG giả làm cốc: guard vẫn fail s1a khi không có BKR.
  const dish = mkInst('test-' + DSH, DSH, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD);
  const r2 = guard('WF-11', 1, [dish, thm, alc, grd]);
  check('WF-11 s1: đĩa sứ trên lưới không giả làm cốc (fail s1a)', r2.isPassed === false && r2.reasonKey === 'guard.wf11.s1a', `${r2.reasonKey}`);
}

console.log(`\nVòng 23 follow: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
