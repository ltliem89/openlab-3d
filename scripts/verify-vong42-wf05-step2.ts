/**
 * Vòng 42 (WF-05 bước 2) — ampe kế + vôn kế + công tắc K trong mạch đèn.
 * Theo thiết kế docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md §9:
 * 29 assert thiết kế (S1–S9 solver, G1–G20 guard) + S1b (nửa builder của
 * terminal K) + harness (§0), công thức (§3), i18n (§4), doc/địa chỉ (§5),
 * hồi quy (§6: V35 93/0, V43 86/0, V13 73/0, V14 79/0, V4 109/0, i18n).
 * Chạy: npx tsx scripts/verify-vong42-wf05-step2.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments';
import {
  solveWiredCircuit,
  stampWiredCircuitReadings,
  CIRCUIT_TERMINALS_BY_ARCHETYPE,
  WIRED_ARCHETYPE_BY_ASSET_ID,
  AMMETER_INTERNAL_RESISTANCE_OHMS,
} from '../src/three-runtime/AssemblySystem';
import { buildProceduralEquipmentGroup } from '../src/three-runtime/ProceduralLabModels';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { ensureViTableLoaded, ensureEnTableLoaded, translate } from '../src/i18n/LanguageContext';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import type { SceneInstance, CircuitWire } from '../src/domain/types';

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean, detail = '') {
  if (cond) {
    passed++;
    // In 1 dòng PASS cho mỗi check pass (định dạng '  PASS:' như các script
    // khác) — V54 §4 đếm dòng 'PASS:' trong log để đối chiếu tổng PASSED.
    // Trước đây check pass im lặng nên log v42 không bao giờ đủ dòng PASS.
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`❌ FAIL: ${name} — ${detail}`);
  }
}
function checkClose(name: string, actual: number, expected: number, tol = 1e-6) {
  check(name, Math.abs(actual - expected) <= tol, `actual=${actual} expected=${expected} tol=${tol}`);
}
function checkEq(name: string, actual: unknown, expected: unknown) {
  check(name, actual === expected, `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}

const PSU = 'OL3D-EQP-PSU-0001';
const SWT = 'OL3D-EQP-SWT-0001';
const AMP = 'OL3D-EQP-AMP-0001';
const VOL = 'OL3D-EQP-VOL-0001';
const SOC = 'OL3D-EQP-SOC-0001';
const RHE = 'OL3D-EQP-RHE-0001';
const RES = 'OL3D-EQP-RES-0001';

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
 * (mẫu verify-vong13-wiring.ts).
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

/** Mạch đèn WF-05: PSU (0,0,0), SWT (0.2,0,0), AMP (0.4,0,0), SOC (0.6,0,0), VOL (0.6,0,0.2). */
function lampScene(opts: {
  kClosed?: boolean;
  psuOn?: boolean;
  voltageSetting?: number;
  ampMode?: string;
  volMode?: string;
} = {}) {
  const psu = inst(PSU, { isPoweredOn: opts.psuOn ?? true, voltageSetting: opts.voltageSetting ?? 12 }, [0, 0, 0]);
  const swt = inst(SWT, { isClosed: opts.kClosed ?? true }, [0.2, 0, 0]);
  const amp = inst(AMP, { multimeterMode: opts.ampMode ?? 'DCA' }, [0.4, 0, 0]);
  const soc = inst(SOC, {}, [0.6, 0, 0]);
  const vol = inst(VOL, { multimeterMode: opts.volMode ?? 'DCV' }, [0.6, 0, 0.2]);
  return { psu, swt, amp, soc, vol };
}
type LampScene = ReturnType<typeof lampScene>;
/** Dây vòng đèn đầy đủ + vôn kế bắc qua bóng; `missing` bỏ 1 đoạn. */
function lampWires(s: LampScene, missing?: 'psu-k' | 'k-amp' | 'amp-soc' | 'soc-psu'): CircuitWire[] {
  const all: Array<[CircuitWire, 'psu-k' | 'k-amp' | 'amp-soc' | 'soc-psu' | 'vol']> = [
    [w(s.psu, 'pos', s.swt, 'a'), 'psu-k'],
    [w(s.swt, 'b', s.amp, 'com'), 'k-amp'],
    [w(s.amp, '10a', s.soc, 'a'), 'amp-soc'],
    [w(s.soc, 'b', s.psu, 'neg'), 'soc-psu'],
    [w(s.vol, 'com', s.soc, 'a'), 'vol'],
    [w(s.vol, 'v', s.soc, 'b'), 'vol'],
  ];
  return all.filter(([, seg]) => seg !== missing).map(([wire]) => wire);
}
function lampInstances(s: LampScene): SceneInstance[] {
  return [s.psu, s.swt, s.amp, s.soc, s.vol];
}
const R_BULB = 12;
const loopI = (u: number) => u / (R_BULB + AMMETER_INTERNAL_RESISTANCE_OHMS);
const loopU = (u: number) => (u * R_BULB) / (R_BULB + AMMETER_INTERNAL_RESISTANCE_OHMS);

// Mẫu thu thập kết quả guard để kiểm parity i18n ở §4.
const paritySamples: Array<{ label: string; result: ReturnType<typeof guard> }> = [];
function guardSample(label: string, wf: string, step: number, instances: SceneInstance[]) {
  const r = guard(wf, step, instances);
  paritySamples.push({ label, result: r });
  return r;
}

// ---------------------------------------------------------------- §0 Harness
console.log('--- §0 Harness ---');
const wf05 = EXPERIMENT_WORKFLOWS['WF-05'];
check('WF-05 có đúng 4 bước (stepIndex 1–4)', wf05.steps.length === 4 && wf05.steps.every((s, i) => s.stepIndex === i + 1), wf05.steps.map((s) => s.stepIndex).join(','));
const designSrc = fs.readFileSync('docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md', 'utf-8');
check('file thiết kế V42 tồn tại và nêu predicate lampLoopClosed', designSrc.includes('lampLoopClosed') && designSrc.includes('missingLampLoopSegment'), '');

// ---------------------------------------------------------------- §1 Solver
console.log('--- §1 Solver: vòng đèn (S1–S9 + S1b) ---');
{
  // S1: terminal K trong bảng + map.
  const swtTerms = CIRCUIT_TERMINALS_BY_ARCHETYPE['switch-spst'] ?? [];
  const a = swtTerms.find((t) => t.terminalId === 'a');
  const b = swtTerms.find((t) => t.terminalId === 'b');
  check(
    'S1: terminal K trong bảng (a/b ±0,025, 0,024) + asset map',
    swtTerms.length === 2 &&
      a?.offset[0] === -0.025 && a?.offset[1] === 0.024 &&
      b?.offset[0] === 0.025 && b?.offset[1] === 0.024 &&
      WIRED_ARCHETYPE_BY_ASSET_ID['OL3D-EQP-SWT-0001'] === 'switch-spst',
    JSON.stringify(swtTerms) + ' / ' + WIRED_ARCHETYPE_BY_ASSET_ID['OL3D-EQP-SWT-0001'],
  );
  // S1b: nửa builder — cọc đồng có userData.terminalId (mẫu điện trở).
  const swtAsset = MOCK_EQUIPMENT_ASSETS.find((x) => x.assetId === SWT)!;
  const group = buildProceduralEquipmentGroup(swtAsset as never, false);
  const tagged: string[] = [];
  group.traverse((o: unknown) => {
    const obj = o as { name?: string; userData?: { terminalId?: string } };
    if (obj.userData?.terminalId) tagged.push(`${obj.name ?? ''}:${obj.userData.terminalId}`);
  });
  const tids = [...new Set(tagged.map((t) => t.split(':')[1]))].sort();
  check(
    'S1b: builder công tắc gắn terminalId a/b lên cọc + mũ cầu + hitbox',
    tids.join(',') === 'a,b' &&
      tagged.some((t) => t === 'terminal_a:a') &&
      tagged.some((t) => t === 'terminal_b:b') &&
      tagged.some((t) => t === 'terminal_a_hitbox:a') &&
      tagged.some((t) => t === 'terminal_b_hitbox:b'),
    tagged.join(' | '),
  );
  // S2: vòng kín đầy đủ, K đóng, PSU 12 V bật.
  const s2 = lampScene({ kClosed: true, psuOn: true, voltageSetting: 12 });
  const w2 = solveWiredCircuit(lampInstances(s2), lampWires(s2));
  checkEq('S2: vòng kín đầy đủ → lampLoopClosed true', w2.lampLoopClosed, true);
  check(
    'S2: không nối tắt qua K + không thiếu đoạn + stamp lên PSU',
    w2.lampLoopSwitchBypassed === false && w2.lampLoopMissingSegment === '' &&
      stampWiredCircuitReadings(lampInstances(s2), w2).find((i) => i.assetId === PSU)!
        .instanceState.wiredCircuit?.lampLoopClosed === true,
    `bypassed=${w2.lampLoopSwitchBypassed} missing=${JSON.stringify(w2.lampLoopMissingSegment)}`,
  );
  // S3: K mở → vòng hở.
  const s3 = lampScene({ kClosed: false, psuOn: true, voltageSetting: 12 });
  const w3 = solveWiredCircuit(lampInstances(s3), lampWires(s3));
  check(
    'S3: K mở → lampLoopClosed false, không bypass, đoạn thiếu là câu dự phòng',
    w3.lampLoopClosed === false && w3.lampLoopSwitchBypassed === false &&
      w3.lampLoopMissingSegment === 'kiểm tra lại các đầu dây',
    `closed=${w3.lampLoopClosed} bypassed=${w3.lampLoopSwitchBypassed} missing=${JSON.stringify(w3.lampLoopMissingSegment)}`,
  );
  // S4: nối tắt qua K (dây PSU+ → AMP, K mở).
  const s4 = lampScene({ kClosed: false, psuOn: true, voltageSetting: 12 });
  const bypassWires = [
    w(s4.psu, 'pos', s4.amp, 'com'),
    w(s4.amp, '10a', s4.soc, 'a'),
    w(s4.soc, 'b', s4.psu, 'neg'),
    w(s4.vol, 'com', s4.soc, 'a'),
    w(s4.vol, 'v', s4.soc, 'b'),
  ];
  const w4 = solveWiredCircuit(lampInstances(s4), bypassWires);
  check(
    'S4: nối tắt qua K → lampLoopSwitchBypassed true, lampLoopClosed true',
    w4.lampLoopSwitchBypassed === true && w4.lampLoopClosed === true,
    `bypassed=${w4.lampLoopSwitchBypassed} closed=${w4.lampLoopClosed}`,
  );
  // S5: thiếu từng đoạn → đúng nhãn đoạn + vòng hở.
  const s5Cases: Array<{ missing: 'psu-k' | 'k-amp' | 'amp-soc' | 'soc-psu'; label: string }> = [
    { missing: 'psu-k', label: 'PSU(+) → khóa K' },
    { missing: 'k-amp', label: 'khóa K → ampe kế' },
    { missing: 'amp-soc', label: 'ampe kế → bóng đèn' },
    { missing: 'soc-psu', label: 'bóng đèn → PSU(−)' },
  ];
  const s5Ok = s5Cases.every(({ missing, label }) => {
    const sc = lampScene({ kClosed: true, psuOn: true, voltageSetting: 12 });
    const wc = solveWiredCircuit(lampInstances(sc), lampWires(sc, missing));
    return wc.lampLoopClosed === false && wc.lampLoopMissingSegment === label;
  });
  check('S5: thiếu từng đoạn → đúng nhãn đoạn (PSU→K, K→AMP, AMP→SOC, SOC→PSU)', s5Ok, '');
  // S6: chỉ vôn kế bắc qua bóng (K mở) → vòng KHÔNG kín; VOL song song qua bóng.
  const s6 = lampScene({ kClosed: false, psuOn: true, voltageSetting: 12 });
  const w6 = solveWiredCircuit(lampInstances(s6), lampWires(s6));
  const volReading6 = w6.meters[s6.vol.instanceId];
  check(
    'S6: vôn kế bắc qua bóng không khép vòng (K mở → lampLoopClosed false) + VOL song song qua bóng',
    w6.lampLoopClosed === false &&
      volReading6?.topology === 'parallel' &&
      volReading6?.parallelAcrossInstanceId === s6.soc.instanceId,
    `closed=${w6.lampLoopClosed} volTop=${volReading6?.topology} across=${volReading6?.parallelAcrossInstanceId}`,
  );
  // S7: AMP bắc trực tiếp qua PSU → đoản mạch.
  const s7 = lampScene({ kClosed: true, psuOn: true, voltageSetting: 12 });
  const w7 = solveWiredCircuit(
    [s7.psu, s7.amp],
    [w(s7.amp, 'com', s7.psu, 'pos'), w(s7.amp, '10a', s7.psu, 'neg')],
  );
  checkEq('S7: AMP bắc trực tiếp qua PSU → isShortCircuit true', w7.isShortCircuit, true);
  // S8: mọi nấc PSU 3/6/9/12 V → U/I nhánh bóng đúng, đèn sáng.
  const s8Ok = [3, 6, 9, 12].every((u) => {
    const sc = lampScene({ kClosed: true, psuOn: true, voltageSetting: u });
    const wc = solveWiredCircuit(lampInstances(sc), lampWires(sc));
    const branch = wc.branches[sc.soc.instanceId];
    return (
      wc.lampLoopClosed === true &&
      branch !== undefined &&
      Math.abs(branch.voltageV - loopU(u)) <= 0.02 &&
      Math.abs(branch.currentA - loopI(u)) <= 0.005 &&
      branch.isLit === true
    );
  });
  check('S8: nấc PSU 3/6/9/12 V → U/I nhánh bóng đúng (R=12,01 Ω), đèn sáng', s8Ok, `I(12V)*=${loopI(12)} U(12V)*=${loopU(12)} I(3V)*=${loopI(3)}`);
  // S9: hồi quy WF-12 — backbone không đổi, K/SOC không có thì vòng đèn hở.
  const psu9 = inst(PSU, { isPoweredOn: true, voltageSetting: 6 }, [0, 0, 0]);
  const rhe9 = inst(RHE, { rheostatOhms: 10, rheostatAdjusted: true }, [0.2, 0, 0]);
  const res9 = inst(RES, { resistanceOhms: 10 }, [0.4, 0, 0]);
  const amp9 = inst(AMP, { multimeterMode: 'DCA' }, [0.6, 0, 0]);
  const w9 = solveWiredCircuit(
    [psu9, rhe9, res9, amp9],
    [
      w(psu9, 'pos', amp9, 'com'),
      w(amp9, '10a', rhe9, 'a'),
      w(rhe9, 'b', res9, 'a'),
      w(res9, 'b', psu9, 'neg'),
    ],
  );
  check(
    'S9: hồi quy WF-12 — backbone kín, I ≈ 0,5997 A, vòng đèn hở (không K/SOC)',
    w9.backboneClosed === true &&
      Math.abs(w9.currentA - 6 / 20.01) <= 0.005 &&
      w9.lampLoopClosed === false &&
      w9.lampLoopMissingSegment === 'thiếu thiết bị',
    `backbone=${w9.backboneClosed} I=${w9.currentA} lampClosed=${w9.lampLoopClosed} missing=${JSON.stringify(w9.lampLoopMissingSegment)}`,
  );
}

// ---------------------------------------------------------------- §2 Guard b.2/b.3/b.4
console.log('--- §2 Guard: b.2/b.3/b.4 (G1–G20) ---');
{
  // G1: b.2 AMP thang V → s2c.
  const g1 = lampScene({ ampMode: 'V' });
  const r1 = guardSample('s2c', 'WF-05', 2, lampInstances(g1));
  checkEq('G1: b.2 AMP thang V → fail s2c', (r1 as { reasonKey?: string }).reasonKey, 'guard.wf05.s2c');
  // G2: b.2 AMP thang A + nối tiếp → pass s2b.
  const g2 = lampScene({});
  const r2 = guardSample('s2b', 'WF-05', 2, wiredUp(lampInstances(g2), lampWires(g2)));
  check('G2: b.2 AMP thang A + nối tiếp → pass s2b', r2.isPassed === true && (r2 as { reasonKey?: string }).reasonKey === 'guard.wf05.s2b', JSON.stringify(r2.reasonVi));
  // G3: b.2 AMP bắc song song qua bóng → s2d.
  const g3 = lampScene({});
  const r3 = guardSample('s2d', 'WF-05', 2, wiredUp(lampInstances(g3), [
    w(g3.psu, 'pos', g3.swt, 'a'),
    w(g3.swt, 'b', g3.soc, 'a'),
    w(g3.amp, 'com', g3.soc, 'a'),
    w(g3.amp, '10a', g3.soc, 'b'),
    w(g3.soc, 'b', g3.psu, 'neg'),
  ]));
  checkEq('G3: b.2 AMP song song qua bóng → fail s2d', (r3 as { reasonKey?: string }).reasonKey, 'guard.wf05.s2d');
  // G4: b.2 AMP chỉ nối 1 dây → s2d.
  const g4 = lampScene({});
  const r4 = guard('WF-05', 2, wiredUp(lampInstances(g4), [w(g4.amp, 'com', g4.soc, 'a')]));
  checkEq('G4: b.2 AMP chỉ nối 1 dây → fail s2d', (r4 as { reasonKey?: string }).reasonKey, 'guard.wf05.s2d');
  // G5: b.2 thiếu AMP → s2a.
  const g5 = lampScene({});
  const r5 = guard('WF-05', 2, [g5.soc]);
  checkEq('G5: b.2 thiếu AMP → fail s2a', (r5 as { reasonKey?: string }).reasonKey, 'guard.wf05.s2a');
  // G6: b.3 VOL thang A → s3c.
  const g6 = lampScene({ volMode: 'A' });
  const r6 = guardSample('s3c', 'WF-05', 3, lampInstances(g6));
  checkEq('G6: b.3 VOL thang A → fail s3c', (r6 as { reasonKey?: string }).reasonKey, 'guard.wf05.s3c');
  // G7: b.3 VOL bắc qua nguồn (không qua bóng) → s3e.
  const g7 = lampScene({});
  const volPsuWires = [
    w(g7.psu, 'pos', g7.swt, 'a'),
    w(g7.swt, 'b', g7.amp, 'com'),
    w(g7.amp, '10a', g7.soc, 'a'),
    w(g7.soc, 'b', g7.psu, 'neg'),
    w(g7.vol, 'com', g7.psu, 'pos'),
    w(g7.vol, 'v', g7.psu, 'neg'),
  ];
  const r7 = guardSample('s3e', 'WF-05', 3, wiredUp(lampInstances(g7), volPsuWires));
  checkEq('G7: b.3 VOL bắc qua nguồn → fail s3e', (r7 as { reasonKey?: string }).reasonKey, 'guard.wf05.s3e');
  // G8: b.3 VOL mắc nối tiếp trong mạch → s3d.
  const g8 = lampScene({});
  const r8 = guardSample('s3d', 'WF-05', 3, wiredUp(lampInstances(g8), [
    w(g8.psu, 'pos', g8.swt, 'a'),
    w(g8.swt, 'b', g8.amp, 'com'),
    w(g8.amp, '10a', g8.vol, 'com'),
    w(g8.vol, 'v', g8.soc, 'a'),
    w(g8.soc, 'b', g8.psu, 'neg'),
  ]));
  checkEq('G8: b.3 VOL mắc nối tiếp → fail s3d', (r8 as { reasonKey?: string }).reasonKey, 'guard.wf05.s3d');
  // G9: b.3 VOL song song qua bóng → pass s3b.
  const g9 = lampScene({});
  const r9 = guardSample('s3b', 'WF-05', 3, wiredUp(lampInstances(g9), lampWires(g9)));
  check('G9: b.3 VOL song song qua bóng → pass s3b', r9.isPassed === true && (r9 as { reasonKey?: string }).reasonKey === 'guard.wf05.s3b', JSON.stringify(r9.reasonVi));
  // G10: b.4 K mở, vòng còn lại đủ → s4b.
  const g10 = lampScene({ kClosed: false });
  const r10 = guardSample('s4b', 'WF-05', 4, wiredUp(lampInstances(g10), lampWires(g10)));
  checkEq('G10: b.4 K mở → fail s4b', (r10 as { reasonKey?: string }).reasonKey, 'guard.wf05.s4b');
  // G11: b.4 nối tắt qua K (K mở + dây vòng qua K) → s4f, không phải s4b.
  const g11 = lampScene({ kClosed: false });
  const r11 = guardSample('s4f', 'WF-05', 4, wiredUp(lampInstances(g11), [
    w(g11.psu, 'pos', g11.amp, 'com'),
    w(g11.amp, '10a', g11.soc, 'a'),
    w(g11.soc, 'b', g11.psu, 'neg'),
    w(g11.vol, 'com', g11.soc, 'a'),
    w(g11.vol, 'v', g11.soc, 'b'),
  ]));
  checkEq('G11: b.4 nối tắt qua K → fail s4f (trước s4b)', (r11 as { reasonKey?: string }).reasonKey, 'guard.wf05.s4f');
  // G12: b.4 đoản mạch (AMP bắc qua PSU) → s4e, trước s4f.
  const g12 = lampScene({ kClosed: true });
  const r12 = guardSample('s4e', 'WF-05', 4, wiredUp([g12.psu, g12.swt, g12.amp, g12.soc, g12.vol], [
    w(g12.amp, 'com', g12.psu, 'pos'),
    w(g12.amp, '10a', g12.psu, 'neg'),
  ]));
  checkEq('G12: b.4 đoản mạch → fail s4e (trước s4f)', (r12 as { reasonKey?: string }).reasonKey, 'guard.wf05.s4e');
  // G13: b.4 K đóng + AMP thang V → s4k.
  const g13 = lampScene({ ampMode: 'V' });
  const r13 = guardSample('s4k', 'WF-05', 4, wiredUp(lampInstances(g13), lampWires(g13)));
  checkEq('G13: b.4 AMP thang V → fail s4k', (r13 as { reasonKey?: string }).reasonKey, 'guard.wf05.s4k');
  // G14: b.4 K đóng + VOL bắc qua nguồn → s4l.
  const g14 = lampScene({});
  const r14 = guardSample('s4l', 'WF-05', 4, wiredUp(lampInstances(g14), [
    w(g14.psu, 'pos', g14.swt, 'a'),
    w(g14.swt, 'b', g14.amp, 'com'),
    w(g14.amp, '10a', g14.soc, 'a'),
    w(g14.soc, 'b', g14.psu, 'neg'),
    w(g14.vol, 'com', g14.psu, 'pos'),
    w(g14.vol, 'v', g14.psu, 'neg'),
  ]));
  checkEq('G14: b.4 VOL bắc qua nguồn → fail s4l', (r14 as { reasonKey?: string }).reasonKey, 'guard.wf05.s4l');
  // G15: b.4 K đóng + thiếu dây SOC→PSU → s4g 'bóng đèn → PSU(−)'.
  // (Thiếu AMP→SOC làm AMP 'incomplete' nên fail s4k trước — xem doc V42
  // lệch thiết kế G15; đoạn SOC→PSU là đoạn thiếu duy nhất giữ nguyên
  // topology đồng hồ nên tới được s4g.)
  const g15 = lampScene({});
  const r15 = guardSample('s4g', 'WF-05', 4, wiredUp(lampInstances(g15), lampWires(g15, 'soc-psu')));
  check(
    'G15: b.4 thiếu dây SOC→PSU → fail s4g (đoạn bóng đèn → PSU(−))',
    (r15 as { reasonKey?: string }).reasonKey === 'guard.wf05.s4g' &&
      (r15 as { reasonParams?: { p0?: string } }).reasonParams?.p0 === 'bóng đèn → PSU(−)',
    JSON.stringify(r15),
  );
  // G16: b.4 K đóng + PSU tắt → s4h.
  const g16 = lampScene({ psuOn: false });
  const r16 = guardSample('s4h', 'WF-05', 4, wiredUp(lampInstances(g16), lampWires(g16)));
  checkEq('G16: b.4 PSU tắt → fail s4h', (r16 as { reasonKey?: string }).reasonKey, 'guard.wf05.s4h');
  // G17: b.4 số I sai (ampe kế đọc 0,5 A thay vì ≈1 A) → s4i.
  const g17 = lampScene({});
  const up17 = wiredUp(lampInstances(g17), lampWires(g17));
  const tamperedI = up17.map((i) =>
    i.assetId === AMP ? { ...i, instanceState: { ...i.instanceState, multimeterValue: 0.5 } } : i,
  );
  const r17 = guardSample('s4i', 'WF-05', 4, tamperedI);
  checkEq('G17: b.4 I ampe kế sai → fail s4i', (r17 as { reasonKey?: string }).reasonKey, 'guard.wf05.s4i');
  // G18: b.4 số U sai (vôn kế đọc 5,0 V thay vì ≈11,99 V) → s4j.
  const g18 = lampScene({});
  const up18 = wiredUp(lampInstances(g18), lampWires(g18));
  const tamperedU = up18.map((i) =>
    i.assetId === VOL ? { ...i, instanceState: { ...i.instanceState, multimeterValue: 5.0 } } : i,
  );
  const r18 = guardSample('s4j', 'WF-05', 4, tamperedU);
  checkEq('G18: b.4 U vôn kế sai → fail s4j', (r18 as { reasonKey?: string }).reasonKey, 'guard.wf05.s4j');
  // G19: b.4 đủ dây, PSU 3 V → pass s4c (U≈2,997 V vẫn sáng).
  const g19 = lampScene({ voltageSetting: 3 });
  const r19 = guardSample('s4c', 'WF-05', 4, wiredUp(lampInstances(g19), lampWires(g19)));
  check('G19: b.4 PSU 3 V → pass s4c', r19.isPassed === true && (r19 as { reasonKey?: string }).reasonKey === 'guard.wf05.s4c', JSON.stringify(r19));
  // G20: b.4 đủ dây, PSU 12 V → pass s4c với số thật.
  const g20 = lampScene({ voltageSetting: 12 });
  const r20 = guardSample('s4c', 'WF-05', 4, wiredUp(lampInstances(g20), lampWires(g20)));
  check(
    'G20: b.4 PSU 12 V → pass s4c (U=12, I≈1, U_đèn≈11,99)',
    r20.isPassed === true &&
      (r20 as { reasonKey?: string }).reasonKey === 'guard.wf05.s4c' &&
      (r20 as { reasonParams?: { p0?: number; p1?: number; p2?: number } }).reasonParams?.p0 === 12 &&
      Math.abs(((r20 as { reasonParams?: { p1?: number } }).reasonParams?.p1 ?? 0) - 1) <= 0.01 &&
      Math.abs(((r20 as { reasonParams?: { p2?: number } }).reasonParams?.p2 ?? 0) - loopU(12)) <= 0.02,
    JSON.stringify(r20),
  );
}

// ---------------------------------------------------------------- §3 Công thức
console.log('--- §3 Công thức + câu giới hạn Q1 ---');
{
  // Đọc giá trị runtime (chuỗi LaTeX đã unescape) thay vì khớp văn bản
  // file — file .ts chứa backslash kép trong literal nên khớp text dễ sai.
  const steps = wf05.steps;
  check('b.1: công thức I_mạch hở = 0 A', steps[0].mathFormulaLatex === '$I_{\\text{mach ho}} = 0\\text{ A}$', steps[0].mathFormulaLatex ?? '');
  check(
    'b.2: công thức cấm mắc song song + câu giới hạn Q1 trong instruction',
    steps[1].mathFormulaLatex === '$R_A \\approx 0\\,\\Omega \\implies \\text{Khong duoc mac song song}$' &&
      (steps[1].instructionVi ?? '').includes('Trong mô phỏng này, đổi chiều hai dây ampe kế không làm đổi số đo'),
    steps[1].mathFormulaLatex ?? '',
  );
  check('b.3: công thức cấm mắc nối tiếp', steps[2].mathFormulaLatex === '$R_V \\to \\infty \\implies \\text{Khong duoc mac noi tiep}$', steps[2].mathFormulaLatex ?? '');
  const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
  const start = wfSrc.indexOf("id: 'WF-05'");
  const end = wfSrc.indexOf("id: 'WF-06'");
  const wf05Block = start !== -1 && end !== -1 ? wfSrc.slice(start, end) : '';
  check(
    'b.4: công thức K mở ⟹ mạch hở + comment không còn chuỗi cũ',
    steps[3].mathFormulaLatex === '$K\\ \\text{mo} \\implies \\text{mach ho}$' && !wf05Block.includes('(V40)'),
    steps[3].mathFormulaLatex ?? '',
  );
}

// ---------------------------------------------------------------- §4 i18n
console.log('--- §4 i18n vi/en: guard.wf05 ---');
await ensureViTableLoaded();
await ensureEnTableLoaded();
{
  const viWf05 = (STRINGS_VI as unknown as { guard: { wf05: Record<string, string> } }).guard.wf05;
  const enWf05 = (STRINGS_EN as unknown as { guard: { wf05: Record<string, string> } }).guard.wf05;
  check(
    'key guard.wf05 vi/en khớp nhau, đúng 25 key (11 cũ + 14 mới V42)',
    Object.keys(viWf05).length === 25 &&
      JSON.stringify(Object.keys(viWf05).sort()) === JSON.stringify(Object.keys(enWf05).sort()),
    `${Object.keys(viWf05).sort()} vs ${Object.keys(enWf05).sort()}`,
  );
  let viOk = true;
  let viDetail = '';
  for (const { label, result } of paritySamples) {
    const key = `guard.wf05.${label}`;
    const rendered = translate('vi', key, (result as { reasonParams?: Record<string, unknown> }).reasonParams ?? {});
    if (rendered !== (result as { reasonVi?: string }).reasonVi) {
      viOk = false;
      viDetail += `${label}: render=${JSON.stringify(rendered)} vs reasonVi=${JSON.stringify((result as { reasonVi?: string }).reasonVi)}; `;
    }
  }
  check('i18n vi tái hiện đúng reasonVi mọi mẫu guard', viOk, viDetail);
  let enOk = true;
  let enDetail = '';
  for (const { label, result } of paritySamples) {
    const key = `guard.wf05.${label}`;
    const rendered = translate('en', key, (result as { reasonParams?: Record<string, unknown> }).reasonParams ?? {});
    if (!rendered || rendered === key) {
      enOk = false;
      enDetail += `${label}: ${JSON.stringify(rendered)}; `;
    }
  }
  check('i18n en không rỗng / không rơi về key mọi mẫu guard', enOk, enDetail);
  check("i18n vi/en không còn '6.0' hardcode trong khối guard.wf05", !JSON.stringify(viWf05).includes('6.0') && !JSON.stringify(enWf05).includes('6.0'), '');
  check('s4e là template chuyền qua lý do solver ({p0})', viWf05.s4e === '{p0}' && enWf05.s4e === '{p0}', `${viWf05.s4e} / ${enWf05.s4e}`);
}

// ---------------------------------------------------------------- §5 Doc + địa chỉ
console.log('--- §5 Doc vòng + địa chỉ chuẩn + khóa ma trận/GOAL ---');
{
  const doc42Path = 'docs/implementation/INTL_VONG42_WF05_STEP2.md';
  check(
    'doc V42 tồn tại và không chứa chuỗi ngoặc cũ',
    fs.existsSync(doc42Path) &&
      fs.readFileSync(doc42Path, 'utf-8').length > 1000 &&
      !fs.readFileSync(doc42Path, 'utf-8').includes('(V40)'),
    fs.existsSync(doc42Path) ? `len=${fs.readFileSync(doc42Path, 'utf-8').length}` : 'chưa có file',
  );
  const appLines = fs.readFileSync('src/App.tsx', 'utf-8').split('\n');
  check(
    'địa chỉ chuẩn App.tsx không dời (:1908 reconcile if, :2931 case commit-slot; re-baseline 11/12/2026; sửa 5 P0 13/12/2026 dời địa chỉ chuẩn làn E)',
    appLines[1907]?.includes("if (inst.instanceState.attachmentSlot === 'shelf')") === true &&
      appLines[2930]?.includes("case 'commit-slot':") === true,
    `:1908=${JSON.stringify(appLines[1907])} :2931=${JSON.stringify(appLines[2930])}`,
  );
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check('ma trận WF-05 không còn câu "Bước 2 (V42) còn viết lại theo solver"', !matrix.includes('Bước 2 (V42) còn viết lại theo solver'), '');
  const goal = fs.readFileSync('../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md', 'utf-8');
  check('GOAL.md ghi V42 + battery 88/88', goal.includes('V42') && goal.includes('88/88'), '');
}

// ---------------------------------------------------------------- §6 Hồi quy
console.log('--- §6 Hồi quy: V35 / V43 / V13 / V14 / V4 / i18n ---');
function runScriptExpect(file: string, expectPassed: number, expectFailed = 0, expectSkipped?: number) {
  let out = '';
  try {
    // Timeout 900 s: sub-run V43 lồng V38/V39/V40/V41/i18n, chạy ~12 phút
    // (lần chạy trực tiếp V43: 732 s); timeout 180 s cũ giết giữa chừng.
    out = execSync(`npx tsx ${file}`, { encoding: 'utf-8', timeout: 900_000 });
  } catch (e) {
    // Sub-run exit != 0: vẫn lấy stdout để parse tổng kết, rồi fail check.
    out = ((e as { stdout?: unknown }).stdout as string) ?? '';
  }
  const matches = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
  const last = matches[matches.length - 1];
  const p = last ? Number(last[1]) : -1;
  const f = last ? Number(last[2]) : -1;
  const s = last && last[3] !== undefined ? Number(last[3]) : undefined;
  const ok = p === expectPassed && f === expectFailed && (expectSkipped === undefined || s === expectSkipped);
  check(`${file}: ${expectPassed}/${expectFailed}${expectSkipped !== undefined ? `/${expectSkipped}` : ''}`, ok, `got ${p}/${f}${s !== undefined ? `/${s}` : ''}`);
}
runScriptExpect('scripts/verify-vong35-wf05-step1.ts', 93);
runScriptExpect('scripts/verify-vong43-solver.ts', 86);
runScriptExpect('scripts/verify-vong13-wiring.ts', 73);
runScriptExpect('scripts/verify-vong14-wf13-wiring.ts', 79);
runScriptExpect('scripts/verify-vong4-guards.ts', 109);
runScriptExpect('scripts/verify-i18n.ts', 260, 0, 1);

// ---------------------------------------------------------------- Tổng kết
console.log(`\nVòng 42 wf05-step2: ${passed} PASSED, ${failed} FAILED`);
process.exit(failed > 0 ? 1 : 0);
