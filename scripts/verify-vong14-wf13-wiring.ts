/**
 * Vòng 14 (1a–1f) — Kiểm định mạch 2 bóng qua solveWiredCircuit:
 * bảng terminal SOC/OLP + branches/wiredTopology + guard WF-13 mới
 * + khóa tĩnh (không còn solver cũ trong src/).
 * Vòng 66 (C2, QĐ-29) dùng lại tên 'circuitTopology' CÓ CHỦ Ý: BIẾN CỤC BỘ
 * trong DeviceControlInspector giữ object topology nạp trạng thái dây thật
 * (circuit* từ reconcile) rồi truyền vào deviceControlEngine.evaluateOutputs
 * — không phải toggle cũ của V14. Khóa dưới đây khóa đúng 1 điểm dùng đó.
 * Chạy: npx tsx scripts/verify-vong14-wf13-wiring.ts
 *
 * Lưu ý: isCircuitClosed/currentA là dòng backbone WF-12 (PSU+→RHE→RES→PSU−)
 * nên mạch chỉ có 2 bóng thì backbone hở — dòng đọc từ branches, guard
 * WF-13 không đọc 2 trường này (xem thiết kế Vòng 14 §1b).
 */
import * as fs from 'node:fs';
import {
  CIRCUIT_TERMINALS_BY_ARCHETYPE,
  WIRED_ARCHETYPE_BY_ASSET_ID,
  getTerminalWorldPosition,
  solveWiredCircuit,
  stampWiredCircuitReadings,
} from '../src/three-runtime/AssemblySystem';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { SceneInstance, CircuitWire } from '../src/domain/types';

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
function wire(a: SceneInstance, at: string, b: SceneInstance, bt: string): CircuitWire {
  return {
    id: `w-${a.instanceId}-${at}-${b.instanceId}-${bt}`,
    from: { instanceId: a.instanceId, terminalId: at },
    to: { instanceId: b.instanceId, terminalId: bt },
    color: 'red',
  };
}
function guard(wf: string, step: number, instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!;
  return stepDef.validationGuard(instances);
}
/** Mô phỏng App reconcile: solve + stamp + ghi multimeterValue từ wired solver. */
function wiredUp(instances: SceneInstance[], wires: CircuitWire[]): SceneInstance[] {
  const wired = solveWiredCircuit(instances, wires);
  return stampWiredCircuitReadings(instances, wired).map((i) => {
    const meter = wired.meters[i.instanceId];
    if (!meter) return i;
    const mode = i.instanceState.multimeterMode;
    const val =
      mode === 'A' || mode === 'DCA' ? meter.measuredCurrentA : meter.measuredVoltageV;
    if (typeof val !== 'number') return i;
    return { ...i, instanceState: { ...i.instanceState, multimeterValue: val } };
  });
}
function withValue(instances: SceneInstance[], assetId: string, value: number): SceneInstance[] {
  return instances.map((i) =>
    i.assetId === assetId
      ? { ...i, instanceState: { ...i.instanceState, multimeterValue: value } }
      : i,
  );
}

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

const PSU = 'OL3D-EQP-PSU-0001';
const RES = 'OL3D-EQP-RES-0001';
const RHE = 'OL3D-EQP-RHE-0001';
const AMP = 'OL3D-EQP-AMP-0001';
const VOL = 'OL3D-EQP-VOL-0001';
const SOC = 'OL3D-EQP-SOC-0001';

// ---------- (1a) Bảng terminal SOC/OLP ----------
console.log('--- (1a) Bảng terminal SOC/OLP ---');
const socTerms = CIRCUIT_TERMINALS_BY_ARCHETYPE['incandescent-lamp-socket'];
check('SOC có 2 terminal', socTerms?.length, 2);
checkClose('SOC terminal a x = -0.024', socTerms?.[0].offset[0] ?? 999, -0.024);
checkClose('SOC terminal a y = 0.01', socTerms?.[0].offset[1] ?? 999, 0.01);
checkClose('SOC terminal b x = +0.024', socTerms?.[1].offset[0] ?? 999, 0.024);
check('SOC terminal a polarity null', socTerms?.[0].polarity, null);
check('SOC terminal b polarity null', socTerms?.[1].polarity, null);
const olpTerms = CIRCUIT_TERMINALS_BY_ARCHETYPE['optical-lamp'];
check('OLP có 2 terminal', olpTerms?.length, 2);
checkClose('OLP terminal pos x = -0.046', olpTerms?.[0].offset[0] ?? 999, -0.046);
checkClose('OLP terminal pos y = 0.087', olpTerms?.[0].offset[1] ?? 999, 0.087);
checkClose('OLP terminal pos z = +0.018', olpTerms?.[0].offset[2] ?? 999, 0.018);
checkClose('OLP terminal neg z = -0.018', olpTerms?.[1].offset[2] ?? 999, -0.018);
check('SOC asset map -> incandescent-lamp-socket', WIRED_ARCHETYPE_BY_ASSET_ID['OL3D-EQP-SOC-0001'], 'incandescent-lamp-socket');
check('OLP asset map -> optical-lamp', WIRED_ARCHETYPE_BY_ASSET_ID['OL3D-EQP-OLP-0001'], 'optical-lamp');
const socPos = getTerminalWorldPosition(
  inst(SOC, {}, [0.5, 0, 0.2]), 'a', 'incandescent-lamp-socket',
);
checkClose('vị trí thế giới cọc a SOC = (0.476, 0.01, 0.2)', socPos?.[0] ?? 999, 0.476);
checkClose('vị trí thế giới cọc a SOC y = 0.01', socPos?.[1] ?? 999, 0.01);

// ---------- (1b) Solver: branches + wiredTopology ----------
console.log('--- (1b) Solver branches + wiredTopology ---');
const psu6 = inst(PSU, { isPoweredOn: true, voltageSetting: 6 });
const socA = inst(SOC, { bulbResistanceOhms: 12 }, [0, 0, 0]);
const socB = inst(SOC, { bulbResistanceOhms: 12 }, [0.2, 0, 0]);
const seriesWires = [
  wire(psu6, 'pos', socA, 'a'),
  wire(socA, 'b', socB, 'a'),
  wire(socB, 'b', psu6, 'neg'),
];
const parallelWires = [
  wire(psu6, 'pos', socA, 'a'),
  wire(socA, 'b', psu6, 'neg'),
  wire(psu6, 'pos', socB, 'a'),
  wire(socB, 'b', psu6, 'neg'),
];
const sSeries = solveWiredCircuit([psu6, socA, socB], seriesWires);
check('nối tiếp: wiredTopology series', sSeries.wiredTopology, 'series');
checkClose('nối tiếp: U1 = 3 V', sSeries.branches[socA.instanceId].voltageV, 3);
checkClose('nối tiếp: U2 = 3 V', sSeries.branches[socB.instanceId].voltageV, 3);
checkClose('nối tiếp: I nhánh = 0.25 A', sSeries.branches[socA.instanceId].currentA, 0.25);
check('nối tiếp: cả 2 bóng series + sáng', sSeries.branches[socA.instanceId].topology === 'series' && sSeries.branches[socB.instanceId].topology === 'series' && sSeries.branches[socA.instanceId].isLit && sSeries.branches[socB.instanceId].isLit, true);
const sPar = solveWiredCircuit([psu6, socA, socB], parallelWires);
check('song song: wiredTopology parallel', sPar.wiredTopology, 'parallel');
checkClose('song song: U1 = 6 V', sPar.branches[socA.instanceId].voltageV, 6);
checkClose('song song: U2 = 6 V', sPar.branches[socB.instanceId].voltageV, 6);
checkClose('song song: I1 = 0.5 A', sPar.branches[socA.instanceId].currentA, 0.5);
check('song song: cả 2 bóng parallel + sáng', sPar.branches[socA.instanceId].topology === 'parallel' && sPar.branches[socB.instanceId].topology === 'parallel' && sPar.branches[socA.instanceId].isLit, true);
// Hỗn hợp: RES bắc qua SOC1 trong mạch nối tiếp -> SOC1 parallel, SOC2 series.
const res10 = inst(RES, { resistanceOhms: 10 }, [0.4, 0, 0]);
const sMixed = solveWiredCircuit([psu6, socA, socB, res10], [
  ...seriesWires,
  wire(socA, 'a', res10, 'a'),
  wire(res10, 'b', socA, 'b'),
]);
check('hỗn hợp: wiredTopology mixed', sMixed.wiredTopology, 'mixed');
check('hỗn hợp: SOC1 parallel (bị RES shunt)', sMixed.branches[socA.instanceId].topology, 'parallel');
checkClose('hỗn hợp: U1 = 1.875 V', sMixed.branches[socA.instanceId].voltageV, 1.875);
check('hỗn hợp: SOC1 không sáng (U < 2.5 V)', sMixed.branches[socA.instanceId].isLit, false);
check('hỗn hợp: SOC2 series + sáng', sMixed.branches[socB.instanceId].topology === 'series' && sMixed.branches[socB.instanceId].isLit, true);
// Hở mạch: 1 bóng chưa nối dây.
const sOpen = solveWiredCircuit([psu6, socA, socB], [
  wire(psu6, 'pos', socA, 'a'),
  wire(socA, 'b', psu6, 'neg'),
]);
check('hở mạch: wiredTopology open', sOpen.wiredTopology, 'open');
check('hở mạch: SOC2 incomplete, 0 V', sOpen.branches[socB.instanceId].topology === 'incomplete' && sOpen.branches[socB.instanceId].voltageV === 0, true);
// Bóng bắc thẳng qua nguồn -> parallel (ngoại lệ PSU).
const sOnePar = solveWiredCircuit([psu6, socA], [
  wire(psu6, 'pos', socA, 'a'),
  wire(socA, 'b', psu6, 'neg'),
]);
check('1 bóng qua nguồn: topology parallel', sOnePar.branches[socA.instanceId].topology, 'parallel');
checkClose('1 bóng qua nguồn: U = 6 V', sOnePar.branches[socA.instanceId].voltageV, 6);
// AMP nối tiếp trong 1 nhánh song song -> đọc 0.5 A, mạch vẫn parallel.
const amp = inst(AMP, { multimeterMode: 'DCA' }, [0.6, 0, 0]);
const sAmpBranch = solveWiredCircuit([psu6, socA, socB, amp], [
  wire(psu6, 'pos', socA, 'a'),
  wire(socA, 'b', amp, 'com'),
  wire(amp, '10a', psu6, 'neg'),
  wire(psu6, 'pos', socB, 'a'),
  wire(socB, 'b', psu6, 'neg'),
]);
check('AMP trong nhánh: wiredTopology parallel', sAmpBranch.wiredTopology, 'parallel');
check('AMP trong nhánh: topology series', sAmpBranch.meters[amp.instanceId]?.topology, 'series');
checkClose('AMP trong nhánh: đọc 0.5 A', sAmpBranch.meters[amp.instanceId]?.measuredCurrentA ?? -1, 0.5, 0.01);
// VOL qua SOC1 trong mạch nối tiếp -> đọc 3 V, mạch vẫn series (không phá guard s1).
const vol = inst(VOL, { multimeterMode: 'V' }, [0.1, 0, 0.2]);
const sVol = solveWiredCircuit([psu6, socA, socB, vol], [
  ...seriesWires,
  wire(socA, 'a', vol, 'com'),
  wire(vol, 'v', socA, 'b'),
]);
check('VOL qua SOC1: wiredTopology series (không phá mạch)', sVol.wiredTopology, 'series');
check('VOL qua SOC1: topology parallel', sVol.meters[vol.instanceId]?.topology, 'parallel');
check('VOL qua SOC1: across = SOC1', sVol.meters[vol.instanceId]?.parallelAcrossInstanceId, socA.instanceId);
checkClose('VOL qua SOC1: đọc 3.0 V', sVol.meters[vol.instanceId]?.measuredVoltageV ?? -1, 3.0, 0.001);
// Đoản mạch: dây PSU+ -> PSU- trực tiếp.
const sShort = solveWiredCircuit([psu6, socA, socB], [
  ...seriesWires,
  wire(psu6, 'pos', psu6, 'neg'),
]);
check('đoản mạch: isShortCircuit', sShort.isShortCircuit, true);
check('đoản mạch: nhánh về 0 V', sShort.branches[socA.instanceId].voltageV, 0);
// Hồi quy Vòng 13 §6.1: RHE = 0 Ω + bóng vẫn đúng, không NaN.
const rhe0 = inst(RHE, { rheostatOhms: 0, rheostatAdjusted: true }, [0.2, 0, 0]);
const sRhe0 = solveWiredCircuit([psu6, rhe0, socA, socB], [
  wire(psu6, 'pos', rhe0, 'a'),
  wire(rhe0, 'b', socA, 'a'),
  wire(socA, 'b', socB, 'a'),
  wire(socB, 'b', psu6, 'neg'),
]);
check('RHE=0 + bóng: wiredTopology series', sRhe0.wiredTopology, 'series');
check('RHE=0 + bóng: không NaN', Number.isFinite(sRhe0.branches[socA.instanceId].voltageV), true);
checkClose('RHE=0 + bóng: U1 = 3 V', sRhe0.branches[socA.instanceId].voltageV, 3);
// Bóng 0 Ω: gộp net, không NaN (cơ chế Vòng 13).
const soc0 = inst(SOC, { bulbResistanceOhms: 0 }, [0.4, 0, 0]);
const sBulb0 = solveWiredCircuit([psu6, soc0, socB], [
  wire(psu6, 'pos', soc0, 'a'),
  wire(soc0, 'b', socB, 'a'),
  wire(socB, 'b', psu6, 'neg'),
]);
check('bóng 0 Ω: không NaN', Number.isFinite(sBulb0.branches[socB.instanceId].voltageV), true);
check('bóng 0 Ω: topology invalid (2 đầu chung net)', sBulb0.branches[soc0.instanceId].topology, 'invalid');

// ---------- (1b) stampWiredCircuitReadings mở rộng ----------
console.log('--- (1b) stamp mở rộng ---');
const stamped = stampWiredCircuitReadings([psu6, socA, socB], sSeries);
const psuStamped = stamped.find((i) => i.instanceId === psu6.instanceId)!;
const socStamped = stamped.find((i) => i.instanceId === socA.instanceId)!;
check('stamp PSU: wiredTopology series', psuStamped.instanceState.wiredCircuit?.wiredTopology, 'series');
checkClose('stamp PSU: supplyVoltageV = 6', psuStamped.instanceState.wiredCircuit?.supplyVoltageV ?? -1, 6);
checkClose('stamp PSU: resistanceTotalOhms = 0 (không RHE/RES)', psuStamped.instanceState.wiredCircuit?.resistanceTotalOhms ?? -1, 0);
checkClose('stamp SOC: branchVoltageV = 3', socStamped.instanceState.branchVoltageV ?? -1, 3);
checkClose('stamp SOC: branchCurrentA = 0.25', socStamped.instanceState.branchCurrentA ?? -1, 0.25);
check('stamp SOC: isLampLit true', socStamped.instanceState.isLampLit, true);
check('stamp SOC: branchTopology series', socStamped.instanceState.branchTopology, 'series');

// ---------- (1d) Guard WF-13 qua topology dây ----------
console.log('--- (1d) Guard WF-13 ---');
const gSeries = wiredUp([psu6, socA, socB], seriesWires);
const gParallel = wiredUp([psu6, socA, socB], parallelWires);
check('WF-13 s1 nối tiếp 6V -> pass', guard('WF-13', 1, gSeries).isPassed, true);
check('WF-13 s1 song song -> fail', guard('WF-13', 1, gParallel).isPassed, false);
check('WF-13 s1 song song -> key s1w', guard('WF-13', 1, gParallel).reasonKey, 'guard.wf13.s1w');
check('WF-13 s1 thiếu 1 dây -> fail', guard('WF-13', 1, wiredUp([psu6, socA, socB], seriesWires.slice(0, 2))).isPassed, false);
check('WF-13 s1 hỗn hợp -> fail', guard('WF-13', 1, wiredUp([psu6, socA, socB, res10], [
  ...seriesWires,
  wire(socA, 'a', res10, 'a'),
  wire(res10, 'b', socA, 'b'),
])).isPassed, false);
const psuOff = inst(PSU, { isPoweredOn: false, voltageSetting: 6 });
check('WF-13 s1 PSU tắt -> fail', guard('WF-13', 1, wiredUp([psuOff, socA, socB], [
  wire(psuOff, 'pos', socA, 'a'),
  wire(socA, 'b', socB, 'a'),
  wire(socB, 'b', psuOff, 'neg'),
])).isPassed, false);
const psu3 = inst(PSU, { isPoweredOn: true, voltageSetting: 3 });
check('WF-13 s1 nguồn 3V (U nhánh 1.5V < 2.5V) -> fail', guard('WF-13', 1, wiredUp([psu3, socA, socB], [
  wire(psu3, 'pos', socA, 'a'),
  wire(socA, 'b', socB, 'a'),
  wire(socB, 'b', psu3, 'neg'),
])).isPassed, false);
const gS2 = wiredUp([psu6, socA, socB, vol], [
  ...seriesWires,
  wire(socA, 'a', vol, 'com'),
  wire(vol, 'v', socA, 'b'),
]);
check('WF-13 s2 VOL qua SOC1 đọc 3V -> pass', guard('WF-13', 2, gS2).isPassed, true);
check('WF-13 s2 VOL chưa nối dây -> fail', guard('WF-13', 2, wiredUp([psu6, socA, socB, vol], seriesWires)).isPassed, false);
check('WF-13 s2 VOL qua PSU -> fail', guard('WF-13', 2, wiredUp([psu6, socA, socB, vol], [
  ...seriesWires,
  wire(psu6, 'pos', vol, 'com'),
  wire(vol, 'v', psu6, 'neg'),
])).isPassed, false);
check('WF-13 s2 VOL qua PSU -> key s2h', guard('WF-13', 2, wiredUp([psu6, socA, socB, vol], [
  ...seriesWires,
  wire(psu6, 'pos', vol, 'com'),
  wire(vol, 'v', psu6, 'neg'),
])).reasonKey, 'guard.wf13.s2h');
check('WF-13 s2 VOL nối tiếp (chèn giữa 2 bóng) -> fail', guard('WF-13', 2, wiredUp([psu6, socA, socB, vol], [
  wire(psu6, 'pos', socA, 'a'),
  wire(socA, 'b', vol, 'com'),
  wire(vol, 'v', socB, 'a'),
  wire(socB, 'b', psu6, 'neg'),
])).isPassed, false);
check('WF-13 s2 VOL đọc sai 5V -> fail', guard('WF-13', 2, withValue(gS2, VOL, 5)).isPassed, false);
check('WF-13 s3 nối tiếp -> fail', guard('WF-13', 3, gSeries).isPassed, false);
check('WF-13 s3 song song 6V -> pass', guard('WF-13', 3, gParallel).isPassed, true);
const gS3amp = wiredUp([psu6, socA, socB, amp], [
  wire(psu6, 'pos', socA, 'a'),
  wire(socA, 'b', amp, 'com'),
  wire(amp, '10a', psu6, 'neg'),
  wire(psu6, 'pos', socB, 'a'),
  wire(socB, 'b', psu6, 'neg'),
]);
check('WF-13 s3 AMP nối tiếp 1 nhánh đọc 0.5A -> pass (s3e)', guard('WF-13', 3, gS3amp).isPassed, true);
check('WF-13 s3 AMP đọc sai 0.9A -> fail (s3e)', guard('WF-13', 3, withValue(gS3amp, AMP, 0.9)).isPassed, false);
check('WF-13 s3 AMP sai -> key s3e', guard('WF-13', 3, withValue(gS3amp, AMP, 0.9)).reasonKey, 'guard.wf13.s3e');

// ---------- (1f) Khóa tĩnh: không còn toggle / solver cũ trong src/ ----------
console.log('--- (1f) Khóa tĩnh src/ ---');
function srcFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...srcFiles(p));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
const allSrc = srcFiles('src');
const topoFiles = allSrc.filter((f) => fs.readFileSync(f, 'utf8').includes('circuitTopology'));
check("V66: chuỗi 'circuitTopology' chỉ còn ở đúng 1 file (DeviceControlInspector.tsx — biến cục bộ, không phải toggle)",
  topoFiles.length === 1 && topoFiles[0] === 'src/components/panels/DeviceControlInspector.tsx', true, topoFiles.join(', '));
const dciSrc = fs.readFileSync('src/components/panels/DeviceControlInspector.tsx', 'utf8');
check("V66: inspector xây 'circuitTopology' từ circuitIsClosed/circuitLampConnected (trạng thái dây thật)",
  dciSrc.includes('const circuitTopology = hasCircuitState') &&
    dciSrc.includes('isCablesConnected: currentState.circuitLampConnected === true'), true);
check("V66: 'circuitTopology' được truyền vào deviceControlEngine.evaluateOutputs",
  dciSrc.includes('deviceControlEngine.evaluateOutputs(') && dciSrc.includes('topology,'), true);
const stripComments = (t: string): string =>
  t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const hasOldSolverCall = allSrc.some((f) => {
  const t = stripComments(fs.readFileSync(f, 'utf8'));
  return /solveResistiveCircuit\s*\(|solveMultiBranchCircuit\s*\(/.test(t);
});
check('không còn lời gọi solveResistiveCircuit/solveMultiBranchCircuit trong src/ (trừ comment)', hasOldSolverCall, false);

// ---------- (1f) DMM mode handler (mirror logic App.tsx) ----------
// Handler đọc wired.meters: không dây -> giữ giá trị cũ; có dây qua RES -> U_RES.
console.log('--- (1f) DMM mode handler (mirror) ---');
const volNoWire = solveWiredCircuit([psu6, res10, rhe0, vol], []);
check('đổi thang V khi VOL chưa nối dây -> meter incomplete, không có measuredVoltageV (giữ giá trị cũ)', volNoWire.meters[vol.instanceId]?.measuredVoltageV, undefined);
const rhe10 = inst(RHE, { rheostatOhms: 10, rheostatAdjusted: false }, [0.2, 0, 0]);
const volAcrossRes = solveWiredCircuit([psu6, res10, rhe10, vol], [
  wire(psu6, 'pos', rhe10, 'a'),
  wire(rhe10, 'b', res10, 'a'),
  wire(res10, 'b', psu6, 'neg'),
  wire(res10, 'a', vol, 'com'),
  wire(vol, 'v', res10, 'b'),
]);
checkClose('đổi thang V khi VOL qua RES -> U_RES = 3.0 V', volAcrossRes.meters[vol.instanceId]?.measuredVoltageV ?? -1, 3.0, 0.001);

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 14 WF-13 WIRING TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
