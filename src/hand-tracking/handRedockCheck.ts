/**
 * Vòng 30a (GĐ5a) — Verdict gắn lại (re-dock) cho tay camera.
 *
 * Khi tay buông (hoặc đưa vật đã tách lại gần) một vật con, viewport hỏi
 * helper thuần này: điểm thả có nằm trên một dock hợp lệ không — miệng
 * bình ('inside-vessel'), đĩa cân ('balance-pan'), móc lực kế
 * ('dynamometer-hook'). Ngưỡng TÁI DÙNG ĐÚNG SỐ DOCK CHUỘT trong
 * evaluateLabDockingTarget (LabViewport3D.tsx) để tay và chuột dock giống
 * nhau (§3.5 thiết kế GĐ5): inside-vessel XZ < 0,105 m, balance-pan
 * < 0,165 m từ tâm đĩa, dynamometer-hook < 0,105 m từ tâm móc; kẹp khẩu
 * độ ống đong 32/26 mm cho vật không phải nhiệt kế.
 *
 * Thứ tự ưu tiên lúc đáp (thiết kế GĐ5 §3.5 + Vòng 29): verdict dock ống
 * đong của Vòng 16 (specimen) > verdict gắn lại này > R10 free landing
 * (Vòng 29) > hành vi cũ. App chỉ gọi khi KHÔNG có verdict ống đong.
 *
 * Thuần: không chạm DOM / scene / registry. Viewport truyền vào
 * heldCanSubmerge (từ htmlEquipmentModuleRegistry — cùng nguồn chuột dùng
 * cho isSpecimenOrWeight) và danh sách target (vị trí + archetype + góc
 * xoay). Chạy: npx tsx scripts/verify-vong30-hand-gd5.ts
 */

import type { PhysicalDockTargetSlot } from '../domain/types';
import {
  PHOTOGATE_NOTCH_A_X_M,
  PHOTOGATE_NOTCH_B_X_M,
  PHOTOGATE_RELEASE_X_M,
  photogateSurfaceYM,
} from '../three-runtime/photogateRun';

/** Slot gắn lại mà tay có thể dock vào lúc buông (tập con của dock chuột). */
export type HandRedockSlot =
  // Vòng 81: vòi bình cấp nước — chuột §0A/0B có từ lâu, tay thiếu hẳn
  // nên bình chia độ/cốc đưa tới vòi không bao giờ vào khớp lấy nước.
  | 'dispenser-outlet'
  | 'inside-vessel'
  | 'balance-pan'
  | 'dynamometer-hook'
  // Vòng 75: cổng quang vào khấc máng / bi vào điểm giữ — verdict mang
  // thêm gateId ('A' | 'B' | 'hold') để phân biệt khấc (xem toDockSlot).
  | 'photogate-notch';

/** Một target có thể dock — bình, cân, lực kế đang ở trên bàn. */
export interface HandRedockTargetInput {
  instanceId: string;
  /** Archetype thủ tục từ catalog (beaker-250, electronic-balance, …). */
  archetype: string;
  /** Tâm vật trên bàn (m). */
  x: number;
  z: number;
  /** Góc xoay yaw (rad) — đĩa cân lệch khỏi tâm vật 2 cm theo hướng này. */
  rotationRadY: number;
  visible: boolean;
  /** Đang ở trên kệ (shelf) → không dock được. */
  shelved: boolean;
}

export interface HandRedockInput {
  /** instanceId vật đang cầm — echo vào verdict để App kiểm đúng vật. */
  heldInstanceId: string;
  /** Điểm thả tay (m, trên mặt bàn). */
  dropX: number;
  dropZ: number;
  /** Độ cao vật lúc buông (m, trên mặt bàn) — ghi vào verdict để App tính quãng rơi. */
  heightM: number;
  /** kind catalog của vật đang cầm ('specimen' / 'equipment'). */
  heldKind: string;
  /** Archetype thủ tục của vật đang cầm. */
  heldArchetype: string;
  /**
   * Vòng 75: assetId vật đang cầm — phân biệt cổng A (PHO-0001) / cổng B
   * (PHO-0002) vì cùng archetype 'photogate-sensor'; đảo A/B không snap
   * vào khấc sai. Thiếu → cổng không dock được (an toàn).
   */
  heldAssetId?: string;
  /** Module HTML của vật có canSubmergeInVessel không (chuột dùng cùng cờ). */
  heldCanSubmerge: boolean;
  /**
   * Vòng 81: module HTML của vật có canHoldLiquid không (chuột dùng cùng
   * cờ cho isWaterReceivingVessel §0A). Thiếu → false (chỉ archetype bình
   * chứa chuẩn mới hứng nước được — an toàn, không tự khớp).
   */
  heldCanHoldLiquid?: boolean;
  /**
   * Vòng 81: yaw của vật đang cầm — chiều ngược §0B (cầm bình cấp nước
   * đưa vòi tới miệng bình) cần hướng vòi của chính vật cầm. Thiếu → 0.
   */
  heldRotationRadY?: number;
  /** Bề rộng / sâu bbox vật đang cầm (mm) — kẹp khẩu độ ống đong. */
  heldBboxWidthMm: number;
  heldBboxDepthMm: number;
  targets: HandRedockTargetInput[];
}

/**
 * Vòng 58 đòn 1 (đĩa ma lên cao độ đáp): cao độ đáp (m, trên mặt bàn)
 * theo slot gắn lại — MỘT nguồn sự thật cho cả phép tính rơi
 * (createHandDropSession) lẫn đĩa ma dự đoán lúc đang cầm. Giá trị giữ
 * nguyên số Vòng 30a đã dùng trong phép tính rơi: miệng bình 0,016 m /
 * đĩa cân 0,068 m / móc lực kế 0,025 m — không đổi luật dock, chỉ thêm
 * tín hiệu hiển thị.
 */
export function handRedockLandingYM(
  slot: HandRedockSlot,
  gateId?: 'A' | 'B' | 'hold',
): number {
  if (slot === 'photogate-notch') {
    // Vòng 75: đáy cổng/bi đáp trên mặt máng tại khấc/điểm giữ.
    return photogateSurfaceYM(
      gateId === 'B'
        ? PHOTOGATE_NOTCH_B_X_M
        : gateId === 'hold'
          ? PHOTOGATE_RELEASE_X_M
          : PHOTOGATE_NOTCH_A_X_M,
    );
  }
  // Vòng 81: dispenser-outlet đáp y = 0,005 m (đúng pos chuột §0A).
  return slot === 'balance-pan' ? 0.068 : slot === 'dynamometer-hook' ? 0.025 : slot === 'dispenser-outlet' ? 0.005 : 0.016;
}

export interface HandRedockVerdict {
  /** instanceId vật đang cầm (echo từ input — App chỉ nhận đúng vật). */
  instanceId: string;
  slot: HandRedockSlot;
  /** Vòng 75: khấc đích khi slot='photogate-notch' ('A'/'B' cổng, 'hold' bi). */
  gateId?: 'A' | 'B' | 'hold';
  targetInstanceId: string;
  /** Tâm dock (m) — App truyền vào handlePhysicalDockInteraction. */
  centreX: number;
  centreZ: number;
  dropHeightM: number;
}

/** Ngưỡng dock chuột (evaluateLabDockingTarget) — tái dùng đúng số. */
export const HAND_REDOCK_VESSEL_RADIUS_M = 0.105;
export const HAND_REDOCK_PAN_RADIUS_M = 0.165;
export const HAND_REDOCK_HOOK_RADIUS_M = 0.105;
/** Khẩu độ ống đong: vật đặc > 32 mm (chiều lớn) hoặc > 26 mm (chiều nhỏ) không lọt. */
export const HAND_REDOCK_CYLINDER_MAX_DIM_MM = 32;
export const HAND_REDOCK_CYLINDER_MIN_DIM_MM = 26;
/** Đĩa cân lệch khỏi tâm cân 2 cm theo hướng yaw (cùng số chuột). */
export const HAND_REDOCK_PAN_OFFSET_M = 0.02;
/**
 * Vòng 75: ngưỡng snap cổng quang (số khởi điểm, chưa đo — chờ nhiễu Z
 * V58 + tay thật): cổng XZ < 10 mm quanh tâm khấc → dock đúng tâm khấc
 * (s = 0,50 m chính xác); bi XZ < 20 mm quanh điểm giữ → dock điểm giữ.
 * Chuột dùng đúng 2 số này (evaluateLabDockingTarget).
 */
export const HAND_REDOCK_PHOTOGATE_NOTCH_RADIUS_M = 0.01;
export const HAND_REDOCK_PHOTOGATE_HOLD_RADIUS_M = 0.02;
/**
 * Vòng 81: vòi bình cấp nước (chuột §0A/0B, evaluateLabDockingTarget) —
 * vòi lệch khỏi tâm bình 0,095 m theo yaw bình; khớp khi tâm vật chứa
 * < 0,145 m tới vòi HOẶC < 0,155 m tới thân bình. Đúng số chuột, không
 * nới: học sinh vẫn phải đưa tâm bình vào vùng khớp.
 */
export const HAND_REDOCK_DISPENSER_SPOUT_OFFSET_M = 0.095;
export const HAND_REDOCK_DISPENSER_SPOUT_RADIUS_M = 0.145;
export const HAND_REDOCK_DISPENSER_BODY_RADIUS_M = 0.155;

const VESSEL_ARCHETYPES = new Set([
  'beaker-250',
  'erlenmeyer-flask',
  'graduated-cylinder',
  'test-tube',
  // Vòng 81: chuột §3 còn cho vật mẫu/nhiệt kế vào bình tràn, đĩa sứ,
  // bình chưng cất — tay thiếu 3 archetype này nên thả tay bị từ chối
  // trong khi chuột khớp. Bổ sung đúng danh sách chuột.
  'overflow-can',
  'porcelain-dish',
  'distillation-flask',
]);

/** Bình chứa hứng nước được ở vòi (chuột §0A isWaterReceivingVessel). */
const WATER_RECEIVING_ARCHETYPES = new Set([
  'graduated-cylinder',
  'beaker-250',
  'overflow-can',
  'erlenmeyer-flask',
  'porcelain-dish',
]);
/** Archetype bị loại khỏi nhánh canHoldLiquid (đúng danh sách chuột §0A). */
const CAN_HOLD_LIQUID_EXCLUDED = new Set([
  'lever-balance-apparatus',
  'spring-dynamometer',
  'vernier-caliper',
  'retort-stand',
]);

/** Archetype vật nặng/đặc mà chuột cho chui vào bình (cùng danh sách chuột). */
const DOCKABLE_WEIGHT_ARCHETYPES = new Set([
  'calibration-weight',
  'solid-cylinder',
  'solid-sphere',
  'solid-block',
  'hollow-cylinder',
]);

/**
 * Vật đang cầm có được chui vào bình không — đúng điều kiện chuột:
 * nhiệt kế, hoặc kind 'specimen', hoặc vật nặng/đặc, hoặc module HTML
 * cho phép nhúng (canSubmergeInVessel). Giấy pH (ph-indicator-strip)
 * đi qua cờ canSubmerge; cành cây (plant-twig-*) đi qua kind 'specimen'.
 */
export function canRedockIntoVessel(
  heldKind: string,
  heldArchetype: string,
  heldCanSubmerge: boolean,
): boolean {
  return (
    heldArchetype === 'thermometer' ||
    heldKind === 'specimen' ||
    DOCKABLE_WEIGHT_ARCHETYPES.has(heldArchetype) ||
    heldCanSubmerge
  );
}

/**
 * Tìm dock hợp lệ gần nhất tại điểm thả. Trả về null khi không có dock
 * nào (buông tự do → App dùng R10 free landing). Khi nhiều target cùng
 * khớp, chọn khoảng cách XZ nhỏ nhất; hòa thì ưu tiên inside-vessel
 * trước balance-pan trước dynamometer-hook (đúng thứ tự nhánh chuột).
 */
export function checkHandRedock(
  input: HandRedockInput,
): HandRedockVerdict | null {
  const { dropX, dropZ, heightM } = input;
  let best: { verdict: HandRedockVerdict; distM: number; rank: number } | null =
    null;
  // Chọn ứng viên tốt hơn (thuần — trả về best mới thay vì gán qua closure:
  // TS không cập nhật narrowing của biến ngoài khi gán trong closure).
  const consider = (
    current: {
      verdict: HandRedockVerdict;
      distM: number;
      rank: number;
    } | null,
    verdict: HandRedockVerdict,
    distM: number,
    rank: number,
  ): { verdict: HandRedockVerdict; distM: number; rank: number } | null => {
    if (
      !current ||
      distM < current.distM - 1e-9 ||
      (Math.abs(distM - current.distM) <= 1e-9 && rank < current.rank)
    ) {
      return { verdict, distM, rank };
    }
    return current;
  };

  for (const t of input.targets) {
    if (!t.visible || t.shelved) continue;
    // (0A) Vòng 81: vòi bình cấp nước — vật chứa hứng nước (chuột §0A).
    // Tâm dock = điểm vòi; App dock 'dispenser-outlet' xả nước như chuột.
    if (t.archetype === 'water-dispenser') {
      const isReceiving =
        WATER_RECEIVING_ARCHETYPES.has(input.heldArchetype) ||
        (input.heldCanHoldLiquid === true &&
          !CAN_HOLD_LIQUID_EXCLUDED.has(input.heldArchetype));
      if (isReceiving) {
        const spoutX =
          t.x + Math.cos(t.rotationRadY) * HAND_REDOCK_DISPENSER_SPOUT_OFFSET_M;
        const spoutZ =
          t.z - Math.sin(t.rotationRadY) * HAND_REDOCK_DISPENSER_SPOUT_OFFSET_M;
        const distToSpout = Math.hypot(dropX - spoutX, dropZ - spoutZ);
        const distToBody = Math.hypot(dropX - t.x, dropZ - t.z);
        if (
          distToSpout < HAND_REDOCK_DISPENSER_SPOUT_RADIUS_M ||
          distToBody < HAND_REDOCK_DISPENSER_BODY_RADIUS_M
        ) {
          best = consider(
            best,
            {
              instanceId: input.heldInstanceId,
              slot: 'dispenser-outlet',
              targetInstanceId: t.instanceId,
              centreX: spoutX,
              centreZ: spoutZ,
              dropHeightM: heightM,
            },
            Math.min(distToSpout, distToBody),
            -1,
          );
        }
      }
      continue;
    }
    // (0B) Vòng 81: chiều ngược — cầm bình cấp nước đưa vòi tới miệng
    // bình chứa (chuột §0B). Tâm dock = vị trí bình cấp nước sao cho vòi
    // nằm đúng trên tâm bình chứa.
    if (
      input.heldArchetype === 'water-dispenser' &&
      WATER_RECEIVING_ARCHETYPES.has(t.archetype)
    ) {
      const heldRotY = input.heldRotationRadY ?? 0;
      const desiredX =
        t.x - Math.cos(heldRotY) * HAND_REDOCK_DISPENSER_SPOUT_OFFSET_M;
      const desiredZ =
        t.z + Math.sin(heldRotY) * HAND_REDOCK_DISPENSER_SPOUT_OFFSET_M;
      const dist = Math.hypot(dropX - desiredX, dropZ - desiredZ);
      const distDirect = Math.hypot(dropX - t.x, dropZ - t.z);
      if (
        dist < HAND_REDOCK_DISPENSER_SPOUT_RADIUS_M ||
        distDirect < HAND_REDOCK_DISPENSER_BODY_RADIUS_M
      ) {
        best = consider(
          best,
          {
            instanceId: input.heldInstanceId,
            slot: 'dispenser-outlet',
            targetInstanceId: t.instanceId,
            centreX: desiredX,
            centreZ: desiredZ,
            dropHeightM: heightM,
          },
          Math.min(dist, distDirect),
          -1,
        );
      }
      continue;
    }
    // (1) Miệng bình — inside-vessel.
    if (VESSEL_ARCHETYPES.has(t.archetype)) {
      if (
        canRedockIntoVessel(
          input.heldKind,
          input.heldArchetype,
          input.heldCanSubmerge,
        )
      ) {
        const dx = dropX - t.x;
        const dz = dropZ - t.z;
        const distM = Math.sqrt(dx * dx + dz * dz);
        if (distM < HAND_REDOCK_VESSEL_RADIUS_M) {
          // Kẹp khẩu độ ống đong (chuột): vật không phải nhiệt kế mà to
          // hơn miệng ống thì không lọt — bỏ qua target này.
          if (
            t.archetype === 'graduated-cylinder' &&
            input.heldArchetype !== 'thermometer'
          ) {
            const maxDim = Math.max(
              input.heldBboxWidthMm,
              input.heldBboxDepthMm,
            );
            const minDim = Math.min(
              input.heldBboxWidthMm,
              input.heldBboxDepthMm,
            );
            if (
              maxDim > HAND_REDOCK_CYLINDER_MAX_DIM_MM ||
              minDim > HAND_REDOCK_CYLINDER_MIN_DIM_MM
            ) {
              continue;
            }
          }
          best = consider(
            best,
            {
              instanceId: input.heldInstanceId,
              slot: 'inside-vessel',
              targetInstanceId: t.instanceId,
              centreX: t.x,
              centreZ: t.z,
              dropHeightM: heightM,
            },
            distM,
            0,
          );
        }
      }
      continue;
    }
    // (2) Đĩa cân — balance-pan (chuột không giới hạn loại vật cầm).
    if (t.archetype === 'electronic-balance') {
      const panX = t.x - Math.sin(t.rotationRadY) * HAND_REDOCK_PAN_OFFSET_M;
      const panZ = t.z - Math.cos(t.rotationRadY) * HAND_REDOCK_PAN_OFFSET_M;
      const dx = dropX - panX;
      const dz = dropZ - panZ;
      const distM = Math.sqrt(dx * dx + dz * dz);
      if (distM < HAND_REDOCK_PAN_RADIUS_M) {
        best = consider(
          best,
          {
            instanceId: input.heldInstanceId,
            slot: 'balance-pan',
            targetInstanceId: t.instanceId,
            centreX: panX,
            centreZ: panZ,
            dropHeightM: heightM,
          },
          distM,
          1,
        );
      }
      continue;
    }
    // (3) Móc lực kế — dynamometer-hook (chuột không giới hạn loại vật cầm).
    if (t.archetype === 'spring-dynamometer') {
      const dx = dropX - t.x;
      const dz = dropZ - t.z;
      const distM = Math.sqrt(dx * dx + dz * dz);
      if (distM < HAND_REDOCK_HOOK_RADIUS_M) {
        best = consider(
          best,
          {
            instanceId: input.heldInstanceId,
            slot: 'dynamometer-hook',
            targetInstanceId: t.instanceId,
            centreX: t.x,
            centreZ: t.z,
            dropHeightM: heightM,
          },
          distM,
          2,
        );
      }
      continue;
    }
    // (4) Vòng 75: máng nghiêng — cổng quang vào khấc của chính nó
    // (PHO-0001 → khấc A, PHO-0002 → khấc B; đảo A/B không snap), bi thép
    // vào điểm giữ. Tâm khấc = tâm máng + lệch local xoay theo yaw máng
    // (cùng nguyên tắc lệch đĩa cân): local (x, 0) → world
    // (t.x + x·cos(yaw), t.z − x·sin(yaw)).
    if (t.archetype === 'inclined-track') {
      const pg =
        input.heldAssetId === 'OL3D-EQP-PHO-0001'
          ? { gateId: 'A' as const, localX: PHOTOGATE_NOTCH_A_X_M, radiusM: HAND_REDOCK_PHOTOGATE_NOTCH_RADIUS_M }
          : input.heldAssetId === 'OL3D-EQP-PHO-0002'
            ? { gateId: 'B' as const, localX: PHOTOGATE_NOTCH_B_X_M, radiusM: HAND_REDOCK_PHOTOGATE_NOTCH_RADIUS_M }
            : input.heldArchetype === 'solid-sphere'
              ? { gateId: 'hold' as const, localX: PHOTOGATE_RELEASE_X_M, radiusM: HAND_REDOCK_PHOTOGATE_HOLD_RADIUS_M }
              : null;
      if (pg) {
        const cx = t.x + pg.localX * Math.cos(t.rotationRadY);
        const cz = t.z - pg.localX * Math.sin(t.rotationRadY);
        const dx = dropX - cx;
        const dz = dropZ - cz;
        const distM = Math.sqrt(dx * dx + dz * dz);
        if (distM < pg.radiusM) {
          best = consider(
            best,
            {
              instanceId: input.heldInstanceId,
              slot: 'photogate-notch',
              gateId: pg.gateId,
              targetInstanceId: t.instanceId,
              centreX: cx,
              centreZ: cz,
              dropHeightM: heightM,
            },
            distM,
            3,
          );
        }
      }
    }
  }
  return best ? best.verdict : null;
}

/**
 * Kiểu slot dock mà App truyền vào handlePhysicalDockInteraction.
 * Kiểu trả về hẹp hơn PhysicalDockTargetSlot (types.ts) vì bản local
 * trong LabViewport3D thiếu 'retort-clamp' — tập con này khớp cả hai.
 */
export function toDockSlot(
  slot: HandRedockSlot,
  gateId?: 'A' | 'B' | 'hold',
):
  | 'dispenser-outlet'
  | 'inside-vessel'
  | 'balance-pan'
  | 'dynamometer-hook'
  | 'photogate-notch-A'
  | 'photogate-notch-B'
  | 'photogate-hold' {
  if (slot === 'photogate-notch') {
    return gateId === 'B'
      ? 'photogate-notch-B'
      : gateId === 'hold'
        ? 'photogate-hold'
        : 'photogate-notch-A';
  }
  return slot;
}
