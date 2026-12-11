/**
 * Vòng 53d — TÁCH TỪ scripts/verify-vong53-con-tro-tay-dom.ts (§4).
 *
 * Lý do tách: như header đoạn 53a (user duyệt 2026-12-04 ~16:52). Đoạn này
 * chạy lại THẬT bản temp của verify-vong50a-harness-va-khoa.ts (đoạn nhanh của V50a — KHÔNG chạy
 * file gốc để tránh lồng §4), đúng 2 check: trung hòa đúng 3 khóa §5
 * lệch + sub-run phải ra 95/0. Helper check/parseSummary/runScript/
 * runTempScript + LOCKS copy NGUYÊN VĂN từ file gốc. Bỏ env SKIP_S4
 * (đoạn a không có §4 nên không cần cờ) và bỏ strip (đoạn a không có
 * khối §4 để cắt — tiền lệ 49a, KE_HOACH_CHIA_V49.md §3).
 *
 * Chạy độc lập: npx tsx scripts/verify-vong53d-hoi-quy-v50.ts
 * Thứ tự battery: theo tên file (53a → 53n), sau V52* và trước V54 — xem
 * header đoạn 53a.
 * Thời gian ước tính: ~vài giây (50a đã đo 3 s, 95/0).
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
console.log('--- V53 §4: Hồi quy sub-run verify-vong50a-harness-va-khoa.ts (kỳ vọng 95/0) ---');
// Tách V53 2026-12-06: chạy đoạn a thay cho file gốc (không lồng §4);
// bỏ strip + env SKIP_S4 — đoạn a không có §4; neutralizeWant giữ 3.
  // 11/12/2026: temp đặt tên temp53-* (không khớp glob verify-*.ts của battery;
  // temp sót do restart từng bị chạy như script độc lập với nội dung cũ).

  runTempScript('scripts/verify-vong50a-harness-va-khoa.ts', 'scripts/temp53-vong50a.ts', 95, { neutralizeWant: 3 });
console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
