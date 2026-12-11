/**
 * Vòng 67 §2.4 — Hằng số exploded view (tách xem trong thiết bị).
 *
 * Tỉ lệ đĩa cân : loadcell = 2:1 (60 mm : 30 mm) là tỉ lệ chốt QĐ-13:
 * thu hẹp cắt vòng cung/nhãn, không đổi tỉ lệ này và không đổi thang t 0→1.
 * Offset chỉ là offset vẽ — không đổi instanceState/transform logic/guard.
 */

/** Archetype được tách (chỉ 2 thiết bị theo gói §2.4). */
export const EXPLODABLE_ARCHETYPES = ['electronic-balance', 'optical-lamp'] as const;

/** Đĩa cân + neo đo + vật dock trên đĩa nâng theo Y (m) tại t = 1. */
export const EXPLODE_PAN_RISE_M = 0.06;
/** Loadcell nâng theo Y (m) tại t = 1 — đúng 1/2 đĩa (tỉ lệ 2:1). */
export const EXPLODE_LOADCELL_RISE_M = 0.03;
/** Vỏ đèn quang học trượt −X (m) tại t = 1. */
export const EXPLODE_LAMP_BARREL_SLIDE_M = 0.08;

/** Vị trí Y gốc của loadcell trong case cân (m, tọa độ local của root cân). */
export const LOADCELL_BASE_Y_M = 0.046;
/** Vị trí Y gốc của neo đo cân (m). */
export const BALANCE_ANCHOR_BASE_Y_M = 0.068;

export interface ExplodeOffsets {
  panRiseM: number;
  loadcellRiseM: number;
  anchorRiseM: number;
  dockedOnPanRiseM: number;
  lampBarrelSlideXM: number;
}

/** Offset vẽ theo mức tách t (kẹp 0..1) — hàm thuần cho script kiểm chứng. */
export function explodeOffsetsAt(t: number): ExplodeOffsets {
  const c = Math.max(0, Math.min(1, t));
  return {
    panRiseM: EXPLODE_PAN_RISE_M * c,
    loadcellRiseM: EXPLODE_LOADCELL_RISE_M * c,
    anchorRiseM: EXPLODE_PAN_RISE_M * c,
    dockedOnPanRiseM: EXPLODE_PAN_RISE_M * c,
    lampBarrelSlideXM: -EXPLODE_LAMP_BARREL_SLIDE_M * c,
  };
}

/** Tên sự kiện HandCameraPanel phát mức tách cho viewport áp offset. */
export const EXPLODE_EVENT = 'openlab:explode-view';

export interface ExplodeEventDetail {
  instanceId: string | null;
  t: number;
}
