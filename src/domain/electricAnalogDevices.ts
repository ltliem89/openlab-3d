/**
 * OPENLAB 3D — Đợt 1 nâng cấp 27/12/2026: ampe kế / vôn kế analog kim
 * + bộ pin thật U = nℰ − Ir.
 *
 * Một nguồn sự thật: solver mạch (solveWiredCircuit) tính I/U thật từ
 * ℰ, r, R tải, R_A, R_V khai tại đây. Sai số dụng cụ chỉ ở lớp hiển
 * thị (analogDisplayReading) — không ghi đè state mạch, guard chấm
 * dùng giá trị thật của solver.
 *
 * Trần sai số hiển thị giữ nguyên bất biến hệ hiện có (0,01–0,2%):
 * lệch kim tối đa 0,2% thang đầy (CLB chốt 27/12, phương án (a) của
 * làn B — không nới cấp 2,5). Độ không chắc khi đọc đến từ ĐCNN.
 *
 * GIẢ ĐỊNH CHƯA ĐO (ghi nhãn trên thẻ thiết bị): r = 0,2 Ω/pin,
 * R_A/R_V theo thang — giá trị danh nghĩa trường học, chưa đo trên
 * thiết bị thật của trường. Hao pin theo thời gian CHƯA mô hình hóa.
 */

/** Cờ rollback đợt 1 điện: false = solver bỏ qua thiết bị analog/pin mới. */
export const ELECTRIC_ANALOG_DEVICES_ENABLED = true;

export interface AnalogMeterSpec {
  assetId: string;
  archetype: 'analog-ammeter' | 'analog-voltmeter';
  unit: 'A' | 'V';
  /** Các thang đo (giá trị đầy thang), tăng dần. */
  ranges: readonly number[];
  /** 30 vạch chia trên mặt số (chuẩn đồng hồ trường học). */
  divisions: number;
  /** Điện trở trong theo thang — vào solver như điện trở thật. */
  internalOhmsByRange: Readonly<Record<number, number>>;
  /** Lệch kim hệ thống, tỉ lệ của thang đầy (≤0,2% theo bất biến). */
  biasFractionOfFullScale: number;
}

export const ANALOG_AMMETER_SPEC: AnalogMeterSpec = {
  assetId: 'OL3D-EQP-AMA-0001',
  archetype: 'analog-ammeter',
  unit: 'A',
  ranges: [0.6, 3],
  divisions: 30,
  internalOhmsByRange: { 0.6: 0.5, 3: 0.1 },
  biasFractionOfFullScale: 0.0015,
};

export const ANALOG_VOLTMETER_SPEC: AnalogMeterSpec = {
  assetId: 'OL3D-EQP-VMA-0001',
  archetype: 'analog-voltmeter',
  unit: 'V',
  ranges: [3, 15],
  divisions: 30,
  internalOhmsByRange: { 3: 3000, 15: 15000 },
  biasFractionOfFullScale: -0.001,
};

export const BATTERY_PACK_SPEC = {
  assetId: 'OL3D-EQP-BAT-0001',
  archetype: 'battery-pack' as const,
  /** Suất điện động danh định một pin (V). */
  cellEmfV: 1.5,
  /** Điện trở trong một pin (Ω) — GIẢ ĐỊNH chưa đo, CLB chốt 27/12. */
  cellInternalOhms: 0.2,
  minCells: 1,
  maxCells: 4,
  defaultCells: 4,
};

/** Thang hợp lệ gần nhất; giá trị lạ/không khai → thang lớn nhất (an toàn kim). */
export function analogRangeOf(spec: AnalogMeterSpec, rangeMax: unknown): number {
  if (typeof rangeMax === 'number' && spec.ranges.includes(rangeMax)) return rangeMax;
  return spec.ranges[spec.ranges.length - 1];
}

export function analogInternalOhms(spec: AnalogMeterSpec, rangeMax: unknown): number {
  return spec.internalOhmsByRange[analogRangeOf(spec, rangeMax)];
}

/** ĐCNN = thang đầy / số vạch chia. */
export function analogLeastCount(spec: AnalogMeterSpec, rangeMax: unknown): number {
  return analogRangeOf(spec, rangeMax) / spec.divisions;
}

export interface AnalogDisplayReading {
  /** Giá trị đọc từ kim (đã gồm lệch dụng cụ + lượng tử ĐCNN). */
  reading: number;
  /** Tỉ lệ lệch kim so với đầy thang: 0 = vạch 0, 1 = kịch cuối, <0 ngược cực. */
  needleFraction: number;
  overrange: boolean;
  reversePolarity: boolean;
}

/**
 * Số đọc hiển thị từ giá trị thật của solver. Quá thang: kim chạm kịch
 * (needleFraction kẹp 1) + cờ overrange để UI gắn nhãn cảnh báo —
 * KHÔNG kẹp lặng lẽ thành số đọc được. Ngược cực: kim lệch dưới 0,
 * reading âm, không lấy trị tuyệt đối.
 */
export function analogDisplayReading(
  spec: AnalogMeterSpec,
  trueValue: number,
  rangeMax: unknown,
): AnalogDisplayReading {
  const range = analogRangeOf(spec, rangeMax);
  const least = range / spec.divisions;
  const biased = trueValue + spec.biasFractionOfFullScale * range;
  const overrange = biased > range;
  const reversePolarity = biased < 0;
  const needleFraction = Math.max(-0.08, Math.min(1, biased / range));
  const quantized = Math.round(biased / least) * least;
  const reading = overrange
    ? range
    : Number(quantized.toFixed(least < 0.1 ? 2 : 1));
  return { reading, needleFraction, overrange, reversePolarity };
}

/** Số pin hợp lệ 1–4 (nguyên); giá trị lạ → mặc định 4. */
export function batteryCellCountOf(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return BATTERY_PACK_SPEC.defaultCells;
  }
  return Math.max(
    BATTERY_PACK_SPEC.minCells,
    Math.min(BATTERY_PACK_SPEC.maxCells, Math.round(value)),
  );
}

export function batteryEmfV(cellCount: unknown): number {
  return batteryCellCountOf(cellCount) * BATTERY_PACK_SPEC.cellEmfV;
}

export function batteryInternalOhms(cellCount: unknown): number {
  return batteryCellCountOf(cellCount) * BATTERY_PACK_SPEC.cellInternalOhms;
}

/** U_cực = nℰ − I·(n·r) — công thức gốc, solver giải mạch đầy đủ. */
export function batteryTerminalVoltageV(cellCount: unknown, currentA: number): number {
  return batteryEmfV(cellCount) - currentA * batteryInternalOhms(cellCount);
}
