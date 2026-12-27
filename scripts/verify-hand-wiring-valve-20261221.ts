/**
 * Verify + ĐO NGƯỜI DÙNG ẢO Iron Man Ngày 3 (21/12/2026): nối dây
 * điện + van boolean bằng tay.
 *
 * Người dùng ảo: điểm chụm = đích + nhiễu Gauss (σ XZ 6 mm, cao
 * 5 mm, RNG hạt cố định) chạy qua reducer handSession THẬT — số ghi
 * nhãn ẢO, không thay ma trận tay thật oan ≤1/20, đúng ý ≥16/20.
 * "Trước" = cùng kịch bản nhưng không cấp neo cọc/van (hành vi cũ:
 * chụm trên cọc = cầm vật cha, van không có đường tay).
 *
 * Chạy: npx tsx scripts/verify-hand-wiring-valve-20261221.ts
 */
import {
  applyHandEvent,
  createHandSessionState,
  type HandSessionContext,
  type HandSessionEffect,
} from '../src/hand-tracking/handSession';
import type {
  HandTerminalAnchor,
  HandValveAnchor,
} from '../src/hand-tracking/handWiring';
import {
  migrateValveState,
  planSeparatoryFunnelTransfer,
  planValveTransfer,
  resolveValveOpen,
  SEPARATORY_FUNNEL_LAYERS_ML,
} from '../src/domain/valveTransition';
import { readFileSync } from 'node:fs';
import { getDeviceControlProfile } from '../src/device-control/DeviceControlProfilesData';
import type { SceneInstance } from '../src/domain/types';
import type { BenchPoint } from '../src/hand-tracking/handMath';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

// --- Bàn ảo: PSU (cọc cách 17 mm), điện trở, DMM (jack cách 24 mm) ---
const term = (
  instanceId: string,
  terminalId: string,
  polarity: 'pos' | 'neg' | null,
  x: number,
  z: number,
  heightM = 0.02,
  wiredToKeys: string[] = [],
): HandTerminalAnchor => ({
  instanceId,
  terminalId,
  polarity,
  labelShortVi: terminalId,
  x,
  z,
  heightM,
  wiredToKeys,
});
const terminals: HandTerminalAnchor[] = [
  term('psu', 'pos', 'pos', 0, 0),
  term('psu', 'neg', 'neg', 0.017, 0),
  term('res', 'a', null, 0.2, 0, 0.006),
  term('res', 'b', null, 0.29, 0, 0.006),
  term('dmm', '10a', 'pos', -0.224, 0.1, 0.042),
  term('dmm', 'v', 'pos', -0.2, 0.1, 0.042),
  term('dmm', 'com', 'neg', -0.176, 0.1, 0.042),
];
const valveAnchors: HandValveAnchor[] = [
  { valveId: 'stopcock_valve', instanceId: 'funnel', x: 0.45, z: -0.1, heightM: 0.142 },
];

const mkInst = (instanceId: string, x: number, z: number): SceneInstance =>
  ({
    instanceId,
    assetId: instanceId,
    visible: true,
    transform: { positionM: [x, 0, z], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null },
  }) as unknown as SceneInstance;
const instances = [
  mkInst('psu', 0.008, -0.03),
  mkInst('res', 0.245, 0),
  mkInst('dmm', -0.2, 0.05),
  mkInst('funnel', 0.45, -0.1),
];

function ctx(nowMs: number, withAnchors = true): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set<string>(),
    getAsset: () => undefined,
    gravityMps2: 9.80665,
    nowMs,
    resolveArchetype: () => undefined,
    selectedInstanceId: null,
    terminalAnchors: withAnchors ? terminals : [],
    valveAnchors: withAnchors ? valveAnchors : [],
    translateFn: (key) => key,
    displayNameOf: (id) => id ?? '',
  };
}
const pt = (x: number, z: number, heightM = 0.02): BenchPoint => ({ x, z, heightM });
const has = (fx: HandSessionEffect[], kind: HandSessionEffect['kind']) =>
  fx.some((e) => e.kind === kind);
// Vòng 3: cọc vật nhỏ chờ phân xử — panel cấp move giữ yên 500ms → kéo dây
const settle = (state: ReturnType<typeof createHandSessionState>, point: BenchPoint, c: ReturnType<typeof ctx>) =>
  state.funcPending
    ? applyHandEvent(state, { type: 'move', point, aimPoint: point }, { ...c, nowMs: c.nowMs + 550 })
    : { state, effects: [] as HandSessionEffect[] };

// --- Luật dây cơ bản ---------------------------------------------------
{
  let s = createHandSessionState();
  let r = settle(applyHandEvent(s, { type: 'grab', point: pt(0, 0) }, ctx(0)).state, pt(0, 0), ctx(0));
  check('chụm trên cọc PSU+ bắt đầu kéo dây, không cầm vật cha',
    r.state.wireDrag?.source.terminalId === 'pos' && r.state.grab === null);
  s = r.state;
  r = applyHandEvent(s, { type: 'rotate', deltaYawRad: 0.3, pointA: pt(0, 0), pointB: pt(0.1, 0) }, ctx(50));
  check('đang kéo dây: twist bị khóa họ cử chỉ', r.state.rotate === null && r.effects.length === 0);
  s = r.state;
  r = applyHandEvent(s, { type: 'release', point: pt(0.2, 0, 0.006), velocity: { x: 0, y: 0, z: 0 } }, ctx(100));
  const conn = r.effects.find((e) => e.kind === 'dispatch-wire-connect');
  check('buông trong 30 mm quanh cọc điện trở A → nối dây',
    conn?.kind === 'dispatch-wire-connect' && conn.to.instanceId === 'res' && conn.to.terminalId === 'a');
}
{
  // Hòa hai cọc PSU (điểm giữa, chênh 0 < 5 mm) → không đoán.
  const r = applyHandEvent(createHandSessionState(), { type: 'grab', point: pt(0.0085, 0) }, ctx(0));
  check('chụm giữa hai cọc PSU 17 mm: hòa → khóa, không kéo/cầm',
    r.state.affordanceTieLock && r.state.wireDrag === null && r.state.grab === null);
}
{
  // Thả ngoài 30 mm: không nối, không fallback thiết bị gần nhất.
  let s = settle(applyHandEvent(createHandSessionState(), { type: 'grab', point: pt(0, 0) }, ctx(0)).state, pt(0, 0), ctx(0)).state;
  const r = applyHandEvent(s, { type: 'release', point: pt(0.245, 0.05, 0.006), velocity: { x: 0, y: 0, z: 0 } }, ctx(100));
  check('buông ngoài 30 mm (gần tâm điện trở): không nối, không fallback 0,28 m',
    !has(r.effects, 'dispatch-wire-connect'));
  s = settle(applyHandEvent(createHandSessionState(), { type: 'grab', point: pt(0, 0) }, ctx(0)).state, pt(0, 0), ctx(0)).state;
  const lost = applyHandEvent(s, { type: 'tracking-lost', point: pt(0.2, 0, 0.006) }, ctx(100));
  check('mất dấu giữa kéo dây: hủy, không tạo dây',
    !has(lost.effects, 'dispatch-wire-connect') && lost.state.wireDrag === null);
}
{
  // Cùng thiết bị + trùng dây bị reject; tap cọc có dây tháo dây.
  let s = settle(applyHandEvent(createHandSessionState(), { type: 'grab', point: pt(0, 0) }, ctx(0)).state, pt(0, 0), ctx(0)).state;
  let r = applyHandEvent(s, { type: 'release', point: pt(0.017, 0), velocity: { x: 0, y: 0, z: 0 } }, ctx(100));
  check('kéo PSU+ sang PSU− cùng thiết bị: reject, không nối',
    !has(r.effects, 'dispatch-wire-connect') && has(r.effects, 'notify'));
  const wired = terminals.map((t) =>
    t.instanceId === 'psu' && t.terminalId === 'pos' ? { ...t, wiredToKeys: ['res:a'] } : t,
  );
  const ctxW = { ...ctx(0), terminalAnchors: wired };
  s = settle(applyHandEvent(createHandSessionState(), { type: 'grab', point: pt(0, 0) }, ctxW).state, pt(0, 0), ctxW).state;
  r = applyHandEvent(s, { type: 'release', point: pt(0.2, 0, 0.006), velocity: { x: 0, y: 0, z: 0 } }, ctxW);
  check('dây trùng cặp đã có: reject, không tạo dây thứ hai',
    !has(r.effects, 'dispatch-wire-connect'));
  r = applyHandEvent(createHandSessionState(), { type: 'tap', point: pt(0, 0) }, ctxW);
  check('tap cọc đang có dây: tháo dây như chuột', has(r.effects, 'dispatch-wire-unplug'));
}

// --- Van: dwell/tap + transition bảo toàn ------------------------------
{
  let s = applyHandEvent(createHandSessionState(), { type: 'grab', point: pt(0.45, -0.1, 0.142) }, ctx(0)).state;
  check('chụm giữ trên khóa phễu chiết: dwell van, không cầm vật cha',
    s.valveDwell !== null && s.grab === null);
  let r = applyHandEvent(s, { type: 'move', point: pt(0.45, -0.1, 0.142) }, ctx(500));
  check('dwell đủ 450 ms: toggle van đúng 1 lần',
    r.effects.filter((e) => e.kind === 'dispatch-valve-toggle').length === 1);
  s = r.state;
  r = applyHandEvent(s, { type: 'move', point: pt(0.45, -0.1, 0.142) }, ctx(900));
  check('giữ tiếp không toggle lại', !has(r.effects, 'dispatch-valve-toggle'));
  r = applyHandEvent(createHandSessionState(), { type: 'tap', point: pt(0.45, -0.1, 0.142) }, ctx(0));
  check('tap van: toggle (parity click inspector)', has(r.effects, 'dispatch-valve-toggle'));
}
{
  // P1-1 (kiểm định 21/12): số đúng theo profile — lớp dưới 60 ml,
  // lớp dầu trên 60 ml giữ nguyên; mở van lặp lại xả tối đa 60 ml.
  check('hằng số lớp phễu = profile 60 dưới + 60 dầu trên',
    SEPARATORY_FUNNEL_LAYERS_ML.lowerMl === 60 && SEPARATORY_FUNNEL_LAYERS_ML.upperMl === 60);
  let state: Record<string, unknown> = {};
  let beakerMl = 0;
  const rounds: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const plan = planSeparatoryFunnelTransfer({
      state, targetMl: beakerMl, targetCapacityMl: 250, requestedMl: 30,
    });
    rounds.push(plan.transferredMl);
    beakerMl = plan.nextTargetMl;
    state = { lowerLiquidRemainingMl: plan.nextLowerMl, upperLayerVolumeMl: plan.upperMl };
    if (i === 0) {
      check('chiết lần 1: chuyển 30 ml lớp dưới, dầu còn nguyên 60, bảo toàn tổng 120',
        plan.transferredMl === 30 && plan.nextLowerMl === 30 && plan.upperMl === 60 &&
        plan.nextSourceMl + plan.nextTargetMl === 120);
    }
  }
  check('mở van lặp lại: 30+30 rồi guard chặn — tổng xả đúng 60 ml lớp dưới, không xả dầu',
    rounds.join(',') === '30,30,0,0' && beakerMl === 60 &&
    state.lowerLiquidRemainingMl === 0 && state.upperLayerVolumeMl === 60,
    `rounds=${rounds.join(',')} beaker=${beakerMl}`);
  const full = planSeparatoryFunnelTransfer({
    state: {}, targetMl: 245, targetCapacityMl: 250, requestedMl: 30,
  });
  check('đích gần đầy: chỉ chuyển phần còn chỗ (5 ml), không tràn bịa',
    full.transferredMl === 5 && full.nextTargetMl === 250 && full.nextLowerMl === 55);
  const broken = planSeparatoryFunnelTransfer({
    state: { lowerLiquidRemainingMl: Number.NaN, upperLayerVolumeMl: 60 },
    targetMl: 0, targetCapacityMl: 250, requestedMl: 30,
  });
  check('state lớp hỏng: guard chặn invalid-input, không bịa số thay thế',
    broken.transferredMl === 0 && !broken.valveOpen && broken.blockedReason === 'invalid-input');
  const bad = planValveTransfer({ sourceMl: Number.NaN, targetMl: 0, targetCapacityMl: 250, requestedMl: 30 });
  check('đầu vào không hữu hạn: không chuyển, không bịa số', bad.transferredMl === 0);
  // P1-2: transition dispense — đích đầy/nguồn cạn không mở van.
  const fullTarget = planValveTransfer({ sourceMl: 850, targetMl: 250, targetCapacityMl: 250, requestedMl: 50 });
  check('dispense đích đầy: chuyển 0, van không mở (không dòng chảy +0 ml)',
    fullTarget.transferredMl === 0 && !fullTarget.valveOpen && fullTarget.blockedReason === 'target-full');
  const emptySource = planValveTransfer({ sourceMl: 0, targetMl: 40, targetCapacityMl: 250, requestedMl: 50 });
  check('dispense nguồn cạn: chuyển 0, van không mở',
    emptySource.transferredMl === 0 && !emptySource.valveOpen);
  // Kiểm tĩnh đường App: dispense qua plan, không ghi thẳng cờ van;
  // generator không còn sinh khóa cũ.
  const appSrc = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const dispenseSrc = appSrc.slice(appSrc.indexOf('const handleDispenseWaterVolume'));
  const dispenseBody = dispenseSrc.slice(0, dispenseSrc.indexOf('onDispenseWaterVolume'));
  check('handleDispenseWaterVolume qua planValveTransfer, cờ van = plan.valveOpen',
    dispenseBody.includes('planValveTransfer({') &&
    dispenseBody.includes('isValveOpen: plan.valveOpen') &&
    !dispenseBody.includes('isValveOpen: true'));
  check('App phễu chiết qua planSeparatoryFunnelTransfer, không reserve 20/nguồn 125',
    appSrc.includes('planSeparatoryFunnelTransfer({') &&
    !appSrc.includes('reserveMl: 20'));
  const genSrc = readFileSync(new URL('./build_all_36_profiles.py', import.meta.url), 'utf8');
  check('generator profile: không còn sinh khóa cũ isStopcockOpen',
    !genSrc.includes('isStopcockOpen') && genSrc.includes("stateKey: 'isValveOpen'"));
}
{
  const profile = getDeviceControlProfile('OL3D-EQP-SEP-0001') ?? getDeviceControlProfile('separatory-funnel');
  const part = profile?.parts.find((p) => p.partId === 'stopcock_valve');
  check('profile phễu chiết: stateKey chuẩn isValveOpen', part?.stateKey === 'isValveOpen');
  const out = profile?.evaluateOutputs?.({ isValveOpen: true, lowerLiquidRemainingMl: 30 });
  check('evaluateOutputs: van mở vẫn báo đúng 30 ml còn lại (không bịa về 0)',
    out?.lowerLayerRemainingMl === 30);
  const migrated = migrateValveState({ isStopcockOpen: true, liquidLevelMl: 95 });
  check('migrate save cũ: isStopcockOpen → isValveOpen, xóa khóa cũ',
    migrated.isValveOpen === true && !('isStopcockOpen' in migrated));
  check('resolveValveOpen đọc khóa chuẩn thắng khóa cũ',
    resolveValveOpen({ isValveOpen: false, isStopcockOpen: true }) === false);
}

// --- NGƯỜI DÙNG ẢO: đo trước/sau ---------------------------------------
// RNG hạt cố định (mulberry32) + Gauss Box-Muller.
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261221);
const gauss = (sigma: number): number => {
  const u = Math.max(1e-9, rand());
  const v = rand();
  return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const noisy = (p: BenchPoint): BenchPoint => ({
  x: p.x + gauss(0.006),
  z: p.z + gauss(0.006),
  heightM: p.heightM + gauss(0.005),
});

interface WireTrial { correct: number; wrong: number; rejected: number; missed: number }
function wireTrials(withAnchors: boolean, n: number): WireTrial {
  const out: WireTrial = { correct: 0, wrong: 0, rejected: 0, missed: 0 };
  const pairs: Array<[HandTerminalAnchor, HandTerminalAnchor]> = [
    [terminals[0], terminals[2]], // PSU+ → điện trở A
    [terminals[1], terminals[3]], // PSU− → điện trở B
    [terminals[6], terminals[2]], // DMM COM → điện trở A
    [terminals[4], terminals[0]], // DMM 10A → PSU+
  ];
  for (let i = 0; i < n; i += 1) {
    const [src, dst] = pairs[i % pairs.length];
    let s = createHandSessionState();
    const grabPt = noisy(pt(src.x, src.z, src.heightM));
    let r = settle(applyHandEvent(s, { type: 'grab', point: grabPt }, ctx(0, withAnchors)).state, grabPt, ctx(0, withAnchors));
    s = r.state;
    if (!s.wireDrag) { out.missed += 1; continue; }
    if (s.wireDrag.source.instanceId !== src.instanceId || s.wireDrag.source.terminalId !== src.terminalId) {
      out.wrong += 1;
      continue;
    }
    r = applyHandEvent(s, { type: 'release', point: noisy(pt(dst.x, dst.z, dst.heightM)), velocity: { x: 0, y: 0, z: 0 } }, ctx(100, withAnchors));
    const conn = r.effects.find((e) => e.kind === 'dispatch-wire-connect');
    if (conn?.kind === 'dispatch-wire-connect') {
      if (conn.to.instanceId === dst.instanceId && conn.to.terminalId === dst.terminalId) out.correct += 1;
      else out.wrong += 1;
    } else {
      out.rejected += 1;
    }
  }
  return out;
}
const N = 400;
const before = wireTrials(false, N);
const after = wireTrials(true, N);
console.log(`ẢO nối dây trước (không neo cọc): đúng ${before.correct}/${N}, sai cọc ${before.wrong}, reject ${before.rejected}, hụt/cầm vật cha ${before.missed}`);
console.log(`ẢO nối dây sau (neo cọc + gần-tâm/hòa-không-đoán): đúng ${after.correct}/${N} (${(after.correct / N * 100).toFixed(1)}%), sai cọc ${after.wrong}, reject an toàn ${after.rejected}, hụt ${after.missed}`);
check('ẢO: trước không nối được dây nào bằng tay', before.correct === 0);
check('ẢO: sau nối đúng ≥80% lượt nhiễu σ6mm', after.correct / N >= 0.8, `${after.correct}/${N}`);
check('ẢO: sai cọc (oan) ≤5% — hòa/reject thay vì đoán', after.wrong / N <= 0.05, `${after.wrong}/${N}`);

// Ý định cầm vật cha (chụm thân PSU xa cọc) không sinh dây oan.
{
  let wireFalse = 0;
  let grabbed = 0;
  for (let i = 0; i < 200; i += 1) {
    const r = applyHandEvent(createHandSessionState(), { type: 'grab', point: noisy(pt(0.008, -0.055, 0.03)) }, ctx(0));
    if (r.state.wireDrag) wireFalse += 1;
    if (r.state.grab) grabbed += 1;
  }
  console.log(`ẢO ý định cầm vật cha: cầm đúng ${grabbed}/200, kéo dây oan ${wireFalse}/200`);
  check('ẢO: cầm vật cha không bị kéo dây cướp (oan ≤1/20)', wireFalse <= 10, `${wireFalse}/200`);
}
// Ý định van: dwell trên khóa phễu.
{
  let toggled = 0;
  for (let i = 0; i < 200; i += 1) {
    let s = applyHandEvent(createHandSessionState(), { type: 'grab', point: noisy(pt(0.45, -0.1, 0.142)) }, ctx(0)).state;
    if (!s.valveDwell) continue;
    const r = applyHandEvent(s, { type: 'move', point: noisy(pt(0.45, -0.1, 0.142)) }, ctx(500));
    if (has(r.effects, 'dispatch-valve-toggle')) toggled += 1;
    s = r.state;
    void s;
  }
  console.log(`ẢO van phễu chiết dwell: toggle đúng ${toggled}/200 (${(toggled / 2).toFixed(1)}%)`);
  check('ẢO: dwell van đúng ý ≥80% (cổng tay thật ≥16/20)', toggled >= 160, `${toggled}/200`);
}

console.log(`\nTổng: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
