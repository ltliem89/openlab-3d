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

/**
 * Đợt 3B KHTN 9 Bài 4 — công và công suất của trọng lực trên đoạn
 * cổng A→B của máng nghiêng, cùng một nguồn hình học với Bài 2/3.
 * Thành phần trọng lực dọc máng F = mg·sinθ, quãng đường dọc máng
 * s = spacing/cosθ, công A = F·s = mg·Δh (Δh = spacing·tanθ),
 * công suất trung bình P = A/Δt với Δt đo thật bằng cổng quang.
 * Bỏ qua ma sát lăn trong mô hình này — ghi rõ khi hiển thị, vì
 * công thật của trọng lực vẫn là mg·Δh bất kể ma sát (ma sát chỉ
 * ăn vào động năng, không đổi công của trọng lực).
 */
export interface WorkPowerResult {
  forceAlongSlopeN: number;
  distanceAlongSlopeM: number;
  heightDropM: number;
  workJ: number;
  avgPowerW: number;
  deltaTS: number;
}

export function workPowerFromPhotogate(opts: {
  deltaTS: number;
  spacingM: number;
  gravityMps2: number;
  massKg?: number;
}): WorkPowerResult | null {
  const { deltaTS, spacingM, gravityMps2 } = opts;
  const massKg = opts.massKg ?? STEEL_BALL_MASS_KG;
  if (!(deltaTS > 0) || !(spacingM > 0) || !(gravityMps2 > 0) || !(massKg > 0)) return null;
  const forceAlongSlopeN = massKg * gravityMps2 * Math.sin(PHOTOGATE_ANGLE_RAD);
  const distanceAlongSlopeM = spacingM / Math.cos(PHOTOGATE_ANGLE_RAD);
  const heightDropM = spacingM * Math.tan(PHOTOGATE_ANGLE_RAD);
  const workJ = forceAlongSlopeN * distanceAlongSlopeM;
  return {
    forceAlongSlopeN,
    distanceAlongSlopeM,
    heightDropM,
    workJ,
    avgPowerW: workJ / deltaTS,
    deltaTS,
  };
}
