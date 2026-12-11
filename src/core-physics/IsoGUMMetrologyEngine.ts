/**
 * OPENLAB 3D — ISO/IEC GUIDE 98-3 (GUM) & CIRCULAR 38/2021/TT-BGDĐT METROLOGY ENGINE
 * 
 * Động cơ đo lường học và lan truyền sai số khoa học đạt chuẩn quốc tế:
 * 
 * 1. THUẬT TOÁN WELFORD TRỰC TUYẾN (WELFORD ONLINE ONE-PASS ALGORITHM):
 *    - Loại bỏ hoàn toàn thảm họa triệt tiêu số học (Catastrophic Cancellation)
 *      khi đo lường các đại lượng có độ lệch rất nhỏ:
 *      $$M_{2,k} = M_{2,k-1} + (x_k - \bar{x}_{k-1})(x_k - \bar{x}_k)$$
 *      $$\bar{x}_k = \bar{x}_{k-1} + \frac{x_k - \bar{x}_{k-1}}{k}$$
 *      $$s^2 = \frac{M_{2,n}}{n - 1} \quad (n \ge 2), \quad u_A = \frac{s}{\sqrt{n}}$$
 * 
 * 2. SAI SỐ LOẠI B THEO ĐCNN & QUY CHUẨN THÔNG TƯ 38/2021/TT-BGDĐT:
 *    - Sai số do độ phân giải (Độ chia nhỏ nhất ĐCNN $\Delta_{\text{res}}$):
 *      $$u_{B,\text{res}} = \frac{\Delta_{\text{res}} / 2}{\sqrt{3}} = \frac{\Delta_{\text{res}}}{2\sqrt{3}}$$
 *    - Sai số dụng cụ của nhà sản xuất $\Delta_{\text{inst}}$:
 *      $$u_{B,\text{inst}} = \frac{\Delta_{\text{inst}}}{\sqrt{3}}$$
 *    - Sai số chuẩn tổng hợp (Combined Standard Uncertainty):
 *      $$u_c = \sqrt{u_A^2 + u_{B,\text{res}}^2 + u_{B,\text{inst}}^2}$$
 *    - Độ không đảm bảo đo mở rộng với hệ số phủ $k = 2$ (độ tin cậy 95.45%):
 *      $$U_{95\%} = 2 \cdot u_c$$
 *    - Bậc tự do hiệu dụng Welch-Satterthwaite (chống chia cho 0):
 *      $$\nu_{\text{eff}} = \frac{u_c^4}{\frac{u_A^4}{\max(1, n - 1)} + \varepsilon}$$
 * 
 * 3. ĐÁP ỨNG ĐỘNG HỌC GIẢM CHẤN LOADCELL CÂN ĐIỆN TỬ ($\tau = 0.8\text{ s}$):
 *    - Phương trình vi phân dao động tắt dần bậc 2:
 *      $$\ddot{m} + 2 \zeta \omega_n \dot{m} + \omega_n^2 m = \omega_n^2 m_{\text{thuc}}$$
 *      với hằng số thời gian $\tau = 0.8\text{ s}$, hệ số giảm chấn $\zeta = 0.68$, $\omega_n = \frac{1}{\tau \zeta} \approx 1.838\text{ rad/s}$.
 * 
 * 4. SAI SỐ THỊ SAI GÓC NHÌN ỐNG ĐONG CHIA ĐỘ ($\Delta V_{\text{parallax}}$):
 *    - Khi mắt quan sát lệch một góc $\theta_{\text{view}}$ so với phương ngang tiếp tuyến đáy mặt cong Meniscus:
 *      $$\Delta h_{\text{parallax}} = R_{\text{trong}} \cdot \tan(\theta_{\text{view}})$$
 *      $$\Delta V_{\text{parallax}} = S_{\text{tiet dien}} \cdot \Delta h_{\text{parallax}} = \pi R_{\text{trong}}^3 \cdot \tan(\theta_{\text{view}})$$
 */

// ==========================================
// 1. CẤU TRÚC DỮ LIỆU ĐO LƯỜNG VÀ KẾT QUẢ GUM
// ==========================================

export interface UncertaintyBudgetResult {
  sampleCountN: number;
  mean: number;
  varianceSample: number;
  stdDevSample: number;
  uA: number; // Sai số loại A
  uB_resolution: number; // Sai số loại B do ĐCNN
  uB_instrument: number; // Sai số loại B do dụng cụ
  uB_combined: number; // Tổng hợp loại B
  uCombined: number; // uc
  expandedU95: number; // U95 = 2 * uc
  effectiveDegreesOfFreedom: number; // nu_eff
  coverageFactorK: number; // k = 2
  leastCount: number;
  instrumentalError: number;
  unit: string;
  latexResult: string;
  formattedDisplay: string;
}

export interface InstrumentMetrologySpec {
  leastCount: number; // ĐCNN
  instrumentalError: number; // Sai số dụng cụ
  unit: string;
  symbol?: string;
  equipmentCodeTT38?: string;
  // Vòng 15: 'reported' = giá trị mô phỏng/danh nghĩa, cần phòng lab xác
  // nhận (vắng = giá trị theo TT38/nhà sản xuất, đã xác minh).
  status?: 'verified' | 'reported';
}

/**
 * Danh mục thông số đo lường tối thiểu các thiết bị theo Thông tư 38/2021/TT-BGDĐT
 */
export const TT38_METROLOGY_CATALOG: Record<string, InstrumentMetrologySpec> = {
  // 1. Cân điện tử hiện số 200g / 0.01g
  DIGITAL_BALANCE_200G: {
    leastCount: 0.01,
    instrumentalError: 0.02,
    unit: 'g',
    symbol: 'm',
    equipmentCodeTT38: 'TB-KHTN-01',
  },
  // 2. Ống đong chia độ 100mL thủy tinh Borosilicate
  GRADUATED_CYLINDER_100ML: {
    leastCount: 1.0,
    instrumentalError: 0.5,
    unit: 'mL',
    symbol: 'V',
    equipmentCodeTT38: 'TB-KHTN-02',
  },
  // 3. Vôn kế một chiều DC 0-15V
  DC_VOLTMETER_15V: {
    leastCount: 0.1,
    instrumentalError: 0.1,
    unit: 'V',
    symbol: 'U',
    equipmentCodeTT38: 'TB-VL-03',
  },
  // 4. Ampe kế một chiều DC 0-3A
  DC_AMMETER_3A: {
    leastCount: 0.02,
    instrumentalError: 0.02,
    unit: 'A',
    symbol: 'I',
    equipmentCodeTT38: 'TB-VL-04',
  },
  // 5. Lực kế lò xo 5N
  SPRING_DYNAMOMETER_5N: {
    leastCount: 0.1,
    instrumentalError: 0.1,
    unit: 'N',
    symbol: 'F',
    equipmentCodeTT38: 'TB-VL-05',
  },
  // 6. Thước cặp cơ khí 150mm (du xích chuẩn 0.02mm)
  VERNIER_CALIPER_150MM: {
    leastCount: 0.02,
    instrumentalError: 0.02,
    unit: 'mm',
    symbol: 'd',
    equipmentCodeTT38: 'TB-VL-06',
  },
  // 7. Nhiệt kế thủy ngân / rượu -10..110°C
  LAB_THERMOMETER_110C: {
    leastCount: 1.0,
    instrumentalError: 0.5,
    unit: '°C',
    symbol: 'T',
    equipmentCodeTT38: 'TB-KHTN-07',
  },
  // 8. Thước thẳng 300mm / 1mm
  STEEL_RULER_300MM: {
    leastCount: 1.0,
    instrumentalError: 0.5,
    unit: 'mm',
    symbol: 'l',
    equipmentCodeTT38: 'TB-KHTN-08',
  },
  // 9. Panme đo ngoài 0-25mm / 0.01mm
  MICROMETER_25MM: {
    leastCount: 0.01,
    instrumentalError: 0.01,
    unit: 'mm',
    symbol: 'd',
    equipmentCodeTT38: 'TB-VL-09',
  },
  // 10. Đồng hồ vạn năng hiện số DMM
  DIGITAL_MULTIMETER_DMM: {
    leastCount: 0.01,
    instrumentalError: 0.02,
    unit: 'V',
    symbol: 'U',
    equipmentCodeTT38: 'TB-VL-10',
  },
  // 11. Đồng hồ bấm giây hiện số 0.01s
  DIGITAL_STOPWATCH_001S: {
    leastCount: 0.01,
    instrumentalError: 0.02,
    unit: 's',
    symbol: 't',
    equipmentCodeTT38: 'TB-KHTN-11',
  },
  // 12. Đồng hồ bấm giây trong MÔ PHỎNG (Vòng 15 A.0): chạy theo nhịp
  // 450 ms của app nên ĐCNN sim là 0,45 s — CẤM dùng DIGITAL_STOPWATCH_001S
  // (0,01 s, độ phân giải phần cứng thật) cho Δt WF-04.
  SIM_DIGITAL_STOPWATCH: {
    leastCount: 0.45,
    instrumentalError: 0,
    unit: 's',
    symbol: 't',
    status: 'reported',
  },
  // 12b. Timer cổng quang trong MÔ PHỎNG (Vòng 76): timer sim 1 ms của
  // module photogateRun (V75) — ĐCNN 0,001 s. 'reported' vì chưa đối
  // chiếu độ phân giải cổng quang thật của trường (Q6). Không đặt
  // equipmentCodeTT38 (chưa có mã TT38 cho cổng quang sim).
  PHOTOGATE_TIMER: {
    leastCount: 0.001,
    instrumentalError: 0,
    unit: 's',
    symbol: 't',
    status: 'reported',
  },
  // 13. Ray quang học 100 cm (Vòng 15 a.2): vạch chia 1 vạch/cm (nhãn mỗi
  // 5 cm), đọc vị trí d và d′ trên ray. 'reported' vì chưa có số liệu
  // thực nghiệm phòng lab.
  OPTICAL_BENCH_RAIL_100CM: {
    leastCount: 1.0,
    instrumentalError: 0,
    unit: 'cm',
    symbol: 'x',
    status: 'reported',
  },
  // 14. Đĩa chia độ tròn 360° trên SLB-0001 (Vòng 15 a.3): vạch nhỏ 5°,
  // vạch lớn 10°. Dùng cho U(i) góc tới WF-07. 'reported' vì chưa có số
  // liệu thực nghiệm phòng lab.
  PROTRACTOR_360: {
    leastCount: 5,
    instrumentalError: 0,
    unit: '°',
    symbol: 'i',
    status: 'reported',
  },
};

// ==========================================
// 2. THUẬT TOÁN WELFORD TRỰC TUYẾN (BẢO VỆ TRIỆT TIÊU SỐ)
// ==========================================

export class WelfordAccumulator {
  private _n: number = 0;
  private _mean: number = 0.0;
  private _M2: number = 0.0;
  private _min: number = Number.POSITIVE_INFINITY;
  private _max: number = Number.NEGATIVE_INFINITY;

  /**
   * Đẩy một mẫu đo lường vào bộ tích lũy trực tuyến: O(1) time, O(1) space
   */
  public update(x: number): void {
    if (!Number.isFinite(x)) {
      throw new Error(`[WelfordAccumulator] Giá trị mẫu đo không hữu hạn: ${x}`);
    }

    this._n++;
    const delta = x - this._mean;
    this._mean += delta / this._n;
    const delta2 = x - this._mean;
    this._M2 += delta * delta2;

    if (x < this._min) this._min = x;
    if (x > this._max) this._max = x;
  }

  /**
   * Nạp nhanh một mảng mẫu đo lường
   */
  public updateBatch(readings: number[]): void {
    for (const val of readings) {
      this.update(val);
    }
  }

  public get count(): number {
    return this._n;
  }

  public get mean(): number {
    return this._mean;
  }

  public get min(): number {
    return this._n > 0 ? this._min : 0.0;
  }

  public get max(): number {
    return this._n > 0 ? this._max : 0.0;
  }

  /**
   * Phương sai mẫu s^2 = M2 / (n - 1)
   */
  public getSampleVariance(): number {
    if (this._n < 2) return 0.0;
    const s2 = this._M2 / (this._n - 1);
    // Bảo đảm không bao giờ âm do sai số dấu phẩy động
    return Math.max(0.0, s2);
  }

  /**
   * Độ lệch chuẩn mẫu s = sqrt(s^2)
   */
  public getSampleStdDev(): number {
    return Math.sqrt(this.getSampleVariance());
  }

  /**
   * Sai số chuẩn loại A u_A = s / sqrt(n)
   */
  public getStandardError(): number {
    if (this._n < 2) return 0.0;
    return this.getSampleStdDev() / Math.sqrt(this._n);
  }

  /**
   * Đặt lại bộ tích lũy
   */
  public reset(): void {
    this._n = 0;
    this._mean = 0.0;
    this._M2 = 0.0;
    this._min = Number.POSITIVE_INFINITY;
    this._max = Number.NEGATIVE_INFINITY;
  }
}

// ==========================================
// 3. ĐỘNG CƠ TÍNH TOÁN SAI SỐ CHUẨN ISO GUM
// ==========================================

export class IsoGUMMetrologyEngine {
  /**
   * Tính toán ngân sách độ không đảm bảo đo hoàn chỉnh theo ISO GUM & Thông tư 38
   */
  public static evaluateMeasurement(
    readings: number[],
    spec: InstrumentMetrologySpec
  ): UncertaintyBudgetResult {
    if (!readings || readings.length === 0) {
      throw new Error('[IsoGUMMetrologyEngine] Mảng số liệu quan sát rỗng');
    }

    // 1. Tính toán Loại A qua Welford
    const welford = new WelfordAccumulator();
    welford.updateBatch(readings);

    const n = welford.count;
    const mean = welford.mean;
    const s2 = welford.getSampleVariance();
    const s = welford.getSampleStdDev();
    const uA = welford.getStandardError();

    // 2. Tính toán Loại B theo Thông tư 38
    // Phân bố đều nửa khoảng chia ĐCNN: uB_res = (leastCount / 2) / sqrt(3)
    const uB_res = (spec.leastCount * 0.5) / Math.sqrt(3.0);
    // Phân bố đều giới hạn sai số dụng cụ: uB_inst = instrumentalError / sqrt(3)
    const uB_inst = spec.instrumentalError / Math.sqrt(3.0);
    // Tổng hợp Loại B
    const uB_comb = Math.sqrt(uB_res * uB_res + uB_inst * uB_inst);

    // 3. Độ không đảm bảo đo chuẩn tổng hợp uc
    const uc = Math.sqrt(uA * uA + uB_comb * uB_comb);

    // 4. Độ không đảm bảo đo mở rộng U_95% với k = 2
    const coverageK = 2.0;
    const expandedU95 = coverageK * uc;

    // 5. Bậc tự do hiệu dụng Welch-Satterthwaite (an toàn chống chia 0)
    let nu_eff = 1000.0; // Mặc định vô cùng lớn khi Type B chiếm ưu thế
    if (uA > 1e-12 && n >= 2) {
      const denom = Math.pow(uA, 4) / (n - 1);
      nu_eff = Math.min(10000.0, Math.pow(uc, 4) / Math.max(1e-15, denom));
    }

    // 6. Định dạng hiển thị và LaTeX
    const decimals = IsoGUMMetrologyEngine.getDisplayDecimals(spec.leastCount);
    const formattedMean = mean.toFixed(decimals);
    const formattedU = expandedU95.toFixed(decimals);
    const safeUnit = IsoGUMMetrologyEngine.sanitizeLatex(spec.unit);
    const safeSymbol = IsoGUMMetrologyEngine.sanitizeLatex(spec.symbol || 'x');

    const latexResult = `\\bar{${safeSymbol}} \\pm U_{95\\%} = ${formattedMean} \\pm ${formattedU}\\text{ ${safeUnit}} \\quad (k=2)`;
    const formattedDisplay = `${formattedMean} ± ${formattedU} ${spec.unit}`;

    return {
      sampleCountN: n,
      mean: Number(mean.toFixed(decimals + 2)),
      varianceSample: s2,
      stdDevSample: s,
      uA,
      uB_resolution: uB_res,
      uB_instrument: uB_inst,
      uB_combined: uB_comb,
      uCombined: uc,
      expandedU95: Number(expandedU95.toFixed(decimals + 2)),
      effectiveDegreesOfFreedom: Math.round(nu_eff),
      coverageFactorK: coverageK,
      leastCount: spec.leastCount,
      instrumentalError: spec.instrumentalError,
      unit: spec.unit,
      latexResult,
      formattedDisplay,
    };
  }

  // ==========================================
  // 4. ĐÁP ỨNG ĐỘNG HỌC LOADCELL CÂN ĐIỆN TỬ
  // ==========================================

  /**
   * Mô phỏng đáp ứng dao động tắt dần bậc 2 của Loadcell cân điện tử:
   * $$m(t) = m_{\text{dich}} \left[ 1 - e^{-\zeta \omega_n t} \left(\cos(\omega_d t) + \frac{\zeta}{\sqrt{1 - \zeta^2}}\sin(\omega_d t)\right) \right]$$
   * với $\tau = 0.8\text{ s}$, $\zeta = 0.68$.
   * 
   * @param targetMassG Khối lượng thực đặt lên đĩa cân (gam)
   * @param elapsedSec Thời gian trôi qua từ khi đặt vật (giây)
   * @param tareG Giá trị trừ bì (gam)
   * @param leastCount ĐCNN hiển thị (mặc định 0.01 g)
   */
  public static calculateLoadcellResponse(
    targetMassG: number,
    elapsedSec: number,
    tareG: number = 0.0,
    leastCount: number = 0.01
  ): {
    indicatedMassG: number;
    netSettledMassG: number;
    settlingRatio: number;
    isSettled: boolean;
    displayString: string;
  } {
    // 11/12/2026 (làn 2 sửa lỗi cân không hiện số): giữ dấu khối lượng
    // tịnh — trừ bì rồi nhấc vật ra, cân thật hiện số âm ([-] TARE trên
    // LCD), không kẹp về 0. Đáp ứng bậc 2 phía dưới tuyến tính theo
    // netTarget nên số âm ổn định về đúng −tare.
    const netTarget = targetMassG - tareG;
    if (Math.abs(netTarget) <= 1e-9) {
      return {
        indicatedMassG: 0.0,
        netSettledMassG: 0.0,
        settlingRatio: 1.0,
        isSettled: true,
        displayString: (0.0).toFixed(IsoGUMMetrologyEngine.getDisplayDecimals(leastCount)) + ' g',
      };
    }

    const t = Math.max(0.0, elapsedSec);
    const tau = 0.8; // Hằng số thời gian tiêu chuẩn 0.8s
    const zeta = 0.68; // Hệ số suy giảm dao động
    const omegaN = 1.0 / (tau * zeta); // ~1.838 rad/s
    const omegaD = omegaN * Math.sqrt(1.0 - zeta * zeta); // Tần số dao động tắt dần ~1.348 rad/s

    // Hệ số suy giảm hàm mũ
    const decay = Math.exp(-zeta * omegaN * t);
    const cosTerm = Math.cos(omegaD * t);
    const sinTerm = (zeta / Math.sqrt(1.0 - zeta * zeta)) * Math.sin(omegaD * t);

    // Tỉ lệ đạt trạng thái xác lập
    const responseFactor = Math.max(0.0, 1.0 - decay * (cosTerm + sinTerm));
    const rawIndicated = netTarget * responseFactor;

    // Lượng tử hóa theo ĐCNN
    const quantized = IsoGUMMetrologyEngine.quantizeToLeastCount(rawIndicated, leastCount);
    // Coi như đã ổn định khi t >= tau hoặc độ sai lệch < 0.2%
    const isSettled = t >= tau && Math.abs(quantized - netTarget) <= leastCount + 1e-5;

    const decimals = IsoGUMMetrologyEngine.getDisplayDecimals(leastCount);

    return {
      indicatedMassG: quantized,
      netSettledMassG: netTarget,
      settlingRatio: responseFactor,
      isSettled,
      displayString: `${quantized.toFixed(decimals)} g`,
    };
  }

  // ==========================================
  // 5. SAI SỐ THỊ SAI MENISCUS ỐNG ĐONG
  // ==========================================

  /**
   * Tính toán sai số thị sai thể tích khi mắt không đặt ngang đáy mặt cong Meniscus:
   * $$\Delta V_{\text{parallax}} = \pi R_{\text{trong}}^3 \cdot \tan(\theta_{\text{view}})$$
   * 
   * @param innerRadiusMm Bán kính lòng trong ống đong (mm, ví dụ 13.5 mm cho ống 100 mL)
   * @param viewAngleDeg Góc lệch của tia nhìn so với phương nằm ngang (độ; > 0 khi nhìn từ trên xuống)
   */
  public static calculateParallaxError(
    innerRadiusMm: number = 13.5,
    viewAngleDeg: number = 0.0
  ): {
    deltaHeightMm: number;
    deltaVolumeMl: number;
    guidelineVi: string;
  } {
    // Kẹp góc nhìn trong khoảng [-85°, +85°] để tránh điểm kỳ dị tan(90°) -> Infinity
    const clampedAngleDeg = Math.max(-85.0, Math.min(85.0, viewAngleDeg));
    const angleRad = (clampedAngleDeg * Math.PI) / 180.0;
    // Độ lệch chiều cao biểu kiến trên thành ống
    const deltaHeightMm = innerRadiusMm * Math.tan(angleRad);

    // Tiết diện đáy: S = pi * R^2 (mm^2)
    const crossAreaMm2 = Math.PI * innerRadiusMm * innerRadiusMm;
    // Sai số thể tích: delta V = S * delta h (mm^3 -> mL = cm^3 = 1000 mm^3)
    const deltaVolumeMm3 = crossAreaMm2 * deltaHeightMm;
    const deltaVolumeMl = deltaVolumeMm3 / 1000.0;

    let guidelineVi = '';
    if (Math.abs(viewAngleDeg) < 0.25) {
      guidelineVi = 'Tia nhìn chuẩn xác: Mắt đặt ngang bằng với đáy mặt cong Meniscus, sai số thị sai triệt tiêu (0 mL).';
    } else if (viewAngleDeg > 0) {
      guidelineVi = `Nhìn nghiêng từ trên xuống (+${viewAngleDeg.toFixed(1)}°): Mặt cong bị chiếu cao hơn thực tế, thể tích đọc thừa +${deltaVolumeMl.toFixed(2)} mL.`;
    } else {
      guidelineVi = `Nhìn nghiêng từ dưới lên (${viewAngleDeg.toFixed(1)}°): Mặt cong bị chiếu thấp hơn thực tế, thể tích đọc thiếu ${deltaVolumeMl.toFixed(2)} mL.`;
    }

    return {
      deltaHeightMm: Number(deltaHeightMm.toFixed(3)),
      deltaVolumeMl: Number(deltaVolumeMl.toFixed(3)),
      guidelineVi,
    };
  }

  // ==========================================
  // 6. TIỆN ÍCH LÀM TRÒN VÀ LÀM SẠCH LATEX
  // ==========================================

  public static quantizeToLeastCount(value: number, leastCount: number): number {
    if (leastCount <= 0 || !Number.isFinite(leastCount)) return value;
    const quantized = Math.round((value + Number.EPSILON) / leastCount) * leastCount;
    const decimals = IsoGUMMetrologyEngine.getDisplayDecimals(leastCount);
    return Number(quantized.toFixed(decimals));
  }

  public static getDisplayDecimals(leastCount: number): number {
    if (leastCount >= 1.0) return 0;
    const str = leastCount.toString();
    const dotIdx = str.indexOf('.');
    return dotIdx >= 0 ? str.length - dotIdx - 1 : 0;
  }

  /**
   * Khử độc (sanitize) chuỗi trước khi gắn vào KaTeX/DOM để chống XSS và lỗi ngắt cú pháp
   */
  public static sanitizeLatex(input: string): string {
    if (!input) return '';
    return input
      .replace(/[<>{}\\]/g, '') // Loại bỏ các ký tự điều khiển nguy hiểm
      .trim();
  }

  // ==========================================
  // 7. LAN TRUYỀN ĐỘ KHÔNG ĐẢM BẢO ĐO GIÁN TIẾP (Vòng 7 E — JCGM 100:2008 §5.1.2)
  // ==========================================
  //
  // Phạm vi vòng này (KHÔNG làm lan truyền có tương quan đầy đủ, KHÔNG lan
  // truyền qua đáp ứng động loadcell — chỉ dùng giá trị đã ổn định isSettled):
  //  - `propagateUncertainty` pure, có tham số tương quan tùy chọn (Vòng 9):
  //      u_c²(y) = ΣᵢΣⱼ cᵢcⱼ·u(xᵢ)u(xⱼ)·rᵢⱼ (JCGM 100:2008 §5.2, rᵢᵢ = 1).
  //    Không truyền correlations → đúng như Vòng 7 (r = 0). Đầu vào nhận
  //    expandedU = U95 (k = 2) → chia 2 thành u chuẩn, lan truyền, rồi nhân
  //    2 trả lại U95 (k = 2).
  //  - 3 helper chuyên biệt: ρ = m/V, R = U/I, C% = 100·m_tan/(m_nước+m_tan),
  //    + F_A = P₁−P₂ (Vòng 9). Mỗi helper trả null khi thiếu đầu vào
  //    (UI hiển thị "± chưa rõ", không bịa).
  //  - CHỐT CHUẨN LÀM TRÒN (Vòng 9 — Vòng 6 và Vòng 7 từng mâu thuẫn nhau):
  //    số đo TRỰC TIẾP làm tròn U95 LÊN theo ĐCNN (vd cân ±0,03 g, ống đong
  //    ±1 ml); giá trị LAN TRUYỀN (ρ, R, C%, F_A) làm tròn tới GẦN NHẤT theo
  //    ĐCNN của kết quả (quantizeToLeastCount). Chênh lệch tối đa 1 đơn vị
  //    ĐCNN cuối giữa hai chuẩn — Vòng 9 chốt một chuẩn duy nhất này.
  //  - U(V) của hiệu V₂−V₁ (Vòng 9, có tương quan): hai lần đọc cùng ống đong
  //    chia sẻ sai số hệ thống (r_sys = +1) nên phần hệ thống TRIỆT TIÊU,
  //    chỉ còn ngẫu nhiên: U(V) = 2√2·u_rand = 0,82 ml (thay vì 1,41 ml khi
  //    coi độc lập). ρ: 2,70 ± 0,09 (bảo thủ r = 0 cho ±0,16 — ghi cả hai
  //    biên trong doc, cần phòng lab xác nhận r_sys = +1). "±2 ml" chỉ là
  //    cách hiển thị U(V) đã làm tròn lên theo ĐCNN 1 ml khi đứng một mình.
  //  - R = U/I CÓ TÍNH VÒNG TRÒN TRONG SIM: currentA trong solver được tính từ
  //    U/R (xem AssemblySystem.solveWiredCircuit) — helper này coi U, I
  //    là 2 số đọc độc lập (giả định cần lab xác nhận), xem ghi chú ở helper.
  //  - Nguồn gốc m_nước trong ChemicalSolutionSolver (state.waterMassG ??
  //    state.liquidVolumeMl ?? 100.0) CHƯA XÁC NHẬN là cân hay ống đong —
  //    helper chỉ nhận khối lượng đã có, không suy đoán nguồn.

  /**
   * Lan truyền độ không đảm bảo đo (JCGM 100:2008 §5.1.2 + §5.2 có tương quan):
   * u_c²(y) = ΣᵢΣⱼ cᵢcⱼ·u(xᵢ)u(xⱼ)·rᵢⱼ, với cᵢ = ∂f/∂xᵢ, rᵢᵢ = 1.
   * Đầu vào nhận expandedU = U95 (k = 2) → chia 2 thành u chuẩn, lan truyền,
   * rồi nhân 2 trả lại U95. Tham số thứ 2 `correlations` tùy chọn: mỗi cặp
   * {i, j, r} là hệ số tương quan giữa đầu vào i và j (r ∈ [−1, 1]); không
   * truyền → đúng như Vòng 7 (r = 0, caller cũ không đổi kết quả).
   * Bảo vệ: r ngoài [−1, 1] thì clamp + console.warn ở dev; cặp i === j bị
   * bỏ qua (đường chéo đã tính); chỉ số ngoài mảng bị bỏ qua; phương sai âm
   * (do làm tròn) kẹp về 0, không NaN. Số hạng không hữu hạn tính là 0 để
   * giữ đúng chỉ số cho correlations. Hàm pure, không ném lỗi.
   */
  public static propagateUncertainty(
    partials: Array<{ partialDerivative: number; expandedU: number }>,
    correlations?: Array<{ i: number; j: number; r: number }>,
  ): { expandedU95: number } {
    const coverageK = 2.0;
    const terms: number[] = [];
    for (const p of partials ?? []) {
      if (!Number.isFinite(p.partialDerivative) || !Number.isFinite(p.expandedU)) {
        terms.push(0);
        continue;
      }
      terms.push((p.partialDerivative * p.expandedU) / coverageK);
    }
    let variance = 0.0;
    for (const t of terms) variance += t * t;
    for (const c of correlations ?? []) {
      if (c.i === c.j) continue;
      const a = terms[c.i];
      const b = terms[c.j];
      if (a === undefined || b === undefined) continue;
      if (!Number.isFinite(c.r)) continue;
      let r = c.r;
      if (r < -1 || r > 1) {
        if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
          console.warn(`[GUM] hệ số tương quan r = ${r} ngoài [−1, 1] — clamp về biên`);
        }
        r = Math.max(-1, Math.min(1, r));
      }
      variance += 2 * a * b * r;
    }
    if (!(variance >= 0)) variance = 0;
    return { expandedU95: coverageK * Math.sqrt(variance) };
  }

  /**
   * Tách độ không đảm bảo đo chuẩn (k = 1) của một dụng cụ thành phần hệ
   * thống và phần ngẫu nhiên (JCGM 100:2008 §4.3–4.4, theo TT38):
   * u_sys = sai số dụng cụ / √3 (phân bố đều, cùng một dụng cụ thì giống
   * nhau ở mọi lần đọc → tương quan hoàn toàn r_sys = +1);
   * u_rand = ĐCNN / (2√3) (sai số đọc vạch, độc lập giữa các lần đọc).
   * Trả null khi entry thiếu leastCount/instrumentalError. Pure, không ném lỗi.
   */
  public static splitSystematicRandom(
    entry: InstrumentMetrologySpec | null | undefined,
  ): { uSys: number; uRand: number; uCombined: number; unit: string } | null {
    if (
      !entry ||
      !Number.isFinite(entry.leastCount) ||
      !Number.isFinite(entry.instrumentalError)
    ) {
      return null;
    }
    const uSys = entry.instrumentalError / Math.sqrt(3);
    const uRand = entry.leastCount / (2 * Math.sqrt(3));
    return {
      uSys,
      uRand,
      uCombined: Math.sqrt(uSys * uSys + uRand * uRand),
      unit: entry.unit,
    };
  }

  /**
   * U95 của hiệu y = x₂ − x₁ khi hai lần đọc dùng CÙNG một dụng cụ.
   * Sai số hệ thống (u_sys) giống nhau ở cả hai lần đọc nên tương quan hoàn
   * toàn (r_sys = +1) và TRIỆT TIÊU trong hiệu; chỉ sai số ngẫu nhiên còn lại:
   * u²(y) = 2·u_rand² → U95(y) = 2·√2·u_rand.
   * Đầu vào uSys/uRand là độ không đảm bảo đo CHUẨN (k = 1, xem
   * splitSystematicRandom); đầu ra U95 (k = 2). Tính qua propagateUncertainty
   * để dùng chung máy tương quan: hai số hạng +1/−1, r giữa hai lần đọc =
   * u_sys²/(u_sys²+u_rand²) (phần hệ thống chung). Trả null khi thiếu đầu vào.
   * Pure, không ném lỗi.
   */
  public static propagateDifferenceUncertainty(
    uSys: number | null | undefined,
    uRand: number | null | undefined,
  ): { expandedU95: number } | null {
    if (
      uSys === null ||
      uSys === undefined ||
      uRand === null ||
      uRand === undefined ||
      !Number.isFinite(uSys) ||
      !Number.isFinite(uRand)
    ) {
      return null;
    }
    const uReading = Math.sqrt(uSys * uSys + uRand * uRand);
    const r = uReading > 0 ? (uSys * uSys) / (uReading * uReading) : 0;
    return IsoGUMMetrologyEngine.propagateUncertainty(
      [
        { partialDerivative: 1, expandedU: 2 * uReading },
        { partialDerivative: -1, expandedU: 2 * uReading },
      ],
      [{ i: 0, j: 1, r }],
    );
  }

  /**
   * ρ = m/V — lan truyền GUM gián tiếp.
   * Đạo hàm: ∂ρ/∂m = 1/V; ∂ρ/∂V = −m/V². U_m = ±0,03 g (BAL); U(V) của hiệu
   * V₂−V₁ dùng propagateDifferenceUncertainty (Vòng 9, có tương quan):
   * hai lần đọc cùng ống đong chia sẻ sai số hệ thống nên U(V) = 0,82 ml
   * (thay vì 1,41 ml khi coi độc lập).
   * Ví dụ kiểm chứng: m = 66,25 g, V = 24,5 cm³ → ρ = 2,70 g/cm³,
   * U(ρ) = 0,09 g/cm³ → "ρ = 2,70 ± 0,09 g/cm³ (k = 2)".
   * HAI BIÊN (ghi rõ cho phòng lab xác nhận giả định r_sys = +1):
   * r = 0 (bảo thủ, Vòng 7) → ±0,16; r_sys = +1 (Vòng 9) → ±0,09.
   * Trả null khi thiếu m/V, V ≤ 0, hoặc giá trị không hữu hạn (UI hiển thị
   * "± chưa rõ", không bịa số).
   */
  public static propagateDensityUncertainty(
    massG: number | null | undefined,
    volumeCm3: number | null | undefined,
  ): PropagatedUncertaintyResult | null {
    if (
      massG === null ||
      massG === undefined ||
      volumeCm3 === null ||
      volumeCm3 === undefined ||
      !Number.isFinite(massG) ||
      !Number.isFinite(volumeCm3) ||
      volumeCm3 <= 0
    ) {
      return null;
    }
    const value = massG / volumeCm3;
    // Vòng 9: U(V) của hiệu V₂−V₁ — hai lần đọc cùng ống đong, sai số hệ
    // thống triệt tiêu (r_sys = +1) → 0,82 ml. Fallback về 1,41 ml (r = 0,
    // Vòng 7) nếu entry TT38 thiếu.
    const cylSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
      TT38_METROLOGY_CATALOG.GRADUATED_CYLINDER_100ML,
    );
    const uVolumeMl =
      IsoGUMMetrologyEngine.propagateDifferenceUncertainty(
        cylSplit?.uSys,
        cylSplit?.uRand,
      )?.expandedU95 ?? GUM_U95_VOLUME_DIFF_ML;
    const { expandedU95 } = IsoGUMMetrologyEngine.propagateUncertainty([
      { partialDerivative: 1 / volumeCm3, expandedU: GUM_U95_BALANCE_G },
      {
        partialDerivative: -massG / (volumeCm3 * volumeCm3),
        expandedU: uVolumeMl,
      },
    ]);
    const leastCount = 0.01; // g/cm³ → 2 chữ số thập phân
    return {
      value,
      expandedU95,
      roundedU95: IsoGUMMetrologyEngine.quantizeToLeastCount(expandedU95, leastCount),
      leastCount,
      unit: 'g/cm³',
      coverageFactorK: 2,
    };
  }

  /**
   * v = s/Δt — lan truyền GUM gián tiếp (Vòng 15 a.1, WF-04).
   * Đạo hàm: ∂v/∂s = 1/Δt; ∂v/∂Δt = −s/Δt². U(s) = 0 (s = 0,50 m là giá
   * trị danh nghĩa theo bố trí, không phải số đo); U(Δt) do caller truyền
   * vào (U95, k = 2) — lấy từ entry SIM_DIGITAL_STOPWATCH qua
   * splitSystematicRandom: u_rand = 0,45/(2√3) ≈ 0,13 s (chỉ có phần ngẫu
   * nhiên do lượng tử tick; instrumentalError = 0 nên u_sys = 0) →
   * U95(Δt) = 2·u_rand ≈ 0,26 s.
   * Ví dụ kiểm chứng: s = 0,50 m, Δt = 1,35 s → v = 0,37 m/s,
   * U(v) = 0,07 m/s → "v = 0,37 ± 0,07 m/s (k = 2)".
   * Vòng 76: tham số tùy chọn thứ 4 uDistanceM là U95(s) của khoảng
   * cách cổng quang (k = 2); đường cổng quang truyền U95(s) thật, đường
   * đồng hồ bấm giây bỏ trống → U(s) = 0 như trước.
   * GIỚI HẠN (ghi rõ, không bịa): U(v) chỉ tính từ lượng tử tick — thời
   * gian phản ứng bấm tay của học sinh không có giá trị khả tín nên không
   * cộng vào. Trả null khi thiếu s/Δt, Δt ≤ 0, hoặc giá trị không hữu hạn.
   */
  public static propagateVelocityUncertainty(
    distanceM: number | null | undefined,
    deltaTimeS: number | null | undefined,
    uDeltaTimeS: number | null | undefined,
    // Vòng 76: U95 của s (k = 2) — tùy chọn; null/thiếu → 0 (tương thích
    // ngược với đường đồng hồ bấm giây, fixture V15 3 tham số giữ nguyên).
    uDistanceM?: number | null,
  ): PropagatedUncertaintyResult | null {
    if (
      distanceM === null ||
      distanceM === undefined ||
      deltaTimeS === null ||
      deltaTimeS === undefined ||
      uDeltaTimeS === null ||
      uDeltaTimeS === undefined ||
      !Number.isFinite(distanceM) ||
      !Number.isFinite(deltaTimeS) ||
      !Number.isFinite(uDeltaTimeS) ||
      deltaTimeS <= 0
    ) {
      return null;
    }
    const value = distanceM / deltaTimeS;
    const { expandedU95 } = IsoGUMMetrologyEngine.propagateUncertainty([
      { partialDerivative: 1 / deltaTimeS, expandedU: uDistanceM ?? 0 },
      {
        partialDerivative: -distanceM / (deltaTimeS * deltaTimeS),
        expandedU: uDeltaTimeS,
      },
    ]);
    const leastCount = 0.01; // m/s → 2 chữ số thập phân
    return {
      value,
      expandedU95,
      roundedU95: IsoGUMMetrologyEngine.quantizeToLeastCount(expandedU95, leastCount),
      leastCount,
      unit: 'm/s',
      coverageFactorK: 2,
    };
  }

  /**
   * f = d·d′/(d+d′) — lan truyền GUM gián tiếp (Vòng 15 a.2, WF-06).
   * Đạo hàm: ∂f/∂d = d′²/(d+d′)²; ∂f/∂d′ = d²/(d+d′)². U(d) = U(d′) = U95
   * của một lần đọc trên ray quang học (entry OPTICAL_BENCH_RAIL_100CM:
   * vạch 1 vạch/cm → U95 = 2·1/(2√3) ≈ 0,58 cm). Giả định 2 lần đọc độc
   * lập (cần lab xác nhận: cùng một ray, cùng mắt đọc).
   * Ví dụ kiểm chứng: d = d′ = 20,0 cm → f = 10,00 cm, U(f) = 0,20 cm
   * → "f = 10,00 ± 0,20 cm (k = 2)".
   * GIỚI HẠN: dung sai nét ảnh của guard (0,8 cm) LỚN HƠN U95(d′) =
   * 0,58 cm — vùng nét/mờ gần biên không phân giải được bằng số đo; đây
   * là quyết định sư phạm, KHÔNG đổi dung sai. KHÔNG làm U cho
   * computedMag (độ phóng đại tính từ d, d′ — không có số đọc riêng).
   * Trả null khi thiếu d/d′, d+d′ = 0, hoặc giá trị không hữu hạn.
   */
  public static propagateLensUncertainty(
    objectDistanceCm: number | null | undefined,
    imageDistanceCm: number | null | undefined,
  ): PropagatedUncertaintyResult | null {
    if (
      objectDistanceCm === null ||
      objectDistanceCm === undefined ||
      imageDistanceCm === null ||
      imageDistanceCm === undefined ||
      !Number.isFinite(objectDistanceCm) ||
      !Number.isFinite(imageDistanceCm)
    ) {
      return null;
    }
    const sum = objectDistanceCm + imageDistanceCm;
    if (sum === 0) return null;
    const railSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
      TT38_METROLOGY_CATALOG.OPTICAL_BENCH_RAIL_100CM,
    );
    if (!railSplit) return null;
    const uReading = 2 * railSplit.uCombined; // U95 một lần đọc trên ray
    const value = (objectDistanceCm * imageDistanceCm) / sum;
    const { expandedU95 } = IsoGUMMetrologyEngine.propagateUncertainty([
      {
        partialDerivative: (imageDistanceCm * imageDistanceCm) / (sum * sum),
        expandedU: uReading,
      },
      {
        partialDerivative: (objectDistanceCm * objectDistanceCm) / (sum * sum),
        expandedU: uReading,
      },
    ]);
    const leastCount = 0.01; // cm → 2 chữ số thập phân
    return {
      value,
      expandedU95,
      roundedU95: IsoGUMMetrologyEngine.quantizeToLeastCount(expandedU95, leastCount),
      leastCount,
      unit: 'cm',
      coverageFactorK: 2,
    };
  }

  /**
   * n = sin i / sin r — lan truyền GUM gián tiếp (Vòng 16 c.2, WF-07).
   * Đạo hàm (radian): ∂n/∂i = cos i / sin r; ∂n/∂r = −sin i·cos r / sin²r.
   * u(i) = u(r) = u từ entry PROTRACTOR_360 qua splitSystematicRandom:
   * vạch nhỏ 5° → u = 5/(2√3) ≈ 1,45° (U95 ≈ 2,9°, Vòng 15 a.3).
   * KHÔNG TƯƠNG QUAN (r = 0): hai lần đọc i và r là hai lần đọc vạch độc
   * lập của học sinh; phần hệ thống của đĩa (instrumentalError = 0 trong
   * entry TT38, chưa có số lab) được coi bằng 0 nên không có thành phần
   * chung để tương quan — cần lab xác nhận nếu đĩa có sai số hệ thống.
   * Ví dụ kiểm chứng: i = 45°, r = 28,1° → n = 1,50, U(n) = 0,16
   * → "n = 1,50 ± 0,16 (k = 2)".
   * QUAN TRỌNG — KHÔNG tự tính r từ i: helper NHẬN rDeg (số đọc độc lập
   * của học sinh) làm tham số; không có Math.asin(sin i / 1,5) bên trong.
   * Tính r từ i rồi lan truyền U(n) sẽ là vòng tròn giả (Vòng 15 cấm —
   * lệnh cấm chỉ dỡ có điều kiện với tên mới + r độc lập). Trả null khi
   * thiếu i/r, sin r ≈ 0, hoặc giá trị không hữu hạn.
   */
  public static propagateRefractiveIndexUncertainty(
    incidentDeg: number | null | undefined,
    refractedDeg: number | null | undefined,
  ): PropagatedUncertaintyResult | null {
    if (
      incidentDeg === null ||
      incidentDeg === undefined ||
      refractedDeg === null ||
      refractedDeg === undefined ||
      !Number.isFinite(incidentDeg) ||
      !Number.isFinite(refractedDeg)
    ) {
      return null;
    }
    const iRad = (incidentDeg * Math.PI) / 180;
    const rRad = (refractedDeg * Math.PI) / 180;
    const sinI = Math.sin(iRad);
    const sinR = Math.sin(rRad);
    if (Math.abs(sinR) < 1e-9) return null;
    const value = sinI / sinR;
    if (!Number.isFinite(value)) return null;
    const protSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
      TT38_METROLOGY_CATALOG.PROTRACTOR_360,
    );
    if (!protSplit) return null;
    // u chuẩn (k = 1) theo độ → radian; expandedU truyền vào là U95 (k = 2).
    const uRad = (protSplit.uCombined * Math.PI) / 180;
    const { expandedU95 } = IsoGUMMetrologyEngine.propagateUncertainty([
      {
        partialDerivative: Math.cos(iRad) / sinR,
        expandedU: 2 * uRad,
      },
      {
        partialDerivative: (-sinI * Math.cos(rRad)) / (sinR * sinR),
        expandedU: 2 * uRad,
      },
    ]);
    const leastCount = 0.01; // n → 2 chữ số thập phân
    return {
      value,
      expandedU95,
      roundedU95: IsoGUMMetrologyEngine.quantizeToLeastCount(expandedU95, leastCount),
      leastCount,
      unit: '',
      coverageFactorK: 2,
    };
  }

  /**
   * R = U/I — lan truyền GUM gián tiếp.
   * Đạo hàm: ∂R/∂U = 1/I; ∂R/∂I = −U/I². U_U = ±0,03 V (VOL/DMM);
   * U_I = ±0,03 A (TT38 DC_AMMETER_3A, xem GUM_U95_CURRENT_A).
   * Ví dụ kiểm chứng: U = 6,00 V, I = 0,60 A → R = 10,00 Ω,
   * U(R) = 0,50 Ω → "R = 10,00 ± 0,50 Ω (k = 2)".
   *
   * TRUNG THỰC — TÍNH VÒNG TRÒN TRONG SIM: currentA trong solver mạch được
   * tính từ U/R (AssemblySystem.solveWiredCircuit), nên U và I KHÔNG thực
   * sự độc lập. Helper này COI U, I LÀ 2 SỐ ĐỌC ĐỘC LẬP (giả định cần phòng
   * lab xác nhận: đo U bằng DMM thang V, đo I bằng DMM thang A trên mạch thật).
   * Trả null khi thiếu U/I, I = 0, hoặc giá trị không hữu hạn.
   */
  public static propagateResistanceUncertainty(
    voltageV: number | null | undefined,
    currentA: number | null | undefined,
  ): PropagatedUncertaintyResult | null {
    if (
      voltageV === null ||
      voltageV === undefined ||
      currentA === null ||
      currentA === undefined ||
      !Number.isFinite(voltageV) ||
      !Number.isFinite(currentA) ||
      currentA === 0
    ) {
      return null;
    }
    const value = voltageV / currentA;
    const { expandedU95 } = IsoGUMMetrologyEngine.propagateUncertainty([
      { partialDerivative: 1 / currentA, expandedU: GUM_U95_VOLTAGE_V },
      {
        partialDerivative: -voltageV / (currentA * currentA),
        expandedU: GUM_U95_CURRENT_A,
      },
    ]);
    const leastCount = 0.01; // Ω → 2 chữ số thập phân
    return {
      value,
      expandedU95,
      roundedU95: IsoGUMMetrologyEngine.quantizeToLeastCount(expandedU95, leastCount),
      leastCount,
      unit: 'Ω',
      coverageFactorK: 2,
    };
  }

  /**
   * F_A = P₁ − P₂ — lan truyền GUM gián tiếp (Vòng 9, WF-09 Archimedes).
   * Hai lần đọc dùng CÙNG lực kế lò xo DYN nên sai số hệ thống triệt tiêu
   * (r_sys = +1): U(F_A) = 2√2·u_rand = 0,08 N.
   * Ví dụ kiểm chứng: P₁ = 0,65 N, P₂ = 0,41 N → F_A = 0,24 N,
   * U(F_A) = 0,08 N → "F_A = 0,24 ± 0,08 N (k = 2)".
   * HAI BIÊN: r = 0 (bảo thủ, coi độc lập) → ±0,18 N; r_sys = +1 → ±0,08 N.
   * Cần phòng lab xác nhận giả định r_sys = +1 (cùng lực kế, cùng thang đo).
   * Trả null khi thiếu P₁/P₂ hoặc giá trị không hữu hạn.
   */
  public static propagateArchimedesUncertainty(
    p1N: number | null | undefined,
    p2N: number | null | undefined,
  ): PropagatedUncertaintyResult | null {
    if (
      p1N === null ||
      p1N === undefined ||
      p2N === null ||
      p2N === undefined ||
      !Number.isFinite(p1N) ||
      !Number.isFinite(p2N)
    ) {
      return null;
    }
    const value = p1N - p2N;
    const dynSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
      TT38_METROLOGY_CATALOG.SPRING_DYNAMOMETER_5N,
    );
    const expandedU95 =
      IsoGUMMetrologyEngine.propagateDifferenceUncertainty(
        dynSplit?.uSys,
        dynSplit?.uRand,
      )?.expandedU95 ??
      // Fallback r = 0 (Vòng 7): √(U₁²+U₂²) với U một lần đọc ≈ 0,13 N.
      Math.SQRT2 * GUM_U95_DYNAMOMETER_N;
    const leastCount = 0.01; // N → 2 chữ số thập phân
    return {
      value,
      expandedU95,
      roundedU95: IsoGUMMetrologyEngine.quantizeToLeastCount(expandedU95, leastCount),
      leastCount,
      unit: 'N',
      coverageFactorK: 2,
    };
  }

  /**
   * C% = 100·m_tan/(m_nước + m_tan) — lan truyền GUM gián tiếp.
   * Đạo hàm: ∂C/∂m_tan = 100·m_nước/(m_nước+m_tan)²;
   * ∂C/∂m_nước = −100·m_tan/(m_nước+m_tan)². U mỗi khối lượng ±0,03 g (BAL).
   * Ví dụ kiểm chứng: 5,00 g / 95,00 g → C% = 5,00 %,
   * U(C) = 0,03 % → "C% = 5,00 ± 0,03 % (k = 2)".
   * Vòng 9: hai lần cân cùng cân BAL nên có tương quan r = u_sys²/u² ≈ 0,94
   * (phần hệ thống chung); U(C) thô đổi 0,0285 → 0,0271 nhưng làm tròn tới
   * gần nhất theo ĐCNN 0,01 % vẫn là ±0,03 % — tương quan KHÔNG đổi kết quả
   * hiển thị (ghi rõ, không giấu).
   *
   * TRUNG THỰC — NGUỒN GỐC m_nước CHƯA XÁC NHẬN: ChemicalSolutionSolver lấy
   * waterMassG từ state.waterMassG ?? state.liquidVolumeMl ?? 100.0
   * (dòng 135) — chưa rõ đó là khối lượng đã cân hay thể tích ống đong đổi
   * ra gam. Helper này chỉ nhận khối lượng đã có và gán U = ±0,03 g cho cả
   * hai; nếu m_nước thực ra đo bằng ống đong thì U(C) phải tính lại.
   * Trả null khi thiếu khối lượng, tổng khối lượng ≤ 0, hoặc không hữu hạn.
   */
  public static propagateMassPercentUncertainty(
    soluteMassG: number | null | undefined,
    waterMassG: number | null | undefined,
  ): PropagatedUncertaintyResult | null {
    if (
      soluteMassG === null ||
      soluteMassG === undefined ||
      waterMassG === null ||
      waterMassG === undefined ||
      !Number.isFinite(soluteMassG) ||
      !Number.isFinite(waterMassG) ||
      soluteMassG + waterMassG <= 0
    ) {
      return null;
    }
    const totalG = soluteMassG + waterMassG;
    const value = (100.0 * soluteMassG) / totalG;
    // Vòng 9: hai lần cân cùng cân BAL — hệ số tương quan giữa hai lần cân
    // r = u_sys²/(u_sys²+u_rand²) ≈ 0,94 (phần hệ thống chung). Kết quả hiển
    // thị vẫn ±0,03 % (xem ghi chú ở docstring).
    const balSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
      TT38_METROLOGY_CATALOG.DIGITAL_BALANCE_200G,
    );
    const rBal =
      balSplit && balSplit.uCombined > 0
        ? (balSplit.uSys * balSplit.uSys) / (balSplit.uCombined * balSplit.uCombined)
        : 0;
    const { expandedU95 } = IsoGUMMetrologyEngine.propagateUncertainty(
      [
        {
          partialDerivative: (100.0 * waterMassG) / (totalG * totalG),
          expandedU: GUM_U95_BALANCE_G,
        },
        {
          partialDerivative: (-100.0 * soluteMassG) / (totalG * totalG),
          expandedU: GUM_U95_BALANCE_G,
        },
      ],
      [{ i: 0, j: 1, r: rBal }],
    );
    const leastCount = 0.01; // % → 2 chữ số thập phân
    return {
      value,
      expandedU95,
      roundedU95: IsoGUMMetrologyEngine.quantizeToLeastCount(expandedU95, leastCount),
      leastCount,
      unit: '%',
      coverageFactorK: 2,
    };
  }
}

/**
 * Một số hạng lan truyền: đạo hàm riêng ∂f/∂x_i và U95 (k = 2) của x_i.
 */
export interface PropagationInput {
  /** Đạo hàm riêng ∂f/∂x_i tại điểm đo. */
  partialDerivative: number;
  /** Độ không đảm bảo đo mở rộng U95 (k = 2) của x_i, cùng đơn vị với x_i. */
  expandedU: number;
}

/** Kết quả lan truyền GUM cho một đại lượng gián tiếp. */
export interface PropagatedUncertaintyResult {
  /** Giá trị tính được của đại lượng gián tiếp. */
  value: number;
  /** U95 thô (k = 2), chưa làm tròn theo ĐCNN. */
  expandedU95: number;
  /** U95 đã làm tròn bằng quantizeToLeastCount theo ĐCNN của kết quả. */
  roundedU95: number;
  /** ĐCNN hiển thị của kết quả (vd ρ: 0,01 g/cm³ → 2 chữ số thập phân). */
  leastCount: number;
  unit: string;
  /** Hệ số phủ, luôn 2. */
  coverageFactorK: number;
}

/** U95 cân điện tử BAL (Vòng 6, TT38 DIGITAL_BALANCE_200G): ±0,03 g. */
export const GUM_U95_BALANCE_G = 0.03;
/**
 * U95 một lần đọc ống đong CYL (Vòng 6, TT38 GRADUATED_CYLINDER_100ML):
 * ±1 ml.
 */
export const GUM_U95_CYLINDER_ML = 1.0;
/**
 * U95 của hiệu thể tích V = V₂−V₁: √(1²+1²) ≈ 1,41 ml — dùng giá trị gộp
 * CHƯA làm tròn khi lan truyền; "±2 ml" chỉ là hiển thị đã làm tròn lên.
 */
export const GUM_U95_VOLUME_DIFF_ML = Math.SQRT2 * GUM_U95_CYLINDER_ML;
/** U95 vôn kế / DMM thang DCV (Vòng 6, TT38 DIGITAL_MULTIMETER_DMM): ±0,03 V. */
export const GUM_U95_VOLTAGE_V = 0.03;
/**
 * U95 ampe kế TT38 DC_AMMETER_3A (ĐCNN 0,02 A, sai số dụng cụ 0,02 A):
 * U95 = 2×√((0,01/√3)² + (0,02/√3)²) ≈ 0,0258 A → làm tròn lên theo
 * 2 chữ số thập phân của ĐCNN → ±0,03 A.
 */
export const GUM_U95_CURRENT_A = 0.03;
/**
 * U95 một lần đọc lực kế lò xo DYN (Vòng 9, TT38 SPRING_DYNAMOMETER_5N):
 * 2·√(u_sys²+u_rand²) với u_sys = 0,1/√3, u_rand = 0,1/(2√3) → ≈ 0,13 N.
 * Dùng làm fallback r = 0 cho F_A (√2 × 0,13 ≈ 0,18 N).
 */
export const GUM_U95_DYNAMOMETER_N =
  2 *
  (IsoGUMMetrologyEngine.splitSystematicRandom(
    TT38_METROLOGY_CATALOG.SPRING_DYNAMOMETER_5N,
  )?.uCombined ?? 0.0646);

