/**
 * Làn 2 (13/12/2026) — Ít làm nóng máy: bỏ khung thích ứng cho suy luận tay.
 *
 * ĐO HIỆN TRẠNG (đọc code + logic thật, KHÔNG bịa số CPU/FPS/nhiệt):
 * - Trước thay đổi: vòng rAF của HandTrackingController chạy detectForVideo
 *   mỗi khung video mới; camera khóa ideal 640×480@30 (max 30) → tối đa
 *   30 suy luận/giây ở MỌI trạng thái (có tay / không tay / tay đứng yên /
 *   đang cầm) chừng nào trung vị suy luận ≤ 50 ms.
 * - Trung vị cửa sổ 30 mẫu > 50 ms → bỏ khung xen kẽ (~15/giây);
 *   > 100 ms cả cửa sổ → hạ cấp CPU + 320×240 (một chiều, bỏ-khung tắt,
 *   quay lại tối đa 30/giây ở CPU); đã CPU mà trung vị > 150 ms bền 2 s
 *   → nấc ultra 240×180@15 + giới hạn 66 ms (≤ ~15/giây).
 * - Không tay / tay đứng yên: trước đây KHÔNG giảm tần suất.
 * - setState React mỗi khung trong HandCameraPanel: mọi setState trong
 *   onFrame đều có guard "chỉ gọi khi đổi" (status/grabbing/frameEdge/
 *   handSeen/frameOut/profile/calib) → trạng thái ổn định = 0 setState/
 *   khung. Render thừa còn lại: updateRotateDiagHud ghi textContent mỗi
 *   khung kể cả khi chuỗi không đổi (đã khóa lại trong đợt này), dispatch
 *   hand-cursor/hand-grip-state + vẽ khung xương mỗi khung suy luận
 *   (grip-state là heartbeat tươi 150 ms của lưới an toàn App — KHÔNG
 *   được dedupe; hand-cursor/vẽ giảm theo tần suất suy luận khi rảnh).
 *
 * SAU thay đổi (AdaptiveInferenceGate trong handPerf.ts):
 * - Không tay liên tục ≥ 1000 ms (và không đang cầm) → suy luận tối đa
 *   mỗi 90 ms; với khung video 30 fps lượng tử hóa thành ~10/giây.
 *   1000 ms chờ > grace mất tay 300 ms + báo ra-khỏi-khung 500 ms của
 *   panel nên các mốc đó vẫn chạy ở tần suất đầy đủ.
 * - Tay đứng yên ≥ 1500 ms (so với mốc neo: dịch chuyển điểm khớp, tỉ lệ
 *   chụm, cỡ tay — bắt cả đẩy/kéo chiều sâu và chụm tại chỗ) và không
 *   đang cầm → tối đa mỗi 60 ms → ~15/giây ở 30 fps.
 * - Đang cầm vật (panel báo qua setActivityHint) hoặc tay di chuyển/
 *   xuất hiện/đổi số tay/chụm → tần suất đầy đủ ngay khung suy luận kế
 *   tiếp (không kẹt ở tần suất thấp: mode tính lại mỗi khung video).
 * - Độ phân giải mặc định GIỮ 640×480: landmark chuẩn hóa nhưng chất
 *   lượng phát hiện/bám và độ nhiễu tỉ lệ chụm/cỡ tay (đầu vào chiều sâu)
 *   phụ thuộc điểm ảnh/tay; chưa có đo thật ở khoảng cách dùng thật nên
 *   không hạ — thang degrade 320×240 / 240×180 khi máy yếu giữ nguyên.
 *
 * Giới hạn: harness đo LOGIC lịch suy luận trên đồng hồ mô phỏng; số
 * CPU/nhiệt/quạt thật chỉ user đo được trên máy thật (xem báo cáo làn 2).
 * Chạy: npx tsx scripts/verify-tay-hieu-nang-20261213.ts
 */
import * as fs from 'node:fs';
import {
  decideHandDegradation,
  decideUltraDegradation,
  HAND_DEGRADATION_WINDOW,
  HAND_DROP_FRAME_MEDIAN_MS,
  HAND_DEGRADE_MEDIAN_MS,
  HAND_ULTRA_DEGRADE_MEDIAN_MS,
  HAND_ULTRA_DEGRADE_SUSTAIN_MS,
  HAND_ULTRA_INFERENCE_INTERVAL_MS,
} from '../src/hand-tracking/handMath';
import {
  AdaptiveInferenceGate,
  HAND_IDLE_NO_HAND_AFTER_MS,
  HAND_IDLE_NO_HAND_INTERVAL_MS,
  HAND_IDLE_STILL_AFTER_MS,
  HAND_IDLE_STILL_INTERVAL_MS,
} from '../src/hand-tracking/handPerf';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

const T0 = 10000;
const FRAME_MS = 1000 / 30; // khung video 30 fps

// Bàn tay tổng hợp tối thiểu: 21 landmark, chỉ các điểm cổng dùng có nghĩa
// (0 cổ tay, 4 đầu ngón cái, 8 đầu ngón trỏ, 9 MCP giữa, 12/16/20 đầu ngón).
function mkHand(cx: number, cy: number, size = 0.19, pinchGap = 0.12) {
  const lm = Array.from({ length: 21 }, () => ({ x: cx, y: cy, z: 0 }));
  lm[0] = { x: cx, y: cy + size, z: 0 };
  lm[9] = { x: cx, y: cy, z: 0 };
  lm[4] = { x: cx - pinchGap / 2, y: cy - size * 0.6, z: 0 };
  lm[8] = { x: cx + pinchGap / 2, y: cy - size * 0.6, z: 0 };
  lm[12] = { x: cx, y: cy - size * 0.8, z: 0 };
  lm[16] = { x: cx + size * 0.3, y: cy - size * 0.7, z: 0 };
  lm[20] = { x: cx + size * 0.55, y: cy - size * 0.55, z: 0 };
  return lm;
}

/**
 * Mô phỏng vòng lặp controller: mỗi khung video hỏi shouldInfer, nếu chạy
 * thì observe kết quả do `scene(t)` trả về (mảng tay). Trả về các mốc thời
 * gian đã suy luận trong [fromMs, toMs].
 */
function simulate(
  gate: AdaptiveInferenceGate,
  fromMs: number,
  toMs: number,
  scene: (t: number) => ReturnType<typeof mkHand>[],
  onTick?: (t: number) => void,
): number[] {
  const ran: number[] = [];
  for (let t = fromMs; t <= toMs; t += FRAME_MS) {
    onTick?.(t);
    if (gate.shouldInfer(t)) {
      ran.push(t);
      gate.observe(scene(t), t);
    }
  }
  return ran;
}
const perSecond = (ran: number[], fromMs: number, toMs: number) =>
  ran.filter((t) => t >= fromMs && t < toMs).length / ((toMs - fromMs) / 1000);

console.log('--- Hiện trạng thang degrade (logic thật, trước/sau không đổi) ---');
{
  const fast = Array(HAND_DEGRADATION_WINDOW).fill(20);
  const mid = Array(HAND_DEGRADATION_WINDOW).fill(HAND_DROP_FRAME_MEDIAN_MS + 10);
  const slow = Array(HAND_DEGRADATION_WINDOW).fill(HAND_DEGRADE_MEDIAN_MS + 20);
  check('trung vị 20 ms → none (tối đa 30 suy luận/s theo khóa camera)', decideHandDegradation(fast, false).action === 'none');
  check('trung vị >50 ms → drop-frames (~15/s)', decideHandDegradation(mid, false).action === 'drop-frames');
  check('trung vị >100 ms cả cửa sổ → degrade-to-cpu (320×240)', decideHandDegradation(slow, false).action === 'degrade-to-cpu');
  check('đã hạ cấp CPU → none (bỏ-khung tắt, tối đa 30/s ở CPU)', decideHandDegradation(slow, true).action === 'none');
  const u1 = decideUltraDegradation(HAND_ULTRA_DEGRADE_MEDIAN_MS + 10, true, false, null, T0);
  const u2 = decideUltraDegradation(HAND_ULTRA_DEGRADE_MEDIAN_MS + 10, true, false, u1.slowSinceMs, T0 + HAND_ULTRA_DEGRADE_SUSTAIN_MS);
  check('đã CPU + trung vị >150 ms bền 2 s → ultra 240×180, giới hạn 66 ms', u2.action === 'degrade-to-ultra' && HAND_ULTRA_INFERENCE_INTERVAL_MS === 66);
}

console.log('--- Hằng số lịch rảnh ---');
check('không tay: chờ ≥1000 ms (> grace 300 + báo khung 500)', HAND_IDLE_NO_HAND_AFTER_MS >= 1000, `${HAND_IDLE_NO_HAND_AFTER_MS}`);
check('không tay: chu kỳ tối thiểu 90 ms (~10/s sau lượng tử 30 fps)', HAND_IDLE_NO_HAND_INTERVAL_MS === 90);
check('đứng yên: chờ ≥1500 ms', HAND_IDLE_STILL_AFTER_MS >= 1500, `${HAND_IDLE_STILL_AFTER_MS}`);
check('đứng yên: chu kỳ tối thiểu 60 ms (~15/s sau lượng tử 30 fps)', HAND_IDLE_STILL_INTERVAL_MS === 60);

console.log('--- Không tay: đầy đủ lúc đầu, giảm đúng lịch, tay vào là đầy đủ ngay ---');
{
  const gate = new AdaptiveInferenceGate();
  gate.reset(T0);
  // 0–1 s đầu chưa thấy tay: vẫn đầy đủ (chưa kết luận rảnh).
  const early = simulate(gate, T0, T0 + 1000, () => []);
  check('1 s đầu không tay: ~30/s', perSecond(early, T0, T0 + 1000) >= 29, `${perSecond(early, T0, T0 + 1000)}`);
  // 2–5 s: đã rảnh → ~10/s.
  const idle = simulate(gate, T0 + 1000, T0 + 5000, () => []);
  const idleRate = perSecond(idle, T0 + 2000, T0 + 5000);
  check('không tay bền: ~10/s (9–11)', idleRate >= 9 && idleRate <= 11, `${idleRate.toFixed(2)}/s`);
  check('mode = idle-no-hand', gate.mode === 'idle-no-hand', gate.mode);
  check('đếm khung bỏ vì rảnh > 0', gate.idleSkipped > 0, `${gate.idleSkipped}`);
  // Tay xuất hiện lúc T0+5000 và di chuyển: khung suy luận đầu tiên thấy tay
  // phải đến trong ≤ 1 chu kỳ rảnh + 1 khung video (~133 ms), sau đó đầy đủ.
  const appearAt = T0 + 5000;
  let firstSeenAt = -1;
  const after = simulate(gate, appearAt, appearAt + 1000, (t) => {
    if (firstSeenAt < 0) firstSeenAt = t;
    const k = (t - appearAt) / 1000;
    return [mkHand(0.3 + 0.2 * k, 0.5)];
  });
  check('tay vào khung: phát hiện trong ≤133 ms', firstSeenAt - appearAt <= 134, `${(firstSeenAt - appearAt).toFixed(1)} ms`);
  const afterRate = perSecond(after, firstSeenAt + 100, appearAt + 1000);
  check('tay đang di chuyển: quay lại ~30/s ngay', afterRate >= 29, `${afterRate.toFixed(2)}/s`);
  check('mode = full khi tay di chuyển', gate.mode === 'full', gate.mode);
}

console.log('--- Tay đứng yên: giảm ~15/s; chụm/di chuyển/đẩy sâu là đầy đủ ngay ---');
{
  const gate = new AdaptiveInferenceGate();
  gate.reset(T0);
  const still = [mkHand(0.5, 0.5)];
  simulate(gate, T0, T0 + 1500, () => still);
  const idle = simulate(gate, T0 + 1500, T0 + 4500, () => still);
  const stillRate = perSecond(idle, T0 + 2500, T0 + 4500);
  check('tay đứng yên bền: ~15/s (14–16)', stillRate >= 14 && stillRate <= 16, `${stillRate.toFixed(2)}/s`);
  check('mode = idle-still', gate.mode === 'idle-still', gate.mode);
  // Chụm tại chỗ (lm9 không đổi, khe chụm hẹp dần): phải tỉnh ngay.
  const pinchAt = T0 + 4500;
  const pinch = simulate(gate, pinchAt, pinchAt + 500, (t) => {
    const k = Math.min(1, (t - pinchAt) / 200);
    return [mkHand(0.5, 0.5, 0.19, 0.12 - 0.1 * k)];
  });
  check('chụm tại chỗ khi đang rảnh-đứng-yên: ~30/s trở lại', perSecond(pinch, pinchAt + 150, pinchAt + 500) >= 28, `${perSecond(pinch, pinchAt + 150, pinchAt + 500).toFixed(2)}/s`);
}
{
  // Đẩy tay về phía camera (lm9 đứng yên, cỡ tay lớn dần) cũng phải tỉnh.
  const gate = new AdaptiveInferenceGate();
  gate.reset(T0);
  simulate(gate, T0, T0 + 3000, () => [mkHand(0.5, 0.5)]);
  check('trước khi đẩy sâu: idle-still', gate.mode === 'idle-still', gate.mode);
  const pushAt = T0 + 3000;
  const push = simulate(gate, pushAt, pushAt + 600, (t) => {
    const k = Math.min(1, (t - pushAt) / 300);
    return [mkHand(0.5, 0.5, 0.19 * (1 + 0.5 * k))];
  });
  check('đẩy sâu (cỡ tay đổi): ~30/s trở lại', perSecond(push, pushAt + 200, pushAt + 600) >= 28, `${perSecond(push, pushAt + 200, pushAt + 600).toFixed(2)}/s`);
}
{
  // Trôi chậm tích lũy: mỗi khung dịch < ngưỡng nhưng cộng dồn qua mốc neo
  // phải tỉnh (không kẹt rảnh khi tay bò chậm).
  const gate = new AdaptiveInferenceGate();
  gate.reset(T0);
  simulate(gate, T0, T0 + 3000, () => [mkHand(0.5, 0.5)]);
  const driftAt = T0 + 3000;
  let wokeAt = -1;
  simulate(gate, driftAt, driftAt + 2000, (t) => [mkHand(0.5 + 0.02 * ((t - driftAt) / 1000), 0.5)], (t) => {
    if (wokeAt < 0 && gate.mode === 'full' && t > driftAt + 100) wokeAt = t;
  });
  check('tay trôi chậm 0,02/s: tỉnh khỏi idle-still trong <1 s', wokeAt > 0 && wokeAt - driftAt < 1000, wokeAt > 0 ? `${(wokeAt - driftAt).toFixed(0)} ms` : 'không tỉnh');
}

console.log('--- Đang cầm vật: không bao giờ giảm tần suất ---');
{
  const gate = new AdaptiveInferenceGate();
  gate.reset(T0);
  gate.setHolding(true, T0);
  // Cầm mà tay đứng yên 4 s → vẫn 30/s.
  const held = simulate(gate, T0, T0 + 4000, () => [mkHand(0.5, 0.5)]);
  check('đang cầm + tay đứng yên 4 s: ~30/s', perSecond(held, T0 + 1000, T0 + 4000) >= 29, `${perSecond(held, T0 + 1000, T0 + 4000).toFixed(2)}/s`);
  // Cầm mà mất tay (grace/buông): vẫn đầy đủ để mốc 300 ms đúng giờ.
  const lost = simulate(gate, T0 + 4000, T0 + 6000, () => []);
  check('đang cầm + mất tay: ~30/s (không làm trễ tracking-lost)', perSecond(lost, T0 + 4000, T0 + 6000) >= 29, `${perSecond(lost, T0 + 4000, T0 + 6000).toFixed(2)}/s`);
  // Buông xong, tay vẫn đứng yên: còn 1,5 s đầy đủ rồi mới rảnh (grab lại ngay không trễ).
  gate.setHolding(false, T0 + 6000);
  const afterRelease = simulate(gate, T0 + 6000, T0 + 9000, () => [mkHand(0.5, 0.5)]);
  check('vừa buông: 1 s đầu vẫn ~30/s', perSecond(afterRelease, T0 + 6000, T0 + 7000) >= 29, `${perSecond(afterRelease, T0 + 6000, T0 + 7000).toFixed(2)}/s`);
  check('buông + đứng yên bền: về ~15/s', perSecond(afterRelease, T0 + 8000, T0 + 9000) <= 16, `${perSecond(afterRelease, T0 + 8000, T0 + 9000).toFixed(2)}/s`);
}

console.log('--- Không kẹt tần suất thấp / reset ---');
{
  const gate = new AdaptiveInferenceGate();
  gate.reset(T0);
  simulate(gate, T0, T0 + 4000, () => []); // rảnh không tay
  // Hai tay xuất hiện (đổi số tay) → đầy đủ.
  const two = simulate(gate, T0 + 4000, T0 + 5000, (t) => {
    const k = (t - (T0 + 4000)) / 1000;
    return [mkHand(0.35 + 0.05 * k, 0.5), mkHand(0.65 - 0.05 * k, 0.5)];
  });
  check('2 tay xuất hiện từ rảnh: ~30/s', perSecond(two, T0 + 4300, T0 + 5000) >= 29, `${perSecond(two, T0 + 4300, T0 + 5000).toFixed(2)}/s`);
  gate.reset(T0 + 5000);
  check('reset → mode full, idleSkipped về 0', gate.mode === 'full' && gate.idleSkipped === 0);
  const fresh = simulate(gate, T0 + 5000, T0 + 6000, () => []);
  check('phiên mới không tay 1 s đầu: ~30/s', perSecond(fresh, T0 + 5000, T0 + 6000) >= 29);
}

console.log('--- Dây nối controller/panel (tĩnh) ---');
{
  const ctrl = fs.readFileSync('src/hand-tracking/HandTrackingController.ts', 'utf8');
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check('controller dùng AdaptiveInferenceGate + shouldInfer trong vòng lặp', ctrl.includes('AdaptiveInferenceGate') && ctrl.includes('idleGate.shouldInfer'));
  check('controller observe kết quả detect (kể cả nhánh lỗi)', (ctrl.match(/idleGate\.observe/g) ?? []).length >= 2);
  check('controller reset cổng khi start/stop', (ctrl.match(/idleGate\.reset/g) ?? []).length >= 2);
  check('controller có setActivityHint cho panel báo đang cầm', ctrl.includes('setActivityHint'));
  check('giữ mặc định 640×480@30 (không hạ độ phân giải đầu vào)', ctrl.includes('width: { ideal: 640 }') && ctrl.includes('height: { ideal: 480 }'));
  check('thang degrade giữ nguyên 320×240 + ultra', ctrl.includes('width: { ideal: 320 }') && ctrl.includes('degradeToUltra'));
  check('panel báo holding cho controller mỗi khung', panel.includes('controller.setActivityHint(st.holding)'));
  check('panel: setStatus/setGrabbing/setHandSeen vẫn chỉ gọi khi đổi', panel.includes('if (nextStatus !== st.lastStatus)') && panel.includes('if (isHolding !== st.lastGrabbing)') && panel.includes('handSeenRef.current'));
  check('panel: HUD chẩn đoán chỉ ghi DOM khi chuỗi đổi', panel.includes('lastRotateDiagTextRef'));
  check('panel: heartbeat grip-state giữ nguyên (không dedupe)', panel.includes("'openlab:hand-grip-state'"));
}

console.log(`\nKết quả: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
