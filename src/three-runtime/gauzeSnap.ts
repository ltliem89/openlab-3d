/**
 * Vòng 14 (2) — Snap "đặt lên lưới tản nhiệt" (on-gauze).
 * Pure — tách khỏi LabViewport3D để test được trong tsx (evaluateLabDockingTarget
 * nằm trong component nên không test trực tiếp được).
 *
 * Nguồn số: buildTripodWithGauze (ProceduralLabModels.ts): mặt lưới gauze
 * centre y 0.091 + dày 0.0025 → mặt trên 0.09225; mặt gốm (ceramic centre)
 * cao nhất 0.0931 (centre 0.0915 + 0.0032/2). Cốc đặt trên mặt gốm → đáy
 * y ≈ 0.093. Nằm trong dung sai detector Vòng 13 [0.085, 0.100] nên không
 * cần sửa detector.
 * Ngưỡng XZ 0.05 m = ngưỡng của detector stack Vòng 13, chặt hơn ngưỡng
 * inside-vessel 0.105 m.
 * Chỉ BKR-0001 (beaker-250) + FLK-0001 (erlenmeyer-flask) được snap (Vòng 14);
 * Vòng 23 (Q5B, người dùng chọn): mở rộng thêm đĩa sứ (porcelain-dish,
 * Ø95 mm vừa mặt lưới 96×96 mm; logic đốt của bát — gần đèn đang cháy,
 * dy ∈ [-0,05, 0,35] — vẫn đúng khi bát ở trên lưới, dy = 0,093) và ống
 * đong (graduated-cylinder, chân đế lục giác rộng 65 mm vừa mặt lưới).
 * Kit DST (distillation-flask) KHÔNG snap: builder của nó đã gọi
 * buildTripodWithGauze — cả bộ đã là kiềng + lưới + đèn + bình cầu trong
 * một asset; đặt cả bộ lên một lưới GRD khác là chồng hai kiềng và chân
 * kiềng sẽ lơ lửng 9,3 cm trên bàn. Bình tràn (overflow-can) không snap.
 * KHÔNG có cơ chế "cốc đi theo lưới" (quyết định giữ nguyên qua Vòng 23,
 * Q1B/Q2B/Q3A/Q4B của người dùng): khi GRD dời/xoá/lên kệ thì reconcile
 * hạ cốc về y=0 + clear attachment (invalidateGauzeAttachments).
 * Vòng 23 (Q6B): chuyển động mềm — vị trí logic là đích ngay từ đầu
 * (guard đọc vị trí logic nên đánh giá đúng ngay), còn vị trí hiển thị
 * được vòng lặp render đưa về đích bằng MathUtils.damp (λ=14, ~95% trong
 * ~215 ms); riêng lúc thả chuột lên lưới, handler thả KHÔNG set trực
 * tiếp obj.position (xem LabViewport3D, khối drop) để khỏi nhảy tức thì.
 * Vòng 25 — Chỗ đáp trống khi rơi khỏi lưới: cốc rơi thẳng đứng tại XZ cũ
 * có thể đáp CHỒNG LÊN đèn cồn (đèn thường ở đúng dưới tâm lưới trong
 * setup WF-11). invalidateGauzeAttachments giờ tìm chỗ trống gần nhất trên
 * bàn (findFreeBenchLanding: vòng tròn bước 1 cm, tối đa 30 cm, trong giới
 * hạn bàn qua clampToBench, không chồng lên bất kỳ vật nào, đường đi không
 * cắt qua ngọn lửa đang cháy khác) và commit đó làm vị trí logic đích; vật
 * con gắn trong/vào vật rơi (nhiệt kế 'inside-vessel') dời cùng delta XZ.
 * Không tìm được chỗ trống trong 30 cm → giữ hành vi cũ (rơi thẳng đứng).
 * Vị trí logic vẫn là đích ngay từ đầu nên guard đọc đúng ngay; hoạt ảnh
 * mềm (damp λ=14, Vòng 23 Q6B) không đổi.
 */
import type { SceneInstance } from '../domain/types';
import { clampToBench } from './benchMath';
import type { BenchHalfExtentM } from './benchMath';

/** Mặt trên lưới tản nhiệt (m), tính từ mặt bàn. */
export const GAUZE_SURFACE_Y_M = 0.093;
/** Ngưỡng XZ để snap lên lưới (m). */
export const GAUZE_SNAP_XZ_THRESHOLD_M = 0.05;
/** Archetype được phép đặt lên lưới (Vòng 14: BKR + FLK; Vòng 23 Q5B: thêm đĩa sứ + ống đong; DST kit KHÔNG snap — đã có lưới tích hợp). */
export const GAUZE_SNAP_VESSEL_ARCHETYPES: readonly string[] = [
  'beaker-250',
  'erlenmeyer-flask',
  'porcelain-dish',
  'graduated-cylinder',
];

export interface GauzeSnapInput {
  draggedArchetype: string;
  draggedPosM: [number, number, number];
  gauzeArchetype: string;
  gauzePosM: [number, number, number];
  gauzeVisible: boolean;
  gauzeAttachmentSlot?: string | null;
}

export interface GauzeSnapTarget {
  pos: [number, number, number];
  slot: 'on-gauze';
  /** Vị trí vòng snap hiển thị trên mặt lưới (cùng y với pos). */
  snapRingPos: [number, number, number];
}

/**
 * Trả về điểm snap khi vật đang kéo nằm trong ngưỡng XZ của lưới, ngược
 * lại null (rơi về bench fallback như cũ).
 */
export function computeGauzeSnapTarget(input: GauzeSnapInput): GauzeSnapTarget | null {
  if (input.gauzeArchetype !== 'wire-gauze') return null;
  if (!input.gauzeVisible) return null;
  if (input.gauzeAttachmentSlot === 'shelf') return null;
  if (!GAUZE_SNAP_VESSEL_ARCHETYPES.includes(input.draggedArchetype)) return null;
  const dx = input.draggedPosM[0] - input.gauzePosM[0];
  const dz = input.draggedPosM[2] - input.gauzePosM[2];
  if (Math.hypot(dx, dz) >= GAUZE_SNAP_XZ_THRESHOLD_M) return null;
  const pos: [number, number, number] = [
    input.gauzePosM[0],
    GAUZE_SURFACE_Y_M,
    input.gauzePosM[2],
  ];
  return { pos, slot: 'on-gauze', snapRingPos: pos };
}

// =========================================================================
// Vòng 25 — Tìm chỗ đáp trống trên bàn khi vật rơi khỏi lưới.
// =========================================================================

/** Khe hở tối thiểu giữa các vật khi đáp xuống bàn (m) — 5 mm. */
export const GAUZE_DROP_CLEARANCE_M = 0.005;
/** Bước tìm kiếm theo vòng tròn (m) — 1 cm. */
export const GAUZE_DROP_SEARCH_STEP_M = 0.01;
/** Bán kính tìm kiếm tối đa (m) — 30 cm; quá thì giữ hành vi cũ (rơi thẳng). */
export const GAUZE_DROP_MAX_RADIUS_M = 0.3;
/** Nửa kích thước mặc định khi không biết bbox (m) — 5 cm, bảo thủ. */
export const GAUZE_DROP_DEFAULT_HALF_M = 0.05;

/**
 * Trả về nửa kích thước chân đế (đã xoay) của một instance, hoặc undefined
 * khi không biết. App truyền resolver đọc từ catalog boundingBoxM
 * (mockCatalog.ts) + rotatedHalfExtentM; script kiểm truyền bảng fixture
 * với đúng số trong catalog. Không có resolver → invalidateGauzeAttachments
 * giữ hành vi cũ (rơi thẳng đứng) để không đoán mò kích thước.
 */
export type ResolveFootprint = (
  inst: SceneInstance,
) => BenchHalfExtentM | undefined;

export interface BenchObstacleM {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  /**
   * Đèn đang cháy — đường đi từ điểm rơi tới điểm đáp không được cắt qua
   * ngọn lửa của đèn này (quyết định Q4B Vòng 23). Đèn ngay dưới điểm rơi
   * được miễn: cốc đang ở ngay trên ngọn lửa đó và bắt buộc phải trượt ra.
   */
  burningLamp?: boolean;
}

export interface FreeBenchLandingInput {
  /** Điểm rơi thẳng đứng (XZ cũ của vật). */
  originXZ: readonly [number, number];
  /** Nửa kích thước chân đế của vật đang rơi. */
  falling: BenchHalfExtentM;
  /** Các vật khác trên bàn (vị trí hiện tại của chúng). */
  obstacles: readonly BenchObstacleM[];
  stepM?: number;
  maxRadiusM?: number;
  clearanceM?: number;
}

/** Hai hình chữ nhật trục song song có giao nhau (kể cả khe hở) không? */
function rectsOverlap(
  ax: number,
  az: number,
  ahx: number,
  ahz: number,
  bx: number,
  bz: number,
  bhx: number,
  bhz: number,
  clearanceM: number,
): boolean {
  return (
    Math.abs(ax - bx) < ahx + bhx + clearanceM &&
    Math.abs(az - bz) < ahz + bhz + clearanceM
  );
}

/** Đoạn thẳng (a→b) có đi vào hình chữ nhật [minX..maxX]×[minZ..maxZ] không? (Liang–Barsky.) */
function segmentIntersectsRect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;
  if (Math.abs(dx) < 1e-12) {
    if (ax < minX || ax > maxX) return false;
  } else {
    let ta = (minX - ax) / dx;
    let tb = (maxX - ax) / dx;
    if (ta > tb) {
      const t = ta;
      ta = tb;
      tb = t;
    }
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  if (Math.abs(dz) < 1e-12) {
    if (az < minZ || az > maxZ) return false;
  } else {
    let ta = (minZ - az) / dz;
    let tb = (maxZ - az) / dz;
    if (ta > tb) {
      const t = ta;
      ta = tb;
      tb = t;
    }
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

/**
 * Tìm chỗ đáp trống gần nhất trên bàn cho vật đang rơi khỏi lưới.
 * - Điểm gốc (rơi thẳng đứng) còn trống → trả về đúng điểm gốc (giữ nguyên
 *   hành vi Vòng 14/23, chỉ kẹp vào bàn theo chân đế).
 * - Ngược lại tìm dần ra ngoài theo vòng tròn (8 hướng/vòng, bước 1 cm,
 *   tối đa 30 cm): ứng viên phải kẹp trong bàn (clampToBench theo chân đế
 *   vật rơi), không chồng lên bất kỳ vật cản nào (khe hở 5 mm), và đường
 *   đi từ điểm gốc tới ứng viên không cắt qua ngọn lửa đang cháy khác.
 * - Không tìm được → null; caller giữ hành vi cũ (rơi thẳng đứng) và ghi
 *   rõ — không lặp vô hạn, không đẩy vật đi xa khỏi chỗ làm việc.
 * Pure — test được trực tiếp bằng tsx, không chạm DOM/three.
 */
export function findFreeBenchLanding(
  input: FreeBenchLandingInput,
): [number, number] | null {
  const stepM = input.stepM ?? GAUZE_DROP_SEARCH_STEP_M;
  const maxRadiusM = input.maxRadiusM ?? GAUZE_DROP_MAX_RADIUS_M;
  const clearanceM = input.clearanceM ?? GAUZE_DROP_CLEARANCE_M;
  const [ox, oz] = input.originXZ;
  const falling = input.falling;
  const obstacles = input.obstacles;
  const isFree = (cx: number, cz: number): boolean =>
    obstacles.every(
      (o) =>
        !rectsOverlap(
          cx,
          cz,
          falling.halfX,
          falling.halfZ,
          o.x,
          o.z,
          o.halfX,
          o.halfZ,
          clearanceM,
        ),
    );
  const isPathClear = (cx: number, cz: number): boolean => {
    for (const o of obstacles) {
      if (!o.burningLamp) continue;
      // Vùng lửa mở rộng = footprint đèn + footprint vật rơi + khe hở:
      // tâm vật mà đi vào vùng này thì đáy vật quét qua ngọn lửa.
      const minX = o.x - o.halfX - falling.halfX - clearanceM;
      const maxX = o.x + o.halfX + falling.halfX + clearanceM;
      const minZ = o.z - o.halfZ - falling.halfZ - clearanceM;
      const maxZ = o.z + o.halfZ + falling.halfZ + clearanceM;
      // Gốc đã nằm trong vùng lửa của đèn này → đèn ngay dưới điểm rơi,
      // cốc bắt buộc phải trượt ra (không tính là "đi qua lửa").
      if (ox >= minX && ox <= maxX && oz >= minZ && oz <= maxZ) continue;
      if (segmentIntersectsRect(ox, oz, cx, cz, minX, maxX, minZ, maxZ)) {
        return false;
      }
    }
    return true;
  };
  const [clampedOX, clampedOZ] = clampToBench({
    positionM: [ox, 0, oz],
    halfExtentM: falling,
  });
  if (isFree(clampedOX, clampedOZ)) return [clampedOX, clampedOZ];
  const rings = Math.max(1, Math.round(maxRadiusM / stepM));
  for (let ring = 1; ring <= rings; ring++) {
    const r = ring * stepM;
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const [cx, cz] = clampToBench({
        positionM: [ox + r * Math.cos(ang), 0, oz + r * Math.sin(ang)],
        halfExtentM: falling,
      });
      if (!isFree(cx, cz)) continue;
      if (!isPathClear(cx, cz)) continue;
      return [cx, cz];
    }
  }
  return null;
}

// =========================================================================
// Vòng 73 (D-4) — Phán quyết làn photogate: dải X trống liên tục dài nhất
// trong 1 dải Z rộng 0,15 m, khe hở 0,02 m quanh footprint vật khác.
// Dải phán quyết: ≥ 1,00 m 'lane' / 0,80–1,00 'narrow' / < 0,80 'none'.
// Vật đang cầm không tính là vật cản (P2-06 — nó sẽ đáp vào làn).
// =========================================================================

export interface BenchLaneVerdict {
  longestM: number;
  laneZM: number;
  laneXRangeM: [number, number];
  verdict: 'lane' | 'narrow' | 'none';
}

let lastBenchLaneVerdict: BenchLaneVerdict | null = null;

export function getLastBenchLaneVerdict(): BenchLaneVerdict | null {
  return lastBenchLaneVerdict;
}

export function benchFreeLanes(
  instances: SceneInstance[],
  resolveFootprint: ResolveFootprint | undefined,
  resolveArchetype: (inst: SceneInstance) => string | undefined,
  opts: { lengthM?: number; widthM?: number; heldInstanceId?: string | null } = {},
): BenchLaneVerdict {
  const widthM = opts.widthM ?? 0.15;
  const lengthM = opts.lengthM ?? 1.0;
  const none: BenchLaneVerdict = { longestM: 0, laneZM: 0, laneXRangeM: [0, 0], verdict: 'none' };
  if (!resolveFootprint) {
    lastBenchLaneVerdict = none;
    return none;
  }
  const heldId = opts.heldInstanceId ?? null;
  const obstacles: BenchObstacleM[] = [];
  for (const other of instances) {
    if (!other.visible) continue;
    if (other.instanceState.attachmentSlot === 'shelf') continue;
    if (heldId && (other.instanceId === heldId || other.instanceState.attachedToInstanceId === heldId)) continue;
    const fp = footprintOf(other, resolveFootprint);
    obstacles.push({
      x: other.transform.positionM[0],
      z: other.transform.positionM[2],
      halfX: fp.halfX,
      halfZ: fp.halfZ,
    });
  }
  void resolveArchetype;
  const X_MIN = -1.15;
  const X_MAX = 1.15;
  let best: BenchLaneVerdict = none;
  for (let zi = 0; zi <= 14; zi++) {
    const z = -0.35 + zi * 0.05;
    const blocked: Array<[number, number]> = [];
    for (const o of obstacles) {
      if (Math.abs(o.z - z) >= o.halfZ + widthM / 2 + 0.02) continue;
      blocked.push([
        Math.max(X_MIN, o.x - o.halfX - 0.02),
        Math.min(X_MAX, o.x + o.halfX + 0.02),
      ]);
    }
    blocked.sort((a, b) => a[0] - b[0]);
    let cursor = X_MIN;
    for (const [b0, b1] of blocked) {
      if (b0 > cursor && b0 - cursor > best.longestM) {
        best = { longestM: b0 - cursor, laneZM: z, laneXRangeM: [cursor, b0], verdict: 'none' };
      }
      cursor = Math.max(cursor, b1);
    }
    if (X_MAX > cursor && X_MAX - cursor > best.longestM) {
      best = { longestM: X_MAX - cursor, laneZM: z, laneXRangeM: [cursor, X_MAX], verdict: 'none' };
    }
  }
  best.verdict = best.longestM >= lengthM ? 'lane' : best.longestM >= lengthM - 0.2 ? 'narrow' : 'none';
  lastBenchLaneVerdict = best;
  return best;
}

function footprintOf(
  inst: SceneInstance,
  resolveFootprint: ResolveFootprint,
): BenchHalfExtentM {
  const fp = resolveFootprint(inst);
  if (
    fp &&
    Number.isFinite(fp.halfX) &&
    Number.isFinite(fp.halfZ) &&
    fp.halfX >= 0 &&
    fp.halfZ >= 0
  ) {
    return fp;
  }
  return {
    halfX: GAUZE_DROP_DEFAULT_HALF_M,
    halfZ: GAUZE_DROP_DEFAULT_HALF_M,
  };
}

/**
 * Thu thập các vật cản trên bàn cho vật đang rơi (mảng đã cập nhật dần —
 * vật rơi trước đã ở vị trí đáp mới). Bỏ qua: chính vật đang rơi, vật ẩn,
 * vật trên kệ (không ở trên bàn). Vật trên lưới khác vẫn tính (chân kiềng
 * của lưới đó chiếm chỗ trên bàn).
 */
function collectBenchObstacles(
  instances: SceneInstance[],
  selfIdx: number,
  resolveArchetype: (inst: SceneInstance) => string | undefined,
  resolveFootprint: ResolveFootprint,
): BenchObstacleM[] {
  const selfId = instances[selfIdx].instanceId;
  const obstacles: BenchObstacleM[] = [];
  for (let i = 0; i < instances.length; i++) {
    if (i === selfIdx) continue;
    const other = instances[i];
    if (!other.visible) continue;
    if (other.instanceState.attachmentSlot === 'shelf') continue;
    // Vật con gắn vào chính vật đang rơi (nhiệt kế trong cốc…) đi cùng vật
    // rơi — không phải vật cản (nó ở đúng XZ gốc; tính nó thì điểm gốc
    // không bao giờ còn trống).
    if (other.instanceState.attachedToInstanceId === selfId) continue;
    const fp = footprintOf(other, resolveFootprint);
    const arch = resolveArchetype(other);
    const burning =
      arch === 'alcohol-burner' &&
      (other.instanceState.isFlameLit === true ||
        other.instanceState.isHeating === true);
    obstacles.push({
      x: other.transform.positionM[0],
      z: other.transform.positionM[2],
      halfX: fp.halfX,
      halfZ: fp.halfZ,
      burningLamp: burning,
    });
  }
  return obstacles;
}

/**
 * Vòng 29 (R10) — Chỗ đáp cho vật thả bằng tay: tái dùng đúng luật Vòng 25
 * (findFreeBenchLanding: vòng tròn 8 hướng, bước 1 cm, tối đa 30 cm, kẹp
 * trong bàn qua clampToBench, không chồng lên bất kỳ vật nào theo hình chữ
 * nhật trục song song + khe hở 5 mm, đường đi không cắt qua ngọn lửa đang
 * cháy khác; đèn ngay dưới điểm rơi được miễn). Vật cản thu từ instances
 * hiện tại (bỏ qua chính vật đang rơi, vật ẩn, vật trên kệ, vật con gắn
 * vào chính vật đang rơi — cùng collectBenchObstacles của đường rơi lưới).
 * Trả về [x, z] chỗ đáp (điểm gốc đã kẹp trong bàn khi còn trống) hoặc
 * null khi giữ hành vi cũ: không tìm thấy vật, không có resolver chân đế,
 * hoặc không còn chỗ trống trong 30 cm. Không đổi luật Vòng 25 — chỉ là
 * điểm nối mới cho đường rơi tay (stepHandDrop, handSession.ts).
 * Pure — test được trực tiếp bằng tsx.
 */
export function resolveHandDropLanding(
  instances: SceneInstance[],
  fallingInstanceId: string,
  originXZ: readonly [number, number],
  resolveArchetype: (inst: SceneInstance) => string | undefined,
  resolveFootprint?: ResolveFootprint,
): [number, number] | null {
  if (!resolveFootprint) return null;
  const idx = instances.findIndex((i) => i.instanceId === fallingInstanceId);
  if (idx < 0) return null;
  const landing = findFreeBenchLanding({
    originXZ,
    falling: footprintOf(instances[idx], resolveFootprint),
    obstacles: collectBenchObstacles(
      instances,
      idx,
      resolveArchetype,
      resolveFootprint,
    ),
  });
  // Vòng 75: tâm máng photogate kẹp X ∈ [−0,60, +0,60] m (cùng luật
  // chuột ở evaluateLabDockingTarget).
  if (landing && resolveArchetype(instances[idx]) === 'inclined-track') {
    return [Math.max(-0.6, Math.min(0.6, landing[0])), landing[1]];
  }
  return landing;
}

/**
 * Vòng 31 (A1) — Verdict lưới cho đường thả tay: tái dùng đúng luật snap
 * Vòng 14/23 (computeGauzeSnapTarget) với điểm đáp dự đoán = điểm buông +
 * độ trôi quán tính (cùng điểm gốc R10 dùng — nhất quán). Tìm lưới GRD
 * đầu tiên còn trên bàn (visible, không trên kệ) như đường chuột
 * (LabViewport3D evaluateLabDockingTarget); không có lưới → null. Vật
 * không thuộc GAUZE_SNAP_VESSEL_ARCHETYPES (DST kit, vật mẫu, nhiệt kế…)
 * → null (computeGauzeSnapTarget đã loại). Trả về { pos, targetInstanceId }
 * (pos.y = GAUZE_SURFACE_Y_M = 0,093) hoặc null khi không snap — caller
 * (stepHandDrop, handSession.ts) rơi tiếp theo R10 như cũ. Pure — test được
 * trực tiếp bằng tsx.
 */
export interface HandGauzeDropTarget {
  pos: [number, number, number];
  targetInstanceId: string;
}

export function resolveHandGauzeDrop(
  instances: SceneInstance[],
  fallingInstanceId: string,
  predictedXZ: readonly [number, number],
  resolveArchetype: (inst: SceneInstance) => string | undefined,
): HandGauzeDropTarget | null {
  const idx = instances.findIndex((i) => i.instanceId === fallingInstanceId);
  if (idx < 0) return null;
  const draggedArchetype = resolveArchetype(instances[idx]);
  if (!draggedArchetype) return null;
  const gauze = instances.find(
    (i) =>
      i.visible &&
      i.instanceState.attachmentSlot !== 'shelf' &&
      resolveArchetype(i) === 'wire-gauze',
  );
  if (!gauze) return null;
  const snap = computeGauzeSnapTarget({
    draggedArchetype,
    draggedPosM: [predictedXZ[0], 0, predictedXZ[1]],
    gauzeArchetype: 'wire-gauze',
    gauzePosM: gauze.transform.positionM,
    gauzeVisible: gauze.visible,
    gauzeAttachmentSlot: gauze.instanceState.attachmentSlot,
  });
  if (!snap) return null;
  return { pos: snap.pos, targetInstanceId: gauze.instanceId };
}

/**
 * Hủy gắn 'on-gauze' khi lưới đỡ không còn ở dưới cốc: lưới bị xoá, bị ẩn,
 * lên kệ, hoặc đã dời khỏi vị trí cốc (XZ > ngưỡng).
 * - Vòng 14: cốc hạ về y=0 + slot 'bench' — cấm cốc lơ lửng ở y=0.093 khi
 *   không còn lưới đỡ.
 * - Vòng 25: điểm rơi không còn là XZ cũ một cách mù quáng nữa — nếu
 *   resolveFootprint được truyền, tìm chỗ đáp trống gần nhất trên bàn
 *   (findFreeBenchLanding) để cốc không đáp chồng lên đèn cồn/vật khác;
 *   không có resolver (hoặc không tìm được chỗ trống trong 30 cm) thì giữ
 *   hành vi cũ (rơi thẳng đứng tại XZ cũ). Vật con gắn trong/vào vật rơi
 *   (nhiệt kế 'inside-vessel') dời cùng delta XZ — reconcile đồng bộ vị trí
 *   vật con theo bình cha từ mảng gốc nên không tự kịp trong cùng một lượt.
 * Xử lý tuần tự: vật rơi sau thấy vị trí đáp mới của vật rơi trước (tránh
 * hai vật rơi từ cùng một lưới đáp chồng lên nhau).
 * Pure — App reconcile + handleDeleteInstance dùng chung.
 */
export function invalidateGauzeAttachments(
  instances: SceneInstance[],
  resolveArchetype: (inst: SceneInstance) => string | undefined,
  resolveFootprint?: ResolveFootprint,
): SceneInstance[] {
  // Bước 1 — xác định vật nào mất giá đỡ, đọc từ mảng GỐC (như Vòng 14).
  const unsupported = instances.map((inst) => {
    if (inst.instanceState.attachmentSlot !== 'on-gauze') return false;
    const gauzeId = inst.instanceState.attachedToInstanceId;
    const gauze = gauzeId
      ? instances.find((i) => i.instanceId === gauzeId)
      : undefined;
    const stillSupported =
      gauze !== undefined &&
      gauze.visible &&
      gauze.instanceState.attachmentSlot !== 'shelf' &&
      resolveArchetype(gauze) === 'wire-gauze' &&
      Math.hypot(
        inst.transform.positionM[0] - gauze.transform.positionM[0],
        inst.transform.positionM[2] - gauze.transform.positionM[2],
      ) < GAUZE_SNAP_XZ_THRESHOLD_M;
    return !stillSupported;
  });
  // Bước 2 — hạ từng vật mất giá đỡ (tuần tự, xem trên).
  const result: SceneInstance[] = [...instances];
  for (let idx = 0; idx < result.length; idx++) {
    if (!unsupported[idx]) continue;
    const inst = result[idx];
    const originX = inst.transform.positionM[0];
    const originZ = inst.transform.positionM[2];
    let landingX = originX;
    let landingZ = originZ;
    if (resolveFootprint) {
      const landing = findFreeBenchLanding({
        originXZ: [originX, originZ],
        falling: footprintOf(inst, resolveFootprint),
        obstacles: collectBenchObstacles(
          result,
          idx,
          resolveArchetype,
          resolveFootprint,
        ),
      });
      if (landing) {
        landingX = landing[0];
        landingZ = landing[1];
      }
      // landing null = không tìm được chỗ trống trong 30 cm → giữ hành vi
      // cũ (rơi thẳng đứng tại XZ cũ), xem findFreeBenchLanding.
    }
    const dx = landingX - originX;
    const dz = landingZ - originZ;
    result[idx] = {
      ...inst,
      transform: {
        ...inst.transform,
        positionM: [landingX, 0, landingZ] as [number, number, number],
      },
      instanceState: {
        ...inst.instanceState,
        attachedToInstanceId: null,
        attachmentSlot: 'bench',
      },
    };
    // Vật con gắn vào vật vừa rơi dời cùng delta XZ (xem trên).
    if (dx !== 0 || dz !== 0) {
      for (let j = 0; j < result.length; j++) {
        if (j === idx) continue;
        const child = result[j];
        if (child.instanceState.attachedToInstanceId !== inst.instanceId) {
          continue;
        }
        if (unsupported[j]) continue; // vật con cũng đang rơi → tự tìm chỗ đáp riêng
        result[j] = {
          ...child,
          transform: {
            ...child.transform,
            positionM: [
              child.transform.positionM[0] + dx,
              child.transform.positionM[1],
              child.transform.positionM[2] + dz,
            ] as [number, number, number],
          },
        };
      }
    }
  }
  return result;
}
