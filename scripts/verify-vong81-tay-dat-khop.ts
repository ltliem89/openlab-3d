/**
 * Vòng 81 (11/12/2026) — Tay kéo vật không đặt vào khớp như chuột (user báo
 * từ tay thật): (a) bình chia độ không vào bình lấy nước, (b) quả nặng gần
 * cân bị nhảy ra ngoài, (c) bình chứa tới vị trí lấy nước không vào khớp.
 *
 * Nguyên nhân gốc (so đường chuột vs đường tay):
 *  1. Chuột đánh giá dock tại TÂM VẬT (rawX = con trỏ + grabOffset,
 *     LabViewport3D); tay đánh giá verdict + điểm đáp tại ĐIỂM TAY thô —
 *     tay cầm lệch tâm vật tới 20 cm (bán kính cầm) nên vật đã nằm đúng
 *     đĩa cân mà verdict vẫn trượt → R10 coi cân là vật cản, đẩy quả nặng
 *     ra ngoài.
 *  2. Đường tay thiếu hẳn slot 'dispenser-outlet' của chuột
 *     (evaluateLabDockingTarget §0A/0B): bình chia độ/cốc đưa tới vòi
 *     bình cấp nước không có verdict nào → R10 đẩy ra khỏi footprint bình.
 *  3. App lọc verdict tay theo whitelist thiếu 'photogate-notch' (V75) —
 *     verdict cổng quang bị nuốt lặng lẽ; slot mới cũng sẽ bị nuốt nếu
 *     không bổ sung.
 *
 * Sửa: một nguồn sự thật — verdict/điểm đáp tay tính tại tâm vật đang cầm
 * (heldObjectBenchPoint = applyGrabDelta neo cầm, đúng tâm vật như chuột);
 * checkHandRedock thêm 'dispenser-outlet' đúng số chuột (vòi lệch 0,095 m,
 * < 0,145 m tới vòi hoặc < 0,155 m tới thân); whitelist App đủ slot.
 * Không nới guard: học sinh vẫn phải đưa TÂM VẬT vào đúng vùng khớp chuột.
 *
 * Chạy: npx tsx scripts/verify-vong81-tay-dat-khop.ts
 */
import * as fs from 'node:fs';
import type { SceneInstance } from '../src/domain/types';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { checkHandRedock } from '../src/hand-tracking/handRedockCheck';
import type { HandRedockInput } from '../src/hand-tracking/handRedockCheck';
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
const close = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol;

const CYL = 'OL3D-EQP-CYL-0001'; // graduated-cylinder (bình chia độ)
const BKR = 'OL3D-EQP-BKR-0001'; // beaker-250 (bình chứa)
const WGT = 'OL3D-EQP-WGT-0001'; // calibration-weight (quả nặng)
const BAL = 'OL3D-EQP-BAL-0001'; // electronic-balance (cân)
const WDP = 'OL3D-EQP-WDP-1000'; // water-dispenser (bình cấp nước)

function mkInst(
  instanceId: string,
  assetId: string,
  pos: [number, number, number],
): SceneInstance {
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
function redockInput(over: Partial<HandRedockInput>): HandRedockInput {
  return {
    heldInstanceId: 'held',
    dropX: 0,
    dropZ: 0,
    heightM: 0.1,
    heldKind: 'equipment',
    heldArchetype: 'graduated-cylinder',
    heldCanSubmerge: false,
    heldBboxWidthMm: 65,
    heldBboxDepthMm: 65,
    targets: [],
    ...over,
  };
}
const target = (instanceId: string, archetype: string, x: number, z: number, rotY = 0) => ({
  instanceId,
  archetype,
  x,
  z,
  rotationRadY: rotY,
  visible: true,
  shelved: false,
});

console.log('--- §1: (a)+(c) bình chia độ / bình chứa tới vòi lấy nước — verdict dispenser-outlet như chuột §0A ---');
{
  // Bình cấp nước tại (0,40; 0), yaw 0 → vòi tại x = 0,40 + 0,095 = 0,495.
  const disp = target('disp', 'water-dispenser', 0.4, 0);
  const atSpout = checkHandRedock(
    redockInput({ dropX: 0.495, dropZ: 0, targets: [disp] }),
  );
  check(
    '(a) ống đong tại vòi → dispenser-outlet, tâm = vòi (0,495; 0)',
    atSpout?.slot === 'dispenser-outlet' &&
      close(atSpout.centreX, 0.495) &&
      close(atSpout.centreZ, 0) &&
      atSpout.targetInstanceId === 'disp',
    JSON.stringify(atSpout),
  );
  const beakerAtBody = checkHandRedock(
    redockInput({
      heldArchetype: 'beaker-250',
      dropX: 0.4,
      dropZ: 0.1,
      targets: [disp],
    }),
  );
  check(
    '(c) cốc gần thân bình (< 0,155 m) → dispenser-outlet tại vòi như chuột',
    beakerAtBody?.slot === 'dispenser-outlet' && close(beakerAtBody.centreX, 0.495),
    JSON.stringify(beakerAtBody),
  );
  const far = checkHandRedock(
    redockInput({ dropX: 0.495 + 0.2, dropZ: 0, targets: [disp] }),
  );
  check('ống đong xa vòi/thân → null (không tự khớp, guard trung thực)', far === null);
  const weightAtSpout = checkHandRedock(
    redockInput({
      heldArchetype: 'calibration-weight',
      heldBboxWidthMm: 22,
      heldBboxDepthMm: 22,
      dropX: 0.495,
      dropZ: 0,
      targets: [disp],
    }),
  );
  check('quả nặng tại vòi → null (không phải vật chứa nước, như chuột)', weightAtSpout === null);
  // Chiều ngược §0B: cầm bình cấp nước đưa vòi tới miệng cốc tại gốc.
  const reverse = checkHandRedock(
    redockInput({
      heldArchetype: 'water-dispenser',
      heldBboxWidthMm: 155,
      heldBboxDepthMm: 125,
      dropX: -0.095,
      dropZ: 0,
      targets: [target('bkr', 'beaker-250', 0, 0)],
    }),
  );
  check(
    'chiều ngược: bình cấp nước tại (-0,095; 0) → dispenser-outlet (vòi trên miệng cốc)',
    reverse?.slot === 'dispenser-outlet' && close(reverse.centreX, -0.095),
    JSON.stringify(reverse),
  );
}

console.log('--- §2: (b) quả nặng lên cân khi tay cầm lệch tâm — verdict/đáp tại TÂM VẬT ---');
{
  // Cân tại (0,30; 0) yaw 0 → tâm đĩa (0,30; -0,02). Quả nặng bắt đầu
  // (-0,30; 0); tay chụm lệch +0,18 m theo X so với tâm quả nặng (trong
  // bán kính cầm 0,20 m) rồi đưa TÂM quả nặng đúng tâm đĩa: điểm tay lúc
  // buông = (0,48; -0,02), cách tâm đĩa 0,18 m > 0,165 m — verdict tính
  // tại điểm tay (cũ) trượt, tính tại tâm vật (chuột) khớp.
  const bal = mkInst('bal', BAL, [0.3, 0, 0]);
  const wgt = mkInst('wgt', WGT, [-0.3, 0, 0]);
  const instances = [bal, wgt];
  const handAtRelease = { x: 0.48, z: -0.02, heightM: 0.12 };
  const verdictAtHand = checkHandRedock(
    redockInput({
      heldInstanceId: 'wgt',
      heldArchetype: 'calibration-weight',
      heldBboxWidthMm: 22,
      heldBboxDepthMm: 22,
      dropX: handAtRelease.x,
      dropZ: handAtRelease.z,
      targets: [target('bal', 'electronic-balance', 0.3, 0)],
    }),
  );
  check(
    'tái hiện lỗi cũ: verdict tại điểm tay lệch 0,18 m → null (R10 đẩy ra)',
    verdictAtHand === null,
  );
  const verdictAtObject = checkHandRedock(
    redockInput({
      heldInstanceId: 'wgt',
      heldArchetype: 'calibration-weight',
      heldBboxWidthMm: 22,
      heldBboxDepthMm: 22,
      dropX: 0.3,
      dropZ: -0.02,
      targets: [target('bal', 'electronic-balance', 0.3, 0)],
    }),
  );
  check(
    'verdict tại tâm vật trên đĩa → balance-pan',
    verdictAtObject?.slot === 'balance-pan',
  );

  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.12, z: 0, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  check('cầm được quả nặng khi tay lệch tâm 0,18 m', grab.state.grab?.instanceId === 'wgt');
  const rel = applyHandEvent(
    grab.state,
    { type: 'release', point: handAtRelease, velocity: { x: 0, y: 0, z: 0 } },
    mkCtx(instances, 1100, {
      dropVerdicts: { cylinder: null, redock: verdictAtObject },
    }),
  );
  const drop = rel.state.drops['wgt'];
  check(
    'drop bắt đầu tại tâm vật (0,30; -0,02), không tại điểm tay (0,48; -0,02)',
    !!drop && close(drop.curX, 0.3) && close(drop.curZ, -0.02),
    drop ? `cur=(${drop.curX}, ${drop.curZ})` : 'no drop',
  );
  check(
    'landing dự đoán = tâm đĩa cân, cao độ đĩa 0,068 m',
    !!drop && close(drop.landing[0], 0.3) && close(drop.landing[1], 0.068) && close(drop.landing[2], -0.02),
    drop ? `landing=${drop.landing}` : 'no drop',
  );
  let st: HandSessionState = rel.state;
  const effects: Array<{ kind: string; slot?: string; positionM?: [number, number, number] }> = [];
  for (let t = 1116; t < 6000 && Object.keys(st.drops).length > 0; t += 16) {
    const step = stepHandDrop(st, mkCtx(instances, t));
    st = step.state;
    effects.push(...(step.effects as typeof effects));
  }
  const dock = effects.find((e) => e.kind === 'dock');
  check(
    'landed → dock balance-pan tại tâm đĩa (không nhảy ra ngoài)',
    dock?.slot === 'balance-pan' &&
      !!dock.positionM &&
      close(dock.positionM[0], 0.3) &&
      close(dock.positionM[2], -0.02),
    JSON.stringify(dock),
  );
}

console.log('--- §3: buông tự do lệch tâm — R10 lấy gốc tại tâm vật, không tại tay ---');
{
  // Cốc tại (-0,30; 0,20), tay chụm lệch +0,18 X; đưa tâm cốc tới
  // (0; 0,20) trống, điểm tay (0,18; 0,20) nằm trên footprint cân tại
  // (0,18; 0,20) — gốc R10 cũ (điểm tay) bị đẩy, gốc mới (tâm cốc) đáp
  // đúng chỗ trống.
  const bal = mkInst('bal', BAL, [0.18, 0, 0.2]);
  const bkr = mkInst('bkr', BKR, [-0.3, 0, 0.2]);
  const instances = [bal, bkr];
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.12, z: 0.2, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    {
      type: 'release',
      point: { x: 0.18, z: 0.2, heightM: 0.12 },
      velocity: { x: 0, y: 0, z: 0 },
    },
    mkCtx(instances, 1100),
  );
  const drop = rel.state.drops['bkr'];
  check(
    'landing tự do = tâm cốc (0; 0,20) chỗ trống, không bị đẩy khỏi cân',
    !!drop && close(drop.landing[0], 0, 1e-6) && close(drop.landing[2], 0.2, 1e-6),
    drop ? `landing=${drop.landing}` : 'no drop',
  );
}

console.log('--- §4: (a) qua reducer — verdict dispenser-outlet → dock lấy nước ---');
{
  const disp = mkInst('disp', WDP, [0.4, 0, 0]);
  const cyl = mkInst('cyl', CYL, [-0.3, 0, 0]);
  const instances = [disp, cyl];
  const verdict = checkHandRedock(
    redockInput({
      heldInstanceId: 'cyl',
      dropX: 0.495,
      dropZ: 0,
      targets: [target('disp', 'water-dispenser', 0.4, 0)],
    }),
  );
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: -0.3, z: 0, heightM: 0.05 } },
    mkCtx(instances, 1000),
  );
  const rel = applyHandEvent(
    grab.state,
    {
      type: 'release',
      point: { x: 0.495, z: 0, heightM: 0.12 },
      velocity: { x: 0, y: 0, z: 0 },
    },
    mkCtx(instances, 1100, { dropVerdicts: { cylinder: null, redock: verdict } }),
  );
  let st: HandSessionState = rel.state;
  const effects: Array<{ kind: string; slot?: string; positionM?: [number, number, number] }> = [];
  for (let t = 1116; t < 6000 && Object.keys(st.drops).length > 0; t += 16) {
    const step = stepHandDrop(st, mkCtx(instances, t));
    st = step.state;
    effects.push(...(step.effects as typeof effects));
  }
  const dock = effects.find((e) => e.kind === 'dock');
  check(
    'landed → dock dispenser-outlet tại vòi (App xả nước như chuột)',
    dock?.slot === 'dispenser-outlet' &&
      !!dock.positionM &&
      close(dock.positionM[0], 0.495) &&
      close(dock.positionM[2], 0),
    JSON.stringify(dock),
  );
}

console.log('--- §5: nối dây App/viewport — một nguồn điểm tâm vật + whitelist đủ slot ---');
{
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  const session = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const viewport = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  const math = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check(
    'handMath export heldObjectBenchPoint (tâm vật từ neo cầm)',
    math.includes('export function heldObjectBenchPoint'),
  );
  check(
    'App hỏi verdict tại tâm vật (queryDropVerdicts dùng heldObjectBenchPoint)',
    app.includes('heldObjectBenchPoint'),
  );
  check(
    "whitelist verdict App nhận 'dispenser-outlet'",
    app.includes("d.slot === 'dispenser-outlet'"),
  );
  check(
    "whitelist verdict App nhận 'photogate-notch' (V75 bị nuốt)",
    app.includes("d.slot === 'photogate-notch'"),
  );
  check(
    'handSession tạo drop tại tâm vật (heldObjectBenchPoint)',
    session.includes('heldObjectBenchPoint'),
  );
  check(
    'vòng snap viewport không còn verdict tại điểm tay thô (dropX: snapHp.x)',
    !viewport.includes('dropX: snapHp.x'),
  );
}

console.log(`\nVòng 81 tay đặt khớp: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
