/**
 * Vòng 15 (B) — Bảng kích hoạt mạng chỉ dẫn (mở rộng từ thí điểm WF-08).
 *
 * Module THUẦN (không import React/three/engine) để test được trong tsx.
 * Một workflow thí điểm kích hoạt khi TOÀN BỘ trigger asset của nó đang
 * trên bàn (visible). Luật không cướp workflow (giữ từ Vòng 5, mở rộng
 * theo bảng): entry đầu tiên đủ trigger VÀ (không có workflow đang chạy
 * HOẶC workflow đang chạy chính là entry đó) thì kích hoạt; workflow
 * đang chạy là workflow không-thí-điểm thì không kích hoạt gì; trigger
 * dỡ xuống thì stop workflow thí điểm đó + tắt card (caller xử lý).
 *
 * Thứ tự bảng = thứ tự ưu tiên khi nhiều trigger cùng đủ và chưa có
 * workflow nào chạy. WF-08 đứng đầu để giữ nguyên hành vi Vòng 5.
 * WF-01 cần cả cân + cốc (chỉ cân thì chưa đủ làm bài đo khối lượng);
 * WF-12 cần nguồn + điện trở mẫu (tránh kích hoạt nhầm khi chỉ đặt
 * nguồn lên bàn để làm bài khác).
 */
export interface GuidePilotEntry {
  workflowId: string;
  /** AssetId phải có trên bàn (visible) thì workflow mới kích hoạt. */
  triggerAssetIds: string[];
}

export const PILOT_WORKFLOWS: GuidePilotEntry[] = [
  { workflowId: 'WF-08', triggerAssetIds: ['OL3D-EQP-LEV-0001'] },
  {
    workflowId: 'WF-01',
    triggerAssetIds: ['OL3D-EQP-BAL-0001', 'OL3D-EQP-BKR-0001'],
  },
  {
    workflowId: 'WF-12',
    triggerAssetIds: ['OL3D-EQP-PSU-0001', 'OL3D-EQP-RES-0001'],
  },
];

export function isPilotWorkflow(workflowId: string | null | undefined): boolean {
  return PILOT_WORKFLOWS.some((e) => e.workflowId === workflowId);
}

export function pilotTriggerMet(
  entry: GuidePilotEntry,
  instances: ReadonlyArray<{ assetId: string; visible?: boolean }>,
): boolean {
  return entry.triggerAssetIds.every((id) =>
    instances.some((i) => i.assetId === id && i.visible),
  );
}

/**
 * Chọn workflow thí điểm cần kích hoạt, hoặc null khi không kích hoạt gì.
 * - activeWorkflowId là workflow không-thí-điểm → null (không cướp).
 * - entry đủ trigger nhưng workflow đang chạy là entry khác → bỏ qua.
 * - trigger của workflow đang chạy bị dỡ → null (caller sẽ stop nó).
 */
export function pickPilotWorkflow(
  instances: ReadonlyArray<{ assetId: string; visible?: boolean }>,
  activeWorkflowId: string | null,
): GuidePilotEntry | null {
  if (activeWorkflowId && !isPilotWorkflow(activeWorkflowId)) return null;
  for (const entry of PILOT_WORKFLOWS) {
    if (!pilotTriggerMet(entry, instances)) continue;
    if (activeWorkflowId && activeWorkflowId !== entry.workflowId) continue;
    return entry;
  }
  return null;
}
