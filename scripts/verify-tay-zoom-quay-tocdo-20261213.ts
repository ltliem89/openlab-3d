/**
 * Làn 1 (13/12/2026) — Zoom 2 tay + quay trái/phải 2 tay (Iron Man) +
 * tốc độ tay ảo: ĐO hiện trạng bằng harness mô phỏng tay thật rồi kiểm
 * chứng sau sửa (số trước/sau ghi trong báo cáo làn 1; script in số đo
 * hiện tại + PASS/FAIL theo ngưỡng mục tiêu sau sửa).
 *
 * Mô phỏng tay thật (skill real_input_confirmation_gate):
 * - 30 fps (dt 33,3 ms), jitter landmark: span σ ≈ 0,0042 chuẩn hoá
 *   (2 lòng bàn tay σ 0,003/tay), P σ ≈ 0,021 (cỡ tay σ ~1,5%/tay),
 *   điểm tay σx/σh ≈ 7 mm, σz ≈ 9,5 mm (từ σ ln s = 0,015 × K 0,63).
 * - Pose mở nhấp nháy mất 1 khung (p = 0,02), rớt frame (p = 0,03,
 *   dt nhân đôi), giá trị sát ngưỡng (span +5/+8/+12%, P 0,08–0,16),
 *   lệch P bẩm sinh khi chưa hiệu chuẩn hồ sơ tay (+0,05/+0,08),
 *   che/mất dấu 1 tay ngắn, 1 tay đang nắm vật (holding), đổi hướng
 *   giữa chừng, xung đột span + độ sâu cùng đổi (qua arbiter đúng thứ
 *   tự dispatch của HandCameraPanel).
 * - Nhiều seed (20) lấy trung vị — không kết luận từ 1 vệt nhiễu.
 *
 * KHÔNG tuyên bố xong trên tay thật: harness xanh = chờ user thử tay
 * thật (điểm thử ghi cuối script + báo cáo).
 *
 * Chạy: npx tsx scripts/verify-tay-zoom-quay-tocdo-20261213.ts
 */
import {
  makeHandPointFilters,
  stepHandPoint,
  TwoHandGestureArbiter,
  TwoHandViewportRotateTracker,
  TwoHandZoomTracker,
} from '../src/hand-tracking/handMath';
import type { BenchPoint } from '../src/hand-tracking/handMath';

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

// --- RNG có seed + Gauss (Box–Muller) -------------------------------------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rng: () => number): number {
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[Math.floor(s.length / 2)] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}
const DT = 1000 / 30;
const SPAN_JITTER = 0.0042;
const P_JITTER = 0.021;

// --- Mô phỏng đúng thứ tự panel: zoom dispatch trước arbiter, viewport
// delta dispatch sau arbiter (lockout ép delta 0), holding reset cả 2.
interface FrameIn {
  span: number;
  p: number;
  bothOpen: boolean;
  holding: boolean;
  depthSpanFactor?: number;
  handMissing?: boolean;
  trusted?: boolean;
}
class PanelSim {
  zoom = new TwoHandZoomTracker();
  viewport = new TwoHandViewportRotateTracker();
  arbiter = new TwoHandGestureArbiter();
  zooming = false;
  viewportRotating = false;
  zoomAnchorSpan = 0;
  zoomAnchorFactor = 1;
  zoomPrevState: 'idle' | 'intent' | 'zooming' = 'idle';
  lastMs = 0;
  zoomProduct = 1;
  yawDeg = 0;
  absYawDeg = 0;
  firstZoomMs = -1;
  firstYawMs = -1;
  factors: Array<{ t: number; f: number }> = [];
  yaws: Array<{ t: number; d: number }> = [];

  frame(inp: FrameIn, nowMs: number) {
    const wasZooming = this.zooming;
    let zu: ReturnType<TwoHandZoomTracker['update']> | null = null;
    const depthSpanFactor = inp.depthSpanFactor ?? 1;
    if (inp.holding) {
      this.zoom.reset();
      this.zooming = false;
      this.zoomAnchorSpan = 0;
      this.zoomPrevState = 'idle';
    } else {
      zu = this.zoom.update(inp.span, inp.bothOpen, nowMs, depthSpanFactor);
      this.zooming = zu.state === 'zooming';
      if (this.zoomPrevState === 'idle' && zu.state === 'intent' && this.zoomAnchorSpan === 0) {
        this.zoomAnchorSpan = inp.span;
        this.zoomAnchorFactor = depthSpanFactor;
      }
      this.zoomPrevState = zu.state;
      if (zu.state === 'zooming' && zu.factor !== 1 && this.arbiter.current !== 'viewport') {
        this.zoomProduct *= zu.factor;
        this.factors.push({ t: nowMs, f: zu.factor });
        if (this.firstZoomMs < 0) this.firstZoomMs = nowMs;
      }
    }
    if (inp.holding) {
      this.viewport.reset();
      this.viewportRotating = false;
      this.lastMs = nowMs;
      return;
    }
    const wasViewportRotating = this.viewportRotating;
    const allowed = this.arbiter.current === null || this.arbiter.current === 'viewport';
    const dtMs = this.lastMs > 0 ? nowMs - this.lastMs : 33;
    let vu = this.viewport.update({
      p: inp.p,
      bothOpen: inp.bothOpen,
      trusted: inp.trusted ?? true,
      handMissing: inp.handMissing ?? false,
      bothMissing: false,
      allowed,
      nowMs,
      dtMs,
    });
    this.viewportRotating = vu.state === 'rotating';
    const anchorCompensated =
      this.zoomAnchorSpan > 0 && this.zoomAnchorFactor > 0
        ? this.zoomAnchorSpan / this.zoomAnchorFactor
        : 0;
    const zoomSignal =
      this.arbiter.current !== null && anchorCompensated > 0 && inp.span > 0
        ? Math.abs(inp.span / depthSpanFactor / anchorCompensated - 1)
        : Math.abs((zu?.spanRatio ?? 1) - 1);
    const arb = this.arbiter.update({
      zoomState: this.zoom.current,
      viewportState: vu.state,
      zoomJustConfirmed: !wasZooming && this.zooming,
      viewportJustConfirmed: !wasViewportRotating && vu.state === 'rotating',
      zoomSignal,
      viewportSignal: vu.signalAbs,
      handsPresent: !(inp.handMissing ?? false),
      depthPriorityMinSignal: 0.12, // hồ sơ tay valid (trường hợp tốt)
      nowMs,
    });
    if (arb.lock === null) this.zoomAnchorSpan = 0;
    if (arb.viewportLockedOut) {
      this.viewport.reset();
      vu = { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs: vu.signalAbs };
      this.viewportRotating = false;
    }
    if (arb.zoomLockedOut) {
      this.zoom.reset();
      this.zooming = false;
    }
    if (vu.state === 'rotating' && vu.deltaYawDeg !== 0) {
      this.yawDeg += vu.deltaYawDeg;
      this.absYawDeg += Math.abs(vu.deltaYawDeg);
      this.yaws.push({ t: nowMs, d: vu.deltaYawDeg });
      if (this.firstYawMs < 0) this.firstYawMs = nowMs;
    }
    this.lastMs = nowMs;
  }
}

/** Chạy 1 kịch bản theo hàm span(t)/p(t); tay mở yên 300 ms đầu để neo intent. */
function runScenario(
  seed: number,
  durMs: number,
  spanAt: (t: number) => number,
  pAt: (t: number) => number,
  opts: {
    holdingAt?: (t: number) => boolean;
    bothOpenAt?: (t: number) => boolean;
    depthFactorAt?: (t: number) => number;
    handMissingAt?: (t: number) => boolean;
    jitter?: boolean;
    flicker?: boolean;
  } = {},
): PanelSim {
  const rng = mulberry32(seed);
  const sim = new PanelSim();
  let t = 0;
  while (t <= durMs) {
    const jitter = opts.jitter ?? true;
    const span = spanAt(t) + (jitter ? gauss(rng) * SPAN_JITTER : 0);
    const p = pAt(t) + (jitter ? gauss(rng) * P_JITTER : 0);
    let bothOpen = opts.bothOpenAt ? opts.bothOpenAt(t) : true;
    if ((opts.flicker ?? true) && bothOpen && rng() < 0.02) bothOpen = false; // pose nhấp nháy 1 khung
    sim.frame(
      {
        span,
        p,
        bothOpen,
        holding: opts.holdingAt ? opts.holdingAt(t) : false,
        depthSpanFactor: opts.depthFactorAt ? opts.depthFactorAt(t) : 1,
        handMissing: opts.handMissingAt ? opts.handMissingAt(t) : false,
      },
      t,
    );
    t += DT * ((opts.flicker ?? true) && rng() < 0.03 ? 2 : 1); // rớt frame
  }
  return sim;
}
const ramp = (from: number, to: number, t0: number, t1: number) => (t: number) =>
  t <= t0 ? from : t >= t1 ? to : from + ((to - from) * (t - t0)) / (t1 - t0);
const SEEDS = Array.from({ length: 20 }, (_, i) => 1000 + i * 37);

console.log('=== A. ZOOM 2 TAY (span neo 0,30; mở yên 300 ms rồi dang) ===');
for (const pct of [30, 50]) {
  const target = 0.3 * (1 + pct / 100);
  const firsts: number[] = [];
  const totals: number[] = [];
  const holdJitter: number[] = [];
  for (const seed of SEEDS) {
    const sim = runScenario(seed, 1800, ramp(0.3, target, 300, 800), () => 0);
    firsts.push(sim.firstZoomMs - 300);
    totals.push(sim.zoomProduct);
    const hold = sim.factors.filter((x) => x.t > 1300).map((x) => x.f - 1);
    if (hold.length > 3) {
      const m = hold.reduce((a, b) => a + b, 0) / hold.length;
      holdJitter.push(Math.sqrt(hold.reduce((a, b) => a + (b - m) ** 2, 0) / hold.length));
    }
  }
  console.log(
    `  span +${pct}%/0,5s: trễ vào zoom trung vị ${median(firsts).toFixed(0)} ms, ` +
      `tổng zoom ${(median(totals) * 100 - 100).toFixed(1)}% (mục tiêu ~${pct}%), ` +
      `jitter factor lúc giữ yên σ ${(median(holdJitter) * 100).toFixed(2)}%/khung`,
  );
  check(median(firsts) <= 300, `zoom +${pct}%: vào zoom ≤ 300 ms từ lúc dang`, `${median(firsts).toFixed(0)} ms`);
  check(
    median(totals) >= 1 + (pct / 100) * 0.88,
    `zoom +${pct}%: đạt ≥ 88% quãng span (không mất nợ)`,
    `${(median(totals) * 100 - 100).toFixed(1)}%`,
  );
  check(median(holdJitter) <= 0.012, `zoom +${pct}%: jitter factor giữ yên σ ≤ 1,2%/khung`, `${(median(holdJitter) * 100).toFixed(2)}%`);
}
// Thu nhỏ −30%
{
  const firsts: number[] = [];
  const totals: number[] = [];
  for (const seed of SEEDS) {
    const sim = runScenario(seed, 1800, ramp(0.42, 0.42 * 0.7, 300, 800), () => 0);
    firsts.push(sim.firstZoomMs - 300);
    totals.push(sim.zoomProduct);
  }
  console.log(
    `  span −30%/0,5s: trễ ${median(firsts).toFixed(0)} ms, tổng zoom ${(median(totals) * 100 - 100).toFixed(1)}% (mục tiêu ~−30%)`,
  );
  check(median(firsts) <= 300, 'thu nhỏ −30%: vào zoom ≤ 300 ms', `${median(firsts).toFixed(0)} ms`);
  check(median(totals) <= 0.74, 'thu nhỏ −30%: đạt ≤ 0,74× (≥ 87% quãng)', median(totals).toFixed(3));
}
// Vùng chết: dang chậm +5/+8/+12% trong 0,8 s
for (const pct of [5, 8, 12]) {
  const totals: number[] = [];
  for (const seed of SEEDS) {
    const sim = runScenario(seed, 2000, ramp(0.3, 0.3 * (1 + pct / 100), 300, 1100), () => 0);
    totals.push(sim.zoomProduct);
  }
  console.log(`  dang chậm +${pct}%/0,8s: tổng zoom ${(median(totals) * 100 - 100).toFixed(1)}%`);
  if (pct === 5) check(median(totals) <= 1.03, 'vùng chết: +5% chậm gần như không zoom (≤ +3%)', `${(median(totals) * 100 - 100).toFixed(1)}%`);
  if (pct === 12) check(median(totals) >= 1.07, 'dang +12% chậm vẫn zoom được ≥ +7%', `${(median(totals) * 100 - 100).toFixed(1)}%`);
}
// Tay yên 3 s: zoom rác?
{
  const totals: number[] = [];
  let zoomed = 0;
  for (const seed of SEEDS) {
    const sim = runScenario(seed, 3000, () => 0.3, () => 0);
    totals.push(Math.abs(sim.zoomProduct - 1));
    if (sim.firstZoomMs >= 0) zoomed++;
  }
  console.log(`  2 tay mở yên 3 s: ${zoomed}/20 vệt vào zoom, |trôi| trung vị ${(median(totals) * 100).toFixed(2)}%`);
  check(zoomed === 0, 'tay yên: không vào zoom rác');
}
// Đổi hướng giữa chừng: +40% rồi về chỗ cũ
{
  const nets: number[] = [];
  const revDelay: number[] = [];
  for (const seed of SEEDS) {
    const spanAt = (t: number) =>
      t < 800 ? ramp(0.3, 0.42, 300, 800)(t) : t < 1100 ? 0.42 : ramp(0.42, 0.3, 1100, 1600)(t);
    const sim = runScenario(seed, 2400, spanAt, () => 0);
    nets.push(sim.zoomProduct);
    const firstShrink = sim.factors.find((x) => x.t > 1100 && x.f < 0.999);
    revDelay.push(firstShrink ? firstShrink.t - 1100 : 9999);
  }
  console.log(
    `  +40% rồi thu về cũ: zoom ròng ${(median(nets) * 100 - 100).toFixed(1)}% (mục tiêu ~0%), trễ đảo chiều ${median(revDelay).toFixed(0)} ms`,
  );
  check(Math.abs(median(nets) - 1) <= 0.08, 'đổi hướng: zoom ròng về ~0% (±8%)', `${(median(nets) * 100 - 100).toFixed(1)}%`);
  check(median(revDelay) <= 250, 'đổi hướng: factor thu nhỏ xuất hiện ≤ 250 ms', `${median(revDelay).toFixed(0)} ms`);
}
// Đang nắm vật: không zoom, không kẹt cổng; buông ra không nhảy
{
  const simHold = runScenario(7, 1800, ramp(0.3, 0.45, 300, 800), () => 0.25, {
    holdingAt: () => true,
  });
  console.log(
    `  đang cầm vật + dang span +50% + P 0,25: zoom ×${simHold.zoomProduct.toFixed(3)}, yaw ${simHold.yawDeg.toFixed(1)}°`,
  );
  check(simHold.zoomProduct === 1 && simHold.yawDeg === 0, 'đang cầm: zoom/quay đều bị chặn tuyệt đối');
  // Zoom đang chạy → cầm vật giữa chừng → dừng ngay; buông vật tay còn mở yên → không nhảy
  const sim = runScenario(11, 2600, ramp(0.3, 0.42, 300, 800), () => 0, {
    holdingAt: (t) => t >= 1000 && t < 1800,
  });
  const duringHold = sim.factors.filter((x) => x.t >= 1000 && x.t < 1800).length;
  const afterRelease = sim.factors.filter((x) => x.t >= 1800 && Math.abs(x.f - 1) > 0.01).length;
  console.log(
    `  zoom→cầm vật lúc 1,0 s→buông 1,8 s (span yên): factor trong lúc cầm ${duringHold}, factor nhảy >1% sau buông ${afterRelease}, tổng ×${sim.zoomProduct.toFixed(3)}`,
  );
  check(duringHold === 0, 'cầm vật giữa zoom: dừng dispatch ngay, không kẹt');
  check(afterRelease === 0, 'buông vật: không nhảy zoom (neo lại span mới)');
  // 1 tay chụm (không mở) dang span: không zoom
  const simPinch = runScenario(13, 1800, ramp(0.3, 0.45, 300, 800), () => 0, {
    bothOpenAt: () => false,
  });
  check(simPinch.zoomProduct === 1, '1 tay không mở (chụm): không zoom');
}
// Đẩy cả 2 tay tới (phối cảnh span phình) — bù depthSpanFactor phải chặn zoom nhầm
{
  const sim = runScenario(17, 1800, ramp(0.3, 0.3 * Math.exp(0.18), 300, 800), () => 0, {
    depthFactorAt: (t) => Math.exp(ramp(0, 0.18, 300, 800)(t)),
  });
  console.log(`  đẩy 2 tay tới d=+0,18 (span thô +19,7%): zoom ×${sim.zoomProduct.toFixed(3)}`);
  check(Math.abs(sim.zoomProduct - 1) <= 0.03, 'đẩy 2 tay tới thuần: không zoom nhầm (bù phối cảnh)');
}

console.log('=== B. QUAY TRÁI/PHẢI 2 TAY (P = d_phải − d_trái; P>0 quẹo phải) ===');
for (const pLevel of [0.08, 0.1, 0.12, 0.16, 0.25, 0.4]) {
  const entered: number[] = [];
  const firsts: number[] = [];
  const speeds: number[] = [];
  for (const seed of SEEDS) {
    const sim = runScenario(seed, 2300, () => 0.3, ramp(0, pLevel, 300, 300));
    entered.push(sim.firstYawMs >= 0 ? 1 : 0);
    if (sim.firstYawMs >= 0) firsts.push(sim.firstYawMs - 300);
    // Cửa sổ 1,0–1,5 s: lọc đã ổn định, chưa chạm biên ±120°/phiên ở P lớn.
    const late = sim.yaws.filter((y) => y.t > 1000 && y.t <= 1500).reduce((a, y) => a + Math.abs(y.d), 0);
    speeds.push(late / 0.5);
  }
  console.log(
    `  P=${pLevel.toFixed(2)} bước nhảy: vào quay ${(entered.reduce((a, b) => a + b, 0) / SEEDS.length) * 100}% vệt, ` +
      `trễ ${firsts.length ? median(firsts).toFixed(0) : '—'} ms, tốc độ ổn định ${median(speeds).toFixed(0)}°/s`,
  );
  if (pLevel === 0.08) check(entered.reduce((a, b) => a + b, 0) <= 2, 'P=0,08 (lệch sâu rất nhỏ): gần như không vào quay', `${entered.reduce((a, b) => a + b, 0)}/20`);
  if (pLevel === 0.16) {
    check(entered.reduce((a, b) => a + b, 0) >= 19, 'P=0,16 (±5 cm): vào quay ≥ 19/20 vệt');
    check(median(firsts) <= 350, 'P=0,16: trễ vào quay ≤ 350 ms', `${median(firsts).toFixed(0)} ms`);
    check(median(speeds) >= 85, 'P=0,16: tốc độ ≥ 85°/s (ngưỡng B 24/12, bão hòa mềm)', `${median(speeds).toFixed(0)}°/s`);
  }
  if (pLevel === 0.25) {
    check(median(firsts) <= 300, 'P=0,25: trễ vào quay ≤ 300 ms', `${median(firsts).toFixed(0)} ms`);
    check(median(speeds) >= 85 && median(speeds) <= 125, 'P=0,25: tốc độ 85–125°/s (bão hòa mềm vòng 2, không chạm biên sớm)', `${median(speeds).toFixed(0)}°/s`);
  }
  if (pLevel === 0.4) check(median(speeds) <= 205, 'P=0,40: tốc độ kẹp ≤ 205°/s (trần gói chức năng 200)', `${median(speeds).toFixed(0)}°/s`);
}
// Đẩy/kéo thật: P dâng 0→0,25 trong 0,4 s
{
  const firsts: number[] = [];
  const totals: number[] = [];
  for (const seed of SEEDS) {
    const sim = runScenario(seed, 1800, () => 0.3, ramp(0, 0.25, 300, 700));
    firsts.push(sim.firstYawMs - 300);
    totals.push(Math.abs(sim.yawDeg));
  }
  console.log(
    `  P dâng 0→0,25/0,4 s: trễ delta đầu ${median(firsts).toFixed(0)} ms, tổng quay tới 1,8 s ${median(totals).toFixed(0)}°`,
  );
  check(median(firsts) <= 550, 'đẩy/kéo thật: delta đầu ≤ 550 ms từ lúc bắt đầu đẩy', `${median(firsts).toFixed(0)} ms`);
}
// Hướng: P>0 delta âm (quẹo phải), P<0 delta dương (quẹo trái)
{
  const simR = runScenario(21, 1800, () => 0.3, ramp(0, 0.25, 300, 300), { jitter: false, flicker: false });
  const simL = runScenario(21, 1800, () => 0.3, ramp(0, -0.25, 300, 300), { jitter: false, flicker: false });
  console.log(`  P=+0,25 yaw ${simR.yawDeg.toFixed(1)}° (âm = phải), P=−0,25 yaw ${simL.yawDeg.toFixed(1)}° (dương = trái)`);
  check(simR.yawDeg < -20 && simL.yawDeg > 20, 'hướng quay đúng: phải tới+trái lui → quẹo phải và ngược lại');
}
// Tay yên / lệch bẩm sinh: quay rác
for (const bias of [0, 0.05, 0.08]) {
  const junk: number[] = [];
  let entered = 0;
  for (const seed of SEEDS) {
    const sim = runScenario(seed, 5000, () => 0.3, () => bias);
    junk.push(sim.absYawDeg / 5);
    if (sim.firstYawMs >= 0) entered++;
  }
  console.log(
    `  tay yên 5 s, lệch P bẩm sinh ${bias.toFixed(2)}: ${entered}/20 vệt vào quay, quay rác ${median(junk).toFixed(2)}°/s`,
  );
  check(entered === 0 && median(junk) === 0, `tay yên lệch ${bias.toFixed(2)}: không quay rác`);
}
// Dừng: P về 0 sau khi quay — trễ dừng + góc thừa
{
  const extra: number[] = [];
  const stopDelay: number[] = [];
  for (const seed of SEEDS) {
    const pAt = (t: number) => (t < 1300 ? ramp(0, 0.25, 300, 300)(t) : 0);
    const sim = runScenario(seed, 2300, () => 0.3, pAt);
    extra.push(sim.yaws.filter((y) => y.t >= 1300).reduce((a, y) => a + Math.abs(y.d), 0));
    const last = sim.yaws.filter((y) => y.t >= 1300).pop();
    stopDelay.push(last ? last.t - 1300 : 0);
  }
  console.log(
    `  P 0,25→0 đột ngột: góc thừa sau khi về trung tính ${median(extra).toFixed(1)}°, delta cuối sau ${median(stopDelay).toFixed(0)} ms`,
  );
  check(median(extra) <= 6, 'dừng quay: góc thừa ≤ 6°', `${median(extra).toFixed(1)}°`);
  check(median(stopDelay) <= 450, 'dừng quay: hết delta ≤ 450 ms', `${median(stopDelay).toFixed(0)} ms`);
}
// Đổi dấu giữa lúc quay: dừng, không quay ngược ngay
{
  const sim = runScenario(23, 2600, () => 0.3, (t) => (t < 1300 ? ramp(0, 0.25, 300, 300)(t) : -0.25), {
    jitter: false,
    flicker: false,
  });
  // Vào lại chiều ngược sau khi dừng + xác nhận lại là ratchet đúng thiết
  // kế; điều cấm là quay ngược NGAY trong 400 ms đầu sau đổi dấu.
  const opposite = sim.yaws.filter((y) => y.t >= 1300 && y.t < 1700 && y.d > 0).reduce((a, y) => a + y.d, 0);
  console.log(`  đổi dấu P +0,25→−0,25 lúc đang quay: delta ngược chiều trong 400 ms đầu ${opposite.toFixed(1)}°`);
  check(opposite <= 1, 'đổi dấu: dừng trước, không quay ngược đột ngột (≤ 1°/400 ms đầu)');
  // Lật dấu → về trung tính 300 ms → đẩy chiều kia: vào lại được (ratchet)
  const sim2 = runScenario(
    23,
    3400,
    () => 0.3,
    (t) => (t < 1300 ? ramp(0, 0.25, 300, 300)(t) : t < 1600 ? -0.25 : t < 1900 ? 0 : -0.25),
    { jitter: false, flicker: false },
  );
  const reentered = sim2.yaws.filter((y) => y.t >= 1900 && y.d > 0).reduce((a, y) => a + y.d, 0);
  console.log(`  lật dấu → trung tính → đẩy chiều kia: delta chiều mới ${reentered.toFixed(1)}°`);
  check(reentered >= 10, 'sau trung tính: quay chiều ngược vào lại bình thường (≥ 10°)');
}
// Mất dấu 1 tay 200 ms giữa lúc quay (che một phần): grace, không nhảy góc
{
  const sim = runScenario(29, 2600, () => 0.3, ramp(0, 0.25, 300, 300), {
    handMissingAt: (t) => t >= 1300 && t < 1500,
    bothOpenAt: (t) => !(t >= 1300 && t < 1500),
  });
  const during = sim.yaws.filter((y) => y.t >= 1300 && y.t < 1500).length;
  const resumed = sim.yaws.filter((y) => y.t >= 1500).length;
  console.log(`  mất 1 tay 200 ms lúc quay: delta trong lúc mất ${during}, delta sau khi tay về ${resumed}`);
  check(during === 0 && resumed > 0, 'mất dấu ngắn: đứng yên giữ góc rồi quay tiếp (grace)');
}
// Xung đột zoom ↔ quay
{
  const cases: Array<{ name: string; spanPct: number; p: number; expect: 'zoom' | 'viewport' | 'either' }> = [
    { name: 'dang +40% + P 0,25 (hỗn hợp mạnh cả hai)', spanPct: 40, p: 0.25, expect: 'either' },
    { name: 'dang +15% + P 0,30 (đẩy/kéo là chính)', spanPct: 15, p: 0.3, expect: 'viewport' },
    { name: 'dang +50% + P 0,13 (dang là chính)', spanPct: 50, p: 0.13, expect: 'zoom' },
  ];
  for (const c of cases) {
    const zooms: number[] = [];
    const yaws: number[] = [];
    for (const seed of SEEDS) {
      const d = c.p / 2;
      const sim = runScenario(
        seed,
        2000,
        ramp(0.3, 0.3 * (1 + c.spanPct / 100), 300, 800),
        ramp(0, c.p, 300, 700),
        { depthFactorAt: (t) => (Math.exp(ramp(0, d, 300, 700)(t)) + Math.exp(-ramp(0, d, 300, 700)(t))) / 2 },
      );
      zooms.push(sim.zoomProduct);
      yaws.push(Math.abs(sim.yawDeg));
    }
    console.log(
      `  xung đột ${c.name}: zoom ×${median(zooms).toFixed(3)}, |yaw| ${median(yaws).toFixed(0)}°`,
    );
    if (c.expect === 'viewport')
      check(median(yaws) >= 15 && median(zooms) <= 1.1, `xung đột ${c.name}: quay thắng, zoom không chạy đáng kể`);
    if (c.expect === 'zoom')
      check(median(zooms) >= 1.3 && median(yaws) <= 5, `xung đột ${c.name}: zoom thắng, quay không rác`);
    if (c.expect === 'either')
      check(
        (median(zooms) >= 1.25) !== (median(yaws) >= 15) || (median(zooms) >= 1.25 && median(yaws) >= 15) === false,
        `xung đột ${c.name}: chỉ 1 cử chỉ chạy chính (không chạy cả hai)`,
        `zoom ×${median(zooms).toFixed(3)} yaw ${median(yaws).toFixed(0)}°`,
      );
  }
}

console.log('=== C. TỐC ĐỘ TAY ẢO (stepHandPoint + bộ lọc panel thật) ===');
function handStep(axis: 'x' | 'z' | 'h', sizeM: number, seed = 5) {
  const filters = makeHandPointFilters();
  const rng = mulberry32(seed);
  let prevClamped: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
  let point: BenchPoint = { ...prevClamped };
  const jit = { x: 0.0072, z: 0.0095, h: 0.007 };
  let t50 = -1;
  let t90 = -1;
  let maxOut = 0;
  for (let t = 0; t <= 1500; t += DT) {
    const target = t < 300 ? 0 : sizeM;
    const raw: BenchPoint = {
      x: (axis === 'x' ? target : 0) + gauss(rng) * jit.x,
      z: (axis === 'z' ? target : 0) + gauss(rng) * jit.z,
      heightM: 0.1 + (axis === 'h' ? target : 0) + gauss(rng) * jit.h,
    };
    const stepped = stepHandPoint(prevClamped, raw, filters, DT, t);
    prevClamped = stepped.clamped;
    point = stepped.point;
    const out = axis === 'x' ? point.x : axis === 'z' ? point.z : point.heightM - 0.1;
    maxOut = Math.max(maxOut, out);
    if (t >= 300 && t50 < 0 && out >= sizeM * 0.5) t50 = t - 300;
    if (t >= 300 && t90 < 0 && out >= sizeM * 0.9) t90 = t - 300;
  }
  return { t50, t90, overshoot: maxOut - sizeM };
}
for (const [axis, size] of [
  ['x', 0.05],
  ['x', 0.15],
  ['x', 0.3],
  ['h', 0.15],
  ['z', 0.2],
] as Array<['x' | 'z' | 'h', number]>) {
  const r50: number[] = [];
  const r90: number[] = [];
  const over: number[] = [];
  for (const seed of SEEDS) {
    const r = handStep(axis, size, seed);
    r50.push(r.t50);
    r90.push(r.t90);
    over.push(r.overshoot);
  }
  console.log(
    `  bước nhảy ${axis.toUpperCase()} ${size.toFixed(2)} m: đạt 50% sau ${median(r50).toFixed(0)} ms, 90% sau ${median(r90).toFixed(0)} ms, vọt lố ${(median(over) * 1000).toFixed(1)} mm`,
  );
  if (axis === 'x' && size === 0.15) {
    check(median(r50) <= 110, 'tay ảo X 0,15 m: 50% ≤ 110 ms', `${median(r50).toFixed(0)} ms`);
    check(median(r90) <= 200, 'tay ảo X 0,15 m: 90% ≤ 200 ms', `${median(r90).toFixed(0)} ms`);
  }
  if (axis === 'x' && size === 0.3) check(median(r90) <= 300, 'tay ảo X 0,30 m: 90% ≤ 300 ms (kẹp 1,5 m/s = 200 ms sàn)', `${median(r90).toFixed(0)} ms`);
  if (axis === 'z') check(median(r90) <= 320, 'tay ảo Z 0,20 m: 90% ≤ 320 ms', `${median(r90).toFixed(0)} ms`);
  check(median(over) <= 0.02, `tay ảo ${axis.toUpperCase()} ${size} m: vọt lố ≤ 20 mm`, `${(median(over) * 1000).toFixed(1)} mm`);
}
// Vẫy nhanh: sin 0,25 m @ 1 Hz (vận tốc đỉnh 1,57 m/s) + quẹt thẳng 2 m/s
{
  const filters = makeHandPointFilters();
  let prevClamped: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
  let ampOut = 0;
  const peakRawT = 2250; // đỉnh sin chu kỳ 2,0–3,0 s tại 2,25 s
  let peakOutT = 0;
  for (let t = 0; t <= 4000; t += DT) {
    const rawX = 0.25 * Math.sin(2 * Math.PI * 1 * (t / 1000));
    const stepped = stepHandPoint(prevClamped, { x: rawX, z: 0, heightM: 0.1 }, filters, DT, t);
    prevClamped = stepped.clamped;
    if (t > 2100 && t < 2700 && stepped.point.x > ampOut) {
      ampOut = stepped.point.x;
      peakOutT = t;
    }
  }
  console.log(
    `  vẫy sin X 0,25 m @1 Hz: biên độ tay ảo ${ampOut.toFixed(3)} m (${((ampOut / 0.25) * 100).toFixed(0)}%), trễ pha đỉnh ~${(peakOutT - peakRawT).toFixed(0)} ms`,
  );
  check(ampOut >= 0.2, 'vẫy nhanh 1 Hz: biên độ giữ ≥ 80%', `${((ampOut / 0.25) * 100).toFixed(0)}%`);
  check(peakOutT - peakRawT <= 110, 'vẫy nhanh 1 Hz: trễ pha ≤ 110 ms', `${(peakOutT - peakRawT).toFixed(0)} ms`);
}
{
  // Quẹt thẳng 2,0 m/s trong 0,3 s (0,6 m) rồi dừng: tụt lại bao nhiêu
  const filters = makeHandPointFilters();
  let prevClamped: BenchPoint = { x: -0.3, z: 0, heightM: 0.1 };
  let maxLag = 0;
  let settle90 = -1;
  for (let t = 0; t <= 1500; t += DT) {
    const rawX = t < 300 ? -0.3 : Math.min(0.3, -0.3 + 2.0 * ((t - 300) / 1000));
    const stepped = stepHandPoint(prevClamped, { x: rawX, z: 0, heightM: 0.1 }, filters, DT, t);
    prevClamped = stepped.clamped;
    if (t >= 300 && t <= 600) maxLag = Math.max(maxLag, rawX - stepped.point.x);
    if (t > 600 && settle90 < 0 && stepped.point.x >= 0.3 - 0.06) settle90 = t - 600;
  }
  console.log(
    `  quẹt X 2,0 m/s × 0,3 s: tụt tối đa ${(maxLag * 100).toFixed(1)} cm, sau dừng đạt 90% quãng còn lại sau ${settle90.toFixed(0)} ms`,
  );
  check(maxLag <= 0.16, 'quẹt nhanh: tụt ≤ 16 cm (kẹp 1,5 m/s là sàn vật lý)', `${(maxLag * 100).toFixed(1)} cm`);
}
// Tay yên: jitter đầu ra (mượt khi dừng)
{
  const filters = makeHandPointFilters();
  const rng = mulberry32(99);
  let prevClamped: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
  const xs: number[] = [];
  const zs: number[] = [];
  const hs: number[] = [];
  for (let t = 0; t <= 5000; t += DT) {
    const raw: BenchPoint = {
      x: gauss(rng) * 0.0072,
      z: gauss(rng) * 0.0095,
      heightM: 0.1 + gauss(rng) * 0.007,
    };
    const stepped = stepHandPoint(prevClamped, raw, filters, DT, t);
    prevClamped = stepped.clamped;
    if (t > 1000) {
      xs.push(stepped.point.x);
      zs.push(stepped.point.z);
      hs.push(stepped.point.heightM);
    }
  }
  const sd = (a: number[]) => {
    const m = a.reduce((x, y) => x + y, 0) / a.length;
    return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) * 1000;
  };
  console.log(
    `  tay yên: jitter tay ảo σ X ${sd(xs).toFixed(1)} mm, Z ${sd(zs).toFixed(1)} mm, cao ${sd(hs).toFixed(1)} mm (thô 7,2/9,5/7,0 mm)`,
  );
  check(sd(xs) <= 3.5, 'tay yên: jitter X σ ≤ 3,5 mm', `${sd(xs).toFixed(1)} mm`);
  check(sd(zs) <= 3.5, 'tay yên: jitter Z σ ≤ 3,5 mm', `${sd(zs).toFixed(1)} mm`);
}

console.log(`\nTổng: ${passed} PASS, ${failed} FAIL`);
console.log(
  'Chờ tay thật: (1) dang 2 tay phóng/thu — vào nhanh, đúng quãng, giữ yên không trôi; ' +
    '(2) phải tới+trái lui quẹo phải và ngược lại — vào dễ, dừng là đứng; ' +
    '(3) vẫy tay nhanh ngang/sâu — tay ảo bám sát, dừng không rung.',
);
process.exit(failed > 0 ? 1 : 0);
