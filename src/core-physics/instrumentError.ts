/**
 * OPENLAB 3D — Sai số dụng cụ thực tế (user chốt 12/12/2026: 0,01–0,2%).
 *
 * Nguyên tắc:
 *  - Giá trị vật lý THẬT trong instanceState giữ nguyên — guard/chấm điểm
 *    đọc giá trị thật, dung sai guard hiện có (lực ±0,02 N ≈ 4%, dòng 5%,
 *    áp 0,1 V, muối ±0,2 g/10 g = 2%, góc ±2°) đều lớn hơn nhiều sai số
 *    hiển thị tối đa 0,2% nên học sinh đọc đúng số trên dụng cụ vẫn qua.
 *  - Lớp HIỂN THỊ số đọc mới mang sai số dụng cụ: lệch hệ thống cố định
 *    theo từng instance (mỗi chiếc cân/đồng hồ lệch một mức ổn định trong
 *    phiên, xác định tất định từ instanceId) + nhiễu nhỏ ở chữ số cuối
 *    (đổi theo nhịp thời gian, như số nhảy nhẹ của dụng cụ hiện số thật).
 *  - Độ lớn lệch hệ thống nằm trong khoảng user chốt 0,01–0,2% giá trị đo.
 *    Chỗ dụng cụ THCS thật lệch khỏi khoảng này ghi rõ ở cột `realNoteVi`
 *    để user quyết (vd nhiệt kế rượu ±0,5–1 °C, lực kế ±0,1 N = 2% thang
 *    đo, ampe/vôn kế analog cấp chính xác 2,5 = 2,5% thang đo, ống đong
 *    ±0,5 ml, đĩa chia độ vạch 5°) — mô phỏng vẫn kẹp trong 0,01–0,2%
 *    theo lệnh user, không tự nới.
 *  - Số 0 thật hiển thị đúng 0 (cân đã trừ bì/về 0, đồng hồ hở mạch):
 *    dụng cụ thật đã chuẩn 0 thì không lệch ở điểm 0.
 */

export interface InstrumentErrorSpec {
  /** Tên dụng cụ THCS tương ứng. */
  labelVi: string;
  /** Độ chia nhỏ nhất (ĐCNN) của dụng cụ thật. */
  leastCount: number;
  unit: string;
  /** Thông số chính xác điển hình của nhà sản xuất / TT38. */
  realSpecVi: string;
  /** Ghi chú chỗ thực tế lệch khỏi khoảng 0,01–0,2% (rỗng = khớp). */
  realNoteVi: string;
  /** Khoảng độ lớn lệch hệ thống mô phỏng, % giá trị đo (trong 0,01–0,2). */
  biasPctRange: [number, number];
  /** Biên nhiễu chữ số cuối, % giá trị đo. */
  noisePct: number;
  /**
   * 'reading' = % của giá trị đo; 'fullScale' = % của thang đo (nhiệt độ
   * °C, pH: % của số đọc không có nghĩa vật lý gần 0).
   */
  basis: 'reading' | 'fullScale';
  fullScale?: number;
}

/** Bảng sai số theo assetId — đối chiếu dụng cụ THCS thật 12/12/2026. */
export const INSTRUMENT_ERROR_SPECS: Record<string, InstrumentErrorSpec> = {
  'OL3D-EQP-BAL-0001': {
    labelVi: 'Cân điện tử hiện số 500 g',
    leastCount: 0.01, unit: 'g',
    realSpecVi: 'ĐCNN 0,01 g; sai số dụng cụ TT38 ±0,02 g',
    realNoteVi: '±0,02 g ≈ 0,02% ở 100 g nhưng >0,2% khi cân dưới 10 g — mô phỏng kẹp % nên vật nhẹ lệch ít hơn thật',
    biasPctRange: [0.01, 0.08], noisePct: 0.01, basis: 'reading',
  },
  'OL3D-EQP-CYL-0001': {
    labelVi: 'Ống đong thủy tinh 100 ml',
    leastCount: 1, unit: 'ml',
    realSpecVi: 'Vạch chia 1 ml; dung sai TT38 ±0,5 ml',
    realNoteVi: '±0,5 ml = 0,5% ở 100 ml, lớn hơn trần 0,2% — mô phỏng kẹp 0,2%, thị sai meniscus đã có riêng',
    biasPctRange: [0.05, 0.2], noisePct: 0, basis: 'reading',
  },
  'OL3D-EQP-BKR-0001': {
    labelVi: 'Cốc thủy tinh chia độ 250 ml',
    leastCount: 25, unit: 'ml',
    realSpecVi: 'Vạch chia thô ~25 ml, chỉ ước lượng thể tích',
    realNoteVi: 'Thực tế đọc cốc sai số vài % — mô phỏng kẹp 0,2% theo lệnh user',
    biasPctRange: [0.1, 0.2], noisePct: 0, basis: 'reading',
  },
  'OL3D-EQP-DYN-0001': {
    labelVi: 'Lực kế lò xo 5 N',
    leastCount: 0.1, unit: 'N',
    realSpecVi: 'ĐCNN 0,1 N; sai số TT38 ±0,1 N',
    realNoteVi: '±0,1 N = 2% thang đo 5 N, ~20% khi đo 0,49 N — mô phỏng kẹp 0,2% giá trị đo',
    biasPctRange: [0.05, 0.2], noisePct: 0.02, basis: 'reading',
  },
  'OL3D-EQP-CAL-0001': {
    labelVi: 'Thước cặp du xích 150 mm',
    leastCount: 0.02, unit: 'mm',
    realSpecVi: 'Du xích 0,02 mm; sai số ±0,02–0,03 mm',
    realNoteVi: 'Khớp khoảng user ở vật ≥10 mm',
    biasPctRange: [0.01, 0.1], noisePct: 0, basis: 'reading',
  },
  'OL3D-EQP-RUL-0001': {
    labelVi: 'Thước thẳng 30 cm',
    leastCount: 1, unit: 'mm',
    realSpecVi: 'Vạch chia 1 mm; sai số đọc ±0,5 mm',
    realNoteVi: '±0,5 mm >0,2% khi đo dưới 250 mm — mô phỏng kẹp 0,2%',
    biasPctRange: [0.05, 0.2], noisePct: 0, basis: 'reading',
  },
  'OL3D-EQP-THM-0001': {
    labelVi: 'Nhiệt kế chất lỏng −10…110 °C',
    leastCount: 1, unit: '°C',
    realSpecVi: 'ĐCNN 1 °C; sai số TT38 ±0,5 °C (nhiệt kế rượu THCS ±1 °C)',
    realNoteVi: '% của số đọc °C không có nghĩa gần 0 °C; lấy % thang đo 120 °C → lệch 0,12–0,24 °C, vẫn nhỏ hơn thật ±0,5–1 °C',
    biasPctRange: [0.1, 0.2], noisePct: 0.02, basis: 'fullScale', fullScale: 120,
  },
  'OL3D-EQP-STR-0001': {
    labelVi: 'Máy khuấy từ gia nhiệt (hiển thị nhiệt độ)',
    leastCount: 1, unit: '°C',
    realSpecVi: 'Cảm biến nhiệt hiển thị 1 °C, sai số ±1 °C điển hình',
    realNoteVi: 'Như nhiệt kế: % thang đo, nhỏ hơn thật',
    biasPctRange: [0.1, 0.2], noisePct: 0.02, basis: 'fullScale', fullScale: 120,
  },
  'OL3D-EQP-AMP-0001': {
    labelVi: 'Ampe kế hiện số DC',
    leastCount: 0.01, unit: 'A',
    realSpecVi: 'Hiện số trường học ±(0,5% + vài chữ số); analog cấp chính xác 2,5 = ±2,5% thang đo',
    realNoteVi: 'Cả hai đều lớn hơn trần 0,2% — mô phỏng kẹp theo lệnh user',
    biasPctRange: [0.05, 0.2], noisePct: 0.02, basis: 'reading',
  },
  'OL3D-EQP-VOL-0001': {
    labelVi: 'Vôn kế hiện số DC',
    leastCount: 0.01, unit: 'V',
    realSpecVi: 'Hiện số ±(0,5% + vài chữ số); analog cấp chính xác 2,5 = ±2,5% thang đo',
    realNoteVi: 'Lớn hơn trần 0,2% — mô phỏng kẹp theo lệnh user',
    biasPctRange: [0.05, 0.2], noisePct: 0.02, basis: 'reading',
  },
  'OL3D-EQP-DMM-0001': {
    labelVi: 'Đồng hồ đo điện đa năng hiện số (DMM)',
    leastCount: 0.01, unit: 'V',
    realSpecVi: 'DCV ±(0,5% + 2 chữ số) điển hình; TT38 sai số 0,02 V',
    realNoteVi: '0,5% lớn hơn trần 0,2% — mô phỏng kẹp theo lệnh user',
    biasPctRange: [0.03, 0.15], noisePct: 0.02, basis: 'reading',
  },
  'OL3D-EQP-GLV-0001': {
    labelVi: 'Điện kế nhạy (galvanometer)',
    leastCount: 1, unit: 'µA',
    realSpecVi: 'Kim analog cấp chính xác 2,5 điển hình',
    realNoteVi: '2,5% thang đo lớn hơn trần 0,2% nhiều — mô phỏng kẹp',
    biasPctRange: [0.1, 0.2], noisePct: 0.05, basis: 'reading',
  },
  'OL3D-EQP-PHO-0001': {
    labelVi: 'Cổng quang điện A',
    leastCount: 0.001, unit: 's',
    realSpecVi: 'Timer 0,001 s; sai số kích hoạt ±0,001–0,002 s',
    realNoteVi: 'Khớp khoảng user ở Δt ≥0,5 s',
    biasPctRange: [0.01, 0.1], noisePct: 0.01, basis: 'reading',
  },
  'OL3D-EQP-PHO-0002': {
    labelVi: 'Cổng quang điện B (LCD Δt)',
    leastCount: 0.001, unit: 's',
    realSpecVi: 'Timer 0,001 s; sai số kích hoạt ±0,001–0,002 s',
    realNoteVi: 'Khớp khoảng user ở Δt ≥0,5 s',
    biasPctRange: [0.01, 0.1], noisePct: 0.01, basis: 'reading',
  },
  'OL3D-EQP-PHM-0001': {
    labelVi: 'Máy đo pH hiện số',
    leastCount: 0.01, unit: 'pH',
    realSpecVi: 'ĐCNN 0,01 pH; sai số ±0,01–0,05 pH sau hiệu chuẩn',
    realNoteVi: '% của pH không có nghĩa (thang log); lấy % thang 14 → lệch 0,014–0,028 pH, khớp thực tế',
    biasPctRange: [0.1, 0.2], noisePct: 0.02, basis: 'fullScale', fullScale: 14,
  },
  'OL3D-EQP-PSU-0001': {
    labelVi: 'Nguồn điện hạ áp 3–12 V (hiển thị điện áp ra)',
    leastCount: 0.1, unit: 'V',
    realSpecVi: 'Hiển thị 0,1 V; sai số ±1% điển hình',
    realNoteVi: '1% lớn hơn trần 0,2% — mô phỏng kẹp',
    biasPctRange: [0.05, 0.2], noisePct: 0.01, basis: 'reading',
  },
  'OL3D-EQP-OBN-0001': {
    labelVi: 'Giá quang học 90 cm có thước chia độ',
    leastCount: 1, unit: 'cm',
    realSpecVi: 'Vạch chia 1 cm; đọc vị trí ±0,5 cm',
    realNoteVi: '±0,5 cm >0,2% ở khoảng cách thường dùng — mô phỏng kẹp 0,2%',
    biasPctRange: [0.05, 0.2], noisePct: 0, basis: 'reading',
  },
  'OL3D-EQP-SLB-0001': {
    labelVi: 'Bảng chia độ 360° (góc tới/khúc xạ)',
    leastCount: 5, unit: '°',
    realSpecVi: 'Vạch nhỏ 5°, đọc góc ±2,5°',
    realNoteVi: 'Thực tế lệch hàng độ — mô phỏng kẹp 0,2% giá trị góc theo lệnh user',
    biasPctRange: [0.1, 0.2], noisePct: 0, basis: 'reading',
  },
  'OL3D-EQP-WDP-1000': {
    labelVi: 'Bình chứa nước van xả định lượng 1000 ml',
    leastCount: 10, unit: 'ml',
    realSpecVi: 'Vạch định lượng thô, sai số vài ml',
    realNoteVi: 'Mô phỏng kẹp 0,2%',
    biasPctRange: [0.05, 0.2], noisePct: 0, basis: 'reading',
  },
  'OL3D-EQP-OVF-0001': {
    labelVi: 'Bình tràn Eureka 250 ml',
    leastCount: 1, unit: 'ml',
    realSpecVi: 'Thể tích tràn đọc qua ống đong, sai số như ống đong',
    realNoteVi: 'Như ống đong: thật ±0,5 ml, mô phỏng kẹp 0,2%',
    biasPctRange: [0.05, 0.2], noisePct: 0, basis: 'reading',
  },
};

/** Trần sai số hiển thị user chốt (% giá trị đo / thang đo). */
export const INSTRUMENT_ERROR_MAX_PCT = 0.2;
export const INSTRUMENT_ERROR_MIN_PCT = 0.01;

/** Băm tất định chuỗi → [0,1) (FNV-1a), ổn định giữa các lần render. */
function hash01(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * Lệch hệ thống cố định của một instance, % (có dấu, độ lớn trong
 * biasPctRange của dụng cụ, luôn trong 0,01–0,2%). Null nếu asset không
 * phải dụng cụ đo trong bảng.
 */
export function instrumentBiasPct(assetId: string, instanceId: string): number | null {
  const spec = INSTRUMENT_ERROR_SPECS[assetId];
  if (!spec) return null;
  const [lo, hi] = spec.biasPctRange;
  const mag = lo + hash01(`${assetId}:${instanceId}:bias`) * (hi - lo);
  const sign = hash01(`${assetId}:${instanceId}:sign`) < 0.5 ? -1 : 1;
  return sign * mag;
}

/**
 * Số đọc hiển thị = giá trị thật + lệch hệ thống instance + nhiễu chữ số
 * cuối, lượng tử hóa theo `displayStep` (mặc định ĐCNN). Giá trị thật 0
 * hiển thị 0. Asset ngoài bảng → trả nguyên giá trị.
 * `timeMs` cấp nhịp nhiễu (mặc định Date.now); truyền cố định để test.
 */
export function applyInstrumentError(
  assetId: string,
  instanceId: string,
  trueValue: number,
  opts: { displayStep?: number; timeMs?: number; withNoise?: boolean } = {},
): number {
  const spec = INSTRUMENT_ERROR_SPECS[assetId];
  if (!spec || !Number.isFinite(trueValue) || trueValue === 0) return trueValue;
  const biasPct = instrumentBiasPct(assetId, instanceId) ?? 0;
  const base = spec.basis === 'fullScale' ? (spec.fullScale ?? 0) : Math.abs(trueValue);
  let shown = trueValue + (base * biasPct) / 100;
  if (spec.noisePct > 0 && opts.withNoise !== false) {
    // Trần user chốt áp cho TỔNG sai số hiển thị: biên nhiễu hiệu dụng bị
    // kẹp để |lệch hệ thống| + nhiễu ≤ 0,2% (trước đây bias 0,2% + nhiễu
    // 0,02–0,05% có thể đẩy tổng tới 0,25% ở 8 dụng cụ).
    const noiseEffPct = Math.min(
      spec.noisePct,
      Math.max(0, INSTRUMENT_ERROR_MAX_PCT - Math.abs(biasPct)),
    );
    const bucket = Math.floor((opts.timeMs ?? Date.now()) / 700);
    const n = hash01(`${assetId}:${instanceId}:noise:${bucket}`) * 2 - 1;
    shown += (base * noiseEffPct * n) / 100;
  }
  const step = opts.displayStep ?? spec.leastCount;
  if (step > 0) shown = Math.round(shown / step) * step;
  // Tránh -0 và nhiễu dấu phẩy động ở chữ số hiển thị.
  return Number(shown.toFixed(10)) + 0;
}

/**
 * Biên sai số hiển thị tối đa (đơn vị đo) tại một giá trị — guard dùng để
 * cộng dung sai: đọc đúng số lệch tối đa vẫn phải qua.
 */
export function instrumentErrorBound(
  assetId: string,
  trueValue: number,
  displayStep?: number,
): number {
  const spec = INSTRUMENT_ERROR_SPECS[assetId];
  if (!spec || !Number.isFinite(trueValue)) return 0;
  const base = spec.basis === 'fullScale' ? (spec.fullScale ?? 0) : Math.abs(trueValue);
  const [, hi] = spec.biasPctRange;
  // Lượng tử hóa theo bước hiển thị thực tế (inspector hiện mịn hơn ĐCNN
  // analog ở lực kế 0,01 N / đĩa độ 0,1°), mặc định ĐCNN.
  // Tổng |lệch| + nhiễu bị kẹp ở trần 0,2% trong applyInstrumentError.
  const totalPct = Math.min(hi + spec.noisePct, INSTRUMENT_ERROR_MAX_PCT);
  return (base * totalPct) / 100 + (displayStep ?? spec.leastCount) / 2;
}
