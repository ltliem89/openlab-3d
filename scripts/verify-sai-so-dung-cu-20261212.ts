/**
 * Sai số dụng cụ thực tế 0,01–0,2% (user chốt 12/12/2026).
 * Kiểm: mọi dụng cụ trong bảng có lệch hệ thống trong khoảng user chốt;
 * số hiển thị lệch khỏi giá trị thật không quá biên (bias+nhiễu+½ĐCNN);
 * số 0 hiển thị 0; lệch cố định theo instance; dung sai guard hiện có
 * lớn hơn biên sai số nên đọc đúng số lệch tối đa vẫn qua.
 * Chạy: npx tsx scripts/verify-sai-so-dung-cu-20261212.ts
 */
import {
  INSTRUMENT_ERROR_SPECS,
  INSTRUMENT_ERROR_MIN_PCT,
  INSTRUMENT_ERROR_MAX_PCT,
  instrumentBiasPct,
  applyInstrumentError,
  instrumentErrorBound,
} from '../src/core-physics/instrumentError';

let pass = 0;
let fail = 0;
function check(ok: boolean, label: string, detail = '') {
  if (ok) { pass += 1; console.log(`  ✅ PASS: ${label}`); }
  else { fail += 1; console.log(`  ❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`); }
}

const assetIds = Object.keys(INSTRUMENT_ERROR_SPECS);
check(assetIds.length >= 18, `Bảng sai số phủ ${assetIds.length} dụng cụ đo`);

// §1: khoảng lệch hệ thống mọi dụng cụ nằm trong 0,01–0,2% user chốt.
for (const id of assetIds) {
  const [lo, hi] = INSTRUMENT_ERROR_SPECS[id].biasPctRange;
  check(
    lo >= INSTRUMENT_ERROR_MIN_PCT && hi <= INSTRUMENT_ERROR_MAX_PCT && lo <= hi,
    `${id} lệch hệ thống ${lo}–${hi}% trong khoảng 0,01–0,2%`,
  );
}

// §2: lệch cố định theo instance, khác instance khác lệch (ít nhất vài cặp).
{
  const a1 = instrumentBiasPct('OL3D-EQP-BAL-0001', 'inst-A');
  const a2 = instrumentBiasPct('OL3D-EQP-BAL-0001', 'inst-A');
  check(a1 !== null && a1 === a2, 'Cùng instance lệch hệ thống cố định trong phiên', `${a1} vs ${a2}`);
  const biases = new Set(
    Array.from({ length: 20 }, (_, i) => instrumentBiasPct('OL3D-EQP-BAL-0001', `inst-${i}`)?.toFixed(5)),
  );
  check(biases.size >= 15, `20 chiếc cân lệch khác nhau (${biases.size} mức) — như dụng cụ thật`);
  check(
    [...biases].every((b) => Math.abs(Number(b)) >= 0.01 && Math.abs(Number(b)) <= 0.2),
    'Mọi lệch instance trong 0,01–0,2%',
  );
}

// §3: số hiển thị trong biên sai số, số 0 hiển thị 0, asset ngoài bảng nguyên vẹn.
const SAMPLES: Record<string, number> = {
  'OL3D-EQP-BAL-0001': 96, 'OL3D-EQP-CYL-0001': 74.5, 'OL3D-EQP-DYN-0001': 0.49,
  'OL3D-EQP-THM-0001': 78.3, 'OL3D-EQP-AMP-0001': 0.6, 'OL3D-EQP-VOL-0001': 6,
  'OL3D-EQP-DMM-0001': 6, 'OL3D-EQP-PHO-0002': 0.714, 'OL3D-EQP-CAL-0001': 25.4,
  'OL3D-EQP-PHM-0001': 7, 'OL3D-EQP-PSU-0001': 6, 'OL3D-EQP-SLB-0001': 45,
};
for (const [id, trueVal] of Object.entries(SAMPLES)) {
  const bound = instrumentErrorBound(id, trueVal);
  let ok = true;
  let worst = 0;
  for (let i = 0; i < 30; i += 1) {
    for (const t of [0, 700, 1400, 2100]) {
      const shown = applyInstrumentError(id, `inst-${i}`, trueVal, { timeMs: t });
      worst = Math.max(worst, Math.abs(shown - trueVal));
      if (Math.abs(shown - trueVal) > bound + 1e-9) ok = false;
    }
  }
  check(ok, `${id} số hiển thị lệch ≤ biên ${bound.toFixed(4)} (lệch lớn nhất đo được ${worst.toFixed(4)})`);
  check(applyInstrumentError(id, 'inst-0', 0, { timeMs: 0 }) === 0, `${id} giá trị thật 0 hiển thị đúng 0`);
}
check(
  applyInstrumentError('OL3D-EQP-BKR-0250', 'x', 123.456) === 123.456,
  'Asset ngoài bảng sai số giữ nguyên giá trị',
);

// §3b: TỔNG |lệch hệ thống| + nhiễu ≤ trần 0,2% user chốt (hồi quy
// 12/12: bias 0,2% + nhiễu 0,02–0,05% từng đẩy tổng tới 0,25%).
// displayStep cực nhỏ để tách lượng tử hóa khỏi phép đo tổng sai số.
for (const id of assetIds) {
  const spec = INSTRUMENT_ERROR_SPECS[id];
  const trueVal = spec.basis === 'fullScale' ? (spec.fullScale ?? 100) / 2 : 100;
  const base = spec.basis === 'fullScale' ? (spec.fullScale ?? 100) : Math.abs(trueVal);
  let worstPct = 0;
  for (let i = 0; i < 60; i += 1) {
    for (const t of [0, 700, 1400, 2100, 2800]) {
      const shown = applyInstrumentError(id, `inst-${i}`, trueVal, {
        timeMs: t, displayStep: 1e-9,
      });
      worstPct = Math.max(worstPct, (Math.abs(shown - trueVal) / base) * 100);
    }
  }
  check(
    worstPct <= INSTRUMENT_ERROR_MAX_PCT + 1e-6,
    `${id} tổng lệch+nhiễu ≤ 0,2% (lớn nhất đo được ${worstPct.toFixed(4)}%)`,
  );
}

// §4: guard dung sai hiện có > biên sai số hiển thị → đọc đúng vẫn qua.
// (Guard đọc giá trị thật trong state; đây kiểm phía học sinh đối chiếu số
// trên dụng cụ với ngưỡng bài học: lệch tối đa không đẩy qua ngưỡng.)
const GUARDS: Array<[string, string, number, number, number]> = [
  // [assetId, mô tả guard, giá trị thật tại ngưỡng, dung sai guard, bước hiển thị]
  ['OL3D-EQP-DYN-0001', 'WF-03 lực kế quả 50 g ±0,02 N', 0.49, 0.02, 0.01],
  ['OL3D-EQP-DYN-0001', 'WF-09 lực kế trụ nhôm ±0,02 N', 0.65, 0.02, 0.01],
  ['OL3D-EQP-BAL-0001', 'WF-10 muối tịnh 10,0 g ±0,2 g', 10, 0.2, 0.01],
  ['OL3D-EQP-VOL-0001', 'WF-05/12/13 vôn kế ±0,1 V', 6, 0.1, 0.01],
  ['OL3D-EQP-AMP-0001', 'WF-12 ampe kế lệch ≤5%', 0.6, 0.03, 0.01],
  ['OL3D-EQP-SLB-0001', 'WF-07 góc tới 45° ±2°', 45, 2, 0.1],
  ['OL3D-EQP-PHM-0001', 'pH trung tính 7,0 ±0,05', 7, 0.05, 0.01],
];
for (const [id, label, trueVal, tol, step] of GUARDS) {
  const bound = instrumentErrorBound(id, trueVal, step);
  check(bound < tol, `Guard ${label}: biên sai số ${bound.toFixed(4)} < dung sai ${tol} — đọc lệch tối đa vẫn qua`);
}

console.log(`\nTổng: ${pass} PASS / ${fail} FAIL`);
process.exitCode = fail > 0 ? 1 : 0;
