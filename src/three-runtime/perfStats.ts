/**
 * Vòng 6 (D) — Kho số liệu hiệu năng dùng chung (không phụ thuộc React).
 * LabViewport3D ghi số liệu render vào đây mỗi frame; PerfHud đọc ra mỗi 500 ms.
 */
export interface PerfRenderStats {
  drawCalls: number;
  triangles: number;
  /** GĐ4: số frame viewport đã render (PerfHud tính FPS render thật từ delta). */
  renderCount: number;
}

export const perfRenderStats: PerfRenderStats = {
  drawCalls: 0,
  triangles: 0,
  renderCount: 0,
};

export function updatePerfRenderStats(drawCalls: number, triangles: number): void {
  perfRenderStats.drawCalls = drawCalls;
  perfRenderStats.triangles = triangles;
  // GĐ4: hàm này được gọi đúng 1 lần mỗi lần viewport render (LabViewport3D
  // per-frame) nên đếm ở đây là số frame render thật (không phải rAF).
  perfRenderStats.renderCount += 1;
}

/**
 * GĐ4 (Iron Man) — Kho số đo tay dùng chung (không phụ thuộc React).
 * Controller ghi số inference/delegate/độ phân giải; viewport ghi độ trễ
 * tay→vật; PerfHud (?perf=1) đọc ra mỗi ~1 s. Reset khi tắt camera để HUD
 * không hiện số cũ của phiên trước.
 */
export interface HandPerfStats {
  /** Trung vị inference 30 frame gần nhất (ms; NaN khi chưa có mẫu). */
  inferenceMedianMs: number;
  /** Số mẫu inference trong cửa sổ (tối đa 30). */
  inferenceSamples: number;
  /** Số khung video đã bỏ (bỏ khung xen kẽ + giới hạn 15 Hz nấc cuối). */
  droppedFrames: number;
  /** Delegate đang chạy. */
  delegate: 'GPU' | 'CPU';
  /** Độ phân giải video đang dùng. */
  resolution: string;
  /** Độ trễ tay→vật đầu-cuối (ms; null khi chưa đo được khung nào). */
  latencyMs: number | null;
  /** Vòng 47: s/sRef lúc tay ở kệ (null khi tay chưa ở kệ trong phiên). */
  shelfDepthRatio: number | null;
  /** Vòng 47: span 2 tay lúc zoom (px, null khi chưa có 2 tay trong phiên). */
  zoomSpan: number | null;
  /** Vòng 47: hiệu vi phân độ sâu P = d_phải − d_trái lúc có 2 tay
   *  (d = ln(s/sRef) từng tay; null khi chưa có 2 tay trong phiên). */
  rotateDepthDiff: number | null;
  /** Vòng 47: lý do đóng băng Z (null khi Z tin được). */
  depthFreezeReason: string | null;
  /**
   * Vòng 56 (bước 0 — HUD chẩn đoán xoay khung nhìn 2 tay): ảnh chụp
   * chẩn đoán mới nhất — panel ghi mỗi khung, PerfHud (?perf=1) đọc mỗi 1 s.
   * Chỉ đo, KHÔNG đổi ngưỡng/gain (xem THIET_KE_V56_SUA_XOAY_KHUNG_NHIN.md §3).
   */
  /** Trạng thái tracker xoay khung nhìn 2 tay. */
  rotateDiagState: 'idle' | 'intent' | 'rotating';
  /** |P đã lọc| hiện tại (null khi chưa có 2 tay trong phiên). */
  rotateDiagP: number | null;
  /** |P đã lọc| lớn nhất lần thử hiện tại / lần thử cuối (null khi chưa thử). */
  rotateDiagPMax: number | null;
  /** Cổng 2 tay có đang mở không. */
  rotateDiagGateOpen: boolean;
  /** Khóa chéo đang giữ ('zoom' | 'viewport' | null). */
  rotateDiagLock: 'zoom' | 'viewport' | null;
  /**
   * Mã lý do chặn xoay khung nhìn (null khi đang xoay / không chặn):
   * 'holding' | 'gate-closed' | 'lost' | 'zoom-lock' |
   * 'freeze-both' | 'freeze-right' | 'freeze-left' |
   * 'not-open-both' | 'not-open-right' | 'not-open-left' |
   * 'p-low' | 'slow-degraded' | 'slow-stop'. Nhãn tiếng Việt ở HandCameraPanel (ROTATE_BLOCK_LABELS).
   */
  rotateDiagBlockReason: string | null;
  /** Bộ đếm chẩn đoán trong phiên: lần vào intent / lần confirm / lần dừng hẳn median > 60 ms / khung rotating có median > 50 ms (khung suy giảm). */
  rotateDiagIntentCount: number;
  rotateDiagConfirmCount: number;
  rotateDiagKillCount: number;
  rotateDiagSlowFrames: number;
  /** V56-fix (đòn 2): P₀ hồ sơ tay ln(sRefPhải/sRefTrái) (null khi chưa đo hồ sơ trong phiên). */
  rotateDiagProfileP0: number | null;
  /** V56-fix (đòn 2): hồ sơ tay có valid (được áp dụng cho đường P) không. */
  rotateDiagProfileValid: boolean;
  /** V56-fix (đòn 1): hệ số suy giảm tốc độ xoay k hiện tại (1 = không suy giảm). */
  rotateDiagSlowFactor: number;
}

export const handPerfStats: HandPerfStats = {
  inferenceMedianMs: NaN,
  inferenceSamples: 0,
  droppedFrames: 0,
  delegate: 'GPU',
  resolution: '640×480',
  latencyMs: null,
  shelfDepthRatio: null,
  zoomSpan: null,
  rotateDepthDiff: null,
  depthFreezeReason: null,
  rotateDiagState: 'idle',
  rotateDiagP: null,
  rotateDiagPMax: null,
  rotateDiagGateOpen: false,
  rotateDiagLock: null,
  rotateDiagBlockReason: null,
  rotateDiagIntentCount: 0,
  rotateDiagConfirmCount: 0,
  rotateDiagKillCount: 0,
  rotateDiagSlowFrames: 0,
  rotateDiagProfileP0: null,
  rotateDiagProfileValid: false,
  rotateDiagSlowFactor: 1,
};

export function updateHandPerfStats(patch: Partial<HandPerfStats>): void {
  Object.assign(handPerfStats, patch);
}

export function resetHandPerfStats(): void {
  handPerfStats.inferenceMedianMs = NaN;
  handPerfStats.inferenceSamples = 0;
  handPerfStats.droppedFrames = 0;
  handPerfStats.delegate = 'GPU';
  handPerfStats.resolution = '640×480';
  handPerfStats.latencyMs = null;
  handPerfStats.shelfDepthRatio = null;
  handPerfStats.zoomSpan = null;
  handPerfStats.rotateDepthDiff = null;
  handPerfStats.depthFreezeReason = null;
  handPerfStats.rotateDiagState = 'idle';
  handPerfStats.rotateDiagP = null;
  handPerfStats.rotateDiagPMax = null;
  handPerfStats.rotateDiagGateOpen = false;
  handPerfStats.rotateDiagLock = null;
  handPerfStats.rotateDiagBlockReason = null;
  handPerfStats.rotateDiagIntentCount = 0;
  handPerfStats.rotateDiagConfirmCount = 0;
  handPerfStats.rotateDiagKillCount = 0;
  handPerfStats.rotateDiagSlowFrames = 0;
  handPerfStats.rotateDiagProfileP0 = null;
  handPerfStats.rotateDiagProfileValid = false;
  handPerfStats.rotateDiagSlowFactor = 1;
}

/**
 * Vòng 9 (3) — Thời gian tải các chunk dữ liệu ở lần sơn đầu (ms, làm tròn).
 * Ghi khi dynamic import xong: 'i18n vi' / 'i18n en' (LanguageContext) và
 * 'catalogMeta' (CatalogRepository). PerfHud (?perf=1) hiện các số này để đo
 * thật trên trình duyệt (kể cả mạng 3G) — ngưỡng tách vi.ts thành core/mở
 * rộng là > 500 ms trên 3G, chỉ làm khi đo thật vượt ngưỡng.
 */
export const loadTimings: Record<string, number> = {};

export function recordLoadTiming(label: string, ms: number): void {
  if (Number.isFinite(ms)) {
    loadTimings[label] = Math.round(ms);
  }
}
