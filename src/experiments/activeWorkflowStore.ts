/**
 * Vòng 62 (D-1) — Kho "workflow đang chạy" tối thiểu cho chunk chính.
 *
 * Vấn đề: App.tsx cần biết WF-11 có đang chạy không để áp guard thứ tự
 * châm lửa, nhưng import experimentWorkflowEngine vào App sẽ kéo cả dataset
 * 15 workflow (111 KB chunk ExperimentWorkflows) vào chunk chính (đã đo:
 * 1.018.746 B → 1.136.429 B, vượt trần cứng — bài học V62).
 *
 * Giải pháp: engine (nguồn sự thật duy nhất) ghi mirror id vào kho này
 * trong startWorkflow/stopWorkflow; App chỉ đọc qua getActiveWorkflowId()
 * (module này không import gì — 0 byte phụ thêm đáng kể). Kho chỉ mirror,
 * không quyết định: mọi logic workflow vẫn ở engine.
 */

let activeWorkflowId: string | null = null;

export function getActiveWorkflowId(): string | null {
  return activeWorkflowId;
}

export function setActiveWorkflowId(id: string | null): void {
  activeWorkflowId = id;
}
