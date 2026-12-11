/**
 * Vòng 25 — Cốc rơi khỏi lưới KHÔNG đáp chồng lên đèn cồn/vật khác.
 * Vấn đề (ghi từ Vòng 23): reconcile hạ cốc thẳng đứng tại XZ cũ khi lưới
 * dời/cất/xóa; trong setup WF-11 điển hình đèn cồn ở đúng dưới tâm lưới nên
 * cốc đáp CHỒNG LÊN đèn. Cách sửa (gauzeSnap.ts): khi hạ vật khỏi lưới,
 * tìm chỗ đáp trống gần nhất trên bàn (findFreeBenchLanding — vòng tròn
 * bước 1 cm, tối đa 30 cm, kẹp trong bàn, không chồng lên bất kỳ vật nào,
 * đường đi không cắt qua ngọn lửa đang cháy khác); không tìm được trong
 * 30 cm thì giữ hành vi cũ (rơi thẳng đứng). Vật con gắn trong/vào vật rơi
 * (nhiệt kế 'inside-vessel') dời cùng delta XZ. Guard WF-11 s1 vẫn fail
 * đúng sau khi rơi (s1h khi lưới chỉ dời đi, s1g khi lưới mất/khỏi bàn).
 * Chạy: npx tsx scripts/verify-vong25-lamp-drop.ts
 */
import * as fs from 'node:fs';
import {
  GAUZE_DROP_CLEARANCE_M,
  GAUZE_DROP_MAX_RADIUS_M,
  GAUZE_DROP_SEARCH_STEP_M,
  findFreeBenchLanding,
  invalidateGauzeAttachments,
} from '../src/three-runtime/gauzeSnap';
import type { BenchObstacleM } from '../src/three-runtime/gauzeSnap';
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

const BKR = 'OL3D-EQP-BKR-0001';
const FLK = 'OL3D-EQP-FLK-0001';
const DSH = 'OL3D-EQP-DSH-0001';
const CYL = 'OL3D-EQP-CYL-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const THM = 'OL3D-EQP-THM-0001';
const BAL = 'OL3D-EQP-BAL-0001';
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
    'OL3D-EQP-ALC-0001': 'alcohol-burner',
    'OL3D-EQP-THM-0001': 'thermometer',
    'OL3D-EQP-BAL-0001': 'electronic-balance',
  })[i.assetId];
// Chân đế từ mockCatalog boundingBoxM (width × depth) — xem §0 kiểm đối chiếu.
const FOOTPRINTS: Record<string, { halfX: number; halfZ: number }> = {
  'OL3D-EQP-GRD-0001': { halfX: 0.048, halfZ: 0.048 },
  'OL3D-EQP-BKR-0001': { halfX: 0.0375, halfZ: 0.0375 },
  'OL3D-EQP-FLK-0001': { halfX: 0.0425, halfZ: 0.0425 },
  'OL3D-EQP-DSH-0001': { halfX: 0.0475, halfZ: 0.0475 },
  'OL3D-EQP-CYL-0001': { halfX: 0.0325, halfZ: 0.0325 },
  'OL3D-EQP-ALC-0001': { halfX: 0.0425, halfZ: 0.0425 },
  'OL3D-EQP-THM-0001': { halfX: 0.0125, halfZ: 0.0125 },
  'OL3D-EQP-BAL-0001': { halfX: 0.1, halfZ: 0.12 },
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
    Math.abs(ax - bx) >= ahx + bhx + GAUZE_DROP_CLEARANCE_M - eps ||
    Math.abs(az - bz) >= ahz + bhz + GAUZE_DROP_CLEARANCE_M - eps
  );
}
const cupPos = (r: SceneInstance[]) => r[0].transform.positionM;

console.log('--- §0: số chân đế trong fixture khớp mockCatalog boundingBoxM ---');
{
  const cat = fs.readFileSync('src/data/catalogAssets.ts', 'utf8');
  const esc = (s: string) => s.replace(/\./g, '\\.');
  const hasBbox = (assetId: string, w: string, h: string, d: string) =>
    new RegExp(
      `${esc(assetId)}[\\s\\S]*?boundingBoxM: \\{ width: ${esc(w)}, height: ${esc(h)}, depth: ${esc(d)} \\}`,
    ).test(cat);
  check('BKR bbox 0.075×0.098×0.075 trong catalog', hasBbox(BKR, '0.075', '0.098', '0.075'));
  check('ALC bbox 0.085×0.120×0.085 trong catalog', hasBbox(ALC, '0.085', '0.120', '0.085'));
  check('FLK bbox 0.085×0.140×0.085 trong catalog', hasBbox(FLK, '0.085', '0.140', '0.085'));
  check('GRD bbox 0.096×0.093×0.096 trong catalog', hasBbox(GRD, '0.096', '0.093', '0.096'));
  check('DSH bbox 0.095×0.052×0.095 trong catalog', hasBbox(DSH, '0.095', '0.052', '0.095'));
  check('CYL bbox 0.065×0.255×0.065 trong catalog', hasBbox(CYL, '0.065', '0.255', '0.065'));
  check('THM bbox 0.025×0.220×0.025 trong catalog', hasBbox(THM, '0.025', '0.220', '0.025'));
  check('hằng số tìm kiếm: bước 1 cm, tối đa 30 cm, khe hở 5 mm', GAUZE_DROP_SEARCH_STEP_M === 0.01 && GAUZE_DROP_MAX_RADIUS_M === 0.3 && GAUZE_DROP_CLEARANCE_M === 0.005);
}

console.log('--- §1: findFreeBenchLanding (pure) ---');
{
  const cupHalf = { halfX: 0.0375, halfZ: 0.0375 };
  const lampHalf = { halfX: 0.0425, halfZ: 0.0425 };
  // Điểm gốc trống → trả đúng điểm gốc (không đổi hành vi cũ).
  check(
    'điểm gốc trống → trả đúng điểm gốc',
    JSON.stringify(findFreeBenchLanding({ originXZ: [0.3, 0.1], falling: cupHalf, obstacles: [] })) === JSON.stringify([0.3, 0.1]),
  );
  // Gốc bị đèn (đang cháy) chiếm → trượt sang chỗ trống gần nhất.
  const near = findFreeBenchLanding({
    originXZ: [0.3, 0.1],
    falling: cupHalf,
    obstacles: [{ x: 0.3, z: 0.1, ...lampHalf, burningLamp: true }],
  });
  check('gốc bị đèn chiếm → tìm được chỗ đáp', near !== null, JSON.stringify(near));
  if (near) {
    check(
      'chỗ đáp KHÔNG chồng lên đèn (cách tâm đèn ≥ 8,5 cm theo 1 trục)',
      Math.abs(near[0] - 0.3) >= 0.085 || Math.abs(near[1] - 0.1) >= 0.085,
      JSON.stringify(near),
    );
    check(
      'chỗ đáp là gần nhất (lệch > 0 và ≤ 10 cm)',
      Math.hypot(near[0] - 0.3, near[1] - 0.1) > 0 && Math.hypot(near[0] - 0.3, near[1] - 0.1) <= 0.1,
      `lệch ${Math.hypot(near[0] - 0.3, near[1] - 0.1).toFixed(3)} m`,
    );
  }
  // Đèn không cháy vẫn là vật cản khi đáp (luật đáp không phụ thuộc lửa).
  const nearUnlit = findFreeBenchLanding({
    originXZ: [0.3, 0.1],
    falling: cupHalf,
    obstacles: [{ x: 0.3, z: 0.1, ...lampHalf }],
  });
  check(
    'đèn TẮT ở điểm gốc → vẫn trượt sang chỗ trống (không đáp lên đèn)',
    nearUnlit !== null && (Math.abs(nearUnlit[0] - 0.3) >= 0.085 || Math.abs(nearUnlit[1] - 0.1) >= 0.085),
    JSON.stringify(nearUnlit),
  );
  // Luật đường đi: tường bao quanh, chỉ chừa hành lang đông; đèn thứ hai
  // đang cháy chắn ngang hành lang → mọi chỗ đáp trống đều phải đi qua lửa
  // → null. Cùng setup nhưng đèn thứ hai TẮT → đáp được ở [0.29, 0].
  const wallObstacles = (): BenchObstacleM[] => {
    const obs: BenchObstacleM[] = [];
    for (const ringR of [0.1, 0.2, 0.3]) {
      for (let deg = 0; deg < 360; deg += 15) {
        if (deg === 0 || deg === 15 || deg === 345) continue; // chừa hành lang đông
        const a = (deg * Math.PI) / 180;
        obs.push({ x: ringR * Math.cos(a), z: ringR * Math.sin(a), halfX: 0.05, halfZ: 0.05 });
      }
    }
    return obs;
  };
  const corridor = (burning2: boolean) =>
    findFreeBenchLanding({
      originXZ: [0, 0],
      falling: cupHalf,
      obstacles: [
        { x: 0, z: 0, ...lampHalf, burningLamp: true }, // đèn ngay dưới điểm rơi
        { x: 0.2, z: 0, ...lampHalf, burningLamp: burning2 }, // đèn thứ hai giữa hành lang
        ...wallObstacles(),
      ],
    });
  check(
    'đường đi cắt qua đèn thứ hai ĐANG CHÁY → không có chỗ đáp (null, fallback rơi thẳng)',
    corridor(true) === null,
    JSON.stringify(corridor(true)),
  );
  check(
    'cùng setup, đèn thứ hai TẮT → đáp được ở hành lang đông [0.29, 0]',
    JSON.stringify(corridor(false)) === JSON.stringify([0.29, 0]),
    JSON.stringify(corridor(false)),
  );
  // Tìm kiếm có giới hạn: gốc bị chiếm + bán kính tìm 5 mm → null.
  check(
    'không tìm được trong bán kính giới hạn → null (không lặp vô hạn)',
    findFreeBenchLanding({
      originXZ: [0.3, 0.1],
      falling: cupHalf,
      obstacles: [{ x: 0.3, z: 0.1, ...lampHalf }],
      maxRadiusM: 0.005,
    }) === null,
  );
}

console.log('--- §2: invalidateGauzeAttachments — cốc không đáp lên đèn ---');
const cupOnGauze = mkInst('test-' + BKR, BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD);
const gauzeAt = (pos: [number, number, number] = GRD_POS, slot = 'bench', visible = true) =>
  mkInst('test-' + GRD, GRD, pos, slot, null, visible);
const lampAt = (burning: boolean) =>
  mkInst('test-' + ALC, ALC, [0.3, 0, 0.1], 'bench', null, true, burning ? { isFlameLit: true } : {});
const thmInCup = mkInst('test-' + THM, THM, [0.3, 0.035, 0.1], 'inside-vessel', 'test-' + BKR);
{
  // A. Kéo lưới đi, đèn đang cháy dưới tâm lưới.
  const r = invalidateGauzeAttachments(
    [cupOnGauze, gauzeAt([0.5, 0, 0.1]), lampAt(true), thmInCup],
    resolveArch,
    resolveFootprint,
  );
  const [cx, cy, cz] = cupPos(r);
  check('A kéo lưới + đèn cháy: cốc y về 0, slot bench, clear attachment', cy === 0 && r[0].instanceState.attachmentSlot === 'bench' && r[0].instanceState.attachedToInstanceId === null);
  check('A kéo lưới + đèn cháy: cốc KHÔNG chồng lên đèn', separated(cx, cz, 0.0375, 0.0375, 0.3, 0.1, 0.0425, 0.0425), `cốc ở [${cx}, ${cz}]`);
  check('A kéo lưới + đèn cháy: cốc chỉ trượt ≤ 15 cm', Math.hypot(cx - 0.3, cz - 0.1) > 0 && Math.hypot(cx - 0.3, cz - 0.1) <= 0.15, `lệch ${Math.hypot(cx - 0.3, cz - 0.1).toFixed(3)} m`);
  check('A kéo lưới + đèn cháy: đèn không bị đụng tới', r[2].transform.positionM[0] === 0.3 && r[2].instanceState.isFlameLit === true);
  check('A kéo lưới + đèn cháy: nhiệt kế trong cốc dời cùng delta XZ', r[3].transform.positionM[0] === cx && r[3].transform.positionM[2] === cz && r[3].instanceState.attachedToInstanceId === 'test-' + BKR, JSON.stringify(r[3].transform.positionM));
  check('A kéo lưới + đèn cháy: lưới đã dời không bị đụng tới', r[1].transform.positionM[0] === 0.5);
}
{
  // B. Xóa lưới (lưới không còn trong danh sách).
  const r = invalidateGauzeAttachments(
    [cupOnGauze, lampAt(true), thmInCup],
    resolveArch,
    resolveFootprint,
  );
  const [cx, cy, cz] = cupPos(r);
  check('B xóa lưới: cốc y về 0, slot bench, clear attachment', cy === 0 && r[0].instanceState.attachmentSlot === 'bench' && r[0].instanceState.attachedToInstanceId === null);
  check('B xóa lưới: cốc KHÔNG chồng lên đèn', separated(cx, cz, 0.0375, 0.0375, 0.3, 0.1, 0.0425, 0.0425), `cốc ở [${cx}, ${cz}]`);
  check('B xóa lưới: cốc chỉ trượt ≤ 15 cm', Math.hypot(cx - 0.3, cz - 0.1) > 0 && Math.hypot(cx - 0.3, cz - 0.1) <= 0.15);
  check('B xóa lưới: nhiệt kế trong cốc dời cùng delta XZ', r[2].transform.positionM[0] === cx && r[2].transform.positionM[2] === cz);
}
{
  // C. Lưới lên kệ.
  const r = invalidateGauzeAttachments(
    [cupOnGauze, gauzeAt(GRD_POS, 'shelf'), lampAt(true)],
    resolveArch,
    resolveFootprint,
  );
  const [cx, cy, cz] = cupPos(r);
  check('C lưới lên kệ: cốc y về 0, slot bench', cy === 0 && r[0].instanceState.attachmentSlot === 'bench');
  check('C lưới lên kệ: cốc KHÔNG chồng lên đèn', separated(cx, cz, 0.0375, 0.0375, 0.3, 0.1, 0.0425, 0.0425), `cốc ở [${cx}, ${cz}]`);
  check('C lưới lên kệ: cốc chỉ trượt ≤ 15 cm', Math.hypot(cx - 0.3, cz - 0.1) > 0 && Math.hypot(cx - 0.3, cz - 0.1) <= 0.15);
}
{
  // D. Đèn tắt dưới tâm lưới → vẫn không đáp lên đèn.
  const r = invalidateGauzeAttachments(
    [cupOnGauze, gauzeAt([0.5, 0, 0.1]), lampAt(false)],
    resolveArch,
    resolveFootprint,
  );
  const [cx, cy, cz] = cupPos(r);
  check('D đèn tắt: cốc y về 0, slot bench', cy === 0 && r[0].instanceState.attachmentSlot === 'bench');
  check('D đèn tắt: cốc KHÔNG chồng lên đèn', separated(cx, cz, 0.0375, 0.0375, 0.3, 0.1, 0.0425, 0.0425), `cốc ở [${cx}, ${cz}]`);
}
{
  // E. Điểm rơi trống → rơi thẳng đứng tại XZ cũ (hành vi Vòng 14/23 giữ nguyên).
  const r = invalidateGauzeAttachments(
    [cupOnGauze, gauzeAt([0.5, 0, 0.1]), thmInCup],
    resolveArch,
    resolveFootprint,
  );
  const [cx, cy, cz] = cupPos(r);
  check('E điểm rơi trống: cốc XZ KHÔNG đổi (rơi thẳng đứng)', cx === 0.3 && cz === 0.1, `[${cx}, ${cz}]`);
  check('E điểm rơi trống: cốc y về 0', cy === 0);
  check('E điểm rơi trống: nhiệt kế ở đúng XZ cũ (không dời oan)', r[2].transform.positionM[0] === 0.3 && r[2].transform.positionM[2] === 0.1);
}
{
  // F. Vật cản không phải đèn (cốc thứ hai ở điểm rơi) → cũng trượt sang chỗ trống.
  const otherCup = mkInst('test-' + BKR + '-2', BKR, [0.3, 0, 0.1], 'bench');
  const r = invalidateGauzeAttachments(
    [cupOnGauze, gauzeAt([0.5, 0, 0.1]), otherCup],
    resolveArch,
    resolveFootprint,
  );
  const [cx, cy, cz] = cupPos(r);
  check('F cốc khác ở điểm rơi: cốc KHÔNG chồng lên cốc kia', separated(cx, cz, 0.0375, 0.0375, 0.3, 0.1, 0.0375, 0.0375), `cốc ở [${cx}, ${cz}]`);
  check('F cốc khác ở điểm rơi: cốc chỉ trượt ≤ 15 cm', Math.hypot(cx - 0.3, cz - 0.1) > 0 && Math.hypot(cx - 0.3, cz - 0.1) <= 0.15);
  check('F cốc khác ở điểm rơi: cốc kia không bị đụng tới', r[2].transform.positionM[0] === 0.3 && r[2].transform.positionM[1] === 0);
}
{
  // G. Hai vật trên cùng một lưới cùng rơi → không đáp chồng lên nhau/đèn.
  const dishOnGauze = mkInst('test-' + DSH, DSH, [0.32, 0.093, 0.1], 'on-gauze', 'test-' + GRD);
  const r = invalidateGauzeAttachments(
    [cupOnGauze, dishOnGauze, gauzeAt([0.5, 0, 0.1]), lampAt(true)],
    resolveArch,
    resolveFootprint,
  );
  const [cx, cy, cz] = cupPos(r);
  const [dx2, dy2, dz2] = r[1].transform.positionM;
  check('G hai vật cùng rơi: cốc y về 0, slot bench', cy === 0 && r[0].instanceState.attachmentSlot === 'bench');
  check('G hai vật cùng rơi: đĩa y về 0, slot bench', dy2 === 0 && r[1].instanceState.attachmentSlot === 'bench');
  check('G hai vật cùng rơi: cốc KHÔNG chồng lên đèn', separated(cx, cz, 0.0375, 0.0375, 0.3, 0.1, 0.0425, 0.0425), `cốc ở [${cx}, ${cz}]`);
  check('G hai vật cùng rơi: đĩa KHÔNG chồng lên đèn', separated(dx2, dz2, 0.0475, 0.0475, 0.3, 0.1, 0.0425, 0.0425), `đĩa ở [${dx2}, ${dz2}]`);
  check('G hai vật cùng rơi: cốc và đĩa KHÔNG chồng lên nhau', separated(cx, cz, 0.0375, 0.0375, dx2, dz2, 0.0475, 0.0475), `cốc [${cx}, ${cz}] đĩa [${dx2}, ${dz2}]`);
}
{
  // H. Điểm rơi gần mép bàn → chỗ đáp vẫn trong bàn (không thò ra ngoài).
  const edgeCup = mkInst('test-' + BKR, BKR, [1.1, 0.093, 0.1], 'on-gauze', 'test-' + GRD);
  const edgeLamp = mkInst('test-' + ALC, ALC, [1.1, 0, 0.1], 'bench', null, true, { isFlameLit: true });
  const edgeGauzeMoved = mkInst('test-' + GRD, GRD, [0.5, 0, 0.1], 'bench');
  const r2 = invalidateGauzeAttachments([edgeCup, edgeGauzeMoved, edgeLamp], resolveArch, resolveFootprint);
  const [ex, ey, ez] = cupPos(r2);
  check('H mép bàn: cốc y về 0, slot bench', ey === 0 && r2[0].instanceState.attachmentSlot === 'bench');
  check('H mép bàn: tâm cốc trong giới hạn bàn (|x| ≤ 1,15 − 0,0375)', Math.abs(ex) <= 1.15 - 0.0375 + 1e-9, `x = ${ex}`);
  check('H mép bàn: cốc KHÔNG chồng lên đèn', separated(ex, ez, 0.0375, 0.0375, 1.1, 0.1, 0.0425, 0.0425), `cốc ở [${ex}, ${ez}]`);
}
{
  // I. Lưới còn ở dưới cốc → giữ nguyên (không rơi oan).
  const r = invalidateGauzeAttachments(
    [cupOnGauze, gauzeAt(), lampAt(true)],
    resolveArch,
    resolveFootprint,
  );
  check('I lưới còn ở dưới cốc: giữ nguyên on-gauze y 0.093', r[0].instanceState.attachmentSlot === 'on-gauze' && r[0].transform.positionM[1] === 0.093);
}
{
  // K. Không có resolver → giữ hành vi cũ (rơi thẳng đứng, không đoán mò kích thước).
  const r = invalidateGauzeAttachments([cupOnGauze, gauzeAt([0.5, 0, 0.1]), lampAt(true)], resolveArch);
  check('K không resolver: cốc XZ KHÔNG đổi (fallback hành vi cũ)', r[0].transform.positionM[0] === 0.3 && r[0].transform.positionM[2] === 0.1);
  check('K không resolver: cốc y về 0', r[0].transform.positionM[1] === 0);
}

console.log('--- §3: guard WF-11 s1 sau khi rơi vẫn fail đúng ---');
{
  // Setup WF-11 chuẩn: cốc trên lưới, nhiệt kế trong cốc, đèn dưới vòng kiềng.
  const setup = () => [
    mkInst('test-' + BKR, BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD),
    mkInst('test-' + THM, THM, [0.3, 0.035, 0.1], 'inside-vessel', 'test-' + BKR),
    mkInst('test-' + ALC, ALC, [0.3, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
    mkInst('test-' + GRD, GRD, [0.3, 0, 0.1], 'bench'),
  ];
  const before = guard('WF-11', 1, setup());
  check('sanity: setup chuẩn trước khi rơi → s1k PASS', before.isPassed === true && before.reasonKey === 'guard.wf11.s1k', `${before.reasonKey}`);
  // Kéo lưới đi → cốc rơi về bàn (y=0), lưới vẫn ở trên bàn → fail s1h (chưa lên lưới).
  const dragged = invalidateGauzeAttachments(
    [setup()[0], setup()[1], setup()[2], mkInst('test-' + GRD, GRD, [0.5, 0, 0.1], 'bench')],
    resolveArch,
    resolveFootprint,
  );
  const gDrag = guard('WF-11', 1, dragged);
  check('kéo lưới đi: s1 vẫn FAIL (không pass) — fail s1h (cốc chưa lên lưới)', gDrag.isPassed === false && gDrag.reasonKey === 'guard.wf11.s1h', `${gDrag.reasonKey}`);
  // Xóa lưới → fail s1g (chưa có kiềng + lưới).
  const deleted = invalidateGauzeAttachments([setup()[0], setup()[1], setup()[2]], resolveArch, resolveFootprint);
  const gDel = guard('WF-11', 1, deleted);
  check('xóa lưới: s1 vẫn FAIL — fail s1g (chưa có kiềng + lưới)', gDel.isPassed === false && gDel.reasonKey === 'guard.wf11.s1g', `${gDel.reasonKey}`);
  // Lưới lên kệ → fail s1g.
  const shelved = invalidateGauzeAttachments(
    [setup()[0], setup()[1], setup()[2], mkInst('test-' + GRD, GRD, [0.3, 0, 0.1], 'shelf')],
    resolveArch,
    resolveFootprint,
  );
  const gShelf = guard('WF-11', 1, shelved);
  check('lưới lên kệ: s1 vẫn FAIL — fail s1g', gShelf.isPassed === false && gShelf.reasonKey === 'guard.wf11.s1g', `${gShelf.reasonKey}`);
}

console.log('--- §4: khóa tĩnh — App nối đúng đường mới ---');
{
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  check(
    'App reconcile truyền resolveFootprint (boundingBoxM + rotatedHalfExtentM) vào invalidateGauzeAttachments',
    appSrc.includes('rotatedHalfExtentM(') &&
      appSrc.includes('geometry.boundingBoxM') &&
      appSrc.includes('invalidateGauzeAttachments('),
  );
  check(
    "handleDeleteInstance hoãn hạ vật 'on-gauze' để reconcile tìm chỗ đáp trống",
    appSrc.includes("item.instanceState.attachmentSlot === 'on-gauze'"),
  );
  const snapSrc = fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf8');
  check('gauzeSnap export findFreeBenchLanding', snapSrc.includes('export function findFreeBenchLanding'));
  check('danh sách snap on-gauze KHÔNG đổi (BKR + FLK + đĩa + ống đong)', snapSrc.includes("'beaker-250'") && snapSrc.includes("'graduated-cylinder'"));
}

console.log(`\nVòng 25 lamp-drop: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
