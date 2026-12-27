/**
 * HAND-01 (Vòng 2) — Toán thuần cho nhận diện bàn tay bằng camera.
 * Mọi hàm ở đây đều thuần (không chạm DOM / camera / MediaPipe) nên kiểm
 * định được bằng script mà không cần camera thật.
 *
 * Nguồn số liệu:
 * - Pinch: tỉ lệ |ngón cái 4 − ngón trỏ 8| / cỡ bàn tay |cổ tay 0 − MCP giữa 9|,
 *   trễ hai ngưỡng vào 0.30 / ra 0.45 (nghiên cứu sâu 26/11/2026).
 * - Trọng lực: g live từ kho môi trường (environmentStore.getGravityMps2()),
 *   fallback về hằng chuẩn STANDARD_GRAVITY_MPS2 = 9.80665 m/s²
 *   (LabEnvironmentEngine.ts) — Vòng 5 (B). KHÔNG hard-code 9.81 mới.
 * - Giới hạn bàn (tâm vật, Vòng 9): BENCH_LIMIT_X_M = 1.15,
 *   BENCH_LIMIT_Z_M = 0.435 (benchMath.ts); giới hạn tay ảo (Vòng 46):
 *   HAND_LIMIT_X_M = 1.20, HAND_LIMIT_Z_M = 0.4875 — tay đi tới mép bàn.
 */

import { getGravityMps2 } from '../three-runtime/environmentStore';
// GĐ1 14/12/2026 (làn B2 mục 7): kiểu hiệu chuẩn pinch cá nhân — import
// type-only từ handPrecision (module thuần) để không vòng runtime.
import type { HandPinchCalibration } from './handPrecision';
// Vòng 9 (1): giới hạn bàn dùng chung từ benchMath (giữ tên export cũ).
// Vòng 46: giới hạn tay ảo (tới mép bàn) + mặt phẳng kệ dùng chung.
import {
  BENCH_LIMIT_X_M,
  BENCH_LIMIT_Z_M,
  HAND_LIMIT_X_M,
  HAND_LIMIT_Z_M,
  SHELF_Y_M,
  SHELF_Z_M,
} from '../three-runtime/benchMath';

/**
 * Vòng 5 (B): g live cho rơi khi buông tay — đọc từ kho môi trường
 * (người dùng đổi preset Mặt Trăng thì vật rơi chậm lại thật), fallback về
 * hằng chuẩn STANDARD_GRAVITY_MPS2 khi kho chưa có giá trị.
 */
export function getLiveGravityMps2(): number {
  return getGravityMps2();
}

export { BENCH_LIMIT_X_M, BENCH_LIMIT_Z_M, HAND_LIMIT_X_M, HAND_LIMIT_Z_M, SHELF_Y_M, SHELF_Z_M };
/** Độ cao tối đa tay có thể nâng vật (m, trên mặt bàn). */
export const HAND_MAX_HEIGHT_M = 0.35;
/** Ngưỡng pinch: vào cầm / ra buông. */
export const PINCH_ON_RATIO = 0.3;
export const PINCH_OFF_RATIO = 0.45;

export interface Landmark {
  x: number;
  y: number;
  z: number;
}

function dist(a: Landmark, b: Landmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Tỉ lệ chụm = khoảng cách đầu ngón cái (4) − đầu ngón trỏ (8), chia cho cỡ
 * bàn tay (cổ tay 0 − khớp MCP ngón giữa 9). Chuẩn hoá theo cỡ tay nên không
 * phụ thuộc khoảng cách tay–camera. Trả về NaN khi thiếu landmark.
 */
export function computePinchRatio(landmarks: Landmark[] | null | undefined): number {
  if (!landmarks || landmarks.length < 10) return NaN;
  const handSize = dist(landmarks[0], landmarks[9]);
  if (!(handSize > 0)) return NaN;
  return dist(landmarks[4], landmarks[8]) / handSize;
}

/** Máy trạng thái chụm với trễ hai ngưỡng + giữ + nguội sau buông. */
export type PinchState = 'open' | 'pinching';
export class PinchStateMachine {
  private state: PinchState = 'open';
  private pinchSinceMs = 0;
  private lastReleaseMs = -10000;
  // 24/12/2026 (linh hoạt, trục ngón đo nền B): mẫu tỉ lệ khung trước
  // để nội suy thời điểm qua ngưỡng + ân hạn 1 khung nhiễu vọt ngưỡng.
  private prevRatio = NaN;
  private prevMs = 0;
  private excursionFrames = 0;
  // GĐ1 14/12/2026 (mục 7): ngưỡng cá nhân — mặc định đúng hằng cũ,
  // panel truyền hiệu chuẩn đã kẹp trần cứng qua configure().
  private holdMs: number;
  private pinchOn = PINCH_ON_RATIO;
  private pinchOff = PINCH_OFF_RATIO;
  constructor(
    holdMs = HAND_PINCH_HOLD_MS,
    private readonly cooldownMs = 150,
  ) {
    this.holdMs = holdMs;
  }
  /** Áp ngưỡng hiệu chuẩn cá nhân (đã kẹp trần ở handPrecision). */
  configure(calib: HandPinchCalibration): void {
    this.holdMs = calib.holdMs;
    this.pinchOn = calib.pinchOn;
    this.pinchOff = calib.pinchOff;
  }
  get current(): PinchState {
    return this.state;
  }
  /**
   * Cập nhật với tỉ lệ chụm hiện tại. Trả về trạng thái mới.
   * - open → pinching: tỉ lệ < 0.30 và giữ liên tục đủ holdMs.
   * - pinching → open: tỉ lệ > 0.45, rồi nguội cooldownMs trước khi cầm lại.
   */
  /**
   * Thời điểm tỉ lệ qua `threshold` ước lượng bằng nội suy tuyến tính
   * giữa khung trước và khung này (kẹp lùi tối đa 120 ms). Lượng tử
   * khung hình là gốc trễ grab máy nặng (10 fps: phát hiện chụm trễ
   * tới 100 ms rồi còn giữ 220 ms — đo nền B: chụm 350 ms chỉ grab
   * 103/200). Nội suy KHÔNG nới holdMs: thời gian giữ theo đồng hồ
   * thật ước lượng vẫn đủ 220 ms, chỉ bỏ phần trễ lượng tử. Cờ
   * agility tắt → mốc khung như cũ.
   */
  private crossingMs(threshold: number, ratio: number, nowMs: number): number {
    if (!handAgilityEnabled()) return nowMs;
    if (
      Number.isFinite(this.prevRatio) &&
      this.prevMs > 0 &&
      nowMs > this.prevMs &&
      // P1-1 vòng 2 (24/12/2026, D+B tái hiện): chặn khoảng trống
      // khung ≤150 ms như HandIntentMachine — mất dấu ≥500 ms quay
      // lại đã chụm sâu từng được lùi mốc giữ tối đa 120 ms nên grab
      // sau chỉ 100–133 ms quan sát thay vì đủ hold 220 ms (nới cổng
      // oan hiệu dụng). Gap dài → mốc = khung quay lại, giữ đủ hold.
      nowMs - this.prevMs <= 150 &&
      this.prevRatio !== ratio &&
      (this.prevRatio - threshold) * (ratio - threshold) <= 0
    ) {
      const frac = (this.prevRatio - threshold) / (this.prevRatio - ratio);
      const est = this.prevMs + frac * (nowMs - this.prevMs);
      return Math.max(nowMs - 120, Math.min(nowMs, est));
    }
    return nowMs;
  }
  /** P1-1 vòng 2: HandIntentMachine báo khoảng mất dấu tường minh
   *  (khung hasHand=false) — phần vượt 150 ms không tính vào đồng hồ
   *  giữ chụm, giữ nguyên phần chụm ĐÃ quan sát trước gap. Khung
   *  thưa không mất dấu (máy nặng/test tổng hợp) không bị dịch. */
  noteUnobservedGap(excessMs: number): void {
    if (this.pinchSinceMs !== 0 && excessMs > 0) this.pinchSinceMs += excessMs;
    this.excursionFrames = 0;
  }
  update(ratio: number, nowMs: number): PinchState {
    // Ân hạn 1 khung chỉ còn nghĩa khi khung kề nhau (≤150 ms).
    if (this.prevMs > 0 && nowMs - this.prevMs > 150) {
      this.excursionFrames = 0;
    }
    if (this.state === 'open') {
      if (Number.isFinite(ratio) && ratio < this.pinchOn) {
        this.excursionFrames = 0;
        if (this.pinchSinceMs === 0) {
          this.pinchSinceMs = this.crossingMs(this.pinchOn, ratio, nowMs);
        }
        if (nowMs - this.pinchSinceMs >= this.holdMs && nowMs - this.lastReleaseMs >= this.cooldownMs) {
          this.state = 'pinching';
          this.pinchSinceMs = 0;
        }
      } else if (
        handAgilityEnabled() &&
        this.pinchSinceMs !== 0 &&
        Number.isFinite(ratio) &&
        ratio < this.pinchOff &&
        this.excursionFrames < 1
      ) {
        // Ân hạn 1 khung nhiễu vọt qua pinchOn nhưng chưa tới pinchOff:
        // không reset đồng hồ giữ (trước đây 1 khung nhiễu ở sáng kém
        // làm grab trễ/trượt). Vọt khung thứ 2 hoặc qua pinchOff → reset.
        this.excursionFrames += 1;
      } else {
        this.pinchSinceMs = 0;
        this.excursionFrames = 0;
      }
    } else if (Number.isFinite(ratio) && ratio > this.pinchOff) {
      this.state = 'open';
      this.lastReleaseMs = this.crossingMs(this.pinchOff, ratio, nowMs);
      this.pinchSinceMs = 0;
      this.excursionFrames = 0;
    }
    if (Number.isFinite(ratio)) {
      this.prevRatio = ratio;
      this.prevMs = nowMs;
    }
    return this.state;
  }
  reset(): void {
    this.state = 'open';
    this.pinchSinceMs = 0;
    this.lastReleaseMs = -10000;
    this.prevRatio = NaN;
    this.prevMs = 0;
    this.excursionFrames = 0;
  }
}

/** Lọc One Euro (mặc định minCutoff 1.0 Hz, beta 0, dCutoff 1.0 Hz).
 *  Vòng 48: thêm trần cutoff `maxCutoff` (mặc định không trần — giữ hành vi
 *  cũ cho caller không truyền): `cutoff = minCutoff + β·|dxHat|` không giới
 *  hạn sẽ mở toang đúng lúc nhiễu nhảy landmark lớn; trần 4 Hz (X/H) /
 *  3 Hz (Z) là biên an toàn mới (NCKH #2 §3.2). */
export class OneEuroFilter {
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;
  constructor(
    private readonly minCutoff = 1.0,
    private readonly beta = 0,
    private readonly dCutoff = 1.0,
    private readonly maxCutoff = Infinity,
  ) {}
  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }
  filter(x: number, nowMs: number): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x;
      this.tPrev = nowMs;
      return x;
    }
    const dt = Math.max(1, nowMs - this.tPrev) / 1000;
    const dx = (x - this.xPrev) / dt;
    const aD = this.alpha(this.dCutoff, dt);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;
    const cutoff = Math.min(this.maxCutoff, this.minCutoff + this.beta * Math.abs(dxHat));
    const a = this.alpha(cutoff, dt);
    const xHat = a * x + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    this.dxPrev = dxHat;
    this.tPrev = nowMs;
    return xHat;
  }
  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }
}

export interface BenchPoint {
  /** X trên mặt bàn (m), −1,20..+1,20 (Vòng 46: tay tới mép bàn). */
  x: number;
  /** Z trên mặt bàn (m), −0,4875..+0,4875 (Vòng 46: tay tới mép bàn). */
  z: number;
  /** Độ cao vật so với mặt bàn (m), 0..0.35. */
  heightM: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * 24/12/2026 (user: "tay cần di chuyển linh hoạt hơn") — cờ rollback
 * cho cả gói linh hoạt (remap biên X/cao, chiều sâu mềm + K lớn hơn,
 * lọc điểm mở nhanh hơn, kẹp tốc độ cao, fine gain, con trỏ panel,
 * damp tay ảo/vật). Mặc định BẬT; đặt localStorage
 * 'openlab:hand-agility' = 'off' để về đúng hành vi bản live 23/12
 * (commit 6238bbb6) mà không cần bản mới. Cache 500 ms để không đọc
 * localStorage mỗi khung; xóa khóa/đặt khác 'off' = bật lại.
 */
export const HAND_AGILITY_STORAGE_KEY = 'openlab:hand-agility';
let handAgilityCache: { value: boolean; atMs: number } | null = null;
export function handAgilityEnabled(nowMs: number = Date.now()): boolean {
  if (handAgilityCache && nowMs - handAgilityCache.atMs < 500) {
    return handAgilityCache.value;
  }
  let value = true;
  try {
    value = globalThis.localStorage?.getItem(HAND_AGILITY_STORAGE_KEY) !== 'off';
  } catch {
    value = true;
  }
  handAgilityCache = { value, atMs: nowMs };
  return value;
}
/** Xóa cache cờ linh hoạt (verify + đổi cờ không chờ 500 ms). */
export function clearHandAgilityCache(): void {
  handAgilityCache = null;
}

/**
 * 24/12/2026 tối (tay thật: không điều khiển được chức năng trên vật,
 * xoay 2 tay chậm, tay vào trong giật) — cờ rollback gói chức năng:
 * hitbox van/cọc lớn hơn + vòng tiệm cận, xoay khung nhanh hơn + vệt
 * hướng lóe mờ, tiền lọc Z chuẩn hoá dt. Mặc định BẬT; đặt
 * localStorage 'openlab:hand-func' = 'off' về hành vi bản live
 * 56b895e5. Cache 500 ms như cờ agility.
 */
export const HAND_FUNC_STORAGE_KEY = 'openlab:hand-func';
let handFuncCache: { value: boolean; atMs: number } | null = null;
export function handFuncEnabled(nowMs: number = Date.now()): boolean {
  if (handFuncCache && nowMs - handFuncCache.atMs < 500) return handFuncCache.value;
  let value = true;
  try {
    value = globalThis.localStorage?.getItem(HAND_FUNC_STORAGE_KEY) !== 'off';
  } catch { value = true; }
  handFuncCache = { value, atMs: nowMs };
  return value;
}
export function clearHandFuncCache(): void { handFuncCache = null; }

/**
 * Cổng nhắc hiệu chuẩn sâu (vòng 2, đo B: chưa hiệu chuẩn lệch cỡ
 * tay 25% → lỗi Z −161/+146 mm, van 0%): chưa có mốc hiệu chuẩn
 * (nút 2 điểm / cá nhân) mà cỡ tay trung vị lệch mốc mặc định
 * |ln(s/sRefMặcĐịnh)| > 0,18 (≈20%) thì phải nhắc hiệu chuẩn thay
 * vì im lặng cướp cầm. Đã hiệu chuẩn → không nhắc.
 */
export function depthCalibrationReminderNeeded(input: {
  calibrated: boolean;
  medianSizeRatio: number;
}): boolean {
  if (input.calibrated) return false;
  if (!Number.isFinite(input.medianSizeRatio) || input.medianSizeRatio <= 0) return false;
  return Math.abs(Math.log(input.medianSizeRatio)) > 0.18;
}

/**
 * Điểm ngắm affordance (kiểm định D 24/12 tối, P0-1): người dùng ngắm
 * bằng ĐẦU NGÓN chụm, còn điểm logic cầm vật là gốc ngón giữa lm9 —
 * lệch hệ thống 27–54 mm ngang, ~40 mm cao, lớn hơn hitbox van/cọc
 * nên chụm đúng khóa vẫn trượt sang cầm vật cha. Trung điểm lm4/lm8
 * chiếu qua CÙNG mapper benchPointFromHand cho điểm ngắm affordance;
 * điểm cầm/đặt vật lm9 giữ nguyên. Thiếu landmark → null (caller
 * dùng điểm lm9 như cũ).
 */
export function pinchAimLandmark(
  lm: readonly Landmark[] | null | undefined,
): Landmark | null {
  const a = lm?.[4];
  const b = lm?.[8];
  if (!a || !b) return null;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 };
}

/**
 * Điểm ngắm đầu ngón trên bàn (vòng 3, 24/12 tối — jack DMM): offset
 * aim−lm9 cộng vào điểm lm9 đã lọc. Riêng Z: khi DepthTrust đóng băng
 * CHỈ vì cổ tay sát mép khung (out-of-frame — ngắm jack thấp, đầu
 * ngón vẫn trong khung), aim lấy Z từ cỡ tay không đóng băng; điểm
 * cầm vật lm9 vẫn đóng băng như cũ. Lý do đóng băng khác (nhảy cỡ/
 * xoay cạnh/tỉ lệ) giữ đóng băng cả aim. Cờ hand-func tắt → aim=point.
 */
export function pinchAimBenchPoint(args: {
  point: BenchPoint;
  raw: BenchPoint;
  aimLm: Landmark;
  sizePx: number;
  sRef: number;
  lastZ: number;
  trusted: boolean;
  trustReason: DepthTrustReason;
  palmNormalAbsZ: number;
  depthCal?: DepthCalibrationTwoPoint;
}): BenchPoint {
  if (!handFuncEnabled()) return args.point;
  const aimRaw = benchPointFromHand(args.aimLm, args.sizePx, args.sRef, args.lastZ, !args.trusted, {
    depthCal: args.depthCal,
    trustReason: args.trustReason,
    palmNormalAbsZ: args.palmNormalAbsZ,
  });
  // Chỉ mở Z aim khi đóng băng out-of-frame làm Z kẹt xa Z cỡ tay
  // >40 mm (jack DMM); gần thì giữ đóng băng tránh nhiễu cỡ tay.
  if (!args.trusted && args.trustReason === 'out-of-frame') {
    const unfrozen = benchPointFromHand(args.aimLm, args.sizePx, args.sRef, args.lastZ, false, {
      depthCal: args.depthCal,
      trustReason: 'ok',
      palmNormalAbsZ: args.palmNormalAbsZ,
    });
    if (Math.abs(unfrozen.z - aimRaw.z) > 0.04) aimRaw.z = unfrozen.z;
  }
  return {
    x: args.point.x + (aimRaw.x - args.raw.x),
    z: args.point.z + (aimRaw.z - args.raw.z),
    heightM: args.point.heightM + (aimRaw.heightM - args.raw.heightM),
  };
}

/**
 * Ánh xạ landmark 9 (MCP ngón giữa — điểm neo con trỏ) sang mặt bàn.
 * @deprecated GĐ1 (Iron Man): mapping cũ bị đổi chỗ (ảnh y → bench Z, cỡ tay
 * → độ cao — ngược trực giác). Dùng `benchPointFromHand` thay thế. Giữ lại
 * để tương thích (suite tay cũ vẫn kiểm) — không dùng trong code mới.
 * Camera selfie bị lật ngang nên X đảo dấu. Y ảnh (0 trên, 1 dưới) → Z bàn
 * (trên ảnh = xa, Z âm; dưới ảnh = gần, Z dương). Độ sâu chỉ là gợi ý từ cỡ
 * bàn tay, clamp 0..0.35 m — không dùng z thô của MediaPipe (nhiễu, không có
 * đơn vị thực).
 */
export function landmarkToBench(
  landmark9: Landmark,
  handSizeNorm: number,
): BenchPoint {
  const x = clamp((0.5 - landmark9.x) * 2 * BENCH_LIMIT_X_M, -BENCH_LIMIT_X_M, BENCH_LIMIT_X_M);
  const z = clamp((landmark9.y - 0.5) * 2 * BENCH_LIMIT_Z_M, -BENCH_LIMIT_Z_M, BENCH_LIMIT_Z_M);
  // Tay càng gần camera (cỡ tay càng lớn) thì nâng càng cao; tay xa → thấp.
  const heightM = clamp((handSizeNorm - 0.12) * 2.5, 0, HAND_MAX_HEIGHT_M);
  return { x, z, heightM };
}

/** Một bước tích phân rơi: vy -= g·dt; y += vy·dt; chạm y=0 thì dừng. */
export function stepDrop(
  y: number,
  vy: number,
  dtS: number,
  g: number = getLiveGravityMps2(),
): { y: number; vy: number; landed: boolean } {
  const nextVy = vy - g * dtS;
  const nextY = y + nextVy * dtS;
  if (nextY <= 0) return { y: 0, vy: 0, landed: true };
  return { y: nextY, vy: nextVy, landed: false };
}

// ---------------------------------------------------------------------------
// Vòng 16 §6 (HAND-02) — Giảm tải khi máy yếu (không có máy yếu thật để đo).
// ---------------------------------------------------------------------------
/** Cửa sổ trượt để tính trung vị thời gian suy luận (số frame gần nhất). */
export const HAND_DEGRADATION_WINDOW = 30;
/** Trung vị > 50 ms → bỏ khung (chạy inference cách khung). */
export const HAND_DROP_FRAME_MEDIAN_MS = 50;
/** Trung vị > 100 ms (kéo dài cả cửa sổ 30 frame ≈ 1 s) → hạ cấp CPU. */
export const HAND_DEGRADE_MEDIAN_MS = 100;

export type HandDegradationAction = 'none' | 'drop-frames' | 'degrade-to-cpu';

export interface HandDegradationDecision {
  action: HandDegradationAction;
  /** Trung vị thời gian suy luận trên cửa sổ (ms; NaN khi chưa đủ mẫu). */
  medianMs: number;
  /** Số mẫu trong cửa sổ (tối đa HAND_DEGRADATION_WINDOW). */
  sampleCount: number;
}

function medianOf(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Quyết định giảm tải từ thời gian suy luận các frame gần nhất (thuần).
 *
 * - Chưa đủ 30 mẫu → 'none' (chưa kết luận được máy yếu).
 * - Trung vị cửa sổ 30 frame > 100 ms → 'degrade-to-cpu' (kéo dài cả cửa
 *   sổ ≈ 1 s nên coi là chậm bền, không phải nhiễu 1 frame).
 * - Trung vị > 50 ms → 'drop-frames' (bỏ khung xen kẽ, giảm một nửa tải
 *   inference nhưng vẫn cập nhật tay mỗi 2 frame).
 * - Đã hạ cấp rồi (alreadyDegraded) → 'none' (một chiều, không hạ thêm).
 *
 * Giới hạn: ngưỡng 50/100 ms là heuristic từ mục tiêu 25–30 fps (nghiên
 * cứu 26/11/2026: inference ≥ 25 fps, latency trung vị < 150 ms); số
 * fps/latency thực tế trên máy yếu cần kiểm chứng bằng máy thật sau merge —
 * không tuyên bố con số hiệu năng.
 */
export function decideHandDegradation(
  recentInferenceMs: number[],
  alreadyDegraded: boolean,
): HandDegradationDecision {
  const window = recentInferenceMs.slice(-HAND_DEGRADATION_WINDOW);
  const medianMs = medianOf(window);
  if (alreadyDegraded || window.length < HAND_DEGRADATION_WINDOW) {
    return { action: 'none', medianMs, sampleCount: window.length };
  }
  if (medianMs > HAND_DEGRADE_MEDIAN_MS) {
    return { action: 'degrade-to-cpu', medianMs, sampleCount: window.length };
  }
  if (medianMs > HAND_DROP_FRAME_MEDIAN_MS) {
    return { action: 'drop-frames', medianMs, sampleCount: window.length };
  }
  return { action: 'none', medianMs, sampleCount: window.length };
}

// ---------------------------------------------------------------------------
// GĐ1 (Iron Man) — Tay ảo + 1 tay cầm/di chuyển/buông đúng trực giác.
// Lộ trình: docs/implementation/HAND_ROADMAP_IRONMAN.md §5 (GĐ1).
// Thiết kế chiều sâu: docs/implementation/INTL_VONG26_HAND_DEPTH_DESIGN.md §2.
// Ranh giới GĐ1: chỉ mapper mới + grab delta + buông có quán tính + mất tay
// + máy trạng thái ý định + tay ảo (LabViewport3D). Nút hiệu chuẩn + luật
// đóng băng Z là GĐ2; 2 tay là GĐ3; HUD đo + nấc degrade cuối là GĐ4.
// ---------------------------------------------------------------------------

/** 21 cặp nối khung xương tay (MediaPipe) — dùng chung cho panel 2D + tay ảo 3D. */
export const HAND_LANDMARK_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

/** Tỉ lệ cỡ tay mặc định khi chưa hiệu chuẩn (GĐ2 mới có nút hiệu chuẩn): s_ref = 0,19 × videoWidth. */
export const DEFAULT_HAND_SIZE_REF_RATIO = 0.19;
/** Hệ số log chiều sâu (chế độ 1 điểm): tay lại gần gấp đôi khoảng cách hiệu chuẩn → Z chạm mép SAU (kệ, −0,4875 m) — Vòng 49 lật dấu theo D0(b): tay gần → đi SÂU (Z−).
 * 24/12/2026 (linh hoạt): K 0,63 → 0,72 khi cờ agility bật — tỉ lệ cỡ
 * 1,5 (đẩy 60→40 cm) tới Z −0,304 thay vì −0,255; kéo 0,67 tới +0,300
 * thay vì +0,252; ngưỡng yếu dính kệ −0,10 đạt ở tỉ lệ 1,149 thay vì
 * 1,172. Cờ tắt giữ 0,63 (HAND_DEPTH_LOG_K_LEGACY). */
export const HAND_DEPTH_LOG_K = 0.72;
export const HAND_DEPTH_LOG_K_LEGACY = 0.63;
/** Vùng chết chiều sâu MỀM (24/12/2026): trừ 0,01 khỏi |ln(s/s_ref)|
 * trước khi nhân K — không còn bậc nhảy. Luật cũ (cờ tắt): vùng chết
 * CỨNG 0,05 giữ nguyên Z hiện tại, qua ngưỡng Z nhảy bậc ≈31,5 mm và
 * kẹt tại bậc (đo ẢO: tay yên nhiễu cỡ 3% σZ đã lọc 32,7 mm; luật mềm
 * 0,01 + K 0,72 còn 6,1 mm — xem verify-tay-linh-hoat-20261224). */
export const HAND_DEPTH_DEADZONE = 0.01;
export const HAND_DEPTH_DEADZONE_LEGACY = 0.05;
/**
 * Tỉ lệ vẽ tay ảo: 1 đơn vị chuẩn hoá ≈ 0,54 m.
 * 12/12/2026 (lệnh user 23:03 11/12, làn A ca đêm): tay ảo nhỏ lại còn
 * 60% kích thước trước (0,9 → 0,54) — bề ngang lòng bàn tay chuẩn hoá
 * 90,0 mm → 54,0 mm, vẫn hằng số theo khoảng cách nhờ chia cho k ở
 * handAvatarScaleMForSpread. Mọi yếu tố hình tay (khớp/vòng/đốt/khe)
 * co cùng ×0,6 ở khối hằng V55 dưới; vùng cầm/snap là logic riêng
 * (HAND_GRAB_RADIUS_M, HAND_SHELF_*, SHELF_SNAP_*) không đổi.
 */
export const HAND_AVATAR_SCALE_M = 0.54;
/**
 * 11/12/2026 (làn 4, yêu cầu tay thật "tay xa nhỏ lại, gần lớn lên" +
 * thiết kế V58 phụ lục cỡ tay không đổi §2.1): hệ số xòe biểu kiến
 * k = s/sRef (cỡ tay px hiện tại / cỡ lúc hiệu chuẩn). Độ lệch landmark
 * thô tỉ lệ với k (phối cảnh s ∝ 1/d) nên vẽ tay ảo phải chia cho k —
 * cỡ tay ảo trong không gian mô phỏng giữ nguyên như lúc hiệu chuẩn,
 * không đổi theo khoảng cách tay thật tới camera. k kẹp [0,4, 2,5]
 * (cùng khoảng tin cậy sâu HAND_DEPTH_RATIO_MIN/MAX); s/sRef không hợp
 * lệ → k = 1 (không chuẩn hóa — hành vi cũ, không throw).
 */
export function handAvatarSpreadScale(s: number, sRef: number): number {
  if (!(s > 0) || !(sRef > 0) || !Number.isFinite(s) || !Number.isFinite(sRef)) return 1;
  return clamp(s / sRef, HAND_DEPTH_RATIO_MIN, HAND_DEPTH_RATIO_MAX);
}
/** Tỉ lệ vẽ tay ảo đã hiệu chỉnh ngược theo khoảng cách: 0,54 / k (12/12/2026: 60% của 0,9/k). */
export function handAvatarScaleMForSpread(spreadScale: number): number {
  const k =
    Number.isFinite(spreadScale) && spreadScale > 0
      ? clamp(spreadScale, HAND_DEPTH_RATIO_MIN, HAND_DEPTH_RATIO_MAX)
      : 1;
  return HAND_AVATAR_SCALE_M / k;
}
/**
 * Vòng 55 (tay robot khớp rõ — Phiên 16 §2.2, thiết kế THIET_KE_V55_TAY_ROBOT
 * §3.1): hình học tay ảo. Cầu khớp to hơn đoạn ngón để khớp đọc được
 * bằng mắt; vòng phát sáng quanh khớp (marker khớp, dùng màu trạng thái —
 * chung material với khớp/đoạn nên đổi màu đồng bộ, không màu cố định).
 * 12/12/2026 (lệnh user 23:03 11/12): mọi số dưới = số V55 × 0,6 theo cỡ
 * tay 60% (tỉ lệ khớp/đốt 1,5× và mọi quan hệ khe giữ nguyên):
 * - Bán kính khớp 5,4 mm (trước 9 mm); đoạn ngón r 3,6 mm (trước 6 mm).
 * - Vòng: bán kính 7,2 mm (ngoài mặt cầu khớp 1,8 mm), ống 0,9 mm.
 * - Khe hở 1,2 mm tính từ MẶT cầu khớp (không phải từ tâm khớp): đầu đoạn
 *   phải nằm ngoài mặt cầu thì khe hở mới nhìn thấy được.
 * - Thanh tối thiểu 2,4 mm: đoạn ngắn nhất không biến mất ở tay nhỏ.
 */
export const HAND_JOINT_RADIUS_M = 0.0054;
export const HAND_JOINT_RING_RADIUS_M = 0.0072;
export const HAND_JOINT_RING_TUBE_M = 0.0009;
export const HAND_JOINT_GAP_M = 0.0012;
export const HAND_SEG_MIN_LEN_M = 0.0024;
/** Bán kính đốt/lóng tay ảo 3,6 mm (12/12/2026: 60% của 6 mm cứng cũ trong viewport; nay hằng dùng chung để kiểm chứng khóa được). */
export const HAND_SEG_RADIUS_M = 0.0036;
/**
 * 12/12/2026 (lệnh user 23:03 11/12 — tăng độ phân giải/chi tiết tay ảo):
 * số segment hình học dùng chung cho cả 2 tay (3 geometry, draw call
 * không đổi, 0 cấp phát mỗi khung). Cầu khớp 16×12 → 24×18; đốt lathe
 * đầu bo tròn 20 mặt quanh trục (trước cylinder đầu phẳng 12 mặt); vòng
 * torus 8×24 → 12×40. Tổng tam giác tay 32.928 → 89.712 cho 2 tay (đo three thật) —
 * vẫn nhỏ so với cảnh lab, không thêm mesh/material.
 */
export const HAND_JOINT_SPHERE_WIDTH_SEGMENTS = 24;
export const HAND_JOINT_SPHERE_HEIGHT_SEGMENTS = 18;
export const HAND_SEG_RADIAL_SEGMENTS = 20;
export const HAND_JOINT_RING_RADIAL_SEGMENTS = 12;
export const HAND_JOINT_RING_TUBULAR_SEGMENTS = 40;
/**
 * Vòng 55: độ dài đốt (12/12/2026: lathe đầu bo tròn, dài 1 đơn vị) giữa 2 khớp cách nhau jointDistM — rút ngắn
 * 2×(bán kính khớp + khe hở) để khe hở nhìn thấy được ở cả 2 đầu, giữ tâm
 * (không đổi mapping tay→vật); kẹp tối thiểu để đoạn ngắn nhất không biến mất.
 */
export function handAvatarSegmentLen(jointDistM: number): number {
  return Math.max(
    HAND_SEG_MIN_LEN_M,
    jointDistM - 2 * (HAND_JOINT_RADIUS_M + HAND_JOINT_GAP_M),
  );
}
/**
 * Tốc độ tay tối đa (kẹp delta từng khung): X/Z 2,0 m/s, cao 1,0 m/s.
 * Vòng 48: X/Z 1,0 → 1,5 kèm sửa cơ chế kẹp→lọc (gốc kẹp là đích đã
 * kẹp, không phải điểm đã lọc) nên tốc độ hiệu dụng bằng tốc độ kẹp,
 * không còn bị nhân alpha ≈ 0,17 (KT-15-S-2).
 * 13/12/2026 (làn 1, đo harness verify-tay-zoom-quay-tocdo-20261213):
 * X/Z 1,5 → 2,0, cao 0,6 → 1,0 — quẹt tay thật 2,0 m/s tay ảo tụt
 * 21,5 cm (kẹp 1,5 là sàn tụt 15 cm + trễ lọc), nâng vật 0,15 m mất
 * 333 ms đạt 90% vì kẹp cao 0,6 m/s. Kẹp vẫn chặn nhảy landmark
 * (≤ 6,7 cm/khung ở 30 fps); jitter tay yên σ ~7 mm không chạm kẹp
 * nên độ mượt lúc dừng không đổi. Guard cầm/buông không phụ thuộc
 * kẹp này (pose/ratio + đồng hồ), lưới an toàn P0 không đổi.
 */
export const HAND_MAX_SPEED_XZ_MPS = 2.0;
export const HAND_MAX_SPEED_H_MPS = 1.0;
/** Kẹp tốc độ cao khi cờ agility bật (24/12/2026): 1,0 → 1,6 m/s —
 * bước nâng 0,15 m t90 167 → 133 ms (ẢO, cùng lọc cũ); XZ giữ 2,0
 * (đã đủ, nâng nữa chỉ cho landmark nhảy đi xa — kiểm định D P2). */
export const HAND_MAX_SPEED_H_AGILE_MPS = 1.6;
/** Kẹp tốc độ XZ khi cờ agility bật (24/12/2026): 2,0 → 2,6 m/s — bước
 * quẹt 0,30 m t90 bị kẹp 2,0 chặn ở ~152 ms (đo nền B); kẹp vẫn chặn
 * nhảy landmark ≤87 mm/khung ở 30 fps. Cờ tắt giữ 2,0. */
export const HAND_MAX_SPEED_XZ_AGILE_MPS = 2.6;
/** Grace mất tay giữa lúc cầm (ms) — quá thì tự buông nhẹ, không lơ lửng. */
export const HAND_LOST_GRACE_MS = 300;
/** Xác nhận buông: tỉ lệ pinch > 0,45 giữ liên tục 100 ms mới buông (chống buông nhầm do nhiễu). */
export const HAND_RELEASE_CONFIRM_MS = 100;
/** 12/12/2026 (user 05:13: buông tay rồi vật vẫn lơ lửng): buông BẮT BUỘC
 *  khi tay mở rõ — tỉ lệ pinch > 0,35 (đã ra khỏi chụm cầm 0,30, giữa vùng
 *  chết hysteresis 0,30–0,45) giữ ~200 ms thì buông bất kể ngưỡng 0,45.
 *  Tay thật mở từ từ thường dừng ratio 0,35–0,45 (ngón cái–trỏ chưa tách
 *  hết) hoặc nhiễu landmark nhảy qua/dưới 0,45 làm xác nhận 100 ms liên
 *  tục bị reset mãi → máy ý định kẹt 'dragging', vật treo theo tay. Bộ đếm
 *  chịu nhiễu: khung ratio tụt về 0,30–0,35 không reset, chỉ chụm lại
 *  thật (≤ 0,30) quá HAND_FORCE_RELEASE_RESET_MS mới hủy. */
export const HAND_FORCE_RELEASE_RATIO = 0.32;
export const HAND_FORCE_RELEASE_MS = 150;
/** 12/12/2026 (user 05:23: vẫn chưa rớt ngay vị trí buông): buông theo
 *  POSE mở — đang cầm mà pose là bàn tay mở/xòe ngón giữ ~100 ms thì
 *  buông ngay, không phụ thuộc ratio chụm (tay xòe hướng camera ratio
 *  cái–trỏ vẫn có thể < 0,30 nên mọi ngưỡng ratio đều hụt). */
export const HAND_OPEN_POSE_RELEASE_MS = 100;
/** Chốt cuối ở panel: đang cầm mà tay dẫn hết pose cầm (không chụm,
 *  không nắm, kể cả mất tay) tích lũy ròng ≥ 300 ms → tự rơi tại vị
 *  trí buông, bất kể máy ý định/tracker 2 tay/anchor-hold đang giữ. */
export const HAND_NO_GRAB_POSE_DROP_MS = 300;
export const HAND_FORCE_RELEASE_RESET_MS = 80;
/** Nắm tay (G4) giữ liên tục 100 ms trong lúc đang cầm mới tính là đặt xuống nhẹ. */
export const HAND_FIST_CONFIRM_MS = 100;
/** Cầm lại vật vừa buông: chụm lại < 300 ms sau buông → ưu tiên vật đó. */
export const HAND_REGRAB_WINDOW_MS = 300;
/** Sàn tap (Vòng 47, G9; nới 21/12 theo đo người dùng ảo): chụm < 80 ms
 *  thì không phát gì — chống flicker 1 khung bị phát thành 'tap'
 *  (chụm 50 ms không phát gì). */
export const HAND_TAP_MIN_MS = 80;
/** Giữ chụm (Vòng 47; chỉnh 21/12 theo đo người dùng ảo): chụm liên tục
 *  đủ 220 ms mới tính là cầm (grab); chụm 80–220 ms rồi buông thì tính
 *  là tap (chọn, không cầm). Đo ảo 800 lượt 21/12: cửa sổ 220 ms cho
 *  tap đúng ý 85,4% so với 83,0% ở 210 ms, oan gần như không đổi, cầm
 *  96,3% so với 96,4%, chậm thêm ~12 ms — áp mặc định 220 theo chốt
 *  tự cải tiến của user. Rollback: hiệu chuẩn cá nhân vẫn đặt được
 *  holdMs=210 (kẹp [100;250]) hoặc đổi hằng này về 210. */
export const HAND_PINCH_HOLD_MS = 220;
/** Nhịp commit vị trí/góc vật đang cầm (Vòng 48, từ 100 ms): 'move' và
 *  'rotate' commit thưa theo nhịp này — vị trí logic đuổi kịp vị trí trực
 *  quan nhanh hơn lúc buông (lệch đáp giảm một nửa); chi phí gấp đôi số
 *  commit — chỉ đo được tác động FPS trên máy thật ở nghiệm thu M6. */
export const HAND_COMMIT_INTERVAL_MS = 50;
/** Quán tính buông: ngang kẹp ±0,5 m/s + tắt dần τ = 0,15 s; dọc kẹp ±1,0 m/s. */
export const HAND_RELEASE_VX_MAX = 0.5;
export const HAND_RELEASE_VY_MAX = 1.0;
export const HAND_RELEASE_DECAY_TAU_S = 0.15;
/** Vòng 52: bước tích phân rơi tối đa mỗi substep (s) — dt thật được chia
 *  thành các substep ≤ 0,05 s nên thời gian mô phỏng = dt thật (không rơi
 *  chậm ~2× ở 10 fps như kẹp cũ) mà mỗi bước vẫn ≤ 0,05 s (không xuyên bàn). */
export const HAND_DROP_MAX_SUBSTEP_S = 0.05;
/** 12/12/2026 (user báo lỗi nặng buông vật lơ lửng): sàn trọng lực cho
 *  vòng rơi buông tay — môi trường g rất thấp/0 vẫn phải rơi nhẹ xuống
 *  mặt đỡ/khớp bên dưới, không lơ lửng vĩnh viễn. g thật cao hơn sàn
 *  (Trái Đất 9,80665) giữ nguyên; sàn chỉ chặn trường hợp g→0. */
export const HAND_DROP_MIN_GRAVITY_MPS2 = 2.0;
/** Trần thời gian một vòng rơi buông tay (ms) — quá trần thì đáp ngay
 *  tại mặt đỡ/khớp đã chốt (lưới an toàn chống lơ lửng mọi nguyên nhân). */
export const HAND_DROP_MAX_MS = 3000;
/** Trọng lực hiệu dụng cho rơi buông tay: g môi trường, sàn rơi nhẹ. */
export function handDropGravityMps2(gravityMps2: number): number {
  return Number.isFinite(gravityMps2)
    ? Math.max(gravityMps2, HAND_DROP_MIN_GRAVITY_MPS2)
    : HAND_DROP_MIN_GRAVITY_MPS2;
}
/** Vòng 52: đĩa ma hiện ở điểm đáp dự đoán sau khi buông (ms) — học sinh
 *  thấy vật sẽ rơi xuống đâu; tự ẩn khi hết hạn hoặc khi cầm vật mới. */
export const HAND_DROP_GHOST_MS = 1500;

/**
 * Cỡ bàn tay tính bằng pixel (GĐ1 — bỏ hypot chuẩn hoá cũ bị méo tỉ lệ khung
 * hình vì x chia theo chiều rộng ảnh còn y chia theo chiều cao ảnh).
 * Lấy max của 3 đoạn lòng bàn tay |0−9|, |0−5|, |0−17| để bớt nhạy với độ
 * xoè ngón (Vòng 26 §2.2).
 */
export function handSizePx(
  landmarks: Landmark[] | null | undefined,
  videoWidth: number,
  videoHeight: number,
): number {
  if (!landmarks || landmarks.length < 18 || !(videoWidth > 0) || !(videoHeight > 0)) return NaN;
  const px = (a: Landmark, b: Landmark) =>
    Math.hypot((a.x - b.x) * videoWidth, (a.y - b.y) * videoHeight);
  return Math.max(
    px(landmarks[0], landmarks[9]),
    px(landmarks[0], landmarks[5]),
    px(landmarks[0], landmarks[17]),
  );
}

/**
 * Chiều sâu từ cỡ tay (proxy log, đúng vật lý phối cảnh s ∝ 1/d — Vòng 26 §2.2).
 * Vòng 49 LẬT DẤU theo D0(b) (user test tay thật 2026-11-28, quyết Phiên 15):
 * s > s_ref (tay gần hơn lúc hiệu chuẩn) → Z− (đi SÂU vào mô phỏng);
 * s < s_ref (tay xa hơn) → Z+ (đi ra phía người xem). Trước V49 dấu ngược
 * (gần → Z+, ra → Z−) — user xác nhận là sai trực giác.
 * Vùng chết |ln(s/s_ref)| < 0,05 → giữ Z hiện tại (chống nhiễu đứng yên).
 * Luật đóng băng Z khi xoay cạnh/nhảy cỡ là GĐ2 (shouldTrustDepth) — GĐ1
 * chưa có, ghi rõ ranh giới.
 */
export function depthFromHandSize(s: number, sRef: number, currentZ: number): number {
  if (!(s > 0) || !(sRef > 0)) return currentZ;
  const r = Math.log(s / sRef);
  if (!handAgilityEnabled()) {
    // Luật cũ trước 24/12/2026 (rollback): vùng chết cứng giữ Z cũ.
    if (Math.abs(r) < HAND_DEPTH_DEADZONE_LEGACY) return currentZ;
    return clamp(-r * HAND_DEPTH_LOG_K_LEGACY, -HAND_LIMIT_Z_M, HAND_LIMIT_Z_M);
  }
  // 24/12/2026: vùng chết MỀM — trừ hằng số khỏi |r| nên Z liên tục
  // qua ngưỡng (không bậc 31,5 mm, không kẹt bậc khi tay yên nhiễu),
  // đẩy/kéo nhỏ vẫn nhúc nhích ngay. Dấu V49 giữ nguyên: gần → Z−.
  const eff = Math.sign(r) * Math.max(0, Math.abs(r) - HAND_DEPTH_DEADZONE);
  return clamp(-eff * HAND_DEPTH_LOG_K, -HAND_LIMIT_Z_M, HAND_LIMIT_Z_M);
}

/** Hiệu chuẩn 2 điểm (Vòng 49, NCKH #3 §5.2): mốc gần + mốc xa theo từng người. */
export interface DepthCalibrationTwoPoint {
  /** Cỡ tay (px) ở mốc gần — tay duỗi về phía laptop (~35–40 cm). */
  sNear: number;
  /** Cỡ tay (px) ở mốc xa — tay co về ngực (~65–75 cm). */
  sFar: number;
}
/** 2 mốc quá gần nhau thì từ chối: ln(sNear/sFar) < 0,30 → gain hiệu dụng > 3,25, nhiễu không chấp nhận được (NCKH #3 §5.2). */
export const HAND_DEPTH_TWO_POINT_MIN_LN_RATIO = 0.3;
/** Sàn |n_z| cho cảnh báo (b) lúc lên kệ (Vòng 49, NCKH #3 §3.3.3): |n_z| < 0,3 thì cỡ tay hoàn toàn vô nghĩa → đóng băng cứng dù đang lên kệ. */
export const HAND_PALM_NORMAL_FLOOR = 0.3;

/**
 * Map chiều sâu 2 điểm (Vòng 49, NCKH #3 §5.2 — dấu đã lật theo D0(b)):
 * tuyến tính theo ln(s) giữa 2 mốc neo: s = sNear (tay gần nhất) → Z = −0,4875 m
 * (mép sau/kệ); s = sFar (tay xa nhất) → Z = +0,4875 m (mép trước). Ngoài đoạn
 * [sFar, sNear] thì kẹp ±0,4875 như luật 1 điểm.
 * KHÔNG có vùng chết (quyết định sau khi đo ở script V49 §1d): vùng chết
 * tương đối theo currentZ biến chuyển động chậm thành cầu thang (mỗi bậc ≈
 * 0,05 × 1,41 ≈ 0,07 m), còn vùng chết quanh điểm giữa thì dịch chuyển tới
 * 0,14 m khi tay đi xuyên qua — nhiễu jitter do lọc OneEuro Z 0,5 Hz gánh.
 * ĐO THẬT (harness §1d, 5 seed): 2 điểm giữa đoạn jitter 5% → σ Z đã lọc
 * 10–14 mm (VƯỢT M6-a 10 mm), jitter 10% → 24–30 mm; ở mốc gần chỉ ~1 mm.
 * Giới hạn ghi trong doc V49 §1 + checklist thương mại; biện pháp khắc phục
 * (làm mượt Z mạnh hơn chỉ ở chế độ 2 điểm / hướng dẫn mốc xa hơn để K_eff
 * ≤ ~1,5) để vòng sau — V49 không đổi tune lọc V48.
 * `currentZ` chỉ còn là fallback khi s/sNear/sFar không hợp lệ.
 */
export function depthFromHandSizeTwoPoint(
  s: number,
  sNear: number,
  sFar: number,
  currentZ: number,
): number {
  if (!(s > 0) || !(sNear > 0) || !(sFar > 0) || !(sNear > sFar)) return currentZ;
  const lnNear = Math.log(sNear);
  const lnFar = Math.log(sFar);
  const t = (Math.log(s) - lnNear) / (lnFar - lnNear);
  return -HAND_LIMIT_Z_M + 2 * HAND_LIMIT_Z_M * clamp(t, 0, 1);
}

/** Độ cao từ vị trí dọc trên ảnh (Vòng 26 §2.4): tay ở y = 0,70 → vật ở bàn (0 m); y = 0,30 → vật ở 0,35 m.
 * 24/12/2026 (linh hoạt): đoạn dùng được thu hẹp y 0,68→0 m, 0,32→0,35 m
 * (tâm y=0,50 giữ nguyên 0,175 m) — chạm bàn/nâng hết cỡ không phải đưa
 * tay sát mép trên/dưới khung; ngoài đoạn vẫn kẹp cứng như cũ. */
export function heightFromImageY(y: number): number {
  if (!handAgilityEnabled()) return clamp((0.7 - y) * 0.875, 0, HAND_MAX_HEIGHT_M);
  return clamp((0.68 - y) * (HAND_MAX_HEIGHT_M / 0.36), 0, HAND_MAX_HEIGHT_M);
}

/**
 * X bàn từ x ảnh của landmark 9 (24/12/2026, linh hoạt): remap vùng
 * dùng được thay gain tuyến tính toàn cục. u = (0,5 − lm.x)·2 ∈ [−1,1];
 * luật mới x = 1,20·clamp(1,04u + 0,5u³) — tâm khung gain chỉ +4%
 * (giữ độ chính xác đặt vật giữa bàn), càng ra biên gain càng mở:
 * lm.x=0,15 tới x=1,08 m (cũ 0,84), lm.x=0,10 chạm mép 1,20 (cũ 0,96;
 * muốn 1,15 theo luật cũ phải lm.x≈0,02 — gần như ra khỏi khung, đồng
 * thời đóng băng chiều sâu vì landmark lòng bàn tay ngoài lề 5%).
 * Một nguồn duy nhất cho benchPointFromHand + isShelfApproach để cột
 * kệ không lệch khỏi điểm tay. Cờ agility tắt → tuyến tính cũ.
 */
export function handBenchXFromImageX(imageX: number): number {
  const u = (0.5 - imageX) * 2;
  if (!handAgilityEnabled()) {
    return clamp(u * HAND_LIMIT_X_M, -HAND_LIMIT_X_M, HAND_LIMIT_X_M);
  }
  return clamp((1.04 * u + 0.5 * u * u * u) * HAND_LIMIT_X_M, -HAND_LIMIT_X_M, HAND_LIMIT_X_M);
}

/**
 * Vòng 46 (vùng kệ + mép khung + màu tay):
 * - Vùng kệ: tay đã xa tới mặt phẳng kệ (Z ≤ −0,44) và cao trong dải kệ
 *   [0,05, 0,25] m (quanh mặt kệ 0,138 m) thì Z dính vào mặt phẳng kệ
 *   (SHELF_Z_M = −0,450 m) — xem isShelfZone.
 * - Mép khung: isHandNearFrameEdge (landmark 9 trong 10% mép ảnh).
 * - Màu tay ảo: handAvatarColorHex — cam khi chụm HOẶC cầm; chụm-trượt
 *   (chưa chạm vật) = cam nhạt, đã cầm được = cam đặc.
 * Vòng 47 (dính kệ X+cao, NCKH #3 §4.3): dải cao nới thành [0,03, 0,32] m,
 * vùng kệ thêm biên X |x| ≤ 0,69 m; dính kệ theo đúng cột X + cao + tín
 * hiệu yếu zDepth ≤ −0,15 (xem isShelfSnapPoint) thay cho chỉ Z sâu.
 */
export const SHELF_SNAP_Z_M = -0.44;
export const SHELF_ZONE_Z_M = -0.4;
export const SHELF_ZONE_HEIGHT_MIN_M = 0.03;
export const SHELF_ZONE_HEIGHT_MAX_M = 0.32;
/** Biên X vùng kệ (Vòng 47): kệ nằm trong |x| ≤ 0,69 m. */
export const SHELF_ZONE_X_MAX_M = 0.69;
/** Ngưỡng yếu cho dính kệ X+cao (Vòng 47, NCKH #3 §4.3): zDepth ≤ −0,10 m
 *  (tức s/sRef ≥ 1,172 — tay ở ≤ ~51 cm khi hiệu chuẩn ở 60 cm; dấu Z đã
 *  lật theo D0(b) nên kệ tới bằng tay đưa SÁT laptop) là tín hiệu yếu đủ
 *  để dính kệ khi đã đúng cột X + cao trong dải; không cần đợi Z sâu tới
 *  −0,44 m. 11/12/2026 (làn 4): −0,15 → −0,10 theo đòn V58 gốc §2.1 —
 *  harness đo: chưa snap thì vật kệ bị loại hẳn khỏi findNearestHandTarget
 *  (isShelfZone z ≤ −0,40), nên ngưỡng vào là cửa cứng nhất của khâu cầm
 *  vật kệ; user tay thật báo lấy vật kệ rất khó. Cột X + dải cao + luật
 *  hơn-hẳn 0,05 m giữ nguyên để chống dính/cầm nhầm vật bàn. */
export const SHELF_SNAP_WEAK_Z_M = -0.1;
/** Trần cao vào dính kệ (11/12/2026, làn 4): 0,36 m thay cho trần vùng kệ
 *  0,32 m ở RIÊNG cửa snap/approach — mặt kệ tầng 2 đã ở 0,277 m nên trần
 *  0,32 chỉ chừa 43 mm trên mặt tầng 2, tay nhắm tâm vật tầng 2 (cao
 *  > 0,32) không bao giờ snap được (harness đo). isShelfZone (đáp rơi)
 *  giữ trần 0,32 — không đụng logic drop của làn 1; cửa cầm trong
 *  findNearestHandTarget nới tương ứng tới 0,36. Bằng trần thoát
 *  SHELF_SNAP_EXIT_HEIGHT_MAX_M nên không thêm hysteresis mới. */
export const SHELF_SNAP_HEIGHT_MAX_M = 0.36;
/** Bán kính cầm vật bàn (m) — giữ nguyên 0,20. */
export const HAND_GRAB_RADIUS_M = 0.2;
/** Bán kính cầm tối thiểu cộng thêm cho vật kệ (r_min, thiết kế V58 phụ
 *  lục bán kính cầm vật nhỏ §2: khởi điểm 26 mm, tiền lệ cầu trúng nút
 *  PSU V61). 11/12/2026 (làn 4): áp dụng phương án dự phòng phẳng §2.1
 *  (findNearestHandTarget không có nguồn r_i theo từng vật) — nhánh kệ
 *  dùng 0,20 + 0,026 = 0,226 m, nhánh bàn giữ 0,20 m. */
export const HAND_SHELF_GRAB_R_MIN_M = 0.026;
export const HAND_SHELF_GRAB_RADIUS_M = HAND_GRAB_RADIUS_M + HAND_SHELF_GRAB_R_MIN_M;
/** Dung sai cột kệ (Vòng 47): |x − x_vật_kệ| ≤ 0,20 m thì coi như đúng cột. */
export const SHELF_COLUMN_TOL_M = 0.2;
/** Hysteresis thoát kệ (Vòng 47): xa cột > 0,30 m thì thoát. */
export const SHELF_SNAP_EXIT_COLUMN_TOL_M = 0.3;
/** Hysteresis thoát kệ (Vòng 47): zDepth > −0,05 m (Vòng 49: tay đã lui XA — dưới dấu mới, về gần = Z sâu hơn nên thoát kệ là khi tay lui xa) thì thoát. */
export const SHELF_SNAP_EXIT_Z_M = -0.05;
/** Hysteresis thoát kệ (Vòng 47): cao ngoài [0,01, 0,36] m thì thoát. */
export const SHELF_SNAP_EXIT_HEIGHT_MIN_M = 0.01;
export const SHELF_SNAP_EXIT_HEIGHT_MAX_M = 0.36;
/** Tay có đang ở vùng kệ không (đủ gần mặt phẳng kệ + cao trong dải kệ + trong biên X). */
export function isShelfZone(point: BenchPoint): boolean {
  return (
    Math.abs(point.x) <= SHELF_ZONE_X_MAX_M &&
    point.z <= SHELF_ZONE_Z_M &&
    point.heightM >= SHELF_ZONE_HEIGHT_MIN_M &&
    point.heightM <= SHELF_ZONE_HEIGHT_MAX_M
  );
}

/**
 * Tay có đang ở cột kệ nào không (Vòng 47, NCKH #3 §4.3): đúng cột X +
 * cao trong dải + tín hiệu yếu zDepth ≤ −0,15 (AND — KHÔNG dùng nhánh OR
 * với lm9.y: OR cho tay ở mép trước cao ≥ 0,05 m dính nhầm). `point.z`
 * không dùng ở đây (chỉ đo X + cao); Z ra từ zDepth.
 */
export function isShelfSnapPoint(
  point: BenchPoint,
  zDepth: number,
  shelfXs: readonly number[],
): boolean {
  if (shelfXs.length === 0) return false;
  const nearColumn = shelfXs.some((sx) => Math.abs(point.x - sx) <= SHELF_COLUMN_TOL_M);
  return (
    nearColumn &&
    zDepth <= SHELF_SNAP_WEAK_Z_M &&
    point.heightM >= SHELF_ZONE_HEIGHT_MIN_M &&
    point.heightM <= SHELF_SNAP_HEIGHT_MAX_M
  );
}

/**
 * Đã dính kệ thì giữ dính (hysteresis, Vòng 47): chỉ thoát khi cao ngoài
 * [0,01, 0,36] m, hoặc xa cột > 0,30 m, hoặc zDepth > −0,05 m.
 */
export function isStillShelfSnapped(
  point: BenchPoint,
  zDepth: number,
  shelfXs: readonly number[],
): boolean {
  if (shelfXs.length === 0) return false;
  const nearColumn = shelfXs.some(
    (sx) => Math.abs(point.x - sx) <= SHELF_SNAP_EXIT_COLUMN_TOL_M,
  );
  return (
    nearColumn &&
    zDepth <= SHELF_SNAP_EXIT_Z_M &&
    point.heightM >= SHELF_SNAP_EXIT_HEIGHT_MIN_M &&
    point.heightM <= SHELF_SNAP_EXIT_HEIGHT_MAX_M
  );
}

/** Biên cảnh báo mép khung (tỉ lệ ảnh): landmark 9 trong 10% mép ảnh. */
export const HAND_FRAME_EDGE_MARGIN = 0.1;
/** Tay có đang gần mép khung camera không (dấu cảnh báo sớm, Vòng 46). */
export function isHandNearFrameEdge(lm9: Landmark | null | undefined): boolean {
  if (!lm9) return false;
  return (
    lm9.x < HAND_FRAME_EDGE_MARGIN ||
    lm9.x > 1 - HAND_FRAME_EDGE_MARGIN ||
    lm9.y < HAND_FRAME_EDGE_MARGIN ||
    lm9.y > 1 - HAND_FRAME_EDGE_MARGIN
  );
}

/**
 * Màu tay ảo — 11/12/2026 (làn 4, yêu cầu user): khớp tròn xanh da trời
 * giữ nguyên; các lóng/đốt ngón tím kết hợp nâu tím; vòng quanh khớp giữ
 * vai trò báo trạng thái của Vòng 46 (cam khi chụm HOẶC cầm — chụm-trượt
 * = cam nhạt 0xfcd34d, đã cầm được vật = cam đặc 0xf59e0b; chưa chụm/cầm
 * = xanh da trời). handAvatarColorHex nay là màu VÒNG trạng thái.
 */
export const HAND_JOINT_COLOR_HEX = 0x38bdf8;
export const HAND_SEGMENT_PURPLE_HEX = 0xa855f7;
export const HAND_SEGMENT_BROWN_PURPLE_HEX = 0x8d5a6b;
export function handAvatarColorHex(grabbing: boolean, pinching: boolean): number {
  if (grabbing) return 0xf59e0b;
  if (pinching) return 0xfcd34d;
  return HAND_JOINT_COLOR_HEX;
}
/**
 * Màu khớp tròn — bổ sung 11/12/2026 (lệnh user 22:49): tay bắt dính
 * thiết bị (đang cầm nắm vật) thì khớp xanh chuyển VÀNG rõ; buông ra về
 * xanh da trời. Chụm chưa cầm được vật giữ xanh (chỉ vàng khi đã cầm).
 */
export const HAND_JOINT_HOLDING_COLOR_HEX = 0xfacc15;
export function handJointColorHex(grabbing: boolean): number {
  return grabbing ? HAND_JOINT_HOLDING_COLOR_HEX : HAND_JOINT_COLOR_HEX;
}
/**
 * Màu một đoạn nối (lóng/đốt) theo chỉ số trong HAND_LANDMARK_CONNECTIONS:
 * đoạn lòng bàn tay (nối cổ tay / nối ngang các MCP) = nâu tím; đoạn ngón
 * luân phiên tím → nâu tím → tím theo đốt để đọc rõ từng đốt. Chỉ số
 * ngoài danh sách → tím (fallback, không throw).
 */
export function handAvatarSegmentColorHex(connectionIndex: number): number {
  const conn = HAND_LANDMARK_CONNECTIONS[connectionIndex];
  if (!conn) return HAND_SEGMENT_PURPLE_HEX;
  const [a, b] = conn;
  const isPalm = a === 0 || b - a === 4;
  if (isPalm) return HAND_SEGMENT_BROWN_PURPLE_HEX;
  return b % 2 === 0 ? HAND_SEGMENT_PURPLE_HEX : HAND_SEGMENT_BROWN_PURPLE_HEX;
}

/**
 * Tay có đang "lên kệ" không (Vòng 49, NCKH #3 §3.3.3): đúng cột X của một
 * vật kệ + cao trong dải kệ — dùng để hạ đóng băng (b) thành cảnh báo
 * trong lúc tay đang với tới kệ (Z vẫn cập nhật, chỉ cảnh báo lý do).
 * Không dùng zDepth ở đây (chính zDepth đang bị nghi ngờ khi (b) kích).
 */
export function isShelfApproach(lm9: Landmark, shelfXs: readonly number[]): boolean {
  if (shelfXs.length === 0) return false;
  const x = handBenchXFromImageX(lm9.x);
  const heightM = heightFromImageY(lm9.y);
  return (
    shelfXs.some((sx) => Math.abs(x - sx) <= SHELF_COLUMN_TOL_M) &&
    heightM >= SHELF_ZONE_HEIGHT_MIN_M &&
    heightM <= SHELF_SNAP_HEIGHT_MAX_M
  );
}

/**
 * Có đóng băng Z không (Vòng 49, NCKH #3 §3.3.3): mặc định đóng băng khi
 * tracker không tin; NGOẠI LỆ — lý do (b) (lòng bàn tay xoay cạnh) trong
 * lúc tay đang lên kệ và |n_z| ≥ 0,3 thì chỉ là CẢNH BÁO: Z vẫn cập nhật
 * (lọc nặng OneEuro Z 0,5 Hz giữ nguyên) để user lái được tới kệ; |n_z| <
 * 0,3 thì cỡ tay hoàn toàn vô nghĩa → đóng băng cứng. Lý do vẫn ghi HUD
 * (trường depthFreezeReason) dù là cảnh báo — xem doc V49 §1.
 */
export function shouldFreezeDepth(
  trust: { trusted: boolean; reason: DepthTrustReason },
  palmNormalAbsZ: number,
  lm9: Landmark,
  shelfXs: readonly number[],
): boolean {
  if (trust.trusted) return false;
  if (
    trust.reason === 'palm-normal' &&
    Number.isFinite(palmNormalAbsZ) &&
    palmNormalAbsZ >= HAND_PALM_NORMAL_FLOOR &&
    isShelfApproach(lm9, shelfXs)
  ) {
    return false;
  }
  return true;
}

/**
 * Mapper mới GĐ1 (đổi mapping Q1 đã chốt — Vòng 26 §2.1): ảnh y → độ cao
 * (tay lên = vật lên), cỡ tay → bench Z (tay lại gần = vật lại gần), ảnh x
 * → bench X (giữ đảo dấu selfie = kiểu soi gương đã chốt).
 * `landmarkToBench` cũ giữ lại phía dưới để tương thích (deprecated) — GĐ1
 * không dùng nữa.
 * GĐ2: `freezeZ` (luật đóng băng Z, Vòng 26 §2.3) — true thì Z giữ nguyên
 * `currentZ` (không tin chiều sâu), X và cao vẫn tính bình thường.
 * Vòng 46: ngoại lệ vùng kệ — Z ước lượng từ cỡ tay đã tới mặt phẳng kệ
 * thì dính Z vào kệ BẤT KỂ freezeZ (mặt phẳng kệ đã biết, không cần ước
 * lượng từ cỡ tay nữa); ngoài vùng kệ, freezeZ giữ Z cũ như GĐ2.
 * Vòng 47 (NCKH #3 §4.3): `opts.shelfXs` — có danh sách cột kệ thì dùng
 * luật mới X+cao (isShelfSnapPoint / isStillShelfSnapped); không có thì
 * luật cũ V46 (Z sâu) để tương thích ngược. Dính kệ chỉ vượt đóng băng
 * MỀM (b)/(c): `opts.freezeOverridable === false` (đóng băng cứng (a)/(d)/
 * (e)) thì giữ currentZ — panel tính từ lý do đóng băng (xem
 * isDepthFreezeOverridable); caller cũ không truyền thì mặc định true
 * (hành vi V46).
 * Vòng 49 (D0(b), NCKH #3 §5.2 + §3.3.3): dấu Z ĐÃ LẬT — tay lại gần
 * camera → zDepth ÂM (đi sâu); kệ (Z = −0,45) nay tới bằng tay đưa sát
 * laptop. Mọi luật dùng zDepth (dính kệ, hysteresis) giữ nguyên theo miền
 * zDepth; chỉ ánh xạ s → zDepth đổi dấu + thêm chế độ 2 điểm
 * (`opts.depthCal`: map log-tuyến tính giữa 2 mốc neo). Đóng băng (b) lúc
 * lên kệ + |n_z| ≥ 0,3 → chỉ cảnh báo (shouldFreezeDepth): `freezeZ` vào
 * đây vẫn là `!trust.trusted` như cũ, hàm tự hạ thành cảnh báo khi
 * `opts.trustReason`/`opts.palmNormalAbsZ` cho phép.
 */
export function benchPointFromHand(
  landmark9: Landmark,
  handSizePxValue: number,
  handSizeRefPx: number,
  currentZ: number,
  freezeZ = false,
  opts: {
    shelfXs?: readonly number[];
    wasSnapped?: boolean;
    freezeOverridable?: boolean;
    depthCal?: DepthCalibrationTwoPoint;
    trustReason?: DepthTrustReason;
    palmNormalAbsZ?: number;
  } = {},
): BenchPoint {
  const x = handBenchXFromImageX(landmark9.x);
  const heightM = heightFromImageY(landmark9.y);
  // Vòng 49: Z ước lượng từ cỡ tay (chưa qua đóng băng) — chế độ 2 điểm
  // (depthCal) thì map log-tuyến tính giữa 2 mốc neo, không thì luật 1 điểm
  // (dấu đã lật theo D0(b)).
  const zDepth = opts.depthCal
    ? depthFromHandSizeTwoPoint(
        handSizePxValue,
        opts.depthCal.sNear,
        opts.depthCal.sFar,
        currentZ,
      )
    : depthFromHandSize(handSizePxValue, handSizeRefPx, currentZ);
  // Vòng 49 (NCKH #3 §3.3.3): (b) lúc lên kệ + |n_z| ≥ 0,3 → chỉ cảnh báo,
  // không đóng băng — quyết định tập trung ở shouldFreezeDepth.
  const frozen = shouldFreezeDepth(
    { trusted: !freezeZ, reason: opts.trustReason ?? 'ok' },
    opts.palmNormalAbsZ ?? NaN,
    landmark9,
    opts.shelfXs ?? [],
  );
  const onShelf =
    opts.shelfXs !== undefined
      ? opts.wasSnapped
        ? isStillShelfSnapped({ x, z: 0, heightM }, zDepth, opts.shelfXs)
        : isShelfSnapPoint({ x, z: 0, heightM }, zDepth, opts.shelfXs)
      : zDepth <= SHELF_SNAP_Z_M &&
        heightM >= SHELF_ZONE_HEIGHT_MIN_M &&
        heightM <= SHELF_ZONE_HEIGHT_MAX_M;
  const z = onShelf
    ? frozen && opts.freezeOverridable === false
      ? currentZ
      : SHELF_Z_M
    : frozen
      ? currentZ
      : zDepth;
  return { x, z, heightM };
}

/** Tư thế ngón (lộ trình §2.1): chụm cầm / nắm đấm / mở / khác. */
export type FingerPose = 'pinch' | 'fist' | 'open' | 'other';

/**
 * Phân loại tư thế ngón từ 21 landmark (thuần).
 * - Ngón duỗi: |đầu ngón − MCP| > 0,5 × cỡ tay (tay duỗi ~0,9×, tay cuộn ~0,25×).
 * - Chụm (G2): |4−8|/|0−9| < 0,30 VÀ giữa/áp út/út duỗi — bắt buộc kiểm
 *   3 ngón kia để phân biệt với nắm đấm (Vòng 2 chỉ đo |4−8| nên nắm đấm
 *   cũng trigger chụm — lỗi GĐ1 sửa).
 * - Nắm (G4): cả 4 ngón cuộn + ngón cái ép vào lòng bàn tay.
 * - Mở (G1): cả 5 ngón duỗi.
 */
export function classifyFingerPose(
  landmarks: Landmark[] | null | undefined,
  // GĐ1 14/12/2026 (mục 7): ngưỡng chụm cá nhân; mặc định 0,30 cũ.
  pinchOn: number = PINCH_ON_RATIO,
): FingerPose {
  if (!landmarks || landmarks.length < 21) return 'other';
  const handSize = dist(landmarks[0], landmarks[9]);
  if (!(handSize > 0)) return 'other';
  const extended = (tip: number, mcp: number) =>
    dist(landmarks[tip], landmarks[mcp]) > 0.5 * handSize;
  const indexExt = extended(8, 5);
  const middleExt = extended(12, 9);
  const ringExt = extended(16, 13);
  const pinkyExt = extended(20, 17);
  const thumbExt = dist(landmarks[4], landmarks[9]) > 0.6 * handSize;
  const pinchRatio = dist(landmarks[4], landmarks[8]) / handSize;
  if (pinchRatio < pinchOn && middleExt && ringExt && pinkyExt) return 'pinch';
  if (!indexExt && !middleExt && !ringExt && !pinkyExt && !thumbExt) return 'fist';
  if (indexExt && middleExt && ringExt && pinkyExt && thumbExt) return 'open';
  return 'other';
}

/**
 * Chụm cầm thật (Vòng 47, phương án P1 — NCKH #1 §2.3): tỉ lệ chụm < 0,30 +
 * ≥ 1 trong 3 ngón giữa/áp út/út XÒE + không phải nắm đấm. Tay thật khi
 * nhón thường chỉ duỗi nhẹ ngón giữa (các ngón còn lại cuộn) nên cửa pose
 * 'pinch' cũ (đòi cả 3 ngón duỗi) loại chụm thật — P1 nới đúng chỗ đó.
 * Dùng ở lối vào HandIntentMachine + panel dispatch `pinching` (đồng bộ
 * màu cam khi chụm). KHÔNG sửa classifyFingerPose dùng chung — cửa xoay
 * 2 tay giữ pose cũ (hạn chế đã biết, ghi trong doc V47).
 * Cố tình LOẠI hình "3 ngón cuộn, 0 ngón xòe" (không phân biệt được với
 * nắm lỏng — khóa ở T-2 dạng không-grab, không phải T-1).
 */
export function isGrabPinch(
  landmarks: Landmark[] | null | undefined,
  // GĐ1 14/12/2026 (mục 7): ngưỡng chụm cá nhân đã kẹp [0,22; 0,38];
  // caller không truyền giữ đúng 0,30 cũ (handButtons/handSession làn
  // khác — điểm nối: truyền pinchOn của panel khi nối dwell nút).
  pinchOn: number = PINCH_ON_RATIO,
): boolean {
  if (!landmarks || landmarks.length < 21) return false;
  if (classifyFingerPose(landmarks, pinchOn) === 'fist') return false;
  const handSize = dist(landmarks[0], landmarks[9]);
  if (!(handSize > 0)) return false;
  const pinchRatio = dist(landmarks[4], landmarks[8]) / handSize;
  if (!(pinchRatio < pinchOn)) return false;
  const extended = (tip: number, mcp: number) =>
    dist(landmarks[tip], landmarks[mcp]) > 0.5 * handSize;
  return extended(12, 9) || extended(16, 13) || extended(20, 17);
}

/**
 * Tư thế "xòe để zoom" (Vòng 50, cửa 2 — NCKH #4 §3.2): ≥ 4/5 ngón duỗi
 * (nới từ 'open' = cả 5 ngón duỗi của classifyFingerPose — tay thật xòe
 * thường cuộn nhẹ 1 ngón) + KHÔNG phải chụm cầm (loại cả trường hợp
 * classifyFingerPose === 'pinch' lẫn tỉ lệ chụm < 0,30 — tay đang cầm vật
 * không bao giờ tính là đang xòe để zoom). classifyFingerPose dùng chung
 * KHÔNG đổi — chỉ cửa zoom dùng hàm riêng này (mẫu V47 isGrabPinch).
 */
export function isZoomOpenPose(
  landmarks: Landmark[] | null | undefined,
  pinchOn: number = PINCH_ON_RATIO,
): boolean {
  if (!landmarks || landmarks.length < 21) return false;
  const handSize = dist(landmarks[0], landmarks[9]);
  if (!(handSize > 0)) return false;
  const extended = (tip: number, mcp: number) =>
    dist(landmarks[tip], landmarks[mcp]) > 0.5 * handSize;
  const thumbExt = dist(landmarks[4], landmarks[9]) > 0.6 * handSize;
  const count =
    (extended(8, 5) ? 1 : 0) +
    (extended(12, 9) ? 1 : 0) +
    (extended(16, 13) ? 1 : 0) +
    (extended(20, 17) ? 1 : 0) +
    (thumbExt ? 1 : 0);
  if (count < 4) return false;
  const pinchRatio = dist(landmarks[4], landmarks[8]) / handSize;
  if (pinchRatio < pinchOn) return false;
  return classifyFingerPose(landmarks, pinchOn) !== 'pinch';
}

/**
 * Vòng 67 §2.4: độ xòe tay 0..1 cho cử chỉ exploded view. Cùng tỉ lệ duỗi
 * ngón chuẩn hóa theo handSize của isZoomOpenPose (tay nhỏ ×0,8 vẫn đạt 1,0
 * vì tỉ lệ không phụ thuộc kích thước tuyệt đối): trung bình 4 ngón
 * dist(tip,mcp)/(0,5·handSize) kẹp 0..1 + ngón cái dist(4,9)/(0,6·handSize).
 */
export function handOpenness01(landmarks: Landmark[] | null | undefined): number {
  if (!landmarks || landmarks.length < 21) return 0;
  const handSize = dist(landmarks[0], landmarks[9]);
  if (!(handSize > 0)) return 0;
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const finger = (tip: number, mcp: number) =>
    clamp01(dist(landmarks[tip], landmarks[mcp]) / (0.5 * handSize));
  const thumb = clamp01(dist(landmarks[4], landmarks[9]) / (0.6 * handSize));
  return (finger(8, 5) + finger(12, 9) + finger(16, 13) + finger(20, 17) + thumb) / 5;
}

/**
 * Mục tiêu di chuyển theo delta lúc chụm (Vòng 26 §2.5): vật bắt đầu từ chỗ
 * nó đang đứng, theo đúng delta tay — không nhảy tâm về tay lúc cầm.
 */
export function applyGrabDelta(
  anchorHand: BenchPoint,
  anchorObj: readonly [number, number, number],
  currentHand: BenchPoint,
): [number, number, number] {
  return [
    anchorObj[0] + (currentHand.x - anchorHand.x),
    anchorObj[1] + (currentHand.heightM - anchorHand.heightM),
    anchorObj[2] + (currentHand.z - anchorHand.z),
  ];
}

/**
 * Vòng 52: đích trực quan của vật đang cầm — vị trí logic của vật theo
 *  grabAnchor (applyGrabDelta: vật giữ nguyên độ lệch khỏi tay lúc cầm,
 *  không nhảy tâm lên tới 20 cm như damp về heldPoint thô) với cao độ
 *  kẹp [0, 0,35] m như logic (handSession.ts: clampedY). Trả về bộ ba
 *  [x, y, z] theo tọa độ logic (y = cao trên mặt bàn). X/Z KHÔNG kẹp
 *  theo bbox vật (giới hạn đã biết — logic commit kẹp mỗi 50 ms, lệch
 *  trực quan–logic bị chặn bởi một nhịp commit).
 */
export function heldVisualTarget(
  anchor: { handPoint: BenchPoint; objectPos: readonly [number, number, number] },
  currentHand: BenchPoint,
): [number, number, number] {
  const [x, y, z] = applyGrabDelta(anchor.handPoint, anchor.objectPos, currentHand);
  return [x, Math.min(0.35, Math.max(0, y)), z];
}

/**
 * Vòng 81 (11/12/2026): điểm TÂM VẬT đang cầm dưới dạng BenchPoint — một
 * nguồn sự thật cho mọi verdict/điểm đáp của tay. Chuột đánh giá dock tại
 * tâm vật (rawX = con trỏ + grabOffset trong LabViewport3D); tay trước đây
 * đánh giá tại điểm tay thô, mà tay cầm lệch tâm vật tới 20 cm (bán kính
 * cầm) nên vật đã nằm đúng đĩa cân/vòi nước mà verdict vẫn trượt và R10
 * đẩy vật ra ngoài (user báo tay thật 11/12). Mọi đường hỏi verdict
 * (App queryDropVerdicts/queryPullRedockIfNeeded), tạo drop
 * (handSession release) và vòng snap (viewport) phải dùng điểm này thay
 * điểm tay. Không có neo cầm → trả điểm tay (fallback cũ).
 */
export function heldObjectBenchPoint(
  anchor: { handPoint: BenchPoint; objectPos: readonly [number, number, number] } | null | undefined,
  currentHand: BenchPoint,
): BenchPoint {
  if (!anchor) return currentHand;
  const [x, y, z] = heldVisualTarget(anchor, currentHand);
  return { x, z, heightM: y };
}

/**
 * Kẹp delta tay từng khung theo tốc độ tối đa (X/Z 2,0 m/s, cao 1,0 m/s — 13/12/2026 làn 1).
 * GĐ3: `speedScale` (mặc định 1) — cầm 2 tay (G9) truyền 0,5 để di chuyển
 * chậm + ổn định hơn (tay dẫn vẫn đi đúng hướng, chỉ đi chậm lại một nửa).
 */
export function clampHandDelta(
  dx: number,
  dy: number,
  dz: number,
  dtMs: number,
  speedScale = 1,
): { dx: number; dy: number; dz: number } {
  const dt = Math.max(1, dtMs) / 1000;
  const xzCap = handAgilityEnabled() ? HAND_MAX_SPEED_XZ_AGILE_MPS : HAND_MAX_SPEED_XZ_MPS;
  const cx = xzCap * dt * speedScale;
  const cy =
    (handAgilityEnabled() ? HAND_MAX_SPEED_H_AGILE_MPS : HAND_MAX_SPEED_H_MPS) *
    dt *
    speedScale;
  const cz = xzCap * dt * speedScale;
  return {
    dx: clamp(dx, -cx, cx),
    dy: clamp(dy, -cy, cy),
    dz: clamp(dz, -cz, cz),
  };
}

/** Bộ lọc One Euro cho một điểm tay (X / Z / cao — panel giữ 1 bộ mỗi tay). */
export interface HandPointFilters {
  x: OneEuroFilter;
  z: OneEuroFilter;
  h: OneEuroFilter;
  /** Tiền lọc Z thô 24/12/2026 (median-3 + EMA thích ứng, xem
   * stepHandPoint) — trạng thái tùy chọn để caller cũ không vỡ. */
  zRawHist?: number[];
  zEma?: number | null;
  /** P1-2 vòng 2: bộ lọc này tạo theo cờ agility nào — stepHandPoint
   *  đối chiếu cờ hiện tại, lệch thì tạo lại lọc ngay trong phiên
   *  (tắt cờ + mở lại camera, thậm chí không mở lại, về đúng hành vi
   *  cũ, không cần tải lại trang). Caller tự dựng filters không đặt
   *  trường này thì giữ nguyên như cũ. */
  agility?: boolean;
}

/**
 * 13/12/2026 (làn 1 zoom/quay/tốc độ tay): bộ lọc điểm tay dùng chung một
 * nguồn — panel tạo qua factory này thay vì tự ghi tham số, để harness
 * verify-tay-zoom-quay-tocdo-20261213 đo đúng đường code thật (trước đây
 * tham số nằm trong HandCameraPanel, script phải chép lại).
 * Tham số 13/12/2026 (đo trước: bước X 0,15 m đạt 90% sau 233 ms, bước
 * nhỏ 0,05 m đuôi lê 267 ms, Z 0,20 m 333 ms — lọc mở quá chậm khi tay
 * đi nhanh vì β thấp + dCutoff 1 Hz làm dxHat dâng chậm): X/H minCutoff
 * 1,0 Hz β 2,5 dCutoff 2,0 trần 6 Hz; Z minCutoff 0,8 Hz β 1,5 dCutoff
 * 2,0 trần 5 Hz. minCutoff giữ thấp nên tay yên jitter vẫn σ ~2–3 mm;
 * β/dCutoff cao mở lọc theo tốc độ tay thật (lọc thích ứng).
 */
export function makeHandPointFilters(): HandPointFilters {
  // 24/12/2026 (linh hoạt, đo ẢO người dùng ảo + kiểm định D): chồng
  // trễ bước nhỏ là gốc ì — X/cao minCutoff 1,0→1,5 Hz (trần biên D
  // 1,2–1,5; vòng 1 là 1,3), β 2,5→4,5 (vòng 1 là 3,5; vòng 2 tăng
  // để đảo chiều bền seed, tay yên cổng mềm dự đoán bù), trần 6→8 Hz
  // (lệch biên D giữ 6, đã ghi nợ từ vòng 1, không nâng thêm);
  // Z minCutoff 0,8→0,9 Hz, β 1,5→1,8, trần 5→6 Hz
  // (comment vòng 1 ghi 1,1/2,2 lệch code — D P2, đã sửa khớp code).
  // Bước 10 mm t90 300→233 ms, bước 50 mm 167→133 ms @30 fps; đảo
  // chiều tam giác ±0,25 m/2 s RMS lỗi (kèm damp tay ảo λ32)
  // 24,2→14,2 mm; đánh đổi tay yên σ 1,82→2,22 mm, bước nhảy p95
  // 1,3→2,2 mm (nhiễu landmark σ6 mm + rung 8 Hz). Cờ agility tắt →
  // đúng bộ lọc cũ. P1-2 vòng 2: stepHandPoint tự tạo lại lọc khi
  // cờ đổi nên tắt cờ trong phiên về trọn hành vi cũ, không cần tải
  // lại trang (cache cờ ≤500 ms).
  if (!handAgilityEnabled()) {
    return {
      x: new OneEuroFilter(1.0, 2.5, 2.0, 6),
      z: new OneEuroFilter(0.8, 1.5, 2.0, 5),
      h: new OneEuroFilter(1.0, 2.5, 2.0, 6),
      agility: false,
    };
  }
  return {
    x: new OneEuroFilter(1.5, 4.5, 2.0, 8),
    z: new OneEuroFilter(0.9, 1.8, 2.0, 6),
    h: new OneEuroFilter(1.5, 4.5, 2.0, 8),
    agility: true,
  };
}

/** Kết quả một bước điểm tay (Vòng 48): `point` là điểm đã lọc (đầu ra cho
 *  tay ảo / intent); `clamped` là đích đã kẹp TRƯỚC lọc — caller giữ lại
 *  làm gốc kẹp khung sau (xem stepHandPoint). */
export interface HandPointStep {
  point: BenchPoint;
  clamped: BenchPoint;
}

/**
 * Một bước điểm tay (Vòng 47, G6 — NCKH #3 §3.3; Vòng 48 sửa cơ chế
 * kẹp→lọc — KT-15-S-2): đúng đường code panel dùng (kẹp delta + lọc One
 * Euro), trích thành hàm thuần để script test đúng đường code thật, không
 * test bản sao.
 * - Vòng 48 (cơ chế): gốc kẹp là ĐÍCH ĐÃ KẸP của khung trước
 *   (`prevClamped`), KHÔNG phải điểm đã lọc. Cơ chế cũ kẹp (raw − điểm đã
 *   lọc) rồi lọc: đích chỉ đi trước đầu ra tối đa một bước kẹp, lọc lại
 *   chỉ lấy alpha phần của bước đó → tốc độ hiệu dụng = alpha × kẹp
 *   (Z ~0,094 m/s, X ~0,172 m/s ở 30 fps — đo bằng sweep code thật).
 *   Cơ chế mới: đích đã kẹp đuổi raw đúng tốc độ kẹp (1,5 m/s), lọc chỉ
 *   làm mượt đích đó — tốc độ hiệu dụng = tốc độ kẹp. Caller giữ
 *   `stepped.clamped` làm `prevClamped` khung sau; `point` vẫn là điểm
 *   đã lọc như trước.
 * - Miễn trừ cho bước dính kệ: raw.z === SHELF_Z_M (điểm đã snap) thì bỏ
 *   kẹp Z của clampHandDelta + reset filterZ rồi lọc — điểm tới ngay mặt
 *   phẳng kệ, không bị kẹp 1,0 m/s + One Euro Z 0,5 Hz kéo về ~−0,30 m
 *   trong 0,3–0,5 s đầu. X và cao vẫn kẹp+lọc bình thường.
 * - KHÔNG nhảy khi rời kệ (lệch NCKH §3.3.4, có lý do — xem doc V47):
 *   nhảy ra sẽ làm vật đang cầm teleport ~0,30 m vượt chuyển động thật
 *   của tay (điểm đã bị giữ ở mặt phẳng kệ trong khi zDepth thật của tay
 *   chỉ −0,15); rời kệ thì glide bình thường qua kẹp+lọc.
 */
export function stepHandPoint(
  prevClamped: BenchPoint,
  raw: BenchPoint,
  filters: HandPointFilters,
  dtMs: number,
  nowMs: number,
  speedScale = 1,
): HandPointStep {
  // P1-2 vòng 2: cờ agility đổi giữa phiên → tạo lại bộ lọc điểm
  // theo cờ mới ngay tại chỗ (panel giữ nguyên object slot/filters),
  // xóa trạng thái tiền lọc Z — rollback trọn trong phiên, không
  // cần tải lại trang, không hành vi hỗn hợp.
  const agilityNow = handAgilityEnabled();
  if (filters.agility !== undefined && filters.agility !== agilityNow) {
    const fresh = makeHandPointFilters();
    filters.x = fresh.x;
    filters.z = fresh.z;
    filters.h = fresh.h;
    filters.zRawHist = [];
    filters.zEma = null;
    filters.agility = fresh.agility;
  }
  const snapped = raw.z === SHELF_Z_M;
  // 24/12/2026 (linh hoạt, trục rung Z của đo nền B): Z thô từ cỡ tay
  // nhiễu độc lập từng khung là nguồn rung tay yên chính (chuẩn σZ
  // 3,9–6,6 mm, máy nặng 31–33 mm, sáng kém 40–43 mm). Tiền lọc
  // median-3 (giết gai 1 khung) + EMA α thích ứng theo độ lệch
  // (vòng 2: α=clamp(0,25+lệch/0,14; 0,25; 0,55)) trước kẹp+lọc 1€.
  // Dính kệ (snapped) bỏ qua tiền lọc + reset trạng thái như lọc Z.
  let rawZ = raw.z;
  if (handAgilityEnabled() && !snapped) {
    const hist = filters.zRawHist ?? (filters.zRawHist = []);
    hist.push(raw.z);
    if (hist.length > 3) hist.shift();
    const sorted = [...hist].sort((a, b) => a - b);
    const medRaw = sorted[Math.floor(sorted.length / 2)];
    // Median mềm (gói chức năng): median-3 cứng tạo bậc thang đứng-yên
    // rồi nhảy 2 bước khi tay vào đều; kéo 60% về raw trong trần
    // 15 mm giữ giết gai 1 khung mà bước đều hơn.
    const med = handFuncEnabled()
      ? medRaw + clamp(raw.z - medRaw, -0.015, 0.015) * 0.6
      : medRaw;
    if (filters.zEma === null || filters.zEma === undefined) {
      filters.zEma = med;
    } else {
      const gap = Math.abs(med - filters.zEma);
      // Vòng 2 (seed máy nặng): α hạ trần 0,85→0,55 + dốc thoải hơn
      // cắt bước Z gai nhiễu (ẢO bước Zmax đẩy/kéo chậm nặng
      // 50,7→34,6 mm seed lệch, rung Z yên giảm); đánh đổi đẩy sâu
      // nhanh máy nặng t90 628→747 ms ẢO — đã thử tăng α theo chuỗi
      // bền chiều/lệch lớn đều phá lại bước Z chậm nên không giữ.
      // 24/12 tối (tay thật: vào trong giật): α cố định theo khung
      // làm bước Z nhảy theo fps (10 fps bước gấp ~3 lần 30 fps
      // cùng tốc độ tay) + median-3 tạo bậc thang. Gói chức năng:
      // α chuẩn hoá dt thật, α=1−exp(−dt/τ), τ thích ứng độ lệch
      // (vòng 2 đo: τ 95→38 cho lệch bước p95 7,8/8,9 mm ở 15/10 fps
      // FAIL ≤6; τ 60→18 ms + trần α 0,85 đuổi kịp ramp đều hơn,
      // p95 5,9/5,7 mm — mượt khi vào trong là bước ĐỀU, không phải
      // lọc nặng gây đứng-rồi-nhảy bù). Cờ tắt giữ α cũ.
      const alpha = handFuncEnabled()
        ? Math.min(
            0.85,
            1 - Math.exp(-clamp(dtMs, 8, 120) / clamp(60 - gap * 420, 18, 60)),
          )
        : clamp(0.25 + gap / 0.14, 0.25, 0.55);
      filters.zEma = alpha * med + (1 - alpha) * filters.zEma;
    }
    rawZ = filters.zEma;
  } else if (snapped) {
    filters.zRawHist = [];
    filters.zEma = null;
  }
  const d = clampHandDelta(raw.x - prevClamped.x, raw.heightM - prevClamped.heightM, rawZ - prevClamped.z, dtMs, speedScale);
  const clamped: BenchPoint = {
    x: prevClamped.x + d.dx,
    z: snapped ? raw.z : prevClamped.z + d.dz,
    heightM: prevClamped.heightM + d.dy,
  };
  if (snapped) filters.z.reset();
  return {
    point: {
      x: filters.x.filter(clamped.x, nowMs),
      z: filters.z.filter(clamped.z, nowMs),
      heightM: filters.h.filter(clamped.heightM, nowMs),
    },
    clamped,
  };
}

/** Vận tốc tay (m/s): x ngang, y dọc (cao), z sâu. */
export interface HandVelocity {
  x: number;
  y: number;
  z: number;
}

/**
 * Ước lượng vận tốc tay bằng trung bình trượt mũ (EMA, α = 0,35) trên ~100 ms
 * gần nhất (Vòng 26 §2.6). Thuần (không chạm DOM), dùng cho quán tính lúc buông.
 */
export class HandVelocityTracker {
  private last: { point: BenchPoint; tMs: number } | null = null;
  private ema: HandVelocity = { x: 0, y: 0, z: 0 };
  add(point: BenchPoint, nowMs: number): void {
    if (this.last) {
      const dt = Math.max(1, nowMs - this.last.tMs) / 1000;
      const clampInst = (v: number) => clamp(v, -5, 5);
      const ivx = clampInst((point.x - this.last.point.x) / dt);
      const ivy = clampInst((point.heightM - this.last.point.heightM) / dt);
      const ivz = clampInst((point.z - this.last.point.z) / dt);
      const a = 0.35;
      this.ema.x = a * ivx + (1 - a) * this.ema.x;
      this.ema.y = a * ivy + (1 - a) * this.ema.y;
      this.ema.z = a * ivz + (1 - a) * this.ema.z;
    }
    this.last = { point: { ...point }, tMs: nowMs };
  }
  velocity(): HandVelocity {
    return { ...this.ema };
  }
  reset(): void {
    this.last = null;
    this.ema = { x: 0, y: 0, z: 0 };
  }
}

/** Kẹp vận tốc buông: ngang ±0,5 m/s, dọc ±1,0 m/s (Vòng 26 §2.6). */
export function clampReleaseVelocity(v: HandVelocity): HandVelocity {
  return {
    x: clamp(v.x, -HAND_RELEASE_VX_MAX, HAND_RELEASE_VX_MAX),
    y: clamp(v.y, -HAND_RELEASE_VY_MAX, HAND_RELEASE_VY_MAX),
    z: clamp(v.z, -HAND_RELEASE_VX_MAX, HAND_RELEASE_VX_MAX),
  };
}

/**
 * Độ trôi ngang sau khi buông (thuần): tích phân rơi bằng stepDrop (g live)
 * + vận tốc ngang tắt dần τ = 0,15 s. Buông nhẹ (0,05 m/s) → trôi ≤ ~1 cm;
 * vẩy mạnh (0,5 m/s) → trôi tối đa ≈ vx0 × τ ≈ 7,5 cm (kể cả Mặt Trăng,
 * vì tắt dần chặn lại dù rơi lâu). Dùng để kiểm định, không dùng trong App
 * (App tích phân trực tiếp trong vòng lặp rơi).
 */
export function releaseDrift(
  vx0: number,
  vz0: number,
  heightM: number,
  vy0 = 0,
  g: number = getLiveGravityMps2(),
): { driftX: number; driftZ: number } {
  let y = Math.max(0, heightM);
  let vy = vy0;
  let vx = vx0;
  let vz = vz0;
  let dx = 0;
  let dz = 0;
  const dt = 1 / 120;
  for (let i = 0; i < 600; i++) {
    const res = stepDrop(y, vy, dt, g);
    y = res.y;
    vy = res.vy;
    const decay = Math.exp(-dt / HAND_RELEASE_DECAY_TAU_S);
    vx *= decay;
    vz *= decay;
    dx += vx * dt;
    dz += vz * dt;
    if (res.landed) break;
  }
  return { driftX: dx, driftZ: dz };
}

/**
 * Vòng 29 (R10) — thời gian rơi từ độ cao hiện tại tới mặt bàn (giải tích):
 * y(t) = y + vy·t − ½·g·t² = 0 → t = (vy + √(vy² + 2·g·y)) / g (nghiệm dương).
 * y = 0 và vy ≤ 0 → 0 (đã ở mặt bàn); vy > 0 → lên rồi xuống (t = 2·vy/g khi
 * y = 0); g ≤ 0 → 0 (không rơi). Dùng trong vòng lặp rơi tay để lái dần về
 * chỗ đáp trống: mỗi khung đi một phần quãng đường còn lại theo thời gian
 * rơi còn lại. Cùng công thức rơi với stepDrop (g live), chỉ khác stepDrop
 * tích phân rời rạc từng khung.
 */
export function fallTimeToGroundS(heightM: number, vy0: number, g: number): number {
  const y = Math.max(0, heightM);
  if (!(g > 0)) return 0;
  const disc = vy0 * vy0 + 2 * g * y;
  return (vy0 + Math.sqrt(Math.max(0, disc))) / g;
}

// ---------------------------------------------------------------------------
// GĐ1 — Máy trạng thái ý định (lộ trình §3.3): luật + ngữ cảnh trên landmark
// đã có, chi phí ≈ 0, không thêm inference, không model nặng.
// ---------------------------------------------------------------------------

export type HandIntentState = 'idle' | 'hover' | 'grab-intent' | 'dragging' | 'lost';
export type HandIntentEmitType = 'grab' | 'release' | 'place' | 'tap' | 'tracking-lost';
export interface HandIntentEmission {
  type: HandIntentEmitType;
  point: BenchPoint;
  /** Điểm tay THÔ (chưa dính kệ / chưa qua kẹp+lọc) — chỉ cho 'grab'
   *  (Vòng 47): findNearest đánh giá 2 ứng viên (vật kệ bằng điểm đã dính,
   *  vật bàn bằng điểm thô). Không có thì đo cả 2 bằng điểm đã cho. */
  rawPoint?: BenchPoint;
}
export interface HandIntentInput {
  hasHand: boolean;
  pose: FingerPose;
  pinchRatio: number;
  point: BenchPoint;
  nowMs: number;
  /** Chụm cầm thật theo P1 (Vòng 47 — isGrabPinch): tỉ lệ < 0,30 + ≥ 1
   *  trong 3 ngón giữa/áp út/út xòe + không phải nắm đấm. Không có thì
   *  fallback điều kiện cũ (pose === 'pinch' && tỉ lệ < 0,30). */
  grabPinch?: boolean;
  /** Điểm tay THÔ (chưa dính kệ) — đi kèm emission 'grab' (xem trên). */
  rawPoint?: BenchPoint;
  /** GĐ1 14/12/2026 (mục 7): ngưỡng pinch cá nhân đã kẹp trần cứng
   *  (handPrecision.clampHandPinchCalibration). Không truyền = mặc
   *  định 0,30/0,45/force 0,32/giữ 220 ms. */
  calibration?: HandPinchCalibration;
  /** GĐ1 14/12/2026 (mục 6): clutch/đóng băng mất dấu ngắn — suppress
   *  mọi đường buông (release/place/tracking-lost) khung này. Panel
   *  chỉ bật có điều kiện (trần clutch 15 s / mất dấu < 300 ms ở
   *  HandPrecisionController), không vô hiệu failsafe vô hạn. */
  suppressRelease?: boolean;
}

/**
 * Máy trạng thái ý định cử chỉ (thuần, kiểm định được không cần camera).
 *
 * - idle → hover khi thấy tay; hover → grab-intent khi chụm cầm thật
 *   (grabPinch theo P1 — Vòng 47; không còn đòi pose 'pinch'); grab-intent
 *   → dragging khi giữ đủ 220 ms (PinchStateMachine) và phát 'grab';
 *   dragging → hover khi buông (tỉ lệ > 0,45 giữ liên tục 100 ms — chống
 *   buông nhầm) và LUÔN phát 'release' (G9: không còn 'tap' cướp grab);
 *   chụm 80–220 ms rồi buông khi chưa từng vào dragging thì phát 'tap'
 *   (chọn vật, không cầm); chụm < 100 ms thì không phát gì. Thoát
 *   grab-intent khi tỉ lệ > 0,45 hoặc nắm đấm — pose flicker 'other'
 *   (tỉ lệ vẫn < 0,30) không thoát (G8 một phần). dragging + nắm tay giữ
 *   100 ms → 'place' (đặt xuống nhẹ, vận tốc 0 — G4 đã chốt); mất tay khi
 *   đang cầm → 'lost', grace 300 ms: tay quay lại thì tiếp tục, quá grace
 *   thì phát 'tracking-lost' (App tự buông nhẹ) và về idle.
 * - Nắm đấm không bao giờ tính là chụm (tỉ lệ |4−8| của nắm đấm cũng nhỏ nên
 *   phải ép tỉ lệ hiệu dụng về 1,0 khi pose là fist).
 * - Chụm < 100 ms rồi buông thì không phát sự kiện gì (sàn tap Vòng 47 —
 *   V26 7h giữ nguyên: chụm 50 ms không phát gì).
 */
export class HandIntentMachine {
  private state: HandIntentState = 'idle';
  private pinch = new PinchStateMachine();
  private grabIntentSinceMs = 0;
  private releaseConfirmSinceMs = 0;
  private forceReleaseSinceMs = 0;
  private forceReleaseLastClearMs = 0;
  private forceReleasePinchSinceMs = 0;
  private openPoseSinceMs = 0;
  private fistConfirmSinceMs = 0;
  private fistLastSeenMs = 0;
  private lostSinceMs = 0;
  // 24/12/2026: mẫu tỉ lệ khung trước cho nội suy mốc qua ngưỡng
  // (grab-intent/buông) — cùng cơ chế PinchStateMachine.crossingMs.
  private prevEffectiveRatio = NaN;
  private prevEffectiveMs = 0;
  // P1-1 vòng 2 (24/12/2026): khung tay trước + tap chỉ hợp lệ khi
  // QUAN SÁT được lúc bắt đầu chụm (khung trước không chụm, cách
  // ≤150 ms). Tay mất dấu quay lại đã chụm sâu rồi mở sớm từng phát
  // tap oan 40/40 ở 10 fps (B tái hiện) — onset không quan sát được
  // thì chỉ grab sau đủ hold quan sát, không tap.
  private prevHandFrameMs = 0;
  private prevGrabPinch = false;
  private grabTapEligible = false;
  /** Có khung mất dấu tường minh kể từ khung tay trước không. */
  private lostSinceHandFrame = false;
  private lostFromState: 'dragging' | 'grab-intent' = 'dragging';
  private lastPoint: BenchPoint | null = null;

  get current(): HandIntentState {
    return this.state;
  }

  update(input: HandIntentInput): { state: HandIntentState; emits: HandIntentEmission[] } {
    const emits: HandIntentEmission[] = [];
    const nowMs = input.nowMs;
    // GĐ1 14/12/2026 (mục 7): ngưỡng cá nhân (mặc định = hằng cũ).
    const pinchOn = input.calibration?.pinchOn ?? PINCH_ON_RATIO;
    const pinchOff = input.calibration?.pinchOff ?? PINCH_OFF_RATIO;
    const forceReleaseRatio =
      input.calibration?.forceRelease ?? HAND_FORCE_RELEASE_RATIO;
    const holdMs = input.calibration?.holdMs ?? HAND_PINCH_HOLD_MS;
    if (input.calibration) this.pinch.configure(input.calibration);

    if (!input.hasHand) {
      // GĐ1 14/12/2026 (mục 6): mất dấu ngắn đang đóng băng — không vào
      // 'lost', không phát tracking-lost; controller quyết khi ≥ 300 ms.
      if (input.suppressRelease) return { state: this.state, emits };
      this.lostSinceHandFrame = true;
      if (this.state === 'dragging' || this.state === 'grab-intent') {
        // Frame mất tay đầu tiên: vào 'lost', bắt đầu đếm grace 300 ms.
        this.lostSinceMs = nowMs;
        this.lostFromState = this.state;
        this.state = 'lost';
      } else if (this.state === 'lost') {
        // Đang trong grace: quá 300 ms → tự buông nhẹ tại chỗ (không lơ lửng).
        if (nowMs - this.lostSinceMs >= HAND_LOST_GRACE_MS) {
          if (this.lastPoint) emits.push({ type: 'tracking-lost', point: this.lastPoint });
          this.resetTracking();
          this.state = 'idle';
        }
      } else if (this.state === 'hover') {
        this.state = 'idle';
      }
      return { state: this.state, emits };
    }

    this.lastPoint = input.point;
    // Tay quay lại trong grace → tiếp tục từ trạng thái trước khi mất
    // (App neo lại grab theo khoảng trống thời gian, không nhảy).
    if (this.state === 'lost') {
      this.state = this.lostFromState;
      this.lostSinceMs = 0;
    }

    const effectiveRatio = input.pose === 'fist' ? 1.0 : input.pinchRatio;
    const grabPinch =
      input.grabPinch ??
      (input.pose === 'pinch' &&
        Number.isFinite(input.pinchRatio) &&
        input.pinchRatio < pinchOn);
    // P1-1 vòng 2: khoảng MẤT DẤU tường minh (khung hasHand=false,
    // panel luôn báo) dài >150 ms không tính vào đồng hồ ý định —
    // dịch mọi mốc đang chạy về sau đúng phần vượt. Khung thưa
    // không mất dấu không dịch (giữ hành vi cũ cho máy nặng/test).
    // Không dịch mốc mất dấu (grace 300 ms theo thời gian thật).
    const prevHandFrameMsSnap = this.prevHandFrameMs;
    const prevGrabPinchSnap = this.prevGrabPinch;
    const lostSnap = this.lostSinceHandFrame;
    this.lostSinceHandFrame = false;
    if (lostSnap && prevHandFrameMsSnap > 0 && nowMs - prevHandFrameMsSnap > 150) {
      const excessMs = nowMs - prevHandFrameMsSnap - 150;
      if (this.grabIntentSinceMs !== 0) this.grabIntentSinceMs += excessMs;
      if (this.releaseConfirmSinceMs !== 0) this.releaseConfirmSinceMs += excessMs;
      if (this.forceReleaseSinceMs !== 0) this.forceReleaseSinceMs += excessMs;
      if (this.forceReleaseLastClearMs !== 0) this.forceReleaseLastClearMs += excessMs;
      if (this.forceReleasePinchSinceMs !== 0) this.forceReleasePinchSinceMs += excessMs;
      if (this.openPoseSinceMs !== 0) this.openPoseSinceMs += excessMs;
      if (this.fistConfirmSinceMs !== 0) this.fistConfirmSinceMs += excessMs;
      if (this.fistLastSeenMs !== 0) this.fistLastSeenMs += excessMs;
      this.pinch.noteUnobservedGap(excessMs);
    }
    this.prevHandFrameMs = nowMs;
    this.prevGrabPinch = grabPinch;
    // Nội suy mốc qua ngưỡng (24/12/2026): bỏ trễ lượng tử khung hình
    // khỏi đồng hồ grab-intent/buông mà không nới hold/confirm.
    const prevRatioSnap = this.prevEffectiveRatio;
    const prevMsSnap = this.prevEffectiveMs;
    if (Number.isFinite(effectiveRatio)) {
      this.prevEffectiveRatio = effectiveRatio;
      this.prevEffectiveMs = nowMs;
    }
    const crossingMs = (threshold: number): number => {
      if (!handAgilityEnabled()) return nowMs;
      if (
        Number.isFinite(prevRatioSnap) &&
        prevMsSnap > 0 &&
        nowMs > prevMsSnap &&
        nowMs - prevMsSnap <= 150 &&
        prevRatioSnap !== effectiveRatio &&
        (prevRatioSnap - threshold) * (effectiveRatio - threshold) <= 0
      ) {
        const frac = (prevRatioSnap - threshold) / (prevRatioSnap - effectiveRatio);
        const est = prevMsSnap + frac * (nowMs - prevMsSnap);
        return Math.max(nowMs - 120, Math.min(nowMs, est));
      }
      return nowMs;
    };
    const prevPinch = this.pinch.current;
    const nextPinch = this.pinch.update(effectiveRatio, nowMs);

    // G4: nắm tay giữ 100 ms trong lúc đang cầm → đặt xuống nhẹ.
    // 12/12/2026: chịu flicker pose fist/other xen kẽ (tay thật nắm đặt
    // xuống, landmark nhiễu làm pose nhảy) — chỉ hủy bộ đếm khi không
    // thấy nắm quá 120 ms, không reset ngay ở khung 'other' đầu tiên.
    if (this.state === 'dragging' && input.pose === 'fist' && !input.suppressRelease) {
      if (this.fistConfirmSinceMs === 0 || nowMs - this.fistLastSeenMs > 120) {
        this.fistConfirmSinceMs = nowMs;
      }
      this.fistLastSeenMs = nowMs;
      if (nowMs - this.fistConfirmSinceMs >= HAND_FIST_CONFIRM_MS) {
        emits.push({ type: 'place', point: input.point });
        this.pinch.reset();
        this.resetTracking();
        this.state = 'hover';
      }
      return { state: this.state, emits };
    }

    if (this.state === 'idle' || this.state === 'hover') {
      this.state = 'hover';
      // Vòng 47 (P1): vào grab-intent bằng grabPinch (chụm cầm thật — tỉ lệ
      // < 0,30 + ≥ 1 ngón giữa/áp út/út xòe + không phải nắm đấm), KHÔNG còn
      // đòi pose 'pinch' (tay thật khi nhón thường chỉ duỗi nhẹ ngón giữa
      // nên pose ra 'other'). Không có grabPinch thì fallback điều kiện cũ
      // (grabPinch tính ở đầu update, dùng chung cho cổng tap P1-1).
      if (grabPinch) {
        if (this.grabIntentSinceMs === 0) {
          this.grabIntentSinceMs = nowMs;
          // Tap chỉ khi onset chụm được quan sát: khung tay trước
          // không chụm, cách ≤150 ms, không mất dấu ở giữa. Tay mất
          // dấu quay lại đã chụm sâu → không tap, chỉ grab sau đủ
          // hold quan sát. Máy mới khung đầu đã chụm (chưa từng mất
          // dấu) coi onset tại khung đầu như hành vi cũ.
          this.grabTapEligible =
            !lostSnap &&
            (prevHandFrameMsSnap === 0 ||
              (nowMs - prevHandFrameMsSnap <= 150 && !prevGrabPinchSnap));
          this.state = 'grab-intent';
        }
      } else {
        this.grabIntentSinceMs = 0;
        this.grabTapEligible = false;
      }
    }

    if (this.state === 'grab-intent') {
      if (prevPinch === 'open' && nextPinch === 'pinching') {
        emits.push({ type: 'grab', point: input.point, rawPoint: input.rawPoint });
        this.state = 'dragging';
      } else if (effectiveRatio > pinchOff || input.pose === 'fist') {
        // Buông trước khi đủ giữ cầm, hoặc nắm đấm → không cầm. G9(i):
        // chụm đủ sàn tap (80 ms) nhưng chưa đủ giữ cầm, chưa vào dragging
        // thì phát 'tap' (chọn vật, không cầm); chụm < 100 ms thì không
        // phát gì (chống flicker 1 khung — V26 7h). 'tap' không chạm
        // grab/holding nên không còn vật "dính ma" như G9 cũ.
        const heldMs = this.grabIntentSinceMs === 0 ? 0 : nowMs - this.grabIntentSinceMs;
        // 21/12/2026 (đo người dùng ảo): cửa sổ tap = [80, holdMs) —
        // trần tap đi theo giữ chụm hiệu chuẩn (mặc định 220 ms) thay
        // vì kẹp cứng 150 ms như trước, cửa sổ cũ quá hẹp cho tap thật.
        if (this.grabTapEligible && heldMs >= HAND_TAP_MIN_MS && heldMs < holdMs) {
          emits.push({ type: 'tap', point: input.point, rawPoint: input.rawPoint });
        }
        this.state = 'hover';
        this.grabIntentSinceMs = 0;
        this.grabTapEligible = false;
      }
      // Pose flicker 'other' (tỉ lệ vẫn < 0,30) KHÔNG thoát grab-intent —
      // chỉ tỉ lệ > 0,45 hoặc nắm đấm mới thoát (cải thiện G8 một phần).
    } else if (this.state === 'dragging' && !input.suppressRelease) {
      // Đường nhanh cũ: ratio > 0,45 liên tục 100 ms → buông.
      // 12/12/2026 (user: buông rồi vật vẫn lơ lửng): thêm đường BẮT BUỘC
      // — tay mở rõ ratio > 0,35 giữ ~200 ms (chịu nhiễu tụt về 0,30–0,35
      // và mất 1–2 khung, chỉ chụm lại thật ≤ 0,30 quá 80 ms mới hủy) →
      // buông bất kể ratio có qua 0,45 hay không. Tay thật mở từ từ dừng
      // trong vùng chết 0,30–0,45 hoặc nhiễu qua/dưới 0,45 reset xác nhận
      // cũ mãi, máy kẹt 'dragging' và vật treo theo độ cao tay.
      const clearOpen = effectiveRatio > forceReleaseRatio;
      if (clearOpen) {
        // Chụm lại thật rồi mới mở tiếp: nếu khoảng chụm kéo dài quá
        // HAND_FORCE_RELEASE_RESET_MS (kể cả khi khung thưa, chỉ thấy
        // 1 khung chụm rồi khung mở cách xa) thì đồng hồ buông bắt buộc
        // tính lại từ lần mở này — không cộng dồn qua lần cầm lại
        // (G12 gián đoạn V52: chụm lại giữa chừng hủy cửa sổ cũ).
        if (
          this.forceReleaseSinceMs !== 0 &&
          this.forceReleasePinchSinceMs !== 0 &&
          nowMs - this.forceReleasePinchSinceMs > HAND_FORCE_RELEASE_RESET_MS
        ) {
          this.forceReleaseSinceMs = 0;
        }
        this.forceReleasePinchSinceMs = 0;
        if (this.forceReleaseSinceMs === 0) this.forceReleaseSinceMs = crossingMs(forceReleaseRatio);
        this.forceReleaseLastClearMs = nowMs;
      } else if (effectiveRatio <= pinchOn && this.forceReleaseSinceMs !== 0) {
        if (this.forceReleasePinchSinceMs === 0) this.forceReleasePinchSinceMs = nowMs;
        if (nowMs - this.forceReleaseLastClearMs > HAND_FORCE_RELEASE_RESET_MS) {
          this.forceReleaseSinceMs = 0;
          this.forceReleasePinchSinceMs = 0;
        }
      }
      const forceRelease =
        this.forceReleaseSinceMs !== 0 &&
        clearOpen &&
        nowMs - this.forceReleaseSinceMs >= HAND_FORCE_RELEASE_MS;
      // Pose mở thắng ratio: xòe ngón bền ~100 ms → buông ngay.
      if (input.pose === 'open') {
        if (this.openPoseSinceMs === 0) this.openPoseSinceMs = nowMs;
      } else {
        this.openPoseSinceMs = 0;
      }
      const openPoseRelease =
        this.openPoseSinceMs !== 0 &&
        nowMs - this.openPoseSinceMs >= HAND_OPEN_POSE_RELEASE_MS;
      if (effectiveRatio > pinchOff) {
        if (this.releaseConfirmSinceMs === 0) {
          this.releaseConfirmSinceMs = crossingMs(pinchOff);
        }
      } else {
        this.releaseConfirmSinceMs = 0;
      }
      const confirmedRelease =
        this.releaseConfirmSinceMs !== 0 &&
        nowMs - this.releaseConfirmSinceMs >= HAND_RELEASE_CONFIRM_MS;
      if (forceRelease || confirmedRelease || openPoseRelease) {
        // G9: sau khi đã grab thì buông LUÔN là 'release', không bao giờ
        // là 'tap' — nhánh 'tap' cũ đo từ lúc bắt đầu buông nên chụm
        // ngắn + đứng yên bị phát thành 'tap' mà không xóa grab/holding.
        // Vòng 52 (G12): điểm buông lấy ở CUỐI cửa sổ xác nhận (điểm
        // tay hiện tại), không phải lúc bắt đầu buông — tay di chuyển
        // trong 100 ms thì điểm cũ lệch tới 10 cm, rơi sai chỗ/kệ sai.
        emits.push({ type: 'release', point: input.point });
        this.resetTracking();
        this.state = 'hover';
      }
    }
    return { state: this.state, emits };
  }

  private resetTracking(): void {
    this.grabIntentSinceMs = 0;
    this.grabTapEligible = false;
    this.releaseConfirmSinceMs = 0;
    this.forceReleaseSinceMs = 0;
    this.forceReleaseLastClearMs = 0;
    this.forceReleasePinchSinceMs = 0;
    this.openPoseSinceMs = 0;
    this.fistConfirmSinceMs = 0;
    this.fistLastSeenMs = 0;
    this.lostSinceMs = 0;
  }

  reset(): void {
    this.resetTracking();
    this.pinch.reset();
    this.state = 'idle';
    this.lastPoint = null;
    this.prevEffectiveRatio = NaN;
    this.prevEffectiveMs = 0;
    this.prevHandFrameMs = 0;
    this.prevGrabPinch = false;
    this.lostSinceHandFrame = false;
  }
}


/**
 * Chốt cuối buông vật ở panel (12/12/2026, user 05:23–05:24: buông tay
 * vật vẫn lệch/lơ lửng sau 2 lần sửa ngưỡng ratio). Thuần, panel gọi mỗi
 * khung khi đang cầm — phủ MỌI đường cầm (pinch drag, fist, anchor-hold,
 * two-hand, shelf-fetch, con trỏ) vì nó đứng ngoài máy ý định và tracker
 * 2 tay: tay dẫn mở pose bền ~100 ms → rơi; tay dẫn hết pose cầm (không
 * chụm, không nắm, mất tay) tích lũy ròng ≥ 300 ms → rơi. Tích lũy ròng
 * (khung có pose cầm trừ dần) chống rơi nhầm khi pose flicker 50%.
 * Panel phát 'release' vận tốc 0 tại điểm tay dẫn → drop session rơi
 * thẳng đứng tại XZ buông xuống mặt đỡ/khớp đo bên dưới.
 */
export class HandReleaseFailsafe {
  private openSinceMs = 0;
  private noGrabAccumMs = 0;
  private lastMs = 0;

  update(input: {
    holding: boolean;
    /** Tay dẫn pose mở/xòe ngón (pose 'open' hoặc ≥4/5 ngón duỗi). */
    openHand: boolean;
    /** Tay dẫn còn pose cầm: chụm cầm thật hoặc nắm đấm. */
    grabPose: boolean;
    nowMs: number;
    /** GĐ1 14/12/2026 (mục 6): clutch/đóng băng mất dấu ngắn — suppress
     *  có điều kiện (trần clutch 15 s + mất dấu dài do
     *  HandPrecisionController quyết, panel phát release tại điểm đóng
     *  băng). Suppress thì xóa bộ đếm, không cộng dồn qua clutch. */
    suppress?: boolean;
  }): boolean {
    if (!input.holding || input.suppress) {
      this.reset();
      return false;
    }
    const dtMs = this.lastMs === 0 ? 0 : Math.max(0, Math.min(100, input.nowMs - this.lastMs));
    this.lastMs = input.nowMs;
    if (input.openHand && !input.grabPose) {
      if (this.openSinceMs === 0) this.openSinceMs = input.nowMs;
      if (input.nowMs - this.openSinceMs >= HAND_OPEN_POSE_RELEASE_MS) {
        this.reset();
        return true;
      }
    } else {
      this.openSinceMs = 0;
    }
    if (input.grabPose) {
      this.noGrabAccumMs = Math.max(0, this.noGrabAccumMs - dtMs);
    } else {
      this.noGrabAccumMs += dtMs;
      if (this.noGrabAccumMs >= HAND_NO_GRAB_POSE_DROP_MS) {
        this.reset();
        return true;
      }
    }
    return false;
  }

  reset(): void {
    this.openSinceMs = 0;
    this.noGrabAccumMs = 0;
    this.lastMs = 0;
  }
}

// ---------------------------------------------------------------------------
// GĐ2 (Iron Man) — Hiệu chuẩn tay + luật đóng băng Z.
// Lộ trình: docs/implementation/HAND_ROADMAP_IRONMAN.md §5 (GĐ2).
// Thiết kế: docs/implementation/INTL_VONG26_HAND_DEPTH_DESIGN.md §2.2–§2.3.
// Ranh giới GĐ1: GĐ1 đã có mapper log Z + s_ref mặc định 0,19 × videoWidth
// + vùng chết + One Euro Z 0,5 Hz + handSizePx max 3 đoạn + tay ảo + bóng
// đáp. GĐ2 chỉ thêm: (1) nút hiệu chuẩn lấy s_ref thật theo từng người,
// (2) luật đóng băng Z khi không tin chiều sâu. Không làm lại những thứ
// GĐ1 đã có.
// ---------------------------------------------------------------------------

/** Số mẫu cỡ tay thu trong một lần hiệu chuẩn (~0,5 s ở 30 fps). */
export const HAND_CALIBRATION_FRAMES = 15;
/**
 * Ngưỡng ổn định hiệu chuẩn: độ lệch chuẩn robust / trung vị < 5%.
 * Độ lệch dùng MAD (1,4826 × trung vị |s_i − trung vị|) thay cho độ lệch
 * chuẩn thường — để 1–2 khung outlier (tay cử động / landmark glitch)
 * không làm hỏng cả đợt hiệu chuẩn của một bàn tay đang giữ yên.
 */
export const HAND_CALIBRATION_STABILITY_CV = 0.05;
/** Nhảy cỡ tay > 25% trong một khung hình → đóng băng Z (Vòng 26 §2.3a). */
export const HAND_DEPTH_JUMP_MAX = 0.25;
/** Mở lại Z sau khi đóng băng: cần 3 khung liên tiếp mọi điều kiện đều đạt. */
export const HAND_DEPTH_RESTABLE_FRAMES = 3;
/** Dải tỉ lệ s/s_ref tin được (Vòng 26 §2.3d): ngoài dải → tay quá xa/gần. */
export const HAND_DEPTH_RATIO_MIN = 0.4;
export const HAND_DEPTH_RATIO_MAX = 2.5;
/** Lòng bàn tay tin được khi |n_z| ≥ 0,5 (Vòng 26 §2.3b). */
export const HAND_PALM_NORMAL_MIN_ABS_Z = 0.5;
/** Lề khung hình cho landmark lòng bàn tay (Vòng 26 §2.3c). */
export const HAND_PALM_IN_FRAME_MARGIN = 0.05;
/** Landmark lòng bàn tay: cổ tay + 4 khớp MCP. */
export const HAND_PALM_LANDMARKS = [0, 5, 9, 13, 17] as const;

export interface DepthCalibrationResult {
  /** true = tay ổn định, sRef dùng được; false = từ chối, giữ s_ref cũ. */
  ok: boolean;
  /** Trung vị cỡ tay (px) khi ok, null khi từ chối. */
  sRef: number | null;
  /** Tay có ổn định không (độ lệch robust / trung vị < 5%). */
  stable: boolean;
  /** Số mẫu hợp lệ đã dùng. */
  sampleCount: number;
}

/**
 * Hiệu chuẩn chiều sâu từ các mẫu cỡ tay đã thu (thuần).
 * - Lấy trung vị của các mẫu (kháng 1–2 outlier) làm s_ref.
 * - Kiểm ổn định bằng độ lệch robust (MAD): 1,4826 × trung vị |s_i − trung
 *   vị| chia cho trung vị < 5% thì ổn định; tay cử động liên tục trong lúc
 *   hiệu chuẩn thì bị từ chối (sRef null — panel giữ s_ref cũ).
 * - Chưa đủ 15 mẫu hợp lệ → không ok (panel chỉ gọi khi đủ mẫu, nhưng hàm
 *   vẫn kiểm để không bịa s_ref từ ít mẫu).
 */
export function calibrateDepthReference(samples: number[]): DepthCalibrationResult {
  const valid = samples.filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length < HAND_CALIBRATION_FRAMES) {
    return { ok: false, sRef: null, stable: false, sampleCount: valid.length };
  }
  const median = medianOf(valid);
  const deviations = valid.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
  const mad = medianOf(deviations);
  const robustStd = 1.4826 * mad;
  const stable = median > 0 && robustStd / median < HAND_CALIBRATION_STABILITY_CV;
  return { ok: stable, sRef: stable ? median : null, stable, sampleCount: valid.length };
}

// ---------------------------------------------------------------------------
// V56-fix (đòn 2) — Hồ sơ tay 3 giây: cỡ nghỉ riêng từng tay để P₀ về ~0.
// Hồ sơ (cỡ nghỉ ở khoảng cách tự nhiên ~50 cm) và depthCal (2 mốc neo
// 35/75 cm, V49) là hai thứ ĐỘC LẬP: làm cái này không xóa cái kia. Hồ sơ
// chỉ áp dụng cho đường P (depthLogRatio); đường Z (sRefMid/depthCal/
// filterZ/DepthTrust) giữ nguyên — điểm tay Z không đổi hành vi ở V56.
// ---------------------------------------------------------------------------
/** Số mẫu tối thiểu mỗi tay để chấp nhận chính (≈ 3 s ở 30 fps). */
export const HAND_PROFILE_MIN_SAMPLES = 90;
/** Hệ số biến thiên robust tối đa (σ/trung vị) để chấp nhận chính. */
export const HAND_PROFILE_MAX_CV = 0.1;
/** Trôi tứ phân vị tối đa |trung vị Q4 − trung vị Q1|/trung vị (chính). */
export const HAND_PROFILE_MAX_DRIFT = 0.05;
/** Chấp nhận dự phòng máy chậm: mẫu tối thiểu mỗi tay sau 10 s thu. */
export const HAND_PROFILE_FALLBACK_MIN_SAMPLES = 45;
/** Chấp nhận dự phòng: CV tối đa (chặt hơn chính vì ít mẫu hơn). */
export const HAND_PROFILE_FALLBACK_MAX_CV = 0.06;
/** Chấp nhận dự phòng: trôi tối đa. */
export const HAND_PROFILE_FALLBACK_MAX_DRIFT = 0.03;
/** Sau khoảng này mới xét chấp nhận dự phòng (ms từ mẫu đầu tiên). */
export const HAND_PROFILE_FALLBACK_AFTER_MS = 10000;
/**
 * Ngưỡng cảnh báo HUD "tay lệch nhiều" — KHÔNG phải cổng áp dụng: hồ sơ
 * valid thì áp dụng mọi khi (lỗi đo hồ sơ ≤ 0,022 ở σ = 5% nên người tay
 * cân bằng chỉ bị sửa ~0 ± 0,005).
 */
export const HAND_PROFILE_WARN_P0 = 0.05;

export interface HandProfile {
  /** Cỡ nghỉ tay trái (trung vị sizePx, px; 0 khi chưa có mẫu). */
  sRefLeft: number;
  /** Cỡ nghỉ tay phải (trung vị sizePx, px; 0 khi chưa có mẫu). */
  sRefRight: number;
  /** Độ lệch robust tay trái σ = 1,4826 × MAD (px). */
  sigmaLeft: number;
  /** Độ lệch robust tay phải σ = 1,4826 × MAD (px). */
  sigmaRight: number;
  /** Lệch bẩm sinh P₀ = ln(sRefPhải/sRefTrái) (0 khi chưa tính được). */
  p0: number;
  /** V56 không áp ngưỡng chụm riêng — để null (ngưỡng chụm 0,3 giữ nguyên). */
  pinchRatio: null;
  /** true = hồ sơ đạt cổng chấp nhận, panel được áp dụng cho đường P. */
  valid: boolean;
  /** Số mẫu hợp lệ ít hơn của 2 tay (mốc quyết định chấp nhận). */
  sampleCount: number;
}

function handProfileSideStats(samples: number[]): {
  median: number;
  sigma: number;
  cv: number;
  drift: number;
  count: number;
} {
  const valid = samples.filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length === 0) return { median: 0, sigma: 0, cv: Infinity, drift: Infinity, count: 0 };
  const median = medianOf(valid);
  const mad = medianOf(valid.map((v) => Math.abs(v - median)));
  const sigma = 1.4826 * mad;
  const cv = median > 0 ? sigma / median : Infinity;
  // Trôi theo THỜI GIAN: chia dãy mẫu (theo thứ tự thu) thành 4 phần liên
  // tiếp, so trung vị phần cuối (Q4) với phần đầu (Q1) — tay trôi dần trong
  // lúc thu (tiến/lùi chậm) bị bắt ở đây, không phải tứ phân vị đã sắp xếp.
  const q = Math.floor(valid.length / 4);
  let drift = Infinity;
  if (q >= 1 && median > 0) {
    const q1 = medianOf(valid.slice(0, q));
    const q4 = medianOf(valid.slice(valid.length - q));
    drift = Math.abs(q4 - q1) / median;
  }
  return { median, sigma, cv, drift, count: valid.length };
}

/**
 * Tính hồ sơ tay từ mẫu cỡ tay 2 tay (thuần — panel thu mẫu khi cả 2 tay
 * đều mở, kiểm tra chấp nhận mỗi 15 khung).
 * - Chấp nhận chính: ≥ 90 mẫu/tay, CV < 10%, trôi < 5% (cả 2 tay).
 * - Chấp nhận dự phòng: đã thu ≥ 10 s (elapsedMs) và ≥ 45 mẫu/tay,
 *   CV < 6%, trôi < 3%.
 * - Không đạt → valid = false, panel giữ hành vi cũ (P₀ = 0 qua sRefMid).
 */
export function computeHandProfile(
  samplesLeft: number[],
  samplesRight: number[],
  elapsedMs = 0,
): HandProfile {
  const left = handProfileSideStats(samplesLeft);
  const right = handProfileSideStats(samplesRight);
  const sampleCount = Math.min(left.count, right.count);
  const p0 =
    left.median > 0 && right.median > 0 ? Math.log(right.median / left.median) : 0;
  const primary =
    sampleCount >= HAND_PROFILE_MIN_SAMPLES &&
    left.cv < HAND_PROFILE_MAX_CV &&
    right.cv < HAND_PROFILE_MAX_CV &&
    left.drift < HAND_PROFILE_MAX_DRIFT &&
    right.drift < HAND_PROFILE_MAX_DRIFT;
  const fallback =
    elapsedMs >= HAND_PROFILE_FALLBACK_AFTER_MS &&
    sampleCount >= HAND_PROFILE_FALLBACK_MIN_SAMPLES &&
    left.cv < HAND_PROFILE_FALLBACK_MAX_CV &&
    right.cv < HAND_PROFILE_FALLBACK_MAX_CV &&
    left.drift < HAND_PROFILE_FALLBACK_MAX_DRIFT &&
    right.drift < HAND_PROFILE_FALLBACK_MAX_DRIFT;
  return {
    sRefLeft: left.median,
    sRefRight: right.median,
    sigmaLeft: left.sigma,
    sigmaRight: right.sigma,
    p0,
    pinchRatio: null,
    valid: primary || fallback,
    sampleCount,
  };
}

export type TwoPointCalibrationResult =
  | { ok: true; sNear: number; sFar: number }
  | {
      ok: false;
      sNear: number | null;
      sFar: number | null;
      reason: 'too-close' | 'unstable-far' | 'not-enough';
    };

/**
 * Xác nhận mốc xa cho hiệu chuẩn 2 điểm (Vòng 49, NCKH #3 §5.2): mốc gần
 * đã có (sNear — trung vị 15 mẫu ổn định ở bước 1), thu 15 mẫu mốc xa rồi
 * kiểm ổn định như calibrateDepthReference + ln(sNear/sFar) ≥ 0,30.
 * Từ chối khi: chưa đủ mẫu ('not-enough'), mốc xa không ổn định
 * ('unstable-far'), hoặc 2 mốc quá gần nhau — kể cả bấm ngược thứ tự
 * (sNear ≤ sFar thì ln ≤ 0 < 0,30 — 'too-close').
 */
export function validateTwoPointCalibration(
  sNear: number,
  farSamples: number[],
): TwoPointCalibrationResult {
  const far = calibrateDepthReference(farSamples);
  if (!far.ok || far.sRef == null) {
    return {
      ok: false,
      sNear,
      sFar: null,
      reason: far.sampleCount < HAND_CALIBRATION_FRAMES ? 'not-enough' : 'unstable-far',
    };
  }
  if (!(sNear > 0) || Math.log(sNear / far.sRef) < HAND_DEPTH_TWO_POINT_MIN_LN_RATIO) {
    return { ok: false, sNear, sFar: far.sRef, reason: 'too-close' };
  }
  return { ok: true, sNear, sFar: far.sRef };
}

/**
 * |n_z| của pháp tuyến lòng bàn tay (thuần).
 * n = normalize((lm5−lm0) × (lm17−lm0)). Trả về NaN khi tích chéo suy biến
 * (≈ 0 — 3 điểm gần thẳng hàng, không xác định được hướng lòng bàn tay).
 *
 * CHƯA XÁC MINH BẰNG TAY THẬT: dấu của n_z (tay trái/phải, ảnh selfie đã
 * lật) chưa được kiểm bằng landmark thật — luật đóng băng Z chỉ dùng |n_z|
 * nên dấu không ảnh hưởng hành vi; cần kiểm bằng tay thật sau merge trước
 * khi dùng dấu cho bất kỳ quyết định nào khác.
 */
export function palmNormalAbsZ(landmarks: Landmark[] | null | undefined): number {
  if (!landmarks || landmarks.length < 18) return NaN;
  const a = landmarks[0];
  const b = landmarks[5];
  const c = landmarks[17];
  const v1 = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v2 = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  const cx = v1.y * v2.z - v1.z * v2.y;
  const cy = v1.z * v2.x - v1.x * v2.z;
  const cz = v1.x * v2.y - v1.y * v2.x;
  const len = Math.sqrt(cx * cx + cy * cy + cz * cz);
  if (!(len > 1e-9)) return NaN;
  return Math.abs(cz / len);
}

/**
 * Tay còn trong khung hình không (thuần): mọi landmark lòng bàn tay (0, 5,
 * 9, 13, 17) đều nằm trong [0,05, 0,95] theo cả x và y. Một landmark ra
 * ngoài lề → coi là tay đang ra khỏi khung (Vòng 26 §2.3c).
 */
export function palmLandmarksInFrame(landmarks: Landmark[] | null | undefined): boolean {
  if (!landmarks || landmarks.length < 18) return false;
  for (const i of HAND_PALM_LANDMARKS) {
    const lm = landmarks[i];
    if (!lm) return false;
    if (
      lm.x < HAND_PALM_IN_FRAME_MARGIN ||
      lm.x > 1 - HAND_PALM_IN_FRAME_MARGIN ||
      lm.y < HAND_PALM_IN_FRAME_MARGIN ||
      lm.y > 1 - HAND_PALM_IN_FRAME_MARGIN
    ) {
      return false;
    }
  }
  return true;
}

export interface DepthTrustInput {
  /** Cỡ tay hiện tại (px, từ handSizePx). */
  s: number;
  /** Cỡ tay tham chiếu (px) — đã hiệu chuẩn hoặc mặc định 0,19 × videoWidth. */
  sRef: number;
  /** |n_z| pháp tuyến lòng bàn tay (từ palmNormalAbsZ; NaN = không xác định). */
  palmNormalAbsZ: number;
  /** Tay còn trong khung hình không (từ palmLandmarksInFrame). */
  inFrame: boolean;
}

/**
 * Luật đóng băng Z (thuần, có trạng thái — Vòng 26 §2.3).
 * update() trả về true = tin chiều sâu (được cập nhật Z), false = đóng băng
 * (giữ Z cũ, X và cao vẫn cập nhật bình thường — panel truyền freezeZ vào
 * benchPointFromHand).
 *
 * Đóng băng khi bất kỳ điều nào xảy ra:
 * - (a) s nhảy > 25% so với khung trước (tay cử động nhanh / landmark glitch).
 * - (b) lòng bàn tay xoay cạnh: |n_z| < 0,5 (foreshortening làm |0−9| co
 *   lại — cỡ tay đổi không phải vì khoảng cách).
 * - (c) tay ra khỏi khung (một landmark lòng bàn tay ngoài [0,05, 0,95]).
 * - (d) tỉ lệ s/s_ref ngoài [0,4, 2,5] (tay quá xa/gần — ngoài dải thiết kế).
 * - s hoặc sRef không hợp lệ (NaN / ≤ 0) → không tin.
 *
 * Mở lại: cần 3 khung liên tiếp mọi điều kiện đều đạt (tránh nhấp nháy khi
 * tay lượn ở ranh giới — áp dụng chung cho mọi nguyên nhân đóng băng, không
 * riêng nhảy cỡ). reset() khi mất tay (s_prev cũ không còn ý nghĩa).
 */
/** Lý do đóng băng Z (Vòng 47, NCKH #3 §3.3): tách lý do thay cho boolean
 *  mù — (a) jump: nhảy cỡ > 25%/khung; (b) palm-normal: lòng bàn tay xoay
 *  cạnh |n_z| < 0,5; (c) out-of-frame: tay ra khỏi khung; (d) ratio: tỉ lệ
 *  s/sRef ngoài [0,4, 2,5]; (e) invalid: số liệu không hợp lệ. */
export type DepthTrustReason =
  | 'ok'
  | 'jump'
  | 'palm-normal'
  | 'out-of-frame'
  | 'ratio'
  | 'invalid';

/**
 * Đóng băng Z có vượt được cho bước dính kệ không (Vòng 47, NCKH #3 §3.3):
 * chỉ (b)/(c) mềm vượt được (kệ là mặt phẳng đã biết — Z không cần ước
 * lượng từ cỡ tay); (a)/(d)/(e) cứng không vượt (tín hiệu độ sâu không
 * đáng tin). 'ok' (không đóng băng) thì luôn vượt được.
 */
export function isDepthFreezeOverridable(reason: DepthTrustReason): boolean {
  return reason === 'ok' || reason === 'palm-normal' || reason === 'out-of-frame';
}

/** Mở lại Z sau khi đóng băng theo từng nguyên nhân (Vòng 47): (a)/(e) 1
 *  khung tốt, (b)/(c) 3 khung tốt, (d) ngay khi tỉ lệ về trong dải (0
 *  khung). Ưu tiên lý do: invalid > ratio > jump > palm-normal >
 *  out-of-frame — lý do cứng (khóa lâu) thắng lý do mềm khi cùng fail. */
const DEPTH_TRUST_RESTABLE_FRAMES: Record<DepthTrustReason, number> = {
  ok: 0,
  jump: 1,
  'palm-normal': HAND_DEPTH_RESTABLE_FRAMES,
  'out-of-frame': HAND_DEPTH_RESTABLE_FRAMES,
  ratio: 0,
  invalid: 1,
};

export class DepthTrustTracker {
  private prevS: number | null = null;
  private frozen = false;
  private stableFrames = 0;
  private freezeReason: DepthTrustReason = 'ok';

  get isFrozen(): boolean {
    return this.frozen;
  }

  /** Lý do đóng băng hiện tại ('ok' khi không đóng băng) — ghi vào HUD. */
  get reason(): DepthTrustReason {
    return this.frozen ? this.freezeReason : 'ok';
  }

  update(input: DepthTrustInput): { trusted: boolean; reason: DepthTrustReason } {
    const { s, sRef, palmNormalAbsZ: nz, inFrame } = input;
    const finiteS = Number.isFinite(s) && s > 0 && Number.isFinite(sRef) && sRef > 0;
    const ratioOk =
      finiteS && s / sRef >= HAND_DEPTH_RATIO_MIN && s / sRef <= HAND_DEPTH_RATIO_MAX;
    const normalOk = Number.isFinite(nz) && nz >= HAND_PALM_NORMAL_MIN_ABS_Z;
    let jumpOk = true;
    if (this.prevS !== null && this.prevS > 0 && Number.isFinite(s)) {
      jumpOk = Math.abs(s - this.prevS) / this.prevS <= HAND_DEPTH_JUMP_MAX;
    }
    if (Number.isFinite(s) && s > 0) this.prevS = s;
    // Lý do fail (ưu tiên cứng trước): invalid > ratio > jump > palm-normal > out-of-frame.
    let reason: DepthTrustReason = 'ok';
    if (!finiteS) reason = 'invalid';
    else if (!ratioOk) reason = 'ratio';
    else if (!jumpOk) reason = 'jump';
    else if (!normalOk) reason = 'palm-normal';
    else if (!inFrame) reason = 'out-of-frame';
    const ok = reason === 'ok';
    if (this.frozen) {
      if (ok) {
        this.stableFrames += 1;
        if (this.stableFrames >= DEPTH_TRUST_RESTABLE_FRAMES[this.freezeReason]) {
          this.frozen = false;
          this.stableFrames = 0;
          this.freezeReason = 'ok';
          return { trusted: true, reason: 'ok' };
        }
      } else {
        this.stableFrames = 0;
      }
      return { trusted: false, reason: this.freezeReason };
    }
    if (!ok) {
      this.frozen = true;
      this.stableFrames = 0;
      this.freezeReason = reason;
      return { trusted: false, reason };
    }
    return { trusted: true, reason: 'ok' };
  }

  reset(): void {
    this.prevS = null;
    this.frozen = false;
    this.stableFrames = 0;
    this.freezeReason = 'ok';
  }
}

// ---------------------------------------------------------------------------
// GĐ3 (Iron Man) — Hai tay: phóng to khung nhìn (G7) + cầm 2 tay (G9).
// Lộ trình: docs/implementation/HAND_ROADMAP_IRONMAN.md §5 (GĐ3), §2.2,
// §3.3–§3.4, §4.2 thắng 4 (cổng hiệu năng), §6.7 (phóng to khung nhìn).
// Ranh giới: GĐ1–GĐ2 đã có mapper + grab delta + buông quán tính + mất tay
// + máy trạng thái 1 tay + hiệu chuẩn + đóng băng Z. GĐ3 chỉ thêm: (1) cổng
// hiệu năng 2 tay, (2) tracker zoom 2 tay, (3) tracker cầm 2 tay, (4)
// mirrorHandedness. Không scale vật (zoom chỉ là camera — xem viewport),
// không chạm guard/solver/GUM/trọng lực. HUD đo + nấc degrade cuối là GĐ4;
// xoay 2 tay (G8) + kéo rời là GĐ5.
// ---------------------------------------------------------------------------

/** Tay trái / tay phải của người dùng (nhãn MediaPipe, xem mirrorHandedness). */
export type HandSide = 'Left' | 'Right';

/**
 * Trả về tay trái/phải của NGƯỜI DÙNG từ nhãn MediaPipe (thuần).
 *
 * KIỂM TRA (GĐ3, theo tài liệu chính thức của Hand Landmarker
 * — developers.google.com/mediapipe/solutions/vision/hand_landmarker,
 * mục Task output): "Handedness corresponds to the subject's hands, not
 * the viewer; passing a horizontally mirrored image inverts these labels."
 * Tức là nhãn đúng với tay của người được quay KHI ảnh đầu vào KHÔNG bị
 * lật. App này đưa khung hình THÔ của getUserMedia (facingMode 'user')
 * vào detectForVideo — stream thô không bị lật (chỉ màn hình hiển thị
 * mới lật bằng CSS -scale-x-100 để soi gương); mapping bench
 * `(0,5 − lm9.x)` của GĐ1 cũng đã giả định tọa độ thô chưa lật. Vì vậy
 * nhãn MediaPipe đã là tay thật của người dùng — KHÔNG đổi.
 *
 * Hàm này là ĐIỂM DUY NHẤT được phép đổi nếu kiểm bằng tay thật sau merge
 * chứng minh ngược lại (giơ tay trái mà avatar hiện tay phải): khi đó đổi
 * thành swap ('Left' ↔ 'Right') tại đây, không sửa rải rác nơi khác.
 * Chưa xác minh bằng tay thật — xem doc GĐ3 §5.
 */
export function mirrorHandedness(label: 'Left' | 'Right'): HandSide {
  return label;
}

// ---------------------------------------------------------------------------
// Cổng hiệu năng 2 tay (lộ trình §4.2 thắng 4).
// ---------------------------------------------------------------------------
/** Chỉ bật 2 tay khi trung vị inference GPU < 60 ms. */
// Vòng 50 (cửa 1): nới 40 → 60 ms — số D0(a) tay thật: median 29/49/54 ms
// (delegate GPU, 640×480); ngưỡng 40 ms cũ làm cổng nhấp nháy 1↔2 vì
// median dao động quanh 40. Chỉ nới SAU khi đã có số median thật — nay đã có.
export const HAND_TWO_HANDS_GATE_MEDIAN_MS = 60;
/** ... duy trì liên tục 5 s (tránh bật vì vài khung nhanh thoáng qua). */
export const HAND_TWO_HANDS_GATE_WINDOW_MS = 5000;
/** Cần đủ cửa sổ 30 frame mới kết luận (tránh bật khi chưa đủ mẫu). */
export const HAND_TWO_HANDS_GATE_MIN_SAMPLES = HAND_DEGRADATION_WINDOW;

/**
 * Cổng hiệu năng 2 tay (thuần, có trạng thái).
 * - update(medianMs, sampleCount, nowMs, degraded) → true = được bật 2 tay.
 * - Một chiều (latched): đã bật thì giữ, trừ khi máy bị hạ cấp CPU
 *   (degraded = true) thì tắt + đếm lại từ đầu (CPU 320×240 không gánh
 *   nổi 2 tay — tránh nhân đôi chi phí đúng lúc máy yếu, lộ trình §1.4).
 * - Trung vị đúng ngưỡng 60 ms thì KHÔNG bật (phải < 60, chặt — Vòng 50 nới từ 40).
 * - Chưa đủ 30 mẫu hoặc median NaN → không bật (không kết luận vội).
 * - Số đo là trung vị cửa sổ 30 frame đã có của decideHandDegradation —
 *   không đo kiểu mới, không thêm chi phí.
 */
export class TwoHandGate {
  private belowSinceMs: number | null = null;
  private enabled = false;

  get isEnabled(): boolean {
    return this.enabled;
  }

  update(medianMs: number, sampleCount: number, nowMs: number, degraded: boolean): boolean {
    if (degraded) {
      this.enabled = false;
      this.belowSinceMs = null;
      return false;
    }
    if (this.enabled) return true;
    if (!Number.isFinite(medianMs) || sampleCount < HAND_TWO_HANDS_GATE_MIN_SAMPLES) {
      return false;
    }
    if (medianMs < HAND_TWO_HANDS_GATE_MEDIAN_MS) {
      if (this.belowSinceMs === null) this.belowSinceMs = nowMs;
      if (nowMs - this.belowSinceMs >= HAND_TWO_HANDS_GATE_WINDOW_MS) {
        this.enabled = true;
        return true;
      }
      return false;
    }
    this.belowSinceMs = null;
    return false;
  }

  reset(): void {
    this.enabled = false;
    this.belowSinceMs = null;
  }
}

// ---------------------------------------------------------------------------
// Phóng to khung nhìn 2 tay (G7 — lộ trình §2.2).
// ---------------------------------------------------------------------------
/**
 * Span 2 lòng bàn tay đổi > 7% mới tính là bắt đầu phóng to/thu nhỏ.
 * 13/12/2026 (làn 1, đo harness verify-tay-zoom-quay-tocdo-20261213):
 * 10% → 7% — jitter span σ ≈ 1,4% nên 7% vẫn ≈ 5σ (tay yên 0/20 vệt
 * vào zoom rác), nhưng dang +30%/0,5 s vượt ngưỡng sớm hơn ~50 ms và
 * dang chậm +8–12% không còn chết trong vùng chết như ngưỡng 10%.
 */
export const HAND_ZOOM_SPAN_CHANGE = 0.07;
/**
 * Giữ hướng đổi span ≥ 120 ms mới vào zoom (chống zoom nhầm do nhiễu).
 * 13/12/2026 (làn 1): 200 → 120 ms — đo trước: trễ vào zoom 333–400 ms
 * từ lúc bắt đầu dang (đồng hồ chỉ chạy sau khi span vượt ngưỡng, cộng
 * 200 ms xác nhận); 120 ms vẫn ≥ 3 khung cùng hướng ở 30 fps, jitter
 * đối xứng không giữ được tỉ lệ > 1,07 suốt 120 ms.
 */
export const HAND_ZOOM_CONFIRM_MS = 120;
/** Kẹp hệ số zoom mỗi khung hình: ±6%/khung (≈ 5,7×/s ở 30 fps). 12/12/2026 (lệnh user 23:05 11/12, làn D): gấp đôi trần tốc độ zoom 2 tay (±3% → ±6%/khung); ánh xạ span 1:1 giữ nguyên nên nhiễu span không bị khuếch đại, nợ spanDebt trả nhanh gấp đôi qua kẹp mới. */
export const HAND_ZOOM_FRAME_FACTOR_MIN = 0.94;
export const HAND_ZOOM_FRAME_FACTOR_MAX = 1.06;
/**
 * Trần nợ zoom (Vòng 50, cửa 3): phần zoom bị mất do chờ xác nhận +
 * kẹp ±6%/khung được tích lũy và trả dần, nhưng không quá ±35%.
 * 13/12/2026 (làn 1): trần 20% → 35% — đo trước: dang +50%/0,5 s chỉ
 * đạt +40% zoom (nợ bị cắt ở trần 20% trong lúc chờ xác nhận); trần
 * 35% + xác nhận 120 ms đưa tổng zoom về sát quãng span 1:1, nợ vẫn
 * HỦY khi đổi hướng thật nên không dồn zoom ngược ý.
 */
export const HAND_ZOOM_DEBT_MAX = 1.35;
/** Số khung liên tiếp không mở mới tính là rời zoom (Vòng 50, cửa 2 — tha nhỡ 1 khung). */
export const HAND_ZOOM_POSE_GRACE_FRAMES = 2;

/** Khoảng cách giữa 2 lòng bàn tay (landmark 9–9), đơn vị chuẩn hoá ảnh. */
export function spanBetweenLm9(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export type TwoHandZoomState = 'idle' | 'intent' | 'zooming';
export interface TwoHandZoomUpdate {
  state: TwoHandZoomState;
  /**
   * Hệ số zoom khung này (> 1 = 2 tay mở ra = phóng to; < 1 = thu lại =
   * thu nhỏ; = 1 = không zoom). Viewport nhân khoảng cách camera với
   * 1/factor (dolly, không scale vật — lộ trình §6.7).
   */
  factor: number;
  /** Tỉ lệ span hiện tại / span lúc bắt đầu chờ zoom (để test). */
  spanRatio: number;
  /**
   * Nợ zoom chưa trả (Vòng 50): hệ số nhân còn nợ do kẹp ±6%/khung hoặc do
   * chờ xác nhận — = 1 khi không nợ; > 1 = còn nợ phóng to,
   * < 1 = còn nợ thu nhỏ; kẹp trong [1/1,35, 1,35]. Chỉ để test, panel không dùng.
   */
  debt: number;
}

/**
 * Tracker phóng to 2 tay (thuần, có trạng thái).
 *
 * - idle → intent khi thấy 2 tay cùng mở (G1); intent → zooming khi span
 *   đổi > 7% theo CÙNG MỘT hướng liên tục ≥ 120 ms (13/12/2026 làn 1:
 *   10%/200 ms → 7%/120 ms theo đo harness); zooming → idle khi
 *   1 tay rời / 1 tay không còn mở 2 khung liên tiếp — zoom DỪNG tại mức
 *   hiện tại, không quay về mức cũ (lộ trình §3.3).
 * - Trong lúc zooming: factor = span khung này / span khung trước, kẹp
 *   ±6%/khung (mượt, không nhảy nấc).
 * - Span quay về gần mức bắt đầu (|tỉ lệ − 1| ≤ 7%) → đếm lại từ đầu;
 *   đổi hướng giữa chừng → đếm lại từ span hiện tại.
 * - Không biết "đang cầm vật" — panel chỉ gọi update khi KHÔNG cầm
 *   (đang cầm thì tay thứ hai bị bỏ qua, luật tay đầu tiên thắng §3.4).
 * - Vòng 50 (cửa 2–3, NCKH #4 §3.2–§3.3): (a) hướng ý định bắt đầu CHƯA
 *   ĐẶT (intentDir = 0) và lấy từ hướng span đầu tiên — sửa bất đối xứng
 *   zoom-in (trước đây intentDir khởi tạo = 1 nên thu nhỏ trước bị đếm
 *   lại oan 1 lần); (b) phần zoom bị mất do chờ xác nhận + kẹp
 *   ±6%/khung được TÍCH LŨY thành nợ spanDebt (trần ±35% từ 13/12/2026)
 *   và trả dần qua kẹp;
 *   nợ HỦY khi đổi hướng THẬT (1 khung nhảy ngược > 7% hoặc span quay
 *   về qua mốc bắt đầu — giữ yên/jitter không hủy) / tay rời / bắt đầu
 *   cầm (panel reset khi cầm);
 *   (c) tư thế mở nhỡ 1 khung (nhiễu phân loại) được tha — chỉ về idle
 *   sau 2 khung liên tiếp không mở; KHÔNG dùng vùng chết (jitter đối xứng
 *   nên nợ không tích lũy có hệ thống, nợ đã kẹp ±35% — xem doc V50 §5).
 * - 13/12/2026 (làn 1): span (đã bù phối cảnh) đi qua One Euro trên
 *   log-span (minCutoff 3,0 Hz, β 8, trần 12 Hz) trước mọi tính toán —
 *   đo trước: factor lúc giữ yên jitter σ 1,4–1,6%/khung (camera goal
 *   "thở" dù tay yên); lọc thích ứng theo tốc độ dang nên ramp thật
 *   gần như không trễ thêm, jitter bị nén. Nợ vẫn tính trên span đã
 *   lọc nên tổng zoom vẫn hội tụ về quãng span 1:1 khi tay dừng.
 */
export class TwoHandZoomTracker {
  private state: TwoHandZoomState = 'idle';
  private intentSinceMs = 0;
  private intentDir: 1 | -1 | 0 = 0;
  private spanAtIntent = 0;
  private lastSpan = 0;
  private spanDebt = 1;
  private poseMissFrames = 0;
  private spanFilter = new OneEuroFilter(3.0, 8, 1.5, 12);

  get current(): TwoHandZoomState {
    return this.state;
  }

  update(
    spanRaw: number,
    bothOpen: boolean,
    nowMs: number,
    depthSpanFactor = 1,
  ): TwoHandZoomUpdate {
    if (!bothOpen) {
      // Vòng 50 (cửa 2): tư thế mở nhỡ 1 khung (nhiễu phân loại / tay mất
      // dấu thoáng qua) → giữ nguyên trạng thái, không zoom khung này.
      this.poseMissFrames += 1;
      if (this.poseMissFrames < HAND_ZOOM_POSE_GRACE_FRAMES) {
        return { state: this.state, factor: 1, spanRatio: 1, debt: this.spanDebt };
      }
      this.reset();
      return { state: 'idle', factor: 1, spanRatio: 1, debt: 1 };
    }
    this.poseMissFrames = 0;
    if (!(spanRaw > 0)) {
      this.reset();
      return { state: 'idle', factor: 1, spanRatio: 1, debt: 1 };
    }
    // V56-fix (đòn 4a-1): bù phối cảnh — span đo gồm dang tay thật + phóng
    // to do tay tiến/lùi. Chia span cho hệ số chiều sâu (panel tính từ
    // depthLogRatio) TRƯỚC mọi tính toán: spanAtIntent, lastSpan, tỉ lệ và
    // nợ spanDebt đều trên thang đã bù, nên đẩy/kéo thuần cho tỉ lệ ≈ 1
    // (zoom không vào nhầm) còn dang tay thật vẫn vượt ngưỡng. Hệ số không
    // hữu hạn / ≤ 0 → coi như 1 (không bù).
    const spanFactor =
      Number.isFinite(depthSpanFactor) && depthSpanFactor > 0 ? depthSpanFactor : 1;
    // 13/12/2026 (làn 1): lọc One Euro trên log-span đã bù (xem doc class)
    // — spanAtIntent/lastSpan/nợ đều trên thang đã lọc.
    const span = Math.exp(this.spanFilter.filter(Math.log(spanRaw / spanFactor), nowMs));
    if (this.state === 'idle') {
      this.state = 'intent';
      this.intentSinceMs = nowMs;
      this.intentDir = 0;
      this.spanAtIntent = span;
      this.lastSpan = span;
      this.spanDebt = 1;
      return { state: 'intent', factor: 1, spanRatio: 1, debt: 1 };
    }
    if (this.state === 'intent') {
      const ratio = span / this.spanAtIntent;
      const dir: 1 | -1 = ratio >= 1 ? 1 : -1;
      if (Math.abs(ratio - 1) <= HAND_ZOOM_SPAN_CHANGE) {
        // Span về gần mức bắt đầu → đếm lại từ đầu.
        this.intentSinceMs = nowMs;
        this.lastSpan = span;
        return { state: 'intent', factor: 1, spanRatio: ratio, debt: this.spanDebt };
      }
      if (this.intentDir === 0) {
        // Vòng 50 (cửa 3): hướng ý định lấy từ hướng span ĐẦU TIÊN — chỉ
        // đặt hướng, KHÔNG đếm lại timer/span (sửa bất đối xứng zoom-in:
        // thu nhỏ trước đây bị đếm lại oan vì intentDir khởi tạo = 1).
        this.intentDir = dir;
      } else if (dir !== this.intentDir) {
        // Đổi hướng giữa chừng → đếm lại từ span hiện tại, hướng mới.
        this.intentDir = dir;
        this.intentSinceMs = nowMs;
        this.spanAtIntent = span;
        this.lastSpan = span;
        return { state: 'intent', factor: 1, spanRatio: 1, debt: this.spanDebt };
      }
      this.lastSpan = span;
      if (nowMs - this.intentSinceMs >= HAND_ZOOM_CONFIRM_MS) {
        // Vòng 50 (cửa 3): phần span đã đổi trong lúc chờ xác nhận không
        // bỏ nữa — thành nợ, trả dần qua kẹp ở nhánh zooming (trần ±35%).
        this.state = 'zooming';
        this.spanDebt = clamp(
          span / this.spanAtIntent,
          1 / HAND_ZOOM_DEBT_MAX,
          HAND_ZOOM_DEBT_MAX,
        );
        return { state: 'zooming', factor: 1, spanRatio: ratio, debt: this.spanDebt };
      }
      return { state: 'intent', factor: 1, spanRatio: ratio, debt: this.spanDebt };
    }
    // zooming: hệ số = (span khung này / span khung trước) × nợ, kẹp
    // ±6%/khung; phần chưa trả hết ở lại trong nợ cho khung sau.
    const raw = span / this.lastSpan;
    const dir: 1 | -1 = raw >= 1 ? 1 : -1;
    const spanRatio = span / this.spanAtIntent;
    if (
      dir !== this.intentDir &&
      (Math.abs(raw - 1) > HAND_ZOOM_SPAN_CHANGE ||
        (this.intentDir === 1 && spanRatio < 1) ||
        (this.intentDir === -1 && spanRatio > 1))
    ) {
      // Vòng 50 (cửa 3): đổi hướng lúc đang zoom → HỦY nợ cũ (phần phóng
      // to đang nợ không còn đúng hướng nữa), đổi hướng, vẫn zooming.
      // Chỉ hủy khi đổi hướng THẬT: 1 khung nhảy ngược > 7%, hoặc span
      // đã quay về qua mốc bắt đầu (spanRatio qua 1) — tay giữ yên
      // (raw = 1) hay jitter nhỏ KHÔNG hủy (raw = 1 tính là hướng +1
      // nên thu nhỏ giữ yên từng bị hủy nợ oan sau 1 khung).
      this.spanDebt = 1;
      this.intentDir = dir;
      this.spanAtIntent = span;
    }
    const total = raw * this.spanDebt;
    const factor = clamp(
      total,
      HAND_ZOOM_FRAME_FACTOR_MIN,
      HAND_ZOOM_FRAME_FACTOR_MAX,
    );
    this.spanDebt = clamp(
      total / factor,
      1 / HAND_ZOOM_DEBT_MAX,
      HAND_ZOOM_DEBT_MAX,
    );
    this.lastSpan = span;
    return { state: 'zooming', factor, spanRatio: span / this.spanAtIntent, debt: this.spanDebt };
  }

  reset(): void {
    this.state = 'idle';
    this.intentSinceMs = 0;
    this.intentDir = 0;
    this.spanAtIntent = 0;
    this.lastSpan = 0;
    this.spanDebt = 1;
    this.poseMissFrames = 0;
    this.spanFilter.reset();
  }
}

// ---------------------------------------------------------------------------
// Cầm 2 tay (G9 — lộ trình §2.2): 1 tay nắm (neo) + 1 tay chụm (dẫn).
// ---------------------------------------------------------------------------
export type TwoHandGrabMode = 'single' | 'two-hand' | 'anchor-hold';

export interface TwoHandGrabInput {
  /** Vật đang được tay dẫn cầm (panel đã phát 'grab', chưa buông). */
  holding: boolean;
  /** Tay dẫn có đang chụm (giữ vật) không. */
  guidePinching: boolean;
  /** Tay dẫn có còn trong khung hình không. */
  guidePresent: boolean;
  /** Tay neo có trong khung hình không. */
  anchorPresent: boolean;
  /** Tay neo có đang nắm (tư thế fist) không. */
  anchorFisted: boolean;
  nowMs: number;
}

export interface TwoHandGrabUpdate {
  mode: TwoHandGrabMode;
  /**
   * true = vật phải rơi NGAY (không tay nào giữ, đã qua xác nhận 100 ms
   * khi buông chủ động / 300 ms khi mất dấu). Panel phát 'release' vận
   * tốc 0 (vật đã đứng yên trong lúc neo giữ — không quán tính).
   */
  drop: boolean;
}

/**
 * Tracker cầm 2 tay (thuần, có trạng thái).
 *
 * Nguyên tắc duy nhất quyết định vật có rơi không: VẬT RƠI CHỈ KHI KHÔNG
 * TAY NÀO GIỮ (tay dẫn chụm = giữ; tay neo nắm = giữ). Mọi chuyển đổi
 * khác chỉ đổi chế độ, không rơi:
 * - single + đang cầm + tay neo nắm ổn định ≥ 100 ms → 'two-hand'
 *   (tay dẫn đi chậm + ổn định hơn — panel dùng lọc nặng + kẹp tốc độ
 *   một nửa; xem clampHandDelta speedScale).
 * - 'two-hand' + tay dẫn buông/mất nhưng tay neo còn nắm → 'anchor-hold'
 *   (neo giữ vật tại chỗ, KHÔNG rơi — đúng luật "buông 1 tay vẫn giữ vật
 *   bằng tay còn lại", lộ trình §2.2 G9).
 * - 'two-hand' + tay neo mở/rời nhưng tay dẫn còn chụm → 'single'
 *   (về cầm 1 tay, tay dẫn vẫn giữ vật — KHÔNG rơi).
 * - 'anchor-hold' + tay dẫn chụm lại → 'two-hand' (cầm tiếp, không cần
 *   grab mới — vật vẫn đang được giữ).
 * - 'anchor-hold' + tay neo mở/rời → rơi (xem xác nhận dưới).
 * - Không tay nào giữ → rơi CÓ XÁC NHẬN: 100 ms khi cả 2 tay còn trong
 *   khung (buông chủ động — cùng ngưỡng HAND_RELEASE_CONFIRM_MS của GĐ1),
 *   300 ms khi có tay mất dấu (chống rơi nhầm do nhiễu/mất dấu thoáng
 *   qua — cùng grace HAND_LOST_GRACE_MS của GĐ1).
 * - Nắm thoáng qua < 100 ms không tính là neo (chống neo nhầm do nhiễu
 *   tư thế — cùng ngưỡng HAND_FIST_CONFIRM_MS của GĐ1).
 * - Không biết tay nào là dẫn/neo (panel tính từ slot) — chỉ nhận cờ.
 * - Rơi luôn với vận tốc 0 (vật đã đứng yên trong lúc neo giữ — không
 *   quán tính; panel phát 'release' vận tốc 0 khi drop = true).
 */
export class TwoHandGrabTracker {
  private mode: TwoHandGrabMode = 'single';
  private fistSinceMs = 0;
  private noHolderSinceMs = 0;
  /** 12/12/2026: tay neo đã nắm sẵn TRƯỚC khi tay dẫn cầm vật (tay nghỉ
   *  trong khung) — không tính là neo chủ động. Panel nuốt 'release' của
   *  tay dẫn khi grabMode khác 'single', nên neo nhầm tay nghỉ làm vật
   *  treo vĩnh viễn dù tay dẫn đã mở buông (user báo vật lơ lửng). Neo
   *  chỉ tính khi nắm BẮT ĐẦU trong lúc đang cầm; nắm sẵn phải mở ra
   *  nắm lại mới thành neo. */
  private anchorPreFisted = false;

  get current(): TwoHandGrabMode {
    return this.mode;
  }

  update(input: TwoHandGrabInput): TwoHandGrabUpdate {
    const nowMs = input.nowMs;
    if (!input.holding && input.anchorPresent && input.anchorFisted) {
      this.anchorPreFisted = true;
    }
    if (!input.anchorPresent || !input.anchorFisted) {
      this.anchorPreFisted = false;
    }
    if (input.anchorPresent && input.anchorFisted && !this.anchorPreFisted) {
      if (this.fistSinceMs === 0) this.fistSinceMs = nowMs;
    } else {
      this.fistSinceMs = 0;
    }
    const anchorStable =
      input.anchorPresent &&
      input.anchorFisted &&
      !this.anchorPreFisted &&
      this.fistSinceMs !== 0 &&
      nowMs - this.fistSinceMs >= HAND_FIST_CONFIRM_MS;
    const guideHolding = input.guidePresent && input.guidePinching;
    const anchorHolding = input.anchorPresent && input.anchorFisted && !this.anchorPreFisted;

    if (this.mode === 'single') {
      if (input.holding && anchorStable) {
        this.mode = 'two-hand';
        return { mode: 'two-hand', drop: false };
      }
      return { mode: 'single', drop: false };
    }

    if (this.mode === 'two-hand') {
      if (guideHolding && anchorHolding) {
        this.noHolderSinceMs = 0;
        return { mode: 'two-hand', drop: false };
      }
      if (anchorHolding) {
        // Tay dẫn buông/mất — tay neo giữ vật tại chỗ.
        this.mode = 'anchor-hold';
        this.noHolderSinceMs = 0;
        return { mode: 'anchor-hold', drop: false };
      }
      if (guideHolding) {
        // Tay neo mở/rời — tay dẫn vẫn giữ vật, về cầm 1 tay.
        this.mode = 'single';
        this.noHolderSinceMs = 0;
        return { mode: 'single', drop: false };
      }
      return this.noHolder(nowMs, input);
    }

    // 'anchor-hold': chỉ tay neo giữ vật.
    if (anchorHolding) {
      if (guideHolding && input.holding) {
        this.mode = 'two-hand';
        this.noHolderSinceMs = 0;
        return { mode: 'two-hand', drop: false };
      }
      this.noHolderSinceMs = 0;
      return { mode: 'anchor-hold', drop: false };
    }
    return this.noHolder(nowMs, input);
  }

  /** Không tay nào giữ: đếm xác nhận rồi mới rơi (xem ghi chú lớp). */
  private noHolder(nowMs: number, input: TwoHandGrabInput): TwoHandGrabUpdate {
    const threshold =
      input.guidePresent && input.anchorPresent
        ? HAND_RELEASE_CONFIRM_MS
        : HAND_LOST_GRACE_MS;
    if (this.noHolderSinceMs === 0) this.noHolderSinceMs = nowMs;
    if (nowMs - this.noHolderSinceMs >= threshold) {
      this.mode = 'single';
      this.noHolderSinceMs = 0;
      return { mode: 'single', drop: true };
    }
    return { mode: this.mode, drop: false };
  }

  reset(): void {
    this.mode = 'single';
    this.fistSinceMs = 0;
    this.noHolderSinceMs = 0;
    this.anchorPreFisted = false;
  }
}

// ---------------------------------------------------------------------------
// GĐ4 (Iron Man) — Mượt mà + máy yếu: nấc degrade cuối (240×180 + 15 Hz).
// Lộ trình: docs/implementation/HAND_ROADMAP_IRONMAN.md §5 (GĐ4), §4.2
// thắng 3 (nấc cuối), §4.3 (ngưỡng 150 ms kéo dài ~2 s).
// Ranh giới GĐ4: CHỈ thêm nấc cuối — ngưỡng cũ 50/100 ms của
// decideHandDegradation KHÔNG đổi (xem doc GĐ4 §2); β One Euro giữ 0
// (không có số đo máy thật nên không tune — xem doc GĐ4 §6).
// ---------------------------------------------------------------------------
/** Trung vị > 150 ms (đã hạ cấp CPU mà vẫn chậm) → nấc cuối 240×180. */
export const HAND_ULTRA_DEGRADE_MEDIAN_MS = 150;
/** Chậm bền bao lâu thì hạ nấc cuối (≈ 2 s, cùng đơn vị với cửa sổ 30 frame ≈ 1 s của nấc CPU). */
export const HAND_ULTRA_DEGRADE_SUSTAIN_MS = 2000;
/** Nấc cuối giới hạn inference 15 Hz (chu kỳ tối thiểu giữa 2 lần detect). */
export const HAND_ULTRA_INFERENCE_INTERVAL_MS = 66;
/** Độ phân giải video của nấc cuối (máy rất yếu). */
export const HAND_ULTRA_RESOLUTION_WIDTH = 240;
export const HAND_ULTRA_RESOLUTION_HEIGHT = 180;

export type HandUltraDegradationAction = 'none' | 'degrade-to-ultra';

export interface HandUltraDegradationDecision {
  action: HandUltraDegradationAction;
  /**
   * Mốc (performance.now) lúc trung vị lần đầu vượt 150 ms trong khi đã hạ
   * cấp CPU; null = chưa chậm (đếm lại từ đầu). Controller giữ giá trị này
   * qua các frame để đo "kéo dài ~2 s".
   */
  slowSinceMs: number | null;
}

/**
 * Quyết định nấc degrade cuối (thuần).
 *
 * - Chưa hạ cấp CPU → 'none' (nấc CPU phải đi trước; median > 150 thì
 *   decideHandDegradation đã trả 'degrade-to-cpu' trước đó).
 * - Đã ở nấc cuối → 'none' (một chiều, không hạ thêm).
 * - Trung vị không phải số / ≤ 150 ms → 'none' + đếm lại từ đầu.
 * - Trung vị > 150 ms: lần đầu → 'none' nhưng bắt đầu đếm (slowSinceMs =
 *   nowMs); duy trì ≥ 2000 ms → 'degrade-to-ultra'.
 *
 * Giới hạn: ngưỡng 150 ms / 2 s là heuristic từ mục tiêu inference ≥ 25 fps
 * (nghiên cứu 26/11/2026); chưa đo trên máy yếu thật — xem doc GĐ4 §5.
 */
export function decideUltraDegradation(
  medianMs: number,
  alreadyCpuDegraded: boolean,
  alreadyUltra: boolean,
  slowSinceMs: number | null,
  nowMs: number,
): HandUltraDegradationDecision {
  if (!alreadyCpuDegraded || alreadyUltra || !Number.isFinite(medianMs)) {
    return { action: 'none', slowSinceMs: null };
  }
  if (medianMs <= HAND_ULTRA_DEGRADE_MEDIAN_MS) {
    return { action: 'none', slowSinceMs: null };
  }
  if (slowSinceMs === null) {
    return { action: 'none', slowSinceMs: nowMs };
  }
  if (nowMs - slowSinceMs >= HAND_ULTRA_DEGRADE_SUSTAIN_MS) {
    return { action: 'degrade-to-ultra', slowSinceMs };
  }
  return { action: 'none', slowSinceMs };
}

/**
 * Vòng 30a (GĐ5a) — Kéo rời bộ phận (pull-apart).
 *
 * Kéo rời = kéo thường vật con đang gắn, khác ở ngưỡng: kéo vật con ra xa
 * vật cha (đo từ điểm tay lúc cầm — pullAnchor, CỐ ĐỊNH suốt lần cầm, không
 * neo lại khi mất tay) đủ xa thì TÁCH; đưa lại gần thì GẮN LẠI. Trễ hai
 * ngưỡng cùng mẫu pinch 0,30/0,45 (Vòng 2): tách 3 cm, gắn lại 1 cm, vùng
 * ý định 6 mm — chống rung tay làm tách/gắn liên tục. Chạm nhanh (tap:
 * giữ < 250 ms và di chuyển < 6 mm) không bao giờ tách.
 *
 * Trạng thái sống trong handGrabRef của App (per-grab), KHÔNG nhét vào
 * HandIntentMachine (mỗi tay một cái — xem thiết kế GĐ5 §3.6). App commit
 * undock tường minh qua handlePhysicalDockInteraction slot 'bench' (kèm
 * assemblyGraph.detach) vì handleUpdateInstanceTransform không xóa
 * attachment và reconcile sẽ kéo vật con về lại cha.
 *
 * Giới hạn: khoảng cách đo theo điểm TAY (không gian ảnh đã map ra bàn),
 * không phải theo vị trí logic của vật — vật con đang gắn không di chuyển
 * theo tay ở tầng logic (chỉ tầng trực quan đi theo tay) nên đo theo vật
 * sẽ luôn ≈ 0 và không bao giờ tách. Gắn lại cần verdict dock từ viewport
 * (checkHandRedock): chỉ lật 'pulled' → 'attached' khi có dock hợp lệ
 * (canRedock = true) — nếu không, vật vẫn là vật độc lập, không tự nhận
 * là đã gắn.
 */

/** Ngưỡng TÁCH: vật con ra xa vật cha ≥ 3 cm → undock (Vòng 30a). */
export const PULL_DETACH_DISTANCE_M = 0.03;
/** Ngưỡng GẮN LẠI: vật con lại gần vật cha < 1 cm (+ verdict dock) → dock. */
export const PULL_REATTACH_DISTANCE_M = 0.01;
/** Ngưỡng Ý ĐỊNH KÉO: ≥ 6 mm → 'pull-intent' (chưa commit gì). */
export const PULL_INTENT_DISTANCE_M = 0.006;
/** Chạm nhanh tối đa: giữ < 250 ms (cùng ngưỡng tap của Vòng 2). */
export const PULL_TAP_MAX_MS = 250;

/**
 * Trạng thái kéo rời của một lần cầm (per-grab, trong handGrabRef):
 * - 'attached': vật con đang gắn vào cha (lúc cầm hoặc sau khi gắn lại).
 * - 'pull-intent': tay đã kéo ra ≥ 6 mm nhưng chưa tới 3 cm — chưa commit.
 * - 'pulled': đã tách (undock đã commit) — vật là vật độc lập.
 * - 'free': lúc cầm vật vốn không gắn vào đâu — không có gì để tách.
 */
export type PullState = 'attached' | 'pull-intent' | 'pulled' | 'free';

/**
 * Khoảng cách 3D (m) giữa điểm tay hiện tại và điểm neo lúc cầm.
 * Dùng cả 3 trục: kéo nhiệt kế LÊN khỏi cốc (trục cao) và kéo cành cây
 * SANG NGANG khỏi bình (trục XZ) đều tính — đo theo 1 trục sẽ bỏ sót
 * một trong hai hướng kéo thật của học sinh.
 */
export function pullDistanceFromAnchor(
  currentHand: BenchPoint,
  anchorHand: BenchPoint,
): number {
  const dx = currentHand.x - anchorHand.x;
  const dz = currentHand.z - anchorHand.z;
  const dh = currentHand.heightM - anchorHand.heightM;
  return Math.sqrt(dx * dx + dz * dz + dh * dh);
}

/**
 * Máy trạng thái kéo rời với trễ hai ngưỡng 3 cm / 1 cm.
 *
 * - 'attached' → 'pull-intent' khi ≥ 6 mm; dưới 6 mm vẫn 'attached'.
 * - 'pull-intent' → 'pulled' khi ≥ 3 cm (App commit undock ngay lúc lật);
 *   về dưới 6 mm thì trở lại 'attached' (chưa tách, không cần commit).
 * - 'pulled' → 'attached' chỉ khi < 1 cm VÀ canRedock = true (viewport đã
 *   xác nhận có dock hợp lệ tại điểm tay — App truyền verdict vào); gần
 *   mà không có dock thì vẫn 'pulled' (vật độc lập, không tự nhận đã gắn).
 * - 'free' không bao giờ đổi (vật vốn không gắn).
 */
export function updatePullState(
  state: PullState,
  distanceM: number,
  canRedock = false,
): PullState {
  if (state === 'attached') {
    return distanceM >= PULL_INTENT_DISTANCE_M ? 'pull-intent' : 'attached';
  }
  if (state === 'pull-intent') {
    if (distanceM >= PULL_DETACH_DISTANCE_M) return 'pulled';
    if (distanceM < PULL_INTENT_DISTANCE_M) return 'attached';
    return 'pull-intent';
  }
  if (state === 'pulled') {
    return distanceM < PULL_REATTACH_DISTANCE_M && canRedock
      ? 'attached'
      : 'pulled';
  }
  return 'free';
}

/**
 * Chạm nhanh (tap) — giữ dưới 250 ms và di chuyển dưới 6 mm — không bao
 * giờ tách vật, dù vật đang gắn. Ngăn tap chọn vật / mở hướng dẫn vô tình
 * làm rơi vật con ra khỏi vật cha.
 */
export function isPullTap(
  grabDurationMs: number,
  maxDistanceM: number,
): boolean {
  return grabDurationMs < PULL_TAP_MAX_MS && maxDistanceM < PULL_INTENT_DISTANCE_M;
}

// ---------------------------------------------------------------------------
// Vòng 30b (GĐ5b) — Xoay vật 2 tay (G8).
// Thiết kế: docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md §2.
// Xoay = quay quanh trục dọc Y qua tâm vật (table yaw, như tay xoay
// 'rotate-y' của chuột). Góc xoay lấy từ vector giữa 2 tay trong mặt
// phẳng ảnh: vặn 2 tay như vô-lăng thì vật xoay theo. Chỉ có toán thuần
// trên landmark đã có (1 atan2 + vài phép số học mỗi khung) — không thêm
// inference; cổng hiệu năng 2 tay GĐ3 áp dụng nguyên vẹn (xoay tự tắt
// cùng 2 tay khi máy yếu).
//
// Dấu chiều (thiết kế §2.2): Δyaw = −Δψ × ROTATE_SIGN, hằng khởi đầu −1
// → Δyaw = +Δψ. Dấu này là ƯỚC LƯỢNG BAN ĐẦU (ảnh camera bị lật ngang
// trên màn hình nhưng landmark là tọa độ ảnh thô, trục y ảnh hướng xuống
// dưới) — PHẢI kiểm bằng tay thật sau merge; nếu ngược thì chỉ đổi dấu
// hằng số này, không đổi kiến trúc (tiền lệ: mirrorHandedness = identity
// ở GĐ3, dấu Z tay ảo ở GĐ1). Test khóa hành vi hiện tại để lần đổi dấu
// (nếu có) là thay đổi có chủ đích, không phải hồi quy lặng lẽ.
//
// Trạng thái sống trong TwoHandRotateTracker (per hand-pair — KHÔNG nhét
// vào HandIntentMachine vốn mỗi tay một cái, theo mẫu TwoHandZoomTracker
// / TwoHandGrabTracker GĐ3). Panel giữ một instance trong stateRef cạnh
// zoom/grab2; panel chỉ gửi delta (App quyết đích xoay).
// ---------------------------------------------------------------------------

/** Vùng chết góc xoay: |Δψ| < 1°/khung → bỏ qua (nhiễu landmark). */
export const HAND_ROTATE_DEADZONE_DEG = 1;
/** Kẹp tốc độ xoay: |Δyaw| ≤ 5°/khung (Vòng 51: nới từ 3° — vặn nhanh 10°/khung
 *  chỉ giao 3° thì mất 70%; ở 30 fps ≈ 150°/s — đủ nhanh để xoay 180° trong ~1,2 s,
 *  đủ chậm để không quay tít). Phần vượt kẹp vẫn vứt, không cộng dồn (khác nợ
 *  dưới vùng chết — xem psiDebtDeg). */
export const HAND_ROTATE_MAX_DEG_PER_FRAME = 5;
/** Xác nhận xoay: cả 2 tay chụm ổn định 100 ms mới vào 'rotating' (cùng bậc fist-confirm GĐ1). */
export const HAND_ROTATE_CONFIRM_MS = 100;
/**
 * Hằng số dấu chiều xoay (thiết kế GĐ5 §2.2): Δyaw = −Δψ × ROTATE_SIGN.
 * Giá trị khởi đầu −1 → Δyaw = +Δψ. CHỈ đổi khi kiểm tay thật chứng minh
 * ngược lại (xem ghi chú đầu mục).
 */
export const HAND_ROTATE_SIGN = -1;
/** Bán kính đích xoay: 2 điểm chụm phải trong 0,20 m quanh tâm vật (cùng bán kính nearest() GĐ1). */
export const HAND_ROTATE_TARGET_RADIUS_M = 0.2;

/**
 * Góc của vector giữa 2 tay trong mặt phẳng ảnh (radian): ψ = atan2(dy, dx)
 * với dx = x_B − x_A, dy = y_B − y_A (tọa độ ảnh chuẩn hoá, y hướng xuống).
 * a, b là landmark 9 của 2 tay (slot A/B ổn định cả phiên theo GĐ3).
 */
export function rotateAngleFromHands(a: Landmark, b: Landmark): number {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/**
 * Đổi Δψ (độ) thành Δyaw (độ) theo công thức thiết kế: Δyaw = −Δψ × ROTATE_SIGN.
 * Tách riêng để test khóa dấu hiện tại (ROTATE_SIGN = −1 → Δyaw = +Δψ).
 */
export function rotateDeltaYawDeg(deltaPsiDeg: number): number {
  return -deltaPsiDeg * HAND_ROTATE_SIGN;
}

/**
 * Khoảng cách 3D có trọng số giữa một điểm tay và tâm vật — cùng công thức
 * nearest() của App (GĐ1 §3.3): cao chỉ tính 0,5× vì trục cao nhiễu hơn X/Z.
 * Dùng cho quyết đích xoay phía App (cả 2 điểm chụm trong 0,20 m quanh tâm
 * vật đang cầm) và trong decideRotateTarget.
 */
export function weightedBenchDistance(
  point: BenchPoint,
  positionM: [number, number, number],
): number {
  const dx = positionM[0] - point.x;
  const dy = (positionM[1] - point.heightM) * 0.5;
  const dz = positionM[2] - point.z;
  return Math.hypot(dx, dy, dz);
}

/** Một ứng viên đích xoay (App map từ SceneInstance sang dạng thuần này). */
export interface RotateTargetCandidate {
  instanceId: string;
  assetId: string;
  positionM: [number, number, number];
  attachedToInstanceId: string | null;
  attachmentSlot: string;
}

/**
 * Quyết đích xoay (thuần — App gọi, panel không biết instanceId).
 * - Đang cầm: cả 2 điểm chụm trong 0,20 m (3D có trọng số) quanh tâm vật
 *   đang cầm → xoay vật đó trên không; 1 điểm xa hơn → không xoay (2 tay
 *   chụm 2 vật khác nhau thì không xoay — thiết kế §2.1). Đang cầm vật con
 *   đang gắn (attachedToInstanceId khác null HOẶC slot khác 'bench') →
 *   không xoay, trả null (V41 A3 + V45 KT-12-S-1 — góc xoay của vật con
 *   bị reconcile nuốt nên không commit xoay độc lập được).
 * - Chưa cầm: vật top-level gần trung điểm 2 điểm chụm nhất trong 0,20 m
 *   → xoay tại chỗ trên bàn. Vật có slot gắn khác 'bench' (kể cả khi
 *   attachedToInstanceId null — rider bàn quang mồ côi) KHÔNG BAO GIỜ là
 *   đích (vật con xoay theo cha qua reconcile; vật trên kệ không thao tác
 *   bằng tay). Hòa < 1 cm → ưu tiên vật của workflow đang làm (cùng luật nearest() GĐ1).
 * Trả về null khi không có đích (App không bắt đầu phiên xoay).
 */
export function decideRotateTarget(
  held: RotateTargetCandidate | null,
  pointA: BenchPoint,
  pointB: BenchPoint,
  candidates: RotateTargetCandidate[],
  workflowAssetIds?: ReadonlySet<string>,
): RotateTargetCandidate | null {
  if (held) {
    // V41 (A3) + V45 (KT-12-S-1): vật con đang gắn (attachedToInstanceId
    // hoặc slot khác 'bench') không xoay được — góc xoay bị reconcile nuốt (handSession.ts:843).
    if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;
    const dA = weightedBenchDistance(pointA, held.positionM);
    const dB = weightedBenchDistance(pointB, held.positionM);
    if (
      dA < HAND_ROTATE_TARGET_RADIUS_M &&
      dB < HAND_ROTATE_TARGET_RADIUS_M
    ) {
      return held;
    }
    return null;
  }
  const mid: BenchPoint = {
    x: (pointA.x + pointB.x) / 2,
    z: (pointA.z + pointB.z) / 2,
    heightM: (pointA.heightM + pointB.heightM) / 2,
  };
  let best: RotateTargetCandidate | null = null;
  let bestD = HAND_ROTATE_TARGET_RADIUS_M;
  for (const c of candidates) {
    if (c.attachedToInstanceId) continue;
    if (c.attachmentSlot !== 'bench') continue; // V45 (KT-12-S-1): bao luôn 'shelf' + rider mồ côi
    const d = weightedBenchDistance(mid, c.positionM);
    if (d > HAND_ROTATE_TARGET_RADIUS_M) continue;
    if (best) {
      const gap = d - bestD;
      if (gap >= 0.01) continue; // rõ ràng xa hơn best → giữ best
      if (gap > -0.01) {
        // Hòa < 1 cm: chỉ đổi khi best không thuộc workflow mà cur thuộc.
        const bestIsWorkflow = workflowAssetIds?.has(best.assetId) ?? false;
        const curIsWorkflow = workflowAssetIds?.has(c.assetId) ?? false;
        if (bestIsWorkflow || !curIsWorkflow) continue;
      }
      // gap <= −0,01: rõ ràng gần hơn → đổi best.
    }
    bestD = d;
    best = c;
  }
  return best;
}

export type TwoHandRotateState = 'idle' | 'rotate-intent' | 'rotating';

export interface TwoHandRotateInput {
  /** Cả 2 tay cùng chụm — Vòng 51 nới sang isGrabPinch (P1, như lối vào cầm
   *  V47: tỉ lệ chụm < 0,30 + ≥ 1 trong 3 ngón giữa/áp út/út xòe + không phải
   *  nắm đấm) thay cho pose 'pinch' cũ (đòi cả 3 ngón xòe — loại chụm thật). */
  bothPinching: boolean;
  /** Góc vector giữa 2 tay ψ (radian, từ rotateAngleFromHands); NaN khi không tính được. */
  psiRad: number;
  nowMs: number;
  /**
   * true = ít nhất 1 tay không còn trong khung hình (MẤT DẤU) → kết thúc
   * sau grace 300 ms (như GĐ1); false = cả 2 tay còn trong khung nhưng 1
   * tay đã mở chụm (BUÔNG CHỦ ĐỘNG) → kết thúc sau xác nhận 100 ms
   * (như release-confirm GĐ1). Thiết kế GĐ5 §2.5.
   */
  handMissing: boolean;
}

export interface TwoHandRotateUpdate {
  state: TwoHandRotateState;
  /**
   * Δyaw của khung này (độ, đã qua vùng chết 1° + kẹp ±5° (Vòng 51: nới từ
   * 3°) + dấu ROTATE_SIGN). 0 khi chưa xoay / đang chờ xác nhận / đang
   * trong cửa sổ kết thúc.
   */
  deltaYawDeg: number;
}

/**
 * Tracker xoay 2 tay (thuần, có trạng thái — theo mẫu TwoHandZoomTracker).
 *
 * - idle → rotate-intent khi cả 2 tay cùng chụm (ghi ψ lúc bắt đầu);
 *   rotate-intent → rotating khi giữ đủ 100 ms (HAND_ROTATE_CONFIRM_MS);
 *   Δψ trong lúc intent tích lũy vào nợ vặn và phát khi vào rotating
 *   (Vòng 59 A1 — mẫu cũ bỏ Δψ lúc intent, vặn chậm mất góc);
 *   chưa đủ 100 ms mà 1 tay mở/mất → về idle ngay (chưa bắt đầu xoay
 *   nên không cần grace; nợ intent bị xóa theo reset).
 * - rotating: mỗi khung tính Δψ = ψ − ψ_prev (chuẩn hoá về [−180°, 180°]
 *   để 2 tay vặn qua đường ±π không nhảy góc); phần vặn dưới vùng chết 1°
 *   TÍCH LŨY vào psiDebtDeg (Vòng 51 — trước đây vứt: vặn chậm 0,5°/khung
 *   mất 100%); đủ ≥ 1° thì phát nợ (kẹp ±5°/khung, phần vượt kẹp vứt, không
 *   dồn — khác nợ zoom spanDebt có trả dần); tích lũy yawAccumDeg
 *   (App dùng để ghi incidentAngleDeg cho SLB/PRM).
 * - rotating + 1 tay ngừng chụm → cửa sổ kết thúc (vẫn báo 'rotating',
 *   delta 0, góc giữ nguyên): buông chủ động → xác nhận 100 ms; mất dấu
 *   → grace 300 ms. Hết cửa sổ → idle (panel phát 'rotate-end', App
 *   commit góc cuối). Chụm lại trong cửa sổ → tiếp tục xoay (neo lại ψ
 *   để không nhảy góc). Không có "quay về": góc giữ nguyên khi dừng.
 */
export class TwoHandRotateTracker {
  private state: TwoHandRotateState = 'idle';
  private intentSinceMs = 0;
  private prevPsiRad = 0;
  private yawAccumDeg = 0;
  private endingSinceMs = 0;
  private endingThresholdMs = 0;
  /**
   * Vòng 51: nợ vặn dưới vùng chết (độ) — tích lũy Δψ chưa đủ 1° để phát
   * (vặn chậm/tinh chỉnh); đủ ≥ 1° thì phát hết nợ (kẹp ±5°), nợ về 0.
   * Phần vượt kẹp vứt, không dồn sang khung sau (phạm vi đóng băng V51).
   * Xóa ở reset() + khi chụm lại trong cửa sổ kết thúc (neo lại ψ).
   */
  private psiDebtDeg = 0;

  get current(): TwoHandRotateState {
    return this.state;
  }

  /** Tổng Δyaw đã tích lũy từ lúc bắt đầu phiên xoay (độ — App ghi incidentAngleDeg từ số này). */
  get yawAccumulatedDeg(): number {
    return this.yawAccumDeg;
  }

  /** Nợ vặn dưới vùng chết hiện tại (độ, có dấu — Vòng 51, để test khóa). */
  get psiDebt(): number {
    return this.psiDebtDeg;
  }

  update(input: TwoHandRotateInput): TwoHandRotateUpdate {
    const { bothPinching, psiRad, nowMs, handMissing } = input;
    const psiOk = bothPinching && Number.isFinite(psiRad);
    if (psiOk) {
      // Chụm lại trong cửa sổ kết thúc → tiếp tục xoay, neo lại ψ.
      // Vòng 51: xóa luôn nợ vặn dưới vùng chết (nợ cũ không còn đúng
      // hướng sau khi tay đã mở ra — phát lại sẽ nhảy góc).
      if (this.state === 'rotating' && this.endingSinceMs !== 0) {
        this.endingSinceMs = 0;
        this.endingThresholdMs = 0;
        this.prevPsiRad = psiRad;
        this.psiDebtDeg = 0;
        return { state: 'rotating', deltaYawDeg: 0 };
      }
      if (this.state === 'idle') {
        this.state = 'rotate-intent';
        this.intentSinceMs = nowMs;
        this.prevPsiRad = psiRad;
        return { state: 'rotate-intent', deltaYawDeg: 0 };
      }
      if (this.state === 'rotate-intent') {
        // Vòng 59 (A1): Δψ trong lúc intent tích lũy vào nợ vặn thay vì
        // bỏ (mẫu cũ ghi đè prevPsiRad và trả 0 — vặn chậm 0,5°/khung mất
        // góc ở khung chuyển intent→rotating, V51 §5 mục 4). Nợ mang sang
        // rotating và phát theo cùng luật vùng chết/kẹp ở dưới ngay khung
        // chuyển trạng thái; intent bị hủy (mở tay/mất dấu) thì reset()
        // xóa nợ, không phát góc nào.
        let dPsiDeg = ((psiRad - this.prevPsiRad) * 180) / Math.PI;
        this.prevPsiRad = psiRad;
        dPsiDeg = ((dPsiDeg + 540) % 360) - 180;
        this.psiDebtDeg += dPsiDeg;
        if (nowMs - this.intentSinceMs < HAND_ROTATE_CONFIRM_MS) {
          return { state: 'rotate-intent', deltaYawDeg: 0 };
        }
        this.state = 'rotating';
        // Rơi xuống khối phát nợ ở dưới: nợ đã gồm Δψ của khung này,
        // không cộng lại.
      } else {
        // rotating: Δψ chuẩn hoá về [−180°, 180°], tích lũy phần dưới vùng
        // chết 1° vào nợ (Vòng 51) thay vì vứt, kẹp ±5°/khung khi phát nợ.
        let dPsiDeg = ((psiRad - this.prevPsiRad) * 180) / Math.PI;
        this.prevPsiRad = psiRad;
        dPsiDeg = ((dPsiDeg + 540) % 360) - 180;
        this.psiDebtDeg += dPsiDeg;
      }
      if (Math.abs(this.psiDebtDeg) < HAND_ROTATE_DEADZONE_DEG) {
        return { state: 'rotating', deltaYawDeg: 0 };
      }
      const toEmitDeg = clamp(
        this.psiDebtDeg,
        -HAND_ROTATE_MAX_DEG_PER_FRAME,
        HAND_ROTATE_MAX_DEG_PER_FRAME,
      );
      this.psiDebtDeg = 0; // phần vượt kẹp vứt, không dồn (phạm vi V51).
      const deltaYawDeg = rotateDeltaYawDeg(toEmitDeg);
      this.yawAccumDeg += deltaYawDeg;
      return { state: 'rotating', deltaYawDeg };
    }
    // Không còn 2 tay cùng chụm.
    if (this.state === 'idle' || this.state === 'rotate-intent') {
      this.reset();
      return { state: 'idle', deltaYawDeg: 0 };
    }
    // rotating + 1 tay ngừng chụm → cửa sổ kết thúc (góc giữ nguyên).
    if (this.endingSinceMs === 0) {
      this.endingSinceMs = nowMs;
      this.endingThresholdMs = handMissing
        ? HAND_LOST_GRACE_MS
        : HAND_RELEASE_CONFIRM_MS;
    }
    if (nowMs - this.endingSinceMs >= this.endingThresholdMs) {
      this.reset();
      return { state: 'idle', deltaYawDeg: 0 };
    }
    return { state: 'rotating', deltaYawDeg: 0 };
  }

  reset(): void {
    this.state = 'idle';
    this.intentSinceMs = 0;
    this.prevPsiRad = 0;
    this.yawAccumDeg = 0;
    this.endingSinceMs = 0;
    this.endingThresholdMs = 0;
    this.psiDebtDeg = 0;
  }
}

// ---------------------------------------------------------------------------
// Vòng 51 — Xoay KHUNG NHÌN 2 tay (thiết kế THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md,
// Phiên 15 §1.2 hàng V51 + Q1–Q9 + NCKH_TAY_XOAY_KHONG_GIAN.md G1–G12).
//
// Cử chỉ: 2 tay cùng mở, 1 tay tiến + 1 tay lùi theo chiều sâu (ngược nhau)
// — tay phải đi tới + tay trái đi lui → quẹo phải (như phím ArrowRight);
// tay trái đi tới + tay phải đi lui → quẹo trái. Tín hiệu: hiệu vi phân
// độ sâu P = d_phải − d_trái, d = ln(s/sRef) từng tay (s THÔ — không từ
// point.z đã lọc/dính kệ, G3/G4). Camera yaw quanh tâm bàn (target goal
// hiện tại), giữ khoảng cách/độ cao, chỉ yaw (không pitch/dolly/quán tính/
// snap-back). Dừng là giữ góc — không quay về (ratchet Q6: thả tay ra rồi
// nắm lại thì quay tiếp từ góc đó, home mới).
//
// Khác twist (xoay VẬT): twist dùng góc ψ trong mặt phẳng ảnh + 2 tay chụm;
// cử chỉ này dùng P theo chiều sâu + 2 tay mở — pose loại trừ nhau, chỉ
// tranh với zoom (cùng cổng 2 tay mở) nên khóa chéo chỉ có 1 cặp
// zoom ↔ viewport-rotate (xem TwoHandGestureArbiter).
// ---------------------------------------------------------------------------

/**
 * Hằng số dấu chiều xoay khung nhìn (thiết kế §2.6, Q1): P > 0 (tay phải
 * tới + tay trái lui) → quẹo phải. Δyaw = −P × SIGN × k — dấu âm vì yaw
 * camera ngược chiều yaw vật nhìn từ trên xuống (rotateCameraOffset:
 * yaw > 0 = ngược chiều kim đồng hồ = ArrowLeft). CHỈ đổi khi M5a đo thấy
 * đa số quẹo ngược (M5a < 80% đúng chiều) — 1 hằng số, không đổi cử chỉ.
 */
export const HAND_VIEWPORT_ROTATE_SIGN = 1;
/**
 * Vùng chết P (thiết kế §2.3, G11): |P| < 0,04 → coi như 0 (không xoay).
 * P₀ = 0 theo Q7 nên |P − P₀| = |P|. 13/12/2026 (làn 1): 0,05 → 0,04 —
 * P đã lọc lúc tay yên σ ≈ 0,009 nên 0,04 vẫn ≈ 4,5σ (đo: lệch bẩm
 * sinh +0,08 tay yên 0/20 vệt quay rác), mà lệch sâu nhỏ P = 0,16
 * không còn bị vùng chết ăn mất 1/3 tín hiệu.
 */
export const HAND_VIEWPORT_ROTATE_DEADZONE = 0.04;
/** Ngưỡng vào (thiết kế §2.3): |P| ≥ 0,12 giữ liên tục cùng dấu mới bắt đầu xoay. Giữ 0,12 (13/12/2026 làn 1): lệch P bẩm sinh khi chưa hiệu chuẩn hồ sơ tay tới ~0,08, hạ ngưỡng vào sẽ quay rác; vào nhanh hơn nhờ lọc P + xác nhận ngắn hơn, không nhờ hạ ngưỡng. */
export const HAND_VIEWPORT_ROTATE_ENTER = 0.12;
/** Ngưỡng ra — hysteresis 2:1 (thiết kế §2.3): |P| < 0,06 → dừng. */
export const HAND_VIEWPORT_ROTATE_EXIT = 0.06;
/**
 * Xác nhận vào (thiết kế §2.3): giữ |signal| ≥ 0,12 cùng dấu ≥ 130 ms.
 * 13/12/2026 (làn 1): 200 → 130 ms — đo trước: P = 0,16 trễ 500 ms,
 * P dâng thật 0→0,25/0,4 s trễ 567 ms mới có delta đầu (lọc P 1 Hz
 * τ ≈ 159 ms + xác nhận 200 ms chồng nhau).
 */
export const HAND_VIEWPORT_ROTATE_CONFIRM_MS = 130;
/** Xác nhận dừng (thiết kế §2.3): |signal| < 0,06 liên tục ≥ 100 ms → dừng. */
export const HAND_VIEWPORT_ROTATE_STOP_MS = 100;
/** Hệ số tốc độ (thiết kế §2.4): ω = 330°/s trên 1 đơn vị P (tính trên |signal| − vùng chết). 12/12/2026 (lệnh user 23:05 11/12, làn D): gấp đôi độ nhạy quay khung nhìn 2 tay (150 → 300). 13/12/2026 (làn 1): 300 → 330 cùng vùng chết 0,04 — P = 0,16 (±5 cm) từ 32 → ~40°/s, P = 0,25 từ 59 → ~69°/s, trần 120°/s giữ nguyên. */
export const HAND_VIEWPORT_ROTATE_K_DEG_PER_S = 330;
/** 24/12 tối tay thật "xoay còn chậm": P điển hình 0,16 chỉ
 * 330×0,12≈40°/s. Gói chức năng vòng 2: ω bão hòa mềm 120·tanh(1000·(|P|−0,04)/120) (P=0,16→~91°/s ≥ ngưỡng B 85, P=0,25→~109°/s không chạm biên ±120° sớm phá chống lật — K tuyến tính 760 đã thử, FAIL lật/grace);
 * ngưỡng vào 0,12 + xác nhận 130 ms GIỮ NGUYÊN (không nới cổng oan). */
export const HAND_VIEWPORT_ROTATE_K_FUNC_DEG_PER_S = 760;
export function handViewportRotateK(): number {
  return handFuncEnabled() ? HAND_VIEWPORT_ROTATE_K_FUNC_DEG_PER_S : HAND_VIEWPORT_ROTATE_K_DEG_PER_S;
}
/** Tốc độ tối đa (thiết kế §2.4, G12): 120°/s — tính theo dt THỰC
 *  (ở 15 fps là 8°/khung, không phải 4°/khung cố định — kẹp theo khung
 *  làm máy yếu xoay chậm một nửa). 12/12/2026 (làn D): gấp đôi trần
 *  60 → 120°/s cùng hệ số K ở trên. */
export const HAND_VIEWPORT_ROTATE_MAX_DEG_PER_S = 120;
/** Trần tốc độ gói chức năng 200°/s (đẩy dứt khoát mới chạm). */
export const HAND_VIEWPORT_ROTATE_MAX_FUNC_DEG_PER_S = 200;
export function handViewportRotateMaxDegPerS(): number {
  return handFuncEnabled() ? HAND_VIEWPORT_ROTATE_MAX_FUNC_DEG_PER_S : HAND_VIEWPORT_ROTATE_MAX_DEG_PER_S;
}
/** Giới hạn góc (thiết kế §3.3, Q2): ±120°/phiên so với home phiên.
 *  Tracker kẹp tích lũy của mình; viewport kẹp lại theo home goal
 *  (xem LabViewport3D handleHandViewportRotate + clampViewportRotateDelta). */
export const HAND_VIEWPORT_ROTATE_MAX_DEG = 120;
/** Điểm bắt đầu suy giảm tốc độ xoay (V56-fix đòn 1, thay kill-switch G12
 *  cũ): median inference > 50 ms trong lúc xoay → xoay CHẬM LẠI theo hệ số
 *  viewportSlowFactor, không dừng phiên; chỉ dừng hẳn khi median vượt cổng
 *  2 tay (HAND_TWO_HANDS_GATE_MEDIAN_MS = 60 ms). */
export const HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS = 50;
/**
 * Bù lệch gốc P (22/12/2026, tay thật báo "chỉ quay được một bên"):
 * chưa có hồ sơ tay valid thì P lúc tay yên lệch tới ~0,08 (số đã ghi
 * ở HAND_VIEWPORT_ROTATE_ENTER) — ngưỡng vào ±0,12 quanh 0 làm chiều
 * ngược lệch cần đẩy/kéo thêm 0,20 mới vào, chiều thuận chỉ cần 0,04:
 * đo ảo P₀=+0,08, biên độ 0,16 → phải quay được, trái không bao giờ
 * confirm. Tracker học mức yên pBaseline lúc idle (2 tay mở + trust +
 * |signal| < ENTER) với tốc độ trượt tối đa 0,06/s — đủ nhanh hội tụ
 * lệch 0,08 trong ~1,3 s tay yên, đủ chậm không nuốt cú đẩy thật
 * (đẩy 0,25 trong 0,4 s chỉ bị gốc đuổi 0,024). Khác P₀-lúc-vào-intent
 * bị Q7 cấm: gốc này học TRƯỚC intent lúc tay yên, đóng băng suốt
 * intent/rotating. Hồ sơ valid thì P₀ vốn ~0, gốc học được ~0, vô hại.
 */
export const HAND_VIEWPORT_ROTATE_BASELINE_SLEW_PER_S = 0.06;
/** Trần |pBaseline| — lệch gốc thật lớn hơn mức này là hồ sơ/tay lạ, không hấp thụ hết. */
export const HAND_VIEWPORT_ROTATE_BASELINE_MAX = 0.15;
/**
 * Học gốc nhanh đầu phiên (22/12/2026 vòng 2, số đo độc lập làn B):
 * slew 0,06/s + cổng đứng yên cứng 0,02 làm nghỉ yên 1 s mới học
 * 0,033/0,08 (chiều ngược biên độ 0,16 chỉ ẢO 67–70%, dưới cổng mô
 * phỏng 80%), hồ sơ nặng (σP=0,05, fps 6–10) cổng đứng yên hiếm thỏa
 * nên nghỉ 5 s gốc mới 0,051/0,08 và tay yên quay oan ẢO 6,3%.
 * Sửa: trong 2,5 s đầu kể từ khung idle đủ điều kiện học đầu tiên
 * VÀ chưa từng xoay thật, slew 0,5/s (nghỉ yên ~1 s gốc hội tụ
 * lệch 0,08); cổng đứng yên nới theo nhiễu ước lượng MAD của P đã
 * lọc (0,02 ở hồ sơ thường — không đổi — tới tối đa 0,08 ở hồ sơ
 * nặng, vẫn dưới ΔP ~0,10/300 ms của cú đẩy chủ đích biên độ 0,16
 * nên không học nhầm lúc đang đẩy); đích học là trung bình P 600 ms
 * để gốc không rung theo nhiễu. Đóng băng suốt intent/rotating giữ
 * nguyên; lần xoay thật đầu tiên kết thúc pha nhanh vĩnh viễn
 * (intent hụt do nhiễu không kết thúc — tracker sống cả phiên
 * panel, reset() không mở lại pha nhanh).
 * Đánh đổi còn lại: giữ tay lệch dưới ngưỡng vào (|signal| < 0,12)
 * đứng yên trong 2,5 s đầu sẽ bị học thành mức yên — không phân biệt
 * được với lệch gốc thật; đẩy dứt khoát qua ngưỡng thì intent đóng
 * băng gốc ngay, không bị hấp thụ.
 */
export const HAND_VIEWPORT_ROTATE_BASELINE_FAST_SLEW_PER_S = 0.5;
export const HAND_VIEWPORT_ROTATE_BASELINE_FAST_WINDOW_MS = 2500;
export const HAND_VIEWPORT_ROTATE_BASELINE_STABLE_MIN = 0.02;
export const HAND_VIEWPORT_ROTATE_BASELINE_STABLE_MAX = 0.08;
/**
 * Hạn khóa lật dấu/dừng chậm (22/12/2026): khóa chỉ mở khi |signal| <
 * EXIT — nếu mức yên lệch hơn EXIT (chưa bù gốc xong) khóa không bao
 * giờ mở, quay chiều kia chết hẳn cả phiên (đo ảo: lật nhanh + P₀=0,08
 * → chiều ngược 0° sau 2 s nghỉ). Sau 1,5 s idle khóa tự hết hạn:
 * luật chống say "dừng trước, vào lại từ đầu" đã thỏa bằng khoảng dừng.
 */
export const HAND_VIEWPORT_ROTATE_LATCH_TIMEOUT_MS = 1500;

/**
 * Hệ số tốc độ xoay theo median inference (V56-fix đòn 1, thuần):
 * k = (60 − median)/(60 − 50) kẹp [0, 1] — median ≤ 50 → 1; 54 → 0,6;
 * 59 → 0,1; ≥ 60 → 0. Median không hữu hạn (chưa có thống kê) → 1.
 * Viết theo 2 hằng GATE/SLOW để ngưỡng dừng luôn bằng ngưỡng cổng 2 tay
 * theo cấu trúc. Tracker nhân k vào ω trước kẹp 120°/s (xem speedScale).
 */
export function viewportSlowFactor(medianMs: number): number {
  if (!Number.isFinite(medianMs)) return 1;
  const spanMs = HAND_TWO_HANDS_GATE_MEDIAN_MS - HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS;
  if (!(spanMs > 0)) return medianMs >= HAND_TWO_HANDS_GATE_MEDIAN_MS ? 0 : 1;
  return clamp((HAND_TWO_HANDS_GATE_MEDIAN_MS - medianMs) / spanMs, 0, 1);
}

export type TwoHandViewportRotateState = 'idle' | 'intent' | 'rotating';

export interface TwoHandViewportRotateInput {
  /**
   * Hiệu vi phân độ sâu P = d_phải − d_trái (d = ln(s/sRef) từng tay,
   * s THÔ từ depthLogRatio — KHÔNG từ point.z đã lọc/dính kệ, G3/G4).
   * NaN khi không tính được (1 tay mất) → coi như mất dấu.
   */
  p: number;
  /** Cả 2 tay đều mở (isZoomOpenPose — ≥ 4/5 ngón xòe, không chụm). */
  bothOpen: boolean;
  /**
   * Chiều sâu cả 2 tay đang tin được (không freezeZ slot nào, G4).
   * false → phiên đang chạy dừng + giữ góc (sau cửa sổ kết thúc).
   */
  trusted: boolean;
  /**
   * true = ít nhất 1 tay không còn trong khung hình (MẤT DẤU) → kết thúc
   * sau grace 300 ms (như GĐ1); false = cả 2 tay còn trong khung nhưng
   * 1 tay đã ngừng mở (BUÔNG CHỦ ĐỘNG) → kết thúc sau xác nhận 100 ms.
   */
  handMissing: boolean;
  /**
   * true = cả 2 tay đều mất (không còn tín hiệu nào) → dừng NGAY, không
   * grace (E2 — fail-safe: không đoán ý định khi không thấy tay).
   */
  bothMissing: boolean;
  /**
   * Khóa chéo zoom/viewport (arbiter): false = cử chỉ kia đã confirm
   * trước → không được vào (về idle). Panel đặt từ arbiter.current.
   */
  allowed: boolean;
  nowMs: number;
  /**
   * Khoảng thời gian thực giữa 2 khung (ms) — ω tính theo dt thực (G12),
   * không giả định 30 fps.
   */
  dtMs: number;
  /**
   * V56-fix (đòn 1): hệ số tốc độ 0..1 (panel truyền viewportSlowFactor(
   * medianMs)) — tracker nhân vào ω trước kẹp 120°/s. Mặc định 1 (mọi
   * caller cũ không đổi hành vi). Nhân TRONG tracker, không nhân delta ở
   * panel — nhân ngoài sẽ làm lệch sổ tích lũy ±120° và cờ atEdge.
   */
  speedScale?: number;
}

export interface TwoHandViewportRotateUpdate {
  state: TwoHandViewportRotateState;
  /**
   * Δyaw của khung này (độ, theo quy ước rotateCameraOffset: > 0 = ngược
   * chiều kim đồng hồ nhìn từ trên xuống = quẹo trái; P > 0 → Δyaw < 0
   * = quẹo phải). 0 khi chưa xoay / đang chờ xác nhận / đang trong cửa
   * sổ kết thúc / đã ở biên.
   */
  deltaYawDeg: number;
  /**
   * Hướng phiên đang xoay: 'right' = quẹo phải (P > 0), 'left' = quẹo
   * trái (P < 0); null khi chưa vào rotating (panel dùng để chọn dòng
   * trạng thái + chip hướng). Giữ nguyên khi đang trong cửa sổ kết thúc.
   */
  dir: 'left' | 'right' | null;
  /**
   * true = góc tích lũy đã chạm biên ±120°/phiên trong khung này (panel
   * hiện hint biên 1 lần/phiên). false = chưa chạm biên.
   */
  atEdge: boolean;
  /**
   * |signal| hiện tại = |P đã lọc| (P₀ = 0 theo Q7 — xem dưới) — arbiter
   * dùng để biết tín hiệu đã về trung tính chưa khi mở khóa.
   */
  signalAbs: number;
}

/**
 * Tracker xoay khung nhìn 2 tay (thuần, có trạng thái — theo mẫu
 * TwoHandZoomTracker / TwoHandRotateTracker).
 *
 * - idle → intent khi 2 tay mở + chiều sâu tin được + được phép (arbiter)
 *   + |P đã lọc| ≥ 0,12 (thiết kế §2.5). Tín hiệu = P đã lọc, P₀ = 0
 *   (Q7 Phiên 15: "P₀ = 0 lúc vào intent, không dùng P lúc vào làm gốc").
 *   KHÔNG ghi P₀ = P lúc vào: P₀ đó sẽ đuổi theo lọc One Euro (lọc còn
 *   đang dâng sau bước nhảy) khiến tín hiệu không bao giờ giữ ≥ 0,12 đủ
 *   lâu — tracker không bao giờ confirm (xem doc V51 §5 mục 1).
 * - intent: |signal| < 0,12 → về idle (thiết kế §6.1: "0,12 chưa đủ
 *   lâu mà rớt → về idle"); đổi dấu trong intent → reset bộ đếm về 0
 *   (không lật chiều giữa chừng); giữ |signal| ≥ 0,12 cùng dấu ≥ 130 ms
 *   (13/12/2026 làn 1: 200 → 130 ms) → rotating.
 * - rotating: mỗi khung tính ω = 330 × (|signal| − 0,04), kẹp 120°/s theo
 *   dt thực; Δyaw = −SIGN × dấu(signal) × ω × dt; tích lũy yawAccumDeg,
 *   kẹp ±120°/phiên (phần vượt biên vứt, không dồn — như twist, khác nợ
 *   zoom). Đổi dấu P trong lúc rotating → DỪNG về idle ngay + khóa tới
 *   khi P về trung tính (13/12/2026 làn 1, flipLatched — không quay
 *   ngược — chống say), TRỪ khi đang ở biên: ở biên thì quay ngược lại
 *   bình thường, không cần về idle (E10 — ở biên khung nhìn đã đứng yên
 *   nên quay ngược không gây ngoặt đột ngột; hòa giải §2.5 với E10).
 *   |signal| < 0,06 liên tục ≥ 100 ms → dừng (giữ góc).
 * - rotating + 1 tay ngừng mở/mất/trust mất → cửa sổ kết thúc (vẫn báo
 *   'rotating', delta 0, góc giữ nguyên): buông chủ động → xác nhận 100 ms;
 *   mất dấu → grace 300 ms. Mở lại/trust lại trong cửa sổ → tiếp tục
 *   (delta 0 khung đó, không nhảy góc — P₀ = 0 nên không cần neo lại mốc).
 *   Hết cửa sổ → idle (panel phát 'viewport-rotate-end'). Không có "quay
 *   về": góc giữ nguyên.
 * - 2 tay đều mất → idle ngay, không grace (E2). Khóa chéo (allowed=false)
 *   → idle ngay (zoom đã confirm trước).
 * - P đi qua One Euro RIÊNG trên P ĐÃ TRỪ, không lọc từng d rồi mới trừ
 *   (G3 — lọc riêng từng d sẽ méo P khi 2 tay chuyển động với vận tốc
 *   khác nhau, đúng trường hợp đẩy/kéo). 13/12/2026 (làn 1): lọc thích
 *   ứng theo tốc độ đẩy/kéo (minCutoff 1,6 Hz, β 1,2, dCutoff 1,5 Hz,
 *   trần 5 Hz) thay cho 1,0 Hz β = 0 cố định — đo trước: lọc cố định
 *   τ ≈ 159 ms làm P = 0,16 mất ~300 ms mới qua ngưỡng vào; β mở lọc
 *   khi đẩy thật, tay yên cutoff ~1,9 Hz nên σ P đã lọc vẫn ≈ 0,009.
 * - KHÔNG có ramp-up/ramp-down riêng trong tracker (thiết kế §2.4 đề xuất):
 *   vòng camera-goal damp λ = 10 sẵn có của viewport đã làm mượt onset/
 *   offset; nếu tay thật thấy giật ở đầu/cuối thì bổ sung ramp ở vòng sau
 *   (xem doc V51 §5 mục 2).
 */
export class TwoHandViewportRotateTracker {
  private state: TwoHandViewportRotateState = 'idle';
  private pFilter = new OneEuroFilter(2.0, 1.6, 1.8, 6); // vòng 2: lọc P nhanh hơn cắt delta đầu, enter/confirm giữ nguyên
  private intentSinceMs = 0;
  // V56-fix (đòn 3): grace intent — intent sống qua 1 khung tụt (tín hiệu
  // < ENTER hoặc mất pose/trust thoáng qua); khung tụt thứ 2 liên tiếp mới
  // về idle. intentHeldMs = thời gian đã giữ ≥ ENTER tích lũy (đóng băng
  // qua khung tụt, không đếm lại từ 0); confirm khi held ≥ CONFIRM_MS. Cùng lớp
  // sửa zoom đã có từ V50 (HAND_ZOOM_POSE_GRACE_FRAMES = 2).
  private intentMissFrames = 0;
  private intentHeldMs = 0;
  private intentLastMs = 0;
  private intentSign: 1 | -1 | 0 = 0;
  private sessionSign: 1 | -1 | 0 = 0;
  private yawAccumDeg = 0;
  private stopSinceMs = 0;
  private endingSinceMs = 0;
  private endingThresholdMs = 0;
  // V56-fix (P2-02): khóa sau dừng hẳn vì máy chậm — true từ lúc Panel
  // gọi latchSlowStop() tới khi thấy |P đã lọc| < EXIT (trung tính thật).
  private slowStopLatched = false;
  // 13/12/2026 (làn 1): khóa sau dừng vì đổi dấu P — lọc P nhanh hơn +
  // xác nhận 130 ms làm phiên chiều ngược vào lại trong ~250 ms (đo:
  // 11,5° ngược chiều trong 400 ms đầu sau lật dấu), phá luật chống say
  // "dừng trước, vào lại từ đầu". Khóa tới khi P về trung tính
  // |signal| < EXIT mới cho vào intent lại (ratchet: về giữa rồi đẩy
  // chiều kia). reset() thường không xóa khóa (cùng lý do slowStop).
  private flipLatched = false;
  // 22/12/2026: mức yên của P học lúc idle (xem hằng BASELINE ở trên)
  // + mốc bắt đầu khóa lật/dừng chậm để khóa có hạn giờ.
  private pBaseline = 0;
  private latchSinceMs = 0;
  // Pha học gốc nhanh đầu phiên (vòng 2 22/12): mốc khung idle đủ
  // điều kiện học đầu tiên; done khi hết cửa sổ 2,5 s hoặc intent
  // đầu tiên xuất hiện. reset() không xóa (không mở lại pha nhanh).
  private baselineFastStartMs: number | null = null;
  private baselineFastDone = false;
  // Lịch sử P đã lọc ~900 ms để xét "P đang đứng yên" + ước lượng
  // nhiễu (MAD hiệu liên khung) trước khi học gốc: học trong lúc
  // đang đẩy/kéo sẽ đuổi theo tín hiệu và ăn mất chiều ngược (đo ảo
  // 22/12: nghỉ 1 s rồi đẩy ngược biên độ 0,16 không bao giờ confirm
  // vì gốc đuổi theo ramp).
  private pHist: Array<{ t: number; p: number }> = [];

  get current(): TwoHandViewportRotateState {
    return this.state;
  }

  /** Tổng Δyaw đã tích lũy từ lúc bắt đầu phiên xoay (độ, đã kẹp ±120°). */
  get yawAccumulatedDeg(): number {
    return this.yawAccumDeg;
  }

  /** Mức yên P đã học (22/12/2026 — để test khóa hội tụ lệch gốc). */
  get baselineP(): number {
    return this.pBaseline;
  }

  update(input: TwoHandViewportRotateInput): TwoHandViewportRotateUpdate {
    const { p, bothOpen, trusted, handMissing, bothMissing, allowed, nowMs, dtMs, speedScale } =
      input;
    // E2: cả 2 tay đều mất → dừng ngay, không grace.
    if (bothMissing) {
      this.reset();
      // E2: không còn tay = không còn tín hiệu — khóa dừng hẳn hết ý
      // nghĩa (phiên sau vào intent từ đầu như thường).
      this.slowStopLatched = false;
      this.flipLatched = false;
      this.latchSinceMs = 0;
      return { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs: 0 };
    }
    // Khóa chéo: zoom đã confirm trước → về idle, không được vào.
    if (!allowed) {
      this.reset();
      // V56-fix (đòn 4b): signalAbs phải sống sót qua reset để arbiter xét
      // thách thức chiếm khóa — P là tín hiệu tức thời nên |P| khung này là
      // tín hiệu thách thức thật (reset vừa xóa lọc nên lọc trả chính p).
      // Trạng thái vẫn idle, delta 0 — không vào được khi đang bị khóa.
      const lockedSignalAbs = Number.isFinite(p)
        ? Math.abs(this.pFilter.filter(p, nowMs))
        : 0;
      return {
        state: 'idle',
        deltaYawDeg: 0,
        dir: null,
        atEdge: false,
        signalAbs: lockedSignalAbs,
      };
    }
    // Lọc P (One Euro trên P đã trừ — G3) mỗi khung có P hữu hạn; P NaN
    // (1 tay mất) thì giữ mốc lọc cũ, tín hiệu coi như không có.
    // Tín hiệu = P đã lọc, KHÔNG trừ P₀ — Q7 chốt P₀ = 0 lúc vào intent
    // (không dùng P lúc vào làm gốc). Đặt P₀ = P lúc vào sẽ làm P₀ đuổi
    // theo lọc One Euro (lọc còn đang dâng sau bước nhảy) khiến tín hiệu
    // không bao giờ giữ ≥ 0,12 đủ lâu — tracker không bao giờ confirm
    // (đã kiểm chứng bằng harness: bước P 0 → 0,2 dao động idle↔intent
    // mãi). Xem doc V51 §5 mục 1.
    const pF = Number.isFinite(p) ? this.pFilter.filter(p, nowMs) : NaN;
    if (Number.isFinite(pF)) {
      this.pHist.push({ t: nowMs, p: pF });
      while (this.pHist.length > 0 && nowMs - (this.pHist[0]?.t ?? nowMs) > 900) {
        this.pHist.shift();
      }
    }
    // 22/12/2026: tín hiệu trừ mức yên đã học lúc idle (pBaseline) —
    // không phải P₀-lúc-vào-intent của Q7: gốc học trước intent, đóng
    // băng suốt intent/rotating nên không đuổi theo lọc lúc đang đẩy.
    let signal = Number.isFinite(pF) ? pF - this.pBaseline : NaN;
    let signalAbs = Number.isFinite(signal) ? Math.abs(signal) : 0;

    if (this.state === 'idle') {
      // Học mức yên: chỉ lúc idle + 2 tay mở + trust + chưa chạm
      // ngưỡng vào + P đứng yên so với ~300 ms trước (đang đẩy/kéo
      // chủ đích thì P đổi ~0,10/300 ms, cổng này chặn gốc đuổi theo
      // ramp). Ngưỡng đứng yên nới theo nhiễu MAD ước lượng từ lịch
      // sử P (hồ sơ thường giữ 0,02 như cũ, hồ sơ nặng tới 0,07).
      // Pha nhanh đầu phiên (chưa xoay thật, 2,5 s đầu) slew
      // 0,36/s, sau đó 0,06/s; đích học là trung bình P 600 ms.
      const learnEligible =
        bothOpen &&
        trusted &&
        Number.isFinite(pF) &&
        signalAbs < HAND_VIEWPORT_ROTATE_ENTER;
      if (learnEligible && !this.baselineFastDone && this.baselineFastStartMs === null) {
        this.baselineFastStartMs = nowMs;
      }
      if (
        this.baselineFastStartMs !== null &&
        nowMs - this.baselineFastStartMs > HAND_VIEWPORT_ROTATE_BASELINE_FAST_WINDOW_MS
      ) {
        this.baselineFastDone = true;
      }
      // Mẫu gần nhất cách đây ≥300 ms (duyệt ngược: tuổi nhỏ nhất ≥300).
      let pRef300: { t: number; p: number } | undefined;
      for (let i = this.pHist.length - 1; i >= 0; i -= 1) {
        if (nowMs - this.pHist[i].t >= 300) {
          pRef300 = this.pHist[i];
          break;
        }
      }
      let stableThr = HAND_VIEWPORT_ROTATE_BASELINE_STABLE_MIN;
      if (this.pHist.length >= 4) {
        const diffs: number[] = [];
        for (let i = 1; i < this.pHist.length; i += 1) {
          diffs.push(this.pHist[i].p - this.pHist[i - 1].p);
        }
        const sorted = [...diffs].sort((a, b) => a - b);
        const med = sorted[Math.floor(sorted.length / 2)];
        const absDev = diffs.map((d) => Math.abs(d - med)).sort((a, b) => a - b);
        const madSigma = 1.4826 * absDev[Math.floor(absDev.length / 2)];
        stableThr = clamp(
          3.0 * madSigma,
          HAND_VIEWPORT_ROTATE_BASELINE_STABLE_MIN,
          HAND_VIEWPORT_ROTATE_BASELINE_STABLE_MAX,
        );
      }
      const pStable =
        Number.isFinite(pF) &&
        pRef300 !== undefined &&
        Math.abs(pF - pRef300.p) < stableThr;
      if (learnEligible && pStable) {
        const recent = this.pHist.filter((h) => nowMs - h.t <= 600);
        const pMean =
          recent.length > 0
            ? recent.reduce((s, h) => s + h.p, 0) / recent.length
            : pF;
        const slewPerS = this.baselineFastDone
          ? HAND_VIEWPORT_ROTATE_BASELINE_SLEW_PER_S
          : HAND_VIEWPORT_ROTATE_BASELINE_FAST_SLEW_PER_S;
        // Kẹp dt 167 ms (~6 fps): máy nặng suy luận thưa không bị
        // giảm tốc học; vắng mặt dài hơn thì lịch sử/cổng đứng yên chặn.
        const maxMove = (slewPerS * clamp(dtMs, 0, 167)) / 1000;
        this.pBaseline = clamp(
          this.pBaseline + clamp(pMean - this.pBaseline, -maxMove, maxMove),
          -HAND_VIEWPORT_ROTATE_BASELINE_MAX,
          HAND_VIEWPORT_ROTATE_BASELINE_MAX,
        );
        signal = pF - this.pBaseline;
        signalAbs = Math.abs(signal);
      }
      // V56-fix (P2-02, master chốt KHÓA 15:36): sau dừng hẳn vì máy
      // chậm (median > 60), không vào intent lại tới khi tín hiệu về
      // trung tính |P đã lọc| < EXIT (0,06) — chặn chu kỳ confirm→dừng
      // ~230 ms khi máy còn chậm (góc luôn 0° nhưng đếm/HUD/event
      // churn mỗi chu kỳ). P NaN (mất tay) không mở khóa: phải thấy P
      // trung tính thật mới mở.
      if (this.slowStopLatched || this.flipLatched) {
        if (this.latchSinceMs === 0) this.latchSinceMs = nowMs;
        if (
          (Number.isFinite(signal) && signalAbs < HAND_VIEWPORT_ROTATE_EXIT) ||
          nowMs - this.latchSinceMs >= HAND_VIEWPORT_ROTATE_LATCH_TIMEOUT_MS
        ) {
          this.slowStopLatched = false;
          this.flipLatched = false;
          this.latchSinceMs = 0;
        } else {
          return { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
        }
      }
      if (!bothOpen || !trusted || !Number.isFinite(pF)) {
        return { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
      }
      // Vào intent CHỈ khi |P| ≥ 0,12 (thiết kế §2.5: "2 tay mở + |P| ≥
      // 0,12 cùng dấu") — không vào intent lúc tay đang yên (P ≈ 0).
      if (signalAbs < HAND_VIEWPORT_ROTATE_ENTER) {
        return { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
      }
      this.state = 'intent';
      this.intentSinceMs = nowMs;
      this.intentMissFrames = 0;
      this.intentHeldMs = 0;
      this.intentLastMs = nowMs;
      this.intentSign = signal > 0 ? 1 : -1;
      this.stopSinceMs = 0;
      return { state: 'intent', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
    }

    if (this.state === 'intent') {
      // V56-fix (đòn 3): khung tốt = mở + trust + hữu hạn + |P| ≥ ENTER +
      // cùng dấu → held += dt (kẹp dt ≤ 100 ms như ω), confirm khi
      // held ≥ CONFIRM_MS. Khung tụt (mất pose/trust thoáng qua hoặc |P| <
      // ENTER) → miss += 1, held đóng băng; miss ≥ 2 liên tiếp → idle.
      // Đổi dấu → held = 0, ở lại intent.
      const goodFrame =
        bothOpen && trusted && Number.isFinite(pF) && signalAbs >= HAND_VIEWPORT_ROTATE_ENTER;
      if (!goodFrame) {
        this.intentMissFrames += 1;
        this.intentLastMs = nowMs;
        if (this.intentMissFrames >= 2) {
          this.reset();
          return { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
        }
        return { state: 'intent', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
      }
      const sgn: 1 | -1 = signal > 0 ? 1 : -1;
      if (sgn !== this.intentSign) {
        // Đổi dấu trong intent → đếm lại từ 0 (không lật chiều giữa
        // chừng — chiều phiên lấy từ dấu mới, vẫn ở lại intent).
        this.intentSign = sgn;
        this.intentSinceMs = nowMs;
        this.intentHeldMs = 0;
        this.intentMissFrames = 0;
        this.intentLastMs = nowMs;
        return { state: 'intent', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
      }
      this.intentMissFrames = 0;
      this.intentHeldMs += clamp(nowMs - this.intentLastMs, 0, 100);
      this.intentLastMs = nowMs;
      if (this.intentHeldMs >= HAND_VIEWPORT_ROTATE_CONFIRM_MS) {
        this.state = 'rotating';
        // Xoay thật đầu tiên kết thúc pha học gốc nhanh (vòng 2
        // 22/12). Intent hụt do nhiễu nặng + lệch gốc (signal vượt
        // ngưỡng thoáng qua lúc tay yên) KHÔNG kết thúc pha nhanh —
        // học vẫn đóng băng suốt intent, chỉ tiếp tục khi về idle
        // trong cửa sổ 2,5 s.
        this.baselineFastDone = true;
        this.sessionSign = this.intentSign;
        this.yawAccumDeg = 0;
        this.stopSinceMs = 0;
        this.endingSinceMs = 0;
        this.endingThresholdMs = 0;
        return {
          state: 'rotating',
          deltaYawDeg: 0,
          dir: this.sessionSign > 0 ? 'right' : 'left',
          atEdge: false,
          signalAbs,
        };
      }
      return { state: 'intent', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
    }

    // rotating.
    const dir: 'left' | 'right' = this.sessionSign > 0 ? 'right' : 'left';
    const atEdge = Math.abs(this.yawAccumDeg) >= HAND_VIEWPORT_ROTATE_MAX_DEG;
    if (!bothOpen || !trusted || !Number.isFinite(pF)) {
      // Cửa sổ kết thúc (góc giữ nguyên, delta 0): buông chủ động 100 ms,
      // mất dấu 300 ms. Hết cửa sổ → idle.
      if (this.endingSinceMs === 0) {
        this.endingSinceMs = nowMs;
        this.endingThresholdMs = handMissing
          ? HAND_LOST_GRACE_MS
          : HAND_RELEASE_CONFIRM_MS;
      }
      if (nowMs - this.endingSinceMs >= this.endingThresholdMs) {
        this.reset();
        return { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
      }
      return { state: 'rotating', deltaYawDeg: 0, dir, atEdge, signalAbs };
    }
    // Mở lại/trust lại trong cửa sổ → tiếp tục (delta 0 khung này, không
    // nhảy góc — P₀ = 0 nên không cần neo lại mốc; tín hiệu = P đã lọc).
    if (this.endingSinceMs !== 0) {
      this.endingSinceMs = 0;
      this.endingThresholdMs = 0;
      return { state: 'rotating', deltaYawDeg: 0, dir, atEdge, signalAbs };
    }
    // Đổi dấu P trong lúc rotating.
    if (
      this.sessionSign !== 0 &&
      Math.sign(signal) !== this.sessionSign &&
      signalAbs >= HAND_VIEWPORT_ROTATE_EXIT
    ) {
      if (atEdge) {
        // E10: đang ở biên thì quay ngược lại bình thường, không cần về idle.
        this.sessionSign = (this.sessionSign * -1) as 1 | -1;
        this.stopSinceMs = 0;
      } else {
        // §2.5: không quay ngược ngay — dừng về idle, vào lại từ đầu.
        // 13/12/2026 (làn 1): khóa flipLatched tới khi P về trung tính
        // mới cho vào lại (xem khai báo field) — reset() không xóa khóa.
        this.reset();
        this.flipLatched = true;
        this.latchSinceMs = nowMs;
        return { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
      }
    }
    // Dưới ngưỡng ra → đếm dừng 100 ms rồi idle (giữ góc).
    if (signalAbs < HAND_VIEWPORT_ROTATE_EXIT) {
      if (this.stopSinceMs === 0) this.stopSinceMs = nowMs;
      if (nowMs - this.stopSinceMs >= HAND_VIEWPORT_ROTATE_STOP_MS) {
        this.reset();
        return { state: 'idle', deltaYawDeg: 0, dir: null, atEdge: false, signalAbs };
      }
      return { state: 'rotating', deltaYawDeg: 0, dir, atEdge, signalAbs };
    }
    this.stopSinceMs = 0;
    // Tốc độ tỉ lệ với độ lệch vượt vùng chết, kẹp 120°/s theo dt thực (G12).
    // dt kẹp tối đa 100 ms: sau khoảng mất tay, dt đo được có thể tới 300 ms
    // (hết grace) — không kẹp thì 1 khung phát tới 18°, nhảy góc.
    // V56-fix (đòn 1): nhân hệ số suy giảm máy chậm vào ω TRƯỚC kẹp
    // 120°/s — máy median 54 ms (k = 0,6) quay chậm lại thay vì bị giết
    // phiên như kill-switch G12 cũ.
    const excess = Math.max(0, signalAbs - HAND_VIEWPORT_ROTATE_DEADZONE);
    const omegaRaw = handFuncEnabled()
      ? 120 * Math.tanh((1000 * excess) / 120)
      : handViewportRotateK() * excess;
    const omegaDegPerS = Math.min(
      omegaRaw * clamp(speedScale ?? 1, 0, 1),
      handViewportRotateMaxDegPerS(),
    );
    const dtS = Math.min(Math.max(1, dtMs), 100) / 1000;
    const rawDelta =
      -HAND_VIEWPORT_ROTATE_SIGN * Math.sign(signal) * omegaDegPerS * dtS;
    // Kẹp tích lũy ±120°/phiên — phần vượt biên vứt, không dồn (như twist).
    const nextAccum = clamp(
      this.yawAccumDeg + rawDelta,
      -HAND_VIEWPORT_ROTATE_MAX_DEG,
      HAND_VIEWPORT_ROTATE_MAX_DEG,
    );
    const applied = nextAccum - this.yawAccumDeg;
    this.yawAccumDeg = nextAccum;
    return {
      state: 'rotating',
      deltaYawDeg: applied,
      dir: this.sessionSign > 0 ? 'right' : 'left',
      atEdge: Math.abs(this.yawAccumDeg) >= HAND_VIEWPORT_ROTATE_MAX_DEG,
      signalAbs,
    };
  }

  reset(): void {
    this.state = 'idle';
    this.pFilter.reset();
    this.intentSinceMs = 0;
    this.intentMissFrames = 0;
    this.intentHeldMs = 0;
    this.intentLastMs = 0;
    this.intentSign = 0;
    this.sessionSign = 0;
    this.yawAccumDeg = 0;
    this.stopSinceMs = 0;
    this.endingSinceMs = 0;
    this.endingThresholdMs = 0;
  }

  /**
   * V56-fix (P2-02): dừng hẳn vì máy chậm (median > 60) — Panel gọi
   * thay reset() ở nhánh dừng hẳn: reset như thường + khóa intent tới
   * khi |P đã lọc| < EXIT. reset() thường cố ý KHÔNG xóa khóa này:
   * nhánh khóa chéo reset mỗi khung khi bị khóa chéo, xóa khóa ở đó
   * sẽ làm khóa dừng hẳn tan ngay khi zoom giữ khóa. Khóa chỉ mở khi
   * thấy P trung tính thật (nhánh idle trong update) hoặc cả 2 tay
   * đều mất (E2).
   */
  latchSlowStop(): void {
    this.reset();
    this.slowStopLatched = true;
  }
}

// ---------------------------------------------------------------------------
// Khóa chéo zoom ↔ xoay khung nhìn (Vòng 51, thiết kế §3.5 + NCKH G5).
//
// Hai cử chỉ cùng cổng vào (2 tay mở + không cầm vật) nên phải có luật khóa:
// - Tracker nào CONFIRM trước (đủ thời gian xác nhận giữ hướng) thì khóa: tracker kia
//   bị reset về idle và không được vào lại cho tới khi cả 2 tay về trạng
//   thái trung tính (cả 2 tín hiệu dưới ngưỡng ra, hoặc 1 tay rời khung
//   rồi quay lại).
// - Nếu cả 2 confirm CÙNG KHUNG (hiếm): zoom thắng — zoom là cử chỉ cũ,
//   học sinh đã quen (GĐ3); xoay khung nhìn là cử chỉ mới, nhường khi hòa.
// - Trong lúc một cử chỉ đang rotating/zooming, cử chỉ kia không được chen
//   ngang dù tín hiệu của nó mạnh hơn — phải đợi phiên hiện tại kết thúc hẳn.
//
// Lưu ý G5.1 (đã kiểm chứng bằng code thật, không tin mù thiết kế): đồng hồ
// xác nhận của zoom KHÔNG chạy từ lúc 2 tay vừa mở — nó reset khi
// |spanRatio − 1| ≤ HAND_ZOOM_SPAN_CHANGE (TwoHandZoomTracker, nhánh
// intent), tức chạy từ lúc span vượt ngưỡng; đồng hồ viewport-rotate
// cũng chạy từ lúc |signal| vượt 0,12. 13/12/2026 (làn 1): zoom xác
// nhận 120 ms, quay 130 ms — vẫn đối xứng, luật "confirm trước thì
// khóa" + so độ mạnh giữ nguyên. Twist không tranh với 2 cử chỉ này
// (pose chụm vs mở loại trừ nhau) nên không nằm trong arbiter.
// ---------------------------------------------------------------------------

export type TwoHandGestureLock = 'zoom' | 'viewport' | null;

/**
 * V56-fix (đòn 4a): chuẩn hoá độ mạnh lúc lấy khóa — độ mạnh chiều sâu =
 * |P|/0,20 (0,20 = đẩy/kéo rõ), độ mạnh dang tay = |spanRatio đã bù − 1|/
 * 0,30 (0,30 = dang chủ đích). So độ mạnh dùng đúng thông tin tại thời
 * điểm quyết định (lọc P trễ ~150 ms nên ngưỡng cứng |P| ≥ 0,20 thua cử
 * chỉ hỗn hợp — xem thiết kế V56-fix §5).
 */
export const HAND_VIEWPORT_PRIORITY_P = 0.2;
export const HAND_ZOOM_PRIORITY_SPAN = 0.3;
/**
 * V56-fix (đòn 4b — hunk riêng, chỉ áp khi dự trữ chunk còn cho phép sau
 * đo thật bước 5): thách thức chiếm khóa khi độ mạnh của nó ≥ độ mạnh
 * người giữ + 0,1, bền 300 ms liên tục.
 */
export const HAND_PRIORITY_PREEMPT_MARGIN = 0.1;
export const HAND_PRIORITY_PREEMPT_MS = 300;

export interface TwoHandGestureArbiterInput {
  zoomState: 'idle' | 'intent' | 'zooming';
  viewportState: 'idle' | 'intent' | 'rotating';
  /** Zoom vừa chuyển sang 'zooming' trong khung này. */
  zoomJustConfirmed: boolean;
  /** Viewport-rotate vừa chuyển sang 'rotating' trong khung này. */
  viewportJustConfirmed: boolean;
  /** |spanRatio − 1| của zoom (0 khi idle) — dưới 0,10 là trung tính. */
  zoomSignal: number;
  /** |P| của viewport-rotate (0 khi idle) — dưới 0,06 là trung tính. */
  viewportSignal: number;
  /** Cả 2 tay còn trong khung hình. */
  handsPresent: boolean;
  /**
   * V56-fix (đòn 4a): |P| tối thiểu để chiều sâu được ưu tiên khi so độ
   * mạnh — panel truyền 0,12 khi hồ sơ tay valid, 0,20 khi chưa có hồ sơ
   * (P còn lệch bẩm sinh nên ưu tiên chiều sâu phải chặt hơn). Mặc định
   * HAND_VIEWPORT_ROTATE_ENTER.
   */
  depthPriorityMinSignal?: number;
  /** V56-fix (đòn 4b): mốc thời gian khung này — cần cho bền 300 ms chiếm khóa. Không truyền → không chiếm khóa (caller cũ giữ hành vi cũ). */
  nowMs?: number;
}

export interface TwoHandGestureArbiterUpdate {
  lock: TwoHandGestureLock;
  /** true = viewport-rotate bị khóa (panel reset tracker của nó, không dispatch delta). */
  viewportLockedOut: boolean;
  /** true = zoom bị khóa (panel reset tracker zoom + không dispatch factor). */
  zoomLockedOut: boolean;
}

export class TwoHandGestureArbiter {
  private lock: TwoHandGestureLock = null;
  // V56-fix (đòn 4b): thách thức chiếm khóa đang chờ bền 300 ms.
  private preemptChallenger: 'zoom' | 'viewport' | null = null;
  private preemptSinceMs = 0;

  get current(): TwoHandGestureLock {
    return this.lock;
  }

  update(input: TwoHandGestureArbiterInput): TwoHandGestureArbiterUpdate {
    const {
      zoomState,
      viewportState,
      zoomJustConfirmed,
      viewportJustConfirmed,
      zoomSignal,
      viewportSignal,
      handsPresent,
      depthPriorityMinSignal,
      nowMs,
    } = input;
    let viewportLockedOut = false;
    let zoomLockedOut = false;
    // V56-fix (đòn 4a): so độ mạnh lúc lấy khóa. Chiều sâu thắng khi mạnh
    // hơn dang tay VÀ |P| qua cổng depthPriorityMinSignal; ngược lại zoom
    // thắng như cũ (hòa độ mạnh → zoom thắng, cử chỉ cũ).
    const depthMinSignal = Number.isFinite(depthPriorityMinSignal)
      ? (depthPriorityMinSignal as number)
      : HAND_VIEWPORT_ROTATE_ENTER;
    const depthStrength =
      (Number.isFinite(viewportSignal) && viewportSignal > 0 ? viewportSignal : 0) /
      HAND_VIEWPORT_PRIORITY_P;
    const zoomStrength =
      (Number.isFinite(zoomSignal) && zoomSignal > 0 ? zoomSignal : 0) /
      HAND_ZOOM_PRIORITY_SPAN;
    const depthWins =
      depthStrength > zoomStrength && viewportSignal >= depthMinSignal;
    if (this.lock === null) {
      this.preemptChallenger = null;
      if (zoomJustConfirmed && viewportJustConfirmed) {
        // Hòa cùng khung: so độ mạnh (trước V56-fix zoom thắng cứng).
        if (depthWins) {
          this.lock = 'viewport';
          zoomLockedOut = true;
        } else {
          this.lock = 'zoom';
          viewportLockedOut = true;
        }
      } else if (zoomJustConfirmed) {
        // Zoom vừa confirm mà viewport đang intent: chiều sâu mạnh hơn và
        // qua cổng thì khóa viewport, zoom nhường (trước đây khóa zoom
        // không xét viewport đang intent).
        if (viewportState === 'intent' && depthWins) {
          this.lock = 'viewport';
          zoomLockedOut = true;
        } else {
          this.lock = 'zoom';
        }
      } else if (viewportJustConfirmed) {
        this.lock = 'viewport';
        zoomLockedOut = true;
      }
    } else {
      // V56-fix (đòn 4b): chiếm khóa — thách thức mạnh hơn người giữ ít
      // nhất HAND_PRIORITY_PREEMPT_MARGIN, bền HAND_PRIORITY_PREEMPT_MS
      // liên tục → khóa chuyển. Chiều sâu thách thức còn phải qua cổng
      // depthPriorityMinSignal. Không có nowMs → không chiếm khóa.
      const holder = this.lock;
      const challenger: 'zoom' | 'viewport' = holder === 'zoom' ? 'viewport' : 'zoom';
      const challengerStrength = challenger === 'viewport' ? depthStrength : zoomStrength;
      const holderStrength = holder === 'viewport' ? depthStrength : zoomStrength;
      const challengerEligible =
        challenger === 'viewport' ? viewportSignal >= depthMinSignal : zoomSignal > 0;
      if (
        Number.isFinite(nowMs) &&
        challengerEligible &&
        challengerStrength >= holderStrength + HAND_PRIORITY_PREEMPT_MARGIN
      ) {
        const now = nowMs as number;
        if (this.preemptChallenger !== challenger) {
          this.preemptChallenger = challenger;
          this.preemptSinceMs = now;
        } else if (now - this.preemptSinceMs >= HAND_PRIORITY_PREEMPT_MS) {
          this.lock = challenger;
          this.preemptChallenger = null;
          if (challenger === 'viewport') zoomLockedOut = true;
          else viewportLockedOut = true;
        }
      } else {
        this.preemptChallenger = null;
      }
      if (this.lock === 'zoom') {
        if (viewportState !== 'idle') viewportLockedOut = true;
      } else {
        if (zoomState !== 'idle') zoomLockedOut = true;
      }
    }
    // Mở khóa: cử chỉ đang giữ khóa đã kết thúc hẳn (về idle) VÀ cả 2 tín
    // hiệu đã về trung tính (dưới ngưỡng ra), hoặc 1 tay đã rời khung.
    if (this.lock !== null) {
      const lockedIdle =
        this.lock === 'zoom' ? zoomState === 'idle' : viewportState === 'idle';
      const neutral =
        (zoomSignal <= HAND_ZOOM_SPAN_CHANGE &&
          viewportSignal < HAND_VIEWPORT_ROTATE_EXIT) ||
        !handsPresent;
      if (lockedIdle && neutral) {
        this.lock = null;
        this.preemptChallenger = null;
      }
    }
    return { lock: this.lock, viewportLockedOut, zoomLockedOut };
  }

  reset(): void {
    this.lock = null;
    this.preemptChallenger = null;
    this.preemptSinceMs = 0;
  }
}
