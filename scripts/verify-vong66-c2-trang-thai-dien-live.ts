/**
 * Vòng 66 (C2 — Trạng thái điện live) — verify script.
 * Gói: ket-qua/V66-C2-GOI-CODE.md (QĐ-29 Phiên 21 > QĐ-44 Phiên 22 >
 * QĐ-52 Phiên 23). Luật A solveWiredCircuit là sự thật live duy nhất;
 * CircuitSolver là mô hình inspector được nạp trạng thái dây thật,
 * fail-closed. Hạng mục 9 (nạp chunk nhiệt khi đun lần đầu) lùi V67
 * theo QĐ-52 + M0-6 (C1 chưa vào cây: thermalTickStep = 0).
 *
 * §1 Hai solver khớp nhau (cùng setup WF-05/OLP, sáng/tắt + I lệch
 *    ≤ 0,01 A; 1 dây hở -> cả hai I = 0; đoản mạch -> cả hai tối;
 *    biến trở cao -> cả hai tối; state trống -> fail-closed;
 *    lampConnected => circuitCableDistanceM ≤ 0,70 + ε).
 * §2 Inspector khớp viewport (4 ô PSU bật/tắt × dây nối/không;
 *    TC-OLP-01a mạch kín -> lm > 0; TC-OLP-01b mạch hở -> 0 lm;
 *    không PSU -> sáng theo công tắc, ghi rõ).
 * §3 Suy luận + tín hiệu (mạch hở -> không suy luận Ohm; mạch kín ->
 *    có, hiện cả U và I thật; không PSU -> không suy luận; laser 1 tia
 *    tắt -> LIGHT_RAY value = 2, inspector rayCount = 2; 3 tia tắt ->
 *    0; OLP isPoweredOn=true nhưng isLampLit=false -> không LIGHT_RAY;
 *    thấu kính/F khi isLampLit=false -> không hiện tia; engine truyền
 *    archetype không đổi điều phối registry).
 * §4 Khóa: ngưỡng 2,5 V / OCP 25 A / tầm với 0,70 m không đổi;
 *    grep isLampLit?? trong src/ = 0; willLight trong LabViewport3D
 *    = 0; ">= 2.5" trong LabViewport3D = 0; detectLampNoPower còn
 *    đúng; hằng số tick nhiệt 250 W / 1,65 không đổi; chunk chính
 *    < 1.048.576 B (đọc dist — chạy build trước); i18n vi/en khớp khóa.
 * §5 Nhiệt QĐ-44: d = 5 cm và d = 0,9 cm: solve() trạng thái dừng =
 *    tick trạng thái dừng (trước C2: 78,5 °C vs ~62,9 °C).
 * §6 N-1: tổng cạnh = 62 (60 gốc V66 + 2 thêm ở vòng sau); cạnh miền điện có đường tín hiệu live (§3).
 * §7 Chi phí solver M0-2 (in số, không ngưỡng pass/fail đặt trước).
 *
 * Lưu ý dựng setup (a)/(c): nút bật PSU tự cắm 2 dây đèn — trạng thái
 * "PSU bật, chưa nối dây" dựng bằng cách không tạo dây trong fixture
 * (tương đương tháo dây sau khi bật / set state trực tiếp).
 * Reconcile trong App.tsx là React — script gương lại đúng công thức
 * ghi circuit* của App (khối cạnh wiredState) rồi gọi engine thật;
 * khóa nguồn ở §4 chốt App còn ghi các trường đó.
 *
 * Chạy: npx tsx scripts/verify-vong66-c2-trang-thai-dien-live.ts
 */
import * as fs from 'node:fs';
import {
  solveWiredCircuit,
  getTerminalWorldPosition,
  MAX_ELECTRICAL_CABLE_LENGTH_M as MAX_CABLE_A,
  LAMP_IGNITION_THRESHOLD_VOLTAGE_V as THRESH_A,
  type WiredCircuitState,
} from '../src/three-runtime/AssemblySystem';
import {
  CircuitSolver,
  MAX_ELECTRICAL_CABLE_LENGTH_M as MAX_CABLE_B,
  LAMP_IGNITION_THRESHOLD_VOLTAGE_V as THRESH_B,
} from '../src/scientific-solvers/CircuitSolver';
import { deviceControlEngine } from '../src/device-control/DeviceControlEngine';
import { neuralConnectionEngine } from '../src/domain/neuralConnectionEngine';
import { detectLampNoPower } from '../src/domain/CognitiveNeuralEngine';
import {
  FluidThermalSolver,
  flameUsefulPowerW,
  FLAME_POWER_MAX_W,
  FLAME_HEAT_LOSS_HA_WK,
} from '../src/scientific-solvers/FluidThermalSolver';
import { NEURAL_SYNAPSE_EDGES } from '../src/domain/neuralNetworkTopology';
import type { SceneInstance, CircuitWire } from '../src/domain/types';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
const near = (a: number, b: number, eps: number) => Math.abs(a - b) <= eps;

// ---------------------------------------------------------------- fixture
let seq = 0;
function inst(
  assetId: string,
  x: number,
  z: number,
  state: Record<string, unknown> = {},
): SceneInstance {
  seq++;
  return {
    instanceId: `v66-${assetId}-${seq}`,
    assetId,
    transform: { positionM: [x, 0, z], rotationRad: [0, 0, 0] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: state,
  } as unknown as SceneInstance;
}
function wire(a: SceneInstance, ta: string, b: SceneInstance, tb: string): CircuitWire {
  seq++;
  return {
    id: `w-${seq}`,
    from: { instanceId: a.instanceId, terminalId: ta },
    to: { instanceId: b.instanceId, terminalId: tb },
    color: 'red',
  };
}
const psuOn = (x = 0, z = 0, v = 12) =>
  inst('OL3D-EQP-PSU-0001', x, z, { isPoweredOn: true, voltageStepV: v, supplyVoltageV: v });
const psuOff = (x = 0, z = 0, v = 12) =>
  inst('OL3D-EQP-PSU-0001', x, z, { isPoweredOn: false, voltageStepV: v, supplyVoltageV: v });
const olp = (x: number, z = 0, sw = true) =>
  inst('OL3D-EQP-OLP-0001', x, z, { isPoweredOn: sw });

/** Gương đúng công thức reconcile App.tsx (khối circuit* cạnh wiredState). */
function reconcileLampState(
  wired: WiredCircuitState,
  hasPsu: boolean,
  lampSwitchOn: boolean,
  psuSettingV: number,
  cableDistanceM: number,
  psuIsOn: boolean,
): Record<string, unknown> {
  const isLampLit = hasPsu
    ? wired.lampVoltageV >= THRESH_A && lampSwitchOn
    : lampSwitchOn;
  const circuitRelativeIllumination = isLampLit
    ? hasPsu
      ? Math.min(1.0, Math.max(0.08, wired.lampVoltageV / 12.0))
      : 1
    : 0;
  const circuitCurrentA = wired.isCircuitClosed
    ? wired.currentA
    : wired.lampLoopClosed
      ? Math.max(0, ...Object.values(wired.branches).map((b) => b.currentA))
      : 0;
  return {
    isPoweredOn: lampSwitchOn,
    isLampLit,
    supplyVoltageV: wired.lampVoltageV > 0 ? wired.lampVoltageV : psuSettingV,
    circuitCurrentA,
    circuitVoltageV: wired.lampVoltageV,
    circuitRelativeIllumination,
    circuitIsClosed: wired.isCircuitClosed,
    circuitLampConnected: wired.lampConnected,
    circuitLampLoopClosed: wired.lampLoopClosed,
    circuitCableDistanceM: cableDistanceM,
    circuitPsuOn: psuIsOn,
    circuitResistanceOhms: wired.resistanceTotalOhms,
  };
}
/** Gương topology inspector (DeviceControlInspector). */
function inspectorTopology(state: Record<string, any>) {
  return {
    isCircuitClosed: state.circuitIsClosed === true,
    isCablesConnected: state.circuitLampConnected === true,
    wirePosConnected: state.circuitLampConnected === true,
    wireNegConnected: state.circuitLampConnected === true,
    cableDistanceM:
      typeof state.circuitCableDistanceM === 'number' && state.circuitCableDistanceM >= 0
        ? state.circuitCableDistanceM
        : undefined,
    circuitPsuOn: state.circuitPsuOn === true,
    lampSwitchOn: state.isPoweredOn !== false,
  };
}
function lampOutputs(state: Record<string, unknown>) {
  return deviceControlEngine.evaluateOutputs(
    'OL3D-EQP-OLP-0001',
    state as Record<string, any>,
    undefined,
    inspectorTopology(state as Record<string, any>),
  );
}
/** Khoảng cách dây đèn như App: dây dài nhất chạm cọc đèn (cọc-đến-cọc). */
function lampCableDistanceM(
  lamp: SceneInstance,
  instances: SceneInstance[],
  wires: CircuitWire[],
): number {
  let maxM = -1;
  for (const w of wires) {
    const touches =
      (w.from.instanceId === lamp.instanceId &&
        (w.from.terminalId === 'pos' || w.from.terminalId === 'neg')) ||
      (w.to.instanceId === lamp.instanceId &&
        (w.to.terminalId === 'pos' || w.to.terminalId === 'neg'));
    if (!touches) continue;
    const fi = instances.find((i) => i.instanceId === w.from.instanceId)!;
    const ti = instances.find((i) => i.instanceId === w.to.instanceId)!;
    const pa = getTerminalWorldPosition(fi, w.from.terminalId);
    const pb = getTerminalWorldPosition(ti, w.to.terminalId);
    if (!pa || !pb) continue;
    maxM = Math.max(maxM, Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]));
  }
  return maxM;
}

// ---------------------------------------------------------------- §1 hai solver khớp
console.log('--- §1 Hai solver khớp nhau ---');
{
  // OLP nối trực tiếp, PSU 12 V
  const p = psuOn();
  const l = olp(0.2);
  const wires = [wire(p, 'pos', l, 'pos'), wire(p, 'neg', l, 'neg')];
  const wired = solveWiredCircuit([p, l], wires);
  const dist = lampCableDistanceM(l, [p, l], wires);
  const state = reconcileLampState(wired, true, true, 12, dist, true);
  const out = lampOutputs(state);
  check('OLP trực tiếp 12 V: luật A lampConnected + lampVoltageV = 12', wired.lampConnected && near(wired.lampVoltageV, 12, 0.01), `lampV=${wired.lampVoltageV}`);
  check('OLP trực tiếp 12 V: CircuitSolver sáng, U khớp luật A', out.isLampLit === true && near(out.voltageAtLampV, wired.lampVoltageV, 0.01), `solverU=${out.voltageAtLampV}`);
  check('OLP trực tiếp 12 V: I lệch ≤ 0,01 A (I luật A = U/12)', near(out.currentAmperes, wired.lampVoltageV / 12, 0.01), `I=${out.currentAmperes}`);
  check('(b) mạch kín: DMM thang V đọc đúng 12.00 V', out.dmmReading === '12.00 V', out.dmmReading);
  check('lampConnected => circuitCableDistanceM ≤ 0,70 + ε', dist <= 0.70 + 1e-6, `d=${dist.toFixed(3)}`);
}
{
  // PSU nấc 3 V
  const p = psuOn(0, 0, 3);
  const l = olp(0.2);
  const wires = [wire(p, 'pos', l, 'pos'), wire(p, 'neg', l, 'neg')];
  const wired = solveWiredCircuit([p, l], wires);
  const state = reconcileLampState(wired, true, true, 3, lampCableDistanceM(l, [p, l], wires), true);
  const out = lampOutputs(state);
  check('OLP nấc 3 V: cả hai sáng, I = 0,25 A khớp', wired.lampVoltageV >= THRESH_A && out.isLampLit === true && near(out.currentAmperes, 0.25, 0.01), `lampV=${wired.lampVoltageV} I=${out.currentAmperes}`);
}
{
  // (c) một dây hở
  const p = psuOn();
  const l = olp(0.2);
  const wires = [wire(p, 'pos', l, 'pos')];
  const wired = solveWiredCircuit([p, l], wires);
  const state = reconcileLampState(wired, true, true, 12, lampCableDistanceM(l, [p, l], wires), true);
  const out = lampOutputs(state);
  check('(c) một dây hở: luật A tối (lampVoltageV = 0)', wired.lampVoltageV === 0 && state.isLampLit === false);
  check('(c) một dây hở: CircuitSolver tối, I = 0', out.isLampLit === false && out.currentAmperes === 0, `I=${out.currentAmperes}`);
}
{
  // (a) PSU bật, không dây (dựng bằng fixture không dây — xem lưu ý đầu file)
  const p = psuOn();
  const l = olp(0.2);
  const wired = solveWiredCircuit([p, l], []);
  const state = reconcileLampState(wired, true, true, 12, -1, true);
  const out = lampOutputs(state);
  check('(a) mạch hở: luật A tối, I mạch chính = 0', state.isLampLit === false && wired.currentA === 0);
  check('(a) mạch hở: CircuitSolver tối, I = 0, DMM không bịa số', out.isLampLit === false && out.currentAmperes === 0 && out.dmmReading === '0.00 V', `dmm=${out.dmmReading}`);
}
{
  // (d) đoản mạch: ampe kế (DMM thang A) bắc trực tiếp qua PSU+/PSU−
  const p = psuOn();
  const l = olp(0.35);
  const dmm = inst('OL3D-EQP-AMP-0001', 0.18, 0.1, { multimeterMode: 'DCA' });
  const wires = [
    wire(p, 'pos', l, 'pos'),
    wire(p, 'neg', l, 'neg'),
    wire(p, 'pos', dmm, '10a'),
    wire(p, 'neg', dmm, 'com'),
  ];
  const wired = solveWiredCircuit([p, l, dmm], wires);
  const state = reconcileLampState(wired, true, true, 12, lampCableDistanceM(l, [p, l, dmm], wires), true);
  check('(d) đoản mạch: luật A isShortCircuit, I mạch chính = 0, đèn tối', wired.isShortCircuit === true && wired.currentA === 0 && state.isLampLit === false, `short=${wired.isShortCircuit} I=${wired.currentA}`);
  check('(d) đoản mạch: reason không khẳng định mạch kín', !/mạch kín/i.test(wired.reasonVi) || /đoản|ngắn/i.test(wired.reasonVi), wired.reasonVi);
  // Solver phụ mô hình OCP: quá dòng -> ngắt, đèn tối (khác mô hình sụt áp
  // của luật A ở số I hiển thị, khớp ở sáng/tắt).
  const shortSolver = CircuitSolver.solve({
    instanceId: 'v66-short',
    state: { isPoweredOn: true, isCablesConnected: true, supplyVoltageV: 12, lampResistanceOhms: 0.1 },
    topology: { cableDistanceM: 0.2 },
  });
  check('(d) đoản mạch: CircuitSolver OCP ngắt, đèn tối', shortSolver.derived.isLampLit === false && shortSolver.warnings.includes('OVERCURRENT_PROTECTION_TRIPPED'), shortSolver.warnings.join(','));
}
{
  // (e) biến trở cao: đèn bắc qua RES trong mạch chia áp RHE 100 Ω + RES 10 Ω
  const p = psuOn();
  const rhe = inst('OL3D-EQP-RHE-0001', 0.15, 0, { rheostatOhms: 100 });
  const res = inst('OL3D-EQP-RES-0001', 0.3, 0, { resistanceOhms: 10 });
  const l = olp(0.3, 0.12);
  const wires = [
    wire(p, 'pos', rhe, 'a'),
    wire(rhe, 'b', res, 'a'),
    wire(res, 'b', p, 'neg'),
    wire(l, 'pos', res, 'a'),
    wire(l, 'neg', res, 'b'),
  ];
  const wired = solveWiredCircuit([p, rhe, res, l], wires);
  const state = reconcileLampState(wired, true, true, 12, lampCableDistanceM(l, [p, rhe, res, l], wires), true);
  const out = lampOutputs(state);
  check('(e) biến trở cao: lampVoltageV < 2,5 V -> luật A tối', wired.lampVoltageV < THRESH_A && state.isLampLit === false, `lampV=${wired.lampVoltageV.toFixed(2)}`);
  check('(e) biến trở cao: CircuitSolver tối, I khớp U/12', out.isLampLit === false && near(out.currentAmperes, wired.lampVoltageV / 12, 0.01), `I=${out.currentAmperes}`);
}
{
  // WF-05 K-loop: PSU+ -> K -> AMP -> SOC -> RHE -> PSU−
  const build = (kClosed: boolean) => {
    const p = psuOn();
    const sw = inst('OL3D-EQP-SWT-0001', 0.12, 0, { isClosed: kClosed });
    const amp = inst('OL3D-EQP-AMP-0001', 0.24, 0, { multimeterMode: 'DCA' });
    const soc = inst('OL3D-EQP-SOC-0001', 0.36, 0, { bulbResistanceOhms: 12 });
    const rhe = inst('OL3D-EQP-RHE-0001', 0.48, 0, { rheostatOhms: 10 });
    const wires = [
      wire(p, 'pos', sw, 'a'),
      wire(sw, 'b', amp, '10a'),
      wire(amp, 'com', soc, 'a'),
      wire(soc, 'b', rhe, 'a'),
      wire(rhe, 'b', p, 'neg'),
    ];
    return { instances: [p, sw, amp, soc, rhe], wires, soc };
  };
  const closed = build(true);
  const wiredC = solveWiredCircuit(closed.instances, closed.wires);
  const branchC = wiredC.branches[closed.soc.instanceId];
  const solverC = CircuitSolver.solve({
    instanceId: 'v66-wf05',
    state: {
      isPoweredOn: true,
      isCablesConnected: true,
      supplyVoltageV: 12,
      lampResistanceOhms: 12,
      internalResistanceOhms: 10.01, // RHE 10 Ω + R trong ampe kế 0,01 Ω
    },
    topology: { cableDistanceM: 0.2 },
  });
  check('WF-05 K đóng: lampLoopClosed, nhánh bóng sáng', wiredC.lampLoopClosed === true && branchC?.isLit === true, `loop=${wiredC.lampLoopClosed}`);
  check('WF-05 K đóng: I hai solver lệch ≤ 0,01 A', near(solverC.derived.currentAmperes, branchC?.currentA ?? -1, 0.01), `A=${branchC?.currentA} B=${solverC.derived.currentAmperes}`);
  const open = build(false);
  const wiredO = solveWiredCircuit(open.instances, open.wires);
  const branchO = wiredO.branches[open.soc.instanceId];
  check('WF-05 K mở: vòng hở, I nhánh = 0', wiredO.lampLoopClosed === false && (branchO?.currentA ?? 0) === 0);
}
{
  // (j) fail-closed state trống
  const empty = CircuitSolver.solve({ instanceId: 'v66-empty', state: {} });
  check('(j) state trống: I = 0, đèn tối', empty.derived.currentAmperes === 0 && empty.derived.isLampLit === false);
  check('(j) state trống: DMM không bịa 12.00 V', empty.derived.dmmReading === '0.00 V', empty.derived.dmmReading);
  check('(j) state trống: reason mạch hở', /mạch hở/i.test(empty.derived.reasonVi), empty.derived.reasonVi);
  const emptyLamp = deviceControlEngine.evaluateOutputs('OL3D-EQP-OLP-0001', { isPoweredOn: true });
  check('(j) inspector state chỉ có công tắc: 0 lm, tối', emptyLamp.luminousFluxLm === 0 && emptyLamp.isLampLit === false, `lm=${emptyLamp.luminousFluxLm}`);
}
{
  // Dây quá tầm với: đèn cách PSU 1,0 m
  const p = psuOn();
  const l = olp(1.0);
  const wires = [wire(p, 'pos', l, 'pos'), wire(p, 'neg', l, 'neg')];
  const wired = solveWiredCircuit([p, l], wires);
  const dist = lampCableDistanceM(l, [p, l], wires);
  const state = reconcileLampState(wired, true, true, 12, dist, true);
  const out = lampOutputs(state);
  check('dây > 0,70 m: luật A loại dây (lampConnected = false), đèn tối', wired.lampConnected === false && state.isLampLit === false, `d=${dist.toFixed(2)}`);
  check('dây > 0,70 m: CircuitSolver tối (isWithinMaxReach = false)', out.isLampLit === false && out.isWithinMaxReach === false);
}

// ---------------------------------------------------------------- §2 inspector khớp viewport
console.log('\n--- §2 Inspector khớp viewport (4 ô + TC-OLP-01a/b) ---');
{
  const cells: Array<{ name: string; psu: SceneInstance; wired: boolean; expectLit: boolean }> = [
    { name: 'PSU bật + nối dây', psu: psuOn(), wired: true, expectLit: true },
    { name: 'PSU bật + không dây', psu: psuOn(), wired: false, expectLit: false },
    { name: 'PSU tắt + nối dây', psu: psuOff(), wired: true, expectLit: false },
    { name: 'PSU tắt + không dây', psu: psuOff(), wired: false, expectLit: false },
  ];
  for (const cell of cells) {
    const l = olp(0.2);
    const wires = cell.wired ? [wire(cell.psu, 'pos', l, 'pos'), wire(cell.psu, 'neg', l, 'neg')] : [];
    const wired = solveWiredCircuit([cell.psu, l], wires);
    const psuIsOn = (cell.psu.instanceState as any).isPoweredOn === true;
    const state = reconcileLampState(wired, true, true, 12, cell.wired ? lampCableDistanceM(l, [cell.psu, l], wires) : -1, psuIsOn);
    const out = lampOutputs(state);
    const inspectorLit = String(out.lampStateVi).startsWith('🟡') && out.luminousFluxLm > 0;
    check(`(h) ô "${cell.name}": viewport=${cell.expectLit ? 'sáng' : 'tối'}, inspector khớp`, state.isLampLit === cell.expectLit && inspectorLit === cell.expectLit, `state=${state.isLampLit} lm=${out.luminousFluxLm}`);
  }
  // TC-OLP-01a: mạch kín 12 V -> 350 lm; 3 V -> 88 lm (350 × 0,25)
  const p12 = psuOn();
  const l12 = olp(0.2);
  const w12 = [wire(p12, 'pos', l12, 'pos'), wire(p12, 'neg', l12, 'neg')];
  const out12 = lampOutputs(reconcileLampState(solveWiredCircuit([p12, l12], w12), true, true, 12, lampCableDistanceM(l12, [p12, l12], w12), true));
  check('TC-OLP-01a: mạch kín 12 V -> 350 lm', out12.luminousFluxLm === 350, `lm=${out12.luminousFluxLm}`);
  const p3 = psuOn(0, 0, 3);
  const l3 = olp(0.2);
  const w3 = [wire(p3, 'pos', l3, 'pos'), wire(p3, 'neg', l3, 'neg')];
  const out3 = lampOutputs(reconcileLampState(solveWiredCircuit([p3, l3], w3), true, true, 3, lampCableDistanceM(l3, [p3, l3], w3), true));
  check('TC-OLP-01a: mạch kín 3 V -> 88 lm (theo độ sáng tương đối)', out3.luminousFluxLm === 88, `lm=${out3.luminousFluxLm}`);
  // TC-OLP-01b: công tắc ON + mạch hở -> 0 lm
  const pB = psuOn();
  const lB = olp(0.2);
  const outB = lampOutputs(reconcileLampState(solveWiredCircuit([pB, lB], []), true, true, 12, -1, true));
  check('TC-OLP-01b: công tắc ON + mạch hở -> 0 lm + ⚪', outB.luminousFluxLm === 0 && String(outB.lampStateVi).startsWith('⚪'), String(outB.lampStateVi));
  // (f) không PSU: sáng theo công tắc, ghi rõ, circuitIsClosed = false
  const lF = olp(0.2);
  const wiredF = solveWiredCircuit([lF], []);
  const stateF = reconcileLampState(wiredF, false, true, 12, -1, false);
  const outF = lampOutputs(stateF);
  check('(f) không PSU: đèn sáng theo công tắc, circuitIsClosed = false', stateF.isLampLit === true && stateF.circuitIsClosed === false);
  check('(f) không PSU: inspector ghi rõ sáng theo công tắc', /theo công tắc/i.test(String(outF.lampStateVi)), String(outF.lampStateVi));
  // Công tắc đèn tắt + mạch kín -> tối cả hai phía
  const pS = psuOn();
  const lS = olp(0.2, 0, false);
  const wS = [wire(pS, 'pos', lS, 'pos'), wire(pS, 'neg', lS, 'neg')];
  const stateS = reconcileLampState(solveWiredCircuit([pS, lS], wS), true, false, 12, lampCableDistanceM(lS, [pS, lS], wS), true);
  const outS = lampOutputs(stateS);
  check('công tắc đèn tắt + mạch kín: tối cả viewport lẫn inspector', stateS.isLampLit === false && outS.luminousFluxLm === 0);
}

// ---------------------------------------------------------------- §3 suy luận + tín hiệu
console.log('\n--- §3 Suy luận Ohm + tín hiệu LIGHT_RAY + inspector laser ---');
const fakeAssets = new Map<string, any>(
  ['OL3D-EQP-PSU-0001', 'OL3D-EQP-OLP-0001', 'OL3D-EQP-LSR-0001'].map((id) => [
    id,
    { assetId: id, name: { vi: id }, geometry: { proceduralArchetype: '' } },
  ]),
);
function syncAndInfer(instances: SceneInstance[]) {
  const { signals, inferences } = neuralConnectionEngine.syncSceneSignals(
    instances,
    fakeAssets as any,
  );
  return { signals, inferences, ohm: inferences.find((i) => i.id === 'causal-ohm-circuit') };
}
{
  const pClosed = inst('OL3D-EQP-PSU-0001', 0, 0, {
    isPoweredOn: true, supplyVoltageV: 12,
    circuitIsClosed: true, circuitLampLoopClosed: false, circuitCurrentA: 1.0, circuitResistanceOhms: 12,
  });
  const r1 = syncAndInfer([pClosed]);
  check('(b) mạch kín: có suy luận Ohm, hiện cả U và I thật', Boolean(r1.ohm) && /U = 12\.0 V/.test(r1.ohm!.computedValueText) && /I = 1\.00 A/.test(r1.ohm!.computedValueText), r1.ohm?.computedValueText);
  check('(b) mạch kín: R hiện từ luật A (12,0 Ω)', /R = 12\.0 Ω/.test(r1.ohm?.computedValueText ?? ''), r1.ohm?.computedValueText);
  const pOpen = inst('OL3D-EQP-PSU-0001', 0, 0, {
    isPoweredOn: true, supplyVoltageV: 12,
    circuitIsClosed: false, circuitLampLoopClosed: false, circuitCurrentA: 0, circuitResistanceOhms: 12,
  });
  const r2 = syncAndInfer([pOpen]);
  check('(a) mạch hở: KHÔNG suy luận Ohm (dù PSU bật)', r2.ohm === undefined);
  check('(a) mạch hở: VOLTAGE_VOLT vẫn phát kèm circuitClosed = false', r2.signals.some((s) => s.signalType === 'VOLTAGE_VOLT' && s.circuitClosed === false));
  const r3 = syncAndInfer([olp(0.2)]);
  check('(f) không PSU: không suy luận Ohm', r3.ohm === undefined);
  const pLoop = inst('OL3D-EQP-PSU-0001', 0, 0, {
    isPoweredOn: true, supplyVoltageV: 12,
    circuitIsClosed: false, circuitLampLoopClosed: true, circuitCurrentA: 0.55, circuitResistanceOhms: 0,
  });
  const r4 = syncAndInfer([pLoop]);
  check('vòng đèn WF-05 kín: có suy luận Ohm (U + I, không bịa R)', Boolean(r4.ohm) && /I = 0\.55 A/.test(r4.ohm!.computedValueText) && !/R =/.test(r4.ohm!.computedValueText), r4.ohm?.computedValueText);
  const pShort = inst('OL3D-EQP-PSU-0001', 0, 0, {
    isPoweredOn: true, supplyVoltageV: 12,
    circuitIsClosed: false, circuitLampLoopClosed: false, circuitCurrentA: 0, circuitResistanceOhms: 0,
  });
  check('(d) đoản mạch (circuitIsClosed = false): không suy luận Ohm', syncAndInfer([pShort]).ohm === undefined);
}
{
  const laser2 = inst('OL3D-EQP-LSR-0001', 0, 0, { laserBeamsOn: [true, true, false] });
  const s2 = syncAndInfer([laser2]).signals.find((s) => s.signalType === 'LIGHT_RAY');
  check('(g) laser 1/3 tia tắt: LIGHT_RAY value = 2', s2?.value === 2, `value=${s2?.value}`);
  const laser0 = inst('OL3D-EQP-LSR-0001', 0, 0, { laserBeamsOn: [false, false, false], isPoweredOn: true });
  check('(g) laser 3 tia tắt: không LIGHT_RAY (dù isPoweredOn)', syncAndInfer([laser0]).signals.every((s) => s.signalType !== 'LIGHT_RAY'));
  const laserDef = inst('OL3D-EQP-LSR-0001', 0, 0, {});
  check('laser thiếu laserBeamsOn: mặc định 3 tia như visual', syncAndInfer([laserDef]).signals.find((s) => s.signalType === 'LIGHT_RAY')?.value === 3);
  const olpDark = inst('OL3D-EQP-OLP-0001', 0, 0, { isPoweredOn: true, isLampLit: false });
  check('OLP công tắc ON nhưng isLampLit = false: không LIGHT_RAY', syncAndInfer([olpDark]).signals.every((s) => s.signalType !== 'LIGHT_RAY'));
  const olpLit = inst('OL3D-EQP-OLP-0001', 0, 0, { isPoweredOn: true, isLampLit: true });
  check('OLP isLampLit = true: LIGHT_RAY value = 1', syncAndInfer([olpLit]).signals.find((s) => s.signalType === 'LIGHT_RAY')?.value === 1);
}
{
  const laserOut2 = deviceControlEngine.evaluateOutputs('OL3D-EQP-LSR-0001', { laserBeamsOn: [true, true, false] });
  check('(g) inspector laser 1 tia tắt: rayCount = 2, tia hiện', laserOut2.rayCount === 2 && laserOut2.isRayPathVisible === true, `ray=${laserOut2.rayCount}`);
  const laserOut0 = deviceControlEngine.evaluateOutputs('OL3D-EQP-LSR-0001', { laserBeamsOn: [false, false, false] });
  check('(g) inspector laser 3 tia tắt: rayCount = 0, không hiện tia, reason nguồn tắt', laserOut0.rayCount === 0 && laserOut0.isRayPathVisible === false && /Nguồn sáng đang tắt/.test(String(laserOut0.reasonVi)), String(laserOut0.reasonVi));
  const lensDark = deviceControlEngine.evaluateOutputs('optical-lens', { isLampLit: false, isPoweredOn: true });
  check('thấu kính isLampLit = false: không hiện tia (bỏ fallback isPoweredOn)', lensDark.isRayPathVisible === false && lensDark.rayCount === 0);
  const fDark = deviceControlEngine.evaluateOutputs('frosted-f-object', { isLampLit: false, isPoweredOn: true });
  check('vật F isLampLit = false: không hiện tia', fDark.isRayPathVisible === false);
  const lensLit = deviceControlEngine.evaluateOutputs('optical-lens', { isLampLit: true, beamMode: 'triple' });
  check('thấu kính isLampLit = true + triple: rayCount = 3 (không đổi)', lensLit.rayCount === 3);
  check('điều phối registry: đèn -> CircuitSolver, laser -> OpticsSolver', laserOut2._provenance?.solverId === 'OPTICS-SOLVER-V1' && deviceControlEngine.evaluateOutputs('OL3D-EQP-OLP-0001', { isPoweredOn: true })._provenance?.solverId === 'CIRCUIT-SOLVER-V1');
}

// ---------------------------------------------------------------- §4 khóa
console.log('\n--- §4 Khóa hằng số + quét nguồn + chunk + i18n ---');
{
  check('ngưỡng vonfram 2,5 V không đổi (cả hai module)', THRESH_A === 2.5 && THRESH_B === 2.5);
  check('tầm với cáp 0,70 m không đổi (cả hai module)', MAX_CABLE_A === 0.70 && MAX_CABLE_B === 0.70);
  const ocpTrip = CircuitSolver.solve({
    instanceId: 'v66-ocp',
    state: { isPoweredOn: true, isCablesConnected: true, supplyVoltageV: 12, lampResistanceOhms: 0.4 },
    topology: { cableDistanceM: 0.2 },
  });
  check('OCP 25 A: I thô 30 A -> ngắt bảo vệ', ocpTrip.warnings.includes('OVERCURRENT_PROTECTION_TRIPPED') && ocpTrip.derived.currentAmperes === 25.0, `I=${ocpTrip.derived.currentAmperes}`);
  const ocpOk = CircuitSolver.solve({
    instanceId: 'v66-ocp2',
    state: { isPoweredOn: true, isCablesConnected: true, supplyVoltageV: 12, lampResistanceOhms: 0.5 },
    topology: { cableDistanceM: 0.2 },
  });
  check('OCP 25 A: I thô 24 A -> không ngắt', !ocpOk.warnings.includes('OVERCURRENT_PROTECTION_TRIPPED') && near(ocpOk.derived.currentAmperes, 24, 0.01), `I=${ocpOk.derived.currentAmperes}`);
}
function walkSrc(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...walkSrc(p));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
{
  const srcFiles = walkSrc('src');
  const lampQ = srcFiles.filter((f) => fs.readFileSync(f, 'utf-8').includes('isLampLit??'));
  check('grep isLampLit?? trong src/ = 0 (3 điểm đã dọn)', lampQ.length === 0, lampQ.join(','));
  const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
  check('grep willLight trong LabViewport3D = 0', !vp.includes('willLight'));
  check('grep ">= 2.5" trong LabViewport3D = 0', !/>= 2\.5/.test(vp));
  check('notify *Lit không còn dùng trong LabViewport3D', !/closedDoneLit|closedReadyLit|circuitDoneLit/.test(vp));
  const app = fs.readFileSync('src/App.tsx', 'utf-8');
  check('App ghi circuitIsClosed từ wiredState', app.includes('circuitIsClosed: wiredState.isCircuitClosed'));
  check('App giữ nhánh không-PSU sáng theo công tắc', /: isLampSwitchOn;/.test(app));
  const thermal = fs.readFileSync('src/scientific-solvers/FluidThermalSolver.ts', 'utf-8');
  check('hằng số tick nhiệt 250 W / 1,65 giữ nguyên (nguồn dùng chung)', FLAME_POWER_MAX_W === 250.0 && FLAME_HEAT_LOSS_HA_WK === 1.65 && !thermal.includes('197.95') && !thermal.includes('1.85'));
}
{
  const mkLamp = (lit: boolean | undefined, sw = true) =>
    inst('OL3D-EQP-OLP-0001', 0.2, 0, { isPoweredOn: sw, ...(lit === undefined ? {} : { isLampLit: lit }) });
  const mkPsu = () => inst('OL3D-EQP-PSU-0001', 0, 0, { isPoweredOn: true });
  check('detectLampNoPower: có PSU + công tắc bật + đèn tối -> true', detectLampNoPower([mkPsu(), mkLamp(false)]) === true);
  check('detectLampNoPower: đèn sáng -> false', detectLampNoPower([mkPsu(), mkLamp(true)]) === false);
  check('detectLampNoPower: không PSU -> false (theo thiết kế V11 b.2)', detectLampNoPower([mkLamp(true)]) === false);
  check('detectLampNoPower: công tắc đèn tắt -> false', detectLampNoPower([mkPsu(), mkLamp(false, false)]) === false);
}
{
  const distDir = 'dist/assets';
  if (!fs.existsSync(distDir)) {
    check('chunk chính < 1.048.576 B (cần chạy build trước)', false, 'dist/assets chưa có');
  } else {
    const jsFiles = fs.readdirSync(distDir).filter((f) => f.endsWith('.js'));
    const main = jsFiles.find((f) => f.startsWith('index-'));
    const mainSize = main ? fs.statSync(`${distDir}/${main}`).size : 0;
    const totalJs = jsFiles.reduce((s, f) => s + fs.statSync(`${distDir}/${f}`).size, 0);
    console.log(`  ℹ️ chunk chính = ${mainSize.toLocaleString('vi-VN')} B; tổng JS = ${totalJs.toLocaleString('vi-VN')} B`);
    check('chunk chính < 1.048.576 B (trần cứng)', mainSize > 0 && mainSize < 1048576, `${mainSize} B`);
  }
}
{
  const { STRINGS_VI } = await import('../src/i18n/vi');
  const { STRINGS_EN } = await import('../src/i18n/en');
  const flat = (o: any, pre = ''): string[] =>
    Object.entries(o ?? {}).flatMap(([k, v]) =>
      v && typeof v === 'object' ? flat(v, `${pre}${k}.`) : [`${pre}${k}`],
    );
  const viKeys = new Set(flat(STRINGS_VI));
  const enKeys = new Set(flat(STRINGS_EN));
  const missingEn = [...viKeys].filter((k) => !enKeys.has(k));
  const missingVi = [...enKeys].filter((k) => !viKeys.has(k));
  check('i18n vi/en khớp khóa (0 fail)', missingEn.length === 0 && missingVi.length === 0, `thiếu EN: ${missingEn.slice(0, 5).join(',')} | thiếu VI: ${missingVi.slice(0, 5).join(',')}`);
  check('i18n có closedDone/closedReady/circuitDoneDot (notify mới)', ['vp.w.closedDone', 'vp.w.closedReady', 'vp.w.circuitDoneDot'].every((k) => viKeys.has(k) && enKeys.has(k)));
}

// ---------------------------------------------------------------- §5 nhiệt QĐ-44
console.log('\n--- §5 Nhiệt QĐ-44: solve() = tick tại trạng thái dừng ---');
function tickSteady(d: number): { tempC: number; boilAtS: number | null } {
  let tempC = 25.0;
  let boilAtS: number | null = null;
  const dt = 0.5;
  for (let step = 0; step < 20000; step++) {
    const r = FluidThermalSolver.solveContinuous(
      {
        instanceId: 'v66-thermal',
        state: { isFlameLit: true, temperatureC: tempC, liquidLevelMl: 100 },
        topology: { distanceToHeatSourceM: d },
      },
      dt,
    );
    const next = r.derived.temperatureC;
    if (boilAtS === null && next >= 100) boilAtS = (step + 1) * dt;
    if (Math.abs(next - tempC) < 1e-6) {
      tempC = next;
      break;
    }
    tempC = next;
  }
  return { tempC, boilAtS };
}
/**
 * Trạng thái dừng thật của mô hình tick: nghiệm của P_net(T) = 0, tìm
 * bằng chia đôi theo dấu heatExchangeRateW của solveContinuous. Không
 * tích phân feed-back derived.temperatureC vì derived làm tròn 2 chữ
 * số thập phân mỗi tick — feed-back số đã làm tròn làm tích phân dừng
 * sớm ~3 °C dưới trạng thái dừng thật (đo được: 59,86 °C tại d = 5 cm;
 * ghi trong doc vòng cho C1: tick phải giữ state chưa làm tròn).
 */
function tickSteadyByNetPower(d: number): number {
  const netAt = (t: number) =>
    FluidThermalSolver.solveContinuous(
      {
        instanceId: 'v66-thermal',
        state: { isFlameLit: true, temperatureC: t, liquidLevelMl: 100 },
        topology: { distanceToHeatSourceM: d },
      },
      0.5,
    ).derived.heatExchangeRateW;
  let lo = 25.0;
  let hi = 100.0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (netAt(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
{
  check('flameUsefulPowerW(5 cm) = 62,5 W; (0,9 cm) = 207,03 W', near(flameUsefulPowerW(0.05), 62.5, 0.01) && near(flameUsefulPowerW(0.009), 207.03, 0.05), `${flameUsefulPowerW(0.05)} / ${flameUsefulPowerW(0.009).toFixed(2)}`);
  const solve5 = FluidThermalSolver.solve({
    instanceId: 'v66-thermal',
    state: { isFlameLit: true },
    topology: { distanceToHeatSourceM: 0.05 },
  });
  const tick5 = tickSteady(0.05);
  const tick5Net = tickSteadyByNetPower(0.05);
  console.log(`  ℹ️ d = 5 cm: solve() = ${solve5.derived.temperatureC.toFixed(2)} °C; tick dừng (P_net = 0) = ${tick5Net.toFixed(2)} °C; tích phân feed-back số làm tròn dừng ở ${tick5.tempC.toFixed(2)} °C (trước C2: 78,5 vs ~62,9)`);
  // Dung sai 0,15 °C: heatExchangeRateW làm tròn 0,1 W -> ±0,06 °C quanh
  // nghiệm, cộng làm tròn temperatureC của solve() (0,01 °C).
  check('(i) d = 5 cm: solve() = tick tại trạng thái dừng (±0,15 °C)', near(solve5.derived.temperatureC, tick5Net, 0.15), `solve=${solve5.derived.temperatureC} tick=${tick5Net.toFixed(2)}`);
  const solve09 = FluidThermalSolver.solve({
    instanceId: 'v66-thermal',
    state: { isFlameLit: true },
    topology: { distanceToHeatSourceM: 0.009 },
  });
  const tick09 = tickSteady(0.009);
  console.log(`  ℹ️ d = 0,9 cm: solve() = ${solve09.derived.temperatureC.toFixed(2)} °C (sôi=${solve09.derived.isBoiling}); tick sôi tại ${tick09.boilAtS} s (100 ml + cốc 96 g, dt = 0,5 s)`);
  check('(i) d = 0,9 cm: cả hai sôi 100 °C', solve09.derived.isBoiling === true && near(solve09.derived.temperatureC, 100, 0.05) && tick09.boilAtS !== null);
}

// ---------------------------------------------------------------- §6 N-1
console.log('\n--- §6 N-1 (cạnh miền điện live) ---');
{
  check('tổng cạnh synapse = 62', NEURAL_SYNAPSE_EDGES.length === 62, `${NEURAL_SYNAPSE_EDGES.length}`);
  const electricNodes = new Set(['power-supply', 'optical-lamp', 'laser', 'halogen-lamp', 'laser-source']);
  const electricEdges = NEURAL_SYNAPSE_EDGES.filter(
    (e) => electricNodes.has(e.source) || electricNodes.has(e.target) || /PSU|OLP|LSR|LAMP|LASER/i.test(e.id),
  );
  console.log(`  ℹ️ cạnh miền điện (theo id/nút): ${electricEdges.map((e) => e.id).join(', ') || '(không khớp mẫu — xem doc vòng)'}`);
  console.log('  ℹ️ N-1 kỳ vọng 35/62 = 56%: C2 sửa tính đúng của 2 cạnh điện đã live + suy luận Ohm, không đưa cạnh mới vào live; đếm lại đầy đủ theo tiêu chí C1 §2.4 cần doc C1 + trạng thái land C1 (chưa vào cây này) — ghi trong doc vòng.');
}

// ---------------------------------------------------------------- §7 chi phí solver (M0-2)
console.log('\n--- §7 Chi phí solver M0-2 (100 lần × 2 setup, in số) ---');
function timeCalls(fn: () => void, n = 100): { median: number; max: number } {
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return { median: times[Math.floor(n / 2)], max: times[n - 1] };
}
{
  const p = psuOn();
  const sw = inst('OL3D-EQP-SWT-0001', 0.12, 0, { isClosed: true });
  const amp = inst('OL3D-EQP-AMP-0001', 0.24, 0, { multimeterMode: 'DCA' });
  const soc = inst('OL3D-EQP-SOC-0001', 0.36, 0, { bulbResistanceOhms: 12 });
  const rhe = inst('OL3D-EQP-RHE-0001', 0.48, 0, { rheostatOhms: 10 });
  const wires = [wire(p, 'pos', sw, 'a'), wire(sw, 'b', amp, '10a'), wire(amp, 'com', soc, 'a'), wire(soc, 'b', rhe, 'a'), wire(rhe, 'b', p, 'neg')];
  const full = timeCalls(() => solveWiredCircuit([p, sw, amp, soc, rhe], wires));
  const empty = timeCalls(() => solveWiredCircuit([], []));
  const cs = timeCalls(() =>
    CircuitSolver.solve({
      instanceId: 'v66-cost',
      state: { isPoweredOn: true, isCablesConnected: true, supplyVoltageV: 12 },
      topology: { cableDistanceM: 0.2 },
    }),
  );
  console.log(`  ℹ️ solveWiredCircuit WF-05 đầy đủ: median ${full.median.toFixed(3)} ms, max ${full.max.toFixed(3)} ms`);
  console.log(`  ℹ️ solveWiredCircuit setup trống: median ${empty.median.toFixed(3)} ms, max ${empty.max.toFixed(3)} ms`);
  console.log(`  ℹ️ CircuitSolver.solve: median ${cs.median.toFixed(3)} ms, max ${cs.max.toFixed(3)} ms`);
  if (full.median > 5) console.log('  ⚠️ solveWiredCircuit > 5 ms/lần — gắn cờ tối ưu trước V71/V73 trong doc vòng');
  check('chi phí solver đã đo (M0-2)', full.median > 0 && cs.median > 0);
}

console.log(`\n=== V66 C2: ${passed} PASS / ${failed} FAIL ===`);
if (failed > 0) process.exit(1);
