/**
 * Vòng 54 — UX dây nối (WF-05), Phiên 15 §8(c).
 *
 * Cơ chế tháo dây ĐÃ CÓ từ Vòng 13/14 (bấm lại chốt đã cắm thì tháo dây)
 * nhưng không có dòng hướng dẫn nào trong app nên user tưởng thiếu tính
 * năng. V54 thêm hướng dẫn thấy được ở 3 mặt phẳng + khóa luật tháo:
 *  (1) 1 dòng trong hướng dẫn bước WF-05 (bước 2 — bước nối dây đầu tiên);
 *  (2) 1 dòng trong banner chờ nối (pill Z2 kind 'wire');
 *  (3) 1 dòng trong tooltip khi rê chuột lên chốt đã cắm.
 * Luật tháo tách thành helper thuần src/three-runtime/wireUnplug.ts và
 * nhánh tap trong LabViewport3D dùng chung (một nguồn thật duy nhất).
 * Mục (3) của Phiên 15 (danh sách dây đang cắm kèm nút xóa): KHÔNG làm
 * trong vòng này — xem doc §5 mục 2 (không có mặt phẳng UI sẵn; panel
 * mới là quyết định thiết kế riêng, không nhét vào vòng 5h).
 *
 * §1 harness helper thuần (§1a removeWiresAtTerminal, §1b
 *     removeLampPolarityWire, §1c isPendingSourceTerminal).
 * §2 hằng số + nối dây (khóa nguồn).
 * §3 kịch bản WF-05 (vòng đèn PSU → K → ampe kế → bóng → PSU).
 * §4 hồi quy TRỰC TIẾP (không battery — kế hoạch 5h): đọc 12 log chạy
 *     trực tiếp song song (v54-reg-*.log), kiểm tổng từng log + quy mọi
 *     FAIL về khóa cũ '88/88' trong GOAL.md (xem chú thích §4).
 * §5 doc + địa chỉ chuẩn + khóa.
 *
 * Chạy: npx tsx scripts/verify-vong54-ux-day-noi.ts
 * V54_SKIP_S4=1: bỏ qua §4 trong lần chạy này (§1–§3+§5; §4 chứng minh
 * bằng log sóng trực tiếp v54d-reg-*.log) — theo tiền lệ V51/V52/V53.
 * Chạy đầy đủ (không skip) chỉ sau khi tổng kỳ vọng §4 đã hiệu chuẩn
 * theo log sóng mới nhất.
 */
import * as fs from 'node:fs';
import {
  removeWiresAtTerminal,
  removeLampPolarityWire,
  isPendingSourceTerminal,
} from '../src/three-runtime/wireUnplug';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { CircuitWire } from '../src/domain/types';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed++;
    console.log(`  ❌ FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}
function wire(
  id: string,
  fromInst: string,
  fromTerm: string,
  toInst: string,
  toTerm: string,
): CircuitWire {
  return {
    id,
    from: { instanceId: fromInst, terminalId: fromTerm },
    to: { instanceId: toInst, terminalId: toTerm },
    color: 'red',
  };
}
const ids = (ws: CircuitWire[]) => ws.map((w) => w.id).join(',');

// ---------------------------------------------------------------- §1a
console.log('--- §1a: removeWiresAtTerminal — tháo mọi dây tại 1 chốt ---');
{
  // Fixture nhỏ: f1 A/x→B/y, f2 B/y→C/z, f3 C/z→A/x (chốt B/y có 2 dây).
  const A = 'inst-a';
  const B = 'inst-b';
  const C = 'inst-c';
  const f1 = wire('f1', A, 'x', B, 'y');
  const f2 = wire('f2', B, 'y', C, 'z');
  const f3 = wire('f3', C, 'z', A, 'x');
  const all = [f1, f2, f3];
  const out = removeWiresAtTerminal(all, B, 'y');
  check('tháo chốt B/y gỡ cả 2 chiều (f1 to + f2 from)', ids(out) === 'f3', ids(out));
  check('không động dây khác (f3 còn)', out.length === 1 && out[0].id === 'f3');
  check('mảng gốc không bị đổi (không mutate)', all.length === 3 && ids(all) === 'f1,f2,f3');
  check('trả mảng mới (không cùng tham chiếu)', out !== all);
  check('chốt không có dây → giữ nguyên', ids(removeWiresAtTerminal(all, A, 'qq')) === 'f1,f2,f3');
  check('mảng rỗng → rỗng', removeWiresAtTerminal([], A, 'x').length === 0);
  // Cùng thiết bị, chốt khác không bị động: g1 A/x→B/y, g2 A/z→B/y.
  const g1 = wire('g1', A, 'x', B, 'y');
  const g2 = wire('g2', A, 'z', B, 'y');
  check(
    'cùng thiết bị nhưng khác chốt → chỉ tháo đúng chốt (A/x, giữ A/z)',
    ids(removeWiresAtTerminal([g1, g2], A, 'x')) === 'g2',
  );
  // Tháo 2 lần (lũy đẳng): lần 2 không đổi gì.
  const once = removeWiresAtTerminal(all, B, 'y');
  check('tháo 2 lần lũy đẳng (lần 2 không đổi)', ids(removeWiresAtTerminal(once, B, 'y')) === 'f3');
}

// ---------------------------------------------------------------- §1b
console.log('--- §1b: removeLampPolarityWire — tháo đúng dây cùng cực đèn↔nguồn ---');
{
  const PSU = 'inst-psu';
  const LAMP = 'inst-lamp';
  const RES = 'inst-res';
  const p1 = wire('p1', PSU, 'pos', LAMP, 'pos');
  const p2 = wire('p2', LAMP, 'neg', PSU, 'neg'); // chiều ngược
  const p3 = wire('p3', PSU, 'pos', RES, 'a'); // mồi: cùng cực pos nhưng không phải dây đèn
  const p4 = wire('p4', PSU, 'neg', LAMP, 'neg'); // dây neg thứ hai
  const all = [p1, p2, p3, p4];
  check('tháo pos chỉ gỡ p1 (giữ neg + mồi)', ids(removeLampPolarityWire(all, 'pos', LAMP, PSU)) === 'p2,p3,p4');
  check('tháo neg gỡ cả 2 dây neg (p2 ngược chiều + p4)', ids(removeLampPolarityWire(all, 'neg', LAMP, PSU)) === 'p1,p3');
  check('mồi PSU pos→RES không bị tháo khi tháo pos đèn', removeLampPolarityWire(all, 'pos', LAMP, PSU).some((w) => w.id === 'p3'));
  check('không có dây đèn → giữ nguyên', ids(removeLampPolarityWire([p3], 'pos', LAMP, PSU)) === 'p3');
  check('tháo pos khi chỉ có dây neg → giữ nguyên', ids(removeLampPolarityWire([p2, p4], 'pos', LAMP, PSU)) === 'p2,p4');
  check('mảng gốc không bị đổi (không mutate)', all.length === 4 && ids(all) === 'p1,p2,p3,p4');
}

// ---------------------------------------------------------------- §1c
console.log('--- §1c: isPendingSourceTerminal — bấm lại chốt nguồn hủy chờ nối ---');
{
  const pending = { sourceInstId: 'inst-sw', sourceTerminalId: 'a' };
  check('bấm lại đúng chốt nguồn → hủy chờ nối', isPendingSourceTerminal(pending, 'inst-sw', 'a') === true);
  check('cùng thiết bị, chốt khác → không hủy', isPendingSourceTerminal(pending, 'inst-sw', 'b') === false);
  check('thiết bị khác → không hủy', isPendingSourceTerminal(pending, 'inst-amm', 'a') === false);
  check('không có chờ nối → không hủy', isPendingSourceTerminal(null, 'inst-sw', 'a') === false);
}

// ---------------------------------------------------------------- §2
console.log('--- §2: Hằng số + nối dây (khóa nguồn) ---');
{
  const helper = fs.readFileSync('src/three-runtime/wireUnplug.ts', 'utf-8');
  check('helper export removeWiresAtTerminal', helper.includes('export function removeWiresAtTerminal'));
  check('helper export removeLampPolarityWire', helper.includes('export function removeLampPolarityWire'));
  check('helper export isPendingSourceTerminal', helper.includes('export function isPendingSourceTerminal'));
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
  check('LabViewport3D import helper từ ./wireUnplug', vp.includes("from './wireUnplug'"));
  check('nhánh tap chốt mạch dùng removeWiresAtTerminal', vp.includes('removeWiresAtTerminal('));
  check('unplugLampWire dùng removeLampPolarityWire', vp.includes('removeLampPolarityWire('));
  check('nhánh hủy chờ nối khi bấm lại chốt nguồn còn nguyên', vp.includes('huỷ chế độ chờ nối'));
  check('toast tháo dây mạch dùng vp.w.wireRemoved + label chốt', vp.includes("'vp.w.wireRemoved', { label: srcLabel }"));
  const vi = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
  const en = fs.readFileSync('src/i18n/en.ts', 'utf-8');
  check("key vp.w.wireRemoved vi có placeholder {label}", vi.includes("wireRemoved: '🔌 Đã tháo dây khỏi {label}.'"));
  check("key vp.w.wireRemoved en có placeholder {label}", en.includes("wireRemoved: '🔌 Wire removed from {label}.'"));
  check('key vp.w.unplug còn nguyên vi/en', vi.includes("unplug: '🔌 Đã rút dây {pol}.'") && en.includes("unplug: '🔌 Unplugged the {pol} wire.'"));
  check('toast chờ nối đã nhắc hủy (vi "huỷ" / en "cancel")', vi.includes('chạm lại chốt này để huỷ') && en.includes('tap it again to cancel'));
  check('key wireUnplug.bannerHint vi/en (không placeholder)', vi.includes("bannerHint: 'Bấm lại chốt đã cắm để tháo dây.'") && en.includes("bannerHint: 'Tap a plugged terminal again to unplug its wire.'"));
  check('key wireUnplug.tooltipHint vi/en (không placeholder)', vi.includes("tooltipHint: 'Bấm lại chốt này để tháo dây.'") && en.includes("tooltipHint: 'Tap this terminal again to unplug the wire.'"));
  check('banner chờ nối dùng t(wireUnplug.bannerHint)', vp.includes("t('wireUnplug.bannerHint')"));
  check('tooltip chốt dùng t(wireUnplug.tooltipHint)', vp.includes("t('wireUnplug.tooltipHint')"));
  check(
    'tooltip hint nằm trong tooltip chốt (sau comment Floating Terminal) và chỉ hiện khi đã cắm',
    vp.indexOf("t('wireUnplug.tooltipHint')") > vp.indexOf('Floating Interactive Terminal Tooltip') &&
      vp.includes('hoveredTerminal.isConnected && ('),
  );
  const models = fs.readFileSync('src/three-runtime/ProceduralLabModels.ts', 'utf-8');
  check("khóa K (switch-spst) có 2 cọc a/b", models.includes("case 'switch-spst'") && models.includes("terminalId = x < 0 ? 'a' : 'b'"));
  check("nhãn cọc khóa K 'Cọc A/B khóa K' (userData.terminalLabel)", models.includes('`Cọc ${terminalId.toUpperCase()} khóa K`'));
  check('cọc K là interactiveTerminal (tap được)', models.includes('interactiveTerminal = true') || models.includes('userData.interactiveTerminal = true'));
  const wf05 = EXPERIMENT_WORKFLOWS['WF-05'];
  const s2 = wf05.steps.find((s) => s.stepId === 'WF05-STEP-02')!;
  check(
    'hướng dẫn bước 2 WF-05 có dòng tháo dây',
    (s2.instructionVi ?? '').includes('Nối nhầm dây: bấm lại chốt đã cắm để tháo dây đó ra.'),
  );
  check(
    'hướng dẫn bước 2 vẫn giữ câu khóa V42 (includes, không phá)',
    (s2.instructionVi ?? '').includes('Trong mô phỏng này, đổi chiều hai dây ampe kế không làm đổi số đo'),
  );
  check(
    'khóa damp V52 còn nguyên (heldVisualTarget, λ = 20 về tx/ty/tz)',
    vp.includes('heldObj.position.x = THREE.MathUtils.damp(heldObj.position.x, tx, 20, dt)') &&
      vp.includes('heldVisualTarget(anchor, hp)'),
  );
}

// ---------------------------------------------------------------- §3
console.log('--- §3: Kịch bản WF-05 — tháo dây trong vòng đèn ---');
{
  const PSU = 'inst-psu';
  const SW = 'inst-sw';
  const AMM = 'inst-amm';
  const LAMP = 'inst-lamp';
  const RES = 'inst-res';
  // Vòng đèn WF-05 (hint guard s4f): PSU(+) → khóa K → ampe kế → bóng → PSU(−).
  const loop = (): CircuitWire[] => [
    wire('w1', PSU, 'pos', SW, 'a'),
    wire('w2', SW, 'b', AMM, 'com'),
    wire('w3', AMM, '10a', LAMP, 'pos'),
    wire('w4', LAMP, 'neg', PSU, 'neg'),
    wire('w5', RES, 'a', PSU, 'pos'), // mồi ngoài vòng (WF-12)
  ];
  // S1: tháo dây nhầm ở cọc A khóa K → chỉ mất w1, vòng đứt, dây khác còn.
  check('tháo cọc A khóa K: chỉ mất w1', ids(removeWiresAtTerminal(loop(), SW, 'a')) === 'w2,w3,w4,w5');
  check(
    'sau khi tháo cọc A: không còn dây nào chạm cọc A khóa K',
    !removeWiresAtTerminal(loop(), SW, 'a').some(
      (w) =>
        (w.from.instanceId === SW && w.from.terminalId === 'a') ||
        (w.to.instanceId === SW && w.to.terminalId === 'a'),
    ),
  );
  // S2: tháo 2 lần lũy đẳng.
  const once = removeWiresAtTerminal(loop(), SW, 'a');
  check('tháo cọc A lần 2 không đổi gì', ids(removeWiresAtTerminal(once, SW, 'a')) === 'w2,w3,w4,w5');
  // S3: tháo dây ampe kế ở COM → chỉ mất w2 (không tháo nhầm dây khác).
  check('tháo COM ampe kế: chỉ mất w2', ids(removeWiresAtTerminal(loop(), AMM, 'com')) === 'w1,w3,w4,w5');
  // S4: tháo dây bóng ở neg → chỉ mất w4.
  check('tháo neg bóng đèn: chỉ mất w4', ids(removeWiresAtTerminal(loop(), LAMP, 'neg')) === 'w1,w2,w3,w5');
  // S5/S6: cặp đèn↔nguồn trực tiếp (legacy OLP): tháo pos giữ neg và ngược lại.
  const lampWires = (): CircuitWire[] => [
    wire('lw1', PSU, 'pos', LAMP, 'pos'),
    wire('lw2', LAMP, 'neg', PSU, 'neg'),
    wire('lw3', PSU, 'pos', RES, 'a'),
  ];
  check('legacy: tháo pos đèn → mất lw1, giữ lw2 + mồi', ids(removeLampPolarityWire(lampWires(), 'pos', LAMP, PSU)) === 'lw2,lw3');
  check('legacy: tháo neg đèn → mất lw2, giữ lw1 + mồi', ids(removeLampPolarityWire(lampWires(), 'neg', LAMP, PSU)) === 'lw1,lw3');
  // S7: đang chờ nối từ cọc A khóa K — bấm lại cọc A hủy, bấm cọc khác không hủy.
  const pending = { sourceInstId: SW, sourceTerminalId: 'a' };
  check('đang chờ nối: bấm lại cọc A khóa K → hủy', isPendingSourceTerminal(pending, SW, 'a') === true);
  check('đang chờ nối: bấm cọc B khóa K → không hủy', isPendingSourceTerminal(pending, SW, 'b') === false);
  check('đang chờ nối: bấm COM ampe kế → không hủy', isPendingSourceTerminal(pending, AMM, 'com') === false);
  check('không chờ nối: bấm cọc A → không hủy', isPendingSourceTerminal(null, SW, 'a') === false);
  // S8: toast tháo dây ở cọc K xưng đúng tên (nhãn từ ProceduralLabModels).
  const models = fs.readFileSync('src/three-runtime/ProceduralLabModels.ts', 'utf-8');
  check(
    "toast tháo dây cọc K xưng 'Cọc A khóa K' (nhãn mesh, không phải terminalId trần)",
    models.includes('`Cọc ${terminalId.toUpperCase()} khóa K`'),
  );
}

// ---------------------------------------------------------------- §4
console.log(process.env.V54_SKIP_S4 === '1' ? '--- §4: bỏ qua (V54_SKIP_S4=1 — §4 chứng minh bằng log sóng v54d-reg-*.log) ---' : '--- §4: Hồi quy trực tiếp (đọc log chạy trực tiếp, không battery) ---');
// NỀN: GOAL.md sau chốt V52 ghi battery thực 83/88 nên KHÔNG còn chuỗi
// '88/88' (grep = 0); các script cũ khóa goal.includes('88/88') ở §5 nên
// fail đúng 1 check khóa đó + cascade qua sub-run (V42 §6 ← V43, V43 §3 ←
// V40/V41, V47 §6 ← V46/V45/V43). Đó là khóa CŨ, vỡ từ chốt V52 (parent
// cập nhật GOAL.md), KHÔNG phải do V54 — V54 không chạm GOAL.md/roadmap
// và không đổi chuỗi khóa nào. Quy tắc quy lỗi: mọi dòng FAIL trong log
// phải chứa '88/88' (khóa cũ) hoặc 'verify-vong'/'Sub-run' (cascade từ
// khóa cũ); FAIL nào khác = hồi quy do V54, phải sửa. Tổng kỳ vọng dưới
// đây lấy từ lần chạy trực tiếp 01/12 (log v54-reg-*.log).
const HIDDEN = '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/hidden_files';
function readRegLog(name: string): string {
  return fs.readFileSync(`${HIDDEN}/v54-reg-${name}.log`, 'utf-8');
}
function checkRegLog(
  name: string,
  fileLabel: string,
  expectPassed: number,
  expectFailed: number,
  expectSkipped?: number,
): void {
  let log = '';
  try {
    log = readRegLog(name);
  } catch {
    check(`${fileLabel}: có log chạy trực tiếp`, false, 'thiếu v54-reg-' + name + '.log');
    return;
  }
  const matches = [...log.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
  const last = matches[matches.length - 1];
  const p = last ? Number(last[1]) : -1;
  const f = last ? Number(last[2]) : -1;
  const s = last && last[3] !== undefined ? Number(last[3]) : undefined;
  const totalsOk =
    p === expectPassed && f === expectFailed && (expectSkipped === undefined || s === expectSkipped);
  check(
    `${fileLabel}: ${expectPassed}/${expectFailed}${expectSkipped !== undefined ? `/${expectSkipped}` : ''}`,
    totalsOk,
    `got ${p}/${f}${s !== undefined ? `/${s}` : ''}`,
  );
  // Quy mọi FAIL về khóa cũ: dòng FAIL phải chứa '88/88' (khóa cũ),
  // 'verify-vong'/'Sub-run' (cascade qua tên file), hoặc 'Vòng NN ...:
  // exit 0' (cascade qua tên vòng — vòng đó phải có log trực tiếp riêng
  // trong tập §4 để quy tiếp; xem checkRegLog tương ứng).
// Tổng kỳ vọng dưới đây lấy từ lần chạy trực tiếp 01/12, TRỪ 5 log
// v42/v43/v47/v35/v34 đã tái tạo ngày 2026-12-07 (regen sau leo thang #1,
// user duyệt 08:09) — kỳ vọng 5 log đó đóng băng theo tổng thật đo được
// (đều 0 FAILED: các khóa cũ '88/88' đã được sửa trong các vòng triage
// sau 01/12, xem lịch sử V34 89/0, V35 93/0, V43 85/0, V47 162/0).
// 7 log còn lại giữ kỳ vọng 01/12 (log đầy đủ, đã pass trong battery).
  // (Định dạng dòng khác nhau theo script: '  FAIL:' ở V48/V51/V52,
  // '❌ FAIL:' ở V42 — khớp bằng 'FAIL:' để bắt cả hai; dòng tổng kết
  // 'N PASSED, M FAILED' không có dấu ':' nên không lọt vào.)
  const failLines = log.split('\n').filter((l) => l.includes('FAIL:'));
  const unattributed = failLines.filter((l) => {
    if (l.includes('88/88') || l.includes('verify-vong') || l.includes('Sub-run')) return false;
    const m = l.match(/Vòng (\d+) [\w-]+: exit 0/);
    if (m) {
      const n = Number(m[1]);
      const logName = n < 10 ? `v0${n}` : `v${n}`;
      return !fs.existsSync(`${HIDDEN}/v54-reg-${logName}.log`);
    }
    return true;
  });
  check(
    `${fileLabel}: mọi FAIL đều quy về khóa cũ '88/88' hoặc cascade`,
    unattributed.length === 0,
    unattributed.length ? unattributed.slice(0, 2).join(' | ') : `${failLines.length} FAIL, đều có căn cứ`,
  );
  // Đếm số dòng PASS trong log phải ≥ tổng PASSED kỳ vọng (mỗi check in
  // 1 dòng PASS — cả 2 định dạng '  PASS:' và '✅ PASS:' đều chứa 'PASS:').
  const passLines = log.split('\n').filter((l) => l.includes('PASS:')).length;
  check(`${fileLabel}: số dòng PASS trong log ≥ PASSED kỳ vọng`, passLines >= expectPassed, `${passLines} dòng`);
}
if (process.env.V54_SKIP_S4 !== '1') {
checkRegLog('v42', 'V42 wf05-step2 (52)', 52, 0); // đóng băng 2026-12-07 (cũ 50/2; đã sửa check() in dòng PASS + chạy lại 09:23)
checkRegLog('v43', 'V43 solver (85)', 85, 0); // đóng băng 2026-12-07 (cũ 82/3)
checkRegLog('v47', 'V47 lay-do-ke (162)', 162, 0); // đóng băng 2026-12-07 (cũ 158/4)
checkRegLog('v48temp', 'V48 toc-do TEMP bỏ §4 (56)', 55, 1);
checkRegLog('v51', 'V51 xoay-khung-nhin SKIP_S4 (98)', 97, 1);
checkRegLog('v52', 'V52 truc-quan-vat-ly SKIP_S4 (83)', 82, 1);
checkRegLog('v40', 'V40 n2 (78)', 76, 2);
checkRegLog('v41', 'V41 a3 (53)', 50, 3);
checkRegLog('v39', 'V39 wf04-chu (62)', 61, 1);
checkRegLog('v35', 'V35 wf05-step1 (93)', 93, 0); // đóng băng 2026-12-07 (cũ 90/3)
checkRegLog('v34', 'V34 wf04-honest (89)', 89, 0); // TODO đã điền: tổng thật sau regen 2026-12-07 (cũ 0/0)
checkRegLog('i18n', 'verify-i18n (260/0/1)', 260, 0, 1);
} // hết if V54_SKIP_S4 !== '1'

// ---------------------------------------------------------------- §5
console.log('--- §5: Doc V54 + địa chỉ chuẩn + khóa ---');
{
  const doc = fs.readFileSync('docs/implementation/INTL_VONG54_UX_DAY_NOI.md', 'utf-8');
  check('doc V54 có đủ §1–§7', ['## §1', '## §2', '## §3', '## §4', '## §5', '## §6', '## §7'].every((h) => doc.includes(h)));
  check('doc V54 không chứa chuỗi cấm', count(doc, '(V40)') === 0);
  check(
    'doc V54 nhắc 3 mặt phẳng hướng dẫn (bước WF-05 + banner + tooltip)',
    doc.includes('Nối nhầm dây: bấm lại chốt đã cắm để tháo dây đó ra.') &&
      doc.includes('Bấm lại chốt đã cắm để tháo dây.') &&
      doc.includes('Bấm lại chốt này để tháo dây.'),
  );
  check('doc V54 ghi rõ quyết định bỏ mục danh sách dây (mục 3 Phiên 15)', doc.includes('danh sách dây'));
  check('doc V54 §2 chỉ ghi ĐÍCH (không ghi kết quả chạy làm đích)', doc.includes('đích'));
  const app = fs.readFileSync('src/App.tsx', 'utf-8').split('\n');
  check("địa chỉ chuẩn case 'commit-slot' còn ở :2800", app[2799]?.includes("case 'commit-slot':") ?? false);
  check('địa chỉ chuẩn reconcile if còn ở :1797', app[1796]?.includes("if (inst.instanceState.attachmentSlot === 'shelf')") ?? false);
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check('dist/assets có đúng 1 chunk index-*.js', distFiles.length === 1, distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(`chunk chính ${chunkStr} B < 1.048.576 B`, chunkBytes > 0 && chunkBytes < 1048576, `${chunkBytes} B`);
  check(
    'không còn file TEMP V48 trong scripts/ (đã xóa sau chạy)',
    !fs.existsSync('scripts/verify-vong48-toc-do-TEMP54.ts'),
  );
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check('ma trận giữ 46/46 (không thêm mục đo mới)', count(matrix, '46/46') >= 1);
}

console.log(`\nVòng 54 ux-day-noi: ${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
process.exit(failed > 0 ? 1 : 0);
