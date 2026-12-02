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
  /** Số khung video đã bỏ (bỏ khung xen kẽ + giới hạn 15 Hz nấc cuối). */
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
