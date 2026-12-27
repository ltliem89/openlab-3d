// ---------------------------------------------------------------------------
// Vòng 32 (KT-01 + A4 gộp) — Phiên tay thuần (hand session).
// Thiết kế: docs/implementation/INTL_VONG32_ROTATE_RACE_DESIGN.md §2.
// Hội đồng AI Phiên 02 quyết định: Vòng 32 = KT-01 (+ A4 gộp).
//
// Vấn đề gốc: handleHandEvent (App.tsx) là closure đọc snapshot
// scene.instances; trong cùng một tick panel phát 'rotate' rồi 'move', cả
// hai đều commit TOÀN BỘ transform qua handleUpdateInstanceTransform —
// nhánh 'rotate' commit yaw mới, nhánh 'move' ngay sau đó commit lại yaw cũ
// từ snapshot, ghi đè yaw mới. dropStep làm điều tương tự suốt vòng rơi:
// khóa inst lúc bắt đầu rơi rồi ghi inst.transform.rotationRad (yaw trước
// lúc buông) mỗi khung rAF — góc cuối mất (A4).
//
// Bất biến (§2.1): mỗi commit logic chỉ viết đúng MỘT trường (vị trí HOẶC
// yaw HOẶC góc tới), đọc trường còn lại từ `prev` của functional setScene
// (nguồn sự thật duy nhất lúc commit) — không bao giờ đọc transform từ
// snapshot closure. Hai commit tách trường giao hoán nên race biến mất theo
// cấu trúc. Vòng rơi thành position-only (rơi không xoay vật) nên A4 biến
// mất theo cấu trúc.
//
// Module này THUẦN: không import React, không import App, không chạm
// API trình duyệt (cửa sổ / tài liệu / bộ nhớ web). Mọi quyết định của
// dropStep nằm ở đây (reducer + hàm patch); App chỉ còn vỏ mỏng: hỏi
// verdict (window round-trip), áp effect, chạy vỏ rAF. Nhờ vậy harness
// tsx import trực tiếp được (KT-06) mà không cần vitest/jest/jsdom.
//
// ĐÍNH CHÍNH THIẾT KẾ (ghi rõ — xem doc INTL_VONG32_KT01_ROTATE_YAW.md §2):
// thiết kế §2.2 để state.drop là ĐƠN TRỊ (một vòng rơi). Code hôm nay cho
// HAI vòng rơi chạy đồng thời: buông vật A rồi nhanh tay cầm + buông vật B
// trong ~270 ms → hai dropStep closure độc lập, mỗi cái rơi vật của mình.
// Đơn trị sẽ làm vật A đóng băng giữa không trung (lơ lửng) khi vật B bắt
// đầu rơi — hồi quy. Nên state dùng `drops: Record<instanceId, drop>`:
// mỗi vật rơi có session riêng, vòng rAF tick tất cả; hành vi đồng thời
// giữ nguyên như hôm nay. stepHandDrop tick TẤT CẢ drop đang chạy trong
// một lần gọi (dt tính riêng theo lastT của từng drop).
// ---------------------------------------------------------------------------

import type { AssetDefinition, SceneInstance } from '../domain/types';
import type { HandEvent } from '../components/hand-tracking/HandCameraPanel';
import type { HandDropVerdictEventDetail } from '../three-runtime/cylinderDropCheck';
import { handRedockLandingYM, toDockSlot } from './handRedockCheck';
import type { HandRedockSlot, HandRedockVerdict } from './handRedockCheck';
import type { PhysicalDockTargetSlot } from '../three-runtime/LabViewport3D';
import {
  clampToBench,
  clampToStagingTray,
  isStagingZoneM,
  rotatedHalfExtentM,
  SHELF_TIER2_Y_M,
} from '../three-runtime/benchMath';
import {
  GAUZE_SNAP_VESSEL_ARCHETYPES,
  GAUZE_SNAP_XZ_THRESHOLD_M,
  GAUZE_SURFACE_Y_M,
  resolveHandDropLanding,
  resolveHandGauzeDrop,
} from '../three-runtime/gauzeSnap';
import type { ResolveFootprint } from '../three-runtime/gauzeSnap';
import {
  applyGrabDelta,
  clampReleaseVelocity,
  decideRotateTarget,
  fallTimeToGroundS,
  HAND_COMMIT_INTERVAL_MS,
  HAND_DROP_MAX_MS,
  HAND_DROP_MAX_SUBSTEP_S,
  handDropGravityMps2,
  HAND_GRAB_RADIUS_M,
  HAND_SHELF_GRAB_RADIUS_M,
  HAND_REGRAB_WINDOW_MS,
  HAND_RELEASE_DECAY_TAU_S,
  handFuncEnabled,
  heldObjectBenchPoint,
  isShelfZone,
  PULL_REATTACH_DISTANCE_M,
  SHELF_SNAP_HEIGHT_MAX_M,
  SHELF_ZONE_HEIGHT_MIN_M,
  SHELF_ZONE_X_MAX_M,
  SHELF_ZONE_Z_M,
  pullDistanceFromAnchor,
  SHELF_Y_M,
  SHELF_Z_M,
  stepDrop,
  updatePullState,
} from './handMath';
import type {
  BenchPoint,
  HandVelocity,
  PullState,
  RotateTargetCandidate,
} from './handMath';
import { nearestFreeShelfSlot, shelfSlotKey } from '../three-runtime/shelfSlots';
import {
  findHandButtonPress,
  findHandSliderPress,
  handAnchorDistanceM,
  handSliderDragValue,
  isHandButtonHit,
  isNearHandButton,
  HAND_AFFORDANCE_TIE_M,
  HAND_BUTTON_DWELL_MS,
  HAND_SLIDER_TAP_CANCEL_M,
} from './handButtons';
import type {
  HandButtonAnchor,
  HandButtonId,
  HandSliderAnchor,
} from './handButtons';
import {
  evaluateHandWireDrop,
  findHandValvePress,
  handWireHover,
  handAffordanceTieM,
  HAND_FUNC_APPROACH_RADIUS_M,
  isHandValveHit,
  pickHandTerminal,
} from './handWiring';
import type {
  HandTerminalAnchor,
  HandValveAnchor,
  HandValveId,
  HandWireHover,
} from './handWiring';
import {
  beginHandKnobTwist,
  isHandKnobButton,
  updateHandKnobTwist,
  updateHandPointHold,
} from './handKnobPoint';
import type {
  HandKnobTwistState,
  HandPointAnchor,
  HandPointHoldState,
} from './handKnobPoint';
import {
  beginHandPourStir,
  isLiquidVesselArchetype,
  isStirRodArchetype,
  knownLiquidMl,
  mouthOverReceiverM,
  updateHandPour,
  updateHandStir,
} from './handPourStir';
import type { HandPourStirState } from './handPourStir';

/**
 * Vòng 63: biên trên của dải "trượt lưới gần" (m) — vật buông tay đáp bàn
 * cách tâm lưới trong (GAUZE_SNAP_XZ_THRESHOLD_M, HAND_MISS_GAUZE_BAND_MAX_M]
 * thì phát hint trượt lưới đúng 1 lần ở tick landed. 0,15 m là giá trị
 * khởi điểm CHƯA CHỐT (D-18 đo tay thật sau merge, buổi GĐ-B 1) — không
 * tự đổi thành "hint mọi lần trượt".
 */
export const HAND_MISS_GAUZE_BAND_MAX_M = 0.15;

// ---------------------------------------------------------------------------
// Trạng thái phiên — dữ liệu thuần, thay 3 ref của App (handGrabRef /
// handRotateRef / handLastReleasedRef). App giữ MỘT ref duy nhất
// handSessionRef thay cho 3 ref cũ.
// ---------------------------------------------------------------------------

/** Neo cầm lúc chụm (Vòng 52: đặt tên chung để effect + viewport dùng chung). */
export interface HandGrabAnchor {
  handPoint: BenchPoint;
  objectPos: [number, number, number];
}

/** Vòng 52: điểm đáp dự đoán của vật vừa buông — viewport hiện đĩa ma ở đó
 *  trong lúc rơi (HAND_DROP_GHOST_MS) để học sinh thấy vật sẽ rơi xuống đâu. */
export interface HandDropGhost {
  instanceId: string;
  landing: [number, number, number];
  shelfLanding: boolean;
}

/**
 * Vòng 58 đòn 1 (gói V58 §2.1 — đòn duy nhất được code trước đòn 0):
 * đĩa ma lên cao độ đáp. Hai helper thuần dưới đây là toàn bộ toán của
 * đòn; viewport chỉ nối dây (tìm verdict dự đoán rồi gọi helper).
 * Không đổi: bán kính đĩa 0,05 m, XZ theo đích vật (RS-G-6), đĩa vẫn là
 * con của handAvatarGroup (tách đĩa = RS-S-3(c), thuộc V60), ghostLine
 * giữ nguyên hành vi, luật dock/rơi/buông giữ nguyên.
 */
/** Đĩa ma nhô 3 mm trên mặt đáp để không z-fight (số cũ của đĩa). */
export const HAND_GHOST_DISC_LIFT_M = 0.003;

/**
 * Cao độ đáp dự đoán (m, trên mặt bàn) cho đĩa ma lúc đang cầm — cùng
 * thứ tự ưu tiên với createHandDropSession: verdict gắn lại (miệng bình
 * / đĩa cân / móc lực kế) > lưới > đáp kệ > mặt bàn. `point` là đích
 * vật dự đoán (XZ đích + cao tay) để xét vùng kệ bằng isShelfZone thật.
 * Không có đích nào khớp → 0 (mặt bàn, fallback — không throw).
 */
export function handGhostLandingYM(args: {
  redockSlot: HandRedockSlot | null;
  /** Vòng 75: khấc cổng quang của verdict (cao độ đáp theo khấc). */
  redockGateId?: 'A' | 'B' | 'hold';
  gauzeHit: boolean;
  point: BenchPoint;
}): number {
  if (args.redockSlot) return handRedockLandingYM(args.redockSlot, args.redockGateId);
  if (args.gauzeHit) return GAUZE_SURFACE_Y_M;
  if (isShelfZone(args.point)) return SHELF_Y_M;
  return 0;
}

/**
 * Y thế giới của đĩa ma từ cao độ đáp tương đối (landing[1] của tuple
 * đáp, hoặc kết quả handGhostLandingYM): mặt bàn + cao độ đáp + 3 mm
 * nhô. Cao độ không hữu hạn (NaN/thiếu) → mặt bàn + 3 mm (fallback
 * như hành vi cũ, không throw); cao độ âm kẹp về 0.
 */
export function handGhostDiscWorldY(
  landingYM: number | null | undefined,
  benchSurfaceY: number,
): number {
  const rel =
    typeof landingYM === 'number' && Number.isFinite(landingYM)
      ? Math.max(0, landingYM)
      : 0;
  return benchSurfaceY + rel + HAND_GHOST_DISC_LIFT_M;
}

/** = nội dung handGrabRef.current hôm nay (App.tsx:331-356). */
export interface HandSessionGrab {
  instanceId: string;
  lastCommitMs: number;
  /** Neo lúc chụm — vật theo delta tay, không nhảy tâm về tay (GĐ1 §2.5). */
  grabAnchor: HandGrabAnchor | null;
  /** Lần move logic cuối — mất dấu > 400 ms thì neo lại grab (GĐ1 §2.7). */
  lastMoveMs: number;
  /** Vật con lúc cầm đang gắn vào đâu (null = vật tự do) — Vòng 30a. */
  attachedAtGrab: {
    parentInstanceId: string;
    slot: string;
  } | null;
  pullState: PullState;
  /** Neo KÉO (cố định suốt lần cầm, khác grabAnchor — Vòng 30a §2). */
  pullAnchor: BenchPoint | null;
  grabStartedMs: number;
  maxPullDistanceM: number;
}

/** = nội dung handRotateRef.current hôm nay (App.tsx:364-376). */
export interface HandSessionRotate {
  instanceId: string;
  startYawRad: number;
  accumYawRad: number;
  /** incidentAngleDeg lúc bắt đầu (chỉ SLB/PRM, null = vật thường). */
  startAngleDeg: number | null;
  angleMinDeg: number;
  angleMaxDeg: number;
  lastCommitMs: number;
}

/** = toàn bộ biến cục bộ của stepHandDrop hôm nay (một vật rơi). */
export interface HandSessionDrop {
  instanceId: string;
  y: number;
  vy: number;
  vx: number;
  vz: number;
  curX: number;
  curZ: number;
  lastT: number;
  /** 12/12/2026: mốc tạo vòng rơi — quá HAND_DROP_MAX_MS thì đáp ngay
   *  tại mặt đỡ/khớp đã chốt, không lơ lửng vì bất kỳ nguyên nhân nào. */
  createdMs?: number;
  dockY: number;
  handVerdict: HandDropVerdictEventDetail | null;
  handRedock: HandRedockVerdict | null;
  handGauze: {
    pos: [number, number, number];
    targetInstanceId: string;
  } | null;
  handFreeLanding: [number, number] | null;
  releaseHeightM: number;
  /** Vòng 36 (S-4 phương án A): đã phát commit-slot 'bench' ở tick rơi đầu tiên chưa — chỉ phát 1 lần. */
  shelfSlotFlipped: boolean;
  /**
   * Vòng 46: vòng rơi này đáp xuống kệ (buông tay trong vùng kệ, không
   * verdict) — dockY = mặt kệ 0,138 m; lúc landed phát commit-slot 'shelf'
   * thay vì rơi xuống bàn. Không chạy R10 (chỗ đáp bàn trống) cho vòng này.
   */
  shelfLanding: boolean;
  /** Vòng 52: điểm đáp dự đoán lúc tạo vòng rơi (điểm buông + độ trôi quán
   *  tính) — viewport hiện đĩa ma ở đó trong lúc rơi; vị trí đáp cuối lúc
   *  landed vẫn tính lại từ trạng thái rơi thật (không dùng trường này). */
  landing: [number, number, number];
  /** Vòng 73 (#19): vòng rơi tạo bởi double-tap vật kệ — lúc landed phát
   *  notify `layout.shelfDropDone` đúng 1 lần. */
  fromShelfDrop?: boolean;
  /** Vòng 73: buông vùng kệ khi 2 tầng đầy → đáp bàn thay vì kệ; caller
   *  phát notify `layout.shelfFull` lúc tạo drop. */
  shelfFullFallback?: boolean;
  /** Vòng 60 (khu vực chờ): vòng rơi này đáp vào khay chờ (điểm đáp dự
   *  đoán trong STAGING_*, không verdict dock nào) — lúc landed phát
   *  commit-slot 'staging'; không chạy R10 (khay là đích, như đáp kệ). */
  stagingLanding: boolean;
  /** Vòng 60: điểm đáp trong khay đã kẹp biên (clampToStagingTray) —
   *  vòng rơi lái về đây như handFreeLanding; null khi không đáp khay. */
  stagingTarget: [number, number] | null;
  /** Vòng 60 (§2.1-2): bản ghi log sai số Z lúc buông của vòng rơi này —
   *  chỉ log, không đổi hành vi buông (landing tính trước, log đọc sau). */
  zErrorLog: HandDropZErrorLog;
}

/** Vòng 60 (§2.1-2): sai số điểm tay lúc buông so với đích đáp đã chốt. */
export interface HandDropZErrorLog {
  /** tayX − đíchX (m). */
  dxM: number;
  /** tayZ − đíchZ (m) — số quyết để đặt ngưỡng M3-scale ở vòng sau. */
  dzM: number;
  /** Độ cao tay lúc buông (m, trên mặt bàn). */
  heightM: number;
  /** Slot verdict của lần buông ('balance-pan' / 'inside-vessel' /
   *  'dynamometer-hook' / 'on-gauze' / 'shelf' / 'staging' / 'bench'). */
  slot: string;
}

/**
 * Vòng 60 (§2.1-2): tính bản ghi log sai số Z từ điểm tay lúc buông và
 * đích đáp ĐÃ CÓ SẴN ở đường landing (tâm verdict / tâm lưới / điểm R10 /
 * điểm khay) — không tính lại đích bằng công thức khác. Thuần.
 */
export function computeHandDropZErrorLog(
  point: BenchPoint,
  landing: readonly [number, number, number],
  slot: string,
): HandDropZErrorLog {
  return {
    dxM: point.x - landing[0],
    dzM: point.z - landing[2],
    heightM: point.heightM,
    slot,
  };
}

export interface HandSessionState {
  grab: HandSessionGrab | null;
  rotate: HandSessionRotate | null;
  /** Các vòng rơi đang chạy, khóa theo instanceId (xem đính chính đầu file). */
  drops: Record<string, HandSessionDrop>;
  /** = handLastReleasedRef hôm nay — chụm lại < 300 ms thì cầm lại vật đó. */
  lastReleased: { instanceId: string; atMs: number } | null;
  /** Vòng 45 (toast xoay A3): đã báo chặn xoay cho vật nào, lúc nào — chỉ
   * notify 1 lần mỗi lần chụm (không debounce theo thời gian). Reset ở
   * 'rotate-end' (kể cả khi không có phiên xoay) + khi 'rotate' bị xóa do
   * đích biến mất. */
  lastRotateBlockedNotify: { instanceId: string; atMs: number } | null;
  /** Vòng 73 (#19): tap tay gần nhất lên vật kệ — tap 2 cùng vật trong
   *  cửa sổ HAND_SHELF_DOUBLE_TAP_MS thì vật rơi xuống bàn. */
  lastShelfTap: { instanceId: string; atMs: number } | null;
  /**
   * GĐ1 Iron Man 14/12/2026: dwell bấm nút thiết bị — chụm giữ trên nút
   * (sự kiện 'grab' trúng hitbox nút khi tay rảnh) đếm HAND_BUTTON_DWELL_MS
   * rồi bấm đúng 1 lần (fired chốt, giữ tiếp không bấm lại); rời hitbox /
   * buông chụm / mất dấu trước khi đầy vòng = hủy, không bấm, không thành
   * grab vật cha. Arbitration: affordance bộ phận con thắng cầm vật cha,
   * thua cursor DOM/đang cầm/zoom/quay/twist (panel + guard ở reducer).
   */
  buttonDwell: {
    anchor: HandButtonAnchor;
    startedMs: number;
    fired: boolean;
    lastProgress: number;
  } | null;
  /**
   * GĐ1 P1-1 14/12/2026: chụm-kéo tuyến tính slider/van trượt — chụm trên
   * tay cầm (hitbox ≥26 mm) giữ ≥220 ms (sự kiện 'grab'), kéo dọc trục,
   * vùng chết 6 mm, kéo >12 mm hủy tap (committed); giá trị phát qua
   * effect dispatch-slider-value để App chốt đúng đường chuột inspector.
   * Buông/mất dấu = kết thúc kéo, giá trị giữ nguyên như chuột.
   */
  sliderDrag: {
    anchor: HandSliderAnchor;
    startPoint: BenchPoint;
    startValue: number;
    lastValue: number;
    committed: boolean;
  } | null;
  /**
   * GĐ1 14/12/2026: hòa affordance nút↔slider (cả hai trúng, tâm chênh
   * < HAND_AFFORDANCE_TIE_M) — không đoán: khóa mọi affordance/cầm vật
   * tới khi buông chụm (release/place/tracking-lost mở khóa).
   */
  affordanceTieLock: boolean;
  /**
   * Iron Man Ngày 3 (21/12/2026): chụm-kéo đầu dây — chụm giữ trên cọc
   * (gần-tâm thắng rõ) bắt đầu kéo, hover chỉ tô màu/nhãn, buông trong
   * 30 mm quanh cọc đích hợp lệ mới phát dispatch-wire-connect (App
   * ghi cùng scene.circuitWires như chuột). Đang kéo khóa họ cử chỉ:
   * zoom/quay/cầm vật/tap không cướp; mất dấu hủy kéo không tạo dây.
   */
  wireDrag: {
    source: HandTerminalAnchor;
    lastHoverKey: string;
  } | null;
  /**
   * Iron Man Ngày 3: dwell van boolean (phễu chiết/bình cấp nước) —
   * chụm giữ trên khóa/vòi đủ HAND_BUTTON_DWELL_MS phát
   * dispatch-valve-toggle đúng 1 lần; App chạy transition chuyển thể
   * tích bảo toàn, tay không ghi thẳng isValveOpen.
   */
  valveDwell: {
    anchor: HandValveAnchor;
    startedMs: number;
    fired: boolean;
    lastProgress: number;
    /** Vòng 4: aim rời hitbox thoáng qua (nhiễu Z sáng kém) thì tạm
     * dừng đồng hồ dwell tối đa 400 ms liên tục thay vì hủy ngay. */
    outSinceMs: number | null;
    pausedMs: number;
    /** Vòng 4: cao aim lúc bắt đầu dwell + số khung nhấc >35 mm —
     * nhấc bền vững là cầm thân, hủy dwell thay vì toggle oan. */
    startHeightM: number;
    liftStreak: number;
  } | null;
  /**
   * Iron Man Ngày 4 (21/12/2026): vặn núm xoay cổ tay — chụm giữ
   * trong hitbox núm cycle (psu-voltage/lamp-beam-mode) khi ctx bật
   * knobEnabled và sự kiện kèm mẫu góc lăn; tích lũy đủ 30° nhảy 1
   * nấc theo chiều vặn (lùi được). Đang vặn khóa họ cử chỉ như kéo
   * dây; buông chưa nhảy nấc mà giữ đủ dwell = bấm +1 như cũ.
   */
  knobTwist: HandKnobTwistState | null;
  /**
   * Iron Man Ngày 4: chỉ tay giữ yên khi tay rảnh — pose riêng +
   * ổn định 500 ms hiện đúng 1 nhãn tên bộ phận; cầm vật/affordance
   * là reset + ẩn nhãn.
   */
  pointHold: HandPointHoldState | null;
  /**
   * Iron Man Ngày 5 (21/12/2026): phiên nghiêng rót/khuấy của lần
   * cầm hiện tại (vật chứa chất lỏng hoặc que nhiệt kế). Khóa theo
   * grabStartedMs — cầm lại là phiên mới, θ₀ ghi lại. Rót chỉ phát
   * effect yêu cầu thể tích; App chốt qua planLiquidTransfer bảo
   * toàn, reducer không ghi mực nước.
   */
  pourStir: HandPourStirState | null;
  /**
   * Vòng 3 (24/12 tối, đo B): chụm trúng hitbox cọc nhưng aim nghiêng
   * về thân vật (gần tâm vật hơn cọc −16 mm) — ý định chưa rõ cầm
   * thân hay kéo dây (hình học tĩnh không tách được: thân PSU cách
   * cọc 31 mm < hitbox r46). Chờ chuyển động: nhấc cao >35 mm = cầm
   * thân, kéo ngang >45 mm hoặc giữ yên 500 ms = kéo dây, buông =
   * hủy. Ngoài vùng nghiêng thân, cọc thắng ngay như vòng 2.
   */
  funcPending: {
    anchor: HandTerminalAnchor | null;
    /** Vòng 4: chờ phân xử van (aim thấp nghiêng thân / tiệm cận trượt hitbox). */
    valveAnchor?: HandValveAnchor | null;
    /** Aim nghiêng thân vật: giữ yên lâu hơn (900 ms) mới chốt chức năng,
     * để nhấc muộn vẫn là cầm thân. */
    bodyLeaning?: boolean;
    startedMs: number;
    startAim: BenchPoint;
    /** Aim khung trước — phát hiện bước nhảy Z rời rạc qua mapper. */
    prevAim?: BenchPoint;
  } | null;
  /** Vòng 3: aim move gần nhất — tap fallback aim khung chụm. */
  lastMoveAim: { aim: BenchPoint; atMs: number } | null;
}

/** Vòng 73: cửa sổ double-tap kệ (khởi điểm 500 ms — chốt từ M3-fetch). */
export const HAND_SHELF_DOUBLE_TAP_MS = 500;

export function createHandSessionState(): HandSessionState {
  return { grab: null, rotate: null, drops: {}, lastReleased: null, lastRotateBlockedNotify: null, lastShelfTap: null, buttonDwell: null, sliderDrag: null, affordanceTieLock: false, wireDrag: null, valveDwell: null, knobTwist: null, pointHold: null, pourStir: null, funcPending: null, lastMoveAim: null };
}

// ---------------------------------------------------------------------------
// Hàm patch tách trường — đơn vị nhỏ nhất mà harness khóa (§2.2b).
// Mỗi hàm chỉ đổi đúng MỘT trường, giữ nguyên mọi trường khác; hai patch
// giao hoán (position→rotation và rotation→position cho cùng mảng cuối).
// ---------------------------------------------------------------------------

/** Chỉ đổi transform.positionM của đúng 1 instance; giữ nguyên rotationRad + displayScale + instanceState. */
export function applyPositionPatch(
  instances: SceneInstance[],
  instanceId: string,
  positionM: [number, number, number],
): SceneInstance[] {
  return instances.map((inst) =>
    inst.instanceId === instanceId
      ? { ...inst, transform: { ...inst.transform, positionM } }
      : inst,
  );
}

/** Chỉ đổi transform.rotationRad[1]; giữ [0] và [2], giữ nguyên positionM + displayScale + instanceState. */
export function applyRotationPatch(
  instances: SceneInstance[],
  instanceId: string,
  yawRad: number,
): SceneInstance[] {
  return instances.map((inst) =>
    inst.instanceId === instanceId
      ? {
          ...inst,
          transform: {
            ...inst.transform,
            rotationRad: [
              inst.transform.rotationRad[0],
              yawRad,
              inst.transform.rotationRad[2],
            ],
          },
        }
      : inst,
  );
}

/** Chỉ đổi instanceState.incidentAngleDeg; giữ nguyên transform + mọi trường instanceState khác. */
export function applyIncidentAnglePatch(
  instances: SceneInstance[],
  instanceId: string,
  angleDeg: number,
): SceneInstance[] {
  return instances.map((inst) =>
    inst.instanceId === instanceId
      ? {
          ...inst,
          instanceState: { ...inst.instanceState, incidentAngleDeg: angleDeg },
        }
      : inst,
  );
}

/**
 * Vòng 33 (A2): chỉ đổi instanceState.attachmentSlot (+ attachedToInstanceId
 * → null, theo đúng mẫu "lấy từ kệ xuống bàn" của chuột — App.tsx:1192–1225);
 * giữ nguyên transform + mọi trường instanceState khác. Dùng cho vật rơi
 * xuống bàn mà slot vẫn là 'shelf' (bị đưa lên kệ giữa lúc cầm): đổi slot
 * sang 'bench' TRƯỚC commit-position, vì commit-position chạy reconcile và
 * nhánh kệ (App.tsx:1913) sẽ kéo vật về kệ nếu slot còn 'shelf'.
 */
export function applySlotPatch(
  instances: SceneInstance[],
  instanceId: string,
  slot: 'bench' | 'shelf' | 'staging',
): SceneInstance[] {
  return instances.map((inst) =>
    inst.instanceId === instanceId
      ? {
          ...inst,
          instanceState: {
            ...inst.instanceState,
            attachmentSlot: slot,
            attachedToInstanceId: null,
            // Vòng 73: rời kệ giải phóng ô; quay lại kệ reconcile gán tươi.
            shelfSlotX: undefined,
            shelfTier: undefined,
          },
        }
      : inst,
  );
}

// ---------------------------------------------------------------------------
// Context + effect của reducer.
// ---------------------------------------------------------------------------

export interface HandSessionContext {
  /** Instances TƯƠI NHẤT lúc gọi (App đưa từ mirror ref — xem §2.4 thiết kế). Chỉ dùng để QUYẾT ĐỊNH, không dùng để ghi trường còn lại. */
  instances: SceneInstance[];
  workflowAssetIds: ReadonlySet<string>;
  getAsset: (assetId: string) => AssetDefinition | undefined;
  gravityMps2: number;
  nowMs: number;
  resolveArchetype: (inst: SceneInstance) => string | undefined;
  resolveFootprint?: ResolveFootprint;
  /** Verdict ống đong + gắn lại ĐÃ HỎI XONG ở App trước khi gọi reducer (chỉ cho release/place/tracking-lost). Reducer KHÔNG tự hỏi verdict (cần window + listener viewport). */
  dropVerdicts?: {
    cylinder: HandDropVerdictEventDetail | null;
    redock: HandRedockVerdict | null;
  };
  /** Verdict gắn lại cho lần đánh giá kéo rời này (chỉ khi pullState === 'pulled' và dist < 1 cm — App hỏi trước, reducer chỉ đọc). */
  pullRedockVerdict?: HandRedockVerdict | null;
  selectedInstanceId: string | null;
  /**
   * Vòng 61 (tap-3D): neo nút 3D bấm được bằng tay — viewport tính từ scene
   * graph (buildHandButtonAnchors), App đưa qua ctx. Rỗng/thiếu = chưa có
   * neo (tap chạy đường chọn vật như cũ). Reducer chỉ ĐỌC neo, không tính.
   */
  buttonAnchors?: HandButtonAnchor[];
  /**
   * GĐ1 P1-1 14/12/2026: neo tay cầm slider/van trượt — viewport tính từ
   * scene graph (như neo nút), App đưa qua ctx. Rỗng/thiếu = chưa có neo
   * slider (chụm trên tay cầm chạy đường cầm vật như cũ).
   */
  sliderAnchors?: HandSliderAnchor[];
  /**
   * Iron Man Ngày 3: neo cọc nối dây (bảng terminal + yaw, viewport
   * tính). Rỗng/thiếu = cờ rollback tắt hoặc chưa có thiết bị mạch —
   * chụm trên cọc chạy đường cầm vật như cũ.
   */
  terminalAnchors?: HandTerminalAnchor[];
  /** Iron Man Ngày 3: neo van boolean (mesh khóa/vòi thật, fail-closed). */
  valveAnchors?: HandValveAnchor[];
  /**
   * Iron Man Ngày 4: bật vặn núm cổ tay (cờ rollback
   * HAND_KNOB_ENABLED ở App). Tắt/thiếu = núm chạy dwell bấm như cũ.
   */
  knobEnabled?: boolean;
  /**
   * Iron Man Ngày 4: neo nhãn chỉ tay (App dựng từ neo
   * nút/slider/cọc/van; cờ HAND_POINT_ENABLED tắt = rỗng).
   */
  pointAnchors?: HandPointAnchor[];
  /** Iron Man Ngày 5: bật nghiêng rót tay (cờ HAND_POUR_ENABLED). */
  pourEnabled?: boolean;
  /** Iron Man Ngày 5: bật khuấy que tay (cờ HAND_STIR_ENABLED). */
  stirEnabled?: boolean;
  /** Hàm dịch thuần (App truyền translate đã bind lang) — reducer cần để dựng message toast, không import i18n. */
  translateFn: (key: string, params?: Record<string, string | number>) => string;
  /** Tên hiển thị của instance (customLabel → tên vi → assetId) — App truyền hàm đã bind assetsMap + instances tươi. */
  displayNameOf: (instanceId: string | null) => string;
}

export type HandSessionEffect =
  | { kind: 'commit-position'; instanceId: string; positionM: [number, number, number] }
  | { kind: 'commit-rotation'; instanceId: string; yawRad: number }
  | { kind: 'commit-incident-angle'; instanceId: string; angleDeg: number }
  | { kind: 'commit-slot'; instanceId: string; slot: 'bench' | 'shelf' | 'staging' }
  | { kind: 'select-instance'; instanceId: string }
  | { kind: 'dispatch-grab-state'; heldInstanceId: string | null; grabAnchor?: HandGrabAnchor | null; drop?: HandDropGhost | null }
  | { kind: 'dispatch-rotate-target'; instanceId: string | null }
  /** Vòng 59 (RS-S-9): dấu hiệu chặn xoay VẬT tại vật — instanceId = vật
   *  bị chặn (A3: vật con đang gắn đang cầm), null = ẩn dấu hiệu. Chỉ
   *  phản hồi trực quan, không đổi luật chặn A3/G6. */
  | { kind: 'dispatch-rotate-blocked-sign'; instanceId: string | null; reason: 'a3' | null }
  | { kind: 'dispatch-neural-modal'; deviceId: string }
  /** Vòng 61 (tap-3D): tap trúng nút 3D — App thực thi (châm lửa đi đường
   *  đèn handleQuickToggleBurnerFlame; các nút còn lại viewport thực thi
   *  qua CustomEvent 'openlab:hand-button-press', đúng đường chuột). */
  | { kind: 'dispatch-button-press'; buttonId: HandButtonId; instanceId: string }
  /** GĐ1 14/12/2026: tiến trình vòng dwell bấm nút (0–1) cho tầng trực
   *  quan vẽ vòng quanh nút; progress null = ẩn vòng (hủy/đã bấm/buông).
   *  Chỉ phản hồi thị giác — quyết định bấm nằm ở dispatch-button-press. */
  | {
      kind: 'dispatch-button-dwell';
      buttonId: HandButtonId;
      instanceId: string;
      progress: number | null;
    }
  /** GĐ1 P1-1 14/12/2026: giá trị slider/van theo kéo tay — App PHẢI chốt
   *  qua đúng đường chuột inspector (handlePartChange(stateKey, value) →
   *  evaluateOutputs → onUpdateInstanceState), không ghi instanceState
   *  trực tiếp, để guard/solver đọc state y hệt chuột (parity). */
  | {
      kind: 'dispatch-slider-value';
      sliderId: string;
      instanceId: string;
      stateKey: string;
      value: number;
    }
  /** GĐ1 P1-1 14/12/2026: bắt đầu/kết thúc kéo slider — tầng trực quan
   *  tô sáng tay cầm + nhãn giá trị; value = giá trị hiện tại lúc phát. */
  | {
      kind: 'dispatch-slider-drag-state';
      sliderId: string;
      instanceId: string;
      active: boolean;
      value: number;
    }
  /** Iron Man Ngày 3: buông dây trúng cọc đích hợp lệ — App tạo dây
   *  vào scene.circuitWires qua đúng đường chuột (chống trùng, màu
   *  theo cực, cảnh báo sai jack), không đường ghi thứ hai. */
  | {
      kind: 'dispatch-wire-connect';
      from: { instanceId: string; terminalId: string };
      to: { instanceId: string; terminalId: string };
    }
  /** Iron Man Ngày 3: tap cọc đang có dây — App tháo dây tại cọc
   *  (removeWiresAtTerminal như chuột). */
  | { kind: 'dispatch-wire-unplug'; instanceId: string; terminalId: string }
  /** Iron Man Ngày 3: trạng thái kéo dây cho tầng trực quan (vòng đích
   *  xanh/đỏ + 1 nhãn); hover null khi kết thúc/hủy. Chỉ hiển thị. */
  | {
      kind: 'dispatch-wire-drag-state';
      active: boolean;
      source: { instanceId: string; terminalId: string; labelShortVi: string } | null;
      hover: HandWireHover | null;
    }
  /** Iron Man Ngày 3: ý định toggle van — App chạy transition thống
   *  nhất chuyển thể tích bảo toàn rồi mới ghi isValveOpen. */
  | { kind: 'dispatch-valve-toggle'; valveId: HandValveId; instanceId: string }
  /** Iron Man Ngày 3: tiến trình dwell van (0–1, null = ẩn vòng). */
  | {
      kind: 'dispatch-valve-dwell';
      valveId: HandValveId;
      instanceId: string;
      progress: number | null;
    }
  /** Iron Man Ngày 4: nhảy 1 nấc núm theo chiều vặn — viewport chốt
   *  qua đúng đường cycle chuột, kẹp hai đầu dải (không vòng tròn). */
  | {
      kind: 'dispatch-knob-step';
      buttonId: HandButtonId;
      instanceId: string;
      direction: 1 | -1;
    }
  /** Iron Man Ngày 4: trạng thái vặn núm — viewport vẽ vòng + nhãn
   *  clutch; App chuyển tiếp cho panel nới ngưỡng buông khi đang vặn. */
  | {
      kind: 'dispatch-knob-state';
      active: boolean;
      buttonId: HandButtonId | null;
      instanceId: string | null;
      clutchNeeded: boolean;
    }
  /** Iron Man Ngày 4: đúng 1 nhãn chỉ tay (null = ẩn). */
  | { kind: 'dispatch-point-label'; label: string | null }
  /** Iron Man Ngày 5: yêu cầu rót khung này — App chốt bảo toàn qua
   *  planLiquidTransfer; targetId null = tràn ra bàn trừ nguồn. */
  | {
      kind: 'dispatch-hand-pour';
      sourceId: string;
      targetId: string | null;
      requestedMl: number;
      /** Mỏ rót theo chiều lăn cổ tay — App/viewport vẽ tràn tại đây. */
      lipXM: number;
      lipZM: number;
      lipYM: number;
      tiltDeg: number;
    }
  /** Iron Man Ngày 5: hoàn thành 1 lượt khuấy que ≥180° trong vật chứa. */
  | { kind: 'dispatch-hand-stir'; containerId: string }
  | { kind: 'undock'; instanceId: string; point: BenchPoint }
  | {
      kind: 'dock';
      instanceId: string;
      targetInstanceId: string | null;
      slot: PhysicalDockTargetSlot;
      positionM: [number, number, number];
      releaseHeightM?: number;
    }
  // Vòng 70 (D1): instrumentFeedback có mặt = notify này là phản hồi
  // dụng cụ (0 điểm); App phát CustomEvent để viewport ghi
  // INSTRUMENT_FEEDBACK_SHOWN. Notify không gắn = xác nhận thao tác /
  // tiện ích phiên (xem chú thích từng điểm dưới).
  | {
      kind: 'notify';
      message: string;
      level: 'info' | 'success';
      instrumentFeedback?: { feedbackKey: string; deviceId?: string };
    };

export interface HandSessionResult {
  state: HandSessionState;
  effects: HandSessionEffect[];
}

// ---------------------------------------------------------------------------
// findNearestHandTarget — hàm nearest() cũ tách ra nguyên văn (Vòng 32):
// bán kính 20 cm, cao ×0,5, hòa < 1 cm ưu tiên workflow, cầm lại < 300 ms.
// Vòng 33 (A2): chỉ vật visible trên bàn mới là đích cầm/chạm được bằng
// tay — vật trên kệ ('shelf') và vật ẩn bị loại ở cả vòng lặp chính lẫn
// nhánh cầm lại (mẫu lọc App.tsx:1123). Không lọc các slot khác
// ('inside-vessel', 'balance-pan', …) vì cầm vật đang gắn là hành vi có
// chủ ý của Vòng 30a (kéo rời).
// ---------------------------------------------------------------------------

/**
 * Biên ưu tiên điểm thô (Vòng 47, NCKH #3 §4.3): vật kệ chỉ thắng vật
 * bàn khi gần hơn hẳn ≥ 0,05 m — tay đang với vật bàn thì không bị vật
 * kệ cướp (điểm đã dính kệ luôn gần vật kệ hơn điểm thô).
 */
export const SHELF_WIN_MARGIN_M = 0.05;

export function findNearestHandTarget(
  instances: SceneInstance[],
  x: number,
  z: number,
  heightM: number,
  workflowAssetIds: ReadonlySet<string>,
  lastReleased: { instanceId: string; atMs: number } | null,
  nowMs: number,
  /** Điểm tay THÔ (chưa dính kệ / chưa qua kẹp+lọc) — Vòng 47: vật bàn
   *  đo bằng điểm thô, vật kệ đo bằng điểm đã dính. Không có thì đo cả
   *  2 bằng điểm đã cho (tương thích ngược). */
  rawPoint?: BenchPoint,
): SceneInstance | null {
  // Vòng 46: vật trên kệ chỉ cầm được khi tay đang ở vùng kệ (isShelfZone)
  // — tay ở mặt bàn không với xuyên qua mép kệ để cầm vật trên kệ (dù
  // khoảng cách Euclid có < 20 cm khi tay ở mép sau bàn, thấp). Lựa chọn này
  // (điều kiện theo vùng, không bỏ hẳn điều kiện loại) giữ đúng vật lý:
  // tay phải lên tới mặt kệ mới chạm được vật trên kệ.
  // 11/12/2026 (làn 4): cửa CẦM vật kệ nới trần cao tới
  // SHELF_SNAP_HEIGHT_MAX_M (0,36) khớp cửa snap — mặt tầng 2 ở 0,277 m
  // nên trần vùng kệ 0,32 chặn tay nhắm tâm vật tầng 2. isShelfZone gốc
  // (đáp rơi/drop) không đổi; ở đây chỉ quyết định ứng viên cầm/chạm.
  const inShelfZone =
    isShelfZone({ x, z, heightM }) ||
    (Math.abs(x) <= SHELF_ZONE_X_MAX_M &&
      z <= SHELF_ZONE_Z_M &&
      heightM >= SHELF_ZONE_HEIGHT_MIN_M &&
      heightM <= SHELF_SNAP_HEIGHT_MAX_M);
  // Vòng 47 (G10): vị trí kệ HIỂN THỊ theo công thức slotX reconcile
  // (khối kệ App.tsx, reconcile từ dòng 1733) — vật kệ nằm thành hàng căn giữa: stepX =
  // min(0,16, 1,24/count), slotX = (idx − (count−1)/2) × stepX, Y = 0,138,
  // Z = −0,450. Đo khoảng cách tới vị trí hiển thị, không đo vị trí thô
  // đã lưu (vị trí thô đổi sau mỗi lần reconcile — lệch tới 0,16 m).
  // Đính chính NCKH #1 (xem doc V47 §5): viewport KHÔNG xếp lại kệ lúc
  // render — nó damp về positionM đã lưu, và mọi setScene qua commit đều
  // reconcile — nên hiển thị == state đã lưu trong code hiện tại; đo theo
  // slotX ở đây là phòng thủ + lũy đẳng trên state đã reconcile, và đóng
  // cửa sổ pre-reconcile (commitHandSlot KHÔNG reconcile, theo V33 cố ý).
  // Vòng 73 (D-1): vị trí hiển thị đọc ô đóng băng shelfSlotX + Y theo
  // shelfTier; fallback positionM[0] cho cửa sổ pre-reconcile.
  const displayPos = (inst: SceneInstance): [number, number, number] => {
    if (inst.instanceState.attachmentSlot !== 'shelf') return inst.transform.positionM;
    const slotX = inst.instanceState.shelfSlotX ?? inst.transform.positionM[0];
    const slotY = inst.instanceState.shelfTier === 2 ? SHELF_TIER2_Y_M : SHELF_Y_M;
    return [slotX, slotY, SHELF_Z_M];
  };
  // Vòng 47 (NCKH #3 §4.3): đánh giá 2 ứng viên — vật kệ đo bằng điểm đã
  // dính (x, z), vật bàn đo bằng điểm thô (rawPoint). Vật kệ chỉ thắng
  // khi gần hơn hẳn ≥ 0,05 m.
  const rx = rawPoint?.x ?? x;
  const rz = rawPoint?.z ?? z;
  const rh = rawPoint?.heightM ?? heightM;
  const tieBreak = (
    best: SceneInstance | null,
    bestD: number,
    inst: SceneInstance,
    d: number,
  ): boolean => {
    // Hòa < 1 cm ưu tiên workflow (luật cũ, giữ trong từng nhóm).
    if (best && bestD - d < 0.01) {
      const bestIsWorkflow = workflowAssetIds.has(best.assetId);
      const curIsWorkflow = workflowAssetIds.has(inst.assetId);
      if (bestIsWorkflow && !curIsWorkflow) return false;
    }
    return true;
  };
  let bestShelf: SceneInstance | null = null;
  // 11/12/2026 (làn 4, r_min V58 §2): nhánh kệ 0,226 m (0,20 + r_min
  // 0,026, dự phòng phẳng) cho vật nhỏ trên kệ; nhánh bàn giữ 0,20 m.
  let bestShelfD = HAND_SHELF_GRAB_RADIUS_M;
  let bestBench: SceneInstance | null = null;
  let bestBenchD = HAND_GRAB_RADIUS_M;
  // Vòng 75: bi đang lăn trên máng cổng quang không cầm được (từ chối
  // cầm — viewport hiện toast 'photogate.ballRolling'); bi dừng mới cầm.
  const rollingTrackIds = new Set(
    instances
      .filter((i) => i.instanceState.photogateRunPhase === 'rolling')
      .map((i) => i.instanceId),
  );
  for (const inst of instances) {
    // Vòng 33 (A2): bỏ qua vật ẩn và vật trên kệ (Vòng 46: trừ khi tay ở vùng kệ).
    if (!inst.visible) continue;
    const attachedTo = inst.instanceState.attachedToInstanceId;
    if (
      inst.assetId === 'OL3D-EQP-SPH-0001' &&
      attachedTo !== null &&
      attachedTo !== undefined &&
      rollingTrackIds.has(attachedTo)
    ) {
      continue;
    }
    const isShelf = inst.instanceState.attachmentSlot === 'shelf';
    if (isShelf && !inShelfZone) continue;
    const pos = displayPos(inst);
    if (isShelf) {
      const d = Math.hypot(pos[0] - x, (pos[1] - heightM) * 0.5, pos[2] - z);
      if (d >= bestShelfD) continue;
      if (!tieBreak(bestShelf, bestShelfD, inst, d)) continue;
      bestShelfD = d;
      bestShelf = inst;
    } else {
      const d = Math.hypot(pos[0] - rx, (pos[1] - rh) * 0.5, pos[2] - rz);
      if (d >= bestBenchD) continue;
      if (!tieBreak(bestBench, bestBenchD, inst, d)) continue;
      bestBenchD = d;
      bestBench = inst;
    }
  }
  const best =
    bestShelf && (!bestBench || bestShelfD + SHELF_WIN_MARGIN_M <= bestBenchD)
      ? bestShelf
      : bestBench;
  if (lastReleased && nowMs - lastReleased.atMs < HAND_REGRAB_WINDOW_MS && best) {
    const lastInst = instances.find((i) => i.instanceId === lastReleased.instanceId);
    // Vòng 33 (A2): vật vừa buông có thể đã bị đưa lên kệ bằng chuột sau
    // khi buông (hoặc bị ẩn) — không cầm lại vật trên kệ/vật ẩn; rơi về
    // `best` (vật trên bàn gần nhất) như thường. Vòng 46: tay đang ở vùng
    // kệ thì được cầm lại vật trên kệ (buông rồi chụm lại ngay trên kệ).
    if (lastInst && lastInst.visible && (lastInst.instanceState.attachmentSlot !== 'shelf' || inShelfZone)) {
      const lp = displayPos(lastInst);
      const dLast = Math.hypot(
        lp[0] - x,
        (lp[1] - heightM) * 0.5,
        lp[2] - z,
      );
      const regrabRadius =
        lastInst.instanceState.attachmentSlot === 'shelf'
          ? HAND_SHELF_GRAB_RADIUS_M
          : HAND_GRAB_RADIUS_M;
      if (dLast < regrabRadius) return lastInst;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Kéo rời (Vòng 30a) — evaluatePullTransition hôm nay (App.tsx:2611-2700)
// tách đôi: phần QUYẾT ĐỊNH trạng thái ở đây (thuần), dock/notify là effect
// do App thực thi. Trả về grab mới + effects + stillAttached (true = vật
// VẪN GẮN — caller không commit vị trí / không thả rơi).
// ---------------------------------------------------------------------------

function evaluatePull(
  grab: HandSessionGrab,
  handPoint: BenchPoint,
  distM: number,
  ctx: HandSessionContext,
): { grab: HandSessionGrab; effects: HandSessionEffect[]; stillAttached: boolean } {
  const prevPull = grab.pullState;
  if (prevPull === 'free') return { grab, effects: [], stillAttached: false };
  let nextPull = updatePullState(prevPull, distM);
  // Ứng viên gắn lại: đã tách + về gần neo < 1 cm → hỏi verdict (App đã
  // hỏi trước, đưa vào ctx); chỉ lật khi có verdict.
  let redockVerdict: HandRedockVerdict | null = null;
  if (prevPull === 'pulled' && distM < PULL_REATTACH_DISTANCE_M) {
    redockVerdict = ctx.pullRedockVerdict ?? null;
    nextPull = updatePullState(prevPull, distM, redockVerdict !== null);
  }
  const effects: HandSessionEffect[] = [];
  if (prevPull === 'pull-intent' && nextPull === 'pulled') {
    // TÁCH (≥ 3 cm): undock tường minh — App thực thi bằng dock slot
    // 'bench' + assemblyGraph.detach (handleUpdateInstanceTransform KHÔNG
    // xóa attachment nên không dùng nó).
    const prevParentId = grab.attachedAtGrab?.parentInstanceId ?? null;
    const prevSlot = grab.attachedAtGrab?.slot ?? '';
    effects.push({ kind: 'undock', instanceId: grab.instanceId, point: handPoint });
    const nextGrab: HandSessionGrab = { ...grab, pullState: 'pulled', attachedAtGrab: null };
    // Toast tách — trừ khi vừa tháo khỏi đĩa cân (dock handler đã toast
    // riêng "Đã lấy … khỏi đĩa cân" kèm khối lượng còn lại).
    if (prevSlot !== 'balance-pan') {
      effects.push({
        kind: 'notify',
        // Vòng 70: xác nhận thao tác tách vật — không gắn phản hồi dụng cụ.
        message: ctx.translateFn('layout.handPulledApart', {
          name: ctx.displayNameOf(grab.instanceId),
          parent: ctx.displayNameOf(prevParentId),
        }),
        level: 'info',
      });
    }
    return { grab: nextGrab, effects, stillAttached: false };
  }
  if (prevPull === 'pulled' && nextPull === 'attached' && redockVerdict) {
    // GẮN LẠI: dock theo verdict (slot + target + tâm dock). Cao độ y theo
    // slot như chuột (reconcile chuẩn hoá lại sau: nhiệt kế 0,035 m, vật
    // khác 0,016 m trong bình; đĩa cân 0,068 m).
    const dockY = handRedockLandingYM(redockVerdict.slot, redockVerdict.gateId);
    effects.push({
      kind: 'dock',
      instanceId: grab.instanceId,
      targetInstanceId: redockVerdict.targetInstanceId,
      slot: toDockSlot(redockVerdict.slot, redockVerdict.gateId),
      positionM: [redockVerdict.centreX, dockY, redockVerdict.centreZ],
    });
    const nextGrab: HandSessionGrab = {
      ...grab,
      pullState: 'attached',
      attachedAtGrab: {
        parentInstanceId: redockVerdict.targetInstanceId,
        slot: redockVerdict.slot,
      },
      // Neo kéo reset về điểm tay lúc gắn lại (vật giờ gắn ở dock mới —
      // đo tiếp từ neo cũ ở vật cha trước sẽ tách ngay lập tức).
      pullAnchor: handPoint,
      maxPullDistanceM: 0,
      grabStartedMs: ctx.nowMs,
    };
    effects.push({
      kind: 'notify',
      // Vòng 70: xác nhận thao tác gắn lại — không gắn phản hồi dụng cụ.
      message: ctx.translateFn('layout.handRedocked', {
        name: ctx.displayNameOf(grab.instanceId),
        parent: ctx.displayNameOf(redockVerdict.targetInstanceId),
      }),
      level: 'success',
    });
    return { grab: nextGrab, effects, stillAttached: true };
  }
  return {
    grab: { ...grab, pullState: nextPull },
    effects,
    stillAttached: nextPull === 'attached' || nextPull === 'pull-intent',
  };
}

// ---------------------------------------------------------------------------
// Tạo session rơi — phần tạo session của đường rơi tay, nay thuộc
// stepHandDrop (handSession.ts:878); trừ vòng lặp rAF. Tính verdict thuần
// (lưới, R10) từ verdict ống đong/gắn lại App đã hỏi; trả về drop session
// hoặc null (vật không còn tồn tại).
// ---------------------------------------------------------------------------

function createHandDropSession(
  instanceId: string,
  point: BenchPoint,
  velocity: HandVelocity,
  ctx: HandSessionContext,
  opts?: { vertical?: boolean },
): HandSessionDrop | null {
  // vertical (mặc định): buông tay rơi thẳng đứng tại XZ buông.
  // Double-tap kệ (V73) truyền vertical=false: giữ R10 tìm chỗ trống
  // trên bàn + null khi bàn chật để báo shelfDropCrowded như cũ.
  const vertical = opts?.vertical ?? true;
  const inst = ctx.instances.find((i) => i.instanceId === instanceId);
  if (!inst) return null;
  const releaseHeightM = Math.max(0, point.heightM);
  const handVerdict = ctx.dropVerdicts?.cylinder ?? null;
  const handRedock = ctx.dropVerdicts?.redock ?? null;
  // Vòng 31 (A1): verdict lưới — điểm đáp dự đoán = điểm buông + độ trôi
  // quán tính (cùng điểm gốc R10 dùng — nhất quán). Chỉ hỏi khi KHÔNG có
  // verdict ống đong/gắn lại (2 verdict kia thắng); có verdict lưới thì
  // R10 KHÔNG chạy (R10 coi GRD là vật cản).
  let handGauze: HandSessionDrop['handGauze'] = null;
  let driftX = 0;
  let driftZ = 0;
  if (!handVerdict && !handRedock) {
    // 12/12/2026 (user 05:24: vật lệch rồi lơ lửng — rớt theo trọng lực
    // TẠI VỊ TRÍ BUÔNG): không trôi quán tính ngang nữa, drift = 0; vật
    // rơi thẳng đứng tại đúng XZ lúc buông, chỉ đáp vào khớp đo ngay
    // bên dưới (verdict) nếu có.
    driftX = 0;
    driftZ = 0;
    handGauze = resolveHandGauzeDrop(
      ctx.instances,
      instanceId,
      [point.x + driftX, point.z + driftZ],
      ctx.resolveArchetype,
    );
  }
  // Vòng 29 (R10): tìm chỗ đáp trống gần nhất — chỉ khi không có verdict
  // nào (không đẩy vật mẫu khỏi ống đong, không đẩy cốc khỏi lưới).
  // Vòng 46: buông trong vùng kệ (không verdict) thì đáp xuống kệ — không
  // chạy R10 (R10 tìm chỗ đáp trên mặt bàn), dockY = mặt kệ 0,138 m.
  let shelfLanding =
    !handVerdict && !handRedock && !handGauze && isShelfZone(point);
  // Vòng 73: buông vùng kệ khi cả 2 tầng đầy (16/16) → đáp bàn qua R10
  // thay vì chồng lên ô có vật; caller phát notify shelfFull.
  let shelfFullFallback = false;
  if (shelfLanding) {
    const occupied = new Set<string>();
    for (const other of ctx.instances) {
      if (!other.visible || other.instanceId === instanceId || other.instanceState.attachmentSlot !== 'shelf') continue;
      occupied.add(shelfSlotKey(other.instanceState.shelfTier === 2 ? 2 : 1, other.instanceState.shelfSlotX ?? other.transform.positionM[0]));
    }
    if (nearestFreeShelfSlot(occupied, point.x) === null) {
      shelfLanding = false;
      shelfFullFallback = true;
    }
  }
  // Vòng 60 (khu vực chờ): điểm đáp dự đoán (buông + trôi quán tính, cùng
  // điểm gốc R10/lưới dùng) nằm trong khay STAGING_* và không verdict dock
  // nào → đáp khay: giữ nguyên vị trí buông, chỉ kẹp tâm vật trong biên
  // khay (clampToStagingTray); verdict dock luôn thắng nhánh khay (điều
  // kiện !handVerdict/!handRedock/!handGauze ở trên). Không chạy R10 —
  // khay là đích có chủ ý, như đáp kệ. HandRedockSlot không thêm 'staging'
  // (nhánh riêng, không phải verdict dock).
  const predictedX = point.x + driftX;
  const predictedZ = point.z + driftZ;
  const stagingLanding =
    !handVerdict &&
    !handRedock &&
    !handGauze &&
    !shelfLanding &&
    isStagingZoneM(predictedX, predictedZ);
  let stagingTarget: [number, number] | null = null;
  if (stagingLanding) {
    const bbox = ctx.getAsset(inst.assetId)?.geometry.boundingBoxM;
    const half =
      ctx.resolveFootprint?.(inst) ??
      (bbox
        ? rotatedHalfExtentM(bbox, inst.transform.rotationRad[1] ?? 0)
        : { halfX: 0, halfZ: 0 });
    stagingTarget = clampToStagingTray(predictedX, predictedZ, half);
  }
  let handFreeLanding: [number, number] | null = null;
  if (!handVerdict && !handRedock && !handGauze && !shelfLanding && !stagingLanding) {
    const r10Landing = resolveHandDropLanding(
      ctx.instances,
      instanceId,
      [point.x + driftX, point.z + driftZ],
      ctx.resolveArchetype,
      ctx.resolveFootprint,
    );
    // Không lái R10 lệch khỏi vị trí buông: chỉ nhận chỗ đáp trong
    // 2 cm (kẹp mép bàn), xa hơn thì đáp ngay tại XZ buông.
    handFreeLanding = !vertical
      ? r10Landing
      : r10Landing && Math.hypot(r10Landing[0] - point.x, r10Landing[1] - point.z) <= 0.02
        ? r10Landing
        : [point.x, point.z];
  }
  // Vòng 30a: cao độ đáp khi có verdict gắn lại (miệng bình 0,016 m / đĩa
  // cân 0,068 m / móc lực kế 0,025 m); Vòng 31: verdict lưới = mặt lưới
  // 0,093 m. Không có verdict → mặt bàn (0) như cũ; đáp kệ → mặt kệ 0,138 m.
  // Vòng 58 đòn 1: cao độ slot lấy từ handRedockLandingYM (một nguồn
  // sự thật — đĩa ma dự đoán lúc cầm dùng cùng hàm này); giá trị
  // 0,068/0,025/0,016 giữ nguyên Vòng 30a.
  const redockDockY = handRedock
    ? handRedockLandingYM(handRedock.slot, handRedock.gateId)
    : 0;
  const dockY = shelfLanding ? SHELF_Y_M : handGauze ? GAUZE_SURFACE_Y_M : redockDockY;
  // Vòng 52: điểm đáp DỰ ĐOÁN lúc tạo vòng rơi (điểm buông + độ trôi) —
  // viewport hiện đĩa ma ở đó trong lúc rơi. Cùng một nguồn điểm đáp
  // như R10/verdict (không tính lại kiểu khác):
  //  - verdict ống đong/gắn lại → tâm đích (x/z của verdict);
  //  - verdict lưới → vị trí lưới đã snap (mặt lưới 0,093 m);
  //  - đáp kệ → điểm buông kẹp trong vùng kệ, mặt kệ 0,138 m;
  //  - R10 → chỗ đáp trống đã tìm (mặt bàn);
  //  - không có gì → điểm buông + độ trôi (mặt bàn).
  const landing: [number, number, number] = handVerdict
    ? [handVerdict.centreX, 0.016, handVerdict.centreZ]
    : handRedock
      ? [handRedock.centreX, redockDockY, handRedock.centreZ]
      : handGauze
        ? [handGauze.pos[0], GAUZE_SURFACE_Y_M, handGauze.pos[2]]
        : shelfLanding
          ? [point.x, SHELF_Y_M, SHELF_Z_M]
          : stagingTarget
            ? [stagingTarget[0], 0, stagingTarget[1]]
            : handFreeLanding
            ? [handFreeLanding[0], 0, handFreeLanding[1]]
            : [point.x + driftX, 0, point.z + driftZ];
  // Vòng 60 (§2.1-2): log sai số Z lúc buông — đích lấy sẵn từ landing ở
  // trên (tâm verdict / tâm lưới / điểm R10 / điểm khay), chỉ log, không
  // đổi hành vi buông. Kênh log: console.info '[V60-Z]' ở dev (cùng mẫu
  // guard process.env của benchMath) + bản ghi zErrorLog trên drop session
  // để script/harness đọc số thật; không hiện lên UI học sinh.
  const zSlot = handRedock
    ? handRedock.slot
    : handVerdict
      ? 'inside-vessel'
      : handGauze
        ? 'on-gauze'
        : shelfLanding
          ? 'shelf'
          : stagingLanding
            ? 'staging'
            : 'bench';
  const zErrorLog = computeHandDropZErrorLog(point, landing, zSlot);
  if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
    console.info(
      '[V60-Z]',
      zErrorLog.dxM.toFixed(3),
      zErrorLog.dzM.toFixed(3),
      zErrorLog.heightM.toFixed(3),
      zErrorLog.slot,
    );
  }
  return {
    instanceId,
    y: releaseHeightM,
    vy: Math.min(0, velocity.y),
    vx: 0,
    vz: 0,
    curX: point.x,
    curZ: point.z,
    lastT: ctx.nowMs,
    createdMs: ctx.nowMs,
    dockY,
    handVerdict,
    handRedock,
    handGauze,
    handFreeLanding,
    releaseHeightM,
    shelfSlotFlipped: false,
    shelfLanding,
    landing,
    shelfFullFallback,
    stagingLanding,
    stagingTarget,
    zErrorLog,
  };
}

// ---------------------------------------------------------------------------
// commitRotationEffects — commitHandRotation hôm nay (App.tsx:2959-2992)
// tách thành effects: commit-rotation (yaw = startYawRad + accumYawRad) +
// commit-incident-angle khi SLB/PRM và góc đổi (làm tròn 1°, kẹp [min, max]).
// Không phát commit-position — vị trí do 'move' lo.
// ---------------------------------------------------------------------------

function commitRotationEffects(
  rot: HandSessionRotate,
  ctx: HandSessionContext,
): HandSessionEffect[] {
  const effects: HandSessionEffect[] = [];
  const nextYaw = rot.startYawRad + rot.accumYawRad;
  effects.push({ kind: 'commit-rotation', instanceId: rot.instanceId, yawRad: nextYaw });
  if (rot.startAngleDeg !== null) {
    const nextAngle = Math.min(
      rot.angleMaxDeg,
      Math.max(
        rot.angleMinDeg,
        Math.round(rot.startAngleDeg + (rot.accumYawRad * 180) / Math.PI),
      ),
    );
    const inst = ctx.instances.find((i) => i.instanceId === rot.instanceId);
    if (inst && inst.instanceState.incidentAngleDeg !== nextAngle) {
      effects.push({
        kind: 'commit-incident-angle',
        instanceId: rot.instanceId,
        angleDeg: nextAngle,
      });
    }
  }
  return effects;
}

// ---------------------------------------------------------------------------
// Reducer — toàn bộ quyết định của handleHandEvent hôm nay, với cùng luật,
// chỉ khác 3 điểm (đây chính là phần sửa lỗi — xem thiết kế §2.2c):
//  1. 'move' → chỉ phát commit-position (không viết yaw).
//  2. 'rotate'/'rotate-end' → chỉ phát commit-rotation (+ commit-incident-angle).
//  3. 'release'/'place'/'tracking-lost' → tạo drop session; vòng rơi do
//     stepHandDrop tick, chỉ phát commit-position (+ dock khi landed).
// ---------------------------------------------------------------------------

/** GĐ1 14/12/2026: bắt đầu dwell bấm nút — vòng tiến trình từ 0. */
function startButtonDwell(
  state: HandSessionState,
  anchor: HandButtonAnchor,
  ctx: HandSessionContext,
): HandSessionResult {
  return {
    state: {
      ...state,
      buttonDwell: {
        anchor,
        startedMs: ctx.nowMs,
        fired: false,
        lastProgress: 0,
      },
    },
    effects: [
      {
        kind: 'dispatch-button-dwell',
        buttonId: anchor.buttonId,
        instanceId: anchor.instanceId,
        progress: 0,
      },
    ],
  };
}

/**
 * GĐ1 P1-1 14/12/2026: bắt đầu kéo slider/van — giá trị đầu đọc từ
 * instanceState[stateKey] (cùng state chuột inspector ghi). Không đọc
 * được số hữu hạn (neo sai stateKey / state chưa khởi tạo) thì khóa
 * affordance tới khi buông thay vì cầm vật cha hay bịa giá trị đầu.
 */
function startSliderDrag(
  state: HandSessionState,
  anchor: HandSliderAnchor,
  point: BenchPoint,
  ctx: HandSessionContext,
): HandSessionResult {
  const inst = ctx.instances.find((i) => i.instanceId === anchor.instanceId);
  const raw = inst
    ? (inst.instanceState as Record<string, unknown>)[anchor.stateKey]
    : undefined;
  const startValue = typeof raw === 'number' ? raw : Number.NaN;
  if (!inst || !Number.isFinite(startValue)) {
    return { state: { ...state, affordanceTieLock: true }, effects: [] };
  }
  const clampedStart = Math.min(anchor.max, Math.max(anchor.min, startValue));
  return {
    state: {
      ...state,
      sliderDrag: {
        anchor,
        startPoint: point,
        startValue: clampedStart,
        lastValue: clampedStart,
        committed: false,
      },
    },
    effects: [
      {
        kind: 'dispatch-slider-drag-state',
        sliderId: anchor.sliderId,
        instanceId: anchor.instanceId,
        active: true,
        value: clampedStart,
      },
    ],
  };
}

/** Iron Man Ngày 3: bắt đầu kéo dây từ cọc nguồn. */
function startWireDrag(
  state: HandSessionState,
  source: HandTerminalAnchor,
): HandSessionResult {
  return {
    state: { ...state, wireDrag: { source, lastHoverKey: 'none' } },
    effects: [
      {
        kind: 'dispatch-wire-drag-state',
        active: true,
        source: {
          instanceId: source.instanceId,
          terminalId: source.terminalId,
          labelShortVi: source.labelShortVi,
        },
        hover: { kind: 'none' },
      },
    ],
  };
}

/** Iron Man Ngày 3: bắt đầu dwell van — vòng tiến trình từ 0. */
function startValveDwell(
  state: HandSessionState,
  anchor: HandValveAnchor,
  ctx: HandSessionContext,
  aimHeightM = anchor.heightM,
): HandSessionResult {
  return {
    state: {
      ...state,
      valveDwell: { anchor, startedMs: ctx.nowMs, fired: false, lastProgress: 0, outSinceMs: null, pausedMs: 0, startHeightM: aimHeightM, liftStreak: 0 },
    },
    effects: [
      {
        kind: 'dispatch-valve-dwell',
        valveId: anchor.valveId,
        instanceId: anchor.instanceId,
        progress: 0,
      },
    ],
  };
}

/** Khóa hover dây để chỉ phát effect khi đích/màu đổi. */
function wireHoverKey(hover: HandWireHover): string {
  switch (hover.kind) {
    case 'none':
      return 'none';
    case 'valid':
      return `valid:${hover.anchor.instanceId}:${hover.anchor.terminalId}`;
    case 'invalid':
      return `invalid:${hover.reason}:${hover.anchor.instanceId}:${hover.anchor.terminalId}`;
    case 'ambiguous':
      return `ambiguous:${hover.anchors.map((a) => `${a.instanceId}:${a.terminalId}`).join('|')}`;
  }
}

/** Iron Man Ngày 4: ẩn nhãn chỉ tay + reset tracker (cầm vật/affordance). */
function clearPointLabel(state: HandSessionState): HandSessionResult {
  if (!state.pointHold) return { state, effects: [] };
  return {
    state: { ...state, pointHold: null },
    effects:
      state.pointHold.label != null
        ? [{ kind: 'dispatch-point-label', label: null }]
        : [],
  };
}

export function applyHandEvent(
  state: HandSessionState,
  event: HandEvent,
  ctx: HandSessionContext,
): HandSessionResult {
  if (event.type === 'grab') {
    // GĐ1 14/12/2026 + Ngày 3: affordance đang giữ quyền
    // (dwell/kéo/hòa/kéo dây) thì 'grab' thứ hai không được cướp —
    // một chủ tại một thời điểm, khóa họ cử chỉ khi đang kéo dây.
    if (
      state.buttonDwell ||
      state.sliderDrag ||
      state.wireDrag ||
      state.valveDwell ||
      state.knobTwist ||
      state.affordanceTieLock ||
      state.funcPending
    ) {
      return { state, effects: [] };
    }
    // Arbitration affordance bộ phận con — chỉ khi tay rảnh (không cầm
    // vật, không twist): chụm giữ (≥220 ms, panel đã xác nhận) trúng
    // hitbox nút/slider/cọc dây/van thì affordance thắng cầm vật cha.
    // Nhiều họ cùng trúng: tâm gần nhất thắng rõ (chênh ≥
    // HAND_AFFORDANCE_TIE_M), hòa thì không đoán — khóa tới khi buông.
    // Riêng cọc dây hòa nhau (PSU 17 mm/DMM 24 mm) cũng khóa như vậy.
    if (!state.grab && !state.rotate && !event.forceParentGrab) {
      // Điểm ngắm đầu ngón chụm cho affordance; cầm vật cha vẫn lm9.
      const aim = event.aimPoint ?? event.point;
      const btn =
        ctx.buttonAnchors && ctx.buttonAnchors.length > 0
          ? findHandButtonPress(ctx.buttonAnchors, aim)
          : null;
      const sld =
        ctx.sliderAnchors && ctx.sliderAnchors.length > 0
          ? findHandSliderPress(ctx.sliderAnchors, aim)
          : null;
      const termPick =
        ctx.terminalAnchors && ctx.terminalAnchors.length > 0
          ? pickHandTerminal(ctx.terminalAnchors, aim)
          : ({ kind: 'none' } as const);
      let vlv =
        ctx.valveAnchors && ctx.valveAnchors.length > 0
          ? findHandValvePress(ctx.valveAnchors, aim)
          : null;
      // Vòng 3: aim dưới khóa >25 mm + sát tâm thân = cầm thân phễu/
      // bình, không dwell van (aim Z mở làm thân cùng XZ với khóa).
      if (vlv && handFuncEnabled() && aim.heightM < vlv.heightM - 0.04) {
        const inst = ctx.instances.find((i) => i.instanceId === vlv!.instanceId);
        if (inst && Math.hypot(aim.x - inst.transform.positionM[0], aim.z - inst.transform.positionM[2]) < 0.045) {
          vlv = null;
        }
      }
      if (termPick.kind === 'ambiguous' && !btn && !sld && !vlv) {
        // Vòng 3: thân vật cách đều 2 cọc (PSU/điện trở) → hòa, nhưng
        // aim nghiêng thân thì chờ phân xử nhấc/kéo thay khóa cứng;
        // giữ yên/kéo ngang vẫn khóa không đoán (anchor null).
        if (handFuncEnabled()) {
          const near = (ctx.terminalAnchors ?? [])
            .map((a) => ({ a, d: Math.hypot(aim.x - a.x, aim.z - a.z, aim.heightM - a.heightM) }))
            .sort((x, y) => x.d - y.d)[0];
          const inst = near
            ? ctx.instances.find((i) => i.instanceId === near.a.instanceId)
            : undefined;
          if (near && inst) {
            const dBody = Math.hypot(aim.x - inst.transform.positionM[0], aim.z - inst.transform.positionM[2]);
            if (near.d > dBody - 0.016) {
              return {
                state: { ...state, funcPending: { anchor: null, bodyLeaning: true, startedMs: ctx.nowMs, startAim: aim, prevAim: aim } },
                effects: [],
              };
            }
          }
        }
        return { state: { ...state, affordanceTieLock: true }, effects: [] };
      }
      // Gói chức năng 24/12 tối: chụm trong vùng tiệm cận 60 mm của
      // van/cọc mà trượt hitbox → KHÔNG cầm vật cha (đúng lỗi user:
      // định vặn khóa lại nhấc cả vật), khóa tới khi buông, vòng dẫn
      // đường chỉ điểm đúng để chụm lại.
      if (handFuncEnabled() && !btn && !sld && !vlv && termPick.kind !== 'hit') {
        const nearFunc = [...(ctx.valveAnchors ?? []), ...(ctx.terminalAnchors ?? [])].some(
          (a) =>
            Math.hypot(aim.x - a.x, aim.z - a.z) <= HAND_FUNC_APPROACH_RADIUS_M &&
            Math.abs(aim.heightM - a.heightM) <= 0.055,
        );
        // Vòng 3: aim nghiêng hẳn về thân vật (gần tâm vật hơn mọi
        // cọc gần đó −16 mm) là ý định cầm thân — không khóa tiệm cận.
        const valveBodyLeaning = (ctx.valveAnchors ?? []).some((a) => {
          const inst = ctx.instances.find((i) => i.instanceId === a.instanceId);
          return !!inst && aim.heightM < a.heightM - 0.04 &&
            Math.hypot(aim.x - inst.transform.positionM[0], aim.z - inst.transform.positionM[2]) < 0.045;
        });
        const bodyLeaning = valveBodyLeaning || (ctx.terminalAnchors ?? []).some((a) => {
          const inst = ctx.instances.find((i) => i.instanceId === a.instanceId);
          if (!inst) return false;
          const dTerm = Math.hypot(aim.x - a.x, aim.z - a.z, aim.heightM - a.heightM);
          const dBody = Math.hypot(aim.x - inst.transform.positionM[0], aim.z - inst.transform.positionM[2]);
          return dTerm <= HAND_FUNC_APPROACH_RADIUS_M && dTerm > dBody - 0.016;
        });
        if (nearFunc && !bodyLeaning) {
          // Vòng 4: chụm tiệm cận van trượt hitbox (σ20 hụt 9,5% khóa
          // cứng) → chờ phân xử: aim vào hitbox/giữ yên = dwell van,
          // nhấc = cầm thân. Cọc tiệm cận giữ khóa như cũ.
          const nearValve = (ctx.valveAnchors ?? [])
            .filter((a) => Math.hypot(aim.x - a.x, aim.z - a.z) <= HAND_FUNC_APPROACH_RADIUS_M &&
              Math.abs(aim.heightM - a.heightM) <= 0.055)
            .sort((a, b) => Math.hypot(aim.x - a.x, aim.z - a.z) - Math.hypot(aim.x - b.x, aim.z - b.z))[0];
          const nearTerm = (ctx.terminalAnchors ?? []).some((a) =>
            Math.hypot(aim.x - a.x, aim.z - a.z) <= HAND_FUNC_APPROACH_RADIUS_M &&
            Math.abs(aim.heightM - a.heightM) <= 0.055);
          if (nearValve && !nearTerm) {
            return {
              state: { ...state, funcPending: { anchor: null, valveAnchor: nearValve, startedMs: ctx.nowMs, startAim: aim, prevAim: aim } },
              effects: [],
            };
          }
          return { state: { ...state, affordanceTieLock: true }, effects: [] };
        }
      }
      type Candidate =
        | { kind: 'button'; d: number; anchor: HandButtonAnchor }
        | { kind: 'slider'; d: number; anchor: HandSliderAnchor }
        | { kind: 'terminal'; d: number; anchor: HandTerminalAnchor }
        | { kind: 'valve'; d: number; anchor: HandValveAnchor };
      const candidates: Candidate[] = [];
      if (btn) candidates.push({ kind: 'button', d: handAnchorDistanceM(btn, aim), anchor: btn });
      if (sld) candidates.push({ kind: 'slider', d: handAnchorDistanceM(sld, aim), anchor: sld });
      if (termPick.kind === 'hit') candidates.push({ kind: 'terminal', d: termPick.distanceM, anchor: termPick.anchor });
      if (vlv) candidates.push({ kind: 'valve', d: handAnchorDistanceM(vlv, aim), anchor: vlv });
      if (candidates.length > 0) {
        candidates.sort((a, b) => a.d - b.d);
        const [winner, runnerUp] = candidates;
        if (runnerUp && runnerUp.d - winner.d < handAffordanceTieM()) {
          return { state: { ...state, affordanceTieLock: true }, effects: [] };
        }
        switch (winner.kind) {
          case 'button': {
            // Iron Man Ngày 4: núm cycle + mẫu góc lăn + cờ bật =
            // phiên vặn cổ tay thay dwell (buông chưa nhảy nấc mà
            // giữ đủ dwell vẫn bấm +1 ở nhánh release — parity).
            const knobSample = event.knob;
            if (
              ctx.knobEnabled &&
              knobSample &&
              Number.isFinite(knobSample.rollDeg) &&
              isHandKnobButton(winner.anchor.buttonId)
            ) {
              const cleared = clearPointLabel(state);
              return {
                state: {
                  ...cleared.state,
                  knobTwist: beginHandKnobTwist({
                    buttonId: winner.anchor.buttonId,
                    instanceId: winner.anchor.instanceId,
                    sample: knobSample,
                    point: event.point,
                    nowMs: ctx.nowMs,
                  }),
                },
                effects: [
                  ...cleared.effects,
                  {
                    kind: 'dispatch-knob-state',
                    active: true,
                    buttonId: winner.anchor.buttonId,
                    instanceId: winner.anchor.instanceId,
                    clutchNeeded: false,
                  },
                ],
              };
            }
            return startButtonDwell(state, winner.anchor, ctx);
          }
          case 'slider':
            return startSliderDrag(state, winner.anchor, aim, ctx);
          case 'terminal': {
            if (handFuncEnabled()) {
              const inst = ctx.instances.find((i) => i.instanceId === winner.anchor.instanceId);
              if (inst) {
                const dBody = Math.hypot(
                  aim.x - inst.transform.positionM[0],
                  aim.z - inst.transform.positionM[2],
                );
                const dTerm3 = Math.hypot(aim.x - winner.anchor.x, aim.z - winner.anchor.z, aim.heightM - winner.anchor.heightM);
                const centerToTerm = Math.hypot(
                  inst.transform.positionM[0] - winner.anchor.x,
                  inst.transform.positionM[2] - winner.anchor.z,
                );
                if (
                  dTerm3 > dBody - 0.016 ||
                  aim.heightM - winner.anchor.heightM > 0.012 ||
                  centerToTerm < 0.055
                ) {
                  return {
                    state: {
                      ...state,
                      funcPending: {
                        anchor: winner.anchor,
                        bodyLeaning: dTerm3 > dBody - 0.016,
                        startedMs: ctx.nowMs, startAim: aim, prevAim: aim,
                      },
                    },
                    effects: [],
                  };
                }
              }
            }
            return startWireDrag(state, winner.anchor);
          }
          case 'valve': {
            // Vòng 4: aim trong hitbox van nhưng thấp hơn khóa >10 mm
            // và sát tâm thân = có thể đang cầm thân phễu/bình (aim
            // thân lọt hitbox ~9% đo B) → chờ nhấc/giữ yên phân xử.
            if (handFuncEnabled() && aim.heightM < winner.anchor.heightM - 0.01) {
              const inst = ctx.instances.find((i) => i.instanceId === winner.anchor.instanceId);
              if (inst && Math.hypot(aim.x - inst.transform.positionM[0], aim.z - inst.transform.positionM[2]) < 0.045) {
                return {
                  state: { ...state, funcPending: { anchor: null, valveAnchor: winner.anchor, bodyLeaning: true, startedMs: ctx.nowMs, startAim: aim, prevAim: aim } },
                  effects: [],
                };
              }
            }
            return startValveDwell(state, winner.anchor, ctx, aim.heightM);
          }
        }
      }
      if (termPick.kind === 'ambiguous') {
        return { state: { ...state, affordanceTieLock: true }, effects: [] };
      }
    }
    // Vòng 47: kèm điểm thô — findNearest đánh giá 2 ứng viên (vật kệ
    // bằng điểm đã dính, vật bàn bằng điểm thô).
    const target = findNearestHandTarget(
      ctx.instances,
      event.point.x,
      event.point.z,
      event.point.heightM,
      ctx.workflowAssetIds,
      state.lastReleased,
      ctx.nowMs,
      event.rawPoint,
    );
    if (!target) {
      // Vòng 63 (QĐ-23, hint bestD): chụm lại trong cửa sổ cầm lại
      // HAND_REGRAB_WINDOW_MS (300 ms) mà vật vừa buông còn visible nhưng
      // findNearestHandTarget không cầm lại được (vật đã rơi ngoài 20 cm
      // bestD — bestD không nới) → hint riêng thay câu chung chung.
      const lastReleased = state.lastReleased;
      const lastInst = lastReleased
        ? ctx.instances.find((i) => i.instanceId === lastReleased.instanceId)
        : undefined;
      const regrabTooFar =
        lastReleased !== null &&
        ctx.nowMs - lastReleased.atMs < HAND_REGRAB_WINDOW_MS &&
        lastInst !== undefined &&
        lastInst.visible;
      return {
        state,
        effects: [
          {
            kind: 'notify',
            message: regrabTooFar
              ? ctx.translateFn('layout.handRegrabTooFar')
              : ctx.translateFn('layout.handNoDeviceTouched'),
            level: 'info',
          },
        ],
      };
    }
    // GĐ1 (§2.5): neo lúc chụm. Vòng 30a: ghi trạng thái gắn lúc cầm.
    const attachedParentId = target.instanceState.attachedToInstanceId ?? null;
    const attachedSlot = target.instanceState.attachmentSlot ?? 'bench';
    const isAttachedAtGrab =
      attachedParentId !== null && attachedSlot !== 'bench' && attachedSlot !== 'shelf';
    const grab: HandSessionGrab = {
      instanceId: target.instanceId,
      lastCommitMs: 0,
      grabAnchor: {
        handPoint: event.point,
        objectPos: [
          target.transform.positionM[0],
          target.transform.positionM[1],
          target.transform.positionM[2],
        ],
      },
      lastMoveMs: ctx.nowMs,
      attachedAtGrab: isAttachedAtGrab
        ? { parentInstanceId: attachedParentId, slot: attachedSlot }
        : null,
      pullState: isAttachedAtGrab ? 'attached' : 'free',
      pullAnchor: isAttachedAtGrab ? event.point : null,
      grabStartedMs: ctx.nowMs,
      maxPullDistanceM: 0,
    };
    // Vòng 36 (KT-02a): cầm lại vật đang rơi → xóa drop session của nó
    // khỏi map; vòng rơi "ma" không được commit/dock/commit-slot sau lúc
    // cầm lại nữa (vòng rAF tự dừng khi map rỗng — không cần cancelAnimationFrame).
    const nextDrops = { ...state.drops };
    delete nextDrops[target.instanceId];
    // 12/12/2026 (rà đường buông): grab vật mới khi grab cũ còn sống
    // (panel thường chặn, nhưng lệch trạng thái holding/grab sau tắt-mở
    // camera, reset, xóa vật thì tới được đây) — vật cũ trước đây bị
    // ghi đè grab và treo ở cao độ đang cầm vĩnh viễn. Vật cũ còn gắn
    // trong cha (pullState 'attached') thì ở yên; còn lại cho rơi nhẹ
    // tại vị trí logic hiện tại của nó xuống mặt đỡ/khớp bên dưới
    // (createHandDropSession tự xét verdict tự nhiên: lưới/kệ/khay/R10).
    const prevGrab = state.grab;
    if (
      prevGrab &&
      prevGrab.instanceId !== target.instanceId &&
      prevGrab.pullState !== 'attached'
    ) {
      const prevInst = ctx.instances.find((i) => i.instanceId === prevGrab.instanceId);
      if (prevInst) {
        const prevDrop = createHandDropSession(
          prevGrab.instanceId,
          {
            x: prevInst.transform.positionM[0],
            z: prevInst.transform.positionM[2],
            heightM: Math.max(0, prevInst.transform.positionM[1]),
          },
          { x: 0, y: 0, z: 0 },
          ctx,
        );
        if (prevDrop) nextDrops[prevGrab.instanceId] = prevDrop;
      }
    }
    // Vòng 46 (lấy vật khỏi kệ — chiều 1/2 của reconcile kệ): vật đang ở
    // kệ thì đổi slot sang 'bench' NGAY lúc cầm (trước mọi commit-position),
    // vì reconcile (App.tsx:1913) sẽ kéo vật về kệ mỗi lần render nếu slot
    // còn 'shelf' — tay không kéo vật ra khỏi kệ được. displayScale về 1:1
    // nhờ khối scale-restore của reconcile (App.tsx:1822). Cùng mẫu "lấy từ
    // kệ xuống bàn" của chuột (App.tsx:1192–1225).
    const effects: HandSessionEffect[] = [];
    if (target.instanceState.attachmentSlot === 'shelf') {
      effects.push({ kind: 'commit-slot', instanceId: target.instanceId, slot: 'bench' });
    }
    effects.push(
      { kind: 'select-instance', instanceId: target.instanceId },
      // Vòng 52: kèm grabAnchor để tầng trực quan damp vật về
      // applyGrabDelta(anchor) thay vì heldPoint thô (nhảy tâm ≤ 20 cm).
      { kind: 'dispatch-grab-state', heldInstanceId: target.instanceId, grabAnchor: grab.grabAnchor },
      {
        kind: 'notify',
        message: ctx.translateFn('layout.handHoldingNamed', {
          name: target.customLabel ?? target.assetId,
        }),
        level: 'info',
      },
    );
    // P1 kiểm định rót/khuấy 21/12: θ₀ chốt NGAY lúc chụm cầm
    // (mẫu góc lăn kèm sự kiện grab), không chờ mẫu move đầu tiên —
    // cầm cốc khi cổ tay đã lăn sẵn không còn lệch mốc ngưỡng 28°.
    const grabArch = ctx.resolveArchetype(target);
    const pourStirAtGrab =
      event.knob &&
      Number.isFinite(event.knob.rollDeg) &&
      ((ctx.pourEnabled && isLiquidVesselArchetype(grabArch)) ||
        (ctx.stirEnabled && isStirRodArchetype(grabArch)))
        ? beginHandPourStir(target.instanceId, event.knob.rollDeg, ctx.nowMs, grab.grabStartedMs)
        : null;
    return {
      state: { ...state, grab, drops: nextDrops, pourStir: pourStirAtGrab },
      effects,
    };
  }

  if (event.type === 'move') {
    const aim = event.aimPoint ?? event.point;
    state = { ...state, lastMoveAim: { aim, atMs: ctx.nowMs } };
    // Vòng 3: giải quyết chờ phân xử cầm thân vs kéo dây theo chuyển
    // động đầu tiên rõ ràng sau chụm.
    if (state.funcPending) {
      let pending = state.funcPending;
      // Vòng 4 (đo B vòng 3): khi nhấc thân, aim Z nhảy rời rạc
      // 0 → −50 mm trong MỘT khung qua mapper (vùng dính/đóng băng
      // Z) — bước nhảy một khung chủ đạo Z + đang nâng không phải
      // kéo ngang: dời mốc startAim theo bước nhảy để pull không
      // tính nó. Kéo dây thật là chuyển động ngang bền vững nhiều
      // khung; kéo nhanh bị dời mốc thì chốt giữ-yên vẫn mở kéo dây.
      const prevAim = pending.prevAim ?? pending.startAim;
      const stepX = aim.x - prevAim.x;
      const stepZ = aim.z - prevAim.z;
      // Aim Z còn dao động 0 ↔ −50 mm khung-kề-khung (DepthTrust
      // đóng/mở) nên dời mốc cả hai chiều nhảy, không đòi đang nâng.
      if (Math.abs(stepZ) > 0.028 && Math.abs(stepZ) > 2 * Math.abs(stepX)) {
        pending = {
          ...pending,
          startAim: { ...pending.startAim, x: pending.startAim.x + stepX, z: pending.startAim.z + stepZ },
        };
      }
      pending = { ...pending, prevAim: aim };
      const liftM = aim.heightM - pending.startAim.heightM;
      const pullM = Math.hypot(aim.x - pending.startAim.x, aim.z - pending.startAim.z);
      if (liftM > 0.035 && liftM >= pullM) {
        return applyHandEvent(
          { ...state, funcPending: null },
          { type: 'grab', point: event.point, aimPoint: aim, forceParentGrab: true },
          ctx,
        );
      }
      const holdMs = pending.bodyLeaning ? 900 : pending.valveAnchor ? 600 : 500;
      if (pending.valveAnchor) {
        const freshValve =
          ctx.valveAnchors?.find(
            (a) => a.valveId === pending.valveAnchor!.valveId && a.instanceId === pending.valveAnchor!.instanceId,
          ) ?? pending.valveAnchor;
        const inHit = isHandValveHit(freshValve, aim) && aim.heightM >= freshValve.heightM - 0.01;
        if (inHit && !pending.bodyLeaning) {
          return startValveDwell({ ...state, funcPending: null }, freshValve, ctx, aim.heightM);
        }
        if (inHit && ctx.nowMs - pending.startedMs >= 250) {
          return startValveDwell({ ...state, funcPending: null }, freshValve, ctx, aim.heightM);
        }
        if (ctx.nowMs - pending.startedMs >= holdMs) {
          if (
            Math.hypot(aim.x - freshValve.x, aim.z - freshValve.z) <= HAND_FUNC_APPROACH_RADIUS_M &&
            Math.abs(aim.heightM - freshValve.heightM) <= 0.08
          ) {
            return startValveDwell({ ...state, funcPending: null }, freshValve, ctx, aim.heightM);
          }
          return { state: { ...state, funcPending: null, affordanceTieLock: true }, effects: [] };
        }
        return { state: { ...state, funcPending: pending }, effects: [] };
      }
      // Đang nhấc rõ (lift >20 mm) thì không chốt kéo dây theo pull
      // ngang lẫn theo giờ — chờ lift >35 mm chốt cầm thân; trần
      // cứng hold+700 ms tránh treo chờ vô hạn.
      const elapsedMs = ctx.nowMs - pending.startedMs;
      if (
        (pullM > 0.045 && liftM <= 0.02) ||
        (elapsedMs >= holdMs && liftM <= 0.015) ||
        elapsedMs >= holdMs + 700
      ) {
        if (!pending.anchor) {
          return { state: { ...state, funcPending: null, affordanceTieLock: true }, effects: [] };
        }
        const fresh =
          ctx.terminalAnchors?.find(
            (a) => a.instanceId === pending.anchor!.instanceId && a.terminalId === pending.anchor!.terminalId,
          ) ?? pending.anchor;
        return startWireDrag({ ...state, funcPending: null }, fresh);
      }
      return { state: { ...state, funcPending: pending }, effects: [] };
    }
    // Iron Man Ngày 4: đang vặn núm — mỗi khung là 1 mẫu góc lăn;
    // nhảy nấc khi tích lũy đủ 30°, clutch đổi trạng thái mới phát
    // effect nhãn. Không commit vị trí vật cha (khóa họ cử chỉ).
    if (state.knobTwist) {
      const twist = state.knobTwist;
      if (!event.knob) return { state, effects: [] };
      const upd = updateHandKnobTwist(twist, event.knob, event.point, ctx.nowMs);
      const effects: HandSessionEffect[] = [];
      for (let i = 0; i < Math.abs(upd.steps); i += 1) {
        effects.push({
          kind: 'dispatch-knob-step',
          buttonId: twist.buttonId,
          instanceId: twist.instanceId,
          direction: upd.steps > 0 ? 1 : -1,
        });
      }
      if (upd.clutchChanged) {
        effects.push({
          kind: 'dispatch-knob-state',
          active: true,
          buttonId: twist.buttonId,
          instanceId: twist.instanceId,
          clutchNeeded: upd.state.clutchNeeded,
        });
      }
      if (upd.state === twist && effects.length === 0) {
        return { state, effects: [] };
      }
      return { state: { ...state, knobTwist: upd.state }, effects };
    }
    // GĐ1 14/12/2026: dwell bấm nút — mỗi khung 'move' là 1 mẫu: còn
    // trong hitbox thì vòng tiến theo thời gian thật (rớt khung không
    // reset, jitter trong hitbox không reset); rời hitbox trước khi đầy
    // vòng = hủy không bấm; đầy vòng = bấm đúng 1 lần rồi chốt fired
    // (giữ tiếp không bấm lại — nút cycle không nhảy nhiều nấc).
    if (state.buttonDwell) {
      const dwell = state.buttonDwell;
      if (dwell.fired) return { state, effects: [] };
      // Neo tươi từ ctx (vật có thể đã dời bằng chuột); không còn neo
      // trong ctx thì dùng neo lúc bắt đầu (không hủy oan vì ctx thiếu).
      const fresh =
        ctx.buttonAnchors?.find(
          (a) =>
            a.buttonId === dwell.anchor.buttonId &&
            a.instanceId === dwell.anchor.instanceId,
        ) ?? dwell.anchor;
      if (!isHandButtonHit(fresh, aim)) {
        return {
          state: { ...state, buttonDwell: null, affordanceTieLock: true },
          effects: [
            {
              kind: 'dispatch-button-dwell',
              buttonId: dwell.anchor.buttonId,
              instanceId: dwell.anchor.instanceId,
              progress: null,
            },
          ],
        };
      }
      const progress = (ctx.nowMs - dwell.startedMs) / HAND_BUTTON_DWELL_MS;
      if (progress >= 1) {
        return {
          state: {
            ...state,
            buttonDwell: { ...dwell, fired: true, lastProgress: 1 },
          },
          effects: [
            {
              kind: 'dispatch-button-dwell',
              buttonId: dwell.anchor.buttonId,
              instanceId: dwell.anchor.instanceId,
              progress: 1,
            },
            {
              kind: 'dispatch-button-press',
              buttonId: dwell.anchor.buttonId,
              instanceId: dwell.anchor.instanceId,
            },
            {
              kind: 'dispatch-button-dwell',
              buttonId: dwell.anchor.buttonId,
              instanceId: dwell.anchor.instanceId,
              progress: null,
            },
          ],
        };
      }
      const clamped = Math.max(0, progress);
      if (clamped - dwell.lastProgress < 0.02) return { state, effects: [] };
      return {
        state: {
          ...state,
          buttonDwell: { ...dwell, lastProgress: clamped },
        },
        effects: [
          {
            kind: 'dispatch-button-dwell',
            buttonId: dwell.anchor.buttonId,
            instanceId: dwell.anchor.instanceId,
            progress: clamped,
          },
        ],
      };
    }
    // GĐ1 P1-1 14/12/2026: kéo slider/van — giá trị theo chiếu trục +
    // vùng chết 6 mm (handSliderDragValue); chỉ phát effect khi giá trị
    // chốt bước đổi (như chuột onChange). Kéo >12 mm = committed (hủy
    // tap). Không commit vị trí vật cha trong lúc kéo.
    if (state.sliderDrag) {
      const drag = state.sliderDrag;
      const fresh =
        ctx.sliderAnchors?.find(
          (a) =>
            a.sliderId === drag.anchor.sliderId &&
            a.instanceId === drag.anchor.instanceId,
        ) ?? drag.anchor;
      const value = handSliderDragValue(
        fresh,
        drag.startValue,
        drag.startPoint,
        event.point,
      );
      const distM = Math.hypot(
        aim.x - drag.startPoint.x,
        aim.heightM - drag.startPoint.heightM,
        aim.z - drag.startPoint.z,
      );
      const committed = drag.committed || distM > HAND_SLIDER_TAP_CANCEL_M;
      if (value === drag.lastValue && committed === drag.committed) {
        return { state, effects: [] };
      }
      return {
        state: {
          ...state,
          sliderDrag: { ...drag, lastValue: value, committed },
        },
        effects:
          value === drag.lastValue
            ? []
            : [
                {
                  kind: 'dispatch-slider-value' as const,
                  sliderId: drag.anchor.sliderId,
                  instanceId: drag.anchor.instanceId,
                  stateKey: drag.anchor.stateKey,
                  value,
                },
              ],
      };
    }
    // Iron Man Ngày 3: đang kéo dây — hover chỉ đổi màu/nhãn đích,
    // không nối, không commit vị trí vật cha (khóa họ cử chỉ).
    if (state.wireDrag) {
      const drag = state.wireDrag;
      const freshSource =
        ctx.terminalAnchors?.find(
          (a) =>
            a.instanceId === drag.source.instanceId &&
            a.terminalId === drag.source.terminalId,
        ) ?? drag.source;
      const hover = handWireHover(
        freshSource,
        ctx.terminalAnchors ?? [],
        aim,
      );
      const key = wireHoverKey(hover);
      if (key === drag.lastHoverKey) return { state, effects: [] };
      return {
        state: { ...state, wireDrag: { source: freshSource, lastHoverKey: key } },
        effects: [
          {
            kind: 'dispatch-wire-drag-state',
            active: true,
            source: {
              instanceId: freshSource.instanceId,
              terminalId: freshSource.terminalId,
              labelShortVi: freshSource.labelShortVi,
            },
            hover,
          },
        ],
      };
    }
    // Iron Man Ngày 3: dwell van — cùng luật dwell nút: rời hitbox
    // trước khi đầy vòng = hủy; đầy vòng toggle đúng 1 lần.
    if (state.valveDwell) {
      const dwell = state.valveDwell;
      if (dwell.fired) return { state, effects: [] };
      const fresh =
        ctx.valveAnchors?.find(
          (a) => a.valveId === dwell.anchor.valveId && a.instanceId === dwell.anchor.instanceId,
        ) ?? dwell.anchor;
      if (handFuncEnabled() && aim.heightM - dwell.startHeightM > 0.035) {
        if (dwell.liftStreak + 1 >= 2) {
          const cleared = applyHandEvent(
            { ...state, valveDwell: null },
            { type: 'grab', point: event.point, aimPoint: aim, forceParentGrab: true },
            ctx,
          );
          return {
            state: cleared.state,
            effects: [
              { kind: 'dispatch-valve-dwell', valveId: dwell.anchor.valveId, instanceId: dwell.anchor.instanceId, progress: null },
              ...cleared.effects,
            ],
          };
        }
        return { state: { ...state, valveDwell: { ...dwell, liftStreak: dwell.liftStreak + 1 } }, effects: [] };
      }
      if (!isHandValveHit(fresh, aim)) {
        // Vòng 4: rời hitbox thoáng qua do nhiễu Z (sáng kém hoàn
        // thành dwell chỉ ~35% đo B) → tạm dừng đồng hồ tối đa
        // 250 ms liên tục; rời xa hẳn hoặc quá grace mới hủy.
        const far =
          Math.hypot(aim.x - fresh.x, aim.z - fresh.z) > 0.12 ||
          Math.abs(aim.heightM - fresh.heightM) > 0.12;
        const outSinceMs = dwell.outSinceMs ?? ctx.nowMs;
        if (!far && handFuncEnabled() && ctx.nowMs - outSinceMs <= 400) {
          return { state: { ...state, valveDwell: { ...dwell, outSinceMs } }, effects: [] };
        }
        return {
          state: { ...state, valveDwell: null, affordanceTieLock: true },
          effects: [
            {
              kind: 'dispatch-valve-dwell',
              valveId: dwell.anchor.valveId,
              instanceId: dwell.anchor.instanceId,
              progress: null,
            },
          ],
        };
      }
      const pausedMs = dwell.pausedMs + (dwell.outSinceMs != null ? ctx.nowMs - dwell.outSinceMs : 0);
      const progress = (ctx.nowMs - dwell.startedMs - pausedMs) / HAND_BUTTON_DWELL_MS;
      if (progress >= 1) {
        return {
          state: { ...state, valveDwell: { ...dwell, fired: true, lastProgress: 1, outSinceMs: null, pausedMs } },
          effects: [
            { kind: 'dispatch-valve-dwell', valveId: dwell.anchor.valveId, instanceId: dwell.anchor.instanceId, progress: 1 },
            { kind: 'dispatch-valve-toggle', valveId: dwell.anchor.valveId, instanceId: dwell.anchor.instanceId },
            { kind: 'dispatch-valve-dwell', valveId: dwell.anchor.valveId, instanceId: dwell.anchor.instanceId, progress: null },
          ],
        };
      }
      const clamped = Math.max(0, progress);
      if (clamped - dwell.lastProgress < 0.02) return { state, effects: [] };
      return {
        state: { ...state, valveDwell: { ...dwell, lastProgress: clamped, outSinceMs: null, pausedMs } },
        effects: [
          {
            kind: 'dispatch-valve-dwell',
            valveId: dwell.anchor.valveId,
            instanceId: dwell.anchor.instanceId,
            progress: clamped,
          },
        ],
      };
    }
    if (state.affordanceTieLock) return { state, effects: [] };
    const grab = state.grab;
    if (!grab) {
      // Iron Man Ngày 4: tay rảnh — chỉ tay giữ yên hiện đúng 1
      // nhãn. Không neo nhãn (cờ tắt) thì không theo dõi.
      if (!ctx.pointAnchors || ctx.pointAnchors.length === 0) {
        return clearPointLabel(state);
      }
      if (state.rotate) return clearPointLabel(state);
      const upd = updateHandPointHold(
        state.pointHold,
        event.pointPose ?? null,
        event.point,
        ctx.pointAnchors,
        ctx.nowMs,
      );
      return {
        state: { ...state, pointHold: upd.state },
        effects: upd.labelChanged
          ? [{ kind: 'dispatch-point-label', label: upd.state?.label ?? null }]
          : [],
      };
    }
    const now = ctx.nowMs;
    if (now - grab.lastCommitMs < HAND_COMMIT_INTERVAL_MS) return { state, effects: [] };
    let nextGrab: HandSessionGrab = { ...grab, lastCommitMs: now };
    const inst = ctx.instances.find((i) => i.instanceId === grab.instanceId);
    if (!inst) {
      // 12/12/2026 (rà đường buông): vật đang cầm bị xóa/reset giữa chừng
      // → phải báo viewport hết cầm, không thì handHeldRef kẹt id cũ và
      // vật cùng id xuất hiện lại (reset clone) bị settle loop bỏ qua,
      // treo giữa không. Cùng mẫu dispatch ở nhánh release.
      return {
        state: { ...state, grab: null },
        effects: [{ kind: 'dispatch-grab-state', heldInstanceId: null, grabAnchor: null }],
      };
    }
    // GĐ1 (§2.5/§2.7): neo lại grab nếu tay mất dấu > 400 ms rồi quay lại.
    let grabAnchor = nextGrab.grabAnchor;
    let reanchored = false;
    if (!grabAnchor || now - nextGrab.lastMoveMs > 400) {
      grabAnchor = {
        handPoint: event.point,
        objectPos: [
          inst.transform.positionM[0],
          inst.transform.positionM[1],
          inst.transform.positionM[2],
        ],
      };
      nextGrab = { ...nextGrab, grabAnchor };
      reanchored = true;
    }
    nextGrab = { ...nextGrab, lastMoveMs: now };
    const effects: HandSessionEffect[] = [];
    // Vòng 52: neo lại thì đẩy neo mới cho tầng trực quan — anchor của
    // viewport phải đồng bộ với anchor logic, không thì vật nhảy về neo cũ.
    if (reanchored) {
      effects.push({ kind: 'dispatch-grab-state', heldInstanceId: grab.instanceId, grabAnchor });
    }
    // Vòng 30a: kéo rời — vật còn gắn thì KHÔNG commit vị trí (reconcile
    // sẽ kéo về cha); chỉ tầng trực quan đi theo tay.
    if (nextGrab.pullAnchor && nextGrab.pullState !== 'free') {
      const distM = pullDistanceFromAnchor(event.point, nextGrab.pullAnchor);
      if (distM > nextGrab.maxPullDistanceM) {
        nextGrab = { ...nextGrab, maxPullDistanceM: distM };
      }
      const pull = evaluatePull(nextGrab, event.point, distM, ctx);
      nextGrab = pull.grab;
      effects.push(...pull.effects);
      if (pull.stillAttached) {
        return { state: { ...state, grab: nextGrab }, effects };
      }
    }
    // GĐ1 (§2.5): mục tiêu = vị trí vật lúc chụm + delta tay từng trục.
    // CHỈ commit vị trí — yaw không bao giờ viết ở đây (KT-01: đây chính
    // là chỗ cũ ghi đè yaw mới của nhánh rotate).
    const [tx, ty, tz] = applyGrabDelta(
      grabAnchor.handPoint,
      grabAnchor.objectPos,
      event.point,
    );
    const clampedY = Math.min(0.35, Math.max(0, ty));
    // rotationRadY cho clampToBench: đang xoay cùng vật thì lấy yaw phiên
    // xoay (mới nhất), nếu không lấy yaw logic hiện tại trong ctx — chỉ
    // dùng để KẸP theo mép bbox, không ghi vào commit.
    const rotate = state.rotate;
    const yawForClamp =
      rotate && rotate.instanceId === grab.instanceId
        ? rotate.startYawRad + rotate.accumYawRad
        : inst.transform.rotationRad[1] ?? 0;
    const [handX, handZ] = clampToBench({
      positionM: [tx, clampedY, tz],
      bboxM: ctx.getAsset(inst.assetId)?.geometry.boundingBoxM,
      rotationRadY: yawForClamp,
      // Vòng 47 (G11a): tay trong vùng kệ → tâm vật tới được mặt phẳng kệ
      // −0,450 m (không kẹp ở −0,385 m); ngoài vùng kệ thì kẹp như cũ.
      shelfZ: isShelfZone(event.point),
    });
    effects.push({
      kind: 'commit-position',
      instanceId: grab.instanceId,
      positionM: [handX, clampedY, handZ],
    });
    // Iron Man Ngày 5: nghiêng rót / khuấy que khi đang cầm vật chứa
    // hoặc que nhiệt kế. Mẫu góc lăn đi cùng sự kiện move (panel cấp
    // như vặn núm); thiếu mẫu/cờ tắt = không rót, cầm vật như cũ.
    let pourStir = state.pourStir;
    const heldArch = ctx.resolveArchetype(inst);
    const heldAsset = ctx.getAsset(inst.assetId);
    if (
      event.knob &&
      Number.isFinite(event.knob.rollDeg) &&
      ((ctx.pourEnabled && isLiquidVesselArchetype(heldArch)) ||
        (ctx.stirEnabled && isStirRodArchetype(heldArch)))
    ) {
      if (
        !pourStir ||
        pourStir.instanceId !== grab.instanceId ||
        pourStir.grabStartedMs !== grab.grabStartedMs
      ) {
        pourStir = beginHandPourStir(
          grab.instanceId,
          event.knob.rollDeg,
          now,
          grab.grabStartedMs,
        );
      }
      if (ctx.pourEnabled && isLiquidVesselArchetype(heldArch)) {
        const upd = updateHandPour(pourStir, event.knob.rollDeg, now);
        pourStir = upd.state;
        if (upd.requestedMl > 0) {
          // P1-4 kiểm định 21/12: mỏ rót lệch khỏi tâm cốc theo
          // CHIỀU lăn cổ tay (dấu tiltDeg → phía +x/−x, cùng quy
          // ước gizmo chuột; dấu chờ tay thật chốt) — nghiêng quay
          // lưng khỏi đích thì mỏ không trên miệng đích, tràn thật.
          // Bán kính miệng đích = 0,4×min(rộng,sâu) (miệng thật,
          // không lấy bề ngang toàn vật/đế ống đong).
          const heldH = heldAsset?.geometry.boundingBoxM.height ?? 0.14;
          const heldW = heldAsset?.geometry.boundingBoxM.width ?? 0.08;
          const lipXM = handX + Math.sign(upd.tiltDeg) * heldW * 0.46;
          const lipZM = handZ;
          const lipYM = clampedY + heldH * 0.92;
          let targetId: string | null = null;
          let bestDist = Infinity;
          for (const other of ctx.instances) {
            if (
              other.instanceId === grab.instanceId ||
              !other.visible ||
              other.instanceState.attachmentSlot === 'shelf'
            ) {
              continue;
            }
            const otherAsset = ctx.getAsset(other.assetId);
            if (!isLiquidVesselArchetype(ctx.resolveArchetype(other))) continue;
            const mouthRadiusM =
              Math.min(
                otherAsset?.geometry.boundingBoxM.width ?? 0.08,
                otherAsset?.geometry.boundingBoxM.depth ?? 0.08,
              ) * 0.4;
            if (
              !mouthOverReceiverM({
                lipXM,
                lipZM,
                receiverXM: other.transform.positionM[0],
                receiverZM: other.transform.positionM[2],
                receiverMouthRadiusM: mouthRadiusM,
              })
            ) {
              continue;
            }
            const rimY =
              other.transform.positionM[1] +
              (otherAsset?.geometry.boundingBoxM.height ?? 0.14) * 0.92;
            if (clampedY + heldH * 0.72 < rimY - 0.015) continue;
            const dist = Math.hypot(
              lipXM - other.transform.positionM[0],
              lipZM - other.transform.positionM[2],
            );
            if (dist < bestDist) {
              bestDist = dist;
              targetId = other.instanceId;
            }
          }
          effects.push({
            kind: 'dispatch-hand-pour',
            sourceId: grab.instanceId,
            targetId,
            requestedMl: upd.requestedMl,
            lipXM,
            lipZM,
            lipYM,
            tiltDeg: upd.tiltDeg,
          });
        }
      } else if (ctx.stirEnabled && isStirRodArchetype(heldArch)) {
        // P1-5 kiểm định 21/12: đầu que = tâm que trừ nửa chiều
        // dài que (que thẳng đứng xấp xỉ); chỉ tính khi đầu que
        // DƯỚI mặt thoáng suy từ mực ml/dung tích và trong miệng
        // vật chứa — lơ lửng sát vành cốc khô không đếm vòng.
        const rodH = heldAsset?.geometry.boundingBoxM.height ?? 0.3;
        const rodTipY = clampedY - rodH / 2;
        let container: (typeof ctx.instances)[number] | null = null;
        let bestDist = Infinity;
        for (const other of ctx.instances) {
          if (
            other.instanceId === grab.instanceId ||
            !other.visible ||
            other.instanceState.attachmentSlot === 'shelf'
          ) {
            continue;
          }
          if (!isLiquidVesselArchetype(ctx.resolveArchetype(other))) continue;
          const levelMl = knownLiquidMl(other.instanceState);
          if (levelMl === null || levelMl <= 0) continue;
          const otherAsset = ctx.getAsset(other.assetId);
          const otherH = otherAsset?.geometry.boundingBoxM.height ?? 0.14;
          const otherCap =
            ctx.resolveArchetype(other) === 'overflow-can'
              ? 210
              : otherAsset?.scientificProperties.capacity?.value ?? 100;
          const surfaceY =
            other.transform.positionM[1] +
            otherH * Math.min(1, levelMl / Math.max(1, otherCap)) * 0.85;
          if (rodTipY > surfaceY) continue;
          const mouthRadiusM =
            Math.min(
              otherAsset?.geometry.boundingBoxM.width ?? 0.08,
              otherAsset?.geometry.boundingBoxM.depth ?? 0.08,
            ) * 0.4;
          const dist = Math.hypot(
            handX - other.transform.positionM[0],
            handZ - other.transform.positionM[2],
          );
          if (dist > mouthRadiusM + 0.01) continue;
          if (dist < bestDist) {
            bestDist = dist;
            container = other;
          }
        }
        const upd = updateHandStir(pourStir, {
          nowMs: now,
          rodTipXM: handX,
          rodTipZM: handZ,
          containerId: container?.instanceId ?? null,
          containerXM: container?.transform.positionM[0] ?? 0,
          containerZM: container?.transform.positionM[2] ?? 0,
          rodInLiquid: container !== null,
        });
        pourStir = upd.state;
        if (upd.stirred && container) {
          effects.push({
            kind: 'dispatch-hand-stir',
            containerId: container.instanceId,
          });
        }
      }
    } else if (pourStir && pourStir.grabStartedMs !== grab.grabStartedMs) {
      pourStir = null;
    }
    return { state: { ...state, grab: nextGrab, pourStir }, effects };
  }

  if (event.type === 'release' || event.type === 'place' || event.type === 'tracking-lost') {
    // GĐ1 14/12/2026: kết thúc affordance — buông/nắm/mất dấu trước khi
    // dwell đầy vòng = hủy không bấm (ẩn vòng); kéo slider kết thúc, giá
    // trị đã chốt giữ nguyên như chuột buông tay cầm. Không vật nào đang
    // cầm trong các phiên này nên không tạo vòng rơi, không notify.
    if (
      state.buttonDwell ||
      state.sliderDrag ||
      state.wireDrag ||
      state.valveDwell ||
      state.knobTwist ||
      state.affordanceTieLock ||
      state.funcPending
    ) {
      // Vòng 3: snap/hit lúc buông dùng aim đầu ngón nhất quán với
      // grab/move (trước đây event.point lm9 lệch ~100 mm làm nối
      // dây sai cọc). Chờ phân xử buông = hủy, không nối/cầm.
      const aim = event.aimPoint ?? event.point;
      const effects: HandSessionEffect[] = [];
      // Iron Man Ngày 4: kết thúc vặn núm. Chưa nhảy nấc nào mà giữ
      // đủ dwell + buông trên núm = bấm +1 như dwell cũ (parity);
      // đã nhảy nấc thì không bấm thêm. Mất dấu/place = hủy, nấc đã
      // nhảy giữ nguyên như chuột đã chốt.
      if (state.knobTwist) {
        const twist = state.knobTwist;
        const anchor =
          ctx.buttonAnchors?.find(
            (a) => a.buttonId === twist.buttonId && a.instanceId === twist.instanceId,
          ) ?? null;
        if (
          event.type === 'release' &&
          twist.steppedDeg === 0 &&
          twist.intent !== 'drag' &&
          ctx.nowMs - twist.startedMs >= HAND_BUTTON_DWELL_MS &&
          anchor !== null &&
          isHandButtonHit(anchor, aim)
        ) {
          effects.push({
            kind: 'dispatch-button-press',
            buttonId: twist.buttonId,
            instanceId: twist.instanceId,
          });
        }
        effects.push({
          kind: 'dispatch-knob-state',
          active: false,
          buttonId: null,
          instanceId: null,
          clutchNeeded: false,
        });
      }
      // Iron Man Ngày 3: buông tay khi kéo dây là điểm DUY NHẤT sinh
      // dây (trong 30 mm quanh cọc đích hợp lệ, gần-tâm thắng rõ);
      // place/tracking-lost = hủy kéo, không tạo dây nửa vời.
      if (state.wireDrag) {
        const drag = state.wireDrag;
        if (event.type === 'release') {
          const freshSource =
            ctx.terminalAnchors?.find(
              (a) =>
                a.instanceId === drag.source.instanceId &&
                a.terminalId === drag.source.terminalId,
            ) ?? drag.source;
          const drop = evaluateHandWireDrop(
            freshSource,
            ctx.terminalAnchors ?? [],
            aim,
          );
          if (drop.action === 'connect') {
            effects.push({
              kind: 'dispatch-wire-connect',
              from: {
                instanceId: freshSource.instanceId,
                terminalId: freshSource.terminalId,
              },
              to: {
                instanceId: drop.target.instanceId,
                terminalId: drop.target.terminalId,
              },
            });
          } else if (drop.action === 'reject') {
            effects.push({
              kind: 'notify',
              message: ctx.translateFn(
                drop.reason === 'same-instance'
                  ? 'vp.w.selfWire'
                  : drop.reason === 'duplicate'
                    ? 'vp.w.wireExists'
                    : 'layout.handWireAmbiguous',
              ),
              level: 'info',
              instrumentFeedback: { feedbackKey: 'layout.handWireAmbiguous' },
            });
          }
        }
        effects.push({
          kind: 'dispatch-wire-drag-state',
          active: false,
          source: null,
          hover: null,
        });
      }
      // Iron Man Ngày 3: buông đúng mốc đầy vòng dwell van mà chưa có
      // mẫu move sau mốc → vẫn toggle (như dwell nút).
      if (state.valveDwell && !state.valveDwell.fired) {
        const dwell = state.valveDwell;
        const fresh =
          ctx.valveAnchors?.find(
            (a) => a.valveId === dwell.anchor.valveId && a.instanceId === dwell.anchor.instanceId,
          ) ?? dwell.anchor;
        if (
          event.type === 'release' &&
          ctx.nowMs - dwell.startedMs - dwell.pausedMs >= HAND_BUTTON_DWELL_MS &&
          isHandValveHit(fresh, aim)
        ) {
          effects.push({
            kind: 'dispatch-valve-toggle',
            valveId: dwell.anchor.valveId,
            instanceId: dwell.anchor.instanceId,
          });
        }
        effects.push({
          kind: 'dispatch-valve-dwell',
          valveId: dwell.anchor.valveId,
          instanceId: dwell.anchor.instanceId,
          progress: null,
        });
      }
      if (state.buttonDwell && !state.buttonDwell.fired) {
        // Rớt khung cuối: vòng đã đầy thời gian nhưng chưa có mẫu 'move'
        // nào sau mốc đầy, tay buông ngay trên nút → vẫn bấm (chụm giữ
        // đủ lâu thật). Buông trước mốc đầy hoặc ngoài nút = hủy như cũ.
        const dwell = state.buttonDwell;
        const fresh =
          ctx.buttonAnchors?.find(
            (a) =>
              a.buttonId === dwell.anchor.buttonId &&
              a.instanceId === dwell.anchor.instanceId,
          ) ?? dwell.anchor;
        if (
          event.type === 'release' &&
          ctx.nowMs - dwell.startedMs >= HAND_BUTTON_DWELL_MS &&
          isHandButtonHit(fresh, aim)
        ) {
          effects.push({
            kind: 'dispatch-button-press',
            buttonId: dwell.anchor.buttonId,
            instanceId: dwell.anchor.instanceId,
          });
        }
        effects.push({
          kind: 'dispatch-button-dwell',
          buttonId: dwell.anchor.buttonId,
          instanceId: dwell.anchor.instanceId,
          progress: null,
        });
      }
      if (state.sliderDrag) {
        effects.push({
          kind: 'dispatch-slider-drag-state',
          sliderId: state.sliderDrag.anchor.sliderId,
          instanceId: state.sliderDrag.anchor.instanceId,
          active: false,
          value: state.sliderDrag.lastValue,
        });
      }
      return {
        state: {
          ...state,
          buttonDwell: null,
          sliderDrag: null,
          wireDrag: null,
          valveDwell: null,
          knobTwist: null,
          affordanceTieLock: false,
          funcPending: null,
        },
        effects,
      };
    }
    // GĐ1 (§2.7): 'release' giữ quán tính tay; 'place'/'tracking-lost'
    // vận tốc 0 — đặt/rơi thẳng đứng tại chỗ, không bao giờ lơ lửng.
    const grab = state.grab;
    // V80 2.4 (V59 P2-02): buông vật (release/place/tracking-lost) → ẩn
    // dấu chặn A3 như G6 ẩn khi buông (panel endHold) — trước đây dấu A3
    // chỉ ẩn ở 'rotate-end' nên còn treo sau khi đã buông vật. Mirror
    // đường ẩn G6: cùng effect ẩn (instanceId null) + reset cờ báo 1 lần.
    const signHideEffects: HandSessionEffect[] = state.lastRotateBlockedNotify
      ? [{ kind: 'dispatch-rotate-blocked-sign', instanceId: null, reason: null }]
      : [];
    const baseState: HandSessionState = {
      ...state,
      grab: null,
      pourStir: null,
      lastReleased: grab ? { instanceId: grab.instanceId, atMs: ctx.nowMs } : state.lastReleased,
      lastRotateBlockedNotify: null,
    };
    if (!grab) return { state: baseState, effects: signHideEffects };
    // Vòng 52: dispatch-grab-state KHÔNG đẩy ở đầu nhánh nữa — đẩy ở
    // từng lối thoát, kèm grabAnchor: null + drop (điểm đáp dự đoán) khi
    // có vòng rơi, để viewport hiện đĩa ma ở điểm đáp trong lúc rơi.
    const effects: HandSessionEffect[] = [];
    if (event.type === 'tracking-lost') {
      effects.push({
        kind: 'notify',
        // Vòng 70: mất theo dõi tay = tiện ích phiên — không gắn.
        message: ctx.translateFn('layout.handLost'),
        level: 'info',
      });
    }
    // Vòng 30a: đánh giá kéo rời tại điểm tay cuối TRƯỚC khi thả — vật
    // còn gắn (chưa tới 3 cm, hoặc đã gắn lại) thì ở yên trong vật cha,
    // không rơi. Trạng thái kéo của lần cầm này bị hủy cùng grab (grab đã
    // kết thúc) — chỉ effects (undock/dock/notify) là còn ý nghĩa.
    if (grab.pullAnchor && grab.pullState !== 'free') {
      const distM = pullDistanceFromAnchor(event.point, grab.pullAnchor);
      const pull = evaluatePull(
        { ...grab, maxPullDistanceM: Math.max(grab.maxPullDistanceM, distM) },
        event.point,
        distM,
        ctx,
      );
      effects.push(...pull.effects);
      if (pull.stillAttached) {
        // Vật còn gắn trong cha → không rơi: chỉ báo hết cầm (không drop).
        effects.push({ kind: 'dispatch-grab-state', heldInstanceId: null, grabAnchor: null });
        return { state: baseState, effects: [...signHideEffects, ...effects] };
      }
    }
    const velocity: HandVelocity =
      event.type === 'release' ? clampReleaseVelocity(event.velocity) : { x: 0, y: 0, z: 0 };
    // Vòng 81 (11/12/2026): drop tạo tại TÂM VẬT đang cầm, không tại điểm
    // tay thô — chuột thả tại tâm vật (con trỏ + grabOffset), tay cầm lệch
    // tâm tới 20 cm nên điểm tay làm verdict trượt + R10 đẩy vật khỏi
    // cân/vòi nước (user báo tay thật). App hỏi verdict tại cùng điểm này
    // (heldObjectBenchPoint — một nguồn sự thật).
    const objectPoint = heldObjectBenchPoint(grab.grabAnchor, event.point);
    const drop = createHandDropSession(grab.instanceId, objectPoint, velocity, ctx);
    if (!drop) {
      effects.push({ kind: 'dispatch-grab-state', heldInstanceId: null, grabAnchor: null });
      return { state: baseState, effects: [...signHideEffects, ...effects] };
    }
    if (drop.shelfFullFallback) {
      effects.push({
        kind: 'notify',
        message: ctx.translateFn('layout.shelfFull'),
        level: 'info',
      });
    }
    effects.push({
      kind: 'dispatch-grab-state',
      heldInstanceId: null,
      grabAnchor: null,
      drop: { instanceId: drop.instanceId, landing: drop.landing, shelfLanding: drop.shelfLanding },
    });
    return {
      state: { ...baseState, drops: { ...baseState.drops, [drop.instanceId]: drop } },
      effects: [...signHideEffects, ...effects],
    };
  }

  if (event.type === 'tap') {
    let aim = event.aimPoint ?? event.point;
    // Vòng 3: tap phát lúc ngón đã mở, aim khung buông nhảy khỏi
    // hitbox (tap van 0% đo B). Panel cấp aim khung chụm; phòng khi
    // aim đó vẫn trượt mà aim move ≤350 ms trước trúng van/cọc/nút
    // thì dùng aim khung chụm đó.
    {
      const hitNow =
        (ctx.valveAnchors?.length ? findHandValvePress(ctx.valveAnchors, aim) : null) ||
        (ctx.terminalAnchors?.length ? pickHandTerminal(ctx.terminalAnchors, aim).kind === 'hit' : false) ||
        (ctx.buttonAnchors?.length ? findHandButtonPress(ctx.buttonAnchors, aim) : null);
      const recent = state.lastMoveAim;
      if (!hitNow && recent && ctx.nowMs - recent.atMs <= 350) {
        const hitRecent =
          (ctx.valveAnchors?.length ? findHandValvePress(ctx.valveAnchors, recent.aim) : null) ||
          (ctx.terminalAnchors?.length ? pickHandTerminal(ctx.terminalAnchors, recent.aim).kind === 'hit' : false) ||
          (ctx.buttonAnchors?.length ? findHandButtonPress(ctx.buttonAnchors, recent.aim) : null);
        if (hitRecent) aim = recent.aim;
      }
    }
    // GĐ1 14/12/2026 + Ngày 3: affordance đang giữ quyền thì tap
    // không cướp (panel không phát tap khi đang holding; guard phòng
    // lệch trạng thái).
    if (
      state.buttonDwell ||
      state.sliderDrag ||
      state.wireDrag ||
      state.valveDwell ||
      state.knobTwist ||
      state.affordanceTieLock ||
      state.funcPending
    ) {
      return { state, effects: [] };
    }
    // Iron Man Ngày 3: tap van = toggle qua transition App (parity
    // click inspector); tap cọc đang có dây = tháo dây như chuột.
    // Hòa cọc thì không đoán — im lặng, không tháo nhầm cọc kề.
    if (!state.grab) {
      const vlv =
        ctx.valveAnchors && ctx.valveAnchors.length > 0
          ? findHandValvePress(ctx.valveAnchors, aim)
          : null;
      const termPick =
        ctx.terminalAnchors && ctx.terminalAnchors.length > 0
          ? pickHandTerminal(ctx.terminalAnchors, aim)
          : ({ kind: 'none' } as const);
      if (vlv && termPick.kind !== 'hit') {
        return {
          state,
          effects: [
            { kind: 'dispatch-valve-toggle', valveId: vlv.valveId, instanceId: vlv.instanceId },
          ],
        };
      }
      const tapBodyLeaning =
        termPick.kind === 'hit' &&
        handFuncEnabled() &&
        (() => {
          const inst = ctx.instances.find((i) => i.instanceId === termPick.anchor.instanceId);
          if (!inst) return false;
          const dBody = Math.hypot(aim.x - inst.transform.positionM[0], aim.z - inst.transform.positionM[2]);
          return Math.hypot(aim.x - termPick.anchor.x, aim.z - termPick.anchor.z, aim.heightM - termPick.anchor.heightM) > dBody - 0.016;
        })();
      if (termPick.kind === 'hit' && termPick.anchor.wiredToKeys.length > 0 && !vlv && !tapBodyLeaning) {
        return {
          state,
          effects: [
            {
              kind: 'dispatch-wire-unplug',
              instanceId: termPick.anchor.instanceId,
              terminalId: termPick.anchor.terminalId,
            },
          ],
        };
      }
      if (termPick.kind === 'ambiguous') return { state, effects: [] };
    }
    // Vòng 61 (tap-3D): kiểm tra nút TRƯỚC đường chọn vật — chỉ khi tay
    // đang rảnh (không cầm vật); đang cầm thì chụm/buông là grab/drop,
    // máy ý định không phát 'tap' nên không bao giờ bấm nút khi đang cầm.
    if (!state.grab && ctx.buttonAnchors && ctx.buttonAnchors.length > 0) {
      const btn = findHandButtonPress(ctx.buttonAnchors, aim);
      if (btn) {
        return {
          state,
          effects: [
            {
              kind: 'dispatch-button-press',
              buttonId: btn.buttonId,
              instanceId: btn.instanceId,
            },
          ],
        };
      }
    }
    const target = findNearestHandTarget(
      ctx.instances,
      event.point.x,
      event.point.z,
      event.point.heightM,
      ctx.workflowAssetIds,
      state.lastReleased,
      ctx.nowMs,
    );
    if (!target) {
      // Vòng 61: chụm vào không khí GẦN nút (trong 50 mm) mà không trúng →
      // lý do 1 lần ("chưa tới nút"); chụm xa nút thì im lặng như cũ
      // (tránh spam khi học sinh chụm hụt lúc định cầm vật).
      if (
        !state.grab &&
        ctx.buttonAnchors &&
        isNearHandButton(ctx.buttonAnchors, aim)
      ) {
        return {
          state,
          effects: [
            {
              kind: 'notify',
              message: ctx.translateFn('layout.handTapMiss'),
              level: 'info',
              // Vòng 70 (D1): near-miss = phản hồi dụng cụ — 0 điểm,
              // khác GUIDE_HINT_SHOWN (gợi ý khi kẹt, trừ điểm).
              instrumentFeedback: { feedbackKey: 'layout.handTapMiss' },
            },
          ],
        };
      }
      return { state, effects: [] };
    }
    // Vòng 73 (#19): double-tap vật kệ → rơi xuống bàn. Detector đứng
    // trước nhánh selected; phân biệt theo vị trí (kệ → rơi, bàn →
    // modal), không theo thời gian. Bảng trạng thái gói §1.2.
    if (!state.grab && target.instanceState.attachmentSlot === 'shelf') {
      const last = state.lastShelfTap;
      if (last && last.instanceId === target.instanceId && ctx.nowMs - last.atMs <= HAND_SHELF_DOUBLE_TAP_MS) {
        const slotX = target.instanceState.shelfSlotX ?? target.transform.positionM[0];
        const drop = createHandDropSession(
          target.instanceId,
          { x: slotX, z: -0.35, heightM: SHELF_Y_M },
          { x: 0, y: 0, z: 0 },
          ctx,
          { vertical: false },
        );
        if (!drop || drop.handFreeLanding === null) {
          return {
            state: { ...state, lastShelfTap: null },
            effects: [
              {
                kind: 'notify',
                message: ctx.translateFn('layout.shelfDropCrowded'),
                level: 'info',
              },
            ],
          };
        }
        const shelfDrop: HandSessionDrop = { ...drop, curX: slotX, curZ: SHELF_Z_M, fromShelfDrop: true };
        return {
          state: { ...state, lastShelfTap: null, drops: { ...state.drops, [shelfDrop.instanceId]: shelfDrop } },
          effects: [
            {
              kind: 'dispatch-grab-state',
              heldInstanceId: null,
              grabAnchor: null,
              drop: { instanceId: shelfDrop.instanceId, landing: shelfDrop.landing, shelfLanding: false },
            },
          ],
        };
      }
      if (last && last.instanceId === target.instanceId) {
        // Tap 2 sau cửa sổ W → modal qua nhánh selected (vật đã chọn ở
        // tap 1); xóa bản ghi để cặp tap sau tính lại từ đầu.
        return {
          state: { ...state, lastShelfTap: null },
          effects: [{ kind: 'dispatch-neural-modal', deviceId: target.assetId }],
        };
      }
      // Tap 1 (chưa có bản ghi cùng vật): ghi + chọn, không mở modal.
      return {
        state: { ...state, lastShelfTap: { instanceId: target.instanceId, atMs: ctx.nowMs } },
        effects: [{ kind: 'select-instance', instanceId: target.instanceId }],
      };
    }
    if (ctx.selectedInstanceId === target.instanceId) {
      // Đã chọn rồi thì chạm lần nữa = mở mạng lưới chỉ dẫn (như
      // double-click chuột). Chỉ đúng cho vật trên bàn: vật trên kệ
      // chạm lần 2 trong cửa sổ W thì rơi xuống bàn (nhánh kệ ở trên),
      // không mở modal. Tap vật bàn xóa cặp tap kệ đang chờ.
      return {
        state: state.lastShelfTap ? { ...state, lastShelfTap: null } : state,
        effects: [{ kind: 'dispatch-neural-modal', deviceId: target.assetId }],
      };
    }
    return {
      state: state.lastShelfTap ? { ...state, lastShelfTap: null } : state,
      effects: [{ kind: 'select-instance', instanceId: target.instanceId }],
    };
  }

  if (event.type === 'rotate') {
    // GĐ1 14/12/2026 + Ngày 3: dwell/drag/kéo dây đang giữ quyền thì
    // twist không cướp (khóa họ cử chỉ khi đang kéo dây).
    if (
      state.buttonDwell ||
      state.sliderDrag ||
      state.wireDrag ||
      state.valveDwell ||
      state.knobTwist ||
      state.affordanceTieLock
    ) {
      return { state, effects: [] };
    }
    // Vòng 30b (GĐ5b, G8): xoay 2 tay — panel chỉ gửi delta yaw mỗi khung;
    // App quyết đích ở sự kiện đầu tiên của phiên xoay rồi tích lũy +
    // commit thưa 50 ms (HAND_COMMIT_INTERVAL_MS; góc cuối commit ở
    // 'rotate-end' — Vòng 59 sửa chú thích cũ ghi 100 ms cho khớp số thật).
    const { deltaYawRad, pointA, pointB } = event;
    if (typeof deltaYawRad !== 'number' || !Number.isFinite(deltaYawRad) || deltaYawRad === 0) {
      return { state, effects: [] };
    }
    let rot = state.rotate;
    let nextState: HandSessionState = state;
    const effects: HandSessionEffect[] = [];
    if (!rot) {
      const toCandidate = (i: SceneInstance): RotateTargetCandidate => ({
        instanceId: i.instanceId,
        assetId: i.assetId,
        positionM: i.transform.positionM,
        attachedToInstanceId: i.instanceState.attachedToInstanceId ?? null,
        attachmentSlot: i.instanceState.attachmentSlot ?? 'bench',
      });
      const heldId = state.grab?.instanceId ?? null;
      const heldInst = heldId
        ? ctx.instances.find((i) => i.instanceId === heldId) ?? null
        : null;
      // Vòng 45 (toast xoay A3): phân biệt lý do chặn TRƯỚC khi gọi
      // decideRotateTarget — held đã có sẵn ở đây. Chỉ toast đúng trường
      // hợp A3 (đang cầm vật con đang gắn, attachedToInstanceId khác null);
      // các trường hợp chặn khác (không có đích gần, điểm chụm xa vật,
      // rider mồ côi sau KT-12-S-1) giữ im lặng như cũ.
      const blockedByA3 =
        heldInst !== null && !!heldInst.instanceState.attachedToInstanceId;
      const target = decideRotateTarget(
        heldInst ? toCandidate(heldInst) : null,
        pointA,
        pointB,
        ctx.instances.map(toCandidate),
        ctx.workflowAssetIds,
      );
      if (!target) {
        // Chỉ notify 1 lần mỗi lần chụm: nhớ instanceId đã báo; lần chụm
        // sau (sau 'rotate-end') hoặc đổi vật đang cầm thì báo lại.
        if (
          blockedByA3 &&
          heldInst !== null &&
          state.lastRotateBlockedNotify?.instanceId !== heldInst.instanceId
        ) {
          return {
            state: {
              ...state,
              lastRotateBlockedNotify: { instanceId: heldInst.instanceId, atMs: ctx.nowMs },
            },
            effects: [
              // Vòng 59 (RS-S-9): dấu hiệu tại vật cùng lúc với toast A3
              // (cùng điều kiện + cùng cờ 1 lần mỗi lần chụm) — vòng tại
              // chân vật con + nhãn ngắn ở viewport; toast giữ nguyên.
              {
                kind: 'dispatch-rotate-blocked-sign',
                instanceId: heldInst.instanceId,
                reason: 'a3',
              },
              {
                kind: 'notify',
                message: ctx.translateFn('layout.handRotateBlocked', {
                  name: ctx.displayNameOf(heldInst.instanceId),
                }),
                level: 'info',
              },
            ],
          };
        }
        return { state, effects: [] };
      }
      const targetInst = ctx.instances.find((i) => i.instanceId === target.instanceId);
      if (!targetInst) return { state, effects: [] };
      // Giới hạn slider góc tới (DeviceControlProfilesData.ts: SLB 0–85°,
      // PRM 20–70°, bước 1°). Vật thường: không ghi góc.
      const angleLimits =
        target.assetId === 'OL3D-EQP-SLB-0001'
          ? { min: 0, max: 85 }
          : target.assetId === 'OL3D-EQP-PRM-0001'
            ? { min: 20, max: 70 }
            : null;
      rot = {
        instanceId: target.instanceId,
        startYawRad: targetInst.transform.rotationRad[1] ?? 0,
        accumYawRad: 0,
        startAngleDeg: angleLimits
          ? typeof targetInst.instanceState.incidentAngleDeg === 'number'
            ? targetInst.instanceState.incidentAngleDeg
            : 0
          : null,
        angleMinDeg: angleLimits?.min ?? 0,
        angleMaxDeg: angleLimits?.max ?? 0,
        lastCommitMs: 0,
      };
      nextState = { ...nextState, rotate: rot };
      // Báo viewport đích xoay để tầng trực quan damp yaw theo khung hình
      // (λ=36 như tay xoay chuột).
      effects.push({ kind: 'dispatch-rotate-target', instanceId: target.instanceId });
    }
    // Đích còn tồn tại không (vật có thể đã bị xóa giữa chừng)?
    if (!ctx.instances.some((i) => i.instanceId === rot.instanceId)) {
      return {
        // Vòng 45: reset cờ đã báo chặn xoay cùng lúc với xóa đích, để
        // lần chụm sau vào cùng vật báo lại (không bị chặn notify sai).
        state: { ...nextState, rotate: null, lastRotateBlockedNotify: null },
        effects: [...effects, { kind: 'dispatch-rotate-target', instanceId: null }],
      };
    }
    const advanced: HandSessionRotate = {
      ...rot,
      accumYawRad: rot.accumYawRad + deltaYawRad,
    };
    nextState = { ...nextState, rotate: advanced };
    const now = ctx.nowMs;
    if (now - advanced.lastCommitMs >= HAND_COMMIT_INTERVAL_MS) {
      const committed: HandSessionRotate = { ...advanced, lastCommitMs: now };
      nextState = { ...nextState, rotate: committed };
      effects.push(...commitRotationEffects(committed, ctx));
    }
    return { state: nextState, effects };
  }

  // 'rotate-end': kết thúc xoay — commit góc cuối + xóa đích. Góc giữ
  // nguyên, không quay về (như đặt vật xuống chỗ mới).
  const rot = state.rotate;
  if (!rot) {
    // Vòng 45: chụm kết thúc mà không có phiên xoay (vd. vừa bị chặn A3) —
    // vẫn reset cờ đã báo để lần chụm sau vào cùng vật báo lại.
    if (!state.lastRotateBlockedNotify) return { state, effects: [] };
    // Vòng 59 (RS-S-9): chụm kết thúc → ẩn dấu hiệu chặn tại vật.
    return {
      state: { ...state, lastRotateBlockedNotify: null },
      effects: [{ kind: 'dispatch-rotate-blocked-sign', instanceId: null, reason: null }],
    };
  }
  return {
    state: { ...state, rotate: null, lastRotateBlockedNotify: null },
    effects: [
      { kind: 'dispatch-rotate-target', instanceId: null },
      { kind: 'dispatch-rotate-blocked-sign', instanceId: null, reason: null },
      ...commitRotationEffects(rot, ctx),
    ],
  };
}

// ---------------------------------------------------------------------------
// stepHandDrop — 1 tick vật lý của TẤT CẢ vòng rơi đang chạy (thay dropStep).
// Mỗi drop tích phân riêng (stepDrop + tắt dần quán tính τ = 0,15 s + lái
// R10), dt tính riêng theo lastT của từng drop (ctx.nowMs − lastT, kẹp
// 0,05 s). Chỉ phát commit-position (+ dock khi landed; + commit-slot
// ngay tick rơi đầu tiên khi slot vẫn là 'shelf' và không verdict, chỉ 1
// lần — Vòng 33 + Vòng 36 S-4 phương án A). KHÔNG BAO GIỜ
// phát commit-rotation — rơi không xoay vật (A4 biến mất theo cấu trúc).
// Instance biến mất khỏi ctx.instances → drop kết thúc lặng lẽ, không
// effect, không throw. Vòng 36 sửa KT-02: nhánh 'grab' xóa drop của vật
// vừa cầm; stepHandDrop bỏ qua/kết thúc drop đang được cầm trước mọi
// commit/dock/commit-slot (vòng rAF tự dừng khi map rỗng — không cần
// cancelAnimationFrame).
// ---------------------------------------------------------------------------

export function stepHandDrop(
  state: HandSessionState,
  ctx: HandSessionContext,
): HandSessionResult {
  const effects: HandSessionEffect[] = [];
  let drops: Record<string, HandSessionDrop> = state.drops;
  let changed = false;
  for (const instanceId of Object.keys(state.drops)) {
    const drop = state.drops[instanceId];
    // Vòng 36 (KT-02b): drop của vật đang cầm lại — kết thúc lặng lẽ,
    // TRƯỚC mọi commit-position/dock/commit-slot. Nhánh 'grab' đã xóa
    // drop (KT-02a); đây là lưới an toàn thứ hai cho mọi đường tạo grab.
    if (state.grab?.instanceId === instanceId) {
      const next = { ...drops };
      delete next[instanceId];
      drops = next;
      changed = true;
      continue;
    }
    const inst = ctx.instances.find((i) => i.instanceId === instanceId);
    if (!inst) {
      // Vật đã bị xóa giữa vòng rơi → kết thúc lặng lẽ.
      const next = { ...drops };
      delete next[instanceId];
      drops = next;
      changed = true;
      continue;
    }
    const dtMs = ctx.nowMs - drop.lastT;
    // Vòng 52 (substepping — hòa giải Phiên 15 §1.2 "bỏ kẹp dt 0,05 s"
    // với brief V52 "giữ kẹp 0,05 s chống xuyên bàn"): dt thật được chia
    // thành các substep ≤ 0,05 s — thời gian mô phỏng = dt thật (rơi
    // không chậm ~2× ở 10 fps như kẹp cũ) mà mỗi bước tích phân vẫn
    // ≤ 0,05 s (không xuyên bàn). Một commit-position mỗi tick như cũ
    // (không nhân commit); vòng lặp dừng ngay khi landed.
    const dtReal = Math.max(0, dtMs / 1000);
    const subCount = Math.max(1, Math.ceil(dtReal / HAND_DROP_MAX_SUBSTEP_S));
    const subDt = dtReal / subCount;
    let y = drop.y;
    let vy = drop.vy;
    let vx = drop.vx;
    let vz = drop.vz;
    let curX = drop.curX;
    let curZ = drop.curZ;
    let landed = false;
    // 12/12/2026 (user: buông ra vật lơ lửng): trọng lực hiệu dụng có sàn
    // rơi nhẹ — g môi trường 0/rất thấp vẫn rơi xuống mặt đỡ/khớp bên
    // dưới; quá trần HAND_DROP_MAX_MS thì đáp ngay tại dockY đã chốt.
    const dropGravity = handDropGravityMps2(ctx.gravityMps2);
    if (ctx.nowMs - (drop.createdMs ?? drop.lastT) >= HAND_DROP_MAX_MS) {
      y = drop.dockY;
      vy = 0;
      landed = true;
    }
    for (let s = 0; s < subCount && !landed; s++) {
      // Vòng 30a/31: rơi theo y' = y − cao độ dock — chạm đất khi y tới cao
      // độ dock (không phải mặt bàn) khi có verdict gắn lại/lưới. Buông thấp
      // hơn cao độ dock thì stepDrop trả landed ngay — snap lên như chuột.
      const res = stepDrop(y - drop.dockY, vy, subDt, dropGravity);
      y = res.y + drop.dockY;
      vy = res.vy;
      landed = res.landed;
      const decay = Math.exp(-subDt / HAND_RELEASE_DECAY_TAU_S);
      vx *= decay;
      vz *= decay;
      curX += vx * subDt;
      curZ += vz * subDt;
      // Vòng 52 (G13): vòng đáp kệ thì kẹp X trong vùng kệ (|x| ≤ 0,69 m)
      // suốt quá trình rơi — quán tính ngang mạnh không đẩy vật ra khỏi kệ.
      if (drop.shelfLanding) {
        curX = Math.min(SHELF_ZONE_X_MAX_M, Math.max(-SHELF_ZONE_X_MAX_M, curX));
      }
      // Vòng 29 (R10): lái dần về chỗ đáp trống đã chốt — mỗi substep đi
      // một phần quãng đường còn lại theo thời gian rơi còn lại; lúc chạm
      // đất thì đúng tại chỗ đáp. Không có chỗ đáp trống → giữ hành vi cũ
      // (chỉ trôi quán tính). Có verdict thì handFreeLanding = null — rơi
      // thẳng đứng tại tâm verdict.
      // Vòng 60: đáp khay lái về stagingTarget bằng cùng cơ chế lái R10.
      const steerTarget = drop.handFreeLanding ?? drop.stagingTarget;
      if (steerTarget) {
        if (!landed) {
          const tRem = fallTimeToGroundS(y, vy, dropGravity);
          if (tRem > 0) {
            const k = Math.min(1, subDt / tRem);
            curX += (steerTarget[0] - curX) * k;
            curZ += (steerTarget[1] - curZ) * k;
          } else {
            curX = steerTarget[0];
            curZ = steerTarget[1];
          }
        } else {
          curX = steerTarget[0];
          curZ = steerTarget[1];
        }
      }
    }
    // Vòng 9 (1): rơi — kẹp X/Z theo MÉP bbox, Y rơi tự do. Có verdict thì
    // rơi đúng vào tâm verdict (ống đong / gắn lại / lưới). rotationRadY
    // lấy từ instances TƯƠI trong ctx (không khóa inst cũ như dropStep cũ
    // — xem thiết kế §1.2 phụ).
    const dockCentreX =
      drop.handVerdict?.centreX ??
      drop.handRedock?.centreX ??
      drop.handGauze?.pos[0] ??
      curX;
    const dockCentreZ =
      drop.handVerdict?.centreZ ??
      drop.handRedock?.centreZ ??
      drop.handGauze?.pos[2] ??
      curZ;
    const [dropX, dropZ] = clampToBench({
      positionM: [dockCentreX, y, dockCentreZ],
      bboxM: ctx.getAsset(inst.assetId)?.geometry.boundingBoxM,
      rotationRadY: inst.transform.rotationRad[1] ?? 0,
    });
    // Vòng 33 (A2) + Vòng 36 (S-4 phương án A): vật rơi xuống bàn mà không
    // có verdict nào nhưng slot vẫn là 'shelf' (bị đưa lên kệ bằng chuột
    // giữa lúc cầm — đường cầm chính đã bị chặn ở findNearestHandTarget,
    // đây là trạng thái dư) — đổi slot sang 'bench' TRƯỚC commit-position
    // trong cùng tick, vì commit-position chạy reconcile và nhánh kệ
    // (App.tsx:1913) sẽ kéo vật về kệ nếu slot còn 'shelf'.
    // Commit-position ngay sau đó chạy reconcile sẽ khôi phục displayScale
    // về 1:1 (khối scale-restore). Không đổi slot khi có verdict — dock
    // effect đã đặt slot dock đúng.
    // V36 (S-4): phát commit-slot ngay ở TICK RƠI ĐẦU TIÊN, không chờ
    // landed, và chỉ 1 lần (cờ shelfSlotFlipped trong session). Trước V36
    // các tick rơi giữa chừng chỉ commit-position nên reconcile tạm kéo vị
    // trí logic về kệ [slotX, 0,138, −0,450] — vật trượt thấy được về phía
    // kệ ~200–300 ms rồi ở tick landed lại damp ngược về vị trí đáp bàn
    // (glitch hiển thị, Phiên 05 §1.3.1). Câu "vô hại" cũ ở đây là SAI ở
    // tầng trực quan: trực quan đọc vị trí logic trong suốt thời gian rơi
    // (LabViewport3D tắt dẫn-theo-tay ngay khi buông), nên vị trí logic bị
    // kéo về kệ là thấy được trên màn hình. Sau V36 slot đã là 'bench' từ
    // tick đầu nên reconcile không còn kéo vị trí logic về kệ trong các
    // tick sau; trạng thái cuối vẫn đúng như trước.
    // Vòng 46: KHÔNG lật khi vòng rơi này đang đáp xuống kệ
    // (drop.shelfLanding — buông trong vùng kệ, xem createHandDropSession);
    // lật 'shelf'→'bench' ở đây sẽ phá đáp kệ. (Tên biến cục bộ
    // `shelfLanding` dưới đây nghĩa là "slot còn kệ → lật về bàn", khác
    // với trường drop.shelfLanding nghĩa là "đang đáp xuống kệ".)
    // Vòng 60: vật rời khay chờ bằng tay (slot còn 'staging', vòng rơi này
    // không đáp khay, không verdict) cũng lật về 'bench' ở tick rơi đầu
    // tiên bằng cùng cơ chế — slot không kẹt 'staging' khi vật đã ra khỏi
    // khay. Đáp khay lại (drop.stagingLanding) thì không lật.
    const slotFlipToBench =
      !drop.shelfSlotFlipped &&
      !drop.shelfLanding &&
      !drop.stagingLanding &&
      !drop.handVerdict &&
      !drop.handRedock &&
      !drop.handGauze &&
      // 12/12/2026 (lưới an toàn): slot dock ma (slot dock nhưng không
      // có cha) cũng lật về 'bench' — không thì reconcile giữ vật ở
      // slot treo sau khi đã đáp bàn. Dock thật có cha + verdict nên
      // không vào nhánh này.
      (inst.instanceState.attachmentSlot === 'shelf' ||
        inst.instanceState.attachmentSlot === 'staging' ||
        (!inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot !== undefined &&
          inst.instanceState.attachmentSlot !== 'bench'));
    if (slotFlipToBench) {
      effects.push({ kind: 'commit-slot', instanceId, slot: 'bench' });
    }
    // Vòng 46: tick landed của vòng đáp kệ — vị trí logic về đúng mặt kệ
    // [x, 0,138, −0,450] (không qua clampToBench ±0,435 của bàn). Vòng 47
    // (G11b): các tick rơi giữa chừng của đáp kệ cũng dùng chung landPos
    // kệ [curX, y, −0,450] — trước đây chúng dùng [dropX, y, dropZ] đã
    // kẹp ±0,435 nên vật nhảy 6,5 cm ở tick landed (từ −0,385 về −0,450).
    const landPos: [number, number, number] = drop.shelfLanding
      ? landed
        ? [curX, SHELF_Y_M, SHELF_Z_M]
        : [curX, y, SHELF_Z_M]
      : [dropX, y, dropZ];
    effects.push({
      kind: 'commit-position',
      instanceId,
      positionM: landPos,
    });
    if (!landed) {
      drops = {
        ...drops,
        [instanceId]: {
          ...drop,
          y,
          vy,
          vx,
          vz,
          curX,
          curZ,
          lastT: ctx.nowMs,
          shelfSlotFlipped: drop.shelfSlotFlipped || slotFlipToBench,
        },
      };
      changed = true;
    } else {
      // landed: dock theo đúng thứ tự ưu tiên 5 tầng (ống đong > gắn lại
      // > lưới > R10 > cũ — verdict đã có trong session, không hỏi lại).
      const next = { ...drops };
      delete next[instanceId];
      drops = next;
      changed = true;
      if (drop.handVerdict) {
        // Vòng 16 §1 (1b): landing parity — vật rơi đúng vào ống thì dock
        // vào trong ống như thả chuột.
        effects.push({
          kind: 'dock',
          instanceId,
          targetInstanceId: drop.handVerdict.targetInstanceId,
          slot: 'inside-vessel',
          positionM: [drop.handVerdict.centreX, 0.016, drop.handVerdict.centreZ],
          releaseHeightM: drop.releaseHeightM,
        });
      } else if (drop.handRedock) {
        // Vòng 30a: buông trên dock hợp lệ → dock thẳng vào đó.
        const redockDockY = handRedockLandingYM(
          drop.handRedock.slot,
          drop.handRedock.gateId,
        );
        effects.push({
          kind: 'dock',
          instanceId,
          targetInstanceId: drop.handRedock.targetInstanceId,
          slot: toDockSlot(drop.handRedock.slot, drop.handRedock.gateId),
          positionM: [drop.handRedock.centreX, redockDockY, drop.handRedock.centreZ],
          releaseHeightM: drop.releaseHeightM,
        });
      } else if (drop.handGauze) {
        // Vòng 31 (A1): buông trên lưới hợp lệ → dock 'on-gauze' như chuột.
        effects.push({
          kind: 'dock',
          instanceId,
          targetInstanceId: drop.handGauze.targetInstanceId,
          slot: 'on-gauze',
          positionM: [drop.handGauze.pos[0], GAUZE_SURFACE_Y_M, drop.handGauze.pos[2]],
          releaseHeightM: drop.releaseHeightM,
        });
      } else if (drop.shelfLanding) {
        // Vòng 46 (đặt vật lên kệ — chiều 2/2 của reconcile kệ): buông
        // trong vùng kệ, không verdict → slot 'shelf'; reconcile
        // (App.tsx:1913) xếp vật vào ô kệ ở lần render sau (X theo lưới kệ,
        // Y = 0,138, Z = −0,450). Ranh giới: vật chỉ "lên kệ" khi tay buông
        // trong vùng kệ — buông ngoài vùng kệ thì rơi xuống bàn như cũ.
        effects.push({ kind: 'commit-slot', instanceId, slot: 'shelf' });
      } else if (drop.stagingLanding) {
        // Vòng 60 (khu vực chờ): buông trong khay, không verdict → slot
        // 'staging' (attachedToInstanceId về null qua applySlotPatch);
        // vật không tính là đã dock (guard b.2 fail s2e) và không bị
        // reconcile kệ xếp lại (reconcile chỉ xếp slot 'shelf').
        effects.push({ kind: 'commit-slot', instanceId, slot: 'staging' });
      } else {
        // Vòng 73 (#19): shelf-drop chạm bàn → báo đã lấy xuống đúng 1
        // lần (tick landed duy nhất); hint V63 phía dưới vẫn xét độc lập.
        if (drop.fromShelfDrop) {
          effects.push({
            kind: 'notify',
            message: ctx.translateFn('layout.shelfDropDone', { name: ctx.displayNameOf(instanceId) }),
            level: 'success',
          });
        }
        // Vòng 63 (hint trượt lưới): đáp mặt bàn (không verdict dock/
        // redock/ống đong/lưới nào kích hoạt, không đáp kệ — điều kiện (d)
        // bản sửa D-14: R10 thường đáp bàn KHÔNG triệt hint). Phát đúng 1
        // hint 'notify' ở tick landed duy nhất khi đủ: (a) archetype thuộc
        // GAUZE_SNAP_VESSEL_ARCHETYPES; (b) có lưới wire-gauze visible,
        // không trên kệ (tìm theo mẫu resolveHandGauzeDrop); (c) XZ từ vị
        // trí đáp cuối (landPos đã commit) tới tâm lưới thuộc
        // (GAUZE_SNAP_XZ_THRESHOLD_M, HAND_MISS_GAUZE_BAND_MAX_M] — biên
        // trên 0,15 m chưa chốt (D-18). Hint không nhắc số W/tick (QĐ-44).
        const archetype = ctx.resolveArchetype(inst);
        if (archetype && GAUZE_SNAP_VESSEL_ARCHETYPES.includes(archetype)) {
          const gauze = ctx.instances.find(
            (i) =>
              i.visible &&
              i.instanceState.attachmentSlot !== 'shelf' &&
              ctx.resolveArchetype(i) === 'wire-gauze',
          );
          if (gauze) {
            const distM = Math.hypot(
              landPos[0] - gauze.transform.positionM[0],
              landPos[2] - gauze.transform.positionM[2],
            );
            if (distM > GAUZE_SNAP_XZ_THRESHOLD_M && distM <= HAND_MISS_GAUZE_BAND_MAX_M) {
              effects.push({
                kind: 'notify',
                // Vòng 70: nhắc vị trí gạc — giữ ngoài phạm vi gắn của V70 (chỉ near-miss), master mở rộng nếu muốn.
                message: ctx.translateFn('guard.wf11.handMissGauze'),
                level: 'info',
              });
            }
          }
        }
      }
    }
  }
  return { state: changed ? { ...state, drops } : state, effects };
}

// ---------------------------------------------------------------------------
// 12/12/2026 — Lưới an toàn cuối (handSafetyNet.ts): App quét thấy vật cao
// hơn mặt đỡ mà không ai cầm chặt đủ ngưỡng → ép rơi tại đây, không qua
// panel/máy ý định. Ba trường hợp:
//  1. Đang có drop session (rơi kẹt/đáp sai độ cao): tua createdMs về quá
//     khứ để tick stepHandDrop kế tiếp đáp ngay tại dockY/khớp đã chốt
//     (kèm dock effect đúng đường landed) — không kéo vật xuyên đĩa cân.
//  2. App còn ghi grab (panel đã buông, khớp vàng→xanh, nhưng grab App
//     chưa xóa): xóa grab + tạo drop tại vị trí logic hiện tại của vật.
//  3. Vật treo tự do (không grab, không drop): tạo drop thẳng đứng tại XZ
//     hiện tại, vận tốc đầu hướng xuống để chạm mặt đỡ nhanh mà vẫn thấy
//     rơi theo trọng lực. Verdict khớp đo bên dưới do App hỏi trước và
//     đưa qua ctx.dropVerdicts như đường buông thường.
// Mọi trường hợp đều dispatch-grab-state null: viewport bỏ handHeldRef nên
// settle loop kéo mesh xuống vị trí logic — state đáp mà mesh ở lại độ
// cao cũ cũng bị kéo chạm bàn.
// ---------------------------------------------------------------------------
export function forceDropFloatingObject(
  state: HandSessionState,
  instanceId: string,
  ctx: HandSessionContext,
): HandSessionResult {
  const inst = ctx.instances.find((i) => i.instanceId === instanceId);
  if (!inst) return { state, effects: [] };
  const existing = state.drops[instanceId];
  if (existing) {
    return {
      state: {
        ...state,
        grab: state.grab?.instanceId === instanceId ? null : state.grab,
        drops: {
          ...state.drops,
          [instanceId]: { ...existing, createdMs: ctx.nowMs - HAND_DROP_MAX_MS - 1 },
        },
      },
      effects: [
        { kind: 'dispatch-grab-state', heldInstanceId: null, grabAnchor: null },
      ],
    };
  }
  const drop = createHandDropSession(
    instanceId,
    {
      x: inst.transform.positionM[0],
      z: inst.transform.positionM[2],
      heightM: Math.max(0, inst.transform.positionM[1]),
    },
    { x: 0, y: -0.8, z: 0 },
    ctx,
  );
  if (!drop) return { state, effects: [] };
  return {
    state: {
      ...state,
      grab: state.grab?.instanceId === instanceId ? null : state.grab,
      lastReleased: { instanceId, atMs: ctx.nowMs },
      drops: { ...state.drops, [instanceId]: drop },
    },
    effects: [
      {
        kind: 'dispatch-grab-state',
        heldInstanceId: null,
        grabAnchor: null,
        drop: { instanceId: drop.instanceId, landing: drop.landing, shelfLanding: drop.shelfLanding },
      },
    ],
  };
}
