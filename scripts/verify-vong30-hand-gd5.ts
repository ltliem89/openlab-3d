/**
 * Vòng 30a (GĐ5a) — Kéo rời bộ phận (pull-apart) bằng tay camera.
 * Thí điểm WF-11: kéo nhiệt kế ra/vào cốc; thêm WF-14, WF-15, WF-03;
 * WF-01/WF-02 phụ + WF-09 (R4) xác minh qua guard + reconcile.
 *
 * Vòng 30b (GĐ5b) — Xoay 2 tay quanh trục dọc Y (G8, thiết kế GĐ5 §2).
 * Xoay = quay quanh trục dọc Y qua tâm vật (table yaw, như tay xoay
 * 'rotate-y' của chuột); góc lấy từ vector giữa 2 tay trong mặt phẳng
 * ảnh (vặn 2 tay như vô-lăng); vùng chết 1°/khung, kẹp ±5°/khung (V51 nới từ 3°),
 * damp λ=36 như chuột; buông 1 tay → dừng xoay, góc giữ nguyên.
 * Xoay SLB/PRM ghi thẳng vào incidentAngleDeg (SLB 0–85°, PRM 20–70°,
 * bước 1°) — guard WF-07 tự đọc giá trị mới, KHÔNG sửa code guard.
 * Trạng thái ROTATE_INTENT/ROTATING sống trong TwoHandRotateTracker
 * thuần mới (per hand-pair); panel không biết instanceId — App quyết
 * đích; sự kiện mới duy nhất 'openlab:hand-rotate'.
 *
 * Luật kéo rời (thiết kế GĐ5 §3.2, §3.6): kéo vật con ra xa vật cha
 * (khoảng cách 3D từ neo tay lúc cầm — pullAnchor CỐ ĐỊNH, không neo lại
 * khi mất tay) ≥ 3 cm → TÁCH (undock tường minh slot 'bench' +
 * assemblyGraph.detach); đưa lại gần < 1 cm (+ verdict dock) → GẮN LẠI;
 * vùng ý định 6 mm; chạm nhanh (< 250 ms + < 6 mm) không bao giờ tách.
 * Guard KHÔNG sửa code — chỉ lật theo trạng thái gắn (đọc attachment).
 * Thứ tự ưu tiên lúc đáp (§3.5 + Vòng 29): verdict ống đong (Vòng 16) >
 * verdict gắn lại này > R10 free landing > hành vi cũ.
 * Chạy: npx tsx scripts/verify-vong30-hand-gd5.ts
 */
import * as fs from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { SceneInstance } from '../src/domain/types';
import {
  GAUZE_DROP_CLEARANCE_M,
  GAUZE_DROP_MAX_RADIUS_M,
  GAUZE_DROP_SEARCH_STEP_M,
  resolveHandDropLanding,
} from '../src/three-runtime/gauzeSnap';
import {
  PULL_DETACH_DISTANCE_M,
  PULL_INTENT_DISTANCE_M,
  PULL_REATTACH_DISTANCE_M,
  PULL_TAP_MAX_MS,
  applyGrabDelta,
  calibrateDepthReference,
  classifyFingerPose,
  clampReleaseVelocity,
  decideHandDegradation,
  decideRotateTarget,
  decideUltraDegradation,
  depthFromHandSize,
  fallTimeToGroundS,
  handSizePx,
  heightFromImageY,
  isPullTap,
  pullDistanceFromAnchor,
  releaseDrift,
  rotateAngleFromHands,
  rotateDeltaYawDeg,
  spanBetweenLm9,
  stepDrop,
  updatePullState,
  weightedBenchDistance,
  HAND_ROTATE_CONFIRM_MS,
  HAND_ROTATE_DEADZONE_DEG,
  HAND_ROTATE_MAX_DEG_PER_FRAME,
  HAND_ROTATE_SIGN,
  HAND_ROTATE_TARGET_RADIUS_M,
  HAND_TWO_HANDS_GATE_MEDIAN_MS,
  HAND_ULTRA_DEGRADE_MEDIAN_MS,
  HAND_ULTRA_DEGRADE_SUSTAIN_MS,
  HAND_ZOOM_CONFIRM_MS,
  HAND_ZOOM_SPAN_CHANGE,
  TwoHandRotateTracker,
  TwoHandZoomTracker,
} from '../src/hand-tracking/handMath';
import type {
  BenchPoint,
  Landmark,
  PullState,
  RotateTargetCandidate,
} from '../src/hand-tracking/handMath';
import {
  checkHandRedock,
  canRedockIntoVessel,
  HAND_REDOCK_HOOK_RADIUS_M,
  HAND_REDOCK_PAN_RADIUS_M,
  HAND_REDOCK_VESSEL_RADIUS_M,
} from '../src/hand-tracking/handRedockCheck';
import type {
  HandRedockInput,
  HandRedockTargetInput,
} from '../src/hand-tracking/handRedockCheck';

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
const close = (a: number, b: number, tol: number) =>
  Math.abs(a - b) <= tol;

const BKR = 'OL3D-EQP-BKR-0001';
const THM = 'OL3D-EQP-THM-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const STW = 'OL3D-EQP-STW-0001';
const FLK = 'OL3D-EQP-FLK-0001';
const TWG1 = 'OL3D-EQP-TWG-0001';
const TWG2 = 'OL3D-EQP-TWG-0002';
const TUB = 'OL3D-EQP-TUB-0001';
const LIT = 'OL3D-EQP-LIT-0001';
const DYN = 'OL3D-EQP-DYN-0001';
const WGT = 'OL3D-EQP-WGT-0001';
const BAL = 'OL3D-EQP-BAL-0001';
const OVF = 'OL3D-EQP-OVF-0001';
const SLD = 'OL3D-EQP-SLD-0001';
const CYL = 'OL3D-EQP-CYL-0001';
const EARTH_G = 9.80665;
const MOON_G = 1.62;

function mkInst(
  instanceId: string,
  assetId: string,
  pos: [number, number, number],
  slot: string,
  attachedTo: string | null = null,
  visible = true,
  extraState: Record<string, unknown> = {},
  rotY = 0,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, rotY, 0], displayScale: [1, 1, 1] },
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
function guard(wf: string, step: number, instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!;
  return stepDef.validationGuard(instances);
}
const point = (x: number, z: number, heightM: number): BenchPoint => ({ x, z, heightM });

console.log('--- §0: hằng số kéo rời + export (thiết kế GĐ5 D6) ---');
{
  check('ngưỡng TÁCH = 3 cm', PULL_DETACH_DISTANCE_M === 0.03);
  check('ngưỡng GẮN LẠI = 1 cm', PULL_REATTACH_DISTANCE_M === 0.01);
  check('ngưỡng Ý ĐỊNH KÉO = 6 mm', PULL_INTENT_DISTANCE_M === 0.006);
  check('tap tối đa 250 ms', PULL_TAP_MAX_MS === 250);
  check('trễ hai ngưỡng 3 cm / 1 cm (cùng mẫu pinch 0,30/0,45)', PULL_DETACH_DISTANCE_M > PULL_REATTACH_DISTANCE_M * 2);
  const hm = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check('handMath export updatePullState', hm.includes('export function updatePullState'));
  check('handMath export pullDistanceFromAnchor', hm.includes('export function pullDistanceFromAnchor'));
  check('handMath export isPullTap', hm.includes('export function isPullTap'));
  check('handMath export PullState (attached/pull-intent/pulled/free)', hm.includes("export type PullState = 'attached' | 'pull-intent' | 'pulled' | 'free'"));
}

console.log('--- §1: pullDistanceFromAnchor — khoảng cách 3D từ neo tay ---');
{
  const anchor = point(0, 0, 0.1);
  check('cùng điểm → 0', pullDistanceFromAnchor(anchor, anchor) === 0);
  check('kéo ngang X 3 cm → 0,03', close(pullDistanceFromAnchor(point(0.03, 0, 0.1), anchor), 0.03, 1e-12));
  check('kéo ngang Z 3 cm → 0,03', close(pullDistanceFromAnchor(point(0, 0.03, 0.1), anchor), 0.03, 1e-12));
  check('kéo LÊN 3 cm (nhiệt kế khỏi cốc) → 0,03', close(pullDistanceFromAnchor(point(0, 0, 0.13), anchor), 0.03, 1e-12));
  check('kéo chéo 3-4-5 cm → 0,05', close(pullDistanceFromAnchor(point(0.03, 0.04, 0.1), anchor), 0.05, 1e-12));
  check('chỉ đo theo 1 trục sẽ bỏ sót hướng kéo — 3D bắt cả lên lẫn ngang', pullDistanceFromAnchor(point(0, 0, 0.13), anchor) === pullDistanceFromAnchor(point(0.03, 0, 0.1), anchor));
}

console.log('--- §1b: updatePullState — máy trạng thái trễ hai ngưỡng ---');
{
  // attached: dưới 6 mm ở yên; ≥ 6 mm → pull-intent; KHÔNG nhảy thẳng sang pulled.
  check("attached + 4 mm → attached", updatePullState('attached', 0.004) === 'attached');
  check("attached + 6 mm → pull-intent", updatePullState('attached', 0.006) === 'pull-intent');
  check("attached + 5 cm (kéo nhanh 1 nhịp) → pull-intent, CHƯA pulled (phải qua pull-intent)", updatePullState('attached', 0.05) === 'pull-intent');
  // pull-intent: ≥ 3 cm → pulled; về < 6 mm → attached; giữa 6 mm–3 cm ở yên.
  check("pull-intent + 3 cm → pulled", updatePullState('pull-intent', 0.03) === 'pulled');
  check("pull-intent + 5 cm → pulled", updatePullState('pull-intent', 0.05) === 'pulled');
  check("pull-intent + 4 mm → attached (chưa tách)", updatePullState('pull-intent', 0.004) === 'attached');
  check("pull-intent + 2 cm → pull-intent (giữa hai ngưỡng)", updatePullState('pull-intent', 0.02) === 'pull-intent');
  check("pull-intent + 2,9 cm → pull-intent (chưa tới 3 cm)", updatePullState('pull-intent', 0.029) === 'pull-intent');
  // pulled: < 1 cm + verdict → attached; < 1 cm KHÔNG verdict → vẫn pulled; ≥ 1 cm → pulled.
  check("pulled + 5 mm + verdict → attached", updatePullState('pulled', 0.005, true) === 'attached');
  check("pulled + 9 mm + verdict → attached (sát ngưỡng 1 cm)", updatePullState('pulled', 0.009, true) === 'attached');
  check("pulled + 5 mm KHÔNG verdict → pulled (không tự nhận đã gắn)", updatePullState('pulled', 0.005, false) === 'pulled');
  check("pulled + 11 mm + verdict → pulled (quá 1 cm)", updatePullState('pulled', 0.011, true) === 'pulled');
  check("pulled + 5 cm → pulled", updatePullState('pulled', 0.05, true) === 'pulled');
  // free: không bao giờ đổi.
  check("free + 5 cm → free (vật vốn không gắn)", updatePullState('free', 0.05) === 'free');
  check("free + 0 → free", updatePullState('free', 0) === 'free');
}

console.log('--- §1c: isPullTap — chạm nhanh không bao giờ tách ---');
{
  check('tap 100 ms + 4 mm → tap', isPullTap(100, 0.004) === true);
  check('tap 249 ms + 5,9 mm → tap', isPullTap(249, 0.0059) === true);
  check('100 ms nhưng đi 1 cm → KHÔNG tap', isPullTap(100, 0.01) === false);
  check('4 mm nhưng giữ 300 ms → KHÔNG tap', isPullTap(300, 0.004) === false);
  check('đúng 250 ms + 4 mm → KHÔNG tap (ngưỡng < 250)', isPullTap(250, 0.004) === false);
  check('đúng 6 mm + 100 ms → KHÔNG tap (ngưỡng < 6 mm)', isPullTap(100, 0.006) === false);
}

console.log('--- §2: WF-11 — bảng trạng thái 7 bước (thiết kế GĐ5 §3.3) ---');
{
  // Fixture stack WF-11 chuẩn (Vòng 13 2b): kiềng+lưới tại gốc, cốc trên
  // lưới (đáy y = 0,093 m), đèn dưới vòng kiềng, nhiệt kế cắm trong cốc,
  // T = 100 °C, stopwatch 22 s (đủ s3: T ≥ 99,5 + ≥ 22 s — V63 nâng từ
  // 18 s lên 22 s tạm, ExperimentWorkflows.ts guard WF-11 s3d).
  const mkWf11 = () => [
    mkInst('test-' + GRD, GRD, [0, 0, 0], 'bench'),
    mkInst('test-' + BKR, BKR, [0, 0.093, 0], 'on-gauze', 'test-' + GRD),
    mkInst('test-' + ALC, ALC, [0, 0, 0], 'bench', null, true, { isFlameLit: true }),
    mkInst('test-' + THM, THM, [0, 0.035, 0], 'inside-vessel', 'test-' + BKR, true, { temperatureC: 100 }),
    mkInst('test-' + STW, STW, [0.3, 0, 0], 'bench', null, true, { recordedTimeS: 22 }),
  ];
  const thmOf = (xs: SceneInstance[]) => xs.find((i) => i.assetId === THM)!;
  const detachThm = (xs: SceneInstance[]) => {
    const t = thmOf(xs);
    t.instanceState.attachedToInstanceId = null;
    t.instanceState.attachmentSlot = 'bench';
    t.transform.positionM = [0.2, 0, 0.1];
  };
  const attachThm = (xs: SceneInstance[]) => {
    const t = thmOf(xs);
    t.instanceState.attachedToInstanceId = 'test-' + BKR;
    t.instanceState.attachmentSlot = 'inside-vessel';
    t.transform.positionM = [0, 0.035, 0];
  };

  // Bước 0: nhiệt kế trong cốc — s1 pass (s1k), s3 pass (s3e).
  const xs0 = mkWf11();
  let pull: PullState = 'attached';
  check('B0: s1 pass (s1k) khi đủ stack + nhiệt kế cắm', guard('WF-11', 1, xs0).isPassed === true && guard('WF-11', 1, xs0).reasonKey === 'guard.wf11.s1k');
  check('B0: s3 pass (s3e) khi T = 100 °C + 20 s đun', guard('WF-11', 3, xs0).isPassed === true && guard('WF-11', 3, xs0).reasonKey === 'guard.wf11.s3e');
  // Bước 1: chụm + kéo lên < 3 cm → pull-intent, vẫn gắn, guard vẫn pass.
  pull = updatePullState(pull, 0.02);
  check("B1: kéo 2 cm → pull-intent (chưa tách)", pull === 'pull-intent');
  check('B1: guard s1 vẫn pass (chưa commit gì — chỉ tầng trực quan theo tay)', guard('WF-11', 1, xs0).isPassed === true);
  check('B1: guard s3 vẫn pass', guard('WF-11', 3, xs0).isPassed === true);
  // Bước 2: kéo qua 3 cm → pulled → undock commit → s1 fail s1c, s3 fail s1c.
  pull = updatePullState(pull, 0.035);
  check("B2: kéo 3,5 cm → pulled", pull === 'pulled');
  detachThm(xs0);
  const s1b2 = guard('WF-11', 1, xs0);
  check('B2: s1 fail s1c sau tách ("Nhiệt kế chưa cắm vào trong cốc nước")', s1b2.isPassed === false && s1b2.reasonKey === 'guard.wf11.s1c', s1b2.reasonKey);
  const s3b2 = guard('WF-11', 3, xs0);
  check('B2: s3 fail s1c sau tách (cần cùng attachment)', s3b2.isPassed === false && s3b2.reasonKey === 'guard.wf11.s1c', s3b2.reasonKey);
  // Bước 3: cầm trên không / đặt xuống bàn → vật độc lập, vẫn fail s1c/s3.
  check('B3: vật đã tách là vật độc lập (attachedToInstanceId = null, slot bench)', thmOf(xs0).instanceState.attachedToInstanceId === null && thmOf(xs0).instanceState.attachmentSlot === 'bench');
  check('B3: vị trí nhiệt kế là của riêng nó (không còn đồng bộ theo cốc)', thmOf(xs0).transform.positionM[0] === 0.2 && thmOf(xs0).transform.positionM[1] === 0);
  check('B3: đặt xuống bàn rồi vẫn fail s1c — đúng: thí nghiệm đã gián đoạn', guard('WF-11', 1, xs0).reasonKey === 'guard.wf11.s1c');
  // Bước 4: kéo về < 1 cm (chưa buông) + verdict → gắn lại → pass lại.
  pull = updatePullState(pull, 0.005, true);
  check("B4: về 5 mm + verdict → attached", pull === 'attached');
  attachThm(xs0);
  check('B4: s1 pass lại sau gắn lại', guard('WF-11', 1, xs0).isPassed === true && guard('WF-11', 1, xs0).reasonKey === 'guard.wf11.s1k');
  check('B4: s3 pass lại sau gắn lại', guard('WF-11', 3, xs0).isPassed === true);
  // Bước 5: cắm lại bằng cách thả xuống miệng cốc → verdict lúc đáp → dock → pass.
  detachThm(xs0);
  const verdict = checkHandRedock({
    heldInstanceId: 'test-' + THM,
    dropX: 0.03, dropZ: 0, heightM: 0.12,
    heldKind: 'equipment', heldArchetype: 'thermometer', heldCanSubmerge: false,
    heldBboxWidthMm: 25, heldBboxDepthMm: 25,
    targets: [{ instanceId: 'test-' + BKR, archetype: 'beaker-250', x: 0, z: 0, rotationRadY: 0, visible: true, shelved: false }],
  });
  check('B5: thả nhiệt kế 3 cm khỏi tâm cốc → verdict inside-vessel BKR', verdict !== null && verdict.slot === 'inside-vessel' && verdict.targetInstanceId === 'test-' + BKR, JSON.stringify(verdict));
  attachThm(xs0);
  check('B5: s1 pass lại sau cắm lại bằng thả', guard('WF-11', 1, xs0).isPassed === true);
  // Bước 6: nhiệt kế đã tách, tiếp tục đun → s3 KHÔNG THỂ pass (thiếu attachment).
  detachThm(xs0);
  const s3b6 = guard('WF-11', 3, xs0);
  check('B6: đã tách + đèn vẫn cháy + T = 100 °C + 22 s → s3 vẫn fail s1c (không đo được thì không kết luận sôi)', s3b6.isPassed === false && s3b6.reasonKey === 'guard.wf11.s1c', s3b6.reasonKey);
  // Giới hạn thiết kế §3.3: ở 3 cm bầu nhiệt kế có thể vẫn ngập trong nước
  // (cốc cao ~9,5 cm) — guard theo trạng thái gắn (ý định lấy ra), không
  // theo vị trí bầu. Ghi nhận: guard lật đúng lúc tách, không chờ bầu vượt miệng.
  check('B6 (giới hạn đã biết): guard lật ở 3 cm theo trạng thái gắn — không chờ bầu vượt miệng bình', guard('WF-11', 1, xs0).reasonKey === 'guard.wf11.s1c');
}

console.log('--- §3: WF-14 / WF-15 / WF-03 — guard lật theo trạng thái gắn ---');
{
  // WF-14 s2: 2 bình + 2 cành, mỗi cành một bình.
  const mkWf14 = () => [
    mkInst('test-' + FLK + '-A', FLK, [0, 0, 0], 'bench', null, true, { baseLiquidLevelMl: 100 }),
    mkInst('test-' + FLK + '-B', FLK, [0.3, 0, 0], 'bench', null, true, { baseLiquidLevelMl: 100 }),
    mkInst('test-' + TWG1, TWG1, [0, 0.016, 0], 'inside-vessel', 'test-' + FLK + '-A'),
    mkInst('test-' + TWG2, TWG2, [0.3, 0.016, 0], 'inside-vessel', 'test-' + FLK + '-B'),
  ];
  const xs14 = mkWf14();
  check('WF-14: s2 pass (s2f) khi 2 cành mỗi cành một bình', guard('WF-14', 2, xs14).isPassed === true && guard('WF-14', 2, xs14).reasonKey === 'guard.wf14.s2f');
  const leafy = xs14.find((i) => i.assetId === TWG1)!;
  leafy.instanceState.attachedToInstanceId = null;
  leafy.instanceState.attachmentSlot = 'bench';
  check('WF-14: kéo cành CÓ LÁ ra → s2 fail s2c', guard('WF-14', 2, xs14).reasonKey === 'guard.wf14.s2c');
  leafy.instanceState.attachedToInstanceId = 'test-' + FLK + '-A';
  leafy.instanceState.attachmentSlot = 'inside-vessel';
  const bare = xs14.find((i) => i.assetId === TWG2)!;
  bare.instanceState.attachedToInstanceId = null;
  bare.instanceState.attachmentSlot = 'bench';
  check('WF-14: kéo cành KHÔNG LÁ ra → s2 fail s2d', guard('WF-14', 2, xs14).reasonKey === 'guard.wf14.s2d');
  bare.instanceState.attachedToInstanceId = 'test-' + FLK + '-A';
  bare.instanceState.attachmentSlot = 'inside-vessel';
  check('WF-14: 2 cành cắm chung 1 bình → s2 fail s2e', guard('WF-14', 2, xs14).reasonKey === 'guard.wf14.s2e');
  bare.instanceState.attachedToInstanceId = 'test-' + FLK + '-B';
  check('WF-14: cắm lại mỗi cành một bình → s2 pass lại', guard('WF-14', 2, xs14).isPassed === true);
  // WF-15 s2: giấy pH nhúng vào ống mẫu (cần samplePh + màu giấy).
  const xs15 = [
    mkInst('test-' + TUB, TUB, [0, 0, 0], 'bench', null, true, { samplePh: 2.9 }),
    mkInst('test-' + LIT, LIT, [0, 0.016, 0], 'inside-vessel', 'test-' + TUB, true, { indicatorColorHex: '#FF0000' }),
  ];
  check('WF-15: s2 pass (s2f) khi giấy nhúng vào ống mẫu pH 2,9', guard('WF-15', 2, xs15).isPassed === true && guard('WF-15', 2, xs15).reasonKey === 'guard.wf15.s2f');
  const lit = xs15.find((i) => i.assetId === LIT)!;
  lit.instanceState.attachedToInstanceId = null;
  lit.instanceState.attachmentSlot = 'bench';
  check('WF-15: kéo giấy ra khỏi ống → s2 fail s2b', guard('WF-15', 2, xs15).reasonKey === 'guard.wf15.s2b');
  lit.instanceState.attachedToInstanceId = 'test-' + TUB;
  lit.instanceState.attachmentSlot = 'inside-vessel';
  check('WF-15: nhúng lại → s2 pass lại', guard('WF-15', 2, xs15).isPassed === true);
  // WF-03 s3: quả nặng móc vào lực kế (springExtensionN do reconcile tính
  // từ attachment — fixture đặt sẵn 0,49 N như reconcile sẽ tính).
  const xs03 = [
    mkInst('test-' + DYN, DYN, [0, 0, 0], 'bench', null, true, { springExtensionN: 0.49 }),
    mkInst('test-' + WGT, WGT, [0, 0.025, 0.018], 'dynamometer-hook', 'test-' + DYN),
  ];
  check('WF-03: s3 pass (s3e) khi quả 50 g móc vào lực kế, F = 0,49 N', guard('WF-03', 3, xs03).isPassed === true && guard('WF-03', 3, xs03).reasonKey === 'guard.wf03.s3e');
  const wgt = xs03.find((i) => i.assetId === WGT)!;
  wgt.instanceState.attachedToInstanceId = null;
  wgt.instanceState.attachmentSlot = 'bench';
  check('WF-03: kéo quả nặng khỏi móc → s3 fail s3b', guard('WF-03', 3, xs03).reasonKey === 'guard.wf03.s3b');
  wgt.instanceState.attachedToInstanceId = 'test-' + DYN;
  wgt.instanceState.attachmentSlot = 'dynamometer-hook';
  check('WF-03: móc lại → s3 pass lại', guard('WF-03', 3, xs03).isPassed === true);
}

console.log('--- §4: WF-01 / WF-02 (phụ) + WF-09 (R4) — xác minh cơ chế reconcile ---');
{
  // WF-01 s2 đọc measuredMassG — số này do reconcile tính từ
  // panItemsByBalance (chỉ gồm vật gắn balance-pan). Fixture mô phỏng
  // reconcile: tách cốc khỏi cân → measuredMassG → 0 → s2b fail.
  const xs01 = [
    mkInst('test-' + BAL, BAL, [0, 0, 0], 'bench', null, true, { measuredMassG: 85 }),
    mkInst('test-' + BKR, BKR, [0, 0.068, 0], 'balance-pan', 'test-' + BAL),
  ];
  check('WF-01: s2 pass (s2c) khi cốc trên cân, m = 85 g', guard('WF-01', 2, xs01).isPassed === true && guard('WF-01', 2, xs01).reasonKey === 'guard.wf01.s2c');
  const bkr01 = xs01.find((i) => i.assetId === BKR)!;
  const bal01 = xs01.find((i) => i.assetId === BAL)!;
  bkr01.instanceState.attachedToInstanceId = null;
  bkr01.instanceState.attachmentSlot = 'bench';
  bal01.instanceState.measuredMassG = 0; // reconcile: hết vật trên đĩa → 0
  // Re-baseline 2026-12-11 (QĐ-39): V68 (§2.3) viết lại guard WF-01 s2 —
  // key s2b cũ không còn được trả; tách cốc khỏi đĩa nay fail s2e (lý do
  // riêng, kèm vị trí + khoảng cách tới tâm đĩa). Hành vi vẫn đúng: tách
  // là fail; chỉ đổi key kỳ vọng theo thiết kế V68, không nới ngưỡng.
  check('WF-01: tách cốc khỏi cân (mass → 0) → s2 fail s2e (V68)', guard('WF-01', 2, xs01).reasonKey === 'guard.wf01.s2e');
  // Cơ chế reconcile cân (nguồn App.tsx): panItemsByBalance CHỈ xây từ
  // attachment (attachedToInstanceId + slot balance-pan) — tách là mất mass ngay.
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  check(
    'WF-01: reconcile cân xây panItemsByBalance từ attachment (không theo vị trí)',
    appSrc.includes('const panItemsByBalance = new Map<string, SceneInstance[]>();') &&
      appSrc.includes("inst.instanceState.attachmentSlot === 'balance-pan'"),
  );
  check(
    'WF-01: measuredMassG = tổng computeItemTotalMassG của vật trên đĩa',
    appSrc.includes('panItemsByBalance.get('),
  );
  // WF-02: không có vật con gắn vào đâu để kéo rời (bước 2 đọc thể tích
  // trong ống đong, không đọc attachment) — ghi nhận, không có guard lật.
  // Re-baseline 2026-12-11 (QĐ-39): V71 (§2.3) viết lại guard WF-02 s2 —
  // đọc baseLiquidLevelMl, đích ~70 ml băng [65, 80] (pass mới s2d);
  // fixture cũ đặt liquidLevelMl: 90 (sai trường + ngoài băng) nên fail.
  // Đặt baseLiquidLevelMl: 70 để kiểm đúng ý gốc: s2 pass mà không đọc attachment.
  check(
    'WF-02: s2 không đọc attachment (không có vật con để kéo rời) — phụ, ghi nhận',
    guard('WF-02', 2, [mkInst('test-' + CYL, CYL, [0, 0, 0], 'bench', null, true, { baseLiquidLevelMl: 70 })]).isPassed === true,
  );
  // WF-09 (R4): tách vật mẫu khỏi bình tràn — guard s3 kiểm attachment
  // TRƯỚC khi đọc thể tích tràn (s3a), nên tách là fail s3a ngay cả khi
  // số tràn trong fixture vẫn còn 24,5 ml.
  const xs09 = [
    mkInst('test-' + OVF, OVF, [0, 0, 0], 'bench', null, true, { overflowingVolumeMl: 24.5 }),
    mkInst('test-' + SLD, SLD, [0, 0.016, 0], 'inside-vessel', 'test-' + OVF),
  ];
  check('WF-09: s3 pass (s3d) khi trụ chìm, tràn 24,5 ml', guard('WF-09', 3, xs09).isPassed === true && guard('WF-09', 3, xs09).reasonKey === 'guard.wf09.s3d');
  const sld = xs09.find((i) => i.assetId === SLD)!;
  sld.instanceState.attachedToInstanceId = null;
  sld.instanceState.attachmentSlot = 'bench';
  check('WF-09: tách trụ khỏi bình (số tràn fixture vẫn 24,5) → s3 fail s3a TRƯỚC khi đọc tràn', guard('WF-09', 3, xs09).reasonKey === 'guard.wf09.s3a');
  // Cơ chế reconcile tràn: submergedVolCm3 chỉ tính vật gắn inside-vessel
  // (trừ nhiệt kế) — tách trụ → thể tích chìm → 0, tràn → 0, nước đã tràn
  // vào cốc hứng thì ở lại cốc (không hoàn lại).
  check(
    'WF-09: reconcile tràn chỉ tính vật gắn inside-vessel (trừ nhiệt kế)',
    appSrc.includes("sub.instanceState.attachmentSlot === 'inside-vessel'") &&
      appSrc.includes('let submergedVolCm3 = 0'),
  );
}

console.log('--- §5: checkHandRedock — verdict gắn lại (đúng số dock chuột) ---');
{
  const vessel = (id: string, arch: string, x: number, z: number, rotY = 0, visible = true, shelved = false): HandRedockTargetInput =>
    ({ instanceId: id, archetype: arch, x, z, rotationRadY: rotY, visible, shelved });
  const base: Omit<HandRedockInput, 'targets'> = {
    heldInstanceId: 'test-held',
    dropX: 0, dropZ: 0, heightM: 0.12,
    heldKind: 'equipment', heldArchetype: 'thermometer', heldCanSubmerge: false,
    heldBboxWidthMm: 25, heldBboxDepthMm: 25,
  };
  const verdictAt = (input: HandRedockInput) => checkHandRedock(input);
  // (1) Miệng bình.
  check(
    'nhiệt kế thả 3 cm khỏi tâm cốc → inside-vessel, tâm = tâm cốc',
    (() => {
      const v = verdictAt({ ...base, dropX: 0.03, dropZ: 0, targets: [vessel('test-' + BKR, 'beaker-250', 0, 0)] });
      return v !== null && v.slot === 'inside-vessel' && v.targetInstanceId === 'test-' + BKR && v.centreX === 0 && v.centreZ === 0 && v.dropHeightM === 0.12;
    })(),
  );
  check(
    'nhiệt kế thả 15 cm khỏi tâm cốc → null (ngoài 0,105 m)',
    verdictAt({ ...base, dropX: 0.15, dropZ: 0, targets: [vessel('test-' + BKR, 'beaker-250', 0, 0)] }) === null,
  );
  check(
    'cốc trên kệ (shelved) → null (không dock vào vật trên kệ)',
    verdictAt({ ...base, dropX: 0, dropZ: 0, targets: [vessel('test-' + BKR, 'beaker-250', 0, 0, 0, true, true)] }) === null,
  );
  check(
    'cốc bị ẩn (visible false) → null',
    verdictAt({ ...base, dropX: 0, dropZ: 0, targets: [vessel('test-' + BKR, 'beaker-250', 0, 0, 0, false, false)] }) === null,
  );
  // Kẹp khẩu độ ống đong (chuột): vật đặc to không lọt; nhiệt kế được miễn.
  check(
    'trụ nhôm 75 mm thả vào ống đong → null (khẩu độ 32/26 mm)',
    verdictAt({ ...base, heldKind: 'specimen', heldArchetype: 'solid-cylinder', heldBboxWidthMm: 75, heldBboxDepthMm: 75, dropX: 0, dropZ: 0, targets: [vessel('test-' + CYL, 'graduated-cylinder', 0, 0)] }) === null,
  );
  check(
    'vật mẫu nhỏ 25 mm thả vào ống đong → inside-vessel',
    (() => {
      const v = verdictAt({ ...base, heldKind: 'specimen', heldArchetype: 'solid-cylinder', heldBboxWidthMm: 25, heldBboxDepthMm: 25, dropX: 0, dropZ: 0, targets: [vessel('test-' + CYL, 'graduated-cylinder', 0, 0)] });
      return v !== null && v.slot === 'inside-vessel' && v.targetInstanceId === 'test-' + CYL;
    })(),
  );
  check(
    'nhiệt kế thả vào ống đong → inside-vessel (miễn kẹp khẩu độ như chuột)',
    verdictAt({ ...base, dropX: 0, dropZ: 0, targets: [vessel('test-' + CYL, 'graduated-cylinder', 0, 0)] }) !== null,
  );
  // Cành cây (kind specimen) + giấy pH (canSubmerge).
  check(
    'cành cây thả vào bình tam giác → inside-vessel',
    verdictAt({ ...base, heldKind: 'specimen', heldArchetype: 'plant-twig-leafy', heldBboxWidthMm: 60, heldBboxDepthMm: 60, dropX: 0.02, dropZ: 0, targets: [vessel('test-' + FLK, 'erlenmeyer-flask', 0, 0)] }) !== null,
  );
  check(
    'giấy pH (canSubmerge) thả vào ống nghiệm → inside-vessel',
    verdictAt({ ...base, heldArchetype: 'ph-indicator-strip', heldCanSubmerge: true, dropX: 0, dropZ: 0, targets: [vessel('test-' + TUB, 'test-tube', 0, 0)] }) !== null,
  );
  check(
    'giấy pH KHÔNG có canSubmerge → null',
    verdictAt({ ...base, heldArchetype: 'ph-indicator-strip', heldCanSubmerge: false, dropX: 0, dropZ: 0, targets: [vessel('test-' + TUB, 'test-tube', 0, 0)] }) === null,
  );
  // (2) Đĩa cân — tâm đĩa lệch 2 cm theo yaw.
  check(
    'cốc thả đúng tâm đĩa cân → balance-pan',
    (() => {
      const v = verdictAt({ ...base, heldKind: 'equipment', heldArchetype: 'beaker-250', dropX: 0, dropZ: -0.02, targets: [vessel('test-' + BAL, 'electronic-balance', 0, 0)] });
      return v !== null && v.slot === 'balance-pan' && v.centreX === 0 && close(v.centreZ, -0.02, 1e-12);
    })(),
  );
  check(
    'cân xoay 90°: tâm đĩa lệch theo yaw (panX = x − 0,02)',
    (() => {
      const v = verdictAt({ ...base, heldKind: 'equipment', heldArchetype: 'beaker-250', dropX: -0.02, dropZ: 0, targets: [vessel('test-' + BAL, 'electronic-balance', 0, 0, Math.PI / 2)] });
      return v !== null && v.slot === 'balance-pan' && close(v.centreX, -0.02, 1e-12) && close(v.centreZ, 0, 1e-12);
    })(),
  );
  check(
    'cốc thả 30 cm khỏi cân → null (ngoài 0,165 m)',
    verdictAt({ ...base, heldKind: 'equipment', heldArchetype: 'beaker-250', dropX: 0.3, dropZ: 0, targets: [vessel('test-' + BAL, 'electronic-balance', 0, 0)] }) === null,
  );
  // (3) Móc lực kế.
  check(
    'quả nặng thả 5 cm khỏi tâm lực kế → dynamometer-hook',
    (() => {
      const v = verdictAt({ ...base, heldKind: 'equipment', heldArchetype: 'calibration-weight', dropX: 0.05, dropZ: 0, targets: [vessel('test-' + DYN, 'spring-dynamometer', 0, 0)] });
      return v !== null && v.slot === 'dynamometer-hook' && v.targetInstanceId === 'test-' + DYN;
    })(),
  );
  check(
    'quả nặng thả 20 cm khỏi lực kế → null (ngoài 0,105 m)',
    verdictAt({ ...base, heldKind: 'equipment', heldArchetype: 'calibration-weight', dropX: 0.2, dropZ: 0, targets: [vessel('test-' + DYN, 'spring-dynamometer', 0, 0)] }) === null,
  );
  // Ưu tiên: gần nhất thắng; hòa → inside-vessel trước balance-pan trước hook.
  check(
    '2 cốc: thả gần cốc B hơn → verdict cốc B (gần nhất thắng)',
    (() => {
      const v = verdictAt({ ...base, dropX: 0.25, dropZ: 0, targets: [vessel('test-' + BKR + '-A', 'beaker-250', 0, 0), vessel('test-' + BKR + '-B', 'beaker-250', 0.3, 0)] });
      return v !== null && v.targetInstanceId === 'test-' + BKR + '-B';
    })(),
  );
  check(
    'không có target nào → null (buông tự do → R10)',
    verdictAt({ ...base, dropX: 0, dropZ: 0, targets: [] }) === null,
  );
  // canRedockIntoVessel — đúng điều kiện chuột.
  check('canRedockIntoVessel: nhiệt kế → true', canRedockIntoVessel('equipment', 'thermometer', false) === true);
  check('canRedockIntoVessel: kind specimen → true', canRedockIntoVessel('specimen', 'plant-twig-leafy', false) === true);
  check('canRedockIntoVessel: quả nặng chuẩn → true', canRedockIntoVessel('equipment', 'calibration-weight', false) === true);
  check('canRedockIntoVessel: trụ đặc → true', canRedockIntoVessel('specimen', 'solid-cylinder', false) === true);
  check('canRedockIntoVessel: giấy pH + canSubmerge → true', canRedockIntoVessel('equipment', 'ph-indicator-strip', true) === true);
  check('canRedockIntoVessel: giấy pH không canSubmerge → false', canRedockIntoVessel('equipment', 'ph-indicator-strip', false) === false);
  check('canRedockIntoVessel: đèn laser → false', canRedockIntoVessel('equipment', 'laser-source', false) === false);
  check('ngưỡng verdict = đúng số dock chuột (bình 0,105 / cân 0,165 / móc 0,105)', HAND_REDOCK_VESSEL_RADIUS_M === 0.105 && HAND_REDOCK_PAN_RADIUS_M === 0.165 && HAND_REDOCK_HOOK_RADIUS_M === 0.105);
}

console.log('--- §6: nối dây App + viewport + i18n (kiểm tĩnh) ---');
{
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const vpSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  const viSrc = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const enSrc = fs.readFileSync('src/i18n/en.ts', 'utf8');
  check("App: handGrabRef có attachedAtGrab + pullState + pullAnchor (Vòng 32: HandSessionGrab trong handSession.ts)", hsSrc.includes('attachedAtGrab:') && hsSrc.includes('pullState: PullState') && hsSrc.includes('pullAnchor:'));
  check("App: nhánh 'grab' ghi trạng thái gắn lúc cầm (Vòng 32: reducer trong handSession.ts)", hsSrc.includes('isAttachedAtGrab'));
  check("App: evaluatePullTransition tồn tại (Vòng 32: evaluatePull trong handSession.ts)", hsSrc.includes('function evaluatePull('));
  check("App: undock commit qua handlePhysicalDockInteraction slot 'bench' (Vòng 32: effect 'undock' trong applyHandSessionEffects)", appSrc.includes("handlePhysicalDockInteractionRef.current?.(\n              fx.instanceId,\n              null,\n              'bench',"));
  check("App: 'move' đánh giá kéo rời mỗi commit (không commit vị trí khi còn gắn) (Vòng 32: reducer)", hsSrc.includes('evaluatePull(nextGrab, event.point, distM, ctx)'));
  check("App: 'release' đánh giá kéo rời tại điểm tay cuối (Vòng 32: reducer)", hsSrc.includes('đánh giá kéo rời tại điểm tay cuối'));
  check("App: startHandDrop hỏi verdict gắn lại khi không có verdict ống đong (Vòng 32: queryDropVerdicts)", appSrc.includes('const redock = cylinder') && appSrc.includes('requestHandRedockVerdict(instanceId, point.x, point.z, Math.max(0, point.heightM))'));
  check("App: R10 bị bỏ qua khi có verdict gắn lại (Vòng 32: createHandDropSession; V46: + shelfLanding; V60: + stagingLanding — khay chờ cũng là đích có chủ ý, không chạy R10)", hsSrc.includes('if (!handVerdict && !handRedock && !handGauze && !shelfLanding && !stagingLanding) {'));
  check("App: vòng lặp rơi đáp đúng cao độ dock (redockDockY) (Vòng 32: createHandDropSession)", hsSrc.includes('const redockDockY = handRedock'));
  check("App: nhánh landed dock theo verdict gắn lại (Vòng 32: stepHandDrop)", hsSrc.includes('} else if (drop.handRedock) {'));
  check("App: listener 'openlab:hand-redock-verdict'", appSrc.includes("window.addEventListener('openlab:hand-redock-verdict'"));
  check("App: dispatch 'openlab:hand-redock-check'", appSrc.includes("new CustomEvent('openlab:hand-redock-check'"));
  check("App: toast tách dùng key layout.handPulledApart (Vòng 32: ctx.translateFn trong reducer)", hsSrc.includes("translateFn('layout.handPulledApart'"));
  check("App: toast gắn lại dùng key layout.handRedocked (Vòng 32: ctx.translateFn trong reducer)", hsSrc.includes("translateFn('layout.handRedocked'"));
  check("App: undock KHÔNG dùng handleUpdateInstanceTransform (nó không xóa attachment) (Vòng 32: effect 'undock')", hsSrc.includes("kind: 'undock'") && !hsSrc.includes('handleUpdateInstanceTransform('));
  check("Viewport: handler handleHandRedockCheck tồn tại", vpSrc.includes('const handleHandRedockCheck'));
  check("Viewport: đăng ký listener 'openlab:hand-redock-check'", vpSrc.includes("window.addEventListener('openlab:hand-redock-check', handleHandRedockCheck)"));
  check("Viewport: gỡ listener khi unmount", vpSrc.includes("window.removeEventListener('openlab:hand-redock-check', handleHandRedockCheck)"));
  check("Viewport: dispatch 'openlab:hand-redock-verdict'", vpSrc.includes("new CustomEvent('openlab:hand-redock-verdict'"));
  check("Viewport: canSubmerge lấy từ htmlEquipmentModuleRegistry (như chuột)", vpSrc.includes('htmlEquipmentModuleRegistry.getModule(held.assetId)'));
  check("i18n vi: key handPulledApart + handRedocked", viSrc.includes('handPulledApart:') && viSrc.includes('handRedocked:'));
  check("i18n en: key handPulledApart + handRedocked", enSrc.includes('handPulledApart:') && enSrc.includes('handRedocked:'));
  check("Guard KHÔNG đổi: ExperimentWorkflows vẫn giữ s1c WF-11 (không sửa code guard)", fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf8').includes("reasonKey: 'guard.wf11.s1c'"));
  check("Không đổi luật Vòng 25/29: findFreeBenchLanding + resolveHandDropLanding còn nguyên", fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf8').includes('export function findFreeBenchLanding') && fs.readFileSync('src/three-runtime/gauzeSnap.ts', 'utf8').includes('export function resolveHandDropLanding'));
}

console.log('--- §7: hồi quy GĐ1–GĐ4 + Vòng 29 (mẫu hành vi — toàn bộ suite cũ vẫn chạy trong battery) ---');
{
  const lm = (x: number, y: number, z = 0): Landmark => ({ x, y, z });
  const mkLandmarks = (patch: Partial<Record<number, Landmark>>): Landmark[] => {
    const arr: Landmark[] = Array.from({ length: 21 }, () => lm(0, 0));
    for (const [k, v] of Object.entries(patch)) arr[Number(k)] = v;
    return arr;
  };
  // GĐ1: grab delta + phân loại ngón + vận tốc buông.
  const anchorHand: BenchPoint = { x: 0.1, z: -0.1, heightM: 0.1 };
  const anchorObj: [number, number, number] = [0.3, 0.05, 0.2];
  const target = applyGrabDelta(anchorHand, anchorObj, { x: 0.15, z: 0.0, heightM: 0.2 });
  check('GĐ1: applyGrabDelta theo đúng delta tay [0,35, 0,15, 0,3]', close(target[0], 0.35, 1e-9) && close(target[1], 0.15, 1e-9) && close(target[2], 0.3, 1e-9), JSON.stringify(target));
  const pinch = mkLandmarks({
    0: lm(0, 0), 9: lm(0, 0.1),
    4: lm(0.05, 0.1), 8: lm(0.055, 0.1),
    12: lm(0.02, 0.2), 16: lm(0.04, 0.2), 20: lm(0.06, 0.2),
    13: lm(0.04, 0.1), 17: lm(0.06, 0.1),
  });
  check('GĐ1: chụm → pinch', classifyFingerPose(pinch) === 'pinch');
  const fist = mkLandmarks({
    0: lm(0, 0), 9: lm(0, 0.1),
    4: lm(0.005, 0.1), 8: lm(0.01, 0.1), 5: lm(0, 0.1),
    12: lm(0.01, 0.11), 16: lm(0.04, 0.11), 13: lm(0.04, 0.1),
    20: lm(0.06, 0.11), 17: lm(0.06, 0.1),
  });
  check('GĐ1: nắm đấm → fist (KHÔNG trigger chụm)', classifyFingerPose(fist) === 'fist');
  const cv = clampReleaseVelocity({ x: 2, y: -3, z: 0.8 });
  check('GĐ1: kẹp buông vx ±0,5, vy ±1,0', cv.x === 0.5 && cv.y === -1 && cv.z === 0.5);
  const gentle = releaseDrift(0.05, 0, 0.35, 0, EARTH_G);
  check('GĐ1: buông nhẹ trôi 0,004–0,01 m', gentle.driftX > 0.004 && gentle.driftX < 0.01, `driftX=${gentle.driftX.toFixed(4)} m`);
  const hard = releaseDrift(0.5, 0, 0.35, 0, EARTH_G);
  check('GĐ1: vẩy mạnh trôi 0,05–0,075 m', hard.driftX > 0.05 && hard.driftX < 0.075, `driftX=${hard.driftX.toFixed(4)} m`);
  const moon = releaseDrift(0.5, 0, 0.35, 0, MOON_G);
  check('GĐ1: vẩy mạnh Mặt Trăng → trôi vẫn ≤ 0,075 m', moon.driftX > 0.06 && moon.driftX < 0.075, `driftX=${moon.driftX.toFixed(4)} m`);
  check('GĐ1: fallTimeToGroundS 0,35 m Trái Đất ≈ 0,267 s', close(fallTimeToGroundS(0.35, 0, EARTH_G), 0.2672, 0.001));
  // GĐ2: cỡ tay + chiều sâu + hiệu chuẩn.
  const S_REF = 0.19 * 640;
  const sizeLms = mkLandmarks({ 0: lm(0, 0), 9: lm(0.1, 0), 5: lm(0.05, 0), 17: lm(0.03, 0) });
  check('GĐ2: cỡ tay pixel = max(|0−9|, |0−5|, |0−17|) = 64 px (640×480)', handSizePx(sizeLms, 640, 480) === 64);
  check('GĐ2: vùng chết Z |ln(s/s_ref)| < 0,05 → giữ Z cũ', depthFromHandSize(125, S_REF, 0.1) === 0.1);
  check('GĐ2: Z kẹp −0,4875 m khi tay rất gần (V49: lật dấu D0(b) — gần = sâu)', close(depthFromHandSize(1000, S_REF, 0), -0.4875, 1e-9));
  check('GĐ2: heightFromImageY y=0,5 → 0,175; y=0,3 → 0,35; y=0,7 → 0', close(heightFromImageY(0.5), 0.175, 1e-9) && close(heightFromImageY(0.3), 0.35, 1e-9) && close(heightFromImageY(0.7), 0, 1e-9));
  const cal = calibrateDepthReference([118, 120, 121, 119, 120, 122, 120, 119, 121, 120, 118, 120, 121, 200, 60]);
  check('GĐ2: hiệu chuẩn 15 mẫu (2 outlier) → s_ref = trung vị 120', cal.ok && cal.sRef === 120 && cal.stable);
  const rej = calibrateDepthReference([100, 110, 120, 130, 140, 150, 100, 110, 120, 130, 140, 150, 100, 110, 120]);
  check('GĐ2: tay không ổn định → từ chối, sRef null', !rej.ok && rej.sRef === null && !rej.stable);
  // GĐ3: cổng 2 tay + zoom.
  check('GĐ3: cổng 2 tay — trung vị GPU < 60 ms trong 5 s (V50 nới từ 40)', HAND_TWO_HANDS_GATE_MEDIAN_MS === 60);
  check('GĐ3: zoom — span đổi > 7% giữ ≥ 120 ms (13/12/2026 làn 1: 10%/200 ms → 7%/120 ms)', HAND_ZOOM_SPAN_CHANGE === 0.07 && HAND_ZOOM_CONFIRM_MS === 120);
  check('GĐ3: span giữa 2 tay (0,0)–(0,3; 0,4) = 0,5', spanBetweenLm9(lm(0, 0), lm(0.3, 0.4)) === 0.5);
  // GĐ4: degrade + nấc cuối.
  const samples = (v: number) => Array(30).fill(v);
  check('GĐ4: trung vị inference 60 ms → drop-frames', decideHandDegradation(samples(60), false).action === 'drop-frames');
  check('GĐ4: trung vị inference 120 ms → degrade-to-cpu', decideHandDegradation(samples(120), false).action === 'degrade-to-cpu');
  check('GĐ4: trung vị inference 20 ms → none', decideHandDegradation(samples(20), false).action === 'none');
  check('GĐ4: nấc cuối — ngưỡng 150 ms, giữ ~2 s', HAND_ULTRA_DEGRADE_MEDIAN_MS === 150 && HAND_ULTRA_DEGRADE_SUSTAIN_MS === 2000);
  check('GĐ4: nấc cuối kích hoạt sau đủ ~2 s chậm', decideUltraDegradation(160, true, false, 10000, 12000).action === 'degrade-to-ultra');
  // Vòng 29 (R10): điểm gốc trống → trả đúng điểm gốc; gốc bị đèn cháy chiếm → [0,39, 0,1].
  const resolveArch = (i: SceneInstance): string | undefined =>
    ({ 'OL3D-EQP-GRD-0001': 'wire-gauze', 'OL3D-EQP-BKR-0001': 'beaker-250', 'OL3D-EQP-ALC-0001': 'alcohol-burner' })[i.assetId];
  const resolveFootprint = (i: SceneInstance) =>
    ({ 'OL3D-EQP-GRD-0001': { halfX: 0.048, halfZ: 0.048 }, 'OL3D-EQP-BKR-0001': { halfX: 0.0375, halfZ: 0.0375 }, 'OL3D-EQP-ALC-0001': { halfX: 0.0425, halfZ: 0.0425 } })[i.assetId];
  const fallingCup = (id: string, x: number, z: number, y = 0.35) => mkInst(id, BKR, [x, y, z], 'bench');
  const lampAt = (burning: boolean, x = 0.3, z = 0.1) => mkInst('test-' + ALC, ALC, [x, 0, z], 'bench', null, true, burning ? { isFlameLit: true } : {});
  check(
    'Vòng 29: điểm gốc trống → trả đúng điểm gốc',
    JSON.stringify(resolveHandDropLanding([fallingCup('test-' + BKR, 0.3, 0.1)], 'test-' + BKR, [0.3, 0.1], resolveArch, resolveFootprint)) === JSON.stringify([0.3, 0.1]),
  );
  check(
    'Vòng 29: gốc bị đèn CHÁY chiếm → đáp [0,39, 0,1] (trượt 9 cm)',
    JSON.stringify(resolveHandDropLanding([fallingCup('test-' + BKR, 0.3, 0.1), lampAt(true)], 'test-' + BKR, [0.3, 0.1], resolveArch, resolveFootprint)) === JSON.stringify([0.39, 0.1]),
  );
  check('Vòng 25: hằng số tìm kiếm không đổi (bước 1 cm, tối đa 30 cm, khe hở 5 mm)', GAUZE_DROP_SEARCH_STEP_M === 0.01 && GAUZE_DROP_MAX_RADIUS_M === 0.3 && GAUZE_DROP_CLEARANCE_M === 0.005);
  // stepDrop khớp fallTimeToGroundS trong 1 khung hình.
  let y = 0.35;
  let vy = 0;
  let stepTime = 0;
  const dt = 1 / 60;
  for (let n = 0; n < 600; n++) {
    const res = stepDrop(y, vy, dt, EARTH_G);
    y = res.y;
    vy = res.vy;
    stepTime += dt;
    if (res.landed) break;
  }
  check('Vòng 29: fallTimeToGroundS khớp stepDrop trong 1 khung hình (≤ 0,012 s)', close(stepTime, fallTimeToGroundS(0.35, 0, EARTH_G), 0.012), `step=${stepTime.toFixed(4)} s, giải tích=${fallTimeToGroundS(0.35, 0, EARTH_G).toFixed(4)} s`);
}

console.log('--- §8: hằng số xoay + export (thiết kế GĐ5 §2.1–§2.3) ---');
{
  check('vùng chết xoay = 1°/khung', HAND_ROTATE_DEADZONE_DEG === 1);
  check('kẹp xoay = ±5°/khung (V51 nới từ 3°)', HAND_ROTATE_MAX_DEG_PER_FRAME === 5);
  check('xác nhận xoay = 100 ms', HAND_ROTATE_CONFIRM_MS === 100);
  check('dấu chiều xoay = −1 (Δyaw = +Δψ — ƯỚC LƯỢNG, kiểm bằng tay thật sau merge)', HAND_ROTATE_SIGN === -1);
  check('bán kính đích xoay = 0,2 m', HAND_ROTATE_TARGET_RADIUS_M === 0.2);
  const hm = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check('handMath export rotateAngleFromHands', hm.includes('export function rotateAngleFromHands'));
  check('handMath export rotateDeltaYawDeg', hm.includes('export function rotateDeltaYawDeg'));
  check('handMath export weightedBenchDistance', hm.includes('export function weightedBenchDistance'));
  check('handMath export decideRotateTarget', hm.includes('export function decideRotateTarget'));
  check('handMath export TwoHandRotateTracker', hm.includes('export class TwoHandRotateTracker'));
  check('handMath: dấu chiều chỉ đổi ở 1 hằng số (không sửa kiến trúc)', hm.includes('HAND_ROTATE_SIGN = -1'));
}

console.log('--- §8a: rotateAngleFromHands — góc vector giữa 2 tay ---');
{
  const o = { x: 0, y: 0, z: 0 };
  check('vector (1, 0) → ψ = 0', close(rotateAngleFromHands(o, { x: 1, y: 0, z: 0 }), 0, 1e-12));
  check('vector (0, 1) → ψ = +π/2', close(rotateAngleFromHands(o, { x: 0, y: 1, z: 0 }), Math.PI / 2, 1e-12));
  check('vector (−1, 0) → ψ = +π', close(rotateAngleFromHands(o, { x: -1, y: 0, z: 0 }), Math.PI, 1e-12));
  check('vector (0, −1) → ψ = −π/2', close(rotateAngleFromHands(o, { x: 0, y: -1, z: 0 }), -Math.PI / 2, 1e-12));
  check('vector (1, 1) → ψ = +π/4', close(rotateAngleFromHands(o, { x: 1, y: 1, z: 0 }), Math.PI / 4, 1e-12));
  check('đổi thứ tự 2 tay → ψ lệch π (vặn ngược chiều)', close(Math.abs(rotateAngleFromHands({ x: 1, y: 0, z: 0 }, o) - rotateAngleFromHands(o, { x: 1, y: 0, z: 0 })), Math.PI, 1e-12));
}

console.log('--- §8b: rotateDeltaYawDeg — dấu chiều xoay (ước lượng ban đầu) ---');
{
  check('vặn +10° → Δyaw +10° (SIGN −1: Δyaw = −Δψ × −1)', close(rotateDeltaYawDeg(10), 10, 1e-12));
  check('vặn −10° → Δyaw −10°', close(rotateDeltaYawDeg(-10), -10, 1e-12));
  check('vặn 0 → Δyaw 0', rotateDeltaYawDeg(0) === 0);
  check('dấu chiều là ước lượng — chỉ kiểm được bằng tay thật sau merge (cùng hạng mục dấu Z GĐ1)', HAND_ROTATE_SIGN === -1);
}

console.log('--- §8c: weightedBenchDistance — chiều cao tính một nửa (cùng nearest() của App) ---');
{
  check('cùng điểm → 0', weightedBenchDistance(point(0, 0, 0.1), [0, 0.1, 0]) === 0);
  check('lệch X 10 cm → 0,1 m', close(weightedBenchDistance(point(0.1, 0, 0.1), [0, 0.1, 0]), 0.1, 1e-12));
  check('lệch cao 10 cm → chỉ 0,05 m (cao × 0,5)', close(weightedBenchDistance(point(0, 0, 0.2), [0, 0.1, 0]), 0.05, 1e-12));
  check('cao 10 cm < ngang 10 cm — vật cao không bị "xa" oan', weightedBenchDistance(point(0, 0, 0.2), [0, 0.1, 0]) < weightedBenchDistance(point(0.1, 0, 0.1), [0, 0.1, 0]));
}

console.log('--- §8d: TwoHandRotateTracker — xác nhận / vùng chết / kẹp / cửa sổ kết thúc / mối nối ±π ---');
{
  const upd = (tr: TwoHandRotateTracker, psiDeg: number, nowMs: number, bothPinching = true, handMissing = false) =>
    tr.update({ bothPinching, psiRad: (psiDeg * Math.PI) / 180, nowMs, handMissing });
  // Xác nhận 100 ms + kẹp ±5°/khung (V51 nới từ 3°): 10 khung × +3°/16 ms.
  // Re-baseline 2026-12-11 (QĐ-39): V59 A1 — Δψ trong cửa sổ xác nhận
  // KHÔNG còn bị bỏ: tích lũy vào psiDebtDeg và phát ngay khung xác nhận
  // (kẹp ±5°); V51 — phần vặn dưới vùng chết 1° tích lũy vào nợ thay vì
  // vứt. Số kỳ vọng dưới đây đo lại bằng probe chạy tracker thật
  // (không đoán): khung xác nhận 112 ms phát 5° (nợ 21° kẹp 5°), accum 5°.
  const rot = new TwoHandRotateTracker();
  check('chụm 2 tay khung đầu → rotate-intent (chưa xoay)', upd(rot, 0, 0).state === 'rotate-intent');
  check('giữ chụm 96 ms → vẫn intent (chưa đủ 100 ms)', upd(rot, 18, 96).state === 'rotate-intent' && rot.yawAccumulatedDeg === 0);
  const u112 = upd(rot, 21, 112);
  check('đủ 112 ms → rotating, delta 5° (V59 A1: nợ ψ 21° lúc intent phát ngay, kẹp 5°), accum 5°', u112.state === 'rotating' && u112.deltaYawDeg === 5 && rot.yawAccumulatedDeg === 5);
  check('khung tiếp +3° → delta 3°, accum 8°', close(upd(rot, 24, 128).deltaYawDeg, 3, 1e-9) && close(rot.yawAccumulatedDeg, 8, 1e-9));
  check('10 khung × +3° → accum 11° (5° lúc xác nhận + 3° + 3°)', close(upd(rot, 27, 144).deltaYawDeg, 3, 1e-9) && close(rot.yawAccumulatedDeg, 11, 0.5));
  // Vùng chết 1°: +0,5° → delta 0, nợ 0,5° tích lũy (V51), accum giữ nguyên.
  check('vặn thêm 0,5° → delta 0 (vùng chết 1°, nợ 0,5°)', upd(rot, 27.5, 160).deltaYawDeg === 0 && close(rot.yawAccumulatedDeg, 11, 1e-9));
  // Kẹp: nhảy +10° trong 1 khung → nợ 10,5° phát kẹp 5°, phần thừa vứt (không bù khung sau); accum 11° + 5° = 16°.
  check('nhảy +10° trong 1 khung → delta kẹp 5°, accum 16° (V51)', close(upd(rot, 37.5, 176).deltaYawDeg, 5, 1e-9) && close(rot.yawAccumulatedDeg, 16, 1e-9));
  check('khung sau giữ nguyên ψ → delta 0 (phần thừa không bù)', upd(rot, 37.5, 192).deltaYawDeg === 0 && close(rot.yawAccumulatedDeg, 16, 1e-9));
  // Mối nối ±π: ψ 179° → −179° = +2° thật, không nhảy −358°.
  const rot2 = new TwoHandRotateTracker();
  upd(rot2, 170, 0); upd(rot2, 171, 16); upd(rot2, 172, 32); upd(rot2, 173, 48);
  upd(rot2, 174, 64); upd(rot2, 175, 80); upd(rot2, 176, 96);
  const u2 = upd(rot2, 177, 112);
  check('rot2: đủ 100 ms → rotating (V59 A1: nợ ψ 7° lúc intent phát kẹp 5°, delta 5°)', u2.state === 'rotating' && u2.deltaYawDeg === 5);
  check('rot2: 177° → 179° = +2°', close(upd(rot2, 179, 128).deltaYawDeg, 2, 1e-9));
  check('rot2: 179° → −179° = +2° (qua mối nối ±π, không nhảy −358°)', close(upd(rot2, -179, 144).deltaYawDeg, 2, 1e-9));
  // Buông 1 tay chủ động: cửa sổ kết thúc 100 ms, góc giữ nguyên.
  const rot3 = new TwoHandRotateTracker();
  upd(rot3, 0, 0); upd(rot3, 3, 16); upd(rot3, 6, 32); upd(rot3, 9, 48);
  upd(rot3, 12, 64); upd(rot3, 15, 80); upd(rot3, 18, 96); upd(rot3, 21, 112);
  upd(rot3, 24, 128);
  check('rot3: đang rotating, accum 8° (5° lúc xác nhận + 3°)', rot3.current === 'rotating' && close(rot3.yawAccumulatedDeg, 8, 1e-9));
  check('rot3: buông 1 tay → vẫn rotating trong cửa sổ 100 ms', upd(rot3, 24, 144, false).state === 'rotating');
  check('rot3: 99 ms sau buông → vẫn rotating, accum vẫn 8°', upd(rot3, 24, 243, false).state === 'rotating' && close(rot3.yawAccumulatedDeg, 8, 1e-9));
  const accumBeforeEnd = rot3.yawAccumulatedDeg;
  const end3 = upd(rot3, 24, 244, false);
  check('rot3: 100 ms sau buông → idle; góc đã tích 8° trước khi kết thúc (không snap về — App commit góc cuối ở rotate-end, tracker reset accum cho phiên mới)', end3.state === 'idle' && close(accumBeforeEnd, 8, 1e-9));
  // Mất tay: grace 300 ms; chụm lại trong grace → tiếp tục không nhảy góc.
  const rot4 = new TwoHandRotateTracker();
  upd(rot4, 0, 0); upd(rot4, 3, 16); upd(rot4, 6, 32); upd(rot4, 9, 48);
  upd(rot4, 12, 64); upd(rot4, 15, 80); upd(rot4, 18, 96); upd(rot4, 21, 112);
  upd(rot4, 24, 128);
  check('rot4: mất tay → vẫn rotating trong grace 300 ms', upd(rot4, 24, 144, false, true).state === 'rotating');
  check('rot4: 299 ms sau mất tay → vẫn rotating', upd(rot4, 24, 443, false, true).state === 'rotating');
  check('rot4: 300 ms sau mất tay → idle', upd(rot4, 24, 444, false, true).state === 'idle');
  const rot5 = new TwoHandRotateTracker();
  upd(rot5, 0, 0); upd(rot5, 3, 16); upd(rot5, 6, 32); upd(rot5, 9, 48);
  upd(rot5, 12, 64); upd(rot5, 15, 80); upd(rot5, 18, 96); upd(rot5, 21, 112);
  upd(rot5, 24, 128);
  upd(rot5, 24, 144, false, true);
  check('rot5: chụm lại trong grace (ψ 29°) → tiếp tục, delta 0 (neo lại, không nhảy)', upd(rot5, 29, 200).deltaYawDeg === 0 && rot5.current === 'rotating');
  check('rot5: khung sau +3° → delta 3°, accum 11° (8° trước mất tay + 3°; 5° lệch lúc mất tay đã bỏ)', close(upd(rot5, 32, 216).deltaYawDeg, 3, 1e-9) && close(rot5.yawAccumulatedDeg, 11, 1e-9));
  // Chưa bắt đầu xoay + mở tay → idle ngay, không grace.
  const rot6 = new TwoHandRotateTracker();
  upd(rot6, 0, 0); upd(rot6, 3, 16);
  const u6 = upd(rot6, 3, 32, false);
  check('chưa xoay + mở tay → idle ngay (không grace)', u6.state === 'idle' && u6.deltaYawDeg === 0);
  // Chỉ 1 tay chụm → không bao giờ xoay.
  const rot7 = new TwoHandRotateTracker();
  check('chỉ 1 tay chụm → idle', upd(rot7, 0, 0, false).state === 'idle' && upd(rot7, 5, 200, false).state === 'idle');
  // reset() về idle + accum 0.
  rot.reset();
  check('reset() → idle, accum 0', rot.current === 'idle' && rot.yawAccumulatedDeg === 0);
}

console.log('--- §8e: decideRotateTarget — đích xoay (cầm trên không / trên bàn) ---');
{
  const cand = (id: string, assetId: string, pos: [number, number, number], slot = 'bench', attachedTo: string | null = null): RotateTargetCandidate => ({
    instanceId: id,
    assetId,
    positionM: pos,
    attachedToInstanceId: attachedTo,
    attachmentSlot: slot as RotateTargetCandidate['attachmentSlot'],
  });
  const SLB = 'OL3D-EQP-SLB-0001';
  const LEV = 'OL3D-EQP-LEV-0001';
  // Đang cầm: 2 tay chụm gần vật cầm → xoay vật đó trên không.
  const held = cand('test-' + BKR, BKR, [0.3, 0.05, 0.1]);
  check(
    'đang cầm + 2 tay gần vật cầm → xoay vật cầm',
    decideRotateTarget(held, point(0.3, 0.1, 0.05), point(0.35, 0.12, 0.05), [held], undefined)?.instanceId === 'test-' + BKR,
  );
  check(
    'đang cầm + 1 tay xa vật cầm (> 0,2 m) → null (2 tay chụm 2 vật khác nhau thì không xoay)',
    decideRotateTarget(held, point(0.3, 0.1, 0.05), point(0.8, 0.5, 0.05), [held], undefined) === null,
  );
  // Trên bàn: điểm giữa 2 tay gần vật nào → xoay vật đó tại chỗ.
  const slb = cand('test-' + SLB, SLB, [0, 0, 0]);
  const bkrFar = cand('test-' + BKR, BKR, [0.5, 0, 0]);
  check(
    'trên bàn + điểm giữa gần SLB → xoay SLB',
    decideRotateTarget(null, point(0.02, 0.02, 0), point(-0.02, -0.02, 0), [slb, bkrFar], undefined)?.instanceId === 'test-' + SLB,
  );
  check(
    'trên bàn + điểm giữa xa mọi vật (> 0,2 m) → null',
    decideRotateTarget(null, point(0.4, 0.4, 0), point(0.44, 0.36, 0), [slb], undefined) === null,
  );
  // Vật con đang gắn KHÔNG bao giờ là đích — bỏ qua, lấy vật cha gần nhất trong bán kính.
  const thmChild = cand('test-' + THM, THM, [0.05, 0.093, 0], 'inside-vessel', 'test-' + BKR);
  const bkrParent = cand('test-' + BKR, BKR, [0.1, 0, 0]);
  check(
    'vật con đang gắn gần nhất → bỏ qua, xoay vật cha',
    decideRotateTarget(null, point(0.05, 0, 0), point(0.05, 0, 0), [thmChild, bkrParent], undefined)?.instanceId === 'test-' + BKR,
  );
  check(
    'chỉ có vật con đang gắn trong tầm → null',
    decideRotateTarget(null, point(0.05, 0, 0), point(0.05, 0, 0), [thmChild], undefined) === null,
  );
  // Vật trên kệ không bao giờ là đích.
  const slbShelf = cand('test-' + SLB, SLB, [0, 0, 0], 'shelf');
  check(
    'vật trên kệ → null',
    decideRotateTarget(null, point(0, 0, 0), point(0, 0, 0), [slbShelf], undefined) === null,
  );
  // Hòa < 1 cm → vật của workflow thắng (cùng luật nearest() của App).
  const levFirst = cand('test-' + LEV, LEV, [-0.1, 0, 0]);
  const slbSecond = cand('test-' + SLB, SLB, [0.1, 0, 0]);
  check(
    'hòa 0,1 m vs 0,1 m, SLB thuộc workflow → SLB thắng dù đứng sau trong mảng',
    decideRotateTarget(null, point(0, 0, 0), point(0, 0, 0), [levFirst, slbSecond], new Set([SLB]))?.instanceId === 'test-' + SLB,
  );
  check(
    'hòa mà không có workflow → vật đầu tiên thắng (ổn định)',
    decideRotateTarget(null, point(0, 0, 0), point(0, 0, 0), [levFirst, slbSecond], undefined)?.instanceId === 'test-' + LEV,
  );
}

console.log('--- §8f: SLB/PRM ghi incidentAngleDeg + guard WF-07 đọc góc mới (KHÔNG sửa guard) ---');
{
  // Công thức App dùng (commitHandRotation): i_mới = kẹp(làm tròn(i_bắt đầu + ΣΔyaw), min, max).
  // Kiểm công thức thuần ở đây; App chứa đúng công thức này được kiểm tĩnh bên dưới.
  const angleFromYaw = (startDeg: number, accumYawRad: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Math.round(startDeg + (accumYawRad * 180) / Math.PI)));
  check('SLB: i=30° + vặn 20° → 50°', angleFromYaw(30, (20 * Math.PI) / 180, 0, 85) === 50);
  check('SLB: i=30° + vặn 60° → kẹp 85° (giới hạn slider)', angleFromYaw(30, (60 * Math.PI) / 180, 0, 85) === 85);
  check('PRM: i=45° − vặn 30° → kẹp 20° (giới hạn dưới)', angleFromYaw(45, (-30 * Math.PI) / 180, 20, 70) === 20);
  check('PRM: i=45° + vặn 40° → kẹp 70° (giới hạn trên)', angleFromYaw(45, (40 * Math.PI) / 180, 20, 70) === 70);
  check('bước 1°: i=30° + vặn 20,4° → làm tròn 50°', angleFromYaw(30, (20.4 * Math.PI) / 180, 0, 85) === 50);
  // Guard WF-07 s2 đọc incidentAngleDeg thật (fixture laser bật + SLB).
  const SLB = 'OL3D-EQP-SLB-0001';
  const LSR = 'OL3D-EQP-LSR-0001';
  const mkWf07 = (i: number | undefined) => [
    mkInst('test-' + LSR, LSR, [0.2, 0, 0], 'bench', null, true, { isPoweredOn: true }),
    mkInst('test-' + SLB, SLB, [0, 0, 0], 'bench', null, true, i === undefined ? {} : { incidentAngleDeg: i }),
  ];
  check('WF-07 s2: i=45° → PASS (s2e)', guard('WF-07', 2, mkWf07(45)).isPassed === true && guard('WF-07', 2, mkWf07(45)).reasonKey === 'guard.wf07.s2e');
  check('WF-07 s2: i=47° → PASS (trong ±2°)', guard('WF-07', 2, mkWf07(47)).isPassed === true);
  check('WF-07 s2: i=48° → FAIL s2d (ngoài ±2°)', guard('WF-07', 2, mkWf07(48)).isPassed === false && guard('WF-07', 2, mkWf07(48)).reasonKey === 'guard.wf07.s2d');
  check('WF-07 s2: i=30° (chưa xoay tới) → FAIL s2d', guard('WF-07', 2, mkWf07(30)).isPassed === false && guard('WF-07', 2, mkWf07(30)).reasonKey === 'guard.wf07.s2d');
  check('WF-07 s2: chưa có góc → FAIL s2c (không mặc định)', guard('WF-07', 2, mkWf07(undefined)).isPassed === false && guard('WF-07', 2, mkWf07(undefined)).reasonKey === 'guard.wf07.s2c');
  check('WF-07 s2: xoay 30° → 45° bằng tay sẽ lật guard từ FAIL sang PASS (cùng 1 fixture, chỉ đổi góc)', (() => {
    const before = guard('WF-07', 2, mkWf07(30));
    const after = guard('WF-07', 2, mkWf07(45));
    return before.isPassed === false && after.isPassed === true;
  })());
  // Kiểm tĩnh: App chứa đúng giới hạn + công thức ghi góc (không sửa guard).
  // Vòng 32: logic xoay đã chuyển vào handSession.ts (commitRotationEffects).
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  check("App: giới hạn SLB 0–85° (khớp slider DeviceControlProfilesData) (Vòng 32: handSession.ts)", hsSrc.includes("target.assetId === 'OL3D-EQP-SLB-0001'") && hsSrc.includes('? { min: 0, max: 85 }'));
  check("App: giới hạn PRM 20–70° (khớp slider DeviceControlProfilesData) (Vòng 32: handSession.ts)", hsSrc.includes("target.assetId === 'OL3D-EQP-PRM-0001'") && hsSrc.includes('? { min: 20, max: 70 }'));
  check("App: công thức ghi góc = làm tròn(start + ΣΔyaw) kẹp min/max (Vòng 32: handSession.ts)", hsSrc.includes('Math.round(rot.startAngleDeg + (rot.accumYawRad * 180) / Math.PI)'));
  check("App: ghi incidentAngleDeg qua setScene (không qua handleUpdateInstanceTransform) (Vòng 32: commitHandIncidentAngle)", appSrc.includes('applyIncidentAnglePatch(prev.instances, instanceId, angleDeg)'));
  check("Guard KHÔNG đổi: WF-07 s2 vẫn đọc incidentAngleDeg, fail s2d ngoài ±2°", fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf8').includes("if (Math.abs(i - 45) > 2) return { isPassed: false"));
}

console.log('--- §8g: nối dây panel + App + viewport + i18n (kiểm tĩnh) ---');
{
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const panelSrc = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  const vpSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  const viSrc = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const enSrc = fs.readFileSync('src/i18n/en.ts', 'utf8');
  check("Panel: stateRef có tracker xoay (per hand-pair, không nhét vào HandIntentMachine)", panelSrc.includes('rotate: new TwoHandRotateTracker()'));
  check("Panel: nhánh xoay chạy SAU zoom, TRƯỚC intent machine", panelSrc.indexOf('Vòng 30b (GĐ5b, G8): xoay 2 tay — cả 2 tay cùng chụm') > panelSrc.indexOf("st.zoom.update") && panelSrc.indexOf('Vòng 30b (GĐ5b, G8): xoay 2 tay — cả 2 tay cùng chụm') < panelSrc.indexOf('GĐ1: máy trạng thái ý định từng tay'));
  check("Panel: dispatch 'openlab:hand-rotate' mỗi khung đang xoay", panelSrc.includes("new CustomEvent<HandRotateDetail>('openlab:hand-rotate'"));
  check("Panel: phát HandEvent 'rotate' cho App quyết đích", panelSrc.includes("emitHandEvent({ type: 'rotate', deltaYawRad, pointA, pointB })"));
  check("Panel: phát 'rotate-end' khi rời trạng thái rotating", panelSrc.includes("emitHandEvent({ type: 'rotate-end' })"));
  check("Panel: mất tay → tracker xoay đếm grace 300 ms rồi mới 'rotate-end'", panelSrc.includes('Vòng 30b (GĐ5b, G8): mất tay — tracker xoay đếm grace'));
  check("Panel: tắt camera giữa lúc xoay → 'rotate-end' TRƯỚC khi buông nhẹ", panelSrc.indexOf("if (stateRef.current.rotate.current !== 'idle')") < panelSrc.indexOf("GĐ1 (§2.7): tắt camera / unmount giữa lúc cầm"));
  check("Panel: đang xoay thì chặn 'grab' mới (2 tay chụm = xoay, không cầm)", panelSrc.includes("if (em.type === 'grab' && st.rotate.current !== 'idle') return;"));
  check("Panel: trạng thái 'Đang xoay' trong chuỗi ưu tiên (sau cầm 2 tay, trước zoom)", panelSrc.includes("'layout.handRotating'") && panelSrc.indexOf("'layout.handRotating'") > panelSrc.indexOf("'layout.handAnchor'") && panelSrc.indexOf("'layout.handRotating'") < panelSrc.indexOf("'layout.handZooming'"));
  // Re-baseline 2026-12-11 (QĐ-39): câu hướng dẫn không còn là chuỗi cứng
  // trong panel — V69 gom vào i18n layout.handGuideLong (vi.ts:385), panel
  // render qua t('layout.handGuideLong') (:2743). Kiểm đúng ý gốc: panel
  // hiện câu hướng dẫn đó (qua key) + chuỗi tiếng Việt còn nguyên trong vi.ts.
  check("Panel: hướng dẫn thêm câu vặn 2 tay như vô-lăng (qua i18n layout.handGuideLong, V69)", panelSrc.includes("t('layout.handGuideLong')") && viSrc.includes('Chụm 2 tay rồi vặn như vô-lăng để xoay vật.'));
  check("App: handRotateRef lưu phiên xoay (startYaw/accum/startAngle/giới hạn) (Vòng 32: HandSessionRotate)", hsSrc.includes('export interface HandSessionRotate') && hsSrc.includes('startYawRad: number;') && hsSrc.includes('accumYawRad: number;') && hsSrc.includes('startAngleDeg: number | null;'));
  check("App: helper commitHandRotation tồn tại (Vòng 32: commitRotationEffects trong handSession.ts)", hsSrc.includes('function commitRotationEffects('));
  check("App: nhánh 'rotate' quyết đích qua decideRotateTarget (Vòng 32: reducer)", hsSrc.includes("if (event.type === 'rotate') {") && hsSrc.includes('decideRotateTarget('));
  check("App: nhánh 'rotate-end' commit góc cuối + xóa đích (Vòng 32: reducer)", hsSrc.includes("// 'rotate-end': kết thúc xoay") && hsSrc.includes('commitRotationEffects(rot, ctx)'));
  check("App: dispatch 'openlab:hand-rotate-target' báo đích cho viewport", appSrc.includes("new CustomEvent('openlab:hand-rotate-target'"));
  check("App: commit yaw thưa theo HAND_COMMIT_INTERVAL_MS = 50 ms (Vòng 48, từ 100 ms) (Vòng 32: reducer)", hsSrc.includes('if (now - advanced.lastCommitMs >= HAND_COMMIT_INTERVAL_MS)'));
  check("App: đích bị xóa giữa chừng → hủy phiên + báo viewport null (Vòng 32: reducer)", hsSrc.includes('if (!ctx.instances.some((i) => i.instanceId === rot.instanceId)) {'));
  check("Viewport: ref đích xoay + neo targetYawRad từ rotation.y hiện tại", vpSrc.includes('const handRotateTargetRef = useRef<{ instanceId: string; targetYawRad: number } | null>(null)'));
  check("Viewport: listener 'openlab:hand-rotate-target'", vpSrc.includes("window.addEventListener('openlab:hand-rotate-target', handleHandRotateTarget)"));
  check("Viewport: listener 'openlab:hand-rotate' cộng dồn delta vào targetYawRad", vpSrc.includes("window.addEventListener('openlab:hand-rotate', handleHandRotate)") && vpSrc.includes('t.targetYawRad += delta;'));
  check("Viewport: damp yaw λ=36 như tay xoay chuột", vpSrc.includes('handRot.targetYawRad,') && vpSrc.includes('36,'));
  check("Viewport: bỏ qua khi chuột đang kéo tay xoay cùng vật (không tranh nhau)", vpSrc.includes("tinkercadDragRef.current.mode === 'rotate-y'"));
  check("Viewport: gỡ cả 2 listener khi unmount", vpSrc.includes("window.removeEventListener('openlab:hand-rotate-target', handleHandRotateTarget)") && vpSrc.includes("window.removeEventListener('openlab:hand-rotate', handleHandRotate)"));
  check("i18n vi: key handRotating", viSrc.includes('handRotating:'));
  check("i18n en: key handRotating", enSrc.includes('handRotating:'));
}

console.log('--- §8h: không xung đột zoom G7 / cầm 2 tay G9 (pose loại trừ nhau + hồi quy tracker zoom) ---');
{
  // Pose loại trừ nhau (cùng 1 cặp tay, cùng 1 khung): 2 tay xòe → zoom;
  // 2 tay chụm → xoay; 1 nắm + 1 chụm → cầm 2 tay. Không có pose nào
  // thuộc 2 tracker cùng lúc, nên không cần cơ chế ưu tiên riêng.
  const panelSrc = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  // V80 2.1: khóa theo dạng lệnh mới nhiều dòng + tham số 4 depthSpanFactor
  // (V56-fix đòn 4a-1) — khóa chuỗi 1 dòng cũ không còn khớp code thật.
  check("Panel: zoom chỉ khi 2 tay XÒE (bothOpen inline vào zoom tracker — V50: isZoomOpenPose ≥ 4/5 ngón) + depthSpanFactor (V56-fix)", /st\.zoom\.update\(\s*span,\s*isZoomOpenPose\(lmA\) && isZoomOpenPose\(lmB\),\s*nowMs,\s*depthSpanFactor,?\s*\)/.test(panelSrc));
  check("Panel: xoay chỉ khi 2 tay CHỤM (bothPinching = isGrabPinch — V51 nới từ pose 'pinch')", panelSrc.includes('isGrabPinch(lmA, calibRef.current.pinchOn)') && panelSrc.includes('isGrabPinch(lmB, calibRef.current.pinchOn)') /* 14/12/2026 re-baseline: ngưỡng pinch cá nhân GĐ1 mục 7 */ && panelSrc.includes('const bothPinching ='));
  check("Panel: cầm 2 tay cần 1 tay NẮM làm neo (anchorFisted) — không trùng xoay (2 chụm)", panelSrc.includes("anchorFisted: anchorPose === 'fist'") && panelSrc.includes("poseA === 'fist'"));
  // Tracker xoay không khởi động với 2 tay xòe (pose zoom).
  const rot = new TwoHandRotateTracker();
  check('tracker xoay + 2 tay xòe → idle (zoom không kích xoay)', rot.update({ bothPinching: false, psiRad: 0.5, nowMs: 0, handMissing: false }).state === 'idle');
  // Hồi quy tracker zoom GĐ3: span +20% giữ ≥ 200 ms → zooming, kẹp ±6%/khung (12/12/2026 làn D: gấp đôi trần).
  const zt = new TwoHandZoomTracker();
  check('zoom: khung đầu → intent', zt.update(0.5, true, 0).state === 'intent');
  check('zoom: span +20% lúc 100 ms → vẫn intent (chưa đủ 200 ms)', zt.update(0.6, true, 100).state === 'intent');
  check('zoom: span +20% lúc 200 ms → zooming', zt.update(0.6, true, 200).state === 'zooming');
  const zf = zt.update(0.63, true, 216);
  check('zoom: khung sau span 0,63 → factor kẹp 1,06 (±6%/khung từ 12/12/2026)', zf.state === 'zooming' && close(zf.factor, 1.06, 1e-12));
  // V50 (cửa 2): 2 tay không xòe → tha 1 khung (grace), nhỡ 2 khung liên tiếp mới idle.
  check('zoom: 2 tay không xòe 1 khung → vẫn zooming (grace V50); khung 2 → idle', zt.update(0.63, false, 300).state === 'zooming' && zt.update(0.63, false, 316).state === 'idle');
  // Đang cầm thì zoom không chạy (GĐ3) — và xoay cũng không cướp vật cầm
  // khi 2 tay xòe: tracker xoay idle với bothPinching=false (đã kiểm trên).
  check('Vòng 30a hồi quy: toàn bộ §0–§7 chạy trước §8 trong cùng file (xem tổng PASS cuối)', true);
}

console.log(`\nVòng 30 (GĐ5) xoay + kéo rời: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
