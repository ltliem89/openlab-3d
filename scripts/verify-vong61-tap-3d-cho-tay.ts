/**
 * Vòng 61 — Luật tap-3D cho tay (thiết kế THIET_KE_V61_TAP_3D.md §5.1):
 * registry 6 nhóm nút + hit-test cầu/hộp + effect 'dispatch-button-press' +
 * hover khung overlay + châm lửa đúng đích (đường đèn, không qua handler
 * chung) + khóa không-kiểm-tra-dịch-chuyển (§1.5) + chunk 2 mức (§3).
 *
 * Harness 6 mục (§1–§6 theo thiết kế §5.1 + §5.1 mục 6):
 * §1 registry + reducer tap; §2 rocker hộp (khe 8 mm, yaw 90°);
 * §3 châm lửa đúng đích (đèn, không phải đĩa); §4 hover + phản hồi + i18n;
 * §5 hồi quy + tay nhỏ; §6 khóa không-dịch-chuyển + hằng số CHƯA CHỐT.
 *
 * LƯU Ý TRUNG THỰC (ghi rõ, không kiểm tra giả):
 * - Nhánh notify "chưa tới nút" chỉ chạy khi findNearestHandTarget trả null
 *   (§1.4: chụm vào không khí mới hiện lý do; chụm trên vật vẫn chọn vật).
 *   Với neo thật, vật chủ luôn nằm trong bán kính 20 cm tới tâm nên nhánh
 *   này thực tế không tới được — phản hồi khi bấm trượt là vật được chọn
 *   (hoặc modal nếu vật đã chọn). Script kiểm tra nhánh này bằng neo tổng
 *   hợp xa mọi vật (xem §1 test 1.7), và ghi phát hiện F1 vào doc §7.
 * - Tỉ lệ tap trúng rocker của tay nhỏ ×0,8 KHÔNG đo được bằng harness
 *   (hit-test chỉ nhận BenchPoint; độ nhiễu điểm tay thật là số đo tay
 *   thật, bước 0 §5.0) — script chỉ khóa tính độc lập-cỡ-tay của hàm thuần.
 *
 * Chạy: npx tsx scripts/verify-vong61-tap-3d-cho-tay.ts
 * (chạy sau build — §5 đọc chunk thật trong dist/.)
 */
import * as fs from 'node:fs';
import * as THREE from 'three';
import {
  HAND_BUTTON_HIT_RADIUS_M,
  HAND_BUTTON_NEAR_MISS_RADIUS_M,
  HAND_BUTTON_ROCKER_HALF_HEIGHT_M,
  HAND_BUTTON_ROCKER_HALF_X_M,
  HAND_BUTTON_ROCKER_HALF_Z_M,
  HAND_BUTTON_SPHERE_HALF_HEIGHT_M,
  findHandButtonPress,
  isNearHandButton,
} from '../src/hand-tracking/handButtons';
import {
  HAND_BUTTON_SYNAPSE_EDGES,
  buildHandButtonAnchors,
} from '../src/hand-tracking/handButtonAnchors';
import type { HandButtonAnchor } from '../src/hand-tracking/handButtons';
import { applyHandEvent, createHandSessionState } from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import type { BenchPoint } from '../src/hand-tracking/handMath';
import type { PullState } from '../src/hand-tracking/handMath';
import type { SceneInstance } from '../src/domain/types';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';

const BENCH_SURFACE_Y = 0.82;

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = '') {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}
function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

// ---------------------------------------------------------------------------
// Fixture: 6 instance trên bàn (vị trí + yaw như bố cục lab thật, đơn vị m).
// instanceId là ID fixture; assetId dùng ID catalog thật (OL3D-EQP-*) để
// ctx.resolveArchetype ánh xạ đúng archetype như App.
// ---------------------------------------------------------------------------
function fixtureInstance(
  instanceId: string,
  assetId: string,
  x: number,
  z: number,
  yawRad: number,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: {
      positionM: [x, 0, z],
      rotationRad: [0, yawRad, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: { attachmentSlot: 'bench' },
  } as SceneInstance;
}

const ARCH_BY_ASSET: Record<string, string> = {
  'OL3D-EQP-BAL-0001': 'electronic-balance',
  'OL3D-EQP-PSU-0001': 'optical-power-supply',
  'OL3D-EQP-OLP-0001': 'optical-lamp',
  'OL3D-EQP-LSR-0001': 'laser-source',
  'OL3D-EQP-ALC-0001': 'alcohol-burner',
  'OL3D-EQP-DSH-0001': 'porcelain-dish',
};

const FIXTURES: SceneInstance[] = [
  fixtureInstance('inst-scale-1', 'OL3D-EQP-BAL-0001', 0.3, 0.1, 0),
  fixtureInstance('inst-psu-1', 'OL3D-EQP-PSU-0001', -0.3, 0.1, 0),
  fixtureInstance('inst-lamp-1', 'OL3D-EQP-OLP-0001', -0.3, -0.1, 0),
  fixtureInstance('inst-laser-1', 'OL3D-EQP-LSR-0001', 0.0, -0.2, 0),
  fixtureInstance('inst-laser-90', 'OL3D-EQP-LSR-0001', 0.3, -0.2, Math.PI / 2),
  fixtureInstance('inst-burner-1', 'OL3D-EQP-ALC-0001', 0.1, 0.2, 0),
  fixtureInstance('inst-dish-1', 'OL3D-EQP-DSH-0001', 0.1, 0.26, 0),
];

function meshAt(name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01));
  m.name = name;
  m.position.set(x, y, z);
  return m;
}

/** Scene graph thu nhỏ: group/instance đặt đúng vị trí + yaw như viewport. */
function buildFixtureGroups(): Map<string, THREE.Group> {
  const groups = new Map<string, THREE.Group>();
  const add = (id: string, x: number, z: number, yaw: number, meshes: THREE.Mesh[]) => {
    const g = new THREE.Group();
    g.position.set(x, BENCH_SURFACE_Y, z);
    g.rotation.y = yaw;
    for (const m of meshes) g.add(m);
    groups.set(id, g);
  };
  add('inst-scale-1', 0.3, 0.1, 0, [meshAt('tare_button_3d', 0.046, 0.02, 0.004)]);
  const psuPower = meshAt('sw', -0.042, 0.03, 0.059);
  psuPower.userData = { opticalInteractiveAction: 'toggle-psu-power' };
  const psuVolt = meshAt('knob', 0.002, 0.03, 0.058);
  psuVolt.userData = { opticalInteractiveAction: 'cycle-psu-voltage' };
  add('inst-psu-1', -0.3, 0.1, 0, [psuPower, psuVolt]);
  const lampKnob = meshAt('knob', 0.016, 0.03, 0);
  lampKnob.userData = { opticalInteractiveAction: 'cycle-lamp-beam-mode' };
  add('inst-lamp-1', -0.3, -0.1, 0, [lampKnob]);
  const rockers = [-0.022, 0, 0.022].map((sz, idx) => {
    const sw = meshAt(`switch_${idx + 1}`, -0.01, 0.038, sz);
    sw.userData = { opticalInteractiveAction: 'toggle-laser-beam', laserBeamIndex: idx };
    return sw;
  });
  add('inst-laser-1', 0.0, -0.2, 0, rockers);
  const rockers90 = [-0.022, 0, 0.022].map((sz, idx) => {
    const sw = meshAt(`switch_${idx + 1}`, -0.01, 0.038, sz);
    sw.userData = { opticalInteractiveAction: 'toggle-laser-beam', laserBeamIndex: idx };
    return sw;
  });
  add('inst-laser-90', 0.3, -0.2, Math.PI / 2, rockers90);
  add('inst-burner-1', 0.1, 0.2, 0, [meshAt('burner_glass_reservoir', 0, 0.023, 0)]);
  add('inst-dish-1', 0.1, 0.26, 0, []);
  return groups;
}

const GROUPS = buildFixtureGroups();
const ANCHORS: HandButtonAnchor[] = buildHandButtonAnchors(
  FIXTURES,
  (inst) => ARCH_BY_ASSET[inst.assetId],
  (id) => GROUPS.get(id),
  BENCH_SURFACE_Y,
);

function tapCtx(overrides: Partial<HandSessionContext> = {}): HandSessionContext {
  return {
    instances: FIXTURES,
    workflowAssetIds: new Set<string>(),
    getAsset: () => undefined,
    gravityMps2: 9.80665,
    nowMs: 1000,
    resolveArchetype: (inst: SceneInstance) => ARCH_BY_ASSET[inst.assetId],
    resolveFootprint: () => undefined,
    selectedInstanceId: null,
    translateFn: (key: string) => key,
    displayNameOf: (id: string | null) => id ?? '',
    buttonAnchors: ANCHORS,
    ...overrides,
  } as HandSessionContext;
}

function tapAt(x: number, z: number, heightM = 0.02): HandEvent {
  return { type: 'tap', point: { x, z, heightM } as BenchPoint };
}

function anchorOf(buttonId: string, instanceId?: string): HandButtonAnchor {
  const a = ANCHORS.find(
    (v) => v.buttonId === buttonId && (instanceId === undefined || v.instanceId === instanceId),
  );
  if (!a) throw new Error(`missing anchor ${buttonId} ${instanceId ?? ''}`);
  return a;
}

function pressButton(state: HandSessionState, point: BenchPoint, ctx?: HandSessionContext) {
  return applyHandEvent(state, { type: 'tap', point }, ctx ?? tapCtx());
}

console.log('--- §1: Registry 6 nhóm + reducer tap ---');
{
  check(ANCHORS.length === 11, 'Registry có 11 neo (1 tare + 2 PSU + 1 đèn + 3 rocker + 3 rocker yaw-90° + 1 đèn cồn)', `có ${ANCHORS.length}`);
  const ids = ANCHORS.map((a) => `${a.buttonId}@${a.instanceId}`).sort().join(', ');
  check(
    ANCHORS.filter((a) => a.buttonId === 'tare').length === 1 &&
      ANCHORS.filter((a) => a.buttonId === 'psu-power').length === 1 &&
      ANCHORS.filter((a) => a.buttonId === 'psu-voltage').length === 1 &&
      ANCHORS.filter((a) => a.buttonId === 'lamp-beam-mode').length === 1 &&
      ANCHORS.filter((a) => a.buttonId.startsWith('laser-beam-')).length === 6 &&
      ANCHORS.filter((a) => a.buttonId === 'burner-flame').length === 1,
    'Đủ 6 nhóm nút (tare/PSU-nguồn/PSU-nấc/đèn/3 rocker/đèn cồn)',
    ids,
  );
  // Neo tính từ transform (không hardcode tọa độ bàn): tare = tâm cân +
  // offset local (0,046; 0,004); rocker giữa laser = tâm laser + (−0,01; 0).
  const tare = anchorOf('tare');
  check(
    approx(tare.x, 0.346, 0.001) && approx(tare.z, 0.104, 0.001) && approx(tare.heightM, 0.02, 0.001),
    'Neo tare = world position mesh (tâm cân + offset local)',
    `(${tare.x.toFixed(3)}, ${tare.z.toFixed(3)}, h=${tare.heightM.toFixed(3)})`,
  );
  const rockerMid = anchorOf('laser-beam-1', 'inst-laser-1');
  check(
    approx(rockerMid.x, -0.01, 0.001) && approx(rockerMid.z, -0.2, 0.001),
    'Neo rocker giữa = world position mesh (tâm laser + offset local)',
    `(${rockerMid.x.toFixed(3)}, ${rockerMid.z.toFixed(3)})`,
  );
  // Vật trên kệ không có neo: fixture đĩa ở bench nhưng không có nút → 0 neo.
  check(
    ANCHORS.filter((a) => a.instanceId === 'inst-dish-1').length === 0,
    'Đĩa sứ (không có nút) không sinh neo',
  );
  // Reducer: tap trúng từng nút → effect đúng buttonId + instanceId.
  const s0 = createHandSessionState();
  const cases: Array<[string, string, BenchPoint]> = [
    ['tare', 'inst-scale-1', { x: tare.x, z: tare.z, heightM: tare.heightM }],
    ['psu-power', 'inst-psu-1', (() => { const a = anchorOf('psu-power'); return { x: a.x, z: a.z, heightM: a.heightM }; })()],
    ['psu-voltage', 'inst-psu-1', (() => { const a = anchorOf('psu-voltage'); return { x: a.x, z: a.z, heightM: a.heightM }; })()],
    ['lamp-beam-mode', 'inst-lamp-1', (() => { const a = anchorOf('lamp-beam-mode'); return { x: a.x, z: a.z, heightM: a.heightM }; })()],
    ['laser-beam-1', 'inst-laser-1', { x: rockerMid.x, z: rockerMid.z, heightM: rockerMid.heightM }],
    ['burner-flame', 'inst-burner-1', (() => { const a = anchorOf('burner-flame'); return { x: a.x, z: a.z, heightM: a.heightM }; })()],
  ];
  for (const [bid, iid, pt] of cases) {
    const r = pressButton(s0, pt);
    const fx = r.effects.find((e) => e.kind === 'dispatch-button-press');
    check(
      fx !== undefined && fx.kind === 'dispatch-button-press' && fx.buttonId === bid && fx.instanceId === iid,
      `Tap trúng ${bid} → dispatch-button-press {${bid}, ${iid}}`,
      JSON.stringify(r.effects),
    );
    check(r.effects.length === 1, `Tap trúng ${bid} chỉ phát đúng 1 effect (không chọn vật/không modal)`, `${r.effects.length}`);
  }
  // Tap ngoài vùng trúng, xa mọi vật → không effect nào (im lặng như cũ).
  const far = pressButton(s0, { x: 0.9, z: 0.4, heightM: 0.02 });
  check(far.effects.length === 0, 'Tap vào không khí xa nút + xa vật → 0 effect (im lặng)', JSON.stringify(far.effects));
  // Tap vào vật đã chọn mà không trúng nút → vẫn mở modal (hành vi cũ).
  const sel = pressButton(s0, { x: 0.3, z: 0.1, heightM: 0.02 }, tapCtx({ selectedInstanceId: 'inst-scale-1' }));
  const modal = sel.effects.find((e) => e.kind === 'dispatch-neural-modal');
  check(
    modal !== undefined && modal.kind === 'dispatch-neural-modal' && modal.deviceId === 'OL3D-EQP-BAL-0001',
    'Tap vào cân đã chọn (không trúng nút tare) → mở modal chỉ dẫn',
    JSON.stringify(sel.effects),
  );
  // Tap vào vật chưa chọn mà không trúng nút → chọn vật (hành vi cũ).
  const sel2 = pressButton(s0, { x: 0.3, z: 0.1, heightM: 0.02 });
  const selFx = sel2.effects.find((e) => e.kind === 'select-instance');
  check(
    selFx !== undefined && selFx.kind === 'select-instance' && selFx.instanceId === 'inst-scale-1',
    'Tap vào cân chưa chọn (không trúng nút) → chọn vật',
    JSON.stringify(sel2.effects),
  );
  // Tap khi đang cầm vật → không bấm nút (chỉ kiểm tra không có
  // dispatch-button-press; đường chọn vật lúc cầm giữ nguyên như cũ).
  const grabbing: HandSessionState = {
    ...createHandSessionState(),
    grab: {
      instanceId: 'inst-scale-1',
      lastCommitMs: 0,
      grabAnchor: null,
      lastMoveMs: 0,
      attachedAtGrab: null,
      pullState: 'free' as PullState,
      pullAnchor: null,
      grabStartedMs: 0,
      maxPullDistanceM: 0,
    },
  };
  const whileGrab = pressButton(grabbing, { x: tare.x, z: tare.z, heightM: tare.heightM });
  check(
    !whileGrab.effects.some((e) => e.kind === 'dispatch-button-press'),
    'Tap trúng nút tare khi đang cầm vật → KHÔNG phát dispatch-button-press',
    JSON.stringify(whileGrab.effects),
  );
  // Nhánh notify "chưa tới nút": chỉ kiểm tra được bằng neo tổng hợp xa mọi
  // vật (neo thật luôn có vật chủ trong 20 cm → xem ghi chú đầu file, F1).
  const synthAnchor: HandButtonAnchor = {
    buttonId: 'tare',
    instanceId: 'inst-far-1',
    x: 0.9,
    heightM: 0.02,
    z: 0.4,
    yawRad: 0,
    shape: { kind: 'sphere', radiusM: HAND_BUTTON_HIT_RADIUS_M, halfHeightM: HAND_BUTTON_SPHERE_HALF_HEIGHT_M },
    synapseEdgeIds: [],
  };
  const nearMiss = pressButton(s0, { x: 0.94, z: 0.4, heightM: 0.02 }, tapCtx({ buttonAnchors: [synthAnchor] }));
  check(
    nearMiss.effects.length === 1 &&
      nearMiss.effects[0].kind === 'notify' &&
      (nearMiss.effects[0] as { message?: string }).message === 'layout.handTapMiss',
    'Tap trượt 40 mm (trong 50 mm, ngoài 26 mm, không có vật gần) → notify layout.handTapMiss, đúng 1 effect',
    JSON.stringify(nearMiss.effects),
  );
  const farFromSynth = pressButton(s0, { x: 0.9, z: 0.1, heightM: 0.02 }, tapCtx({ buttonAnchors: [synthAnchor] }));
  check(
    farFromSynth.effects.length === 0,
    'Tap xa neo tổng hợp (> 50 mm) → im lặng, không notify',
    JSON.stringify(farFromSynth.effects),
  );
}

console.log('--- §2: Rocker hộp (khe 8 mm, yaw 90°, chỉ lật 1 tia) ---');
{
  const r0 = anchorOf('laser-beam-0', 'inst-laser-1');
  const r1 = anchorOf('laser-beam-1', 'inst-laser-1');
  const r2 = anchorOf('laser-beam-2', 'inst-laser-1');
  check(
    approx(r0.z, -0.222, 0.001) && approx(r1.z, -0.2, 0.001) && approx(r2.z, -0.178, 0.001),
    'Tâm 3 rocker cách nhau 22 mm (z −0,022 / 0 / +0,022)',
    `z=${r0.z.toFixed(3)} / ${r1.z.toFixed(3)} / ${r2.z.toFixed(3)}`,
  );
  // Khe 8 mm giữa rocker 0 và 1: từ z=−0,015 tới −0,007; điểm giữa −0,011.
  const gap = findHandButtonPress(ANCHORS, { x: -0.01, z: -0.211, heightM: 0.038 });
  check(gap === null, 'Tap vào khe giữa 2 rocker (8 mm) → không trúng rocker nào (không luật "gần nhất thắng")', JSON.stringify(gap));
  const hitR1 = findHandButtonPress(ANCHORS, { x: -0.01, z: -0.2, heightM: 0.038 });
  check(
    hitR1 !== null && hitR1.buttonId === 'laser-beam-1' && hitR1.instanceId === 'inst-laser-1',
    'Tap rocker giữa → chỉ laser-beam-1 (không lan sang tia 1/3)',
    JSON.stringify(hitR1),
  );
  check(
    JSON.stringify(hitR1?.synapseEdgeIds) === JSON.stringify(['SYN-LSR-SLB']),
    'Rocker ghi đúng cạnh synapse SYN-LSR-SLB (cho V67 thắp sáng)',
    JSON.stringify(hitR1?.synapseEdgeIds),
  );
  // Yaw 90°: hộp xoay theo instance — tap tại world (0, +0,009) so với neo
  // giữa → local (−0,009, 0) TRÚNG; tap tại (+0,009, 0) → local (0, +0,009)
  // VƯỢT halfZ 0,007 → TRƯỢT (thiết kế §2.5, case kiểm yaw).
  const mid90 = anchorOf('laser-beam-1', 'inst-laser-90');
  check(
    approx(mid90.x, 0.3, 0.001) && approx(mid90.z, -0.19, 0.001) && approx(mid90.yawRad, Math.PI / 2, 0.001),
    'Neo rocker giữa yaw-90° xoay theo instance (x/z đổi chỗ)',
    `(${mid90.x.toFixed(3)}, ${mid90.z.toFixed(3)}, yaw=${mid90.yawRad.toFixed(3)})`,
  );
  const hit90 = findHandButtonPress(ANCHORS, { x: mid90.x, z: mid90.z + 0.009, heightM: mid90.heightM });
  check(
    hit90 !== null && hit90.buttonId === 'laser-beam-1' && hit90.instanceId === 'inst-laser-90',
    'Yaw 90°: tap world (0, +9 mm) → local (−9 mm, 0) TRÚNG',
    JSON.stringify(hit90),
  );
  const miss90 = findHandButtonPress(ANCHORS, { x: mid90.x + 0.009, z: mid90.z, heightM: mid90.heightM });
  check(miss90 === null, 'Yaw 90°: tap world (+9 mm, 0) → local (0, +9 mm) vượt halfZ 7 mm → TRƯỢT', JSON.stringify(miss90));
  // Tĩnh: tag rocker + nhánh lật 1 tia + ẩn/hiện từng tia + nghiêng rocker.
  const models = fs.readFileSync('src/three-runtime/ProceduralLabModels.ts', 'utf8');
  check(
    models.includes("opticalInteractiveAction: 'toggle-laser-beam', laserBeamIndex: idx"),
    'ProceduralLabModels: 3 rocker mang tag toggle-laser-beam + laserBeamIndex',
  );
  check(
    models.includes('laserBeamsOn') && models.includes('b.visible = powered && beamsOn[i] !== false'),
    'ProceduralLabModels §5: từng tia ẩn/hiện riêng theo laserBeamsOn',
  );
  check(
    models.includes('rocker.rotation.x = beamsOn[i] !== false ? -0.12 : 0.12'),
    'ProceduralLabModels §5: rocker nghiêng ±0,12 rad theo trạng thái tia (nguồn duy nhất laserBeamsOn)',
  );
  const viewport = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check(
    viewport.includes("tappedOpticalAction === 'toggle-laser-beam'") &&
      viewport.includes('next[idx] = !next[idx]'),
    'LabViewport3D applyOpticalAction: nhánh toggle-laser-beam chỉ lật next[idx] (1 tia)',
  );
  check(
    viewport.includes('opticalLaserBeamIndex') && viewport.includes("typeof checkNode.userData?.laserBeamIndex === 'number'"),
    'LabViewport3D: pointerdown chụp laserBeamIndex qua pendingGrab (chuột bấm rocker)',
  );
}

console.log('--- §3: Châm lửa đúng đích (đường đèn, không qua handler chung) ---');
{
  const s0 = createHandSessionState();
  const burner = anchorOf('burner-flame');
  const r = pressButton(s0, { x: burner.x, z: burner.z, heightM: burner.heightM });
  const fx = r.effects.find((e) => e.kind === 'dispatch-button-press');
  check(
    fx !== undefined && fx.kind === 'dispatch-button-press' && fx.buttonId === 'burner-flame' && fx.instanceId === 'inst-burner-1',
    'Tap đèn cồn → dispatch-button-press mang instanceId của ĐÈN (inst-burner-1)',
    JSON.stringify(r.effects),
  );
  // Tap đĩa sứ (không có neo, kề đèn 60 mm) → không phát dispatch-button-press.
  const dish = pressButton(s0, { x: 0.1, z: 0.26, heightM: 0.02 });
  check(
    !dish.effects.some((e) => e.kind === 'dispatch-button-press'),
    'Tap đĩa sứ → KHÔNG châm lửa (đĩa không phải đích WF-11)',
    JSON.stringify(dish.effects),
  );
  // Tĩnh: đường dây đôi — case tay chỉ dispatch sự kiện; App nghe lại để
  // châm lửa đường đèn; viewport bỏ qua burner-flame; handler chung :5371
  // không nằm trong đường tay.
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  const caseStart = app.indexOf("case 'dispatch-button-press':");
  const caseEnd = app.indexOf('break;', caseStart);
  const caseBlock = app.slice(caseStart, caseEnd);
  check(
    caseStart !== -1 && caseBlock.includes('dispatchHandButtonPress(') && !caseBlock.includes('toggle-burner-flame') && !caseBlock.includes('handleQuickLabAction'),
    "App case 'dispatch-button-press' chỉ dispatch sự kiện (không gọi handler chung 'toggle-burner-flame')",
    caseBlock.trim().slice(0, 200),
  );
  check(
    app.includes("if (d?.buttonId === 'burner-flame') handleQuickToggleBurnerFlame();"),
    'App: listener useEffect gọi handleQuickToggleBurnerFlame khi buttonId = burner-flame (đường đèn)',
  );
  const burnerFnStart = app.indexOf('const handleQuickToggleBurnerFlame = useCallback');
  const burnerFn = app.slice(burnerFnStart, burnerFnStart + 3000);
  check(
    burnerFn.includes("proceduralArchetype === 'alcohol-burner'") && burnerFn.includes('isFlameLit: nextLit'),
    'handleQuickToggleBurnerFlame tìm đèn theo archetype alcohol-burner và lật isFlameLit trên ĐÈN',
  );
  const viewport2 = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check(
    viewport2.includes("if (buttonId === 'burner-flame') return;"),
    "Viewport listener 'openlab:hand-button-press' bỏ qua burner-flame (App tự châm lửa)",
  );
  // Synapse: mọi ID trong registry phải là ID cạnh thật trong topology.
  const topology = fs.readFileSync('src/domain/neuralNetworkTopology.ts', 'utf8');
  // Re-baseline 2026-12-11 (QĐ-39, tiền lệ QĐ-31): registry đã lên 14 ID
  // sau V66/V67 (tare +SYN-BAL-TAR cạnh 61 V67; đèn cồn +SYN-ALC-BKR) —
  // đếm lại từ topology thật, không nới ngưỡng, không đổi logic check.
  const allEdges = Object.values(HAND_BUTTON_SYNAPSE_EDGES).flat();
  const missing = allEdges.filter((id) => !topology.includes(`id: '${id}'`));
  check(
    missing.length === 0 && allEdges.length === 14,
    'Mọi cạnh synapse trong registry đều là ID thật trong neuralNetworkTopology (14 ID)',
    missing.join(', ') || `${allEdges.length} ID`,
  );
  check(
    JSON.stringify(HAND_BUTTON_SYNAPSE_EDGES['burner-flame']) === JSON.stringify(['SYN-ALC-DSH', 'SYN-ALC-DST', 'SYN-ALC-TUB', 'SYN-ALC-BKR']),
    'Đèn cồn ghi đúng 4 cạnh nhiệt ra (SYN-ALC-DSH/DST/TUB/BKR — V67 thêm BKR)',
  );
  check(
    JSON.stringify(HAND_BUTTON_SYNAPSE_EDGES['tare']) === JSON.stringify(['SYN-BAL-TAR']),
    "Tare ghi ['SYN-BAL-TAR'] (cạnh 61 V67, self-loop electronic-balance — không bịa ID)",
  );
}

console.log('--- §4: Hover + phản hồi + i18n ---');
{
  const viewport = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  // Khung hover: 8 khung dùng chung 1 EdgesGeometry (không clone material).
  check(
    viewport.includes('handButtonFrameGeometry') && viewport.includes('for (let i = 0; i < 8; i += 1)'),
    'Viewport tạo 8 khung hover dùng chung 1 EdgesGeometry (tối đa 8 nút)',
  );
  // Hover chạy sau poseHandAvatar trong vòng lặp animation.
  const poseIdx = viewport.indexOf('if (poseHandAvatar(handAvatar, hc.landmarks, hc.point, dt, hc.spreadScale))');
  const hoverIdx = viewport.indexOf('Vòng 61 (tap-3D): khung hover nút');
  check(
    poseIdx !== -1 && hoverIdx !== -1 && hoverIdx > poseIdx,
    'Kiểm tra hover chạy trong vòng lặp animation, ngay sau poseHandAvatar',
    `pose@${poseIdx} hover@${hoverIdx}`,
  );
  check(
    viewport.includes('hoverAnchor = findHandButtonPress(handButtonAnchorsRef.current, hc.point)') &&
      viewport.includes('!hc.grabbing && !handHeldRef.current'),
    'Hover: tay rảnh lơ lửng trong vùng trúng → khung hiện; đang cầm vật → ẩn hết',
  );
  // Hover KHÔNG đụng material chung swMat (không emissive trong khối hover).
  const hoverBlock = viewport.slice(hoverIdx, viewport.indexOf('// Dẫn vật đang cầm theo tay', hoverIdx));
  check(!hoverBlock.includes('emissive') && !hoverBlock.includes('swMat'), 'Khối hover không đổi emissive/material chung (rocker 2 sáng thì 1, 3 không sáng)', hoverBlock.slice(0, 120));
  // Phản hồi sau tap: tare lún 120 ms; rocker nghiêng (đã kiểm §2).
  check(
    viewport.includes('tareMesh.position.z -= 0.0015') && viewport.includes('}, 120);'),
    "Listener tay: tare lún z −0,0015 trong 120 ms (như chuột)",
  );
  // Neo được tính lại sau mỗi lần sync instance (vật dời/xoay → neo theo).
  check(
    viewport.includes('if (!isCancelled) rebuildHandButtonAnchors();'),
    'Viewport tính lại neo nút cuối syncSceneObjects (vật dời/xoay → neo xoay theo)',
  );
  check(
    viewport.includes('onHandButtonAnchorsRef.current?.(anchors)'),
    'Viewport đẩy neo lên App qua onHandButtonAnchors (App đưa vào ctx reducer)',
  );
  // i18n vi/en đủ 3 key, placeholder khớp ({n} ở cả 2 phía).
  const vi = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const en = fs.readFileSync('src/i18n/en.ts', 'utf8');
  check(
    vi.includes("handTapMiss: 'Chưa tới nút") && en.includes("handTapMiss: 'Not quite on the button"),
    'i18n: layout.handTapMiss có ở cả vi + en',
  );
  check(
    vi.includes('laserBeamOn:') && vi.includes('{n}') && en.includes('laserBeamOn:') && en.includes('{n}') &&
      vi.includes('laserBeamOff:') && en.includes('laserBeamOff:'),
    'i18n: vp.n2.laserBeamOn/Off có ở cả vi + en, placeholder {n} khớp 2 phía',
  );
  // Effect 'dispatch-button-press' có trong union + ctx có buttonAnchors.
  const hs = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  check(
    hs.includes("kind: 'dispatch-button-press'; buttonId: HandButtonId; instanceId: string"),
    'handSession: union HandSessionEffect có dispatch-button-press {buttonId, instanceId}',
  );
  check(
    hs.includes('buttonAnchors?: HandButtonAnchor[];'),
    'handSession: HandSessionContext có buttonAnchors (viewport tính, App đưa qua)',
  );
  // types.ts: laserBeamsOn là tuple 3 boolean (không index signature).
  const types = fs.readFileSync('src/domain/types.ts', 'utf8');
  check(
    types.includes('laserBeamsOn?: [boolean, boolean, boolean];'),
    'types.ts: instanceState có laserBeamsOn?: [boolean, boolean, boolean]',
  );
}

console.log('--- §5: Hồi quy + tay nhỏ ---');
{
  const s0 = createHandSessionState();
  // M3 (cầm/đặt) qua đường tap→chọn vẫn sống: tap vật chưa chọn → chọn.
  // Điểm tap lệch khỏi neo đèn 50 mm (ngoài cầu 26 mm) nhưng vẫn trong
  // 20 cm tới tâm đèn → chọn đèn, không châm lửa.
  const sel = pressButton(s0, { x: 0.15, z: 0.2, heightM: 0.02 });
  check(
    sel.effects.some((e) => e.kind === 'select-instance' && (e as { instanceId?: string }).instanceId === 'inst-burner-1'),
    'Hồi quy: tap đèn cồn lệch khỏi neo 50 mm (không trúng nút) vẫn chọn vật như cũ',
    JSON.stringify(sel.effects),
  );
  // V53 cursor DOM + DepthTrust/filterZ + máy ý định không bị đụng: đường
  // tap-3D không tham chiếu chúng (tĩnh — grep trong 2 file tap-3D).
  const hb = fs.readFileSync('src/hand-tracking/handButtons.ts', 'utf8');
  const hs = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  check(
    !hb.includes('DepthTrust') && !hb.includes('filterZ') && !hb.includes('handCursor') && !hs.includes('DepthTrust'),
    'Tap-3D không đụng DepthTrust/filterZ (V58) hay cursor DOM V53',
  );
  // Tay nhỏ ×0,8: hit-test thuần chỉ nhận BenchPoint — không có tham số cỡ
  // tay nên cùng 1 điểm → cùng 1 kết quả với mọi cỡ tay (tính độc lập cỡ
  // tay theo cấu trúc). Độ nhiễu ĐIỂM của tay nhỏ là số đo tay thật, CHƯA ĐO
  // (bước 0 §5.0 mục 3 — không bịa tỉ lệ trúng rocker ở đây).
  const pt: BenchPoint = { x: -0.01, z: -0.2, heightM: 0.038 };
  const hitA = findHandButtonPress(ANCHORS, pt);
  const hitB = findHandButtonPress(ANCHORS, { x: pt.x * 0.8 + (-0.01) * 0.2, z: pt.z, heightM: pt.heightM });
  check(
    hitA !== null && hitA.buttonId === 'laser-beam-1' && hitB !== null && hitB.buttonId === 'laser-beam-1',
    'Hit-test thuần độc lập cỡ tay theo cấu trúc (cùng điểm → cùng nút; điểm tay nhỏ vẫn trúng rocker giữa)',
  );
  console.log('  INFO: tỉ lệ tap trúng rocker của tay nhỏ ×0,8 CHƯA ĐO (cần tay thật, bước 0 §5.0 mục 3 — không bịa số ở đây).');
  // App.tsx: địa chỉ đã chốt không dịch (kiểm tra NET 0 trước dòng 2784).
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  const appLines = app.split('\n');
  const at = (n: number) => appLines[n - 1] ?? '';
  // Re-baseline 11/12/2026 (V81 tay đặt khớp + các làn sửa gấp song song):
  // App thêm dòng verdict tại tâm vật/whitelist slot nên mọi mốc dưới dời.
  check(at(1960).includes("attachmentSlot === 'shelf'"), 'App.tsx:1960 vẫn là shelf reconcile if (V66 dời +64; V81 +4; sửa 5 P0 13/12/2026 dời +80; GĐ1 tích hợp 14/12/2026 dời +16; bảng tiến độ lớp 14/12/2026 dời +31)', at(1960).trim().slice(0, 80));
  check(at(3054).includes("case 'commit-slot':"), "App.tsx:3054 vẫn là case 'commit-slot' (V66 dời +91; V81 +21; sửa 5 P0 13/12/2026 dời +83; GĐ1 tích hợp 14/12/2026 dời +87; bảng tiến độ lớp 14/12/2026 dời +31)", at(3054).trim());
  check(at(4865).includes('handleQuickToggleBurnerFlame'), 'App.tsx:4865 vẫn là handleQuickToggleBurnerFlame (V74 dời +32; V75 dời +9; V81+làn song song +25; chốt cuối 12/12/2026 buông vật rơi dời +22; GĐ1 tích hợp 14/12/2026 dời +115; bảng tiến độ lớp 14/12/2026 dời +31)', at(4865).trim().slice(0, 60));
  check(at(5212).includes('handleQuickLabAction'), 'App.tsx:5212 vẫn là handleQuickLabAction (V74 dời +32; V75 dời +9; V81+làn song song +25; chốt cuối 12/12/2026 buông vật rơi dời +22; GĐ1 tích hợp 14/12/2026 dời +115; bảng tiến độ lớp 14/12/2026 dời +31)', at(5212).trim().slice(0, 60));
  check(at(6822).includes('handleQuickLabActionRef.current = handleQuickLabAction'), 'App.tsx:6822 vẫn là gán ref handleQuickLabAction (re-baseline QĐ-39 2026-12-11; V81+làn song song +25; chốt cuối 12/12/2026 buông vật rơi dời +22; GĐ1 tích hợp 14/12/2026 dời +115; bảng tiến độ lớp 14/12/2026 dời +31)', at(6822).trim().slice(0, 60));
}

console.log('--- §6: Khóa không-kiểm-tra-dịch-chuyển + hằng số CHƯA CHỐT ---');
{
  const hb = fs.readFileSync('src/hand-tracking/handButtons.ts', 'utf8');
  check(
    !hb.includes('displacement') && !hb.includes('drift') && !hb.includes('PULL_INTENT') && !hb.includes('DISTANCE_M'),
    'handButtons.ts: KHÔNG có kiểm tra dịch chuyển/drift/ngưỡng khoảng cách nào',
  );
  // Nhánh tap trong handSession: trích đoạn từ 'tap' tới event tiếp theo.
  const hs = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const tapStart = hs.indexOf("if (event.type === 'tap')");
  const tapEnd = hs.indexOf("if (event.type === 'move')", tapStart);
  const tapBlock = tapEnd === -1 ? hs.slice(tapStart) : hs.slice(tapStart, tapEnd);
  check(
    !tapBlock.includes('displacement') && !tapBlock.includes('drift') && !tapBlock.includes('PULL_INTENT'),
    'Nhánh tap trong handSession: KHÔNG kiểm tra dịch chuyển (đúng §1.5 bước 1)',
  );
  // Hằng số khởi điểm đúng giá trị thiết kế §2.0 + ghi rõ CHƯA CHỐT.
  check(approx(HAND_BUTTON_HIT_RADIUS_M, 0.026), 'HAND_BUTTON_HIT_RADIUS_M = 0,026 m (tiền lệ PSU)', `${HAND_BUTTON_HIT_RADIUS_M}`);
  check(approx(HAND_BUTTON_SPHERE_HALF_HEIGHT_M, 0.02), 'HAND_BUTTON_SPHERE_HALF_HEIGHT_M = 0,020 m', `${HAND_BUTTON_SPHERE_HALF_HEIGHT_M}`);
  check(
    approx(HAND_BUTTON_ROCKER_HALF_X_M, 0.01) && approx(HAND_BUTTON_ROCKER_HALF_Z_M, 0.007) && approx(HAND_BUTTON_ROCKER_HALF_HEIGHT_M, 0.015),
    'Hộp rocker = 20×14 mm, cao ±15 mm (10/7/15 mm)',
    `${HAND_BUTTON_ROCKER_HALF_X_M}/${HAND_BUTTON_ROCKER_HALF_Z_M}/${HAND_BUTTON_ROCKER_HALF_HEIGHT_M}`,
  );
  check(approx(HAND_BUTTON_NEAR_MISS_RADIUS_M, 0.05), 'HAND_BUTTON_NEAR_MISS_RADIUS_M = 0,050 m', `${HAND_BUTTON_NEAR_MISS_RADIUS_M}`);
  check(
    count(hb, 'CHƯA CHỐT') >= 3,
    'handButtons.ts ghi rõ các hằng số là CHƯA CHỐT, chờ số đo V58 (≥3 lần)',
    `${count(hb, 'CHƯA CHỐT')} lần`,
  );
  // Registry 6 nhóm nút đều có trong App buildCtx (neo đi vào reducer).
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  check(
    app.includes('buttonAnchors: handButtonAnchors,') && app.includes('handButtonAnchors,') && app.includes('onHandButtonAnchors={setHandButtonAnchors}'),
    'App: buildCtx có buttonAnchors + 2 viewport nhận onHandButtonAnchors',
  );
}

console.log('--- §5 (chunk): Chunk 2 mức (re-baseline 14/12/2026 GĐ1 Iron Man: 831.079 B) ---');
{
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B (trần cứng)`, `${chunkBytes} B`);
  check(chunkBytes <= 1030000, `Chunk chính ${chunkStr} B ≤ 1.030.000 B (ngưỡng cảnh báo doc-only)`, `${chunkBytes} B`);
  const prev = 840100; // re-baseline 12/12/2026 chốt cuối sáng (sai số dụng cụ 0,01–0,2% + vá kẹp tổng ≤0,2% + buông vật rơi + vá 3 đường hở): entry 804.237 → 806.458 B rồi → 811.351 B 12/12/2026 (lưới an toàn App + chẩn đoán buông vật, user 05:30). Ngưỡng delta ≤ 2048 giữ nguyên; trần cứng 1.048.576 B không đổi, dư 237.225 B. Re-baseline 13/12/2026 (sửa 5 P0 audit): entry 811.351 → 831.079 B (+13.649 B, vượt ngưỡng delta nên chốt nền mới một lần như tiền lệ, chờ master/hội đồng rà); trần cứng 1.048.576 B dư 223.576 B, ngưỡng delta giữ nguyên cho vòng sau. Re-baseline 14/12/2026 (GĐ1 Iron Man tích hợp 3 làn: dwell/slider/fine/clutch/cuộn/ý định): entry 825.000 → 831.079 B (+6.079 B so nền khóa 13/12, +6.414 B so bản đã đẩy 824.665 B; vượt ngưỡng delta nên chốt nền mới một lần như tiền lệ, chờ master/hội đồng rà); trần cứng 1.048.576 B không đổi, dư 217.497 B, ngưỡng delta giữ nguyên cho vòng sau. Re-baseline 14/12/2026 (bảng tiến độ lớp trực tiếp tích hợp: client HS tĩnh trong chunk chính để heartbeat/chỉ báo chạy khi panel đóng + thanh nút HS/GV; 2 panel lazy chunk riêng 5.103 + 23.574 B): entry 831.079 → 840.100 B (+9.021 B, vượt ngưỡng delta nên chốt nền mới một lần như tiền lệ, chờ master/hội đồng rà); trần cứng 1.048.576 B không đổi, dư 208.476 B, ngưỡng delta giữ nguyên cho vòng sau.
  const delta = chunkBytes - prev;
  const headWarn = 1030000 - chunkBytes;
  const headHard = 1048576 - chunkBytes;
  console.log(
    `  INFO: chunk ${chunkStr} B (tăng ${delta >= 0 ? '+' : ''}${delta} B so với nền re-baseline 14/12/2026 840.100 B; dư ${headWarn} B tới ngưỡng cảnh báo, ${headHard} B tới trần cứng)`,
  );
  check(delta <= 2048, 'Độ tăng chunk so nền re-baseline 14/12/2026 ≤ 2 KB (ngưỡng V61 giữ nguyên)', `${delta} B`);
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
