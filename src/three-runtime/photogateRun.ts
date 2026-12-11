/**
 * Vòng 75 (B3) — Module lượt đo photogate P1: timer sim 1 ms + beam-break
 * cắt đoạn + mô hình lăn v1. Module thuần (không THREE/React) để harness
 * chạy trực tiếp bằng tsx; LabViewport3D wiring ở B5.
 *
 * Luật đo (gói V75 §2.3–§2.5, kế hoạch B3):
 * - Mốc mép trước thống nhất cả 2 cổng: mép trước viên bi (tâm + bán kính)
 *   cắt mặt phẳng tia → sự kiện. Đường kính triệt tiêu trong Δt = t_B − t_A.
 * - Phát hiện bằng cắt đoạn + nội suy tuyến tính giữa 2 khung (không lấy
 *   mẫu điểm — bi tại B ~1,20 m/s xuyên cổng ở 30 fps).
 * - Thời gian từ đồng hồ tường (performance.now() ở caller, truyền vào
 *   dạng giây); không cộng dồn dt đã kẹp của rAF, không vòng tick 0,45 s.
 * - Chỉ sinh sự kiện khi lượt ở `rolling`; mỗi cổng tối đa 1 break/lượt;
 *   lăn ngược không ghi đè. t_A/t_B của một lượt là bất biến.
 * - Khung hình dt chạm kẹp 0,05 s → cờ `lowFrame` (Δt vẫn hiện, kém tin cậy).
 * - Mô hình lăn: a = g·sinθ·5/7, θ = 8° cố định v1 — giả định mô hình,
 *   chỉ quyết hình ảnh chuyển động, không dùng để sửa Δt đo được.
 * - Không API nào cho phép đặt sẵn t_A/t_B ngoài fixture trong script.
 */

export const PHOTOGATE_TRACK_LENGTH_M = 1.0;
export const PHOTOGATE_NOTCH_A_X_M = -0.2;
export const PHOTOGATE_NOTCH_B_X_M = 0.3;
export const PHOTOGATE_RELEASE_X_M = -0.45;
export const PHOTOGATE_STOP_X_M = 0.45;
export const PHOTOGATE_S_AB_M = PHOTOGATE_NOTCH_B_X_M - PHOTOGATE_NOTCH_A_X_M;
export const PHOTOGATE_ANGLE_RAD = (8 * Math.PI) / 180;
/** Bán kính hình ảnh viên bi SPH-0001 (SphereGeometry 0,015 m). */
export const PHOTOGATE_BALL_RADIUS_M = 0.015;
/** Cao độ mặt máng tại tâm máng (x = 0), khớp model B2. */
export const PHOTOGATE_SURFACE_Y_CENTER_M = 0.085;
/** Kẹp dt rAF hiện có; khung chạm kẹp → cờ khung hình thấp. */
export const PHOTOGATE_FRAME_CLAMP_S = 0.05;
export const PHOTOGATE_DEFAULT_GRAVITY_MPS2 = 9.80665;

export function photogateSurfaceYM(localXM: number): number {
  return PHOTOGATE_SURFACE_Y_CENTER_M - localXM * Math.tan(PHOTOGATE_ANGLE_RAD);
}

export function photogateAccelMps2(gravityMps2: number = PHOTOGATE_DEFAULT_GRAVITY_MPS2): number {
  return gravityMps2 * Math.sin(PHOTOGATE_ANGLE_RAD) * (5 / 7);
}

export function photogateBallStoppedXM(): number {
  return PHOTOGATE_STOP_X_M - PHOTOGATE_BALL_RADIUS_M;
}

/** Vị trí tâm bi (tọa độ cục bộ máng) sau `elapsedS` giây kể từ thả. */
export function photogateBallXMAt(
  elapsedS: number,
  gravityMps2: number = PHOTOGATE_DEFAULT_GRAVITY_MPS2,
): number {
  const t = Math.max(0, elapsedS);
  const x = PHOTOGATE_RELEASE_X_M + 0.5 * photogateAccelMps2(gravityMps2) * t * t;
  return Math.min(x, photogateBallStoppedXM());
}

/** Δt dự kiến từ mô hình (mép trước, chưa đo) — đối chiếu harness M0-3. */
export function photogateExpectedDeltaTS(
  gravityMps2: number = PHOTOGATE_DEFAULT_GRAVITY_MPS2,
): number {
  const a = photogateAccelMps2(gravityMps2);
  const tAt = (gateXM: number) =>
    Math.sqrt((2 * (gateXM - PHOTOGATE_BALL_RADIUS_M - PHOTOGATE_RELEASE_X_M)) / a);
  return tAt(PHOTOGATE_NOTCH_B_X_M) - tAt(PHOTOGATE_NOTCH_A_X_M);
}

/**
 * Thời điểm tường mép trước bi cắt mặt phẳng tia `gateXM` trên đoạn
 * (prevCenterXM, prevWallS) → (centerXM, wallS), nội suy tuyến tính.
 * null khi đoạn không cắt theo chiều lăn xuống (+X).
 */
export function photogateSegmentBreakWallS(
  prevCenterXM: number,
  prevWallS: number,
  centerXM: number,
  wallS: number,
  gateXM: number,
): number | null {
  const prevLeadXM = prevCenterXM + PHOTOGATE_BALL_RADIUS_M;
  const leadXM = centerXM + PHOTOGATE_BALL_RADIUS_M;
  if (!(prevLeadXM < gateXM && leadXM >= gateXM && centerXM > prevCenterXM)) return null;
  return prevWallS + ((gateXM - prevLeadXM) / (leadXM - prevLeadXM)) * (wallS - prevWallS);
}

export type PhotogateGateId = 'A' | 'B';
export type PhotogateRunPhase = 'idle' | 'armed' | 'rolling' | 'done';

export interface PhotogateRunRecord {
  runIndex: number;
  tAS?: number;
  tBS?: number;
  deltaTS?: number;
  sM: number;
  lowFrame: boolean;
  completed: boolean;
}

export interface PhotogateRunState {
  phase: PhotogateRunPhase;
  runIndex: number;
  tAS?: number;
  tBS?: number;
  deltaTS?: number;
  lowFrame: boolean;
  releaseWallS?: number;
  prevCenterXM?: number;
  prevWallS?: number;
  log: PhotogateRunRecord[];
}

export type PhotogateRunEvent =
  | { type: 'break'; gateId: PhotogateGateId; tS: number }
  | { type: 'done'; deltaTS: number }
  | { type: 'stopped-incomplete' };

export function createPhotogateRunState(): PhotogateRunState {
  return { phase: 'idle', runIndex: 0, lowFrame: false, log: [] };
}

/** idle/done → armed (caller đã xác nhận bi ở khấc giữ + 2 cổng đúng khấc). */
export function armPhotogateRun(state: PhotogateRunState): boolean {
  if (state.phase !== 'idle' && state.phase !== 'done') return false;
  state.phase = 'armed';
  state.tAS = undefined;
  state.tBS = undefined;
  state.deltaTS = undefined;
  state.lowFrame = false;
  state.releaseWallS = undefined;
  state.prevCenterXM = undefined;
  state.prevWallS = undefined;
  return true;
}

/** armed → rolling: bắt đầu lượt mới (runIndex tăng, log cũ giữ nguyên). */
export function releasePhotogateRun(state: PhotogateRunState, wallS: number): boolean {
  if (state.phase !== 'armed') return false;
  state.phase = 'rolling';
  state.runIndex += 1;
  state.releaseWallS = wallS;
  state.prevCenterXM = PHOTOGATE_RELEASE_X_M;
  state.prevWallS = wallS;
  return true;
}

/** Đặt lại về idle (nút đặt lại cổng B / đặt bi về khấc giữ); log giữ nguyên. */
export function resetPhotogateRun(state: PhotogateRunState): void {
  state.phase = 'idle';
  state.tAS = undefined;
  state.tBS = undefined;
  state.deltaTS = undefined;
  state.lowFrame = false;
  state.releaseWallS = undefined;
  state.prevCenterXM = undefined;
  state.prevWallS = undefined;
}

function pushRecord(state: PhotogateRunState, completed: boolean): void {
  state.log.push({
    runIndex: state.runIndex,
    tAS: state.tAS,
    tBS: state.tBS,
    deltaTS: state.deltaTS,
    sM: PHOTOGATE_S_AB_M,
    lowFrame: state.lowFrame,
    completed,
  });
}

/**
 * Một khung hình khi đang lăn: kiểm tra cắt đoạn qua A/B, cập nhật cờ
 * khung hình thấp, kết thúc lượt khi đủ t_A + t_B hoặc bi dừng ở gờ chặn.
 */
export function stepPhotogateRun(
  state: PhotogateRunState,
  centerXM: number,
  wallS: number,
): PhotogateRunEvent[] {
  const events: PhotogateRunEvent[] = [];
  if (state.phase !== 'rolling') return events;
  const prevCenterXM = state.prevCenterXM ?? centerXM;
  const prevWallS = state.prevWallS ?? wallS;
  const releaseWallS = state.releaseWallS ?? wallS;

  if (wallS - prevWallS >= PHOTOGATE_FRAME_CLAMP_S - 1e-9) state.lowFrame = true;

  const gates: Array<{ gateId: PhotogateGateId; gateXM: number; recorded: boolean }> = [
    { gateId: 'A', gateXM: PHOTOGATE_NOTCH_A_X_M, recorded: state.tAS !== undefined },
    { gateId: 'B', gateXM: PHOTOGATE_NOTCH_B_X_M, recorded: state.tBS !== undefined },
  ];
  for (const gate of gates) {
    if (gate.recorded) continue;
    const breakWallS = photogateSegmentBreakWallS(
      prevCenterXM,
      prevWallS,
      centerXM,
      wallS,
      gate.gateXM,
    );
    if (breakWallS === null) continue;
    const tS = breakWallS - releaseWallS;
    if (gate.gateId === 'A') state.tAS = tS;
    else state.tBS = tS;
    events.push({ type: 'break', gateId: gate.gateId, tS });
  }

  state.prevCenterXM = centerXM;
  state.prevWallS = wallS;

  if (state.tAS !== undefined && state.tBS !== undefined) {
    state.deltaTS = state.tBS - state.tAS;
    state.phase = 'done';
    pushRecord(state, true);
    events.push({ type: 'done', deltaTS: state.deltaTS });
    return events;
  }
  if (centerXM >= photogateBallStoppedXM() - 1e-9) {
    state.phase = 'idle';
    pushRecord(state, false);
    events.push({ type: 'stopped-incomplete' });
  }
  return events;
}
