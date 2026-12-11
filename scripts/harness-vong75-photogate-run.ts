// Harness B3 V75 — module lượt đo photogateRun (fixture, không vào bundle).
// Script đầy đủ verify-vong75 viết ở V77 theo thiết kế; harness này khóa
// hành vi module: cắt đoạn + nội suy, mốc mép trước, bất biến t_A/t_B,
// 2 lượt độc lập, cờ khung hình thấp, vẫy bi khi không rolling → 0 sự kiện.
// Chạy: npx tsx scripts/harness-vong75-photogate-run.ts
import {
  armPhotogateRun,
  createPhotogateRunState,
  photogateBallStoppedXM,
  photogateBallXMAt,
  photogateExpectedDeltaTS,
  PHOTOGATE_NOTCH_A_X_M,
  PHOTOGATE_NOTCH_B_X_M,
  PHOTOGATE_S_AB_M,
  releasePhotogateRun,
  resetPhotogateRun,
  stepPhotogateRun,
  type PhotogateRunEvent,
  type PhotogateRunState,
} from '../src/three-runtime/photogateRun';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

function runAtFps(fps: number, phase = 0.004): { state: PhotogateRunState; events: PhotogateRunEvent[] } {
  const state = createPhotogateRunState();
  armPhotogateRun(state);
  const wall0 = 100;
  releasePhotogateRun(state, wall0);
  const events: PhotogateRunEvent[] = [];
  const dt = 1 / fps;
  for (let t = phase; t <= 2; t += dt) {
    events.push(...stepPhotogateRun(state, photogateBallXMAt(t), wall0 + t));
    if (state.phase === 'done' || state.phase === 'idle') break;
  }
  return { state, events };
}

const expected = photogateExpectedDeltaTS();
console.log(`Δt mô hình (mép trước, r=0,015): ${expected.toFixed(4)} s`);
check('B3.1 s A→B = 0,50 m', Math.abs(PHOTOGATE_S_AB_M - 0.5) < 1e-9);
check('B3.2 Δt mô hình trong [0,5, 2] s', expected >= 0.5 && expected <= 2, `${expected.toFixed(4)}`);

for (const fps of [60, 30, 20]) {
  const { state, events } = runAtFps(fps);
  const breaks = events.filter((e) => e.type === 'break');
  check(`B3.3 lượt đầy đủ ${fps} fps → done`, state.phase === 'done' && breaks.length === 2);
  check(
    `B3.4 t_A < t_B, Δt khớp mô hình <2 ms ở ${fps} fps`,
    state.tAS !== undefined &&
      state.tBS !== undefined &&
      state.tAS < state.tBS &&
      Math.abs((state.deltaTS ?? 0) - expected) < 0.002,
    `tA=${state.tAS?.toFixed(4)} tB=${state.tBS?.toFixed(4)} Δt=${state.deltaTS?.toFixed(4)}`,
  );
  check(
    `B3.5 Δt không phải bội số 0,45 s ở ${fps} fps`,
    Math.abs((state.deltaTS ?? 0) / 0.45 - Math.round((state.deltaTS ?? 0) / 0.45)) > 0.05,
  );
}

// Vẫy bi qua cổng khi không rolling → 0 sự kiện
{
  const state = createPhotogateRunState();
  const ev1 = stepPhotogateRun(state, PHOTOGATE_NOTCH_B_X_M + 0.05, 10);
  armPhotogateRun(state);
  const ev2 = stepPhotogateRun(state, PHOTOGATE_NOTCH_B_X_M + 0.05, 11);
  check('B3.6 không rolling → 0 sự kiện (idle + armed)', ev1.length === 0 && ev2.length === 0);
}

// 2 lượt độc lập, lượt mới không ghi đè log lượt cũ; t_A/t_B bất biến trong lượt
{
  const { state } = runAtFps(60);
  const firstDelta = state.deltaTS;
  armPhotogateRun(state);
  releasePhotogateRun(state, 200);
  // lăn ngược sau khi đã ghi A → không ghi đè t_A
  stepPhotogateRun(state, photogateBallXMAt(0.8), 200.8);
  const tA1 = state.tAS;
  stepPhotogateRun(state, photogateBallXMAt(0.6), 200.9); // ngược
  stepPhotogateRun(state, photogateBallXMAt(1.3), 201.3);
  check('B3.7 lăn ngược không ghi đè t_A', state.tAS === tA1 && tA1 !== undefined);
  check(
    'B3.8 2 lượt → 2 bản ghi log độc lập',
    state.log.length === 2 &&
      state.log[0].runIndex === 1 &&
      state.log[1].runIndex === 2 &&
      state.log[0].deltaTS === firstDelta &&
      state.log.every((r) => r.completed && r.sM === 0.5),
    `log=${state.log.length}`,
  );
}

// Cờ khung hình thấp: khung 50 ms trong lượt → bật; 60 fps đều → tắt
{
  const slow = createPhotogateRunState();
  armPhotogateRun(slow);
  releasePhotogateRun(slow, 0);
  stepPhotogateRun(slow, photogateBallXMAt(0.016), 0.016);
  stepPhotogateRun(slow, photogateBallXMAt(0.066), 0.066);
  check('B3.9 khung 50 ms → lowFrame bật', slow.lowFrame === true);
  const fast = runAtFps(60).state;
  check('B3.10 60 fps đều → lowFrame tắt', fast.lowFrame === false);
}

// Bi dừng mà chưa đủ 2 break (phòng thủ: mẫu trước đã qua B nên không bịa
// sự kiện B) → stopped-incomplete, log completed=false
{
  const state = createPhotogateRunState();
  armPhotogateRun(state);
  releasePhotogateRun(state, 0);
  state.prevCenterXM = 0.31; // mẫu trước đã qua mặt phẳng B (không ghi break giả)
  const events = stepPhotogateRun(state, photogateBallStoppedXM(), 0.01);
  check(
    'B3.11 dừng chưa đủ break → stopped-incomplete, không bịa break B',
    events.some((e) => e.type === 'stopped-incomplete') &&
      !events.some((e) => e.type === 'break') &&
      state.phase === 'idle' &&
      state.log.length === 1 &&
      state.log[0].completed === false,
  );
}

// Reset: về idle, log giữ nguyên, arm lại được
{
  const { state } = runAtFps(30);
  resetPhotogateRun(state);
  check(
    'B3.12 reset → idle, log giữ, arm lại được',
    state.phase === 'idle' && state.log.length === 1 && armPhotogateRun(state) === true,
  );
}

console.log(`\nB3 harness: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
