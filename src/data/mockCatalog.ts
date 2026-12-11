/**
 * OPENLAB 3D — CẢNH DEMO (mockCatalog sau vòng (b) tách catalog sang lazy)
 *
 * Chỉ giữ INITIAL_DEMO_SCENE (cảnh demo 6 instance) để lần render đầu có
 * cảnh đồng bộ (useState initializer không await được). Dữ liệu catalog
 * MOCK_EQUIPMENT_ASSETS + MOCK_LAB_ENVIRONMENTS đã chuyển nguyên văn sang
 * catalogAssets.ts và chỉ nạp bằng dynamic import sau mount — KHÔNG
 * re-export tĩnh từ file này (re-export sẽ kéo dataset về chunk chính).
 */
import {
  LabScene,
} from '../domain/types';

export const INITIAL_DEMO_SCENE: LabScene = {
  sceneId: 'OL3D-SCN-DEMO-0001',
  sceneRevision: 1,
  name: 'Đo khối lượng riêng của vật rắn',
  environmentId: 'OL3D-ENV-PHYSICS-0001',
  experimentId: 'OL3D-EXP-DENSITY-SOLID-0001',
  // Vòng 13 (1a): cảnh demo chưa có dây nối nào.
  circuitWires: [],
  cameraPreset: {
    position: [0.0, 0.42, 0.82],
    target: [0.0, 0.09, 0.0],
  },
  updatedAt: '2026-10-28T09:00:00Z',
  instances: [
    {
      instanceId: 'inst-balance-01',
      assetId: 'OL3D-EQP-BAL-0001',
      assetVersion: '1.2.0',
      customLabel: 'Cân điện tử',
      parentZone: 'bench-scale',
      transform: {
        positionM: [-0.4, 0.138, -0.45],
        rotationRad: [0, 0, 0],
        displayScale: [0.42, 0.42, 0.42],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        attachmentSlot: 'shelf',
        shelfSlotX: -0.4,
        tareOffsetG: 0,
        measuredMassG: 0,
      },
    },
    {
      instanceId: 'inst-specimen-cyl-01',
      assetId: 'OL3D-EQP-SLD-0001',
      assetVersion: '1.0.0',
      customLabel: 'Vật rắn kim loại',
      parentZone: 'bench-main',
      transform: {
        positionM: [-0.24, 0.138, -0.45],
        rotationRad: [0, 0, 0],
        displayScale: [0.42, 0.42, 0.42],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        attachmentSlot: 'shelf',
        shelfSlotX: -0.24,
      },
    },
    {
      instanceId: 'inst-cylinder-01',
      assetId: 'OL3D-EQP-CYL-0001',
      assetVersion: '1.1.0',
      customLabel: 'Ống đong 100 ml',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [-0.08, 0.138, -0.45],
        rotationRad: [0, 0, 0],
        displayScale: [0.42, 0.42, 0.42],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        attachmentSlot: 'shelf',
        shelfSlotX: -0.08,
        baseLiquidLevelMl: 50,
        liquidLevelMl: 50,
      },
    },
    {
      instanceId: 'inst-overflow-01',
      assetId: 'OL3D-EQP-OVF-0001',
      assetVersion: '1.0.0',
      customLabel: 'Bình tràn',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [0.08, 0.138, -0.45],
        rotationRad: [0, 0, 0],
        displayScale: [0.42, 0.42, 0.42],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        attachmentSlot: 'shelf',
        shelfSlotX: 0.08,
        baseLiquidLevelMl: 210,
        liquidLevelMl: 210,
      },
    },
    {
      instanceId: 'inst-beaker-01',
      assetId: 'OL3D-EQP-BKR-0001',
      assetVersion: '1.0.2',
      customLabel: 'Cốc thủy tinh',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [0.24, 0.138, -0.45],
        rotationRad: [0, 0, 0],
        displayScale: [0.42, 0.42, 0.42],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        attachmentSlot: 'shelf',
        shelfSlotX: 0.24,
        baseLiquidLevelMl: 40,
        liquidLevelMl: 40,
      },
    },
    {
      instanceId: 'inst-dispenser-01',
      assetId: 'OL3D-EQP-WDP-1000',
      assetVersion: '1.1.0',
      customLabel: 'Bình cấp nước (Van ml)',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [0.4, 0.138, -0.45],
        rotationRad: [0, 0, 0],
        displayScale: [0.42, 0.42, 0.42],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        attachmentSlot: 'shelf',
        shelfSlotX: 0.4,
        baseLiquidLevelMl: 850,
        liquidLevelMl: 850,
        isValveOpen: false,
      },
    },
  ],
};
