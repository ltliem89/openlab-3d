/**
 * Đợt Iron Man 5–7 ngày (21–27/12/2026) — Ngày 1: log đo baseline tay
 * tại máy. Chỉ số TỔNG HỢP trong phiên camera: KHÔNG lưu landmark,
 * frame, tọa độ, tên vật hay định danh nào; không gửi đi đâu. Người
 * dùng tự xem/xuất qua HUD chẩn đoán (?perf=1, mặc định tắt).
 *
 * Định nghĩa đo (trung thực, không bịa ý định người dùng):
 * - Cầm: một "lượt thử cầm" = sự kiện grab panel phát khi App chưa cầm
 *   vật; trúng = reducer chốt cầm được vật. "Trúng lần đầu" = trúng ở
 *   lượt đầu của một đợt tiếp cận (đợt mới khi lượt thử cách lượt trước
 *   > 5 s hoặc sau một lần cầm trúng).
 * - Tap thật: lượt thử = sự kiện tap; trúng = có effect bấm nút / chọn
 *   vật / mở mạng. tapHitRate CHỈ tính tap thật.
 * - Dwell bấm nút (chụm giữ trên nút) đếm RIÊNG dwellAttempts/dwellHits,
 *   không trộn vào tap: dwell chỉ được ghi khi vòng dwell hoàn thành và
 *   phát effect bấm nên hits = attempts theo cấu trúc — đây là số lần
 *   bấm dwell, KHÔNG phải tỉ lệ trúng so được với tapHitRate (chưa có
 *   tín hiệu dwell bỏ dở để làm mẫu số thật).
 * - Kích hoạt nhầm: máy không biết ý định nên KHÔNG tự kết luận. Có hai
 *   số riêng: (a) người quan sát tự đánh dấu trong HUD khi thấy oan;
 *   (b) "nghi nhầm" = cầm hụt + tap hụt + buông nhanh < 500 ms sau khi
 *   cầm trúng — chỉ là chỉ số phụ để đối chiếu, không phải kết luận.
 * - Buông/dock: buông = release/place/tracking-lost khi đang cầm;
 *   dock = effect dock của reducer; buông nhanh < 500 ms ghi riêng.
 * - Mất tay: một đợt = tay đang thấy → không thấy trong lúc camera bật.
 * - Trễ: mẫu từ lúc panel phát khung cursor (frameAtMs, sau suy luận)
 *   tới lúc viewport ghi xong tay ảo/vật trong khung render. Không gồm
 *   thời gian phơi sáng/truyền của camera — ghi rõ khi báo cáo.
 * - Jitter giữ yên (Ngày 2, sửa P1 kiểm định 21/12): RMS nhiễu vị trí
 *   của điểm tay ĐÃ LỌC ước lượng bằng hiệu bậc hai
 *   |p_t − 2p_{t−1} + p_{t−2}|/√6, CHỈ tích mẫu khi tay gần đứng yên:
 *   tốc độ trung bình trên cửa sổ ~165 ms (6 mẫu) dưới 0,06 m/s.
 *   Di chuyển/gia tốc thật bị cổng tốc độ loại, không bẩn tổng. Chỉ
 *   giữ tổng bình phương + số mẫu (cửa sổ điểm là tạm thời trong RAM,
 *   không xuất/lưu). Khoảng trống > 200 ms hoặc mất dấu/đổi tay cắt
 *   chuỗi, không bắc cầu qua mất dấu.
 * Tỉ lệ mẫu số 0 trả null ("chưa đo"), không hiện 0% bịa.
 */

export const HAND_BASELINE_APPROACH_GAP_MS = 5000;
export const HAND_BASELINE_QUICK_RELEASE_MS = 500;
export const HAND_BASELINE_LATENCY_CAP = 600;

export interface HandBaselineSnapshot {
  /** Thời gian camera bật tích lũy (ms, gồm phiên đang chạy). */
  cameraOnMs: number;
  /** Thời gian thấy ít nhất một tay (ms). */
  handPresentMs: number;
  grabAttempts: number;
  grabSuccess: number;
  grabMiss: number;
  grabSuccessRate: number | null;
  grabApproaches: number;
  grabFirstTrySuccess: number;
  grabFirstTryRate: number | null;
  tapAttempts: number;
  tapHits: number;
  tapMiss: number;
  tapHitRate: number | null;
  dwellAttempts: number;
  dwellHits: number;
  releases: number;
  dockedReleases: number;
  undockedReleases: number;
  quickReleases: number;
  trackingLostReleases: number;
  falseActivationMarked: number;
  falseActivationMarkedPerMin: number | null;
  suspectedFalseActivations: number;
  suspectedFalsePerMin: number | null;
  handLostEpisodes: number;
  handLostMs: number;
  handLostPerMin: number | null;
  latencySamples: number;
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
  latencyMaxMs: number | null;
  /** RMS jitter GIỮ YÊN điểm đã lọc (mm, hiệu bậc hai, cổng tốc độ
   *  cửa sổ); null = chưa đủ mẫu giữ yên. */
  jitterRmsMm: number | null;
  jitterSamples: number;
}

interface HandBaselineState {
  cameraOnMs: number;
  sessionStartMs: number | null;
  handPresentMs: number;
  handSeenSinceMs: number | null;
  handLostSinceMs: number | null;
  handLostMs: number;
  handLostEpisodes: number;
  grabAttempts: number;
  grabSuccess: number;
  grabApproaches: number;
  grabFirstTrySuccess: number;
  lastGrabAttemptMs: number | null;
  approachOpen: boolean;
  approachFirstAttemptDone: boolean;
  lastGrabSuccessMs: number | null;
  tapAttempts: number;
  tapHits: number;
  dwellAttempts: number;
  dwellHits: number;
  releases: number;
  dockedReleases: number;
  quickReleases: number;
  trackingLostReleases: number;
  falseActivationMarked: number;
  latency: number[];
  jitterSumSqM2: number;
  jitterSamples: number;
  jitterPrev1: { x: number; z: number; heightM: number; ms: number } | null;
  jitterPrev2: { x: number; z: number; heightM: number; ms: number } | null;
  /** Cửa sổ tạm thời (tối đa 6 mẫu) để cổng tốc độ giữ yên. */
  jitterWindow: { x: number; z: number; heightM: number; ms: number }[];
}

function freshState(): HandBaselineState {
  return {
    cameraOnMs: 0,
    sessionStartMs: null,
    handPresentMs: 0,
    handSeenSinceMs: null,
    handLostSinceMs: null,
    handLostMs: 0,
    handLostEpisodes: 0,
    grabAttempts: 0,
    grabSuccess: 0,
    grabApproaches: 0,
    grabFirstTrySuccess: 0,
    lastGrabAttemptMs: null,
    approachOpen: false,
    approachFirstAttemptDone: false,
    lastGrabSuccessMs: null,
    tapAttempts: 0,
    tapHits: 0,
    dwellAttempts: 0,
    dwellHits: 0,
    releases: 0,
    dockedReleases: 0,
    quickReleases: 0,
    trackingLostReleases: 0,
    falseActivationMarked: 0,
    latency: [],
    jitterSumSqM2: 0,
    jitterSamples: 0,
    jitterPrev1: null,
    jitterPrev2: null,
    jitterWindow: [],
  };
}

function resetJitterChain(): void {
  state.jitterPrev1 = null;
  state.jitterPrev2 = null;
  state.jitterWindow = [];
}

let state = freshState();

export function resetHandBaseline(): void {
  const sessionStartMs = state.sessionStartMs;
  const handSeenSinceMs = state.handSeenSinceMs;
  state = freshState();
  // Reset giữa phiên đo: giữ mốc phiên/tay đang thấy để thời gian tiếp
  // tục cộng từ lúc reset, không mất phiên đang chạy.
  state.sessionStartMs = sessionStartMs === null ? null : performance.now();
  state.handSeenSinceMs = handSeenSinceMs === null ? null : performance.now();
}

export function startHandBaselineSession(nowMs: number): void {
  if (state.sessionStartMs === null) state.sessionStartMs = nowMs;
}

export function stopHandBaselineSession(nowMs: number): void {
  if (state.sessionStartMs !== null) {
    state.cameraOnMs += Math.max(0, nowMs - state.sessionStartMs);
    state.sessionStartMs = null;
  }
  if (state.handSeenSinceMs !== null) {
    state.handPresentMs += Math.max(0, nowMs - state.handSeenSinceMs);
    state.handSeenSinceMs = null;
  }
  if (state.handLostSinceMs !== null) {
    state.handLostMs += Math.max(0, nowMs - state.handLostSinceMs);
    state.handLostSinceMs = null;
  }
}

/** Chuyển trạng thái thấy/không thấy tay (chỉ gọi khi đổi trạng thái). */
export function recordHandBaselineSeen(seen: boolean, nowMs: number): void {
  // Mất dấu hoặc thấy lại (có thể là tay/người khác): cắt chuỗi jitter,
  // không để mẫu nhảy vị trí lọt vào tổng giữ yên.
  resetJitterChain();
  if (seen) {
    if (state.handSeenSinceMs === null) state.handSeenSinceMs = nowMs;
    if (state.handLostSinceMs !== null) {
      state.handLostMs += Math.max(0, nowMs - state.handLostSinceMs);
      state.handLostSinceMs = null;
    }
  } else if (state.handSeenSinceMs !== null) {
    state.handPresentMs += Math.max(0, nowMs - state.handSeenSinceMs);
    state.handSeenSinceMs = null;
    if (state.sessionStartMs !== null) {
      state.handLostEpisodes += 1;
      state.handLostSinceMs = nowMs;
    }
  }
}

export function recordHandBaselineGrab(success: boolean, nowMs: number): void {
  const newApproach =
    !state.approachOpen ||
    state.lastGrabAttemptMs === null ||
    nowMs - state.lastGrabAttemptMs > HAND_BASELINE_APPROACH_GAP_MS;
  if (newApproach) {
    state.grabApproaches += 1;
    state.approachOpen = true;
    state.approachFirstAttemptDone = false;
  }
  state.grabAttempts += 1;
  state.lastGrabAttemptMs = nowMs;
  if (success) {
    state.grabSuccess += 1;
    state.lastGrabSuccessMs = nowMs;
    if (!state.approachFirstAttemptDone) state.grabFirstTrySuccess += 1;
    state.approachOpen = false;
  }
  state.approachFirstAttemptDone = true;
}

export function recordHandBaselineTap(success: boolean): void {
  state.tapAttempts += 1;
  if (success) state.tapHits += 1;
}

/**
 * Bấm nút bằng dwell (chụm giữ trên nút) — đếm riêng, không vào tap.
 * Chỉ được gọi khi dwell hoàn thành phát effect bấm, nên attempts và
 * hits cùng tăng; không suy ra tỉ lệ trúng dwell từ hai số này.
 */
export function recordHandBaselineDwellPress(): void {
  state.dwellAttempts += 1;
  state.dwellHits += 1;
}

export function recordHandBaselineRelease(
  kind: 'release' | 'place' | 'tracking-lost',
  docked: boolean,
  nowMs: number,
): void {
  state.releases += 1;
  if (docked) state.dockedReleases += 1;
  if (kind === 'tracking-lost') state.trackingLostReleases += 1;
  if (
    state.lastGrabSuccessMs !== null &&
    nowMs - state.lastGrabSuccessMs < HAND_BASELINE_QUICK_RELEASE_MS
  ) {
    state.quickReleases += 1;
  }
  state.lastGrabSuccessMs = null;
}

/** Người quan sát tự đánh dấu một kích hoạt oan nhìn thấy thật. */
export function recordHandBaselineFalseActivationMark(): void {
  state.falseActivationMarked += 1;
}

export function recordHandBaselineLatency(ms: number): void {
  if (!Number.isFinite(ms) || ms < 0) return;
  state.latency.push(ms);
  if (state.latency.length > HAND_BASELINE_LATENCY_CAP) state.latency.shift();
}

export const HAND_BASELINE_JITTER_MAX_GAP_MS = 200;
/** Cổng giữ yên: tốc độ trung bình cửa sổ dưới mức này mới tích mẫu. */
export const HAND_BASELINE_JITTER_STILL_MAX_SPEED_MPS = 0.06;
/** Cửa sổ cổng tốc độ: đủ 6 mẫu (~165 ms ở 30 khung/giây) mới xét. */
export const HAND_BASELINE_JITTER_WINDOW_SAMPLES = 6;

/**
 * Mẫu điểm tay chính ĐÃ LỌC mỗi khung suy luận (panel gọi). Chỉ tích
 * tổng bình phương hiệu bậc hai khi tay GIỮ YÊN theo cổng tốc độ cửa
 * sổ — di chuyển/gia tốc không vào tổng. Chuỗi đứt khi khoảng trống
 * > 200 ms, đồng hồ không tiến, hoặc mất dấu (recordHandBaselineSeen).
 */
export function recordHandBaselinePointSample(
  point: { x: number; z: number; heightM: number },
  nowMs: number,
): void {
  if (
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.z) ||
    !Number.isFinite(point.heightM) ||
    !Number.isFinite(nowMs)
  ) {
    resetJitterChain();
    return;
  }
  const cur = { x: point.x, z: point.z, heightM: point.heightM, ms: nowMs };
  const p1 = state.jitterPrev1;
  const p2 = state.jitterPrev2;
  const chainOk =
    p1 !== null &&
    p2 !== null &&
    cur.ms > p1.ms &&
    p1.ms > p2.ms &&
    cur.ms - p1.ms <= HAND_BASELINE_JITTER_MAX_GAP_MS &&
    p1.ms - p2.ms <= HAND_BASELINE_JITTER_MAX_GAP_MS;
  if (!chainOk && p1 !== null && cur.ms - p1.ms > HAND_BASELINE_JITTER_MAX_GAP_MS) {
    // Khoảng trống dài: cửa sổ cũ không còn ý nghĩa giữ yên.
    state.jitterWindow = [];
  }
  state.jitterWindow.push(cur);
  if (state.jitterWindow.length > HAND_BASELINE_JITTER_WINDOW_SAMPLES) {
    state.jitterWindow.shift();
  }
  const oldest = state.jitterWindow[0];
  const windowSpanMs = cur.ms - oldest.ms;
  const windowSpeedMps =
    windowSpanMs > 0
      ? Math.hypot(cur.x - oldest.x, cur.z - oldest.z, cur.heightM - oldest.heightM) /
        (windowSpanMs / 1000)
      : Number.POSITIVE_INFINITY;
  const still =
    state.jitterWindow.length >= HAND_BASELINE_JITTER_WINDOW_SAMPLES &&
    windowSpeedMps < HAND_BASELINE_JITTER_STILL_MAX_SPEED_MPS;
  if (chainOk && still) {
    const dx = cur.x - 2 * p1.x + p2.x;
    const dz = cur.z - 2 * p1.z + p2.z;
    const dh = cur.heightM - 2 * p1.heightM + p2.heightM;
    state.jitterSumSqM2 += (dx * dx + dz * dz + dh * dh) / 6;
    state.jitterSamples += 1;
  }
  state.jitterPrev2 = p1;
  state.jitterPrev1 = cur;
}

function rate(numerator: number, denominator: number): number | null {
  return denominator > 0 ? numerator / denominator : null;
}

function perMinute(count: number, cameraOnMs: number): number | null {
  return cameraOnMs > 0 ? count / (cameraOnMs / 60000) : null;
}

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

export function handBaselineSnapshot(nowMs: number): HandBaselineSnapshot {
  const cameraOnMs =
    state.cameraOnMs +
    (state.sessionStartMs === null ? 0 : Math.max(0, nowMs - state.sessionStartMs));
  const handPresentMs =
    state.handPresentMs +
    (state.handSeenSinceMs === null ? 0 : Math.max(0, nowMs - state.handSeenSinceMs));
  const handLostMs =
    state.handLostMs +
    (state.handLostSinceMs === null ? 0 : Math.max(0, nowMs - state.handLostSinceMs));
  const grabMiss = state.grabAttempts - state.grabSuccess;
  const tapMiss = state.tapAttempts - state.tapHits;
  const suspected = grabMiss + tapMiss + state.quickReleases;
  const sorted = [...state.latency].sort((a, b) => a - b);
  return {
    cameraOnMs: Math.round(cameraOnMs),
    handPresentMs: Math.round(handPresentMs),
    grabAttempts: state.grabAttempts,
    grabSuccess: state.grabSuccess,
    grabMiss,
    grabSuccessRate: rate(state.grabSuccess, state.grabAttempts),
    grabApproaches: state.grabApproaches,
    grabFirstTrySuccess: state.grabFirstTrySuccess,
    grabFirstTryRate: rate(state.grabFirstTrySuccess, state.grabApproaches),
    tapAttempts: state.tapAttempts,
    tapHits: state.tapHits,
    tapMiss,
    tapHitRate: rate(state.tapHits, state.tapAttempts),
    dwellAttempts: state.dwellAttempts,
    dwellHits: state.dwellHits,
    releases: state.releases,
    dockedReleases: state.dockedReleases,
    undockedReleases: state.releases - state.dockedReleases,
    quickReleases: state.quickReleases,
    trackingLostReleases: state.trackingLostReleases,
    falseActivationMarked: state.falseActivationMarked,
    falseActivationMarkedPerMin: perMinute(state.falseActivationMarked, cameraOnMs),
    suspectedFalseActivations: suspected,
    suspectedFalsePerMin: perMinute(suspected, cameraOnMs),
    handLostEpisodes: state.handLostEpisodes,
    handLostMs: Math.round(handLostMs),
    handLostPerMin: perMinute(state.handLostEpisodes, cameraOnMs),
    latencySamples: sorted.length,
    latencyP50Ms: percentile(sorted, 50),
    latencyP95Ms: percentile(sorted, 95),
    latencyMaxMs: sorted.length > 0 ? sorted[sorted.length - 1] : null,
    jitterRmsMm:
      state.jitterSamples > 0
        ? Math.sqrt(state.jitterSumSqM2 / state.jitterSamples) * 1000
        : null,
    jitterSamples: state.jitterSamples,
  };
}

/** JSON xuất cho checklist thử tay — kèm định nghĩa để số không bị đọc sai. */
export function handBaselineExportJson(nowMs: number): string {
  return JSON.stringify(
    {
      kind: 'openlab-hand-baseline',
      exportedAt: new Date().toISOString(),
      note: 'Chi so tong hop tai may; khong landmark/frame/dinh danh. Tre = panel phat khung -> viewport ghi vat, khong gom phoi sang/truyen camera. Tap chi tinh tap that (tapHitRate); dwell dem rieng dwellAttempts/dwellHits, khong tron vao tap va khong phai ti le trung. Nghi nham = cam hut + tap hut + buong nhanh <500ms (chi so phu). Jitter = RMS hieu bac hai diem da loc (mm) CHI khi giu yen (cong toc do cua so ~165ms < 0,06 m/s); di chuyen/gia toc bi loai, mat dau cat chuoi.',
      snapshot: handBaselineSnapshot(nowMs),
    },
    null,
    2,
  );
}

export function handBaselineExportCsv(nowMs: number): string {
  const snap = handBaselineSnapshot(nowMs);
  const rows = Object.entries(snap).map(
    ([key, value]) => `${key},${value === null ? '' : value}`,
  );
  return ['metric,value', ...rows].join('\n');
}
