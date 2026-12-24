/**
 * GĐ1 Iron Man 14/12/2026 (làn B2, mục 3/6/7 lộ trình) — module THUẦN:
 * (3) đặt chính xác (fine mode P1-8), (6) clutch nghỉ tay + đóng băng khi
 * mất dấu ngắn, (7) hiệu chuẩn cá nhân rút gọn trong phiên.
 *
 * Không chạm DOM/camera/MediaPipe (trừ storage được truyền vào dạng
 * Pick<Storage,...> như cameraConsent.ts) nên harness kiểm định được
 * không cần camera thật. Panel (HandCameraPanel) là nơi duy nhất nối
 * module này vào luồng sự kiện tay; viewport chỉ nhận cờ qua
 * HandCursorDetail (fineMode/clutchActive) — điểm nối ghi ở panel.
 *
 * Bất biến giữ nguyên: buông vẫn rơi thẳng tại điểm hiệu dụng (vật),
 * không tự grab/release ngoài các đường đã khai (hết trần clutch, mở
 * tay sau mất dấu ngắn, mất dấu dài — cả ba đều rơi thẳng vận tốc 0 tại
 * điểm đóng băng), không bịa số đo, mọi ngưỡng dưới đây là số khởi đầu
 * CHƯA CHỐT — chờ ma trận tay thật oan ≤1/20, đúng ý ≥16/20.
 */
import { handAgilityEnabled, type BenchPoint } from './handMath';

// ---------------------------------------------------------------------------
// (7) Hiệu chuẩn cá nhân rút gọn — trần cứng mục 4 lộ trình.
// ---------------------------------------------------------------------------

/** Trần cứng ngưỡng pinch vào [0,22; 0,38] (mục 4 lộ trình). */
export const HAND_CALIB_PINCH_ON_MIN = 0.22;
export const HAND_CALIB_PINCH_ON_MAX = 0.38;
/** Ngưỡng ra phải ≥ ngưỡng vào + 0,10 (hysteresis tối thiểu). */
export const HAND_CALIB_PINCH_GAP_MIN = 0.1;
/** Trần cứng giữ chụm [100; 250] ms. */
export const HAND_CALIB_HOLD_MIN_MS = 100;
export const HAND_CALIB_HOLD_MAX_MS = 250;
/** Trần cửa sổ tap mặc định 220 ms (đo ảo 800 lượt 21/12), đi theo giữ
 *  chụm hiệu chuẩn; rollback 210 qua hiệu chuẩn cá nhân. */
export const HAND_TAP_MAX_MS = 220;
/** Khóa sessionStorage — cùng vòng đời đồng ý camera (đóng tab là mất). */
export const HAND_PERSONAL_CALIB_KEY = 'ol3d_hand_personal_calib_v1';

export interface HandPinchCalibration {
  /** Ngưỡng vào chụm cầm (mặc định 0,30). */
  pinchOn: number;
  /** Ngưỡng ra buông (mặc định 0,45; luôn ≥ pinchOn + 0,10). */
  pinchOff: number;
  /** Buông bắt buộc = pinchOn + 0,02 (mặc định 0,32 như HAND_FORCE_RELEASE_RATIO). */
  forceRelease: number;
  /** Giữ chụm để cầm (mặc định 220 ms; kẹp [100; 250], rollback 210 được). */
  holdMs: number;
}

export interface HandPersonalCalibration extends HandPinchCalibration {
  v: 1;
  /** Cỡ tay nghỉ / chiều rộng video (tỉ lệ, không phải landmark). */
  handSizeRatio: number;
  /** Độ sáng trung bình khung hình 0..1 lúc hiệu chuẩn (không lưu ảnh). */
  brightness: number;
  calibratedAt: string;
}

export const DEFAULT_HAND_PINCH_CALIBRATION: HandPinchCalibration = {
  pinchOn: 0.3,
  pinchOff: 0.45,
  forceRelease: 0.32,
  holdMs: 220,
};

function clampNum(v: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

/**
 * Kẹp mọi ngưỡng hiệu chuẩn vào trần cứng — áp dụng cho CẢ số suy ra từ
 * mẫu lẫn bản ghi đọc từ sessionStorage (storage bị sửa tay cũng không
 * vượt trần được). forceRelease luôn tính lại = pinchOn + 0,02.
 */
export function clampHandPinchCalibration(
  raw: Partial<HandPinchCalibration> | null | undefined,
): HandPinchCalibration {
  const pinchOn = clampNum(
    raw?.pinchOn ?? NaN,
    HAND_CALIB_PINCH_ON_MIN,
    HAND_CALIB_PINCH_ON_MAX,
    DEFAULT_HAND_PINCH_CALIBRATION.pinchOn,
  );
  const pinchOff = clampNum(
    raw?.pinchOff ?? NaN,
    pinchOn + HAND_CALIB_PINCH_GAP_MIN,
    0.65,
    Math.max(DEFAULT_HAND_PINCH_CALIBRATION.pinchOff, pinchOn + HAND_CALIB_PINCH_GAP_MIN),
  );
  return {
    pinchOn,
    pinchOff,
    forceRelease: pinchOn + 0.02,
    holdMs: Math.round(
      clampNum(
        raw?.holdMs ?? NaN,
        HAND_CALIB_HOLD_MIN_MS,
        HAND_CALIB_HOLD_MAX_MS,
        DEFAULT_HAND_PINCH_CALIBRATION.holdMs,
      ),
    ),
  };
}

export interface HandCalibrationSamples {
  /** Tỉ lệ chụm lúc xòe tay giữ yên. */
  openRatios: number[];
  /** Tỉ lệ chụm nhỏ nhất của từng lần chụm (3 lần). */
  pinchMinRatios: number[];
  /** Cỡ tay / chiều rộng video lúc xòe giữ yên. */
  handSizeRatios: number[];
  /** Độ sáng trung bình 0..1 các khung lúc xòe giữ yên. */
  brightnessSamples: number[];
  /** Độ lệch chuẩn vị trí lm9 chuẩn hoá lúc giữ yên (jitter). */
  jitterNorm: number;
}

function median(values: number[]): number {
  const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (valid.length === 0) return NaN;
  const mid = Math.floor(valid.length / 2);
  return valid.length % 2 === 1 ? valid[mid] : (valid[mid - 1] + valid[mid]) / 2;
}

/**
 * Suy ngưỡng cá nhân từ mẫu (thuần). Công thức khởi đầu CHƯA CHỐT:
 * - pinchOn = trung vị tỉ lệ chụm sâu nhất + 0,18 (chụm sâu 0,12 → 0,30
 *   đúng mặc định; tay chụm yếu sâu nhất 0,25 → chạm trần 0,38 giúp cầm
 *   được; tay chụm rất sâu 0,04 → 0,22 sàn, chặt hơn chống cầm nhầm),
 *   kẹp trần cứng [0,22; 0,38].
 * - pinchOff = pinchOn + 0,15 (giữ khoảng hysteresis mặc định 0,30→0,45),
 *   nhưng không vượt tỉ lệ xòe trung vị − 0,05 nếu tay xòe hẹp; vẫn bị
 *   kẹp ≥ pinchOn + 0,10 ở clampHandPinchCalibration.
 * - holdMs = 220 + phạt sáng yếu/jitter (sáng < 0,35 hoặc jitter lớn →
 *   giữ lâu hơn chống cầm nhầm), kẹp [100; 250].
 * Thiếu mẫu chụm/xòe → trả null (panel giữ mặc định, không bịa ngưỡng).
 */
export function deriveHandPersonalCalibration(
  samples: HandCalibrationSamples,
  nowIso: string,
): HandPersonalCalibration | null {
  const openMedian = median(samples.openRatios);
  const pinchMedian = median(samples.pinchMinRatios);
  const sizeMedian = median(samples.handSizeRatios);
  const brightness = median(samples.brightnessSamples);
  if (
    !Number.isFinite(openMedian) ||
    !Number.isFinite(pinchMedian) ||
    samples.pinchMinRatios.filter((v) => Number.isFinite(v)).length < 2 ||
    !(openMedian > pinchMedian + 0.05)
  ) {
    return null;
  }
  const pinchOnRaw = pinchMedian + 0.18;
  const pinchOffRaw = Math.min(pinchOnRaw + 0.15, openMedian - 0.05);
  const darkPenalty = Number.isFinite(brightness)
    ? Math.max(0, 0.35 - brightness) * 200
    : 0;
  const jitterPenalty = Number.isFinite(samples.jitterNorm)
    ? Math.max(0, samples.jitterNorm - 0.004) * 6000
    : 0;
  const pinch = clampHandPinchCalibration({
    pinchOn: pinchOnRaw,
    pinchOff: pinchOffRaw,
    holdMs: 220 + darkPenalty + jitterPenalty,
  });
  return {
    v: 1,
    ...pinch,
    handSizeRatio: clampNum(sizeMedian, 0.05, 0.6, 0.19),
    brightness: clampNum(brightness, 0, 1, 0),
    calibratedAt: nowIso,
  };
}

/** Đọc hiệu chuẩn phiên (null = chưa hiệu chuẩn / đã bỏ qua / hỏng). */
export function loadHandPersonalCalibration(
  storage: Pick<Storage, 'getItem'>,
): HandPersonalCalibration | null {
  try {
    const raw = storage.getItem(HAND_PERSONAL_CALIB_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HandPersonalCalibration> & {
      skipped?: boolean;
    };
    if (parsed.v !== 1 || parsed.skipped) return null;
    const pinch = clampHandPinchCalibration(parsed);
    return {
      v: 1,
      ...pinch,
      handSizeRatio: clampNum(parsed.handSizeRatio ?? NaN, 0.05, 0.6, 0.19),
      brightness: clampNum(parsed.brightness ?? NaN, 0, 1, 0),
      calibratedAt:
        typeof parsed.calibratedAt === 'string' ? parsed.calibratedAt : '',
    };
  } catch {
    return null;
  }
}

/** Đã bấm "Bỏ qua" trong phiên này chưa (không hỏi lại, dùng mặc định). */
export function isHandCalibrationSkipped(
  storage: Pick<Storage, 'getItem'>,
): boolean {
  try {
    const raw = storage.getItem(HAND_PERSONAL_CALIB_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { v?: number; skipped?: boolean };
    return parsed.v === 1 && parsed.skipped === true;
  } catch {
    return false;
  }
}

/**
 * Ghi hiệu chuẩn vào sessionStorage (KHÔNG landmark/ảnh/localStorage —
 * chỉ ngưỡng + cỡ tay tỉ lệ + sáng trung bình + thời điểm).
 */
export function saveHandPersonalCalibration(
  storage: Pick<Storage, 'setItem'>,
  calib: HandPersonalCalibration,
): boolean {
  try {
    const pinch = clampHandPinchCalibration(calib);
    storage.setItem(
      HAND_PERSONAL_CALIB_KEY,
      JSON.stringify({
        v: 1,
        ...pinch,
        handSizeRatio: clampNum(calib.handSizeRatio, 0.05, 0.6, 0.19),
        brightness: clampNum(calib.brightness, 0, 1, 0),
        calibratedAt: calib.calibratedAt,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function saveHandCalibrationSkipped(
  storage: Pick<Storage, 'setItem'>,
): boolean {
  try {
    storage.setItem(HAND_PERSONAL_CALIB_KEY, JSON.stringify({ v: 1, skipped: true }));
    return true;
  } catch {
    return false;
  }
}

export function clearHandPersonalCalibration(
  storage: Pick<Storage, 'removeItem'>,
): void {
  try {
    storage.removeItem(HAND_PERSONAL_CALIB_KEY);
  } catch {
    // Bỏ qua lỗi storage (ẩn danh / iframe sandbox).
  }
}

/**
 * Máy thu mẫu hiệu chuẩn rút gọn (thuần): bước 1 xòe giữ yên đủ
 * OPEN_FRAMES khung → bước 2 chụm–mở đủ 3 chu kỳ → xong. Panel nuôi
 * từng khung (ratio, cỡ tay, sáng, lm9); bỏ qua được bất cứ lúc nào
 * bằng reset() + saveHandCalibrationSkipped ở panel.
 * Chu kỳ chụm tính theo ngưỡng thích ứng: vào khi ratio < xòeTrungVị
 * − 0,15, ra khi ratio > xòeTrungVị − 0,05 (tay chụm yếu vẫn đếm được).
 */
export const HAND_CALIB_OPEN_FRAMES = 30;
export const HAND_CALIB_PINCH_CYCLES = 3;
export type HandCalibrationPhase = 'idle' | 'open' | 'pinch' | 'done' | 'failed';

export class HandCalibrationCollector {
  private phase: HandCalibrationPhase = 'idle';
  private openRatios: number[] = [];
  private handSizeRatios: number[] = [];
  private brightnessSamples: number[] = [];
  private lm9Samples: Array<{ x: number; y: number }> = [];
  private pinchMins: number[] = [];
  private inPinch = false;
  private cycleMin = Infinity;
  private startedMs = 0;

  get current(): HandCalibrationPhase {
    return this.phase;
  }
  get pinchCount(): number {
    return this.pinchMins.length;
  }

  start(nowMs: number): void {
    this.reset();
    this.phase = 'open';
    this.startedMs = nowMs;
  }

  reset(): void {
    this.phase = 'idle';
    this.openRatios = [];
    this.handSizeRatios = [];
    this.brightnessSamples = [];
    this.lm9Samples = [];
    this.pinchMins = [];
    this.inPinch = false;
    this.cycleMin = Infinity;
    this.startedMs = 0;
  }

  update(input: {
    ratio: number;
    handSizeRatio: number;
    brightness: number;
    lm9: { x: number; y: number } | null;
    nowMs: number;
  }): HandCalibrationPhase {
    if (this.phase !== 'open' && this.phase !== 'pinch') return this.phase;
    // Trần thời gian 30 s (hiệu chuẩn rút gọn, không kẹt panel).
    if (this.startedMs !== 0 && input.nowMs - this.startedMs > 30000) {
      this.phase = 'failed';
      return this.phase;
    }
    if (!Number.isFinite(input.ratio)) return this.phase;
    if (this.phase === 'open') {
      this.openRatios.push(input.ratio);
      if (Number.isFinite(input.handSizeRatio) && input.handSizeRatio > 0) {
        this.handSizeRatios.push(input.handSizeRatio);
      }
      if (Number.isFinite(input.brightness)) {
        this.brightnessSamples.push(input.brightness);
      }
      if (input.lm9) this.lm9Samples.push({ x: input.lm9.x, y: input.lm9.y });
      if (this.openRatios.length >= HAND_CALIB_OPEN_FRAMES) {
        this.phase = 'pinch';
      }
      return this.phase;
    }
    // phase 'pinch'
    const openMedian = median(this.openRatios);
    const enter = openMedian - 0.15;
    const exit = openMedian - 0.05;
    if (!this.inPinch && input.ratio < enter) {
      this.inPinch = true;
      this.cycleMin = input.ratio;
    } else if (this.inPinch) {
      this.cycleMin = Math.min(this.cycleMin, input.ratio);
      if (input.ratio > exit) {
        this.inPinch = false;
        this.pinchMins.push(this.cycleMin);
        this.cycleMin = Infinity;
        if (this.pinchMins.length >= HAND_CALIB_PINCH_CYCLES) {
          this.phase = 'done';
        }
      }
    }
    return this.phase;
  }

  samples(): HandCalibrationSamples {
    let jitterNorm = 0;
    if (this.lm9Samples.length >= 2) {
      const mx = this.lm9Samples.reduce((s, p) => s + p.x, 0) / this.lm9Samples.length;
      const my = this.lm9Samples.reduce((s, p) => s + p.y, 0) / this.lm9Samples.length;
      const varSum = this.lm9Samples.reduce(
        (s, p) => s + (p.x - mx) * (p.x - mx) + (p.y - my) * (p.y - my),
        0,
      );
      jitterNorm = Math.sqrt(varSum / this.lm9Samples.length);
    }
    return {
      openRatios: [...this.openRatios],
      pinchMinRatios: [...this.pinchMins],
      handSizeRatios: [...this.handSizeRatios],
      brightnessSamples: [...this.brightnessSamples],
      jitterNorm,
    };
  }
}

// ---------------------------------------------------------------------------
// (3) Fine mode + (6) Clutch/mất dấu — bộ điều khiển điểm hiệu dụng.
// ---------------------------------------------------------------------------

/** Vào fine: tốc độ cửa sổ trượt 300 ms < 15 mm/s suốt 600 ms. */
export const HAND_FINE_ENTER_SPEED_MPS = 0.015;
export const HAND_FINE_SPEED_WINDOW_MS = 300;
export const HAND_FINE_SUSTAIN_MS = 600;
/** Thoát fine: tốc độ > 45 mm/s (hysteresis 15/45 chống nhấp nháy). */
export const HAND_FINE_EXIT_SPEED_MPS = 0.045;
/** Hệ số di chuyển trong fine: điểm hiệu dụng = neo + gain × delta tay.
 * 24/12/2026 (linh hoạt, kiểm định D P1-1): 0,35 → 0,50 — chậm lại đặt
 * vật rồi đi vừa 20–40 mm/s (chưa thoát fine ở ngưỡng 45) không còn cảm
 * giác dính/nặng; vẫn giảm nửa biên độ để đặt chính xác. Cờ agility tắt
 * giữ 0,35. Ngưỡng vào/thoát fine không đổi. */
export const HAND_FINE_GAIN = 0.5;
export const HAND_FINE_GAIN_LEGACY = 0.35;
/** Gain fine hiệu dụng theo cờ rollback linh hoạt. */
export function handFineGain(): number {
  return handAgilityEnabled() ? HAND_FINE_GAIN : HAND_FINE_GAIN_LEGACY;
}
/** Vào clutch: lm9.y ≥ 0,90 (mép dưới khung) giữ chụm 400 ms. */
export const HAND_CLUTCH_EDGE_Y = 0.9;
export const HAND_CLUTCH_HOLD_MS = 400;
/** Trần clutch 15 s → rơi thẳng tại điểm đóng băng (không treo mãi). */
export const HAND_CLUTCH_MAX_MS = 15000;
/** Cầm tiếp sau clutch: chụm lại ở vùng giữa khung lm9.y ∈ [0,20; 0,75]. */
export const HAND_CLUTCH_RESUME_Y_MIN = 0.2;
export const HAND_CLUTCH_RESUME_Y_MAX = 0.75;
/** Mất dấu ngắn < 300 ms: đóng băng, quay lại neo offset không nhảy. */
export const HAND_LOST_SHORT_MS = 300;

export type HandPrecisionReleaseReason =
  | 'clutch-expired'
  | 'open-after-lost'
  | 'lost-long';

export interface HandPrecisionInput {
  /** Panel đang cầm vật (đã phát grab, chưa buông). */
  holding: boolean;
  /** Chỉ cầm 1 tay (single) mới vào fine/clutch; 2 tay/neo giữ tắt. */
  enabled: boolean;
  /** Điểm tay dẫn đã lọc; null = mất dấu tay dẫn khung này. */
  handPoint: BenchPoint | null;
  /** lm9.y chuẩn hoá của tay dẫn; null khi mất dấu. */
  lm9y: number | null;
  /** Tay dẫn đang chụm cầm thật (đã qua hiệu chuẩn cá nhân). */
  pinching: boolean;
  /** Tay dẫn đang mở rõ (pose open / xòe / ratio > ngưỡng ra). */
  openHand: boolean;
  nowMs: number;
}

export interface HandPrecisionOutput {
  /** Điểm hiệu dụng cho move/heldPoint/release; null khi chưa cầm. */
  effectivePoint: BenchPoint | null;
  fineMode: boolean;
  clutchActive: boolean;
  /**
   * true = panel phải suppress intent-release + failsafe + place khung
   * này (đang clutch, hoặc mất dấu ngắn đang đóng băng). Có điều kiện:
   * hết trần clutch / mất dấu dài / mở tay sau mất dấu thì false và
   * releaseAtFrozen bật thay thế — lưới an toàn P0 không bị vô hiệu
   * vô hạn (clutch trần 15 s, tightGrip chỉ bật trong clutch).
   */
  suppressRelease: boolean;
  /** Khớp giữ vàng + lưới an toàn miễn quét trong clutch/đóng băng. */
  tightGrip: boolean;
  /** Panel phát release vận tốc 0 tại effectivePoint ngay khung này. */
  releaseAtFrozen: boolean;
  releaseReason: HandPrecisionReleaseReason | null;
  /** Tốc độ tay cửa sổ trượt (m/s) — chẩn đoán/harness, NaN khi thiếu mẫu. */
  handSpeedMps: number;
}

const clonePoint = (p: BenchPoint): BenchPoint => ({ x: p.x, z: p.z, heightM: p.heightM });
const addPoint = (a: BenchPoint, b: BenchPoint): BenchPoint => ({
  x: a.x + b.x,
  z: a.z + b.z,
  heightM: a.heightM + b.heightM,
});
const subPoint = (a: BenchPoint, b: BenchPoint): BenchPoint => ({
  x: a.x - b.x,
  z: a.z - b.z,
  heightM: a.heightM - b.heightM,
});
const scalePoint = (a: BenchPoint, k: number): BenchPoint => ({
  x: a.x * k,
  z: a.z * k,
  heightM: a.heightM * k,
});

/**
 * Bộ điều khiển điểm hiệu dụng khi đang cầm (thuần, có trạng thái).
 *
 * - Thường: effective = hand + offset (offset 0 lúc mới cầm; sau fine/
 *   clutch/mất dấu offset được neo lại để vật KHÔNG nhảy).
 * - Fine (mục 3): tốc độ tay cửa sổ trượt 300 ms < 15 mm/s suốt 600 ms
 *   → vào fine, neo tại điểm hiệu dụng hiện tại, effective = neo +
 *   0,35 × (hand − neoTay). Tốc độ > 45 mm/s → thoát, offset = effective
 *   − hand (liên tục, không nhảy). Giữa 15–45 mm/s giữ nguyên trạng
 *   thái (hysteresis — nhầm chéo fine/thường bị chặn ở dải này).
 * - Clutch (mục 6): hạ tay dẫn xuống mép dưới (lm9.y ≥ 0,90) giữ chụm
 *   400 ms → đóng băng effective, suppress release/failsafe có điều
 *   kiện, trần 15 s hết thì releaseAtFrozen (rơi thẳng tại điểm đóng
 *   băng). Chụm lại ở vùng giữa khung → cầm tiếp với offset mới
 *   (effective giữ nguyên tại khung nối lại — không nhảy). Mở tay ở
 *   mép dưới trong clutch KHÔNG buông (nghỉ tay); muốn buông thì chụm
 *   vùng giữa cầm tiếp rồi mở, hoặc chờ trần.
 * - Mất dấu: đóng băng effective; < 300 ms tay quay lại chụm → neo
 *   offset mới không nhảy; quay lại mở tay → releaseAtFrozen tại điểm
 *   đóng băng; ≥ 300 ms → releaseAtFrozen 'lost-long' (failsafe hiện
 *   tại giữ nguyên ý nghĩa, chỉ điểm rơi là điểm đóng băng). Quay lại
 *   tư thế lưng chừng (không chụm không mở) → hết suppress, failsafe
 *   thường quyết trong 300 ms, effective vẫn đóng băng tới khi chụm
 *   lại hoặc rơi.
 */
export class HandPrecisionController {
  private offset: BenchPoint = { x: 0, z: 0, heightM: 0 };
  private effective: BenchPoint | null = null;
  private fine = false;
  private fineAnchorEff: BenchPoint | null = null;
  private fineAnchorHand: BenchPoint | null = null;
  private slowSinceMs = 0;
  private speedSamples: Array<{ point: BenchPoint; nowMs: number }> = [];
  private clutch = false;
  private clutchSinceMs = 0;
  private clutchEdgeSinceMs = 0;
  private frozen: BenchPoint | null = null;
  private lostSinceMs = 0;
  private lostFrozen = false;
  private ambiguousReturn = false;

  get fineMode(): boolean {
    return this.fine;
  }
  get clutchActive(): boolean {
    return this.clutch;
  }

  reset(): void {
    this.offset = { x: 0, z: 0, heightM: 0 };
    this.effective = null;
    this.fine = false;
    this.fineAnchorEff = null;
    this.fineAnchorHand = null;
    this.slowSinceMs = 0;
    this.speedSamples = [];
    this.clutch = false;
    this.clutchSinceMs = 0;
    this.clutchEdgeSinceMs = 0;
    this.frozen = null;
    this.lostSinceMs = 0;
    this.lostFrozen = false;
    this.ambiguousReturn = false;
  }

  private handSpeedMps(nowMs: number): number {
    // Tốc độ cửa sổ trượt 300 ms: trung bình điểm 100 ms đầu cửa sổ so
    // với trung bình 100 ms cuối (khử jitter 2 đầu mút — hiệu 2 điểm thô
    // với jitter σ 2–3 mm đã cho ~20 mm/s oan, không bao giờ vào fine).
    const early = this.speedSamples.filter((s) => s.nowMs <= nowMs - 200);
    const late = this.speedSamples.filter((s) => s.nowMs >= nowMs - 100);
    if (early.length === 0 || late.length === 0) return NaN;
    const mean = (arr: Array<{ point: BenchPoint; nowMs: number }>) => ({
      point: {
        x: arr.reduce((s, v) => s + v.point.x, 0) / arr.length,
        z: arr.reduce((s, v) => s + v.point.z, 0) / arr.length,
        heightM: arr.reduce((s, v) => s + v.point.heightM, 0) / arr.length,
      },
      nowMs: arr.reduce((s, v) => s + v.nowMs, 0) / arr.length,
    });
    const a = mean(early);
    const b = mean(late);
    const spanMs = b.nowMs - a.nowMs;
    if (spanMs < 150) return NaN;
    const d = subPoint(b.point, a.point);
    return Math.hypot(d.x, d.z, d.heightM) / (spanMs / 1000);
  }

  private output(partial: Partial<HandPrecisionOutput>): HandPrecisionOutput {
    return {
      effectivePoint: this.effective ? clonePoint(this.effective) : null,
      fineMode: this.fine,
      clutchActive: this.clutch,
      suppressRelease: false,
      tightGrip: false,
      releaseAtFrozen: false,
      releaseReason: null,
      handSpeedMps: NaN,
      ...partial,
    };
  }

  update(input: HandPrecisionInput): HandPrecisionOutput {
    const nowMs = input.nowMs;
    if (!input.holding) {
      this.reset();
      return this.output({
        effectivePoint: input.handPoint ? clonePoint(input.handPoint) : null,
      });
    }
    if (!input.enabled) {
      // Chuyển sang cầm 2 tay/neo giữ: thoát fine/clutch giữ liên tục
      // điểm hiệu dụng (offset neo lại), không đóng băng nữa.
      if (this.clutch || this.lostFrozen) {
        this.clutch = false;
        this.lostFrozen = false;
        this.frozen = null;
      }
      if (input.handPoint && this.effective) {
        this.offset = subPoint(this.effective, input.handPoint);
      }
      this.fine = false;
      this.fineAnchorEff = null;
      this.fineAnchorHand = null;
      this.slowSinceMs = 0;
      if (input.handPoint) {
        this.effective = addPoint(input.handPoint, this.offset);
      }
      return this.output({});
    }

    // --- Mất dấu tay dẫn -------------------------------------------------
    if (!input.handPoint) {
      if (this.lostSinceMs === 0) {
        this.lostSinceMs = nowMs;
        this.lostFrozen = true;
        this.frozen = this.effective ? clonePoint(this.effective) : this.frozen;
        this.ambiguousReturn = false;
      }
      const lostMs = nowMs - this.lostSinceMs;
      if (lostMs >= HAND_LOST_SHORT_MS) {
        // Mất dấu dài: failsafe hiện tại (rơi thẳng tại điểm đóng băng).
        const frozen = this.frozen ?? this.effective;
        this.effective = frozen ? clonePoint(frozen) : this.effective;
        return this.output({
          suppressRelease: false,
          tightGrip: false,
          releaseAtFrozen: true,
          releaseReason: 'lost-long',
        });
      }
      this.effective = this.frozen ? clonePoint(this.frozen) : this.effective;
      return this.output({ suppressRelease: true, tightGrip: true });
    }

    const hand = input.handPoint;

    // --- Tay quay lại sau mất dấu ---------------------------------------
    if (this.lostSinceMs !== 0) {
      const wasClutch = this.clutch;
      this.lostSinceMs = 0;
      this.lostFrozen = false;
      if (input.openHand && !input.pinching) {
        // Mở tay sau mất dấu → buông tại điểm đóng băng.
        this.effective = this.frozen ? clonePoint(this.frozen) : this.effective;
        return this.output({
          releaseAtFrozen: true,
          releaseReason: 'open-after-lost',
        });
      }
      if (input.pinching) {
        // Neo offset mới: vật đứng nguyên tại điểm đóng băng.
        const frozen = this.frozen ?? this.effective ?? hand;
        this.offset = subPoint(frozen, hand);
        this.effective = clonePoint(frozen);
        this.ambiguousReturn = false;
        if (this.fine) {
          this.fineAnchorEff = clonePoint(frozen);
          this.fineAnchorHand = clonePoint(hand);
        }
        this.speedSamples = [{ point: clonePoint(hand), nowMs }];
        this.slowSinceMs = 0;
        if (wasClutch) {
          // Vẫn clutch nếu tay còn ở mép dưới; chụm vùng giữa thì khối
          // clutch bên dưới sẽ nối lại ngay khung này.
          return this.clutchFrame(input, hand);
        }
        this.frozen = null;
        return this.output({ handSpeedMps: NaN });
      }
      // Tư thế lưng chừng: hết suppress (failsafe thường quyết), vẫn
      // đóng băng effective tới khi chụm lại / mở / failsafe rơi.
      this.ambiguousReturn = true;
      this.effective = this.frozen ? clonePoint(this.frozen) : this.effective;
      // Đang clutch mà tư thế lưng chừng: vẫn clutch (trần 15 s vẫn đếm).
      if (wasClutch) return this.clutchFrame(input, hand);
      return this.output({});
    }
    if (this.ambiguousReturn) {
      // Đang clutch: clutch quyết (cầm tiếp vùng giữa / suppress / trần),
      // mở tay trong clutch không buông như mất dấu thường.
      if (this.clutch) {
        this.ambiguousReturn = false;
        return this.clutchFrame(input, hand);
      }
      if (input.pinching) {
        const frozen = this.frozen ?? this.effective ?? hand;
        this.offset = subPoint(frozen, hand);
        this.effective = clonePoint(frozen);
        this.ambiguousReturn = false;
        this.frozen = null;
        this.speedSamples = [{ point: clonePoint(hand), nowMs }];
        if (this.fine) {
          this.fineAnchorEff = clonePoint(frozen);
          this.fineAnchorHand = clonePoint(hand);
        }
        return this.output({});
      }
      if (input.openHand) {
        this.effective = this.frozen ? clonePoint(this.frozen) : this.effective;
        return this.output({
          releaseAtFrozen: true,
          releaseReason: 'open-after-lost',
        });
      }
      this.effective = this.frozen ? clonePoint(this.frozen) : this.effective;
      return this.output({});
    }

    // --- Clutch ----------------------------------------------------------
    if (this.clutch) {
      return this.clutchFrame(input, hand);
    }
    const atBottomEdge =
      input.lm9y !== null && input.lm9y >= HAND_CLUTCH_EDGE_Y && input.pinching;
    if (atBottomEdge) {
      if (this.clutchEdgeSinceMs === 0) this.clutchEdgeSinceMs = nowMs;
      if (nowMs - this.clutchEdgeSinceMs >= HAND_CLUTCH_HOLD_MS) {
        // Vào clutch: đóng băng điểm hiệu dụng hiện tại (trước khung
        // này vật đã theo tay xuống mép dưới; từ đây đứng nguyên).
        this.effective =
          this.fine && this.fineAnchorEff && this.fineAnchorHand
            ? addPoint(
                this.fineAnchorEff,
                scalePoint(subPoint(hand, this.fineAnchorHand), handFineGain()),
              )
            : addPoint(hand, this.offset);
        this.frozen = clonePoint(this.effective);
        this.clutch = true;
        this.clutchSinceMs = nowMs;
        this.clutchEdgeSinceMs = 0;
        return this.output({ suppressRelease: true, tightGrip: true });
      }
    } else {
      this.clutchEdgeSinceMs = 0;
    }

    // --- Fine mode -------------------------------------------------------
    const prevSample = this.speedSamples[this.speedSamples.length - 1];
    if (prevSample && nowMs - prevSample.nowMs > 150) {
      // Rớt khung > 150 ms: cửa sổ cũ không còn ý nghĩa — không kết
      // luận tốc độ từ khoảng trống (không vào/thoát fine oan).
      this.speedSamples = [];
      this.slowSinceMs = 0;
    }
    this.speedSamples.push({ point: clonePoint(hand), nowMs });
    while (
      this.speedSamples.length > 2 &&
      nowMs - this.speedSamples[0].nowMs > HAND_FINE_SPEED_WINDOW_MS
    ) {
      this.speedSamples.shift();
    }
    const speed = this.handSpeedMps(nowMs);
    const windowFull =
      this.speedSamples.length >= 2 &&
      nowMs - this.speedSamples[0].nowMs >= HAND_FINE_SPEED_WINDOW_MS - 50;
    if (!this.fine) {
      this.effective = addPoint(hand, this.offset);
      if (windowFull && Number.isFinite(speed) && speed < HAND_FINE_ENTER_SPEED_MPS) {
        if (this.slowSinceMs === 0) this.slowSinceMs = nowMs;
        if (nowMs - this.slowSinceMs >= HAND_FINE_SUSTAIN_MS) {
          this.fine = true;
          this.fineAnchorEff = clonePoint(this.effective);
          this.fineAnchorHand = clonePoint(hand);
          this.slowSinceMs = 0;
        }
      } else {
        this.slowSinceMs = 0;
      }
    } else {
      if (Number.isFinite(speed) && speed > HAND_FINE_EXIT_SPEED_MPS) {
        // Thoát fine: neo offset tại điểm hiệu dụng khung này (không nhảy).
        const effBefore =
          this.fineAnchorEff && this.fineAnchorHand
            ? addPoint(
                this.fineAnchorEff,
                scalePoint(subPoint(hand, this.fineAnchorHand), handFineGain()),
              )
            : (this.effective ?? addPoint(hand, this.offset));
        this.fine = false;
        this.fineAnchorEff = null;
        this.fineAnchorHand = null;
        this.offset = subPoint(effBefore, hand);
        this.effective = clonePoint(effBefore);
        this.slowSinceMs = 0;
      } else if (this.fineAnchorEff && this.fineAnchorHand) {
        this.effective = addPoint(
          this.fineAnchorEff,
          scalePoint(subPoint(hand, this.fineAnchorHand), handFineGain()),
        );
      }
    }
    return this.output({ handSpeedMps: speed });
  }

  private clutchFrame(
    input: HandPrecisionInput,
    hand: BenchPoint,
  ): HandPrecisionOutput {
    const nowMs = input.nowMs;
    const frozen = this.frozen ?? this.effective ?? hand;
    this.effective = clonePoint(frozen);
    if (nowMs - this.clutchSinceMs >= HAND_CLUTCH_MAX_MS) {
      return this.output({
        releaseAtFrozen: true,
        releaseReason: 'clutch-expired',
      });
    }
    const resumeZone =
      input.lm9y !== null &&
      input.lm9y >= HAND_CLUTCH_RESUME_Y_MIN &&
      input.lm9y <= HAND_CLUTCH_RESUME_Y_MAX;
    if (input.pinching && resumeZone) {
      // Cầm tiếp: offset mới, vật đứng nguyên tại điểm đóng băng khung
      // này, khung sau theo tay từ offset đó (không nhảy).
      this.clutch = false;
      this.frozen = null;
      this.offset = subPoint(frozen, hand);
      this.effective = clonePoint(frozen);
      this.speedSamples = [{ point: clonePoint(hand), nowMs }];
      this.slowSinceMs = 0;
      if (this.fine) {
        this.fineAnchorEff = clonePoint(frozen);
        this.fineAnchorHand = clonePoint(hand);
      }
      return this.output({});
    }
    return this.output({ suppressRelease: true, tightGrip: true });
  }
}
