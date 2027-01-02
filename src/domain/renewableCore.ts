/**
 * Bài 17 KHTN 9 — lõi năng lượng tái tạo một nguồn (27/12/2026).
 * Pin mặt trời / tuabin gió / thủy điện nhỏ ở mức bàn thí nghiệm.
 * η pin 0,20 là GIẢ ĐỊNH khớp khoảng module thực tế (~21% trung vị
 * LBNL dữ liệu 2024 qua tổng hợp thứ cấp — CHƯA KIỂM CHỨNG bản gốc);
 * Cp, η máy, tốc độ khởi động/cắt: GIẢ ĐỊNH mô hình bàn. Chưa đo.
 * Neo KNTT CHƯA KIỂM CHỨNG sách in.
 */
export const BETZ_LIMIT = 16 / 27;
export const G_MPS2 = 9.80665;

/** Điện áp hở mạch của đường I–V tuyến tính — GIẢ ĐỊNH MÔ HÌNH đợt
 *  A3 (làn B tham chiếu): I(U) = I_sc·(1 − U/V_oc), I_sc suy từ
 *  P_trần = η·G·A·max(cosθ,0)·(1−che) sao cho điểm cực đại của
 *  đường I–V đúng bằng P_trần. θ là góc giữa tia nắng và pháp tuyến
 *  panel; hệ số cosθ kẹp 0 khi θ ≥ 90° (GIẢ ĐỊNH tại hiển thị). */
export const SOLAR_VOC_V = 10;
/** Bước quét tìm điểm công suất cực đại (MPPT) trong lõi, V. */
export const SOLAR_MPPT_SCAN_STEP_V = 0.01;

export interface SolarResult {
  incidentW: number; maxPowerW: number; loadPowerW: number; lossW: number;
  /** Hệ số cosθ đã kẹp ≥ 0 đang nhân vào P (GIẢ ĐỊNH MÔ HÌNH). */
  cosThetaFactor: number;
  /** Điểm làm việc từ lõi: U (V), I (A), P = U·I = loadPowerW. */
  operatingVoltageV: number; operatingCurrentA: number;
  /** Điểm cực đại lõi QUÉT thật trên đường I–V (MPPT): Pmax/U_mp/I_mp. */
  pmaxW: number; uMpV: number; iMpA: number;
  vocV: number; iscA: number;
  /** P/Pmax (0..1); null khi Pmax = 0 (hiển thị "—", không NaN/100%). */
  mpptRatio: number | null;
  warningsVi: string[];
}
export function solveSolar(opts: {
  irradianceWm2: number; areaM2: number; efficiency: number;
  thetaDeg: number; shadeFraction: number; loadConnected: boolean; shortCircuit: boolean;
  /** Điện áp điểm làm việc học sinh chỉnh (V, 0..V_oc); mặc định
   *  V_oc/2 — điểm cực đại của đường I–V tuyến tính GIẢ ĐỊNH. */
  operatingVoltageV?: number;
}): SolarResult {
  const warningsVi: string[] = [];
  let eta = opts.efficiency;
  if (eta > 1) { warningsVi.push('Hiệu suất pin không thể vượt 100% — lõi đã chặn η ≤ 1.'); eta = 1; }
  const cosRaw = Math.cos((opts.thetaDeg * Math.PI) / 180);
  const cosThetaFactor = cosRaw < 1e-12 ? 0 : cosRaw; // θ=90° đúng 0, không dư số thực
  if (opts.thetaDeg >= 90) warningsVi.push('Pin quay lưng về sáng (θ ≥ 90°): hệ số cosθ kẹp 0, công suất bằng 0 — chỉnh lại góc nghiêng/hướng.');
  const shade = Math.min(1, Math.max(0, opts.shadeFraction));
  if (shade > 0 && shade < 1) warningsVi.push('Che bóng một phần: công suất sụt theo tỉ lệ che (GIẢ ĐỊNH đơn giản hóa; thực tế phi tuyến).');
  if (shade >= 1) warningsVi.push('Che toàn bộ tấm pin: không còn ánh sáng tới, P = 0.');
  const incident = Math.max(0, opts.irradianceWm2) * Math.max(0, opts.areaM2) * cosThetaFactor * (1 - shade);
  const maxPower = eta * incident;
  // Đường I–V tuyến tính GIẢ ĐỊNH: I_sc = 4·P_trần/V_oc để cực đại
  // U_mp·I_mp (U_mp = V_oc/2, I_mp = I_sc/2) đúng bằng P_trần.
  const iscA = (4 * maxPower) / SOLAR_VOC_V;
  const currentAt = (uV: number) => iscA * Math.max(0, 1 - uV / SOLAR_VOC_V);
  // MPPT thật trong lõi: quét U toàn dải [0, V_oc] bước khai báo,
  // lấy điểm P lớn nhất — không ghi nhãn MPPT nếu không quét này.
  let pmaxW = 0, uMpV = 0, iMpA = 0;
  const scanSteps = Math.round(SOLAR_VOC_V / SOLAR_MPPT_SCAN_STEP_V);
  for (let s = 0; s <= scanSteps; s++) {
    const u = s * SOLAR_MPPT_SCAN_STEP_V;
    const i = currentAt(u);
    if (u * i > pmaxW) { pmaxW = u * i; uMpV = u; iMpA = i; }
  }
  let operatingVoltageV = Math.min(SOLAR_VOC_V, Math.max(0, opts.operatingVoltageV ?? SOLAR_VOC_V / 2));
  let operatingCurrentA = currentAt(operatingVoltageV);
  if (!opts.loadConnected) {
    // Hở mạch: I = 0, điện áp đầu cực dâng tới V_oc (0 khi không sáng).
    operatingCurrentA = 0;
    operatingVoltageV = iscA > 0 ? SOLAR_VOC_V : 0;
    warningsVi.push('Hở mạch: có điện áp hở nhưng I = 0 nên P tải = 0 — cần nối tải phù hợp, pin không hỏng.');
  }
  if (opts.shortCircuit) {
    operatingVoltageV = 0;
    operatingCurrentA = iscA;
    warningsVi.push('Nối tắt pin: U ≈ 0 nên P tải ≈ 0 dù có sáng.');
  }
  const loadPower = operatingVoltageV * operatingCurrentA;
  return {
    incidentW: incident, maxPowerW: maxPower, loadPowerW: loadPower,
    lossW: incident - loadPower, cosThetaFactor,
    operatingVoltageV, operatingCurrentA,
    pmaxW, uMpV, iMpA, vocV: SOLAR_VOC_V, iscA,
    mpptRatio: pmaxW > 0 ? Math.min(1, loadPower / pmaxW) : null,
    warningsVi,
  };
}

export interface WindResult {
  sweptAreaM2: number; windPowerW: number; electricPowerW: number;
  spinning: boolean;
  /** Hệ số cosθ đã kẹp ≥ 0 (θ = góc lệch hướng gió) — GIẢ ĐỊNH MÔ
   *  HÌNH ghi tại hiển thị cạnh P; θ ≥ 90° hệ số 0, không P âm. */
  cosThetaFactor: number;
  /** ω rotor hiển thị — GIẢ ĐỊNH theo P (sàn 2 rad/s khi lõi báo
   *  spinning, trần 14 rad/s); spinning=false thì ω = 0 đúng, không
   *  áp sàn. Ngưỡng spinning: v ≥ 2 m/s và cosθ > 0,05 (GIẢ ĐỊNH). */
  omegaRadS: number;
  warningsVi: string[];
}
/** Tốc độ khởi động/cắt GIẢ ĐỊNH của mô hình bàn, không phải thông số tuabin thật nói chung. */
export const WIND_CUT_IN_MPS = 2;
export const WIND_CUT_OUT_MPS = 12;
export function solveWind(opts: {
  windMps: number; rotorDiameterM: number; cp: number; generatorEfficiency: number; yawDeg: number;
}): WindResult {
  const warningsVi: string[] = [];
  let cp = opts.cp;
  if (cp > BETZ_LIMIT) { warningsVi.push('Cp không thể vượt giới hạn Betz 16/27 ≈ 0,593 — lõi đã chặn.'); cp = BETZ_LIMIT; }
  let eta = opts.generatorEfficiency;
  if (eta > 1) { warningsVi.push('Hiệu suất máy phát không thể vượt 100% — lõi đã chặn.'); eta = 1; }
  const area = (Math.PI * opts.rotorDiameterM ** 2) / 4;
  const yawCosRaw = Math.cos((opts.yawDeg * Math.PI) / 180);
  const yawFactor = yawCosRaw < 1e-12 ? 0 : yawCosRaw; // θ=90° đúng 0
  if (opts.yawDeg >= 80) warningsVi.push('Tuabin lệch hướng gió gần 90°: diện tích hứng hiệu dụng gần 0, gần như không quay.');
  const v = Math.max(0, opts.windMps);
  const windPower = 0.5 * 1.225 * area * v ** 3 * yawFactor; // ρ=1,225 kg/m³ GIẢ ĐỊNH chuẩn mực nước biển
  let electric = cp * eta * windPower;
  let spinning = v >= WIND_CUT_IN_MPS && yawFactor > 0.05;
  if (v < WIND_CUT_IN_MPS) { electric = 0; spinning = false; warningsVi.push(`Gió dưới tốc độ khởi động của mô hình (${WIND_CUT_IN_MPS} m/s, GIẢ ĐỊNH): tuabin chưa phát điện.`); }
  if (v > WIND_CUT_OUT_MPS) {
    const capped = cp * eta * 0.5 * 1.225 * area * WIND_CUT_OUT_MPS ** 3 * yawFactor;
    electric = capped;
    warningsVi.push(`Gió vượt giới hạn mô hình (${WIND_CUT_OUT_MPS} m/s, GIẢ ĐỊNH): phanh bảo vệ giới hạn công suất, không quay nhanh vô hạn.`);
  }
  const omegaRadS = spinning ? Math.min(14, 2 + electric * 2) : 0;
  return {
    sweptAreaM2: area, windPowerW: windPower, electricPowerW: electric,
    spinning, cosThetaFactor: yawFactor, omegaRadS, warningsVi,
  };
}

export interface HydroResult {
  powerW: number;
  /** Mức mở van 0..1 trong lõi (đợt A3: mức trung gian thật). */
  valveOpenFraction: number;
  /** Lưu lượng qua tuabin = Q·mức mở (tỉ lệ tuyến tính GIẢ ĐỊNH
   *  đơn giản hóa, ghi tại hiển thị). */
  effectiveFlowM3s: number;
  /** ω bánh công tác hiển thị — GIẢ ĐỊNH theo P (trần 12 rad/s);
   *  P = 0 (van đóng/H = 0) thì ω = 0, bánh dừng thật. */
  omegaRadS: number;
  warningsVi: string[];
}
export function solveHydro(opts: {
  flowM3s: number; headM: number; efficiency: number;
  /** Mức mở van 0..1; ưu tiên hơn valveOpen khi cả hai được truyền. */
  valveOpenFraction?: number;
  /** Tương thích đường cũ hai trạng thái (true = mở 100%). */
  valveOpen?: boolean;
}): HydroResult {
  const warningsVi: string[] = [];
  let eta = opts.efficiency;
  if (eta > 1) { warningsVi.push('Hiệu suất thủy điện không thể vượt 100% — lõi đã chặn.'); eta = 1; }
  const valveOpenFraction = Math.min(1, Math.max(0,
    opts.valveOpenFraction ?? (opts.valveOpen ? 1 : 0)));
  if (valveOpenFraction <= 0) warningsVi.push('Van đang đóng: không có dòng nước, P = 0.');
  else if (valveOpenFraction < 1) warningsVi.push('Van mở một phần: lưu lượng lấy tỉ lệ theo mức mở (GIẢ ĐỊNH đơn giản hóa; thực tế phi tuyến theo van/áp suất).');
  if (opts.headM <= 0) warningsVi.push('Cột nước H = 0 (bình cạn/ngang tuabin): P = 0.');
  const effectiveFlowM3s = Math.max(0, opts.flowM3s) * valveOpenFraction;
  const power = eta * 1000 * G_MPS2 * effectiveFlowM3s * Math.max(0, opts.headM);
  return {
    powerW: power, valveOpenFraction, effectiveFlowM3s,
    omegaRadS: power > 0 ? Math.min(12, power * 10) : 0,
    warningsVi,
  };
}

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export interface RenewableTask {
  irradianceWm2: number; thetaDeg: number; windMps: number; headM: number; flowLs: number;
  expectedSolarW: number; expectedWindRatio: number; expectedHydroW: number; promptVi: string;
}
export function buildRenewableTask(seed: number): RenewableTask {
  const r = rng(seed);
  const irradianceWm2 = [600, 800, 1000][Math.floor(r() * 3)];
  const thetaDeg = [0, 30, 60][Math.floor(r() * 3)];
  const windMps = [3, 4, 5][Math.floor(r() * 3)];
  const headM = [0.4, 0.5, 0.8][Math.floor(r() * 3)];
  const flowLs = [0.1, 0.2, 0.3][Math.floor(r() * 3)];
  const solar = solveSolar({ irradianceWm2, areaM2: 0.02, efficiency: 0.2, thetaDeg, shadeFraction: 0, loadConnected: true, shortCircuit: false });
  const hydro = solveHydro({ flowM3s: flowLs / 1000, headM, efficiency: 0.5, valveOpen: true });
  return {
    irradianceWm2, thetaDeg, windMps, headM, flowLs,
    expectedSolarW: solar.maxPowerW, expectedWindRatio: 8, expectedHydroW: hydro.powerW,
    promptVi: `Điều kiện đo ghi rõ: pin A = 0,02 m² (GIẢ ĐỊNH), η = 0,20 (GIẢ ĐỊNH), G = ${irradianceWm2} W/m², θ = ${thetaDeg}°. Tính P pin lớn nhất. Gió tăng từ ${windMps} m/s lên gấp đôi thì P gió gấp mấy lần? Thủy điện nhỏ Q = ${flowLs} L/s, H = ${headM} m, η = 0,50 (GIẢ ĐỊNH): tính P.`,
  };
}
export function evaluateRenewableTask(task: RenewableTask, solarW: number, ratio: number, hydroW: number): { passed: boolean; correct: number; total: number } {
  const ok = (a: number, b: number) => Number.isFinite(a) && Math.abs(a - b) <= Math.max(0.03, Math.abs(b) * 0.06);
  const correct = [ok(solarW, task.expectedSolarW), ok(ratio, task.expectedWindRatio), ok(hydroW, task.expectedHydroW)].filter(Boolean).length;
  return { passed: correct === 3, correct, total: 3 };
}
