/**
 * Verify vòng 2 (22/12/2026, làn A) cho P0-1 + P1 kính lúp của kiểm
 * định độc lập làn D (KIEM-DINH-GIAT-QUAY-MOT-BEN-2026-12-22.md):
 * - P0-1: khóa tay chính veto tay user khi đẩy sâu (+28% cỡ) → quay
 *   một bên + nhấp nháy. Đo qua ĐƯỜNG PANEL: ứng viên dựng như
 *   HandCameraPanel (trackId `handedness:chỉ-số`, tâm chuẩn hóa
 *   ×1000, confidence proxy 0,75) → PrimaryHandLock.select →
 *   primaryLockSlotDecision → handA/handB bị null hay không, rồi nối
 *   tín hiệu P vào TwoHandViewportRotateTracker thật.
 * - P1: kính lúp chặn twist khi hai tay KHÉP lại (stretch trị tuyệt
 *   đối). Đo twist kèm khép 10/20/30% + hòa giãn-xoay vẫn không đoán.
 * Mọi số là ẢO: (harness/người dùng ảo hạt cố định), không thay cổng
 * tay thật đúng ý ≥16/20, oan ≤1/20.
 * Chạy: npx tsx scripts/verify-khoa-tay-day-sau-kinh-lup-khep-20261222.ts
 */
import {
  arbitrateTwoPinch,
  primaryLockSlotDecision,
  PrimaryHandLock,
  TwoPinchMagnifierSession,
  type HandCandidate,
} from '../src/hand-tracking/handMagnifierPageLock';
import { TwoHandViewportRotateTracker } from '../src/hand-tracking/handMath';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) { pass += 1; console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
}

// RNG hạt cố định + Gaussian (như verify Ngày 6).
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

const DT = 1000 / 30;
const REF = 180; // cỡ nghỉ hiệu chuẩn tay chính (px), như verify Ngày 6

interface PanelHand {
  handedness: 'Left' | 'Right';
  sizePx: number;
  cx: number; // tâm chuẩn hóa 0..1 (panel nhân ×1000)
  cy: number;
}

/**
 * Một khung qua đường panel: dựng ứng viên như HandCameraPanel.tsx
 * (trackId handedness:index, centerMm = lm9 ×1000, confidence 0,75),
 * hỏi khóa, áp quyết định slot lên handA (tay chính Right) / handB.
 */
function panelFrame(
  lock: PrimaryHandLock,
  nowMs: number,
  hands: PanelHand[],
  holding = false,
  guideSlot: 'A' | 'B' | null = null,
) {
  const candidates: HandCandidate[] = hands.map((h, i) => ({
    trackId: `${h.handedness}:${i}`,
    handedness: h.handedness,
    palmSize: h.sizePx,
    centerMm: { x: h.cx * 1000, y: h.cy * 1000 },
    confidence: 0.75,
  }));
  const sel = lock.select(nowMs, candidates);
  const dec = primaryLockSlotDecision({
    selectedTrackId: sel.trackId,
    holding,
    guideSlot,
  });
  let handA: PanelHand | null =
    hands.find((h) => h.handedness === 'Right') ?? null;
  let handB: PanelHand | null =
    hands.find((h) => h.handedness === 'Left') ?? null;
  if (dec.useSelectedForA && sel.trackId !== null) {
    handA = hands[Number(sel.trackId.split(':')[1])] ?? handA;
  }
  if (!dec.keepA) handA = null;
  if (!dec.keepB) handB = null;
  return { sel, dec, handA, handB };
}

function newLock() {
  const lock = new PrimaryHandLock();
  lock.recalibrate({ handedness: 'Right', palmSizeRef: REF });
  return lock;
}

/**
 * Đẩy/kéo hai tay qua đường panel + tracker xoay khung: nghỉ yên 1 s
 * (học gốc), ramp 0,6 s tới hệ số cỡ đích từng tay, giữ 1,1 s.
 * Tâm trôi phối cảnh theo chiều sâu (đẩy tới thì tâm ra xa tâm khung).
 * Trả số khung cả hai slot null + yaw tích lũy của tracker.
 */
function pushPullTrial(
  r: () => number,
  rightFactor: number,
  leftFactor: number,
  noise = true,
) {
  const lock = newLock();
  const tracker = new TwoHandViewportRotateTracker();
  let bothNullFrames = 0;
  let frames = 0;
  let yaw = 0;
  const totalMs = 2700;
  for (let t = 0; t <= totalMs; t += DT) {
    const ramp = Math.min(1, Math.max(0, (t - 1000) / 600));
    const ease = ramp * ramp * (3 - 2 * ramp);
    const fR = Math.exp(Math.log(rightFactor) * ease);
    const fL = Math.exp(Math.log(leftFactor) * ease);
    const n = () => (noise ? gauss(r, 0.015) : 0);
    const nc = () => (noise ? gauss(r, 0.003) : 0);
    const hands: PanelHand[] = [
      // Tay phải đẩy tới: cỡ tăng, tâm trôi ra phải (phối cảnh).
      { handedness: 'Right', sizePx: REF * fR * (1 + n()), cx: 0.62 + 0.1 * (fR - 1) + nc(), cy: 0.5 + nc() },
      { handedness: 'Left', sizePx: REF * fL * (1 + n()), cx: 0.38 - 0.1 * (fL - 1) + nc(), cy: 0.5 + nc() },
    ];
    const { handA, handB } = panelFrame(lock, t, hands);
    frames += 1;
    if (!handA && !handB) bothNullFrames += 1;
    const missing = !handA || !handB;
    const p = missing
      ? 0
      : Math.log(handA.sizePx / REF) - Math.log(handB.sizePx / REF);
    const u = tracker.update({
      p,
      bothOpen: !missing,
      trusted: !missing,
      handMissing: missing,
      bothMissing: !handA && !handB,
      allowed: true,
      nowMs: t,
      dtMs: DT,
    });
    yaw += u.deltaYawDeg;
  }
  return { bothNullFrames, frames, yaw };
}

// --- P0-1: đẩy sâu +35% / kéo lui −35% qua panel, không khung null ---
{
  const r = rng(221201);
  const push = pushPullTrial(r, 1.35, 0.85); // phải đẩy +35%, trái kéo −15%
  console.log(
    `ẢO đẩy tay chính +35%: khung cả-hai-slot-null ${push.bothNullFrames}/${push.frames}, yaw tracker ${push.yaw.toFixed(1)}°`,
  );
  check('ẢO đẩy sâu +35% không khung nào null cả hai slot', push.bothNullFrames === 0);
  check('ẢO đẩy sâu +35% tracker xoay được (chiều đẩy)', Math.abs(push.yaw) > 15, `yaw=${push.yaw.toFixed(1)}°`);

  const pull = pushPullTrial(r, 0.65, 1.2); // phải kéo −35%, trái đẩy +20%
  console.log(
    `ẢO kéo tay chính −35%: khung cả-hai-slot-null ${pull.bothNullFrames}/${pull.frames}, yaw tracker ${pull.yaw.toFixed(1)}°`,
  );
  check('ẢO kéo lui −35% không khung nào null cả hai slot', pull.bothNullFrames === 0);
  check('ẢO kéo lui −35% tracker xoay được (chiều ngược)', Math.abs(pull.yaw) > 15 && Math.sign(pull.yaw) !== Math.sign(push.yaw), `yaw=${pull.yaw.toFixed(1)}°`);

  // Đẩy rất sâu +55% (trong trần liên tục 60%) vẫn giữ; +70% vượt
  // trần thì veto — biên an toàn còn lại, ghi rõ thay vì tha vô hạn.
  const deep = pushPullTrial(r, 1.55, 0.9);
  check('ẢO đẩy sâu +55% liên tục vẫn giữ hai slot', deep.bothNullFrames === 0);
  const beyond = pushPullTrial(r, 1.7, 0.9, false);
  check('ẢO đẩy +70% vượt trần liên tục 60% bị veto (biên còn lại)', beyond.bothNullFrames > 0);
}

// --- P0-1: 200 lượt ảo nhiễu, đẩy/kéo ±35% không mất slot ---
{
  const r = rng(221202);
  let okPush = 0;
  let okPull = 0;
  const N = 200;
  for (let i = 0; i < N; i += 1) {
    if (pushPullTrial(r, 1.35, 0.85).bothNullFrames === 0) okPush += 1;
    if (pushPullTrial(r, 0.65, 1.2).bothNullFrames === 0) okPull += 1;
  }
  console.log(
    `ẢO panel ±35% (n=${N}/chiều): đẩy +35% giữ slot ${(okPush / N * 100).toFixed(1)}% · kéo −35% giữ slot ${(okPull / N * 100).toFixed(1)}%`,
  );
  check('ẢO đẩy +35% giữ slot ≥95% lượt nhiễu', okPush / N >= 0.95);
  check('ẢO kéo −35% giữ slot ≥95% lượt nhiễu', okPull / N >= 0.95);
}

// --- P0-1: tay lạ vẫn bị veto (mục đích khóa không phá) ---
{
  // Tay bạn cùng phía cỡ +35% xuất hiện ĐỘT NGỘT đúng vị trí cũ.
  const lock = newLock();
  panelFrame(lock, 0, [{ handedness: 'Right', sizePx: REF, cx: 0.5, cy: 0.5 }]);
  const sudden = panelFrame(lock, DT, [
    { handedness: 'Right', sizePx: REF * 1.35, cx: 0.505, cy: 0.5 },
    { handedness: 'Left', sizePx: REF, cx: 0.35, cy: 0.5 },
  ]);
  check('ẢO tay bạn cùng phía +35% đột ngột bị veto cả hai slot',
    sudden.sel.trackId === null && !sudden.handA && !sudden.handB);

  // Tay chính rời khung > ân hạn, tay bạn phía đối diện ở lại một mình.
  const lock2 = newLock();
  panelFrame(lock2, 0, [
    { handedness: 'Right', sizePx: REF, cx: 0.62, cy: 0.5 },
    { handedness: 'Left', sizePx: REF, cx: 0.38, cy: 0.5 },
  ]);
  const alone = panelFrame(lock2, 2000, [
    { handedness: 'Left', sizePx: REF, cx: 0.38, cy: 0.5 },
  ]);
  check('ẢO tay chính rời khung, tay bạn khác phía ở lại bị veto',
    alone.sel.trackId === null && !alone.handA && !alone.handB);

  // Tay chính rời > ân hạn rồi "quay lại" ở cỡ +35% (không liên tục):
  // trần quay-lại 28% giữ nguyên → veto, không tha theo đường đẩy sâu.
  const lock3 = newLock();
  panelFrame(lock3, 0, [{ handedness: 'Right', sizePx: REF, cx: 0.5, cy: 0.5 }]);
  const back = panelFrame(lock3, 2000, [
    { handedness: 'Right', sizePx: REF * 1.35, cx: 0.5, cy: 0.5 },
  ]);
  check('ẢO quay lại sau vắng dài ở +35% vẫn bị veto (trần 28%)',
    back.sel.trackId === null && !back.handA && !back.handB);

  // Tay chính quay lại sau vắng dài ở +25%: vẫn nhận như cũ.
  const lock4 = newLock();
  panelFrame(lock4, 0, [{ handedness: 'Right', sizePx: REF, cx: 0.5, cy: 0.5 }]);
  const backOk = panelFrame(lock4, 2000, [
    { handedness: 'Right', sizePx: REF * 1.25, cx: 0.5, cy: 0.5 },
  ]);
  check('ẢO quay lại sau vắng dài ở +25% vẫn được nhận', backOk.sel.trackId !== null && !!backOk.handA);

  // Đang cầm vật mà khóa không chọn được: chỉ tay dẫn được giữ.
  const lock5 = newLock();
  panelFrame(lock5, 0, [{ handedness: 'Right', sizePx: REF, cx: 0.62, cy: 0.5 }]);
  const hold = panelFrame(lock5, 2000, [
    { handedness: 'Left', sizePx: REF, cx: 0.38, cy: 0.5 },
  ], true, 'A');
  check('ẢO đang cầm: giữ tay dẫn A, khóa slot B', hold.dec.keepA && !hold.dec.keepB);
}

// --- P1 kính lúp: twist kèm KHÉP tay 10/20/30% ---
function twistCloseTrial(r: () => number, closePct: number, dir: 1 | -1) {
  const d0 = 140 + r() * 80;
  const targetAngleDeg = (30 + r() * 20) * dir;
  const s = new TwoPinchMagnifierSession();
  s.begin({ x: -d0 / 2, y: 0 }, { x: d0 / 2, y: 0 });
  let everMagnifier = false;
  let everRotate = false;
  let suppressFrames = 0;
  const FPS = 30;
  for (let i = 0; i < FPS; i += 1) {
    const t = Math.min(1, i / (FPS * 0.6));
    const ratio = 1 - closePct * t;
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
  return { everMagnifier, everRotate, suppressFrames, frames: FPS };
}
{
  const N = 200;
  for (const pct of [0.1, 0.2, 0.3]) {
    const r = rng(221300 + pct * 100);
    let mag = 0;
    let rot = 0;
    let suppress = 0;
    let frames = 0;
    for (let i = 0; i < N; i += 1) {
      const res = twistCloseTrial(r, pct, i % 2 === 0 ? 1 : -1);
      if (res.everMagnifier) mag += 1;
      if (res.everRotate) rot += 1;
      suppress += res.suppressFrames;
      frames += res.frames;
    }
    console.log(
      `ẢO twist kèm khép ${Math.round(pct * 100)}% hai chiều vặn: kính lúp oan ${(mag / N * 100).toFixed(1)}% · nhận xoay ${(rot / N * 100).toFixed(1)}% · khung bị chặn twist ${(suppress / frames * 100).toFixed(1)}% (n=${N})`,
    );
    check(`ẢO twist khép ${Math.round(pct * 100)}% không thành kính lúp (oan ≤5%)`, mag / N <= 0.05);
    check(`ẢO twist khép ${Math.round(pct * 100)}% vẫn nhận xoay ≥80%`, rot / N >= 0.8);
    check(`ẢO twist khép ${Math.round(pct * 100)}% không khung nào bị chặn twist`, suppress === 0);
  }
  // Khép tay không xoay: không kính lúp, không chặn.
  const s = new TwoPinchMagnifierSession();
  s.begin({ x: -80, y: 0 }, { x: 80, y: 0 });
  let blocked = false;
  for (let i = 1; i <= 30; i += 1) {
    const d = 80 * (1 - 0.3 * (i / 30));
    const f = s.update(i * DT, { x: -d, y: 0 }, { x: d, y: 0 }, true);
    if (arbitrateTwoPinch(f).suppressTwist) blocked = true;
  }
  check('ẢO khép tay 30% không xoay không chặn twist', !blocked);
  // Frame dựng ngoài session với stretchComponent trị tuyệt đối cũ:
  // arbitrate vẫn không chặn khi ratio <1.
  const arb = arbitrateTwoPinch({
    intent: 'none', scale: 1, stretchRatio: 0.85,
    stretchComponent: Math.abs(Math.log(0.85)), rotateComponent: 0.01, stretchHoldMs: 0,
  });
  check('ẢO arbitrate: khép 15% không chặn twist kể cả frame cũ', !arb.suppressTwist);
  // Hòa giãn-xoay thật vẫn không đoán: giãn e^0,26 + xoay 15° (0,26 rad).
  const s2 = new TwoPinchMagnifierSession();
  s2.begin({ x: -80, y: 0 }, { x: 80, y: 0 });
  let ambSuppress = false;
  let ambMag = false;
  for (let i = 1; i <= 30; i += 1) {
    const t = i / 30;
    const ratio = Math.exp(0.26 * t);
    const ang = (15 * t * Math.PI) / 180;
    const d = (160 * ratio) / 2;
    const f = s2.update(i * DT,
      { x: -d * Math.cos(ang), y: -d * Math.sin(ang) },
      { x: d * Math.cos(ang), y: d * Math.sin(ang) }, true);
    const a2 = arbitrateTwoPinch(f);
    if (a2.suppressTwist) ambSuppress = true;
    if (a2.magnifierActive) ambMag = true;
  }
  check('ẢO hòa giãn-xoay vẫn không đoán (chặn cả hai, không kính lúp)', ambSuppress && !ambMag);
}

console.log(`\nTổng: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
