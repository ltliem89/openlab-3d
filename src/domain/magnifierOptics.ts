/**
 * Đợt 3B KHTN 9 (27/12/2026) — lõi kính lúp một nguồn cho Bài 10.
 * Kính lúp catalog MAG-0001: f = 5 cm, G = 5x. Quy ước chương
 * trình: khoảng nhìn rõ ngắn nhất Đ = 25 cm, độ bội giác ngắm
 * chừng ở vô cực G = Đ/f. Ảnh ảo: 1/f = 1/d + 1/d′ với d < f cho
 * d′ âm (cùng phía vật), độ phóng đại dài k = |d′|/d = f/(f−d).
 * Trước đợt này profile ghi k vào ô "độ bội giác" — nay tách rõ
 * G (góc) và k (dài), một nguồn cho profile + guard.
 */
export const MAGNIFIER_FOCAL_CM = 5;
export const NEAR_POINT_CM = 25;

export interface MagnifierResult {
  objectDistanceCm: number;
  focalCm: number;
  /** G = Đ/f, ngắm chừng ở vô cực. */
  angularMagnification: number;
  /** d′ âm: ảnh ảo cùng phía vật; null khi d ≥ f (không còn ảnh ảo phóng đại). */
  virtualImageDistanceCm: number | null;
  /** k = f/(f−d); null khi d ≥ f. */
  linearMagnification: number | null;
  usable: boolean;
}

export function magnifierFromObjectDistance(
  objectDistanceCm: number,
  focalCm: number = MAGNIFIER_FOCAL_CM,
): MagnifierResult | null {
  if (!(objectDistanceCm > 0) || !(focalCm > 0)) return null;
  const angularMagnification = NEAR_POINT_CM / focalCm;
  if (objectDistanceCm >= focalCm) {
    return {
      objectDistanceCm, focalCm, angularMagnification,
      virtualImageDistanceCm: null, linearMagnification: null, usable: false,
    };
  }
  const dPrime = -(objectDistanceCm * focalCm) / (focalCm - objectDistanceCm);
  return {
    objectDistanceCm, focalCm, angularMagnification,
    virtualImageDistanceCm: dPrime,
    linearMagnification: focalCm / (focalCm - objectDistanceCm),
    usable: true,
  };
}
