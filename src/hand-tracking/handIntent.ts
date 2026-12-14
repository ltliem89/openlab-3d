/**
 * GĐ1 làn C (14/12/2026) — Lớp ý định thí điểm (lộ trình Iron Man mục 4):
 * dự đoán vật đích để HIGHLIGHT + ghost dock cho 3 workflow thí điểm
 * WF-08 / WF-01 / WF-12. Module THUẦN (không DOM/React/three, không
 * import) để test được bằng script; đánh giá ~10 Hz qua HandIntentPilot.
 *
 * Bất biến (mục 4 lộ trình):
 * - Chỉ hỗ trợ, KHÔNG hành động: output không có lệnh grab/release/
 *   click/bật/châm lửa; caller chỉ vẽ highlight/ghost + tối đa 3 nhãn
 *   [tên vật] — [hành động] — [giá trị caller cấp, module không bịa số].
 * - Guard là nguồn sự thật: ứng viên guardEligible=false không bao giờ
 *   được highlight/ghost, dù tay hướng thẳng vào nó.
 * - Biết im lặng: hòa/không chắc → abstain kèm lý do, không đoán.
 * - Ghost dock KHÔNG đổi quỹ đạo rơi: module không sửa input, không
 *   ghi vị trí vật; ghost chỉ là tọa độ vẽ bóng tại đích dock do caller
 *   cấp (dockPosition/dockRadiusM lấy từ logic dock hiện có).
 * - Workflow/bước chưa khai metadata → abstain (lớp ý định tắt).
 *
 * Điểm nối (làn tích hợp, chưa nối trong làn C vì App/viewport ngoài
 * phạm vi): mỗi ~100 ms, viewport gọi pilot.evaluate(...) với instances
 * thật + guardEligible từ guard bước hiện tại + vị trí/vận tốc tay ảo;
 * vẽ vòng highlight quanh instanceId trả về, hoặc bóng mờ tại
 * ghostPosition; nhãn lấy tên vật từ catalog + verb code ở đây (i18n
 * do caller dịch, module không chứa chuỗi hiển thị).
 */

export type IntentWorkflowId = 'WF-08' | 'WF-01' | 'WF-12';

/** Động từ hành động (mã, caller dịch i18n) — không phải lệnh thực thi. */
export type IntentVerb = 'grab' | 'press' | 'place' | 'pour' | 'adjust' | 'connect';

export interface IntentStepMeta {
  /** AssetId vật đích hợp lệ của bước (theo guard/instruction thật). */
  targetAssetIds: readonly string[];
  verb: IntentVerb;
  /**
   * Đích dock khi đang cầm vật đích: assetId vật chứa đích. Chỉ khai khi
   * cơ chế dock thật tồn tại (WF-01 cốc → đĩa cân). Bước khác để trống.
   */
  destinationAssetIds?: readonly string[];
}

/**
 * Metadata 3 workflow thí điểm, khai theo bước thật trong
 * ExperimentWorkflows.ts (WF-01 4 bước, WF-08 3 bước, WF-12 3 bước).
 * WF-08 bước 3 chỉnh quả nặng bằng nút/slider của LEV (guard ghi rõ
 * không treo instance WGT) nên đích là LEV/adjust, không bịa WGT.
 */
export const INTENT_PILOT_META: Record<IntentWorkflowId, readonly IntentStepMeta[]> = {
  'WF-01': [
    { targetAssetIds: ['OL3D-EQP-BAL-0001'], verb: 'press' },
    {
      targetAssetIds: ['OL3D-EQP-BKR-0001'],
      verb: 'place',
      destinationAssetIds: ['OL3D-EQP-BAL-0001'],
    },
    { targetAssetIds: ['OL3D-EQP-BAL-0001'], verb: 'press' },
    { targetAssetIds: ['OL3D-EQP-BKR-0001'], verb: 'pour' },
  ],
  'WF-08': [
    { targetAssetIds: ['OL3D-EQP-LEV-0001'], verb: 'place' },
    { targetAssetIds: ['OL3D-EQP-LEV-0001'], verb: 'adjust' },
    { targetAssetIds: ['OL3D-EQP-LEV-0001'], verb: 'adjust' },
  ],
  'WF-12': [
    {
      targetAssetIds: [
        'OL3D-EQP-PSU-0001',
        'OL3D-EQP-RHE-0001',
        'OL3D-EQP-RES-0001',
        'OL3D-EQP-AMP-0001',
      ],
      verb: 'connect',
    },
    // Không khai destination: nối dây vôn kế không có cơ chế dock thật,
    // ghost dock ở đây sẽ bịa đích đáp — chỉ highlight VOL.
    { targetAssetIds: ['OL3D-EQP-VOL-0001'], verb: 'connect' },
    {
      targetAssetIds: ['OL3D-EQP-RHE-0001', 'OL3D-EQP-PSU-0001'],
      verb: 'adjust',
    },
  ],
};

/** Nhịp đánh giá ~10 Hz (lộ trình mục 4). */
export const HAND_INTENT_INTERVAL_MS = 100;
/** Tay xa đích hơn mức này thì không dự đoán (số khởi đầu, chưa đo). */
export const HAND_INTENT_MAX_DISTANCE_M = 0.35;
/** Hòa: chênh điểm top1-top2 dưới mức này → abstain (không đoán). */
export const HAND_INTENT_MIN_MARGIN = 0.08;
/** Điểm tối thiểu để highlight (số khởi đầu, chưa đo tay thật). */
export const HAND_INTENT_MIN_SCORE = 0.35;
/** Nhìn trước quỹ đạo tay khi chấm hướng (giây). */
export const HAND_INTENT_LOOKAHEAD_S = 0.25;

export interface IntentVec3 {
  x: number;
  y: number;
  z: number;
}

export interface IntentCandidate {
  instanceId: string;
  assetId: string;
  position: IntentVec3;
  /** Guard bước hiện tại cho phép thao tác vật này (caller tính). */
  guardEligible: boolean;
  /** Tọa độ dock thật (chỉ đích dock) — caller cấp từ logic dock. */
  dockPosition?: IntentVec3;
  /** Bán kính dock thật (m) — caller cấp, module không tự đặt số dock. */
  dockRadiusM?: number;
}

export interface HandIntentInput {
  workflowId: string | null;
  /** Chỉ số bước 0-based của workflow đang chạy. */
  stepIndex: number;
  /** Vị trí tay ảo (m, hệ bàn). */
  handPosition: IntentVec3;
  /** Vận tốc tay ảo (m/s); thiếu → coi như đứng yên. */
  handVelocity?: IntentVec3;
  /** Vật đang cầm (null nếu tay rảnh). */
  holding: { instanceId: string; assetId: string; position: IntentVec3 } | null;
  candidates: readonly IntentCandidate[];
  /** Nhãn giá trị do caller cấp (vd số đo thật) — module không tự sinh. */
  valueLabel?: string;
}

export type IntentLabel =
  | { role: 'name'; assetId: string }
  | { role: 'action'; verb: IntentVerb }
  | { role: 'value'; text: string };

export type HandIntentOutput =
  | { kind: 'abstain'; reason: string }
  | {
      kind: 'highlight';
      instanceId: string;
      assetId: string;
      verb: IntentVerb;
      /** Điểm tin cậy tương đối 0..1 (công thức dưới, chưa hiệu chuẩn). */
      confidence: number;
      labels: IntentLabel[];
    }
  | {
      kind: 'ghost-dock';
      heldInstanceId: string;
      destinationInstanceId: string;
      destinationAssetId: string;
      verb: IntentVerb;
      /** Tọa độ vẽ bóng mờ — đúng dockPosition caller cấp, không sửa vật. */
      ghostPosition: IntentVec3;
      confidence: number;
      labels: IntentLabel[];
    };

function dist(a: IntentVec3, b: IntentVec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function labelsFor(assetId: string, verb: IntentVerb, valueLabel?: string): IntentLabel[] {
  const labels: IntentLabel[] = [
    { role: 'name', assetId },
    { role: 'action', verb },
  ];
  if (valueLabel) labels.push({ role: 'value', text: valueLabel });
  return labels.slice(0, 3);
}

function metaFor(input: HandIntentInput): IntentStepMeta | null {
  if (!input.workflowId) return null;
  const steps = (INTENT_PILOT_META as Record<string, readonly IntentStepMeta[]>)[
    input.workflowId
  ];
  if (!steps) return null;
  return steps[input.stepIndex] ?? null;
}

/**
 * Đánh giá ý định một lần (thuần, không sửa input).
 * - Đang cầm vật đích của bước + có đích dock guard-eligible trong bán
 *   kính dock → ghost-dock (hòa 2 đích → abstain).
 * - Tay rảnh → chấm ứng viên đích guard-eligible theo khoảng cách +
 *   hướng tay (điểm dự phóng lookahead); hòa/yếu/xa → abstain.
 * - Đang cầm vật không phải đích bước → abstain (không gợi ý lung tung).
 */
export function evaluateHandIntent(input: HandIntentInput): HandIntentOutput {
  const meta = metaFor(input);
  if (!meta) return { kind: 'abstain', reason: 'no-metadata' };

  if (input.holding) {
    if (!meta.targetAssetIds.includes(input.holding.assetId)) {
      return { kind: 'abstain', reason: 'holding-not-step-target' };
    }
    if (!meta.destinationAssetIds || meta.destinationAssetIds.length === 0) {
      return { kind: 'abstain', reason: 'no-destination-declared' };
    }
    const dests = input.candidates.filter(
      (c) =>
        c.guardEligible &&
        meta.destinationAssetIds!.includes(c.assetId) &&
        c.dockPosition &&
        typeof c.dockRadiusM === 'number' &&
        c.dockRadiusM > 0 &&
        dist(input.holding!.position, c.dockPosition) <= c.dockRadiusM,
    );
    if (dests.length === 0) return { kind: 'abstain', reason: 'destination-out-of-range' };
    const sorted = [...dests].sort(
      (a, b) =>
        dist(input.holding!.position, a.dockPosition!) -
        dist(input.holding!.position, b.dockPosition!),
    );
    if (sorted.length > 1) {
      const d0 = dist(input.holding.position, sorted[0].dockPosition!);
      const d1 = dist(input.holding.position, sorted[1].dockPosition!);
      // Hòa trong 3 cm (trần thiên vị hòa của lộ trình) → không đoán đích.
      if (d1 - d0 < 0.03) return { kind: 'abstain', reason: 'destination-tie' };
    }
    const dest = sorted[0];
    const d = dist(input.holding.position, dest.dockPosition!);
    return {
      kind: 'ghost-dock',
      heldInstanceId: input.holding.instanceId,
      destinationInstanceId: dest.instanceId,
      destinationAssetId: dest.assetId,
      verb: meta.verb,
      ghostPosition: { ...dest.dockPosition! },
      confidence: Math.max(0, Math.min(1, 1 - d / dest.dockRadiusM!)),
      labels: labelsFor(dest.assetId, meta.verb, input.valueLabel),
    };
  }

  const vel = input.handVelocity ?? { x: 0, y: 0, z: 0 };
  const projected: IntentVec3 = {
    x: input.handPosition.x + vel.x * HAND_INTENT_LOOKAHEAD_S,
    y: input.handPosition.y + vel.y * HAND_INTENT_LOOKAHEAD_S,
    z: input.handPosition.z + vel.z * HAND_INTENT_LOOKAHEAD_S,
  };
  const scored = input.candidates
    .filter((c) => c.guardEligible && meta.targetAssetIds.includes(c.assetId))
    .map((c) => {
      const dNow = dist(input.handPosition, c.position);
      const dProj = dist(projected, c.position);
      // Điểm: gần tay + tay đang hướng tới (dự phóng gần hơn hiện tại).
      const proximity = Math.max(0, 1 - dNow / HAND_INTENT_MAX_DISTANCE_M);
      const heading = Math.max(0, Math.min(1, (dNow - dProj) / 0.1 + 0.5));
      return { c, dNow, score: 0.7 * proximity + 0.3 * heading * proximity };
    })
    .filter((s) => s.dNow <= HAND_INTENT_MAX_DISTANCE_M)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) return { kind: 'abstain', reason: 'no-eligible-candidate' };
  const top = scored[0];
  if (top.score < HAND_INTENT_MIN_SCORE) {
    return { kind: 'abstain', reason: 'low-confidence' };
  }
  if (scored.length > 1 && top.score - scored[1].score < HAND_INTENT_MIN_MARGIN) {
    return { kind: 'abstain', reason: 'candidate-tie' };
  }
  return {
    kind: 'highlight',
    instanceId: top.c.instanceId,
    assetId: top.c.assetId,
    verb: meta.verb,
    confidence: Math.max(0, Math.min(1, top.score)),
    labels: labelsFor(top.c.assetId, meta.verb, input.valueLabel),
  };
}

/** Bọc ~10 Hz: gọi dày hơn 100 ms thì trả kết quả cũ (không tính lại). */
export class HandIntentPilot {
  private lastMs: number | null = null;
  private last: HandIntentOutput = { kind: 'abstain', reason: 'not-evaluated' };

  evaluate(input: HandIntentInput, nowMs: number): HandIntentOutput {
    if (this.lastMs !== null && nowMs - this.lastMs < HAND_INTENT_INTERVAL_MS) {
      return this.last;
    }
    this.lastMs = nowMs;
    this.last = evaluateHandIntent(input);
    return this.last;
  }

  reset(): void {
    this.lastMs = null;
    this.last = { kind: 'abstain', reason: 'not-evaluated' };
  }
}
