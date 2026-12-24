/**
 * Verify vòng "tay ảo di chuyển linh hoạt hơn" (24/12/2026, làn A).
 * User 04:50 24/12: "tay cần di chuyển linh hoạt hơn" (tay thật, chưa
 * kèm số đếm). Mọi số ở đây là MÔ PHỎNG người dùng ảo hạt giống cố
 * định, gắn nhãn ẢO — không phải tay thật, không thay cổng tay thật
 * (đúng ý ≥16/20, oan ≤1/20 giữ nguyên, không nới).
 * "Trước" = cờ rollback 'openlab:hand-agility'='off' (đúng hành vi bản
 * live 23/12 commit 6238bbb6); "sau" = cờ bật (mặc định). Đo qua module
 * thật: benchPointFromHand/depthFromHandSize/stepHandPoint +
 * makeHandPointFilters + HandDisplayPredictor + damp khớp mô phỏng λ.
 * Chạy: npx tsx scripts/verify-tay-linh-hoat-20261224.ts
 */
import {
  benchPointFromHand,
  clearHandAgilityCache,
  depthFromHandSize,
  handAgilityEnabled,
  handBenchXFromImageX,
  heightFromImageY,
  makeHandPointFilters,
  stepHandPoint,
  HAND_PINCH_HOLD_MS,
  HandIntentMachine,
  HAND_RELEASE_CONFIRM_MS,
  type BenchPoint,
} from '../src/hand-tracking/handMath';
import { HandDisplayPredictor } from '../src/hand-tracking/handDisplaySmoothing';
import { handFineGain } from '../src/hand-tracking/handPrecision';
import { HandCursorDwellTracker } from '../src/hand-tracking/handCursor';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function gauss(r: () => number): number {
  let u = 0;
  let v = 0;
  while (!u) u = r();
  while (!v) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Cờ rollback qua localStorage giả lập.
const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};
function setAgility(on: boolean): void {
  if (on) store.delete('openlab:hand-agility');
  else store.set('openlab:hand-agility', 'off');
  clearHandAgilityCache();
}

// --- 1. Biên độ tới được (ánh xạ tĩnh) ---
setAgility(false);
const xEdgeBefore = handBenchXFromImageX(0.15);
const hTopBefore = heightFromImageY(0.32);
const zPushBefore = depthFromHandSize(150, 100, 0);
setAgility(true);
const xEdgeAfter = handBenchXFromImageX(0.15);
const xCenterAfter = handBenchXFromImageX(0.4);
const hTopAfter = heightFromImageY(0.32);
const hCenterAfter = heightFromImageY(0.5);
const zPushAfter = depthFromHandSize(150, 100, 0);
const zPullAfter = depthFromHandSize(67, 100, 0);
console.log(
  `ẢO biên độ: x@lm0,15 ${xEdgeBefore.toFixed(3)}→${xEdgeAfter.toFixed(3)} m; ` +
    `cao@y0,32 ${hTopBefore.toFixed(3)}→${hTopAfter.toFixed(3)} m; ` +
    `z đẩy tỉ lệ1,5 ${zPushBefore.toFixed(3)}→${zPushAfter.toFixed(3)} m; z kéo 0,67 → ${zPullAfter.toFixed(3)} m`,
);
check('biên X: lm9.x=0,15 tới ≥1,05 m (cũ 0,84)', xEdgeAfter >= 1.05, `x=${xEdgeAfter.toFixed(3)}`);
check('tâm X giữ chính xác: lm9.x=0,40 → 0,24–0,27 m', xCenterAfter >= 0.24 && xCenterAfter <= 0.27, `x=${xCenterAfter.toFixed(3)}`);
check('cao: y=0,32 chạm trần 0,35 m, tâm y=0,50 giữ 0,175 m', hTopAfter === 0.35 && Math.abs(hCenterAfter - 0.175) < 1e-9);
check('sâu đẩy tỉ lệ 1,5 sâu hơn cũ ≥25 mm', zPushAfter <= zPushBefore - 0.025, `${zPushBefore.toFixed(3)}→${zPushAfter.toFixed(3)}`);
check('sâu kéo tỉ lệ 0,67 tới ≥+0,28 m', zPullAfter >= 0.28, `z=${zPullAfter.toFixed(3)}`);

// --- 2. Chiều sâu không còn bậc nhảy vùng chết ---
function maxDepthJumpPerStep(): number {
  let prev = depthFromHandSize(100, 100, 0);
  let maxJump = 0;
  for (let i = 1; i <= 400; i += 1) {
    const ratio = Math.exp((i / 400) * 0.2); // ln tỉ lệ 0 → 0,20, bước 0,0005
    const z = depthFromHandSize(ratio * 100, 100, prev);
    maxJump = Math.max(maxJump, Math.abs(z - prev));
    prev = z;
  }
  return maxJump;
}
setAgility(false);
const jumpBefore = maxDepthJumpPerStep();
setAgility(true);
const jumpAfter = maxDepthJumpPerStep();
console.log(`ẢO bậc nhảy Z lớn nhất khi đẩy chậm: ${(jumpBefore * 1000).toFixed(1)}→${(jumpAfter * 1000).toFixed(2)} mm`);
check('đẩy chậm không bậc nhảy >2 mm (cũ ≈31,5 mm)', jumpAfter <= 0.002 && jumpBefore > 0.02);

// --- 3. Chuỗi điểm tay: đảo chiều / tay yên / bước nhỏ ---
interface ChainResult {
  rmsMm: number;
  sdMm: number;
  jumpP95Mm: number;
}
function runChain(
  signal: (tMs: number) => number,
  fps: number,
  noiseMm: number,
  lambda: number,
  seed = 7,
): ChainResult {
  const filters = makeHandPointFilters();
  const pred = new HandDisplayPredictor();
  const r = rng(seed);
  const dt = 1000 / fps;
  let prevClamped: BenchPoint = { x: signal(0), z: 0, heightM: 0.1 };
  let t = 0;
  let avatar = signal(0);
  let prevOut = avatar;
  let err2 = 0;
  let n = 0;
  const outs: number[] = [];
  const jumps: number[] = [];
  for (let i = 0; i < fps * 6; i += 1) {
    const truth = signal(t);
    const raw: BenchPoint = { x: truth + gauss(r) * (noiseMm / 1000), z: 0, heightM: 0.1 };
    const stepped = stepHandPoint(prevClamped, raw, filters, dt, t);
    prevClamped = stepped.clamped;
    const disp = pred.step(stepped.point, t, true);
    for (let k = 0; k < 2; k += 1) {
      const a = 1 - Math.exp(-lambda * (dt / 2000));
      avatar += (disp.x - avatar) * a;
    }
    if (t > 1000) {
      err2 += (avatar - truth) ** 2;
      n += 1;
      outs.push(avatar);
      jumps.push(Math.abs(avatar - prevOut));
    }
    prevOut = avatar;
    t += dt;
  }
  const mean = outs.reduce((a, b) => a + b, 0) / outs.length;
  const sd = Math.sqrt(outs.reduce((a, b) => a + (b - mean) ** 2, 0) / outs.length);
  jumps.sort((a, b) => a - b);
  return {
    rmsMm: 1000 * Math.sqrt(err2 / n),
    sdMm: 1000 * sd,
    jumpP95Mm: 1000 * jumps[Math.floor(jumps.length * 0.95)],
  };
}
const triangle = (tMs: number): number => {
  const ph = (tMs / 1000) % 2;
  return ph < 1 ? -0.25 + 0.5 * ph : 0.25 - 0.5 * (ph - 1);
};
const still = (tMs: number): number => 0.0024 * Math.sin(2 * Math.PI * 8 * (tMs / 1000));
setAgility(false);
const triBefore = runChain(triangle, 30, 6, 20);
const stillBefore = runChain(still, 30, 6, 20);
const triHeavyBefore = runChain(triangle, 15, 12, 20);
setAgility(true);
const triAfter = runChain(triangle, 30, 6, 32);
const stillAfter = runChain(still, 30, 6, 32);
const triHeavyAfter = runChain(triangle, 15, 12, 32);
const stillHeavyAfter = runChain(still, 15, 12, 32);
console.log(
  `ẢO đảo chiều ±0,25 m/2 s RMS: ${triBefore.rmsMm.toFixed(1)}→${triAfter.rmsMm.toFixed(1)} mm; ` +
    `máy nặng 15 fps: ${triHeavyBefore.rmsMm.toFixed(1)}→${triHeavyAfter.rmsMm.toFixed(1)} mm`,
);
console.log(
  `ẢO tay yên σ: ${stillBefore.sdMm.toFixed(2)}→${stillAfter.sdMm.toFixed(2)} mm, ` +
    `bước nhảy p95 ${stillBefore.jumpP95Mm.toFixed(1)}→${stillAfter.jumpP95Mm.toFixed(1)} mm; ` +
    `máy nặng σ ${stillHeavyAfter.sdMm.toFixed(2)} mm`,
);
check('đảo chiều RMS giảm ≥30%', triAfter.rmsMm <= triBefore.rmsMm * 0.7);
check('đảo chiều máy nặng RMS giảm ≥20%', triHeavyAfter.rmsMm <= triHeavyBefore.rmsMm * 0.8);
check('tay yên σ ≤2,6 mm (không đổi ì thành rung)', stillAfter.sdMm <= 2.6, `σ=${stillAfter.sdMm.toFixed(2)}`);
check('tay yên bước nhảy p95 ≤3 mm', stillAfter.jumpP95Mm <= 3, `p95=${stillAfter.jumpP95Mm.toFixed(1)}`);

// Bước nhỏ 10 mm / 50 mm t90 (điểm đã lọc, chưa damp).
function stepT90(amp: number, fps: number): number {
  const filters = makeHandPointFilters();
  const dt = 1000 / fps;
  let prev: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
  let t = 0;
  for (let i = 0; i < 30; i += 1) {
    prev = stepHandPoint(prev, prev, filters, dt, t).clamped;
    t += dt;
  }
  for (let i = 0; i < 60; i += 1) {
    const s = stepHandPoint(prev, { x: amp, z: 0, heightM: 0.1 }, filters, dt, t);
    prev = s.clamped;
    if (s.point.x >= amp * 0.9) return i * dt;
    t += dt;
  }
  return -1;
}
setAgility(false);
const step10Before = stepT90(0.01, 30);
setAgility(true);
const step10After = stepT90(0.01, 30);
console.log(`ẢO bước 10 mm t90: ${Math.round(step10Before)}→${Math.round(step10After)} ms @30 fps`);
check('bước nhỏ 10 mm t90 giảm ≥50 ms', step10After <= step10Before - 50);

// --- 4. Chiều sâu tay yên + đẩy/kéo ---
function depthStillSd(sizeNoise: number, fps: number): number {
  const filters = makeHandPointFilters();
  const r = rng(13);
  const dt = 1000 / fps;
  let prev: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
  let t = 0;
  const outs: number[] = [];
  for (let i = 0; i < fps * 6; i += 1) {
    const ratio = 1 + gauss(r) * sizeNoise;
    const zT = depthFromHandSize(ratio * 100, 100, prev.z);
    const s = stepHandPoint(prev, { x: 0, z: zT, heightM: 0.1 }, filters, dt, t);
    prev = s.clamped;
    if (t > 1000) outs.push(s.point.z);
    t += dt;
  }
  const mean = outs.reduce((a, b) => a + b, 0) / outs.length;
  return 1000 * Math.sqrt(outs.reduce((a, b) => a + (b - mean) ** 2, 0) / outs.length);
}
setAgility(false);
const depthStillBefore = depthStillSd(0.03, 30);
setAgility(true);
const depthStillAfter = depthStillSd(0.03, 30);
console.log(`ẢO Z tay yên σ (nhiễu cỡ 3%): ${depthStillBefore.toFixed(1)}→${depthStillAfter.toFixed(1)} mm`);
check('Z tay yên σ giảm ≥60% (hết kẹt bậc)', depthStillAfter <= depthStillBefore * 0.4);

// --- 5. Fine gain + con trỏ panel + cổng không nới ---
setAgility(false);
check('rollback: fine gain về 0,35', handFineGain() === 0.35);
setAgility(true);
check('fine gain 0,50 khi agility bật', handFineGain() === 0.5);
check('pinch hold giữ 220 ms, release confirm giữ 100 ms (không nới cổng)',
  HAND_PINCH_HOLD_MS === 220 && HAND_RELEASE_CONFIRM_MS === 100,
  `hold=${HAND_PINCH_HOLD_MS} release=${HAND_RELEASE_CONFIRM_MS}`);

function cursorStepT90(): number {
  const tracker = new HandCursorDwellTracker();
  let t = 0;
  let out = tracker.update({ rawX: 0, rawY: 0, targetKey: null, targetCenter: null, pinching: false, nowMs: t, viewportWidth: 1280, viewportHeight: 800 });
  for (let i = 0; i < 30; i += 1) {
    t += 1000 / 30;
    out = tracker.update({ rawX: 0, rawY: 0, targetKey: null, targetCenter: null, pinching: false, nowMs: t, viewportWidth: 1280, viewportHeight: 800 });
  }
  for (let i = 0; i < 60; i += 1) {
    t += 1000 / 30;
    out = tracker.update({ rawX: 300, rawY: 0, targetKey: null, targetCenter: null, pinching: false, nowMs: t, viewportWidth: 1280, viewportHeight: 800 });
    if (out.x >= 270) return i * (1000 / 30);
  }
  return -1;
}
setAgility(false);
const cursorBefore = cursorStepT90();
setAgility(true);
const cursorAfter = cursorStepT90();
console.log(`ẢO con trỏ panel bước 300 px t90: ${Math.round(cursorBefore)}→${Math.round(cursorAfter)} ms`);
check('con trỏ panel t90 giảm ≥80 ms', cursorAfter <= cursorBefore - 80);

// --- 6. Rollback toàn gói + điểm tay qua benchPointFromHand ---
setAgility(false);
check('rollback: cờ tắt đọc đúng', handAgilityEnabled() === false);
const legacyPt = benchPointFromHand({ x: 0.15, y: 0.5, z: 0 }, 100, 100, 0);
check('rollback: x biên về tuyến tính cũ 0,84 m', Math.abs(legacyPt.x - 0.84) < 1e-9, `x=${legacyPt.x.toFixed(3)}`);
setAgility(true);
const agilePt = benchPointFromHand({ x: 0.15, y: 0.5, z: 0 }, 100, 100, 0);
check('agility: benchPointFromHand dùng remap mới', agilePt.x >= 1.05, `x=${agilePt.x.toFixed(3)}`);


// --- 7. Trễ grab + lượng tử khung hình (trục ngón đo nền B) ---
// Tỉ lệ chụm: mở 0,60 → đóng tuyến tính 80 ms qua ngưỡng 0,30 tại t0 →
// giữ `holdPinchMs` → mở tuyến tính 80 ms. Pha khung lệch ngẫu nhiên.
function pinchTrial(fps: number, holdPinchMs: number, phaseMs: number): { grabAt: number | null; tap: boolean } {
  const machine = new HandIntentMachine();
  const dt = 1000 / fps;
  const t0 = 1000; // mốc tỉ lệ qua 0,30 khi đóng
  let grabAt: number | null = null;
  let tap = false;
  for (let t = phaseMs; t < t0 + holdPinchMs + 600; t += dt) {
    let ratio: number;
    if (t < t0 - 40) ratio = 0.6;
    else if (t < t0 + 40) ratio = 0.6 - ((t - (t0 - 40)) / 80) * 0.6; // qua 0,30 tại t0, tới 0 tại t0+40
    else if (t < t0 + holdPinchMs - 40) ratio = 0.05;
    else if (t < t0 + holdPinchMs + 40) ratio = 0.05 + ((t - (t0 + holdPinchMs - 40)) / 80) * 0.55;
    else ratio = 0.6;
    ratio = Math.max(0.05, Math.min(0.6, ratio));
    const out = machine.update({
      hasHand: true,
      pose: ratio < 0.3 ? 'pinch' : 'open',
      pinchRatio: ratio,
      grabPinch: ratio < 0.3,
      point: { x: 0, z: 0, heightM: 0.1 },
      nowMs: t,
    });
    for (const e of out.emits) {
      if (e.type === 'grab' && grabAt === null) grabAt = t - t0;
      if (e.type === 'tap') tap = true;
    }
  }
  return { grabAt, tap };
}
function pinchStats(fps: number, holdPinchMs: number): { grabRate: number; meanLatency: number } {
  let grabs = 0;
  let latSum = 0;
  const n = 200;
  for (let i = 0; i < n; i += 1) {
    const phase = (i / n) * (1000 / fps);
    const r = pinchTrial(fps, holdPinchMs, phase);
    if (r.grabAt !== null) {
      grabs += 1;
      latSum += r.grabAt;
    }
  }
  return { grabRate: grabs, meanLatency: grabs ? latSum / grabs : NaN };
}
setAgility(false);
const grabStdBefore = pinchStats(30, 600);
const grabHeavyBefore = pinchStats(10, 600);
const pinch350Before = pinchStats(10, 350);
setAgility(true);
const grabStdAfter = pinchStats(30, 600);
const grabHeavyAfter = pinchStats(10, 600);
const pinch350After = pinchStats(10, 350);
console.log(
  `ẢO trễ grab chuẩn 30 fps: ${grabStdBefore.meanLatency.toFixed(0)}→${grabStdAfter.meanLatency.toFixed(0)} ms; ` +
    `máy nặng 10 fps: ${grabHeavyBefore.meanLatency.toFixed(0)}→${grabHeavyAfter.meanLatency.toFixed(0)} ms; ` +
    `chụm 350 ms @10 fps grab ${pinch350Before.grabRate}/200→${pinch350After.grabRate}/200`,
);
check('trễ grab máy nặng giảm ≥40 ms (nội suy mốc, không nới hold)',
  grabHeavyAfter.meanLatency <= grabHeavyBefore.meanLatency - 40);
check('chụm 350 ms @10 fps grab ≥180/200', pinch350After.grabRate >= 180, `${pinch350After.grabRate}/200`);
check('trễ grab chuẩn không tăng', grabStdAfter.meanLatency <= grabStdBefore.meanLatency);

// --- 8. P1-1 vòng 2: gap mất dấu / ân hạn 1 khung / tap biên ---
// D+B tái hiện: mất dấu ≥500 ms quay lại chụm sâu grab sau 100–133 ms,
// mở sớm tap oan 40/40 @10 fps. Sau sửa: hold quan sát đủ ≥220 ms,
// tap oan 0; ân hạn/tap biên onset quan sát được không đổi.
setAgility(true);
const PT: BenchPoint = { x: 0, z: 0, heightM: 0.175 };
function feedIntent(m: HandIntentMachine, ratio: number, t: number, hasHand = true): string[] {
  return m.update({
    hasHand,
    pose: ratio < 0.3 ? 'pinch' : 'other',
    pinchRatio: ratio,
    grabPinch: ratio < 0.3,
    point: PT,
    nowMs: t,
  }).emits.map((e) => e.type);
}
function gapGrabDelay(fps: number, gapMs: number): number {
  const dt = 1000 / fps;
  const m = new HandIntentMachine();
  feedIntent(m, 0.75, 1000);
  for (let t = 1000 + dt; t < 1000 + gapMs; t += dt) feedIntent(m, NaN, t, false);
  const tReturn = 1000 + gapMs;
  for (let t = tReturn; t <= tReturn + 800; t += dt) {
    if (feedIntent(m, 0.15, t).includes('grab')) return t - tReturn;
  }
  return -1;
}
for (const fps of [30, 15, 10]) {
  for (const gap of [500, 1000]) {
    const d = gapGrabDelay(fps, gap);
    check(`gap ${gap} ms @${fps} fps: grab sau ≥220 ms quan sát`, d >= 220, `ẢO trễ=${Math.round(d)} ms`);
  }
}
function gapOpenEarly(fps: number, obsMs: number): { tap: number; grab: number } {
  const dt = 1000 / fps;
  let tap = 0;
  let grab = 0;
  for (let rep = 0; rep < 40; rep += 1) {
    const phase = (rep / 40) * dt;
    const m = new HandIntentMachine();
    feedIntent(m, 0.75, 1000 + phase);
    for (let t = 1000 + phase + dt; t < 2000 + phase; t += dt) feedIntent(m, NaN, t, false);
    const tReturn = 2000 + phase;
    for (let t = tReturn; t <= tReturn + obsMs; t += dt) {
      const e = feedIntent(m, 0.15, t);
      if (e.includes('tap')) tap += 1;
      if (e.includes('grab')) grab += 1;
    }
    for (let t = tReturn + obsMs + dt; t <= tReturn + obsMs + 400; t += dt) {
      const e = feedIntent(m, 0.75, t);
      if (e.includes('tap')) tap += 1;
      if (e.includes('grab')) grab += 1;
    }
  }
  return { tap, grab };
}
for (const fps of [30, 10]) {
  for (const obs of [0, 50, 100, 150]) {
    const r = gapOpenEarly(fps, obs);
    check(`gap quay lại chụm, mở sau ${obs} ms @${fps} fps: tap/grab oan 0`, r.tap === 0 && r.grab === 0,
      `ẢO tap=${r.tap}/40 grab=${r.grab}/40`);
  }
}
function excursionTrial(fps: number, votRatio: number, votFrames: number): { delay: number; tap: boolean } {
  const dt = 1000 / fps;
  const m = new HandIntentMachine();
  let tap = false;
  feedIntent(m, 0.75, 1000);
  const t0 = 1000 + dt;
  let votLeft = votFrames;
  for (let t = t0; t <= t0 + 900; t += dt) {
    let ratio = 0.15;
    if (votLeft > 0 && t - t0 >= 100) { ratio = votRatio; votLeft -= 1; }
    const e = feedIntent(m, ratio, t);
    if (e.includes('tap')) tap = true;
    if (e.includes('grab')) return { delay: t - t0, tap };
  }
  return { delay: -1, tap };
}
for (const fps of [30, 10]) {
  const base = excursionTrial(fps, 0.15, 0);
  const vot1 = excursionTrial(fps, 0.35, 1);
  const vot2 = excursionTrial(fps, 0.35, 2);
  check(`ân hạn 1 khung vọt 0,35 @${fps} fps: grab không trễ thêm, không tap`,
    vot1.delay === base.delay && !vot1.tap, `ẢO trễ ${Math.round(base.delay)}→${Math.round(vot1.delay)} ms`);
  check(`vọt 0,35 ×2 khung @${fps} fps: đồng hồ giữ reset (trễ hơn)`,
    vot2.delay > base.delay + 90, `ẢO trễ=${Math.round(vot2.delay)} ms`);
}
function tapBoundary(holdMs: number): string {
  const dt = 1000 / 30;
  const m = new HandIntentMachine();
  feedIntent(m, 0.75, 1000);
  const t0 = 1000 + dt;
  for (let t = t0; t <= t0 + holdMs + 500; t += dt) {
    const e = feedIntent(m, t - t0 < holdMs ? 0.15 : 0.75, t);
    if (e.includes('grab')) return 'grab';
    if (e.includes('tap')) return 'tap';
  }
  return 'none';
}
check('tap biên onset quan sát: giữ 100 ms → tap', tapBoundary(100) === 'tap');
check('tap biên onset quan sát: giữ 200 ms → vùng chết, không tap/grab', tapBoundary(200) === 'none');
check('tap biên onset quan sát: giữ 250 ms → grab', tapBoundary(250) === 'grab');

// --- 9. P1-2 vòng 2: rollback lọc điểm + con trỏ trọn trong phiên ---
// Tạo lọc khi agility bật, tắt cờ giữa phiên: chuỗi đầu ra phải khớp
// TUYỆT ĐỐI lọc legacy mới tạo (không tải lại trang, không hỗn hợp);
// bật lại cũng khớp lọc agility mới.
function pointSequence(filters: ReturnType<typeof makeHandPointFilters>, start: BenchPoint): BenchPoint[] {
  let prev = start;
  const outs: BenchPoint[] = [];
  for (let i = 0; i < 40; i += 1) {
    const raw: BenchPoint = {
      x: 0.2 * Math.sin(i / 5),
      z: 0.1 * Math.cos(i / 4) + (i % 7 === 0 ? 0.05 : 0),
      heightM: 0.175 + 0.05 * Math.sin(i / 6),
    };
    const s = stepHandPoint(prev, raw, filters, 1000 / 30, 5000 + i * (1000 / 30));
    prev = s.clamped;
    outs.push(s.point);
  }
  return outs;
}
setAgility(true);
const liveFilters = makeHandPointFilters();
pointSequence(liveFilters, { x: 0, z: 0, heightM: 0.175 });
setAgility(false);
const afterOff = pointSequence(liveFilters, { x: 0, z: 0, heightM: 0.175 });
const freshLegacy = pointSequence(makeHandPointFilters(), { x: 0, z: 0, heightM: 0.175 });
check('rollback trong phiên: lọc điểm tắt cờ khớp tuyệt đối lọc legacy mới',
  JSON.stringify(afterOff) === JSON.stringify(freshLegacy));
setAgility(true);
const afterOn = pointSequence(liveFilters, { x: 0, z: 0, heightM: 0.175 });
const freshAgile = pointSequence(makeHandPointFilters(), { x: 0, z: 0, heightM: 0.175 });
check('bật lại trong phiên: lọc điểm khớp tuyệt đối lọc agility mới',
  JSON.stringify(afterOn) === JSON.stringify(freshAgile));

function cursorSequence(tracker: HandCursorDwellTracker): number[] {
  const outs: number[] = [];
  for (let i = 0; i < 40; i += 1) {
    const out = tracker.update({
      rawX: 300 + 200 * Math.sin(i / 5),
      rawY: 200 + 100 * Math.cos(i / 6),
      targetKey: null,
      targetCenter: null,
      pinching: false,
      nowMs: 5000 + i * (1000 / 30),
      viewportWidth: 1280,
      viewportHeight: 800,
    });
    outs.push(out.x, out.y);
  }
  return outs;
}
setAgility(true);
const liveCursor = new HandCursorDwellTracker();
cursorSequence(liveCursor);
setAgility(false);
const cursorAfterOff = cursorSequence(liveCursor);
const cursorFreshLegacy = cursorSequence(new HandCursorDwellTracker());
check('rollback trong phiên: lọc con trỏ tắt cờ khớp tuyệt đối lọc legacy mới',
  JSON.stringify(cursorAfterOff) === JSON.stringify(cursorFreshLegacy));
setAgility(true);
const cursorAfterOn = cursorSequence(liveCursor);
const cursorFreshAgile = cursorSequence(new HandCursorDwellTracker());
check('bật lại trong phiên: lọc con trỏ khớp tuyệt đối lọc agility mới',
  JSON.stringify(cursorAfterOn) === JSON.stringify(cursorFreshAgile));
setAgility(false);
check('rollback: cao/depth về luật cũ',
  Math.abs(heightFromImageY(0.32) - 0.3325) < 1e-9 && depthFromHandSize(103, 100, 0.01) === 0.01);
setAgility(true);

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
