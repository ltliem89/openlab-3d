/**
 * Vòng 62 (§2.2) — Bộ đếm "chuột can thiệp" cho M8 (đo trung thực: chỉ đếm,
 * không loại trừ "chuột cần thiết").
 *
 * Module THUẦN (không React, không DOM lúc import — an toàn cho script tsx):
 * trạng thái đếm + phiên đo sống trong module; phía DOM chỉ có 1 listener
 * capture `pointerdown` gắn qua initMouseInterventionTracking() (gọi 1 lần
 * từ LabViewport3D khi mount — xem ghi chú D-5b bên dưới).
 *
 * Quy tắc đếm (khóa bằng script verify-vong62):
 * - D-5: chỉ đếm chuột thật. Cú bấm chuột thật LUÔN có 1 pointerdown thật
 *   (isTrusted === true, pointerType === 'mouse') đi trước trong cùng task,
 *   cách nhau mili-giây. Con trỏ-tay V53 bấm nút DOM bằng el.click() tổng hợp
 *   (HandCameraPanel.tsx:1175 — KHÔNG có pointerdown trước đó), phím Enter
 *   cũng không có pointerdown, tap tay-3D không qua DOM click — nên "có
 *   pointerdown chuột thật gần đây" phân biệt đúng chuột thật với mọi đường
 *   tay/bàn phím. Cửa sổ 5 s là rộng rãi (thực tế là ms); đường dương tính
 *   giả là 1 cú bấm tổng hợp xảy ra trong 5 s sau 1 pointerdown chuột thật
 *   lên đúng nút workflow. Vòng 64 đưa 3 nút đồng hồ + nút chọn bài vào
 *   allowlist data-hand-clickable của V53 nên đường dương tính giả này nay
 *   TỒN TẠI (con trỏ-tay bấm nút đồng hồ trong 5 s sau pointerdown chuột
 *   thật bị đếm nhầm 1 lần) — biện pháp chặn là quy trình đo: mở bài bằng
 *   F1 (startWorkflow reset bộ đếm) hoặc chờ > 5 s sau pointerdown chuột
 *   cuối trước khi bắt đầu luồng tay đo (doc V64 §2.8). Thu hẹp cửa sổ 5 s
 *   là follow-up của vòng sở hữu bộ đếm, không bắt buộc trước buổi đo đầu.
 * - D-5b: listener capture gắn ở document (không phải ở nút) nên 1 chỗ ghi
 *   nhận cho mọi điểm gắn — không cần luồn event qua ~12 call-site onClick
 *   (kết luận bước 0 §5.0 mục 3: choke handleQuickLabAction tồn tại nhưng
 *   signature (action, instanceId) không mang event; luồn event sẽ cascade
 *   sang prop-type của 3 nút bọc ở App + 9 nút inspector ở viewport).
 * - D-6: chỉ đếm can thiệp đổi trạng thái. Kéo vật chỉ đếm khi raycast đã
 *   xác nhận kéo được vật (pendingGrab được set); xoay camera ghi riêng
 *   (kind 'camera-orbit' → getCameraOrbitCount(), Vòng 64 §2.8 — chỉ đổi
 *   góc nhìn, không đổi trạng thái thí nghiệm, không tính vào cổng M8
 *   "0 chuột"; vẫn chỉ ghi khi camera đã thực sự chuyển động — orbit
 *   'change' đầu tiên sau 'start') — bấm trượt vào khoảng trống / click
 *   không di chuyển không đếm; lăn wheel zoom không đếm (không có
 *   pointerdown trước đó — đúng liệt kê §2.2 điểm 1: chỉ kéo vật hoặc
 *   xoay/quay camera bằng kéo).
 * - D-7: phiên đo = 1 lần chạy workflow; reset ở startWorkflow (engine gọi);
 *   số đếm giữ nguyên sau khi workflow kết thúc cho tới lần start tiếp theo.
 */

export type MouseInterventionKind = 'canvas-drag' | 'dom-control' | 'camera-orbit';

/** Cửa sổ "pointerdown chuột thật gần đây" (ms) — thực tế là mili-giây. */
export const MOUSE_INTERVENTION_RECENT_MS = 5000;

let count = 0;
// Vòng 64 (§2.8): số lần xoay camera để nhìn — đếm riêng, không vào cổng
// M8 "0 chuột" (getMouseInterventionCount chỉ gồm dom-control + canvas-drag).
let orbitCount = 0;
let sessionWorkflowId: string | null = null;
let lastRealMousePointerDownMs = -Infinity;
// Vòng 63 (QĐ-36(f)): đếm "tap châm lửa bị guard từ chối" cho M8 — số lần
// + key lý do đầu tiên của lần từ chối gần nhất, đọc được bằng script.
// Đếm theo phiên bài như bộ đếm chuột (reset ở startMouseInterventionSession).
let wf11TapRejectionCount = 0;
let wf11TapRejectionLastKey: string | null = null;

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** Kiểm trực tiếp trên event (dùng khi event có sẵn — vd canvas pointerdown). */
export function isRealMouseEvent(e: {
  isTrusted: boolean;
  pointerType?: string;
}): boolean {
  return e.isTrusted === true && e.pointerType === 'mouse';
}

/**
 * Ghi nhận 1 pointerdown (gọi từ listener capture ở document). Chỉ ghi mốc
 * khi là chuột thật — chuột giả/touch/bút không chạm tới mốc này.
 * Nhận object tối thiểu để script kiểm chứng gọi trực tiếp không cần DOM.
 */
export function notePointerDownEvent(e: {
  isTrusted: boolean;
  pointerType?: string;
}): void {
  if (isRealMouseEvent(e)) lastRealMousePointerDownMs = nowMs();
}

/** Có pointerdown chuột thật trong cửa sổ gần đây không (D-5). */
export function wasRecentRealMousePointerDown(now: number = nowMs()): boolean {
  return now - lastRealMousePointerDownMs <= MOUSE_INTERVENTION_RECENT_MS;
}

/**
 * Gắn listener capture pointerdown ở document (gọi 1 lần khi mount; trả về
 * hàm gỡ). An toàn khi chạy ngoài trình duyệt (script tsx): không có
 * document thì trả về no-op, không throw.
 */
export function initMouseInterventionTracking(): () => void {
  if (typeof document === 'undefined') return () => {};
  const onPointerDown = (e: PointerEvent): void => notePointerDownEvent(e);
  document.addEventListener('pointerdown', onPointerDown, true);
  return () => document.removeEventListener('pointerdown', onPointerDown, true);
}

/** Bắt đầu 1 phiên đo mới (engine gọi trong startWorkflow — D-7). */
export function startMouseInterventionSession(workflowId: string): void {
  sessionWorkflowId = workflowId;
  count = 0;
  orbitCount = 0;
  wf11TapRejectionCount = 0;
  wf11TapRejectionLastKey = null;
}

/**
 * Vòng 63 (QĐ-36(f)): +1 tap châm lửa WF-11 bị guard stack từ chối.
 * `reasonKey` = key lý do ĐẦU TIÊN fail theo thứ tự stack (predicate
 * checkWf11HeatingStack) — handler App gọi ngay trước notify/return ở
 * nhánh từ chối; hành vi học sinh thấy không đổi.
 */
export function recordWf11TapRejection(reasonKey: string): void {
  wf11TapRejectionCount += 1;
  wf11TapRejectionLastKey = reasonKey;
}

export function getWf11TapRejectionCount(): number {
  return wf11TapRejectionCount;
}

export function getWf11TapRejectionLastKey(): string | null {
  return wf11TapRejectionLastKey;
}

/**
 * +1 can thiệp (dùng khi event đã kiểm trực tiếp — vd kéo vật trên canvas).
 * Vòng 64 (§2.8): 'camera-orbit' vào số đếm xoay riêng (chỉ đổi góc nhìn),
 * các kind còn lại vào số đếm M8 "chuột đổi trạng thái thí nghiệm".
 */
export function recordMouseIntervention(kind: MouseInterventionKind): void {
  if (kind === 'camera-orbit') {
    orbitCount += 1;
  } else {
    count += 1;
  }
}

/**
 * +1 can thiệp nếu cú bấm vừa rồi là chuột thật (D-5 qua cửa sổ pointerdown
 * gần đây). Trả về true khi đã đếm, false khi bỏ qua (tay/bàn phím/lập trình).
 * Dùng ở choke DOM (handleQuickLabAction, nút châm lửa) và orbit 'change'.
 */
export function recordMouseInterventionIfRealMouse(
  kind: MouseInterventionKind,
): boolean {
  if (!wasRecentRealMousePointerDown()) return false;
  count += 1;
  return true;
}

export function getMouseInterventionCount(): number {
  return count;
}

/** Vòng 64 (§2.8): số lần xoay camera để nhìn trong phiên (cột riêng của phiếu đo M8). */
export function getCameraOrbitCount(): number {
  return orbitCount;
}

export function getMouseInterventionSession(): string | null {
  return sessionWorkflowId;
}
