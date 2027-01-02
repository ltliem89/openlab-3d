/**
 * Verify đợt A2 nâng cổng Bài 15/17 (28/12/2026): guard cầu chì/
 * dòng cực đoan §4 (latch + đặt lại), nhãn/thang động in thân §5,
 * sửa P2 làn D (tap sai hướng, hover sáng bộ phận, proxy cướp kéo,
 * nhãn TRF cứng, câu TLN, DC nối tắt, lưới f, kẹp θ pin).
 * Gọi thẳng lõi/helper; kiểm nguồn cho gắn model/panel/viewport.
 * Số ẢO; ngưỡng cầu chì GIẢ ĐỊNH MÔ HÌNH; tay/máy yếu/kiểm mắt
 * trình duyệt thật Chưa đo; neo KNTT CHƯA KIỂM CHỨNG.
 */
import { readFileSync } from 'node:fs';
import {
  ACS_FREQ_GRID_HZ, coreDirectReleaseSteps, dragStepsFromDelta, stepOnGrid,
} from '../src/domain/coreDirectControl';
import {
  buildAcTask, ledStatusVi, PRIMARY_FUSE_LIMIT_A, solveAc,
} from '../src/domain/acCore';
import {
  acsDialLabelVi, coreMotionNeedsFrame, htbTankLabelVi, tlnEndLabelVi,
  trfCoilLabelVi, wtbFanLabelVi,
} from '../src/three-runtime/acRenewableTimelineModels';
import type { SceneInstance } from '../src/domain/types';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;
const base = {
  sourceKind: 'AC' as const, frequencyHz: 50, corePresent: true,
  loadOhms: 12, shortCircuit: false, efficiency: 0.85, ledHasResistor: true,
};

// --- Guard §4: ca thường không ngắt, ca cực đoan ngắt ---
const normal = solveAc({ ...base, u1V: 6, n1: 200, n2: 400 });
check('ẢO guard ca thường U2=12V tải 12Ω: I1≈2,35A < 6,0A GIẢ ĐỊNH, không ngắt',
  near(normal.u2V, 12) && near(normal.i1A, 2.3529, 0.001)
  && !normal.fuseTripped && normal.fuseReason === null
  && PRIMARY_FUSE_LIMIT_A === 6.0);
const extreme = solveAc({ ...base, u1V: 12, n1: 200, n2: 800 });
check('ẢO guard cực đoan U2 đòi 48V tải 12Ω: I1 đòi ≈18,82A → ngắt, U2/I2/LED về 0, cảnh báo GIẢ ĐỊNH + cách đặt lại',
  near(extreme.u2DemandV, 48) && near(extreme.i1DemandA, 18.8235, 0.001)
  && extreme.fuseTripped && extreme.fuseReason === 'primary-overcurrent'
  && extreme.u2V === 0 && extreme.i2A === 0 && extreme.ledA === 0 && extreme.ledB === 0
  && extreme.warningsVi.some((w) => w.includes('GIẢ ĐỊNH MÔ HÌNH') && w.includes('đặt lại')));
const atLimit = solveAc({ ...base, u1V: 6, n1: 200, n2: 400, loadOhms: 144 / 30.6 });
const overLimit = solveAc({ ...base, u1V: 6, n1: 200, n2: 400, loadOhms: 4.6 });
check('ẢO guard biên ngưỡng: I1 đúng 6,0A không ngắt, I1 > 6,0A ngắt',
  near(atLimit.i1A, 6, 1e-9) && !atLimit.fuseTripped
  && overLimit.i1DemandA > 6 && overLimit.fuseTripped);
const openHigh = solveAc({ ...base, u1V: 12, n1: 200, n2: 800, loadOhms: null });
check('ẢO guard hở mạch U2=48V: I=0 nên không ngắt cầu chì, cảnh báo dải bàn giữ',
  near(openHigh.u2V, 48) && !openHigh.fuseTripped && openHigh.u2OverBenchRange);

// --- Guard §4: nối tắt kiểm trước nhánh DC/AC ---
const dcShort = solveAc({ ...base, sourceKind: 'DC', u1V: 6, n1: 200, n2: 400, shortCircuit: true });
const acShort = solveAc({ ...base, u1V: 6, n1: 200, n2: 400, shortCircuit: true });
const dcNormal = solveAc({ ...base, sourceKind: 'DC', u1V: 6, n1: 200, n2: 400 });
check('ẢO guard nối tắt DC: cầu chì ngắt trước nhánh DC, cả hai LED tắt, chữ trạng thái từ lõi ghi cầu chì',
  dcShort.fuseTripped && dcShort.fuseReason === 'short-circuit'
  && dcShort.ledA === 0 && dcShort.ledB === 0
  && ledStatusVi(dcShort, 'DC', 0).includes('cầu chì đã ngắt'));
check('ẢO guard nối tắt AC ngắt như cũ; DC thường LED A sáng không ngắt (hồi quy)',
  acShort.fuseTripped && acShort.ledA === 0 && acShort.ledB === 0
  && !dcNormal.fuseTripped && dcNormal.ledA === 1 && dcNormal.ledB === 0);

// --- Guard §4: latch + đặt lại thủ công ---
const latched = solveAc({ ...base, u1V: 3, n1: 200, n2: 400, fuseLatched: true });
const resetOk = solveAc({ ...base, u1V: 6, n1: 200, n2: 400, fuseLatched: false });
const resetCauseLeft = solveAc({ ...base, u1V: 6, n1: 200, n2: 400, shortCircuit: true, fuseLatched: false });
check('ẢO latch: đã ngắt thì giảm U1 vẫn chốt tắt; đặt lại khi hết nguyên nhân khôi phục; đặt lại khi còn nối tắt ngắt lại ngay',
  latched.fuseTripped && latched.fuseReason === 'latched' && latched.u2V === 0
  && latched.ledA === 0 && latched.ledB === 0
  && !resetOk.fuseTripped && near(resetOk.u2V, 12)
  && resetCauseLeft.fuseTripped && resetCauseLeft.fuseReason === 'short-circuit');
check('ẢO mẫu chấm ẩn 200 seed: mọi tổ hợp trong dải bàn, không ngắt cầu chì, đáp án khớp công thức',
  Array.from({ length: 200 }, (_, i) => buildAcTask(i * 7919 + 13)).every((t) => {
    const r = solveAc({ ...base, u1V: t.u1V, n1: t.n1, n2: t.n2, loadOhms: t.loadOhms });
    return !r.fuseTripped && !r.u2OverBenchRange
      && near(t.expectedU2V, (t.u1V * t.n2) / t.n1, 1e-9);
  }));

// --- P2: tap/kéo ngược, lưới f đối xứng ---
check('P2 tap: tap thật ≤8px = +1 bước; kéo ngược −20px chưa đủ bước thả ra = 0 (không tap sai hướng); đã phát bước = 0',
  coreDirectReleaseSteps(0, 5) === 1 && coreDirectReleaseSteps(0, 8) === 1
  && dragStepsFromDelta('acs-u1', -20, 0) === 0
  && coreDirectReleaseSteps(0, 20) === 0
  && coreDirectReleaseSteps(-1, 30) === 0 && coreDirectReleaseSteps(1, 3) === 0);
check('P2 lưới f đối xứng: 1→5→…→50 và lùi đúng đường cũ, kẹp hai đầu, từ giá trị slider lẻ tới nấc gần nhất',
  stepOnGrid(ACS_FREQ_GRID_HZ, 1, 1) === 5 && stepOnGrid(ACS_FREQ_GRID_HZ, 45, 1) === 50
  && stepOnGrid(ACS_FREQ_GRID_HZ, 50, -1) === 45 && stepOnGrid(ACS_FREQ_GRID_HZ, 5, -1) === 1
  && stepOnGrid(ACS_FREQ_GRID_HZ, 50, 3) === 50 && stepOnGrid(ACS_FREQ_GRID_HZ, 1, -2) === 1
  && stepOnGrid(ACS_FREQ_GRID_HZ, 37, 1) === 40 && stepOnGrid(ACS_FREQ_GRID_HZ, 37, -1) === 35
  && stepOnGrid(ACS_FREQ_GRID_HZ, 1, 10) === 50 && stepOnGrid(ACS_FREQ_GRID_HZ, 50, -10) === 1);

// --- Nhãn in thân động: chữ suy từ state lõi ---
check('Nhãn động TRF/ACS/TLN/WTB/HTB: số vòng 800, AC ~ không cực cố định, U hai đầu, v quạt, H/van%',
  trfCoilLabelVi('Thứ cấp', 800) === 'Thứ cấp N=800 vòng'
  && acsDialLabelVi(6, 50, false) === 'AC ~ 6 V · 50 Hz'
  && acsDialLabelVi(6, 50, true) === 'DC 6 V'
  && tlnEndLabelVi('Đầu gửi', 2200).includes('Đầu gửi')
  && tlnEndLabelVi('Đầu nhận', 2195).includes('Đầu nhận')
  && wtbFanLabelVi(8) === 'Quạt gió v=8 m/s'
  && htbTankLabelVi(0.5, true) === 'H=0,5 m · van 100%'
  && htbTankLabelVi(0.5, false).includes('van 0%'));

// --- Nguồn: model/panel/viewport gắn đúng cơ chế ---
const modal = readFileSync('src/components/modals/AcRenewableTimelineLabModal.tsx', 'utf8');
const models = readFileSync('src/three-runtime/acRenewableTimelineModels.ts', 'utf8');
const viewport = readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
check('Model: nhãn in thân đủ 6 thiết bị + cầu chì/quạt/đo gió/đồng hồ, hết nhãn cứng 200/400, vẫn 1 nhãn nổi/thiết bị',
  ['trf_n1_label', 'trf_n2_label', 'acs_dial_label', 'acs_dial_needle', 'led_a_label',
    'led_b_label', 'tln_send_label', 'tln_receive_label', 'wind_fan', 'anemometer',
    'htb_tank_label', 'fuse_tube'].every((n) => models.includes(n))
  && !models.includes('Biến áp 200/400')
  && (models.match(/labelSprite\(/g) ?? []).length === 9);
check('Model applyState đọc visual thật: trfN1/trfN2, txVoltageV/txLoadVoltageV, windSpeedMps, acIsDc; PV nghiêng đủ 120°',
  models.includes("num(v, 'trfN1'") && models.includes("num(v, 'trfN2'")
  && models.includes("num(v, 'txVoltageV'") && models.includes("num(v, 'txLoadVoltageV'")
  && models.includes("num(v, 'windSpeedMps'") && models.includes('acIsDc')
  && models.includes('Math.min(120') && !models.includes('Math.min(100, Math.max(0, num(v, \'solarThetaDeg\'))'));
const proxyDims = (action: string): number[] => {
  const m = models.match(new RegExp(`directProxy\\('${action}', ([0-9.]+), ([0-9.]+), ([0-9.]+)`));
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [];
};
const smallerThanA1 = (action: string, a1: number[]) => {
  const d = proxyDims(action);
  return d.length === 3 && d.every((x, i) => x <= a1[i]) && d.some((x, i) => x < a1[i]);
};
check('P2 proxy thu gọn quanh bộ phận (LED/PV/WTB/TLN nhỏ hơn đợt A1, thân vật kéo được)',
  smallerThanA1('led-kind', [0.09, 0.06, 0.06])
  && smallerThanA1('pv-theta', [0.23, 0.05, 0.17])
  && smallerThanA1('wtb-yaw', [0.16, 0.16, 0.16])
  && smallerThanA1('tln-tx-voltage', [0.14, 0.09, 0.11]));
// Đợt A3 (P2-1 làn D) chốt phía mắc LED: mắc trực tiếp đầu ra nguồn
// thay nhãn "phía thứ cấp" mâu thuẫn ca DC — check chặt hơn: chữ mới
// phải có và chữ cũ phải vắng ở cả panel lẫn model.
check('Panel: latch + nút đặt lại + ngưỡng GIẢ ĐỊNH tại hiển thị + LED mắc trực tiếp nguồn (A3) + hết câu TLN mâu thuẫn + lưới f + action mới',
  modal.includes('fuseLatched') && modal.includes('Đặt lại/thay cầu chì')
  && modal.includes('GIẢ ĐỊNH MÔ HÌNH') && modal.includes('LED mắc trực tiếp đầu ra nguồn')
  && !modal.includes('mắc phía thứ cấp')
  && models.includes('Mắc trực tiếp nguồn') && !models.includes('Phía thứ cấp')
  && !modal.includes('không thao tác trên bàn')
  && modal.includes('stepOnGrid(ACS_FREQ_GRID_HZ')
  && modal.includes("'fuse-reset'") && modal.includes("'wtb-wind'")
  && models.includes("directProxy('fuse-reset'") && models.includes("directProxy('wtb-wind'"));
check('Viewport: hover sáng bộ phận thật + khôi phục emissive, tap theo di chuyển tối đa',
  viewport.includes('setCoreDirectHover') && viewport.includes('coreDirectHighlight')
  && viewport.includes('coreDirectMaxMovePx') && viewport.includes('coreDirectReleaseSteps')
  && models.includes('coreDirectHighlight'));
check('Tối đa 3 nhãn nổi panel giữ nguyên + nhãn chưa qua cổng/GIẢ ĐỊNH/CHƯA KIỂM CHỨNG còn tại hiển thị',
  (modal.match(/rounded-full bg-/g) ?? []).length === 3
  && modal.includes('chưa qua cổng 5 trục') && modal.includes('CHƯA KIỂM CHỨNG'));

// --- Cổng dừng khung với quạt gió ---
const inst = (state: Record<string, unknown>): SceneInstance => ({
  instanceId: 'test-wtb', assetId: 'OL3D-EQP-WTB-0001', assetVersion: '0.1.0',
  parentZone: 'bench-main',
  transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  visible: true, locked: false, labelVisible: false,
  instanceState: state as SceneInstance['instanceState'],
});
check('Cổng khung WTB: quạt v>0 giữ khung (chuyển động thật), v=0 + rotor dừng thì dừng hẳn',
  coreMotionNeedsFrame(inst({ coreVisualState: { windSpinning: false, windSpeedMps: 5 } }), 'wind-turbine')
  && !coreMotionNeedsFrame(inst({ coreVisualState: { windSpinning: false, windSpeedMps: 0 } }), 'wind-turbine'));

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
