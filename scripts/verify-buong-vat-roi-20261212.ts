/**
 * 12/12/2026 — Lỗi nặng user báo 04:57: cầm vật bằng tay được nhưng buông
 * ra vật lơ lửng. Yêu cầu: buông → vật rơi nhẹ xuống ngay vị trí đó;
 * vật cần đo buông trên nơi đo bên dưới (đĩa cân, vòi cấp nước) → rơi
 * vào khớp đó và đăng ký đo như chuột. Không lơ lửng ở bất kỳ độ cao
 * nào, không xuyên bàn, không nảy văng.
 *
 * Chạy: npx tsx scripts/verify-buong-vat-roi-20261212.ts
 */
import * as fs from 'node:fs';
import type { SceneInstance } from '../src/domain/types';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { checkHandRedock } from '../src/hand-tracking/handRedockCheck';
import {
  applyHandEvent,
  createHandSessionState,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionState,
} from '../src/hand-tracking/handSession';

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
const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

const CYL = 'OL3D-EQP-CYL-0001';
const BKR = 'OL3D-EQP-BKR-0001';
const WGT = 'OL3D-EQP-WGT-0001';
const BAL = 'OL3D-EQP-BAL-0001';
const WDP = 'OL3D-EQP-WDP-1000';

function mkInst(instanceId: string, assetId: string, pos: [number, number, number]): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null },
  };
}
const assetOf = (id: string) => MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id);
const archOf = (i: SceneInstance) => assetOf(i.assetId)?.geometry.proceduralArchetype;
const fpOf = (i: SceneInstance) => {
  const bb = assetOf(i.assetId)?.geometry.boundingBoxM;
  return bb ? { halfX: bb.width / 2, halfZ: bb.depth / 2 } : undefined;
};
function mkCtx(
  instances: SceneInstance[],
  nowMs: number,
  extra: Partial<HandSessionContext> = {},
): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set<string>(),
    getAsset: assetOf,
    gravityMps2: 9.80665,
    nowMs,
    resolveArchetype: archOf,
    resolveFootprint: fpOf,
    selectedInstanceId: null,
    translateFn: (key: string) => key,
    displayNameOf: (id: string | null) => id ?? '',
    buttonAnchors: [],
    dropVerdicts: { cylinder: null, redock: null },
    ...extra,
  } as HandSessionContext;
}

type Fx = { kind: string; slot?: string; positionM?: [number, number, number] };
function runDrop(
  state: HandSessionState,
  instances: SceneInstance[],
  startMs: number,
  gravityMps2 = 9.80665,
): { state: HandSessionState; effects: Fx[]; ys: number[]; endMs: number } {
  let st = state;
  const effects: Fx[] = [];
  const ys: number[] = [];
  let t = startMs;
  for (; t < startMs + 10000 && Object.keys(st.drops).length > 0; t += 16) {
    const step = stepHandDrop(st, mkCtx(instances, t, { gravityMps2 }));
    st = step.state;
    effects.push(...(step.effects as Fx[]));
    const cp = (step.effects as Fx[]).find((e) => e.kind === 'commit-position');
    if (cp?.positionM) ys.push(cp.positionM[1]);
  }
  return { state: st, effects, ys, endMs: t };
}

console.log('--- §1: buông ở độ cao 0,30 m giữa bàn → rơi nhẹ chạm bàn, không lơ lửng/xuyên/nảy ---');
{
  const bkr = mkInst('bkr', BKR, [-0.3, 0, 0.1]);
  const instances = [bkr];
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0.1, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0, z: 0.1, heightM: 0.3 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100),
  );
  check('buông tạo vòng rơi', !!rel.state.drops['bkr']);
  const { state, ys, endMs } = runDrop(rel.state, instances, 1116);
  check('rơi kết thúc (không lơ lửng)', Object.keys(state.drops).length === 0, `endMs=${endMs}`);
  check('chạm mặt bàn y=0', ys.length > 0 && close(ys[ys.length - 1], 0), `ys=${ys.slice(-3)}`);
  check('không xuyên bàn (mọi y ≥ 0)', ys.every((y) => y >= 0));
  check(
    'rơi nhẹ đơn điệu giảm, không nảy lên',
    ys.every((y, i) => i === 0 || y <= ys[i - 1] + 1e-9),
    `ys=${ys.map((y) => y.toFixed(3)).join(',')}`,
  );
  check('thời gian rơi hợp lý < 1,5 s', endMs - 1100 < 1500, `${endMs - 1100}ms`);
}

console.log('--- §2: quả cân buông trên đĩa cân → rơi vào đĩa, dock balance-pan (cân đọc số như chuột) ---');
{
  const bal = mkInst('bal', BAL, [0.3, 0, 0]);
  const wgt = mkInst('wgt', WGT, [-0.3, 0, 0]);
  const instances = [bal, wgt];
  const verdict = checkHandRedock({
    heldInstanceId: 'wgt',
    dropX: 0.3,
    dropZ: -0.02,
    heightM: 0.25,
    heldKind: 'equipment',
    heldArchetype: 'calibration-weight',
    heldCanSubmerge: false,
    heldBboxWidthMm: 22,
    heldBboxDepthMm: 22,
    targets: [{ instanceId: 'bal', archetype: 'electronic-balance', x: 0.3, z: 0, rotationRadY: 0, visible: true, shelved: false }],
  } as never);
  check('verdict balance-pan tại tâm đĩa', verdict?.slot === 'balance-pan', JSON.stringify(verdict));
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0.3, z: -0.02, heightM: 0.25 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100, { dropVerdicts: { cylinder: null, redock: verdict } }),
  );
  const { effects, ys } = runDrop(rel.state, instances, 1116);
  const dock = effects.find((e) => e.kind === 'dock');
  check(
    'rơi vào đĩa: dock balance-pan tại (0,30; 0,068; -0,02)',
    dock?.slot === 'balance-pan' &&
      !!dock.positionM &&
      close(dock.positionM[0], 0.3) &&
      close(dock.positionM[1], 0.068) &&
      close(dock.positionM[2], -0.02),
    JSON.stringify(dock),
  );
  check('không rơi xuyên đĩa xuống bàn', ys.every((y) => y >= 0.068 - 1e-9), `minY=${Math.min(...ys)}`);
}

console.log('--- §3: ống đong buông trên vòi cấp nước → rơi vào khớp dispenser-outlet ---');
{
  const disp = mkInst('disp', WDP, [0.4, 0, 0]);
  const cyl = mkInst('cyl', CYL, [-0.3, 0, 0]);
  const instances = [disp, cyl];
  const verdict = checkHandRedock({
    heldInstanceId: 'cyl',
    dropX: 0.495,
    dropZ: 0,
    heightM: 0.25,
    heldKind: 'equipment',
    heldArchetype: 'graduated-cylinder',
    heldCanSubmerge: false,
    heldBboxWidthMm: 65,
    heldBboxDepthMm: 65,
    targets: [{ instanceId: 'disp', archetype: 'water-dispenser', x: 0.4, z: 0, rotationRadY: 0, visible: true, shelved: false }],
  } as never);
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0.495, z: 0, heightM: 0.25 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100, { dropVerdicts: { cylinder: null, redock: verdict } }),
  );
  const { effects } = runDrop(rel.state, instances, 1116);
  const dock = effects.find((e) => e.kind === 'dock');
  check(
    'dock dispenser-outlet tại vòi (0,495; 0)',
    dock?.slot === 'dispenser-outlet' && !!dock.positionM && close(dock.positionM[0], 0.495),
    JSON.stringify(dock),
  );
}

console.log('--- §4: trọng lực môi trường rất thấp/0 → vẫn rơi nhẹ xuống, không lơ lửng vĩnh viễn ---');
{
  const bkr = mkInst('bkr', BKR, [-0.3, 0, 0.1]);
  const instances = [bkr];
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0.1, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0, z: 0.1, heightM: 0.3 }, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100, { gravityMps2: 0 }),
  );
  const { state, ys, endMs } = runDrop(rel.state, instances, 1116, 0);
  check(
    'g=0 vẫn đáp bàn trong < 3 s',
    Object.keys(state.drops).length === 0 && ys.length > 0 && close(ys[ys.length - 1], 0) && endMs - 1100 < 3000,
    `drops=${Object.keys(state.drops).length} endMs=${endMs} lastY=${ys[ys.length - 1]}`,
  );
}

console.log('--- §5: buông khi tay vẩy lên (vy dương) → không bay lên lơ lửng, rơi xuống ngay ---');
{
  const bkr = mkInst('bkr', BKR, [-0.3, 0, 0.1]);
  const instances = [bkr];
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0.1, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: { x: 0, z: 0.1, heightM: 0.2 }, velocity: { x: 0, y: 1, z: 0 } },
    mkCtx(instances, 1100),
  );
  const { ys } = runDrop(rel.state, instances, 1116);
  check(
    'y không vượt quá độ cao buông + 2 cm',
    ys.every((y) => y <= 0.22),
    `maxY=${Math.max(...ys)}`,
  );
}

console.log('--- §6: vỏ App — vòng rơi tự hồi phục, không chết lặng để vật lơ lửng ---');
{
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  check(
    'tickHandDrop có try/finally (lỗi 1 tick không giết vòng rơi)',
    /tickHandDrop[\s\S]{0,1200}finally/.test(app),
  );
  check(
    'có watchdog lên lịch lại vòng rơi khi còn drop',
    app.includes('handDropWatchdog') || app.includes('watchdogHandDrop'),
  );
}

console.log(`\nBuông vật rơi 12/12: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
