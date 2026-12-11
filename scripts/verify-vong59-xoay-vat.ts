/**
 * Vòng 59 (xoay VẬT bằng tay — nhánh A twist 2 tay + dấu hiệu chặn RS-S-9)
 * — gói V59-GOI-CODE.md (MUSE-C chuẩn bị, master kiểm chứng ĐẠT 15:38) +
 * gói việc MUSE-A-code-v59 (giao 17:38, cổng MỞ theo lệnh user 17:37:
 * triển khai đúng kế hoạch đến V79, sau đó quay lại kiểm chứng).
 *
 * §1 twist: nợ ψ lúc vào intent (A1 — vặn chậm 0,5°/khung × 20 cho tổng
 * Δyaw = 10,00°, mẫu cũ mất 2,00° ở intent cho 8,00°), intent bị hủy thì
 * nợ bị xóa, kẹp ±5°/khung, chuỗi dấu Q8 (Δyaw = +Δψ, dấu −1), xác nhận
 * intent 100 ms, cửa sổ kết thúc buông chủ động 100 ms / mất dấu 300 ms,
 * góc giữ nguyên khi dừng, chuẩn hoá Δψ qua đường ±π, hồi quy fixture F8
 * của V51 (ψ giữ 0 qua intent → tổng 10,00°).
 * §2 đích xoay VẬT: decideRotateTarget (vật đang cầm / vật trên bàn trong
 * 0,20 m / vật con đang gắn → null / vật trên kệ → null / rider mồ côi →
 * null) + phiên SLB/PRM ghi incidentAngleDeg đúng giới hạn (0–85° /
 * 20–70°, bước 1°).
 * §3 dấu hiệu chặn RS-S-9: A3 phát effect dấu hiệu đúng 1 lần mỗi lần chụm
 * cùng lúc với toast, ẩn ở 'rotate-end', chụm lại hiện lại; trường hợp
 * chặn im lặng (không đích gần) không phát dấu hiệu; G6 nối dây tĩnh
 * (panel phát hiện thử xoay KHUNG NHÌN khi đang cầm + ẩn khi buông, luật
 * G6 giữ nguyên; viewport 1 vòng RingGeometry + 1 nhãn, tối đa 1 dấu
 * hiệu; key i18n vi/en đồng bộ).
 * §4 bất biến race V32: patch vị trí/yaw/góc tới chỉ viết đúng 1 trường;
 * commit xoay VẬT không phát commit-position.
 * §5 hằng số + chunk: dấu −1, kẹp ±5°/khung, vùng chết 1°, xác nhận
 * 100 ms, bán kính đích 0,20 m (A2–A4 không nới khi chưa có số đo),
 * commit 50 ms + chú thích đã sửa 100 ms → 50 ms, dấu xoay KHUNG NHÌN
 * +1/kẹp ±120° không đụng; chunk chính đo từ dist < trần cứng 1.048.576 B
 * (chưa build → FAIL kèm chỉ dẫn build, không bỏ qua lặng).
 *
 * Số tay thật M5g/M5d/M5e/RS-S-9/M5h: CHƯA ĐO — script này chỉ khóa hành
 * vi bằng harness, không chứng minh tay thật (đợt rà soát sau V79 đo).
 *
 * Chạy: npx tsx scripts/verify-vong59-xoay-vat.ts
 * (chunk §5 cần dist mới: chạy vite build trước.)
 */
import * as fs from 'node:fs';
import {
  decideRotateTarget,
  HAND_COMMIT_INTERVAL_MS,
  HAND_LOST_GRACE_MS,
  HAND_RELEASE_CONFIRM_MS,
  HAND_ROTATE_CONFIRM_MS,
  HAND_ROTATE_DEADZONE_DEG,
  HAND_ROTATE_MAX_DEG_PER_FRAME,
  HAND_ROTATE_SIGN,
  HAND_ROTATE_TARGET_RADIUS_M,
  HAND_VIEWPORT_ROTATE_MAX_DEG,
  HAND_VIEWPORT_ROTATE_SIGN,
  rotateDeltaYawDeg,
  TwoHandRotateTracker,
} from '../src/hand-tracking/handMath';
import type { BenchPoint, RotateTargetCandidate } from '../src/hand-tracking/handMath';
import {
  applyHandEvent,
  applyIncidentAnglePatch,
  applyPositionPatch,
  applyRotationPatch,
  createHandSessionState,
} from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';
import type { SceneInstance } from '../src/domain/types';
import {
  translate,
  ensureViTableLoaded,
  ensureEnTableLoaded,
} from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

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
const approx = (a: number, b: number, eps = 0.01) => Math.abs(a - b) <= eps;
const D2R = Math.PI / 180;
const FRAME_MS = 33;

function feed(
  tr: TwoHandRotateTracker,
  frames: Array<{ psiDeg: number; pinching?: boolean; missing?: boolean }>,
  t0 = 1000,
): { total: number; deltas: number[]; states: string[] } {
  let total = 0;
  const deltas: number[] = [];
  const states: string[] = [];
  frames.forEach((f, i) => {
    const r = tr.update({
      bothPinching: f.pinching ?? true,
      psiRad: f.psiDeg * D2R,
      nowMs: t0 + i * FRAME_MS,
      handMissing: f.missing ?? false,
    });
    total += r.deltaYawDeg;
    deltas.push(r.deltaYawDeg);
    states.push(r.state);
  });
  return { total, deltas, states };
}

// ── §1: Twist — nợ ψ lúc vào intent (A1) + bất biến xoay VẬT ───────────────
console.log('--- §1: Twist 2 tay — nợ ψ lúc vào intent (A1) ---');
{
  // A1: ψ đổi ngay từ khung đầu (0,5°/khung × 20) — nợ intent phải mang
  // sang rotating: tổng = 10,00° (mẫu cũ bỏ Δψ intent → 8,00°).
  const tr = new TwoHandRotateTracker();
  const frames = Array.from({ length: 21 }, (_, i) => ({ psiDeg: i * 0.5 }));
  const r = feed(tr, frames);
  check(
    approx(r.total, 10),
    'A1: vặn chậm 0,5°/khung × 20 (ψ đổi trong intent) → tổng Δyaw = 10,00°',
    `Δyaw=${r.total.toFixed(2)}°`,
  );
  check(
    r.deltas.slice(0, 4).every((d) => d === 0),
    'A1: chưa phát góc nào trước khi đủ xác nhận intent 100 ms',
    `deltas đầu=${r.deltas.slice(0, 4).join(',')}`,
  );
  check(
    approx(r.deltas[4], 2),
    'A1: khung chuyển intent→rotating phát nợ intent đã tích lũy (2,00°)',
    `delta[4]=${r.deltas[4].toFixed(2)}°`,
  );

  // Hồi quy F8 (V51): ψ giữ 0 qua intent rồi mới vặn → vẫn tổng 10,00°.
  const trF8 = new TwoHandRotateTracker();
  const f8Frames = [
    ...Array.from({ length: 5 }, () => ({ psiDeg: 0 })),
    ...Array.from({ length: 20 }, (_, i) => ({ psiDeg: (i + 1) * 0.5 })),
  ];
  const rF8 = feed(trF8, f8Frames);
  check(approx(rF8.total, 10), 'F8 hồi quy: ψ giữ 0 qua intent → tổng Δyaw = 10,00°', `Δyaw=${rF8.total.toFixed(2)}°`);

  // Intent bị hủy: vặn trong intent rồi mở tay trước 100 ms → không phát
  // góc, nợ bị xóa, về idle ngay.
  const trAbort = new TwoHandRotateTracker();
  const rAbort = feed(trAbort, [
    { psiDeg: 0 },
    { psiDeg: 1 },
    { psiDeg: 2 },
    { psiDeg: 2, pinching: false },
    { psiDeg: 2, pinching: false },
  ]);
  check(
    rAbort.total === 0 && trAbort.current === 'idle' && trAbort.psiDebt === 0,
    'A1: intent bị hủy trước 100 ms → không phát góc, nợ intent bị xóa, về idle',
    `total=${rAbort.total} state=${trAbort.current} debt=${trAbort.psiDebt}`,
  );

  // Vặn nhanh trong intent: nợ vượt kẹp → khung chuyển trạng thái phát
  // đúng 5°, phần vượt kẹp vứt (không dồn sang khung sau).
  const trFast = new TwoHandRotateTracker();
  const rFast = feed(trFast, [
    { psiDeg: 0 },
    { psiDeg: 10 },
    { psiDeg: 20 },
    { psiDeg: 30 },
    { psiDeg: 40 },
    { psiDeg: 40 },
    { psiDeg: 40 },
  ]);
  check(
    approx(rFast.deltas[4], 5) && rFast.deltas[5] === 0 && rFast.deltas[6] === 0,
    'A1: nợ intent vượt kẹp → phát 5,00° ở khung chuyển, phần vượt vứt không dồn',
    `deltas=${rFast.deltas.map((d) => d.toFixed(2)).join(',')}`,
  );

  // Kẹp ±5°/khung khi đang rotating.
  const trClamp = new TwoHandRotateTracker();
  const rClamp = feed(trClamp, [
    ...Array.from({ length: 5 }, () => ({ psiDeg: 0 })),
    { psiDeg: 10 },
    { psiDeg: 10 },
  ]);
  check(approx(rClamp.deltas[5], 5), 'Kẹp: 1 khung vặn 10° khi rotating → chỉ phát 5°', `delta=${rClamp.deltas[5].toFixed(2)}°`);

  // Vùng chết 1° + nợ: 0,4° × 3 → phát 1,20° ở khung thứ ba.
  const trDz = new TwoHandRotateTracker();
  const rDz = feed(trDz, [
    ...Array.from({ length: 5 }, () => ({ psiDeg: 0 })),
    { psiDeg: 0.4 },
    { psiDeg: 0.8 },
    { psiDeg: 1.2 },
  ]);
  check(
    rDz.deltas[5] === 0 && rDz.deltas[6] === 0 && approx(rDz.deltas[7], 1.2),
    'Vùng chết: Δψ 0,4°/khung tích lũy nợ, đủ ≥ 1° mới phát (1,20°)',
    `deltas=${rDz.deltas.slice(5).map((d) => d.toFixed(2)).join(',')}`,
  );

  // Chuỗi dấu Q8: dấu −1 → Δyaw = +Δψ (vặn xuôi kim đồng hồ → mép trước
  // vật đi sang phải). M5g tay thật: CHƯA ĐO.
  check(
    HAND_ROTATE_SIGN === -1 && rotateDeltaYawDeg(3) === 3 && rotateDeltaYawDeg(-3) === -3,
    'Dấu Q8: HAND_ROTATE_SIGN = −1, Δyaw = +Δψ (M5g tay thật chưa đo)',
  );

  // Chuẩn hoá qua đường ±π: ψ 179° → −179° là Δψ = +2°, không nhảy −358°.
  const trWrap = new TwoHandRotateTracker();
  const rWrap = feed(trWrap, [
    ...Array.from({ length: 5 }, () => ({ psiDeg: 179 })),
    { psiDeg: -179 },
  ]);
  check(approx(rWrap.deltas[5], 2), 'Chuẩn hoá ±π: ψ 179° → −179° phát +2,00° (không nhảy góc)', `delta=${rWrap.deltas[5].toFixed(2)}°`);

  // Cửa sổ kết thúc: buông chủ động → idle sau 100 ms; góc giữ nguyên.
  const trEnd = new TwoHandRotateTracker();
  feed(trEnd, [...Array.from({ length: 5 }, () => ({ psiDeg: 0 })), { psiDeg: 4 }]);
  const endStates: string[] = [];
  let endDelta = 0;
  for (let i = 0; i < 5; i++) {
    const r = trEnd.update({
      bothPinching: false,
      psiRad: 4 * D2R,
      nowMs: 1000 + (6 + i) * FRAME_MS,
      handMissing: false,
    });
    endStates.push(r.state);
    endDelta += r.deltaYawDeg;
  }
  check(
    endStates[3] === 'rotating' && endStates[4] === 'idle' && endDelta === 0,
    'Kết thúc buông chủ động: còn rotating ở 99 ms, idle sau xác nhận 100 ms, không delta ngược (góc giữ nguyên)',
    `states=${endStates.join(',')}`,
  );

  // Mất dấu → grace 300 ms (chưa idle ở 100 ms, idle sau 300 ms).
  const trLost = new TwoHandRotateTracker();
  feed(trLost, [...Array.from({ length: 5 }, () => ({ psiDeg: 0 })), { psiDeg: 4 }]);
  let lostAt100 = '';
  let lostFinal = '';
  for (let i = 0; i < 12; i++) {
    const r = trLost.update({
      bothPinching: false,
      psiRad: NaN,
      nowMs: 1000 + (6 + i) * FRAME_MS,
      handMissing: true,
    });
    if (i === 3) lostAt100 = r.state;
    lostFinal = r.state;
  }
  check(
    lostAt100 === 'rotating' && lostFinal === 'idle',
    'Kết thúc mất dấu: còn rotating ở ~100 ms, idle sau grace 300 ms',
    `@100ms=${lostAt100} cuối=${lostFinal}`,
  );
}

// ── §2: Đích xoay VẬT + giới hạn góc tới SLB/PRM ───────────────────────────
console.log('--- §2: Đích xoay VẬT + góc tới SLB/PRM ---');
{
  const cand = (
    instanceId: string,
    positionM: [number, number, number],
    attachedToInstanceId: string | null = null,
    attachmentSlot = 'bench',
  ): RotateTargetCandidate => ({
    instanceId,
    assetId: 'OL3D-EQP-BKR-0001',
    positionM,
    attachedToInstanceId,
    attachmentSlot,
  });
  const pA: BenchPoint = { x: 0.05, z: 0, heightM: 0.1 };
  const pB: BenchPoint = { x: -0.05, z: 0, heightM: 0.1 };
  const benchObj = cand('INST-BENCH', [0, 0.1, 0]);
  const childObj = cand('INST-CHILD', [0, 0.12, 0], 'INST-BENCH', 'inside-vessel');
  const shelfObj = cand('INST-SHELF', [0, 0.1, 0], null, 'shelf');
  const orphanObj = cand('INST-ORPHAN', [0, 0.1, 0], null, 'optical-bench-rail');

  check(
    decideRotateTarget(benchObj, pA, pB, [benchObj])?.instanceId === 'INST-BENCH',
    'Đích: đang cầm vật trên bàn → đích là vật đang cầm',
  );
  check(
    decideRotateTarget(childObj, pA, pB, [childObj, benchObj]) === null,
    'Đích: đang cầm vật con đang gắn (A3) → null',
  );
  check(
    decideRotateTarget(null, pA, pB, [benchObj])?.instanceId === 'INST-BENCH',
    'Đích: chưa cầm, vật trên bàn trong 0,20 m → đích là vật đó',
  );
  check(
    decideRotateTarget(null, pA, pB, [shelfObj]) === null,
    'Đích: vật trên kệ → null (V59 giữ luật, kệ thuộc V70)',
  );
  check(
    decideRotateTarget(null, pA, pB, [orphanObj]) === null,
    'Đích: rider mồ côi (slot khác bench, không gắn) → null',
  );
  check(
    decideRotateTarget(null, { x: 0.9, z: 0.9, heightM: 0.1 }, { x: 0.95, z: 0.9, heightM: 0.1 }, [benchObj]) === null,
    'Đích: điểm chụm xa vật (> 0,20 m) → null (A2 không nới khi chưa có số Z V58)',
  );
}

// ── Fixture phiên (mẫu V45) ─────────────────────────────────────────────────
function inst(
  assetId: string,
  instanceId: string,
  positionM: [number, number, number],
  state: Record<string, unknown> = {},
  customLabel?: string,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    customLabel,
    instanceState: state as SceneInstance['instanceState'],
  };
}
const BKR1 = inst('OL3D-EQP-BKR-0001', 'INST-BKR-0001', [0, 0.1, 0], {}, 'Cốc thủy tinh');
const THM1 = inst(
  'OL3D-EQP-THM-0001',
  'INST-THM-0001',
  [0.02, 0.12, 0],
  { attachedToInstanceId: 'INST-BKR-0001', attachmentSlot: 'inside-vessel' },
  'Nhiệt kế',
);
const SLB1 = inst('OL3D-EQP-SLB-0001', 'INST-SLB-0001', [-0.5, 0.1, 0], { incidentAngleDeg: 80 }, 'Đèn SLB');
const PRM1 = inst('OL3D-EQP-PRM-0001', 'INST-PRM-0001', [0.5, 0.1, 0], { incidentAngleDeg: 25 }, 'Lăng kính');
const ALL = [BKR1, THM1, SLB1, PRM1];

function makeCtx(instances: SceneInstance[], nowMs: number): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set<string>(),
    getAsset: () => undefined,
    gravityMps2: 9.80665,
    nowMs,
    resolveArchetype: () => undefined,
    selectedInstanceId: null,
    translateFn: (key: string, params?: Record<string, string | number>) => translate('vi', key, params),
    displayNameOf: (instanceId: string | null): string => {
      if (!instanceId) return '';
      const found = instances.find((x) => x.instanceId === instanceId);
      return found ? found.customLabel || found.assetId : instanceId;
    },
  };
}
type Fx = { kind: string; instanceId?: string | null; reason?: string | null; angleDeg?: number; yawRad?: number };
const signFx = (effects: Fx[]) => effects.filter((e) => e.kind === 'dispatch-rotate-blocked-sign');
const rotateEvent = (pointA: BenchPoint, pointB: BenchPoint, deltaYawRad = 0.1): HandEvent => ({
  type: 'rotate',
  deltaYawRad,
  pointA,
  pointB,
});
const P_THM_A: BenchPoint = { x: 0.07, z: 0, heightM: 0.12 };
const P_THM_B: BenchPoint = { x: -0.03, z: 0, heightM: 0.12 };
const P_SLB_A: BenchPoint = { x: -0.45, z: 0, heightM: 0.1 };
const P_SLB_B: BenchPoint = { x: -0.55, z: 0, heightM: 0.1 };
const P_PRM_A: BenchPoint = { x: 0.55, z: 0, heightM: 0.1 };
const P_PRM_B: BenchPoint = { x: 0.45, z: 0, heightM: 0.1 };
const P_FAR_A: BenchPoint = { x: 0.9, z: 0.9, heightM: 0.1 };
const P_FAR_B: BenchPoint = { x: 0.95, z: 0.9, heightM: 0.1 };

{
  let nowMs = 5000;
  const tick = () => (nowMs += 16);

  // SLB: góc tới 80° + xoay +20° → kẹp 85° (bước 1°).
  let st: HandSessionState = createHandSessionState();
  let r = applyHandEvent(st, { type: 'grab', point: { x: -0.5, z: 0, heightM: 0.1 } }, makeCtx(ALL, tick()));
  st = r.state;
  check(st.grab?.instanceId === 'INST-SLB-0001', 'SLB setup: cầm đúng đèn SLB');
  r = applyHandEvent(st, rotateEvent(P_SLB_A, P_SLB_B, 20 * D2R), makeCtx(ALL, tick()));
  st = r.state;
  const slbAngle = (r.effects as Fx[]).find((e) => e.kind === 'commit-incident-angle');
  check(slbAngle?.angleDeg === 85, 'SLB: góc tới 80° + xoay 20° → commit 85° (kẹp 0–85°)', `angle=${slbAngle?.angleDeg}`);
  check(
    !(r.effects as Fx[]).some((e) => e.kind === 'commit-position'),
    'SLB: commit xoay VẬT không phát commit-position (bất biến V32)',
  );
  r = applyHandEvent(st, { type: 'rotate-end' }, makeCtx(ALL, tick()));
  st = r.state;

  // PRM: góc tới 25° + xoay −20° → kẹp 20° (sàn 20–70°).
  r = applyHandEvent(st, { type: 'grab', point: { x: 0.5, z: 0, heightM: 0.1 } }, makeCtx(ALL, tick()));
  st = r.state;
  check(st.grab?.instanceId === 'INST-PRM-0001', 'PRM setup: cầm đúng lăng kính');
  r = applyHandEvent(st, rotateEvent(P_PRM_A, P_PRM_B, -20 * D2R), makeCtx(ALL, tick()));
  st = r.state;
  const prmAngle = (r.effects as Fx[]).find((e) => e.kind === 'commit-incident-angle');
  check(prmAngle?.angleDeg === 20, 'PRM: góc tới 25° + xoay −20° → commit 20° (kẹp 20–70°)', `angle=${prmAngle?.angleDeg}`);
}

// ── §3: Dấu hiệu chặn RS-S-9 ────────────────────────────────────────────────
console.log('--- §3: Dấu hiệu chặn tại vật (RS-S-9) ---');
{
  let nowMs = 9000;
  const tick = () => (nowMs += 16);
  let st: HandSessionState = createHandSessionState();
  let r = applyHandEvent(st, { type: 'grab', point: { x: 0.02, z: 0, heightM: 0.12 } }, makeCtx(ALL, tick()));
  st = r.state;
  check(st.grab?.instanceId === 'INST-THM-0001', 'A3 setup: cầm nhiệt kế đang gắn trong bình');

  let signShows = 0;
  let notifyCount = 0;
  for (let i = 0; i < 10; i++) {
    r = applyHandEvent(st, rotateEvent(P_THM_A, P_THM_B), makeCtx(ALL, tick()));
    st = r.state;
    const fx = r.effects as Fx[];
    signShows += signFx(fx).filter((e) => e.instanceId === 'INST-THM-0001' && e.reason === 'a3').length;
    notifyCount += fx.filter((e) => e.kind === 'notify').length;
  }
  check(signShows === 1, 'A3: dấu hiệu tại vật hiện đúng 1 lần mỗi lần chụm (10 khung)', `đếm=${signShows}`);
  check(notifyCount === 1, 'A3: toast hiện có giữ nguyên, đúng 1 lần mỗi lần chụm', `đếm=${notifyCount}`);

  r = applyHandEvent(st, { type: 'rotate-end' }, makeCtx(ALL, tick()));
  st = r.state;
  check(
    signFx(r.effects as Fx[]).some((e) => e.instanceId === null),
    "A3: 'rotate-end' ẩn dấu hiệu tại vật",
  );

  r = applyHandEvent(st, rotateEvent(P_THM_A, P_THM_B), makeCtx(ALL, tick()));
  st = r.state;
  check(
    signFx(r.effects as Fx[]).some((e) => e.instanceId === 'INST-THM-0001' && e.reason === 'a3'),
    'A3: chụm lại sau rotate-end → dấu hiệu hiện lại',
  );
  r = applyHandEvent(st, { type: 'rotate-end' }, makeCtx(ALL, tick()));
  st = r.state;

  // V80 2.4 (V59 P2-02): buông vật khi dấu A3 đang hiện → dấu ẩn ngay
  // như G6 ẩn khi buông (endHold), không chờ 'rotate-end'. Trước V80
  // nhánh release/place/tracking-lost không phát effect ẩn (harness
  // bước 0 chứng minh dấu treo sau khi buông).
  r = applyHandEvent(st, rotateEvent(P_THM_A, P_THM_B), makeCtx(ALL, tick()));
  st = r.state;
  check(
    signFx(r.effects as Fx[]).some((e) => e.instanceId === 'INST-THM-0001' && e.reason === 'a3'),
    'A3 (V80 2.4 setup): chụm lại → dấu hiệu hiện lại trước khi buông',
  );
  r = applyHandEvent(
    st,
    { type: 'release', point: { x: 0.02, z: 0, heightM: 0.12 }, velocity: { x: 0, y: 0, z: 0 } },
    makeCtx(ALL, tick()),
  );
  st = r.state;
  check(
    signFx(r.effects as Fx[]).some((e) => e.instanceId === null) && st.lastRotateBlockedNotify === null && st.grab === null,
    'A3 (V80 2.4): release buông vật → dấu hiệu ẩn ngay + reset cờ báo (mirror G6 endHold)',
    `sign=${JSON.stringify(signFx(r.effects as Fx[]))}`,
  );
  // tracking-lost cũng ẩn dấu (cùng nhánh release/place/tracking-lost).
  r = applyHandEvent(st, { type: 'grab', point: { x: 0.02, z: 0, heightM: 0.12 } }, makeCtx(ALL, tick()));
  st = r.state;
  r = applyHandEvent(st, rotateEvent(P_THM_A, P_THM_B), makeCtx(ALL, tick()));
  st = r.state;
  r = applyHandEvent(st, { type: 'tracking-lost', point: { x: 0.02, z: 0, heightM: 0.12 } }, makeCtx(ALL, tick()));
  st = r.state;
  check(
    signFx(r.effects as Fx[]).some((e) => e.instanceId === null) && st.lastRotateBlockedNotify === null,
    'A3 (V80 2.4): tracking-lost → dấu hiệu ẩn ngay + reset cờ báo',
    `sign=${JSON.stringify(signFx(r.effects as Fx[]))}`,
  );

  // Chặn im lặng: không cầm vật, chụm xa mọi vật → không dấu hiệu, không toast.
  let st2: HandSessionState = createHandSessionState();
  let silentSign = 0;
  let silentNotify = 0;
  for (let i = 0; i < 5; i++) {
    const rr = applyHandEvent(st2, rotateEvent(P_FAR_A, P_FAR_B), makeCtx(ALL, tick()));
    st2 = rr.state;
    silentSign += signFx(rr.effects as Fx[]).length;
    silentNotify += (rr.effects as Fx[]).filter((e) => e.kind === 'notify').length;
  }
  check(
    silentSign === 0 && silentNotify === 0,
    'Im lặng: không đích gần → không dấu hiệu, không toast (giữ luật V45)',
    `sign=${silentSign} notify=${silentNotify}`,
  );

  // Nối dây tĩnh G6 + viewport + i18n.
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf-8');
  const viewport = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
  const app = fs.readFileSync('src/App.tsx', 'utf-8');
  check(
    panel.includes('openlab:hand-viewport-rotate-blocked') && panel.includes('HAND_VIEWPORT_ROTATE_ENTER'),
    'G6: panel phát hiện thử xoay KHUNG NHÌN khi đang cầm (ngưỡng vào tracker) và phát sự kiện dấu hiệu',
  );
  check(
    panel.includes('st.viewport.reset()') && panel.includes('endViewportRotate()'),
    'G6: luật dừng-khi-cầm giữ nguyên (reset tracker + endViewportRotate khi grab)',
  );
  check(
    panel.includes('viewportBlockedSignFromGrab') && panel.includes('wasViewportRotatingForSign'),
    'G6: cầm vật giữa lúc đang xoay KHUNG NHÌN → dấu hiệu hiện tại vật, giữ tới khi buông (latch)',
  );
  check(
    viewport.includes('RingGeometry') && viewport.includes('rotateBlockedSignRef') && viewport.includes('openlab:hand-rotate-blocked-sign'),
    'Viewport: vòng RingGeometry tại chân vật + 1 ref dấu hiệu duy nhất (tối đa 1 dấu hiệu)',
  );
  check(
    viewport.includes("t('layout.handRotateBlockedSignA3')") && viewport.includes("t('layout.handRotateBlockedSignG6')"),
    'Viewport: nhãn dấu hiệu A3/G6 qua key i18n (đọc được khi tắt màu: vòng + chữ)',
  );
  check(
    app.includes("case 'dispatch-rotate-blocked-sign'"),
    'App: chuyển tiếp effect dấu hiệu A3 sang viewport',
  );
  const viA3 = translate('vi', 'layout.handRotateBlockedSignA3');
  const viG6 = translate('vi', 'layout.handRotateBlockedSignG6');
  const enA3 = translate('en', 'layout.handRotateBlockedSignA3');
  const enG6 = translate('en', 'layout.handRotateBlockedSignG6');
  check(
    viA3.includes('xoay vật') && viG6.includes('xoay khung nhìn') && enA3.length > 10 && enG6.length > 10,
    'i18n: 2 key nhãn dấu hiệu có ở vi+en, viết đầy đủ "xoay vật"/"xoay khung nhìn"',
    `viA3="${viA3}" viG6="${viG6}"`,
  );
}

// ── §4: Bất biến race V32 ───────────────────────────────────────────────────
console.log('--- §4: Bất biến race V32 (mỗi commit chỉ viết 1 trường) ---');
{
  const base = inst('OL3D-EQP-BKR-0001', 'INST-RACE', [0.1, 0.1, 0.2], { incidentAngleDeg: 30 });
  base.transform.rotationRad = [0.1, 0.5, -0.2];
  const rotated = applyRotationPatch([base], 'INST-RACE', 1.2)[0];
  check(
    rotated.transform.rotationRad[1] === 1.2 &&
      rotated.transform.rotationRad[0] === 0.1 &&
      rotated.transform.rotationRad[2] === -0.2 &&
      rotated.transform.positionM[0] === 0.1,
    'V32: patch yaw chỉ đổi rotationRad[1], giữ vị trí + 2 trục còn lại',
  );
  const moved = applyPositionPatch([rotated], 'INST-RACE', [0.3, 0.1, 0.4])[0];
  check(
    moved.transform.positionM[0] === 0.3 && moved.transform.rotationRad[1] === 1.2,
    'V32: patch vị trí sau patch yaw cùng tick không ghi đè yaw mới',
  );
  const angled = applyIncidentAnglePatch([moved], 'INST-RACE', 45)[0];
  check(
    angled.instanceState.incidentAngleDeg === 45 &&
      angled.transform.rotationRad[1] === 1.2 &&
      angled.transform.positionM[0] === 0.3,
    'V32: patch góc tới chỉ đổi incidentAngleDeg, giữ transform',
  );
}

// ── §5: Hằng số + chú thích + chunk ─────────────────────────────────────────
console.log('--- §5: Hằng số bất biến + chunk ---');
{
  check(
    HAND_ROTATE_DEADZONE_DEG === 1 &&
      HAND_ROTATE_MAX_DEG_PER_FRAME === 5 &&
      HAND_ROTATE_CONFIRM_MS === 100 &&
      HAND_ROTATE_TARGET_RADIUS_M === 0.2,
    'Hằng số xoay VẬT giữ nguyên: vùng chết 1°, kẹp ±5°/khung, xác nhận 100 ms, bán kính 0,20 m (A2–A4 chưa nới)',
  );
  check(
    HAND_COMMIT_INTERVAL_MS === 50 && HAND_LOST_GRACE_MS === 300 && HAND_RELEASE_CONFIRM_MS === 100,
    'Chu kỳ commit 50 ms, grace mất dấu 300 ms, xác nhận buông 100 ms giữ nguyên',
  );
  check(
    HAND_VIEWPORT_ROTATE_SIGN === 1 && HAND_VIEWPORT_ROTATE_MAX_DEG === 120,
    'Xoay KHUNG NHÌN không đụng: dấu +1, kẹp ±120°/phiên',
  );
  const session = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf-8');
  check(
    session.includes('commit thưa 50 ms') && !session.includes('commit thưa 100 ms'),
    'Chú thích handSession đã sửa "commit thưa 100 ms" → 50 ms (không đổi hành vi)',
  );
  const math = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf-8');
  check(!math.includes('HandTiltTracker'), 'Không tạo tracker nghiêng-xoay (thuộc V58 §2.6A)');

  const distAssets = 'dist/assets';
  if (!fs.existsSync(distAssets)) {
    check(false, 'Chunk: chưa có dist — chạy vite build trước khi chạy script này');
  } else {
    const indexChunk = fs
      .readdirSync(distAssets)
      .filter((f) => /^index-.*\.js$/.test(f))
      .map((f) => ({ f, size: fs.statSync(`${distAssets}/${f}`).size }));
    check(indexChunk.length === 1, 'Chunk: đúng 1 chunk chính index-*.js trong dist', `thấy ${indexChunk.length}`);
    if (indexChunk.length === 1) {
      check(
        indexChunk[0].size < 1048576,
        `Chunk chính ${indexChunk[0].size} B < trần cứng 1.048.576 B (còn ${1048576 - indexChunk[0].size} B)`,
      );
      console.log(`  INFO: chunk chính = ${indexChunk[0].size} B (${indexChunk[0].f})`);
    }
    const vpChunk = fs
      .readdirSync(distAssets)
      .filter((f) => /^LabViewport3D-.*\.js$/.test(f))
      .map((f) => fs.statSync(`${distAssets}/${f}`).size);
    if (vpChunk.length === 1) console.log(`  INFO: chunk LabViewport3D (lazy) = ${vpChunk[0]} B`);
  }
}

console.log(`\n${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
