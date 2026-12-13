/**
 * GĐ4 (Iron Man) — Số đo hiệu năng tay cho HUD dev (?perf=1).
 * Lộ trình: docs/implementation/HAND_ROADMAP_IRONMAN.md §4.3 (HUD đo),
 * §4.2 thắng 8 (Web Worker — CHỈ đánh giá, không xây; xem doc GĐ4 §6).
 *
 * Module thuần, không cần camera/tay thật — snapshot lấy từ kho dùng chung
 * `handPerfStats` (three-runtime/perfStats): controller ghi số inference,
 * viewport ghi độ trễ tay→vật + số frame đã render.
 */

/** Một bản chụp số đo tay tại một thời điểm (HUD đọc mỗi ~1 s). */
export interface HandPerfSnapshot {
  /** Trung vị inference 30 frame gần nhất (ms; NaN khi chưa có mẫu). */
  inferenceMedianMs: number;
  /** Số mẫu inference trong cửa sổ (tối đa 30). */
  inferenceSamples: number;
  /** Số khung video đã bỏ (bỏ khung xen kẽ + giới hạn 15 Hz nấc cuối + bỏ khung khi rảnh làn 2). */
  droppedFrames: number;
  /** Delegate đang chạy ('GPU' mặc định, 'CPU' sau hạ cấp). */
  delegate: 'GPU' | 'CPU';
  /** Độ phân giải video đang dùng ('640×480' / '320×240' / '240×180'). */
  resolution: string;
  /** Độ trễ tay→vật đầu-cuối (ms; null khi chưa đo được khung nào). */
  latencyMs: number | null;
  /** FPS render thật của viewport (đếm frame đã render, không phải rAF). */
  renderFps: number;
}

/**
 * Cổng quyết định Web Worker (lộ trình §4.2 thắng 8): chỉ nên XÂY Worker khi
 * cả 3 điều kiện cùng xấu TRÊN MÁY THẬT — render chậm (< 30 fps) trong khi
 * inference cũng chậm (> 100 ms) và độ trễ tay→vật vượt mục tiêu (> 250 ms
 * ở nấc CPU degrade). Một điều kiện xấu riêng lẻ chưa đủ: render chậm có
 * thể do cảnh 3D nặng (Worker không giúp), inference chậm một mình thì
 * thang degrade đã xử lý, trễ cao một mình có thể do commit logic 100 ms
 * (đã tách tầng trực quan ở GĐ1).
 *
 * Hàm này chỉ là cổng KIỂM TRA trên một snapshot; việc "duy trì" (xấu bền
 * bao lâu) là trách nhiệm của người quan sát HUD trên máy thật — không có
 * máy yếu thật nên không tự động kích hoạt gì cả. Xem doc GĐ4 §6.
 */
export const HAND_PERF_WORKER_RENDER_FPS_MAX = 30;
export const HAND_PERF_WORKER_INFERENCE_MEDIAN_MS = 100;
export const HAND_PERF_WORKER_LATENCY_MS = 250;

export function shouldTryWebWorker(s: HandPerfSnapshot): boolean {
  if (s.renderFps >= HAND_PERF_WORKER_RENDER_FPS_MAX) return false;
  if (!(s.inferenceMedianMs > HAND_PERF_WORKER_INFERENCE_MEDIAN_MS)) return false;
  if (s.latencyMs === null || s.latencyMs <= HAND_PERF_WORKER_LATENCY_MS) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Làn 2 (13/12/2026) — Bỏ khung thích ứng khi rảnh (ít làm nóng máy).
//
// Trước đây vòng lặp controller suy luận mỗi khung video (tối đa 30/giây)
// kể cả khi không có tay hoặc tay đứng yên lâu — phần lớn thời gian một
// tiết học camera bật mà học sinh đang đọc/nghĩ, máy vẫn chạy model hết
// tốc. Cổng này giảm tần suất suy luận CHỈ khi rảnh bền, và tỉnh ngay:
// - Không tay liên tục ≥ HAND_IDLE_NO_HAND_AFTER_MS → tối đa 1 suy luận
//   mỗi HAND_IDLE_NO_HAND_INTERVAL_MS. Thời gian chờ 1000 ms cố ý dài hơn
//   grace mất tay 300 ms + mốc báo ra-khỏi-khung 500 ms của panel, nên
//   các mốc thời gian đó vẫn được phục vụ ở tần suất đầy đủ.
// - Tay đứng yên ≥ HAND_IDLE_STILL_AFTER_MS → tối đa 1 suy luận mỗi
//   HAND_IDLE_STILL_INTERVAL_MS. "Đứng yên" so với MỐC NEO (tư thế lúc
//   chuyển động cuối), không so khung-kề-khung: tay trôi chậm tích lũy
//   qua mốc neo vẫn tỉnh; chụm tại chỗ (tỉ lệ chụm đổi) và đẩy/kéo chiều
//   sâu (cỡ tay đổi, lm9 gần như đứng yên) cũng tỉnh.
// - Đang cầm vật (panel báo qua setHolding) → KHÔNG BAO GIỜ giảm, kể cả
//   mất tay lúc đang cầm (mốc tracking-lost/buông phải đúng giờ). Vừa
//   buông xong còn nguyên cửa sổ đứng yên 1500 ms ở tần suất đầy đủ để
//   cầm lại ngay không trễ.
// - Tay xuất hiện / di chuyển / đổi số tay → khung suy luận kế tiếp đã ở
//   tần suất đầy đủ (mode tính lại mỗi khung video, không có trạng thái
//   kẹt): trễ phát hiện tối đa ≈ 1 chu kỳ rảnh (≤ ~100 ms không tay,
//   ≤ ~67 ms đứng yên ở camera 30 fps) + thời gian suy luận của khung đó.
//
// Chu kỳ 90/60 ms thay vì 100/66 ms: khung video 30 fps lượng tử hóa
// (khung cách 33,3 ms) — chu kỳ 100 ms sẽ thành 133 ms thật (~7,5/giây,
// trễ tay quay lại lâu hơn cần thiết); 90 ms cho ~10/giây và 60 ms cho
// ~15/giây đúng mục tiêu.
//
// Ngưỡng dịch chuyển 0,004 (tọa độ chuẩn hóa, ≈2,6 px ở 640): nếu nhiễu
// landmark tay thật lớn hơn ngưỡng, chế độ đứng yên đơn giản là không
// kích hoạt — hỏng theo hướng an toàn (giữ tần suất đầy đủ, không mất độ
// chính xác cầm/buông), chỉ ít tiết kiệm hơn. Số đo quạt/nhiệt thật cần
// user thử trên máy thật; harness scripts/verify-tay-hieu-nang-20261213.ts
// chỉ chứng minh lịch suy luận trên đồng hồ mô phỏng.
// ---------------------------------------------------------------------------

/** Không tay liên tục bao lâu thì giảm tần suất suy luận (ms). */
export const HAND_IDLE_NO_HAND_AFTER_MS = 1000;
/** Chu kỳ suy luận tối thiểu khi không tay (ms; ~10/giây ở camera 30 fps). */
export const HAND_IDLE_NO_HAND_INTERVAL_MS = 90;
/** Tay đứng yên liên tục bao lâu thì giảm tần suất suy luận (ms). */
export const HAND_IDLE_STILL_AFTER_MS = 1500;
/** Chu kỳ suy luận tối thiểu khi tay đứng yên (ms; ~15/giây ở camera 30 fps). */
export const HAND_IDLE_STILL_INTERVAL_MS = 60;
/** Dịch chuyển điểm khớp so với mốc neo vượt ngưỡng này = tay đang chuyển động (tọa độ chuẩn hóa). */
export const HAND_IDLE_MOVE_EPS = 0.004;
/** Tỉ lệ chụm |4−8|/|0−9| đổi vượt ngưỡng này so với mốc neo = đang chụm/mở. */
export const HAND_IDLE_PINCH_EPS = 0.04;
/** Cỡ tay |0−9| đổi tương đối vượt ngưỡng này so với mốc neo = đẩy/kéo chiều sâu. */
export const HAND_IDLE_SIZE_EPS = 0.04;

export type HandInferenceMode = 'full' | 'idle-no-hand' | 'idle-still';

/** Điểm khớp tối thiểu cổng cần (tọa độ chuẩn hóa MediaPipe). */
export interface HandActivityLandmark {
  x: number;
  y: number;
}

interface HandAnchor {
  /** Tọa độ các điểm theo dõi [0, 4, 8, 9, 12, 16, 20] lúc chuyển động cuối. */
  points: Array<{ x: number; y: number }>;
  /** Tỉ lệ chụm |4−8|/|0−9| tại mốc neo (NaN nếu không tính được). */
  pinchRatio: number;
  /** Cỡ tay |0−9| tại mốc neo (tọa độ chuẩn hóa). */
  size: number;
}

const TRACKED_POINTS = [0, 4, 8, 9, 12, 16, 20];

function anchorOf(lm: ReadonlyArray<HandActivityLandmark>): HandAnchor | null {
  if (lm.length < 21) return null;
  const points = TRACKED_POINTS.map((i) => ({ x: lm[i].x, y: lm[i].y }));
  const size = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y);
  const pinchRatio =
    size > 0 ? Math.hypot(lm[8].x - lm[4].x, lm[8].y - lm[4].y) / size : NaN;
  return { points, pinchRatio, size };
}

function handMoved(anchor: HandAnchor, lm: ReadonlyArray<HandActivityLandmark>): boolean {
  const cur = anchorOf(lm);
  if (!cur) return true;
  for (let i = 0; i < TRACKED_POINTS.length; i++) {
    const dx = cur.points[i].x - anchor.points[i].x;
    const dy = cur.points[i].y - anchor.points[i].y;
    if (Math.hypot(dx, dy) > HAND_IDLE_MOVE_EPS) return true;
  }
  if (
    Number.isFinite(cur.pinchRatio) &&
    Number.isFinite(anchor.pinchRatio) &&
    Math.abs(cur.pinchRatio - anchor.pinchRatio) > HAND_IDLE_PINCH_EPS
  ) {
    return true;
  }
  if (anchor.size > 0 && Math.abs(cur.size - anchor.size) / anchor.size > HAND_IDLE_SIZE_EPS) {
    return true;
  }
  return false;
}

/**
 * Cổng lịch suy luận thích ứng (thuần, có trạng thái, đồng hồ do nơi gọi
 * truyền vào — controller dùng performance.now, harness dùng đồng hồ mô
 * phỏng). Vòng lặp hỏi shouldInfer(nowMs) mỗi khung video; sau mỗi lần
 * suy luận thật gọi observe(hands, nowMs) với landmark các tay thấy được
 * (mảng rỗng = không tay, kể cả khi detect lỗi).
 */
export class AdaptiveInferenceGate {
  private epochMs: number | null = null;
  private holding = false;
  private lastInferMs: number | null = null;
  private lastHandSeenMs: number | null = null;
  private lastMoveMs: number | null = null;
  private anchors: HandAnchor[] = [];
  private currentMode: HandInferenceMode = 'full';
  private skipped = 0;

  /** Chế độ lịch hiện tại (cập nhật ở shouldInfer/observe gần nhất). */
  get mode(): HandInferenceMode {
    return this.currentMode;
  }

  /** Số khung video đã bỏ vì rảnh trong phiên (HUD/đo). */
  get idleSkipped(): number {
    return this.skipped;
  }

  /** Chu kỳ suy luận tối thiểu của chế độ hiện tại (0 = đầy đủ). */
  get intervalMs(): number {
    if (this.currentMode === 'idle-no-hand') return HAND_IDLE_NO_HAND_INTERVAL_MS;
    if (this.currentMode === 'idle-still') return HAND_IDLE_STILL_INTERVAL_MS;
    return 0;
  }

  reset(nowMs?: number): void {
    this.epochMs = nowMs ?? null;
    this.holding = false;
    this.lastInferMs = null;
    this.lastHandSeenMs = null;
    this.lastMoveMs = null;
    this.anchors = [];
    this.currentMode = 'full';
    this.skipped = 0;
  }

  /**
   * Panel báo đang cầm vật hay không (mỗi khung đã giao). Đang cầm thì
   * cổng luôn đầy đủ; mốc chuyển động cũng được làm mới trong observe
   * khi đang cầm nên vừa buông không rơi ngay vào chế độ đứng yên.
   */
  setHolding(holding: boolean, nowMs: number): void {
    if (holding && !this.holding) this.lastMoveMs = nowMs;
    this.holding = holding;
    if (holding) this.currentMode = 'full';
  }

  private modeAt(nowMs: number): HandInferenceMode {
    if (this.holding) return 'full';
    if (this.lastHandSeenMs === null) {
      // Chưa thấy tay lần nào trong phiên: chờ đủ lâu mới coi là rảnh.
      return this.epochMs !== null && nowMs - this.epochMs >= HAND_IDLE_NO_HAND_AFTER_MS
        ? 'idle-no-hand'
        : 'full';
    }
    if (nowMs - this.lastHandSeenMs >= HAND_IDLE_NO_HAND_AFTER_MS) return 'idle-no-hand';
    if (this.lastMoveMs !== null && nowMs - this.lastMoveMs >= HAND_IDLE_STILL_AFTER_MS) {
      return 'idle-still';
    }
    return 'full';
  }

  /** Khung video này có chạy suy luận không? */
  shouldInfer(nowMs: number): boolean {
    if (this.epochMs === null) this.epochMs = nowMs;
    this.currentMode = this.modeAt(nowMs);
    const interval = this.intervalMs;
    if (interval === 0) return true;
    if (this.lastInferMs === null || nowMs - this.lastInferMs >= interval) return true;
    this.skipped += 1;
    return false;
  }

  /** Ghi nhận kết quả một lần suy luận thật (hands rỗng = không tay). */
  observe(hands: ReadonlyArray<ReadonlyArray<HandActivityLandmark>>, nowMs: number): void {
    this.lastInferMs = nowMs;
    if (hands.length === 0) {
      this.anchors = [];
      this.currentMode = this.modeAt(nowMs);
      return;
    }
    const appeared = this.lastHandSeenMs === null || nowMs - this.lastHandSeenMs >= HAND_IDLE_NO_HAND_AFTER_MS;
    this.lastHandSeenMs = nowMs;
    let moved = appeared || hands.length !== this.anchors.length || this.holding;
    if (!moved) {
      // Ghép mỗi tay hiện tại với mốc neo gần nhất (thứ tự tay MediaPipe
      // trả về có thể đổi giữa các khung).
      const used = new Set<number>();
      for (const lm of hands) {
        let best = -1;
        let bestDist = Infinity;
        for (let i = 0; i < this.anchors.length; i++) {
          if (used.has(i)) continue;
          const a9 = this.anchors[i].points[3]; // điểm 9 trong TRACKED_POINTS
          const d = Math.hypot(lm[9].x - a9.x, lm[9].y - a9.y);
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        }
        if (best < 0 || handMoved(this.anchors[best], lm)) {
          moved = true;
          break;
        }
        used.add(best);
      }
    }
    if (moved) {
      this.lastMoveMs = nowMs;
      this.anchors = hands
        .map((lm) => anchorOf(lm))
        .filter((a): a is HandAnchor => a !== null);
    }
    this.currentMode = this.modeAt(nowMs);
  }
}
