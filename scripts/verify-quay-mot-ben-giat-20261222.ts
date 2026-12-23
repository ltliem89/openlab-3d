/**
 * Verify chẩn đoán tay thật 22/12/2026: "giật không ổn định, chỉ
 * quay được một bên". Số ẢO (người dùng ảo, hạt cố định), không thay
 * số tay thật. Chạy: npx tsx scripts/verify-quay-mot-ben-giat-20261222.ts
 */
import { TwoHandViewportRotateTracker } from '../src/hand-tracking/handMath';
import { HandDisplayPredictor } from '../src/hand-tracking/handDisplaySmoothing';

let seed = 20261222;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const gauss = (s: number) => s * Math.sqrt(-2 * Math.log(Math.max(rnd(), 1e-9))) * Math.cos(2 * Math.PI * rnd());
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  ok ? pass++ : fail++;
};

function viewportRun(p0: number, amp: number, dir: 1 | -1, restMs: number) {
  const tr = new TwoHandViewportRotateTracker();
  const dt = 1000 / 30; let yaw = 0;
  for (let t = 0; t < restMs + 1700; t += dt) {
    const ramp = Math.min(1, Math.max(0, (t - restMs) / 400));
    const u = tr.update({ p: p0 + dir * amp * ramp + gauss(0.009), bothOpen: true, trusted: true, handMissing: false, bothMissing: false, allowed: true, nowMs: t, dtMs: dt });
    yaw += u.deltaYawDeg;
  }
  return yaw;
}
// Lệch gốc ±0,08 (chưa hồ sơ valid), nghỉ yên 1 s rồi đẩy/kéo biên độ 0,16:
// cả hai chiều phải quay được (trước sửa: chiều ngược lệch 0°).
for (const p0 of [0.08, -0.08]) {
  const r = viewportRun(p0, 0.16, 1, 1000), l = viewportRun(p0, 0.16, -1, 1000);
  check(`P0=${p0} quay phai`, r < -15, `yaw=${r.toFixed(1)}`);
  check(`P0=${p0} quay trai`, l > 15, `yaw=${l.toFixed(1)}`);
}
// Tay yên lệch gốc không quay oan.
{
  const tr = new TwoHandViewportRotateTracker(); let yaw = 0;
  for (let t = 0; t < 5000; t += 1000 / 30) {
    yaw += tr.update({ p: 0.08 + gauss(0.009), bothOpen: true, trusted: true, handMissing: false, bothMissing: false, allowed: true, nowMs: t, dtMs: 1000 / 30 }).deltaYawDeg;
  }
  check('tay yen P0=0.08 khong quay oan', yaw === 0, `yaw=${yaw.toFixed(2)} baseline=${tr.baselineP.toFixed(3)}`);
}
// Lật nhanh rồi nghỉ 2 s: chiều ngược phải quay lại được (khóa có hạn giờ).
{
  const tr = new TwoHandViewportRotateTracker(); const dt = 1000 / 30; let yL = 0;
  for (let t = 0; t < 4300 + 2000 + 1500; t += dt) {
    let target = 0.08;
    if (t >= 3000 && t < 4300) target = 0.33;
    else if (t >= 6300) target = -0.17;
    const u = tr.update({ p: target + gauss(0.009), bothOpen: true, trusted: true, handMissing: false, bothMissing: false, allowed: true, nowMs: t, dtMs: dt });
    if (t >= 6300) yL += u.deltaYawDeg;
  }
  check('lat nhanh + nghi 2s quay nguoc duoc', yL > 15, `yawTrai=${yL.toFixed(1)}`);
}
// Predictor: bước nhảy tay yên rung 8 Hz phải dưới ngưỡng cũ 6,46 mm.
{
  seed = 4242; const pred = new HandDisplayPredictor(); const pts: number[] = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 30;
    pts.push(pred.step({ x: 0.001 * Math.sin(2 * Math.PI * 8 * t) + gauss(0.002), z: 0, heightM: 0.1 }, i * 1000 / 30, true).x);
  }
  let s = 0; for (let i = 1; i < pts.length; i++) s += (pts[i] - pts[i - 1]) ** 2;
  const stepMm = Math.sqrt(s / (pts.length - 1)) * 1000;
  check('predictor buoc nhay tay yen < 4.5mm', stepMm < 4.5, `${stepMm.toFixed(2)}mm`);
}
// --- Vòng 2 (22/12): học gốc nhanh đầu phiên + cổng đứng yên theo
// nhiễu, đo theo hồ sơ làn B (thường σP=0,02 fps 10–20 nhấp 3%,
// nặng σP=0,05 fps 6–10 nhấp 12%), hạt riêng của A. Confirm = vào
// rotating + |yaw| ≥8° đúng chiều; cổng mô phỏng từng chiều ≥80%,
// tay yên oan ≤5%. Mọi số ẢO.
function rngB(seed: number) {
  let a = seed >>> 0 || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo: number, hi: number) => lo + next() * (hi - lo),
    gauss: (sd: number) => {
      let u = 0; while (!u) u = next();
      return sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
    },
    chance: (p: number) => next() < p,
  };
}
const smooth01 = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
interface Profile { sigmaP: number; fps: [number, number]; flicker: number }
const PROF_NORMAL: Profile = { sigmaP: 0.02, fps: [10, 20], flicker: 0.03 };
const PROF_HEAVY: Profile = { sigmaP: 0.05, fps: [6, 10], flicker: 0.12 };
function vpTrialB(
  seed: number, dir: 1 | -1, p0: number, amp: number, restMs: number, prof: Profile,
) {
  const r = rngB(seed);
  const tr = new TwoHandViewportRotateTracker();
  const dur = restMs + 1800;
  const f = r.range(prof.fps[0], prof.fps[1]);
  let t = 0; let prev = 0; let yaw = 0; let entered = false; let baseAtPush = NaN;
  while (t <= dur) {
    if (t >= restMs && Number.isNaN(baseAtPush)) baseAtPush = tr.baselineP;
    const pTrue = p0 + dir * amp * smooth01((t - restMs) / 700);
    const open = !r.chance(prof.flicker);
    const u = tr.update({
      p: pTrue + r.gauss(prof.sigmaP), bothOpen: open, trusted: open,
      handMissing: !open, bothMissing: false, allowed: true, nowMs: t, dtMs: t - prev,
    });
    prev = t; yaw += u.deltaYawDeg;
    if (u.state === 'rotating') entered = true;
    t += (1000 / f) * r.range(0.6, 1.4);
  }
  return { ok: entered && Math.sign(yaw) === -dir && Math.abs(yaw) >= 8, yaw, baseAtPush };
}
{
  const N = 200;
  for (const [pname, prof] of [['thuong', PROF_NORMAL], ['nang', PROF_HEAVY]] as const) {
    for (const restMs of [500, 1000, 2000]) {
      for (const p0 of [0.08, -0.08]) {
        const rates: string[] = [];
        let minRate = 1;
        for (const dir of [1, -1] as const) {
          let ok = 0; let base = 0;
          for (let i = 0; i < N; i += 1) {
            const res = vpTrialB(910000 + restMs + i * 29 + dir * 7 + Math.round(p0 * 1000) * 131 + (pname === 'nang' ? 500000 : 0), dir, p0, 0.16, restMs, prof);
            if (res.ok) ok += 1;
            base += res.baseAtPush;
          }
          minRate = Math.min(minRate, ok / N);
          rates.push(`${dir > 0 ? 'phai' : 'trai'} ${(ok / N * 100).toFixed(1)}% gocTB=${(base / N).toFixed(3)}`);
        }
        console.log(`ẢO hoc-goc-nhanh ${pname} nghi=${restMs / 1000}s P0=${p0} amp=0.16: ${rates.join(' | ')} (n=${N}/chieu)`);
        if (restMs >= 1000 && pname === 'thuong') {
          check(`ẢO thuong nghi ${restMs / 1000}s P0=${p0} hai chieu >=80%`, minRate >= 0.8, `min=${(minRate * 100).toFixed(1)}%`);
        }
        if (restMs >= 1000 && pname === 'nang') {
          // Hồ sơ nặng amp 0,16: trần confirm do nhiễu/nhấp pose chỉ
          // ~51% ngay cả P0=0 (đo kèm dưới) — không assert 80% ở đây
          // vì đạt được chỉ bằng nới ngưỡng vào/xác nhận (quyết định
          // sản phẩm). Assert đối xứng: chiều ngược không còn chết
          // (trước sửa vòng 1: nghỉ 1 s ẢO 5%, 3 s 31% — làn B).
          check(`ẢO nang nghi ${restMs / 1000}s P0=${p0} chieu nguoc khong chet >=40%`, minRate >= 0.4, `min=${(minRate * 100).toFixed(1)}%`);
        }
      }
    }
  }
  // Trần hồ sơ nặng: P0=0 amp 0,16 (không lệch gốc) + amp 0,24 có lệch gốc.
  for (const [p0, amp] of [[0, 0.16], [0.08, 0.24], [-0.08, 0.24]] as const) {
    const rates: string[] = [];
    let minRate = 1;
    for (const dir of [1, -1] as const) {
      let ok = 0;
      for (let i = 0; i < N; i += 1) {
        if (vpTrialB(940000 + i * 37 + dir * 11 + Math.round(p0 * 1000) * 131 + Math.round(amp * 100), dir, p0, amp, 1000, PROF_HEAVY).ok) ok += 1;
      }
      minRate = Math.min(minRate, ok / N);
      rates.push(`${dir > 0 ? 'phai' : 'trai'} ${(ok / N * 100).toFixed(1)}%`);
    }
    console.log(`ẢO nang nghi=1s P0=${p0} amp=${amp}: ${rates.join(' | ')} (n=${N}/chieu)`);
    if (amp === 0.24) {
      check(`ẢO nang amp 0.24 P0=${p0} hai chieu >=80%`, minRate >= 0.8, `min=${(minRate * 100).toFixed(1)}%`);
    }
  }
  // Tay yên 5 s không quay oan, cả hai hồ sơ (P0 luân phiên).
  for (const [pname, prof] of [['thuong', PROF_NORMAL], ['nang', PROF_HEAVY]] as const) {
    let falseRot = 0;
    const N = 400;
    for (let i = 0; i < N; i += 1) {
      const p0 = [0, 0.04, 0.08, -0.08][i % 4];
      const r = rngB(920000 + i * 41 + (pname === 'nang' ? 500000 : 0));
      const tr = new TwoHandViewportRotateTracker();
      const f = r.range(prof.fps[0], prof.fps[1]);
      const freq = r.range(6, 11); const ph = r.range(0, 6.28);
      let t = 0; let prev = 0; let yaw = 0; let rot = false;
      while (t <= 5000) {
        const open = !r.chance(prof.flicker);
        const u = tr.update({
          p: p0 + 0.01 * Math.sin(2 * Math.PI * freq * t / 1000 + ph) + r.gauss(prof.sigmaP),
          bothOpen: open, trusted: open, handMissing: !open, bothMissing: false,
          allowed: true, nowMs: t, dtMs: t - prev,
        });
        prev = t; yaw += u.deltaYawDeg;
        if (u.state === 'rotating') rot = true;
        t += (1000 / f) * r.range(0.6, 1.4);
      }
      if (rot || Math.abs(yaw) >= 1) falseRot += 1;
    }
    console.log(`ẢO tay yen 5s ${pname}: quay oan ${falseRot}/${N} (${(falseRot / N * 100).toFixed(1)}%)`);
    check(`ẢO tay yen ${pname} oan <=5%`, falseRot / N <= 0.05);
  }
  // Đẩy chủ đích ngay không nghỉ (P0=0, amp 0,16): gốc nhanh không
  // được học nhầm ramp làm mất chiều đẩy.
  for (const dir of [1, -1] as const) {
    let ok = 0;
    const N = 200;
    for (let i = 0; i < N; i += 1) {
      if (vpTrialB(930000 + i * 31 + dir, dir, 0, 0.16, 0, PROF_NORMAL).ok) ok += 1;
    }
    console.log(`ẢO day ngay khong nghi dir=${dir}: ${(ok / N * 100).toFixed(1)}% (n=${N})`);
    check(`ẢO day chu dich ngay dir=${dir} >=80% (khong hoc nham ramp)`, ok / N >= 0.8);
  }
}
console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
