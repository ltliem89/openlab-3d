/**
 * Vòng 16 §6 (HAND-02) — Kiểm định giảm tải khi máy yếu (không cần camera
 * thật: helper thuần + khóa tĩnh wiring trong controller/panel).
 *
 * Chạy: npx tsx scripts/verify-vong16-hand-hardening.ts
 *
 * - decideHandDegradation: chưa đủ 30 mẫu → none; trung vị ≤ 50 → none;
 *   > 50 → drop-frames; > 100 → degrade-to-cpu; đã hạ cấp → none.
 * - Controller: frameRate 30, delegate CPU + video 320×240 khi hạ cấp,
 *   visibilitychange auto-pause (đăng ký + gỡ), panel nhận onDegraded.
 * - Giới hạn ghi trong helper: ngưỡng là heuristic, fps/latency thực tế
 *   trên máy yếu cần kiểm chứng bằng máy thật sau merge.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  decideHandDegradation,
  HAND_DEGRADATION_WINDOW,
  HAND_DROP_FRAME_MEDIAN_MS,
  HAND_DEGRADE_MEDIAN_MS,
} from '../src/hand-tracking/handMath';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

let passCount = 0;
let failCount = 0;
function assert(cond: boolean, label: string, extra?: string): void {
  if (cond) {
    passCount++;
    console.log(`  ✓ ${label}`);
  } else {
    failCount++;
    console.log(`  ✗ FAIL: ${label}${extra ? ` — ${extra}` : ''}`);
  }
}

console.log('--- decideHandDegradation (thuần) ---');
assert(HAND_DEGRADATION_WINDOW === 30, 'cửa sổ trượt = 30 frame');
assert(HAND_DROP_FRAME_MEDIAN_MS === 50, 'ngưỡng bỏ khung = 50 ms');
assert(HAND_DEGRADE_MEDIAN_MS === 100, 'ngưỡng hạ cấp = 100 ms');

const rep = (v: number, n = 30) => Array.from({ length: n }, () => v);
assert(decideHandDegradation([], false).action === 'none', '0 mẫu → none');
assert(decideHandDegradation(rep(120, 10), false).action === 'none', '10 mẫu (chưa đủ 30) → none kể cả khi chậm');
assert(decideHandDegradation(rep(29, 29), false).action === 'none', '29 mẫu → none (chưa đủ cửa sổ)');
assert(decideHandDegradation(rep(20), false).action === 'none', 'trung vị 20 ms → none');
assert(decideHandDegradation(rep(50), false).action === 'none', 'trung vị đúng 50 ms → none (ngưỡng > 50)');
assert(decideHandDegradation(rep(51), false).action === 'drop-frames', 'trung vị 51 ms → drop-frames');
assert(decideHandDegradation(rep(60), false).action === 'drop-frames', 'trung vị 60 ms → drop-frames');
assert(decideHandDegradation(rep(100), false).action === 'drop-frames', 'trung vị đúng 100 ms → drop-frames (chưa > 100)');
assert(decideHandDegradation(rep(101), false).action === 'degrade-to-cpu', 'trung vị 101 ms → degrade-to-cpu');
assert(decideHandDegradation(rep(120), false).action === 'degrade-to-cpu', 'trung vị 120 ms → degrade-to-cpu');
assert(decideHandDegradation(rep(120), true).action === 'none', 'đã hạ cấp rồi → none (một chiều, không hạ thêm)');
assert(decideHandDegradation(rep(60), true).action === 'none', 'đã hạ cấp + trung vị 60 → none');
{
  // Trung vị chống nhiễu: 1 frame 500 ms không kéo quyết định.
  const samples = [...rep(20, 29), 500];
  assert(decideHandDegradation(samples, false).action === 'none', '29 frame 20 ms + 1 frame 500 ms → none (trung vị vẫn 20)');
}
{
  // Trung vị của số chẵn: 15×20 + 15×80 → (20+80)/2 = 50 → none.
  const samples = [...rep(20, 15), ...rep(80, 15)];
  const d = decideHandDegradation(samples, false);
  assert(d.action === 'none' && d.medianMs === 50, '15×20 + 15×80 → trung vị 50 → none', `median=${d.medianMs}`);
}
{
  // 16×80 + 14×20 → trung vị 80 → drop-frames.
  const samples = [...rep(80, 16), ...rep(20, 14)];
  const d = decideHandDegradation(samples, false);
  assert(d.action === 'drop-frames' && d.medianMs === 80, '16×80 + 14×20 → trung vị 80 → drop-frames', `median=${d.medianMs}`);
}
{
  // Chỉ xét 30 mẫu gần nhất: 30 mẫu cũ 200 ms + 30 mẫu mới 20 ms → none.
  const samples = [...rep(200, 30), ...rep(20, 30)];
  const d = decideHandDegradation(samples, false);
  assert(d.action === 'none' && d.sampleCount === 30, 'chỉ 30 mẫu gần nhất được xét (cũ 200 ms bị loại)', `median=${d.medianMs}`);
}

console.log('\n--- Wiring: controller + panel ---');
const ctrlSrc = read('src/hand-tracking/HandTrackingController.ts');
assert(
  ctrlSrc.includes('frameRate: { ideal: 30, max: 30 }'),
  'getUserMedia khóa frameRate ideal 30 / max 30',
);
assert(ctrlSrc.includes('decideHandDegradation('), 'vòng lặp gọi decideHandDegradation');
assert(ctrlSrc.includes('inferenceSamples.push('), 'vòng lặp đo thời gian inference mỗi frame');
assert(
  ctrlSrc.includes("delegate: 'CPU'") && ctrlSrc.includes('degradeToCpu'),
  'hạ cấp tạo lại landmarker delegate CPU',
);
assert(
  ctrlSrc.includes('width: { ideal: 320 }') && ctrlSrc.includes('height: { ideal: 240 }'),
  'hạ cấp giảm video xuống 320×240',
);
assert(
  // GĐ4: câu hạ cấp nay nằm trong bảng i18n (vi.ts, key handDegradedCpu)
  // thay vì literal trong controller — panel dịch theo kind rồi hiện ở
  // dòng trạng thái. Câu thiết kế không đổi.
  read('src/i18n/vi.ts').includes("handDegradedCpu: 'Máy yếu — đã giảm chất lượng nhận diện (CPU, 320×240)'") &&
    read('src/components/hand-tracking/HandCameraPanel.tsx').includes("'layout.handDegradedCpu'"),
  'thông báo hạ cấp đúng câu thiết kế',
);
assert(
  ctrlSrc.includes("document.addEventListener('visibilitychange'") &&
    ctrlSrc.includes("document.removeEventListener('visibilitychange'"),
  'visibilitychange: đăng ký khi start, gỡ khi stop',
);
assert(ctrlSrc.includes('this.paused = true'), 'tab ẩn → paused = true (dừng inference)');
assert(
  // GĐ4: signature mở rộng thêm kind ('cpu' | 'ultra') để panel phân biệt
  // nấc CPU cũ với nấc cuối (nấc cuối hiện thêm toast "máy yếu") — vẫn là
  // callback onDegraded riêng, không dùng onError (hành vi không đổi).
  // GĐ4 đổi dạng tham số: messageVi bỏ, panel tự dịch theo kind.
  ctrlSrc.includes("onDegraded?: (kind: 'cpu' | 'ultra') => void") &&
    ctrlSrc.includes("onDegraded?.('cpu')") &&
    ctrlSrc.includes("onDegraded?.('ultra')"),
  'start() nhận callback onDegraded riêng (không dùng onError)',
);
const panelSrc = read('src/components/hand-tracking/HandCameraPanel.tsx');
assert(
  // GĐ4: callback onDegraded của panel setStatus(text) — text dịch từ
  // handDegradedCpu/handWeakMachine theo kind, guard lastStatus — hiện
  // ở dòng trạng thái (không qua onError). Dạng cũ setStatus(msg) đã hết.
  panelSrc.includes('setStatus(text)') && panelSrc.includes('Vòng 16 §6') && panelSrc.includes("'layout.handDegradedCpu'"),
  'panel hiện thông báo hạ cấp ở dòng trạng thái',
);

const mathSrc = read('src/hand-tracking/handMath.ts');
assert(
  mathSrc.includes('không tuyên bố con số hiệu năng') ||
    mathSrc.includes('cần kiểm chứng bằng máy thật'),
  'helper ghi rõ giới hạn: số thực tế cần máy thật sau merge',
);

// ------------------------------------------------------------------- Summary
console.log('\n================================================================');
console.log(`🏁 VERIFICATION COMPLETE: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
