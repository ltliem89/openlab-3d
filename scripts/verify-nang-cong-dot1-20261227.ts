/**
 * Verify đợt A1 nâng cổng Bài 15/17 (27/12/2026): panel neo cạnh không
 * che model + thao tác trực tiếp trên thiết bị, đồng bộ hai chiều qua
 * state panel một nguồn sự thật. Gọi thẳng helper + lõi; kiểm nguồn
 * cho gắn vùng bấm/panel. Số ẢO; tay/máy yếu Chưa đo; KNTT CHƯA KIỂM CHỨNG.
 */
import { readFileSync } from 'node:fs';
import { cycleSteps, dragStepsFromDelta, stepClamped } from '../src/domain/coreDirectControl';
import { solveAc, solveTransmission } from '../src/domain/acCore';
import { solveSolar, solveWind, solveHydro } from '../src/domain/renewableCore';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean) => {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

// --- Bước/kẹp biên đúng giới hạn panel hiện có ---
check('ACS núm U1: 6 +1 = 7, kẹp trần 12 và sàn 0',
  stepClamped(6, 1, 0, 12, 1) === 7 && stepClamped(12, 3, 0, 12, 1) === 12 && stepClamped(0, -2, 0, 12, 1) === 0);
check('ACS núm f nấc 5: 50 kẹp trần, 1 sàn giữ nguyên khi lùi',
  stepClamped(50, 1, 1, 50, 5) === 50 && stepClamped(1, -1, 1, 50, 5) === 1 && stepClamped(45, 1, 1, 50, 5) === 50);
check('TRF số vòng quay vòng 200→400→800→200, lùi 200→800',
  cycleSteps([200, 400, 800], 200, 1) === 400 && cycleSteps([200, 400, 800], 800, 1) === 200
  && cycleSteps([200, 400, 800], 200, -1) === 800);
check('PV θ kẹp 0..120 bước 10; WTB yaw kẹp 0..90 bước 10',
  stepClamped(120, 1, 0, 120, 10) === 120 && stepClamped(0, -1, 0, 120, 10) === 0
  && stepClamped(90, 2, 0, 90, 10) === 90 && stepClamped(0, -1, 0, 90, 10) === 0);
check('Kéo model → bước: 28px/bước, PV kéo dọc lên tăng θ, kéo nhỏ <28px chưa bước',
  dragStepsFromDelta('acs-u1', 56, 0) === 2 && dragStepsFromDelta('acs-u1', -30, 0) === -1
  && dragStepsFromDelta('pv-theta', 0, -56) === 2 && dragStepsFromDelta('wtb-yaw', 10, 0) === 0);

// --- Đồng bộ: đổi bằng đường model (bước) → lõi + số hiển thị khớp;
//     đổi bằng panel (giá trị trực tiếp) cho cùng kết quả lõi ---
const acBase = { sourceKind: 'AC' as const, frequencyHz: 50, corePresent: true, loadOhms: 12, shortCircuit: false, efficiency: 0.85, ledHasResistor: true };
const u1Model = stepClamped(6, 1, 0, 12, 1);
const acModel = solveAc({ ...acBase, u1V: u1Model, n1: 200, n2: 400 });
const acPanel = solveAc({ ...acBase, u1V: 7, n1: 200, n2: 400 });
check('ẢO ACS/TRF: vặn núm model U1 6→7 V thì U2 lõi = 14 V, khớp đường panel',
  near(acModel.u2V, 14) && near(acModel.u2V, acPanel.u2V) && near(acModel.i2A, acPanel.i2A));
const n2Model = cycleSteps([200, 400, 800], 400, 1);
const acCoil = solveAc({ ...acBase, u1V: 6, n1: 200, n2: n2Model });
// Đợt A2 chốt kỳ vọng (làn B cảnh báo): ca này I₁ đòi ≈9,41 A vượt
// cầu chì sơ cấp 6,0 A GIẢ ĐỊNH nên cầu chì ngắt, U₂ thật về 0,
// U₂ đòi 24 V + cảnh báo dải bàn giữ để hiển thị nguyên nhân.
check('ẢO TRF: bấm cuộn 400→800 U2 đòi 24 V, I1 đòi ≈9,41 A vượt cầu chì 6,0 A GIẢ ĐỊNH → ngắt, U2 thật 0',
  n2Model === 800 && near(acCoil.u2DemandV, 24) && near(acCoil.i1DemandA, 9.4118, 0.001)
  && acCoil.fuseTripped && acCoil.fuseReason === 'primary-overcurrent'
  && acCoil.u2V === 0 && acCoil.u2OverBenchRange);
const txModel = solveTransmission(2200, 2200, 5);
const txPanel = solveTransmission(2200, 220, 5);
check('ẢO TLN: bấm tải đổi U truyền 220→2200 V thì I/hao phí lõi đổi đúng, P gửi giữ 2200 W',
  near(txModel.currentA, 1) && near(txModel.lossW, 5) && near(txPanel.currentA, 10) && near(txPanel.lossW, 500));
const thetaModel = stepClamped(0, 6, 0, 120, 10);
const pvModel = solveSolar({ irradianceWm2: 1000, areaM2: 0.02, efficiency: 0.2, thetaDeg: thetaModel, shadeFraction: 0, loadConnected: true, shortCircuit: false });
check('ẢO PV: kéo tấm pin θ 0→60° thì P lõi = 2,00 W (cos60, GIẢ ĐỊNH)',
  thetaModel === 60 && near(pvModel.loadPowerW, 2, 1e-9));
const yawModel = stepClamped(0, 9, 0, 90, 10);
const wtbModel = solveWind({ windMps: 5, rotorDiameterM: 0.3, cp: 0.35, generatorEfficiency: 0.8, yawDeg: yawModel });
check('ẢO WTB: kéo hướng tuabin yaw 0→90° thì P lõi ≈ 0 và không quay',
  yawModel === 90 && wtbModel.electricPowerW < 1e-9 && !wtbModel.spinning);
const hydroClosed = solveHydro({ flowM3s: 0.0002, headM: 0.5, efficiency: 0.5, valveOpen: false });
const hydroOpen = solveHydro({ flowM3s: 0.0002, headM: 0.5, efficiency: 0.5, valveOpen: true });
check('ẢO HTB: bấm tay van đóng thì P = 0, mở lại P > 0 (không latch)',
  hydroClosed.powerW === 0 && hydroOpen.powerW > 0);

// --- Nguồn: panel neo cạnh + vùng bấm 7 thiết bị + viewport phân biệt kéo ---
const modal = readFileSync('src/components/modals/AcRenewableTimelineLabModal.tsx', 'utf8');
const models = readFileSync('src/three-runtime/acRenewableTimelineModels.ts', 'utf8');
const viewport = readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
check('Panel neo cạnh không phủ model: pointer-events-none ngoài, neo phải/dải dưới 55vh, thu gọn giữ mounted',
  modal.includes('pointer-events-none fixed inset-0') && modal.includes('max-h-[55vh]')
  && modal.includes('sm:w-[26rem]') && modal.includes('Thu gọn panel')
  && !modal.includes('items-center justify-center bg-black/60'));
check('Tối đa 3 nhãn nổi giữ nguyên + nhãn chưa qua cổng/GIẢ ĐỊNH/CHƯA KIỂM CHỨNG còn tại hiển thị',
  (modal.match(/rounded-full bg-/g) ?? []).length === 3
  && modal.includes('chưa qua cổng 5 trục') && modal.includes('CHƯA KIỂM CHỨNG') && modal.includes('GIẢ ĐỊNH'));
const actions = ['trf-n1', 'trf-n2', 'acs-u1', 'acs-freq', 'led-kind', 'tln-tx-voltage', 'pv-theta', 'wtb-yaw', 'htb-valve'];
check('Vùng bấm trực tiếp đủ 7 thiết bị (9 action) trên model, mỗi thiết bị 1 nhãn chữ nổi',
  actions.every((a) => models.includes(`directProxy('${a}'`))
  && (models.match(/labelSprite\(/g) ?? []).length === 9); // 8 thiết bị + định nghĩa hàm
check('Viewport: kéo bộ phận phát bước không kéo vật, bấm ngắn một bước, hover pointer',
  viewport.includes('dragStepsFromDelta') && viewport.includes('CORE_DIRECT_EVENT')
  && viewport.includes('isHoveringCoreDirect') && viewport.includes('coreDirectReleaseSteps')); // A2: tap theo ngưỡng di chuyển
// Đợt A3 thêm biến đảo cực từng LED vào lõi (trước đây lõi không có
// biến này) — check cập nhật chặt hơn: action + nút đảo cực phải có.
check('Panel nghe sự kiện áp vào state + nút bàn phím tương đương + đảo cực từng LED (A3)',
  modal.includes('useDirectControl') && modal.includes('Thao tác trực tiếp bằng bàn phím')
  && modal.includes("'led-flip-a'") && modal.includes("'led-flip-b'")
  && modal.includes('Đảo cực LED A') && modal.includes('Đảo cực LED B'));
check('Model phản hồi cùng state: yaw tuabin xoay cụm, θ pin/van/knob giữ đường cũ',
  models.includes("getObjectByName('wind_yaw')") && modal.includes('windYawDeg: yaw')
  && models.includes('solar_panel') && models.includes('valve_wheel'));

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
