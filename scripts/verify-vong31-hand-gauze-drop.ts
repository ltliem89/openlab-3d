/**
 * Vòng 31 (A1) — Verdict lưới cho đường thả tay.
 * Vấn đề (thiết kế V31 §2, quyết định Hội đồng AI Phiên 01): startHandDrop
 * chưa hỏi verdict lưới — R10 coi GRD là vật cản nên cốc buông tay trượt
 * sang bên thay vì lên lưới; WF-11 s1 không làm được bằng tay (chỉ làm
 * được bằng chuột). Cách sửa (App.tsx startHandDrop + gauzeSnap.ts
 * resolveHandGauzeDrop): điểm đáp dự đoán = điểm buông + độ trôi quán
 * tính (cùng điểm gốc R10 dùng); tái dùng đúng luật snap Vòng 14/23
 * (computeGauzeSnapTarget — XZ < 0,05 m, lưới visible không trên kệ,
 * BKR/FLK + đĩa sứ/ống đong; DST kit KHÔNG snap); có verdict lưới thì
 * vòng rơi đáp tới mặt lưới 0,093 m (cùng mẫu redockDockY Vòng 30a) rồi
 * dock 'on-gauze' như chuột. Thứ tự đáp mới: verdict ống đong (Vòng 16)
 * > verdict gắn lại (Vòng 30a) > verdict lưới (Vòng 31) > R10 (Vòng 29)
 * > hành vi cũ. Không đổi guard, solver, GUM, trọng lực, luật Vòng 25/29.
 * Lưu ý về key fail khi thả lệch: cốc thả lệch ≥ 5 cm KHÔNG dock → R10
 * đáp xuống bàn y=0 → guard fail s1h (như chuột — chuột thả lệch cũng về
 * bench fallback y=0); s1i là key của guard cho cốc ĐÃ ở cao độ lưới
 * (y ∈ [0,085, 0,100]) nhưng lệch tâm ≥ 5 cm — kiểm ở §2 mức guard, không
 * phải kết quả thả.
 * Chạy: npx tsx scripts/verify-vong31-hand-gauze-drop.ts
 */
import * as fs from 'node:fs';
import {
  GAUZE_SNAP_VESSEL_ARCHETYPES,
  GAUZE_SNAP_XZ_THRESHOLD_M,
  GAUZE_SURFACE_Y_M,
  computeGauzeSnapTarget,
  findFreeBenchLanding,
  invalidateGauzeAttachments,
  resolveHandDropLanding,
  resolveHandGauzeDrop,
} from '../src/three-runtime/gauzeSnap';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { SceneInstance } from '../src/domain/types';
import { releaseDrift } from '../src/hand-tracking/handMath';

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

const EARTH_G = 9.80665;
const BKR = 'OL3D-EQP-BKR-0001';
const FLK = 'OL3D-EQP-FLK-0001';
const DSH = 'OL3D-EQP-DSH-0001';
const CYL = 'OL3D-EQP-CYL-0001';
const DST = 'OL3D-EQP-DST-0001';
const OVF = 'OL3D-EQP-OVF-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const THM = 'OL3D-EQP-THM-0001';
const GRD_POS: [number, number, number] = [0.3, 0, 0.1];

function mkInst(
  instanceId: string,
  assetId: string,
  pos: [number, number, number],
  slot: string,
  attachedTo: string | null = null,
  visible = true,
  extraState: Record<string, unknown> = {},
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
      ...extraState,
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
    'OL3D-EQP-OVF-0001': 'overflow-can',
    'OL3D-EQP-ALC-0001': 'alcohol-burner',
    'OL3D-EQP-THM-0001': 'thermometer',
  })[i.assetId];
// Chân đế từ mockCatalog boundingBoxM (width × depth) — cùng bảng Vòng 29 §0.
const FOOTPRINTS: Record<string, { halfX: number; halfZ: number }> = {
  'OL3D-EQP-GRD-0001': { halfX: 0.048, halfZ: 0.048 },
  'OL3D-EQP-BKR-0001': { halfX: 0.0375, halfZ: 0.0375 },
  'OL3D-EQP-FLK-0001': { halfX: 0.0425, halfZ: 0.0425 },
  'OL3D-EQP-DSH-0001': { halfX: 0.0475, halfZ: 0.0475 },
  'OL3D-EQP-CYL-0001': { halfX: 0.0325, halfZ: 0.0325 },
  'OL3D-EQP-ALC-0001': { halfX: 0.0425, halfZ: 0.0425 },
  'OL3D-EQP-THM-0001': { halfX: 0.0125, halfZ: 0.0125 },
};
const resolveFootprint = (i: SceneInstance) => FOOTPRINTS[i.assetId];
function guard(wf: string, step: number, instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!;
  return stepDef.validationGuard(instances);
}
/** Hai hình chữ nhật (tâm + nửa kích thước) có tách nhau với khe hở 5 mm không? */
function separated(
  ax: number,
  az: number,
  ahx: number,
  ahz: number,
  bx: number,
  bz: number,
  bhx: number,
  bhz: number,
): boolean {
  const eps = 1e-9;
  return (
    Math.abs(ax - bx) >= ahx + bhx + 0.005 - eps ||
    Math.abs(az - bz) >= ahz + bhz + 0.005 - eps
  );
}
const gauzeAt = (
  x = GRD_POS[0],
  z = GRD_POS[2],
  slot = 'bench',
  visible = true,
) => mkInst('test-' + GRD, GRD, [x, 0, z], slot, null, visible);
const fallingVessel = (assetId: string, x: number, z: number, y = 0.35) =>
  mkInst('test-' + assetId, assetId, [x, y, z], 'bench');
/** Gọi verdict lưới như startHandDrop gọi: điểm đáp dự đoán + instances hiện tại. */
const gauzeVerdict = (
  instances: SceneInstance[],
  fallingId: string,
  predictedXZ: readonly [number, number],
) => resolveHandGauzeDrop(instances, fallingId, predictedXZ, resolveArch);
/** Gọi R10 như startHandDrop gọi (khi không có verdict). */
const handLanding = (
  instances: SceneInstance[],
  fallingId: string,
  originXZ: readonly [number, number],
) => resolveHandDropLanding(instances, fallingId, originXZ, resolveArch, resolveFootprint);

console.log('--- §0: số liệu fixture khớp catalog + hằng số lưới không đổi ---');
{
  const cat = fs.readFileSync('src/data/catalogAssets.ts', 'utf8');
  const esc = (s: string) => s.replace(/\./g, '\\.');
  const hasBbox = (assetId: string, w: string, h: string, d: string) =>
    new RegExp(
      `${esc(assetId)}[\\s\\S]*?boundingBoxM: \\{ width: ${esc(w)}, height: ${esc(h)}, depth: ${esc(d)} \\}`,
    ).test(cat);
  check('BKR bbox 0.075×0.098×0.075 trong catalog', hasBbox(BKR, '0.075', '0.098', '0.075'));
  check('GRD bbox 0.096×0.093×0.096 trong catalog', hasBbox(GRD, '0.096', '0.093', '0.096'));
  check('DST-0001 tồn tại trong catalog, archetype distillation-flask', cat.includes("'OL3D-EQP-DST-0001'") && cat.includes("proceduralArchetype: 'distillation-flask'"));
  check('OVF-0001 tồn tại trong catalog, archetype overflow-can', cat.includes("'OL3D-EQP-OVF-0001'") && cat.includes("proceduralArchetype: 'overflow-can'"));
  check('mặt lưới GAUZE_SURFACE_Y_M = 0,093 m', GAUZE_SURFACE_Y_M === 0.093);
  check('ngưỡng snap XZ = 0,05 m', GAUZE_SNAP_XZ_THRESHOLD_M === 0.05);
  check(
    'danh sách archetype snap: BKR/FLK + đĩa sứ/ống đong, KHÔNG có DST/bình tràn',
    JSON.stringify([...GAUZE_SNAP_VESSEL_ARCHETYPES]) ===
      JSON.stringify(['beaker-250', 'erlenmeyer-flask', 'porcelain-dish', 'graduated-cylinder']),
  );
  check('gauzeSnap export resolveHandGauzeDrop (điểm nối mới Vòng 31)', fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf8').includes('export function resolveHandGauzeDrop'));
  check('không đổi luật snap Vòng 14/23: computeGauzeSnapTarget vẫn là hàm pure duy nhất', fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf8').includes('export function computeGauzeSnapTarget'));
}

console.log('--- §1: resolveHandGauzeDrop thuần — verdict lưới cho đường thả tay ---');
{
  const centre: [number, number] = [0.3, 0.1];
  // BKR đúng tâm lưới → snap về đúng tâm lưới, y = 0,093, đích là GRD.
  const atCentre = gauzeVerdict(
    [fallingVessel(BKR, 0.3, 0.1), gauzeAt()],
    'test-' + BKR,
    centre,
  );
  check('BKR đúng tâm lưới → verdict trúng', atCentre !== null, JSON.stringify(atCentre));
  check(
    'BKR đúng tâm lưới → pos = [0.3, 0.093, 0.1] (mặt lưới), đích là GRD',
    atCentre !== null &&
      JSON.stringify(atCentre.pos) === JSON.stringify([0.3, 0.093, 0.1]) &&
      atCentre.targetInstanceId === 'test-' + GRD,
    JSON.stringify(atCentre),
  );
  // Lệch 4 cm (< 5 cm) → vẫn snap về tâm lưới.
  const off4 = gauzeVerdict(
    [fallingVessel(BKR, 0.34, 0.1), gauzeAt()],
    'test-' + BKR,
    [0.34, 0.1],
  );
  check('BKR lệch 4 cm khỏi tâm lưới → vẫn snap về tâm lưới', off4 !== null && JSON.stringify(off4.pos) === JSON.stringify([0.3, 0.093, 0.1]), JSON.stringify(off4));
  // Lệch 6 cm (≥ 5 cm) → không snap.
  check(
    'BKR lệch 6 cm khỏi tâm lưới → không verdict (null)',
    gauzeVerdict([fallingVessel(BKR, 0.36, 0.1), gauzeAt()], 'test-' + BKR, [0.36, 0.1]) === null,
  );
  // Bình tam giác (FLK) lên lưới → dock (Vòng 14).
  const flk = gauzeVerdict([fallingVessel(FLK, 0.3, 0.1), gauzeAt()], 'test-' + FLK, centre);
  check('bình tam giác FLK đúng tâm lưới → snap', flk !== null && JSON.stringify(flk.pos) === JSON.stringify([0.3, 0.093, 0.1]), JSON.stringify(flk));
  // Đĩa sứ + ống đong lên lưới → dock (Vòng 23 Q5B).
  const dsh = gauzeVerdict([fallingVessel(DSH, 0.3, 0.1), gauzeAt()], 'test-' + DSH, centre);
  check('đĩa sứ đúng tâm lưới → snap (Vòng 23)', dsh !== null && JSON.stringify(dsh.pos) === JSON.stringify([0.3, 0.093, 0.1]), JSON.stringify(dsh));
  const cyl = gauzeVerdict([fallingVessel(CYL, 0.3, 0.1), gauzeAt()], 'test-' + CYL, centre);
  check('ống đong đúng tâm lưới → snap (Vòng 23)', cyl !== null && JSON.stringify(cyl.pos) === JSON.stringify([0.3, 0.093, 0.1]), JSON.stringify(cyl));
  // DST kit KHÔNG snap (đã có lưới tích hợp trong builder).
  check(
    'kit DST đúng tâm lưới → KHÔNG snap (đã có lưới tích hợp)',
    gauzeVerdict([fallingVessel(DST, 0.3, 0.1), gauzeAt()], 'test-' + DST, centre) === null,
  );
  // Bình tràn KHÔNG snap (Vòng 14).
  check(
    'bình tràn đúng tâm lưới → KHÔNG snap',
    gauzeVerdict([fallingVessel(OVF, 0.3, 0.1), gauzeAt()], 'test-' + OVF, centre) === null,
  );
  // Nhiệt kế (vật mẫu/con) KHÔNG snap — verdict lưới chỉ cho bình chứa.
  check(
    'nhiệt kế đúng tâm lưới → KHÔNG snap (không phải bình chứa)',
    gauzeVerdict([fallingVessel(THM, 0.3, 0.1), gauzeAt()], 'test-' + THM, centre) === null,
  );
  // Lưới trên kệ → không verdict (lưới không còn trên bàn).
  check(
    'lưới TRÊN KỆ → không verdict',
    gauzeVerdict([fallingVessel(BKR, 0.3, 0.1), gauzeAt(0.3, 0.1, 'shelf')], 'test-' + BKR, centre) === null,
  );
  // Lưới bị ẩn → không verdict.
  check(
    'lưới BỊ ẨN → không verdict',
    gauzeVerdict([fallingVessel(BKR, 0.3, 0.1), gauzeAt(0.3, 0.1, 'bench', false)], 'test-' + BKR, centre) === null,
  );
  // Không có lưới trong scene → không verdict.
  check(
    'không có lưới trong scene → không verdict',
    gauzeVerdict([fallingVessel(BKR, 0.3, 0.1)], 'test-' + BKR, centre) === null,
  );
  // Vật rơi không có trong danh sách → null (không đoán mò).
  check(
    'vật rơi không có trong instances → null',
    gauzeVerdict([gauzeAt()], 'test-' + BKR, centre) === null,
  );
  // Verdict dùng ĐIỂM ĐÁP DỰ ĐOÁN (điểm buông + độ trôi), không phải điểm
  // buông thô: buông ở [0.24, 0.1] (lệch 6 cm — thô thì không snap) nhưng
  // quán tính 0,2 m/s đẩy điểm đáp vào trong 5 cm → snap.
  const drift = releaseDrift(0.2, 0, 0.35, 0, EARTH_G);
  const predicted: [number, number] = [0.24 + drift.driftX, 0.1 + drift.driftZ];
  check(
    'độ trôi quán tính 0,2 m/s từ 0,35 m đẩy điểm đáp vào trong 5 cm',
    Math.hypot(predicted[0] - 0.3, predicted[1] - 0.1) < 0.05,
    `driftX=${drift.driftX.toFixed(4)} → predicted=[${predicted[0].toFixed(3)}, ${predicted[1]}]`,
  );
  check(
    'điểm buông thô [0.24, 0.1] thì KHÔNG snap (lệch 6 cm)',
    computeGauzeSnapTarget({
      draggedArchetype: 'beaker-250',
      draggedPosM: [0.24, 0, 0.1],
      gauzeArchetype: 'wire-gauze',
      gauzePosM: GRD_POS,
      gauzeVisible: true,
      gauzeAttachmentSlot: 'bench',
    }) === null,
  );
  const withDrift = gauzeVerdict(
    [fallingVessel(BKR, 0.24, 0.1), gauzeAt()],
    'test-' + BKR,
    predicted,
  );
  check(
    'điểm đáp dự đoán (buông + trôi) trong 5 cm → snap (verdict dùng điểm dự đoán)',
    withDrift !== null && JSON.stringify(withDrift.pos) === JSON.stringify([0.3, 0.093, 0.1]),
    JSON.stringify(withDrift),
  );
  // Hai lưới: verdict lấy lưới đầu tiên tìm thấy (cùng mẫu chuột — find).
  const two = gauzeVerdict(
    [
      fallingVessel(BKR, 0.3, 0.1),
      mkInst('test-' + GRD + '-a', GRD, [0.3, 0, 0.1], 'bench'),
      mkInst('test-' + GRD + '-b', GRD, [0.5, 0, 0.1], 'bench'),
    ],
    'test-' + BKR,
    centre,
  );
  check(
    'hai lưới: verdict lấy lưới đầu tiên (tâm [0.3, 0.1])',
    two !== null && two.targetInstanceId === 'test-' + GRD + '-a' && JSON.stringify(two.pos) === JSON.stringify([0.3, 0.093, 0.1]),
    JSON.stringify(two),
  );
}

console.log('--- §2: guard WF-11 s1 — trạng thái sau khi dock tay lên lưới ---');
{
  // Trạng thái sau khi thả tay có verdict lưới: cốc dock 'on-gauze' tại
  // đúng tâm lưới y=0,093, nhiệt kế cắm trong cốc, đèn dưới vòng 0,04 m.
  const docked = [
    mkInst('test-' + BKR, BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD),
    mkInst('test-' + THM, THM, [0.3, 0.035, 0.1], 'inside-vessel', 'test-' + BKR),
    mkInst('test-' + ALC, ALC, [0.34, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
    gauzeAt(),
  ];
  const rDocked = guard('WF-11', 1, docked);
  check('cốc dock tay lên lưới (y=0,093, đúng tâm) → s1 PASS s1k', rDocked.isPassed === true && rDocked.reasonKey === 'guard.wf11.s1k', `${rDocked.reasonKey}`);
  // Trước khi có verdict (Vòng 29): cùng setup nhưng cốc đáp xuống bàn
  // y=0 → fail s1h — đây đúng là lỗ hổng A1 đã sửa.
  const onBench = [
    mkInst('test-' + BKR, BKR, [0.3, 0, 0.1], 'bench'),
    mkInst('test-' + THM, THM, [0.3, 0.035, 0.1], 'inside-vessel', 'test-' + BKR),
    mkInst('test-' + ALC, ALC, [0.34, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
    gauzeAt(),
  ];
  const rBench = guard('WF-11', 1, onBench);
  check('cốc trên bàn y=0 (không lên lưới — hành vi cũ) → s1 FAIL s1h', rBench.isPassed === false && rBench.reasonKey === 'guard.wf11.s1h', `${rBench.reasonKey}`);
  // Thả lệch 6 cm: không verdict → R10 đáp xuống bàn (không chồng lưới);
  // guard trên vị trí đáp đó fail s1h — giống hệt chuột thả lệch.
  const offLanding = handLanding(
    [fallingVessel(BKR, 0.36, 0.1), gauzeAt()],
    'test-' + BKR,
    [0.36, 0.1],
  );
  check('thả lệch 6 cm: R10 tìm được chỗ đáp trên bàn (không chồng lưới)', offLanding !== null && separated(offLanding[0], offLanding[1], 0.0375, 0.0375, 0.3, 0.1, 0.048, 0.048), JSON.stringify(offLanding));
  if (offLanding) {
    const rOff = guard('WF-11', 1, [
      mkInst('test-' + BKR, BKR, [offLanding[0], 0, offLanding[1]], 'bench'),
      mkInst('test-' + THM, THM, [offLanding[0], 0.035, offLanding[1]], 'inside-vessel', 'test-' + BKR),
      mkInst('test-' + ALC, ALC, [0.34, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
      gauzeAt(),
    ]);
    check('cốc đáp lệch trên bàn → s1 FAIL s1h (chưa lên lưới, như chuột)', rOff.isPassed === false && rOff.reasonKey === 'guard.wf11.s1h', `${rOff.reasonKey}`);
  }
  // Mức guard: cốc ĐÃ ở cao độ lưới nhưng lệch tâm 6 cm → s1i (key lệch tâm).
  const rOffHeight = guard('WF-11', 1, [
    mkInst('test-' + BKR, BKR, [0.36, 0.093, 0.1], 'on-gauze', 'test-' + GRD),
    mkInst('test-' + THM, THM, [0.36, 0.035, 0.1], 'inside-vessel', 'test-' + BKR),
    mkInst('test-' + ALC, ALC, [0.34, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
    gauzeAt(),
  ]);
  check('cốc ở cao độ lưới nhưng lệch tâm 6 cm → s1 FAIL s1i (mức guard)', rOffHeight.isPassed === false && rOffHeight.reasonKey === 'guard.wf11.s1i', `${rOffHeight.reasonKey}`);
  // Cốc dock lên lưới rồi kéo lưới đi → vật rơi tìm chỗ trống (Vòng 23/25
  // hồi quy qua invalidateGauzeAttachments — trạng thái 'on-gauze' đã đúng
  // nên cơ chế follow cũ áp dụng như chuột).
  const afterDrag = invalidateGauzeAttachments(
    [
      mkInst('test-' + BKR, BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD),
      mkInst('test-' + GRD, GRD, [0.5, 0, 0.1], 'bench'),
      mkInst('test-' + ALC, ALC, [0.3, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
    ],
    resolveArch,
    resolveFootprint,
  );
  check(
    'kéo lưới đi: cốc rơi khỏi lưới, đáp xuống bàn (y=0, slot bench)',
    afterDrag[0].transform.positionM[1] === 0 && afterDrag[0].instanceState.attachmentSlot === 'bench',
    JSON.stringify(afterDrag[0].transform.positionM),
  );
  check(
    'kéo lưới đi: cốc KHÔNG đáp chồng lên đèn đang cháy',
    separated(afterDrag[0].transform.positionM[0], afterDrag[0].transform.positionM[2], 0.0375, 0.0375, 0.3, 0.1, 0.0425, 0.0425),
    JSON.stringify(afterDrag[0].transform.positionM),
  );
}

console.log('--- §3: thứ tự ưu tiên — verdict ống đong/gắn lại thắng lưới; lưới thắng R10 ---');
{
  // Thuần: vật mẫu (specimen) không thuộc archetype snap → verdict lưới
  // null — verdict ống đong (Vòng 16) không bao giờ bị lưới cướp.
  check(
    'vật mẫu (nhiệt kế) → verdict lưới null nên verdict ống đong không bị cướp',
    gauzeVerdict([fallingVessel(THM, 0.3, 0.1), gauzeAt()], 'test-' + THM, [0.3, 0.1]) === null,
  );
  // R10 vẫn chạy khi KHÔNG có verdict lưới: cốc thả lệch 6 cm → R10 trượt
  // sang chỗ trống (không chồng lưới) — lưới thắng R10 chỉ khi snap trúng.
  const noVerdictLanding = handLanding(
    [fallingVessel(BKR, 0.36, 0.1), gauzeAt()],
    'test-' + BKR,
    [0.36, 0.1],
  );
  check(
    'không verdict lưới → R10 vẫn chạy, tìm chỗ đáp trống (không phải null)',
    noVerdictLanding !== null,
    JSON.stringify(noVerdictLanding),
  );
  // Lưới TRÊN KỆ: không verdict, và R10 cũng không coi lưới trên kệ là vật
  // cản → đáp đúng điểm gốc (như Vòng 29: vật trên kệ không chặn).
  const shelfLanding = handLanding(
    [fallingVessel(BKR, 0.3, 0.1), gauzeAt(0.3, 0.1, 'shelf')],
    'test-' + BKR,
    [0.3, 0.1],
  );
  check(
    'lưới trên kệ: không verdict + R10 không coi kệ là vật cản → đáp đúng điểm gốc',
    JSON.stringify(shelfLanding) === JSON.stringify([0.3, 0.1]),
    JSON.stringify(shelfLanding),
  );
  // Khóa tĩnh: thứ tự trong startHandDrop — verdict ống đong → gắn lại →
  // lưới → R10. Đọc vùng startHandDrop trong App.tsx và kiểm tra thứ tự
  // xuất hiện của các điểm nối (không chạy React).
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  // Vòng 32: startHandDrop/dropStep đã thành queryDropVerdicts (App) +
  // createHandDropSession (handSession.ts). Thứ tự hỏi verdict vẫn giữ:
  // shell hỏi ống đong → gắn lại, reducer hỏi lưới → R10.
  const shellRegion = appSrc.slice(
    appSrc.indexOf('const queryDropVerdicts'),
    appSrc.indexOf('const queryPullRedockIfNeeded'),
  );
  const iCyl = shellRegion.indexOf("new CustomEvent('openlab:cylinder-drop-check'");
  const iRedock = shellRegion.indexOf('requestHandRedockVerdict(');
  const dropRegion = hsSrc.slice(hsSrc.indexOf('function createHandDropSession'));
  const iGauze = dropRegion.indexOf('resolveHandGauzeDrop(');
  const iR10 = dropRegion.indexOf('resolveHandDropLanding(');
  check(
    'thứ tự điểm nối trong startHandDrop: ống đong < gắn lại < lưới < R10',
    iCyl > 0 && iRedock > iCyl && iGauze > 0 && iR10 > iGauze,
    `ống đong=${iCyl}, gắn lại=${iRedock}, lưới=${iGauze}, R10=${iR10}`,
  );
  check(
    'R10 chỉ chạy khi KHÔNG có cả 3 verdict và không đáp kệ (V46): if (!handVerdict && !handRedock && !handGauze && !shelfLanding && !stagingLanding) (V60: đáp khay cũng không chạy R10)',
    hsSrc.includes('if (!handVerdict && !handRedock && !handGauze && !shelfLanding && !stagingLanding) {'),
  );
  check(
    'verdict lưới chỉ hỏi khi KHÔNG có 2 verdict đầu (2 verdict kia thắng)',
    hsSrc.includes('handGauze = resolveHandGauzeDrop(') &&
      hsSrc.indexOf('if (!handVerdict && !handRedock) {') > 0,
  );
  // Nhánh landed: ống đong → gắn lại → lưới (đúng thứ tự ưu tiên).
  const landedRegion = hsSrc.slice(hsSrc.indexOf('if (drop.handVerdict) {'));
  const lVerdict = landedRegion.indexOf('if (drop.handVerdict) {');
  const lRedock = landedRegion.indexOf('} else if (drop.handRedock) {');
  const lGauze = landedRegion.indexOf('} else if (drop.handGauze) {');
  check(
    'thứ tự nhánh landed: ống đong < gắn lại < lưới',
    lVerdict === 0 && lRedock > lVerdict && lGauze > lRedock,
    `ống đong=${lVerdict}, gắn lại=${lRedock}, lưới=${lGauze}`,
  );
  check(
    'nhánh landed lưới dock đúng slot on-gauze tại mặt lưới 0,093 m',
    landedRegion.includes('targetInstanceId: drop.handGauze.targetInstanceId,') &&
      landedRegion.includes("slot: 'on-gauze',") &&
      landedRegion.includes('[drop.handGauze.pos[0], GAUZE_SURFACE_Y_M, drop.handGauze.pos[2]]'),
  );
}

console.log('--- §4: hồi quy Vòng 25/29 — R10 vẫn coi GRD là vật cản khi không có verdict ---');
{
  // A. R10 (tay) và Vòng 25 (lưới) cho CÙNG chỗ đáp [0.39, 0.1] — chứng
  // minh R10 tái dùng đúng luật Vòng 25 (sao lại từ Vòng 29 §3A).
  const handSpot = handLanding(
    [fallingVessel(BKR, 0.3, 0.1), mkInst('test-' + ALC, ALC, [0.3, 0, 0.1], 'bench', null, true, { isFlameLit: true })],
    'test-' + BKR,
    [0.3, 0.1],
  );
  const gauzeResult = invalidateGauzeAttachments(
    [
      mkInst('test-' + BKR, BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD),
      mkInst('test-' + GRD, GRD, [0.5, 0, 0.1], 'bench'),
      mkInst('test-' + ALC, ALC, [0.3, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
    ],
    resolveArch,
    resolveFootprint,
  );
  const gauzeSpot: [number, number] = [
    gauzeResult[0].transform.positionM[0],
    gauzeResult[0].transform.positionM[2],
  ];
  check(
    'R10 (tay) và Vòng 25 (lưới) cho CÙNG chỗ đáp [0.39, 0.1]',
    JSON.stringify(handSpot) === JSON.stringify([0.39, 0.1]) && JSON.stringify(gauzeSpot) === JSON.stringify([0.39, 0.1]),
    `tay=${JSON.stringify(handSpot)}, lưới=${JSON.stringify(gauzeSpot)}`,
  );
  // B. R10 vẫn coi GRD là vật cản khi KHÔNG có verdict lưới: cốc thả đúng
  // tâm lưới nhưng là vật KHÔNG snap (nhiệt kế) → R10 trượt sang bên.
  const thmLanding = handLanding(
    [fallingVessel(THM, 0.3, 0.1), gauzeAt()],
    'test-' + THM,
    [0.3, 0.1],
  );
  check(
    'vật không snap (nhiệt kế) thả đúng tâm lưới → R10 trượt sang chỗ trống, không chồng lưới',
    thmLanding !== null && separated(thmLanding[0], thmLanding[1], 0.0125, 0.0125, 0.3, 0.1, 0.048, 0.048),
    JSON.stringify(thmLanding),
  );
  // C. findFreeBenchLanding không đổi (luật Vòng 25 nguyên vẹn).
  const direct = findFreeBenchLanding({
    originXZ: [0.3, 0.1],
    falling: { halfX: 0.0375, halfZ: 0.0375 },
    obstacles: [{ x: 0.3, z: 0.1, halfX: 0.0425, halfZ: 0.0425, burningLamp: true }],
  });
  check('findFreeBenchLanding trực tiếp: gốc bị đèn cháy chiếm → [0.39, 0.1]', JSON.stringify(direct) === JSON.stringify([0.39, 0.1]), JSON.stringify(direct));
}

console.log('--- §5: khóa tĩnh — App nối đúng verdict lưới, không đổi guard/luật cũ ---');
{
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const count = (s: string, sub: string) => s.split(sub).length - 1;
  check('handSession import resolveHandGauzeDrop từ gauzeSnap (Vòng 32: App không còn import)', hsSrc.includes('resolveHandGauzeDrop,'));
  check('handSession import GAUZE_SURFACE_Y_M từ gauzeSnap (Vòng 32: App không còn import)', hsSrc.includes('GAUZE_SURFACE_Y_M,'));
  check(
    'cao độ đáp = mặt kệ khi đáp kệ (V46), mặt lưới khi có verdict: const dockY = shelfLanding ? SHELF_Y_M : handGauze ? GAUZE_SURFACE_Y_M : redockDockY;',
    hsSrc.includes('const dockY = shelfLanding ? SHELF_Y_M : handGauze ? GAUZE_SURFACE_Y_M : redockDockY;'),
  );
  check(
    'vòng rơi tích phân tới cao độ dock chung (dockY), không riêng redockDockY (V52: substep — y/vy theo vòng lặp, subDt ≤ 0,05 s)',
    hsSrc.includes('stepDrop(y - drop.dockY, vy, subDt, ctx.gravityMps2)') && hsSrc.includes('y = res.y + drop.dockY;'),
  );
  check(
    'tâm rơi có verdict lưới: handGauze?.pos[0] / pos[2] trong dockCentre',
    hsSrc.includes('drop.handGauze?.pos[0] ??') && hsSrc.includes('drop.handGauze?.pos[2] ??'),
  );
  check(
    'comment thứ tự ưu tiên đã sửa đủ 5 tầng (ống đong > gắn lại > lưới > R10 > cũ)',
    hsSrc.includes('thứ tự ưu tiên 5 tầng (ống đong > gắn lại'),
  );
  check(
    'không có lời gọi snap lưới trực tiếp trong App (chỉ tái dùng computeGauzeSnapTarget qua helper thuần)',
    count(appSrc, 'computeGauzeSnapTarget(') === 0,
    `${count(appSrc, 'computeGauzeSnapTarget(')} lần (1 lần trong comment là tên hàm, không phải lời gọi)`,
  );
  check(
    'không đổi luật Vòng 25/29: resolveHandDropLanding vẫn gọi đúng 1 lần trong createHandDropSession (Vòng 32)',
    count(hsSrc, 'resolveHandDropLanding(') === 1,
    `${count(hsSrc, 'resolveHandDropLanding(')} lần`,
  );
  // Vòng 62 (D-4): s1d/s1g/s1h/s1i/s1j dời vào predicate dùng chung
  // wf11HeatingStack.ts (guard bước 1 gọi lại — key + câu chữ không đổi);
  // s1k/s1a còn inline trong ExperimentWorkflows.ts. Kiểm tra ý định gốc
  // ("guard WF-11 không đổi") trên cả 2 file theo vị trí mới.
  check(
    'guard WF-11 không đổi: key s1k/s1a trong ExperimentWorkflows, s1d/s1g/s1h/s1i/s1j trong wf11HeatingStack (V62 D-4)',
    ['guard.wf11.s1k', 'guard.wf11.s1a'].every((k) =>
      fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf8').includes(k),
    ) &&
      ['guard.wf11.s1d', 'guard.wf11.s1g', 'guard.wf11.s1h', 'guard.wf11.s1i', 'guard.wf11.s1j'].every((k) =>
        fs.readFileSync('src/experiments/wf11HeatingStack.ts', 'utf8').includes(k),
      ),
  );
}

console.log(`\nVòng 31 hand-gauze-drop: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
