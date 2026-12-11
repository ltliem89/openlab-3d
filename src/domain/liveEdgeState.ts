/**
 * Vòng 67 — Luật 3 trạng thái cạnh nhân quả OFF / READY / LIVE.
 *
 * Hàm thuần: tính từ instance thật trên bàn + tín hiệu thật do
 * `syncSceneSignals` phát (neuralConnectionEngine). Không tính lại điện áp,
 * không tính lại nhiệt, không dựng ngưỡng khoảng cách hiển thị thứ hai:
 * cạnh nhiệt nguồn đèn cồn LIVE khi và chỉ khi đích đang được đun thật
 * (`instanceState.isHeating === true` — kênh tiền-C1, C1 giữ nguyên trường
 * này khi land; QĐ-49: không dạy mốc 0,10 m / 3 cm như định luật).
 *
 * - OFF:   nguồn HOẶC đích không có instance visible trên bàn
 *          (attachmentSlot !== 'shelf').
 * - READY: cả 2 đầu có trên bàn nhưng điều kiện kích hoạt chưa thỏa.
 * - LIVE:  cả 2 đầu có trên bàn và điều kiện kích hoạt thỏa ở nhịp này.
 * Nhiều instance cùng node: LIVE nếu có ít nhất 1 cặp (nguồn, đích) thỏa.
 */

import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
  NeuralSynapseEdge,
} from './neuralNetworkTopology';
import type { IntercomSignalPacket } from './neuralConnectionEngine';
import type { AssetDefinition, SceneInstance } from './types';

export type EdgeLiveState = 'off' | 'ready' | 'live';

export interface LiveEdgeOpts {
  nowMs: number;
  /** Mốc tare gần nhất theo instanceId của cân (sự kiện openlab:tare). */
  lastTareAtMsByInstanceId?: ReadonlyMap<string, number>;
  /**
   * Tập instance đang được solver đun. Không truyền → suy từ
   * `instanceState.isHeating === true` (kênh hiện có tiền-C1; tên
   * `heatingTargetInstanceIds` không tồn tại trong patch C1 — bảng bước 0 §0.6).
   */
  heatingTargetInstanceIds?: ReadonlySet<string>;
  /** Snapshot liquidLevelMl nhịp trước theo instanceId (cạnh chất lỏng). */
  prevLiquidLevelMlByInstanceId?: ReadonlyMap<string, number>;
}

export interface LiveEdgeResult {
  live: Set<string>;
  ready: Set<string>;
  liveSignalByEdgeId: Map<string, IntercomSignalPacket>;
  /**
   * Lý do "đủ đồ nhưng chưa kích hoạt" theo cạnh (N-4) — tính ở đây (lazy)
   * để engine/chunk chính không mang chuỗi gợi ý; checklist chỉ đọc map.
   * Cạnh điện LIVE nhưng mạch chưa kín cũng có gợi ý "chưa nối dây".
   */
  hintByEdgeId: Map<string, string>;
}

/** Cửa sổ LIVE của self-loop tare sau khi bấm TARE (ms). */
export const TARE_LIVE_WINDOW_MS = 1500;

const nodeIdByAssetId = new Map(NEURAL_DEVICE_NODES.map((n) => [n.assetId, n.id]));

/** Node slug của 1 instance (qua assetId trong topology). */
export function nodeIdOfInstance(inst: SceneInstance): string | undefined {
  return nodeIdByAssetId.get(inst.assetId);
}

function onTable(inst: SceneInstance): boolean {
  return inst.visible === true && inst.instanceState.attachmentSlot !== 'shelf';
}

function slot(inst: SceneInstance): string | undefined {
  return inst.instanceState.attachmentSlot;
}

function attachedTo(inst: SceneInstance, other: SceneInstance): boolean {
  return inst.instanceState.attachedToInstanceId === other.instanceId;
}

/** Hai instance có đang gắn vật lý với nhau không (dock 2 chiều). */
function dockedPair(a: SceneInstance, b: SceneInstance): boolean {
  return attachedTo(a, b) || attachedTo(b, a);
}

export function computeLiveEdgeIds(
  signals: readonly IntercomSignalPacket[],
  instances: readonly SceneInstance[],
  _assetsMap?: Map<string, AssetDefinition> | null,
  opts?: LiveEdgeOpts,
): LiveEdgeResult {
  const nowMs = opts?.nowMs ?? Date.now();
  const live = new Set<string>();
  const ready = new Set<string>();
  const liveSignalByEdgeId = new Map<string, IntercomSignalPacket>();
  const hintByEdgeId = new Map<string, string>();

  const byNode = new Map<string, SceneInstance[]>();
  for (const inst of instances) {
    if (!onTable(inst)) continue;
    const nodeId = nodeIdOfInstance(inst);
    if (!nodeId) continue;
    const list = byNode.get(nodeId) ?? [];
    list.push(inst);
    byNode.set(nodeId, list);
  }

  const sigByInstanceType = new Map<string, IntercomSignalPacket>();
  for (const s of signals) sigByInstanceType.set(`${s.sourceInstanceId}:${s.signalType}`, s);
  const sig = (inst: SceneInstance, type: string) =>
    sigByInstanceType.get(`${inst.instanceId}:${type}`);

  const heatingTargets =
    opts?.heatingTargetInstanceIds ??
    new Set(
      instances
        .filter((i) => onTable(i) && i.instanceState.isHeating === true)
        .map((i) => i.instanceId),
    );

  for (const edge of NEURAL_SYNAPSE_EDGES) {
    const sources = byNode.get(edge.source) ?? [];
    const targets = byNode.get(edge.target) ?? [];
    if (sources.length === 0 || targets.length === 0) continue; // OFF

    let liveSignal: IntercomSignalPacket | undefined;
    let isLive = false;

    outer: for (const src of sources) {
      for (const tgt of targets) {
        const hit = pairIsLive(edge, src, tgt, sig, heatingTargets, opts, nowMs);
        if (hit.live) {
          isLive = true;
          liveSignal = hit.signal;
          break outer;
        }
      }
    }

    if (isLive) {
      live.add(edge.id);
      if (liveSignal) liveSignalByEdgeId.set(edge.id, liveSignal);
      // Cạnh điện LIVE = cấp áp; mạch chưa kín vẫn cần gợi ý nối dây.
      if (
        (edge.type === 'electrical_interlock' || edge.type === 'electrical_terminal') &&
        liveSignal?.circuitClosed === false
      ) {
        hintByEdgeId.set(
          edge.id,
          'Nguồn đang cấp áp nhưng mạch chưa kín — chưa nối dây PSU tới thiết bị (hoặc dây quá dài).',
        );
      }
    } else {
      ready.add(edge.id);
      hintByEdgeId.set(edge.id, missingHintFor(edge, sources, signals));
    }
  }

  return { live, ready, liveSignalByEdgeId, hintByEdgeId };
}

/** Lý do chưa kích hoạt theo loại cạnh + trạng thái thật (N-4). */
function missingHintFor(
  edge: NeuralSynapseEdge,
  sources: SceneInstance[],
  signals: readonly IntercomSignalPacket[],
): string {
  if (edge.type === 'electrical_interlock' || edge.type === 'electrical_terminal') {
    const volt = signals.find(
      (s) => s.signalType === 'VOLTAGE_VOLT' && sources.some((i) => i.instanceId === s.sourceInstanceId),
    );
    if (!volt) return 'Hộp nguồn đã có trên bàn nhưng chưa bật nguồn — bật công tắc PSU rồi thử lại.';
    return 'Nguồn đang cấp áp nhưng thiết bị đích chưa sẵn sàng nhận.';
  }
  if (edge.type === 'thermal_exchange' && edge.source === 'alcohol-lamp') {
    const lampOn = sources.some((i) => i.instanceState.isFlameLit === true);
    return lampOn
      ? 'Đèn đang cháy nhưng vật chưa nóng lên — vật chưa ở trên lửa (chưa được đun).'
      : 'Đèn cồn đã có trên bàn nhưng chưa cháy — châm lửa đèn rồi thử lại.';
  }
  if (edge.id === 'SYN-THM-BKR') {
    return 'Nhiệt kế đã có trên bàn nhưng chưa cắm trong cốc — cắm nhiệt kế vào cốc để đo.';
  }
  if (edge.type === 'thermal_exchange') {
    return 'Đồng hồ đã có trên bàn nhưng chưa chạy — bấm Bắt đầu trên đồng hồ.';
  }
  if (edge.type === 'mechanical_support') {
    if (edge.id === 'SYN-WGT-LEV' || edge.id === 'SYN-RUL-GCY') {
      return 'Đủ đồ nhưng cạnh này chưa có tín hiệu khối lượng riêng — cân chưa báo số cho đích này.';
    }
    return 'Vật đã có trên bàn nhưng chưa đặt lên đĩa cân — đặt vật lên đĩa cân để cân báo số.';
  }
  if (edge.type === 'mechanical_hook') {
    return 'Vật đã có trên bàn nhưng chưa móc vào lực kế — móc vật vào khuyên lực kế.';
  }
  if (edge.type === 'mechanical_clamp') {
    return 'Đủ đồ nhưng vật chưa được kẹp — kẹp vật vào mỏ đo / giá đỡ.';
  }
  if (edge.type === 'mechanical_rail' || edge.type === 'optical_carrier') {
    return 'Đủ đồ nhưng thiết bị chưa gá lên ray quang học — gá thiết bị lên ray.';
  }
  if (edge.type === 'optical_alignment' || edge.type === 'optical_refraction') {
    if (edge.source === 'magnifying-glass') {
      return 'Đủ đồ — kính lúp sẵn sàng soi, cạnh này không có tín hiệu sáng riêng.';
    }
    return 'Đủ đồ nhưng chưa có tia sáng — bật đèn/laser và gá đúng trên ray.';
  }
  if (edge.type === 'submersion' || edge.type === 'buoyancy_force') {
    return 'Đủ đồ nhưng vật chưa chìm trong chất lỏng — thả vật chìm vào bình/ống đong.';
  }
  if (edge.type === 'fluid_spout' || edge.type === 'fluid_receptacle') {
    return 'Đủ đồ nhưng chưa có dòng chảy — rót chất lỏng để mức trong bình đích thay đổi.';
  }
  if (edge.type === 'calibration_zero') {
    return 'Cân đã sẵn sàng — bấm TARE để trừ bì.';
  }
  return 'Đủ đồ nhưng chưa kích hoạt.';
}

function pairIsLive(
  edge: NeuralSynapseEdge,
  src: SceneInstance,
  tgt: SceneInstance,
  sig: (inst: SceneInstance, type: string) => IntercomSignalPacket | undefined,
  heatingTargets: ReadonlySet<string>,
  opts: LiveEdgeOpts | undefined,
  nowMs: number,
): { live: boolean; signal?: IntercomSignalPacket } {
  switch (edge.type) {
    case 'calibration_zero': {
      // Self-loop tare: LIVE 1,5 s sau khi tare thật sự áp dụng.
      const at = opts?.lastTareAtMsByInstanceId?.get(src.instanceId);
      return { live: at !== undefined && nowMs - at >= 0 && nowMs - at <= TARE_LIVE_WINDOW_MS };
    }
    case 'electrical_interlock':
    case 'electrical_terminal': {
      // LIVE = nguồn đang cấp áp (VOLTAGE_VOLT từ PSU nguồn). Đèn sáng hay
      // chưa do solver C2 quyết — popup hiện circuitClosed riêng.
      const s = sig(src, 'VOLTAGE_VOLT');
      return { live: Boolean(s), signal: s };
    }
    case 'thermal_exchange': {
      if (edge.source === 'alcohol-lamp') {
        // Solver-driven (§1.3/QĐ-49): đèn cháy + đích đang được đun thật.
        const flame = sig(src, 'TEMPERATURE_C');
        const burning = Boolean(flame) || src.instanceState.isFlameLit === true;
        return { live: burning && heatingTargets.has(tgt.instanceId), signal: flame };
      }
      if (edge.id === 'SYN-THM-BKR') {
        const s = sig(src, 'TEMPERATURE_C');
        return {
          live: slot(src) === 'inside-vessel' && attachedTo(src, tgt) && Boolean(s),
          signal: s,
        };
      }
      // SYN-STW-THM / SYN-STW-ALC: đồng hồ đang chạy (isTimerRunning, V64).
      return { live: src.instanceState.isTimerRunning === true };
    }
    case 'mechanical_support': {
      // V67-01: SYN-WGT-LEV + SYN-RUL-GCY đích không phát MASS_VALUE → READY-only.
      if (edge.id === 'SYN-WGT-LEV' || edge.id === 'SYN-RUL-GCY') return { live: false };
      const s = sig(tgt, 'MASS_VALUE');
      return {
        live: Boolean(s) && slot(src) === 'balance-pan' && attachedTo(src, tgt),
        signal: s,
      };
    }
    case 'mechanical_hook': {
      const s = sig(tgt, 'FORCE_NEWTON');
      return {
        live: Boolean(s) && slot(src) === 'dynamometer-hook' && attachedTo(src, tgt),
        signal: s,
      };
    }
    case 'mechanical_clamp': {
      // Không có tín hiệu kẹp trong engine — trạng thái dock là kích hoạt.
      const clamped =
        (slot(src) === 'caliper-jaws' && attachedTo(src, tgt)) ||
        (slot(tgt) === 'caliper-jaws' && attachedTo(tgt, src)) ||
        (slot(tgt) === 'retort-clamp' && attachedTo(tgt, src)) ||
        (slot(src) === 'retort-clamp' && attachedTo(src, tgt));
      return { live: clamped };
    }
    case 'mechanical_rail': {
      return { live: slot(src) === 'optical-bench-rail' };
    }
    case 'optical_carrier': {
      return { live: slot(tgt) === 'optical-bench-rail' };
    }
    case 'optical_alignment':
    case 'optical_refraction': {
      // Kính lúp không có tín hiệu trong engine → READY-only (không giả vờ live).
      if (edge.source === 'magnifying-glass') return { live: false };
      const s = sig(src, 'LIGHT_RAY');
      if (!s) return { live: false };
      // Đầu thuộc ray phải đang gá trên ray (trừ laser SYN-LSR-SLB: tia tự do).
      const railOk =
        edge.id === 'SYN-LSR-SLB' ||
        slot(src) === 'optical-bench-rail' ||
        slot(tgt) === 'optical-bench-rail' ||
        dockedPair(src, tgt);
      return { live: railOk, signal: s };
    }
    case 'submersion': {
      const s = sig(tgt, 'VOLUME_DISPLACEMENT');
      const submerged = slot(src) === 'inside-vessel' && attachedTo(src, tgt);
      // Bình tràn không phát VOLUME: LIVE theo dock trong chính bình đó.
      return { live: submerged && (Boolean(s) || edge.target === 'overflow-can'), signal: s };
    }
    case 'buoyancy_force': {
      // SYN-DYN-BKR: lực kế nguồn có FORCE + cốc đích trên bàn.
      const s = sig(src, 'FORCE_NEWTON');
      return { live: Boolean(s), signal: s };
    }
    case 'fluid_spout':
    case 'fluid_receptacle': {
      const prev = opts?.prevLiquidLevelMlByInstanceId?.get(tgt.instanceId);
      const cur = tgt.instanceState.liquidLevelMl;
      if (prev === undefined || typeof cur !== 'number') return { live: false };
      return { live: Math.abs(cur - prev) > 1e-9 };
    }
    case 'electromagnetic_induction':
    case 'microscopy_dock': {
      // Không có tín hiệu tương ứng trong engine → READY-only.
      return { live: false };
    }
    default:
      return { live: false };
  }
}

/** Trạng thái 1 cạnh từ kết quả computeLiveEdgeIds. */
export function edgeStateOf(result: LiveEdgeResult, edgeId: string): EdgeLiveState {
  if (result.live.has(edgeId)) return 'live';
  if (result.ready.has(edgeId)) return 'ready';
  return 'off';
}

/**
 * Dây điện có đang "sống" không (§2.5): cạnh điện tương ứng LIVE và 2 đầu
 * dây đúng là instance nguồn/đích của cạnh đó. Dây quá dài (solver coi chưa
 * cắm) không bao giờ live — nơi gọi truyền `tooLong`.
 */
export function isWireLive(
  wire: { from: { instanceId: string }; to: { instanceId: string } },
  liveEdgeIds: ReadonlySet<string>,
  instances: readonly SceneInstance[],
  tooLong = false,
): boolean {
  if (tooLong) return false;
  const byId = new Map(instances.map((i) => [i.instanceId, i]));
  const a = byId.get(wire.from.instanceId);
  const b = byId.get(wire.to.instanceId);
  if (!a || !b) return false;
  const pairNodes = new Set([nodeIdOfInstance(a), nodeIdOfInstance(b)]);
  for (const edge of NEURAL_SYNAPSE_EDGES) {
    if (edge.type !== 'electrical_interlock' && edge.type !== 'electrical_terminal') continue;
    if (!liveEdgeIds.has(edge.id)) continue;
    if (pairNodes.has(edge.source) && pairNodes.has(edge.target)) return true;
  }
  return false;
}

/** Cạnh điện tương ứng của 1 dây (để lấy màu loại), nếu có. */
export function wireLiveEdgeId(
  wire: { from: { instanceId: string }; to: { instanceId: string } },
  liveEdgeIds: ReadonlySet<string>,
  instances: readonly SceneInstance[],
): string | undefined {
  const byId = new Map(instances.map((i) => [i.instanceId, i]));
  const a = byId.get(wire.from.instanceId);
  const b = byId.get(wire.to.instanceId);
  if (!a || !b) return undefined;
  const pairNodes = new Set([nodeIdOfInstance(a), nodeIdOfInstance(b)]);
  return NEURAL_SYNAPSE_EDGES.find(
    (e) =>
      (e.type === 'electrical_interlock' || e.type === 'electrical_terminal') &&
      liveEdgeIds.has(e.id) &&
      pairNodes.has(e.source) &&
      pairNodes.has(e.target),
  )?.id;
}
