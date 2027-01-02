/**
 * Verify đợt A3 nâng cổng Bài 15/17 (28/12/2026): PV U/I điểm làm
 * việc + MPPT lõi quét thật + GIẢ ĐỊNH cosθ (PV/WTB) + ω GIẢ ĐỊNH,
 * LED chốt mắc trực tiếp nguồn + đảo cực từng LED (P2-1 làn D),
 * TLN 5 nấc U + biến R dây, HTB mức van trung gian trong lõi.
 * Đối chiếu số tay tính làn B (DO-NANG-CONG-DOT3-CHUAN-BI): dung sai
 * lõi ≤0,1%, trạng thái rời rạc khớp tuyệt đối. Số ẢO; tay/máy yếu/
 * kiểm mắt trình duyệt thật Chưa đo; neo KNTT CHƯA KIỂM CHỨNG.
 * Không tuyên bố đạt cổng — làn D chấm lại.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  TLN_LINE_OHMS_GRID, TLN_TX_VOLTAGE_GRID_V, stepClamped, stepOnGrid,
} from '../src/domain/coreDirectControl';
import { ledStatusVi, solveAc, solveTransmission } from '../src/domain/acCore';
import {
  SOLAR_MPPT_SCAN_STEP_V, SOLAR_VOC_V, solveHydro, solveSolar, solveWind,
} from '../src/domain/renewableCore';
import {
  coreMotionNeedsFrame, htbTankLabelVi, ledPolarityLabelVi,
  pvOperatingLabelVi, stepCoreMotionFrame, tlnEndLabelVi, tlnLineLabelVi, wtbCosLabelVi,
} from '../src/three-runtime/acRenewableTimelineModels';
import type { SceneInstance } from '../src/domain/types';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
};
/** Dung sai lõi làn B: tương đối ≤0,1% (kỳ vọng 0: tuyệt đối ≤1e-9). */
const nearB = (a: number, b: number) =>
  b === 0 ? Math.abs(a) <= 1e-9 : Math.abs(a - b) <= Math.abs(b) * 0.001;

// --- PV: điểm làm việc U/I + MPPT lõi quét (làn B §1–§2) ---
const pv = (thetaDeg: number, extra: object = {}) => solveSolar({
  irradianceWm2: 1000, areaM2: 0.02, efficiency: 0.2, thetaDeg,
  shadeFraction: 0, loadConnected: true, shortCircuit: false, ...extra,
});
const pv0 = pv(0), pv30 = pv(30), pv45 = pv(45), pv60 = pv(60);
check('ẢO A3-PV1/2/3 trần + điểm MPPT: θ=0° Pmax=4,00W Ump=5,00V Imp=0,800A; θ=30° 3,464W/0,693A; θ=45° 2,828W; θ=60° 2,00W/0,400A; U·I=P lõi',
  nearB(pv0.pmaxW, 4) && nearB(pv0.uMpV, 5) && nearB(pv0.iMpA, 0.8)
  && nearB(pv30.pmaxW, 3.464) && nearB(pv30.iMpA, 0.693)
  && nearB(pv45.pmaxW, 2.828)
  && nearB(pv60.pmaxW, 2) && nearB(pv60.iMpA, 0.4)
  && [pv0, pv30, pv45, pv60].every((r) =>
    nearB(r.operatingVoltageV * r.operatingCurrentA, r.loadPowerW)
    && r.loadPowerW <= r.pmaxW + 1e-9 && nearB(r.pmaxW, r.maxPowerW))
  && SOLAR_VOC_V === 10 && SOLAR_MPPT_SCAN_STEP_V === 0.01);
const pv90 = pv(90), pv120 = pv(120), pvG0 = pv(0, { irradianceWm2: 0 });
const pv750 = pv(60, { irradianceWm2: 750 });
check('ẢO A3-PV4/5/6/7 biên: θ=90°/120°/G=0 → P=I=0, cosθ kẹp 0, tỉ số MPPT null (hiển thị —); G=750 θ=60° Pmax=1,50W',
  pv90.loadPowerW <= 1e-9 && pv90.operatingCurrentA <= 1e-9
  && Number.isFinite(pv90.operatingVoltageV) && pv90.mpptRatio === null
  && pv120.pmaxW === 0 && pv120.cosThetaFactor === 0 && pv120.mpptRatio === null
  && pvG0.pmaxW === 0 && pvG0.operatingCurrentA === 0
  && nearB(pv750.pmaxW, 1.5));
// Ca oracle mới làn B §4 (G=850) + sửa P2 A3: Pmax=0 thì U_mp/I_mp
// lõi hữu hạn 0 nhưng panel hiện "—" (check nguồn ở cuối file).
const pv850 = (thetaDeg: number) => solveSolar({
  irradianceWm2: 850, areaM2: 0.02, efficiency: 0.2, thetaDeg,
  shadeFraction: 0, loadConnected: true, shortCircuit: false,
});
check('ẢO oracle PV G=850: θ=20° Pmax=3,195W U_mp=5,00V I_mp=0,639A; 40° 2,605W/0,521A; 75° 0,880W/0,176A; Pmax=0 (θ=90°/G=0) U_mp/I_mp lõi 0 hữu hạn chờ hiển thị —',
  nearB(pv850(20).pmaxW, 3.195) && nearB(pv850(20).uMpV, 5)
  && nearB(pv850(20).iMpA, 0.639)
  && nearB(pv850(40).pmaxW, 2.605) && nearB(pv850(40).iMpA, 0.521)
  && nearB(pv850(75).pmaxW, 0.88) && nearB(pv850(75).iMpA, 0.176)
  && pv90.pmaxW === 0 && pv90.uMpV === 0 && pv90.iMpA === 0
  && pvG0.pmaxW === 0 && pvG0.uMpV === 0 && pvG0.iMpA === 0);
const pvOpen = pv(0, { loadConnected: false });
const pvShort = pv(0, { shortCircuit: true });
check('ẢO A3-PV8 hở/ngắn mạch: hở U=Voc=10V I=0 P=0; ngắn U=0 I=Isc=1,60A P=0 (trần 4W không phải P luôn đạt)',
  pvOpen.operatingVoltageV === 10 && pvOpen.operatingCurrentA === 0 && pvOpen.loadPowerW === 0
  && pvShort.operatingVoltageV === 0 && nearB(pvShort.operatingCurrentA, 1.6)
  && pvShort.loadPowerW === 0 && nearB(pvShort.pmaxW, 4));
const pvU25 = pv(0, { operatingVoltageV: 2.5 });
const pvU75 = pv(0, { operatingVoltageV: 7.5 });
const pvU0 = pv(0, { operatingVoltageV: 0 });
const pvU10 = pv(0, { operatingVoltageV: 10 });
check('ẢO A3-M1/M2/M3 lệch MPPT: U=2,5V và 7,5V đều P=3,00W (75% Pmax), U=0/10V P=0, mặc định U=5V đạt 100% Pmax',
  nearB(pvU25.loadPowerW, 3) && nearB(pvU25.operatingCurrentA, 1.2)
  && nearB(pvU75.loadPowerW, 3) && nearB(pvU75.operatingCurrentA, 0.4)
  && pvU0.loadPowerW === 0 && pvU10.loadPowerW === 0
  && nearB(pvU25.mpptRatio ?? -1, 0.75) && nearB(pv0.mpptRatio ?? -1, 1)
  && pvU25.loadPowerW < pv0.pmaxW && pvU75.loadPowerW < pv0.pmaxW);

// --- WTB cosθ + ω GIẢ ĐỊNH (làn B §3) ---
const wtb = (yawDeg: number, windMps = 5) => solveWind({
  windMps, rotorDiameterM: 0.3, cp: 0.35, generatorEfficiency: 0.8, yawDeg,
});
const w0 = wtb(0), w30 = wtb(30), w45 = wtb(45), w60 = wtb(60);
check('ẢO cosθ WTB v=5: θ=0° P=1,515W cos=1; 30° 1,312W; 45° 1,071W; 60° 0,758W đúng nửa; ω sàn ≥2 khi quay',
  nearB(w0.electricPowerW, 1.515) && nearB(w0.cosThetaFactor, 1)
  && nearB(w30.electricPowerW, 1.312) && nearB(w45.electricPowerW, 1.071)
  && nearB(w60.electricPowerW, 0.758)
  && Math.abs(w60.electricPowerW / w0.electricPowerW - 0.5) <= 0.001
  && w0.spinning && w0.omegaRadS >= 2);
const w89 = wtb(89), w90 = wtb(90), wCalm = wtb(0, 0);
check('ẢO cosθ WTB biên: θ=89° P=0,02645W cos≈0,0175 dưới ngưỡng cosθ>0,05 khai báo → không quay ω=0; θ=90°/v=0 P=0 ω=0 không áp sàn',
  nearB(w89.electricPowerW, 0.02645) && Math.abs(w89.cosThetaFactor - 0.01745) <= 0.005
  && !w89.spinning && w89.omegaRadS === 0
  && w90.electricPowerW <= 1e-9 && !w90.spinning && w90.omegaRadS === 0
  && w90.cosThetaFactor === 0
  && wCalm.electricPowerW === 0 && !wCalm.spinning && wCalm.omegaRadS === 0);

// --- LED: chốt mắc trực tiếp nguồn + đảo cực từng LED (P2-1) ---
const acBase = {
  frequencyHz: 50, corePresent: true, loadOhms: 12,
  shortCircuit: false, efficiency: 0.85, ledHasResistor: true,
};
const dcLed = (extra: object = {}) => solveAc({
  ...acBase, sourceKind: 'DC', u1V: 6, n1: 200, n2: 400, ...extra,
});
const dcDefault = dcLed();
const dcFlipA = dcLed({ ledAFlipped: true });
const dcFlipB = dcLed({ ledBFlipped: true });
const dcFlipBoth = dcLed({ ledAFlipped: true, ledBFlipped: true });
check('ẢO LED DC mắc trực tiếp nguồn: mặc định A sáng B tắt (U2=0); đảo A cả hai tắt+chữ ngược; đảo B cả hai sáng; đảo cả hai B sáng A tắt',
  dcDefault.u2V === 0 && dcDefault.ledA === 1 && dcDefault.ledB === 0
  && dcDefault.ledOrientationA === 1 && dcDefault.ledOrientationB === -1
  && dcFlipA.ledA === 0 && dcFlipA.ledB === 0
  && ledStatusVi(dcFlipA, 'DC', 0).includes('mắc ngược')
  && dcFlipB.ledA === 1 && dcFlipB.ledB === 1
  && ledStatusVi(dcFlipB, 'DC', 0).includes('cùng chiều')
  && dcFlipBoth.ledA === 0 && dcFlipBoth.ledB === 1
  && ledStatusVi(dcFlipBoth, 'DC', 0).includes('LED B sáng'));
const acLed = (extra: object = {}) => solveAc({
  ...acBase, sourceKind: 'AC', u1V: 6, n1: 200, n2: 400, frequencyHz: 5, ...extra,
});
const acDefault = acLed();
const acSame = acLed({ ledBFlipped: true });
const acOpen = acLed({ loadOhms: null });
check('ẢO LED AC: mặc định ngược chiều sáng luân phiên; đảo B cùng chiều sáng tắt cùng nhịp; thứ cấp hở mạch LED vẫn sáng',
  acDefault.ledA === 1 && acDefault.ledB === 1
  && ledStatusVi(acDefault, 'AC', 5).includes('luân phiên')
  && acSame.ledOrientationA === acSame.ledOrientationB
  && ledStatusVi(acSame, 'AC', 5).includes('cùng nhịp')
  && acOpen.i2A === 0 && acOpen.ledA === 1 && acOpen.ledB === 1);
const dcShort3 = dcLed({ shortCircuit: true });
const acShort3 = acLed({ shortCircuit: true });
const latched3 = dcLed({ fuseLatched: true });
check('ẢO LED guard nhất quán DC/AC: nối tắt cả hai nguồn cầu chì ngắt LED tắt; latch giữ tắt; nhãn cực đảo theo LED',
  dcShort3.fuseTripped && dcShort3.ledA === 0 && dcShort3.ledB === 0
  && acShort3.fuseTripped && acShort3.ledA === 0 && acShort3.ledB === 0
  && latched3.fuseTripped && latched3.ledA === 0 && latched3.ledB === 0
  && ledPolarityLabelVi('A', false) === 'LED A + −'
  && ledPolarityLabelVi('A', true) === 'LED A − +'
  && ledPolarityLabelVi('B', false) === 'LED B − +'
  && ledPolarityLabelVi('B', true) === 'LED B + −');

// --- TLN: 5 nấc U + biến R dây trong lõi ---
// Sửa P2 A3 (28/12): bấm vượt nấc biên KẸP tại biên, không quay
// vòng (oracle A3-TLN5/F1 làn B) — check cũ khẳng định quay vòng
// đã thay bằng khẳng định kẹp chặt hơn, không nới.
check('TLN lưới nấc kẹp biên: U 110→220→440→1100→2200, R 1→2→5→10→20; vượt biên trên/dưới và bước nhảy lớn đều kẹp, không quay vòng',
  TLN_TX_VOLTAGE_GRID_V.length === 5 && TLN_LINE_OHMS_GRID.length === 5
  && stepOnGrid(TLN_TX_VOLTAGE_GRID_V, 220, 1) === 440
  && stepOnGrid(TLN_TX_VOLTAGE_GRID_V, 440, -1) === 220
  && stepOnGrid(TLN_TX_VOLTAGE_GRID_V, 2200, 1) === 2200
  && stepOnGrid(TLN_TX_VOLTAGE_GRID_V, 110, -1) === 110
  && stepOnGrid(TLN_TX_VOLTAGE_GRID_V, 1100, 5) === 2200
  && stepOnGrid(TLN_TX_VOLTAGE_GRID_V, 220, -5) === 110
  && stepOnGrid(TLN_LINE_OHMS_GRID, 5, 1) === 10
  && stepOnGrid(TLN_LINE_OHMS_GRID, 20, 1) === 20
  && stepOnGrid(TLN_LINE_OHMS_GRID, 1, -1) === 1
  && stepOnGrid(TLN_LINE_OHMS_GRID, 10, 9) === 20);
const tx440 = solveTransmission(2200, 440, 5);
const txR10 = solveTransmission(2200, 220, 10);
const txBad = solveTransmission(2200, 110, 20);
check('ẢO TLN số lõi: 440V/R5 I=5A hao125W U_tải415V P_tải2075W; 220V/R10 hao1000W; 110V/R20 vô lí bị chặn',
  nearB(tx440.currentA, 5) && nearB(tx440.lossW, 125)
  && nearB(tx440.loadVoltageV, 415) && nearB(tx440.loadPowerW, 2075)
  && nearB(txR10.lossW, 1000) && nearB(txR10.loadVoltageV, 120)
  && txBad.invalid && txBad.warningVi !== null
  && tlnLineLabelVi(10) === 'R dây=10 Ω · bấm đổi R');
// Ca oracle mới làn B (DOI-CHIEU §2 + F4): bảng P_gửi=3 000 W R=3 Ω,
// biên P=0/R=0, ca vô lí U=90 V không in số âm ở nhãn đầu nhận.
const txOracle = [300, 600, 1200, 3000, 6000].map((u) => solveTransmission(3000, u, 3));
const txP0 = solveTransmission(0, 600, 3);
const txR0 = solveTransmission(3000, 600, 0);
const txInvalid90 = solveTransmission(3000, 90, 3);
check('ẢO oracle TLN P=3000W R=3Ω: U 300/600/1200/3000/6000V hao 300/75/18,75/3/0,75W U_tải 270/585/1192,5/2997/5998,5V; gấp đôi U hao còn 1/4',
  txOracle.every((r, i) => nearB(r.lossW, [300, 75, 18.75, 3, 0.75][i])
    && nearB(r.loadVoltageV, [270, 585, 1192.5, 2997, 5998.5][i])
    && nearB(r.loadPowerW + r.lossW, 3000) && !r.invalid)
  && nearB(txOracle[1].lossW / txOracle[0].lossW, 0.25));
check('ẢO oracle TLN biên: P_gửi=0 U=600V hợp lệ I=hao=P_tải=0 U_tải=600V không cảnh báo; R=0 hao 0 U_tải=U; U=90V vô lí nhãn đầu nhận hiện — thay số âm',
  !txP0.invalid && txP0.warningVi === null && txP0.currentA === 0
  && txP0.lossW === 0 && txP0.loadVoltageV === 600 && txP0.loadPowerW === 0
  && !solveTransmission(0, 600, 20).invalid
  && !txR0.invalid && txR0.lossW === 0 && txR0.loadVoltageV === 600
  && txR0.loadPowerW === 3000
  && txInvalid90.invalid && txInvalid90.loadVoltageV < 0
  && tlnEndLabelVi('Đầu nhận', null) === 'Đầu nhận —'
  && tlnEndLabelVi('Đầu nhận', txInvalid90.loadVoltageV) === 'Đầu nhận —'
  && tlnEndLabelVi('Đầu nhận', 585) === 'Đầu nhận 585 V');

// --- HTB: mức van trung gian trong lõi ---
const hydro = (valveOpenFraction: number) => solveHydro({
  flowM3s: 2e-4, headM: 0.5, efficiency: 0.5, valveOpenFraction,
});
const h100 = hydro(1), h50 = hydro(0.5), h25 = hydro(0.25), h0 = hydro(0);
check('ẢO HTB van trung gian: 100% P=0,490W; 50% Q_eff nửa P=0,245W; 25% P=0,1226W; 0% P=ω=0; kẹp mức mở ngoài [0,1]',
  nearB(h100.powerW, 0.49033) && nearB(h50.powerW, 0.24517)
  && nearB(h50.effectiveFlowM3s, 1e-4) && nearB(h25.powerW, 0.12258)
  && h0.powerW === 0 && h0.omegaRadS === 0 && h50.omegaRadS > 0
  && hydro(1.5).valveOpenFraction === 1 && hydro(-0.2).valveOpenFraction === 0
  && solveHydro({ flowM3s: 2e-4, headM: 0.5, efficiency: 0.5, valveOpen: true }).powerW === h100.powerW
  && stepClamped(100, 1, 0, 100, 25) === 100 && stepClamped(50, -1, 0, 100, 25) === 25
  && htbTankLabelVi(0.5, 0.5) === 'H=0,5 m · van 50%'
  && htbTankLabelVi(0.5, true) === 'H=0,5 m · van 100%');

// --- Nhãn động PV/WTB + pha LED cùng chiều trên model ---
check('Nhãn động: U/I pin 2/3 số thập phân, cosθ gió kèm GIẢ ĐỊNH, kẹp 0 khi θ>90°',
  pvOperatingLabelVi(5, 0.8) === 'U=5,00 V · I=0,800 A'
  && pvOperatingLabelVi(2.5, 1.2) === 'U=2,50 V · I=1,200 A'
  && wtbCosLabelVi(0.5) === 'cosθ=0,50 GIẢ ĐỊNH'
  && wtbCosLabelVi(0) === 'cosθ=0,00 GIẢ ĐỊNH');
const inst = (state: Record<string, unknown>): SceneInstance => ({
  instanceId: 'test-a3', assetId: 'OL3D-EQP-LED-0001', assetVersion: '0.1.0',
  parentZone: 'bench-main',
  transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  visible: true, locked: false, labelVisible: false,
  instanceState: state as SceneInstance['instanceState'],
});
{
  const realNow = Date.now;
  let fakeNow = 2_000_000;
  Date.now = () => fakeNow;
  try {
    const root = new THREE.Group();
    for (const name of ['led_1', 'led_2']) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.01),
        new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0 }));
      m.name = name; root.add(m);
    }
    const samePhase = inst({
      coreVisualState: {
        ledA: 1, ledB: 1, ledAlternating: true, ledFreqHz: 1,
        ledPhaseA: 1, ledPhaseB: 1,
      },
    });
    fakeNow = 250; // nửa chu kì dương: cả hai cùng sáng
    stepCoreMotionFrame(root, samePhase, 'anti-parallel-led-pair');
    const aOn = (root.getObjectByName('led_1') as THREE.Mesh).material as THREE.MeshStandardMaterial;
    const bOn = (root.getObjectByName('led_2') as THREE.Mesh).material as THREE.MeshStandardMaterial;
    const bothOn = aOn.emissiveIntensity > 2 && bOn.emissiveIntensity > 2;
    fakeNow = 750; // nửa chu kì âm: cả hai cùng tắt
    stepCoreMotionFrame(root, samePhase, 'anti-parallel-led-pair');
    check('Model LED cùng chiều: hai LED sáng/tắt cùng nhịp theo pha lõi; cổng khung HTB P>0 giữ, P=0 dừng',
      bothOn && aOn.emissiveIntensity < 0.2 && bOn.emissiveIntensity < 0.2
      && coreMotionNeedsFrame(inst({ coreVisualState: { hydroPowerW: h50.powerW } }), 'hydro-turbine')
      && !coreMotionNeedsFrame(inst({ coreVisualState: { hydroPowerW: 0 } }), 'hydro-turbine'));
  } finally {
    Date.now = realNow;
  }
}

// --- Nguồn: panel/model gắn cơ chế + nhãn GIẢ ĐỊNH tại hiển thị ---
const modal = readFileSync('src/components/modals/AcRenewableTimelineLabModal.tsx', 'utf8');
const models = readFileSync('src/three-runtime/acRenewableTimelineModels.ts', 'utf8');
check('Panel PV/WTB: U/I điểm làm việc + MPPT lõi quét + cosθ GIẢ ĐỊNH định nghĩa θ + ω GIẢ ĐỊNH ngưỡng spinning',
  modal.includes('U điểm làm việc') && modal.includes('MPPT — lõi quét')
  && modal.includes('cosθ') && modal.includes('GIẢ ĐỊNH MÔ HÌNH')
  && modal.includes('góc giữa tia nắng và pháp tuyến')
  && modal.includes('góc lệch hướng gió')
  && modal.includes('ω rotor') && modal.includes('cosθ &gt; 0,05')
  && modal.includes("'pv-load-u'"));
check('Panel P2 A3: TLN stepOnGrid kẹp biên (không cycleSteps TLN) + vô lí hiện — thay U_tải/P_tải âm + PV Pmax=0 hiện U_mp/I_mp — và khóa nút MPPT',
  modal.includes("stepOnGrid(TLN_TX_VOLTAGE_GRID_V")
  && modal.includes("stepOnGrid(TLN_LINE_OHMS_GRID")
  && !modal.includes('cycleSteps(TLN_')
  && modal.includes("tx.invalid ? '—'")
  && modal.includes('txInvalid: tx.invalid')
  && models.includes("v.txInvalid === true ? null")
  && modal.includes("solar.pmaxW > 0 ? `${fmt(solar.uMpV)} V` : '—'")
  && modal.includes("solar.pmaxW > 0 ? `${fmt(solar.iMpA, 3)} A` : '—'")
  && modal.includes('disabled={solar.pmaxW === 0}'));
check('Panel LED/TLN/HTB: đảo cực từng LED + mắc trực tiếp nguồn + lưới U/R + van % GIẢ ĐỊNH lưu lượng/ω',
  modal.includes("'led-flip-a'") && modal.includes("'led-flip-b'")
  && modal.includes('LED mắc trực tiếp đầu ra nguồn')
  && !modal.includes('mắc phía thứ cấp')
  && modal.includes('TLN_TX_VOLTAGE_GRID_V') && modal.includes('TLN_LINE_OHMS_GRID')
  && modal.includes("'tln-line-r'")
  && modal.includes('Mức mở van') && modal.includes('valveOpenFraction')
  && modal.includes('ω bánh công tác'));
check('Model: proxy đảo LED/R dây/U pin + nhãn động cực/U-I/cosθ/R/van%, vẫn 1 nhãn nổi/thiết bị',
  ['led-flip-a', 'led-flip-b', 'tln-line-r', 'pv-load-u'].every(
    (a) => models.includes(`directProxy('${a}'`))
  && ['led_a_label', 'pv_op_label', 'wtb_cos_label', 'tln_r_label', 'htb_tank_label']
    .every((n) => models.includes(n))
  && models.includes('Mắc trực tiếp nguồn') && !models.includes('Phía thứ cấp')
  && (models.match(/labelSprite\(/g) ?? []).length === 9);
check('Tối đa 3 nhãn nổi panel giữ nguyên + nhãn chưa qua cổng/GIẢ ĐỊNH/CHƯA KIỂM CHỨNG còn tại hiển thị',
  (modal.match(/rounded-full bg-/g) ?? []).length === 3
  && modal.includes('chưa qua cổng 5 trục') && modal.includes('CHƯA KIỂM CHỨNG'));

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
