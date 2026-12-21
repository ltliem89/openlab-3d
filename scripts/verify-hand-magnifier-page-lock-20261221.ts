/**
 * Verify + đo NGƯỜI DÙNG ẢO Iron Man Ngày 6 (21/12/2026, làn A):
 * kính lúp 2 chụm + arbitration giãn-vs-xoay, lật trang vùng bảng,
 * khóa tay chính chống tay bạn, cổng ánh sáng chỉ cảnh báo.
 * Số gắn nhãn ẢO — không thay cổng tay thật oan ≤1/20, đúng ý ≥16/20.
 * Chạy: npx tsx scripts/verify-hand-magnifier-page-lock-20261221.ts
 */
import {
  arbitrateTwoPinch,
  magnifierConfirmApplied,
  magnifierRequestFactor,
  magnifierReturnTarget,
  primaryLockSlotDecision,
  shouldRunMagnifier,
  assessLight,
  HAND_LIGHT_GATE_ENABLED,
  HAND_MAGNIFIER_ENABLED,
  HAND_PAGE_FLIP_ENABLED,
  HAND_PRIMARY_LOCK_ENABLED,
  LightGateTracker,
  lightWarningI18nKey,
  PageFlipSession,
  PrimaryHandLock,
  TwoPinchMagnifierSession,
  type BenchPointMm,
  type HandCandidate,
} from '../src/hand-tracking/handMagnifierPageLock';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) { pass += 1; console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
}

// RNG hạt giống cố định (mulberry32) + nhiễu Gaussian Box-Muller.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r: () => number, sigma: number) {
  const u = Math.max(1e-9, r());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()) * sigma;
}

const FPS = 30;
const DT = 1000 / FPS;

/** Một lượt 2 chụm ảo: D(t) và góc nối(t) theo ý định + jitter 2 mm. */
function twoPinchTrial(
  r: () => number,
  kind: 'magnifier' | 'twist' | 'ambiguous' | 'still',
) {
  const d0 = 140 + r() * 80; // mm
  const targetRatio = kind === 'magnifier' ? 1.35 + r() * 0.85 : 1 + (r() - 0.5) * 0.08;
  const targetAngleDeg =
    kind === 'twist' ? (25 + r() * 25) * (r() < 0.5 ? -1 : 1)
    : kind === 'ambiguous' ? 15
    : (r() - 0.5) * 6;
  const ratioAmb = Math.exp((15 * Math.PI) / 180); // giãn = xoay (rad)
  const s = new TwoPinchMagnifierSession();
  const a0: BenchPointMm = { x: -d0 / 2, y: 0 };
  const b0: BenchPointMm = { x: d0 / 2, y: 0 };
  s.begin(a0, b0);
  let everMagnifier = false;
  let everRotate = false;
  let suppressFrames = 0;
  let frames = 0;
  let maxScale = 1;
  for (let i = 0; i < FPS; i += 1) {
    const t = Math.min(1, i / (FPS * 0.6)); // ramp 0,6 s rồi giữ
    const ratio = kind === 'ambiguous'
      ? 1 + (ratioAmb - 1) * t
      : 1 + (targetRatio - 1) * t;
    const ang = ((targetAngleDeg * t) * Math.PI) / 180;
    const d = (d0 * ratio) / 2;
    const a: BenchPointMm = {
      x: -d * Math.cos(ang) + gauss(r, 2),
      y: -d * Math.sin(ang) + gauss(r, 2),
    };
    const b: BenchPointMm = {
      x: d * Math.cos(ang) + gauss(r, 2),
      y: d * Math.sin(ang) + gauss(r, 2),
    };
    const f = s.update(i * DT, a, b, true);
    const arb = arbitrateTwoPinch(f);
    if (arb.magnifierActive) everMagnifier = true;
    if (f.intent === 'rotate') everRotate = true;
    if (arb.suppressTwist) suppressFrames += 1;
    maxScale = Math.max(maxScale, f.scale);
    frames += 1;
  }
  return { everMagnifier, everRotate, suppressRatio: suppressFrames / frames, maxScale };
}

function rate(n: number, fn: (r: () => number) => boolean, seed: number) {
  const r = rng(seed);
  let ok = 0;
  for (let i = 0; i < n; i += 1) if (fn(r)) ok += 1;
  return ok / n;
}

const N = 200;
const magHit = rate(N, (r) => twoPinchTrial(r, 'magnifier').everMagnifier, 6101);
const twistAsMag = rate(N, (r) => twoPinchTrial(r, 'twist').everMagnifier, 6102);
const twistRotate = rate(N, (r) => twoPinchTrial(r, 'twist').everRotate, 6103);
const ambAsMag = rate(N, (r) => twoPinchTrial(r, 'ambiguous').everMagnifier, 6104);
const stillAsMag = rate(N, (r) => twoPinchTrial(r, 'still').everMagnifier, 6105);
console.log(
  `ẢO kính lúp: đúng ý ${(magHit * 100).toFixed(1)}% · twist→kính lúp oan ${(twistAsMag * 100).toFixed(1)}% · twist nhận xoay ${(twistRotate * 100).toFixed(1)}% · hòa→kính lúp ${(ambAsMag * 100).toFixed(1)}% · đứng yên→kính lúp ${(stillAsMag * 100).toFixed(1)}% (n=${N}/loại)`,
);
check('ẢO kính lúp đúng ý ≥80%', magHit >= 0.8);
check('ẢO twist không thành kính lúp (oan ≤5%)', twistAsMag <= 0.05);
check('ẢO twist vẫn nhận xoay ≥80% (không đâm twist)', twistRotate >= 0.8);
check('ẢO hòa giãn-xoay không đoán kính lúp (≤5%)', ambAsMag <= 0.05);
check('ẢO 2 chụm đứng yên không kính lúp oan (≤5%)', stillAsMag <= 0.05);

// Lật trang: kéo ngang/dọc/ngắn + ngoài vùng bảng (panel không arm).
function pageTrial(r: () => number, dxMm: number, dyMm: number) {
  const s = new PageFlipSession();
  s.begin({ x: 0, y: 0 });
  let ev = 'none';
  for (let i = 1; i <= 15; i += 1) {
    ev = s.update({
      x: (dxMm * i) / 15 + gauss(r, 2),
      y: (dyMm * i) / 15 + gauss(r, 2),
    });
    if (ev === 'next' || ev === 'prev') break;
  }
  return ev;
}
const flipNext = rate(N, (r) => pageTrial(r, -(80 + r() * 40), (r() - 0.5) * 20) === 'next', 6201);
const flipPrev = rate(N, (r) => pageTrial(r, 80 + r() * 40, (r() - 0.5) * 20) === 'prev', 6202);
const vertFlip = rate(N, (r) => ['next', 'prev'].includes(pageTrial(r, (r() - 0.5) * 20, 80 + r() * 40)), 6203);
const shortFlip = rate(N, (r) => ['next', 'prev'].includes(pageTrial(r, -(20 + r() * 25), (r() - 0.5) * 16)), 6204);
console.log(
  `ẢO lật trang: trái→sau ${(flipNext * 100).toFixed(1)}% · phải→trước ${(flipPrev * 100).toFixed(1)}% · kéo dọc lật oan ${(vertFlip * 100).toFixed(1)}% · kéo ngắn lật oan ${(shortFlip * 100).toFixed(1)}%`,
);
check('ẢO lật trang đúng chiều ≥80%', flipNext >= 0.8 && flipPrev >= 0.8);
check('ẢO kéo dọc/kéo ngắn không lật oan (≤5%)', vertFlip <= 0.05 && shortFlip <= 0.05);

// Khóa tay chính: hồ sơ Right cỡ 180px.
function cand(id: string, side: 'Left' | 'Right', size: number, x: number): HandCandidate {
  return { trackId: id, handedness: side, palmSize: size, centerMm: { x, y: 500 }, confidence: 0.75 };
}
function lockTrial(r: () => number, kind: 'stranger' | 'return' | 'depth' | 'ambiguous') {
  const lock = new PrimaryHandLock();
  lock.recalibrate({ handedness: 'Right', palmSizeRef: 180 });
  // Tay chính xuất hiện, khóa.
  lock.select(0, [cand('Right:0', 'Right', 180 + gauss(r, 4), 500)]);
  if (kind === 'stranger') {
    // Tay chính rời khung > ân hạn, tay bạn cùng phía cỡ +30% lọt vào.
    const sel = lock.select(2000, [cand('Right:0', 'Right', 234 + gauss(r, 5), 300)]);
    return sel.trackId === null;
  }
  if (kind === 'return') {
    const sel = lock.select(2000, [cand('Right:0', 'Right', 180 * (1 + (r() - 0.5) * 0.2), 520)]);
    return sel.trackId !== null;
  }
  if (kind === 'depth') {
    // Tay chính tiến gần camera: cỡ +25% (sâu thay đổi thật).
    const sel = lock.select(2000, [cand('Right:0', 'Right', 225 + gauss(r, 4), 500)]);
    return sel.trackId !== null;
  }
  // Tay đang khóa "nhảy" xa vị trí cũ (trackId tái dùng) trong khi
  // tay khớp khác ở gần vị trí cũ hơn hẳn → mơ hồ, không đoán.
  const sel = lock.select(2000, [
    cand('Right:0', 'Right', 182, 900),
    cand('Right:1', 'Right', 183, 520),
  ]);
  return sel.trackId === null; // mơ hồ → không đoán
}
const strangerVeto = rate(N, (r) => lockTrial(r, 'stranger'), 6301);
const returnOk = rate(N, (r) => lockTrial(r, 'return'), 6302);
const depthOk = rate(N, (r) => lockTrial(r, 'depth'), 6303);
const ambNull = rate(N, (r) => lockTrial(r, 'ambiguous'), 6304);
console.log(
  `ẢO khóa tay: veto tay bạn ${(strangerVeto * 100).toFixed(1)}% · tay chính quay lại ±10% cỡ ${(returnOk * 100).toFixed(1)}% · tay chính gần camera +25% cỡ còn nhận ${(depthOk * 100).toFixed(1)}% · mơ hồ không đoán ${(ambNull * 100).toFixed(1)}%`,
);
check('ẢO tay bạn cùng phía bị veto ≥95%', strangerVeto >= 0.95);
check('ẢO tay chính quay lại được nhận ≥80%', returnOk >= 0.8);
check('ẢO tay chính gần camera +25% cỡ còn nhận ≥80%', depthOk >= 0.8);
check('ẢO hai tay khớp ngang nhau không đoán ≥95%', ambNull >= 0.95);

// Cổng ánh sáng: 4 cảnh, chỉ cảnh báo, không chặn.
const scenes = {
  good: { meanLuma: 0.45, contrast: 0.18, detectionConfidence: 0.75 },
  dark: { meanLuma: 0.08, contrast: 0.05, detectionConfidence: 0.75 },
  backlit: { meanLuma: 0.55, contrast: 0.04, detectionConfidence: 0.75 },
  bright: { meanLuma: 0.92, contrast: 0.1, detectionConfidence: 0.75 },
};
check('ẢO cảnh sáng đều: pass, không cảnh báo', lightWarningI18nKey(assessLight(scenes.good)) === null);
check('ẢO cảnh tối: cảnh báo too-dark', lightWarningI18nKey(assessLight(scenes.dark)) === 'layout.handLightTooDark');
check('ẢO ngược sáng: cảnh báo low-contrast', lightWarningI18nKey(assessLight(scenes.backlit)) === 'layout.handLightLowContrast');
check('ẢO chói: cảnh báo too-bright', lightWarningI18nKey(assessLight(scenes.bright)) === 'layout.handLightTooBright');
{
  const gate = new LightGateTracker();
  let opened = false;
  for (let i = 0; i < 20; i += 1) opened = gate.update(scenes.good).gateOpen;
  check('ẢO cổng sáng mở sau đủ khung pass', opened);
  let dark = gate.update(scenes.dark);
  for (let i = 0; i < 10; i += 1) dark = gate.update(scenes.dark);
  check('ẢO verdict chỉ là cảnh báo (panel không chặn bài)', dark.verdict !== 'pass');
}

check(
  'cờ rollback Ngày 6 tồn tại',
  [HAND_MAGNIFIER_ENABLED, HAND_PAGE_FLIP_ENABLED, HAND_PRIMARY_LOCK_ENABLED, HAND_LIGHT_GATE_ENABLED]
    .every((f) => typeof f === 'boolean'),
);


// --- P1 kiểm định 21/12: twist kèm giãn tay tự nhiên 10–30% ---
function twistStretchTrial(r: () => number, stretchPct: number) {
  const d0 = 140 + r() * 80;
  const targetAngleDeg = (30 + r() * 20) * (r() < 0.5 ? -1 : 1);
  const s = new TwoPinchMagnifierSession();
  s.begin({ x: -d0 / 2, y: 0 }, { x: d0 / 2, y: 0 });
  let everMagnifier = false;
  let everRotate = false;
  let suppressFrames = 0;
  for (let i = 0; i < FPS; i += 1) {
    const t = Math.min(1, i / (FPS * 0.6));
    const ratio = 1 + stretchPct * t;
    const ang = ((targetAngleDeg * t) * Math.PI) / 180;
    const d = (d0 * ratio) / 2;
    const a = { x: -d * Math.cos(ang) + gauss(r, 2), y: -d * Math.sin(ang) + gauss(r, 2) };
    const b = { x: d * Math.cos(ang) + gauss(r, 2), y: d * Math.sin(ang) + gauss(r, 2) };
    const f = s.update(i * DT, a, b, true);
    const arb = arbitrateTwoPinch(f);
    if (arb.magnifierActive) everMagnifier = true;
    if (f.intent === 'rotate') everRotate = true;
    if (arb.suppressTwist) suppressFrames += 1;
  }
  return { everMagnifier, everRotate, suppressRatio: suppressFrames / FPS };
}
for (const pct of [0.1, 0.2, 0.3]) {
  const mag = rate(N, (r) => twistStretchTrial(r, pct).everMagnifier, 6400 + pct * 100);
  const rot = rate(N, (r) => twistStretchTrial(r, pct).everRotate, 6500 + pct * 100);
  console.log(
    `ẢO twist kèm giãn ${Math.round(pct * 100)}%: kính lúp oan ${(mag * 100).toFixed(1)}% · nhận xoay ${(rot * 100).toFixed(1)}% (n=${N})`,
  );
  check(`ẢO twist giãn ${Math.round(pct * 100)}% không thành kính lúp (oan ≤5%)`, mag <= 0.05);
  check(`ẢO twist giãn ${Math.round(pct * 100)}% vẫn nhận xoay ≥80%`, rot >= 0.8);
}
// Giãn nhẹ <10% trội xoay không còn chặn twist (stretchPending mới).
{
  const arb = arbitrateTwoPinch({
    intent: 'none', scale: 1, stretchRatio: 1.07,
    stretchComponent: Math.log(1.07), rotateComponent: 0.01, stretchHoldMs: 0,
  });
  check('ẢO giãn 7% trội xoay không chặn twist', !arb.suppressTwist);
}
// Đang cầm vật: kính lúp không chạy, twist giữ nguyên đường cũ.
check(
  'ẢO đang cầm vật kính lúp không tranh twist',
  !shouldRunMagnifier({ bothPinching: true, twoHandsOn: true, viewportIdle: true, holding: true }) &&
    shouldRunMagnifier({ bothPinching: true, twoHandsOn: true, viewportIdle: true, holding: false }),
);

// --- P1 kiểm định 21/12: khóa tay panel-level ---
{
  // Tay chính Right rời khung, chỉ còn tay bạn Left: khóa không
  // chọn, quyết định slot khóa cả A lẫn B (chiếm quyền 0).
  const lock = new PrimaryHandLock();
  lock.recalibrate({ handedness: 'Right', palmSizeRef: 180 });
  lock.select(0, [cand('Right:0', 'Right', 180, 500)]);
  const sel = lock.select(2000, [cand('Left:0', 'Left', 175, 400)]);
  const dec = primaryLockSlotDecision({ selectedTrackId: sel.trackId, holding: false, guideSlot: null });
  check('ẢO tay bạn phía đối diện ở lại một mình bị veto cả 2 slot',
    sel.trackId === null && !dec.keepA && !dec.keepB);
  // Đang cầm (tay dẫn A): chỉ A được giữ, B bị khóa.
  const decHold = primaryLockSlotDecision({ selectedTrackId: null, holding: true, guideSlot: 'A' });
  check('ẢO đang cầm: giữ tay dẫn A, khóa slot B', decHold.keepA && !decHold.keepB);
  const decHoldB = primaryLockSlotDecision({ selectedTrackId: null, holding: true, guideSlot: 'B' });
  check('ẢO đang cầm tay dẫn B: giữ B, khóa slot A', !decHoldB.keepA && decHoldB.keepB);
}
{
  // trackId đổi thứ tự mảng: tay chính thật sang Right:1, tay bạn
  // cỡ +30% mang Right:0 gần vị trí cũ → vẫn nhận đúng tay chính.
  const lock = new PrimaryHandLock();
  lock.recalibrate({ handedness: 'Right', palmSizeRef: 180 });
  lock.select(0, [cand('Right:0', 'Right', 180, 500)]);
  const sel = lock.select(33, [
    cand('Right:0', 'Right', 234, 510),
    cand('Right:1', 'Right', 181, 560),
  ]);
  check('ẢO trackId đổi thứ tự vẫn nhận tay chính thật', sel.trackId === 'Right:1');
}
{
  // Tay bạn đặt đúng vị trí cũ nhưng cỡ nhảy đột ngột +30% một khung.
  const lock = new PrimaryHandLock();
  lock.recalibrate({ handedness: 'Right', palmSizeRef: 180 });
  lock.select(0, [cand('Right:0', 'Right', 180, 500)]);
  const sel = lock.select(33, [cand('Right:0', 'Right', 234, 505)]);
  check('ẢO tay bạn gần vị trí cũ cỡ nhảy đột ngột bị veto', sel.trackId === null);
}
{
  // Tay chính tiến gần camera dần: cỡ +25% qua 15 khung vẫn giữ khóa.
  const lock = new PrimaryHandLock();
  lock.recalibrate({ handedness: 'Right', palmSizeRef: 180 });
  let ok = lock.select(0, [cand('Right:0', 'Right', 180, 500)]).trackId !== null;
  for (let i = 1; i <= 15; i += 1) {
    const size = 180 * (1 + 0.25 * (i / 15));
    ok = ok && lock.select(i * 33, [cand('Right:0', 'Right', size, 500)]).trackId !== null;
  }
  check('ẢO tay chính gần camera dần +25% cỡ giữ khóa liên tục', ok);
}

// --- P1 kiểm định 21/12: dolly kính lúp theo hệ số ĐÃ ÁP ---
{
  // Mô phỏng viewport: factor kẹp 0,9–1,1, khoảng cách kẹp
  // 0,28–11,5 m, appliedFactor = lenBefore/lenAfter.
  const viewport = (dist: number, factor: number, ignore = false) => {
    if (ignore) return { dist, appliedFactor: 1 };
    const f = Math.min(1.1, Math.max(0.9, factor));
    const next = Math.max(0.28, Math.min(11.5, dist / f));
    return { dist: next, appliedFactor: dist / next };
  };
  // Camera đã sát vật 0,35 m: đích ×2,5 nhưng chỉ áp được ×1,25.
  let dist = 0.35;
  let applied = 1;
  for (let i = 0; i < 30; i += 1) {
    const desired = Math.min(2.5, 1 + (i + 1) * 0.1);
    const req = magnifierRequestFactor(applied, desired);
    const res = viewport(dist, req);
    dist = res.dist;
    applied = magnifierConfirmApplied(applied, req, res.appliedFactor);
  }
  console.log(`ẢO dolly sát vật: nhãn ×${applied.toFixed(2)} (đích ×2,5), khoảng cách ${dist.toFixed(3)} m`);
  check('ẢO nhãn ×n khớp mức phóng thật khi chạm kẹp gần', Math.abs(applied - 1.25) < 0.01);
  // Buông tay: trả dần về 1×, khoảng cách về đúng 0,35 không lố.
  let guard = 0;
  while (applied > 1 && guard < 60) {
    guard += 1;
    const req = magnifierRequestFactor(applied, magnifierReturnTarget(applied));
    const res = viewport(dist, req);
    const before = applied;
    dist = res.dist;
    applied = magnifierConfirmApplied(applied, req, res.appliedFactor);
    if (applied >= before) { applied = 1; break; } // bỏ chuỗi trả như panel
  }
  console.log(`ẢO dolly trả về: khoảng cách sau trả ${dist.toFixed(3)} m (gốc 0,350 m)`);
  check('ẢO trả dolly không lố qua điểm gốc', dist <= 0.35 + 1e-9 && dist > 0.34);
  // Vừa orbit chuột giữa chuỗi trả: viewport bỏ qua, panel bỏ chuỗi.
  const res = viewport(0.3, 0.9, true);
  const after = magnifierConfirmApplied(1.2, 0.9, res.appliedFactor);
  check('ẢO dolly bị bỏ qua thì hệ số đã áp không đổi (bỏ chuỗi trả)', after === 1.2 && res.dist === 0.3);
}

console.log(`\nTổng: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
