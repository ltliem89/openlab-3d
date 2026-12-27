/**
 * Đợt 2 KHTN 9 (27/12/2026) — lõi cảm ứng điện từ một nguồn cho Bài 14.
 * Trước đợt này có HAI nguồn số lệch nhau: profile cuộn dây tính
 * ℰ(mV) = 12,5·v(cm/s), solver Faraday tính ℰ = −N·kΦ·v = −4·v(m/s).
 * Nay một nguồn duy nhất tại đây (theo solver Faraday): cuộn N = 500
 * vòng, kΦ = dΦ/dz = 8,0×10⁻³ Wb/m là GIẢ ĐỊNH MÔ HÌNH (chưa đo cuộn
 * thật), ℰ = −N·kΦ·v. LED đỏ/xanh chỉ sáng khi |ℰ| ≥ 1,65 V (ngưỡng
 * mở LED ghi giả định), tức |v| ≥ 41,25 cm/s.
 */
export const INDUCTION_COIL_TURNS = 500;
export const INDUCTION_FLUX_GRADIENT_WB_PER_M = 8.0e-3;
export const INDUCTION_LED_THRESHOLD_V = 1.65;

export interface InductionResult {
  magnetSpeedCmS: number;
  emfV: number;
  led: 'red' | 'green' | 'off';
}

export function inductionFromMagnetSpeedCmS(magnetSpeedCmS: number): InductionResult {
  const vMps = magnetSpeedCmS / 100;
  const emfV = -INDUCTION_COIL_TURNS * INDUCTION_FLUX_GRADIENT_WB_PER_M * vMps;
  const led =
    Math.abs(emfV) < INDUCTION_LED_THRESHOLD_V ? 'off' : magnetSpeedCmS > 0 ? 'red' : 'green';
  return { magnetSpeedCmS, emfV, led };
}
