/**
 * HAND-01 (Vòng 2) — Điều khiển camera + MediaPipe HandLandmarker.
 *
 * - Chạy trên máy (on-device), không upload / không lưu frame hay landmark.
 * - Camera chỉ bật sau khi người dùng bấm nút Camera; tắt là dừng track ngay.
 * - Model + WASM: thử đường local trong public/ trước
 *   (/hand-tracking/hand_landmarker.task, /hand-tracking/wasm), do script
 *   scripts/download-hand-tracking-assets.mjs tạo ra lúc postinstall/prebuild
 *   (file sinh ra, không commit — xem .gitignore). Nếu chưa có thì dùng CDN
 *   jsDelivr với phiên bản đã pin 0.10.14 làm dự phòng cuối.
 */

import type { Landmark } from './handMath';
// Vòng 16 §6 (HAND-02): quyết định giảm tải khi máy yếu (trung vị trượt).
// GĐ4 (Iron Man): nấc degrade cuối (240×180 + 15 Hz) — xem handMath.
import {
  decideHandDegradation,
  decideUltraDegradation,
  HAND_DEGRADATION_WINDOW,
  HAND_ULTRA_INFERENCE_INTERVAL_MS,
  HAND_ULTRA_RESOLUTION_HEIGHT,
  HAND_ULTRA_RESOLUTION_WIDTH,
  mirrorHandedness,
  TwoHandGate,
} from './handMath';
// GĐ4 (Iron Man): kho số đo tay dùng chung cho HUD dev (?perf=1).
import { resetHandPerfStats, updateHandPerfStats } from '../three-runtime/perfStats';
// Làn 2 (13/12/2026): cổng bỏ khung thích ứng khi rảnh (ít nóng máy) —
// không tay/tay đứng yên bền thì giảm tần suất suy luận, đang cầm/di
// chuyển thì đầy đủ ngay (logic thuần + hằng số ở handPerf.ts).
import { AdaptiveInferenceGate } from './handPerf';
import type { HandInferenceMode } from './handPerf';
// GĐ3 (Iron Man): nhãn trái/phải sau mirror (xem mirrorHandedness).
import type { HandSide } from './handMath';

export const MEDIAPIPE_VERSION = '0.10.14';
const LOCAL_WASM_URL = '/hand-tracking/wasm';
const CDN_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const LOCAL_MODEL_URL = '/hand-tracking/hand_landmarker.task';
const CDN_MODEL_URL = `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`;

/** Một bàn tay trong một khung hình: landmark + tay trái/phải của người dùng. */
export interface HandLandmarks {
  landmarks: Landmark[];
  /** Tay trái/phải của NGƯỜI DÙNG (đã qua mirrorHandedness — xem handMath). */
  handedness: HandSide;
}

export interface HandFrame {
  /** Các tay phát hiện được (tối đa numHands; rỗng = không tay — panel nhận null thay vì frame rỗng, xem start()). */
  hands: HandLandmarks[];
  /** Thời gian video (ms) để detectForVideo dùng. */
  timestampMs: number;
}

async function urlExists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    return res.ok;
  } catch {
    return false;
  }
}

export class HandTrackingController {
  private landmarker: unknown = null;
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private rafId = 0;
  private running = false;
  private lastVideoTimeMs = -1;
  // Vòng 16 §6 (HAND-02): trạng thái giảm tải khi máy yếu.
  private inferenceSamples: number[] = [];
  private degraded = false;
  private recreating = false;
  private paused = false;
  private dropNext = false;
  private visibilityHandler: (() => void) | null = null;
  private wasmUrlUsed = CDN_WASM_URL;
  private modelUrlUsed = CDN_MODEL_URL;
  // GĐ3 (Iron Man): 2 tay + cổng hiệu năng (lộ trình §4.2 thắng 4).
  private numHands = 1;
  private gate = new TwoHandGate();
  private onTwoHandsGate: ((enabled: boolean) => void) | null = null;
  // GĐ4 (Iron Man): nấc degrade cuối (240×180 + 15 Hz, một chiều như nấc CPU).
  private ultraDegraded = false;
  private ultraSlowSinceMs: number | null = null;
  private lastInferenceMs = 0;
  private droppedFrames = 0;
  private resolution = '640×480';
  // Làn 2 (13/12/2026): lịch suy luận thích ứng khi rảnh (xem handPerf).
  private idleGate = new AdaptiveInferenceGate();

  get isRunning(): boolean {
    return this.running;
  }

  /** Số tay đang nhận diện (1 hoặc 2). */
  get handsCount(): number {
    return this.numHands;
  }

  /** Chế độ lịch suy luận hiện tại ('full' | 'idle-no-hand' | 'idle-still'). */
  get inferenceMode(): HandInferenceMode {
    return this.idleGate.mode;
  }

  /**
   * Làn 2 (13/12/2026): panel báo đang cầm vật hay không (mỗi khung đã
   * giao). Đang cầm → cổng rảnh không bao giờ giảm tần suất suy luận, kể
   * cả khi mất tay giữa chừng (mốc buông/tracking-lost phải đúng giờ).
   */
  setActivityHint(holding: boolean): void {
    this.idleGate.setHolding(holding, performance.now());
  }

  /** Nạp model. Trả về nguồn đã dùng ('local' | 'cdn') để UI ghi rõ. */
  async init(): Promise<'local' | 'cdn'> {
    const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
    // Vòng 5 (C): local chỉ dùng khi đủ cả model + file .js glue + file .wasm
    // (trước đây chỉ kiểm .wasm nên có thể chọn local thiếu file glue).
    const useLocal =
      (await urlExists(LOCAL_MODEL_URL)) &&
      (await urlExists(`${LOCAL_WASM_URL}/vision_wasm_internal.js`)) &&
      (await urlExists(`${LOCAL_WASM_URL}/vision_wasm_internal.wasm`));
    const wasmUrl = useLocal ? LOCAL_WASM_URL : CDN_WASM_URL;
    const modelUrl = useLocal ? LOCAL_MODEL_URL : CDN_MODEL_URL;
    this.wasmUrlUsed = wasmUrl;
    this.modelUrlUsed = modelUrl;
    const vision = await FilesetResolver.forVisionTasks(wasmUrl);
    this.landmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: this.numHands,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    return useLocal ? 'local' : 'cdn';
  }

  /** Bật camera (chỉ sau tap của người dùng) và bắt đầu vòng lặp nhận diện. */
  async start(
    video: HTMLVideoElement,
    onFrame: (frame: HandFrame | null) => void,
    onError: (messageKey: string) => void,
    // Vòng 16 §6 (HAND-02): báo khi máy yếu phải hạ cấp (panel hiện ở dòng
    // trạng thái — không phải lỗi nên không dùng onError).
    // GĐ4: kind = 'cpu' (nấc CPU cũ) | 'ultra' (nấc cuối 240×180 + 15 Hz —
    // panel hiện toast "máy yếu" cho nấc này).
    onDegraded?: (kind: 'cpu' | 'ultra') => void,
    // GĐ3 (Iron Man): báo khi cổng hiệu năng 2 tay đổi trạng thái (bật/tắt).
    // Chỉ phát khi đổi (edge-triggered) để panel không setState mỗi khung.
    onTwoHandsGate?: (enabled: boolean) => void,
  ): Promise<void> {
    if (!this.landmarker) {
      onError('layout.handModelNotLoaded');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      onError('layout.handCameraUnsupported');
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        // Vòng 16 §6 (HAND-02): khóa 30 fps — đủ mượt cho pinch/di chuyển,
        // giảm tải máy yếu (mặc định camera thường chạy 60 fps).
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 30 },
          facingMode: 'user',
        },
        audio: false,
      });
    } catch {
      onError('layout.handCameraOpenFailed');
      return;
    }
    this.video = video;
    video.srcObject = this.stream;
    await video.play();
    this.running = true;
    this.paused = false;
    this.inferenceSamples = [];
    this.degraded = false;
    this.recreating = false;
    this.dropNext = false;
    // GĐ4: reset nấc cuối + kho số đo tay (phiên camera mới đo lại từ đầu).
    this.ultraDegraded = false;
    this.ultraSlowSinceMs = null;
    this.lastInferenceMs = 0;
    this.droppedFrames = 0;
    this.resolution = '640×480';
    resetHandPerfStats();
    // Làn 2: phiên camera mới đo rảnh lại từ đầu (đầy đủ ít nhất 1 s).
    this.idleGate.reset(performance.now());
    this.gate.reset();
    this.onTwoHandsGate = onTwoHandsGate ?? null;
    let degradedNotified = false;
    let ultraNotified = false;
    let twoHandsNotified = false;
    const loop = () => {
      if (!this.running || !this.video) return;
      // Tab ẩn: dừng hẳn vòng lặp (visibility handler resume lại khi hiện).
      if (this.paused) return;
      if (!this.landmarker) {
        // Đang tạo lại landmarker (hạ cấp CPU) thì chờ khung sau; nếu
        // không thì dừng như trước đây.
        if (this.recreating) {
          this.rafId = requestAnimationFrame(loop);
          return;
        }
        return;
      }
      const v = this.video;
      if (v.readyState >= 2 && v.currentTime !== this.lastVideoTimeMs) {
        this.lastVideoTimeMs = v.currentTime;
        // Vòng 16 §6 (HAND-02): quyết định giảm tải từ trung vị trượt
        // 30 frame gần nhất (decideHandDegradation — thuần, có test).
        const decision = decideHandDegradation(this.inferenceSamples, this.degraded);
        if (decision.action === 'drop-frames') {
          if (this.dropNext) {
            // Bỏ khung này (không chạy inference, tư thế tay giữ nguyên
            // một khung), khung sau chạy lại.
            this.dropNext = false;
            // GĐ4: đếm khung bỏ để HUD dev thấy (số đo tay).
            this.droppedFrames += 1;
            updateHandPerfStats({ droppedFrames: this.droppedFrames });
            this.rafId = requestAnimationFrame(loop);
            return;
          }
          this.dropNext = true;
        }
        if (decision.action === 'degrade-to-cpu' && !degradedNotified) {
          degradedNotified = true;
          void this.degradeToCpu(onDegraded);
        }
        // GĐ3 (Iron Man): cổng hiệu năng 2 tay — tái dùng trung vị cửa sổ
        // 30 frame của decideHandDegradation (không đo kiểu mới). Chỉ báo
        // khi trạng thái đổi (edge-triggered).
        const gateEnabled = this.gate.update(
          decision.medianMs,
          decision.sampleCount,
          performance.now(),
          this.degraded,
        );
        if (gateEnabled !== twoHandsNotified) {
          twoHandsNotified = gateEnabled;
          this.onTwoHandsGate?.(gateEnabled);
        }
        const nowMs = performance.now();
        // GĐ4: nấc degrade cuối — đã hạ cấp CPU mà trung vị vẫn > 150 ms
        // kéo dài ~2 s thì hạ tiếp 240×180 + 15 Hz (một chiều, xem handMath).
        const ultra = decideUltraDegradation(
          decision.medianMs,
          this.degraded,
          this.ultraDegraded,
          this.ultraSlowSinceMs,
          nowMs,
        );
        this.ultraSlowSinceMs = ultra.slowSinceMs;
        if (ultra.action === 'degrade-to-ultra' && !ultraNotified) {
          ultraNotified = true;
          void this.degradeToUltra(onDegraded);
        }
        // GĐ4: nấc cuối giới hạn inference 15 Hz — bỏ khung này nếu chưa đủ
        // 66 ms kể từ lần detect trước (đếm khung bỏ để HUD thấy). Không
        // cập nhật lastVideoTimeMs để khung sau thử lại đúng frame mới nhất.
        if (
          this.ultraDegraded &&
          nowMs - this.lastInferenceMs < HAND_ULTRA_INFERENCE_INTERVAL_MS
        ) {
          this.droppedFrames += 1;
          updateHandPerfStats({ droppedFrames: this.droppedFrames });
          this.rafId = requestAnimationFrame(loop);
          return;
        }
        // Làn 2 (13/12/2026): rảnh bền (không tay ≥1 s / tay đứng yên
        // ≥1,5 s, không đang cầm) thì bỏ khung này — model không chạy,
        // panel không nhận khung (tư thế/mốc thời gian đã qua hết grace
        // trước khi vào rảnh). Tay xuất hiện/di chuyển/chụm ở khung suy
        // luận kế tiếp là cổng tự về đầy đủ (xem handPerf.ts). Đếm chung
        // droppedFrames cho HUD dev như các kiểu bỏ khung khác.
        if (!this.idleGate.shouldInfer(nowMs)) {
          this.droppedFrames += 1;
          updateHandPerfStats({ droppedFrames: this.droppedFrames });
          this.rafId = requestAnimationFrame(loop);
          return;
        }
        try {
          const t0 = performance.now();
          const result = (
            this.landmarker as {
              detectForVideo: (v: HTMLVideoElement, t: number) => {
                landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
                handedness?: Array<Array<{ categoryName: string }>>;
              };
            }
          ).detectForVideo(v, nowMs);
          const dtMs = performance.now() - t0;
          this.inferenceSamples.push(dtMs);
          if (this.inferenceSamples.length > HAND_DEGRADATION_WINDOW) {
            this.inferenceSamples.shift();
          }
          if (this.ultraDegraded) this.lastInferenceMs = nowMs;
          // GĐ4: ghi số đo tay cho HUD dev (?perf=1) — trung vị + delegate
          // + độ phân giải (độ trễ tay→vật do viewport ghi, xem perfStats).
          updateHandPerfStats({
            inferenceMedianMs: decision.medianMs,
            inferenceSamples: decision.sampleCount,
            delegate: this.degraded ? 'CPU' : 'GPU',
            resolution: this.resolution,
          });
          // GĐ3: trả về tất cả các tay phát hiện được (tối đa numHands),
          // kèm tay trái/phải của người dùng (mirrorHandedness — xem handMath).
          const all = result.landmarks ?? [];
          const hands: HandLandmarks[] = [];
          for (let i = 0; i < Math.min(all.length, this.numHands); i++) {
            const lm = all[i];
            if (!lm) continue;
            const label = result.handedness?.[i]?.[0]?.categoryName;
            hands.push({
              landmarks: lm,
              handedness: mirrorHandedness(label === 'Left' ? 'Left' : 'Right'),
            });
          }
          // Làn 2: cổng rảnh học từ kết quả thật (tay/di chuyển/chụm).
          this.idleGate.observe(
            hands.map((h) => h.landmarks),
            nowMs,
          );
          onFrame(hands.length > 0 ? { hands, timestampMs: nowMs } : null);
        } catch {
          // Detect lỗi coi như không tay cho cổng rảnh (lỗi lặp lại cũng
          // được giảm tần suất sau 1 s thay vì quay hết tốc).
          this.idleGate.observe([], nowMs);
          onFrame(null);
        }
      }
      this.rafId = requestAnimationFrame(loop);
    };
    // Vòng 16 §6 (HAND-02): tab ẩn → tạm dừng inference (tiết kiệm
    // CPU/pin, tránh dồn frame); hiện lại → chạy tiếp vòng lặp.
    const handleVisibility = () => {
      if (document.hidden) {
        this.paused = true;
        if (this.rafId) cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      } else if (this.running) {
        this.paused = false;
        this.rafId = requestAnimationFrame(loop);
      }
    };
    this.visibilityHandler = handleVisibility;
    document.addEventListener('visibilitychange', handleVisibility);
    this.rafId = requestAnimationFrame(loop);
  }

  /**
   * GĐ3 (Iron Man): đổi số tay nhận diện (1 ↔ 2). Chỉ panel gọi, và chỉ khi
   * không cầm vật (panel tự giữ — xem HandCameraPanel). Tạo lại landmarker
   * với delegate hiện tại (giữ CPU nếu đã hạ cấp). Thất bại thì giữ số cũ.
   */
  async setNumHands(n: 1 | 2): Promise<boolean> {
    if (n === this.numHands) return true;
    // GĐ4: máy đã hạ cấp (CPU / nấc cuối) thì không bật lại 2 tay — cổng
    // hiệu năng GĐ3 cũng chặn, đây là chốt chặn thứ hai ở tầng controller.
    if (n === 2 && (this.degraded || this.ultraDegraded)) return false;
    const prev = this.numHands;
    this.numHands = n;
    if (!this.running || !this.landmarker || this.recreating) return true;
    this.recreating = true;
    try {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(this.wasmUrlUsed);
      const old = this.landmarker as { close?: () => void } | null;
      this.landmarker = null;
      old?.close?.();
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: this.modelUrlUsed, delegate: this.degraded ? 'CPU' : 'GPU' },
        runningMode: 'VIDEO',
        numHands: this.numHands,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      return true;
    } catch {
      this.numHands = prev;
      return false;
    } finally {
      this.recreating = false;
    }
  }

  /**
   * Vòng 16 §6 (HAND-02): hạ cấp khi máy yếu — tạo lại landmarker với
   * delegate 'CPU' + video 320×240. Một chiều (không tự quay lại GPU).
   * Thất bại thì giữ nguyên trạng thái cũ (không degraded) để lần quyết
   * định sau thử lại; vòng lặp vẫn chạy GPU trong lúc chờ.
   * GĐ3: hạ cấp cũng ép về 1 tay (CPU không gánh nổi 2 tay) + reset cổng
   * hiệu năng + báo panel tắt 2 tay.
   */
  private async degradeToCpu(
    onDegraded?: (kind: 'cpu' | 'ultra') => void,
  ): Promise<void> {
    if (this.degraded || this.recreating || !this.landmarker) return;
    this.recreating = true;
    try {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(this.wasmUrlUsed);
      const old = this.landmarker as { close?: () => void } | null;
      this.landmarker = null;
      old?.close?.();
      this.numHands = 1;
      this.gate.reset();
      this.onTwoHandsGate?.(false);
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: this.modelUrlUsed, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: this.numHands,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      // Giảm độ phân giải video cho nhẹ máy (thất bại thì vẫn giữ CPU).
      try {
        const track = this.stream?.getVideoTracks()[0];
        await track?.applyConstraints({
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 30, max: 30 },
        });
      } catch {
        // applyConstraints không hỗ trợ trên mọi trình duyệt — bỏ qua.
      }
      this.degraded = true;
      this.resolution = '320×240';
      this.inferenceSamples = [];
      updateHandPerfStats({ resolution: '320×240' });
      onDegraded?.('cpu');
    } catch {
      // Tạo lại thất bại: giữ GPU như cũ, lần quyết định sau thử lại.
    } finally {
      this.recreating = false;
    }
  }

  /**
   * GĐ4 (Iron Man): nấc degrade cuối — máy rất yếu (đã CPU mà trung vị vẫn
   * > 150 ms kéo dài ~2 s). Không tạo lại landmarker (đã CPU) — chỉ giảm
   * video xuống 240×180 @ 15 fps + giới hạn inference 15 Hz (vòng lặp) +
   * ép về 1 tay. Một chiều (không tự quay lại). Báo panel hiện toast "máy
   * yếu" (kind 'ultra') + dòng trạng thái như nấc CPU.
   */
  private async degradeToUltra(
    onDegraded?: (kind: 'cpu' | 'ultra') => void,
  ): Promise<void> {
    if (this.ultraDegraded || this.recreating || !this.landmarker) return;
    this.recreating = true;
    try {
      this.numHands = 1;
      this.gate.reset();
      this.onTwoHandsGate?.(false);
      try {
        const track = this.stream?.getVideoTracks()[0];
        await track?.applyConstraints({
          width: { ideal: HAND_ULTRA_RESOLUTION_WIDTH },
          height: { ideal: HAND_ULTRA_RESOLUTION_HEIGHT },
          frameRate: { ideal: 15, max: 15 },
        });
      } catch {
        // applyConstraints không hỗ trợ trên mọi trình duyệt — bỏ qua
        // (giới hạn 15 Hz ở vòng lặp vẫn chạy).
      }
      this.ultraDegraded = true;
      this.resolution = '240×180';
      this.lastInferenceMs = 0;
      this.inferenceSamples = [];
      updateHandPerfStats({ resolution: '240×180' });
      onDegraded?.('ultra');
    } finally {
      this.recreating = false;
    }
  }

  /** Dừng hẳn: huỷ vòng lặp, dừng track camera, đóng model. */
  stop(): void {
    this.running = false;
    this.paused = false;
    this.recreating = false;
    this.degraded = false;
    this.inferenceSamples = [];
    this.dropNext = false;
    // GĐ3: về 1 tay + reset cổng hiệu năng khi tắt camera.
    this.numHands = 1;
    this.gate.reset();
    this.onTwoHandsGate = null;
    // GĐ4: reset nấc cuối + kho số đo tay (HUD không hiện số phiên cũ).
    this.ultraDegraded = false;
    this.ultraSlowSinceMs = null;
    this.lastInferenceMs = 0;
    this.droppedFrames = 0;
    this.resolution = '640×480';
    resetHandPerfStats();
    this.idleGate.reset();
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    // Vòng 16 §6 (HAND-02): gỡ listener tạm dừng khi tab ẩn.
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
      this.video = null;
    }
    const lm = this.landmarker as { close?: () => void } | null;
    lm?.close?.();
    this.landmarker = null;
  }
}
