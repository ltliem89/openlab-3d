/**
 * Vòng 79: cầu nối tay → canvas mạng nơ-ron (PointerEvent tổng hợp).
 *
 * Module thuần (không DOM, không React — test được như handCursor.ts):
 * panel đọc kênh dữ liệu `canvas.dataset.handCanvasData` (quyết 10-A),
 * truyền vào đây; cầu nối trả danh sách sự kiện tổng hợp để panel phát
 * lên chính phần tử canvas. Mọi logic chuột hiện có của modal (hit-test
 * chuột, chọn nút/cạnh, kéo ra bàn, pan, zoom, chấm điểm thử thách)
 * chạy lại y nguyên — mirror, không re-implement.
 *
 * Ba điểm chốt T5 #18:
 * - 9-A1: cổng giữ tại điểm down + snap tâm nút gần nhất; hit = null
 *   (vùng trống) miễn cổng cho pan ngay từ khung đầu.
 * - 10-A: kênh dataset (vị trí màn hình + bán kính + cờ lọc + cạnh +
 *   camera), dự phòng 10-C chỉ khi đo harness thấy chi phí không chấp
 *   nhận được.
 * - 11-A: chống reset oan — không phát pointerdown thứ hai trong
 *   280 ms sau down trước (khớp hằng double-click của modal); wheel
 *   zoom 2 tay theo bước có tích lũy (1 bước = ×1,1 của modal).
 *
 * Ngưỡng tay: hit nút gần nhất trong `radius + 24`, hit cạnh gần nhất
 * trong 24 px, ngưỡng kéo 24 px do cổng thực thi (giá trị khởi điểm,
 * chưa đo — hiệu chỉnh ở M9f). Ngưỡng chuột 8 px/14 px/280 ms của
 * modal giữ nguyên, không sửa ở đây.
 *
 * Q3 gói §6 (dwell trên cạnh) chưa chốt → dwell chỉ chọn nút; cạnh
 * chỉ chọn bằng chụm (ghi doc vòng, chờ quyết Q3).
 */

export const HAND_CANVAS_SLACK_PX = 24;
export const HAND_CANVAS_DRAG_GATE_PX = 24;
export const HAND_CANVAS_EDGE_HIT_PX = 24;
export const HAND_CANVAS_RESET_GUARD_MS = 280;
export const HAND_CANVAS_DWELL_MS = 700;
export const HAND_CANVAS_PINCH_HOLD_MS = 150;
export const HAND_CANVAS_WHEEL_STEP = 1.1;

export interface HandCanvasNode {
  id: string;
  /** Tâm màn hình (px CSS trong canvas, gốc góc trên-trái canvas). */
  x: number;
  y: number;
  /** Bán kính màn hình = radius × zoom. */
  r: number;
  /** true = đang bị lọc ẩn (không hit được). */
  filtered: boolean;
}

export interface HandCanvasEdge {
  source: string;
  target: string;
}

export interface HandCanvasData {
  nodes: HandCanvasNode[];
  edges: HandCanvasEdge[];
  cam: { x: number; y: number; zoom: number };
  w: number;
  h: number;
}

export type HandCanvasHit =
  | { kind: 'node'; id: string; cx: number; cy: number; r: number }
  | { kind: 'edge'; source: string; target: string; cx: number; cy: number }
  | null;

export interface HandCanvasEvent {
  type: 'pointermove' | 'pointerdown' | 'pointerup' | 'wheel';
  /** Tọa độ client (px) — panel cộng rect canvas trước khi phát. */
  clientX: number;
  clientY: number;
  /** Chỉ cho wheel: âm = zoom vào (modal: deltaY > 0 → ×0,9). */
  deltaY?: number;
}

/** Parse kênh 10-A: JSON gọn {n:[[id,x,y,r,f]…],e:[[s,t]…],c:[x,y,z],w,h}. */
export function parseHandCanvasData(raw: string | undefined | null): HandCanvasData | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as {
      n?: [string, number, number, number, number][];
      e?: [string, string][];
      c?: [number, number, number];
      w?: number;
      h?: number;
    };
    if (!Array.isArray(o.n) || !Array.isArray(o.e) || !Array.isArray(o.c)) return null;
    return {
      nodes: o.n.map(([id, x, y, r, f]) => ({ id, x, y, r, filtered: f === 1 })),
      edges: o.e.map(([source, target]) => ({ source, target })),
      cam: { x: o.c[0], y: o.c[1], zoom: o.c[2] },
      w: o.w ?? 0,
      h: o.h ?? 0,
    };
  } catch {
    return null;
  }
}

/**
 * Hit cạnh gần nhất — sao chép công thức Bezier bậc 2 của modal
 * `findEdgeAtScreenPoint` (NeuralDeviceNetworkModal.tsx:915–958,
 * quyết M0-5: sao chép thay vì trích chung vì bản gốc phụ thuộc
 * closure cameraRef/nodesRef/filteredEdges). Khác biệt duy nhất:
 * ngưỡng tay 24² thay 14² và vị trí nút lấy từ kênh dataset
 * (đã là tọa độ màn hình). Assert parity ở script V79 §2.
 */
export function findHandEdgeAtPoint(
  data: HandCanvasData,
  mx: number,
  my: number,
  thresholdPx: number = HAND_CANVAS_EDGE_HIT_PX,
): HandCanvasEdge | null {
  const byId = new Map(data.nodes.map((n) => [n.id, n]));
  let bestEdge: HandCanvasEdge | null = null;
  let bestDistSq = thresholdPx * thresholdPx;
  for (const edge of data.edges) {
    const src = byId.get(edge.source);
    const tgt = byId.get(edge.target);
    if (!src || !tgt || src.filtered || tgt.filtered) continue;
    const midX = (src.x + tgt.x) / 2;
    const midY = (src.y + tgt.y) / 2;
    const dx = tgt.x - src.x;
    const dy = tgt.y - src.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const curvature = Math.min(dist * 0.12, 32);
    const cx = midX - (dy / dist) * curvature;
    const cy = midY + (dx / dist) * curvature;
    for (let step = 1; step <= 9; step++) {
      const t = step / 10;
      const bx = (1 - t) * (1 - t) * src.x + 2 * (1 - t) * t * cx + t * t * tgt.x;
      const by = (1 - t) * (1 - t) * src.y + 2 * (1 - t) * t * cy + t * t * tgt.y;
      const d2 = (mx - bx) * (mx - bx) + (my - by) * (my - by);
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestEdge = edge;
      }
    }
  }
  return bestEdge;
}

/** Hit-test tay: nút gần nhất (Euclid) trong radius+24; không có → cạnh gần nhất trong 24 px; ngoài slack → null. */
export function hitTestHandCanvas(data: HandCanvasData, mx: number, my: number): HandCanvasHit {
  let best: HandCanvasNode | null = null;
  let bestDist = Infinity;
  for (const n of data.nodes) {
    if (n.filtered) continue;
    const d = Math.hypot(mx - n.x, my - n.y);
    if (d <= n.r + HAND_CANVAS_SLACK_PX && d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  if (best) return { kind: 'node', id: best.id, cx: best.x, cy: best.y, r: best.r };
  const edge = findHandEdgeAtPoint(data, mx, my);
  if (edge) return { kind: 'edge', source: edge.source, target: edge.target, cx: mx, cy: my };
  return null;
}

export interface HandCanvasInput {
  /** Điểm con trỏ trong tọa độ canvas (px CSS, gốc góc trên-trái canvas). */
  x: number;
  y: number;
  pinching: boolean;
  nowMs: number;
  data: HandCanvasData;
  /** Gốc client của canvas (rect.left/top) để đổi ra clientX/Y. */
  rectLeft: number;
  rectTop: number;
}

export class HandCanvasBridge {
  private lastMoveX = -Infinity;
  private lastMoveY = -Infinity;
  private pinchStartMs: number | null = null;
  private downActive = false;
  private downX = 0;
  private downY = 0;
  private downSnapX = 0;
  private downSnapY = 0;
  private downKind: 'node' | 'edge' | 'pan' | null = null;
  private gateOpen = false;
  private lastDownMs = -Infinity;
  private pendingDown: { x: number; y: number } | null = null;
  private dwellNodeId: string | null = null;
  private dwellStartMs = 0;
  private dwellFiredId: string | null = null;
  private wheelAcc = 0;

  private ev(
    type: HandCanvasEvent['type'],
    cx: number,
    cy: number,
    rectLeft: number,
    rectTop: number,
    deltaY?: number,
  ): HandCanvasEvent {
    return { type, clientX: cx + rectLeft, clientY: cy + rectTop, deltaY };
  }

  /** Phát down (đã qua chống reset 280 ms hoặc xếp hàng chờ mốc). */
  private tryDown(
    input: HandCanvasInput,
    x: number,
    y: number,
    events: HandCanvasEvent[],
  ): void {
    if (input.nowMs - this.lastDownMs < HAND_CANVAS_RESET_GUARD_MS) {
      this.pendingDown = { x, y };
      return;
    }
    this.emitDown(input, x, y, events);
  }

  private emitDown(
    input: HandCanvasInput,
    x: number,
    y: number,
    events: HandCanvasEvent[],
  ): void {
    const hit = hitTestHandCanvas(input.data, x, y);
    this.downActive = true;
    this.downX = x;
    this.downY = y;
    this.gateOpen = false;
    this.lastDownMs = input.nowMs;
    this.pendingDown = null;
    if (hit?.kind === 'node') {
      this.downKind = 'node';
      this.downSnapX = hit.cx;
      this.downSnapY = hit.cy;
    } else if (hit?.kind === 'edge') {
      this.downKind = 'edge';
      this.downSnapX = x;
      this.downSnapY = y;
    } else {
      this.downKind = 'pan';
      this.downSnapX = x;
      this.downSnapY = y;
      this.gateOpen = true; // 9-A1: vùng trống miễn cổng cho pan
    }
    events.push(this.ev('pointerdown', this.downSnapX, this.downSnapY, input.rectLeft, input.rectTop));
  }

  update(input: HandCanvasInput): HandCanvasEvent[] {
    const events: HandCanvasEvent[] = [];
    const { x, y, pinching, nowMs } = input;

    // Down đang chờ mốc chống reset 280 ms: tới mốc thì phát tại điểm hiện tại.
    if (this.pendingDown && !this.downActive && nowMs - this.lastDownMs >= HAND_CANVAS_RESET_GUARD_MS) {
      this.emitDown(input, x, y, events);
    }

    if (pinching) {
      this.dwellNodeId = null;
      this.dwellFiredId = null;
      if (this.pinchStartMs === null) this.pinchStartMs = nowMs;
      if (!this.downActive && !this.pendingDown && nowMs - this.pinchStartMs >= HAND_CANVAS_PINCH_HOLD_MS) {
        this.tryDown(input, x, y, events);
      }
      if (this.downActive) {
        const disp = Math.hypot(x - this.downX, y - this.downY);
        if (!this.gateOpen && disp > HAND_CANVAS_DRAG_GATE_PX) this.gateOpen = true;
        if (this.gateOpen) {
          events.push(this.ev('pointermove', x, y, input.rectLeft, input.rectTop));
          this.lastMoveX = x;
          this.lastMoveY = y;
        }
        // Trong cổng: không phát move thật (modal giữ nguyên ứng viên chọn).
      }
      return events;
    }

    // Buông chụm.
    if (this.pinchStartMs !== null) {
      this.pinchStartMs = null;
      this.pendingDown = null;
      if (this.downActive) {
        const upX = this.gateOpen ? x : this.downSnapX;
        const upY = this.gateOpen ? y : this.downSnapY;
        events.push(this.ev('pointerup', upX, upY, input.rectLeft, input.rectTop));
        this.downActive = false;
        this.downKind = null;
        this.gateOpen = false;
        this.lastMoveX = upX;
        this.lastMoveY = upY;
        return events;
      }
    }

    // Không chụm: dwell chọn nút (cạnh chờ quyết Q3 — không dwell-cạnh).
    const hit = hitTestHandCanvas(input.data, x, y);
    if (hit?.kind === 'node') {
      if (this.dwellNodeId !== hit.id) {
        this.dwellNodeId = hit.id;
        this.dwellStartMs = nowMs;
      } else if (
        this.dwellFiredId !== hit.id &&
        nowMs - this.dwellStartMs >= HAND_CANVAS_DWELL_MS
      ) {
        if (nowMs - this.lastDownMs >= HAND_CANVAS_RESET_GUARD_MS) {
          this.dwellFiredId = hit.id;
          this.lastDownMs = nowMs;
          events.push(this.ev('pointerdown', hit.cx, hit.cy, input.rectLeft, input.rectTop));
          events.push(this.ev('pointerup', hit.cx, hit.cy, input.rectLeft, input.rectTop));
          this.lastMoveX = hit.cx;
          this.lastMoveY = hit.cy;
          return events;
        }
        // Chưa qua mốc 280 ms: giữ dwell, phát ở khung sau khi đủ mốc.
      }
    } else {
      this.dwellNodeId = null;
      this.dwellFiredId = null;
    }

    // Hover: dịch > 1 px mới phát move (modal cập nhật vòng sáng/nhãn).
    if (Math.hypot(x - this.lastMoveX, y - this.lastMoveY) > 1) {
      events.push(this.ev('pointermove', x, y, input.rectLeft, input.rectTop));
      this.lastMoveX = x;
      this.lastMoveY = y;
    }
    return events;
  }

  /**
   * Wheel theo bước 11-A: tích lũy log tỉ lệ span; đủ 1 bước ×1,1 mới
   * phát 1 WheelEvent (tỉ lệ 1,21 → đúng 2 bước; dưới ngưỡng → 0).
   * Ngưỡng bước = hằng zoom của modal (chốt M0-6; hiệu chỉnh M9g chưa đo).
   */
  wheelSteps(ratio: number): number {
    if (!(ratio > 0) || !Number.isFinite(ratio)) return 0;
    this.wheelAcc += Math.log(ratio);
    const stepLog = Math.log(HAND_CANVAS_WHEEL_STEP);
    // +1e-9 chống lỗi float: ln(1,21)/ln(1,1) = 1,999… phải cho 2 bước.
    const steps = Math.trunc(this.wheelAcc / stepLog + Math.sign(this.wheelAcc) * 1e-9);
    if (steps !== 0) this.wheelAcc -= steps * stepLog;
    return steps;
  }

  wheelEvents(ratio: number, input: HandCanvasInput): HandCanvasEvent[] {
    const steps = this.wheelSteps(ratio);
    const events: HandCanvasEvent[] = [];
    for (let i = 0; i < Math.abs(steps); i++) {
      events.push(
        this.ev('wheel', input.x, input.y, input.rectLeft, input.rectTop, steps > 0 ? -100 : 100),
      );
    }
    return events;
  }

  /** Rời canvas/modal đóng: phát pointerup 1 lần chống kẹt kéo, xóa trạng thái. */
  reset(rectLeft: number, rectTop: number): HandCanvasEvent[] {
    const events: HandCanvasEvent[] = [];
    if (this.downActive) {
      const upX = this.gateOpen ? this.lastMoveX : this.downSnapX;
      const upY = this.gateOpen ? this.lastMoveY : this.downSnapY;
      events.push(this.ev('pointerup', upX, upY, rectLeft, rectTop));
    }
    this.downActive = false;
    this.downKind = null;
    this.gateOpen = false;
    this.pinchStartMs = null;
    this.pendingDown = null;
    this.dwellNodeId = null;
    this.dwellFiredId = null;
    this.wheelAcc = 0;
    this.lastMoveX = -Infinity;
    this.lastMoveY = -Infinity;
    return events;
  }
}
