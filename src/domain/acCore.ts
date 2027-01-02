/**
 * Bài 15 KHTN 9 — lõi dòng điện xoay chiều một nguồn (27/12/2026).
 * Mọi hiển thị (LED, đèn, đồng hồ, panel, chấm) đọc state này.
 * Số vòng dây, η, R đường dây mô hình: GIẢ ĐỊNH thiết kế, Chưa đo
 * thiết bị thật. Neo KNTT CHƯA KIỂM CHỨNG sách in. Bàn thí nghiệm
 * chỉ nguồn cách li hạ áp, không bao giờ điện lưới 220 V.
 */
export interface AcInput {
  sourceKind: 'AC' | 'DC';
  /** U_rms (AC) hoặc U_dc (DC) ở sơ cấp, V. Nguồn bàn 0–12 V. */
  u1V: number;
  frequencyHz: number;
  n1: number;
  n2: number;
  corePresent: boolean;
  /** null = thứ cấp hở mạch. */
  loadOhms: number | null;
  shortCircuit: boolean;
  /** Hiệu suất biến áp GIẢ ĐỊNH (0<η≤1). */
  efficiency: number;
  ledHasResistor: boolean;
  /** Đợt A3 (P2-1 làn D): cặp LED mắc TRỰC TIẾP vào đầu ra nguồn bàn
   *  (thí nghiệm phân biệt AC/DC), không mắc phía thứ cấp biến áp —
   *  DC ổn định vẫn sáng một LED trong khi U₂ thứ cấp = 0, nhất quán.
   *  Mặc định LED A anode phía + (dấu +), LED B mắc ngược (song song
   *  ngược chiều); đảo cực từng LED đổi chiều mắc của LED đó. */
  ledAFlipped?: boolean;
  ledBFlipped?: boolean;
  /** Cầu chì đã ngắt và đang chốt (latch, đợt A2 §4): panel giữ state
   *  này, chỉ nút đặt lại/thay cầu chì mới gỡ — đổi slider không tự
   *  nối lại. Lõi vẫn ngắt lại ngay nếu nguyên nhân còn tồn tại. */
  fuseLatched?: boolean;
}
export interface AcResult {
  u2V: number; i2A: number; p2W: number; p1W: number; i1A: number;
  lossW: number; fuseTripped: boolean;
  /** Nguyên nhân ngắt cầu chì (đợt A2 §4); null khi chưa ngắt. */
  fuseReason: 'short-circuit' | 'primary-overcurrent' | 'latched' | null;
  /** U₂/I₁ "đòi" trước khi cầu chì ngắt (để hiển thị nguyên nhân);
   *  bằng U₂/I₁ thật khi cầu chì chưa ngắt. Nối tắt: I₁ đòi = ∞. */
  u2DemandV: number; i1DemandA: number;
  ledA: number; ledB: number; // độ sáng tương đối 0..1 từ lõi
  /** Chiều mắc từng LED so với cực + của nguồn: +1 anode phía +,
   *  −1 anode phía −. AC tần số thấp LED sáng ở nửa chu kì khớp
   *  chiều mắc; mặc định A +1, B −1 (ngược chiều nhau). */
  ledOrientationA: 1 | -1; ledOrientationB: 1 | -1;
  /** Điện áp nguồn cấp trực tiếp cho cặp LED (V); 0 khi cầu chì ngắt. */
  ledSupplyV: number;
  /** U₂ vượt dải hạ áp của bàn (tăng áp quá mức) — phải cảnh báo tại hiển thị. */
  u2OverBenchRange: boolean;
  /** I₁ = 0 do đơn giản hóa (DC qua cuộn dây / bỏ dòng từ hóa hở mạch),
   *  không phải "không có dòng sơ cấp" — hiển thị phải ghi rõ. */
  primaryCurrentSimplified: boolean;
  warningsVi: string[];
}
/** Hệ số ghép từ khi tháo lõi I — GIẢ ĐỊNH mô hình (ghép từ kém). */
export const NO_CORE_COUPLING = 0.12;
/** Dải hạ áp của bàn thí nghiệm (V) — GIẢ ĐỊNH thiết kế bàn 0–12 V cách li;
 *  U₂ vượt mức này khi tăng áp phải cảnh báo, không im lặng trình bày
 *  như điện áp bàn an toàn. */
export const BENCH_U2_WARN_V = 12;
/** Ngưỡng cầu chì sơ cấp — GIẢ ĐỊNH MÔ HÌNH (đợt A2 §4, làn B đề xuất
 *  6,0 A), không phải định mức thật của thiết bị trường học cụ thể.
 *  Ca thường U₂ = 12 V, tải 12 Ω cho I₁ ≈ 2,35 A (không ngắt); ca
 *  tăng áp cực đoan U₂ đòi 48 V, tải 12 Ω cho I₁ ≈ 18,8 A (phải
 *  ngắt); bấm cuộn thứ cấp 400→800 ở U₁ = 6 V, tải 12 Ω cho
 *  I₁ ≈ 9,41 A cũng vượt ngưỡng nên ngắt — kỳ vọng đã chốt ở A2. */
export const PRIMARY_FUSE_LIMIT_A = 6.0;

export function solveAc(input: AcInput): AcResult {
  const warningsVi: string[] = [];
  const eta = Math.min(1, Math.max(0.01, input.efficiency));
  if (input.efficiency > 1) warningsVi.push('Hiệu suất không thể vượt 100% — lõi đã chặn η ≤ 1 (bảo toàn năng lượng).');
  const u1 = Math.max(0, input.u1V);
  if (u1 > 12) warningsVi.push('Nguồn bàn thí nghiệm chỉ 0–12 V cách li hạ áp — không dùng điện lưới trên bàn.');
  const coupling = input.corePresent ? 1 : NO_CORE_COUPLING;
  // Đợt A3: chiều mắc từng LED (mặc định ngược chiều nhau A +1/B −1).
  const ledOrientationA: 1 | -1 = input.ledAFlipped ? -1 : 1;
  const ledOrientationB: 1 | -1 = input.ledBFlipped ? 1 : -1;
  /** Độ sáng cặp LED mắc trực tiếp nguồn: DC chỉ LED anode phía +
   *  sáng; AC cả hai dẫn ở nửa chu kì khớp chiều mắc của mình. */
  const ledBrightness = (): { ledA: number; ledB: number } => {
    const bright = Math.min(1, u1 / 6);
    if (input.sourceKind === 'DC') {
      return {
        ledA: ledOrientationA > 0 ? bright : 0,
        ledB: ledOrientationB > 0 ? bright : 0,
      };
    }
    return { ledA: bright, ledB: bright };
  };
  // U₂/I₁ "đòi" tính trước guard để hiển thị nguyên nhân ngắt; DC ổn
  // định không tạo U₂ duy trì nên đòi U₂ = 0.
  const u2Demand = input.sourceKind === 'AC'
    ? u1 * (input.n2 / Math.max(1, input.n1)) * coupling : 0;
  const u2OverBenchRange = u2Demand > BENCH_U2_WARN_V;
  const benchWarn = () => {
    if (u2OverBenchRange) warningsVi.push(`Tăng áp cho U₂ đòi ${u2Demand.toFixed(0)} V, vượt dải hạ áp của bàn thí nghiệm (≤ ${BENCH_U2_WARN_V} V, GIẢ ĐỊNH thiết kế bàn) — ngoài mô hình này không tự tăng áp như vậy trên bàn học sinh.`);
  };
  const tripped = (
    fuseReason: AcResult['fuseReason'], i1DemandA: number,
  ): AcResult => ({
    u2V: 0, i2A: 0, p2W: 0, p1W: 0, i1A: 0, lossW: 0,
    fuseTripped: true, fuseReason, u2DemandV: u2Demand, i1DemandA,
    ledA: 0, ledB: 0, ledOrientationA, ledOrientationB, ledSupplyV: 0,
    u2OverBenchRange,
    primaryCurrentSimplified: false, warningsVi,
  });
  // Đợt A2 §4: kiểm cầu chì/nối tắt TRƯỚC nhánh DC/AC. Cầu chì đã
  // ngắt là trạng thái chốt (latch): đổi slider không tự nối lại,
  // chỉ nút đặt lại/thay cầu chì mới khôi phục (và ngắt lại ngay
  // nếu nguyên nhân còn tồn tại).
  if (input.fuseLatched) {
    benchWarn();
    warningsVi.push('Cầu chì đang ngắt (chốt): sửa nguyên nhân trước (bỏ nối tắt, giảm U₁/tỉ số vòng hoặc tăng điện trở tải) rồi bấm đặt lại/thay cầu chì — đổi thanh trượt không tự nối lại. Cầu chì nằm ở đầu ra nguồn nên cặp LED mắc trực tiếp nguồn cũng tắt theo.');
    return tripped('latched', input.shortCircuit ? Infinity : 0);
  }
  if (input.shortCircuit) {
    benchWarn();
    warningsVi.push('Ngắn mạch: dòng tăng vọt, cầu chì ở đầu ra nguồn đã ngắt — cả hai LED mắc trực tiếp nguồn tắt (cả DC lẫn AC). Bỏ nối tắt rồi bấm đặt lại/thay cầu chì mới đóng lại được.');
    return tripped('short-circuit', Infinity);
  }
  if (input.sourceKind === 'DC') {
    warningsVi.push('Máy biến áp chỉ biến đổi điện áp xoay chiều: DC ổn định không tạo điện áp thứ cấp duy trì.');
    warningsVi.push('Đơn giản hóa mô hình: I₁ hiển thị 0 vì chưa mô hình điện trở cuộn dây sơ cấp — thực tế DC vẫn chạy qua cuộn sơ cấp (I = U/R cuộn dây), làm nóng cuộn và có thể ngắt cầu chì; không hiểu là không có dòng sơ cấp.');
    // Cặp LED mắc trực tiếp nguồn DC (không qua biến áp): LED anode
    // phía + sáng, LED mắc ngược tắt — đảo cực từng LED đổi LED sáng.
    return { u2V: 0, i2A: 0, p2W: 0, p1W: 0, i1A: 0, lossW: 0, fuseTripped: false, fuseReason: null, u2DemandV: 0, i1DemandA: 0, ...ledBrightness(), ledOrientationA, ledOrientationB, ledSupplyV: u1, u2OverBenchRange: false, primaryCurrentSimplified: true, warningsVi };
  }
  if (!input.corePresent) warningsVi.push('Tháo lõi thép: ghép từ kém, U thứ cấp sụt mạnh (hệ số ghép GIẢ ĐỊNH mô hình).');
  const u2 = u2Demand;
  benchWarn();
  if (input.loadOhms === null) {
    // Hở mạch: có U2, I2 = 0; bỏ qua dòng từ hóa (ghi rõ ở hiển thị).
    warningsVi.push('Đơn giản hóa mô hình: I₁ hiển thị 0 vì bỏ qua dòng từ hóa khi hở mạch — thực tế vẫn có dòng từ hóa nhỏ ở sơ cấp.');
    // Thứ cấp hở mạch không tắt cặp LED: LED mắc trực tiếp nguồn.
    return { u2V: u2, i2A: 0, p2W: 0, p1W: 0, i1A: 0, lossW: 0, fuseTripped: false, fuseReason: null, u2DemandV: u2, i1DemandA: 0, ...ledBrightness(), ledOrientationA, ledOrientationB, ledSupplyV: u1, u2OverBenchRange, primaryCurrentSimplified: true, warningsVi };
  }
  const r = Math.max(0.01, input.loadOhms);
  const i2 = u2 / r;
  const p2 = u2 * i2;
  const p1 = p2 / eta;
  const i1 = u1 > 0 ? p1 / u1 : 0;
  // Đợt A2 §4: guard dòng sơ cấp cực đoan — ngưỡng GIẢ ĐỊNH MÔ HÌNH
  // ghi tại hiển thị, không trình bày như định mức thật.
  if (i1 > PRIMARY_FUSE_LIMIT_A) {
    warningsVi.push(`Dòng sơ cấp đòi I₁ ≈ ${i1.toFixed(2).replace('.', ',')} A vượt ngưỡng cầu chì sơ cấp ${PRIMARY_FUSE_LIMIT_A.toFixed(1).replace('.', ',')} A (GIẢ ĐỊNH MÔ HÌNH) — cầu chì đã ngắt, U₂/I₂ về 0, cặp LED mắc trực tiếp nguồn tắt theo. Giảm U₁, giảm tỉ số vòng hoặc tăng điện trở tải rồi bấm đặt lại/thay cầu chì.`);
    return tripped('primary-overcurrent', i1);
  }
  if (!input.ledHasResistor && u1 > 3) warningsVi.push('LED không có điện trở hạn dòng ở điện áp này sẽ cháy — phải mắc điện trở hạn dòng.');
  // Cặp LED mắc trực tiếp nguồn AC: mỗi LED dẫn ở nửa chu kì khớp
  // chiều mắc — ngược chiều nhau thì sáng luân phiên (tần số thấp),
  // cùng chiều thì sáng tắt cùng nhịp; độ sáng theo U₁ từ lõi.
  return { u2V: u2, i2A: i2, p2W: p2, p1W: p1, i1A: i1, lossW: p1 - p2, fuseTripped: false, fuseReason: null, u2DemandV: u2, i1DemandA: i1, ...ledBrightness(), ledOrientationA, ledOrientationB, ledSupplyV: u1, u2OverBenchRange, primaryCurrentSimplified: false, warningsVi };
}

/** Chữ trạng thái cặp LED suy TỪ LÕI (ledA/ledB/cầu chì), không suy từ
 *  loại nguồn/tần số đơn thuần: U₁ = 0, hở mạch, nối tắt đều phải ghi tắt. */
export function ledStatusVi(res: AcResult, sourceKind: 'AC' | 'DC', frequencyHz: number): string {
  if (res.fuseTripped) return 'Cặp LED tắt (cầu chì đã ngắt)';
  const a = res.ledA > 0.01, b = res.ledB > 0.01;
  const antiParallel = res.ledOrientationA !== res.ledOrientationB;
  if (!a && !b) {
    // Có áp DC mà cả hai tắt: cả hai anode đều phía − (mắc ngược).
    if (sourceKind === 'DC' && res.ledSupplyV > 0) {
      return 'Cặp LED tắt (cả hai mắc ngược chiều dòng DC — đảo cực một LED để sáng)';
    }
    return 'Cặp LED tắt (không có điện áp/dòng qua LED)';
  }
  if (a && !b) return 'LED A sáng, LED B tắt (dòng một chiều)';
  if (b && !a) return 'LED B sáng, LED A tắt (dòng một chiều)';
  if (sourceKind === 'DC') return 'Cả hai LED sáng (mắc cùng chiều dòng DC)';
  if (frequencyHz < 10) {
    return antiParallel
      ? 'Cặp LED sáng luân phiên (AC tần số thấp)'
      : 'Cặp LED sáng tắt cùng nhịp (mắc cùng chiều, AC tần số thấp)';
  }
  return antiParallel
    ? 'Cặp LED trông như cùng sáng (nhấp nháy nhanh)'
    : 'Cả hai LED nhấp nháy cùng nhịp nhanh (mắc cùng chiều)';
}

/** Số đọc đồng hồ: thang DC đo AC cho ~0 (trung bình), thang AC đo DC
 *  của đồng hồ analog thông thường cũng ~0 — phân biệt bằng hành vi đo. */
export function meterReading(sourceKind: 'AC' | 'DC', meterMode: 'AC' | 'DC', volts: number): { readingV: number; warningVi: string | null } {
  if (sourceKind === meterMode) return { readingV: volts, warningVi: null };
  return { readingV: 0, warningVi: `Đang đo ${sourceKind} bằng thang ${meterMode}: số đọc gần 0 là hành vi thật của đồng hồ — chuyển thang ${sourceKind}.` };
}

export interface TransmissionResult {
  currentA: number; lossW: number; loadVoltageV: number;
  /** P tải nhận = P gửi − hao phí (âm khi trạng thái vô lí). */
  loadPowerW: number;
  invalid: boolean; warningVi: string | null;
}
/** Truyền tải mô hình thu nhỏ GIẢ ĐỊNH: P là công suất GỬI ĐI ở đầu
 *  đường dây, I = P_gửi/U, P_hao = I²R, U_tải = U − I·R (tải thuần trở). */
export function solveTransmission(powerW: number, voltageV: number, lineOhms: number): TransmissionResult {
  const i = voltageV > 0 ? powerW / voltageV : 0;
  const loss = i * i * lineOhms;
  const uLoad = voltageV - i * lineOhms;
  // P_gửi = 0 là trạng thái không truyền công suất (I = hao = 0,
  // U_tải = U) — hợp lệ, không gắn cờ vô lí (oracle A3-TLN4/F4:
  // luật cũ loss >= powerW cho 0 >= 0 đúng nên báo sai). Chỉ khi
  // thật sự đòi truyền P > 0 mới xét hao ≥ P gửi / U_tải ≤ 0.
  const invalid = powerW > 0 && (voltageV <= 0 || loss >= powerW || uLoad <= 0);
  return {
    currentA: i, lossW: loss, loadVoltageV: uLoad,
    loadPowerW: powerW - loss, invalid,
    warningVi: invalid ? 'Trạng thái vô lí: hao phí ≥ công suất truyền hoặc U tải ≤ 0 — phải tăng U truyền hoặc giảm R đường dây.' : null,
  };
}

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export interface AcTask { u1V: number; n1: number; n2: number; loadOhms: number; expectedU2V: number; expectedI2A: number; lossRatio: number; promptVi: string }
export function buildAcTask(seed: number): AcTask {
  const r = rng(seed);
  // Đợt A2: mẫu chấm chỉ lấy tổ hợp trong dải bàn (U₂ ≤ 12 V) và
  // không ngắt cầu chì sơ cấp GIẢ ĐỊNH — đáp án kỳ vọng theo công
  // thức U₂ = U₁·N₂/N₁ phải khớp trạng thái lõi học sinh dựng lại.
  const combos: { u1V: number; n1: number; n2: number; loadOhms: number }[] = [];
  for (const u1V of [3, 6, 9]) {
    for (const [n1, n2] of [[200, 400], [400, 200], [200, 800], [800, 400]] as [number, number][]) {
      for (const loadOhms of [6, 12, 24]) {
        const probe = solveAc({ sourceKind: 'AC', u1V, frequencyHz: 50, n1, n2, corePresent: true, loadOhms, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
        if (!probe.fuseTripped && !probe.u2OverBenchRange && probe.u2V > 0) {
          combos.push({ u1V, n1, n2, loadOhms });
        }
      }
    }
  }
  const { u1V, n1, n2, loadOhms } = combos[Math.floor(r() * combos.length)];
  const res = solveAc({ sourceKind: 'AC', u1V, frequencyHz: 50, n1, n2, corePresent: true, loadOhms, shortCircuit: false, efficiency: 0.85, ledHasResistor: true });
  return {
    u1V, n1, n2, loadOhms, expectedU2V: res.u2V, expectedI2A: res.i2A, lossRatio: 100,
    promptVi: `Nguồn AC cách li ${u1V} V (GIẢ ĐỊNH bàn thí nghiệm), cuộn sơ cấp ${n1} vòng, thứ cấp ${n2} vòng, tải ${loadOhms} Ω. Tính U₂ và I₂. Khi truyền cùng công suất mà tăng U truyền lên 10 lần, hao phí I²R giảm bao nhiêu lần?`,
  };
}
export function evaluateAcTask(task: AcTask, u2: number, i2: number, ratio: number): { passed: boolean; correct: number; total: number } {
  const ok = (a: number, b: number) => Number.isFinite(a) && Math.abs(a - b) <= Math.max(0.05, Math.abs(b) * 0.05);
  const correct = [ok(u2, task.expectedU2V), ok(i2, task.expectedI2A), ok(ratio, task.lossRatio)].filter(Boolean).length;
  return { passed: correct === 3, correct, total: 3 };
}
