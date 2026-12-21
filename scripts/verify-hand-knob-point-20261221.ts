/**
 * Verify + ĐO NGƯỜI DÙNG ẢO Iron Man Ngày 4 (21/12/2026): vặn núm
 * xoay cổ tay + chỉ tay giữ yên.
 *
 * Người dùng ảo: mẫu góc lăn θ = đích + nhiễu Gauss (σ 2°, tâm tay
 * σ 3 mm, RNG hạt cố định) chạy qua reducer handSession THẬT — số
 * ghi nhãn ẢO, không thay ma trận tay thật oan ≤1/20, đúng ý
 * ≥16/20. "Trước" = cùng kịch bản nhưng knobEnabled tắt + không
 * neo nhãn (hành vi cũ: núm chỉ dwell bấm +1 vòng tròn, không lùi
 * được, chỉ tay không nhãn).
 *
 * Chạy: npx tsx scripts/verify-hand-knob-point-20261221.ts
 */
import {
  applyHandEvent,
  createHandSessionState,
  type HandSessionContext,
  type HandSessionEffect,
  type HandSessionState,
} from '../src/hand-tracking/handSession';
import type { HandButtonAnchor } from '../src/hand-tracking/handButtons';
import {
  classifyHandPointPose,
  HAND_KNOB_ROLL_SIGN,
  type HandKnobSample,
  type HandPointAnchor,
  type HandPointPose,
} from '../src/hand-tracking/handKnobPoint';
import type { SceneInstance } from '../src/domain/types';
import type { BenchPoint, HandSide } from '../src/hand-tracking/handMath';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

// RNG hạt cố định + Gauss (Box-Muller)
let seed = 20261221;
function rand(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
function gauss(sigma: number): number {
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const knobAnchor: HandButtonAnchor = {
  buttonId: 'psu-voltage',
  instanceId: 'psu',
  x: 0,
  heightM: 0.03,
  z: 0,
  yawRad: 0,
  shape: { kind: 'sphere', radiusM: 0.026, halfHeightM: 0.02 },
  synapseEdgeIds: [],
};
const pointAnchors: HandPointAnchor[] = [
  { id: 'btn:psu:psu-voltage', label: 'Nguồn — Núm điện áp', x: 0, heightM: 0.03, z: 0 },
  { id: 'sld:res:rheostat_slider', label: 'Biến trở — Tay cầm', x: 0.2, heightM: 0.02, z: 0 },
];
const instances = [
  {
    instanceId: 'psu',
    assetId: 'psu',
    visible: true,
    transform: { positionM: [0, 0, -0.04], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null },
  } as unknown as SceneInstance,
];

function ctx(nowMs: number, enabled = true): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set<string>(),
    getAsset: () => undefined,
    gravityMps2: 9.80665,
    nowMs,
    resolveArchetype: () => undefined,
    selectedInstanceId: null,
    buttonAnchors: [knobAnchor],
    knobEnabled: enabled,
    pointAnchors: enabled ? pointAnchors : [],
    translateFn: (key) => key,
    displayNameOf: (id) => id ?? '',
  };
}
const pt = (x: number, z: number, heightM = 0.03): BenchPoint => ({ x, z, heightM });
const stepsOf = (fx: HandSessionEffect[]): number =>
  fx.reduce(
    (sum, e) => sum + (e.kind === 'dispatch-knob-step' ? e.direction : 0),
    0,
  );
const has = (fx: HandSessionEffect[], kind: HandSessionEffect['kind']) =>
  fx.some((e) => e.kind === kind);

/**
 * Một lượt vặn ảo: chụm trên núm rồi lăn cổ tay tới Δθ đích (theo
 * chiều tăng nấc, dấu khóa theo tay) trong ~600 ms, nhiễu σ2°/3mm.
 * Trả tổng số nấc nhảy.
 */
function virtualTwist(
  side: HandSide,
  targetDeltaDeg: number,
  enabled = true,
  centerDriftM = 0,
): { steps: number; state: HandSessionState } {
  const sign = HAND_KNOB_ROLL_SIGN[side];
  const theta0 = -90;
  const sample = (deltaDeg: number): HandKnobSample => ({
    rollDeg: theta0 + sign * (deltaDeg + gauss(2)),
    side,
    span: 0.12,
  });
  let s = createHandSessionState();
  let r = applyHandEvent(
    s,
    { type: 'grab', point: pt(gauss(0.003), gauss(0.003)), knob: sample(0) },
    ctx(0, enabled),
  );
  s = r.state;
  let steps = stepsOf(r.effects);
  const frames = 18;
  for (let i = 1; i <= frames; i += 1) {
    const delta = (targetDeltaDeg * i) / frames;
    r = applyHandEvent(
      s,
      {
        type: 'move',
        point: pt(gauss(0.003) + (centerDriftM * i) / frames, gauss(0.003)),
        knob: sample(delta),
      },
      ctx(i * 33, enabled),
    );
    s = r.state;
    steps += stepsOf(r.effects);
  }
  r = applyHandEvent(
    s,
    { type: 'release', point: pt(0, 0), velocity: { x: 0, y: 0, z: 0 } },
    ctx(frames * 33 + 33, enabled),
  );
  steps += stepsOf(r.effects);
  return { steps, state: r.state };
}

// --- Luật cơ bản ---------------------------------------------------
{
  let s = createHandSessionState();
  const sample: HandKnobSample = { rollDeg: -90, side: 'Right', span: 0.12 };
  let r = applyHandEvent(s, { type: 'grab', point: pt(0, 0), knob: sample }, ctx(0));
  check('chụm trên núm + mẫu góc lăn → phiên vặn, không dwell/cầm vật',
    r.state.knobTwist !== null && r.state.buttonDwell === null && r.state.grab === null);
  s = r.state;
  r = applyHandEvent(s, { type: 'rotate', deltaYawRad: 0.3, pointA: pt(0, 0), pointB: pt(0.1, 0) }, ctx(50));
  check('đang vặn núm: twist 2 tay bị khóa họ cử chỉ',
    r.state.rotate === null && r.effects.length === 0);
  // Vùng chết: lăn 8° không nhảy nấc
  s = r.state;
  r = applyHandEvent(s, { type: 'move', point: pt(0, 0), knob: { ...sample, rollDeg: -90 - 8 } }, ctx(100));
  check('vùng chết ±10°: lăn 8° không nhảy nấc', stepsOf(r.effects) === 0);
  // Buông chưa nhảy nấc + giữ đủ dwell → bấm +1 parity
  s = r.state;
  r = applyHandEvent(s, { type: 'release', point: pt(0, 0), velocity: { x: 0, y: 0, z: 0 } }, ctx(600));
  check('buông chưa vặn mà giữ đủ dwell → bấm +1 như cũ (parity)',
    has(r.effects, 'dispatch-button-press') && r.state.knobTwist === null);
}
{
  // Kéo/gạt: tâm dịch 50 mm, cổ tay không lăn → khóa drag, 0 nấc
  const { steps } = virtualTwist('Right', 0, true, 0.05);
  check('tâm dịch 50 mm không lăn cổ tay → kéo, 0 nấc oan', steps === 0);
  // Rút ngắn hình chiếu: span tụt <60% đóng băng
  let s = createHandSessionState();
  const sample: HandKnobSample = { rollDeg: -90, side: 'Left', span: 0.12 };
  let r = applyHandEvent(s, { type: 'grab', point: pt(0, 0), knob: sample }, ctx(0));
  s = r.state;
  r = applyHandEvent(s, { type: 'move', point: pt(0, 0), knob: { rollDeg: -140, side: 'Left', span: 0.05 } }, ctx(100));
  check('hình chiếu rút ngắn <60% → đóng băng, 0 nấc', stepsOf(r.effects) === 0);
  // Clutch: lăn quá 55° đóng băng + báo clutch
  s = r.state;
  let clutchSeen = false;
  for (let i = 1; i <= 10; i += 1) {
    r = applyHandEvent(s, {
      type: 'move', point: pt(0, 0),
      knob: { rollDeg: -90 - i * 8, side: 'Left', span: 0.12 },
    }, ctx(100 + i * 100));
    s = r.state;
    if (r.effects.some((e) => e.kind === 'dispatch-knob-state' && e.clutchNeeded)) {
      clutchSeen = true;
    }
  }
  check('|Δθ| > 55° → báo clutch buông-chụm lại', clutchSeen && s.knobTwist?.clutchNeeded === true);
}

// --- Chỉ tay ---------------------------------------------------------
const pointingPose: HandPointPose = {
  index: { mcp: { x: 0, y: 0 }, pip: { x: 0, y: -0.05 }, tip: { x: 0, y: -0.1 } },
  middle: { mcp: { x: 0.02, y: 0 }, pip: { x: 0.02, y: -0.04 }, tip: { x: 0.03, y: -0.01 } },
  ring: { mcp: { x: 0.04, y: 0 }, pip: { x: 0.04, y: -0.035 }, tip: { x: 0.05, y: -0.005 } },
  pinky: { mcp: { x: 0.06, y: 0 }, pip: { x: 0.06, y: -0.03 }, tip: { x: 0.07, y: 0 } },
};
check('pose trỏ duỗi + 3 ngón co = pointing-pose',
  classifyHandPointPose(pointingPose) === 'pointing-pose');
check('pose tay xòe = not-pointing',
  classifyHandPointPose({
    ...pointingPose,
    middle: { mcp: { x: 0.02, y: 0 }, pip: { x: 0.02, y: -0.05 }, tip: { x: 0.02, y: -0.1 } },
  }) === 'not-pointing');
{
  let s = createHandSessionState();
  let label: string | null = null;
  for (let i = 0; i <= 10; i += 1) {
    const r = applyHandEvent(s, {
      type: 'move', point: pt(gauss(0.002), gauss(0.002)),
      pointPose: 'pointing-pose',
    }, ctx(i * 60));
    s = r.state;
    const fx = r.effects.find((e) => e.kind === 'dispatch-point-label');
    if (fx?.kind === 'dispatch-point-label') label = fx.label;
    if (i * 60 < 500 && label !== null) break;
  }
  check('chỉ giữ yên 500 ms trên núm → đúng 1 nhãn tên bộ phận',
    label === 'Nguồn — Núm điện áp', `label=${label}`);
  const r = applyHandEvent(s, {
    type: 'move', point: pt(0.05, 0), pointPose: 'not-pointing',
  }, ctx(700));
  check('bỏ tư thế chỉ → ẩn nhãn',
    r.effects.some((e) => e.kind === 'dispatch-point-label' && e.label === null));
  // Di chuyển thường: pose chỉ nhưng tay đi liên tục → không nhãn oan
  let s2 = createHandSessionState();
  let falseLabel = false;
  for (let i = 0; i < 30; i += 1) {
    const r2 = applyHandEvent(s2, {
      type: 'move', point: pt(i * 0.01, 0), pointPose: 'pointing-pose',
    }, ctx(i * 60));
    s2 = r2.state;
    if (r2.effects.some((e) => e.kind === 'dispatch-point-label' && e.label !== null)) {
      falseLabel = true;
    }
  }
  check('di chuyển thường 1,8 s → không nhãn oan', !falseLabel);
}

// --- ĐO NGƯỜI DÙNG ẢO trước/sau --------------------------------------
console.log('\n--- ẢO: đo người dùng ảo (σ góc 2°, σ tâm 3 mm, 20 lượt/ca) ---');
for (const side of ['Right', 'Left'] as HandSide[]) {
  let okUp = 0;
  let okDown = 0;
  for (let i = 0; i < 20; i += 1) {
    // Lăn +40° (ngoài vùng chết 30° hiệu dụng ×1,5 = 45° núm ≥ 1 nấc)
    if (virtualTwist(side, 40).steps === 1) okUp += 1;
    if (virtualTwist(side, -40).steps === -1) okDown += 1;
  }
  console.log(`ẢO: tay ${side} vặn tăng 1 nấc đúng ${okUp}/20, vặn lùi 1 nấc đúng ${okDown}/20`);
  check(`ẢO tay ${side}: đúng ý tăng ≥16/20`, okUp >= 16);
  check(`ẢO tay ${side}: đúng ý lùi ≥16/20 (trước: 0/20, không lùi được)`, okDown >= 16);
}
{
  // Oan: di chuyển/kéo trên núm không ý vặn
  let falseSteps = 0;
  for (let i = 0; i < 20; i += 1) {
    if (virtualTwist('Right', gauss(4), true, 0.04).steps !== 0) falseSteps += 1;
  }
  console.log(`ẢO: kéo/gạt trên núm 20 lượt → nấc oan ${falseSteps}/20`);
  check('ẢO: kích hoạt oan khi kéo ≤1/20', falseSteps <= 1);
  // Trước: knob tắt → dwell bấm +1, vặn lùi không tồn tại
  const before = virtualTwist('Right', -40, false);
  console.log(`ẢO TRƯỚC: vặn lùi khi cờ tắt → nấc ${before.steps} (dwell/cầm vật cũ)`);
  check('ẢO TRƯỚC: cờ tắt không nhảy nấc lùi (rollback nguyên vẹn)', before.steps === 0);
  // Chỉ tay trước/sau
  let s = createHandSessionState();
  let labelBefore: string | null = null;
  for (let i = 0; i <= 10; i += 1) {
    const r = applyHandEvent(s, {
      type: 'move', point: pt(0, 0), pointPose: 'pointing-pose',
    }, ctx(i * 60, false));
    s = r.state;
    const fx = r.effects.find((e) => e.kind === 'dispatch-point-label');
    if (fx?.kind === 'dispatch-point-label') labelBefore = fx.label;
  }
  console.log(`ẢO TRƯỚC: chỉ tay 600 ms → nhãn ${labelBefore ?? '(không có)'}`);
  check('ẢO TRƯỚC: cờ tắt không nhãn chỉ tay', labelBefore === null);
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
