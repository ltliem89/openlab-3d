/**
 * Vòng 9 (1) — Toán clamp bàn (pure, không import React/three, không chạm DOM).
 *
 * Một nguồn sự thật duy nhất cho kích thước bàn:
 * - Bàn render thật: 2,4 × 0,975 m (DEFAULT_LAB_ROOM_CONFIG.bench trong
 *   LabEnvironmentEngine.ts: widthM 2.4, depthM 0.975, topY = BENCH_SURFACE_Y
 *   = 0.82). Nửa bàn: X ±1,20 m, Z ±0,4875 m.
 * - Metadata môi trường cũ (mockCatalog.ts) từng ghi 1,4 × 0,75 m — mâu thuẫn
 *   với mesh/config; Vòng 9 xóa trường benchDimensionsM khỏi LabEnvironment
 *   và để AssetExplorerPanel đọc trực tiếp từ DEFAULT_LAB_ROOM_CONFIG.
 * - Các hằng số dưới đây được kiểm tra đồng bộ với DEFAULT_LAB_ROOM_CONFIG
 *   bằng script verify-vong9-bench-clamp.ts (không import LabEnvironmentEngine
 *   ở đây để file này giữ thuần và test được bằng tsx không cần three).
 *
 * Lỗi thật Vòng 9 sửa: clamp cũ chỉ kẹp TÂM vật (±1,15 / ±0,435) mà bỏ qua
 * nửa kích thước vật — BAL-0001 (0,20×0,24 m) thò ra ngoài 6,75 cm,
 * LEV-0001 (0,40×0,12 m) thò ra ngoài 15 cm theo X. Clamp mới trừ nửa
 * kích thước đã xoay của vật khỏi giới hạn, nên MÉP bbox của vật không bao
 * giờ vượt mép bàn.
 *
 * Ghi chú 2,5 mm (Vòng 9): giới hạn tâm cũ Z = ±0,435 tương ứng margin
 * 0,0525 m trên bàn sâu 0,975 m (0,4875 − 0,0525), trong khi comment cũ ghi
 * margin 0,05 m (đáng ra 0,4375). Vòng 9 GIỮ nguyên ±0,435 cho vật điểm để
 * không đổi hành vi cũ, chỉ chặt hơn 2,5 mm cho vật có bbox — vô hình với
 * người dùng, an toàn hơn.
 */

/** Kích thước bàn render thật (m) — đồng bộ DEFAULT_LAB_ROOM_CONFIG.bench. */
export const BENCH_WIDTH_M = 2.4;
export const BENCH_DEPTH_M = 0.975;
/** Nửa bàn (m). */
export const BENCH_HALF_WIDTH_M = BENCH_WIDTH_M / 2; // 1,20
export const BENCH_HALF_DEPTH_M = BENCH_DEPTH_M / 2; // 0,4875
/** Cách mép bàn mặc định (m) — 1 ô lưới. */
export const BENCH_MARGIN_M = 0.05;
/**
 * Giới hạn tâm cho vật ĐIỂM (không bbox) — đúng giới hạn cũ, giữ nguyên để
 * không đổi hành vi: X ±1,15 (= 1,20 − 0,05), Z ±0,435 (xem ghi chú 2,5 mm).
 */
export const BENCH_LIMIT_X_M = 1.15;
export const BENCH_LIMIT_Z_M = 0.435;
/** Giới hạn tâm tối đa theo từng trục (điểm, chưa trừ bbox). */
export const BENCH_LIMIT_X = BENCH_LIMIT_X_M;
export const BENCH_LIMIT_Z = BENCH_LIMIT_Z_M;
/**
 * Giới hạn TAY ẢO (Vòng 46): tay đi tới đúng mép bàn — X ±1,20 (= nửa rộng
 * bàn), Z ±0,4875 (= nửa sâu bàn). KHÁC BENCH_LIMIT_* ở trên: đó là giới
 * hạn TÂM VẬT, giữ margin 5 cm theo Vòng 9 (vật không đặt sát mép, mép bbox
 * không vượt mép bàn). Tay là con trỏ (không có bbox) nên được tới mép;
 * vật do tay cầm vẫn kẹp theo BENCH_LIMIT_* qua clampToBench (Vòng 9 giữ
 * nguyên — script verify-vong9-bench-clamp.ts không đổi).
 */
export const HAND_LIMIT_X_M = BENCH_HALF_WIDTH_M; // 1,20
export const HAND_LIMIT_Z_M = BENCH_HALF_DEPTH_M; // 0,4875
/**
 * Kệ trưng bày (Vòng 46 — khớp App.tsx:1732, :1370): mặt kệ Y = 0,138 m,
 * sát mép sau bàn Z = −0,450 m. Tay vào vùng kệ thì Z dính vào mặt phẳng
 * kệ đã biết (không cần ước lượng chiều sâu từ cỡ tay).
 */
export const SHELF_Z_M = -0.45;
export const SHELF_Y_M = 0.138;
/**
 * Vòng 73 (D-3): Y vật tầng 2 kệ = 0,138 + chiều cao hiển thị lớn nhất
 * toàn catalog 0,1288 m (STD-0001, M0-2 đo lại lúc code) + khe 0,01 m
 * = 0,2768 → 0,277. Mặt deck mesh 0,274 (LabEnvironmentEngine).
 */
export const SHELF_TIER2_Y_M = 0.277;
/**
 * Vòng 60 (khu vực chờ — Q2 chốt góc trước-phải, user duyệt 22:28 09/12):
 * khay chờ 0,35 × 0,25 m ở góc trước-phải bàn, đo từ bản đồ bàn §2.8
 * (V60-BAN-DO-BAN-28.md: 6 vật mặc định đều trên kệ Z −0,45, mặt bàn trống;
 * 5 quy tắc §2.2-1 đạt). Biên phải/trước trùng BENCH_LIMIT_* (1,15/0,435)
 * nên tâm vật trong khay luôn nằm trong giới hạn tâm bàn. Hướng dẫn giáo
 * viên: học sinh thuận tay trái có thể thấy vị trí chờ khó hơn — độ lớn
 * chưa đo, không tuyên bố.
 */
export const STAGING_X_MIN_M = 0.8;
export const STAGING_X_MAX_M = 1.15;
export const STAGING_Z_MIN_M = 0.185;
export const STAGING_Z_MAX_M = 0.435;

/** Điểm (x, z) có nằm trong hình chữ nhật khu chờ không (biên tính trong). */
export function isStagingZoneM(x: number, z: number): boolean {
  return (
    x >= STAGING_X_MIN_M &&
    x <= STAGING_X_MAX_M &&
    z >= STAGING_Z_MIN_M &&
    z <= STAGING_Z_MAX_M
  );
}

/**
 * Kẹp TÂM vật trong biên khay chờ: [X_MIN + halfX', X_MAX − halfX'] ×
 * [Z_MIN + halfZ', Z_MAX − halfZ'] ("snap nhẹ" = kẹp biên, không snap lưới,
 * không xếp lại). Khoảng kẹp rỗng theo một trục (vật sâu/rộng hơn khay,
 * ví dụ LEV-0001 xoay 90° sâu 0,400 m > 0,25 m): tâm vật đặt tại tâm khay
 * theo trục đó — không kẹp âm, không NaN (cùng mẫu limit âm của
 * clampToBench). Làm tròn 3 chữ số thập phân (mm) như clampToBench.
 */
export function clampToStagingTray(
  x: number,
  z: number,
  half: BenchHalfExtentM,
): [number, number] {
  const axis = (v: number, min: number, max: number, h: number): number => {
    const lo = min + h;
    const hi = max - h;
    const c = lo > hi ? (min + max) / 2 : clamp(v, lo, hi);
    return Number(c.toFixed(3));
  };
  return [
    axis(x, STAGING_X_MIN_M, STAGING_X_MAX_M, half.halfX),
    axis(z, STAGING_Z_MIN_M, STAGING_Z_MAX_M, half.halfZ),
  ];
}

export interface BenchHalfExtentM {
  halfX: number;
  halfZ: number;
}

export interface BenchBoundingBoxM {
  width: number;
  depth: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Nửa kích thước của bbox sau khi xoay quanh trục Y (rad). Vật xoay 90° thì
 * chiều rộng và chiều sâu đổi chỗ cho nhau.
 */
export function rotatedHalfExtentM(
  bbox: BenchBoundingBoxM,
  rotYRad: number = 0,
): BenchHalfExtentM {
  const c = Math.abs(Math.cos(rotYRad));
  const s = Math.abs(Math.sin(rotYRad));
  return {
    halfX: (bbox.width * c + bbox.depth * s) / 2,
    halfZ: (bbox.width * s + bbox.depth * c) / 2,
  };
}

/**
 * Kẹp vị trí (tâm vật) vào mặt bàn sao cho MÉP bbox không vượt mép bàn.
 * - positionM: [x, y?, z?] hoặc [x, z] — chỉ X và Z được kẹp, Y giữ nguyên.
 * - halfExtentM: nửa kích thước đã xoay; nếu không có thì kẹp theo vật điểm.
 * - bboxM + rotationRadY: tiện ích — tự tính halfExtentM từ bbox chưa xoay.
 * - marginM: khoảng lùi THÊM khỏi mép bàn (mặc định 0). Giới hạn cơ sở
 *   BENCH_LIMIT_X_M/Z_M đã bao gồm margin 5 cm chuẩn (X: 1,20 − 0,05;
 *   Z: 0,4875 − 0,0525 theo giới hạn cũ — xem ghi chú 2,5 mm ở đầu file).
 * Công thức: limitX = 1,15 − marginM − halfX'; limitZ = 0,435 − marginM − halfZ'.
 * Trả về [x, z] đã kẹp, làm tròn 3 chữ số thập phân (mm).
 * limit âm (vật to hơn bàn trừ margin) → kẹp tâm về 0 + console.warn ở dev,
 * không bao giờ trả NaN.
 */
export function clampToBench(opts: {
  positionM: readonly [number, number, number] | readonly [number, number];
  halfExtentM?: BenchHalfExtentM;
  bboxM?: BenchBoundingBoxM;
  rotationRadY?: number;
  marginM?: number;
  /** Vòng 47 (G11a): nới giới hạn SAU (Z âm) tới đúng mặt phẳng kệ
   *  (0,45 m, không trừ halfZ — tâm vật trên kệ reconcile đặt đúng
   *  −0,45); phía trước giữ 0,435 − halfZ như cũ. Chỉ truyền khi điểm
   *  tay trong vùng kệ (nhánh 'move' của handSession). */
  shelfZ?: boolean;
}): [number, number] {
  // positionM 2 phần tử là [x, z]; 3 phần tử là [x, y, z] (chỉ kẹp X/Z).
  // Ép kiểu rõ ràng: index tuple 2 phần tử ở [2] là number | undefined.
  const xRaw: number | undefined = opts.positionM[0];
  const zRaw: number | undefined =
    opts.positionM.length >= 3 ? opts.positionM[2] : opts.positionM[1];
  const x = typeof xRaw === 'number' && Number.isFinite(xRaw) ? xRaw : 0;
  const z = typeof zRaw === 'number' && Number.isFinite(zRaw) ? zRaw : 0;
  const half =
    opts.halfExtentM ??
    (opts.bboxM
      ? rotatedHalfExtentM(opts.bboxM, opts.rotationRadY ?? 0)
      : { halfX: 0, halfZ: 0 });
  const extraMargin = opts.marginM ?? 0;
  // Giới hạn tâm = giới hạn điểm trừ khoảng lùi thêm trừ nửa kích thước vật.
  let limitX = BENCH_LIMIT_X_M - extraMargin - half.halfX;
  let limitZ = BENCH_LIMIT_Z_M - extraMargin - half.halfZ;
  if (!(limitX >= 0)) {
    if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
      console.warn(
        `[benchMath] vật rộng hơn bàn (halfX ${half.halfX.toFixed(3)} m > giới hạn ${BENCH_LIMIT_X_M} m) — kẹp tâm X về 0`,
      );
    }
    limitX = 0;
  }
  if (!(limitZ >= 0)) {
    if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
      console.warn(
        `[benchMath] vật sâu hơn bàn (halfZ ${half.halfZ.toFixed(3)} m > giới hạn ${BENCH_LIMIT_Z_M} m) — kẹp tâm Z về 0`,
      );
    }
    limitZ = 0;
  }
  const cx = Number(clamp(x, -limitX, limitX).toFixed(3));
  // Vòng 47 (G11a): shelfZ — phía sau (Z âm) tới đúng mặt phẳng kệ 0,45 m,
  // phía trước vẫn kẹp limitZ như cũ.
  const backLimitZ = opts.shelfZ ? -SHELF_Z_M : limitZ;
  const cz = Number(clamp(z, -backLimitZ, limitZ).toFixed(3));
  return [cx, cz];
}
