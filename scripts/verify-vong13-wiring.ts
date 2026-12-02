/**
 * Vòng 13 (1) — Kiểm định mô hình dây nối mạch điện tường minh:
 * solver solveWiredCircuit (thuần) + 2 hàm detect + guard WF-12.
 * Chạy: npx tsx scripts/verify-vong13-wiring.ts
 *
 * Lưu ý: flow nối dây OLP (đèn↔nguồn) giữ hệ boolean riêng, không qua
 * solver này — hồi quy của nó được bảo đảm bằng tsc + toàn bộ battery cũ
 * (đặc biệt verify-vong4-guards.ts, đã cập nhật fixture WF-12 sang có dây).
 */
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import {
  solveWiredCircuit,
  stampWiredCircuitReadings,
} from '../src/three-runtime/AssemblySystem';
import {
  detectAmmeterParallel,
  detectVoltmeterSeries,
} from '../src/domain/CognitiveNeuralEngine';
import type { SceneInstance, CircuitWire } from '../src/domain/types';

const PSU = 'OL3D-EQP-PSU-0001';
const RES = 'OL3D-EQP-RES-0001';
const RHE = 'OL3D-EQP-RHE-0001';
const AMP = 'OL3D-EQP-AMP-0001';
const VOL = 'OL3D-EQP-VOL-0001';

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown, detail = '') {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}${detail ? ` — ${detail}` : ''}`);
}
function checkClose(name: string, actual: number, expected: number, tol = 1e-6) {
  const ok = Math.abs(actual - expected) <= tol;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected} ± ${tol}`);
}
function guard(wf: string, step: number, instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!;
  return stepDef.validationGuard(instances);
}

function inst(
  assetId: string,
  state: Record<string, unknown> = {},
  pos: [number, number, number] = [0, 0, 0],
): SceneInstance {
  return {
    instanceId: 'test-' + assetId + '-' + pos.join(','),
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: state as SceneInstance['instanceState'],
  };
}
let wireSeq = 0;
function w(from: SceneInstance, fromT: string, to: SceneInstance, toT: string): CircuitWire {
  return {
    id: 'w' + (++wireSeq),
    from: { instanceId: from.instanceId, terminalId: fromT },
    to: { instanceId: to.instanceId, terminalId: toT },
    color: 'red',
  };
}

/**
 * Mô phỏng App reconcile cho fixture: solve + stamp meterWiring /
 * wiredCircuit + ghi multimeterValue từ số đọc của wired solver
 * (V/DCA → measuredVoltageV, A/DCA → measuredCurrentA).
 */
function wiredUp(instances: SceneInstance[], wires: CircuitWire[]): SceneInstance[] {
  const wired = solveWiredCircuit(instances, wires);
  const stamped = stampWiredCircuitReadings(instances, wired);
  return stamped.map((i) => {
    const meter = wired.meters[i.instanceId];
    if (!meter) return i;
    const mode = i.instanceState.multimeterMode;
    const val =
      mode === 'A' || mode === 'DCA' ? meter.measuredCurrentA : meter.measuredVoltageV;
    if (typeof val !== 'number') return i;
    return {
      ...i,
      instanceState: { ...i.instanceState, multimeterValue: val },
    };
  });
}

// Bố cục bàn: PSU (0,0,0), RHE (0.2,0,0), RES (0.4,0,0), AMP (0.6,0,0), VOL (0.6,0,0.2)
const psu = inst(PSU, { isPoweredOn: true, voltageSetting: 6 }, [0, 0, 0]);
const rhe = inst(RHE, { rheostatOhms: 10, rheostatAdjusted: true }, [0.2, 0, 0]);
const res = inst(RES, { resistanceOhms: 10 }, [0.4, 0, 0]);
const amp = inst(AMP, { multimeterMode: 'DCA' }, [0.6, 0, 0]);
const vol = inst(VOL, { multimeterMode: 'V' }, [0.6, 0, 0.2]);

const backboneAmpSeries = [
  w(psu, 'pos', rhe, 'a'),
  w(rhe, 'b', res, 'a'),
  w(res, 'b', amp, 'com'),
  w(amp, '10a', psu, 'neg'),
];
const backbonePlain = [
  w(psu, 'pos', rhe, 'a'),
  w(rhe, 'b', res, 'a'),
  w(res, 'b', psu, 'neg'),
];

// ---------- 1. Solver: backbone đủ dây + AMP nối tiếp ----------
console.log('--- 1. Backbone đủ dây + AMP nối tiếp ---');
const s1 = solveWiredCircuit([psu, rhe, res, amp], backboneAmpSeries);
check('closed', s1.isCircuitClosed, true);
check('backboneClosed', s1.backboneClosed, true);
checkClose('I = 6/(10+10+0.01) ≈ 0.29985 (gồm R_A)', s1.currentA, 6 / 20.01, 1e-4);
checkClose('U_RES ≈ 2.9985', s1.voltageAtResistorV, 6 / 20.01 * 10, 1e-4);
check('AMP topology series', s1.meters[amp.instanceId]?.topology, 'series');
checkClose('AMP đọc I ≈ 0.29985', s1.meters[amp.instanceId]?.measuredCurrentA ?? -1, 6 / 20.01, 1e-4);
check('reasonKey closed', s1.reasonKey, 'solver.wiring.closed');

// ---------- 2. Solver: thiếu 1 dây backbone ----------
console.log('--- 2. Thiếu 1 dây backbone ---');
const s2 = solveWiredCircuit([psu, rhe, res, amp], backboneAmpSeries.slice(0, 3));
check('không closed', s2.isCircuitClosed, false);
check('reasonKey openMissingWire', s2.reasonKey, 'solver.wiring.openMissingWire');
console.log('   segment:', s2.reasonParams.p0);
check('AMP incomplete', s2.meters[amp.instanceId]?.topology, 'incomplete');

// ---------- 3. Solver: AMP song song qua PSU+/PSU− (đoản mạch) ----------
console.log('--- 3. AMP song song qua PSU+/PSU− (đoản mạch) ---');
const s3 = solveWiredCircuit([psu, rhe, res, amp], [
  ...backbonePlain,
  w(psu, 'pos', amp, 'com'),
  w(amp, '10a', psu, 'neg'),
]);
check('isShortCircuit', s3.isShortCircuit, true);
check('không closed', s3.isCircuitClosed, false);
check('AMP topology parallel', s3.meters[amp.instanceId]?.topology, 'parallel');
check('reasonKey shortCircuit', s3.reasonKey, 'solver.wiring.shortCircuit');

// ---------- 4. Solver: AMP song song qua 2 đầu RES ----------
console.log('--- 4. AMP song song qua 2 đầu RES ---');
const s4 = solveWiredCircuit([psu, rhe, res, amp], [
  ...backbonePlain,
  w(res, 'a', amp, 'com'),
  w(amp, '10a', res, 'b'),
]);
check('AMP parallel', s4.meters[amp.instanceId]?.topology, 'parallel');
checkClose('AMP song song RES: dòng nhánh ≈ 0.5994 (U_RES sụt còn ~0.006 V vì R_A shunt)', s4.meters[amp.instanceId]?.measuredCurrentA ?? -1, 0.5994, 0.005);
checkClose('AMP song song RES: U ≈ 0.006 V', s4.meters[amp.instanceId]?.measuredVoltageV ?? -1, 0.006, 0.002);
check('mạch chính vẫn kín', s4.isCircuitClosed, true);

// ---------- 5. Solver: VOL song song qua RES-a/RES-b ----------
console.log('--- 5. VOL song song qua RES-a/RES-b ---');
const s5 = solveWiredCircuit([psu, rhe, res, vol], [
  ...backbonePlain,
  w(res, 'a', vol, 'com'),
  w(vol, 'v', res, 'b'),
]);
check('VOL parallel', s5.meters[vol.instanceId]?.topology, 'parallel');
check('VOL across RES', s5.meters[vol.instanceId]?.parallelAcrossInstanceId, res.instanceId);
checkClose('VOL đọc U_RES ≈ 3 (sai số tải 10 MΩ ~2e-6 V)', s5.meters[vol.instanceId]?.measuredVoltageV ?? -1, 3, 0.01);

// ---------- 6. Solver: VOL chèn giữa RHE-b/RES-a (nối tiếp) ----------
console.log('--- 6. VOL chèn giữa RHE-b/RES-a (nối tiếp) ---');
const s6 = solveWiredCircuit([psu, rhe, res, vol], [
  w(psu, 'pos', rhe, 'a'),
  w(rhe, 'b', vol, 'com'),
  w(vol, 'v', res, 'a'),
  w(res, 'b', psu, 'neg'),
]);
check('VOL series', s6.meters[vol.instanceId]?.topology, 'series');
checkClose('VOL đọc ≈ U nguồn = 6', s6.meters[vol.instanceId]?.measuredVoltageV ?? -1, 6, 0.01);
checkClose('dòng mạch ≈ 0', s6.currentA, 0, 1e-4);

// ---------- 7. Solver: VOL song song qua PSU ----------
console.log('--- 7. VOL song song qua PSU (đo đúng U nguồn, sai bước) ---');
const s7 = solveWiredCircuit([psu, rhe, res, vol], [
  ...backbonePlain,
  w(psu, 'pos', vol, 'com'),
  w(vol, 'v', psu, 'neg'),
]);
check('VOL parallel', s7.meters[vol.instanceId]?.topology, 'parallel');
check('VOL across PSU', s7.meters[vol.instanceId]?.parallelAcrossInstanceId, psu.instanceId);
checkClose('VOL đọc U nguồn = 6', s7.meters[vol.instanceId]?.measuredVoltageV ?? -1, 6, 0.01);

// ---------- 8. Solver: đồng hồ 0–1 dây → incomplete ----------
console.log('--- 8. Đồng hồ 0–1 dây → incomplete, không trigger ---');
const s8 = solveWiredCircuit([psu, rhe, res, amp], [
  ...backbonePlain,
  w(res, 'a', amp, 'com'),
]);
check('AMP incomplete', s8.meters[amp.instanceId]?.topology, 'incomplete');
check('mạch chính kín (không cần đồng hồ)', s8.isCircuitClosed, true);
const s8b = solveWiredCircuit([psu, rhe, res, amp], backbonePlain);
check('AMP 0 dây → incomplete', s8b.meters[amp.instanceId]?.topology, 'incomplete');

// ---------- 9. Solver: 2 đầu cùng node → invalid ----------
console.log('--- 9. 2 đầu cùng node → invalid ---');
const s9 = solveWiredCircuit([psu, rhe, res, vol], [
  ...backbonePlain,
  w(res, 'a', vol, 'com'),
  w(vol, 'v', res, 'a'),
]);
check('VOL invalid', s9.meters[vol.instanceId]?.topology, 'invalid');
check('VOL đọc 0', s9.meters[vol.instanceId]?.measuredVoltageV, 0);

// ---------- 10. Solver: dây > 0,70 m → coi như chưa cắm ----------
console.log('--- 10. Dây > 0,70 m → coi như chưa cắm ---');
const far = inst(RES, { resistanceOhms: 10 }, [1.5, 0, 0]);
const s10 = solveWiredCircuit([psu, rhe, far], [
  w(psu, 'pos', rhe, 'a'),
  w(rhe, 'b', far, 'a'),
  w(far, 'b', psu, 'neg'),
]);
check('không closed', s10.isCircuitClosed, false);
check('reasonKey cableTooLong', s10.reasonKey, 'solver.wiring.cableTooLong');

// ---------- 11. Solver: dây cắm sai jack (V khi thang A) ----------
console.log('--- 11. Dây cắm sai jack (V khi thang A) → incomplete + wrongJack ---');
const s11 = solveWiredCircuit([psu, rhe, res, amp], [
  ...backbonePlain,
  w(res, 'a', amp, 'com'),
  w(amp, 'v', res, 'b'),
]);
check('AMP incomplete (dây V bị bỏ qua)', s11.meters[amp.instanceId]?.topology, 'incomplete');
check('reasonKey wrongJack', s11.meters[amp.instanceId]?.reasonKey, 'solver.wiring.wrongJack');

// ---------- 12. Solver: PSU tắt ----------
console.log('--- 12. PSU tắt → số đo 0, backbone vẫn kín ---');
const psuOff = inst(PSU, { isPoweredOn: false, voltageSetting: 6 }, [0, 0, 0]);
const s12 = solveWiredCircuit([psuOff, rhe, res, amp], [
  w(psuOff, 'pos', rhe, 'a'),
  w(rhe, 'b', res, 'a'),
  w(res, 'b', amp, 'com'),
  w(amp, '10a', psuOff, 'neg'),
]);
check('backboneClosed', s12.backboneClosed, true);
check('không closed (PSU tắt)', s12.isCircuitClosed, false);
check('reasonKey psuOff', s12.reasonKey, 'solver.wiring.psuOff');
checkClose('AMP đọc 0', s12.meters[amp.instanceId]?.measuredCurrentA ?? -1, 0);

// ---------- 13. Solver cũ đã XOÁ (Vòng 14 §1f, hồi quy) ----------
// solveResistiveCircuit đã xoá — mạch WF-12 giờ chỉ tính qua
// solveWiredCircuit; 3 check cũ thay bằng check wired tương đương.
console.log('--- 13. Solver wired thay thế solver cũ (hồi quy) ---');
const newClosed = solveWiredCircuit([psu, res, rhe], [
  w(psu, 'pos', rhe, 'a'),
  w(rhe, 'b', res, 'a'),
  w(res, 'b', psu, 'neg'),
]);
check('solveWiredCircuit vẫn kín U=6 R=20', newClosed.isCircuitClosed, true);
checkClose('solveWiredCircuit I = 0.30 A', newClosed.currentA, 0.3);
checkClose('solveWiredCircuit U_RES = 3.0 V', newClosed.voltageAtResistorV, 3.0);

// ---------- 13b. Hồi quy: biến trở vặn về 0 Ω (không NaN) ----------
// Lỗi từng gặp: cạnh trở r = 0 cho dẫn nạp 1/0 = Infinity trong phân tích
// nút → điện áp NaN → I = NaN. Sửa: gộp 2 đầu linh kiện 0 Ω thành một net.
console.log('--- 13b. Biến trở 0 Ω → coi như dây dẫn, không NaN ---');
const rhe0 = inst(RHE, { rheostatOhms: 0, rheostatAdjusted: true }, [0.2, 0, 0]);
const s13b = solveWiredCircuit([psu, rhe0, res, amp], [
  w(psu, 'pos', rhe0, 'a'),
  w(rhe0, 'b', res, 'a'),
  w(res, 'b', amp, 'com'),
  w(amp, '10a', psu, 'neg'),
]);
check('RHE=0: mạch kín', s13b.isCircuitClosed, true);
check('RHE=0: I hữu hạn (không NaN)', Number.isFinite(s13b.currentA), true);
checkClose('RHE=0: I = 6/(0+10+0.01) ≈ 0.5994', s13b.currentA, 6 / 10.01, 1e-4);
checkClose('RHE=0: U_RES ≈ 5.994 V', s13b.voltageAtResistorV, 6 / 10.01 * 10, 1e-4);
checkClose('RHE=0: AMP đọc I ≈ 0.5994', s13b.meters[amp.instanceId]?.measuredCurrentA ?? -1, 6 / 10.01, 1e-4);
check('RHE=0: U_RES hữu hạn (không NaN)', Number.isFinite(s13b.voltageAtResistorV), true);

// ---------- 14. Detect: 2 đồng hồ cùng lúc, một đúng một sai ----------
console.log('--- 14. Detect: 2 đồng hồ cùng lúc, chỉ cái sai trigger ---');
// (a) AMP nối tiếp đúng + VOL nối tiếp sai (VOL chèn giữa RHE–RES).
const bothA = wiredUp([psu, rhe, res, amp, vol], [
  w(psu, 'pos', rhe, 'a'),
  w(rhe, 'b', vol, 'com'),
  w(vol, 'v', res, 'a'),
  w(res, 'b', amp, 'com'),
  w(amp, '10a', psu, 'neg'),
]);
check('VOL series → detectVoltmeterSeries true', detectVoltmeterSeries(bothA), true);
check('AMP series → detectAmmeterParallel false', detectAmmeterParallel(bothA), false);
// (b) AMP song song sai + VOL song song đúng (cả hai qua RES).
const bothB = wiredUp([psu, rhe, res, amp, vol], [
  ...backbonePlain,
  w(res, 'a', amp, 'com'),
  w(amp, '10a', res, 'b'),
  w(res, 'a', vol, 'com'),
  w(vol, 'v', res, 'b'),
]);
check('AMP parallel → detectAmmeterParallel true', detectAmmeterParallel(bothB), true);
check('VOL parallel → detectVoltmeterSeries false', detectVoltmeterSeries(bothB), false);
// (c) Cả hai đúng: AMP nối tiếp + VOL song song qua RES.
const bothC = wiredUp([psu, rhe, res, amp, vol], [
  ...backboneAmpSeries,
  w(res, 'a', vol, 'com'),
  w(vol, 'v', res, 'b'),
]);
check('cả hai đúng → AMP không trigger', detectAmmeterParallel(bothC), false);
check('cả hai đúng → VOL không trigger', detectVoltmeterSeries(bothC), false);
// (d) Đồng hồ 0–1 dây / invalid → không trigger.
const bothD = wiredUp([psu, rhe, res, amp, vol], [
  ...backbonePlain,
  w(res, 'a', amp, 'com'),
  w(res, 'a', vol, 'com'),
  w(vol, 'v', res, 'a'),
]);
check('AMP 1 dây → không trigger', detectAmmeterParallel(bothD), false);
check('VOL invalid → không trigger', detectVoltmeterSeries(bothD), false);
check('không có AMP/VOL → không trigger', detectAmmeterParallel([psu, rhe, res]), false);

// ---------- 15. Guard WF-12 với fixture có dây ----------
console.log('--- 15. Guard WF-12 (fixture có dây) ---');
const wf12pass = wiredUp([psu, rhe, res, amp, vol], [
  ...backboneAmpSeries,
  w(res, 'a', vol, 'com'),
  w(vol, 'v', res, 'b'),
]);
check('s1 pass (dây đủ + AMP nối tiếp)', guard('WF-12', 1, wf12pass).isPassed, true);
check('s2 pass (VOL song song qua RES, đọc U_RES)', guard('WF-12', 2, wf12pass).isPassed, true);
check('s3 pass (đã vặn RHE, I khớp)', guard('WF-12', 3, wf12pass).isPassed, true);

const wf12MissingWire = wiredUp([psu, rhe, res, amp], backboneAmpSeries.slice(0, 3));
check('thiếu 1 dây backbone → s1 fail', guard('WF-12', 1, wf12MissingWire).isPassed, false);
check('thiếu 1 dây backbone → lý do s1w', guard('WF-12', 1, wf12MissingWire).reasonKey, 'guard.wf12.s1w');

const wf12AmpParallel = wiredUp([psu, rhe, res, amp], [
  ...backbonePlain,
  w(res, 'a', amp, 'com'),
  w(amp, '10a', res, 'b'),
]);
check('AMP song song → s1 fail', guard('WF-12', 1, wf12AmpParallel).isPassed, false);
check('AMP song song → detect trigger', detectAmmeterParallel(wf12AmpParallel), true);
check('AMP song song → s3 fail (lý do mắc sai, không phải lệch %)', guard('WF-12', 3, wf12AmpParallel).isPassed, false);
check('AMP song song → s3 lý do s3g', guard('WF-12', 3, wf12AmpParallel).reasonKey, 'guard.wf12.s3g');

const wf12VolAcrossPsu = wiredUp([psu, rhe, res, vol], [
  ...backbonePlain,
  w(psu, 'pos', vol, 'com'),
  w(vol, 'v', psu, 'neg'),
]);
check('VOL song song qua PSU → s2 fail (sai chỗ đo)', guard('WF-12', 2, wf12VolAcrossPsu).isPassed, false);
check('VOL song song qua PSU → lý do s2h', guard('WF-12', 2, wf12VolAcrossPsu).reasonKey, 'guard.wf12.s2h');

const wf12VolSeries = wiredUp([psu, rhe, res, vol], [
  w(psu, 'pos', rhe, 'a'),
  w(rhe, 'b', vol, 'com'),
  w(vol, 'v', res, 'a'),
  w(res, 'b', psu, 'neg'),
]);
check('VOL nối tiếp → s2 fail', guard('WF-12', 2, wf12VolSeries).isPassed, false);
check('VOL nối tiếp → lý do s2g', guard('WF-12', 2, wf12VolSeries).reasonKey, 'guard.wf12.s2g');
check('VOL nối tiếp → detect trigger', detectVoltmeterSeries(wf12VolSeries), true);

const wf12VolNoWire = wiredUp([psu, rhe, res, vol], backbonePlain);
check('VOL chưa nối dây → s2 fail', guard('WF-12', 2, wf12VolNoWire).isPassed, false);

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 13 WIRING TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
