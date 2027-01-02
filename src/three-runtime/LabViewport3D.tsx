import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AssetDefinition,
  CircuitTerminalRef,
  CircuitWire,
  LabEnvironment,
  SceneInstance,
} from '../domain/types';
// Vòng 13 (1c): nối dây mạch điện tường minh — màu dây + bảng terminal +
// độ dài dây tối đa (dùng chung hằng số với solver, không hard-code lại).
import {
  getCircuitTerminalSpec,
  MAX_ELECTRICAL_CABLE_LENGTH_M,
  wireColorFor,
} from './AssemblySystem';
import { openLabAssetLoader, OpenLabAssetLoader } from './AssetLoader';
import {
  applyInstanceStateToObject3D,
  syncHydrostaticLiquidToGravity,
  OPTICAL_BENCH_AXIS_Y,
  OPTICAL_LENS_SPECS,
  OPTICAL_TEXTBOOK_PRESETS,
  OPTICAL_TEXTBOOK_QA,
  traceOpticalBenchRays,
  createFrostedFObjectCanvasTexture,
  OpticalLensSpec,
  OpticalTextbookPreset,
} from './ProceduralLabModels';
// Vòng 75 (B2): đăng ký builder photogate (chunk lazy) trước mọi lần
// dựng prototype qua AssetLoader trong viewport.
import { registerPhotogateBuilders } from './photogateModels';
import { registerStirrerPhBuilders } from './stirrerPhModels';
import {
  registerAcRenewableTimelineBuilders,
  stepCoreMotionFrame,
} from './acRenewableTimelineModels';
registerPhotogateBuilders();
registerStirrerPhBuilders();
registerAcRenewableTimelineBuilders();
import { htmlEquipmentModuleRegistry } from './HtmlEquipmentModuleRegistry';
import { updateHandPerfStats, updatePerfRenderStats } from './perfStats';
import {
  readRenderQualityMode, initialTier, settingsFor, decideTier, p95 as frameP95,
  type RenderQualityTier,
} from './renderQuality';
import { nextWireInstruction } from '../components/panels/guideWireInstruction';
// Iron Man 21/12 (Ngày 1): mẫu trễ panel→vật cho log baseline (p95).
import { recordHandBaselineLatency } from '../hand-tracking/handBaseline';
// Iron Man Ngày 2 (21/12): dự đoán bù trễ CHỈ cho điểm hiển thị tay ảo
// (displayPoint riêng) — guard/cầm-buông/rơi/snap/vật cầm giữ điểm đã
// lọc gốc. Rollback: localStorage 'openlab:hand-smoothing' = 'off'.
import {
  HandDisplayPredictor,
  handSmoothingEnabled,
  HAND_SMOOTHING_GRABBING_MAX_OFFSET_M,
  HAND_SMOOTHING_MAX_OFFSET_M,
} from '../hand-tracking/handDisplaySmoothing';
// Vòng 9 (1): clamp bàn theo MÉP bbox — nguồn duy nhất cho giới hạn bàn.
import {
  clampToBench,
  rotatedHalfExtentM,
  SHELF_TIER2_Y_M,
  STAGING_X_MAX_M,
  STAGING_X_MIN_M,
  STAGING_Z_MAX_M,
  STAGING_Z_MIN_M,
} from './benchMath';
import { nearestFreeShelfSlot, shelfSlotKey } from './shelfSlots';
import { CORE_DIRECT_EVENT, coreDirectReleaseSteps, dragStepsFromDelta, type CoreDirectAction } from '../domain/coreDirectControl';
// Vòng 16 §5 (1): nhãn 2 điểm đo theo ngôn ngữ hiện tại (không stale).
import { getDistancePointLabels } from './distanceLabels';
import { benchFreeLanes, computeGauzeSnapTarget, resolveHandGauzeDrop } from './gauzeSnap';
// Vòng 75: module lượt đo photogate (B3) + hằng số máng/cổng cho wiring B5.
import {
  PHOTOGATE_BALL_RADIUS_M,
  PHOTOGATE_DEFAULT_GRAVITY_MPS2,
  PHOTOGATE_NOTCH_A_X_M,
  PHOTOGATE_NOTCH_B_X_M,
  PHOTOGATE_RELEASE_X_M,
  armPhotogateRun,
  createPhotogateRunState,
  photogateBallStoppedXM,
  photogateBallXMAt,
  photogateSurfaceYM,
  releasePhotogateRun,
  resetPhotogateRun,
  stepPhotogateRun,
} from './photogateRun';
import type { PhotogateRunState } from './photogateRun';
// Vòng 11 (a): góc nhìn mặt cong khi xác nhận số đọc ống đong.
import {
  computeMeniscusViewAngleDeg,
  MENISCUS_CYL_INNER_RADIUS_MM,
  MENISCUS_TRIGGER_ANGLE_DEG,
} from './meniscusMath';
// Vòng 6 (B): nối emitter xAPI vào điểm ghi LabEventLog (appendLabEventLog).
import { enqueueLabEventForXapi } from '../packaging/xapiEmitter';
import {
  applyEventToAccumulator,
  createGradeAccumulator,
  listAttempts,
  type GradeAccumulatorState,
} from '../packaging/gradeAccumulator';
// Bảng tiến độ lớp trực tiếp (14/12/2026): publish tiến độ thật vào bus
// (module thuần, không kéo dataset); điểm thật từ autoGrader theo lần thử.
import { publishProgress, resetProgress } from '../classroom/progressBus';
import { gradeAttemptFromAccumulator } from '../packaging/autoGrader';
import {
  useLanguage,
  translate,
  formatLocalizedNumber,
  type Lang,
} from '../i18n/LanguageContext';
// Vòng 6 (C): SI/GUM — badge "± U95" cho 3 số đo thí điểm (BAL / CYL / DMM).
import {
  formatMeasurementWithUncertainty,
  formatWithUncertainty,
  pilotUncertainty,
} from '../core-physics/measurementDisplay';
// Vòng 7 (B): R = U/I thang A — lan truyền GUM gián tiếp (phần E đã viết helper).
import { IsoGUMMetrologyEngine } from '../core-physics/IsoGUMMetrologyEngine';
import { equipmentImagePreviewController } from './EquipmentImagePreviewController';
import { neuralConnectionEngine } from '../domain/neuralConnectionEngine';
// Vòng 67: luật cạnh LIVE + dây sống + exploded view (hàm thuần dùng chung modal).
import {
  computeLiveEdgeIds,
  isWireLive,
  nodeIdOfInstance,
  wireLiveEdgeId,
  LiveEdgeResult,
} from '../domain/liveEdgeState';
import { NEURAL_SYNAPSE_EDGES, SYNAPSE_META } from '../domain/neuralNetworkTopology';
import {
  HAND_BUTTON_HIT_RADIUS_M,
  HAND_BUTTON_SPHERE_HALF_HEIGHT_M,
} from '../hand-tracking/handButtons';
import {
  HAND_BUTTON_SYNAPSE_EDGES,
  buildHandButtonAnchors,
  buildHandSliderAnchors,
  buildHandTerminalAnchors,
  buildHandValveAnchors,
} from '../hand-tracking/handButtonAnchors';
import type {
  HandTerminalAnchor,
  HandValveAnchor,
  HandWireHover,
} from '../hand-tracking/handWiring';
import {
  HAND_FUNC_APPROACH_RADIUS_M,
  handTerminalGrabRadiusM,
  handValveHitRadiusM,
  handAffordanceTieM,
} from '../hand-tracking/handWiring';
import { handFuncEnabled } from '../hand-tracking/handMath';
// Ngày 5: mực nước đã biết (thiếu = Chưa đo) + miệng-trên-miệng.
import { knownLiquidMl, mouthOverReceiverM } from '../hand-tracking/handPourStir';
// GĐ1 14/12/2026 (làn C): lớp ý định thí điểm WF-08/01/12 — module
// thuần, viewport nuôi pilot 10 Hz + vẽ highlight/ghost (chỉ hỗ trợ,
// không hành động; ghost không đổi quỹ đạo rơi).
import {
  HandIntentPilot,
  INTENT_PILOT_META,
} from '../hand-tracking/handIntent';
import type { HandIntentOutput } from '../hand-tracking/handIntent';
import {
  EXPLODE_EVENT,
  ExplodeEventDetail,
  explodeOffsetsAt,
  LOADCELL_BASE_Y_M,
  BALANCE_ANCHOR_BASE_Y_M,
} from '../domain/explodeView';
import {
  cognitiveNeuralEngine,
  detectCylinderDropHeavy,
} from '../domain/CognitiveNeuralEngine';
// Vòng 54 (UX dây nối): luật tháo dây thuần — nhánh tap dùng chung với harness.
import {
  removeWiresAtTerminal,
  removeLampPolarityWire,
} from './wireUnplug';
// Vòng 16 §1 (1a): CYLINDER_DROP_HEAVY qua tay camera — helper thuần tái
// dùng đúng số dock chuột (XZ < 0.105 m, khẩu độ 32/26 mm, đáy 0.016 m).
import { decideHandCylinderDrop } from './cylinderDropCheck';
// Vòng 30a (GĐ5a): verdict gắn lại tay — helper thuần checkHandRedock
// (tái dùng đúng số dock chuột: bình 0,105 m / đĩa cân 0,165 m / móc
// lực kế 0,105 m, kẹp khẩu độ ống đong 32/26 mm).
import {
  HAND_REDOCK_PAN_RADIUS_M,
  HAND_REDOCK_PHOTOGATE_HOLD_RADIUS_M,
  HAND_REDOCK_PHOTOGATE_NOTCH_RADIUS_M,
  checkHandRedock,
  handRedockLandingYM,
} from '../hand-tracking/handRedockCheck';
import type { HandRedockVerdict } from '../hand-tracking/handRedockCheck';
// GĐ1 (Iron Man): tay ảo 3D dựng từ 21 landmark (khung xương chung với panel 2D).
import { HAND_AVATAR_SCALE_M, HAND_DROP_GHOST_MS, HAND_JOINT_COLOR_HEX, HAND_JOINT_RADIUS_M, HAND_JOINT_RING_RADIAL_SEGMENTS, HAND_JOINT_RING_RADIUS_M, HAND_JOINT_RING_TUBULAR_SEGMENTS, HAND_JOINT_RING_TUBE_M, HAND_JOINT_SPHERE_HEIGHT_SEGMENTS, HAND_JOINT_SPHERE_WIDTH_SEGMENTS, HAND_LANDMARK_CONNECTIONS, HAND_SEGMENT_BROWN_PURPLE_HEX, HAND_SEGMENT_PURPLE_HEX, HAND_SEG_RADIAL_SEGMENTS, HAND_SEG_RADIUS_M, handAvatarColorHex, handAvatarScaleMForSpread, handJointColorHex, handAvatarSegmentColorHex, handAvatarSegmentLen, heldVisualTarget, handAgilityEnabled } from '../hand-tracking/handMath';
import type { BenchPoint, Landmark } from '../hand-tracking/handMath';
import {
  findNearestHandTarget,
  handGhostDiscWorldY,
  handGhostLandingYM,
} from '../hand-tracking/handSession';
import type { HandDropGhost, HandGrabAnchor } from '../hand-tracking/handSession';
// Vòng 61 (tap-3D): registry nút + hit-test thuần (neo do viewport tính từ scene graph).
import { findHandButtonPress } from '../hand-tracking/handButtons';
import type { HandButtonAnchor, HandButtonId, HandSliderAnchor } from '../hand-tracking/handButtons';
// Vòng 62 (§2.2): bộ đếm "chuột can thiệp" cho M8.
import {
  initMouseInterventionTracking,
  isRealMouseEvent,
  recordMouseIntervention,
  recordMouseInterventionIfRealMouse,
  wasRecentRealMousePointerDown,
} from '../experiments/mouseIntervention';
// Vòng 5 (A): mạng chỉ dẫn thí điểm WF-08 — engine bước + card hành động.
import {
  experimentWorkflowEngine,
  matchesRequiredArchetype,
} from '../experiments/ExperimentWorkflowEngine';
import type { GuideNextAction } from '../components/panels/GuideNextActionCard';
// Vòng 19 (1): nền tảng bố trí lớp phủ — trạng thái người dùng, hàng đợi Z2,
// cap nhãn, lựa chọn chú thích (localStorage), pill modal thu nhỏ.
import {
  deriveOverlayState,
  sortZ2Queue,
  rankProjectedLabels,
  toastTtlMs,
  MAX_PROJECTED_LABELS,
  DONE_STEP_VISIBLE_MS,
  IDLE_NUDGE_MIN_MS,
  IDLE_NUDGE_MAX_MS,
  MinimizedModalPill,
} from '../components/layout/OverlayStack';
// Vòng 21: prefs chú thích — nguồn sự thật duy nhất (ghi gộp + event đồng bộ).
import {
  loadAnnotationPrefs,
  updateAnnotationPrefs,
  subscribeAnnotationPrefs,
} from '../components/layout/annotationPrefs';
import type { AnnotationPrefs } from '../components/layout/annotationPrefs';
import type {
  OverlayState,
  Z2QueueItem,
} from '../components/layout/OverlayStack';
import { RichMathText } from '../components/common/MathFormula';
// Vòng 7 (B): mô tả cảnh cho trình đọc màn hình (WCAG 1.1.1) + live region.
import {
  SceneSummaryList,
  buildSceneSummaryLines,
  formatSceneSummaryLine,
  sceneInstanceDisplayName,
  SCENE_SUMMARY_ID,
  SCENE_SUMMARY_LIST_ID,
  SCENE_LIVE_REGION_ID,
} from '../components/panels/SceneSummaryList';
import {
  guideLogKey,
  recordGuideEvaluation,
  shouldShowGuideHint,
} from '../components/panels/guidePilot';
// Vòng 15 (B): bảng kích hoạt mạng chỉ dẫn (WF-08 + WF-01 + WF-12).
import {
  isPilotWorkflow,
  pickPilotWorkflow,
} from '../components/panels/guidePilotConfig';
import { epistemicHologramRenderer } from './EpistemicHologramRenderer';
import { inSituMicroscopicLens } from './InSituMicroscopicLens';
import { chronoCausalSandbox } from '../domain/ChronoCausalSandbox';
import { scientificSolverRegistry } from '../scientific-solvers/ScientificSolverRegistry';
import { EquipmentThumbnailSvg } from '../components/common/EquipmentThumbnailSvg';
import { DeviceControlInspector } from '../components/panels/DeviceControlInspector';
import { labSoundEngine } from './LabSoundEngine';
// Vòng 5 (B): kho biến môi trường dùng chung — ghi g live để solver/bus/tay đọc.
import {
  getGravityMps2,
  resetEnvironmentVariables,
  updateEnvironmentVariable,
} from './environmentStore';
import {
  BENCH_SURFACE_Y,
  DEFAULT_LAB_ROOM_CONFIG,
  DEFAULT_COORDINATE_DISPLAY_SETTINGS,
  INITIAL_ENVIRONMENT_VARIABLES,
  DEFAULT_LAB_GRAPHICS_SETTINGS,
  CoordinateDisplaySettings,
  EnvironmentVariableDefinition,
  EnvironmentVariableId,
  LabClockState,
  LabEventLog,
  LabEventLogSummaryParams,
  LAB_EVENT_GUIDE_HINT_SHOWN,
  LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN,
  LAB_EVENT_MISCONCEPTION_TRIGGERED,
  LAB_EVENT_WORKFLOW_STARTED,
  LAB_EVENT_WORKFLOW_STEP_FAIL,
  LAB_EVENT_WORKFLOW_STEP_PASS,
  LAB_EVENT_WORKFLOW_STOPPED,
  LAB_EVENT_VOLUME_READING_CONFIRMED,
  LabGraphicsSettings,
  buildStandardLabRoomV2,
  buildWorldCoordinatesAndGridHelper,
  formatVietnamDateTime,
  formatSimulationDuration,
  formatLengthByUnit,
  worldToBenchCornerCoords,
} from './LabEnvironmentEngine';
import { LabEnvironmentSpecModal } from '../components/modals/LabEnvironmentSpecModal';
import { LabVideoRecorderModal } from '../components/modals/LabVideoRecorderModal';
import { NeuralSynapseIntroPanel } from '../components/panels/NeuralSynapseIntroPanel';
import {
  LabRecordingSession,
  RecordedStepMilestone,
  LabLiveMeasurementChip,
  getSupportedVideoMimeType,
  formatRecTime,
  drawCompositeRecordingFrame,
  captureMilestoneThumbnail,
} from './LabVideoRecorderEngine';
import {
  Move,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Eye,
  Grid,
  Tag,
  Ruler,
  RotateCcw,
  Camera,
  Layers,
  List,
  AlertTriangle,
  RefreshCw,
  Maximize2,
  Minimize2,
  Compass,
  Volume2,
  VolumeX,
  Clock,
  Play,
  Pause,
  Sliders,
  Video,
  Square,
  BookmarkPlus,
  Sparkles,
  Trash2,
  ChevronDown,
  ChevronUp,
  X,
  Info,
  HelpCircle,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';

// Vòng 9 (1): giới hạn bàn cũ (tâm vật ±1,15/±0,435) đã chuyển sang benchMath.ts
// (clampToBench — kẹp theo MÉP bbox, không chỉ tâm). Bàn render thật 2,40 ×
// 0,975 m (DEFAULT_LAB_ROOM_CONFIG.bench); mọi điểm đặt vật mới phải dùng
// clampToBench/clampDropPoint dưới đây.

export type TransformToolMode = 'select' | 'translate' | 'rotate';
export type ViewportDisplayMode = 'lab-scene' | 'single-asset';

export type PhysicalDockTargetSlot =
  | 'bench'
  | 'shelf'
  | 'balance-pan'
  | 'inside-vessel'
  | 'pour-liquid'
  | 'dispenser-outlet'
  | 'dynamometer-hook'
  | 'caliper-jaws'
  | 'optical-bench-rail'
  // Vòng 14 (2a): bản local này trùng tên với types.ts — thêm 'on-gauze'
  // ở cả 2 chỗ (types.ts:633 đã có).
  | 'on-gauze'
  // Vòng 75: khấc cổng quang + điểm giữ bi (types.ts đã có cả 3).
  | 'photogate-notch-A'
  | 'photogate-notch-B'
  | 'photogate-hold';

export type QuickLabActionType =
  | 'tare-balance'
  | 'clear-balance-pan'
  | 'weigh-selected'
  | 'submerge-cylinder'
  | 'retrieve-from-vessel'
  | 'submerge-overflow'
  | 'pour-to-cylinder'
  | 'pour-to-beaker'
  | 'pour-to-overflow'
  | 'dock-to-dispenser'
  | 'refill-water'
  | 'toggle-laser'
  | 'refraction-angle-0'
  | 'refraction-angle-20'
  | 'refraction-angle-40'
  | 'induce-current-pos'
  | 'induce-current-neg'
  | 'induce-current-zero'
  | 'multimeter-mode-v'
  | 'multimeter-mode-a'
  | 'multimeter-mode-ohm'
  | 'toggle-dish-flame'
  | 'toggle-switch'
  | 'open-microscope-viewport'
  | 'microscope-4x'
  | 'microscope-10x'
  | 'microscope-40x'
  | 'microscope-100x'
  | 'dynamometer-weigh'
  | 'dynamometer-zero'
  | 'caliper-measure'
  | 'caliper-zero'
  | 'funnel-extract'
  | 'assemble-optical-bench'
  | 'rotate-90'
  | 'open-sgk-profile'
  | 'edit-product-info'
  | 'open-html-updater'
  | 'delete-instance';

export interface WarehouseStoredItem {
  id: string;
  instanceId: string;
  assetId: string;
  nameVi: string;
  categoryVi?: string;
  thumbnailUrl?: string;
  customLabel?: string;
  storedTime: string;
}

function getEquipmentSymbol(asset: AssetDefinition): string {
  const arch = asset.geometry.proceduralArchetype;
  switch (arch) {
    case 'electronic-balance':
      return '⚖️';
    case 'graduated-cylinder':
      return '🧪';
    case 'beaker-250':
    case 'erlenmeyer-flask':
    case 'distillation-flask':
      return '🫙';
    case 'overflow-can':
    case 'separatory-funnel':
      return '🫗';
    case 'water-dispenser':
      return '🚰';
    case 'spring-dynamometer':
      return '🪝';
    case 'vernier-caliper':
    case 'optical-bench':
      return '📏';
    case 'thermometer':
      return '🌡️';
    case 'alcohol-burner':
    case 'porcelain-dish':
      return '🔥';
    case 'optical-microscope':
    case 'magnifying-glass':
      return '🔬';
    case 'laser-source':
    case 'optical-prism':
    case 'semicircular-slab':
    case 'optical-lens':
    case 'optical-lamp':
      return '🔦';
    case 'frosted-f-object':
      return '🔤';
    case 'optical-screen':
      return '🖥️';
    case 'optical-lens-box':
      return '🧰';
    case 'galvanometer':
    case 'digital-multimeter':
    case 'induction-coil-led':
    case 'optical-power-supply':
      return '⚡';
    case 'dna-double-helix':
      return '🧬';
    case 'retort-stand':
      return '🏗️';
    default:
      return '🧱';
  }
}

interface ProjectedLabel {
  instanceId: string;
  assetId: string;
  symbol: string;
  title: string;
  readoutBadge?: string;
  isDigitalScale?: boolean;
  interactionHint: string;
  archetype: string;
  subtitle: string;
  x: number;
  y: number;
  isSelected: boolean;
  isLocked: boolean;
  /** Vòng 19 (3): khoảng cách camera → vật (m), dùng xếp hạng cap 6 nhãn. */
  distanceM: number;
  /** Vòng 19 (3): vật đang được hover (ưu tiên sau "đang chọn"). */
  isHovered: boolean;
}

interface HoveredEquipmentTooltip {
  instanceId: string;
  assetId: string;
  title: string;
  englishName: string;
  readoutBadge?: string;
  isDigitalScale?: boolean;
  sgkFigure?: string;
  interactionHint: string;
  dimensionsMm: string;
  x: number;
  y: number;
}

function formatCompactMeasuredValue(rawBadge?: string): string | null {
  if (!rawBadge) return null;
  const trimmed = rawBadge.trim();
  if (!trimmed || trimmed === 'KHU TRƯNG BÀY' || trimmed === 'ON DISPLAY SHELF') return null;

  // Trích xuất gọn chỉ giá trị số và đơn vị đo, loại bỏ các diễn giải dài dòng trong ngoặc
  let clean = trimmed
    .replace(/\s*\((Thăng bằng|Balanced|Nghiêng trái|Tilt left|Nghiêng phải|Tilt right|h₁\s*=\s*h₂\s*=\s*h₃)\)/gi, '')
    .replace(/\s*\(\d+\+[\d.,]+\)/g, '')
    .replace(/\bml\b/g, 'mL')
    .trim();

  return clean || null;
}

// =========================================================================
// Vòng 7 (B) — Toán camera thuần cho phím xoay/pan/dolly (WCAG 2.1.1).
// OrbitControls KHÔNG có API xoay công khai nên chỉ chạm camera: giữ target
// cố định, quay vector (camera.position − target) rồi orbit.update().
// KHÔNG gọi setScene, KHÔNG gọi reconcile. Hàm thuần — test ở
// scripts/verify-vong7-scene-tmp.ts.
// =========================================================================
export interface CameraOffset {
  x: number;
  y: number;
  z: number;
}

/** Góc cực cho phép của camera (khớp orbit.maxPolarAngle = π/2 − 0,02). */
export const CAMERA_MIN_POLAR_RAD = 0.05;
export const CAMERA_MAX_POLAR_RAD = Math.PI / 2 - 0.02;

function clampCameraPolar(offset: CameraOffset): CameraOffset {
  const len = Math.hypot(offset.x, offset.y, offset.z);
  if (len < 1e-9) return offset;
  let polar = Math.acos(Math.max(-1, Math.min(1, offset.y / len)));
  if (polar < CAMERA_MIN_POLAR_RAD) polar = CAMERA_MIN_POLAR_RAD;
  else if (polar > CAMERA_MAX_POLAR_RAD) polar = CAMERA_MAX_POLAR_RAD;
  else return offset;
  const rH = len * Math.sin(polar);
  const curRH = Math.hypot(offset.x, offset.z);
  const s = curRH > 1e-9 ? rH / curRH : 0;
  return { x: offset.x * s, y: len * Math.cos(polar), z: offset.z * s };
}

/**
 * Quay offset camera quanh target.
 * - yawRad > 0: ngược chiều kim đồng hồ nhìn từ trên xuống (ArrowLeft).
 * - pitchRad > 0: camera hạ xuống (ArrowDown); < 0: camera nâng lên (ArrowUp).
 * Bảo toàn độ dài vector; kẹp góc cực để camera không chui xuống dưới bàn.
 */
export function rotateCameraOffset(
  offset: CameraOffset,
  yawRad: number,
  pitchRad: number,
): CameraOffset {
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const x1 = offset.x * cosY + offset.z * sinY;
  const z1 = -offset.x * sinY + offset.z * cosY;
  const y1 = offset.y;
  // Pitch: quay trong mặt phẳng đứng chứa offset.
  const rH = Math.hypot(x1, z1);
  if (rH < 1e-9) return clampCameraPolar({ x: x1, y: y1, z: z1 });
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const y2 = y1 * cosP - rH * sinP;
  const rH2 = y1 * sinP + rH * cosP;
  const s = rH2 / rH;
  return clampCameraPolar({ x: x1 * s, y: y2, z: z1 * s });
}

/**
 * Vòng 51: kẹp delta xoay KHUNG NHÌN theo home của phiên — hàm thuần để
 * script kiểm chứng độc lập. accumulatedDeg là góc đã tích lũy (độ, cùng
 * dấu với deltaYawDeg: > 0 = ngược chiều kim đồng hồ nhìn từ trên xuống
 * = quẹo trái); maxDeg mặc định 120°/phiên. Trả về delta đã kẹp (có thể
 * = 0 khi đã chạm biên) — tracker panel cũng kẹp tích lũy của nó ở ±120°,
 * nên 2 lớp kẹp không bao giờ lệch quá cửa sổ bỏ qua sau orbit thủ công
 * (300 ms × 60°/s = 18°, xem doc V51 §5).
 */
export function clampViewportRotateDelta(
  accumulatedDeg: number,
  deltaYawDeg: number,
  maxDeg = 120,
): number {
  if (!Number.isFinite(accumulatedDeg) || !Number.isFinite(deltaYawDeg) || deltaYawDeg === 0) {
    return 0;
  }
  if (deltaYawDeg > 0) return Math.min(deltaYawDeg, maxDeg - accumulatedDeg);
  return Math.max(deltaYawDeg, -maxDeg - accumulatedDeg);
}

/**
 * Pan camera theo phím W/A/S/D: dịch CẢ camera.position VÀ target cùng một
 * vector (giữ nguyên hướng nhìn). W = tiến (về phía target), S = lùi,
 * A = sang trái, D = sang phải — tính trên mặt phẳng ngang.
 */
export function panCamera(
  camera: CameraOffset,
  target: CameraOffset,
  dir: 'w' | 'a' | 's' | 'd',
  stepM: number,
): { camera: CameraOffset; target: CameraOffset } {
  let fx = target.x - camera.x;
  let fz = target.z - camera.z;
  const fLen = Math.hypot(fx, fz);
  if (fLen < 1e-9) {
    fx = 0;
    fz = -1;
  } else {
    fx /= fLen;
    fz /= fLen;
  }
  // right = forward × up = (−fz, 0, fx).
  const rx = -fz;
  const rz = fx;
  let dx = 0;
  let dz = 0;
  if (dir === 'w') {
    dx = fx * stepM;
    dz = fz * stepM;
  } else if (dir === 's') {
    dx = -fx * stepM;
    dz = -fz * stepM;
  } else if (dir === 'd') {
    dx = rx * stepM;
    dz = rz * stepM;
  } else {
    dx = -rx * stepM;
    dz = -rz * stepM;
  }
  return {
    camera: { x: camera.x + dx, y: camera.y, z: camera.z + dz },
    target: { x: target.x + dx, y: target.y, z: target.z + dz },
  };
}

/** Dolly ra/vào (PageUp = lại gần, PageDown = ra xa), kẹp theo min/maxDistance. */
export function dollyCameraOffset(
  offset: CameraOffset,
  factor: number,
  minDistance: number,
  maxDistance: number,
): CameraOffset {
  const len = Math.hypot(offset.x, offset.y, offset.z);
  if (len < 1e-9) return offset;
  const next = Math.max(minDistance, Math.min(maxDistance, len * factor));
  const s = next / len;
  return { x: offset.x * s, y: offset.y * s, z: offset.z * s };
}

/**
 * Vòng 7 (B) — U cho R = U/I ở thang A: điện áp đặt của nguồn
 * 'optical-power-supply' GẦN NHẤT (voltageSetting ?? supplyVoltageV).
 * Ghi rõ: đây là điện áp ĐẶT của nguồn, chưa phải số đọc DMM thang V
 * (cùng nguồn mà phần (E) dùng trong DeviceControlInspector). Trả null khi
 * không có nguồn nào trên bàn hoặc không đọc được điện áp — khi đó badge
 * hiển thị "± chưa rõ", không bịa số.
 */
function findNearestSourceVoltageV(
  dmm: SceneInstance,
  instances: SceneInstance[],
  assetsMap: Map<string, AssetDefinition>,
): number | null {
  let best: number | null = null;
  let bestD2 = Infinity;
  const [dx, dy, dz] = dmm.transform.positionM;
  for (const inst of instances) {
    if (!inst.visible) continue;
    if (
      assetsMap.get(inst.assetId)?.geometry.proceduralArchetype !==
      'optical-power-supply'
    ) {
      continue;
    }
    const raw = Number(
      inst.instanceState.voltageSetting ??
        inst.instanceState.supplyVoltageV ??
        NaN,
    );
    if (!Number.isFinite(raw)) continue;
    const [px, py, pz] = inst.transform.positionM;
    const d2 = (px - dx) * (px - dx) + (py - dy) * (py - dy) + (pz - dz) * (pz - dz);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = raw;
    }
  }
  return best;
}

function computeLiveEquipmentReadout(
  inst: SceneInstance,
  asset: AssetDefinition,
  // Vòng 7 (B): điện áp đặt của nguồn gần nhất (xem findNearestSourceVoltageV)
  // — chỉ dùng cho thang A (R = U/I); các thang khác bỏ qua. Không truyền thì
  // thang A hiển thị "± chưa rõ", không bịa U.
  nearestSourceVoltageV?: number | null,
  // Vòng 8 (B): ngôn ngữ hiển thị cho badge/hint (mặc định 'vi' giữ hành vi cũ).
  lang: Lang = 'vi',
): {
  readoutBadge: string;
  isDigitalScale: boolean;
  interactionHint: string;
} {
  const arch = asset.geometry.proceduralArchetype;
  if (arch === 'vernier-caliper') {
    const rawMm = inst.instanceState.jawOpeningMm ?? 26;
    const mm = Math.round(THREE.MathUtils.clamp(rawMm, 0, 150) * 50) / 50;
    const mainMm = Math.floor(mm + 1e-6);
    const vernierMm = Math.max(0, Number((mm - mainMm).toFixed(2)));
    const kTick = Math.round(vernierMm / 0.02);
    return {
      readoutBadge: translate(lang, 'vp.r.caliperBadge', { mm: formatLocalizedNumber(mm, 2, lang), main: String(mainMm), vern: formatLocalizedNumber(vernierMm, 2, lang) }),
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.caliperHint', { main: String(mainMm), k: String(kTick), mm: formatLocalizedNumber(mm, 2, lang) }),
    };
  }
  if (arch === 'electronic-balance') {
    const tare = inst.instanceState.tareOffsetG ?? 0;
    const rawMass = inst.instanceState.measuredMassG ?? 0;
    const netMass = rawMass - tare;
    const displayMass = Math.abs(netMass) < 0.005 ? 0 : netMass;
    // Vòng 6 (C): badge "± U95" — U95 từ TT38 (ĐCNN 0,01 g, sai số 0,02 g).
    const balUnc = pilotUncertainty(asset.assetId, displayMass);
    return {
      readoutBadge: balUnc
        ? formatMeasurementWithUncertainty(
            { value: displayMass, unit: 'g', uncertainty: balUnc.rawU95, status: 'verified' },
            balUnc.leastCount,
          )
        : `${formatLocalizedNumber(displayMass, 2, lang)} g`,
      isDigitalScale: true,
      interactionHint:
        tare > 0 && rawMass === 0
          ? translate(lang, 'vp.r.balanceTare', { tare: formatLocalizedNumber(tare, 2, lang), mass: formatLocalizedNumber(displayMass, 2, lang) })
          : translate(lang, 'vp.r.balanceHint'),
    };
  }
  if (arch === 'water-dispenser') {
    const ml = knownLiquidMl(inst.instanceState);
    return {
      readoutBadge: ml === null ? '— / 1000 ml' : `${formatLocalizedNumber(ml, 0, lang)} / 1000 ml`,
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.dispenserHint'),
    };
  }
  if (
    arch === 'graduated-cylinder' ||
    arch === 'beaker-250' ||
    arch === 'overflow-can' ||
    arch === 'erlenmeyer-flask' ||
    arch === 'separatory-funnel'
  ) {
    const cap =
      arch === 'overflow-can'
        ? 210
        : asset.scientificProperties.capacity?.value ?? 100;
    // P0 kiểm định rót/khuấy 21/12: thiếu state hiện "—" (Chưa
    // đo), không hiện nửa dung tích/210 ml bịa như số đo thật;
    // đọc cả baseLiquidLevelMl khi liquidLevelMl chưa ghi.
    const ml =
      inst.instanceState.liquidLevelMl ??
      inst.instanceState.baseLiquidLevelMl ??
      null;
    const overflowMl = inst.instanceState.overflowingVolumeMl ?? 0;
    // Vòng 6 (C): badge "± U95" chỉ cho ống đong 100 ml (TT38: ĐCNN 1 ml,
    // sai số 0,5 ml) — cốc/bình tràn/bình tam giác/phễu giữ nguyên.
    const cylUnc =
      arch === 'graduated-cylinder' && ml !== null
        ? pilotUncertainty(asset.assetId, ml)
        : null;
    return {
      readoutBadge:
        ml === null
          ? arch === 'overflow-can'
            ? `— / ${formatLocalizedNumber(210, 1, lang)} ml`
            : '— ml'
          : arch === 'overflow-can'
            ? overflowMl > 0.05
              ? translate(lang, 'vp.r.overflowBadge', { cap: formatLocalizedNumber(210, 1, lang), v: formatLocalizedNumber(overflowMl, 1, lang) })
              : `${formatLocalizedNumber(Math.min(210, ml), 1, lang)} / ${formatLocalizedNumber(210, 1, lang)} ml`
            : cylUnc
              ? formatMeasurementWithUncertainty(
                  { value: ml, unit: 'ml', uncertainty: cylUnc.rawU95, status: 'verified' },
                  cylUnc.leastCount,
                )
              : `${formatLocalizedNumber(ml, 1, lang)} ml`,
      isDigitalScale: arch === 'overflow-can' && overflowMl > 0.05,
      interactionHint:
        arch === 'separatory-funnel'
          ? translate(lang, 'vp.r.funnelHint')
          : arch === 'overflow-can'
            ? translate(lang, 'vp.r.overflowHint', { v: formatLocalizedNumber(210, 1, lang) })
            : translate(lang, 'vp.r.vesselHint'),
    };
  }
  if (arch === 'spring-dynamometer') {
    const forceN = inst.instanceState.springExtensionN ?? 0;
    return {
      readoutBadge: `${formatLocalizedNumber(forceN, 2, lang)} N`,
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.springHint'),
    };
  }
  if (arch === 'thermometer') {
    const tempC = inst.instanceState.temperatureC ?? 25.0;
    return {
      readoutBadge: `${formatLocalizedNumber(tempC, 1, lang)} °C`,
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.thermoHint'),
    };
  }
  if (arch === 'lever-balance-apparatus') {
    const deg = inst.instanceState.incidentAngleDeg ?? 0;
    const isBalanced = Math.abs(deg) < 0.5;
    return {
      readoutBadge: isBalanced
        ? translate(lang, 'vp.r.leverBalanced')
        : translate(lang, 'vp.r.leverTilt', { sign: deg > 0 ? '+' : '', deg: formatLocalizedNumber(deg, 1, lang), dir: translate(lang, deg < 0 ? 'vp.r.tiltLeft' : 'vp.r.tiltRight') }),
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.leverHint'),
    };
  }
  if (arch === 'communicating-vessels-3way') {
    const ml =
      inst.instanceState.liquidLevelMl ??
      inst.instanceState.baseLiquidLevelMl ??
      null;
    return {
      readoutBadge:
        ml === null
          ? '— ml (h₁ = h₂ = h₃)'
          : `${formatLocalizedNumber(ml, 0, lang)} ml (h₁ = h₂ = h₃)`,
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.vesselsHint'),
    };
  }

  const customHtmlMod = htmlEquipmentModuleRegistry.getModule(asset.assetId);
  if (customHtmlMod) {
    const ctrl = customHtmlMod.moduleControls;
    const rawVal = inst.instanceState[ctrl.stateKey];
    const numVal = typeof rawVal === 'number' ? rawVal : ctrl.defaultValue;
    const decimals = ctrl.step < 0.1 ? 2 : ctrl.step < 1 ? 1 : 0;
    // P0-4: thiếu khối lượng thật → hint "chưa đo", không bịa 100 g.
    const massVal = asset.scientificProperties.referenceMass?.value ?? null;
    return {
      readoutBadge: `${formatLocalizedNumber(numVal, decimals, lang)} ${ctrl.unit}`,
      isDigitalScale: true,
      interactionHint:
        massVal !== null
          ? translate(lang, 'vp.r.customHint', { label: String(ctrl.label), min: String(ctrl.min), max: String(ctrl.max), unit: String(ctrl.unit), mass: formatLocalizedNumber(massVal, 0, lang) })
          : translate(lang, 'vp.r.customHintNoMass', { label: String(ctrl.label), min: String(ctrl.min), max: String(ctrl.max), unit: String(ctrl.unit) }),
    };
  }
  if (arch === 'laser-source' || arch === 'optical-prism') {
    const isOn = inst.instanceState.isPoweredOn !== false;
    return {
      readoutBadge: isOn ? translate(lang, 'vp.r.beamOn') : translate(lang, 'vp.r.beamOff'),
      isDigitalScale: false,
      interactionHint:
        arch === 'optical-prism'
          ? translate(lang, 'vp.r.prismHint')
          : translate(lang, 'vp.r.laserHint'),
    };
  }
  if (arch === 'semicircular-slab') {
    const inc = inst.instanceState.incidentAngleDeg ?? 30;
    return {
      // P0-1: chiều không khí → thủy tinh luôn khúc xạ, kể cả i lớn.
      readoutBadge: translate(lang, 'vp.r.slabRefract', { v: formatLocalizedNumber(inc, 0, lang) }),
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.slabHint'),
    };
  }
  if (arch === 'optical-lens') {
    const pid = inst.instanceState.lensProfileId ?? 'conv_10';
    const spec = OPTICAL_LENS_SPECS[pid] ?? OPTICAL_LENS_SPECS.conv_10;
    const xCm = inst.instanceState.railCoordCm ?? 0;
    return {
      readoutBadge: `${spec.codeLabel} · x=${formatLocalizedNumber(xCm, 1, lang)} cm`,
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.lensHint', { name: spec.nameVi }),
    };
  }
  if (arch === 'optical-bench') {
    return {
      readoutBadge: '-45 .. 0 .. +45 cm',
      isDigitalScale: false,
      interactionHint: translate(lang, 'vp.r.benchHint'),
    };
  }
  if (arch === 'optical-lamp') {
    const isLit = inst.instanceState.isLampLit === true;
    const isSwitchOn = inst.instanceState.isPoweredOn !== false;
    const mode = inst.instanceState.beamMode ?? 'f_rays';
    const modeLabel = translate(
      lang,
      mode === 'f_rays' ? 'vp.u.beamFMode' : mode === 'triple' ? 'vp.u.beam3' : 'vp.u.beam1',
    );
    return {
      readoutBadge: isLit
        ? translate(lang, 'vp.r.lampLit', { mode: modeLabel })
        : isSwitchOn
          ? translate(lang, 'vp.r.lampStandby', { mode: modeLabel })
          : translate(lang, 'vp.r.lampOff'),
      isDigitalScale: isLit,
      interactionHint: translate(lang, 'vp.r.lampHint'),
    };
  }
  if (arch === 'frosted-f-object') {
    const dCm = inst.instanceState.objectDistanceDCm ?? 20;
    return {
      readoutBadge: `d = ${formatLocalizedNumber(dCm, 1, lang)} cm`,
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.fObjectHint'),
    };
  }
  if (arch === 'optical-screen') {
    const lCm = inst.instanceState.screenDistanceCm ?? 20;
    const dpCm = inst.instanceState.projectedImageDPrimeCm ?? 20;
    const imgType = inst.instanceState.projectedImageType ?? 'real';
    const isSharp = imgType === 'real' && Math.abs(lCm - dpCm) < 1.3;
    return {
      readoutBadge:
        imgType === 'real'
          ? isSharp
            ? translate(lang, 'vp.r.screenSharp', { l: formatLocalizedNumber(lCm, 1, lang), dp: formatLocalizedNumber(dpCm, 1, lang) })
            : translate(lang, 'vp.r.screenReal', { l: formatLocalizedNumber(lCm, 1, lang), dp: formatLocalizedNumber(dpCm, 1, lang) })
          : translate(lang, 'vp.r.screenVirtual', { l: formatLocalizedNumber(lCm, 1, lang) }),
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.screenHint'),
    };
  }
  if (arch === 'optical-power-supply') {
    const isOn = inst.instanceState.isPoweredOn !== false;
    const v =
      typeof inst.instanceState.voltageStepV === 'number' && inst.instanceState.voltageStepV > 0
        ? inst.instanceState.voltageStepV
        : typeof inst.instanceState.supplyVoltageV === 'number' && inst.instanceState.supplyVoltageV > 0
          ? inst.instanceState.supplyVoltageV
          : 12.0;
    return {
      readoutBadge: isOn ? `⚡ DC ${formatLocalizedNumber(v, 1, lang)} V (ON)` : translate(lang, 'vp.r.psuOff'),
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.psuHint'),
    };
  }
  if (arch === 'optical-lens-box') {
    const pid = inst.instanceState.lensProfileId ?? 'conv_10';
    const spec = OPTICAL_LENS_SPECS[pid] ?? OPTICAL_LENS_SPECS.conv_10;
    return {
      readoutBadge: translate(lang, 'vp.r.lensBoxBadge', { code: spec.codeLabel }),
      isDigitalScale: false,
      interactionHint: translate(lang, 'vp.r.lensBoxHint'),
    };
  }
  if (arch === 'magnifying-glass') {
    const mag = inst.instanceState.magnification ?? 5;
    return {
      readoutBadge: `G = ${formatLocalizedNumber(mag, 0, lang)}x (f = 50 mm)`,
      isDigitalScale: false,
      interactionHint: translate(lang, 'vp.r.magHint'),
    };
  }
  if (arch === 'galvanometer') {
    const defl = inst.instanceState.galvanometerDeflection ?? 0;
    const badge =
      defl > 0.05
        ? translate(lang, 'vp.r.galvRight', { v: formatLocalizedNumber(defl * 0.8, 2, lang) })
        : defl < -0.05
          ? translate(lang, 'vp.r.galvLeft', { v: formatLocalizedNumber(defl * 0.8, 2, lang) })
          : `${formatLocalizedNumber(0, 2, lang)} mA`;
    return {
      readoutBadge: badge,
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.galvHint'),
    };
  }
  if (arch === 'digital-multimeter') {
    const mode = inst.instanceState.multimeterMode ?? 'V';
    const val = inst.instanceState.multimeterValue ?? 12.0;
    // Vòng 6 (C): badge "± U95" chỉ khi đo điện áp DC (thang V, TT38 DMM);
    // thang dòng/điện trở để vòng sau.
    const dmmUnc = mode === 'V' ? pilotUncertainty(asset.assetId, val) : null;
    if (dmmUnc) {
      return {
        readoutBadge: formatMeasurementWithUncertainty(
          { value: val, unit: 'V', uncertainty: dmmUnc.rawU95, status: 'verified' },
          dmmUnc.leastCount,
        ),
        isDigitalScale: true,
        interactionHint: translate(lang, 'vp.r.dmmHint'),
      };
    }
    // Vòng 7 (B) — thang A: R = U/I + lan truyền GUM (nối phần E).
    // U = điện áp đặt của nguồn gần nhất (tham số truyền vào); I = số đọc
    // thang A (multimeterValue). TRUNG THỰC: trong sim I được tính từ U/R
    // nên U, I không thực sự độc lập — helper coi là 2 số đọc độc lập, cần
    // lab xác nhận (xem IsoGUMMetrologyEngine.propagateResistanceUncertainty).
    // Thiếu U hoặc I = 0 → helper trả null → badge "± chưa rõ", không bịa.
    if (mode === 'A' || mode === 'DCA') {
      const gum = IsoGUMMetrologyEngine.propagateResistanceUncertainty(
        nearestSourceVoltageV ?? null,
        val,
      );
      if (gum) {
        return {
          // roundedU95 (làm tròn tới ĐCNN) để khớp hiển thị chuẩn phần (E):
          // "R = 10,00 ± 0,50 Ω (k = 2)" — format vẫn làm tròn lên tới ĐCNN.
          readoutBadge: `R = ${formatWithUncertainty(
            { value: gum.value, unit: 'Ω', uncertainty: gum.roundedU95, status: 'verified' },
            gum.leastCount,
          )}`,
          isDigitalScale: true,
          interactionHint: translate(lang, 'vp.r.dmmRHint', { u: formatLocalizedNumber(nearestSourceVoltageV ?? 0, 2, lang), i: formatLocalizedNumber(val, 2, lang) }),
        };
      }
      return {
        readoutBadge: formatMeasurementWithUncertainty(
          { value: val, unit: 'A', status: 'verified' },
        ),
        isDigitalScale: true,
        interactionHint: translate(lang, 'vp.r.dmmHint'),
      };
    }
    return {
      readoutBadge: `${formatLocalizedNumber(val, 2, lang)} ${mode}`,
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.dmmHint'),
    };
  }
  if (arch === 'induction-coil-led') {
    const defl = inst.instanceState.galvanometerDeflection ?? 0.6;
    const badge =
      defl > 0.05
        ? translate(lang, 'vp.r.ledRed')
        : defl < -0.05
          ? translate(lang, 'vp.r.ledGreen')
          : translate(lang, 'vp.r.ledOff');
    return {
      readoutBadge: badge,
      isDigitalScale: false,
      interactionHint: translate(lang, 'vp.r.ledHint'),
    };
  }
  if (arch === 'porcelain-dish' || arch === 'distillation-flask') {
    const heating = inst.instanceState.isHeating !== false;
    return {
      readoutBadge: heating ? translate(lang, 'vp.r.heating') : translate(lang, 'vp.r.heatingOff'),
      isDigitalScale: false,
      interactionHint: translate(lang, 'vp.r.dishHint'),
    };
  }
  if (arch === 'optical-microscope') {
    const mag = inst.instanceState.magnification ?? 4;
    return {
      readoutBadge: translate(lang, 'vp.r.objective', { mag: formatLocalizedNumber(mag, 0, lang) }),
      isDigitalScale: true,
      interactionHint: translate(lang, 'vp.r.microHint'),
    };
  }
  if (arch === 'dna-double-helix') {
    return {
      readoutBadge: translate(lang, 'vp.r.dnaBadge'),
      isDigitalScale: false,
      interactionHint: translate(lang, 'vp.r.dnaHint'),
    };
  }
  if (arch === 'retort-stand') {
    return {
      readoutBadge: translate(lang, 'vp.r.retortBadge'),
      isDigitalScale: false,
      interactionHint: translate(lang, 'vp.r.retortHint'),
    };
  }

  // Specimens & Calibration Weight — P0-4: chỉ hiện đại lượng có thật;
  // thiếu cả hai → "Chưa đo", không gán 66,25 g / 24,5 cm³ của trụ nhôm.
  const massG = asset.scientificProperties.referenceMass?.value ?? null;
  const volCm3 = asset.scientificProperties.referenceVolume?.value ?? null;
  const badgeParts = [
    ...(massG !== null ? [`${formatLocalizedNumber(massG, 1, lang)} g`] : []),
    ...(volCm3 !== null ? [`${formatLocalizedNumber(volCm3, 1, lang)} cm³`] : []),
  ];
  return {
    readoutBadge: badgeParts.length > 0 ? badgeParts.join(' · ') : translate(lang, 'bot.notMeasured'),
    isDigitalScale: false,
    interactionHint: translate(lang, 'vp.r.specimenHint'),
  };
}

interface LabViewport3DProps {
  instances: SceneInstance[];
  assetsMap: Map<string, AssetDefinition>;
  selectedInstanceId: string | null;
  selectedCatalogAsset: AssetDefinition | null;
  environment: LabEnvironment;
  environments?: LabEnvironment[];
  isStudentMode?: boolean;
  studentCurrentHint?: string;
  relevantAssetIds?: Set<string>;
  /** Vòng 15 (C): công tắc giáo viên tắt camera (từ App) → modal môi trường. */
  isTeacherCameraDisabled?: boolean;
  onTeacherCameraDisabledChange?: (disabled: boolean) => void;
  toolMode: TransformToolMode;
  viewMode: ViewportDisplayMode;
  showGrid: boolean;
  showAxes: boolean;
  showLabels: boolean;
  showDimensions: boolean;
  isFullscreen: boolean;
  isDarkMode?: boolean;
  isGuideOpen?: boolean;
  isNeuralGuideEnabled?: boolean;
  onToggleGuide?: () => void;
  onSelectInstance: (instanceId: string | null) => void;
  onUpdateInstanceTransform: (
    instanceId: string,
    positionM: [number, number, number],
    rotationRad: [number, number, number],
  ) => void;
  /**
   * Vá lỗ P0-2 (13/12): gizmo elevate-y báo lên App vật vừa được nâng
   * chủ động (yM > 0) hoặc đặt xuống (yM = 0: hạ gizmo về bàn, nhấp đúp
   * mũi tên/vật hạ nhanh) để App ghi/xóa exempt lưới an toàn tay. Chỉ
   * đường gizmo này báo — kéo chuột thường/hand không đi qua đây.
   */
  onInstanceElevated?: (instanceId: string, yM: number) => void;
  onPhysicalDockInteraction?: (
    draggedInstanceId: string,
    targetInstanceId: string | null,
    slot: PhysicalDockTargetSlot,
    finalPositionM: [number, number, number],
    // Vòng 11 (b.3): chiều cao kéo vật lúc thả chuột (tọa độ positionM, m;
    // 0,21 m khi lơ lửng trên miệng bình). App dùng để tính quãng rơi khi
    // thả vật vào ống đong. Các điểm gọi khác không truyền → undefined.
    releaseHeightM?: number,
  ) => void;
  onQuickLabAction?: (action: QuickLabActionType, instanceId: string) => void;
  onDeleteInstance?: (instanceId: string) => void;
  onUpdateInstanceState?: (
    instanceId: string,
    statePatch: Partial<SceneInstance['instanceState']>,
    notificationMsg?: string,
  ) => void;
  /**
   * Vòng 61 (tap-3D): viewport đẩy neo nút 3D lên App (App đưa vào ctx của
   * reducer tap qua prop buttonAnchors). Neo tính lại sau mỗi lần sync
   * instance — vật dời/xoay thì neo xoay theo.
   */
  onHandButtonAnchors?: (anchors: HandButtonAnchor[]) => void;
  /** GĐ1 P1-1 14/12/2026: neo tay cầm slider (cùng nhịp sync neo nút). */
  onHandSliderAnchors?: (anchors: HandSliderAnchor[]) => void;
  /** Iron Man Ngày 3: neo cọc nối dây (bảng terminal + circuitWires). */
  onHandTerminalAnchors?: (anchors: HandTerminalAnchor[]) => void;
  /** Iron Man Ngày 3: neo van boolean (mesh khóa/vòi thật). */
  onHandValveAnchors?: (anchors: HandValveAnchor[]) => void;
  /** Vòng 60 (highlight ứng cử): tập assetId workflow của bài đang mở —
   *  App truyền cùng tập ctx.workflowAssetIds của reducer tay để vòng ứng
   *  cử dùng đúng luật tieBreak của findNearestHandTarget (ĐK-3). */
  handWorkflowAssetIds?: ReadonlySet<string>;
  /** Vòng 13 (1c): danh sách dây nối mạch điện toàn cục (từ App) + callback cập nhật. */
  circuitWires?: CircuitWire[];
  onUpdateCircuitWires?: (wires: CircuitWire[]) => void;
  onDispenseWaterVolume?: (
    targetInstanceId: string,
    volumeMl: number,
    mode: 'add' | 'set' | 'refill-dispenser',
  ) => void;
  onContinuousPourTransfer?: (
    sourceInstanceId: string,
    targetInstanceId: string | null,
    nextSourceMl: number,
    nextTargetMl: number | null,
    pouredMl: number,
  ) => void;
  onDropAssetIntoScene: (assetId: string, positionM: [number, number, number]) => void;
  onToolModeChange: (mode: TransformToolMode) => void;
  onViewModeChange: (mode: ViewportDisplayMode) => void;
  onToggleGrid: () => void;
  onToggleAxes: () => void;
  onToggleLabels: () => void;
  onToggleDimensions: () => void;
  onToggleFullscreen: () => void;
  onResetScene: () => void;
  onSelectEnvironment?: (envId: string) => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  /**
   * Vòng 19 (2): toast từ App đưa vào hàng đợi Z2 của viewport (tối đa 2,
   * tự tắt 4 s/8 s theo mức độ) thay vì góc dưới-phải đè panel camera.
   */
  toasts?: Array<{
    id: string;
    message: string;
    tone: 'info' | 'success' | 'warning' | 'error';
  }>;
  onDismissToast?: (id: string) => void;
  showDetailedGuides?: boolean;
  onToggleDetailedGuides?: () => void;
  studentGuidedStep?: number;
  onChangeGuidedStep?: (step: any) => void;
}

// GĐ1 (Iron Man): tay ảo 3D — temp dùng chung cho khối per-frame (không alloc mỗi khung).
const EMPTY_ASSET_ID_SET: ReadonlySet<string> = new Set();
const _handSegDir = new THREE.Vector3();
const _handUp = new THREE.Vector3(0, 1, 0);

/**
 * Đặt một đốt lathe đầu bo tròn (trục Y, dài 1 đơn vị; 12/12/2026 thay
 * cylinder đầu phẳng để đốt mịn hơn) nối hai đầu mút trong không
 * gian bàn. Dùng chung cho tay ảo (21 đoạn nối 21 landmark).
 * Vòng 55 (tay robot): độ dài thanh = handAvatarSegmentLen — rút ngắn
 * 2×(bán kính khớp + khe hở) để khe hở nhìn thấy được ở cả 2 đầu, giữ tâm.
 */
function poseHandAvatarSegment(
  seg: THREE.Mesh,
  a: THREE.Vector3,
  b: THREE.Vector3,
): void {
  _handSegDir.subVectors(b, a);
  const len = Math.max(0.001, _handSegDir.length());
  seg.position.copy(a).addScaledVector(_handSegDir, 0.5);
  seg.scale.set(1, handAvatarSegmentLen(len), 1);
  seg.quaternion.setFromUnitVectors(_handUp, _handSegDir.normalize());
}

// Pre-allocated math helpers at module scope to prevent GC in render loop
const _projVec = new THREE.Vector3();

/** Một tay ảo: nhóm + 21 khớp + 21 đốt lathe + 21 vòng phát sáng ở khớp + vị trí đích + material riêng.
 * Vòng 55 (tay robot): vòng là con của khớp (theo khớp tự động, mặt phẳng
 * XY — nhìn thẳng từ góc mặc định), dùng chung material của tay nên đổi màu
 * đồng bộ theo trạng thái; không phải vòng con trỏ 3D mà Q4/§6.10 cấm. */
export interface HandAvatarParts {
  group: THREE.Group;
  joints: THREE.Mesh[];
  segments: THREE.Mesh[];
  rings: THREE.Mesh[];
  jointWorld: THREE.Vector3[];
  /** Material vòng quanh khớp — màu trạng thái (xanh/cam nhạt/cam đặc). */
  material: THREE.MeshBasicMaterial;
  /** 11/12/2026 (làn 4): khớp tròn xanh da trời cố định. */
  jointMaterial: THREE.MeshBasicMaterial;
  /** 11/12/2026 (làn 4): lóng/đốt tím + nâu tím. */
  segmentMaterials: THREE.MeshBasicMaterial[];
}

/**
 * GĐ3 (Iron Man): tạo một tay ảo (21 khớp + 21 đốt lathe) từ material + hình
 * học dùng chung. Tay chính và tay thứ hai dùng chung helper này — bóng đáp
 * (đĩa + kẻ dọc) chỉ có ở tay chính, không tạo ở đây.
 * Vòng 55 (tay robot khớp rõ): 21 khớp = cầu to (bán kính hiệu dụng
 * HAND_JOINT_RADIUS_M — geometry chia cho HAND_AVATAR_SCALE_M, mesh scale
 * theo hệ số này để cỡ khớp tỉ lệ với cỡ tay) + 21 đốt = lathe đầu bo
 * tròn (12/12/2026, trước cylinder đầu phẳng) + 21 vòng phát sáng
 * (torus, con của khớp, chung material nên cùng màu trạng thái). Hình
 * học dùng chung cho cả 2 tay: sphere + lathe + torus (3 geometry,
 * không tạo riêng từng khớp).
 */
function createHandAvatarParts(
  material: THREE.MeshBasicMaterial,
  jointGeo: THREE.SphereGeometry,
  segGeo: THREE.LatheGeometry,
  ringGeo: THREE.TorusGeometry,
): HandAvatarParts {
  const group = new THREE.Group();
  group.visible = false;
  const joints: THREE.Mesh[] = [];
  const segments: THREE.Mesh[] = [];
  const rings: THREE.Mesh[] = [];
  const jointWorld: THREE.Vector3[] = [];
  // 11/12/2026 (làn 4): khớp xanh da trời cố định; đoạn tím/nâu tím;
  // `material` truyền vào là material vòng trạng thái (cam khi chụm/cầm).
  const jointMaterial = new THREE.MeshBasicMaterial({
    color: HAND_JOINT_COLOR_HEX,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const segmentMaterials = [HAND_SEGMENT_PURPLE_HEX, HAND_SEGMENT_BROWN_PURPLE_HEX].map(
    (color) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }),
  );
  for (let i = 0; i < 21; i++) {
    const joint = new THREE.Mesh(jointGeo, jointMaterial);
    joint.scale.setScalar(HAND_AVATAR_SCALE_M);
    joint.position.set(0, BENCH_SURFACE_Y + 0.1, 0);
    const ring = new THREE.Mesh(ringGeo, material);
    joint.add(ring);
    rings.push(ring);
    group.add(joint);
    joints.push(joint);
    jointWorld.push(new THREE.Vector3(0, BENCH_SURFACE_Y + 0.1, 0));
  }
  for (let i = 0; i < HAND_LANDMARK_CONNECTIONS.length; i++) {
    const segMat =
      handAvatarSegmentColorHex(i) === HAND_SEGMENT_PURPLE_HEX
        ? segmentMaterials[0]
        : segmentMaterials[1];
    const seg = new THREE.Mesh(segGeo, segMat);
    group.add(seg);
    segments.push(seg);
  }
  return { group, joints, segments, rings, jointWorld, material, jointMaterial, segmentMaterials };
}

/** 11/12/2026 (làn 4): mờ dần đồng bộ khớp + đoạn theo opacity vòng trạng thái. */
function syncHandAvatarOpacity(parts: {
  material: THREE.MeshBasicMaterial;
  jointMaterial: THREE.MeshBasicMaterial;
  segmentMaterials: THREE.MeshBasicMaterial[];
}): void {
  parts.jointMaterial.opacity = parts.material.opacity;
  for (const m of parts.segmentMaterials) m.opacity = parts.material.opacity;
}

/**
 * GĐ3: đặt tư thế một tay ảo theo landmark + điểm tay đã lọc (damp λ=20).
 * Trả về false khi thiếu landmark 9 (không đặt được). Toán gương giữ nguyên
 * GĐ1: x ảnh → −x bàn; y ảnh (xuống) → +y thế giới (lên); z landmark
 * (xa camera = +) → −z bàn (xa người xem = −). Dấu Z là ước lượng tốt nhất
 * — cần kiểm bằng tay thật sau merge.
 */
function poseHandAvatar(
  parts: HandAvatarParts,
  landmarks: Landmark[],
  point: BenchPoint,
  dt: number,
  // 11/12/2026 (làn 4): k = s/sRef — chia độ xòe landmark cho k để cỡ
  // tay ảo hằng số trong không gian mô phỏng (tay xa không nhỏ lại, tay
  // gần không lớn lên). Thiếu/không hợp lệ → k = 1 (hành vi cũ).
  spreadScale = 1,
): boolean {
  const lm9 = landmarks[9];
  if (!lm9) return false;
  const baseY = BENCH_SURFACE_Y + point.heightM;
  const scaleM = handAvatarScaleMForSpread(spreadScale);
  for (let i = 0; i < 21; i++) {
    const lm = landmarks[i];
    if (!lm) continue;
    parts.jointWorld[i].set(
      point.x - (lm.x - lm9.x) * scaleM,
      baseY + (lm9.y - lm.y) * scaleM,
      point.z - (lm.z - lm9.z) * scaleM,
    );
  }
  for (let i = 0; i < 21; i++) {
    const j = parts.joints[i];
    const t = parts.jointWorld[i];
    // 24/12/2026 (linh hoạt): damp khớp λ 20 → 32 (τ 50 → 31 ms) —
    // chồng trễ lọc+damp là gốc ì; đo ẢO đảo chiều RMS lỗi 24,2 →
    // 17,3 mm chỉ riêng thay đổi này, tay yên bước nhảy p95 1,3 →
    // 1,7 mm. Cờ agility tắt giữ λ20. displayPoint vẫn chỉ hiển thị.
    const jointLambda = handAgilityEnabled() ? 32 : 20;
    j.position.x = THREE.MathUtils.damp(j.position.x, t.x, jointLambda, dt);
    j.position.y = THREE.MathUtils.damp(j.position.y, t.y, jointLambda, dt);
    j.position.z = THREE.MathUtils.damp(j.position.z, t.z, jointLambda, dt);
  }
  for (let i = 0; i < HAND_LANDMARK_CONNECTIONS.length; i++) {
    const [a, b] = HAND_LANDMARK_CONNECTIONS[i];
    poseHandAvatarSegment(parts.segments[i], parts.joints[a].position, parts.joints[b].position);
  }
  return true;
}

/**
 * Vòng 19 (§6.9): mờ/sáng tia neural — hàm module-level để handler kéo
 * (nằm trong effect lớn) gọi trực tiếp mà không vướng deps. Chỉ chạm
 * material trong suốt (ống + lõi + halo); hạt photon không trong suốt nên
 * giữ nguyên. Gốc opacity lưu trong userData để khôi phục chính xác.
 */
function setBeamGroupDimmed(group: THREE.Group | null, dim: boolean): void {
  if (!group) return;
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    const mat = mesh.material as THREE.MeshBasicMaterial | undefined;
    if (!mat || !mat.transparent || typeof mat.opacity !== 'number') return;
    if (mat.userData.baseOpacity === undefined) {
      mat.userData.baseOpacity = mat.opacity;
    }
    const base = mat.userData.baseOpacity as number;
    const nextOpacity = dim ? base * 0.5 : base;
    if (Math.abs(mat.opacity - nextOpacity) > 0.001) {
      mat.opacity = nextOpacity;
    }
  });
}
// Mặt phẳng raycast trên mặt bàn thực hành ở đúng y = BENCH_SURFACE_Y = 0.82 m (Mục 3.2 & 5)
const _rayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BENCH_SURFACE_Y);
const _activeDragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BENCH_SURFACE_Y);
const _tempBox3 = new THREE.Box3();
const _dropPoint = new THREE.Vector3();
const _dragIntersect = new THREE.Vector3();
const _lipWorldPos = new THREE.Vector3();
const _surfaceWorldPos = new THREE.Vector3();

/**
 * Tính toán chính xác toạ độ (pourX, pourY) khi nghiêng bình nguồn (góc -0.95 rad)
 * để đầu vòi rót (`pouring_lip`) luôn nằm ngay phía trên miệng bình nhận (không bao giờ rót lệch ra ngoài!).
 */
function computeExactPourPosition(
  srcAsset: AssetDefinition | undefined,
  dstAsset: AssetDefinition | undefined,
  targetX: number,
  targetZ: number,
): { pourX: number; pourY: number; pourZ: number; targetRimY: number } {
  const srcArch = srcAsset?.geometry.proceduralArchetype;
  const dstArch = dstAsset?.geometry.proceduralArchetype;
  const dstHeight =
    dstArch === 'graduated-cylinder'
      ? 0.242
      : dstArch === 'overflow-can'
        ? 0.194
        : dstArch === 'erlenmeyer-flask'
          ? 0.137
          : dstArch === 'beaker-250'
            ? 0.097
            : dstAsset?.geometry.boundingBoxM.height ?? 0.12;

  let lipLocalX = 0.036;
  let lipLocalY = 0.096;
  if (srcArch === 'graduated-cylinder') {
    lipLocalX = 0.0185;
    lipLocalY = 0.241;
  } else if (srcArch === 'beaker-250') {
    lipLocalX = 0.038;
    lipLocalY = 0.096;
  } else if (srcArch === 'erlenmeyer-flask') {
    lipLocalX = 0.018;
    lipLocalY = 0.137;
  } else if (srcAsset) {
    lipLocalX = srcAsset.geometry.boundingBoxM.width * 0.42;
    lipLocalY = srcAsset.geometry.boundingBoxM.height * 0.94;
  }

  // Khi xoay nghiêng quanh trục Z một góc theta = -0.95 rad (~54.4° sang phải +X):
  const theta = -0.95;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const dxLip = lipLocalX * cosT - lipLocalY * sinT;
  const dyLip = lipLocalX * sinT + lipLocalY * cosT;

  // Đặt đầu mỏ rót nằm ngay trên miệng bình nhận (+3.4 cm phía trên vành miệng, lệch tâm -0.6 cm)
  const desiredLipWorldX = targetX - 0.006;
  const desiredLipLocalYAboveBench = dstHeight + 0.034;

  // Vòng 9 (1): vị trí vòi rót — kẹp theo bình NGUỒN (bình di chuyển), không
  // phải bình đích. Bình nghiêng quanh trục Z (theta = -0,95) nên nửa bề rộng
  // theo X = (w·|cos θ| + h·|sin θ|)/2; Z không đổi. Không asset → kẹp điểm.
  const [pourX] = clampToBench({
    positionM: [desiredLipWorldX - dxLip, 0, targetZ],
    halfExtentM: srcAsset
      ? {
          halfX:
            (srcAsset.geometry.boundingBoxM.width * Math.abs(cosT) +
              srcAsset.geometry.boundingBoxM.height * Math.abs(sinT)) /
            2,
          halfZ: srcAsset.geometry.boundingBoxM.depth / 2,
        }
      : undefined,
  });
  const pourY = Math.max(0.055, desiredLipLocalYAboveBench - dyLip);

  return {
    pourX,
    pourY,
    pourZ: targetZ,
    targetRimY: dstHeight,
  };
}

/**
 * Tạo hình học dòng nước thuôn nhỏ khí động học (Aerodynamic Necking Mesh)
 * tuân thủ chặt chẽ định luật bảo toàn khối lượng và phương trình liên tục A(y)*v(y) = const.
 * Bán kính dòng nước giảm từ r_top (tại miệng rót) xuống r_bottom (tại điểm tiếp xúc mặt thoáng).
 */
function createTaperedStreamGeometry(
  curvePoints: THREE.Vector3[],
  radiusTop: number,
  radiusBottom: number,
  radialSegments = 14,
): THREE.BufferGeometry {
  const numRings = curvePoints.length;
  const numVerts = numRings * radialSegments;
  const positions = new Float32Array(numVerts * 3);
  const normals = new Float32Array(numVerts * 3);
  const uvs = new Float32Array(numVerts * 2);
  const indices: number[] = [];

  for (let i = 0; i < numRings; i++) {
    const s = i / (numRings - 1);
    const p = curvePoints[i];
    // Co thắt khí động học theo căn bậc hai gia tốc trọng trường: r(s) = lerp(rTop, rBottom, sqrt(s))
    const r = THREE.MathUtils.lerp(radiusTop, radiusBottom, Math.sqrt(s));

    // Vector tiếp tuyến (tangent)
    const T = new THREE.Vector3();
    if (i === 0) {
      T.subVectors(curvePoints[1], curvePoints[0]).normalize();
    } else if (i === numRings - 1) {
      T.subVectors(curvePoints[numRings - 1], curvePoints[numRings - 2]).normalize();
    } else {
      T.subVectors(curvePoints[i + 1], curvePoints[i - 1]).normalize();
    }

    // Pháp tuyến và phó pháp tuyến (Frenet frame ổn định)
    const up = Math.abs(T.y) > 0.94 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const N = new THREE.Vector3().crossVectors(T, up).normalize();
    const B = new THREE.Vector3().crossVectors(T, N).normalize();

    for (let j = 0; j < radialSegments; j++) {
      const phi = (j / radialSegments) * Math.PI * 2;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      const norm = new THREE.Vector3()
        .addScaledVector(N, cosPhi)
        .addScaledVector(B, sinPhi);
      const vert = new THREE.Vector3().copy(p).addScaledVector(norm, r);

      const vIdx = i * radialSegments + j;
      positions[vIdx * 3] = vert.x;
      positions[vIdx * 3 + 1] = vert.y;
      positions[vIdx * 3 + 2] = vert.z;

      normals[vIdx * 3] = norm.x;
      normals[vIdx * 3 + 1] = norm.y;
      normals[vIdx * 3 + 2] = norm.z;

      uvs[vIdx * 2] = j / radialSegments;
      uvs[vIdx * 2 + 1] = s;
    }
  }

  for (let i = 0; i < numRings - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const nextJ = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = (i + 1) * radialSegments + j;
      const c = (i + 1) * radialSegments + nextJ;
      const d = i * radialSegments + nextJ;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Mô phỏng đường cong dòng chảy chất lỏng chính xác theo quỹ đạo trọng lực (Ballistic Gravity Parabola)
 * và cơ chế phân rã tia thành giọt (Rayleigh-Plateau dripping instability):
 * - Gia tốc trọng trường g lấy live từ kho môi trường (mặc định chuẩn SI 9.80665 m/s²)
 * - Tự động nhận diện chế độ nhỏ giọt (dripping) khi lưu lượng thấp hoặc nghiêng nhẹ (flowRate < 16 ml/s)
 * - Khi lưu lượng lớn: dòng chảy liên tục (continuous laminar stream) uốn cong parabol thon nhỏ dần do gia tốc rơi tự do A1*v1 = A2*v2
 * - Tọa độ điểm bắt đầu chính xác tại mỏ vòi rót (`pouring_lip`)
 * - Tọa độ điểm rơi chính xác tại mặt thoáng chất lỏng bình nhận hoặc mặt bàn kèm sóng va chạm đa pha (splash ripples)
 */
function renderGravitationalFluidStream(params: {
  streamGrp: THREE.Group;
  spoutPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetSurfaceY: number;
  now: number;
  flowRateMlPerSec: number;
  isDrippingOnly?: boolean;
}): void {
  const { streamGrp, spoutPos, targetPos, targetSurfaceY, now, flowRateMlPerSec, isDrippingOnly } = params;
  streamGrp.visible = true;
  streamGrp.position.set(0, 0, 0);

  const g = getGravityMps2(); // m/s² — Vòng 5 (B): g live từ kho môi trường
  const dy = Math.max(0.012, spoutPos.y - targetSurfaceY);
  const dx = targetPos.x - spoutPos.x;
  const dz = targetPos.z - spoutPos.z;

  const v0y = 0.12;  // Vận tốc ban đầu hướng xuống khi nước tràn qua miệng vòi (m/s)
  // Thời gian bay theo phương trình rơi tự do: y = y0 - v0y*t - 0.5*g*t^2
  const tFlight = Math.max(0.06, (-v0y + Math.sqrt(v0y * v0y + 2 * g * dy)) / g);
  const v0x = dx / tFlight;
  const v0z = dz / tFlight;

  // Xây dựng 20 điểm Catmull-Rom cong chính xác theo gia tốc trọng trường Newton
  const curvePoints: THREE.Vector3[] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const t = s * tFlight;
    const px = spoutPos.x + v0x * t;
    const pz = spoutPos.z + v0z * t;
    const py = Math.max(targetSurfaceY, spoutPos.y - v0y * t - 0.5 * g * t * t);
    curvePoints.push(new THREE.Vector3(px, py, pz));
  }

  const outerM = streamGrp.getObjectByName('pour_outer') as THREE.Mesh | undefined;
  const coreM = streamGrp.getObjectByName('pour_core') as THREE.Mesh | undefined;

  const isDripMode = Boolean(isDrippingOnly) || flowRateMlPerSec < 16;
  const pulse = 0.90 + 0.14 * Math.sin(now * 0.035);

  if (isDripMode) {
    if (outerM) outerM.visible = false;
    if (coreM) coreM.visible = false;
  } else {
    // Khí động học dòng rót: r_đỉnh = 3.6mm, r_đáy = 1.8mm (tỉ lệ thuôn 0.50 đúng chuẩn T06)
    if (outerM) {
      outerM.visible = true;
      outerM.geometry.dispose();
      outerM.geometry = createTaperedStreamGeometry(
        curvePoints,
        0.0036 * pulse,
        0.0018 * pulse,
        14,
      );
      outerM.position.set(0, 0, 0);
      outerM.rotation.set(0, 0, 0);
      outerM.scale.set(1, 1, 1);
    }
    if (coreM) {
      coreM.visible = true;
      coreM.geometry.dispose();
      coreM.geometry = createTaperedStreamGeometry(
        curvePoints,
        0.0016 * pulse,
        0.0008 * pulse,
        10,
      );
      coreM.position.set(0, 0, 0);
      coreM.rotation.set(0, 0, 0);
      coreM.scale.set(1, 1, 1);
    }
  }

  // Cập nhật 12 giọt nước rơi nhanh dần đều theo gia tốc trọng trường: s = tau^1.8
  const totalDrops = 12;
  const dropSpeed = isDripMode ? 0.0028 : 0.0048;
  for (let d = 0; d < totalDrops; d++) {
    const drop = streamGrp.getObjectByName(`pour_drop_${d}`) as THREE.Mesh | undefined;
    if (drop) {
      if (isDripMode && d >= 6) {
        drop.visible = false;
        continue;
      }
      drop.visible = true;
      const countUsed = isDripMode ? 6 : totalDrops;
      const tau = ((now * dropSpeed + d / countUsed) % 1);
      const sDrop = Math.pow(tau, 1.8);
      const stepIdx = Math.min(steps - 2, Math.floor(sDrop * (steps - 1)));
      const frac = (sDrop * (steps - 1)) - stepIdx;
      const pt = new THREE.Vector3().lerpVectors(curvePoints[stepIdx], curvePoints[stepIdx + 1], frac);
      drop.position.copy(pt);
      const stretch = isDripMode ? 1.45 + sDrop * 1.15 : 1.15 + sDrop * 0.75;
      const rScale = (isDripMode ? 1.05 : 0.78) * (1 - 0.42 * sDrop);
      drop.scale.set(rScale * pulse, rScale * pulse * stretch, rScale * pulse);
    }
  }

  // 3 Vòng sóng va chạm đồng tâm đa pha khi nước tiếp xúc mặt thoáng
  for (let r = 0; r < 3; r++) {
    const splash = streamGrp.getObjectByName(`pour_splash_${r}`) as THREE.Mesh | undefined;
    if (splash) {
      const rFreq = isDripMode ? 0.0025 : 0.0038;
      const rPhase = ((now * rFreq + r * 0.33) % 1);
      const sScale = isDripMode ? (0.42 + rPhase * 0.85) : (0.55 + rPhase * 1.35);
      splash.position.set(
        targetPos.x,
        targetSurfaceY + 0.0012 + r * 0.0006,
        targetPos.z,
      );
      splash.scale.set(sScale, sScale, 1);
      if (splash.material instanceof THREE.MeshBasicMaterial) {
        splash.material.opacity = (1 - rPhase) * (isDripMode ? 0.65 : 0.88);
      }
    }
  }
}

/**
 * Tạo kết cấu Vòng Vùng Tiếp Cận Mặt Bàn, Vòng Miệng Bình & Vòng Chọn Thiết Bị:
 * Vẽ bằng nét đứt mảnh (setLineDash), trong suốt hoàn toàn ở phần lõi, độ mờ dịu nhẹ (0.18 - 0.42)
 * để chỉ hiển thị tinh tế quanh chân/miệng bình mà không gây rối mắt hay che khuất mực nước bên trong.
 */
let _cachedNeonZoneTex: THREE.CanvasTexture | null = null;
function getFuturisticNeonZoneTexture(): THREE.CanvasTexture {
  if (_cachedNeonZoneTex) return _cachedNeonZoneTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 256;
    const cy = 256;
    ctx.clearRect(0, 0, 512, 512);

    // Vòng nét đứt mảnh tinh tế ở rìa ngoài, phần lõi hoàn toàn trong suốt 100%
    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
    ctx.shadowBlur = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.arc(cx, cy, 236, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _cachedNeonZoneTex = tex;
  return tex;
}

/**
 * Tạo kết cấu Vòng Quay 360° (Theo chiều đứng & Theo mặt bàn):
 * Hiện rõ nét vòng tròn 360° đứt nét kèm vạch chia độ sắc nét, nhưng phần lõi bên trong hoàn toàn trong suốt
 * để không che khuất thiết bị.
 */
let _cachedNeonProtractorTex: THREE.CanvasTexture | null = null;
function getFuturisticNeonProtractorTexture(): THREE.CanvasTexture {
  if (_cachedNeonProtractorTex) return _cachedNeonProtractorTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 256;
    const cy = 256;
    ctx.clearRect(0, 0, 512, 512);

    // 1. Vòng tròn 360° chính: đứt nét hiện rõ, sắc nét
    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowBlur = 6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 4.2;
    ctx.setLineDash([14, 9]);
    ctx.beginPath();
    ctx.arc(cx, cy, 228, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Vòng mảnh định tâm phụ sát rìa trong của vành
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 9]);
    ctx.beginPath();
    ctx.arc(cx, cy, 212, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3. Vạch chia độ 360° rõ nét quanh vành (mỗi 10°, vạch chính mỗi 45°/90°)
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const ang = (i * Math.PI * 2) / 36;
      const isCardinal = i % 9 === 0;
      const isMajor = i % 3 === 0;
      const rIn = isCardinal ? 204 : isMajor ? 210 : 216;
      const rOut = isCardinal ? 236 : 228;
      ctx.strokeStyle = isCardinal
        ? 'rgba(255, 255, 255, 1.0)'
        : isMajor
          ? 'rgba(255, 255, 255, 0.85)'
          : 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = isCardinal ? 2.8 : isMajor ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      ctx.stroke();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _cachedNeonProtractorTex = tex;
  return tex;
}

const _focalBadgeTexCache = new Map<string, THREE.CanvasTexture>();

function getFocalBadgeTexture(
  symbol: "F" | "F'",
  roleVi: string,
  fCm: number,
  colorHex: string,
): THREE.CanvasTexture {
  const cacheKey = `${symbol}_${roleVi}_${fCm}_${colorHex}`;
  const existing = _focalBadgeTexCache.get(cacheKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 168;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 168, 76);

    // Nền kính trong suốt mờ nhẹ đồng bộ chuẩn "Kho chứa"
    ctx.fillStyle = 'rgba(11, 27, 54, 0.38)';
    ctx.beginPath();
    ctx.roundRect(4, 4, 160, 68, 14);
    ctx.fill();

    // Viền phát quang thanh mảnh với bóng neon
    ctx.save();
    ctx.lineWidth = 2.4;
    ctx.shadowColor = colorHex;
    ctx.shadowBlur = 6;
    ctx.strokeStyle = colorHex;
    ctx.stroke();
    ctx.restore();

    // Large crisp symbol F or F' in serif italic textbook font
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold italic 36px "Times New Roman", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 42, 38);

    // Subtitle label: e.g. "Tiêu điểm vật" / "Tiêu điểm ảnh"
    ctx.fillStyle = colorHex;
    ctx.font = 'bold 13px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(roleVi, 74, 30);

    // Coordinate / focal distance: e.g. "f = 10 cm"
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`f = ${Math.abs(fCm)} cm`, 74, 51);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  _focalBadgeTexCache.set(cacheKey, tex);
  return tex;
}

const _stagingLabelTexCache = new Map<string, THREE.CanvasTexture>();

/** Vòng 60: nhãn 1 từ của khay chờ vẽ bằng CanvasTexture (mẫu focal badge). */
function getStagingLabelTexture(text: string): THREE.CanvasTexture {
  const existing = _stagingLabelTexCache.get(text);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = 'rgba(11, 27, 54, 0.45)';
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 84, 16);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#c4b5fd';
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 52px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  _stagingLabelTexCache.set(text, tex);
  return tex;
}

/**
 * Kiểm tra xem một đối tượng 3D và TẤT CẢ các cấp cha (ancestors) của nó lên tới root
 * có đang thực sự hiển thị (visible === true) hay không.
 * Ngăn chặn tuyệt đối raycaster bắt nhầm các tay cầm gizmo con (như mũi tên tilt-pour)
 * khi nhóm cha (tiltRingGrp) đang bị ẩn (visible = false).
 */
function isObjectEffectivelyVisible(
  obj: THREE.Object3D | null | undefined,
  root?: THREE.Object3D | null,
): boolean {
  let curr: THREE.Object3D | null | undefined = obj;
  while (curr) {
    if (!curr.visible) return false;
    if (root && curr === root) break;
    curr = curr.parent;
  }
  return Boolean(curr);
}

/**
 * Tạo cụm Mũi Tên Xoay 2 Chiều (Curved Double-Arrow Handle) gắn trên vành vòng 360°.
 * CHỈ khi người dùng bấm chọn đúng vào các mũi tên này thì mới kích hoạt xoay ('tilt-pour' hoặc 'rotate-y'),
 * còn bấm vào thân thiết bị hay lòng vòng tròn thì di chuyển thiết bị mượt mà trên bàn.
 */
function createCurvedRotationArrowHandle(
  handleType: 'tilt-pour' | 'rotate-y',
  radius: number,
  centerAngleRad: number,
  colorHex: number,
): THREE.Group {
  const handleGrp = new THREE.Group();
  handleGrp.name = `rot_arrow_handle_${handleType}_${Math.round((centerAngleRad * 180) / Math.PI)}`;

  const handleMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.96,
    depthTest: false,
    depthWrite: false,
  });

  const highlightCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
    depthWrite: false,
  });

  // Cung nối ngắn ngay tại vị trí mũi tên
  const arcSpan = 0.34;
  const arcGeo = new THREE.TorusGeometry(
    radius,
    0.0028,
    12,
    24,
    arcSpan,
  );
  const arcMesh = new THREE.Mesh(arcGeo, handleMat);
  arcMesh.rotation.z = centerAngleRad - arcSpan * 0.5;
  arcMesh.renderOrder = 22;
  arcMesh.userData.tinkercadHandle = handleType;
  handleGrp.add(arcMesh);

  // Nút chấm sáng ở tâm cụm mũi tên để dễ nhận biết điểm nắm xoay
  const centerKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.0052, 14, 14),
    highlightCoreMat,
  );
  centerKnob.position.set(
    Math.cos(centerAngleRad) * radius,
    Math.sin(centerAngleRad) * radius,
    0,
  );
  centerKnob.renderOrder = 23;
  centerKnob.userData.tinkercadHandle = handleType;
  handleGrp.add(centerKnob);

  // 2 đầu mũi tên hướng theo tiếp tuyến 2 chiều dọc theo vòng tròn
  const endAngleCCW = centerAngleRad + arcSpan * 0.5;
  const coneCCW = new THREE.Mesh(
    new THREE.ConeGeometry(0.0078, 0.017, 16),
    handleMat,
  );
  coneCCW.position.set(
    Math.cos(endAngleCCW) * radius,
    Math.sin(endAngleCCW) * radius,
    0,
  );
  coneCCW.rotation.z = endAngleCCW;
  coneCCW.renderOrder = 23;
  coneCCW.userData.tinkercadHandle = handleType;
  handleGrp.add(coneCCW);

  const endAngleCW = centerAngleRad - arcSpan * 0.5;
  const coneCW = new THREE.Mesh(
    new THREE.ConeGeometry(0.0078, 0.017, 16),
    handleMat,
  );
  coneCW.position.set(
    Math.cos(endAngleCW) * radius,
    Math.sin(endAngleCW) * radius,
    0,
  );
  coneCW.rotation.z = endAngleCW + Math.PI;
  coneCW.renderOrder = 23;
  coneCW.userData.tinkercadHandle = handleType;
  handleGrp.add(coneCW);

  // Vùng bắt chuột (Hitbox) chỉ bao quanh đúng cụm Mũi Tên Xoay này (không chiếm lòng thiết bị)
  const arrowHitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 12, 12),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    }),
  );
  arrowHitbox.position.set(
    Math.cos(centerAngleRad) * radius,
    Math.sin(centerAngleRad) * radius,
    0,
  );
  arrowHitbox.renderOrder = 28;
  arrowHitbox.userData.tinkercadHandle = handleType;
  handleGrp.add(arrowHitbox);

  return handleGrp;
}

/**
 * Tạo vân gỗ tự nhiên ấm áp cho mặt bàn thí nghiệm (Oak / Walnut Teak)
 * Giúp nổi bật các dụng cụ thủy tinh trong suốt, cột nước và kim loại mà không gây chói mắt.
 */
function createWoodBenchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Nền gỗ sồi ấm (Warm Honey-Oak / Teak)
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, '#9A6232');
    grad.addColorStop(0.5, '#AA6E39');
    grad.addColorStop(1, '#8C5629');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Các thanh ghép mặt bàn gỗ (Plank seams)
    const plankCount = 6;
    const plankH = 512 / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const y0 = p * plankH;
      ctx.fillStyle = p % 2 === 0 ? 'rgba(255, 224, 180, 0.04)' : 'rgba(45, 20, 5, 0.05)';
      ctx.fillRect(0, y0, 1024, plankH);

      // Đường ghép mảnh giữa các tấm gỗ
      ctx.strokeStyle = 'rgba(58, 30, 10, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(1024, y0);
      ctx.stroke();
    }

    // Các đường vân gỗ mảnh chạy dọc theo thớ gỗ
    for (let i = 0; i < 240; i++) {
      const y = (i * 2.15) % 512;
      const alpha = 0.03 + (i % 5) * 0.012;
      ctx.strokeStyle =
        i % 3 === 0
          ? `rgba(62, 31, 10, ${alpha})`
          : `rgba(245, 208, 165, ${alpha * 0.75})`;
      ctx.lineWidth = 1 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 64) {
        const wave = Math.sin(x * 0.008 + i * 0.45) * 3.2;
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// =============================================================================
// CỔNG CHUYỂN KHÔNG GIAN (TRANSPORTER PORTAL)
// Vị trí: Đặt trên mặt bàn thực hành sát Gốc Tọa Độ O(0,0,0) (x = -1.04m, y = 0.8225m, z = -0.22m)
// Mục đích: Tiếp nhận thiết bị được kéo thả hoặc chọn để gửi trả về kho / xóa khỏi bàn
// =============================================================================
export const TRANSPORTER_PORTAL_POSITION = {
  x: -1.04,
  y: BENCH_SURFACE_Y + 0.0025,
  z: -0.22,
};
export const TRANSPORTER_PORTAL_RADIUS = 0.11;
export const TRANSPORTER_PORTAL_TRIGGER_RADIUS = 0.17;

let _cachedTransporterDiscTex: THREE.CanvasTexture | null = null;
function getTransporterPortalDiscTexture(): THREE.CanvasTexture {
  if (_cachedTransporterDiscTex) return _cachedTransporterDiscTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 256;
    const cy = 256;
    ctx.clearRect(0, 0, 512, 512);

    // 1. Cosmic radial nebula glow
    const radialGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 245);
    radialGrad.addColorStop(0.0, 'rgba(224, 242, 254, 0.95)'); // Singularity tâm sáng rực
    radialGrad.addColorStop(0.12, 'rgba(56, 189, 248, 0.78)'); // Cyan phát quang
    radialGrad.addColorStop(0.35, 'rgba(14, 165, 233, 0.48)'); // Xanh dương thiên hà
    radialGrad.addColorStop(0.65, 'rgba(3, 105, 161, 0.28)');  // Vực thẳm vũ trụ
    radialGrad.addColorStop(0.88, 'rgba(15, 23, 42, 0.42)');   // Đêm ngân hà trong suốt
    radialGrad.addColorStop(0.97, 'rgba(56, 189, 248, 0.88)'); // Vành hào quang neon ngoài cùng
    radialGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');          // Chuyển mượt ra viền
    ctx.fillStyle = radialGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 245, 0, Math.PI * 2);
    ctx.fill();

    // 2. Cánh tay thiên hà / vòng xoáy xoắn ốc ma thuật
    ctx.save();
    ctx.lineWidth = 3.5;
    for (let arm = 0; arm < 4; arm++) {
      const baseAngle = (arm * Math.PI) / 2;
      ctx.strokeStyle = arm % 2 === 0 ? 'rgba(56, 189, 248, 0.65)' : 'rgba(125, 211, 252, 0.50)';
      ctx.beginPath();
      for (let step = 0; step <= 80; step++) {
        const t = step / 80;
        const r = 25 + t * 195;
        const theta = baseAngle + t * 2.8;
        const px = cx + r * Math.cos(theta);
        const py = cy + r * Math.sin(theta);
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 3. Vòng quỹ đạo công nghệ vi mô
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, 238, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(14, 165, 233, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([16, 8, 4, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, 175, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, 110, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Các ký hiệu Chevron / Mũi tên năng lượng hướng vào tâm hố sâu
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI * 2) / 12;
      const r = 216;
      const px = cx + r * Math.cos(angle);
      const py = cy + r * Math.sin(angle);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, 6);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _cachedTransporterDiscTex = tex;
  return tex;
}

let _cachedTransporterBeamTex: THREE.CanvasTexture | null = null;
function getTransporterBeamTexture(): THREE.CanvasTexture {
  if (_cachedTransporterBeamTex) return _cachedTransporterBeamTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0.0, 'rgba(56, 189, 248, 0.65)');
    grad.addColorStop(0.2, 'rgba(14, 165, 233, 0.40)');
    grad.addColorStop(0.55, 'rgba(3, 105, 161, 0.18)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
    ctx.lineWidth = 1.2;
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x, 40);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  _cachedTransporterBeamTex = tex;
  return tex;
}

let _cachedTransporterLabelTex: THREE.CanvasTexture | null = null;
function getTransporterLabelTexture(): THREE.CanvasTexture {
  if (_cachedTransporterLabelTex) return _cachedTransporterLabelTex;
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 384, 128);

    const rx = 10;
    const ry = 10;
    const rw = 364;
    const rh = 108;
    const rRadius = 22;

    ctx.save();
    // Nền kính trong suốt mờ ít (frosted translucent glass)
    ctx.fillStyle = 'rgba(11, 27, 54, 0.38)';
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, rRadius);
    ctx.fill();

    // Viền phát quang cyan mảnh tinh tế
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 8;
    ctx.stroke();

    // Duy nhất 1 chữ "Kho chứa"
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f0f9ff';
    ctx.font = 'bold 44px "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Kho chứa', 192, 64);

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _cachedTransporterLabelTex = tex;
  return tex;
}

function createTransporterPortalGroup(): THREE.Group {
  const portalGroup = new THREE.Group();
  portalGroup.name = 'transporter_portal_group';
  portalGroup.position.set(
    TRANSPORTER_PORTAL_POSITION.x,
    TRANSPORTER_PORTAL_POSITION.y,
    TRANSPORTER_PORTAL_POSITION.z,
  );

  const radius = TRANSPORTER_PORTAL_RADIUS;

  // 1. Mặt tròn không gian phẳng áp sát mặt bàn
  const discGeo = new THREE.CircleGeometry(radius, 64);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    map: getTransporterPortalDiscTexture(),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const discMesh = new THREE.Mesh(discGeo, discMat);
  discMesh.name = 'portal_disc';
  discMesh.userData = { isTransporterPortal: true };
  portalGroup.add(discMesh);

  // 2. Vòng phát sáng Neon ngoài cùng
  const outerRingGeo = new THREE.RingGeometry(radius * 0.98, radius * 1.025, 64);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRingMesh.name = 'portal_outer_ring';
  outerRingMesh.position.y = 0.0005;
  portalGroup.add(outerRingMesh);

  // 3. Vòng xoay nghịch chiều bên trong
  const innerRingGeo = new THREE.RingGeometry(radius * 0.58, radius * 0.62, 48);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRingMesh.name = 'portal_inner_ring';
  innerRingMesh.position.y = 0.001;
  portalGroup.add(innerRingMesh);

  // 4. Vòng gợn sóng trung tâm
  const centerRingGeo = new THREE.RingGeometry(radius * 0.22, radius * 0.25, 36);
  centerRingGeo.rotateX(-Math.PI / 2);
  const centerRingMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
  });
  const centerRingMesh = new THREE.Mesh(centerRingGeo, centerRingMat);
  centerRingMesh.name = 'portal_center_ring';
  centerRingMesh.position.y = 0.0015;
  portalGroup.add(centerRingMesh);

  // 5. Cột sáng không gian thẳng đứng dạng hình trụ mờ bán trong suốt
  const beamHeight = 0.18;
  const beamGeo = new THREE.CylinderGeometry(radius * 0.99, radius * 0.99, beamHeight, 36, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    map: getTransporterBeamTexture(),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.name = 'portal_beam';
  beamMesh.position.y = beamHeight / 2;
  portalGroup.add(beamMesh);

  // 6. Nhãn 3D lơ lửng: "Kho chứa" (nền kính trong suốt mờ ít)
  const spriteMat = new THREE.SpriteMaterial({
    map: getTransporterLabelTexture(),
    transparent: true,
    opacity: 0.95,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.name = 'portal_label_sprite';
  sprite.position.set(0, beamHeight + 0.042, 0);
  sprite.scale.set(0.18, 0.06, 1);
  sprite.userData = { isTransporterPortal: true };
  portalGroup.add(sprite);

  // Vùng đón trúng đích raycast vô hình
  const hitGeo = new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, beamHeight + 0.08, 16);
  const hitMat = new THREE.MeshBasicMaterial({
    visible: false,
    transparent: true,
    opacity: 0,
  });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.name = 'portal_hit_target';
  hitMesh.position.y = (beamHeight + 0.08) / 2;
  hitMesh.userData = { isTransporterPortal: true };
  portalGroup.add(hitMesh);

  portalGroup.userData = {
    isTransporterPortal: true,
    isHovered: false,
    warpPulse: 0,
  };

  return portalGroup;
}

/**
 * Vùng đón đặt thiết bị Holographic khi người dùng kéo nơ-ron từ sơ đồ mạng xuống mặt bàn thực hành 3D
 */
function createNeuralPlacementTargetGroup(): THREE.Group {
  const targetGroup = new THREE.Group();
  targetGroup.name = 'neural_placement_target_group';
  targetGroup.visible = false;

  const radius = 0.085;

  // 1. Đĩa phát quang holographic phẳng trên mặt bàn
  const discGeo = new THREE.CircleGeometry(radius, 48);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    map: getFuturisticNeonZoneTexture(),
    color: 0x00f3ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const discMesh = new THREE.Mesh(discGeo, discMat);
  discMesh.name = 'neural_target_disc';
  targetGroup.add(discMesh);

  // 2. Vòng phát sáng Cyan ngoài cùng
  const outerRingGeo = new THREE.RingGeometry(radius * 0.95, radius * 1.08, 48);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRingMesh.name = 'neural_target_outer_ring';
  outerRingMesh.position.y = 0.0006;
  targetGroup.add(outerRingMesh);

  // 3. Vòng phụ tâm (Reticle Ring)
  const innerRingGeo = new THREE.RingGeometry(radius * 0.28, radius * 0.35, 32);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRingMesh.name = 'neural_target_inner_ring';
  innerRingMesh.position.y = 0.0008;
  targetGroup.add(innerRingMesh);

  // 4. Trụ quét holographic thẳng đứng (Holographic Laser Beacon)
  const beaconHeight = 0.26;
  const beaconGeo = new THREE.CylinderGeometry(radius * 0.95, radius * 0.95, beaconHeight, 32, 1, true);
  beaconGeo.translate(0, beaconHeight / 2, 0);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  beaconMesh.name = 'neural_target_beacon';
  targetGroup.add(beaconMesh);

  // 5. Vòng tròn quét trên đỉnh trụ
  const topRingGeo = new THREE.RingGeometry(radius * 0.9, radius * 0.98, 32);
  topRingGeo.rotateX(-Math.PI / 2);
  topRingGeo.translate(0, beaconHeight, 0);
  const topRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const topRingMesh = new THREE.Mesh(topRingGeo, topRingMat);
  topRingMesh.name = 'neural_target_top_ring';
  targetGroup.add(topRingMesh);

  return targetGroup;
}

/**
 * Xây dựng bối cảnh phòng thí nghiệm Khoa học tự nhiên chuẩn OL3D-LAB-ENVIRONMENT-SPEC v2.0:
 * - Phòng 12.0 × 8.0 × 3.6 m, mặt sàn tại y = 0.000 m, gốc O (0, 0, 0) tại tâm sàn
 * - Bàn thực hành 2.40 × 0.75 m, mặt trên ở đúng y = BENCH_SURFACE_Y = 0.82 m, dày 0.04 m (mặt dưới y = 0.78 m)
 * - Bổ sung cửa sổ ánh sáng tự nhiên và tủ dụng cụ ở hậu cảnh tương thích hệ tọa độ y = 0 tại sàn
 */
function buildDaylightScienceClassroom(
  benchTopMat: THREE.MeshStandardMaterial,
  graphics: LabGraphicsSettings = DEFAULT_LAB_GRAPHICS_SETTINGS,
): THREE.Group {
  const roomGroup = buildStandardLabRoomV2(
    DEFAULT_LAB_ROOM_CONFIG,
    benchTopMat,
    graphics,
  );

  // Cửa sổ phòng thí nghiệm ánh sáng dịu gắn trên tường hậu cảnh (tại y = 1.65 m so với sàn y = 0)
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-1.35, BENCH_SURFACE_Y + 0.65, -3.91);

  const winFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
  });
  const winFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 1.15, 0.04),
    winFrameMat,
  );
  windowGroup.add(winFrame);

  const skyGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.54, 1.04),
    new THREE.MeshBasicMaterial({ color: 0x365375 }),
  );
  skyGlass.position.z = 0.022;
  windowGroup.add(skyGlass);

  const mullionV = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 1.08, 0.046),
    winFrameMat,
  );
  windowGroup.add(mullionV);
  const mullionH = new THREE.Mesh(
    new THREE.BoxGeometry(1.58, 0.03, 0.046),
    winFrameMat,
  );
  mullionH.position.y = 0.1;
  windowGroup.add(mullionH);
  roomGroup.add(windowGroup);

  // Tủ gỗ đựng dụng cụ thí nghiệm ở hậu cảnh (giảm độ dày 0.1m xuống còn 0.28m)
  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(1.55, 0.9, -3.70);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6e4726,
    roughness: 0.58,
    metalness: 0.05,
  });
  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.8, 0.28),
    woodMat,
  );
  cabinetGroup.add(cabBody);
  roomGroup.add(cabinetGroup);

  return roomGroup;
}

export interface ViewportTerminal {
  terminalId: string;
  polarity: 'pos' | 'neg' | null;
  label: string;
  worldPos: THREE.Vector3;
}

/**
 * Vòng 13 (1c) — Liệt kê mọi terminal nối dây của một thiết bị (dedupe theo
 * terminalId: mesh post và hitbox vô hình cùng chỉ một chốt).
 */
export function collectInstanceTerminals(group: THREE.Group): ViewportTerminal[] {
  const byId = new Map<string, ViewportTerminal>();
  group.traverse((obj) => {
    const tid = obj.userData?.terminalId as string | undefined;
    if (!obj.userData?.interactiveTerminal || !tid) return;
    if (byId.has(tid)) return;
    const worldPos = new THREE.Vector3();
    obj.getWorldPosition(worldPos);
    byId.set(tid, {
      terminalId: tid,
      polarity: (obj.userData.terminalPolarity as 'pos' | 'neg' | null) ?? null,
      label: (obj.userData.terminalLabel as string) || tid,
      worldPos,
    });
  });
  return Array.from(byId.values());
}

/**
 * Vòng 13 (1c) — Nhãn hiển thị của một terminal: ưu tiên bảng terminal của
 * solver (RES/RHE/DMM/PSU), rồi userData.terminalLabel của mesh (OLP),
 * cuối cùng là terminalId.
 */
export function getTerminalLabelFromGroup(
  group: THREE.Group | undefined,
  arch: string,
  terminalId: string,
): string {
  const spec = getCircuitTerminalSpec(arch, terminalId);
  if (spec) return spec.labelVi;
  const mesh = group?.getObjectByName(`terminal_${terminalId}`);
  const label = mesh?.userData?.terminalLabel as string | undefined;
  return label ?? terminalId;
}

// Vòng 16 §3 (C-20): modal báo cáo điểm — lazy để không vào chunk chính
// (LabViewport3D đã nằm trong chunk lazy; modal + autoGrader + preset
// Socrates đi cùng chunk đó khi mở). Mẫu PrivacyPolicyModal (Vòng 15).
const GradeReportModal = React.lazy(() =>
  import('../components/modals/GradeReportModal').then((m) => ({
    default: m.GradeReportModal,
  })),
);

export const LabViewport3D: React.FC<LabViewport3DProps> = ({
  instances,
  assetsMap,
  selectedInstanceId,
  selectedCatalogAsset,
  environment,
  isStudentMode = false,
  studentCurrentHint,
  relevantAssetIds,
  isTeacherCameraDisabled = false,
  onTeacherCameraDisabledChange,
  toolMode,
  viewMode,
  showGrid,
  showAxes,
  showLabels,
  showDimensions,
  isFullscreen,
  isDarkMode = false,
  isGuideOpen = true,
  isNeuralGuideEnabled,
  onToggleGuide,
  onSelectInstance,
  onUpdateInstanceTransform,
  onInstanceElevated,
  onPhysicalDockInteraction,
  onQuickLabAction,
  onDeleteInstance,
  onUpdateInstanceState,
  onHandButtonAnchors,
  onHandSliderAnchors,
  onHandTerminalAnchors,
  onHandValveAnchors,
  handWorkflowAssetIds,
  circuitWires = [],
  onUpdateCircuitWires,
  onDispenseWaterVolume,
  onContinuousPourTransfer,
  onDropAssetIntoScene,
  onToolModeChange,
  onViewModeChange,
  onToggleGrid,
  onToggleAxes,
  onToggleLabels,
  onToggleDimensions,
  onToggleFullscreen,
  onResetScene,
  onNotify,
  toasts = [],
  onDismissToast,
  showDetailedGuides,
  onToggleDetailedGuides,
  studentGuidedStep,
  onChangeGuidedStep,
}) => {
  const { lang, t } = useLanguage();
  // B3: ngon ngu hien tai cho cac callback dang ky 1 lan (drag/pointer,
  // collectLiveMeasurementChips) — t() se ket lang cu neu capture o [] deps.
  const langRef = useRef(lang);
  langRef.current = lang;
  // Vòng 60: nhãn khay chờ vẽ chữ theo ngôn ngữ hiện hành.
  useEffect(() => {
    const mat = stagingLabelMatRef.current;
    if (!mat) return;
    mat.map = getStagingLabelTexture(translate(lang, 'layout.stagingTrayLabel'));
    mat.needsUpdate = true;
  }, [lang]);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  // Vòng 62 (§2.2): cờ 1 lần cho đếm xoay camera — 'start' bật khi kéo bằng
  // chuột thật, 'change' đầu tiên đếm +1 rồi tắt, 'end' tắt (bấm không di
  // chuyển không đếm — D-6).
  const orbitMouseDragArmedRef = useRef(false);
  const transformRef = useRef<TransformControls | null>(null);
  const instanceObjectsRef = useRef<Map<string, THREE.Group>>(new Map());
  const singleAssetGroupRef = useRef<THREE.Group | null>(null);
  const benchGroupRef = useRef<THREE.Group | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const axesHelperRef = useRef<THREE.AxesHelper | null>(null);
  const selectionBoxHelperRef = useRef<THREE.BoxHelper | null>(null);
  const selectionRingRef = useRef<THREE.Mesh | null>(null);
  // Đợt 3A: vòng nổi một thiết bị đích của bước hiện tại.
  const guideTargetRingRef = useRef<THREE.Mesh | null>(null);
  const guideTargetInstanceIdRef = useRef<string | null>(null);
  // GĐ1 (Iron Man §2.9): tầng trực quan tay — ref chỉ đọc/ghi ngoài React.
  // handCursorRef: vị trí tay đã lọc mới nhất từ panel (mỗi khung hình);
  // handHeldRef: instanceId vật đang cầm bằng tay (App báo qua event).
  // GĐ3: point2/landmarks2 = tay thứ hai; heldPoint = điểm tay DẪN
  // (tay đang cầm vật — có thể là tay 2 khi thứ tự cầm đảo nhau).
  const handCursorRef = useRef<{
    point: BenchPoint | null;
    /** Ngày 2: điểm HIỂN THỊ tay ảo (đã lọc + dự đoán bù trễ có trần).
     *  Chỉ poseHandAvatar đọc trường này; mọi đường logic đọc `point`. */
    displayPoint: BenchPoint | null;
    grabbing: boolean;
    /** Vòng 46: tay đang chụm (kể cả chụm trượt) — tô cam nhạt, khác cam đặc khi cầm được. */
    pinching: boolean;
    landmarks: Landmark[] | null;
    /** 11/12/2026 (làn 4): k = s/sRef tay 1 (chuẩn hóa cỡ tay ảo). */
    spreadScale: number;
    lastSeenMs: number;
    point2: BenchPoint | null;
    /** Ngày 2: điểm hiển thị tay ảo 2 (như displayPoint). */
    displayPoint2: BenchPoint | null;
    grabbing2: boolean;
    /** Vòng 46: tay 2 đang chụm (như pinching của tay 1). */
    pinching2: boolean;
    landmarks2: Landmark[] | null;
    spreadScale2: number;
    lastSeen2Ms: number;
    heldPoint: BenchPoint | null;
    aimPoint: BenchPoint | null;
    // GĐ4: đo độ trễ tay→vật đầu-cuối — cursorSeq tăng mỗi sự kiện cursor;
    // cursorReceivedAtMs = frameAtMs panel dispatch (performance.now);
    // latencySeqApplied = seq đã đo độ trễ ở lần render trước.
    cursorSeq: number;
    cursorReceivedAtMs: number;
    latencySeqApplied: number;
    // GĐ1 14/12/2026 (làn B2): đặt chính xác / clutch nghỉ tay.
    fineMode: boolean;
    clutchActive: boolean;
  }>({
    point: null,
    displayPoint: null,
    grabbing: false,
    pinching: false,
    landmarks: null,
    spreadScale: 1,
    lastSeenMs: 0,
    point2: null,
    displayPoint2: null,
    grabbing2: false,
    pinching2: false,
    landmarks2: null,
    spreadScale2: 1,
    lastSeen2Ms: 0,
    heldPoint: null,
    aimPoint: null,
    cursorSeq: 0,
    cursorReceivedAtMs: 0,
    latencySeqApplied: 0,
    fineMode: false,
    clutchActive: false,
  });
  // Ngày 2: bộ dự đoán điểm hiển thị từng tay (chỉ tay ảo, xem import).
  const handDisplayPredictorRef = useRef(new HandDisplayPredictor());
  const handDisplayPredictor2Ref = useRef(new HandDisplayPredictor());
  // GĐ4 (thắng 7): tia neural đang mờ vì tay cầm vật hay không (edge-triggered
  // để không chạm material mỗi khung — xem handleHandCursor).
  const handBeamDimRef = useRef(false);
  // GĐ4 (thắng 7): camera tay đang bật hay không — bật thì thẻ hướng dẫn tự
  // thu thành pill (tiền lệ Vòng 19: một cột chỉ một panel mở rộng).
  const [handCameraOn, setHandCameraOn] = useState(false);
  const handHeldRef = useRef<string | null>(null);
  // Vòng 52: neo cầm lúc chụm (App chuyển tiếp qua 'openlab:hand-grab-state')
  // — vật damp về applyGrabDelta(anchor), không nhảy tâm về heldPoint thô.
  // handDropGhostRef: điểm đáp dự đoán của vật vừa buông — hiện đĩa ma ở
  // đó trong lúc rơi (HAND_DROP_GHOST_MS) để học sinh thấy vật sẽ rơi xuống đâu.
  const handGrabAnchorRef = useRef<HandGrabAnchor | null>(null);
  const handDropGhostRef = useRef<(HandDropGhost & { atMs: number }) | null>(null);
  // Vòng 30b (GĐ5b, G8): xoay 2 tay — App quyết đích xoay (dispatch
  // 'openlab:hand-rotate-target'); viewport chỉ damp yaw của đích đó về
  // targetYawRad (λ=36 như tay xoay 'rotate-y' của chuột), không tự quyết
  // đích. targetYawRad neo từ rotation.y hiện tại của Object3D lúc nhận
  // đích (như startYawRad của tcDrag) để tiếp nối mượt.
  const handRotateTargetRef = useRef<{ instanceId: string; targetYawRad: number } | null>(null);
  // Vòng 59 (RS-S-9): dấu hiệu chặn tại vật — vòng tại chân vật + nhãn
  // ngắn phía trên vật. A3: App chuyển tiếp effect 'dispatch-rotate-
  // blocked-sign' (vật con đang gắn đang cầm, thử xoay VẬT). G6: panel
  // phát 'openlab:hand-viewport-rotate-blocked' khi thử xoay KHUNG NHÌN
  // lúc đang cầm — vật đích là vật đang cầm (handHeldRef). Tối đa 1 dấu
  // hiệu cùng lúc (1 ref duy nhất; dấu hiệu mới thay dấu hiệu cũ).
  const rotateBlockedSignRef = useRef<{ instanceId: string; reason: 'a3' | 'g6' } | null>(null);
  const rotateBlockedRingRef = useRef<THREE.Mesh | null>(null);
  const [rotateBlockedSignLabel, setRotateBlockedSignLabel] = useState<{
    instanceId: string;
    reason: 'a3' | 'g6';
    x: number;
    y: number;
  } | null>(null);
  // Vòng 51: xoay KHUNG NHÌN 2 tay — home của phiên xoay (yaw góc goal
  // offset lúc bắt đầu + góc đã tích lũy, độ). null = chưa có phiên đang
  // xoay (panel đã kết thúc phiên hoặc chuột vừa orbit). Chip hướng + góc
  // tích lũy hiện khi đang xoay; ẩn ~1 s sau khi kết thúc (timeout riêng).
  const viewportRotateHomeRef = useRef<{ homeYawRad: number; accumulatedDeg: number } | null>(null);
  const [viewportRotateChip, setViewportRotateChip] = useState<{
    dir: 'left' | 'right';
    deg: number;
    atEdge: boolean;
  } | null>(null);
  const viewportRotateChipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 24/12 tối: vệt cung hướng xoay lóe ~600 ms khi bắt đầu/đổi chiều
  // (user yêu cầu), tự mờ biến mất, không phải nhãn chữ thường trực.
  const [viewportRotateFlash, setViewportRotateFlash] = useState<{
    dir: 'left' | 'right';
    key: number;
  } | null>(null);
  const viewportRotateFlashDirRef = useRef<'left' | 'right' | null>(null);
  const viewportRotateActiveUntilRef = useRef(0);
  // Vòng 67: trạng thái cạnh LIVE của viewport (tính tại nhịp sync) + flash
  // 1,5 s sau tap + mức exploded + FX bền (vòng flash/xung dây/vòng cung).
  const liveEdgeResultRef = useRef<LiveEdgeResult>({
    live: new Set(),
    ready: new Set(),
    liveSignalByEdgeId: new Map(),
    hintByEdgeId: new Map(),
  });
  const prevLiveEdgeIdsRef = useRef<Set<string>>(new Set());
  const prevLiquidLevelRef = useRef<Map<string, number>>(new Map());
  const lastTareAtRef = useRef<Map<string, number>>(new Map());
  const lastTapRef = useRef<{ edgeIds: string[]; atMs: number } | null>(null);
  const flashRef = useRef<{ edgeIds: Set<string>; untilMs: number; label: string }>({
    edgeIds: new Set(),
    untilMs: 0,
    label: '',
  });
  const explodeTRef = useRef<number>(0);
  const wireCurvesRef = useRef<
    Array<{ curve: THREE.CatmullRomCurve3; wire: CircuitWire; tooLong: boolean }>
  >([]);
  const v67FxRef = useRef<{
    group: THREE.Group;
    flashRings: THREE.Mesh[];
    wirePulses: THREE.Mesh[];
    explodeArcBase: THREE.Mesh;
    explodeArc: THREE.Mesh;
    explodeArcT: number;
  } | null>(null);
  const [flashLabel, setFlashLabel] = useState<{ text: string; x: number; y: number } | null>(
    null,
  );
  const [explodeLabels, setExplodeLabels] = useState<
    Array<{ text: string; x: number; y: number }>
  >([]);
  const handAvatarRef = useRef<{
    group: THREE.Group;
    joints: THREE.Mesh[];
    segments: THREE.Mesh[];
    rings: THREE.Mesh[];
    jointWorld: THREE.Vector3[];
    material: THREE.MeshBasicMaterial;
    jointMaterial: THREE.MeshBasicMaterial;
    segmentMaterials: THREE.MeshBasicMaterial[];
    ghostDisc: THREE.Mesh;
    ghostLine: THREE.Mesh;
  } | null>(null);
  // GĐ3: tay ảo thứ hai (không có bóng đáp riêng — bóng đáp chỉ theo vật
  // đang cầm, gắn ở tay chính).
  const handAvatar2Ref = useRef<HandAvatarParts | null>(null);
  // GĐ3: mốc thao tác camera thủ công gần nhất (xoay/chuột) — zoom tay bỏ
  // qua sự kiện trong 300 ms sau đó để không giật lại camera người dùng.
  const lastManualOrbitMsRef = useRef(0);
  const snapTargetRingRef = useRef<THREE.Mesh | null>(null);
  // Vòng 60: material nhãn khay chờ (đổi texture khi đổi ngôn ngữ) + vòng
  // ứng cử tay (mesh riêng, không chiếm selectionRingRef) + trạng thái vòng
  // snap tay (verdict chỉ tính lại khi cursorSeq đổi — ĐK-6 QĐ-56) + hint
  // tay đang giữ kênh activeDockHint (để chỉ ghi khi đổi, chuột thắng khi kéo).
  const stagingLabelMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const handCandidateRingRef = useRef<THREE.Mesh | null>(null);
  const handSnapRef = useRef<{
    seq: number;
    verdict: HandRedockVerdict | null;
    grace: number;
    showing: boolean;
  }>({ seq: -1, verdict: null, grace: 0, showing: false });
  const handHintRef = useRef<string | null>(null);
  const pouringStreamRef = useRef<THREE.Group | null>(null);
  const tinkercadGizmoRef = useRef<THREE.Group | null>(null);
  const vesselZonesGroupRef = useRef<THREE.Group | null>(null);
  const opticalAssemblyGroupRef = useRef<THREE.Group | null>(null);
  const neuralSynapseBeamGroupRef = useRef<THREE.Group | null>(null);
  const transporterPortalRef = useRef<THREE.Group | null>(null);
  const neuralPlacementTargetRef = useRef<THREE.Group | null>(null);
  const neuralDragPreviewGroupRef = useRef<{ assetId: string; root: THREE.Group } | null>(null);
  const dynamicWireDragGroupRef = useRef<THREE.Group | null>(null);
  const wireDragRef = useRef<{
    isDragging: boolean;
    pointerId: number | null;
    sourceInstanceId: string | null;
    sourceArchetype: string | null;
    /** Vòng 13 (1c): terminal nguồn của dây đang kéo (vd 'com', 'a', 'pos'). */
    sourceTerminalId: string | null;
    sourcePolarity: 'pos' | 'neg' | null;
    startWorldPos: THREE.Vector3;
    currentWorldPos: THREE.Vector3;
    snappedTargetPos: THREE.Vector3 | null;
    snappedTargetInstanceId: string | null;
    /** Vòng 13 (1c): terminal đích đã snap (vd 'v', 'b', 'neg'). */
    snappedTargetTerminalId: string | null;
    snappedTargetPolarity: 'pos' | 'neg' | null;
  }>({
    isDragging: false,
    pointerId: null,
    sourceInstanceId: null,
    sourceArchetype: null,
    sourceTerminalId: null,
    sourcePolarity: null,
    startWorldPos: new THREE.Vector3(),
    currentWorldPos: new THREE.Vector3(),
    snappedTargetPos: null,
    snappedTargetInstanceId: null,
    snappedTargetTerminalId: null,
    snappedTargetPolarity: null,
  });
  const [pendingWireConnection, setPendingWireConnection] = useState<{
    sourceInstId: string;
    sourceArch: string;
    /** Vòng 13 (1c): terminal nguồn của dây chờ nối. */
    sourceTerminalId: string;
    /** Vòng 13 (1c): nhãn terminal nguồn (hiện trong banner chờ nối). */
    sourceLabel: string;
    polarity: 'pos' | 'neg' | null;
  } | null>(null);
  const pendingWireConnectionRef = useRef<{
    sourceInstId: string;
    sourceArch: string;
    sourceTerminalId: string;
    sourceLabel: string;
    polarity: 'pos' | 'neg' | null;
  } | null>(null);
  pendingWireConnectionRef.current = pendingWireConnection;
  const tinkercadDragRef = useRef<{
    mode: 'elevate-y' | 'tilt-pour' | 'rotate-y' | null;
    instanceId: string | null;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startLocalY: number;
    targetLocalY: number;
    targetTiltRad: number;
    startYawRad: number;
    targetYawRad: number;
    liveSourceMl: number;
    initialSourceMl: number;
    activeTargetId: string | null;
    liveTargetMl: number;
    initialTargetMl: number;
    pouredTotalMl: number;
    spilledTotalMl: number;
    /** P1-1 21/12: nguồn chưa đo mực — nghiêng không rót/tràn giả. */
    sourceUnknown: boolean;
    /** P1-2 21/12: sổ mực từng đích trong phiên (đổi đích quay lại
     *  không đọc state cũ chưa kịp cập nhật). */
    targetLedgerMl: Record<string, number>;
    lastTapElevateMs: number;
    lastObjectTapMs: number;
    lastTappedInstanceId: string | null;
  }>({
    mode: null,
    instanceId: null,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startLocalY: 0,
    targetLocalY: 0,
    targetTiltRad: 0,
    startYawRad: 0,
    targetYawRad: 0,
    liveSourceMl: 0,
    initialSourceMl: 0,
    activeTargetId: null,
    liveTargetMl: 0,
    initialTargetMl: 0,
    pouredTotalMl: 0,
    spilledTotalMl: 0,
    sourceUnknown: false,
    targetLedgerMl: {},
    lastTapElevateMs: 0,
    lastObjectTapMs: 0,
    lastTappedInstanceId: null,
  });
  const activePourAnimRef = useRef<{
    sourceId: string;
    targetId: string;
    startTimeMs: number;
    durationMs: number;
    pourX: number;
    pourY: number;
    pourZ: number;
    targetX: number;
    targetRimY: number;
    targetZ: number;
    settleX: number;
    settleZ: number;
    srcStartScaleY: number;
    srcEndScaleY: number;
    dstStartScaleY: number;
    dstEndScaleY: number;
  } | null>(null);
  const activeDispenseAnimRef = useRef<{
    dispenserId: string;
    targetId: string;
    startTimeMs: number;
    durationMs: number;
    dstStartScaleY: number;
    dstEndScaleY: number;
    dispStartScaleY: number;
    dispEndScaleY: number;
  } | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});

  // Smooth camera transition targets
  const cameraGoalPosRef = useRef<THREE.Vector3 | null>(null);
  const cameraGoalTargetRef = useRef<THREE.Vector3 | null>(null);

  // Direct physical drag state
  const dragStateRef = useRef<{
    isDragging: boolean;
    instanceId: string | null;
    grabOffsetX: number;
    grabOffsetZ: number;
    targetPos: THREE.Vector3;
    lastX: number;
    lastZ: number;
    velX: number;
    velZ: number;
    hoverTargetInstanceId: string | null;
    hoverSlot: PhysicalDockTargetSlot;
    hoverHint: string | null;
  }>({
    isDragging: false,
    instanceId: null,
    grabOffsetX: 0,
    grabOffsetZ: 0,
    targetPos: new THREE.Vector3(),
    lastX: 0,
    lastZ: 0,
    velX: 0,
    velZ: 0,
    hoverTargetInstanceId: null,
    hoverSlot: 'bench',
    hoverHint: null,
  });

  // Mutable refs for event handlers inside WebGL lifecycle
  const instancesRef = useRef(instances);
  instancesRef.current = instances;
  const assetsMapRef = useRef(assetsMap);
  assetsMapRef.current = assetsMap;
  // Vòng 9 (1): kẹp điểm thả vật vào bàn theo MÉP bbox (không chỉ tâm).
  // Vật điểm (không tìm thấy asset) giữ đúng giới hạn cũ ±1,15/±0,435.
  // Vật mới thả chưa xoay nên rotationRadY mặc định 0.
  const clampDropPoint = (x: number, z: number, assetId?: string): [number, number] => {
    const asset = assetId ? assetsMapRef.current.get(assetId) : undefined;
    return clampToBench({ positionM: [x, 0, z], bboxM: asset?.geometry.boundingBoxM });
  };
  const selectedInstanceIdRef = useRef(selectedInstanceId);
  selectedInstanceIdRef.current = selectedInstanceId;
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const toolModeRef = useRef(toolMode);
  toolModeRef.current = toolMode;
  const isStudentModeRef = useRef(isStudentMode);
  isStudentModeRef.current = isStudentMode;
  const onSelectInstanceRef = useRef(onSelectInstance);
  onSelectInstanceRef.current = onSelectInstance;
  const onUpdateTransformRef = useRef(onUpdateInstanceTransform);
  onUpdateTransformRef.current = onUpdateInstanceTransform;
  // Vá lỗ P0-2: mirror callback báo nâng gizmo cho handler pointer đăng
  // ký một lần (cùng mẫu onUpdateTransformRef ở trên).
  const onInstanceElevatedRef = useRef(onInstanceElevated);
  onInstanceElevatedRef.current = onInstanceElevated;
  // Vòng 75: trạng thái lượt đo photogate theo máng (module B3 giữ log;
  // instanceState là bản chiếu cho inspector/guard đọc).
  const photogateRunsRef = useRef(new Map<string, PhotogateRunState>());
  const photogateBallPrevXRef = useRef(new Map<string, number>());
  const photogateSettlingRef = useRef(new Set<string>());
  const photogateLaneToastRef = useRef(new Set<string>());
  const photogateTrackPosRef = useRef(new Map<string, [number, number, number]>());
  const photogateBallToastAtRef = useRef(0);
  const onPhysicalDockRef = useRef(onPhysicalDockInteraction);
  onPhysicalDockRef.current = onPhysicalDockInteraction;
  const onQuickLabActionRef = useRef(onQuickLabAction);
  onQuickLabActionRef.current = onQuickLabAction;
  const onDeleteInstanceRef = useRef(onDeleteInstance);
  onDeleteInstanceRef.current = onDeleteInstance;
  const onUpdateInstanceStateRef = useRef(onUpdateInstanceState);
  onUpdateInstanceStateRef.current = onUpdateInstanceState;
  // Vòng 61 (tap-3D): callback neo nút (App) + neo hiện tại + khung hover.
  const onHandButtonAnchorsRef = useRef(onHandButtonAnchors);
  onHandButtonAnchorsRef.current = onHandButtonAnchors;
  const handButtonAnchorsRef = useRef<HandButtonAnchor[]>([]);
  const handButtonFramesRef = useRef<Map<string, THREE.LineSegments>>(new Map());
  // GĐ1 14/12/2026 (tích hợp): neo slider + trạng thái trực quan dwell
  // nút / kéo slider / ý định thí điểm — chỉ ref, vẽ trong vòng lặp
  // animation + nhãn chiếu trong updateProjectedOverlays (tối đa 1 nhãn
  // GĐ1 tại một thời điểm, trong trần ≤3 nhãn của lộ trình).
  const onHandSliderAnchorsRef = useRef(onHandSliderAnchors);
  onHandSliderAnchorsRef.current = onHandSliderAnchors;
  const handSliderAnchorsRef = useRef<HandSliderAnchor[]>([]);
  // Iron Man Ngày 3: neo cọc/van + trạng thái kéo dây/dwell van trực quan.
  const onHandTerminalAnchorsRef = useRef(onHandTerminalAnchors);
  onHandTerminalAnchorsRef.current = onHandTerminalAnchors;
  const handTerminalAnchorsRef = useRef<HandTerminalAnchor[]>([]);
  const onHandValveAnchorsRef = useRef(onHandValveAnchors);
  onHandValveAnchorsRef.current = onHandValveAnchors;
  const handValveAnchorsRef = useRef<HandValveAnchor[]>([]);
  const handWireDragRef = useRef<{
    source: { instanceId: string; terminalId: string; labelShortVi: string };
    hover: HandWireHover | null;
  } | null>(null);
  const handValveDwellRef = useRef<{
    valveId: string;
    instanceId: string;
    progress: number;
  } | null>(null);
  const gd1WireRingRef = useRef<THREE.Mesh | null>(null);
  const handDwellRef = useRef<{
    buttonId: string;
    instanceId: string;
    progress: number;
  } | null>(null);
  // Iron Man Ngày 4: đang vặn núm cổ tay (vòng đầy quanh núm + nhãn
  // clutch khi hết tầm cổ tay).
  const handKnobRef = useRef<{
    buttonId: string;
    instanceId: string;
    clutchNeeded: boolean;
  } | null>(null);
  const handSliderDragRef = useRef<{
    sliderId: string;
    instanceId: string;
    active: boolean;
    value: number;
  } | null>(null);
  const handIntentPilotRef = useRef(new HandIntentPilot());
  const handIntentRef = useRef<HandIntentOutput>({ kind: 'abstain', reason: 'not-evaluated' });
  const handVelRef = useRef<{ x: number; y: number; z: number; atMs: number; px: number; py: number; pz: number } | null>(null);
  const gd1DwellRingRef = useRef<THREE.Mesh | null>(null);
  const gd1DwellBucketRef = useRef(-1);
  const gd1SliderRingRef = useRef<THREE.Mesh | null>(null);
  const gd1IntentRingRef = useRef<THREE.Mesh | null>(null);
  const gd1IntentGhostRef = useRef<THREE.Mesh | null>(null);
  const gd1FineRingRef = useRef<THREE.Mesh | null>(null);
  const [gd1Label, setGd1Label] = useState<{ text: string; x: number; y: number } | null>(null);
  // Vòng 13 (1c): danh sách dây + callback nối dây (mẫu onUpdateInstanceStateRef).
  const circuitWiresRef = useRef(circuitWires);
  circuitWiresRef.current = circuitWires;
  const onUpdateCircuitWiresRef = useRef(onUpdateCircuitWires);
  onUpdateCircuitWiresRef.current = onUpdateCircuitWires;

  // Vòng 14 (1g) — dual-write OLP → bước 3: dây đèn↔nguồn trong
  // scene.circuitWires là nguồn sự thật duy nhất (boolean cũ đã xoá).
  // Đặt ở component-body để cả pointer handlers (useEffect) lẫn panel
  // quang học (render) đều dùng được.
  const findLampAndPsu = () => {
    const lampInst = instancesRef.current.find(
      (i) =>
        i.visible &&
        assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
          'optical-lamp',
    );
    const psuInst = instancesRef.current.find(
      (i) =>
        i.visible &&
        assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
          'optical-power-supply',
    );
    return { lampInst, psuInst };
  };
  /** Dây đèn↔nguồn cùng cực đã có trong circuitWires chưa? */
  const lampWireConnected = (polarity: 'pos' | 'neg') => {
    const { lampInst, psuInst } = findLampAndPsu();
    if (!lampInst || !psuInst) return false;
    return circuitWiresRef.current.some(
      (w) =>
        (w.from.instanceId === psuInst.instanceId &&
          w.from.terminalId === polarity &&
          w.to.instanceId === lampInst.instanceId &&
          w.to.terminalId === polarity) ||
        (w.to.instanceId === psuInst.instanceId &&
          w.to.terminalId === polarity &&
          w.from.instanceId === lampInst.instanceId &&
          w.from.terminalId === polarity),
    );
  };
  const plugLampWire = (polarity: 'pos' | 'neg') => {
    const { lampInst, psuInst } = findLampAndPsu();
    if (!lampInst || !psuInst || !onUpdateCircuitWiresRef.current) return;
    if (lampWireConnected(polarity)) return;
    const wire: CircuitWire = {
      id: crypto.randomUUID(),
      from: { instanceId: psuInst.instanceId, terminalId: polarity },
      to: { instanceId: lampInst.instanceId, terminalId: polarity },
      color: wireColorFor(polarity, polarity),
    };
    onUpdateCircuitWiresRef.current([...circuitWiresRef.current, wire]);
  };
  const unplugLampWire = (polarity: 'pos' | 'neg') => {
    const { lampInst, psuInst } = findLampAndPsu();
    if (!lampInst || !psuInst || !onUpdateCircuitWiresRef.current) return;
    // Vòng 54: vị ngữ tháo dây dùng chung với harness (wireUnplug.ts).
    onUpdateCircuitWiresRef.current(
      removeLampPolarityWire(
        circuitWiresRef.current,
        polarity,
        lampInst.instanceId,
        psuInst.instanceId,
      ),
    );
  };
  /** Vòng 14 (3b): toast ngay khi tạo dây sai jack — KHÔNG import solver
   * vào viewport (bài học Vòng 12); chỉ kiểm tra thang đo hiện tại của
   * đồng hồ: thang A/DCA dùng com+10a, thang V/DCV/Ω dùng com+v (cùng
   * luật inactiveTerminalsOf của solveWiredCircuit). */
  const warnWrongJackIfAny = (from: CircuitTerminalRef, to: CircuitTerminalRef) => {
    for (const ref of [from, to]) {
      const meterInst = instancesRef.current.find((i) => i.instanceId === ref.instanceId);
      if (!meterInst) continue;
      const arch = assetsMapRef.current.get(meterInst.assetId)?.geometry.proceduralArchetype;
      if (arch !== 'digital-multimeter') continue;
      const mode = meterInst.instanceState.multimeterMode;
      const isCurrentRange = mode === 'A' || mode === 'DCA';
      const wrong =
        (isCurrentRange && ref.terminalId === 'v') ||
        (!isCurrentRange && ref.terminalId === '10a');
      if (wrong) {
        notifyInstrumentFeedback(translate(langRef.current, 'vp.w.wrongJackHint'), 'vp.w.wrongJackHint', undefined, 'warning');
      }
    }
  };
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const onContinuousPourRef = useRef(onContinuousPourTransfer);
  onContinuousPourRef.current = onContinuousPourTransfer;
  const onToggleLabelsRef = useRef(onToggleLabels);
  onToggleLabelsRef.current = onToggleLabels;

  const triggerDispenseVisualAnimation = useCallback(
    (targetInstanceId: string, volumeMl: number, mode: 'add' | 'set') => {
      const dispenserInst = instancesRef.current.find(
        (i) =>
          i.visible &&
          assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
            'water-dispenser',
      );
      const targetInst = instancesRef.current.find(
        (i) => i.instanceId === targetInstanceId,
      );
      if (!dispenserInst || !targetInst) return;
      const targetAsset = assetsMapRef.current.get(targetInst.assetId);
      const targetArch = targetAsset?.geometry.proceduralArchetype;
      const maxCap =
        targetArch === 'overflow-can'
          ? 210
          : targetAsset?.scientificProperties.capacity?.value ?? 100;
      // Ngày 5 R1: thiếu state = Chưa đo, không bịa nửa dung tích.
      const curMl = knownLiquidMl(targetInst.instanceState);
      if (curMl === null) return;
      const dispCurMl = knownLiquidMl(dispenserInst.instanceState) ?? 0;
      const desiredMl =
        mode === 'set'
          ? Math.max(0, Math.min(maxCap, volumeMl))
          : Math.max(0, Math.min(maxCap, curMl + Math.min(volumeMl, dispCurMl)));
      const deltaAdded = Math.max(0, desiredMl - curMl);
      const dispEndMl = Math.max(0, dispCurMl - (mode === 'add' ? deltaAdded : 0));

      activeDispenseAnimRef.current = {
        dispenserId: dispenserInst.instanceId,
        targetId: targetInst.instanceId,
        startTimeMs: performance.now(),
        durationMs: 1050,
        dstStartScaleY: THREE.MathUtils.clamp((curMl / maxCap) / 0.5, 0.06, 2.08),
        dstEndScaleY: THREE.MathUtils.clamp((desiredMl / maxCap) / 0.5, 0.06, 2.08),
        dispStartScaleY: THREE.MathUtils.clamp((dispCurMl / 1000) / 0.5, 0.06, 2.0),
        dispEndScaleY: THREE.MathUtils.clamp((dispEndMl / 1000) / 0.5, 0.06, 2.0),
      };
      requestRenderRef.current();
    },
    [],
  );

  const triggerPourVisualAnimation = useCallback(
    (
      sourceId: string,
      targetArchetype: 'graduated-cylinder' | 'beaker-250' | 'overflow-can',
      _amountMl?: number,
    ) => {
      const srcInst = instancesRef.current.find((i) => i.instanceId === sourceId);
      const dstInst = instancesRef.current.find(
        (i) =>
          i.visible &&
          i.instanceId !== sourceId &&
          assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
            targetArchetype,
      );
      if (!srcInst || !dstInst) return;
      const srcAsset = assetsMapRef.current.get(srcInst.assetId);
      const dstAsset = assetsMapRef.current.get(dstInst.assetId);
      const srcCap =
        srcAsset?.geometry.proceduralArchetype === 'overflow-can'
          ? 210
          : srcAsset?.scientificProperties.capacity?.value ?? 100;
      const dstCap =
        dstAsset?.geometry.proceduralArchetype === 'overflow-can'
          ? 210
          : dstAsset?.scientificProperties.capacity?.value ?? 100;
      const srcCurMl = knownLiquidMl(srcInst.instanceState);
      const dstCurMl = knownLiquidMl(dstInst.instanceState);
      if (srcCurMl === null || dstCurMl === null) return;
      const maxBatch = targetArchetype === 'overflow-can' ? 50 : 20;
      const pourAmt = Math.max(0, Math.min(maxBatch, srcCurMl, dstCap - dstCurMl));
      // Nếu bình nguồn hết nước hoặc bình nhận đã đầy thì không nghiêng rót nước
      if (pourAmt <= 0.2) return;

      const ox = dstInst.transform.positionM[0];
      const oz = dstInst.transform.positionM[2];
      const kin = computeExactPourPosition(srcAsset, dstAsset, ox, oz);
      // Vòng 9 (1): vị trí bình nguồn sau khi rót — kẹp theo bbox bình nguồn.
      const [settleAnimX, settleAnimZ] = clampToBench({
        positionM: [ox - 0.105, 0, oz + 0.022],
        bboxM: srcAsset?.geometry.boundingBoxM,
        rotationRadY: srcInst.transform.rotationRad[1] ?? 0,
      });
      activePourAnimRef.current = {
        sourceId,
        targetId: dstInst.instanceId,
        startTimeMs: performance.now(),
        durationMs: 1120,
        pourX: kin.pourX,
        pourY: kin.pourY,
        pourZ: kin.pourZ,
        targetX: ox,
        targetRimY: kin.targetRimY,
        targetZ: oz,
        settleX: settleAnimX,
        settleZ: settleAnimZ,
        srcStartScaleY: THREE.MathUtils.clamp((srcCurMl / srcCap) / 0.5, 0.08, 2.0),
        srcEndScaleY: THREE.MathUtils.clamp(((srcCurMl - pourAmt) / srcCap) / 0.5, 0.0, 2.0),
        dstStartScaleY: THREE.MathUtils.clamp((dstCurMl / dstCap) / 0.5, 0.08, 2.0),
        dstEndScaleY: THREE.MathUtils.clamp(((dstCurMl + pourAmt) / dstCap) / 0.5, 0.08, 2.0),
      };
      requestRenderRef.current();
    },
    [],
  );

  // Phím tắt Delete / Backspace để xóa nhanh thiết bị đang chọn trên bàn mô phỏng 3D
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        (e.target as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      const selId = selectedInstanceIdRef.current;
      if (selId && onQuickLabActionRef.current && viewModeRef.current === 'lab-scene') {
        e.preventDefault();
        setViewportContextMenu(null);
        onQuickLabActionRef.current('delete-instance', selId);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    
    // Phím tắt 'M' bật/tắt Thấu kính Khảo sát Đa thang đo Trực vị 3D
    const handleLensKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key === 'm' || e.key === 'M') {
        const active = inSituMicroscopicLens.toggle();
        if (active) {
          const selId = selectedInstanceIdRef.current;
          if (selId) {
            const obj = instanceObjectsRef.current.get(selId);
            if (obj) {
              inSituMicroscopicLens.setTargetPosition(obj.position.x, obj.position.y, obj.position.z);
            }
          }
        }
      } else if (e.key === 'l' || e.key === 'L') {
        onToggleLabelsRef.current?.();
      }
    };
    window.addEventListener('keydown', handleLensKey);

    const handleToggleLensEvent = (e?: any) => {
      const active = inSituMicroscopicLens.toggle();
      if (active && e?.detail?.targetPos) {
        inSituMicroscopicLens.setTargetPosition(e.detail.targetPos[0], e.detail.targetPos[1], e.detail.targetPos[2]);
      }
    };
    window.addEventListener('openlab:toggle-in-situ-lens', handleToggleLensEvent);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keydown', handleLensKey);
      window.removeEventListener('openlab:toggle-in-situ-lens', handleToggleLensEvent);
    };
  }, []);

  // Vòng 7 (B) — WCAG 2.1.1: phím xoay/pan camera khi focus trong viewport.
  // Mũi tên đã dùng để di chuyển vật đang chọn (Vòng 6, App.tsx) nên KHÔNG
  // tái dùng: chỉ khi KHÔNG có vật nào được chọn thì mũi tên mới xoay camera
  // (ngang/dọc ±5°/lần, Shift ±15°), PageUp/PageDown dolly ra/vào.
  // W/A/S/D pan camera MỌI LÚC (đã grep: chưa handler nào dùng các phím này).
  // Chỉ chạm camera + orbit.target, rồi orbit.update(); KHÔNG gọi setScene,
  // KHÔNG gọi reconcile.
  useEffect(() => {
    const handleCameraKeys = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        (e.target as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const mount = mountRef.current;
      if (!mount || !mount.contains(document.activeElement)) return;
      const orbit = orbitRef.current;
      const camera = cameraRef.current;
      if (!orbit || !camera) return;
      const isWASD =
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD';
      const isArrow =
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown';
      const isDolly = e.key === 'PageUp' || e.key === 'PageDown';
      if (!isWASD && !isArrow && !isDolly) return;
      // Mũi tên/PageUp/PageDown: có vật được chọn → để App.tsx (Vòng 6)
      // di chuyển vật, không xoay camera.
      if ((isArrow || isDolly) && selectedInstanceIdRef.current) return;
      e.preventDefault();
      const target = orbit.target;
      if (isWASD) {
        const step = e.shiftKey ? 0.15 : 0.05;
        const dir =
          e.code === 'KeyW'
            ? 'w'
            : e.code === 'KeyA'
              ? 'a'
              : e.code === 'KeyS'
                ? 's'
                : 'd';
        const next = panCamera(
          { x: camera.position.x, y: camera.position.y, z: camera.position.z },
          { x: target.x, y: target.y, z: target.z },
          dir,
          step,
        );
        camera.position.set(next.camera.x, next.camera.y, next.camera.z);
        target.set(next.target.x, next.target.y, next.target.z);
      } else if (isArrow) {
        const step = THREE.MathUtils.degToRad(e.shiftKey ? 15 : 5);
        const yaw = e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0;
        const pitch = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const off = rotateCameraOffset(
          {
            x: camera.position.x - target.x,
            y: camera.position.y - target.y,
            z: camera.position.z - target.z,
          },
          yaw,
          pitch,
        );
        camera.position.set(target.x + off.x, target.y + off.y, target.z + off.z);
      } else {
        const off = dollyCameraOffset(
          {
            x: camera.position.x - target.x,
            y: camera.position.y - target.y,
            z: camera.position.z - target.z,
          },
          e.key === 'PageUp' ? 0.9 : 1 / 0.9,
          orbit.minDistance,
          orbit.maxDistance,
        );
        camera.position.set(target.x + off.x, target.y + off.y, target.z + off.z);
      }
      orbit.update();
      requestRenderRef.current();
    };
    window.addEventListener('keydown', handleCameraKeys);
    return () => window.removeEventListener('keydown', handleCameraKeys);
  }, []);

  // Vòng 7 (B) — WCAG 1.1.1: mô tả cảnh cho trình đọc màn hình.
  // - Danh sách nhìn thấy được (toggle ở toolbar) dùng instances trực tiếp.
  // - Text sr-only (aria-describedby của mount div) dùng bản debounce 500 ms
  //   để kéo vật không spam cập nhật text; tính bằng useMemo.
  // - Live region riêng (aria-live="polite") chỉ báo sự kiện rời rạc
  //   (chọn / thêm / xóa / đặt vật xuống), tối đa 1 thông báo/500 ms.
  const [isSceneSummaryVisible, setIsSceneSummaryVisible] = useState(false);
  const [debouncedInstances, setDebouncedInstances] = useState<SceneInstance[]>(instances);
  const [sceneLiveMessage, setSceneLiveMessage] = useState('');
  const lastSceneAnnounceAtRef = useRef(0);
  const pendingSceneAnnounceRef = useRef<{
    msg: string;
    timer: ReturnType<typeof setTimeout> | null;
  }>({ msg: '', timer: null });
  const announceSceneEvent = useCallback((msg: string) => {
    const now = Date.now();
    const elapsed = now - lastSceneAnnounceAtRef.current;
    if (elapsed >= 500) {
      lastSceneAnnounceAtRef.current = now;
      setSceneLiveMessage(msg);
      return;
    }
    pendingSceneAnnounceRef.current.msg = msg;
    if (pendingSceneAnnounceRef.current.timer === null) {
      pendingSceneAnnounceRef.current.timer = setTimeout(() => {
        pendingSceneAnnounceRef.current.timer = null;
        lastSceneAnnounceAtRef.current = Date.now();
        setSceneLiveMessage(pendingSceneAnnounceRef.current.msg);
      }, 500 - elapsed);
    }
  }, []);
  // Ref để handler kéo-thả (đăng ký 1 lần lúc mount) gọi được announcer mới nhất.
  const announceSceneEventRef = useRef(announceSceneEvent);
  announceSceneEventRef.current = announceSceneEvent;

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedInstances(instances), 500);
    return () => window.clearTimeout(t);
  }, [instances]);

  const sceneSummaryLines = useMemo(
    () => buildSceneSummaryLines(debouncedInstances, assetsMap, lang),
    [debouncedInstances, assetsMap, lang],
  );

  // Số vật cho tiêu đề panel nhìn thấy được — tính từ instances trực tiếp
  // (không debounce) để khớp với danh sách đang hiển thị.
  const sceneSummaryLiveCount = useMemo(
    () => buildSceneSummaryLines(instances, assetsMap, lang).length,
    [instances, assetsMap, lang],
  );

  // Thông báo rời rạc: chọn vật.
  const prevSelectedIdRef = useRef<string | null>(selectedInstanceId);
  useEffect(() => {
    const prev = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedInstanceId;
    if (selectedInstanceId && selectedInstanceId !== prev) {
      const inst = instances.find((i) => i.instanceId === selectedInstanceId);
      if (inst) {
        announceSceneEvent(t('vp.l.selected', { name: sceneInstanceDisplayName(inst, assetsMap) }));
      }
    }
  }, [selectedInstanceId, instances, assetsMap, announceSceneEvent]);

  // Thông báo rời rạc: thêm / xóa vật (so tên theo instanceId, bỏ lần đầu).
  const prevSceneNamesRef = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    const next = new Map<string, string>();
    for (const inst of instances) {
      if (inst.visible) next.set(inst.instanceId, sceneInstanceDisplayName(inst, assetsMap));
    }
    const prev = prevSceneNamesRef.current;
    prevSceneNamesRef.current = next;
    if (!prev) return;
    for (const [id, name] of next) {
      if (!prev.has(id)) announceSceneEvent(t('vp.l.added', { name }));
    }
    for (const [id, name] of prev) {
      if (!next.has(id)) announceSceneEvent(t('vp.l.removed', { name }));
    }
  }, [instances, assetsMap, announceSceneEvent]);

  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const [hoveredEquipment, setHoveredEquipment] =
    useState<HoveredEquipmentTooltip | null>(null);
  const [cameraReadout, setCameraReadout] = useState<{
    azimuthDeg: number;
    elevationDeg: number;
    distanceM: number;
  }>({ azimuthDeg: 0, elevationDeg: 28, distanceM: 0.92 });
  const [loadingCount, setLoadingCount] = useState<number>(0);
  const [simulatedError, setSimulatedError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [activeDockHint, setActiveDockHint] = useState<string | null>(null);
  const [showCylinderMagnifier, setShowCylinderMagnifier] = useState<boolean>(false);
  const [magnifierTiltDeg, setMagnifierTiltDeg] = useState<number>(0);
  const [isHoveringShelf, setIsHoveringShelf] = useState<boolean>(false);
  const isHoveringShelfRef = useRef<boolean>(false);
  const hoveredShelfXRef = useRef<number | null>(null);
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(() =>
    labSoundEngine.isMuted(),
  );
  const [hoveredTerminal, setHoveredTerminal] = useState<{
    instanceId: string;
    polarity: 'pos' | 'neg' | null;
    label: string;
    screenX: number;
    screenY: number;
    isConnected: boolean;
    /** Vòng 13 (1c): đầu dây bên kia (vd 'Bộ nguồn (−)') — hiện trong chip hover. */
    connectedTo?: string;
    /** Vòng 14 (3a): dây trên chốt này dài quá 0,70 m (solver coi là chưa cắm). */
    isTooLong?: boolean;
    /** Vòng 14 (3b): đồng hồ đang ở thang đo không dùng jack này. */
    isWrongJack?: boolean;
  } | null>(null);
  const [viewportContextMenu, setViewportContextMenu] = useState<{
    instanceId: string;
    asset: AssetDefinition;
    customLabel?: string;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (!viewportContextMenu) return;
    const closeMenu = () => setViewportContextMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [viewportContextMenu]);

  useEffect(() => {
    return labSoundEngine.subscribe((muted) => {
      setIsSoundMuted(muted);
    });
  }, []);

  // ===========================================================================
  // OL3D-LAB-ENVIRONMENT-SPEC v2.0 STATE: Coordinate Settings, 13 Physical Env Vars,
  // Separate Graphics Settings, Dual Clocks (Vietnam realClock + simulationClock) & Event Logs
  // ===========================================================================
  const [showEnvSpecModal, setShowEnvSpecModal] = useState<boolean>(false);
  const [isOpticsLensDrawerOpen, setIsOpticsLensDrawerOpen] = useState<boolean>(false);
  const [isOpticsAdjustDrawerOpen, setIsOpticsAdjustDrawerOpen] = useState<boolean>(false);
  const [isOpticsGuideModalOpen, setIsOpticsGuideModalOpen] = useState<boolean>(false);

  // Danh sách thiết bị tạm lưu trong Kho chứa (Cổng chuyển) & trạng thái mở Modal danh sách
  const [warehouseItems, setWarehouseItems] = useState<WarehouseStoredItem[]>([]);
  const [isWarehouseModalOpen, setIsWarehouseModalOpen] = useState<boolean>(false);

  // Bảng Giới thiệu Mối liên kết Nơ-ron Tri thức: Mặc định ĐÓNG (Chỉ mở khi người dùng chuột phải hoặc bấm nút)
  const [isNeuralSynapseIntroOpen, setIsNeuralSynapseIntroOpen] = useState<boolean>(false);
  const [neuralBusSignals, setNeuralBusSignals] = useState(() =>
    neuralConnectionEngine.getActiveSignals(),
  );
  const [neuralCausalInferences, setNeuralCausalInferences] = useState(() =>
    neuralConnectionEngine.computeCausalInferences(),
  );

  useEffect(() => {
    return neuralConnectionEngine.subscribeToBus((sigs, infs) => {
      setNeuralBusSignals(sigs);
      setNeuralCausalInferences(infs);
    });
  }, []);

  // Cỡ chữ hiển thị thông số đo trên các dụng cụ (Mặc định 1.25 = 125% lớn rõ, cho phép tăng/giảm từ 0.80 đến 2.20)
  const [readoutFontScale, setReadoutFontScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1.25;
    try {
      const saved = window.localStorage.getItem('ol3d_readout_font_scale_v1');
      if (saved) {
        const parsed = parseFloat(saved);
        if (!Number.isNaN(parsed) && parsed >= 0.75 && parsed <= 2.4) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return 1.25;
  });

  const updateReadoutFontScale = useCallback((nextScale: number) => {
    const clamped = Number(THREE.MathUtils.clamp(nextScale, 0.8, 2.2).toFixed(2));
    setReadoutFontScale(clamped);
    try {
      window.localStorage.setItem('ol3d_readout_font_scale_v1', String(clamped));
    } catch {
      // ignore storage errors
    }
  }, []);

  const adjustReadoutFontScale = useCallback(
    (delta: number) => {
      setReadoutFontScale((prev) => {
        const clamped = Number(THREE.MathUtils.clamp(prev + delta, 0.8, 2.2).toFixed(2));
        try {
          window.localStorage.setItem('ol3d_readout_font_scale_v1', String(clamped));
        } catch {
          // ignore storage errors
        }
        return clamped;
      });
    },
    [],
  );

  const [coordSettings, setCoordSettings] = useState<CoordinateDisplaySettings>(
    () => DEFAULT_COORDINATE_DISPLAY_SETTINGS,
  );
  const [envVars, setEnvVars] = useState<
    Record<EnvironmentVariableId, EnvironmentVariableDefinition>
  >(() => INITIAL_ENVIRONMENT_VARIABLES);
  // Vòng 75: mirror envVars cho wiring photogate trong vòng render (g
  // môi trường quyết mô hình lăn — cùng nguồn guard WF-04 đọc).
  const envVarsRef = useRef(envVars);
  envVarsRef.current = envVars;
  const [graphicsSettings, setGraphicsSettings] = useState<LabGraphicsSettings>(
    () => DEFAULT_LAB_GRAPHICS_SETTINGS,
  );
  const [clockState, setClockState] = useState<LabClockState>(() => ({
    realClock: {
      ...formatVietnamDateTime(new Date()),
      timeZone: 'Asia/Ho_Chi_Minh',
    },
    simulationClock: {
      elapsedSeconds: 0,
      status: 'running',
      speedMultiplier: 1,
      lastTickEpochMs: Date.now(),
    },
  }));
  const [eventLogs, setEventLogs] = useState<LabEventLog[]>(() => {
    const initTime = formatVietnamDateTime(new Date());
    return [
      {
        eventId: 'evt-init-v2',
        eventType: 'SESSION_INIT',
        realTimestampUtc: initTime.isoUtc,
        localTimestamp: initTime.localDateTime,
        simulationElapsedSeconds: 0,
        summaryVi:
          'Khởi tạo Môi trường Phòng thí nghiệm 3D (12×8×3.6 m, Sàn y=0, Bàn thực hành y=0.82 m, Gốc O(0,0,0)).',
      },
    ];
  });
  // Vòng 6 (B): ảnh mirror của eventLogs để tính điểm xAPI (bước đã pass /
  // tổng bước) mà không cần đưa eventLogs vào deps của appendLabEventLog.
  const eventLogsRef = useRef<LabEventLog[]>(eventLogs);
  eventLogsRef.current = eventLogs;
  // Vòng 70 (D2): bộ tích lũy điểm theo lần thử — cập nhật tại điểm ghi
  // duy nhất appendLabEventLog, thay cửa sổ 50 mục cho việc chấm điểm.
  const [gradeAcc, setGradeAcc] = useState<GradeAccumulatorState>(() =>
    createGradeAccumulator(),
  );
  // Gương ref cho refreshGuidePilot (deps hẹp) đọc điểm/lần thử mới nhất
  // khi publish tiến độ lớp; cập nhật mỗi render như eventLogsRef.
  const gradeAccRef = useRef<GradeAccumulatorState>(gradeAcc);
  gradeAccRef.current = gradeAcc;
  const [customCalibrationPoint, setCustomCalibrationPoint] = useState<{
    label: string;
    worldM: [number, number, number];
  } | null>(null);
  const [distancePointA, setDistancePointA] = useState<{
    label: string;
    worldM: [number, number, number];
  }>({
    label: getDistancePointLabels(lang, BENCH_SURFACE_Y).pointA,
    worldM: [0, 0, 0],
  });
  const [distancePointB, setDistancePointB] = useState<{
    label: string;
    worldM: [number, number, number];
  }>({
    label: getDistancePointLabels(lang, BENCH_SURFACE_Y).pointB,
    worldM: [0, BENCH_SURFACE_Y, 0],
  });
  // Vòng 16 §5 (1): nhãn 2 điểm đo bị cũ khi đổi ngôn ngữ (useState chỉ
  // lấy t() lúc khởi tạo) — tính lại nhãn khi lang đổi, giữ nguyên worldM.
  useEffect(() => {
    const labels = getDistancePointLabels(lang, BENCH_SURFACE_Y);
    setDistancePointA((prev) => ({ ...prev, label: labels.pointA }));
    setDistancePointB((prev) => ({ ...prev, label: labels.pointB }));
  }, [lang]);

  const worldCoordHelperRef = useRef<THREE.Group | null>(null);

  // ===========================================================================
  // 3D VIDEO RECORDING & AUTOMATIC EXPERIMENT STEP MILESTONE ENGINE
  // ===========================================================================
  const [isRecordingVideo, setIsRecordingVideo] = useState<boolean>(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState<boolean>(false);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState<number>(0);
  const [recordedMilestonesCount, setRecordedMilestonesCount] =
    useState<number>(0);
  const [completedRecordingSession, setCompletedRecordingSession] =
    useState<LabRecordingSession | null>(null);
  const [showVideoRecorderModal, setShowVideoRecorderModal] =
    useState<boolean>(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeStreamRef = useRef<MediaStream | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingElapsedRef = useRef<number>(0);
  const recordingStartedAtVnRef = useRef<string>('');
  const activeMilestonesRef = useRef<RecordedStepMilestone[]>([]);
  const recentMilestoneBannerRef = useRef<{
    stepNumber: number;
    title: string;
    triggeredAtElapsedSec: number;
  } | null>(null);
  const lastAutoSignatureRef = useRef<string>('');
  const clockStateRef = useRef(clockState);
  clockStateRef.current = clockState;
  const environmentRef = useRef(environment);
  environmentRef.current = environment;
  const studentHintRef = useRef(studentCurrentHint);
  studentHintRef.current = studentCurrentHint;

  const collectLiveMeasurementChips = useCallback((): {
    chips: LabLiveMeasurementChip[];
    summaryText: string;
  } => {
    const chips: LabLiveMeasurementChip[] = [];
    for (const inst of instancesRef.current) {
      if (!inst.visible) continue;
      const asset = assetsMapRef.current.get(inst.assetId);
      if (!asset) continue;
      const arch = asset.geometry.proceduralArchetype;
      const isMeasurementDevice =
        arch === 'electronic-balance' ||
        arch === 'graduated-cylinder' ||
        arch === 'overflow-can' ||
        arch === 'beaker-250' ||
        arch === 'water-dispenser' ||
        arch === 'thermometer' ||
        arch === 'spring-dynamometer' ||
        arch === 'vernier-caliper' ||
        arch === 'digital-multimeter' ||
        arch === 'galvanometer' ||
        arch === 'semicircular-slab' ||
        arch === 'optical-microscope' ||
        Boolean(htmlEquipmentModuleRegistry.getModule(asset.assetId));

      if (!isMeasurementDevice) continue;
      const { readoutBadge, isDigitalScale } = computeLiveEquipmentReadout(
        inst,
        asset,
        // Vòng 7 (B): U cho thang A (R = U/I) — điện áp đặt nguồn gần nhất.
        arch === 'digital-multimeter'
          ? findNearestSourceVoltageV(inst, instancesRef.current, assetsMapRef.current)
          : null,
        langRef.current,
      );
      if (readoutBadge) {
        chips.push({
          label: inst.customLabel || asset.name[langRef.current],
          valueText: readoutBadge,
          isHighlight:
            isDigitalScale || inst.instanceId === selectedInstanceIdRef.current,
        });
      }
    }
    const summaryText =
      chips.length > 0
        ? chips.map((c) => `${c.label}: ${c.valueText}`).join(' · ')
        : translate(langRef.current, 'vp.n.observing');
    return { chips, summaryText };
  }, []);

  const recordStepMilestoneInternal = useCallback(
    (stepTitle: string, silent = false) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return;

      const { summaryText } = collectLiveMeasurementChips();
      const nextStepNum = activeMilestonesRef.current.length + 1;
      const elapsed = recordingElapsedRef.current;
      const vnNow = formatVietnamDateTime(new Date()).localDateTime;

      const thumbUrl = captureMilestoneThumbnail({
        webglCanvas: renderer.domElement,
        renderer,
        scene,
        camera,
        experimentTitle: environmentRef.current.name.vi,
        stepNumber: nextStepNum,
        stepTitle,
        measurementsSummary: summaryText,
        elapsedSec: elapsed,
      });

      const milestone: RecordedStepMilestone = {
        id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        stepNumber: nextStepNum,
        elapsedSec: Number(elapsed.toFixed(1)),
        realTimeVn: vnNow,
        title: stepTitle,
        measurementsSummary: summaryText,
        thumbnailDataUrl: thumbUrl,
      };

      activeMilestonesRef.current = [...activeMilestonesRef.current, milestone];
      setRecordedMilestonesCount(activeMilestonesRef.current.length);
      recentMilestoneBannerRef.current = {
        stepNumber: nextStepNum,
        title: stepTitle,
        triggeredAtElapsedSec: elapsed,
      };

      if (!silent) {
        labSoundEngine.play('camera-shutter', 0.85);
        onNotify(
          translate(langRef.current, 'vp.n.savedStep', { n: formatLocalizedNumber(nextStepNum, 0, langRef.current), time: formatRecTime(elapsed), title: stepTitle }),
          'info',
        );
      }
    },
    [collectLiveMeasurementChips, onNotify],
  );

  const handleStartVideoRecording = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) {
      onNotify(translate(langRef.current, 'vp.n.recNotReady'), 'warning');
      return;
    }

    try {
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }

      const compCanvas = document.createElement('canvas');
      compCanvas.width = 1280;
      compCanvas.height = 720;
      compositeCanvasRef.current = compCanvas;
      const compCtx = compCanvas.getContext('2d');

      recordedChunksRef.current = [];
      activeMilestonesRef.current = [];
      recordingElapsedRef.current = 0;
      setRecordingElapsedSec(0);
      setRecordedMilestonesCount(0);
      const vnStart = formatVietnamDateTime(new Date()).localDateTime;
      recordingStartedAtVnRef.current = vnStart;

      // Vẽ khung hình đầu tiên trước khi khởi động MediaRecorder
      renderer.render(scene, camera);
      if (compCtx) {
        const { chips } = collectLiveMeasurementChips();
        drawCompositeRecordingFrame({
          ctx: compCtx,
          width: 1280,
          height: 720,
          webglCanvas: renderer.domElement,
          experimentTitle: environmentRef.current.name.vi,
          realTimeVn: vnStart,
          simTimeText: formatSimulationDuration(
            clockStateRef.current.simulationClock.elapsedSeconds,
          ),
          recordingElapsedSec: 0,
          currentStepHint: studentHintRef.current,
          liveChips: chips,
          recentMilestone: null,
          includeHudOverlay: true,
        });
      }

      // Chụp tự động Bước 1 (Bố trí ban đầu)
      recordStepMilestoneInternal(
        studentHintRef.current
          ? `Khởi đầu: ${studentHintRef.current}`
          : 'Bước khởi đầu — Bố trí dụng cụ thí nghiệm trên bàn',
        true,
      );

      const { chips: initChips, summaryText: initSummary } =
        collectLiveMeasurementChips();
      lastAutoSignatureRef.current = `${studentHintRef.current || ''}|${initSummary}|${initChips.length}`;

      const stream = compCanvas.captureStream(30);
      try {
        const audioTracks = labSoundEngine.getRecordingAudioTracks();
        audioTracks.forEach((track) => stream.addTrack(track));
      } catch {
        // Ignore if audio track attachment is not supported
      }
      compositeStreamRef.current = stream;
      labSoundEngine.play('record-start', 0.9);

      const { mimeType } = getSupportedVideoMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, {
            mimeType,
            videoBitsPerSecond: 4_500_000,
          })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const { mimeType: defaultMime, fileExtension } =
          getSupportedVideoMimeType();
        const finalMime = recorder.mimeType || defaultMime || 'video/webm';
        const blob =
          recordedChunksRef.current.length > 0
            ? new Blob(recordedChunksRef.current, { type: finalMime })
            : null;
        const url = blob ? URL.createObjectURL(blob) : null;

        const finalSession: LabRecordingSession = {
          sessionId: `rec-${Date.now()}`,
          experimentTitle: environmentRef.current.name.vi,
          startedAtVn: recordingStartedAtVnRef.current,
          durationSec: Math.max(1, Math.round(recordingElapsedRef.current)),
          videoBlob: blob,
          videoUrl: url,
          mimeType: finalMime,
          fileExtension,
          milestones: [...activeMilestonesRef.current],
        };

        setCompletedRecordingSession(finalSession);
        setShowVideoRecorderModal(true);
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setIsRecordingVideo(true);
      setIsRecordingPaused(false);

      // Vòng lặp 30 FPS cập nhật khung hình tổng hợp (3D + Băng thông số dụng cụ)
      let lastTickMs = performance.now();
      recordingTimerRef.current = window.setInterval(() => {
        const nowMs = performance.now();
        const dtSec = Math.min(0.2, Math.max(0, (nowMs - lastTickMs) / 1000));
        lastTickMs = nowMs;

        const rec = mediaRecorderRef.current;
        if (!rec || rec.state !== 'recording') return;

        recordingElapsedRef.current += dtSec;
        setRecordingElapsedSec(Math.floor(recordingElapsedRef.current));

        if (rendererRef.current && sceneRef.current && cameraRef.current) {
          rendererRef.current.render(sceneRef.current, cameraRef.current);
          const ctx2d = compositeCanvasRef.current?.getContext('2d');
          if (ctx2d) {
            const { chips } = collectLiveMeasurementChips();
            drawCompositeRecordingFrame({
              ctx: ctx2d,
              width: 1280,
              height: 720,
              webglCanvas: rendererRef.current.domElement,
              experimentTitle: environmentRef.current.name.vi,
              realTimeVn: clockStateRef.current.realClock.localDateTime,
              simTimeText: formatSimulationDuration(
                clockStateRef.current.simulationClock.elapsedSeconds,
              ),
              recordingElapsedSec: recordingElapsedRef.current,
              currentStepHint: studentHintRef.current,
              liveChips: chips,
              recentMilestone: recentMilestoneBannerRef.current,
              includeHudOverlay: true,
            });
          }
        }
      }, 33);

      onNotify(
        translate(langRef.current, 'vp.n.recording'),
        'success',
      );
    } catch (err) {
      onNotify(
        translate(langRef.current, 'vp.n.recFail', { err: err instanceof Error ? err.message : translate(langRef.current, 'vp.n.browserNoSupport') }),
        'error',
      );
    }
  }, [collectLiveMeasurementChips, onNotify, recordStepMilestoneInternal]);

  const handlePauseResumeVideoRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      setIsRecordingPaused(true);
      onNotify(translate(langRef.current, 'vp.n.pausedRec'), 'info');
    } else if (rec.state === 'paused') {
      rec.resume();
      setIsRecordingPaused(false);
      onNotify(translate(langRef.current, 'vp.n.resumedRec'), 'info');
    }
  }, [onNotify]);

  const handleStopVideoRecording = useCallback(() => {
    if (recordingTimerRef.current) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    // Chụp bước tổng kết cuối cùng trước khi dừng nếu thời lượng > 2 giây
    if (recordingElapsedRef.current > 2.0) {
      recordStepMilestoneInternal(
        translate(langRef.current, 'vp.n.finishStep'),
        true,
      );
    }

    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    if (compositeStreamRef.current) {
      compositeStreamRef.current.getTracks().forEach((t) => t.stop());
      compositeStreamRef.current = null;
    }

    setIsRecordingVideo(false);
    setIsRecordingPaused(false);
    labSoundEngine.play('record-stop', 0.9);
    onNotify(
      translate(langRef.current, 'vp.n.stoppedRec'),
      'success',
    );
  }, [onNotify, recordStepMilestoneInternal]);

  // Tự động phát hiện khi số liệu dụng cụ đo trên bàn thay đổi hoặc học sinh chuyển bước hướng dẫn trong lúc đang ghi hình
  useEffect(() => {
    if (!isRecordingVideo || isRecordingPaused) return;
    const { chips, summaryText } = collectLiveMeasurementChips();
    const nextSignature = `${studentCurrentHint || ''}|${summaryText}|${chips.length}`;
    if (nextSignature === lastAutoSignatureRef.current) return;

    const prevSig = lastAutoSignatureRef.current;
    lastAutoSignatureRef.current = nextSignature;

    const timer = window.setTimeout(() => {
      if (!isRecordingVideo || isRecordingPaused) return;
      const prevParts = prevSig.split('|');
      const hintChanged = prevParts[0] !== (studentCurrentHint || '');
      const activeInst = instancesRef.current.find(
        (i) => i.instanceId === selectedInstanceIdRef.current,
      );
      const activeAsset = activeInst
        ? assetsMapRef.current.get(activeInst.assetId)
        : undefined;

      const autoTitle =
        hintChanged && studentCurrentHint
          ? translate(langRef.current, 'vp.n.guideStep', { hint: studentCurrentHint })
          : activeAsset
            ? translate(langRef.current, 'vp.n.actWith', { name: activeInst?.customLabel || activeAsset.name[langRef.current] })
            : translate(langRef.current, 'vp.n.updateMeasure');

      recordStepMilestoneInternal(autoTitle, false);
    }, 380);

    return () => window.clearTimeout(timer);
  }, [
    instances,
    studentCurrentHint,
    isRecordingVideo,
    isRecordingPaused,
    collectLiveMeasurementChips,
    recordStepMilestoneInternal,
  ]);

  // Dọn dẹp bộ hẹn giờ ghi hình khi unmount
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
      }
      if (compositeStreamRef.current) {
        compositeStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const appendLabEventLog = useCallback(
    (
      eventType: string,
      summaryVi: string,
      payload?: Record<string, unknown>,
      // Vòng 9 (2g): khóa + tham số dịch tóm tắt (tùy chọn; summaryVi vẫn là
      // audit trail gốc). UI dịch lúc hiển thị, log cũ không key → "(vi)".
      summaryKey?: string,
      summaryParams?: LabEventLogSummaryParams,
    ) => {
      const nowInfo = formatVietnamDateTime(new Date());
      // Vòng 6 (B): dựng log 1 lần rồi vừa ghi state vừa chạy qua emitter
      // xAPI (thiếu actor → chỉ xếp hàng chờ; SIM_CLOCK_*/COORD_INSPECT →
      // không phát). Lịch sử truyền vào gồm cả log hiện tại để tính điểm.
      const log: LabEventLog = {
        eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventType,
        realTimestampUtc: nowInfo.isoUtc,
        localTimestamp: nowInfo.localDateTime,
        simulationElapsedSeconds: clockState.simulationClock.elapsedSeconds,
        summaryVi,
        summaryKey,
        summaryParams,
        payload,
      };
      setEventLogs((prev) => [log, ...prev.slice(0, 49)]);
      // Vòng 70 (D2): cùng log object đi vào accumulator — một điểm cập nhật duy nhất.
      setGradeAcc((prev) => applyEventToAccumulator(prev, log));
      enqueueLabEventForXapi(log, [...(eventLogsRef.current ?? []), log]);
    },
    [clockState.simulationClock.elapsedSeconds],
  );

  // Vòng 70 (D1): toast phản hồi dụng cụ — hiện toast như cũ (giữ nguyên
  // level từng điểm) + ghi event INSTRUMENT_FEEDBACK_SHOWN (0 điểm).
  // Tiêu chí gắn: toast đáp lại thao tác của học sinh lên thiết bị/dụng
  // cụ thí nghiệm và thông báo trạng thái của chính thiết bị đó. Không
  // gắn: toast tiện ích phiên (ghi âm, reset, ảnh, âm thanh), xác nhận
  // ghi số đọc (đã có VOLUME_READING_CONFIRMED riêng), quản lý kho.
  const notifyInstrumentFeedback = useCallback(
    (
      message: string,
      feedbackKey: string,
      deviceId?: string,
      level: 'info' | 'success' | 'warning' = 'info',
    ) => {
      onNotifyRef.current?.(message, level);
      // Qua ref (mẫu sẵn của file cho handler pointer): ref luôn trỏ
      // appendLabEventLog mới nhất, tránh stale closure theo đồng hồ mô phỏng.
      appendLabEventLogRef.current(
        LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN,
        message,
        {
          workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
          feedbackKey,
          deviceId,
        },
      );
    },
    [],
  );

  // Dual Clocks Timer: Updates realClock (Vietnam Asia/Ho_Chi_Minh) & simulationClock independently without re-rendering Three.js
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      const vn = formatVietnamDateTime(now);
      setClockState((prev) => {
        let nextElapsed = prev.simulationClock.elapsedSeconds;
        let nextLastTick = prev.simulationClock.lastTickEpochMs;
        if (prev.simulationClock.status === 'running') {
          const prevTick = prev.simulationClock.lastTickEpochMs ?? now.getTime();
          // Controlled delta-time clamped to 1.0s max per tick so tab sleep doesn't jump hours
          const rawDeltaSec = Math.min(
            1.0,
            Math.max(0, (now.getTime() - prevTick) / 1000),
          );
          nextElapsed =
            prev.simulationClock.elapsedSeconds +
            rawDeltaSec * prev.simulationClock.speedMultiplier;
          nextLastTick = now.getTime();
        }
        return {
          realClock: {
            ...vn,
            timeZone: 'Asia/Ho_Chi_Minh',
          },
          simulationClock: {
            ...prev.simulationClock,
            elapsedSeconds: nextElapsed,
            lastTickEpochMs: nextLastTick,
          },
        };
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  const handleSimClockAction = useCallback(
    (action: 'start' | 'pause' | 'resume' | 'reset') => {
      setClockState((prev) => {
        const nowMs = Date.now();
        if (action === 'start' || action === 'resume') {
          return {
            ...prev,
            simulationClock: {
              ...prev.simulationClock,
              status: 'running',
              lastTickEpochMs: nowMs,
            },
          };
        }
        if (action === 'pause') {
          return {
            ...prev,
            simulationClock: {
              ...prev.simulationClock,
              status: 'paused',
              lastTickEpochMs: null,
            },
          };
        }
        return {
          ...prev,
          simulationClock: {
            ...prev.simulationClock,
            elapsedSeconds: 0,
            lastTickEpochMs:
              prev.simulationClock.status === 'running' ? nowMs : null,
          },
        };
      });
      appendLabEventLog(
        `SIM_CLOCK_${action.toUpperCase()}`,
        `Đồng hồ mô phỏng: Thực hiện lệnh "${action.toUpperCase()}" (Giờ thực Việt Nam không bị ảnh hưởng).`,
      );
    },
    [appendLabEventLog],
  );

  const handleSimClockSpeed = useCallback(
    (speed: number) => {
      setClockState((prev) => ({
        ...prev,
        simulationClock: {
          ...prev.simulationClock,
          speedMultiplier: speed,
          lastTickEpochMs: Date.now(),
        },
      }));
      appendLabEventLog(
        'SIM_CLOCK_SPEED',
        `Đổi hệ số tốc độ đồng hồ mô phỏng sang ${speed}×.`,
        { speedMultiplier: speed },
      );
    },
    [appendLabEventLog],
  );

  const handleUpdateCoordSettings = useCallback(
    (patch: Partial<CoordinateDisplaySettings>) => {
      setCoordSettings((prev) => {
        const next = { ...prev, ...patch };
        const helper = worldCoordHelperRef.current;
        if (helper) {
          const flGrid = helper.getObjectByName('coord_floor_grid');
          if (flGrid) flGrid.visible = next.showFloorGrid;
          const spGrid = helper.getObjectByName('coord_space_grid');
          if (spGrid) spGrid.visible = next.showSpaceGrid;
          const minGrid = helper.getObjectByName('coord_minor_grid');
          if (minGrid) minGrid.visible = next.showMinorGrid;
          const ax = helper.getObjectByName('coord_world_axes');
          if (ax) ax.visible = next.showWorldAxes;
          const orig = helper.getObjectByName('coord_origin_marker');
          if (orig) orig.visible = next.showOriginMarker;
          const lbl = helper.getObjectByName('coord_axis_labels');
          if (lbl) lbl.visible = next.showAxisLabels;
          const tks = helper.getObjectByName('coord_numeric_ticks');
          if (tks) tks.visible = next.showNumericTicks;
          requestRenderRef.current();
        }
        return next;
      });
    },
    [],
  );

  const handleUpdateGraphicsSettings = useCallback(
    (patch: Partial<LabGraphicsSettings>) => {
      setGraphicsSettings((prev) => {
        const next = { ...prev, ...patch };
        const scene = sceneRef.current;
        if (scene) {
          const hemi = scene.getObjectByName(
            'env_hemi_light',
          ) as THREE.HemisphereLight | null;
          if (hemi) hemi.intensity = next.ambientLightStrength;
          const keyL = scene.getObjectByName(
            'env_key_light',
          ) as THREE.DirectionalLight | null;
          if (keyL) keyL.intensity = next.keyLightStrength;
          const walls = scene.getObjectByName('room_walls_group');
          if (walls) {
            walls.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const m = (obj as THREE.Mesh)
                  .material as THREE.MeshStandardMaterial;
                m.transparent = next.wallsTransparent;
                m.opacity = next.wallsTransparent ? 0.42 : 1.0;
                m.needsUpdate = true;
              }
            });
          }
          const ceil = scene.getObjectByName('room_ceiling_mesh');
          if (ceil) ceil.visible = next.ceilingVisible;
          requestRenderRef.current();
        }
        return next;
      });
    },
    [],
  );

  const handleUpdateEnvVar = useCallback(
    (id: EnvironmentVariableId, rawVal: number) => {
      const def = envVars[id];
      if (!def) return;
      const clampedVal = Math.max(def.min, Math.min(def.max, rawVal));
      setEnvVars((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          value: clampedVal,
          verificationSource: 'user-adjusted',
        },
      }));

      // Vòng 5 (B): ghi vào kho dùng chung để solver/bus/tay đọc g live,
      // và đẩy g thật vào MultiPhysicsCouplingBus (lần đầu bus nhận g thật
      // thay vì chỉ dùng hằng mặc định khởi tạo).
      updateEnvironmentVariable(id, clampedVal);
      const nextTempC = id === 'airTemperatureC' ? clampedVal : envVars.airTemperatureC.value;
      const nextPressureKPa =
        id === 'atmosphericPressureKPa' ? clampedVal : envVars.atmosphericPressureKPa.value;
      const nextGravity = id === 'gravityMps2' ? clampedVal : envVars.gravityMps2.value;
      scientificSolverRegistry
        .getMultiPhysicsBus()
        .setEnvironment(nextTempC, nextPressureKPa, nextGravity);

      // Mục 7: Chỉ cập nhật các thiết bị có đăng ký environmentDependencies
      if (id === 'gravityMps2' && onUpdateInstanceState) {
        const dynInst = instances.find(
          (i) =>
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
            'spring-dynamometer',
        );
        if (dynInst) {
          const hookedItems = instances.filter(
            (item) =>
              item.visible &&
              item.instanceState.attachedToInstanceId === dynInst.instanceId &&
              item.instanceState.attachmentSlot === 'dynamometer-hook',
          );
          let totalMassG = 0;
          hookedItems.forEach((h) => {
            // Vòng 5 (B): bỏ fallback bịa 66.25 g — vật không có khối lượng
            // tham chiếu thì bỏ qua, không gán khối lượng tưởng tượng.
            const refMass =
              assetsMap.get(h.assetId)?.scientificProperties.referenceMass?.value;
            if (typeof refMass === 'number' && Number.isFinite(refMass)) {
              totalMassG += refMass;
            }
          });
          if (totalMassG > 0) {
            const nextForceN = Number(
              ((totalMassG / 1000) * clampedVal).toFixed(2),
            );
            onUpdateInstanceState(
              dynInst.instanceId,
              { springExtensionN: nextForceN },
              translate(langRef.current, 'vp.n.gravity', { v: formatLocalizedNumber(clampedVal, 2, langRef.current), f: formatLocalizedNumber(nextForceN, 2, langRef.current) }),
            );
          }
        }
      } else if (id === 'airTemperatureC') {
        // Vòng 74 (§1.3 W-8): bỏ ghi thẳng temperatureC khi đổi nhiệt
        // độ phòng — nhiệt kế chưa cắm đuổi dần theo tick (tau 45 s
        // sau C1), không nhảy tức thì như số đo giả. Chỉ thông báo.
        onNotify(
          translate(langRef.current, 'vp.n.airTemp', { v: formatLocalizedNumber(clampedVal, 1, langRef.current), t: formatLocalizedNumber(clampedVal, 1, langRef.current) }),
          'info',
        );
      } else if (id === 'oxygenPct' && onUpdateInstanceState) {
        const burnerInst = instances.find(
          (i) =>
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
            'alcohol-burner',
        );
        if (burnerInst && clampedVal < 14 && burnerInst.instanceState.isHeating) {
          onUpdateInstanceState(
            burnerInst.instanceId,
            { isHeating: false },
            translate(langRef.current, 'vp.n.o2', { v: formatLocalizedNumber(clampedVal, 1, langRef.current) }),
          );
        }
      }

      appendLabEventLog(
        'ENV_VAR_CHANGE',
        `Cập nhật biến vật lý ${def.nameVi} (${id}) = ${clampedVal} ${def.unit}.`,
        { variableId: id, value: clampedVal, unit: def.unit },
      );
    },
    [envVars, instances, assetsMap, onUpdateInstanceState, appendLabEventLog],
  );

  const handleResetEnvVars = useCallback(() => {
    setEnvVars(INITIAL_ENVIRONMENT_VARIABLES);
    // Vòng 5 (B): reset kho dùng chung cùng lúc để g live không lệch.
    resetEnvironmentVariables();
    appendLabEventLog(
      'ENV_VAR_RESET',
      'Khôi phục toàn bộ 13 biến môi trường vật lý về giá trị cấu hình mặc định.',
    );
    onNotify(translate(langRef.current, 'vp.n.resetEnvDone'), 'info');
  }, [appendLabEventLog, onNotify]);

  const [isTopViewActive, setIsTopViewActive] = useState<boolean>(false);
  const [isWaterValveOpenUI, setIsWaterValveOpenUI] = useState<boolean>(false);
  const [valveTargetInstanceId, setValveTargetInstanceId] = useState<string>('');
  const [valveInputMl, setValveInputMl] = useState<string>('25');

  // Mobile & Desktop UX states: Collapsible Floating Tools, Optional Coord HUD, Compass toggle, and 3-State Device Bottom Sheet
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState<boolean>(false);
  const [showMobileCoordHud, setShowMobileCoordHud] = useState<boolean>(false);
  const [isCompassHudExpanded, setIsCompassHudExpanded] = useState<boolean>(false);
  const [isTopRightToolbarCollapsed, setIsTopRightToolbarCollapsed] =
    useState<boolean>(false);
  const [isRightToolbarCollapsed, setIsRightToolbarCollapsed] =
    useState<boolean>(false);
  const [deviceSheetMode, setDeviceSheetMode] = useState<
    'collapsed' | 'compact' | 'detail'
  >('compact');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showDeviceControlModal, setShowDeviceControlModal] = useState<boolean>(false);
  const [localDetailedGuides, setLocalDetailedGuides] = useState<boolean>(false);
  const isDetailedGuideOn =
    showDetailedGuides !== undefined ? showDetailedGuides : localDetailedGuides;
  const handleToggleDetailedGuides = useCallback(() => {
    if (onToggleDetailedGuides) {
      onToggleDetailedGuides();
    } else {
      setLocalDetailedGuides((v) => !v);
    }
  }, [onToggleDetailedGuides]);
  const deviceSheetModeRef = useRef(deviceSheetMode);
  deviceSheetModeRef.current = deviceSheetMode;

  // Khi người dùng chọn một thiết bị mới trên bàn 3D, luôn mở ở chế độ thanh ngang gọn nhất dưới đáy và đóng các ngăn phụ
  useEffect(() => {
    setConfirmDeleteId(null);
    setShowDeviceControlModal(false);
    setIsOpticsLensDrawerOpen(false);
    setIsOpticsAdjustDrawerOpen(false);
    setIsOpticsGuideModalOpen(false);
    setIsWaterValveOpenUI(false);
    if (selectedInstanceId) {
      setDeviceSheetMode('compact');
    }
  }, [selectedInstanceId]);

  const updateProjectedOverlays = useCallback(() => {
    // Không cập nhật state React liên tục trong khi đang kéo vật thể để tránh re-render DOM gây chớp màn hình
    if (dragStateRef.current.isDragging) return;

    const camera = cameraRef.current;
    const mount = mountRef.current;
    const orbit = orbitRef.current;
    if (!camera || !mount) return;

    const width = mount.clientWidth;
    const height = mount.clientHeight;
    if (width === 0 || height === 0) return;

    const isMobileViewport = width < 768;

    // Vòng 59 (RS-S-9): cập nhật vòng + nhãn dấu hiệu chặn tại vật theo
    // khung hình (cùng đường chiếu 3D→màn hình với nhãn thiết bị). Vòng
    // nằm tại chân vật trên mặt bàn; nhãn chiếu phía trên vật, cao hơn
    // nhãn thiết bị 0,045 m để không đè nhãn số đọc. Không có dấu hiệu
    // → ẩn vòng + xóa nhãn (chỉ setState khi thật sự đổi).
    {
      const sign = rotateBlockedSignRef.current;
      const ring = rotateBlockedRingRef.current;
      const signObj = sign ? instanceObjectsRef.current.get(sign.instanceId) : undefined;
      const signInst = sign
        ? instancesRef.current.find((i) => i.instanceId === sign.instanceId)
        : undefined;
      const signAsset = signInst ? assetsMapRef.current.get(signInst.assetId) : undefined;
      if (!sign || !signObj || !signAsset) {
        if (ring) ring.visible = false;
        setRotateBlockedSignLabel((prev) => (prev === null ? prev : null));
      } else {
        if (ring) {
          const bbox = signAsset.geometry.boundingBoxM;
          const ringR = Math.max(0.05, Math.max(bbox.width, bbox.depth) / 2 + 0.02);
          ring.scale.set(ringR, 1, ringR);
          ring.position.set(signObj.position.x, BENCH_SURFACE_Y + 0.004, signObj.position.z);
          ring.visible = true;
        }
        _projVec.set(
          signObj.position.x,
          signObj.position.y + signAsset.geometry.boundingBoxM.height + 0.1,
          signObj.position.z,
        );
        _projVec.project(camera);
        if (_projVec.z < -1 || _projVec.z > 1) {
          setRotateBlockedSignLabel((prev) => (prev === null ? prev : null));
        } else {
          const sx = Math.round(((_projVec.x + 1) / 2) * width);
          const sy = Math.round(((-_projVec.y + 1) / 2) * height);
          setRotateBlockedSignLabel((prev) =>
            prev &&
            prev.instanceId === sign.instanceId &&
            prev.reason === sign.reason &&
            Math.abs(prev.x - sx) < 2 &&
            Math.abs(prev.y - sy) < 2
              ? prev
              : { instanceId: sign.instanceId, reason: sign.reason, x: sx, y: sy },
          );
        }
      }
    }

    // GĐ1 14/12/2026 (tích hợp): MỘT nhãn GĐ1 tại một thời điểm (trong
    // trần ≤3 nhãn lộ trình), ưu tiên: giá trị slider đang kéo > nghỉ
    // tay clutch > ý định thí điểm [tên vật] — [hành động]. Chiếu cùng
    // đường _projVec như nhãn dấu hiệu chặn V59.
    {
      let gd1Text: string | null = null;
      let gd1Pos: [number, number, number] | null = null;
      const sliderDrag = handSliderDragRef.current;
      const sliderAnchor = sliderDrag
        ? handSliderAnchorsRef.current.find(
            (a) => a.sliderId === sliderDrag.sliderId && a.instanceId === sliderDrag.instanceId,
          )
        : undefined;
      if (sliderDrag && sliderAnchor) {
        const inst = instancesRef.current.find((i) => i.instanceId === sliderDrag.instanceId);
        const raw = inst
          ? (inst.instanceState as Record<string, unknown>)[sliderAnchor.stateKey]
          : undefined;
        const value = typeof raw === 'number' ? raw : sliderDrag.value;
        const unit = sliderDrag.sliderId === 'rheostat_slider' ? ' Ω' : '';
        gd1Text = `${translate(langRef.current, 'layout.handIntentVerbAdjust')} ${formatLocalizedNumber(value, 1, langRef.current)}${unit}`;
        gd1Pos = [
          sliderAnchor.x,
          BENCH_SURFACE_Y + sliderAnchor.heightM + 0.045,
          sliderAnchor.z,
        ];
      } else if (handCursorRef.current.clutchActive && handHeldRef.current) {
        const obj = instanceObjectsRef.current.get(handHeldRef.current);
        if (obj) {
          gd1Text = translate(langRef.current, 'layout.handClutchRest');
          gd1Pos = [obj.position.x, obj.position.y + 0.14, obj.position.z];
        }
      } else {
        const intent = handIntentRef.current;
        if (intent.kind === 'highlight' || intent.kind === 'ghost-dock') {
          const assetId = intent.kind === 'highlight' ? intent.assetId : intent.destinationAssetId;
          const name =
            assetsMapRef.current.get(assetId)?.name[langRef.current] ?? assetId;
          const verbKey =
            intent.verb === 'grab'
              ? 'layout.handIntentVerbGrab'
              : intent.verb === 'press'
                ? 'layout.handIntentVerbPress'
                : intent.verb === 'place'
                  ? 'layout.handIntentVerbPlace'
                  : intent.verb === 'pour'
                    ? 'layout.handIntentVerbPour'
                    : intent.verb === 'adjust'
                      ? 'layout.handIntentVerbAdjust'
                      : 'layout.handIntentVerbConnect';
          gd1Text = `${name} — ${translate(langRef.current, verbKey)}`;
          if (intent.kind === 'ghost-dock') {
            gd1Pos = [
              intent.ghostPosition.x,
              BENCH_SURFACE_Y + intent.ghostPosition.y + 0.09,
              intent.ghostPosition.z,
            ];
          } else {
            const obj = instanceObjectsRef.current.get(intent.instanceId);
            if (obj) gd1Pos = [obj.position.x, obj.position.y + 0.16, obj.position.z];
          }
        }
      }
      let nextGd1: { text: string; x: number; y: number } | null = null;
      if (gd1Text && gd1Pos) {
        _projVec.set(gd1Pos[0], gd1Pos[1], gd1Pos[2]);
        _projVec.project(camera);
        if (_projVec.z >= -1 && _projVec.z <= 1) {
          nextGd1 = {
            text: gd1Text,
            x: Math.round(((_projVec.x + 1) / 2) * width),
            y: Math.round(((-_projVec.y + 1) / 2) * height),
          };
        }
      }
      setGd1Label((prev) =>
        prev && nextGd1 && prev.text === nextGd1.text &&
        Math.abs(prev.x - nextGd1.x) < 2 && Math.abs(prev.y - nextGd1.y) < 2
          ? prev
          : nextGd1,
      );
    }

    // Vòng 67: nhãn flash cạnh (1 dòng studentCausal tại điểm giữa cặp
    // nguồn–đích) + nhãn bộ phận exploded (tối đa 3). Cùng đường chiếu
    // _projVec.project(camera) như nhãn dấu hiệu chặn V59.
    {
      const flash = flashRef.current;
      const flashActive = Date.now() < flash.untilMs && flash.edgeIds.size > 0;
      let nextFlash: { text: string; x: number; y: number } | null = null;
      if (flashActive && flash.label) {
        const firstId = [...flash.edgeIds][0];
        const edge = NEURAL_SYNAPSE_EDGES.find((e) => e.id === firstId);
        const srcInst = edge
          ? instancesRef.current.find(
              (i) => i.visible && nodeIdOfInstance(i) === edge.source,
            )
          : undefined;
        const tgtInst = edge
          ? instancesRef.current.find(
              (i) => i.visible && nodeIdOfInstance(i) === edge.target,
            )
          : undefined;
        const srcObj = srcInst ? instanceObjectsRef.current.get(srcInst.instanceId) : undefined;
        const tgtObj = tgtInst ? instanceObjectsRef.current.get(tgtInst.instanceId) : undefined;
        if (srcObj && tgtObj) {
          _projVec.set(
            (srcObj.position.x + tgtObj.position.x) / 2,
            Math.max(srcObj.position.y, tgtObj.position.y) + 0.16,
            (srcObj.position.z + tgtObj.position.z) / 2,
          );
          _projVec.project(camera);
          if (_projVec.z >= -1 && _projVec.z <= 1) {
            nextFlash = {
              text: flash.label,
              x: Math.round(((_projVec.x + 1) / 2) * width),
              y: Math.round(((-_projVec.y + 1) / 2) * height),
            };
          }
        }
      }
      setFlashLabel((prev) =>
        prev && nextFlash && prev.text === nextFlash.text &&
        Math.abs(prev.x - nextFlash.x) < 2 && Math.abs(prev.y - nextFlash.y) < 2
          ? prev
          : nextFlash,
      );

      const heldId = handHeldRef.current;
      const heldInst = heldId
        ? instancesRef.current.find((i) => i.instanceId === heldId)
        : undefined;
      const heldArch = heldInst
        ? assetsMapRef.current.get(heldInst.assetId)?.geometry.proceduralArchetype
        : undefined;
      const nextExplodeLabels: Array<{ text: string; x: number; y: number }> = [];
      if (heldInst && explodeTRef.current > 0.05) {
        const heldObj = instanceObjectsRef.current.get(heldInst.instanceId);
        const parts: Array<{ name: string; text: string }> =
          heldArch === 'electronic-balance'
            ? [
                { name: 'pan_plate', text: translate(langRef.current, 'vp.x.panPlate') },
                { name: 'loadcell', text: translate(langRef.current, 'vp.x.loadcell') },
                { name: 'body', text: translate(langRef.current, 'vp.x.balanceBody') },
              ]
            : heldArch === 'optical-lamp'
              ? [
                  { name: 'lamp_barrel', text: translate(langRef.current, 'vp.x.lampBarrel') },
                  { name: 'lamp_point_light', text: translate(langRef.current, 'vp.x.lampFilament') },
                  { name: 'terminal_pos', text: translate(langRef.current, 'vp.x.powerTerminal') },
                ]
              : [];
        if (heldObj) {
          for (const part of parts) {
            const partObj = heldObj.getObjectByName(part.name);
            if (!partObj) continue;
            const wp = partObj.getWorldPosition(new THREE.Vector3());
            _projVec.set(wp.x, wp.y + 0.03, wp.z);
            _projVec.project(camera);
            if (_projVec.z < -1 || _projVec.z > 1) continue;
            nextExplodeLabels.push({
              text: part.text,
              x: Math.round(((_projVec.x + 1) / 2) * width),
              y: Math.round(((-_projVec.y + 1) / 2) * height),
            });
          }
        }
      }
      setExplodeLabels((prev) =>
        prev.length === nextExplodeLabels.length &&
        prev.every(
          (p, idx) =>
            p.text === nextExplodeLabels[idx].text &&
            Math.abs(p.x - nextExplodeLabels[idx].x) < 2 &&
            Math.abs(p.y - nextExplodeLabels[idx].y) < 2,
        )
          ? prev
          : nextExplodeLabels,
      );
    }

    if (orbit && !isStudentModeRef.current) {
      const dx = camera.position.x - orbit.target.x;
      const dy = camera.position.y - orbit.target.y;
      const dz = camera.position.z - orbit.target.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const az = Math.round(THREE.MathUtils.radToDeg(Math.atan2(dx, dz)));
      const el = Math.round(
        THREE.MathUtils.radToDeg(
          Math.asin(THREE.MathUtils.clamp(dy / Math.max(0.001, dist), -1, 1)),
        ),
      );
      setCameraReadout((prev) =>
        prev.azimuthDeg === az &&
        prev.elevationDeg === el &&
        Math.abs(prev.distanceM - dist) < 0.02
          ? prev
          : {
              azimuthDeg: az,
              elevationDeg: el,
              distanceM: Number(dist.toFixed(2)),
            },
      );
    }

    if (viewModeRef.current === 'single-asset') {
      setProjectedLabels((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const nextLabels: ProjectedLabel[] = [];
    for (const inst of instancesRef.current) {
      if (!inst.visible || !inst.labelVisible) continue;
      const obj = instanceObjectsRef.current.get(inst.instanceId);
      const asset = assetsMapRef.current.get(inst.assetId);
      if (!obj || !asset) continue;

      const isSelected = inst.instanceId === selectedInstanceIdRef.current;
      // Vòng 19 (3): khi kính lúp mở (đang đo), chỉ giữ nhãn của vật đang đo
      // (vật đang chọn); mọi nhãn khác ẩn để không rối mắt khi đọc vạch.
      if (magnifierOpenRef.current && inst.instanceId !== selectedInstanceIdRef.current) {
        continue;
      }
      // Nếu vật mẫu đang nằm trên đĩa cân, thả chìm trong ống đong/bình tràn, hoặc đã cất lên Khu trưng bày ('shelf')
      // và không được chọn trực tiếp, ẩn nhãn tĩnh trên bàn để không rối mắt (rê chuột vẫn hiện đầy đủ Tooltip!).
      if (inst.instanceState.attachmentSlot === 'shelf' && !isSelected) {
        continue;
      }
      const isAttachedChild =
        Boolean(inst.instanceState.attachedToInstanceId) &&
        inst.instanceState.attachmentSlot &&
        inst.instanceState.attachmentSlot !== 'bench' &&
        inst.instanceState.attachmentSlot !== 'dispenser-outlet';
      if (isAttachedChild && !isSelected) continue;

      const { readoutBadge, isDigitalScale, interactionHint } =
        computeLiveEquipmentReadout(
          inst,
          asset,
          // Vòng 7 (B): U cho thang A (R = U/I) — điện áp đặt nguồn gần nhất.
          asset.geometry.proceduralArchetype === 'digital-multimeter'
            ? findNearestSourceVoltageV(inst, instancesRef.current, assetsMapRef.current)
            : null,
          langRef.current,
        );

      // Trên màn hình điện thoại (< 768px), chỉ hiển thị nhãn của thiết bị đang chọn và dụng cụ đo có số liệu trực tiếp để tránh rối mắt
      if (isMobileViewport && !isSelected && !isDigitalScale) {
        continue;
      }

      const bboxH = asset.geometry.boundingBoxM.height;
      _projVec.set(
        obj.position.x,
        obj.position.y + bboxH + 0.055,
        obj.position.z,
      );
      _projVec.project(camera);

      // Kiểm tra thiết bị nằm trong frustum phía trước camera (-1 <= z <= 1)
      if (_projVec.z < -1 || _projVec.z > 1) continue;
      const sx = ((_projVec.x + 1) / 2) * width;
      const sy = ((-_projVec.y + 1) / 2) * height;

      if (sx < 8 || sx > width - 8 || sy < 8 || sy > height - 8) continue;

      // Khi đang mở bảng Chi tiết thiết bị trên điện thoại, ẩn các nhãn không được chọn ở nửa dưới màn hình
      if (
        isMobileViewport &&
        deviceSheetModeRef.current === 'detail' &&
        !isSelected &&
        sy > height * 0.48
      ) {
        continue;
      }

      nextLabels.push({
        instanceId: inst.instanceId,
        assetId: inst.assetId,
        symbol: getEquipmentSymbol(asset),
        title: inst.customLabel || asset.name.vi,
        readoutBadge,
        isDigitalScale,
        interactionHint,
        archetype: asset.geometry.proceduralArchetype,
        subtitle: `${asset.assetId} · v${inst.assetVersion}`,
        x: Math.round(sx),
        y: Math.round(sy),
        isSelected,
        isLocked: inst.locked,
        // Vòng 19 (3): dữ liệu xếp hạng cap 6 nhãn (chọn > hover > đồng hồ số > gần camera).
        distanceM: camera.position.distanceTo(obj.position),
        isHovered: hoveredEquipmentRef.current?.instanceId === inst.instanceId,
      });
    }

    // Vòng 19 (3): tối đa 6 nhãn số đọc (§6.5) — các nhãn còn lại không hiện
    // cho tới khi hover/chọn (tooltip Z4 vẫn đầy đủ khi hover).
    const rankedLabels = rankProjectedLabels(nextLabels, MAX_PROJECTED_LABELS);
    nextLabels.length = 0;
    nextLabels.push(...rankedLabels);

    // Chống đè nhãn 2D: ưu tiên dụng cụ đang chọn và dụng cụ có màn hình số giữ nguyên toạ độ, đẩy nhẹ nhãn bị trùng
    for (let i = 0; i < nextLabels.length; i++) {
      for (let j = i + 1; j < nextLabels.length; j++) {
        const a = nextLabels[i];
        const b = nextLabels[j];
        if (Math.abs(a.x - b.x) < 118 && Math.abs(a.y - b.y) < 30) {
          if (b.isSelected || (b.isDigitalScale && !a.isDigitalScale)) {
            a.y = Math.max(24, b.y - 32);
          } else {
            b.y = Math.max(24, a.y - 32);
          }
        }
      }
    }

    // Chỉ gọi setProjectedLabels khi vị trí hoặc trạng thái nhãn thực sự thay đổi >= 2px
    setProjectedLabels((prev) => {
      if (prev.length !== nextLabels.length) return nextLabels;
      for (let i = 0; i < prev.length; i++) {
        const a = prev[i];
        const b = nextLabels[i];
        if (
          a.instanceId !== b.instanceId ||
          a.isSelected !== b.isSelected ||
          a.title !== b.title ||
          a.readoutBadge !== b.readoutBadge ||
          Math.abs(a.x - b.x) >= 2 ||
          Math.abs(a.y - b.y) >= 2
        ) {
          return nextLabels;
        }
      }
      return prev;
    });
  }, []);

  // Vòng 19 (§6.9): tia neural mờ 50% khi đang kéo/nối dây, sáng lại khi
  // thả/bí. Mờ qua opacity của material trong suốt (giữ gốc trong userData
  // để khôi phục đúng mức ban đầu của từng tia). Hạt photon không trong suốt
  // nên không chạm tới. Hàm module-level để handler kéo (trong effect lớn)
  // gọi trực tiếp mà không vướng deps.
  const syncBeamDimming = useCallback((dim: boolean) => {
    setBeamGroupDimmed(neuralSynapseBeamGroupRef.current, dim);
  }, []);

  // Vòng 19 (§6.9): nối dây cũng là "đang thao tác" — tia mờ theo.
  useEffect(() => {
    syncBeamDimming(
      dragStateRef.current.isDragging || pendingWireConnection !== null,
    );
  }, [pendingWireConnection, syncBeamDimming]);

  // 1. Initialize Three.js WebGLRenderer, Daylight Lab Scene, OrbitControls & Direct Physical Manipulation
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const qualityMode = readRenderQualityMode();
    let qualityTier: RenderQualityTier = initialTier(qualityMode, isSoftwareGl);
    let qualitySettings = settingsFor(qualityMode, qualityTier);
    openLabAssetLoader.setSoftwareGlMode(isSoftwareGl || qualitySettings.glassLow);

    const width = mount.clientWidth || 880;
    const height = mount.clientHeight || 590;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, qualitySettings.pixelRatioCap));
    renderer.setSize(width, height, false);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.shadowMap.enabled = !isSoftwareGl && qualitySettings.shadowsEnabled;
    renderer.shadowMap.type = qualityTier === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    // Đợt 3A: bóng chỉ vẽ lại khi cảnh đổi (xem shadow signature dưới).
    renderer.shadowMap.autoUpdate = qualityMode === 'off';

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#182436');
    scene.fog = new THREE.FogExp2('#182436', 0.14);
    sceneRef.current = scene;

    // Studio PBR Environment reflections via RoomEnvironment + PMREMGenerator
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.02, 35);
    // Khởi tạo ngay lập tức góc nhìn Mặc định (Toàn bàn) với góc nghiêng chuẩn theo ảnh và mặt bàn rộng 0.975m
    const initialAspect = width / height;
    const tanHalfVFov = Math.tan(THREE.MathUtils.degToRad(21)); // fov = 42 deg
    const tanHalfHFov = tanHalfVFov * Math.max(0.65, initialAspect);
    const initDist = THREE.MathUtils.clamp(1.32 / tanHalfHFov + 0.38, 2.05, 3.55);
    camera.position.set(
      0.0,
      BENCH_SURFACE_Y + 0.08 + initDist * 0.5,
      initDist * 0.866,
    );
    cameraRef.current = camera;

    // FPS-Grade Studio PBR Lighting Rig:
    // 1. Dịu mắt, phân bổ ánh sáng đều khắp không gian phòng thí nghiệm
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.05);
    hemiLight.name = 'env_hemi_light';
    scene.add(hemiLight);

    // 2. Nguồn sáng chính Key Light chiếu xiên đổ bóng sắc nét chuẩn PBR (2048x2048 Soft PCF)
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.3);
    keyLight.name = 'env_key_light';
    keyLight.position.set(-0.75, BENCH_SURFACE_Y + 1.55, 0.85);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = qualitySettings.shadowMapSize;
    keyLight.shadow.mapSize.height = qualitySettings.shadowMapSize;
    keyLight.shadow.camera.near = 0.2;
    keyLight.shadow.camera.far = 6.0;
    const d = 1.35;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0002;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    // 3. Nguồn sáng phụ Fill Light làm sáng vùng khuất
    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.85);
    fillLight.name = 'env_rim_light';
    fillLight.position.set(0.95, BENCH_SURFACE_Y + 0.95, 0.70);
    scene.add(fillLight);

    // 4. Nguồn sáng ngược Fresnel Rim Light (chuẩn game FPS) tạo viền sáng tách khối đồ vật khỏi phông nền
    const fresnelRimLight = new THREE.DirectionalLight(0xa5f3fc, 0.95);
    fresnelRimLight.name = 'env_fresnel_rim';
    fresnelRimLight.position.set(0.0, BENCH_SURFACE_Y + 1.20, -0.95);
    scene.add(fresnelRimLight);

    // Build Standard 12×8×3.6m Lab Room (Floor at y = 0) & 2.40×0.75m Wood Bench (Top at y = 0.82m)
    const woodTex = createWoodBenchTexture();
    const benchTopMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0xecb984,
      roughness: 0.38,
      metalness: 0.05,
    });
    benchTopMat.name = 'bench_top_mat';
    const benchGroup = buildDaylightScienceClassroom(benchTopMat);
    scene.add(benchGroup);
    benchGroupRef.current = benchGroup;

    // Duy nhất 1 Hệ Trục Góc Bàn Cố Định O(0,0,0) (X, Y thuộc cạnh bàn, Z đứng) + Lưới Bàn & Lưới Không Gian
    const worldCoordHelper = buildWorldCoordinatesAndGridHelper(
      DEFAULT_LAB_ROOM_CONFIG,
      DEFAULT_COORDINATE_DISPLAY_SETTINGS,
    );
    scene.add(worldCoordHelper);
    worldCoordHelperRef.current = worldCoordHelper;

    // Selection Highlight Box & Cyan Bench Ring (at y = BENCH_SURFACE_Y + 0.002 m)
    const dummyBox = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1));
    const boxHelper = new THREE.BoxHelper(dummyBox, 0x00bceb);
    boxHelper.visible = false;
    scene.add(boxHelper);
    selectionBoxHelperRef.current = boxHelper;

    const ringGeo = new THREE.PlaneGeometry(0.14, 0.14);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      map: getFuturisticNeonZoneTexture(),
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const selectionRing = new THREE.Mesh(ringGeo, ringMat);
    selectionRing.position.y = BENCH_SURFACE_Y + 0.002;
    selectionRing.visible = false;
    scene.add(selectionRing);
    selectionRingRef.current = selectionRing;
    const guideRing = new THREE.Mesh(
      ringGeo.clone(),
      new THREE.MeshBasicMaterial({
        map: getFuturisticNeonZoneTexture(), color: 0xfacc15,
        side: THREE.DoubleSide, transparent: true, opacity: 0.55,
        depthWrite: false, polygonOffset: true,
        polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      }),
    );
    guideRing.position.y = BENCH_SURFACE_Y + 0.003;
    guideRing.visible = false;
    scene.add(guideRing);
    guideTargetRingRef.current = guideRing;

    // GĐ1 (Iron Man §5): tay ảo 3D — gọn, đủ đốt ngón, dựng từ 21 landmark
    // (lòng bàn tay + các đốt ngón lathe đầu bo tròn, không chi tiết từng khớp
    // nhỏ). Một material chung: xanh dương lúc chưa cầm, cam lúc đang cầm
    // (đổi màu trong requestRender); mờ dần khi mất tay. Gộp luôn vai trò
    // "vòng phát sáng" của Vòng 26 §2.8 — không làm vòng riêng.
    // Vòng 55 (tay robot khớp rõ): cầu khớp to + vòng phát sáng quanh
    // khớp (torus, chung material nên cùng màu trạng thái) + đốt ngón
    // thanh riêng, có khe hở ở khớp — xem handAvatarSegmentLen. Hình học
    // dùng chung cho cả 2 tay.
    // 12/12/2026 (lệnh user 23:03 11/12): tay còn 60% (khớp 5,4 mm, đốt
    // r 3,6 mm, vòng 7,2/0,9 mm — hằng ở handMath) + tăng chi tiết: cầu
    // 24×18 (trước 16×12), đốt lathe đầu bo tròn 20 mặt (trước cylinder
    // đầu phẳng 12 mặt), vòng torus 12×40 (trước 8×24). Vẫn 3 geometry
    // dùng chung, không thêm mesh/material/draw call.
    // GĐ3: tạo qua createHandAvatarParts (dùng chung cho tay thứ hai).
    const handAvatarMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const handJointGeo = new THREE.SphereGeometry(
      HAND_JOINT_RADIUS_M / HAND_AVATAR_SCALE_M,
      HAND_JOINT_SPHERE_WIDTH_SEGMENTS,
      HAND_JOINT_SPHERE_HEIGHT_SEGMENTS,
    );
    // Đốt lathe dài 1 đơn vị trục Y, bán kính HAND_SEG_RADIUS_M, hai đầu
    // bo tròn (vòm chiếm 16% chiều dài mỗi đầu) — scale Y theo
    // handAvatarSegmentLen như cylinder cũ, khe hở ở khớp giữ nguyên.
    const handSegProfile: Array<[number, number]> = [
      [-0.5, 0], [-0.47, 0.52], [-0.425, 0.82], [-0.375, 0.96], [-0.34, 1],
      [0.34, 1], [0.375, 0.96], [0.425, 0.82], [0.47, 0.52], [0.5, 0],
    ];
    const handSegGeo = new THREE.LatheGeometry(
      handSegProfile.map(([y, r]) => new THREE.Vector2(HAND_SEG_RADIUS_M * r, y)),
      HAND_SEG_RADIAL_SEGMENTS,
    );
    const handRingGeo = new THREE.TorusGeometry(
      HAND_JOINT_RING_RADIUS_M / HAND_AVATAR_SCALE_M,
      HAND_JOINT_RING_TUBE_M / HAND_AVATAR_SCALE_M,
      HAND_JOINT_RING_RADIAL_SEGMENTS,
      HAND_JOINT_RING_TUBULAR_SEGMENTS,
    );
    const handParts = createHandAvatarParts(handAvatarMat, handJointGeo, handSegGeo, handRingGeo);
    const handAvatarGroup = handParts.group;
    // Bóng đáp (Vòng 26 §2.8): đĩa mờ + kẻ dọc từ vật đang cầm xuống bàn,
    // chỉ hiện khi đang cầm và cao > 5 cm.
    const handGhostDiscMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const handGhostDiscGeo = new THREE.CircleGeometry(0.05, 24);
    handGhostDiscGeo.rotateX(-Math.PI / 2);
    const handGhostDisc = new THREE.Mesh(handGhostDiscGeo, handGhostDiscMat);
    handGhostDisc.position.y = BENCH_SURFACE_Y + 0.003;
    handGhostDisc.visible = false;
    // Vòng 60 (B3 tách đĩa ma): đĩa ma là con trực tiếp của scene, không
    // còn là con của handAvatarGroup — sau buông đĩa hiện đủ 1,5 s kể cả
    // khi tay đã rời khung (group.visible === false). Vị trí đĩa vẫn ghi
    // theo tọa độ thế giới như cũ (group tay ở gốc tọa độ).
    scene.add(handGhostDisc);
    const handGhostLineMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const handGhostLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.002, 0.002, 1, 8),
      handGhostLineMat,
    );
    handGhostLine.visible = false;
    // Vòng 60: vạch nối cũng là con trực tiếp của scene (logic hiện/ẩn
    // giữ nguyên: lúc cầm hiện theo đĩa, sau buông ẩn).
    scene.add(handGhostLine);
    scene.add(handAvatarGroup);
    handAvatarRef.current = {
      group: handAvatarGroup,
      joints: handParts.joints,
      segments: handParts.segments,
      rings: handParts.rings,
      jointWorld: handParts.jointWorld,
      material: handAvatarMat,
      jointMaterial: handParts.jointMaterial,
      segmentMaterials: handParts.segmentMaterials,
      ghostDisc: handGhostDisc,
      ghostLine: handGhostLine,
    };
    // GĐ3: tay ảo thứ hai — material riêng (mờ/màu độc lập với tay chính),
    // không có bóng đáp riêng (bóng đáp chỉ theo vật đang cầm, ở tay chính).
    const handAvatar2Mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const handParts2 = createHandAvatarParts(handAvatar2Mat, handJointGeo, handSegGeo, handRingGeo);
    scene.add(handParts2.group);
    handAvatar2Ref.current = handParts2;

    // Magnetic Snap Target Ring (Thin Dashed Translucent Neon Green #22C55E when hovering a valid lab station)
    const snapRingGeo = new THREE.PlaneGeometry(0.16, 0.16);
    snapRingGeo.rotateX(-Math.PI / 2);
    const snapRingMat = new THREE.MeshBasicMaterial({
      map: getFuturisticNeonZoneTexture(),
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const snapTargetRing = new THREE.Mesh(snapRingGeo, snapRingMat);
    snapTargetRing.position.y = BENCH_SURFACE_Y + 0.003;
    snapTargetRing.visible = false;
    scene.add(snapTargetRing);
    snapTargetRingRef.current = snapTargetRing;

    // Vòng 60 (khu vực chờ): khung viền mỏng trên mặt bàn theo đúng hình
    // chữ nhật STAGING_* (4 dải phẳng theo chu vi, tái dùng mẫu mặt phẳng
    // vòng snap — không texture ảnh mới) + nhãn 1 từ CanvasTexture ở mép
    // trước khay. Khung/nhãn là mesh hiển thị thuần: không chặn đường tay,
    // không đổi verdict. Màu khung tím nhạt 0xc4b5fd (khác cyan vòng chọn,
    // xanh lá vòng snap, cam đang cầm, vàng nhạt vòng ứng cử).
    const stagingFrameMat = new THREE.MeshBasicMaterial({
      color: 0xc4b5fd,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const stagingW = STAGING_X_MAX_M - STAGING_X_MIN_M;
    const stagingD = STAGING_Z_MAX_M - STAGING_Z_MIN_M;
    const stagingCx = (STAGING_X_MIN_M + STAGING_X_MAX_M) / 2;
    const stagingCz = (STAGING_Z_MIN_M + STAGING_Z_MAX_M) / 2;
    const stripT = 0.008;
    const stripY = BENCH_SURFACE_Y + 0.0025;
    const mkStrip = (w: number, d: number, x: number, z: number) => {
      const g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, stagingFrameMat);
      m.name = 'staging_tray_frame';
      m.position.set(x, stripY, z);
      scene.add(m);
    };
    mkStrip(stagingW, stripT, stagingCx, STAGING_Z_MIN_M + stripT / 2);
    mkStrip(stagingW, stripT, stagingCx, STAGING_Z_MAX_M - stripT / 2);
    mkStrip(stripT, stagingD, STAGING_X_MIN_M + stripT / 2, stagingCz);
    mkStrip(stripT, stagingD, STAGING_X_MAX_M - stripT / 2, stagingCz);
    const stagingLabelMat = new THREE.MeshBasicMaterial({
      map: getStagingLabelTexture(translate(langRef.current, 'layout.stagingTrayLabel')),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const stagingLabelGeo = new THREE.PlaneGeometry(0.14, 0.0525);
    stagingLabelGeo.rotateX(-Math.PI / 2);
    const stagingLabel = new THREE.Mesh(stagingLabelGeo, stagingLabelMat);
    stagingLabel.name = 'staging_tray_label';
    stagingLabel.position.set(stagingCx, BENCH_SURFACE_Y + 0.0028, STAGING_Z_MAX_M - 0.04);
    scene.add(stagingLabel);
    stagingLabelMatRef.current = stagingLabelMat;

    // Vòng 60 (highlight ứng cử): vòng riêng quanh vật tay sẽ cầm — tái
    // dùng geometry/texture vòng selection, màu vàng nhạt 0xfde047 (khác
    // cyan 0x22d3ee vòng chọn, xanh lá 0x34d399 vòng snap, cam đang cầm);
    // không chiếm selectionRingRef.
    const candidateRingMat = new THREE.MeshBasicMaterial({
      map: getFuturisticNeonZoneTexture(),
      color: 0xfde047,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const candidateRingGeo = new THREE.PlaneGeometry(0.14, 0.14);
    candidateRingGeo.rotateX(-Math.PI / 2);
    const candidateRing = new THREE.Mesh(candidateRingGeo, candidateRingMat);
    candidateRing.name = 'hand_candidate_ring';
    candidateRing.position.y = BENCH_SURFACE_Y + 0.0022;
    candidateRing.visible = false;
    scene.add(candidateRing);
    handCandidateRingRef.current = candidateRing;

    // Vòng 59 (RS-S-9): vòng dấu hiệu chặn tại chân vật — RingGeometry
    // phẳng (mẫu đĩa thước đo góc yaw), bán kính đơn vị 1 rồi scale theo
    // kích thước vật mỗi khung. Màu hổ phách + nhãn chữ đi kèm nên đọc
    // được cả khi tắt màu (vòng + chữ, không chỉ dựa vào màu).
    const blockedRingGeo = new THREE.RingGeometry(0.8, 1, 48);
    blockedRingGeo.rotateX(-Math.PI / 2);
    const blockedRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const rotateBlockedRing = new THREE.Mesh(blockedRingGeo, blockedRingMat);
    rotateBlockedRing.position.y = BENCH_SURFACE_Y + 0.004;
    rotateBlockedRing.visible = false;
    scene.add(rotateBlockedRing);
    rotateBlockedRingRef.current = rotateBlockedRing;

    // Vòng 67: FX bền cho flash cạnh sau tap (vòng tại chân 2 instance),
    // xung dọc dây sống, vòng cung mức exploded. Pool cố định, bật/tắt
    // visible + cập nhật vị trí mỗi khung trong vòng lặp animation.
    {
      const fxGroup = new THREE.Group();
      fxGroup.name = 'v67_fx';
      const ringGeo = new THREE.RingGeometry(0.82, 1, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const flashRings: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i += 1) {
        const m = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({
            color: 0x34d399,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -4,
            polygonOffsetUnits: -4,
          }),
        );
        m.visible = false;
        fxGroup.add(m);
        flashRings.push(m);
      }
      const wirePulses: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i += 1) {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.004, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xffffff }),
        );
        m.visible = false;
        fxGroup.add(m);
        wirePulses.push(m);
      }
      const explodeArcBase = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
        }),
      );
      explodeArcBase.visible = false;
      fxGroup.add(explodeArcBase);
      const explodeArc = new THREE.Mesh(
        new THREE.RingGeometry(0.82, 1, 48, 1, 0, 0.01).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        }),
      );
      explodeArc.visible = false;
      fxGroup.add(explodeArc);
      scene.add(fxGroup);
      v67FxRef.current = {
        group: fxGroup,
        flashRings,
        wirePulses,
        explodeArcBase,
        explodeArc,
        explodeArcT: -1,
      };
    }

    // Vòng 61 (tap-3D): khung hover cho nút 3D — 1 hộp cạnh dùng chung cho
    // mọi nút (tối đa 8 khung, như vòng snap: chỉ hiện khi tay đang lơ lửng
    // trên nút). Tạo sẵn, bật/tắt visible theo neo + điểm tay mỗi khung
    // (xem vòng lặp animation sau poseHandAvatar).
    const handButtonFrameGeometry = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(0.052, 0.052, 0.052),
    );
    const handButtonFrameMaterial = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
    });
    for (let i = 0; i < 8; i += 1) {
      const frame = new THREE.LineSegments(
        handButtonFrameGeometry,
        handButtonFrameMaterial,
      );
      frame.visible = false;
      scene.add(frame);
      handButtonFramesRef.current.set(`frame-${i}`, frame);
    }

    // GĐ1 14/12/2026 (tích hợp): mesh trực quan dwell/slider/ý định/
    // fine — pool cố định 1 mesh mỗi loại, bật/tắt visible theo ref
    // trong vòng lặp animation. Màu phân biệt: dwell cam (đang chụm),
    // slider xanh lá, ý định tím nhạt, fine xanh trời đậm quanh vật.
    const mkGd1Ring = (color: number, opacity: number): THREE.Mesh => {
      const geo = new THREE.RingGeometry(0.82, 1, 48);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      );
      m.visible = false;
      scene.add(m);
      return m;
    };
    gd1SliderRingRef.current = mkGd1Ring(0x34d399, 0.95);
    // Iron Man Ngày 3: vòng đích dây (xanh hợp lệ/đỏ cấm/vàng hòa).
    gd1WireRingRef.current = mkGd1Ring(0x34d399, 0.95);
    gd1IntentRingRef.current = mkGd1Ring(0xc4b5fd, 0.9);
    gd1FineRingRef.current = mkGd1Ring(0x0284c7, 0.95);
    {
      // Vòng tiến trình dwell: cung RingGeometry trong mặt phẳng XY,
      // billboard theo camera mỗi khung; geometry dựng lại chỉ khi
      // progress đổi bậc 0,02 (khớp nhịp effect của reducer).
      const dwellRing = new THREE.Mesh(
        new THREE.RingGeometry(0.03, 0.037, 48, 1, 0, 0.01),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        }),
      );
      dwellRing.visible = false;
      scene.add(dwellRing);
      gd1DwellRingRef.current = dwellRing;
      // Ghost dock ý định: đĩa mờ tại đích dock thật (chỉ vẽ bóng,
      // không chạm vật/quỹ đạo rơi).
      const ghostGeo = new THREE.CircleGeometry(0.05, 24);
      ghostGeo.rotateX(-Math.PI / 2);
      const intentGhost = new THREE.Mesh(
        ghostGeo,
        new THREE.MeshBasicMaterial({
          color: 0xc4b5fd,
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      intentGhost.visible = false;
      scene.add(intentGhost);
      gd1IntentGhostRef.current = intentGhost;
    }

    // 🌀 CỔNG CHUYỂN KHÔNG GIAN (TRANSPORTER PORTAL)
    // Đặt trên mặt bàn bên cạnh trục Oy để gửi đồ trở lại kho lưu trữ / xóa thiết bị khỏi bàn thực hành
    const transporterPortalGroup = createTransporterPortalGroup();
    scene.add(transporterPortalGroup);
    transporterPortalRef.current = transporterPortalGroup;

    // 🧠 VÙNG ĐÓN ĐẶT THIẾT BỊ HOLOGRAPHIC TỪ MẠNG NƠ-RON
    const neuralPlacementGroup = createNeuralPlacementTargetGroup();
    scene.add(neuralPlacementGroup);
    neuralPlacementTargetRef.current = neuralPlacementGroup;

    // 3D High-Graphics Flowing Liquid Stream Group (strictly hidden unless actively pouring!)
    const pouringStreamGroup = new THREE.Group();
    pouringStreamGroup.name = 'active_pouring_stream_group';
    pouringStreamGroup.visible = false;

    const pourOuterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7, // Xanh lơ đậm đà rõ nét chuẩn PBR, nhận diện tức thì có/không có nước
      attenuationColor: new THREE.Color(0x004e89),
      attenuationDistance: 0.022,
      transmission: 0.46,
      roughness: 0.010,
      metalness: 0.0,
      ior: 1.333,
      reflectivity: 0.98,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    // Dòng nước co thắt khí động học: phần đỉnh dày 3.6mm, phần đuôi thon nhỏ 1.8mm do gia tốc trọng trường
    const pourOuterMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0018, 0.0036, 0.14, 20),
      pourOuterMat,
    );
    pourOuterMesh.name = 'pour_outer';
    pourOuterMesh.renderOrder = 6;
    pouringStreamGroup.add(pourOuterMesh);

    const pourCoreMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0010, 0.0020, 0.14, 14),
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    );
    pourCoreMesh.name = 'pour_core';
    pourCoreMesh.renderOrder = 7;
    pouringStreamGroup.add(pourCoreMesh);

    const pourDropGeo = new THREE.SphereGeometry(0.0026, 12, 12);
    for (let d = 0; d < 12; d++) {
      const drop = new THREE.Mesh(pourDropGeo, pourOuterMat);
      drop.name = `pour_drop_${d}`;
      drop.scale.set(0.85, 1.4, 0.85);
      drop.renderOrder = 7;
      pouringStreamGroup.add(drop);
    }

    // 3 Vòng sóng va chạm đồng tâm đa pha khi dòng nước tiếp xúc mặt chất lỏng
    for (let r = 0; r < 3; r++) {
      const splash = new THREE.Mesh(
        new THREE.RingGeometry(0.003 + r * 0.006, 0.007 + r * 0.008, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: r === 0 ? 0xf0f9ff : (r === 1 ? 0xbae6fd : 0x7dd3fc),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88 - r * 0.22,
          depthWrite: false,
        }),
      );
      splash.name = `pour_splash_${r}`;
      splash.renderOrder = 7;
      pouringStreamGroup.add(splash);
    }

    // Vũng nước loang tràn trên mặt bàn khi rót ra ngoài (spill puddle)
    const spillPuddleGeo = new THREE.CircleGeometry(0.045, 36);
    spillPuddleGeo.rotateX(-Math.PI / 2);
    const spillPuddleMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      attenuationColor: new THREE.Color(0x7dd3fc),
      attenuationDistance: 0.12,
      transmission: 0.90,
      roughness: 0.02,
      ior: 1.333,
      specularIntensity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    const spillPuddleMesh = new THREE.Mesh(spillPuddleGeo, spillPuddleMat);
    spillPuddleMesh.name = 'bench_spill_puddle';
    spillPuddleMesh.position.set(0, BENCH_SURFACE_Y + 0.0006, 0);
    spillPuddleMesh.visible = false;
    scene.add(spillPuddleMesh);

    scene.add(pouringStreamGroup);
    pouringStreamRef.current = pouringStreamGroup;

    // =========================================================================
    // TINKERCAD-STYLE 3D GIZMO GROUP:
    // 1. Mũi tên di chuyển độ cao (▲/▼) đặt tách biệt PHÍA TRÊN đỉnh thiết bị (không nằm trong lòng thiết bị)
    // 2. Vòng quay 360° theo chiều đứng (Vertical Tilt Ring) hiện rõ nét + Cặp mũi tên xoay nghiêng
    // 3. Vòng quay 360° theo mặt bàn (Horizontal Table Ring) hiện rõ nét + Cặp mũi tên xoay ngang
    // * QUAN TRỌNG: Chỉ khi chọn đúng vào MŨI TÊN của vòng xoay thì mới xoay; bấm vào thiết bị thì di chuyển bám chuột!
    // =========================================================================
    const tinkercadGizmoGroup = new THREE.Group();
    tinkercadGizmoGroup.name = 'tinkercad_gizmo_group';
    tinkercadGizmoGroup.visible = false;

    // 1A. Vertical Elevation Arrow Subgroup (Đặt hoàn toàn PHÍA TRÊN thiết bị)
    const verticalArrowGroup = new THREE.Group();
    verticalArrowGroup.name = 'tinkercad_vertical_arrow_group';

    const vArrowMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.94,
    });
    vArrowMat.name = 'v_arrow_mat';

    // Trụ nối mảnh từ đỉnh thiết bị lên cụm mũi tên độ cao
    const vConnectorStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0012, 0.0012, 0.024, 8),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        opacity: 0.55,
      }),
    );
    vConnectorStem.position.y = -0.022;
    vConnectorStem.renderOrder = 20;
    verticalArrowGroup.add(vConnectorStem);

    const vArrowShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0024, 0.0024, 0.026, 14),
      vArrowMat,
    );
    vArrowShaft.position.y = 0.006;
    vArrowShaft.renderOrder = 24;
    vArrowShaft.userData.tinkercadHandle = 'elevate-y';
    verticalArrowGroup.add(vArrowShaft);

    const vArrowConeUp = new THREE.Mesh(
      new THREE.ConeGeometry(0.0105, 0.023, 20),
      vArrowMat,
    );
    vArrowConeUp.position.y = 0.028;
    vArrowConeUp.renderOrder = 25;
    vArrowConeUp.userData.tinkercadHandle = 'elevate-y';
    verticalArrowGroup.add(vArrowConeUp);

    const vArrowConeDown = new THREE.Mesh(
      new THREE.ConeGeometry(0.0075, 0.014, 16),
      vArrowMat,
    );
    vArrowConeDown.rotation.x = Math.PI;
    vArrowConeDown.position.y = -0.009;
    vArrowConeDown.renderOrder = 25;
    vArrowConeDown.userData.tinkercadHandle = 'elevate-y';
    verticalArrowGroup.add(vArrowConeDown);

    // Vùng bắt chuột riêng cho mũi tên độ cao phía trên đỉnh thiết bị
    const vArrowHitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.068, 12),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
      }),
    );
    vArrowHitbox.position.y = 0.012;
    vArrowHitbox.renderOrder = 28;
    vArrowHitbox.userData.tinkercadHandle = 'elevate-y';
    verticalArrowGroup.add(vArrowHitbox);

    tinkercadGizmoGroup.add(verticalArrowGroup);

    // Trụ chỉ báo độ cao từ mặt bàn lên đáy thiết bị khi thiết bị đang trên không
    const altStemGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 1, 8);
    const altStemMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      depthTest: true,
      depthWrite: false,
    });
    const altStemMesh = new THREE.Mesh(altStemGeo, altStemMat);
    altStemMesh.name = 'tinkercad_altitude_stem';
    altStemMesh.renderOrder = 8;
    altStemMesh.visible = false;
    tinkercadGizmoGroup.add(altStemMesh);

    // 1B. VÒNG QUAY 360° THEO CHIỀU ĐỨNG (Vertical 360° Tilt Ring)
    // Vòng tròn 360° hiện rõ nét, lõi trong suốt. Bản thân vòng KHÔNG chặn chuột để di chuyển vật mượt mà;
    // CHỈ khi bấm đúng vào MŨI TÊN XOAY trên vòng thì mới nghiêng bình!
    const tiltRingGroup = new THREE.Group();
    tiltRingGroup.name = 'tinkercad_tilt_ring_group';

    const arcRadius = 0.095;

    const holoProtractorMat = new THREE.MeshBasicMaterial({
      map: getFuturisticNeonProtractorTexture(),
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.84,
      depthTest: true,
      depthWrite: false,
    });
    const holoProtractorDisc = new THREE.Mesh(
      new THREE.RingGeometry(arcRadius * 0.80, arcRadius * 1.06, 72),
      holoProtractorMat,
    );
    holoProtractorDisc.name = 'neon_protractor_disc';
    holoProtractorDisc.renderOrder = 6;
    // KHÔNG gán userData.tinkercadHandle cho vành tròn để không cản trở thao tác nắm kéo thân thiết bị!
    tiltRingGroup.add(holoProtractorDisc);

    // Gắn 2 Cụm Mũi Tên Xoay 2 Chiều (Trái & Phải) trên Vòng Quay Đứng 360°
    const handleRadiusVert = arcRadius * 0.92;
    tiltRingGroup.add(
      createCurvedRotationArrowHandle(
        'tilt-pour',
        handleRadiusVert,
        Math.PI * 0.20, // Góc phải trên (36°)
        0x00f0ff,
      ),
    );
    tiltRingGroup.add(
      createCurvedRotationArrowHandle(
        'tilt-pour',
        handleRadiusVert,
        Math.PI * 0.80, // Góc trái trên (144°)
        0x00f0ff,
      ),
    );

    tinkercadGizmoGroup.add(tiltRingGroup);

    // 1C. VÒNG QUAY 360° THEO MẶT BÀN (Horizontal 360° Table Yaw Ring)
    // Vòng tròn 360° nằm song song mặt bàn hiện rõ nét, kèm cặp mũi tên xoay ngang.
    // CHỈ khi bấm đúng vào MŨI TÊN XOAY trên vòng mặt bàn thì mới xoay hướng thiết bị!
    const yawRingGroup = new THREE.Group();
    yawRingGroup.name = 'tinkercad_yaw_ring_group';

    const yawRadius = 0.098;
    const yawProtractorMat = new THREE.MeshBasicMaterial({
      map: getFuturisticNeonProtractorTexture(),
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthTest: true,
      depthWrite: false,
    });
    const yawProtractorDisc = new THREE.Mesh(
      new THREE.RingGeometry(yawRadius * 0.80, yawRadius * 1.06, 72).rotateX(
        -Math.PI / 2,
      ),
      yawProtractorMat,
    );
    yawProtractorDisc.name = 'neon_yaw_disc';
    yawProtractorDisc.renderOrder = 5;
    yawRingGroup.add(yawProtractorDisc);

    // Khung chứa 2 Cụm Mũi Tên Xoay trên mặt phẳng ngang (XZ) của Vòng Quay Mặt Bàn
    const yawArrowsPlane = new THREE.Group();
    yawArrowsPlane.rotation.x = -Math.PI / 2;
    const handleRadiusHoriz = yawRadius * 0.92;
    // Đặt ở phía trước bên phải (-55°) và phía trước bên trái (-125°) hướng về phía người dùng
    yawArrowsPlane.add(
      createCurvedRotationArrowHandle(
        'rotate-y',
        handleRadiusHoriz,
        -Math.PI * 0.32,
        0x2dd4bf,
      ),
    );
    yawArrowsPlane.add(
      createCurvedRotationArrowHandle(
        'rotate-y',
        handleRadiusHoriz,
        -Math.PI * 0.68,
        0x2dd4bf,
      ),
    );
    yawRingGroup.add(yawArrowsPlane);

    tinkercadGizmoGroup.add(yawRingGroup);
    scene.add(tinkercadGizmoGroup);
    tinkercadGizmoRef.current = tinkercadGizmoGroup;

    // 1D. Surrounding Proximity Zone Rings Group around all Liquid Vessels on the Workbench
    const vesselZonesGroup = new THREE.Group();
    vesselZonesGroup.name = 'vessel_proximity_zones_group';
    scene.add(vesselZonesGroup);
    vesselZonesGroupRef.current = vesselZonesGroup;

    // 1E. Live 3D Optical Bench Ray-Tracing, Power Cables & Virtual Image Ghost Group
    const opticalAssemblyGroup = new THREE.Group();
    opticalAssemblyGroup.name = 'optical_bench_assembly_group';
    scene.add(opticalAssemblyGroup);
    opticalAssemblyGroupRef.current = opticalAssemblyGroup;

    // 1F. Live 3D Rubberband Dynamic Wire Dragging Group
    const dynamicWireGroup = new THREE.Group();
    dynamicWireGroup.name = 'dynamic_wire_drag_group';
    scene.add(dynamicWireGroup);
    dynamicWireDragGroupRef.current = dynamicWireGroup;

    // 1G. Live 3D Contextual Neural Synapse Beams Group (AR Neural Guide)
    const neuralSynapseBeamGroup = new THREE.Group();
    neuralSynapseBeamGroup.name = 'neural_synapse_beam_group';
    scene.add(neuralSynapseBeamGroup);
    neuralSynapseBeamGroupRef.current = neuralSynapseBeamGroup;

    // 1H. Live 3D Epistemic Knowledge Network Group (3-Tier Hologram Tags & Eureka Laws)
    epistemicHologramRenderer.group.position.set(0, BENCH_SURFACE_Y, 0);
    scene.add(epistemicHologramRenderer.group);
    scene.add(inSituMicroscopicLens.group);

    // OrbitControls: Bật chế độ Phóng to / Thu nhỏ lấy con trỏ chuột làm tâm (zoomToCursor = true)
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = !isSoftwareGl;
    orbit.dampingFactor = 0.08;
    orbit.zoomToCursor = true;
    orbit.minDistance = 0.22;
    orbit.maxDistance = 12.5;
    orbit.maxPolarAngle = Math.PI / 2 - 0.02;
    orbit.target.set(0, BENCH_SURFACE_Y + 0.05, -0.01);
    orbit.update();
    orbitRef.current = orbit;

    // Developer & Visual Audit Inspection Hook for Multi-Angle PBR Screenshots
    if (typeof window !== 'undefined') {
      (window as unknown as { __openlabAudit?: Record<string, unknown> }).__openlabAudit = {
        camera,
        orbit,
        scene,
        renderer,
        benchSurfaceY: BENCH_SURFACE_Y,
        setCameraView: (camX: number, camY: number, camZ: number, tgtX = 0, tgtY = BENCH_SURFACE_Y + 0.05, tgtZ = -0.01) => {
          camera.position.set(camX, camY, camZ);
          orbit.target.set(tgtX, tgtY, tgtZ);
          orbit.update();
          // Bóng chỉ vẽ lại khi vị trí/số vật đổi hoặc đang kéo.
        if (qualityMode !== 'off' && renderer.shadowMap.enabled) {
          const sig = instancesRef.current
            .map((i) => `${i.instanceId}:${i.transform.positionM.map((v) => Math.round(v * 1000)).join(',')}`)
            .join('|');
          if (sig !== shadowSignature || dragStateRef.current.isDragging) {
            shadowSignature = sig;
            renderer.shadowMap.needsUpdate = true;
          }
        }
        // Vòng vàng nổi một thiết bị đích của bước hiện tại.
        if (guideTargetRingRef.current) {
          const targetId = guideTargetInstanceIdRef.current;
          const target = targetId
            ? instancesRef.current.find((i) => i.instanceId === targetId)
            : undefined;
          guideTargetRingRef.current.visible = Boolean(target) && targetId !== selectedInstanceIdRef.current;
          if (target) {
            guideTargetRingRef.current.position.set(
              target.transform.positionM[0], BENCH_SURFACE_Y + 0.003, target.transform.positionM[2],
            );
          }
        }
        const renderStartMs = performance.now();
        renderer.render(scene, camera);
        // Nấc tự động theo p95 khoảng khung + thời gian vẽ thật (chỉ
        // mode auto). Đợt 3B: đo thời gian vẽ để nấc low khóa 30 fps
        // vẫn nâng lại được khi vẽ rẻ (khoảng khung ~33 ms do khóa).
        if (qualityMode === 'auto' && !isSoftwareGl) {
          const intervalMs = lastRenderAtMs > 0 ? renderStartMs - lastRenderAtMs : 0;
          const renderMs = performance.now() - renderStartMs;
          // Chỉ lấy mẫu khi khung liên tục (kéo/xoay/hoạt ảnh), bỏ qua
          // khoảng rảnh giữa các lần vẽ theo nhu cầu.
          if (intervalMs > 0 && intervalMs < 100) {
            frameTimesMs.push(intervalMs);
            renderTimesMs.push(renderMs);
          }
          if (frameTimesMs.length >= 60) {
            const decision = decideTier(
              qualityTier, frameP95(frameTimesMs), slowWindows, fastWindows,
              frameP95(renderTimesMs),
            );
            frameTimesMs.length = 0;
            renderTimesMs.length = 0;
            slowWindows = decision.slowWindows;
            fastWindows = decision.fastWindows;
            if (decision.changed) applyQualityTier(decision.tier);
          }
        }
        lastRenderAtMs = renderStartMs;
        },
      };
    }

    let lastResetTime = 0;

    // Cancel scripted camera preset transition if user manually orbits or scrolls mouse wheel
    orbit.addEventListener('start', () => {
      // GĐ3: ghi mốc thao tác thủ công — zoom tay bỏ qua 300 ms sau đó.
      lastManualOrbitMsRef.current = performance.now();
      // Vòng 62 (§2.2 điểm gắn 1): bật cờ đếm xoay camera khi kéo bằng chuột
      // thật (touch/bút không bật — D-5; đặt trước guard 450 ms bên dưới).
      orbitMouseDragArmedRef.current = wasRecentRealMousePointerDown();
      // Vòng 51 (G8): chuột bắt đầu orbit → xóa home xoay khung nhìn
      // (phiên xoay tay cũ kết thúc; bắt đầu xoay lại thì lấy home mới).
      // Đặt TRƯỚC guard 450 ms để home luôn bị xóa dù goal chưa reset.
      viewportRotateHomeRef.current = null;
      if (performance.now() - lastResetTime < 450) return;
      cameraGoalPosRef.current = null;
      cameraGoalTargetRef.current = null;
    });
    orbit.addEventListener('end', () => {
      // Vòng 62 (§2.2): kết thúc kéo xoay → tắt cờ đếm 1 lần.
      orbitMouseDragArmedRef.current = false;
    });
    renderer.domElement.addEventListener(
      'wheel',
      () => {
        // GĐ3: ghi mốc thao tác thủ công — zoom tay bỏ qua 300 ms sau đó.
        lastManualOrbitMsRef.current = performance.now();
        // Vòng 51 (G8): như orbit 'start' — lăn chuột cũng xóa home xoay
        // khung nhìn trước guard 450 ms.
        viewportRotateHomeRef.current = null;
        if (performance.now() - lastResetTime < 450) return;
        cameraGoalPosRef.current = null;
        cameraGoalTargetRef.current = null;
      },
      { passive: true },
    );

    // TransformControls (Used only when explicitly in 'rotate' mode or Teacher gizmo mode)
    const transformControls = new TransformControls(camera, renderer.domElement);
    transformControls.setSize(0.65);
    transformControls.showY = false;
    const tcHelper = (transformControls as unknown as { getHelper?: () => THREE.Object3D })
      .getHelper
      ? (transformControls as unknown as { getHelper: () => THREE.Object3D }).getHelper()
      : (transformControls as unknown as THREE.Object3D);
    scene.add(tcHelper);
    transformRef.current = transformControls;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    // Đợt 3A máy yếu: cửa sổ frame time cho nấc tự động + chữ ký cảnh
    // cho bóng đổ + mốc khóa fps nấc thấp.
    const frameTimesMs: number[] = [];
    const renderTimesMs: number[] = [];
    let slowWindows = 0;
    let fastWindows = 0;
    let lastRenderAtMs = 0;
    let shadowSignature = '';
    const applyQualityTier = (tier: RenderQualityTier) => {
      qualityTier = tier;
      qualitySettings = settingsFor(qualityMode, tier);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, qualitySettings.pixelRatioCap));
      renderer.setSize(mount.clientWidth || width, mount.clientHeight || height, false);
      renderer.shadowMap.enabled = !isSoftwareGl && qualitySettings.shadowsEnabled;
      renderer.shadowMap.type = tier === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      if (keyLight.shadow.mapSize.width !== qualitySettings.shadowMapSize) {
        keyLight.shadow.mapSize.set(qualitySettings.shadowMapSize, qualitySettings.shadowMapSize);
        keyLight.shadow.map?.dispose();
        keyLight.shadow.map = null;
      }
      renderer.shadowMap.needsUpdate = true;
      shadowSignature = '';
      openLabAssetLoader.setSoftwareGlMode(isSoftwareGl || qualitySettings.glassLow);
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (gl.flush) gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    // -----------------------------------------------------------------
    // Vòng 75 (B5): wiring lượt đo photogate — arm khi bi ở khấc giữ +
    // 2 cổng đúng khấc + máng trên bàn; thả bằng tap chốt / nhấp chuột /
    // nút inspector; bi lăn theo mô hình B3, break cắt đoạn + nội suy;
    // instanceState là bản chiếu cho inspector + guard WF-04 (V76) đọc.
    // -----------------------------------------------------------------
    const photogateArchOf = (i: SceneInstance): string | undefined =>
      assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype;
    const photogateGravity = (): number => {
      const v = envVarsRef.current?.gravityMps2?.value;
      return typeof v === 'number' && Number.isFinite(v) && v > 0
        ? v
        : PHOTOGATE_DEFAULT_GRAVITY_MPS2;
    };
    const photogatePatch = (
      instanceId: string,
      patch: Partial<SceneInstance['instanceState']>,
    ): void => {
      onUpdateInstanceStateRef.current?.(instanceId, patch);
    };
    const photogateGateOf = (
      trackId: string,
      assetId: string,
      slot: 'photogate-notch-A' | 'photogate-notch-B',
    ): SceneInstance | undefined =>
      instancesRef.current.find(
        (i) =>
          i.assetId === assetId &&
          i.instanceState.attachedToInstanceId === trackId &&
          i.instanceState.attachmentSlot === slot,
      );
    const photogateBallOf = (trackId: string): SceneInstance | undefined =>
      instancesRef.current.find(
        (i) =>
          i.assetId === 'OL3D-EQP-SPH-0001' &&
          i.instanceState.attachedToInstanceId === trackId,
      );
    const photogateClearGates = (trackId: string): void => {
      for (const [assetId, slot] of [
        ['OL3D-EQP-PHO-0001', 'photogate-notch-A'],
        ['OL3D-EQP-PHO-0002', 'photogate-notch-B'],
      ] as const) {
        const g = photogateGateOf(trackId, assetId, slot);
        if (g) {
          photogatePatch(g.instanceId, {
            photogateBreakTimeS: undefined,
            photogateDeltaTS: undefined,
            photogateLedUntilMs: undefined,
          });
        }
      }
    };
    const photogateCommitBall = (trackId: string, localXM: number): void => {
      const track = instancesRef.current.find((i) => i.instanceId === trackId);
      const ball = photogateBallOf(trackId);
      if (!track || !ball) return;
      const yaw = track.transform.rotationRad[1] ?? 0;
      const wx = track.transform.positionM[0] + localXM * Math.cos(yaw);
      const wz = track.transform.positionM[2] - localXM * Math.sin(yaw);
      onUpdateTransformRef.current(
        ball.instanceId,
        [
          Number(wx.toFixed(4)),
          Number(photogateSurfaceYM(localXM).toFixed(4)),
          Number(wz.toFixed(4)),
        ],
        [0, Number(yaw.toFixed(4)), 0],
      );
    };
    function photogateRelease(trackId: string): void {
      const st = photogateRunsRef.current.get(trackId);
      const track = instancesRef.current.find((i) => i.instanceId === trackId);
      if (!st || !track || st.phase !== 'armed') return;
      const nowS = performance.now() / 1000;
      if (!releasePhotogateRun(st, nowS)) return;
      photogateBallPrevXRef.current.set(trackId, PHOTOGATE_RELEASE_X_M);
      photogateTrackPosRef.current.set(trackId, [
        track.transform.positionM[0],
        track.transform.positionM[2],
        track.transform.rotationRad[1] ?? 0,
      ]);
      photogatePatch(trackId, {
        photogateRunPhase: 'rolling',
        photogateRunIndex: st.runIndex,
      });
      const ball = photogateBallOf(trackId);
      if (ball) {
        // Bi rời khấc giữ nhưng vẫn thuộc máng (attachedTo giữ nguyên);
        // slot về 'bench' để không còn tính là đang giữ.
        photogatePatch(ball.instanceId, { attachmentSlot: 'bench' });
        photogateCommitBall(trackId, PHOTOGATE_RELEASE_X_M);
      }
      const pin = instanceObjectsRef.current
        .get(trackId)
        ?.getObjectByName('release_pin');
      if (pin) {
        pin.position.y -= 0.008;
        setTimeout(() => {
          pin.position.y += 0.008;
          requestRender();
        }, 160);
      }
      requestRender();
    }
    function photogateReset(trackId: string): void {
      const st = photogateRunsRef.current.get(trackId);
      if (!st) return;
      const wasRolling = st.phase === 'rolling';
      resetPhotogateRun(st);
      photogateSettlingRef.current.delete(trackId);
      photogatePatch(trackId, {
        photogateRunPhase: 'idle',
        photogateBreakTimeS: undefined,
        photogateDeltaTS: undefined,
        photogateLowFrame: undefined,
      });
      photogateClearGates(trackId);
      if (wasRolling) {
        photogateCommitBall(
          trackId,
          photogateBallPrevXRef.current.get(trackId) ?? PHOTOGATE_RELEASE_X_M,
        );
      }
      requestRender();
    }
    function photogateStepFrame(nowMs: number): boolean {
      let more = false;
      const nowS = nowMs / 1000;
      const insts = instancesRef.current;
      for (const track of insts) {
        if (!track.visible || photogateArchOf(track) !== 'inclined-track') continue;
        const trackId = track.instanceId;
        const onBench = track.instanceState.attachmentSlot === 'bench';
        let st = photogateRunsRef.current.get(trackId);
        if (!st) {
          st = createPhotogateRunState();
          photogateRunsRef.current.set(trackId, st);
        }
        const gateA = photogateGateOf(trackId, 'OL3D-EQP-PHO-0001', 'photogate-notch-A');
        const gateB = photogateGateOf(trackId, 'OL3D-EQP-PHO-0002', 'photogate-notch-B');
        const ballHold = insts.find(
          (i) =>
            i.assetId === 'OL3D-EQP-SPH-0001' &&
            i.instanceState.attachedToInstanceId === trackId &&
            i.instanceState.attachmentSlot === 'photogate-hold',
        );
        // Q4 (V75): làn trống < 1,00 m → cảnh báo 1 lần/mỗi lần đặt máng.
        if (onBench) {
          const lane = benchFreeLanes(
            insts,
            (i) => {
              const bb = assetsMapRef.current.get(i.assetId)?.geometry.boundingBoxM;
              return bb
                ? rotatedHalfExtentM(
                    { width: bb.width, depth: bb.depth },
                    i.transform.rotationRad[1] ?? 0,
                  )
                : undefined;
            },
            photogateArchOf,
            { heldInstanceId: trackId },
          );
          if (lane.verdict === 'none') {
            if (!photogateLaneToastRef.current.has(trackId)) {
              photogateLaneToastRef.current.add(trackId);
              onNotifyRef.current(
                translate(langRef.current, 'photogate.noLane', { p0: '1.00' }),
                'warning',
              );
            }
          } else {
            photogateLaneToastRef.current.delete(trackId);
          }
        }
        if (st.phase === 'rolling' || photogateSettlingRef.current.has(trackId)) {
          more = true;
          const snap = photogateTrackPosRef.current.get(trackId);
          const moved =
            !snap ||
            Math.abs(snap[0] - track.transform.positionM[0]) > 1e-6 ||
            Math.abs(snap[1] - track.transform.positionM[2]) > 1e-6 ||
            Math.abs(snap[2] - (track.transform.rotationRad[1] ?? 0)) > 1e-6;
          if (st.phase === 'rolling' && (!gateA || !gateB || moved || !onBench)) {
            // Cổng bị tháo / máng bị dời giữa lượt → hủy lượt, không bịa Δt.
            photogateReset(trackId);
            continue;
          }
          const g = photogateGravity();
          const x = photogateBallXMAt(nowS - (st.releaseWallS ?? nowS), g);
          const ball = photogateBallOf(trackId);
          const obj = ball ? instanceObjectsRef.current.get(ball.instanceId) : undefined;
          const yaw = track.transform.rotationRad[1] ?? 0;
          if (obj) {
            obj.position.set(
              track.transform.positionM[0] + x * Math.cos(yaw),
              BENCH_SURFACE_Y + photogateSurfaceYM(x),
              track.transform.positionM[2] - x * Math.sin(yaw),
            );
            const prevX = photogateBallPrevXRef.current.get(trackId) ?? x;
            obj.rotation.z -= (x - prevX) / PHOTOGATE_BALL_RADIUS_M;
            photogateBallPrevXRef.current.set(trackId, x);
          }
          if (st.phase === 'rolling') {
            const events = stepPhotogateRun(st, x, nowS);
            for (const ev of events) {
              if (ev.type === 'break') {
                photogatePatch(trackId, {
                  photogateBreakTimeS: { A: st.tAS, B: st.tBS },
                });
                const gate = ev.gateId === 'A' ? gateA : gateB;
                if (gate) {
                  photogatePatch(gate.instanceId, {
                    photogateBreakTimeS:
                      ev.gateId === 'A' ? { A: ev.tS } : { B: ev.tS },
                    photogateLedUntilMs: Date.now() + 2000,
                  });
                }
              } else if (ev.type === 'done') {
                photogatePatch(trackId, {
                  photogateDeltaTS: ev.deltaTS,
                  photogateRunPhase: 'done',
                  photogateLowFrame: st.lowFrame,
                });
                if (gateB) {
                  photogatePatch(gateB.instanceId, {
                    photogateDeltaTS: ev.deltaTS,
                    photogateLedUntilMs: Date.now() + 2000,
                  });
                }
                photogateSettlingRef.current.add(trackId);
              } else {
                photogatePatch(trackId, {
                  photogateRunPhase: 'idle',
                  photogateLowFrame: st.lowFrame,
                });
                photogateSettlingRef.current.add(trackId);
              }
            }
          }
          if (x >= photogateBallStoppedXM() - 1e-9) {
            photogateSettlingRef.current.delete(trackId);
            photogateCommitBall(trackId, x);
          }
          continue;
        }
        const ready = onBench && gateA !== undefined && gateB !== undefined && ballHold !== undefined;
        if (ready && (st.phase === 'idle' || st.phase === 'done')) {
          if (armPhotogateRun(st)) {
            photogatePatch(trackId, {
              photogateRunPhase: 'armed',
              photogateRunIndex: st.runIndex + 1,
              photogateBreakTimeS: undefined,
              photogateDeltaTS: undefined,
              photogateLowFrame: undefined,
            });
            photogateClearGates(trackId);
          }
        } else if (!ready && st.phase === 'armed') {
          resetPhotogateRun(st);
          photogatePatch(trackId, { photogateRunPhase: 'idle' });
        }
        for (const gate of [gateA, gateB]) {
          if (gate && (gate.instanceState.photogateLedUntilMs ?? 0) > Date.now() - 150) {
            more = true;
          }
        }
      }
      return more;
    }

    // Bài 15/17: bước khung chuyển động liên tục cho đúng 3 archetype
    // có chuyển động theo lõi; điều kiện giữ khung nằm ở
    // stepCoreMotionFrame (đọc coreVisualState một nguồn sự thật).
    function coreMotionStepFrame(): boolean {
      let more = false;
      for (const inst of instancesRef.current) {
        const arch = assetsMapRef.current.get(inst.assetId)?.geometry.proceduralArchetype;
        if (
          arch !== 'wind-turbine' &&
          arch !== 'hydro-turbine' &&
          arch !== 'anti-parallel-led-pair'
        ) {
          continue;
        }
        const obj = instanceObjectsRef.current.get(inst.instanceId);
        if (obj && stepCoreMotionFrame(obj, inst, arch)) more = true;
      }
      return more;
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      // Khóa 30 fps ở nấc thấp: hoãn khung tới mốc 33 ms.
      if (qualitySettings.fpsCap && lastRenderAtMs > 0) {
        const waitMs = 1000 / qualitySettings.fpsCap - (performance.now() - lastRenderAtMs);
        if (waitMs > 1) {
          renderBusy = true;
          frameId = window.setTimeout(() => { renderBusy = false; requestRender(); }, waitMs);
          return;
        }
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsMoreFrames = false;

        // A. Smooth Camera Preset Interpolation
        if (cameraGoalPosRef.current && cameraGoalTargetRef.current) {
          // 24/12 tối: đang xoay khung bằng tay thì damp λ16 (λ10 cộng
          // trễ ~100 ms làm xoay ì); ngoài phiên xoay giữ λ10 cũ.
          const camDampLambda =
            handFuncEnabled() && performance.now() < viewportRotateActiveUntilRef.current
              ? 16
              : 10;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            cameraGoalPosRef.current.x,
            camDampLambda,
            dt,
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            cameraGoalPosRef.current.y,
            camDampLambda,
            dt,
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            cameraGoalPosRef.current.z,
            camDampLambda,
            dt,
          );
          orbit.target.x = THREE.MathUtils.damp(
            orbit.target.x,
            cameraGoalTargetRef.current.x,
            camDampLambda,
            dt,
          );
          orbit.target.y = THREE.MathUtils.damp(
            orbit.target.y,
            cameraGoalTargetRef.current.y,
            camDampLambda,
            dt,
          );
          orbit.target.z = THREE.MathUtils.damp(
            orbit.target.z,
            cameraGoalTargetRef.current.z,
            camDampLambda,
            dt,
          );

          if (
            camera.position.distanceTo(cameraGoalPosRef.current) < 0.003 &&
            orbit.target.distanceTo(cameraGoalTargetRef.current) < 0.003
          ) {
            cameraGoalPosRef.current = null;
            cameraGoalTargetRef.current = null;
          } else {
            needsMoreFrames = true;
          }
        }

        // B. Smooth Direct Object Dragging (Bám chuột 1:1 mượt mà, dễ dàng) & Momentum Tilt Kinematics
        const ds = dragStateRef.current;
        if (ds.isDragging && ds.instanceId) {
          const draggedObj = instanceObjectsRef.current.get(ds.instanceId);
          if (draggedObj) {
            const draggedInst = instancesRef.current.find((i) => i.instanceId === ds.instanceId);
            const draggedAsset = draggedInst ? assetsMapRef.current.get(draggedInst.assetId) : undefined;
            const draggedArch = draggedAsset?.geometry.proceduralArchetype;
            const customDraggedMod = draggedAsset ? htmlEquipmentModuleRegistry.getModule(draggedAsset.assetId) : null;

            // Physical virtual mass calculation: equipment tare mass + contained fluid mass (F = m * a)
            let massKg = 0.15; // default 150g
            if (draggedInst) {
              const state = draggedInst.instanceState;
              const assetId = draggedInst.assetId;
              if (assetId.includes('scale') || assetId.includes('balance') || draggedArch === 'electronic-balance') {
                massKg = 0.75;
              } else if (draggedArch === 'overflow-can') {
                massKg = 0.28;
              } else if (draggedArch === 'beaker-250' || draggedArch === 'erlenmeyer-flask') {
                massKg = 0.12;
              } else if (draggedArch === 'graduated-cylinder') {
                massKg = 0.14;
              } else if (draggedArch === 'porcelain-dish') {
                massKg = 0.08;
              } else if (draggedArch === 'water-dispenser') {
                massKg = 1.20;
              } else if (assetId.includes('iron') || assetId.includes('copper') || assetId.includes('brass') || assetId.includes('aluminum')) {
                massKg = (state.massG ?? 150) / 1000;
              } else if (assetId.includes('ruler') || assetId.includes('dropper') || assetId.includes('spoon')) {
                massKg = 0.025;
              }
              if (typeof state.volumeMl === 'number' && state.volumeMl > 0) {
                massKg += state.volumeMl * 0.001;
              }
            }

            // Virtual mass inertia damping lambda: tau ~ sqrt(m), dampLambda ~ 1/tau
            const dampLambdaXZ = THREE.MathUtils.clamp(
              32.0 / Math.sqrt(massKg * 5.0 + 0.15),
              14.0,
              65.0,
            );
            const dampLambdaY = THREE.MathUtils.clamp(
              24.0 / Math.sqrt(massKg * 4.0 + 0.20),
              12.0,
              48.0,
            );

            const prevX = draggedObj.position.x;
            const prevZ = draggedObj.position.z;
            const nextX = THREE.MathUtils.damp(
              draggedObj.position.x,
              ds.targetPos.x,
              dampLambdaXZ,
              dt,
            );
            const nextY = THREE.MathUtils.damp(
              draggedObj.position.y,
              ds.targetPos.y,
              dampLambdaY,
              dt,
            );
            const nextZ = THREE.MathUtils.damp(
              draggedObj.position.z,
              ds.targetPos.z,
              dampLambdaXZ,
              dt,
            );

            const vx = (nextX - prevX) / Math.max(0.004, dt);
            const vz = (nextZ - prevZ) / Math.max(0.004, dt);
            draggedObj.position.set(nextX, nextY, nextZ);

            const isLiquidContainer =
              (draggedArch === 'graduated-cylinder' ||
                draggedArch === 'beaker-250' ||
                draggedArch === 'overflow-can' ||
                draggedArch === 'erlenmeyer-flask' ||
                draggedArch === 'porcelain-dish' ||
                draggedArch === 'distillation-flask') &&
              Boolean(customDraggedMod ? customDraggedMod.moduleControls.canHoldLiquid !== false : true);

            // CHỈ bình chứa chất lỏng thực thụ mới có động học nghiêng nhẹ khi di chuyển & uốn mặt nước
            if (isLiquidContainer) {
              const targetTiltZ = THREE.MathUtils.clamp(-vx * 0.14, -0.16, 0.16);
              const targetTiltX = THREE.MathUtils.clamp(vz * 0.14, -0.16, 0.16);
              draggedObj.rotation.z = THREE.MathUtils.damp(
                draggedObj.rotation.z,
                targetTiltZ,
                14,
                dt,
              );
              draggedObj.rotation.x = THREE.MathUtils.damp(
                draggedObj.rotation.x,
                targetTiltX,
                14,
                dt,
              );

              // Deform internal liquid surface by natural gravity & hydrostatics
              syncHydrostaticLiquidToGravity(
                draggedObj,
                undefined,
                now,
                THREE.MathUtils.clamp(-vx * 0.06, -0.08, 0.08),
              );
            } else {
              // Thiết bị cơ học (đòn bẩy, giá đỡ, thước cặp, lực kế) TUYỆT ĐỐI đứng thẳng, không nghiêng đổ nước
              draggedObj.rotation.z = THREE.MathUtils.damp(draggedObj.rotation.z, 0, 24, dt);
              draggedObj.rotation.x = THREE.MathUtils.damp(draggedObj.rotation.x, 0, 24, dt);
            }

            // Khi đưa vào Khu trưng bày ('shelf'), thu nhỏ tượng trưng (0.46x) để nằm gọn trên kệ kính mờ 20cm
            const goalScale = ds.hoverSlot === 'shelf' ? 0.46 : 1.0;
            const nextScale = THREE.MathUtils.damp(
              draggedObj.scale.x,
              goalScale,
              16,
              dt,
            );
            draggedObj.scale.set(nextScale, nextScale, nextScale);

            // Làm sáng viền Khu trưng bày khi đang kéo vật thể bay vào vùng kệ sát trục X
            const shelfBorder = benchGroupRef.current?.getObjectByName(
              'display_zone_glow_border',
            ) as THREE.LineSegments | undefined;
            if (
              shelfBorder &&
              shelfBorder.material instanceof THREE.LineBasicMaterial
            ) {
              shelfBorder.material.opacity = ds.hoverSlot === 'shelf' ? 0.95 : 0.42;
              shelfBorder.material.color.setHex(
                ds.hoverSlot === 'shelf' ? 0x22c55e : 0x38bdf8,
              );
            }

            if (pouringStreamRef.current) {
              pouringStreamRef.current.visible = false;
            }

            if (selectionRingRef.current) {
              selectionRingRef.current.position.set(
                nextX,
                BENCH_SURFACE_Y + (ds.hoverSlot === 'shelf' ? 0.118 : 0.002),
                nextZ,
              );
            }

            if (
              draggedObj.position.distanceTo(ds.targetPos) > 0.001 ||
              Math.abs(draggedObj.scale.x - goalScale) > 0.005
            ) {
              needsMoreFrames = true;
            }
          }
        } else {
          // Check if an animated pouring sequence is active (from drag release or quick pour button)
          const pourAnim = activePourAnimRef.current;
          if (pourAnim) {
            const elapsed = performance.now() - pourAnim.startTimeMs;
            const progress = Math.min(1, elapsed / pourAnim.durationMs);
            const srcObj = instanceObjectsRef.current.get(pourAnim.sourceId);
            const dstObj = instanceObjectsRef.current.get(pourAnim.targetId);

            if (srcObj && progress < 1) {
              // Phase 1 (0..0.20): Lift & tilt to pour angle; Phase 2 (0.20..0.82): Hold tilt & stream water down; Phase 3 (0.82..1.0): Return upright
              const tiltEnvelope =
                progress < 0.2
                  ? progress / 0.2
                  : progress < 0.82
                    ? 1
                    : 1 - (progress - 0.82) / 0.18;
              const goalX =
                progress < 0.82
                  ? pourAnim.pourX
                  : THREE.MathUtils.lerp(pourAnim.pourX, pourAnim.settleX, (progress - 0.82) / 0.18);
              const goalY =
                BENCH_SURFACE_Y +
                (progress < 0.82
                  ? pourAnim.pourY
                  : THREE.MathUtils.lerp(pourAnim.pourY, 0, (progress - 0.82) / 0.18));
              const goalZ =
                progress < 0.82
                  ? pourAnim.pourZ
                  : THREE.MathUtils.lerp(pourAnim.pourZ, pourAnim.settleZ, (progress - 0.82) / 0.18);

              srcObj.position.x = THREE.MathUtils.damp(srcObj.position.x, goalX, 22, dt);
              srcObj.position.y = THREE.MathUtils.damp(srcObj.position.y, goalY, 22, dt);
              srcObj.position.z = THREE.MathUtils.damp(srcObj.position.z, goalZ, 22, dt);
              srcObj.rotation.y = THREE.MathUtils.damp(srcObj.rotation.y, 0, 18, dt);
              srcObj.rotation.z = THREE.MathUtils.damp(
                srcObj.rotation.z,
                -0.95 * tiltEnvelope,
                18,
                dt,
              );

              // Smoothly drain source liquid_surface and fill target liquid_surface during the stream phase
              // while keeping both water surfaces strictly horizontal under Earth's gravity!
              const pourFlowFrac = THREE.MathUtils.clamp((progress - 0.16) / 0.66, 0, 1);
              const curSrcScaleY = THREE.MathUtils.lerp(
                pourAnim.srcStartScaleY,
                pourAnim.srcEndScaleY,
                pourFlowFrac,
              );
              syncHydrostaticLiquidToGravity(srcObj, curSrcScaleY, now, 0);

              let dstSurfaceWorldY =
                BENCH_SURFACE_Y + Math.max(0.028, pourAnim.targetRimY * 0.45);
              if (dstObj) {
                const curDstScaleY = THREE.MathUtils.lerp(
                  pourAnim.dstStartScaleY,
                  pourAnim.dstEndScaleY,
                  pourFlowFrac,
                );
                syncHydrostaticLiquidToGravity(dstObj, curDstScaleY, now, 0);
                dstObj.updateMatrixWorld(true);
                const dstLiqSurf = dstObj.getObjectByName('liquid_surface');
                const surfCap = dstLiqSurf?.getObjectByName('surface_cap');
                if (surfCap) {
                  surfCap.getWorldPosition(_surfaceWorldPos);
                  dstSurfaceWorldY = _surfaceWorldPos.y;
                }
              }

              if (pouringStreamRef.current) {
                if (progress >= 0.16 && progress <= 0.84) {
                  srcObj.updateMatrixWorld(true);
                  const lipNode =
                    srcObj.getObjectByName('pouring_lip') ??
                    srcObj.getObjectByName('beaker_spout') ??
                    srcObj.getObjectByName('spout_water') ??
                    srcObj.getObjectByName('measurement_anchor');
                  if (lipNode) {
                    lipNode.getWorldPosition(_lipWorldPos);
                  } else {
                    _lipWorldPos.set(
                      srcObj.position.x + 0.044,
                      srcObj.position.y - 0.008,
                      srcObj.position.z,
                    );
                  }

                  const targetPos = new THREE.Vector3(
                    pourAnim.targetX,
                    dstSurfaceWorldY,
                    pourAnim.targetZ,
                  );
                  renderGravitationalFluidStream({
                    streamGrp: pouringStreamRef.current,
                    spoutPos: _lipWorldPos,
                    targetPos,
                    targetSurfaceY: dstSurfaceWorldY,
                    now,
                    flowRateMlPerSec: 35,
                    isDrippingOnly: false,
                  });
                  if (Math.random() < 0.04) {
                    labSoundEngine.play('water-pour', 0.6);
                  }
                } else {
                  pouringStreamRef.current.visible = false;
                }
              }
              needsMoreFrames = true;
            } else {
              if (srcObj) {
                srcObj.rotation.z = 0;
                const liqSurf = srcObj.getObjectByName('liquid_surface');
                if (liqSurf) liqSurf.rotation.z = 0;
              }
              if (pouringStreamRef.current) {
                pouringStreamRef.current.visible = false;
              }
              const finishedPour = activePourAnimRef.current;
              activePourAnimRef.current = null;
              if (finishedPour) {
                for (const id of [finishedPour.sourceId, finishedPour.targetId]) {
                  const inst = instancesRef.current.find((i) => i.instanceId === id);
                  const obj = instanceObjectsRef.current.get(id);
                  const asset = inst ? assetsMapRef.current.get(inst.assetId) : undefined;
                  if (inst && obj && asset) {
                    applyInstanceStateToObject3D(obj, inst, asset);
                  }
                }
              }
              needsMoreFrames = true;
            }
          }

          // B2. Smooth Water Dispenser Valve Filling Animation (`activeDispenseAnimRef`)
          const dispAnim = activeDispenseAnimRef.current;
          if (dispAnim) {
            const elapsed = performance.now() - dispAnim.startTimeMs;
            const progress = Math.min(1, elapsed / dispAnim.durationMs);
            const dispObj = instanceObjectsRef.current.get(dispAnim.dispenserId);
            const dstObj = instanceObjectsRef.current.get(dispAnim.targetId);
            if (progress < 1) {
              const flowFrac = THREE.MathUtils.smoothstep(progress, 0.05, 0.92);
              if (dstObj) {
                const curScaleY = THREE.MathUtils.lerp(
                  dispAnim.dstStartScaleY,
                  dispAnim.dstEndScaleY,
                  flowFrac,
                );
                syncHydrostaticLiquidToGravity(dstObj, curScaleY, now, 0);
              }
              if (dispObj) {
                const curDispY = THREE.MathUtils.lerp(
                  dispAnim.dispStartScaleY,
                  dispAnim.dispEndScaleY,
                  flowFrac,
                );
                syncHydrostaticLiquidToGravity(dispObj, curDispY, now, 0);
              }
              needsMoreFrames = true;
            } else {
              const finishedDisp = activeDispenseAnimRef.current;
              activeDispenseAnimRef.current = null;
              if (finishedDisp) {
                for (const id of [finishedDisp.dispenserId, finishedDisp.targetId]) {
                  const inst = instancesRef.current.find((i) => i.instanceId === id);
                  const obj = instanceObjectsRef.current.get(id);
                  const asset = inst ? assetsMapRef.current.get(inst.assetId) : undefined;
                  if (inst && obj && asset) {
                    applyInstanceStateToObject3D(obj, inst, asset);
                  }
                }
              }
              needsMoreFrames = true;
            }
          }

          // C. Animate Active Spout Streams (Overflow Can, Water Dispenser, Separatory Funnel) at 60fps ONLY when isValveOpen === true
          for (const inst of instancesRef.current) {
            if (!inst.visible || !inst.instanceState.isValveOpen) continue;
            const obj = instanceObjectsRef.current.get(inst.instanceId);
            if (!obj) continue;
            const spoutStream = obj.getObjectByName('spout_stream');
            if (spoutStream && spoutStream.visible) {
              needsMoreFrames = true;
              const pulse = 0.9 + 0.16 * Math.sin(now * 0.028);
              const outer = spoutStream.getObjectByName('stream_outer');
              const core = spoutStream.getObjectByName('stream_core');
              const arch = assetsMapRef.current.get(inst.assetId)?.geometry.proceduralArchetype;

              let dynamicSplashLocalY = 0.038;
              let dynamicStreamLen = 0.212;
              if (arch === 'water-dispenser') {
                // Find any receiving vessel positioned under the dispenser nozzle and match its exact rising water surface!
                const rotY = inst.transform.rotationRad[1] ?? 0;
                const spoutWorldX = inst.transform.positionM[0] + Math.cos(rotY) * 0.095;
                const spoutWorldZ = inst.transform.positionM[2] - Math.sin(rotY) * 0.095;
                const dockedVessel = instancesRef.current.find(
                  (v) =>
                    v.visible &&
                    v.instanceId !== inst.instanceId &&
                    Math.hypot(
                      v.transform.positionM[0] - spoutWorldX,
                      v.transform.positionM[2] - spoutWorldZ,
                    ) < 0.065,
                );
                if (dockedVessel) {
                  const vObj = instanceObjectsRef.current.get(dockedVessel.instanceId);
                  const vSurfCap = vObj
                    ?.getObjectByName('liquid_surface')
                    ?.getObjectByName('surface_cap');
                  if (vObj && vSurfCap) {
                    vObj.updateMatrixWorld(true);
                    vSurfCap.getWorldPosition(_surfaceWorldPos);
                    dynamicSplashLocalY = Math.max(
                      0.018,
                      Math.min(0.235, _surfaceWorldPos.y - BENCH_SURFACE_Y),
                    );
                    dynamicStreamLen = Math.max(0.025, 0.250 - dynamicSplashLocalY);
                  }
                }
                if (outer) {
                  outer.position.set(
                    0.095,
                    0.250 - dynamicStreamLen * 0.5,
                    0,
                  );
                  outer.scale.set(pulse, dynamicStreamLen / 0.212, pulse);
                }
                if (core) {
                  core.position.set(
                    0.095,
                    0.250 - dynamicStreamLen * 0.5,
                    0,
                  );
                  core.scale.set(pulse * 0.9, dynamicStreamLen / 0.212, pulse * 0.9);
                }
              } else if (outer) {
                outer.scale.set(1, 1, pulse);
              }

              for (let d = 0; d < 6; d++) {
                const drop = spoutStream.getObjectByName(`droplet_${d}`);
                if (!drop) continue;
                const t = ((now * 0.0040 + d / 6) % 1);
                if (arch === 'overflow-can') {
                  // Quỹ đạo ném xiên và rơi nhanh dần đều theo gia tốc trọng trường: y = y0 - tau^1.8 * dy
                  const tau = Math.pow(t, 1.8);
                  drop.position.set(
                    0.086 + t * 0.022,
                    0.107 - tau * 0.083,
                    0,
                  );
                } else if (arch === 'water-dispenser') {
                  drop.position.set(0.095, 0.248 - Math.pow(t, 1.8) * dynamicStreamLen, 0);
                } else if (arch === 'separatory-funnel') {
                  drop.position.set(0, 0.086 - Math.pow(t, 1.8) * 0.066, 0);
                }
              }
              for (let r = 0; r < 2; r++) {
                const splash = spoutStream.getObjectByName(`splash_ring_${r}`) as THREE.Mesh | undefined;
                if (splash) {
                  const rPhase = ((now * 0.0036 + r * 0.5) % 1);
                  const sScale = 0.65 + rPhase * 1.15;
                  if (arch === 'water-dispenser') {
                    splash.position.set(0.095, dynamicSplashLocalY + 0.001 + r * 0.001, 0);
                  }
                  splash.scale.set(sScale, sScale, 1);
                  if (splash.material instanceof THREE.MeshBasicMaterial) {
                    splash.material.opacity = (1 - rPhase) * 0.88;
                  }
                }
              }
            }
          }

          // D. TINKERCAD-STYLE VERTICAL ELEVATION ('elevate-y'), TABLE YAW ('rotate-y') & CIRCULAR TILT-POUR ('tilt-pour') KINEMATICS
          const tcDrag = tinkercadDragRef.current;
          if (tcDrag.mode && tcDrag.instanceId) {
            const tcObj = instanceObjectsRef.current.get(tcDrag.instanceId);
            const tcInst = instancesRef.current.find(
              (i) => i.instanceId === tcDrag.instanceId,
            );
            const tcAsset = tcInst
              ? assetsMapRef.current.get(tcInst.assetId)
              : undefined;
            if (tcObj && tcInst && tcAsset) {
              needsMoreFrames = true;
              if (tcDrag.mode === 'elevate-y') {
                const goalWorldY = BENCH_SURFACE_Y + tcDrag.targetLocalY;
                tcObj.position.y = THREE.MathUtils.damp(
                  tcObj.position.y,
                  goalWorldY,
                  48,
                  dt,
                );
              } else if (tcDrag.mode === 'rotate-y') {
                tcObj.rotation.y = THREE.MathUtils.damp(
                  tcObj.rotation.y,
                  tcDrag.targetYawRad,
                  36,
                  dt,
                );
              } else if (tcDrag.mode === 'tilt-pour') {
                const srcArch = tcAsset.geometry.proceduralArchetype;
                const srcMod = htmlEquipmentModuleRegistry.getModule(tcAsset.assetId);
                const isSrcVessel =
                  (srcArch === 'graduated-cylinder' ||
                    srcArch === 'beaker-250' ||
                    srcArch === 'overflow-can' ||
                    srcArch === 'erlenmeyer-flask' ||
                    srcArch === 'porcelain-dish' ||
                    srcArch === 'distillation-flask') &&
                  Boolean(srcMod ? srcMod.moduleControls.canHoldLiquid !== false : true);

                if (!isSrcVessel) {
                  // Hủy chế độ rót ngay lập tức nếu đối tượng không phải bình chứa chất lỏng
                  tcDrag.mode = null;
                  tcObj.rotation.z = 0;
                  return;
                }

                const prevRotZ = tcObj.rotation.z;
                tcObj.rotation.z = THREE.MathUtils.damp(
                  tcObj.rotation.z,
                  tcDrag.targetTiltRad,
                  20,
                  dt,
                );
                const angularVelZ = (tcObj.rotation.z - prevRotZ) / Math.max(0.004, dt);
                const sloshWaveZ = THREE.MathUtils.clamp(-angularVelZ * 0.025, -0.09, 0.09);

                const srcCap =
                  srcArch === 'overflow-can'
                    ? 210
                    : tcAsset.scientificProperties.capacity?.value ?? 100;
                const curScaleY = THREE.MathUtils.clamp(
                  tcDrag.liveSourceMl / Math.max(1, srcCap) / 0.5,
                  0,
                  2.05,
                );

                // Apply hydrostatic gravity deformation so the liquid surface stays strictly horizontal
                // and shifts toward the downward-tilted pouring wall!
                const hydro = syncHydrostaticLiquidToGravity(
                  tcObj,
                  curScaleY,
                  now,
                  sloshWaveZ,
                );
                const absTilt = Math.abs(tcObj.rotation.z);
                const pourThresholdRad = hydro.pourThresholdRad;

                // Compute world position of the vessel's pouring lip depending on tilt direction
                tcObj.updateMatrixWorld(true);
                const tiltDir = tcObj.rotation.z <= 0 ? 1 : -1;
                const bboxW = tcAsset.geometry.boundingBoxM.width ?? 0.08;
                const bboxH = tcAsset.geometry.boundingBoxM.height ?? 0.14;
                const lipNode =
                  tcObj.getObjectByName('pouring_lip') ??
                  tcObj.getObjectByName('beaker_spout') ??
                  tcObj.getObjectByName('spout_water') ??
                  tcObj.getObjectByName('measurement_anchor');
                if (lipNode && tiltDir > 0) {
                  lipNode.getWorldPosition(_lipWorldPos);
                } else {
                  _lipWorldPos.set(tiltDir * (bboxW * 0.46), bboxH * 0.92, 0);
                  tcObj.localToWorld(_lipWorldPos);
                }

                // Look for any receiving liquid vessel whose surrounding zone ring contains this vessel/lip
                let bestReceiver: {
                  inst: SceneInstance;
                  asset: AssetDefinition;
                  obj: THREE.Group;
                  dist: number;
                  rimWorldY: number;
                } | null = null;

                for (const other of instancesRef.current) {
                  if (
                    other.instanceId === tcInst.instanceId ||
                    !other.visible ||
                    other.instanceState.attachmentSlot === 'shelf'
                  ) {
                    continue;
                  }
                  const otherAsset = assetsMapRef.current.get(other.assetId);
                  const otherObj = instanceObjectsRef.current.get(other.instanceId);
                  if (!otherAsset || !otherObj) continue;
                  const oArch = otherAsset.geometry.proceduralArchetype;
                  const oMod = htmlEquipmentModuleRegistry.getModule(
                    otherAsset.assetId,
                  );
                  const isReceiver =
                    oArch === 'graduated-cylinder' ||
                    oArch === 'beaker-250' ||
                    oArch === 'overflow-can' ||
                    oArch === 'erlenmeyer-flask' ||
                    oArch === 'porcelain-dish' ||
                    oArch === 'distillation-flask' ||
                    Boolean(oMod?.moduleControls.canHoldLiquid);
                  if (!isReceiver) continue;

                  // Ngày 5 R3: chỉ miệng rót trên miệng đích (bán
                  // kính miệng + biên), bỏ tiêu chí tâm hai bình —
                  // nghiêng quay lưng không còn rót trúng.
                  const distFromLip = Math.hypot(
                    _lipWorldPos.x - otherObj.position.x,
                    _lipWorldPos.z - otherObj.position.z,
                  );
                  const effDist = distFromLip;
                  if (
                    mouthOverReceiverM({
                      lipXM: _lipWorldPos.x,
                      lipZM: _lipWorldPos.z,
                      receiverXM: otherObj.position.x,
                      receiverZM: otherObj.position.z,
                      receiverMouthRadiusM:
                        (otherAsset.geometry.boundingBoxM.width ?? 0.08) / 2,
                    })
                  ) {
                    const oHeight =
                      otherAsset.geometry.boundingBoxM.height ?? 0.14;
                    const rimWorldY = otherObj.position.y + oHeight * 0.92;
                    if (!bestReceiver || effDist < bestReceiver.dist) {
                      bestReceiver = {
                        inst: other,
                        asset: otherAsset,
                        obj: otherObj,
                        dist: effDist,
                        rimWorldY,
                      };
                    }
                  }
                }

                // Effective pouring height of the source vessel (consistent with surrounding zone ring check)
                const srcEffectiveSpoutWorldY = tcObj.position.y + bboxH * 0.72;

                // Gravity pouring condition: water pours out the instant the tilted horizontal surface reaches the lip!
                const maxRetainedMl = THREE.MathUtils.clamp(
                  hydro.maxRetainedScaleY * 0.5 * srcCap,
                  0,
                  srcCap,
                );
                const hydrostaticExcessMl = Math.max(
                  0,
                  tcDrag.liveSourceMl - maxRetainedMl,
                );

                if (tcDrag.sourceUnknown) {
                  // P1-1 21/12: nguồn chưa đo mực — không báo
                  // "bình rỗng" bịa, không rót/tràn giả.
                  if (pouringStreamRef.current) {
                    pouringStreamRef.current.visible = false;
                  }
                  setActiveDockHint(
                    translate(langRef.current, 'vp.d.liquidUnknown', { name: tcAsset.name[langRef.current] }),
                  );
                } else if (
                  (hydro.isReachingLip || absTilt > pourThresholdRad) &&
                  tcDrag.liveSourceMl > 0.1
                ) {
                  const excessRad = Math.max(0.02, absTilt - pourThresholdRad);
                  // Ngày 5 R5: lưu lượng từ ~0 tại ngưỡng, tăng theo
                  // góc vượt (48 ml/s/rad ≈ 40 ml/s tại +47°), không
                  // sàn 16 ml/s.
                  const flowRateMlPerSec = Math.max(
                    excessRad * 48,
                    hydrostaticExcessMl * 3.8,
                  );

                  if (bestReceiver) {
                    // Check height constraint: pouring vessel must be lifted high enough above receiving vessel's rim
                    if (srcEffectiveSpoutWorldY >= bestReceiver.rimWorldY - 0.015) {
                      const dstArch =
                        bestReceiver.asset.geometry.proceduralArchetype;
                      const dstCap =
                        dstArch === 'overflow-can'
                          ? 210
                          : bestReceiver.asset.scientificProperties.capacity
                              ?.value ?? 100;

                      // P1-1 21/12: đích chưa đo mực = không rót,
                      // không tràn giả, nhãn Chưa đo (trước đây bịa
                      // đích đầy rồi commit bị App từ chối toàn bộ).
                      const knownDstMl =
                        tcDrag.targetLedgerMl[bestReceiver.inst.instanceId] ??
                        knownLiquidMl(bestReceiver.inst.instanceState);
                      if (knownDstMl === null) {
                        if (pouringStreamRef.current) {
                          pouringStreamRef.current.visible = false;
                        }
                        setActiveDockHint(
                          translate(langRef.current, 'vp.d.liquidUnknown', { name: bestReceiver.asset.name[langRef.current] }),
                        );
                      } else {
                      if (tcDrag.activeTargetId !== bestReceiver.inst.instanceId) {
                        // P1-2 21/12: đổi bình nhận giữa phiên thì
                        // commit đoạn đã rót vào bình cũ ngay (nước
                        // đã nhìn thấy chảy vào không biến mất),
                        // rồi mở đoạn mới từ sổ mực của đích mới.
                        if (
                          tcDrag.activeTargetId &&
                          tcDrag.pouredTotalMl > 0.05 &&
                          onContinuousPourRef.current &&
                          tcDrag.instanceId
                        ) {
                          onContinuousPourRef.current(
                            tcDrag.instanceId,
                            tcDrag.activeTargetId,
                            tcDrag.liveSourceMl,
                            tcDrag.liveTargetMl,
                            tcDrag.pouredTotalMl,
                          );
                          tcDrag.pouredTotalMl = 0;
                          tcDrag.spilledTotalMl = 0;
                          tcDrag.initialSourceMl = tcDrag.liveSourceMl;
                        }
                        tcDrag.activeTargetId = bestReceiver.inst.instanceId;
                        tcDrag.initialTargetMl = knownDstMl;
                        tcDrag.liveTargetMl = knownDstMl;
                      }

                      const availRoom = Math.max(0, dstCap - tcDrag.liveTargetMl);
                      const dPour = Math.min(
                        tcDrag.liveSourceMl,
                        availRoom,
                        flowRateMlPerSec * dt,
                      );

                      if (dPour > 0.001) {
                        tcDrag.liveSourceMl = Math.max(
                          0,
                          tcDrag.liveSourceMl - dPour,
                        );
                        tcDrag.liveTargetMl = Math.min(
                          dstCap,
                          tcDrag.liveTargetMl + dPour,
                        );
                        tcDrag.targetLedgerMl[bestReceiver.inst.instanceId] =
                          tcDrag.liveTargetMl;
                        tcDrag.pouredTotalMl += dPour;

                        // Update 3D hydrostatic liquid surface of source vessel in real time
                        const sScaleY = THREE.MathUtils.clamp(
                          tcDrag.liveSourceMl / srcCap / 0.5,
                          0,
                          2.0,
                        );
                        syncHydrostaticLiquidToGravity(
                          tcObj,
                          sScaleY,
                          now,
                          sloshWaveZ,
                        );

                        // Update 3D hydrostatic liquid surface of receiving vessel in real time
                        const dScaleY = THREE.MathUtils.clamp(
                          tcDrag.liveTargetMl / dstCap / 0.5,
                          0.06,
                          2.0,
                        );
                        syncHydrostaticLiquidToGravity(
                          bestReceiver.obj,
                          dScaleY,
                          now,
                          0,
                        );

                        let dstSurfaceWorldY =
                          bestReceiver.obj.position.y +
                          Math.max(
                            0.024,
                            (bestReceiver.asset.geometry.boundingBoxM.height ??
                              0.14) *
                              (tcDrag.liveTargetMl / dstCap) *
                              0.85,
                          );
                        const dstLiqSurf =
                          bestReceiver.obj.getObjectByName('liquid_surface');
                        if (dstLiqSurf) {
                          bestReceiver.obj.updateMatrixWorld(true);
                          const surfCap =
                            dstLiqSurf.getObjectByName('surface_cap');
                          if (surfCap) {
                            surfCap.getWorldPosition(_surfaceWorldPos);
                            dstSurfaceWorldY = _surfaceWorldPos.y;
                          }
                        }

                        // Render pouring stream into receiving vessel with Parabolic Gravitational Curve
                        if (pouringStreamRef.current) {
                          const spoutPos = new THREE.Vector3(
                            _lipWorldPos.x,
                            Math.max(
                              _lipWorldPos.y,
                              bestReceiver.rimWorldY + 0.012,
                            ),
                            _lipWorldPos.z,
                          );
                          const targetPos = new THREE.Vector3(
                            _lipWorldPos.x,
                            dstSurfaceWorldY,
                            _lipWorldPos.z,
                          );
                          const isDrip = flowRateMlPerSec < 16;
                          renderGravitationalFluidStream({
                            streamGrp: pouringStreamRef.current,
                            spoutPos,
                            targetPos,
                            targetSurfaceY: dstSurfaceWorldY,
                            now,
                            flowRateMlPerSec,
                            isDrippingOnly: isDrip,
                          });

                          if (Math.random() < 0.05) {
                            if (isDrip) {
                              labSoundEngine.play('water-drip', 0.55);
                            } else {
                              labSoundEngine.play('water-pour', 0.62);
                            }
                          }
                          const puddle = scene.getObjectByName(
                            'bench_spill_puddle',
                          ) as THREE.Mesh | undefined;
                          if (puddle) puddle.visible = false;
                        }

                        setActiveDockHint(
                          translate(langRef.current, 'vp.d.pouring', { name: bestReceiver.asset.name[langRef.current], poured: formatLocalizedNumber(tcDrag.pouredTotalMl, 1, langRef.current), src: formatLocalizedNumber(tcDrag.liveSourceMl, 0, langRef.current), dst: formatLocalizedNumber(tcDrag.liveTargetMl, 0, langRef.current), cap: formatLocalizedNumber(dstCap, 0, langRef.current) }),
                        );
                      } else {
                        // Ngày 5 R2: đích đầy mà vẫn nghiêng qua
                        // ngưỡng = tràn thật trừ nguồn, không giữ hộ.
                        const dSpillFull = Math.min(
                          tcDrag.liveSourceMl,
                          flowRateMlPerSec * dt,
                        );
                        tcDrag.liveSourceMl = Math.max(0, tcDrag.liveSourceMl - dSpillFull);
                        tcDrag.pouredTotalMl += dSpillFull;
                        tcDrag.spilledTotalMl = (tcDrag.spilledTotalMl || 0) + dSpillFull;
                        if (pouringStreamRef.current) {
                          renderGravitationalFluidStream({
                            streamGrp: pouringStreamRef.current,
                            spoutPos: _lipWorldPos.clone(),
                            targetPos: new THREE.Vector3(_lipWorldPos.x + tiltDir * 0.035, BENCH_SURFACE_Y, _lipWorldPos.z),
                            targetSurfaceY: BENCH_SURFACE_Y,
                            now,
                            flowRateMlPerSec,
                            isDrippingOnly: flowRateMlPerSec < 16,
                          });
                        }
                        const puddleFull = scene.getObjectByName('bench_spill_puddle') as THREE.Mesh | undefined;
                        if (puddleFull) {
                          puddleFull.visible = true;
                          puddleFull.position.set(_lipWorldPos.x + tiltDir * 0.035, BENCH_SURFACE_Y + 0.0006, _lipWorldPos.z);
                        }
                        setActiveDockHint(
                          translate(langRef.current, 'vp.d.receiverFull', { name: bestReceiver.asset.name[langRef.current], cap: formatLocalizedNumber(dstCap, 0, langRef.current) }),
                        );
                      }
                      }
                    } else {
                      // Ngày 5 R2: miệng thấp hơn vành đích mà nghiêng
                      // qua ngưỡng = tràn xuống bàn trừ nguồn thật.
                      const dSpillLow = Math.min(
                        tcDrag.liveSourceMl,
                        flowRateMlPerSec * dt,
                      );
                      tcDrag.liveSourceMl = Math.max(0, tcDrag.liveSourceMl - dSpillLow);
                      tcDrag.pouredTotalMl += dSpillLow;
                      tcDrag.spilledTotalMl = (tcDrag.spilledTotalMl || 0) + dSpillLow;
                      if (pouringStreamRef.current) {
                        renderGravitationalFluidStream({
                          streamGrp: pouringStreamRef.current,
                          spoutPos: _lipWorldPos.clone(),
                          targetPos: new THREE.Vector3(_lipWorldPos.x + tiltDir * 0.035, BENCH_SURFACE_Y, _lipWorldPos.z),
                          targetSurfaceY: BENCH_SURFACE_Y,
                          now,
                          flowRateMlPerSec,
                          isDrippingOnly: flowRateMlPerSec < 16,
                        });
                      }
                      const puddleLow = scene.getObjectByName('bench_spill_puddle') as THREE.Mesh | undefined;
                      if (puddleLow) {
                        puddleLow.visible = true;
                        puddleLow.position.set(_lipWorldPos.x + tiltDir * 0.035, BENCH_SURFACE_Y + 0.0006, _lipWorldPos.z);
                      }
                      const needLiftCm = Math.ceil(
                        (bestReceiver.rimWorldY - srcEffectiveSpoutWorldY) * 100,
                      );
                      setActiveDockHint(
                        translate(langRef.current, 'vp.d.pourTooLow', { name: bestReceiver.asset.name[langRef.current], cm: formatLocalizedNumber(Math.max(1, needLiftCm), 0, langRef.current) }),
                      );
                    }
                  } else {
                    // No receiving vessel in proximity zone: pour water out onto workbench surface (V_spilled)
                    const dSpill = Math.min(
                      tcDrag.liveSourceMl,
                      flowRateMlPerSec * dt,
                    );
                    tcDrag.liveSourceMl = Math.max(
                      0,
                      tcDrag.liveSourceMl - dSpill,
                    );
                    tcDrag.pouredTotalMl += dSpill;
                    tcDrag.spilledTotalMl =
                      (tcDrag.spilledTotalMl || 0) + dSpill;
                    const sScaleY = THREE.MathUtils.clamp(
                      tcDrag.liveSourceMl / srcCap / 0.5,
                      0,
                      2.0,
                    );
                    syncHydrostaticLiquidToGravity(
                      tcObj,
                      sScaleY,
                      now,
                      sloshWaveZ,
                    );

                    if (pouringStreamRef.current) {
                      const spoutPos = _lipWorldPos.clone();
                      const targetPos = new THREE.Vector3(
                        spoutPos.x + tiltDir * 0.035,
                        BENCH_SURFACE_Y,
                        spoutPos.z,
                      );
                      const isDrip = flowRateMlPerSec < 16;
                      renderGravitationalFluidStream({
                        streamGrp: pouringStreamRef.current,
                        spoutPos,
                        targetPos,
                        targetSurfaceY: BENCH_SURFACE_Y,
                        now,
                        flowRateMlPerSec,
                        isDrippingOnly: isDrip,
                      });

                      if (Math.random() < 0.05) {
                        if (isDrip) {
                          labSoundEngine.play('water-drip', 0.5);
                        } else {
                          labSoundEngine.play('water-pour', 0.58);
                        }
                      }

                      // Hiện vũng nước tràn trên mặt bàn
                      const puddle = scene.getObjectByName(
                        'bench_spill_puddle',
                      ) as THREE.Mesh | undefined;
                      if (puddle) {
                        puddle.visible = true;
                        puddle.position.set(
                          targetPos.x,
                          BENCH_SURFACE_Y + 0.0006,
                          targetPos.z,
                        );
                        const pRadius = Math.min(
                          0.09,
                          0.02 + Math.sqrt(tcDrag.spilledTotalMl) * 0.008,
                        );
                        puddle.scale.set(pRadius / 0.045, pRadius / 0.045, 1);
                      }
                    }
                    setActiveDockHint(
                      translate(langRef.current, 'vp.d.spilling', { deg: formatLocalizedNumber(Math.round((absTilt * 180) / Math.PI), 0, langRef.current), spilled: formatLocalizedNumber(tcDrag.spilledTotalMl, 1, langRef.current), left: formatLocalizedNumber(tcDrag.liveSourceMl, 0, langRef.current) }),
                    );
                  }
                } else {
                  if (pouringStreamRef.current) {
                    pouringStreamRef.current.visible = false;
                  }
                  const deg = Math.round((tcObj.rotation.z * 180) / Math.PI);
                  const pourDeg = Math.round((pourThresholdRad * 180) / Math.PI);
                  if (tcDrag.liveSourceMl <= 0.1) {
                    setActiveDockHint(
                      translate(langRef.current, 'vp.d.vesselEmpty'),
                    );
                  } else {
                    setActiveDockHint(
                      translate(langRef.current, 'vp.d.tiltAngle', { deg: (deg > 0 ? '+' : '') + formatLocalizedNumber(deg, 0, langRef.current), pour: formatLocalizedNumber(pourDeg, 0, langRef.current) }),
                    );
                  }
                }
              }
            }
          }

          // Smoothly settle any non-dragged objects toward their World Space transform (worldY = BENCH_SURFACE_Y + localY) & displayScale
          const shelfBorder = benchGroupRef.current?.getObjectByName(
            'display_zone_glow_border',
          ) as THREE.LineSegments | undefined;
          const targetBorderOpacity = isHoveringShelfRef.current ? 0.88 : 0.42;
          const targetBorderColor = isHoveringShelfRef.current ? 0x38bdf8 : 0x38bdf8;
          if (
            shelfBorder &&
            shelfBorder.material instanceof THREE.LineBasicMaterial &&
            shelfBorder.material.opacity !== targetBorderOpacity
          ) {
            shelfBorder.material.opacity = targetBorderOpacity;
            shelfBorder.material.color.setHex(targetBorderColor);
          }

          for (const inst of instancesRef.current) {
            if (activePourAnimRef.current?.sourceId === inst.instanceId) continue;
            if (
              tinkercadDragRef.current.mode &&
              tinkercadDragRef.current.instanceId === inst.instanceId
            ) {
              continue;
            }
            // GĐ1 (§2.9): vật đang cầm bằng tay camera — tầng trực quan dẫn
            // theo khung hình; settle loop không kéo ngược về vị trí logic.
            if (handHeldRef.current && handHeldRef.current === inst.instanceId) {
              continue;
            }
            const obj = instanceObjectsRef.current.get(inst.instanceId);
            if (!obj || !inst.visible) continue;
            const tx = inst.transform.positionM[0];
            // Vòng 67 §2.4: vật dock trên đĩa của cân đang exploded đi theo
            // đĩa (+0,060·t) ngay tại vòng settle — chỉ offset vẽ, transform
            // logic không đổi; đĩa nâng không xuyên qua vật đang cân.
            const explodeRiseY =
              explodeTRef.current > 0 &&
              handHeldRef.current &&
              inst.instanceState.attachmentSlot === 'balance-pan' &&
              inst.instanceState.attachedToInstanceId === handHeldRef.current
                ? explodeOffsetsAt(explodeTRef.current).dockedOnPanRiseM
                : 0;
            const ty = BENCH_SURFACE_Y + inst.transform.positionM[1] + explodeRiseY;
            const tz = inst.transform.positionM[2];
            const tsx = inst.transform.displayScale[0] ?? 1;
            const tsy = inst.transform.displayScale[1] ?? 1;
            const tsz = inst.transform.displayScale[2] ?? 1;
            const distSq =
              (obj.position.x - tx) ** 2 +
              (obj.position.y - ty) ** 2 +
              (obj.position.z - tz) ** 2 +
              (obj.rotation.z - inst.transform.rotationRad[2]) ** 2 +
              (obj.scale.x - tsx) ** 2;
            if (distSq > 0.000004) {
              obj.position.x = THREE.MathUtils.damp(obj.position.x, tx, 14, dt);
              obj.position.y = THREE.MathUtils.damp(obj.position.y, ty, 14, dt);
              obj.position.z = THREE.MathUtils.damp(obj.position.z, tz, 14, dt);
              obj.rotation.x = THREE.MathUtils.damp(
                obj.rotation.x,
                inst.transform.rotationRad[0],
                14,
                dt,
              );
              obj.rotation.z = THREE.MathUtils.damp(
                obj.rotation.z,
                inst.transform.rotationRad[2],
                14,
                dt,
              );
              // Keep internal liquid surface horizontal with natural gravity slosh damping while vessel springs back upright (0°)
              const springSlosh =
                -obj.rotation.z * 0.22 * Math.sin(now * 0.024);
              syncHydrostaticLiquidToGravity(obj, undefined, now, springSlosh);
              obj.scale.set(
                THREE.MathUtils.damp(obj.scale.x, tsx, 14, dt),
                THREE.MathUtils.damp(obj.scale.y, tsy, 14, dt),
                THREE.MathUtils.damp(obj.scale.z, tsz, 14, dt),
              );
              if (
                inst.instanceId === selectedInstanceIdRef.current &&
                selectionRingRef.current
              ) {
                selectionRingRef.current.position.set(
                  obj.position.x,
                  BENCH_SURFACE_Y +
                    (inst.instanceState.attachmentSlot === 'shelf'
                      ? (inst.transform.positionM[1] || 0.098) + 0.002
                      : 0.002),
                  obj.position.z,
                );
              }
              needsMoreFrames = true;
            }
          }
        }

        // Vòng 67: FX theo khung — offset exploded (đặt lại từ gốc mỗi
        // khung, không cộng dồn), vòng flash cạnh sau tap, xung dọc dây.
        {
          const fx = v67FxRef.current;
          const heldId = handHeldRef.current;
          const heldInst = heldId
            ? instancesRef.current.find((i) => i.instanceId === heldId)
            : undefined;
          const heldArch = heldInst
            ? assetsMapRef.current.get(heldInst.assetId)?.geometry.proceduralArchetype
            : undefined;
          const explodable =
            heldArch === 'electronic-balance' || heldArch === 'optical-lamp';
          const t = explodable ? explodeTRef.current : 0;
          const offs = explodeOffsetsAt(t);
          // Áp offset cho mọi cân/đèn: instance đang tách nhận offset,
          // instance khác đặt về gốc (0) — không trôi cộng dồn.
          for (const inst of instancesRef.current) {
            const arch = assetsMapRef.current.get(inst.assetId)?.geometry
              .proceduralArchetype;
            if (arch !== 'electronic-balance' && arch !== 'optical-lamp') continue;
            const obj = instanceObjectsRef.current.get(inst.instanceId);
            if (!obj) continue;
            const mine = inst.instanceId === heldId ? offs : explodeOffsetsAt(0);
            if (arch === 'electronic-balance') {
              const pan = obj.getObjectByName('weighing_pan');
              if (pan) {
                const depression =
                  (inst.instanceState.measuredMassG ?? 0) > 0.1 ? -0.0022 : 0;
                pan.position.y = depression + mine.panRiseM;
              }
              const loadcell = obj.getObjectByName('loadcell');
              if (loadcell) loadcell.position.y = LOADCELL_BASE_Y_M + mine.loadcellRiseM;
              const anchor = obj.getObjectByName('measurement_anchor');
              if (anchor) anchor.position.y = BALANCE_ANCHOR_BASE_Y_M + mine.anchorRiseM;
              // 11/12/2026 (làn 2 — sửa lỗi cân không hiện số): LCD cân
              // tính theo đáp ứng ổn định loadcell (elapsed từ lúc khối
              // lượng đổi) nhưng applyInstanceStateToObject3D trước đây
              // chỉ chạy khi instances đổi → số đóng băng ở 0.00 g.
              // Khi cờ lcdSettling còn bật, gọi lại apply mỗi khung và
              // giữ vòng render chạy tới khi số ổn định về khối lượng
              // thật trên đĩa (trần 10 s chống vòng lặp vô hạn).
              const lcdNode = obj.getObjectByName('scale_display');
              if (lcdNode?.userData.lcdSettling) {
                const balAsset = assetsMapRef.current.get(inst.assetId);
                if (balAsset) applyInstanceStateToObject3D(obj, inst, balAsset);
                const changeTs = lcdNode.userData.changeTimestamp;
                if (
                  lcdNode.userData.lcdSettling &&
                  typeof changeTs === 'number' &&
                  now - changeTs < 10000
                ) {
                  needsMoreFrames = true;
                }
                // apply ghi đè pan.position.y (chỉ độ lún) — đặt lại kèm
                // offset exploded của khung này.
                if (pan) {
                  const depression =
                    (inst.instanceState.measuredMassG ?? 0) > 0.1 ? -0.0022 : 0;
                  pan.position.y = depression + mine.panRiseM;
                }
              }
            } else {
              const barrelGroup = obj.getObjectByName('lamp_barrel_group');
              if (barrelGroup) barrelGroup.position.x = mine.lampBarrelSlideXM;
            }
          }
          if (fx) {
            // Vòng cung mức tách quanh vật đang tách.
            const heldObj = heldId ? instanceObjectsRef.current.get(heldId) : undefined;
            const showArc = Boolean(heldObj && explodable && t > 0.001);
            fx.explodeArcBase.visible = showArc;
            fx.explodeArc.visible = showArc;
            if (showArc && heldObj) {
              const arcR = 0.11;
              fx.explodeArcBase.scale.set(arcR, 1, arcR);
              fx.explodeArcBase.position.set(
                heldObj.position.x,
                BENCH_SURFACE_Y + 0.005,
                heldObj.position.z,
              );
              fx.explodeArc.scale.set(arcR, 1, arcR);
              fx.explodeArc.position.copy(fx.explodeArcBase.position);
              if (Math.abs(t - fx.explodeArcT) > 0.01) {
                fx.explodeArcT = t;
                fx.explodeArc.geometry.dispose();
                fx.explodeArc.geometry = new THREE.RingGeometry(
                  0.82,
                  1,
                  48,
                  1,
                  0,
                  Math.max(0.01, t * Math.PI * 2),
                ).rotateX(-Math.PI / 2);
              }
            }
            // Vòng flash tại chân instance nguồn + đích của cạnh vừa sống.
            const flash = flashRef.current;
            const flashActive = Date.now() < flash.untilMs && flash.edgeIds.size > 0;
            let ringIdx = 0;
            if (flashActive) {
              const fade = Math.min(1, (flash.untilMs - Date.now()) / 400);
              for (const edgeId of flash.edgeIds) {
                const edge = NEURAL_SYNAPSE_EDGES.find((e) => e.id === edgeId);
                if (!edge) continue;
                for (const nodeId of [edge.source, edge.target]) {
                  if (ringIdx >= fx.flashRings.length) break;
                  const nodeInst = instancesRef.current.find(
                    (i) =>
                      i.visible &&
                      i.instanceState.attachmentSlot !== 'shelf' &&
                      nodeIdOfInstance(i) === nodeId,
                  );
                  const nodeObj = nodeInst
                    ? instanceObjectsRef.current.get(nodeInst.instanceId)
                    : undefined;
                  if (!nodeObj) continue;
                  const ring = fx.flashRings[ringIdx];
                  ringIdx += 1;
                  ring.scale.set(0.07, 1, 0.07);
                  ring.position.set(
                    nodeObj.position.x,
                    BENCH_SURFACE_Y + 0.004,
                    nodeObj.position.z,
                  );
                  (ring.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
                  ring.visible = true;
                }
              }
            }
            for (let i = ringIdx; i < fx.flashRings.length; i += 1) {
              fx.flashRings[i].visible = false;
            }
            // Xung dọc dây sống (đốm trắng chạy trên curve sẵn có).
            let pulseIdx = 0;
            for (const entry of wireCurvesRef.current) {
              if (pulseIdx >= fx.wirePulses.length) break;
              if (
                !isWireLive(
                  entry.wire,
                  liveEdgeResultRef.current.live,
                  instancesRef.current,
                  entry.tooLong,
                )
              ) {
                continue;
              }
              const pulse = fx.wirePulses[pulseIdx];
              pulseIdx += 1;
              const p = entry.curve.getPointAt((now * 0.0003) % 1);
              pulse.position.copy(p);
              pulse.visible = true;
            }
            for (let i = pulseIdx; i < fx.wirePulses.length; i += 1) {
              fx.wirePulses[i].visible = false;
            }
            if (flashActive || t > 0.001 || pulseIdx > 0) needsMoreFrames = true;
          }
        }

        // E. SYNC TINKERCAD 3D GIZMO (Top-Mounted Elevation Arrow + Vertical 360° Ring + Table 360° Ring) & VESSEL PROXIMITY RINGS
        const gizmoGrp = tinkercadGizmoRef.current;
        if (gizmoGrp) {
          const selId = selectedInstanceIdRef.current;
          const selInst = selId
            ? instancesRef.current.find((i) => i.instanceId === selId)
            : undefined;
          const selObj = selId
            ? instanceObjectsRef.current.get(selId)
            : undefined;
          const selAsset = selInst
            ? assetsMapRef.current.get(selInst.assetId)
            : undefined;

          if (
            viewModeRef.current !== 'single-asset' &&
            selInst &&
            selObj &&
            selAsset &&
            selInst.visible &&
            !selInst.locked &&
            selInst.instanceState.attachmentSlot !== 'shelf' &&
            !activePourAnimRef.current
          ) {
            gizmoGrp.visible = true;
            gizmoGrp.position.set(
              selObj.position.x,
              selObj.position.y,
              selObj.position.z,
            );

            const bboxH = selAsset.geometry.boundingBoxM.height ?? 0.14;
            const bboxW = Math.max(
              selAsset.geometry.boundingBoxM.width ?? 0.08,
              selAsset.geometry.boundingBoxM.depth ?? 0.08,
            );

            // Tính chiều cao đỉnh thực tế của mô hình 3D để mũi tên nâng hạ LUÔN nằm PHÍA TRÊN thiết bị (không nằm trong lòng thiết bị)
            if (
              selObj.userData.cachedTopLocalY === undefined &&
              Math.abs(selObj.rotation.z) < 0.03 &&
              Math.abs(selObj.rotation.x) < 0.03
            ) {
              _tempBox3.setFromObject(selObj);
              if (!_tempBox3.isEmpty()) {
                selObj.userData.cachedTopLocalY = Math.max(
                  bboxH,
                  _tempBox3.max.y - selObj.position.y,
                );
              }
            }
            const actualMeshTopLocalY = Math.max(
              bboxH,
              (selObj.userData.cachedTopLocalY as number | undefined) ?? bboxH,
            );

            // Show altitude stem from workbench surface up to elevated object base
            const altStem = gizmoGrp.getObjectByName(
              'tinkercad_altitude_stem',
            ) as THREE.Mesh | undefined;
            const currentLocalY = Math.max(
              0,
              selObj.position.y - BENCH_SURFACE_Y,
            );
            if (altStem) {
              if (currentLocalY > 0.005) {
                altStem.visible = true;
                altStem.scale.set(1, currentLocalY, 1);
                altStem.position.set(0, -currentLocalY * 0.5, 0);
              } else {
                altStem.visible = false;
              }
            }

            const arch = selAsset.geometry.proceduralArchetype;
            const customMod = htmlEquipmentModuleRegistry.getModule(
              selAsset.assetId,
            );
            const isLiquidVessel =
              (arch === 'graduated-cylinder' ||
                arch === 'beaker-250' ||
                arch === 'overflow-can' ||
                arch === 'erlenmeyer-flask' ||
                arch === 'porcelain-dish' ||
                arch === 'distillation-flask') &&
              Boolean(customMod ? customMod.moduleControls.canHoldLiquid !== false : true);

            const ringScale = THREE.MathUtils.clamp(
              (bboxW * 0.98) / 0.082,
              0.94,
              1.56,
            );

            // 1. Vòng quay 360° theo chiều đứng (Vertical Tilt Ring)
            const tiltRingGrp = gizmoGrp.getObjectByName(
              'tinkercad_tilt_ring_group',
            );
            const tiltCenterY = actualMeshTopLocalY * 0.52;
            const tiltRingOuterRadius = 0.095 * 1.06 * ringScale;
            if (tiltRingGrp) {
              tiltRingGrp.visible = isLiquidVessel && !ds.isDragging;
              tiltRingGrp.position.set(0, tiltCenterY, 0);
              tiltRingGrp.scale.set(ringScale, ringScale, ringScale);
              tiltRingGrp.rotation.z = selObj.rotation.z;
            }

            // 2. Vòng quay 360° theo mặt bàn (Horizontal Table Yaw Ring)
            const yawRingGrp = gizmoGrp.getObjectByName(
              'tinkercad_yaw_ring_group',
            );
            if (yawRingGrp) {
              yawRingGrp.visible = !ds.isDragging;
              yawRingGrp.position.set(0, 0.003, 0);
              yawRingGrp.scale.set(ringScale, 1, ringScale);
              yawRingGrp.rotation.y = selObj.rotation.y;
            }

            // 3. Đặt Mũi tên di chuyển độ cao (▲/▼) PHÍA TRÊN hẳn đỉnh thiết bị và đỉnh vòng quay đứng!
            const vArrowGrp = gizmoGrp.getObjectByName(
              'tinkercad_vertical_arrow_group',
            );
            if (vArrowGrp) {
              const highestEquipOrRingY = isLiquidVessel
                ? Math.max(actualMeshTopLocalY, tiltCenterY + tiltRingOuterRadius)
                : actualMeshTopLocalY;
              vArrowGrp.position.set(0, highestEquipOrRingY + 0.036, 0);
            }
          } else {
            gizmoGrp.visible = false;
          }
        }

        // Sync ultra-thin dashed boundary rings around every liquid vessel on the workbench
        const zonesGrp = vesselZonesGroupRef.current;
        if (zonesGrp) {
          if (viewModeRef.current === 'single-asset') {
            zonesGrp.visible = false;
          } else {
            zonesGrp.visible = true;
            const activeVesselIds = new Set<string>();

            // Identify if an active (selected or dragged) liquid vessel is interacting with other vessels
            const activeId =
              ds.instanceId ||
              tinkercadDragRef.current.instanceId ||
              selectedInstanceIdRef.current;
            const activeInst = activeId
              ? instancesRef.current.find((i) => i.instanceId === activeId)
              : undefined;
            const activeObj = activeId
              ? instanceObjectsRef.current.get(activeId)
              : undefined;
            const activeAsset = activeInst
              ? assetsMapRef.current.get(activeInst.assetId)
              : undefined;

            for (const inst of instancesRef.current) {
              if (
                !inst.visible ||
                inst.instanceState.attachmentSlot === 'shelf'
              ) {
                continue;
              }
              const asset = assetsMapRef.current.get(inst.assetId);
              const obj = instanceObjectsRef.current.get(inst.instanceId);
              if (!asset || !obj) continue;
              const arch = asset.geometry.proceduralArchetype;
              const customMod = htmlEquipmentModuleRegistry.getModule(
                asset.assetId,
              );
              const isLiquidVessel =
                (arch === 'graduated-cylinder' ||
                  arch === 'beaker-250' ||
                  arch === 'overflow-can' ||
                  arch === 'erlenmeyer-flask' ||
                  arch === 'porcelain-dish' ||
                  arch === 'distillation-flask') &&
                Boolean(customMod ? customMod.moduleControls.canHoldLiquid !== false : true);
              if (!isLiquidVessel) continue;

              activeVesselIds.add(inst.instanceId);
              const ringName = `vessel_zone_${inst.instanceId}`;
              let zoneMesh = zonesGrp.getObjectByName(ringName) as
                | THREE.Mesh
                | undefined;
              if (!zoneMesh) {
                const outerR = 0.132;
                // Ultra-thin dashed neon ring on the workbench surface (no inner fill, depthTest: true so it never covers vessels)
                const zoneGeo = new THREE.RingGeometry(
                  outerR * 0.88,
                  outerR,
                  64,
                ).rotateX(-Math.PI / 2);
                const zoneMat = new THREE.MeshBasicMaterial({
                  map: getFuturisticNeonZoneTexture(),
                  color: 0x38bdf8,
                  side: THREE.DoubleSide,
                  transparent: true,
                  opacity: 0.24,
                  depthTest: true,
                  depthWrite: false,
                });
                zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
                zoneMesh.name = ringName;
                zoneMesh.renderOrder = 1;

                // Subtle dashed rim-height guide ring (only visible when actively bringing another vessel close to pour)
                const rimGuideGeo = new THREE.RingGeometry(
                  0.044,
                  0.052,
                  48,
                ).rotateX(-Math.PI / 2);
                const rimGuideMat = new THREE.MeshBasicMaterial({
                  map: getFuturisticNeonProtractorTexture(),
                  color: 0xf59e0b,
                  side: THREE.DoubleSide,
                  transparent: true,
                  opacity: 0.38,
                  depthTest: true,
                  depthWrite: false,
                });
                const rimGuideMesh = new THREE.Mesh(rimGuideGeo, rimGuideMat);
                rimGuideMesh.name = 'rim_guide_ring';
                rimGuideMesh.renderOrder = 5;
                rimGuideMesh.visible = false;
                zoneMesh.add(rimGuideMesh);

                zonesGrp.add(zoneMesh);
              }

              zoneMesh.position.set(
                obj.position.x,
                BENCH_SURFACE_Y + 0.0018,
                obj.position.z,
              );

              // Color-code the surrounding dashed ring subtly based on proximity & height readiness
              let ringColor = 0x38bdf8;
              let ringOpacity =
                inst.instanceId === selectedInstanceIdRef.current ? 0.34 : 0.18;
              let showRimGuide = false;

              if (
                activeInst &&
                activeObj &&
                activeAsset &&
                activeInst.instanceId !== inst.instanceId
              ) {
                const distXZ = Math.hypot(
                  activeObj.position.x - obj.position.x,
                  activeObj.position.z - obj.position.z,
                );
                if (distXZ < 0.165) {
                  showRimGuide = true;
                  const srcSpoutWorldY =
                    activeObj.position.y +
                    (activeAsset.geometry.boundingBoxM.height ?? 0.14) * 0.72;
                  const dstRimWorldY =
                    obj.position.y +
                    (asset.geometry.boundingBoxM.height ?? 0.14) * 0.92;
                  if (srcSpoutWorldY >= dstRimWorldY - 0.015) {
                    // Ready to pour! Subtle dashed Emerald
                    ringColor = 0x34d399;
                    ringOpacity = 0.48;
                  } else {
                    // Inside surrounding ring, but too low! Subtle dashed Amber
                    ringColor = 0xfbbf24;
                    ringOpacity = 0.48;
                  }
                }
              }

              if (zoneMesh.material instanceof THREE.MeshBasicMaterial) {
                zoneMesh.material.color.setHex(ringColor);
                zoneMesh.material.opacity = ringOpacity;
              }
              const rimGuide = zoneMesh.getObjectByName('rim_guide_ring') as
                | THREE.Mesh
                | undefined;
              if (rimGuide) {
                rimGuide.visible = showRimGuide;
                if (showRimGuide) {
                  const dstH = asset.geometry.boundingBoxM.height ?? 0.14;
                  const localObjY = Math.max(0, obj.position.y - BENCH_SURFACE_Y);
                  rimGuide.position.set(0, localObjY + dstH * 0.92, 0);
                  if (rimGuide.material instanceof THREE.MeshBasicMaterial) {
                    rimGuide.material.color.setHex(ringColor);
                  }
                }
              }
            }

            // Remove rings for deleted/hidden vessels
            for (let i = zonesGrp.children.length - 1; i >= 0; i--) {
              const child = zonesGrp.children[i];
              const vid = child.name.replace('vessel_zone_', '');
              if (!activeVesselIds.has(vid)) {
                zonesGrp.remove(child);
              }
            }
          }
        }

        // Animate 3D Optical Bench Photon spheres along refracted ray paths at 60fps
        const optGrp = opticalAssemblyGroupRef.current;
        if (optGrp) {
          const photonsGrp = optGrp.getObjectByName('optical_photons_group');
          if (photonsGrp && photonsGrp.visible && photonsGrp.children.length > 0) {
            const nowSec = performance.now() * 0.00052;
            for (const ph of photonsGrp.children) {
              const segs = ph.userData.raySegments as
                | {
                    start: THREE.Vector3;
                    entryHit: THREE.Vector3;
                    exitHit: THREE.Vector3;
                    refractedEnd: THREE.Vector3;
                    phase: number;
                  }
                | undefined;
              if (!segs) continue;
              const t = (nowSec + segs.phase) % 1;
              if (t < 0.44) {
                const u = t / 0.44;
                ph.position.lerpVectors(segs.start, segs.entryHit, u);
              } else if (t < 0.52) {
                const u = (t - 0.44) / 0.08;
                ph.position.lerpVectors(segs.entryHit, segs.exitHit, u);
              } else {
                const u = (t - 0.52) / 0.48;
                ph.position.lerpVectors(segs.exitHit, segs.refractedEnd, u);
              }
            }
            if (!isSoftwareGl) {
              needsMoreFrames = true;
            }
          }
        }

        // Animate Epistemic Holograms and Eureka Particles
        epistemicHologramRenderer.animate(0.016);
        inSituMicroscopicLens.animate(0.016);
        if (inSituMicroscopicLens.isActive) {
          const camDir = camera.getWorldDirection(new THREE.Vector3());
          inSituMicroscopicLens.updateCameraAlignment(camDir);
        }

        // Continuous Multi-Physics Coupling Bus RK4 Step (120 Hz Continuous Physics & Chrono-Causal Recording)
        scientificSolverRegistry.stepContinuousMultiPhysics(dt);

        // Animate 3D Live Contextual Neural Synapse Photon Particles at 60fps
        const neuralGrp = neuralSynapseBeamGroupRef.current;
        if (neuralGrp && neuralGrp.children.length > 0) {
          const nowSec = performance.now() * 0.001;
          let hasParticles = false;
          for (const ch of neuralGrp.children) {
            if (ch.name === 'neural_photon_particle' && ch.userData && ch.userData.curve) {
              hasParticles = true;
              const uData = ch.userData as {
                curve: THREE.QuadraticBezierCurve3;
                direction: 'input' | 'output' | 'bidirectional';
                offset: number;
                speed: number;
              };
              let t = 0;
              if (uData.direction === 'output') {
                // Dòng chảy ra: Xanh dương neon chảy từ Selected ra Target
                t = ((nowSec * uData.speed + uData.offset) % 1 + 1) % 1;
              } else if (uData.direction === 'input') {
                // Dòng chảy vào: Tím neon chảy từ Target vào Selected
                t = (1 - ((nowSec * uData.speed + uData.offset) % 1 + 1) % 1);
              } else {
                // Cùng cấp / Gợi ý: Lam tím neon chảy qua lại dao động hai chiều
                t = 0.5 + 0.48 * Math.sin(nowSec * uData.speed * 2.8 + uData.offset * 6.28);
              }
              const pt = uData.curve.getPointAt(Math.max(0, Math.min(1, t)));
              ch.position.copy(pt);
            }
          }
          if (hasParticles && !isSoftwareGl) {
            needsMoreFrames = true;
          }
        }

        // 🌀 CỔNG CHUYỂN KHÔNG GIAN (TRANSPORTER PORTAL ANIMATION LOOP)
        const portalGrp = transporterPortalRef.current;
        if (portalGrp && portalGrp.visible) {
          const isHovered = Boolean(portalGrp.userData.isHovered);
          const spinMult = isHovered ? 2.8 : 1.0;

          const disc = portalGrp.getObjectByName('portal_disc');
          if (disc) disc.rotation.y += 0.005 * spinMult;

          const outerRing = portalGrp.getObjectByName('portal_outer_ring');
          if (outerRing) outerRing.rotation.y += 0.010 * spinMult;

          const innerRing = portalGrp.getObjectByName('portal_inner_ring');
          if (innerRing) innerRing.rotation.y -= 0.016 * spinMult;

          const centerRing = portalGrp.getObjectByName('portal_center_ring');
          if (centerRing) centerRing.rotation.y += 0.022 * spinMult;

          const beam = portalGrp.getObjectByName('portal_beam') as THREE.Mesh | undefined;
          if (beam && beam.material instanceof THREE.MeshBasicMaterial) {
            const pulseFreq = isHovered ? 6.5 : 3.0;
            const baseOpacity = isHovered ? 0.52 : 0.30;
            beam.material.opacity = baseOpacity + 0.12 * Math.sin(now * 0.001 * pulseFreq);
          }

          let warp = Number(portalGrp.userData.warpPulse || 0);
          if (warp > 0) {
            warp = Math.max(0, warp - dt * 2.5);
            portalGrp.userData.warpPulse = warp;
            const flashScale = 1.0 + warp * 0.28;
            portalGrp.scale.set(flashScale, flashScale, flashScale);
            needsMoreFrames = true;
          } else {
            const targetScale = isHovered ? 1.08 : 1.0;
            portalGrp.scale.x = THREE.MathUtils.damp(portalGrp.scale.x, targetScale, 14, dt);
            portalGrp.scale.y = THREE.MathUtils.damp(portalGrp.scale.y, targetScale, 14, dt);
            portalGrp.scale.z = THREE.MathUtils.damp(portalGrp.scale.z, targetScale, 14, dt);
          }
          if (!isSoftwareGl) {
            needsMoreFrames = true;
          }
        }

        // 🧠 HOLOGRAPHIC NEURAL PLACEMENT TARGET ANIMATION LOOP
        const neuralTarget = neuralPlacementTargetRef.current;
        if (neuralTarget && neuralTarget.visible) {
          const outer = neuralTarget.getObjectByName('neural_target_outer_ring');
          if (outer) outer.rotation.y += 0.024;

          const inner = neuralTarget.getObjectByName('neural_target_inner_ring');
          if (inner) inner.rotation.y -= 0.032;

          const beacon = neuralTarget.getObjectByName('neural_target_beacon') as THREE.Mesh | undefined;
          if (beacon && beacon.material instanceof THREE.MeshBasicMaterial) {
            beacon.material.opacity = 0.22 + 0.14 * Math.sin(now * 0.007);
          }
          needsMoreFrames = true;
        }

        // GĐ1 (Iron Man §2.9): tầng trực quan tay — tay ảo 3D + bóng đáp +
        // dẫn vật đang cầm theo khung hình (Object3D trực tiếp, không qua
        // React state, không chờ commit logic 100 ms). Tầng logic (App)
        // vẫn là nguồn thật cho guard/reconcile/log.
        // GĐ3: tư thế tay qua poseHandAvatar (dùng chung tay 1 + tay 2);
        // vật đang cầm theo heldPoint = điểm tay DẪN (có thể là tay 2).
        const handAvatar = handAvatarRef.current;
        if (handAvatar) {
          const hc = handCursorRef.current;
          // GĐ4: độ trễ tay→vật đầu-cuối — từ lúc panel dispatch cursor
          // (frameAtMs) tới lúc Object3D (tay ảo/vật cầm) ghi xong trong
          // khung render này. Chỉ đo khi có sự kiện cursor mới kể từ lần
          // render trước; HUD dev (?perf=1) đọc số này từ handPerfStats.
          if (hc.cursorSeq !== hc.latencySeqApplied) {
            hc.latencySeqApplied = hc.cursorSeq;
            const latMs = performance.now() - hc.cursorReceivedAtMs;
            if (Number.isFinite(latMs) && latMs >= 0) {
              updateHandPerfStats({ latencyMs: Math.round(latMs) });
              // Iron Man 21/12 (Ngày 1): tích mẫu để tính p50/p95
              // baseline (chỉ số tổng hợp, không lưu khung/landmark).
              recordHandBaselineLatency(latMs);
            }
          }
          // Vòng 60 (B3 vòng snap + B4 hint + B5 ứng cử): verdict snap chỉ
          // tính lại khi cursorSeq đổi (ĐK-6 QĐ-56) — lời gọi checkHandRedock
          // nằm sau cổng cursorSeq ở trên, input như handler lúc buông
          // (điểm tay đã lọc heldPoint; target loại vật đang cầm như đường
          // đĩa ma V58 để tránh tự khớp artifact). Vòng snap tái dùng mesh
          // snapTargetRingRef: đĩa cân ở cao độ 0,069 theo đường chuột,
          // slot khác theo handRedockLandingYM; mất verdict thì giữ vòng
          // thêm 2 khung (grace khởi điểm HAND_ZOOM_POSE_GRACE_FRAMES = 2).
          // Cấm dispatch 'openlab:hand-redock-check' mỗi khung và cấm
          // evaluateLabDockingTarget cho đường tay. Hint giữ-yên (B4) thắng
          // tên vật ứng cử (B5) trên kênh activeDockHint; chuột đang kéo
          // thì chuột thắng (không ghi hint tay).
          const snapState = handSnapRef.current;
          const snapHeldId = handHeldRef.current;
          const snapHp = hc.heldPoint;
          if (snapHeldId && snapHp) {
            if (hc.cursorSeq !== snapState.seq) {
              snapState.seq = hc.cursorSeq;
              const snapInst = instancesRef.current.find(
                (i) => i.instanceId === snapHeldId,
              );
              const snapAsset = snapInst
                ? assetsMapRef.current.get(snapInst.assetId)
                : undefined;
              // Vòng 81 (11/12/2026): vòng snap đánh giá tại TÂM VẬT đang
              // cầm (neo cầm như đĩa ma V52), không tại điểm tay thô — tay
              // cầm lệch tâm tới 20 cm nên vòng snap cũ không hiện đúng
              // lúc vật đã vào khớp cân/vòi nước như chuột.
              const snapAnchor = handGrabAnchorRef.current;
              const snapTarget = snapAnchor
                ? heldVisualTarget(snapAnchor, snapHp)
                : [snapHp.x, snapHp.heightM, snapHp.z];
              snapState.verdict =
                snapInst && snapAsset
                  ? checkHandRedock({
                      heldInstanceId: snapInst.instanceId,
                      dropX: snapTarget[0],
                      dropZ: snapTarget[2],
                      heightM: Math.max(0, snapTarget[1]),
                      heldKind: snapAsset.kind,
                      heldArchetype: snapAsset.geometry.proceduralArchetype,
                      heldAssetId: snapAsset.assetId,
                      heldCanSubmerge:
                        htmlEquipmentModuleRegistry.getModule(snapAsset.assetId)
                          ?.moduleControls.canSubmergeInVessel ?? false,
                      heldCanHoldLiquid:
                        htmlEquipmentModuleRegistry.getModule(snapAsset.assetId)
                          ?.moduleControls.canHoldLiquid ?? false,
                      heldRotationRadY: snapInst.transform.rotationRad[1] ?? 0,
                      heldBboxWidthMm:
                        (snapAsset.geometry.boundingBoxM.width ?? 0.02) * 1000,
                      heldBboxDepthMm:
                        (snapAsset.geometry.boundingBoxM.depth ?? 0.02) * 1000,
                      targets: instancesRef.current
                        .filter((i) => i.instanceId !== snapHeldId)
                        .map((i) => ({
                          instanceId: i.instanceId,
                          archetype:
                            assetsMapRef.current.get(i.assetId)?.geometry
                              .proceduralArchetype ?? '',
                          x: i.transform.positionM[0],
                          z: i.transform.positionM[2],
                          rotationRadY: i.transform.rotationRad[1] ?? 0,
                          visible: i.visible,
                          shelved: i.instanceState.attachmentSlot === 'shelf',
                        })),
                    })
                  : null;
              if (snapState.verdict) snapState.grace = 2;
            }
            const snapRing = snapTargetRingRef.current;
            if (snapRing) {
              if (snapState.verdict) {
                snapRing.position.set(
                  snapState.verdict.centreX,
                  BENCH_SURFACE_Y +
                    (snapState.verdict.slot === 'balance-pan'
                      ? 0.069
                      : handRedockLandingYM(snapState.verdict.slot, snapState.verdict.gateId)),
                  snapState.verdict.centreZ,
                );
                snapRing.visible = true;
                snapState.showing = true;
              } else if (snapState.grace > 0) {
                snapState.grace -= 1;
                snapRing.visible = true;
                snapState.showing = true;
                needsMoreFrames = true;
              } else if (snapState.showing) {
                snapRing.visible = false;
                snapState.showing = false;
              }
            }
          } else {
            snapState.verdict = null;
            snapState.grace = 0;
            snapState.seq = hc.cursorSeq;
            if (snapState.showing && snapTargetRingRef.current) {
              snapTargetRingRef.current.visible = false;
              snapState.showing = false;
            }
          }
          // Vòng 60 (B5): vòng ứng cử quanh vật findNearestHandTarget sẽ
          // chọn (ĐK-3: tái dùng đúng hàm chọn, không helper chọn mới).
          // lastReleased lấy từ handDropGhostRef (cùng mốc buông App dùng
          // cho cửa sổ cầm lại 300 ms). Đang cầm vật hoặc chuột đang kéo
          // thì ẩn vòng ứng cử.
          const candPoint = hc.heldPoint ?? hc.point;
          const handSeenNow =
            (hc.point !== null && performance.now() - hc.lastSeenMs < 500) ||
            (hc.point2 !== null && performance.now() - hc.lastSeen2Ms < 500);
          let candidate: SceneInstance | null = null;
          if (!snapHeldId && candPoint && handSeenNow && !dragStateRef.current.isDragging) {
            const dg = handDropGhostRef.current;
            candidate = findNearestHandTarget(
              instancesRef.current,
              candPoint.x,
              candPoint.z,
              candPoint.heightM,
              handWorkflowAssetIds ?? EMPTY_ASSET_ID_SET,
              dg ? { instanceId: dg.instanceId, atMs: dg.atMs } : null,
              performance.now(),
            );
          }
          // Vòng 75: tay với tới bi đang lăn (findNearestHandTarget đã
          // loại bi khỏi ứng cử) → toast từ chối, throttled 2,5 s.
          if (!candidate && !snapHeldId && candPoint && handSeenNow) {
            const rollingBall = instancesRef.current.find(
              (i) =>
                i.assetId === 'OL3D-EQP-SPH-0001' &&
                i.instanceState.attachedToInstanceId !== null &&
                instancesRef.current.some(
                  (t) =>
                    t.instanceId === i.instanceState.attachedToInstanceId &&
                    t.instanceState.photogateRunPhase === 'rolling',
                ),
            );
            if (rollingBall) {
              const ballObj = instanceObjectsRef.current.get(rollingBall.instanceId);
              const bx = ballObj?.position.x ?? rollingBall.transform.positionM[0];
              const bz = ballObj?.position.z ?? rollingBall.transform.positionM[2];
              if (
                Math.hypot(candPoint.x - bx, candPoint.z - bz) < 0.06 &&
                performance.now() - photogateBallToastAtRef.current > 2500
              ) {
                photogateBallToastAtRef.current = performance.now();
                onNotifyRef.current(
                  translate(langRef.current, 'photogate.ballRolling'),
                  'warning',
                );
              }
            }
          }
          const candRing = handCandidateRingRef.current;
          if (candRing) {
            if (candidate) {
              const onShelf = candidate.instanceState.attachmentSlot === 'shelf';
              candRing.position.set(
                onShelf
                  ? (candidate.instanceState.shelfSlotX ?? candidate.transform.positionM[0])
                  : candidate.transform.positionM[0],
                BENCH_SURFACE_Y +
                  (onShelf
                    ? (candidate.instanceState.shelfTier === 2 ? SHELF_TIER2_Y_M : 0.138)
                    : 0) +
                  0.0022,
                onShelf ? -0.45 : candidate.transform.positionM[2],
              );
              candRing.visible = true;
            } else {
              candRing.visible = false;
            }
          }
          // Vòng 60 (B4+B5): một hint duy nhất trên activeDockHint — giữ-yên
          // khi vòng snap đang hiện (verdict dock), ngược lại tên vật ứng
          // cử; chuột đang kéo thì không ghi (chuột thắng).
          // 24/12 tối: điểm chức năng (van/cọc dây) phải NHÌN THẤY khi
          // tay tới gần — vòng sáng tiệm cận + 1 nhãn dẫn khi vào vùng
          // trúng. Trước đây vòng chỉ hiện sau khi đã dwell/kéo dây nên
          // người dùng không biết chụm vào đâu, toàn cầm vật cha.
          let funcApproachHint: string | null = null;
          let funcApproachShown = false;
          if (
            handFuncEnabled() &&
            !snapHeldId &&
            candPoint &&
            handSeenNow &&
            !dragStateRef.current.isDragging &&
            !handWireDragRef.current &&
            !handValveDwellRef.current
          ) {
            const aimPt = hc.aimPoint ?? candPoint;
            let best: { kind: 'valve' | 'terminal'; x: number; heightM: number; z: number; d: number; hitR: number; label: string } | null = null;
            let secondTerminalD = Number.POSITIVE_INFINITY;
            for (const a of handValveAnchorsRef.current) {
              const d = Math.hypot(aimPt.x - a.x, aimPt.z - a.z);
              if (d <= HAND_FUNC_APPROACH_RADIUS_M && Math.abs(aimPt.heightM - a.heightM) <= 0.07 && (!best || d < best.d)) {
                best = { kind: 'valve', x: a.x, heightM: a.heightM, z: a.z, d, hitR: handValveHitRadiusM(), label: translate(langRef.current, 'layout.handValveApproach') };
              }
            }
            for (const a of handTerminalAnchorsRef.current) {
              const d = Math.hypot(aimPt.x - a.x, aimPt.z - a.z);
              if (d <= HAND_FUNC_APPROACH_RADIUS_M && Math.abs(aimPt.heightM - a.heightM) <= 0.07) {
                if (!best || d < best.d) {
                  if (best?.kind === 'terminal') secondTerminalD = best.d;
                  best = { kind: 'terminal', x: a.x, heightM: a.heightM, z: a.z, d, hitR: handTerminalGrabRadiusM(), label: translate(langRef.current, 'layout.handTerminalApproach', { name: a.labelShortVi }) };
                } else if (d < secondTerminalD) {
                  secondTerminalD = d;
                }
              }
            }
            const terminalAmbiguous =
              best?.kind === 'terminal' && secondTerminalD - best.d < handAffordanceTieM();
            const approachRing = gd1WireRingRef.current;
            if (best && approachRing) {
              const mat = approachRing.material as THREE.MeshBasicMaterial;
              const inHit = best.d <= best.hitR;
              mat.color.setHex(terminalAmbiguous ? 0xf59e0b : inHit ? 0x22d3ee : 0xfacc15);
              const pulse = 1 + 0.18 * Math.sin(now * 0.012);
              const r = Math.max(0.02, best.hitR) * pulse;
              approachRing.scale.set(r, 1, r);
              approachRing.position.set(best.x, BENCH_SURFACE_Y + best.heightM + 0.002, best.z);
              approachRing.visible = true;
              funcApproachShown = true;
              needsMoreFrames = true;
              if (inHit && !terminalAmbiguous) funcApproachHint = best.label;
              else if (terminalAmbiguous) funcApproachHint = translate(langRef.current, 'layout.handWireAmbiguous');
            }
          }
          let handHint: string | null = null;
          if (!dragStateRef.current.isDragging) {
            if (funcApproachHint) {
              handHint = funcApproachHint;
            } else if (snapHeldId && snapState.verdict) {
              handHint = translate(langRef.current, 'layout.handHoldStillHint');
            } else if (candidate) {
              handHint =
                candidate.customLabel ||
                assetsMapRef.current.get(candidate.assetId)?.name[langRef.current] ||
                candidate.assetId;
            }
          }
          if (handHintRef.current !== handHint) {
            handHintRef.current = handHint;
            setActiveDockHint(handHint);
          }
          const seenRecently = hc.point !== null && performance.now() - hc.lastSeenMs < 500;
          const targetOpacity = seenRecently ? 0.95 : 0;
          handAvatar.material.opacity = THREE.MathUtils.damp(
            handAvatar.material.opacity,
            targetOpacity,
            8,
            dt,
          );
          syncHandAvatarOpacity(handAvatar);
          handAvatar.group.visible = handAvatar.material.opacity > 0.01;
          if (handAvatar.group.visible) {
            // Vòng 46: cam khi chụm HOẶC cầm — chụm-trượt = cam nhạt, cầm được = cam đặc.
            handAvatar.material.color.setHex(handAvatarColorHex(hc.grabbing, hc.pinching));
            // 11/12/2026 (user 22:49): khớp xanh → vàng khi bắt dính vật, buông về xanh.
            // GĐ1 (làn B2): clutch nghỉ tay giữ khớp VÀNG như đang cầm
            // (vật vẫn được giữ, chỉ tay nghỉ) + nhãn ở updateProjectedOverlays.
            handAvatar.jointMaterial.color.setHex(
              handJointColorHex(hc.grabbing || hc.clutchActive),
            );
            if (hc.point && hc.landmarks) {
              // Ngày 2: tay ảo vẽ tại displayPoint (dự đoán bù trễ);
              // hover/snap/vật cầm ở trên vẫn dùng hc.point/heldPoint gốc.
              if (poseHandAvatar(handAvatar, hc.landmarks, hc.displayPoint ?? hc.point, dt, hc.spreadScale)) needsMoreFrames = true;
            }
          }
          // Vòng 61 (tap-3D): khung hover nút — tay rảnh lơ lửng trong vùng
          // trúng của nút thì hiện khung tại neo đó (tối đa 1 khung: nút
          // gần tay nhất). Tay đang cầm vật thì ẩn hết (không bấm nút khi
          // đang cầm).
          const hoverFrames = handButtonFramesRef.current;
          if (hoverFrames.size > 0) {
            let hoverAnchor: HandButtonAnchor | null = null;
            if (hc.point && !hc.grabbing && !handHeldRef.current) {
              hoverAnchor = findHandButtonPress(handButtonAnchorsRef.current, hc.point);
            }
            let frameIdx = 0;
            hoverFrames.forEach((frame) => {
              if (frameIdx === 0 && hoverAnchor) {
                frame.position.set(
                  hoverAnchor.x,
                  BENCH_SURFACE_Y + hoverAnchor.heightM,
                  hoverAnchor.z,
                );
                frame.visible = true;
              } else {
                frame.visible = false;
              }
              frameIdx += 1;
            });
          }
          // GĐ1 14/12/2026 (tích hợp): vẽ vòng dwell quanh nút, vòng
          // tay cầm slider, highlight/ghost ý định, vòng fine quanh vật
          // đang cầm. Chỉ đọc ref + neo; không ghi state vật nào.
          {
            const dwell = handDwellRef.current;
            const dwellRing = gd1DwellRingRef.current;
            const dwellAnchor = dwell
              ? handButtonAnchorsRef.current.find(
                  (a) => a.buttonId === dwell.buttonId && a.instanceId === dwell.instanceId,
                )
              : undefined;
            if (dwellRing && dwell && dwellAnchor) {
              const bucket = Math.round(dwell.progress / 0.02);
              if (bucket !== gd1DwellBucketRef.current) {
                gd1DwellBucketRef.current = bucket;
                dwellRing.geometry.dispose();
                dwellRing.geometry = new THREE.RingGeometry(
                  0.03,
                  0.037,
                  48,
                  1,
                  Math.PI / 2,
                  Math.max(0.01, dwell.progress * Math.PI * 2),
                );
              }
              dwellRing.position.set(
                dwellAnchor.x,
                BENCH_SURFACE_Y + dwellAnchor.heightM,
                dwellAnchor.z,
              );
              dwellRing.quaternion.copy(camera.quaternion);
              dwellRing.visible = true;
              needsMoreFrames = true;
            } else if (dwellRing) {
              dwellRing.visible = false;
              gd1DwellBucketRef.current = -1;
            }
            const sliderDrag = handSliderDragRef.current;
            const sliderRing = gd1SliderRingRef.current;
            const sliderAnchor = sliderDrag
              ? handSliderAnchorsRef.current.find(
                  (a) => a.sliderId === sliderDrag.sliderId && a.instanceId === sliderDrag.instanceId,
                )
              : undefined;
            if (sliderRing && sliderDrag && sliderAnchor) {
              sliderRing.scale.set(0.04, 1, 0.04);
              sliderRing.position.set(
                sliderAnchor.x,
                BENCH_SURFACE_Y + sliderAnchor.heightM + 0.002,
                sliderAnchor.z,
              );
              sliderRing.visible = true;
              needsMoreFrames = true;
            } else if (sliderRing) {
              sliderRing.visible = false;
            }
            // Iron Man Ngày 3: vòng đích dây — xanh đích hợp lệ, đỏ
            // đích cấm, vàng hòa hai cọc (vòng tại cọc gần nhất của
            // cặp hòa); không hover thì ẩn. Dwell van dùng chung vòng
            // dwell cam tại neo van.
            const wireRing = gd1WireRingRef.current;
            const wireDrag = handWireDragRef.current;
            const wireHover = wireDrag?.hover;
            const wireTarget =
              wireHover?.kind === 'valid' || wireHover?.kind === 'invalid'
                ? wireHover.anchor
                : wireHover?.kind === 'ambiguous'
                  ? wireHover.anchors[0]
                  : null;
            if (wireRing && wireDrag && wireTarget) {
              const mat = wireRing.material as THREE.MeshBasicMaterial;
              mat.color.setHex(
                wireHover?.kind === 'valid'
                  ? 0x34d399
                  : wireHover?.kind === 'ambiguous'
                    ? 0xf59e0b
                    : 0xef4444,
              );
              wireRing.scale.set(0.02, 1, 0.02);
              wireRing.position.set(
                wireTarget.x,
                BENCH_SURFACE_Y + wireTarget.heightM + 0.002,
                wireTarget.z,
              );
              wireRing.visible = true;
              needsMoreFrames = true;
            } else if (wireRing && !funcApproachShown) {
              wireRing.visible = false;
            }
            const valveDwell = handValveDwellRef.current;
            if (dwellRing && valveDwell && !dwell) {
              const valveAnchor = handValveAnchorsRef.current.find(
                (a) => a.valveId === valveDwell.valveId && a.instanceId === valveDwell.instanceId,
              );
              if (valveAnchor) {
                const bucket = Math.round(valveDwell.progress / 0.02);
                if (bucket !== gd1DwellBucketRef.current) {
                  gd1DwellBucketRef.current = bucket;
                  dwellRing.geometry.dispose();
                  dwellRing.geometry = new THREE.RingGeometry(
                    0.03,
                    0.037,
                    48,
                    1,
                    Math.PI / 2,
                    Math.max(0.01, valveDwell.progress * Math.PI * 2),
                  );
                }
                dwellRing.position.set(
                  valveAnchor.x,
                  BENCH_SURFACE_Y + valveAnchor.heightM,
                  valveAnchor.z,
                );
                dwellRing.quaternion.copy(camera.quaternion);
                dwellRing.visible = true;
                needsMoreFrames = true;
              }
            }
            const knobTwist = handKnobRef.current;
            if (dwellRing && knobTwist && !dwell && !valveDwell) {
              const knobAnchor = handButtonAnchorsRef.current.find(
                (a) => a.buttonId === knobTwist.buttonId && a.instanceId === knobTwist.instanceId,
              );
              if (knobAnchor) {
                const bucket = knobTwist.clutchNeeded ? 100 : 50;
                if (bucket !== gd1DwellBucketRef.current) {
                  gd1DwellBucketRef.current = bucket;
                  dwellRing.geometry.dispose();
                  dwellRing.geometry = new THREE.RingGeometry(
                    0.03,
                    0.037,
                    48,
                    1,
                    Math.PI / 2,
                    Math.PI * 2,
                  );
                }
                dwellRing.position.set(
                  knobAnchor.x,
                  BENCH_SURFACE_Y + knobAnchor.heightM,
                  knobAnchor.z,
                );
                dwellRing.quaternion.copy(camera.quaternion);
                dwellRing.visible = true;
                needsMoreFrames = true;
              }
            }
            const intent = handIntentRef.current;
            const intentRing = gd1IntentRingRef.current;
            const intentGhost = gd1IntentGhostRef.current;
            if (intent.kind === 'highlight' && intentRing) {
              const obj = instanceObjectsRef.current.get(intent.instanceId);
              const inst = instancesRef.current.find((i) => i.instanceId === intent.instanceId);
              const asset = inst ? assetsMapRef.current.get(inst.assetId) : undefined;
              if (obj && asset) {
                const bb = asset.geometry.boundingBoxM;
                const r = Math.max(0.05, Math.max(bb.width, bb.depth) / 2 + 0.025);
                intentRing.scale.set(r, 1, r);
                intentRing.position.set(obj.position.x, BENCH_SURFACE_Y + 0.0035, obj.position.z);
                intentRing.visible = true;
              } else {
                intentRing.visible = false;
              }
              if (intentGhost) intentGhost.visible = false;
            } else if (intent.kind === 'ghost-dock' && intentGhost) {
              intentGhost.position.set(
                intent.ghostPosition.x,
                BENCH_SURFACE_Y + intent.ghostPosition.y + 0.003,
                intent.ghostPosition.z,
              );
              intentGhost.visible = true;
              if (intentRing) intentRing.visible = false;
            } else {
              if (intentRing) intentRing.visible = false;
              if (intentGhost) intentGhost.visible = false;
            }
            const fineRing = gd1FineRingRef.current;
            if (fineRing) {
              const heldFineId = handHeldRef.current;
              const heldFineObj = heldFineId
                ? instanceObjectsRef.current.get(heldFineId)
                : undefined;
              if (hc.fineMode && heldFineObj) {
                fineRing.scale.set(0.07, 1, 0.07);
                fineRing.position.set(
                  heldFineObj.position.x,
                  BENCH_SURFACE_Y + 0.0045,
                  heldFineObj.position.z,
                );
                fineRing.visible = true;
                needsMoreFrames = true;
              } else {
                fineRing.visible = false;
              }
            }
          }
          // Dẫn vật đang cầm theo tay (Vòng 48: damp λ = 20 — bằng tay ảo,
          // để vật tới điểm dừng gần như cùng lúc với tay ảo; kéo chuột
          // giữ λ = 14 riêng; đóng băng khi mất tay — tầng logic sẽ buông
          // nhẹ sau grace).
          const heldId = handHeldRef.current;
          const heldObj = heldId ? instanceObjectsRef.current.get(heldId) : undefined;
          const hp = hc.heldPoint;
          // 12/12/2026 (lưới an toàn render): panel không còn báo điểm
          // tay dẫn (đã buông, khớp vàng→xanh) mà handHeldRef còn kẹt id
          // thì settle loop bỏ qua vật đó mãi — mesh ở lại độ cao cũ dù
          // state đã đáp bàn. Xóa cờ cầm trực quan để settle kéo mesh
          // xuống vị trí logic chạm mặt đỡ.
          if (heldId && !hp) {
            handHeldRef.current = null;
            handGrabAnchorRef.current = null;
            needsMoreFrames = true;
          }
          const showGhost =
            !!heldId && !!heldObj && !!hp && hp.heightM > 0.05;
          // GĐ1 (làn B2): fine mode tô bóng đáp rõ hơn (0,25 → 0,55).
          (handAvatar.ghostDisc.material as THREE.MeshBasicMaterial).opacity =
            hc.fineMode ? 0.55 : 0.25;
          handAvatar.ghostDisc.visible = showGhost;
          handAvatar.ghostLine.visible = showGhost;
          if (heldObj && hp) {
            // Vòng 52: damp vật về applyGrabDelta(grabAnchor) — vật giữ
            // nguyên độ lệch khỏi tay lúc cầm (không nhảy tâm ≤ 20 cm về
            // heldPoint thô như trước); không có neo thì fallback heldPoint.
            const anchor = handGrabAnchorRef.current;
            const target: [number, number, number] = anchor
              ? heldVisualTarget(anchor, hp)
              : [hp.x, hp.heightM, hp.z];
            const tx = target[0];
            const ty = BENCH_SURFACE_Y + target[1];
            const tz = target[2];
            // 24/12/2026 (linh hoạt): vật cầm damp λ 20 → 26 (biên
            // kiểm định D 24–28) để vật bám tay ảo λ32, không tách
            // nhịp tay–vật; đích vẫn từ điểm đã lọc, không displayPoint.
            const heldLambda = handAgilityEnabled() ? 26 : 20;
            heldObj.position.x = THREE.MathUtils.damp(heldObj.position.x, tx, heldLambda, dt);
            heldObj.position.y = THREE.MathUtils.damp(heldObj.position.y, ty, heldLambda, dt);
            heldObj.position.z = THREE.MathUtils.damp(heldObj.position.z, tz, heldLambda, dt);
            needsMoreFrames = true;
            if (heldId === selectedInstanceIdRef.current && selectionRingRef.current) {
              selectionRingRef.current.position.set(
                heldObj.position.x,
                BENCH_SURFACE_Y + 0.002,
                heldObj.position.z,
              );
            }
            if (showGhost) {
              // Vòng 52: đĩa/vạch ma theo ĐÍCH VẬT (không theo tay) — học
              // sinh thấy vật sẽ đáp xuống đâu, không phải tay đang ở đâu.
              // Vòng 58 đòn 1: đĩa Y = cao độ đáp dự đoán (slot dock khớp
              // qua checkHandRedock thật / lưới qua resolveHandGauzeDrop
              // thật / kệ qua isShelfZone trong handGhostLandingYM /
              // mặt bàn fallback) — cùng nguồn phép tính rơi, không
              // hardcode chiều cao từng vật; XZ giữ nguyên tx/tz, vạch
              // nối giữ nguyên hành vi. Chỉ tín hiệu hiển thị: verdict
              // ở đây KHÔNG dispatch, luật dock lúc buông không đổi.
              const heldInst = heldId
                ? instancesRef.current.find((i) => i.instanceId === heldId)
                : undefined;
              const heldAsset = heldInst
                ? assetsMapRef.current.get(heldInst.assetId)
                : undefined;
              const ghostRedock =
                heldInst && heldAsset
                  ? checkHandRedock({
                      heldInstanceId: heldInst.instanceId,
                      dropX: tx,
                      dropZ: tz,
                      heightM: Math.max(0, hp.heightM),
                      heldKind: heldAsset.kind,
                      heldArchetype: heldAsset.geometry.proceduralArchetype,
                      heldAssetId: heldAsset.assetId,
                      heldCanSubmerge:
                        htmlEquipmentModuleRegistry.getModule(heldAsset.assetId)
                          ?.moduleControls.canSubmergeInVessel ?? false,
                      heldCanHoldLiquid:
                        htmlEquipmentModuleRegistry.getModule(heldAsset.assetId)
                          ?.moduleControls.canHoldLiquid ?? false,
                      heldRotationRadY: heldInst.transform.rotationRad[1] ?? 0,
                      heldBboxWidthMm:
                        (heldAsset.geometry.boundingBoxM.width ?? 0.02) * 1000,
                      heldBboxDepthMm:
                        (heldAsset.geometry.boundingBoxM.depth ?? 0.02) * 1000,
                      // Loại vật đang cầm khỏi target: transform lưu của
                      // nó là vị trí trước lúc cầm, tự khớp chính nó là
                      // artifact (đĩa ma là tín hiệu, không phải verdict).
                      targets: instancesRef.current
                        .filter((i) => i.instanceId !== heldId)
                        .map((i) => ({
                          instanceId: i.instanceId,
                          archetype:
                            assetsMapRef.current.get(i.assetId)?.geometry
                              .proceduralArchetype ?? '',
                          x: i.transform.positionM[0],
                          z: i.transform.positionM[2],
                          rotationRadY: i.transform.rotationRad[1] ?? 0,
                          visible: i.visible,
                          shelved: i.instanceState.attachmentSlot === 'shelf',
                        })),
                    })
                  : null;
              const ghostGauzeHit =
                !ghostRedock && heldId
                  ? resolveHandGauzeDrop(
                      instancesRef.current,
                      heldId,
                      [tx, tz],
                      (i) =>
                        assetsMapRef.current.get(i.assetId)?.geometry
                          .proceduralArchetype,
                    ) !== null
                  : false;
              handAvatar.ghostDisc.position.set(
                tx,
                handGhostDiscWorldY(
                  handGhostLandingYM({
                    redockSlot: ghostRedock ? ghostRedock.slot : null,
                    redockGateId: ghostRedock?.gateId,
                    gauzeHit: ghostGauzeHit,
                    point: { x: tx, z: tz, heightM: hp.heightM },
                  }),
                  BENCH_SURFACE_Y,
                ),
                tz,
              );
              const lineH = Math.max(0.01, heldObj.position.y - BENCH_SURFACE_Y);
              handAvatar.ghostLine.position.set(tx, BENCH_SURFACE_Y + lineH / 2, tz);
              handAvatar.ghostLine.scale.set(1, lineH, 1);
            }
          }
          // Vòng 52: đĩa ma ở điểm đáp dự đoán trong lúc rơi — chỉ khi
          // không đang cầm vật nào (cầm lại thì nhánh trên đã chiếm đĩa
          // ma); tự hết hạn sau HAND_DROP_GHOST_MS. Không hiện vạch nối
          // (vật đã rời tay). Vòng 60: đĩa ma là con trực tiếp của scene
          // nên hiện đủ 1,5 s kể cả khi tay đã rời khung.
          const dropGhost = handDropGhostRef.current;
          if (!heldObj && dropGhost) {
            if (performance.now() - dropGhost.atMs < HAND_DROP_GHOST_MS) {
              handAvatar.ghostDisc.visible = true;
              handAvatar.ghostLine.visible = false;
              // Vòng 58 đòn 1: đĩa Y theo landing[1] (cao độ đáp của
              // tuple — cân 0,068 / lưới 0,093 / kệ 0,138 / bàn 0)
              // thay cho mặt bàn cố định trước đây.
              handAvatar.ghostDisc.position.set(
                dropGhost.landing[0],
                handGhostDiscWorldY(dropGhost.landing[1], BENCH_SURFACE_Y),
                dropGhost.landing[2],
              );
              needsMoreFrames = true;
            } else {
              handDropGhostRef.current = null;
            }
          }
          if (handAvatar.material.opacity > 0.01 && handAvatar.material.opacity < 0.94) {
            needsMoreFrames = true;
          }
        }
        // GĐ3: tay ảo thứ hai — vẽ khi thấy tay 2 gần đây; cam khi tay 2
        // đang cầm (là tay dẫn), xanh khi tay 2 chỉ là tay neo/xòe.
        const handAvatar2 = handAvatar2Ref.current;
        if (handAvatar2) {
          const hc = handCursorRef.current;
          const seen2Recently = hc.point2 !== null && performance.now() - hc.lastSeen2Ms < 500;
          const targetOpacity2 = seen2Recently ? 0.95 : 0;
          handAvatar2.material.opacity = THREE.MathUtils.damp(
            handAvatar2.material.opacity,
            targetOpacity2,
            8,
            dt,
          );
          syncHandAvatarOpacity(handAvatar2);
          handAvatar2.group.visible = handAvatar2.material.opacity > 0.01;
          if (handAvatar2.group.visible) {
            // Vòng 46: như tay 1 — cam nhạt khi tay 2 chụm-trượt, cam đặc khi tay 2 cầm.
            handAvatar2.material.color.setHex(handAvatarColorHex(hc.grabbing2, hc.pinching2));
            handAvatar2.jointMaterial.color.setHex(handJointColorHex(hc.grabbing2));
            if (hc.point2 && hc.landmarks2) {
              if (poseHandAvatar(handAvatar2, hc.landmarks2, hc.displayPoint2 ?? hc.point2, dt, hc.spreadScale2)) needsMoreFrames = true;
            }
          }
          if (handAvatar2.material.opacity > 0.01 && handAvatar2.material.opacity < 0.94) {
            needsMoreFrames = true;
          }
        }
        // Vòng 30b (GĐ5b, G8): tầng trực quan xoay 2 tay — damp yaw của đích
        // xoay về targetYawRad (λ=36 như tay xoay 'rotate-y' của chuột, mục
        // D ở trên) để tay và chuột cho cùng một cảm giác xoay. Bỏ qua khi
        // chuột đang kéo tay xoay cùng vật (tcDrag 'rotate-y') để hai tầng
        // không tranh nhau (cùng mẫu settle loop bỏ qua vật tcDrag đang kéo).
        // Settle loop ở dưới không chạm rotation.y nên không giật lại.
        const handRot = handRotateTargetRef.current;
        if (handRot) {
          const rotObj = instanceObjectsRef.current.get(handRot.instanceId);
          const tcRotatingSame =
            tinkercadDragRef.current.mode === 'rotate-y' &&
            tinkercadDragRef.current.instanceId === handRot.instanceId;
          if (rotObj && !tcRotatingSame) {
            rotObj.rotation.y = THREE.MathUtils.damp(
              rotObj.rotation.y,
              handRot.targetYawRad,
              36,
              dt,
            );
            if (Math.abs(rotObj.rotation.y - handRot.targetYawRad) > 0.0005) {
              needsMoreFrames = true;
            }
            if (handRot.instanceId === selectedInstanceIdRef.current && selectionRingRef.current) {
              selectionRingRef.current.position.set(
                rotObj.position.x,
                BENCH_SURFACE_Y + 0.002,
                rotObj.position.z,
              );
            }
          }
        }

        // Vòng 75 (B5): bước lượt đo photogate trước khi render (bi lăn
        // + break + LED); đang lăn/LED sáng thì giữ khung hình tiếp.
        if (photogateStepFrame(now)) needsMoreFrames = true;

        // Bài 15/17 (P1 chuyển động liên tục, 27/12): rotor tuabin gió,
        // bánh công tác thủy, LED luân phiên AC thấp bước mỗi khung và
        // giữ khung chỉ khi lõi báo đang quay/luân phiên; không chuyển
        // động thì không xin khung — render on-demand dừng hẳn (máy yếu).
        if (coreMotionStepFrame()) needsMoreFrames = true;

        orbit.update();
        if (selectionBoxHelperRef.current && selectionBoxHelperRef.current.visible) {
          selectionBoxHelperRef.current.update();
        }
        // V57-A: vòng billboard — vòng luôn hướng về camera.
        // Chuỗi cha scene → group → joint đều identity (đã kiểm chứng snapshot v262,
        // grep lại ở Bước 0) nên quaternion local của vòng = quaternion world của camera.
        // Torus đối xứng tròn nên không cần xử lý dấu pháp tuyến. Không damp quaternion
        // của vòng: vòng phải khớp camera của đúng khung này, damp sẽ làm vòng trễ/lệch.
        // Đọc lại từ ref để không phụ thuộc tên cục bộ — hai tên cục bộ vẫn còn hiệu
        // lực tại đây trong snapshot v262, dùng trực tiếp cũng được.
        const camQ = camera.quaternion;
        const handAvatarAtRender = handAvatarRef.current;
        if (handAvatarAtRender && handAvatarAtRender.group.visible) {
          for (const ring of handAvatarAtRender.rings) ring.quaternion.copy(camQ);
        }
        const handAvatar2AtRender = handAvatar2Ref.current;
        if (handAvatar2AtRender && handAvatar2AtRender.group.visible) {
          for (const ring of handAvatar2AtRender.rings) ring.quaternion.copy(camQ);
        }
        renderer.render(scene, camera);
        // Vòng 6 (D): ghi số liệu render cho HUD FPS (?perf=1).
        updatePerfRenderStats(renderer.info.render.calls, renderer.info.render.triangles);
        if (!ds.isDragging) {
          updateProjectedOverlays();
        }

        if (needsMoreFrames) {
          renderDirty = true;
        }

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl && !ds.isDragging) afterDraw(done);
        else done();
      });
    }
    requestRenderRef.current = requestRender;

    orbit.addEventListener('change', () => {
      // Vòng 62 (§2.2 điểm gắn 1) + Vòng 64 (§2.8): 'change' ĐẦU TIÊN sau
      // khi kéo xoay bằng chuột thật → ghi 1 lần xoay camera rồi tắt cờ
      // (bấm không di chuyển không phát 'change' nên không đếm — D-6; wheel
      // zoom không đếm vì không có pointerdown chuột thật trước đó). Xoay
      // camera chỉ đổi góc nhìn, không đổi trạng thái thí nghiệm nên ghi
      // riêng kind 'camera-orbit' (đọc qua getCameraOrbitCount(), cột
      // "số lần xoay để nhìn" của phiếu đo M8), không tính vào cổng M8
      // "0 chuột". Cờ đã xác minh chuột thật ở 'start' nên đếm trực tiếp,
      // không kiểm lại cửa sổ 5 s (kéo giữ lâu rồi mới di chuyển vẫn là 1
      // lần xoay).
      if (orbitMouseDragArmedRef.current) {
        orbitMouseDragArmedRef.current = false;
        recordMouseIntervention('camera-orbit');
      }
      requestRender();
    });

    transformControls.addEventListener('change', () => {
      if (transformControls.object && selectionRingRef.current) {
        selectionRingRef.current.position.x = transformControls.object.position.x;
        selectionRingRef.current.position.z = transformControls.object.position.z;
      }
      requestRender();
    });

    transformControls.addEventListener('dragging-changed', (event) => {
      const isDragging = Boolean((event as unknown as { value: boolean }).value);
      orbit.enabled = !isDragging;
      if (!isDragging && transformControls.object) {
        const obj = transformControls.object;
        const instId = obj.userData.instanceId as string | undefined;
        if (instId) {
          obj.position.x = THREE.MathUtils.clamp(obj.position.x, -1.14, 1.14);
          obj.position.z = THREE.MathUtils.clamp(obj.position.z, -0.34, 0.34);
          onUpdateTransformRef.current(
            instId,
            [
              Number(obj.position.x.toFixed(3)),
              Number((obj.position.y - BENCH_SURFACE_Y).toFixed(3)),
              Number(obj.position.z.toFixed(3)),
            ],
            [
              Number(obj.rotation.x.toFixed(3)),
              Number(obj.rotation.y.toFixed(3)),
              Number(obj.rotation.z.toFixed(3)),
            ],
          );
          // Vòng 7 (B): thông báo rời rạc "đặt vật xuống" qua live region.
          const placed = instancesRef.current.find((i) => i.instanceId === instId);
          if (placed) {
            announceSceneEventRef.current(
              translate(langRef.current, 'vp.l.placed', { name: sceneInstanceDisplayName(placed, assetsMapRef.current) }),
            );
          }
          requestRender();
        }
      }
    });

    // =========================================================================
    // DIRECT PHYSICAL GRAB, GLIDE & LAB EQUIPMENT DOCKING
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();

    function evaluateLabDockingTarget(
      draggedInst: SceneInstance,
      draggedAsset: AssetDefinition,
      worldX: number,
      worldZ: number,
    ): {
      pos: [number, number, number];
      targetInstanceId: string | null;
      slot: PhysicalDockTargetSlot;
      hint: string | null;
      snapRingPos: [number, number, number] | null;
    } {
      const draggedArch = draggedAsset.geometry.proceduralArchetype;
      const customDraggedMod = htmlEquipmentModuleRegistry.getModule(
        draggedAsset.assetId,
      );
      const isSpecimenOrWeight =
        draggedAsset.kind === 'specimen' ||
        draggedArch === 'calibration-weight' ||
        draggedArch === 'solid-cylinder' ||
        draggedArch === 'solid-sphere' ||
        draggedArch === 'solid-block' ||
        draggedArch === 'hollow-cylinder' ||
        Boolean(customDraggedMod?.moduleControls.canSubmergeInVessel);

      const isPourableSourceVessel =
        (draggedArch === 'beaker-250' ||
          draggedArch === 'graduated-cylinder' ||
          draggedArch === 'erlenmeyer-flask' ||
          draggedArch === 'overflow-can' ||
          (Boolean(customDraggedMod?.moduleControls.canHoldLiquid) &&
            draggedArch !== 'lever-balance-apparatus' &&
            draggedArch !== 'communicating-vessels-3way' &&
            draggedArch !== 'spring-dynamometer' &&
            draggedArch !== 'vernier-caliper' &&
            draggedArch !== 'retort-stand')) &&
        ((knownLiquidMl(draggedInst.instanceState) ?? 0) > 1);

      const isWaterReceivingVessel =
        draggedArch === 'graduated-cylinder' ||
        draggedArch === 'beaker-250' ||
        draggedArch === 'overflow-can' ||
        draggedArch === 'erlenmeyer-flask' ||
        draggedArch === 'porcelain-dish' ||
        (Boolean(customDraggedMod?.moduleControls.canHoldLiquid) &&
          draggedArch !== 'lever-balance-apparatus' &&
          draggedArch !== 'spring-dynamometer' &&
          draggedArch !== 'vernier-caliper' &&
          draggedArch !== 'retort-stand');

      const isWeighableOnScale =
        isSpecimenOrWeight ||
        draggedArch === 'beaker-250' ||
        draggedArch === 'graduated-cylinder' ||
        draggedArch === 'erlenmeyer-flask' ||
        draggedArch === 'porcelain-dish' ||
        Boolean(customDraggedMod?.moduleControls.canBeWeighedOnBalance) ||
        (draggedArch !== 'electronic-balance' &&
          draggedArch !== 'water-dispenser' &&
          draggedArch !== 'retort-stand' &&
          (draggedAsset.scientificProperties.referenceMass?.value ?? 0) > 0);

      // Preserve the object's current vertical elevation (from Tinkercad ▲ handle) when moving on the bench
      const preservedLocalY =
        draggedInst.instanceState.attachmentSlot === 'shelf'
          ? 0
          : THREE.MathUtils.clamp(draggedInst.transform.positionM[1] ?? 0, 0, 0.38);

      let vesselZoneHint: string | null = null;
      let vesselZoneSnapRing: [number, number, number] | null = null;

      for (const other of instancesRef.current) {
        if (
          other.instanceId === draggedInst.instanceId ||
          !other.visible ||
          other.instanceState.attachmentSlot === 'shelf'
        ) {
          continue;
        }
        const otherAsset = assetsMapRef.current.get(other.assetId);
        if (!otherAsset) continue;
        const arch = otherAsset.geometry.proceduralArchetype;
        const ox = other.transform.positionM[0];
        const oz = other.transform.positionM[2];
        const rotY = other.transform.rotationRad[1] ?? 0;

        // 0A. Water Dispenser Outlet Proximity Docking — Kéo dụng cụ chứa lại gần vòi Bình cấp nước để tự động hứng và lấy nước!
        if (arch === 'water-dispenser' && isWaterReceivingVessel) {
          const spoutX = Number((ox + Math.cos(rotY) * 0.095).toFixed(3));
          const spoutZ = Number((oz - Math.sin(rotY) * 0.095).toFixed(3));
          const distToSpout = Math.hypot(worldX - spoutX, worldZ - spoutZ);
          const distToBody = Math.hypot(worldX - ox, worldZ - oz);
          if (distToSpout < 0.145 || distToBody < 0.155) {
            const vesselCap =
              draggedArch === 'overflow-can'
                ? 210
                : draggedAsset.scientificProperties.capacity?.value ?? 100;
            const curMl = knownLiquidMl(draggedInst.instanceState) ?? vesselCap;
            const addPreviewMl =
              draggedArch === 'overflow-can' && curMl < 210
                ? Math.max(0, 210 - curMl)
                : Math.max(0, Math.min(25, vesselCap - curMl));
            return {
              pos: [spoutX, 0.005, spoutZ],
              targetInstanceId: other.instanceId,
              slot: 'dispenser-outlet',
              hint:
                addPreviewMl > 0.1
                  ? translate(langRef.current, 'vp.d.tapFill', { add: formatLocalizedNumber(addPreviewMl, 0, langRef.current), total: formatLocalizedNumber(curMl + addPreviewMl, 0, langRef.current), cap: formatLocalizedNumber(vesselCap, 0, langRef.current) })
                  : translate(langRef.current, 'vp.d.tapFull', { name: draggedAsset.name[langRef.current], cap: formatLocalizedNumber(vesselCap, 0, langRef.current) }),
              snapRingPos: [spoutX, 0.004, spoutZ],
            };
          }
        }

        // 0B. Reverse Water Dispenser Docking — Kéo Bình cấp nước lại gần dụng cụ chứa để đặt vòi ngay trên miệng bình!
        if (
          draggedArch === 'water-dispenser' &&
          (arch === 'graduated-cylinder' ||
            arch === 'beaker-250' ||
            arch === 'overflow-can' ||
            arch === 'erlenmeyer-flask' ||
            arch === 'porcelain-dish')
        ) {
          const dispRotY = draggedInst.transform.rotationRad[1] ?? 0;
          const desiredDispX = Number((ox - Math.cos(dispRotY) * 0.095).toFixed(3));
          const desiredDispZ = Number((oz + Math.sin(dispRotY) * 0.095).toFixed(3));
          const dist = Math.hypot(worldX - desiredDispX, worldZ - desiredDispZ);
          const distDirect = Math.hypot(worldX - ox, worldZ - oz);
          if (dist < 0.145 || distDirect < 0.155) {
            return {
              pos: [desiredDispX, 0.004, desiredDispZ],
              targetInstanceId: other.instanceId,
              slot: 'dispenser-outlet',
              hint: translate(langRef.current, 'vp.d.tapAbove', { name: otherAsset.name[langRef.current] }),
              snapRingPos: [ox, 0.004, oz],
            };
          }
        }

        // 0C. Vòng 75: máng nghiêng photogate — cổng vào khấc của chính
        // nó (đảo A/B không snap), bi vào điểm giữ. Cùng ngưỡng tay
        // (handRedockCheck): cổng XZ < 10 mm, bi < 20 mm quanh tâm khấc.
        if (arch === 'inclined-track') {
          const cosY = Math.cos(rotY);
          const sinY = Math.sin(rotY);
          const notchPos = (localX: number): [number, number] => [
            ox + localX * cosY,
            oz - localX * sinY,
          ];
          const gateSlot =
            draggedInst.assetId === 'OL3D-EQP-PHO-0001'
              ? ('photogate-notch-A' as const)
              : draggedInst.assetId === 'OL3D-EQP-PHO-0002'
                ? ('photogate-notch-B' as const)
                : null;
          if (gateSlot) {
            const localX =
              gateSlot === 'photogate-notch-A'
                ? PHOTOGATE_NOTCH_A_X_M
                : PHOTOGATE_NOTCH_B_X_M;
            const [nx, nz] = notchPos(localX);
            if (Math.hypot(worldX - nx, worldZ - nz) < HAND_REDOCK_PHOTOGATE_NOTCH_RADIUS_M) {
              return {
                pos: [nx, photogateSurfaceYM(localX), nz],
                targetInstanceId: other.instanceId,
                slot: gateSlot,
                hint: translate(langRef.current, 'photogate.title'),
                snapRingPos: [nx, photogateSurfaceYM(localX) + 0.004, nz],
              };
            }
          } else if (draggedArch === 'solid-sphere') {
            const [hx, hz] = notchPos(PHOTOGATE_RELEASE_X_M);
            if (Math.hypot(worldX - hx, worldZ - hz) < HAND_REDOCK_PHOTOGATE_HOLD_RADIUS_M) {
              return {
                pos: [hx, photogateSurfaceYM(PHOTOGATE_RELEASE_X_M), hz],
                targetInstanceId: other.instanceId,
                slot: 'photogate-hold',
                hint: translate(langRef.current, 'photogate.title'),
                snapRingPos: [hx, photogateSurfaceYM(PHOTOGATE_RELEASE_X_M) + 0.004, hz],
              };
            }
          }
        }

        // 1. Electronic Balance Pan Docking — Tính tâm đĩa cân theo góc xoay 360° & CỘNG DỒN khối lượng nhiều vật!
        if (arch === 'electronic-balance' && isWeighableOnScale) {
          const panX = ox - Math.sin(rotY) * 0.02;
          const panZ = oz - Math.cos(rotY) * 0.02;
          const dist = Math.hypot(worldX - panX, worldZ - panZ);
          if (dist < 0.165) {
            // P0-4: hint cân là số hiển thị — thiếu khối lượng khô thật
            // thì tổng chưa biết (null), không gán 66,25 g. Dock vẫn cho
            // đặt lên cân để đo; App tính số cân từ khối lượng thật/0.
            const dryMass =
              draggedAsset.scientificProperties.referenceMass?.value ?? null;
            const waterMass =
              isPourableSourceVessel || draggedArch === 'porcelain-dish'
                ? draggedInst.instanceState.liquidLevelMl ?? 0
                : 0;
            const itemMass = dryMass !== null ? dryMass + waterMass : null;

            // Find all OTHER items already resting on this balance pan to compute cumulative mass
            const existingOnPan = instancesRef.current.filter(
              (item) =>
                item.visible &&
                item.instanceId !== draggedInst.instanceId &&
                item.instanceState.attachedToInstanceId === other.instanceId &&
                item.instanceState.attachmentSlot === 'balance-pan',
            );
            let existingMassG = 0;
            let existingMassKnown = true;
            for (const pItem of existingOnPan) {
              const pAsset = assetsMapRef.current.get(pItem.assetId);
              const pArch = pAsset?.geometry.proceduralArchetype;
              const pDry =
                pAsset?.scientificProperties.referenceMass?.value ?? null;
              if (pDry === null) existingMassKnown = false;
              const pWater =
                pArch === 'beaker-250' ||
                pArch === 'graduated-cylinder' ||
                pArch === 'erlenmeyer-flask' ||
                pArch === 'porcelain-dish'
                  ? pItem.instanceState.liquidLevelMl ?? 0
                  : 0;
              existingMassG += (pDry ?? 0) + pWater;
            }

            const cumulativeMassG =
              itemMass !== null && existingMassKnown
                ? existingMassG + itemMass
                : null;
            // Arrange multiple items neatly on the Ø130mm pan so they don't overlap
            const slotIdx = existingOnPan.length;
            const offsetRadius = slotIdx === 0 ? 0 : 0.025;
            const offsetAng = slotIdx * 2.1;
            const dockX = Number(
              (panX + Math.cos(offsetAng) * offsetRadius).toFixed(3),
            );
            const dockZ = Number(
              (panZ + Math.sin(offsetAng) * offsetRadius).toFixed(3),
            );

            return {
              pos: [dockX, 0.068, dockZ],
              targetInstanceId: other.instanceId,
              slot: 'balance-pan',
              hint:
                itemMass === null || cumulativeMassG === null
                  ? existingOnPan.length > 0
                    ? translate(langRef.current, 'vp.d.scaleAddUnknown', { n: String(existingOnPan.length + 1) })
                    : translate(langRef.current, 'vp.d.scalePlaceUnknown')
                  : existingOnPan.length > 0
                    ? translate(langRef.current, 'vp.d.scaleAdd', { m: formatLocalizedNumber(itemMass, 2, langRef.current), n: String(existingOnPan.length + 1), total: formatLocalizedNumber(cumulativeMassG, 2, langRef.current) })
                    : translate(langRef.current, 'vp.d.scalePlace', { m: formatLocalizedNumber(itemMass, 2, langRef.current) }),
              snapRingPos: [panX, 0.069, panZ],
            };
          }
        }

        // 2. Surrounding Vessel Proximity Zone Check (Height-aware Tinkercad pouring guidance without hijacking horizontal drag)
        if (
          isWaterReceivingVessel &&
          (arch === 'graduated-cylinder' ||
            arch === 'beaker-250' ||
            arch === 'overflow-can' ||
            arch === 'erlenmeyer-flask' ||
            arch === 'porcelain-dish' ||
            arch === 'distillation-flask')
        ) {
          const dist = Math.hypot(worldX - ox, worldZ - oz);
          if (dist < 0.155) {
            const srcH = draggedAsset.geometry.boundingBoxM.height ?? 0.14;
            const dstH = otherAsset.geometry.boundingBoxM.height ?? 0.14;
            const otherLocalY = other.transform.positionM[1] ?? 0;
            const srcSpoutLocalY = preservedLocalY + srcH * 0.72;
            const dstRimLocalY = otherLocalY + dstH * 0.92;
            vesselZoneSnapRing = [ox, 0.004, oz];
            if (srcSpoutLocalY >= dstRimLocalY - 0.015) {
              vesselZoneHint = translate(langRef.current, 'vp.d.pourZoneOk', { name: otherAsset.name[langRef.current] });
            } else {
              const needCm = Math.max(
                1,
                Math.ceil((dstRimLocalY - srcSpoutLocalY) * 100),
              );
              vesselZoneHint = translate(langRef.current, 'vp.d.pourZoneLow', { name: otherAsset.name[langRef.current], cm: formatLocalizedNumber(needCm, 0, langRef.current) });
            }
          }
        }

        // 3. Graduated Cylinder / Beaker / Overflow Can Submersion Docking (or Thermometer immersion!)
        if (
          (isSpecimenOrWeight || draggedArch === 'thermometer') &&
          (arch === 'graduated-cylinder' ||
            arch === 'overflow-can' ||
            arch === 'beaker-250' ||
            arch === 'erlenmeyer-flask' ||
            arch === 'porcelain-dish' ||
            arch === 'distillation-flask')
        ) {
          const dist = Math.hypot(worldX - ox, worldZ - oz);
          if (dist < 0.105) {
            // KIỂM TRA KHẨU ĐỘ MIỆNG ỐNG ĐONG (Aperture Check):
            // Miệng ống đong 100 ml có đường kính Ø 28 mm. Nếu mẫu vật quá lớn (như khối đồng 40x25 mm), cảnh báo dùng Bình tràn
            if (arch === 'graduated-cylinder' && draggedArch !== 'thermometer') {
              const bWidthMm = (draggedAsset.geometry.boundingBoxM.width ?? 0.02) * 1000;
              const bDepthMm = (draggedAsset.geometry.boundingBoxM.depth ?? 0.02) * 1000;
              const maxDimMm = Math.max(bWidthMm, bDepthMm);
              const minDimMm = Math.min(bWidthMm, bDepthMm);
              if (draggedArch === 'solid-block' || maxDimMm > 32 || minDimMm > 26) {
                return {
                  pos: [ox, 0.22, oz],
                  targetInstanceId: null,
                  slot: 'bench',
                  hint: translate(langRef.current, 'vp.d.cylTooBig', { name: draggedAsset.name[langRef.current], mm: formatLocalizedNumber(maxDimMm, 0, langRef.current) }),
                  snapRingPos: null,
                };
              }
            }

            if (draggedArch === 'thermometer') {
              // Vòng 74 (§1.3 Đ-5): hint hiện nhiệt độ thật của bình
              // đích, không còn số 78,5 ghi cứng như số đo.
              const targetTemp = other.instanceState.temperatureC ?? 25.0;
              return {
                pos: [ox, 0.042, oz],
                targetInstanceId: other.instanceId,
                slot: 'inside-vessel',
                hint: translate(langRef.current, 'vp.d.thermoDip', { name: otherAsset.name[langRef.current], t: formatLocalizedNumber(targetTemp, 1, langRef.current) }),
                snapRingPos: [ox, 0.004, oz],
              };
            }
            // P0-4: ΔV hint là số hiển thị — thiếu thể tích thật → null,
            // không gán 24,5 cm³ của trụ nhôm. Dock nhúng vẫn cho phép.
            const volVal =
              draggedAsset.scientificProperties.referenceVolume?.value ?? null;
            const existingInVessel = instancesRef.current.filter(
              (item) =>
                item.visible &&
                item.instanceId !== draggedInst.instanceId &&
                item.instanceState.attachedToInstanceId === other.instanceId &&
                item.instanceState.attachmentSlot === 'inside-vessel',
            );
            let existingVol = 0;
            let existingVolKnown = true;
            for (const sItem of existingInVessel) {
              const sAsset = assetsMapRef.current.get(sItem.assetId);
              if (sAsset?.geometry.proceduralArchetype !== 'thermometer') {
                const sVol =
                  sAsset?.scientificProperties.referenceVolume?.value ?? null;
                if (sVol === null) existingVolKnown = false;
                existingVol += sVol ?? 0;
              }
            }
            const totalDeltaV =
              volVal !== null && existingVolKnown ? existingVol + volVal : null;
            return {
              pos: [ox, 0.016, oz],
              targetInstanceId: other.instanceId,
              slot: 'inside-vessel',
              hint:
                volVal === null || totalDeltaV === null
                  ? existingInVessel.length > 0
                    ? translate(langRef.current, 'vp.d.submergeAddUnknown', { name: otherAsset.name[langRef.current] })
                    : translate(langRef.current, 'vp.d.submergeUnknown', { name: otherAsset.name[langRef.current] })
                  : existingInVessel.length > 0
                    ? translate(langRef.current, 'vp.d.submergeAdd', { name: otherAsset.name[langRef.current], v: formatLocalizedNumber(volVal, 1, langRef.current), total: formatLocalizedNumber(totalDeltaV, 1, langRef.current) })
                    : translate(langRef.current, 'vp.d.submerge', { name: otherAsset.name[langRef.current], v: formatLocalizedNumber(volVal, 1, langRef.current) }),
              snapRingPos: [ox, 0.004, oz],
            };
          }
        }

        // 4. Spring Dynamometer Hook Docking (Measure cumulative Force P = sum(m) * g)
        if (isSpecimenOrWeight && arch === 'spring-dynamometer') {
          const dist = Math.hypot(worldX - ox, worldZ - oz);
          if (dist < 0.105) {
            // P0-4: P hint là số hiển thị — thiếu khối lượng thật → null,
            // không gán 66,25 g (P = 0,65 N bịa). Dock móc vẫn cho phép.
            const massG =
              draggedAsset.scientificProperties.referenceMass?.value ?? null;
            const existingOnHook = instancesRef.current.filter(
              (item) =>
                item.visible &&
                item.instanceId !== draggedInst.instanceId &&
                item.instanceState.attachedToInstanceId === other.instanceId &&
                item.instanceState.attachmentSlot === 'dynamometer-hook',
            );
            let existingMass = 0;
            let existingMassKnown = true;
            for (const hItem of existingOnHook) {
              const hAsset = assetsMapRef.current.get(hItem.assetId);
              const hMass =
                hAsset?.scientificProperties.referenceMass?.value ?? null;
              if (hMass === null) existingMassKnown = false;
              existingMass += hMass ?? 0;
            }
            const totalForceN =
              massG !== null && existingMassKnown
                ? Number(((existingMass + massG) * 0.00981).toFixed(2))
                : null;
            return {
              pos: [ox, 0.025, oz + 0.018],
              targetInstanceId: other.instanceId,
              slot: 'dynamometer-hook',
              hint:
                totalForceN === null
                  ? existingOnHook.length > 0
                    ? translate(langRef.current, 'vp.d.hookAddUnknown')
                    : translate(langRef.current, 'vp.d.hookUnknown')
                  : existingOnHook.length > 0
                    ? translate(langRef.current, 'vp.d.hookAdd', { p: formatLocalizedNumber(totalForceN, 2, langRef.current) })
                    : translate(langRef.current, 'vp.d.hook', { p: formatLocalizedNumber(totalForceN, 2, langRef.current) }),
              snapRingPos: [ox, 0.004, oz],
            };
          }
        } else if (!isSpecimenOrWeight && arch === 'spring-dynamometer') {
          const dist = Math.hypot(worldX - ox, worldZ - oz);
          if (dist < 0.105) {
            return {
              pos: [worldX, 0, worldZ],
              targetInstanceId: null,
              slot: 'bench',
              hint: translate(langRef.current, 'vp.d.hookReject', { name: draggedInst.customLabel || draggedAsset.name[langRef.current] }),
              snapRingPos: null,
            };
          }
        }

        // 5A. Vernier Caliper Jaws Docking — Kéo vật mẫu / dụng cụ vào hàm kẹp Thước cặp để đo đường kính ngoài d (mm)
        const isMeasurableByCaliper =
          isSpecimenOrWeight ||
          draggedArch === 'graduated-cylinder' ||
          draggedArch === 'beaker-250' ||
          draggedArch === 'erlenmeyer-flask' ||
          draggedArch === 'porcelain-dish';
        if (isMeasurableByCaliper && arch === 'vernier-caliper') {
          const rawWidthMm =
            draggedAsset.geometry.dimensions?.widthOrDiameter?.value ??
            draggedAsset.geometry.boundingBoxM.width * 1000;
          const widthMm = Number(
            THREE.MathUtils.clamp(rawWidthMm, 1, 150).toFixed(2),
          );
          const localCenterX = -0.09 + widthMm * 0.0005;
          const localCenterZ = 0.028;
          const jawWorldX = Number(
            (
              ox +
              localCenterX * Math.cos(rotY) +
              localCenterZ * Math.sin(rotY)
            ).toFixed(3),
          );
          const jawWorldZ = Number(
            (
              oz -
              localCenterX * Math.sin(rotY) +
              localCenterZ * Math.cos(rotY)
            ).toFixed(3),
          );
          const distToJaws = Math.hypot(worldX - jawWorldX, worldZ - jawWorldZ);
          const distToCaliper = Math.hypot(worldX - ox, worldZ - oz);
          if (distToJaws < 0.125 || distToCaliper < 0.135) {
            const mainMm = Math.floor(widthMm + 1e-6);
            const vernierMm = Math.max(0, Number((widthMm - mainMm).toFixed(2)));
            return {
              pos: [jawWorldX, 0.002, jawWorldZ],
              targetInstanceId: other.instanceId,
              slot: 'caliper-jaws',
              hint: translate(langRef.current, 'vp.d.caliperMeasure', { d: formatLocalizedNumber(widthMm, 2, langRef.current), main: String(mainMm), vern: formatLocalizedNumber(vernierMm, 2, langRef.current) }),
              snapRingPos: [jawWorldX, 0.004, jawWorldZ],
            };
          }
        }

        // 5B. Reverse Vernier Caliper Docking — Kéo trực tiếp Thước cặp du xích đến vật mẫu để hàm kẹp tự động ôm khít và đọc số đo!
        const isOtherMeasurableByCaliper =
          otherAsset.kind === 'specimen' ||
          arch === 'calibration-weight' ||
          arch === 'solid-cylinder' ||
          arch === 'solid-sphere' ||
          arch === 'solid-block' ||
          arch === 'hollow-cylinder' ||
          arch === 'graduated-cylinder' ||
          arch === 'beaker-250' ||
          arch === 'erlenmeyer-flask' ||
          arch === 'porcelain-dish';
        if (draggedArch === 'vernier-caliper' && isOtherMeasurableByCaliper) {
          const rawWidthMm =
            otherAsset.geometry.dimensions?.widthOrDiameter?.value ??
            otherAsset.geometry.boundingBoxM.width * 1000;
          const widthMm = Number(
            THREE.MathUtils.clamp(rawWidthMm, 1, 150).toFixed(2),
          );
          const calRotY = draggedInst.transform.rotationRad[1] ?? 0;
          const localCenterX = -0.09 + widthMm * 0.0005;
          const localCenterZ = 0.028;
          // Position caliper so its jaw gap center lands right at the target object's (ox, oz)
          const desiredCalX = Number(
            (
              ox -
              (localCenterX * Math.cos(calRotY) +
                localCenterZ * Math.sin(calRotY))
            ).toFixed(3),
          );
          const desiredCalZ = Number(
            (
              oz -
              (-localCenterX * Math.sin(calRotY) +
                localCenterZ * Math.cos(calRotY))
            ).toFixed(3),
          );
          const distToTarget = Math.hypot(worldX - ox, worldZ - oz);
          const distToDesired = Math.hypot(
            worldX - desiredCalX,
            worldZ - desiredCalZ,
          );
          if (distToTarget < 0.135 || distToDesired < 0.135) {
            const mainMm = Math.floor(widthMm + 1e-6);
            const vernierMm = Math.max(0, Number((widthMm - mainMm).toFixed(2)));
            return {
              pos: [desiredCalX, 0, desiredCalZ],
              targetInstanceId: other.instanceId,
              slot: 'caliper-jaws',
              hint: translate(langRef.current, 'vp.d.caliperReverse', { name: other.customLabel || otherAsset.name[langRef.current], d: formatLocalizedNumber(widthMm, 2, langRef.current), main: String(mainMm), vern: formatLocalizedNumber(vernierMm, 2, langRef.current) }),
              snapRingPos: [ox, 0.004, oz],
            };
          }
        }

        // Incompatible Caliper Jaws Rejection (ASM-04, ASM-16 & ASM-22)
        if (
          !isMeasurableByCaliper &&
          arch === 'vernier-caliper' &&
          (draggedArch === 'optical-bench' ||
            draggedArch === 'optical-power-supply' ||
            draggedArch === 'retort-stand' ||
            draggedArch === 'water-dispenser')
        ) {
          const distToCaliper = Math.hypot(worldX - ox, worldZ - oz);
          if (distToCaliper < 0.135) {
            return {
              pos: [worldX, 0, worldZ],
              targetInstanceId: null,
              slot: 'bench',
              hint: translate(langRef.current, 'vp.d.caliperReject', { name: draggedInst.customLabel || draggedAsset.name[langRef.current] }),
              snapRingPos: null,
            };
          }
        }
        // 5D. Optical Bench Rail Docking ('optical-bench-rail') — Kéo Đèn (1), Vật sáng chữ F (2), Thấu kính (3), Màn chắn (4) trượt đồng trục trên Giá quang học (5)
        const isOpticalRider =
          draggedArch === 'optical-lamp' ||
          draggedArch === 'frosted-f-object' ||
          draggedArch === 'optical-lens' ||
          draggedArch === 'optical-screen';
        if (isOpticalRider && arch === 'optical-bench') {
          const dzToBench = Math.abs(worldZ - oz);
          const dxFromBenchCenter = worldX - ox;
          if (dzToBench < 0.14 && Math.abs(dxFromBenchCenter) <= 0.45) {
            let clampedRailOffsetM = THREE.MathUtils.clamp(
              dxFromBenchCenter,
              -0.42,
              0.42,
            );
            // Snap optical-lens cleanly to O = 0.0 cm when near the center mark
            if (
              draggedArch === 'optical-lens' &&
              Math.abs(clampedRailOffsetM) < 0.025
            ) {
              clampedRailOffsetM = 0;
            } else {
              // Snap to 0.5 cm (0.005 m) ruler ticks for crisp textbook readings
              clampedRailOffsetM =
                Math.round(clampedRailOffsetM * 200) / 200;
            }

            // Prevent riders on the same optical bench rail from overlapping
            const otherRiders = instancesRef.current.filter(
              (item) =>
                item.visible &&
                item.instanceId !== draggedInst.instanceId &&
                item.instanceState.attachedToInstanceId === other.instanceId &&
                item.instanceState.attachmentSlot === 'optical-bench-rail',
            );
            for (const rItem of otherRiders) {
              const rx = rItem.transform.positionM[0] - ox;
              if (Math.abs(clampedRailOffsetM - rx) < 0.052) {
                clampedRailOffsetM = THREE.MathUtils.clamp(
                  clampedRailOffsetM >= rx ? rx + 0.055 : rx - 0.055,
                  -0.42,
                  0.42,
                );
              }
            }

            const dockX = Number((ox + clampedRailOffsetM).toFixed(3));
            const railCm = Number((clampedRailOffsetM * 100).toFixed(1));
            const roleHint =
              draggedArch === 'optical-lens'
                ? translate(langRef.current, 'vp.d.railLens', { x: formatLocalizedNumber(railCm, 1, langRef.current) })
                : draggedArch === 'frosted-f-object'
                  ? translate(langRef.current, 'vp.d.railF', { x: formatLocalizedNumber(railCm, 1, langRef.current), d: formatLocalizedNumber(Math.abs(railCm), 1, langRef.current) })
                  : draggedArch === 'optical-screen'
                    ? translate(langRef.current, 'vp.d.railScreen', { l: formatLocalizedNumber(Math.abs(railCm), 1, langRef.current) })
                    : translate(langRef.current, 'vp.d.railLamp', { x: formatLocalizedNumber(railCm, 1, langRef.current) });

            return {
              pos: [dockX, 0, oz],
              targetInstanceId: other.instanceId,
              slot: 'optical-bench-rail',
              hint: roleHint,
              snapRingPos: [dockX, 0.028, oz],
            };
          }
        }

        // Incompatible Optical Bench Rejection (ASM-04 & ASM-22)
        if (!isOpticalRider && arch === 'optical-bench') {
          const dzToBench = Math.abs(worldZ - oz);
          const dxFromBenchCenter = worldX - ox;
          if (dzToBench < 0.14 && Math.abs(dxFromBenchCenter) <= 0.45) {
            return {
              pos: [worldX, 0, worldZ],
              targetInstanceId: null,
              slot: 'bench',
              hint: translate(langRef.current, 'vp.d.railReject', { name: draggedInst.customLabel || draggedAsset.name[langRef.current] }),
              snapRingPos: null,
            };
          }
        }
      }

      // 5C. KHU TRƯNG BÀY 1 TẦNG NÂNG CAO (Kệ kính cường lực gọn 1.38m × cao 0.32m × sâu mỏng 7.6cm sát mép sau bàn: Z <= -0.25, |X| <= 0.69)
      // Đặt thiết bị lên Tầng 1 nâng cao (0.138m) thoáng rộng cho các dụng cụ cao
      const targetTierY = 0.138;
      let rayLocalYAtShelf = preservedLocalY;
      let rayXAtShelf = worldX;
      if (Math.abs(raycaster.ray.direction.z) > 1e-4) {
        const tShelf = (-0.45 - raycaster.ray.origin.z) / raycaster.ray.direction.z;
        if (tShelf > 0) {
          rayLocalYAtShelf =
            raycaster.ray.origin.y +
            tShelf * raycaster.ray.direction.y -
            BENCH_SURFACE_Y;
          rayXAtShelf =
            raycaster.ray.origin.x + tShelf * raycaster.ray.direction.x;
        }
      }
      const isAimingAtShelf =
        (worldZ <= -0.36 && Math.abs(worldX) <= 0.69) ||
        (rayLocalYAtShelf >= 0.05 &&
          rayLocalYAtShelf <= 0.35 &&
          Math.abs(rayXAtShelf) <= 0.68 &&
          worldZ <= -0.22);

      if (isAimingAtShelf) {
        const candidateX = Math.abs(rayXAtShelf) <= 0.66 ? rayXAtShelf : worldX;
        let shelfX = THREE.MathUtils.clamp(candidateX, -0.62, 0.62);

        // Vòng 73 (D-3): snap vào lưới đóng băng qua nearestFreeShelfSlot
        // (tầng 2 chỉ mở khi hàng 1 đủ 8/8); 2 tầng đầy → đáp bàn + hint.
        const occupied = new Set<string>();
        for (const sItem of instancesRef.current) {
          if (!sItem.visible || sItem.instanceId === draggedInst.instanceId || sItem.instanceState.attachmentSlot !== 'shelf') continue;
          occupied.add(shelfSlotKey(sItem.instanceState.shelfTier === 2 ? 2 : 1, sItem.instanceState.shelfSlotX ?? sItem.transform.positionM[0]));
        }
        const shelfSlot = nearestFreeShelfSlot(occupied, shelfX);
        if (!shelfSlot) {
          const [benchX, benchZ] = clampToBench({
            positionM: [worldX, 0, worldZ],
            bboxM: draggedAsset.geometry.boundingBoxM,
            rotationRadY: draggedInst.transform.rotationRad[1] ?? 0,
          });
          return {
            pos: [benchX, 0, benchZ],
            targetInstanceId: null,
            slot: 'bench',
            hint: translate(langRef.current, 'vp.d.shelfFull', { name: draggedInst.customLabel || draggedAsset.name[langRef.current] }),
            snapRingPos: [benchX, 0.002, benchZ],
          };
        }
        const tierY = shelfSlot.tier === 2 ? SHELF_TIER2_Y_M : targetTierY;
        return {
          pos: [shelfSlot.slotX, tierY, -0.45],
          targetInstanceId: null,
          slot: 'shelf',
          hint: translate(langRef.current, 'vp.d.toShelf', { name: draggedInst.customLabel || draggedAsset.name[langRef.current] }),
          snapRingPos: [shelfSlot.slotX, tierY + 0.002, -0.45],
        };
      }

      // Vòng 14 (2a) + Vòng 23 (Q5B): Snap "đặt lên lưới tản nhiệt" — sau kệ
      // trưng bày, trước bench fallback (mục 6). BKR/FLK (Vòng 14) +
      // đĩa sứ/ống đong (Vòng 23) lên lưới GRD (predicate pure
      // computeGauzeSnapTarget, xem gauzeSnap.ts); kit DST KHÔNG snap (đã
      // có lưới tích hợp trong builder); không xung đột với kệ vì kệ nhắm
      // worldZ ≤ −0.36 còn lưới ở trên bàn.
      {
        const gauzeInst = instancesRef.current.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
              'wire-gauze',
        );
        if (gauzeInst) {
          const snap = computeGauzeSnapTarget({
            draggedArchetype: draggedArch,
            draggedPosM: [worldX, 0, worldZ],
            gauzeArchetype: 'wire-gauze',
            gauzePosM: gauzeInst.transform.positionM,
            gauzeVisible: gauzeInst.visible,
            gauzeAttachmentSlot: gauzeInst.instanceState.attachmentSlot,
          });
          if (snap) {
            return {
              pos: snap.pos,
              targetInstanceId: gauzeInst.instanceId,
              slot: 'on-gauze',
              hint: translate(langRef.current, 'vp.d.onGauze', {
                name: draggedInst.customLabel || draggedAsset.name[langRef.current],
              }),
              snapRingPos: snap.snapRingPos,
            };
          }
        }
      }

      // 6. Height-Aware Physical Bench Collision Resolution
      // Nếu vật thể đã được nâng cao bằng mũi tên ▲ vượt qua chiều cao vật khác thì cho phép di chuyển tự do phía trên miệng bình!
      // Vòng 9 (1): kẹp theo MÉP bbox vật đang kéo (đã xoay), không chỉ tâm.
      const [resolvedX0, resolvedZ0] = clampToBench({
        positionM: [worldX, 0, worldZ],
        bboxM: draggedAsset.geometry.boundingBoxM,
        rotationRadY: draggedInst.transform.rotationRad[1] ?? 0,
      });
      let resolvedX = resolvedX0;
      let resolvedZ = resolvedZ0;
      const draggedRadius =
        Math.max(
          draggedAsset.geometry.boundingBoxM.width,
          draggedAsset.geometry.boundingBoxM.depth,
        ) * 0.46;
      const draggedH = draggedAsset.geometry.boundingBoxM.height ?? 0.14;

      for (let pass = 0; pass < 2; pass++) {
        for (const other of instancesRef.current) {
          if (
            other.instanceId === draggedInst.instanceId ||
            !other.visible ||
            other.instanceState.attachedToInstanceId ||
            other.instanceState.attachmentSlot === 'shelf'
          ) {
            continue;
          }
          const otherAsset = assetsMapRef.current.get(other.assetId);
          if (!otherAsset) continue;
          const otherLocalY = other.transform.positionM[1] ?? 0;
          const otherH = otherAsset.geometry.boundingBoxM.height ?? 0.14;

          // Skip 2D repulsion if one object is vertically above the other
          const verticallySeparated =
            preservedLocalY >= otherLocalY + otherH - 0.018 ||
            otherLocalY >= preservedLocalY + draggedH - 0.018;
          if (verticallySeparated) continue;

          const otherRadius =
            Math.max(
              otherAsset.geometry.boundingBoxM.width,
              otherAsset.geometry.boundingBoxM.depth,
            ) * 0.46;
          const minSep = draggedRadius + otherRadius + 0.008;
          const dx = resolvedX - other.transform.positionM[0];
          const dz = resolvedZ - other.transform.positionM[2];
          const dist = Math.hypot(dx, dz);
          if (dist < minSep) {
            const nx = dist > 0.0001 ? dx / dist : 1;
            const nz = dist > 0.0001 ? dz / dist : 0;
            resolvedX = other.transform.positionM[0] + nx * minSep;
            resolvedZ = other.transform.positionM[2] + nz * minSep;
            // Vòng 9 (1): đẩy tách va chạm xong vẫn phải kẹp lại theo MÉP bbox.
            [resolvedX, resolvedZ] = clampToBench({
              positionM: [resolvedX, 0, resolvedZ],
              bboxM: draggedAsset.geometry.boundingBoxM,
              rotationRadY: draggedInst.transform.rotationRad[1] ?? 0,
            });
          }
        }
      }

      // Vòng 75: tâm máng kẹp X ∈ [−0,60, +0,60] m (máng dài 1,0 m phải
      // nằm gọn trên bàn; clampToBench theo bbox cho ±0,65 — kẹp thêm).
      if (draggedArch === 'inclined-track') {
        resolvedX = Math.max(-0.6, Math.min(0.6, resolvedX));
      }

      return {
        pos: [resolvedX, preservedLocalY, resolvedZ],
        targetInstanceId: null,
        slot: 'bench',
        hint:
          vesselZoneHint ??
          (draggedInst.instanceState.attachmentSlot === 'shelf'
            ? translate(langRef.current, 'vp.d.fromShelf', { name: draggedInst.customLabel || draggedAsset.name[langRef.current] })
            : null),
        snapRingPos: vesselZoneSnapRing,
      };
    }

    // Track active touch/mouse pointers for 6px tap-vs-drag disambiguation and 2-finger pinch-zoom safety
    const activePointerIds = new Set<number>();
    let pendingGrab: {
      instanceId: string;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      grabOffsetX: number;
      grabOffsetZ: number;
      opticalLensSlotId?: OpticalLensSpec['id'];
      opticalInteractiveAction?: string;
      /** Vòng 61 (tap-3D): rocker laser nào được bấm (0/1/2) — chuột và tay dùng chung applyOpticalAction. */
      opticalLaserBeamIndex?: number;
      /** Đợt A1: bộ phận điều khiển trực tiếp Bài 15/17 tại điểm chạm. */
      coreDirectAction?: CoreDirectAction;
      coreDirectEmittedSteps?: number;
      /** Đợt A2: di chuyển tối đa trong cử chỉ — phân biệt tap thật
       *  với kéo dở dang/kéo ngược chưa đủ bước khi thả tay. */
      coreDirectMaxMovePx?: number;
    } | null = null;
    // Đợt A2: hover sáng bộ phận điều khiển trực tiếp (đặc tả §3 đòi
    // phản hồi hover thấy được, không chỉ đổi cursor). Lưu emissive
    // gốc để khôi phục đúng khi rời bộ phận.
    let hoveredCoreDirectMesh: {
      mesh: THREE.Mesh; emissiveHex: number; emissiveIntensity: number;
    } | null = null;
    const setCoreDirectHover = (mesh: THREE.Mesh | null) => {
      if (hoveredCoreDirectMesh?.mesh === mesh) return;
      if (hoveredCoreDirectMesh) {
        const m = hoveredCoreDirectMesh.mesh.material;
        if (m instanceof THREE.MeshStandardMaterial) {
          m.emissive.setHex(hoveredCoreDirectMesh.emissiveHex);
          m.emissiveIntensity = hoveredCoreDirectMesh.emissiveIntensity;
        }
        hoveredCoreDirectMesh = null;
      }
      if (mesh && mesh.material instanceof THREE.MeshStandardMaterial) {
        hoveredCoreDirectMesh = {
          mesh,
          emissiveHex: mesh.material.emissive.getHex(),
          emissiveIntensity: mesh.material.emissiveIntensity,
        };
        mesh.material.emissive.setHex(0xf59e0b);
        mesh.material.emissiveIntensity = 0.65;
      }
      requestRender();
    };
    let emptyTapStart: {
      pointerId: number;
      startClientX: number;
      startClientY: number;
    } | null = null;

    const cancelActiveOrPendingDrag = () => {
      pendingGrab = null;
      const tcDrag = tinkercadDragRef.current;
      if (tcDrag.mode) {
        tcDrag.mode = null;
        tcDrag.instanceId = null;
        tcDrag.pointerId = null;
        tcDrag.targetTiltRad = 0;
        orbit.enabled = true;
        renderer.domElement.style.cursor = 'default';
        setActiveDockHint(null);
        if (pouringStreamRef.current) pouringStreamRef.current.visible = false;
        requestRender();
      }
      const ds = dragStateRef.current;
      if (ds.isDragging) {
        ds.isDragging = false;
        ds.instanceId = null;
        setBeamGroupDimmed(neuralSynapseBeamGroupRef.current, false);
        orbit.enabled = true;
        renderer.domElement.style.cursor = 'default';
        setActiveDockHint(null);
        if (snapTargetRingRef.current) snapTargetRingRef.current.visible = false;
        if (pouringStreamRef.current) pouringStreamRef.current.visible = false;
        requestRender();
      }
    };

    /**
     * Bộ lọc Raycast chính xác: Chỉ nhận diện khi con trỏ chạm đúng vào hình thể 3D thực của dụng cụ.
     * Loại bỏ hoàn toàn bóng đổ tiếp xúc phẳng trên bàn (contact_shadow), điểm neo phụ trợ và các chùm tia sáng,
     * ngăn chặn triệt để lỗi vô tình chạm/cầm nhầm thiết bị khi nhấp chuột vào khoảng trống mặt bàn.
     */
    const isRealEquipmentMesh = (obj: THREE.Object3D): boolean => {
      if (!obj.visible) return false;
      if (obj.name === 'contact_shadow' || obj.name.includes('shadow')) return false;
      if (obj.name === 'measurement_anchor' || obj.name.includes('anchor')) return false;
      if (
        obj.name.includes('laser_beams') ||
        obj.name.includes('optical_ray') ||
        obj.name.includes('photon') ||
        (obj.name.includes('beam') && !obj.name.includes('knob')) ||
        obj.name === 'lamp_light_cone'
      ) {
        return false;
      }
      if (obj.userData?.isRaycastIgnore) return false;
      if (obj instanceof THREE.Mesh) {
        if (
          obj.geometry instanceof THREE.PlaneGeometry &&
          Math.abs(obj.rotation.x) > 1.0 &&
          Math.abs(obj.position.y) < 0.005
        ) {
          return false;
        }
        return true;
      }
      return false;
    };

    let lastLeftClickTime = 0;
    let lastLeftClickPos = { x: 0, y: 0 };
    let lastRightClickTime = 0;
    let lastRightClickPos = { x: 0, y: 0 };

    const resetSimulationToDefaultView = () => {
      const now = performance.now();
      if (now - lastResetTime < 280) return;
      lastResetTime = now;

      labSoundEngine.play('camera-zoom', 0.85);
      setIsTopViewActive(false);

      // 1. Tính toán góc nhìn mặc định toàn bàn chuẩn xác theo aspect ratio
      const aspect = camera && camera.aspect > 0.1 ? camera.aspect : 1.55;
      const tanHalfVFov = Math.tan(THREE.MathUtils.degToRad(21)); // fov = 42 deg
      const tanHalfHFov = tanHalfVFov * Math.max(0.65, aspect);
      const dist = THREE.MathUtils.clamp(1.26 / tanHalfHFov + 0.34, 1.85, 3.35);

      cameraGoalPosRef.current = new THREE.Vector3(
        0.0,
        BENCH_SURFACE_Y + 0.08 + dist * 0.4,
        -0.02 + dist * 0.915,
      );
      cameraGoalTargetRef.current = new THREE.Vector3(0.0, BENCH_SURFACE_Y + 0.08, -0.02);

      // 2. Bỏ chọn thiết bị và đóng mọi menu/bảng điều khiển đang mở
      selectedInstanceIdRef.current = null;
      onSelectInstanceRef.current(null);
      setViewportContextMenu(null);
      transformControls.detach();
      emptyTapStart = null;
      cancelActiveOrPendingDrag();

      onNotifyRef.current(
        translate(langRef.current, 'vp.n.resetViewDone'),
        'info',
      );
      requestRender();
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (viewModeRef.current === 'single-asset') return;
      activePointerIds.add(e.pointerId);

      // Nếu có từ 2 ngón tay chạm trở lên (pinch-zoom / 2-finger pan), hủy kéo vật thể và nhường hoàn toàn cho OrbitControls
      if (activePointerIds.size > 1) {
        emptyTapStart = null;
        cancelActiveOrPendingDrag();
        return;
      }

      // 🎯 Xử lý Double Click chuột trái (button 0) hoặc chuột phải (button 2) đưa về Mặc định toàn bàn
      const now = performance.now();
      if (e.button === 0) {
        const distLeft = Math.hypot(e.clientX - lastLeftClickPos.x, e.clientY - lastLeftClickPos.y);
        if (now - lastLeftClickTime < 420 && distLeft < 28) {
          lastLeftClickTime = 0;
          resetSimulationToDefaultView();
          return;
        }
        lastLeftClickTime = now;
        lastLeftClickPos = { x: e.clientX, y: e.clientY };
      } else if (e.button === 2) {
        const distRight = Math.hypot(e.clientX - lastRightClickPos.x, e.clientY - lastRightClickPos.y);
        if (now - lastRightClickTime < 420 && distRight < 28) {
          lastRightClickTime = 0;
          resetSimulationToDefaultView();
          return;
        }
        lastRightClickTime = now;
        lastRightClickPos = { x: e.clientX, y: e.clientY };
        return;
      } else {
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouseNdc, camera);

      // 0. PRIORITY CHECK: Epistemic Variable Tags Click / Fusion
      if (epistemicHologramRenderer.handlePointerRaycast(raycaster)) {
        return;
      }

      // 1. PRIORITY CHECK: Raycast against Tinkercad 3D Gizmo handles
      // ('elevate-y' top arrow, 'tilt-pour' vertical ring arrow handles, 'rotate-y' horizontal table ring arrow handles)
      const gizmoGrp = tinkercadGizmoRef.current;
      const selId = selectedInstanceIdRef.current;
      if (gizmoGrp && gizmoGrp.visible && selId) {
        const gizmoHits = raycaster.intersectObject(gizmoGrp, true);
        const handleHit = gizmoHits.find(
          (h) =>
            isObjectEffectivelyVisible(h.object, gizmoGrp) &&
            Boolean(h.object.userData?.tinkercadHandle),
        );
        if (handleHit) {
          const handleType = handleHit.object.userData.tinkercadHandle as
            | 'elevate-y'
            | 'tilt-pour'
            | 'rotate-y';
          const selObj = instanceObjectsRef.current.get(selId);
          const selInst = instancesRef.current.find(
            (i) => i.instanceId === selId,
          );
          const selAsset = selInst
            ? assetsMapRef.current.get(selInst.assetId)
            : undefined;

          if (selObj && selInst && selAsset) {
            const arch = selAsset.geometry.proceduralArchetype;
            const customMod = htmlEquipmentModuleRegistry.getModule(selAsset.assetId);
            const isLiquidVessel =
              (arch === 'graduated-cylinder' ||
                arch === 'beaker-250' ||
                arch === 'overflow-can' ||
                arch === 'erlenmeyer-flask' ||
                arch === 'porcelain-dish' ||
                arch === 'distillation-flask') &&
              Boolean(customMod ? customMod.moduleControls.canHoldLiquid !== false : true);

            // TUYỆT ĐỐI KHÔNG kích hoạt tilt-pour cho bất kỳ thiết bị cơ học/quang học nào không phải bình chứa chất lỏng!
            if (handleType === 'tilt-pour' && !isLiquidVessel) {
              return;
            }

            emptyTapStart = null;
            pendingGrab = null;
            orbit.enabled = false;
            setHoveredEquipment(null);
            labSoundEngine.play('grab-pickup', 0.85);

            const curLocalY = THREE.MathUtils.clamp(
              selObj.position.y - BENCH_SURFACE_Y,
              0,
              0.38,
            );

            // Double-click on the vertical arrow resets object back down to workbench surface (0.00 m)
            const nowMs = performance.now();
            if (
              handleType === 'elevate-y' &&
              nowMs - tinkercadDragRef.current.lastTapElevateMs < 360
            ) {
              tinkercadDragRef.current.lastTapElevateMs = 0;
              selObj.position.y = BENCH_SURFACE_Y;
              labSoundEngine.play('dock-hover-snap', 0.85);
              onUpdateTransformRef.current(
                selId,
                [
                  Number(selObj.position.x.toFixed(3)),
                  0,
                  Number(selObj.position.z.toFixed(3)),
                ],
                [
                  Number(selObj.rotation.x.toFixed(3)),
                  Number(selObj.rotation.y.toFixed(3)),
                  0,
                ],
              );
              // Vá lỗ P0-2: đã đặt xuống bàn → xóa exempt nâng gizmo.
              onInstanceElevatedRef.current?.(selId, 0);
              orbit.enabled = true;
              setActiveDockHint(translate(langRef.current, 'vp.n.dockDropFlat'));
              window.setTimeout(() => setActiveDockHint(null), 1300);
              requestRender();
              return;
            }
            if (handleType === 'elevate-y') {
              tinkercadDragRef.current.lastTapElevateMs = nowMs;
            }

            const srcCap =
              selAsset.geometry.proceduralArchetype === 'overflow-can'
                ? 210
                : selAsset.scientificProperties.capacity?.value ?? 100;
            const knownCurMl = knownLiquidMl(selInst.instanceState);
            const curMl = knownCurMl ?? 0;

            tinkercadDragRef.current = {
              mode: handleType,
              instanceId: selId,
              pointerId: e.pointerId,
              startClientX: e.clientX,
              startClientY: e.clientY,
              startLocalY: curLocalY,
              targetLocalY: curLocalY,
              targetTiltRad: 0,
              startYawRad: selObj.rotation.y,
              targetYawRad: selObj.rotation.y,
              liveSourceMl: curMl,
              initialSourceMl: curMl,
              activeTargetId: null,
              liveTargetMl: 0,
              initialTargetMl: 0,
              pouredTotalMl: 0,
              spilledTotalMl: 0,
              sourceUnknown: knownCurMl === null,
              targetLedgerMl: {},
              lastTapElevateMs: tinkercadDragRef.current.lastTapElevateMs,
              lastObjectTapMs: tinkercadDragRef.current.lastObjectTapMs,
              lastTappedInstanceId: tinkercadDragRef.current.lastTappedInstanceId,
            };

            renderer.domElement.style.cursor =
              handleType === 'elevate-y' ? 'ns-resize' : 'grabbing';
            setActiveDockHint(
              handleType === 'elevate-y'
                ? translate(langRef.current, 'vp.d.elevate', { h: formatLocalizedNumber(curLocalY * 100, 1, langRef.current) })
                : handleType === 'rotate-y'
                  ? translate(langRef.current, 'vp.d.rotateFlat')
                  : translate(langRef.current, 'vp.d.rotateTilt'),
            );
            requestRender();
            return;
          }
        }
      }

      // 1B. PRIORITY CHECK: Nhấp trực tiếp vào Cổng chuyển không gian ("Kho chứa") -> Mở danh sách tạm thời
      const portalGrp = transporterPortalRef.current;
      if (portalGrp && portalGrp.visible) {
        const portalHits = raycaster.intersectObject(portalGrp, true);
        if (portalHits.length > 0) {
          emptyTapStart = null;
          pendingGrab = null;
          orbit.enabled = false;
          setTimeout(() => {
            orbit.enabled = true;
          }, 120);

          labSoundEngine.play('ui-toggle', 0.85);
          portalGrp.userData.warpPulse = 0.8;
          setIsWarehouseModalOpen(true);
          requestRender();
          return;
        }
      }

      const pickables: THREE.Object3D[] = [];
      instanceObjectsRef.current.forEach((group, instId) => {
        const inst = instancesRef.current.find((i) => i.instanceId === instId);
        if (inst && inst.visible && !inst.locked) {
          pickables.push(group);
        }
      });

      const hits = raycaster.intersectObjects(pickables, true);
      const validHits = hits.filter((h) => isRealEquipmentMesh(h.object));
      if (validHits.length > 0) {
        emptyTapStart = null;

        // KIỂM TRA NHẤP TRỰC TIẾP VÀO NÚT TARE 3D TRÊN MẶT CÂN ĐIỆN TỬ
        const tareHit = validHits.find(
          (h) =>
            h.object.visible &&
            (h.object.userData?.isTareButton || h.object.name === 'tare_button_3d'),
        );
        if (tareHit && onQuickLabActionRef.current) {
          let currTare: THREE.Object3D | null = tareHit.object;
          let tareBalanceId: string | null = null;
          while (currTare) {
            if (currTare.userData?.instanceId) {
              tareBalanceId = currTare.userData.instanceId;
              break;
            }
            currTare = currTare.parent;
          }
          if (tareBalanceId) {
            pendingGrab = null;
            const btnObj = tareHit.object;
            const initZ = btnObj.position.z;
            btnObj.position.z = initZ - 0.0015;
            setTimeout(() => {
              btnObj.position.z = initZ;
              requestRender();
            }, 120);
            onQuickLabActionRef.current('tare-balance', tareBalanceId);
            labSoundEngine.play('scale-tare');
            requestRender();
            return;
          }
        }

        // Vòng 68: KIỂM TRA NHẤP TRỰC TIẾP VÀO NÚT NGUỒN 3D TRÊN MẶT CÂN
        // (cạnh tareHit, cùng mẫu truy instanceId qua chuỗi parent).
        const powerHit = validHits.find(
          (h) =>
            h.object.visible &&
            (h.object.userData?.isPowerButton || h.object.name === 'power_button_3d'),
        );
        if (powerHit) {
          let currPower: THREE.Object3D | null = powerHit.object;
          let powerBalanceId: string | null = null;
          while (currPower) {
            if (currPower.userData?.instanceId) {
              powerBalanceId = currPower.userData.instanceId;
              break;
            }
            currPower = currPower.parent;
          }
          const powerInst = powerBalanceId
            ? instancesRef.current.find((i) => i.instanceId === powerBalanceId)
            : undefined;
          if (powerInst) {
            pendingGrab = null;
            toggleBalancePower(powerInst);
            requestRender();
            return;
          }
        }

        // Vòng 75: nhấp chuột vào chốt thả bi / nút reset cổng B (cùng
        // đường tap tay — photogateRelease/photogateReset).
        const photogateHit = validHits.find(
          (h) =>
            h.object.visible &&
            (h.object.name === 'release_pin' || h.object.name === 'reset_button'),
        );
        if (photogateHit) {
          let currPg: THREE.Object3D | null = photogateHit.object;
          let pgInstId: string | null = null;
          while (currPg) {
            if (currPg.userData?.instanceId) {
              pgInstId = currPg.userData.instanceId;
              break;
            }
            currPg = currPg.parent;
          }
          if (pgInstId) {
            pendingGrab = null;
            if (photogateHit.object.name === 'release_pin') {
              photogateRelease(pgInstId);
            } else {
              const gateInst = instancesRef.current.find(
                (i) => i.instanceId === pgInstId,
              );
              const trackId = gateInst?.instanceState.attachedToInstanceId;
              if (trackId) photogateReset(trackId);
            }
            requestRender();
            return;
          }
        }
        let curr: THREE.Object3D | null = validHits[0].object;
        while (curr && !curr.userData?.instanceId) {
          curr = curr.parent;
        }
        const hitInstId = curr?.userData?.instanceId as string | undefined;
        if (hitInstId) {
          const obj = instanceObjectsRef.current.get(hitInstId);
          const hitInst = instancesRef.current.find(
            (i) => i.instanceId === hitInstId,
          );
          const nowMs = performance.now();
          const prevTapMs = tinkercadDragRef.current.lastObjectTapMs;
          const prevTapId = tinkercadDragRef.current.lastTappedInstanceId;
          tinkercadDragRef.current.lastObjectTapMs = nowMs;
          tinkercadDragRef.current.lastTappedInstanceId = hitInstId;

          // ĐỘNG TÁC HẠ NHANH: Nếu đối tượng đang ở trên không, khi nhấp đúp chuột trái (double-click)
          // trực tiếp vào đối tượng thì lập tức hạ nằm sát xuống mặt bàn liền (h = 0.0 cm)!
          const currentAirHeight =
            obj && hitInst?.instanceState.attachmentSlot !== 'shelf'
              ? Math.max(
                  obj.position.y - BENCH_SURFACE_Y,
                  hitInst?.transform.positionM[1] ?? 0,
                )
              : 0;
          if (
            obj &&
            hitInst &&
            prevTapId === hitInstId &&
            nowMs - prevTapMs < 360 &&
            currentAirHeight > 0.003
          ) {
            tinkercadDragRef.current.lastObjectTapMs = 0;
            pendingGrab = null;
            obj.position.y = BENCH_SURFACE_Y;
            obj.rotation.x = 0;
            obj.rotation.z = 0;
            if (tinkercadGizmoRef.current) {
              tinkercadGizmoRef.current.position.y = BENCH_SURFACE_Y;
            }
            labSoundEngine.play('dock-hover-snap', 0.9);
            onUpdateTransformRef.current(
              hitInstId,
              [
                Number(obj.position.x.toFixed(3)),
                0,
                Number(obj.position.z.toFixed(3)),
              ],
              [
                0,
                Number(obj.rotation.y.toFixed(3)),
                0,
              ],
            );
            // Vá lỗ P0-2: hạ nhanh về bàn → xóa exempt nâng phím/gizmo.
            onInstanceElevatedRef.current?.(hitInstId, 0);
            orbit.enabled = true;
            setActiveDockHint(translate(langRef.current, 'vp.n.dockDropDown'));
            window.setTimeout(() => setActiveDockHint(null), 1400);
            updateProjectedOverlays();
            requestRender();
            return;
          }

          if (selectedInstanceIdRef.current !== hitInstId) {
            selectedInstanceIdRef.current = hitInstId;
            onSelectInstanceRef.current(hitInstId);
          }
          // Mặc định mở thanh công cụ 2 dòng gọn gàng dưới đáy khi chọn thiết bị
          setDeviceSheetMode('compact');

          // Vòng 75: bi đang lăn trên máng — từ chối kéo chuột (cùng luật
          // tay ở findNearestHandTarget), không dừng bi giữa lượt.
          if (
            hitInst &&
            hitInst.assetId === 'OL3D-EQP-SPH-0001' &&
            hitInst.instanceState.attachedToInstanceId !== null &&
            instancesRef.current.some(
              (i) =>
                i.instanceId === hitInst.instanceState.attachedToInstanceId &&
                i.instanceState.photogateRunPhase === 'rolling',
            )
          ) {
            pendingGrab = null;
            onNotifyRef.current(
              translate(langRef.current, 'photogate.ballRolling'),
              'warning',
            );
            requestRender();
            return;
          }

          // Detect if the user clicked a specific interactive optical sub-part (e.g. lens slot in wooden box, PSU switch/knob, lamp slit plate, lens tag, banana binding terminal)
          // Duyệt qua TẤT CẢ các đối tượng trong hits để luôn ưu tiên chốt cắm (terminal) và núm xoay (knob)
          let clickedLensSlotId: OpticalLensSpec['id'] | undefined;
          let clickedOpticalAction: string | undefined;
          // Vòng 61 (tap-3D): rocker laser nào được bấm (0/1/2).
          let clickedLaserBeamIndex: number | undefined;
          let clickedTerminal: {
            terminalId: string;
            polarity: 'pos' | 'neg' | null;
            mesh: THREE.Mesh;
            label: string;
            ownerInstanceId: string;
            ownerArchetype: string;
          } | undefined;

          for (const hitItem of hits) {
            let checkNode: THREE.Object3D | null = hitItem.object;
            let termNode: THREE.Object3D | null = null;
            while (checkNode) {
              // Vòng 13 (1c): terminal nhận diện bằng terminalId (không chỉ
              // polarity) để chốt không phân cực (RES/RHE: polarity null)
              // cũng click/kéo được.
              if (!clickedTerminal && checkNode.userData?.interactiveTerminal && (checkNode.userData?.terminalId || checkNode.userData?.terminalPolarity)) {
                termNode = checkNode;
              }
              if (termNode && checkNode.userData?.instanceId) {
                const termInstId = checkNode.userData.instanceId as string;
                const termInst = instancesRef.current.find((i) => i.instanceId === termInstId);
                const termArch = termInst?.assetId
                  ? assetsMapRef.current.get(termInst.assetId)?.geometry.proceduralArchetype ?? ''
                  : '';
                clickedTerminal = {
                  terminalId: (termNode.userData.terminalId as string) || (termNode.userData.terminalPolarity === 'pos' ? 'pos' : 'neg'),
                  polarity: (termNode.userData.terminalPolarity as 'pos' | 'neg' | null) ?? null,
                  mesh: termNode as THREE.Mesh,
                  label: (termNode.userData.terminalLabel as string) || translate(langRef.current, 'vp.w.terminalDefault'),
                  ownerInstanceId: termInstId,
                  ownerArchetype: termArch,
                };
              }
              if (!clickedLensSlotId && checkNode.userData?.opticalLensSlotId) {
                clickedLensSlotId = checkNode.userData.opticalLensSlotId as OpticalLensSpec['id'];
              }
              if (!clickedOpticalAction && checkNode.userData?.opticalInteractiveAction) {
                clickedOpticalAction = checkNode.userData.opticalInteractiveAction as string;
              }
              // Vòng 61 (tap-3D): rocker laser mang laserBeamIndex (0/1/2).
              if (
                clickedLaserBeamIndex === undefined &&
                typeof checkNode.userData?.laserBeamIndex === 'number'
              ) {
                clickedLaserBeamIndex = checkNode.userData.laserBeamIndex as number;
              }
              checkNode = checkNode.parent;
            }
            if (clickedTerminal) break;
          }

          // Đợt A1: chỉ điểm chạm GẦN NHẤT quyết định — vùng bấm trực
          // tiếp trong suốt nằm trước bộ phận thật nên thắng; chạm thân
          // vật (không action) vẫn kéo vật như cũ.
          let clickedCoreDirectAction: CoreDirectAction | undefined;
          {
            // validHits đã loại nhãn in thân/bóng đổ (isRaycastIgnore)
            // nên nhãn dán trước bộ phận không cướp điểm chạm.
            let node: THREE.Object3D | null = validHits[0]?.object ?? null;
            while (node && !clickedCoreDirectAction) {
              if (node.userData?.coreDirectAction) {
                clickedCoreDirectAction = node.userData.coreDirectAction as CoreDirectAction;
              }
              node = node.parent;
            }
          }

          // CHỈ CHẠY CHỐT CẮM VÀ NỐI DÂY ĐIỆN KHI CẢ NGUỒN ĐIỆN VÀ ĐÈN ĐỀU ĐANG CÓ TRÊN BÀN THÍ NGHIỆM
          const psuActiveInst = instancesRef.current.find(
            (i) =>
              i.visible &&
              i.instanceState.attachmentSlot !== 'shelf' &&
              assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
                'optical-power-supply',
          );
          const lampActiveInst = instancesRef.current.find(
            (i) =>
              i.visible &&
              i.instanceState.attachmentSlot !== 'shelf' &&
              assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
                'optical-lamp',
          );
          const hasBothPsuAndLamp = Boolean(psuActiveInst && lampActiveInst);

          // Bổ sung: Khi có cả Nguồn và Đèn trên bàn, nếu nhấp chuột gần cọc cắm của Đèn hoặc Nguồn, tự động nhận diện chốt cắm điện 2 chiều
          if (!clickedTerminal && hitInst && hasBothPsuAndLamp) {
            const hitArch = assetsMapRef.current.get(hitInst.assetId)?.geometry.proceduralArchetype;
            if (hitArch === 'optical-lamp' || hitArch === 'optical-power-supply') {
              const instObj = instanceObjectsRef.current.get(hitInst.instanceId);
              if (instObj) {
                const posTerm = instObj.getObjectByName('terminal_pos');
                const negTerm = instObj.getObjectByName('terminal_neg');
                const pPos = posTerm?.getWorldPosition(new THREE.Vector3());
                const pNeg = negTerm?.getWorldPosition(new THREE.Vector3());
                const hitPt = hits[0]?.point;
                if (pPos && pNeg) {
                  const dRayPos = raycaster.ray.distanceToPoint(pPos);
                  const dRayNeg = raycaster.ray.distanceToPoint(pNeg);
                  const dHitPos = hitPt ? hitPt.distanceTo(pPos) : Infinity;
                  const dHitNeg = hitPt ? hitPt.distanceTo(pNeg) : Infinity;

                  const minPosD = Math.min(dRayPos, dHitPos);
                  const minNegD = Math.min(dRayNeg, dHitNeg);
                  const minD = Math.min(minPosD, minNegD);

                  if (minD < 0.065) {
                    const isPos = minPosD <= minNegD;
                    const termMesh =
                      ((isPos ? posTerm : negTerm) as THREE.Mesh) ||
                      (hits[0].object as THREE.Mesh);
                    clickedTerminal = {
                      terminalId: isPos ? 'pos' : 'neg',
                      polarity: isPos ? 'pos' : 'neg',
                      mesh: termMesh,
                      label: translate(langRef.current, isPos ? 'vp.w.terminalPos' : 'vp.w.terminalNeg'),
                      ownerInstanceId: hitInst.instanceId,
                      ownerArchetype: hitArch,
                    };
                  }
                }
              }
            }
          }

          // Xử lý Click-to-Connect: Khi đang chờ cắm dây mà người dùng nhấp vào chốt đích.
          // Vòng 13 (1c): pending nay THỰC SỰ được set (tap vào chốt mạch chưa
          // nối dây ở pointerup). Cặp đèn↔nguồn giữ hệ boolean cũ; mọi cặp
          // terminal khác tạo dây trong scene.circuitWires.
          if (pendingWireConnectionRef.current) {
            const pw = pendingWireConnectionRef.current;
            // Chạm lại chính chốt nguồn → huỷ chế độ chờ nối.
            if (
              clickedTerminal &&
              clickedTerminal.ownerInstanceId === pw.sourceInstId &&
              clickedTerminal.terminalId === pw.sourceTerminalId
            ) {
              setPendingWireConnection(null);
              pendingWireConnectionRef.current = null;
              requestRender();
              return;
            }
            // Cấm nối vào chính thiết bị đó.
            if (clickedTerminal && clickedTerminal.ownerInstanceId === pw.sourceInstId) {
              notifyInstrumentFeedback(
                translate(langRef.current, 'vp.w.selfWire'),
                'vp.w.selfWire',
                undefined,
                'warning',
              );
              setPendingWireConnection(null);
              pendingWireConnectionRef.current = null;
              requestRender();
              return;
            }
            const isLegacyPair =
              (pw.sourceArch === 'optical-lamp' && clickedTerminal?.ownerArchetype === 'optical-power-supply') ||
              (pw.sourceArch === 'optical-power-supply' && clickedTerminal?.ownerArchetype === 'optical-lamp');
            const isGenericTarget =
              Boolean(clickedTerminal) &&
              clickedTerminal!.ownerInstanceId !== pw.sourceInstId;

            if (isLegacyPair) {
              const lampInst = instancesRef.current.find(
                (i) =>
                  i.visible &&
                  assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
                    'optical-lamp',
              );
              const psuInst = instancesRef.current.find(
                (i) =>
                  i.visible &&
                  assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
                    'optical-power-supply',
              );
              if (lampInst && onUpdateInstanceStateRef.current) {
                const isPos = pw.polarity === 'pos';
                labSoundEngine.play('dock-hover-snap', 1.0);
                // Vòng 14 (1g) bước 3: trạng thái nối đọc từ circuitWires,
                // boolean cũ đã xoá.
                const curPosConnected = lampWireConnected('pos');
                const curNegConnected = lampWireConnected('neg');

                const nextPosConnected = isPos ? true : curPosConnected;
                const nextNegConnected = !isPos ? true : curNegConnected;
                const bothConnected = nextPosConnected && nextNegConnected;

                // Vòng 66 (C2): handler không tự tính sáng/tắt nữa —
                // isLampLit chỉ do reconcile (solveWiredCircuit) ghi;
                // notify chỉ báo đã nối dây, không khẳng định đèn sáng.
                onUpdateInstanceStateRef.current(
                  lampInst.instanceId,
                  {
                    isPoweredOn: true,
                  },
                  translate(langRef.current, 'vp.w.plugDone', {
                    pol: translate(langRef.current, isPos ? 'vp.w.polPos' : 'vp.w.polNeg'),
                    rest: bothConnected
                      ? translate(langRef.current, 'vp.w.closedDone')
                      : translate(langRef.current, 'vp.w.missingTap', { pol: translate(langRef.current, isPos ? 'vp.w.polNeg' : 'vp.w.polPos') }),
                  }),
                );
                // Vòng 14 (1g) bước 3: dây là nguồn sự thật duy nhất.
                plugLampWire(isPos ? 'pos' : 'neg');
                notifyInstrumentFeedback(
                  translate(langRef.current, 'vp.w.wireConnected', { pol: translate(langRef.current, isPos ? 'vp.w.polPos' : 'vp.w.polNeg') }),
                  'vp.w.wireConnected',
                  undefined,
                  'info',
                );
              }
              setPendingWireConnection(null);
              pendingWireConnectionRef.current = null;
              requestRender();
              return;
            }

            if (isGenericTarget && clickedTerminal && onUpdateCircuitWiresRef.current) {
              const target = clickedTerminal;
              const alreadyWired = circuitWiresRef.current.some(
                (w) =>
                  (w.from.instanceId === pw.sourceInstId &&
                    w.from.terminalId === pw.sourceTerminalId &&
                    w.to.instanceId === target.ownerInstanceId &&
                    w.to.terminalId === target.terminalId) ||
                  (w.to.instanceId === pw.sourceInstId &&
                    w.to.terminalId === pw.sourceTerminalId &&
                    w.from.instanceId === target.ownerInstanceId &&
                    w.from.terminalId === target.terminalId),
              );
              if (alreadyWired) {
                notifyInstrumentFeedback(
                  translate(langRef.current, 'vp.w.wireExists'),
                  'vp.w.wireExists',
                  undefined,
                  'info',
                );
              } else {
                const wire: CircuitWire = {
                  id: crypto.randomUUID(),
                  from: { instanceId: pw.sourceInstId, terminalId: pw.sourceTerminalId },
                  to: { instanceId: target.ownerInstanceId, terminalId: target.terminalId },
                  color: wireColorFor(pw.polarity, target.polarity),
                };
                labSoundEngine.play('dock-hover-snap', 1.0);
                onUpdateCircuitWiresRef.current([
                  ...circuitWiresRef.current,
                  wire,
                ]);
                // Vòng 14 (3b): toast ngay nếu dây vừa tạo cắm sai jack.
                warnWrongJackIfAny(wire.from, wire.to);
                notifyInstrumentFeedback(
                  translate(langRef.current, 'vp.w.wireCreated', {
                    from: pw.sourceLabel,
                    to: target.label,
                  }),
                  'vp.w.wireCreated',
                  undefined,
                  'success',
                );
              }
              setPendingWireConnection(null);
              pendingWireConnectionRef.current = null;
              requestRender();
              return;
            }
          }

          if (clickedTerminal) {
            emptyTapStart = null;
            pendingGrab = null;
            orbit.enabled = false;

            const termWorldPos = new THREE.Vector3();
            clickedTerminal.mesh.getWorldPosition(termWorldPos);

            wireDragRef.current = {
              isDragging: true,
              pointerId: e.pointerId,
              sourceInstanceId: clickedTerminal.ownerInstanceId || hitInstId,
              sourceArchetype: clickedTerminal.ownerArchetype || (hitInst?.assetId
                ? assetsMapRef.current.get(hitInst.assetId)?.geometry.proceduralArchetype ?? null
                : null),
              sourceTerminalId: clickedTerminal.terminalId,
              sourcePolarity: clickedTerminal.polarity,
              startWorldPos: termWorldPos.clone(),
              currentWorldPos: termWorldPos.clone(),
              snappedTargetPos: null,
              snappedTargetInstanceId: null,
              snappedTargetTerminalId: null,
              snappedTargetPolarity: null,
            };

            try {
              renderer.domElement.setPointerCapture(e.pointerId);
            } catch {}

            labSoundEngine.play('grab-pickup', 0.85);
            // Vòng 13 (1c): gợi ý kéo dây — cặp đèn↔nguồn giữ text cũ, chốt
            // mạch dùng text chung (cực null thì hiện tên chốt thay cho Đỏ/Đen).
            const isLegacyDragSource =
              clickedTerminal.ownerArchetype === 'optical-lamp' ||
              clickedTerminal.ownerArchetype === 'optical-power-supply';
            const dragPol =
              clickedTerminal.polarity === 'pos'
                ? translate(langRef.current, 'vp.w.polPos')
                : clickedTerminal.polarity === 'neg'
                  ? translate(langRef.current, 'vp.w.polNeg')
                  : clickedTerminal.label;
            setActiveDockHint(
              isLegacyDragSource
                ? translate(langRef.current, 'vp.w.draggingWire', {
                    pol: dragPol,
                    target: translate(langRef.current, clickedTerminal.ownerArchetype === 'optical-lamp' ? 'vp.w.psu12' : 'vp.w.lampDev'),
                  })
                : translate(langRef.current, 'vp.w.draggingWireGeneric', {
                    pol: dragPol,
                  }),
            );
            requestRender();
            return;
          }

          // Chuẩn bị kéo vật thể bám chuột 1:1 trên mặt phẳng tại đúng độ cao hiện tại của vật thể
          if (toolModeRef.current !== 'rotate' && obj) {
            _activeDragPlane.setComponents(0, 1, 0, -obj.position.y);
            if (raycaster.ray.intersectPlane(_activeDragPlane, _dragIntersect)) {
              orbit.enabled = false;
              pendingGrab = {
                instanceId: hitInstId,
                pointerId: e.pointerId,
                startClientX: e.clientX,
                startClientY: e.clientY,
                grabOffsetX: obj.position.x - _dragIntersect.x,
                grabOffsetZ: obj.position.z - _dragIntersect.z,
                opticalLensSlotId: clickedLensSlotId,
                opticalInteractiveAction: clickedOpticalAction,
                opticalLaserBeamIndex: clickedLaserBeamIndex,
                coreDirectAction: clickedCoreDirectAction,
                coreDirectEmittedSteps: 0,
                coreDirectMaxMovePx: 0,
              };
              if (clickedCoreDirectAction) setCoreDirectHover(null);
              // Vòng 62 (§2.2 điểm gắn 1): kéo vật bằng chuột thật → +1
              // (chỉ đếm khi raycast đã xác nhận kéo được vật — D-6;
              // tay kéo vật đi đường handSession, không qua pointerdown này).
              if (isRealMouseEvent(e)) recordMouseIntervention('canvas-drag');
            }
          }
          requestRender();
        }
      } else {
        if (pendingWireConnectionRef.current) {
          setPendingWireConnection(null);
          pendingWireConnectionRef.current = null;
        }
        pendingGrab = null;
        emptyTapStart = {
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
        };
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (viewModeRef.current === 'single-asset') return;

      // 🎯 Chặn mở context menu nếu vừa kích hoạt double-click chuột phải để đưa về Mặc định toàn bàn
      if (performance.now() - lastResetTime < 450) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouseNdc, camera);

      // Kiểm tra nhấp chuột phải vào Cổng chuyển không gian ("Kho chứa") -> Mở danh sách tạm thời
      const portalGrp = transporterPortalRef.current;
      if (portalGrp && portalGrp.visible) {
        const portalHits = raycaster.intersectObject(portalGrp, true);
        if (portalHits.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          labSoundEngine.play('ui-toggle', 0.85);
          portalGrp.userData.warpPulse = 0.8;
          setIsWarehouseModalOpen(true);
          requestRender();
          return;
        }
      }

      const pickables: THREE.Object3D[] = [];
      instanceObjectsRef.current.forEach((group, instId) => {
        const inst = instancesRef.current.find((i) => i.instanceId === instId);
        if (inst && inst.visible) {
          pickables.push(group);
        }
      });

      const hits = raycaster.intersectObjects(pickables, true);
      if (hits.length > 0) {
        let curr: THREE.Object3D | null = hits[0].object;
        while (curr && !curr.userData?.instanceId) {
          curr = curr.parent;
        }
        const hitInstId = curr?.userData?.instanceId as string | undefined;
        const hitInst = hitInstId
          ? instancesRef.current.find((i) => i.instanceId === hitInstId)
          : undefined;
        const hitAsset = hitInst
          ? assetsMapRef.current.get(hitInst.assetId)
          : undefined;

        if (hitInst && hitAsset) {
          e.preventDefault();
          e.stopPropagation();
          selectedInstanceIdRef.current = hitInst.instanceId;
          onSelectInstanceRef.current(hitInst.instanceId);
          labSoundEngine.play('ui-toggle', 0.85);
          setViewportContextMenu({
            instanceId: hitInst.instanceId,
            asset: hitAsset,
            customLabel: hitInst.customLabel,
            x: Math.min(e.clientX, window.innerWidth - 265),
            y: Math.min(e.clientY, window.innerHeight - 230),
          });
        }
      }
    };

    function updateDynamicDraggingWireMesh() {
      const grp = dynamicWireDragGroupRef.current;
      if (!grp) return;
      grp.clear();

      const wd = wireDragRef.current;
      if (!wd.isDragging) return;

      const p0 = wd.startWorldPos;
      const p1 = wd.currentWorldPos;
      const dist = p0.distanceTo(p1);
      const isPos = wd.sourcePolarity === 'pos';

      const WIRE_RADIUS = 0.0024;
      const minWireY = BENCH_SURFACE_Y + WIRE_RADIUS + 0.001;

      // Đường dây chùng tự nhiên trong 3D, tuyệt đối không bị sụt âm xuống mặt bàn gỗ
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const targetSagY = Math.min(p0.y, p1.y) - Math.min(0.035, dist * 0.12);
      mid.y = Math.max(minWireY + 0.004, targetSagY);

      const rawCurve = new THREE.CatmullRomCurve3([p0, mid, p1]);
      const rawPoints = rawCurve.getPoints(24);
      for (const pt of rawPoints) {
        pt.y = Math.max(minWireY, pt.y);
      }
      const clampedCurve = new THREE.CatmullRomCurve3(rawPoints);
      const geo = new THREE.TubeGeometry(clampedCurve, 24, WIRE_RADIUS, 8, false);

      const mat = new THREE.MeshStandardMaterial({
        color: isPos ? 0xef4444 : 0x0f172a,
        roughness: 0.35,
        emissive: wd.snappedTargetPos ? (isPos ? 0xff4d4d : 0x38bdf8) : 0x000000,
        emissiveIntensity: wd.snappedTargetPos ? 0.75 : 0.0,
      });
      const tubeMesh = new THREE.Mesh(geo, mat);
      grp.add(tubeMesh);

      // Cụm đầu chốt cắm bắp chuối bám theo đầu trỏ chuột
      const tipGroup = new THREE.Group();
      tipGroup.position.copy(p1);

      const bootGeo = new THREE.CylinderGeometry(0.0036, 0.0036, 0.016, 12);
      bootGeo.rotateX(Math.PI / 2);
      const bootMat = new THREE.MeshStandardMaterial({
        color: isPos ? 0xef4444 : 0x1e293b,
        roughness: 0.3,
        metalness: 0.2,
      });
      const bootMesh = new THREE.Mesh(bootGeo, bootMat);
      tipGroup.add(bootMesh);

      const pinGeo = new THREE.CylinderGeometry(0.0018, 0.0018, 0.010, 10);
      pinGeo.rotateX(Math.PI / 2);
      const pinMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        metalness: 0.9,
        roughness: 0.2,
      });
      const pinMesh = new THREE.Mesh(pinGeo, pinMat);
      pinMesh.position.z = 0.008;
      tipGroup.add(pinMesh);

      grp.add(tipGroup);
    }

    function clearDynamicDraggingWireMesh() {
      const grp = dynamicWireDragGroupRef.current;
      if (grp) grp.clear();
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (viewModeRef.current === 'single-asset') return;
      if (activePointerIds.size > 1) return;

      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      // 0A. Handle Live 3D Interactive Wire Dragging between Lamp & Power Supply terminals
      if (wireDragRef.current.isDragging && wireDragRef.current.pointerId === e.pointerId) {
        _activeDragPlane.setComponents(0, 1, 0, -wireDragRef.current.startWorldPos.y);
        raycaster.setFromCamera(mouseNdc, camera);
        const hitPlane = raycaster.ray.intersectPlane(_activeDragPlane, _dragIntersect);
        const currPos = hitPlane ? _dragIntersect.clone() : wireDragRef.current.currentWorldPos;

        // Vòng 13 (1c): snap tới terminal gần nhất trong các terminal của MỌI
        // thiết bị khác (không chỉ cặp đèn↔nguồn). Giữ nguyên bán kính snap
        // đã kiểm chứng của OLP: cọc cùng cực < 0,22 m (hoặc hover + tâm
        // < 0,35 m), cọc khác cực < 0,16 m, phải kéo ≥ 0,07 m mới snap.
        let snappedPos: THREE.Vector3 | null = null;
        let snappedPolarity: 'pos' | 'neg' | null = null;
        let snappedTargetInstId: string | null = null;
        let snappedTargetTerminalId: string | null = null;

        const srcPolarity = wireDragRef.current.sourcePolarity;
        const distFromStart = currPos.distanceTo(wireDragRef.current.startWorldPos);
        if (distFromStart >= 0.07) {
          let bestScore = Infinity;
          for (const cand of instancesRef.current) {
            if (cand.instanceId === wireDragRef.current.sourceInstanceId) continue;
            if (!cand.visible || cand.instanceState.attachmentSlot === 'shelf') continue;
            const candObj = instanceObjectsRef.current.get(cand.instanceId);
            if (!candObj) continue;
            const rayHitsTarget = raycaster.intersectObject(candObj, true);
            const isHoveringTarget = rayHitsTarget.length > 0;
            const distCenter = currPos.distanceTo(candObj.position);
            for (const term of collectInstanceTerminals(candObj)) {
              const dist = currPos.distanceTo(term.worldPos);
              const samePol =
                srcPolarity === null ||
                term.polarity === null ||
                term.polarity === srcPolarity;
              const inRange = samePol
                ? dist < 0.22 || (isHoveringTarget && distCenter < 0.35)
                : dist < 0.16;
              if (!inRange) continue;
              // Ưu tiên terminal gần nhất; cùng cực được ưu tiên hơn khác cực.
              const score = dist + (samePol ? 0 : 0.05);
              if (score >= bestScore) continue;
              bestScore = score;
              snappedPos = term.worldPos.clone();
              snappedPolarity = term.polarity;
              snappedTargetInstId = cand.instanceId;
              snappedTargetTerminalId = term.terminalId;
            }
          }
        }

        wireDragRef.current.currentWorldPos = snappedPos ? snappedPos : currPos;
        wireDragRef.current.snappedTargetPos = snappedPos;
        wireDragRef.current.snappedTargetPolarity = snappedPolarity;
        wireDragRef.current.snappedTargetInstanceId = snappedTargetInstId;
        wireDragRef.current.snappedTargetTerminalId = snappedTargetTerminalId;

        updateDynamicDraggingWireMesh();

        if (snappedPos) {
          setActiveDockHint(
            translate(langRef.current, 'vp.w.snapWire', { pol: translate(langRef.current, snappedPolarity === 'pos' ? 'vp.w.polPos' : 'vp.w.polNeg') }),
          );
        } else {
          setActiveDockHint(
            translate(langRef.current, 'vp.w.draggingWireTo', { pol: translate(langRef.current, wireDragRef.current.sourcePolarity === 'pos' ? 'vp.w.polPos' : 'vp.w.polNeg') }),
          );
        }
        requestRender();
        return;
      }

      // 0. Handle active Tinkercad Vertical Elevation ('elevate-y'), Table Yaw ('rotate-y'), or Circular Tilt-Pour ('tilt-pour')
      const tcDrag = tinkercadDragRef.current;
      if (tcDrag.mode && tcDrag.instanceId && tcDrag.pointerId === e.pointerId) {
        if (tcDrag.mode === 'elevate-y') {
          const dyPx = tcDrag.startClientY - e.clientY;
          const metersPerPx = 0.42 / Math.max(240, rect.height);
          const nextLocalY = THREE.MathUtils.clamp(
            tcDrag.startLocalY + dyPx * metersPerPx,
            0,
            0.38,
          );
          tcDrag.targetLocalY = nextLocalY;
          const tcObj = instanceObjectsRef.current.get(tcDrag.instanceId);
          if (tcObj) {
            tcObj.position.y = BENCH_SURFACE_Y + nextLocalY;
          }
          setActiveDockHint(
            translate(langRef.current, 'vp.d.heightAbove', { h: formatLocalizedNumber(nextLocalY * 100, 1, langRef.current) }),
          );
          requestRender();
          return;
        } else if (tcDrag.mode === 'rotate-y') {
          const dxPx = e.clientX - tcDrag.startClientX;
          const nextYaw = tcDrag.startYawRad + dxPx * 0.015;
          tcDrag.targetYawRad = nextYaw;
          const tcObj = instanceObjectsRef.current.get(tcDrag.instanceId);
          if (tcObj) {
            tcObj.rotation.y = nextYaw;
          }
          const degYaw = Math.round((((nextYaw * 180) / Math.PI) % 360 + 360) % 360);
          setActiveDockHint(translate(langRef.current, 'vp.d.yawRotate', { deg: formatLocalizedNumber(degYaw, 0, langRef.current) }));
          requestRender();
          return;
        } else if (tcDrag.mode === 'tilt-pour') {
          const dxPx = e.clientX - tcDrag.startClientX;
          const dyPx = e.clientY - tcDrag.startClientY;
          // Dragging right or down-right tilts right (-Z); dragging left tilts left (+Z)
          const rawTilt = THREE.MathUtils.clamp(
            -(dxPx * 0.011 + dyPx * 0.004),
            -1.42,
            1.42,
          );
          tcDrag.targetTiltRad = rawTilt;
          requestRender();
          return;
        }
      }

      const ds = dragStateRef.current;

      // Kích hoạt kéo cực nhạy (2px) để vật thể bám chuột ngay tức thì khi người dùng di chuyển chuột
      if (
        !ds.isDragging &&
        pendingGrab &&
        pendingGrab.pointerId === e.pointerId
      ) {
        const moveDist = Math.hypot(
          e.clientX - pendingGrab.startClientX,
          e.clientY - pendingGrab.startClientY,
        );
        // Đợt A1: kéo trên bộ phận điều khiển = chỉnh biến lõi theo
        // bước, không kéo cả vật; panel áp bước vào state một nguồn.
        if (pendingGrab.coreDirectAction) {
          pendingGrab.coreDirectMaxMovePx = Math.max(
            pendingGrab.coreDirectMaxMovePx ?? 0, moveDist,
          );
          const total = dragStepsFromDelta(
            pendingGrab.coreDirectAction,
            e.clientX - pendingGrab.startClientX,
            e.clientY - pendingGrab.startClientY,
          );
          const emitted = pendingGrab.coreDirectEmittedSteps ?? 0;
          // Hành động hai trạng thái (van/LED AC-DC/U truyền) chỉ phát
          // một lần mỗi cử chỉ kéo, kéo dài không lật qua lại nhiều lần.
          const isToggle = pendingGrab.coreDirectAction === 'htb-valve'
            || pendingGrab.coreDirectAction === 'led-kind'
            || pendingGrab.coreDirectAction === 'fuse-reset'
            || pendingGrab.coreDirectAction === 'tln-tx-voltage';
          if (isToggle ? (total !== 0 && emitted === 0) : total !== emitted) {
            pendingGrab.coreDirectEmittedSteps = isToggle ? 1 : total;
            window.dispatchEvent(new CustomEvent(CORE_DIRECT_EVENT, {
              detail: { action: pendingGrab.coreDirectAction, steps: isToggle ? 1 : total - emitted },
            }));
            requestRender();
          }
          return;
        }
        const dragThreshold =
          pendingGrab.opticalInteractiveAction || pendingGrab.opticalLensSlotId
            ? 9
            : 3;
        if (moveDist >= dragThreshold) {
          const obj = instanceObjectsRef.current.get(pendingGrab.instanceId);
          if (obj) {
            ds.isDragging = true;
            ds.instanceId = pendingGrab.instanceId;
            setBeamGroupDimmed(neuralSynapseBeamGroupRef.current, true);
            ds.grabOffsetX = pendingGrab.grabOffsetX;
            ds.grabOffsetZ = pendingGrab.grabOffsetZ;
            ds.targetPos.set(
              obj.position.x,
              obj.position.y,
              obj.position.z,
            );
            ds.hoverTargetInstanceId = null;
            ds.hoverSlot = 'bench';
            ds.hoverHint = null;
            renderer.domElement.style.cursor = 'grabbing';
            setHoveredEquipment(null);
            labSoundEngine.play('grab-pickup', 0.85);
          }
          pendingGrab = null;
        }
      }

      if (ds.isDragging && ds.instanceId) {
        const draggedObj = instanceObjectsRef.current.get(ds.instanceId);
        const planeY = draggedObj ? draggedObj.position.y : BENCH_SURFACE_Y;
        _activeDragPlane.setComponents(0, 1, 0, -planeY);
        raycaster.setFromCamera(mouseNdc, camera);
        if (raycaster.ray.intersectPlane(_activeDragPlane, _dragIntersect)) {
          const rawX = _dragIntersect.x + ds.grabOffsetX;
          const rawZ = _dragIntersect.z + ds.grabOffsetZ;

          const draggedInst = instancesRef.current.find(
            (i) => i.instanceId === ds.instanceId,
          );
          const draggedAsset = draggedInst
            ? assetsMapRef.current.get(draggedInst.assetId)
            : undefined;

          if (draggedInst && draggedAsset) {
            // KIỂM TRA KÉO THIẾT BỊ VÀO VÙNG CỔNG CHUYỂN KHÔNG GIAN
            const distToPortal = Math.hypot(
              rawX - TRANSPORTER_PORTAL_POSITION.x,
              rawZ - TRANSPORTER_PORTAL_POSITION.z,
            );
            if (distToPortal <= TRANSPORTER_PORTAL_TRIGGER_RADIUS) {
              ds.targetPos.set(
                TRANSPORTER_PORTAL_POSITION.x,
                BENCH_SURFACE_Y + 0.04,
                TRANSPORTER_PORTAL_POSITION.z,
              );
              if (draggedObj) {
                draggedObj.position.x = TRANSPORTER_PORTAL_POSITION.x;
                draggedObj.position.y = BENCH_SURFACE_Y + 0.04;
                draggedObj.position.z = TRANSPORTER_PORTAL_POSITION.z;
              }
              ds.hoverSlot = 'bench';
              ds.hoverTargetInstanceId = null;
              const hint = translate(langRef.current, 'vp.d.toWarehouseHover');
              if (ds.hoverHint !== hint) {
                ds.hoverHint = hint;
                setActiveDockHint(hint);
                labSoundEngine.play('dock-hover-snap', 0.85);
              }
              if (transporterPortalRef.current) {
                transporterPortalRef.current.userData.isHovered = true;
              }
              if (snapTargetRingRef.current) {
                snapTargetRingRef.current.position.set(
                  TRANSPORTER_PORTAL_POSITION.x,
                  BENCH_SURFACE_Y + 0.003,
                  TRANSPORTER_PORTAL_POSITION.z,
                );
                snapTargetRingRef.current.visible = true;
              }
              requestRender();
              return;
            } else {
              if (transporterPortalRef.current && transporterPortalRef.current.userData.isHovered) {
                transporterPortalRef.current.userData.isHovered = false;
              }
            }

            const dock = evaluateLabDockingTarget(
              draggedInst,
              draggedAsset,
              rawX,
              rawZ,
            );
            let carryY = dock.pos[1];
            if (dock.slot === 'shelf') {
              carryY = dock.pos[1] || 0.098;
            } else if (dock.slot === 'inside-vessel' && dock.targetInstanceId) {
              carryY = 0.21;
            } else if (dock.slot === 'balance-pan') {
              carryY = 0.082;
            } else if (dock.slot === 'dispenser-outlet') {
              carryY = 0.008;
            } else if (dock.slot === 'bench') {
              carryY = dock.pos[1];
            }
            ds.targetPos.set(
              dock.pos[0],
              BENCH_SURFACE_Y + carryY,
              dock.pos[2],
            );
            // Vị trí vật thể được dẫn hướng mượt mà qua bộ giảm chấn quán tính khối lượng ảo (Virtual Mass Inertia Damping F = m*a)
            const prevHoverSlot = ds.hoverSlot;
            const prevHoverTarget = ds.hoverTargetInstanceId;
            ds.hoverTargetInstanceId = dock.targetInstanceId;
            ds.hoverSlot = dock.slot;
            if (
              dock.slot !== 'bench' &&
              (dock.slot !== prevHoverSlot ||
                dock.targetInstanceId !== prevHoverTarget)
            ) {
              labSoundEngine.play('dock-hover-snap', 0.75);
            }
            if (ds.hoverHint !== dock.hint) {
              ds.hoverHint = dock.hint;
              setActiveDockHint(dock.hint);
            }

            if (snapTargetRingRef.current) {
              if (dock.snapRingPos) {
                snapTargetRingRef.current.position.set(
                  dock.snapRingPos[0],
                  BENCH_SURFACE_Y + dock.snapRingPos[1],
                  dock.snapRingPos[2],
                );
                snapTargetRingRef.current.visible = true;
              } else {
                snapTargetRingRef.current.visible = false;
              }
            }
          }
          requestRender();
        }
        return;
      }

      // Trên thiết bị cảm ứng (touch), không hiển thị hover tooltip trôi theo ngón tay để tránh che mặt bàn 3D
      if (e.pointerType === 'touch') {
        return;
      }

      // Hover cursor affordance & dynamic non-intrusive hover tooltip when not dragging
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        if (isHoveringShelfRef.current) {
          isHoveringShelfRef.current = false;
          hoveredShelfXRef.current = null;
          setIsHoveringShelf(false);
          requestRender();
        }
        setHoveredEquipment((prev) => (prev === null ? null : null));
        return;
      }

      raycaster.setFromCamera(mouseNdc, camera);

      // Check hover over Tinkercad 3D Gizmo handles ('elevate-y', 'tilt-pour', 'rotate-y')
      if (tinkercadGizmoRef.current && tinkercadGizmoRef.current.visible) {
        const gHits = raycaster.intersectObject(
          tinkercadGizmoRef.current,
          true,
        );
        const hHit = gHits.find(
          (h) =>
            isObjectEffectivelyVisible(h.object, tinkercadGizmoRef.current) &&
            Boolean(h.object.userData?.tinkercadHandle),
        );
        if (hHit) {
          const hType = hHit.object.userData.tinkercadHandle as
            | 'elevate-y'
            | 'tilt-pour'
            | 'rotate-y';
          const hSelId = selectedInstanceIdRef.current;
          const hSelInst = hSelId ? instancesRef.current.find((i) => i.instanceId === hSelId) : null;
          const hSelAsset = hSelInst ? assetsMapRef.current.get(hSelInst.assetId) : null;
          const hArch = hSelAsset?.geometry.proceduralArchetype;
          const hCustomMod = hSelAsset ? htmlEquipmentModuleRegistry.getModule(hSelAsset.assetId) : null;
          const hIsLiquid =
            (hArch === 'graduated-cylinder' ||
              hArch === 'beaker-250' ||
              hArch === 'overflow-can' ||
              hArch === 'erlenmeyer-flask' ||
              hArch === 'porcelain-dish' ||
              hArch === 'distillation-flask') &&
            Boolean(hCustomMod ? hCustomMod.moduleControls.canHoldLiquid !== false : true);

          if (hType === 'tilt-pour' && !hIsLiquid) {
            // Không phải bình chứa chất lỏng -> không đổi con trỏ thành xoay rót
          } else {
            renderer.domElement.style.cursor =
              hType === 'elevate-y' ? 'ns-resize' : 'grab';
            setHoveredEquipment(null);
            return;
          }
        }
      }

      // Hover over Cổng chuyển (Transporter Portal)
      const portalGrp = transporterPortalRef.current;
      if (portalGrp && portalGrp.visible) {
        const portalHits = raycaster.intersectObject(portalGrp, true);
        const isPortalHit = portalHits.length > 0;
        if (isPortalHit) {
          if (!portalGrp.userData.isHovered) {
            portalGrp.userData.isHovered = true;
            requestRender();
          }
          renderer.domElement.style.cursor = 'pointer';
          setHoveredEquipment(null);
          return;
        } else if (portalGrp.userData.isHovered) {
          portalGrp.userData.isHovered = false;
          requestRender();
        }
      }

      // Kiểm tra xem con trỏ chuột có đang rà vào vùng Khu trưng bày (kệ kính mờ phía sau sát trục X) hay không
      let nextHoverShelf = false;
      let nextHoverShelfX: number | null = null;
      const shelfGroupObj = benchGroupRef.current?.getObjectByName(
        'display_zone_shelf_group',
      );
      if (shelfGroupObj) {
        const shelfHits = raycaster.intersectObject(shelfGroupObj, true);
        if (shelfHits.length > 0) {
          nextHoverShelf = true;
          nextHoverShelfX = shelfHits[0].point.x;
        }
      }
      if (!nextHoverShelf && raycaster.ray.intersectPlane(_rayPlane, _dragIntersect)) {
        if (_dragIntersect.z <= -0.25 && Math.abs(_dragIntersect.x) <= 0.68) {
          nextHoverShelf = true;
          nextHoverShelfX = _dragIntersect.x;
        }
      }

      const pickables: THREE.Object3D[] = [];
      instanceObjectsRef.current.forEach((group, instId) => {
        const inst = instancesRef.current.find((i) => i.instanceId === instId);
        if (inst && inst.visible) {
          pickables.push(group);
        }
      });
      const hits = raycaster.intersectObjects(pickables, true);
      const validHits = hits.filter((h) => isRealEquipmentMesh(h.object));
      if (validHits.length > 0) {
        let curr: THREE.Object3D | null = validHits[0].object;
        while (curr && !curr.userData?.instanceId) {
          curr = curr.parent;
        }
        const hitInstId = curr?.userData?.instanceId as string | undefined;
        const hitInst = hitInstId
          ? instancesRef.current.find((i) => i.instanceId === hitInstId)
          : undefined;
        const hitAsset = hitInst
          ? assetsMapRef.current.get(hitInst.assetId)
          : undefined;

        if (hitInst?.instanceState.attachmentSlot === 'shelf') {
          nextHoverShelf = true;
          nextHoverShelfX = hitInst.transform.positionM[0];
        }

        if (
          nextHoverShelf !== isHoveringShelfRef.current ||
          (nextHoverShelfX !== null &&
            hoveredShelfXRef.current !== null &&
            Math.abs(nextHoverShelfX - hoveredShelfXRef.current) > 0.02)
        ) {
          isHoveringShelfRef.current = nextHoverShelf;
          hoveredShelfXRef.current = nextHoverShelfX;
          setIsHoveringShelf(nextHoverShelf);
          requestRender();
        }

        const isHoveringTareBtn = Boolean(
          validHits.find(
            (h) =>
              h.object.visible &&
              (h.object.userData?.isTareButton || h.object.name === 'tare_button_3d'),
          ),
        );
        // Vòng 68: hover nút nguồn cân — cursor pointer + hint riêng.
        const isHoveringPowerBtn = Boolean(
          validHits.find(
            (h) =>
              h.object.visible &&
              (h.object.userData?.isPowerButton || h.object.name === 'power_button_3d'),
          ),
        );

        // Đợt A2: hover đúng proxy thì sáng bộ phận thật mang tên
        // coreDirectHighlight trong cùng instance; rời ra khôi phục.
        let coreDirectHoverMesh: THREE.Mesh | null = null;
        {
          let n: THREE.Object3D | null = validHits[0]?.object ?? null;
          let highlightName: string | undefined;
          while (n && !highlightName) {
            if (n.userData?.coreDirectHighlight) {
              highlightName = n.userData.coreDirectHighlight as string;
            }
            n = n.parent;
          }
          if (highlightName && hitInstId) {
            const rootObj = instanceObjectsRef.current.get(hitInstId);
            const found = rootObj?.getObjectByName(highlightName);
            if (found instanceof THREE.Mesh) coreDirectHoverMesh = found;
          }
        }
        setCoreDirectHover(coreDirectHoverMesh);
        const isHoveringCoreDirect = Boolean(
          validHits[0] && (() => {
            let n: THREE.Object3D | null = validHits[0].object;
            while (n) { if (n.userData?.coreDirectAction) return true; n = n.parent; }
            return false;
          })(),
        );
        renderer.domElement.style.cursor = isHoveringTareBtn || isHoveringPowerBtn || isHoveringCoreDirect
          ? 'pointer'
          : hitInst && !hitInst.locked
            ? 'grab'
            : 'pointer';

        if (hitInst && hitAsset) {
          const { readoutBadge, isDigitalScale, interactionHint } =
            computeLiveEquipmentReadout(
              hitInst,
              hitAsset,
              // Vòng 7 (B): U cho thang A (R = U/I) — điện áp đặt nguồn gần nhất.
              hitAsset?.geometry.proceduralArchetype === 'digital-multimeter'
                ? findNearestSourceVoltageV(hitInst, instancesRef.current, assetsMapRef.current)
                : null,
              langRef.current,
            );
          const isOnShelf = hitInst.instanceState.attachmentSlot === 'shelf';
          const effectiveHint = isHoveringPowerBtn
            ? translate(langRef.current, 'vp.d.powerBtn')
            : isHoveringTareBtn
              ? translate(langRef.current, 'vp.d.tareBtn')
              : isOnShelf
                ? translate(langRef.current, 'vp.d.onShelfHint')
                : interactionHint;
          const localX = Math.round(e.clientX - rect.left);
          const localY = Math.round(e.clientY - rect.top);
          const dims = hitAsset.geometry.boundingBoxM;
          const dimensionsMm = `${Math.round(dims.width * 1000)} × ${Math.round(
            dims.height * 1000,
          )} × ${Math.round(dims.depth * 1000)} mm`;

          setHoveredEquipment((prev) => {
            if (
              prev &&
              prev.instanceId === hitInst.instanceId &&
              prev.readoutBadge === readoutBadge &&
              Math.abs(prev.x - localX) < 3 &&
              Math.abs(prev.y - localY) < 3
            ) {
              return prev;
            }
            return {
              instanceId: hitInst.instanceId,
              assetId: hitAsset.assetId,
              title: hitInst.customLabel || hitAsset.name.vi,
              englishName: hitAsset.name.en,
              readoutBadge: isOnShelf ? translate(langRef.current, 'vp.r.onShelf') : readoutBadge,
              isDigitalScale,
              sgkFigure: hitAsset.textbookRef?.figureLabel,
              interactionHint: effectiveHint,
              dimensionsMm,
              x: localX,
              y: localY,
            };
          });

          // Check if hovering directly on an interactive terminal.
          // Vòng 13 (1c): quét userData chạy với MỌI terminal (không còn
          // cổng "cả PSU và đèn đều trên bàn"); chỉ fallback theo khoảng
          // cách tia vẫn giới hạn cho cặp đèn↔nguồn.
          const psuActiveForHover = instancesRef.current.find(
            (i) =>
              i.visible &&
              i.instanceState.attachmentSlot !== 'shelf' &&
              assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
                'optical-power-supply',
          );
          const lampActiveForHover = instancesRef.current.find(
            (i) =>
              i.visible &&
              i.instanceState.attachmentSlot !== 'shelf' &&
              assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
                'optical-lamp',
          );
          const hasBothPsuAndLampHover = Boolean(psuActiveForHover && lampActiveForHover);

          let hoveredTerm:
            | {
                terminalId: string;
                polarity: 'pos' | 'neg' | null;
                mesh: THREE.Mesh;
                label: string;
                ownerInstId: string;
                ownerArch: string;
              }
            | undefined;

          for (const vHit of hits) {
            let nodeScan: THREE.Object3D | null = vHit.object;
            let termNode: THREE.Object3D | null = null;
            while (nodeScan) {
              // Vòng 13 (1c): nhận diện bằng terminalId để chốt không phân
              // cực (RES/RHE: polarity null) cũng hiện chip hover.
              if (
                nodeScan.userData?.interactiveTerminal &&
                (nodeScan.userData?.terminalId || nodeScan.userData?.terminalPolarity)
              ) {
                termNode = nodeScan;
              }
              if (termNode && nodeScan.userData?.instanceId) {
                const termInstId = nodeScan.userData.instanceId as string;
                const termInst = instancesRef.current.find(
                  (i) => i.instanceId === termInstId,
                );
                const termArch = termInst?.assetId
                  ? assetsMapRef.current.get(termInst.assetId)?.geometry
                      .proceduralArchetype ?? ''
                  : '';
                const termTid =
                  (termNode.userData.terminalId as string) ||
                  (termNode.userData.terminalPolarity === 'pos' ? 'pos' : 'neg');
                hoveredTerm = {
                  terminalId: termTid,
                  polarity:
                    (termNode.userData.terminalPolarity as 'pos' | 'neg' | null) ?? null,
                  mesh: termNode as THREE.Mesh,
                  label:
                    (termNode.userData.terminalLabel as string) ||
                    getTerminalLabelFromGroup(
                      instanceObjectsRef.current.get(termInstId),
                      termArch,
                      termTid,
                    ),
                  ownerInstId: termInstId,
                  ownerArch: termArch,
                };
                break;
              }
              nodeScan = nodeScan.parent;
            }
            if (hoveredTerm) break;
          }

          if (!hoveredTerm && hitInst && hasBothPsuAndLampHover) {
            const hitArch = assetsMapRef.current.get(hitInst.assetId)?.geometry.proceduralArchetype;
            if (hitArch === 'optical-lamp' || hitArch === 'optical-power-supply') {
              const instObj = instanceObjectsRef.current.get(hitInst.instanceId);
              if (instObj) {
                const posTerm = instObj.getObjectByName('terminal_pos');
                const negTerm = instObj.getObjectByName('terminal_neg');
                const pPos = posTerm?.getWorldPosition(new THREE.Vector3());
                const pNeg = negTerm?.getWorldPosition(new THREE.Vector3());
                if (pPos && pNeg) {
                  const dRayPos = raycaster.ray.distanceToPoint(pPos);
                  const dRayNeg = raycaster.ray.distanceToPoint(pNeg);
                  const minD = Math.min(dRayPos, dRayNeg);
                  if (minD < 0.055) {
                    const isPos = dRayPos <= dRayNeg;
                    hoveredTerm = {
                      terminalId: isPos ? 'pos' : 'neg',
                      polarity: isPos ? 'pos' : 'neg',
                      mesh: (isPos ? posTerm : negTerm) as THREE.Mesh,
                      label: translate(langRef.current, isPos ? 'vp.w.terminalPos' : 'vp.w.terminalNeg'),
                      ownerInstId: hitInst.instanceId,
                      ownerArch: hitArch,
                    };
                  }
                }
              }
            }
          }

          if (hoveredTerm) {
            const lampInst = instancesRef.current.find(
              (i) =>
                i.visible &&
                assetsMapRef.current.get(i.assetId)?.geometry
                  .proceduralArchetype === 'optical-lamp',
            );
            // Vòng 14 (1g) bước 3: trạng thái nối đọc chung từ
            // scene.circuitWires cho mọi cọc (kể cả đèn↔nguồn) — boolean
            // cũ đã xoá, không còn nhánh đặc biệt cho đèn.
            let isPlugged = false;
            let connectedTo: string | undefined;
            let otherMesh: THREE.Object3D | undefined;
            {
              const wire = circuitWiresRef.current.find(
                (w) =>
                  (w.from.instanceId === hoveredTerm!.ownerInstId &&
                    w.from.terminalId === hoveredTerm!.terminalId) ||
                  (w.to.instanceId === hoveredTerm!.ownerInstId &&
                    w.to.terminalId === hoveredTerm!.terminalId),
              );
              if (wire) {
                isPlugged = true;
                const otherRef =
                  wire.from.instanceId === hoveredTerm.ownerInstId &&
                  wire.from.terminalId === hoveredTerm.terminalId
                    ? wire.to
                    : wire.from;
                const otherInst = instancesRef.current.find(
                  (i) => i.instanceId === otherRef.instanceId,
                );
                const otherArch = otherInst
                  ? assetsMapRef.current.get(otherInst.assetId)?.geometry
                      .proceduralArchetype ?? ''
                  : '';
                const otherGroup = instanceObjectsRef.current.get(
                  otherRef.instanceId,
                );
                otherMesh = otherGroup?.getObjectByName(
                  `terminal_${otherRef.terminalId}`,
                );
                connectedTo = `${otherInst?.customLabel || otherInst?.assetId || otherRef.instanceId} (${getTerminalLabelFromGroup(
                  otherGroup,
                  otherArch,
                  otherRef.terminalId,
                )})`;
              }
            }
            const termWorld = new THREE.Vector3();
            hoveredTerm.mesh.getWorldPosition(termWorld);
            // Vòng 14 (3a): dây trên chốt này có dài quá 0,70 m không
            // (solver coi là chưa cắm — vẽ đứt nét ở block B).
            let isTooLong = false;
            if (isPlugged && otherMesh) {
              const otherWorld = new THREE.Vector3();
              otherMesh.getWorldPosition(otherWorld);
              isTooLong =
                termWorld.distanceTo(otherWorld) > MAX_ELECTRICAL_CABLE_LENGTH_M;
            }
            // Vòng 14 (3b): đồng hồ đang ở thang đo không dùng jack này
            // (solver đã phát hiện, đọc từ meterWiring đã reconcile).
            const hoveredInst = instancesRef.current.find(
              (i) => i.instanceId === hoveredTerm.ownerInstId,
            );
            const isWrongJack =
              hoveredInst?.instanceState.meterWiring?.reasonKey ===
              'solver.wiring.wrongJack';
            const termProj = termWorld.clone().project(camera);
            const tx = ((termProj.x + 1) / 2) * rect.width;
            const ty = ((-termProj.y + 1) / 2) * rect.height;

            setHoveredTerminal({
              instanceId: hoveredTerm.ownerInstId || hitInst.instanceId,
              polarity: hoveredTerm.polarity,
              label: hoveredTerm.label,
              screenX: tx,
              screenY: ty,
              isConnected: isPlugged,
              connectedTo,
              isTooLong,
              isWrongJack,
            });
            renderer.domElement.style.cursor = 'crosshair';
          } else {
            setHoveredTerminal(null);
          }
          return;
        }
      }

      if (
        nextHoverShelf !== isHoveringShelfRef.current ||
        (nextHoverShelfX !== null &&
          hoveredShelfXRef.current !== null &&
          Math.abs(nextHoverShelfX - hoveredShelfXRef.current) > 0.02)
      ) {
        isHoveringShelfRef.current = nextHoverShelf;
        hoveredShelfXRef.current = nextHoverShelfX;
        setIsHoveringShelf(nextHoverShelf);
        requestRender();
      }

      renderer.domElement.style.cursor = 'default';
      setCoreDirectHover(null);
      setHoveredEquipment((prev) => (prev === null ? null : null));
      setHoveredTerminal(null);
    };

    // Vòng 61 (tap-3D): tác vụ nút quang học — TRÍCH từ pointerup chuột
    // (giữ nguyên 100% hành vi chuột: cùng số, cùng thông báo, cùng âm
    // thanh). Chuột và tay dùng CHUNG hàm này: chuột gọi từ pointerup, tay
    // gọi từ listener 'openlab:hand-button-press'. 'cycle-lens-profile'
    // vẫn nằm trong pointerup (thấu kính không có trong registry V61).
    // Nhánh mới: 'toggle-laser-beam' — mỗi rocker bật/tắt 1 tia (user quyết
    // "cả 3" Phiên 18 §7.1b; mặc định cả 3 sáng = giữ hành vi cũ).
    // Vòng 68: lật nguồn cân — đường dùng chung chuột + tay, KHÔNG đi
    // qua applyOpticalAction (không phải action quang học). Mẫu lật
    // nguồn toggle-psu-power: ghi isPoweredOn + notify + âm ui-toggle;
    // nudge mesh −0,0015 z trong 120 ms như nút tare. Không khóa tắt
    // khi đang cân — guard chấm, không chặn.
    const toggleBalancePower = (inst: SceneInstance) => {
      if (!onUpdateInstanceStateRef.current) return;
      const nextOn = inst.instanceState.isPoweredOn !== true;
      const powerMesh = instanceObjectsRef.current
        .get(inst.instanceId)
        ?.getObjectByName('power_button_3d');
      if (powerMesh) {
        powerMesh.position.z -= 0.0015;
        setTimeout(() => {
          powerMesh.position.z += 0.0015;
          requestRender();
        }, 120);
      }
      labSoundEngine.play('ui-toggle', 0.95);
      onUpdateInstanceStateRef.current(
        inst.instanceId,
        { isPoweredOn: nextOn },
        translate(
          langRef.current,
          nextOn ? 'vp.n2.balPowerOn' : 'vp.n2.balPowerOff',
        ),
      );
    };

    const applyOpticalAction = (
      tappedInst: SceneInstance,
      tappedOpticalAction: string,
      laserBeamIndex?: number,
    ) => {
      if (!onUpdateInstanceStateRef.current) return;
      if (tappedOpticalAction === 'toggle-psu-power') {
        const nextOn = tappedInst.instanceState.isPoweredOn === false;
        labSoundEngine.play('ui-toggle', 0.95);
        onUpdateInstanceStateRef.current(
          tappedInst.instanceId,
          { isPoweredOn: nextOn },
          nextOn
            ? translate(langRef.current, 'vp.n2.psu5On')
            : translate(langRef.current, 'vp.n2.psu5Off'),
        );
        const lampInst = instancesRef.current.find(
          (i) =>
            i.visible &&
            assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-lamp',
        );
        if (lampInst) {
          // Bật nguồn: tự động cắm sẵn 2 dây đèn + bật công tắc đèn.
          // Vòng 66 (C2): sáng/tắt do reconcile quyết (solveWiredCircuit),
          // handler không ghi isLampLit nữa.
          // Làn E 12/12/2026 (lỗi chờ làn C mục 1): chỉ bật công tắc đèn
          // khi BẬT PSU — tắt PSU không được tự bật lại công tắc đèn
          // (trước đây ghi isPoweredOn:true vô điều kiện kể cả nextOn=false).
          if (nextOn) {
            onUpdateInstanceStateRef.current(lampInst.instanceId, {
              isPoweredOn: true,
            });
            // Vòng 14 (1g) bước 3: bật nguồn thì cắm sẵn cả 2 dây đèn
            // vào scene.circuitWires (tắt nguồn thì giữ dây như cũ).
            plugLampWire('pos');
            plugLampWire('neg');
          }
          notifyInstrumentFeedback(
            nextOn
              ? translate(langRef.current, 'vp.n2.psuOn2')
              : translate(langRef.current, 'vp.n2.psuOff2'),
            nextOn ? 'vp.n2.psuOn2' : 'vp.n2.psuOff2',
            undefined,
            'info',
          );
        }
      } else if (tappedOpticalAction === 'cycle-psu-voltage') {
        const curV =
          typeof tappedInst.instanceState.voltageStepV === 'number' && tappedInst.instanceState.voltageStepV > 0
            ? tappedInst.instanceState.voltageStepV
            : (tappedInst.instanceState.supplyVoltageV ?? 12);
        const steps = [3, 6, 9, 12];
        const nextV =
          steps[(steps.findIndex((v) => Math.abs(v - curV) < 1.2) + 1) % steps.length] ?? 12;
        labSoundEngine.play('caliper-slide', 0.85);
        const psuVoltMsg = translate(langRef.current, 'vp.n2.psu6Volt', { v: formatLocalizedNumber(nextV, 1, langRef.current) });
        onUpdateInstanceStateRef.current(
          tappedInst.instanceId,
          { supplyVoltageV: nextV, voltageStepV: nextV, voltageSetting: nextV, isPoweredOn: true },
          psuVoltMsg,
        );
        // Vòng 70 (D1): toast đi qua onUpdateInstanceState — chỉ ghi
        // event phản hồi dụng cụ (0 điểm), không toast thêm.
        appendLabEventLogRef.current(LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN, psuVoltMsg, {
          workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
          feedbackKey: 'vp.n2.psu6Volt',
        });
      } else if (
        tappedOpticalAction === 'cycle-beam-mode' ||
        tappedOpticalAction === 'cycle-lamp-beam-mode'
      ) {
        // Xoay núm chuyển chế độ 1, 2, 3 tia sáng mượt mà bất kể đèn bật hay tắt
        const curBm = tappedInst.instanceState.beamMode ?? 'triple';
        const cycleOrder: Array<{
          exp: 'laser_rays' | 'f_object';
          bm: 'single' | 'double' | 'triple' | 'bundle' | 'divergent' | 'f_rays';
          labelKey: string;
        }> = [
          { exp: 'laser_rays', bm: 'single', labelKey: 'vp.u.beamSingle' },
          { exp: 'laser_rays', bm: 'double', labelKey: 'vp.u.beamDouble' },
          { exp: 'laser_rays', bm: 'triple', labelKey: 'vp.u.beamTriple' },
          { exp: 'laser_rays', bm: 'bundle', labelKey: 'vp.u.beamBundle' },
          { exp: 'laser_rays', bm: 'divergent', labelKey: 'vp.u.beamDivergent' },
          { exp: 'f_object', bm: 'f_rays', labelKey: 'vp.u.beamF' },
        ];
        const curIdx = cycleOrder.findIndex((c) => c.bm === curBm);
        const nextMode =
          cycleOrder[(curIdx >= 0 ? curIdx + 1 : 0) % cycleOrder.length];
        labSoundEngine.play('caliper-slide', 0.95);
        const shutterMsg = translate(langRef.current, 'vp.n2.shutter', { label: translate(langRef.current, nextMode.labelKey) });
        onUpdateInstanceStateRef.current(
          tappedInst.instanceId,
          {
            experimentMode: nextMode.exp,
            beamMode: nextMode.bm,
          },
          shutterMsg,
        );
        // Vòng 70 (D1): toast đi qua onUpdateInstanceState — chỉ ghi
        // event phản hồi dụng cụ (0 điểm), không toast thêm.
        appendLabEventLogRef.current(LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN, shutterMsg, {
          workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
          feedbackKey: 'vp.n2.shutter',
        });
        notifyInstrumentFeedback(
          translate(langRef.current, 'vp.n2.lampMode', { label: translate(langRef.current, nextMode.labelKey) }),
          'vp.n2.lampMode',
          undefined,
          'info',
        );
      } else if (tappedOpticalAction === 'toggle-laser-beam') {
        const cur = tappedInst.instanceState.laserBeamsOn ?? [true, true, true];
        const idx =
          typeof laserBeamIndex === 'number' && laserBeamIndex >= 0 && laserBeamIndex <= 2
            ? laserBeamIndex
            : 0;
        const next: [boolean, boolean, boolean] = [
          cur[0] !== false,
          cur[1] !== false,
          cur[2] !== false,
        ];
        next[idx] = !next[idx];
        labSoundEngine.play('ui-toggle', 0.95);
        const laserMsg = next[idx]
          ? translate(langRef.current, 'vp.n2.laserBeamOn', { n: idx + 1 })
          : translate(langRef.current, 'vp.n2.laserBeamOff', { n: idx + 1 });
        onUpdateInstanceStateRef.current(
          tappedInst.instanceId,
          { laserBeamsOn: next },
          laserMsg,
        );
        // Vòng 70 (D1): toast đi qua onUpdateInstanceState — chỉ ghi
        // event phản hồi dụng cụ (0 điểm), không toast thêm.
        appendLabEventLogRef.current(LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN, laserMsg, {
          workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
          feedbackKey: next[idx] ? 'vp.n2.laserBeamOn' : 'vp.n2.laserBeamOff',
        });
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      activePointerIds.delete(e.pointerId);

      // 0A. Finish Interactive 3D Wire Dragging or Tap-to-Unplug
      if (wireDragRef.current.isDragging && wireDragRef.current.pointerId === e.pointerId) {
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {}

        const wd = wireDragRef.current;
        const lampInst = instancesRef.current.find(
          (i) =>
            i.visible &&
            assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-lamp',
        );
        const psuInst = instancesRef.current.find(
          (i) =>
            i.visible &&
            assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-power-supply',
        );
        const isLegacySource =
          wd.sourceArchetype === 'optical-lamp' ||
          wd.sourceArchetype === 'optical-power-supply';

        // Vòng 13 (1c): xác định thiết bị đích — đã snap thì dùng terminal
        // đã snap; chưa snap thì thiết bị khác gần nhất trong 0,28 m quanh
        // tâm (như OLP cũ), lấy terminal gần điểm thả nhất của thiết bị đó.
        let targetInstanceId: string | null = wd.snappedTargetInstanceId;
        let targetTerminalId: string | null = wd.snappedTargetTerminalId;
        let targetTerminalPolarity: 'pos' | 'neg' | null =
          wd.snappedTargetPolarity;
        let shouldConnect = Boolean(wd.snappedTargetPos);
        if (!shouldConnect) {
          let bestDist = 0.28;
          for (const cand of instancesRef.current) {
            if (cand.instanceId === wd.sourceInstanceId) continue;
            if (!cand.visible || cand.instanceState.attachmentSlot === 'shelf') continue;
            const candObj = instanceObjectsRef.current.get(cand.instanceId);
            if (!candObj) continue;
            const distToTarget = wd.currentWorldPos.distanceTo(candObj.position);
            if (distToTarget >= bestDist) continue;
            let nearest: ViewportTerminal | null = null;
            let nearestDist = Infinity;
            for (const term of collectInstanceTerminals(candObj)) {
              const d = wd.currentWorldPos.distanceTo(term.worldPos);
              if (d < nearestDist) {
                nearestDist = d;
                nearest = term;
              }
            }
            if (!nearest) continue;
            bestDist = distToTarget;
            targetInstanceId = cand.instanceId;
            targetTerminalId = nearest.terminalId;
            targetTerminalPolarity = nearest.polarity;
            shouldConnect = true;
          }
        }

        const targetInst = targetInstanceId
          ? instancesRef.current.find((i) => i.instanceId === targetInstanceId)
          : undefined;
        const targetArch = targetInst
          ? assetsMapRef.current.get(targetInst.assetId)?.geometry
              .proceduralArchetype ?? null
          : null;
        // Cặp đèn↔nguồn: tạo dây trong scene.circuitWires như mọi cặp
        // khác (Vòng 14 (1g) bước 3). Vòng 66 (C2): không ghi isLampLit
        // tại handler nữa — App reconcile ghi từ lampVoltageV (luật A).
        const isLegacyPair =
          isLegacySource &&
          ((wd.sourceArchetype === 'optical-lamp' &&
            targetArch === 'optical-power-supply') ||
            (wd.sourceArchetype === 'optical-power-supply' &&
              targetArch === 'optical-lamp'));

        if (shouldConnect && isLegacyPair && lampInst && onUpdateInstanceStateRef.current) {
          const isPos = wd.sourcePolarity === 'pos';
          labSoundEngine.play('dock-hover-snap', 1.0);

          // Vòng 14 (1g) bước 3: trạng thái nối đọc từ circuitWires.
          const curPosConnected = lampWireConnected('pos');
          const curNegConnected = lampWireConnected('neg');

          const nextPosConnected = isPos ? true : curPosConnected;
          const nextNegConnected = !isPos ? true : curNegConnected;
          const bothConnected = nextPosConnected && nextNegConnected;

          // Vòng 66 (C2): handler không tự tính sáng/tắt nữa — isLampLit
          // chỉ do reconcile (solveWiredCircuit) ghi; notify chỉ báo đã
          // nối dây, không khẳng định đèn sáng.
          onUpdateInstanceStateRef.current(
            lampInst.instanceId,
            {
              isPoweredOn: true,
            },
            translate(langRef.current, 'vp.w.plugDone', {
              pol: translate(langRef.current, isPos ? 'vp.w.polPos' : 'vp.w.polNeg'),
              rest: bothConnected
                ? translate(langRef.current, 'vp.w.closedReady')
                : translate(langRef.current, 'vp.w.missingDrag', { pol: translate(langRef.current, isPos ? 'vp.w.polNeg' : 'vp.w.polPos') }),
            }),
          );
          // Vòng 14 (1g) bước 3: dây là nguồn sự thật duy nhất.
          plugLampWire(isPos ? 'pos' : 'neg');
          notifyInstrumentFeedback(
            translate(langRef.current, 'vp.w.wirePlugged', {
              pol: translate(langRef.current, isPos ? 'vp.w.polPos' : 'vp.w.polNeg'),
              rest: bothConnected
                ? translate(langRef.current, 'vp.w.circuitDoneDot')
                : translate(langRef.current, 'vp.w.dragRemaining'),
            }),
            'vp.w.wirePlugged',
            undefined,
            'info',
          );
        } else if (
          shouldConnect &&
          targetInstanceId &&
          targetTerminalId &&
          wd.sourceInstanceId &&
          wd.sourceTerminalId &&
          onUpdateCircuitWiresRef.current
        ) {
          // Nối dây mạch điện tường minh (RES/RHE/DMM/PSU…).
          const fromRef = {
            instanceId: wd.sourceInstanceId,
            terminalId: wd.sourceTerminalId,
          };
          const toRef = { instanceId: targetInstanceId, terminalId: targetTerminalId };
          const alreadyWired = circuitWiresRef.current.some(
            (w) =>
              (w.from.instanceId === fromRef.instanceId &&
                w.from.terminalId === fromRef.terminalId &&
                w.to.instanceId === toRef.instanceId &&
                w.to.terminalId === toRef.terminalId) ||
              (w.to.instanceId === fromRef.instanceId &&
                w.to.terminalId === fromRef.terminalId &&
                w.from.instanceId === toRef.instanceId &&
                w.from.terminalId === toRef.terminalId),
          );
          if (alreadyWired) {
            notifyInstrumentFeedback(
              translate(langRef.current, 'vp.w.wireExists'),
              'vp.w.wireExists',
              undefined,
              'info',
            );
          } else {
            const wire: CircuitWire = {
              id: crypto.randomUUID(),
              from: fromRef,
              to: toRef,
              color: wireColorFor(wd.sourcePolarity, targetTerminalPolarity),
            };
            labSoundEngine.play('dock-hover-snap', 1.0);
            onUpdateCircuitWiresRef.current([
              ...circuitWiresRef.current,
              wire,
            ]);
            // Vòng 14 (3b): toast ngay nếu dây vừa tạo cắm sai jack.
            warnWrongJackIfAny(wire.from, wire.to);
            const srcGroup = instanceObjectsRef.current.get(wd.sourceInstanceId);
            const dstGroup = instanceObjectsRef.current.get(targetInstanceId);
            const srcLabel = getTerminalLabelFromGroup(
              srcGroup,
              wd.sourceArchetype ?? '',
              wd.sourceTerminalId,
            );
            const dstLabel = getTerminalLabelFromGroup(
              dstGroup,
              targetArch ?? '',
              targetTerminalId,
            );
            notifyInstrumentFeedback(
              translate(langRef.current, 'vp.w.wireCreated', {
                from: srcLabel,
                to: dstLabel,
              }),
              'vp.w.wireCreated',
              undefined,
              'success',
            );
          }
        } else if (wd.startWorldPos.distanceTo(wd.currentWorldPos) < 0.03) {
          // Tap trên terminal mà không kéo.
          if (isLegacySource && lampInst && onUpdateInstanceStateRef.current) {
            // Tap chốt đèn/nguồn: tháo dây đó, hoặc cắm tức thì nếu chưa cắm.
            const isPos = wd.sourcePolarity === 'pos';
            // Vòng 14 (1g) bước 3: trạng thái nối đọc từ circuitWires.
            const curPosConnected = lampWireConnected('pos');
            const curNegConnected = lampWireConnected('neg');
            const isCurrentlyPlugged = isPos ? curPosConnected : curNegConnected;

            if (isCurrentlyPlugged) {
              labSoundEngine.play('mechanical-click', 0.9);
              // Vòng 66 (C2): không ghi isLampLit tại handler — tháo dây
              // xong reconcile tự tính lại sáng/tắt từ circuitWires.
              onUpdateInstanceStateRef.current(
                lampInst.instanceId,
                {},
                translate(langRef.current, 'vp.w.unplugFrom', { pol: translate(langRef.current, isPos ? 'vp.w.polPos' : 'vp.w.polNeg') }),
              );
              // Vòng 14 (1g) bước 3: tháo dây khỏi scene.circuitWires.
              unplugLampWire(isPos ? 'pos' : 'neg');
              notifyInstrumentFeedback(
                translate(langRef.current, 'vp.w.unplug', { pol: translate(langRef.current, isPos ? 'vp.w.polPos' : 'vp.w.polNeg') }),
                'vp.w.unplug',
                undefined,
                'info',
              );
            } else {
              // Nhấp chuột vào chốt khi chưa cắm: Cắm dây tức thì (Click-to-Connect 2 chiều)
              labSoundEngine.play('dock-hover-snap', 1.0);
              const nextPosConnected = isPos ? true : curPosConnected;
              const nextNegConnected = !isPos ? true : curNegConnected;
              const bothConnected = nextPosConnected && nextNegConnected;

              // Vòng 66 (C2): handler không tự tính sáng/tắt nữa —
              // isLampLit chỉ do reconcile (solveWiredCircuit) ghi;
              // notify chỉ báo đã nối dây, không khẳng định đèn sáng.
              onUpdateInstanceStateRef.current(
                lampInst.instanceId,
                {
                  isPoweredOn: true,
                },
                translate(langRef.current, 'vp.w.plugDone', {
                  pol: translate(langRef.current, isPos ? 'vp.w.polPos' : 'vp.w.polNeg'),
                  rest: bothConnected
                    ? translate(langRef.current, 'vp.w.closedReady')
                    : translate(langRef.current, 'vp.w.missingTap2', { pol: translate(langRef.current, isPos ? 'vp.w.polNeg' : 'vp.w.polPos') }),
                }),
              );
              // Vòng 14 (1g) bước 3: dây là nguồn sự thật duy nhất.
              plugLampWire(isPos ? 'pos' : 'neg');
              notifyInstrumentFeedback(
                translate(langRef.current, 'vp.w.wirePlugged', {
                  pol: translate(langRef.current, isPos ? 'vp.w.polPos' : 'vp.w.polNeg'),
                  rest: bothConnected
                    ? translate(langRef.current, 'vp.w.circuitDoneDot')
                    : translate(langRef.current, 'vp.w.tapRemaining'),
                }),
                'vp.w.wirePlugged',
                undefined,
                'info',
              );
            }
          } else if (wd.sourceInstanceId && wd.sourceTerminalId) {
            // Tap chốt mạch (RES/RHE/DMM): có dây gắn → tháo dây; chưa có
            // dây → vào chế độ chờ nối (click-to-connect).
            const attached = circuitWiresRef.current.filter(
              (w) =>
                (w.from.instanceId === wd.sourceInstanceId &&
                  w.from.terminalId === wd.sourceTerminalId) ||
                (w.to.instanceId === wd.sourceInstanceId &&
                  w.to.terminalId === wd.sourceTerminalId),
            );
            if (attached.length > 0 && onUpdateCircuitWiresRef.current) {
              labSoundEngine.play('mechanical-click', 0.9);
              // Vòng 54: vị ngữ tháo dây dùng chung với harness (wireUnplug.ts).
              onUpdateCircuitWiresRef.current(
                removeWiresAtTerminal(
                  circuitWiresRef.current,
                  wd.sourceInstanceId,
                  wd.sourceTerminalId,
                ),
              );
              const srcGroup = instanceObjectsRef.current.get(wd.sourceInstanceId);
              const srcLabel = getTerminalLabelFromGroup(
                srcGroup,
                wd.sourceArchetype ?? '',
                wd.sourceTerminalId,
              );
              notifyInstrumentFeedback(
                translate(langRef.current, 'vp.w.wireRemoved', { label: srcLabel }),
                'vp.w.wireRemoved',
                undefined,
                'info',
              );
            } else {
              const srcGroup = instanceObjectsRef.current.get(wd.sourceInstanceId);
              const srcLabel = getTerminalLabelFromGroup(
                srcGroup,
                wd.sourceArchetype ?? '',
                wd.sourceTerminalId,
              );
              const pending = {
                sourceInstId: wd.sourceInstanceId,
                sourceArch: wd.sourceArchetype ?? '',
                sourceTerminalId: wd.sourceTerminalId,
                sourceLabel: srcLabel,
                polarity: wd.sourcePolarity,
              };
              setPendingWireConnection(pending);
              pendingWireConnectionRef.current = pending;
              notifyInstrumentFeedback(
                translate(langRef.current, 'vp.w.pendingWire', { label: srcLabel }),
                'vp.w.pendingWire',
                undefined,
                'info',
              );
            }
          }
        }

        wireDragRef.current.isDragging = false;
        wireDragRef.current.snappedTargetPos = null;
        clearDynamicDraggingWireMesh();
        orbit.enabled = true;
        renderer.domElement.style.cursor = 'default';
        setActiveDockHint(null);
        requestRender();
        return;
      }

      // 0. Finish Tinkercad Vertical Elevation ('elevate-y') or Circular Tilt-Pour ('tilt-pour')
      const tcDrag = tinkercadDragRef.current;
      if (tcDrag.mode && tcDrag.instanceId && tcDrag.pointerId === e.pointerId) {
        const finishedMode = tcDrag.mode;
        const finishedInstId = tcDrag.instanceId;
        const finalLocalY = THREE.MathUtils.clamp(tcDrag.targetLocalY, 0, 0.38);
        const pouredMl = tcDrag.pouredTotalMl;
        const nextSrcMl = tcDrag.liveSourceMl;
        const targetId = tcDrag.activeTargetId;
        const nextDstMl = tcDrag.liveTargetMl;

        tcDrag.mode = null;
        tcDrag.instanceId = null;
        tcDrag.pointerId = null;
        tcDrag.targetTiltRad = 0;
        tcDrag.pouredTotalMl = 0;
        tcDrag.spilledTotalMl = 0;
        orbit.enabled = true;
        renderer.domElement.style.cursor = 'grab';
        setActiveDockHint(null);
        if (pouringStreamRef.current) {
          pouringStreamRef.current.visible = false;
        }
        const puddle = scene.getObjectByName('bench_spill_puddle') as THREE.Mesh | undefined;
        if (puddle) {
          puddle.visible = false;
        }

        const tcObj = instanceObjectsRef.current.get(finishedInstId);
        if (finishedMode === 'elevate-y' && tcObj) {
          tcObj.position.y = BENCH_SURFACE_Y + finalLocalY;
          labSoundEngine.play('dock-hover-snap', 0.75);
          onUpdateTransformRef.current(
            finishedInstId,
            [
              Number(tcObj.position.x.toFixed(3)),
              Number(finalLocalY.toFixed(3)),
              Number(tcObj.position.z.toFixed(3)),
            ],
            [
              Number(tcObj.rotation.x.toFixed(3)),
              Number(tcObj.rotation.y.toFixed(3)),
              0,
            ],
          );
          // Vá lỗ P0-2: báo App vật đang nâng chủ động bằng gizmo (hoặc
          // đã hạ về bàn nếu finalLocalY = 0) để ghi/xóa exempt lưới.
          onInstanceElevatedRef.current?.(finishedInstId, finalLocalY);
        } else if (finishedMode === 'tilt-pour') {
          // Commit poured water volume if any water flowed out, while vessel springs back upright to 0° in render loop
          if (pouredMl > 0.05 && onContinuousPourRef.current) {
            labSoundEngine.play('water-pour', 0.85);
            onContinuousPourRef.current(
              finishedInstId,
              targetId,
              nextSrcMl,
              targetId ? nextDstMl : null,
              pouredMl,
            );
          } else {
            labSoundEngine.play('ui-toggle', 0.65);
          }
        } else if (finishedMode === 'rotate-y' && tcObj) {
          labSoundEngine.play('ui-toggle', 0.7);
          const localY = Math.max(0, tcObj.position.y - BENCH_SURFACE_Y);
          onUpdateTransformRef.current(
            finishedInstId,
            [
              Number(tcObj.position.x.toFixed(3)),
              Number(localY.toFixed(3)),
              Number(tcObj.position.z.toFixed(3)),
            ],
            [
              Number(tcObj.rotation.x.toFixed(3)),
              Number(tcObj.rotation.y.toFixed(3)),
              0,
            ],
          );
        }
        updateProjectedOverlays();
        requestRender();
        return;
      }

      // Nếu đây chỉ là một cú chạm (Tap < 6px) vào thiết bị 3D mà chưa kéo đi:
      // - Nếu vật thể đang nằm trên Khu trưng bày ('shelf'), tự động đưa vật thể nhảy từ Khu trưng bày ra bàn thực hành!
      // - Nếu vật thể đã ở trên bàn, chọn vật thể và khôi phục OrbitControls.
      if (pendingGrab && pendingGrab.pointerId === e.pointerId) {
        const tappedInstId = pendingGrab.instanceId;
        const tappedLensSlotId = pendingGrab.opticalLensSlotId;
        const tappedOpticalAction = pendingGrab.opticalInteractiveAction;
        // Vòng 61 (tap-3D): chụp rocker laser trước khi pendingGrab = null.
        const tappedLaserBeamIndex = pendingGrab.opticalLaserBeamIndex;
        const tappedCoreDirectAction = pendingGrab.coreDirectAction;
        const tappedCoreDirectEmitted = pendingGrab.coreDirectEmittedSteps ?? 0;
        const tappedCoreDirectMaxMove = Math.max(
          pendingGrab.coreDirectMaxMovePx ?? 0,
          Math.hypot(e.clientX - pendingGrab.startClientX, e.clientY - pendingGrab.startClientY),
        );
        pendingGrab = null;
        orbit.enabled = true;
        const tappedInst = instancesRef.current.find(
          (i) => i.instanceId === tappedInstId,
        );
        if (
          tappedInst &&
          tappedInst.instanceState.attachmentSlot === 'shelf' &&
          onQuickLabActionRef.current
        ) {
          labSoundEngine.play('dock-hover-snap', 0.85);
          onQuickLabActionRef.current('delete-instance', tappedInstId);
          updateProjectedOverlays();
          requestRender();
          return;
        }

        // Đợt A1+A2: bấm ngắn (tap thật, di chuyển ≤ ngưỡng) bộ phận
        // điều khiển = một bước; kéo đã phát bước hoặc kéo dở dang/
        // kéo ngược chưa đủ bước thì không cộng bước tap sai hướng.
        // Panel chưa mở thì không ai nghe — không đổi lõi lén.
        if (tappedInst && tappedCoreDirectAction
          && coreDirectReleaseSteps(tappedCoreDirectEmitted, tappedCoreDirectMaxMove) === 1) {
          window.dispatchEvent(new CustomEvent(CORE_DIRECT_EVENT, {
            detail: { action: tappedCoreDirectAction, steps: 1 },
          }));
          updateProjectedOverlays();
          requestRender();
          return;
        }
        if (tappedInst && tappedCoreDirectAction) {
          updateProjectedOverlays();
          requestRender();
          return;
        }

        // Handle direct 3D click on a lens inside (7) Hộp thấu kính -> mounts that lens onto (3) Thấu kính!
        if (tappedInst && tappedLensSlotId && onUpdateInstanceStateRef.current) {
          const spec = OPTICAL_LENS_SPECS[tappedLensSlotId];
          const lensOnBench =
            instancesRef.current.find(
              (i) =>
                i.visible &&
                assetsMapRef.current.get(i.assetId)?.geometry
                  .proceduralArchetype === 'optical-lens',
            ) ?? tappedInst;
          if (spec) {
            labSoundEngine.play('glass-clink', 0.9);
            const lensTakenMsg = translate(langRef.current, 'vp.n2.lensTaken', { name: spec.nameVi, d: spec.diopterLabel });
            onUpdateInstanceStateRef.current(
              lensOnBench.instanceId,
              {
                lensProfileId: tappedLensSlotId,
                focalLengthCm: spec.focalLengthCm,
              },
              lensTakenMsg,
            );
            // Vòng 70 (D1): ghi event phản hồi dụng cụ (0 điểm).
            appendLabEventLogRef.current(LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN, lensTakenMsg, {
              workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
              feedbackKey: 'vp.n2.lensTaken',
            });
            updateProjectedOverlays();
            requestRender();
            return;
          }
        }

        // Handle direct 3D click on interactive sub-parts of Power Supply (5), Lamp (1), or Lens Holder (3)
        // Vòng 61 (tap-3D): tác vụ quang học trích ra applyOpticalAction
        // (chuột + tay dùng chung); 'cycle-lens-profile' vẫn inline vì
        // thấu kính không có trong registry V61.
        if (tappedInst && tappedOpticalAction && onUpdateInstanceStateRef.current) {
          if (tappedOpticalAction === 'cycle-lens-profile') {
            const order: OpticalLensSpec['id'][] = [
              'conv_5',
              'conv_10',
              'conv_15',
              'div_10',
              'div_20',
              'flat_inf',
            ];
            const curPid = tappedInst.instanceState.lensProfileId ?? 'conv_10';
            const nextPid = order[(order.indexOf(curPid) + 1) % order.length];
            const nextSpec = OPTICAL_LENS_SPECS[nextPid];
            labSoundEngine.play('glass-clink', 0.88);
            const lensChangedMsg = translate(langRef.current, 'vp.n2.lensChanged', { name: nextSpec.nameVi, d: nextSpec.diopterLabel });
            onUpdateInstanceStateRef.current(
              tappedInst.instanceId,
              {
                lensProfileId: nextPid,
                focalLengthCm: nextSpec.focalLengthCm,
              },
              lensChangedMsg,
            );
            // Vòng 70 (D1): ghi event phản hồi dụng cụ (0 điểm).
            appendLabEventLogRef.current(LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN, lensChangedMsg, {
              workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
              feedbackKey: 'vp.n2.lensChanged',
            });
          } else {
            applyOpticalAction(tappedInst, tappedOpticalAction, tappedLaserBeamIndex);
          }
          updateProjectedOverlays();
          requestRender();
          return;
        }

        updateProjectedOverlays();
        requestRender();
        return;
      }

      // Nếu chạm nhẹ (< 6px) vào khoảng trống ngoài thiết bị: bỏ chọn thiết bị để tự động ẩn khung thông tin
      if (emptyTapStart && emptyTapStart.pointerId === e.pointerId) {
        const tapDist = Math.hypot(
          e.clientX - emptyTapStart.startClientX,
          e.clientY - emptyTapStart.startClientY,
        );
        emptyTapStart = null;
        if (tapDist < 6) {
          if (selectedInstanceIdRef.current) {
            selectedInstanceIdRef.current = null;
            onSelectInstanceRef.current(null);
          }
          setIsWaterValveOpenUI(false);
          setIsCompassHudExpanded(false);
          if (window.innerWidth < 768) {
            setIsMobileToolsOpen(false);
            setDeviceSheetMode('collapsed');
          }
          updateProjectedOverlays();
          requestRender();
        }
      }

      const ds = dragStateRef.current;
      if (!ds.isDragging || !ds.instanceId) {
        orbit.enabled = true;
        return;
      }

      const draggedId = ds.instanceId;
      const obj = instanceObjectsRef.current.get(draggedId);
      const draggedInst = instancesRef.current.find((i) => i.instanceId === draggedId);
      const draggedAsset = draggedInst
        ? assetsMapRef.current.get(draggedInst.assetId)
        : undefined;

      ds.isDragging = false;
      ds.instanceId = null;
      setBeamGroupDimmed(neuralSynapseBeamGroupRef.current, false);
      orbit.enabled = true;
      renderer.domElement.style.cursor = 'grab';
      setActiveDockHint(null);
      if (snapTargetRingRef.current) {
        snapTargetRingRef.current.visible = false;
      }
      if (pouringStreamRef.current) {
        pouringStreamRef.current.visible = false;
      }
      if (transporterPortalRef.current) {
        transporterPortalRef.current.userData.isHovered = false;
      }

      // KIỂM TRA THẢ VẬT THỂ VÀO CỔNG CHUYỂN KHÔNG GIAN ("KHO CHỨA")
      const distToPortal = Math.hypot(
        ds.targetPos.x - TRANSPORTER_PORTAL_POSITION.x,
        ds.targetPos.z - TRANSPORTER_PORTAL_POSITION.z,
      );
      if (distToPortal <= TRANSPORTER_PORTAL_TRIGGER_RADIUS) {
        const label = draggedInst?.customLabel || draggedAsset?.name?.[langRef.current] || translate(langRef.current, 'vp.u.device');

        // Ghi nhận vào danh sách tạm thời trong Kho chứa
        const storedItem: WarehouseStoredItem = {
          id: `wh_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          instanceId: draggedId,
          assetId: draggedInst?.assetId || draggedAsset?.assetId || '',
          nameVi: label,
          categoryVi: draggedAsset?.category || 'Dụng cụ',
          thumbnailUrl: (draggedAsset as any)?.catalogThumbnail || (draggedAsset as any)?.thumbnailUrl,
          customLabel: draggedInst?.customLabel,
          storedTime: new Date().toLocaleTimeString(langRef.current === 'vi' ? 'vi-VN' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        };
        setWarehouseItems((prev) => [storedItem, ...prev]);

        if (onDeleteInstanceRef.current) {
          onDeleteInstanceRef.current(draggedId);
        } else if (onQuickLabActionRef.current) {
          onQuickLabActionRef.current('delete-instance', draggedId);
        }

        if (selectedInstanceIdRef.current === draggedId) {
          selectedInstanceIdRef.current = null;
          onSelectInstanceRef.current(null);
        }

        if (transporterPortalRef.current) {
          transporterPortalRef.current.userData.warpPulse = 1.0;
        }
        labSoundEngine.play('dock-hover-snap', 1.0);

        notifyInstrumentFeedback(
          translate(langRef.current, 'vp.n2.toWarehouse2', { label }),
          'vp.n2.toWarehouse2',
          undefined,
          'success',
        );
        requestRender();
        return;
      }

      if (obj && draggedInst && draggedAsset) {
        const dock = evaluateLabDockingTarget(
          draggedInst,
          draggedAsset,
          ds.targetPos.x,
          ds.targetPos.z,
        );

        let settleX = dock.pos[0];
        let settleZ = dock.pos[2];
        if (dock.slot === 'dispenser-outlet' && dock.targetInstanceId) {
          const isDraggingDispenser =
            draggedAsset.geometry.proceduralArchetype === 'water-dispenser';
          const vesselId = isDraggingDispenser
            ? dock.targetInstanceId
            : draggedId;
          const vesselInst = instancesRef.current.find(
            (i) => i.instanceId === vesselId,
          );
          const vesselAsset = vesselInst
            ? assetsMapRef.current.get(vesselInst.assetId)
            : undefined;
          const vesselArch = vesselAsset?.geometry.proceduralArchetype;
          const vesselCap =
            vesselArch === 'overflow-can'
              ? 210
              : vesselAsset?.scientificProperties.capacity?.value ?? 100;
          const vesselCurMl = vesselInst
            ? (knownLiquidMl(vesselInst.instanceState) ?? vesselCap)
            : vesselCap;
          const autoDispenseMl =
            vesselArch === 'overflow-can' && vesselCurMl < 210
              ? Math.max(0, 210 - vesselCurMl)
              : Math.max(0, Math.min(25, vesselCap - vesselCurMl));
          setValveTargetInstanceId(vesselId);
          setIsWaterValveOpenUI(true);
          if (autoDispenseMl > 0.2) {
            triggerDispenseVisualAnimation(vesselId, autoDispenseMl, 'add');
          }
        }

        const finalY =
          dock.slot === 'shelf'
            ? dock.pos[1] || 0.098
            : dock.slot === 'balance-pan'
              ? 0.068
              : dock.slot === 'inside-vessel'
                ? 0.016
                : dock.slot === 'dynamometer-hook'
                  ? 0.025
                  : dock.slot === 'caliper-jaws'
                    ? 0.008
                    : dock.slot === 'optical-bench-rail'
                      ? 0
                      : dock.pos[1];
        const finalPos: [number, number, number] = [
          Number(settleX.toFixed(3)),
          Number(finalY.toFixed(3)),
          Number((dock.slot === 'shelf' ? -0.45 : settleZ).toFixed(3)),
        ];

        // Đặt trên mặt bàn theo đúng chuẩn anchor 'base-center' tại worldY = BENCH_SURFACE_Y (0.82 m) + finalY
        // Vòng 23 (Q6B): snap 'on-gauze' KHÔNG set trực tiếp vị trí hiển
        // thị — vị trí logic đã là đích ngay từ đầu (commit qua
        // onPhysicalDock/onUpdateTransform ở dưới, guard đọc vị trí logic
        // nên đánh giá đúng ngay), còn vòng lặp render đưa vật thể về đích
        // bằng MathUtils.damp (λ=14, ~95% trong ~215 ms) thay vì nhảy tức
        // thì. Các slot khác giữ nguyên hành vi cũ (set trực tiếp).
          if (dock.slot !== 'on-gauze') {
            obj.position.set(
              finalPos[0],
              BENCH_SURFACE_Y + finalPos[1],
              finalPos[2],
            );
          }
          obj.rotation.x = 0;
          obj.rotation.z = 0;
          if (dock.slot === 'optical-bench-rail' || dock.slot === 'shelf') {
            obj.rotation.y = 0;
          }
          const liqSurf = obj.getObjectByName('liquid_surface');
          if (liqSurf) liqSurf.rotation.z = 0;

        if (dock.slot === 'shelf') {
          selectedInstanceIdRef.current = null;
          onSelectInstanceRef.current(null);
        }

        if (onPhysicalDockRef.current) {
          // Vòng 11 (b.3): truyền chiều cao kéo vật lúc thả (ds.targetPos
          // đang ở tọa độ world — trừ BENCH_SURFACE_Y để về tọa độ
          // positionM; 0,21 m khi lơ lửng trên miệng bình). App dùng để
          // tính quãng rơi khi thả vật vào ống đong.
          const releaseHeightM = Number.isFinite(ds.targetPos.y)
            ? Number((ds.targetPos.y - BENCH_SURFACE_Y).toFixed(3))
            : undefined;
          onPhysicalDockRef.current(
            draggedId,
            dock.targetInstanceId,
            dock.slot,
            finalPos,
            releaseHeightM,
          );
        } else {
          onUpdateTransformRef.current(draggedId, finalPos, [
            0,
            Number(obj.rotation.y.toFixed(3)),
            0,
          ]);
        }
        updateProjectedOverlays();
        requestRender();
      }
    };

    const handlePointerCancel = (e: PointerEvent) => {
      activePointerIds.delete(e.pointerId);
      emptyTapStart = null;
      cancelActiveOrPendingDrag();
    };

    const handleDblClick = (e: MouseEvent) => {
      e.preventDefault();

      // Kiểm tra nhấp đúp (double-click) chuột trái vào thiết bị trên bàn hoặc Khu trưng bày
      const rect = renderer.domElement.getBoundingClientRect();
      const mouseNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const mouseNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const dblRaycaster = new THREE.Raycaster();
      dblRaycaster.setFromCamera(new THREE.Vector2(mouseNdcX, mouseNdcY), camera);

      const pickables: THREE.Object3D[] = [];
      instanceObjectsRef.current.forEach((group, instId) => {
        const inst = instancesRef.current.find((i) => i.instanceId === instId);
        if (inst && inst.visible) {
          pickables.push(group);
        }
      });

      const hits = dblRaycaster.intersectObjects(pickables, true);
      const validHits = hits.filter((h) => isRealEquipmentMesh(h.object));

      if (validHits.length > 0) {
        let curr: THREE.Object3D | null = validHits[0].object;
        while (curr && !curr.userData?.instanceId) {
          curr = curr.parent;
        }
        const hitInstId = curr?.userData?.instanceId as string | undefined;
        if (hitInstId) {
          const hitInst = instancesRef.current.find((i) => i.instanceId === hitInstId);
          if (hitInst) {
            const hitAsset = assetsMapRef.current.get(hitInst.assetId);
            const targetId = hitInst.assetId || hitAsset?.geometry.proceduralArchetype || hitInstId;

            // Chọn thiết bị trong 3D Viewport
            selectedInstanceIdRef.current = hitInstId;
            onSelectInstanceRef.current(hitInstId);
            labSoundEngine.play('ui-toggle', 1.0);

            // Mở sơ đồ Mạng nơ-ron liên kết cho thiết bị này trên bàn / khu trưng bày
            window.dispatchEvent(
              new CustomEvent('openlab:open-neural-modal', {
                detail: { deviceId: targetId },
              }),
            );
            return;
          }
        }
      }

      // Nhấp đúp vào khoảng trống -> Trả góc nhìn camera về mặc định
      resetSimulationToDefaultView();
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);
    renderer.domElement.addEventListener('dblclick', handleDblClick);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    // Vòng 62 (§2.2, D-5b): ghi mốc pointerdown chuột thật ở document để
    // choke DOM + orbit phân biệt chuột thật với tay/bàn phím (gỡ ở cleanup).
    const stopMouseInterventionTracking = initMouseInterventionTracking();

    let resizeLoopRaf: number | null = null;
    const syncViewportSize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (w > 0 && h > 0) {
        const aspect = w / h;
        if (Math.abs(camera.aspect - aspect) > 0.0001) {
          camera.aspect = aspect;
          camera.updateProjectionMatrix();
        }
        renderer.setSize(w, h, false);
        requestRender();
      }
    };

    const triggerSmoothResizeLoop = (durationMs = 450) => {
      if (resizeLoopRaf !== null) cancelAnimationFrame(resizeLoopRaf);
      const startMs = performance.now();
      const loop = (nowMs: number) => {
        syncViewportSize();
        if (nowMs - startMs < durationMs) {
          resizeLoopRaf = requestAnimationFrame(loop);
        } else {
          resizeLoopRaf = null;
          syncViewportSize();
        }
      };
      resizeLoopRaf = requestAnimationFrame(loop);
    };

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: w, height: h } = entry.contentRect;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
          requestRender();
        }
      }
      triggerSmoothResizeLoop(350);
    });
    resizeObserver.observe(mount);

    const handleWindowResize = () => triggerSmoothResizeLoop(450);
    const handleTransitionRun = () => triggerSmoothResizeLoop(450);
    const handleTransitionEnd = () => syncViewportSize();

    window.addEventListener('resize', handleWindowResize);
    window.addEventListener('transitionrun', handleTransitionRun);
    window.addEventListener('transitionend', handleTransitionEnd);

    // Xử lý kéo thả thiết bị trực quan từ Mạng Nơ-ron xuống Bàn Thí Nghiệm 3D
    const handleNeuralDragPreview = (e: Event) => {
      const customEvent = e as CustomEvent<{
        assetId: string;
        clientX: number;
        clientY: number;
        isDragging: boolean;
      }>;
      const detail = customEvent.detail;
      if (!detail || !detail.isDragging) {
        if (neuralPlacementTargetRef.current && neuralPlacementTargetRef.current.visible) {
          neuralPlacementTargetRef.current.visible = false;
        }
        if (neuralDragPreviewGroupRef.current) {
          scene.remove(neuralDragPreviewGroupRef.current.root);
          OpenLabAssetLoader.disposeObject3D(neuralDragPreviewGroupRef.current.root);
          neuralDragPreviewGroupRef.current = null;
        }
        requestRender();
        return;
      }

      const camera = cameraRef.current;
      const renderer = rendererRef.current;
      if (!camera || !renderer) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((detail.clientX - rect.left) / rect.width) * 2 - 1,
        -((detail.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.ray.intersectPlane(_rayPlane, _dropPoint);
      if (hit) {
        // Vòng 9 (1): vị trí xem trước kéo-thả từ mạng nơ-ron — kẹp theo bbox
        // asset đang kéo (detail.assetId), không chỉ tâm.
        const [clampedX, clampedZ] = clampDropPoint(_dropPoint.x, _dropPoint.z, detail.assetId);

        if (neuralPlacementTargetRef.current) {
          neuralPlacementTargetRef.current.position.set(clampedX, BENCH_SURFACE_Y + 0.003, clampedZ);
          neuralPlacementTargetRef.current.visible = true;
        }

        // Tải và hiển thị trực tiếp mô hình 3D thực tế của thiết bị lướt trên mặt bàn
        if (
          !neuralDragPreviewGroupRef.current ||
          neuralDragPreviewGroupRef.current.assetId !== detail.assetId
        ) {
          if (neuralDragPreviewGroupRef.current) {
            scene.remove(neuralDragPreviewGroupRef.current.root);
            OpenLabAssetLoader.disposeObject3D(neuralDragPreviewGroupRef.current.root);
            neuralDragPreviewGroupRef.current = null;
          }

          const targetAsset =
            assetsMap.get(detail.assetId) ??
            htmlEquipmentModuleRegistry.getModule(detail.assetId)?.asset;

          if (targetAsset) {
            openLabAssetLoader.loadInstanceMesh(targetAsset).then((loaded) => {
              const previewRoot = loaded.root;
              previewRoot.position.set(clampedX, BENCH_SURFACE_Y, clampedZ);
              scene.add(previewRoot);
              neuralDragPreviewGroupRef.current = {
                assetId: detail.assetId,
                root: previewRoot,
              };
              requestRender();
            });
          }
        } else {
          neuralDragPreviewGroupRef.current.root.position.set(clampedX, BENCH_SURFACE_Y, clampedZ);
          neuralDragPreviewGroupRef.current.root.visible = true;
        }

        requestRender();
      }
    };

    const handleNeuralDragDrop = (e: Event) => {
      const customEvent = e as CustomEvent<{
        assetId: string;
        clientX: number;
        clientY: number;
      }>;
      const detail = customEvent.detail;
      if (!detail) return;

      if (neuralDragPreviewGroupRef.current) {
        scene.remove(neuralDragPreviewGroupRef.current.root);
        OpenLabAssetLoader.disposeObject3D(neuralDragPreviewGroupRef.current.root);
        neuralDragPreviewGroupRef.current = null;
      }

      if (neuralPlacementTargetRef.current) {
        neuralPlacementTargetRef.current.visible = false;
      }

      const camera = cameraRef.current;
      const renderer = rendererRef.current;
      let finalX = 0;
      let finalZ = 0.08;

      if (camera && renderer) {
        const rect = renderer.domElement.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((detail.clientX - rect.left) / rect.width) * 2 - 1,
          -((detail.clientY - rect.top) / rect.height) * 2 + 1,
        );
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.ray.intersectPlane(_rayPlane, _dropPoint);
        if (hit) {
          // Vòng 9 (1): kẹp điểm thả theo bbox asset đang thả (detail.assetId).
          [finalX, finalZ] = clampDropPoint(_dropPoint.x, _dropPoint.z, detail.assetId);
        }
      }

      onDropAssetIntoScene(detail.assetId, [finalX, 0, finalZ]);
      labSoundEngine.play('dock-hover-snap', 1.0);
      requestRender();
    };

    window.addEventListener('openlab:neural-drag-preview', handleNeuralDragPreview);
    window.addEventListener('openlab:neural-drag-drop', handleNeuralDragDrop);

    // Vòng 11 (a): học sinh bấm "Xác nhận số đọc" ở khay dưới — tính góc
    // nhìn camera tại đáy mặt cong rồi log + phát hiện thị sai. Chỉ phát
    // hiện theo SỰ KIỆN bấm nút (không kiểm trạng thái scene): góc mặc
    // định ~30° nên kiểm trạng thái sẽ mở modal cho mọi học sinh ngay từ
    // đầu. Số đọc và số thật trùng nhau trong mô phỏng — cái sai là góc
    // đọc, không phải số; parallaxMl là thước đo sai số.
    const handleConfirmVolumeReading = (e: Event) => {
      const detail = (e as CustomEvent<{ cylInstanceId?: string }>).detail;
      const camera = cameraRef.current;
      if (!camera || !detail?.cylInstanceId) return;
      const cyl = instancesRef.current.find((i) => i.instanceId === detail.cylInstanceId);
      if (!cyl || !cyl.visible) return;
      const readMl =
        cyl.instanceState.baseLiquidLevelMl ?? cyl.instanceState.liquidLevelMl ?? 0;
      if (readMl <= 0) return;
      const cylWorld: [number, number, number] = [
        cyl.transform.positionM[0],
        BENCH_SURFACE_Y + cyl.transform.positionM[1],
        cyl.transform.positionM[2],
      ];
      const theta = computeMeniscusViewAngleDeg(
        [camera.position.x, camera.position.y, camera.position.z],
        cylWorld,
        readMl,
      );
      const { deltaVolumeMl } = IsoGUMMetrologyEngine.calculateParallaxError(
        MENISCUS_CYL_INNER_RADIUS_MM,
        theta,
      );
      const accepted = Math.abs(theta) < MENISCUS_TRIGGER_ANGLE_DEG;
      const theta1 = Number(theta.toFixed(1));
      // (K): không làm tròn trực tiếp trong template — format số trước
      // bằng formatLocalizedNumber (summaryVi luôn là tiếng Việt).
      const readMlFmt = formatLocalizedNumber(readMl, 1, 'vi');
      const thetaFmt = formatLocalizedNumber(theta1, 1, 'vi');
      const dvFmt = formatLocalizedNumber(deltaVolumeMl, 2, 'vi');
      appendLabEventLogRef.current(
        LAB_EVENT_VOLUME_READING_CONFIRMED,
        `Xác nhận số đọc ống đong: ${readMlFmt} ml, góc nhìn ${thetaFmt}°, thị sai ${dvFmt} ml — ${accepted ? 'chấp nhận' : 'chưa chấp nhận'}.`,
        {
          cylInstanceId: cyl.instanceId,
          readVolumeMl: readMl,
          trueVolumeMl: readMl,
          viewAngleDeg: theta1,
          parallaxMl: deltaVolumeMl,
          accepted,
          // Vòng 16 §3 (C-20): gắn workflow đang chạy để autoGrader trừ
          // điểm thị sai đúng bài (không có workflow → grader bỏ qua).
          ...(experimentWorkflowEngine.getActiveWorkflow()?.workflowId
            ? { workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId }
            : {}),
        },
        accepted ? 'log.volumeReadingOk' : 'log.volumeReadingBad',
        { v: readMl, angle: theta1, dv: deltaVolumeMl },
      );
      if (accepted) {
        if (onNotifyRef.current) {
          onNotifyRef.current(translate(langRef.current, 'reading.confirmedOk'), 'success');
        }
      } else {
        cognitiveNeuralEngine.tryTriggerMisconceptionOnce('meniscus_parallax');
      }
    };
    window.addEventListener('openlab:confirm-volume-reading', handleConfirmVolumeReading);

    // Vòng 12 (P0): App phát sự kiện khi thả vật mẫu vào ống đong —
    // LabViewport3D (chunk lazy, đã import engine) lắng nghe và trigger
    // CYLINDER_DROP_HEAVY. App không còn import engine nữa nên chunk
    // chính không chứa engine/topology. dispatchEvent đồng bộ trong
    // cùng tick nên ngữ nghĩa giữ nguyên như gọi trực tiếp. Giả định:
    // LabViewport3D luôn mounted khi dock có thể xảy ra (dock chỉ
    // xảy ra trong view 3D); nếu viewport unmount thì không có dock
    // nào để xử lý. Chống lặp nhờ tryTriggerMisconceptionOnce
    // (1 lần/mount, như mọi điểm trigger khác).
    const handleCylinderDropCheck = (e: Event) => {
      const d = (
        e as CustomEvent<{
          source?: string;
          dryMassG?: number;
          dropHeightM?: number;
          releaseHeightM?: number;
          releaseX?: number;
          releaseZ?: number;
          slot?: string;
          targetArch?: string;
          kind?: string;
          isNewDock?: boolean;
          instanceId?: string;
        }>
      ).detail;
      // Vòng 16 §1 (1a): nhánh tay camera — App dispatch với source 'hand'
      // kèm vị trí/khối lượng lúc thả; helper thuần decideHandCylinderDrop
      // tìm ống đong dưới điểm thả (tái dùng đúng số dock chuột). Nếu có
      // verdict thì trigger ngộ nhận như nhánh chuột (khi đủ nặng + rơi
      // đủ cao) và dispatch 'openlab:hand-drop-verdict' để App cho vật
      // rơi đúng vào tâm ống (§1 (1b)). Verdict dispatch KHÔNG phụ thuộc
      // vào trigger ngộ nhận: vật nhẹ thả vào ống vẫn phải chui vào ống.
      if (
        d?.source === 'hand' &&
        d?.kind === 'specimen' &&
        typeof d?.dryMassG === 'number' &&
        typeof d?.releaseHeightM === 'number' &&
        typeof d?.releaseX === 'number' &&
        typeof d?.releaseZ === 'number' &&
        typeof d?.instanceId === 'string'
      ) {
        const held = instancesRef.current.find(
          (i) => i.instanceId === d.instanceId,
        );
        const heldAsset = held
          ? assetsMapRef.current.get(held.assetId)
          : undefined;
        if (held && heldAsset) {
          const verdict = decideHandCylinderDrop({
            releaseX: d.releaseX,
            releaseZ: d.releaseZ,
            releaseHeightM: d.releaseHeightM,
            heldBboxWidthMm:
              (heldAsset.geometry.boundingBoxM.width ?? 0.02) * 1000,
            heldBboxDepthMm:
              (heldAsset.geometry.boundingBoxM.depth ?? 0.02) * 1000,
            heldArchetype: heldAsset.geometry.proceduralArchetype,
            heldAttachedToInstanceId:
              held.instanceState.attachedToInstanceId ?? null,
            cylinders: instancesRef.current.map((i) => ({
              instanceId: i.instanceId,
              positionM: i.transform.positionM,
              visible: i.visible,
              shelved: i.instanceState.attachmentSlot === 'shelf',
              archetype:
                assetsMapRef.current.get(i.assetId)?.geometry
                  .proceduralArchetype ?? '',
            })),
          });
          if (verdict) {
            if (detectCylinderDropHeavy(d.dryMassG, verdict.dropHeightM)) {
              cognitiveNeuralEngine.tryTriggerMisconceptionOnce(
                'cylinder_drop_heavy',
              );
            }
            window.dispatchEvent(
              new CustomEvent('openlab:hand-drop-verdict', {
                detail: {
                  instanceId: d.instanceId,
                  targetInstanceId: verdict.targetInstanceId,
                  centreX: verdict.centreX,
                  centreZ: verdict.centreZ,
                  dropHeightM: verdict.dropHeightM,
                },
              }),
            );
          }
        }
        return;
      }
      if (
        d?.slot === 'inside-vessel' &&
        d?.targetArch === 'graduated-cylinder' &&
        d?.kind === 'specimen' &&
        d?.isNewDock &&
        typeof d?.dryMassG === 'number' &&
        typeof d?.dropHeightM === 'number' &&
        detectCylinderDropHeavy(d.dryMassG, d.dropHeightM)
      ) {
        cognitiveNeuralEngine.tryTriggerMisconceptionOnce('cylinder_drop_heavy');
      }
    };
    // Vòng 30a (GĐ5a): App hỏi khi tay buông / đưa vật đã tách lại gần —
    // điểm tay có phải dock hợp lệ không (miệng bình / đĩa cân / móc lực
    // kế). Helper thuần checkHandRedock tái dùng đúng số dock chuột
    // (evaluateLabDockingTarget): bình XZ < 0,105 m, đĩa cân < 0,165 m từ
    // tâm đĩa, móc lực kế < 0,105 m; kẹp khẩu độ ống đong 32/26 mm cho vật
    // không phải nhiệt kế. Dispatch 'openlab:hand-redock-verdict' đồng bộ
    // trong cùng tick để App đọc ngay sau dispatch check (cùng mẫu verdict
    // ống đong Vòng 16). Không có dock → không dispatch gì (App dùng R10).
    const handleHandRedockCheck = (e: Event) => {
      const d = (
        e as CustomEvent<{
          instanceId?: string;
          dropX?: number;
          dropZ?: number;
          heightM?: number;
        }>
      ).detail;
      if (
        typeof d?.instanceId !== 'string' ||
        typeof d?.dropX !== 'number' ||
        typeof d?.dropZ !== 'number' ||
        typeof d?.heightM !== 'number'
      ) {
        return;
      }
      const held = instancesRef.current.find(
        (i) => i.instanceId === d.instanceId,
      );
      const heldAsset = held
        ? assetsMapRef.current.get(held.assetId)
        : undefined;
      if (!held || !heldAsset) return;
      const verdict = checkHandRedock({
        heldInstanceId: held.instanceId,
        dropX: d.dropX,
        dropZ: d.dropZ,
        heightM: Math.max(0, d.heightM),
        heldKind: heldAsset.kind,
        heldArchetype: heldAsset.geometry.proceduralArchetype,
        heldAssetId: heldAsset.assetId,
        heldCanSubmerge:
          htmlEquipmentModuleRegistry.getModule(held.assetId)
            ?.moduleControls.canSubmergeInVessel ?? false,
        heldCanHoldLiquid:
          htmlEquipmentModuleRegistry.getModule(held.assetId)
            ?.moduleControls.canHoldLiquid ?? false,
        heldRotationRadY: held.transform.rotationRad[1] ?? 0,
        heldBboxWidthMm:
          (heldAsset.geometry.boundingBoxM.width ?? 0.02) * 1000,
        heldBboxDepthMm:
          (heldAsset.geometry.boundingBoxM.depth ?? 0.02) * 1000,
        targets: instancesRef.current.map((i) => ({
          instanceId: i.instanceId,
          archetype:
            assetsMapRef.current.get(i.assetId)?.geometry
              .proceduralArchetype ?? '',
          x: i.transform.positionM[0],
          z: i.transform.positionM[2],
          rotationRadY: i.transform.rotationRad[1] ?? 0,
          visible: i.visible,
          shelved: i.instanceState.attachmentSlot === 'shelf',
        })),
      });
      if (verdict) {
        window.dispatchEvent(
          new CustomEvent('openlab:hand-redock-verdict', {
            detail: verdict,
          }),
        );
      }
    };
    window.addEventListener('openlab:cylinder-drop-check', handleCylinderDropCheck);
    window.addEventListener('openlab:hand-redock-check', handleHandRedockCheck);

    // GĐ1 (Iron Man §2.9): tầng trực quan tay — panel dispatch vị trí tay
    // đã lọc mỗi khung hình ('openlab:hand-cursor') và trạng thái cầm
    // ('openlab:hand-grab-state'); chỉ ghi vào ref + requestRender, không
    // setState. lastSeenMs chỉ cập nhật khi có point thật — tay mất thì
    // avatar mờ dần rồi tắt, không render vô ích mỗi khung.
    const handleHandCursor = (e: Event) => {
      const d = (e as CustomEvent<{
        point?: BenchPoint | null;
        grabbing?: boolean;
        pinching?: boolean;
        landmarks?: Landmark[] | null;
        spreadScale?: number;
        // GĐ4: performance.now() lúc panel dispatch (đo độ trễ tay→vật).
        frameAtMs?: number;
        // GĐ3: tay thứ hai + điểm tay dẫn.
        point2?: BenchPoint | null;
        grabbing2?: boolean;
        pinching2?: boolean;
        landmarks2?: Landmark[] | null;
        spreadScale2?: number;
        heldPoint?: BenchPoint | null;
        aimPoint?: BenchPoint | null;
        // GĐ1 (làn B2): fine/clutch từ HandCursorDetail.
        fineMode?: boolean;
        clutchActive?: boolean;
      }>).detail;
      const prev = handCursorRef.current;
      const hadPoint = prev.point !== null || prev.point2 !== null;
      // Ngày 2: điểm hiển thị tay ảo = điểm đã lọc + dự đoán bù trễ.
      // Tắt/reset khi buông (grabbing true→false), mất dấu (point null)
      // hoặc cờ rollback tắt — điểm đáp/guard không bao giờ đọc trường
      // này. Cờ đọc lại mỗi sự kiện để rollback không cần tải lại trang.
      const smoothingOn = handSmoothingEnabled();
      const cursorNowMs =
        typeof d.frameAtMs === 'number' && Number.isFinite(d.frameAtMs)
          ? d.frameAtMs
          : performance.now();
      const released1 = prev.grabbing && !(d.grabbing ?? false);
      const released2 = prev.grabbing2 && !(d.grabbing2 ?? false);
      if (released1) handDisplayPredictorRef.current.reset();
      if (released2) handDisplayPredictor2Ref.current.reset();
      // Đang cầm: trần dự đoán 10 mm để tay ảo không tách khỏi vật
      // (P1 kiểm định trục mượt 21/12); tay rảnh giữ trần 20 mm.
      prev.displayPoint = d.point
        ? handDisplayPredictorRef.current.step(
            d.point,
            cursorNowMs,
            smoothingOn,
            d.grabbing
              ? HAND_SMOOTHING_GRABBING_MAX_OFFSET_M
              : HAND_SMOOTHING_MAX_OFFSET_M,
          )
        : null;
      if (!d.point) handDisplayPredictorRef.current.reset();
      prev.displayPoint2 = d.point2
        ? handDisplayPredictor2Ref.current.step(
            d.point2,
            cursorNowMs,
            smoothingOn,
            d.grabbing2
              ? HAND_SMOOTHING_GRABBING_MAX_OFFSET_M
              : HAND_SMOOTHING_MAX_OFFSET_M,
          )
        : null;
      if (!d.point2) handDisplayPredictor2Ref.current.reset();
      prev.point = d.point ?? null;
      prev.grabbing = d.grabbing ?? false;
      prev.pinching = d.pinching ?? false;
      prev.landmarks = d.landmarks ?? null;
      prev.spreadScale = d.spreadScale ?? 1;
      if (d.point) prev.lastSeenMs = performance.now();
      prev.point2 = d.point2 ?? null;
      prev.grabbing2 = d.grabbing2 ?? false;
      prev.pinching2 = d.pinching2 ?? false;
      prev.landmarks2 = d.landmarks2 ?? null;
      prev.spreadScale2 = d.spreadScale2 ?? 1;
      if (d.point2) prev.lastSeen2Ms = performance.now();
      prev.heldPoint = d.heldPoint ?? null;
      prev.aimPoint = d.aimPoint ?? null;
      prev.fineMode = d.fineMode === true;
      prev.clutchActive = d.clutchActive === true;
      // GĐ4: mốc đo độ trễ tay→vật — dùng frameAtMs của panel khi có (đo
      // đầu-cuối thật: từ lúc panel dispatch tới lúc Object3D ghi xong),
      // thiếu thì lấy lúc listener nhận (chênh ~0 ms).
      prev.cursorSeq += 1;
      prev.cursorReceivedAtMs =
        typeof d.frameAtMs === 'number' && Number.isFinite(d.frameAtMs)
          ? d.frameAtMs
          : performance.now();
      // GĐ4 (thắng 7): đang cầm vật bằng tay → tia neural mờ 50% (như lúc
      // kéo chuột — dành khung hình cho tay + vật). Chỉ gọi khi trạng thái
      // đổi (edge-triggered) để không chạm material mỗi khung. Lưu ý:
      // handler thả chuột/nối dây đặt mờ=false không điều kiện — sự kiện
      // cursor khung sau sẽ mờ lại nếu tay vẫn cầm (tối đa ~1 khung trễ).
      const wantDim =
        (d.grabbing ?? false) || (d.grabbing2 ?? false) || dragStateRef.current.isDragging;
      if (handBeamDimRef.current !== wantDim) {
        handBeamDimRef.current = wantDim;
        setBeamGroupDimmed(neuralSynapseBeamGroupRef.current, wantDim);
      }
      if (d.point !== null || d.point2 !== null || hadPoint) requestRender();
    };
    window.addEventListener('openlab:hand-cursor', handleHandCursor);
    const handleHandGrabState = (e: Event) => {
      const d = (e as CustomEvent<{ heldInstanceId?: string | null; grabAnchor?: HandGrabAnchor | null; drop?: HandDropGhost | null }>).detail;
      handHeldRef.current = d.heldInstanceId ?? null;
      // Vòng 59 (RS-S-9, G6): buông vật → ẩn dấu hiệu chặn xoay khung nhìn.
      if (!d.heldInstanceId && rotateBlockedSignRef.current?.reason === 'g6') {
        rotateBlockedSignRef.current = null;
      }
      handGrabAnchorRef.current = d.grabAnchor ?? null;
      // Vòng 52: buông có vòng rơi → ghi điểm đáp dự đoán (đĩa ma trong
      // lúc rơi); cầm vật mới / neo lại / buông không rơi → xóa đĩa ma cũ.
      if (d.drop) {
        handDropGhostRef.current = { ...d.drop, atMs: performance.now() };
      } else {
        handDropGhostRef.current = null;
      }
      requestRender();
    };
    window.addEventListener('openlab:hand-grab-state', handleHandGrabState);

    // P1-4 kiểm định rót/khuấy 21/12: tràn rót tay/phím phải nhìn
    // thấy — App dispatch mỏ rót + lượng tràn, viewport vẽ dòng
    // nước + vũng trên bàn (cùng mesh gizmo chuột), tự ẩn sau
    // 600 ms không còn tràn. Không thêm nhãn (bất biến 3 nhãn).
    let handSpillHideTimer: number | null = null;
    const handleHandPourSpill = (e: Event) => {
      const d = (e as CustomEvent<{
        lipXM?: number;
        lipZM?: number;
        lipYM?: number;
        tiltDeg?: number;
        spilledMl?: number;
      }>).detail;
      if (
        typeof d.lipXM !== 'number' ||
        typeof d.lipZM !== 'number' ||
        !Number.isFinite(d.lipXM) ||
        !Number.isFinite(d.lipZM)
      ) {
        return;
      }
      const dir = (d.tiltDeg ?? 0) < 0 ? -1 : 1;
      const spillX = d.lipXM + dir * 0.035;
      if (pouringStreamRef.current) {
        renderGravitationalFluidStream({
          streamGrp: pouringStreamRef.current,
          spoutPos: new THREE.Vector3(
            d.lipXM,
            Math.max(BENCH_SURFACE_Y + 0.05, d.lipYM ?? BENCH_SURFACE_Y + 0.1),
            d.lipZM,
          ),
          targetPos: new THREE.Vector3(spillX, BENCH_SURFACE_Y, d.lipZM),
          targetSurfaceY: BENCH_SURFACE_Y,
          now: performance.now(),
          flowRateMlPerSec: 20,
          isDrippingOnly: false,
        });
      }
      const puddle = scene.getObjectByName('bench_spill_puddle') as
        | THREE.Mesh
        | undefined;
      if (puddle) {
        puddle.visible = true;
        puddle.position.set(spillX, BENCH_SURFACE_Y + 0.0006, d.lipZM);
      }
      if (handSpillHideTimer !== null) window.clearTimeout(handSpillHideTimer);
      handSpillHideTimer = window.setTimeout(() => {
        if (pouringStreamRef.current) pouringStreamRef.current.visible = false;
        const p2 = scene.getObjectByName('bench_spill_puddle') as
          | THREE.Mesh
          | undefined;
        if (p2) p2.visible = false;
        requestRender();
      }, 600);
      requestRender();
    };
    window.addEventListener('openlab:hand-pour-spill', handleHandPourSpill);

    // GĐ3 (Iron Man): phóng to 2 tay — panel dispatch 'openlab:hand-zoom'
    // {factor, midX, midZ} mỗi khung đang zoom. Zoom là DOLLY camera (KHÔNG
    // scale vật — lộ trình §6.7): tâm zoom tại vật đang chọn (nếu có),
    // không thì tại điểm giữa 2 tay. Bỏ qua khi vừa xoay/chuột thủ công
    // (< 300 ms) để tay không giật lại camera người dùng vừa chỉnh. Vòng
    // camera goal (damp λ=10) làm mượt — mỗi khung chỉ đặt lại goal.
    const handleHandZoom = (e: Event) => {
      const d = (e as CustomEvent<{
        factor?: number;
        midX?: number;
        midZ?: number;
        appliedFactor?: number;
      }>).detail;
      const factor = d.factor;
      // Báo lại factor ĐÃ ÁP thật vào detail (dispatch đồng bộ) để
      // kính lúp tính nhãn ×n + chuỗi trả 1× từ số thật, không lố
      // qua điểm gốc khi bị kẹp (P1 kiểm định 21/12). Mặc định 1 =
      // không áp gì (factor hỏng / vừa orbit chuột).
      d.appliedFactor = 1;
      if (typeof factor !== 'number' || !Number.isFinite(factor) || factor <= 0 || factor === 1) return;
      if (performance.now() - lastManualOrbitMsRef.current < 300) return;
      const f = THREE.MathUtils.clamp(factor, 0.9, 1.1);
      const target = new THREE.Vector3();
      const selId = selectedInstanceIdRef.current;
      const selObj = selId ? instanceObjectsRef.current.get(selId) : undefined;
      if (selObj) {
        target.copy(selObj.position);
      } else {
        target.set(d.midX ?? 0, BENCH_SURFACE_Y + 0.05, d.midZ ?? 0);
      }
      // 12/12/2026 (làn D): offset tính từ GOAL hiện tại (như
      // handleHandViewportRotate), không từ camera.position đang damp
      // λ=10 — tính từ camera.position thì mỗi khung goal chỉ đặt lại
      // cách camera 1/factor, camera đuổi theo được ~28%/khung ở 30 fps
      // nên tốc độ zoom thật chỉ ~0,83%/khung thay vì 3%/khung thiết kế
      // (zoom 2 tay cảm giác gần như không chạy). Từ goal: factor áp
      // đúng từng khung, damp λ=10 chỉ làm mượt.
      const goalPos = cameraGoalPosRef.current ?? camera.position;
      const offset = new THREE.Vector3().subVectors(goalPos, target);
      const next = dollyCameraOffset(
        { x: offset.x, y: offset.y, z: offset.z },
        1 / f,
        0.28,
        11.5,
      );
      const lenBefore = Math.hypot(offset.x, offset.y, offset.z);
      const lenAfter = Math.hypot(next.x, next.y, next.z);
      if (lenBefore > 1e-9 && lenAfter > 1e-9) {
        d.appliedFactor = lenBefore / lenAfter;
      }
      cameraGoalPosRef.current = new THREE.Vector3(
        target.x + next.x,
        target.y + next.y,
        target.z + next.z,
      );
      cameraGoalTargetRef.current = target.clone();
      requestRender();
    };
    window.addEventListener('openlab:hand-zoom', handleHandZoom);

    // Vòng 30b (GĐ5b, G8): xoay 2 tay — App quyết đích xoay rồi dispatch
    // 'openlab:hand-rotate-target' {instanceId} (đồng bộ, cùng tick với
    // HandEvent 'rotate' đầu tiên của phiên); viewport neo targetYawRad từ
    // rotation.y hiện tại của Object3D (như startYawRad của tcDrag) rồi
    // mỗi khung 'openlab:hand-rotate' {deltaYawRad} cộng dồn vào đích.
    // Tầng logic (App) commit yaw thưa 100 ms + commit cuối lúc kết thúc;
    // effect đồng bộ instances sẽ đặt rotation.y về giá trị logic mỗi lần
    // commit (chênh tối đa ~100 ms delta — cùng mẫu vật cầm theo tay GĐ1).
    const handleHandRotateTarget = (e: Event) => {
      const d = (e as CustomEvent<{ instanceId?: string | null }>).detail;
      const id = typeof d?.instanceId === 'string' ? d.instanceId : null;
      if (!id) {
        handRotateTargetRef.current = null;
        requestRender();
        return;
      }
      const obj = instanceObjectsRef.current.get(id);
      if (!obj) {
        handRotateTargetRef.current = null;
        return;
      }
      handRotateTargetRef.current = { instanceId: id, targetYawRad: obj.rotation.y };
      requestRender();
    };
    window.addEventListener('openlab:hand-rotate-target', handleHandRotateTarget);
    const handleHandRotate = (e: Event) => {
      const d = (e as CustomEvent<{ deltaYawRad?: number }>).detail;
      const delta = d?.deltaYawRad;
      const t = handRotateTargetRef.current;
      if (!t || typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) return;
      t.targetYawRad += delta;
      requestRender();
    };
    window.addEventListener('openlab:hand-rotate', handleHandRotate);

    // Vòng 59 (RS-S-9): dấu hiệu chặn tại vật. A3 đi qua App (effect
    // 'dispatch-rotate-blocked-sign'); G6 đi thẳng từ panel (vật đích =
    // vật đang cầm). Chỉ ghi ref + requestRender — vòng/nhãn cập nhật
    // trong updateProjectedOverlays theo khung hình.
    const handleRotateBlockedSign = (e: Event) => {
      const d = (e as CustomEvent<{ instanceId?: string | null; reason?: string | null }>).detail;
      const id = typeof d?.instanceId === 'string' ? d.instanceId : null;
      rotateBlockedSignRef.current = id ? { instanceId: id, reason: 'a3' } : null;
      requestRender();
    };
    window.addEventListener('openlab:hand-rotate-blocked-sign', handleRotateBlockedSign);
    const handleViewportRotateBlocked = (e: Event) => {
      const d = (e as CustomEvent<{ blocked?: boolean }>).detail;
      if (d?.blocked) {
        const heldId = handHeldRef.current;
        if (heldId) rotateBlockedSignRef.current = { instanceId: heldId, reason: 'g6' };
      } else if (rotateBlockedSignRef.current?.reason === 'g6') {
        rotateBlockedSignRef.current = null;
      }
      requestRender();
    };
    window.addEventListener('openlab:hand-viewport-rotate-blocked', handleViewportRotateBlocked);

    // Vòng 61 (tap-3D): App dispatch 'openlab:hand-button-press'
    // {buttonId, instanceId} khi tap tay trúng nút (reducer đã kiểm tra
    // neo). 'burner-flame' KHÔNG tới đây — App tự châm lửa đường đèn.
    // Tare: nudge nút −0,0015 z trong 120 ms (như chuột) rồi gọi
    // onQuickLabAction('tare-balance'). Quang học: gọi applyOpticalAction
    // CHUNG với chuột (cùng số, cùng thông báo, cùng âm thanh).
    const handleHandButtonPress = (e: Event) => {
      const d = (e as CustomEvent<{ buttonId?: HandButtonId; instanceId?: string }>).detail;
      const buttonId = d?.buttonId;
      const instanceId = d?.instanceId;
      if (!buttonId || typeof instanceId !== 'string') return;
      // Vòng 67: ghi bảng cạnh của nút vừa tap cho flash (kể cả burner-flame
      // do App châm lửa — cạnh chỉ sáng khi đích đang được đun thật).
      lastTapRef.current = {
        edgeIds: HAND_BUTTON_SYNAPSE_EDGES[buttonId] ?? [],
        atMs: Date.now(),
      };
      if (buttonId === 'burner-flame') return;
      const inst = instancesRef.current.find((i) => i.instanceId === instanceId);
      if (!inst) return;
      if (buttonId === 'tare') {
        const group = instanceObjectsRef.current.get(instanceId);
        const tareMesh = group?.getObjectByName('tare_button_3d');
        if (tareMesh) {
          tareMesh.position.z -= 0.0015;
          setTimeout(() => {
            tareMesh.position.z += 0.0015;
          }, 120);
        }
        onQuickLabActionRef.current?.('tare-balance', instanceId);
        requestRender();
        return;
      }
      // Vòng 68: tap nút nguồn cân → lật nguồn (không tái dùng
      // 'tare-balance' hay 'toggle-psu-power').
      if (buttonId === 'balance-power') {
        toggleBalancePower(inst);
        updateProjectedOverlays();
        requestRender();
        return;
      }
      // Vòng 75: tap chốt thả bi (instance = máng) / nút reset (instance
      // = cổng B → máng của cổng).
      if (buttonId === 'photogate-release') {
        photogateRelease(instanceId);
        updateProjectedOverlays();
        return;
      }
      if (buttonId === 'photogate-reset') {
        const trackId = inst.instanceState.attachedToInstanceId;
        if (trackId) photogateReset(trackId);
        updateProjectedOverlays();
        return;
      }
      const opticalAction =
        buttonId === 'psu-power'
          ? 'toggle-psu-power'
          : buttonId === 'psu-voltage'
            ? 'cycle-psu-voltage'
            : buttonId === 'lamp-beam-mode'
              ? 'cycle-lamp-beam-mode'
              : buttonId.startsWith('laser-beam-')
                ? 'toggle-laser-beam'
                : null;
      if (!opticalAction) return;
      const beamIndex =
        buttonId === 'laser-beam-0'
          ? 0
          : buttonId === 'laser-beam-1'
            ? 1
            : buttonId === 'laser-beam-2'
              ? 2
              : undefined;
      applyOpticalAction(inst, opticalAction, beamIndex);
      updateProjectedOverlays();
      requestRender();
    };
    window.addEventListener('openlab:hand-button-press', handleHandButtonPress);

    // GĐ1 14/12/2026: App chuyển tiếp effect dwell/slider của reducer
    // — viewport chỉ ghi ref + requestRender (vòng/nhãn vẽ theo khung).
    const handleHandButtonDwell = (e: Event) => {
      const d = (e as CustomEvent<{
        buttonId?: string;
        instanceId?: string;
        progress?: number | null;
      }>).detail;
      if (!d || typeof d.instanceId !== 'string' || d.progress === null || d.progress === undefined) {
        handDwellRef.current = null;
      } else {
        handDwellRef.current = {
          buttonId: String(d.buttonId ?? ''),
          instanceId: d.instanceId,
          progress: Math.max(0, Math.min(1, d.progress)),
        };
      }
      requestRender();
    };
    window.addEventListener('openlab:hand-button-dwell', handleHandButtonDwell);
    const handleHandSliderDragState = (e: Event) => {
      const d = (e as CustomEvent<{
        sliderId?: string;
        instanceId?: string;
        active?: boolean;
        value?: number;
      }>).detail;
      if (!d || typeof d.instanceId !== 'string' || d.active !== true) {
        handSliderDragRef.current = null;
      } else {
        handSliderDragRef.current = {
          sliderId: String(d.sliderId ?? ''),
          instanceId: d.instanceId,
          active: true,
          value: typeof d.value === 'number' ? d.value : 0,
        };
      }
      requestRender();
    };
    window.addEventListener('openlab:hand-slider-drag-state', handleHandSliderDragState);
    // Iron Man Ngày 3: App chuyển tiếp effect kéo dây/dwell van —
    // viewport chỉ ghi ref + 1 nhãn gợi ý (trần ≤3 nhãn).
    const handleHandWireDragState = (e: Event) => {
      const d = (e as CustomEvent<{
        active?: boolean;
        source?: { instanceId: string; terminalId: string; labelShortVi: string } | null;
        hover?: HandWireHover | null;
      }>).detail;
      if (!d || d.active !== true || !d.source) {
        handWireDragRef.current = null;
        setActiveDockHint(null);
      } else {
        handWireDragRef.current = { source: d.source, hover: d.hover ?? null };
        const hover = d.hover;
        setActiveDockHint(
          hover?.kind === 'valid'
            ? `${d.source.labelShortVi} → ${hover.anchor.labelShortVi}`
            : hover?.kind === 'ambiguous'
              ? translate(langRef.current, 'layout.handWireAmbiguous')
              : hover?.kind === 'invalid'
                ? translate(
                    langRef.current,
                    hover.reason === 'same-instance' ? 'vp.w.selfWire' : 'vp.w.wireExists',
                  )
                : d.source.labelShortVi,
        );
      }
      requestRender();
    };
    window.addEventListener('openlab:hand-wire-drag-state', handleHandWireDragState);
    const handleHandValveDwell = (e: Event) => {
      const d = (e as CustomEvent<{
        valveId?: string;
        instanceId?: string;
        progress?: number | null;
      }>).detail;
      if (!d || typeof d.instanceId !== 'string' || d.progress === null || d.progress === undefined) {
        handValveDwellRef.current = null;
      } else {
        handValveDwellRef.current = {
          valveId: String(d.valveId ?? ''),
          instanceId: d.instanceId,
          progress: Math.max(0, Math.min(1, d.progress)),
        };
      }
      requestRender();
    };
    window.addEventListener('openlab:hand-valve-dwell', handleHandValveDwell);
    // Iron Man Ngày 4: nhảy nấc núm theo chiều vặn cổ tay — chốt qua
    // đúng state chuột cycle ghi, kẹp hai đầu dải (không vòng tròn,
    // không giá trị giữa nấc). Đang ở đầu dải thì im lặng.
    const handleHandKnobStep = (e: Event) => {
      const d = (e as CustomEvent<{
        buttonId?: string;
        instanceId?: string;
        direction?: number;
      }>).detail;
      if (!d || typeof d.instanceId !== 'string') return;
      const direction = d.direction === -1 ? -1 : 1;
      const inst = instancesRef.current.find((i) => i.instanceId === d.instanceId);
      const updateState = onUpdateInstanceStateRef.current;
      if (!inst || !updateState) return;
      if (d.buttonId === 'psu-voltage') {
        const steps = [3, 6, 9, 12];
        const curV =
          typeof inst.instanceState.voltageStepV === 'number' && inst.instanceState.voltageStepV > 0
            ? inst.instanceState.voltageStepV
            : (inst.instanceState.supplyVoltageV ?? 12);
        const curIdx = steps.findIndex((v) => Math.abs(v - curV) < 1.2);
        const nextIdx = Math.min(
          steps.length - 1,
          Math.max(0, (curIdx >= 0 ? curIdx : steps.length - 1) + direction),
        );
        const nextV = steps[nextIdx] ?? curV;
        if (nextV === curV) return;
        labSoundEngine.play('caliper-slide', 0.85);
        const msg = translate(langRef.current, 'vp.n2.psu6Volt', {
          v: formatLocalizedNumber(nextV, 1, langRef.current),
        });
        updateState(
          inst.instanceId,
          { supplyVoltageV: nextV, voltageStepV: nextV, voltageSetting: nextV, isPoweredOn: true },
          msg,
        );
        appendLabEventLogRef.current(LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN, msg, {
          workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
          feedbackKey: 'vp.n2.psu6Volt',
        });
      } else if (d.buttonId === 'lamp-beam-mode') {
        const cycleOrder: Array<{
          exp: 'laser_rays' | 'f_object';
          bm: 'single' | 'double' | 'triple' | 'bundle' | 'divergent' | 'f_rays';
          labelKey: string;
        }> = [
          { exp: 'laser_rays', bm: 'single', labelKey: 'vp.u.beamSingle' },
          { exp: 'laser_rays', bm: 'double', labelKey: 'vp.u.beamDouble' },
          { exp: 'laser_rays', bm: 'triple', labelKey: 'vp.u.beamTriple' },
          { exp: 'laser_rays', bm: 'bundle', labelKey: 'vp.u.beamBundle' },
          { exp: 'laser_rays', bm: 'divergent', labelKey: 'vp.u.beamDivergent' },
          { exp: 'f_object', bm: 'f_rays', labelKey: 'vp.u.beamF' },
        ];
        const curBm = inst.instanceState.beamMode ?? 'triple';
        const curIdx = cycleOrder.findIndex((c) => c.bm === curBm);
        const nextIdx = Math.min(
          cycleOrder.length - 1,
          Math.max(0, (curIdx >= 0 ? curIdx : 2) + direction),
        );
        const nextMode = cycleOrder[nextIdx] ?? cycleOrder[2];
        if (!nextMode || nextMode.bm === curBm) return;
        labSoundEngine.play('caliper-slide', 0.95);
        const msg = translate(langRef.current, 'vp.n2.shutter', {
          label: translate(langRef.current, nextMode.labelKey),
        });
        updateState(
          inst.instanceId,
          { experimentMode: nextMode.exp, beamMode: nextMode.bm },
          msg,
        );
        appendLabEventLogRef.current(LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN, msg, {
          workflowId: experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
          feedbackKey: 'vp.n2.shutter',
        });
      } else {
        return;
      }
      updateProjectedOverlays();
      requestRender();
    };
    window.addEventListener('openlab:hand-knob-step', handleHandKnobStep);
    const handleHandKnobState = (e: Event) => {
      const d = (e as CustomEvent<{
        active?: boolean;
        buttonId?: string | null;
        instanceId?: string | null;
        clutchNeeded?: boolean;
      }>).detail;
      if (!d || d.active !== true || !d.buttonId || !d.instanceId) {
        handKnobRef.current = null;
        setActiveDockHint(null);
      } else {
        handKnobRef.current = {
          buttonId: d.buttonId,
          instanceId: d.instanceId,
          clutchNeeded: d.clutchNeeded === true,
        };
        setActiveDockHint(
          d.clutchNeeded === true
            ? translate(langRef.current, 'layout.handKnobClutch')
            : null,
        );
      }
      requestRender();
    };
    window.addEventListener('openlab:hand-knob-state', handleHandKnobState);
    // Iron Man Ngày 4: đúng 1 nhãn chỉ tay qua dock hint (trần ≤3 nhãn).
    const handleHandPointLabel = (e: Event) => {
      const d = (e as CustomEvent<{ label?: string | null }>).detail;
      setActiveDockHint(d?.label ?? null);
      requestRender();
    };
    window.addEventListener('openlab:hand-point-label', handleHandPointLabel);

    // Vòng 75: nút thả/đặt lại trong inspector (DeviceControlInspector
    // phát CustomEvent kèm trackInstanceId).
    const handlePhotogateRelease = (e: Event) => {
      const d = (e as CustomEvent<{ trackInstanceId?: string }>).detail;
      if (typeof d?.trackInstanceId === 'string') photogateRelease(d.trackInstanceId);
    };
    const handlePhotogateReset = (e: Event) => {
      const d = (e as CustomEvent<{ trackInstanceId?: string }>).detail;
      if (typeof d?.trackInstanceId === 'string') photogateReset(d.trackInstanceId);
    };
    window.addEventListener('openlab:photogate-release', handlePhotogateRelease);
    window.addEventListener('openlab:photogate-reset', handlePhotogateReset);

    // Vòng 67: tare thật (tap tay + chuột nút cân đều qua handler App) →
    // mốc cho self-loop SYN-BAL-TAR + flash như tap tare.
    const handleTareV67 = (e: Event) => {
      const d = (e as CustomEvent<{ instanceId?: string; atMs?: number }>).detail;
      if (!d?.instanceId) return;
      lastTareAtRef.current.set(d.instanceId, d.atMs ?? Date.now());
      lastTapRef.current = { edgeIds: ['SYN-BAL-TAR'], atMs: Date.now() };
    };
    window.addEventListener('openlab:tare', handleTareV67);

    // Vòng 67: mức exploded từ HandCameraPanel (gắn vào vật đang cầm).
    const handleExplodeV67 = (e: Event) => {
      const d = (e as CustomEvent<ExplodeEventDetail>).detail;
      explodeTRef.current = Math.max(0, Math.min(1, d?.t ?? 0));
      requestRender();
    };
    window.addEventListener(EXPLODE_EVENT, handleExplodeV67);

    // Vòng 51: xoay KHUNG NHÌN 2 tay — panel phát
    // 'openlab:hand-viewport-rotate' {deltaYawDeg} mỗi khung đang xoay
    // (deltaYawDeg: > 0 = ngược chiều kim đồng hồ nhìn từ trên xuống =
    // quẹo trái; P > 0 → Δyaw < 0 = quẹo phải). CHỈ quay offset của goal
    // quanh target goal hiện tại (bench centre mặc định) qua
    // rotateCameraOffset (yaw, pitch = 0) — giữ nguyên khoảng cách/cao độ,
    // không pitch/dolly/quán tính. Home = azimuth của goal offset lúc bắt
    // đầu phiên; kẹp ±120°/phiên bằng clampViewportRotateDelta (hàm thuần,
    // xem trên). Bỏ qua < 300 ms sau orbit thủ công (cùng mẫu zoom tay
    // GĐ3); chip hướng + góc tích lũy tính từ góc đã áp (không tin delta
    // panel mù — 2 lớp kẹp lệch tối đa 18°, xem doc V51 §5).
    const handleHandViewportRotate = (e: Event) => {
      const d = (e as CustomEvent<{ deltaYawDeg?: number }>).detail;
      const deltaDeg = d?.deltaYawDeg;
      if (typeof deltaDeg !== 'number' || !Number.isFinite(deltaDeg) || deltaDeg === 0) return;
      if (performance.now() - lastManualOrbitMsRef.current < 300) return;
      const target = cameraGoalTargetRef.current
        ? cameraGoalTargetRef.current.clone()
        : orbit.target.clone();
      const goalPos = cameraGoalPosRef.current ?? camera.position.clone();
      const offset = new THREE.Vector3().subVectors(goalPos, target);
      let home = viewportRotateHomeRef.current;
      if (!home) {
        home = { homeYawRad: Math.atan2(offset.x, offset.z), accumulatedDeg: 0 };
        viewportRotateHomeRef.current = home;
      }
      const appliedDeg = clampViewportRotateDelta(home.accumulatedDeg, deltaDeg);
      if (appliedDeg === 0) {
        // Đã chạm biên — cập nhật chip (hết cỡ) rồi dừng, không xoay thêm.
        setViewportRotateChip({
          dir: home.accumulatedDeg > 0 ? 'left' : 'right',
          deg: Math.round(Math.abs(home.accumulatedDeg)),
          atEdge: true,
        });
        return;
      }
      const next = rotateCameraOffset(
        { x: offset.x, y: offset.y, z: offset.z },
        (appliedDeg * Math.PI) / 180,
        0,
      );
      cameraGoalPosRef.current = new THREE.Vector3(
        target.x + next.x,
        target.y + next.y,
        target.z + next.z,
      );
      cameraGoalTargetRef.current = target.clone();
      home.accumulatedDeg += appliedDeg;
      viewportRotateActiveUntilRef.current = performance.now() + 250;
      const flashDir = appliedDeg > 0 ? 'left' : 'right';
      if (handFuncEnabled() && viewportRotateFlashDirRef.current !== flashDir) {
        viewportRotateFlashDirRef.current = flashDir;
        setViewportRotateFlash({ dir: flashDir, key: performance.now() });
      }
      setViewportRotateChip({
        dir: home.accumulatedDeg > 0 ? 'left' : 'right',
        deg: Math.round(Math.abs(home.accumulatedDeg)),
        atEdge: Math.abs(home.accumulatedDeg) >= 120,
      });
      requestRender();
    };
    window.addEventListener('openlab:hand-viewport-rotate', handleHandViewportRotate);
    const handleHandViewportRotateEnd = () => {
      // Kết thúc phiên xoay → xóa home (phiên sau lấy home mới) + ẩn chip
      // sau ~1 s (người dùng kịp đọc góc cuối). Timeout cũ bị hủy khi có
      // phiên xoay mới (handler trên không xóa timeout — chip mới ghi đè).
      viewportRotateHomeRef.current = null;
      viewportRotateFlashDirRef.current = null;
      if (viewportRotateChipTimeoutRef.current !== null) {
        clearTimeout(viewportRotateChipTimeoutRef.current);
      }
      viewportRotateChipTimeoutRef.current = setTimeout(() => {
        setViewportRotateChip(null);
        viewportRotateChipTimeoutRef.current = null;
      }, 1000);
    };
    window.addEventListener('openlab:hand-viewport-rotate-end', handleHandViewportRotateEnd);

    // GĐ4 (thắng 7): camera tay bật → thẻ hướng dẫn tự thu thành pill
    // (guideForceCollapsed — tiền lệ Vòng 19: một cột chỉ một panel mở
    // rộng); tắt → trả lại theo lựa chọn tay.
    const handleHandCameraState = (e: Event) => {
      const d = (e as CustomEvent<{ on?: boolean }>).detail;
      setHandCameraOn(d?.on === true);
    };
    window.addEventListener('openlab:hand-camera-state', handleHandCameraState);

    // Vòng 16 §3 (C-20): ngộ nhận kích hoạt (1 lần/mount, engine phát qua
    // tryTriggerMisconceptionOnce) → ghi LabEventLog để autoGrader trừ điểm
    // theo loại ngộ nhận. Ghi qua appendLabEventLogRef (ref tránh deps).
    // workflowId lấy tại thời điểm log (workflow đang chạy) để grader quy
    // đúng bài; không có workflow đang chạy thì grader bỏ qua event này.
    const handleMisconceptionTriggered = (e: Event) => {
      const d = (e as CustomEvent<{ condition?: unknown }>).detail;
      if (typeof d?.condition !== 'string' || d.condition === '') return;
      const activeWorkflowId = experimentWorkflowEngine.getActiveWorkflow()?.workflowId;
      appendLabEventLogRef.current(
        LAB_EVENT_MISCONCEPTION_TRIGGERED,
        `Ngộ nhận: ${d.condition}.`,
        {
          condition: d.condition,
          ...(activeWorkflowId ? { workflowId: activeWorkflowId } : {}),
        },
      );
    };
    window.addEventListener('openlab:misconception-triggered', handleMisconceptionTriggered);

    requestRender();

    return () => {
      if (resizeLoopRaf !== null) cancelAnimationFrame(resizeLoopRaf);
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('transitionrun', handleTransitionRun);
      window.removeEventListener('transitionend', handleTransitionEnd);
      window.removeEventListener('openlab:neural-drag-preview', handleNeuralDragPreview);
      window.removeEventListener('openlab:neural-drag-drop', handleNeuralDragDrop);
      window.removeEventListener('openlab:confirm-volume-reading', handleConfirmVolumeReading);
      window.removeEventListener('openlab:cylinder-drop-check', handleCylinderDropCheck);
      window.removeEventListener('openlab:hand-redock-check', handleHandRedockCheck);
      window.removeEventListener('openlab:hand-cursor', handleHandCursor);
      window.removeEventListener('openlab:hand-grab-state', handleHandGrabState);
      window.removeEventListener('openlab:hand-pour-spill', handleHandPourSpill);
      window.removeEventListener('openlab:hand-zoom', handleHandZoom);
      window.removeEventListener('openlab:hand-rotate-target', handleHandRotateTarget);
      window.removeEventListener('openlab:hand-rotate-blocked-sign', handleRotateBlockedSign);
      window.removeEventListener('openlab:hand-viewport-rotate-blocked', handleViewportRotateBlocked);
      window.removeEventListener('openlab:hand-rotate', handleHandRotate);
      // Vòng 61 (tap-3D): gỡ listener nút bấm tay.
      window.removeEventListener('openlab:hand-button-press', handleHandButtonPress);
      window.removeEventListener('openlab:hand-button-dwell', handleHandButtonDwell);
      window.removeEventListener('openlab:hand-slider-drag-state', handleHandSliderDragState);
      window.removeEventListener('openlab:hand-wire-drag-state', handleHandWireDragState);
      window.removeEventListener('openlab:hand-valve-dwell', handleHandValveDwell);
      window.removeEventListener('openlab:hand-knob-step', handleHandKnobStep);
      window.removeEventListener('openlab:hand-knob-state', handleHandKnobState);
      window.removeEventListener('openlab:hand-point-label', handleHandPointLabel);
      window.removeEventListener('openlab:photogate-release', handlePhotogateRelease);
      window.removeEventListener('openlab:photogate-reset', handlePhotogateReset);
      window.removeEventListener('openlab:tare', handleTareV67);
      window.removeEventListener(EXPLODE_EVENT, handleExplodeV67);
      // Vòng 51: gỡ listener xoay khung nhìn + hủy timeout ẩn chip.
      window.removeEventListener('openlab:hand-viewport-rotate', handleHandViewportRotate);
      window.removeEventListener('openlab:hand-viewport-rotate-end', handleHandViewportRotateEnd);
      if (viewportRotateChipTimeoutRef.current !== null) {
        clearTimeout(viewportRotateChipTimeoutRef.current);
        viewportRotateChipTimeoutRef.current = null;
      }
      window.removeEventListener('openlab:hand-camera-state', handleHandCameraState);
      window.removeEventListener('openlab:misconception-triggered', handleMisconceptionTriggered);
      if (neuralDragPreviewGroupRef.current) {
        scene.remove(neuralDragPreviewGroupRef.current.root);
        OpenLabAssetLoader.disposeObject3D(neuralDragPreviewGroupRef.current.root);
        neuralDragPreviewGroupRef.current = null;
      }
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);
      renderer.domElement.removeEventListener('dblclick', handleDblClick);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      stopMouseInterventionTracking();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      transformControls.dispose();
      orbit.dispose();
      instanceObjectsRef.current.clear();
      OpenLabAssetLoader.disposeObject3D(scene);
      epistemicHologramRenderer.dispose();
      inSituMicroscopicLens.dispose();
      renderer.dispose();
    };
  }, []);

  // 2. Sync Layer Visibility from parent toolbar buttons into the single unified coordinate helper
  useEffect(() => {
    if (showGrid || showAxes) {
      handleUpdateCoordSettings({
        ...(showGrid ? { showFloorGrid: true } : {}),
        ...(showAxes
          ? {
              showWorldAxes: true,
              showOriginMarker: true,
              showAxisLabels: true,
              showNumericTicks: true,
            }
          : {}),
      });
    }
  }, [showGrid, showAxes, handleUpdateCoordSettings]);

  // 3. Sync Scene Instances & Single-Asset Inspection Mode
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    let isCancelled = false;

    // Vòng 61 (tap-3D): tính lại neo nút 3D từ scene graph — vật dời/xoay
    // thì neo xoay theo (không hardcode tọa độ bàn). Chỉ instance trên bàn
    // mới có neo (xem buildHandButtonAnchors).
    const rebuildHandButtonAnchors = () => {
      const anchors = buildHandButtonAnchors(
        instances,
        (inst) => assetsMap.get(inst.assetId)?.geometry.proceduralArchetype,
        (instanceId) => instanceObjectsRef.current.get(instanceId),
        BENCH_SURFACE_Y,
      );
      // Vòng 75: neo nút photogate bổ sung tại viewport (chunk lazy):
      // chốt thả trên máng (trên bàn) + nút reset trên cổng B đang gắn
      // khấc B. Cầu r = 0,026 m như các nút tap-3D khác.
      const pgShape = {
        kind: 'sphere' as const,
        radiusM: HAND_BUTTON_HIT_RADIUS_M,
        halfHeightM: HAND_BUTTON_SPHERE_HALF_HEIGHT_M,
      };
      const pgV = new THREE.Vector3();
      for (const inst of instances) {
        if (!inst.visible) continue;
        const arch = assetsMap.get(inst.assetId)?.geometry.proceduralArchetype;
        const isTrack =
          arch === 'inclined-track' && inst.instanceState.attachmentSlot === 'bench';
        const isGateB =
          inst.assetId === 'OL3D-EQP-PHO-0002' &&
          inst.instanceState.attachmentSlot === 'photogate-notch-B';
        if (!isTrack && !isGateB) continue;
        const group = instanceObjectsRef.current.get(inst.instanceId);
        const mesh = group?.getObjectByName(isTrack ? 'release_pin' : 'reset_button');
        if (!group || !mesh) continue;
        group.updateWorldMatrix(true, true);
        mesh.getWorldPosition(pgV);
        const buttonId = isTrack ? 'photogate-release' : 'photogate-reset';
        anchors.push({
          buttonId,
          instanceId: inst.instanceId,
          x: pgV.x,
          heightM: pgV.y - BENCH_SURFACE_Y,
          z: pgV.z,
          yawRad: inst.transform.rotationRad[1],
          shape: pgShape,
          synapseEdgeIds: HAND_BUTTON_SYNAPSE_EDGES[buttonId],
        });
      }
      handButtonAnchorsRef.current = anchors;
      onHandButtonAnchorsRef.current?.(anchors);
      // GĐ1 P1-1: neo slider cùng nhịp sync (vật dời/xoay → neo theo).
      const sliderAnchors = buildHandSliderAnchors(
        instances,
        (inst) => assetsMap.get(inst.assetId)?.geometry.proceduralArchetype,
        (instanceId) => instanceObjectsRef.current.get(instanceId),
        BENCH_SURFACE_Y,
      );
      handSliderAnchorsRef.current = sliderAnchors;
      onHandSliderAnchorsRef.current?.(sliderAnchors);
      // Iron Man Ngày 3: neo cọc dây (bảng terminal + dây hiện tại)
      // và neo van cùng nhịp sync.
      const terminalAnchors = buildHandTerminalAnchors(
        instances,
        (inst) => assetsMap.get(inst.assetId)?.geometry.proceduralArchetype,
        BENCH_SURFACE_Y,
        circuitWiresRef.current,
      );
      handTerminalAnchorsRef.current = terminalAnchors;
      onHandTerminalAnchorsRef.current?.(terminalAnchors);
      const valveAnchors = buildHandValveAnchors(
        instances,
        (inst) => assetsMap.get(inst.assetId)?.geometry.proceduralArchetype,
        (instanceId) => instanceObjectsRef.current.get(instanceId),
        BENCH_SURFACE_Y,
      );
      handValveAnchorsRef.current = valveAnchors;
      onHandValveAnchorsRef.current?.(valveAnchors);
    };

    async function syncSceneObjects() {
      if (!scene) return;

      if (benchGroupRef.current) {
        benchGroupRef.current.visible = viewMode === 'lab-scene';
      }
      if (transporterPortalRef.current) {
        transporterPortalRef.current.visible = viewMode === 'lab-scene';
      }

      if (singleAssetGroupRef.current) {
        scene.remove(singleAssetGroupRef.current);
        OpenLabAssetLoader.disposeObject3D(singleAssetGroupRef.current);
        singleAssetGroupRef.current = null;
      }

      if (viewMode === 'single-asset') {
        instanceObjectsRef.current.forEach((obj) => {
          obj.visible = false;
        });
        if (transformRef.current) {
          transformRef.current.detach();
        }

        const activeInst = instances.find((i) => i.instanceId === selectedInstanceId);
        const targetAsset =
          selectedCatalogAsset ??
          (activeInst ? assetsMap.get(activeInst.assetId) : null) ??
          Array.from(assetsMap.values())[0];

        if (targetAsset) {
          setLoadingCount((c) => c + 1);
          const loaded = await openLabAssetLoader.loadInstanceMesh(targetAsset);
          setLoadingCount((c) => Math.max(0, c - 1));
          if (isCancelled) return;

          const previewGroup = loaded.root;
          previewGroup.position.set(0, BENCH_SURFACE_Y, 0);
          previewGroup.scale.set(1.45, 1.45, 1.45);
          scene.add(previewGroup);
          singleAssetGroupRef.current = previewGroup;
        }
        requestRenderRef.current();
        return;
      }

      const currentIds = new Set(instances.map((i) => i.instanceId));
      for (const [instId, obj] of instanceObjectsRef.current.entries()) {
        if (!currentIds.has(instId)) {
          if (transformRef.current?.object === obj) {
            transformRef.current.detach();
          }
          scene.remove(obj);
          OpenLabAssetLoader.disposeObject3D(obj);
          instanceObjectsRef.current.delete(instId);
        }
      }

      for (const inst of instances) {
        const asset = assetsMap.get(inst.assetId);
        if (!asset) continue;

        let group = instanceObjectsRef.current.get(inst.instanceId);
        // Nếu sản phẩm vừa được cập nhật thông số hoặc nạp đè bằng file .HTML (assetVersion mới), hủy mesh cũ và dựng lại tại chỗ!
        if (group && group.userData.assetVersion !== asset.assetVersion) {
          if (transformRef.current?.object === group) {
            transformRef.current.detach();
          }
          scene.remove(group);
          OpenLabAssetLoader.disposeObject3D(group);
          instanceObjectsRef.current.delete(inst.instanceId);
          group = undefined;
        }
        if (!group) {
          setLoadingCount((c) => c + 1);
          const loaded = await openLabAssetLoader.loadInstanceMesh(asset);
          setLoadingCount((c) => Math.max(0, c - 1));
          if (isCancelled) return;

          group = loaded.root;
          group.userData.instanceId = inst.instanceId;
          group.userData.assetId = inst.assetId;
          group.userData.assetVersion = asset.assetVersion;
          // Đặt thiết bị chuẩn anchor 'base-center' lên mặt bàn tại worldY = BENCH_SURFACE_Y + localOffsetY
          group.position.set(
            inst.transform.positionM[0],
            BENCH_SURFACE_Y + inst.transform.positionM[1],
            inst.transform.positionM[2],
          );
          scene.add(group);
          instanceObjectsRef.current.set(inst.instanceId, group);
        } else if (group.parent !== scene) {
          scene.add(group);
        }

        group.visible = inst.visible;
        const isPourAnimating =
          activePourAnimRef.current &&
          (activePourAnimRef.current.sourceId === inst.instanceId ||
            activePourAnimRef.current.targetId === inst.instanceId);
        const isDispenseAnimating =
          activeDispenseAnimRef.current &&
          (activeDispenseAnimRef.current.targetId === inst.instanceId ||
            activeDispenseAnimRef.current.dispenserId === inst.instanceId);

        if (!isPourAnimating) {
          group.rotation.y = inst.transform.rotationRad[1];
        }
        group.scale.set(
          inst.transform.displayScale[0],
          inst.transform.displayScale[1],
          inst.transform.displayScale[2],
        );

        const prevLiqScaleY = group.getObjectByName('liquid_surface')?.scale.y;
        applyInstanceStateToObject3D(group, inst, asset);
        if (
          (isPourAnimating || isDispenseAnimating) &&
          prevLiqScaleY !== undefined
        ) {
          const liqSurf = group.getObjectByName('liquid_surface');
          if (liqSurf) {
            liqSurf.scale.y = prevLiqScaleY;
          }
        }
      }

      // 3B. Rebuild Live 3D Optical Bench Assembly Overlay (Power Cables + Ray-Tracing + Focal Points + Virtual Image Ghost)
      const optGroup = opticalAssemblyGroupRef.current;
      if (optGroup) {
        while (optGroup.children.length > 0) {
          const ch = optGroup.children[0];
          optGroup.remove(ch);
          OpenLabAssetLoader.disposeObject3D(ch);
        }

        const benchInst = instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-bench',
        );
        const lampInst = instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-lamp',
        );
        const fObjInst = instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'frosted-f-object',
        );
        const lensInst = instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-lens',
        );
        const screenInst = instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-screen',
        );
        const psuInst = instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-power-supply',
        );

        // B. Dây nối mạch điện tường minh (Vòng 13, 1c): duyệt scene.circuitWires,
        // vẽ mỗi dây bằng TubeGeometry trên CatmullRomCurve3 giữa 2 vị trí
        // terminal thế giới (đọc live từ mesh terminal_* — không hard-code
        // cặp thiết bị). Đỏ cho phía pos/v/10a, đen cho phía com/neg.
        // Vòng 14 (3a): dây dài > 0,70 m vẽ đứt nét (solver vẫn coi là chưa
        // cắm); chip hover terminal đầu mút hiện thêm dòng cảnh báo
        // solver.wiring.cableTooLong đã dịch.
        {
          const wireGroundY = BENCH_SURFACE_Y + 0.0022 + 0.001;
          // Vòng 67 §2.5: lưu curve dây cho xung dọc dây (khung animation).
          wireCurvesRef.current = [];
          for (const wire of circuitWires) {
            const fromInst = instancesRef.current.find(
              (i) => i.instanceId === wire.from.instanceId,
            );
            const toInst = instancesRef.current.find(
              (i) => i.instanceId === wire.to.instanceId,
            );
            if (
              !fromInst?.visible ||
              fromInst.instanceState.attachmentSlot === 'shelf' ||
              !toInst?.visible ||
              toInst.instanceState.attachmentSlot === 'shelf'
            ) {
              continue;
            }
            const fromGroup = instanceObjectsRef.current.get(wire.from.instanceId);
            const toGroup = instanceObjectsRef.current.get(wire.to.instanceId);
            if (!fromGroup || !toGroup) continue;
            const fromMesh = fromGroup.getObjectByName(
              `terminal_${wire.from.terminalId}`,
            );
            const toMesh = toGroup.getObjectByName(
              `terminal_${wire.to.terminalId}`,
            );
            if (!fromMesh || !toMesh) continue;
            const start = fromMesh.getWorldPosition(new THREE.Vector3());
            const end = toMesh.getWorldPosition(new THREE.Vector3());
            const lengthM = start.distanceTo(end);
            const tooLong = lengthM > MAX_ELECTRICAL_CABLE_LENGTH_M;
            // Vòng 67 §2.5: dây sống khi cạnh điện tương ứng LIVE + đúng
            // cặp instance; dây quá dài không bao giờ live. Emissive màu
            // loại cạnh; xung dọc dây chạy trong vòng lặp animation.
            const liveEdgeId = tooLong
              ? undefined
              : wireLiveEdgeId(wire, liveEdgeResultRef.current.live, instances);
            const wireLive =
              !tooLong &&
              isWireLive(wire, liveEdgeResultRef.current.live, instances, tooLong);
            const liveEdgeType = liveEdgeId
              ? NEURAL_SYNAPSE_EDGES.find((e) => e.id === liveEdgeId)?.type
              : undefined;
            const wireMat = new THREE.MeshStandardMaterial({
              color: wire.color === 'red' ? 0xef4444 : 0x0f172a,
              roughness: 0.35,
              metalness: 0.1,
              emissive:
                wireLive && liveEdgeType
                  ? new THREE.Color(SYNAPSE_META[liveEdgeType].color)
                  : new THREE.Color(0x000000),
              emissiveIntensity: wireLive ? 0.9 : 0,
            });
            const sagY = Math.max(
              wireGroundY,
              Math.min(start.y, end.y) - 0.03,
            );
            const midA = start.clone().lerp(end, 0.33);
            midA.y = sagY;
            const midB = start.clone().lerp(end, 0.66);
            midB.y = sagY;
            const curveRaw = new THREE.CatmullRomCurve3([
              start,
              midA,
              midB,
              end,
            ]);
            const pts = curveRaw.getPoints(36);
            for (const pt of pts) {
              pt.y = Math.max(wireGroundY, pt.y);
            }
            const curve = new THREE.CatmullRomCurve3(pts);
            wireCurvesRef.current.push({ curve, wire, tooLong });
            if (tooLong) {
              // Vòng 14 (3a): dây quá dài (> 0,70 m) vẽ ĐỨT NÉT thay cho vẽ
              // mờ — solver vẫn coi là chưa cắm; tiền lệ LineDashedMaterial
              // ở addDashedVirtualRay (tia ảo thấu kính).
              const lineGeo = new THREE.BufferGeometry().setFromPoints(
                curve.getPoints(36),
              );
              const lineMat = new THREE.LineDashedMaterial({
                color: wire.color === 'red' ? 0xef4444 : 0x0f172a,
                dashSize: 0.008,
                gapSize: 0.006,
                transparent: true,
                opacity: 0.9,
              });
              const dashedLine = new THREE.Line(lineGeo, lineMat);
              dashedLine.computeLineDistances();
              optGroup.add(dashedLine);
            } else {
              const wireMesh = new THREE.Mesh(
                new THREE.TubeGeometry(curve, 36, 0.0022, 8, false),
                wireMat,
              );
              optGroup.add(wireMesh);
            }
          }
        }

        // B. Real-Time Double-Surface Snell's Law Ray-Tracing, Volumetric Tyndall Glow, Photons & Virtual Image Ghost
        const anyOpticalInst =
          lensInst ?? lampInst ?? benchInst ?? screenInst ?? psuInst;
        const ambientLvl = anyOpticalInst?.instanceState.ambientLightLevel ?? 45;
        const hemiLight = scene.getObjectByName('env_hemi_light') as
          | THREE.HemisphereLight
          | undefined;
        const keyLight = scene.getObjectByName('env_key_light') as
          | THREE.DirectionalLight
          | undefined;
        if (anyOpticalInst && hemiLight && keyLight) {
          const factor = THREE.MathUtils.clamp(ambientLvl / 55, 0.14, 1.45);
          hemiLight.intensity = 0.65 * factor;
          keyLight.intensity = 1.15 * factor;
        }

        const prismInst = instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-prism',
        );

        // Vòng 66 (C2, QĐ-29): sáng/tắt đọc từ isLampLit do reconcile
        // (solveWiredCircuit — luật A) ghi. Trước đây block này tự tính
        // từ điện áp nguồn thô (ngưỡng 2,5 V, không chia áp, không kiểm tầm
        // với 0,70 m) nên tia sáng có thể vẽ khi đèn thật đã tối.
        const isLampLit = lampInst?.instanceState.isLampLit === true;

        if (lampInst && isLampLit) {
          // P03: Gốc tia sáng xuất phát đúng từ tọa độ 3D thực tế của đèn (không bị ray cướp tọa độ)
          const axisY =
            BENCH_SURFACE_Y +
            (lampInst.transform.positionM[1] ?? 0) +
            OPTICAL_BENCH_AXIS_Y;
          const axisZ = lampInst.transform.positionM[2];

          const lampApertureX = lampInst.transform.positionM[0] + 0.048;

          // Kiểm tra xem Lăng kính (optical-prism) có nằm chắn ngang đường truyền của chùm tia hay không
          const prismX = prismInst ? prismInst.transform.positionM[0] : null;
          const prismZ = prismInst ? prismInst.transform.positionM[2] : null;
          const prismY = prismInst
            ? BENCH_SURFACE_Y + (prismInst.transform.positionM[1] ?? 0) + 0.101
            : null;
          const isPrismInBeam = Boolean(
            prismInst &&
            prismX !== null &&
            prismZ !== null &&
            prismY !== null &&
            prismX > lampApertureX + 0.03 &&
            Math.abs(prismZ - axisZ) <= 0.032 &&
            Math.abs(prismY - axisY) <= 0.042,
          );

          // Kiểm tra xem Thấu kính (optical-lens) có nằm chắn ngang đường truyền của chùm tia hay không
          const lensActualX = lensInst ? lensInst.transform.positionM[0] : null;
          const lensActualZ = lensInst ? lensInst.transform.positionM[2] : null;
          const lensActualY = lensInst
            ? BENCH_SURFACE_Y +
              (lensInst.transform.positionM[1] ?? 0) +
              OPTICAL_BENCH_AXIS_Y
            : null;
          const isLensInBeam = Boolean(
            lensInst &&
            lensActualX !== null &&
            lensActualZ !== null &&
            lensActualY !== null &&
            lensActualX > lampApertureX + 0.03 &&
            Math.abs(lensActualZ - axisZ) <= 0.035 &&
            Math.abs(lensActualY - axisY) <= 0.038,
          );

          const lensX = isLensInBeam && lensActualX !== null
            ? lensActualX
            : lampApertureX + 0.25;
          const fObjX = fObjInst
            ? fObjInst.transform.positionM[0]
            : lampApertureX + 0.08;
          const screenX = screenInst
            ? screenInst.transform.positionM[0] - 0.002
            : benchInst
              ? benchInst.transform.positionM[0] + 0.42
              : lampApertureX + 0.55;

          // Quy tắc vật lý: Nếu thấu kính KHÔNG nằm trên luồng sáng (hoặc để lệch ra ngoài),
          // tia sáng truyền thẳng tắp qua không khí ('flat_inf')!
          const profileId: OpticalLensSpec['id'] =
            isLensInBeam && lensInst
              ? lensInst.instanceState.lensProfileId ?? 'conv_10'
              : 'flat_inf';
          const spec =
            OPTICAL_LENS_SPECS[profileId] ?? OPTICAL_LENS_SPECS.conv_10;
          const fM = spec.focalLengthCm * 0.01;

          const rawBeamMode = lampInst.instanceState.beamMode ?? 'f_rays';
          const requestedExp =
            lampInst.instanceState.experimentMode ??
            (rawBeamMode === 'f_rays' || rawBeamMode === 'f-pattern'
              ? 'f_object'
              : 'laser_rays');
          // Physical law: letter F projection requires (2) Vật sáng chữ F on the workbench between Lamp and Lens
          const experimentMode: 'f_object' | 'laser_rays' =
            requestedExp === 'f_object' && fObjInst && fObjX < lensX
              ? 'f_object'
              : 'laser_rays';
          const beamMode =
            experimentMode === 'f_object'
              ? 'f_rays'
              : rawBeamMode === 'f_rays' || rawBeamMode === 'f-pattern'
                ? 'triple'
                : rawBeamMode;

          const supplyVoltageV = lampInst.instanceState.supplyVoltageV ?? 6;
          const powerBrightness = THREE.MathUtils.clamp(
            0.48 + ((supplyVoltageV - 3) / 9) * 0.62,
            0.42,
            1.15,
          );
          const rayOffsetYCm = lampInst.instanceState.rayOffsetYCm ?? 0;
          const rayAngleDeg = lampInst.instanceState.rayAngleDeg ?? 0;
          const showPhotons = lampInst.instanceState.showPhotons !== false;
          const showVirtualRays =
            lampInst.instanceState.showVirtualRays !== false;

          const addVolumetricRaySegment = (
            p1: THREE.Vector3,
            p2: THREE.Vector3,
            coreColor: string | number,
            glowColor: string | number,
            coreRadius = 0.0014,
            glowRadius = 0.0043,
            coreOpacity = 0.95,
            glowOpacity = 0.38,
          ) => {
            const dist = p1.distanceTo(p2);
            if (dist < 0.0015) return;
            const mid = p1.clone().add(p2).multiplyScalar(0.5);

            // Inner high-luminance core
            const coreGeo = new THREE.CylinderGeometry(
              coreRadius,
              coreRadius,
              dist,
              8,
            );
            coreGeo.rotateX(Math.PI / 2);
            const coreMesh = new THREE.Mesh(
              coreGeo,
              new THREE.MeshBasicMaterial({
                color: coreColor,
                transparent: true,
                opacity: THREE.MathUtils.clamp(
                  coreOpacity * powerBrightness,
                  0.1,
                  1.0,
                ),
                depthWrite: false,
              }),
            );
            coreMesh.position.copy(mid);
            coreMesh.lookAt(p2);
            coreMesh.renderOrder = 8;
            optGroup.add(coreMesh);

            // Outer volumetric Tyndall scattering sheath (AdditiveBlending)
            const glowGeo = new THREE.CylinderGeometry(
              glowRadius,
              glowRadius,
              dist,
              8,
            );
            glowGeo.rotateX(Math.PI / 2);
            const glowMesh = new THREE.Mesh(
              glowGeo,
              new THREE.MeshBasicMaterial({
                color: glowColor,
                transparent: true,
                opacity: THREE.MathUtils.clamp(
                  glowOpacity * powerBrightness,
                  0.05,
                  0.65,
                ),
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              }),
            );
            glowMesh.position.copy(mid);
            glowMesh.lookAt(p2);
            glowMesh.renderOrder = 7;
            optGroup.add(glowMesh);
          };

          const addDashedVirtualRay = (
            p1: THREE.Vector3,
            p2: THREE.Vector3,
          ) => {
            const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
            const lineMat = new THREE.LineDashedMaterial({
              color: 0x38bdf8,
              dashSize: 0.011,
              gapSize: 0.007,
              transparent: true,
              opacity: 0.86,
            });
            const line = new THREE.Line(lineGeo, lineMat);
            line.computeLineDistances();
            line.renderOrder = 8;
            optGroup.add(line);
          };

          // 1. Tiêu điểm vật F và Tiêu điểm ảnh F' trên trục chính quang học chuẩn xác theo SGK KHTN 9 (Hình 8.12)
          // - Thấu kính hội tụ (converging):
          //   + Tiêu điểm vật F: trước thấu kính (x = lensX - f)
          //   + Tiêu điểm ảnh F': sau thấu kính (x = lensX + f) — Chùm tia tới song song trục chính hội tụ chính xác vào đây!
          // - Thấu kính phân kì (diverging):
          //   + Tiêu điểm ảnh ảo F': trước thấu kính (x = lensX - |f|) — Nơi chùm tia phân kì kéo dài ngược hội tụ!
          //   + Tiêu điểm vật F: sau thấu kính (x = lensX + |f|)
          if (isLensInBeam && lensInst && Math.abs(spec.focalLengthCm) < 500) {
            const fAbsM = Math.abs(fM);
            const isConverging = spec.type === 'converging';
            const focalColorHex = isConverging ? '#10b981' : '#f43f5e';
            const focalColorNum = isConverging ? 0x10b981 : 0xf43f5e;
            const railTopY = BENCH_SURFACE_Y + 0.036; // Mặt trên của thanh ray Giá quang học (5)

            const focalPoints = isConverging
              ? [
                  { dx: -fAbsM, symbol: 'F' as const, roleVi: 'Tiêu điểm vật', isConvergence: false },
                  { dx: fAbsM, symbol: "F'" as const, roleVi: 'Tiêu điểm ảnh', isConvergence: true },
                ]
              : [
                  { dx: -fAbsM, symbol: "F'" as const, roleVi: 'Tiêu điểm ảnh ảo', isConvergence: true },
                  { dx: fAbsM, symbol: 'F' as const, roleVi: 'Tiêu điểm vật', isConvergence: false },
                ];

            focalPoints.forEach(({ dx, symbol, roleVi, isConvergence }) => {
              const fx = lensX + dx;
              const fy = axisY;
              const fz = axisZ;

              // A. Focal Center Bead (hạt quang học tâm tiêu điểm nhỏ gọn 2.2 mm, không vướng tia sáng)
              const fSphere = new THREE.Mesh(
                new THREE.SphereGeometry(0.0022, 16, 16),
                new THREE.MeshBasicMaterial({ color: focalColorNum }),
              );
              fSphere.position.set(fx, fy, fz);
              optGroup.add(fSphere);

              // B. Aperture Reticle Ring (vòng chuẩn trắc quang mỏng xoay vuông góc trục X, tia sáng xuyên tâm)
              const reticleRing = new THREE.Mesh(
                new THREE.TorusGeometry(0.0046, 0.00045, 12, 32),
                new THREE.MeshBasicMaterial({
                  color: focalColorNum,
                  transparent: true,
                  opacity: 0.85,
                }),
              );
              reticleRing.rotateY(Math.PI / 2);
              reticleRing.position.set(fx, fy, fz);
              optGroup.add(reticleRing);

              // C. Điểm phát quang hội tụ (CHỈ tại tiêu điểm ảnh F' của thấu kính hội tụ khi chùm tia tới song song hội tụ)
              if (isConvergence && isConverging) {
                const glowCore = new THREE.Mesh(
                  new THREE.SphereGeometry(0.0036, 14, 14),
                  new THREE.MeshBasicMaterial({
                    color: 0xffffff,
                    transparent: true,
                    opacity: 0.85 * powerBrightness,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                  }),
                );
                glowCore.position.set(fx, fy, fz);
                optGroup.add(glowCore);

                const glowHalo = new THREE.Mesh(
                  new THREE.SphereGeometry(0.0085, 14, 14),
                  new THREE.MeshBasicMaterial({
                    color: focalColorNum,
                    transparent: true,
                    opacity: 0.45 * powerBrightness,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                  }),
                );
                glowHalo.position.set(fx, fy, fz);
                optGroup.add(glowHalo);
              }

              // D. Benchmark Guide to Bench Rail (Cọc tiêu định vị cắm chuẩn xuống mặt ray, không lơ lửng)
              const needleH = Math.max(0.012, fy - railTopY);
              const needle = new THREE.Mesh(
                new THREE.CylinderGeometry(0.00035, 0.00035, needleH, 8),
                new THREE.MeshBasicMaterial({
                  color: focalColorNum,
                  transparent: true,
                  opacity: 0.70,
                }),
              );
              needle.position.set(fx, railTopY + needleH * 0.5, fz);
              optGroup.add(needle);

              // Chân vạch dấu kẹp chuẩn trên sống trượt ray
              const railFoot = new THREE.Mesh(
                new THREE.BoxGeometry(0.0035, 0.0018, 0.009),
                new THREE.MeshStandardMaterial({
                  color: 0xe2e8f0,
                  metalness: 0.85,
                  roughness: 0.25,
                }),
              );
              railFoot.position.set(fx, railTopY + 0.001, fz);
              optGroup.add(railFoot);

              // E. Billboard Sprite Badge hiển thị ký hiệu F hoặc F' sắc nét, tự động quay mặt theo camera
              const badgeTex = getFocalBadgeTexture(
                symbol,
                roleVi,
                spec.focalLengthCm,
                focalColorHex,
              );
              const badgeMat = new THREE.SpriteMaterial({
                map: badgeTex,
                transparent: true,
                depthTest: false,
              });
              const badgeSprite = new THREE.Sprite(badgeMat);
              badgeSprite.scale.set(0.034, 0.0153, 1);
              badgeSprite.position.set(fx, fy + 0.015, fz);
              badgeSprite.renderOrder = 9;
              optGroup.add(badgeSprite);
            });
          }

          // 2. Warm halogen illumination beam from Lamp (1) to Frosted F-Object (2)
          if (experimentMode === 'f_object' && fObjInst && lampApertureX < fObjX && !isPrismInBeam) {
            [-0.016, 0, 0.016].forEach((dy) => {
              addVolumetricRaySegment(
                new THREE.Vector3(lampApertureX, axisY + dy * 0.6, axisZ),
                new THREE.Vector3(fObjX, axisY + dy, axisZ),
                0xfde047,
                0xfbbf24,
                0.0012,
                0.0038,
                0.56,
                0.18,
              );
            });
          }

          // 3. TƯƠNG TÁC QUANG HỌC VỚI LĂNG KÍNH HOẶC THẤU KÍNH
          if (isPrismInBeam && prismX !== null) {
            // Khi lăng kính nằm đúng luồng sáng: khúc xạ bẻ lệch về đáy lăng kính và tán sắc
            const pFrontX = prismX - 0.018;
            const pBackX = prismX + 0.018;
            const pMidY = axisY;
            const pMidZ = axisZ;
            const spreadReach = Math.max(0.24, screenX - pBackX);

            const isWhiteOrF =
              experimentMode === 'f_object' ||
              rawBeamMode === 'f_rays' ||
              rawBeamMode === 'f-pattern';

            if (isWhiteOrF) {
              // Tia tới trắng halogen từ đèn đến mặt trước lăng kính
              addVolumetricRaySegment(
                new THREE.Vector3(lampApertureX, pMidY, pMidZ),
                new THREE.Vector3(pFrontX, pMidY, pMidZ),
                0xfffbeb,
                0xfef08a,
                0.0015,
                0.0038,
                0.95,
                0.35,
              );
              // Tia truyền bên trong khối thủy tinh
              addVolumetricRaySegment(
                new THREE.Vector3(pFrontX, pMidY, pMidZ),
                new THREE.Vector3(pBackX, pMidY - 0.003, pMidZ),
                0xfef08a,
                0x38bdf8,
                0.0014,
                0.0031,
                0.9,
                0.28,
              );
              // Chùm tia ló tán sắc 7 màu cầu vồng (Đỏ -> Tím) lệch về phía đáy lăng kính
              const rainbowSpectrum = [
                { hex: 0xef4444, devY: -0.015, devZ: 0.006, glow: 0xfca5a5 }, // Đỏ
                { hex: 0xf97316, devY: -0.021, devZ: 0.010, glow: 0xfdba74 }, // Cam
                { hex: 0xfacc15, devY: -0.027, devZ: 0.014, glow: 0xfef08a }, // Vàng
                { hex: 0x22c55e, devY: -0.033, devZ: 0.018, glow: 0x86efac }, // Lục
                { hex: 0x06b6d4, devY: -0.039, devZ: 0.022, glow: 0x67e8f9 }, // Lam
                { hex: 0x3b82f6, devY: -0.045, devZ: 0.026, glow: 0x93c5fd }, // Chàm
                { hex: 0x8b5cf6, devY: -0.051, devZ: 0.030, glow: 0xc4b5fd }, // Tím
              ];
              rainbowSpectrum.forEach((col) => {
                const endPos = new THREE.Vector3(
                  pBackX + spreadReach,
                  pMidY - 0.003 + (col.devY / 0.24) * spreadReach,
                  pMidZ + (col.devZ / 0.24) * spreadReach,
                );
                addVolumetricRaySegment(
                  new THREE.Vector3(pBackX, pMidY - 0.003, pMidZ),
                  endPos,
                  col.hex,
                  col.glow,
                  0.0011,
                  0.0029,
                  0.92,
                  0.28,
                );
              });
            } else {
              // Chùm tia hẹp (1 tia, 2 tia, 3 tia, song song, phân kì) khúc xạ qua lăng kính
              let rayOffsetsY: number[] = [0];
              if (beamMode === 'double') rayOffsetsY = [-0.012, 0.012];
              else if (beamMode === 'triple') rayOffsetsY = [-0.015, 0, 0.015];
              else if (beamMode === 'bundle') rayOffsetsY = [-0.018, -0.009, 0, 0.009, 0.018];
              else if (beamMode === 'divergent') rayOffsetsY = [-0.008, -0.004, 0, 0.004, 0.008];

              rayOffsetsY.forEach((dy, idx) => {
                const rayColor = [0xf59e0b, 0x38bdf8, 0x34d399, 0xfbbf24, 0xf472b6][idx % 5];
                // Segment 1: tới mặt trước
                addVolumetricRaySegment(
                  new THREE.Vector3(lampApertureX, pMidY + dy, pMidZ),
                  new THREE.Vector3(pFrontX, pMidY + dy, pMidZ),
                  rayColor,
                  rayColor,
                  0.0010,
                  0.0029,
                  0.88,
                  0.22,
                );
                // Segment 2: trong lăng kính
                addVolumetricRaySegment(
                  new THREE.Vector3(pFrontX, pMidY + dy, pMidZ),
                  new THREE.Vector3(pBackX, pMidY + dy - 0.003, pMidZ),
                  '#e0f2fe',
                  '#38bdf8',
                  0.0011,
                  0.0026,
                  0.94,
                  0.28,
                );
                // Segment 3: lệch về đáy (D ≈ 38.5°)
                const endPos = new THREE.Vector3(
                  pBackX + spreadReach,
                  pMidY + dy - 0.003 - 0.038 * (spreadReach / 0.22),
                  pMidZ + 0.018 * (spreadReach / 0.22),
                );
                addVolumetricRaySegment(
                  new THREE.Vector3(pBackX, pMidY + dy - 0.003, pMidZ),
                  endPos,
                  rayColor,
                  rayColor,
                  0.0010,
                  0.0029,
                  0.88,
                  0.22,
                );
              });
            }
          } else {
            // 4. KHI KHÔNG CÓ LĂNG KÍNH: TIA QUA THẤU KÍNH (NẾU ĐẶT TRÚNG) HOẶC ĐI THẲNG TRONG KHÔNG KHÍ
            const sourceWorldX =
              experimentMode === 'f_object' && fObjInst && isLensInBeam
                ? fObjX
                : lampApertureX;
            const endXBoundary = isLensInBeam
              ? Math.max(lensX + 0.03, screenX)
              : Math.max(lampApertureX + 0.55, screenX);

            // Volumetric illuminating beam from Lamp Aperture to Frosted F Object (Chiếu sáng khoảng giữa đèn và chữ F)
            if (experimentMode === 'f_object' && fObjInst && sourceWorldX > lampApertureX + 0.01) {
              const lampToFDist = sourceWorldX - lampApertureX;
              const beamGeo = new THREE.CylinderGeometry(
                0.0126,
                0.0182,
                lampToFDist,
                16,
              );
              beamGeo.rotateZ(-Math.PI / 2);
              const beamMat = new THREE.MeshBasicMaterial({
                color: 0xffedd5,
                transparent: true,
                opacity: 0.40 * powerBrightness,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              });
              const beamMesh = new THREE.Mesh(beamGeo, beamMat);
              beamMesh.position.set(
                lampApertureX + lampToFDist * 0.5,
                axisY,
                axisZ,
              );
              optGroup.add(beamMesh);

              const coreGeo = new THREE.CylinderGeometry(
                0.0042,
                0.0063,
                lampToFDist,
                12,
              );
              coreGeo.rotateZ(-Math.PI / 2);
              const coreMat = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.70 * powerBrightness,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              });
              const coreMesh = new THREE.Mesh(coreGeo, coreMat);
              coreMesh.position.set(
                lampApertureX + lampToFDist * 0.5,
                axisY,
                axisZ,
              );
              optGroup.add(coreMesh);
            }

            const tracedRays = traceOpticalBenchRays({
              experimentMode,
              beamMode,
              lensProfileId: profileId,
              lampSlitX: sourceWorldX,
              fObjectX: fObjX,
              lensX,
              screenX: endXBoundary,
              axisY,
              axisZ,
              rayOffsetYCm,
              rayAngleDeg,
            });

            const photonsGroup = new THREE.Group();
            photonsGroup.name = 'optical_photons_group';
            photonsGroup.visible = showPhotons;
            optGroup.add(photonsGroup);

            tracedRays.forEach((ray, rayIdx) => {
              // Segment 1: Incident ray in air (start -> front surface entryHit)
              addVolumetricRaySegment(
                ray.start,
                ray.entryHit,
                ray.color,
                ray.color,
                0.0014,
                0.0043,
                0.95,
                0.36,
              );
              // Segment 2: Refracted ray inside optical glass (front surface entryHit -> rear surface exitHit)
              addVolumetricRaySegment(
                ray.entryHit,
                ray.exitHit,
                '#e0f2fe',
                '#38bdf8',
                0.0015,
                0.0038,
                0.98,
                0.42,
              );
              // Segment 3: Emergent ray in air (rear surface exitHit -> screen refractedEnd)
              addVolumetricRaySegment(
                ray.exitHit,
                ray.refractedEnd,
                ray.color,
                ray.color,
                0.0014,
                0.0043,
                0.95,
                0.36,
              );

              // Segment 4: Dashed virtual ray extension (when virtual image or diverging focus)
              if (showVirtualRays && ray.virtualStart && ray.virtualEnd) {
                addDashedVirtualRay(ray.virtualStart, ray.virtualEnd);
              }

              // Segment 5: Animated glowing photon particles along the ray
              if (showPhotons) {
                [0, 0.5].forEach((basePhase, pIdx) => {
                  const phGroup = new THREE.Group();
                  const coreSphere = new THREE.Mesh(
                    new THREE.SphereGeometry(0.0018, 10, 10),
                    new THREE.MeshBasicMaterial({ color: 0xffffff }),
                  );
                  const haloSphere = new THREE.Mesh(
                    new THREE.SphereGeometry(0.0036, 10, 10),
                    new THREE.MeshBasicMaterial({
                      color: ray.color,
                      transparent: true,
                      opacity: 0.55 * powerBrightness,
                      blending: THREE.AdditiveBlending,
                      depthWrite: false,
                    }),
                  );
                  phGroup.add(coreSphere, haloSphere);
                  phGroup.userData.raySegments = {
                    start: ray.start.clone(),
                    entryHit: ray.entryHit.clone(),
                    exitHit: ray.exitHit.clone(),
                    refractedEnd: ray.refractedEnd.clone(),
                    phase: (basePhase + rayIdx * 0.17 + pIdx * 0.03) % 1,
                  };
                  phGroup.position.copy(ray.start);
                  photonsGroup.add(phGroup);
                });
              }
            });
          }

          // 3B. Volumetric Tyndall Cone for Divergent Beam Mode
          if (beamMode === 'divergent') {
            const coneReachX = Math.min(screenX, lampApertureX + 0.52);
            const coneLen = Math.max(0.12, coneReachX - lampApertureX);
            const coneMidX = lampApertureX + coneLen * 0.5;
            const coneGeo = new THREE.CylinderGeometry(0.008, 0.048, coneLen, 16);
            coneGeo.rotateZ(Math.PI / 2);
            const coneMat = new THREE.MeshBasicMaterial({
              color: 0xfef08a,
              transparent: true,
              opacity: THREE.MathUtils.clamp(0.09 * powerBrightness, 0.03, 0.22),
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              side: THREE.DoubleSide,
            });
            const coneMesh = new THREE.Mesh(coneGeo, coneMat);
            coneMesh.position.set(coneMidX, axisY, axisZ);
            coneMesh.renderOrder = 7;
            optGroup.add(coneMesh);
          }

          // 4. 3D Upright Translucent Virtual Image Ghost A'B' when d' < 0 in F-Object mode
          if (experimentMode === 'f_object' && lensInst) {
            const effectiveSourceX = fObjInst ? fObjX : lampApertureX;
            const dCm = Math.max(3, (lensX - effectiveSourceX) * 100);
            const fCm = spec.focalLengthCm;
            const isInf =
              Math.abs(fCm) > 500 || Math.abs(dCm - fCm) < 0.25;
            const dPrimeCm = isInf ? 9999 : (dCm * fCm) / (dCm - fCm);
            const mag = isInf ? 1 : -dPrimeCm / dCm;
            if (!isInf && dPrimeCm < 0) {
              const virtX = lensX + dPrimeCm * 0.01;
              const ghostScale = THREE.MathUtils.clamp(
                Math.abs(mag),
                0.25,
                2.5,
              );
              const ghostTex = createFrostedFObjectCanvasTexture(true);
              const ghostMat = new THREE.MeshBasicMaterial({
                map: ghostTex,
                transparent: true,
                opacity: 0.82,
                side: THREE.DoubleSide,
                depthWrite: false,
              });
              const ghostMesh = new THREE.Mesh(
                new THREE.CircleGeometry(0.032 * ghostScale, 36).rotateY(
                  Math.PI / 2,
                ),
                ghostMat,
              );
              ghostMesh.position.set(virtX, axisY, axisZ);
              ghostMesh.renderOrder = 9;
              optGroup.add(ghostMesh);

              // Dashed cyan ring around Virtual Image Ghost
              const ghostRing = new THREE.Mesh(
                new THREE.RingGeometry(
                  0.032 * ghostScale,
                  0.0345 * ghostScale,
                  36,
                ).rotateY(Math.PI / 2),
                new THREE.MeshBasicMaterial({
                  color: 0x38bdf8,
                  side: THREE.DoubleSide,
                  transparent: true,
                  opacity: 0.78,
                }),
              );
              ghostRing.position.set(virtX, axisY, axisZ);
              ghostRing.renderOrder = 10;
              optGroup.add(ghostRing);
            }
          }
        }
      }

      // Vòng 61 (tap-3D): tính lại neo nút sau khi scene đồng bộ xong.
      if (!isCancelled) rebuildHandButtonAnchors();
      requestRenderRef.current();
    }

    syncSceneObjects();

    return () => {
      isCancelled = true;
    };
  }, [
    instances,
    assetsMap,
    // Vòng 13 (1c): vẽ lại dây mạch khi circuitWires đổi (block B trong
    // syncSceneObjects).
    circuitWires,
    viewMode,
    viewMode === 'single-asset' ? selectedCatalogAsset : null,
  ]);

  // =====================================================================
  // Vòng 5 (A) — Mạng chỉ dẫn thí điểm WF-08 (điểm đánh giá guard duy nhất).
  // Vòng 15 (B): mở rộng sang WF-01 + WF-12 (bảng PILOT_WORKFLOWS).
  // Vòng 15 (B): mở rộng sang WF-01 + WF-12 theo bảng kích hoạt
  // PILOT_WORKFLOWS (guidePilotConfig.ts). Pilot tự kích hoạt khi đủ
  // trigger trên bàn; tắt khi dỡ trigger xuống. Luật không cướp workflow
  // giữ nguyên (xem pickPilotWorkflow).
  // Một hàm duy nhất refreshGuidePilot() làm: nối dây
  // solveContinuousStepVerification (đo thời gian ở bước, tự tiến bước khi
  // pass ổn định ≥ 0.8 s — logic sẵn của engine), đánh giá guard, cập nhật
  // card hành động tiếp theo, ghi LabEventLog (chống spam: chỉ log khi
  // reasonVi đổi). Hint chỉ hiện khi kẹt: fail sau 3 lần thao tác sai liên
  // tiếp HOẶC fail liên tục ≥ 30 s. KHÔNG làm: tutor tự do/chat, Socrates,
  // số từ CognitiveNeuralEngine hay syncSceneSignals.
  // =====================================================================
  const [guideNextAction, setGuideNextAction] = useState<GuideNextAction | null>(null);
  // Vòng 16 §3 (C-20): mở modal báo cáo điểm (chỉ có khi card chỉ dẫn
  // thí điểm hiện — tức workflow WF-08/WF-01/WF-12 đang chạy).
  const [showGradeReport, setShowGradeReport] = useState(false);
  // guidePilotActive = card hướng dẫn đang hoạt động (workflow thí điểm
  // hoặc workflow khởi động thủ công qua F1 — Vòng 64 F1b).
  const [guidePilotActive, setGuidePilotActive] = useState<boolean>(false);
  const appendLabEventLogRef = useRef(appendLabEventLog);
  appendLabEventLogRef.current = appendLabEventLog;
  // Vòng 70 (D2/H2 + D1/H1.3): ranh giới lần thử từ CustomEvent của engine
  // + phản hồi dụng cụ từ App (near-miss tay) → LabEventLog. Engine
  // dispatch đồng bộ trong startWorkflow/stopWorkflow nên STARTED vào
  // log trước FAIL đầu tiên của lần thử mới.
  useEffect(() => {
    const onWorkflowStarted = (e: Event) => {
      const detail = (e as CustomEvent<{ workflowId?: unknown }>).detail;
      const workflowId =
        typeof detail?.workflowId === 'string' ? detail.workflowId : '';
      if (!workflowId) return;
      appendLabEventLogRef.current(
        LAB_EVENT_WORKFLOW_STARTED,
        // Vòng 70 (D2): tóm tắt qua key i18n log.workflowStarted — summaryVi
        // lấy từ bảng vi (audit trail), UI dịch lúc hiển thị qua summaryKey.
        translate('vi', 'log.workflowStarted', { wf: workflowId }),
        { workflowId },
        'log.workflowStarted',
        { wf: workflowId },
      );
    };
    const onWorkflowStopped = (e: Event) => {
      const detail = (e as CustomEvent<{ workflowId?: unknown }>).detail;
      const workflowId =
        typeof detail?.workflowId === 'string' ? detail.workflowId : '';
      if (!workflowId) return;
      appendLabEventLogRef.current(
        LAB_EVENT_WORKFLOW_STOPPED,
        // Vòng 70 (D2): như STARTED — key i18n log.workflowStopped.
        translate('vi', 'log.workflowStopped', { wf: workflowId }),
        { workflowId },
        'log.workflowStopped',
        { wf: workflowId },
      );
    };
    const onInstrumentFeedback = (e: Event) => {
      const detail = (
        e as CustomEvent<{ feedbackKey?: unknown; deviceId?: unknown }>
      ).detail;
      const feedbackKey =
        typeof detail?.feedbackKey === 'string' ? detail.feedbackKey : '';
      if (!feedbackKey) return;
      appendLabEventLogRef.current(
        LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN,
        // Vòng 70 (D2): như STARTED — key i18n log.instrumentFeedback.
        translate('vi', 'log.instrumentFeedback', { feedbackKey }),
        {
          workflowId:
            experimentWorkflowEngine.getActiveWorkflow()?.workflowId,
          feedbackKey,
          deviceId:
            typeof detail?.deviceId === 'string'
              ? detail.deviceId
              : undefined,
        },
        'log.instrumentFeedback',
        { feedbackKey },
      );
    };
    window.addEventListener('openlab:workflow-started', onWorkflowStarted);
    window.addEventListener('openlab:workflow-stopped', onWorkflowStopped);
    window.addEventListener(
      'openlab:instrument-feedback',
      onInstrumentFeedback,
    );
    return () => {
      window.removeEventListener(
        'openlab:workflow-started',
        onWorkflowStarted,
      );
      window.removeEventListener(
        'openlab:workflow-stopped',
        onWorkflowStopped,
      );
      window.removeEventListener(
        'openlab:instrument-feedback',
        onInstrumentFeedback,
      );
    };
  }, []);
  const guidePilotRef = useRef({
    consecutiveFails: 0,
    failSinceMs: null as number | null,
    lastLoggedKey: '',
    hintShownStep: 0,
    lastEvalAtMs: 0,
    lastCardJson: '',
  });

  // =====================================================================
  // Vòng 19 (1): trạng thái lớp phủ "hiểu người dùng" — lựa chọn chú thích
  // (localStorage `ol3d_annotations_v1`), pill "xong bước", phím H, pulse
  // khi rảnh. Chỉ dùng state sẵn có, KHÔNG thêm telemetry.
  // =====================================================================
  const [annotationPrefs, setAnnotationPrefs] =
    useState<AnnotationPrefs>(() => loadAnnotationPrefs());
  const [guidePulse, setGuidePulse] = useState(false);
  const [lastStepAdvance, setLastStepAdvance] = useState<{
    from: number;
    to: number;
    atMs: number;
  } | null>(null);
  const [gradeMinimized, setGradeMinimized] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const idlePulseShownAtRef = useRef<number>(0);
  const prevOverlayStateRef = useRef<OverlayState>('idle');
  const prevGuideStepRef = useRef<number | null>(null);
  const overlayUiRef = useRef({
    hasGuide: false,
    collapsed: true,
    hidden: false,
    stuck: false,
  });
  // Ref gương cho updateProjectedOverlays (useCallback deps []) — hover,
  // kính lúp, vật đang đo.
  const hoveredEquipmentRef = useRef<HoveredEquipmentTooltip | null>(null);
  const magnifierOpenRef = useRef(false);

  // Vòng 21: KHÔNG còn ghi toàn bộ object từ state (snapshot cũ ghi đè lựa
  // chọn của panel khác). Mọi lần đổi đều qua updateAnnotationPrefs (đọc-ghi
  // gộp từ storage); đăng ký event để đồng bộ khi XapiPanel /
  // HandCameraPanel đổi prefs.
  useEffect(
    () => subscribeAnnotationPrefs((next) => setAnnotationPrefs(next)),
    [],
  );

  // Vòng 19 (1): phím H — ẩn/hiện tất cả chú thích (trừ khi đang gõ).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'h' && e.key !== 'H') || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      setAnnotationPrefs(
        updateAnnotationPrefs({
          annotationsHidden: !loadAnnotationPrefs().annotationsHidden,
        }),
      );
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Gương ref cho callback tính nhãn.
  useEffect(() => {
    hoveredEquipmentRef.current = hoveredEquipment;
  }, [hoveredEquipment]);
  useEffect(() => {
    magnifierOpenRef.current = showCylinderMagnifier;
  }, [showCylinderMagnifier]);

  // Vòng 19 (§4.2): ghi mốc vừa xong bước khi stepIndex của thẻ tăng.
  useEffect(() => {
    if (!guideNextAction || guideNextAction.isCompleted) {
      prevGuideStepRef.current = guideNextAction?.stepIndex ?? null;
      return;
    }
    const prev = prevGuideStepRef.current;
    if (prev !== null && guideNextAction.stepIndex > prev) {
      const title =
        lang === 'en' && guideNextAction.titleEn
          ? guideNextAction.titleEn
          : guideNextAction.titleVi;
      setLastStepAdvance({ from: prev, to: guideNextAction.stepIndex, atMs: Date.now() });
    }
    prevGuideStepRef.current = guideNextAction.stepIndex;
  }, [guideNextAction, lang]);

  // Pill "xong bước" tự trở về pill thường sau 6 s.
  useEffect(() => {
    if (!lastStepAdvance) return;
    const id = window.setTimeout(
      () => setLastStepAdvance(null),
      DONE_STEP_VISIBLE_MS + 100,
    );
    return () => window.clearTimeout(id);
  }, [lastStepAdvance]);

  // Vòng 19 (§6.6): kính lúp (đang đo) được ưu tiên giữ mở rộng — danh sách
  // vật (scene summary) cùng cột phải tự thu lại.
  useEffect(() => {
    if (showCylinderMagnifier) setIsSceneSummaryVisible(false);
  }, [showCylinderMagnifier]);

  // Vòng 19 (1): ẩn tất cả chú thích → tia neural ẩn theo (nhóm 3D).
  useEffect(() => {
    const grp = neuralSynapseBeamGroupRef.current;
    if (grp) grp.visible = !annotationPrefs.annotationsHidden;
  }, [annotationPrefs.annotationsHidden]);

  // Vòng 19 (§4.2): rảnh 5–10 s → pill hướng dẫn nhấp nháy nhẹ 1 lần.
  useEffect(() => {
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    const id = window.setInterval(() => {
      const ui = overlayUiRef.current;
      const idleMs = Date.now() - lastActivityRef.current;
      if (
        ui.hasGuide &&
        ui.collapsed &&
        !ui.hidden &&
        !ui.stuck &&
        idleMs >= IDLE_NUDGE_MIN_MS &&
        idleMs <= IDLE_NUDGE_MAX_MS &&
        idlePulseShownAtRef.current < lastActivityRef.current
      ) {
        idlePulseShownAtRef.current = Date.now();
        setGuidePulse(true);
        window.setTimeout(() => setGuidePulse(false), 1400);
      }
    }, 1000);
    return () => {
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
      window.clearInterval(id);
    };
  }, []);

  // Vòng 19 (1): trạng thái người dùng suy ra từ state sẵn có (§4.2).
  // Tính ở body render (đọc ref + state hiện tại); effect bí dùng nó để tự mở thẻ.
  const overlayState: OverlayState = deriveOverlayState({
    isDragging: dragStateRef.current.isDragging || pendingWireConnection !== null,
    hasPendingWire: pendingWireConnection !== null,
    consecutiveFails: guidePilotRef.current.consecutiveFails,
    failSinceMs: guidePilotRef.current.failSinceMs,
    nowMs: Date.now(),
    isDeviceModalOpen: showDeviceControlModal,
    isMagnifierOpen: showCylinderMagnifier,
    justCompletedStepAtMs: lastStepAdvance?.atMs ?? null,
  });

  // Vòng 19 (§4.3 "một cột — một panel mở rộng"): đang kéo/vặn/nối dây,
  // đang đọc bảng điều khiển, đang đo, hoặc panel Neural đang mở → thẻ hướng
  // dẫn tự thu thành pill 1 dòng; các trường hợp còn lại theo lựa chọn tay.
  // GĐ4 (thắng 7): camera tay đang bật cũng thu thẻ hướng dẫn (dành khung
  // hình cho tay + vật; tắt camera thì trả lại theo lựa chọn tay).
  const guideForceCollapsed =
    overlayState === 'dragging' ||
    overlayState === 'reading' ||
    overlayState === 'measuring' ||
    isNeuralSynapseIntroOpen ||
    handCameraOn;
  const guideCollapsedEffective = guideForceCollapsed
    ? true
    : annotationPrefs.guideCollapsed;

  // Vòng 19 (§6.1): pill "xong bước" hiển thị tối đa 6 s (từ lastStepAdvance).
  const doneStepPill =
    overlayState === 'done-step' && lastStepAdvance && guideNextAction
      ? {
          from: lastStepAdvance.from,
          to: lastStepAdvance.to,
          title:
            lang === 'en' && guideNextAction.titleEn
              ? guideNextAction.titleEn
              : guideNextAction.titleVi,
        }
      : null;

  // Vòng 19 (§4.2): bí (chuyển sang 'stuck') → thẻ hướng dẫn tự mở rộng +
  // hiện ô hint (ngưỡng kẹt giữ nguyên guidePilot.ts:40–44). Chỉ mở 1 lần
  // khi vừa chuyển trạng thái — người dùng thu lại thì không mở lại nữa.
  useEffect(() => {
    if (overlayState === 'stuck' && prevOverlayStateRef.current !== 'stuck') {
      if (loadAnnotationPrefs().guideCollapsed) {
        setAnnotationPrefs(updateAnnotationPrefs({ guideCollapsed: false }));
      }
    }
    prevOverlayStateRef.current = overlayState;
  }, [overlayState]);

  // Gương trạng thái cho interval pulse rảnh (tránh re-tạo interval).
  useEffect(() => {
    overlayUiRef.current = {
      hasGuide: guideNextAction !== null,
      collapsed: guideCollapsedEffective,
      hidden: annotationPrefs.annotationsHidden,
      stuck: overlayState === 'stuck',
    };
  });

  // Bảng tiến độ lớp (14/12/2026): publish từ nguồn thật tại điểm đánh
  // giá guard duy nhất (refreshGuidePilot, nhịp 500 ms + đồng bộ scene;
  // bus dedupe nên không spam). stepIndex của engine đã 1-based (bước đầu
  // = 1), xong bài publish stepIndex = totalSteps + state 'done'. Điểm +
  // số lần thử từ gradeAccumulator/autoGrader của lần thử hiện tại; chưa
  // có lần thử nào thì score null (không bịa 0). 'stuck' CHỈ khi ngưỡng
  // kẹt sẵn có của guidePilot chạm (showHint: fail >= 3 lần thao tác sai
  // liên tiếp HOẶC guard fail liên tục >= 30 s) và guard hiện tại vẫn
  // chặn — stuckReason là reasonVi thật của guard, không đoán theo im lặng
  // (HS không thao tác mà guard chưa từng fail thì vẫn 'working').
  const publishClassroomProgress = (
    workflowId: string,
    stepIndex: number,
    totalSteps: number,
    state: 'working' | 'stuck' | 'done',
    stuckReason?: string,
  ) => {
    const wf = experimentWorkflowEngine.getWorkflow(workflowId);
    const acc = gradeAccRef.current;
    const attempt = acc.current[workflowId];
    publishProgress({
      workflowId,
      workflowTitle:
        (langRef.current === 'en' ? wf?.titleEn : wf?.titleVi) || workflowId,
      stepIndex,
      totalSteps,
      score: attempt ? gradeAttemptFromAccumulator(attempt).score : null,
      attempts: acc.attemptCounters[workflowId] ?? 0,
      state,
      stuckReason,
    });
  };

  const refreshGuidePilot = useCallback((countAttempt: boolean) => {
    const instancesNow = instancesRef.current;
    const engine = experimentWorkflowEngine;
    // Vòng 15 (B): chọn workflow thí điểm theo bảng kích hoạt.
    const activeId = engine.getActiveWorkflow()?.workflowId ?? null;
    const pilotEntry = pickPilotWorkflow(instancesNow, activeId);
    // Vòng 64 (F1b): workflow khởi động thủ công (F1 mở bài qua modal —
    // không phải thí điểm) cũng cần vòng lặp đánh giá + card bước + hint
    // khi kẹt. pickPilotWorkflow trả null cho workflow đang chạy
    // không-thí-điểm (luật không cướp) nên khi đó tổng hợp entry thủ công
    // { workflowId: activeId, triggerAssetIds: [] } — khối đánh giá phía
    // dưới chỉ dùng entry.workflowId nên chạy như cũ. Không thêm cờ
    // `manual`: GuidePilotEntry không có field đó và hành vi đã xác định
    // bởi isPilotWorkflow (nhánh auto-stop phía dưới chỉ dừng workflow thí
    // điểm khi trigger dỡ xuống; workflow thủ công không bao giờ bị dừng
    // vì lý do đó — chỉ kết thúc khi hoàn thành, chọn bài khác qua F1,
    // hoặc engine bị stop từ đường khác). Không thêm WF-11 vào
    // PILOT_WORKFLOWS (auto-start theo trigger đổi ngữ nghĩa mở bài tường
    // minh của F1).
    const entry =
      pilotEntry ??
      (activeId && !isPilotWorkflow(activeId)
        ? { workflowId: activeId, triggerAssetIds: [] }
        : null);
    const st = guidePilotRef.current;
    if (!entry) {
      // Không entry nào đủ điều kiện: chỉ dừng workflow đang chạy khi nó
      // là workflow thí điểm (trigger dỡ xuống); workflow không-thí-điểm
      // đang chạy thì giữ nguyên (luật không cướp).
      if (activeId && isPilotWorkflow(activeId)) engine.stopWorkflow();
      if (guidePilotActive) setGuidePilotActive(false);
      st.consecutiveFails = 0;
      st.failSinceMs = null;
      st.lastLoggedKey = '';
      st.hintShownStep = 0;
      st.lastEvalAtMs = 0;
      if (st.lastCardJson !== '') {
        st.lastCardJson = '';
        setGuideNextAction(null);
      }
      // Bảng tiến độ lớp: không còn bài đang chạy (dỡ trigger/đổi bài)
      // -> xóa tiến độ cũ, client ngừng gửi status tới khi mở bài mới.
      guideTargetInstanceIdRef.current = null;
      resetProgress();
      return;
    }
    if (!engine.getActiveWorkflow()) engine.startWorkflow(entry.workflowId);
    if (engine.getActiveWorkflow()?.workflowId !== entry.workflowId) return;
    if (!guidePilotActive) setGuidePilotActive(true);

    const nowMs = Date.now();
    const dtSeconds = st.lastEvalAtMs > 0 ? Math.min(2, (nowMs - st.lastEvalAtMs) / 1000) : 0.5;
    st.lastEvalAtMs = nowMs;
    // Nối dây kiểm chứng liên tục (trước đây 0 caller).
    engine.solveContinuousStepVerification(instancesNow, dtSeconds);

    const progress = engine.getProgressState();
    // Vòng 73 (D-4): kênh phán quyết làn cho guard WF-04 — resolver từ
    // catalog (cùng nguồn App resolveCatalogFootprint) + vật đang cầm.
    const benchLaneCtx = {
      benchLane: {
        resolveFootprint: (i: SceneInstance) => {
          const bb = assetsMapRef.current.get(i.assetId)?.geometry.boundingBoxM;
          return bb ? rotatedHalfExtentM({ width: bb.width, depth: bb.depth }, i.transform.rotationRad[1] ?? 0) : undefined;
        },
        resolveArchetype: (i: SceneInstance) => assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype,
        heldInstanceId: handHeldRef.current,
      },
    };
    const evalResult = engine.evaluateCurrentStep(instancesNow, benchLaneCtx);
    const rec = engine.getARNeuralRecommendation(instancesNow, benchLaneCtx);
    const stepIndex = progress.stepIndex;
    const log = appendLabEventLogRef.current;

    if (progress.isCompleted) {
      const completed: GuideNextAction = {
        // Vòng 15 (B): card hoàn thành nhận workflowId từ props (không còn
        // hard-code 'WF-08') để hiện đúng câu hoàn thành theo workflow.
        workflowId: entry.workflowId,
        stepIndex: progress.totalSteps,
        totalSteps: progress.totalSteps,
        // Vòng 10 (3): chuỗi chết đã xóa — nhánh completed render qua key
        // i18n guide.completedTitle, không dùng titleVi/titleEn nữa.
        titleVi: '',
        titleEn: '',
        actionVerbVi: '',
        instructionVi: '',
        isCompleted: true,
      };
      const key = `__PASS__:${progress.totalSteps}`;
      if (st.lastLoggedKey !== key) {
        log(
          LAB_EVENT_WORKFLOW_STEP_PASS,
          `${entry.workflowId} bước ${progress.totalSteps}: ${evalResult.reasonVi}`,
          { workflowId: entry.workflowId, stepIndex: progress.totalSteps, reasonVi: evalResult.reasonVi },
        );
        st.lastLoggedKey = key;
      }
      const json = JSON.stringify(completed);
      if (st.lastCardJson !== json) {
        st.lastCardJson = json;
        setGuideNextAction(completed);
      }
      publishClassroomProgress(
        entry.workflowId,
        progress.totalSteps,
        progress.totalSteps,
        'done',
      );
      return;
    }

    if (!rec.hasRecommendation) return;

    // Theo dõi kẹt (logic thuần ở guidePilot.ts, có test riêng).
    recordGuideEvaluation(st, evalResult.isPassed, countAttempt, nowMs);
    const showHint = shouldShowGuideHint(st, nowMs);
    // Bảng tiến độ lớp: stuck chỉ khi ngưỡng kẹt sẵn có chạm + guard vẫn
    // chặn (lý do = reasonVi thật của guard); còn lại working.
    publishClassroomProgress(
      entry.workflowId,
      stepIndex,
      progress.totalSteps,
      showHint && !evalResult.isPassed ? 'stuck' : 'working',
      showHint && !evalResult.isPassed
        ? evalResult.hintVi ?? evalResult.reasonVi
        : undefined,
    );

    // Ghi LabEventLog — chỉ khi reasonVi đổi so với lần log trước.
    const logKey = guideLogKey(stepIndex, evalResult.isPassed, evalResult.reasonVi);
    if (st.lastLoggedKey !== logKey) {
      log(
        evalResult.isPassed ? LAB_EVENT_WORKFLOW_STEP_PASS : LAB_EVENT_WORKFLOW_STEP_FAIL,
        `${entry.workflowId} bước ${stepIndex}: ${evalResult.reasonVi}`,
        {
          workflowId: entry.workflowId,
          stepIndex,
          reasonVi: evalResult.reasonVi,
          reasonKey: evalResult.reasonKey,
          reasonParams: evalResult.reasonParams,
        },
        // Vòng 9 (2g): tóm tắt dịch được — UI dịch lúc hiển thị (2 tầng:
        // log.wfStep ← reasonKey đã dịch); summaryVi vẫn giữ làm audit trail.
        'log.wfStep',
        {
          wf: entry.workflowId,
          step: stepIndex,
          reasonKey: evalResult.reasonKey,
          reasonParams: evalResult.reasonParams,
        },
      );
      st.lastLoggedKey = logKey;
    }
    if (showHint && st.hintShownStep !== stepIndex) {
      log(
        LAB_EVENT_GUIDE_HINT_SHOWN,
        `${entry.workflowId} bước ${stepIndex}: hiện gợi ý sau khi kẹt — ${evalResult.hintVi ?? evalResult.reasonVi}`,
        {
          workflowId: entry.workflowId,
          stepIndex,
          hintVi: evalResult.hintVi ?? evalResult.reasonVi,
          // Vòng 9 (2f): chỉ truyền hintKey khi hint hiển thị là lý do guard
          // đã dịch (không có hintVi riêng) — khớp logic GuideNextActionCard.
          hintKey: evalResult.hintVi ? undefined : evalResult.reasonKey,
          hintParams: evalResult.hintVi ? undefined : evalResult.reasonParams,
        },
        // Vòng 9 (2g): như trên; khi hint là hintVi riêng (không có key)
        // thì UI fallback về summaryVi kèm tag "(vi)".
        'log.wfHint',
        {
          wf: entry.workflowId,
          step: stepIndex,
          reasonKey: evalResult.hintVi ? undefined : evalResult.reasonKey,
          reasonParams: evalResult.hintVi ? undefined : evalResult.reasonParams,
        },
      );
      st.hintShownStep = stepIndex;
    }

    // Đợt 3A: nối dây từng mối theo guard + nổi thiết bị đích.
    const wireInstruction = nextWireInstruction(
      rec.instructionVi, evalResult.reasonVi, evalResult.hintVi,
    );
    guideTargetInstanceIdRef.current = rec.sourceAssetId
      ? instancesNow.find((i) => i.assetId === rec.sourceAssetId)?.instanceId ?? null
      : null;
    const next: GuideNextAction = {
      stepIndex,
      totalSteps: progress.totalSteps,
      titleVi: rec.titleVi,
      titleEn: rec.titleEn,
      actionVerbVi: rec.actionVerbVi,
      instructionVi: wireInstruction ?? rec.instructionVi,
      hintVi: showHint ? (evalResult.hintVi ?? null) : null,
      // Vòng 7 (C) tích hợp: truyền reasonKey để card hiển thị lý do guard
      // đã dịch theo ngôn ngữ hiện tại; không có thì card fallback hintVi.
      reasonKey: evalResult.reasonKey,
      reasonParams: evalResult.reasonParams,
      // Vòng 10 (3): truyền key hướng dẫn sang card. hintKey/rhoHintKey chỉ
      // truyền khi hint được phép hiện (kẹt) — giữ đúng ngưỡng hiện hint;
      // khi chưa kẹt, card vẫn hiện lý do guard đã dịch qua reasonKey.
      instructionKey: wireInstruction ? undefined : rec.instructionKey,
      instructionParams: rec.instructionParams,
      actionKey: rec.actionKey,
      actionParams: rec.actionParams,
      hintKey: showHint ? evalResult.hintKey : undefined,
      hintParams: showHint ? evalResult.hintParams : undefined,
      rhoHintKey: showHint ? rec.rhoHintKey : undefined,
      rhoHintParams: showHint ? rec.rhoHintParams : undefined,
    };
    const json = JSON.stringify(next);
    if (st.lastCardJson !== json) {
      st.lastCardJson = json;
      setGuideNextAction(next);
    }
  }, [guidePilotActive]);

  // Vòng 5 (A): đồng hồ 500 ms cho pilot — chỉ chạy khi có entry hướng
  // dẫn (workflow thí điểm đủ trigger trên bàn, hoặc workflow thủ công
  // đang chạy qua F1 — Vòng 64 F1b) (đo fail liên tục ≥ 30 s; effect đồng
  // bộ scene không chạy theo thời gian).
  useEffect(() => {
    if (!guidePilotActive) return;
    const id = window.setInterval(() => refreshGuidePilot(false), 500);
    return () => window.clearInterval(id);
  }, [guidePilotActive, refreshGuidePilot]);

  // GĐ1 14/12/2026 (làn C tích hợp): lớp ý định thí điểm 10 Hz — chỉ
  // khi guide pilot đang chạy (WF-08/01/12 hoặc workflow thủ công;
  // module tự abstain nếu workflow/bước không có metadata). Nguồn sự
  // thật: workflow + bước từ engine/card hiện tại; ứng viên = instance
  // visible trên bàn; guardEligible = asset thuộc đích/đích-dock của
  // bước theo metadata khai từ guard/instruction thật (handIntent.ts)
  // VÀ bước chưa hoàn thành — không có API guard theo từng instance
  // nên không khẳng định sâu hơn metadata. Đích dock WF-01 (cốc → đĩa
  // cân) lấy từ checkHandRedock thật (centreX/Z + slot balance-pan,
  // bán kính HAND_REDOCK_PAN_RADIUS_M) — ghost chỉ là tọa độ vẽ bóng,
  // KHÔNG ghi vị trí vật, không đổi quỹ đạo rơi (buông vẫn theo
  // handSession như cũ). Vận tốc tay tính từ điểm tay 2 mẫu liên tiếp.
  useEffect(() => {
    if (!guidePilotActive) {
      handIntentRef.current = { kind: 'abstain', reason: 'guide-inactive' };
      handIntentPilotRef.current.reset();
      handVelRef.current = null;
      return;
    }
    const tick = () => {
      const engine = experimentWorkflowEngine;
      const workflowId = engine.getActiveWorkflow()?.workflowId ?? null;
      const progress = engine.getProgressState();
      const meta =
        workflowId && !progress.isCompleted
          ? (INTENT_PILOT_META as Record<string, readonly { targetAssetIds: readonly string[]; destinationAssetIds?: readonly string[] }[]>)[workflowId]?.[progress.stepIndex]
          : undefined;
      const hc = handCursorRef.current;
      const handPoint = hc.heldPoint ?? hc.point;
      // Tay mất dấu >500 ms (tắt camera/rời khung) → abstain, không giữ
      // highlight/ghost kẹt theo điểm tay cũ.
      const handFresh =
        performance.now() - Math.max(hc.lastSeenMs, hc.lastSeen2Ms) < 500;
      if (!meta || !handPoint || !handFresh) {
        handIntentRef.current = { kind: 'abstain', reason: 'no-meta-or-hand' };
        return;
      }
      const nowMs = performance.now();
      const prevVel = handVelRef.current;
      let velocity = { x: 0, y: 0, z: 0 };
      if (prevVel && nowMs > prevVel.atMs) {
        const dtS = (nowMs - prevVel.atMs) / 1000;
        velocity = {
          x: (handPoint.x - prevVel.px) / dtS,
          y: (handPoint.heightM - prevVel.py) / dtS,
          z: (handPoint.z - prevVel.pz) / dtS,
        };
      }
      handVelRef.current = {
        ...velocity,
        atMs: nowMs,
        px: handPoint.x,
        py: handPoint.heightM,
        pz: handPoint.z,
      };
      const instancesNow = instancesRef.current;
      const heldId = handHeldRef.current;
      const heldInst = heldId
        ? instancesNow.find((i) => i.instanceId === heldId)
        : undefined;
      const heldObj = heldId ? instanceObjectsRef.current.get(heldId) : undefined;
      const holding = heldInst
        ? {
            instanceId: heldInst.instanceId,
            assetId: heldInst.assetId,
            position: {
              x: heldObj ? heldObj.position.x : heldInst.transform.positionM[0],
              y: heldObj ? Math.max(0, heldObj.position.y - BENCH_SURFACE_Y) : heldInst.transform.positionM[1],
              z: heldObj ? heldObj.position.z : heldInst.transform.positionM[2],
            },
          }
        : null;
      // Verdict dock thật cho vật đang cầm (chỉ để cấp dockPosition/
      // dockRadiusM cho ghost — không dispatch, không đổi luật dock).
      let dockVerdict: ReturnType<typeof checkHandRedock> = null;
      if (holding && heldInst && meta.destinationAssetIds?.length) {
        const heldAsset = assetsMapRef.current.get(heldInst.assetId);
        if (heldAsset) {
          dockVerdict = checkHandRedock({
            heldInstanceId: heldInst.instanceId,
            dropX: holding.position.x,
            dropZ: holding.position.z,
            heightM: Math.max(0, holding.position.y),
            heldKind: heldAsset.kind,
            heldArchetype: heldAsset.geometry.proceduralArchetype,
            heldAssetId: heldAsset.assetId,
            heldCanSubmerge:
              htmlEquipmentModuleRegistry.getModule(heldAsset.assetId)
                ?.moduleControls.canSubmergeInVessel ?? false,
            heldCanHoldLiquid:
              htmlEquipmentModuleRegistry.getModule(heldAsset.assetId)
                ?.moduleControls.canHoldLiquid ?? false,
            heldRotationRadY: heldInst.transform.rotationRad[1] ?? 0,
            heldBboxWidthMm: (heldAsset.geometry.boundingBoxM.width ?? 0.02) * 1000,
            heldBboxDepthMm: (heldAsset.geometry.boundingBoxM.depth ?? 0.02) * 1000,
            targets: instancesNow
              .filter((i) => i.instanceId !== heldInst.instanceId)
              .map((i) => ({
                instanceId: i.instanceId,
                archetype:
                  assetsMapRef.current.get(i.assetId)?.geometry.proceduralArchetype ?? '',
                x: i.transform.positionM[0],
                z: i.transform.positionM[2],
                rotationRadY: i.transform.rotationRad[1] ?? 0,
                visible: i.visible,
                shelved: i.instanceState.attachmentSlot === 'shelf',
              })),
          });
        }
      }
      const candidates = instancesNow
        .filter((i) => i.visible && i.instanceState.attachmentSlot === 'bench')
        .map((i) => {
          const isTarget = meta.targetAssetIds.includes(i.assetId);
          const isDestination = meta.destinationAssetIds?.includes(i.assetId) ?? false;
          const isDockTarget =
            isDestination &&
            dockVerdict !== null &&
            dockVerdict.slot === 'balance-pan' &&
            dockVerdict.targetInstanceId === i.instanceId;
          return {
            instanceId: i.instanceId,
            assetId: i.assetId,
            position: {
              x: i.transform.positionM[0],
              y: i.transform.positionM[1],
              z: i.transform.positionM[2],
            },
            guardEligible: isTarget || isDestination,
            ...(isDockTarget && dockVerdict
              ? {
                  dockPosition: {
                    x: dockVerdict.centreX,
                    y: handRedockLandingYM(dockVerdict.slot, dockVerdict.gateId),
                    z: dockVerdict.centreZ,
                  },
                  dockRadiusM: HAND_REDOCK_PAN_RADIUS_M,
                }
              : {}),
          };
        });
      handIntentRef.current = handIntentPilotRef.current.evaluate(
        {
          workflowId,
          stepIndex: progress.stepIndex,
          handPosition: { x: handPoint.x, y: handPoint.heightM, z: handPoint.z },
          handVelocity: velocity,
          holding,
          candidates,
        },
        nowMs,
      );
      requestRenderRef.current?.();
    };
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [guidePilotActive]);

  // Vòng 64 (F1): nút "Bắt đầu bài" trong CurriculumMapModal → App phát
  // CustomEvent 'openlab:start-workflow' (cầu nối theo tiền lệ
  // 'openlab:cylinder-drop-check' ở effect mount phía trên); viewport là
  // nơi duy nhất sở hữu engine nên listener nằm ở đây — modal/App không
  // import engine (tránh 2 bản sao singleton ở chunk lazy). startWorkflow
  // tự reset bước 1 + bộ đếm chuột + mirror id; id lạ → false, không đổi
  // trạng thái. Start thành công thì kích hoạt refreshGuidePilot ngay để
  // card bước 1 hiện (F1b — workflow thủ công không có trigger đặt đồ để
  // effect đồng bộ scene tự gọi refresh; không có dòng này card chỉ hiện
  // sau lần đồng bộ scene tiếp theo). countAttempt = false: bấm mở bài
  // chưa phải thao tác trên bàn nên chưa đếm fail (mốc kẹt failSinceMs vẫn
  // chạy từ lúc mở bài; đếm fail bắt đầu từ thao tác bàn đầu tiên qua
  // effect đồng bộ scene — đúng ngữ nghĩa recordGuideEvaluation).
  useEffect(() => {
    const handleStartWorkflow = (e: Event) => {
      const workflowId = (e as CustomEvent<{ workflowId?: unknown }>).detail?.workflowId;
      if (typeof workflowId !== 'string') return;
      if (experimentWorkflowEngine.startWorkflow(workflowId)) {
        // Đợt 3A: vào bài mở sẵn thẻ bước đầu, học sinh thấy ngay việc đầu.
        if (loadAnnotationPrefs().guideCollapsed) {
          setAnnotationPrefs(updateAnnotationPrefs({ guideCollapsed: false }));
        }
        refreshGuidePilot(false);
      }
    };
    window.addEventListener('openlab:start-workflow', handleStartWorkflow);
    return () => window.removeEventListener('openlab:start-workflow', handleStartWorkflow);
  }, [refreshGuidePilot]);


  // 4. Sync Selection Box, Ground Target Ring & Rotate Gizmo
  useEffect(() => {
    const transformControls = transformRef.current;
    const boxHelper = selectionBoxHelperRef.current;
    const ring = selectionRingRef.current;
    if (!transformControls || !boxHelper || !ring) return;

    if (viewMode === 'single-asset') {
      transformControls.detach();
      return;
    }

    const selectedInst = instances.find((i) => i.instanceId === selectedInstanceId);
    const selectedObj = selectedInstanceId
      ? instanceObjectsRef.current.get(selectedInstanceId)
      : undefined;

    if (selectedInst && selectedObj && selectedInst.visible) {
      boxHelper.setFromObject(selectedObj);
      boxHelper.visible = !isStudentMode;

      ring.position.set(
        selectedObj.position.x,
        BENCH_SURFACE_Y + 0.002,
        selectedObj.position.z,
      );
      ring.visible = true;

      if (!selectedInst.locked && toolMode === 'rotate') {
        transformControls.setMode('rotate');
        transformControls.showX = false;
        transformControls.showY = true;
        transformControls.showZ = false;
        transformControls.attach(selectedObj);
      } else {
        transformControls.detach();
      }

      // Live 3D Contextual Neural Synapse Beams (Chỉ dẫn Nơ-ron Ngữ cảnh AR)
      const neuralGroup = neuralSynapseBeamGroupRef.current;
      if (neuralGroup) {
        while (neuralGroup.children.length > 0) {
          const ch = neuralGroup.children[0];
          neuralGroup.remove(ch);
          OpenLabAssetLoader.disposeObject3D(ch);
        }

        const isGuideActive = isNeuralGuideEnabled ?? neuralConnectionEngine.isGuideEnabled;
        if (isGuideActive && selectedInst && selectedObj && selectedInst.visible) {
          const selectedAsset = assetsMap.get(selectedInst.assetId);
          const isSelectedBalance =
            selectedInst.assetId === 'OL3D-EQP-BAL-0001' ||
            selectedAsset?.geometry.proceduralArchetype === 'electronic-balance' ||
                        selectedInst.assetId.toLowerCase().includes('bal');

          const candidates = neuralConnectionEngine.getCompatibleCandidates(
            selectedInst,
            instances,
            assetsMap,
          );

          // Vòng 5 (A): thí điểm WF-08 — tối đa 3 tia, chỉ ứng viên khớp
          // requiredArchetypes của bước hiện tại (qua matchesRequiredArchetype).
          // Vòng 15 (B): áp cho mọi workflow thí điểm (WF-08/WF-01/WF-12).
          // Khi không có pilot thì giữ như cũ (tối đa 12 tia).
          const pilotStep =
            isPilotWorkflow(experimentWorkflowEngine.getActiveWorkflow()?.workflowId)
              ? experimentWorkflowEngine.getCurrentStep()
              : null;
          const shownCandidates = pilotStep
            ? candidates
                .filter((cand) =>
                  pilotStep.requiredArchetypes.some((req) =>
                    matchesRequiredArchetype(cand.targetInstance, req),
                  ),
                )
                .slice(0, 3)
            : candidates.slice(0, 12);

          shownCandidates.forEach((cand, idx) => {
            const targetObj = instanceObjectsRef.current.get(cand.targetInstance.instanceId);
            if (!targetObj) return;

            const p1 = new THREE.Vector3(selectedObj.position.x, selectedObj.position.y + 0.08, selectedObj.position.z);
            const p2 = new THREE.Vector3(targetObj.position.x, targetObj.position.y + 0.08, targetObj.position.z);

            const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
            const dist = p1.distanceTo(p2);
            mid.y += Math.min(0.35, Math.max(0.12, dist * 0.35));

            const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);

            // Phân định chuẩn màu sắc Neon theo phân môn & hướng dòng chảy Nơ-ron:
            // ĐẶC BIỆT: Khi chọn Cây cân điện tử (electronic-balance):
            // - Mọi luồng chạy từ các vật nặng (trụ nhôm, khối đồng, bi thép...), ống đong, cốc đong... VÀO đĩa cân
            //   (dendrite nhận vào - direction === 'input') mang MÀU TÍM NEON (0xa855f7 / #a855f7) rực rỡ,
            //   phân biệt hoàn toàn với đường đi ra của các thiết bị khác (direction === 'output' là 0x00bceb / #00bceb).
            let neonColor = 0x34d399; // Cơ học mặc định
            const k = cand.link.kind;
            const isIncomingToBalance = isSelectedBalance && cand.link.direction !== 'output';
            const isIncomingMechFluid = cand.link.direction === 'input' && (
              k === 'mechanical_support' ||
              k === 'mechanical_hook' ||
              k === 'mechanical_clamp' ||
              k === 'fluid_spout' ||
              k === 'fluid_receptacle' ||
              k === 'submersion' ||
              k === 'buoyancy_force'
            );

            if (isIncomingToBalance || isIncomingMechFluid) {
              neonColor = 0xa855f7; // Tím neon rực rỡ (Planetary Purple/Violet #a855f7) cho luồng chạy vào cây cân & nhận vào
            } else if (k === 'electrical_terminal' || k === 'electrical_interlock' || k === 'electromagnetic_induction') {
              neonColor = 0xfacc15; // Điện học vàng
            } else if (k === 'fluid_spout' || k === 'fluid_receptacle' || k === 'submersion' || k === 'buoyancy_force') {
              neonColor = 0x38bdf8; // Lưu chất xanh cyan (chiều tác động ra)
            } else if (k === 'thermal_exchange') {
              neonColor = 0xfb923c; // Nhiệt học cam
            } else if (k === 'optical_alignment' || k === 'optical_refraction' || k === 'optical_carrier') {
              neonColor = 0xe879f9; // Quang học tím hồng
            } else if (cand.link.direction === 'output') {
              neonColor = 0x00bceb; // Xanh dương neon (#00bceb) cho dòng tác động ra (Axon)
            }

            // Ống dẫn 3D phát sáng Neon mảnh mai bán trong suốt
            const isPurpleStream = isIncomingToBalance || isIncomingMechFluid;
            const tubeGeom = new THREE.TubeGeometry(curve, 32, isPurpleStream ? 0.0016 : 0.0013, 8, false);
            const tubeMat = new THREE.MeshBasicMaterial({
              color: neonColor,
              transparent: true,
              opacity: isPurpleStream ? 0.88 : 0.72,
            });
            const tubeMesh = new THREE.Mesh(tubeGeom, tubeMat);
            neuralGroup.add(tubeMesh);

            // Lõi phát sáng trung tâm rực rỡ (Tím nhạt 0xf5d0fe cho tia tím, trắng 0xffffff cho tia khác)
            const coreGeom = new THREE.TubeGeometry(curve, 32, isPurpleStream ? 0.0006 : 0.0005, 8, false);
            const coreMat = new THREE.MeshBasicMaterial({
              color: isPurpleStream ? 0xf5d0fe : 0xffffff,
              transparent: true,
              opacity: 0.90,
            });
            const coreMesh = new THREE.Mesh(coreGeom, coreMat);
            neuralGroup.add(coreMesh);

            // Thêm chuỗi hạt photon chạy thành dòng liên tục
            const photonGeom = new THREE.SphereGeometry(isPurpleStream ? 0.0046 : 0.004, 12, 12);
            const photonMat = new THREE.MeshBasicMaterial({
              color: isPurpleStream ? 0xc084fc : neonColor,
            });

            // 4 hạt photon phân bổ nối đuôi nhau thành dòng chảy liên tục (chạy từ vật nặng / ống đong vào đĩa cân)
            for (let pIdx = 0; pIdx < 4; pIdx++) {
              const photon = new THREE.Mesh(photonGeom, photonMat);
              photon.name = 'neural_photon_particle';
              photon.userData = {
                curve,
                direction: cand.link.direction,
                offset: (idx * 0.12 + pIdx * 0.25) % 1,
                speed: 0.72,
              };
              neuralGroup.add(photon);
            }

            // Target Halo Ring under candidate (vòng mỏng đồng bộ phát sáng màu tím / neon tương ứng)
            const haloGeom = new THREE.RingGeometry(0.045, 0.065, 32);
            haloGeom.rotateX(-Math.PI / 2);
            const haloMat = new THREE.MeshBasicMaterial({
              color: neonColor,
              transparent: true,
              opacity: 0.85,
              side: THREE.DoubleSide,
            });
            const haloMesh = new THREE.Mesh(haloGeom, haloMat);
            haloMesh.position.set(targetObj.position.x, BENCH_SURFACE_Y + 0.003, targetObj.position.z);
            neuralGroup.add(haloMesh);
          });
        }
      }
    } else {
      boxHelper.visible = false;
      ring.visible = false;
      transformControls.detach();

      const neuralGroup = neuralSynapseBeamGroupRef.current;
      if (neuralGroup) {
        while (neuralGroup.children.length > 0) {
          const ch = neuralGroup.children[0];
          neuralGroup.remove(ch);
          OpenLabAssetLoader.disposeObject3D(ch);
        }
      }
    }

    // Đồng bộ Mạng Nơ-ron Tri thức Nhận thức 3 Tầng & Bus truyền tin nhân quả liên thiết bị
    cognitiveNeuralEngine.syncSceneInstances(instances, assetsMap);
    const { signals: v67Signals } = neuralConnectionEngine.syncSceneSignals(
      instances,
      assetsMap,
    );
    // Vòng 67: tính cạnh LIVE tại nhịp sync này; cạnh thuộc bảng nút vừa
    // tap mà vừa lên LIVE → flash vòng + nhãn 1,5 s trên bàn 3D.
    {
      const result = computeLiveEdgeIds(v67Signals, instances, assetsMap, {
        nowMs: Date.now(),
        lastTareAtMsByInstanceId: lastTareAtRef.current,
        prevLiquidLevelMlByInstanceId: prevLiquidLevelRef.current,
      });
      const newlyLive = [...result.live].filter(
        (id) => !prevLiveEdgeIdsRef.current.has(id),
      );
      const tap = lastTapRef.current;
      if (tap && Date.now() - tap.atMs <= 2500) {
        const flashIds = newlyLive.filter((id) => tap.edgeIds.includes(id));
        if (flashIds.length > 0) {
          const first = NEURAL_SYNAPSE_EDGES.find((e) => e.id === flashIds[0]);
          flashRef.current = {
            edgeIds: new Set(flashIds),
            untilMs: Date.now() + 1500,
            // Đĩa sứ trên lửa: nhãn riêng "đang nóng lên", không ghi sôi.
            label:
              first?.id === 'SYN-ALC-DSH'
                ? translate(langRef.current, 'vp.x.dishHeating')
                : (first?.studentCausal ?? ''),
          };
        }
      }
      prevLiveEdgeIdsRef.current = new Set(result.live);
      liveEdgeResultRef.current = result;
      const nextPrev = new Map<string, number>();
      for (const inst of instances) {
        const v = inst.instanceState.liquidLevelMl;
        if (typeof v === 'number') nextPrev.set(inst.instanceId, v);
      }
      prevLiquidLevelRef.current = nextPrev;
    }
    // Vòng 9 (2e): canvas hologram/EUREKA vẽ theo ngôn ngữ hiện tại — effect
    // này có lang trong deps nên đổi ngôn ngữ sẽ chạy lại và cập nhật renderer.
    epistemicHologramRenderer.setLanguage(lang);
    epistemicHologramRenderer.updateHolograms(
      cognitiveNeuralEngine.getActiveVariableTags(),
      cognitiveNeuralEngine.isEpistemicLayerEnabled,
    );

    updateProjectedOverlays();
    // Vòng 19 (§6.9): tia vừa tạo lại giữ đúng độ mờ theo trạng thái kéo hiện tại.
    setBeamGroupDimmed(
      neuralSynapseBeamGroupRef.current,
      dragStateRef.current.isDragging,
    );
    requestRenderRef.current();

    // Vòng 5 (A): đánh giá bước chỉ dẫn tại cùng điểm đồng bộ này (debounce 500 ms).
    const guideTimer = window.setTimeout(() => refreshGuidePilot(true), 500);
    return () => window.clearTimeout(guideTimer);
  }, [
    selectedInstanceId,
    instances,
    assetsMap,
    toolMode,
    viewMode,
    showDimensions,
    isStudentMode,
    isNeuralGuideEnabled,
    updateProjectedOverlays,
    refreshGuidePilot,
    lang,
  ]);

  // Smooth Camera Actions for the Vertical Right Toolbar (Section 4.D)
  const handleSmoothZoom = (factor: number) => {
    const camera = cameraRef.current;
    const orbit = orbitRef.current;
    if (!camera || !orbit) return;

    labSoundEngine.play('camera-zoom', 0.75);
    const dir = new THREE.Vector3().subVectors(camera.position, orbit.target);
    const nextDist = THREE.MathUtils.clamp(dir.length() * factor, 0.28, 11.5);
    dir.normalize().multiplyScalar(nextDist);
    cameraGoalPosRef.current = new THREE.Vector3().addVectors(orbit.target, dir);
    cameraGoalTargetRef.current = orbit.target.clone();
    requestRenderRef.current();
  };

  const computeFullBenchCameraPose = useCallback(() => {
    const cam = cameraRef.current;
    const aspect = cam && cam.aspect > 0.1 ? cam.aspect : 1.55;
    const tanHalfVFov = Math.tan(THREE.MathUtils.degToRad(21)); // fov = 42 deg
    const tanHalfHFov = tanHalfVFov * Math.max(0.65, aspect);
    // Đảm bảo toàn bộ chiều dài bàn 2.40m và chiều sâu 0.975m (tăng 30%) nằm trọn với góc nghiêng chuẩn
    const dist = THREE.MathUtils.clamp(1.32 / tanHalfHFov + 0.38, 2.05, 3.55);
    return {
      pos: new THREE.Vector3(
        0.0,
        BENCH_SURFACE_Y + 0.08 + dist * 0.5,
        dist * 0.866,
      ),
      target: new THREE.Vector3(0.0, BENCH_SURFACE_Y + 0.05, -0.01),
    };
  }, []);

  const handleToggleTopView = () => {
    labSoundEngine.play('camera-zoom', 0.8);
    const nextTop = !isTopViewActive;
    setIsTopViewActive(nextTop);
    if (nextTop) {
      cameraGoalPosRef.current = new THREE.Vector3(
        0.0,
        BENCH_SURFACE_Y + 1.65,
        0.18,
      );
      cameraGoalTargetRef.current = new THREE.Vector3(
        0.0,
        BENCH_SURFACE_Y + 0.02,
        0.0,
      );
    } else {
      const fullPose = computeFullBenchCameraPose();
      cameraGoalPosRef.current = fullPose.pos;
      cameraGoalTargetRef.current = fullPose.target;
    }
    requestRenderRef.current();
  };

  const handleFocusCameraPreset = useCallback(
    (preset: 'bench-close' | 'room-overview') => {
      labSoundEngine.play('camera-zoom', 0.85);
      setIsTopViewActive(false);
      if (preset === 'room-overview') {
        cameraGoalPosRef.current = new THREE.Vector3(0.0, 2.85, 5.8);
        cameraGoalTargetRef.current = new THREE.Vector3(0.0, 0.65, 0.0);
        onNotify(
          translate(langRef.current, 'vp.n.roomMode'),
          'info',
        );
      } else {
        const fullPose = computeFullBenchCameraPose();
        cameraGoalPosRef.current = fullPose.pos;
        cameraGoalTargetRef.current = fullPose.target;
        selectedInstanceIdRef.current = null;
        onSelectInstanceRef.current(null);
        setViewportContextMenu(null);
        onNotify(
          translate(langRef.current, 'vp.n.defaultView'),
          'info',
        );
      }
      requestRenderRef.current();
    },
    [computeFullBenchCameraPose, onNotify],
  );

  const handleCaptureSnapshot = () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    labSoundEngine.play('camera-shutter', 0.95);
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `openlab3d-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
    onNotify(t('vp.n.photoSaved'), 'success');
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const assetId = e.dataTransfer.getData('application/openlab-asset-id');
    if (!assetId) return;

    const camera = cameraRef.current;
    const renderer = rendererRef.current;
    if (!camera || !renderer) {
      onDropAssetIntoScene(assetId, [0, 0, 0.08]);
      return;
    }

    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.ray.intersectPlane(_rayPlane, _dropPoint);
    if (hit) {
      // Vòng 9 (1): kẹp điểm thả theo bbox asset đang thả.
      const [clampedX, clampedZ] = clampDropPoint(_dropPoint.x, _dropPoint.z, assetId);
      onDropAssetIntoScene(assetId, [clampedX, 0, clampedZ]);
    } else {
      onDropAssetIntoScene(assetId, [0, 0, 0.08]);
    }
  };

  const activeInstance = instances.find((i) => i.instanceId === selectedInstanceId) ?? null;
  const activeAsset =
    viewMode === 'single-asset'
      ? selectedCatalogAsset
      : activeInstance
        ? assetsMap.get(activeInstance.assetId) ?? null
        : null;

  // =====================================================================
  // Vòng 19 (1): hàng đợi Z2 — một pill tại một thời điểm (§4.2b).
  // Ưu tiên: lỗi > wire > dock > Eureka > toast thành công > toast thông tin.
  // Toast từ App vào chung hàng đợi (tối đa 2, tự tắt 4 s/8 s ở App).
  // =====================================================================
  type Z2SlotItem = Z2QueueItem & {
    kind: 'error' | 'wire' | 'dock' | 'eureka' | 'toast';
    toast?: { id: string; message: string; tone: 'info' | 'success' | 'warning' | 'error' };
  };
  const z2Items: Z2SlotItem[] = [];
  if (simulatedError) {
    z2Items.push({ id: 'sim-error', priority: 'error', kind: 'error' });
  }
  if (pendingWireConnection) {
    z2Items.push({ id: 'wire', priority: 'wire', kind: 'wire' });
  }
  if (activeDockHint) {
    z2Items.push({ id: 'dock', priority: 'dock', kind: 'dock' });
  }
  if (
    viewMode === 'lab-scene' &&
    Boolean(isNeuralGuideEnabled ?? neuralConnectionEngine.isGuideEnabled) &&
    neuralCausalInferences.length > 0 &&
    !annotationPrefs.annotationsHidden
  ) {
    z2Items.push({ id: 'eureka', priority: 'eureka', kind: 'eureka' });
  }
  for (const toastItem of toasts) {
    z2Items.push({
      id: `toast-${toastItem.id}`,
      priority:
        toastItem.tone === 'error'
          ? 'error'
          : toastItem.tone === 'success'
            ? 'toast-success'
            : 'toast-info',
      kind: 'toast',
      toast: toastItem,
    });
  }
  const z2Sorted = sortZ2Queue(z2Items);
  const z2Active = z2Sorted[0] ?? null;
  const z2QueuedCount = z2Sorted.length - 1;

  return (
    <div
      className={`relative flex-1 w-full h-full bg-[#182436] rounded-[12px] border overflow-hidden select-none flex flex-col ${
        isDarkMode
          ? 'border-[#263854] shadow-[0_4px_16px_rgba(0,0,0,0.35)]'
          : 'border-[#94A9C4] shadow-[0_2px_10px_rgba(18,52,107,0.08)]'
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Top Workspace Header (Only shown in Teacher/Admin Mode) */}
      {!isStudentMode && (
        <div
          className={`h-10 px-3 border-b flex items-center justify-between gap-2 z-20 shrink-0 ${
            isDarkMode
              ? 'bg-[#131E30] border-[#263854] text-slate-100'
              : 'bg-[#F2F6FB] border-[#C4D5E8] text-[#12346B]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold whitespace-nowrap">
              {t('vp.u.teacherMode')}
            </span>
            <span className="opacity-60" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-[#00BCEB] font-mono truncate">
              {environment.name[lang]}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className={`flex items-center p-0.5 rounded border ${
                isDarkMode
                  ? 'bg-[#0D1524] border-[#263854]'
                  : 'bg-[#E6EEF8] border-[#C4D5E8]'
              }`}
            >
              <button data-hand-clickable="hud-view-lab"
                type="button"
                onClick={() => onViewModeChange('lab-scene')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  viewMode === 'lab-scene'
                    ? 'bg-[#1E6BFF] text-white'
                    : 'text-[#64748B] hover:text-[#1E6BFF]'
                }`}
              >
                {t('vp.u.wholeRoom')}
              </button>
              <button data-hand-clickable="hud-view-single"
                type="button"
                onClick={() => onViewModeChange('single-asset')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  viewMode === 'single-asset'
                    ? 'bg-[#1E6BFF] text-white'
                    : 'text-[#64748B] hover:text-[#1E6BFF]'
                }`}
              >
                {t('vp.u.singleView')}
              </button>
            </div>

            <button
              type="button"
              onClick={onResetScene}
              className={`px-2.5 py-1 text-xs font-semibold border rounded transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                isDarkMode
                  ? 'bg-[#1A273D] hover:bg-[#243552] border-[#263854] text-slate-100'
                  : 'bg-[#E6EEF8] hover:bg-[#D5E0ED] border-[#C4D5E8] text-[#12346B]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#00BCEB]" />
              <span>{t('vp.u.resetScene')}</span>
            </button>

            {/* Vòng 7 (B): Hiện/ẩn danh sách vật (mô tả cảnh, WCAG 1.1.1). */}
            <button data-hand-clickable="hud-scene-summary"
              type="button"
              onClick={() => setIsSceneSummaryVisible((v) => !v)}
              aria-expanded={isSceneSummaryVisible}
              aria-controls={SCENE_SUMMARY_LIST_ID}
              title={isSceneSummaryVisible ? t('vp.t.hideList') : t('vp.t.showList')}
              className={`px-2.5 py-1 text-xs font-semibold border rounded transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                isDarkMode
                  ? 'bg-[#1A273D] hover:bg-[#243552] border-[#263854] text-slate-100'
                  : 'bg-[#E6EEF8] hover:bg-[#D5E0ED] border-[#C4D5E8] text-[#12346B]'
              }`}
            >
              <List className="w-3.5 h-3.5 text-[#00BCEB]" />
              <span>{isSceneSummaryVisible ? t('vp.t.hideList') : t('vp.u.listObjects')}</span>
            </button>

            <button data-hand-clickable="hud-fullscreen"
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? t('vp.a.exitFs') : t('vp.a.openFs')}
              title={isFullscreen ? t('vp.a.exitFs') : t('vp.a.openFs')}
              className={`p-1.5 border rounded transition-colors ${
                isDarkMode
                  ? 'bg-[#1A273D] hover:bg-[#243552] border-[#263854] text-slate-100'
                  : 'bg-[#E6EEF8] hover:bg-[#D5E0ED] border-[#C4D5E8] text-[#12346B]'
              }`}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Main WebGL Canvas Stage */}
      <div className="relative flex-1 w-full h-full overflow-hidden">
        {/* Vòng 7 (B) — WCAG 1.1.1: live region riêng (chỉ sự kiện rời rạc,
            tối đa 1 thông báo/500 ms), đặt trước vùng tóm tắt để vùng tóm tắt
            nằm ngay trước mount div. */}
        <div aria-live="polite" id={SCENE_LIVE_REGION_ID} className="sr-only">
          {sceneLiveMessage}
        </div>
        {/* Vòng 7 (B): tóm tắt cảnh cho trình đọc màn hình — text debounce
            500 ms, KHÔNG đặt aria-live (tránh spam khi kéo). Mount div trỏ
            tới qua aria-describedby. PHƯƠNG ÁN DỰ PHÒNG (chỉ ghi chú, không
            code 2 phương án): nếu kiểm chứng thấy trình đọc màn hình bị kẹt
            ở role="application" (chế độ application nuốt phím điều hướng),
            đổi role="application" thành role="region". */}
        <div id={SCENE_SUMMARY_ID} className="sr-only">
          <p>
            {t('vp.u.summaryCount', { n: sceneSummaryLines.length })}
          </p>
          <ul>
            {sceneSummaryLines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
        <div
          ref={mountRef}
          className="w-full h-full"
          role="application"
          aria-label="OpenLab 3D Interactive WebGL Viewport"
          aria-describedby={SCENE_SUMMARY_ID}
          tabIndex={0}
        />

        {/* Vòng 7 (B): nút toggle danh sách vật — chế độ học sinh không có
            toolbar trên nên dùng nút nổi góc phải viewport. */}
        {isStudentMode && (
          <button data-hand-clickable="hud-scene-summary"
            type="button"
            onClick={() => setIsSceneSummaryVisible((v) => !v)}
            aria-expanded={isSceneSummaryVisible}
            aria-controls={SCENE_SUMMARY_LIST_ID}
            title={isSceneSummaryVisible ? t('vp.t.hideList') : t('vp.t.showList')}
            className="absolute top-2 right-2 z-20 px-2.5 py-1 text-xs font-semibold border rounded flex items-center gap-1.5 bg-[#0B1930]/80 hover:bg-[#0B1930] border-white/30 text-slate-100 backdrop-blur-md cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
            <span>{isSceneSummaryVisible ? t('vp.t.hideList') : t('vp.u.listObjects')}</span>
          </button>
        )}

        {/* Vòng 7 (B): danh sách vật nhìn thấy được cạnh viewport — mỗi dòng
            là <button> chọn vật; không đặt aria-live trên danh sách này. */}
        {isSceneSummaryVisible && (
          <div
            data-hand-scrollable="hud-scene-summary"
            className={`absolute right-2 z-20 w-72 max-w-[86vw] max-h-[70%] overflow-auto rounded-xl border border-[#263854] bg-[#0B1930]/90 text-slate-100 shadow-lg backdrop-blur-md ${
              isStudentMode ? 'top-12' : 'top-2'
            }`}
          >
            <div className="px-2.5 pt-2 pb-1 text-[11px] font-black uppercase tracking-wider text-sky-300">
              {t('vp.u.listOnBench', { n: sceneSummaryLiveCount })}
            </div>
            <SceneSummaryList
              instances={instances}
              assetsMap={assetsMap}
              selectedInstanceId={selectedInstanceId}
              onSelectInstance={onSelectInstance}
            />
          </div>
        )}

        {/* Top-Left Compact Bench-Corner O-XYZ Coordinates (Chỉ hiển thị ở chế độ Kỹ thuật/Giáo viên để tránh làm rối học sinh THCS) */}
        <div
          className={`absolute top-1.5 left-2 ${
            !isStudentMode && (showMobileCoordHud ? 'flex' : 'hidden md:flex') ? 'flex' : 'hidden'
          } flex-wrap items-center gap-1.5 z-20 max-w-[68%]`}
        >
          <div className="px-1.5 py-1 rounded-full bg-[#081528]/18 backdrop-blur-md border border-white/35 text-white text-[11px] font-mono flex items-center gap-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.28)] transition-all">
            <button
              type="button"
              onClick={() => {
                labSoundEngine.play('ui-toggle', 0.65);
                setIsCompassHudExpanded((prev) => !prev);
              }}
              className="h-6 px-2 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[10.5px] font-sans font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-all shadow-xs"
              title={
                isCompassHudExpanded
                  ? t('vp.t.hideAxesBar')
                  : t('vp.t.openAxesBar')
              }
              aria-label={t('vp.a.compass')}
            >
              <Compass className="w-3.5 h-3.5 text-white shrink-0" />
              {isCompassHudExpanded && <span>{t('side.hide')}</span>}
            </button>

            {isCompassHudExpanded && (
              <>
                {activeInstance &&
                  (() => {
                    const [bx, by, bz] = worldToBenchCornerCoords([
                      activeInstance.transform.positionM[0],
                      BENCH_SURFACE_Y + activeInstance.transform.positionM[1],
                      activeInstance.transform.positionM[2],
                    ]);
                    return (
                      <span className="font-extrabold drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] pl-0.5">
                        <span className="text-red-400 font-extrabold">X=</span>
                        {formatLengthByUnit(bx, coordSettings.displayUnit)}{' '}
                        <span className="text-emerald-400 font-extrabold">Y=</span>
                        {formatLengthByUnit(by, coordSettings.displayUnit)}{' '}
                        <span className="text-sky-300 font-extrabold">Z=</span>
                        {formatLengthByUnit(bz, coordSettings.displayUnit)}
                      </span>
                    );
                  })()}

                <div className="flex items-center gap-1 pr-1">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !coordSettings.showWorldAxes;
                      handleUpdateCoordSettings({
                        showWorldAxes: next,
                        showOriginMarker: next,
                        showAxisLabels: next,
                        showNumericTicks: next,
                      });
                    }}
                    className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-sans font-extrabold cursor-pointer transition-colors border ${
                      coordSettings.showWorldAxes
                        ? 'bg-[#1E6BFF]/55 border-[#38BDF8] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]'
                        : 'bg-white/10 hover:bg-white/20 border-white/25 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]'
                    }`}
                    title={t('vp.t.axes')}
                  >
                    XYZ
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateCoordSettings({
                        showFloorGrid: !coordSettings.showFloorGrid,
                      })
                    }
                    className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-sans font-extrabold cursor-pointer transition-colors border ${
                      coordSettings.showFloorGrid
                        ? 'bg-[#00BCEB]/55 border-[#7DD3FC] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]'
                        : 'bg-white/10 hover:bg-white/20 border-white/25 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]'
                    }`}
                    title={t('vp.t.gridCell')}
                  >
                    {t('vp.u.grid')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateCoordSettings({
                        showSpaceGrid: !coordSettings.showSpaceGrid,
                      })
                    }
                    className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-sans font-extrabold cursor-pointer transition-colors border ${
                      coordSettings.showSpaceGrid
                        ? 'bg-emerald-500/55 border-emerald-300 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]'
                        : 'bg-white/10 hover:bg-white/20 border-white/25 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]'
                    }`}
                    title={t('vp.t.grid3d')}
                  >
                    3D
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="px-2.5 py-1 rounded-[9px] bg-[#081528]/18 backdrop-blur-md border border-white/35 text-white text-[11px] font-mono flex items-center gap-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.28)]">
            <Clock className="w-3.5 h-3.5 text-emerald-300 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
            <span className="text-[#FDE047] font-extrabold drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              {formatSimulationDuration(
                clockState.simulationClock.elapsedSeconds,
              )}
            </span>
            <button data-hand-clickable="hud-sim-clock"
              type="button"
              onClick={() =>
                handleSimClockAction(
                  clockState.simulationClock.status === 'running'
                    ? 'pause'
                    : 'resume',
                )
              }
              className="p-0.5 rounded-[5px] bg-white/15 hover:bg-[#1E6BFF]/70 border border-white/25 text-white cursor-pointer transition-colors"
              title={
                clockState.simulationClock.status === 'running'
                  ? t('vp.u.pauseClock')
                  : t('vp.u.resumeClock')
              }
            >
              {clockState.simulationClock.status === 'running' ? (
                <Pause className="w-3 h-3" />
              ) : (
                <Play className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>

        {/* MOBILE FLOATING TOOLS (< 768px): Ký hiệu trong suốt mờ (Translucent Glass), bật/tắt hướng dẫn trên từng dụng cụ */}
        <div className="absolute top-1.5 right-1.5 flex md:hidden flex-col items-end gap-1.5 z-30">
          <div className="flex items-center gap-1.5">
            {isRecordingVideo && (
              <button
                type="button"
                onClick={handleStopVideoRecording}
                className="h-9 px-2.5 rounded-[9px] bg-red-900/28 backdrop-blur-md border border-red-400/75 text-white font-mono text-[11.5px] font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
                title={t('vp.t.stopRec')}
              >
                <span className="w-2 h-2 rounded-full bg-red-400 animate-ping" />
                <span>{formatRecTime(recordingElapsedSec)}</span>
                <Square className="w-3 h-3 fill-current" />
              </button>
            )}

            {/* Ký hiệu Góc nhìn chuẩn (Nền trong suốt mờ, ẩn chữ mặc định) */}
            <button data-hand-clickable="hud-focus-bench"
              type="button"
              onClick={() => handleFocusCameraPreset('bench-close')}
              className="h-9 px-2.5 rounded-[9px] bg-[#081528]/18 hover:bg-[#081528]/35 backdrop-blur-md border border-white/35 text-white text-[12px] font-extrabold flex items-center gap-1 shadow-[0_4px_14px_rgba(0,0,0,0.28)] cursor-pointer transition-colors"
              title={t('vp.t.resetViewStd')}
              aria-label={t('vp.a.stdView')}
            >
              <RotateCcw className="w-4 h-4 text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
              {isDetailedGuideOn && (
                <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  {t('vp.u.stdAngle')}
                </span>
              )}
            </button>

            {/* Nút Trong Suốt: Bật / Tắt Nhãn Chú Thích Thông Minh trên Mobile */}
            <button data-hand-clickable="hud-labels"
              type="button"
              onClick={() => {
                onToggleLabels();
                labSoundEngine.play('ui-toggle', 0.8);
              }}
              className={`h-9 px-2.5 rounded-[9px] backdrop-blur-md border text-[11.5px] font-extrabold flex items-center gap-1 shadow-[0_4px_14px_rgba(0,0,0,0.28)] cursor-pointer transition-colors ${
                showLabels
                  ? 'bg-emerald-950/45 border-emerald-400/80 text-[#5EEAD4]'
                  : 'bg-[#081528]/18 hover:bg-[#081528]/35 border-white/35 text-slate-300'
              }`}
              title={
                showLabels ? t('vp.u.smartOn') : t('vp.u.smartOff')
              }
              aria-label={t('vp.a.toggleMeasure')}
              aria-pressed={showLabels}
            >
              <Tag
                className={`w-4 h-4 ${
                  showLabels ? 'text-[#5EEAD4]' : 'text-slate-400'
                } drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]`}
              />
              <span>{showLabels ? t('vp.u.measure') : t('vp.u.off')}</span>
            </button>

            {/* Nút Bật/Tắt chú thích trên từng dụng cụ (?) */}
            <button data-hand-clickable="hud-guides"
              type="button"
              onClick={handleToggleDetailedGuides}
              className={`w-9 h-9 rounded-[9px] backdrop-blur-md border flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer ${
                isDetailedGuideOn
                  ? 'bg-amber-500/28 border-amber-300 text-white'
                  : 'bg-[#081528]/18 hover:bg-[#081528]/35 border-white/35 text-amber-300'
              }`}
              title={
                isDetailedGuideOn ? t('vp.u.labelsOn') : t('vp.u.labelsOff')
              }
              aria-pressed={isDetailedGuideOn}
              aria-label={t('vp.a.toggleLabels')}
            >
              <HelpCircle className="w-4 h-4 text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
            </button>

            {/* Nút Mở/Ẩn Công cụ 3D trên Mobile (Nền màu đỏ thu gọn) */}
            <button data-hand-clickable="hud-mobile-tools"
              type="button"
              onClick={() => setIsMobileToolsOpen((v) => !v)}
              className="h-8 px-2 rounded-[7px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[11.5px] font-extrabold flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
              aria-expanded={isMobileToolsOpen}
              aria-label={isMobileToolsOpen ? t('vp.a.hideTools') : t('vp.a.openTools')}
              title={isMobileToolsOpen ? t('vp.t.hideToolsBar') : t('vp.t.openToolsBar')}
            >
              <Sliders className="w-3.5 h-3.5 text-white" />
              <span>{isMobileToolsOpen ? t('side.hide') : t('bot.dockOpenShort')}</span>
              {isMobileToolsOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-white" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-white" />
              )}
            </button>
          </div>

          {isMobileToolsOpen && (
            <div className="w-[248px] rounded-[12px] bg-[#081528]/20 backdrop-blur-md border border-white/35 p-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.4)] text-white space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                <button data-hand-clickable="hud-tool-translate"
                  type="button"
                  onClick={() =>
                    onToolModeChange(
                      toolMode === 'translate' ? 'select' : 'translate',
                    )
                  }
                  className={`py-2 px-1.5 rounded-[8px] border text-[11px] font-extrabold flex flex-col items-center gap-1 cursor-pointer backdrop-blur-sm ${
                    toolMode === 'translate'
                      ? 'bg-[#1E6BFF]/45 border-[#38BDF8] text-white'
                      : 'bg-slate-950/20 border-white/25 text-white'
                  }`}
                  title={t('vp.a.moveDevice')}
                >
                  <Move className="w-4 h-4 text-[#38BDF8]" />
                  {isDetailedGuideOn && <span>{t('vp.u.move')}</span>}
                </button>

                <button data-hand-clickable="hud-tool-rotate"
                  type="button"
                  onClick={() =>
                    onToolModeChange(
                      toolMode === 'rotate' ? 'select' : 'rotate',
                    )
                  }
                  className={`py-2 px-1.5 rounded-[8px] border text-[11px] font-extrabold flex flex-col items-center gap-1 cursor-pointer backdrop-blur-sm ${
                    toolMode === 'rotate'
                      ? 'bg-[#1E6BFF]/45 border-[#38BDF8] text-white'
                      : 'bg-slate-950/20 border-white/25 text-white'
                  }`}
                  title={t('vp.t.rotate')}
                >
                  <RotateCw className="w-4 h-4 text-[#38BDF8]" />
                  {isDetailedGuideOn && <span>{t('vp.u.rotate')}</span>}
                </button>

                <button data-hand-clickable="hud-top-view"
                  type="button"
                  onClick={handleToggleTopView}
                  className={`py-2 px-1.5 rounded-[8px] border text-[11px] font-extrabold flex flex-col items-center gap-1 cursor-pointer backdrop-blur-sm ${
                    isTopViewActive
                      ? 'bg-[#1E6BFF]/45 border-[#38BDF8] text-white'
                      : 'bg-slate-950/20 border-white/25 text-white'
                  }`}
                  title={t('vp.a.topView')}
                >
                  <Eye className="w-4 h-4 text-[#38BDF8]" />
                  {isDetailedGuideOn && <span>{t('vp.u.top')}</span>}
                </button>

                <button data-hand-clickable="hud-zoom-out"
                  type="button"
                  onClick={() => handleSmoothZoom(0.8)}
                  className="py-2 px-1.5 rounded-[8px] bg-slate-950/20 border border-white/25 text-white text-[11px] font-extrabold flex flex-col items-center gap-1 cursor-pointer backdrop-blur-sm"
                  title={t('vp.a.zoomIn')}
                >
                  <ZoomIn className="w-4 h-4 text-[#38BDF8]" />
                  {isDetailedGuideOn && <span>{t('vp.a.zoomIn')}</span>}
                </button>

                <button data-hand-clickable="hud-zoom-in"
                  type="button"
                  onClick={() => handleSmoothZoom(1.25)}
                  className="py-2 px-1.5 rounded-[8px] bg-slate-950/20 border border-white/25 text-white text-[11px] font-extrabold flex flex-col items-center gap-1 cursor-pointer backdrop-blur-sm"
                  title={t('vp.a.zoomOut')}
                >
                  <ZoomOut className="w-4 h-4 text-[#38BDF8]" />
                  {isDetailedGuideOn && <span>{t('vp.a.zoomOut')}</span>}
                </button>

                <button data-hand-clickable="hud-labels"
                  type="button"
                  onClick={onToggleLabels}
                  className={`py-2 px-1.5 rounded-[8px] border text-[11px] font-extrabold flex flex-col items-center gap-1 cursor-pointer backdrop-blur-sm ${
                    showLabels
                      ? 'bg-emerald-900/30 border-emerald-400/75 text-[#5EEAD4]'
                      : 'bg-slate-950/20 border-white/25 text-slate-200'
                  }`}
                  title={t('vp.t.toggleFloat')}
                >
                  <Tag className="w-4 h-4" />
                  {isDetailedGuideOn && (
                    <span>{showLabels ? t('vp.u.measureOn') : t('vp.u.measureOff')}</span>
                  )}
                </button>
              </div>

              <div className="pt-1.5 border-t border-white/20 grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextHud = !showMobileCoordHud;
                    setShowMobileCoordHud(nextHud);
                    handleUpdateCoordSettings({
                      showFloorGrid: nextHud,
                      showWorldAxes: nextHud,
                    });
                  }}
                  className={`py-2 px-1.5 rounded-[7px] border text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 cursor-pointer ${
                    showMobileCoordHud
                      ? 'bg-[#1E6BFF]/45 border-[#38BDF8] text-white'
                      : 'bg-slate-950/20 border-white/25 text-white'
                  }`}
                  title={t('vp.t.gridAxes')}
                >
                  <Grid className="w-3.5 h-3.5 text-[#38BDF8]" />
                  {isDetailedGuideOn && <span>XYZ</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = labSoundEngine.toggleMute();
                    onNotify(
                      !nextMuted
                        ? t('vp.n.soundOn')
                        : t('vp.n.soundOff'),
                      'info',
                    );
                  }}
                  className={`py-2 px-1.5 rounded-[7px] border text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 cursor-pointer ${
                    !isSoundMuted
                      ? 'bg-emerald-900/30 border-emerald-400/75 text-[#4ADE80]'
                      : 'bg-slate-950/20 border-white/25 text-slate-200'
                  }`}
                  title={t('vp.a.toggleSound')}
                >
                  {!isSoundMuted ? (
                    <Volume2 className="w-3.5 h-3.5 text-[#22C55E]" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  {isDetailedGuideOn && <span>{t('vp.u.sound')}</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileToolsOpen(false);
                    if (!isRecordingVideo) handleStartVideoRecording();
                    else handleStopVideoRecording();
                  }}
                  className="py-2 px-1.5 rounded-[7px] bg-red-900/28 border border-red-400/75 text-white text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 cursor-pointer"
                  title={t('vp.t.record3d')}
                >
                  <Video className="w-3.5 h-3.5 text-red-200" />
                  {isDetailedGuideOn && <span>REC</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileToolsOpen(false);
                    setShowEnvSpecModal(true);
                  }}
                  className="py-2 px-1.5 rounded-[7px] bg-slate-950/20 border border-white/25 text-white text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 cursor-pointer"
                  title={t('vp.t.envVars')}
                >
                  <Compass className="w-3.5 h-3.5 text-[#38BDF8]" />
                  {isDetailedGuideOn && <span>{t('vp.u.env')}</span>}
                </button>
              </div>

              {/* Thanh tăng/giảm cỡ chữ số đo trên Mobile */}
              <div className="pt-1.5 border-t border-white/20 flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-extrabold text-emerald-300">
                  {t('vp.u.fontSizeLbl')}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => adjustReadoutFontScale(-0.1)}
                    className="px-2 py-1 rounded-[6px] bg-slate-900/80 hover:bg-slate-800 border border-white/25 text-white font-mono text-[11px] font-extrabold cursor-pointer"
                    title={t('vp.t.decFontT')}
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReadoutFontScale(1.25)}
                    className="px-2 py-1 rounded-[6px] bg-emerald-950/80 border border-emerald-400/70 text-[#5EEAD4] font-mono text-[11px] font-extrabold tabular-nums cursor-pointer"
                    title={t('vp.t.resetFont')}
                  >
                    {Math.round(readoutFontScale * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustReadoutFontScale(0.1)}
                    className="px-2 py-1 rounded-[6px] bg-slate-900/80 hover:bg-slate-800 border border-white/25 text-white font-mono text-[11px] font-extrabold cursor-pointer"
                    title={t('vp.t.incFontT')}
                  >
                    A+
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right Compact Translucent Icon Toolbar on Desktop/Tablet (>= 768px) */}
        <div className="absolute top-1.5 right-1.5 hidden md:flex items-center justify-end gap-1 z-20">
          {isStudentMode ? (
            <>
              {/* 1. Nút Mặc định: Đưa góc nhìn về giữa thấy toàn bộ bàn thí nghiệm */}
              <button data-hand-clickable="hud-focus-bench"
                type="button"
                onClick={() => handleFocusCameraPreset('bench-close')}
                className="h-7 px-2 rounded-[7px] bg-[#081528]/35 hover:bg-cyan-500/35 backdrop-blur-md border border-cyan-300/75 text-cyan-100 flex items-center gap-1 shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer text-[11px] font-bold tracking-tight"
                title={t('vp.t.centerView')}
                aria-label={t('vp.a.defaultView')}
              >
                <RotateCcw className="w-3.5 h-3.5 text-cyan-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                <span>{t('prev.defaultBtn')}</span>
              </button>

              {/* Nút Trong Suốt: Bật / Tắt Số Đo Thông Minh */}
              <button data-hand-clickable="hud-labels"
                type="button"
                onClick={() => {
                  onToggleLabels();
                  labSoundEngine.play('ui-toggle', 0.8);
                  onNotify(
                    showLabels
                      ? t('vp.n.measureOff')
                      : t('vp.n.measureOn'),
                    'info',
                  );
                }}
                className={`h-7 px-2.5 rounded-[7px] backdrop-blur-md border text-[11px] font-bold flex items-center gap-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-all cursor-pointer ${
                  showLabels
                    ? 'bg-emerald-950/45 hover:bg-emerald-900/65 border-emerald-400/80 text-[#5EEAD4]'
                    : 'bg-[#081528]/25 hover:bg-[#081528]/45 border-white/30 text-slate-300'
                }`}
                title={
                  showLabels
                    ? t('vp.u.smartOnT')
                    : t('vp.u.smartOffT')
                }
                aria-pressed={showLabels}
              >
                <Tag
                  className={`w-3.5 h-3.5 ${
                    showLabels ? 'text-[#5EEAD4]' : 'text-slate-400'
                  } drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]`}
                />
                <span>{showLabels ? t('vp.u.measureHover') : t('vp.u.measureOff')}</span>
              </button>

              {/* 2. Bật / Tắt chú thích tên trên đầu từng dụng cụ (?) */}
              <button data-hand-clickable="hud-guides"
                type="button"
                onClick={handleToggleDetailedGuides}
                className={`w-7 h-7 rounded-[7px] backdrop-blur-md border flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer ${
                  isDetailedGuideOn
                    ? 'bg-amber-500/25 hover:bg-amber-500/40 border-amber-300/85 text-white'
                    : 'bg-[#081528]/18 hover:bg-[#081528]/35 border-white/35 text-amber-300'
                }`}
                title={
                  isDetailedGuideOn
                    ? t('vp.u.labelsOnT')
                    : t('vp.u.labelsOff')
                }
                aria-pressed={isDetailedGuideOn}
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
              </button>

              {/* 3. Bật / Tắt Âm thanh hiện tượng phòng thí nghiệm */}
              <button
                type="button"
                onClick={() => {
                  const nextMuted = labSoundEngine.toggleMute();
                  if (!nextMuted) {
                    labSoundEngine.play('probe-measure', { value: 7.0 });
                    onNotify(
                      t('vp.n.soundOnLong'),
                      'success',
                    );
                  } else {
                    onNotify(t('vp.n.soundOffLong'), 'info');
                  }
                }}
                className={`w-7 h-7 rounded-[7px] backdrop-blur-md border flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer ${
                  !isSoundMuted
                    ? 'bg-[#081528]/18 hover:bg-emerald-900/35 border-emerald-400/75 text-[#4ADE80]'
                    : 'bg-[#081528]/18 hover:bg-[#081528]/35 border-white/35 text-slate-200'
                }`}
                title={
                  !isSoundMuted
                    ? t('vp.u.soundOnT')
                    : t('vp.u.soundOffT')
                }
                aria-label={t('vp.a.toggleSound')}
              >
                {!isSoundMuted ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#4ADE80] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                )}
              </button>

              {/* Chỉ hiển thị REC nếu đang trong phiên ghi hình */}
              {isRecordingVideo && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-[7px] bg-[#081528]/25 backdrop-blur-md border border-red-400/80 text-white shadow-[0_4px_14px_rgba(0,0,0,0.32)]">
                  <span className="flex items-center gap-1 font-mono text-[11px] font-extrabold text-red-200 pr-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isRecordingPaused
                          ? 'bg-amber-400'
                          : 'bg-red-500 animate-ping'
                      }`}
                    />
                    <span>{formatRecTime(recordingElapsedSec)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleStopVideoRecording}
                    className="w-6.5 h-6.5 rounded-[6px] bg-emerald-500/75 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer"
                    title={t('vp.t.stopRecExport')}
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              {!isTopRightToolbarCollapsed && (
                <>
                  {/* Nút Mặc định: Đưa góc nhìn về giữa thấy toàn bộ bàn thí nghiệm nằm đủ khung mô phỏng */}
                  <button data-hand-clickable="hud-focus-bench"
                    type="button"
                    onClick={() => handleFocusCameraPreset('bench-close')}
                    className="h-7 px-2 rounded-[7px] bg-[#081528]/35 hover:bg-cyan-500/35 backdrop-blur-md border border-cyan-300/75 text-cyan-100 flex items-center gap-1 shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer text-[11px] font-bold tracking-tight"
                    title={t('vp.t.centerView')}
                    aria-label={t('vp.a.defaultView')}
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-cyan-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                    <span>{t('vp.u.defaultWhole')}</span>
                  </button>

                  {/* Nút Trong Suốt: Bật / Tắt Số Đo Thông Minh */}
                  <button data-hand-clickable="hud-labels"
                    type="button"
                    onClick={() => {
                      onToggleLabels();
                      labSoundEngine.play('ui-toggle', 0.8);
                      onNotify(
                        showLabels
                          ? t('vp.n.measureOff')
                          : t('vp.n.measureOn'),
                        'info',
                      );
                    }}
                    className={`h-7 px-2.5 rounded-[7px] backdrop-blur-md border text-[11px] font-bold flex items-center gap-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-all cursor-pointer ${
                      showLabels
                        ? 'bg-emerald-950/45 hover:bg-emerald-900/65 border-emerald-400/80 text-[#5EEAD4]'
                        : 'bg-[#081528]/25 hover:bg-[#081528]/45 border-white/30 text-slate-300'
                    }`}
                    title={
                      showLabels
                        ? t('vp.u.smartOnT')
                        : t('vp.u.smartOffT')
                    }
                    aria-pressed={showLabels}
                  >
                    <Tag
                      className={`w-3.5 h-3.5 ${
                        showLabels ? 'text-[#5EEAD4]' : 'text-slate-400'
                      } drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]`}
                    />
                    <span>{showLabels ? t('vp.u.measureHover') : t('vp.u.measureOff')}</span>
                  </button>

                  {/* Cụm nút Tăng / Giảm cỡ chữ số đo trên dụng cụ (A- | % | A+) */}
                  <div
                    className="h-7 px-1 rounded-[7px] bg-[#081528]/45 backdrop-blur-md border border-emerald-400/75 flex items-center gap-0.5 shadow-[0_4px_14px_rgba(0,0,0,0.28)]"
                    title={t('vp.t.fontSize')}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!showLabels) onToggleLabels();
                        adjustReadoutFontScale(-0.1);
                      }}
                      className="h-5 px-1.5 rounded-[5px] bg-slate-900/80 hover:bg-emerald-600/60 border border-white/20 text-white font-mono text-[11px] font-black cursor-pointer transition-colors"
                      title={t('vp.t.decFontA')}
                      aria-label={t('vp.a.decFont')}
                    >
                      A-
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!showLabels) onToggleLabels();
                        else updateReadoutFontScale(1.25);
                      }}
                      className="h-5 px-1.5 rounded-[5px] hover:bg-white/10 text-[#5EEAD4] font-mono text-[11px] font-extrabold tabular-nums cursor-pointer"
                      title={t('vp.t.curFont')}
                    >
                      {Math.round(readoutFontScale * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!showLabels) onToggleLabels();
                        adjustReadoutFontScale(0.1);
                      }}
                      className="h-5 px-1.5 rounded-[5px] bg-slate-900/80 hover:bg-emerald-600/60 border border-white/20 text-white font-mono text-[11px] font-black cursor-pointer transition-colors"
                      title={t('vp.t.incFontA')}
                      aria-label={t('vp.a.incFont')}
                    >
                      A+
                    </button>
                  </div>

                  {/* 0. Bật / Tắt chú thích trên đầu từng dụng cụ (?) */}
                  <button data-hand-clickable="hud-guides"
                    type="button"
                    onClick={handleToggleDetailedGuides}
                    className={`w-7 h-7 rounded-[7px] backdrop-blur-md border flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer ${
                      isDetailedGuideOn
                        ? 'bg-amber-500/25 hover:bg-amber-500/40 border-amber-300/85 text-white'
                        : 'bg-[#081528]/18 hover:bg-[#081528]/35 border-white/35 text-amber-300'
                    }`}
                    title={
                      isDetailedGuideOn
                        ? t('vp.u.labelsOnT')
                        : t('vp.u.labelsOff')
                    }
                    aria-pressed={isDetailedGuideOn}
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                  </button>

                  {/* 1. Ghi hình thực hành / Điều khiển REC */}
                  {!isRecordingVideo ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleStartVideoRecording}
                        className="w-7 h-7 rounded-[7px] bg-[#081528]/18 hover:bg-red-600/45 backdrop-blur-md border border-red-400/75 text-white flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer"
                        title={t('vp.t.recordSteps')}
                        aria-label={t('vp.a.record')}
                      >
                        <Video className="w-3.5 h-3.5 text-red-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                      </button>

                      {completedRecordingSession && (
                        <button
                          type="button"
                          onClick={() => setShowVideoRecorderModal(true)}
                          className="w-7 h-7 rounded-[7px] bg-[#081528]/18 hover:bg-[#1E6BFF]/45 backdrop-blur-md border border-[#FACC15]/80 text-[#FACC15] hover:text-white flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer"
                          title={t('vp.t.exportVideoT', { n: completedRecordingSession.milestones.length })}
                          aria-label={t('vp.a.exportVideo')}
                        >
                          <Sparkles className="w-3.5 h-3.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-[7px] bg-[#081528]/25 backdrop-blur-md border border-red-400/80 text-white shadow-[0_4px_14px_rgba(0,0,0,0.32)]">
                      <span className="flex items-center gap-1 font-mono text-[11px] font-extrabold text-red-200 pr-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isRecordingPaused
                              ? 'bg-amber-400'
                              : 'bg-red-500 animate-ping'
                          }`}
                        />
                        <span>{formatRecTime(recordingElapsedSec)}</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          const activeInst = instances.find(
                            (i) => i.instanceId === selectedInstanceId,
                          );
                          const activeAst = activeInst
                            ? assetsMap.get(activeInst.assetId)
                            : undefined;
                          const manualLabel = activeAst
                            ? t('vp.n.markWith', { name: activeInst?.customLabel || activeAst.name[lang] })
                            : studentCurrentHint
                              ? t('vp.n.markHint', { hint: studentCurrentHint })
                              : t('vp.n.markNum', { n: recordedMilestonesCount + 1 });
                          recordStepMilestoneInternal(manualLabel, false);
                        }}
                        className="w-6.5 h-6.5 rounded-[6px] bg-[#1E6BFF]/55 hover:bg-[#1E6BFF]/80 border border-white/30 text-white flex items-center justify-center cursor-pointer"
                        title={t('vp.t.markStep')}
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={handlePauseResumeVideoRecording}
                        className="w-6.5 h-6.5 rounded-[6px] bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                        title={isRecordingPaused ? t('vp.t.resumeRec') : t('vp.t.pauseRec')}
                      >
                        {isRecordingPaused ? (
                          <Play className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Pause className="w-3.5 h-3.5 text-amber-300" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleStopVideoRecording}
                        className="w-6.5 h-6.5 rounded-[6px] bg-emerald-500/75 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer"
                        title={t('vp.t.stopRecExport')}
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  )}

                  {/* 2. Cài đặt Môi trường XYZ & Đồng hồ (Icon) */}
                  <button
                    type="button"
                    onClick={() => setShowEnvSpecModal(true)}
                    className="w-7 h-7 rounded-[7px] bg-[#081528]/18 hover:bg-[#081528]/35 backdrop-blur-md border border-white/35 text-white flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer"
                    title={t('vp.t.envSettingsT')}
                    aria-label={t('vp.a.envSettings')}
                  >
                    <Sliders className="w-3.5 h-3.5 text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                  </button>

                  {/* 3. Bật / Tắt Âm thanh hiện tượng (Icon) */}
                  <button
                    type="button"
                    onClick={() => {
                      const nextMuted = labSoundEngine.toggleMute();
                      if (!nextMuted) {
                        labSoundEngine.play('probe-measure', { value: 7.0 });
                        onNotify(
                          t('vp.n.soundOnLong'),
                          'success',
                        );
                      } else {
                        onNotify(t('vp.n.soundOffLong'), 'info');
                      }
                    }}
                    className={`w-7 h-7 rounded-[7px] backdrop-blur-md border flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer ${
                      !isSoundMuted
                        ? 'bg-[#081528]/18 hover:bg-emerald-900/35 border-emerald-400/75 text-[#4ADE80]'
                        : 'bg-[#081528]/18 hover:bg-[#081528]/35 border-white/35 text-slate-200'
                    }`}
                    title={
                      !isSoundMuted
                        ? t('vp.u.soundOnT')
                        : t('vp.u.soundOffT')
                    }
                    aria-label={t('vp.a.toggleSound')}
                  >
                    {!isSoundMuted ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#4ADE80] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-slate-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                    )}
                  </button>

                  {/* 4. Toàn màn hình / Thu nhỏ (Icon) */}
                  {isStudentMode && (
                    <button data-hand-clickable="hud-fullscreen"
                      type="button"
                      onClick={onToggleFullscreen}
                      className="w-7 h-7 rounded-[7px] bg-[#081528]/18 hover:bg-[#081528]/35 backdrop-blur-md border border-white/35 text-slate-100 flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer"
                      title={
                        isFullscreen ? t('vp.t.minimize') : t('vp.t.maximize')
                      }
                      aria-label={t('vp.a.fullscreen')}
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-3.5 h-3.5 text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5 text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
                      )}
                    </button>
                  )}
                </>
              )}

              {/* Nút Ẩn / Mở thanh công cụ góc phải trên (Nền màu đỏ thu gọn) */}
              <button data-hand-clickable="hud-toolbar-collapse"
                type="button"
                onClick={() => setIsTopRightToolbarCollapsed((v) => !v)}
                className="h-7 px-2 rounded-[7px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[11px] font-extrabold flex items-center justify-center gap-0.5 shadow-sm transition-colors cursor-pointer"
                title={
                  isTopRightToolbarCollapsed
                    ? t('vp.u.openTopRight')
                    : t('vp.u.hideTopRight')
                }
                aria-label={
                  isTopRightToolbarCollapsed
                    ? t('vp.u.openTopRight')
                    : t('vp.u.hideTopRight')
                }
              >
                {isTopRightToolbarCollapsed ? (
                  <>
                    <Sliders className="w-3.5 h-3.5 text-white" />
                    <span>{t('bot.dockOpenShort')}</span>
                  </>
                ) : (
                  <span>{t('side.hide')}</span>
                )}
              </button>
            </>
          )}
        </div>

        {/* Drag & Drop Target Overlay */}
        {isDragOver && (
          <div className="absolute inset-0 bg-[#1E6BFF]/15 border-2 border-dashed border-[#00BCEB] flex items-center justify-center z-30 pointer-events-none">
            <div className="bg-slate-900/60 backdrop-blur-md border border-[#00BCEB] px-6 py-3.5 rounded-[12px] shadow-lg text-center">
              <p className="text-[16px] font-bold text-white">
                {t('vp.u.dropHere')}
              </p>
            </div>
          </div>
        )}

        {/* Vòng 19 (1): hàng đợi Z2 — một pill tại một thời điểm (§4.2b).
            11/12/2026 (lệnh user): pill dời khỏi giữa-trên vào cột trái,
            trên/dưới không gian mô phỏng dọn trống cho thiết bị + sơ đồ mạng. */}
        {z2Active && (
          <div className="absolute left-2 top-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-start gap-2 max-w-[min(340px,46vw)]">
            {z2Active.kind === 'dock' && (
              <div className="bg-slate-950/25 backdrop-blur-[2px] border border-[#00BCEB]/40 text-cyan-200 px-3 py-0.5 rounded-full text-[12px] font-bold shadow-xs pointer-events-none whitespace-nowrap">
                {activeDockHint}
              </div>
            )}
            {z2Active.kind === 'wire' && pendingWireConnection && (
              <div className="bg-sky-950/90 backdrop-blur-xs border border-sky-400 text-sky-100 px-3.5 py-1.5 rounded-[12px] text-[12px] font-bold shadow-lg flex flex-col items-start gap-0.5 animate-pulse pointer-events-auto max-w-full">
                <div className="flex items-center gap-2 flex-wrap">
                  <span>
                    {/* Vòng 13 (1c): cặp đèn↔nguồn giữ banner cũ; chốt mạch dùng
                    banner chung với tên chốt nguồn (đã lưu trong sourceLabel). */}
                    {pendingWireConnection.sourceArch === 'optical-lamp' ||
                    pendingWireConnection.sourceArch === 'optical-power-supply'
                      ? t('vp.u.wireConnect', { pol: pendingWireConnection.polarity === 'pos' ? t('vp.u.redPos') : t('vp.u.blackNeg'), dev: pendingWireConnection.sourceArch === 'optical-lamp' ? t('vp.u.psu') : t('vp.u.lampDev') })
                      : t('vp.u.wireConnectGeneric', { label: pendingWireConnection.sourceLabel })}
                  </span>
                  <button data-hand-clickable="hud-wire-cancel"
                    type="button"
                    onClick={() => {
                      setPendingWireConnection(null);
                      pendingWireConnectionRef.current = null;
                    }}
                    className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer text-[10.5px] border border-white/20"
                  >
                    {t('vp.u.cancel')}
                  </button>
                </div>
                {/* Vòng 54: dòng hướng dẫn tháo dây trong banner chờ nối
                (Phiên 15 §8c) — cùng mặt phẳng với thao tác nối dây. */}
                <div className="text-[11px] font-normal text-sky-200/90">
                  {t('wireUnplug.bannerHint')}
                </div>
              </div>
            )}
            {z2Active.kind === 'eureka' && neuralCausalInferences.length > 0 && (
              <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#050B18]/85 backdrop-blur-md border border-emerald-400/60 shadow-[0_4px_16px_rgba(0,0,0,0.45)] text-[11.5px] whitespace-nowrap overflow-hidden pointer-events-none">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="font-mono font-bold text-amber-300 truncate">
                  ✨ {neuralCausalInferences[0].computedValueText}
                </span>
              </div>
            )}
            {z2Active.kind === 'error' && simulatedError && (
              <div className="bg-slate-900/80 backdrop-blur-md border-2 border-[#FF647C] px-4 py-2.5 rounded-[10px] text-xs text-white flex items-center gap-3 max-w-md shadow-lg pointer-events-auto">
                <AlertTriangle className="w-4 h-4 text-[#FF647C] shrink-0" />
                <div className="flex-1">
                  <p className="font-bold">{t('vp.u.glbErr')}</p>
                  <p className="text-slate-300 mt-0.5">{simulatedError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSimulatedError(null);
                    requestRenderRef.current();
                    onNotify(t('vp.n.gltfRestored'), 'success');
                  }}
                  className="px-2.5 py-1 bg-[#1E6BFF] text-white font-semibold rounded whitespace-nowrap"
                >
                  {t('vp.u.retry')}
                </button>
              </div>
            )}
            {z2Active.kind === 'toast' && z2Active.toast && (
              <div
                role="status"
                aria-live="polite"
                className={`relative rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.5)] px-4 py-2.5 flex items-center gap-3 text-sm backdrop-blur-2xl border pointer-events-auto max-w-md ${
                  z2Active.toast.tone === 'success'
                    ? 'bg-slate-950/45 border-emerald-500/40 text-emerald-100'
                    : z2Active.toast.tone === 'warning'
                      ? 'bg-slate-950/45 border-amber-500/40 text-amber-100'
                      : z2Active.toast.tone === 'error'
                        ? 'bg-slate-950/45 border-rose-500/40 text-rose-100'
                        : 'bg-slate-950/45 border-cyan-500/40 text-cyan-100'
                }`}
              >
                {z2Active.toast.tone === 'success' && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                )}
                {z2Active.toast.tone === 'warning' && (
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                )}
                {z2Active.toast.tone === 'error' && (
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
                {z2Active.toast.tone === 'info' && (
                  <Info className="w-5 h-5 text-cyan-400 shrink-0" />
                )}
                <span className="font-semibold text-slate-100 flex-1 leading-snug">
                  <RichMathText text={z2Active.toast.message} />
                </span>
                <button
                  type="button"
                  onClick={() => onDismissToast?.(z2Active.toast!.id)}
                  className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition-all cursor-pointer shrink-0"
                >
                  {t('layout.close')}
                </button>
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/10 overflow-hidden rounded-b-2xl">
                  <div
                    key={z2Active.toast.id}
                    className={`h-full ${
                      z2Active.toast.tone === 'success'
                        ? 'bg-emerald-400/80'
                        : z2Active.toast.tone === 'warning'
                          ? 'bg-amber-400/80'
                          : z2Active.toast.tone === 'error'
                            ? 'bg-rose-400/80'
                            : 'bg-cyan-400/80'
                    }`}
                    style={{
                      animation: `toastCountdown ${toastTtlMs(z2Active.toast.tone)}ms linear forwards`,
                    }}
                  />
                </div>
              </div>
            )}
            {z2QueuedCount > 0 && (
              <span className="text-[11px] font-bold text-slate-300 bg-slate-950/60 border border-white/20 rounded-full px-2 py-0.5 whitespace-nowrap pointer-events-none">
                {t('layout.moreQueued', { n: z2QueuedCount })}
              </span>
            )}
          </div>
        )}

        {/* Vòng 51: chip xoay KHUNG NHÌN 2 tay — hướng + góc tích lũy + trạng
            thái biên, ngay dưới pill Z2 (top-2) để không che vật. Viền tím
            (phân biệt với chip xoay VẬT / zoom). Ẩn ~1 s sau khi kết thúc. */}
        {viewportRotateChip && (
          <div className="absolute top-12 right-2 z-30 pointer-events-none">
            <div className="rounded-full border border-violet-400/60 bg-[#1a1033]/85 backdrop-blur-md text-violet-100 px-3 py-1 text-[12px] font-bold shadow-[0_6px_18px_rgba(0,0,0,0.45)] whitespace-nowrap">
              {t(
                viewportRotateChip.dir === 'right'
                  ? 'layout.handViewportRotateChipRight'
                  : 'layout.handViewportRotateChipLeft',
                { deg: viewportRotateChip.deg },
              )}
              {viewportRotateChip.atEdge ? ` · ${t('layout.handViewportRotateEdgeShort')}` : ''}
            </div>
          </div>
        )}

        {viewportRotateFlash && (
          <div
            key={viewportRotateFlash.key}
            aria-hidden
            className="absolute top-1/2 z-30 pointer-events-none text-violet-300"
            style={{
              [viewportRotateFlash.dir === 'right' ? 'right' : 'left']: '18px',
              animation: 'handRotateFlash 600ms ease-out forwards',
            } as React.CSSProperties}
          >
            <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
              <path
                d={viewportRotateFlash.dir === 'right' ? 'M18 10 A30 30 0 1 1 10 44' : 'M54 10 A30 30 0 1 0 62 44'}
                stroke="currentColor" strokeWidth="6" strokeLinecap="round"
              />
              <path
                d={viewportRotateFlash.dir === 'right' ? 'M8 30 L10 48 L26 40 Z' : 'M64 30 L62 48 L46 40 Z'}
                fill="currentColor"
              />
            </svg>
          </div>
        )}

        {/* Floating Interactive Terminal Tooltip when hovering Red/Black binding posts */}
        {hoveredTerminal && !dragStateRef.current.isDragging && (
          <div
            className="absolute z-40 pointer-events-none -translate-x-1/2 -translate-y-full mb-3 px-2.5 py-1 rounded-[8px] border shadow-xl backdrop-blur-md text-white flex flex-col gap-0.5 animate-in fade-in duration-100"
            style={{
              left: `${Math.round(hoveredTerminal.screenX)}px`,
              top: `${Math.round(hoveredTerminal.screenY)}px`,
              backgroundColor:
                hoveredTerminal.polarity === 'pos'
                  ? 'rgba(185, 28, 28, 0.92)'
                  : hoveredTerminal.polarity === 'neg'
                    ? 'rgba(15, 23, 42, 0.95)'
                    : 'rgba(51, 65, 85, 0.95)',
              borderColor:
                hoveredTerminal.polarity === 'pos'
                  ? '#f87171'
                  : hoveredTerminal.polarity === 'neg'
                    ? '#64748b'
                    : '#94a3b8',
            }}
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              {/* Vòng 13 (1c): chỉ hiện icon 🔴/⚫ khi chốt có phân cực; chốt
              không phân cực (RES/RHE) chỉ hiện tên chốt. */}
              {hoveredTerminal.polarity !== null && (
                <span className="text-xs">
                  {hoveredTerminal.polarity === 'pos' ? '🔴' : '⚫'}
                </span>
              )}
              <span className="text-[11px] font-extrabold">
                {hoveredTerminal.label}
              </span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                  hoveredTerminal.isConnected
                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                    : 'bg-black/50 text-amber-300 border border-amber-400/40'
                }`}
              >
                {/* Vòng 13 (1c): chốt mạch đã nối hiện tên thiết bị đích thay
                vì chỉ "đã cắm". */}
                {hoveredTerminal.isConnected
                  ? hoveredTerminal.connectedTo
                    ? t('vp.u.connectedTo', { dev: hoveredTerminal.connectedTo })
                    : t('vp.u.plugged')
                  : t('vp.u.dragWire')}
              </span>
            </div>
            {/* Vòng 14 (3a/3b): cảnh báo dây quá dài / sai jack (đọc từ
            solver qua meterWiring + độ dài dây thực tế). */}
            {hoveredTerminal.isTooLong && (
              <div className="text-[10px] font-bold text-amber-200 whitespace-nowrap">
                ⚠️ {t('solver.wiring.cableTooLong', { p0: '1', p1: '0.70' })}
              </div>
            )}
            {hoveredTerminal.isWrongJack && (
              <div className="text-[10px] font-bold text-amber-200 whitespace-nowrap">
                ⚠️ {t('solver.wiring.wrongJack')}
              </div>
            )}
            {/* Vòng 54: chốt đã cắm thì tooltip nói thẳng cách tháo dây
            (bấm lại chốt) — gợi ý ngay tại điểm thao tác. */}
            {hoveredTerminal.isConnected && (
              <div className="text-[10px] font-bold text-emerald-200 whitespace-nowrap">
                {t('wireUnplug.tooltipHint')}
              </div>
            )}
          </div>
        )}

        {/* Live Contextual Neural Synapse Relationship Introduction Panel */}
        {viewMode === 'lab-scene' &&
          Boolean(isNeuralGuideEnabled ?? neuralConnectionEngine.isGuideEnabled) &&
          activeInstance &&
          isNeuralSynapseIntroOpen && (
            <NeuralSynapseIntroPanel
              selectedInstance={activeInstance}
              allInstances={instances}
              assetsMap={assetsMap}
              isNeuralGuideEnabled={Boolean(
                isNeuralGuideEnabled ?? neuralConnectionEngine.isGuideEnabled,
              )}
              onToggleNeuralGuide={() => {
                neuralConnectionEngine.toggleGuideEnabled();
                requestRenderRef.current?.();
              }}
              onOpenNeuralModal={(deviceId) => {
                window.dispatchEvent(
                  new CustomEvent('openlab:open-neural-modal', {
                    detail: { deviceId: deviceId || activeInstance.assetId },
                  }),
                );
              }}
              onDropAssetIntoScene={(assetId) => {
                onDropAssetIntoScene(assetId, [0.18, 0, 0.08]);
                onNotify?.(
                  t('vp.u.neuralPlaced'),
                  'success',
                );
              }}
              onClose={() => setIsNeuralSynapseIntroOpen(false)}
              isDarkMode={isDarkMode}
            />
          )}

        {/* Re-open Pill if user dismissed Neural Synapse Intro Panel */}
        {viewMode === 'lab-scene' &&
          Boolean(isNeuralGuideEnabled ?? neuralConnectionEngine.isGuideEnabled) &&
          activeInstance &&
          !isNeuralSynapseIntroOpen && (
            <div className="absolute top-12 left-3 z-30 pointer-events-auto">
              <button
                type="button"
                onClick={() => setIsNeuralSynapseIntroOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-[#061122]/90 hover:bg-[#0c1f3d] border border-cyan-400/50 text-cyan-200 text-xs font-bold backdrop-blur-xl shadow-xl flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                title={t('vp.t.neuralPanel')}
              >
                <span>🧠</span>
                <span>{t('vp.u.neuralLink')}</span>
              </button>
            </div>
          )}

        {/* 13/12/2026 (lệnh user): bỏ chú thích "Bước..." luôn hiện trên
            màn hình mô phỏng (card/pill hướng dẫn bước). Logic hướng dẫn,
            guard, chấm điểm và panel Hướng dẫn mở chủ động giữ nguyên;
            chỉ còn nút xem báo cáo điểm của workflow đang chạy. */}
        {guideNextAction && !annotationPrefs.annotationsHidden && (
          <div className="absolute top-20 left-3 z-30 pointer-events-auto">
            {/* Vòng 16 §3 (C-20): nút mở báo cáo điểm — chấm từ LabEventLog
                của workflow đang chạy (modal lazy, eventLogs là state nội bộ
                của viewport). Giới hạn: chỉ workflow thí điểm có nút này. */}
            <button
              type="button"
              onClick={() => setShowGradeReport(true)}
              className="mt-2 px-3 py-1.5 rounded-xl bg-[#0B172A]/85 backdrop-blur-md border border-[#38BDF8]/50 text-[13px] font-bold text-[#7DD3FC] hover:bg-[#0B172A] cursor-pointer shadow"
            >
              📊 {t('grade.viewButton')}
            </button>
          </div>
        )}

        {/* Vòng 16 §3 (C-20) + Vòng 19 (§6.8): modal báo cáo điểm tự động —
            modal không chặn nên có nút thu nhỏ thành pill (Z3). */}
        {showGradeReport && !gradeMinimized && (
          <React.Suspense fallback={null}>
            <GradeReportModal
              isOpen={showGradeReport}
              onClose={() => {
                setShowGradeReport(false);
                setGradeMinimized(false);
              }}
              onMinimize={() => setGradeMinimized(true)}
              workflowId={guideNextAction?.workflowId ?? null}
              attempts={
                guideNextAction?.workflowId
                  ? listAttempts(gradeAcc, guideNextAction.workflowId)
                  : []
              }
            />
          </React.Suspense>
        )}
        {showGradeReport && gradeMinimized && (
          <MinimizedModalPill
            title={t('grade.title')}
            onRestore={() => setGradeMinimized(false)}
            onClose={() => {
              setShowGradeReport(false);
              setGradeMinimized(false);
            }}
          />
        )}

        {/* Loading Progress Indicator */}
        {loadingCount > 0 && (
          <div className="absolute top-3 left-3 bg-slate-900/45 backdrop-blur-md border border-white/25 px-3 py-1.5 rounded-[9px] text-[13px] text-slate-100 font-semibold flex items-center gap-2 z-20 shadow-xs">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#00BCEB]" />
            <span>3D...</span>
          </div>
        )}

        {/* Vòng 19 (1): banner lỗi tải đã chuyển vào hàng đợi Z2 (slot trên) —
            chỉ còn 1 pill giữa-trên tại một thời điểm. */}

        {/* Thanh chú thích / thông số thu gọn nằm sát đáy khung mô phỏng khi rê chuột (Chỉ hiện khi mở hướng dẫn chi tiết ?) */}
        {showLabels &&
          !annotationPrefs.annotationsHidden &&
          isDetailedGuideOn &&
          hoveredEquipment &&
          !dragStateRef.current.isDragging &&
          viewMode === 'lab-scene' && (
            <div
              className="absolute left-2 bottom-16 z-30 pointer-events-none rounded-2xl border border-white/40 bg-[#081528]/82 backdrop-blur-md text-white px-3 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.45)] max-w-[min(300px,46vw)] flex flex-col items-start gap-0.5 overflow-hidden"
              role="tooltip"
            >
              <span className="text-[11.5px] font-extrabold text-amber-200 shrink-0">
                {hoveredEquipment.title}
              </span>
              {hoveredEquipment.readoutBadge && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 text-[#5EEAD4] border border-[#2DD4BF] text-[11px] font-mono font-black tabular-nums shrink-0">
                  {hoveredEquipment.readoutBadge}
                </span>
              )}
              <span className="text-[11px] font-medium text-slate-200 truncate">
                — {hoveredEquipment.interactionHint}
              </span>
            </div>
          )}

        {/* Menu Chuột Phải (Right-Click Context Menu) trực tiếp trên Dụng Cụ 3D — Glassmorphism trong suốt mờ + Chữ đậm */}
        {viewportContextMenu && (
          <div
            style={{
              left: `${viewportContextMenu.x}px`,
              top: `${viewportContextMenu.y}px`,
            }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-50 w-[268px] rounded-[13px] bg-[#081528]/60 backdrop-blur-2xl border-[1.5px] border-[#38BDF8]/75 shadow-[0_16px_42px_rgba(0,0,0,0.62)] text-white p-2 space-y-1"
          >
            <div className="px-2.5 py-1.5 border-b border-white/25 flex items-center gap-2.5">
              {/* Khung ảnh nhỏ sắc nét KHÔNG làm mờ */}
              <div className="w-10 h-10 rounded-[8px] bg-white border border-slate-300 flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
                <EquipmentThumbnailSvg
                  archetype={viewportContextMenu.asset.geometry.proceduralArchetype}
                  assetId={viewportContextMenu.asset.assetId}
                  className="w-8 h-8"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10.5px] font-extrabold text-[#7DD3FC] uppercase tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                  {t('vp.u.toolsOnBench')}
                </div>
                <div className="text-[13px] font-extrabold text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {viewportContextMenu.customLabel || viewportContextMenu.asset.name[lang]}
                </div>
                <div className="text-[11px] font-mono font-bold text-amber-200 truncate">
                  {viewportContextMenu.asset.assetId}
                </div>
              </div>
            </div>

            {onQuickLabAction && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const instId = viewportContextMenu.instanceId;
                    setViewportContextMenu(null);
                    onSelectInstance(instId);
                    setIsNeuralSynapseIntroOpen(true);
                  }}
                  className="w-full px-2.5 py-2.5 rounded-[8px] bg-gradient-to-r from-[#1E1B4B] to-[#0F2847] hover:from-[#2E296E] hover:to-[#174378] border border-[#9B83FF]/70 text-left text-[12.5px] font-extrabold text-[#E8F2FF] flex items-center gap-2 cursor-pointer transition-all shadow-sm"
                >
                  <span className="text-sm shrink-0">🧠</span>
                  <span>{t('vp.u.viewNeural')}</span>
                </button>

                {viewportContextMenu.asset.geometry.proceduralArchetype ===
                  'optical-microscope' && (
                  <button data-hand-clickable="hud-quick-open-microscope-viewport"
                    type="button"
                    onClick={() => {
                      const instId = viewportContextMenu.instanceId;
                      setViewportContextMenu(null);
                      onQuickLabAction('open-microscope-viewport', instId);
                    }}
                    className="w-full px-2.5 py-2.5 rounded-[8px] bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-left text-[13px] font-black text-white flex items-center gap-2 cursor-pointer transition-all shadow-md border border-sky-400/50"
                  >
                    <Eye className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{t('vp.u.microscope')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const instId = viewportContextMenu.instanceId;
                    setViewportContextMenu(null);
                    onQuickLabAction('open-sgk-profile', instId);
                  }}
                  className="w-full px-2.5 py-2 rounded-[8px] hover:bg-[#1E6BFF]/80 text-left text-[12.5px] font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Camera className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{t('vp.u.productInfo')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const instId = viewportContextMenu.instanceId;
                    setViewportContextMenu(null);
                    onQuickLabAction('edit-product-info', instId);
                  }}
                  className="w-full px-2.5 py-2 rounded-[8px] hover:bg-[#1E6BFF]/75 text-left text-[12.5px] font-bold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Sliders className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <span>{t('vp.u.editProduct')}</span>
                </button>

                <button data-hand-clickable="hud-quick-rotate-90"
                  type="button"
                  onClick={() => {
                    const instId = viewportContextMenu.instanceId;
                    setViewportContextMenu(null);
                    onQuickLabAction('rotate-90', instId);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[8px] hover:bg-white/10 text-left text-[12px] font-semibold text-slate-200 flex items-center gap-2 cursor-pointer transition-colors border-t border-white/15 pt-2"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                  <span>{t('vp.u.rotate90Lbl')}</span>
                </button>

                <button data-hand-clickable="hud-quick-to-shelf"
                  type="button"
                  onClick={() => {
                    const instId = viewportContextMenu.instanceId;
                    setViewportContextMenu(null);
                    onQuickLabAction('delete-instance', instId);
                  }}
                  className="w-full px-2.5 py-2 rounded-[8px] bg-sky-950/75 hover:bg-sky-600/85 border border-sky-400/60 text-left text-[12.5px] font-extrabold text-sky-200 hover:text-white flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Layers className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>
                    {instances.find((i) => i.instanceId === viewportContextMenu.instanceId)
                      ?.instanceState.attachmentSlot === 'shelf'
                      ? t('vp.u.fromShelf')
                      : t('vp.u.toShelf')}
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Projected 3D Equipment Badges: Chỉ hiển thị giá trị đo & đơn vị gọn nhỏ, nền trong suốt, lơ lửng không che thiết bị */}
        {showLabels &&
          !annotationPrefs.annotationsHidden &&
          viewMode === 'lab-scene' &&
          projectedLabels.map((lbl) => {
            const isHovered = hoveredEquipment?.instanceId === lbl.instanceId;
            const isDraggingThis = dragStateRef.current.instanceId === lbl.instanceId;

            // Rà chuột tới, đang được chọn, hoặc đang kéo mới hiển thị
            if (!lbl.isSelected && !isHovered && !isDraggingThis) {
              return null;
            }

            // Chỉ hiển thị giá trị đo được và đơn vị tương ứng (gọn nhỏ, không che dụng cụ)
            const compactValue = formatCompactMeasuredValue(lbl.readoutBadge);
            if (!compactValue) {
              return null;
            }

            const numPx = Math.round(
              (lbl.isSelected ? 12.5 : 11.5) * readoutFontScale,
            );

            return (
              <div
                key={lbl.instanceId}
                style={{
                  transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -100%)`,
                }}
                className={`absolute top-0 left-0 z-20 pointer-events-none select-none transition-all duration-150 backdrop-blur-[2px] px-1.5 py-0.5 rounded-[5px] border flex items-center justify-center whitespace-nowrap shadow-xs animate-in fade-in zoom-in-95 ${
                  // Vòng 19 (§4.2): đang kéo vật → nhãn mờ 40% để tay không rối.
                  dragStateRef.current.isDragging ? 'opacity-60 ' : ''
                }${
                  lbl.isSelected
                    ? 'bg-cyan-950/25 border-cyan-400/70 text-cyan-200 shadow-[0_2px_8px_rgba(6,182,212,0.25)]'
                    : 'bg-black/20 border-white/20 text-[#5EEAD4] shadow-[0_2px_6px_rgba(0,0,0,0.35)]'
                }`}
              >
                <span
                  style={{ fontSize: `${numPx}px`, lineHeight: 1.15 }}
                  className="font-mono font-black tabular-nums tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                >
                  {compactValue}
                </span>
              </div>
            );
          })}

        {/* Vòng 59 (RS-S-9): nhãn dấu hiệu chặn tại vật (vòng 3D vẽ trong
            updateProjectedOverlays) — 1 nhãn duy nhất, chữ ngắn đọc được
            khi tắt màu. */}
        {viewMode === 'lab-scene' && rotateBlockedSignLabel && (
          <div
            style={{
              transform: `translate3d(${rotateBlockedSignLabel.x}px, ${rotateBlockedSignLabel.y}px, 0) translate(-50%, -100%)`,
            }}
            className="absolute top-0 left-0 z-30 pointer-events-none select-none px-2 py-1 rounded-[6px] border border-amber-400/80 bg-amber-950/85 text-amber-200 shadow-[0_2px_8px_rgba(245,158,11,0.35)] whitespace-nowrap"
          >
            <span className="text-[12px] font-extrabold leading-tight">
              {rotateBlockedSignLabel.reason === 'a3'
                ? t('layout.handRotateBlockedSignA3')
                : t('layout.handRotateBlockedSignG6')}
            </span>
          </div>
        )}

        {/* Vòng 67: nhãn flash cạnh vừa sống sau tap (1,5 s) + nhãn bộ
            phận exploded view. */}
        {viewMode === 'lab-scene' && flashLabel && (
          <div
            style={{
              transform: `translate3d(${flashLabel.x}px, ${flashLabel.y}px, 0) translate(-50%, -100%)`,
            }}
            className="absolute top-0 left-0 z-30 pointer-events-none select-none px-2 py-1 rounded-[6px] border border-emerald-400/80 bg-emerald-950/85 text-emerald-200 shadow-[0_2px_8px_rgba(52,211,153,0.35)] whitespace-nowrap"
          >
            <span className="text-[12px] font-extrabold leading-tight">{flashLabel.text}</span>
          </div>
        )}
        {viewMode === 'lab-scene' &&
          explodeLabels.map((l) => (
            <div
              key={l.text}
              style={{
                transform: `translate3d(${l.x}px, ${l.y}px, 0) translate(-50%, -100%)`,
              }}
              className="absolute top-0 left-0 z-30 pointer-events-none select-none px-2 py-0.5 rounded-[6px] border border-yellow-400/70 bg-yellow-950/80 text-yellow-100 whitespace-nowrap"
            >
              <span className="text-[11px] font-bold leading-tight">{l.text}</span>
            </div>
          ))}

        {/* GĐ1 14/12/2026: nhãn slider/clutch/ý định (1 nhãn, xem
            updateProjectedOverlays) — chữ đọc được khi tắt màu. */}
        {viewMode === 'lab-scene' && gd1Label && (
          <div
            style={{
              transform: `translate3d(${gd1Label.x}px, ${gd1Label.y}px, 0) translate(-50%, -100%)`,
            }}
            className="absolute top-0 left-0 z-30 pointer-events-none select-none px-2 py-1 rounded-[6px] border border-violet-400/80 bg-violet-950/85 text-violet-100 shadow-[0_2px_8px_rgba(167,139,250,0.35)] whitespace-nowrap"
          >
            <span className="text-[12px] font-extrabold leading-tight">{gd1Label.text}</span>
          </div>
        )}

        {/* Vòng 19 (1): MICRO-HUD Eureka đã chuyển vào hàng đợi Z2 (slot trên) —
            không còn 2 pill cùng top-2 đè nhau. */}

        {/* Thanh điều khiển Mở van lấy nước theo thể tích cần — Gọn 1 hàng ngang sát đáy khung mô phỏng */}
        {viewMode === 'lab-scene' &&
          onDispenseWaterVolume &&
          isWaterValveOpenUI && (() => {
            const dispenserInst = instances.find(
              (i) =>
                i.visible &&
                assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
                  'water-dispenser',
            );
            const dispenserRemainMl = dispenserInst
              ? (knownLiquidMl(dispenserInst.instanceState) ?? 0)
              : 0;
            const receivingVessels = instances.filter((i) => {
              if (!i.visible) return false;
              const arch = assetsMap.get(i.assetId)?.geometry.proceduralArchetype;
              return (
                arch === 'graduated-cylinder' ||
                arch === 'beaker-250' ||
                arch === 'overflow-can' ||
                arch === 'erlenmeyer-flask' ||
                arch === 'porcelain-dish'
              );
            });
            const resolvedTargetId =
              receivingVessels.some((v) => v.instanceId === valveTargetInstanceId)
                ? valveTargetInstanceId
                : activeInstance &&
                    receivingVessels.some(
                      (v) => v.instanceId === activeInstance.instanceId,
                    )
                  ? activeInstance.instanceId
                  : receivingVessels[0]?.instanceId ?? '';
            const parsedMl = Math.max(
              0.5,
              Math.min(500, Number(valveInputMl) || 0),
            );

            return (
              <div className="absolute left-2 right-[156px] bottom-1 z-30 rounded-xl border border-cyan-400/40 bg-slate-950/25 backdrop-blur-[3px] text-white px-2.5 py-1 shadow-sm flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11.5px] font-extrabold text-sky-200">
                    {t('vp.u.waterValve', { v: formatLocalizedNumber(dispenserRemainMl, 0, lang) })}
                  </span>
                  {dispenserInst && (
                    <button data-hand-clickable="hud-dispense"
                      type="button"
                      onClick={() =>
                        onDispenseWaterVolume(
                          dispenserInst.instanceId,
                          1000,
                          'refill-dispenser',
                        )
                      }
                      className="px-1.5 py-0.5 rounded bg-sky-500/25 hover:bg-sky-500/45 border border-sky-300/70 text-[10.5px] font-mono font-bold text-white cursor-pointer"
                      title={t('vp.t.fillWater')}
                    >
                      +1000ml
                    </button>
                  )}
                </div>

                {/* Chọn dụng cụ hứng + Nhập ml + Mức nhanh + Nút xả */}
                <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end">
                  <select
                    value={resolvedTargetId}
                    onChange={(e) => setValveTargetInstanceId(e.target.value)}
                    className="rounded-[6px] bg-slate-950/80 border border-white/35 focus:border-[#00BCEB] px-2 py-0.5 text-[11px] font-bold text-white outline-none max-w-[210px]"
                  >
                    {receivingVessels.map((v) => {
                      const vAsset = assetsMap.get(v.assetId);
                      const vArch = vAsset?.geometry.proceduralArchetype;
                      const vCap =
                        vArch === 'overflow-can'
                          ? 210
                          : vAsset?.scientificProperties.capacity?.value ?? 100;
                      const vCur = knownLiquidMl(v.instanceState) ?? 0;
                      const vSym = vAsset ? getEquipmentSymbol(vAsset) : '🧪';
                      return (
                        <option
                          key={v.instanceId}
                          value={v.instanceId}
                          className="bg-[#0B172A] text-white font-bold"
                        >
                          {vSym} {formatLocalizedNumber(vCur, 1, lang)}/{formatLocalizedNumber(vCap, 0, lang)}ml ({v.customLabel || vAsset?.name[lang]})
                        </option>
                      );
                    })}
                  </select>

                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0.5}
                      max={250}
                      step={0.5}
                      value={valveInputMl}
                      onChange={(e) => setValveInputMl(e.target.value)}
                      className="w-16 rounded-[6px] bg-slate-950/80 border border-[#2DD4BF] px-1.5 py-0.5 font-mono text-[12px] font-extrabold text-[#67E8F9] tabular-nums outline-none"
                      placeholder="ml"
                    />
                    <span className="font-mono text-[11px] font-bold text-[#5EEAD4]">
                      ml
                    </span>
                  </div>

                  <div className="hidden md:flex items-center gap-1">
                    {[10, 25, 50, 100].map((preset) => (
                      <button data-hand-clickable="hud-valve-preset"
                        key={preset}
                        type="button"
                        onClick={() => setValveInputMl(String(preset))}
                        className={`px-1.5 py-0.5 rounded font-mono text-[10.5px] font-bold cursor-pointer border ${
                          Number(valveInputMl) === preset
                            ? 'bg-[#1E6BFF] text-white border-white'
                            : 'bg-slate-900/70 text-slate-200 border-white/25 hover:border-[#00BCEB]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <button data-hand-clickable="hud-dispense-add"
                    type="button"
                    disabled={!resolvedTargetId}
                    onClick={() => {
                      if (!resolvedTargetId) return;
                      triggerDispenseVisualAnimation(
                        resolvedTargetId,
                        parsedMl,
                        'add',
                      );
                      onDispenseWaterVolume(resolvedTargetId, parsedMl, 'add');
                    }}
                    className="px-2 py-0.5 rounded-[6px] bg-[#1E6BFF] hover:bg-[#1552C7] border border-white/30 disabled:opacity-40 text-white font-mono text-[11px] font-extrabold cursor-pointer tabular-nums"
                  >
                    +{formatLocalizedNumber(parsedMl, 1, lang)}ml
                  </button>
                  <button data-hand-clickable="hud-dispense-set"
                    type="button"
                    disabled={!resolvedTargetId}
                    onClick={() => {
                      if (!resolvedTargetId) return;
                      triggerDispenseVisualAnimation(
                        resolvedTargetId,
                        parsedMl,
                        'set',
                      );
                      onDispenseWaterVolume(resolvedTargetId, parsedMl, 'set');
                    }}
                    className="px-2 py-0.5 rounded-[6px] bg-emerald-600/85 hover:bg-emerald-600 disabled:opacity-40 border border-emerald-300/80 text-white font-mono text-[11px] font-extrabold cursor-pointer tabular-nums"
                    title={t('vp.t.setLevel', { v: formatLocalizedNumber(parsedMl, 1, lang) })}
                  >
                    ={formatLocalizedNumber(parsedMl, 1, lang)}ml
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsWaterValveOpenUI(false)}
                    className="px-1.5 py-0.5 rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[10.5px] font-extrabold flex items-center gap-0.5 cursor-pointer"
                    aria-label={t('vp.a.closeWater')}
                  >
                    <X className="w-3 h-3 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            );
          })()}

        {/* DEVICE BOTTOM BAR: Thanh điều khiển & thông số cực gọn nằm sát dưới cùng trong khung mô phỏng (Không che vật thể 3D) */}
        {viewMode === 'lab-scene' &&
          activeInstance &&
          activeAsset &&
          onQuickLabAction &&
          (() => {
            const liveReadout = computeLiveEquipmentReadout(
              activeInstance,
              activeAsset,
              // Vòng 7 (B): U cho thang A (R = U/I) — điện áp đặt nguồn gần nhất.
              activeAsset?.geometry.proceduralArchetype === 'digital-multimeter'
                ? findNearestSourceVoltageV(activeInstance, instances, assetsMap)
                : null,
              lang,
            );
            const eqSymbol = getEquipmentSymbol(activeAsset);
            const dims = activeAsset.geometry.boundingBoxM;
            const dimsMmText = `${Math.round(dims.width * 1000)}×${Math.round(
              dims.height * 1000,
            )}×${Math.round(dims.depth * 1000)}mm`;
            const previewEntry = equipmentImagePreviewController.getEntry(
              activeAsset.assetId,
            );
            const realPhotoSrc =
              previewEntry?.realPhotoMeta.available &&
              previewEntry?.realPhotoMeta.sourceKind === 'real-photo'
                ? previewEntry.realPhotoMeta.src
                : null;

            // STATE A: COLLAPSED PILL (Thu gọn tối đa sát mép lề dưới, NỀN TRONG SUỐT HOÀN TOÀN)
            if (deviceSheetMode === 'collapsed') {
              return (
                <div className="absolute bottom-1 left-2 z-20 flex items-center gap-1.5 bg-slate-950/20 backdrop-blur-[2px] border border-white/20 hover:border-cyan-400/50 rounded-full pl-2.5 pr-1 py-0.5 shadow-sm max-w-[94vw] transition-colors">
                  <span className="text-[13px] leading-none" aria-hidden="true">
                    {eqSymbol}
                  </span>
                  <span className="text-[12px] font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] truncate max-w-[170px]">
                    {activeInstance.customLabel || activeAsset.name.vi}
                  </span>
                  {liveReadout.readoutBadge && (
                    <span
                      style={{
                        fontSize: `${Math.round(12.5 * readoutFontScale)}px`,
                        lineHeight: 1.1,
                      }}
                      className="px-2 py-0.2 rounded-full bg-slate-950/30 border border-emerald-400/70 text-[#5EEAD4] font-mono font-black tabular-nums shrink-0"
                    >
                      {liveReadout.readoutBadge}
                    </span>
                  )}
                  {/* Nút gọi các nút thao tác khi người dùng cần */}
                  <button data-hand-clickable="hud-device-actions"
                    type="button"
                    onClick={() => setDeviceSheetMode('compact')}
                    className="h-5 px-2 rounded-full bg-sky-500/25 hover:bg-sky-500/50 border border-sky-400/40 text-sky-200 hover:text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                    title={t('vp.t.openActions')}
                  >
                    <span>{t('vp.u.actions')}</span>
                    <ChevronUp className="w-3 h-3 text-sky-200" />
                  </button>
                  {/* Nút bỏ chọn thiết bị */}
                  <button
                    type="button"
                    onClick={() => onSelectInstance(null)}
                    className="w-5 h-5 rounded-full hover:bg-rose-500/40 text-slate-300 hover:text-white flex items-center justify-center text-xs font-bold cursor-pointer transition-colors"
                    title={t('vp.t.deselect')}
                  >
                    ✕
                  </button>
                </div>
              );
            }

            // STATE C / D (COMPACT SINGLE-ROW BAR - NỀN TRONG SUỐT SÁT MÉP ĐÁY KHUNG MÔ PHỎNG)
            return (
              <div
                className={`absolute left-2 right-[156px] bottom-0.5 z-20 rounded-xl bg-slate-950/25 backdrop-blur-[3px] border border-white/20 shadow-md text-white flex flex-col safe-bottom ${
                  deviceSheetMode === 'detail'
                    ? 'border-sky-400/50 bg-slate-950/35'
                    : ''
                }`}
              >
                {/* DÒNG 1: TIÊU ĐỀ & TIỆN ÍCH HỆ THỐNG (STRICT 1 ROW - KHÔNG BAO GIỜ WRAP) */}
                <div className="px-2.5 py-1 flex flex-nowrap items-center justify-between gap-2 border-b border-white/10 shrink-0 select-none overflow-hidden">
                  {/* Cụm trái Dòng 1: Ảnh nhỏ + Tên + Kích thước + Số đo + A-/A+ */}
                  <div className="flex items-center gap-1.5 min-w-0 shrink flex-nowrap overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        equipmentImagePreviewController.preview(
                          activeAsset.assetId,
                          'pinned',
                        )
                      }
                      className="w-6 h-6 rounded-[5px] bg-white border border-sky-300 flex items-center justify-center shrink-0 overflow-hidden cursor-pointer"
                      title={t('vp.t.viewPhoto')}
                    >
                      {realPhotoSrc ? (
                        <img
                          src={realPhotoSrc}
                          alt={activeAsset.name.vi}
                          className="w-6 h-6 object-contain"
                        />
                      ) : (
                        <EquipmentThumbnailSvg
                          archetype={activeAsset.geometry.proceduralArchetype}
                          assetId={activeAsset.assetId}
                          className="w-5 h-5"
                        />
                      )}
                    </button>

                    <span className="text-[12px] font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] truncate max-w-[130px] shrink">
                      {activeInstance.customLabel || activeAsset.name.vi}
                    </span>

                    {showDimensions && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-950/80 border border-sky-400/50 text-[10px] font-mono font-bold text-sky-200 shrink-0">
                        {dimsMmText}
                      </span>
                    )}

                    {liveReadout.readoutBadge && (
                      <span
                        style={{
                          fontSize: `${Math.round(13 * readoutFontScale)}px`,
                          lineHeight: 1.12,
                        }}
                        className={`px-2 py-0.5 rounded-[5px] font-mono font-black tabular-nums shrink-0 ${
                          liveReadout.isDigitalScale
                            ? 'bg-slate-950/90 text-[#5EEAD4] border border-emerald-400/90'
                            : 'bg-[#1E6BFF]/90 text-white border border-white/40'
                        }`}
                      >
                        {liveReadout.readoutBadge}
                      </span>
                    )}

                    {/* Cụm nút A- / A+ tăng giảm cỡ chữ số đo */}
                    <div
                      className="flex items-center gap-0.5 px-1 py-0.5 rounded-[5px] bg-slate-950/70 border border-emerald-400/50 shrink-0"
                      title={t('vp.t.fontToggle')}
                    >
                      <button
                        type="button"
                        onClick={() => adjustReadoutFontScale(-0.1)}
                        className="px-1 py-0 rounded bg-slate-800 hover:bg-emerald-700 text-white font-mono text-[10px] font-black cursor-pointer"
                        title={t('vp.t.decFontA')}
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() => updateReadoutFontScale(1.25)}
                        className="px-0.5 text-[#5EEAD4] font-mono text-[10px] font-extrabold tabular-nums cursor-pointer"
                        title={t('vp.t.resetFontStd')}
                      >
                        {Math.round(readoutFontScale * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustReadoutFontScale(0.1)}
                        className="px-1 py-0 rounded bg-slate-800 hover:bg-emerald-700 text-white font-mono text-[10px] font-black cursor-pointer"
                        title={t('vp.t.incFontA')}
                      >
                        A+
                      </button>
                    </div>
                  </div>

                  {/* Cụm phải Dòng 1: [Xoay 90°] + [?] + [Thông số] + [Ẩn] + [✕] CỐ ĐỊNH TẠI ĐÂY, KHÔNG BAO GIỜ BỊ RỚT DÒNG */}
                  <div className="flex items-center gap-1 shrink-0 ml-auto flex-nowrap">
                    <button data-hand-clickable="hud-quick-rotate-90"
                      type="button"
                      onClick={() =>
                        onQuickLabAction('rotate-90', activeInstance.instanceId)
                      }
                      className="px-2 py-0.5 rounded-[5px] bg-slate-900/80 hover:bg-slate-800 border border-sky-400/60 text-sky-200 font-mono text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1 shrink-0 shadow-sm"
                      title={t('vp.t.rotate90')}
                    >
                      <RotateCw className="w-3 h-3 text-[#38BDF8]" />
                      <span>90°</span>
                    </button>

                    <button data-hand-clickable="hud-guides"
                      type="button"
                      onClick={handleToggleDetailedGuides}
                      className={`w-6 h-6 rounded-[5px] border flex items-center justify-center cursor-pointer transition-colors ${
                        isDetailedGuideOn
                          ? 'bg-amber-500/65 border-amber-300 text-white'
                          : 'bg-slate-950/65 hover:bg-slate-900 border-white/30 text-amber-300'
                      }`}
                      title={
                        isDetailedGuideOn
                          ? t('vp.t.hideQuickGuide')
                          : t('vp.t.showQuickGuide')
                      }
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>

                    <button data-hand-clickable="hud-device-specs"
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(null);
                        setDeviceSheetMode((prev) =>
                          prev === 'detail' ? 'compact' : 'detail',
                        );
                      }}
                      className={`h-6 px-2 rounded-[5px] border text-[10.5px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                        deviceSheetMode === 'detail'
                          ? 'bg-sky-600 border-sky-300 text-white'
                          : 'bg-slate-950/65 hover:bg-slate-900 border-white/30 text-amber-200'
                      }`}
                      title={t('vp.t.openSheet')}
                    >
                      <Info className="w-3 h-3 shrink-0" />
                      <span>
                        {deviceSheetMode === 'detail' ? t('vp.t.closeSpecs') : t('prev.specs')}
                      </span>
                    </button>

                    <button data-hand-clickable="hud-device-collapse"
                      type="button"
                      onClick={() => setDeviceSheetMode('collapsed')}
                      className="h-6 px-1.5 rounded-[5px] bg-slate-950/65 hover:bg-slate-900 border border-white/30 text-slate-300 hover:text-white flex items-center gap-0.5 cursor-pointer text-[10.5px] font-bold transition-colors"
                      title={t('vp.t.collapseDock')}
                    >
                      <EyeOff className="w-3 h-3" />
                      <span>{t('side.hide')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectInstance(null)}
                      className="w-6 h-6 rounded-[5px] bg-slate-950/65 hover:bg-rose-900/60 border border-white/30 hover:border-rose-400 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                      title={t('vp.t.closeDeselect')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* DÒNG 2: TOÀN BỘ CÁC NÚT THAO TÁC THÍ NGHIỆM ĐẶC THÙ (Cuộn ngang êm ái, KHÔNG BAO GIỜ BỊ VỠ DÒNG THỨ 3) */}
                <div className="px-2.5 py-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap text-[11px] shrink-0">
                  {activeAsset.geometry.proceduralArchetype ===
                    'water-dispenser' && (
                    <>
                      <button data-hand-clickable="hud-valve-open"
                        type="button"
                        onClick={() => setIsWaterValveOpenUI(true)}
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.waterMl')}
                      >
                        {isDetailedGuideOn ? t('vp.u.enterMl') : '🚰 +ml'}
                      </button>
                      {onDispenseWaterVolume && (
                        <button data-hand-clickable="hud-dispense"
                          type="button"
                          onClick={() =>
                            onDispenseWaterVolume(
                              activeInstance.instanceId,
                              1000,
                              'refill-dispenser',
                            )
                          }
                          className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-emerald-400/60 text-[#5EEAD4] font-mono text-[12px] font-bold cursor-pointer transition-colors"
                          title={t('vp.t.fill1000')}
                        >
                          {isDetailedGuideOn ? t('vp.u.fill1000Lbl') : '🔄 1000 ml'}
                        </button>
                      )}
                    </>
                  )}

                  {activeAsset.geometry.proceduralArchetype ===
                    'electronic-balance' && (
                    <>
                      <button data-hand-clickable="hud-quick-tare-balance"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'tare-balance',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-emerald-900/60 border border-emerald-400/60 text-[#5EEAD4] font-mono text-[12px] font-extrabold cursor-pointer transition-colors"
                        title={t('vp.t.tare')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.tareLbl')
                          : '⌖ 0.00 g (TARE)'}
                      </button>
                      <button data-hand-clickable="hud-quick-weigh-selected"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'weigh-selected',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.placeSample')}
                      >
                        {isDetailedGuideOn
                          ? (activeInstance.instanceState.measuredMassG ?? 0) > 0
                            ? t('vp.u.addSample')
                            : t('vp.u.placeSampleLbl')
                          : '🧱→⚖️ +m (g)'}
                      </button>
                      {(activeInstance.instanceState.measuredMassG ?? 0) > 0 && (
                        <button data-hand-clickable="hud-quick-clear-balance-pan"
                          type="button"
                          onClick={() =>
                            onQuickLabAction(
                              'clear-balance-pan',
                              activeInstance.instanceId,
                            )
                          }
                          className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-red-900/60 border border-rose-400/60 text-rose-300 font-mono text-[12px] font-bold cursor-pointer transition-colors"
                          title={t('vp.t.removeSample')}
                        >
                          {isDetailedGuideOn ? t('vp.u.clearPan') : '✕ 0.00 g'}
                        </button>
                      )}
                    </>
                  )}

                  {(activeAsset.geometry.proceduralArchetype === 'beaker-250' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'erlenmeyer-flask') && (
                    <>
                      <button data-hand-clickable="hud-quick-dock-to-dispenser"
                        type="button"
                        onClick={() => {
                          setValveTargetInstanceId(activeInstance.instanceId);
                          setIsWaterValveOpenUI(true);
                          triggerDispenseVisualAnimation(
                            activeInstance.instanceId,
                            25,
                            'add',
                          );
                          onQuickLabAction(
                            'dock-to-dispenser',
                            activeInstance.instanceId,
                          );
                        }}
                        className="px-2.5 py-1 rounded-[7px] bg-sky-600/70 hover:bg-sky-600/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.underTap25')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.underTap25Lbl')
                          : '🚰 +25 ml'}
                      </button>
                      <button data-hand-clickable="hud-quick-pour-to-cylinder"
                        type="button"
                        onClick={() => {
                          triggerPourVisualAnimation(
                            activeInstance.instanceId,
                            'graduated-cylinder',
                            20,
                          );
                          onQuickLabAction(
                            'pour-to-cylinder',
                            activeInstance.instanceId,
                          );
                        }}
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.pour20')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.pour20Lbl')
                          : '🫙→🧪 +20 ml'}
                      </button>
                      <button data-hand-clickable="hud-quick-pour-to-overflow"
                        type="button"
                        onClick={() => {
                          triggerPourVisualAnimation(
                            activeInstance.instanceId,
                            'overflow-can',
                            30,
                          );
                          onQuickLabAction(
                            'pour-to-overflow',
                            activeInstance.instanceId,
                          );
                        }}
                        className="px-2.5 py-1 rounded-[7px] bg-cyan-600/70 hover:bg-cyan-600/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.pourToOverflow')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.pourOverflowLbl')
                          : '🫙→🫗 +ml'}
                      </button>
                      <button data-hand-clickable="hud-quick-weigh-selected"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'weigh-selected',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-emerald-400/60 text-[#5EEAD4] font-mono text-[12px] font-semibold cursor-pointer transition-colors"
                        title={t('vp.t.placeBalance')}
                      >
                        {isDetailedGuideOn ? t('vp.u.placeBalanceLbl') : '→⚖️ (g)'}
                      </button>
                    </>
                  )}

                  {activeAsset.geometry.proceduralArchetype ===
                    'graduated-cylinder' && (
                    <>
                      <button data-hand-clickable="hud-magnifier"
                        type="button"
                        onClick={() => setShowCylinderMagnifier((v) => !v)}
                        className={`px-2.5 py-1 rounded-[7px] border font-mono text-[12px] font-bold cursor-pointer transition-colors flex items-center gap-1 ${
                          showCylinderMagnifier
                            ? 'bg-emerald-600/80 hover:bg-emerald-600 text-white border-emerald-300'
                            : 'bg-slate-900/45 hover:bg-slate-900/70 border-emerald-400/60 text-[#5EEAD4]'
                        }`}
                        title={t('vp.t.magnifier')}
                      >
                        <span>🔍</span>
                        <span>{isDetailedGuideOn ? (showCylinderMagnifier ? t('vp.u.magnifierOff') : t('vp.u.magnifierOn')) : '🔍 1 ml'}</span>
                      </button>
                      {instances.some(
                        (item) =>
                          item.visible &&
                          item.instanceState.attachedToInstanceId === activeInstance.instanceId &&
                          item.instanceState.attachmentSlot === 'inside-vessel',
                      ) && (
                        <button data-hand-clickable="hud-quick-retrieve-from-vessel"
                          type="button"
                          onClick={() =>
                            onQuickLabAction(
                              'retrieve-from-vessel',
                              activeInstance.instanceId,
                            )
                          }
                          className="px-2.5 py-1 rounded-[7px] bg-rose-950/80 hover:bg-rose-900 border border-rose-400 text-rose-200 font-mono text-[12px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                          title={t('vp.t.removeFromCyl')}
                        >
                          <span>🥢</span>
                          <span>{isDetailedGuideOn ? t('vp.u.liftOut') : t('vp.u.liftOutShort')}</span>
                        </button>
                      )}
                      <button data-hand-clickable="hud-quick-dock-to-dispenser"
                        type="button"
                        onClick={() => {
                          setValveTargetInstanceId(activeInstance.instanceId);
                          setIsWaterValveOpenUI(true);
                          triggerDispenseVisualAnimation(
                            activeInstance.instanceId,
                            20,
                            'add',
                          );
                          onQuickLabAction(
                            'dock-to-dispenser',
                            activeInstance.instanceId,
                          );
                        }}
                        className="px-2.5 py-1 rounded-[7px] bg-sky-600/70 hover:bg-sky-600/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.underTap20')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.underTap20Lbl')
                          : '🚰 +20 ml'}
                      </button>
                      <button data-hand-clickable="hud-quick-submerge-cylinder"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'submerge-cylinder',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.immerseV2')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.immerseLbl')
                          : '🧱→🧪 ΔV (cm³)'}
                      </button>
                      <button
                        type="button"
                        data-hand-clickable="pour-to-beaker"
                        onClick={() => {
                          triggerPourVisualAnimation(
                            activeInstance.instanceId,
                            'beaker-250',
                            15,
                          );
                          onQuickLabAction(
                            'pour-to-beaker',
                            activeInstance.instanceId,
                          );
                        }}
                        className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-white/25 text-slate-100 font-mono text-[12px] font-semibold cursor-pointer transition-colors"
                        title={t('vp.t.pour15')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.pour15Lbl')
                          : '🧪→🫙 -15 ml'}
                      </button>
                    </>
                  )}

                  {activeAsset.geometry.proceduralArchetype ===
                    'overflow-can' && (
                    <>
                      <button data-hand-clickable="hud-quick-submerge-overflow"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'submerge-overflow',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.dropOverflow')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.t.dropOverflow')
                          : '🧱→🫗 ΔV (ml)'}
                      </button>
                      <button data-hand-clickable="hud-quick-dock-to-dispenser"
                        type="button"
                        onClick={() => {
                          setValveTargetInstanceId(activeInstance.instanceId);
                          setValveInputMl('210');
                          setIsWaterValveOpenUI(true);
                          triggerDispenseVisualAnimation(
                            activeInstance.instanceId,
                            210,
                            'set',
                          );
                          onQuickLabAction(
                            'dock-to-dispenser',
                            activeInstance.instanceId,
                          );
                        }}
                        className="px-2.5 py-1 rounded-[7px] bg-sky-600/70 hover:bg-sky-600/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.overflowUnderTap')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.underTap210')
                          : '🚰 = 210 ml'}
                      </button>
                      <button data-hand-clickable="hud-quick-refill-water"
                        type="button"
                        onClick={() => {
                          triggerDispenseVisualAnimation(
                            activeInstance.instanceId,
                            210,
                            'set',
                          );
                          onQuickLabAction(
                            'refill-water',
                            activeInstance.instanceId,
                          );
                        }}
                        className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-white/25 text-slate-100 font-mono text-[12px] font-semibold cursor-pointer transition-colors"
                        title={t('vp.t.fillSpout')}
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.fillSpoutLbl')
                          : '= 210 ml'}
                      </button>
                    </>
                  )}

                  {(activeAsset.kind === 'specimen' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'calibration-weight' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'solid-cylinder' ||
                    activeAsset.geometry.proceduralArchetype === 'solid-block' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'solid-sphere' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'hollow-cylinder') && (
                    <>
                      <button data-hand-clickable="hud-quick-weigh-selected"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'weigh-selected',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.placeBalanceM')}
                      >
                        {isDetailedGuideOn ? t('vp.u.placeBalanceMLbl') : '→⚖️ m (g)'}
                      </button>
                      <button data-hand-clickable="hud-quick-submerge-cylinder"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'submerge-cylinder',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-sky-600/70 hover:bg-sky-600/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.immerseV')}
                      >
                        {isDetailedGuideOn ? t('vp.u.immerseVLbl') : '→🧪 V (cm³)'}
                      </button>
                      <button data-hand-clickable="hud-quick-submerge-overflow"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'submerge-overflow',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-white/25 text-slate-100 font-mono text-[12px] font-semibold cursor-pointer transition-colors"
                        title={t('vp.t.dropOverflow')}
                      >
                        {isDetailedGuideOn ? t('vp.t.dropOverflow') : '→🫗 V (ml)'}
                      </button>
                      <button data-hand-clickable="hud-quick-caliper-measure"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'caliper-measure',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-emerald-600/75 hover:bg-emerald-600 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.caliperMeasure')}
                      >
                        {isDetailedGuideOn ? t('vp.u.caliperLbl') : '→📏 d (mm)'}
                      </button>
                    </>
                  )}

                  {(activeAsset.geometry.proceduralArchetype ===
                    'laser-source' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'optical-prism') && (
                    <button data-hand-clickable="hud-quick-toggle-laser"
                      type="button"
                      onClick={() =>
                        onQuickLabAction(
                          'toggle-laser',
                          activeInstance.instanceId,
                        )
                      }
                      className="px-2.5 py-1 rounded-[7px] bg-red-600/75 hover:bg-red-600 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                    >
                      {isDetailedGuideOn
                        ? activeInstance.instanceState.isPoweredOn === false
                          ? t('vp.u.laserOn')
                          : t('vp.u.laserOff')
                        : activeInstance.instanceState.isPoweredOn === false
                          ? '🔦 ON (650 nm)'
                          : '🔦 OFF'}
                    </button>
                  )}

                  {activeAsset.geometry.proceduralArchetype ===
                    'semicircular-slab' && (
                    <>
                      <button data-hand-clickable="hud-quick-refraction-angle-0"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'refraction-angle-0',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-white/25 text-slate-100 font-mono text-[11px] font-semibold cursor-pointer transition-colors"
                        title={t('vp.t.laserPerp')}
                      >
                        i = 0°
                      </button>
                      <button data-hand-clickable="hud-quick-refraction-angle-20"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'refraction-angle-20',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-white/25 text-slate-100 font-mono text-[11px] font-semibold cursor-pointer transition-colors"
                        title={t('vp.t.laser20')}
                      >
                        i = 20°
                      </button>
                      <button data-hand-clickable="hud-quick-refraction-angle-40"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'refraction-angle-40',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[11px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.laser40')}
                      >
                        i = 40°
                      </button>
                    </>
                  )}

                  {(activeAsset.geometry.proceduralArchetype ===
                    'galvanometer' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'induction-coil-led') && (
                    <>
                      <button data-hand-clickable="hud-quick-induce-current-pos"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'induce-current-pos',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-red-600/75 hover:bg-red-600 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        {isDetailedGuideOn ? t('vp.u.magnetNear') : '🧲→ +I (mA)'}
                      </button>
                      <button data-hand-clickable="hud-quick-induce-current-neg"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'induce-current-neg',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-emerald-600/75 hover:bg-emerald-600 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        {isDetailedGuideOn ? t('vp.u.magnetFar') : '←🧲 -I (mA)'}
                      </button>
                      <button data-hand-clickable="hud-quick-induce-current-zero"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'induce-current-zero',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-white/25 text-slate-100 font-mono text-[12px] font-semibold cursor-pointer transition-colors"
                      >
                        I = 0 mA
                      </button>
                    </>
                  )}

                  {/* BỘ ĐIỀU KHIỂN CHUYÊN BIỆT ĐẦY ĐỦ CHO BỘ THÍ NGHIỆM THẤU KÍNH TRÊN GIÁ QUANG HỌC (HÌNH 8.12 SGK KHTN 9) */}
                  {(activeAsset.geometry.proceduralArchetype ===
                    'optical-bench' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'optical-lamp' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'frosted-f-object' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'optical-lens' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'optical-screen' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'optical-power-supply' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'optical-lens-box') &&
                    (() => {
                      const lensInst =
                        instances.find(
                          (i) =>
                            i.visible &&
                            assetsMap.get(i.assetId)?.geometry
                              .proceduralArchetype === 'optical-lens',
                        ) ?? activeInstance;
                      const lampInst = instances.find(
                        (i) =>
                          i.visible &&
                          assetsMap.get(i.assetId)?.geometry
                            .proceduralArchetype === 'optical-lamp',
                      );
                      const fObjInst = instances.find(
                        (i) =>
                          i.visible &&
                          assetsMap.get(i.assetId)?.geometry
                            .proceduralArchetype === 'frosted-f-object',
                      );
                      const psuInst = instances.find(
                        (i) =>
                          i.visible &&
                          assetsMap.get(i.assetId)?.geometry
                            .proceduralArchetype === 'optical-power-supply',
                      );
                      const benchInst = instances.find(
                        (i) =>
                          i.visible &&
                          i.instanceState.attachmentSlot !== 'shelf' &&
                          assetsMap.get(i.assetId)?.geometry
                            .proceduralArchetype === 'optical-bench',
                      );
                      const screenInst = instances.find(
                        (i) =>
                          i.visible &&
                          assetsMap.get(i.assetId)?.geometry
                            .proceduralArchetype === 'optical-screen',
                      );

                      const stateTargetInst =
                        lampInst ?? lensInst ?? activeInstance;
                      const curProfileId =
                        lensInst.instanceState.lensProfileId ?? 'conv_10';
                      const curSpec =
                        OPTICAL_LENS_SPECS[curProfileId] ??
                        OPTICAL_LENS_SPECS.conv_10;
                      const curBeamMode =
                        stateTargetInst.instanceState.beamMode ?? 'f_rays';
                      const curExpMode =
                        stateTargetInst.instanceState.experimentMode ??
                        (curBeamMode === 'f_rays' || curBeamMode === 'f-pattern'
                          ? 'f_object'
                          : 'laser_rays');
                      const isPsuConnected = Boolean(
                        psuInst && psuInst.instanceState.attachmentSlot !== 'shelf',
                      );
                      const isPsuOn = Boolean(
                        psuInst && psuInst.instanceState.isPoweredOn === true,
                      );
                      const isLampSwitchOn = Boolean(
                        lampInst && lampInst.instanceState.isPoweredOn !== false,
                      );
                      const cableDistM =
                        psuInst && lampInst
                          ? new THREE.Vector3(...psuInst.transform.positionM).distanceTo(
                              new THREE.Vector3(...lampInst.transform.positionM),
                            )
                          : Infinity;
                      const areCablesWithinReach = cableDistM <= 0.70;
                      // Vòng 14 (1g) bước 3: trạng thái nối đọc từ circuitWires.
                      const curPosConnected = lampWireConnected('pos');
                      const curNegConnected = lampWireConnected('neg');
                      const areCablesPlugged = Boolean(
                        lampInst &&
                          curPosConnected &&
                          curNegConnected &&
                          areCablesWithinReach,
                      );
                      // Vòng 66 (C2, QĐ-29): sáng/tắt đọc từ isLampLit do
                      // reconcile (luật A) ghi — không tự tính từ điện áp
                      // nguồn thô nữa (trước đây thiếu nhánh không-PSU nên
                      // lệch với block vẽ tia).
                      const isLampLit = lampInst?.instanceState.isLampLit === true;
                      const curVoltageV =
                        psuInst?.instanceState.supplyVoltageV ??
                        stateTargetInst.instanceState.supplyVoltageV ??
                        6;
                      const curDCm =
                        lensInst.instanceState.objectDistanceDCm ?? 20;
                      const curScreenCm =
                        screenInst?.instanceState.screenDistanceCm ??
                        lensInst.instanceState.screenDistanceCm ??
                        20;
                      const curDPrimeCm =
                        lensInst.instanceState.projectedImageDPrimeCm ?? 20;
                      const curImgType =
                        lensInst.instanceState.projectedImageType ?? 'real';
                      const curMag =
                        lensInst.instanceState.projectedImageMag ?? -1;
                      const curRayOffsetYCm =
                        stateTargetInst.instanceState.rayOffsetYCm ?? 0;
                      const curRayAngleDeg =
                        stateTargetInst.instanceState.rayAngleDeg ?? 0;
                      const curShowPhotons =
                        stateTargetInst.instanceState.showPhotons !== false;
                      const curShowVirtualRays =
                        stateTargetInst.instanceState.showVirtualRays !== false;
                      const curAmbientLvl =
                        stateTargetInst.instanceState.ambientLightLevel ?? 45;
                      const curPresetId =
                        stateTargetInst.instanceState.activePresetId ?? '';

                      const applyOpticsPreset = (
                        preset: OpticalTextbookPreset,
                      ) => {
                        const sp = OPTICAL_LENS_SPECS[preset.lensProfileId];
                        if (!benchInst) {
                          onQuickLabAction(
                            'assemble-optical-bench',
                            activeInstance.instanceId,
                          );
                        }
                        const bx = benchInst
                          ? benchInst.transform.positionM[0]
                          : 0;
                        const bz = benchInst
                          ? benchInst.transform.positionM[2]
                          : 0.04;
                        if (benchInst && lensInst) {
                          onPhysicalDockInteraction?.(
                            lensInst.instanceId,
                            benchInst.instanceId,
                            'optical-bench-rail',
                            [bx, 0, bz],
                          );
                        }
                        if (benchInst && fObjInst) {
                          onPhysicalDockInteraction?.(
                            fObjInst.instanceId,
                            benchInst.instanceId,
                            'optical-bench-rail',
                            [
                              Number(
                                (bx - preset.objectDistanceCm * 0.01).toFixed(3),
                              ),
                              0,
                              bz,
                            ],
                          );
                        }
                        if (benchInst && lampInst) {
                          const targetLampCm =
                            preset.experimentMode === 'f_object'
                              ? Math.min(-preset.objectDistanceCm - 8, -14)
                              : -preset.lampDistanceCm;
                          onPhysicalDockInteraction?.(
                            lampInst.instanceId,
                            benchInst.instanceId,
                            'optical-bench-rail',
                            [
                              Number(
                                Math.max(
                                  bx - 0.43,
                                  bx + targetLampCm * 0.01,
                                ).toFixed(3),
                              ),
                              0,
                              bz,
                            ],
                          );
                        }
                        if (benchInst && screenInst) {
                          onPhysicalDockInteraction?.(
                            screenInst.instanceId,
                            benchInst.instanceId,
                            'optical-bench-rail',
                            [
                              Number(
                                (bx + preset.screenDistanceCm * 0.01).toFixed(3),
                              ),
                              0,
                              bz,
                            ],
                          );
                        }
                        onUpdateInstanceState?.(
                          stateTargetInst.instanceId,
                          {
                            isPoweredOn: true,
                            experimentMode: preset.experimentMode,
                            beamMode: preset.beamMode,
                            lensProfileId: preset.lensProfileId,
                            focalLengthCm: sp.focalLengthCm,
                            rayOffsetYCm: preset.rayOffsetYCm,
                            rayAngleDeg: preset.rayAngleDeg,
                            activePresetId: preset.id,
                          },
                          t('vp.n2.sgkScenario', { title: preset.title, note: preset.observationNote }),
                        );
                        if (
                          lensInst &&
                          lensInst.instanceId !== stateTargetInst.instanceId
                        ) {
                          onUpdateInstanceState?.(lensInst.instanceId, {
                            lensProfileId: preset.lensProfileId,
                            focalLengthCm: sp.focalLengthCm,
                            experimentMode: preset.experimentMode,
                            beamMode: preset.beamMode,
                            activePresetId: preset.id,
                          });
                        }
                      };

                      const moveCameraToOpticsView = (
                        camType:
                          | 'overview'
                          | 'lens'
                          | 'virtual_eye'
                          | 'screen'
                          | 'top_down',
                      ) => {
                        const bx = benchInst
                          ? benchInst.transform.positionM[0]
                          : 0;
                        const by =
                          BENCH_SURFACE_Y + OPTICAL_BENCH_AXIS_Y;
                        const bz = benchInst
                          ? benchInst.transform.positionM[2]
                          : 0.04;
                        if (camType === 'overview') {
                          cameraGoalPosRef.current = new THREE.Vector3(
                            bx + 0.02,
                            by + 0.28,
                            bz + 0.62,
                          );
                          cameraGoalTargetRef.current = new THREE.Vector3(
                            bx,
                            by - 0.01,
                            bz,
                          );
                        } else if (camType === 'lens') {
                          cameraGoalPosRef.current = new THREE.Vector3(
                            bx + 0.08,
                            by + 0.08,
                            bz + 0.24,
                          );
                          cameraGoalTargetRef.current = new THREE.Vector3(
                            bx,
                            by,
                            bz,
                          );
                        } else if (camType === 'virtual_eye') {
                          // Đặt mắt phía sau thấu kính nhìn ngược qua thấu kính về phía ảnh ảo A'B'
                          cameraGoalPosRef.current = new THREE.Vector3(
                            bx + 0.24,
                            by + 0.03,
                            bz + 0.07,
                          );
                          cameraGoalTargetRef.current = new THREE.Vector3(
                            bx - 0.14,
                            by,
                            bz,
                          );
                        } else if (camType === 'screen') {
                          const sx = screenInst
                            ? screenInst.transform.positionM[0]
                            : bx + 0.2;
                          cameraGoalPosRef.current = new THREE.Vector3(
                            sx - 0.18,
                            by + 0.05,
                            bz + 0.18,
                          );
                          cameraGoalTargetRef.current = new THREE.Vector3(
                            sx,
                            by,
                            bz,
                          );
                        } else if (camType === 'top_down') {
                          cameraGoalPosRef.current = new THREE.Vector3(
                            bx,
                            by + 0.68,
                            bz + 0.02,
                          );
                          cameraGoalTargetRef.current = new THREE.Vector3(
                            bx,
                            by,
                            bz,
                          );
                        }
                        requestRenderRef.current();
                      };

                      return (
                        <>
                          {/* DÒNG 2 THỰC TẾ: CHỈ DUY NHẤT 1 HÀNG NGANG CUỘN MƯỢT (FLEX-NOWRAP, NO-SCROLLBAR) */}
                          <div className="flex items-center gap-1.5 shrink-0 flex-nowrap whitespace-nowrap">
                            <button data-hand-clickable="hud-quick-assemble-optical-bench"
                              type="button"
                              onClick={() =>
                                onQuickLabAction(
                                  'assemble-optical-bench',
                                  activeInstance.instanceId,
                                )
                              }
                              className="px-2 py-0.5 rounded-[5px] bg-amber-500 hover:bg-amber-400 border border-amber-200 text-slate-950 font-mono text-[10.5px] font-extrabold cursor-pointer transition-colors"
                              title={t('vp.t.assembleBench')}
                            >
                              {t('vp.u.assemble')}
                            </button>

                            {/* P01: Nút Bật/Tắt Biến áp nguồn độc lập (Nhấn bật nguồn là tự động nối dây & đèn sáng tức thì) */}
                            <button data-hand-clickable="hud-psu-power"
                              type="button"
                              onClick={() => {
                                if (!psuInst || !isPsuConnected) {
                                  notifyInstrumentFeedback(
                                    t('vp.n2.needPsu'),
                                    'vp.n2.needPsu',
                                    undefined,
                                    'warning',
                                  );
                                  return;
                                }
                                const nextPsuOn = !isPsuOn;
                                labSoundEngine.play('ui-toggle', 0.95);
                                onUpdateInstanceState?.(psuInst.instanceId, {
                                  isPoweredOn: nextPsuOn,
                                });
                                if (lampInst) {
                                  // Khi bật nguồn: tự động nối 2 dây nguồn và bật công tắc đèn.
                                  // Vòng 14 (1g) bước 3: dây ghi vào scene.circuitWires, boolean cũ đã xoá.
                                  // Vòng 66 (C2): sáng/tắt do reconcile quyết, không ghi isLampLit tại đây.
                                  onUpdateInstanceState?.(lampInst.instanceId, {
                                    isPoweredOn: nextPsuOn,
                                  });
                                  if (nextPsuOn) {
                                    plugLampWire('pos');
                                    plugLampWire('neg');
                                  }
                                }
                                notifyInstrumentFeedback(
                                  nextPsuOn
                                    ? t('vp.n2.psuOn')
                                    : t('vp.n2.psuOffMsg'),
                                  nextPsuOn ? 'vp.n2.psuOn' : 'vp.n2.psuOffMsg',
                                  undefined,
                                  'info',
                                );
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black border transition-colors cursor-pointer ${
                                isPsuOn
                                  ? 'bg-blue-600 hover:bg-blue-500 border-blue-300 text-white shadow-[0_0_8px_rgba(59,130,246,0.5)]'
                                  : 'bg-slate-800/80 hover:bg-slate-700 border-white/20 text-slate-300'
                              }`}
                              title={
                                !isPsuConnected
                                  ? t('vp.t.psuMissing')
                                  : isPsuOn
                                    ? t('vp.t.psuOff')
                                    : t('vp.t.psuOn')
                              }
                            >
                              {isPsuOn ? t('vp.u.psuOnLbl') : t('vp.u.psuOffLbl')}
                            </button>

                            {/* P08: Nút Nối/Rút cả 2 dây nguồn 12V tức thì (1-Click Quick Connect) */}
                            <button data-hand-clickable="hud-lamp-plug-both"
                              type="button"
                              onClick={() => {
                                if (!lampInst) return;
                                if (!areCablesWithinReach) {
                                  notifyInstrumentFeedback(
                                    t('vp.n2.cableTooFar', { d: formatLocalizedNumber(cableDistM, 2, lang) }),
                                    'vp.n2.cableTooFar',
                                    undefined,
                                    'warning',
                                  );
                                  return;
                                }
                                const nextPlug = !areCablesPlugged;
                                labSoundEngine.play('mechanical-click', 0.9);
                                // Vòng 66 (C2): không ghi isLampLit tại handler —
                                // reconcile tính sáng/tắt từ circuitWires.
                                // Vòng 14 (1g) bước 3: dây ghi vào scene.circuitWires.
                                if (nextPlug) {
                                  plugLampWire('pos');
                                  plugLampWire('neg');
                                } else {
                                  unplugLampWire('pos');
                                  unplugLampWire('neg');
                                }
                                notifyInstrumentFeedback(
                                  nextPlug
                                    ? t('vp.n2.cablesDone')
                                    : t('vp.n2.cablesOut'),
                                  nextPlug ? 'vp.n2.cablesDone' : 'vp.n2.cablesOut',
                                  undefined,
                                  nextPlug ? 'info' : 'warning',
                                );
                              }}
                              className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-mono font-black border transition-all cursor-pointer flex items-center gap-1 shrink-0 shadow-sm ${
                                areCablesPlugged
                                  ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300 text-white'
                                  : 'bg-amber-500 hover:bg-amber-400 border-amber-200 text-slate-950 animate-pulse'
                              }`}
                              title={
                                !areCablesWithinReach
                                  ? t('vp.t.tooFar')
                                  : areCablesPlugged
                                    ? t('vp.t.unplugBoth')
                                    : t('vp.t.plugBoth')
                              }
                            >
                              {areCablesPlugged ? t('vp.u.unplugBothBtn') : t('vp.u.plugBothBtn')}
                            </button>

                            {/* Cắm/Rút riêng Dây Đỏ (+) */}
                            <button data-hand-clickable="hud-lamp-plug-pos"
                              type="button"
                              onClick={() => {
                                if (!lampInst) return;
                                const nextPos = !curPosConnected;
                                labSoundEngine.play('mechanical-click', 0.85);
                                // Vòng 66 (C2): không ghi isLampLit tại handler —
                                // reconcile tính sáng/tắt từ circuitWires.
                                // Vòng 14 (1g) bước 3: dây ghi vào scene.circuitWires.
                                if (nextPos) plugLampWire('pos');
                                else unplugLampWire('pos');
                                notifyInstrumentFeedback(
                                  nextPos ? t('vp.n2.posPlug') : t('vp.n2.posUnplug'),
                                  nextPos ? 'vp.n2.posPlug' : 'vp.n2.posUnplug',
                                  undefined,
                                  'info',
                                );
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors cursor-pointer shrink-0 ${
                                curPosConnected
                                  ? 'bg-red-600 hover:bg-red-500 border-red-300 text-white'
                                  : 'bg-slate-900 hover:bg-slate-800 border-red-500/60 text-red-300'
                              }`}
                              title={t('vp.t.posWire')}
                            >
                              🔴 {curPosConnected ? t('vp.u.redPlug') : t('vp.u.redUnplug')}
                            </button>

                            {/* Cắm/Rút riêng Dây Đen (-) */}
                            <button data-hand-clickable="hud-lamp-plug-neg"
                              type="button"
                              onClick={() => {
                                if (!lampInst) return;
                                const nextNeg = !curNegConnected;
                                labSoundEngine.play('mechanical-click', 0.85);
                                // Vòng 66 (C2): không ghi isLampLit tại handler —
                                // reconcile tính sáng/tắt từ circuitWires.
                                // Vòng 14 (1g) bước 3: dây ghi vào scene.circuitWires.
                                if (nextNeg) plugLampWire('neg');
                                else unplugLampWire('neg');
                                notifyInstrumentFeedback(
                                  nextNeg ? t('vp.n2.negPlug') : t('vp.n2.negUnplug'),
                                  nextNeg ? 'vp.n2.negPlug' : 'vp.n2.negUnplug',
                                  undefined,
                                  'info',
                                );
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors cursor-pointer shrink-0 ${
                                curNegConnected
                                  ? 'bg-slate-700 hover:bg-slate-600 border-slate-300 text-white'
                                  : 'bg-slate-900 hover:bg-slate-800 border-slate-500/60 text-slate-400'
                              }`}
                              title={t('vp.t.negWire')}
                            >
                              ⚫ {curNegConnected ? t('vp.u.blackPlug') : t('vp.u.blackUnplug')}
                            </button>

                            {/* P01 & P02: Nút Bật/Tắt công tắc trên thân Đèn độc lập */}
                            <button data-hand-clickable="hud-state-adjust"
                              type="button"
                              onClick={() => {
                                if (!lampInst) return;
                                const nextLampOn = !isLampSwitchOn;
                                labSoundEngine.play('ui-toggle', 0.95);
                                onUpdateInstanceState?.(lampInst.instanceId, {
                                  isPoweredOn: nextLampOn,
                                });
                                notifyInstrumentFeedback(
                                  nextLampOn
                                    ? t('vp.n2.lampSwOn')
                                    : t('vp.n2.lampSwOff'),
                                  nextLampOn ? 'vp.n2.lampSwOn' : 'vp.n2.lampSwOff',
                                  undefined,
                                  'info',
                                );
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black border transition-colors cursor-pointer ${
                                isLampLit
                                  ? 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.6)]'
                                  : isLampSwitchOn
                                    ? 'bg-amber-800/80 border-amber-500 text-amber-200'
                                    : 'bg-slate-800/80 hover:bg-slate-700 border-white/20 text-slate-300'
                              }`}
                              title={
                                isLampLit
                                  ? t('vp.t.lampLit')
                                  : isLampSwitchOn
                                    ? t('vp.t.lampNoPower')
                                    : t('vp.t.lampOn')
                              }
                            >
                              {isLampLit
                                ? t('vp.u.lampLit')
                                : isLampSwitchOn
                                  ? t('vp.u.lampNoPower')
                                  : t('vp.u.lampOff')}
                            </button>

                            {/* 6 Chế độ Khe chắn sáng & Vật chữ F chuẩn SGK */}
                            <div className="flex items-center gap-0.5 px-1 py-0.5 rounded-[5px] bg-slate-950/80 border border-amber-400/50">
                              {(
                                [
                                  {
                                    exp: 'laser_rays',
                                    bm: 'single',
                                    labelKey: 'vp.u.beam1',
                                  },
                                  {
                                    exp: 'laser_rays',
                                    bm: 'double',
                                    labelKey: 'vp.u.beam2',
                                  },
                                  {
                                    exp: 'laser_rays',
                                    bm: 'triple',
                                    labelKey: 'vp.u.beam3',
                                  },
                                  {
                                    exp: 'laser_rays',
                                    bm: 'bundle',
                                    labelKey: 'vp.u.beamPar',
                                  },
                                  {
                                    exp: 'laser_rays',
                                    bm: 'divergent',
                                    labelKey: 'vp.u.beamDiv',
                                  },
                                  {
                                    exp: 'f_object',
                                    bm: 'f_rays',
                                    labelKey: 'vp.u.beamFShort',
                                  },
                                ] as const
                              ).map((m) => {
                                const isActive =
                                  m.exp === 'f_object'
                                    ? curExpMode === 'f_object'
                                    : curExpMode === 'laser_rays' &&
                                      curBeamMode === m.bm;
                                return (
                                  <button data-hand-clickable="hud-state-adjust"
                                    key={m.bm}
                                    type="button"
                                    onClick={() => {
                                      labSoundEngine.play('caliper-slide', 0.9);
                                      onUpdateInstanceState?.(
                                        stateTargetInst.instanceId,
                                        {
                                          isPoweredOn: true,
                                          experimentMode: m.exp,
                                          beamMode: m.bm,
                                        },
                                        t('vp.n2.lampModeChanged', { label: t(m.labelKey) }),
                                      );
                                      if (lampInst && lampInst.instanceId !== stateTargetInst.instanceId) {
                                        onUpdateInstanceState?.(lampInst.instanceId, {
                                          isPoweredOn: true,
                                          experimentMode: m.exp,
                                          beamMode: m.bm,
                                        });
                                      }
                                      notifyInstrumentFeedback(
                                        t('vp.n2.modeSwitched', { label: t(m.labelKey), suffix: isLampLit ? '' : t('vp.n2.modeNeedPower') }),
                                        'vp.n2.modeSwitched',
                                        undefined,
                                        'info',
                                      );
                                    }}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold cursor-pointer border transition-colors ${
                                      isActive
                                        ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-sm'
                                        : 'bg-slate-900/70 hover:bg-slate-800 border-white/15 text-slate-200'
                                    }`}
                                  >
                                    {t(m.labelKey)}
                                  </button>
                                );
                              })}
                            </div>

                            {/* 6 Thấu kính trong Hộp thấu kính (7) */}
                            <div className="flex items-center gap-0.5 px-1 py-0.5 rounded-[5px] bg-slate-950/80 border border-emerald-400/50">
                              <span className="text-[10px] font-extrabold text-emerald-300">
                                TK:
                              </span>
                              {(
                                [
                                  'conv_5',
                                  'conv_10',
                                  'conv_15',
                                  'div_10',
                                  'div_20',
                                  'flat_inf',
                                ] as OpticalLensSpec['id'][]
                              ).map((pid) => {
                                const sp = OPTICAL_LENS_SPECS[pid];
                                const isCurrent = curProfileId === pid;
                                return (
                                  <button data-hand-clickable="hud-state-adjust"
                                    key={pid}
                                    type="button"
                                    onClick={() => {
                                      labSoundEngine.play('glass-clink', 0.85);
                                      const lensPickMsg = t('vp.n2.lensTaken', { name: sp.nameVi, d: sp.diopterLabel });
                                      onUpdateInstanceState?.(
                                        lensInst.instanceId,
                                        {
                                          lensProfileId: pid,
                                          focalLengthCm: sp.focalLengthCm,
                                        },
                                        lensPickMsg,
                                      );
                                      // Vòng 70 (D1): ghi event phản hồi dụng cụ (0 điểm).
                                      appendLabEventLog(
                                        LAB_EVENT_INSTRUMENT_FEEDBACK_SHOWN,
                                        lensPickMsg,
                                        {
                                          workflowId:
                                            experimentWorkflowEngine.getActiveWorkflow()
                                              ?.workflowId,
                                          feedbackKey: 'vp.n2.lensTaken',
                                        },
                                      );
                                    }}
                                    className={`px-1 py-0 rounded text-[10px] font-mono font-extrabold cursor-pointer transition-colors border ${
                                      isCurrent
                                        ? sp.type === 'converging'
                                          ? 'bg-emerald-600 border-emerald-300 text-white'
                                          : sp.type === 'diverging'
                                            ? 'bg-rose-600 border-rose-300 text-white'
                                            : 'bg-sky-600 border-sky-300 text-white'
                                        : 'bg-slate-900/70 hover:bg-slate-800 border-white/15 text-slate-200'
                                    }`}
                                    title={`${sp.nameVi} (${sp.diopterLabel}) — ${sp.descriptionVi}`}
                                  >
                                    {sp.shortCode}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Dropdown 6 Kịch bản SGK Hình 8.12 gọn trên cùng 1 hàng */}
                            <select
                              value={curPresetId}
                              onChange={(e) => {
                                const found = OPTICAL_TEXTBOOK_PRESETS.find(
                                  (p) => p.id === e.target.value,
                                );
                                if (found) applyOpticsPreset(found);
                              }}
                              className="rounded-[5px] bg-slate-950/85 border border-sky-400/60 px-1.5 py-0.5 text-[10.5px] font-mono font-bold text-sky-200 outline-none cursor-pointer max-w-[185px]"
                              title={t('vp.t.pickPreset')}
                            >
                              <option value="" className="bg-slate-950 text-slate-300">
                                {t('vp.u.presetPh')}
                              </option>
                              {OPTICAL_TEXTBOOK_PRESETS.map((preset) => (
                                <option
                                  key={preset.id}
                                  value={preset.id}
                                  className="bg-slate-950 text-white font-bold"
                                >
                                  {preset.badge}: {preset.title}
                                </option>
                              ))}
                            </select>

                            {/* Nút Lấy nét nhanh Màn chắn (4) */}
                            {benchInst &&
                              screenInst &&
                              curExpMode === 'f_object' &&
                              curImgType === 'real' &&
                              curDPrimeCm > 0 &&
                              curDPrimeCm < 500 && (
                                <button data-hand-clickable="hud-optics-dock-screen"
                                  type="button"
                                  onClick={() => {
                                    const dpCm = THREE.MathUtils.clamp(
                                      curDPrimeCm,
                                      5,
                                      42,
                                    );
                                    const bx =
                                      benchInst.transform.positionM[0];
                                    const bz =
                                      benchInst.transform.positionM[2];
                                    onPhysicalDockInteraction?.(
                                      screenInst.instanceId,
                                      benchInst.instanceId,
                                      'optical-bench-rail',
                                      [
                                        Number(
                                          (bx + dpCm * 0.01).toFixed(3),
                                        ),
                                        0,
                                        bz,
                                      ],
                                    );
                                  }}
                                  className="px-1.5 py-0.5 rounded-[5px] bg-emerald-600 hover:bg-emerald-500 border border-emerald-300 text-white font-mono text-[10px] font-extrabold cursor-pointer"
                                  title={t('vp.t.moveScreen')}
                                >
                                  {t('vp.u.focusBtn', { v: formatLocalizedNumber(curDPrimeCm, 1, lang) })}
                                </button>
                              )}

                            {benchInst &&
                              screenInst &&
                              curExpMode === 'laser_rays' &&
                              Math.abs(curSpec.focalLengthCm) < 500 && (
                                <button data-hand-clickable="hud-optics-dock-screen"
                                  type="button"
                                  onClick={() => {
                                    const fAbs = Math.abs(
                                      curSpec.focalLengthCm,
                                    );
                                    const bx =
                                      benchInst.transform.positionM[0];
                                    const bz =
                                      benchInst.transform.positionM[2];
                                    onPhysicalDockInteraction?.(
                                      screenInst.instanceId,
                                      benchInst.instanceId,
                                      'optical-bench-rail',
                                      [
                                        Number(
                                          (bx + fAbs * 0.01).toFixed(3),
                                        ),
                                        0,
                                        bz,
                                      ],
                                    );
                                  }}
                                  className="px-1.5 py-0.5 rounded-[5px] bg-amber-600 hover:bg-amber-500 border border-amber-300 text-white font-mono text-[10px] font-extrabold cursor-pointer"
                                  title={t('vp.t.screenFocal')}
                                >
                                  {t('vp.u.focusF', { v: formatLocalizedNumber(Math.abs(curSpec.focalLengthCm), 0, lang) })}
                                </button>
                              )}

                            {/* Công tắc Nguồn (5) */}
                            <button data-hand-clickable="hud-state-adjust"
                              type="button"
                              onClick={() => {
                                const nextOn = !isPsuOn;
                                const target = psuInst ?? stateTargetInst;
                                onUpdateInstanceState?.(
                                  target.instanceId,
                                  { isPoweredOn: nextOn },
                                  nextOn
                                    ? t('vp.n2.psu5ShortOn')
                                    : t('vp.n2.psu5ShortOff'),
                                );
                              }}
                              className={`px-1.5 py-0.5 rounded-[5px] font-mono text-[10.5px] font-extrabold cursor-pointer border transition-colors ${
                                isPsuOn
                                  ? 'bg-emerald-600/90 hover:bg-emerald-500 border-emerald-300 text-white'
                                  : 'bg-rose-600/90 hover:bg-rose-500 border-rose-300 text-white'
                              }`}
                            >
                              {isPsuOn
                                ? t('vp.u.psuOnV', { v: formatLocalizedNumber(curVoltageV, 0, lang) })
                                : t('vp.u.psuOffBtn')}
                            </button>

                            {/* Nút mở Ngăn kéo Hộp Kính */}
                            <button data-hand-clickable="hud-optics-lens-drawer"
                              type="button"
                              onClick={() => {
                                setIsOpticsLensDrawerOpen((v) => !v);
                                setIsOpticsAdjustDrawerOpen(false);
                                setIsOpticsGuideModalOpen(false);
                              }}
                              className={`px-1.5 py-0.5 rounded-[5px] font-mono text-[10.5px] font-extrabold cursor-pointer border transition-colors ${
                                isOpticsLensDrawerOpen
                                  ? 'bg-amber-600 border-amber-300 text-white'
                                  : 'bg-slate-900/80 hover:bg-slate-800 border-amber-400/50 text-amber-200'
                              }`}
                            >
                              {t('vp.u.lensBox')}
                            </button>

                            {/* Nút mở Ngăn kéo Điều Chỉnh */}
                            <button data-hand-clickable="hud-optics-adjust-drawer"
                              type="button"
                              onClick={() => {
                                setIsOpticsAdjustDrawerOpen((v) => !v);
                                setIsOpticsLensDrawerOpen(false);
                                setIsOpticsGuideModalOpen(false);
                              }}
                              className={`px-1.5 py-0.5 rounded-[5px] font-mono text-[10.5px] font-extrabold cursor-pointer border transition-colors ${
                                isOpticsAdjustDrawerOpen
                                  ? 'bg-sky-600 border-sky-300 text-white'
                                  : 'bg-slate-900/80 hover:bg-slate-800 border-sky-400/50 text-sky-200'
                              }`}
                            >
                              {t('vp.u.adjust')}
                            </button>

                            {/* Nút mở Giải câu hỏi SGK Hình 8.12 */}
                            <button data-hand-clickable="hud-optics-guide"
                              type="button"
                              onClick={() => {
                                setIsOpticsGuideModalOpen((v) => !v);
                                setIsOpticsLensDrawerOpen(false);
                                setIsOpticsAdjustDrawerOpen(false);
                              }}
                              className={`px-1.5 py-0.5 rounded-[5px] font-mono text-[10.5px] font-extrabold cursor-pointer border transition-colors ${
                                isOpticsGuideModalOpen
                                  ? 'bg-indigo-600 border-indigo-300 text-white'
                                  : 'bg-indigo-950/80 hover:bg-indigo-900 border-indigo-400/50 text-indigo-200'
                              }`}
                            >
                              {t('vp.u.sgkBtn')}
                            </button>
                          </div>

                          {/* FLOATING DRAWER POPOVER (KÍNH / CHỈNH / SGK) - NỔI TRÊN ĐẦU THANH ĐÁY (KHÔNG CHIẾM DÒNG CỦA THANH CÔNG CỤ 2 DÒNG) */}
                          {(isOpticsLensDrawerOpen ||
                            isOpticsAdjustDrawerOpen ||
                            isOpticsGuideModalOpen) && (
                            <div className="absolute bottom-[calc(100%+6px)] left-2 right-2 max-w-3xl bg-[#0b1b36]/45 backdrop-blur-2xl rounded-xl border border-sky-400/30 shadow-[0_16px_48px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.2)] p-2.5 z-30 flex flex-col gap-2">
                              <div className="flex items-center justify-between border-b border-white/10 pb-1 text-[11px] font-mono">
                                <span className="font-bold text-sky-300">
                                  {isOpticsLensDrawerOpen
                                    ? t('vp.u.lensDrawer')
                                    : isOpticsAdjustDrawerOpen
                                      ? t('vp.u.adjustDrawer')
                                      : t('vp.u.guideDrawer')}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsOpticsLensDrawerOpen(false);
                                    setIsOpticsAdjustDrawerOpen(false);
                                    setIsOpticsGuideModalOpen(false);
                                  }}
                                  className="w-5 h-5 rounded flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs cursor-pointer"
                                >
                                  ✕
                                </button>
                              </div>

                              {/* NGĂN KÉO 1: HỘP 6 THẤU KÍNH (Gọn 1 hàng ngang cao tối đa 56px) */}
                              {isOpticsLensDrawerOpen && (
                            <div className="p-1.5 rounded-[7px] bg-slate-950/92 border border-amber-400/50 grid grid-cols-3 sm:grid-cols-6 gap-1">
                              {(
                                [
                                  'conv_5',
                                  'conv_10',
                                  'conv_15',
                                  'div_10',
                                  'div_20',
                                  'flat_inf',
                                ] as OpticalLensSpec['id'][]
                              ).map((pid) => {
                                const sp = OPTICAL_LENS_SPECS[pid];
                                const active = curProfileId === pid;
                                return (
                                  <button data-hand-clickable="hud-state-adjust"
                                    key={pid}
                                    type="button"
                                    onClick={() => {
                                      labSoundEngine.play('glass-clink', 0.9);
                                      onUpdateInstanceState?.(
                                        lensInst.instanceId,
                                        {
                                          lensProfileId: pid,
                                          focalLengthCm: sp.focalLengthCm,
                                        },
                                        t('vp.n2.lensInstalled', { name: sp.nameVi, diopter: sp.diopterLabel }),
                                      );
                                    }}
                                    className={`flex items-center gap-1.5 px-1.5 py-1 rounded-[5px] border text-left cursor-pointer transition-all ${
                                      active
                                        ? 'bg-sky-500/25 border-sky-300 text-white'
                                        : 'bg-slate-900/75 hover:bg-slate-800 border-white/15 text-slate-300'
                                    }`}
                                  >
                                    <svg
                                      width="18"
                                      height="26"
                                      viewBox="0 0 28 42"
                                      className="shrink-0"
                                    >
                                      {sp.type === 'converging' && (
                                        <path
                                          d={`M14 2 Q${14 + sp.centerThicknessCm * 9} 21 14 40 Q${14 - sp.centerThicknessCm * 9} 21 14 2 Z`}
                                          fill="rgba(56,189,248,0.35)"
                                          stroke="#38bdf8"
                                          strokeWidth="1.5"
                                        />
                                      )}
                                      {sp.type === 'diverging' && (
                                        <path
                                          d="M7 2 L21 2 Q15 21 21 40 L7 40 Q13 21 7 2 Z"
                                          fill="rgba(244,114,182,0.3)"
                                          stroke="#f472b6"
                                          strokeWidth="1.5"
                                        />
                                      )}
                                      {sp.type === 'flat' && (
                                        <rect
                                          x="10"
                                          y="2"
                                          width="8"
                                          height="38"
                                          fill="rgba(148,163,184,0.3)"
                                          stroke="#94a3b8"
                                          strokeWidth="1.5"
                                        />
                                      )}
                                    </svg>
                                    <div className="min-w-0 leading-tight">
                                      <div className="text-[10px] font-mono font-extrabold text-amber-300 truncate">
                                        {sp.codeLabel}
                                      </div>
                                      <div className="text-[9px] font-mono text-sky-300 truncate">
                                        {sp.diopterLabel}
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* NGĂN KÉO 2: SLIDERS ĐIỀU CHỈNH (Gọn 1–2 dòng, cao tối đa 76px) */}
                          {isOpticsAdjustDrawerOpen && (
                            <div className="px-2 py-1.5 rounded-[7px] bg-slate-950/92 border border-sky-400/50 flex flex-wrap items-center justify-between gap-2">
                              {/* 1. Vị trí Vật sáng chữ F (d) hoặc Đèn (x₁) */}
                              <div className="flex items-center gap-1.5 bg-slate-900/80 px-2 py-1 rounded border border-white/10">
                                <span className="text-[10px] font-mono text-amber-300 font-bold whitespace-nowrap">
                                  {curExpMode === 'f_object' ? 'd:' : 'x₁:'}{' '}
                                  {formatLocalizedNumber(curDCm, 1, lang)}cm
                                </span>
                                <input
                                  type="range"
                                  min={curExpMode === 'f_object' ? 3 : 10}
                                  max={38}
                                  step={0.5}
                                  value={THREE.MathUtils.clamp(
                                    curDCm,
                                    curExpMode === 'f_object' ? 3 : 10,
                                    38,
                                  )}
                                  onChange={(e) => {
                                    const nextD = parseFloat(e.target.value);
                                    if (!benchInst) return;
                                    const bx = benchInst.transform.positionM[0];
                                    const bz = benchInst.transform.positionM[2];
                                    const targetRider =
                                      curExpMode === 'f_object' && fObjInst
                                        ? fObjInst
                                        : lampInst;
                                    if (targetRider) {
                                      onPhysicalDockInteraction?.(
                                        targetRider.instanceId,
                                        benchInst.instanceId,
                                        'optical-bench-rail',
                                        [
                                          Number((bx - nextD * 0.01).toFixed(3)),
                                          0,
                                          bz,
                                        ],
                                      );
                                    }
                                  }}
                                  className="w-20 accent-amber-400 cursor-pointer"
                                />
                              </div>

                              {/* 2. Vị trí Màn chắn (4) x₄ */}
                              <div className="flex items-center gap-1.5 bg-slate-900/80 px-2 py-1 rounded border border-white/10">
                                <span className="text-[10px] font-mono text-emerald-300 font-bold whitespace-nowrap">
                                  x₄: {formatLocalizedNumber(curScreenCm, 1, lang)}cm
                                </span>
                                <input
                                  type="range"
                                  min={5}
                                  max={42}
                                  step={0.5}
                                  value={THREE.MathUtils.clamp(
                                    curScreenCm,
                                    5,
                                    42,
                                  )}
                                  onChange={(e) => {
                                    const nextL = parseFloat(e.target.value);
                                    if (!benchInst || !screenInst) return;
                                    const bx = benchInst.transform.positionM[0];
                                    const bz = benchInst.transform.positionM[2];
                                    onPhysicalDockInteraction?.(
                                      screenInst.instanceId,
                                      benchInst.instanceId,
                                      'optical-bench-rail',
                                      [
                                        Number((bx + nextL * 0.01).toFixed(3)),
                                        0,
                                        bz,
                                      ],
                                    );
                                  }}
                                  className="w-20 accent-emerald-400 cursor-pointer"
                                />
                              </div>

                              {/* 3. Độ cao tia y & Góc α hoặc Điện áp nguồn */}
                              {curExpMode === 'laser_rays' ? (
                                <>
                                  <div className="flex items-center gap-1 bg-slate-900/80 px-2 py-1 rounded border border-white/10">
                                    <span className="text-[10px] font-mono text-sky-300 font-bold whitespace-nowrap">
                                      y:{formatLocalizedNumber(curRayOffsetYCm, 1, lang)}
                                    </span>
                                    <input
                                      type="range"
                                      min={-2.5}
                                      max={2.5}
                                      step={0.1}
                                      value={curRayOffsetYCm}
                                      onChange={(e) =>
                                        onUpdateInstanceState?.(
                                          stateTargetInst.instanceId,
                                          {
                                            rayOffsetYCm: parseFloat(
                                              e.target.value,
                                            ),
                                          },
                                        )
                                      }
                                      className="w-16 accent-sky-400 cursor-pointer"
                                    />
                                  </div>
                                  <div className="flex items-center gap-1 bg-slate-900/80 px-2 py-1 rounded border border-white/10">
                                    <span className="text-[10px] font-mono text-pink-300 font-bold whitespace-nowrap">
                                      α:{formatLocalizedNumber(curRayAngleDeg, 1, lang)}°
                                    </span>
                                    <input
                                      type="range"
                                      min={-10}
                                      max={10}
                                      step={0.5}
                                      value={curRayAngleDeg}
                                      onChange={(e) =>
                                        onUpdateInstanceState?.(
                                          stateTargetInst.instanceId,
                                          {
                                            rayAngleDeg: parseFloat(
                                              e.target.value,
                                            ),
                                          },
                                        )
                                      }
                                      className="w-16 accent-pink-400 cursor-pointer"
                                    />
                                  </div>
                                </>
                              ) : (
                                <div className="flex items-center gap-1.5 bg-slate-900/80 px-2 py-1 rounded border border-white/10">
                                  <span className="text-[10px] font-mono text-amber-300 font-bold whitespace-nowrap">
                                    U: {formatLocalizedNumber(curVoltageV, 1, lang)}V
                                  </span>
                                  <input
                                    type="range"
                                    min={3}
                                    max={12}
                                    step={0.5}
                                    value={curVoltageV}
                                    onChange={(e) => {
                                      const v = parseFloat(e.target.value);
                                      const target =
                                        psuInst ?? stateTargetInst;
                                      onUpdateInstanceState?.(
                                        target.instanceId,
                                        {
                                          supplyVoltageV: v,
                                          isPoweredOn: true,
                                        },
                                      );
                                    }}
                                    className="w-20 accent-amber-400 cursor-pointer"
                                  />
                                </div>
                              )}

                              {/* Hàng nút hiển thị: Photon, Tia ảo, Phòng tối & 5 Góc nhìn Camera */}
                              <div className="flex flex-wrap items-center gap-1">
                                <button data-hand-clickable="hud-state-adjust"
                                  type="button"
                                  onClick={() =>
                                    onUpdateInstanceState?.(
                                      stateTargetInst.instanceId,
                                      { showPhotons: !curShowPhotons },
                                    )
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer border ${
                                    curShowPhotons
                                      ? 'bg-amber-500/25 border-amber-300 text-amber-200'
                                      : 'bg-slate-900 border-white/15 text-slate-400'
                                  }`}
                                >
                                  ✨ Photon
                                </button>
                                <button data-hand-clickable="hud-state-adjust"
                                  type="button"
                                  onClick={() =>
                                    onUpdateInstanceState?.(
                                      stateTargetInst.instanceId,
                                      {
                                        showVirtualRays: !curShowVirtualRays,
                                      },
                                    )
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer border ${
                                    curShowVirtualRays
                                      ? 'bg-sky-500/25 border-sky-300 text-sky-200'
                                      : 'bg-slate-900 border-white/15 text-slate-400'
                                  }`}
                                >
                                  {t('vp.u.virtualRays')}
                                </button>
                                {[
                                  { lvl: 8, labelKey: 'vp.u.brightDark' },
                                  { lvl: 45, labelKey: 'vp.u.brightStd' },
                                  { lvl: 90, labelKey: 'vp.u.brightHigh' },
                                ].map((lt) => (
                                  <button data-hand-clickable="hud-state-adjust"
                                    key={lt.lvl}
                                    type="button"
                                    onClick={() =>
                                      onUpdateInstanceState?.(
                                        stateTargetInst.instanceId,
                                        { ambientLightLevel: lt.lvl },
                                      )
                                    }
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer border ${
                                      Math.abs(curAmbientLvl - lt.lvl) < 15
                                        ? 'bg-indigo-600 border-indigo-300 text-white'
                                        : 'bg-slate-900 border-white/15 text-slate-300'
                                    }`}
                                  >
                                    {t(lt.labelKey)}
                                  </button>
                                ))}
                                {[
                                  { id: 'overview', labelKey: 'vp.u.camOverview' },
                                  { id: 'lens', labelKey: 'vp.u.camLens' },
                                  { id: 'virtual_eye', labelKey: 'vp.u.camVirtualEye' },
                                  { id: 'screen', labelKey: 'vp.u.camScreen' },
                                  { id: 'top_down', labelKey: 'vp.u.camTop' },
                                ].map((cam) => (
                                  <button data-hand-clickable="hud-optics-camera"
                                    key={cam.id}
                                    type="button"
                                    onClick={() =>
                                      moveCameraToOpticsView(
                                        cam.id as
                                          | 'overview'
                                          | 'lens'
                                          | 'virtual_eye'
                                          | 'screen'
                                          | 'top_down',
                                      )
                                    }
                                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-white/15 text-[10px] font-mono font-bold text-slate-200 cursor-pointer"
                                  >
                                    {t(cam.labelKey)}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* NGĂN KÉO 3: GIẢI CÂU HỎI SGK HÌNH 8.12 (Gọn cao tối đa 88px có thanh cuộn) */}
                          {isOpticsGuideModalOpen && (
                            <div className="px-2.5 py-1.5 rounded-[7px] bg-slate-950/95 border border-indigo-400/60 text-slate-100 max-h-[86px] overflow-y-auto space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
                                <span className="font-extrabold text-amber-300">
                                  {t('vp.u.sgkFormula', { f: curSpec.codeLabel, d: formatLocalizedNumber(curDCm, 1, lang), dp: Math.abs(curDPrimeCm) > 900 ? '∞' : `${formatLocalizedNumber(curDPrimeCm, 1, lang)}cm` })}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setIsOpticsGuideModalOpen(false)
                                  }
                                  className="px-1.5 py-0 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold cursor-pointer shrink-0"
                                >
                                  ✕
                                </button>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                                {OPTICAL_TEXTBOOK_QA.map((item, idx) => (
                                  <div
                                    key={idx}
                                    className="px-2 py-1 rounded bg-slate-900/90 border border-white/10 text-[10px] leading-snug"
                                  >
                                    <span className="font-bold text-amber-300">
                                      {item.question}{' '}
                                    </span>
                                    <span className="text-slate-300">
                                      {item.answer}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                            </div>
                          )}
                        </>
                      );
                    })()}

                  {/* Module .HTML nạp vào: Nút Preset + Thanh trượt điều khiển động (Bỏ qua nếu đã có bộ điều khiển chuyên biệt bên dưới như vernier-caliper) */}
                  {(() => {
                    if (
                      activeAsset.geometry.proceduralArchetype ===
                      'vernier-caliper'
                    ) {
                      return null;
                    }
                    const customMod = htmlEquipmentModuleRegistry.getModule(
                      activeAsset.assetId,
                    );
                    if (!customMod) return null;
                    const ctrl = customMod.moduleControls;
                    const curValRaw =
                      activeInstance.instanceState[ctrl.stateKey];
                    const curVal =
                      typeof curValRaw === 'number'
                        ? curValRaw
                        : ctrl.defaultValue;
                    const decimals =
                      ctrl.step < 0.1 ? 2 : ctrl.step < 1 ? 1 : 0;

                    return (
                      <>
                        {ctrl.presets.map((preset, idx) => (
                          <button data-hand-clickable="hud-state-adjust"
                            key={idx}
                            type="button"
                            onClick={() =>
                              onUpdateInstanceState?.(
                                activeInstance.instanceId,
                                preset.statePatch,
                                `${activeAsset.name.vi}: ${preset.label}`,
                              )
                            }
                            className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}

                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-slate-950/55 border border-emerald-400/60">
                          {isDetailedGuideOn && (
                            <span className="text-[11px] font-bold text-[#5EEAD4]">
                              {ctrl.label}:
                            </span>
                          )}
                          {/* Vòng 74 (§1.3 Đ-4): control chỉ-đọc (nhiệt kế) không render slider ghi — chỉ hiện số đọc thật bên cạnh. */}
                          {!ctrl.readOnly && (
                            <input
                              type="range"
                              min={ctrl.min}
                              max={ctrl.max}
                              step={ctrl.step}
                              value={curVal}
                              onChange={(e) => {
                                const nextVal = parseFloat(e.target.value);
                                onUpdateInstanceState?.(
                                  activeInstance.instanceId,
                                  {
                                    [ctrl.stateKey]: nextVal,
                                  },
                                );
                              }}
                              className="w-24 accent-[#00BCEB] cursor-pointer"
                            />
                          )}
                          <span
                            style={{ fontSize: `${Math.round(13.5 * readoutFontScale)}px` }}
                            className="font-mono font-black text-[#67E8F9] tabular-nums"
                          >
                            {formatLocalizedNumber(curVal, decimals, lang)} {ctrl.unit}
                          </span>
                        </div>

                        {ctrl.canBeWeighedOnBalance !== false && (
                          <button data-hand-clickable="hud-quick-weigh-selected"
                            type="button"
                            onClick={() =>
                              onQuickLabAction(
                                'weigh-selected',
                                activeInstance.instanceId,
                              )
                            }
                            className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-emerald-400/60 text-[#5EEAD4] font-mono text-[12px] font-bold cursor-pointer transition-colors"
                          >
                            →⚖️{' '}
                            {activeAsset.scientificProperties.referenceMass?.value !== undefined
                              ? `${activeAsset.scientificProperties.referenceMass.value} g`
                              : t('bot.notMeasured')}
                          </button>
                        )}
                      </>
                    );
                  })()}

                  {/* C-18/C-19 (Vòng 4): ống nghiệm chưa có module HTML — nút chọn mẫu
                      cho WF-15 (pH mẫu là giá trị chọn bằng nút, chưa phải đo thật). */}
                  {activeAsset.geometry.proceduralArchetype === 'test-tube' && (
                    <>
                      <button data-hand-clickable="hud-state-adjust"
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState?.(
                            activeInstance.instanceId,
                            { sampleKind: 'ch3cooh', samplePh: 2.9 },
                            t('vp.n2.phSample', { name: activeAsset.name[lang], sample: t('vp.u.phCh3cooh') }),
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        {t('vp.u.phCh3cooh')}
                      </button>
                      <button data-hand-clickable="hud-state-adjust"
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState?.(
                            activeInstance.instanceId,
                            { sampleKind: 'water', samplePh: 7.0 },
                            t('vp.n2.phSample', { name: activeAsset.name[lang], sample: t('vp.u.phWater') }),
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-emerald-600/70 hover:bg-emerald-600/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        {t('vp.u.phWater')}
                      </button>
                      <button data-hand-clickable="hud-state-adjust"
                        type="button"
                        onClick={() =>
                          onUpdateInstanceState?.(
                            activeInstance.instanceId,
                            { sampleKind: 'naoh', samplePh: 11.5 },
                            t('vp.n2.phSample', { name: activeAsset.name[lang], sample: t('vp.u.phNaoh') }),
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-violet-600/70 hover:bg-violet-600/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        {t('vp.u.phNaoh')}
                      </button>
                    </>
                  )}

                  {/* Vòng 14 (1e): nút chuyển cách mắc 2 bóng đèn đã XOÁ — người học
                      nối dây tường minh để chọn mạch nối tiếp (3 dây) hay
                      song song (4 dây); không còn nút chuyển cách mắc. */}

                  {!htmlEquipmentModuleRegistry.getModule(
                    activeAsset.assetId,
                  ) &&
                    activeAsset.geometry.proceduralArchetype ===
                      'digital-multimeter' && (
                      <>
                        {/* C-18/C-19 (Vòng 4): số đọc hiện tại do solver mạch ghi (không
                            còn nhãn cứng "U = 12.00 V / I = 0.75 A / R = 16.0 Ω" bịa sẵn);
                            3 nút chỉ đổi thang đo, giá trị đo do reconcile tính lại. */}
                        <span className="px-2.5 py-1 rounded-[7px] bg-slate-950/55 border border-emerald-400/60 font-mono text-[12px] font-bold text-[#67E8F9]">
                          {t('vp.u.mmReadout', { mode: activeInstance.instanceState.multimeterMode ?? 'V', v: formatLocalizedNumber(typeof activeInstance.instanceState.multimeterValue === 'number' ? activeInstance.instanceState.multimeterValue : 0, 2, lang) })}
                        </span>
                        <button data-hand-clickable="hud-quick-multimeter-mode-v"
                          type="button"
                          onClick={() =>
                            onQuickLabAction(
                              'multimeter-mode-v',
                              activeInstance.instanceId,
                            )
                          }
                          className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        >
                          {t('vp.u.mmU')}
                        </button>
                        <button data-hand-clickable="hud-quick-multimeter-mode-a"
                          type="button"
                          onClick={() =>
                            onQuickLabAction(
                              'multimeter-mode-a',
                              activeInstance.instanceId,
                            )
                          }
                          className="px-2.5 py-1 rounded-[7px] bg-sky-600/70 hover:bg-sky-600/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        >
                          {t('vp.u.mmI')}
                        </button>
                        <button data-hand-clickable="hud-quick-multimeter-mode-ohm"
                          type="button"
                          onClick={() =>
                            onQuickLabAction(
                              'multimeter-mode-ohm',
                              activeInstance.instanceId,
                            )
                          }
                          className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-emerald-400/60 text-[#5EEAD4] font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        >
                          {t('vp.u.mmR')}
                        </button>
                      </>
                    )}

                  {(activeAsset.geometry.proceduralArchetype ===
                    'porcelain-dish' ||
                    activeAsset.geometry.proceduralArchetype ===
                      'distillation-flask') && (
                    <button data-hand-clickable="hud-quick-toggle-dish-flame"
                      type="button"
                      onClick={() =>
                        onQuickLabAction(
                          'toggle-dish-flame',
                          activeInstance.instanceId,
                        )
                      }
                      className="px-2.5 py-1 rounded-[7px] bg-orange-600/75 hover:bg-orange-600 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                    >
                      {isDetailedGuideOn
                        ? activeInstance.instanceState.isHeating === false
                          ? t('vp.u.burnOn')
                          : t('vp.u.burnOff')
                        : activeInstance.instanceState.isHeating === false
                          ? '🔥 ON (°C)'
                          : '🔥 OFF'}
                    </button>
                  )}

                  {/* Vòng 35 (S4): quick-action đóng/mở khóa K cho công tắc
                      OL3D-EQP-SWT-0001 — ghi instanceState.isClosed (trường
                      khóa K), không chạm wiredCircuit.isClosed của PSU. */}
                  {activeAsset.geometry.proceduralArchetype ===
                    'switch-spst' && (
                    <button data-hand-clickable="hud-quick-toggle-switch"
                      type="button"
                      onClick={() =>
                        onQuickLabAction(
                          'toggle-switch',
                          activeInstance.instanceId,
                        )
                      }
                      className="px-2.5 py-1 rounded-[7px] bg-amber-600/75 hover:bg-amber-600 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                    >
                      {activeInstance.instanceState.isClosed === true
                        ? t('vp.u.switchOpen')
                        : t('vp.u.switchClose')}
                    </button>
                  )}

                  {activeAsset.geometry.proceduralArchetype ===
                    'optical-microscope' && (
                    <>
                      <button data-hand-clickable="hud-quick-open-microscope-viewport"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'open-microscope-viewport',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-3 py-1 rounded-[7px] bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-[12px] flex items-center gap-1.5 cursor-pointer transition-all shadow-md border border-sky-300/40"
                        title={t('vp.t.microscope')}
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-300" />
                        <span>{t('vp.u.eyepiece')}</span>
                      </button>
                      <button data-hand-clickable="hud-quick-microscope-4x"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'microscope-4x',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-1 rounded-[7px] bg-red-950/60 hover:bg-red-900/80 border border-red-500/50 text-red-200 font-mono text-[12px] font-semibold cursor-pointer transition-colors"
                        title={t('vp.t.obj4')}
                      >
                        🔴 4×
                      </button>
                      <button data-hand-clickable="hud-quick-microscope-10x"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'microscope-10x',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-1 rounded-[7px] bg-amber-950/60 hover:bg-amber-900/80 border border-amber-500/50 text-amber-200 font-mono text-[12px] font-semibold cursor-pointer transition-colors"
                        title={t('vp.t.obj10')}
                      >
                        🟡 10×
                      </button>
                      <button data-hand-clickable="hud-quick-microscope-40x"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'microscope-40x',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-1 rounded-[7px] bg-sky-950/60 hover:bg-sky-900/80 border border-sky-500/50 text-sky-200 font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.obj40')}
                      >
                        🔵 40×
                      </button>
                      <button data-hand-clickable="hud-quick-microscope-100x"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'microscope-100x',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-1 rounded-[7px] bg-slate-800/80 hover:bg-slate-700 border border-white/50 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                        title={t('vp.t.obj100')}
                      >
                        ⚪ 100×
                      </button>
                    </>
                  )}

                  {activeAsset.geometry.proceduralArchetype ===
                    'spring-dynamometer' && (
                    <>
                      <button data-hand-clickable="hud-quick-dynamometer-weigh"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'dynamometer-weigh',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        {isDetailedGuideOn ? t('vp.u.hook') : '🪝 +P (N)'}
                      </button>
                      <button data-hand-clickable="hud-quick-dynamometer-zero"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'dynamometer-zero',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-emerald-400/60 text-[#5EEAD4] font-mono text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        0.00 N
                      </button>
                    </>
                  )}

                  {activeAsset.geometry.proceduralArchetype ===
                    'vernier-caliper' &&
                    (() => {
                      const rawMm =
                        activeInstance.instanceState.jawOpeningMm ?? 26;
                      const curMm =
                        Math.round(THREE.MathUtils.clamp(rawMm, 0, 150) * 50) /
                        50;
                      const mainScaleMm = Math.floor(curMm + 1e-6);
                      const vernierRemMm = Math.max(
                        0,
                        Number((curMm - mainScaleMm).toFixed(2)),
                      );
                      const vernierK = Math.round(vernierRemMm / 0.02);

                      return (
                        <>
                          <button data-hand-clickable="hud-quick-caliper-measure"
                            type="button"
                            onClick={() =>
                              onQuickLabAction(
                                'caliper-measure',
                                activeInstance.instanceId,
                              )
                            }
                            className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/85 hover:bg-[#1E6BFF] border border-white/30 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors shadow-sm"
                            title={t('vp.t.caliperAuto')}
                          >
                            {isDetailedGuideOn
                              ? t('vp.u.caliperAutoLbl')
                              : t('vp.u.caliperShortLbl')}
                          </button>
                          <button data-hand-clickable="hud-quick-caliper-zero"
                            type="button"
                            onClick={() =>
                              onQuickLabAction(
                                'caliper-zero',
                                activeInstance.instanceId,
                              )
                            }
                            className="px-2.5 py-1 rounded-[7px] bg-slate-900/55 hover:bg-slate-900/80 border border-emerald-400/60 text-[#5EEAD4] font-mono text-[12px] font-bold cursor-pointer transition-colors"
                            title={t('vp.t.caliperZero')}
                          >
                            0.00 mm
                          </button>

                          {[
                            { label: '24.00 mm', val: 24, hintKey: 'vp.u.calStd' },
                            { label: '26.00 mm', val: 26, hintKey: 'vp.u.calAl' },
                            { label: '30.00 mm', val: 30, hintKey: 'vp.u.calSteel' },
                            { label: '40.00 mm', val: 40, hintKey: 'vp.u.calCu' },
                          ].map((preset) => (
                            <button data-hand-clickable="hud-state-adjust"
                              key={preset.val}
                              type="button"
                              onClick={() =>
                                onUpdateInstanceState?.(
                                  activeInstance.instanceId,
                                  { jawOpeningMm: preset.val },
                                  t('vp.n2.caliperOpen', { v: formatLocalizedNumber(preset.val, 2, lang), hint: t(preset.hintKey) }),
                                )
                              }
                              className={`px-2 py-1 rounded-[7px] border font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                                Math.abs(curMm - preset.val) < 0.01
                                  ? 'bg-emerald-600/80 border-emerald-300 text-white'
                                  : 'bg-slate-900/45 hover:bg-slate-800/75 border-white/20 text-slate-200'
                              }`}
                              title={t('vp.n2.caliperSet', { v: formatLocalizedNumber(preset.val, 2, lang), hint: t(preset.hintKey) })}
                            >
                              {preset.label}
                            </button>
                          ))}

                          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-slate-950/70 border border-cyan-400/60">
                            <button data-hand-clickable="hud-state-adjust"
                              type="button"
                              onClick={() => {
                                const nextVal = Math.max(
                                  0,
                                  Number((curMm - 0.02).toFixed(2)),
                                );
                                onUpdateInstanceState?.(
                                  activeInstance.instanceId,
                                  { jawOpeningMm: nextVal },
                                );
                              }}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-200 font-mono text-[11px] font-bold cursor-pointer"
                              title={t('vp.t.calBack')}
                            >
                              -0.02
                            </button>
                            <input
                              type="range"
                              min={0}
                              max={150}
                              step={0.02}
                              value={curMm}
                              onChange={(e) => {
                                const nextVal = Number(
                                  parseFloat(e.target.value).toFixed(2),
                                );
                                onUpdateInstanceState?.(
                                  activeInstance.instanceId,
                                  { jawOpeningMm: nextVal },
                                );
                              }}
                              className="w-28 accent-[#00BCEB] cursor-pointer"
                              title={t('vp.t.calSlide')}
                            />
                            <button data-hand-clickable="hud-state-adjust"
                              type="button"
                              onClick={() => {
                                const nextVal = Math.min(
                                  150,
                                  Number((curMm + 0.02).toFixed(2)),
                                );
                                onUpdateInstanceState?.(
                                  activeInstance.instanceId,
                                  { jawOpeningMm: nextVal },
                                );
                              }}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-200 font-mono text-[11px] font-bold cursor-pointer"
                              title={t('vp.t.calFwd')}
                            >
                              +0.02
                            </button>
                            <span
                              style={{ fontSize: `${Math.round(14 * readoutFontScale)}px` }}
                              className="font-mono font-black text-[#67E8F9] tabular-nums"
                            >
                              d = {formatLocalizedNumber(curMm, 2, lang)} mm
                            </span>
                            <span
                              style={{ fontSize: `${Math.round(12 * readoutFontScale)}px` }}
                              className="hidden sm:inline font-mono font-bold text-emerald-300 tabular-nums"
                            >
                              {t('vp.u.calFormula', { m: formatLocalizedNumber(mainScaleMm, 0, lang), k: formatLocalizedNumber(vernierK, 0, lang) })}
                            </span>
                          </div>
                        </>
                      );
                    })()}

                  {activeAsset.geometry.proceduralArchetype ===
                    'separatory-funnel' && (
                    <>
                      <button data-hand-clickable="hud-quick-funnel-extract"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'funnel-extract',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF]/90 border border-white/25 text-white font-mono text-[12px] font-bold cursor-pointer transition-colors"
                      >
                        {isDetailedGuideOn
                          ? t('vp.u.drainLow')
                          : '🫗 -30 ml'}
                      </button>
                      <button data-hand-clickable="hud-quick-refill-water"
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'refill-water',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2.5 py-1 rounded-[7px] bg-slate-900/45 hover:bg-slate-900/70 border border-white/25 text-slate-100 font-mono text-[12px] font-semibold cursor-pointer transition-colors"
                      >
                        {isDetailedGuideOn ? t('vp.u.addMix') : '+H₂O / Oil'}
                      </button>
                    </>
                  )}

                  {/* Đòn bẩy thăng bằng KHTN 8 (OL3D-EQP-LEV-0001): Tương tác treo quả cân, đổi vị trí móc & tính mômen */}
                  {activeAsset.geometry.proceduralArchetype ===
                    'lever-balance-apparatus' &&
                    (() => {
                      const leftMass =
                        activeInstance.instanceState.leftMassG ?? 0;
                      const leftHole =
                        activeInstance.instanceState.leftHoleIndex ?? 4;
                      const rightMass =
                        activeInstance.instanceState.rightMassG ?? 0;
                      const rightHole =
                        activeInstance.instanceState.rightHoleIndex ?? 4;

                      const updateLever = (patch: Record<string, any>) => {
                        const next = {
                          ...activeInstance.instanceState,
                          ...patch,
                        };
                        const lM = (next.leftMassG ?? 0) / 1000;
                        const lD = ((next.leftHoleIndex ?? 4) * 20) / 1000;
                        const rM = (next.rightMassG ?? 0) / 1000;
                        const rD = ((next.rightHoleIndex ?? 4) * 20) / 1000;
                        const lNut = (next.leftTrimNutPos ?? 0) * 0.001;
                        const rNut = (next.rightTrimNutPos ?? 0) * 0.001;
                        // Vòng 5 (B): mô-men hiển thị dùng g live; điều kiện
                        // cân bằng (tỉ lệ hai phía) không đổi vì g triệt tiêu.
                        const gLive = getGravityMps2();
                        const tauL = lM * lD * gLive + lNut * gLive;
                        const tauR = rM * rD * gLive + rNut * gLive;
                        const net = tauR - tauL;
                        const isBal = Math.abs(net) < 0.005;
                        const ang = Number(
                          Math.max(-30, Math.min(30, (net / 0.05) * 25)).toFixed(1),
                        );
                        onUpdateInstanceState?.(activeInstance.instanceId, {
                          ...next,
                          netTorqueNm: Number(net.toFixed(3)),
                          isBalanced: isBal,
                          incidentAngleDeg: isBal ? 0 : ang,
                          angularTiltDeg: isBal ? 0 : ang,
                        });
                      };

                      return (
                        <>
                          <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/60 border border-amber-400/40 text-[11.5px]">
                            <span className="text-amber-300 font-extrabold">{t('vp.u.left')}</span>
                            <button data-hand-clickable="hud-lever-adjust"
                              type="button"
                              onClick={() =>
                                updateLever({
                                  leftMassG: Math.max(0, leftMass - 50),
                                })
                              }
                              className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-mono text-[10.5px] font-bold"
                              title={t('vp.t.lessLeft')}
                            >
                              -50g
                            </button>
                            <span className="font-mono text-cyan-200 font-extrabold">
                              {leftMass}g
                            </span>
                            <button data-hand-clickable="hud-lever-adjust"
                              type="button"
                              onClick={() =>
                                updateLever({
                                  leftMassG: Math.min(200, leftMass + 50),
                                })
                              }
                              className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-mono text-[10.5px] font-bold"
                              title={t('vp.t.addLeft')}
                            >
                              +50g
                            </button>
                            <select
                              value={leftHole}
                              onChange={(e) =>
                                updateLever({
                                  leftHoleIndex: Number(e.target.value),
                                })
                              }
                              className="bg-slate-800 text-cyan-200 text-[10.5px] rounded px-1 py-0.5 border border-slate-700 font-mono"
                              title={t('vp.t.holeLeft')}
                            >
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((h) => (
                                <option key={h} value={h}>
                                  {t('vp.u.holeNeg', { h, cm: formatLocalizedNumber(h * 2, 0, lang) })}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/60 border border-sky-400/40 text-[11.5px]">
                            <span className="text-sky-300 font-extrabold">{t('vp.u.right')}</span>
                            <button data-hand-clickable="hud-lever-adjust"
                              type="button"
                              onClick={() =>
                                updateLever({
                                  rightMassG: Math.max(0, rightMass - 50),
                                })
                              }
                              className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-mono text-[10.5px] font-bold"
                              title={t('vp.t.lessRight')}
                            >
                              -50g
                            </button>
                            <span className="font-mono text-cyan-200 font-extrabold">
                              {rightMass}g
                            </span>
                            <button data-hand-clickable="hud-lever-adjust"
                              type="button"
                              onClick={() =>
                                updateLever({
                                  rightMassG: Math.min(200, rightMass + 50),
                                })
                              }
                              className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-mono text-[10.5px] font-bold"
                              title={t('vp.t.addRight')}
                            >
                              +50g
                            </button>
                            <select
                              value={rightHole}
                              onChange={(e) =>
                                updateLever({
                                  rightHoleIndex: Number(e.target.value),
                                })
                              }
                              className="bg-slate-800 text-cyan-200 text-[10.5px] rounded px-1 py-0.5 border border-slate-700 font-mono"
                              title={t('vp.t.holeRight')}
                            >
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((h) => (
                                <option key={h} value={h}>
                                  {t('vp.u.holePos', { h, cm: formatLocalizedNumber(h * 2, 0, lang) })}
                                </option>
                              ))}
                            </select>
                          </div>

                          <button data-hand-clickable="hud-lever-adjust"
                            type="button"
                            onClick={() =>
                              updateLever({
                                leftMassG: 50,
                                leftHoleIndex: 4,
                                rightMassG: 100,
                                rightHoleIndex: 2,
                                leftTrimNutPos: 0,
                                rightTrimNutPos: 0,
                              })
                            }
                            className="px-2 py-1 rounded-[7px] bg-emerald-600/80 hover:bg-emerald-500 text-white font-mono text-[11px] font-bold cursor-pointer"
                            title={t('vp.t.balanceSample')}
                          >
                            {t('vp.u.balanceSampleLbl')}
                          </button>

                          <button data-hand-clickable="hud-lever-adjust"
                            type="button"
                            onClick={() =>
                              updateLever({
                                leftMassG: 0,
                                rightMassG: 0,
                                leftTrimNutPos: 0,
                                rightTrimNutPos: 0,
                              })
                            }
                            className="px-1.5 py-1 rounded-[7px] bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono text-[10.5px] font-bold cursor-pointer"
                            title={t('vp.t.removeWeightsT')}
                          >
                            {t('vp.u.removeWeights')}
                          </button>
                        </>
                      );
                    })()}

                  {/* Bình thông nhau 3 nhánh KHTN 8 (OL3D-EQP-HYD-0001): Tương tác mức nước & kiểm chứng mặt thoáng h1 = h2 = h3 */}
                  {activeAsset.geometry.proceduralArchetype ===
                    'communicating-vessels-3way' &&
                    (() => {
                      const curMl =
                        activeInstance.instanceState.liquidLevelMl ??
                        activeInstance.instanceState.baseLiquidLevelMl ??
                        null;
                      const updateVessels = (ml: number, tilt: number = 0) => {
                        const nextMl = Math.max(20, Math.min(140, ml));
                        const hMm = Number((nextMl / 1.5).toFixed(1));
                        const pPa = Number(
                          // Vòng 5 (B): áp suất thủy tĩnh dùng g live.
                          (1000 * getGravityMps2() * (hMm / 1000)).toFixed(0),
                        );
                        onUpdateInstanceState?.(activeInstance.instanceId, {
                          liquidLevelMl: nextMl,
                          tiltAngleDeg: tilt,
                          branch1HeightMm: hMm,
                          branch2HeightMm: hMm,
                          branch3HeightMm: hMm,
                          equalHeightMm: hMm,
                          hydrostaticPressurePa: pPa,
                          isLevel: true,
                        });
                      };

                      return (
                        <>
                          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-900/60 border border-sky-400/40 text-[11.5px]">
                            <span className="text-sky-300 font-extrabold">{t('vp.u.waterLevel')}</span>
                            <button data-hand-clickable="hud-vessel-adjust"
                              type="button"
                              onClick={() => updateVessels((curMl ?? 75) - 25)}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-mono text-[10.5px] font-bold"
                              title={t('vp.t.drain25')}
                            >
                              -25 ml
                            </button>
                            <span className="font-mono text-cyan-200 font-extrabold">
                              {curMl === null ? '—' : curMl} ml
                            </span>
                            <button data-hand-clickable="hud-vessel-adjust"
                              type="button"
                              onClick={() => updateVessels((curMl ?? 75) + 25)}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-mono text-[10.5px] font-bold"
                              title={t('vp.t.add25')}
                            >
                              +25 ml
                            </button>
                          </div>

                          {[50, 75, 100].map((v) => (
                            <button data-hand-clickable="hud-vessel-adjust"
                              key={v}
                              type="button"
                              onClick={() => updateVessels(v)}
                              className={`px-2 py-1 rounded-[7px] font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                                curMl === v
                                  ? 'bg-[#1E6BFF] text-white border border-cyan-400'
                                  : 'bg-slate-900/45 hover:bg-slate-900/70 border border-white/20 text-slate-200'
                              }`}
                            >
                              {v} ml
                            </button>
                          ))}

                          <div className="flex items-center gap-1 px-2 py-1 rounded bg-slate-950/70 border border-cyan-400/40 text-cyan-300 text-[11px] font-mono font-bold">
                            <span>{curMl === null ? '—' : t('vp.u.surface', { v: formatLocalizedNumber(curMl / 1.5, 1, lang) })}</span>
                          </div>
                        </>
                      );
                    })()}

                  {/* Nút mở nhanh Bảng Điều Khiển Bộ Phận Kỹ Thuật Số (Toàn diện 36 Profile) */}
                  <button data-hand-clickable="hud-device-control-open"
                    type="button"
                    onClick={() => setShowDeviceControlModal(true)}
                    className="px-2.5 py-1 rounded-[7px] bg-gradient-to-r from-amber-500/85 to-orange-500/85 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-[11.5px] flex items-center gap-1.5 cursor-pointer shadow-sm border border-amber-300/50"
                    title={t('vp.t.openControl')}
                  >
                    <Sliders className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                    <span>{t('vp.u.controlParts')}</span>
                  </button>

                  {isDetailedGuideOn && (
                    <span className="text-[11px] font-medium text-amber-200 shrink-0 pl-1">
                      • {liveReadout.interactionHint}
                    </span>
                  )}
                </div>

                {/* STATE E: DẢI THÔNG SỐ CHI TIẾT & QUẢN TRỊ GỌN 1 HÀNG NGANG SÁT ĐÁY (Không cao quá 64px để không che bàn 3D) */}
                {deviceSheetMode === 'detail' && (
                  <div className="px-2.5 py-1.5 border-t border-white/15 bg-slate-950/30 backdrop-blur-[3px] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    {/* Cụm thông số kỹ thuật & hướng dẫn */}
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-sky-950/60 border border-sky-400/40 font-bold text-[#7DD3FC]">
                        {activeAsset.name.vi}
                      </span>
                      {activeAsset.scientificProperties.referenceMass && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/20 font-mono font-bold text-[#5EEAD4]">
                          KL: {activeAsset.scientificProperties.referenceMass.value}{' '}
                          {activeAsset.scientificProperties.referenceMass.unit}
                        </span>
                      )}
                      {(activeAsset.scientificProperties.capacity ||
                        activeAsset.measurementMetadata?.rangeMax) && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/20 font-mono font-bold text-[#7DD3FC]">
                          {t('vp.u.rangeLbl')}{' '}
                          {
                            (
                              activeAsset.scientificProperties.capacity ||
                              activeAsset.measurementMetadata?.rangeMax
                            )?.value
                          }{' '}
                          {
                            (
                              activeAsset.scientificProperties.capacity ||
                              activeAsset.measurementMetadata?.rangeMax
                            )?.unit
                          }
                        </span>
                      )}
                      {activeAsset.measurementMetadata?.leastCount && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/20 font-mono font-bold text-amber-300">
                          {t('vp.u.lcLbl')} {activeAsset.measurementMetadata.leastCount.value}{' '}
                          {activeAsset.measurementMetadata.leastCount.unit}
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-slate-200 truncate max-w-[360px]">
                        {liveReadout.interactionHint}
                      </span>
                    </div>

                    {/* Cụm nút Hồ sơ, Ảnh thực tế, Cập nhật .HTML, Sửa TS, Cất lên kệ */}
                    <div className="flex flex-wrap items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          equipmentImagePreviewController.preview(
                            activeAsset.assetId,
                            'pinned',
                          )
                        }
                        className="px-2 py-0.5 rounded-[5px] bg-amber-500/25 hover:bg-amber-500/45 border border-amber-300 text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3 h-3 text-amber-200" />
                        <span>{t('prev.realPhoto')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'open-sgk-profile',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-0.5 rounded-[5px] bg-[#1E6BFF]/70 hover:bg-[#1E6BFF] border border-white/35 text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3 h-3 text-amber-200" />
                        <span>{t('vp.u.sgkProfile')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'open-html-updater',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-0.5 rounded-[5px] bg-emerald-950/60 hover:bg-emerald-900 border border-[#14B8A6] text-[#5EEAD4] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3 text-[#2DD4BF]" />
                        <span>.HTML</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickLabAction(
                            'edit-product-info',
                            activeInstance.instanceId,
                          )
                        }
                        className="px-2 py-0.5 rounded-[5px] bg-slate-900 hover:bg-slate-800 border border-[#38BDF8]/60 text-[#7DD3FC] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sliders className="w-3 h-3 text-[#38BDF8]" />
                        <span>{t('vp.u.editSpecsShort')}</span>
                      </button>
                      <button data-hand-clickable="hud-quick-to-shelf"
                        type="button"
                        onClick={() => {
                          const targetId = activeInstance.instanceId;
                          setConfirmDeleteId(null);
                          onQuickLabAction('delete-instance', targetId);
                        }}
                        className="px-2 py-0.5 rounded-[5px] bg-sky-950/80 hover:bg-sky-800 border border-sky-400/60 text-sky-200 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Layers className="w-3 h-3 text-sky-300" />
                        <span>
                          {activeInstance.instanceState.attachmentSlot === 'shelf'
                            ? t('vp.u.downToBench')
                            : t('vp.u.upToShelf')}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

        {/* D. Thanh công cụ Icon dọc sát mép phải màn hình trên Desktop/Tablet (>= 768px) — Có nút Ẩn / Mở màu đỏ thu gọn */}
        {isRightToolbarCollapsed ? (
          <button data-hand-clickable="hud-right-toolbar-expand"
            type="button"
            onClick={() => setIsRightToolbarCollapsed(false)}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 hidden md:flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-[7px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[11px] font-extrabold z-20 shadow-md cursor-pointer transition-colors"
            title={t('vp.a.openToolbar')}
            aria-label={t('vp.a.openToolbar')}
          >
            <Sliders className="w-3.5 h-3.5 text-white" />
            <span>{t('bot.dockOpenShort')}</span>
          </button>
        ) : (
          <div
            className={`absolute right-1.5 top-1/2 -translate-y-1/2 rounded-[10px] p-1 hidden md:flex flex-col items-center gap-1 z-20 border backdrop-blur-md shadow-[0_4px_16px_rgba(0,0,0,0.25)] ${
              isDarkMode
                ? 'bg-[#081528]/18 border-white/30'
                : 'bg-white/20 border-white/55'
            }`}
            aria-label={t('vp.a.toolbar')}
          >
            {/* Nút Ẩn thanh công cụ 3D màu đỏ thu gọn */}
            <button data-hand-clickable="hud-right-toolbar-collapse"
              type="button"
              onClick={() => setIsRightToolbarCollapsed(true)}
              className="w-8 h-6 rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[10.5px] font-extrabold flex items-center justify-center transition-colors cursor-pointer shadow-xs"
              title={t('vp.a.hideToolbar')}
              aria-label={t('vp.a.hideToolbar')}
            >
              <span>{t('side.hide')}</span>
            </button>

            {/* Vòng 19 (1): Ẩn/hiện tất cả chú thích — thẻ hướng dẫn, nhãn số
                đọc, tia neural (phím tắt H; lựa chọn ghi vào localStorage). */}
            <button
              type="button"
              onClick={() =>
                setAnnotationPrefs(
                  updateAnnotationPrefs({
                    annotationsHidden: !loadAnnotationPrefs().annotationsHidden,
                  }),
                )
              }
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                annotationPrefs.annotationsHidden
                  ? 'bg-[#1E6BFF]/75 text-white shadow-xs'
                  : isDarkMode
                    ? 'text-slate-100 hover:bg-white/15'
                    : 'text-[#051630] hover:bg-white/35'
              }`}
              title={
                annotationPrefs.annotationsHidden
                  ? t('layout.showAnnotations')
                  : t('layout.hideAnnotations')
              }
              aria-label={
                annotationPrefs.annotationsHidden
                  ? t('layout.showAnnotations')
                  : t('layout.hideAnnotations')
              }
              aria-pressed={annotationPrefs.annotationsHidden}
            >
              {annotationPrefs.annotationsHidden ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>

            {/* 1. Di chuyển trên mặt bàn */}
            <button data-hand-clickable="hud-tool-translate"
              type="button"
              onClick={() =>
                onToolModeChange(toolMode === 'translate' ? 'select' : 'translate')
              }
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                toolMode === 'translate'
                  ? 'bg-[#1E6BFF]/75 text-white shadow-xs'
                  : isDarkMode
                    ? 'text-slate-100 hover:bg-white/15'
                    : 'text-[#051630] hover:bg-white/35'
              }`}
              title={t('vp.t.moveBench')}
              aria-label={t('vp.a.moveDevice')}
            >
              <Move
                className={`w-4 h-4 ${
                  toolMode === 'translate'
                    ? 'text-white'
                    : isDarkMode
                      ? 'text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                      : 'text-[#1D63E8] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              />
            </button>

            {/* 2. Xoay góc nhìn / vật thể */}
            <button data-hand-clickable="hud-tool-rotate"
              type="button"
              onClick={() =>
                onToolModeChange(toolMode === 'rotate' ? 'select' : 'rotate')
              }
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                toolMode === 'rotate'
                  ? 'bg-[#1E6BFF]/75 text-white shadow-xs'
                  : isDarkMode
                    ? 'text-slate-100 hover:bg-white/15'
                    : 'text-[#051630] hover:bg-white/35'
              }`}
              title={t('vp.t.rotateView')}
              aria-label={t('vp.u.rotate')}
            >
              <RotateCw
                className={`w-4 h-4 ${
                  toolMode === 'rotate'
                    ? 'text-white'
                    : isDarkMode
                      ? 'text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                      : 'text-[#1D63E8] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              />
            </button>

            {/* 3. Phóng to */}
            <button data-hand-clickable="hud-zoom-out"
              type="button"
              onClick={() => handleSmoothZoom(0.8)}
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                isDarkMode
                  ? 'text-slate-100 hover:bg-white/15'
                  : 'text-[#051630] hover:bg-white/35'
              }`}
              title={t('vp.t.zoomInView')}
              aria-label={t('vp.a.zoomIn')}
            >
              <ZoomIn
                className={`w-4 h-4 ${
                  isDarkMode
                    ? 'text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                    : 'text-[#1D63E8] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              />
            </button>

            {/* 4. Thu nhỏ */}
            <button data-hand-clickable="hud-zoom-in"
              type="button"
              onClick={() => handleSmoothZoom(1.25)}
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                isDarkMode
                  ? 'text-slate-100 hover:bg-white/15'
                  : 'text-[#051630] hover:bg-white/35'
              }`}
              title={t('vp.t.zoomOutView')}
              aria-label={t('vp.a.zoomOut')}
            >
              <ZoomOut
                className={`w-4 h-4 ${
                  isDarkMode
                    ? 'text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                    : 'text-[#1D63E8] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              />
            </button>

            {/* 5. Nhìn từ trên xuống */}
            <button data-hand-clickable="hud-top-view"
              type="button"
              onClick={handleToggleTopView}
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                isTopViewActive
                  ? 'bg-[#1E6BFF]/75 text-white shadow-xs'
                  : isDarkMode
                    ? 'text-slate-100 hover:bg-white/15'
                    : 'text-[#051630] hover:bg-white/35'
              }`}
              title={t('vp.t.topOrStd')}
              aria-label={t('vp.a.topView')}
            >
              <Eye
                className={`w-4 h-4 ${
                  isTopViewActive
                    ? 'text-white'
                    : isDarkMode
                      ? 'text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                      : 'text-[#1D63E8] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              />
            </button>

            {/* 6. Đặt lại góc nhìn chuẩn bàn thí nghiệm */}
            <button data-hand-clickable="hud-focus-bench"
              type="button"
              onClick={() => handleFocusCameraPreset('bench-close')}
              className={`w-8 h-8 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${
                isDarkMode
                  ? 'text-slate-100 hover:bg-white/15'
                  : 'text-[#051630] hover:bg-white/35'
              }`}
              title={t('vp.t.resetViewStd')}
              aria-label={t('vp.a.resetView')}
            >
              <RotateCcw
                className={`w-4 h-4 ${
                  isDarkMode
                    ? 'text-[#38BDF8] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                    : 'text-[#1D63E8] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                }`}
              />
            </button>
          </div>
        )}

        {/* Teacher Mode Telemetry & Extra Layer Toggles — Glassmorphism + Chữ đậm */}
        {!isStudentMode && (
          <>
            <div className="absolute top-14 left-3 bg-white/60 backdrop-blur-xl border-[1.5px] border-white/80 rounded-xl px-3 py-2 text-[11.5px] font-mono font-bold text-[#051630] pointer-events-none z-10 space-y-1 shadow-md">
              <div className="flex items-center gap-2 text-[#0B3A7D] font-extrabold">
                <Compass className="w-3.5 h-3.5 text-[#1D63E8]" />
                <span>{t('vp.u.frame')}</span>
              </div>
              <div className="flex items-center gap-3 tabular-nums text-[#051630] font-extrabold">
                <span>{t('vp.u.azimuth', { v: formatLocalizedNumber(cameraReadout.azimuthDeg, 1, lang) })}</span>
                <span>·</span>
                <span>{t('vp.u.elevation', { v: formatLocalizedNumber(cameraReadout.elevationDeg, 1, lang) })}</span>
                <span>·</span>
                <span>{t('vp.u.distance', { v: formatLocalizedNumber(cameraReadout.distanceM, 2, lang) })}</span>
              </div>
            </div>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-white/62 backdrop-blur-xl border-[1.5px] border-white/85 rounded-xl px-3 py-1.5 flex items-center gap-1.5 z-20 shadow-lg">
              <button
                type="button"
                onClick={onToggleGrid}
                className={`px-2.5 py-1 text-xs font-extrabold rounded flex items-center gap-1 ${
                  showGrid ? 'bg-[#1D63E8] text-white' : 'text-[#051630] hover:bg-white/60'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>{t('vp.u.grid')}</span>
              </button>
              <button
                type="button"
                onClick={onToggleAxes}
                className={`px-2.5 py-1 text-xs font-extrabold rounded flex items-center gap-1 ${
                  showAxes ? 'bg-[#1D63E8] text-white' : 'text-[#051630] hover:bg-white/60'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t('vp.u.axesLbl')}</span>
              </button>
              <button data-hand-clickable="hud-labels"
                type="button"
                onClick={onToggleLabels}
                className={`px-2.5 py-1 text-xs font-extrabold rounded flex items-center gap-1 ${
                  showLabels ? 'bg-[#1D63E8] text-white' : 'text-[#051630] hover:bg-white/60'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>{t('vp.u.labelsLbl')}</span>
              </button>
              <button
                type="button"
                onClick={onToggleDimensions}
                className={`px-2.5 py-1 text-xs font-extrabold rounded flex items-center gap-1 ${
                  showDimensions ? 'bg-[#1D63E8] text-white' : 'text-[#051630] hover:bg-white/60'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>{t('vp.u.dimsLbl')}</span>
              </button>
              <button
                type="button"
                onClick={handleCaptureSnapshot}
                className="px-2.5 py-1 text-xs font-extrabold text-[#051630] hover:bg-white/60 rounded flex items-center gap-1"
              >
                <Camera className="w-3.5 h-3.5 text-[#1D63E8]" />
                <span>{t('vp.u.snapshot')}</span>
              </button>
            </div>
          </>
        )}

      </div>

      {/* KÍNH LÚP ĐỌC VẠCH ĐÁY MẶT KHUM & XOAY ĐỨNG MÔ PHỎNG SAI SỐ THỊ GIÁC (PARALLAX ERROR) */}
      {showCylinderMagnifier && activeInstance && activeAsset?.geometry.proceduralArchetype === 'graduated-cylinder' && (
        <div className="absolute top-16 right-3 sm:right-4 z-40 w-84 sm:w-88 bg-[#0b1b36]/45 backdrop-blur-2xl rounded-2xl border border-cyan-400/40 shadow-[0_16px_48px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.2)] p-3 text-slate-100 flex flex-col gap-2.5 select-none animate-in fade-in duration-200">
          {/* Header */}
          <div className="flex items-center justify-between pb-1.5 border-b border-cyan-500/30">
            <div className="flex items-center gap-2">
              <span className="text-base text-cyan-400">🔍</span>
              <span className="font-extrabold text-[12.5px] text-cyan-200 uppercase tracking-wide">
                {t('vp.u.magTitle')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCylinderMagnifier(false)}
              className="w-6 h-6 rounded-full bg-slate-800 hover:bg-rose-900 text-slate-300 hover:text-white flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              title={t('vp.t.magClose')}
            >
              ✕
            </button>
          </div>

          {/* Vertical Tilt Control Bar (Xoay đứng / Chỉnh góc nhìn) */}
          <div className="bg-slate-900/90 rounded-xl border border-cyan-500/30 p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-300">{t('vp.u.tiltLbl' )}</span>
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-mono text-xs font-black px-2 py-0.5 rounded border ${
                    Math.abs(magnifierTiltDeg) <= 1.5
                      ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500'
                      : magnifierTiltDeg > 1.5
                      ? 'bg-amber-950/90 text-amber-300 border-amber-500'
                      : 'bg-rose-950/90 text-rose-300 border-rose-500'
                  }`}
                >
                  {(magnifierTiltDeg > 0 ? '+' : '') + formatLocalizedNumber(magnifierTiltDeg, 0, lang)}°
                  {Math.abs(magnifierTiltDeg) <= 1.5
                    ? t('vp.u.tiltBottom')
                    : magnifierTiltDeg > 1.5
                    ? t('vp.u.tiltTop')
                    : t('vp.u.tiltUnder')}
                </span>
                {magnifierTiltDeg !== 0 && (
                  <button data-hand-clickable="hud-magnifier-tilt"
                    type="button"
                    onClick={() => setMagnifierTiltDeg(0)}
                    className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-extrabold cursor-pointer transition-colors shadow-xs"
                    title={t('vp.t.tiltZero')}
                  >
                    {t('vp.u.toZero')}
                  </button>
                )}
              </div>
            </div>

            {/* Slider */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-slate-400">-20°</span>
              <input
                type="range"
                min="-20"
                max="20"
                step="1"
                value={magnifierTiltDeg}
                onChange={(e) => setMagnifierTiltDeg(Number(e.target.value))}
                className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                title={t('vp.t.tiltDrag', { v: formatLocalizedNumber(magnifierTiltDeg, 0, lang) })}
              />
              <span className="text-[10px] font-mono text-slate-400">+20°</span>
            </div>

            {/* 3 Quick Preset Pills */}
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <button data-hand-clickable="hud-magnifier-tilt"
                type="button"
                onClick={() => setMagnifierTiltDeg(15)}
                className={`py-1 px-1 rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer text-center ${
                  magnifierTiltDeg === 15
                    ? 'bg-amber-600 text-white border-amber-300'
                    : 'bg-slate-800/80 hover:bg-slate-800 text-amber-200 border-amber-500/40'
                }`}
                title={t('vp.t.tiltAbove')}
              >
                {t('vp.u.above15')}
              </button>
              <button data-hand-clickable="hud-magnifier-tilt"
                type="button"
                onClick={() => setMagnifierTiltDeg(0)}
                className={`py-1 px-1 rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer text-center ${
                  magnifierTiltDeg === 0
                    ? 'bg-emerald-600 text-white border-emerald-300'
                    : 'bg-slate-800/80 hover:bg-slate-800 text-emerald-200 border-emerald-500/40'
                }`}
                title={t('vp.t.tiltEye')}
              >
                {t('vp.u.std0')}
              </button>
              <button data-hand-clickable="hud-magnifier-tilt"
                type="button"
                onClick={() => setMagnifierTiltDeg(-15)}
                className={`py-1 px-1 rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer text-center ${
                  magnifierTiltDeg === -15
                    ? 'bg-rose-600 text-white border-rose-300'
                    : 'bg-slate-800/80 hover:bg-slate-800 text-rose-200 border-rose-500/40'
                }`}
                title={t('vp.t.tiltBelow')}
              >
                {t('vp.u.below15')}
              </button>
            </div>
          </div>

          {/* Magnifier Lens Simulation Box */}
          {(() => {
            const curV =
              activeInstance.instanceState.liquidLevelMl ??
              activeInstance.instanceState.baseLiquidLevelMl ??
              null;
            if (curV === null) {
              return (
                <div className="relative w-full h-52 bg-gradient-to-b from-[#061224] via-[#0b1c38] to-[#061224] rounded-xl border border-cyan-400/40 flex items-center justify-center">
                  <span className="font-mono text-cyan-200 font-extrabold">— ml</span>
                </div>
              );
            }
            // Công thức sai số thị giác Parallax: đường kính ống đong 100ml ~ 28mm -> tan(theta) * 4.5 mL
            const parallaxErrorMl = Math.tan((magnifierTiltDeg * Math.PI) / 180) * 4.5;
            const apparentV = Math.max(0, curV + parallaxErrorMl);
            const roundedApparent = Math.round(apparentV);
            const startV = Math.max(10, Math.min(90, roundedApparent - 4));
            const eyeOffsetY = -magnifierTiltDeg * 2.2; // px offset for eye icon
            const isZeroAngle = Math.abs(magnifierTiltDeg) <= 1.5;

            return (
              <>
                <div className="relative w-full h-52 bg-gradient-to-b from-[#061224] via-[#0b1c38] to-[#061224] rounded-xl border border-cyan-400/40 overflow-hidden flex items-center justify-center shadow-inner">
                  {/* Background circular lens ring */}
                  <div className="absolute inset-0 rounded-xl pointer-events-none border border-cyan-300/20 shadow-[inset_0_0_24px_rgba(56,189,248,0.15)]" />

                  {/* Cylinder Tube Graphic */}
                  <div className="relative w-44 h-full flex flex-col justify-center items-center">
                    {/* Left/Right glass tube walls with reflection */}
                    <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-cyan-400/30 to-transparent border-l-2 border-cyan-300/50" />
                    <div className="absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-cyan-400/30 to-transparent border-r-2 border-cyan-300/50" />

                    {/* Tick marks centered at apparent reading */}
                    {(() => {
                      const ticks = [];
                      for (let v = startV + 8; v >= startV - 2; v -= 1) {
                        const isMajor = v % 10 === 0;
                        const isMid = v % 5 === 0 && !isMajor;
                        const offsetY = (apparentV - v) * 14; // 14px per ml
                        ticks.push(
                          <div
                            key={v}
                            className="absolute w-full flex items-center justify-between px-3 pointer-events-none"
                            style={{ top: `calc(50% + ${offsetY}px)` }}
                          >
                            <div className={`bg-cyan-200 ${isMajor ? 'w-5 h-[2.5px]' : isMid ? 'w-3.5 h-[1.5px]' : 'w-2 h-[1px]'}`} />
                            {isMajor && (
                              <span className="text-[11px] font-mono font-black text-cyan-200 leading-none drop-shadow">
                                {v}
                              </span>
                            )}
                            <div className={`bg-cyan-200 ${isMajor ? 'w-5 h-[2.5px]' : isMid ? 'w-3.5 h-[1.5px]' : 'w-2 h-[1px]'}`} />
                          </div>
                        );
                      }
                      return ticks;
                    })()}

                    {/* Liquid Body under the meniscus */}
                    <div
                      className="absolute inset-x-3 bottom-0 bg-gradient-to-t from-cyan-600/50 via-sky-500/40 to-sky-400/25 pointer-events-none"
                      style={{ top: '50%' }}
                    />

                    {/* Dynamic Meniscus Perspective Curve based on tilt angle */}
                    <div
                      className="absolute inset-x-3 pointer-events-none"
                      style={{
                        top: 'calc(50% - 10px)',
                        height: '24px',
                      }}
                    >
                      <svg viewBox="0 0 100 24" className="w-full h-full text-cyan-200 fill-cyan-400/20 stroke-current" strokeWidth="2.5">
                        {isZeroAngle ? (
                          // Perfect horizontal tangential concave arc
                          <path d="M 0,2 Q 50,20 100,2 L 100,24 L 0,24 Z" />
                        ) : magnifierTiltDeg > 0 ? (
                          // Viewed from above: ellipse opening with back rim higher
                          <g>
                            <path d={`M 0,${Math.max(1, 4 - magnifierTiltDeg * 0.2)} Q 50,${20 + magnifierTiltDeg * 0.15} 100,${Math.max(1, 4 - magnifierTiltDeg * 0.2)} L 100,24 L 0,24 Z`} />
                            <ellipse cx="50" cy="5" rx="46" ry={Math.min(8, magnifierTiltDeg * 0.45)} fill="rgba(56,189,248,0.12)" stroke="rgba(186,230,253,0.7)" strokeWidth="1.2" />
                          </g>
                        ) : (
                          // Viewed from below: inverted perspective
                          <g>
                            <path d={`M 0,${Math.min(10, 4 - magnifierTiltDeg * 0.25)} Q 50,16 100,${Math.min(10, 4 - magnifierTiltDeg * 0.25)} L 100,24 L 0,24 Z`} />
                            <ellipse cx="50" cy="18" rx="46" ry={Math.min(8, Math.abs(magnifierTiltDeg) * 0.45)} fill="rgba(56,189,248,0.12)" stroke="rgba(186,230,253,0.6)" strokeWidth="1.2" />
                          </g>
                        )}
                      </svg>
                    </div>

                    {/* Alignment Reticle cutting at crosshair */}
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center pointer-events-none z-20">
                      <div className={`flex-1 h-[2px] ${isZeroAngle ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,1)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,1)]'}`} />
                      <div className={`px-1.5 py-0.5 text-[9px] font-mono font-black rounded shadow-sm border ${
                        isZeroAngle
                          ? 'text-emerald-100 bg-emerald-950/95 border-emerald-400'
                          : 'text-rose-100 bg-rose-950/95 border-rose-500'
                      }`}>
                        {isZeroAngle ? t('vp.u.meniscus0') : t('vp.u.aimRay', { v: (magnifierTiltDeg > 0 ? '+' : '') + formatLocalizedNumber(magnifierTiltDeg, 0, lang) })}
                      </div>
                      <div className={`flex-1 h-[2px] ${isZeroAngle ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,1)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,1)]'}`} />
                    </div>
                  </div>

                  {/* Eye Indicator and Dynamic Sightline */}
                  <div
                    className="absolute left-2 flex items-center gap-1 pointer-events-none transition-all duration-150 z-30"
                    style={{ top: `calc(50% + ${eyeOffsetY}px)` }}
                  >
                    <div className="flex flex-col items-center">
                      <span className="text-xl">👁️</span>
                      <span className={`text-[8px] font-mono uppercase font-black px-1 py-0.5 rounded border ${
                        isZeroAngle
                          ? 'text-emerald-300 bg-emerald-950/90 border-emerald-500'
                          : 'text-amber-300 bg-amber-950/90 border-amber-500'
                      }`}>
                        {isZeroAngle ? t('vp.u.eyeLevel') : `${(magnifierTiltDeg > 0 ? '+' : '') + formatLocalizedNumber(magnifierTiltDeg, 0, lang)}°`}
                      </span>
                    </div>
                    {/* Angled Sightline Pointer */}
                    {!isZeroAngle && (
                      <div
                        className="w-10 h-[1.5px] border-t-2 border-dashed border-amber-400 origin-left"
                        style={{
                          transform: `rotate(${magnifierTiltDeg * 0.9}deg)`,
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* Measurement Readout Panel */}
                <div className="flex flex-col gap-1.5 pt-0.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="flex flex-col bg-slate-900/90 px-2 py-1 rounded-lg border border-cyan-500/30">
                      <span className="text-[10px] text-slate-400 font-medium">{t('vp.u.vRead')}</span>
                      <span className={`font-mono text-sm font-black ${
                        isZeroAngle ? 'text-emerald-400' : 'text-amber-300'
                      }`}>
                        {formatLocalizedNumber(apparentV, 1, lang)} mL
                      </span>
                    </div>
                    <div className="flex flex-col bg-slate-900/90 px-2 py-1 rounded-lg border border-cyan-500/30">
                      <span className="text-[10px] text-slate-400 font-medium">{t('vp.u.vReal')}</span>
                      <span className="font-mono text-sm font-black text-cyan-300">
                        {formatLocalizedNumber(curV, 1, lang)} mL
                      </span>
                    </div>
                    <div className="flex flex-col bg-slate-900/90 px-2 py-1 rounded-lg border border-cyan-500/30">
                      <span className="text-[10px] text-slate-400 font-medium">{t('vp.u.parallax')}</span>
                      <span className={`font-mono text-sm font-black ${
                        isZeroAngle
                          ? 'text-emerald-400'
                          : parallaxErrorMl > 0
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}>
                        {(parallaxErrorMl >= 0 ? '+' : '') + formatLocalizedNumber(parallaxErrorMl, 1, lang)} mL
                      </span>
                    </div>
                  </div>

                  {/* Pedagogical Guidance Banner (SGK KHTN 8) */}
                  <div className={`text-[11px] p-2 rounded-lg border leading-snug ${
                    isZeroAngle
                      ? 'text-emerald-200 bg-emerald-950/50 border-emerald-500/50'
                      : magnifierTiltDeg > 1.5
                      ? 'text-amber-200 bg-amber-950/50 border-amber-500/50'
                      : 'text-rose-200 bg-rose-950/50 border-rose-500/50'
                  }`}>
                    {isZeroAngle ? (
                      <div>
                        <strong>{t('vp.u.parOk')}</strong> {t('vp.u.parOkPre')} <em>{t('vp.u.parOkEm')}</em> {t('vp.u.parOkRest')}
                      </div>
                    ) : magnifierTiltDeg > 1.5 ? (
                      <div>
                        <strong>{t('vp.u.parHigh')}</strong> {t('vp.u.parHighPre', { deg: formatLocalizedNumber(magnifierTiltDeg, 0, lang) })}<strong>{t('vp.u.parHighOver', { err: formatLocalizedNumber(parallaxErrorMl, 1, lang) })}</strong>{t('vp.u.parPost')}
                      </div>
                    ) : (
                      <div>
                        <strong>{t('vp.u.parLow')}</strong> {t('vp.u.parLowPre', { deg: formatLocalizedNumber(magnifierTiltDeg, 0, lang) })}<strong>{t('vp.u.parLowUnder', { err: formatLocalizedNumber(parallaxErrorMl, 1, lang) })}</strong>{t('vp.u.parPost')}
                      </div>
                    )}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Modal Quản Trị Môi Trường Phòng Thí Nghiệm 3D (OL3D-LAB-ENVIRONMENT-SPEC v2.0) */}
      {showEnvSpecModal && (
        <LabEnvironmentSpecModal
          onClose={() => setShowEnvSpecModal(false)}
          isStudentMode={isStudentMode}
          isTeacherCameraDisabled={isTeacherCameraDisabled}
          onTeacherCameraDisabledChange={onTeacherCameraDisabledChange}
          roomConfig={DEFAULT_LAB_ROOM_CONFIG}
          coordSettings={coordSettings}
          onUpdateCoordSettings={handleUpdateCoordSettings}
          envVars={envVars}
          onUpdateEnvVar={handleUpdateEnvVar}
          onResetEnvVars={handleResetEnvVars}
          graphicsSettings={graphicsSettings}
          onUpdateGraphicsSettings={handleUpdateGraphicsSettings}
          clockState={clockState}
          onSimClockAction={handleSimClockAction}
          onSimClockSpeed={handleSimClockSpeed}
          eventLogs={eventLogs}
          selectedInstance={activeInstance}
          selectedAsset={activeAsset ?? null}
          instances={instances}
          assetsMap={assetsMap}
          inspectedWorldPoint={
            customCalibrationPoint
              ? {
                  label: customCalibrationPoint.label,
                  worldM: customCalibrationPoint.worldM,
                  localBenchM: [
                    customCalibrationPoint.worldM[0],
                    Number(
                      (
                        customCalibrationPoint.worldM[1] - BENCH_SURFACE_Y
                      ).toFixed(3),
                    ),
                    customCalibrationPoint.worldM[2],
                  ],
                }
              : activeInstance
                ? {
                    label:
                      activeInstance.customLabel ||
                      activeAsset?.name.vi ||
                      activeInstance.assetId,
                    worldM: [
                      Number(activeInstance.transform.positionM[0].toFixed(3)),
                      Number(
                        (
                          BENCH_SURFACE_Y + activeInstance.transform.positionM[1]
                        ).toFixed(3),
                      ),
                      Number(activeInstance.transform.positionM[2].toFixed(3)),
                    ],
                    localBenchM: [
                      Number(activeInstance.transform.positionM[0].toFixed(3)),
                      Number(activeInstance.transform.positionM[1].toFixed(3)),
                      Number(activeInstance.transform.positionM[2].toFixed(3)),
                    ],
                  }
                : {
                    label: t('vp.u.coordOrigin'),
                    worldM: [0, 0, 0],
                    localBenchM: [0, -BENCH_SURFACE_Y, 0],
                  }
          }
          onSelectCalibrationPoint={(label, worldM) => {
            setCustomCalibrationPoint({ label, worldM });
            appendLabEventLog(
              'COORD_INSPECT',
              `Kiểm tra tọa độ chuẩn "${label}": World (${worldM.join(', ')}) m.`,
              { label, worldM },
            );
          }}
          distancePointA={distancePointA}
          distancePointB={distancePointB}
          onSetDistancePointA={setDistancePointA}
          onSetDistancePointB={setDistancePointB}
          onFocusCameraPreset={handleFocusCameraPreset}
        />
      )}

      {/* Modal Xem Lại & Xuất Video Tóm Tắt Quá Trình Thực Hành 3D */}
      {showVideoRecorderModal && completedRecordingSession && (
        <LabVideoRecorderModal
          session={completedRecordingSession}
          onClose={() => setShowVideoRecorderModal(false)}
          onUpdateMilestoneTitle={(milestoneId, newTitle) => {
            setCompletedRecordingSession((prev) =>
              prev
                ? {
                    ...prev,
                    milestones: prev.milestones.map((m) =>
                      m.id === milestoneId ? { ...m, title: newTitle } : m,
                    ),
                  }
                : null,
            );
          }}
          onDeleteMilestone={(milestoneId) => {
            setCompletedRecordingSession((prev) =>
              prev
                ? {
                    ...prev,
                    milestones: prev.milestones
                      .filter((m) => m.id !== milestoneId)
                      .map((m, idx) => ({ ...m, stepNumber: idx + 1 })),
                  }
                : null,
            );
          }}
          onSaveSummaryVideoToSession={(blob, url) => {
            setCompletedRecordingSession((prev) =>
              prev
                ? {
                    ...prev,
                    summaryVideoBlob: blob,
                    summaryVideoUrl: url,
                  }
                : null,
            );
          }}
          onStartNewRecording={handleStartVideoRecording}
          onNotify={onNotify}
        />
      )}

      {/* Modal Điều Khiển Bộ Phận Kỹ Thuật Số (Translucent Glassmorphism Side Panel) */}
      {showDeviceControlModal && activeInstance && activeAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-end p-2 sm:p-4 md:pr-6 bg-black/15 backdrop-blur-[1px]"
          onClick={() => setShowDeviceControlModal(false)}
        >
          <div
            className="relative w-full max-w-[420px] max-h-[88vh] overflow-y-auto rounded-2xl bg-[#061122]/65 backdrop-blur-2xl border border-[#38BDF8]/60 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.15)] p-3.5 text-white space-y-2.5 pointer-events-auto select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/15">
              <div className="flex items-center gap-2 min-w-0">
                <Sliders className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <h3 className="text-[14px] font-black text-white truncate">
                  {t('vp.u.controlTitle', { name: activeAsset.name[lang] })}
                </h3>
              </div>
              <button data-hand-clickable="device-control-close"
                type="button"
                onClick={() => setShowDeviceControlModal(false)}
                className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white font-bold transition-colors cursor-pointer shrink-0 border border-white/10 text-xs"
                title={t('vp.t.closePanel')}
              >
                ✕
              </button>
            </div>

            <DeviceControlInspector
              selectedAsset={activeAsset}
              selectedInstance={activeInstance}
              onUpdateInstanceState={(instId, patch) =>
                onUpdateInstanceState?.(instId, patch)
              }
              isDarkMode={true}
            />
          </div>
        </div>
      )}

      {/* Modal Danh Sách Tạm Thời Trong Kho Chứa (Cổng Chuyển) */}
      {isWarehouseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setIsWarehouseModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl bg-[#0b1b36]/75 backdrop-blur-2xl border border-sky-400/40 shadow-[0_24px_64px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(255,255,255,0.2)] p-4 sm:p-5 text-white flex flex-col max-h-[85vh] pointer-events-auto select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-sky-400/20">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🌀</span>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    {t('vp.u.warehouse')}
                    <span className="px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-sky-500/20 border border-sky-400/40 text-sky-200">
                      {t('vp.u.warehouseCount', { n: warehouseItems.length })}
                    </span>
                  </h3>
                  <p className="text-[11.5px] text-sky-200/70">
                    {t('vp.u.warehouseDesc')}
                  </p>
                </div>
              </div>
              <button data-hand-clickable="warehouse-close"
                type="button"
                onClick={() => setIsWarehouseModalOpen(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white font-bold transition-colors cursor-pointer border border-white/10 text-sm"
                title={t('vp.t.closeEsc')}
              >
                ✕
              </button>
            </div>

            {/* Thao tác nhanh: Nếu đang chọn một thiết bị trên bàn */}
            {activeInstance && activeAsset && (
              <div className="mt-3 p-2.5 rounded-xl bg-sky-950/40 border border-sky-400/30 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-sky-300 font-medium">{t('vp.u.selecting' )}</div>
                  <div className="text-xs font-bold text-white truncate">
                    {activeInstance.customLabel || activeAsset.name.vi}
                  </div>
                </div>
                <button data-hand-clickable="warehouse-to-warehouse"
                  type="button"
                  onClick={() => {
                    const label = activeInstance.customLabel || activeAsset.name[lang];
                    const storedItem: WarehouseStoredItem = {
                      id: `wh_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                      instanceId: activeInstance.instanceId,
                      assetId: activeAsset.assetId,
                      nameVi: label,
                      categoryVi: activeAsset.category || 'Dụng cụ',
                      thumbnailUrl: (activeAsset as any)?.catalogThumbnail || (activeAsset as any)?.thumbnailUrl,
                      customLabel: activeInstance.customLabel,
                      storedTime: new Date().toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      }),
                    };
                    setWarehouseItems((prev) => [storedItem, ...prev]);
                    if (onDeleteInstanceRef.current) {
                      onDeleteInstanceRef.current(activeInstance.instanceId);
                    } else if (onQuickLabActionRef.current) {
                      onQuickLabActionRef.current('delete-instance', activeInstance.instanceId);
                    }
                    selectedInstanceIdRef.current = null;
                    onSelectInstanceRef.current(null);
                    labSoundEngine.play('dock-hover-snap', 1.0);
                    if (transporterPortalRef.current) {
                      transporterPortalRef.current.userData.warpPulse = 1.0;
                    }
                    notifyInstrumentFeedback(
                      t('vp.n2.toWarehouse', { label }),
                      'vp.n2.toWarehouse',
                      undefined,
                      'success',
                    );
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1 border border-sky-400/40 cursor-pointer shadow-sm transition-colors shrink-0"
                >
                  {t('vp.u.toWarehouseBtn')}
                </button>
              </div>
            )}

            {/* Danh sách thiết bị tạm lưu */}
            <div className="flex-1 overflow-y-auto my-3 pr-1 space-y-2 max-h-[46vh]">
              {warehouseItems.length === 0 ? (
                <div className="py-10 text-center flex flex-col items-center justify-center gap-2 text-slate-300">
                  <div className="w-14 h-14 rounded-full bg-sky-500/10 border border-sky-400/20 flex items-center justify-center text-2xl mb-1">
                    📦
                  </div>
                  <div className="text-sm font-semibold text-white">{t('vp.u.warehouseEmpty' )}</div>
                  <p className="text-xs text-sky-200/60 max-w-xs leading-relaxed">
{t('vp.u.whHintPre')}<span className="text-sky-300 font-semibold">{t('vp.u.whHintMid')}</span>{t('vp.u.whHintPost')}
                  </p>
                </div>
              ) : (
                warehouseItems.map((item) => {
                  const assetDef = assetsMap.get(item.assetId);
                  const symbolEmoji = assetDef ? getEquipmentSymbol(assetDef) : '📦';
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-slate-900/55 hover:bg-slate-900/80 border border-sky-500/25 hover:border-sky-400/40 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-black/40 border border-sky-400/20 flex items-center justify-center overflow-hidden shrink-0">
                          {item.thumbnailUrl ? (
                            <img
                              src={item.thumbnailUrl}
                              alt={item.nameVi}
                              className="w-full h-full object-contain p-1"
                            />
                          ) : (
                            <span className="text-lg">{symbolEmoji}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate" title={item.nameVi}>
                            {item.nameVi}
                          </div>
                          <div className="flex items-center gap-2 text-[10.5px] text-sky-200/60 mt-0.5">
                            <span className="px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-300 font-mono">
                              {item.categoryVi || 'Dụng cụ'}
                            </span>
                            <span>🕒 {item.storedTime}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Nút Lấy lại bàn */}
                        <button data-hand-clickable="warehouse-back-to-bench"
                          type="button"
                          onClick={() => {
                            onDropAssetIntoScene(item.assetId, [-0.60, 0, 0.05]);
                            setWarehouseItems((prev) => prev.filter((it) => it.id !== item.id));
                            labSoundEngine.play('dock-hover-snap', 1.0);
                            notifyInstrumentFeedback(
                              t('vp.n2.backToBenchMsg', { name: item.nameVi }),
                              'vp.n2.backToBenchMsg',
                              undefined,
                              'success',
                            );
                            requestRenderRef.current?.();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1 border border-emerald-400/40 cursor-pointer shadow-sm transition-colors"
                          title={t('vp.t.backToBenchT')}
                        >
                          {t('vp.u.backToBench')}
                        </button>

                        {/* Nút Xóa vĩnh viễn khỏi danh sách */}
                        <button data-hand-clickable="warehouse-delete-item"
                          type="button"
                          onClick={() => {
                            setWarehouseItems((prev) => prev.filter((it) => it.id !== item.id));
                            labSoundEngine.play('ui-toggle', 0.85);
                            if (onNotifyRef.current) {
                              onNotifyRef.current(
                                t('vp.n2.deletedFromWh', { name: item.nameVi }),
                                'info',
                              );
                            }
                          }}
                          className="px-2 py-1.5 rounded-lg bg-red-600/75 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1 border border-red-400/40 cursor-pointer shadow-sm transition-colors"
                          title={t('vp.t.deleteFromWh')}
                        >
                          {t('vp.u.delete')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-sky-400/20 flex items-center justify-between gap-2">
              {warehouseItems.length > 0 ? (
                <button data-hand-clickable="warehouse-clear-all"
                  type="button"
                  onClick={() => {
                    const count = warehouseItems.length;
                    setWarehouseItems([]);
                    labSoundEngine.play('ui-toggle', 0.85);
                    if (onNotifyRef.current) {
                      onNotifyRef.current(
                        t('vp.n2.clearedWh', { n: count }),
                        'info',
                      );
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-red-950/60 hover:bg-red-900 border border-red-500/40 text-red-200 hover:text-white text-xs font-medium cursor-pointer transition-colors flex items-center gap-1"
                >
                  {t('vp.u.clearAll', { n: warehouseItems.length })}
                </button>
              ) : (
                <div />
              )}

              <button data-hand-clickable="warehouse-close"
                type="button"
                onClick={() => setIsWarehouseModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer border border-sky-400/50 shadow-sm transition-colors ml-auto"
              >
                {t('vp.u.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
