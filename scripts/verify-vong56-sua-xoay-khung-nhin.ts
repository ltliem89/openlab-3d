/**
 * Vòng 56 — Sửa xoay khung nhìn 2 tay, BƯỚC 0: HUD chẩn đoán — Phiên 17 §2.1
 * bước 0; thiết kế THIET_KE_V56_SUA_XOAY_KHUNG_NHIN.md §3 (HUD 6 trường +
 * bộ đếm chẩn đoán), §6 (ranh giới không đụng), §7 (ngân sách chunk), §8.1.
 * Bước 0 CHỈ đo, KHÔNG sửa ngưỡng/gain nào.
 *
 * §1 hằng số xoay + cổng 2 tay giữ nguyên (guard chống sửa lén).
 * §2 HUD hiện đủ 6 trường + bộ đếm chẩn đoán (tĩnh — chip panel + kho
 *   handPerfStats + ?perf=1 + i18n key).
 * §3 bộ đếm intent/confirm/kill/khung-chậm nối đúng chỗ (tĩnh — thứ tự
 *   đếm khung chậm TRƯỚC kill-switch; kill-switch vẫn reset ở > 50 ms).
 * §4 fixture tay nhỏ ×0,8 — P không phụ thuộc cỡ tay (chức năng, từ handMath).
 * §5 chunk 2 mức (cứng < 1.048.576 B; cảnh báo ≤ 1.030.000 B) + độ tăng so
 *   với 1.015.417 B. KHÔNG yêu cầu bump khóa chunk/GOAL ở bước 0 — bump ở
 *   cuối vòng V56 (sau bước 2) khi chunk chốt (tiền lệ V53/V54/V55).
 *
 * CHƯA LÀM (ghi rõ, không kiểm tra giả): 5 mục harness sửa lỗi ở thiết kế
 * §8.1 mục 1–5 (P = 0,15 + nhiễu σ 0,05 → tỉ lệ confirm; median 54 ms →
 * không bị giết oan; P₀ = +0,08 → xoay 2 chiều; span +12% + P = 0,2 →
 * tie-break khóa; push/pull không đổi ψ → twist idle) — thêm sau khi sửa
 * xong ở bước 2. M5 tay thật (M5a/M5c/M5h/M5d/M5e) đo sau sửa, không phải
 * việc của script này.
 *
 * Chạy: npx tsx scripts/verify-vong56-sua-xoay-khung-nhin.ts
 * (chạy sau build — §5 đọc chunk thật trong dist/.)
 */
import * as fs from 'node:fs';
import {
  HAND_TWO_HANDS_GATE_MEDIAN_MS,
  HAND_VIEWPORT_ROTATE_CONFIRM_MS,
  HAND_VIEWPORT_ROTATE_DEADZONE,
  HAND_VIEWPORT_ROTATE_ENTER,
  HAND_VIEWPORT_ROTATE_EXIT,
  HAND_VIEWPORT_ROTATE_K_DEG_PER_S,
  HAND_VIEWPORT_ROTATE_MAX_DEG,
  HAND_VIEWPORT_ROTATE_MAX_DEG_PER_S,
  HAND_VIEWPORT_ROTATE_SIGN,
  HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS,
  HAND_VIEWPORT_ROTATE_STOP_MS,
  handSizePx,
  TwoHandViewportRotateTracker,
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

/**
 * Fixture tay mở (bàn tay xòe, lòng bàn tay hướng camera, ngón hướng lên;
 * tỉ lệ giải phẫu: lòng bàn tay |0−9| = 0,13; đốt ngón ~0,03–0,05).
 * Lấy từ script V55 (cùng fixture).
 */
const OPEN: Landmark[] = [
  { x: 0.5, y: 0.62, z: 0 }, // 0 cổ tay
  { x: 0.44, y: 0.58, z: 0 }, // 1 ngón cái CMC
  { x: 0.4, y: 0.54, z: 0 }, // 2 ngón cái MCP
  { x: 0.37, y: 0.5, z: 0 }, // 3 ngón cái IP
  { x: 0.35, y: 0.46, z: 0 }, // 4 đầu ngón cái
  { x: 0.44, y: 0.5, z: 0 }, // 5 trỏ MCP
  { x: 0.43, y: 0.45, z: 0 }, // 6 trỏ PIP
  { x: 0.42, y: 0.4, z: 0 }, // 7 trỏ DIP
  { x: 0.42, y: 0.36, z: 0 }, // 8 đầu ngón trỏ
  { x: 0.5, y: 0.49, z: 0 }, // 9 giữa MCP
  { x: 0.5, y: 0.44, z: 0 }, // 10 giữa PIP
  { x: 0.5, y: 0.39, z: 0 }, // 11 giữa DIP
  { x: 0.5, y: 0.35, z: 0 }, // 12 đầu ngón giữa
  { x: 0.56, y: 0.5, z: 0 }, // 13 áp út MCP
  { x: 0.57, y: 0.45, z: 0 }, // 14 áp út PIP
  { x: 0.58, y: 0.4, z: 0 }, // 15 áp út DIP
  { x: 0.58, y: 0.36, z: 0 }, // 16 đầu ngón áp út
  { x: 0.61, y: 0.52, z: 0 }, // 17 út MCP
  { x: 0.63, y: 0.48, z: 0 }, // 18 út PIP
  { x: 0.64, y: 0.44, z: 0 }, // 19 út DIP
  { x: 0.65, y: 0.41, z: 0 }, // 20 đầu ngón út
];
/** Thu/phóng toàn bộ bàn tay quanh cổ tay (lm0) theo tỉ lệ f. */
const scaleHand = (lms: Landmark[], f: number): Landmark[] => {
  const o = lms[0];
  return lms.map((lm) => ({ x: o.x + (lm.x - o.x) * f, y: o.y + (lm.y - o.y) * f, z: 0 }));
};
/** P = d_phải − d_trái = ln(s_phải/s_trái) (sRef triệt tiêu — panel tính vậy). */
const pFromSizes = (sRight: number, sLeft: number): number => Math.log(sRight / sLeft);

console.log('--- §1: Hằng số xoay + cổng 2 tay giữ nguyên (guard chống sửa lén) ---');
{
  check(HAND_VIEWPORT_ROTATE_SIGN === 1, 'SIGN = +1 (không đổi — chờ M5a)');
  check(approx(HAND_VIEWPORT_ROTATE_DEADZONE, 0.05), 'DEADZONE = 0,05');
  check(approx(HAND_VIEWPORT_ROTATE_ENTER, 0.12), 'ENTER = 0,12');
  check(approx(HAND_VIEWPORT_ROTATE_EXIT, 0.06), 'EXIT = 0,06');
  check(HAND_VIEWPORT_ROTATE_CONFIRM_MS === 200, 'CONFIRM_MS = 200 ms');
  check(HAND_VIEWPORT_ROTATE_STOP_MS === 100, 'STOP_MS = 100 ms');
  check(HAND_VIEWPORT_ROTATE_K_DEG_PER_S === 150, 'K = 150°/s (gain giữ nguyên)');
  check(HAND_VIEWPORT_ROTATE_MAX_DEG_PER_S === 60, 'MAX_DEG_PER_S = 60°/s');
  check(HAND_VIEWPORT_ROTATE_MAX_DEG === 120, 'MAX_DEG = ±120°');
  check(HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS === 50, 'SLOW_MEDIAN_MS = 50 ms (kill-switch G12 giữ nguyên — chỉ đếm)');
  check(HAND_TWO_HANDS_GATE_MEDIAN_MS === 60, 'Cổng 2 tay = 60 ms (giữ nguyên)');
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(
    panel.includes('HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS') && panel.includes('layout.handViewportRotateSlow'),
    'Panel vẫn dùng kill-switch G12 + hint máy chậm (như V51)',
  );
}

console.log('--- §2: HUD hiện đủ 6 trường + bộ đếm chẩn đoán ---');
{
  const perf = fs.readFileSync('src/three-runtime/perfStats.ts', 'utf8');
  for (const f of [
    'rotateDiagState',
    'rotateDiagP',
    'rotateDiagPMax',
    'rotateDiagGateOpen',
    'rotateDiagLock',
    'rotateDiagBlockReason',
    'rotateDiagIntentCount',
    'rotateDiagConfirmCount',
    'rotateDiagKillCount',
    'rotateDiagSlowFrames',
  ]) {
    check(perf.includes(f), `Kho handPerfStats có trường ${f}`);
  }
  check(
    perf.includes('rotateDiagSlowFrames = 0'),
    'resetHandPerfStats reset bộ đếm chẩn đoán về 0',
  );
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(panel.includes('rotateDiagRef'), 'Panel có ref chip chẩn đoán rotateDiagRef');
  check(panel.includes('updateRotateDiagHud'), 'Panel có hàm cập nhật HUD updateRotateDiagHud');
  check(panel.includes('ROTATE_BLOCK_LABELS'), 'Panel có bảng nhãn mã lý do chặn ROTATE_BLOCK_LABELS');
  // 6 trường HUD (thiết kế §3): P + P_max; trạng thái tracker; cổng + median;
  // khóa đang giữ; lý do chặn; bộ đếm intent/confirm/kill + khung chậm.
  check(panel.includes('P: ${pTxt} (max lần này ${pMaxTxt})'), 'Chip hiện trường 1: P hiện tại + P_max lần thử');
  check(panel.includes('Trạng thái: ${st.rotateState}'), 'Chip hiện trường 2: trạng thái tracker');
  check(
    panel.includes('Cổng 2 tay: ${gateTxt} · median: ${medianTxt} ms'),
    'Chip hiện trường 3: cổng 2 tay + median inference',
  );
  check(panel.includes('Khóa: ${lockTxt} · Chặn: ${blockTxt}'), 'Chip hiện trường 4+5: khóa đang giữ + lý do chặn');
  check(
    panel.includes('Intent: ${st.rotateIntentCount} · Confirm: ${st.rotateConfirmCount} · Giết (G12): ${st.rotateKillCount} · Khung chậm >50ms: ${st.rotateSlowFrames}'),
    'Chip hiện trường 6 + bộ đếm chẩn đoán: intent/confirm/kill/khung-chậm',
  );
  for (const code of [
    'holding',
    'gate-closed',
    'lost',
    'zoom-lock',
    'freeze-both',
    'freeze-right',
    'freeze-left',
    'not-open-both',
    'not-open-right',
    'not-open-left',
    'p-low',
    'slow',
  ]) {
    check(panel.includes(`'${code}'`), `Mã lý do chặn '${code}' có trong panel`);
  }
  check(
    panel.includes("Xoay khung nhìn 2 tay — đang đo…"),
    'Chip có dòng chờ ban đầu (trước khung tay đầu tiên)',
  );
  const hud = fs.readFileSync('src/components/panels/PerfHud.tsx', 'utf8');
  check(hud.includes("t('perf.handRotate'"), '?perf=1 dùng key perf.handRotate');
  check(hud.includes('rotateDiag'), '?perf=1 có dòng chẩn đoán rotateDiag');
  check(
    hud
      .split('\n')
      .filter((l) => l.includes('toFixed(') && !l.includes('Number(')).length === 0,
    '?perf=1 không dùng toFixed() ngoài Number(...) (quy tắc K i18n — dòng duy nhất còn lại là Number((dt/frames).toFixed(1)) có sẵn)',
  );
  const vi = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const en = fs.readFileSync('src/i18n/en.ts', 'utf8');
  const placeholders = (src: string): string[] => {
    const m = src.match(/handRotate:\s*'([^']*)'/);
    if (!m) return [];
    return [...m[1].matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort();
  };
  const viParams = placeholders(vi);
  const enParams = placeholders(en);
  check(viParams.length === 11, 'vi.ts: key perf.handRotate có đủ 11 placeholder', viParams.join(','));
  check(
    JSON.stringify(viParams) === JSON.stringify(enParams),
    'vi/en: placeholder perf.handRotate khớp nhau',
    `vi=${viParams.join(',')} en=${enParams.join(',')}`,
  );
  const design = fs.readFileSync('docs/implementation/THIET_KE_V56_SUA_XOAY_KHUNG_NHIN.md', 'utf8');
  check(count(design, '(V40)') === 0, 'Doc thiết kế V56 không chứa chuỗi cấm');
}

console.log('--- §3: Bộ đếm intent/confirm/kill/khung-chậm nối đúng chỗ ---');
{
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(panel.includes('rotateIntentCount += 1'), 'Đếm lần vào intent');
  check(panel.includes('rotateConfirmCount += 1'), 'Đếm lần confirm (vào rotating)');
  check(panel.includes('rotateKillCount += 1'), 'Đếm lần kill-switch G12 giết phiên');
  check(panel.includes('rotateSlowFrames += 1'), 'Đếm khung rotating có median > 50 ms');
  // Thứ tự: đếm khung chậm TRƯỚC nhánh kill-switch (G12) — sau này nâng
  // ngưỡng thì bộ đếm vẫn đo được "đáng lẽ đã bị giết bao nhiêu lần".
  check(
    panel.indexOf('rotateSlowFrames += 1') < panel.indexOf('G12: máy yếu'),
    'Đếm khung chậm đặt TRƯỚC nhánh kill-switch G12',
  );
  // Bộ đếm kill nằm trong nhánh kill (sau chú thích G12, trước cờ hint chậm).
  check(
    panel.indexOf('rotateKillCount += 1') > panel.indexOf('G12: máy yếu') &&
      panel.indexOf('rotateKillCount += 1') < panel.indexOf('viewportSlowHintShown = true'),
    'Đếm kill nằm trong nhánh kill-switch G12',
  );
  check(panel.includes('st.rotatePMax = vu.signalAbs'), 'P_max bắt đầu ở lần vào intent');
  check(panel.includes('vu.signalAbs > st.rotatePMax'), 'P_max cập nhật trong intent/rotating');
  check(
    panel.includes("st.rotateBlockReason = 'holding'"),
    'Đang cầm → lý do chặn holding (G6 không đổi, chỉ chẩn đoán)',
  );
  check(
    panel.includes('updateRotateDiagHud();'),
    'HUD được refresh mỗi khung (cuối frame + nhánh mất tay + chế độ con trỏ)',
  );
}

console.log('--- §4: Fixture tay nhỏ ×0,8 — P không phụ thuộc cỡ tay ---');
{
  const s0 = handSizePx(OPEN, 640, 480);
  check(Number.isFinite(s0) && s0 > 0, 'handSizePx(tay mở) hữu hạn > 0', `${s0}`);
  // Cả 2 tay cùng thu ×0,8 → cỡ tay thu ×0,8 nhưng P không đổi (sRef triệt tiêu).
  const sSmall = handSizePx(scaleHand(OPEN, 0.8), 640, 480);
  check(approx(sSmall, s0 * 0.8, s0 * 1e-9), 'Tay nhỏ ×0,8 → handSizePx ×0,8', `${sSmall} vs ${s0 * 0.8}`);
  const sRight113 = handSizePx(scaleHand(OPEN, 1.13), 640, 480);
  const p113 = pFromSizes(sRight113, s0);
  check(approx(p113, Math.log(1.13), 0.001), 'Tay phải to hơn 13% → P ≈ ln(1,13) ≈ 0,122', `${p113}`);
  check(p113 >= HAND_VIEWPORT_ROTATE_ENTER, 'P = 0,122 ≥ ngưỡng vào 0,12 (vào được intent)');
  const p113small = pFromSizes(handSizePx(scaleHand(OPEN, 1.13 * 0.8), 640, 480), sSmall);
  check(approx(p113small, p113, 1e-9), 'Thu cả 2 tay ×0,8 → P không đổi', `${p113small} vs ${p113}`);
  const sLeft113 = handSizePx(scaleHand(OPEN, 1.13), 640, 480);
  const pNeg = pFromSizes(s0, sLeft113);
  check(approx(pNeg, -Math.log(1.13), 0.001), 'Tay trái to hơn 13% → P ≈ −0,122 (chiều ngược)', `${pNeg}`);
  // Lệch bẩm sinh P₀: tay phải to hơn 5% → P₀ ≈ ln(1,05) ≈ 0,049 (KT-17-S-3).
  const pBias = pFromSizes(handSizePx(scaleHand(OPEN, 1.05), 640, 480), s0);
  check(approx(pBias, Math.log(1.05), 0.001), 'Tay phải to hơn 5% → P₀ ≈ 0,049 (lệch bẩm sinh)', `${pBias}`);
  // Tracker smoke: P = 0,13 hằng → vào rotating sau 200 ms; P = 0,05 → ở idle.
  const tracker = new TwoHandViewportRotateTracker();
  let state = 'idle';
  let lastSignal = 0;
  for (let t = 0; t <= 1000; t += 33) {
    const u = tracker.update({
      p: 0.13,
      bothOpen: true,
      trusted: true,
      handMissing: false,
      bothMissing: false,
      allowed: true,
      nowMs: t,
      dtMs: 33,
    });
    state = u.state;
    lastSignal = u.signalAbs;
  }
  check(state === 'rotating', 'Tracker: P = 0,13 hằng → rotating sau 200 ms', state);
  check(approx(lastSignal, 0.13, 0.01), 'Tracker: signalAbs ≈ P đã lọc 0,13', `${lastSignal}`);
  const tracker2 = new TwoHandViewportRotateTracker();
  let state2 = 'idle';
  for (let t = 0; t <= 1000; t += 33) {
    state2 = tracker2
      .update({
        p: 0.05,
        bothOpen: true,
        trusted: true,
        handMissing: false,
        bothMissing: false,
        allowed: true,
        nowMs: t,
        dtMs: 33,
      })
      .state;
  }
  check(state2 === 'idle', 'Tracker: P = 0,05 hằng → vẫn idle (dưới ngưỡng vào)', state2);
}

console.log('--- §5: Chunk 2 mức (bước 0 — chưa bump khóa/GOAL, bump ở cuối vòng) ---');
{
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B (trần cứng)`, `${chunkBytes} B`);
  check(chunkBytes <= 1030000, `Chunk chính ${chunkStr} B ≤ 1.030.000 B (ngưỡng cảnh báo)`, `${chunkBytes} B`);
  const prev = 1015417;
  const delta = chunkBytes - prev;
  const headWarn = 1030000 - chunkBytes;
  const headHard = 1048576 - chunkBytes;
  console.log(
    `  INFO: chunk ${chunkStr} B (tăng ${delta >= 0 ? '+' : ''}${delta} B so với 1.015.417 B; dư ${headWarn} B tới ngưỡng cảnh báo, ${headHard} B tới trần cứng)`,
  );
  check(delta <= 2048, 'Độ tăng chunk bước 0 ≤ 2 KB (ước thiết kế §7)', `${delta} B`);
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
