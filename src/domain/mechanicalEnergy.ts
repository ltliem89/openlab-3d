/**
 * Đợt 2 KHTN 9 (27/12/2026) — lõi năng lượng cơ một nguồn cho Bài 2/3.
 * Bi thép SPH-0001: m = 33 g (referenceMass trong catalog, verified).
 * v là tốc độ TRUNG BÌNH giữa 2 cổng quang (s/Δt đo thật), không phải
 * tốc độ tức thời tại cổng B — Wđ tính theo v trung bình này và ghi rõ.
 * Δh thả→B suy từ hình học máng photogateRun (θ = 8°, x thả −0,45 m,
 * cổng B +0,30 m): Δh = 0,75·tanθ. Bi lăn không trượt có thêm động
 * năng quay Wq = (1/5)mv² (cầu đặc) — tách riêng, không gộp lén vào
 * Wđ tịnh tiến ½mv² của chương trình KHTN 9.
 */
import {
  PHOTOGATE_ANGLE_RAD,
  PHOTOGATE_NOTCH_B_X_M,
  PHOTOGATE_RELEASE_X_M,
} from '../three-runtime/photogateRun';

export const STEEL_BALL_MASS_KG = 0.033;

export interface MechanicalEnergyResult {
  massKg: number;
  velocityAvgMps: number;
  kineticTranslationalJ: number;
  kineticRotationalJ: number;
  heightDropM: number;
  potentialDropJ: number;
  /** Cơ năng tại điểm thả (Wđ = 0, mốc thế năng tại cổng B). */
  mechanicalAtReleaseJ: number;
  /** Wđ tịnh tiến + quay theo v trung bình giữa 2 cổng. */
  kineticTotalAvgJ: number;
}

export function mechanicalEnergyFromPhotogate(opts: {
  deltaTS: number;
  spacingM: number;
  gravityMps2: number;
  massKg?: number;
}): MechanicalEnergyResult | null {
  const { deltaTS, spacingM, gravityMps2 } = opts;
  const massKg = opts.massKg ?? STEEL_BALL_MASS_KG;
  if (!(deltaTS > 0) || !(spacingM > 0) || !(gravityMps2 > 0) || !(massKg > 0)) return null;
  const v = spacingM / deltaTS;
  const heightDropM =
    (PHOTOGATE_NOTCH_B_X_M - PHOTOGATE_RELEASE_X_M) * Math.tan(PHOTOGATE_ANGLE_RAD);
  const kineticTranslationalJ = 0.5 * massKg * v * v;
  const kineticRotationalJ = 0.2 * massKg * v * v;
  const potentialDropJ = massKg * gravityMps2 * heightDropM;
  return {
    massKg,
    velocityAvgMps: v,
    kineticTranslationalJ,
    kineticRotationalJ,
    heightDropM,
    potentialDropJ,
    mechanicalAtReleaseJ: potentialDropJ,
    kineticTotalAvgJ: kineticTranslationalJ + kineticRotationalJ,
  };
}
