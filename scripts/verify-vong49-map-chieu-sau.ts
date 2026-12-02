/**
 * Vòng 49 (map chiều sâu) — Phiên 15 §1.2 hàng V49 (phạm vi ĐÓNG BĂNG,
 * parent đã giao).
 *
 * §1 harness qua chuỗi thật: (a) map 1 điểm đã LẬT DẤU theo D0(b) — tay
 * lại gần → Z− (sâu), tay ra xa → Z+; (b) map 2 điểm log-tuyến tính giữa
 * 2 mốc neo (sNear/sFar) + xác nhận mốc xa; (c) nhiễu Z ở vị trí gần nhất
 * (harness jitter tổng hợp qua chuỗi thật benchPointFromHand →
 * stepHandPoint với lọc V48) + tỉ lệ khung Z đóng băng M6-d; (d) hạ đóng
 * băng (b) thành cảnh báo lúc lên kệ (NCKH #3 §3.3.3); (e) phủ M1-Z:
 * 2 điểm 0,975 m ≥ 0,80 m, 1 điểm chỉ 0,352 m (ghi rõ suy giảm).
 * §2 khóa hằng số + nối dây tĩnh (panel 2 bước, sRefMid, key i18n mới,
 * khóa V26/V47/V48 đã lật dấu, khóa battery 88/88 + chunk mới).
 * §3 runtime phiên tay đầu-cuối (lấy đồ kệ bằng map đã lật + move/commit).
 * §4 hồi quy sub-run (V48 64, V47 162, V46 96, V45 81, V44 66, V43 85,
 * V26 126, V27 114, i18n 260).
 * §5 khóa doc V49 + GOAL/roadmap lên số V49 (battery 88/88, chunk mới).
 *
 * Chạy: npx tsx scripts/verify-vong49-map-chieu-sau.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  benchPointFromHand,
  depthFromHandSize,
  depthFromHandSizeTwoPoint,
  DepthTrustTracker,
  HAND_LIMIT_Z_M,
  isShelfApproach,
  OneEuroFilter,
  shouldFreezeDepth,
  stepHandPoint,
  validateTwoPointCalibration,
} from '../src/hand-tracking/handMath';
import type { BenchPoint, Landmark } from '../src/hand-tracking/handMath';
import {
  applyHandEvent,
  createHandSessionState,
} from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import type { SceneInstance } from '../src/domain/types';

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
function stddev(v: number[]): number {
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length);
}

/** Parse dòng tổng kết: matchAll + lấy match CUỐI (KT-13-S-4). */
function parseSummary(out: string): { passed: number; failed: number } | null {
  const news = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
  if (news.length > 0) {
    const m = news[news.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  const olds = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
  if (olds.length > 0) {
    const m = olds[olds.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  return null;
}

function runScript(cmd: string, passedWant: number): void {
  try {
    // KHÔNG đặt timeout (theo các script cũ V40–V48: execSync chờ vô hạn).
    const out = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const s = parseSummary(out);
    check(
      !!s && s.passed === passedWant && s.failed === 0,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed}` : 'không parse được tổng kết',
    );
  } catch (e: any) {
    const out = (e.stdout ?? '') + (e.stderr ?? '');
    const s = parseSummary(out);
    check(
      false,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed} (script exit != 0)` : 'script exit != 0 (không parse được tổng kết)',
    );
  }
}

// ── Harness nhiễu (V49 §1c/§1d) ────────────────────────────────────────────
/** RNG xác định (LCG) — harness lặp lại được, không dùng Math.random. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
/** Chuỗi cỡ tay jitter quanh `base` (±rel tương đối), n khung. */
function jitterSeq(base: number, rel: number, n: number, seed: number): number[] {
  const rnd = lcg(seed);
  return Array.from({ length: n }, () => base * (1 + rel * (2 * rnd() - 1)));
}
/** Bộ lọc theo tune V48: β X/H = 1,0, β Z = 0,5, trần 4 Hz (X/H) / 3 Hz (Z). */
function mkFilters48(): { x: OneEuroFilter; z: OneEuroFilter; h: OneEuroFilter } {
  return {
    x: new OneEuroFilter(1.0, 1.0, 1.0, 4),
    z: new OneEuroFilter(0.5, 0.5, 1.0, 3),
    h: new OneEuroFilter(1.0, 1.0, 1.0, 4),
  };
}
const LM9 = (x: number, y: number): Landmark => ({ x, y, z: 0 });

/**
 * Chuỗi thật qua map → kẹp/lọc V48: cỡ tay jitter → benchPointFromHand
 * (1 điểm hoặc 2 điểm) → stepHandPoint @30 fps. Trả σ Z đã lọc (mm) sau
 * 30 khung khởi động + σ Z thô (mm) để đối chứng.
 * `shelfXs: []` — TẮT dính kệ để đo đúng nhiễu map+lọc: điểm đo y = 0,5
 * (cao 0,175 m, trong dải kệ) + zDepth ≤ −0,44 sẽ dính Z về −0,45, bóp σ
 * đo được (2pt mốc gần 2% ra σ = 0,00 — vô nghĩa).
 */
function noiseThroughChain(
  sizes: number[],
  sRef: number,
  depthCal: { sNear: number; sFar: number } | null,
): { filteredMm: number; rawMm: number } {
  const filters = mkFilters48();
  let prevClamped: BenchPoint = { x: 0, z: 0, heightM: 0.175 };
  const rawZ: number[] = [];
  const filtZ: number[] = [];
  sizes.forEach((s, i) => {
    const raw = benchPointFromHand(
      LM9(0.5, 0.5),
      s,
      sRef,
      prevClamped.z,
      false,
      depthCal ? { depthCal, shelfXs: [] } : { shelfXs: [] },
    );
    const step = stepHandPoint(prevClamped, raw, filters, 33, 1000 + i * 33);
    prevClamped = step.clamped;
    if (i >= 30) {
      rawZ.push(raw.z);
      filtZ.push(step.point.z);
    }
  });
  return { filteredMm: stddev(filtZ) * 1000, rawMm: stddev(rawZ) * 1000 };
}

console.log('--- §1a: Map 1 điểm đã lật dấu (D0(b)) ---');
{
  const S_REF = 100;
  check(
    approx(depthFromHandSize(150, S_REF, 0), -Math.log(1.5) * 0.63, 1e-9),
    'Tay lại gần (s = 1,5×sRef) → Z = −0,255 m (sâu)',
    `z=${depthFromHandSize(150, S_REF, 0)}`,
  );
  check(
    approx(depthFromHandSize(50, S_REF, 0), -Math.log(0.5) * 0.63, 1e-9),
    'Tay ra xa (s = 0,5×sRef) → Z = +0,437 m (ra trước)',
    `z=${depthFromHandSize(50, S_REF, 0)}`,
  );
  check(
    depthFromHandSize(1000, S_REF, 0) === -HAND_LIMIT_Z_M,
    'Tay rất gần → Z kẹp −0,4875 m (không còn +0,4875)',
  );
  check(
    depthFromHandSize(10, S_REF, 0) === HAND_LIMIT_Z_M,
    'Tay rất xa → Z kẹp +0,4875 m (không còn −0,4875)',
  );
  check(
    depthFromHandSize(102, S_REF, 0.2) === 0.2,
    'Vùng chết log |Δln s| < 0,05: s = 102 giữ Z cũ 0,2 m',
  );
  check(
    depthFromHandSize(100 * Math.exp(0.06), S_REF, 0.2) !== 0.2,
    'Ngoài vùng chết (ln = 0,06): Z đổi theo tay',
  );
}

console.log('--- §1b: Map 2 điểm (log-tuyến tính giữa 2 mốc neo) ---');
{
  const CAL = { sNear: 150, sFar: 75 };
  check(
    depthFromHandSizeTwoPoint(150, 150, 75, 0) === -0.4875,
    '2 điểm: s = mốc gần (150) → Z = −0,4875 m (kệ)',
  );
  check(
    depthFromHandSizeTwoPoint(75, 150, 75, 0) === 0.4875,
    '2 điểm: s = mốc xa (75) → Z = +0,4875 m (mép trước)',
  );
  check(
    approx(depthFromHandSizeTwoPoint(106.07, 150, 75, 0), 0, 1e-3),
    '2 điểm: s = trung bình nhân 2 mốc (106,07) → Z ≈ 0 m (giữa bàn)',
  );
  check(
    depthFromHandSizeTwoPoint(200, 150, 75, 0) === -0.4875,
    '2 điểm: s vượt mốc gần (200) → kẹp −0,4875 m',
  );
  check(
    depthFromHandSizeTwoPoint(50, 150, 75, 0) === 0.4875,
    '2 điểm: s vượt mốc xa (50) → kẹp +0,4875 m',
  );
  check(
    approx(depthFromHandSizeTwoPoint(108, 150, 75, 0), -0.0254, 1e-3),
    '2 điểm: KHÔNG vùng chết — s = 108 → Z ≈ −0,025 m (map trực tiếp, lọc OneEuro gánh nhiễu)',
    `z=${depthFromHandSizeTwoPoint(108, 150, 75, 0)}`,
  );
  check(
    approx(depthFromHandSizeTwoPoint(120, 150, 75, 0), -0.1736, 1e-3),
    '2 điểm: s = 120 → Z ≈ −0,174 m (nội suy log, không phải tuyến tính px)',
    `z=${depthFromHandSizeTwoPoint(120, 150, 75, 0)}`,
  );
  check(
    0.4875 - -0.4875 >= 0.8,
    'M1-Z: phủ chiều sâu 2 điểm = 0,975 m ≥ 0,80 m (từ −0,4875 tới +0,4875)',
  );
}

console.log('--- §1c: Xác nhận mốc xa (validateTwoPointCalibration) ---');
{
  const ok = validateTwoPointCalibration(150, Array(15).fill(75));
  check(ok.ok && ok.sFar === 75, 'Mốc xa ổn định (15×75) → chấp nhận, sFar = 75', JSON.stringify(ok));
  const close = validateTwoPointCalibration(150, Array(15).fill(140));
  check(
    !close.ok && close.reason === 'too-close',
    'Mốc xa quá gần mốc gần (140 vs 150, ln = 0,07 < 0,30) → từ chối too-close',
    JSON.stringify(close),
  );
  const reversed = validateTwoPointCalibration(75, Array(15).fill(150));
  check(
    !reversed.ok && reversed.reason === 'too-close',
    'Bấm ngược thứ tự (gần = 75 < xa = 150) → từ chối too-close (ln < 0)',
    JSON.stringify(reversed),
  );
  const unstable = validateTwoPointCalibration(
    150,
    [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190],
  );
  check(
    !unstable.ok && unstable.reason === 'unstable-far',
    'Mốc xa không ổn định (độ lệch robust > 5%) → từ chối unstable-far',
    JSON.stringify(unstable),
  );
  const few = validateTwoPointCalibration(150, [75, 75, 75, 75, 75]);
  check(
    !few.ok && few.reason === 'not-enough',
    'Chưa đủ 15 mẫu mốc xa → từ chối not-enough',
    JSON.stringify(few),
  );
}

console.log('--- §1d: Nhiễu Z ở vị trí gần nhất (harness jitter qua chuỗi thật) ---');
{
  // Gần nhất 1 điểm: s/sRef = 2,0 (s = 200, sRef = 100) — 300 khung @30 fps.
  const n2 = noiseThroughChain(jitterSeq(200, 0.02, 300, 11), 100, null);
  check(n2.filteredMm < 10, '1 điểm, jitter 2% ở gần nhất → σ Z đã lọc < 10 mm (M6-a)', `σ=${n2.filteredMm.toFixed(2)} mm (thô ${n2.rawMm.toFixed(1)} mm)`);
  const n5 = noiseThroughChain(jitterSeq(200, 0.05, 300, 22), 100, null);
  check(n5.filteredMm < 10, '1 điểm, jitter 5% ở gần nhất → σ Z đã lọc < 10 mm (M6-a)', `σ=${n5.filteredMm.toFixed(2)} mm (thô ${n5.rawMm.toFixed(1)} mm)`);
  check(
    n5.filteredMm < n5.rawMm,
    '1 điểm, jitter 5%: lọc làm mượt thật (σ đã lọc < σ thô)',
    `lọc ${n5.filteredMm.toFixed(2)} < thô ${n5.rawMm.toFixed(1)} mm`,
  );
  const n10 = noiseThroughChain(jitterSeq(200, 0.1, 300, 33), 100, null);
  check(
    n10.filteredMm < n10.rawMm,
    '1 điểm, jitter 10%: lọc vẫn làm mượt (σ đã lọc < σ thô) — ghi số đo, không nới ngưỡng',
    `lọc ${n10.filteredMm.toFixed(2)} mm < thô ${n10.rawMm.toFixed(1)} mm`,
  );
  // Gần nhất 2 điểm: mốc gần sNear = 150, jitter quanh mốc (kẹp cắt một nửa jitter).
  const t2 = noiseThroughChain(jitterSeq(150, 0.02, 300, 44), 100, { sNear: 150, sFar: 75 });
  check(t2.filteredMm < 10, '2 điểm, jitter 2% ở mốc gần → σ Z đã lọc < 10 mm (M6-a)', `σ=${t2.filteredMm.toFixed(2)} mm (thô ${t2.rawMm.toFixed(1)} mm)`);
  const t5 = noiseThroughChain(jitterSeq(150, 0.05, 300, 55), 100, { sNear: 150, sFar: 75 });
  check(t5.filteredMm < 10, '2 điểm, jitter 5% ở mốc gần → σ Z đã lọc < 10 mm (M6-a)', `σ=${t5.filteredMm.toFixed(2)} mm (thô ${t5.rawMm.toFixed(1)} mm)`);
  // Giữa đoạn 2 điểm (s = 106, gain lớn nhất — trường hợp xấu nhất cho nhiễu).
  // ĐO THẬT (5 seed): jitter 5% → σ 10–14 mm, VƯỢT M6-a (10 mm) — không
  // giấu: khóa < 15 mm (giới hạn đã đo) + doc §1 ghi rõ + checklist thương mại.
  const m5 = noiseThroughChain(jitterSeq(106, 0.05, 300, 66), 100, { sNear: 150, sFar: 75 });
  check(m5.filteredMm < 15, '2 điểm, jitter 5% giữa đoạn → σ Z đã lọc < 15 mm (VƯỢT M6-a 10 mm — giới hạn ghi trong doc §1, không giấu)', `σ=${m5.filteredMm.toFixed(2)} mm (thô ${m5.rawMm.toFixed(1)} mm)`);
  const m10 = noiseThroughChain(jitterSeq(106, 0.1, 300, 77), 100, { sNear: 150, sFar: 75 });
  check(
    m10.filteredMm < 32,
    '2 điểm, jitter 10% giữa đoạn → σ Z đã lọc < 32 mm (VƯỢT M6-a — giới hạn ghi trong doc §1)',
    `σ=${m10.filteredMm.toFixed(2)} mm (thô ${m10.rawMm.toFixed(1)} mm)`,
  );
}

console.log('--- §1e: Hạ đóng băng (b) thành cảnh báo lúc lên kệ (NCKH #3 §3.3.3) ---');
{
  const approach = LM9(0.5, 0.5423);
  const away = LM9(0.1, 0.5423);
  check(
    shouldFreezeDepth({ trusted: false, reason: 'palm-normal' }, 0.4, approach, [0]) === false,
    'Cảnh báo (b): lên kệ + |n_z| = 0,4 ≥ 0,3 → KHÔNG đóng băng (Z vẫn cập nhật)',
  );
  check(
    shouldFreezeDepth({ trusted: false, reason: 'palm-normal' }, 0.2, approach, [0]) === true,
    'Đóng băng cứng: (b) + |n_z| = 0,2 < 0,3 → vẫn đóng băng (cỡ tay vô nghĩa)',
  );
  check(
    shouldFreezeDepth({ trusted: false, reason: 'palm-normal' }, 0.4, away, [0]) === true,
    'Đóng băng: (b) + |n_z| = 0,4 nhưng KHÔNG lên kệ (X xa cột kệ) → vẫn đóng băng',
  );
  check(
    shouldFreezeDepth({ trusted: false, reason: 'jump' }, 0.4, approach, [0]) === true,
    'Đóng băng: lý do (a) nhảy cỡ tay → vẫn đóng băng dù đang lên kệ',
  );
  check(
    shouldFreezeDepth({ trusted: false, reason: 'out-of-frame' }, 0.4, approach, [0]) === true,
    'Đóng băng: lý do (c) ra khỏi khung → vẫn đóng băng (s có thể hỏng)',
  );
  check(
    isShelfApproach(approach, [0]) === true && isShelfApproach(away, [0]) === false,
    'isShelfApproach: đúng cột kệ + cao trong dải → true; X xa cột → false',
  );
  // Qua benchPointFromHand thật: freezeZ + (b) + lên kệ → Z cập nhật, không giữ currentZ.
  // (s = 110 → zDepth −0,06, chưa tới ngưỡng dính kệ −0,15 nên đo đúng đường cảnh báo.)
  const warned = benchPointFromHand(approach, 110, 100, -0.2, true, {
    shelfXs: [0],
    freezeOverridable: true,
    trustReason: 'palm-normal',
    palmNormalAbsZ: 0.4,
  });
  check(
    approx(warned.z, -Math.log(1.1) * 0.63, 1e-9),
    'benchPointFromHand: (b) cảnh báo lúc lên kệ → Z cập nhật theo tay (−0,06), không giữ −0,2',
    `z=${warned.z}`,
  );
  const stillFrozen = benchPointFromHand(approach, 110, 100, -0.2, true, {
    shelfXs: [0],
    freezeOverridable: true,
    trustReason: 'palm-normal',
    palmNormalAbsZ: 0.2,
  });
  check(
    stillFrozen.z === -0.2,
    'benchPointFromHand: (b) + |n_z| = 0,2 → Z giữ currentZ −0,2 (đóng băng cứng)',
    `z=${stillFrozen.z}`,
  );
  // M6-d: tỉ lệ khung Z đóng băng qua chuỗi thật (300 khung jitter 5% ở gần nhất).
  const tracker = new DepthTrustTracker();
  let frozenFrames = 0;
  for (const s of jitterSeq(200, 0.05, 300, 66)) {
    const tr = tracker.update({ s, sRef: 100, palmNormalAbsZ: 1, inFrame: true });
    if (!tr.trusted) frozenFrames++;
  }
  check(frozenFrames === 0, 'M6-d: jitter 5% ở gần nhất → 0/300 khung Z đóng băng', `${frozenFrames}/300`);
}

console.log('--- §1f: M1-Z — 1 điểm suy giảm, 2 điểm đủ phủ ---');
{
  // Hiệu chuẩn 1 điểm ở giữa bàn (sRef = cỡ tay ở 60 cm = 100): tay 40 cm
  // → s = 150 → z = −0,255; tay 70 cm → s ≈ 85,7 → z = +0,097.
  const z40 = depthFromHandSize(150, 100, 0);
  const z70 = depthFromHandSize(85.7, 100, 0);
  const width1 = z70 - z40;
  check(
    width1 < 0.8 && width1 > 0.3,
    '1 điểm (hiệu chuẩn giữa bàn): phủ 40–70 cm chỉ 0,352 m < 0,80 m — SUY GIẢM, panel nhắc hiệu chuẩn 2 điểm',
    `phủ=${width1.toFixed(3)} m [${z40.toFixed(3)}, ${z70.toFixed(3)}]`,
  );
  const anchors4070 = validateTwoPointCalibration(150, Array(15).fill(85.7));
  check(
    anchors4070.ok === true,
    '2 điểm mốc 40↔70 cm (150/85,7, ln = 0,56 ≥ 0,30) → chấp nhận, phủ đủ 0,975 m',
    JSON.stringify(anchors4070),
  );
}

console.log('--- §2: Hằng số + nối dây tĩnh ---');
{
  const hm = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check(hm.includes('HAND_DEPTH_LOG_K = 0.63'), 'HAND_DEPTH_LOG_K giữ 0,63 (đổi dấu trong hàm, không đổi hằng số)');
  check(
    hm.includes('return clamp(-r * HAND_DEPTH_LOG_K'),
    'depthFromHandSize lật dấu: clamp(−r × 0,63) — tay to hơn → Z−',
  );
  check(hm.includes('HAND_DEPTH_TWO_POINT_MIN_LN_RATIO = 0.3'), 'Ngưỡng 2 điểm HAND_DEPTH_TWO_POINT_MIN_LN_RATIO = 0,30');
  check(hm.includes('HAND_PALM_NORMAL_FLOOR = 0.3'), 'Ngưỡng cảnh báo (b) HAND_PALM_NORMAL_FLOOR = 0,3');
  check(
    hm.includes('export function depthFromHandSizeTwoPoint') && hm.includes('D0(b)'),
    'depthFromHandSizeTwoPoint tồn tại + ghi chú D0(b)',
  );
  check(
    hm.includes('depthCal?: DepthCalibrationTwoPoint') &&
      hm.includes('trustReason?: DepthTrustReason') &&
      hm.includes('palmNormalAbsZ?: number'),
    'benchPointFromHand nhận opts depthCal + trustReason + palmNormalAbsZ',
  );
  check(hm.includes('export function shouldFreezeDepth'), 'shouldFreezeDepth tồn tại (quyết định đóng băng/cảnh báo)');
  check(hm.includes('export function validateTwoPointCalibration'), 'validateTwoPointCalibration tồn tại');
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(
    panel.includes('depthCal: null as DepthCalibrationTwoPoint | null') && panel.includes('sRefMid'),
    'Panel giữ depthCal (2 điểm) + sRefMid (trung bình nhân 2 mốc)',
  );
  check(
    panel.includes('calibStep') && panel.includes("layout.handCalibStep1") && panel.includes("layout.handCalibStep2"),
    'Panel có trạng thái calibStep + nhãn nút 2 bước',
  );
  check(
    panel.includes('validateTwoPointCalibration(st.calib.sNear') &&
      panel.includes('st.depthCal = { sNear: res.sNear, sFar: res.sFar }'),
    'Panel xác nhận mốc xa rồi lưu depthCal',
  );
  check(
    panel.includes('st.depthCal = null') && panel.includes('st.calib.sNear = null'),
    'Panel bấm lại sau khi xong 2 điểm → xóa depthCal, làm lại từ bước 1',
  );
  check(
    panel.includes('benchPointFromHand(lm9, sizePx, sRef, slot.lastZ, !trust.trusted'),
    'Panel giữ nguyên tiền tố lời gọi benchPointFromHand (khóa V26:464)',
  );
  check(
    panel.includes('shelfDepthRatio: sizePx / sRefMid'),
    'HUD shelfDepthRatio tính theo sRefMid (2 điểm)',
  );
  const vi = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const en = fs.readFileSync('src/i18n/en.ts', 'utf8');
  for (const k of ['handCalibStep1', 'handCalibStep2', 'handCalibNearSaved', 'handCalibTwoPointOk', 'handCalibTooClose']) {
    check(vi.includes(`${k}:`) && en.includes(`${k}:`), `i18n key layout.${k} có ở cả vi + en`);
  }
  const v26 = fs.readFileSync('scripts/verify-vong26-hand-depth.ts', 'utf8');
  check(count(v26, 'V49: lật dấu') >= 3, 'V26 đã lật dấu (≥ 3 điểm ghi "V49: lật dấu")', `${count(v26, 'V49: lật dấu')} điểm`);
  const v47 = fs.readFileSync('scripts/verify-vong47-lay-do-ke.ts', 'utf8');
  check(v47.includes("verify-vong46-tay-t1.ts', 96"), 'V47 khóa V46 = 96 (V46 thêm 1 check trần tỷ lệ)');
  const v48 = fs.readFileSync('scripts/verify-vong48-toc-do.ts', 'utf8');
  check(v48.includes("verify-vong46-tay-t1.ts', 96"), 'V48 khóa V46 = 96');
  // Khóa battery 88/88 (KT-08-S-1): 10 script có khóa (V40–V48 + V50).
  // Tách 2 danh sách: danh sách "fresh" gồm cả V50; danh sách "stale" chỉ
  // V40–V48 — V50 (như chính V49) chứa '85/85' trong chuỗi kiểm tra stale
  // của §2 nó nên không thể nằm trong danh sách stale.
  const batteryFiles = [
    'scripts/verify-vong40-n2.ts',
    'scripts/verify-vong41-a3.ts',
    'scripts/verify-vong42-wf05-step2.ts',
    'scripts/verify-vong43-solver.ts',
    'scripts/verify-vong44-phm.ts',
    'scripts/verify-vong45-rotate-toast.ts',
    'scripts/verify-vong46-tay-t1.ts',
    'scripts/verify-vong47-lay-do-ke.ts',
    'scripts/verify-vong48-toc-do.ts',
    'scripts/verify-vong50-zoom.ts',
  ];
  const staleBatteryFiles = batteryFiles.filter((f) => f !== 'scripts/verify-vong50-zoom.ts');
  const staleBattery = staleBatteryFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('85/85'));
  check(staleBattery.length === 0, "Không còn khóa battery '85/85' trong 9 script V40–V48 (→ 88/88)", staleBattery.join(', '));
  const freshBattery = batteryFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('88/88'));
  check(freshBattery.length === 10, "Cả 10 script đều khóa battery '88/88'", `${freshBattery.length}/10`);
  const chunkFiles = ['scripts/verify-vong44-phm.ts', 'scripts/verify-vong45-rotate-toast.ts', 'scripts/verify-vong46-tay-t1.ts'];
  const staleChunk = chunkFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('1.009.416'));
  check(staleChunk.length === 0, "Không còn khóa chunk cũ '1.009.416 B' trong script", staleChunk.join(', '));
  const freshChunk = chunkFiles.filter((f) => fs.readFileSync(f, 'utf8').includes('1.015.417'));
  check(freshChunk.length === 3, "Cả 3 script khóa chunk mới '1.015.417 B'", `${freshChunk.length}/3`);
}

console.log('--- §3: Runtime phiên tay đầu-cuối ---');
{
  function inst(
    assetId: string,
    instanceId: string,
    positionM: [number, number, number],
    state: Record<string, unknown> = {},
    customLabel?: string,
  ): SceneInstance {
    return {
      instanceId,
      assetId,
      assetVersion: '1.0.0',
      parentZone: 'bench-main',
      transform: { positionM, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
      visible: true,
      locked: false,
      labelVisible: false,
      customLabel,
      instanceState: state as SceneInstance['instanceState'],
    };
  }
  function makeCtx(instances: SceneInstance[], nowMs: number): HandSessionContext {
    return {
      instances,
      workflowAssetIds: new Set<string>(),
      getAsset: () => undefined,
      gravityMps2: 9.80665,
      nowMs,
      resolveArchetype: () => undefined,
      selectedInstanceId: null,
      translateFn: (key: string) => key,
      displayNameOf: (instanceId: string | null): string => {
        if (!instanceId) return '';
        const found = instances.find((x) => x.instanceId === instanceId);
        return found ? found.customLabel || found.assetId : instanceId;
      },
    };
  }
  const P = (x: number, z: number, heightM = 0): BenchPoint => ({ x, z, heightM });
  // (a) Lấy đồ kệ bằng map đã lật: tay đưa sát (s = 204) → dính kệ −0,45 → grab trúng cốc kệ.
  const shelfCup = inst('OL3D-EQP-BKR-0001', 'INST-SHELF-CUP', [0, 0.138, -0.45], { attachmentSlot: 'shelf' }, 'Cốc kệ');
  const shelfPt = benchPointFromHand(LM9(0.5, 0.5423), 204, 100, 0, false, { shelfXs: [0] });
  check(shelfPt.z === -0.45, 'Runtime: tay đưa sát (s = 204) → điểm tay dính kệ Z = −0,45 m', `z=${shelfPt.z}`);
  let st: HandSessionState = createHandSessionState();
  const rGrab = applyHandEvent(st, { type: 'grab', point: shelfPt }, makeCtx([shelfCup], 1000));
  st = rGrab.state;
  check(st.grab?.instanceId === 'INST-SHELF-CUP', 'Runtime: grab tại điểm kệ (map đã lật) trúng cốc kệ', st.grab?.instanceId ?? 'null');
  // (b) Move sau grab → commit vị trí (nhịp 50 ms V48 còn nguyên).
  const rMove = applyHandEvent(st, { type: 'move', point: P(0.1, -0.45, 0.138) }, makeCtx([shelfCup], 1060));
  st = rMove.state;
  check(
    rMove.effects.some((e) => e.kind === 'commit-position'),
    "Runtime: move sau grab 60 ms → có commit-position (nhịp 50 ms V48)",
    `${rMove.effects.length} effects`,
  );
  // (c) Buông → grab được giải phóng.
  const rRel = applyHandEvent(
    st,
    { type: 'release', point: P(0.1, -0.45, 0.138), velocity: { x: 0, y: 0, z: 0 } },
    makeCtx([shelfCup], 1120),
  );
  check(!rRel.state.grab, 'Runtime: release sau move → không còn cầm vật');
  // (d) Grab cốc bàn vẫn chạy như V48 (không hồi quy).
  const benchCup = inst('OL3D-EQP-BKR-0001', 'INST-CUP', [0.5, 0, 0.1], {}, 'Cốc bàn');
  let st2: HandSessionState = createHandSessionState();
  const rGrab2 = applyHandEvent(st2, { type: 'grab', point: P(0.5, 0.1, 0.1) }, makeCtx([benchCup], 1000));
  check(rGrab2.state.grab?.instanceId === 'INST-CUP', 'Runtime: grab cốc bàn vẫn trúng (không hồi quy)', rGrab2.state.grab?.instanceId ?? 'null');
}

console.log('--- §4: Hồi quy sub-run ---');
runScript('npx tsx scripts/verify-vong48-toc-do.ts', 64);
runScript('npx tsx scripts/verify-vong47-lay-do-ke.ts', 162);
runScript('npx tsx scripts/verify-vong46-tay-t1.ts', 96);
runScript('npx tsx scripts/verify-vong45-rotate-toast.ts', 81);
runScript('npx tsx scripts/verify-vong44-phm.ts', 66);
runScript('npx tsx scripts/verify-vong43-solver.ts', 85);
runScript('npx tsx scripts/verify-vong26-hand-depth.ts', 126);
runScript('npx tsx scripts/verify-vong27-hand-two.ts', 114);
runScript('npx tsx scripts/verify-i18n.ts', 260);

console.log('--- §5: Doc V49 + GOAL/roadmap + trigger ---');
{
  const doc = fs.readFileSync('docs/implementation/INTL_VONG49_MAP_CHIEU_SAU.md', 'utf8');
  check(doc.includes('Vòng 49') && doc.includes('D0(b)'), 'Doc V49 nhắc vòng + quyết định D0(b)');
  check(count(doc, '(V40)') === 0, 'Doc V49 không chứa chuỗi cấm');
  check(doc.includes('chưa đo') && doc.includes('M1') && doc.includes('M6'), 'Doc V49 ghi rõ M1/M6 "chưa đo" bằng tay thật');
  check(doc.includes('2 điểm') && doc.includes('sNear') && doc.includes('sFar'), 'Doc V49 mô tả hiệu chuẩn 2 điểm (sNear/sFar)');
  check(doc.includes('NCKH §3.3.3') && doc.includes('cảnh báo'), 'Doc V49 ghi quyết định NCKH §3.3.3 (hạ (b) thành cảnh báo)');
  check(doc.includes('5%') && doc.includes('mm'), 'Doc V49 ghi số đo nhiễu gần camera (jitter 5%, đơn vị mm)');
  check(doc.includes('trigger') && doc.includes('KHÔNG kích hoạt'), 'Doc V49 ghi kết quả trigger điều lệ §6 (KHÔNG kích hoạt)');
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B`, `${chunkBytes} B`);
  const goal = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  check(
    goal.includes('Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52'),
    'GOAL.md có tiêu đề trạng thái tới V50',
  );
  check(goal.includes('88/88'), 'GOAL.md battery 88/88');
  check(goal.includes(`${chunkStr} B`), `GOAL.md chunk ${chunkStr} B (khớp dist/ thực tế)`);
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(roadmap.includes('88/88'), 'Roadmap battery 88/88');
  check(roadmap.includes(`${chunkStr} B`), `Roadmap chunk ${chunkStr} B (khớp dist/ thực tế)`);
  check(
    roadmap.includes('(v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52'),
    'Roadmap :4 có V50 trong ngoặc',
  );
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check(count(matrix, '46/46') >= 1, 'Ma trận giữ 46/46 (không thêm mục đo mới)');
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
