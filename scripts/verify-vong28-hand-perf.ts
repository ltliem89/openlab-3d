/**
 * GĐ4 (Iron Man) — Mượt mà + máy yếu: HUD đo + nấc degrade cuối + sửa vẽ
 * overlay/state theo khung + giảm tải render khi tay bật.
 * Lộ trình: docs/implementation/HAND_ROADMAP_IRONMAN.md §5 (GĐ4), §4.2
 * thắng 2/3/5/6/7/8, §4.3 (HUD + ngưỡng), §8.1 (script GĐ4).
 * Doc GĐ4: docs/implementation/HAND_GD4_PERF.md.
 *
 * Kiểm (thuần + tĩnh, không cần camera/tay thật):
 * - Nấc degrade cuối (decideUltraDegradation): median > 150 ms kéo dài
 *   ~2 s TRONG KHI đã hạ cấp CPU → 'degrade-to-ultra'; chưa đủ 2 s → đếm;
 *   median ≤ 150 → đếm lại; chưa hạ cấp CPU → không hạ (nấc CPU đi trước);
 *   đã ở nấc cuối → không hạ thêm; median NaN → không hạ. Ngưỡng cũ
 *   50/100 ms của decideHandDegradation KHÔNG đổi (hồi quy).
 * - Cổng Web Worker (shouldTryWebWorker): chỉ true khi cả 3 cùng xấu
 *   (render < 30 fps + inference > 100 ms + trễ > 250 ms); một điều kiện
 *   tốt là đủ để false; latency null → false.
 * - Dây nối: controller (degradeToUltra 240×180 @15fps + throttle 15 Hz +
 *   ép 1 tay + ghi handPerfStats + reset khi stop), panel (draw chỉ resize
 *   khi đổi kích thước + vẽ thưa khi thu nhỏ + setStatus/setGrabbing/
 *   setHandSeen chỉ gọi khi đổi + dispatch camera-state/toast/frameAtMs),
 *   viewport (đo độ trễ tay→vật + mờ tia khi cầm tay + thu guide khi
 *   camera bật + renderCount), App (nghe camera-state → thu modal Neural;
 *   nghe toast → notify), PerfHud (?perf=1: FPS render thật + 5 số tay),
 *   i18n (key mới vi+en).
 * - Thắng 2 (tách inference khỏi render): kiểm currentTime + tab ẩn +
 *   khóa 30 fps vẫn còn (xác nhận, không xây lại).
 * - One Euro β vẫn = 0 (không tune khi chưa có số đo máy thật).
 * - Hồi quy: mẫu assert GĐ1/GĐ2/GĐ3 (mapper, hiệu chuẩn, đóng băng Z,
 *   cổng 2 tay, phân loại ngón) vẫn xanh.
 *
 * Giới hạn: cảm giác HUD + nấc cuối + mờ tia + thu panel chỉ kiểm được
 * bằng tay thật + camera thật + máy yếu thật sau merge (xem doc GĐ4 §5).
 * Chạy: npx tsx scripts/verify-vong28-hand-perf.ts
 */
import * as fs from 'node:fs';
import {
  benchPointFromHand,
  calibrateDepthReference,
  classifyFingerPose,
  decideHandDegradation,
  decideUltraDegradation,
  DepthTrustTracker,
  HAND_ULTRA_DEGRADE_MEDIAN_MS,
  HAND_ULTRA_DEGRADE_SUSTAIN_MS,
  HAND_ULTRA_INFERENCE_INTERVAL_MS,
  HAND_ULTRA_RESOLUTION_HEIGHT,
  HAND_ULTRA_RESOLUTION_WIDTH,
  handSizePx,
  TwoHandGate,
} from '../src/hand-tracking/handMath';
import type { Landmark } from '../src/hand-tracking/handMath';
import { shouldTryWebWorker } from '../src/hand-tracking/handPerf';
import type { HandPerfSnapshot } from '../src/hand-tracking/handPerf';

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
const approx = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

// Đồng hồ test bắt đầu ở t=10000 (tránh bẫy sentinel 0 của các tracker).
const T0 = 10000;

// --- Bàn tay tổng hợp (rút gọn từ verify-vong27) ---------------------------
function mkHand(opts: {
  cx?: number;
  cy?: number;
  sizePx?: number;
  pose?: 'open' | 'pinch' | 'fist';
}): Landmark[] {
  const cx = opts.cx ?? 0.5;
  const cy = opts.cy ?? 0.5;
  const sizePx = opts.sizePx ?? 140;
  const pose = opts.pose ?? 'open';
  const dy = sizePx / 480;
  const p = (x: number, y: number, z = 0): Landmark => ({ x, y, z });
  const lm: Landmark[] = new Array(21);
  lm[0] = p(cx, cy + dy);
  lm[1] = p(cx - 0.05, cy + dy * 0.8);
  lm[2] = p(cx - 0.09, cy + dy * 0.55);
  lm[3] = p(cx - 0.13, cy + dy * 0.3);
  lm[4] =
    pose === 'pinch'
      ? p(cx - 0.045, cy - 0.13)
      : pose === 'fist'
        ? p(cx - 0.02, cy + 0.05)
        : p(cx - 0.19, cy + 0.04);
  lm[5] = p(cx - 0.03, cy + 0.02);
  lm[6] = p(cx - 0.04, cy - 0.05);
  lm[7] = p(cx - 0.045, cy - 0.1);
  lm[8] =
    pose === 'pinch'
      ? p(cx - 0.045, cy - 0.13)
      : pose === 'fist'
        ? p(cx - 0.02, cy + 0.05)
        : p(cx - 0.05, cy - 0.19);
  lm[9] = p(cx, cy);
  lm[10] = p(cx + 0.03, cy + 0.02);
  lm[11] = p(cx + 0.035, cy - 0.05);
  lm[12] =
    pose === 'fist'
      ? p(cx + 0.02, cy + 0.05)
      : p(cx + 0.04, cy - 0.19);
  lm[13] = p(cx + 0.06, cy + 0.02);
  lm[14] = p(cx + 0.065, cy - 0.05);
  lm[15] = p(cx + 0.07, cy - 0.1);
  lm[16] =
    pose === 'fist'
      ? p(cx + 0.03, cy + 0.05)
      : p(cx + 0.07, cy - 0.18);
  lm[17] = p(cx + 0.09, cy + 0.02);
  lm[18] = p(cx + 0.095, cy - 0.05);
  lm[19] = p(cx + 0.1, cy - 0.1);
  lm[20] =
    pose === 'fist'
      ? p(cx + 0.04, cy + 0.05)
      : p(cx + 0.1, cy - 0.17);
  return lm;
}

/** Quét các lần gọi setX( trong panel: mỗi lần gọi phải có guard đổi giá trị
 * trong 6 dòng trước đó (trừ lần gọi 1 lần lúc khởi tạo, liệt kê riêng). */
function unguardedCalls(
  src: string,
  call: string,
  guards: string[],
  allowedOnce: string[],
): number[] {
  const lines = src.split('\n');
  const bad: number[] = [];
  lines.forEach((line, i) => {
    if (!line.includes(call)) return;
    if (line.includes('useState')) return;
    if (allowedOnce.some((a) => line.includes(a))) return;
    const window = lines.slice(Math.max(0, i - 6), i + 1).join('\n');
    if (!guards.some((g) => window.includes(g))) bad.push(i + 1);
  });
  return bad;
}

// --- 1. Nấc degrade cuối (thuần) --------------------------------------------
console.log('1. decideUltraDegradation (nấc cuối 240×180 + 15 Hz)');
{
  check('hằng số nấc cuối: median 150 ms / bền 2000 ms / 66 ms / 240×180',
    HAND_ULTRA_DEGRADE_MEDIAN_MS === 150 &&
    HAND_ULTRA_DEGRADE_SUSTAIN_MS === 2000 &&
    HAND_ULTRA_INFERENCE_INTERVAL_MS === 66 &&
    HAND_ULTRA_RESOLUTION_WIDTH === 240 &&
    HAND_ULTRA_RESOLUTION_HEIGHT === 180);
  check('median 160 lần đầu (đã CPU) → đếm, chưa hạ',
    (() => {
      const r = decideUltraDegradation(160, true, false, null, T0);
      return r.action === 'none' && r.slowSinceMs === T0;
    })());
  check('median 160 sau 1999 ms → vẫn đếm (chưa đủ 2 s)',
    decideUltraDegradation(160, true, false, T0, T0 + 1999).action === 'none');
  check('median 160 sau đúng 2000 ms → degrade-to-ultra',
    decideUltraDegradation(160, true, false, T0, T0 + 2000).action === 'degrade-to-ultra');
  check('median đúng 150 ms → không hạ + đếm lại từ đầu',
    (() => {
      const r = decideUltraDegradation(150, true, false, T0, T0 + 5000);
      return r.action === 'none' && r.slowSinceMs === null;
    })());
  check('median 140 ms → không hạ + đếm lại từ đầu',
    (() => {
      const r = decideUltraDegradation(140, true, false, T0, T0 + 5000);
      return r.action === 'none' && r.slowSinceMs === null;
    })());
  check('chưa hạ cấp CPU (median 200) → không hạ nấc cuối',
    (() => {
      const r = decideUltraDegradation(200, false, false, null, T0);
      return r.action === 'none' && r.slowSinceMs === null;
    })());
  check('đã ở nấc cuối → không hạ thêm',
    (() => {
      const r = decideUltraDegradation(200, true, true, T0, T0 + 5000);
      return r.action === 'none' && r.slowSinceMs === null;
    })());
  check('median NaN → không hạ + đếm lại',
    (() => {
      const r = decideUltraDegradation(NaN, true, false, T0, T0 + 5000);
      return r.action === 'none' && r.slowSinceMs === null;
    })());
}

// --- 2. Ngưỡng cũ 50/100 ms KHÔNG đổi (hồi quy decideHandDegradation) ------
console.log('2. decideHandDegradation cũ (50/100 ms không đổi)');
{
  const samples = (median: number) => Array.from({ length: 30 }, () => median);
  check('median 60 ms → drop-frames (nấc 50 giữ nguyên)',
    decideHandDegradation(samples(60), false).action === 'drop-frames');
  check('median 120 ms → degrade-to-cpu (nấc 100 giữ nguyên)',
    decideHandDegradation(samples(120), false).action === 'degrade-to-cpu');
  check('median 40 ms → none',
    decideHandDegradation(samples(40), false).action === 'none');
  check('chưa đủ 30 mẫu → none (chưa kết luận)',
    decideHandDegradation(samples(200).slice(0, 29), false).action === 'none');
  check('đã hạ cấp rồi → none (một chiều, không hạ thêm)',
    decideHandDegradation(samples(200), true).action === 'none');
  check('median đúng 100 ms → drop-frames (phải > 100 mới hạ CPU)',
    decideHandDegradation(samples(100), false).action === 'drop-frames');
}

// --- 3. Cổng Web Worker (thuần) ----------------------------------------------
console.log('3. shouldTryWebWorker (cổng quyết định — chỉ đánh giá, không xây)');
{
  const base: HandPerfSnapshot = {
    inferenceMedianMs: 120,
    inferenceSamples: 30,
    droppedFrames: 40,
    delegate: 'CPU',
    resolution: '320×240',
    latencyMs: 300,
    renderFps: 20,
  };
  check('cả 3 cùng xấu → true (đủ điều kiện CÂN NHẮC Worker)',
    shouldTryWebWorker(base) === true);
  check('render 30 fps (đủ nhanh) → false',
    shouldTryWebWorker({ ...base, renderFps: 30 }) === false);
  check('inference đúng 100 ms → false (phải > 100)',
    shouldTryWebWorker({ ...base, inferenceMedianMs: 100 }) === false);
  check('trễ đúng 250 ms → false (phải > 250)',
    shouldTryWebWorker({ ...base, latencyMs: 250 }) === false);
  check('latency chưa đo (null) → false (không kết luận bừa)',
    shouldTryWebWorker({ ...base, latencyMs: null }) === false);
  check('render 60 fps → false (cảnh 3D không phải nút thắt)',
    shouldTryWebWorker({ ...base, renderFps: 60 }) === false);
  check('inference nhanh (20 ms) → false (thang degrade đã xử lý)',
    shouldTryWebWorker({ ...base, inferenceMedianMs: 20 }) === false);
}

// --- 4. Dây nối controller ---------------------------------------------------
console.log('4. Dây nối controller (nấc cuối + kho số đo)');
{
  const ctrl = fs.readFileSync(new URL('../src/hand-tracking/HandTrackingController.ts', import.meta.url), 'utf8');
  check('controller có degradeToUltra', ctrl.includes('degradeToUltra'));
  check('nấc cuối: video 240×180 @ 15 fps',
    ctrl.includes('HAND_ULTRA_RESOLUTION_WIDTH') &&
    ctrl.includes('HAND_ULTRA_RESOLUTION_HEIGHT') &&
    ctrl.includes('frameRate: { ideal: 15, max: 15 }'));
  check('nấc cuối: giới hạn inference 15 Hz (throttle 66 ms)',
    ctrl.includes('HAND_ULTRA_INFERENCE_INTERVAL_MS'));
  check('nấc cuối: ép về 1 tay + reset cổng hiệu năng',
    ctrl.includes('degradeToUltra') &&
    ctrl.includes('this.numHands = 1') &&
    ctrl.includes('this.gate.reset()'));
  // GĐ4: onDegraded nhận kind ('cpu' | 'ultra') — panel tự dịch câu theo
  // kind (handDegradedCpu / handWeakMachine) và nấc cuối hiện thêm toast
  // "máy yếu" qua 'openlab:toast' (phía panel). Check theo chữ ký hiện
  // tại của controller + dây nối toast ở panel (gộp 1 check, giữ tổng 69).
  const panel28 = fs.readFileSync(new URL('../src/components/hand-tracking/HandCameraPanel.tsx', import.meta.url), 'utf8');
  check('nấc cuối: báo panel với kind ultra (để hiện toast)',
    ctrl.includes("onDegraded?: (kind: 'cpu' | 'ultra') => void") && ctrl.includes("onDegraded?.('ultra')") &&
      panel28.includes("kind === 'ultra'") && panel28.includes("'openlab:toast'"));
  check('controller ghi kho số đo tay cho HUD (updateHandPerfStats)',
    ctrl.includes('updateHandPerfStats'));
  check('controller đếm khung bỏ (droppedFrames)',
    ctrl.includes('droppedFrames'));
  check('stop() reset nấc cuối + kho số đo (HUD không hiện số phiên cũ)',
    ctrl.includes('this.ultraDegraded = false') && ctrl.includes('resetHandPerfStats()'));
  check('setNumHands chặn bật 2 tay khi đã hạ cấp (chốt chặn thứ hai)',
    ctrl.includes('n === 2 && (this.degraded || this.ultraDegraded)'));
  check('kho số đo tay có đủ 6 trường (perfStats)',
    (() => {
      const ps = fs.readFileSync(new URL('../src/three-runtime/perfStats.ts', import.meta.url), 'utf8');
      return (
        ps.includes('handPerfStats') &&
        ps.includes('inferenceMedianMs') &&
        ps.includes('droppedFrames') &&
        ps.includes('delegate') &&
        ps.includes('resolution') &&
        ps.includes('latencyMs') &&
        ps.includes('renderCount')
      );
    })());
}

// --- 5. Dây nối panel (thắng 5 + thắng 6) ------------------------------------
console.log('5. Dây nối panel (vẽ overlay + state theo khung)');
{
  const panel = fs.readFileSync(new URL('../src/components/hand-tracking/HandCameraPanel.tsx', import.meta.url), 'utf8');
  check('draw() chỉ resize canvas khi kích thước video đổi (thắng 5)',
    panel.includes('if (canvas.width !== w || canvas.height !== h)'));
  check('panel thu nhỏ: vẽ khung xương tối đa mỗi 2 khung (thắng 5)',
    panel.includes('drawCountRef.current % 2') && panel.includes('minimizedRef'));
  check('mọi lần vẽ đều qua drawThrottled (không còn draw() trực tiếp)',
    (() => {
      // Bỏ dòng comment (chữ "draw()" trong chú thích không phải lời gọi).
      const code = panel.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
      const direct = code.match(/(?<![A-Za-z])draw\(/g) ?? [];
      const throttled = code.match(/drawThrottled\(/g) ?? [];
      // draw( trực tiếp chỉ còn 1 lần — bên trong drawThrottled; 4 lần gọi
      // drawThrottled (nhánh mất tay + nhánh con trỏ V53 + nhánh có frame/neo
      // + nhánh hiệu chuẩn cá nhân GĐ1 làn B2 14/12/2026).
      // V53 thêm nhánh con trỏ nên 2 -> 3; GĐ1 B2 thêm hiệu chuẩn nên 3 -> 4.
      return direct.length === 1 && throttled.length === 4;
    })());
  check('setStatus chỉ gọi khi chuỗi đổi (thắng 6 — quét mọi call site)',
    unguardedCalls(panel, 'setStatus(', ['lastStatus'], ["setStatus('Đang mở camera…')"]).length === 0);
  check('setGrabbing chỉ gọi khi đổi (thắng 6)',
    unguardedCalls(panel, 'setGrabbing(', ['lastGrabbing'], []).length === 0);
  check('setHandSeen chỉ gọi khi đổi (thắng 6)',
    unguardedCalls(panel, 'setHandSeen(', ['handSeenRef'], []).length === 0);
  check('vị trí tay/vận tốc/s_ref/trạng thái slot đi qua ref, không qua state',
    panel.includes('stateRef = useRef') &&
    panel.includes('st.sRef') &&
    panel.includes('st.velocity') &&
    !panel.includes('useState<BenchPoint'));
  check('panel báo camera bật/tắt qua openlab:hand-camera-state',
    panel.includes("'openlab:hand-camera-state'") &&
    panel.includes('detail: { on: true }') &&
    panel.includes('detail: { on: false }'));
  check('panel dispatch toast nấc cuối qua openlab:toast (key i18n)',
    panel.includes("'openlab:toast'") && panel.includes('layout.handWeakMachine'));
  check('hand-cursor mang frameAtMs để viewport đo độ trễ',
    panel.includes('frameAtMs: number') && panel.includes('frameAtMs: nowMs'));
}

// --- 6. Dây nối viewport (độ trễ + mờ tia + thu guide) -----------------------
console.log('6. Dây nối viewport (độ trễ + giảm tải render)');
{
  const vp = fs.readFileSync(new URL('../src/three-runtime/LabViewport3D.tsx', import.meta.url), 'utf8');
  check('viewport đo độ trễ tay→vật từ frameAtMs (ghi handPerfStats)',
    vp.includes('latencySeqApplied') &&
    vp.includes('cursorReceivedAtMs') &&
    vp.includes('updateHandPerfStats({ latencyMs'));
  check('viewport mờ tia neural khi tay cầm vật (edge-triggered)',
    vp.includes('handBeamDimRef') &&
    vp.includes('setBeamGroupDimmed(neuralSynapseBeamGroupRef.current, wantDim)'));
  check('viewport nghe camera-state → thu thẻ hướng dẫn (guideForceCollapsed)',
    vp.includes("'openlab:hand-camera-state'") &&
    vp.includes('handCameraOn') &&
    vp.includes('isNeuralSynapseIntroOpen ||') &&
    vp.includes('handCameraOn;'));
  check('viewport đếm frame render thật (renderCount → PerfHud tính FPS)',
    vp.includes('updatePerfRenderStats') &&
    fs.readFileSync(new URL('../src/three-runtime/perfStats.ts', import.meta.url), 'utf8').includes('renderCount += 1'));
}

// --- 7. Dây nối App + PerfHud + i18n ------------------------------------------
console.log('7. Dây nối App + PerfHud + i18n');
{
  const app = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  check('App nghe camera-state → thu modal Neural thành pill (chỉ khi đang mở)',
    app.includes("'openlab:hand-camera-state'") &&
    app.includes('showNeuralModalRef') &&
    app.includes('setNeuralModalMinimized(true)'));
  check('App nghe openlab:toast → đẩy vào hàng đợi toast Z2',
    app.includes("'openlab:toast'") && app.includes('notify(d.message'));
  const hud = fs.readFileSync(new URL('../src/components/panels/PerfHud.tsx', import.meta.url), 'utf8');
  check('PerfHud (?perf=1) đọc kho số đo tay + FPS render thật',
    hud.includes('handPerfStats') &&
    hud.includes('prevRenderCountRef') &&
    hud.includes("t('perf.renderFps'") &&
    hud.includes("t('perf.hand'"));
  check('khối tay chỉ hiện khi camera đã chạy (có mẫu inference)',
    hud.includes('hand.samples > 0'));
  const vi = fs.readFileSync(new URL('../src/i18n/vi.ts', import.meta.url), 'utf8');
  const en = fs.readFileSync(new URL('../src/i18n/en.ts', import.meta.url), 'utf8');
  check('i18n: key handWeakMachine có ở cả vi + en',
    vi.includes('handWeakMachine') && en.includes('handWeakMachine'));
  check('i18n: key perf.renderFps + perf.hand có ở cả vi + en',
    vi.includes('renderFps') && en.includes('renderFps') &&
    vi.includes("hand: 'Tay:") && en.includes("hand: 'Hand:"));
  check('i18n: placeholder perf.hand khớp vi/en ({median} {latency} {dropped} {delegate} {resolution})',
    ['{median}', '{latency}', '{dropped}', '{delegate}', '{resolution}'].every(
      (p) => vi.includes(p) && en.includes(p),
    ));
}

// --- 8. Thắng 2: tách inference khỏi render (xác nhận, không xây lại) --------
console.log('8. Thắng 2 — tách inference khỏi render (xác nhận cơ chế có sẵn)');
{
  const ctrl = fs.readFileSync(new URL('../src/hand-tracking/HandTrackingController.ts', import.meta.url), 'utf8');
  check('chỉ inference khi video có frame mới (bỏ khung trùng)',
    ctrl.includes('currentTime !== this.lastVideoTimeMs'));
  check('tab ẩn → tạm dừng inference hẳn (visibilitychange)',
    ctrl.includes('visibilitychange') && ctrl.includes('this.paused = true'));
  check('khóa camera 30 fps (inference tối đa 30 Hz)',
    ctrl.includes('frameRate: { ideal: 30, max: 30 }'));
  check('vòng lặp inference chạy bằng rAF riêng, không chặn render',
    ctrl.includes('requestAnimationFrame(loop)'));
}

// --- 9. One Euro β (Vòng 48 tune — thay khóa β = 0 cũ) ----------------------
// Vòng 48: β X/H = 1,0, β Z = 0,5 + trần cutoff 4 Hz (X/H) / 3 Hz (Z),
// đo bằng harness tốc độ (script V48 §1). Khóa β = 0 cũ bị thay thế có
// lý do — xem doc V48 §2 (không tune lén: giá trị khóa tại đây).
console.log('9. One Euro β (Vòng 48)');
{
  const hm = fs.readFileSync(new URL('../src/hand-tracking/handMath.ts', import.meta.url), 'utf8');
  const panel = fs.readFileSync(new URL('../src/components/hand-tracking/HandCameraPanel.tsx', import.meta.url), 'utf8');
  check('OneEuroFilter mặc định beta = 0 (constructor không đổi)',
    hm.includes('beta = 0'));
  check('OneEuroFilter có trần cutoff maxCutoff (Vòng 48)',
    hm.includes('maxCutoff') && hm.includes('Math.min(this.maxCutoff,'));
  // 13/12/2026 (lệnh user: tốc độ tay): lọc điểm tay chuyển về factory
  // makeHandPointFilters() trong handMath, β/trần cao hơn để giảm trễ.
  check('handMath factory: filter X β = 2,5 + trần 6 Hz (13/12/2026)',
    hm.includes('x: new OneEuroFilter(1.0, 2.5, 2.0, 6)') && panel.includes('makeHandPointFilters()'));
  check('handMath factory: filter Z β = 1,5 + trần 5 Hz (13/12/2026)',
    hm.includes('z: new OneEuroFilter(0.8, 1.5, 2.0, 5)'));
  check('handMath factory: filter H β = 2,5 + trần 6 Hz (13/12/2026)',
    hm.includes('h: new OneEuroFilter(1.0, 2.5, 2.0, 6)'));
}

// --- 10. Hồi quy GĐ1–GĐ3 (mẫu) -----------------------------------------------
console.log('10. Hồi quy GĐ1–GĐ3 (mẫu assert)');
{
  check('mapper mới: tay lên → cao lên (GĐ1)',
    benchPointFromHand({ x: 0.5, y: 0.3, z: 0 }, 140, 121.6, 0).heightM >
    benchPointFromHand({ x: 0.5, y: 0.5, z: 0 }, 140, 121.6, 0).heightM);
  check("nắm đấm phân loại đúng 'fist' (GĐ1)", classifyFingerPose(mkHand({ pose: 'fist' })) === 'fist');
  check("chụm đúng 'pinch' — 3 ngón kia xòe (GĐ1)", classifyFingerPose(mkHand({ pose: 'pinch' })) === 'pinch');
  check('hiệu chuẩn: 15 mẫu ổn định → ok (GĐ2)',
    (() => {
      const samples = Array.from({ length: 15 }, (_, i) => 140 + (i % 3) - 1);
      const res = calibrateDepthReference(samples);
      return res.ok && res.sRef !== null && Math.abs(res.sRef - 140) < 1;
    })());
  check('luật đóng băng Z: nhảy cỡ > 25% → đóng băng (GĐ2)',
    (() => {
      const d = new DepthTrustTracker();
      const hand = mkHand({ sizePx: 140 });
      const in1 = { s: handSizePx(hand, 640, 480), sRef: 121.6, palmNormalAbsZ: 0.9, inFrame: true };
      d.update(in1);
      return d.update({ ...in1, s: in1.s * 1.5 }).trusted === false;
    })());
  check('cổng 2 tay: median đúng 40 ms → không bật (GĐ3)',
    new TwoHandGate().update(40, 30, T0, false) === false);
  check('cổng 2 tay: median 39 ms đủ 5 s → bật (GĐ3)',
    (() => {
      const g = new TwoHandGate();
      g.update(39, 30, T0, false);
      return g.update(39, 30, T0 + 5000, false) === true;
    })());
}

console.log(`\nGĐ4 hand-perf: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
