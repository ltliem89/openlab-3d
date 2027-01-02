/**
 * Đợt A1 nâng cổng Bài 15/17 (27/12/2026): thao tác trực tiếp trên
 * bộ phận model 3D. Viewport chỉ phát sự kiện {action, steps}; panel
 * (nơi giữ state một nguồn sự thật) áp bước qua các hàm thuần dưới
 * đây rồi lõi acCore/renewableCore tính lại — model, panel và số
 * hiển thị cùng suy từ state đó, không hai trạng thái lệch nhau.
 * Giới hạn bước = đúng giới hạn slider/select hiện có của panel.
 * Tay camera parity Chưa đo; neo KNTT CHƯA KIỂM CHỨNG.
 */
export const CORE_DIRECT_EVENT = 'openlab:core-direct-control';

export type CoreDirectAction =
  | 'trf-n1' // bấm/kéo cuộn sơ cấp: đổi nấc N₁
  | 'trf-n2' // bấm/kéo cuộn thứ cấp: đổi nấc N₂
  | 'acs-u1' // kéo xoay núm U₁ (bấm: +1 bước)
  | 'acs-freq' // bấm/kéo núm f: nấc tần số
  | 'led-kind' // bấm giữa cặp LED: chuyển AC↔DC
  | 'led-flip-a' // bấm LED A: đảo cực LED A (đợt A3, biến lõi thật)
  | 'led-flip-b' // bấm LED B: đảo cực LED B (đợt A3)
  | 'tln-tx-voltage' // bấm/kéo tải truyền tải: nấc U truyền (đợt A3: 5 nấc)
  | 'tln-line-r' // bấm/kéo hộp R dây: nấc điện trở đường dây (đợt A3)
  | 'pv-theta' // kéo nghiêng tấm pin: đổi θ
  | 'pv-load-u' // kéo hộp đấu dây pin: đổi U điểm làm việc (đợt A3)
  | 'wtb-yaw' // kéo quay hướng tuabin: đổi góc lệch hướng gió
  | 'wtb-wind' // kéo quạt tạo gió: đổi tốc độ gió v (đợt A2)
  | 'fuse-reset' // bấm cầu chì trên model: đặt lại/thay cầu chì (đợt A2)
  | 'htb-valve'; // bấm/kéo tay van: mức mở 0–100% bước 25% (đợt A3)

export interface CoreDirectDetail { action: CoreDirectAction; steps: number }

/** Bước cộng dồn kẹp tại biên [min, max], làm tròn theo nấc step. */
export function stepClamped(value: number, steps: number, min: number, max: number, step: number): number {
  const next = value + steps * step;
  const clamped = Math.min(max, Math.max(min, next));
  // Tránh số thực lẻ (0,30000000004) khi step thập phân.
  return Number(clamped.toFixed(6));
}

/** Đổi nấc trong danh sách rời rạc (số vòng 200/400/800), quay vòng. */
export function cycleSteps<T>(options: readonly T[], current: T, steps: number): T {
  const i = options.indexOf(current);
  const base = i >= 0 ? i : 0;
  const n = options.length;
  return options[(((base + steps) % n) + n) % n];
}

/**
 * Kéo trên bộ phận model → số bước: 28 px một bước. Pin mặt trời kéo
 * dọc (lên = tăng θ); còn lại kéo ngang (phải = tăng). Kéo thân vật
 * vẫn di chuyển vật — viewport chỉ gọi hàm này khi điểm chạm nằm trên
 * bộ phận mang userData.coreDirectAction.
 */
export function dragStepsFromDelta(action: CoreDirectAction, dxPx: number, dyPx: number): number {
  const delta = action === 'pv-theta' ? -dyPx : dxPx;
  return Math.trunc(delta / 28);
}

/** Lưới nấc tần số núm f (đợt A2): đối xứng hai chiều quanh trần —
 *  1 → 5 → 10 → … → 45 → 50 và lùi đúng đường cũ (lưới cũ bước 5
 *  từ sàn 1 cho 1,6,…,46 rồi kẹp 50, lùi từ trần về 45 lệch lưới). */
export const ACS_FREQ_GRID_HZ: readonly number[] = [
  1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50,
];

/** Lưới nấc truyền tải (đợt A3): U truyền 5 nấc + R dây 5 nấc —
 *  số mô hình thu nhỏ GIẢ ĐỊNH, bấm/kéo trên model bước qua lưới
 *  bằng stepOnGrid KẸP tại nấc biên, không quay vòng (oracle
 *  A3-TLN5/F1: bấm vượt biên không nhảy 2 200 V về 110 V làm hao
 *  phí vọt gây hiểu nhầm), panel chọn cùng lưới (một nguồn sự thật). */
export const TLN_TX_VOLTAGE_GRID_V: readonly number[] = [110, 220, 440, 1100, 2200];
export const TLN_LINE_OHMS_GRID: readonly number[] = [1, 2, 5, 10, 20];

/** Bước trên lưới rời rạc, kẹp tại hai đầu (không quay vòng). Giá trị
 *  ngoài lưới (slider 1 Hz) bước tới nấc lưới gần nhất theo hướng. */
export function stepOnGrid(
  options: readonly number[], current: number, steps: number,
): number {
  if (steps === 0) return current;
  let idx = options.indexOf(current);
  if (idx < 0) {
    idx = steps > 0
      ? options.findIndex((o) => o > current)
      : options.length - 1 - [...options].reverse().findIndex((o) => o < current);
    if (idx < 0 || idx >= options.length) {
      return steps > 0 ? options[options.length - 1] : options[0];
    }
    // Nấc lưới đầu tiên theo hướng đã là một bước.
    idx += steps > 0 ? steps - 1 : steps + 1;
  } else {
    idx += steps;
  }
  return options[Math.min(options.length - 1, Math.max(0, idx))];
}

/** Ngưỡng bấm ngắn (tap) trên bộ phận: di chuyển tối đa trong cử chỉ
 *  không vượt ngưỡng này mới tính tap. Đợt A2 sửa P2: kéo ngược
 *  hướng <28 px (chưa đủ một bước, chưa phát bước nào) khi thả
 *  không còn bị tính tap +1 bước sai hướng ý định. */
export const CORE_DIRECT_TAP_MAX_PX = 8;

/**
 * Số bước phát khi thả tay trên bộ phận điều khiển: đã phát bước
 * lúc kéo thì 0; cử chỉ tap thật (di chuyển tối đa ≤ ngưỡng) thì
 * +1 bước; kéo dở dang chưa đủ bước (kể cả kéo ngược) thì 0.
 */
export function coreDirectReleaseSteps(
  emittedSteps: number, maxMovePx: number,
): number {
  if (emittedSteps !== 0) return 0;
  return maxMovePx <= CORE_DIRECT_TAP_MAX_PX ? 1 : 0;
}
