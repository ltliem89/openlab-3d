/**
 * Vòng 49b — TÁCH TỪ scripts/verify-vong49-map-chieu-sau.ts (§4).
 *
 * Lý do tách: như header đoạn 49a (user duyệt 2026-12-04 ~16:52). Đoạn này
 * chạy lại THẬT script verify-vong48-toc-do.ts (không đọc state PASS cũ), đúng 1 check:
 * sub-run phải ra 64/0. Helper check/parseSummary/runScript copy
 * NGUYÊN VĂN từ file gốc.
 *
 * Chạy độc lập: npx tsx scripts/verify-vong49b-hoi-quy-v48.ts
 * Thứ tự battery: theo tên file (49a → 49j), giữa V48 và V50 — xem KE_HOACH_CHIA_V49.md.
 * Thời gian ước tính: ~1h43m (ĐÃ ĐO — dài nhất, không tách nhỏ hơn được vì sub-run là nguyên script V48).
 *
 * TRẠNG THÁI: CHƯA hoán đổi — xem header đoạn 49a + KE_HOACH_CHIA_V49.md.
 */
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
    // V80 2.1b: con thoát != 0 vẫn phán quyết theo số thật parse được.
    check(
      !!s && s.passed === passedWant && s.failed === 0,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed} (script exit != 0)` : `không parse được tổng kết (script exit != 0): ${out.slice(-200)}`,
    );
  }
}

console.log('--- V49 §4: Hồi quy sub-run verify-vong48-toc-do.ts (kỳ vọng 64/0) ---');
runScript('npx tsx scripts/verify-vong48-toc-do.ts', 64);

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
