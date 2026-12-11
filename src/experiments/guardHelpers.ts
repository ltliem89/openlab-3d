/**
 * Vòng 71 (§2.1) — Helper dùng chung cho guard: MỘT nguồn vị ngữ dock
 * cốc–cân + khối lượng tịnh trên đĩa + vật trên bàn.
 *
 * Đặt riêng ở module nhỏ này (theo mẫu wf11HeatingStack.ts: chỉ
 * `import type`, không import React/engine/dataset) để App.tsx import
 * được cho TARE stamp mà KHÔNG kéo chunk ExperimentWorkflows (dataset
 * 15 workflow, ~111 KB lazy) vào chunk chính — bài học V62.
 *
 * Vị ngữ dock nguyên văn gói V68 §2.3 (b.2): cốc dock đúng instance
 * BAL này (attachmentSlot === 'balance-pan' + attachedToInstanceId ===
 * balance.instanceId). V68 đã land với vị ngữ này viết inline trong
 * guard WF-01 s2 (V71 không sửa b.1/b.2 của V68); helper này là bản
 * dùng chung cho guard V71 (WF-01 s3/s4) + TARE stamp — cùng vị ngữ,
 * không bịa vị ngữ thay thế. Ngưỡng khối lượng (rawMass > 10,0 g của
 * b.2, delta 15 ml/g của s4) nằm ở guard, không nằm ở helper.
 */

import type { SceneInstance } from '../domain/types';

/**
 * Tìm cặp {balance, beaker} với cốc dock đúng đĩa của cân đó.
 * Mảnh assetId 'BAL'/'BKR' là mảnh đã dùng từ Vòng 4 (luật mẫu guard
 * §2.8 gói V71: includes chỉ cho các mảnh này). Không tìm thấy → null.
 */
export function findBeakerDockedOnPan(
  instances: SceneInstance[],
): { balance: SceneInstance; beaker: SceneInstance } | null {
  for (const balance of instances) {
    if (!balance.assetId.includes('BAL')) continue;
    const beaker = instances.find(
      (i) =>
        i.assetId.includes('BKR') &&
        i.instanceState.attachmentSlot === 'balance-pan' &&
        i.instanceState.attachedToInstanceId === balance.instanceId,
    );
    if (beaker) return { balance, beaker };
  }
  return null;
}

/**
 * Khối lượng tịnh trên đĩa (g) = measuredMassG − tareOffsetG (cả hai do
 * reconcile/handler TARE ghi — guard chỉ đọc, không tính lại luật vật
 * lý). Thiếu trường hoặc không phải số hữu hạn → NaN (guard fail theo
 * C-09; cấm `?? 0` cho số đo).
 */
export function netPanMassG(balance: SceneInstance): number {
  const measured = balance.instanceState.measuredMassG;
  const tare = balance.instanceState.tareOffsetG;
  if (typeof measured !== 'number' || !Number.isFinite(measured)) return NaN;
  if (typeof tare !== 'number' || !Number.isFinite(tare)) return NaN;
  return measured - tare;
}

/**
 * Tìm vật trên bàn theo assetId chính xác: visible === true VÀ
 * attachmentSlot !== 'shelf' (mẫu "trên bàn" của App activeBenchItem).
 * Vật trên kệ hoặc đang ẩn không tính là trên bàn.
 */
export function findOnBench(
  instances: SceneInstance[],
  assetId: string,
): SceneInstance | undefined {
  return instances.find(
    (i) =>
      i.assetId === assetId &&
      i.visible === true &&
      i.instanceState.attachmentSlot !== 'shelf',
  );
}
