/**
 * Vòng 62 (D-4) — Predicate thuần kiểm "stack đun" WF-11: MỘT nguồn sự thật
 * cho guard châm lửa ở tầng hành động (handler App.tsx) và guard bước 1 ở
 * tầng đánh giá (ExperimentWorkflows.ts gọi lại cho phần stack của nó).
 *
 * Đặt riêng ở module nhỏ này (thay vì trong ExperimentWorkflows.ts) để
 * App.tsx import được mà KHÔNG kéo cả dataset 15 workflow (111 KB chunk
 * ExperimentWorkflows) vào chunk chính — bài học V62: import
 * experimentWorkflowEngine vào App đã đẩy chunk chính từ 1.018.746 B lên
 * 1.136.429 B (vượt trần cứng), đã hoàn lại bằng cách này.
 *
 * Thứ tự kiểm = thứ tự D-2: s1a (cốc trên bàn) → s1d (đèn trên bàn) →
 * s1g (kiềng + lưới trên bàn) → s1h (đáy cốc y ∈ [0,085, 0,100] m) →
 * s1i (XZ cốc–lưới < 0,05 m) → s1j (XZ đèn–lưới < 0,08 m).
 * Nhiệt kế (s1b/s1c) KHÔNG thuộc stack đun — châm lửa không cần nhiệt kế.
 * Ngưỡng + khóa lý do + câu chữ sao chép nguyên văn từ guard bước 1.
 */

import type { SceneInstance } from '../domain/types';

// Bản sao y hệt measurementDisplay.formatViNumberTrimmed (Intl, min 0,
// max decimals, không gom nhóm, vi-VN) — KHÔNG import module đó vì nó kéo
// theo IsoGUMMetrologyEngine (~44 KB nguồn) vào chunk chính. Chỉ dùng cho
// câu lý do s1h (luôn vi, 1 chữ số thập phân). Parity với hàm gốc được khóa
// bằng script verify-vong62 §1 (so sánh trên miền y đáy cốc 0–0,20 m).
function formatViNumberTrimmed(value: number, decimals: number): string {
  return new Intl.NumberFormat('vi-VN', {
    useGrouping: false,
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
}

export type Wf11HeatingStackCheck =
  | { ok: true }
  | {
      ok: false;
      reasonVi: string;
      reasonKey: string;
      reasonParams: Record<string, number | string | undefined>;
      hintVi: string;
    };

export function checkWf11HeatingStack(
  instances: SceneInstance[],
): Wf11HeatingStackCheck {
  const bkr = instances.find((i) => i.assetId === 'OL3D-EQP-BKR-0001');
  if (!bkr)
    return {
      ok: false,
      reasonVi: 'Chưa đặt cốc nước lên bàn',
      reasonKey: 'guard.wf11.s1a',
      reasonParams: {},
      hintVi: 'Đặt cốc đong 250 ml chứa nước lên bàn',
    };
  const alc = instances.find((i) => i.assetId === 'OL3D-EQP-ALC-0001');
  if (!alc)
    return {
      ok: false,
      reasonVi: 'Chưa đặt đèn cồn lên bàn',
      reasonKey: 'guard.wf11.s1d',
      reasonParams: {},
      hintVi: 'Đặt đèn cồn lên bàn, dưới vòng kiềng',
    };
  const grd = instances.find((i) => i.assetId === 'OL3D-EQP-GRD-0001');
  if (!grd || !grd.visible || grd.instanceState.attachmentSlot === 'shelf') {
    return {
      ok: false,
      reasonVi: 'Chưa đặt kiềng + lưới tản nhiệt lên bàn',
      reasonKey: 'guard.wf11.s1g',
      reasonParams: {},
      hintVi: 'Đặt kiềng ba chân + lưới tản nhiệt lên bàn trước',
    };
  }
  const bkrY = bkr.transform.positionM[1];
  if (bkrY < 0.085 || bkrY > 0.1) {
    return {
      ok: false,
      reasonVi: `Đáy cốc đang ở ${formatViNumberTrimmed(bkrY * 100, 1)} cm so với mặt bàn — chưa đặt lên mặt lưới (mặt lưới cao 9,3 cm)`,
      reasonKey: 'guard.wf11.s1h',
      reasonParams: { p0: bkrY * 100 },
      hintVi: 'Kéo cốc tới gần lưới để tự khớp lên mặt lưới',
    };
  }
  const dxG = bkr.transform.positionM[0] - grd.transform.positionM[0];
  const dzG = bkr.transform.positionM[2] - grd.transform.positionM[2];
  const distBkrGrd = Math.hypot(dxG, dzG);
  if (distBkrGrd >= 0.05) {
    return {
      ok: false,
      reasonVi: `Cốc đang lệch khỏi tâm lưới ${(distBkrGrd * 100).toFixed(0)} cm — kéo cốc vào đúng trên lưới (trong 5 cm)`,
      reasonKey: 'guard.wf11.s1i',
      reasonParams: { p0: (distBkrGrd * 100).toFixed(0) },
      hintVi: 'Kéo cốc vào đúng trên lưới tản nhiệt',
    };
  }
  const dxA = alc.transform.positionM[0] - grd.transform.positionM[0];
  const dzA = alc.transform.positionM[2] - grd.transform.positionM[2];
  const distAlcGrd = Math.hypot(dxA, dzA);
  if (distAlcGrd >= 0.08) {
    return {
      ok: false,
      reasonVi: `Đèn cồn đang lệch khỏi vòng kiềng ${(distAlcGrd * 100).toFixed(0)} cm — đặt đèn dưới vòng kiềng (trong 8 cm)`,
      reasonKey: 'guard.wf11.s1j',
      reasonParams: { p0: (distAlcGrd * 100).toFixed(0) },
      hintVi: 'Đặt đèn cồn dưới vòng kiềng, ngay dưới đáy cốc',
    };
  }
  return { ok: true };
}
