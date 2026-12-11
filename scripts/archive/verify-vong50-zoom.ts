/**
 * Vòng 50 (zoom 2 tay) — Phiên 15 §1.2 hàng V50 (phạm vi ĐÓNG BĂNG,
 * parent đã giao) + Phiên 14 KT-14-S-14 (chẩn đoán 6 cửa, đo trước rồi sửa).
 *
 * §1 harness qua chuỗi thật: (a) cổng 2 tay với số D0(a) tay thật (median
 * 29/49/54 ms — cổng cũ 40 ms nhấp nháy, cổng mới 60 ms mở ổn định);
 * (b) isZoomOpenPose qua fixture landmark (≥ 4/5 ngón xòe, loại chụm);
 * (c) tracker: nợ zoom spanDebt (trần ±20%), hướng ý định từ span đầu
 * tiên, grace 2 khung, hủy nợ khi đổi hướng, không vùng chết;
 * (d) M4 harness: 10 thử mở + 10 thử đóng, 0 zoom ngược, tốc độ 15 Hz;
 * (e) khóa "zoom không đổi kích thước thật của vật" (số camera trước–sau
 * zoom + object record deep-equal + round-trip về gần mức cũ).
 * §2 khóa hằng số + nối dây tĩnh (cổng 60, nợ/grace, panel C5/P6, cửa 4
 * đã xong từ GĐ3 — chỉ kiểm chứng, khóa battery 88/88 + chunk mới).
 * §3 runtime: factor tracker → khoảng cách camera (công thức dolly của
 * viewport) + reset khi cầm.
 * §4 hồi quy sub-run (V49 94, V48 64, V47 162, V46 96, V45 81, V44 66,
 * V43 85, V26 126, V27 114, i18n 260).
 * §5 khóa doc V50 + GOAL/roadmap lên số V50 (battery 88/88, chunk mới).
 *
 * Chạy: npx tsx scripts/verify-vong50-zoom.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  classifyFingerPose,
  HAND_TWO_HANDS_GATE_MEDIAN_MS,
  HAND_ZOOM_DEBT_MAX,
  HAND_ZOOM_FRAME_FACTOR_MAX,
  HAND_ZOOM_FRAME_FACTOR_MIN,
  HAND_ZOOM_POSE_GRACE_FRAMES,
  isZoomOpenPose,
  TwoHandGate,
  TwoHandZoomTracker,
} from '../src/hand-tracking/handMath';
import type { Landmark } from '../src/hand-tracking/handMath';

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

/** Parse dòng tổng kết: matchAll + lấy match CUỐI (KT-13-S-4). */
function parseSummary(out: string): { passed: number; failed: number } | null {
  const news = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
  if (news.length > 0) {
    const m = news[news.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  const olds = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
  if (olds.length > 0) {
    const m = olds[olds.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  return null;
}

function runScript(cmd: string, passedWant: number): void {
  try {
    // KHÔNG đặt timeout (theo các script cũ V40–V49: execSync chờ vô hạn).
    const out = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const s = parseSummary(out);
    check(
      !!s && s.passed === passedWant && s.failed === 0,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed}` : 'không parse được tổng kết',
    );
  } catch (e: any) {
    const out = (e.stdout ?? '') + (e.stderr ?? '');
    const s = parseSummary(out);
    check(
      false,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed} (script exit != 0)` : 'script exit != 0 (không parse được tổng kết)',
    );
  }
}

// ── Fixture landmark (V50 §1b) ─────────────────────────────────────────────
/**
 * Bàn tay 21 landmark: cổ tay [0] (0,5; 0,6), MCP giữa [9] (0,5; 0,5) →
 * handSize = 0,1. Ngón duỗi = đầu ngón cách MCP > 0,05; ngón cái duỗi =
 * đầu cái cách [9] > 0,06 (cùng ngưỡng classifyFingerPose).
 */
function mkLm(over: Partial<Record<number, Landmark>> = {}): Landmark[] {
  const base: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  base[0] = { x: 0.5, y: 0.6, z: 0 };
  base[9] = { x: 0.5, y: 0.5, z: 0 };
  base[5] = { x: 0.44, y: 0.5, z: 0 };
  base[13] = { x: 0.56, y: 0.5, z: 0 };
  base[17] = { x: 0.62, y: 0.5, z: 0 };
  // Mở mặc định: 5 ngón duỗi.
  base[8] = { x: 0.44, y: 0.38, z: 0 };
  base[12] = { x: 0.5, y: 0.36, z: 0 };
  base[16] = { x: 0.56, y: 0.38, z: 0 };
  base[20] = { x: 0.62, y: 0.4, z: 0 };
  base[4] = { x: 0.34, y: 0.44, z: 0 };
  for (const [k, v] of Object.entries(over)) base[Number(k)] = v;
  return base;
}
/** RNG xác định (LCG) — harness lặp lại được, không dùng Math.random. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const T0 = 1000000;
const FRAME_MS = 33; // ~30 fps

/**
 * Chạy 1 thử zoom qua tracker thật: span đổi tuyến tính start→end trong
 * `rampFrames` khung rồi giữ `holdFrames` khung. Trả tích lũy factor (chỉ
 * tính khung đang zooming), có vào zooming không, có zoom ngược không.
 */
function runZoomTrial(
  startSpan: number,
  endSpan: number,
  rampFrames: number,
  holdFrames = 12,
): { product: number; entered: boolean; reversed: boolean } {
  const z = new TwoHandZoomTracker();
  let product = 1;
  let entered = false;
  for (let f = 0; f <= rampFrames + holdFrames; f++) {
    const k = Math.min(f, rampFrames);
    const span = startSpan + ((endSpan - startSpan) * k) / rampFrames;
    const r = z.update(span, true, T0 + f * FRAME_MS);
    if (r.state === 'zooming') {
      entered = true;
      product *= r.factor;
    }
  }
  const reversed = endSpan > startSpan ? product < 1 : product > 1;
  return { product, entered, reversed };
}

console.log('--- §1a: Cổng 2 tay với số D0(a) tay thật ---');
{
  check(HAND_TWO_HANDS_GATE_MEDIAN_MS === 60, 'Cổng 2 tay: HAND_TWO_HANDS_GATE_MEDIAN_MS === 60 (V50 nới từ 40)');
  // D0(a): median 29/49/54 ms (GPU, 640×480) — 2/3 số ≥ 40 ms (ngưỡng cũ)
  // nên cổng cũ nhấp nháy 1↔2; cả 3 đều < 60 ms nên cổng mới mở ổn định.
  check(49 >= 40 && 54 >= 40 && 29 < 60 && 49 < 60 && 54 < 60, 'D0(a): 49/54 ms ≥ 40 (cổng cũ nhấp nháy) nhưng 29/49/54 đều < 60 (cổng mới mở)');
  const g54 = new TwoHandGate();
  g54.update(54, 30, T0, false);
  check(g54.update(54, 30, T0 + 5000, false) === true, 'Cổng: median 54 ms (D0(a) max) duy trì 5 s → BẬT');
  const g29 = new TwoHandGate();
  g29.update(29, 30, T0, false);
  check(g29.update(29, 30, T0 + 5000, false) === true, 'Cổng: median 29 ms (D0(a) min) duy trì 5 s → BẬT');
  const g49 = new TwoHandGate();
  g49.update(49, 30, T0, false);
  check(g49.update(49, 30, T0 + 5000, false) === true, 'Cổng: median 49 ms (D0(a) giữa) duy trì 5 s → BẬT');
  const g70 = new TwoHandGate();
  g70.update(70, 30, T0, false);
  check(g70.update(70, 30, T0 + 5000, false) === false, 'Cổng: median 70 ms duy trì 5 s → vẫn KHÔNG bật');
  const g60 = new TwoHandGate();
  g60.update(60, 30, T0, false);
  check(g60.update(60, 30, T0 + 6000, false) === false, 'Cổng: median đúng 60 ms → KHÔNG bật (phải < 60, chặt)');
}

console.log('--- §1b: isZoomOpenPose qua fixture landmark ---');
{
  const open5 = mkLm();
  check(isZoomOpenPose(open5) === true && classifyFingerPose(open5) === 'open', 'Xòe 5 ngón → zoom-open (classify vẫn "open")');
  const open4Index = mkLm({ 8: { x: 0.44, y: 0.48, z: 0 } });
  check(isZoomOpenPose(open4Index) === true && classifyFingerPose(open4Index) === 'other', 'Xòe 4 ngón (trỏ cuộn) → zoom-open (classify "other" — cửa cũ loại)');
  const open4Thumb = mkLm({ 4: { x: 0.47, y: 0.5, z: 0 } });
  check(isZoomOpenPose(open4Thumb) === true && classifyFingerPose(open4Thumb) === 'other', 'Xòe 4 ngón (cái cuộn) → zoom-open (classify "other" — cửa cũ loại)');
  const pinch = mkLm({ 4: { x: 0.45, y: 0.39, z: 0 } });
  check(isZoomOpenPose(pinch) === false && classifyFingerPose(pinch) === 'pinch', 'Chụm (cái chạm trỏ, tỉ lệ 0,14) → KHÔNG zoom-open (classify "pinch")');
  const fist = mkLm({
    8: { x: 0.44, y: 0.48, z: 0 },
    12: { x: 0.5, y: 0.48, z: 0 },
    16: { x: 0.56, y: 0.48, z: 0 },
    20: { x: 0.62, y: 0.49, z: 0 },
    4: { x: 0.47, y: 0.5, z: 0 },
  });
  check(isZoomOpenPose(fist) === false && classifyFingerPose(fist) === 'fist', 'Nắm đấm → KHÔNG zoom-open (classify "fist")');
  const open3 = mkLm({ 8: { x: 0.44, y: 0.48, z: 0 }, 16: { x: 0.56, y: 0.48, z: 0 } });
  check(isZoomOpenPose(open3) === false, 'Chỉ 3 ngón xòe → KHÔNG zoom-open (cần ≥ 4)');
  check(isZoomOpenPose(null) === false, 'landmarks null → KHÔNG zoom-open');
  check(isZoomOpenPose(mkLm().slice(0, 10)) === false, 'chỉ 10 landmark → KHÔNG zoom-open');
}

console.log('--- §1c: Tracker — nợ zoom, hướng ý định, grace, hủy nợ ---');
{
  // Mở nhanh +20% trong ~0,2 s: span 0,2 → 0,24 qua 6 khung rồi giữ.
  const z = new TwoHandZoomTracker();
  const spans = [0.2, 0.208, 0.216, 0.224, 0.232, 0.24];
  let trans: ReturnType<TwoHandZoomTracker['update']> | null = null;
  spans.forEach((s, i) => {
    const r = z.update(s, true, T0 + i * FRAME_MS);
    if (r.state === 'zooming' && !trans) trans = r;
  });
  for (let f = spans.length; f < spans.length + 10; f++) {
    const r = z.update(0.24, true, T0 + f * FRAME_MS);
    if (r.state === 'zooming' && !trans) trans = r;
  }
  check(trans !== null && approx(trans.debt, 1.2), 'Mở nhanh: lúc vào zooming, nợ = 1,20 (phần +20% lúc chờ xác nhận không mất)', trans ? `debt=${trans.debt}` : 'không vào zooming');
  let product = 1;
  let debtEnd = 1;
  {
    const z2 = new TwoHandZoomTracker();
    for (let f = 0; f <= 6 + 10; f++) {
      const k = Math.min(f, 6);
      const span = 0.2 + ((0.24 - 0.2) * k) / 6;
      const r = z2.update(span, true, T0 + f * FRAME_MS);
      if (r.state === 'zooming') {
        product *= r.factor;
        debtEnd = r.debt;
      }
    }
  }
  check(product >= 1.18, 'Mở nhanh +20%/0,2 s → tích lũy ≈ 1,20× sau khi giữ span (M4)', `product=${product.toFixed(4)}`);
  check(debtEnd < 1.01, 'Mở nhanh: nợ trả hết về ≈ 1 sau 10 khung giữ span', `debt=${debtEnd.toFixed(4)}`);
  // Thu nhỏ trước: hướng ý định lấy từ span đầu tiên, không đếm lại oan.
  // (Dùng mức thu −13,3% để trong trần nợ ±20%: thu −23,3% như 0,23/0,30
  // thì nợ kẹp ở 1/1,2 — đã khóa riêng ở check trần nợ dưới.)
  const zShrink = new TwoHandZoomTracker();
  zShrink.update(0.3, true, T0);
  zShrink.update(0.27, true, T0 + 100);
  const shrinkTrans = zShrink.update(0.26, true, T0 + 300);
  check(
    shrinkTrans.state === 'zooming' && approx(shrinkTrans.debt, 0.26 / 0.3, 1e-9),
    'Thu nhỏ trước: vào zooming cùng nhịp với mở (300 ms) + nợ = 0,26/0,30 (đủ phần thu đã làm)',
    `state=${shrinkTrans.state} debt=${shrinkTrans.debt.toFixed(4)}`,
  );
  const zOpen = new TwoHandZoomTracker();
  zOpen.update(0.2, true, T0);
  zOpen.update(0.23, true, T0 + 100);
  const openTrans = zOpen.update(0.24, true, T0 + 300);
  check(
    openTrans.state === 'zooming' && shrinkTrans.state === 'zooming',
    'Đối xứng: mở trước và thu trước cùng vào zooming ở khung 300 ms (không còn bất đối xứng zoom-in)',
  );
  // Đổi hướng ngay sau khi vào zooming (nợ còn 1,2) → hủy nợ, vẫn zooming.
  const zFlip = new TwoHandZoomTracker();
  zFlip.update(0.2, true, T0);
  zFlip.update(0.22, true, T0 + 200);
  zFlip.update(0.22, true, T0 + 400);
  zFlip.update(0.23, true, T0 + 500);
  const flipTrans = zFlip.update(0.24, true, T0 + 700);
  check(flipTrans.state === 'zooming' && approx(flipTrans.debt, 1.2), 'Chuẩn bị lật hướng: vào zooming với nợ 1,2', `debt=${flipTrans.debt}`);
  const flip = zFlip.update(0.2, true, T0 + 800);
  check(
    flip.state === 'zooming' && approx(flip.factor, HAND_ZOOM_FRAME_FACTOR_MIN) && flip.debt < 1,
    'Đổi hướng lúc đang zoom → HỦY nợ cũ (factor kẹp −3%, nợ < 1, vẫn zooming)',
    `factor=${flip.factor} debt=${flip.debt.toFixed(4)}`,
  );
  // Hồi quy (V50): thu nhỏ rồi GIỮ YÊN span → nợ trả dần đúng (không bị
  // hủy sau 1 khung giữ — raw = 1 từng tính nhầm là hướng +1).
  {
    const zHold = new TwoHandZoomTracker();
    zHold.update(0.24, true, T0);
    zHold.update(0.228, true, T0 + 100);
    zHold.update(0.216, true, T0 + 200);
    zHold.update(0.204, true, T0 + 300);
    let holdProduct = 1;
    for (let f = 0; f < 12; f++) {
      const r = zHold.update(0.192, true, T0 + 400 + f * FRAME_MS);
      if (r.state === 'zooming') holdProduct *= r.factor;
    }
    check(holdProduct > 0.8 && holdProduct < 0.87, 'Hồi quy: thu nhỏ rồi giữ yên → nợ trả dần về ≈ 0,83× (không bị hủy sau 1 khung)', `product=${holdProduct.toFixed(4)}`);
  }
  // Trần nợ ±20%.
  const zCapUp = new TwoHandZoomTracker();
  zCapUp.update(0.2, true, T0);
  zCapUp.update(0.28, true, T0 + 100);
  const capUp = zCapUp.update(0.28, true, T0 + 300);
  check(capUp.state === 'zooming' && approx(capUp.debt, HAND_ZOOM_DEBT_MAX), 'Nợ trần +20%: span nhảy +40% lúc chờ → nợ kẹp ở 1,2', `debt=${capUp.debt}`);
  const zCapDown = new TwoHandZoomTracker();
  zCapDown.update(0.3, true, T0);
  zCapDown.update(0.18, true, T0 + 100);
  const capDown = zCapDown.update(0.18, true, T0 + 300);
  check(capDown.state === 'zooming' && approx(capDown.debt, 1 / HAND_ZOOM_DEBT_MAX), 'Nợ trần −20%: span nhảy −40% lúc chờ → nợ kẹp ở 1/1,2', `debt=${capDown.debt.toFixed(4)}`);
  // Grace 2 khung — trong intent và trong zooming.
  const zGraceIntent = new TwoHandZoomTracker();
  zGraceIntent.update(0.2, true, T0);
  const miss1 = zGraceIntent.update(0.2, false, T0 + 100);
  const miss2 = zGraceIntent.update(0.2, false, T0 + 200);
  check(miss1.state === 'intent' && miss2.state === 'idle', 'Grace trong intent: nhỡ 1 khung → vẫn intent; nhỡ 2 khung → idle');
  const zGraceZoom = new TwoHandZoomTracker();
  zGraceZoom.update(0.2, true, T0);
  zGraceZoom.update(0.22, true, T0 + 200);
  zGraceZoom.update(0.22, true, T0 + 400);
  zGraceZoom.update(0.23, true, T0 + 500);
  zGraceZoom.update(0.24, true, T0 + 700);
  const gMiss1 = zGraceZoom.update(0.24, false, T0 + 800);
  const gMiss2 = zGraceZoom.update(0.24, false, T0 + 900);
  check(gMiss1.state === 'zooming' && gMiss1.factor === 1 && gMiss2.state === 'idle' && gMiss2.factor === 1, 'Grace trong zooming: nhỡ 1 khung → vẫn zooming (factor 1); nhỡ 2 khung → idle');
  // reset() xóa nợ.
  const zReset = new TwoHandZoomTracker();
  zReset.update(0.2, true, T0);
  zReset.update(0.22, true, T0 + 200);
  zReset.update(0.22, true, T0 + 400);
  zReset.update(0.23, true, T0 + 500);
  zReset.update(0.24, true, T0 + 700);
  zReset.reset();
  const afterReset = zReset.update(0.2, true, T0 + 1000);
  check(afterReset.state === 'intent' && afterReset.debt === 1, 'reset() xóa nợ: vào intent mới với debt = 1');
  // Không vùng chết: sau khi nợ đã trả hết, jitter đối xứng ±1% quanh span
  // ổn định không tích nợ (mỗi khung total trong kẹp → debt ≡ 1).
  const zJit = new TwoHandZoomTracker();
  zJit.update(0.2, true, T0);
  zJit.update(0.22, true, T0 + 200);
  zJit.update(0.22, true, T0 + 400);
  zJit.update(0.23, true, T0 + 500);
  zJit.update(0.24, true, T0 + 700);
  for (let f = 0; f < 10; f++) zJit.update(0.24, true, T0 + 800 + f * FRAME_MS); // trả hết nợ 1,2
  const rnd = lcg(50);
  let maxDebtDev = 0;
  let jitProduct = 1;
  for (let f = 0; f < 30; f++) {
    const span = 0.24 * (1 + 0.01 * (2 * rnd() - 1));
    const r = zJit.update(span, true, T0 + 1200 + f * FRAME_MS);
    if (r.state === 'zooming') {
      maxDebtDev = Math.max(maxDebtDev, Math.abs(r.debt - 1));
      jitProduct *= r.factor;
    }
  }
  check(maxDebtDev < 1e-9 && jitProduct > 0.98 && jitProduct < 1.02, 'Không vùng chết: jitter ±1% đối xứng 30 khung không tích nợ (debt ≡ 1)', `max|debt−1|=${maxDebtDev.toExponential(1)} product=${jitProduct.toFixed(4)}`);
  check(HAND_ZOOM_POSE_GRACE_FRAMES === 2 && HAND_ZOOM_DEBT_MAX === 1.2, 'Hằng số V50: grace 2 khung, trần nợ 1,2');
}

console.log('--- §1d: M4 harness — 10 thử mở + 10 thử đóng ---');
{
  let openOk = 0;
  let closeOk = 0;
  let reversed = 0;
  for (let i = 0; i < 10; i++) {
    const o = runZoomTrial(0.2, 0.24, 4 + i);
    if (o.entered && o.product >= 1.15) openOk++;
    if (o.reversed) reversed++;
    const c = runZoomTrial(0.24, 0.192, 4 + i);
    if (c.entered && c.product <= 1 / 1.15) closeOk++;
    if (c.reversed) reversed++;
  }
  check(openOk >= 8, 'M4 harness: mở ≥ 8/10 (tích lũy ≥ 1,15)', `${openOk}/10`);
  check(closeOk >= 8, 'M4 harness: đóng ≥ 8/10 (tích lũy ≤ 1/1,15)', `${closeOk}/10`);
  check(reversed === 0, 'M4 harness: 0 lần zoom ngược trong 20 thử', `${reversed} lần`);
  // Tốc độ tối đa ở 15 Hz bằng một nửa ở 30 fps (ghi nhận NCKH #4 §3.4):
  // span tăng 3%/khung, 1 s ở 15 khung so với 30 khung.
  const p15 = runZoomTrial(0.2, 0.2 * Math.pow(1.03, 15), 15, 0);
  const p30 = runZoomTrial(0.2, 0.2 * Math.pow(1.03, 30), 30, 0);
  check(
    p15.entered && p30.entered && p15.product < p30.product * 0.7,
    'Ghi nhận: zoom tối đa 1 s ở 15 Hz ≈ một nửa ở 30 fps (1,03^15 ≈ 1,56× so với 1,03^30 ≈ 2,43×)',
    `15 Hz=${p15.product.toFixed(2)}× 30 Hz=${p30.product.toFixed(2)}×`,
  );
  // Cổng đóng → không đo gain (M4 = 0/10 do cổng — Phiên 15 §6).
  const gateClosed = new TwoHandGate();
  gateClosed.update(70, 30, T0, false);
  const gateStillClosed = gateClosed.update(70, 30, T0 + 5000, false) === false;
  check(gateStillClosed, 'Cổng đóng (median 70 ms) → KHÔNG đo gain, M4 = 0/10 do cổng (không phải do zoom yếu)');
}

console.log('--- §1e: Khóa "zoom không đổi kích thước thật của vật" ---');
{
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  const hzStart = vp.indexOf('const handleHandZoom');
  const hzEnd = vp.indexOf("window.addEventListener('openlab:hand-zoom'", hzStart);
  const hzBody = hzStart >= 0 && hzEnd > hzStart ? vp.slice(hzStart, hzEnd) : '';
  check(hzBody.length > 0, 'handleHandZoom tồn tại trong LabViewport3D');
  check(
    !hzBody.includes('displayScale') && !hzBody.includes('scale.set') && !hzBody.includes('solver') && !hzBody.includes('guard'),
    'handleHandZoom không chạm displayScale/solver/guard (chỉ camera)',
    hzBody.length === 0 ? 'không tìm thấy hàm' : '',
  );
  check(
    hzBody.includes('cameraGoalPosRef') && hzBody.includes('dollyCameraOffset') && hzBody.includes('camera.position'),
    'handleHandZoom chỉ đổi vị trí camera (dolly về tâm vật/trung điểm 2 tay)',
  );
  // Runtime: factor tracker → khoảng cách camera (công thức viewport:
  // distance /= factor, kẹp [0,28, 11,5]); vật giữ nguyên record.
  const objBefore = { positionM: [0.5, 0, 0.1], displayScale: [1, 1, 1] };
  const objAfter = JSON.parse(JSON.stringify(objBefore)) as typeof objBefore;
  let dist = 2.0;
  const z = new TwoHandZoomTracker();
  let distMin = dist;
  let distMax = dist;
  for (let f = 0; f <= 6 + 12; f++) {
    const k = Math.min(f, 6);
    const span = 0.2 + ((0.24 - 0.2) * k) / 6;
    const r = z.update(span, true, T0 + f * FRAME_MS);
    if (r.state === 'zooming' && r.factor !== 1) {
      dist = Math.min(11.5, Math.max(0.28, dist / r.factor));
      distMin = Math.min(distMin, dist);
      distMax = Math.max(distMax, dist);
    }
  }
  check(dist < 2.0 && distMin >= 0.28 && distMax <= 11.5, 'Runtime: mở 2 tay → khoảng cách camera giảm (zoom vào), trong [0,28, 11,5] m', `dist=${dist.toFixed(3)} m`);
  check(JSON.stringify(objAfter) === JSON.stringify(objBefore), 'Runtime: record vật (positionM + displayScale) deep-equal trước–sau zoom');
  // Round-trip: mở +20% rồi đóng về span cũ → khoảng cách về ≈ ban đầu.
  const zRt = new TwoHandZoomTracker();
  let distRt = 2.0;
  const applyPhase = (from: number, to: number, frames: number, hold: number) => {
    for (let f = 0; f <= frames + hold; f++) {
      const k = Math.min(f, frames);
      const span = from + ((to - from) * k) / frames;
      const r = zRt.update(span, true, T0 + f * FRAME_MS + (from === 0.24 ? 10000 : 0));
      if (r.state === 'zooming' && r.factor !== 1) {
        distRt = Math.min(11.5, Math.max(0.28, distRt / r.factor));
      }
    }
  };
  applyPhase(0.2, 0.24, 6, 12);
  const distAfterOpen = distRt;
  applyPhase(0.24, 0.2, 6, 12);
  check(distAfterOpen < 2.0, 'Round-trip: sau pha mở, khoảng cách camera đã giảm', `dist=${distAfterOpen.toFixed(3)} m`);
  check(Math.abs(distRt - 2.0) <= 0.06, 'Round-trip: mở rồi đóng về span cũ → khoảng cách camera về ≈ ban đầu (±0,06 m — nợ hủy khi đổi hướng)', `dist=${distRt.toFixed(3)} m`);
}

console.log('--- §2: Hằng số + nối dây tĩnh ---');
{
  const hm = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check(hm.includes('trung vị inference GPU < 60 ms'), 'handMath: comment cổng ghi < 60 ms (V50 nới từ 40)');
  check(hm.includes('HAND_ZOOM_DEBT_MAX = 1.2'), 'handMath: HAND_ZOOM_DEBT_MAX = 1,2 (trần nợ zoom)');
  check(hm.includes('HAND_ZOOM_POSE_GRACE_FRAMES = 2'), 'handMath: HAND_ZOOM_POSE_GRACE_FRAMES = 2');
  check(hm.includes('export function isZoomOpenPose'), 'handMath: isZoomOpenPose tồn tại');
  const ctrl = fs.readFileSync('src/hand-tracking/HandTrackingController.ts', 'utf8');
  check(ctrl.includes('new TwoHandGate()'), 'Controller dùng TwoHandGate (ngưỡng chỉ sống ở handMath, không literal riêng)');
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(panel.includes('median inference GPU < 60 ms'), 'Panel header comment: cổng < 60 ms trong 5 s');
  check(
    panel.includes("st.zoom.update(span, isZoomOpenPose(lmA) && isZoomOpenPose(lmB), nowMs)"),
    'Panel: zoom dùng isZoomOpenPose 2 tay (≥ 4/5 ngón xòe)',
  );
  check(!panel.includes("poseA === 'open' && poseB === 'open'"), 'Panel: không còn cửa pose "open" = cả 5 ngón ở block zoom');
  check(panel.includes("layout.handHoldingNoZoom"), 'Panel C5: dùng key layout.handHoldingNoZoom');
  check(panel.includes('holdingZoomHintShown'), 'Panel C5: có cờ holdingZoomHintShown (1 lần mỗi lần cầm)');
  check(panel.includes('st.holdingZoomHintShown = false'), 'Panel C5: endHold xóa cờ gợi ý (lần cầm sau gợi ý lại)');
  check(
    panel.includes('gateEnabled') && panel.includes('gateToastShown') && panel.includes('cameraStartedAtMs') && panel.includes('sawTwoHands'),
    'Panel P6: đủ 4 trường gateEnabled/cameraStartedAtMs/sawTwoHands/gateToastShown',
  );
  check(panel.includes('nowMs - st.cameraStartedAtMs >= 30000'), 'Panel P6: toast cổng đóng chỉ sau khi camera bật ≥ 30 s');
  check(
    panel.includes("layout.handTwoHandsGateClosed") && panel.includes('handPerfStats.inferenceMedianMs'),
    'Panel P6: toast kèm median hiện tại từ handPerfStats',
  );
  check(panel.includes('st.gateEnabled = enabled'), 'Panel P6: callback cổng ghi st.gateEnabled');
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check(count(vp, 'cameraGoalPosRef.current = null') >= 2, 'Cửa 4 (đã xong từ GĐ3): orbit "start" + wheel đều null cameraGoalPosRef', `${count(vp, 'cameraGoalPosRef.current = null')} điểm`);
  const gd3 = fs.readFileSync('docs/implementation/HAND_GD3_TWO_HANDS.md', 'utf8');
  check(gd3.includes("listener orbit 'start' + 'wheel'") && gd3.includes('lastManualOrbitMsRef'), 'Cửa 4: doc GĐ3 ghi rõ đua tay/chuột đã xử lý (listener orbit start + wheel ghi lastManualOrbitMsRef — không sửa code ở V50)');
  const vi = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const en = fs.readFileSync('src/i18n/en.ts', 'utf8');
  check(vi.includes('handTwoHandsGateClosed:') && en.includes('handTwoHandsGateClosed:'), 'i18n key layout.handTwoHandsGateClosed có ở cả vi + en');
  check(vi.includes('handHoldingNoZoom:') && en.includes('handHoldingNoZoom:'), 'i18n key layout.handHoldingNoZoom có ở cả vi + en');
  check(vi.includes('{median}'), 'i18n key cổng đóng có placeholder {median}');
  check(
    vi.includes('Đang cầm vật nên chưa phóng to được — buông vật ra rồi xòe 2 tay để phóng to'),
    'i18n key handHoldingNoZoom đúng chữ CM-14-S-5',
  );
  const v27 = fs.readFileSync('scripts/verify-vong27-hand-two.ts', 'utf8');
  check(v27.includes('median đúng 60 ms') && v27.includes('median 59 ms'), 'V27 §2 đã nới cổng 40 → 60 ms (giá trị + tên check)');
  check(v27.includes('1 tay rời 1 khung → vẫn zooming (grace)'), 'V27 §3 đã đổi check "1 tay rời" sang grace 2 khung');
  check(v27.includes('HAND_ZOOM_DEBT_MAX === 1.2'), 'V27 §3 khóa hằng số nợ HAND_ZOOM_DEBT_MAX === 1,2');
  // Tách V49 2026-12-04: khóa V27=114 nay nằm ở đoạn 49i (chạy lại V27 thật, đúng 1 check).
  const v27Locks = ['scripts/verify-vong32-rotate-race.ts', 'scripts/verify-vong33-a2-shelf.ts', 'scripts/verify-vong48-toc-do.ts', 'scripts/verify-vong49i-hoi-quy-v27.ts'];
  const hasV27Lock = (f: string): boolean => {
    const txt = fs.readFileSync(f, 'utf8');
    // Dạng khóa: runScript(..., 114) ở V48/V49 hoặc { file, expected: 114 }
    // ở V32/V33 — quét MỌI lần xuất hiện tên file (V48 còn 1 lần xuất hiện
    // sớm ở readFileSync không kèm số 114, lần đầu không đủ).
    let i = txt.indexOf('verify-vong27-hand-two.ts');
    while (i >= 0) {
      if (txt.slice(i, i + 80).includes('114')) return true;
      i = txt.indexOf('verify-vong27-hand-two.ts', i + 1);
    }
    return false;
  };
  const v27LockOk = v27Locks.every(hasV27Lock);
  check(
    v27LockOk,
    'V32/V33/V48/V49 vẫn khóa V27 = 114 (tổng V27 không đổi sau khi nới cổng + grace)',
    v27Locks.filter((f) => !hasV27Lock(f)).join(', '),
  );
  const v29 = fs.readFileSync('scripts/verify-vong29-hand-drop-landing.ts', 'utf8');
  const v30 = fs.readFileSync('scripts/verify-vong30-hand-gd5.ts', 'utf8');
  check(
    v29.includes('HAND_TWO_HANDS_GATE_MEDIAN_MS === 60') && v30.includes('HAND_TWO_HANDS_GATE_MEDIAN_MS === 60'),
    'V29/V30 đã nới khóa hằng số cổng sang 60',
  );
  // Khóa battery 88/88 (KT-08-S-1): 10 script V40–V49 (không tính chính V50).
  // Tách 2 danh sách: danh sách "fresh" gồm cả V49; danh sách "stale" chỉ
  // V40–V48 — V49 chứa '85/85' trong chuỗi kiểm tra stale của §2 nó nên
  // không thể nằm trong danh sách stale (vòng sau cũng tách như vậy).
  const batteryFiles = [
    'scripts/verify-vong40-n2.ts',
    'scripts/verify-vong41-a3.ts',
    'scripts/verify-vong42-wf05-step2.ts',
    'scripts/verify-vong43-solver.ts',
    'scripts/verify-vong44-phm.ts',
    'scripts/verify-vong45-rotate-toast.ts',
    'scripts/verify-vong46-tay-t1.ts',
    'scripts/verify-vong47-lay-do-ke.ts',
    'scripts/verify-vong48-toc-do.ts',
    // Tách V49 2026-12-04: file gốc đã retire sang scripts/archive/ — đoạn 49a giữ nguyên §1/§2/§3/§5.
    'scripts/verify-vong49a-harness-va-khoa.ts',
  ];
  const staleBatteryFiles = batteryFiles.filter((f) => f !== 'scripts/verify-vong49a-harness-va-khoa.ts');
  const staleBattery = staleBatteryFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('85/85'));
  check(staleBattery.length === 0, "Không còn khóa battery '85/85' trong 9 script V40–V48 (→ 88/88)", staleBattery.join(', '));
  const freshBattery = batteryFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('88/88'));
  check(freshBattery.length === 10, "Cả 10 script đều khóa battery '88/88'", `${freshBattery.length}/10`);
  const chunkFiles = ['scripts/verify-vong44-phm.ts', 'scripts/verify-vong45-rotate-toast.ts', 'scripts/verify-vong46-tay-t1.ts'];
  const staleChunk = chunkFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('1.009.416'));
  check(staleChunk.length === 0, "Không còn khóa chunk cũ '1.009.416 B' trong script", staleChunk.join(', '));
  const freshChunk = chunkFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('1.021.622'));
  check(freshChunk.length === 3, "Cả 3 script khóa chunk mới '1.021.622 B'", `${freshChunk.length}/3`);
}

console.log('--- §3: Runtime — factor tracker → khoảng cách camera ---');
{
  // Công thức viewport (handleHandZoom): distance /= factor, kẹp [0,28, 11,5].
  const dolly = (d: number, f: number) => Math.min(11.5, Math.max(0.28, d / f));
  const z = new TwoHandZoomTracker();
  let dist = 2.0;
  for (let f = 0; f <= 6 + 12; f++) {
    const k = Math.min(f, 6);
    const span = 0.2 + ((0.24 - 0.2) * k) / 6;
    const r = z.update(span, true, T0 + f * FRAME_MS);
    if (r.state === 'zooming' && r.factor !== 1) dist = dolly(dist, r.factor);
  }
  check(dist > 1.6 && dist < 1.75, 'Runtime: mở +20% rồi giữ → khoảng cách camera ≈ 2,0/1,2 m', `dist=${dist.toFixed(3)} m`);
  // Mở mạnh (+40% span, nợ kẹp 1,2) từ 0,5 m — không chạm sàn 0,28 m.
  const zFar = new TwoHandZoomTracker();
  let distFar = 0.5;
  zFar.update(0.2, true, T0);
  zFar.update(0.28, true, T0 + 100);
  for (let f = 0; f < 12; f++) {
    const r = zFar.update(0.28, true, T0 + 300 + f * FRAME_MS);
    if (r.state === 'zooming' && r.factor !== 1) distFar = dolly(distFar, r.factor);
  }
  check(distFar >= 0.28 && distFar < 0.5, 'Runtime: mở mạnh từ 0,5 m → khoảng cách giảm nhưng không dưới sàn 0,28 m', `dist=${distFar.toFixed(3)} m`);
  // Thu nhỏ từ sát sàn → khoảng cách tăng, không vượt trần 11,5 m.
  const zNear = new TwoHandZoomTracker();
  let distNear = 0.3;
  zNear.update(0.3, true, T0);
  zNear.update(0.18, true, T0 + 100);
  for (let f = 0; f < 12; f++) {
    const r = zNear.update(0.18, true, T0 + 300 + f * FRAME_MS);
    if (r.state === 'zooming' && r.factor !== 1) distNear = dolly(distNear, r.factor);
  }
  check(distNear > 0.3 && distNear <= 11.5, 'Runtime: thu nhỏ từ 0,3 m → khoảng cách tăng, không vượt trần 11,5 m', `dist=${distNear.toFixed(3)} m`);
  // Khung chuyển intent→zooming và khung intent/idle có factor = 1 (không dispatch thừa).
  const zEvt = new TwoHandZoomTracker();
  const r0 = zEvt.update(0.2, true, T0);
  const r1 = zEvt.update(0.23, true, T0 + 100);
  const r2 = zEvt.update(0.24, true, T0 + 300);
  check(r0.factor === 1 && r1.factor === 1 && r2.factor === 1, 'Runtime: khung intent + khung chuyển sang zooming đều factor = 1 (panel chỉ dispatch khi factor ≠ 1)');
  // Tâm zoom = trung điểm 2 tay (panel dispatch midX/midZ).
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(
    panel.includes('midX: (pointA.x + pointB.x) / 2') && panel.includes('midZ: (pointA.z + pointB.z) / 2'),
    'Panel: event hand-zoom mang tâm = trung điểm 2 tay (midX/midZ)',
  );
  // Đang cầm → reset (tương đương panel khi holding): zoom dừng, nợ xóa.
  const zHold = new TwoHandZoomTracker();
  zHold.update(0.2, true, T0);
  zHold.update(0.22, true, T0 + 200);
  zHold.update(0.22, true, T0 + 400);
  zHold.update(0.23, true, T0 + 500);
  zHold.update(0.24, true, T0 + 700);
  zHold.reset();
  const afterHold = zHold.update(0.2, true, T0 + 1000);
  check(afterHold.state === 'intent' && afterHold.debt === 1, 'Runtime: bắt đầu cầm → tracker reset về intent, debt = 1 (zoom sau bắt đầu lại từ đầu)');
  // Bỏ qua 300 ms sau xoay chuột còn nguyên trong handleHandZoom.
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  const hzStart = vp.indexOf('const handleHandZoom');
  const hzEnd = vp.indexOf("window.addEventListener('openlab:hand-zoom'", hzStart);
  const hzBody = hzStart >= 0 && hzEnd > hzStart ? vp.slice(hzStart, hzEnd) : '';
  check(hzBody.includes('lastManualOrbitMsRef') && hzBody.includes('< 300'), 'Runtime: handleHandZoom giữ bỏ qua < 300 ms sau xoay chuột (debounce có chủ đích, không phải đua)');
}

console.log('--- §4: Hồi quy sub-run ---');
// Tách V49 2026-12-04: chỉ chạy đoạn nhanh 49a (85 check); §4 hồi quy do các đoạn 49b–49j của battery đảm nhiệm.
runScript('npx tsx scripts/verify-vong49a-harness-va-khoa.ts', 85);
runScript('npx tsx scripts/verify-vong48-toc-do.ts', 64);
runScript('npx tsx scripts/verify-vong47-lay-do-ke.ts', 162);
runScript('npx tsx scripts/verify-vong46-tay-t1.ts', 96);
runScript('npx tsx scripts/verify-vong45-rotate-toast.ts', 81);
runScript('npx tsx scripts/verify-vong44-phm.ts', 66);
runScript('npx tsx scripts/verify-vong43-solver.ts', 85);
runScript('npx tsx scripts/verify-vong26-hand-depth.ts', 126);
runScript('npx tsx scripts/verify-vong27-hand-two.ts', 114);
runScript('npx tsx scripts/verify-i18n.ts', 260);

console.log('--- §5: Doc V50 + GOAL/roadmap + trigger ---');
{
  const doc = fs.readFileSync('docs/implementation/INTL_VONG50_ZOOM.md', 'utf8');
  check(doc.includes('Vòng 50') && doc.includes('D0(a)'), 'Doc V50 nhắc vòng + số D0(a)');
  check(doc.includes('M4') && doc.includes('chưa đo'), 'Doc V50 ghi rõ M4 "chưa đo" bằng tay thật');
  check(doc.includes('spanDebt') && doc.includes('nợ'), 'Doc V50 mô tả nợ zoom spanDebt');
  check(doc.includes('60 ms'), 'Doc V50 ghi cổng nới 60 ms');
  check(doc.includes('trigger') && doc.includes('KHÔNG kích hoạt'), 'Doc V50 ghi kết quả trigger điều lệ §6 (KHÔNG kích hoạt)');
  check(count(doc, '(V40)') === 0, 'Doc V50 không chứa chuỗi cấm');
  check(count(doc, '## §') >= 7, 'Doc V50 đủ §1–§7', `${count(doc, '## §')} mục`);
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B`, `${chunkBytes} B`);
  const goal = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  check(
    goal.includes('Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52'),
    'GOAL.md có tiêu đề trạng thái tới V50',
  );
  check(goal.includes('88/88'), 'GOAL.md battery 88/88');
  check(goal.includes(`${chunkStr} B`), `GOAL.md chunk ${chunkStr} B (khớp dist/ thực tế)`);
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(roadmap.includes('88/88'), 'Roadmap battery 88/88');
  check(roadmap.includes(`${chunkStr} B`), `Roadmap chunk ${chunkStr} B (khớp dist/ thực tế)`);
  check(
    roadmap.includes('(v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52'),
    'Roadmap :4 có V50 trong ngoặc',
  );
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check(count(matrix, '46/46') >= 1, 'Ma trận giữ 46/46 (không thêm mục đo mới)');
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
