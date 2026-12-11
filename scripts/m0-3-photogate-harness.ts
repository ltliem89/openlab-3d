// M0-3 harness V75 — mô hình lăn + beam-break cắt đoạn (chạy TRƯỚC khi code module B3).
// Chứng minh: Δt mô hình ≈ 0,52 s trong [0,5, 2]; cắt đoạn bắt sự kiện ở 60/30 fps,
// lấy mẫu điểm mất sự kiện ở 30 fps; mốc mép trước thống nhất → đường kính triệt tiêu;
// cờ khung hình thấp khi dt chạm kẹp 0,05 s. Số mô hình (chưa đo tay thật).
// Chạy: npx tsx scripts/m0-3-photogate-harness.ts

const G = 9.80665;
const THETA_RAD = (8 * Math.PI) / 180;
const A = G * Math.sin(THETA_RAD) * (5 / 7); // khối cầu đặc lăn không trượt
const X_RELEASE = -0.45;
const X_A = -0.2;
const X_B = 0.3;
const X_STOP = 0.45;
const S_AB = X_B - X_A;
const BALL_R = 0.01; // bán kính bi 10 mm (đường kính ~20 mm theo gói §2.4)
const DT_CLAMP = 0.05;

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

// Vị trí tâm bi theo thời gian (thả từ đứng yên tại X_RELEASE, dừng ở X_STOP - r)
function ballX(t: number): number {
  const x = X_RELEASE + 0.5 * A * t * t;
  return Math.min(x, X_STOP - BALL_R);
}
function timeAtX(x: number): number {
  return Math.sqrt((2 * (x - X_RELEASE)) / A);
}

// 1) Mô hình: t_A/t_B theo mốc mép trước (mép trước = tâm + r cắt tia)
const tA = timeAtX(X_A - BALL_R);
const tB = timeAtX(X_B - BALL_R);
const dtModel = tB - tA;
console.log(`a=${A.toFixed(4)} m/s² tA=${tA.toFixed(4)} tB=${tB.toFixed(4)} Δt=${dtModel.toFixed(4)} s vB=${(A * tB).toFixed(3)} m/s`);
check('M0-3.1 Δt mô hình trong [0,5, 2] s', dtModel >= 0.5 && dtModel <= 2, `Δt=${dtModel.toFixed(4)}`);
check('M0-3.2 Δt ≈ 0,52 s ±20%', Math.abs(dtModel - 0.52) <= 0.52 * 0.2, `Δt=${dtModel.toFixed(4)}`);
check('M0-3.3 s A→B = 0,50 m', Math.abs(S_AB - 0.5) < 1e-9);
check('M0-3.4 Δt không phải bội số 0,45 s', Math.abs(dtModel / 0.45 - Math.round(dtModel / 0.45)) > 0.05);

// Mốc tâm vs mép trước: Δt lệch nhau bao nhiêu nếu trộn mốc?
const dtCenter = timeAtX(X_B) - timeAtX(X_A);
const dtMixed = timeAtX(X_B) - timeAtX(X_A - BALL_R); // A mép trước, B tâm → lệch
console.log(`Δt tâm=${dtCenter.toFixed(4)} Δt trộn mốc=${dtMixed.toFixed(4)} lệch trộn=${((dtMixed - dtModel) * 1000).toFixed(1)} ms`);
check('M0-3.5 trộn mốc lệch > 5 ms (phải thống nhất mép trước)', Math.abs(dtMixed - dtModel) > 0.005);

// 2) Phát hiện sự kiện: cắt đoạn + nội suy vs lấy mẫu điểm
interface Frame { t: number; x: number } // x = vị trí mép trước (tâm + r)
function framesAt(fps: number, phase = 0): Frame[] {
  const out: Frame[] = [];
  const dt = 1 / fps;
  for (let t = phase; t <= 2; t += dt) out.push({ t, x: ballX(t) + BALL_R });
  return out;
}
function segmentBreak(frames: Frame[], gateX: number): number | null {
  for (let i = 1; i < frames.length; i += 1) {
    const p = frames[i - 1];
    const n = frames[i];
    if (p.x < gateX && n.x >= gateX && n.x > p.x) {
      return p.t + ((gateX - p.x) / (n.x - p.x)) * (n.t - p.t);
    }
  }
  return null;
}
function pointSampleBreak(frames: Frame[], gateX: number): number | null {
  // Lấy mẫu điểm: chỉ ghi nhận khi mép trước nằm trong dải tia ±r quanh cổng tại khung đó
  for (const f of frames) if (Math.abs(f.x - gateX) <= BALL_R) return f.t;
  return null;
}
for (const fps of [60, 30, 20]) {
  const fr = framesAt(fps, 0.004);
  const sA = segmentBreak(fr, X_A);
  const sB = segmentBreak(fr, X_B);
  check(`M0-3.6 cắt đoạn bắt cả A+B ở ${fps} fps`, sA !== null && sB !== null, `tA=${sA?.toFixed(4)} tB=${sB?.toFixed(4)}`);
  if (sA !== null && sB !== null) {
    const errMs = Math.abs(sB - sA - dtModel) * 1000;
    check(`M0-3.7 sai số Δt nội suy ở ${fps} fps < 2 ms`, errMs < 2, `sai ${errMs.toFixed(2)} ms`);
  }
}
// Lấy mẫu điểm phải mất sự kiện ở ít nhất một pha 30 fps (tunneling)
let pointMissed30 = false;
for (let phase = 0; phase < 1 / 30; phase += 0.002) {
  const fr = framesAt(30, phase);
  if (pointSampleBreak(fr, X_B) === null && segmentBreak(fr, X_B) !== null) pointMissed30 = true;
}
check('M0-3.8 lấy mẫu điểm mất sự kiện ở 30 fps (tunneling), cắt đoạn không mất', pointMissed30);

// 3) Cờ khung hình thấp: khung dt chạm kẹp 0,05 s trong lượt → cờ bật
function lowFrameFlag(frameTimes: number[]): boolean {
  for (let i = 1; i < frameTimes.length; i += 1) {
    if (frameTimes[i] - frameTimes[i - 1] >= DT_CLAMP - 1e-9) return true;
  }
  return false;
}
check('M0-3.9 cờ khung thấp: 60 fps đều → tắt', lowFrameFlag(framesAt(60).map((f) => f.t)) === false);
check('M0-3.10 cờ khung thấp: có khung 50 ms → bật', lowFrameFlag([0, 0.016, 0.066, 0.082]) === true);
// Sai số nội suy trong khung 50 ms do gia tốc ~1,2 mm ≈ ~1 ms (gói §2.4)
const fr50 = framesAt(20, 0.007);
const e50 = Math.abs((segmentBreak(fr50, X_B) ?? 0) - (segmentBreak(fr50, X_A) ?? 0) - dtModel) * 1000;
check('M0-3.11 sai số nội suy khung 50 ms cùng bậc 1 ms (< 3 ms)', e50 < 3, `sai ${e50.toFixed(2)} ms`);

// 4) Bi dừng ở gờ chặn, không vượt X_STOP
check('M0-3.12 bi dừng tại gờ chặn (tâm ≤ X_STOP − r)', ballX(5) <= X_STOP - BALL_R + 1e-9, `x(5)=${ballX(5).toFixed(3)}`);

console.log(`\nM0-3: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
