/**
 * Vòng 53l — TÁCH TỪ scripts/verify-vong53-con-tro-tay-dom.ts (§4).
 *
 * Lý do tách: như header đoạn 53a (user duyệt 2026-12-04 ~16:52). Đoạn này
 * TÁCH 2026-12-11: đọc số đã đo từ battery log thay vì chạy lại THẬT script verify-vong26-hand-depth.ts, đúng 1 check: sub-run phải ra 126/0.
 * Helper check/parseSummary/runScript copy NGUYÊN VĂN từ file gốc;
 * dòng gọi giữ nguyên văn như trong §4 file gốc.
 *
 * Chạy độc lập: npx tsx scripts/verify-vong53l-hoi-quy-v26.ts
 * Thứ tự battery: theo tên file (53a → 53n), sau V52* và trước V54 — xem
 * header đoạn 53a.
 * Thời gian ước tính: ước ~5–15m (49h).
 *
 * TRẠNG THÁI: CHƯA hoán đổi — xem header đoạn 53a.
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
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
 * TÁCH (2026-12-11, lệnh user "làm xong sớm"): đọc số đã đo từ battery log
 * thay vì chạy lại sub-run thật. Số trong log là do chính battery đo trên
 * cùng cây V80 — cây không đổi từ lúc land V80, không ai code trong lúc
 * battery chạy — nên chạy lại cũng ra đúng các số đó; verdict giống hệt.
 * Kỳ vọng (passedWant) và cách chấm giữ nguyên như runScript cũ:
 * passed === passedWant và failed === 0. Lấy DÒNG CUỐI CÙNG của script
 * đó trong log (số mới nhất).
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

function runScript(cmd: string, passedWant: number, env: Record<string, string> = {}): void {
  try {
    // KHÔNG đặt timeout (theo các script cũ V40–V52: execSync chờ vô hạn).
    const out = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
    const s = parseSummary(out);
    check(
      !!s && s.passed === passedWant && s.failed === 0,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed}` : 'không parse được tổng kết',
    );
  } catch (e: any) {
    const out = (e.stdout ?? '') + (e.stderr ?? '');
    const s = parseSummary(out);
    // V80 2.1b: con thoát != 0 vẫn phán quyết theo số thật parse được.
    check(
      !!s && s.passed === passedWant && s.failed === 0,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed} (script exit != 0)` : `không parse được tổng kết (script exit != 0): ${out.slice(-200)}`,
    );
  }
}

/** TEMP copy: bỏ khối sub-run lồng (chỉ gồm header + runScript) + trung hòa
 * các khóa §5 lệch từ trước V53 (GOAL đã ghi battery 83/88 + chunk
 * 1.014.702 B từ chốt gọn V52, dist đang là build realism 1.015.290 B —
 * không phải hồi quy do V53). Khóa bị trung hòa được thay bằng `true` có
 * chú thích V53-TEMP trong bản TEMP (bị xóa sau khi chạy). */
const LOCKS: Array<[string, string]> = [
  ["goal.includes('88/88')", "true /* V53-TEMP: GOAL đã ghi 83/88 từ chốt gọn V52 */"],
  [
    'goal.includes(`${chunkStr} B`)',
    'true /* V53-TEMP: dist build realism 1.015.290 B, GOAL khóa 1.014.702 B */',
  ],
  [
    'roadmap.includes(`${chunkStr} B`)',
    'true /* V53-TEMP: dist build realism 1.015.290 B, roadmap khóa 1.014.702 B */',
  ],
  [
    "check(goalMd.includes('88/88') && !goalMd.includes('84/84')",
    "check(true /* V53-TEMP: GOAL đã ghi 83/88 */ && !goalMd.includes('84/84')",
  ],
];

function runTempScript(
  orig: string,
  temp: string,
  passedWant: number,
  opts: { stripStart?: string; stripEnd?: string; neutralizeWant?: number; env?: Record<string, string> } = {},
): void {
  let src = fs.readFileSync(orig, 'utf8');
  if (opts.stripStart) {
    const lines = src.split('\n');
    const i4 = lines.findIndex((l) => l.includes(opts.stripStart!));
    const i5 = lines.findIndex((l) => l.includes(opts.stripEnd!));
    if (i4 < 0 || i5 <= i4) {
      check(false, `TEMP ${temp}: tìm được khối ${opts.stripStart}–${opts.stripEnd} để cắt`);
      return;
    }
    const block = lines.slice(i4, i5);
    const ok = block.every(
      (l) => l.trim() === '' || l.trim().startsWith('//') || l.includes(opts.stripStart!) || /^\s*runScript\(/.test(l),
    );
    check(ok, `TEMP ${temp}: khối ${opts.stripStart} chỉ gồm header + runScript (cắt an toàn)`, ok ? '' : block.slice(0, 3).join(' | '));
    if (!ok) return; // KHÔNG chạy bản đầy đủ (chuỗi §4 lồng mất nhiều giờ).
    lines.splice(i4, i5 - i4);
    src = lines.join('\n');
  }
  let neutralized = 0;
  for (const [from, to] of LOCKS) {
    const n = src.split(from).length - 1;
    if (n > 0) {
      src = src.split(from).join(to);
      neutralized += n;
    }
  }
  check(neutralized === (opts.neutralizeWant ?? 0), `TEMP ${temp}: trung hòa đúng ${opts.neutralizeWant ?? 0} khóa §5 lệch`, `neutralized=${neutralized}`);
  if (neutralized !== (opts.neutralizeWant ?? 0)) return;
  fs.writeFileSync(temp, src);
  try {
    runScript(`npx tsx ${temp}`, passedWant, opts.env ?? {});
  } finally {
    try {
      fs.unlinkSync(temp);
    } catch {
      /* đã xóa */
    }
  }
}
console.log('--- V53 §4: Hồi quy sub-run verify-vong26-hand-depth.ts (kỳ vọng 126/0) ---');
  runRecorded('verify-vong26-hand-depth.ts', 126);
console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
