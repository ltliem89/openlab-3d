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
 *   với 1.027.578 B (bump cuối vòng V66 07/12/2026: patch V59 land,
 *   chunk thật 1.027.578 B — tiền lệ V53/V54/V55).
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
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';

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
// H9 (V69 v2 — 7 check chip theo đường i18n): tra bảng dịch đồng bộ
// trực tiếp từ STRINGS_VI/STRINGS_EN (không qua LanguageContext async
// vì script này chạy đồng bộ top-level). Trả về key khi thiếu key.
function translateV56(lang: 'vi' | 'en', key: string): string {
  const table = lang === 'vi' ? STRINGS_VI : STRINGS_EN;
  let cur: unknown = table;
  for (const part of key.split('.')) {
    if (cur === null || typeof cur !== 'object') return key;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string' ? cur : key;
}
function placeholdersV56(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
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
  check(approx(HAND_VIEWPORT_ROTATE_DEADZONE, 0.04), 'DEADZONE = 0,04 (13/12/2026 làn 1: 0,05 → 0,04)');
  check(approx(HAND_VIEWPORT_ROTATE_ENTER, 0.12), 'ENTER = 0,12');
  check(approx(HAND_VIEWPORT_ROTATE_EXIT, 0.06), 'EXIT = 0,06');
  check(HAND_VIEWPORT_ROTATE_CONFIRM_MS === 130, 'CONFIRM_MS = 130 ms (13/12/2026 làn 1: 200 → 130)');
  check(HAND_VIEWPORT_ROTATE_STOP_MS === 100, 'STOP_MS = 100 ms');
  check(HAND_VIEWPORT_ROTATE_K_DEG_PER_S === 330, 'K = 330°/s (12/12/2026 làn D gấp đôi; 13/12/2026 làn 1: 300 → 330)');
  check(HAND_VIEWPORT_ROTATE_MAX_DEG_PER_S === 120, 'MAX_DEG_PER_S = 120°/s (12/12/2026 làn D)');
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
  // 7 check chip V56 theo đường i18n (V69 v2 — thay 7 check chuỗi cứng cũ, H9).
  // Master áp trên cây master (script V56 gốc chỉ có trên cây master;
  // A đã viết block này + đo 7/7 trên cây A qua probe độc lập).
  const viTpl = translateV56('vi', 'perf.handRotateDiagTemplate');
  const enTpl = translateV56('en', 'perf.handRotateDiagTemplate');
  // 1 (thay :143 panel.includes('ROTATE_BLOCK_LABELS'))
  const suffixBlock = panel.match(/BLOCK_KEY_SUFFIX[^=]*=\s*\{([\s\S]*?)\};/)?.[1] ?? '';
  const suffixes = [...suffixBlock.matchAll(/:\s*'([A-Za-z]+)'/g)].map((m) => m[1]);
  check(
    '1. Nhãn chặn qua BLOCK_KEY_SUFFIX + key perf.handRotateBlock.* (15 mã, vi/en đủ, mã lạ hiện mã gốc)',
    !panel.includes('ROTATE_BLOCK_LABELS') &&
      panel.includes("'perf.handRotateBlock.' + blockSuffix") &&
      panel.includes(': st.rotateBlockReason') &&
      suffixes.length === 15 &&
      suffixes.every(
        (s) =>
          translateV56('vi', `perf.handRotateBlock.${s}`) !== `perf.handRotateBlock.${s}` &&
          translateV56('en', `perf.handRotateBlock.${s}`) !== `perf.handRotateBlock.${s}`,
      ),
    `suffixes=${suffixes.length}`,
  );
  // 2 (thay :146 'P: ${pTxt} (max lần này ${pMaxTxt})')
  check(
    '2. Chip trường P/max qua template i18n + panel truyền p/pmax',
    viTpl.includes('P: {p} (max lần này {pmax})') &&
      enTpl.includes('P: {p} (max this time {pmax})') &&
      panel.includes("translate(langRef.current, 'perf.handRotateDiagTemplate'") &&
      panel.includes('p: pTxt') &&
      panel.includes('pmax: pMaxTxt'),
  );
  // 3 (thay :147 'Trạng thái: ${st.rotateState}')
  check(
    '3. Chip trường Trạng thái qua template i18n + panel truyền state',
    viTpl.includes('Trạng thái: {state}') &&
      enTpl.includes('State: {state}') &&
      panel.includes('state: st.rotateState'),
  );
  // 4 (thay :150 cổng 2 tay + median inference)
  check(
    '4. Chip cổng 2 tay + median + chậm ×k qua template i18n + panel truyền gate/median/slowfactor',
    viTpl.includes('Cổng 2 tay: {gate} · median: {median} ms · chậm ×{slowfactor}') &&
      enTpl.includes('Two-hand gate: {gate} · median: {median} ms · slow ×{slowfactor}') &&
      panel.includes('gate: gateTxt') &&
      panel.includes('median: medianTxt') &&
      panel.includes('slowfactor: slowTxt') &&
      translateV56('vi', 'perf.handRotateGateOpen') === 'MỞ' &&
      translateV56('vi', 'perf.handRotateGateClosed') === 'ĐÓNG' &&
      translateV56('en', 'perf.handRotateGateOpen') === 'OPEN' &&
      translateV56('en', 'perf.handRotateGateClosed') === 'CLOSED',
  );
  // 5 (thay :152 'Khóa: ${lockTxt} · Chặn: ${blockTxt}')
  check(
    '5. Chip Khóa/Chặn qua template i18n + panel truyền lock/block',
    viTpl.includes('Khóa: {lock} · Chặn: {block}') &&
      enTpl.includes('Lock: {lock} · Blocked: {block}') &&
      panel.includes('lock: lockTxt') &&
      panel.includes('block: blockTxt'),
  );
  // 6 (thay :155 chip trường 6 + bộ đếm chẩn đoán)
  check(
    '6. Chip thanh P + hồ sơ P₀/valid + bộ đếm Intent/Confirm/Dừng hẳn/Khung chậm qua template i18n (15 placeholder)',
    viTpl.includes('Thanh P: {pbar} (|P|/0,30)') &&
      viTpl.includes('Hồ sơ tay P₀: {p0} · valid: {valid}') &&
      viTpl.includes('Intent: {intent} · Confirm: {confirm} · Dừng hẳn >60ms: {kill} · Khung chậm >50ms: {slow}') &&
      enTpl.includes('P bar: {pbar} (|P|/0.30)') &&
      enTpl.includes('Hand profile P₀: {p0} · valid: {valid}') &&
      enTpl.includes('Intent: {intent} · Confirm: {confirm} · Full stop >60ms: {kill} · Slow frames >50ms: {slow}') &&
      placeholdersV56(viTpl).length === 15 &&
      placeholdersV56(enTpl).length === 15 &&
      panel.includes('pbar: pBar') &&
      panel.includes('p0: p0Txt') &&
      panel.includes('valid: profileValidTxt') &&
      panel.includes('intent: st.rotateIntentCount') &&
      panel.includes('confirm: st.rotateConfirmCount') &&
      panel.includes('kill: st.rotateKillCount') &&
      panel.includes('slow: st.rotateSlowFrames'),
    `vi=${placeholdersV56(viTpl).length} en=${placeholdersV56(enTpl).length}`,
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
    'slow-degraded',
    'slow-stop',
  ]) {
    check(panel.includes(`'${code}'`), `Mã lý do chặn '${code}' có trong panel`);
  }
  // 7 (thay :176 chip dòng chờ ban đầu)
  check(
    '7. Chip dòng chờ ban đầu qua key perf.handRotateDiagMeasuring (vi/en đúng chữ cũ)',
    panel.includes("t('perf.handRotateDiagMeasuring')") &&
      translateV56('vi', 'perf.handRotateDiagMeasuring') === 'Xoay khung nhìn 2 tay — đang đo…' &&
      translateV56('en', 'perf.handRotateDiagMeasuring') === 'Two-hand view rotation — measuring…',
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
  check(viParams.length === 14, 'vi.ts: key perf.handRotate có đủ 14 placeholder', viParams.join(','));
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
  // Thứ tự: đếm khung chậm TRƯỚC nhánh slow-switch (thay kill-switch G12
  // cũ — V56-fix đòn 1) — sau này nâng ngưỡng thì bộ đếm vẫn đo được
  // "đáng lẽ đã dừng hẳn bao nhiêu lần".
  check(
    panel.indexOf('rotateSlowFrames += 1') < panel.indexOf('slow-switch thay kill-switch G12'),
    'Đếm khung chậm đặt TRƯỚC nhánh slow-switch (thay kill-switch G12)',
  );
  // V80 2.6 (phương án A — siết neo): neo cũ 'G12: máy yếu' đã mất khi đổi
  // sang slow-switch (indexOf = −1 làm nửa đầu điều kiện thành hằng đúng,
  // check yếu đi). Neo mới = comment 'slow-switch thay kill-switch G12' →
  // điều kiện dừng hẳn '> HAND_TWO_HANDS_GATE_MEDIAN_MS' →
  // 'st.rotateKillCount += 1' → 'st.viewport.latchSlowStop()', đúng thứ tự
  // và đếm kill nằm trong nhánh dừng hẳn (khoảng cách neo→đếm < 400 ký tự,
  // đúng 1 điểm đếm).
  const g12SlowIdx = panel.indexOf('slow-switch thay kill-switch G12');
  const g12GateIdx = g12SlowIdx >= 0
    ? panel.indexOf('handPerfStats.inferenceMedianMs > HAND_TWO_HANDS_GATE_MEDIAN_MS', g12SlowIdx)
    : -1;
  const g12KillIdx = g12GateIdx >= 0 ? panel.indexOf('st.rotateKillCount += 1', g12GateIdx) : -1;
  const g12LatchIdx = g12KillIdx >= 0 ? panel.indexOf('st.viewport.latchSlowStop()', g12KillIdx) : -1;
  check(
    g12SlowIdx >= 0 &&
      g12GateIdx > g12SlowIdx &&
      g12KillIdx > g12GateIdx &&
      g12KillIdx - g12GateIdx < 400 &&
      g12LatchIdx > g12KillIdx &&
      panel.split('st.rotateKillCount += 1').length - 1 === 1,
    'Đếm kill nằm trong nhánh kill-switch G12 (slow-switch: đếm kill nằm trong nhánh dừng hẳn)',
    `slow=${g12SlowIdx} gate=${g12GateIdx} kill=${g12KillIdx} latch=${g12LatchIdx}`,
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

console.log('--- §5: Chunk 2 mức (bump cuối vòng V66: baseline 1.027.578 B post-V66) ---');
{
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B (trần cứng)`, `${chunkBytes} B`);
  check(chunkBytes <= 1030000, `Chunk chính ${chunkStr} B ≤ 1.030.000 B (ngưỡng cảnh báo)`, `${chunkBytes} B`);
  const prev = 1027656; // bump cuối vòng V70: chunk thật post-V70 (cây master).
  const delta = chunkBytes - prev;
  const headWarn = 1030000 - chunkBytes;
  const headHard = 1048576 - chunkBytes;
  console.log(
    `  INFO: chunk ${chunkStr} B (tăng ${delta >= 0 ? '+' : ''}${delta} B so với 1.027.578 B; dư ${headWarn} B tới ngưỡng cảnh báo, ${headHard} B tới trần cứng)`,
  );
  check(delta <= 2048, 'Độ tăng chunk bước 0 ≤ 2 KB (ước thiết kế §7)', `${delta} B`);
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
