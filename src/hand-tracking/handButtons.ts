// ---------------------------------------------------------------------------
// Vòng 61 — Luật tap-3D cho tay: registry nút bấm 3D + hit-test THUẦN.
// Thiết kế: docs/implementation/THIET_KE_V61_TAP_3D.md §1.1–§1.5, §2.
// Bài học Wei Wu #1 (HOC_KY_THUAT_DIEU_KHIEN_TU_VIDEO_WEI_WU.md §2.2, L1):
// mỗi nút ghi thêm cạnh synapse nó kích hoạt — registry là dữ liệu cho V67
// thắp sáng cạnh (tap = xung vào mạng, không chỉ bấm nút).
//
// Module này THUẦN (không import React/App/viewport): hit-test chỉ đọc neo
// + điểm tay. Neo do viewport tính từ scene graph (buildHandButtonAnchors)
// rồi App đưa vào ctx của reducer tap — reducer không bao giờ chạm THREE.
// ---------------------------------------------------------------------------
import type { BenchPoint } from './handMath';

export type HandButtonId =
  | 'tare'
  | 'balance-power'
  | 'psu-power'
  | 'psu-voltage'
  | 'lamp-beam-mode'
  | 'laser-beam-0'
  | 'laser-beam-1'
  | 'laser-beam-2'
  | 'burner-flame'
  // Vòng 75: chốt thả bi trên máng + nút reset trên cổng B.
  | 'photogate-release'
  | 'photogate-reset';

/**
 * Bán kính trúng khởi điểm (m) — CHƯA CHỐT, chờ số đo nhiễu Z của V58
 * (thiết kế §2.0). Tiền lệ: hitbox cầu vô hình r = 26 mm của chốt PSU
 * (ProceduralLabModels.ts:7541–7545) — cùng nguyên tắc "vùng bấm rộng hơn
 * hình vẽ". Đặt thành hằng số có tên để hiệu chuẩn sau, KHÔNG chốt số cuối.
 */
export const HAND_BUTTON_HIT_RADIUS_M = 0.026;
/** Cửa sổ cao cho hit-test cầu (m) — CHƯA CHỐT, chờ V58 (§2.0). */
export const HAND_BUTTON_SPHERE_HALF_HEIGHT_M = 0.02;
/**
 * Hộp rocker: XZ ~20×14 mm (rocker 18×12 mm + biên ~1 mm mỗi bên),
 * cao ±15 mm — CHƯA CHỐT, chờ V58 + đo bước 0 V61 (§2.5). Tâm 2 rocker
 * kề nhau cách 22 mm nên KHÔNG dùng cầu (cầu r = 26 mm sẽ chồng nhau).
 */
export const HAND_BUTTON_ROCKER_HALF_X_M = 0.01;
export const HAND_BUTTON_ROCKER_HALF_Z_M = 0.007;
export const HAND_BUTTON_ROCKER_HALF_HEIGHT_M = 0.015;
/**
 * Vùng "gần trúng" cho lý do tap trượt (§1.4): chụm trong 50 mm quanh neo
 * mà không trúng hitbox → hiện lý do "chưa tới nút" 1 lần. Chụm xa nút thì
 * im lặng như cũ (tránh spam khi học sinh chụm hụt lúc định cầm vật).
 */
export const HAND_BUTTON_NEAR_MISS_RADIUS_M = 0.05;
/** Cửa sổ cao của vùng "gần trúng" (m). */
export const HAND_BUTTON_NEAR_MISS_HALF_HEIGHT_M = 0.03;


export type HandButtonHitShape =
  | { kind: 'sphere'; radiusM: number; halfHeightM: number }
  | { kind: 'box'; halfXM: number; halfZM: number; halfHeightM: number };

/** Neo nút 3D — vị trí thế giới của mesh nút, theo tọa độ bàn. */
export interface HandButtonAnchor {
  buttonId: HandButtonId;
  instanceId: string;
  /** X trên mặt bàn (m). */
  x: number;
  /** Cao độ neo trên mặt bàn (m) — worldY trừ BENCH_SURFACE_Y. */
  heightM: number;
  /** Z trên mặt bàn (m). */
  z: number;
  /** Yaw của instance (rad) — hộp rocker xoay theo; cầu không cần. */
  yawRad: number;
  shape: HandButtonHitShape;
  /** Cạnh synapse nút này kích hoạt (dữ liệu cho V67 — xem bảng trên). */
  synapseEdgeIds: string[];
}

function hitTestShape(anchor: HandButtonAnchor, point: BenchPoint): boolean {
  const dx = point.x - anchor.x;
  const dz = point.z - anchor.z;
  const dh = point.heightM - anchor.heightM;
  if (anchor.shape.kind === 'sphere') {
    return (
      dx * dx + dz * dz <= anchor.shape.radiusM * anchor.shape.radiusM &&
      Math.abs(dh) <= anchor.shape.halfHeightM
    );
  }
  // Hộp: xoay điểm về hệ local của instance (quay quanh Y theo yaw).
  // Local→world: x' = lx·cos + lz·sin, z' = −lx·sin + lz·cos (three.js
  // rotation.y); đảo lại: lx = dx·cos − dz·sin, lz = dx·sin + dz·cos.
  const c = Math.cos(anchor.yawRad);
  const s = Math.sin(anchor.yawRad);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return (
    Math.abs(lx) <= anchor.shape.halfXM &&
    Math.abs(lz) <= anchor.shape.halfZM &&
    Math.abs(dh) <= anchor.shape.halfHeightM
  );
}

/**
 * Tìm nút trúng tại điểm tap — nút nào trúng thì trả về nút đó. Nếu nhiều
 * nút trúng cùng lúc (2 cầu PSU chồng nhau 8 mm — rocker và núm cách nhau
 * 44 mm < 2×26 mm), nút có tâm gần điểm tap nhất thắng. Tap vào khe giữa
 * 2 hộp rocker (8 mm) không trúng hộp nào → trả null (KHÔNG có luật
 * "rocker gần nhất thắng" — thiết kế §2.5).
 */
export function findHandButtonPress(
  anchors: readonly HandButtonAnchor[],
  point: BenchPoint,
): HandButtonAnchor | null {
  let best: HandButtonAnchor | null = null;
  let bestD2 = Number.POSITIVE_INFINITY;
  for (const a of anchors) {
    if (!hitTestShape(a, point)) continue;
    const d2 = (point.x - a.x) * (point.x - a.x) + (point.z - a.z) * (point.z - a.z);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = a;
    }
  }
  return best;
}

/** Điểm tap có nằm trong vùng "gần trúng" của nút nào không (§1.4). */
export function isNearHandButton(
  anchors: readonly HandButtonAnchor[],
  point: BenchPoint,
): boolean {
  for (const a of anchors) {
    const dx = point.x - a.x;
    const dz = point.z - a.z;
    const dh = point.heightM - a.heightM;
    if (
      dx * dx + dz * dz <=
        HAND_BUTTON_NEAR_MISS_RADIUS_M * HAND_BUTTON_NEAR_MISS_RADIUS_M &&
      Math.abs(dh) <= HAND_BUTTON_NEAR_MISS_HALF_HEIGHT_M
    ) {
      return true;
    }
  }
  return false;
}

