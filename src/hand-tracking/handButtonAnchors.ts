// ---------------------------------------------------------------------------
// Vòng 75: tách khỏi handButtons.ts để chunk chính không gánh builder neo
// (chỉ viewport lazy + modal lazy dùng) — luật tap/hit-test thuần ở lại
// handButtons.ts (handSession phía chunk chính import). Nội dung giữ
// nguyên văn từ handButtons.ts (V61/V67/V68), không đổi hành vi.
// ---------------------------------------------------------------------------
import type { CircuitWire, SceneInstance } from '../domain/types';
import type { Group } from 'three';
import { Vector3 } from 'three';
import {
  HAND_BUTTON_HIT_RADIUS_M,
  HAND_BUTTON_ROCKER_HALF_HEIGHT_M,
  HAND_BUTTON_ROCKER_HALF_X_M,
  HAND_BUTTON_ROCKER_HALF_Z_M,
  HAND_BUTTON_SPHERE_HALF_HEIGHT_M,
} from './handButtons';
import type {
  HandButtonAnchor,
  HandButtonHitShape,
  HandButtonId,
  HandSliderAnchor,
} from './handButtons';
// GĐ1 14/12/2026: part slider (stateKey/min/max/step) đọc từ
// DeviceControlProfile thật — module này chỉ viewport lazy + modal lazy
// import nên profile không vào chunk chính (cùng lý do tách file V75).
import { getDeviceControlProfile } from '../device-control/DeviceControlProfilesData';
// Iron Man Ngày 3 (21/12/2026): neo cọc dây từ bảng terminal dùng
// chung solver/chuột (AssemblySystem đã ở chunk lazy viewport) +
// neo van từ mesh khóa/vòi thật. Luật thuần ở handWiring.ts.
import {
  CIRCUIT_TERMINALS_BY_ARCHETYPE,
  getTerminalWorldPosition,
} from '../three-runtime/AssemblySystem';
import { terminalKey } from './handWiring';
import type { HandTerminalAnchor, HandValveAnchor } from './handWiring';

/**
 * Cạnh synapse mỗi nút kích hoạt — ID THẬT trong neuralNetworkTopology.ts
 * (đã kiểm chứng bằng grep: 60 cạnh; SynapseKind 16 loại). V67 thắp sáng
 * đúng các cạnh này khi tap.
 *
 * - tare: V67 đã thêm cạnh self-loop SYN-BAL-TAR (calibration_zero,
 *   M0-4 ký Phiên 20) — tap tare thắp cạnh này 1,5 s qua sự kiện openlab:tare.
 * - lamp-beam-mode: chỉ 2 cạnh quang học ra khỏi đèn; SYN-OLP-OBN là ray
 *   cơ học (đèn gắn trên ray) — đổi chế độ chùm tia không kích hoạt nó.
 * - burner-flame: V67 đã thêm SYN-ALC-BKR (đèn → cốc 250 ml, đường đun
 *   WF-11); chỉ thắp cạnh có đích đang được đun thật (solver-driven).
 */
export const HAND_BUTTON_SYNAPSE_EDGES: Record<HandButtonId, string[]> = {
  tare: ['SYN-BAL-TAR'],
  // Vòng 68: topology không có cạnh nguồn cân — SYN-BAL-TAR là cạnh
  // tare, không gán nhầm cho nút nguồn, không bịa ID.
  'balance-power': [],
  'psu-power': ['SYN-PSU-OLP', 'SYN-PSU-DMM'],
  'psu-voltage': ['SYN-PSU-OLP', 'SYN-PSU-DMM'],
  'lamp-beam-mode': ['SYN-OLP-FOB', 'SYN-OLP-PRM'],
  'laser-beam-0': ['SYN-LSR-SLB'],
  'laser-beam-1': ['SYN-LSR-SLB'],
  'laser-beam-2': ['SYN-LSR-SLB'],
  'burner-flame': ['SYN-ALC-DSH', 'SYN-ALC-DST', 'SYN-ALC-TUB', 'SYN-ALC-BKR'],
  // Vòng 75: topology chưa có cạnh cổng quang — không bịa ID (tiền lệ
  // balance-power V68); V79 nối mạng nơ-ron sẽ bổ sung cạnh thật.
  'photogate-release': [],
  'photogate-reset': [],
};

const SPHERE_SHAPE: HandButtonHitShape = {
  kind: 'sphere',
  radiusM: HAND_BUTTON_HIT_RADIUS_M,
  halfHeightM: HAND_BUTTON_SPHERE_HALF_HEIGHT_M,
};
const ROCKER_BOX_SHAPE: HandButtonHitShape = {
  kind: 'box',
  halfXM: HAND_BUTTON_ROCKER_HALF_X_M,
  halfZM: HAND_BUTTON_ROCKER_HALF_Z_M,
  halfHeightM: HAND_BUTTON_ROCKER_HALF_HEIGHT_M,
};

/**
 * Tính neo nút từ scene graph — viewport gọi sau mỗi lần sync instance
 * (vật dời/xoay → neo xoay theo, không hardcode tọa độ bàn — thiết kế
 * §1.3). Chỉ nút của instance đang ở TRÊN BÀN (attachmentSlot 'bench');
 * nút của vật trên kệ không bấm được bằng tay (ngoài tầm với — RS-S-2).
 * Một nút có nhiều mesh mang cùng tag (rocker PSU ×4, núm PSU ×3, núm đèn
 * ×7) thì chỉ lấy mesh đầu tiên tìm được — vị trí lệch nhau vài mm, không
 * đáng kể so với cầu r = 26 mm.
 */
export function buildHandButtonAnchors(
  instances: readonly SceneInstance[],
  getArchetype: (inst: SceneInstance) => string | undefined,
  getGroup: (instanceId: string) => Group | undefined,
  benchSurfaceY: number,
): HandButtonAnchor[] {
  const out: HandButtonAnchor[] = [];
  const seen = new Set<string>();
  const v = new Vector3();
  const push = (
    buttonId: HandButtonId,
    inst: SceneInstance,
    mesh: { getWorldPosition(target: Vector3): Vector3 },
    shape: HandButtonHitShape,
  ): void => {
    const key = `${inst.instanceId}:${buttonId}`;
    if (seen.has(key)) return;
    seen.add(key);
    mesh.getWorldPosition(v);
    out.push({
      buttonId,
      instanceId: inst.instanceId,
      x: v.x,
      heightM: v.y - benchSurfaceY,
      z: v.z,
      yawRad: inst.transform.rotationRad[1],
      shape,
      synapseEdgeIds: HAND_BUTTON_SYNAPSE_EDGES[buttonId],
    });
  };
  for (const inst of instances) {
    if (!inst.visible || inst.instanceState.attachmentSlot !== 'bench') continue;
    const group = getGroup(inst.instanceId);
    if (!group) continue;
    group.updateWorldMatrix(true, true);
    const arch = getArchetype(inst);
    if (arch === 'electronic-balance') {
      const m = group.getObjectByName('tare_button_3d');
      if (m) push('tare', inst, m, SPHERE_SHAPE);
      // Vòng 68: nhóm tap-3D thứ 7 — nút nguồn cân (cầu r = 0,026 m
      // như tare; cân trên kệ không neo vì điều kiện bench ở trên).
      const pm = group.getObjectByName('power_button_3d');
      if (pm) push('balance-power', inst, pm, SPHERE_SHAPE);
    } else if (arch === 'optical-power-supply') {
      group.traverse((o) => {
        const a = (o as { userData?: Record<string, unknown> }).userData
          ?.opticalInteractiveAction;
        if (a === 'toggle-psu-power') push('psu-power', inst, o, SPHERE_SHAPE);
        else if (a === 'cycle-psu-voltage') push('psu-voltage', inst, o, SPHERE_SHAPE);
      });
    } else if (arch === 'optical-lamp') {
      group.traverse((o) => {
        if (
          (o as { userData?: Record<string, unknown> }).userData
            ?.opticalInteractiveAction === 'cycle-lamp-beam-mode'
        ) {
          push('lamp-beam-mode', inst, o, SPHERE_SHAPE);
        }
      });
    } else if (arch === 'laser-source') {
      group.traverse((o) => {
        const idx = (o as { userData?: Record<string, unknown> }).userData
          ?.laserBeamIndex;
        if (typeof idx === 'number' && idx >= 0 && idx <= 2) {
          push(`laser-beam-${idx}` as HandButtonId, inst, o, ROCKER_BOX_SHAPE);
        }
      });
    } else if (arch === 'alcohol-burner') {
      const m = group.getObjectByName('burner_glass_reservoir');
      if (m) push('burner-flame', inst, m, SPHERE_SHAPE);
    }
    // Vòng 75: neo nút photogate (chốt thả/reset) do viewport bổ sung
    // (chunk lazy) — giữ module này nhẹ phía chunk chính.
  }
  return out;
}

/**
 * GĐ1 P1-1 14/12/2026 — neo tay cầm slider từ scene graph (cùng mẫu
 * buildHandButtonAnchors): chỉ instance trên bàn, tâm neo = mesh tay cầm
 * thật (part.nodeName của profile, biến trở là 'knob'), trục tăng giá trị
 * = local +X xoay theo yaw instance (three rotation.y: +X → (cos, −sin)
 * trên XZ), hành trình travelM = bề rộng ray thật 'rheostat_rail'
 * (geometry.parameters.width, ProceduralLabModels) — thiếu mesh/ray/part
 * thì KHÔNG tạo neo (fail-closed, không bịa hành trình/stateKey).
 * stateKey/min/max/step lấy nguyên từ part 'rheostat_slider' của
 * DeviceControlProfile (đúng số chuột inspector dùng).
 *
 * Van boolean: GĐ1 cố ý chưa neo vì lệch stateKey + cờ hoạt ảnh bịa
 * hiện tượng; Iron Man Ngày 3 (21/12/2026) đã thống nhất khóa chuẩn
 * isValveOpen + transition chuyển thể tích bảo toàn phía App nên neo
 * van ở buildHandValveAnchors dưới đây (tay chỉ gửi ý định toggle).
 */
export function buildHandSliderAnchors(
  instances: readonly SceneInstance[],
  getArchetype: (inst: SceneInstance) => string | undefined,
  getGroup: (instanceId: string) => Group | undefined,
  benchSurfaceY: number,
): HandSliderAnchor[] {
  const profile = getDeviceControlProfile('rheostat');
  const part = profile?.parts.find((p) => p.partId === 'rheostat_slider');
  if (
    !part ||
    part.controlType !== 'slider' ||
    typeof part.limits?.min !== 'number' ||
    typeof part.limits?.max !== 'number'
  ) {
    return [];
  }
  const out: HandSliderAnchor[] = [];
  const v = new Vector3();
  for (const inst of instances) {
    if (!inst.visible || inst.instanceState.attachmentSlot !== 'bench') continue;
    if (getArchetype(inst) !== 'rheostat') continue;
    const group = getGroup(inst.instanceId);
    if (!group) continue;
    group.updateWorldMatrix(true, true);
    const knob = group.getObjectByName(part.nodeName);
    const rail = group.getObjectByName('rheostat_rail') as
      | { geometry?: { parameters?: { width?: number } } }
      | undefined;
    const travelM = rail?.geometry?.parameters?.width;
    if (!knob || typeof travelM !== 'number' || !(travelM > 0)) continue;
    knob.getWorldPosition(v);
    const yaw = inst.transform.rotationRad[1] ?? 0;
    out.push({
      sliderId: part.partId,
      instanceId: inst.instanceId,
      stateKey: part.stateKey,
      x: v.x,
      heightM: v.y - benchSurfaceY,
      z: v.z,
      axis: [Math.cos(yaw), 0, -Math.sin(yaw)],
      travelM,
      min: part.limits.min,
      max: part.limits.max,
      step: part.limits.step,
    });
  }
  return out;
}

/**
 * Iron Man Ngày 3 — neo cọc nối dây từ bảng terminal dùng chung
 * (CIRCUIT_TERMINALS_BY_ARCHETYPE + yaw instance, cùng nguồn solver
 * và chuột; không hardcode tọa độ bàn). Chỉ instance visible trên
 * bàn. wiredToKeys suy từ scene.circuitWires hiện tại để luật trùng
 * dây/tap tháo đọc đúng trạng thái thật.
 */
export function buildHandTerminalAnchors(
  instances: readonly SceneInstance[],
  getArchetype: (inst: SceneInstance) => string | undefined,
  benchSurfaceY: number,
  circuitWires: readonly CircuitWire[],
): HandTerminalAnchor[] {
  const out: HandTerminalAnchor[] = [];
  for (const inst of instances) {
    if (!inst.visible || inst.instanceState.attachmentSlot !== 'bench') continue;
    const arch = getArchetype(inst);
    if (!arch) continue;
    const specs = CIRCUIT_TERMINALS_BY_ARCHETYPE[arch];
    if (!specs) continue;
    for (const spec of specs) {
      const pos = getTerminalWorldPosition(inst, spec.terminalId, arch);
      if (!pos) continue;
      const wiredToKeys: string[] = [];
      for (const w of circuitWires) {
        if (w.from.instanceId === inst.instanceId && w.from.terminalId === spec.terminalId) {
          wiredToKeys.push(terminalKey(w.to.instanceId, w.to.terminalId));
        } else if (w.to.instanceId === inst.instanceId && w.to.terminalId === spec.terminalId) {
          wiredToKeys.push(terminalKey(w.from.instanceId, w.from.terminalId));
        }
      }
      out.push({
        instanceId: inst.instanceId,
        terminalId: spec.terminalId,
        polarity: spec.polarity,
        labelShortVi: spec.labelShortVi,
        x: pos[0],
        heightM: pos[1] - benchSurfaceY,
        z: pos[2],
        wiredToKeys,
      });
    }
  }
  return out;
}

/**
 * Iron Man Ngày 3 — neo van boolean từ mesh thật: khóa phễu chiết
 * 'handle' (ProceduralLabModels separatory-funnel), vòi bình cấp
 * nước 'plunger' (water-dispenser). Thiếu mesh = không neo
 * (fail-closed). Bình tràn KHÔNG neo: isValveOpen ở đó là cờ hoạt
 * ảnh tràn suy ra, không phải van điều khiển được.
 */
export function buildHandValveAnchors(
  instances: readonly SceneInstance[],
  getArchetype: (inst: SceneInstance) => string | undefined,
  getGroup: (instanceId: string) => Group | undefined,
  benchSurfaceY: number,
): HandValveAnchor[] {
  const out: HandValveAnchor[] = [];
  const v = new Vector3();
  for (const inst of instances) {
    if (!inst.visible || inst.instanceState.attachmentSlot !== 'bench') continue;
    const arch = getArchetype(inst);
    const spec =
      arch === 'separatory-funnel'
        ? { valveId: 'stopcock_valve' as const, meshName: 'handle' }
        : arch === 'water-dispenser'
          ? { valveId: 'dispenser_valve_tap' as const, meshName: 'plunger' }
          : null;
    if (!spec) continue;
    const group = getGroup(inst.instanceId);
    if (!group) continue;
    group.updateWorldMatrix(true, true);
    const mesh = group.getObjectByName(spec.meshName);
    if (!mesh) continue;
    mesh.getWorldPosition(v);
    out.push({
      valveId: spec.valveId,
      instanceId: inst.instanceId,
      x: v.x,
      heightM: v.y - benchSurfaceY,
      z: v.z,
    });
  }
  return out;
}
