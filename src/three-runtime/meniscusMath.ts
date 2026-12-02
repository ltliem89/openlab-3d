/**
 * OPENLAB 3D — Vòng 11 (a): GÓC NHÌN MẶT CONG (MENISCUS) — helper thuần túy.
 *
 * Tính góc nhìn của camera so với phương nằm ngang tại đáy mặt cong của
 * ống đong, để phát hiện ngộ nhận đọc thể tích không ngang tầm mắt.
 *
 * - Cả hai vị trí đầu vào đều ở TỌA ĐỘ WORLD (Y đã gồm BENCH_SURFACE_Y):
 *   camera.position của Three.js và vị trí đáy ống (positionM[0],
 *   BENCH_SURFACE_Y + positionM[1], positionM[2]).
 * - meniscusY = đáy ống + thể tích × 0,001746 m (tiết diện ống
 *   π·13,5² ≈ 5,726 cm² → 1 ml ≈ 0,1746 cm chiều cao; giả định bán kính
 *   lòng trong R = 13,5 mm giống default của
 *   IsoGUMMetrologyEngine.calculateParallaxError).
 * - θ = atan2(camY − meniscusY, khoảng cách ngang) — độ, > 0 = nhìn từ
 *   trên xuống. Khoảng cách ngang < 0,05 m (camera gần như ngay trên đầu
 *   ống) → θ = 85° (coi là "không đọc được", vẫn trigger).
 * - Ngưỡng trigger 7,5°: ΔV = π·R³·tan θ / 1000 ≈ 7,73·tan θ ml;
 *   ΔV = 1 ml (ĐCNN ống đong) ⇔ θ = 7,37°; 7,5° cho ΔV ≈ 1,02 ml.
 */
export const MENISCUS_TRIGGER_ANGLE_DEG = 7.5;
export const MENISCUS_CYL_INNER_RADIUS_MM = 13.5;
/** Chiều cao cột nước tăng thêm cho mỗi ml (m/ml), với R = 13,5 mm. */
export const MENISCUS_ML_TO_HEIGHT_M = 0.001746;

export function computeMeniscusViewAngleDeg(
  camWorldPosM: readonly [number, number, number],
  cylBaseWorldPosM: readonly [number, number, number],
  baseLiquidLevelMl: number,
): number {
  const meniscusY = cylBaseWorldPosM[1] + baseLiquidLevelMl * MENISCUS_ML_TO_HEIGHT_M;
  const dx = camWorldPosM[0] - cylBaseWorldPosM[0];
  const dz = camWorldPosM[2] - cylBaseWorldPosM[2];
  const horizontalM = Math.hypot(dx, dz);
  if (horizontalM < 0.05) return 85;
  const thetaRad = Math.atan2(camWorldPosM[1] - meniscusY, horizontalM);
  return (thetaRad * 180) / Math.PI;
}
