/**
 * Đợt 3B KHTN 9 (27/12/2026) — lõi Bài 1 nhận biết dụng cụ, hóa
 * chất và an toàn. Nhiệm vụ kéo thả thật trên bàn: đưa đúng dụng
 * cụ ĐO vào khay giữa bàn, và giữ lọ hóa chất cách xa đèn cồn.
 * Vùng khay/khoảng cách an toàn là quy ước bố trí của bài (ghi rõ,
 * không phải số đo vật lí): khay |x| ≤ 0,30 m và |z| ≤ 0,25 m
 * quanh tâm bàn; hóa chất cách nguồn nhiệt ≥ 0,50 m.
 */
export const MEASURING_ASSET_IDS = [
  'OL3D-EQP-BAL-0001', // cân điện tử — đo khối lượng
  'OL3D-EQP-CYL-0001', // ống đong — đo thể tích
  'OL3D-EQP-DYN-0001', // lực kế — đo lực
  'OL3D-EQP-RUL-0001', // thước thẳng — đo độ dài
  'OL3D-EQP-THM-0001', // nhiệt kế — đo nhiệt độ
] as const;

export const CHEMICAL_ASSET_ID = 'OL3D-EQP-NAC-0001';
export const HEAT_SOURCE_ASSET_ID = 'OL3D-EQP-ALC-0001';
export const TRAY_HALF_X_M = 0.3;
export const TRAY_HALF_Z_M = 0.25;
export const CHEMICAL_HEAT_MIN_DISTANCE_M = 0.5;

export interface BenchPoint { assetId: string; xM: number; zM: number }

export function inTray(p: BenchPoint): boolean {
  return Math.abs(p.xM) <= TRAY_HALF_X_M && Math.abs(p.zM) <= TRAY_HALF_Z_M;
}

export interface LabIntroResult {
  measuringInTray: string[];
  measuringMissing: string[];
  chemicalHeatDistanceM: number | null;
  chemicalSafe: boolean;
}

export function evaluateLabIntro(points: BenchPoint[]): LabIntroResult {
  const byId = new Map(points.map((p) => [p.assetId, p]));
  const measuringInTray = MEASURING_ASSET_IDS.filter((id) => {
    const p = byId.get(id);
    return p !== undefined && inTray(p);
  });
  const measuringMissing = MEASURING_ASSET_IDS.filter((id) => !measuringInTray.includes(id));
  const chem = byId.get(CHEMICAL_ASSET_ID);
  const heat = byId.get(HEAT_SOURCE_ASSET_ID);
  const chemicalHeatDistanceM =
    chem && heat ? Math.hypot(chem.xM - heat.xM, chem.zM - heat.zM) : null;
  return {
    measuringInTray: [...measuringInTray],
    measuringMissing: [...measuringMissing],
    chemicalHeatDistanceM,
    chemicalSafe:
      chemicalHeatDistanceM !== null &&
      chemicalHeatDistanceM >= CHEMICAL_HEAT_MIN_DISTANCE_M,
  };
}
