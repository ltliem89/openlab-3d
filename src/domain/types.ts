/**
 * OPENLAB 3D — DOMAIN TYPES & MODULE CONTRACTS
 * Tuân thủ đặc tả OL3D-MASTER-SPEC v1.0
 * Tách biệt 4 lớp độc lập:
 * 1. Geometry / Presentation Layer
 * 2. Scientific / Technical Metadata Layer
 * 3. Behavior / Capabilities Layer
 * 4. Scene Instance / Placement Layer
 */

export type PublicationStatus =
  | 'draft'
  | 'submitted'
  | 'in-review'
  | 'changes-requested'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'deprecated';

export type VerificationStatus =
  | 'not-verified'
  | 'partially-verified'
  | 'verified'
  | 'failed';

export type DataProvenanceStatus =
  | 'illustrative' // Dữ liệu mẫu minh họa
  | 'reported'     // Dữ liệu do người tạo cung cấp
  | 'measured'     // Đã đo đạc thực nghiệm nhưng chờ hội đồng duyệt
  | 'verified';    // Đã kiểm chứng chuẩn đo lường

export type CapabilityState =
  | 'ui-demo'
  | 'implemented'
  | 'validated'
  | 'not-implemented';

export type ScienceSubject =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'stem'
  | 'general-science';

export type EquipmentGroupGId =
  | 'G01' // Đo chiều dài, kích thước, góc (Thước cặp, Panme, Thước đo góc)
  | 'G02' // Cân, khối lượng, lực, cơ học (Cân điện tử, Lực kế, Quả cân, Ròng rọc)
  | 'G03' // Thời gian, nhiệt độ, điện (Đồng hồ bấm giây, Nhiệt kế, Ampe/Vôn kế, Vạn năng)
  | 'G04' // Chứa & đo thể tích chất lỏng (Ống đong, Buret, Pipet, Bình định mức, Cốc)
  | 'G05' // Hóa học, gia nhiệt (Ống nghiệm, Đèn cồn, Bình tam giác, Bình tràn, Nhiệt lượng kế)
  | 'G06' // Quang học, ánh sáng (Thấu kính, Gương cầu, Lăng kính, Nguồn Laser)
  | 'G07' // Điện tử & mạch điện (Pin, Điện trở, Biến trở, Công tắc, LED, Cuộn cảm ứng)
  | 'G08' // Cơ học, nhiệt học, năng lượng (Xe lăn, Mặt phẳng nghiêng, Lò xo, Khối ma sát)
  | 'G09' // Sinh học, mẫu vật quan sát (Kính hiển vi, Tiêu bản lam kính, Mô hình ADN)
  | 'G10'; // Môi trường, mẫu, sinh thái (Máy đo pH, Máy đo EC/TDS, Độ đục NTU, DO)

export type PhysicsFidelityLevel = 'L1' | 'L2' | 'L3' | 'L4';

export interface MeasurementRecord {
  recordId: string;
  assetId: string;
  assetNameVi: string;
  groupG?: EquipmentGroupGId;
  fidelityLevel: PhysicsFidelityLevel;
  timestamp: number;
  simulationElapsedSec: number;
  data: Record<string, number>;
  unit: string;
  environmentSnapshot?: {
    airTemperatureC: number;
    gravityMps2: number;
    atmosphericPressureKPa: number;
  };
}

export type EquipmentCategoryId =
  | 'mass-measurement'
  | 'volume-measurement'
  | 'force-measurement'
  | 'length-measurement'
  | 'measuring-instrument'
  | 'laboratory-glassware'
  | 'chemical-apparatus'
  | 'solid-specimens'
  | 'hollow-specimens'
  | 'electrical-equipment'
  | 'optical-equipment'
  | 'thermal-equipment'
  | 'biology-microscopy'
  | 'support-hardware';

export type ProceduralArchetype =
  | 'electronic-balance'
  | 'graduated-cylinder'
  | 'beaker-250'
  | 'overflow-can'
  | 'spring-dynamometer'
  | 'vernier-caliper'
  | 'calibration-weight'
  | 'solid-cylinder'
  | 'solid-sphere'
  | 'solid-block'
  | 'erlenmeyer-flask'
  | 'retort-stand'
  | 'optical-lens'
  | 'thermometer'
  | 'alcohol-burner'
  | 'hollow-cylinder'
  | 'laser-source'
  | 'semicircular-slab'
  | 'optical-prism'
  | 'magnifying-glass'
  | 'galvanometer'
  | 'digital-multimeter'
  | 'induction-coil-led'
  | 'porcelain-dish'
  | 'separatory-funnel'
  | 'distillation-flask'
  | 'optical-microscope'
  | 'dna-double-helix'
  | 'water-dispenser'
  | 'optical-bench'
  | 'optical-lamp'
  | 'frosted-f-object'
  | 'optical-screen'
  | 'optical-power-supply'
  | 'optical-lens-box'
  | 'lever-balance-apparatus'
  | 'communicating-vessels-3way'
  | 'ruler-30'
  | 'digital-stopwatch'
  | 'test-tube'
  | 'chemical-sample'
  | 'resistor-sample'
  | 'rheostat'
  | 'switch-spst'
  | 'incandescent-lamp-socket'
  | 'plant-twig-leafy'
  | 'plant-twig-bare'
  | 'ph-indicator-strip'
  | 'wire-gauze'
  | 'inclined-track'
  | 'photogate-sensor'
  | 'analog-ammeter'
  | 'analog-voltmeter'
  | 'battery-pack'
  | 'magnetic-stirrer'
  | 'ph-meter'
  | 'transformer-model'
  | 'ac-power-supply'
  | 'anti-parallel-led-pair'
  | 'transmission-line-model'
  | 'solar-panel'
  | 'wind-turbine'
  | 'hydro-turbine'
  | 'life-timeline';

export interface QuantityValue {
  value: number;
  unit: string;
  uncertainty?: number;
  uncertaintyUnit?: string;
  status: DataProvenanceStatus;
  methodRef?: string;
  measuredAt?: string;
  notes?: string;
}

/**
 * LỚP 1 — HÌNH HỌC VÀ HIỂN THỊ (Geometry / Presentation Layer)
 */
export interface GeometryNodeSpec {
  nodeName: string;
  role: 'root' | 'body' | 'scale_display' | 'scale_marks' | 'liquid_surface' | 'plunger' | 'handle' | 'measurement_anchor' | 'lens_element';
  description: string;
}

export interface GeometryAssetSpec {
  modelFormat: 'GLB' | 'glTF' | 'PROCEDURAL_PBR';
  modelUri: string;
  modelFileVersion: string;
  thumbnailUri?: string;
  realPhotoUris?: string[];
  proceduralArchetype: ProceduralArchetype;
  upAxis: 'Y';
  anchor: 'base-center' | 'center' | 'top-hook';
  boundingBoxM: {
    width: number;  // X (m)
    height: number; // Y (m)
    depth: number;  // Z (m)
  };
  dimensions: {
    height: QuantityValue;
    widthOrDiameter: QuantityValue;
    depth?: QuantityValue;
  };
  triangleCount: number;
  materialCount: number;
  namedNodes: GeometryNodeSpec[];
  scaleValidation: VerificationStatus;
}

/**
 * LỚP 2 — HỒ SƠ KHOA HỌC VÀ KỸ THUẬT (Scientific / Technical Metadata Layer)
 */
export interface ScientificMetadata {
  material: {
    value: string;
    status: DataProvenanceStatus;
    // Vòng 4: cho phép ghi nguồn gốc vật liệu (vd "Manifest module HTML STR",
    // "giá trị danh nghĩa, cần phòng lab xác nhận") như QuantityValue.
    methodRef?: string;
  };
  referenceMass?: QuantityValue;
  referenceVolume?: QuantityValue;
  referenceDensity?: QuantityValue;
  density?: QuantityValue;
  capacity?: QuantityValue;
  focalLength?: QuantityValue;
  temperatureRating?: QuantityValue;
  thermalResistance?: QuantityValue;
  internalCavity?: {
    isHollow: boolean;
    cavityVolume?: QuantityValue;
    wallThickness?: QuantityValue;
  };
}

export interface MeasurementMetadata {
  isMeasuringInstrument: boolean;
  measuredQuantity?:
    | 'mass'
    | 'volume'
    | 'force'
    | 'length'
    | 'temperature'
    | 'focal-length'
    | 'electric-current'
    | 'voltage-resistance'
    | 'refraction-angle'
    | 'magnification'
    | 'time'
    | 'angle'
    | 'none';
  rangeMin?: QuantityValue;
  rangeMax?: QuantityValue;
  leastCount?: QuantityValue; // Độ chia nhỏ nhất (ĐCNN)
  zeroOffsetSupported?: boolean;
  calibrationMethod?: string;
  referenceStandard?: string;
  lastMeasuredDate?: string;
}

/**
 * LỚP 3 — HÀNH VI VÀ KHẢ NĂNG TƯƠNG TÁC (Behavior / Capabilities Layer)
 */
export interface EquipmentCapability {
  id:
    | 'selectable'
    | 'translatable'
    | 'rotatable'
    | 'scalableViewOnly'
    | 'showDimensions'
    | 'readScale'
    | 'weighObject'
    | 'displacementVolume'
    | 'measureForce'
    | 'caliperMeasure'
    | 'opticalFocus';
  state: CapabilityState;
  behaviorModuleId?: string;
  config?: Record<string, string | number | boolean>;
}

export interface BehaviorDefinition {
  id: string;
  name: string;
  version: string;
  moduleApiVersion: string;
  supportedAssetKinds: Array<'equipment' | 'specimen'>;
  supportedCapabilities: EquipmentCapability['id'][];
  safetyLevel: 'visual-only' | 'interactive' | 'measurement';
  implementationState: CapabilityState;
  description: string;
  allowedParameters: string[];
}

/**
 * HỒ SƠ KIỂM CHỨNG & QUẢN TRỊ (Governance & Provenance)
 */
export interface ValidationSummary {
  assetReviewStatus: PublicationStatus;
  geometryStatus: VerificationStatus;
  metrologyStatus: VerificationStatus;
  behaviorStatus: CapabilityState;
  safetyStatus: 'reviewed' | 'not-reviewed';
  reviewerNotes?: string;
}

export interface ProvenanceMetadata {
  createdBy: string;
  authorRole: string;
  organization: string;
  sourceType: 'sample-data' | 'school-lab-scan' | 'manufacturer-spec' | 'student-studio-submission';
  createdAt: string;
  updatedAt: string;
  license: string;
  redistributionAllowed: boolean;
}

export interface TextbookReferenceMetadata {
  bookTitle: string;
  chapter: string;
  lesson: string;
  figureRef?: string;
  figureLabel?: string;
  standardFunction: string;
  usageGuidelines: string;
  safetyNote?: string;
}

/**
 * ĐỊNH NGHĨA TÀI SẢN 3D HOÀN CHỈNH (AssetDefinition / EquipmentAsset)
 */
export interface AssetDefinition {
  assetId: string; // Mã bất biến: OL3D-EQP-...
  slug: string;
  name: {
    vi: string;
    en: string;
  };
  kind: 'equipment' | 'specimen';
  subject: ScienceSubject;
  category: EquipmentCategoryId;
  categoryIds: EquipmentCategoryId[];
  equipmentGroupG?: EquipmentGroupGId;
  physicsFidelityLevel?: PhysicsFidelityLevel;
  materialCategory?: string;
  tags: string[];
  summary: string;
  textbookRef?: TextbookReferenceMetadata;
  // Tách biệt các phiên bản theo Phần IV Mục 10
  assetVersion: string;
  manifestSchemaVersion: string;
  moduleApiVersion: string;
  // 3 lớp dữ liệu tài sản gốc
  geometry: GeometryAssetSpec;
  scientificProperties: ScientificMetadata;
  measurementMetadata: MeasurementMetadata;
  capabilities: EquipmentCapability[];
  behaviorIds: string[];
  validation: ValidationSummary;
  provenance: ProvenanceMetadata;
}

/**
 * LỚP 4 — PHIÊN BẢN ĐẶT TRONG CẢNH (Scene Instance Layer)
 * Không bao giờ ghi đè vào AssetDefinition gốc.
 */
export interface SceneInstance {
  instanceId: string;
  assetId: string;
  assetVersion: string;
  customLabel?: string;
  parentZone: 'bench-main' | 'bench-scale' | 'bench-glassware' | 'retort-holder';
  transform: {
    positionM: [number, number, number];
    rotationRad: [number, number, number];
    displayScale: [number, number, number];
  };
  visible: boolean;
  locked: boolean;
  labelVisible: boolean;
  instanceState: {
    tareOffsetG?: number;
    measuredMassG?: number;
    /**
     * Vòng 71 (§2.2) — Mực lỏng của cốc dock trên đĩa tại thời điểm bấm
     * TARE (stamp do handler tare-balance ghi cùng lúc với tareOffsetG):
     * guard WF-01 s4 so delta (baseLiquidLevelMl − stamp) để chứng minh
     * đã rót SAU khi trừ bì. null = lần TARE gần nhất không có cốc dock
     * trên đĩa (trừ bì sai vật) hoặc re-zero — guard fail s4e. Thiếu
     * trường (chưa từng TARE) cũng fail s4e (C-09).
     */
    tareLiquidLevelMl?: number | null;
    baseLiquidLevelMl?: number;
    liquidLevelMl?: number;
    /** Phễu chiết: lớp dưới còn lại / lớp trên (dầu) giữ nguyên (ml) —
     *  nguồn sự thật của guard chiết (domain/valveTransition). */
    lowerLiquidRemainingMl?: number;
    upperLayerVolumeMl?: number;
    jawOpeningMm?: number;
    springExtensionN?: number;
    isPoweredOn?: boolean;
    /**
     * Vòng 35 (Đ1) — Trạng thái khóa K của công tắc OL3D-EQP-SWT-0001:
     * true = khóa ĐÓNG, false/missing = khóa MỞ. Do toggle quick-action
     * 'toggle-switch' ghi trực tiếp; khởi tạo false khi đặt lên bàn.
     * KHÁC `wiredCircuit.isClosed` trên PSU (trạng thái mạch nối dây do
     * solveWiredCircuit tính — guard WF-12 đọc); hai trường không liên
     * quan nhau, không được nối nhầm: mạch WF-05 không có RHE/RES nên
     * wiredCircuit.isClosed luôn false, dùng nó để chấm khóa K thì b.4
     * vẫn chết.
     */
    isClosed?: boolean; // SWT-0001: khóa K đang đóng hay mở
    incidentAngleDeg?: number;
    // Vòng 16 (c.1): góc khúc xạ r DO HỌC SINH ĐỌC trên đĩa chia độ rồi
    // nhập tay (độ) — KHÁC refractedAngleDeg trong bảng điều khiển (số
    // tính sẵn từ i theo Snell). undefined/null = chưa nhập → guard
    // WF-07 s3 fail (key s3e). Không dùng làm đầu vào cho tính toán khác.
    readRefractedAngleDeg?: number;
    galvanometerDeflection?: number; // -1..+1 (-50..+50 uA)
    multimeterMode?: 'DCV' | 'DCA' | 'OHM' | 'V' | 'A' | 'Ω' | 'pH';
    multimeterValue?: number;
    magnification?: number;
    isHeating?: boolean;
    temperatureC?: number;
    // Vòng 4 (C-18/C-19) — trường có kiểu rõ, không dùng index signature.
    sampleMassG?: number; // NAC-0001: khối lượng muối đã xúc (g), mặc định 0 = chưa xúc
    stirTimeS?: number; // STR-0001: thời gian đã khuấy tích lũy (giây thật)
    phElectrodeImmersed?: boolean; // PHM-0001: bầu điện cực đã nhúng ngập dung dịch
    phCalibrated?: boolean; // PHM-0001: đã hiệu chuẩn điểm chuẩn 4,01/6,86/9,18
    densityMeasuredMassG?: number; // SLD-0001: m cân đo được khi vật trên đĩa (stamp reconcile, KHTN8 Bài 13/14)
    densityDisplacedVolumeCm3?: number; // SLD-0001: V = mực dâng ống đong khi vật chìm (stamp reconcile)
    handStirSweeps?: number; // Ngày 5: số lượt khuấy que tay ≥180° (trường riêng, không trộn stirTimeS)
    keyboardStirSweeps?: number; // P1-3 21/12: lượt khuấy phím K — trường riêng, guard WF-10 KHÔNG đọc (không bịa lượt tay)
    resistanceOhms?: number; // RES-0001: điện trở mẫu (Ω), mặc định 10
    rheostatOhms?: number; // RHE-0001: điện trở biến trở hiện tại (Ω), mặc định 10
    rheostatAdjusted?: boolean; // RHE-0001: đã vặn biến trở ít nhất 1 lần
    bulbResistanceOhms?: number; // SOC-0001: điện trở bóng đèn (Ω), 12 = giả định mô phỏng
    // Đợt 1 điện 27/12/2026: analog kim + bộ pin thật (electricAnalogDevices.ts).
    analogRangeMax?: number; // AMA-0001: 0,6|3 A; VMA-0001: 3|15 V (thang đang chọn)
    analogReadingValue?: number; // Số đọc từ kim do reconcile ghi (sai số chỉ ở hiển thị)
    analogNeedleFraction?: number; // 0..1 đầy thang, <0 ngược cực, =1 chạm kịch quá thang
    analogOverrange?: boolean; // Quá thang: kim chạm kịch + nhãn cảnh báo
    batteryCellCount?: number; // BAT-0001: số pin nối tiếp 1–4
    batteryTerminalVoltageV?: number; // U_cực = nℰ − Ir do solver ghi
    batteryEmfV?: number; // nℰ danh định do solver ghi
    branchVoltageV?: number; // SOC-0001: hiệu điện thế trên nhánh bóng đèn (V, tính ra)
    branchCurrentA?: number; // SOC-0001: cường độ dòng qua nhánh bóng đèn (A, tính ra)
    /** Vòng 14 (1b): topology của nhánh bóng do solveWiredCircuit phân loại (bridge test). */
    branchTopology?: 'series' | 'parallel' | 'incomplete' | 'invalid';
    lightExposureMin?: number; // FLK-0001: thời gian chiếu sáng mô phỏng tích lũy (phút mô phỏng)
    initialLiquidLevelMl?: number; // FLK-0001: mực nước lúc bắt đầu thí nghiệm thoát hơi (ml)
    samplePh?: number; // TUB-0001: pH của mẫu trong ống (absent = chưa chọn mẫu)
    sampleKind?: 'hcl' | 'water' | 'naoh' | 'ch3cooh'; // TUB-0001: loại mẫu đã chọn
    indicatorColorHex?: string; // LIT-0001: màu giấy chỉ thị theo pH mẫu (từ ChemicalSolutionSolver)
    isValveOpen?: boolean;
    overflowingVolumeMl?: number;
    experimentMode?: 'f_object' | 'laser_rays';
    lensProfileId?: 'conv_5' | 'conv_10' | 'conv_15' | 'div_10' | 'div_20' | 'flat_inf';
    focalLengthCm?: number; // +5, +10, +15, -10, -20, or 999999 for Infinity
    beamMode?: 'single' | 'double' | 'triple' | 'bundle' | 'divergent' | 'f_rays' | 'f-pattern';
    /**
     * Vòng 61 (tap-3D): 3 rocker đèn laser — mỗi rocker bật/tắt 1 tia
     * (hành vi mới, user quyết "cả 3" Phiên 18 §7.1b). Mặc định
     * [true, true, true] = giữ nguyên hành vi hiện tại (3 tia đều sáng khi
     * nguồn mở); undefined = như mặc định (tương thích ngược).
     */
    laserBeamsOn?: [boolean, boolean, boolean];
    rayOffsetYCm?: number; // -2.6 to +2.6 cm vertical beam shift
    rayAngleDeg?: number; // -10 to +10 deg incident beam angle
    showPhotons?: boolean;
    showVirtualRays?: boolean;
    ambientLightLevel?: number; // 8 (dark room), 45 (standard), 90 (bright room)
    activePresetId?: string;
    supplyVoltageV?: number;
    voltageSetting?: number; // Configured nominal DC output voltage on power supply (3.0 .. 12.0 V)
    isLampLit?: boolean; // Causal physical state: true only when circuit is closed + PSU on + lamp switch on + voltage >= 2.5V
    /**
     * Vòng 66 (C2, QĐ-29) — Trạng thái mạch điện thật do solveWiredCircuit
     * (luật A) tính trong reconcile và ghi vào instanceState của các
     * instance quang học + PSU + đui đèn. Inspector/solver phụ
     * (CircuitSolver qua topology) và suy luận Ohm đọc các trường này
     * thay vì suy từ công tắc. Tiền tố circuit* để không va khóa với
     * derived của solver phụ (currentAmperes...).
     */
    circuitCurrentA?: number; // Dòng mạch chính (A); vòng đèn WF-05 kín thì dòng nhánh bóng
    circuitVoltageV?: number; // Điện áp trên đèn OLP sau chia áp (V); đui đèn: U nhánh
    circuitRelativeIllumination?: number; // Độ sáng tương đối 0..1 (kẹp 0,08..1,0 như CircuitSolver); không PSU: 1 khi sáng theo công tắc
    circuitIsClosed?: boolean; // Backbone kín + PSU bật + không đoản mạch (luật A)
    circuitLampConnected?: boolean; // Cả 2 cọc đèn nối dây hợp lệ (≤ 0,70 m)
    circuitLampLoopClosed?: boolean; // Vòng đèn WF-05 kín qua K (luật A)
    circuitCableDistanceM?: number; // Độ dài dây đèn dài nhất (m, đo cọc-đến-cọc); -1 = không có cặp PSU–đèn
    circuitPsuOn?: boolean; // PSU đang bật theo luật A (isPoweredOn === true)
    circuitResistanceOhms?: number; // R toàn mạch backbone RHE+RES (Ω, luật A)
    /**
     * Vòng 13 (1d) — Kết quả phân loại topology của đồng hồ đo (AMP/VOL) do
     * solveWiredCircuit tính trong reconcile và ghi vào instanceState.
     * Guard WF-12 và detect ammeter_parallel / voltmeter_series chỉ ĐỌC
     * trường này, không tự tính lại.
     */
    meterWiring?: {
      topology: 'series' | 'parallel' | 'incomplete' | 'invalid';
      /** Khi topology === 'parallel': instanceId của linh kiện mà đồng hồ đang bắc cầu qua (RES/RHE/PSU). */
      parallelAcrossInstanceId?: string | null;
      reasonKey: string;
      reasonParams: Record<string, string>;
    };
    /**
     * Vòng 13 (1d) — Tóm tắt mạch nối dây ghi trên PSU do solveWiredCircuit
     * tính trong reconcile. Guard WF-12 s1 đọc backboneClosed/isShortCircuit
     * từ đây thay vì suy từ vị trí thiết bị.
     * Vòng 14 (1b): thêm wiredTopology (guard WF-13 đọc) + các số hiển thị
     * (supplyVoltageV/resistanceTotalOhms/currentA/voltageAtResistorV) để
     * guard WF-12 s1/s2 lấy số từ trạng thái đã reconcile thay vì gọi
     * solveResistiveCircuit (đã xoá, xem §1f).
     */
    wiredCircuit?: {
      isClosed: boolean;
      backboneClosed: boolean;
      isShortCircuit: boolean;
      wiredTopology?: 'series' | 'parallel' | 'mixed' | 'open' | 'none';
      supplyVoltageV?: number;
      resistanceTotalOhms?: number;
      currentA?: number;
      voltageAtResistorV?: number;
      /** Vòng 14 (1g): điện áp trên đèn OLP + trạng thái nối dây của đèn. */
      lampVoltageV?: number;
      lampConnected?: boolean;
      /** Vòng 42 (WF-05 bước 2): vòng đèn kín / K bị nối tắt / đoạn thiếu
       * đầu tiên — guard b.4 đọc 3 trường này từ trạng thái đã reconcile. */
      lampLoopClosed?: boolean;
      lampLoopSwitchBypassed?: boolean;
      lampLoopMissingSegment?: string;
      /** Đợt 1 điện 27/12: nguồn là PSU hay bộ pin; ℰ/r/U_cực/I nguồn. */
      sourceKind?: 'psu' | 'battery';
      sourceEmfV?: number;
      sourceInternalOhms?: number;
      sourceTerminalVoltageV?: number;
      sourceCurrentA?: number;
      /** Vòng 14 (1f): reasonVi dựng từ template vi qua reasonKey — guard
       * WF-12/WF-13 đọc lý do tổng thể từ đây (như meterWiring). */
      reasonVi?: string;
      reasonKey: string;
      reasonParams: Record<string, string>;
    };
    isLaserHit?: boolean; // Optical causal state: true when a real laser beam hits the passive optic element
    isFlameLit?: boolean; // Thermodynamic causal state: true when alcohol burner flame is actively burning
    railCoordCm?: number;
    objectDistanceDCm?: number;
    projectedImageDPrimeCm?: number | null;
    projectedImageMag?: number | null;
    projectedImageType?: 'real' | 'virtual' | 'infinity';
    screenDistanceCm?: number;
    attachedToInstanceId?: string | null;
    /**
     * Vòng 73 (D-1) — Ô lưới kệ của vật (một trong SHELF_GRID_XS) +
     * tầng kệ; vắng mặt shelfTier = 1. Reconcile gán ở lần đầu và tôn
     * trọng claim duy nhất (đóng băng slot — thêm/bớt vật không dời
     * vật cũ). Xóa tại applySlotPatch + dock-apply khi rời kệ.
     */
    shelfSlotX?: number;
    shelfTier?: 1 | 2;
    /**
     * Vòng 75 (B3, hợp đồng I-2) — Lượt đo photogate P1 trên instance
     * máng TRK-0001: `photogateBreakTimeS` là t_A/t_B (giây kể từ thả,
     * mốc mép trước) của lượt hiện tại; V76 đọc trường này để chấm.
     * Lượt mới ghi đè lượt cũ trên instance; log đầy đủ giữ ở module
     * photogateRun phía viewport. Không API nào đặt sẵn các trường này
     * ngoài wiring lượt đo thật (chống bịa số).
     */
    photogateBreakTimeS?: { A?: number; B?: number };
    photogateDeltaTS?: number;
    photogateRunIndex?: number;
    photogateRunPhase?: 'idle' | 'armed' | 'rolling' | 'done';
    photogateLowFrame?: boolean;
    /** Mốc performance.now() hết nháy LED sau break, theo cổng (hiển thị). */
    /** Mốc tắt LED của chính cổng này (epoch ms, trên instance cổng). */
    photogateLedUntilMs?: number;
    attachmentSlot?:
      | 'bench'
      | 'shelf'
      | 'staging'
      | 'balance-pan'
      | 'inside-vessel'
      | 'dynamometer-hook'
      | 'caliper-jaws'
      | 'retort-clamp'
      | 'dispenser-outlet'
      | 'optical-bench-rail'
      | 'on-gauze'
      | 'photogate-notch-A'
      | 'photogate-notch-B'
      | 'photogate-hold';
    [key: string]: any;
  };
}

/**
 * BỘ THIẾT BỊ (Equipment Kit)
 */
export interface EquipmentKit {
  kitId: string;
  kitVersion: string;
  name: {
    vi: string;
    en: string;
  };
  subject: ScienceSubject;
  purpose: LocalizedString;
  categoryIds: EquipmentCategoryId[];
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  items: Array<{
    assetId: string;
    assetVersion: string;
    quantity: number;
    role: string;
    optional: boolean;
  }>;
}

/**
 * MÔI TRƯỜNG PHÒNG THÍ NGHIỆM 3D (Lab Environment)
 */
export interface LabEnvironment {
  environmentId: string;
  environmentVersion: string;
  name: {
    vi: string;
    en: string;
  };
  subject: ScienceSubject;
  // Vòng 9 (2c): mô tả môi trường hiển thị ở AssetExplorer + BottomWorkspaceTray.
  // anchors[].label KHÔNG đổi — chỉ là metadata nội bộ, không nơi nào render (P2).
  description: LocalizedString;
  publicationStatus: PublicationStatus;
  visualPreset: {
    skyColorHex: string;
    fogColorHex: string;
    benchTopColorHex: string;
    benchFrameColorHex: string;
    floorColorHex: string;
    keyLightColorHex: string;
    keyLightIntensity: number;
    hemisphereSkyHex: string;
    hemisphereGroundHex: string;
    accentColorHex: string;
  };
  // Vòng 9 (1) bước 0: benchDimensionsM đã XÓA — kích thước bàn chỉ còn một
  // nguồn sự thật duy nhất là DEFAULT_LAB_ROOM_CONFIG.bench (2,4 × 0,975 m,
  // topY 0,82). Giá trị cũ 1,4 × 0,75 m mâu thuẫn với mesh/config. Trường
  // surfaceHeight cũ = 0,0 (cao tương đối so với mặt bàn, không phải cao tuyệt
  // đối) và không nơi nào dùng ngoài hiển thị — bỏ luôn, không thay bằng 0,82.
  anchors: Array<{
    anchorId: string;
    label: string;
    positionM: [number, number, number];
  }>;
}

/**
 * Chuỗi song ngữ vi/en (Vòng 9 (2)): mọi dữ liệu hiển thị cho học sinh đều
 * mang cả hai ngôn ngữ; UI đọc [lang] lúc hiển thị, không dịch lúc chạy.
 * Dùng chung cho title/objective/safetyNotes/formulas/steps/rows/purpose.
 */
export interface LocalizedString {
  vi: string;
  en: string;
}

/**
 * BÀI THÍ NGHIỆM (Experiment Definition)
 */
export interface ExperimentStep {
  stepNumber: number;
  id: string;
  title: LocalizedString;
  description: LocalizedString;
  instructionDetail: LocalizedString;
  requiredAssetIds: string[];
  highlightCapability?: EquipmentCapability['id'];
}

export interface ExperimentMeasurementRow {
  id: string;
  quantityName: LocalizedString;
  symbol: string;
  value: number | string;
  unit: string;
  formulaNote?: LocalizedString;
  status: DataProvenanceStatus;
}

export interface ExperimentDefinition {
  experimentId: string;
  experimentVersion: string;
  title: LocalizedString;
  subject: ScienceSubject;
  gradeLevel: LocalizedString;
  objective: LocalizedString;
  recommendedKitId: string;
  recommendedEnvironmentId: string;
  simulationFidelity: 'illustrative' | 'interactive-demo' | 'validated';
  safetyNotes: LocalizedString[];
  formulas: Array<{
    expression: string;
    description: LocalizedString;
  }>;
  steps: ExperimentStep[];
  sampleResults: ExperimentMeasurementRow[];
}

/**
 * Vòng 13 (1a) — Mô hình dây nối mạch điện tường minh (explicit backbone).
 * Một node trong mạch được định danh bằng { instanceId, terminalId }.
 * Dây là một danh sách toàn cục duy nhất lưu trong LabScene.circuitWires
 * (một nguồn sự thật duy nhất, cạnh scene.instances). Dây là một phần bài
 * làm của học sinh nên phải lưu cùng scene; save cũ không có circuitWires
 * thì mặc định [] (không crash, không tự sinh dây).
 * Vòng 14 (1g): đèn quang học OLP đã migrate sang model dây mới —
 * trạng thái nối đọc từ scene.circuitWires qua solveWiredCircuit
 * (lampVoltageV/lampConnected); boolean cũ đã xoá.
 */
export interface CircuitTerminalRef {
  instanceId: string;
  terminalId: string;
}

export interface CircuitWire {
  /** crypto.randomUUID() lúc tạo dây. */
  id: string;
  from: CircuitTerminalRef;
  to: CircuitTerminalRef;
  /** Suy từ cực nguồn: pos/v/10a → đỏ, com/neg → đen; 2 đầu không phân cực → đỏ. */
  color: 'red' | 'black';
  /** Để debug, không bắt buộc. */
  createdAtRevision?: number;
}

/**
 * CẢNH THÍ NGHIỆM 3D (Lab Scene)
 */
export interface LabScene {
  sceneId: string;
  sceneRevision: number;
  name: string;
  environmentId: string;
  experimentId: string;
  instances: SceneInstance[];
  /** Vòng 13 (1a): danh sách dây nối mạch điện toàn cục. Vắng mặt ở save cũ = []. */
  circuitWires?: CircuitWire[];
  cameraPreset: {
    position: [number, number, number];
    target: [number, number, number];
  };
  updatedAt: string;
}

/**
 * RWSS v1.1.1 — HỆ THỐNG LẮP RÁP & CONNECTOR (Assembly & Connector Spec)
 */
export type PhysicalDockTargetSlot =
  | 'bench'
  | 'shelf'
  | 'balance-pan'
  | 'inside-vessel'
  | 'dynamometer-hook'
  | 'caliper-jaws'
  | 'retort-clamp'
  | 'dispenser-outlet'
  | 'optical-bench-rail'
  | 'on-gauze'
  | 'pour-liquid'
  | 'photogate-notch-A'
  | 'photogate-notch-B'
  | 'photogate-hold';

export type AssemblyStateCode =
  | 'FREE'
  | 'DRAGGING'
  | 'CANDIDATE'
  | 'ATTACHED'
  | 'CONSTRAINED'
  | 'REJECTED'
  | 'RELEASED';

