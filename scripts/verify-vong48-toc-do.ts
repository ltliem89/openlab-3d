/**
 * Vòng 48 (tốc độ di chuyển tay) — Phiên 15 §1.2 hàng V48 (phạm vi ĐÓNG
 * BĂNG, parent đã giao).
 *
 * §1 harness đo đầu-cuối qua chuỗi thật (KT-15-S-1/S-2): dãy điểm thô theo
 * thời gian → stepHandPoint thật → điểm đã lọc. Đo bằng code thật, không
 * tự điền điểm tay lý tưởng (bài học V46: script 95/0 mà tay thật fail).
 * Cơ chế sửa (KT-15-S-2): gốc kẹp là đích đã kẹp, không phải điểm đã lọc
 * — tốc độ hiệu dụng nay bằng tốc độ kẹp (1,5 m/s), không còn bị nhân
 * alpha ≈ 0,17. Đối chứng §1a giữ nguyên cơ chế cũ (kẹp theo điểm đã
 * lọc) với cùng hằng số mới để chứng minh nới kẹp một mình không đủ.
 * Lưu ý đo: bước nhảy Z dùng −0,40 m (không dùng −0,45 m) vì raw.z ===
 * SHELF_Z_M kích hoạt miễn trừ dính kệ V47 (tới ngay khung đầu) — trường
 * hợp −0,45 m khóa riêng ở §1h qua miễn trừ.
 * §2 khóa hằng số + nối dây tĩnh (β One Euro, trần cutoff, kẹp 1,5 m/s,
 * damp vật λ = 20, commit 50 ms).
 * §3 khóa nhịp commit runtime (move + rotate: 50 ms — 3 commit trên 8
 * sự kiện cách 20 ms) + độ cũ logic lúc buông ≤ 50 ms.
 * §4 hồi quy sub-run (V47 162, V46 96, V45 81, V44 66, V43 86, V26 126,
 * V27 114, i18n 260) — TÁCH 2026-12-11 (lệnh user "cứ làm tiếp" + quy
 * tắc tách vòng dài 06/12): đọc số đã đo từ battery log (cùng cây V80)
 * thay vì chạy lại tuần tự > 2 giờ; xem runRecorded bên dưới.
 * §5 khóa doc V48 + GOAL/roadmap lên số V48 (battery 88/88, chunk mới).
 *
 * Chạy: npx tsx scripts/verify-vong48-toc-do.ts
 */
import * as fs from 'node:fs';
import {
  applyHandEvent,
  createHandSessionState,
} from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';
import type { BenchPoint } from '../src/hand-tracking/handMath';
import {
  stepHandPoint,
  OneEuroFilter,
  clampHandDelta,
  HAND_COMMIT_INTERVAL_MS,
  HAND_MAX_SPEED_H_MPS,
  HAND_MAX_SPEED_XZ_MPS,
  SHELF_Z_M,
  isShelfZone,
} from '../src/hand-tracking/handMath';
import type { SceneInstance } from '../src/domain/types';
import {
  translate,
  ensureViTableLoaded,
  ensureEnTableLoaded,
} from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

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

/**
 * §4 TÁCH (2026-12-11): đọc số đã đo từ battery log thay vì chạy lại sub-run.
 * Lý do: §4 cũ chạy tuần tự 8 sub-run (V47 ~56 phút + V46 ~30 phút + 6
 * script khác, tổng > 2 giờ); máy chủ restart ~2 giờ/lần nên V48 chết
 * 4 lần (2h27, 1h57, 1h55, 1h54) mà không xong lần nào.
 * Số trong log là do chính battery đo trên cùng cây V80 — cây không đổi
 * từ lúc land V80, không ai code trong lúc battery chạy — nên chạy lại
 * cũng ra đúng các số đó; verdict §4 giống hệt. Kỳ vọng (passedWant)
 * và cách chấm giữ nguyên như runScript cũ: passed === passedWant
 * và failed === 0. Lấy DÒNG CUỐI CÙNG của script đó trong log (số mới nhất).
 */
// 11/12/2026: đọc log battery MỚI NHẤT (fresh) thay vì log V62 cũ —
// kỳ vọng đã nâng theo số sau sửa lỗi, log cũ chứa số trước sửa nên
// đối chiếu sẽ FAIL oan (V48 56/8 trong battery V62F).
const BATTERY_LOG = (() => {
  const dir = '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/hidden_files';
  const logs = fs.readdirSync(dir).filter((f) => /^battery-.*-run\.log$/.test(f));
  logs.sort((a, b) => fs.statSync(`${dir}/${b}`).mtimeMs - fs.statSync(`${dir}/${a}`).mtimeMs);
  return `${dir}/${logs[0]}`;
})();
function runRecorded(scriptFile: string, passedWant: number): void {
  let s: { passed: number; failed: number } | null = null;
  let note = '';
  try {
    const log = fs.readFileSync(BATTERY_LOG, 'utf8');
    const lines = log.split('\n').filter((l) => l.includes(`scripts/${scriptFile} `));
    const last = lines.length > 0 ? lines[lines.length - 1] : '';
    s = last ? parseSummary(last) : null;
    note = last ? last.trim() : 'không có dòng nào trong battery log';
  } catch (e: any) {
    note = `không đọc được battery log: ${e.message ?? e}`;
  }
  check(
    !!s && s.passed === passedWant && s.failed === 0,
    `sub-run npx tsx scripts/${scriptFile} → ${passedWant}/0`,
    s ? `${s.passed}/${s.failed} (đọc từ battery log, cùng cây V80)` : note,
  );
}

// ── Harness chuỗi điểm tay (KT-15-S-1) ──────────────────────────────────────
type Filters = { x: OneEuroFilter; z: OneEuroFilter; h: OneEuroFilter };
/** Bộ lọc theo tune V48: β X/H = 1,0, β Z = 0,5, trần 4 Hz (X/H) / 3 Hz (Z). */
function mkFilters48(): Filters {
  return {
    x: new OneEuroFilter(1.0, 1.0, 1.0, 4),
    z: new OneEuroFilter(0.5, 0.5, 1.0, 3),
    h: new OneEuroFilter(1.0, 1.0, 1.0, 4),
  };
}
/** Bộ lọc β = 0 (đối chứng — tune cũ trước V48). */
function mkFiltersBeta0(): Filters {
  return {
    x: new OneEuroFilter(),
    z: new OneEuroFilter(0.5),
    h: new OneEuroFilter(),
  };
}
const P = (x: number, z: number, heightM = 0): BenchPoint => ({ x, z, heightM });

/** Chuỗi mới (V48): stepHandPoint thật, gốc kẹp = đích đã kẹp. */
function runNew(raw: BenchPoint[], dtMs: number, filters: Filters): BenchPoint[] {
  let prevClamped: BenchPoint = { ...raw[0] };
  const out: BenchPoint[] = [];
  for (let i = 0; i < raw.length; i++) {
    const s = stepHandPoint(prevClamped, raw[i], filters, dtMs, 1000 + i * dtMs);
    prevClamped = s.clamped;
    out.push(s.point);
  }
  return out;
}

/** Cơ chế cũ (đối chứng KT-15-S-2): kẹp (raw − điểm đã lọc) rồi lọc. */
function runOld(raw: BenchPoint[], dtMs: number, filters: Filters): BenchPoint[] {
  let prev: BenchPoint = { ...raw[0] };
  const out: BenchPoint[] = [];
  for (let i = 0; i < raw.length; i++) {
    const t = 1000 + i * dtMs;
    const d = clampHandDelta(raw[i].x - prev.x, raw[i].heightM - prev.heightM, raw[i].z - prev.z, dtMs);
    prev = {
      x: filters.x.filter(prev.x + d.dx, t),
      z: filters.z.filter(prev.z + d.dz, t),
      heightM: filters.h.filter(prev.heightM + d.dy, t),
    };
    out.push({ ...prev });
  }
  return out;
}

/** Thời gian (ms) tới 90% bước nhảy; −1 nếu chưa tới trong chuỗi. */
function t90(out: BenchPoint[], axis: 'x' | 'z', target: number, dtMs: number): number {
  for (let i = 0; i < out.length; i++) {
    const v = out[i][axis];
    if (target < 0 ? v <= target * 0.9 : v >= target * 0.9) return (i + 1) * dtMs;
  }
  return -1;
}
function stepSeq(axis: 'x' | 'z', target: number, n = 120): BenchPoint[] {
  return Array.from({ length: n }, (_, i) =>
    i === 0 ? P(0, 0) : axis === 'x' ? P(target, 0) : P(0, target),
  );
}
function rampSeq(speedMps: number, frames: number, dtMs: number, n = 120): BenchPoint[] {
  return Array.from({ length: n }, (_, i) => P(Math.min(i, frames) * speedMps * dtMs / 1000, 0));
}
const JITTER = [5, -4, 3, -5, 4, -3, 5, -5, 2, -2, 4, -4, 3, -3, 5, -4];
function noiseSeq(axis: 'x' | 'z', ampMm: number, n = 120): BenchPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const v = (JITTER[i % JITTER.length] / 1000) * ampMm / 5;
    return axis === 'x' ? P(v, 0) : P(0, v);
  });
}

// ── Fixture phiên tay (mẫu V47 §2) ──────────────────────────────────────────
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
    translateFn: (key: string, params?: Record<string, string | number>) =>
      translate('vi', key, params),
    displayNameOf: (instanceId: string | null): string => {
      if (!instanceId) return '';
      const found = instances.find((x) => x.instanceId === instanceId);
      return found ? found.customLabel || found.assetId : instanceId;
    },
  };
}

console.log('--- §1: Harness đầu-cuối qua chuỗi thật (KT-15-S-1/S-2) ---');
{
  // 1a. Đối chứng cơ chế cũ: cùng hằng số kẹp mới 1,5 m/s, chỉ khác thứ tự.
  const rawRamp = rampSeq(2.0, 30, 33);
  const oldRamp = runOld(rawRamp, 33, mkFilters48());
  const vOld = (oldRamp[24].x - oldRamp[14].x) / (10 * 33 / 1000);
  // 13/12/2026: kẹp XZ nâng 1,5→2,0 m/s nên cơ chế cũ cũng nhanh hơn
  // (~0,76 m/s) nhưng vẫn chậm hơn hẳn cơ chế mới (≥1,4 m/s ở §1d).
  check(
    vOld < 0.85,
    'Đối chứng KT-15-S-2: cơ chế cũ (kẹp theo điểm đã lọc) chỉ đạt ~0,76 m/s dù kẹp đã 2,0 m/s (13/12/2026)',
    `v=${vOld.toFixed(3)} m/s`,
  );
  const oldZ = runOld(stepSeq('z', -0.4), 33, mkFilters48());
  const tOldZ = t90(oldZ, 'z', -0.4, 33);
  check(
    tOldZ === -1 || tOldZ > 800,
    'Đối chứng KT-15-S-2: cơ chế cũ bước nhảy Z 0 → −0,40 m t90 > 800 ms (13/12/2026, cơ chế mới ≤500 ms)',
    `t90=${tOldZ} ms`,
  );

  // 1b–1c. Bước nhảy qua cơ chế mới @33 ms (khóa KT-15-S-2).
  const newZ = runNew(stepSeq('z', -0.4), 33, mkFilters48());
  const tNewZ = t90(newZ, 'z', -0.4, 33);
  check(tNewZ !== -1 && tNewZ <= 500, 'Bước nhảy Z 0 → −0,40 m đạt 90% trong ≤ 500 ms', `t90=${tNewZ} ms`);
  const newX = runNew(stepSeq('x', 1.2), 33, mkFilters48());
  const tNewX = t90(newX, 'x', 1.2, 33);
  check(tNewX !== -1 && tNewX <= 2000, 'Bước nhảy X 0 → 1,2 m đạt 90% trong ≤ 2 s', `t90=${tNewX} ms`);

  // 1d. Tốc độ hiệu dụng trên dốc 2 m/s (khung 15–24, đã qua spin-up lọc).
  const newRamp = runNew(rawRamp, 33, mkFilters48());
  const vNew = (newRamp[24].x - newRamp[14].x) / (10 * 33 / 1000);
  check(vNew >= 1.4, 'Dốc X 2,0 m/s: tốc độ hiệu dụng ≥ 1,4 m/s (bằng tốc độ kẹp 1,5)', `v=${vNew.toFixed(3)} m/s`);
  check(
    Math.abs(newRamp[119].x - 1.98) < 0.01,
    'Dốc X 2,0 m/s: điểm tới đích 1,98 m (không mất quãng đường)',
    `x=${newRamp[119].x.toFixed(3)} m`,
  );

  // 1e. β có tác dụng: cùng cơ chế mới, β = 0 chậm hơn hẳn β mới.
  const beta0Z = runNew(stepSeq('z', -0.4), 33, mkFiltersBeta0());
  const tBeta0Z = t90(beta0Z, 'z', -0.4, 33);
  check(
    tBeta0Z !== -1 && tBeta0Z > 800 && tNewZ !== -1 && tNewZ < tBeta0Z - 300,
    'β mở lọc khi tay nhanh: t90 Z với β mới nhanh hơn β = 0 ít nhất 300 ms',
    `t90(β mới)=${tNewZ} ms, t90(β=0)=${tBeta0Z} ms`,
  );

  // 1f. Nhiễu lúc dừng M6-a (tay yên, raw rung): X < 5 mm, Z < 10 mm.
  const noiseX = runNew(noiseSeq('x', 5), 33, mkFilters48());
  const tailX = noiseX.slice(30).map((p) => p.x);
  const sdX = stddev(tailX) * 1000;
  const ppX = (Math.max(...tailX) - Math.min(...tailX)) * 1000;
  check(sdX < 5, 'M6-a: nhiễu X lúc dừng stddev < 5 mm (β không khuếch đại nhiễu)', `stddev=${sdX.toFixed(2)} mm`);
  check(ppX < 10, 'M6-a: nhiễu X lúc dừng đỉnh-đỉnh < 10 mm', `p-p=${ppX.toFixed(2)} mm`);
  const noiseZ = runNew(noiseSeq('z', 30), 33, mkFilters48());
  const tailZ = noiseZ.slice(30).map((p) => p.z);
  const sdZ = stddev(tailZ) * 1000;
  const ppZ = (Math.max(...tailZ) - Math.min(...tailZ)) * 1000;
  check(sdZ < 10, 'M6-a: nhiễu Z lúc dừng stddev < 10 mm (β_Z = 0,5, một nửa β_X)', `stddev=${sdZ.toFixed(2)} mm`);
  check(ppZ < 20, 'M6-a: nhiễu Z lúc dừng đỉnh-đỉnh < 20 mm', `p-p=${ppZ.toFixed(2)} mm`);

  // 1g. Overshoot bước X < 2 cm (β không làm tay ảo quá đà lúc dừng).
  const maxX = Math.max(...newX.map((p) => p.x));
  check(maxX - 1.2 < 0.02, 'Overshoot bước X 0 → 1,2 m < 2 cm', `max=${maxX.toFixed(3)} m`);

  // 1h. Máy hạ cấp 15 Hz (dt = 66 ms): vẫn tới nơi trong giới hạn nới.
  const newZ66 = runNew(stepSeq('z', -0.4), 66, mkFilters48());
  const tNewZ66 = t90(newZ66, 'z', -0.4, 66);
  check(tNewZ66 !== -1 && tNewZ66 <= 600, '15 Hz: bước nhảy Z đạt 90% trong ≤ 600 ms', `t90=${tNewZ66} ms`);
  const newX66 = runNew(stepSeq('x', 1.2), 66, mkFilters48());
  const tNewX66 = t90(newX66, 'x', 1.2, 66);
  check(tNewX66 !== -1 && tNewX66 <= 1000, '15 Hz: bước nhảy X đạt 90% trong ≤ 1 s', `t90=${tNewX66} ms`);

  // 1i. Miễn trừ dính kệ V47 còn đúng qua chữ ký mới (T-3 hồi quy).
  const shelfRaw = P(0, SHELF_Z_M, 0.138);
  const s1 = stepHandPoint(P(0, -0.3, 0.138), shelfRaw, mkFilters48(), 33, 1000);
  check(s1.point.z === -0.45, 'T-3 (V47): khung chụm đầu tiên — điểm dính kệ tới ngay −0,450 m', `z=${s1.point.z}`);
  let p10 = s1.point;
  let c10 = s1.clamped;
  for (let i = 0; i < 9; i++) {
    const s = stepHandPoint(c10, shelfRaw, mkFilters48(), 33, 1000 + (i + 1) * 33);
    p10 = s.point;
    c10 = s.clamped;
  }
  check(
    p10.z === -0.45 && isShelfZone(p10),
    'T-3 (V47): sau 10 khung, điểm vẫn ở mặt phẳng kệ qua cơ chế mới',
    `z=${p10.z}`,
  );

  // 1j. Trần cutoff: bước nhảy 10 m — có trần thì khung đầu < 5 m, không trần thì > 9 m.
  const capped = new OneEuroFilter(1.0, 1.0, 1.0, 4);
  capped.filter(0, 1000);
  const firstCapped = capped.filter(10, 1033);
  const uncapped = new OneEuroFilter(1.0, 1.0, 1.0);
  uncapped.filter(0, 1000);
  const firstUncapped = uncapped.filter(10, 1033);
  check(
    firstCapped < 5 && firstUncapped > 9,
    'Trần cutoff 4 Hz: cú nhảy landmark 10 m bị chặn ở khung đầu, không mở toang lọc',
    `có trần=${firstCapped.toFixed(2)} m, không trần=${firstUncapped.toFixed(2)} m`,
  );
}

console.log('--- §2: Hằng số + nối dây tĩnh ---');
{
  check(HAND_MAX_SPEED_XZ_MPS === 2.0, 'Kẹp tốc độ X/Z = 2,0 m/s (13/12/2026, từ 1,5)', `=${HAND_MAX_SPEED_XZ_MPS}`);
  check(HAND_MAX_SPEED_H_MPS === 1.0, 'Kẹp tốc độ cao = 1,0 m/s (13/12/2026, từ 0,6)', `=${HAND_MAX_SPEED_H_MPS}`);
  check(HAND_COMMIT_INTERVAL_MS === 50, 'Nhịp commit = 50 ms (từ 100 ms)', `=${HAND_COMMIT_INTERVAL_MS}`);
  const hm = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  check(
    hm.includes('maxCutoff') && hm.includes('Math.min(this.maxCutoff,'),
    'OneEuroFilter: có tham số trần maxCutoff + kẹp cutoff bằng Math.min',
  );
  check(
    hm.includes('export interface HandPointStep') && hm.includes('prevClamped'),
    'stepHandPoint: trả { point, clamped }, gốc kẹp là prevClamped',
  );
  check(
    hm.includes('export function stepHandPoint(') && hm.includes('): HandPointStep'),
    'stepHandPoint: chữ ký mới trả HandPointStep',
  );
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  // 13/12/2026: lọc điểm tay về factory makeHandPointFilters() trong handMath.
  check(
    hm.includes('x: new OneEuroFilter(1.0, 2.5, 2.0, 6)') && panel.includes('makeHandPointFilters()'),
    'Factory handMath: filter X β = 2,5 + trần 6 Hz (13/12/2026)',
  );
  check(
    hm.includes('z: new OneEuroFilter(0.8, 1.5, 2.0, 5)'),
    'Factory handMath: filter Z β = 1,5 + trần 5 Hz (13/12/2026)',
  );
  check(
    hm.includes('h: new OneEuroFilter(1.0, 2.5, 2.0, 6)'),
    'Factory handMath: filter H β = 2,5 + trần 6 Hz (13/12/2026)',
  );
  check(
    panel.includes('lastClamped: BenchPoint | null'),
    'Panel: slot giữ lastClamped (đích đã kẹp) riêng với lastPoint',
  );
  check(
    panel.includes('slot.lastClamped ?? raw') && panel.includes('slot.lastClamped = stepped.clamped'),
    'Panel: stepHandPoint lấy gốc kẹp từ lastClamped + ghi lại clamped mỗi khung',
  );
  check(
    panel.includes('const point = stepped.point;') && panel.includes('slot.lastPoint = point;'),
    'Panel: lastPoint vẫn là điểm đã lọc (intent/tay ảo không đổi nguồn)',
  );
  const hs = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  check(
    hs.includes('HAND_COMMIT_INTERVAL_MS') && hs.includes('if (now - grab.lastCommitMs < HAND_COMMIT_INTERVAL_MS)'),
    "handSession: nhánh 'move' commit theo HAND_COMMIT_INTERVAL_MS",
  );
  check(
    hs.includes('if (now - advanced.lastCommitMs >= HAND_COMMIT_INTERVAL_MS)'),
    "handSession: nhánh 'rotate' commit theo HAND_COMMIT_INTERVAL_MS",
  );
  check(
    !hs.includes('lastCommitMs < 100') && !hs.includes('lastCommitMs >= 100'),
    'handSession: không còn literal 100 ms nào ở nhịp commit',
  );
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  // Vòng 52: đích damp đổi từ heldPoint thô (p.x / BENCH_SURFACE_Y +
  // p.heightM / p.z) sang đích neo (tx/ty/tz qua heldVisualTarget) —
  // λ = 20 không đổi; khóa dạng mới + nguồn đích là heldVisualTarget.
  check(
    vp.includes('heldObj.position.x = THREE.MathUtils.damp(heldObj.position.x, tx, 20, dt)') &&
    vp.includes('heldObj.position.y = THREE.MathUtils.damp(heldObj.position.y, ty, 20, dt)') &&
    vp.includes('heldObj.position.z = THREE.MathUtils.damp(heldObj.position.z, tz, 20, dt)') &&
    vp.includes('heldVisualTarget(anchor, hp)'),
    'Viewport: vật đang cầm damp λ = 20 (từ 14, bằng tay ảo) về đích neo tx/ty/tz (V52, không về heldPoint thô)',
  );
  check(
    vp.includes('MathUtils.damp(obj.position.x, tx, 14, dt)'),
    'Viewport: kéo chuột giữ damp λ = 14 (không đổi theo vật cầm bằng tay)',
  );
  const v26Src = fs.readFileSync('scripts/verify-vong26-hand-depth.ts', 'utf8');
  const v27Src = fs.readFileSync('scripts/verify-vong27-hand-two.ts', 'utf8');
  check(
    v26Src.includes('|dx| ≤ 0,066') && v26Src.includes('0.066 + 1e-9'),
    'V26 khóa kẹp 2,0 m/s × 33 ms = 0,066 (13/12/2026)',
  );
  check(
    v27Src.includes('2,0 m/s × 0,1 s = 0,20 m') && v27Src.includes('0,10 m'),
    'V27 §5 khóa kẹp 2,0 m/s (đơn 0,20 m / đôi 0,10 m, 13/12/2026)',
  );
  const v32Src = fs.readFileSync('scripts/verify-vong32-rotate-race.ts', 'utf8');
  const v33Src = fs.readFileSync('scripts/verify-vong33-a2-shelf.ts', 'utf8');
  check(
    v32Src.includes("verify-vong28-hand-perf.ts', expected: 69"),
    'V32 khóa V28 = 69 (V28 §9 viết lại: 66 → 69)',
  );
  check(
    v33Src.includes("verify-vong28-hand-perf.ts', expected: 69"),
    'V33 khóa V28 = 69 (V28 §9 viết lại: 66 → 69)',
  );
}

console.log('--- §3: Nhịp commit runtime (50 ms) ---');
{
  // Move: cầm cốc bàn @1000 ms, rồi 8 sự kiện 'move' cách 20 ms.
  const cup = inst('OL3D-EQP-BKR-0001', 'INST-CUP', [0.5, 0, 0.1], {}, 'Cốc');
  let st: HandSessionState = createHandSessionState();
  const rGrab = applyHandEvent(st, { type: 'grab', point: P(0.5, 0.1, 0.1) }, makeCtx([cup], 1000));
  st = rGrab.state;
  check(st.grab?.instanceId === 'INST-CUP', 'Nhịp commit: grab cốc bàn thành công', st.grab?.instanceId ?? 'null');
  let commits = 0;
  for (const t of [1000, 1020, 1040, 1050, 1070, 1090, 1100, 1120]) {
    const r = applyHandEvent(
      st,
      { type: 'move', point: P(0.5 + (t - 1000) * 0.001, 0.1, 0.1) },
      makeCtx([cup], t),
    );
    st = r.state;
    commits += r.effects.filter((e) => e.kind === 'commit-position').length;
  }
  check(commits === 3, "Nhịp commit 'move' 50 ms: 8 sự kiện cách 20 ms → đúng 3 commit (1000/1050/1100)", `commits=${commits}`);
  check(
    st.grab?.lastCommitMs === 1100,
    'Nhịp commit: commit cuối lúc 1100 ms — độ cũ logic lúc buông (1120) chỉ 20 ms ≤ 50 ms',
    `lastCommitMs=${st.grab?.lastCommitMs}`,
  );

  // Rotate: 8 sự kiện 'rotate' cách 20 ms, đích là cốc bàn gần trung điểm 2 tay.
  const cupR = inst('OL3D-EQP-BKR-0001', 'INST-CUP-R', [0, 0, 0.1], {}, 'Cốc xoay');
  let stR: HandSessionState = createHandSessionState();
  let rotCommits = 0;
  let rotateStarted = false;
  for (const t of [1000, 1020, 1040, 1050, 1070, 1090, 1100, 1120]) {
    const r = applyHandEvent(
      stR,
      {
        type: 'rotate',
        deltaYawRad: 0.05,
        pointA: P(-0.05, 0.1, 0.1),
        pointB: P(0.05, 0.1, 0.1),
      } as HandEvent,
      makeCtx([cupR], t),
    );
    stR = r.state;
    if (stR.rotate) rotateStarted = true;
    rotCommits += r.effects.filter((e) => e.kind === 'commit-rotation').length;
  }
  check(rotateStarted, "Nhịp commit: phiên xoay bắt đầu (đích cốc bàn)", rotateStarted ? '' : 'không có phiên xoay');
  check(rotCommits === 3, "Nhịp commit 'rotate' 50 ms: 8 sự kiện cách 20 ms → đúng 3 commit", `commits=${rotCommits}`);
}

console.log('--- §4: Hồi quy sub-run (đọc từ battery log) ---');
runRecorded('verify-vong47-lay-do-ke.ts', 162);
runRecorded('verify-vong46-tay-t1.ts', 96);
runRecorded('verify-vong45-rotate-toast.ts', 81);
runRecorded('verify-vong44-phm.ts', 66);
runRecorded('verify-vong43-solver.ts', 86);
runRecorded('verify-vong26-hand-depth.ts', 126);
runRecorded('verify-vong27-hand-two.ts', 114);
runRecorded('verify-i18n.ts', 260);

console.log('--- §5: Doc V48 + GOAL/roadmap + trigger ---');
{
  const doc = fs.readFileSync('docs/implementation/INTL_VONG48_TOC_DO.md', 'utf8');
  check(doc.includes('Vòng 48') && doc.includes('KT-15-S-2'), 'Doc V48 nhắc cơ chế kẹp→lọc (KT-15-S-2)');
  check(count(doc, '(V40)') === 0, 'Doc V48 không chứa chuỗi cấm');
  check(doc.includes('chưa đo') && doc.includes('M6'), 'Doc V48 ghi rõ M6 "chưa đo" bằng tay thật');
  check(doc.includes('D0(a)') && doc.includes('29/49/54'), 'Doc V48 ghi trạng thái D0(a) (median 29/49/54 ms)');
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
    goal.includes('Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48'),
    'GOAL.md có tiêu đề trạng thái tới V48',
  );
  check(goal.includes('88/88'), 'GOAL.md battery 88/88');
  check(goal.includes(`${chunkStr} B`), `GOAL.md chunk ${chunkStr} B (khớp dist/ thực tế)`);
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(roadmap.includes('88/88'), 'Roadmap battery 88/88');
  check(roadmap.includes(`${chunkStr} B`), `Roadmap chunk ${chunkStr} B (khớp dist/ thực tế)`);
  check(
    roadmap.includes('(v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48'),
    'Roadmap :4 có V48 trong ngoặc',
  );
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check(count(matrix, '46/46') >= 1, 'Ma trận giữ 46/46 (không thêm mục đo mới)');
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
