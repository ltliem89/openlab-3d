/**
 * Đợt 3B KHTN 9 (27/12/2026) — lõi lăng kính một nguồn cho Bài 7.
 * Thay công thức tuyến tính giả cũ (D = 0,85·i + 12) trong profile
 * PRM-0001 bằng hình học tia thật: Snell ở hai mặt, A = r1 + r2,
 * D = i1 + i2 − A. Lăng kính catalog: A = 60°, n = 1,52 (flint,
 * ghi trong catalog). Tán sắc: n đỏ = 1,51, n tím = 1,53 là
 * GIẢ ĐỊNH MÔ HÌNH quanh n = 1,52 (chưa đo lăng kính thật) —
 * chỉ dùng để cho thấy D tím > D đỏ, ghi nhãn tại chỗ hiển thị.
 * i1 quá nhỏ → phản xạ toàn phần ở mặt thứ hai, không có tia ló.
 */
export const PRISM_APEX_DEG = 60;
export const PRISM_N_MEAN = 1.52;
export const PRISM_N_RED_ASSUMED = 1.51;
export const PRISM_N_VIOLET_ASSUMED = 1.53;

export interface PrismResult {
  incidentDeg: number;
  refractiveIndex: number;
  r1Deg: number;
  r2Deg: number;
  /** null khi phản xạ toàn phần ở mặt thứ hai. */
  emergentDeg: number | null;
  deviationDeg: number | null;
  totalInternalReflection: boolean;
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function prismRay(incidentDeg: number, n: number = PRISM_N_MEAN): PrismResult | null {
  if (!(incidentDeg > 0 && incidentDeg < 90) || !(n > 1)) return null;
  const r1Deg = deg(Math.asin(Math.sin(rad(incidentDeg)) / n));
  const r2Deg = PRISM_APEX_DEG - r1Deg;
  const sinI2 = n * Math.sin(rad(r2Deg));
  if (sinI2 > 1) {
    return { incidentDeg, refractiveIndex: n, r1Deg, r2Deg, emergentDeg: null, deviationDeg: null, totalInternalReflection: true };
  }
  const emergentDeg = deg(Math.asin(sinI2));
  return {
    incidentDeg,
    refractiveIndex: n,
    r1Deg,
    r2Deg,
    emergentDeg,
    deviationDeg: incidentDeg + emergentDeg - PRISM_APEX_DEG,
    totalInternalReflection: false,
  };
}

/** Góc lệch cực tiểu Dmin = 2·asin(n·sin(A/2)) − A, tại i1 = i2. */
export function prismMinDeviationDeg(n: number = PRISM_N_MEAN): number {
  return 2 * deg(Math.asin(n * Math.sin(rad(PRISM_APEX_DEG / 2)))) - PRISM_APEX_DEG;
}

export interface PrismDispersion {
  red: PrismResult | null;
  mean: PrismResult | null;
  violet: PrismResult | null;
  /** D tím − D đỏ (độ), null nếu một tia không ló ra. */
  spreadDeg: number | null;
}

export function prismDispersion(incidentDeg: number): PrismDispersion {
  const red = prismRay(incidentDeg, PRISM_N_RED_ASSUMED);
  const mean = prismRay(incidentDeg, PRISM_N_MEAN);
  const violet = prismRay(incidentDeg, PRISM_N_VIOLET_ASSUMED);
  const spreadDeg =
    red?.deviationDeg != null && violet?.deviationDeg != null
      ? violet.deviationDeg - red.deviationDeg
      : null;
  return { red, mean, violet, spreadDeg };
}
