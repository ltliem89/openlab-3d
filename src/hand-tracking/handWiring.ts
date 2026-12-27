// ---------------------------------------------------------------------------
// Iron Man Ngày 3 (21/12/2026) — luật thuần nối dây điện + van bằng tay,
// thăng cấp từ nguyên mẫu offline handWiringPrototype.ts vào đường tay
// thật (sau cờ rollback HAND_WIRING_ENABLED / HAND_VALVE_ENABLED: tắt
// cờ = App không cấp neo, tay chạy đường cũ nguyên vẹn).
//
// Khác nguyên mẫu ở điểm khớp mô hình dây thật (scene.circuitWires):
// dây không có cực cố định và một cọc mang được nhiều dây (chuột cho
// phép), nên đích hợp lệ = thiết bị khác + chưa có dây trùng cặp.
// Cực tính chỉ quyết màu dây + cảnh báo sai jack như chuột.
//
// Luật an toàn (rà tĩnh Ngày 3):
// - Cọc PSU cách nhau 17 mm, jack DMM 24 mm — nhỏ hơn cầu hit nút
//   r = 26 mm: phân xử gần-tâm-nhất thắng rõ, hai cọc chênh khoảng
//   cách < 5 mm = hòa → KHÔNG đoán (khóa affordance tới khi buông).
// - Chỉ buông trong 30 mm quanh cọc đích mới nối; ngoài vùng = không
//   nối. TUYỆT ĐỐI không mang fallback chuột "thiết bị gần nhất
//   0,28 m tự chọn terminal" sang tay.
// - Hover chỉ tô màu/nhãn, không bao giờ tự nối; mất dấu = hủy kéo.
// ---------------------------------------------------------------------------
import { handFuncEnabled, type BenchPoint } from './handMath';
import { HAND_AFFORDANCE_TIE_M } from './handButtons';

/** Cờ rollback nối dây bằng tay: false = không cấp neo cọc cho tay. */
export const HAND_WIRING_ENABLED = true;
/** Cờ rollback van bằng tay: false = không cấp neo van cho tay. */
export const HAND_VALVE_ENABLED = true;

/** Bán kính bắt đầu kéo dây quanh tâm cọc (m) — gần-tâm phân xử hòa. */
export const HAND_TERMINAL_GRAB_RADIUS_M = 0.02;
/** Cửa sổ cao bắt đầu kéo dây (m). */
export const HAND_TERMINAL_HALF_HEIGHT_M = 0.025;
/** Bán kính dính khi buông quanh cọc đích (m) — lộ trình 30 mm. */
export const HAND_WIRE_SNAP_RADIUS_M = 0.03;
/** Bán kính hitbox van (m) — như nút cầu r = 26 mm. */
export const HAND_VALVE_HIT_RADIUS_M = 0.026;
/** Cửa sổ cao hitbox van (m). */
export const HAND_VALVE_HALF_HEIGHT_M = 0.02;

/**
 * 24/12/2026 tối (tay thật: di chuyển được vật nhưng không điều
 * khiển được khóa van/nối dây): hitbox cũ cọc r20 mm / van r26 mm,
 * cửa cao ±20–25 mm — nhỏ hơn nhiễu Z tay thật + người dùng không
 * nhìn thấy điểm trúng (vòng chỉ hiện SAU khi đã dwell/kéo dây) nên
 * chụm toàn trúng vật cha. Gói chức năng (cờ openlab:hand-func):
 * cọc r46 mm, dính dây r48 mm, van r68 mm (vòng 4; vòng 2 r58 σ20 van hụt khóa tiệm cận 9,5% đo B vòng 3), cửa cao ±50 mm;
 * phân xử gần-tâm + hòa không đoán GIỮ NGUYÊN (cọc PSU 17 mm
 * vẫn không bị đoán nhầm), affordance thắng cầm vật cha trong vùng
 * chức năng là chủ ý. Cờ tắt về đúng số cũ.
 */
export function handTerminalGrabRadiusM(): number {
  return handFuncEnabled() ? 0.046 : HAND_TERMINAL_GRAB_RADIUS_M;
}
export function handTerminalHalfHeightM(): number {
  return handFuncEnabled() ? 0.05 : HAND_TERMINAL_HALF_HEIGHT_M;
}
export function handWireSnapRadiusM(): number {
  return handFuncEnabled() ? 0.048 : HAND_WIRE_SNAP_RADIUS_M;
}
export function handValveHitRadiusM(): number {
  return handFuncEnabled() ? 0.068 : HAND_VALVE_HIT_RADIUS_M;
}
export function handValveHalfHeightM(): number {
  return handFuncEnabled() ? 0.05 : HAND_VALVE_HALF_HEIGHT_M;
}
/** Bán kính tiệm cận hiện vòng sáng dẫn tay tới điểm chức năng. */
export const HAND_FUNC_APPROACH_RADIUS_M = 0.075;
/** Biên hòa affordance gói chức năng: 5 mm khóa 24% lượt ngắm σ10
 *  giữa 2 cọc cách 17 mm (đo B 24/12 tối) — 1,0 mm (vòng 2, hòa σ10 7,5%→; 0,8 mm sai cọc 6% nên không giữ) + vòng vàng dẫn
 *  đường khi hòa thay im lặng; gần-tâm vẫn thắng, hòa thật không đoán. */
export function handAffordanceTieM(): number {
  return handFuncEnabled() ? 0.001 : HAND_AFFORDANCE_TIE_M;
}

/** Neo cọc nối dây — viewport tính từ bảng terminal + yaw instance. */
export interface HandTerminalAnchor {
  instanceId: string;
  terminalId: string;
  polarity: 'pos' | 'neg' | null;
  labelShortVi: string;
  x: number;
  heightM: number;
  z: number;
  /** Khóa "instanceId:terminalId" các đầu kia đang nối vào cọc này. */
  wiredToKeys: string[];
}

export type HandValveId = 'stopcock_valve' | 'dispenser_valve_tap';

/** Neo van boolean — viewport tính từ mesh khóa/vòi thật, fail-closed. */
export interface HandValveAnchor {
  valveId: HandValveId;
  instanceId: string;
  x: number;
  heightM: number;
  z: number;
}

export function terminalKey(instanceId: string, terminalId: string): string {
  return `${instanceId}:${terminalId}`;
}

function distXZ(a: { x: number; z: number }, point: BenchPoint): number {
  return Math.hypot(point.x - a.x, point.z - a.z);
}

export type HandTerminalPick =
  | { kind: 'hit'; anchor: HandTerminalAnchor; distanceM: number }
  | { kind: 'ambiguous'; anchors: [HandTerminalAnchor, HandTerminalAnchor] }
  | { kind: 'none' };

/**
 * Chọn cọc tại điểm chụm: trong bán kính bắt + cửa cao, gần tâm nhất
 * thắng rõ (chênh ≥ HAND_AFFORDANCE_TIE_M so với cọc thứ hai); hòa
 * trong biên hẹp = ambiguous, caller khóa affordance không đoán.
 */
export function pickHandTerminal(
  anchors: readonly HandTerminalAnchor[],
  point: BenchPoint,
  radiusM: number = handTerminalGrabRadiusM(),
): HandTerminalPick {
  const near = anchors
    .filter((a) => Math.abs(point.heightM - a.heightM) <= handTerminalHalfHeightM())
    .map((a) => ({ a, d: distXZ(a, point) }))
    .filter((c) => c.d <= radiusM)
    .sort((p, q) => p.d - q.d);
  if (near.length === 0) return { kind: 'none' };
  const [first, second] = near;
  if (second && second.d - first.d < handAffordanceTieM()) {
    return { kind: 'ambiguous', anchors: [first.a, second.a] };
  }
  return { kind: 'hit', anchor: first.a, distanceM: first.d };
}

/** Van trúng tại điểm chụm — gần tâm nhất thắng (van cách xa nhau). */
export function findHandValvePress(
  anchors: readonly HandValveAnchor[],
  point: BenchPoint,
): HandValveAnchor | null {
  let best: HandValveAnchor | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const a of anchors) {
    if (Math.abs(point.heightM - a.heightM) > handValveHalfHeightM()) continue;
    const d = distXZ(a, point);
    if (d <= handValveHitRadiusM() && d < bestD) {
      best = a;
      bestD = d;
    }
  }
  return best;
}

export function isHandValveHit(anchor: HandValveAnchor, point: BenchPoint): boolean {
  return (
    distXZ(anchor, point) <= handValveHitRadiusM() &&
    Math.abs(point.heightM - anchor.heightM) <= handValveHalfHeightM()
  );
}

export type HandWireHover =
  | { kind: 'none' }
  | { kind: 'valid'; anchor: HandTerminalAnchor }
  | { kind: 'invalid'; anchor: HandTerminalAnchor; reason: 'same-instance' | 'duplicate' }
  | { kind: 'ambiguous'; anchors: [HandTerminalAnchor, HandTerminalAnchor] };

/**
 * Hover đích khi đang kéo dây từ `source`: cọc gần nhất trong bán kính
 * dính 30 mm quyết định màu/nhãn. Chỉ hiển thị — không tạo dây.
 * Cọc nguồn tự nó bị loại khỏi ứng viên (kéo về chỗ cũ = không nối).
 */
export function handWireHover(
  source: HandTerminalAnchor,
  anchors: readonly HandTerminalAnchor[],
  point: BenchPoint,
): HandWireHover {
  const candidates = anchors.filter(
    (a) => !(a.instanceId === source.instanceId && a.terminalId === source.terminalId),
  );
  const pick = pickHandTerminal(candidates, point, handWireSnapRadiusM());
  if (pick.kind === 'none') return { kind: 'none' };
  if (pick.kind === 'ambiguous') return { kind: 'ambiguous', anchors: pick.anchors };
  const target = pick.anchor;
  if (target.instanceId === source.instanceId) {
    return { kind: 'invalid', anchor: target, reason: 'same-instance' };
  }
  if (source.wiredToKeys.includes(terminalKey(target.instanceId, target.terminalId))) {
    return { kind: 'invalid', anchor: target, reason: 'duplicate' };
  }
  return { kind: 'valid', anchor: target };
}

export type HandWireDrop =
  | { action: 'connect'; target: HandTerminalAnchor }
  | { action: 'reject'; reason: 'same-instance' | 'duplicate' | 'ambiguous' }
  | { action: 'free-drop' };

/**
 * Kết quả buông tay: chỉ connect khi hover valid. Ngoài 30 mm =
 * free-drop (không fallback thiết bị gần nhất như chuột), hòa/cấm =
 * reject không trượt sang cọc hợp lệ xa hơn.
 */
export function evaluateHandWireDrop(
  source: HandTerminalAnchor,
  anchors: readonly HandTerminalAnchor[],
  point: BenchPoint,
): HandWireDrop {
  const hover = handWireHover(source, anchors, point);
  switch (hover.kind) {
    case 'valid':
      return { action: 'connect', target: hover.anchor };
    case 'invalid':
      return { action: 'reject', reason: hover.reason };
    case 'ambiguous':
      return { action: 'reject', reason: 'ambiguous' };
    case 'none':
      return { action: 'free-drop' };
  }
}
