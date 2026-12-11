/**
 * Vòng 75 (B5) — Fixture wiring đặt/gắn/thả photogate: verdict khấc
 * (đúng khấc / đảo A-B trượt / ngoài ngưỡng trượt / máng xoay), ánh xạ
 * slot dock, cao độ đáp, từ chối cầm bi đang lăn, làn trống tính vật
 * khu chờ là vật cản, kẹp tâm máng ±0,60 m. Chạy: npx tsx scripts/fixture-vong75-b5.ts
 */
import {
  checkHandRedock,
  handRedockLandingYM,
  toDockSlot,
} from '../src/hand-tracking/handRedockCheck';
import type { HandRedockInput } from '../src/hand-tracking/handRedockCheck';
import { findNearestHandTarget } from '../src/hand-tracking/handSession';
import { benchFreeLanes, resolveHandDropLanding } from '../src/three-runtime/gauzeSnap';
import { photogateSurfaceYM } from '../src/three-runtime/photogateRun';
import type { SceneInstance } from '../src/domain/types';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean): void {
  if (cond) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}`);
  }
}

const trackTarget = {
  instanceId: 'trk1',
  archetype: 'inclined-track',
  x: 0,
  z: 0,
  rotationRadY: 0,
  visible: true,
  shelved: false,
};

function input(partial: Partial<HandRedockInput>): HandRedockInput {
  return {
    heldInstanceId: 'held1',
    dropX: 0,
    dropZ: 0,
    heightM: 0.05,
    heldKind: 'equipment',
    heldArchetype: 'photogate-sensor',
    heldCanSubmerge: false,
    heldBboxWidthMm: 50,
    heldBboxDepthMm: 130,
    targets: [trackTarget],
    ...partial,
  };
}

// 1. Cổng A buông gần tâm khấc A (−0,20; 0) trong 10 mm → verdict A đúng tâm.
const vA = checkHandRedock(
  input({ heldAssetId: 'OL3D-EQP-PHO-0001', dropX: -0.195, dropZ: 0.005 }),
);
check('B5.1 cổng A snap khấc A', vA?.gateId === 'A' && vA?.slot === 'photogate-notch');
check(
  'B5.2 tâm dock đúng tâm khấc (s = 0,50 chính xác)',
  vA !== null && Math.abs(vA.centreX + 0.2) < 1e-9 && Math.abs(vA.centreZ) < 1e-9,
);

// 2. Đảo A/B: cổng A buông tại khấc B → không snap.
const vSwap = checkHandRedock(
  input({ heldAssetId: 'OL3D-EQP-PHO-0001', dropX: 0.3, dropZ: 0 }),
);
check('B5.3 cổng A tại khấc B không snap (đảo A/B)', vSwap === null);

// 3. Ngoài ngưỡng 10 mm → không snap.
const vFar = checkHandRedock(
  input({ heldAssetId: 'OL3D-EQP-PHO-0002', dropX: 0.312, dropZ: 0 }),
);
check('B5.4 cổng B lệch 12 mm không snap', vFar === null);

// 4. Bi buông gần điểm giữ (−0,45; 0) trong 20 mm → verdict hold.
const vHold = checkHandRedock(
  input({ heldArchetype: 'solid-sphere', heldKind: 'specimen', dropX: -0.44, dropZ: 0.008 }),
);
check('B5.5 bi snap điểm giữ', vHold?.gateId === 'hold');
const vHoldFar = checkHandRedock(
  input({ heldArchetype: 'solid-sphere', heldKind: 'specimen', dropX: -0.42, dropZ: 0 }),
);
check('B5.6 bi lệch 30 mm không snap điểm giữ', vHoldFar === null);

// 5. Máng xoay 90°: khấc A tại (0; +0,20).
const vRot = checkHandRedock(
  input({
    heldAssetId: 'OL3D-EQP-PHO-0001',
    dropX: 0.004,
    dropZ: 0.196,
    targets: [{ ...trackTarget, rotationRadY: Math.PI / 2 }],
  }),
);
check(
  'B5.7 máng xoay 90° tâm khấc A đúng (0; 0,20)',
  vRot !== null && Math.abs(vRot.centreX) < 1e-9 && Math.abs(vRot.centreZ - 0.2) < 1e-9,
);

// 6. Ánh xạ slot dock + cao độ đáp.
check('B5.8 toDockSlot A/B/hold', toDockSlot('photogate-notch', 'A') === 'photogate-notch-A' && toDockSlot('photogate-notch', 'B') === 'photogate-notch-B' && toDockSlot('photogate-notch', 'hold') === 'photogate-hold');
check('B5.9 toDockSlot cũ không đổi', toDockSlot('balance-pan') === 'balance-pan');
check(
  'B5.10 cao độ đáp theo mặt máng tại khấc',
  Math.abs(handRedockLandingYM('photogate-notch', 'A') - photogateSurfaceYM(-0.2)) < 1e-12 &&
    Math.abs(handRedockLandingYM('photogate-notch', 'B') - photogateSurfaceYM(0.3)) < 1e-12 &&
    Math.abs(handRedockLandingYM('photogate-notch', 'hold') - photogateSurfaceYM(-0.45)) < 1e-12 &&
    handRedockLandingYM('balance-pan') === 0.068,
);

// 7. Từ chối cầm bi đang lăn (findNearestHandTarget).
function mkInst(partial: Partial<SceneInstance>): SceneInstance {
  return {
    instanceId: 'x',
    assetId: 'OL3D-EQP-SPH-0001',
    visible: true,
    transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    instanceState: { attachmentSlot: 'bench' },
    ...partial,
  } as SceneInstance;
}
const trackRolling = mkInst({
  instanceId: 'trk1',
  assetId: 'OL3D-EQP-TRK-0001',
  transform: { positionM: [0.4, 0, 0.3], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  instanceState: { attachmentSlot: 'bench', photogateRunPhase: 'rolling' },
});
const ballRolling = mkInst({
  instanceId: 'ball1',
  transform: { positionM: [0, 0.1, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  instanceState: { attachmentSlot: 'bench', attachedToInstanceId: 'trk1' },
});
const pickedRolling = findNearestHandTarget(
  [trackRolling, ballRolling],
  0,
  0,
  0.1,
  new Set<string>(),
  null,
  1000,
);
check('B5.11 bi đang lăn không được chọn cầm', pickedRolling?.instanceId !== 'ball1');
const trackDone = mkInst({
  instanceId: 'trk1',
  assetId: 'OL3D-EQP-TRK-0001',
  transform: { positionM: [0.4, 0, 0.3], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  instanceState: { attachmentSlot: 'bench', photogateRunPhase: 'done' },
});
const pickedDone = findNearestHandTarget(
  [trackDone, ballRolling],
  0,
  0,
  0.1,
  new Set<string>(),
  null,
  1000,
);
check('B5.12 bi dừng (done) cầm lại được', pickedDone?.instanceId === 'ball1');

// 8. Làn trống: vật khu chờ (staging) tính là vật cản.
const fp = (i: SceneInstance) =>
  i.assetId === 'OL3D-EQP-TRK-0001'
    ? { halfX: 0.5, halfZ: 0.06 }
    : { halfX: 0.05, halfZ: 0.05 };
const archOf = (i: SceneInstance) =>
  i.assetId === 'OL3D-EQP-TRK-0001' ? 'inclined-track' : 'solid-block';
const laneEmpty = benchFreeLanes([trackDone], fp, archOf, { heldInstanceId: 'trk1' });
check('B5.13 bàn trống làn ≥ 1,00 m', laneEmpty.verdict === 'lane' && laneEmpty.longestM >= 1.0);
const stagingObjs = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((z, k) =>
  mkInst({
    instanceId: `stg${k}`,
    assetId: 'OL3D-EQP-BLK-0001',
    transform: { positionM: [0.95, 0, z], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    instanceState: { attachmentSlot: 'staging' },
  }),
);
const laneStaging = benchFreeLanes([trackDone, ...stagingObjs], fp, archOf, {
  heldInstanceId: 'trk1',
});
check(
  'B5.14 vật khu chờ là vật cản làn (longest giảm)',
  laneStaging.longestM < laneEmpty.longestM,
);

// 9. Kẹp tâm máng ±0,60 m ở đường rơi tay.
const landing = resolveHandDropLanding(
  [trackDone],
  'trk1',
  [0.95, 0],
  archOf,
  fp,
);
check(
  'B5.15 tâm máng đáp tay kẹp ≤ 0,60 m',
  landing !== null && Math.abs(landing[0]) <= 0.6 + 1e-9,
);

console.log(`\nB5 fixture: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
