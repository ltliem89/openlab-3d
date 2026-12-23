/**
 * Iron Man Ngày 6 (21/12/2026) — kính lúp 2 chụm + lật trang +
 * khóa tay chính + cổng ánh sáng, thăng cấp từ nguyên mẫu offline
 * handMagnifierPageLockPrototype.ts vào đường tay thật (sau cờ
 * rollback từng mảnh: tắt cờ = panel chạy đường cũ nguyên vẹn).
 *
 * Luật an toàn (rà tĩnh Ngày 6 RA-TINH-KINH-LUP-KHOA-TAY-2026-12-26):
 * - Kính lúp phân rã giãn-vs-xoay: giãn thắng ≥1,5× mới khóa kính
 *   lúp và chặn twist; xoay thắng nhường twist hiện hữu; hòa/mơ hồ
 *   không đoán (chặn cả hai trong lúc mơ hồ rõ). Zoom khung tay MỞ
 *   loại trừ pose với 2 chụm nên không đâm nhau. Kính lúp là dolly
 *   camera qua đường 'openlab:hand-zoom' sẵn có — vật thật không
 *   đổi cỡ, guard/số đo không đổi theo hệ số lúp, nhãn duy nhất
 *   "kính lúp ×n". Buông/mất dấu: panel dolly trả dần về 1×.
 * - Lật trang chỉ khi chụm bắt đầu trong vùng bảng
 *   ([data-hand-scrollable] ở chế độ con trỏ); kéo ngang >60 mm
 *   trội dọc ≥1,5× mới lật 1 trang/lần chụm, kéo dọc thuộc cuộn
 *   panel hiện hữu, ngoài vùng bảng không bao giờ lật.
 * - Khóa tay chính: chỉ bật khi đã có hồ sơ tay (cỡ nghỉ theo phía)
 *   — chưa hồ sơ thì gán slot như cũ. Tay lệch cỡ >18% / mơ hồ ngang
 *   nhau / tay phía đối diện ở lại một mình bị veto không chiếm slot
 *   nào (P1 kiểm định 21/12); ân hạn mất dấu 800 ms giữ khóa. Ngoại
 *   lệ liên tục (P0 kiểm định 22/12): tay ĐANG giữ khóa mà đẩy sâu
 *   về camera/kéo lui xa dần từng khung (tâm không nhảy, cỡ không
 *   nhảy đột ngột) được tha lệch cỡ tới ±60% — trần cứng 28% cũ veto
 *   chính tay user ở chiều đẩy (~11 cm từ 50 cm) làm quay một bên +
 *   nhấp nháy giật. Tay mới xuất hiện/quay lại sau vắng mặt vẫn theo
 *   trần chọn mới 18% / liên tục 28% như cũ. Đang
 *   cầm vật khóa vẫn chạy: chỉ tay dẫn đang cầm được giữ, slot còn
 *   lại bị khóa để tay bạn không hành động thay.
 *   Đổi người = thu lại hồ sơ tay (recalibrate tường minh), reset
 *   mỗi phiên camera. Không lưu landmark/danh tính.
 * - Cổng ánh sáng đo ĐỘC LẬP với hiệu chuẩn cá nhân (bỏ qua hiệu
 *   chuẩn vẫn đo), chỉ từ chỉ số tổng hợp vô hướng tính tại máy —
 *   không lưu ảnh/landmark. CHỈ CẢNH BÁO 1 gợi ý sửa sáng, không
 *   bao giờ chặn bài (chưa có số sáng-vs-mất-tay tay thật).
 * Mọi tham số là đề xuất lộ trình, chờ số tay thật chốt — đo người
 * dùng ảo chỉ gắn nhãn ẢO, không thay cổng oan ≤1/20, đúng ý ≥16/20.
 */

/** Cờ rollback kính lúp 2 chụm: false = 2 chụm chỉ twist như cũ. */
export const HAND_MAGNIFIER_ENABLED = true;
/** Cờ rollback lật trang: false = vùng bảng chỉ cuộn dọc như cũ. */
export const HAND_PAGE_FLIP_ENABLED = true;
/** Cờ rollback khóa tay chính: false = gán slot theo nhãn như cũ. */
export const HAND_PRIMARY_LOCK_ENABLED = true;
/** Cờ rollback cổng ánh sáng: false = không đo/cảnh báo sáng. */
export const HAND_LIGHT_GATE_ENABLED = true;

// ---------------------------------------------------------------------------
// Điểm mặt bàn (mm) dùng chung
// ---------------------------------------------------------------------------

/** Điểm mặt bàn tính bằng mm (caller quy đổi từ landmark như hiện hữu). */
export interface BenchPointMm {
  x: number;
  y: number;
}

const distMm = (a: BenchPointMm, b: BenchPointMm): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** Chuẩn hóa góc về (-180, 180]. */
export function normalizeAngleDeg(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return a;
}

// ---------------------------------------------------------------------------
// 1. Kính lúp 2 chụm (P1-6)
// ---------------------------------------------------------------------------

export const MAGNIFIER_PARAMS = {
  /** D phải tăng ít nhất 22% so với D₀ mới xét khóa kính lúp. */
  stretchRatioMin: 1.22,
  /** Giữ đủ 200 ms ở vùng giãn thắng mới khóa. */
  holdMs: 200,
  /** Hệ số phóng tối đa của kính lúp. */
  scaleMax: 2.5,
  /** Thành phần thắng phải ≥1,5× thành phần kia, hòa thì không đoán. */
  dominanceRatio: 1.5,
  /** D₀ nhỏ hơn mức này thì hai điểm chụm quá sát, không bắt đầu. */
  minStartDistanceMm: 20,
  /** Đang khóa mà D/D₀ tụt dưới mức này thì mở khóa về 1× (hysteresis). */
  unlockRatio: 1.1,
} as const;

export type TwoPinchIntent =
  | 'none' // chưa đủ điều kiện / chưa phân định
  | 'ambiguous' // giãn và xoay ngang nhau — không đoán
  | 'magnifier' // kính lúp đã khóa
  | 'rotate'; // xoay thắng — thuộc twist hiện hữu của caller

export interface MagnifierFrame {
  intent: TwoPinchIntent;
  /** Hệ số kính lúp hiện tại 1–2,5× (1 khi chưa khóa). */
  scale: number;
  /** D/D₀ hiện tại. */
  stretchRatio: number;
  /**
   * Thành phần giãn max(0, ln(D/D₀)) — CHỈ giãn thật (D>D₀).
   * Khép tay (D<D₀) cho 0: kính lúp không bao giờ khóa khi khép,
   * nên khép không được chặn twist (P1 kiểm định 22/12: trị tuyệt
   * đối cũ làm twist kèm khép tay bị suppress ở giai đoạn đầu).
   */
  stretchComponent: number;
  /** Thành phần xoay |Δgóc nối| tính bằng rad. */
  rotateComponent: number;
  /** Đã giữ ở vùng giãn-thắng được bao lâu (ms), 0 nếu không. */
  stretchHoldMs: number;
}

/**
 * Một phiên 2 chụm. Caller gọi begin() khi cả hai tay vừa chụm
 * (ngữ cảnh: một tay neo/cầm vật, tay kia chụm — caller quyết định
 * ngữ cảnh), update() mỗi khung, end() khi một tay buông.
 */
export class TwoPinchMagnifierSession {
  private d0 = 0;
  private angle0Deg = 0;
  private stretchSinceMs: number | null = null;
  private locked: 'magnifier' | 'rotate' | null = null;
  private active = false;

  /** Bắt đầu phiên; trả false nếu hai điểm chụm quá sát nhau. */
  begin(a: BenchPointMm, b: BenchPointMm): boolean {
    const d = distMm(a, b);
    if (d < MAGNIFIER_PARAMS.minStartDistanceMm) {
      this.active = false;
      return false;
    }
    this.d0 = d;
    this.angle0Deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    this.stretchSinceMs = null;
    this.locked = null;
    this.active = true;
    return true;
  }

  update(
    nowMs: number,
    a: BenchPointMm,
    b: BenchPointMm,
    bothPinching: boolean,
  ): MagnifierFrame {
    if (!this.active || !bothPinching) {
      return {
        intent: 'none', scale: 1, stretchRatio: 1,
        stretchComponent: 0, rotateComponent: 0, stretchHoldMs: 0,
      };
    }
    const d = distMm(a, b);
    const ratio = d / this.d0;
    const angleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    // Chỉ giãn thật mới là tín hiệu kính lúp; khép tay = 0 (xem
    // chú thích stretchComponent) để twist kèm khép không bị chặn.
    const stretch = Math.max(0, Math.log(ratio));
    const rotate =
      (Math.abs(normalizeAngleDeg(angleDeg - this.angle0Deg)) * Math.PI) / 180;

    // Đã khóa ý định thì giữ tới lúc buông (không đổi ý giữa chừng),
    // riêng kính lúp mở khóa khi hai tay khép lại gần D₀ (hysteresis).
    if (this.locked === 'rotate') {
      return {
        intent: 'rotate', scale: 1, stretchRatio: ratio,
        stretchComponent: stretch, rotateComponent: rotate, stretchHoldMs: 0,
      };
    }
    if (this.locked === 'magnifier') {
      if (ratio < MAGNIFIER_PARAMS.unlockRatio) {
        this.locked = null;
        this.stretchSinceMs = null;
        // Rebase D₀ tại điểm khép để lần giãn sau tính từ đây.
        this.d0 = Math.max(d, MAGNIFIER_PARAMS.minStartDistanceMm);
        this.angle0Deg = angleDeg;
        return {
          intent: 'none', scale: 1, stretchRatio: 1,
          stretchComponent: 0, rotateComponent: 0, stretchHoldMs: 0,
        };
      }
      return {
        intent: 'magnifier',
        scale: Math.min(MAGNIFIER_PARAMS.scaleMax, Math.max(1, ratio)),
        stretchRatio: ratio,
        stretchComponent: stretch, rotateComponent: rotate,
        stretchHoldMs: MAGNIFIER_PARAMS.holdMs,
      };
    }

    const stretchWins =
      stretch >= MAGNIFIER_PARAMS.dominanceRatio * rotate && stretch > 0;
    const rotateWins =
      rotate >= MAGNIFIER_PARAMS.dominanceRatio * stretch && rotate > 0;

    if (rotateWins && rotate > 0.15) {
      // Xoay rõ ràng (vượt ~8,6°) và thắng giãn: nhường twist hiện hữu.
      this.locked = 'rotate';
      this.stretchSinceMs = null;
      return {
        intent: 'rotate', scale: 1, stretchRatio: ratio,
        stretchComponent: stretch, rotateComponent: rotate, stretchHoldMs: 0,
      };
    }

    if (stretchWins && ratio >= MAGNIFIER_PARAMS.stretchRatioMin) {
      if (this.stretchSinceMs === null) this.stretchSinceMs = nowMs;
      const held = nowMs - this.stretchSinceMs;
      if (held >= MAGNIFIER_PARAMS.holdMs) {
        this.locked = 'magnifier';
        return {
          intent: 'magnifier',
          scale: Math.min(MAGNIFIER_PARAMS.scaleMax, Math.max(1, ratio)),
          stretchRatio: ratio,
          stretchComponent: stretch, rotateComponent: rotate,
          stretchHoldMs: held,
        };
      }
      return {
        intent: 'none', scale: 1, stretchRatio: ratio,
        stretchComponent: stretch, rotateComponent: rotate,
        stretchHoldMs: held,
      };
    }

    // Chưa đủ giãn, hoặc giãn/xoay mơ hồ: đếm giữ lại từ đầu.
    this.stretchSinceMs = null;
    const ambiguous =
      stretch > 0.05 && rotate > 0.05 && !stretchWins && !rotateWins;
    return {
      intent: ambiguous ? 'ambiguous' : 'none',
      scale: 1, stretchRatio: ratio,
      stretchComponent: stretch, rotateComponent: rotate, stretchHoldMs: 0,
    };
  }

  /** Kết thúc phiên khi một tay buông; kính lúp về 1×. */
  end(): void {
    this.active = false;
    this.locked = null;
    this.stretchSinceMs = null;
  }
}

// ---------------------------------------------------------------------------
// 2. Lật trang kéo ngang (P1-9)
// ---------------------------------------------------------------------------

export const PAGE_FLIP_PARAMS = {
  /** Kéo ngang quá 60 mm mới lật trang. */
  flipDistanceMm: 60,
  /** Ngang phải trội hơn dọc ≥1,5×, không thì là cuộn panel. */
  horizontalDominance: 1.5,
} as const;

export type PageFlipEvent =
  | 'none'
  | 'next' // kéo trái quá ngưỡng
  | 'prev' // kéo phải quá ngưỡng
  | 'scroll' // kéo dọc trội — thuộc cuộn panel hiện hữu
  | 'snap-back'; // buông trước ngưỡng, bật lại không lật

/**
 * Một phiên chụm trong vùng bảng hướng dẫn. Caller chỉ begin() khi
 * điểm chụm nằm trong vùng bảng; ngoài vùng bảng không gọi.
 */
export class PageFlipSession {
  private start: BenchPointMm | null = null;
  private fired = false;
  private scrollLocked = false;

  begin(p: BenchPointMm): void {
    this.start = { ...p };
    this.fired = false;
    this.scrollLocked = false;
  }

  /** Cập nhật khi còn chụm; lật đúng một lần cho mỗi lần chụm. */
  update(p: BenchPointMm): PageFlipEvent {
    if (!this.start || this.fired) return 'none';
    const dx = p.x - this.start.x;
    const dy = p.y - this.start.y;
    if (
      Math.abs(dy) > 12 &&
      Math.abs(dy) >= PAGE_FLIP_PARAMS.horizontalDominance * Math.abs(dx)
    ) {
      this.scrollLocked = true;
      return 'scroll';
    }
    if (this.scrollLocked) return 'scroll';
    if (
      Math.abs(dx) > PAGE_FLIP_PARAMS.flipDistanceMm &&
      Math.abs(dx) >= PAGE_FLIP_PARAMS.horizontalDominance * Math.abs(dy)
    ) {
      this.fired = true;
      return dx < 0 ? 'next' : 'prev';
    }
    return 'none';
  }

  /** Buông tay: chưa lật thì bật lại; đã lật/cuộn thì không thêm sự kiện. */
  release(): PageFlipEvent {
    const wasActive = this.start !== null && !this.fired && !this.scrollLocked;
    this.start = null;
    this.fired = false;
    this.scrollLocked = false;
    return wasActive ? 'snap-back' : 'none';
  }
}

// ---------------------------------------------------------------------------
// 3. Khóa tay chính chống tay lạ lọt khung
// ---------------------------------------------------------------------------

export type Handedness = 'Left' | 'Right';

/** Hồ sơ hiệu chuẩn tay chính: chỉ thuận tay + cỡ bàn tay tham chiếu. */
export interface PrimaryHandProfile {
  handedness: Handedness;
  /** Cỡ bàn tay tham chiếu (đơn vị caller chọn, vd mm trên mặt bàn). */
  palmSizeRef: number;
}

/** Một tay ứng viên trong khung, đã trích số — không landmark thô. */
export interface HandCandidate {
  /** Định danh theo dõi của caller trong phiên (không phải danh tính người). */
  trackId: string;
  handedness: Handedness;
  palmSize: number;
  /**
   * Tâm tay để xét liên tục vị trí. Panel cấp tọa độ chuẩn hóa
   * khung hình ×1000 (KHÔNG phải mm mặt bàn): ngưỡng nhảy 120 =
   * 12% bề ngang khung. Tên trường giữ nguyên vì verify dùng chung.
   */
  centerMm: BenchPointMm;
  /** Độ tin cậy nhận diện 0..1. */
  confidence: number;
}

export const PRIMARY_LOCK_PARAMS = {
  /** Cỡ bàn tay lệch quá ±18% so với tham chiếu thì coi là tay lạ. */
  palmSizeTolerance: 0.18,
  /** Tay chính mất dấu ≤800 ms vẫn giữ khóa, tay lạ không cướp được. */
  lostGraceMs: 800,
  /** Hai ứng viên điểm chênh nhau dưới mức này là mơ hồ, bỏ khung. */
  ambiguityMargin: 0.03,
  /** Ứng viên tin cậy dưới mức này không xét làm tay chính. */
  minConfidence: 0.5,
  /**
   * Cỡ tay đang khóa nhảy quá mức này trong MỘT khung (kèm lệch
   * hiệu chuẩn >18%) thì không còn là liên tục: dấu hiệu trackId
   * bị tái dùng bởi tay bạn đặt gần vị trí cũ. Tay chính tiến gần
   * camera thật thì cỡ tăng dần từng khung, không nhảy một phát.
   */
  continuitySizeJumpMax: 0.12,
  /**
   * Tay đang khóa quay lại sau khoảng vắng: lệch cỡ tối đa còn coi
   * là tay chính tiến/lùi camera (+25% đo ảo) — tay bạn +30% bị
   * veto. Chỉ áp cho liên tục vị trí, không nới cổng chọn mới 18%.
   */
  continuitySizeDeviationMax: 0.28,
  /**
   * P0 kiểm định 22/12: tay ĐANG giữ khóa, hiện diện liên tục từng
   * khung (khoảng cách khung ≤ ân hạn, tâm nhảy ≤120, cỡ nhảy
   * ≤12%/khung) được tha lệch cỡ tới ±60% — đẩy sâu về camera khi
   * xoay khung (+35% ≈ tiến 13 cm từ 50 cm) hoặc kéo lui xa/foreshortening
   * khi vặn núm không còn bị veto cả hai slot. Trần 28% cũ chỉ còn
   * áp khi quay lại sau vắng mặt > ân hạn hoặc cỡ nhảy đột ngột
   * (dấu hiệu tay bạn thay thế), cổng chọn mới vẫn 18%.
   * Đánh đổi còn lại: tay bạn thay thế dần dần với vị trí/cỡ liên
   * tục hoàn hảo trong lúc tay chính rút lui chồng lấp thì khóa
   * không phân biệt được — cùng giới hạn cấu trúc đã có ở trần 28%,
   * chỉ rộng hơn; tay bạn lọt khung kiểu thường (xuất hiện mới,
   * nhảy cỡ, ở lại một mình) vẫn bị veto như cũ.
   */
  continuitySizeDeviationMaxContinuous: 0.6,
} as const;

export interface PrimarySelection {
  /** trackId tay chính được chọn, null nếu không có/mơ hồ/đang giữ khóa chờ. */
  trackId: string | null;
  /** true khi đang trong thời gian ân hạn mất dấu của tay chính cũ. */
  holdingLock: boolean;
  /** Lý do ngắn để chẩn đoán (không hiện cho học sinh). */
  reason:
    | 'locked-continuity'
    | 'matched-calibration'
    | 'holding-grace'
    | 'no-matching-hand'
    | 'ambiguous-candidates';
}

/**
 * Khóa tay chính theo hiệu chuẩn. Không tự đổi người: đổi học sinh
 * phải gọi recalibrate() tường minh (caller gắn với hiệu chuẩn 30 s).
 */
export class PrimaryHandLock {
  private profile: PrimaryHandProfile | null = null;
  private lockedTrackId: string | null = null;
  private lastCenterMm: BenchPointMm | null = null;
  private lastPalmSize: number | null = null;
  private lastAcceptedMs: number | null = null;
  private lostSinceMs: number | null = null;

  recalibrate(profile: PrimaryHandProfile): void {
    this.profile = { ...profile };
    this.lockedTrackId = null;
    this.lastCenterMm = null;
    this.lastPalmSize = null;
    this.lastAcceptedMs = null;
    this.lostSinceMs = null;
  }

  /** Điểm khớp hiệu chuẩn: 0 = khớp tuyệt đối, càng lớn càng lạ. */
  private matchScore(c: HandCandidate): number {
    if (!this.profile) return Number.POSITIVE_INFINITY;
    if (c.handedness !== this.profile.handedness) {
      return Number.POSITIVE_INFINITY;
    }
    if (c.confidence < PRIMARY_LOCK_PARAMS.minConfidence) {
      return Number.POSITIVE_INFINITY;
    }
    const sizeDeviation =
      Math.abs(c.palmSize - this.profile.palmSizeRef) /
      this.profile.palmSizeRef;
    if (sizeDeviation > PRIMARY_LOCK_PARAMS.palmSizeTolerance) {
      return Number.POSITIVE_INFINITY;
    }
    // Liên tục vị trí: nhảy xa bất thường cộng điểm phạt nhẹ (tối đa 0,1).
    let jumpPenalty = 0;
    if (this.lastCenterMm) {
      const jump = distMm(c.centerMm, this.lastCenterMm);
      jumpPenalty = Math.min(0.1, Math.max(0, jump - 120) / 2000);
    }
    return sizeDeviation + jumpPenalty;
  }

  select(nowMs: number, candidates: HandCandidate[]): PrimarySelection {
    if (!this.profile) {
      return { trackId: null, holdingLock: false, reason: 'no-matching-hand' };
    }

    // Tay đang khóa còn trong khung: giữ nguyên theo LIÊN TỤC VỊ TRÍ
    // (tâm không nhảy >120 mm) — cỡ bàn tay trôi do tiến/lùi camera
    // được tha, không veto oan tay chính (đo ảo Ngày 6: +25% cỡ bị
    // veto 100% với luật cỡ cứng). Nhưng nếu một tay cùng phía khác
    // khớp hiệu chuẩn ngang nhau VÀ gần vị trí cũ hơn hẳn tay đang
    // khóa (dấu hiệu trackId bị tái dùng bởi tay bạn) thì mơ hồ:
    // không đoán, bỏ khung.
    const locked = candidates.find((c) => c.trackId === this.lockedTrackId);
    if (locked && this.lastCenterMm) {
      const jump = distMm(locked.centerMm, this.lastCenterMm);
      const rival = candidates
        .filter((c) => c.trackId !== locked.trackId)
        .map((c) => ({ c, score: this.matchScore(c) }))
        .filter((x) => Number.isFinite(x.score))
        .sort((a, b) => a.score - b.score)[0];
      if (
        rival &&
        jump > 120 &&
        distMm(rival.c.centerMm, this.lastCenterMm) < jump - 120
      ) {
        return {
          trackId: null,
          holdingLock: false,
          reason: 'ambiguous-candidates',
        };
      }
      const sizeJump =
        this.lastPalmSize !== null && this.lastPalmSize > 0
          ? Math.abs(locked.palmSize - this.lastPalmSize) / this.lastPalmSize
          : 0;
      // Cỡ nhảy đột ngột chỉ đáng ngờ ở khung liên tiếp; vắng mặt
      // lâu rồi quay lại gần camera thì cỡ khác là tự nhiên, xét
      // theo lệch hiệu chuẩn tối đa của liên tục.
      const consecutive =
        this.lastAcceptedMs !== null &&
        nowMs - this.lastAcceptedMs <= PRIMARY_LOCK_PARAMS.lostGraceMs;
      const sizeDeviation =
        this.profile && this.profile.palmSizeRef > 0
          ? Math.abs(locked.palmSize - this.profile.palmSizeRef) /
            this.profile.palmSizeRef
          : Number.POSITIVE_INFINITY;
      const suddenStranger =
        consecutive &&
        sizeJump > PRIMARY_LOCK_PARAMS.continuitySizeJumpMax &&
        !Number.isFinite(this.matchScore(locked));
      // P0 22/12: đang giữ khóa + liên tục thật từng khung thì tha
      // lệch cỡ sâu hai chiều (đẩy tới/kéo lui) tới trần liên tục;
      // vắng mặt dài hoặc cỡ nhảy đột ngột thì quay về trần 28%.
      const continuousDepthOk =
        consecutive &&
        jump <= 120 &&
        sizeJump <= PRIMARY_LOCK_PARAMS.continuitySizeJumpMax &&
        locked.handedness === this.profile.handedness &&
        locked.confidence >= PRIMARY_LOCK_PARAMS.minConfidence &&
        sizeDeviation <=
          PRIMARY_LOCK_PARAMS.continuitySizeDeviationMaxContinuous;
      const continuityOk =
        jump <= 120 &&
        (sizeDeviation <= PRIMARY_LOCK_PARAMS.continuitySizeDeviationMax ||
          continuousDepthOk);
      if (
        !suddenStranger &&
        (continuityOk || Number.isFinite(this.matchScore(locked)))
      ) {
        this.lastCenterMm = { ...locked.centerMm };
        this.lastPalmSize = locked.palmSize;
        this.lastAcceptedMs = nowMs;
        this.lostSinceMs = null;
        return {
          trackId: locked.trackId,
          holdingLock: false,
          reason: 'locked-continuity',
        };
      }
      // Tay mang trackId đang khóa không còn đáng tin (nhảy vị trí
      // xa + lệch cỡ, hoặc cỡ nhảy đột ngột): mở khóa và chấm điểm
      // lại ngay khung này thay vì ân hạn — tay chính thật (nếu còn
      // trong khung dưới trackId khác do đổi thứ tự mảng) được nhận
      // lại, tay bạn bị veto theo hiệu chuẩn.
      this.lockedTrackId = null;
      this.lostSinceMs = null;
    }

    // Tay chính vừa mất dấu: giữ khóa trong ân hạn, chưa chọn tay mới.
    if (this.lockedTrackId !== null) {
      if (this.lostSinceMs === null) this.lostSinceMs = nowMs;
      if (nowMs - this.lostSinceMs <= PRIMARY_LOCK_PARAMS.lostGraceMs) {
        return { trackId: null, holdingLock: true, reason: 'holding-grace' };
      }
      // Hết ân hạn: mở khóa để tìm lại đúng tay khớp hiệu chuẩn.
      this.lockedTrackId = null;
      this.lostSinceMs = null;
    }

    const scored = candidates
      .map((c) => ({ c, score: this.matchScore(c) }))
      .filter((s) => Number.isFinite(s.score))
      .sort((a, b) => a.score - b.score);

    if (scored.length === 0) {
      return { trackId: null, holdingLock: false, reason: 'no-matching-hand' };
    }
    if (
      scored.length >= 2 &&
      scored[1].score - scored[0].score <
        PRIMARY_LOCK_PARAMS.ambiguityMargin
    ) {
      // Hai tay khớp ngang nhau: không đoán, chờ khung phân định rõ hơn.
      return {
        trackId: null,
        holdingLock: false,
        reason: 'ambiguous-candidates',
      };
    }

    const winner = scored[0].c;
    this.lockedTrackId = winner.trackId;
    this.lastCenterMm = { ...winner.centerMm };
    this.lastPalmSize = winner.palmSize;
    this.lastAcceptedMs = nowMs;
    return {
      trackId: winner.trackId,
      holdingLock: false,
      reason: 'matched-calibration',
    };
  }
}

// ---------------------------------------------------------------------------
// 4. Cổng ánh sáng từ chỉ số tổng hợp (không ảnh, không landmark)
// ---------------------------------------------------------------------------

/** Chỉ số tổng hợp vô hướng do caller tính; module không nhận ảnh. */
export interface LightIndices {
  /** Độ sáng trung bình khung hình 0..1. */
  meanLuma: number;
  /** Tương phản (độ lệch chuẩn sáng) 0..1. */
  contrast: number;
  /** Độ tin cậy nhận diện tay trung bình 0..1. */
  detectionConfidence: number;
}

export const LIGHT_GATE_PARAMS = {
  lumaMin: 0.18,
  lumaMax: 0.85,
  contrastMin: 0.08,
  confidencePass: 0.6,
  confidenceBlock: 0.45,
  /** Khung pass liên tiếp cần đủ để mở cổng. */
  passFramesToOpen: 15,
  /** Hệ số làm mượt EMA cho chỉ số. */
  emaAlpha: 0.25,
} as const;

export type LightVerdict = 'pass' | 'warn' | 'block';
export type LightReason =
  | 'too-dark'
  | 'too-bright'
  | 'low-contrast'
  | 'low-confidence'
  | 'ok';

export interface LightAssessment {
  verdict: LightVerdict;
  reasons: LightReason[];
  /** Điểm tổng hợp 0..1 (chỉ để chẩn đoán, verdict mới là cổng). */
  score: number;
}

/** Đánh giá một bộ chỉ số đã làm mượt. Thuần, không lưu gì. */
export function assessLight(idx: LightIndices): LightAssessment {
  const reasons: LightReason[] = [];
  let verdict: LightVerdict = 'pass';

  if (idx.meanLuma < LIGHT_GATE_PARAMS.lumaMin) {
    reasons.push('too-dark');
    verdict = idx.meanLuma < LIGHT_GATE_PARAMS.lumaMin / 2 ? 'block' : 'warn';
  }
  if (idx.meanLuma > LIGHT_GATE_PARAMS.lumaMax) {
    reasons.push('too-bright');
    if (verdict === 'pass') verdict = 'warn';
  }
  if (idx.contrast < LIGHT_GATE_PARAMS.contrastMin) {
    reasons.push('low-contrast');
    if (verdict === 'pass') verdict = 'warn';
  }
  if (idx.detectionConfidence < LIGHT_GATE_PARAMS.confidenceBlock) {
    reasons.push('low-confidence');
    verdict = 'block';
  } else if (idx.detectionConfidence < LIGHT_GATE_PARAMS.confidencePass) {
    reasons.push('low-confidence');
    if (verdict === 'pass') verdict = 'warn';
  }
  if (reasons.length === 0) reasons.push('ok');

  const lumaScore =
    idx.meanLuma < LIGHT_GATE_PARAMS.lumaMin
      ? idx.meanLuma / LIGHT_GATE_PARAMS.lumaMin
      : idx.meanLuma > LIGHT_GATE_PARAMS.lumaMax
        ? Math.max(0, 1 - (idx.meanLuma - LIGHT_GATE_PARAMS.lumaMax) / 0.15)
        : 1;
  const contrastScore = Math.min(
    1,
    idx.contrast / (LIGHT_GATE_PARAMS.contrastMin * 2),
  );
  const score =
    0.4 * lumaScore + 0.25 * contrastScore + 0.35 * idx.detectionConfidence;

  return { verdict, reasons, score };
}

/**
 * Tracker cổng ánh sáng: chỉ giữ EMA của 3 chỉ số vô hướng + bộ đếm
 * khung — không ảnh, không landmark, không lịch sử dài.
 * Cổng mở khi đủ khung pass liên tiếp; một khung block đóng ngay.
 */
export class LightGateTracker {
  private ema: LightIndices | null = null;
  private consecutivePass = 0;
  private open = false;

  update(idx: LightIndices): LightAssessment & { gateOpen: boolean } {
    const a = LIGHT_GATE_PARAMS.emaAlpha;
    this.ema =
      this.ema === null
        ? { ...idx }
        : {
            meanLuma: this.ema.meanLuma + a * (idx.meanLuma - this.ema.meanLuma),
            contrast: this.ema.contrast + a * (idx.contrast - this.ema.contrast),
            detectionConfidence:
              this.ema.detectionConfidence +
              a * (idx.detectionConfidence - this.ema.detectionConfidence),
          };
    const assessment = assessLight(this.ema);
    if (assessment.verdict === 'pass') {
      this.consecutivePass += 1;
      if (this.consecutivePass >= LIGHT_GATE_PARAMS.passFramesToOpen) {
        this.open = true;
      }
    } else if (assessment.verdict === 'block') {
      this.consecutivePass = 0;
      this.open = false;
    } else {
      // warn: không mở thêm, nhưng cũng không đóng cổng đang mở
      // vì một khung chập chờn (hysteresis chống nhấp nháy).
      this.consecutivePass = 0;
    }
    return { ...assessment, gateOpen: this.open };
  }

  reset(): void {
    this.ema = null;
    this.consecutivePass = 0;
    this.open = false;
  }
}

// ---------------------------------------------------------------------------
// Trọng tài kính lúp ↔ twist + gợi ý cổng sáng (panel dùng)
// ---------------------------------------------------------------------------

export interface TwoPinchArbitration {
  /** true = khung này twist không được nhận bothPinching. */
  suppressTwist: boolean;
  /** true = kính lúp đang khóa, panel dolly theo scale. */
  magnifierActive: boolean;
}

/**
 * Phân xử 1 khung 2 chụm: kính lúp đã khóa hoặc giãn đang thắng rõ
 * (đang chờ giữ 200 ms) → chặn twist để twist không khóa trước;
 * mơ hồ rõ (cả hai thành phần >0,05 mà không bên nào thắng 1,5×)
 * → không đoán, chặn cả hai; xoay thắng / chưa có tín hiệu rõ →
 * nhường twist hiện hữu nguyên vẹn.
 */
export function arbitrateTwoPinch(frame: MagnifierFrame): TwoPinchArbitration {
  if (frame.intent === 'magnifier') {
    return { suppressTwist: true, magnifierActive: true };
  }
  if (frame.intent === 'ambiguous') {
    return { suppressTwist: true, magnifierActive: false };
  }
  // P1 kiểm định 21/12: chỉ chặn twist khi giãn đã rõ (≥10% khoảng
  // cách) và trội xoay — twist kèm giãn tự nhiên <10% không bị trì
  // hoãn/reset nợ góc. Kính lúp vẫn cần giãn ≥22% + giữ 200 ms.
  // P1 kiểm định 22/12: stretchRatio phải >1 (giãn thật) — khép tay
  // không bao giờ chặn twist, kể cả frame dựng ngoài session.
  const stretchPending =
    frame.stretchRatio > 1 &&
    frame.stretchComponent >= Math.log(1.1) &&
    frame.stretchComponent >=
      MAGNIFIER_PARAMS.dominanceRatio * frame.rotateComponent;
  return { suppressTwist: stretchPending, magnifierActive: false };
}


/**
 * Kính lúp có được chạy khung này không (panel dùng, verify đo ảo
 * cùng luật): đang cầm vật thì KHÔNG — 2 chụm lúc đó thuộc twist
 * xoay vật hiện hữu, kính lúp không tranh (P1 kiểm định 21/12).
 */
export function shouldRunMagnifier(input: {
  bothPinching: boolean;
  twoHandsOn: boolean;
  viewportIdle: boolean;
  holding: boolean;
}): boolean {
  return (
    input.bothPinching &&
    input.twoHandsOn &&
    input.viewportIdle &&
    !input.holding
  );
}

/**
 * Quyết định slot sau khóa tay chính (panel dùng, verify đo ảo
 * cùng luật — P1 kiểm định 21/12):
 * - Khóa chọn được tay: slot A = tay được chọn, slot B giữ tay
 *   phía còn lại như cũ.
 * - Khóa không chọn được (tay bạn phía đối diện ở lại một mình,
 *   tay cùng phía lệch cỡ, mơ hồ, ân hạn): KHÔNG slot nào hành
 *   động thay — trừ đang cầm vật thì chỉ tay dẫn (guideSlot) được
 *   giữ để không rơi vật oan, slot còn lại bị khóa.
 */
export function primaryLockSlotDecision(input: {
  selectedTrackId: string | null;
  holding: boolean;
  guideSlot: 'A' | 'B' | null;
}): { useSelectedForA: boolean; keepA: boolean; keepB: boolean } {
  if (input.selectedTrackId !== null) {
    return { useSelectedForA: true, keepA: true, keepB: true };
  }
  if (input.holding && input.guideSlot === 'A') {
    return { useSelectedForA: false, keepA: true, keepB: false };
  }
  if (input.holding && input.guideSlot === 'B') {
    return { useSelectedForA: false, keepA: false, keepB: true };
  }
  return { useSelectedForA: false, keepA: false, keepB: false };
}

// ---------------------------------------------------------------------------
// Kính lúp: hệ số ĐÃ ÁP thật (P1 kiểm định 21/12 — dolly bị kẹp)
// ---------------------------------------------------------------------------

/**
 * Panel chỉ được ghi nhận hệ số kính lúp mà viewport ĐÃ ÁP thật
 * (viewport báo lại appliedFactor qua cùng object detail của sự
 * kiện 'openlab:hand-zoom': kẹp factor 0,9–1,1/khung, kẹp khoảng
 * cách camera, bỏ qua khi vừa orbit chuột). Nhãn ×n và chuỗi trả
 * về 1× đều tính từ hệ số đã áp nên không zoom lố qua điểm gốc
 * khi camera đã sát vật.
 */
export const MAGNIFIER_DOLLY_FACTOR_MIN = 0.9;
export const MAGNIFIER_DOLLY_FACTOR_MAX = 1.1;

/** Factor yêu cầu cho khung này: từ hệ số đã áp tới hệ số đích, kẹp dải viewport. */
export function magnifierRequestFactor(
  appliedScale: number,
  desiredScale: number,
): number {
  if (!(appliedScale > 0) || !(desiredScale > 0)) return 1;
  const raw = desiredScale / appliedScale;
  return Math.min(
    MAGNIFIER_DOLLY_FACTOR_MAX,
    Math.max(MAGNIFIER_DOLLY_FACTOR_MIN, raw),
  );
}

/**
 * Hệ số đã áp sau một khung dolly. appliedFactor undefined = không
 * có viewport nghe sự kiện (giữ hành vi cũ: coi như áp đủ factor
 * yêu cầu); viewport có nghe thì luôn báo số thật, kể cả 1 khi bị
 * bỏ qua/kẹp cứng.
 */
export function magnifierConfirmApplied(
  appliedScale: number,
  requestedFactor: number,
  appliedFactor: number | undefined,
): number {
  const f =
    appliedFactor !== undefined &&
    Number.isFinite(appliedFactor) &&
    appliedFactor > 0
      ? appliedFactor
      : requestedFactor;
  return Math.min(
    MAGNIFIER_PARAMS.scaleMax,
    Math.max(1, appliedScale * f),
  );
}

/**
 * Một bước trả kính lúp về 1×: đích = max(1, đã áp ×0,9). Trả
 * factor yêu cầu; caller dispatch rồi magnifierConfirmApplied.
 * Nếu viewport báo appliedFactor ≈ 1 (chạm kẹp xa / vừa orbit
 * chuột) caller BỎ chuỗi trả về, giữ nguyên khung hiện tại thay
 * vì cố dolly ngược lố qua điểm gốc.
 */
export function magnifierReturnTarget(appliedScale: number): number {
  return Math.max(1, appliedScale * 0.9);
}

/**
 * Khóa i18n gợi ý sửa sáng theo lý do đầu tiên; null khi pass.
 * Cổng chỉ cảnh báo — caller không được chặn bài theo kết quả này.
 */
export function lightWarningI18nKey(
  assessment: LightAssessment,
): string | null {
  if (assessment.verdict === 'pass') return null;
  switch (assessment.reasons[0]) {
    case 'too-dark':
      return 'layout.handLightTooDark';
    case 'too-bright':
      return 'layout.handLightTooBright';
    case 'low-contrast':
      return 'layout.handLightLowContrast';
    case 'low-confidence':
      return 'layout.handLightLowConfidence';
    default:
      return null;
  }
}
