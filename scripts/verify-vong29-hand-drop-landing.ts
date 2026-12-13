/**
 * Vòng 29 (R10) — Đường thả vật bằng tay nối với findFreeBenchLanding.
 * Vấn đề (lộ trình Iron Man §7 R10, thiết kế GĐ5 D8): vật buông tay rơi
 * thẳng đứng tại điểm trôi quán tính — nếu dưới đó đã có vật khác (kể cả
 * đèn cồn đang cháy/tắt) thì đáp CHỒNG lên vật kia. Cách sửa (App.tsx
 * startHandDrop + gauzeSnap.ts resolveHandDropLanding): điểm đáp dự đoán
 * = điểm buông + độ trôi quán tính (tái dùng releaseDrift); tìm chỗ đáp
 * trống gần nhất bằng đúng luật Vòng 25 (findFreeBenchLanding — vòng tròn
 * 8 hướng, bước 1 cm, tối đa 30 cm, kẹp trong bàn, không chồng lên bất kỳ
 * vật nào, đường đi không cắt qua ngọn lửa đang cháy khác; đèn ngay dưới
 * điểm rơi được miễn); vòng lặp rơi lái dần về chỗ đáp theo thời gian rơi
 * còn lại (fallTimeToGroundS), lúc chạm đất đúng tại chỗ đáp.
 * Thứ tự ưu tiên lúc đáp: verdict dock ống đong (Vòng 16) > R10 free
 * landing > hành vi cũ. Điểm gốc còn trống → rơi thẳng đứng như cũ.
 * Không tìm được trong 30 cm / không có resolver → hành vi cũ, không lặp
 * vô hạn. Vật con inside-vessel dời cùng cha trong cùng một lượt reconcile
 * (đã có từ Vòng 25 — reconcile đọc cha từ rawInstances). Guard WF-11 s1
 * vẫn fail đúng sau khi đáp lệch (s1h/s1g); HEATER_NO_PROTECTION không đổi.
 * Chạy: npx tsx scripts/verify-vong29-hand-drop-landing.ts
 */
import * as fs from 'node:fs';
import {
  GAUZE_DROP_CLEARANCE_M,
  GAUZE_DROP_MAX_RADIUS_M,
  GAUZE_DROP_SEARCH_STEP_M,
  findFreeBenchLanding,
  invalidateGauzeAttachments,
  resolveHandDropLanding,
} from '../src/three-runtime/gauzeSnap';
import type { BenchObstacleM } from '../src/three-runtime/gauzeSnap';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { SceneInstance } from '../src/domain/types';
import {
  HAND_DEPTH_DEADZONE,
  HAND_DEPTH_LOG_K,
  HAND_LIMIT_Z_M,
  HAND_TWO_HANDS_GATE_MEDIAN_MS,
  HAND_ULTRA_DEGRADE_MEDIAN_MS,
  HAND_ULTRA_DEGRADE_SUSTAIN_MS,
  HAND_ZOOM_CONFIRM_MS,
  HAND_ZOOM_SPAN_CHANGE,
  applyGrabDelta,
  calibrateDepthReference,
  clampReleaseVelocity,
  classifyFingerPose,
  decideHandDegradation,
  decideUltraDegradation,
  depthFromHandSize,
  fallTimeToGroundS,
  handSizePx,
  heightFromImageY,
  releaseDrift,
  spanBetweenLm9,
  stepDrop,
} from '../src/hand-tracking/handMath';
import type { Landmark } from '../src/hand-tracking/handMath';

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
const MOON_G = 1.62;
const BKR = 'OL3D-EQP-BKR-0001';
const FLK = 'OL3D-EQP-FLK-0001';
const DSH = 'OL3D-EQP-DSH-0001';
const CYL = 'OL3D-EQP-CYL-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const THM = 'OL3D-EQP-THM-0001';
const BAL = 'OL3D-EQP-BAL-0001';
const WALL = 'test-wall-block';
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
  [WALL]: { halfX: 0.05, halfZ: 0.05 },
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
/** Cốc đang rơi bằng tay ở vị trí buông (trên không, y = chiều cao buông). */
const fallingCup = (id: string, x: number, z: number, y = 0.35) =>
  mkInst(id, BKR, [x, y, z], 'bench');
const lampAt = (burning: boolean, x = 0.3, z = 0.1) =>
  mkInst('test-' + ALC, ALC, [x, 0, z], 'bench', null, true, burning ? { isFlameLit: true } : {});
/** Gọi R10 như startHandDrop gọi: điểm đáp dự đoán + danh sách instances hiện tại. */
const handLanding = (
  instances: SceneInstance[],
  fallingId: string,
  originXZ: readonly [number, number],
  resolver: typeof resolveFootprint | undefined = resolveFootprint,
) => resolveHandDropLanding(instances, fallingId, originXZ, resolveArch, resolver);

console.log('--- §0: số chân đế trong fixture khớp mockCatalog boundingBoxM + hằng số Vòng 25 ---');
{
  const cat = fs.readFileSync('src/data/catalogAssets.ts', 'utf8');
  const esc = (s: string) => s.replace(/\./g, '\\.');
  const hasBbox = (assetId: string, w: string, h: string, d: string) =>
    new RegExp(
      `${esc(assetId)}[\\s\\S]*?boundingBoxM: \\{ width: ${esc(w)}, height: ${esc(h)}, depth: ${esc(d)} \\}`,
    ).test(cat);
  check('BKR bbox 0.075×0.098×0.075 trong catalog', hasBbox(BKR, '0.075', '0.098', '0.075'));
  check('ALC bbox 0.085×0.120×0.085 trong catalog', hasBbox(ALC, '0.085', '0.120', '0.085'));
  check('GRD bbox 0.096×0.093×0.096 trong catalog', hasBbox(GRD, '0.096', '0.093', '0.096'));
  check('hằng số tìm kiếm Vòng 25 không đổi: bước 1 cm, tối đa 30 cm, khe hở 5 mm', GAUZE_DROP_SEARCH_STEP_M === 0.01 && GAUZE_DROP_MAX_RADIUS_M === 0.3 && GAUZE_DROP_CLEARANCE_M === 0.005);
  check('gauzeSnap export resolveHandDropLanding (điểm nối mới Vòng 29)', fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf8').includes('export function resolveHandDropLanding'));
  check('handMath export fallTimeToGroundS (lái dần về chỗ đáp)', fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8').includes('export function fallTimeToGroundS'));
}

console.log('--- §1: resolveHandDropLanding (pure) — thả tay lên chỗ có vật → trượt sang chỗ trống ---');
{
  const cupHalf = { halfX: 0.0375, halfZ: 0.0375 };
  const lampHalf = { halfX: 0.0425, halfZ: 0.0425 };
  // Điểm gốc trống → trả đúng điểm gốc (rơi thẳng đứng như cũ).
  check(
    'điểm gốc trống → trả đúng điểm gốc',
    JSON.stringify(handLanding([fallingCup('test-' + BKR, 0.3, 0.1)], 'test-' + BKR, [0.3, 0.1])) === JSON.stringify([0.3, 0.1]),
  );
  // Gốc bị đèn (đang cháy) chiếm → trượt sang chỗ trống gần nhất, đúng [0.39, 0.1] như Vòng 25.
  const near = handLanding(
    [fallingCup('test-' + BKR, 0.3, 0.1), lampAt(true)],
    'test-' + BKR,
    [0.3, 0.1],
  );
  check('gốc bị đèn CHÁY chiếm → tìm được chỗ đáp', near !== null, JSON.stringify(near));
  check('gốc bị đèn CHÁY chiếm → đáp đúng [0.39, 0.1] (trượt 9 cm, như Vòng 25)', JSON.stringify(near) === JSON.stringify([0.39, 0.1]), JSON.stringify(near));
  if (near) {
    check(
      'chỗ đáp KHÔNG chồng lên đèn (cách tâm đèn ≥ 8,5 cm theo 1 trục)',
      Math.abs(near[0] - 0.3) >= 0.085 || Math.abs(near[1] - 0.1) >= 0.085,
      JSON.stringify(near),
    );
  }
  // Đèn không cháy vẫn là vật cản khi đáp.
  const nearUnlit = handLanding(
    [fallingCup('test-' + BKR, 0.3, 0.1), lampAt(false)],
    'test-' + BKR,
    [0.3, 0.1],
  );
  check(
    'đèn TẮT ở điểm gốc → vẫn trượt sang chỗ trống (không đáp lên đèn)',
    nearUnlit !== null && JSON.stringify(nearUnlit) === JSON.stringify([0.39, 0.1]),
    JSON.stringify(nearUnlit),
  );
  // Vật cản không phải đèn (cốc thứ hai ở điểm rơi) → cũng trượt.
  const nearCup = handLanding(
    [fallingCup('test-' + BKR, 0.3, 0.1), mkInst('test-' + BKR + '-2', BKR, [0.3, 0, 0.1], 'bench')],
    'test-' + BKR,
    [0.3, 0.1],
  );
  check(
    'cốc khác ở điểm rơi → trượt sang chỗ trống, không chồng lên cốc kia',
    nearCup !== null && separated(nearCup[0], nearCup[1], 0.0375, 0.0375, 0.3, 0.1, 0.0375, 0.0375),
    JSON.stringify(nearCup),
  );
  // Luật đường đi: tường bao quanh, chỉ chừa hành lang đông; đèn thứ hai
  // đang cháy chắn ngang hành lang → null. Cùng setup nhưng đèn thứ hai
  // TẮT → đáp được ở [0.29, 0] (đúng như Vòng 25 §1).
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
  const corridorInstances = (burning2: boolean): SceneInstance[] => [
    fallingCup('test-' + BKR, 0, 0),
    lampAt(true, 0, 0), // đèn ngay dưới điểm rơi (được miễn khi trượt ra)
    lampAt(burning2, 0.2, 0), // đèn thứ hai giữa hành lang
    ...wallObstacles().map((o, i) => mkInst(`test-wall-${i}`, WALL, [o.x, 0, o.z], 'bench')),
  ];
  check(
    'đường đi cắt qua đèn thứ hai ĐANG CHÁY → không có chỗ đáp (null, giữ hành vi cũ)',
    handLanding(corridorInstances(true), 'test-' + BKR, [0, 0]) === null,
  );
  check(
    'cùng setup, đèn thứ hai TẮT → đáp được ở hành lang đông [0.29, 0]',
    JSON.stringify(handLanding(corridorInstances(false), 'test-' + BKR, [0, 0])) === JSON.stringify([0.29, 0]),
    JSON.stringify(handLanding(corridorInstances(false), 'test-' + BKR, [0, 0])),
  );
  // Bàn quá chật (lưới vật cản dày đặc trong 30 cm) → null, giữ hành vi cũ.
  const crowded: SceneInstance[] = [fallingCup('test-' + BKR, 0, 0)];
  for (let gx = -7; gx <= 7; gx++) {
    for (let gz = -7; gz <= 7; gz++) {
      if (gx === 0 && gz === 0) continue;
      crowded.push(mkInst(`test-crowd-${gx}-${gz}`, WALL, [gx * 0.05, 0, gz * 0.05], 'bench'));
    }
  }
  check('bàn quá chật (không còn chỗ trống trong 30 cm) → null', handLanding(crowded, 'test-' + BKR, [0, 0]) === null);
  // Vật rơi không có trong danh sách → null (không đoán mò).
  check('vật rơi không có trong instances → null', handLanding([lampAt(true)], 'test-' + BKR, [0.3, 0.1]) === null);
  // Không có resolver chân đế → null (không đoán mò kích thước).
  // Lưu ý: gọi thẳng resolveHandDropLanding với resolver = undefined —
  // helper handLanding có default param nên truyền undefined tường minh
  // vào helper sẽ kích hoạt default (JS), không test được trường hợp này.
  check(
    'không có resolver chân đế → null (giữ hành vi cũ)',
    resolveHandDropLanding(
      [fallingCup('test-' + BKR, 0.3, 0.1), lampAt(true)],
      'test-' + BKR,
      [0.3, 0.1],
      resolveArch,
      undefined,
    ) === null,
  );
  // Vật con gắn trong vật đang rơi KHÔNG chặn chính vật cha (nhiệt kế trong cốc).
  check(
    'nhiệt kế gắn trong cốc đang rơi không chặn điểm gốc',
    JSON.stringify(
      handLanding(
        [
          fallingCup('test-' + BKR, 0.3, 0.1),
          mkInst('test-' + THM, THM, [0.3, 0.035, 0.1], 'inside-vessel', 'test-' + BKR),
        ],
        'test-' + BKR,
        [0.3, 0.1],
      ),
    ) === JSON.stringify([0.3, 0.1]),
  );
  // Vật trên kệ / vật ẩn ở đúng điểm rơi → không chặn.
  check(
    'cốc khác TRÊN KỆ ở điểm rơi → không chặn, trả đúng điểm gốc',
    JSON.stringify(
      handLanding(
        [fallingCup('test-' + BKR, 0.3, 0.1), mkInst('test-' + BKR + '-2', BKR, [0.3, 0, 0.1], 'shelf')],
        'test-' + BKR,
        [0.3, 0.1],
      ),
    ) === JSON.stringify([0.3, 0.1]),
  );
  check(
    'cốc khác bị ẨN ở điểm rơi → không chặn, trả đúng điểm gốc',
    JSON.stringify(
      handLanding(
        [fallingCup('test-' + BKR, 0.3, 0.1), mkInst('test-' + BKR + '-2', BKR, [0.3, 0, 0.1], 'bench', null, false)],
        'test-' + BKR,
        [0.3, 0.1],
      ),
    ) === JSON.stringify([0.3, 0.1]),
  );
  // Điểm rơi gần mép bàn → chỗ đáp vẫn trong bàn.
  const edge = handLanding(
    [fallingCup('test-' + BKR, 1.1, 0.1), lampAt(true, 1.1, 0.1)],
    'test-' + BKR,
    [1.1, 0.1],
  );
  check(
    'mép bàn: chỗ đáp trong giới hạn bàn (|x| ≤ 1,15 − 0,0375) và không chồng đèn',
    edge !== null && Math.abs(edge[0]) <= 1.15 - 0.0375 + 1e-9 && separated(edge[0], edge[1], 0.0375, 0.0375, 1.1, 0.1, 0.0425, 0.0425),
    JSON.stringify(edge),
  );
}

console.log('--- §2: fallTimeToGroundS + releaseDrift — điểm đáp dự đoán đúng vật lý rơi ---');
{
  const close = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
  // fallTimeToGroundS: y(t) = y + vy·t − ½·g·t² = 0 → t = (vy + √(vy² + 2·g·y)) / g.
  check('rơi tự do 0,35 m, Trái Đất → t ≈ 0,267 s', close(fallTimeToGroundS(0.35, 0, EARTH_G), 0.2672, 0.001), `${fallTimeToGroundS(0.35, 0, EARTH_G)}`);
  check('đã ở mặt bàn, vy = 0 → t = 0', fallTimeToGroundS(0, 0, EARTH_G) === 0);
  check('ở mặt bàn ném lên 0,5 m/s → t = 2·vy/g ≈ 0,102 s', close(fallTimeToGroundS(0, 0.5, EARTH_G), 0.102, 0.001), `${fallTimeToGroundS(0, 0.5, EARTH_G)}`);
  check('ném xuống 1,0 m/s từ 0,35 m → t ≈ 0,184 s', close(fallTimeToGroundS(0.35, -1.0, EARTH_G), 0.184, 0.001), `${fallTimeToGroundS(0.35, -1.0, EARTH_G)}`);
  check('rơi tự do 0,35 m, Mặt Trăng (g = 1,62) → t ≈ 0,657 s', close(fallTimeToGroundS(0.35, 0, MOON_G), 0.6573, 0.001), `${fallTimeToGroundS(0.35, 0, MOON_G)}`);
  check('g ≤ 0 → t = 0 (không rơi)', fallTimeToGroundS(0.35, 0, 0) === 0 && fallTimeToGroundS(0.35, 0, -1) === 0);
  check('độ cao âm (dưới bàn) → kẹp về 0, t = 0', fallTimeToGroundS(-0.1, 0, EARTH_G) === 0);
  // Khớp với tích phân rời rạc stepDrop (vòng lặp rơi thật trong App): sai lệch < 1 khung hình.
  const stepTime = (() => {
    let y = 0.35;
    let vy = 0;
    const dt = 1 / 120;
    for (let i = 0; i < 600; i++) {
      const res = stepDrop(y, vy, dt, EARTH_G);
      y = res.y;
      vy = res.vy;
      if (res.landed) return (i + 1) * dt;
    }
    return Infinity;
  })();
  check(
    'fallTimeToGroundS khớp stepDrop trong 1 khung hình (≤ 0,012 s)',
    close(stepTime, fallTimeToGroundS(0.35, 0, EARTH_G), 0.012),
    `step=${stepTime.toFixed(4)} s, giải tích=${fallTimeToGroundS(0.35, 0, EARTH_G).toFixed(4)} s`,
  );
  // releaseDrift (đã có từ GĐ1): buông nhẹ trôi ≤ ~1 cm, vẩy mạnh ≤ ~7,5 cm.
  const gentle = releaseDrift(0.05, 0, 0.35, 0, EARTH_G);
  check('buông nhẹ 0,05 m/s từ 0,35 m → trôi 0,004–0,01 m', gentle.driftX > 0.004 && gentle.driftX < 0.01, `driftX=${gentle.driftX.toFixed(4)} m`);
  const hard = releaseDrift(0.5, 0, 0.35, 0, EARTH_G);
  check('vẩy mạnh 0,5 m/s từ 0,35 m → trôi 0,05–0,075 m', hard.driftX > 0.05 && hard.driftX < 0.075, `driftX=${hard.driftX.toFixed(4)} m`);
  const moon = releaseDrift(0.5, 0, 0.35, 0, MOON_G);
  check('vẩy mạnh 0,5 m/s, Mặt Trăng (rơi lâu hơn) → trôi vẫn ≤ 0,075 m (tắt dần chặn lại)', moon.driftX > 0.06 && moon.driftX < 0.075, `driftX=${moon.driftX.toFixed(4)} m`);
  const zero = releaseDrift(0, 0, 0.35, 0, EARTH_G);
  check('buông vận tốc 0 → không trôi', zero.driftX === 0 && zero.driftZ === 0);
  const diag = releaseDrift(0.5, 0.5, 0.35, 0, EARTH_G);
  check('trôi chéo: driftX ≈ driftZ (đối xứng)', Math.abs(diag.driftX - diag.driftZ) < 1e-12, `driftX=${diag.driftX.toFixed(4)}, driftZ=${diag.driftZ.toFixed(4)}`);
  const tossed = releaseDrift(0.5, 0, 0.35, 0.5, EARTH_G);
  check('ném lên 0,5 m/s rồi rơi → trôi nhiều hơn buông ngang nhưng vẫn ≤ 0,075 m', tossed.driftX > hard.driftX && tossed.driftX < 0.075, `driftX=${tossed.driftX.toFixed(4)} m`);
  // Điểm đáp dự đoán = điểm buông + độ trôi (đúng như startHandDrop tính).
  const predicted = [0.3 + hard.driftX, 0.1 + hard.driftZ];
  check(
    'điểm đáp dự đoán = điểm buông + releaseDrift (0,3 + 0,062 → ≈ 0,362)',
    predicted[0] > 0.35 && predicted[0] < 0.38 && predicted[1] === 0.1,
    `[${predicted[0].toFixed(3)}, ${predicted[1]}]`,
  );
}

console.log('--- §3: R10 cho cùng kết quả Vòng 25 + vật rơi sau tránh chỗ đáp mới của vật trước ---');
{
  // A. Cùng setup WF-11 chuẩn: R10 (tay) và invalidateGauzeAttachments
  // (lưới) phải cho CÙNG một chỗ đáp — chứng minh R10 tái dùng đúng luật Vòng 25.
  const handSpot = handLanding(
    [fallingCup('test-' + BKR, 0.3, 0.1), lampAt(true)],
    'test-' + BKR,
    [0.3, 0.1],
  );
  const gauzeResult = invalidateGauzeAttachments(
    [
      mkInst('test-' + BKR, BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD),
      mkInst('test-' + GRD, GRD, [0.5, 0, 0.1], 'bench'),
      lampAt(true),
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
  // B. Hai vật thả tay liên tiếp: vật sau tránh vị trí đáp MỚI của vật trước
  // (dùng vị trí logic đã chốt, không dùng vị trí hoạt ảnh đang chạy).
  // Vật 1: cốc thả tại [0.3, 0.1] trên đèn cháy → đáp [0.39, 0.1].
  const drop1 = handLanding(
    [fallingCup('test-' + BKR, 0.3, 0.1), lampAt(true)],
    'test-' + BKR,
    [0.3, 0.1],
  );
  check('vật 1 đáp [0.39, 0.1]', JSON.stringify(drop1) === JSON.stringify([0.39, 0.1]), JSON.stringify(drop1));
  // Chốt vị trí logic của vật 1 rồi mới thả vật 2 ngay cạnh (tại [0.42, 0.1]).
  // Lưu ý số học dấu phẩy động: ứng viên [0.47, 0.1] cách vật 1 đúng
  // 0,47 − 0,39 = 0,07999999999999996 m < 0,08 m (nửa cốc + nửa cốc + khe
  // 5 mm) nên bị loại theo luật khe hở — chỗ trống gần nhất thật là
  // [0.48, 0.1] (trượt 6 cm). Hành vi bảo thủ, đúng luật Vòng 25.
  const drop2 = handLanding(
    [
      mkInst('test-' + BKR, BKR, [0.39, 0, 0.1], 'bench'), // vật 1 đã chốt
      fallingCup('test-' + BKR + '-2', 0.42, 0.1),
      lampAt(true),
    ],
    'test-' + BKR + '-2',
    [0.42, 0.1],
  );
  check('vật 2 tìm được chỗ đáp', drop2 !== null, JSON.stringify(drop2));
  if (drop2) {
    check(
      'vật 2 KHÔNG chồng lên vật 1 ở vị trí đáp mới [0.39, 0.1]',
      separated(drop2[0], drop2[1], 0.0375, 0.0375, 0.39, 0.1, 0.0375, 0.0375),
      `vật 2 ở [${drop2[0]}, ${drop2[1]}]`,
    );
    check(
      'vật 2 KHÔNG chồng lên đèn [0.3, 0.1]',
      separated(drop2[0], drop2[1], 0.0375, 0.0375, 0.3, 0.1, 0.0425, 0.0425),
      `vật 2 ở [${drop2[0]}, ${drop2[1]}]`,
    );
    check(
      'vật 2 đáp đúng [0.48, 0.1] (trượt 6 cm về phía đông, chỗ trống gần nhất)',
      JSON.stringify(drop2) === JSON.stringify([0.48, 0.1]),
      JSON.stringify(drop2),
    );
    check(
      'vật 2 trong bán kính tìm 30 cm từ điểm buông',
      Math.hypot(drop2[0] - 0.42, drop2[1] - 0.1) <= 0.3,
    );
  }
  // C. Vật con inside-vessel: reconcile đọc cha từ rawInstances (đầu vào,
  // đã có vị trí mới) nên dời cùng cha trong CÙNG một lượt — kiểm bằng
  // đường lưới Vòng 25 (cùng cơ chế reconcile mà đường tay dùng khi commit).
  const withChild = invalidateGauzeAttachments(
    [
      mkInst('test-' + BKR, BKR, [0.3, 0.093, 0.1], 'on-gauze', 'test-' + GRD),
      mkInst('test-' + GRD, GRD, [0.5, 0, 0.1], 'bench'),
      lampAt(true),
      mkInst('test-' + THM, THM, [0.3, 0.035, 0.1], 'inside-vessel', 'test-' + BKR),
    ],
    resolveArch,
    resolveFootprint,
  );
  const parentXZ: [number, number] = [
    withChild[0].transform.positionM[0],
    withChild[0].transform.positionM[2],
  ];
  check(
    'vật con inside-vessel dời cùng delta XZ với cha trong cùng lượt (nhiệt kế ở đúng chỗ đáp mới)',
    withChild[3].transform.positionM[0] === parentXZ[0] && withChild[3].transform.positionM[2] === parentXZ[1],
    `cha [${parentXZ}], con [${withChild[3].transform.positionM[0]}, ${withChild[3].transform.positionM[2]}]`,
  );
}

console.log('--- §4: guard WF-11 s1 + detector HEATER_NO_PROTECTION không đổi sau khi đáp lệch ---');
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
  // Cốc thả tay đáp lệch sang [0.39, 0.1] trên bàn (không lên lưới) → s1 vẫn FAIL s1h,
  // vị trí XZ mới không giả mạo được pass.
  const slid = [
    mkInst('test-' + BKR, BKR, [0.39, 0, 0.1], 'bench'),
    mkInst('test-' + THM, THM, [0.39, 0.035, 0.1], 'inside-vessel', 'test-' + BKR),
    mkInst('test-' + ALC, ALC, [0.3, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
    mkInst('test-' + GRD, GRD, [0.3, 0, 0.1], 'bench'),
  ];
  const gSlid = guard('WF-11', 1, slid);
  check('cốc đáp lệch [0.39, 0.1] trên bàn → s1 FAIL s1h (chưa lên lưới)', gSlid.isPassed === false && gSlid.reasonKey === 'guard.wf11.s1h', `${gSlid.reasonKey}`);
  // Cốc đáp cạnh đèn đang cháy, không có lưới → s1g (chưa có kiềng + lưới).
  const noGauze = [
    mkInst('test-' + BKR, BKR, [0.39, 0, 0.1], 'bench'),
    mkInst('test-' + THM, THM, [0.39, 0.035, 0.1], 'inside-vessel', 'test-' + BKR),
    mkInst('test-' + ALC, ALC, [0.3, 0, 0.1], 'bench', null, true, { isFlameLit: true }),
  ];
  const gNoGauze = guard('WF-11', 1, noGauze);
  check('cốc đáp cạnh đèn cháy, không lưới → s1 FAIL s1g', gNoGauze.isPassed === false && gNoGauze.reasonKey === 'guard.wf11.s1g', `${gNoGauze.reasonKey}`);
  // Detector HEATER_NO_PROTECTION vẫn còn (Vòng 13 (2c)) — vật đáp cạnh đèn
  // cháy không có lưới vẫn trigger (hành vi dạy học có chủ ý, không đổi).
  const engineSrc = fs.readFileSync('src/domain/CognitiveNeuralEngine.ts', 'utf8');
  check(
    'detector detectHeaterNoProtection vẫn còn trong CognitiveNeuralEngine',
    engineSrc.includes('detectHeaterNoProtection') && engineSrc.includes('heater_no_protection'),
  );
}

console.log('--- §5: khóa tĩnh — App nối đúng đường R10, dùng chung 1 resolver chân đế ---');
{
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const count = (s: string, sub: string) => s.split(sub).length - 1;
  check('App startHandDrop gọi resolveHandDropLanding (Vòng 32: createHandDropSession trong handSession.ts)', count(hsSrc, 'resolveHandDropLanding(') === 1);
  check(
    'Rơi thẳng đứng tại XZ buông, không trôi quán tính (12/12/2026 user 05:24)', hsSrc.includes('driftX = 0;') && hsSrc.includes('vx: 0,'),
    'import + 1 lần gọi',
  );
  check(
    'verdict dock thắng R10: khối tìm chỗ trống chỉ chạy khi KHÔNG có verdict (V46: + shelfLanding — buông trong vùng kệ không chạy R10; V60: + stagingLanding — đáp khay cũng không chạy R10)',
    hsSrc.includes('if (!handVerdict && !handRedock && !handGauze && !shelfLanding && !stagingLanding) {'),
  );
  check(
    'App lái dần về chỗ đáp bằng fallTimeToGroundS (thời gian rơi còn lại)',
    hsSrc.includes('fallTimeToGroundS,') && count(hsSrc, 'fallTimeToGroundS(') >= 1,
    'import + 1 lần gọi',
  );
  // Vòng 60: R10 và đáp khay lái chung qua steerTarget
  // (handFreeLanding ?? stagingTarget) nên lúc chạm đất chốt theo
  // steerTarget, không theo handFreeLanding trực tiếp.
  check(
    'lúc chạm đất, vị trí chốt đúng tại chỗ đáp trống',
    hsSrc.includes('const steerTarget = drop.handFreeLanding ?? drop.stagingTarget;') &&
      hsSrc.includes('curX = steerTarget[0]') &&
      hsSrc.includes('curZ = steerTarget[1]'),
  );
  check(
    'handFreeLanding khai báo nullable, null = giữ hành vi cũ',
    hsSrc.includes('handFreeLanding: [number, number] | null;'),
  );
  check(
    'CHỈ 1 resolver chân đế dùng chung (định nghĩa đúng 1 lần)',
    count(appSrc, 'const resolveCatalogFootprint = useCallback(') === 1,
    `${count(appSrc, 'const resolveCatalogFootprint = useCallback(')} lần`,
  );
  check(
    'resolver dùng chung xuất hiện đúng 5 lần: định nghĩa + reconcile + deps reconcile + buildCtx + deps buildCtx (Vòng 32)',
    count(appSrc, 'resolveCatalogFootprint') === 5,
    `${count(appSrc, 'resolveCatalogFootprint')} lần`,
  );
  // Vòng 30a: thêm 'lang' vào deps handleHandEvent (toast kéo rời) nên
  // deps giờ là 'resolveCatalogFootprint, lang' — dấu phẩy thứ 3 là deps,
  // không phải chỗ truyền mới. Resolver vẫn chỉ TRUYỀN ở 2 chỗ.
  // Vòng 61: thêm 'handButtonAnchors' vào cuối deps buildCtx (neo nút tay)
  // nên chuỗi deps kết thúc bằng 'lang, handButtonAnchors]' — cập nhật
  // chuỗi kỳ vọng (V62: sửa check lỗi thời, không đổi luật đếm).
  check(
    'resolver TRUYỀN ở 2 chỗ (reconcile + buildCtx); dấu phẩy thứ 3 là deps buildCtx (Vòng 32)',
    count(appSrc, 'resolveCatalogFootprint,') === 3 &&
      appSrc.includes('resolveCatalogFootprint, selectedInstanceId, lang, handButtonAnchors]'),
    `${count(appSrc, 'resolveCatalogFootprint,')} lần`,
  );
  check(
    'không có resolver thứ hai: rotatedHalfExtentM( chỉ xuất hiện 1 lần trong App (trong resolver dùng chung)',
    count(appSrc, 'rotatedHalfExtentM(') === 1,
    `${count(appSrc, 'rotatedHalfExtentM(')} lần`,
  );
  check(
    'vật con inside-vessel đọc cha từ rawInstances (đầu vào reconcile, đã có vị trí mới) → dời cùng cha trong cùng lượt',
    appSrc.includes('const parentVessel = rawInstances.find('),
  );
  check(
    'không đổi luật Vòng 25: findFreeBenchLanding vẫn là hàm pure duy nhất tìm chỗ đáp',
    fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf8').includes('export function findFreeBenchLanding'),
  );
}

console.log('--- §6: hồi quy GĐ1–GĐ4 (mẫu hành vi — toàn bộ suite cũ vẫn chạy trong battery) ---');
{
  const close = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
  const lm = (x: number, y: number, z = 0): Landmark => ({ x, y, z });
  const mkLandmarks = (patch: Partial<Record<number, Landmark>>): Landmark[] => {
    const arr: Landmark[] = Array.from({ length: 21 }, () => lm(0, 0));
    for (const [k, v] of Object.entries(patch)) arr[Number(k)] = v;
    return arr;
  };
  // GĐ1: phân loại tư thế — chụm cần 3 ngón kia xòe; nắm đấm KHÔNG trigger chụm.
  const pinch = mkLandmarks({
    0: lm(0, 0), 9: lm(0, 0.1),
    4: lm(0.05, 0.1), 8: lm(0.055, 0.1),
    12: lm(0.02, 0.2), 16: lm(0.04, 0.2), 20: lm(0.06, 0.2),
    13: lm(0.04, 0.1), 17: lm(0.06, 0.1),
  });
  check('GĐ1: chụm (ngón cái + trỏ gần, 3 ngón kia xòe) → pinch', classifyFingerPose(pinch) === 'pinch');
  const fist = mkLandmarks({
    0: lm(0, 0), 9: lm(0, 0.1),
    4: lm(0.005, 0.1), 8: lm(0.01, 0.1), 5: lm(0, 0.1),
    12: lm(0.01, 0.11), 16: lm(0.04, 0.11), 13: lm(0.04, 0.1),
    20: lm(0.06, 0.11), 17: lm(0.06, 0.1),
  });
  check('GĐ1: nắm đấm → fist (KHÔNG trigger chụm như Vòng 2)', classifyFingerPose(fist) === 'fist');
  const open = mkLandmarks({
    0: lm(0, 0), 9: lm(0, 0.1),
    4: lm(0.08, 0.15), 8: lm(0, 0.2), 5: lm(0, 0.1),
    12: lm(0.02, 0.2), 16: lm(0.04, 0.2), 20: lm(0.06, 0.2),
    13: lm(0.04, 0.1), 17: lm(0.06, 0.1),
  });
  check('GĐ1: tay mở → open', classifyFingerPose(open) === 'open');
  check('GĐ1: không đủ landmark → other', classifyFingerPose(null) === 'other' && classifyFingerPose(mkLandmarks({}).slice(0, 5)) === 'other');
  const grabDelta = applyGrabDelta({ x: 0, z: 0, heightM: 0 }, [0.3, 0, 0.1], { x: 0.05, z: 0.02, heightM: 0.1 });
  check(
    'GĐ1: grab delta — vật đi đúng delta tay, không nhảy tâm về tay',
    close(grabDelta[0], 0.35, 1e-9) && close(grabDelta[1], 0.1, 1e-9) && close(grabDelta[2], 0.12, 1e-9),
    JSON.stringify(grabDelta),
  );
  check(
    'GĐ1: kẹp vận tốc buông ±0,5 ngang / ±1,0 dọc',
    JSON.stringify(clampReleaseVelocity({ x: 2, y: -3, z: 0.4 })) === JSON.stringify({ x: 0.5, y: -1, z: 0.4 }),
  );
  check('GĐ1: cao từ ảnh y — y=0,70 → 0 m; y=0,30 → 0,35 m', heightFromImageY(0.7) === 0 && heightFromImageY(0.3) === 0.35 && close(heightFromImageY(0.5), 0.175, 1e-9));
  // GĐ2: chiều sâu log + vùng chết + hiệu chuẩn trung vị kháng outlier.
  check('GĐ2: hằng số log 0,63 + vùng chết 0,05', HAND_DEPTH_LOG_K === 0.63 && HAND_DEPTH_DEADZONE === 0.05);
  check('GĐ2: tay đúng cỡ hiệu chuẩn → giữ Z hiện tại (vùng chết)', depthFromHandSize(100, 100, 0.2) === 0.2);
  check('GĐ2: tay to hơn (gần hơn) → Z− 0,126 m (V49: lật dấu D0(b))', close(depthFromHandSize(100 * Math.exp(0.2), 100, 0), -0.126, 1e-9));
  // Vòng 46: giới hạn Z tay nới tới mép bàn 0,4875 m (HAND_LIMIT_Z_M) thay
  // cho 0,435 m cũ — kẹp Z tay theo mép bàn, tâm vật vẫn 0,435 (Vòng 9).
  check('GĐ2: tay rất gần → Z kẹp ở −0,4875 m (V49: lật dấu)', depthFromHandSize(100 * Math.E, 100, 0) === -HAND_LIMIT_Z_M);
  check('GĐ2: tay rất xa → Z kẹp ở +0,4875 m (V49: lật dấu)', depthFromHandSize(100 / Math.E, 100, 0) === HAND_LIMIT_Z_M);
  check('GĐ2: s = 0 hoặc sRef = 0 → giữ Z hiện tại', depthFromHandSize(0, 100, 0.2) === 0.2 && depthFromHandSize(100, 0, 0.2) === 0.2);
  const calOk = calibrateDepthReference(Array(15).fill(100));
  check('GĐ2: hiệu chuẩn 15 mẫu ổn định → ok, sRef = 100', calOk.ok === true && calOk.sRef === 100 && calOk.sampleCount === 15);
  const calOutlier = calibrateDepthReference([...Array(14).fill(100), 200]);
  check('GĐ2: hiệu chuẩn kháng 1 outlier (trung vị) → vẫn ok, sRef = 100', calOutlier.ok === true && calOutlier.sRef === 100);
  const calFew = calibrateDepthReference(Array(5).fill(100));
  check('GĐ2: chưa đủ 15 mẫu → ok false, sRef null', calFew.ok === false && calFew.sRef === null && calFew.sampleCount === 5);
  const calUnstable = calibrateDepthReference([50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190]);
  check('GĐ2: tay rung (phân tán lớn) → từ chối, sRef null', calUnstable.ok === false && calUnstable.sRef === null);
  const sizeLms = mkLandmarks({ 0: lm(0, 0), 9: lm(0.1, 0), 5: lm(0.05, 0), 17: lm(0.03, 0) });
  check('GĐ2: cỡ tay pixel = max(|0−9|, |0−5|, |0−17|) = 64 px (640×480)', handSizePx(sizeLms, 640, 480) === 64);
  check('GĐ2: không có landmark → cỡ tay NaN', Number.isNaN(handSizePx(null, 640, 480)));
  // GĐ3: cổng hiệu năng 2 tay + zoom.
  check('GĐ3: cổng 2 tay — trung vị GPU < 60 ms trong 5 s (V50 nới từ 40)', HAND_TWO_HANDS_GATE_MEDIAN_MS === 60);
  check('GĐ3: zoom — span đổi > 7% giữ ≥ 120 ms (13/12/2026 làn 1: 10%/200 ms → 7%/120 ms)', HAND_ZOOM_SPAN_CHANGE === 0.07 && HAND_ZOOM_CONFIRM_MS === 120);
  check('GĐ3: span giữa 2 tay (0,0)–(0,3; 0,4) = 0,5', spanBetweenLm9(lm(0, 0), lm(0.3, 0.4)) === 0.5);
  // GĐ4: nấc degrade + nấc cuối máy yếu.
  const samples = (v: number) => Array(30).fill(v);
  check('GĐ4: trung vị inference 60 ms → drop-frames', decideHandDegradation(samples(60), false).action === 'drop-frames');
  check('GĐ4: trung vị inference 120 ms → degrade-to-cpu', decideHandDegradation(samples(120), false).action === 'degrade-to-cpu');
  check('GĐ4: trung vị inference 20 ms → none', decideHandDegradation(samples(20), false).action === 'none');
  check('GĐ4: đã hạ cấp → none (một chiều)', decideHandDegradation(samples(120), true).action === 'none');
  check('GĐ4: chưa đủ 30 mẫu → none', decideHandDegradation(samples(120).slice(0, 10), false).action === 'none');
  check('GĐ4: nấc cuối — ngưỡng 150 ms, giữ ~2 s', HAND_ULTRA_DEGRADE_MEDIAN_MS === 150 && HAND_ULTRA_DEGRADE_SUSTAIN_MS === 2000);
  check(
    'GĐ4: nấc cuối bắt đầu đếm khi trung vị > 150 ms trên CPU',
    decideUltraDegradation(160, true, false, null, 10000).action === 'none' &&
      decideUltraDegradation(160, true, false, null, 10000).slowSinceMs === 10000,
  );
  check(
    'GĐ4: nấc cuối kích hoạt sau đủ ~2 s chậm',
    decideUltraDegradation(160, true, false, 10000, 12000).action === 'degrade-to-ultra',
  );
  check('GĐ4: chưa hạ cấp CPU thì nấc cuối không chạy', decideUltraDegradation(160, false, false, null, 10000).action === 'none');
  check('GĐ4: trung vị ≤ 150 ms → nấc cuối không chạy', decideUltraDegradation(100, true, false, null, 10000).action === 'none');
}

console.log(`\nVòng 29 hand-drop-landing: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
