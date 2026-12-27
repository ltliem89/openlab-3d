/**
 * OPENLAB 3D — REAL-WORLD SCIENTIFIC SIMULATION (RWSS v1.1.1)
 * ASSEMBLY SYSTEM & ASSEMBLY GRAPH ENGINE
 * 
 * Tuân thủ nghiêm ngặt đặc tả:
 * - 05_ASSEMBLY_ACCEPTANCE_CRITERIA.md (RWSS-OL3D-ASM-001)
 * - 01_ENVIRONMENT_LAYER.md
 * - 02_OBJECT_LAYER.md
 * - 03_INTERACTION_LAYER.md
 * 
 * Quản lý Connector/Anchor profile, quy tắc tương thích,
 * Assembly Graph (Node, Edge, Constraint, State) và vòng đời lắp ráp.
 */

import {
  ProceduralArchetype,
  SceneInstance,
  AssetDefinition,
  CircuitTerminalRef,
  CircuitWire,
} from '../domain/types';
// Vong 8 (B.2): solver tra reasonKey + reasonParams rieng; reasonVi duoc
// dung tu template vi (translate('vi', ...)) de bao dam parity vi/en.
import { translate } from '../i18n/LanguageContext';
import {
  ANALOG_AMMETER_SPEC,
  ANALOG_VOLTMETER_SPEC,
  ELECTRIC_ANALOG_DEVICES_ENABLED,
  analogInternalOhms,
  batteryEmfV,
  batteryInternalOhms,
} from '../domain/electricAnalogDevices';

export type AssemblyConnectorKind =
  | 'mechanical_support'
  | 'mechanical_clamp'
  | 'mechanical_hook'
  | 'mechanical_rail'
  | 'optical_carrier'
  | 'optical_socket'
  | 'electrical_terminal'
  | 'fluid_spout'
  | 'fluid_receptacle';

export type AssemblyRelationType =
  | 'mechanical_dock'
  | 'electrical_interlock'
  | 'fluid_coupling'
  | 'optical_alignment'
  | 'submersion';

export type AssemblyState =
  | 'FREE'
  | 'DRAGGING'
  | 'CANDIDATE'
  | 'ATTACHED'
  | 'CONSTRAINED'
  | 'REJECTED'
  | 'RELEASED';

export interface AssemblyConnectorSpec {
  connectorId: string;
  archetype: ProceduralArchetype;
  kind: AssemblyConnectorKind;
  subtype: string;
  gender?: 'male' | 'female' | 'genderless';
  polarity?: 'positive' | 'negative' | 'neutral';
  nominalVoltageV?: number;
  localCoordinateM: [number, number, number];
  orientationNormal: [number, number, number];
  snapToleranceM: number;
  maxOccupancy: number; // 1 = exclusive single slot, >1 = multi-item, Infinity = unconstrained
  acceptedMates: string[]; // connector IDs or connector kinds
  dofConstraint: {
    allowedTranslation: ('X' | 'Y' | 'Z')[];
    lockedTranslation: ('X' | 'Y' | 'Z')[];
    allowedRotation: ('yaw' | 'pitch' | 'roll')[];
    lockedRotation: ('yaw' | 'pitch' | 'roll')[];
  };
  dimensionLimitMm?: {
    maxDiameterMm?: number;
    maxWidthMm?: number;
    maxDepthMm?: number;
  };
  evidenceStatus: 'VERIFIED' | 'PARTIAL' | 'UNKNOWN';
  descriptionVi: string;
}

export interface AssemblyRelation {
  id: string;
  sourceInstanceId: string;
  sourceConnectorId: string;
  targetInstanceId: string;
  targetConnectorId: string;
  relationType: AssemblyRelationType;
  status: 'attached' | 'constrained' | 'candidate';
  transform: {
    relativePositionM: [number, number, number];
    worldPositionM: [number, number, number];
    worldRotationRad: [number, number, number];
  };
  constraints: {
    allowedDegreesOfFreedom: string[];
    lockedDegreesOfFreedom: string[];
  };
  metadata?: Record<string, any>;
  createdAt: number;
}

export interface AssemblyValidationResult {
  allowed: boolean;
  reasonCode:
    | 'COMPATIBLE'
    | 'APERTURE_OVERSIZE'
    | 'INTERFACE_INCOMPATIBLE'
    | 'SLOT_OCCUPIED'
    | 'OUT_OF_TOLERANCE'
    | 'POLARITY_MISMATCH'
    | 'VOLTAGE_MISMATCH';
  reasonVi: string;
  targetConnector?: AssemblyConnectorSpec;
  sourceConnector?: AssemblyConnectorSpec;
  requiredActionVi?: string;
}

/**
 * BẢNG ĐĂNG KÝ HỒ SƠ CONNECTOR / ANCHOR CHUẨN RWSS CHO 34 ARCHETYPE
 */
export const ASSEMBLY_CONNECTOR_REGISTRY: Record<string, AssemblyConnectorSpec> = {
  // 1. Cân điện tử kỹ thuật
  CONN_BALANCE_PAN: {
    connectorId: 'CONN_BALANCE_PAN',
    archetype: 'electronic-balance',
    kind: 'mechanical_support',
    subtype: 'pan_surface',
    gender: 'female',
    localCoordinateM: [0, 0.068, -0.020],
    orientationNormal: [0, 1, 0],
    snapToleranceM: 0.165,
    maxOccupancy: Infinity, // Hỗ trợ cộng dồn nhiều vật trên đĩa Ø130 mm
    acceptedMates: [
      'calibration-weight',
      'solid-cylinder',
      'solid-sphere',
      'solid-block',
      'hollow-cylinder',
      'beaker-250',
      'graduated-cylinder',
      'erlenmeyer-flask',
      'porcelain-dish',
    ],
    dofConstraint: {
      allowedTranslation: ['X', 'Z'], // Cho phép dàn đều nhiều vật trên mặt đĩa
      lockedTranslation: ['Y'],       // Khóa cao độ tiếp xúc y = 0.068 m
      allowedRotation: ['yaw'],
      lockedRotation: ['pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Đĩa cân inox SUS304 Ø 130 mm, cảm biến load cell 0.1 g',
  },

  // 2. Ống đong thủy tinh 100 ml
  CONN_CYLINDER_APERTURE: {
    connectorId: 'CONN_CYLINDER_APERTURE',
    archetype: 'graduated-cylinder',
    kind: 'fluid_receptacle',
    subtype: 'aperture_rim',
    gender: 'female',
    localCoordinateM: [0, 0.220, 0],
    orientationNormal: [0, 1, 0],
    snapToleranceM: 0.105,
    maxOccupancy: 3,
    acceptedMates: [
      'calibration-weight',
      'solid-cylinder',
      'solid-sphere',
      'solid-block',
      'hollow-cylinder',
      'thermometer',
    ],
    dimensionLimitMm: {
      maxDiameterMm: 28.0, // Khẩu độ miệng ống đong 100 ml là Ø 28 mm
      maxWidthMm: 28.0,
      maxDepthMm: 28.0,
    },
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Miệng ống đong Ø 28 mm, giới hạn kích thước mẫu vật chìm',
  },

  // 3. Cốc chịu nhiệt 250 ml
  CONN_BEAKER_RIM: {
    connectorId: 'CONN_BEAKER_RIM',
    archetype: 'beaker-250',
    kind: 'fluid_receptacle',
    subtype: 'rim_mouth',
    gender: 'female',
    localCoordinateM: [0, 0.095, 0],
    orientationNormal: [0, 1, 0],
    snapToleranceM: 0.105,
    maxOccupancy: 4,
    acceptedMates: [
      'calibration-weight',
      'solid-cylinder',
      'solid-sphere',
      'solid-block',
      'hollow-cylinder',
      'thermometer',
    ],
    dofConstraint: {
      allowedTranslation: ['X', 'Z'],
      lockedTranslation: ['Y'],
      allowedRotation: ['yaw'],
      lockedRotation: ['pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Miệng cốc thủy tinh 250 ml, đường kính lớn chứa được mọi mẫu vật',
  },

  // 4. Bình tràn Eureka 210 ml
  CONN_OVERFLOW_CAN_APERTURE: {
    connectorId: 'CONN_OVERFLOW_CAN_APERTURE',
    archetype: 'overflow-can',
    kind: 'fluid_receptacle',
    subtype: 'rim_mouth',
    gender: 'female',
    localCoordinateM: [0, 0.160, 0],
    orientationNormal: [0, 1, 0],
    snapToleranceM: 0.105,
    maxOccupancy: 3,
    acceptedMates: [
      'calibration-weight',
      'solid-cylinder',
      'solid-sphere',
      'solid-block',
      'hollow-cylinder',
      'thermometer',
    ],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Miệng bình tràn Eureka Ø 60 mm',
  },

  CONN_OVERFLOW_CAN_SPOUT: {
    connectorId: 'CONN_OVERFLOW_CAN_SPOUT',
    archetype: 'overflow-can',
    kind: 'fluid_spout',
    subtype: 'angled_overflow_spout',
    gender: 'male',
    localCoordinateM: [0.062, 0.125, 0],
    orientationNormal: [1, -0.707, 0],
    snapToleranceM: 0.125,
    maxOccupancy: 1,
    acceptedMates: ['beaker-250', 'graduated-cylinder'],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Vòi tràn nghiêng hướng +X, xả lượng nước thừa > 210 ml vào cốc hứng',
  },

  // 5. Bình cấp nước cất 1000 ml
  CONN_WATER_DISPENSER_SPOUT: {
    connectorId: 'CONN_WATER_DISPENSER_SPOUT',
    archetype: 'water-dispenser',
    kind: 'fluid_spout',
    subtype: 'dispenser_valve_nozzle',
    gender: 'male',
    localCoordinateM: [0.095, 0.120, 0],
    orientationNormal: [0, -1, 0],
    snapToleranceM: 0.155,
    maxOccupancy: 1,
    acceptedMates: [
      'graduated-cylinder',
      'beaker-250',
      'overflow-can',
      'erlenmeyer-flask',
      'porcelain-dish',
    ],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Đầu vòi xả nước van định lượng cấp nước vào tâm dụng cụ hứng',
  },

  // 6. Lực kế lò xo 5 N
  CONN_SPRING_DYNO_HOOK: {
    connectorId: 'CONN_SPRING_DYNO_HOOK',
    archetype: 'spring-dynamometer',
    kind: 'mechanical_hook',
    subtype: 'steel_load_hook',
    gender: 'female',
    localCoordinateM: [0, 0.025, 0.018],
    orientationNormal: [0, -1, 0],
    snapToleranceM: 0.105,
    maxOccupancy: 2,
    acceptedMates: [
      'calibration-weight',
      'solid-cylinder',
      'solid-sphere',
      'solid-block',
      'hollow-cylinder',
    ],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: ['yaw'],
      lockedRotation: ['pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Móc treo thép chịu tải lực kế lò xo dải 0..5 N (k = 25 N/m)',
  },

  // 7. Thước cặp cơ khí 150 mm
  CONN_VERNIER_CALIPER_JAWS: {
    connectorId: 'CONN_VERNIER_CALIPER_JAWS',
    archetype: 'vernier-caliper',
    kind: 'mechanical_clamp',
    subtype: 'external_jaws',
    gender: 'female',
    localCoordinateM: [-0.090, 0.008, 0.028],
    orientationNormal: [1, 0, 0],
    snapToleranceM: 0.135,
    maxOccupancy: 1, // Chỉ kẹp 1 vật tại 1 thời điểm; vật cũ tự thoát ra bàn
    acceptedMates: [
      'calibration-weight',
      'solid-cylinder',
      'solid-sphere',
      'solid-block',
      'hollow-cylinder',
      'graduated-cylinder',
      'beaker-250',
      'erlenmeyer-flask',
      'porcelain-dish',
    ],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Mỏ kẹp đo ngoài du xích 150 mm (ĐCNN 0.05 mm)',
  },

  // 8. Ray quang học 100 cm
  CONN_OPTICAL_BENCH_RAIL: {
    connectorId: 'CONN_OPTICAL_BENCH_RAIL',
    archetype: 'optical-bench',
    kind: 'mechanical_rail',
    subtype: 'extruded_aluminum_1m',
    gender: 'female',
    localCoordinateM: [0, 0.0295, 0],
    orientationNormal: [0, 1, 0],
    snapToleranceM: 0.140,
    maxOccupancy: 4, // Đèn (1), Vật F (2), Thấu kính (3), Màn chắn (4)
    acceptedMates: [
      'optical-lamp',
      'frosted-f-object',
      'optical-lens',
      'optical-screen',
    ],
    dofConstraint: {
      allowedTranslation: ['X'], // 1D trượt dọc trục ray
      lockedTranslation: ['Y', 'Z'], // Khóa cao độ và độ lệch ngang
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Rãnh ray quang học dài 1 m định hướng 1D đồng trục y = 0.125 m',
  },

  // 9. Biến áp nguồn thí nghiệm 12 V DC
  CONN_PSU_DC_OUT_POS: {
    connectorId: 'CONN_PSU_DC_OUT_POS',
    archetype: 'optical-power-supply',
    kind: 'electrical_terminal',
    subtype: 'banana_jack_red',
    gender: 'female',
    polarity: 'positive',
    nominalVoltageV: 12.0,
    localCoordinateM: [0.045, 0.038, 0.060],
    orientationNormal: [0, 0, 1],
    snapToleranceM: 0.70,
    maxOccupancy: 1,
    acceptedMates: ['CONN_LAMP_DC_IN_POS', 'optical-lamp'],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Cực dương DC (+) 12 V giắc bắp chuối đỏ',
  },

  CONN_PSU_DC_OUT_NEG: {
    connectorId: 'CONN_PSU_DC_OUT_NEG',
    archetype: 'optical-power-supply',
    kind: 'electrical_terminal',
    subtype: 'banana_jack_blue',
    gender: 'female',
    polarity: 'negative',
    nominalVoltageV: 0.0,
    localCoordinateM: [-0.045, 0.038, 0.060],
    orientationNormal: [0, 0, 1],
    snapToleranceM: 0.70,
    maxOccupancy: 1,
    acceptedMates: ['CONN_LAMP_DC_IN_NEG', 'optical-lamp'],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Cực âm DC (-) giắc bắp chuối xanh',
  },

  // 10. Đèn chiếu sáng quang học
  CONN_LAMP_DC_IN_POS: {
    connectorId: 'CONN_LAMP_DC_IN_POS',
    archetype: 'optical-lamp',
    kind: 'electrical_terminal',
    subtype: 'banana_jack_red',
    gender: 'female',
    polarity: 'positive',
    nominalVoltageV: 12.0,
    localCoordinateM: [0.035, 0.025, -0.040],
    orientationNormal: [0, 0, -1],
    snapToleranceM: 0.70,
    maxOccupancy: 1,
    acceptedMates: ['CONN_PSU_DC_OUT_POS', 'optical-power-supply'],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Cọc cắm nguồn dương (+) DC của đèn',
  },

  CONN_LAMP_DC_IN_NEG: {
    connectorId: 'CONN_LAMP_DC_IN_NEG',
    archetype: 'optical-lamp',
    kind: 'electrical_terminal',
    subtype: 'banana_jack_blue',
    gender: 'female',
    polarity: 'negative',
    nominalVoltageV: 0.0,
    localCoordinateM: [-0.035, 0.025, -0.040],
    orientationNormal: [0, 0, -1],
    snapToleranceM: 0.70,
    maxOccupancy: 1,
    acceptedMates: ['CONN_PSU_DC_OUT_NEG', 'optical-power-supply'],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Cọc cắm nguồn âm (-) DC của đèn',
  },

  CONN_OPTICAL_LAMP_CARRIAGE: {
    connectorId: 'CONN_OPTICAL_LAMP_CARRIAGE',
    archetype: 'optical-lamp',
    kind: 'optical_carrier',
    subtype: 'slider_carriage',
    gender: 'male',
    localCoordinateM: [0, 0, 0],
    orientationNormal: [0, -1, 0],
    snapToleranceM: 0.140,
    maxOccupancy: 1,
    acceptedMates: ['optical-bench'],
    dofConstraint: {
      allowedTranslation: ['X'],
      lockedTranslation: ['Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Con trượt gắn ray quang học của Đèn chiếu sáng',
  },

  // 11. Giá đỡ thấu kính quang học
  CONN_LENS_HOLDER_SOCKET: {
    connectorId: 'CONN_LENS_HOLDER_SOCKET',
    archetype: 'optical-lens',
    kind: 'optical_socket',
    subtype: 'ring_holder_clamp',
    gender: 'female',
    localCoordinateM: [0, 0.125, 0],
    orientationNormal: [1, 0, 0],
    snapToleranceM: 0.150,
    maxOccupancy: 1, // Mỗi thời điểm chỉ gắn 1 thấu kính trong vòng kẹp
    acceptedMates: ['optical-lens-box'],
    dofConstraint: {
      allowedTranslation: [],
      lockedTranslation: ['X', 'Y', 'Z'],
      allowedRotation: [],
      lockedRotation: ['yaw', 'pitch', 'roll'],
    },
    evidenceStatus: 'VERIFIED',
    descriptionVi: 'Vòng giữ thấu kính đường kính Ø 40 mm đồng trục y = 0.125 m',
  },
};

/**
 * HỆ THỐNG QUẢN LÝ QUAN HỆ LẮP RÁP (ASSEMBLY GRAPH MANAGER)
 */
export class AssemblyGraphManager {
  private relations: Map<string, AssemblyRelation> = new Map();

  /**
   * Truy vấn danh sách quan hệ hiện có
   */
  public getRelations(): AssemblyRelation[] {
    return Array.from(this.relations.values());
  }

  /**
   * Truy vấn quan hệ liên quan đến một instance
   */
  public getRelationsForInstance(instanceId: string): AssemblyRelation[] {
    return Array.from(this.relations.values()).filter(
      (rel) =>
        rel.sourceInstanceId === instanceId ||
        rel.targetInstanceId === instanceId,
    );
  }

  /**
   * Xóa toàn bộ liên kết (Clear graph)
   */
  public clear(): void {
    this.relations.clear();
  }

  /**
   * Kiểm tra điều kiện tương thích trước khi lắp ráp (Compatibility Validation)
   * Tuân thủ ASM-04, ASM-06, ASM-09, ASM-16
   */
  public validateAssembly(
    sourceInst: SceneInstance,
    sourceAsset: AssetDefinition,
    targetInst: SceneInstance,
    targetAsset: AssetDefinition,
    targetSlot: string,
    currentDistanceM: number,
  ): AssemblyValidationResult {
    const sArch = sourceAsset.geometry.proceduralArchetype;
    const tArch = targetAsset.geometry.proceduralArchetype;

    // Tìm connector tương ứng của target
    let targetConn: AssemblyConnectorSpec | undefined;
    if (targetSlot === 'balance-pan' && tArch === 'electronic-balance') {
      targetConn = ASSEMBLY_CONNECTOR_REGISTRY.CONN_BALANCE_PAN;
    } else if (
      targetSlot === 'inside-vessel' &&
      tArch === 'graduated-cylinder'
    ) {
      targetConn = ASSEMBLY_CONNECTOR_REGISTRY.CONN_CYLINDER_APERTURE;
    } else if (targetSlot === 'inside-vessel' && tArch === 'beaker-250') {
      targetConn = ASSEMBLY_CONNECTOR_REGISTRY.CONN_BEAKER_RIM;
    } else if (targetSlot === 'inside-vessel' && tArch === 'overflow-can') {
      targetConn = ASSEMBLY_CONNECTOR_REGISTRY.CONN_OVERFLOW_CAN_APERTURE;
    } else if (
      targetSlot === 'dispenser-outlet' &&
      tArch === 'water-dispenser'
    ) {
      targetConn = ASSEMBLY_CONNECTOR_REGISTRY.CONN_WATER_DISPENSER_SPOUT;
    } else if (
      targetSlot === 'dynamometer-hook' &&
      tArch === 'spring-dynamometer'
    ) {
      targetConn = ASSEMBLY_CONNECTOR_REGISTRY.CONN_SPRING_DYNO_HOOK;
    } else if (targetSlot === 'caliper-jaws' && tArch === 'vernier-caliper') {
      targetConn = ASSEMBLY_CONNECTOR_REGISTRY.CONN_VERNIER_CALIPER_JAWS;
    } else if (
      targetSlot === 'optical-bench-rail' &&
      tArch === 'optical-bench'
    ) {
      targetConn = ASSEMBLY_CONNECTOR_REGISTRY.CONN_OPTICAL_BENCH_RAIL;
    }

    if (!targetConn) {
      return {
        allowed: false,
        reasonCode: 'INTERFACE_INCOMPATIBLE',
        reasonVi: `Không tìm thấy cổng ghép hợp lệ trên ${targetAsset.name.vi}`,
      };
    }

    // 1. Kiểm tra dung sai khoảng cách (ASM-06)
    if (currentDistanceM > targetConn.snapToleranceM) {
      return {
        allowed: false,
        reasonCode: 'OUT_OF_TOLERANCE',
        reasonVi: `Khoảng cách (${(currentDistanceM * 100).toFixed(1)} cm) nằm ngoài vùng snap của cổng (${(targetConn.snapToleranceM * 100).toFixed(1)} cm)`,
        targetConnector: targetConn,
      };
    }

    // 2. Kiểm tra danh sách thiết bị tương thích (ASM-04)
    const isAccepted = targetConn.acceptedMates.includes(sArch);
    if (!isAccepted) {
      return {
        allowed: false,
        reasonCode: 'INTERFACE_INCOMPATIBLE',
        reasonVi: `Thiết bị "${sourceAsset.name.vi}" (${sArch}) không tương thích với cổng "${targetConn.descriptionVi}"`,
        targetConnector: targetConn,
        requiredActionVi: `Chỉ ghép các thiết bị được hỗ trợ: ${targetConn.acceptedMates.join(', ')}`,
      };
    }

    // 3. Kiểm tra khẩu độ hình học (ASM-16 Aperture Limit Check)
    if (targetConn.dimensionLimitMm) {
      const bW = (sourceAsset.geometry.boundingBoxM.width ?? 0.02) * 1000;
      const bD = (sourceAsset.geometry.boundingBoxM.depth ?? 0.02) * 1000;
      const maxDim = Math.max(bW, bD);
      const minDim = Math.min(bW, bD);
      const limit = targetConn.dimensionLimitMm.maxDiameterMm ?? 28.0;

      if (sArch === 'solid-block' || maxDim > limit + 4 || minDim > limit - 2) {
        return {
          allowed: false,
          reasonCode: 'APERTURE_OVERSIZE',
          reasonVi: `Kích thước mẫu vật "${sourceAsset.name.vi}" (${maxDim.toFixed(0)} mm) vượt quá khẩu độ miệng ống đong (Ø ${limit} mm)`,
          targetConnector: targetConn,
          requiredActionVi: 'Hãy sử dụng Bình tràn Eureka để đo thể tích các mẫu vật lớn!',
        };
      }
    }

    // 4. Kiểm tra sức chứa cổng (ASM-09 Slot Occupancy)
    const currentMates = Array.from(this.relations.values()).filter(
      (rel) =>
        rel.targetInstanceId === targetInst.instanceId &&
        rel.targetConnectorId === targetConn!.connectorId &&
        rel.sourceInstanceId !== sourceInst.instanceId,
    );

    if (currentMates.length >= targetConn.maxOccupancy) {
      // Nếu là slot đơn (như Caliper), chính sách là EVICT / REPLACE (tháo vật cũ về bàn)
      if (targetConn.maxOccupancy === 1) {
        return {
          allowed: true,
          reasonCode: 'SLOT_OCCUPIED',
          reasonVi: `Cổng đang giữ vật thể khác; vật thể cũ sẽ được tự động giải phóng để nhường chỗ`,
          targetConnector: targetConn,
          requiredActionVi: 'Thay thế vật kẹp hiện có',
        };
      } else {
        return {
          allowed: false,
          reasonCode: 'SLOT_OCCUPIED',
          reasonVi: `Cổng đã đạt sức chứa tối đa (${targetConn.maxOccupancy} thiết bị)`,
          targetConnector: targetConn,
        };
      }
    }

    return {
      allowed: true,
      reasonCode: 'COMPATIBLE',
      reasonVi: `Tương thích chuẩn với ${targetConn.descriptionVi}`,
      targetConnector: targetConn,
    };
  }

  /**
   * Tạo liên kết lắp ráp mới và cập nhật graph (ASM-05, ASM-09, ASM-10)
   */
  public attach(
    sourceInstId: string,
    sourceConnId: string,
    targetInstId: string,
    targetConnId: string,
    relationType: AssemblyRelationType,
    worldPos: [number, number, number],
    worldRot: [number, number, number],
    metadata?: Record<string, any>,
  ): AssemblyRelation {
    // 1. Dọn dẹp liên kết cũ của source (tránh duplicate edge)
    this.detach(sourceInstId);

    // 2. Nếu targetConnector có maxOccupancy === 1, giải phóng liên kết cũ của targetConnector
    const targetSpec = ASSEMBLY_CONNECTOR_REGISTRY[targetConnId];
    if (targetSpec && targetSpec.maxOccupancy === 1) {
      for (const [relId, rel] of this.relations.entries()) {
        if (
          rel.targetInstanceId === targetInstId &&
          rel.targetConnectorId === targetConnId
        ) {
          this.relations.delete(relId);
        }
      }
    }

    const relId = `rel_${sourceInstId}_to_${targetInstId}_${Date.now()}`;
    const newRelation: AssemblyRelation = {
      id: relId,
      sourceInstanceId: sourceInstId,
      sourceConnectorId: sourceConnId,
      targetInstanceId: targetInstId,
      targetConnectorId: targetConnId,
      relationType,
      status: 'attached',
      transform: {
        relativePositionM: [0, 0, 0],
        worldPositionM: worldPos,
        worldRotationRad: worldRot,
      },
      constraints: {
        allowedDegreesOfFreedom: targetSpec?.dofConstraint.allowedTranslation ?? ['X', 'Z'],
        lockedDegreesOfFreedom: targetSpec?.dofConstraint.lockedTranslation ?? ['Y'],
      },
      metadata,
      createdAt: Date.now(),
    };

    this.relations.set(relId, newRelation);
    return newRelation;
  }

  /**
   * Tháo gỡ liên kết (ASM-17 Release Lifecycle Cleanup)
   */
  public detach(instanceId: string): string[] {
    const detachedIds: string[] = [];
    for (const [id, rel] of this.relations.entries()) {
      if (
        rel.sourceInstanceId === instanceId ||
        rel.targetInstanceId === instanceId
      ) {
        this.relations.delete(id);
        detachedIds.push(
          rel.sourceInstanceId === instanceId
            ? rel.targetInstanceId
            : rel.sourceInstanceId,
        );
      }
    }
    return detachedIds;
  }
}

/**
 * Singleton instance của Assembly Graph Manager
 */
export const assemblyGraph = new AssemblyGraphManager();

export const MAX_ELECTRICAL_CABLE_LENGTH_M = 0.70; // Chiều dài tối đa của cặp dây cắm bắp chuối 12V
export const LAMP_IGNITION_THRESHOLD_VOLTAGE_V = 2.5; // Ngưỡng điện áp tối thiểu để tim đèn vonfram phát xạ nhiệt

// =========================================================================
// Vòng 13 (1) — MÔ HÌNH DÂY NỐI MẠCH ĐIỆN TƯỜNG MINH (WF-12/WF-13)
// Bảng terminal cố định theo archetype + solver solveWiredCircuit.
// KHÔI PHỤC 2026-11-27 (Vòng 14 §1f): khối này từng bị xoá nhầm cùng
// solveResistiveCircuit (lệnh xoá theo khoảng dòng đã nuốt cả hạ tầng
// wiring Vòng 13); tái tạo từ bản build dist Vòng 13 (hằng số + bảng
// terminal + 3 hàm) và doc INTL_VONG13_WIRING_GRD.md, rồi cộng thêm
// entry SOC/OLP của Vòng 14 (1a) + 2 type nhánh bóng của Vòng 14 (1b).
// Solver cũ solveResistiveCircuit / solveMultiBranchCircuit KHÔNG khôi
// phục — đã xoá hẳn theo thiết kế Vòng 14 §1f.
// =========================================================================

/** Lý do solver: reasonVi dựng từ template vi qua reasonKey (parity vi/en). */
function solverReason(
  reasonKey: string,
  reasonParams: Record<string, string>,
): { reasonVi: string; reasonKey: string; reasonParams: Record<string, string> } {
  return { reasonVi: translate('vi', reasonKey, reasonParams), reasonKey, reasonParams };
}

/** Một cọc nối dây trên thiết bị: vị trí tương đối (m) so với gốc instance. */
export interface CircuitTerminalSpec {
  terminalId: string;
  offset: [number, number, number];
  polarity: 'pos' | 'neg' | null;
  labelVi: string;
  labelShortVi: string;
}

/**
 * Bảng terminal cố định theo archetype — MỘT nguồn sự thật cho vị trí cọc.
 * Offset đo từ builder (ProceduralLabModels.ts); solver chỉ dùng bảng này,
 * không đọc mesh. PSU pos/neg; RES a/b; RHE a/b; DMM com/v/10a.
 */
export const CIRCUIT_TERMINALS_BY_ARCHETYPE: Record<string, CircuitTerminalSpec[]> = {
  'optical-power-supply': [
    { terminalId: 'pos', offset: [0.036, 0.02, 0.059], polarity: 'pos', labelVi: 'Cọc (+) nguồn', labelShortVi: '+' },
    { terminalId: 'neg', offset: [0.053, 0.02, 0.059], polarity: 'neg', labelVi: 'Cọc (−) nguồn', labelShortVi: '−' },
  ],
  'resistor-sample': [
    { terminalId: 'a', offset: [-0.045, 0.006, 0], polarity: null, labelVi: 'Đầu A điện trở', labelShortVi: 'A' },
    { terminalId: 'b', offset: [0.045, 0.006, 0], polarity: null, labelVi: 'Đầu B điện trở', labelShortVi: 'B' },
  ],
  rheostat: [
    { terminalId: 'a', offset: [-0.045, 0.065, 0], polarity: null, labelVi: 'Cọc A biến trở', labelShortVi: 'A' },
    { terminalId: 'b', offset: [0.045, 0.065, 0], polarity: null, labelVi: 'Cọc B biến trở', labelShortVi: 'B' },
  ],
  'digital-multimeter': [
    { terminalId: '10a', offset: [-0.024, 0.042, 0.052], polarity: 'pos', labelVi: 'Jack 10A', labelShortVi: '10A' },
    { terminalId: 'v', offset: [0, 0.042, 0.052], polarity: 'pos', labelVi: 'Jack VΩ', labelShortVi: 'V' },
    { terminalId: 'com', offset: [0.024, 0.042, 0.052], polarity: 'neg', labelVi: 'Jack COM', labelShortVi: 'COM' },
  ],
  // Vòng 14 (1a): đui đèn SOC — 2 cọc a/b tại vị trí 2 chốt kim loại của
  // builder (case 'incandescent-lamp-socket': chốt ngang tại ±0.024, y 0.01).
  'incandescent-lamp-socket': [
    { terminalId: 'a', offset: [-0.024, 0.01, 0], polarity: null, labelVi: 'Cọc A đui đèn', labelShortVi: 'A' },
    { terminalId: 'b', offset: [0.024, 0.01, 0], polarity: null, labelVi: 'Cọc B đui đèn', labelShortVi: 'B' },
  ],
  // Vòng 14 (1a): đèn quang học OLP — 2 cọc tại vị trí chốt trên ray quang
  // học (xem thiết kế Vòng 14 §1g; dùng cho migrate OLP sang model dây).
  'optical-lamp': [
    { terminalId: 'pos', offset: [-0.046, 0.087, 0.018], polarity: 'pos', labelVi: 'Cọc (+) đèn', labelShortVi: '+' },
    { terminalId: 'neg', offset: [-0.046, 0.087, -0.018], polarity: 'neg', labelVi: 'Cọc (−) đèn', labelShortVi: '−' },
  ],
  // Vòng 42 (WF-05 bước 2): công tắc K — 2 cọc a/b đúng vị trí 2 cực đồng
  // của builder (ProceduralLabModels.ts:5885–5931: cực tại x = ±0,025,
  // mũ cầu y = 0,024). Cọc a là phía trục cần gạt; không phân biệt cực tính.
  // Đợt 1 điện 27/12: ampe/vôn analog — 2 cọc (+)/(−) tại vị trí chốt
  // builder (x = ±0,03, mũ y = 0,036, z = 0,028 như điện kế).
  'analog-ammeter': [
    { terminalId: 'pos', offset: [0.03, 0.036, 0.028], polarity: 'pos', labelVi: 'Cọc (+) ampe kế', labelShortVi: '+' },
    { terminalId: 'neg', offset: [-0.03, 0.036, 0.028], polarity: 'neg', labelVi: 'Cọc (−) ampe kế', labelShortVi: '−' },
  ],
  'analog-voltmeter': [
    { terminalId: 'pos', offset: [0.03, 0.036, 0.028], polarity: 'pos', labelVi: 'Cọc (+) vôn kế', labelShortVi: '+' },
    { terminalId: 'neg', offset: [-0.03, 0.036, 0.028], polarity: 'neg', labelVi: 'Cọc (−) vôn kế', labelShortVi: '−' },
  ],
  // Bộ pin: 2 cọc tại 2 đầu hộp pin (builder battery-pack).
  'battery-pack': [
    { terminalId: 'pos', offset: [0.055, 0.062, 0], polarity: 'pos', labelVi: 'Cọc (+) bộ pin', labelShortVi: '+' },
    { terminalId: 'neg', offset: [-0.055, 0.062, 0], polarity: 'neg', labelVi: 'Cọc (−) bộ pin', labelShortVi: '−' },
  ],
  'switch-spst': [
    { terminalId: 'a', offset: [-0.025, 0.024, 0], polarity: null, labelVi: 'Cọc A khóa K', labelShortVi: 'A' },
    { terminalId: 'b', offset: [0.025, 0.024, 0], polarity: null, labelVi: 'Cọc B khóa K', labelShortVi: 'B' },
  ],
};

/** AssetId → archetype cho solver khi không có assetsMap (test/fixtures). */
export const WIRED_ARCHETYPE_BY_ASSET_ID: Record<string, string> = {
  'OL3D-EQP-PSU-0001': 'optical-power-supply',
  'OL3D-EQP-RES-0001': 'resistor-sample',
  'OL3D-EQP-RHE-0001': 'rheostat',
  'OL3D-EQP-AMP-0001': 'digital-multimeter',
  'OL3D-EQP-VOL-0001': 'digital-multimeter',
  // Vòng 14 (1a)
  'OL3D-EQP-SOC-0001': 'incandescent-lamp-socket',
  'OL3D-EQP-OLP-0001': 'optical-lamp',
  // Vòng 42 (WF-05 bước 2): công tắc K.
  'OL3D-EQP-SWT-0001': 'switch-spst',
  // Đợt 1 điện 27/12/2026.
  'OL3D-EQP-AMA-0001': 'analog-ammeter',
  'OL3D-EQP-VMA-0001': 'analog-voltmeter',
  'OL3D-EQP-BAT-0001': 'battery-pack',
};

/** R trong của ampe kế (0,01 Ω — GIẢ ĐỊNH mô phỏng, cần lab xác nhận). */
export const AMMETER_INTERNAL_RESISTANCE_OHMS = 0.01;
/** Trở kháng vào của vôn kế (10 MΩ — trở kháng vào chuẩn của DMM hiện số). */
export const VOLTMETER_INTERNAL_RESISTANCE_OHMS = 10_000_000;

/** Spec của một cọc (dùng cho nhãn hover chip trong viewport). */
export function getCircuitTerminalSpec(
  arch: string,
  terminalId: string,
): CircuitTerminalSpec | undefined {
  return CIRCUIT_TERMINALS_BY_ARCHETYPE[arch]?.find((t) => t.terminalId === terminalId);
}

/**
 * Vị trí thế giới (m) của một cọc: offset bảng + xoay Y của instance.
 * Trả null khi archetype/terminal không có trong bảng.
 */
export function getTerminalWorldPosition(
  inst: SceneInstance,
  terminalId: string,
  arch?: string,
): [number, number, number] | null {
  const spec = getCircuitTerminalSpec(
    arch ?? WIRED_ARCHETYPE_BY_ASSET_ID[inst.assetId] ?? '',
    terminalId,
  );
  if (!spec) return null;
  const [ox, oy, oz] = spec.offset;
  const rotY = inst.transform.rotationRad[1] ?? 0;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return [
    inst.transform.positionM[0] + ox * cos + oz * sin,
    inst.transform.positionM[1] + oy,
    inst.transform.positionM[2] - ox * sin + oz * cos,
  ];
}

/** Màu dây theo cực: có cực (+) → đỏ, có cực (−) → đen, còn lại đỏ. */
export function wireColorFor(
  polarityA: string | null | undefined,
  polarityB: string | null | undefined,
): 'red' | 'black' {
  return polarityA === 'pos' || polarityB === 'pos'
    ? 'red'
    : polarityA === 'neg' || polarityB === 'neg'
      ? 'black'
      : 'red';
}

/** Số đo của một đồng hồ trong mạch nối dây. */
export interface WiredMeterReading {
  topology: 'series' | 'parallel' | 'incomplete' | 'invalid';
  measuredVoltageV?: number;
  measuredCurrentA?: number;
  /** Đợt 1 điện: giá trị có dấu theo chiều cọc a→b (analog ngược cực < 0). */
  signedMeasuredVoltageV?: number;
  signedMeasuredCurrentA?: number;
  from?: CircuitTerminalRef;
  to?: CircuitTerminalRef;
  parallelAcrossInstanceId?: string | null;
  reasonKey: string;
  reasonParams: Record<string, string>;
}

/** Vòng 14 (1b): số đo của một nhánh bóng đèn SOC. */
export interface WiredBranchReading {
  instanceId: string;
  voltageV: number;
  currentA: number;
  isLit: boolean;
  topology: 'series' | 'parallel' | 'incomplete' | 'invalid';
}

/** Vòng 14 (1b): topology mạch 2 bóng — guard WF-13 đọc trường này. */
export type WiredCircuitTopology = 'series' | 'parallel' | 'mixed' | 'open' | 'none';

// =========================================================================
export interface WiredCircuitState {
  /** Backbone kín qua dây + PSU bật + không đoản mạch. */
  isCircuitClosed: boolean;
  /** PSU+→RHE→RES→PSU− liên thông qua dây (chưa tính PSU bật/tắt). */
  backboneClosed: boolean;
  /** Ampe kế (hoặc dây) bắc trực tiếp qua PSU+/PSU−. */
  isShortCircuit: boolean;
  psuInstanceId: string | null;
  supplyVoltageV: number;
  /** RHE + RES khi cả hai có trên bàn (kể cả PSU tắt) — để chế độ Ω đọc được R. */
  resistanceTotalOhms: number;
  /** Dòng mạch chính khi kín; 0 nếu hở/tắt/đoản mạch. */
  currentA: number;
  /** U trên điện trở mẫu khi kín; 0 nếu không. */
  voltageAtResistorV: number;
  meters: Record<string, WiredMeterReading>;
  /** Vòng 14 (1b): U/I từng đui đèn SOC (mỗi bóng một entry, kể cả chưa nối dây). */
  branches: Record<string, WiredBranchReading>;
  /** Vòng 14 (1b): topology mạch 2 bóng — guard WF-13 đọc trường này, KHÔNG đọc backboneClosed. */
  wiredTopology: WiredCircuitTopology;
  /** Vòng 14 (1g): điện áp trên đèn quang học OLP = |ΔV| giữa 2 cọc đèn
   * (đèn là tải áp, KHÔNG đưa vào resistorEdges); 0 khi chưa nối đủ 2 dây
   * hoặc PSU tắt hoặc đoản mạch. App dùng để tính isLampLit. */
  lampVoltageV: number;
  /** Vòng 14 (1g): cả 2 cọc đèn đã nối dây hợp lệ (thay boolean isCablesConnected). */
  lampConnected: boolean;
  /** Vòng 42 (WF-05 bước 2): vòng đèn kín qua các cạnh nối tiếp trở thấp
   * (AMP + SOC + RHE/RES nếu có), CÓ tính K đóng (K đóng mới gộp net).
   * false khi K mở, thiếu dây, hoặc nối tắt qua K — xem §3 thiết kế V42. */
  lampLoopClosed: boolean;
  /** Vòng 42: vòng đèn kín NGAY CẢ KHI KHÔNG TÍNH K — tức K bị nối tắt
   * (học sinh nối dây vòng qua K). Guard b.4 fail s4f với trường này. */
  lampLoopSwitchBypassed: boolean;
  /** Vòng 42: đoạn thiếu đầu tiên của vòng đèn theo thứ tự
   * PSU(+) → K → AMP → SOC → PSU(−); '' khi vòng kín. Analog
   * missingBackboneSegment nhưng cho mạch WF-05. */
  lampLoopMissingSegment: string;
  /** Đợt 1 điện 27/12: nguồn đang cấp mạch (PSU lý tưởng / bộ pin thật). */
  sourceKind: 'psu' | 'battery' | null;
  sourceEmfV: number;
  sourceInternalOhms: number;
  /** U giữa 2 cực nguồn khi có tải (pin: nℰ − Ir; PSU bật: U đặt). */
  sourceTerminalVoltageV: number;
  sourceCurrentA: number;
  reasonVi: string;
  reasonKey: string;
  reasonParams: Record<string, string>;
}

const WIRED_EMPTY: Omit<WiredCircuitState, 'reasonVi' | 'reasonKey' | 'reasonParams'> = {
  isCircuitClosed: false,
  backboneClosed: false,
  isShortCircuit: false,
  psuInstanceId: null,
  supplyVoltageV: 0,
  resistanceTotalOhms: 0,
  currentA: 0,
  voltageAtResistorV: 0,
  meters: {},
  branches: {},
  wiredTopology: 'none',
  lampVoltageV: 0,
  lampConnected: false,
  lampLoopClosed: false,
  lampLoopSwitchBypassed: false,
  lampLoopMissingSegment: '',
  sourceKind: null,
  sourceEmfV: 0,
  sourceInternalOhms: 0,
  sourceTerminalVoltageV: 0,
  sourceCurrentA: 0,
};

export function solveWiredCircuit(
  instances: SceneInstance[],
  wires: CircuitWire[],
  assetsMap?: Map<string, AssetDefinition>,
): WiredCircuitState {
  const archOf = (inst: SceneInstance): string =>
    assetsMap?.get(inst.assetId)?.geometry.proceduralArchetype ??
    WIRED_ARCHETYPE_BY_ASSET_ID[inst.assetId] ??
    '';
  const onBench = (inst: SceneInstance): boolean =>
    Boolean(inst.visible) && inst.instanceState?.attachmentSlot !== 'shelf';

  const psuUnit = instances.find(
    (i) => onBench(i) && archOf(i) === 'optical-power-supply',
  );
  // Đợt 1 điện 27/12: bộ pin thật là nguồn thay thế khi không có PSU
  // trên bàn (PSU có mặt thì PSU thắng — một nguồn duy nhất cho solver).
  const batteryUnit = ELECTRIC_ANALOG_DEVICES_ENABLED
    ? instances.find((i) => onBench(i) && archOf(i) === 'battery-pack')
    : undefined;
  const sourceKind: 'psu' | 'battery' | null = psuUnit
    ? 'psu'
    : batteryUnit
      ? 'battery'
      : null;
  const psu = psuUnit ?? batteryUnit;
  const sourceEmfV =
    sourceKind === 'battery'
      ? batteryEmfV(batteryUnit?.instanceState.batteryCellCount)
      : 0;
  const sourceInternalOhms =
    sourceKind === 'battery'
      ? batteryInternalOhms(batteryUnit?.instanceState.batteryCellCount)
      : 0;
  // Vòng 2 đợt 1 điện 27/12 (Đ7): MỌI instance điện trở mẫu vào phân
  // tích nút (2 điện trở song song phải cho R_tđ = 5 Ω), không chỉ
  // instance đầu tiên. `res` (đầu tiên) giữ nghĩa backbone WF-12 cũ.
  const resistors = instances.filter(
    (i) => onBench(i) && archOf(i) === 'resistor-sample',
  );
  const res = resistors[0];
  const resistanceOfResistor = (inst: SceneInstance): number =>
    Math.max(0, (inst.instanceState.resistanceOhms as number | undefined) ?? 10);
  const rhe = instances.find(
    (i) => onBench(i) && archOf(i) === 'rheostat',
  );
  const meters = instances.filter(
    (i) =>
      onBench(i) &&
      (archOf(i) === 'digital-multimeter' ||
        (ELECTRIC_ANALOG_DEVICES_ENABLED &&
          (archOf(i) === 'analog-ammeter' ||
            archOf(i) === 'analog-voltmeter'))),
  );
  // Vòng 14 (1b): đui đèn SOC — NHIỀU bóng, không `find` 1 cái. Mỗi bóng
  // có cạnh nội bộ là điện trở bóng (mặc định 12 Ω — cùng giả định mô
  // phỏng với solver 2 bóng cũ đã xoá ở §1f; R ≤ 0 thì gộp net như RHE/RES 0 Ω).
  const sockets = instances.filter(
    (i) => onBench(i) && archOf(i) === 'incandescent-lamp-socket',
  );
  const bulbResistanceOf = (inst: SceneInstance): number => {
    const v = inst.instanceState.bulbResistanceOhms as number | undefined;
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 12;
  };

  const rRes = res ? resistanceOfResistor(res) : 10;
  const rRhe = Math.max(0, (rhe?.instanceState.rheostatOhms as number | undefined) ?? 10);
  const resistanceTotalOhms = (res ? rRes : 0) + (rhe ? rRhe : 0);

  // Pin thật luôn có suất điện động (không công tắc nguồn); PSU theo nút bật.
  const psuOn =
    sourceKind === 'battery'
      ? true
      : psu?.instanceState.isPoweredOn === true;
  const psuState = psu?.instanceState ?? {};
  const supplyVoltageV =
    sourceKind === 'battery'
      ? sourceEmfV
      : typeof psuState.voltageSetting === 'number' && psuState.voltageSetting > 0
      ? psuState.voltageSetting
      : typeof psuState.voltageStepV === 'number' && psuState.voltageStepV > 0
        ? psuState.voltageStepV
        : typeof psuState.supplyVoltageV === 'number' && psuState.supplyVoltageV > 0
          ? psuState.supplyVoltageV
          : 12.0;

  // --- (1) Validate dây: 2 đầu tồn tại + trên bàn + độ dài ≤ 0,70 m.
  // Dây không hợp lệ bị loại (coi như chưa cắm), kiểm tra lại mỗi lần
  // reconcile — học sinh có thể kéo thiết bị ra xa sau khi nối.
  const nodeKey = (ref: CircuitTerminalRef): string =>
    `${ref.instanceId}:${ref.terminalId}`;
  const instById = new Map(instances.map((i) => [i.instanceId, i]));
  const posCache = new Map<string, [number, number, number] | null>();
  const terminalPos = (ref: CircuitTerminalRef): [number, number, number] | null => {
    const k = nodeKey(ref);
    if (posCache.has(k)) return posCache.get(k) ?? null;
    const inst = instById.get(ref.instanceId);
    const p =
      inst && onBench(inst)
        ? getTerminalWorldPosition(inst, ref.terminalId, archOf(inst))
        : null;
    posCache.set(k, p);
    return p;
  };

  // Union-find: gộp các terminal nối bằng dây hợp lệ (R ≈ 0) thành một "net".
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    if (!parent.has(x)) parent.set(x, x);
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root) as string;
    let cur = x;
    while (parent.get(cur) !== root) {
      const next = parent.get(cur) as string;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };
  const union = (a: string, b: string): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  const wiredTerminals = new Set<string>();
  let droppedTooLong = 0;
  let droppedMissing = 0;
  for (const w of wires) {
    const pa = terminalPos(w.from);
    const pb = terminalPos(w.to);
    if (!pa || !pb) {
      droppedMissing++;
      continue;
    }
    const len = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
    if (len > MAX_ELECTRICAL_CABLE_LENGTH_M) {
      droppedTooLong++;
      continue;
    }
    wiredTerminals.add(nodeKey(w.from));
    wiredTerminals.add(nodeKey(w.to));
    union(nodeKey(w.from), nodeKey(w.to));
  }
  const netOf = (ref: CircuitTerminalRef): string => find(nodeKey(ref));

  // --- Cặp jack hoạt động theo thang đo (dây cắm jack không hoạt động vẫn
  // lưu nhưng solver bỏ qua khi đo; UI báo "sai jack" ở Vòng 14).
  const activePairOf = (
    meter: SceneInstance,
  ): { a: CircuitTerminalRef; b: CircuitTerminalRef; resistanceOhms: number } | null => {
    // Đợt 1 điện: analog chỉ một cặp cọc (+)/(−); R trong theo thang
    // đang chọn vào solver như điện trở thật (ampe nối tiếp đổi mạch,
    // vôn song song rút dòng nhỏ — đúng vật lí, là bài học).
    const arch = archOf(meter);
    if (arch === 'analog-ammeter' || arch === 'analog-voltmeter') {
      const spec =
        arch === 'analog-ammeter' ? ANALOG_AMMETER_SPEC : ANALOG_VOLTMETER_SPEC;
      return {
        a: { instanceId: meter.instanceId, terminalId: 'pos' },
        b: { instanceId: meter.instanceId, terminalId: 'neg' },
        resistanceOhms: analogInternalOhms(
          spec,
          meter.instanceState.analogRangeMax,
        ),
      };
    }
    const mode =
      (meter.instanceState.multimeterMode as string | undefined) ??
      (meter.assetId === 'OL3D-EQP-AMP-0001' ? 'DCA' : 'DCV');
    if (mode === 'A' || mode === 'DCA') {
      return {
        a: { instanceId: meter.instanceId, terminalId: 'com' },
        b: { instanceId: meter.instanceId, terminalId: '10a' },
        resistanceOhms: AMMETER_INTERNAL_RESISTANCE_OHMS,
      };
    }
    // V / DCV / Ω đều đo qua cặp (com, v).
    return {
      a: { instanceId: meter.instanceId, terminalId: 'com' },
      b: { instanceId: meter.instanceId, terminalId: 'v' },
      resistanceOhms: VOLTMETER_INTERNAL_RESISTANCE_OHMS,
    };
  };
  const inactiveTerminalsOf = (meter: SceneInstance): string[] => {
    const arch = archOf(meter);
    if (arch === 'analog-ammeter' || arch === 'analog-voltmeter') return [];
    const mode =
      (meter.instanceState.multimeterMode as string | undefined) ??
      (meter.assetId === 'OL3D-EQP-AMP-0001' ? 'DCA' : 'DCV');
    return mode === 'A' || mode === 'DCA' ? ['v'] : ['10a'];
  };

  // --- (2) Backbone kín: PSU+→RHE→RES→PSU− liên thông qua dây.
  // Đường đi bắt buộc qua CẢ RHE lẫn RES (dây nối tắt PSU+→PSU− không tính).
  const refOf = (inst: SceneInstance | undefined, terminalId: string): CircuitTerminalRef | null =>
    inst ? { instanceId: inst.instanceId, terminalId } : null;
  const psuPos = refOf(psu, 'pos');
  const psuNeg = refOf(psu, 'neg');
  const rheA = refOf(rhe, 'a');
  const rheB = refOf(rhe, 'b');
  const resA = refOf(res, 'a');
  const resB = refOf(res, 'b');

  // Vòng 13 — Sửa: linh kiện 0 Ω (biến trở vặn về 0) là dây dẫn, không
  // phải điện trở — gộp 2 đầu của nó thành một net TRƯỚC khi dựng đồ thị.
  // Nếu không, cạnh trở r = 0 cho dẫn nạp 1/0 = Infinity trong phân tích
  // nút → điện áp NaN, mọi số đo thành NaN/0 (lỗi phát hiện qua fixture
  // WF-12 RHE=0 ở verify-vong4-guards.ts).
  if (rhe && rRhe === 0 && rheA && rheB) union(nodeKey(rheA), nodeKey(rheB));
  for (const rInst of resistors) {
    if (resistanceOfResistor(rInst) === 0) {
      union(
        nodeKey({ instanceId: rInst.instanceId, terminalId: 'a' }),
        nodeKey({ instanceId: rInst.instanceId, terminalId: 'b' }),
      );
    }
  }
  // Vòng 14 (1b): bóng 0 Ω cũng là dây dẫn — gộp 2 đầu thành một net
  // (nhánh đó đọc 0 V, không sáng; xem §4, topology 'invalid').
  for (const s of sockets) {
    if (bulbResistanceOf(s) === 0) {
      union(nodeKey({ instanceId: s.instanceId, terminalId: 'a' }), nodeKey({ instanceId: s.instanceId, terminalId: 'b' }));
    }
  }

  // BFS trên đồ thị các net, cạnh = linh kiện nội bộ cho trước.
  const connectedVia = (
    edges: Array<[string, string]>,
    fromNet: string,
    toNet: string,
  ): boolean => {
    if (fromNet === toNet) return true;
    const adj = new Map<string, string[]>();
    const add = (u: string, v: string): void => {
      if (!adj.has(u)) adj.set(u, []);
      if (!adj.has(v)) adj.set(v, []);
      adj.get(u)?.push(v);
      adj.get(v)?.push(u);
    };
    for (const [u, v] of edges) add(u, v);
    const seen = new Set<string>([fromNet]);
    const queue = [fromNet];
    while (queue.length > 0) {
      const cur = queue.shift() as string;
      for (const nb of adj.get(cur) ?? []) {
        if (nb === toNet) return true;
        if (!seen.has(nb)) {
          seen.add(nb);
          queue.push(nb);
        }
      }
    }
    return false;
  };

  // --- Vòng 42 (WF-05 bước 2): vòng đèn — công tắc K + predicate vòng đèn.
  // K là nối 0 Ω CÓ ĐIỀU KIỆN (đóng → gộp 2 net; mở → không gộp), KHÔNG
  // phải cạnh trở, KHÔNG vào steps/resistorEdges (thiết kế V42 §3).
  // loopEdges CHỈ gồm cạnh nối tiếp trở thấp (AMP + SOC + RHE/RES nếu có)
  // — KHÔNG gồm meterEdges: vôn kế 10 MΩ bắc qua bóng sẽ "khép vòng" giả
  // (thiết kế V42 §5). Cạnh AMP chỉ tính khi cặp jack hoạt động là cặp đo
  // dòng (trở 0,01 Ω); AMP để thang V là một vôn kế, cạnh của nó không
  // phải cạnh nối tiếp trở thấp.
  // Thứ tự bắt buộc: tính loopClosedWithoutSwitch + missingLampLoopSegment
  // TRƯỚC union của K (net chỉ từ dây nối), rồi mới union K có điều kiện,
  // rồi mới tính lampLoopClosed (thiết kế V42 §9.2).
  const swt = instances.find((i) => onBench(i) && archOf(i) === 'switch-spst');
  const swtClosed = swt?.instanceState.isClosed === true;
  const swtA = refOf(swt, 'a');
  const swtB = refOf(swt, 'b');
  const ampInst = meters.find(
    (m) =>
      m.assetId === 'OL3D-EQP-AMP-0001' || archOf(m) === 'analog-ammeter',
  );
  const ampPair = ampInst ? activePairOf(ampInst) : null;
  const lampLoopEdges = (): Array<[string, string]> => {
    const edges: Array<[string, string]> = [];
    if (rheA && rheB) edges.push([netOf(rheA), netOf(rheB)]);
    for (const rInst of resistors) {
      edges.push([
        netOf({ instanceId: rInst.instanceId, terminalId: 'a' }),
        netOf({ instanceId: rInst.instanceId, terminalId: 'b' }),
      ]);
    }
    if (
      ampPair &&
      ampPair.resistanceOhms <= 0.5 &&
      wiredTerminals.has(nodeKey(ampPair.a)) &&
      wiredTerminals.has(nodeKey(ampPair.b))
    ) {
      edges.push([netOf(ampPair.a), netOf(ampPair.b)]);
    }
    for (const s of sockets) {
      if (bulbResistanceOf(s) <= 0) continue;
      edges.push([
        netOf({ instanceId: s.instanceId, terminalId: 'a' }),
        netOf({ instanceId: s.instanceId, terminalId: 'b' }),
      ]);
    }
    return edges;
  };
  // Vòng đèn phải ĐI QUA bóng (SOC): một đường PSU+→PSU− chỉ qua
  // RHE/RES/AMP (vd mạch WF-12 không có bóng) KHÔNG phải vòng đèn —
  // kiểm bằng cách nối PSU+ tới một đầu đui và đầu kia tới PSU−,
  // chấp nhận cả 2 chiều mắc dây.
  const lampLoopClosedVia = (edges: Array<[string, string]>): boolean => {
    if (!psuPos || !psuNeg) return false;
    const posNet = netOf(psuPos);
    const negNet = netOf(psuNeg);
    return sockets.some((s) => {
      const aNet = netOf({ instanceId: s.instanceId, terminalId: 'a' });
      const bNet = netOf({ instanceId: s.instanceId, terminalId: 'b' });
      return (
        (connectedVia(edges, posNet, aNet) && connectedVia(edges, bNet, negNet)) ||
        (connectedVia(edges, posNet, bNet) && connectedVia(edges, aNet, negNet))
      );
    });
  };
  const lampLoopClosedWithoutSwitch = lampLoopClosedVia(lampLoopEdges());
  // Đoạn thiếu đầu tiên của vòng đèn, theo đúng thứ tự mắc dây trong bài
  // PSU(+) → K → AMP → SOC → PSU(−); chấp nhận cả 2 chiều nối dây ở mỗi
  // đoạn; một đoạn một lần (thiết kế V42 §4.2). Tính TRƯỚC union của K.
  // Trả '' khi không thiếu đoạn dây nào — giá trị cuối (xem dưới) chỉ
  // thành 'kiểm tra lại các đầu dây' khi vòng vẫn hở dù đủ dây (vd K mở).
  const missingLampLoopSegment = (): string => {
    if (!psu || !swt || !ampInst || sockets.length === 0) return 'thiếu thiết bị';
    if (!psuPos || !psuNeg || !swtA || !swtB) return 'thiếu thiết bị';
    const posNet = netOf(psuPos);
    const negNet = netOf(psuNeg);
    const swtNets = [netOf(swtA), netOf(swtB)];
    if (posNet !== swtNets[0] && posNet !== swtNets[1]) return 'PSU(+) → khóa K';
    const ampNets = ampPair ? [netOf(ampPair.a), netOf(ampPair.b)] : [];
    if (!swtNets.some((n) => ampNets.includes(n))) return 'khóa K → ampe kế';
    const soc = sockets[0]!;
    const socNets = [
      netOf({ instanceId: soc.instanceId, terminalId: 'a' }),
      netOf({ instanceId: soc.instanceId, terminalId: 'b' }),
    ];
    if (!ampNets.some((n) => socNets.includes(n))) return 'ampe kế → bóng đèn';
    if (!socNets.includes(negNet)) return 'bóng đèn → PSU(−)';
    return '';
  };
  const lampLoopMissingSegmentRaw = missingLampLoopSegment();
  // Union có điều kiện của K: chỉ khi K ĐÓNG. K mở thì 2 phía K tách net;
  // phía sau K chỉ nối với PSU(−) qua các cạnh trở nên U_bóng = 0, I = 0.
  if (swt && swtClosed && swtA && swtB) {
    union(nodeKey(swtA), nodeKey(swtB));
  }
  const lampLoopClosed = lampLoopClosedVia(lampLoopEdges());
  // Lưu ý: khi đoản mạch (posNet === negNet) thì connectedVia trả true
  // theo nghĩa suy biến; guard b.4 kiểm isShortCircuit (s4e) TRƯỚC khi
  // đọc lampLoopClosed nên không ảnh hưởng chẩn đoán.
  const lampLoopMissingSegment =
    lampLoopMissingSegmentRaw === '' && !lampLoopClosed
      ? 'kiểm tra lại các đầu dây'
      : lampLoopMissingSegmentRaw;
  const lampLoopFields = {
    lampLoopClosed,
    lampLoopSwitchBypassed: lampLoopClosedWithoutSwitch,
    lampLoopMissingSegment,
  };

  const rheEdge: [string, string] | null =
    rheA && rheB ? [netOf(rheA), netOf(rheB)] : null;
  const resEdge: [string, string] | null =
    resA && resB ? [netOf(resA), netOf(resB)] : null;
  // Đ7: cạnh mọi điện trở mẫu (instanceId + 2 net + R) dùng chung cho
  // backbone, phân tích nút và phân loại topology.
  const resistorSampleEdges = resistors.map((rInst) => ({
    instanceId: rInst.instanceId,
    u: netOf({ instanceId: rInst.instanceId, terminalId: 'a' }),
    v: netOf({ instanceId: rInst.instanceId, terminalId: 'b' }),
    r: resistanceOfResistor(rInst),
  }));

  const meterPairs = new Map<
    string,
    { a: CircuitTerminalRef; b: CircuitTerminalRef; resistanceOhms: number }
  >();
  for (const m of meters) {
    const pair = activePairOf(m);
    if (pair) meterPairs.set(m.instanceId, pair);
  }

  // --- (2) Backbone kín: tồn tại ĐƯỜNG ĐI từ PSU+ tới PSU− đi qua CẢ cọc
  // RHE lẫn RES (dây nối tắt PSU+→PSU− không tính; đồng hồ nối tiếp trong
  // vòng cũng là một cạnh của đường đi). BFS trên trạng thái
  // (net, đã qua RHE, đã qua RES) — đồ thị nhỏ nên chi phí không đáng kể.
  const meterEdges: Array<{ u: string; v: string; owner: string }> = [];
  for (const m of meters) {
    const pair = meterPairs.get(m.instanceId);
    if (!pair) continue;
    if (
      wiredTerminals.has(nodeKey(pair.a)) &&
      wiredTerminals.has(nodeKey(pair.b))
    ) {
      meterEdges.push({ u: netOf(pair.a), v: netOf(pair.b), owner: m.instanceId });
    }
  }
  // Vòng 14 (1b): cạnh từng bóng (R > 0 mới có cạnh; bóng 0 Ω đã gộp 2
  // đầu thành một net ở trên nên không có cạnh). Dùng chung cho phân
  // tích nút (§3), bridge test (§4) và tính nhánh bóng.
  const socketEdges: Array<{ instanceId: string; u: string; v: string; r: number }> = [];
  for (const s of sockets) {
    const r = bulbResistanceOf(s);
    if (r <= 0) continue;
    const a = { instanceId: s.instanceId, terminalId: 'a' };
    const b = { instanceId: s.instanceId, terminalId: 'b' };
    socketEdges.push({ instanceId: s.instanceId, u: netOf(a), v: netOf(b), r });
  }
  const existsBackbonePath = (): boolean => {
    if (!psuPos || !psuNeg || !rheEdge || !resEdge) return false;
    const start = netOf(psuPos);
    const goal = netOf(psuNeg);
    // Cạnh linh kiện: RHE đặt cờ rhe, RES đặt cờ res, đồng hồ không đổi cờ.
    type Step = { u: string; v: string; rhe: boolean; res: boolean };
    const steps: Step[] = [
      { u: rheEdge[0], v: rheEdge[1], rhe: true, res: false },
      ...resistorSampleEdges.map((e) => ({ u: e.u, v: e.v, rhe: false, res: true })),
      ...meterEdges.map((e) => ({ u: e.u, v: e.v, rhe: false, res: false })),
    ];
    const seen = new Set<string>();
    const queue: Array<{ net: string; usedRhe: boolean; usedRes: boolean }> = [
      { net: start, usedRhe: false, usedRes: false },
    ];
    seen.add(`${start}|0|0`);
    while (queue.length > 0) {
      const cur = queue.shift() as { net: string; usedRhe: boolean; usedRes: boolean };
      if (cur.net === goal && cur.usedRhe && cur.usedRes) return true;
      for (const s of steps) {
        let next: string | null = null;
        if (s.u === cur.net) next = s.v;
        else if (s.v === cur.net) next = s.u;
        if (next === null) continue;
        const usedRhe = cur.usedRhe || s.rhe;
        const usedRes = cur.usedRes || s.res;
        const key = `${next}|${usedRhe ? 1 : 0}|${usedRes ? 1 : 0}`;
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({ net: next, usedRhe, usedRes });
      }
    }
    return false;
  };
  const backboneClosed = existsBackbonePath();

  // Đoạn backbone nào còn thiếu — để guard s1 nói rõ cho học sinh.
  const missingBackboneSegment = (): string => {
    if (!psu || !res || !rhe) return 'thiếu thiết bị';
    if (!psuPos || !psuNeg || !rheA || !rheB || !resA || !resB) return 'thiếu thiết bị';
    const posNet = netOf(psuPos);
    const negNet = netOf(psuNeg);
    const rheANet = netOf(rheA);
    const rheBNet = netOf(rheB);
    const resANet = netOf(resA);
    const resBNet = netOf(resB);
    if (posNet !== rheANet && posNet !== rheBNet) return 'PSU(+) → biến trở';
    if (
      rheANet !== resANet &&
      rheANet !== resBNet &&
      rheBNet !== resANet &&
      rheBNet !== resBNet
    )
      return 'biến trở → điện trở mẫu';
    if (resANet !== negNet && resBNet !== negNet) return 'điện trở mẫu → PSU(−)';
    return 'kiểm tra lại các đầu dây';
  };

  // --- Đoản mạch: ampe kế (hoặc dây) bắc trực tiếp qua PSU+/PSU−.
  let isShortCircuit = false;
  if (psuPos && psuNeg && netOf(psuPos) === netOf(psuNeg)) {
    isShortCircuit = true; // Dây nối tắt 2 cọc nguồn.
  }
  if (psuPos && psuNeg) {
    const posNet = netOf(psuPos);
    const negNet = netOf(psuNeg);
    for (const m of meters) {
      if (
        m.assetId !== 'OL3D-EQP-AMP-0001' &&
        archOf(m) !== 'analog-ammeter'
      )
        continue;
      const pair = meterPairs.get(m.instanceId);
      if (!pair) continue;
      const na = netOf(pair.a);
      const nb = netOf(pair.b);
      if (
        (na === posNet && nb === negNet) ||
        (na === negNet && nb === posNet)
      ) {
        isShortCircuit = true;
      }
    }
  }

  // --- (3) Phân tích nút (nodal analysis): điện áp từng net.
  // Cạnh trở: RHE, RES, đồng hồ (chỉ khi cả 2 đầu hoạt động đều có dây).
  // PSU là nguồn áp lý tưởng: net neg = 0 V, net pos = U (kể cả khi PSU tắt
  // thì U = 0 — mọi số đo về 0, không bịa).
  const voltageByNet = new Map<string, number>();
  const resistorEdges: Array<{ u: string; v: string; r: number }> = [];
  // Cạnh 0 Ω đã gộp thành một net ở trên (coi như dây dẫn) nên không đưa
  // vào phân tích nút — 1/0 = Infinity sẽ làm NaN toàn bộ điện áp.
  if (rheEdge && rhe && rRhe > 0) resistorEdges.push({ u: rheEdge[0], v: rheEdge[1], r: rRhe });
  // Đ7: mọi điện trở mẫu R > 0 là một cạnh trở riêng trong phân tích nút.
  for (const e of resistorSampleEdges) {
    if (e.r > 0) resistorEdges.push({ u: e.u, v: e.v, r: e.r });
  }
  // Vòng 14 (1b): cạnh bóng — phân tích nút tự tính U/I từng bóng, khớp
  // số của solver 2 bóng cũ đã xoá ở §1f (nối tiếp 6 V → U1 = U2 = 3 V,
  // I = 0,25 A; song song 6 V → U1 = U2 = 6 V, I1 = I2 = 0,5 A).
  for (const e of socketEdges) resistorEdges.push({ u: e.u, v: e.v, r: e.r });
  for (const m of meters) {
    const pair = meterPairs.get(m.instanceId);
    if (!pair) continue;
    if (
      wiredTerminals.has(nodeKey(pair.a)) &&
      wiredTerminals.has(nodeKey(pair.b))
    ) {
      resistorEdges.push({
        u: netOf(pair.a),
        v: netOf(pair.b),
        r: pair.resistanceOhms,
      });
    }
  }
  if (psuPos && psuNeg && netOf(psuPos) !== netOf(psuNeg)) {
    const u = psuOn ? supplyVoltageV : 0;
    const posNet = netOf(psuPos);
    const negNet = netOf(psuNeg);
    voltageByNet.set(negNet, 0);
    // Đợt 1 điện: PSU lý tưởng cố định net pos = U đặt. Bộ pin là nguồn
    // Thevenin (ℰ nối tiếp r): net pos là ẩn số, cạnh dẫn nạp 1/r về
    // net neg + bơm dòng ℰ/r — phân tích nút tự cho U_cực = nℰ − Ir
    // với mọi cách mắc tải, kể cả hở mạch (U_cực = ℰ) và ngắn mạch
    // qua tải trở thấp (U_cực sụt về gần 0, không vô cực/NaN).
    const isBattery = sourceKind === 'battery' && sourceInternalOhms > 0;
    if (!isBattery) voltageByNet.set(posNet, u);
    // Ẩn số: mọi net xuất hiện trong cạnh trở, trừ 2 net đã biết.
    const unknownNets: string[] = [];
    const unknownIndex = new Map<string, number>();
    for (const e of resistorEdges) {
      for (const n of [e.u, e.v]) {
        if (
          n !== negNet &&
          (isBattery || n !== posNet) &&
          !unknownIndex.has(n)
        ) {
          unknownIndex.set(n, unknownNets.length);
          unknownNets.push(n);
        }
      }
    }
    if (isBattery && !unknownIndex.has(posNet)) {
      unknownIndex.set(posNet, unknownNets.length);
      unknownNets.push(posNet);
    }
    const n = unknownNets.length;
    if (n > 0) {
      // Ma trận dẫn nạp G·V = I (KCL từng nút ẩn; nguồn áp đóng góp vào vế phải).
      const mat: number[][] = Array.from({ length: n }, () =>
        Array.from({ length: n + 1 }, () => 0),
      );
      for (const e of resistorEdges) {
        const g = 1 / e.r;
        const iu = unknownIndex.get(e.u);
        const iv = unknownIndex.get(e.v);
        if (iu !== undefined && iv !== undefined) {
          mat[iu][iu] += g;
          mat[iv][iv] += g;
          mat[iu][iv] -= g;
          mat[iv][iu] -= g;
        } else if (iu !== undefined) {
          mat[iu][iu] += g;
          mat[iu][n] += (voltageByNet.get(e.v) ?? 0) * g;
        } else if (iv !== undefined) {
          mat[iv][iv] += g;
          mat[iv][n] += (voltageByNet.get(e.u) ?? 0) * g;
        }
      }
      if (isBattery) {
        const gInt = 1 / sourceInternalOhms;
        const iPos = unknownIndex.get(posNet);
        if (iPos !== undefined) {
          mat[iPos][iPos] += gInt;
          mat[iPos][n] += sourceEmfV * gInt;
        }
      }
      // Khử Gauss với pivot từng phần (n ≤ 8 nên chi phí không đáng kể).
      for (let col = 0; col < n; col++) {
        let pivot = col;
        for (let row = col + 1; row < n; row++) {
          if (Math.abs(mat[row][col]) > Math.abs(mat[pivot][col])) pivot = row;
        }
        if (Math.abs(mat[pivot][col]) < 1e-12) continue; // Nút nổi — điện áp giữ 0.
        if (pivot !== col) {
          const tmp = mat[pivot];
          mat[pivot] = mat[col];
          mat[col] = tmp;
        }
        for (let row = col + 1; row < n; row++) {
          const factor = mat[row][col] / mat[col][col];
          if (factor === 0) continue;
          for (let k = col; k <= n; k++) mat[row][k] -= factor * mat[col][k];
        }
      }
      const solved = new Array<number>(n).fill(0);
      for (let row = n - 1; row >= 0; row--) {
        let sum = mat[row][n];
        for (let k = row + 1; k < n; k++) sum -= mat[row][k] * solved[k];
        solved[row] =
          Math.abs(mat[row][row]) < 1e-12 ? 0 : sum / mat[row][row];
      }
      unknownNets.forEach((net, i) => voltageByNet.set(net, solved[i]));
    }
  }
  const voltageOfNet = (net: string): number => voltageByNet.get(net) ?? 0;

  // Đợt 1 điện: U_cực + dòng nguồn từ cùng phân tích nút (một nguồn
  // sự thật). Pin hở mạch: U_cực = ℰ, I = 0. Ngắn mạch trực tiếp 2 cực
  // (pos/neg chung net): U_cực = 0, I_ngắn = ℰ/r — chỉ cảnh báo, không
  // cầu chì đứt đợt này (CLB chốt 27/12).
  const sourceFields = ((): Pick<
    WiredCircuitState,
    | 'sourceKind'
    | 'sourceEmfV'
    | 'sourceInternalOhms'
    | 'sourceTerminalVoltageV'
    | 'sourceCurrentA'
  > => {
    if (!psu || !psuPos || !psuNeg) {
      return {
        sourceKind: null,
        sourceEmfV: 0,
        sourceInternalOhms: 0,
        sourceTerminalVoltageV: 0,
        sourceCurrentA: 0,
      };
    }
    const posNet = netOf(psuPos);
    const negNet = netOf(psuNeg);
    if (posNet === negNet) {
      return {
        sourceKind,
        sourceEmfV: sourceKind === 'battery' ? sourceEmfV : supplyVoltageV,
        sourceInternalOhms,
        sourceTerminalVoltageV: 0,
        sourceCurrentA:
          sourceKind === 'battery' && sourceInternalOhms > 0
            ? sourceEmfV / sourceInternalOhms
            : 0,
      };
    }
    const terminalV = Math.abs(voltageOfNet(posNet) - voltageOfNet(negNet));
    let loadCurrentA = 0;
    for (const e of resistorEdges) {
      if (e.u === posNet) loadCurrentA += (voltageOfNet(e.u) - voltageOfNet(e.v)) / e.r;
      else if (e.v === posNet)
        loadCurrentA += (voltageOfNet(e.v) - voltageOfNet(e.u)) / e.r;
    }
    return {
      sourceKind,
      sourceEmfV: sourceKind === 'battery' ? sourceEmfV : supplyVoltageV,
      sourceInternalOhms,
      sourceTerminalVoltageV: Number.isFinite(terminalV) ? terminalV : 0,
      sourceCurrentA: Number.isFinite(loadCurrentA) ? loadCurrentA : 0,
    };
  })();

  // --- Dòng mạch chính + U_RES (qua sụt áp trên RHE / RES — tự động gồm
  // R_A khi ampe kế đang nối tiếp trong vòng).
  const isCircuitClosed = backboneClosed && psuOn && !isShortCircuit;
  let currentA = 0;
  let voltageAtResistorV = 0;
  if (isCircuitClosed && rheEdge && resEdge) {
    const vRhe = Math.abs(voltageOfNet(rheEdge[0]) - voltageOfNet(rheEdge[1]));
    const vRes = Math.abs(voltageOfNet(resEdge[0]) - voltageOfNet(resEdge[1]));
    const iCandidate = rRhe > 0 ? vRhe / rRhe : vRes / rRes;
    // Vòng 13 — Sửa: không để NaN lọt vào số đo (trường hợp bệnh lý cả
    // hai điện trở đều 0 Ω: 0/0; RES thật luôn 10 Ω nên chỉ xảy ra trong
    // fixture — dòng khi đó chỉ còn giới hạn bởi R_A, ghi 0 thay vì NaN).
    currentA = Number.isFinite(iCandidate) ? iCandidate : 0;
    voltageAtResistorV = Number.isFinite(vRes) ? vRes : 0;
  }

  // --- (4) Phân loại từng đồng hồ bằng bridge test: bỏ cạnh của đồng hồ;
  // nếu 2 đầu mất liên thông → nối tiếp; còn liên thông → song song.
  // Cạnh nguồn PSU KHÔNG tính là đường vòng (nếu không, mọi đồng hồ nối
  // tiếp trong vòng kín đều bị nhận nhầm thành song song qua nguồn).
  // Ngoại lệ: đồng hồ đang đoản mạch nguồn (2 đầu = PSU+/PSU−) → song song.
  const connEdges: Array<{ u: string; v: string; owner: string }> = [];
  if (rheEdge) connEdges.push({ u: rheEdge[0], v: rheEdge[1], owner: 'rheostat' });
  for (const e of resistorSampleEdges) {
    connEdges.push({ u: e.u, v: e.v, owner: e.instanceId });
  }
  connEdges.push(...meterEdges);
  // Vòng 14 (1b): cạnh bóng vào đồ thị liên thông — bridge test của bóng
  // và của đồng hồ đều dùng chung (VOL bắc qua bóng cần cạnh này).
  for (const e of socketEdges) connEdges.push({ u: e.u, v: e.v, owner: e.instanceId });
  const componentNets: Array<{ instanceId: string; nets: [string, string] }> = [];
  if (psu && psuPos && psuNeg)
    componentNets.push({
      instanceId: psu.instanceId,
      nets: [netOf(psuPos), netOf(psuNeg)],
    });
  if (rhe && rheA && rheB)
    componentNets.push({
      instanceId: rhe.instanceId,
      nets: [netOf(rheA), netOf(rheB)],
    });
  for (const e of resistorSampleEdges) {
    componentNets.push({ instanceId: e.instanceId, nets: [e.u, e.v] });
  }
  // Vòng 14 (1b): đui đèn vào bảng net — VOL song song qua bóng thì
  // parallelAcrossInstanceId là đui đèn đó (guard WF-13 s2 cần).
  for (const s of sockets) {
    componentNets.push({
      instanceId: s.instanceId,
      nets: [
        netOf({ instanceId: s.instanceId, terminalId: 'a' }),
        netOf({ instanceId: s.instanceId, terminalId: 'b' }),
      ],
    });
  }

  // Vòng 14 (1b) — Phân loại nối tiếp / song song cho đồng hồ và bóng.
  // Bridge test thuần của Vòng 13 ("bỏ cạnh, còn liên thông → song song")
  // chỉ đúng với mạch một vòng: trong mạch nhiều nhánh nó phân loại sai
  // 2 trường hợp — vôn kế 10 MΩ bắc qua bóng làm bóng thành "song song"
  // (guard WF-13 s2 sẽ fail oan ngay khi học sinh nối đúng vôn kế), và
  // ampe kế nối tiếp trong một nhánh song song thành "song song" (dòng
  // qua nhánh kia + qua bóng tạo đường vòng giả). Bộ 3 luật sau sửa cả hai:
  // Luật 1 — 2 đầu trùng net với một linh kiện → song song qua linh kiện
  //   đó (đồng hồ bắc qua điện trở/bóng/nguồn; bóng bắc qua nguồn).
  // Luật 2 — nối tiếp với một linh kiện C: bỏ cạnh này thì không còn
  //   đường PSU+→PSU− nào đi qua C (dòng qua C bắt buộc qua cạnh này).
  //   Đồng hồ đo không làm đổi topology của linh kiện khác và ngược lại.
  // Luật 3 — còn lại: bridge test cũ (bỏ cạnh, còn liên thông → song song).
  const classifyEdgeTopology = (
    netA: string,
    netB: string,
    owner: string,
  ): 'series' | 'parallel' => {
    // Luật 1 — 2 đầu trùng net với một linh kiện KHÁC → song song qua
    // linh kiện đó (đồng hồ bắc qua điện trở/bóng/nguồn; bóng bắc qua nguồn).
    // (Loại chính linh kiện đang phân loại — nếu không, mọi bóng/đồng hồ
    // đều trùng net với chính nó và luôn thành song song.)
    for (const comp of componentNets) {
      if (comp.instanceId === owner) continue;
      const [cA, cB] = comp.nets;
      if (
        (netA === cA && netB === cB) ||
        (netA === cB && netB === cA)
      ) {
        return 'parallel';
      }
    }
    if (psuPos && psuNeg) {
      const posNet = netOf(psuPos);
      const negNet = netOf(psuNeg);
      // Đồ thị cho luật 2 chỉ gồm CẠNH LINH KIỆN (RHE/RES/bóng) + cạnh
      // đang phân loại: dây đo của đồng hồ KHÁC bị loại — vôn kế 10 MΩ
      // bắc qua bóng không được tính là đường dẫn làm mất tính nối tiếp
      // của bóng (nếu không, bóng trong mạch nối tiếp thành "song song"
      // ngay khi học sinh nối đúng vôn kế vào đo).
      const meterOwners = new Set(meters.map((m) => m.instanceId));
      for (const comp of componentNets) {
        if (comp.instanceId === psu?.instanceId) continue;
        if (comp.instanceId === owner) continue;
        const [cA, cB] = comp.nets;
        // Có đường PSU+→PSU− đi qua C không (tính trong đồ thị đã bỏ
        // cạnh của C; cạnh đang phân loại có mặt hay không tùy includeSelf)?
        const pathThroughC = (includeSelf: boolean): boolean => {
          const edges = connEdges
            .filter((e) => {
              if (e.owner === comp.instanceId) return false;
              if (e.owner === owner) return includeSelf;
              if (meterOwners.has(e.owner)) return false;
              return true;
            })
            .map((e): [string, string] => [e.u, e.v]);
          return (
            (connectedVia(edges, posNet, cA) &&
              connectedVia(edges, cB, negNet)) ||
            (connectedVia(edges, posNet, cB) &&
              connectedVia(edges, cA, negNet))
          );
        };
        // C phải đang nằm trong mạch (có đường qua nó khi còn cạnh này);
        // bỏ cạnh này mà mất đường → cạnh này nối tiếp với C.
        if (pathThroughC(true) && !pathThroughC(false)) return 'series';
      }
    }
    const others = connEdges
      .filter((e) => e.owner !== owner)
      .map((e): [string, string] => [e.u, e.v]);
    return connectedVia(others, netA, netB) ? 'parallel' : 'series';
  };

  const meterReadings: Record<string, WiredMeterReading> = {};
  for (const m of meters) {
    const pair = meterPairs.get(m.instanceId);
    if (!pair) continue;
    const aWired = wiredTerminals.has(nodeKey(pair.a));
    const bWired = wiredTerminals.has(nodeKey(pair.b));
    const inactiveWired = inactiveTerminalsOf(m).some((tid) =>
      wiredTerminals.has(nodeKey({ instanceId: m.instanceId, terminalId: tid })),
    );
    if (!aWired || !bWired) {
      // 0–1 dây: mạch hở, không trigger; dây cắm sai jack thì ghi rõ lý do.
      meterReadings[m.instanceId] = {
        topology: 'incomplete',
        reasonKey: inactiveWired
          ? 'solver.wiring.wrongJack'
          : 'solver.wiring.meterIncomplete',
        reasonParams: {},
      };
      continue;
    }
    const netA = netOf(pair.a);
    const netB = netOf(pair.b);
    if (netA === netB) {
      // Cả 2 đầu dây tới cùng một node → đo 0, không trigger.
      meterReadings[m.instanceId] = {
        topology: 'invalid',
        from: pair.a,
        to: pair.b,
        measuredVoltageV: 0,
        measuredCurrentA: 0,
        reasonKey: 'solver.wiring.meterInvalid',
        reasonParams: {},
      };
      continue;
    }
    // Chỉ bỏ đúng cạnh của đồng hồ này (nhiều cạnh có thể chung 2 đầu mút,
    // vd VOL song song với RES — không được xoá cả cạnh RES theo).
    const isParallel =
      classifyEdgeTopology(netA, netB, m.instanceId) === 'parallel';
    const signedVoltage = voltageOfNet(netA) - voltageOfNet(netB);
    const voltage = Math.abs(signedVoltage);
    const current = voltage / pair.resistanceOhms;
    let parallelAcrossInstanceId: string | null = null;
    if (isParallel) {
      for (const comp of componentNets) {
        const [cA, cB] = comp.nets;
        if (
          (netA === cA && netB === cB) ||
          (netA === cB && netB === cA)
        ) {
          parallelAcrossInstanceId = comp.instanceId;
          break;
        }
      }
    }
    meterReadings[m.instanceId] = {
      topology: isParallel ? 'parallel' : 'series',
      measuredVoltageV: voltage,
      measuredCurrentA: current,
      signedMeasuredVoltageV: signedVoltage,
      signedMeasuredCurrentA: signedVoltage / pair.resistanceOhms,
      from: pair.a,
      to: pair.b,
      parallelAcrossInstanceId,
      reasonKey: isParallel
        ? 'solver.wiring.meterParallel'
        : 'solver.wiring.meterSeries',
      reasonParams: {},
    };
  }

  // --- Vòng 14 (1b): U/I từng đui đèn SOC + topology mạch 2 bóng.
  // Bóng chưa nối đủ 2 dây → 'incomplete', 0 V (không trigger, không
  // bịa số); 2 đầu chung một nút (gồm bóng 0 Ω đã gộp net) → 'invalid'.
  // Điện áp lấy từ phân tích nút (§3) nên tự đúng với mọi cách mắc:
  // nối tiếp 6 V → 3 V/bóng; song song 6 V → 6 V/bóng.
  const branchReadings: Record<string, WiredBranchReading> = {};
  for (const s of sockets) {
    const a = { instanceId: s.instanceId, terminalId: 'a' };
    const b = { instanceId: s.instanceId, terminalId: 'b' };
    const base = { instanceId: s.instanceId, voltageV: 0, currentA: 0, isLit: false };
    if (!wiredTerminals.has(nodeKey(a)) || !wiredTerminals.has(nodeKey(b))) {
      branchReadings[s.instanceId] = { ...base, topology: 'incomplete' };
      continue;
    }
    const netA = netOf(a);
    const netB = netOf(b);
    if (netA === netB) {
      branchReadings[s.instanceId] = { ...base, topology: 'invalid' };
      continue;
    }
    const voltage = Math.abs(voltageOfNet(netA) - voltageOfNet(netB));
    const r = bulbResistanceOf(s);
    const current = r > 0 ? voltage / r : 0;
    branchReadings[s.instanceId] = {
      ...base,
      voltageV: Number.isFinite(voltage) ? voltage : 0,
      currentA: Number.isFinite(current) ? current : 0,
      isLit: voltage >= LAMP_IGNITION_THRESHOLD_VOLTAGE_V,
      topology: classifyEdgeTopology(netA, netB, s.instanceId),
    };
  }
  // Topology mạch 2 bóng — suy từ 2 bóng ĐẦU TIÊN trên bàn (cùng thứ tự
  // slice(0, 2) của solver cũ); bóng thứ 3 trở đi không đổi nghĩa bước
  // WF-13. Guard WF-13 KHÔNG được đọc backboneClosed/isCircuitClosed.
  const topoSockets = sockets.slice(0, 2);
  let wiredTopology: WiredCircuitTopology = 'none';
  if (topoSockets.length >= 2) {
    const t0 = branchReadings[topoSockets[0].instanceId]?.topology;
    const t1 = branchReadings[topoSockets[1].instanceId]?.topology;
    wiredTopology =
      t0 === 'incomplete' || t0 === 'invalid' || t1 === 'incomplete' || t1 === 'invalid'
        ? 'open'
        : t0 === t1
          ? (t0 as 'series' | 'parallel')
          : 'mixed';
  }
  // Đoản mạch: nguồn sập áp — mọi nhánh về 0 V / 0 A / tắt (giữ topology
  // đã phân loại, vì cách mắc dây không đổi). Quy ước theo WIRED_EMPTY
  // của Vòng 13: đoản mạch thì mạch không tính như mạch kín bình thường.
  const shortedBranches: Record<string, WiredBranchReading> = {};
  for (const [id, br] of Object.entries(branchReadings)) {
    shortedBranches[id] = { ...br, voltageV: 0, currentA: 0, isLit: false };
  }

  // --- Vòng 14 (1g): điện áp trên đèn quang học OLP (tải áp — KHÔNG đưa
  // vào resistorEdges, đèn không phải điện trở, chỉ lấy |ΔV| giữa 2 cọc
  // từ phân tích nút). Chỉ tính khi cả 2 cọc đều nối dây hợp lệ; PSU tắt
  // thì phân tích nút đặt net pos = 0 nên U = 0; dây quá dài bị loại ở §1
  // nên lampConnected đã sai trong trường hợp đó.
  const lampInst = instances.find((i) => onBench(i) && archOf(i) === 'optical-lamp');
  const lampPosRef = lampInst ? { instanceId: lampInst.instanceId, terminalId: 'pos' } : null;
  const lampNegRef = lampInst ? { instanceId: lampInst.instanceId, terminalId: 'neg' } : null;
  const lampConnected = Boolean(
    lampPosRef &&
      lampNegRef &&
      wiredTerminals.has(nodeKey(lampPosRef)) &&
      wiredTerminals.has(nodeKey(lampNegRef)),
  );
  const lampVoltageV = lampConnected
    ? Math.abs(voltageOfNet(netOf(lampPosRef!)) - voltageOfNet(netOf(lampNegRef!)))
    : 0;

  // --- (5) Lý do tổng thể (ưu tiên: thiếu nguồn → đoản mạch → dây quá dài
  // → thiếu dây backbone → nguồn tắt → mạch kín).
  if (!psu) {
    return {
      ...WIRED_EMPTY,
      ...lampLoopFields,
      ...sourceFields,
      meters: meterReadings,
      branches: branchReadings,
      wiredTopology,
      lampVoltageV,
      lampConnected,
      resistanceTotalOhms,
      ...solverReason('solver.wiring.noPsu', {}),
    };
  }
  if (isShortCircuit) {
    return {
      ...WIRED_EMPTY,
      ...lampLoopFields,
      ...sourceFields,
      isShortCircuit: true,
      backboneClosed,
      meters: meterReadings,
      branches: shortedBranches,
      wiredTopology,
      lampVoltageV: 0,
      lampConnected,
      psuInstanceId: psu.instanceId,
      supplyVoltageV,
      resistanceTotalOhms,
      ...solverReason('solver.wiring.shortCircuit', {}),
    };
  }
  if (droppedTooLong > 0) {
    return {
      ...WIRED_EMPTY,
      ...lampLoopFields,
      ...sourceFields,
      meters: meterReadings,
      branches: branchReadings,
      wiredTopology,
      lampVoltageV,
      lampConnected,
      psuInstanceId: psu.instanceId,
      supplyVoltageV,
      resistanceTotalOhms,
      backboneClosed,
      ...solverReason('solver.wiring.cableTooLong', {
        p0: String(droppedTooLong),
        p1: MAX_ELECTRICAL_CABLE_LENGTH_M.toFixed(2),
      }),
    };
  }
  // Đợt 1 điện: mạch pin + tải (R/bóng) không qua biến trở vẫn là mạch
  // kín thật (dòng nguồn > 0 từ phân tích nút) — backboneClosed giữ
  // nguyên nghĩa WF-12 (qua cả RHE+RES) để guard cũ không đổi nghĩa.
  const batteryLoadClosed =
    sourceKind === 'battery' &&
    !isShortCircuit &&
    sourceFields.sourceCurrentA > 1e-9;
  if (!backboneClosed && !batteryLoadClosed) {
    return {
      ...WIRED_EMPTY,
      ...lampLoopFields,
      ...sourceFields,
      meters: meterReadings,
      branches: branchReadings,
      wiredTopology,
      lampVoltageV,
      lampConnected,
      psuInstanceId: psu.instanceId,
      supplyVoltageV,
      resistanceTotalOhms,
      ...solverReason('solver.wiring.openMissingWire', {
        p0: missingBackboneSegment(),
      }),
    };
  }
  if (!psuOn) {
    return {
      ...WIRED_EMPTY,
      ...lampLoopFields,
      ...sourceFields,
      meters: meterReadings,
      branches: branchReadings,
      wiredTopology,
      lampVoltageV,
      lampConnected,
      psuInstanceId: psu.instanceId,
      supplyVoltageV,
      resistanceTotalOhms,
      backboneClosed,
      ...solverReason('solver.wiring.psuOff', {}),
    };
  }
  return {
    isCircuitClosed: true,
    backboneClosed,
    isShortCircuit: false,
    psuInstanceId: psu.instanceId,
    supplyVoltageV,
    resistanceTotalOhms,
    currentA: backboneClosed ? currentA : sourceFields.sourceCurrentA,
    voltageAtResistorV,
    meters: meterReadings,
    branches: branchReadings,
    wiredTopology,
    lampVoltageV,
    lampConnected,
    ...lampLoopFields,
    ...sourceFields,
    ...solverReason('solver.wiring.closed', {
      p0: supplyVoltageV.toFixed(1),
      p1: resistanceTotalOhms.toFixed(1),
      p2: currentA.toFixed(2),
    }),
  };
}

/**
 * Vòng 13 (1d) — Ghi kết quả solveWiredCircuit vào instanceState (mẫu
 * multimeterValue của reconcile): mỗi đồng hồ nhận meterWiring, PSU nhận
 * wiredCircuit. Guard WF-12 và detect chỉ đọc 2 trường này.
 * Vòng 14 (1b): thêm nhánh bóng (branchVoltageV/branchCurrentA/isLampLit/
 * branchTopology trên mỗi SOC) + mở rộng wiredCircuit trên PSU
 * (wiredTopology/supplyVoltageV/resistanceTotalOhms/currentA/
 * voltageAtResistorV) để guard WF-13 và WF-12 s1/s2 lấy số hiển thị từ
 * trạng thái đã reconcile thay vì gọi solver cũ.
 * Pure — App dùng trong reconcile, test dùng để dựng fixture "đã reconcile".
 */
export function stampWiredCircuitReadings(
  instances: SceneInstance[],
  wired: WiredCircuitState,
): SceneInstance[] {
  return instances.map((inst) => {
    const meter = wired.meters[inst.instanceId];
    if (meter) {
      return {
        ...inst,
        instanceState: {
          ...inst.instanceState,
          meterWiring: {
            topology: meter.topology,
            parallelAcrossInstanceId: meter.parallelAcrossInstanceId ?? null,
            reasonKey: meter.reasonKey,
            reasonParams: meter.reasonParams,
          },
        },
      };
    }
    const branch = wired.branches[inst.instanceId];
    if (branch) {
      return {
        ...inst,
        instanceState: {
          ...inst.instanceState,
          branchVoltageV: Number(branch.voltageV.toFixed(2)),
          branchCurrentA: Number(branch.currentA.toFixed(2)),
          isLampLit: branch.isLit,
          branchTopology: branch.topology,
        },
      };
    }
    if (wired.psuInstanceId && inst.instanceId === wired.psuInstanceId) {
      return {
        ...inst,
        instanceState: {
          ...inst.instanceState,
          wiredCircuit: {
            isClosed: wired.isCircuitClosed,
            backboneClosed: wired.backboneClosed,
            isShortCircuit: wired.isShortCircuit,
            wiredTopology: wired.wiredTopology,
            supplyVoltageV: wired.supplyVoltageV,
            resistanceTotalOhms: wired.resistanceTotalOhms,
            currentA: wired.currentA,
            voltageAtResistorV: wired.voltageAtResistorV,
            lampVoltageV: wired.lampVoltageV,
            lampConnected: wired.lampConnected,
            // Vòng 42 (WF-05 bước 2): vòng đèn — guard b.4 đọc 3 trường này.
            lampLoopClosed: wired.lampLoopClosed,
            lampLoopSwitchBypassed: wired.lampLoopSwitchBypassed,
            lampLoopMissingSegment: wired.lampLoopMissingSegment,
            sourceKind: wired.sourceKind ?? undefined,
            sourceEmfV: wired.sourceEmfV,
            sourceInternalOhms: wired.sourceInternalOhms,
            sourceTerminalVoltageV: wired.sourceTerminalVoltageV,
            sourceCurrentA: wired.sourceCurrentA,
            reasonVi: wired.reasonVi,
            reasonKey: wired.reasonKey,
            reasonParams: wired.reasonParams,
          },
        },
      };
    }
    return inst;
  });
}

// =========================================================================
// Vòng 4 (C-18/C-19) — SOLVER MẠCH 2 BÓNG ĐÈN (WF-13, nối tiếp / song song)
// 2 đui đèn SOC-0001 mắc với 1 nguồn PSU. Điện trở bóng đèn 12 Ω là GIẢ ĐỊNH
// MÔ PHỎNG (chưa có số liệu phòng lab) — ghi rõ trong reason và tài liệu.
// Nối tiếp: R_total = R1+R2, I = U/R_total, U1 = I·R1, U2 = I·R2.
// Song song: U1 = U2 = U_psu, I1 = U/R1, I2 = U/R2, I_total = I1+I2.
// Bóng sáng khi U_nhánh ≥ 2,5 V (ngưỡng LAMP_IGNITION_THRESHOLD_VOLTAGE_V).
// =========================================================================
