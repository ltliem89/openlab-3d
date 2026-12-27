/**
 * HAND-01 (Vòng 2) — Panel camera nhận diện bàn tay.
 * Hiện khi người dùng bật nút Camera (mặc định TẮT). Vẽ video selfie + khung
 * xương tay + con trỏ tay. Không lưu frame/landmark, không gửi đi đâu.
 *
 * Sự kiện gửi lên App qua onHandEvent:
 * - move: con trỏ tay di chuyển trên mặt bàn (x, z, heightM).
 * - grab: bắt đầu chụm (cầm) — App tìm vật gần con trỏ nhất để cầm.
 * - release: buông tay — App cho vật rơi (kèm vận tốc tay để giữ quán tính).
 * - place: nắm tay (G4) trong lúc đang cầm — App đặt vật xuống nhẹ (vận tốc 0).
 * - tracking-lost: mất tay quá grace 300 ms giữa lúc cầm — App tự buông nhẹ.
 * - tap: chụm ngắn + ít di chuyển — App chọn vật / mở mạng chỉ dẫn.
 * - rotate: đang xoay 2 tay (delta yaw mỗi khung) — App quyết đích xoay,
 *   tích lũy yaw + ghi góc tới cho SLB/PRM.
 * - rotate-end: kết thúc xoay (1 tay buông/mất dấu) — App commit góc cuối.
 *
 * Tầng trực quan xoay (Vòng 30b): panel dispatch 'openlab:hand-rotate'
 * {deltaYawRad, pointA, pointB} mỗi khung đang xoay để LabViewport3D damp
 * yaw của đích xoay (λ=36 như tay xoay chuột); App báo đích qua
 * 'openlab:hand-rotate-target' {instanceId}.
 *
 * Tầng trực quan (GĐ1 Iron Man): panel dispatch vị trí tay đã lọc mỗi khung
 * hình qua CustomEvent 'openlab:hand-cursor' {point, grabbing, landmarks} để
 * LabViewport3D vẽ tay ảo + bóng đáp + dẫn vật đang cầm theo khung hình —
 * không qua React state, không chờ commit logic 100 ms.
 *
 * GĐ3 (Iron Man) — hai tay: slot A (tay xuất hiện đầu tiên, giữ toàn bộ hành
 * vi GĐ1/GĐ2) + slot B (tay thứ hai, bộ lọc + luật Z + máy trạng thái riêng).
 * - Cổng hiệu năng: chỉ bật 2 tay khi median inference GPU < 60 ms trong 5 s
 *   liên tục (controller báo qua onTwoHandsGate); không đạt → giữ 1 tay.
 *   Vòng 50 nới từ 40 ms (D0(a): median tay thật 29/49/54 ms).
 *   Chuyển 1↔2 tay chỉ khi không cầm vật (đang cầm thì hoãn tới lúc buông).
 * - G7 zoom: 2 tay cùng mở + span đổi > 7% giữ ≥ 120 ms (13/12/2026 làn 1) → dispatch
 *   'openlab:hand-zoom' {factor, midX, midZ} mỗi khung đang zoom (dolly
 *   camera ở viewport, KHÔNG scale vật); đang cầm thì không zoom.
 * - G9 cầm 2 tay: 1 tay nắm (neo) + 1 tay chụm (dẫn) → di chuyển chậm một
 *   nửa + ổn định hơn; buông 1 tay vẫn giữ vật bằng tay còn lại, buông cả
 *   2 mới rơi (tracker TwoHandGrabTracker giữ quyền rơi).
 * - Tay trái/phải theo nhãn MediaPipe qua mirrorHandedness (xem handMath) —
 *   slot ổn định theo tay cả phiên, vai trò dẫn/neo tính theo tư thế ngón,
 *   không theo slot.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { translate, useLanguage } from '../../i18n/LanguageContext';
// Vòng 19 (§6.4): trạng thái thu nhỏ ghi vào ol3d_annotations_v1 (chung với
// lựa chọn chú thích; không PII).
// Vòng 21: ghi qua updateAnnotationPrefs (ghi gộp) + đồng bộ qua event,
// không còn tự đọc-ghi toàn bộ object.
import {
  loadAnnotationPrefs,
  updateAnnotationPrefs,
  subscribeAnnotationPrefs,
} from '../layout/annotationPrefs';
import { HandTrackingController } from '../../hand-tracking/HandTrackingController';
import type { HandLandmarks } from '../../hand-tracking/HandTrackingController';
import {
  benchPointFromHand,
  calibrateDepthReference,
  classifyFingerPose,
  computeHandProfile,
  computePinchRatio,
  DEFAULT_HAND_SIZE_REF_RATIO,
  DepthTrustTracker,
  HAND_CALIBRATION_FRAMES,
  HAND_LANDMARK_CONNECTIONS,
  HandIntentMachine,
  HandReleaseFailsafe,
  HandVelocityTracker,
  handAvatarSpreadScale,
  handOpenness01,
  handSizePx,
  HAND_TWO_HANDS_GATE_MEDIAN_MS,
  HAND_VIEWPORT_ROTATE_ENTER,
  HAND_VIEWPORT_ROTATE_EXIT,
  HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS,
  isDepthFreezeOverridable,
  isGrabPinch,
  isHandNearFrameEdge,
  isShelfZone,
  isZoomOpenPose,
  makeHandPointFilters,
  palmLandmarksInFrame,
  palmNormalAbsZ,
  pinchAimLandmark,
  pinchAimBenchPoint,
  handFuncEnabled,
  depthCalibrationReminderNeeded,
  rotateAngleFromHands,
  SHELF_Z_M,
  spanBetweenLm9,
  stepHandPoint,
  TwoHandGestureArbiter,
  TwoHandGrabTracker,
  TwoHandRotateTracker,
  TwoHandViewportRotateTracker,
  TwoHandZoomTracker,
  validateTwoPointCalibration,
  viewportSlowFactor,
} from '../../hand-tracking/handMath';
import { handPerfStats, updateHandPerfStats } from '../../three-runtime/perfStats';
// Iron Man 21/12 (Ngày 1): mốc phiên camera + đợt mất tay cho log
// baseline tại máy (chỉ số tổng hợp, không landmark/frame).
import {
  recordHandBaselinePointSample,
  recordHandBaselineSeen,
  startHandBaselineSession,
  stopHandBaselineSession,
} from '../../hand-tracking/handBaseline';
import { formatHandDiag } from '../../hand-tracking/handSafetyNet';
import type { HandDiagSnapshot } from '../../hand-tracking/handSafetyNet';
// Vòng 67 §2.4: tracker exploded view + sự kiện mức tách cho viewport.
import { createExplodeTracker, stepExplodeTracker } from '../../hand-tracking/explodeTracker';
import { EXPLODE_EVENT, ExplodeEventDetail } from '../../domain/explodeView';
// Vòng 53: con trỏ-tay→DOM (chế độ riêng, màu tím — xem handCursor.ts).
import {
  clampHandScrollTop,
  HAND_CURSOR_DWELL_MS,
  HandCursorDwellTracker,
  HandCursorModeTracker,
  HandPanelScrollTracker,
  screenPointFromHand,
} from '../../hand-tracking/handCursor';
// Vòng 79: cầu nối tay → canvas mạng nơ-ron (handCanvasBridge.ts).
import {
  HandCanvasBridge,
  parseHandCanvasData,
  type HandCanvasEvent,
} from '../../hand-tracking/handCanvasBridge';
// GĐ1 14/12/2026 (làn B2 mục 3/6/7): fine mode + clutch/mất dấu +
// hiệu chuẩn cá nhân — module thuần handPrecision, panel nối vào luồng.
import {
  clearHandPersonalCalibration,
  DEFAULT_HAND_PINCH_CALIBRATION,
  deriveHandPersonalCalibration,
  HandCalibrationCollector,
  HandPrecisionController,
  isHandCalibrationSkipped,
  loadHandPersonalCalibration,
  saveHandCalibrationSkipped,
  saveHandPersonalCalibration,
} from '../../hand-tracking/handPrecision';
import type {
  HandPersonalCalibration,
  HandPinchCalibration,
} from '../../hand-tracking/handPrecision';
import type {
  BenchPoint,
  DepthCalibrationTwoPoint,
  FingerPose,
  HandIntentEmission,
  HandPointFilters,
  HandProfile,
  HandSide,
  HandVelocity,
  Landmark,
  TwoHandGrabMode,
} from '../../hand-tracking/handMath';

import {
  classifyHandPointPose,
  HAND_KNOB_ENABLED,
  HAND_KNOB_RELEASE_RATIO,
  HAND_POINT_ENABLED,
  handPointPoseFromLandmarks,
  wristRollFromLandmarks,
} from '../../hand-tracking/handKnobPoint';
import type {
  HandKnobSample,
  HandPointPoseVerdict,
} from '../../hand-tracking/handKnobPoint';
import {
  arbitrateTwoPinch,
  HAND_LIGHT_GATE_ENABLED,
  magnifierConfirmApplied,
  magnifierRequestFactor,
  magnifierReturnTarget,
  primaryLockSlotDecision,
  shouldRunMagnifier,
  HAND_MAGNIFIER_ENABLED,
  HAND_PAGE_FLIP_ENABLED,
  HAND_PRIMARY_LOCK_ENABLED,
  LightGateTracker,
  lightWarningI18nKey,
  PageFlipSession,
  PrimaryHandLock,
  TwoPinchMagnifierSession,
} from '../../hand-tracking/handMagnifierPageLock';
import type { HandCandidate } from '../../hand-tracking/handMagnifierPageLock';

export type HandEvent =
  | {
      type: 'move';
      point: BenchPoint;
      /** Điểm ngắm đầu ngón chụm (lm4/lm8) — chỉ hit-test affordance. */
      aimPoint?: BenchPoint;
      /** Iron Man Ngày 4: mẫu góc lăn cổ tay tay dẫn/chính (vặn núm). */
      knob?: HandKnobSample;
      /** Iron Man Ngày 4: verdict pose chỉ tay khi tay rảnh. */
      pointPose?: HandPointPoseVerdict | null;
    }
  | {
      type: 'grab';
      point: BenchPoint;
      rawPoint?: BenchPoint;
      aimPoint?: BenchPoint;
      /** Vòng 3: session tự phát khi phân xử chờ kết luận cầm thân vật. */
      forceParentGrab?: boolean;
      /** Iron Man Ngày 4: mẫu góc lăn lúc chụm (mốc θ₀ vặn núm). */
      knob?: HandKnobSample;
    }
  | { type: 'release'; point: BenchPoint; aimPoint?: BenchPoint; velocity: HandVelocity }
  | { type: 'place'; point: BenchPoint; aimPoint?: BenchPoint }
  | { type: 'tracking-lost'; point: BenchPoint; aimPoint?: BenchPoint }
  | { type: 'tap'; point: BenchPoint; aimPoint?: BenchPoint }
  // Vòng 30b (GĐ5b, G8): xoay 2 tay — App quyết đích + tích lũy yaw
  // (panel chỉ gửi delta); 'rotate-end' = kết thúc xoay, App commit góc cuối.
  | { type: 'rotate'; deltaYawRad: number; pointA: BenchPoint; pointB: BenchPoint }
  | { type: 'rotate-end' };

/** Chi tiết sự kiện 'openlab:hand-cursor' (tầng trực quan theo khung hình, GĐ1). */
export interface HandCursorDetail {
  point: BenchPoint | null;
  grabbing: boolean;
  /** Vòng 46: tay đang chụm (pose 'pinch') — kể cả khi chụm trượt (chưa
   * chạm vật nào); viewport tô cam nhạt khi chụm-trượt, cam đặc khi cầm được. */
  pinching: boolean;
  landmarks: Landmark[] | null;
  /** 11/12/2026 (làn 4): k = s/sRef tay 1 — viewport chia độ xòe landmark
   * cho k để cỡ tay ảo không đổi theo khoảng cách tới camera. */
  spreadScale?: number;
  /** GĐ4: performance.now() lúc panel dispatch — viewport đo độ trễ tay→vật. */
  frameAtMs: number;
  // GĐ3: tay thứ hai + điểm tay DẪN (tay đang cầm vật — có thể là tay 2
  // khi thứ tự cầm đảo nhau; null khi không cầm).
  point2: BenchPoint | null;
  grabbing2: boolean;
  /** Vòng 46: tay 2 đang chụm (như pinching của tay 1). */
  pinching2: boolean;
  landmarks2: Landmark[] | null;
  /** 11/12/2026 (làn 4): k = s/sRef tay 2 (như spreadScale). */
  spreadScale2?: number;
  heldPoint: BenchPoint | null;
  /** Điểm ngắm đầu ngón chụm tay chính — vòng tiệm cận affordance. */
  aimPoint?: BenchPoint | null;
  /** GĐ1 14/12/2026 (mục 3): đang đặt chính xác (fine) — heldPoint đã
   *  là điểm hiệu dụng 0,35× nên vật/bóng đáp đúng ngay cả khi viewport
   *  chưa đọc cờ này. ĐIỂM NỐI VIEWPORT (làn khác): đọc fineMode để tô
   *  bóng đáp rõ/vòng quanh vật; clutchActive để giữ khớp vàng + nhãn
   *  "nghỉ tay" khi tay đã hạ/mở mà vật vẫn đứng yên. */
  fineMode?: boolean;
  /** GĐ1 14/12/2026 (mục 6): đang clutch nghỉ tay (vật đóng băng). */
  clutchActive?: boolean;
}

/** Chi tiết sự kiện 'openlab:hand-camera-state' (GĐ4, thắng 7): camera tay bật/tắt. */
export interface HandCameraStateDetail {
  on: boolean;
}

/** Chi tiết sự kiện 'openlab:hand-screen-cursor' (Vòng 53): vị trí con trỏ
 * tay trên màn hình (pixel CSS, gốc góc trên-trái cửa sổ) — kênh riêng,
 * tách khỏi 'openlab:hand-cursor' (tọa độ bàn) để viewport không nhầm
 * tọa độ màn hình thành tọa độ bàn. dwellMs = tiến trình dwell (ms). */
export interface HandScreenCursorDetail {
  clientX: number;
  clientY: number;
  pinching: boolean;
  dwellMs: number;
}

/** Chi tiết sự kiện 'openlab:toast' (GĐ4): App đẩy vào hàng đợi toast Z2. */
export interface HandToastDetail {
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

/** Chi tiết sự kiện 'openlab:hand-zoom' (GĐ3, G7): factor > 1 = phóng to. */
export interface HandZoomDetail {
  factor: number;
  /** Điểm giữa 2 tay (tọa độ bàn, m) — tâm zoom khi chưa chọn vật nào. */
  midX: number;
  midZ: number;
  /**
   * Viewport ghi lại factor ĐÃ ÁP thật vào chính object này (dispatch
   * đồng bộ): sau kẹp 0,9–1,1/khung + kẹp khoảng cách camera; 1 khi
   * bị bỏ qua (vừa orbit chuột). Kính lúp dùng để nhãn ×n khớp mức
   * phóng thật và trả về 1× không lố qua điểm gốc (P1 21/12).
   */
  appliedFactor?: number;
}

/** Chi tiết sự kiện 'openlab:hand-rotate' (Vòng 30b, G8): delta yaw mỗi khung đang xoay VẬT. */
export interface HandRotateDetail {
  /** Δyaw của khung này (radian, đã qua vùng chết 1° + kẹp ±5° (Vòng 51: nới từ 3°) + dấu ROTATE_SIGN). */
  deltaYawRad: number;
  /** Điểm chụm 2 tay (tọa độ bàn) — App dùng để quyết đích xoay VẬT. */
  pointA: BenchPoint;
  pointB: BenchPoint;
}

/**
 * Chi tiết sự kiện 'openlab:hand-viewport-rotate' (Vòng 51): delta yaw mỗi
 * khung đang xoay KHUNG NHÌN (không phải xoay VẬT). Viewport quay offset
 * của goal qua rotateCameraOffset (yaw, pitch = 0), kẹp ±120°/phiên theo
 * home goal; chip hướng + góc tích lũy viewport tự tính từ góc đã áp.
 */
export interface HandViewportRotateDetail {
  /**
   * Δyaw của khung này (độ, theo quy ước rotateCameraOffset: > 0 = ngược
   * chiều kim đồng hồ nhìn từ trên xuống = quẹo trái; P > 0 → Δyaw < 0
   * = quẹo phải).
   */
  deltaYawDeg: number;
}

/**
 * Vòng 56 (bước 0 — HUD chẩn đoán xoay khung nhìn 2 tay): nhãn tiếng Việt
 * cho mã lý do chặn (mã lưu trong kho handPerfStats để ?perf=1 hiển thị
 * dạng mã, như freeze reason). Thứ tự ưu tiên khi chọn mã (xem block
 * viewport): holding → gate-closed → lost → zoom-lock → freeze → not-open
 * → p-low → slow. Điều kiện twist-idle không có mã riêng: twist đòi 2 tay
 * chụm nên đã bị 'not-open' bao (pose chụm loại trừ pose mở).
 */
// Vòng 69 (KT-04): hậu tố key i18n cho mã lý do chặn (nhãn ở
// perf.handRotateBlock.* trong bảng dịch vi/en). Mã lạ không có hậu tố
// thì chip hiện đúng mã gốc (không gọi translate với key rỗng hậu tố).
const BLOCK_KEY_SUFFIX: Record<string, string> = {
  holding: 'holding',
  'gate-closed': 'gateClosed',
  lost: 'lost',
  'zoom-lock': 'zoomLock',
  'freeze-both': 'freezeBoth',
  'freeze-right': 'freezeRight',
  'freeze-left': 'freezeLeft',
  'not-open-both': 'notOpenBoth',
  'not-open-right': 'notOpenRight',
  'not-open-left': 'notOpenLeft',
  'p-low': 'pLow',
  'slow-degraded': 'slowDegraded',
  'slow-stop': 'slowStop',
  freeze: 'freeze',
  'not-open': 'notOpen',
};

/** Trạng thái riêng của một slot tay (GĐ3: slot A + slot B song song). */
interface HandSlotState {
  intent: HandIntentMachine;
  /** Bộ lọc One Euro điểm tay — tham số một nguồn ở makeHandPointFilters
   *  (handMath, 13/12/2026 làn 1; Z lọc nặng hơn X/H vì nhiễu nhất). */
  filters: HandPointFilters;
  lastPoint: BenchPoint | null;
  /** Vòng 48 (KT-15-S-2): đích đã kẹp TRƯỚC lọc — gốc kẹp của khung sau.
   *  Giữ riêng với lastPoint (điểm đã lọc): kẹp theo điểm đã lọc làm tốc
   *  độ hiệu dụng chỉ còn alpha × kẹp. */
  lastClamped: BenchPoint | null;
  lastZ: number;
  lastFrameMs: number;
  depthTrust: DepthTrustTracker;
  /** Vòng 47: điểm khung trước có đang dính kệ không (hysteresis thoát kệ). */
  shelfSnapped: boolean;
  /** Vòng 3: aim đầu ngón khung gần nhất + aim lúc đang chụm (tap dùng
   *  aim khung chụm, không phải khung ngón đã mở). */
  lastAimPoint: BenchPoint | null;
  pinchAimPoint: BenchPoint | null;
}

function newHandSlotState(): HandSlotState {
  return {
    intent: new HandIntentMachine(),
    filters: makeHandPointFilters(),
    lastPoint: null,
    lastClamped: null,
    lastZ: 0,
    lastFrameMs: 0,
    depthTrust: new DepthTrustTracker(),
    shelfSnapped: false,
    lastAimPoint: null,
    pinchAimPoint: null,
  };
}

interface Props {
  onHandEvent: (e: HandEvent) => void;
  onError: (message: string) => void;
  /** Vòng 47: danh sách cột X của vật trên kệ (từ App — scene.instances đã
   *  reconcile, filter slot 'shelf' → map positionM[0]); panel dùng để
   *  dính kệ theo X+cao (NCKH #3 §4.3). Không có thì luật cũ V46 (Z sâu). */
  shelfXs?: readonly number[];
}

export function HandCameraPanel({ onHandEvent, onError, shelfXs }: Props) {
  const { t, lang } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<string>(() => t('layout.handLoadingModel'));
  const [modelSource, setModelSource] = useState<string>('');
  const [grabbing, setGrabbing] = useState(false);
  // 12/12/2026: lớp chẩn đoán buông vật trên khung camera, mặc định BẬT
  // tới khi user xác nhận hết lỗi lơ lửng — tắt trong Cài đặt (App phát
  // 'openlab:hand-diag-toggle', khóa ol3d_hand_diag). Nội dung ghi trực
  // tiếp qua ref mỗi 200 ms theo số liệu App, không setState mỗi khung.
  const [handDiagEnabled, setHandDiagEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ol3d_hand_diag') !== 'false';
    } catch {
      return true;
    }
  });
  const handDiagRef = useRef<HTMLDivElement | null>(null);
  const handDiagPanelRef = useRef({
    holding: false,
    grabMode: 'single',
    guideSlot: null as string | null,
    poseA: 'other',
    poseB: 'other',
    ratioA: NaN,
    ratioB: NaN,
    tightGrip: false,
    lastRelease: t('layout.handDiagNoRelease'),
  });
  useEffect(() => {
    const onToggle = (e: Event) => {
      const d = (e as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof d?.enabled === 'boolean') setHandDiagEnabled(d.enabled);
    };
    const onDiag = (e: Event) => {
      const el = handDiagRef.current;
      if (!el) return;
      const d = (e as CustomEvent<Partial<HandDiagSnapshot>>).detail;
      el.textContent = formatHandDiag({
        ...handDiagPanelRef.current,
        appHeldId: d.appHeldId ?? null,
        drops: d.drops ?? [],
        floating: d.floating ?? null,
        lastSafety: d.lastSafety ?? t('layout.handDiagNoSafety'),
      });
    };
    window.addEventListener('openlab:hand-diag-toggle', onToggle);
    window.addEventListener('openlab:hand-diag-state', onDiag);
    return () => {
      window.removeEventListener('openlab:hand-diag-toggle', onToggle);
      window.removeEventListener('openlab:hand-diag-state', onDiag);
    };
  }, []);
  // Vòng 19 (§6.4): thu nhỏ thành mini preview 96×72 px (video vẫn chạy để
  // nhận diện tiếp); chấm trạng thái: vàng = đang cầm, xanh = thấy tay,
  // xám = chưa thấy tay.
  const [minimized, setMinimized] = useState<boolean>(
    () => loadAnnotationPrefs().cameraMinimized,
  );
  const [handSeen, setHandSeen] = useState(false);
  const handSeenRef = useRef(false);
  // Vòng 46 (phản hồi mép khung / ra khỏi khung): viền video đổi màu khi
  // tay gần mép (vàng) hoặc đã ra khỏi khung (đỏ); đổi state chỉ khi trạng
  // thái đổi (tránh setState mỗi khung hình) nên giữ gương qua ref.
  const [frameEdge, setFrameEdge] = useState(false);
  const frameEdgeRef = useRef(false);
  const [frameOut, setFrameOut] = useState(false);
  const frameOutRef = useRef(false);
  // GĐ4 (thắng 5): draw() chạy trong closure effect mount 1 lần nên
  // `minimized` (state) sẽ stale — giữ gương qua ref để vẽ thưa khi panel
  // thu nhỏ (mini 96×72 chỉ cần vẽ khung xương mỗi 2 khung).
  const minimizedRef = useRef(minimized);
  useEffect(() => {
    minimizedRef.current = minimized;
  }, [minimized]);
  const drawCountRef = useRef(0);
  // GĐ2: hiệu chuẩn tay — nút "Hiệu chuẩn tay" thu 15 mẫu cỡ tay (~0,5 s);
  // đang thu mẫu thì nút bị khóa; dòng hiệu chuẩn hiện gợi ý/trạng thái.
  // Vòng 49 (NCKH #3 §5.2): 2 bước — bước 1 lưu mốc gần (sNear), bước 2
  // lưu mốc xa (sFar) → map 2 điểm; nhãn nút đổi theo bước (calibStep).
  const [calibrating, setCalibrating] = useState(false);
  const [calibStep, setCalibStep] = useState<1 | 2>(1);
  const [calibLine, setCalibLine] = useState<string | null>(null);
  // V56-fix (đòn 2): dòng trạng thái hồ sơ tay (đang đo / xong kèm P₀ /
  // chưa hiệu chuẩn được) — đổi hiếm nên qua React state như calibLine.
  const [profileLine, setProfileLine] = useState<string | null>(null);
  // GĐ1 14/12/2026 (mục 7): hiệu chuẩn cá nhân rút gọn — đọc
  // sessionStorage (cùng vòng đời đồng ý camera, đóng tab là mất; không
  // landmark/ảnh/localStorage). calibRef là bản frame callback đọc.
  const [personalCalib, setPersonalCalib] = useState<HandPersonalCalibration | null>(
    () => {
      try {
        return loadHandPersonalCalibration(window.sessionStorage);
      } catch {
        return null;
      }
    },
  );
  const [personalSkipped, setPersonalSkipped] = useState<boolean>(() => {
    try {
      return isHandCalibrationSkipped(window.sessionStorage);
    } catch {
      return false;
    }
  });
  const calibRef = useRef<HandPinchCalibration>(
    personalCalib ?? DEFAULT_HAND_PINCH_CALIBRATION,
  );
  const personalSizeRatioRef = useRef<number | null>(
    personalCalib?.handSizeRatio ?? null,
  );
  const personalCollectorRef = useRef(new HandCalibrationCollector());
  const [personalPhase, setPersonalPhase] = useState<string>('idle');
  const [personalLine, setPersonalLine] = useState<string | null>(null);
  const brightnessCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const personalPhaseShownRef = useRef<string>('idle');
  // GĐ3: 2 tay có đang bật không (cổng hiệu năng) — đổi dòng gợi ý cuối panel.
  const [twoHands, setTwoHands] = useState(false);
  // Vòng 53: con trỏ-tay→DOM (chế độ riêng, màu tím). Máy trạng thái chế
  // độ + tracker dwell sống trong ref (không qua React state mỗi khung —
  // vị trí con trỏ/vòng dwell cập nhật trực tiếp qua ref DOM, như canvas
  // khung xương). cursorMode (state) chỉ đổi khi vào/ra chế độ (hiếm).
  const [cursorMode, setCursorMode] = useState(false);
  const cursorModeRef = useRef(new HandCursorModeTracker());
  const cursorDwellRef = useRef(new HandCursorDwellTracker());
  // GĐ1 14/12/2026 (làn C tích hợp): cuộn panel bằng chụm-kéo dọc —
  // tracker thuần handCursor + neo phần tử cuộn/nút tại điểm bắt đầu
  // chụm (tapCompleted click đúng nút neo, không click nút trôi tới).
  const cursorScrollRef = useRef(new HandPanelScrollTracker());
  const cursorScrollAnchorRef = useRef<{
    scrollEl: HTMLElement;
    clickable: HTMLElement | null;
  } | null>(null);
  // Vòng 79: cầu nối canvas nơ-ron + tracker zoom 2 tay riêng cho modal
  // + trạng thái kéo popup bằng tay (chụm-giữ thanh tiêu đề).
  const handCanvasBridgeRef = useRef(new HandCanvasBridge());
  const handCanvasElRef = useRef<HTMLCanvasElement | null>(null);
  const handCanvasZoomRef = useRef(new TwoHandZoomTracker());
  const popupDragRef = useRef<{ el: HTMLElement; pinchStartMs: number | null; down: boolean } | null>(null);
  const cursorDotRef = useRef<HTMLDivElement | null>(null);
  // Làn B 11/12/2026 (tay điều khiển hộp thoại): khóa dwell theo TỪNG phần
  // tử, không chỉ theo tên data-hand-clickable — nhiều nút dùng chung một
  // tên (vd neural-device-add, project-load, socratic-option): trước đây
  // trượt từ nút này sang nút cùng tên bị coi là cùng target (dwell cộng
  // dồn, chốt clickedKey chặn click nút thứ hai). WeakMap gán id ổn định
  // cho mỗi phần tử; nhãn hiển thị vẫn là tên gốc.
  const handTargetIdsRef = useRef(new WeakMap<HTMLElement, number>());
  const handTargetSeqRef = useRef(0);
  const cursorArcRef = useRef<SVGCircleElement | null>(null);
  const cursorLabelRef = useRef<HTMLSpanElement | null>(null);
  const enterCursorModeUI = () => {
    cursorDwellRef.current.reset();
    setCursorMode(true);
  };
  const exitCursorModeUI = () => {
    cursorDwellRef.current.reset();
    cursorScrollRef.current.reset();
    cursorScrollAnchorRef.current = null;
    // Vòng 79: thoát chế độ con trỏ → reset cầu nối canvas (phát
    // pointerup chống kẹt kéo) + bỏ trạng thái kéo popup.
    if (handCanvasElRef.current) {
      const rect = handCanvasElRef.current.getBoundingClientRect();
      for (const ev of handCanvasBridgeRef.current.reset(rect.left, rect.top)) {
        handCanvasElRef.current.dispatchEvent(
          new PointerEvent(ev.type, {
            clientX: ev.clientX,
            clientY: ev.clientY,
            bubbles: true,
            cancelable: true,
            pointerId: 79,
            pointerType: 'touch',
            isPrimary: true,
            button: 0,
            buttons: 0,
          }),
        );
      }
      handCanvasElRef.current = null;
    }
    popupDragRef.current = null;
    handCanvasZoomRef.current.reset();
    setCursorMode(false);
  };
  // Vòng 53: vào chế độ bằng nút DOM (đường vào thứ hai cho người dùng
  // chuột); ra chế độ bằng chip "Về bàn" hoặc Esc. Nút vào bị khóa khi
  // đang cầm vật (đang cầm thì không mang vật sang chế độ con trỏ).
  const enterCursorMode = () => {
    cursorModeRef.current.forceEnter();
    enterCursorModeUI();
  };
  const exitCursorMode = () => {
    cursorModeRef.current.forceExit();
    exitCursorModeUI();
  };
  const updateCursorDot = (x: number, y: number, progress: number, label: string | null) => {
    const dot = cursorDotRef.current;
    if (dot) dot.style.transform = `translate3d(${x - 22}px, ${y - 22}px, 0)`;
    const arc = cursorArcRef.current;
    if (arc) {
      const c = 2 * Math.PI * 18;
      arc.style.strokeDashoffset = String(c * (1 - progress));
    }
    const lab = cursorLabelRef.current;
    if (lab) lab.textContent = label ?? '';
  };
  // Vòng 56 (bước 0 — HUD chẩn đoán xoay khung nhìn 2 tay): chip chẩn đoán
  // trong panel (luôn hiện ở panel đầy đủ — cả khi cổng đóng để đọc được
  // "cổng đóng"; mini 96×72 không hiện, đọc qua ?perf=1). Nội dung cập nhật
  // trực tiếp qua ref DOM mỗi khung (như updateCursorDot — không qua React
  // state để khỏi re-render mỗi khung) + mirror vào kho handPerfStats để
  // PerfHud (?perf=1) đọc được (nhịp 1 s). Nhãn tiếng Việt cho mã lý do
  // chặn (mã lưu trong kho để ?perf=1 hiển thị dạng mã, như freeze reason).
  const rotateDiagRef = useRef<HTMLDivElement | null>(null);
  // Làn 2 (13/12/2026): chuỗi HUD chẩn đoán đã ghi lần trước — chỉ ghi
  // DOM khi đổi (trước đây ghi textContent mỗi khung kể cả khi giống hệt).
  const lastRotateDiagTextRef = useRef('');
  const updateRotateDiagHud = () => {
    const st = stateRef.current;
    const el = rotateDiagRef.current;
    const median = handPerfStats.inferenceMedianMs;
    const medianTxt = Number.isFinite(median) ? String(Math.round(median)) : '—';
    const pTxt = Number.isFinite(st.rotatePCurrent)
      ? String(Math.round(st.rotatePCurrent * 100) / 100)
      : '—';
    const pMaxTxt = Number.isFinite(st.rotatePMax)
      ? String(Math.round(st.rotatePMax * 100) / 100)
      : '—';
    const gateTxt = translate(
      langRef.current,
      st.gateEnabled ? 'perf.handRotateGateOpen' : 'perf.handRotateGateClosed',
    );
    const lockTxt = st.rotateLock ?? '—';
    const blockSuffix = st.rotateBlockReason
      ? BLOCK_KEY_SUFFIX[st.rotateBlockReason]
      : undefined;
    const blockTxt = st.rotateBlockReason
      ? blockSuffix
        ? translate(langRef.current, 'perf.handRotateBlock.' + blockSuffix)
        : st.rotateBlockReason
      : '—';
    // V56-fix (đòn 5): phản hồi intent thấy ngay — thanh P hiện từ khung
    // vào intent (không chờ rotating) + hệ số chậm k + P₀ hồ sơ/valid +
    // mã chặn mới chữ người đọc được. Không thêm nhãn 3D mới.
    const slowFactor = viewportSlowFactor(median);
    const slowTxt = String(Math.round(slowFactor * 100) / 100);
    const pBarBlocks = Number.isFinite(st.rotatePCurrent)
      ? Math.max(0, Math.min(10, Math.round((st.rotatePCurrent / 0.3) * 10)))
      : 0;
    const pBar = '█'.repeat(pBarBlocks) + '░'.repeat(10 - pBarBlocks);
    const profile = st.handProfile;
    const p0Txt = profile
      ? String(Math.round(profile.p0 * 1000) / 1000)
      : '—';
    const profileValidTxt = translate(
      langRef.current,
      profile?.valid ? 'perf.handRotateProfileValidYes' : 'perf.handRotateProfileValidNo',
    );
    if (el) {
      const diagText = translate(langRef.current, 'perf.handRotateDiagTemplate', {
        p: pTxt,
        pmax: pMaxTxt,
        state: st.rotateState,
        pbar: pBar,
        gate: gateTxt,
        median: medianTxt,
        slowfactor: slowTxt,
        p0: p0Txt,
        valid: profileValidTxt,
        lock: lockTxt,
        block: blockTxt,
        intent: st.rotateIntentCount,
        confirm: st.rotateConfirmCount,
        kill: st.rotateKillCount,
        slow: st.rotateSlowFrames,
      });
      // Làn 2: chỉ ghi DOM khi chuỗi đổi (tránh layout/paint thừa mỗi khung).
      if (diagText !== lastRotateDiagTextRef.current) {
        lastRotateDiagTextRef.current = diagText;
        el.textContent = diagText;
      }
    }
    updateHandPerfStats({
      rotateDiagState: st.rotateState,
      rotateDiagP: Number.isFinite(st.rotatePCurrent) ? st.rotatePCurrent : null,
      rotateDiagPMax: Number.isFinite(st.rotatePMax) ? st.rotatePMax : null,
      rotateDiagGateOpen: st.gateEnabled,
      rotateDiagLock: st.rotateLock,
      rotateDiagBlockReason: st.rotateBlockReason,
      rotateDiagIntentCount: st.rotateIntentCount,
      rotateDiagConfirmCount: st.rotateConfirmCount,
      rotateDiagKillCount: st.rotateKillCount,
      rotateDiagSlowFrames: st.rotateSlowFrames,
      rotateDiagProfileP0: profile ? profile.p0 : null,
      rotateDiagProfileValid: profile?.valid ?? false,
      rotateDiagSlowFactor: slowFactor,
    });
  };
  // Vòng 53: Esc thoát chế độ con trỏ (fail-safe — không kẹt ở chế độ).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (cursorModeRef.current.mode !== 'cursor') return;
      cursorModeRef.current.forceExit();
      exitCursorModeUI();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // GĐ1: onHandEvent của App là useCallback có deps (scene.instances...) nên
  // identity đổi theo thời gian — effect mount 1 lần sẽ giữ bản cũ (stale).
  // Giữ ref tới bản mới nhất để mọi sự kiện tay (đặc biệt 'tracking-lost'
  // lúc unmount) luôn dùng đúng scene hiện tại.
  const onHandEventRef = useRef(onHandEvent);
  useEffect(() => {
    onHandEventRef.current = onHandEvent;
  });
  // Vòng 47: shelfXs của App đổi theo scene.instances — giữ qua ref (mẫu
  // onHandEventRef trên) để closure trackHand mount 1 lần luôn thấy mới nhất.
  const shelfXsRef = useRef(shelfXs);
  useEffect(() => {
    shelfXsRef.current = shelfXs;
  });
  // GĐ1: translate() trong closure của effect mount 1 lần — giữ lang hiện
  // tại qua ref để chuỗi trạng thái đổi đúng ngôn ngữ khi user đổi ngôn ngữ.
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  // Iron Man Ngày 4: đang vặn núm (reducer/App báo qua CustomEvent)
  // thì nới ngưỡng buông chụm của tay dẫn (r > 0,55) — xoay cổ tay
  // làm tỉ lệ chụm đổi theo góc nhìn, ngưỡng thường tự buông giữa
  // phiên vặn (rà tĩnh Ngày 4 rủi ro 2).
  const knobActiveRef = useRef(false);
  useEffect(() => {
    const onKnobState = (e: Event) => {
      const d = (e as CustomEvent<{ active?: boolean }>).detail;
      knobActiveRef.current = d?.active === true;
    };
    window.addEventListener('openlab:hand-knob-state', onKnobState);
    return () => window.removeEventListener('openlab:hand-knob-state', onKnobState);
  }, []);
  // Vòng 21: đồng bộ khi component khác đổi prefs (ví dụ viewport bấm H).
  useEffect(
    () => subscribeAnnotationPrefs((p) => setMinimized(p.cameraMinimized)),
    [],
  );
  const stateRef = useRef({
    // GĐ1: máy trạng thái ý định thay PinchStateMachine trực tiếp
    // (máy này sở hữu PinchStateMachine bên trong + xác nhận buông 100 ms
    // + grace mất tay 300 ms + phân biệt chụm/nắm bằng tư thế ngón).
    // GĐ3: slot A giữ toàn bộ hành vi GĐ1/GĐ2; slot B là tay thứ hai
    // (bộ lọc + luật Z + máy trạng thái riêng, không hiệu chuẩn riêng).
    slotA: newHandSlotState(),
    slotB: newHandSlotState(),
    // GĐ3: tay nào là slot A = tay xuất hiện đầu tiên trong phiên (ổn định
    // cả phiên — không đổi khi tay ra/vào khung, tránh nhảy máy trạng thái).
    primarySide: null as HandSide | null,
    // GĐ1: vận tốc tay (EMA) — theo điểm tay DẪN khi đang cầm, tay chính
    // khi chưa cầm; reset khi cầm mới / đổi tay dẫn.
    velocity: new HandVelocityTracker(),
    lastStatus: '',
    lastGrabbing: false,
    lostShown: false,
    // Vòng 46 (ra khỏi khung): đã từng thấy tay trong phiên chưa + mốc
    // thấy tay lần cuối + đã báo toast ra-khỏi-khung trong đợt này chưa
    // (toast chỉ 1 lần mỗi đợt; tay quay lại thì reset để đợt sau báo lại).
    lastHandSeenMs: 0,
    handSeenBefore: false,
    outToastShown: false,
    // GĐ2: s_ref hiệu chuẩn — null = dùng mặc định 0,19 × videoWidth (GĐ1).
    // Chỉ sống trong bộ nhớ phiên (ref), KHÔNG ghi vào bộ nhớ trình duyệt,
    // không gửi đi đâu, không lưu sinh trắc. Bấm lại nút → s_ref mới thay
    // số cũ ngay. Chỉ hiệu chuẩn theo tay chính (slot A).
    // Vòng 49 (NCKH #3 §5.2): hiệu chuẩn 2 điểm — depthCal có thì map Z
    // theo 2 mốc neo (sNear/sFar), không thì luật 1 điểm (sRef). sRef vẫn
    // là fallback 1 điểm (sau bước 1, sRef = mốc gần).
    sRef: null as number | null,
    depthCal: null as DepthCalibrationTwoPoint | null,
    // V56-fix (đòn 2): hồ sơ tay 3 giây — cỡ nghỉ riêng từng tay cho đường
    // P (depthLogRatio). ĐỘC LẬP với depthCal 2 điểm ở trên: làm cái này
    // không xóa cái kia; đường Z (sRefMid/depthCal) giữ nguyên từng chữ.
    // Chỉ sống trong phiên (ref), không ghi bộ nhớ trình duyệt. Thu tự
    // động khi bật camera (cả 2 tay mở); nút "Đo lại hồ sơ tay" thu lại.
    handProfile: null as HandProfile | null,
    profileSamplesLeft: [] as number[],
    profileSamplesRight: [] as number[],
    profileCollecting: true,
    profileStartMs: 0,
    profileFrameCount: 0,
    profileLineShown: '',
    // GĐ2: thu mẫu hiệu chuẩn — active khi user bấm nút, đủ 15 mẫu thì tính.
    // Vòng 49: 2 bước — step 1 lưu mốc gần (sNear), step 2 lưu mốc xa.
    calib: { active: false, step: 1 as 1 | 2, samples: [] as number[], sNear: null as number | null },
    lastCalibLine: '',
    depthWarnSamples: [] as number[],
    depthWarnShown: false,
    // GĐ3: cầm 2 tay + zoom — tracker thuần (xem handMath).
    zoom: new TwoHandZoomTracker(),
    grab2: new TwoHandGrabTracker(),
    // Chốt cuối buông vật (12/12/2026): tay dẫn mở pose / hết pose cầm
    // → rơi tại vị trí buông, phủ mọi đường cầm kể cả anchor-hold.
    releaseFailsafe: new HandReleaseFailsafe(),
    grabMode: 'single' as TwoHandGrabMode,
    zooming: false,
    // Vòng 30b (GĐ5b, G8): xoay 2 tay — tracker thuần per hand-pair
    // (xem handMath); rotating = đang trong trạng thái 'rotating' (kể cả
    // cửa sổ kết thúc 100/300 ms — góc vẫn giữ nguyên cho tới khi hết).
    rotate: new TwoHandRotateTracker(),
    rotating: false,
    // Vòng 51: xoay KHUNG NHÌN 2 tay — tracker thuần + khóa chéo
    // zoom/viewport (xem handMath); viewportRotating = đang trong trạng
    // thái 'rotating' (kể cả cửa sổ kết thúc 100/300 ms — góc giữ nguyên
    // cho tới khi hết); viewportDir = hướng phiên đang xoay (để chọn dòng
    // trạng thái); viewportLastFrameMs để tính dt thực cho ω (G12).
    viewport: new TwoHandViewportRotateTracker(),
    arbiter: new TwoHandGestureArbiter(),
    viewportRotating: false,
    viewportDir: null as 'left' | 'right' | null,
    viewportLastFrameMs: 0,
    // Vòng 51: hint xoay khung nhìn — lần đầu kích hoạt + chạm biên + máy
    // chậm (mỗi loại 1 lần/phiên camera; chạm biên reset mỗi phiên xoay).
    viewportFirstHintShown: false,
    viewportEdgeHintShown: false,
    viewportSlowHintShown: false,
    // V56-fix (đòn 1): hint dừng hẳn median > 60 ms — riêng với hint suy
    // giảm ở trên, mỗi loại 1 lần/phiên camera.
    viewportSlowStopHintShown: false,
    // Vòng 59 (RS-S-9, G6): dấu hiệu tại vật đang cầm khi thử xoay KHUNG
    // NHÌN lúc đang cầm — true = đang hiện (edge-trigger, 1 lần mỗi lần
    // thử; ẩn khi buông vật hoặc cử chỉ thử kết thúc).
    viewportBlockedSignShown: false,
    // Vòng 59 (RS-S-9, G6): dấu hiệu hiện vì cầm vật giữa lúc đang xoay
    // KHUNG NHÌN (grab làm dừng xoay) thì giữ tới khi buông vật, không
    // ẩn theo cử chỉ thử kết thúc như đường thử-lúc-đang-cầm.
    viewportBlockedSignFromGrab: false,
    // V56-fix (đòn 4b): mốc span đầu cử chỉ zoom (span thô + hệ số chiều
    // sâu tại khung zoom idle → intent) để zoomSignal thách thức sống sót
    // qua reset tracker khi viewport đang giữ khóa. 0 = chưa có mốc.
    zoomAnchorSpan: 0,
    zoomAnchorFactor: 1,
    zoomPrevState: 'idle' as 'idle' | 'intent' | 'zooming',
    // Vòng 56 (bước 0 — HUD chẩn đoán xoay khung nhìn 2 tay): trạng thái
    // hiển thị + bộ đếm + P_max + mã lý do chặn cho HUD (xem thiết kế §3).
    // Chỉ đo, KHÔNG đổi ngưỡng/gain — mọi hằng số xoay giữ nguyên (§6).
    viewportPrevState: 'idle' as 'idle' | 'intent' | 'rotating',
    rotateState: 'idle' as 'idle' | 'intent' | 'rotating',
    rotatePCurrent: NaN,
    rotatePMax: NaN,
    rotateLock: null as 'zoom' | 'viewport' | null,
    rotateBlockReason: null as string | null,
    rotateIntentCount: 0,
    rotateConfirmCount: 0,
    rotateKillCount: 0,
    rotateSlowFrames: 0,
    // GĐ3: panel có đang giữ vật không + tay nào là tay dẫn ('A' | 'B').
    holding: false,
    guideSlot: null as 'A' | 'B' | null,
    // GĐ3: cổng hiệu năng — 2 tay đã bật chưa; cổng bật trong lúc đang cầm
    // thì hoãn tới lúc buông (pendingTwoHands).
    twoHandsOn: false,
    pendingTwoHands: false,
    // Vòng 50 (P6): cổng 2 tay có đang bật không + mốc bật camera + đã thấy
    // 2 tay trong phiên chưa + đã báo toast cổng đóng chưa — toast chỉ 1 lần
    // mỗi phiên camera (camera bật ≥ 30 s mà cổng vẫn đóng + đã thấy 2 tay).
    gateEnabled: false,
    cameraStartedAtMs: 0,
    sawTwoHands: false,
    gateToastShown: false,
    // Vòng 50 (C5): đã gợi ý "đang cầm nên chưa phóng to được" trong lần cầm
    // này chưa — 1 lần mỗi lần cầm, xóa ở endHold.
    holdingZoomHintShown: false,
    // GĐ1 14/12/2026 (mục 3/6): bộ điều khiển điểm hiệu dụng fine/
    // clutch/mất dấu + cờ khung gần nhất + chốt chống cầm lại ngay sau
    // release tại điểm đóng băng (hết trần clutch/mất dấu).
    precision: new HandPrecisionController(),
    fineMode: false,
    clutchActive: false,
    lastEffectivePoint: null as BenchPoint | null,
    precisionLatchSlot: null as 'A' | 'B' | null,
    // Vòng 67: tracker exploded view + mức tách đã dispatch gần nhất.
    explode: createExplodeTracker(),
    explodeDispatchedT: 0,
    // Iron Man Ngày 6: kính lúp 2 chụm (phiên + hệ số đang áp +
    // hệ số khung trước để dolly theo tỉ lệ; buông thì trả dần 1×).
    magnifier: new TwoPinchMagnifierSession(),
    magnifierActive: false,
    magnifierScale: 1,
    magnifierMid: null as { x: number; z: number } | null,
    // Iron Man Ngày 6: lật trang trong vùng bảng (chế độ con trỏ).
    pageFlip: new PageFlipSession(),
    pageFlipArmed: false,
    pageFlipFired: false,
    // Iron Man Ngày 6: khóa tay chính (chỉ khi đã có hồ sơ tay).
    primaryLock: new PrimaryHandLock(),
    primaryLockProfileKey: '',
    // Iron Man Ngày 6: cổng ánh sáng độc lập, chỉ cảnh báo.
    lightGate: new LightGateTracker(),
    lightLastSampleMs: 0,
    lightWarnKey: '',
    lightWarnAtMs: 0,
  });

  useEffect(() => {
    const controller = new HandTrackingController();
    let cancelled = false;
    const st = stateRef.current;
    // Vòng 50 (P6): mốc bật camera + reset cờ toast cổng đóng mỗi phiên.
    // Vòng 51: reset luôn cờ hint xoay khung nhìn (1 lần/phiên camera).
    st.cameraStartedAtMs = performance.now();
    // Iron Man 21/12 (Ngày 1): bắt đầu cộng thời gian phiên baseline.
    startHandBaselineSession(st.cameraStartedAtMs);
    st.gateEnabled = false;
    st.sawTwoHands = false;
    st.gateToastShown = false;
    st.viewportFirstHintShown = false;
    st.viewportEdgeHintShown = false;
    st.viewportSlowHintShown = false;
    st.viewportSlowStopHintShown = false;
    // V56-fix (đòn 2): phiên camera mới → thu hồ sơ tay lại từ đầu.
    st.handProfile = null;
    st.depthWarnSamples = [];
    st.depthWarnShown = false;
    st.profileSamplesLeft = [];
    st.profileSamplesRight = [];
    st.profileCollecting = true;
    st.profileStartMs = 0;
    st.profileFrameCount = 0;
    st.profileLineShown = '';
    st.zoomAnchorSpan = 0;
    st.zoomAnchorFactor = 1;
    st.zoomPrevState = 'idle';
    // Iron Man Ngày 6: phiên camera mới → kính lúp/lật trang/khóa
    // tay/cổng sáng về đầu (đổi người = phiên mới hoặc đo lại hồ sơ).
    st.magnifier.end();
    st.magnifierActive = false;
    st.magnifierScale = 1;
    st.magnifierMid = null;
    st.pageFlip.release();
    st.pageFlipArmed = false;
    st.pageFlipFired = false;
    st.primaryLock = new PrimaryHandLock();
    st.primaryLockProfileKey = '';
    st.lightGate.reset();
    st.lightLastSampleMs = 0;
    st.lightWarnKey = '';
    st.lightWarnAtMs = 0;
    setProfileLine(translate(langRef.current, 'layout.handProfileCollecting'));
    // Vòng 56 (bước 0 — HUD chẩn đoán): reset bộ đếm + P_max + lý do chặn
    // mỗi phiên camera để phiên sau đo lại từ đầu.
    st.viewportPrevState = 'idle';
    st.rotateState = 'idle';
    st.rotatePCurrent = NaN;
    st.rotatePMax = NaN;
    st.rotateLock = null;
    st.rotateBlockReason = null;
    st.rotateIntentCount = 0;
    st.rotateConfirmCount = 0;
    st.rotateKillCount = 0;
    st.rotateSlowFrames = 0;
    const emitHandEvent = (e: HandEvent) => {
      // Chẩn đoán buông vật: ghi sự kiện buông gần nhất panel đã phát.
      if (e.type === 'release' || e.type === 'place' || e.type === 'tracking-lost') {
        handDiagPanelRef.current.lastRelease =
          `${e.type} ${t('layout.handDiagAt')} ${new Date().toLocaleTimeString('vi-VN')} ` +
          `x=${Math.round(e.point.x * 1000)}mm z=${Math.round(e.point.z * 1000)}mm ${t('layout.handDiagHeight')}=${Math.round(e.point.heightM * 1000)}mm`;
      }
      onHandEventRef.current(e);
    };

    // GĐ3: bật/tắt 2 tay sau khi cổng hiệu năng đổi (chỉ gọi khi không cầm
    // vật; đang cầm thì caller hoãn qua pendingTwoHands).
    const applyTwoHands = (on: boolean) => {
      void controller.setNumHands(on ? 2 : 1).then((ok) => {
        if (cancelled) return;
        if (on && !ok) return; // tạo lại thất bại thì giữ 1 tay
        st.twoHandsOn = on;
        setTwoHands(on);
        const s = translate(
          langRef.current,
          on ? 'layout.handTwoHandsOn' : 'layout.handOneHandOnly',
        );
        if (s !== st.lastStatus) {
          st.lastStatus = s;
          setStatus(s);
        }
      });
    };
    // Vòng 51: kết thúc phiên xoay khung nhìn (giữ góc) — chỉ phát
    // 'viewport-rotate-end' khi đang xoay (tránh phát trùng khi tracker đã
    // về idle bằng đường khác). Dùng khi nhận 'grab' giữa lúc xoay (G6)
    // và khi tắt camera/unmount giữa lúc xoay.
    const endViewportRotate = () => {
      if (!st.viewportRotating) return;
      st.viewportRotating = false;
      st.viewportDir = null;
      st.viewport.reset();
      st.arbiter.reset();
      window.dispatchEvent(new CustomEvent('openlab:hand-viewport-rotate-end'));
    };
    // GĐ3: kết thúc cầm vật (release/place/tracking-lost/rơi do tracker) —
    // dọn trạng thái giữ + áp dụng 2 tay đang hoãn (nếu cổng đã bật).
    const endHold = () => {
      // Vòng 59 (RS-S-9, G6): buông vật → ẩn dấu hiệu chặn xoay khung nhìn.
      if (st.viewportBlockedSignShown) {
        st.viewportBlockedSignShown = false;
        st.viewportBlockedSignFromGrab = false;
        window.dispatchEvent(
          new CustomEvent('openlab:hand-viewport-rotate-blocked', {
            detail: { blocked: false },
          }),
        );
      }
      st.holding = false;
      st.guideSlot = null;
      st.precision.reset();
      st.fineMode = false;
      st.clutchActive = false;
      st.lastEffectivePoint = null;
      st.grab2.reset();
      st.releaseFailsafe.reset();
      st.grabMode = 'single';
      st.velocity.reset();
      // Vòng 50 (C5): hết lần cầm → lần cầm sau được gợi ý lại 1 lần.
      st.holdingZoomHintShown = false;
      if (st.pendingTwoHands) {
        st.pendingTwoHands = false;
        applyTwoHands(true);
      }
    };

    const draw = (
      primary: { landmarks: Landmark[]; point: BenchPoint | null } | null,
      secondary: { landmarks: Landmark[]; point: BenchPoint | null } | null,
      anchorSide: HandSide | null,
    ) => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      // GĐ4 (thắng 5): chỉ đặt lại canvas.width/height khi kích thước video
      // đổi — đặt lại mỗi khung ép trình duyệt resize + clear canvas (tốn).
      const w = video.videoWidth || 640;
      const h = video.videoHeight || 480;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // GĐ3: vẽ cả 2 tay — tay neo màu cam (đang giữ), các tay khác xanh lá;
      // chấm con trỏ tại landmark 9: tay dẫn màu xanh dương, tay neo màu cam.
      const drawHand = (
        hand: { landmarks: Landmark[]; point: BenchPoint | null },
        side: HandSide | null,
        isGuide: boolean,
      ) => {
        const { landmarks } = hand;
        const isAnchor = side !== null && anchorSide !== null && side === anchorSide;
        ctx.strokeStyle = isAnchor ? '#F59E0B' : '#48D6A0';
        ctx.lineWidth = isAnchor ? 3 : 2;
        // Vòng 55 (tay robot, bản 2D nhẹ): đoạn nối thành thanh riêng — rút
        // ngắn 3 px ở cả 2 đầu để có khe hở ở khớp (đầu phẳng, không nối
        // khít như trước); cùng mã màu 2D (xanh lá lúc chưa cầm, cam lúc
        // tay neo — không thống nhất ngầm sang xanh dương 3D, KT-16-M-4).
        const SEG_GAP_PX = 3;
        for (const [a, b] of HAND_LANDMARK_CONNECTIONS) {
          const p1 = landmarks[a];
          const p2 = landmarks[b];
          if (!p1 || !p2) continue;
          const x1 = p1.x * canvas.width;
          const y1 = p1.y * canvas.height;
          const x2 = p2.x * canvas.width;
          const y2 = p2.y * canvas.height;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy);
          if (len < 1) continue;
          const ux = dx / len;
          const uy = dy / len;
          ctx.beginPath();
          ctx.moveTo(x1 + ux * SEG_GAP_PX, y1 + uy * SEG_GAP_PX);
          ctx.lineTo(x2 - ux * SEG_GAP_PX, y2 - uy * SEG_GAP_PX);
          ctx.stroke();
        }
        // Vòng 55: chấm khớp to hơn (r=6, trước r=4) + vòng viền quanh khớp
        // (r=8, cùng màu đoạn) để khớp đọc được như tay 3D. Chấm con trỏ
        // lm9 (r=9) vẽ SAU nên vẫn đọc được, không bị vòng khớp 9 nuốt (M7).
        ctx.fillStyle = '#F5C542';
        for (const lm of landmarks) {
          const cx = lm.x * canvas.width;
          const cy = lm.y * canvas.height;
          ctx.beginPath();
          ctx.arc(cx, cy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isAnchor ? '#F59E0B' : '#48D6A0';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 8, 0, Math.PI * 2);
          ctx.stroke();
        }
        const lm9 = landmarks[9];
        if (lm9 && hand.point) {
          // Con trỏ tay: chấm tại landmark 9 (đã lật ngang như video selfie).
          ctx.fillStyle = isGuide ? '#38BDF8' : isAnchor ? '#F59E0B' : '#48D6A0';
          ctx.beginPath();
          ctx.arc(lm9.x * canvas.width, lm9.y * canvas.height, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      if (primary) drawHand(primary, st.primarySide, st.guideSlot === 'A');
      if (secondary) {
        const sideB =
          st.primarySide === null
            ? null
            : st.primarySide === 'Left'
              ? ('Right' as HandSide)
              : ('Left' as HandSide);
        drawHand(secondary, sideB, st.guideSlot === 'B');
      }
    };

    // GĐ4 (thắng 5): panel thu nhỏ (mini 96×72) thì vẽ khung xương tối đa
    // mỗi 2 khung — khung nhỏ không đọc được chi tiết từng khung, vẽ thưa
    // vẫn đủ thấy tay đang cầm hay không (chấm trạng thái vẫn cập nhật).
    const drawThrottled = (
      primary: { landmarks: Landmark[]; point: BenchPoint | null } | null,
      secondary: { landmarks: Landmark[]; point: BenchPoint | null } | null,
      anchorSide: HandSide | null,
    ) => {
      drawCountRef.current += 1;
      if (minimizedRef.current && drawCountRef.current % 2 !== 0) return;
      draw(primary, secondary, anchorSide);
    };

    /**
     * GĐ1/GĐ2 (giữ nguyên) + GĐ3: xử lý một tay trong một khung hình —
     * cỡ tay pixel → hiệu chuẩn (chỉ slot A) → luật đóng băng Z → mapper
     * mới → kẹp tốc độ tay → lọc One Euro. Trả về điểm + tư thế + tỉ lệ
     * + điểm thô + log tỉ lệ độ sâu. speedScale: cầm 2 tay thì tay dẫn
     * đi chậm một nửa (G9, GĐ3). Vòng 47: dính kệ X+cao + miễn trừ
     * lọc/kẹp cho bước dính kệ (stepHandPoint) + ghi số HUD.
     */
    const trackHand = (
      slot: HandSlotState,
      lm: Landmark[],
      nowMs: number,
      opts: { calibrate: boolean; speedScale: number; side: HandSide | null },
    ): {
      point: BenchPoint;
      aimPoint: BenchPoint;
      rawPoint: BenchPoint;
      pose: FingerPose;
      ratio: number;
      depthLogRatio: number;
      /** V56-fix (đòn 2): cỡ tay thô (px) — frame callback thu mẫu hồ sơ. */
      sizePx: number;
      /** Vòng 51 (G4): chiều sâu tay này có đang tin được không (không freezeZ). */
      trusted: boolean;
      /** 11/12/2026 (làn 4): k = s/sRefMid đã kẹp — chuẩn hóa cỡ tay ảo. */
      spreadScale: number;
    } => {
      const lm9 = lm[9];
      const videoEl = videoRef.current;
      const vw = videoEl?.videoWidth || 640;
      const vh = videoEl?.videoHeight || 480;
      const ratio = computePinchRatio(lm);
      const pose = classifyFingerPose(lm, calibRef.current.pinchOn);
      // GĐ1: cỡ tay tính bằng pixel (bỏ hypot chuẩn hoá cũ bị méo tỉ lệ).
      // GĐ2: s_ref hiệu chuẩn (đã bấm nút) hoặc mặc định 0,19 × videoWidth.
      const sizePx = handSizePx(lm, vw, vh);
      let sRef = st.sRef ?? DEFAULT_HAND_SIZE_REF_RATIO * vw;
      // GĐ1 14/12/2026 (mục 7): cỡ tay cá nhân làm s_ref 1 điểm khi chưa
      // hiệu chuẩn nút cũ (tay ở vị trí tự nhiên lúc hiệu chuẩn).
      if (st.sRef === null && personalSizeRatioRef.current !== null) {
        sRef = personalSizeRatioRef.current * vw;
      }
      // Vòng 49: mốc tham chiếu giữa cho trust/HUD khi hiệu chuẩn 2 điểm —
      // trung bình nhân 2 mốc (điểm giữa theo log); chế độ 1 điểm dùng sRef.
      const sRefMid = st.depthCal
        ? Math.sqrt(st.depthCal.sNear * st.depthCal.sFar)
        : sRef;
      // GĐ2: hiệu chuẩn — thu 15 mẫu cỡ tay khi đang hiệu chuẩn; đủ mẫu
      // thì lấy trung vị + kiểm ổn định (độ lệch robust < 5%); không ổn
      // định thì từ chối, giữ s_ref cũ + báo rõ.
      // Vòng 49 (NCKH #3 §5.2): 2 bước — bước 1 lưu mốc gần (sNear, đồng
      // thời làm sRef fallback 1 điểm), bước 2 xác nhận mốc xa → depthCal.
      // Mốc xa không đạt (quá gần/không ổn định) thì giữ bước 2 để thử lại.
      // Cổng nhắc hiệu chuẩn sâu (vòng 2): chưa hiệu chuẩn mà cỡ tay
      // trung vị 60 khung lệch mốc mặc định >~20% → nhắc 1 lần/phiên
      // qua dòng hiệu chuẩn sẵn có (không nhãn 3D mới, không toast).
      if (opts.calibrate && handFuncEnabled() && !st.depthWarnShown) {
        const calibrated =
          st.sRef !== null || st.depthCal !== null || personalSizeRatioRef.current !== null;
        if (!calibrated && Number.isFinite(sizePx) && sizePx > 0) {
          st.depthWarnSamples.push(sizePx / (DEFAULT_HAND_SIZE_REF_RATIO * vw));
          if (st.depthWarnSamples.length >= 60) {
            const sorted = [...st.depthWarnSamples].sort((a, b) => a - b);
            const medianRatio = sorted[Math.floor(sorted.length / 2)];
            st.depthWarnSamples = [];
            if (depthCalibrationReminderNeeded({ calibrated, medianSizeRatio: medianRatio })) {
              st.depthWarnShown = true;
              const s = translate(langRef.current, 'layout.handCalibDepthWarn');
              st.lastCalibLine = s;
              setCalibLine(s);
            }
          }
        } else {
          st.depthWarnSamples = [];
        }
      }
      if (opts.calibrate && st.calib.active) {
        if (Number.isFinite(sizePx) && sizePx > 0) st.calib.samples.push(sizePx);
        if (st.calib.samples.length >= HAND_CALIBRATION_FRAMES) {
          st.calib.active = false;
          setCalibrating(false);
          let lineKey: string;
          if (st.calib.step === 1) {
            const res = calibrateDepthReference(st.calib.samples);
            if (res.ok && res.sRef != null) {
              st.sRef = res.sRef;
              st.calib.sNear = res.sRef;
              st.calib.step = 2;
              setCalibStep(2);
              lineKey = 'layout.handCalibNearSaved';
            } else {
              lineKey = 'layout.handCalibUnstable';
            }
          } else {
            const res = validateTwoPointCalibration(st.calib.sNear ?? 0, st.calib.samples);
            if (res.ok) {
              st.depthCal = { sNear: res.sNear, sFar: res.sFar };
              st.calib.step = 1;
              setCalibStep(1);
              lineKey = 'layout.handCalibTwoPointOk';
            } else if (res.reason === 'too-close') {
              lineKey = 'layout.handCalibTooClose';
            } else {
              lineKey = 'layout.handCalibUnstable';
            }
          }
          const s = translate(langRef.current, lineKey);
          if (s !== st.lastCalibLine) {
            st.lastCalibLine = s;
            setCalibLine(s);
          }
        }
      }
      // GĐ2: luật đóng băng Z (Vòng 26 §2.3) — không tin chiều sâu thì
      // giữ Z cũ (đóng băng), X và cao vẫn cập nhật bình thường. Vòng 47:
      // tracker trả thêm lý do đóng băng (ghi HUD) + dính kệ chỉ vượt
      // đóng băng mềm (b)/(c). Vòng 49: trust tính theo sRefMid (trung
      // bình nhân 2 mốc khi hiệu chuẩn 2 điểm); (b) lúc lên kệ + |n_z| ≥
      // 0,3 chỉ là cảnh báo — benchPointFromHand tự hạ (shouldFreezeDepth).
      const nz = palmNormalAbsZ(lm);
      const trust = slot.depthTrust.update({
        s: sizePx,
        sRef: sRefMid,
        palmNormalAbsZ: nz,
        inFrame: palmLandmarksInFrame(lm),
      });
      // Vòng 47 (NCKH #3 §4.3): dính kệ theo X+cao khi có shelfXs;
      // wasSnapped từ khung trước (hysteresis thoát kệ); freezeOverridable
      // chỉ khi lý do đóng băng là mềm (b)/(c) — đóng băng cứng (a)/(d)/(e)
      // thì giữ currentZ. Vòng 49: thêm depthCal (map 2 điểm) +
      // trustReason/palmNormalAbsZ (cảnh báo (b) lúc lên kệ).
      const raw = benchPointFromHand(lm9, sizePx, sRef, slot.lastZ, !trust.trusted, {
        shelfXs: shelfXsRef.current,
        wasSnapped: slot.shelfSnapped,
        freezeOverridable: isDepthFreezeOverridable(trust.reason),
        depthCal: st.depthCal ?? undefined,
        trustReason: trust.reason,
        palmNormalAbsZ: nz,
      });
      slot.shelfSnapped = raw.z === SHELF_Z_M;
      // Vòng 47 (HUD): s/sRef lúc tay ở kệ + lý do đóng băng Z — số đo
      // thật từ frame (chỉ ghi khi có), không bịa số đo. Vòng 49: tỉ lệ
      // tính theo sRefMid (2 điểm) thay cho sRef.
      if (slot.shelfSnapped) {
        updateHandPerfStats({ shelfDepthRatio: sizePx / sRefMid });
      }
      updateHandPerfStats({
        depthFreezeReason: trust.reason === 'ok' ? null : trust.reason,
      });
      // GĐ1: kẹp tốc độ tay theo dt thực (X/Z 1,5 m/s, cao 0,6 m/s) + lọc
      // One Euro — Vòng 47: qua stepHandPoint (miễn trừ lọc/kẹp cho bước
      // dính kệ, G6). Vòng 48: gốc kẹp là đích đã kẹp (slot.lastClamped),
      // không phải điểm đã lọc (KT-15-S-2).
      const dtMs = slot.lastFrameMs > 0 ? nowMs - slot.lastFrameMs : 33;
      const stepped = stepHandPoint(
        slot.lastClamped ?? raw,
        raw,
        slot.filters,
        dtMs,
        nowMs,
        opts.speedScale,
      );
      const point = stepped.point;
      // Điểm ngắm affordance: trung điểm đầu ngón chụm qua cùng mapper
      // (không dính kệ), cộng offset vào điểm lm9 đã lọc — không lọc
      // lần hai, không đổi điểm cầm vật. Cờ tắt → aim = point.
      let aimPoint = point;
      const aimLm = handFuncEnabled() ? pinchAimLandmark(lm) : null;
      if (aimLm) {
        aimPoint = pinchAimBenchPoint({
          point, raw, aimLm, sizePx, sRef, lastZ: slot.lastZ,
          trusted: trust.trusted, trustReason: trust.reason,
          palmNormalAbsZ: nz, depthCal: st.depthCal ?? undefined,
        });
      }
      slot.lastClamped = stepped.clamped;
      slot.lastZ = point.z;
      slot.lastFrameMs = nowMs;
      slot.lastPoint = point;
      // Vòng 47: depthLogRatio = ln(s/sRef) — frame callback tính P =
      // d_phải − d_trái cho HUD xoay khung nhìn (V51 mới dùng P để xoay).
      // Vòng 49: tỉ lệ theo sRefMid (trung bình nhân 2 mốc) khi hiệu
      // chuẩn 2 điểm; P vẫn tính trên ln(s) nên dấu Z lật không đổi P.
      // V56-fix (đòn 2): hồ sơ tay valid → d dùng cỡ nghỉ của ĐÚNG tay đó
      // (P₀ về ~0); chưa valid → ln(sizePx/sRefMid) như cũ. sRefMid/
      // depthCal cho đường Z ở trên giữ nguyên từng chữ — điểm tay Z
      // không đổi hành vi ở V56.
      const profileSRef =
        st.handProfile?.valid && opts.side !== null
          ? opts.side === 'Left'
            ? st.handProfile.sRefLeft
            : st.handProfile.sRefRight
          : null;
      const depthRef = profileSRef !== null && profileSRef > 0 ? profileSRef : sRefMid;
      const depthLogRatio =
        Number.isFinite(sizePx) && sizePx > 0 && depthRef > 0 ? Math.log(sizePx / depthRef) : 0;
      return { point, aimPoint, rawPoint: raw, pose, ratio, depthLogRatio, sizePx, trusted: trust.trusted, spreadScale: handAvatarSpreadScale(sizePx, sRefMid) };
    };

    controller
      .init()
      .then((source) => {
        if (cancelled) {
          controller.stop();
          return;
        }
        setModelSource(
          translate(
            langRef.current,
            source === 'local' ? 'layout.handModelLocal' : 'layout.handModelCdn',
          ),
        );
        // GĐ4 (thắng 6): setStatus chỉ khi chuỗi đổi — như mọi chỗ khác
        // trong panel (trước đây gọi trực tiếp; mở camera chỉ 1 lần nên
        // không lộ, nhưng V28 khóa lại cho đúng luật).
        const openingText = translate(langRef.current, 'layout.handOpeningCamera');
        if (openingText !== st.lastStatus) {
          st.lastStatus = openingText;
          setStatus(openingText);
        }
        const video = videoRef.current;
        if (!video) return;
        return controller.start(
          video,
          (frame) => {
            if (cancelled) return;
            // Làn 2 (13/12/2026): báo trạng thái cầm cho cổng bỏ khung
            // thích ứng của controller — đang cầm thì suy luận luôn đầy
            // đủ (kể cả khung mất tay), rảnh bền mới giảm tần suất.
            controller.setActivityHint(st.holding);
            const nowMs = performance.now();
            // Iron Man Ngày 6: cổng ánh sáng đo ĐỘC LẬP với hiệu
            // chuẩn cá nhân (bỏ qua hiệu chuẩn vẫn đo), mỗi ~500 ms
            // từ canvas 32×24: chỉ giữ 2 số tổng hợp sáng/tương phản
            // + proxy thấy-tay, không lưu ảnh/landmark. CHỈ cảnh báo
            // 1 gợi ý sửa sáng (nhắc lại tối đa mỗi 15 s khi còn xấu),
            // không bao giờ chặn bài hay cử chỉ.
            if (
              HAND_LIGHT_GATE_ENABLED &&
              nowMs - st.lightLastSampleMs >= 500 &&
              videoRef.current &&
              videoRef.current.videoWidth > 0
            ) {
              st.lightLastSampleMs = nowMs;
              try {
                if (!brightnessCanvasRef.current) {
                  brightnessCanvasRef.current = document.createElement('canvas');
                  brightnessCanvasRef.current.width = 32;
                  brightnessCanvasRef.current.height = 24;
                }
                const bctx = brightnessCanvasRef.current.getContext('2d', {
                  willReadFrequently: true,
                });
                if (bctx) {
                  bctx.drawImage(videoRef.current, 0, 0, 32, 24);
                  const data = bctx.getImageData(0, 0, 32, 24).data;
                  const n = data.length / 4;
                  let sum = 0;
                  let sumSq = 0;
                  for (let i = 0; i < data.length; i += 4) {
                    const lum =
                      (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
                    sum += lum;
                    sumSq += lum * lum;
                  }
                  const meanLuma = sum / n;
                  const contrast = Math.sqrt(Math.max(0, sumSq / n - meanLuma * meanLuma));
                  const assessment = st.lightGate.update({
                    meanLuma,
                    contrast,
                    // Proxy: controller không cấp confidence từng tay;
                    // thấy tay = 0,75, chưa thấy = 0,6 (mốc pass) để
                    // verdict do sáng/tương phản quyết, không phạt
                    // oan lúc học sinh chưa đưa tay vào khung.
                    detectionConfidence: frame && frame.hands.length > 0 ? 0.75 : 0.6,
                  });
                  const warnKey = lightWarningI18nKey(assessment);
                  if (
                    warnKey &&
                    (warnKey !== st.lightWarnKey || nowMs - st.lightWarnAtMs >= 15000)
                  ) {
                    st.lightWarnKey = warnKey;
                    st.lightWarnAtMs = nowMs;
                    const msg = translate(langRef.current, warnKey);
                    if (msg !== st.lastStatus) {
                      st.lastStatus = msg;
                      setStatus(msg);
                    }
                  } else if (!warnKey) {
                    st.lightWarnKey = '';
                  }
                }
              } catch {
                // Đo sáng lỗi (canvas/video chưa sẵn) thì bỏ qua khung
                // này — cổng sáng không được làm hỏng đường tay.
              }
            }
            if (!frame) {
              st.slotA.lastFrameMs = nowMs;
              // Vòng 53: mất tay trong chế độ con trỏ → đếm tới 2 s rồi về
              // bàn (fail-safe — không kẹt ở chế độ con trỏ khi mất tay).
              if (cursorModeRef.current.mode === 'cursor') {
                const r = cursorModeRef.current.update({
                  lm9: null,
                  poseOpen: false,
                  holding: false,
                  twoHands: false,
                  nowMs,
                });
                if (r === 'exit') exitCursorModeUI();
              }
              st.slotB.lastFrameMs = nowMs;
              // GĐ2: mất tay → reset luật đóng băng Z (s khung trước không
              // còn ý nghĩa) và hủy đợt hiệu chuẩn đang thu mẫu (giữ s_ref cũ).
              st.slotA.depthTrust.reset();
              st.slotB.depthTrust.reset();
              st.zoom.reset();
              st.zooming = false;
              st.zoomAnchorSpan = 0;
              st.zoomPrevState = 'idle';
              // Vòng 30b (GĐ5b, G8): mất tay — tracker xoay đếm grace
              // 300 ms (như GĐ1) rồi mới kết thúc; hết grace thì phát
              // 'rotate-end' để App commit góc cuối (góc vẫn giữ nguyên).
              const ru0 = st.rotate.update({
                bothPinching: false,
                psiRad: NaN,
                nowMs,
                handMissing: true,
              });
              if (st.rotating && ru0.state !== 'rotating') {
                emitHandEvent({ type: 'rotate-end' });
              }
              st.rotating = ru0.state === 'rotating';
              // Vòng 51 (E2): cả 2 tay đều mất → dừng xoay KHUNG NHÌN NGAY
              // (không grace — không còn tín hiệu nào để giữ), giữ góc;
              // phát 'viewport-rotate-end' để viewport xóa home + ẩn chip.
              // Khóa chéo cũng reset (tay đã rời khung = về trung tính).
              const vu0 = st.viewport.update({
                p: NaN,
                bothOpen: false,
                trusted: false,
                handMissing: true,
                bothMissing: true,
                allowed: true,
                nowMs,
                dtMs: 33,
              });
              if (st.viewportRotating && vu0.state !== 'rotating') {
                window.dispatchEvent(new CustomEvent('openlab:hand-viewport-rotate-end'));
              }
              st.viewportRotating = vu0.state === 'rotating';
              if (!st.viewportRotating) st.viewportDir = null;
              st.arbiter.reset();
              if (st.calib.active) {
                st.calib.active = false;
                st.calib.samples = [];
                setCalibrating(false);
                const s = translate(langRef.current, 'layout.handCalibLost');
                if (s !== st.lastCalibLine) {
                  st.lastCalibLine = s;
                  setCalibLine(s);
                }
              }
              // GĐ1 14/12/2026 (mục 6): mất dấu — đóng băng điểm hiệu
              // dụng; < 300 ms suppress tracking-lost, ≥ 300 ms rơi
              // thẳng tại điểm đóng băng (failsafe hiện tại).
              const precisionLost = st.precision.update({
                holding: st.holding,
                enabled: st.grabMode === 'single',
                handPoint: null,
                lm9y: null,
                pinching: false,
                openHand: false,
                nowMs,
              });
              st.fineMode = precisionLost.fineMode;
              st.clutchActive = precisionLost.clutchActive;
              if (precisionLost.effectivePoint) {
                st.lastEffectivePoint = precisionLost.effectivePoint;
              }
              if (precisionLost.releaseAtFrozen && st.holding) {
                st.precisionLatchSlot = st.guideSlot;
                emitHandEvent({
                  type: 'release',
                  point: precisionLost.effectivePoint ?? { x: 0, z: 0, heightM: 0 },
                  velocity: { x: 0, y: 0, z: 0 },
                });
                st.slotA.intent.reset();
                st.slotB.intent.reset();
                endHold();
              }
              // GĐ1 (§2.7): mất tay — máy trạng thái đếm grace 300 ms rồi
              // tự phát 'tracking-lost' (App buông nhẹ tại chỗ). GĐ3: cả
              // 2 máy cùng đếm; tracker cầm 2 tay giữ quyền rơi khi đang
              // cầm 2 tay/neo giữ (cả 2 tay mất → rơi sau xác nhận 300 ms).
              const resA = st.slotA.intent.update({
                hasHand: false,
                pose: 'other',
                pinchRatio: NaN,
                point: st.slotA.lastPoint ?? { x: 0, z: 0, heightM: 0 },
                nowMs,
                calibration: calibRef.current,
                suppressRelease:
                  precisionLost.suppressRelease && st.guideSlot === 'A',
              });
              const resB = st.slotB.intent.update({
                hasHand: false,
                pose: 'other',
                pinchRatio: NaN,
                point: st.slotB.lastPoint ?? { x: 0, z: 0, heightM: 0 },
                nowMs,
                calibration: calibRef.current,
                suppressRelease:
                  precisionLost.suppressRelease && st.guideSlot === 'B',
              });
              const tr = st.grab2.update({
                holding: st.holding,
                guidePinching: false,
                guidePresent: false,
                anchorPresent: false,
                anchorFisted: false,
                nowMs,
              });
              st.grabMode = tr.mode;
              if (tr.drop) {
                const p =
                  st.lastEffectivePoint ??
                  (st.guideSlot === 'A' ? st.slotA.lastPoint : st.guideSlot === 'B' ? st.slotB.lastPoint : null) ??
                  { x: 0, z: 0, heightM: 0 };
                emitHandEvent({ type: 'release', point: p, velocity: { x: 0, y: 0, z: 0 } });
                endHold();
              } else {
                for (const res of [resA, resB]) {
                  for (const em of res.emits) {
                    if (em.type === 'tracking-lost' && st.holding && st.grabMode === 'single') {
                      emitHandEvent({ type: 'tracking-lost', point: em.point, aimPoint: (st.guideSlot === 'A' ? st.slotA : st.slotB).lastAimPoint ?? undefined });
                      st.lostShown = true;
                      const s = translate(langRef.current, 'layout.handLost');
                      if (s !== st.lastStatus) {
                        st.lastStatus = s;
                        setStatus(s);
                      }
                      endHold();
                    }
                  }
                }
              }
              // Clutch/mất dấu ngắn: vẫn đang cầm (khớp giữ vàng).
              if (st.lastGrabbing !== st.holding) {
                st.lastGrabbing = st.holding;
                setGrabbing(st.holding);
              }
              if (handSeenRef.current) {
                handSeenRef.current = false;
                setHandSeen(false);
                // Iron Man 21/12 (Ngày 1): một đợt mất tay bắt đầu.
                recordHandBaselineSeen(false, nowMs);
              }
              // Vòng 46 (ra khỏi khung): đã từng thấy tay trong phiên mà
              // mất dấu > 500 ms (tránh nhấp nháy do rớt 1 khung hình)
              // thì hiện dòng ra-khỏi-khung ở panel + 1 toast vào hàng đợi
              // Z2 của viewport (nơi học sinh đang nhìn tay ảo mờ dần) +
              // viền video đỏ; chưa từng thấy tay thì giữ dòng handNoHand
              // như cũ (lúc mới mở camera). Toast chỉ 1 lần mỗi đợt.
              // Vòng 47: nhánh > 500 ms chạy cả khi đang cầm vật (bất kể
              // intent/lostShown); nhánh handNoHand giữ guard idle cũ.
              if (st.handSeenBefore && nowMs - st.lastHandSeenMs > 500) {
                const s = translate(langRef.current, 'layout.handOutOfFrame');
                if (s !== st.lastStatus) {
                  st.lastStatus = s;
                  setStatus(s);
                }
                if (!st.outToastShown) {
                  st.outToastShown = true;
                  window.dispatchEvent(
                    new CustomEvent<HandToastDetail>('openlab:toast', {
                      detail: { message: s, tone: 'warning' },
                    }),
                  );
                }
                if (!frameOutRef.current) {
                  frameOutRef.current = true;
                  setFrameOut(true);
                }
              } else if (
                !st.lostShown &&
                st.slotA.intent.current === 'idle' &&
                st.slotB.intent.current === 'idle'
              ) {
                const s = translate(langRef.current, 'layout.handNoHand');
                if (s !== st.lastStatus) {
                  st.lastStatus = s;
                  setStatus(s);
                }
              }
              // Tay ảo mờ dần ở viewport (listener tự dedupe, không spam render).
              window.dispatchEvent(
                new CustomEvent<HandCursorDetail>('openlab:hand-cursor', {
                  detail: {
                    point: null,
                    grabbing: st.holding && st.guideSlot === 'A',
                    pinching: false,
                    landmarks: null,
                    frameAtMs: nowMs,
                    point2: null,
                    grabbing2: st.holding && st.guideSlot === 'B',
                    pinching2: false,
                    landmarks2: null,
                    heldPoint: st.holding ? st.lastEffectivePoint : null,
                    fineMode: st.fineMode,
                    clutchActive: st.clutchActive,
                  },
                }),
              );
              drawThrottled(null, null, null);
              return;
            }
            if (!handSeenRef.current) {
              handSeenRef.current = true;
              setHandSeen(true);
              // Iron Man 21/12 (Ngày 1): tay quay lại khung.
              recordHandBaselineSeen(true, nowMs);
            }
            // Vòng 46: ghi mốc thấy tay + đã từng thấy tay trong phiên (để
            // phân biệt "tay ra khỏi khung" với "chưa thấy tay bao giờ" ở
            // nhánh mất tay); tay quay lại thì reset cờ đã báo ra-khỏi-khung
            // và viền đỏ, để đợt ra sau báo lại.
            st.lastHandSeenMs = nowMs;
            st.handSeenBefore = true;
            st.outToastShown = false;
            if (frameOutRef.current) {
              frameOutRef.current = false;
              setFrameOut(false);
            }
            st.lostShown = false;
            // GĐ3: slot theo tay trái/phải (ổn định cả phiên). Tay đầu tiên
            // xuất hiện thành slot A; tay còn lại là slot B. Cùng một nhãn
            // trái/phải (MediaPipe gán nhầm) thì tay sau bị bỏ qua 1 khung.
            const bySide = new Map<HandSide, HandLandmarks>();
            for (const h of frame.hands) {
              if (!bySide.has(h.handedness)) bySide.set(h.handedness, h);
            }
            if (st.primarySide === null && bySide.size > 0) {
              st.primarySide = bySide.keys().next().value as HandSide;
            }
            let handA =
              st.primarySide !== null
                ? bySide.get(st.primarySide) ?? null
                : frame.hands[0] ?? null;
            let handB =
              st.primarySide !== null
                ? [...bySide.values()].find((h) => h.handedness !== st.primarySide) ?? null
                : frame.hands[1] ?? null;
            // Iron Man Ngày 6: khóa tay chính chống tay bạn lọt khung
            // (rà tĩnh rủi ro 2). Chỉ bật khi đã có hồ sơ tay valid
            // (cỡ nghỉ phía tay chính) — chưa hồ sơ giữ gán nhãn cũ.
            // Ứng viên xét TOÀN BỘ tay trong khung (kể cả trùng nhãn
            // mà bySide bỏ qua) và khóa được hỏi MỌI khung có hồ sơ
            // valid (P1 kiểm định 21/12): tay bạn phía đối diện ở
            // lại một mình khi tay chính rời khung cũng bị veto,
            // không hành động qua slot B. Đang cầm vật khóa vẫn
            // chạy nhưng chỉ tay dẫn được giữ (không rơi vật oan),
            // slot còn lại bị khóa. Đổi người: đo lại hồ sơ tay
            // (profileKey đổi → recalibrate tường minh).
            if (
              HAND_PRIMARY_LOCK_ENABLED &&
              st.primarySide !== null &&
              st.handProfile?.valid &&
              videoRef.current &&
              videoRef.current.videoWidth > 0
            ) {
              const palmRef =
                st.primarySide === 'Right'
                  ? st.handProfile.sRefRight
                  : st.handProfile.sRefLeft;
              if (palmRef > 0) {
                const profileKey = `${st.primarySide}:${Math.round(palmRef)}`;
                if (profileKey !== st.primaryLockProfileKey) {
                  st.primaryLockProfileKey = profileKey;
                  st.primaryLock.recalibrate({
                    handedness: st.primarySide,
                    palmSizeRef: palmRef,
                  });
                }
                const vw = videoRef.current.videoWidth;
                const vh = videoRef.current.videoHeight;
                const candidates: HandCandidate[] = frame.hands.map((h, i) => ({
                  trackId: `${h.handedness}:${i}`,
                  handedness: h.handedness,
                  palmSize: handSizePx(h.landmarks, vw, vh),
                  // Tọa độ chuẩn hóa ×1000 (không phải mm mặt bàn):
                  // ngưỡng nhảy 120 của khóa = 12% bề ngang khung.
                  centerMm: {
                    x: (h.landmarks[9]?.x ?? 0) * 1000,
                    y: (h.landmarks[9]?.y ?? 0) * 1000,
                  },
                  // Controller không cấp confidence từng tay: proxy
                  // 0,75 cho tay đã phát hiện (cổng min 0,5 của khóa
                  // không phạt oan; phân định dựa cỡ + vị trí).
                  confidence: 0.75,
                }));
                const sel = st.primaryLock.select(nowMs, candidates);
                const decision = primaryLockSlotDecision({
                  selectedTrackId: sel.trackId,
                  holding: st.holding,
                  guideSlot: st.guideSlot,
                });
                if (decision.useSelectedForA && sel.trackId !== null) {
                  const idx = Number(sel.trackId.split(':')[1]);
                  handA = frame.hands[idx] ?? handA;
                }
                if (!decision.keepA) handA = null;
                if (!decision.keepB) handB = null;
              }
            }
            const lmA = handA?.landmarks ?? null;
            const lmB = handB?.landmarks ?? null;
            const lm9A = lmA?.[9] ?? null;
            const lm9B = lmB?.[9] ?? null;
            if (!lm9A && !lm9B) {
              // Vòng 56 (bước 0 — HUD chẩn đoán): không thấy tay nào thì
              // lý do chặn là mất dấu (tracker không được gọi khung này nên
              // giữ nguyên trạng thái cuối của nó).
              st.rotatePCurrent = NaN;
              st.rotateBlockReason = 'lost';
              updateRotateDiagHud();
              return;
            }
            // GĐ3: tay dẫn (đang cầm) đi chậm một nửa khi cầm 2 tay.
            const guideSpeedScale =
              st.holding && st.grabMode === 'two-hand' ? 0.5 : 1;
            const sideB: HandSide | null =
              st.primarySide === 'Right'
                ? 'Left'
                : st.primarySide === 'Left'
                  ? 'Right'
                  : null;
            const resA =
              lmA && lm9A
                ? trackHand(st.slotA, lmA, nowMs, {
                    calibrate: true,
                    speedScale: st.guideSlot === 'A' ? guideSpeedScale : 1,
                    side: st.primarySide,
                  })
                : null;
            const resB =
              lmB && lm9B
                ? trackHand(st.slotB, lmB, nowMs, {
                    calibrate: false,
                    speedScale: st.guideSlot === 'B' ? guideSpeedScale : 1,
                    side: sideB,
                  })
                : null;
            const pointA = resA?.point ?? null;
            const pointB = resB?.point ?? null;
            // Iron Man Ngày 2: mẫu jitter từ điểm tay chính ĐÃ LỌC mỗi
            // khung suy luận (chỉ tổng hợp hiệu bậc hai, không tọa độ).
            if (resA) recordHandBaselinePointSample(resA.point, nowMs);
            const poseA: FingerPose = resA?.pose ?? 'other';
            const poseB: FingerPose = resB?.pose ?? 'other';
            const ratioA = resA?.ratio ?? NaN;
            const ratioB = resB?.ratio ?? NaN;
            // Vòng 47 (HUD): hiệu vi phân độ sâu P = d_phải − d_trái, d =
            // ln(s/sRef) từng tay — V51 mới dùng P để xoay khung nhìn, V47
            // chỉ thêm số HUD (giá trị đo cuối — chỉ xóa khi tắt camera).
            // Vòng 51: tính pDiff cùng chỗ để khỏi nhân đôi công thức (P từ
            // s thô; tracker tự lọc One Euro trên P đã trừ + zero P₀).
            let pDiff = NaN;
            // V56-fix (đòn 4a-1): hệ số chiều sâu bù phối cảnh cho span
            // zoom = (e^dR + e^dL)/2 từ chính depthLogRatio đã tính cho P
            // (e^d = s/sRef). Hồ sơ valid thì d dùng sRef từng tay — tỉ lệ
            // hệ số theo thời gian vẫn đúng (hằng số từng tay triệt tiêu
            // gần hết; sai số trọng số ≤ ~1,3% ở lệch tay 13%).
            let depthSpanFactor = 1;
            let spanRawCurrent = 0;
            if (resA && resB && st.primarySide !== null) {
              const dRight = st.primarySide === 'Right' ? resA.depthLogRatio : resB.depthLogRatio;
              const dLeft = st.primarySide === 'Right' ? resB.depthLogRatio : resA.depthLogRatio;
              pDiff = dRight - dLeft;
              updateHandPerfStats({ rotateDepthDiff: pDiff });
              const factor = (Math.exp(dRight) + Math.exp(dLeft)) / 2;
              depthSpanFactor = Number.isFinite(factor) && factor > 0 ? factor : 1;
            }
            // V56-fix (đòn 2): thu mẫu hồ sơ tay khi cả 2 tay đều mở — mỗi
            // khung 1 mẫu sizePx cho mỗi tay theo phía Left/Right. Kiểm
            // tra chấp nhận mỗi 15 khung thu (không chạy mỗi khung). Đạt
            // → áp dụng ngay cho đường P; hết 10 s mà dự phòng cũng không
            // đạt (đủ 45 mẫu) → dừng thu, HUD hiện chưa hiệu chuẩn, user
            // bấm nút đo lại để thu tiếp.
            if (
              st.profileCollecting &&
              resA &&
              resB &&
              lmA &&
              lmB &&
              st.primarySide !== null &&
              isZoomOpenPose(lmA, calibRef.current.pinchOn) &&
              isZoomOpenPose(lmB, calibRef.current.pinchOn)
            ) {
              if (st.profileStartMs === 0) st.profileStartMs = nowMs;
              const sizeRight = st.primarySide === 'Right' ? resA.sizePx : resB.sizePx;
              const sizeLeft = st.primarySide === 'Right' ? resB.sizePx : resA.sizePx;
              if (Number.isFinite(sizeLeft) && sizeLeft > 0) st.profileSamplesLeft.push(sizeLeft);
              if (Number.isFinite(sizeRight) && sizeRight > 0) st.profileSamplesRight.push(sizeRight);
              st.profileFrameCount += 1;
              if (st.profileFrameCount % 15 === 0) {
                const elapsedMs = nowMs - st.profileStartMs;
                const prof = computeHandProfile(
                  st.profileSamplesLeft,
                  st.profileSamplesRight,
                  elapsedMs,
                );
                if (prof.valid) {
                  st.handProfile = prof;
                  st.profileCollecting = false;
                  const s = translate(langRef.current, 'layout.handProfileDone', {
                    p0: String(Math.round(prof.p0 * 1000) / 1000),
                  });
                  if (s !== st.profileLineShown) {
                    st.profileLineShown = s;
                    setProfileLine(s);
                  }
                } else if (elapsedMs >= 10000 && prof.sampleCount >= 45) {
                  // V56-fix (P2-01): Failed KHÔNG gán st.handProfile —
                  // prof.valid = false; gán vào sẽ xóa hồ sơ valid cũ
                  // khi đo lại thất bại (P₀ về 0 giữa phiên). Hồ sơ cũ
                  // giữ hiệu lực tới khi hồ sơ mới valid thay thế ở
                  // nhánh trên; chưa có hồ sơ nào thì vẫn null như cũ.
                  st.profileCollecting = false;
                  const s = translate(langRef.current, 'layout.handProfileFailed');
                  if (s !== st.profileLineShown) {
                    st.profileLineShown = s;
                    setProfileLine(s);
                  }
                }
              }
            }

            // GĐ1 14/12/2026 (mục 7): thu mẫu hiệu chuẩn cá nhân — chạy
            // trước con trỏ/zoom/intent và nuốt khung (chụm hiệu chuẩn
            // không cầm/tap nhầm vật). Bỏ qua được bằng nút ở panel.
            if (
              (personalCollectorRef.current.current === 'open' ||
                personalCollectorRef.current.current === 'pinch') &&
              !st.holding
            ) {
              const vi = langRef.current === 'vi';
              const feedRes = resA ?? resB;
              const feedLm9 = lm9A ?? lm9B;
              let brightness = NaN;
              if (personalCollectorRef.current.current === 'open') {
                // Sáng trung bình khung hình (32×24, tính tại máy, chỉ
                // lưu 1 số 0..1 vào sessionStorage — không lưu ảnh).
                try {
                  const videoEl = videoRef.current;
                  if (videoEl && videoEl.videoWidth > 0) {
                    if (!brightnessCanvasRef.current) {
                      brightnessCanvasRef.current = document.createElement('canvas');
                      brightnessCanvasRef.current.width = 32;
                      brightnessCanvasRef.current.height = 24;
                    }
                    const bctx = brightnessCanvasRef.current.getContext('2d', {
                      willReadFrequently: true,
                    });
                    if (bctx) {
                      bctx.drawImage(videoEl, 0, 0, 32, 24);
                      const data = bctx.getImageData(0, 0, 32, 24).data;
                      let sum = 0;
                      for (let i = 0; i < data.length; i += 4) {
                        sum +=
                          (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) /
                          255;
                      }
                      brightness = sum / (data.length / 4);
                    }
                  }
                } catch {
                  brightness = NaN;
                }
              }
              const phase = personalCollectorRef.current.update({
                ratio: feedRes?.ratio ?? NaN,
                handSizeRatio:
                  feedRes && videoRef.current?.videoWidth
                    ? feedRes.sizePx / videoRef.current.videoWidth
                    : NaN,
                brightness,
                lm9: feedLm9 ? { x: feedLm9.x, y: feedLm9.y } : null,
                nowMs,
              });
              if (phase !== personalPhaseShownRef.current) {
                personalPhaseShownRef.current = phase;
                setPersonalPhase(phase);
                if (phase === 'pinch') {
                  setPersonalLine(
                    vi
                      ? 'Hiệu chuẩn cá nhân: chụm–mở ngón cái + trỏ 3 lần…'
                      : 'Personal calibration: pinch and open thumb + index 3 times…',
                  );
                }
              }
              if (phase === 'done' || phase === 'failed') {
                const derived =
                  phase === 'done'
                    ? deriveHandPersonalCalibration(
                        personalCollectorRef.current.samples(),
                        new Date().toISOString(),
                      )
                    : null;
                personalCollectorRef.current.reset();
                personalPhaseShownRef.current = 'idle';
                setPersonalPhase('idle');
                if (derived) {
                  calibRef.current = derived;
                  personalSizeRatioRef.current = derived.handSizeRatio;
                  setPersonalCalib(derived);
                  setPersonalSkipped(false);
                  try {
                    saveHandPersonalCalibration(window.sessionStorage, derived);
                  } catch {
                    // Storage lỗi: vẫn áp dụng trong phiên panel này.
                  }
                  setPersonalLine(
                    vi
                      ? `Đã hiệu chuẩn cá nhân ✓ (chụm ${derived.pinchOn.toFixed(2)}, giữ ${derived.holdMs} ms, sáng ${Math.round(derived.brightness * 100)}%)`
                      : `Personal calibration done ✓ (pinch ${derived.pinchOn.toFixed(2)}, hold ${derived.holdMs} ms, light ${Math.round(derived.brightness * 100)}%)`,
                  );
                } else {
                  setPersonalLine(
                    vi
                      ? 'Chưa hiệu chuẩn được — xòe giữ yên rồi chụm–mở rõ 3 lần, hoặc bấm Bỏ qua'
                      : 'Calibration not captured — hold open still, then pinch clearly 3 times, or Skip',
                  );
                }
              }
              window.dispatchEvent(
                new CustomEvent<HandCursorDetail>('openlab:hand-cursor', {
                  detail: {
                    point: pointA,
                    grabbing: false,
                    pinching: lmA ? isGrabPinch(lmA, calibRef.current.pinchOn) : false,
                    landmarks: lmA,
                    spreadScale: resA?.spreadScale ?? 1,
                    frameAtMs: nowMs,
                    point2: pointB,
                    grabbing2: false,
                    pinching2: lmB ? isGrabPinch(lmB, calibRef.current.pinchOn) : false,
                    landmarks2: lmB,
                    spreadScale2: resB?.spreadScale ?? 1,
                    heldPoint: null,
                    fineMode: false,
                    clutchActive: false,
                  },
                }),
              );
              drawThrottled(
                lmA && pointA ? { landmarks: lmA, point: pointA } : null,
                lmB && pointB ? { landmarks: lmB, point: pointB } : null,
                null,
              );
              return;
            }

            // Vòng 53: chế độ con trỏ-tay→DOM (xem handCursor.ts) — chạy
            // TRƯỚC zoom/xoay/máy ý định: trong chế độ con trỏ thì tay
            // không cầm vật, không zoom, không xoay (2 hệ tọa độ, 2 bộ luật
            // riêng — nhập nhằng là bấm nhầm/cầm nhầm, lỗi sư phạm).
            const cursorLm9 = lm9A ?? lm9B;
            const cursorPose: FingerPose = lm9A ? poseA : poseB;
            const cursorEvt = cursorModeRef.current.update({
              lm9: cursorLm9,
              poseOpen: cursorPose === 'open',
              holding: st.holding,
              twoHands: !!(lm9A && lm9B),
              nowMs,
            });
            if (cursorEvt === 'enter') {
              // Buông nhẹ vật đang cầm trước khi vào (phòng thủ — vào đã
              // bị chặn khi đang cầm, nhưng nếu holding bật giữa chừng thì
              // không mang vật sang chế độ con trỏ: vật sẽ lơ lửng).
              if (st.holding) {
                const releasePoint = pointA ?? pointB ?? { x: 0, z: 0, heightM: 0 };
                emitHandEvent({ type: 'release', point: releasePoint, velocity: { x: 0, y: 0, z: 0 } });
                endHold();
              }
              enterCursorModeUI();
            } else if (cursorEvt === 'exit') {
              exitCursorModeUI();
            }
            if (cursorModeRef.current.mode === 'cursor') {
              // 12/12/2026 (user: buông ra vật lơ lửng): chế độ con trỏ bỏ
              // qua máy ý định — nếu đang cầm vật mà lọt vào đây thì buông
              // nhẹ ngay để vật rơi xuống, không treo vật giữa không.
              if (st.holding) {
                const releasePoint = pointA ?? pointB ?? { x: 0, z: 0, heightM: 0 };
                emitHandEvent({ type: 'release', point: releasePoint, velocity: { x: 0, y: 0, z: 0 } });
                endHold();
              }
              const raw = screenPointFromHand(cursorLm9, window.innerWidth, window.innerHeight);
              const cursorPinching = lmA ? isGrabPinch(lmA, calibRef.current.pinchOn) : lmB ? isGrabPinch(lmB, calibRef.current.pinchOn) : false;
              if (raw) {
                const el = document.elementFromPoint(raw.x, raw.y);
                // Vòng 79 (B3/B6): con trỏ trên canvas mạng nơ-ron → đi
                // đường cầu nối (thay dwell tracker); trên thanh tiêu đề
                // popup → kéo popup bằng chụm-giữ. Ngoài hai vùng này,
                // đường V53 cũ giữ nguyên từng dòng.
                const canvasEl =
                  el instanceof HTMLCanvasElement && el.dataset.handCanvas === 'neural-network'
                    ? el
                    : null;
                const popupDragEl = !canvasEl
                  ? (el?.closest?.('[data-hand-drag="neural-popup"]') as HTMLElement | null)
                  : null;
                const dispatchCanvasEvents = (evs: HandCanvasEvent[], target: HTMLElement) => {
                  for (const ev of evs) {
                    if (ev.type === 'wheel') {
                      target.dispatchEvent(
                        new WheelEvent('wheel', {
                          clientX: ev.clientX,
                          clientY: ev.clientY,
                          deltaY: ev.deltaY ?? 0,
                          bubbles: true,
                          cancelable: true,
                        }),
                      );
                    } else {
                      target.dispatchEvent(
                        new PointerEvent(ev.type, {
                          clientX: ev.clientX,
                          clientY: ev.clientY,
                          bubbles: true,
                          cancelable: true,
                          pointerId: 79,
                          pointerType: 'touch',
                          isPrimary: true,
                          button: 0,
                          buttons: ev.type === 'pointerup' ? 0 : 1,
                        }),
                      );
                    }
                  }
                };
                if (canvasEl) {
                  if (handCanvasElRef.current && handCanvasElRef.current !== canvasEl) {
                    const prevRect = handCanvasElRef.current.getBoundingClientRect();
                    dispatchCanvasEvents(
                      handCanvasBridgeRef.current.reset(prevRect.left, prevRect.top),
                      handCanvasElRef.current,
                    );
                  }
                  handCanvasElRef.current = canvasEl;
                  cursorDwellRef.current.reset();
                  cursorScrollRef.current.reset();
                  cursorScrollAnchorRef.current = null;
                  const rect = canvasEl.getBoundingClientRect();
                  const data = parseHandCanvasData(canvasEl.dataset.handCanvasData);
                  if (data) {
                    const input = {
                      x: raw.x - rect.left,
                      y: raw.y - rect.top,
                      pinching: cursorPinching,
                      nowMs,
                      data,
                      rectLeft: rect.left,
                      rectTop: rect.top,
                    };
                    dispatchCanvasEvents(handCanvasBridgeRef.current.update(input), canvasEl);
                    // B6: zoom 2 tay trong modal — span vào tracker V50
                    // (cổng 60 ms + grace V56-fix), factor dịch thành
                    // WheelEvent theo bước có tích lũy (11-A).
                    if (lm9A && lm9B && lmA && lmB) {
                      const zu = handCanvasZoomRef.current.update(
                        spanBetweenLm9(lm9A, lm9B),
                        isZoomOpenPose(lmA, calibRef.current.pinchOn) && isZoomOpenPose(lmB, calibRef.current.pinchOn),
                        nowMs,
                        depthSpanFactor,
                      );
                      if (zu.state === 'zooming' && zu.factor !== 1) {
                        dispatchCanvasEvents(
                          handCanvasBridgeRef.current.wheelEvents(zu.factor, input),
                          canvasEl,
                        );
                      }
                    } else {
                      handCanvasZoomRef.current.reset();
                    }
                  }
                  updateCursorDot(
                    raw.x,
                    raw.y,
                    0,
                    translate(langRef.current, 'layout.handCanvasHint'),
                  );
                  window.dispatchEvent(
                    new CustomEvent<HandScreenCursorDetail>('openlab:hand-screen-cursor', {
                      detail: {
                        clientX: raw.x,
                        clientY: raw.y,
                        pinching: cursorPinching,
                        dwellMs: 0,
                      },
                    }),
                  );
                } else if (popupDragEl && !el?.closest?.('[data-hand-clickable]')) {
                  // B6: kéo popup — chụm-giữ ≥ 150 ms trên thanh tiêu đề
                  // → pointerdown tổng hợp (listener window của modal kẹp
                  // popup trong bounds); buông → pointerup.
                  if (handCanvasElRef.current) {
                    const prevRect = handCanvasElRef.current.getBoundingClientRect();
                    dispatchCanvasEvents(
                      handCanvasBridgeRef.current.reset(prevRect.left, prevRect.top),
                      handCanvasElRef.current,
                    );
                    handCanvasElRef.current = null;
                  }
                  cursorDwellRef.current.reset();
                  cursorScrollRef.current.reset();
                  cursorScrollAnchorRef.current = null;
                  const pd = popupDragRef.current;
                  if (cursorPinching) {
                    if (!pd || pd.el !== popupDragEl) {
                      popupDragRef.current = { el: popupDragEl, pinchStartMs: nowMs, down: false };
                    } else if (!pd.down && pd.pinchStartMs !== null && nowMs - pd.pinchStartMs >= 150) {
                      pd.down = true;
                      dispatchCanvasEvents(
                        [{ type: 'pointerdown', clientX: raw.x, clientY: raw.y }],
                        popupDragEl,
                      );
                    } else if (pd.down) {
                      dispatchCanvasEvents(
                        [{ type: 'pointermove', clientX: raw.x, clientY: raw.y }],
                        popupDragEl,
                      );
                    }
                  } else if (pd?.down) {
                    dispatchCanvasEvents(
                      [{ type: 'pointerup', clientX: raw.x, clientY: raw.y }],
                      pd.el,
                    );
                    popupDragRef.current = null;
                  } else {
                    popupDragRef.current = null;
                  }
                  updateCursorDot(raw.x, raw.y, 0, 'neural-popup');
                  window.dispatchEvent(
                    new CustomEvent<HandScreenCursorDetail>('openlab:hand-screen-cursor', {
                      detail: {
                        clientX: raw.x,
                        clientY: raw.y,
                        pinching: cursorPinching,
                        dwellMs: 0,
                      },
                    }),
                  );
                } else {
                  if (handCanvasElRef.current) {
                    const prevRect = handCanvasElRef.current.getBoundingClientRect();
                    dispatchCanvasEvents(
                      handCanvasBridgeRef.current.reset(prevRect.left, prevRect.top),
                      handCanvasElRef.current,
                    );
                    handCanvasElRef.current = null;
                  }
                  if (popupDragRef.current?.down) {
                    dispatchCanvasEvents(
                      [{ type: 'pointerup', clientX: raw.x, clientY: raw.y }],
                      popupDragRef.current.el,
                    );
                  }
                  popupDragRef.current = null;
                // GĐ1 14/12/2026 (làn C): cuộn panel chụm-kéo dọc.
                // pxPerMm khởi đầu = innerHeight/400 (khung camera cao
                // ~400 mm tại mặt phẳng tay) — CHƯA CHỐT, chờ đo tay
                // thật; ngưỡng hủy click 12 mm ở tracker. Khi tracker
                // arm (chụm trong vùng cuộn) ĐÓNG BĂNG dwell suốt lúc
                // chụm (không nuôi dwell tracker) để chụm-click 150 ms
                // không bắn trước khi kéo vượt ngưỡng; buông chưa vượt
                // ngưỡng → tapCompleted click nút neo lúc bắt đầu chụm;
                // kéo vượt ngưỡng → cuộn scrollTop (kẹp) + suppress
                // click tới hết khung buông. Chuột/wheel không đụng.
                const scrollableEl = el?.closest?.(
                  '[data-hand-scrollable]',
                ) as HTMLElement | null;
                const scrollableId =
                  scrollableEl?.getAttribute('data-hand-scrollable') ?? null;
                if (cursorPinching && scrollableEl && !cursorScrollAnchorRef.current) {
                  cursorScrollAnchorRef.current = {
                    scrollEl: scrollableEl,
                    clickable: el?.closest?.(
                      '[data-hand-clickable]',
                    ) as HTMLElement | null,
                  };
                }
                // Iron Man Ngày 6: lật trang kéo ngang — CHỈ khi chụm
                // bắt đầu trong vùng bảng ([data-hand-scrollable]);
                // ngoài vùng bảng không arm, không lật. Kéo ngang
                // >60 mm trội dọc ≥1,5× lật đúng 1 trang/lần chụm
                // (trái = trang sau, phải = trang trước) và hủy click
                // neo; kéo dọc trội thuộc cuộn panel hiện hữu ở dưới.
                if (HAND_PAGE_FLIP_ENABLED) {
                  const pxPerMm6 = window.innerHeight / 400;
                  if (cursorPinching && scrollableEl && !st.pageFlipArmed) {
                    st.pageFlip.begin({ x: raw.x / pxPerMm6, y: raw.y / pxPerMm6 });
                    st.pageFlipArmed = true;
                    st.pageFlipFired = false;
                  } else if (cursorPinching && st.pageFlipArmed) {
                    const ev6 = st.pageFlip.update({
                      x: raw.x / pxPerMm6,
                      y: raw.y / pxPerMm6,
                    });
                    if ((ev6 === 'next' || ev6 === 'prev') && !st.pageFlipFired) {
                      st.pageFlipFired = true;
                      const scrollEl6 = cursorScrollAnchorRef.current?.scrollEl;
                      if (scrollEl6) {
                        scrollEl6.scrollBy({
                          top: (ev6 === 'next' ? 1 : -1) * scrollEl6.clientHeight * 0.9,
                          behavior: 'smooth',
                        });
                      }
                      // Đã lật trang thì không click nút neo lúc buông.
                      if (cursorScrollAnchorRef.current) {
                        cursorScrollAnchorRef.current.clickable = null;
                      }
                    }
                  } else if (!cursorPinching && st.pageFlipArmed) {
                    st.pageFlip.release();
                    st.pageFlipArmed = false;
                    st.pageFlipFired = false;
                  }
                }
                const scrollOut = cursorScrollRef.current.update({
                  pinching: cursorPinching,
                  x: raw.x,
                  y: raw.y,
                  scrollableId,
                  holding: st.holding,
                  twoHands: !!(lm9A && lm9B),
                  pxPerMm: window.innerHeight / 400,
                  nowMs,
                });
                if (scrollOut.scrolling && scrollOut.scrollDeltaPx !== 0) {
                  const scrollEl = cursorScrollAnchorRef.current?.scrollEl;
                  if (scrollEl) {
                    scrollEl.scrollTop = clampHandScrollTop(
                      scrollEl.scrollTop + scrollOut.scrollDeltaPx,
                      scrollEl.scrollHeight - scrollEl.clientHeight,
                    );
                  }
                }
                if (scrollOut.tapCompleted) {
                  const anchorClickable = cursorScrollAnchorRef.current?.clickable;
                  cursorScrollAnchorRef.current = null;
                  cursorDwellRef.current.reset();
                  const anchorDisabled =
                    !!anchorClickable &&
                    (anchorClickable instanceof HTMLButtonElement ||
                      anchorClickable instanceof HTMLInputElement) &&
                    anchorClickable.disabled;
                  if (anchorClickable && !anchorDisabled) anchorClickable.click();
                  updateCursorDot(raw.x, raw.y, 0, scrollableId);
                  window.dispatchEvent(
                    new CustomEvent<HandScreenCursorDetail>('openlab:hand-screen-cursor', {
                      detail: {
                        clientX: raw.x,
                        clientY: raw.y,
                        pinching: cursorPinching,
                        dwellMs: 0,
                      },
                    }),
                  );
                } else if (scrollOut.scrollableId !== null || scrollOut.suppressClick) {
                  // Đang arm/cuộn: đóng băng dwell (reset để sau buông
                  // dwell tính lại từ đầu, không cộng dồn qua lúc kéo).
                  if (!cursorPinching) cursorScrollAnchorRef.current = null;
                  cursorDwellRef.current.reset();
                  updateCursorDot(raw.x, raw.y, 0, scrollOut.scrollableId);
                  window.dispatchEvent(
                    new CustomEvent<HandScreenCursorDetail>('openlab:hand-screen-cursor', {
                      detail: {
                        clientX: raw.x,
                        clientY: raw.y,
                        pinching: cursorPinching,
                        dwellMs: 0,
                      },
                    }),
                  );
                } else {
                const clickable = el?.closest?.('[data-hand-clickable]') as HTMLElement | null;
                const baseKey = clickable?.getAttribute('data-hand-clickable') ?? null;
                // Nút đang disabled (vd Đồng ý khi chưa tick xác nhận phụ
                // huynh) không nhận dwell/chụm — hiện hint cấm thay vì
                // vòng dwell đầy mà không click được.
                const targetDisabled =
                  !!clickable &&
                  (clickable instanceof HTMLButtonElement ||
                    clickable instanceof HTMLInputElement) &&
                  clickable.disabled;
                let targetKey: string | null = null;
                if (clickable && baseKey && !targetDisabled) {
                  let tid = handTargetIdsRef.current.get(clickable);
                  if (tid === undefined) {
                    tid = ++handTargetSeqRef.current;
                    handTargetIdsRef.current.set(clickable, tid);
                  }
                  targetKey = `${baseKey}#${tid}`;
                }
                const rect = clickable?.getBoundingClientRect();
                const center = rect
                  ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
                  : null;
                const out = cursorDwellRef.current.update({
                  rawX: raw.x,
                  rawY: raw.y,
                  targetKey,
                  targetCenter: center,
                  pinching: cursorPinching,
                  nowMs,
                  viewportWidth: window.innerWidth,
                  viewportHeight: window.innerHeight,
                });
                // Nút cấm: phần tử bấm được dưới con trỏ nhưng không trong
                // allowlist → không highlight, dwell không click, hiện hint.
                const forbidden =
                  targetDisabled ||
                  (!clickable &&
                    !!(el?.closest?.('button, a, [role="button"], input, select')));
                updateCursorDot(
                  out.x,
                  out.y,
                  out.progress,
                  forbidden
                    ? translate(langRef.current, 'layout.handCursorForbidden')
                    : baseKey,
                );
                if (out.clicked && clickable) clickable.click();
                window.dispatchEvent(
                  new CustomEvent<HandScreenCursorDetail>('openlab:hand-screen-cursor', {
                    detail: {
                      clientX: out.x,
                      clientY: out.y,
                      pinching: cursorPinching,
                      dwellMs: Math.round(out.progress * HAND_CURSOR_DWELL_MS),
                    },
                  }),
                );
                }
                              }
              }
              // Tay ảo ẩn trong chế độ con trỏ (dispatch point null như
              // nhánh mất tay) để handSession không nhận move/grab.
              window.dispatchEvent(
                new CustomEvent<HandCursorDetail>('openlab:hand-cursor', {
                  detail: {
                    point: null,
                    grabbing: false,
                    pinching: false,
                    landmarks: null,
                    frameAtMs: nowMs,
                    point2: null,
                    grabbing2: false,
                    pinching2: false,
                    landmarks2: null,
                    heldPoint: null,
                    fineMode: false,
                    clutchActive: false,
                  },
                }),
              );
              drawThrottled(
                lmA && pointA ? { landmarks: lmA, point: pointA } : null,
                lmB && pointB ? { landmarks: lmB, point: pointB } : null,
                null,
              );
              // Vòng 56 (bước 0 — HUD chẩn đoán): chế độ con trỏ loại trừ
              // xoay khung nhìn — giữ nguyên số chẩn đoán cuối, chỉ refresh
              // chip/mirror cho đồng bộ.
              updateRotateDiagHud();
              return;
            }

            // GĐ3 (G7): zoom chỉ khi KHÔNG cầm vật + đủ 2 tay cùng mở.
            // Vòng 50: đã thấy 2 tay trong phiên (cho toast P6 — cổng đóng).
            // Vòng 51: giữ trạng thái zoom khung trước + kết quả update của
            // khung này cho arbiter khóa chéo (confirm trước thì khóa).
            if (lm9A && lm9B) st.sawTwoHands = true;
            const wasZooming = st.zooming;
            let zu: ReturnType<TwoHandZoomTracker['update']> | null = null;
            if (st.holding) {
              st.zoom.reset();
              st.zooming = false;
              st.zoomAnchorSpan = 0;
              st.zoomPrevState = 'idle';
              // Vòng 50 (C5): đang cầm vật thì zoom bị reset — gợi ý 1 lần
              // mỗi lần cầm, khi tay KHÔNG dẫn (tay tự do) xòe để zoom
              // (tay dẫn đang chụm giữ vật nên không bao giờ "mở" — phải
              // xét tay tự do, không xét cả 2 tay).
              // Vòng 67 §2.4: cử chỉ exploded — tay tự do xòe giữ 400 ms
              // (cổng chống tách nhầm, ngưỡng khởi điểm chưa đo M0-2).
              // Viewport tự gắn mức tách vào vật đang cầm (handHeld) và chỉ
              // áp cho 2 archetype cân/đèn quang học.
              {
                const freeLmExplode = lmA && lmB ? (st.guideSlot === 'A' ? lmB : lmA) : null;
                st.explode = stepExplodeTracker(
                  st.explode,
                  'held',
                  freeLmExplode ? handOpenness01(freeLmExplode) : 0,
                  nowMs,
                );
                if (Math.abs(st.explode.t - st.explodeDispatchedT) > 0.004) {
                  st.explodeDispatchedT = st.explode.t;
                  window.dispatchEvent(
                    new CustomEvent<ExplodeEventDetail>(EXPLODE_EVENT, {
                      detail: { instanceId: null, t: st.explode.t },
                    }),
                  );
                }
              }
              if (!st.holdingZoomHintShown && lmA && lmB) {
                const freeLm = st.guideSlot === 'A' ? lmB : lmA;
                if (isZoomOpenPose(freeLm, calibRef.current.pinchOn)) {
                  st.holdingZoomHintShown = true;
                  window.dispatchEvent(
                    new CustomEvent<HandToastDetail>('openlab:toast', {
                      detail: {
                        message: translate(langRef.current, 'layout.handHoldingNoZoom'),
                        tone: 'info',
                      },
                    }),
                  );
                }
              }
            } else if (lm9A && lm9B) {
              // Vòng 67: không cầm vật → exploded về 0 (snap lắp lại).
              if (st.explode.t !== 0 || st.explodeDispatchedT !== 0) {
                st.explode = stepExplodeTracker(st.explode, null, 0, nowMs);
                st.explodeDispatchedT = 0;
                window.dispatchEvent(
                  new CustomEvent<ExplodeEventDetail>(EXPLODE_EVENT, {
                    detail: { instanceId: null, t: 0 },
                  }),
                );
              }
              const span = spanBetweenLm9(lm9A, lm9B);
              spanRawCurrent = span;
              // Vòng 47 (HUD): span 2 tay lúc zoom (giá trị đo cuối — chỉ
              // xóa khi tắt camera).
              updateHandPerfStats({ zoomSpan: span });
              // Vòng 50 (cửa 2): cửa "mở" nới thành ≥ 4/5 ngón xòe
              // (isZoomOpenPose) thay cho pose 'open' = cả 5 ngón.
              // V56-fix (đòn 4a-1): truyền hệ số chiều sâu — tracker chia
              // span cho hệ số trước spanAtIntent (thang đã bù phối cảnh).
              zu = st.zoom.update(
                span,
                isZoomOpenPose(lmA) && isZoomOpenPose(lmB),
                nowMs,
                depthSpanFactor,
              );
              st.zooming = zu.state === 'zooming';
              // V56-fix (đòn 4b): giữ mốc span đầu cử chỉ (idle → intent)
              // để zoomSignal thách thức sống sót qua reset tracker khi
              // viewport giữ khóa — chỉ bắt mốc khi chưa có mốc của đợt
              // cử chỉ này (reset mỗi khung không được bắt lại mốc mới).
              if (st.zoomPrevState === 'idle' && zu.state === 'intent' && st.zoomAnchorSpan === 0) {
                st.zoomAnchorSpan = span;
                st.zoomAnchorFactor = depthSpanFactor;
              }
              st.zoomPrevState = zu.state;
              // Vòng 51: khóa chéo — viewport-rotate đang giữ khóa thì zoom
              // không dispatch (tracker zoom sẽ bị reset ở block viewport
              // dưới; khóa đọc ở đây là khóa của khung trước, đủ vì confirm
              // cần 200 ms — trường hợp hòa cùng khung thì zoom thắng nên
              // dispatch này vẫn đúng).
              if (zu.state === 'zooming' && zu.factor !== 1 && pointA && pointB && st.arbiter.current !== 'viewport') {
                window.dispatchEvent(
                  new CustomEvent<HandZoomDetail>('openlab:hand-zoom', {
                    detail: {
                      factor: zu.factor,
                      midX: (pointA.x + pointB.x) / 2,
                      midZ: (pointA.z + pointB.z) / 2,
                    },
                  }),
                );
              }
            } else {
              // Vòng 50 (cửa 2): 1 tay rời khung — cho tracker tự đếm grace
              // 2 khung rồi mới idle (chống nhấp nháy mất dấu thoáng qua),
              // thay cho reset() ngay như trước.
              zu = st.zoom.update(0, false, nowMs);
              st.zooming = zu.state === 'zooming';
              st.zoomPrevState = zu.state;
            }

            // Vòng 50 (P6): cổng 2 tay đóng — camera đã bật ≥ 30 s, đã thấy
            // 2 tay trong phiên mà cổng vẫn đóng thì báo 1 lần (kèm median
            // hiện tại) để user biết máy này có thể chỉ dùng được 1 tay.
            if (
              !st.gateToastShown &&
              !st.gateEnabled &&
              st.sawTwoHands &&
              st.cameraStartedAtMs > 0 &&
              nowMs - st.cameraStartedAtMs >= 30000 &&
              Number.isFinite(handPerfStats.inferenceMedianMs)
            ) {
              st.gateToastShown = true;
              window.dispatchEvent(
                new CustomEvent<HandToastDetail>('openlab:toast', {
                  detail: {
                    message: translate(langRef.current, 'layout.handTwoHandsGateClosed', {
                      median: Math.round(handPerfStats.inferenceMedianMs),
                    }),
                    tone: 'warning',
                  },
                }),
              );
            }

            // Vòng 30b (GĐ5b, G8): xoay 2 tay — cả 2 tay cùng chụm (G2) thì
            // vặn như vô-lăng để xoay VẬT. Chạy cả khi đang cầm (xoay VẬT
            // cầm trên không, vị trí vẫn theo tay 1) lẫn chưa cầm (xoay VẬT
            // trên bàn tại chỗ — App quyết đích). Pose loại trừ nhau với
            // zoom (2 tay xòe) và cầm 2 tay (1 nắm + 1 chụm) nên 3 tracker
            // không tranh nhau; zoom đã về idle ở trên khi 2 tay chụm
            // (bothOpen = false). Cổng hiệu năng 2 tay GĐ3 áp dụng nguyên
            // vẹn: chưa bật 2 tay thì không có tay thứ hai để xoay.
            // Vòng 51: nới cổng chụm sang isGrabPinch (P1, như lối vào cầm
            // V47) thay cho pose 'pinch' cũ (đòi cả 3 ngón xòe — loại chụm
            // thật khi vặn). Nắm đấm vẫn loại (isGrabPinch loại fist).
            // G5.3 (đối xứng): twist chỉ vào rotate-intent khi viewport-
            // rotate đang idle (không chen ngang lúc khung nhìn đang xoay).
            // Logic TRƯỚC, trực quan SAU trong cùng tick: phát HandEvent
            // 'rotate' cho App quyết đích + gửi target cho viewport trước,
            // rồi mới dispatch CustomEvent để viewport kịp áp delta ngay
            // khung đầu tiên (không mất 1 khung).
            const bothPinching =
              (lmA ? isGrabPinch(lmA, calibRef.current.pinchOn) : false) && (lmB ? isGrabPinch(lmB, calibRef.current.pinchOn) : false);
            // Iron Man Ngày 6: kính lúp 2 chụm + trọng tài giãn-vs-
            // xoay (rà tĩnh rủi ro 1) — chạy TRƯỚC twist: giãn thắng
            // ≥1,5× + tăng ≥22% giữ 200 ms thì khóa kính lúp (dolly
            // camera qua 'openlab:hand-zoom', vật thật không đổi cỡ,
            // nhãn duy nhất "kính lúp ×n") và chặn twist; xoay thắng
            // nhường twist nguyên vẹn; hòa rõ thì không đoán, chặn
            // cả hai. Zoom khung tay mở loại trừ pose nên không đâm.
            // Buông/mất dấu/khép tay: dolly trả dần về 1× (×0,9/khung,
            // không teleport), vật đang cầm không bị đụng.
            let suppressTwist = false;
            if (HAND_MAGNIFIER_ENABLED) {
              // Đang cầm vật: kính lúp không chạy, 2 chụm thuộc twist
              // xoay vật hiện hữu (P1 kiểm định 21/12).
              if (
                shouldRunMagnifier({
                  bothPinching,
                  twoHandsOn: st.twoHandsOn,
                  viewportIdle: st.viewport.current === 'idle',
                  holding: st.holding,
                }) &&
                pointA &&
                pointB
              ) {
                const aMm = { x: pointA.x * 1000, y: pointA.z * 1000 };
                const bMm = { x: pointB.x * 1000, y: pointB.z * 1000 };
                if (!st.magnifierActive) {
                  st.magnifierActive = st.magnifier.begin(aMm, bMm);
                }
                if (st.magnifierActive) {
                  const frame6 = st.magnifier.update(nowMs, aMm, bMm, true);
                  const arb = arbitrateTwoPinch(frame6);
                  suppressTwist = arb.suppressTwist;
                  // Khép tay dưới ngưỡng mở khóa: kết thúc phiên,
                  // khối trả-dần-1× ở dưới dolly ngược êm.
                  if (!arb.magnifierActive && frame6.scale === 1 && st.magnifierScale > 1) {
                    st.magnifier.end();
                    st.magnifierActive = false;
                  }
                  st.magnifierMid = {
                    x: (pointA.x + pointB.x) / 2,
                    z: (pointA.z + pointB.z) / 2,
                  };
                  if (arb.magnifierActive && frame6.scale !== st.magnifierScale) {
                    // Chỉ ghi nhận hệ số viewport ĐÃ ÁP thật (báo lại
                    // qua detail.appliedFactor): camera sát vật bị kẹp
                    // thì nhãn ×n và chuỗi trả về tính từ số thật,
                    // không zoom lố qua điểm gốc (P1 21/12).
                    const factor = magnifierRequestFactor(
                      st.magnifierScale,
                      frame6.scale,
                    );
                    if (factor !== 1) {
                      const detail: HandZoomDetail = {
                        factor,
                        midX: st.magnifierMid.x,
                        midZ: st.magnifierMid.z,
                      };
                      window.dispatchEvent(
                        new CustomEvent<HandZoomDetail>('openlab:hand-zoom', {
                          detail,
                        }),
                      );
                      st.magnifierScale = magnifierConfirmApplied(
                        st.magnifierScale,
                        factor,
                        detail.appliedFactor,
                      );
                    }
                    const msg = translate(langRef.current, 'layout.handMagnifier', {
                      p0: st.magnifierScale.toFixed(1).replace('.', ','),
                    });
                    if (msg !== st.lastStatus) {
                      st.lastStatus = msg;
                      setStatus(msg);
                    }
                  }
                }
              } else if (st.magnifierActive) {
                st.magnifier.end();
                st.magnifierActive = false;
              }
              if (!st.magnifierActive && st.magnifierScale > 1 && st.magnifierMid) {
                // Trả dần về 1× theo hệ số ĐÃ ÁP; viewport báo không
                // áp được (chạm kẹp xa / vừa orbit chuột) thì bỏ
                // chuỗi trả, giữ nguyên khung — không dolly ngược
                // lố qua vị trí trước kính lúp (P1 21/12).
                const target = magnifierReturnTarget(st.magnifierScale);
                const factor = magnifierRequestFactor(st.magnifierScale, target);
                const detail: HandZoomDetail = {
                  factor,
                  midX: st.magnifierMid.x,
                  midZ: st.magnifierMid.z,
                };
                window.dispatchEvent(
                  new CustomEvent<HandZoomDetail>('openlab:hand-zoom', { detail }),
                );
                const before = st.magnifierScale;
                st.magnifierScale = magnifierConfirmApplied(
                  st.magnifierScale,
                  factor,
                  detail.appliedFactor,
                );
                if (st.magnifierScale <= 1 || st.magnifierScale >= before) {
                  st.magnifierScale = 1;
                  st.magnifierMid = null;
                }
              }
            }
            const handMissing = lm9A === null || lm9B === null;
            const psi = lm9A && lm9B ? rotateAngleFromHands(lm9A, lm9B) : NaN;
            const wasRotating = st.rotating;
            const ru = st.rotate.update({
              bothPinching:
                bothPinching && !suppressTwist && st.twoHandsOn && st.viewport.current === 'idle',
              psiRad: psi,
              nowMs,
              handMissing,
            });
            st.rotating = ru.state === 'rotating';
            if (ru.state === 'rotating' && ru.deltaYawDeg !== 0 && pointA && pointB) {
              const deltaYawRad = (ru.deltaYawDeg * Math.PI) / 180;
              emitHandEvent({ type: 'rotate', deltaYawRad, pointA, pointB });
              window.dispatchEvent(
                new CustomEvent<HandRotateDetail>('openlab:hand-rotate', {
                  detail: { deltaYawRad, pointA, pointB },
                }),
              );
            }
            if (wasRotating && ru.state !== 'rotating') {
              // Kết thúc xoay (1 tay buông/mất dấu quá cửa sổ): App commit
              // góc cuối + xóa đích; góc giữ nguyên, không quay về.
              emitHandEvent({ type: 'rotate-end' });
            }

            // Vòng 51: xoay KHUNG NHÌN 2 tay (kiểu Iron Man) — 1 tay đẩy
            // tới + tay kia kéo lui theo chiều sâu (P = d_phải − d_trái,
            // d = ln(s/sRef) tay thô — xem handMath). P > 0 → quẹo phải,
            // P < 0 → quẹo trái; khung cảnh quay, VẬT vẫn đứng yên. Điều
            // kiện: 2 tay xòe (cùng pose 'mở' với zoom) + độ sâu 2 tay đều
            // tin cậy (không freezeZ) + KHÔNG cầm vật (G6 — đang cầm thì
            // reset; deliver() còn hủy ngay khi nhận 'grab' giữa lúc xoay,
            // M5h). Khóa chéo zoom ↔ viewport-rotate (G5, xem handMath):
            // confirm trước thì khóa, hòa cùng khung thì zoom thắng; zoom
            // bị khóa thì tracker zoom reset ở dưới (không dispatch thêm).
            // Không dùng point.z (lag ~0,32 s) — P chỉ từ s thô (G3).
            if (st.holding) {
              // Đang cầm vật thì không xoay khung nhìn — reset tracker.
              endViewportRotate();
              st.viewport.reset();
              st.zoomAnchorSpan = 0;
              st.viewportRotating = false;
              st.viewportDir = null;
              st.viewportEdgeHintShown = false;
              // Vòng 56 (bước 0 — HUD chẩn đoán): đang cầm thì tracker đã
              // reset — đồng bộ trạng thái hiển thị + lý do chặn 'holding'
              // (P_max giữ nguyên để vẫn đọc được lần thử cuối).
              st.viewportPrevState = 'idle';
              st.rotateState = 'idle';
              st.rotatePCurrent = NaN;
              st.rotateLock = null;
              st.rotateBlockReason = 'holding';
              // Vòng 59 (RS-S-9, G6): dấu hiệu tại vật đang cầm khi học
              // sinh THỬ xoay KHUNG NHÌN lúc đang cầm — "thử" = 2 tay xòe
              // + độ sâu tin cậy + |P| chạm ngưỡng vào của tracker xoay
              // khung nhìn (cùng tín hiệu G6 đã chặn ở trên; luật G6 giữ
              // nguyên, chỉ thêm phản hồi tại vật). Edge-trigger: hiện 1
              // lần mỗi lần thử, ẩn khi pose/P rời vùng thử (hysteresis
              // ngưỡng ra) hoặc buông vật (endHold + nhánh else ở dưới).
              const blockedAttemptOpen =
                (lmA ? isZoomOpenPose(lmA, calibRef.current.pinchOn) : false) && (lmB ? isZoomOpenPose(lmB, calibRef.current.pinchOn) : false);
              const blockedAttemptTrusted =
                (resA?.trusted ?? false) && (resB?.trusted ?? false);
              const blockedAttempt =
                blockedAttemptOpen &&
                blockedAttemptTrusted &&
                Number.isFinite(pDiff) &&
                Math.abs(pDiff) >= HAND_VIEWPORT_ROTATE_ENTER;
              const blockedAttemptEnded =
                !blockedAttemptOpen ||
                !blockedAttemptTrusted ||
                !Number.isFinite(pDiff) ||
                Math.abs(pDiff) < HAND_VIEWPORT_ROTATE_EXIT;
              if (blockedAttempt && !st.viewportBlockedSignShown) {
                st.viewportBlockedSignShown = true;
                window.dispatchEvent(
                  new CustomEvent('openlab:hand-viewport-rotate-blocked', {
                    detail: { blocked: true },
                  }),
                );
              } else if (
                blockedAttemptEnded &&
                st.viewportBlockedSignShown &&
                !st.viewportBlockedSignFromGrab
              ) {
                st.viewportBlockedSignShown = false;
                window.dispatchEvent(
                  new CustomEvent('openlab:hand-viewport-rotate-blocked', {
                    detail: { blocked: false },
                  }),
                );
              }
            } else {
              // Vòng 59 (RS-S-9, G6): hết cầm → dấu hiệu chặn xoay khung
              // nhìn ẩn ngay (lần thử sau hiện lại từ đầu).
              if (st.viewportBlockedSignShown) {
                st.viewportBlockedSignShown = false;
                st.viewportBlockedSignFromGrab = false;
                window.dispatchEvent(
                  new CustomEvent('openlab:hand-viewport-rotate-blocked', {
                    detail: { blocked: false },
                  }),
                );
              }
              const bothOpenViewport =
                (lmA ? isZoomOpenPose(lmA, calibRef.current.pinchOn) : false) && (lmB ? isZoomOpenPose(lmB, calibRef.current.pinchOn) : false);
              const viewportTrusted = (resA?.trusted ?? false) && (resB?.trusted ?? false);
              const viewportHandMissing = lm9A === null || lm9B === null;
              const wasViewportRotating = st.viewportRotating;
              // G5.3: viewport-rotate chỉ vào intent khi twist đang idle.
              const viewportAllowed =
                (st.arbiter.current === null || st.arbiter.current === 'viewport') &&
                st.rotate.current === 'idle';
              const dtMsViewport = st.viewportLastFrameMs > 0 ? nowMs - st.viewportLastFrameMs : 33;
              st.viewportLastFrameMs = nowMs;
              let vu = st.viewport.update({
                p: pDiff,
                bothOpen: bothOpenViewport,
                trusted: viewportTrusted,
                handMissing: viewportHandMissing,
                bothMissing: false,
                allowed: viewportAllowed,
                nowMs,
                dtMs: dtMsViewport,
                // V56-fix (đòn 1): hệ số suy giảm máy chậm — tracker nhân
                // vào ω thay cho kill-switch G12 cũ.
                speedScale: viewportSlowFactor(handPerfStats.inferenceMedianMs),
              });
              // V56-fix (đòn 1): đếm khung rotating có median > 50 ms —
              // nay là khung SUY GIẢM (xoay chậm lại theo k), giữ nguyên
              // cách đếm của bước 0. Đếm trước nhánh dừng hẳn để khung
              // dừng hẳn cũng được tính là khung chậm.
              if (
                vu.state === 'rotating' &&
                Number.isFinite(handPerfStats.inferenceMedianMs) &&
                handPerfStats.inferenceMedianMs > HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS
              ) {
                st.rotateSlowFrames += 1;
              }
              // V56-fix (đòn 1): slow-switch thay kill-switch G12 — phiên
              // chỉ dừng hẳn khi median > 60 ms (cổng 2 tay vốn đã đóng
              // với phiên mới ở mức đó); 50 < median ≤ 60 giữ phiên, xoay
              // chậm lại theo k đã truyền vào tracker. Mỗi loại hint 1
              // lần/phiên camera. Vu bị ép về idle khi dừng hẳn để các
              // nhánh dưới (end event, khóa chéo) xử lý như kết thúc
              // bình thường; rotateKillCount nay chỉ đếm dừng hẳn > 60 ms.
              if (
                vu.state === 'rotating' &&
                Number.isFinite(handPerfStats.inferenceMedianMs) &&
                handPerfStats.inferenceMedianMs > HAND_TWO_HANDS_GATE_MEDIAN_MS
              ) {
                st.rotateKillCount += 1;
                // V56-fix (P2-02, master chốt KHÓA): latchSlowStop
                // thay reset thường — khóa không cho vào intent lại
                // tới khi |P| < EXIT 0,06, chặn chu kỳ confirm→dừng
                // ~230 ms khi median > 60 bền. Ngữ nghĩa dừng giữ
                // nguyên (vu ép idle ngay dưới, hint 1 lần/phiên).
                st.viewport.latchSlowStop();
                vu = {
                  state: 'idle',
                  deltaYawDeg: 0,
                  dir: null,
                  atEdge: false,
                  signalAbs: vu.signalAbs,
                };
                if (!st.viewportSlowStopHintShown) {
                  st.viewportSlowStopHintShown = true;
                  window.dispatchEvent(
                    new CustomEvent<HandToastDetail>('openlab:toast', {
                      detail: {
                        message: translate(langRef.current, 'layout.handViewportRotateSlowStop'),
                        tone: 'warning',
                      },
                    }),
                  );
                }
              } else if (
                vu.state === 'rotating' &&
                Number.isFinite(handPerfStats.inferenceMedianMs) &&
                handPerfStats.inferenceMedianMs > HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS &&
                !st.viewportSlowHintShown
              ) {
                st.viewportSlowHintShown = true;
                window.dispatchEvent(
                  new CustomEvent<HandToastDetail>('openlab:toast', {
                    detail: {
                      message: translate(langRef.current, 'layout.handViewportRotateSlow'),
                      tone: 'warning',
                    },
                  }),
                );
              }
              st.viewportRotating = vu.state === 'rotating';
              st.viewportDir = vu.dir;
              // Khóa chéo zoom ↔ viewport-rotate (V56-fix đòn 4a/4b):
              // so độ mạnh lúc lấy khóa + chiếm khóa bền 300 ms (xem
              // handMath). zoomSignal khi đang có khóa tính từ mốc span
              // đầu cử chỉ (thang đã bù) để tín hiệu thách thức sống sót
              // qua reset tracker zoom; chưa có khóa/mốc thì |spanRatio
              // − 1| như cũ (spanRatio nay đã trên thang bù).
              const anchorCompensated =
                st.zoomAnchorSpan > 0 && st.zoomAnchorFactor > 0
                  ? st.zoomAnchorSpan / st.zoomAnchorFactor
                  : 0;
              const zoomSignal =
                st.arbiter.current !== null && anchorCompensated > 0 && spanRawCurrent > 0
                  ? Math.abs(spanRawCurrent / depthSpanFactor / anchorCompensated - 1)
                  : Math.abs((zu?.spanRatio ?? 1) - 1);
              const arb = st.arbiter.update({
                zoomState: st.zoom.current,
                viewportState: vu.state,
                zoomJustConfirmed: !wasZooming && st.zooming,
                viewportJustConfirmed: !wasViewportRotating && vu.state === 'rotating',
                zoomSignal,
                viewportSignal: vu.signalAbs,
                handsPresent: lm9A !== null && lm9B !== null,
                depthPriorityMinSignal: st.handProfile?.valid ? 0.12 : 0.2,
                nowMs,
              });
              // Đợt cử chỉ kết thúc (khóa đã mở) → bỏ mốc span để đợt sau
              // bắt mốc mới.
              if (arb.lock === null) st.zoomAnchorSpan = 0;
              if (arb.viewportLockedOut) {
                st.viewport.reset();
                vu = {
                  state: 'idle',
                  deltaYawDeg: 0,
                  dir: null,
                  atEdge: false,
                  signalAbs: vu.signalAbs,
                };
                st.viewportRotating = false;
                st.viewportDir = null;
              }
              if (arb.zoomLockedOut) {
                st.zoom.reset();
                st.zooming = false;
              }
              // Vòng 56 (bước 0 — HUD chẩn đoán): đếm lần vào intent /
              // confirm + P_max lần thử + mã lý do chặn + trạng thái/khóa
              // hiển thị. Chỉ đếm, KHÔNG đổi ngưỡng/gain.
              const prevViewportState = st.viewportPrevState;
              if (prevViewportState === 'idle' && vu.state === 'intent') {
                st.rotateIntentCount += 1;
                st.rotatePMax = vu.signalAbs;
              }
              if (prevViewportState === 'intent' && vu.state === 'rotating') {
                st.rotateConfirmCount += 1;
              }
              if (
                (vu.state === 'intent' || vu.state === 'rotating') &&
                vu.signalAbs > st.rotatePMax
              ) {
                st.rotatePMax = vu.signalAbs;
              }
              st.viewportPrevState = vu.state;
              st.rotateState = vu.state;
              st.rotatePCurrent = vu.signalAbs;
              st.rotateLock = st.arbiter.current;
              // Mã lý do chặn (ưu tiên: cổng → mất dấu → khóa zoom →
              // freezeZ → chưa mở đủ → P thấp → máy chậm). Tay nào = theo
              // primarySide (slot A là tay xuất hiện đầu phiên); không rõ
              // phía thì dùng mã chung không ghi phía.
              let blockReason: string | null = null;
              if (vu.state !== 'rotating') {
                const sideA =
                  st.primarySide === 'Right' ? 'right' : st.primarySide === 'Left' ? 'left' : null;
                const sideB = sideA === 'right' ? 'left' : sideA === 'left' ? 'right' : null;
                const frozenA = !(resA?.trusted ?? false);
                const frozenB = !(resB?.trusted ?? false);
                const openA = lmA ? isZoomOpenPose(lmA, calibRef.current.pinchOn) : false;
                const openB = lmB ? isZoomOpenPose(lmB, calibRef.current.pinchOn) : false;
                if (!st.gateEnabled) blockReason = 'gate-closed';
                else if (viewportHandMissing) blockReason = 'lost';
                else if (st.arbiter.current === 'zoom') blockReason = 'zoom-lock';
                else if (frozenA && frozenB) blockReason = 'freeze-both';
                else if (frozenA) blockReason = sideA ? `freeze-${sideA}` : 'freeze';
                else if (frozenB) blockReason = sideB ? `freeze-${sideB}` : 'freeze';
                else if (!openA && !openB) blockReason = 'not-open-both';
                else if (!openA) blockReason = sideA ? `not-open-${sideA}` : 'not-open';
                else if (!openB) blockReason = sideB ? `not-open-${sideB}` : 'not-open';
                else if (vu.signalAbs < HAND_VIEWPORT_ROTATE_ENTER) blockReason = 'p-low';
                else if (
                  Number.isFinite(handPerfStats.inferenceMedianMs) &&
                  handPerfStats.inferenceMedianMs > HAND_TWO_HANDS_GATE_MEDIAN_MS
                )
                  blockReason = 'slow-stop';
                else if (
                  Number.isFinite(handPerfStats.inferenceMedianMs) &&
                  handPerfStats.inferenceMedianMs > HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS
                )
                  blockReason = 'slow-degraded';
              }
              st.rotateBlockReason = blockReason;
              if (vu.state === 'rotating' && vu.deltaYawDeg !== 0) {
                window.dispatchEvent(
                  new CustomEvent<HandViewportRotateDetail>('openlab:hand-viewport-rotate', {
                    detail: { deltaYawDeg: vu.deltaYawDeg },
                  }),
                );
              }
              // Lần đầu kích hoạt thành công trong phiên camera → 1 hint
              // phá ảo giác "vật đang trôi" (thiết kế §4.1).
              if (vu.state === 'rotating' && !wasViewportRotating && !st.viewportFirstHintShown) {
                st.viewportFirstHintShown = true;
                window.dispatchEvent(
                  new CustomEvent<HandToastDetail>('openlab:toast', {
                    detail: {
                      message: translate(langRef.current, 'layout.handViewportRotateFirst'),
                      tone: 'info',
                    },
                  }),
                );
              }
              // Chạm biên ±120° → 1 hint mỗi phiên xoay.
              if (vu.state === 'rotating' && vu.atEdge && !st.viewportEdgeHintShown) {
                st.viewportEdgeHintShown = true;
                window.dispatchEvent(
                  new CustomEvent<HandToastDetail>('openlab:toast', {
                    detail: {
                      message: translate(langRef.current, 'layout.handViewportRotateEdge'),
                      tone: 'info',
                    },
                  }),
                );
              }
              // Kết thúc phiên xoay → phát 'viewport-rotate-end' (viewport
              // xóa home + ẩn chip sau ~1 s); reset cờ hint biên cho phiên sau.
              if (wasViewportRotating && vu.state !== 'rotating') {
                window.dispatchEvent(new CustomEvent('openlab:hand-viewport-rotate-end'));
                st.viewportEdgeHintShown = false;
              }
              if (vu.state === 'idle') {
                st.viewportEdgeHintShown = false;
              }
            }

            // GĐ1 14/12/2026 (mục 3/6): điểm hiệu dụng fine/clutch/mất
            // dấu — tính TRƯỚC máy ý định để suppress release đúng khung
            // và điểm release/place/tracking-lost là điểm vật hiệu dụng.
            const guideLmPre =
              st.guideSlot === 'A' ? lmA : st.guideSlot === 'B' ? lmB : null;
            const guidePointRaw =
              st.guideSlot === 'A' ? pointA : st.guideSlot === 'B' ? pointB : null;
            const guidePosePre: FingerPose =
              st.guideSlot === 'A' ? poseA : st.guideSlot === 'B' ? poseB : 'other';
            const guideRatioPre =
              st.guideSlot === 'A' ? ratioA : st.guideSlot === 'B' ? ratioB : NaN;
            const precisionOut = st.precision.update({
              holding: st.holding,
              enabled: st.grabMode === 'single',
              handPoint: guidePointRaw,
              lm9y: guideLmPre?.[9]?.y ?? null,
              pinching: guideLmPre
                ? isGrabPinch(guideLmPre, calibRef.current.pinchOn)
                : false,
              openHand:
                !!guideLmPre &&
                (guidePosePre === 'open' ||
                  isZoomOpenPose(guideLmPre, calibRef.current.pinchOn) ||
                  guideRatioPre > calibRef.current.pinchOff),
              nowMs,
            });
            st.fineMode = precisionOut.fineMode;
            st.clutchActive = precisionOut.clutchActive;
            if (st.holding && precisionOut.effectivePoint) {
              st.lastEffectivePoint = precisionOut.effectivePoint;
            }
            if (precisionOut.releaseAtFrozen && st.holding) {
              // Hết trần clutch / mở tay sau mất dấu / mất dấu dài: rơi
              // thẳng vận tốc 0 tại điểm đóng băng; chốt chống cầm lại
              // ngay khi tay còn chụm (hết trần mà tay vẫn chụm ở mép).
              st.precisionLatchSlot = st.guideSlot;
              emitHandEvent({
                type: 'release',
                point: precisionOut.effectivePoint ?? { x: 0, z: 0, heightM: 0 },
                velocity: { x: 0, y: 0, z: 0 },
              });
              st.slotA.intent.reset();
              st.slotB.intent.reset();
              endHold();
            }
            // Chốt sau release đóng băng: tay còn chụm thì giữ intent
            // idle (không grab/tap lại); mở tay thì gỡ chốt.
            const latchSlotThisFrame = st.precisionLatchSlot;
            if (latchSlotThisFrame) {
              const latchLm = latchSlotThisFrame === 'A' ? lmA : lmB;
              const latchPinching = latchLm
                ? isGrabPinch(latchLm, calibRef.current.pinchOn)
                : false;
              if (latchPinching) {
                (latchSlotThisFrame === 'A' ? st.slotA : st.slotB).intent.reset();
              } else if (latchLm) {
                st.precisionLatchSlot = null;
              }
            }
            const effectiveGuidePoint =
              st.holding && precisionOut.effectivePoint
                ? precisionOut.effectivePoint
                : guidePointRaw;

            // GĐ1: máy trạng thái ý định từng tay (chụm/nắm/buông/mất tay).
            // Vòng 47: vào bằng grabPinch (P1) + kèm điểm thô cho 'grab'
            // (findNearest đánh giá 2 ứng viên — vật kệ bằng điểm đã dính,
            // vật bàn bằng điểm thô).
            // Vòng 3: lưu aim đầu ngón từng slot; đang chụm (ratio ≤
            // pinchOn) thì cập nhật pinchAimPoint liên tục — tap phát
            // lúc ngón đã mở dùng aim khung chụm cuối, release snap
            // dây dùng aim thay vì lm9.
            for (const [slotState, res, ratio] of [
              [st.slotA, resA, ratioA],
              [st.slotB, resB, ratioB],
            ] as const) {
              if (res) {
                slotState.lastAimPoint = res.aimPoint;
                if (Number.isFinite(ratio) && ratio <= calibRef.current.pinchOn) {
                  slotState.pinchAimPoint = res.aimPoint;
                }
              }
            }
            const outA = st.slotA.intent.update({
              hasHand: lm9A !== null,
              pose: poseA,
              pinchRatio: ratioA,
              grabPinch: lmA ? isGrabPinch(lmA, calibRef.current.pinchOn) : false,
              point:
                st.holding && st.guideSlot === 'A' && effectiveGuidePoint
                  ? effectiveGuidePoint
                  : pointA ?? { x: 0, z: 0, heightM: 0 },
              rawPoint: resA?.rawPoint,
              nowMs,
              calibration:
                knobActiveRef.current && st.guideSlot === 'A'
                  ? {
                      ...calibRef.current,
                      pinchOff: Math.max(
                        calibRef.current.pinchOff,
                        HAND_KNOB_RELEASE_RATIO,
                      ),
                    }
                  : calibRef.current,
              suppressRelease:
                precisionOut.suppressRelease && st.guideSlot === 'A',
            });
            const outB = st.slotB.intent.update({
              hasHand: lm9B !== null,
              pose: poseB,
              pinchRatio: ratioB,
              grabPinch: lmB ? isGrabPinch(lmB, calibRef.current.pinchOn) : false,
              point:
                st.holding && st.guideSlot === 'B' && effectiveGuidePoint
                  ? effectiveGuidePoint
                  : pointB ?? { x: 0, z: 0, heightM: 0 },
              rawPoint: resB?.rawPoint,
              nowMs,
              calibration:
                knobActiveRef.current && st.guideSlot === 'B'
                  ? {
                      ...calibRef.current,
                      pinchOff: Math.max(
                        calibRef.current.pinchOff,
                        HAND_KNOB_RELEASE_RATIO,
                      ),
                    }
                  : calibRef.current,
              suppressRelease:
                precisionOut.suppressRelease && st.guideSlot === 'B',
            });
            // GĐ3: định tuyến phát sự kiện — luật ưu tiên lộ trình §3.4:
            // đang cầm thì chỉ tay DẪN được phát, tay kia bị bỏ qua hoàn toàn
            // (tay đầu tiên thắng); 'grab' khi đang cầm thì không phát (App
            // sẽ cầm lại vật khác nếu nhận grab thứ hai); 'release'/'tap'/
            // 'tracking-lost' của tay dẫn chỉ phát khi cầm 1 tay — cầm 2
            // tay/neo giữ thì tracker giữ quyền rơi; 'place' của tay dẫn
            // luôn phát (G4: nắm tay lúc đang cầm = đặt xuống nhẹ).
            // Iron Man Ngày 4: mẫu góc lăn + verdict chỉ tay trích
            // từ landmark thô của từng slot (dấu khóa ở handKnobPoint).
            const knobSampleFor = (slot: 'A' | 'B'): HandKnobSample | undefined => {
              if (!HAND_KNOB_ENABLED) return undefined;
              const lm = slot === 'A' ? lmA : lmB;
              const side = slot === 'A' ? st.primarySide : sideB;
              if (!lm?.[0] || !lm?.[9] || !side) return undefined;
              const { rollDeg, span } = wristRollFromLandmarks(lm[0], lm[9]);
              return Number.isFinite(rollDeg) ? { rollDeg, side, span } : undefined;
            };
            const pointVerdictFor = (
              slot: 'A' | 'B',
            ): HandPointPoseVerdict | null => {
              if (!HAND_POINT_ENABLED || st.holding) return null;
              const lm = slot === 'A' ? lmA : lmB;
              if (!lm) return null;
              const pose = handPointPoseFromLandmarks(lm);
              return pose ? classifyHandPointPose(pose) : null;
            };
            const deliver = (slot: 'A' | 'B', em: HandIntentEmission) => {
              // Vòng 30b (GĐ5b, G8): 2 tay cùng chụm = xoay, không phải cầm
              // mới — máy trạng thái tay vẫn phát 'grab' sau 150 ms giữ
              // chụm, nhưng App không được cầm vật khi tay đang xoay (vật
              // xoay tại chỗ trên bàn, không nhấc lên). Đang cầm rồi thì
              // 'grab' tay 2 đã bị chặn bởi luật holding ở dưới.
              if (em.type === 'grab' && st.rotate.current !== 'idle') return;
              // GĐ1 14/12/2026 (mục 6): clutch/đóng băng suppress mọi
              // đường buông của tay dẫn; chốt sau release đóng băng
              // chặn grab/tap lại khi tay còn chụm.
              if (
                precisionOut.suppressRelease &&
                slot === st.guideSlot &&
                (em.type === 'release' || em.type === 'place' || em.type === 'tracking-lost')
              ) {
                return;
              }
              if (
                slot === latchSlotThisFrame &&
                (em.type === 'grab' || em.type === 'tap')
              ) {
                return;
              }
              if (st.holding) {
                if (slot !== st.guideSlot) return;
                if (em.type === 'grab') return;
                if (
                  (em.type === 'release' || em.type === 'tap' || em.type === 'tracking-lost') &&
                  st.grabMode !== 'single'
                ) {
                  return;
                }
              } else if (em.type === 'grab') {
                st.guideSlot = slot;
                st.holding = true;
                st.velocity.reset();
                // Vòng 51 (G6/M5h): cầm vật giữa lúc xoay KHUNG NHÌN → dừng
                // xoay ngay (giữ góc). Bổ sung cho cổng holding ở block
                // viewport (chạy trước intent machine) — deliver() là nơi
                // 'grab' được phát nên hủy ở đây là hủy trong cùng khung.
                const wasViewportRotatingForSign = st.viewportRotating;
                endViewportRotate();
                // Vòng 59 (RS-S-9, G6): xoay khung nhìn vừa bị G6 dừng vì
                // cầm vật → dấu hiệu tại vật đang cầm, giữ tới khi buông.
                if (wasViewportRotatingForSign) {
                  st.viewportBlockedSignShown = true;
                  st.viewportBlockedSignFromGrab = true;
                  window.dispatchEvent(
                    new CustomEvent('openlab:hand-viewport-rotate-blocked', {
                      detail: { blocked: true },
                    }),
                  );
                }
              }
              if (em.type === 'release') {
                // Fine/clutch: rơi thẳng tại vị trí vật, không quán tính.
                if (st.fineMode || st.clutchActive) st.velocity.reset();
                emitHandEvent({
                  type: 'release',
                  point: em.point,
                  aimPoint: (slot === 'A' ? st.slotA : st.slotB).pinchAimPoint ?? (slot === 'A' ? st.slotA : st.slotB).lastAimPoint ?? undefined,
                  velocity: st.velocity.velocity(),
                });
                endHold();
              } else if (em.type === 'grab') {
                emitHandEvent({
                  type: 'grab',
                  point: em.point,
                  rawPoint: em.rawPoint,
                  aimPoint: slot === 'A' ? resA?.aimPoint : resB?.aimPoint,
                  knob: knobSampleFor(slot),
                });
              } else if (em.type === 'place') {
                emitHandEvent({ type: 'place', point: em.point, aimPoint: (slot === 'A' ? st.slotA : st.slotB).lastAimPoint ?? undefined });
                endHold();
              } else if (em.type === 'tap') {
                emitHandEvent({ type: 'tap', point: em.point, aimPoint: (slot === 'A' ? st.slotA : st.slotB).pinchAimPoint ?? (slot === 'A' ? resA?.aimPoint : resB?.aimPoint) });
              } else if (em.type === 'tracking-lost') {
                emitHandEvent({ type: 'tracking-lost', point: em.point });
                endHold();
              }
            };
            for (const em of outA.emits) deliver('A', em);
            for (const em of outB.emits) deliver('B', em);

            // GĐ3 (G9): tracker cầm 2 tay — tay dẫn = tay đã cầm (guideSlot),
            // tay neo = tay còn lại. Chưa cầm thì neo là tay đang nắm (nếu có).
            const anchorSlot: 'A' | 'B' | null = st.holding
              ? st.guideSlot === 'A'
                ? 'B'
                : 'A'
              : poseA === 'fist'
                ? 'A'
                : poseB === 'fist'
                  ? 'B'
                  : null;
            // Vòng 51: nới guidePinching sang isGrabPinch (P1) như cả cổng
            // cầm 2 tay — chụm thật (ngón cuộn, classify 'other') vẫn giữ
            // vật trong chế độ 2 tay thay vì làm rơi; nắm đấm vẫn loại.
            // guidePose không còn dùng sau khi nới nên bỏ luôn (anchorPose
            // vẫn dùng cho anchorFisted).
            const guideLm = st.guideSlot === 'A' ? lmA : st.guideSlot === 'B' ? lmB : null;
            const guidePresent = st.guideSlot === 'A' ? lm9A !== null : st.guideSlot === 'B' ? lm9B !== null : false;
            const anchorPose = anchorSlot === 'A' ? poseA : anchorSlot === 'B' ? poseB : 'other';
            const anchorPresent = anchorSlot === 'A' ? lm9A !== null : anchorSlot === 'B' ? lm9B !== null : false;
            const tr = st.grab2.update({
              holding: st.holding,
              guidePinching: guideLm ? isGrabPinch(guideLm, calibRef.current.pinchOn) : false,
              guidePresent,
              anchorPresent,
              anchorFisted: anchorPose === 'fist',
              nowMs,
            });
            st.grabMode = tr.mode;
            if (tr.drop) {
              const p =
                st.lastEffectivePoint ??
                (st.guideSlot === 'A' ? pointA : st.guideSlot === 'B' ? pointB : null) ??
                (anchorSlot === 'A' ? pointA : anchorSlot === 'B' ? pointB : null) ??
                { x: 0, z: 0, heightM: 0 };
              emitHandEvent({ type: 'release', point: p, velocity: { x: 0, y: 0, z: 0 } });
              endHold();
            }

            // Chốt cuối buông vật (12/12/2026, user 05:23: buông tay vật
            // vẫn lệch/lơ lửng): đứng ngoài máy ý định + tracker 2 tay —
            // tay dẫn mở pose bền ~100 ms hoặc hết pose cầm tích lũy
            // 300 ms thì phát 'release' vận tốc 0 tại điểm tay dẫn, vật
            // rơi thẳng đứng tại XZ buông. Phủ pinch/fist/anchor-hold/
            // two-hand/shelf-fetch: anchor tay kia nắm cũng không giữ nữa
            // khi tay dẫn đã mở (đúng yêu cầu rớt ngay vị trí buông).
            if (st.holding) {
              const guidePose: FingerPose =
                st.guideSlot === 'A' ? poseA : st.guideSlot === 'B' ? poseB : 'other';
              const failsafeDrop = st.releaseFailsafe.update({
                holding: true,
                openHand:
                  !!guideLm && (guidePose === 'open' || isZoomOpenPose(guideLm, calibRef.current.pinchOn)),
                grabPose:
                  !!guideLm && (isGrabPinch(guideLm, calibRef.current.pinchOn) || guidePose === 'fist'),
                nowMs,
                // GĐ1 14/12/2026 (mục 6): suppress có điều kiện trong
                // clutch/mất dấu ngắn (trần 15 s/mất dấu dài ở controller).
                // Iron Man Ngày 4: đang vặn núm mà tỉ lệ chụm chưa
                // vượt ngưỡng buông nới 0,55 thì chưa phải mở tay thật.
                suppress:
                  precisionOut.suppressRelease ||
                  (knobActiveRef.current &&
                    (st.guideSlot === 'A' ? ratioA : ratioB) <=
                      HAND_KNOB_RELEASE_RATIO),
              });
              if (failsafeDrop) {
                const p =
                  st.lastEffectivePoint ??
                  (st.guideSlot === 'A' ? pointA : st.guideSlot === 'B' ? pointB : null) ??
                  (st.guideSlot === 'A' ? st.slotA.lastPoint : st.slotB.lastPoint) ??
                  { x: 0, z: 0, heightM: 0 };
                emitHandEvent({ type: 'release', point: p, velocity: { x: 0, y: 0, z: 0 } });
                st.slotA.intent.reset();
                st.slotB.intent.reset();
                endHold();
              }
            } else {
              st.releaseFailsafe.update({
                holding: false,
                openHand: false,
                grabPose: false,
                nowMs,
              });
            }

            // 12/12/2026 — tín hiệu cầm chặt cho lưới an toàn App + số
            // liệu chẩn đoán: tay dẫn còn chụm cầm thật hoặc nắm đấm thì
            // vật được miễn quét; hết chặt liên tục ≥500 ms lưới ép rơi.
            {
              const guidePoseNow: FingerPose =
                st.guideSlot === 'A' ? poseA : st.guideSlot === 'B' ? poseB : 'other';
              const tightGrip =
                st.holding &&
                ((!!guideLm &&
                  (isGrabPinch(guideLm, calibRef.current.pinchOn) || guidePoseNow === 'fist')) ||
                  // Clutch/đóng băng: khớp giữ vàng, lưới an toàn miễn
                  // quét có trần (15 s / mất dấu dài controller thả).
                  precisionOut.tightGrip);
              window.dispatchEvent(
                new CustomEvent('openlab:hand-grip-state', { detail: { tightGrip } }),
              );
              const diag = handDiagPanelRef.current;
              diag.holding = st.holding;
              diag.grabMode = st.grabMode;
              diag.guideSlot = st.guideSlot;
              diag.poseA = poseA;
              diag.poseB = poseB;
              diag.ratioA = ratioA;
              diag.ratioB = ratioB;
              diag.tightGrip = tightGrip;
            }

            // Vận tốc tay theo điểm tay DẪN khi đang cầm, tay chính khi chưa cầm.
            const guidePoint = st.holding
              ? effectiveGuidePoint
              : st.guideSlot === 'A'
                ? pointA
                : st.guideSlot === 'B'
                  ? pointB
                  : null;
            const movePoint = st.holding ? guidePoint : pointA ?? pointB;
            if (movePoint) {
              st.velocity.add(movePoint, nowMs);
              const moveSlot: 'A' | 'B' = st.holding
                ? st.guideSlot === 'B'
                  ? 'B'
                  : 'A'
                : pointA
                  ? 'A'
                  : 'B';
              emitHandEvent({
                type: 'move',
                point: movePoint,
                aimPoint: moveSlot === 'A' ? resA?.aimPoint : resB?.aimPoint,
                knob: knobSampleFor(moveSlot),
                pointPose: pointVerdictFor(moveSlot),
              });
            }
            const isHolding = st.holding;
            if (isHolding !== st.lastGrabbing) {
              st.lastGrabbing = isHolding;
              setGrabbing(isHolding);
            }
            // Vòng 46 (cảnh báo mép khung): tay gần mép ảnh thì viền video
            // chuyển vàng (dấu cảnh báo sớm); tay quay vào giữa thì hết.
            // Chỉ đổi state khi trạng thái đổi (tránh setState mỗi khung).
            const nearEdge = isHandNearFrameEdge(lm9A) || isHandNearFrameEdge(lm9B);
            if (nearEdge !== frameEdgeRef.current) {
              frameEdgeRef.current = nearEdge;
              setFrameEdge(nearEdge);
            }
            // Chỉ setStatus khi chuỗi đổi (tránh setState mỗi khung hình).
            // Ưu tiên: cầm 2 tay > neo giữ > đang xoay VẬT > đang xoay
            // KHUNG NHÌN (Vòng 51) > đang zoom > đang cầm > lơ lửng.
            const nextStatus =
              isHolding && st.clutchActive
                ? langRef.current === 'vi'
                  ? 'Nghỉ tay — vật đứng yên, chụm lại giữa khung để cầm tiếp'
                  : 'Resting (clutch) — object frozen, pinch again mid-frame to resume'
                : isHolding && st.fineMode
                  ? langRef.current === 'vi'
                    ? 'Đặt chính xác — di chuyển tay chậm để đặt tinh'
                    : 'Fine placement — move slowly for precise placement'
                  : translate(
                      langRef.current,
                      isHolding && st.grabMode === 'two-hand'
                ? 'layout.handTwoHandGrab'
                : isHolding && st.grabMode === 'anchor-hold'
                  ? 'layout.handAnchor'
                  : st.rotating
                    ? 'layout.handRotating'
                    : st.viewportRotating && st.viewportDir === 'right'
                      ? 'layout.handViewportRotatingRight'
                      : st.viewportRotating && st.viewportDir === 'left'
                        ? 'layout.handViewportRotatingLeft'
                        : st.zooming
                          ? 'layout.handZooming'
                            : isHolding
                              ? 'layout.handHolding'
                              : 'layout.handHover',
                    );
            if (nextStatus !== st.lastStatus) {
              st.lastStatus = nextStatus;
              setStatus(nextStatus);
            }
            // GĐ1 (§2.9): tầng trực quan theo khung hình — dispatch vị trí
            // tay đã lọc + landmark để viewport vẽ tay ảo/bóng đáp/dẫn vật.
            // GĐ3: thêm tay 2 + heldPoint (điểm tay dẫn) để viewport dẫn
            // đúng vật đang cầm (tay dẫn có thể là tay 2).
            const grabbingA =
              isHolding && (st.guideSlot === 'A' || st.grabMode !== 'single');
            const grabbingB =
              isHolding && (st.guideSlot === 'B' || st.grabMode !== 'single');
            window.dispatchEvent(
              new CustomEvent<HandCursorDetail>('openlab:hand-cursor', {
                detail: {
                  point: pointA,
                  grabbing: grabbingA,
                  // Vòng 47: màu cam khi chụm CẦM THẬT (isGrabPinch, P1) —
                  // đồng bộ với lối vào máy ý định (pose 'pinch' cũ loại
                  // chụm thật nên tay không cam khi chụm — xem doc V47).
                  pinching: lmA ? isGrabPinch(lmA, calibRef.current.pinchOn) : false,
                  landmarks: lmA,
                  spreadScale: resA?.spreadScale ?? 1,
                  frameAtMs: nowMs,
                  point2: pointB,
                  grabbing2: grabbingB,
                  pinching2: lmB ? isGrabPinch(lmB, calibRef.current.pinchOn) : false,
                  landmarks2: lmB,
                  spreadScale2: resB?.spreadScale ?? 1,
                  heldPoint: isHolding ? guidePoint : null,
                  aimPoint: resA?.aimPoint ?? resB?.aimPoint ?? null,
                  fineMode: st.fineMode,
                  clutchActive: st.clutchActive,
                },
              }),
            );
            // GĐ3: tay neo (để vẽ màu cam trên canvas) = tay còn lại khi
            // đang cầm 2 tay/neo giữ; không thì null.
            const anchorSide: HandSide | null =
              isHolding && st.grabMode !== 'single' && st.primarySide !== null
                ? st.guideSlot === 'A'
                  ? st.primarySide === 'Left'
                    ? 'Right'
                    : 'Left'
                  : st.primarySide
                : null;
            drawThrottled(
              lmA && pointA ? { landmarks: lmA, point: pointA } : null,
              lmB && pointB ? { landmarks: lmB, point: pointB } : null,
              anchorSide,
            );
            // Vòng 56 (bước 0 — HUD chẩn đoán): refresh chip xoay khung
            // nhìn + mirror vào kho handPerfStats mỗi khung.
            updateRotateDiagHud();
          },
          (msg) => {
            if (!cancelled) onError(translate(langRef.current, msg));
          },
          // Vòng 16 §6 (HAND-02): máy yếu phải hạ cấp — hiện ở dòng trạng
          // thái của panel (không phải lỗi nên không đi qua onError).
          // GĐ4 (thắng 6): setStatus chỉ khi chuỗi đổi (như mọi chỗ khác
          // trong panel — trước đây callback này gọi trực tiếp, mỗi lần hạ
          // cấp chỉ 1 lần nên không lộ, nhưng nấc cuối gọi thêm 1 lần nữa
          // nên khóa lại cho đúng luật). Nấc cuối (kind 'ultra') hiện thêm
          // toast "máy yếu" qua 'openlab:toast' (App đẩy vào hàng đợi Z2).
          (kind) => {
            if (cancelled) return;
            const text = translate(
              langRef.current,
              kind === 'ultra' ? 'layout.handWeakMachine' : 'layout.handDegradedCpu',
            );
            if (text !== st.lastStatus) {
              st.lastStatus = text;
              setStatus(text);
            }
            if (kind === 'ultra') {
              window.dispatchEvent(
                new CustomEvent<HandToastDetail>('openlab:toast', {
                  detail: {
                    message: translate(langRef.current, 'layout.handWeakMachine'),
                    tone: 'warning',
                  },
                }),
              );
            }
          },
          // GĐ3: cổng hiệu năng 2 tay — bật khi median < 60 ms trong 5 s.
          // Đang cầm vật thì hoãn tới lúc buông (chuyển 1↔2 tay chỉ khi
          // không cầm); máy yếu lại thì ép về 1 tay ngay.
          // Vòng 50 (P6): ghi lại trạng thái cổng cho toast cổng đóng.
          (enabled) => {
            if (cancelled) return;
            st.gateEnabled = enabled;
            if (enabled) {
              if (st.holding) {
                st.pendingTwoHands = true;
                return;
              }
              applyTwoHands(true);
            } else {
              st.pendingTwoHands = false;
              applyTwoHands(false);
            }
          },
        ).then(() => {
          // GĐ4 (thắng 7): báo camera đã bật để App/viewport tự thu gọn
          // panel mạng nơ-ron + thẻ chỉ dẫn (tiền lệ Vòng 19: mở panel
          // Neural thì guide thành pill — một cột chỉ một panel mở rộng).
          if (!cancelled) {
            window.dispatchEvent(
              new CustomEvent<HandCameraStateDetail>('openlab:hand-camera-state', {
                detail: { on: true },
              }),
            );
          }
        });
      })
      .catch(() => {
        if (!cancelled) onError(translate(langRef.current, 'layout.handModelLoadFailed'));
      });

    return () => {
      cancelled = true;
      // Iron Man 21/12 (Ngày 1): chốt thời gian phiên baseline khi tắt
      // camera (số tổng hợp giữ lại để xuất sau khi tắt).
      stopHandBaselineSession(performance.now());
      // Vòng 50 (P6): tắt camera/unmount → reset cờ cổng để phiên sau đo lại.
      // Vòng 51: reset luôn cờ hint xoay khung nhìn.
      stateRef.current.gateEnabled = false;
      stateRef.current.cameraStartedAtMs = 0;
      stateRef.current.sawTwoHands = false;
      stateRef.current.gateToastShown = false;
      stateRef.current.viewportFirstHintShown = false;
      stateRef.current.viewportEdgeHintShown = false;
      stateRef.current.viewportSlowHintShown = false;
      stateRef.current.viewportSlowStopHintShown = false;
      // V56-fix (đòn 2): tắt camera → bỏ hồ sơ/mẫu (chỉ sống trong phiên).
      stateRef.current.handProfile = null;
      stateRef.current.profileSamplesLeft = [];
      stateRef.current.profileSamplesRight = [];
      stateRef.current.profileCollecting = false;
      stateRef.current.profileStartMs = 0;
      stateRef.current.profileFrameCount = 0;
      stateRef.current.zoomAnchorSpan = 0;
      stateRef.current.zoomPrevState = 'idle';
      // Vòng 56 (bước 0 — HUD chẩn đoán): tắt camera → reset bộ đếm + P_max
      // + lý do chặn để phiên sau đo lại từ đầu.
      stateRef.current.viewportPrevState = 'idle';
      stateRef.current.rotateState = 'idle';
      stateRef.current.rotatePCurrent = NaN;
      stateRef.current.rotatePMax = NaN;
      stateRef.current.rotateLock = null;
      stateRef.current.rotateBlockReason = null;
      stateRef.current.rotateIntentCount = 0;
      stateRef.current.rotateConfirmCount = 0;
      stateRef.current.rotateKillCount = 0;
      stateRef.current.rotateSlowFrames = 0;
      // GĐ4 (thắng 7): báo camera đã tắt để viewport mở lại thẻ chỉ dẫn
      // theo lựa chọn tay (guideForceCollapsed hết hiệu lực) và App biết.
      window.dispatchEvent(
        new CustomEvent<HandCameraStateDetail>('openlab:hand-camera-state', {
          detail: { on: false },
        }),
      );
      // Vòng 30b (GĐ5b, G8): đang xoay mà tắt camera/unmount → kết thúc
      // xoay (commit góc cuối) TRƯỚC khi buông nhẹ vật đang cầm, để vật
      // rơi với đúng góc vừa xoay.
      if (stateRef.current.rotate.current !== 'idle') {
        stateRef.current.rotate.reset();
        stateRef.current.rotating = false;
        onHandEventRef.current({ type: 'rotate-end' });
      }
      // Vòng 51: đang xoay KHUNG NHÌN mà tắt camera/unmount → kết thúc
      // phiên (giữ góc) để viewport xóa home + ẩn chip; khóa chéo cũng reset.
      if (stateRef.current.viewport.current !== 'idle') {
        stateRef.current.viewport.reset();
        stateRef.current.viewportRotating = false;
        stateRef.current.viewportDir = null;
        stateRef.current.arbiter.reset();
        window.dispatchEvent(new CustomEvent('openlab:hand-viewport-rotate-end'));
      } else {
        stateRef.current.arbiter.reset();
      }
      // Vòng 59 (RS-S-9, G6): tắt camera/unmount → ẩn dấu hiệu chặn.
      if (stateRef.current.viewportBlockedSignShown) {
        stateRef.current.viewportBlockedSignShown = false;
        stateRef.current.viewportBlockedSignFromGrab = false;
        window.dispatchEvent(
          new CustomEvent('openlab:hand-viewport-rotate-blocked', {
            detail: { blocked: false },
          }),
        );
      }
      // GĐ1 (§2.7): tắt camera / unmount giữa lúc cầm → buông nhẹ trước
      // khi dừng track (không để vật lơ lửng). GĐ3: kiểm cả 2 máy trạng thái.
      // 12/12/2026 (rà đường buông): 'lost' (mất tay < grace 300 ms rồi tắt
      // camera) và anchor-hold (tay dẫn đã buông → intent 'hover', tay neo
      // nắm giữ vật, holding vẫn true) trước đây không phát tracking-lost
      // → App giữ grab + viewport giữ handHeld, vật treo vĩnh viễn. Điều
      // kiện đúng là holding, intent chỉ là dự phòng khi holding lệch.
      const intentStateA = stateRef.current.slotA.intent.current;
      const intentStateB = stateRef.current.slotB.intent.current;
      if (
        stateRef.current.holding ||
        intentStateA === 'dragging' ||
        intentStateA === 'grab-intent' ||
        intentStateA === 'lost' ||
        intentStateB === 'dragging' ||
        intentStateB === 'grab-intent' ||
        intentStateB === 'lost'
      ) {
        const p =
          stateRef.current.lastEffectivePoint ??
          (stateRef.current.guideSlot === 'B'
            ? stateRef.current.slotB.lastPoint
            : stateRef.current.slotA.lastPoint) ??
          stateRef.current.slotA.lastPoint ??
          stateRef.current.slotB.lastPoint ?? { x: 0, z: 0, heightM: 0 };
        onHandEventRef.current({ type: 'tracking-lost', point: p });
        window.dispatchEvent(
          new CustomEvent<HandCursorDetail>('openlab:hand-cursor', {
            detail: {
              point: null,
              grabbing: false,
              pinching: false,
              landmarks: null,
              frameAtMs: performance.now(),
              point2: null,
              grabbing2: false,
              pinching2: false,
              landmarks2: null,
              heldPoint: null,
              fineMode: false,
              clutchActive: false,
            },
          }),
        );
      }
      controller.stop();
    };
    // Chỉ chạy 1 lần khi panel được gắn vào; onHandEvent/onError ổn định từ App.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // GĐ2: bắt đầu hiệu chuẩn tay — thu 15 mẫu cỡ tay (~0,5 s ở 30 fps)
  // trong lúc tay ổn định; bấm lại nút thì s_ref mới thay số cũ ngay.
  // Nút chỉ bấm được khi thấy tay (đang thu mẫu hoặc chưa thấy tay thì khóa).
  // Vòng 49 (NCKH #3 §5.2): đã hiệu chuẩn 2 điểm rồi mà bấm lại → làm lại
  // từ bước 1 (xóa depthCal + mốc gần). Bước 2 (đã lưu mốc gần) thì bấm để
  // thu mốc xa; bấm lại sau khi xong bước 2 thì hiệu chuẩn lại từ đầu.
  const startCalibration = () => {
    const st = stateRef.current;
    if (st.calib.active || !handSeenRef.current) return;
    if (st.depthCal != null) {
      st.depthCal = null;
      st.calib.sNear = null;
      st.calib.step = 1;
      setCalibStep(1);
    }
    st.calib.active = true;
    st.calib.samples = [];
    setCalibrating(true);
    const s = translate(langRef.current, 'layout.handCalibrating');
    if (s !== st.lastCalibLine) {
      st.lastCalibLine = s;
      setCalibLine(s);
    }
  };

  // V56-fix (đòn 2): đo lại hồ sơ tay — xóa mẫu, thu từ đầu (hồ sơ cũ giữ
  // nguyên cho tới khi hồ sơ mới valid thay thế). Không đổi luồng hiệu
  // chuẩn 2 điểm V49 ở trên — hai thao tác độc lập.
  const startHandProfile = () => {
    const st = stateRef.current;
    if (!handSeenRef.current) return;
    st.profileSamplesLeft = [];
    st.profileSamplesRight = [];
    st.profileCollecting = true;
    st.profileStartMs = 0;
    st.profileFrameCount = 0;
    const s = translate(langRef.current, 'layout.handProfileCollecting');
    st.profileLineShown = s;
    setProfileLine(s);
  };

  // GĐ1 14/12/2026 (mục 7): hiệu chuẩn cá nhân rút gọn — xòe giữ yên
  // ở vị trí tự nhiên (cỡ tay + sáng + jitter) rồi chụm–mở 3 lần
  // (pinch cá nhân). Bỏ qua được; lưu sessionStorage cùng vòng đời
  // đồng ý camera; đặt lại xóa bản ghi và về mặc định.
  const startPersonalCalibration = () => {
    if (!handSeenRef.current || stateRef.current.holding) return;
    personalCollectorRef.current.start(performance.now());
    personalPhaseShownRef.current = 'open';
    setPersonalPhase('open');
    setPersonalLine(
      langRef.current === 'vi'
        ? 'Hiệu chuẩn cá nhân: xòe tay giữ yên ở vị trí tự nhiên…'
        : 'Personal calibration: hold your hand open and still naturally…',
    );
  };
  const skipPersonalCalibration = () => {
    personalCollectorRef.current.reset();
    personalPhaseShownRef.current = 'idle';
    setPersonalPhase('idle');
    setPersonalSkipped(true);
    try {
      saveHandCalibrationSkipped(window.sessionStorage);
    } catch {
      // Storage lỗi: bỏ qua chỉ trong phiên panel này.
    }
    setPersonalLine(
      langRef.current === 'vi'
        ? 'Đã bỏ qua hiệu chuẩn cá nhân — dùng ngưỡng mặc định'
        : 'Personal calibration skipped — using default thresholds',
    );
  };
  const resetPersonalCalibration = () => {
    personalCollectorRef.current.reset();
    personalPhaseShownRef.current = 'idle';
    setPersonalPhase('idle');
    setPersonalCalib(null);
    setPersonalSkipped(false);
    calibRef.current = DEFAULT_HAND_PINCH_CALIBRATION;
    personalSizeRatioRef.current = null;
    try {
      clearHandPersonalCalibration(window.sessionStorage);
    } catch {
      // Bỏ qua lỗi storage.
    }
    setPersonalLine(
      langRef.current === 'vi'
        ? 'Đã đặt lại hiệu chuẩn cá nhân về mặc định'
        : 'Personal calibration reset to defaults',
    );
  };

  // Vòng 53: lớp phủ con trỏ-tay→DOM — chip "Về bàn" + vòng tròn tím +
  // vòng tiến trình dwell. Render trong cả 2 dạng panel (thu gọn/đầy đủ);
  // vị trí con trỏ/vòng dwell cập nhật trực tiếp qua ref (không qua React
  // state mỗi khung), còn hiện/ẩn do state cursorMode quản lý.
  // Làn B 11/12/2026: lớp con trỏ PHẢI portal ra document.body. Trước đây
  // nó nằm trong panel camera (fixed z-50 = stacking context riêng) nên
  // chấm z-100 cũ vẫn bị mọi modal z-50 render sau panel che mất — tay
  // không thấy con trỏ khi hộp thoại bật. Portal + z-[200] nổi trên cả
  // modal z-[120] (lưu/danh sách dự án, xác nhận reset). Chấm
  // pointer-events-none nên elementFromPoint vẫn thấy nút bên dưới.
  const cursorOverlay = createPortal(
    <>
      {cursorMode && (
        <button
          type="button"
          data-hand-clickable="cursor-exit"
          onClick={exitCursorMode}
          aria-label={t('layout.handCursorExit')}
          title={t('layout.handCursorChip')}
          className="fixed left-1/2 top-3 z-[200] -translate-x-1/2 cursor-pointer rounded-full bg-[#7C3AED] px-4 py-2 text-[13px] font-bold text-white shadow-lg"
        >
          {t('layout.handCursorChip')} · {t('layout.handCursorExit')}
        </button>
      )}
      <div
        ref={cursorDotRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[200]"
        style={{ display: cursorMode ? 'block' : 'none' }}
      >
        <svg width="44" height="44" viewBox="0 0 44 44" className="block">
          <circle cx="22" cy="22" r="18" fill="rgba(167,139,250,0.15)" stroke="#A78BFA" strokeWidth="2" />
          <circle
            ref={cursorArcRef}
            cx="22"
            cy="22"
            r="18"
            fill="none"
            stroke="#7C3AED"
            strokeWidth="3"
            strokeDasharray={2 * Math.PI * 18}
            strokeDashoffset={2 * Math.PI * 18}
            strokeLinecap="round"
            transform="rotate(-90 22 22)"
          />
          <circle cx="22" cy="22" r="4" fill="#A78BFA" />
        </svg>
        <span
          ref={cursorLabelRef}
          className="absolute left-[48px] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[#7C3AED]/90 px-2 py-0.5 text-[11px] font-bold text-white"
        />
      </div>
    </>,
    document.body,
  );

  // Vòng 19 (§6.4): mini preview 144×108 px khi thu gọn (11/12/2026,
  // lệnh user: cạnh dài gấp rưỡi 96×72, vẫn khung-only sát đáy phải) — video + canvas vẫn
  // gắn (nhận diện tiếp tục chạy), chỉ nhỏ lại; toast không còn đè lên nữa
  // vì toast đã dời lên hàng đợi Z2.
  if (minimized) {
    // 11/12/2026 (lệnh user): chỉ giữ khung chứa camera, đưa sát xuống đáy
    // màn hình — không nền panel, không che không gian mô phỏng.
    return (
      <div
        className={`fixed bottom-1 right-2 w-[144px]${
          // Làn B 11/12/2026: chế độ con trỏ → panel nổi trên modal
          // (z-[130] > z-[120]) để thấy tay khi hộp thoại bật; thân panel
          // pointer-events-none để không chắn chuột/tay bấm nút modal phía
          // sau, riêng nút trong panel vẫn bấm được.
          cursorMode
            ? ' z-[130] pointer-events-none [&_button]:pointer-events-auto ring-2 ring-purple-400 rounded-[6px]'
            : ' z-50'
        }`}
        role="region"
        aria-label={t('layout.cameraMini')}
      >
        {cursorOverlay}
        {handDiagEnabled && (
          <div
            ref={handDiagRef}
            aria-hidden="true"
            className="pointer-events-none absolute bottom-full right-0 mb-1 w-[300px] whitespace-pre-line rounded-md bg-black/80 px-2 py-1 font-mono text-[10px] leading-snug text-amber-200"
          >
            {t('layout.handDiagWaiting')}
          </div>
        )}
        {/* Vòng 46: viền video đổi màu theo vị trí tay — vàng khi tay gần
            mép khung (cảnh báo sớm), đỏ khi tay đã ra khỏi khung. */}
        <div
          className={`relative overflow-hidden rounded-[6px] bg-black ${
            frameOut ? 'ring-2 ring-red-400' : frameEdge ? 'ring-2 ring-amber-400' : ''
          }`}
        >
          <video ref={videoRef} className="block h-[108px] w-full -scale-x-100 object-cover" muted playsInline />
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" />
          <span
            className={`absolute left-1 top-1 w-2 h-2 rounded-full ${
              grabbing ? 'bg-[#F5C542]' : handSeen ? 'bg-emerald-400' : 'bg-slate-500'
            }`}
          />
          {grabbing && (
            <span className="absolute right-1 top-1 rounded-full bg-[#F5C542] px-1 py-0 text-[9px] font-bold text-black">
              {t('layout.cameraGrabbingShort')}
            </span>
          )}
          {twoHands && (
            <span className="absolute bottom-1 left-1 rounded-full bg-sky-500/90 px-1 py-0 text-[9px] font-bold text-white">
              {t('layout.handTwoHandsBadge')}
            </span>
          )}
          <button
            type="button"
            data-hand-clickable="camera-expand"
            onClick={() =>
              setMinimized(updateAnnotationPrefs({ cameraMinimized: false }).cameraMinimized)
            }
            aria-label={t('layout.cameraExpand')}
            title={t('layout.cameraExpand')}
            className="absolute bottom-0.5 right-0.5 rounded bg-black/55 hover:bg-black/75 text-[10px] font-bold text-emerald-200 px-1 py-0 cursor-pointer"
          >
            ⤢
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed bottom-1 right-2 w-[280px] rounded-[12px] border border-[#48D6A0]/40 bg-[#0B1930]/95 p-2 shadow-[0_0_20px_rgba(72,214,160,0.25)]${
        // Làn B 11/12/2026: như bản thu gọn — nổi trên modal khi ở chế độ
        // con trỏ, thân panel xuyên chuột/tay, nút trong panel vẫn bấm được.
        cursorMode
          ? ' z-[130] pointer-events-none [&_button]:pointer-events-auto ring-2 ring-purple-400'
          : ' z-50'
      }`}
      role="region"
      aria-label={t('layout.handCameraRegion')}
    >
      {cursorOverlay}
      <div className="flex items-center justify-between gap-2 pb-1.5">
        <span className="text-[12px] font-bold text-emerald-200">{t('layout.cameraTitle')}</span>
        <button
          type="button"
          data-hand-clickable="camera-minimize"
          onClick={() =>
            setMinimized(updateAnnotationPrefs({ cameraMinimized: true }).cameraMinimized)
          }
          aria-label={t('layout.minimize')}
          title={t('layout.minimize')}
          className="px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-bold cursor-pointer"
        >
          —
        </button>
      </div>
      {/* Vòng 46: viền video đổi màu theo vị trí tay — vàng khi tay gần
          mép khung (cảnh báo sớm), đỏ khi tay đã ra khỏi khung. */}
      <div
        className={`relative overflow-hidden rounded-[8px] bg-black ${
          frameOut ? 'ring-2 ring-red-400' : frameEdge ? 'ring-2 ring-amber-400' : ''
        }`}
      >
        <video ref={videoRef} className="block h-[180px] w-full -scale-x-100 object-cover" muted playsInline />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" />
        {grabbing && (
          <span className="absolute left-2 top-2 rounded-full bg-[#F5C542] px-2 py-0.5 text-[11px] font-bold text-black">
            {t('layout.cameraGrabbingShort')}
          </span>
        )}
        {twoHands && (
          <span className="absolute right-2 top-2 rounded-full bg-sky-500/90 px-2 py-0.5 text-[11px] font-bold text-white">
            {t('layout.handTwoHandsBadge')}
          </span>
        )}
      </div>
      <p
        role="status"
        aria-live="polite"
        className="mt-2 text-[12px] leading-snug text-[#A8BCD5]"
      >
        {cursorMode ? t('layout.handCursorMode') : status}
      </p>
      {modelSource && <p className="text-[11px] text-[#94A3B8]">{modelSource}</p>}
      {/* GĐ2: hiệu chuẩn tay — nút một chạm + dòng trạng thái/gợi ý. Chưa hiệu
          chuẩn thì hiện gợi ý (chức năng vẫn chạy bằng s_ref mặc định). */}
      <div className="mt-2 flex items-center gap-2">
        <button data-hand-clickable="camera-calibrate"
          type="button"
          onClick={startCalibration}
          disabled={calibrating || !handSeen}
          aria-label={t('layout.handCalibrate')}
          title={t('layout.handCalibrate')}
          className="shrink-0 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold text-emerald-200 px-2 py-1 cursor-pointer"
        >
          {t(calibStep === 1 ? 'layout.handCalibStep1' : 'layout.handCalibStep2')}
        </button>
        {/* V56-fix (đòn 2): đo lại hồ sơ tay 3 giây (độc lập hiệu chuẩn 2 điểm). */}
        <button data-hand-clickable="camera-profile"
          type="button"
          onClick={startHandProfile}
          disabled={!handSeen}
          aria-label={t('layout.handProfileButton')}
          title={t('layout.handProfileButton')}
          className="shrink-0 rounded-md bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold text-sky-200 px-2 py-1 cursor-pointer"
        >
          {t('layout.handProfileButton')}
        </button>
        {/* Vòng 53: vào chế độ con trỏ bằng nút DOM (đường vào thứ hai cho
            người dùng chuột); đang cầm vật thì khóa (không mang vật sang
            chế độ con trỏ). */}
        <button data-hand-clickable="cursor-enter"
          type="button"
          onClick={enterCursorMode}
          disabled={grabbing}
          aria-label={t('layout.handCursorEnter')}
          title={t('layout.handCursorEnterHint')}
          className="shrink-0 rounded-md bg-violet-500/20 hover:bg-violet-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold text-violet-200 px-2 py-1 cursor-pointer"
        >
          {t('layout.handCursorEnter')}
        </button>
        <span className="text-[11px] leading-snug text-[#94A3B8]">
          {calibLine ?? t('layout.handCalibHint')}
        </span>
      </div>
      {profileLine && (
        <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">{profileLine}</p>
      )}
      {/* GĐ1 14/12/2026 (mục 7): hiệu chuẩn cá nhân + bỏ qua/đặt lại. */}
      <div className="mt-2 flex items-center gap-2">
        <button
          data-hand-clickable="camera-personal-calibrate"
          type="button"
          onClick={startPersonalCalibration}
          disabled={!handSeen || grabbing || personalPhase !== 'idle'}
          className="shrink-0 rounded-md bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold text-amber-200 px-2 py-1 cursor-pointer"
        >
          {lang === 'vi' ? 'Hiệu chuẩn cá nhân' : 'Personal calibration'}
        </button>
        {personalPhase !== 'idle' || (!personalCalib && !personalSkipped) ? (
          <button
            data-hand-clickable="camera-personal-skip"
            type="button"
            onClick={skipPersonalCalibration}
            className="shrink-0 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200 px-2 py-1 cursor-pointer"
          >
            {lang === 'vi' ? 'Bỏ qua' : 'Skip'}
          </button>
        ) : (
          <button
            data-hand-clickable="camera-personal-reset"
            type="button"
            onClick={resetPersonalCalibration}
            className="shrink-0 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200 px-2 py-1 cursor-pointer"
          >
            {lang === 'vi' ? 'Đặt lại' : 'Reset'}
          </button>
        )}
        <span className="text-[11px] leading-snug text-[#94A3B8]">
          {personalLine ??
            (personalCalib
              ? lang === 'vi'
                ? `Cá nhân: chụm ${personalCalib.pinchOn.toFixed(2)}, giữ ${personalCalib.holdMs} ms`
                : `Personal: pinch ${personalCalib.pinchOn.toFixed(2)}, hold ${personalCalib.holdMs} ms`
              : personalSkipped
                ? lang === 'vi'
                  ? 'Đã bỏ qua — ngưỡng mặc định'
                  : 'Skipped — default thresholds'
                : lang === 'vi'
                  ? 'Xòe giữ yên rồi chụm–mở 3 lần (bỏ qua được)'
                  : 'Hold open still, then pinch 3 times (skippable)')}
        </span>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">
        {t('layout.handGuideLong')}
      </p>
      <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">
        {twoHands ? t('layout.handTwoHandsOn') : t('layout.handOneHandOnly')}
      </p>
      {/* Vòng 56 (bước 0 — HUD chẩn đoán xoay khung nhìn 2 tay): chip luôn
          hiện ở panel đầy đủ (cả khi cổng đóng — để đọc được "cổng đóng");
          nội dung cập nhật trực tiếp qua ref mỗi khung. Mini 96×72 không
          hiện — đọc qua ?perf=1. */}
      {handDiagEnabled && (
        <div
          ref={handDiagRef}
          aria-hidden="true"
          className="pointer-events-none mt-1 whitespace-pre-line rounded-md bg-black/80 px-2 py-1 font-mono text-[10px] leading-snug text-amber-200"
        >
          {t('layout.handDiagWaiting')}
        </div>
      )}
      <div
        ref={rotateDiagRef}
        aria-live="off"
        className="mt-1 whitespace-pre-line rounded-md bg-black/60 px-2 py-1 font-mono text-[11px] leading-snug text-amber-200"
      >
        {t('perf.handRotateDiagMeasuring')}
      </div>
    </div>
  );
}
