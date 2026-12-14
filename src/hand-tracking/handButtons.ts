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

/** Điểm tay có đang nằm trong hitbox của đúng neo nút này không.
 *  GĐ1 Iron Man 14/12/2026: dwell bấm nút dùng để hủy khi tay rời nút. */
export function isHandButtonHit(
  anchor: HandButtonAnchor,
  point: BenchPoint,
): boolean {
  return hitTestShape(anchor, point);
}

/** Khoảng cách XZ từ điểm tay tới tâm neo (m) — phân xử hòa affordance. */
export function handAnchorDistanceM(
  anchor: { x: number; z: number },
  point: BenchPoint,
): number {
  return Math.hypot(point.x - anchor.x, point.z - anchor.z);
}

// ---------------------------------------------------------------------------
// GĐ1 Iron Man 14/12/2026 — sửa nút thắt tap + P1-1 chụm-kéo tuyến tính.
// Lộ trình: LO-TRINH-NANG-CAP-DIEU-KHIEN-TAY-IRONMAN-2026-12-14.md §3
// (P1-1, arbitration) + §5 GĐ1. Arbitration một-chủ, vị trí của 2 cử chỉ
// mới: cursor DOM (panel, thắng tuyệt đối) > đang cầm vật > zoom↔quay >
// twist > affordance bộ phận con (dwell nút / kéo slider — cùng bậc, hòa
// thì không đoán) > cầm vật cha / chọn vật. Dwell/drag chỉ khởi động tại
// sự kiện 'grab' (chụm đã giữ ≥150 ms theo HandIntentMachine) khi tay
// rảnh và điểm chụm trúng hitbox bộ phận — lướt qua khi đang chụm từ nơi
// khác không bao giờ kích hoạt (chống Midas touch).
// ---------------------------------------------------------------------------

/**
 * Thời gian chụm giữ THÊM trên nút (ms, tính từ sự kiện 'grab' — lúc đó
 * chụm đã bền ≥150 ms) để dwell bấm nút. Tổng thời gian chụm ≈ 600 ms,
 * trong dải thử 500–800 ms của lộ trình §2/§4 (dwell có vòng tiến trình
 * cho nút nhỏ). CHƯA CHỐT — chờ đo tay thật 20 lượt (oan ≤1/20, đúng ý
 * ≥16/20); không nới/thu theo harness.
 */
export const HAND_BUTTON_DWELL_MS = 450;

/**
 * Hòa affordance nút↔slider: cả hai hitbox cùng trúng mà tâm cách điểm
 * chụm chênh nhau < 5 mm thì KHÔNG đoán (lộ trình §3 arbitration: thắng
 * rõ mới khóa) — phiên tay khóa affordance tới khi buông chụm, không
 * cầm vật cha thay thế.
 */
export const HAND_AFFORDANCE_TIE_M = 0.005;

/** Bán kính hitbox tay cầm slider (m) — đường kính 52 mm ≥ 26 mm (P1-1). */
export const HAND_SLIDER_HIT_RADIUS_M = 0.026;
/** Cửa sổ cao hitbox slider (m) — cùng tiền lệ nút cầu. */
export const HAND_SLIDER_HALF_HEIGHT_M = 0.02;
/** Vùng chết đầu kéo (m): dịch dọc trục ≤6 mm giá trị không đổi (P1-1). */
export const HAND_SLIDER_DEAD_ZONE_M = 0.006;
/** Kéo quá 12 mm = đã cam kết kéo, hủy khả năng tap (P1-1). */
export const HAND_SLIDER_TAP_CANCEL_M = 0.012;

/**
 * Neo tay cầm slider/van trượt 3D — viewport tính từ scene graph như neo
 * nút (buildHandButtonAnchors), App đưa qua ctx của reducer. Giá trị chốt
 * qua đúng đường chuột inspector: handlePartChange(stateKey, value) →
 * profile.evaluateOutputs → onUpdateInstanceState (parity, guard đọc
 * state như chuột; reducer không ghi instanceState trực tiếp).
 */
export interface HandSliderAnchor {
  /** Định danh bộ phận (partId của DeviceControlProfile, vd 'rheostat_slider'). */
  sliderId: string;
  instanceId: string;
  /** Khóa state inspector ghi (vd 'rheostatOhms') — đúng stateKey chuột dùng. */
  stateKey: string;
  /** Tâm tay cầm hiện tại trên bàn (m). */
  x: number;
  heightM: number;
  z: number;
  /**
   * Trục điều khiển đơn vị trong tọa độ bàn (x, cao, z) — hướng tăng giá
   * trị. Slider ngang: trục XZ theo yaw instance; slider đứng (kẹp cao):
   * trục cao. Viewport chịu trách nhiệm chuẩn hóa; reducer tự chuẩn hóa
   * lại phòng thủ, trục suy biến (độ dài ~0) thì không kéo được.
   */
  axis: readonly [number, number, number];
  /** Hành trình tay (m) ứng với toàn dải [min, max] sau vùng chết. */
  travelM: number;
  min: number;
  max: number;
  /** Bước chốt như input range chuột (0/thiếu = liên tục). */
  step?: number;
}

/** Điểm tay có trúng hitbox tay cầm slider này không (cầu XZ + cửa cao). */
export function isHandSliderHit(
  anchor: HandSliderAnchor,
  point: BenchPoint,
): boolean {
  const dx = point.x - anchor.x;
  const dz = point.z - anchor.z;
  return (
    dx * dx + dz * dz <= HAND_SLIDER_HIT_RADIUS_M * HAND_SLIDER_HIT_RADIUS_M &&
    Math.abs(point.heightM - anchor.heightM) <= HAND_SLIDER_HALF_HEIGHT_M
  );
}

/** Tìm slider trúng tại điểm chụm — nhiều slider chồng nhau thì tâm gần nhất thắng. */
export function findHandSliderPress(
  anchors: readonly HandSliderAnchor[],
  point: BenchPoint,
): HandSliderAnchor | null {
  let best: HandSliderAnchor | null = null;
  let bestD2 = Number.POSITIVE_INFINITY;
  for (const a of anchors) {
    if (!isHandSliderHit(a, point)) continue;
    const d2 = (point.x - a.x) * (point.x - a.x) + (point.z - a.z) * (point.z - a.z);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = a;
    }
  }
  return best;
}

/**
 * Giá trị slider theo quỹ đạo kéo — thuần. Chiếu độ dịch tay lên trục
 * điều khiển (thành phần vuông trục bỏ qua: kéo lệch trục không đổi giá
 * trị), trừ vùng chết 6 mm, đổi ra tỉ lệ hành trình, cộng vào giá trị lúc
 * bắt đầu kéo, kẹp [min, max], chốt bước như chuột. Trục suy biến hoặc
 * hành trình ≤0 → giữ nguyên giá trị đầu (không bịa chuyển động).
 */
export function handSliderDragValue(
  anchor: HandSliderAnchor,
  startValue: number,
  startPoint: BenchPoint,
  point: BenchPoint,
): number {
  const [ax, ay, az] = anchor.axis;
  const axisLen = Math.hypot(ax, ay, az);
  if (!Number.isFinite(axisLen) || axisLen < 1e-9 || !(anchor.travelM > 0)) {
    return startValue;
  }
  const projM =
    ((point.x - startPoint.x) * ax +
      (point.heightM - startPoint.heightM) * ay +
      (point.z - startPoint.z) * az) /
    axisLen;
  if (Math.abs(projM) <= HAND_SLIDER_DEAD_ZONE_M) return startValue;
  const effectiveM = projM - Math.sign(projM) * HAND_SLIDER_DEAD_ZONE_M;
  const raw =
    startValue + (effectiveM / anchor.travelM) * (anchor.max - anchor.min);
  const clamped = Math.min(anchor.max, Math.max(anchor.min, raw));
  const step = anchor.step ?? 0;
  if (!(step > 0)) return clamped;
  const snapped = anchor.min + Math.round((clamped - anchor.min) / step) * step;
  // Làm tròn 10 chữ số thập phân để chốt bước không sinh 10.300000000001
  // (chuột parseFloat từ input range cho số sạch tương đương).
  const clean = Math.round(snapped * 1e10) / 1e10;
  return Math.min(anchor.max, Math.max(anchor.min, clean));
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

