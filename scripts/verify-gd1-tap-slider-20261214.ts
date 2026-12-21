/**
 * GĐ1 Iron Man 14/12/2026 — sửa nút thắt tap (dwell bấm nút) + P1-1
 * chụm-kéo tuyến tính slider/van. Lộ trình:
 * LO-TRINH-NANG-CAP-DIEU-KHIEN-TAY-IRONMAN-2026-12-14.md §3 P1-1 +
 * arbitration, §5 GĐ1.
 *
 * Phạm vi làn A: handButtons.ts + handSession.ts. Harness này kiểm logic
 * thuần của reducer + HandIntentMachine (handMath, không sửa) ở mức sự
 * kiện panel phát: 'grab' = chụm giữ ≥150 ms, 'tap' = chụm 100–150 ms,
 * 'move' mỗi khung, 'release'/'place'/'tracking-lost' kết thúc chụm.
 *
 * Ma trận nhầm chéo: dwell vs tap vs grab vật cha vs lướt qua; drag vs
 * tap vs cầm vật cha; hòa nút↔slider; twist/tap/grab cướp quyền.
 * Nhiễu: jitter điểm tay, jitter tỉ lệ chụm, rớt khung, gần ngưỡng.
 *
 * KHÔNG đo được bằng harness (ghi rõ, chờ tay thật 20 lượt/cử chỉ):
 * tỉ lệ bấm trúng/oan trên tay thật (ngưỡng oan ≤1/20, đúng ý ≥16/20),
 * vòng tiến trình thị giác (effect dispatch-button-dwell cần làn tích
 * hợp nối App/viewport), neo slider thật từ scene graph + chốt giá trị
 * qua handlePartChange (effect dispatch-slider-value cần làn tích hợp).
 *
 * Chạy: npx tsx scripts/verify-gd1-tap-slider-20261214.ts
 */
import * as fs from 'node:fs';
import {
  HAND_AFFORDANCE_TIE_M,
  HAND_BUTTON_DWELL_MS,
  HAND_SLIDER_DEAD_ZONE_M,
  HAND_SLIDER_HIT_RADIUS_M,
  HAND_SLIDER_TAP_CANCEL_M,
  handSliderDragValue,
} from '../src/hand-tracking/handButtons';
import type {
  HandButtonAnchor,
  HandSliderAnchor,
} from '../src/hand-tracking/handButtons';
import {
  applyHandEvent,
  createHandSessionState,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionEffect,
  HandSessionState,
} from '../src/hand-tracking/handSession';
import { HandIntentMachine } from '../src/hand-tracking/handMath';
import type { BenchPoint } from '../src/hand-tracking/handMath';
import type { SceneInstance } from '../src/domain/types';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';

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

// ---------------------------------------------------------------------------
// Fixture: PSU (nút nguồn cầu r26) + biến trở (slider rheostatOhms 0–20,
// bước 0,1, hành trình tay 60 mm, trục +X) + laser (rocker hộp 20×14).
// ---------------------------------------------------------------------------
function fixtureInstance(
  instanceId: string,
  assetId: string,
  x: number,
  z: number,
  state: Record<string, unknown> = {},
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: { positionM: [x, 0, z], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: { attachmentSlot: 'bench', ...state },
  } as SceneInstance;
}

const PSU = fixtureInstance('psu1', 'OL3D-EQP-PSU-0001', 0, 0);
const RHE = fixtureInstance('rhe1', 'OL3D-EQP-RHE-0001', 0.35, 0, { rheostatOhms: 10 });
const LSR = fixtureInstance('lsr1', 'OL3D-EQP-LSR-0001', -0.35, 0);

const BTN_PSU: HandButtonAnchor = {
  buttonId: 'psu-power', instanceId: 'psu1', x: 0.05, heightM: 0.06, z: 0,
  yawRad: 0, shape: { kind: 'sphere', radiusM: 0.026, halfHeightM: 0.02 },
  synapseEdgeIds: [],
};
const BTN_ROCKER: HandButtonAnchor = {
  buttonId: 'laser-beam-0', instanceId: 'lsr1', x: -0.35, heightM: 0.05, z: 0,
  yawRad: 0, shape: { kind: 'box', halfXM: 0.01, halfZM: 0.007, halfHeightM: 0.015 },
  synapseEdgeIds: [],
};
const SLD_RHE: HandSliderAnchor = {
  sliderId: 'rheostat_slider', instanceId: 'rhe1', stateKey: 'rheostatOhms',
  x: 0.35, heightM: 0.056, z: 0, axis: [1, 0, 0], travelM: 0.06,
  min: 0, max: 20, step: 0.1,
};
const P_BTN: BenchPoint = { x: 0.05, z: 0, heightM: 0.06 };
const P_SLD: BenchPoint = { x: 0.35, z: 0, heightM: 0.056 };

function makeCtx(nowMs: number, over: Partial<HandSessionContext> = {}): HandSessionContext {
  return {
    instances: [PSU, RHE, LSR],
    workflowAssetIds: new Set<string>(),
    getAsset: () => undefined,
    gravityMps2: 9.81,
    nowMs,
    resolveArchetype: () => undefined,
    selectedInstanceId: null,
    buttonAnchors: [BTN_PSU, BTN_ROCKER],
    sliderAnchors: [SLD_RHE],
    translateFn: (k: string) => k,
    displayNameOf: (id: string | null) => id ?? '',
    ...over,
  };
}

interface Run { state: HandSessionState; effects: HandSessionEffect[] }
function runSeq(
  steps: Array<{ t: number; e: HandEvent }>,
  over: Partial<HandSessionContext> = {},
  init: HandSessionState = createHandSessionState(),
): Run {
  let state = init;
  const effects: HandSessionEffect[] = [];
  for (const s of steps) {
    const r = applyHandEvent(state, s.e, makeCtx(s.t, over));
    state = r.state;
    effects.push(...r.effects);
  }
  return { state, effects };
}
const kinds = (fx: HandSessionEffect[]) => fx.map((e) => e.kind);
const count = (fx: HandSessionEffect[], k: string) => fx.filter((e) => e.kind === k).length;
const moves = (t0: number, t1: number, p: BenchPoint, dt = 33) => {
  const out: Array<{ t: number; e: HandEvent }> = [];
  for (let t = t0; t <= t1; t += dt) out.push({ t, e: { type: 'move', point: p } });
  return out;
};
const release = (t: number, p: BenchPoint): { t: number; e: HandEvent } => ({
  t, e: { type: 'release', point: p, velocity: { x: 0, y: 0, z: 0 } },
});

console.log('§0 Hằng số GĐ1 (chưa chốt, chờ tay thật)');
check(HAND_BUTTON_DWELL_MS === 450, 'dwell thêm 450 ms sau grab (tổng chụm ~600 ms, dải 500–800)');
check(HAND_SLIDER_HIT_RADIUS_M * 2 >= 0.026, 'hitbox slider đường kính ≥26 mm');
check(HAND_SLIDER_DEAD_ZONE_M === 0.006, 'vùng chết 6 mm');
check(HAND_SLIDER_TAP_CANCEL_M === 0.012, 'kéo >12 mm hủy tap');
check(HAND_AFFORDANCE_TIE_M === 0.005, 'hòa affordance <5 mm không đoán');

console.log('§1 Dwell bấm nút: chụm giữ trên nút = bấm, không grab vật cha');
{
  const r = runSeq([
    { t: 1000, e: { type: 'grab', point: P_BTN } },
    ...moves(1033, 1600, P_BTN),
    release(1633, P_BTN),
  ]);
  check(count(r.effects, 'dispatch-button-press') === 1, 'giữ đủ dwell → bấm đúng 1 lần', kinds(r.effects).join(','));
  check(count(r.effects, 'dispatch-grab-state') === 0, 'không cầm vật cha (không dispatch-grab-state)');
  check(count(r.effects, 'commit-position') === 0, 'vật cha không bị kéo đi');
  check(count(r.effects, 'select-instance') === 0, 'không chọn vật thay bấm nút');
  const prog = r.effects
    .filter((e) => e.kind === 'dispatch-button-dwell')
    .map((e) => (e as { progress: number | null }).progress);
  check(prog[0] === 0 && prog.includes(1) && prog[prog.length - 1] === null,
    'vòng tiến trình 0 → 1 → ẩn', JSON.stringify(prog));
  const numeric = prog.filter((p): p is number => p !== null);
  check(numeric.every((p, i) => i === 0 || p >= numeric[i - 1]), 'tiến trình đơn điệu tăng');
  check(r.state.buttonDwell === null && r.state.grab === null, 'buông xong sạch trạng thái');
}
{
  // Giữ tiếp sau khi bấm: không bấm lại (nút cycle không nhảy nấc).
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: P_BTN } },
    ...moves(33, 2000, P_BTN),
    release(2033, P_BTN),
  ]);
  check(count(r.effects, 'dispatch-button-press') === 1, 'giữ 2 s chỉ bấm 1 lần');
}
{
  // Gần ngưỡng: 449 ms chưa bấm, 450 ms bấm.
  const before = runSeq([
    { t: 0, e: { type: 'grab', point: P_BTN } },
    { t: HAND_BUTTON_DWELL_MS - 1, e: { type: 'move', point: P_BTN } },
  ]);
  check(count(before.effects, 'dispatch-button-press') === 0, 'dwell 449 ms chưa bấm');
  const at = runSeq(
    [{ t: HAND_BUTTON_DWELL_MS, e: { type: 'move', point: P_BTN } }],
    {}, before.state,
  );
  check(count(at.effects, 'dispatch-button-press') === 1, 'dwell đúng 450 ms bấm');
}
{
  // Rocker hộp nhỏ: jitter ±3 mm trong hộp vẫn bấm.
  let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const steps: Array<{ t: number; e: HandEvent }> = [
    { t: 0, e: { type: 'grab', point: { x: -0.35, z: 0, heightM: 0.05 } } },
  ];
  for (let t = 33; t <= 600; t += 33) {
    steps.push({ t, e: { type: 'move', point: {
      x: -0.35 + (rnd() - 0.5) * 0.006, z: (rnd() - 0.5) * 0.006, heightM: 0.05 + (rnd() - 0.5) * 0.006,
    } } });
  }
  steps.push(release(633, { x: -0.35, z: 0, heightM: 0.05 }));
  const r = runSeq(steps);
  check(count(r.effects, 'dispatch-button-press') === 1, 'rocker hộp + jitter ±3 mm vẫn bấm 1 lần');
}

console.log('§2 Hủy dwell: rời nút / buông sớm / mất dấu / nắm tay = không bấm');
{
  const out: BenchPoint = { x: 0.05 + 0.04, z: 0, heightM: 0.06 };
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: P_BTN } },
    ...moves(33, 300, P_BTN),
    { t: 333, e: { type: 'move', point: out } },
    ...moves(366, 900, P_BTN), // quay lại nút khi còn chụm: không hồi sinh dwell
    release(933, P_BTN),
  ]);
  check(count(r.effects, 'dispatch-button-press') === 0, 'rời nút trước đầy vòng → không bấm');
  check(count(r.effects, 'dispatch-grab-state') === 0, 'rời nút không thành grab vật cha');
  check(r.state.buttonDwell === null && !r.state.affordanceTieLock, 'buông xong mở khóa');
  const again = runSeq([
    { t: 2000, e: { type: 'grab', point: P_BTN } },
    ...moves(2033, 2600, P_BTN),
    release(2633, P_BTN),
  ], {}, r.state);
  check(count(again.effects, 'dispatch-button-press') === 1, 'chụm giữ lần sau bấm bình thường');
}
for (const end of ['release', 'place', 'tracking-lost'] as const) {
  const endEvent: HandEvent = end === 'release'
    ? { type: 'release', point: P_BTN, velocity: { x: 0, y: 0, z: 0 } }
    : { type: end, point: P_BTN };
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: P_BTN } },
    ...moves(33, 300, P_BTN),
    { t: 333, e: endEvent },
  ]);
  check(count(r.effects, 'dispatch-button-press') === 0, `${end} ở 333 ms (<450) → không bấm`);
  check(r.state.buttonDwell === null, `${end} xóa dwell`);
}
{
  // Rớt khung: mẫu thưa 0/200/500 vẫn bấm ở mẫu 500.
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: P_BTN } },
    { t: 200, e: { type: 'move', point: P_BTN } },
    { t: 500, e: { type: 'move', point: P_BTN } },
    release(533, P_BTN),
  ]);
  check(count(r.effects, 'dispatch-button-press') === 1, 'rớt khung (mẫu thưa) vẫn bấm');
  // Rớt khung cuối: không mẫu move sau mốc đầy, buông trên nút → bấm.
  const r2 = runSeq([
    { t: 0, e: { type: 'grab', point: P_BTN } },
    { t: 200, e: { type: 'move', point: P_BTN } },
    release(600, P_BTN),
  ]);
  check(count(r2.effects, 'dispatch-button-press') === 1, 'buông sau mốc đầy trên nút (thiếu mẫu move) vẫn bấm');
  // Buông ngoài nút sau mốc đầy nhưng chưa mẫu move: không bấm.
  const r3 = runSeq([
    { t: 0, e: { type: 'grab', point: P_BTN } },
    release(600, { x: 0.15, z: 0, heightM: 0.06 }),
  ]);
  check(count(r3.effects, 'dispatch-button-press') === 0, 'buông ngoài nút → không bấm');
}

console.log('§3 Tap nhanh giữ nguyên + lướt qua không bấm oan');
{
  const r = runSeq([{ t: 0, e: { type: 'tap', point: P_BTN } }]);
  check(count(r.effects, 'dispatch-button-press') === 1, 'tap trên nút bấm ngay như cũ');
  check(r.state.buttonDwell === null, 'tap không mở dwell');
}
{
  // Lướt qua: chụm bắt đầu trên thân PSU (grab vật cha), kéo qua nút, giữ.
  const body: BenchPoint = { x: -0.05, z: 0, heightM: 0.05 };
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: body } },
    ...moves(33, 900, P_BTN),
    release(933, P_BTN),
  ]);
  check(count(r.effects, 'dispatch-button-press') === 0, 'đang cầm vật lướt qua nút không bấm oan');
  check(count(r.effects, 'dispatch-grab-state') >= 1, 'grab vật cha vẫn hoạt động ngoài hitbox nút');
}
{
  // 20 lượt tổng hợp: dwell jitter ±4 mm trong cầu → đếm bấm đúng;
  // 20 lượt lướt qua (grab thân vật, qua nút) → đếm bấm oan.
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let dwellOk = 0;
  let falsePress = 0;
  for (let i = 0; i < 20; i++) {
    const steps: Array<{ t: number; e: HandEvent }> = [{ t: 0, e: { type: 'grab', point: P_BTN } }];
    for (let t = 33; t <= 600; t += 33) {
      steps.push({ t, e: { type: 'move', point: {
        x: P_BTN.x + (rnd() - 0.5) * 0.008, z: (rnd() - 0.5) * 0.008,
        heightM: P_BTN.heightM + (rnd() - 0.5) * 0.008,
      } } });
    }
    steps.push(release(633, P_BTN));
    if (count(runSeq(steps).effects, 'dispatch-button-press') === 1) dwellOk++;
    const pass = runSeq([
      { t: 0, e: { type: 'grab', point: { x: -0.05, z: 0, heightM: 0.05 } } },
      ...moves(33, 900, P_BTN),
      release(933, P_BTN),
    ]);
    falsePress += count(pass.effects, 'dispatch-button-press');
  }
  console.log(`  [số harness] dwell jitter đúng ${dwellOk}/20, lướt qua bấm oan ${falsePress}/20`);
  check(dwellOk === 20, '20/20 dwell jitter bấm đúng (harness, chưa phải tay thật)');
  check(falsePress === 0, '0/20 lướt qua bấm oan (harness)');
}

console.log('§4 HandIntentMachine: cửa sổ tap + jitter tỉ lệ + rớt khung');
{
  const feed = (samples: Array<{ t: number; ratio: number }>) => {
    const m = new HandIntentMachine();
    const emits: string[] = [];
    for (const s of samples) {
      const out = m.update({
        hasHand: true, pose: s.ratio < 0.3 ? 'pinch' : 'open',
        pinchRatio: s.ratio, grabPinch: s.ratio < 0.3,
        point: P_BTN, nowMs: s.t + 10000, // mốc lớn như performance.now panel thật
      });
      emits.push(...out.emits.map((e) => e.type));
    }
    return emits;
  };
  const tap120 = feed([
    { t: 0, ratio: 0.2 }, { t: 60, ratio: 0.2 }, { t: 120, ratio: 0.6 },
  ]);
  check(tap120.join(',') === 'tap', 'chụm 120 ms → tap (giữ nguyên)', tap120.join(','));
  // 21/12/2026: sàn tap nới 100→80 ms theo đo người dùng ảo.
  const short70 = feed([{ t: 0, ratio: 0.2 }, { t: 70, ratio: 0.6 }]);
  check(short70.length === 0, 'chụm 70 ms → không sự kiện (dưới sàn tap 80 ms)');
  const tap90 = feed([{ t: 0, ratio: 0.2 }, { t: 90, ratio: 0.6 }]);
  check(tap90.join(',') === 'tap', 'chụm 90 ms → tap (sàn mới 80 ms)', tap90.join(','));
  const hold = feed([
    { t: 0, ratio: 0.2 }, { t: 100, ratio: 0.25 }, { t: 160, ratio: 0.22 },
    { t: 800, ratio: 0.2 }, { t: 900, ratio: 0.6 }, { t: 1010, ratio: 0.6 },
  ]);
  check(hold.join(',') === 'grab,release', 'chụm giữ → grab (mở dwell) rồi release', hold.join(','));
  // Jitter tỉ lệ quanh ngưỡng chụm 0,30 trong lúc giữ: không nhả grab.
  const jitter = feed([
    { t: 0, ratio: 0.28 }, { t: 80, ratio: 0.32 }, { t: 160, ratio: 0.27 },
    { t: 240, ratio: 0.33 }, { t: 320, ratio: 0.26 }, { t: 700, ratio: 0.29 },
    { t: 800, ratio: 0.6 }, { t: 910, ratio: 0.6 },
  ]);
  check(jitter.filter((e) => e === 'grab').length === 1, 'jitter tỉ lệ 0,26–0,33 chỉ 1 grab', jitter.join(','));
}

console.log('§5 P1-1 Kéo slider: vùng chết, trục, chốt bước, kẹp biên, buông giữ giá');
{
  const dragTo = (dx: number, dz = 0, dh = 0) => runSeq([
    { t: 0, e: { type: 'grab', point: P_SLD } },
    { t: 100, e: { type: 'move', point: { x: P_SLD.x + dx, z: P_SLD.z + dz, heightM: P_SLD.heightM + dh } } },
    release(200, { x: P_SLD.x + dx, z: P_SLD.z + dz, heightM: P_SLD.heightM + dh }),
  ]);
  const values = (r: Run) => r.effects
    .filter((e) => e.kind === 'dispatch-slider-value')
    .map((e) => (e as { value: number }).value);
  check(values(dragTo(0.005)).length === 0, 'kéo 5 mm trong vùng chết → giá không đổi');
  check(values(dragTo(0.006)).length === 0, 'kéo đúng 6 mm biên vùng chết → giá không đổi');
  const v21 = values(dragTo(0.021));
  check(v21.length === 1 && v21[0] === 15, 'kéo +21 mm: (21−6)/60×20=+5 → 15 Ω', JSON.stringify(v21));
  const vNeg = values(dragTo(-0.021));
  check(vNeg.length === 1 && vNeg[0] === 5, 'kéo −21 mm → 5 Ω');
  check(values(dragTo(0, 0.05)).length === 0, 'kéo vuông trục 50 mm → giá không đổi');
  const vMax = values(dragTo(0.2));
  check(vMax[vMax.length - 1] === 20, 'kéo quá hành trình kẹp max 20');
  const vMin = values(dragTo(-0.2));
  check(vMin[vMin.length - 1] === 0, 'kéo ngược quá hành trình kẹp min 0');
  const r = dragTo(0.021);
  check(count(r.effects, 'dispatch-grab-state') === 0, 'kéo slider không cầm vật cha');
  check(count(r.effects, 'commit-position') === 0, 'kéo slider không dời vật cha');
  const fx = r.effects.find((e) => e.kind === 'dispatch-slider-value') as
    { stateKey: string; sliderId: string; instanceId: string } | undefined;
  check(fx?.stateKey === 'rheostatOhms' && fx?.sliderId === 'rheostat_slider' && fx?.instanceId === 'rhe1',
    'effect mang đúng stateKey chuột dùng (parity handlePartChange)');
  const dragStates = r.effects.filter((e) => e.kind === 'dispatch-slider-drag-state')
    .map((e) => (e as { active: boolean; value: number }));
  check(dragStates.length === 2 && dragStates[0].active && !dragStates[1].active
    && dragStates[1].value === 15, 'drag-state bật/tắt, buông giữ giá 15 như chuột');
  check(r.state.sliderDrag === null, 'buông xong sạch phiên kéo');
}
{
  // Kéo nhiều khung: chỉ phát khi giá chốt bước đổi; committed >12 mm.
  const steps: Array<{ t: number; e: HandEvent }> = [{ t: 0, e: { type: 'grab', point: P_SLD } }];
  for (let i = 1; i <= 10; i++) {
    steps.push({ t: i * 33, e: { type: 'move', point: { x: P_SLD.x + i * 0.002, z: 0, heightM: P_SLD.heightM } } });
  }
  const mid = runSeq(steps);
  check(mid.state.sliderDrag?.committed === true, 'kéo 20 mm > 12 mm → committed (hủy tap)');
  const vals = mid.effects.filter((e) => e.kind === 'dispatch-slider-value')
    .map((e) => (e as { value: number }).value);
  check(vals.every((v, i) => i === 0 || v > vals[i - 1]), 'giá trị phát đơn điệu, không phát trùng', JSON.stringify(vals));
  // Jitter ±2 mm quanh điểm bắt đầu: không đổi giá, không committed.
  let seed = 3;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const jSteps: Array<{ t: number; e: HandEvent }> = [{ t: 0, e: { type: 'grab', point: P_SLD } }];
  for (let t = 33; t <= 660; t += 33) {
    jSteps.push({ t, e: { type: 'move', point: {
      x: P_SLD.x + (rnd() - 0.5) * 0.004, z: (rnd() - 0.5) * 0.004, heightM: P_SLD.heightM,
    } } });
  }
  const jr = runSeq(jSteps);
  check(count(jr.effects, 'dispatch-slider-value') === 0, 'jitter ±2 mm trên tay cầm không đổi giá');
  check(jr.state.sliderDrag?.committed === false, 'jitter không committed');
}
{
  // Hàm thuần: trục đứng (slider kẹp cao) + trục suy biến.
  const vert: HandSliderAnchor = { ...SLD_RHE, axis: [0, 1, 0], min: 5, max: 55, step: 1 };
  const v = handSliderDragValue(vert, 30, P_SLD, { ...P_SLD, heightM: P_SLD.heightM + 0.036 });
  check(v === 55, 'trục đứng: nâng 36 mm → kẹp max', String(v));
  const bad: HandSliderAnchor = { ...SLD_RHE, axis: [0, 0, 0] };
  check(handSliderDragValue(bad, 10, P_SLD, { ...P_SLD, x: P_SLD.x + 0.05 }) === 10,
    'trục suy biến giữ giá đầu, không bịa');
  // Chốt bước sạch số thập phân.
  const snapped = handSliderDragValue(SLD_RHE, 10, P_SLD, { ...P_SLD, x: P_SLD.x + 0.0069 });
  check(snapped === 10.3, 'chốt bước 0,1 sạch (10.3 không 10.300000000001)', String(snapped));
}

console.log('§6 Ma trận nhầm chéo drag/tap/cầm vật cha + hòa + cướp quyền');
{
  // Tap trên tay cầm slider: chọn vật cha như click chuột, không đổi giá.
  const r = runSeq([{ t: 0, e: { type: 'tap', point: P_SLD } }]);
  check(count(r.effects, 'dispatch-slider-value') === 0, 'tap tay cầm không đổi giá');
  check(count(r.effects, 'select-instance') === 1, 'tap tay cầm chọn vật cha (parity click)');
}
{
  // Grab thân biến trở xa tay cầm: cầm vật cha bình thường.
  const body: BenchPoint = { x: 0.35, z: 0.09, heightM: 0.03 };
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: body } },
    ...moves(33, 200, { ...body, x: body.x + 0.03 }),
    release(233, { ...body, x: body.x + 0.03 }),
  ]);
  check(count(r.effects, 'dispatch-slider-value') === 0, 'grab thân vật không kéo slider');
  check(count(r.effects, 'dispatch-grab-state') >= 1, 'grab thân vật cầm vật cha');
}
{
  // Hòa nút↔slider cùng tâm: khóa, không đoán; buông mở khóa.
  const tieBtn: HandButtonAnchor = { ...BTN_PSU, x: 0.35, heightM: 0.056, instanceId: 'rhe1' };
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: P_SLD } },
    ...moves(33, 900, P_SLD),
    release(933, P_SLD),
  ], { buttonAnchors: [tieBtn] });
  check(count(r.effects, 'dispatch-button-press') === 0, 'hòa: không bấm nút');
  check(count(r.effects, 'dispatch-slider-value') === 0, 'hòa: không kéo slider');
  check(count(r.effects, 'dispatch-grab-state') === 0, 'hòa: không cầm vật cha thay thế');
  check(!r.state.affordanceTieLock, 'hòa: buông mở khóa');
  // Gần nút hơn rõ (>5 mm chênh) → dwell thắng; gần slider hơn → drag thắng.
  const nearBtn: HandButtonAnchor = { ...BTN_PSU, x: 0.35 + 0.02, heightM: 0.056, instanceId: 'rhe1' };
  const rb = runSeq([
    { t: 0, e: { type: 'grab', point: { x: 0.35 + 0.018, z: 0, heightM: 0.056 } } },
    ...moves(33, 600, { x: 0.35 + 0.018, z: 0, heightM: 0.056 }),
    release(633, { x: 0.35 + 0.018, z: 0, heightM: 0.056 }),
  ], { buttonAnchors: [nearBtn] });
  check(count(rb.effects, 'dispatch-button-press') === 1
    && count(rb.effects, 'dispatch-slider-value') === 0, 'tâm nút gần hơn rõ → dwell thắng');
  const rs = runSeq([
    { t: 0, e: { type: 'grab', point: { x: 0.35 + 0.002, z: 0, heightM: 0.056 } } },
    { t: 100, e: { type: 'move', point: { x: 0.35 + 0.023, z: 0, heightM: 0.056 } } },
    release(200, { x: 0.35 + 0.023, z: 0, heightM: 0.056 }),
  ], { buttonAnchors: [nearBtn] });
  check(count(rs.effects, 'dispatch-slider-value') === 1
    && count(rs.effects, 'dispatch-button-press') === 0, 'tâm slider gần hơn rõ → drag thắng');
}
{
  // Twist/tap/grab thứ hai không cướp khi dwell/drag đang giữ quyền.
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: P_BTN } },
    { t: 100, e: { type: 'rotate', deltaYawRad: 0.05, pointA: P_BTN, pointB: P_SLD } },
    { t: 133, e: { type: 'tap', point: P_SLD } },
    { t: 166, e: { type: 'grab', point: P_SLD } },
    ...moves(200, 700, P_BTN),
    release(733, P_BTN),
  ]);
  check(count(r.effects, 'dispatch-button-press') === 1, 'dwell vẫn bấm đúng 1 lần bất chấp cướp quyền');
  check(count(r.effects, 'commit-rotation') === 0, 'twist không xoay vật khi dwell giữ quyền');
  check(count(r.effects, 'dispatch-slider-value') === 0, 'grab thứ hai không mở drag');
  const rd = runSeq([
    { t: 0, e: { type: 'grab', point: P_SLD } },
    { t: 100, e: { type: 'rotate', deltaYawRad: 0.05, pointA: P_SLD, pointB: P_BTN } },
    { t: 133, e: { type: 'move', point: { x: P_SLD.x + 0.021, z: 0, heightM: P_SLD.heightM } } },
    release(200, { x: P_SLD.x + 0.021, z: 0, heightM: P_SLD.heightM }),
  ]);
  check(count(rd.effects, 'commit-rotation') === 0, 'twist không xoay vật khi drag giữ quyền');
  check(count(rd.effects, 'dispatch-slider-value') === 1, 'drag vẫn chốt giá');
}
{
  // Slider stateKey không đọc được số: khóa, không cầm cha, không bịa giá.
  const broken: HandSliderAnchor = { ...SLD_RHE, stateKey: 'khongTonTai' };
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: P_SLD } },
    ...moves(33, 300, { x: P_SLD.x + 0.03, z: 0, heightM: P_SLD.heightM }),
    release(333, P_SLD),
  ], { sliderAnchors: [broken] });
  check(count(r.effects, 'dispatch-slider-value') === 0, 'stateKey hỏng: không phát giá bịa');
  check(count(r.effects, 'dispatch-grab-state') === 0, 'stateKey hỏng: không cầm vật cha');
}
{
  // Mất dấu giữa kéo: kết thúc, giá đã chốt giữ nguyên, không vòng rơi.
  const r = runSeq([
    { t: 0, e: { type: 'grab', point: P_SLD } },
    { t: 100, e: { type: 'move', point: { x: P_SLD.x + 0.021, z: 0, heightM: P_SLD.heightM } } },
    { t: 200, e: { type: 'tracking-lost', point: P_SLD } },
  ]);
  check(r.state.sliderDrag === null && Object.keys(r.state.drops).length === 0,
    'mất dấu giữa kéo: sạch phiên, không rơi vật');
  const ds = r.effects.filter((e) => e.kind === 'dispatch-slider-drag-state')
    .map((e) => (e as { active: boolean; value: number }));
  check(ds[ds.length - 1]?.value === 15, 'mất dấu giữ giá đã chốt 15');
}

console.log('§7 Khóa nguồn: arbitration + parity ghi trong code');
{
  const session = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const buttons = fs.readFileSync('src/hand-tracking/handButtons.ts', 'utf8');
  check(session.includes('handlePartChange(stateKey, value)'),
    'effect slider ghi rõ đường chuột handlePartChange (parity)');
  check(buttons.includes('CHƯA CHỐT'), 'hằng dwell ghi CHƯA CHỐT chờ tay thật');
  check(session.includes('affordance bộ phận con thắng cầm vật cha'),
    'arbitration dwell/drag khai trong code');
}

console.log(`\nKết quả: ${passed} PASS, ${failed} FAIL`);
process.exit(failed === 0 ? 0 : 1);
