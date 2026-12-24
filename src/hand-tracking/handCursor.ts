/**
 * Vòng 53 — Con trỏ-tay→DOM (chế độ riêng, cụm tay; Phiên 15 §1.2 hàng V53,
 * tiêu chí M7 §6; thiết kế NCKH #6 §4 — NCKH_TAY_DIEU_HUONG_KHONG_GIAN.md).
 *
 * Hai chế độ, không nhập nhằng (nguyên tắc 0): BENCH (mặc định — tay cầm
 * vật trên bàn như hiện tại) ↔ CURSOR (tay làm con trỏ bấm nút/panel DOM).
 * Mọi số dưới đây là SỐ KHỞI ĐẦU theo thiết kế NCKH #6 §4.2 — Phiên 15
 * chưa chốt số dwell/nam châm/cử chỉ vào bằng quyết định riêng, nên V53
 * giữ đúng số đề xuất và chỉ đo M7 mới được đổi (ghi rõ trong doc V53 §5).
 *
 * Module này THUẦN (không DOM, không React) để test được như
 * benchPointFromHand: mapper + máy trạng thái chế độ + tracker dwell.
 * Phần DOM (elementFromPoint, el.click(), vẽ con trỏ tím) nằm ở
 * HandCameraPanel — panel gọi các hàm/class ở đây với dữ liệu đã tính.
 */
import { handAgilityEnabled, OneEuroFilter } from './handMath';
import type { Landmark } from './handMath';

/** Dwell (chính): giữ con trỏ trên một nút ≥ 700 ms → click. */
export const HAND_CURSOR_DWELL_MS = 700;
/** Nam châm: trong 24 px quanh tâm nút, con trỏ hút về tâm nút. */
export const HAND_CURSOR_MAGNET_PX = 24;
/** Vùng chết vào: con trỏ không click được trong 12 px ngoài cùng cửa sổ. */
export const HAND_CURSOR_EDGE_DEADZONE_PX = 12;
/** Cử chỉ vào/ra chế độ: 1 tay mở, giữ ở dải trên khung hình ≥ 800 ms. */
export const HAND_CURSOR_ENTRY_HOLD_MS = 800;
/** Dải trên khung hình dùng làm vùng cử chỉ vào/ra (lm9.y < 0,15). */
export const HAND_CURSOR_ENTRY_BAND_Y = 0.15;
/** Mất tay > 2 s trong chế độ con trỏ → về bàn (fail-safe, không kẹt). */
export const HAND_CURSOR_EXIT_LOST_MS = 2000;
/** Kẹp tốc độ con trỏ ~1.500 px/s (tương đương kẹp tay 1,0 m/s). */
export const HAND_CURSOR_MAX_SPEED_PX_S = 1500;
/** Vùng chết quanh mép panel: rời panel rồi thì giữ "đang ở panel đó"
 * thêm 150 ms (hysteresis) rồi mới thôi highlight. */
export const HAND_CURSOR_PANEL_HYSTERESIS_MS = 150;
/** Chụm (phụ): chụm giữ 150 ms trên nút → click ngay, không chờ dwell. */
export const HAND_CURSOR_PINCH_HOLD_MS = 150;
/** Giữ yên lúc vào chế độ: lm9 không trôi quá 0,10 (chuẩn hoá) kể từ lúc
 * bắt đầu giữ — tay lướt qua mép trên thì không tính là giữ. */
export const HAND_CURSOR_ENTRY_STILL_DRIFT = 0.1;

/** Tọa độ màn hình của con trỏ (pixel CSS, gốc góc trên-trái cửa sổ). */
export interface HandScreenPoint {
  x: number;
  y: number;
}

/**
 * Map X/Y ảnh → tọa độ màn hình, dùng TOÀN cửa sổ (không chỉ viewport,
 * vì mục tiêu DOM nằm khắp trang). Dấu (1 − x) là mirror soi gương đã chốt
 * (X bench dùng (0,5 − lm9.x) — cùng chiều mirror).
 * Không dùng benchPointFromHand (nó clamp vào bàn). Không hiệu chuẩn 4 góc
 * ở V53 (theo thiết kế thì lần đầu vào chế độ hiện khung hiệu chuẩn 4 góc
 * để đo biên thực — V53 bỏ qua, map tuyến tính toàn khung hình, ghi
 * follow-up ở doc §5: tay nhỏ/trẻ em có thể không với tới nút góc xa).
 */
export function screenPointFromHand(
  lm9: Landmark | null | undefined,
  viewportWidth: number,
  viewportHeight: number,
): HandScreenPoint | null {
  if (!lm9) return null;
  if (!(viewportWidth > 0) || !(viewportHeight > 0)) return null;
  return {
    x: (1 - lm9.x) * viewportWidth,
    y: lm9.y * viewportHeight,
  };
}

export type HandCursorMode = 'bench' | 'cursor';

/**
 * Máy trạng thái chế độ con trỏ (thuần).
 * - Vào: 1 tay mở, lm9.y < 0,15, giữ yên liên tục ≥ 800 ms, KHÔNG cầm vật,
 *   KHÔNG 2 tay (M7a: 0 lần vào nhầm khi đang cầm vật — tay kia đang cầm
 *   thì tay mở ở dải trên cũng không được vào).
 * - Ra: cùng cử chỉ giữ ở dải trên ≥ 800 ms, hoặc mất tay > 2 s, hoặc
 *   forceExit() (Esc / chip "Về bàn" / tắt camera).
 */
export class HandCursorModeTracker {
  mode: HandCursorMode = 'bench';
  private holdStartMs: number | null = null;
  private holdAnchor: { x: number; y: number } | null = null;
  private lastSeenMs: number | null = null;

  update(input: {
    lm9: Landmark | null;
    poseOpen: boolean;
    holding: boolean;
    twoHands: boolean;
    nowMs: number;
  }): 'enter' | 'exit' | null {
    const { lm9, poseOpen, holding, twoHands, nowMs } = input;
    if (!lm9) {
      // Mất tay: reset giữ; ở chế độ con trỏ thì đếm tới 2 s rồi thoát.
      this.holdStartMs = null;
      this.holdAnchor = null;
      if (this.mode === 'cursor' && this.lastSeenMs !== null) {
        if (nowMs - this.lastSeenMs >= HAND_CURSOR_EXIT_LOST_MS) {
          this.mode = 'bench';
          this.lastSeenMs = null;
          return 'exit';
        }
      }
      return null;
    }
    this.lastSeenMs = nowMs;
    // Cử chỉ vào/ra chỉ tính khi: 1 tay mở, ở dải trên, không cầm, không 2 tay.
    const inBand = lm9.y < HAND_CURSOR_ENTRY_BAND_Y;
    if (!poseOpen || !inBand || holding || twoHands) {
      this.holdStartMs = null;
      this.holdAnchor = null;
      return null;
    }
    if (this.holdStartMs === null || this.holdAnchor === null) {
      this.holdStartMs = nowMs;
      this.holdAnchor = { x: lm9.x, y: lm9.y };
      return null;
    }
    // Giữ yên: trôi quá 0,10 thì tính lại từ đầu (tay lướt qua mép trên).
    const drift = Math.max(Math.abs(lm9.x - this.holdAnchor.x), Math.abs(lm9.y - this.holdAnchor.y));
    if (drift > HAND_CURSOR_ENTRY_STILL_DRIFT) {
      this.holdStartMs = nowMs;
      this.holdAnchor = { x: lm9.x, y: lm9.y };
      return null;
    }
    if (nowMs - this.holdStartMs >= HAND_CURSOR_ENTRY_HOLD_MS) {
      this.holdStartMs = null;
      this.holdAnchor = null;
      if (this.mode === 'bench') {
        this.mode = 'cursor';
        return 'enter';
      }
      this.mode = 'bench';
      return 'exit';
    }
    return null;
  }

  /** Vào chế độ bằng nút DOM (đường vào thứ hai cho người dùng chuột). */
  forceEnter(): void {
    this.mode = 'cursor';
    this.holdStartMs = null;
    this.holdAnchor = null;
  }

  /** Ra chế độ bằng Esc / chip "Về bàn" / tắt camera. */
  forceExit(): void {
    this.mode = 'bench';
    this.holdStartMs = null;
    this.holdAnchor = null;
    this.lastSeenMs = null;
  }

  reset(): void {
    this.forceExit();
  }
}

/**
 * Tracker dwell + chụm-click + nam châm + vùng chết (thuần — nhận target
 * đã tìm bằng elementFromPoint từ panel, không tự chạm DOM).
 * - Dwell: target ổn định ≥ 700 ms → clicked (1 lần; phải rời target rồi
 *   vào lại mới click tiếp — chống click lặp khi tay run giữ nguyên chỗ).
 * - Chụm: pinching giữ ≥ 150 ms trên target → clicked ngay.
 * - Nam châm: trong 24 px quanh tâm target thì con trỏ hiển thị hút về tâm.
 * - Vùng chết: trong 12 px ngoài cùng cửa sổ → không click (progress 0).
 * - Hysteresis mép panel: đổi target rồi quay lại trong 150 ms thì giữ
 *   target cũ (chống highlight nhấp nháy khi tay run ở mép).
 * - Làm mượt: One Euro riêng (minCutoff 1,0 Hz, β = 0) + kẹp tốc độ
 *   1.500 px/s — không dùng lại filter của tay bench.
 */
export class HandCursorDwellTracker {
  // 24/12/2026 (linh hoạt, kiểm định D P1-6): con trỏ panel trước đây
  // 1€ β=0 — t90 ≈433 ms bất kể bước lớn nhỏ, ì hơn tay trên bàn. Nay
  // minCutoff 1,2 Hz + β 0,003/(px/s) (đi 500 px/s → cutoff ≈2,7 Hz,
  // trần 6 Hz) mở lọc theo tốc độ như tay bench; tay yên giữ minCutoff
  // thấp chống rung/click oan. Cờ agility tắt → đúng bộ lọc cũ.
  private filterX = handAgilityEnabled()
    ? new OneEuroFilter(1.2, 0.003, 2.0, 6)
    : new OneEuroFilter(1.0, 0);
  private filterY = handAgilityEnabled()
    ? new OneEuroFilter(1.2, 0.003, 2.0, 6)
    : new OneEuroFilter(1.0, 0);
  // P1-2 vòng 2 (24/12/2026): cờ agility lúc tạo lọc — update() đối
  // chiếu cờ hiện tại, lệch thì tạo lại lọc + reset dwell ngay trong
  // phiên (tắt cờ không cần tải lại trang mới về lọc cũ).
  private agility = handAgilityEnabled();
  private lastMs: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private currentKey: string | null = null;
  private dwellStartMs = 0;
  /** Mốc rời target gần nhất (để tính hysteresis 150 ms) — null = đang ở trên target. */
  private leftAtMs: number | null = null;
  private clickedKey: string | null = null;
  private pinchStartMs: number | null = null;

  update(input: {
    rawX: number;
    rawY: number;
    /** Tên allowlist của nút dưới con trỏ (null = không ở trên nút nào). */
    targetKey: string | null;
    /** Tâm nút dưới con trỏ (px) — null khi không có target. */
    targetCenter: { x: number; y: number } | null;
    pinching: boolean;
    nowMs: number;
    viewportWidth: number;
    viewportHeight: number;
  }): {
    x: number;
    y: number;
    /** Tiến trình dwell 0..1 (1 = sắp click). */
    progress: number;
    /** true đúng 1 khung khi click (dwell đủ hoặc chụm đủ). */
    clicked: boolean;
    targetKey: string | null;
  } {
    const { rawX, rawY, targetKey, targetCenter, pinching, nowMs, viewportWidth, viewportHeight } = input;
    // P1-2 vòng 2: cờ agility đổi giữa phiên → tạo lại lọc con trỏ
    // theo cờ mới + reset trạng thái dwell (không hành vi hỗn hợp).
    const agilityNow = handAgilityEnabled();
    if (this.agility !== agilityNow) {
      this.agility = agilityNow;
      this.filterX = agilityNow
        ? new OneEuroFilter(1.2, 0.003, 2.0, 6)
        : new OneEuroFilter(1.0, 0);
      this.filterY = agilityNow
        ? new OneEuroFilter(1.2, 0.003, 2.0, 6)
        : new OneEuroFilter(1.0, 0);
      this.reset();
    }
    // Làm mượt + kẹp tốc độ (dt thật; khung đầu lấy luôn điểm thô).
    let sx = this.filterX.filter(rawX, nowMs);
    let sy = this.filterY.filter(rawY, nowMs);
    if (this.lastMs !== null) {
      const dtS = Math.max(1, nowMs - this.lastMs) / 1000;
      const maxStep = HAND_CURSOR_MAX_SPEED_PX_S * dtS;
      const dx = sx - this.lastX;
      const dy = sy - this.lastY;
      const d = Math.hypot(dx, dy);
      if (d > maxStep && d > 0) {
        sx = this.lastX + (dx / d) * maxStep;
        sy = this.lastY + (dy / d) * maxStep;
      }
    }
    this.lastMs = nowMs;
    this.lastX = sx;
    this.lastY = sy;

    // Nam châm: trong 24 px quanh tâm target → hiển thị hút về tâm.
    let x = sx;
    let y = sy;
    if (targetCenter && Math.hypot(sx - targetCenter.x, sy - targetCenter.y) <= HAND_CURSOR_MAGNET_PX) {
      x = targetCenter.x;
      y = targetCenter.y;
    }

    // Hysteresis mép panel: rời target rồi quay lại trong 150 ms thì giữ
    // target cũ (dwell không reset — chống highlight nhấp nháy khi tay run
    // ở mép); quá 150 ms thì bỏ target, vào lại tính dwell mới. Sang
    // target khác thì đổi ngay (dwell mới).
    let key = targetKey;
    if (key === this.currentKey) {
      // Ở yên trên target — dwell tiếp tục (kể cả vừa quay lại sau gap).
      this.leftAtMs = null;
    } else if (key === null) {
      if (this.currentKey !== null) {
        if (this.leftAtMs === null) this.leftAtMs = nowMs;
        if (nowMs - this.leftAtMs <= HAND_CURSOR_PANEL_HYSTERESIS_MS) {
          key = this.currentKey; // chưa hết 150 ms — giữ target cũ
        } else {
          this.currentKey = null;
          this.leftAtMs = null;
          this.dwellStartMs = nowMs;
          this.clickedKey = null;
        }
      }
    } else {
      this.currentKey = key;
      this.leftAtMs = null;
      this.dwellStartMs = nowMs;
      this.clickedKey = null;
    }
    // Rời target thì cho phép click lại khi vào lại (xóa chốt click).
    if (key === null) this.clickedKey = null;

    // Vùng chết vào: trong 12 px ngoài cùng cửa sổ → không click.
    const inEdgeDeadzone =
      x < HAND_CURSOR_EDGE_DEADZONE_PX ||
      y < HAND_CURSOR_EDGE_DEADZONE_PX ||
      x > viewportWidth - HAND_CURSOR_EDGE_DEADZONE_PX ||
      y > viewportHeight - HAND_CURSOR_EDGE_DEADZONE_PX;

    let progress = 0;
    let clicked = false;
    if (key !== null && !inEdgeDeadzone && this.clickedKey !== key) {
      progress = Math.min(1, (nowMs - this.dwellStartMs) / HAND_CURSOR_DWELL_MS);
      // Chụm giữ ≥ 150 ms trên target → click ngay, không chờ dwell.
      if (pinching) {
        if (this.pinchStartMs === null) this.pinchStartMs = nowMs;
        if (nowMs - this.pinchStartMs >= HAND_CURSOR_PINCH_HOLD_MS) {
          clicked = true;
        }
      } else {
        this.pinchStartMs = null;
      }
      if (!clicked && progress >= 1) clicked = true;
      if (clicked) {
        this.clickedKey = key;
        this.pinchStartMs = null;
      }
    } else if (key !== null && inEdgeDeadzone) {
      // Vùng chết vào: không tích dwell — ra khỏi mép thì tính lại từ đầu.
      progress = 0;
      this.dwellStartMs = nowMs;
      this.pinchStartMs = null;
    } else if (key !== null && this.clickedKey === key) {
      // Đã click rồi, vẫn giữ trên nút — giữ vòng đầy, không click lặp.
      progress = 1;
      this.pinchStartMs = null;
    } else {
      this.pinchStartMs = null;
      progress = 0;
    }
    return { x, y, progress, clicked, targetKey: key };
  }

  reset(): void {
    this.filterX.reset();
    this.filterY.reset();
    this.lastMs = null;
    this.currentKey = null;
    this.leftAtMs = null;
    this.clickedKey = null;
    this.pinchStartMs = null;
  }
}

/**
 * GĐ1 làn C (14/12/2026) — Cuộn panel bằng tay: chụm-kéo dọc trong vùng
 * panel cuộn được (data-hand-scrollable). Module THUẦN như phần trên:
 * panel (HandCameraPanel, làn tích hợp) tìm vùng cuộn bằng
 * elementFromPoint → closest('[data-hand-scrollable]'), nuôi tracker này,
 * rồi áp scrollDeltaPx vào el.scrollTop (kẹp bằng clampHandScrollTop).
 *
 * Arbitration (không tranh cầm vật/zoom/quay):
 * - Chỉ sống trong chế độ con trỏ DOM (1 tay, không cầm vật — cổng vào
 *   chế độ đã khóa holding/twoHands). Tracker tự từ chối arm khi
 *   holding || twoHands || không có vùng cuộn tại điểm chụm bắt đầu.
 * - Zoom/quay là 2 tay xòe ở chế độ bàn — khác pose + khác chế độ, và
 *   twoHands=true làm tracker không arm.
 * - Kéo dọc > 12 mm (quy đổi px qua pxPerMm do caller cấp — caller biết
 *   bề rộng khung/bàn, module không bịa tỉ lệ vật lí) → bắt đầu cuộn và
 *   HỦY click/dwell: suppressClick=true từ khung vượt ngưỡng tới hết
 *   khung buông chụm, caller phải bỏ qua/reset dwell trong lúc đó.
 * - Chống click sớm: chụm-click phụ bắn ở 150 ms, trước khi kéo chậm
 *   kịp vượt 12 mm. Nên khi tracker đang arm (scrollableId != null)
 *   caller ĐÓNG BĂNG dwell (không nuôi tracker dwell) suốt lúc chụm;
 *   buông mà chưa vượt ngưỡng → tapCompleted=true đúng khung buông,
 *   caller click phần tử clickable tại điểm bắt đầu chụm (tap vẫn
 *   dùng được, kéo thì không click nhầm). Dwell tay xòe không đổi.
 * - Kéo ngang trội hơn dọc mà vượt 12 mm → hủy click nhưng KHÔNG cuộn
 *   (tránh cuộn chéo; lật trang ngang là cử chỉ riêng P1-9, chưa làm).
 * - Chụm giữ yên / kéo ≤ 12 mm rồi buông → không cuộn, không suppress:
 *   dwell/chụm-click trên nút trong panel vẫn hoạt động như cũ.
 * - Parity chuột/phím: không đụng wheel/keyboard/overflow gốc.
 *
 * Số 12 mm là ngưỡng hủy click của lộ trình GĐ1/P1-9 (chưa đo tay thật).
 */
export const HAND_PANEL_SCROLL_CANCEL_MM = 12;

export interface HandPanelScrollInput {
  /** Đang chụm (pinch) ở khung này. */
  pinching: boolean;
  /** Tọa độ con trỏ màn hình (px CSS). */
  x: number;
  y: number;
  /** Tên vùng cuộn dưới con trỏ (data-hand-scrollable), null nếu không có. */
  scrollableId: string | null;
  /** Đang cầm vật (chế độ bàn) — true thì không bao giờ arm. */
  holding: boolean;
  /** Đang có 2 tay (zoom/quay/twist) — true thì không bao giờ arm. */
  twoHands: boolean;
  /** Tỉ lệ px màn hình trên 1 mm tay, caller cấp; ≤ 0 → không arm. */
  pxPerMm: number;
  nowMs: number;
}

export interface HandPanelScrollOutput {
  /** Đang cuộn thật ở khung này (đã vượt 12 mm dọc). */
  scrolling: boolean;
  /** Delta cộng vào scrollTop khung này (kéo lên = cuộn xuống, như chạm). */
  scrollDeltaPx: number;
  /** true → caller hủy click/dwell khung này (kéo đã vượt 12 mm). */
  suppressClick: boolean;
  /** Vùng cuộn đang bị kéo (null khi không arm). */
  scrollableId: string | null;
  /** Khung buông chụm trong vùng cuộn mà chưa kéo vượt 12 mm → tap. */
  tapCompleted: boolean;
}

const SCROLL_IDLE: HandPanelScrollOutput = {
  scrolling: false,
  scrollDeltaPx: 0,
  suppressClick: false,
  scrollableId: null,
  tapCompleted: false,
};

export class HandPanelScrollTracker {
  private armedId: string | null = null;
  private anchorX = 0;
  private anchorY = 0;
  private lastY = 0;
  private cancelled = false;
  private scrolling = false;

  update(input: HandPanelScrollInput): HandPanelScrollOutput {
    const { pinching, x, y, scrollableId, holding, twoHands, pxPerMm } = input;
    if (!pinching) {
      // Khung buông: nếu đã kéo vượt ngưỡng thì vẫn suppress để click
      // lúc buông không bắn; khung sau về idle sạch.
      const wasCancelled = this.cancelled;
      const id = this.armedId;
      this.reset();
      if (wasCancelled) {
        return {
          scrolling: false, scrollDeltaPx: 0, suppressClick: true,
          scrollableId: id, tapCompleted: false,
        };
      }
      return id
        ? { ...SCROLL_IDLE, scrollableId: id, tapCompleted: true }
        : SCROLL_IDLE;
    }
    if (this.armedId === null) {
      // Chỉ arm tại điểm bắt đầu chụm, trong vùng cuộn, 1 tay rảnh.
      if (holding || twoHands || !scrollableId || !(pxPerMm > 0)) {
        return SCROLL_IDLE;
      }
      this.armedId = scrollableId;
      this.anchorX = x;
      this.anchorY = y;
      this.lastY = y;
      this.cancelled = false;
      this.scrolling = false;
      return { ...SCROLL_IDLE, scrollableId: this.armedId };
    }
    // Đang arm: giữ nguyên vùng cuộn gốc dù con trỏ trôi ra ngoài panel.
    const dxMm = (x - this.anchorX) / pxPerMm;
    const dyMm = (y - this.anchorY) / pxPerMm;
    if (!this.cancelled && Math.hypot(dxMm, dyMm) > HAND_PANEL_SCROLL_CANCEL_MM) {
      this.cancelled = true;
      // Chỉ cuộn khi thành phần dọc trội (kéo dọc theo lộ trình).
      this.scrolling = Math.abs(dyMm) >= Math.abs(dxMm);
      // Mốc delta tính từ điểm vượt ngưỡng để panel không nhảy vọt.
      this.lastY = y;
      return {
        scrolling: this.scrolling,
        scrollDeltaPx: 0,
        suppressClick: true,
        scrollableId: this.armedId,
        tapCompleted: false,
      };
    }
    if (this.cancelled && this.scrolling) {
      const delta = -(y - this.lastY);
      this.lastY = y;
      return {
        scrolling: true,
        scrollDeltaPx: delta,
        suppressClick: true,
        scrollableId: this.armedId,
        tapCompleted: false,
      };
    }
    this.lastY = y;
    return {
      scrolling: false,
      scrollDeltaPx: 0,
      suppressClick: this.cancelled,
      scrollableId: this.armedId,
      tapCompleted: false,
    };
  }

  reset(): void {
    this.armedId = null;
    this.cancelled = false;
    this.scrolling = false;
  }
}

/** Kẹp scrollTop vào [0, max] — caller áp sau khi cộng scrollDeltaPx. */
export function clampHandScrollTop(value: number, maxScrollTop: number): number {
  if (!(maxScrollTop > 0)) return 0;
  return Math.min(maxScrollTop, Math.max(0, value));
}
