/**
 * Bài 15/17/51 KHTN 9 (27/12/2026): lõi acCore/renewableCore/timelineCore,
 * ví dụ kiểm tay đặc tả làn C, guard thật, bố trí sẵn, nhãn chưa qua cổng.
 * ẢO, tay camera/máy yếu Chưa đo. Chạy: npx tsx scripts/verify-bai15-17-51-20261227.ts
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { coreMotionNeedsFrame, stepCoreMotionFrame } from '../src/three-runtime/acRenewableTimelineModels';
import { solveAc, solveTransmission, meterReading, ledStatusVi, buildAcTask, evaluateAcTask } from '../src/domain/acCore';
import { solveSolar, solveWind, solveHydro, buildRenewableTask, evaluateRenewableTask, BETZ_LIMIT } from '../src/domain/renewableCore';
import { TIMELINE_EVENTS, buildTimelineTask, evaluateTimelineTask, distanceFromPresentMm } from '../src/domain/timelineCore';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import type { SceneInstance } from '../src/domain/types';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;
const inst = (assetId: string, state: Record<string, unknown> = {}): SceneInstance => ({
  instanceId: 'test-' + assetId, assetId, assetVersion: '0.1.0', parentZone: 'bench-main',
  transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  visible: true, locked: false, labelVisible: false,
  instanceState: state as SceneInstance['instanceState'],
});

// Bài 15 kiểm tay: U1=6, N 200→400, tải 12Ω, η=0,85 → U2=12, I2=1, P2=12, P1≈14,12, I1≈2,35.
const ac = solveAc({ sourceKind: 'AC', u1V: 6, frequencyHz: 50, n1: 200, n2: 400, corePresent: true, loadOhms: 12, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
check('Bài 15: U2=12V I2=1A P2=12W P1≈14,12W I1≈2,35A',
  near(ac.u2V, 12) && near(ac.i2A, 1) && near(ac.p2W, 12) && near(ac.p1W, 14.12, 0.02) && near(ac.i1A, 2.35, 0.02));
const dc = solveAc({ sourceKind: 'DC', u1V: 6, frequencyHz: 0, n1: 200, n2: 400, corePresent: true, loadOhms: 12, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
check('Bài 15 guard: DC vào biến áp → U2=0 + cảnh báo, LED một chiều', dc.u2V === 0 && dc.warningsVi.length > 0 && dc.ledA === 1 && dc.ledB === 0);
const open = solveAc({ sourceKind: 'AC', u1V: 6, frequencyHz: 50, n1: 200, n2: 400, corePresent: true, loadOhms: null, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
check('Bài 15: hở mạch có U2=12V, I2=0, P2=0', near(open.u2V, 12) && open.i2A === 0 && open.p2W === 0);
const short = solveAc({ sourceKind: 'AC', u1V: 6, frequencyHz: 50, n1: 200, n2: 400, corePresent: true, loadOhms: 12, shortCircuit: true, efficiency: 0.85, ledHasResistor: true });
check('Bài 15 guard: ngắn mạch → cầu chì ngắt', short.fuseTripped && short.warningsVi.length > 0);
const noCore = solveAc({ sourceKind: 'AC', u1V: 6, frequencyHz: 50, n1: 200, n2: 400, corePresent: false, loadOhms: 12, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
check('Bài 15 guard: tháo lõi → U2 sụt mạnh', noCore.u2V < ac.u2V * 0.2 && noCore.warningsVi.length > 0);
check('Bài 15: thang DC đo AC đọc ~0 + gợi ý chuyển thang',
  meterReading('AC', 'DC', 12).readingV === 0 && meterReading('AC', 'AC', 12).readingV === 12);
const tx1 = solveTransmission(2200, 220, 5); const tx2 = solveTransmission(2200, 2200, 5);
check('Bài 15 truyền tải: 220V hao 500W, 2200V hao 5W (giảm 100 lần)',
  near(tx1.lossW, 500) && near(tx2.lossW, 5) && near(tx1.currentA, 10) && near(tx2.currentA, 1));
check('Bài 15 guard: truyền tải vô lí bị chặn', solveTransmission(2200, 50, 5).invalid);
const acTask = buildAcTask(12345);
check('Bài 15 mẫu ẩn seed chấm đúng/sai',
  evaluateAcTask(acTask, acTask.expectedU2V, acTask.expectedI2A, 100).passed
  && !evaluateAcTask(acTask, 0, 0, 0).passed);

// Bài 17 kiểm tay đặc tả.
const solar0 = solveSolar({ irradianceWm2: 1000, areaM2: 0.02, efficiency: 0.2, thetaDeg: 0, shadeFraction: 0, loadConnected: true, shortCircuit: false });
const solar60 = solveSolar({ irradianceWm2: 1000, areaM2: 0.02, efficiency: 0.2, thetaDeg: 60, shadeFraction: 0, loadConnected: true, shortCircuit: false });
check('Bài 17 pin: θ=0° P=4,0W; θ=60° P=2,0W', near(solar0.maxPowerW, 4) && near(solar60.maxPowerW, 2, 0.02));
check('Bài 17 guard: θ≥90° P=0; che toàn bộ P=0; hở mạch P tải=0',
  solveSolar({ irradianceWm2: 1000, areaM2: 0.02, efficiency: 0.2, thetaDeg: 120, shadeFraction: 0, loadConnected: true, shortCircuit: false }).maxPowerW === 0
  && solveSolar({ irradianceWm2: 1000, areaM2: 0.02, efficiency: 0.2, thetaDeg: 0, shadeFraction: 1, loadConnected: true, shortCircuit: false }).maxPowerW === 0
  && solveSolar({ irradianceWm2: 1000, areaM2: 0.02, efficiency: 0.2, thetaDeg: 0, shadeFraction: 0, loadConnected: false, shortCircuit: false }).loadPowerW === 0);
const wind5 = solveWind({ windMps: 5, rotorDiameterM: 0.3, cp: 0.35, generatorEfficiency: 0.8, yawDeg: 0 });
const wind10 = solveWind({ windMps: 10, rotorDiameterM: 0.3, cp: 0.35, generatorEfficiency: 0.8, yawDeg: 0 });
check('Bài 17 gió: v=5 P_gió≈5,4W P_điện≈1,5W; v gấp đôi P gấp 8',
  near(wind5.windPowerW, 5.4, 0.1) && near(wind5.electricPowerW, 1.5, 0.1) && near(wind10.windPowerW / wind5.windPowerW, 8, 0.01));
check('Bài 17 guard: Cp>Betz bị chặn; gió yếu không phát; lệch 90° gần 0',
  solveWind({ windMps: 5, rotorDiameterM: 0.3, cp: 0.9, generatorEfficiency: 0.8, yawDeg: 0 }).warningsVi.length > 0
  && solveWind({ windMps: 1, rotorDiameterM: 0.3, cp: 0.35, generatorEfficiency: 0.8, yawDeg: 0 }).electricPowerW === 0
  && solveWind({ windMps: 5, rotorDiameterM: 0.3, cp: 0.35, generatorEfficiency: 0.8, yawDeg: 90 }).electricPowerW < 0.01
  && near(BETZ_LIMIT, 0.593, 0.001));
const hydro = solveHydro({ flowM3s: 2e-4, headM: 0.5, efficiency: 0.5, valveOpen: true });
check('Bài 17 thủy: Q=0,2L/s H=0,5m η=0,5 → P≈0,49W; đóng van P=0',
  near(hydro.powerW, 0.49, 0.01) && solveHydro({ flowM3s: 2e-4, headM: 0.5, efficiency: 0.5, valveOpen: false }).powerW === 0);
const reTask = buildRenewableTask(999);
check('Bài 17 mẫu ẩn seed chấm đúng/sai',
  evaluateRenewableTask(reTask, reTask.expectedSolarW, 8, reTask.expectedHydroW).passed
  && !evaluateRenewableTask(reTask, 0, 0, 0).passed);

// Bài 51 kiểm tay tỉ lệ + nguồn + chấm.
check('Bài 51 tỉ lệ thanh 1m: Cambri cách nay ≈118,7mm; 66tr năm ≈14,5mm; Homo sapiens ≈0,066mm',
  near(distanceFromPresentMm(538.8e6), 118.7, 0.2) && near(distanceFromPresentMm(66e6), 14.5, 0.1)
  && near(distanceFromPresentMm(300e3), 0.066, 0.002));
check('Bài 51: mốc chấm có nguồn, mốc CHƯA KIỂM CHỨNG không chấm',
  TIMELINE_EVENTS.filter((e) => e.scored).every((e) => !e.sourceVi.includes('CHƯA KIỂM CHỨNG'))
  && TIMELINE_EVENTS.filter((e) => !e.scored).length === 2);
const tlTask = buildTimelineTask(4242);
check('Bài 51 mẫu ẩn xáo trộn chấm đúng thứ tự cũ→mới',
  evaluateTimelineTask(tlTask, [...tlTask.expectedIds]).passed
  && !evaluateTimelineTask(tlTask, [...tlTask.expectedIds].reverse()).passed
  && tlTask.expectedIds[0] === 'earth' && tlTask.expectedIds[tlTask.expectedIds.length - 1] === 'homo-sapiens');

// Bố trí sẵn + workflow guard + catalog + nhãn chưa qua cổng.
const lessons: [string, string, string[]][] = [
  ['khtn9-bai15-tac-dung-dong-xoay-chieu', 'WF-214', ['OL3D-EQP-ACS-0001', 'OL3D-EQP-TRF-0001', 'OL3D-EQP-LED-0001', 'OL3D-EQP-TLN-0001']],
  ['khtn9-bai17-nang-luong-tai-tao', 'WF-215', ['OL3D-EQP-PV-0001', 'OL3D-EQP-WTB-0001', 'OL3D-EQP-HTB-0001']],
  ['khtn9-bai51-phat-sinh-su-song', 'WF-58', ['OL3D-EQP-TML-0001']],
];
for (const [lid, wf, assets] of lessons) {
  const spec = KHTN9_LESSON_SPECS[lid];
  const entry = KHTN9_LESSON_INDEX.find((l) => l.lessonId === lid);
  check(`${lid}: spec+index mở ${wf}, bố trí sẵn đủ thiết bị, nhãn chưa qua cổng`,
    !!spec && spec.workflowRef === wf && entry?.workflowRef === wf && entry.status === 'pending-teacher-review'
    && (entry.noteVi ?? '').includes('chưa qua cổng')
    && assets.every((a) => spec.benchLayout.some((b) => b.assetId === a))
    && assets.every((a) => MOCK_EQUIPMENT_ASSETS.some((x) => x.assetId === a)));
  const guard = EXPERIMENT_WORKFLOWS[wf].steps[0].validationGuard;
  const bench = spec.benchLayout.map((b) => inst(b.assetId));
  const benchPassed = spec.benchLayout.map((b) => inst(b.assetId, { conceptPassed: { [lid]: true }, conceptSeed: 1 }));
  check(`${lid}: guard chặn khi chưa làm, qua khi lõi chấm đúng + đủ thiết bị`,
    !guard(bench).isPassed && guard(benchPassed).isPassed && !guard([]).isPassed);
}
check('Bài 51 hồi quy: không DNA/kính trong spec/workflow',
  !JSON.stringify(KHTN9_LESSON_SPECS['khtn9-bai51-phat-sinh-su-song']).includes('DNA')
  && !JSON.stringify(EXPERIMENT_WORKFLOWS['WF-58'].steps[0].requiredArchetypes).includes('dna'));
// 28/12/2026 P0-1: Bài 6 khóa needs-equipment, gỡ spec (D kiểm định
// KIEM-DINH-SUA-P0-BAI6) — đếm chặt 50 spec, không nới thành "hầu hết".
const bai6 = KHTN9_LESSON_INDEX.find((l) => l.lessonNo === 6);
const specIds = Object.keys(KHTN9_LESSON_SPECS);
check('KHTN9 đúng 50/51 spec: chỉ Bài 6 khóa needs-equipment/draft không spec/workflow, Bài 15/17/51 vẫn mở (thiết bị chưa qua cổng)',
  KHTN9_LESSON_INDEX.length === 51 && specIds.length === 50
  && KHTN9_LESSON_INDEX.filter((l) => !KHTN9_LESSON_SPECS[l.lessonId])
    .map((l) => l.lessonId).join() === 'khtn9-bai06-phan-xa-toan-phan'
  && specIds.every((id) => KHTN9_LESSON_INDEX.some((l) => l.lessonId === id))
  && bai6?.lessonId === 'khtn9-bai06-phan-xa-toan-phan'
  && bai6.readiness === 'needs-equipment' && bai6.status === 'draft' && !bai6.workflowRef
  && KHTN9_LESSON_INDEX.filter((l) => !l.workflowRef).map((l) => l.lessonNo).join() === '6'
  && [15, 17, 51].every((no) => {
    const e = KHTN9_LESSON_INDEX.find((l) => l.lessonNo === no);
    return !!e?.workflowRef && KHTN9_LESSON_SPECS[e.lessonId]?.workflowRef === e.workflowRef;
  }),
  `index=${KHTN9_LESSON_INDEX.length} spec=${specIds.length}`);
const modal = readFileSync('src/components/modals/AcRenewableTimelineLabModal.tsx', 'utf8');
check('Modal: nhãn GIẢ ĐỊNH/CHƯA KIỂM CHỨNG/chưa qua cổng tại hiển thị, kéo thả thẻ timeline',
  modal.includes('GIẢ ĐỊNH') && modal.includes('CHƯA KIỂM CHỨNG') && modal.includes('chưa qua cổng 5 trục')
  && modal.includes('draggable') && modal.includes('onDrop'));
const app = readFileSync('src/App.tsx', 'utf8');
check('App: modal nạp lười lazy, Bài 51 không còn ở concept modal',
  app.includes("import('./components/modals/AcRenewableTimelineLabModal')")
  && !app.split('CONCEPT_LESSON_IDS')[1].split('CHEMISTRY_LESSON_IDS')[0].includes('khtn9-bai51'));

// --- Vòng sửa P1 27/12 (kiểm định làn D + nợ làn B) ---
// Ca độc lập làn B (số tay tính, khác ví dụ đặc tả).
const acDown = solveAc({ sourceKind: 'AC', u1V: 6, frequencyHz: 50, n1: 400, n2: 200, corePresent: true, loadOhms: 6, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
check('15-A độc lập hạ áp: U2=3,0 I2=0,50 P2=1,50 P1≈1,765 I1≈0,294 hao≈0,265',
  near(acDown.u2V, 3) && near(acDown.i2A, 0.5) && near(acDown.p2W, 1.5)
  && near(acDown.p1W, 1.7647, 0.001) && near(acDown.i1A, 0.29412, 0.001) && near(acDown.lossW, 0.2647, 0.001));
const txB1 = solveTransmission(2000, 200, 2); const txB2 = solveTransmission(2000, 1000, 2);
check('15-B độc lập P gửi đi 2000W R=2Ω: 200V hao 200W U_tải 180V; 1000V hao 8W U_tải 996V',
  near(txB1.lossW, 200) && near(txB1.loadVoltageV, 180) && near(txB2.lossW, 8) && near(txB2.loadVoltageV, 996));
const solB0 = solveSolar({ irradianceWm2: 800, areaM2: 0.02, efficiency: 0.2, thetaDeg: 0, shadeFraction: 0, loadConnected: true, shortCircuit: false });
const solB60 = solveSolar({ irradianceWm2: 800, areaM2: 0.02, efficiency: 0.2, thetaDeg: 60, shadeFraction: 0, loadConnected: true, shortCircuit: false });
check('17-A độc lập G=800: θ=0° P=3,20W; θ=60° P_tới=8,0 P=1,60 hao 6,40',
  near(solB0.maxPowerW, 3.2) && near(solB60.incidentW, 8) && near(solB60.maxPowerW, 1.6) && near(solB60.lossW, 6.4));
check('17-B độc lập thủy Q=0,1L/s H=1,0 η=0,5 → P≈0,490W',
  near(solveHydro({ flowM3s: 1e-4, headM: 1.0, efficiency: 0.5, valveOpen: true }).powerW, 0.49033, 0.001));
check('51-A độc lập đủ 7 mốc chấm trên thanh 1m (mm cách nay)',
  near(distanceFromPresentMm(4.54e9), 1000, 0.1) && near(distanceFromPresentMm(3.5e9), 770.925, 0.01)
  && near(distanceFromPresentMm(2.4e9), 528.634, 0.01) && near(distanceFromPresentMm(251.902e6), 55.485, 0.01));
// η>1 bị chặn ở cả ba lõi + θ=90° đúng điểm.
const acEta = solveAc({ sourceKind: 'AC', u1V: 6, frequencyHz: 50, n1: 400, n2: 200, corePresent: true, loadOhms: 6, shortCircuit: false, efficiency: 1.25, ledHasResistor: true });
check('Guard η>1 biến áp: kẹp η=1 (P1=P2) + cảnh báo bảo toàn',
  near(acEta.p1W, acEta.p2W) && acEta.warningsVi.some((w) => w.includes('100%')));
const solEta = solveSolar({ irradianceWm2: 800, areaM2: 0.02, efficiency: 1.25, thetaDeg: 60, shadeFraction: 0, loadConnected: true, shortCircuit: false });
check('Guard η>1 pin: kẹp η=1 (P=P_tới=8,0W) + cảnh báo',
  near(solEta.maxPowerW, solEta.incidentW) && near(solEta.maxPowerW, 8) && solEta.warningsVi.length > 0);
const hydEta = solveHydro({ flowM3s: 1e-4, headM: 1.0, efficiency: 1.5, valveOpen: true });
check('Guard η>1 thủy: kẹp η=1 (P=ρgQH≈0,981W) + cảnh báo',
  near(hydEta.powerW, 0.980665, 0.001) && hydEta.warningsVi.length > 0);
const sol90 = solveSolar({ irradianceWm2: 1000, areaM2: 0.02, efficiency: 0.2, thetaDeg: 90, shadeFraction: 0, loadConnected: true, shortCircuit: false });
check('Guard θ=90° đúng điểm: P≈0 (không âm) + cảnh báo',
  sol90.maxPowerW >= 0 && sol90.maxPowerW < 1e-9 && sol90.warningsVi.length > 0);
// P1-2: chữ LED suy từ lõi.
const acZero = solveAc({ sourceKind: 'AC', u1V: 0, frequencyHz: 5, n1: 200, n2: 400, corePresent: true, loadOhms: 12, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
const dcZero = solveAc({ sourceKind: 'DC', u1V: 0, frequencyHz: 0, n1: 200, n2: 400, corePresent: true, loadOhms: 12, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
// Đợt A3 (P2-1 làn D): cặp LED mắc trực tiếp nguồn nên thứ cấp hở
// mạch LED vẫn sáng (trước đây ghi tắt theo phía thứ cấp mâu thuẫn DC).
check('P1+A3 chữ LED từ lõi: U1=0 (AC/DC) và nối tắt ghi tắt; hở mạch thứ cấp LED vẫn sáng (mắc trực tiếp nguồn); DC có áp A sáng B tắt; AC thấp luân phiên',
  ledStatusVi(acZero, 'AC', 5).includes('tắt') && ledStatusVi(dcZero, 'DC', 0).includes('tắt')
  && open.ledA > 0.01 && open.ledB > 0.01 && ledStatusVi(open, 'AC', 50).includes('cùng sáng')
  && ledStatusVi(short, 'AC', 50).includes('cầu chì')
  && ledStatusVi(dc, 'DC', 0).includes('LED A sáng')
  && ledStatusVi(solveAc({ sourceKind: 'AC', u1V: 6, frequencyHz: 5, n1: 200, n2: 400, corePresent: true, loadOhms: 12, shortCircuit: false, efficiency: 0.85, ledHasResistor: true }), 'AC', 5).includes('luân phiên'));
// P1-3: cảnh báo U2 vượt dải bàn khi tăng áp.
const acBoost = solveAc({ sourceKind: 'AC', u1V: 12, frequencyHz: 50, n1: 200, n2: 800, corePresent: true, loadOhms: 24, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
// Đợt A2: U₂ đòi 48 V, I₁ đòi ≈9,41 A vượt cầu chì 6,0 A GIẢ ĐỊNH
// nên U₂ thật về 0; cảnh báo vượt dải bàn vẫn nêu U₂ đòi.
check('P1+A2 tăng áp U1=12V 200→800 tải 24Ω: U2 đòi 48V cảnh báo dải bàn + cầu chì ngắt U2 thật 0; U2=12V không cảnh báo/ngắt',
  near(acBoost.u2DemandV, 48) && acBoost.u2V === 0 && acBoost.fuseTripped
  && acBoost.u2OverBenchRange
  && acBoost.warningsVi.some((w) => w.includes('vượt dải hạ áp'))
  && !ac.u2OverBenchRange && !ac.fuseTripped);
// P1-4: DC sơ cấp nhãn đơn giản hóa, I1 không im lặng sai.
check('P1 DC sơ cấp: cờ đơn giản hóa + cảnh báo dòng qua điện trở cuộn dây/nóng cuộn',
  dc.primaryCurrentSimplified && dc.warningsVi.some((w) => w.includes('điện trở cuộn dây'))
  && open.primaryCurrentSimplified && !ac.primaryCurrentSimplified);
// P1-1/5 + nợ B nhãn: hiển thị và model đọc trạng thái lõi.
const models = readFileSync('src/three-runtime/acRenewableTimelineModels.ts', 'utf8');
check('P1 model 3D đọc trạng thái lõi: applyState đủ 8 thiết bị (LED/rotor/panel θ/van/con trỏ)',
  ['applyLedPairState', 'applyWindState', 'applySolarState', 'applyHydroState', 'applyTimelineState',
    'applyTransformerState', 'applyAcSupplyState', 'applyTransmissionState', 'coreVisualState']
    .every((s) => models.includes(s))
  && (models.match(/applyState:/g) ?? []).length === 8);
check('P1/nhãn modal: chữ LED từ lõi, P gửi đi + U tải, trục zoom 600 triệu năm, ghi coreVisualState qua onState',
  modal.includes('ledStatusVi(res, kind, freq)') && modal.includes('P gửi đi')
  && modal.includes('U tải') && modal.includes("'600 triệu năm trước'")
  && modal.includes('onState') && app.includes('coreVisualState'));

// --- P1 còn lại: bước khung chuyển động liên tục (hành vi thật, ẢO) ---
// Gọi thẳng stepCoreMotionFrame với đồng hồ giả lập: rotor/bánh công tác
// phải tích phân góc qua nhiều khung, LED phải đổi pha nửa chu kì, và
// mọi ca không chuyển động phải trả false (render on-demand dừng hẳn).
{
  const realNow = Date.now;
  let fakeNow = 1_000_000;
  Date.now = () => fakeNow;
  try {
    const named = (name: string) => { const g = new THREE.Group(); g.name = name; return g; };
    // Tuabin gió: đang quay → giữ khung + góc tích phân theo dt thật.
    const windRoot = new THREE.Group(); const rotor = named('rotor'); windRoot.add(rotor);
    const windOn = inst('OL3D-EQP-WTB-0001', { coreVisualState: { windSpinning: true, windPowerW: 1.5 } });
    const w1 = stepCoreMotionFrame(windRoot, windOn, 'wind-turbine');
    fakeNow += 50;
    const w2 = stepCoreMotionFrame(windRoot, windOn, 'wind-turbine');
    const rotAfter50ms = rotor.rotation.z;
    fakeNow += 50;
    const w3 = stepCoreMotionFrame(windRoot, windOn, 'wind-turbine');
    check('P1 bước khung gió: giữ khung khi spinning, rotor tích phân ω·dt mỗi khung (ω=5 rad/s GIẢ ĐỊNH hiển thị)',
      w1 && w2 && w3 && near(rotAfter50ms, -0.25, 1e-9) && near(rotor.rotation.z, -0.5, 1e-9),
      `rot=${rotor.rotation.z}`);
    // Dừng quay → không xin khung, góc đứng yên; quay lại sau nghỉ dài không nhảy góc.
    const windOff = inst('OL3D-EQP-WTB-0001', { coreVisualState: { windSpinning: false, windPowerW: 0 } });
    fakeNow += 50;
    const wOff = stepCoreMotionFrame(windRoot, windOff, 'wind-turbine');
    const rotStopped = rotor.rotation.z;
    fakeNow += 5000;
    const wResume = stepCoreMotionFrame(windRoot, windOn, 'wind-turbine');
    const rotResumeFrame = rotor.rotation.z;
    fakeNow += 50;
    stepCoreMotionFrame(windRoot, windOn, 'wind-turbine');
    check('P1 bước khung gió: hết spinning → false + đứng yên; nghỉ dài quay lại không nhảy góc',
      !wOff && near(rotStopped, -0.5, 1e-9) && wResume && near(rotResumeFrame, -0.5, 1e-9)
      && near(rotor.rotation.z, -0.75, 1e-9));
    // Thủy: P>0 bánh công tác quay liên tục; đóng van lõi P=0 → dừng.
    const hydroRoot = new THREE.Group(); const runner = named('runner'); hydroRoot.add(runner);
    const hydroOn = inst('OL3D-EQP-HTB-0001', { coreVisualState: { hydroPowerW: 0.49, hydroValveOpen: true, hydroHeadM: 0.5 } });
    stepCoreMotionFrame(hydroRoot, hydroOn, 'hydro-turbine');
    fakeNow += 100;
    const hOn = stepCoreMotionFrame(hydroRoot, hydroOn, 'hydro-turbine');
    const hydroOff = inst('OL3D-EQP-HTB-0001', { coreVisualState: { hydroPowerW: 0, hydroValveOpen: false, hydroHeadM: 0.5 } });
    fakeNow += 100;
    const hOff = stepCoreMotionFrame(hydroRoot, hydroOff, 'hydro-turbine');
    check('P1 bước khung thủy: P=0,49W giữ khung + runner quay ω=4,9 rad/s; đóng van P=0 → false',
      hOn && near(runner.rotation.z, -0.49, 1e-9) && !hOff && near(runner.rotation.z, -0.49, 1e-9),
      `rot=${runner.rotation.z}`);
    // LED luân phiên 1 Hz: hai nửa chu kì đổi LED sáng; hết luân phiên → false.
    const ledRoot = new THREE.Group();
    const mkLedMesh = (name: string) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.01),
        new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0 }));
      m.name = name; return m;
    };
    const led1 = mkLedMesh('led_1'); const led2 = mkLedMesh('led_2');
    ledRoot.add(led1, led2);
    const ledAlt = inst('OL3D-EQP-LED-0001', { coreVisualState: { ledA: 1, ledB: 1, ledAlternating: true, ledFreqHz: 1 } });
    fakeNow = 250; // sin(2π·1·0,25) > 0 → LED A sáng
    const l1 = stepCoreMotionFrame(ledRoot, ledAlt, 'anti-parallel-led-pair');
    const aFirst = (led1.material as THREE.MeshStandardMaterial).emissiveIntensity;
    const bFirst = (led2.material as THREE.MeshStandardMaterial).emissiveIntensity;
    fakeNow = 750; // nửa chu kì sau → LED B sáng
    const l2 = stepCoreMotionFrame(ledRoot, ledAlt, 'anti-parallel-led-pair');
    const aSecond = (led1.material as THREE.MeshStandardMaterial).emissiveIntensity;
    const bSecond = (led2.material as THREE.MeshStandardMaterial).emissiveIntensity;
    const ledDc = inst('OL3D-EQP-LED-0001', { coreVisualState: { ledA: 1, ledB: 0, ledAlternating: false, ledFreqHz: 0 } });
    const lOff = stepCoreMotionFrame(ledRoot, ledDc, 'anti-parallel-led-pair');
    check('P1 bước khung LED: luân phiên 1Hz đổi pha nửa chu kì thật; DC/hết luân phiên → false',
      l1 && l2 && aFirst > 2 && bFirst < 0.2 && aSecond < 0.2 && bSecond > 2 && !lOff,
      `A ${aFirst}→${aSecond}, B ${bFirst}→${bSecond}`);
    // Cổng dừng máy yếu: chưa có state / ẩn / trên kệ / archetype tĩnh → false.
    const shelfWind = inst('OL3D-EQP-WTB-0001', { attachmentSlot: 'shelf', coreVisualState: { windSpinning: true, windPowerW: 1.5 } });
    const hiddenWind = { ...windOn, visible: false };
    check('P1 cổng dừng khung: chưa mở modal/ẩn/trên kệ/thiết bị tĩnh đều không xin khung',
      !coreMotionNeedsFrame(inst('OL3D-EQP-WTB-0001'), 'wind-turbine')
      && !coreMotionNeedsFrame(hiddenWind, 'wind-turbine')
      && !coreMotionNeedsFrame(shelfWind, 'wind-turbine')
      && !coreMotionNeedsFrame(windOn, 'solar-panel')
      && !coreMotionNeedsFrame(inst('OL3D-EQP-LED-0001', { coreVisualState: { ledA: 1, ledB: 0, ledAlternating: true, ledFreqHz: 1 } }), 'anti-parallel-led-pair'));
  } finally {
    Date.now = realNow;
  }
}
// Dây nối bước khung trong vòng render + chống ghi trùng App theo khóa.
const viewport = readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
check('P1 dây nối: LabViewport3D bước khung cạnh photogate, giữ khung qua needsMoreFrames',
  viewport.includes('stepCoreMotionFrame(obj, inst, arch)')
  && viewport.includes('if (coreMotionStepFrame()) needsMoreFrames = true;')
  && viewport.includes('if (photogateStepFrame(now)) needsMoreFrames = true;')
  && models.includes('export function stepCoreMotionFrame'));
check('P2 chống ghi trùng App: so từng khóa visual với coreVisualState đã merge',
  app.includes('Object.entries(visual).every(([k, val]) => curVisual[k] === val)')
  && app.includes('targets.every((inst) => {')
  && !app.includes('JSON.stringify(cur.instanceState.coreVisualState'));

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
