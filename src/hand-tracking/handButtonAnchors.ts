// ---------------------------------------------------------------------------
// Vòng 75: tách khỏi handButtons.ts để chunk chính không gánh builder neo
// (chỉ viewport lazy + modal lazy dùng) — luật tap/hit-test thuần ở lại
// handButtons.ts (handSession phía chunk chính import). Nội dung giữ
// nguyên văn từ handButtons.ts (V61/V67/V68), không đổi hành vi.
// ---------------------------------------------------------------------------
import type { SceneInstance } from '../domain/types';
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
 * Van boolean (stopcock_valve/dispenser_valve_tap) CỐ Ý chưa neo ở GĐ1:
 * profile phễu chiết ghi isStopcockOpen nhưng 3D/App đọc isValveOpen
 * (lệch stateKey có sẵn), còn isValveOpen của bình cấp nước/phễu chiết
 * là cờ hoạt ảnh tạm do App tự đóng sau ~1,15–1,25 s kèm chuyển thể
 * tích thật — toggle tay chỉ bật cờ sẽ hiện dòng chảy mà không chuyển
 * nước (bịa hiện tượng). Cần vòng riêng thống nhất state + chuyển
 * thể tích rồi mới nối; không bịa state tuyến tính cho van.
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
