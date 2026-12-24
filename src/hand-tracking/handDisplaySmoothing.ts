/**
 * Iron Man Ngày 2 (21/12/2026) — trục MƯỢT nối vào đường tay thật,
 * vòng tự đo theo chỉ đạo user 21/12: tự xây phương án đo, đóng vai
 * người dùng ảo, tự cải tiến; chỉ việc thật khó mới chờ user.
 *
 * Phạm vi hẹp có chủ ý: dự đoán bù trễ CHỈ cho điểm HIỂN THỊ tay ảo
 * (trường displayPoint riêng trong viewport). Điểm đã lọc gốc vẫn là
 * nguồn duy nhất cho guard, cầm/buông, quỹ đạo rơi, snap/dock, hover
 * nút và vật đang cầm — dự đoán sai cũng không đổi kết quả bài học,
 * chỉ tay ảo lệch tối đa trần 20 mm trong lúc tay đang di chuyển.
 *
 * Tham số chốt từ đo người dùng ảo 21/12 (hạt giống chỉnh riêng, phán
 * quyết hạt giống khác; số ẢO, chưa phải tay thật): chân trời 60 ms,
 * α vận tốc 0,5, sàn tốc độ 0,04 m/s, trần bù 20 mm. 22/12 tay thật
 * báo "giật không ổn định": đo ảo lại với rung tay 8 Hz 1 mm + nhiễu
 * điểm đã lọc σ2 mm ở 30 fps cho α=0,5 khuếch đại bước nhảy giữa
 * khung 2,9 → 6,5 mm (vận tốc EMA bám rung rồi ngoại suy 60 ms);
 * α=0,25 giảm bước nhảy còn 3,8 mm mà RMS lỗi trễ khi đi đều
 * 0,2 m/s còn tốt hơn (4,4 → 3,2 mm) — đổi α 0,5 → 0,25. Rollback tức thì
 * không cần bản mới: localStorage 'openlab:hand-smoothing' = 'off'
 * (đọc lại mỗi sự kiện cursor; xóa khóa hoặc đặt khác 'off' = bật).
 */
import { handAgilityEnabled, type BenchPoint } from './handMath';

export const HAND_SMOOTHING_STORAGE_KEY = 'openlab:hand-smoothing';
export const HAND_SMOOTHING_HORIZON_MS = 60;
/** Chân trời dự đoán khi agility bật (24/12/2026): 60 → 42 ms — lọc
 * điểm đã mở nhanh hơn nên dự đoán 60 ms thành vượt đích khi đi đều
 * (đo nền B ramp 0,5 m/s lỗi hiển thị tăng); α 0,35 + horizon 42 giữ
 * đảo chiều nhanh mà ramp đều không vượt. Cờ tắt giữ 60. */
export const HAND_SMOOTHING_HORIZON_AGILE_MS = 42;
export const HAND_SMOOTHING_VELOCITY_ALPHA = 0.25;
/** α vận tốc khi cờ agility bật (24/12/2026): 0,25 → 0,35 — EMA vận tốc
 * cũ trễ ~3 khung nên đảo chiều dự đoán còn đẩy hướng cũ; đo ẢO đảo
 * chiều 1 m/s RMS 17,3→14,2 mm, ramp đều/tay yên không đổi (sàn tốc
 * độ 0,04 m/s chặn dự đoán lúc yên). Không lên 0,4–0,5: bước nhảy tay
 * yên p95 tăng rõ (bài học giật 22/12, α=0,5). Cờ tắt giữ 0,25. */
export const HAND_SMOOTHING_VELOCITY_ALPHA_AGILE = 0.35;
/** Hằng số thời gian EMA vận tốc khi agility bật (vòng 2, 24/12/2026):
 *  α cố định theo khung làm máy nặng 10 fps trễ vận tốc ~186 ms
 *  ((1−α)/α·dt) so với ~62 ms ở 30 fps — đảo chiều máy nặng RMS
 *  ẢO 28,1 mm seed lệch (ngưỡng ≤25,4). Chuẩn hoá α theo dt thật,
 *  α = min(0,55; 1 − exp(−dt/τ)), τ=75 ms: 30 fps α≈0,36 (như cũ
 *  0,35), 15–10 fps α chạm trần 0,55 (không lên 0,74 — bước nhảy
 *  tay yên tăng, bài học giật 22/12).
 *  Cờ tắt giữ α cố định 0,25 đúng hành vi cũ. */
export const HAND_SMOOTHING_VELOCITY_TAU_AGILE_MS = 75;
export const HAND_SMOOTHING_MIN_SPEED_MPS = 0.04;
export const HAND_SMOOTHING_MAX_OFFSET_M = 0.02;
/** Trần bù dự đoán khi agility bật: 20 → 18 mm (lọc đã nhanh hơn, trần
 * cũ làm ramp đều vượt đích — đo nền B; đảo chiều vẫn cải thiện nhờ
 * α 0,35). Trần đang cầm 10 mm giữ nguyên. */
export const HAND_SMOOTHING_MAX_OFFSET_AGILE_M = 0.018;
/** Trần dự đoán khi ĐANG CẦM vật (P1 kiểm định 21/12): vật damp về
 *  điểm đã lọc còn tay ảo đi trước — trần 20 mm làm khớp tay vàng tách
 *  khỏi vật tới ~2 cm. Đo ảo cầm–di chuyển 0,3 m/s: trần 20 → lệch
 *  tay–vật 18,0 mm; trần 10 → 10,0 mm mà vẫn giữ bù trễ một phần;
 *  tắt hẳn → lệch 0 nhưng bước nhảy lúc bắt đầu cầm 18 mm (trần 10
 *  chỉ 8 mm) và mất bù trễ. Chọn trần 10 mm khi cầm. */
export const HAND_SMOOTHING_GRABBING_MAX_OFFSET_M = 0.01;
/** dt giữa hai khung vượt mức này = mất dấu/đứng hình: reset vận tốc,
 *  không ngoại suy qua khoảng trống (kẹp dt ≤ 100 ms). */
export const HAND_SMOOTHING_MAX_DT_MS = 100;

/** Cờ rollback: mặc định bật; chỉ tắt khi localStorage đặt đúng 'off'. */
export function handSmoothingEnabled(): boolean {
  try {
    return globalThis.localStorage?.getItem(HAND_SMOOTHING_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

/**
 * Dự đoán điểm hiển thị từ điểm tay ĐÃ LỌC (không lọc lại — lọc 1€ một
 * nguồn ở panel/handMath, tránh lọc-chồng-lọc gây trễ đuôi).
 * Vận tốc EMA α=0,25; dưới sàn 0,04 m/s không dự đoán (đứng yên không
 * trôi theo nhiễu); độ lệch kẹp trần 20 mm; reset khi buông/mất dấu
 * để điểm đáp không bị kéo theo vận tốc cũ.
 */
export class HandDisplayPredictor {
  private prev: BenchPoint | null = null;
  private prevMs: number | null = null;
  private vel = { x: 0, z: 0, h: 0 };

  reset(): void {
    this.prev = null;
    this.prevMs = null;
    this.vel = { x: 0, z: 0, h: 0 };
  }

  /**
   * Một khung cursor. `active=false` (buông/mất dấu/cờ tắt) → reset và
   * trả nguyên điểm đã lọc. Trả về điểm hiển thị (đối tượng mới khi có
   * dự đoán, nguyên điểm gốc khi không).
   */
  step(
    point: BenchPoint,
    nowMs: number,
    active: boolean,
    maxOffsetM: number = HAND_SMOOTHING_MAX_OFFSET_M,
  ): BenchPoint {
    if (!active || !Number.isFinite(nowMs)) {
      this.reset();
      return point;
    }
    if (this.prev !== null && this.prevMs !== null) {
      const dtMs = nowMs - this.prevMs;
      if (dtMs <= 0 || dtMs > HAND_SMOOTHING_MAX_DT_MS) {
        // Khoảng trống/mất dấu/đồng hồ lùi: bỏ vận tốc cũ, khung này
        // hiển thị đúng điểm đã lọc, khung sau mới tích vận tốc lại.
        this.vel = { x: 0, z: 0, h: 0 };
        this.prev = point;
        this.prevMs = nowMs;
        return point;
      }
      const dt = dtMs / 1000;
      const a = handAgilityEnabled()
        ? Math.min(0.55, 1 - Math.exp(-dtMs / HAND_SMOOTHING_VELOCITY_TAU_AGILE_MS))
        : HAND_SMOOTHING_VELOCITY_ALPHA;
      this.vel.x = a * ((point.x - this.prev.x) / dt) + (1 - a) * this.vel.x;
      this.vel.z = a * ((point.z - this.prev.z) / dt) + (1 - a) * this.vel.z;
      this.vel.h =
        a * ((point.heightM - this.prev.heightM) / dt) + (1 - a) * this.vel.h;
    }
    this.prev = point;
    this.prevMs = nowMs;

    const speed = Math.hypot(this.vel.x, this.vel.z, this.vel.h);
    if (speed < HAND_SMOOTHING_MIN_SPEED_MPS) return point;
    const horizonS =
      (handAgilityEnabled() ? HAND_SMOOTHING_HORIZON_AGILE_MS : HAND_SMOOTHING_HORIZON_MS) / 1000;
    // Vòng 2: cổng mềm theo tốc độ (chỉ agility) — α chuẩn hoá dt
    // giúp đảo chiều máy nặng nhưng vận tốc nhiễu tay yên ở fps thấp
    // cũng được bám nhanh hơn, bước nhảy hiển thị tăng. Cổng bão hoà
    // bậc hai 1−exp(−(speed/0,16)²): tay yên ~0,1–0,2 m/s còn
    // 32–79% offset, đi thật ≥0,3 m/s giữ ≥97% (dốc 0,3 m/s dẫn
    // trước không bị cắt — verify display-smoothing giữ 12–20 mm).
    const gate = handAgilityEnabled() ? 1 - Math.exp(-((speed / 0.16) ** 2)) : 1;
    let ox = this.vel.x * horizonS * gate;
    let oz = this.vel.z * horizonS * gate;
    let oh = this.vel.h * horizonS * gate;
    const mag = Math.hypot(ox, oz, oh);
    const capLimit = handAgilityEnabled()
      ? HAND_SMOOTHING_MAX_OFFSET_AGILE_M
      : HAND_SMOOTHING_MAX_OFFSET_M;
    const cap =
      Number.isFinite(maxOffsetM) && maxOffsetM > 0
        ? Math.min(maxOffsetM, capLimit)
        : capLimit;
    if (mag > cap) {
      const k = cap / mag;
      ox *= k;
      oz *= k;
      oh *= k;
    }
    return {
      x: point.x + ox,
      z: point.z + oz,
      heightM: Math.max(0, point.heightM + oh),
    };
  }
}
