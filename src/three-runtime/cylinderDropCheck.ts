/**
 * Vòng 16 §1 (1a) — CYLINDER_DROP_HEAVY qua tay camera: pure helper.
 *
 * Tái dùng ĐÚNG các số của đường chuột (evaluateLabDockingTarget,
 * LabViewport3D.tsx §3 — submersion docking vào ống đong):
 * - XZ < 0.105 m tính từ tâm ống đong;
 * - kiểm tra khẩu độ miệng ống: vật là 'solid-block', hoặc chiều lớn
 *   nhất > 32 mm, hoặc chiều nhỏ nhất > 26 mm → không chui lọt → null
 *   (đường chuột trả về slot 'bench' kèm cảnh báo dùng bình tràn);
 * - đáy trong ống ở y = 0.016 m (pos dock chuột [ox, 0.016, oz]).
 *
 * Helper KHÔNG quyết định ngộ nhận (chỉ trả về verdict hình học);
 * LabViewport3D gọi detectCylinderDropHeavy + tryTriggerMisconceptionOnce
 * như nhánh chuột, rồi dispatch 'openlab:hand-drop-verdict' để App
 * cho vật rơi đúng vào tâm ống (Vòng 16 §1 (1b)).
 */

export const CYLINDER_DOCK_XZ_RADIUS_M = 0.105;
export const CYLINDER_DOCK_BOTTOM_Y_M = 0.016;
export const CYLINDER_APERTURE_MAX_DIM_MM = 32;
export const CYLINDER_APERTURE_MIN_DIM_MM = 26;

export interface HandCylinderDropCandidate {
  instanceId: string;
  positionM: [number, number, number];
  visible: boolean;
  /** Đang cất trên kệ trưng bày (attachmentSlot === 'shelf'). */
  shelved: boolean;
  archetype: string;
}

export interface HandCylinderDropInput {
  releaseX: number;
  releaseZ: number;
  releaseHeightM: number;
  heldBboxWidthMm: number;
  heldBboxDepthMm: number;
  heldArchetype: string;
  /** Vật đang cầm đã gắn vào instance nào (null = chưa gắn). */
  heldAttachedToInstanceId?: string | null;
  cylinders: HandCylinderDropCandidate[];
}

export interface HandCylinderDropVerdict {
  targetInstanceId: string;
  centreX: number;
  centreZ: number;
  /** Quãng rơi = độ cao lúc thả − cao độ đáy bình (0.016 m). */
  dropHeightM: number;
}

/**
 * Detail của event 'openlab:hand-drop-verdict' (LabViewport3D dispatch,
 * App lắng nghe): verdict hình học + id vật đang cầm để App đối chiếu
 * (tránh dùng nhầm verdict của lần thả trước).
 */
export interface HandDropVerdictEventDetail extends HandCylinderDropVerdict {
  instanceId: string;
}

export function decideHandCylinderDrop(
  input: HandCylinderDropInput,
): HandCylinderDropVerdict | null {
  const { releaseX, releaseZ, releaseHeightM } = input;
  if (
    !Number.isFinite(releaseX) ||
    !Number.isFinite(releaseZ) ||
    !Number.isFinite(releaseHeightM)
  ) {
    return null;
  }
  const maxDimMm = Math.max(input.heldBboxWidthMm, input.heldBboxDepthMm);
  const minDimMm = Math.min(input.heldBboxWidthMm, input.heldBboxDepthMm);

  // Ống gần nhất trước (đường chuột duyệt theo thứ tự scene; ở đây
  // chọn ống gần nhất trong bán kính — với 1 ống đong trong phòng
  // thí nghiệm thì hai cách cho cùng kết quả).
  const sorted = [...input.cylinders].sort((a, b) => {
    const da = Math.hypot(releaseX - a.positionM[0], releaseZ - a.positionM[2]);
    const db = Math.hypot(releaseX - b.positionM[0], releaseZ - b.positionM[2]);
    return da - db;
  });
  for (const cyl of sorted) {
    if (!cyl.visible || cyl.shelved) continue;
    if (cyl.archetype !== 'graduated-cylinder') continue;
    const dist = Math.hypot(
      releaseX - cyl.positionM[0],
      releaseZ - cyl.positionM[2],
    );
    if (dist >= CYLINDER_DOCK_XZ_RADIUS_M) continue;
    // Đã ở trong ống này rồi thì không phải lần thả mới.
    if (input.heldAttachedToInstanceId === cyl.instanceId) continue;
    // Kiểm tra khẩu độ — giống hệt đường chuột: khối hộp đặc, hoặc
    // quá khổ miệng ống Ø 28 mm → không chui lọt.
    if (
      input.heldArchetype === 'solid-block' ||
      maxDimMm > CYLINDER_APERTURE_MAX_DIM_MM ||
      minDimMm > CYLINDER_APERTURE_MIN_DIM_MM
    ) {
      return null;
    }
    return {
      targetInstanceId: cyl.instanceId,
      centreX: cyl.positionM[0],
      centreZ: cyl.positionM[2],
      dropHeightM: releaseHeightM - CYLINDER_DOCK_BOTTOM_Y_M,
    };
  }
  return null;
}
