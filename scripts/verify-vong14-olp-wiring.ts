/**
 * Vòng 14 (1g) — Kiểm định migrate đèn quang học OLP sang model dây mới:
 * terminal đèn trong bảng + lampVoltageV/lampConnected từ solveWiredCircuit
 * (đèn là tải áp, KHÔNG đưa vào resistorEdges) + guard WF-06 s2 và
 * detectLampNoPower qua fixture đã reconcile + khóa tĩnh (không còn
 * solveElectricalCircuit trong src/).
 * Vòng 66 (C2, QĐ-29) ĐƯA LẠI 3 boolean dây CÓ CHỦ Ý làm cầu topology→solver
 * (inspector nạp từ circuitLampConnected, engine ánh xạ vào state,
 * CircuitSolver đọc để fail-closed) — khóa dưới đây khóa ĐƯỜNG DÂY SỐNG đó,
 * không còn khóa "không còn boolean" như V14 (boolean cũ V14 xóa đã khác
 * với boolean cầu nối V66 đưa lại).
 * Chạy: npx tsx scripts/verify-vong14-olp-wiring.ts
 *
 * Lưu ý: isLampLit tính theo đúng luật App reconcile — có PSU trên bàn thì
 * lampVoltageV >= 2.5 && công tắc đèn bật; không có PSU thì đèn sáng theo
 * công tắc riêng (bẫy Vòng 11 (b.2), detectLampNoPower dựa vào đó).
 */
import * as fs from 'node:fs';
import {
  CIRCUIT_TERMINALS_BY_ARCHETYPE,
  WIRED_ARCHETYPE_BY_ASSET_ID,
  LAMP_IGNITION_THRESHOLD_VOLTAGE_V,
  solveWiredCircuit,
  stampWiredCircuitReadings,
} from '../src/three-runtime/AssemblySystem';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { detectLampNoPower } from '../src/domain/CognitiveNeuralEngine';
import type { SceneInstance, CircuitWire } from '../src/domain/types';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`✅ ${name}`);
  } else {
    failed++;
    console.error(`❌ ${name}${extra ? ` — ${extra}` : ''}`);
  }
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
function wire(a: SceneInstance, at: string, b: SceneInstance, bt: string, color: 'red' | 'black' = 'red'): CircuitWire {
  return {
    id: `w-${a.instanceId}-${at}-${b.instanceId}-${bt}`,
    from: { instanceId: a.instanceId, terminalId: at },
    to: { instanceId: b.instanceId, terminalId: bt },
    color,
  };
}
function lampWires(psu: SceneInstance, lamp: SceneInstance): CircuitWire[] {
  return [
    wire(psu, 'pos', lamp, 'pos', 'red'),
    wire(psu, 'neg', lamp, 'neg', 'black'),
  ];
}
/** Mô phỏng App reconcile cho đèn: solve + stamp + ghi isLampLit theo luật App. */
function reconcileLamp(psu: SceneInstance, lamp: SceneInstance, wires: CircuitWire[], extra: SceneInstance[] = []): SceneInstance[] {
  const all = [psu, lamp, ...extra];
  const wired = solveWiredCircuit(all, wires);
  const stamped = stampWiredCircuitReadings(all, wired);
  const hasPsu = Boolean(psu);
  return stamped.map((i) => {
    if (i.assetId !== 'OL3D-EQP-OLP-0001') return i;
    const isLampLit = hasPsu
      ? wired.lampVoltageV >= LAMP_IGNITION_THRESHOLD_VOLTAGE_V && i.instanceState.isPoweredOn !== false
      : i.instanceState.isPoweredOn !== false;
    return { ...i, instanceState: { ...i.instanceState, isLampLit } };
  });
}
function guardWf06s2(instances: SceneInstance[]) {
  const stepDef = EXPERIMENT_WORKFLOWS['WF-06'].steps.find((s) => s.stepIndex === 2)!;
  return stepDef.validationGuard(instances);
}

console.log('-- (1g) bảng terminal OLP --');
const olpTerms = CIRCUIT_TERMINALS_BY_ARCHETYPE['optical-lamp'];
check('OLP có 2 terminal pos/neg', olpTerms?.length === 2, JSON.stringify(olpTerms));
const pos = olpTerms?.find((t) => t.terminalId === 'pos');
const neg = olpTerms?.find((t) => t.terminalId === 'neg');
check('OLP pos offset (-0.046, 0.087, 0.018) ±0.001',
  !!pos && Math.abs(pos.offset[0] + 0.046) < 0.001 && Math.abs(pos.offset[1] - 0.087) < 0.001 && Math.abs(pos.offset[2] - 0.018) < 0.001,
  JSON.stringify(pos?.offset));
check('OLP neg offset (-0.046, 0.087, -0.018) ±0.001',
  !!neg && Math.abs(neg.offset[0] + 0.046) < 0.001 && Math.abs(neg.offset[1] - 0.087) < 0.001 && Math.abs(neg.offset[2] + 0.018) < 0.001,
  JSON.stringify(neg?.offset));
check('OLP polarity pos/neg (cọc đèn phân cực theo dây đỏ/đen, như PSU)', pos?.polarity === 'pos' && neg?.polarity === 'neg');
check('OLP asset map -> optical-lamp', WIRED_ARCHETYPE_BY_ASSET_ID['OL3D-EQP-OLP-0001'] === 'optical-lamp');

console.log('-- (1g) lampVoltageV / lampConnected --');
const psu12 = inst('OL3D-EQP-PSU-0001', { isPoweredOn: true, voltageSetting: 12 });
const lampOn = inst('OL3D-EQP-OLP-0001', { isPoweredOn: true });
const w12 = solveWiredCircuit([psu12, lampOn], lampWires(psu12, lampOn));
check('nối đủ 2 dây + PSU 12V bật: lampVoltageV = 12', w12.lampVoltageV === 12, String(w12.lampVoltageV));
check('nối đủ 2 dây: lampConnected true', w12.lampConnected === true);
check('nối đủ 2 dây + công tắc bật: isLampLit (luật App) true',
  w12.lampVoltageV >= LAMP_IGNITION_THRESHOLD_VOLTAGE_V && lampOn.instanceState.isPoweredOn !== false);

const wPosOnly = solveWiredCircuit([psu12, lampOn], [wire(psu12, 'pos', lampOn, 'pos', 'red')]);
check('thiếu 1 dây (chỉ pos): lampConnected false', wPosOnly.lampConnected === false);
check('thiếu 1 dây: lampVoltageV = 0', wPosOnly.lampVoltageV === 0, String(wPosOnly.lampVoltageV));

const wNone = solveWiredCircuit([psu12, lampOn], []);
check('không dây: lampConnected false + lampVoltageV 0', wNone.lampConnected === false && wNone.lampVoltageV === 0);

const psuOff = inst('OL3D-EQP-PSU-0001', { isPoweredOn: false, voltageSetting: 12 });
const wOff = solveWiredCircuit([psuOff, lampOn], lampWires(psuOff, lampOn));
check('PSU tắt: lampVoltageV = 0', wOff.lampVoltageV === 0, String(wOff.lampVoltageV));
check('PSU tắt: isLampLit (luật App) false',
  !(wOff.lampVoltageV >= LAMP_IGNITION_THRESHOLD_VOLTAGE_V && lampOn.instanceState.isPoweredOn !== false));

// Đèn bắc qua điện trở RES trong mạch chia áp: PSU 6V, RHE 20Ω, RES 10Ω
// → U_RES = 6·10/30 = 2,0 V < 2,5 V → đèn không sáng (tải áp, không phải trở).
const psu6 = inst('OL3D-EQP-PSU-0001', { isPoweredOn: true, voltageSetting: 6 });
const rhe20 = inst('OL3D-EQP-RHE-0001', { rheostatOhms: 20 });
const res10 = inst('OL3D-EQP-RES-0001', { resistanceOhms: 10 });
const lampDiv = inst('OL3D-EQP-OLP-0001', { isPoweredOn: true });
const wDiv = solveWiredCircuit(
  [psu6, rhe20, res10, lampDiv],
  [
    wire(psu6, 'pos', rhe20, 'a'),
    wire(rhe20, 'b', res10, 'a'),
    wire(res10, 'b', psu6, 'neg'),
    wire(res10, 'a', lampDiv, 'pos'),
    wire(res10, 'b', lampDiv, 'neg'),
  ],
);
check('đèn qua RES (chia áp 6V/20+10Ω): lampVoltageV = 2.0',
  Math.abs(wDiv.lampVoltageV - 2) < 1e-9, String(wDiv.lampVoltageV));
check('đèn qua RES 2,0 V < 2,5 V: isLampLit false',
  !(wDiv.lampVoltageV >= LAMP_IGNITION_THRESHOLD_VOLTAGE_V));

// Dây quá dài (> 0,70 m) bị loại → coi như chưa cắm.
const psuFar = inst('OL3D-EQP-PSU-0001', { isPoweredOn: true, voltageSetting: 12 }, [0.85, 0, 0]);
const wFar = solveWiredCircuit([psuFar, lampOn], lampWires(psuFar, lampOn));
check('dây đèn > 0,70 m: lampConnected false', wFar.lampConnected === false);
check('dây đèn > 0,70 m: lampVoltageV = 0', wFar.lampVoltageV === 0, String(wFar.lampVoltageV));

console.log('-- (1g) stamp + guard WF-06 s2 + detectLampNoPower qua fixture đã reconcile --');
const stamped = stampWiredCircuitReadings([psu12, lampOn], w12);
const psuStamped = stamped.find((i) => i.assetId === 'OL3D-EQP-PSU-0001')!;
check('stamp: PSU wiredCircuit.lampVoltageV = 12', psuStamped.instanceState.wiredCircuit?.lampVoltageV === 12,
  String(psuStamped.instanceState.wiredCircuit?.lampVoltageV));
check('stamp: PSU wiredCircuit.lampConnected true', psuStamped.instanceState.wiredCircuit?.lampConnected === true);

const lit = reconcileLamp(psu12, lampOn, lampWires(psu12, lampOn));
check('WF-06 s2 PASS khi đèn sáng (đủ dây + PSU bật + công tắc bật)',
  guardWf06s2(lit).isPassed === true, JSON.stringify(guardWf06s2(lit)));
const unlit = reconcileLamp(psu12, lampOn, []);
check('WF-06 s2 FAIL khi chưa nối dây (isLampLit false)',
  guardWf06s2(unlit).isPassed === false && guardWf06s2(unlit).reasonKey === 'guard.wf06.s2b',
  JSON.stringify(guardWf06s2(unlit)));

// detectLampNoPower qua fixture đã reconcile: đèn 1,5 V chưa sáng nhưng đã
// nối dây + PSU bật + công tắc bật → trigger; đèn 12 V đã sáng → không trigger.
const psu15 = inst('OL3D-EQP-PSU-0001', { isPoweredOn: true, voltageSetting: 1.5 });
const lamp15 = inst('OL3D-EQP-OLP-0001', { isPoweredOn: true });
const dim = reconcileLamp(psu15, lamp15, lampWires(psu15, lamp15));
check('detectLampNoPower true: đèn 1,5 V nối dây + PSU bật + công tắc bật + chưa sáng',
  detectLampNoPower(dim) === true);
check('detectLampNoPower false: đèn 12 V đã sáng',
  detectLampNoPower(lit) === false);
const lampNoPsu = reconcileLamp(psu12, lampOn, lampWires(psu12, lampOn)).filter(
  (i) => i.assetId === 'OL3D-EQP-OLP-0001',
);
check('detectLampNoPower false: PSU vắng (đèn sáng theo công tắc riêng)',
  detectLampNoPower(lampNoPsu) === false);

console.log('-- (1g) khóa tĩnh: solver cũ + boolean đèn cũ --');
function stripComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1');
}
const srcFiles: string[] = [];
(function walk(dir: string) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) srcFiles.push(p);
  }
})('src');
const noSolverCalls = srcFiles.every((f) => {
  const code = stripComments(fs.readFileSync(f, 'utf8'));
  return !code.includes('solveElectricalCircuit');
});
check('không còn lời gọi solveElectricalCircuit trong src/ (trừ comment)',
  noSolverCalls, srcFiles.filter((f) => stripComments(fs.readFileSync(f, 'utf8')).includes('solveElectricalCircuit')).join(', '));
const dciCode = stripComments(fs.readFileSync('src/components/panels/DeviceControlInspector.tsx', 'utf8'));
const engineCode = stripComments(fs.readFileSync('src/device-control/DeviceControlEngine.ts', 'utf8'));
const solverTypesCode = stripComments(fs.readFileSync('src/scientific-solvers/types.ts', 'utf8'));
check('V66 (C2, QĐ-29): inspector nạp đủ 3 boolean dây từ circuitLampConnected vào topology',
  dciCode.includes('isCablesConnected: currentState.circuitLampConnected === true') &&
    dciCode.includes('wirePosConnected: currentState.circuitLampConnected === true') &&
    dciCode.includes('wireNegConnected: currentState.circuitLampConnected === true'));
check('V66 (C2, QĐ-29): engine ánh xạ đủ 3 boolean từ topology vào solver state (buildSolverState)',
  engineCode.includes('topology.isCablesConnected') &&
    engineCode.includes('topology.wirePosConnected') &&
    engineCode.includes('topology.wireNegConnected'));
check('V66 (C2, QĐ-29): types.ts khai đủ 3 boolean trong hợp đồng topology (thiếu = mạch hở, fail-closed)',
  solverTypesCode.includes('isCablesConnected?: boolean') &&
    solverTypesCode.includes('wirePosConnected?: boolean') &&
    solverTypesCode.includes('wireNegConnected?: boolean'));
check('CircuitSolver.ts vẫn giữ boolean riêng (không đụng tới)',
  fs.readFileSync('src/scientific-solvers/CircuitSolver.ts', 'utf8').includes('isCablesConnected'));

console.log(`\nVòng 14 OLP: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
