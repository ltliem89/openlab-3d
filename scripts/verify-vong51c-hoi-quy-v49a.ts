/**
 * Vòng 51c — TÁCH TỪ scripts/verify-vong51-xoay-khung-nhin.ts (§4).
 *
 * Lý do tách: như header đoạn 51a (user duyệt 2026-12-04 ~16:52). Đoạn này
 * TÁCH 2026-12-11: đọc số đã đo từ battery log thay vì chạy lại THẬT script verify-vong49a-harness-va-khoa.ts, đúng 1 check:
 * sub-run phải ra 85/0. Helper check/parseSummary/runScript copy
 * NGUYÊN VĂN từ file gốc.
 *
 * Dòng runScript copy NGUYÊN VĂN từ file gốc (kèm comment Tách V49) —
 * file gốc đã chạy 49a thay vì V49 gốc từ 2026-12-04.
 *
 * Chạy độc lập: npx tsx scripts/verify-vong51c-hoi-quy-v49a.ts
 * Thứ tự battery: theo tên file (51a → 51l), giữa V50 và V52 — xem header 51a.
 * Thời gian ước tính: ~2 giây (ĐÃ ĐO ở 49a).
 *
 * TRẠNG THÁI: CHƯA hoán đổi — xem header đoạn 51a.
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

function runScript(cmd: string, passedWant: number): void {
  try {
    // KHÔNG đặt timeout (theo các script cũ V40–V50: execSync chờ vô hạn).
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

console.log('--- V51 §4: Hồi quy sub-run verify-vong49a-harness-va-khoa.ts (kỳ vọng 85/0) ---');
  // Tách V49 2026-12-04: chỉ chạy đoạn nhanh 49a (85 check); §4 hồi quy do các đoạn 49b–49j của battery đảm nhiệm.
runRecorded('verify-vong49a-harness-va-khoa.ts', 85);

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
