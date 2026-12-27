/**
 * Verify đợt 1 điện 27/12/2026: ampe/vôn analog kim + bộ pin thật
 * U = nℰ − Ir + profile nhóm điện. Số kỳ vọng tính tay theo
 * DO-NGHIEM-THU-DOT1-DIEN-2026-12-27.md (ẢO). Chạy: npx tsx scripts/verify-dot1-thiet-bi-dien-20261227.ts
 */
import { solveWiredCircuit, CIRCUIT_TERMINALS_BY_ARCHETYPE } from '../src/three-runtime/AssemblySystem';
import {
  ANALOG_AMMETER_SPEC,
  ANALOG_VOLTMETER_SPEC,
  analogDisplayReading,
  batteryTerminalVoltageV,
} from '../src/domain/electricAnalogDevices';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { DEVICE_CONTROL_PROFILES } from '../src/device-control/DeviceControlProfilesData';
import type { CircuitWire, SceneInstance } from '../src/domain/types';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    pass++;
    console.log(`PASS ${name}`);
  } else {
    fail++;
    console.log(`FAIL ${name} ${detail}`);
  }
}
function near(name: string, got: number, want: number, tol: number): void {
  check(name, Number.isFinite(got) && Math.abs(got - want) <= tol, `got=${got} want=${want}±${tol}`);
}

let seq = 0;
function inst(assetId: string, x: number, state: Record<string, unknown> = {}): SceneInstance {
  seq++;
  return {
    instanceId: `inst-${seq}`,
    assetId,
    assetVersion: '1.0.0',
    customLabel: assetId,
    parentZone: 'bench-main',
    transform: { positionM: [x, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: state,
  } as SceneInstance;
}
function wire(a: SceneInstance, ta: string, b: SceneInstance, tb: string): CircuitWire {
  return {
    wireId: `w-${a.instanceId}-${ta}-${b.instanceId}-${tb}`,
    from: { instanceId: a.instanceId, terminalId: ta },
    to: { instanceId: b.instanceId, terminalId: tb },
    color: 'red',
  } as CircuitWire;
}
const BAT = 'OL3D-EQP-BAT-0001';
const AMA = 'OL3D-EQP-AMA-0001';
const VMA = 'OL3D-EQP-VMA-0001';
const RES = 'OL3D-EQP-RES-0001';
const SOC = 'OL3D-EQP-SOC-0001';
const RHE = 'OL3D-EQP-RHE-0001';
const SWT = 'OL3D-EQP-SWT-0001';

// Đ1: hở mạch, vôn kế 15 V trên 2 cực pin n=4 → U ≈ 6,00 V.
{
  const bat = inst(BAT, -0.15, { batteryCellCount: 4 });
  const vma = inst(VMA, 0.05, { analogRangeMax: 15 });
  const r = solveWiredCircuit([bat, vma], [wire(bat, 'pos', vma, 'pos'), wire(bat, 'neg', vma, 'neg')]);
  near('D1 U cuc pin ho mach', r.sourceTerminalVoltageV, 6.0, 0.01);
  near('D1 VMA doc', r.meters[vma.instanceId]?.signedMeasuredVoltageV ?? NaN, 6.0, 0.01);
  check('D1 sourceKind battery', r.sourceKind === 'battery');
}

// Đ2: pin n=4 + ampe thang 3 A (R_A=0,1) + R=10 nối tiếp.
function seriesCircuit(cells: number, resOhms: number, amaRange: number, withAma = true) {
  const bat = inst(BAT, -0.25, { batteryCellCount: cells });
  const ama = inst(AMA, -0.05, { analogRangeMax: amaRange });
  const res = inst(RES, 0.15, { resistanceOhms: resOhms });
  const wires = withAma
    ? [wire(bat, 'pos', ama, 'pos'), wire(ama, 'neg', res, 'a'), wire(res, 'b', bat, 'neg')]
    : [wire(bat, 'pos', res, 'a'), wire(res, 'b', bat, 'neg')];
  const list = withAma ? [bat, ama, res] : [bat, res];
  return { bat, ama, res, r: solveWiredCircuit(list, wires) };
}
{
  const { ama, r } = seriesCircuit(4, 10, 3);
  const i = r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN;
  near('D2 I solver', i, 6 / 10.9, 0.001);
  near('D2 U cuc pin', r.sourceTerminalVoltageV, 6 - (6 / 10.9) * 0.8, 0.005);
  const disp = analogDisplayReading(ANALOG_AMMETER_SPEC, i, 3);
  near('D2 kim doc (goc kim)', disp.needleFraction * 3, 6 / 10.9, 0.05 + 0.006);
  check('D2 mach kin pin+tai', r.isCircuitClosed && !r.backboneClosed);
}
{
  const { ama, r } = seriesCircuit(4, 5, 3);
  near('D3 I R=5', r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN, 6 / 5.9, 0.002);
}
{
  const { r } = seriesCircuit(4, 10, 3, false);
  near('D4 bo ampe I nguon', r.sourceCurrentA, 6 / 10.8, 0.001);
}
{
  const { ama, r } = seriesCircuit(2, 10, 0.6);
  near('D5 n=2 thang 0,6 I', r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN, 3 / 10.9, 0.001);
  near('D5 U cuc', r.sourceTerminalVoltageV, 3 - (3 / 10.9) * 0.4, 0.005);
}

// Đ6: biến trở 0/5/10/20/50 Ω nối tiếp ampe thang 3 (R_A=0,1), pin n=4
// (r tổng 0,8): I = 6/(R+0,9), giảm đơn điệu khi R tăng.
{
  let prev = Infinity;
  let mono = true;
  for (const rOhms of [0, 5, 10, 20, 50]) {
    const bat = inst(BAT, -0.25, { batteryCellCount: 4 });
    const ama = inst(AMA, -0.05, { analogRangeMax: 3 });
    const rhe = inst(RHE, 0.15, { rheostatOhms: rOhms });
    const r = solveWiredCircuit(
      [bat, ama, rhe],
      [wire(bat, 'pos', ama, 'pos'), wire(ama, 'neg', rhe, 'a'), wire(rhe, 'b', bat, 'neg')],
    );
    const i = r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN;
    near(`D6 bien tro ${rOhms} ohm I`, i, 6 / (rOhms + 0.9), 0.002);
    if (!(i < prev)) mono = false;
    prev = i;
  }
  check('D6 I giam don dieu theo R', mono);
}
// Đ7: hai điện trở mẫu 10 Ω song song, ampe mạch chính thang 3, pin n=4:
// R_tđ = 5 Ω → I = 6/(5+0,1+0,8) = 1,017 A (mọi instance vào phân tích nút).
{
  const bat = inst(BAT, -0.3, { batteryCellCount: 4 });
  const ama = inst(AMA, -0.12, { analogRangeMax: 3 });
  const res1 = inst(RES, 0.05, { resistanceOhms: 10 });
  const res2 = inst(RES, 0.22, { resistanceOhms: 10 });
  const r = solveWiredCircuit(
    [bat, ama, res1, res2],
    [
      wire(bat, 'pos', ama, 'pos'),
      wire(ama, 'neg', res1, 'a'),
      wire(ama, 'neg', res2, 'a'),
      wire(res1, 'b', bat, 'neg'),
      wire(res2, 'b', bat, 'neg'),
    ],
  );
  near('D7 hai RES song song I mach chinh', r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN, 6 / 5.9, 0.002);
  near('D7 I nguon', r.sourceCurrentA, 6 / 5.9, 0.002);
}
// Đ8: bóng đèn 12 Ω nối tiếp ampe thang 3, pin n=4: I = 6/12,9, đèn sáng.
{
  const bat = inst(BAT, -0.25, { batteryCellCount: 4 });
  const ama = inst(AMA, -0.05, { analogRangeMax: 3 });
  const soc = inst(SOC, 0.15, { bulbResistanceOhms: 12 });
  const r = solveWiredCircuit(
    [bat, ama, soc],
    [wire(bat, 'pos', ama, 'pos'), wire(ama, 'neg', soc, 'a'), wire(soc, 'b', bat, 'neg')],
  );
  near('D8 den I', r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN, 6 / 12.9, 0.002);
  near('D8 U den', r.branches[soc.instanceId]?.voltageV ?? NaN, (6 / 12.9) * 12, 0.01);
  check('D8 den sang', r.branches[soc.instanceId]?.isLit === true);
}
// S5: vôn kế ngược cực trên pin n=4 → U có dấu −6 V, kim âm, cờ ngược cực.
{
  const bat = inst(BAT, -0.15, { batteryCellCount: 4 });
  const vma = inst(VMA, 0.05, { analogRangeMax: 15 });
  const r = solveWiredCircuit([bat, vma], [wire(bat, 'pos', vma, 'neg'), wire(bat, 'neg', vma, 'pos')]);
  const u = r.meters[vma.instanceId]?.signedMeasuredVoltageV ?? NaN;
  near('S5 von nguoc cuc U am', u, -6, 0.01);
  const disp = analogDisplayReading(ANALOG_VOLTMETER_SPEC, u, 15);
  check('S5 kim am + nguoc cuc', disp.reversePolarity && disp.needleFraction < 0);
}
// S7: ampe thang 3 song song bóng đèn 12 Ω trên pin n=4: ampe hút gần hết
// dòng (I = 6/(0,8+ (0,1·12/12,1)) ≈ 6,62 A), đèn U≈0 không sáng, cờ ngắn mạch.
{
  const bat = inst(BAT, -0.3, { batteryCellCount: 4 });
  const ama = inst(AMA, -0.1, { analogRangeMax: 3 });
  const soc = inst(SOC, 0.12, { bulbResistanceOhms: 12 });
  const r = solveWiredCircuit(
    [bat, ama, soc],
    [
      wire(bat, 'pos', ama, 'pos'),
      wire(bat, 'neg', ama, 'neg'),
      wire(bat, 'pos', soc, 'a'),
      wire(bat, 'neg', soc, 'b'),
    ],
  );
  const rPar = (0.1 * 12) / 12.1;
  near('S7 ampe song song den I', r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN, (6 / (0.8 + rPar)) * (12 / 12.1), 0.01);
  check('S7 den khong sang', r.branches[soc.instanceId]?.isLit === false);
  check('S7 co ngan mach', r.isShortCircuit);
}
// S8: vôn kế trên công tắc K mở, ampe nối tiếp phía sau K (pin→K→ampe→R):
// vôn kế phải đọc ≈6 V (sụt trên R_V 15 kΩ so với R_A+R+r ≈ 10,9 Ω là ~0,004 V).
{
  const bat = inst(BAT, -0.35, { batteryCellCount: 4 });
  const swt = inst(SWT, -0.18, { isClosed: false });
  const ama = inst(AMA, 0.0, { analogRangeMax: 3 });
  const res = inst(RES, 0.18, { resistanceOhms: 10 });
  const vma = inst(VMA, -0.18, { analogRangeMax: 15 });
  const r = solveWiredCircuit(
    [bat, swt, ama, res, vma],
    [
      wire(bat, 'pos', swt, 'a'),
      wire(swt, 'b', ama, 'pos'),
      wire(ama, 'neg', res, 'a'),
      wire(res, 'b', bat, 'neg'),
      wire(swt, 'a', vma, 'pos'),
      wire(swt, 'b', vma, 'neg'),
    ],
  );
  near('S8 von tren K mo (co ampe sau K)', r.meters[vma.instanceId]?.signedMeasuredVoltageV ?? NaN, 6, 0.02);
  near('S8 U cuc pin', r.sourceTerminalVoltageV, 6, 0.02);
}
// S8 biến thể: ampe hiện số (DCA) nối tiếp phía sau K mở, vôn analog trên K.
{
  const bat = inst(BAT, -0.35, { batteryCellCount: 4 });
  const swt = inst(SWT, -0.18, { isClosed: false });
  const amp = inst('OL3D-EQP-AMP-0001', 0.0, { multimeterMode: 'DCA' });
  const res = inst(RES, 0.18, { resistanceOhms: 10 });
  const vma = inst(VMA, -0.18, { analogRangeMax: 15 });
  const r = solveWiredCircuit(
    [bat, swt, amp, res, vma],
    [
      wire(bat, 'pos', swt, 'a'),
      wire(swt, 'b', amp, '10a'),
      wire(amp, 'com', res, 'a'),
      wire(res, 'b', bat, 'neg'),
      wire(swt, 'a', vma, 'pos'),
      wire(swt, 'b', vma, 'neg'),
    ],
  );
  near('S8 von tren K mo (ampe so sau K)', r.meters[vma.instanceId]?.signedMeasuredVoltageV ?? NaN, 6, 0.02);
}
// S10: đổi số pin n=1–4, mạch ampe thang 3 + R=10: I = 1,5n/(10,1+0,2n).
{
  for (const n of [1, 2, 3, 4]) {
    const { ama, r } = seriesCircuit(n, 10, 3);
    near(`S10 n=${n} I`, r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN, (1.5 * n) / (10.1 + 0.2 * n), 0.002);
  }
}

// S1: ampe song song với pin → ngắn mạch cảnh báo, kim chạm kịch.
{
  const bat = inst(BAT, -0.15, { batteryCellCount: 4 });
  const ama = inst(AMA, 0.05, { analogRangeMax: 3 });
  const r = solveWiredCircuit([bat, ama], [wire(bat, 'pos', ama, 'pos'), wire(bat, 'neg', ama, 'neg')]);
  const i = r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN;
  near('S1 I ngan qua ampe', i, 6 / 0.9, 0.01);
  check('S1 co ngan mach', r.isShortCircuit);
  const disp = analogDisplayReading(ANALOG_AMMETER_SPEC, i, 3);
  check('S1 kim cham kich + qua thang', disp.overrange && disp.needleFraction === 1);
}
// S2: dây nối tắt 2 cực pin → U cực 0, I ngắn = ℰ/r = 7,5 A, không NaN.
{
  const bat = inst(BAT, 0, { batteryCellCount: 4 });
  const r = solveWiredCircuit([bat], [wire(bat, 'pos', bat, 'neg')]);
  check('S2 ngan mach truc tiep', r.isShortCircuit);
  near('S2 U cuc = 0', r.sourceTerminalVoltageV, 0, 1e-9);
  near('S2 I ngan = E/r', r.sourceCurrentA, 7.5, 1e-9);
}
// S3: quá thang vừa (R=5, thang 0,6) → chạm kịch; đổi thang 3 về đúng.
{
  const { ama, r } = seriesCircuit(4, 5, 0.6);
  const i = r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN;
  const dispLow = analogDisplayReading(ANALOG_AMMETER_SPEC, i, 0.6);
  check('S3 qua thang 0,6 cham kich', dispLow.overrange && dispLow.needleFraction === 1, `I=${i}`);
  const dispHigh = analogDisplayReading(ANALOG_AMMETER_SPEC, i, 3);
  check('S3 doi thang 3 het qua thang', !dispHigh.overrange);
}
// S4: ngược cực ampe → dòng có dấu âm, kim dưới 0, không trị tuyệt đối.
{
  const bat = inst(BAT, -0.25, { batteryCellCount: 4 });
  const ama = inst(AMA, -0.05, { analogRangeMax: 3 });
  const res = inst(RES, 0.15, { resistanceOhms: 10 });
  const r = solveWiredCircuit(
    [bat, ama, res],
    [wire(bat, 'pos', ama, 'neg'), wire(ama, 'pos', res, 'a'), wire(res, 'b', bat, 'neg')],
  );
  const i = r.meters[ama.instanceId]?.signedMeasuredCurrentA ?? NaN;
  check('S4 dong co dau am', i < 0, `I=${i}`);
  const disp = analogDisplayReading(ANALOG_AMMETER_SPEC, i, 3);
  check('S4 kim duoi 0 + nguoc cuc', disp.reversePolarity && disp.needleFraction < 0 && disp.reading < 0);
}
// S6: vôn kế nối tiếp với bóng đèn → đèn không sáng, vôn kế ≈ 6 V.
{
  const bat = inst(BAT, -0.3, { batteryCellCount: 4 });
  const vma = inst(VMA, -0.1, { analogRangeMax: 15 });
  const soc = inst(SOC, 0.12, { bulbResistanceOhms: 12 });
  const r = solveWiredCircuit(
    [bat, vma, soc],
    [wire(bat, 'pos', vma, 'pos'), wire(vma, 'neg', soc, 'a'), wire(soc, 'b', bat, 'neg')],
  );
  near('S6 VMA chi gan 6V', r.meters[vma.instanceId]?.signedMeasuredVoltageV ?? NaN, 6, 0.05);
  check('S6 den khong sang', r.branches[soc.instanceId]?.isLit === false);
}
// Guard: ampe chưa nối dây → incomplete, không số đo ma.
{
  const ama = inst(AMA, 0, { analogRangeMax: 3 });
  const r = solveWiredCircuit([ama], []);
  check('Guard ampe ho mach incomplete', r.meters[ama.instanceId]?.topology === 'incomplete');
  check('Guard khong nguon sourceKind null', r.sourceKind === null);
}
// Sai số hiển thị: lệch kim ≤0,2% thang đầy tại mọi điểm quét.
{
  let ok = true;
  for (let i = 0; i <= 12; i++) {
    const trueI = i * 0.25;
    const d = analogDisplayReading(ANALOG_AMMETER_SPEC, trueI, 3);
    if (Math.abs(d.needleFraction * 3 - trueI) > 0.002 * 3 + 1e-9) ok = false;
  }
  for (let i = 0; i <= 15; i++) {
    const d = analogDisplayReading(ANALOG_VOLTMETER_SPEC, i, 15);
    if (Math.abs(d.needleFraction * 15 - i) > 0.002 * 15 + 1e-9) ok = false;
  }
  check('Bias kim <=0,2% thang day', ok);
  near('Cong thuc U=nE-Ir', batteryTerminalVoltageV(4, 0.55), 6 - 0.55 * 0.8, 1e-9);
}
// Catalog + profile + terminal nhóm điện.
{
  const ids = [AMA, VMA, BAT, RES, SOC, 'OL3D-EQP-SWT-0001', 'OL3D-EQP-AMP-0001', 'OL3D-EQP-VOL-0001'];
  check('Catalog 59 asset', MOCK_EQUIPMENT_ASSETS.length === 59, `n=${MOCK_EQUIPMENT_ASSETS.length}`);
  check(
    'Catalog co AMA/VMA/BAT',
    [AMA, VMA, BAT].every((id) => MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === id)),
  );
  check('Profile nhom dien du 8', ids.every((id) => Boolean(DEVICE_CONTROL_PROFILES[id])));
  check(
    'Terminal analog/pin co trong bang',
    Boolean(
      CIRCUIT_TERMINALS_BY_ARCHETYPE['analog-ammeter'] &&
        CIRCUIT_TERMINALS_BY_ARCHETYPE['analog-voltmeter'] &&
        CIRCUIT_TERMINALS_BY_ARCHETYPE['battery-pack'],
    ),
  );
}
// Hồi quy PSU: backbone RHE+RES+AMP hiện số như cũ.
{
  const psu = inst('OL3D-EQP-PSU-0001', -0.35, { isPoweredOn: true, voltageSetting: 12 });
  const rhe = inst('OL3D-EQP-RHE-0001', -0.15, { rheostatOhms: 10 });
  const res = inst(RES, 0.05, { resistanceOhms: 10 });
  const amp = inst('OL3D-EQP-AMP-0001', 0.25, { multimeterMode: 'DCA' });
  const r = solveWiredCircuit(
    [psu, rhe, res, amp],
    [
      wire(psu, 'pos', rhe, 'a'),
      wire(rhe, 'b', res, 'a'),
      wire(res, 'b', amp, '10a'),
      wire(amp, 'com', psu, 'neg'),
    ],
  );
  check('Hoi quy PSU backbone kin', r.backboneClosed && r.isCircuitClosed);
  near('Hoi quy PSU I', r.currentA, 12 / 20.01, 0.005);
  check('Hoi quy PSU sourceKind psu', r.sourceKind === 'psu');
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
