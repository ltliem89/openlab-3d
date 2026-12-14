/**
 * Vòng 68 — WF-01 b.1/b.2: nút nguồn cân thật + guard cân bằng tay.
 * Gói: ket-qua/V68-GOI-CODE.md (ĐẠT) + bảng bước 0 V68 (master ĐẠT 0 lỗi).
 *
 * §1 Guard b.1 thuần: PSU bật không cân → s1a; BAL tắt/undefined → s1b;
 *    BAL bật → s1c; BAL tắt + PSU bật → vẫn s1b (guard dùng BAL).
 * §2 Guard b.2 + compass8Vi: test khóa cốc trên bàn + quả 50 g trên đĩa
 *    (rawMass = 50) → FAIL s2e; dock đúng cân + mass > 10 → s2c; dock +
 *    mass ≤ 10 → s2e câu phụ; dock đĩa cân khác → s2e; thiếu BKR → s2d;
 *    thiếu BAL → s2a; compass 8/8; cân xoay 90° khoảng cách khớp tâm
 *    đĩa reconcile (0,02 m); F-X2: catalog 96 g, công thức không ghi cứng số (re-baseline 11/12/2026).
 * §3 Nút nguồn: registry neo balance-power từ mesh power_button_3d
 *    (buildHandButtonAnchors thật + THREE), synapse [], cầu r = 0,026 m;
 *    tap reducer trúng neo → dispatch-button-press; tap khi đang cầm vật
 *    → không dispatch (luật V61); mesh trong ProceduralLabModels ở cột
 *    phải trên tare (M0-2 ảnh Scout); viewport: nhánh tay + powerHit
 *    chuột + hover + toggleBalancePower ghi isPoweredOn (khóa nguồn —
 *    hàm nằm trong React component, không import được; lật trạng thái
 *    đo thật qua guard §1 + reducer §3).
 * §4 LCD + tare: LCD tối khi tắt (khóa nguồn: powered ? resp : '' +
 *    reset settling); loadcell thật: settling tại t = 0 chưa ổn định,
 *    t lớn ổn định (reset có ý nghĩa đo được); lún đĩa không đổi; guard
 *    b.3 hồi quy; tare khi tắt vẫn trừ bì (hiện trạng — câu hỏi mở gói
 *    §6, ghi nhận không gating).
 * §5 Rót tay + bộ đếm chuột: attribute pour-to-beaker đúng 1 chỗ, key
 *    phân biệt 15 → 52 (re-baseline Lane 4: đếm thật toàn src/); defaultPourAmt = 20 đọc từ App; guard b.4:
 *    cốc 20 ml → pass, 10 ml → fail; checkHandRedock vẫn 3 slot, không
 *    'pour-liquid'; bộ đếm chuột: session reset về 0, canvas-drag tính
 *    can thiệp, camera-orbit không tính (định nghĩa V64, M0-4).
 * §6 i18n + chunk: key mới s2d/s2e ({p0}/{p1})/vp.d.powerBtn/
 *    vp.n2.balPowerOn/Off đủ vi/en, s2b giữ entry; chunk chính đọc
 *    dist < trần cứng 1.048.576 B + ghi tổng JS (chạy build trước).
 *
 * Chưa đo ở script này (ghi rõ): tay thật M8-WF01/PWR-HAND/POUR-HAND +
 * lớp học (§4.2 gói), chuột bấm mesh thật 5/5 (PWR-MOUSE), thiết lập
 * chuẩn M8 trên scene thật (M0-3 — script chỉ khóa số học rót/guard),
 * bán kính tap cuối (chờ V58).
 *
 * Chạy: npx vite build && npx tsx scripts/verify-vong68-wf01-b1.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import { EXPERIMENT_WORKFLOWS, compass8Vi } from '../src/experiments/ExperimentWorkflows';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import {
  HAND_BUTTON_HIT_RADIUS_M,
  findHandButtonPress,
} from '../src/hand-tracking/handButtons';
import {
  HAND_BUTTON_SYNAPSE_EDGES,
  buildHandButtonAnchors,
} from '../src/hand-tracking/handButtonAnchors';
import type { HandButtonAnchor } from '../src/hand-tracking/handButtons';
import { applyHandEvent, createHandSessionState } from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import type { BenchPoint, PullState } from '../src/hand-tracking/handMath';
import {
  getCameraOrbitCount,
  getMouseInterventionCount,
  getMouseInterventionSession,
  recordMouseIntervention,
  startMouseInterventionSession,
} from '../src/experiments/mouseIntervention';
import { IsoGUMMetrologyEngine } from '../src/core-physics/IsoGUMMetrologyEngine';
import type { SceneInstance } from '../src/domain/types';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import { ensureEnTableLoaded, ensureViTableLoaded } from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
const count = (hay: string, needle: string) => hay.split(needle).length - 1;

// ---------------------------------------------------------------- fixture
let seq = 0;
function mkInst(
  assetId: string,
  state: Record<string, unknown> = {},
  pos: [number, number, number] = [0, 0, 0],
  rotY = 0,
): SceneInstance {
  seq++;
  return {
    instanceId: `inst-v68-${seq}`,
    assetId,
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, rotY, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: { attachmentSlot: 'bench', ...state },
  } as SceneInstance;
}
const wf01 = EXPERIMENT_WORKFLOWS['WF-01'];
const guardOf = (stepId: string) => wf01.steps.find((s) => s.stepId === stepId)!.validationGuard;
const g1 = guardOf('WF01-STEP-01');
const g2 = guardOf('WF01-STEP-02');
const g3 = guardOf('WF01-STEP-03');
const g4 = guardOf('WF01-STEP-04');
const BAL = 'OL3D-EQP-BAL-0001';
const BKR = 'OL3D-EQP-BKR-0001';
const PSU = 'OL3D-EQP-PSU-0001';

// ------------------------------------------------------------------- §1 b.1
console.log('--- §1: Guard b.1 (chỉ BAL + isPoweredOn === true) ---');
{
  const psuOn = mkInst(PSU, { isPoweredOn: true });
  const r1 = g1([psuOn]);
  check(!r1.isPassed && r1.reasonKey === 'guard.wf01.s1a', 'PSU đang bật, không có BAL → fail s1a', JSON.stringify(r1));

  const balOff = mkInst(BAL, { isPoweredOn: false });
  const r2 = g1([balOff]);
  check(!r2.isPassed && r2.reasonKey === 'guard.wf01.s1b', 'BAL mới isPoweredOn: false → fail s1b', JSON.stringify(r2));

  const balUndef = mkInst(BAL, {});
  const r3 = g1([balUndef]);
  check(!r3.isPassed && r3.reasonKey === 'guard.wf01.s1b', 'BAL isPoweredOn undefined → fail s1b (kiểm nghiêm ngặt)', JSON.stringify(r3));

  const balOn = mkInst(BAL, { isPoweredOn: true });
  const r4 = g1([balOn]);
  check(r4.isPassed && r4.reasonKey === 'guard.wf01.s1c', 'BAL đã bật nguồn → pass s1c', JSON.stringify(r4));

  const r5 = g1([mkInst(BAL, { isPoweredOn: false }), psuOn]);
  check(!r5.isPassed && r5.reasonKey === 'guard.wf01.s1b', 'BAL tắt + PSU bật → vẫn fail s1b (guard dùng BAL, không dùng PSU)', JSON.stringify(r5));

  const r6 = g1([psuOn, mkInst(BAL, { isPoweredOn: true })]);
  check(r6.isPassed && r6.reasonKey === 'guard.wf01.s1c', 'PSU đứng trước + BAL bật → pass s1c (find theo BAL, không theo thứ tự)', JSON.stringify(r6));
}

// ------------------------------------------------------------------- §2 b.2
console.log('--- §2: Guard b.2 (dock đúng BAL + rawMass > 10) + compass8Vi + F-X2 ---');
{
  // Test khóa: cốc trên bàn, quả cân 50 g trên đĩa → rawMass = 50 nhưng FAIL.
  const bal = mkInst(BAL, { isPoweredOn: true, measuredMassG: 50 }, [0, 0, 0]);
  const beakerOnBench = mkInst(BKR, {}, [0.3, 0, 0.1]);
  const lock = g2([bal, beakerOnBench]);
  check(!lock.isPassed && lock.reasonKey === 'guard.wf01.s2e', 'TEST KHÓA: cốc trên bàn + rawMass 50 → FAIL s2e (không pass giả)', JSON.stringify(lock));
  // Kỳ vọng tính độc lập theo công thức tâm đĩa reconcile: tâm đĩa
  // (0; −0,02), cốc (0,30; 0,10) → dx = 0,30, dz = 0,12 → 32 cm;
  // góc atan2(0,30; 0,12) ≈ 68° → sector 'bên phải' (biên 67,5°).
  const expDist = (Math.hypot(0.3, 0.12) * 100).toFixed(0);
  check(
    lock.reasonParams?.p0 === expDist && lock.reasonParams?.p1 === compass8Vi(0.3, 0.12),
    's2e: p0 khoảng cách cm + p1 hướng khớp tính độc lập từ tâm đĩa reconcile (32 cm, bên phải)',
    JSON.stringify(lock.reasonParams),
  );
  const balDiag = mkInst(BAL, { measuredMassG: 50 }, [0, 0, 0]);
  const beakerDiag = mkInst(BKR, {}, [0.1, 0, 0.08]);
  const diag = g2([balDiag, beakerDiag]);
  check(
    diag.reasonParams?.p0 === '14' && diag.reasonParams?.p1 === 'phía trước bên phải',
    's2e chéo: cốc (0,10; 0,08) → dx = dz = 0,10 → 14 cm, phía trước bên phải',
    JSON.stringify(diag.reasonParams),
  );

  const bal2 = mkInst(BAL, { isPoweredOn: true, measuredMassG: 96 }, [0, 0, 0]);
  const beakerDocked = mkInst(BKR, { attachmentSlot: 'balance-pan', attachedToInstanceId: bal2.instanceId }, [0, 0, -0.02]);
  const ok = g2([bal2, beakerDocked]);
  check(ok.isPassed && ok.reasonKey === 'guard.wf01.s2c' && ok.reasonParams?.p0 === '96.0', 'Cốc dock đúng cân + mass 96 → pass s2c', JSON.stringify(ok));

  const bal3 = mkInst(BAL, { isPoweredOn: true, measuredMassG: 5 }, [0, 0, 0]);
  const beakerDockedLight = mkInst(BKR, { attachmentSlot: 'balance-pan', attachedToInstanceId: bal3.instanceId }, [0, 0, -0.02]);
  const light = g2([bal3, beakerDockedLight]);
  check(
    !light.isPassed && light.reasonKey === 'guard.wf01.s2e' && String(light.reasonParams?.p1).includes('trên đĩa nhưng cân chưa đọc được'),
    'Cốc dock + mass ≤ 10 → fail s2e câu phụ (không thêm key thứ ba)',
    JSON.stringify(light),
  );

  const balA = mkInst(BAL, { isPoweredOn: true, measuredMassG: 96 }, [0, 0, 0]);
  const balB = mkInst(BAL, { isPoweredOn: true, measuredMassG: 0 }, [0.4, 0, 0]);
  const beakerOnB = mkInst(BKR, { attachmentSlot: 'balance-pan', attachedToInstanceId: balB.instanceId }, [0.4, 0, -0.02]);
  const wrong = g2([balA, balB, beakerOnB]);
  check(!wrong.isPassed && wrong.reasonKey === 'guard.wf01.s2e', 'Cốc dock đĩa của cân KHÁC (2 BAL) → fail s2e', JSON.stringify(wrong));

  const noBkr = g2([mkInst(BAL, { measuredMassG: 0 })]);
  check(!noBkr.isPassed && noBkr.reasonKey === 'guard.wf01.s2d', 'Có BAL, thiếu BKR → s2d (lý do riêng)', JSON.stringify(noBkr));
  const noBal = g2([mkInst(BKR, {})]);
  check(!noBal.isPassed && noBal.reasonKey === 'guard.wf01.s2a', 'Thiếu BAL → s2a giữ nguyên', JSON.stringify(noBal));

  // Cân xoay 90°: tâm đĩa = (bx − sin(rotY)·0,02, bz − cos(rotY)·0,02)
  // = (−0,02, 0). Cốc đặt tại (0,08; 0) → dx = 0,10, dz = 0 → 10 cm, bên phải.
  const balRot = mkInst(BAL, { measuredMassG: 50 }, [0, 0, 0], Math.PI / 2);
  const beakerRot = mkInst(BKR, {}, [0.08, 0, 0]);
  const rot = g2([balRot, beakerRot]);
  check(
    rot.reasonParams?.p0 === '10' && rot.reasonParams?.p1 === 'bên phải',
    'Cân xoay 90°: khoảng cách/hướng khớp tâm đĩa reconcile 0,02 m (10 cm, bên phải)',
    JSON.stringify(rot.reasonParams),
  );

  const compassCases: Array<[number, number, string]> = [
    [0, 1, 'phía trước'],
    [1, 1, 'phía trước bên phải'],
    [1, 0, 'bên phải'],
    [1, -1, 'phía sau bên phải'],
    [0, -1, 'phía sau'],
    [-1, -1, 'phía sau bên trái'],
    [-1, 0, 'bên trái'],
    [-1, 1, 'phía trước bên trái'],
  ];
  const compassOk = compassCases.every(([dx, dz, name]) => compass8Vi(dx, dz) === name);
  check(compassOk, 'compass8Vi 8 fixture (8 hướng) đúng 8/8', compassCases.map(([dx, dz]) => compass8Vi(dx, dz)).join('/'));

  // F-X2: số trong công thức khớp catalog thật.
  const bkrAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === BKR)!;
  const refMass = bkrAsset.scientificProperties.referenceMass?.value;
  const formula = wf01.steps.find((s) => s.stepId === 'WF01-STEP-02')!.mathFormulaLatex ?? '';
  check(refMass === 96, 'Catalog BKR referenceMass = 96 g (số thật M0-1)', `refMass=${refMass}`);
  // Re-baseline 11/12/2026: ghi chú 96/116 g đã tách khỏi công thức s2
  // (ExperimentWorkflows.ts, comment V68 F-X2) — công thức chỉ còn
  // $m_{\text{bi}}$. Khóa mới: công thức không chứa chữ số nào (hết cả
  // số mẫu 85,0 lẫn số ghi cứng 96/116).
  check(formula.includes('text{bi}') && !/\d/.test(formula), 'F-X2: mathFormulaLatex s2 không ghi cứng số khối lượng (re-baseline 11/12/2026)', formula);
}

// ------------------------------------------------------------- §3 nút nguồn
console.log('--- §3: Nút nguồn (registry + reducer tap + mesh + viewport) ---');
{
  check(
    Array.isArray(HAND_BUTTON_SYNAPSE_EDGES['balance-power']) && HAND_BUTTON_SYNAPSE_EDGES['balance-power'].length === 0,
    'HAND_BUTTON_SYNAPSE_EDGES balance-power = [] (không bịa cạnh, SYN-BAL-TAR là cạnh tare)',
  );
  check(HAND_BUTTON_HIT_RADIUS_M === 0.026, 'Bán kính tap cầu 0,026 m (chưa chốt cuối, chờ V58)');

  const BENCH_Y = 0.82;
  const balInst = mkInst(BAL, { isPoweredOn: false }, [0.3, 0, 0.1]);
  const group = new THREE.Group();
  group.position.set(0.3, BENCH_Y, 0.1);
  const tareMesh = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.005));
  tareMesh.name = 'tare_button_3d';
  tareMesh.position.set(0.046, 0.02, 0.004);
  const powerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.005));
  powerMesh.name = 'power_button_3d';
  powerMesh.position.set(0.046, 0.05, 0.004);
  group.add(tareMesh, powerMesh);
  const anchors: HandButtonAnchor[] = buildHandButtonAnchors(
    [balInst],
    () => 'electronic-balance',
    () => group,
    BENCH_Y,
  );
  const powerAnchor = anchors.find((a) => a.buttonId === 'balance-power');
  check(!!powerAnchor, 'buildHandButtonAnchors neo balance-power từ mesh power_button_3d', JSON.stringify(anchors.map((a) => a.buttonId)));
  check(
    !!powerAnchor && powerAnchor.shape.kind === 'sphere' && powerAnchor.shape.radiusM === 0.026,
    'Neo balance-power là cầu r = 0,026 m',
  );
  check(
    !!powerAnchor && Math.abs(powerAnchor.x - 0.346) < 0.001 && Math.abs(powerAnchor.heightM - 0.05) < 0.001,
    'Neo balance-power = world position của mesh (không hardcode tọa độ bàn)',
    powerAnchor ? `(${powerAnchor.x}, h=${powerAnchor.heightM})` : 'thiếu neo',
  );
  const hit = powerAnchor ? findHandButtonPress(anchors, { x: powerAnchor.x, z: powerAnchor.z, heightM: powerAnchor.heightM }) : null;
  check(hit?.buttonId === 'balance-power', 'findHandButtonPress tại tâm neo → balance-power (không nhầm tare)');
  const miss = findHandButtonPress(anchors, { x: 0.9, z: 0.4, heightM: 0.02 });
  check(miss === null, 'Tap xa neo → null (không trúng giả)');

  // Reducer tap thật (mẫu V61): trúng neo → dispatch; đang cầm vật → không.
  const ctx: HandSessionContext = {
    instances: [balInst],
    workflowAssetIds: new Set<string>(),
    getAsset: () => undefined,
    gravityMps2: 9.80665,
    nowMs: 1000,
    resolveArchetype: () => 'electronic-balance',
    resolveFootprint: () => undefined,
    selectedInstanceId: null,
    translateFn: (key: string) => key,
    displayNameOf: (id: string | null) => id ?? '',
    buttonAnchors: anchors,
  } as HandSessionContext;
  const pt: BenchPoint = powerAnchor
    ? { x: powerAnchor.x, z: powerAnchor.z, heightM: powerAnchor.heightM }
    : { x: 0, z: 0, heightM: 0 };
  const tapped = applyHandEvent(createHandSessionState(), { type: 'tap', point: pt }, ctx);
  const fx = tapped.effects.find((e) => e.kind === 'dispatch-button-press');
  check(
    fx !== undefined && fx.kind === 'dispatch-button-press' && fx.buttonId === 'balance-power' && fx.instanceId === balInst.instanceId,
    'Tap tay trúng neo balance-power → dispatch-button-press {balance-power, BAL}',
    JSON.stringify(tapped.effects),
  );
  const grabbing: HandSessionState = {
    ...createHandSessionState(),
    grab: {
      instanceId: balInst.instanceId,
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
  const whileGrab = applyHandEvent(grabbing, { type: 'tap', point: pt }, ctx);
  check(
    !whileGrab.effects.some((e) => e.kind === 'dispatch-button-press'),
    'Tap trúng nút nguồn khi đang cầm vật → KHÔNG dispatch (luật V61)',
    JSON.stringify(whileGrab.effects),
  );
  // Cân trên kệ: không neo.
  const shelfInst = mkInst(BAL, { attachmentSlot: 'shelf' }, [0.3, 0, 0.1]);
  const shelfAnchors = buildHandButtonAnchors([shelfInst], () => 'electronic-balance', () => group, BENCH_Y);
  check(shelfAnchors.length === 0, 'Cân trên kệ (attachmentSlot shelf) → 0 neo (không bấm nguồn khi chưa lên bàn)');

  // Mesh thật trong ProceduralLabModels (khóa nguồn + số học vị trí M0-2).
  const pm = read('src/three-runtime/ProceduralLabModels.ts');
  const posOf = (name: string) => {
    const m = pm.match(new RegExp(`${name}\\.position\\.set\\(([\\-\\d.]+), ([\\-\\d.]+), ([\\-\\d.]+)\\)`));
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const tarePos = posOf('tareBtnMesh');
  const powerPos = posOf('powerBtnMesh');
  check(
    pm.includes("powerBtnMesh.name = 'power_button_3d'") && pm.includes('isPowerButton: true') && pm.includes("interactiveButton: 'balance-power'"),
    'Mesh power_button_3d + userData isPowerButton/balance-power tồn tại',
  );
  // 11/12/2026: khóa cũ "cùng cột tare, trên tare" đặt nút nguồn đè lên
  // vùng LCD của texture (ảnh user chụp web live: khối slate che chữ số
  // + g). Khóa mới: nút nguồn nằm NGOÀI vùng LCD (LCD x ≤ 0,049 trên mặt
  // phẳng bảng), bên phải LCD + trên tare, không che số.
  check(
    !!tarePos && !!powerPos && powerPos[0] - 0.0105 > 0.049 && powerPos[1] > tarePos[1],
    'Nút nguồn bên phải LCD (không đè vùng số x≤0,049), phía trên tare',
    `tare=${JSON.stringify(tarePos)} power=${JSON.stringify(powerPos)}`,
  );
  check(pm.includes('frontDeckGroup.add(powerBtnMesh)'), 'Mesh nguồn gắn vào frontDeckGroup (cùng mặt điều khiển với tare)');

  // Profile part (khóa nguồn).
  const prof = read('src/device-control/DeviceControlProfilesData.ts');
  check(
    prof.includes("partId: 'balance_power_button'") && prof.includes("nodeName: 'power_button_3d'") && prof.includes("stateKey: 'isPoweredOn'") && prof.includes("helpId: 'help-bal-power'"),
    'Profile BAL có part balance_power_button → power_button_3d/isPoweredOn/help-bal-power',
  );

  // Viewport: đường lật dùng chung + tay + chuột + hover (khóa nguồn).
  const vp = read('src/three-runtime/LabViewport3D.tsx');
  check(
    vp.includes('const toggleBalancePower = (inst: SceneInstance)') &&
      vp.includes('const nextOn = inst.instanceState.isPoweredOn !== true;') &&
      vp.includes('{ isPoweredOn: nextOn }') &&
      vp.includes("'vp.n2.balPowerOn'") && vp.includes("'vp.n2.balPowerOff'") &&
      vp.includes("labSoundEngine.play('ui-toggle', 0.95)"),
    'toggleBalancePower: lật !== true → ghi isPoweredOn + notify balPowerOn/Off + âm ui-toggle',
  );
  check(
    vp.includes("if (buttonId === 'balance-power')") && vp.includes('toggleBalancePower(inst);'),
    'Tay: nhánh balance-power trong handleHandButtonPress → toggleBalancePower (trước opticalAction)',
  );
  check(
    vp.includes('const powerHit = validHits.find(') && vp.includes('toggleBalancePower(powerInst);'),
    'Chuột: powerHit raycast cạnh tareHit → toggleBalancePower (không bắt đầu kéo vật)',
  );
  check(
    vp.includes('isHoveringPowerBtn') && vp.includes("'vp.d.powerBtn'"),
    'Hover nút nguồn: cursor pointer + hint vp.d.powerBtn',
  );
  check(
    count(vp, "onQuickLabActionRef.current('tare-balance'") >= 1 && vp.includes("h.object.userData?.isTareButton"),
    'Hồi quy: đường tare chuột/tay nguyên vẹn (không nhầm nút nguồn)',
  );
}

// ----------------------------------------------------------------- §4 LCD/tare
console.log('--- §4: LCD tối khi tắt + tare hồi quy ---');
{
  const pm = read('src/three-runtime/ProceduralLabModels.ts');
  // Re-baseline 11/12/2026 (làn 2 sửa lỗi cân không hiện số): displayed
  // bỏ hậu tố ' g' của displayString (texture tự vẽ đơn vị, tránh
  // '50.00 g g') + cờ lcdSettling cho vòng render chạy tiếp tới khi ổn
  // định. Logic tắt nguồn -> '' giữ nguyên, không nới.
  check(
    pm.includes('const powered = instance.instanceState.isPoweredOn === true;') &&
      // 12/12/2026: LCD qua sai số dụng cụ 0,01–0,2%; tắt nguồn vẫn ''.
      pm.includes('applyInstrumentError(asset.assetId, instance.instanceId, resp.indicatedMassG') &&
      pm.includes('lcdNode.userData.lcdSettling = powered && !resp.isSettled;') &&
      pm.includes('lcdNode.userData.lastTargetMass = undefined;'),
    'LCD: tắt nguồn → displayed = \'\' (texture trống); bật lại → reset settling',
  );
  check(
    pm.includes('panGroup.position.y = rawMass > 0.1 ? -0.0022 : 0;'),
    'Độ lún đĩa giữ nguyên theo khối lượng (không phụ thuộc nguồn)',
  );
  // Loadcell thật: reset settling có ý nghĩa — t=0 chưa ổn định, t lớn ổn định.
  const r0 = IsoGUMMetrologyEngine.calculateLoadcellResponse(96, 0, 0, 0.01);
  const rLate = IsoGUMMetrologyEngine.calculateLoadcellResponse(96, 8, 0, 0.01);
  check(
    !r0.isSettled && r0.displayString === '0.00 g' && rLate.isSettled && rLate.displayString === '96.00 g',
    'Loadcell thật: t=0 hiển thị 0.00 g chưa settled → t=8 s settled 96.00 g (reset khi bật lại chạy settling thật)',
    `r0=${r0.displayString}/${r0.isSettled} rLate=${rLate.displayString}/${rLate.isSettled}`,
  );

  const balTare = mkInst(BAL, { isPoweredOn: true, tareOffsetG: 96, measuredMassG: 96 });
  // Lane 4 (2026-12-11): s3 từ V71 H1 (§2.7) yêu cầu cốc đang dock trên
  // đĩa mới trừ bì có nghĩa (trừ bì quả cân/vật khác rồi đặt cốc lên là
  // pass giả cũ) — fixture hồi quy bổ sung cốc dock; guard không đổi.
  // Câu hỏi mở gói §6 (tare khi tắt có trừ bì không) vẫn mở, không gating.
  const beakerTare = mkInst(BKR, { attachmentSlot: 'balance-pan', attachedToInstanceId: balTare.instanceId }, [0, 0, -0.02]);
  check(g3([balTare, beakerTare]).isPassed, 'Guard b.3 hồi quy: cốc dock + tareOffsetG > 0 → pass (V68 không đụng b.3; dock theo V71 H1)');
  check(!g3([mkInst(BAL, { tareOffsetG: 0 })]).isPassed, 'Guard b.3: chưa tare → fail s3b như cũ');
  const app = read('src/App.tsx');
  const tareIdx = app.indexOf("action === 'tare-balance'");
  const tareBlock = app.slice(tareIdx, tareIdx + 600);
  check(tareIdx > 0 && !tareBlock.includes('isPoweredOn'), 'Hiện trạng ghi nhận: tare-balance không kiểm nguồn (tare khi tắt vẫn trừ bì — câu hỏi mở gói §6, không gating)');
}

// ------------------------------------------------------------ §5 rót + đếm chuột
console.log('--- §5: Khóa rót bước 4 + bộ đếm chuột (M0-4) ---');
{
  const vp = read('src/three-runtime/LabViewport3D.tsx');
  check(count(vp, 'data-hand-clickable="pour-to-beaker"') === 1, 'Attribute data-hand-clickable="pour-to-beaker" đúng 1 chỗ trên nút rót');
  const keys = new Set<string>();
  for (const rel of ['src/three-runtime/LabViewport3D.tsx']) {
    for (const m of read(rel).matchAll(/data-hand-clickable="([^"]+)"/g)) keys.add(m[1]);
  }
  // Đếm toàn src như M0-1 (15 → 16).
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
  const allKeys = new Set<string>();
  for (const f of walk(path.join(process.cwd(), 'src')).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/data-hand-clickable="([^"]+)"/g)) allKeys.add(m[1]);
  }
  // Re-baseline 14/12/2026 GĐ1 làn C: 237 → 360 key phân biệt (+120 sidebar/tray/HUD thiết yếu + tool-place làn C, +3 camera-personal-* làn B2, re-baseline tích hợp); trước đó 13/12/2026: 237
  // (235 tới 12/12 + module-security-confirm-all của sửa P0-5). Vẫn khóa
  // pour-to-beaker phải có mặt.
  check(allKeys.size === 360 && allKeys.has('pour-to-beaker'), 'Key data-hand-clickable phân biệt = 360 (237 tới 13/12 + 120 key GĐ1 làn C + 3 camera-personal-* làn B2 14/12/2026 sidebar/tray/HUD + tool-place, đếm thật toàn src/)', [...allKeys].sort().join(','));

  const app = read('src/App.tsx');
  const pourIdx = app.indexOf('const defaultPourAmt');
  const pourAmt = app.slice(pourIdx, pourIdx + 200);
  check(pourIdx > 0 && pourAmt.includes(': 20;'), 'App defaultPourAmt = 20 ml/lần (số thật Đ-2, không phải nhãn 15)', pourAmt.replace(/\s+/g, ' '));
  // Guard b.4 với số học rót thật: nguồn 50 ml (M0-3) → 1 lần rót +20 → pass.
  // Lane 4 (2026-12-11): s4 từ V71 (§2.2) chứng minh đã RÓT SAU khi trừ
  // bì — cần cốc dock + stamp tareLiquidLevelMl + delta ml ≥ 15 + tịnh
  // ≥ 15 g. Fixture mô hình đúng 1 lần rót thật: cốc rỗng lúc tare
  // (stamp 0 ml), rót +20 ml → base 20 ml (delta 20), cân 96 + 20 = 116 g,
  // tare 96 g → tịnh 20 g. Guard không đổi, ngưỡng 15,0 không nới.
  const poured = Math.min(20, 50);
  const bal4 = mkInst(BAL, { measuredMassG: 116, tareOffsetG: 96, tareLiquidLevelMl: 0 });
  const beaker20 = mkInst(BKR, { liquidLevelMl: poured, baseLiquidLevelMl: poured, attachmentSlot: 'balance-pan', attachedToInstanceId: bal4.instanceId });
  check(g4([bal4, beaker20]).isPassed, 'M0-3 số học: nguồn 50 ml → rót +20 ml → cốc 20 ml ≥ 15 → s4 pass (1 lần bấm đủ)');
  // Trường hợp đối chứng: chỉ rót +10 ml → delta 10 < 15 → fail s4b
  // đúng ngưỡng (cốc 96 g + 10 ml = 106 g, tare 96 g → tịnh 10 g).
  const bal4b = mkInst(BAL, { measuredMassG: 106, tareOffsetG: 96, tareLiquidLevelMl: 0 });
  const beaker10 = mkInst(BKR, { liquidLevelMl: 10, baseLiquidLevelMl: 10, attachmentSlot: 'balance-pan', attachedToInstanceId: bal4b.instanceId });
  check(!g4([bal4b, beaker10]).isPassed, 'Nguồn còn 10 ml → rót +10 → s4 vẫn fail đúng (không nới ngưỡng 15,0)');

  const redock = read('src/hand-tracking/handRedockCheck.ts');
  check(
    redock.includes("'inside-vessel'") && redock.includes("'balance-pan'") && redock.includes("'dynamometer-hook'") && !redock.includes("'pour-liquid'"),
    'checkHandRedock vẫn 3 slot, không có pour-liquid (rót là quick action, không phải verdict dock)',
  );

  startMouseInterventionSession('WF-01');
  check(getMouseInterventionCount() === 0 && getMouseInterventionSession() === 'WF-01', 'Bộ đếm chuột: startWorkflow reset phiên (count 0, session = WF-01)');
  recordMouseIntervention('canvas-drag');
  check(getMouseInterventionCount() === 1, 'canvas-drag tính 1 can thiệp chuột');
  recordMouseIntervention('camera-orbit');
  check(getMouseInterventionCount() === 1 && getCameraOrbitCount() === 1, 'camera-orbit KHÔNG vào count can thiệp (V64 tách kind — định nghĩa M0-4: dom-control + canvas-drag)');
  const perf = read('src/components/panels/PerfHud.tsx');
  check(perf.includes('perf.mouse'), 'PerfHud hiện perf.mouse (đọc count + session khi đo M8)');
}

// ------------------------------------------------------------------ §6 i18n/chunk
console.log('--- §6: i18n + chunk ---');
{
  const vi = STRINGS_VI as unknown as Record<string, Record<string, Record<string, string>>>;
  const en = STRINGS_EN as unknown as Record<string, Record<string, Record<string, string>>>;
  check(!!vi.guard.wf01.s2d && !!en.guard.wf01.s2d, 'i18n guard.wf01.s2d đủ vi/en');
  check(
    vi.guard.wf01.s2e?.includes('{p0}') && vi.guard.wf01.s2e?.includes('{p1}') && en.guard.wf01.s2e?.includes('{p0}') && en.guard.wf01.s2e?.includes('{p1}'),
    'i18n guard.wf01.s2e khung {p0}/{p1} đủ vi/en',
  );
  check(!!vi.guard.wf01.s2b && !!en.guard.wf01.s2b, 'i18n s2b cũ giữ entry (guard không trả nữa — không xóa, tránh vỡ parity)');
  const vpVi = vi.vp as unknown as Record<string, Record<string, string>>;
  const vpEn = en.vp as unknown as Record<string, Record<string, string>>;
  check(!!vpVi.d.powerBtn && !!vpEn.d.powerBtn, 'i18n vp.d.powerBtn đủ vi/en');
  check(!!vpVi.n2.balPowerOn && !!vpVi.n2.balPowerOff && !!vpEn.n2.balPowerOn && !!vpEn.n2.balPowerOff, 'i18n vp.n2.balPowerOn/Off đủ vi/en');
  check(
    vi.guard.wf01.s2e === 'Cốc chưa lên đúng đĩa cân — đang ở {p1}, cách tâm đĩa {p0} cm',
    'reasonVi fallback khớp khung dịch s2e (parity)',
  );

  const distAssets = path.join(process.cwd(), 'dist/assets');
  const files = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
  const main = files.find((f) => /^index-.*\.js$/.test(f));
  const mainSize = main ? fs.statSync(path.join(distAssets, main)).size : 0;
  const totalJs = files.reduce((s, f) => s + fs.statSync(path.join(distAssets, f)).size, 0);
  console.log(`  ℹ️ chunk chính ${main} = ${mainSize} B; tổng JS = ${totalJs} B (${files.length} file)`);
  check(mainSize > 0 && mainSize < 1_048_576, 'Chunk chính < trần cứng 1.048.576 B (đo SIZE dist, không kiểm hash)', `${mainSize} B`);
  check(totalJs > mainSize, 'Tổng JS ghi cả 2 số (chính + tổng) theo C1-05', `tổng ${totalJs} B`);
}

console.log(`\nV68 verify: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
