/**
 * OPENLAB 3D — COGNITIVE NEURAL ENGINE
 * 
 * Bộ Điều phối Mạng Nơ-ron Tri thức Nhận thức 3 Tầng thời gian thực
 * Kết nối tương tác vật lý (Tầng 1) -> Biến số nổi Hologram 3D (Tầng 2) -> Định luật bừng sáng Eureka (Tầng 3)
 * Tích hợp Đo lường học ISO GUM, Phản xạ An toàn Socrates và Trình diễn KHKT ViSEF 1-Click
 */

import {
  EpistemicVariableTag,
  EpistemicLawDefinition,
  EPISTEMIC_LAWS_PRESET,
  SocraticMisconception,
  SOCRATIC_MISCONCEPTIONS_PRESET,
} from './cognitiveTopology';
import { SceneInstance, AssetDefinition } from './types';
import { labSoundEngine } from '../three-runtime/LabSoundEngine';
// Vòng 5 (B): lực đẩy Archimedes dùng g live từ kho môi trường.
import { getGravityMps2 } from '../three-runtime/environmentStore';

export interface EurekaEventDetail {
  law: EpistemicLawDefinition;
  varA: EpistemicVariableTag;
  varB: EpistemicVariableTag;
  resultValue: number;
  resultUnit: string;
  collisionWorldPos: [number, number, number];
  timestamp: string;
}

export interface SocraticDialogState {
  isOpen: boolean;
  activeMisconception?: SocraticMisconception;
  selectedOptionId?: string;
  hasAnswered: boolean;
  isCorrect?: boolean;
}

/**
 * Vòng 10 (1) — Điểm phát hiện runtime ĐẦU TIÊN cho ngộ nhận Socrates:
 * học sinh đặt vật lên đĩa cân và đọc khối lượng mà CHƯA BAO GIỜ bấm TARE.
 *
 * Điều kiện (khớp guard WF-01): có cân BAL visible, số đo measuredMassG > 10 g
 * (ngưỡng "đã đặt cốc lên đĩa" của WF-01 s2), tareOffsetG <= 0 (chưa từng bấm
 * TARE — WF-01 s3 dùng tareOffset <= 0 với đúng nghĩa này), và có một vật
 * đang gắn trên đĩa cân (attachedToInstanceId = cân, attachmentSlot =
 * 'balance-pan'). Chỉ xét instance visible, bỏ qua đồ trên kệ ('shelf').
 */
export function detectBalanceNoTare(instances: SceneInstance[]): boolean {
  const balance = instances.find(
    (inst) =>
      inst.visible &&
      (inst.assetId.includes('BAL') || inst.assetId.includes('balance')),
  );
  if (!balance) return false;
  const measuredMassG = balance.instanceState?.measuredMassG;
  if (typeof measuredMassG !== 'number' || !Number.isFinite(measuredMassG) || measuredMassG <= 10) {
    return false;
  }
  const tareOffsetG = balance.instanceState?.tareOffsetG ?? 0;
  if (tareOffsetG > 0) return false;
  return instances.some(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachedToInstanceId === balance.instanceId &&
      inst.instanceState?.attachmentSlot === 'balance-pan',
  );
}

/**
 * Vòng 11 (b.1) — Kính hiển vi quá sát ngọn lửa đèn cồn đang cháy.
 * MIC visible (không trên kệ) + ALC visible + lửa đang cháy (isFlameLit ||
 * isHeating, đúng mẫu guard WF-11) + khoảng cách ngang < 0,35 m (ngưỡng
 * đúng con số trong câu hỏi preset). Dùng khoảng cách ngang XZ: cả hai
 * đều đặt trên mặt bàn nên dy không có ý nghĩa. WF-11 đặt ALC sát cốc
 * (không có MIC trong bài) nên không xung đột workflow nào.
 */
export function detectMicroscopeNearFire(instances: SceneInstance[]): boolean {
  const mic = instances.find(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachmentSlot !== 'shelf' &&
      (inst.assetId.includes('MIC') || inst.assetId.includes('microscope')),
  );
  if (!mic) return false;
  const alc = instances.find(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachmentSlot !== 'shelf' &&
      (inst.assetId.includes('ALC') || inst.assetId.includes('alcohol')),
  );
  if (!alc) return false;
  const isLit =
    alc.instanceState?.isFlameLit === true || alc.instanceState?.isHeating === true;
  if (!isLit) return false;
  const dx = mic.transform.positionM[0] - alc.transform.positionM[0];
  const dz = mic.transform.positionM[2] - alc.transform.positionM[2];
  return Math.hypot(dx, dz) < 0.35;
}

/**
 * Vòng 11 (b.2) — Đèn halogen trên ray quang học không sáng dù đã có nguồn.
 * Chỉ trigger khi ĐÃ CÓ PSU trên bàn mà đèn vẫn tối (bẫy App.tsx:1398:
 * chưa có PSU thì đèn sáng theo công tắc mặc định BẬT nên không có ngộ
 * nhận để phát hiện). Đọc isLampLit do reconcile ghi vào instanceState
 * (App.tsx:1700) — reconcile chạy trong App render, trước effect
 * syncSceneInstances của LabViewport3D nên giá trị đã mới trong cùng tick.
 * isLampLit === false tường minh mới trigger (undefined = chưa reconcile,
 * không đoán).
 */
export function detectLampNoPower(instances: SceneInstance[]): boolean {
  const lamp = instances.find(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachmentSlot !== 'shelf' &&
      inst.assetId.includes('OLP'),
  );
  if (!lamp) return false;
  const psu = instances.find(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachmentSlot !== 'shelf' &&
      inst.assetId.includes('PSU'),
  );
  if (!psu) return false;
  const lampSwitchOn = lamp.instanceState?.isPoweredOn !== false;
  if (!lampSwitchOn) return false;
  return lamp.instanceState?.isLampLit === false;
}

/**
 * Vòng 13 (2c) — Đun cốc thủy tinh không có lưới tản nhiệt.
 * Phương án A (người dùng chọn): WF-11 đã dùng lưới nên detector KHÔNG
 * cần ngoại lệ workflow — bài chuẩn cũng không trigger.
 * BKR visible (không trên kệ) + ALC đang cháy (isFlameLit || isHeating,
 * đúng mẫu guard WF-11) + BKR trong tầm lửa (XZ ≤ 0,35 m, dy ∈ [−0,05,
 * 0,35] — ngưỡng reconcile App.tsx) + KHÔNG có GRD nào thỏa stack
 * (XZ(BKR, GRD) < 0,05 m, đáy cốc y ∈ [0,085, 0,100], XZ(ALC, GRD) <
 * 0,08 m). Lưới lệch tâm XZ > 0,05 m tính là không có bảo vệ. Chỉ
 * BKR-0001: FLK không nằm trong danh sách vòng này; kit chưng cất DST
 * đã có lưới tích hợp trong builder nên không xét. Đọc trạng thái đã
 * reconcile, không tự tính lại (mẫu detectLampNoPower, Vòng 11 b.2).
 */
export function detectHeaterNoProtection(instances: SceneInstance[]): boolean {
  const bkr = instances.find(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachmentSlot !== 'shelf' &&
      inst.assetId === 'OL3D-EQP-BKR-0001',
  );
  if (!bkr) return false;
  const alc = instances.find(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachmentSlot !== 'shelf' &&
      (inst.assetId.includes('ALC') || inst.assetId.includes('alcohol')),
  );
  if (!alc) return false;
  const isLit =
    alc.instanceState?.isFlameLit === true || alc.instanceState?.isHeating === true;
  if (!isLit) return false;
  const dx = bkr.transform.positionM[0] - alc.transform.positionM[0];
  const dz = bkr.transform.positionM[2] - alc.transform.positionM[2];
  const dy = bkr.transform.positionM[1] - alc.transform.positionM[1];
  if (Math.hypot(dx, dz) > 0.35 || dy < -0.05 || dy > 0.35) return false;
  const protectedByGauze = instances.some((inst) => {
    if (inst.assetId !== 'OL3D-EQP-GRD-0001') return false;
    if (!inst.visible || inst.instanceState?.attachmentSlot === 'shelf') return false;
    const gx = bkr.transform.positionM[0] - inst.transform.positionM[0];
    const gz = bkr.transform.positionM[2] - inst.transform.positionM[2];
    const ax = alc.transform.positionM[0] - inst.transform.positionM[0];
    const az = alc.transform.positionM[2] - inst.transform.positionM[2];
    const bkrY = bkr.transform.positionM[1];
    return (
      Math.hypot(gx, gz) < 0.05 &&
      bkrY >= 0.085 &&
      bkrY <= 0.1 &&
      Math.hypot(ax, az) < 0.08
    );
  });
  return !protectedByGauze;
}

/**
 * Vòng 13 (1f) — Ampe kế mắc SONG SONG (thay vì nối tiếp).
 * Đọc meterWiring do reconcile ghi (App.tsx) — không tự tính lại trong
 * engine (mẫu detectLampNoPower, Vòng 11 b.2). Mọi dạng song song đều
 * trigger: qua nguồn = đoản mạch, qua RES/RHE = song song với linh kiện.
 * Trigger KHÔNG đòi PSU phải bật — lỗi nằm ở cách mắc dây, modal dạy quy
 * tắc mắc; học sinh nối sai rồi tự sửa trước khi bật nguồn vẫn thấy modal
 * 1 lần (mẫu TARE/microscope). Muốn chặt hơn (chỉ trigger khi PSU bật)
 * thì thêm một điều kiện isPoweredOn — một dòng, ghi làm tuỳ chọn.
 */
export function detectAmmeterParallel(instances: SceneInstance[]): boolean {
  const amp = instances.find(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachmentSlot !== 'shelf' &&
      inst.assetId.includes('OL3D-EQP-AMP-0001'),
  );
  if (!amp) return false;
  return amp.instanceState?.meterWiring?.topology === 'parallel';
}

/**
 * Vòng 13 (1f) — Vôn kế mắc NỐI TIẾP (thay vì song song).
 * Cùng mẫu detectAmmeterParallel: đọc meterWiring đã reconcile.
 */
export function detectVoltmeterSeries(instances: SceneInstance[]): boolean {
  const vol = instances.find(
    (inst) =>
      inst.visible &&
      inst.instanceState?.attachmentSlot !== 'shelf' &&
      inst.assetId.includes('OL3D-EQP-VOL-0001'),
  );
  if (!vol) return false;
  return vol.instanceState?.meterWiring?.topology === 'series';
}

/**
 * Vòng 11 (b.3) — Thả rơi vật nặng vào ống đong: pure, nhận khối lượng và
 * quãng rơi (độ cao lúc thả − cao độ đáy bình). Ngưỡng: m ≥ 50 g (loại
 * vỏ nhôm 18,6 g và mẫu 33 g) và h ≥ 0,10 m. Cả hai ngưỡng đều là
 * heuristic — năng lượng va chạm m·g·h và ngưỡng vỡ thủy tinh chưa có
 * số liệu phòng lab, cần xác nhận (vd 50 g từ 10 cm ≈ 0,05 J).
 */
export const CYLINDER_DROP_HEAVY_MIN_MASS_G = 50;
export const CYLINDER_DROP_HEAVY_MIN_DROP_M = 0.1;
export function detectCylinderDropHeavy(massG: number, dropHeightM: number): boolean {
  if (!Number.isFinite(massG) || !Number.isFinite(dropHeightM)) return false;
  return (
    massG >= CYLINDER_DROP_HEAVY_MIN_MASS_G &&
    dropHeightM >= CYLINDER_DROP_HEAVY_MIN_DROP_M
  );
}

export class CognitiveNeuralEngine {
  private _isEpistemicLayerEnabled: boolean = false;
  private _variableTags: Map<string, EpistemicVariableTag> = new Map();
  private _laws: Map<string, EpistemicLawDefinition> = new Map();
  private _discoveredLawsHistory: EurekaEventDetail[] = [];
  private _socraticState: SocraticDialogState = { isOpen: false, hasAnswered: false };
  private _subscribers: Array<() => void> = [];
  // Vòng 10 (1) + Vòng 11 (b.0): mỗi misconception chỉ kích hoạt tối đa
  // 1 lần/mount (singleton tạo mới mỗi lần tải trang nên Set tự reset khi
  // reload). Chống lặp tập trung ở tryTriggerMisconceptionOnce; các điểm
  // phát hiện chỉ gọi helper này, không tự chạm Set.
  private _firedMisconceptions: Set<string> = new Set();
  // 11/12/2026 (lệnh user: thực tế, thực dụng): bảng Socrates KHÔNG tự
  // bật chặn sau mỗi thao tác đo nữa — mặc định TẮT tự bật. Ai muốn mới
  // bật trong Cài đặt (khóa ol3d_socratic_auto_popup). Phát hiện ngộ
  // nhận vẫn ghi nhận (event cho log/chấm điểm) và guard workflow giữ
  // nguyên; chỉ bỏ bảng hỏi đáp chặn màn hình.
  private _socraticAutoPopupEnabled: boolean = false;

  constructor() {
    this._loadPreference();
    this._initLaws();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('openlab:socratic-auto-popup-toggle', (e: Event) => {
        const enabled = (e as CustomEvent<{ enabled?: boolean }>).detail?.enabled;
        if (typeof enabled === 'boolean') this._socraticAutoPopupEnabled = enabled;
      });
    }
  }

  public get socraticAutoPopupEnabled(): boolean {
    return this._socraticAutoPopupEnabled;
  }

  public setSocraticAutoPopupEnabled(enabled: boolean): void {
    this._socraticAutoPopupEnabled = enabled;
    try {
      localStorage.setItem('ol3d_socratic_auto_popup', enabled ? 'true' : 'false');
    } catch {
      // Ignore in sandbox
    }
  }

  private _loadPreference() {
    try {
      const stored = localStorage.getItem('openlab_epistemic_layer_enabled');
      if (stored !== null) {
        this._isEpistemicLayerEnabled = stored === 'true';
      } else {
        this._isEpistemicLayerEnabled = false;
      }
      // 11/12/2026: tự bật bảng Socrates mặc định TẮT (chỉ bật khi user
      // đã chọn 'true' trong Cài đặt).
      this._socraticAutoPopupEnabled =
        localStorage.getItem('ol3d_socratic_auto_popup') === 'true';
    } catch {
      this._isEpistemicLayerEnabled = false;
      this._socraticAutoPopupEnabled = false;
    }
  }

  private _initLaws() {
    for (const law of EPISTEMIC_LAWS_PRESET) {
      this._laws.set(law.id, { ...law });
    }
  }

  public get isEpistemicLayerEnabled(): boolean {
    return this._isEpistemicLayerEnabled;
  }

  public setEpistemicLayerEnabled(enabled: boolean): void {
    this._isEpistemicLayerEnabled = enabled;
    try {
      localStorage.setItem('openlab_epistemic_layer_enabled', enabled ? 'true' : 'false');
    } catch {
      // Ignore in sandbox
    }
    this._notify();
    window.dispatchEvent(new CustomEvent('openlab:epistemic-layer-toggle', { detail: { enabled } }));
  }

  public toggleEpistemicLayer(): boolean {
    this.setEpistemicLayerEnabled(!this._isEpistemicLayerEnabled);
    return this._isEpistemicLayerEnabled;
  }

  public subscribe(callback: () => void): () => void {
    this._subscribers.push(callback);
    return () => {
      this._subscribers = this._subscribers.filter((s) => s !== callback);
    };
  }

  private _notify(): void {
    this._subscribers.forEach((cb) => {
      try {
        cb();
      } catch (err) {
        console.error('CognitiveNeuralEngine subscriber error:', err);
      }
    });
  }

  public getAllVariableTags(): EpistemicVariableTag[] {
    return Array.from(this._variableTags.values());
  }

  public getActiveVariableTags(): EpistemicVariableTag[] {
    return Array.from(this._variableTags.values()).filter((tag) => tag.isActive);
  }

  public getAllLaws(): EpistemicLawDefinition[] {
    return Array.from(this._laws.values());
  }

  public getDiscoveredLaws(): EpistemicLawDefinition[] {
    return Array.from(this._laws.values()).filter((l) => l.status === 'discovered');
  }

  public getDiscoveredHistory(): EurekaEventDetail[] {
    return [...this._discoveredLawsHistory];
  }

  public getSocraticState(): SocraticDialogState {
    return { ...this._socraticState };
  }

  /**
   * Cập nhật động danh sách các thẻ biến số nổi Hologram 3D dựa trên trạng thái các thiết bị trên bàn
   */
  public syncSceneInstances(
    instances: SceneInstance[],
    assetsMap: Map<string, AssetDefinition>,
    solverMeasurements?: Record<string, { value: number; unit: string; symbol: string; formatted: string }>
  ): void {
    const currentActiveIds = new Set<string>();

    for (const inst of instances) {
      if (!inst.visible || inst.instanceState?.attachmentSlot === 'shelf') continue;
      const asset = assetsMap.get(inst.assetId);
      const nameVi = asset?.name.vi || 'Thiết bị';
      const nameEn = asset?.name.en || 'Device';
      const pos = inst.transform.positionM;
      // Hologram lơ lửng ngay trên đầu thiết bị (offset Y + 0.22m)
      const holoPos: [number, number, number] = [pos[0], pos[1] + 0.22, pos[2]];

      // 1. Cân điện tử -> Biến số Khối lượng m (g)
      if (inst.assetId.includes('BAL') || inst.assetId.includes('balance')) {
        const tagId = `TAG_MASS_${inst.instanceId}`;
        // Vòng 5 (A): bỏ fallback bịa 66.25 g — không có số đo thì không hiện nhãn.
        const netMass = solverMeasurements?.[inst.instanceId]?.value ?? inst.instanceState?.measuredMassG;
        const hasMass = typeof netMass === 'number' && Number.isFinite(netMass);
        if (hasMass) currentActiveIds.add(tagId);
        const safeMass = hasMass ? Math.max(0, netMass) : 0;
        
        // Đo lường ISO GUM: ĐCNN = 0.01g -> u_B = 0.01 / √3 ≈ 0.0058g, u_A ≈ 0.015g -> U = 2 * √(uA² + uB²) ≈ 0.032g
        const uB = 0.01 / Math.sqrt(3);
        const uA = 0.015;
        const U = 2 * Math.sqrt(uA * uA + uB * uB);

        if (hasMass) this._variableTags.set(tagId, {
          id: tagId,
          varType: 'mass',
          symbol: 'm',
          symbolLatex: '$m$',
          nameVi: 'Khối lượng mẫu',
          nameEn: 'Sample mass',
          unitVi: 'g',
          unitEn: 'g',
          value: Number(safeMass.toFixed(2)),
          formattedValue: safeMass.toFixed(2),
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: Number(uA.toFixed(4)),
          uncertaintyTypeB: Number(uB.toFixed(4)),
          expandedUncertainty: Number(U.toFixed(3)),
          isoGumText: `${safeMass.toFixed(2)} ± ${U.toFixed(2)} g`,
          worldPositionM: holoPos,
          isActive: true,
          isFused: this._variableTags.get(tagId)?.isFused || false,
        });
      }

      // 2. Ống đong / Bình tràn -> Biến số Thể tích chiếm chỗ V (mL) = V2 - V1
      if (inst.assetId.includes('CYL') || inst.assetId.includes('cylinder') || inst.assetId.includes('OVF')) {
        const tagId = `TAG_VOL_${inst.instanceId}`;
        // Vòng 5 (A): bỏ fallback bịa 74.5 / 50.0 / 24.5 — thiếu mức thì không hiện nhãn.
        const solverVol = solverMeasurements?.[inst.instanceId]?.value;
        const curLvl = inst.instanceState?.liquidLevelMl;
        const baseLvl = inst.instanceState?.baseLiquidLevelMl;
        const volVal = typeof solverVol === 'number'
          ? solverVol
          : (typeof curLvl === 'number' && typeof baseLvl === 'number'
            ? Math.max(0, curLvl - baseLvl)
            : undefined);
        const hasVol = typeof volVal === 'number' && Number.isFinite(volVal);
        if (hasVol) currentActiveIds.add(tagId);
        const safeVol = hasVol ? Math.max(0, volVal) : 0;
        
        // ĐCNN = 1 mL -> u_B = 1 / √3 ≈ 0.58 mL, U ≈ 1.2 mL
        const uB = 1.0 / Math.sqrt(3);
        const uA = 0.3;
        const U = 2 * Math.sqrt(uA * uA + uB * uB);

        if (hasVol) this._variableTags.set(tagId, {
          id: tagId,
          varType: 'volume',
          symbol: 'V',
          symbolLatex: '$V$',
          nameVi: 'Thể tích chiếm chỗ',
          nameEn: 'Displaced volume',
          unitVi: 'mL',
          unitEn: 'mL',
          value: Number(safeVol.toFixed(1)),
          formattedValue: safeVol.toFixed(1),
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: Number(uA.toFixed(3)),
          uncertaintyTypeB: Number(uB.toFixed(3)),
          expandedUncertainty: Number(U.toFixed(2)),
          isoGumText: `${safeVol.toFixed(1)} ± ${U.toFixed(1)} mL`,
          worldPositionM: holoPos,
          isActive: true,
          isFused: this._variableTags.get(tagId)?.isFused || false,
        });
      }

      // 3. Hộp nguồn điện DC -> Hiệu điện thế U (V)
      if (inst.assetId.includes('PSU') || inst.assetId.includes('power-supply')) {
        const tagId = `TAG_VOLT_${inst.instanceId}`;
        // Vòng 5 (A): bỏ fallback bịa 6.0 V — dùng điện áp thật đã chỉnh trên nguồn
        // (voltageStepV / voltageSetting / supplyVoltageV); thiếu thì không hiện nhãn.
        const st = inst.instanceState as Record<string, any>;
        const voltVal = solverMeasurements?.[inst.instanceId]?.value
          ?? (typeof st.voltageStepV === 'number' ? st.voltageStepV
            : typeof st.voltageSetting === 'number' ? st.voltageSetting
            : typeof st.supplyVoltageV === 'number' ? st.supplyVoltageV : undefined);
        const hasVolt = typeof voltVal === 'number' && Number.isFinite(voltVal);
        if (hasVolt) currentActiveIds.add(tagId);
        const safeVolt = hasVolt ? voltVal : 0;
        const uB = 0.05;
        const U = 0.12;

        if (hasVolt) this._variableTags.set(tagId, {
          id: tagId,
          varType: 'voltage',
          symbol: 'U',
          symbolLatex: '$U$',
          nameVi: 'Hiệu điện thế nguồn',
          nameEn: 'Source voltage',
          unitVi: 'V',
          unitEn: 'V',
          value: Number(safeVolt.toFixed(2)),
          formattedValue: safeVolt.toFixed(2),
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: 0.02,
          uncertaintyTypeB: uB,
          expandedUncertainty: U,
          isoGumText: `${safeVolt.toFixed(2)} ± ${U.toFixed(2)} V`,
          worldPositionM: holoPos,
          isActive: true,
          isFused: this._variableTags.get(tagId)?.isFused || false,
        });
      }

      // 4. Đồng hồ vạn năng DMM / Đèn halogen -> Cường độ dòng điện I (A)
      if (inst.assetId.includes('DMM') || inst.assetId.includes('OLP') || inst.assetId.includes('lamp')) {
        const tagId = `TAG_CURR_${inst.instanceId}`;
        // Vòng 5 (A): bỏ fallback bịa 0.50 A — chỉ hiện khi solver đo được dòng
        // (multimeterValue là preset bấm nút, không phải số đo — không dùng).
        const currVal = solverMeasurements?.[inst.instanceId]?.value;
        const hasCurr = typeof currVal === 'number' && Number.isFinite(currVal);
        if (hasCurr) currentActiveIds.add(tagId);
        const safeCurr = hasCurr ? currVal : 0;
        const uB = 0.005;
        const U = 0.015;

        if (hasCurr) this._variableTags.set(tagId, {
          id: tagId,
          varType: 'current',
          symbol: 'I',
          symbolLatex: '$I$',
          nameVi: 'Cường độ dòng điện',
          nameEn: 'Electric current',
          unitVi: 'A',
          unitEn: 'A',
          value: Number(safeCurr.toFixed(2)),
          formattedValue: safeCurr.toFixed(2),
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: 0.003,
          uncertaintyTypeB: uB,
          expandedUncertainty: U,
          isoGumText: `${safeCurr.toFixed(2)} ± ${U.toFixed(2)} A`,
          worldPositionM: holoPos,
          isActive: true,
          isFused: this._variableTags.get(tagId)?.isFused || false,
        });
      }

      // 5. Lực kế lò xo -> Lực kéo F (N) & Độ dãn Δl (cm)
      if (inst.assetId.includes('DYN') || inst.assetId.includes('dynamometer')) {
        const tagId = `TAG_FORCE_${inst.instanceId}`;
        // Vòng 5 (A): bỏ fallback bịa 0.65 N — dùng trường thật springExtensionN
        // (reconcile tính từ khối lượng móc, Vòng 3); thiếu thì không hiện nhãn.
        const forceVal = solverMeasurements?.[inst.instanceId]?.value
          ?? inst.instanceState?.springExtensionN
          ?? inst.instanceState?.measuredForceN;
        const hasForce = typeof forceVal === 'number' && Number.isFinite(forceVal);
        if (hasForce) currentActiveIds.add(tagId);
        const safeForce = hasForce ? forceVal : 0;
        const U = 0.05;

        if (hasForce) this._variableTags.set(tagId, {
          id: tagId,
          varType: 'force',
          symbol: 'F',
          symbolLatex: '$F$',
          nameVi: 'Lực đàn hồi',
          nameEn: 'Elastic force',
          unitVi: 'N',
          unitEn: 'N',
          value: Number(safeForce.toFixed(2)),
          formattedValue: safeForce.toFixed(2),
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: 0.01,
          uncertaintyTypeB: 0.02,
          expandedUncertainty: U,
          isoGumText: `${safeForce.toFixed(2)} ± ${U.toFixed(2)} N`,
          worldPositionM: holoPos,
          isActive: true,
          isFused: this._variableTags.get(tagId)?.isFused || false,
        });

        // Thẻ độ dãn lò xo Δl — cùng điều kiện có số đo lực như thẻ F.
        const tagDlId = `TAG_DL_${inst.instanceId}`;
        if (hasForce) currentActiveIds.add(tagDlId);
        const springK = 50.0; // N/m
        const dlCm = (safeForce / springK) * 100.0;
        if (hasForce) this._variableTags.set(tagDlId, {
          id: tagDlId,
          varType: 'displacement',
          symbol: 'Δl',
          symbolLatex: '$\\Delta l$',
          nameVi: 'Độ dãn lò xo',
          nameEn: 'Spring extension',
          unitVi: 'cm',
          unitEn: 'cm',
          value: Number(dlCm.toFixed(1)),
          formattedValue: dlCm.toFixed(1),
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: 0.05,
          uncertaintyTypeB: 0.05,
          expandedUncertainty: 0.1,
          isoGumText: `${dlCm.toFixed(1)} ± 0.1 cm`,
          worldPositionM: [holoPos[0] + 0.15, holoPos[1], holoPos[2]],
          isActive: true,
          isFused: this._variableTags.get(tagDlId)?.isFused || false,
        });
      }

      // 6. Nhiệt kế -> Nhiệt độ T (°C)
      if (inst.assetId.includes('THM') || inst.assetId.includes('thermometer')) {
        const tagId = `TAG_TEMP_${inst.instanceId}`;
        // Vòng 5 (A): bỏ fallback bịa 25.0 °C — thiếu nhiệt độ thì không hiện nhãn.
        const tempVal = solverMeasurements?.[inst.instanceId]?.value ?? inst.instanceState?.temperatureC;
        const hasTemp = typeof tempVal === 'number' && Number.isFinite(tempVal);
        if (hasTemp) currentActiveIds.add(tagId);
        const safeTemp = hasTemp ? tempVal : 0;
        if (hasTemp) this._variableTags.set(tagId, {
          id: tagId,
          varType: 'temperature',
          symbol: 'T',
          symbolLatex: '$T$',
          nameVi: 'Nhiệt độ chất lỏng',
          nameEn: 'Liquid temperature',
          unitVi: '°C',
          unitEn: '°C',
          value: Number(safeTemp.toFixed(1)),
          formattedValue: safeTemp.toFixed(1),
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: 0.2,
          uncertaintyTypeB: 0.29,
          expandedUncertainty: 0.5,
          isoGumText: `${safeTemp.toFixed(1)} ± 0.5 °C`,
          worldPositionM: holoPos,
          isActive: true,
          isFused: this._variableTags.get(tagId)?.isFused || false,
        });
      }

      // 7. Quang học (Đĩa quay / Nguồn laser) -> Góc tới i và Góc khúc xạ r
      if (inst.assetId.includes('DSK') || inst.assetId.includes('LSR') || inst.assetId.includes('OPT')) {
        const tagIncId = `TAG_INC_${inst.instanceId}`;
        const tagRefId = `TAG_REF_${inst.instanceId}`;
        // Vòng 5 (A): bỏ fallback bịa 45.0° — thiếu góc tới thì không hiện nhãn
        // (góc khúc xạ r tính từ i nên cũng không hiện).
        const incAngle = inst.instanceState?.incidentAngleDeg;
        const hasAngle = typeof incAngle === 'number' && Number.isFinite(incAngle);
        if (hasAngle) {
          currentActiveIds.add(tagIncId);
          currentActiveIds.add(tagRefId);
        }
        const safeInc = hasAngle ? incAngle : 0;
        const refAngle = Math.asin(Math.sin((safeInc * Math.PI) / 180) / 1.50) * (180 / Math.PI);

        if (hasAngle) this._variableTags.set(tagIncId, {
          id: tagIncId,
          varType: 'incidence_angle',
          symbol: 'i',
          symbolLatex: '$i$',
          nameVi: 'Góc tới',
          nameEn: 'Incident angle',
          unitVi: '°',
          unitEn: '°',
          value: Number(safeInc.toFixed(1)),
          formattedValue: `${safeInc.toFixed(1)}°`,
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: 0.2,
          uncertaintyTypeB: 0.29,
          expandedUncertainty: 0.5,
          isoGumText: `${safeInc.toFixed(1)}° ± 0.5°`,
          worldPositionM: holoPos,
          isActive: true,
          isFused: this._variableTags.get(tagIncId)?.isFused || false,
        });

        if (hasAngle) this._variableTags.set(tagRefId, {
          id: tagRefId,
          varType: 'refraction_angle',
          symbol: 'r',
          symbolLatex: '$r$',
          nameVi: 'Góc khúc xạ',
          nameEn: 'Refraction angle',
          unitVi: '°',
          unitEn: '°',
          value: Number(refAngle.toFixed(1)),
          formattedValue: `${refAngle.toFixed(1)}°`,
          sourceInstanceId: inst.instanceId,
          sourceAssetId: inst.assetId,
          sourceDeviceNameVi: nameVi,
          sourceDeviceNameEn: nameEn,
          uncertaintyTypeA: 0.2,
          uncertaintyTypeB: 0.29,
          expandedUncertainty: 0.5,
          isoGumText: `${refAngle.toFixed(1)}° ± 0.5°`,
          worldPositionM: [holoPos[0] + 0.15, holoPos[1], holoPos[2]],
          isActive: true,
          isFused: this._variableTags.get(tagRefId)?.isFused || false,
        });
      }
    }

    // Đánh dấu inactive cho các tag không còn thiết bị trên bàn
    for (const [tagId, tag] of this._variableTags.entries()) {
      if (!currentActiveIds.has(tagId)) {
        tag.isActive = false;
      }
    }

    // Vòng 10 (1): ngộ nhận thứ 7 — chưa TARE mà đã đọc khối lượng.
    // Vòng 11 (b.0/b.1/b.2): 3 ngộ nhận cũ nay có điểm phát hiện runtime
    // (MICROSCOPE_NEAR_FIRE, LAMP_NO_POWER); mỗi condition tối đa 1 lần/
    // mount nhờ helper tryTriggerMisconceptionOnce.
    if (detectBalanceNoTare(instances)) this.tryTriggerMisconceptionOnce('balance_no_tare');
    if (detectMicroscopeNearFire(instances)) this.tryTriggerMisconceptionOnce('microscope_near_fire');
    if (detectLampNoPower(instances)) this.tryTriggerMisconceptionOnce('lamp_no_power');
    // Vòng 13 (2c): đun cốc thủy tinh không có lưới tản nhiệt.
    if (detectHeaterNoProtection(instances)) this.tryTriggerMisconceptionOnce('heater_no_protection');
    // Vòng 13 (1f): ampe kế song song / vôn kế nối tiếp (đọc meterWiring).
    if (detectAmmeterParallel(instances)) this.tryTriggerMisconceptionOnce('ammeter_parallel');
    if (detectVoltmeterSeries(instances)) this.tryTriggerMisconceptionOnce('voltmeter_series');

    this._notify();
  }

  /**
   * KÍCH HOẠT HỢP NHẤT HAI BIẾN SỐ (VARIABLE FUSION -> AHA! EUREKA LAW MOMENT)
   * Học sinh kéo thả một thẻ biến số vào một thẻ biến số khác trong không gian 3D
   */
  public fuseVariables(tagIdA: string, tagIdB: string): { success: boolean; lawDiscovered?: EpistemicLawDefinition; messageVi: string; messageEn: string } {
    if (tagIdA === tagIdB) {
      return { success: false, messageVi: 'Không thể hợp nhất cùng một biến số.', messageEn: 'Cannot fuse a variable with itself.' };
    }

    const varA = this._variableTags.get(tagIdA);
    const varB = this._variableTags.get(tagIdB);

    if (!varA || !varB || !varA.isActive || !varB.isActive) {
      return { success: false, messageVi: 'Một trong hai biến số không khả dụng trên bàn thí nghiệm.', messageEn: 'One of the two variables is not available on the bench.' };
    }

    const types = new Set([varA.varType, varB.varType]);

    // 1. Kiểm tra cặp biến số Khối lượng m & Thể tích V -> Định luật Khối lượng riêng ρ = m / V
    if (types.has('mass') && types.has('volume')) {
      const massVar = varA.varType === 'mass' ? varA : varB;
      const volVar = varA.varType === 'volume' ? varA : varB;

      if (volVar.value <= 0) {
        return { success: false, messageVi: 'Thể tích V bằng 0, không thể thực hiện phép chia cho 0!', messageEn: 'Volume V is zero — cannot divide by zero!' };
      }

      // ρ = m / V (g/cm³ hoặc g/mL)
      const density = massVar.value / volVar.value;
      const law = this._laws.get('LAW_DENSITY')!;
      law.status = 'discovered';
      law.discoveredAt = new Date().toLocaleTimeString('vi-VN');
      law.calculatedResult = {
        symbol: 'ρ',
        value: Number(density.toFixed(2)),
        unit: 'g/cm³',
        formatted: `${density.toFixed(2)} g/cm³`,
      };

      varA.isFused = true;
      varB.isFused = true;

      // Tính vị trí va chạm giữa hai thẻ
      const colPos: [number, number, number] = [
        (varA.worldPositionM[0] + varB.worldPositionM[0]) / 2,
        (varA.worldPositionM[1] + varB.worldPositionM[1]) / 2 + 0.15,
        (varA.worldPositionM[2] + varB.worldPositionM[2]) / 2,
      ];

      const eurekaDetail: EurekaEventDetail = {
        law,
        varA: massVar,
        varB: volVar,
        resultValue: Number(density.toFixed(2)),
        resultUnit: 'g/cm³',
        collisionWorldPos: colPos,
        timestamp: new Date().toLocaleTimeString('vi-VN'),
      };

      this._discoveredLawsHistory.push(eurekaDetail);

      // Âm thanh Web Audio vinh danh thành tựu
      labSoundEngine.playTriumphChime();

      // Phát sự kiện toàn cục để Three.js hiển thị hiệu ứng hạt photon & vương miện Eureka
      window.dispatchEvent(new CustomEvent('openlab:eureka-law-discovered', { detail: eurekaDetail }));

      this._notify();
      return {
        success: true,
        lawDiscovered: law,
        messageVi: `KHOẢNH KHẮC EUREKA! Định luật Khối lượng riêng đã bừng sáng: ρ = m / V = ${density.toFixed(2)} g/cm³!`,
        messageEn: `EUREKA MOMENT! The density law lights up: ρ = m / V = ${density.toFixed(2)} g/cm³!`,
      };
    }

    // 2. Kiểm tra cặp Hiệu điện thế U & Cường độ I -> Định luật Ohm R = U / I
    if (types.has('voltage') && types.has('current')) {
      const voltVar = varA.varType === 'voltage' ? varA : varB;
      const currVar = varA.varType === 'current' ? varA : varB;

      if (currVar.value <= 0) {
        return { success: false, messageVi: 'Dòng điện I bằng 0 (mạch hở), chưa thể xác định điện trở!', messageEn: 'Current I is zero (open circuit) — resistance cannot be determined yet!' };
      }

      const resistance = voltVar.value / currVar.value;
      const law = this._laws.get('LAW_OHM')!;
      law.status = 'discovered';
      law.discoveredAt = new Date().toLocaleTimeString('vi-VN');
      law.calculatedResult = {
        symbol: 'R',
        value: Number(resistance.toFixed(1)),
        unit: 'Ω',
        formatted: `${resistance.toFixed(1)} Ω`,
      };

      varA.isFused = true;
      varB.isFused = true;

      const colPos: [number, number, number] = [
        (varA.worldPositionM[0] + varB.worldPositionM[0]) / 2,
        (varA.worldPositionM[1] + varB.worldPositionM[1]) / 2 + 0.15,
        (varA.worldPositionM[2] + varB.worldPositionM[2]) / 2,
      ];

      const eurekaDetail: EurekaEventDetail = {
        law,
        varA: voltVar,
        varB: currVar,
        resultValue: Number(resistance.toFixed(1)),
        resultUnit: 'Ω',
        collisionWorldPos: colPos,
        timestamp: new Date().toLocaleTimeString('vi-VN'),
      };

      this._discoveredLawsHistory.push(eurekaDetail);
      labSoundEngine.playTriumphChime();
      window.dispatchEvent(new CustomEvent('openlab:eureka-law-discovered', { detail: eurekaDetail }));

      this._notify();
      return {
        success: true,
        lawDiscovered: law,
        messageVi: `KHOẢNH KHẮC EUREKA! Định luật Ohm đã bừng sáng: R = U / I = ${resistance.toFixed(1)} Ω!`,
        messageEn: `EUREKA MOMENT! Ohm's law lights up: R = U / I = ${resistance.toFixed(1)} Ω!`,
      };
    }

    // 3. Kiểm tra cặp Thể tích V & Lực F -> Định luật Lực đẩy Archimedes FA = ρ * g * V
    if (types.has('volume') && types.has('force')) {
      const volVar = varA.varType === 'volume' ? varA : varB;
      const forceVar = varA.varType === 'force' ? varA : varB;

      // F_A = ρ_water * g * V (N), g live từ kho môi trường — Vòng 5 (B).
      const buoyancy = 1000.0 * getGravityMps2() * (volVar.value * 1e-6);
      const law = this._laws.get('LAW_ARCHIMEDES')!;
      law.status = 'discovered';
      law.discoveredAt = new Date().toLocaleTimeString('vi-VN');
      law.calculatedResult = {
        symbol: 'F_A',
        value: Number(buoyancy.toFixed(2)),
        unit: 'N',
        formatted: `${buoyancy.toFixed(2)} N`,
      };

      varA.isFused = true;
      varB.isFused = true;

      const colPos: [number, number, number] = [
        (varA.worldPositionM[0] + varB.worldPositionM[0]) / 2,
        (varA.worldPositionM[1] + varB.worldPositionM[1]) / 2 + 0.15,
        (varA.worldPositionM[2] + varB.worldPositionM[2]) / 2,
      ];

      const eurekaDetail: EurekaEventDetail = {
        law,
        varA: volVar,
        varB: forceVar,
        resultValue: Number(buoyancy.toFixed(2)),
        resultUnit: 'N',
        collisionWorldPos: colPos,
        timestamp: new Date().toLocaleTimeString('vi-VN'),
      };

      this._discoveredLawsHistory.push(eurekaDetail);
      labSoundEngine.playTriumphChime();
      window.dispatchEvent(new CustomEvent('openlab:eureka-law-discovered', { detail: eurekaDetail }));

      this._notify();
      return {
        success: true,
        lawDiscovered: law,
        messageVi: `KHOẢNH KHẮC EUREKA! Định luật Lực đẩy Archimedes đã bừng sáng: F_A = d · V = ${buoyancy.toFixed(2)} N!`,
        messageEn: `EUREKA MOMENT! Archimedes' buoyant force law lights up: F_A = d · V = ${buoyancy.toFixed(2)} N!`,
      };
    }

    // 4. Kiểm tra cặp Lực F & Độ dãn Δl -> Định luật Hooke k = F / Δl
    if (types.has('force') && types.has('displacement')) {
      const forceVar = varA.varType === 'force' ? varA : varB;
      const dlVar = varA.varType === 'displacement' ? varA : varB;

      if (dlVar.value <= 0) {
        return { success: false, messageVi: 'Độ dãn lò xo bằng 0, lò xo chưa biến dạng!', messageEn: 'Spring extension is zero — the spring has not deformed yet!' };
      }

      // k = F / (Δl in meters)
      const k = forceVar.value / (dlVar.value * 0.01);
      const law = this._laws.get('LAW_HOOKE')!;
      law.status = 'discovered';
      law.discoveredAt = new Date().toLocaleTimeString('vi-VN');
      law.calculatedResult = {
        symbol: 'k',
        value: Number(k.toFixed(1)),
        unit: 'N/m',
        formatted: `${k.toFixed(1)} N/m`,
      };

      varA.isFused = true;
      varB.isFused = true;

      const colPos: [number, number, number] = [
        (varA.worldPositionM[0] + varB.worldPositionM[0]) / 2,
        (varA.worldPositionM[1] + varB.worldPositionM[1]) / 2 + 0.15,
        (varA.worldPositionM[2] + varB.worldPositionM[2]) / 2,
      ];

      const eurekaDetail: EurekaEventDetail = {
        law,
        varA: forceVar,
        varB: dlVar,
        resultValue: Number(k.toFixed(1)),
        resultUnit: 'N/m',
        collisionWorldPos: colPos,
        timestamp: new Date().toLocaleTimeString('vi-VN'),
      };

      this._discoveredLawsHistory.push(eurekaDetail);
      labSoundEngine.playTriumphChime();
      window.dispatchEvent(new CustomEvent('openlab:eureka-law-discovered', { detail: eurekaDetail }));

      this._notify();
      return {
        success: true,
        lawDiscovered: law,
        messageVi: `KHOẢNH KHẮC EUREKA! Định luật Hooke đã bừng sáng: k = F / Δl = ${k.toFixed(1)} N/m!`,
        messageEn: `EUREKA MOMENT! Hooke's law lights up: k = F / Δl = ${k.toFixed(1)} N/m!`,
      };
    }

    // 5. Kiểm tra cặp Góc tới i & Góc khúc xạ r -> Định luật Khúc xạ ánh sáng (Snell)
    if (types.has('incidence_angle') && types.has('refraction_angle')) {
      const incVar = varA.varType === 'incidence_angle' ? varA : varB;
      const refVar = varA.varType === 'refraction_angle' ? varA : varB;

      if (refVar.value <= 0) {
        return { success: false, messageVi: 'Góc khúc xạ r = 0, tia sáng truyền thẳng!', messageEn: 'Refraction angle r = 0 — the ray goes straight through!' };
      }

      const sinI = Math.sin((incVar.value * Math.PI) / 180);
      const sinR = Math.sin((refVar.value * Math.PI) / 180);
      const n = sinI / sinR;
      const law = this._laws.get('LAW_SNELL')!;
      law.status = 'discovered';
      law.discoveredAt = new Date().toLocaleTimeString('vi-VN');
      law.calculatedResult = {
        symbol: 'n',
        value: Number(n.toFixed(2)),
        unit: '',
        formatted: `${n.toFixed(2)}`,
      };

      varA.isFused = true;
      varB.isFused = true;

      const colPos: [number, number, number] = [
        (varA.worldPositionM[0] + varB.worldPositionM[0]) / 2,
        (varA.worldPositionM[1] + varB.worldPositionM[1]) / 2 + 0.15,
        (varA.worldPositionM[2] + varB.worldPositionM[2]) / 2,
      ];

      const eurekaDetail: EurekaEventDetail = {
        law,
        varA: incVar,
        varB: refVar,
        resultValue: Number(n.toFixed(2)),
        resultUnit: '',
        collisionWorldPos: colPos,
        timestamp: new Date().toLocaleTimeString('vi-VN'),
      };

      this._discoveredLawsHistory.push(eurekaDetail);
      labSoundEngine.playTriumphChime();
      window.dispatchEvent(new CustomEvent('openlab:eureka-law-discovered', { detail: eurekaDetail }));

      this._notify();
      return {
        success: true,
        lawDiscovered: law,
        messageVi: `KHOẢNH KHẮC EUREKA! Định luật Snell đã bừng sáng: n = sin(i) / sin(r) = ${n.toFixed(2)}!`,
        messageEn: `EUREKA MOMENT! Snell's law lights up: n = sin(i) / sin(r) = ${n.toFixed(2)}!`,
      };
    }

    return {
      success: false,
      messageVi: `Hai biến số "${varA.symbol}" và "${varB.symbol}" chưa tạo thành cặp tương tác định luật trực tiếp. Hãy thử kết hợp m & V (KLR), U & I (Ohm), V & F (Archimedes), F & Δl (Hooke), hoặc i & r (Snell)!`,
      messageEn: `The variables "${varA.symbol}" and "${varB.symbol}" do not form a direct law pair yet. Try combining m & V (density), U & I (Ohm), V & F (Archimedes), F & Δl (Hooke), or i & r (Snell)!`,
    };
  }

  /**
   * KÍCH HOẠT HỘI THOẠI SOCRATES CHẨN ĐOÁN NGỘ NHẬN (MISCONCEPTION DIAGNOSIS)
   */
  public triggerSocraticMisconception(condition: SocraticMisconception['triggerCondition']): void {
    const item = SOCRATIC_MISCONCEPTIONS_PRESET.find((m) => m.triggerCondition === condition);
    if (!item) return;

    this._socraticState = {
      isOpen: true,
      activeMisconception: item,
      selectedOptionId: undefined,
      hasAnswered: false,
    };

    // Âm thanh cảnh báo phản xạ an toàn
    labSoundEngine.playBeep(320, 0.25);

    this._notify();
    window.dispatchEvent(new CustomEvent('openlab:socratic-dialog-open', { detail: item }));
  }

  /**
   * Vòng 11 (b.0) — Kích hoạt ngộ nhận tối đa 1 lần/mount. Trả true khi
   * kích hoạt thành công, false khi condition đã kích hoạt trước đó trong
   * cùng mount. Mọi điểm phát hiện (syncSceneInstances, handler dock,
   * handler xác nhận số đọc) đều gọi helper này thay vì tự chạm Set.
   */
  public tryTriggerMisconceptionOnce(condition: SocraticMisconception['triggerCondition']): boolean {
    if (this._firedMisconceptions.has(condition)) return false;
    this._firedMisconceptions.add(condition);
    // Vòng 16 §3 (C-20): phát sự kiện để LabViewport3D ghi vào LabEventLog
    // (autoGrader trừ −10/loại ngộ nhận). Guard typeof window: engine cũng
    // được import trong test Node không có window.
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent('openlab:misconception-triggered', { detail: { condition } }),
      );
    }
    // 11/12/2026 (lệnh user): mặc định không tự mở bảng Socrates chặn
    // thao tác đo; chỉ mở khi user đã bật trong Cài đặt. Ghi nhận ngộ
    // nhận ở trên vẫn giữ nguyên cho log/chấm điểm.
    if (this._socraticAutoPopupEnabled) {
      this.triggerSocraticMisconception(condition);
    }
    return true;
  }

  // Vòng 11 (c): trả thêm feedbackEn/actionEn để modal Socrates hiển
  // thị tiếng Anh khi lang === 'en' (fallback về Vi khi thiếu).
  public answerSocraticQuestion(optionId: string): { isCorrect: boolean; feedbackVi: string; actionVi: string; feedbackEn: string; actionEn: string } {
    if (!this._socraticState.activeMisconception) {
      return { isCorrect: false, feedbackVi: '', actionVi: '', feedbackEn: '', actionEn: '' };
    }

    const opt = this._socraticState.activeMisconception.options.find((o) => o.id === optionId);
    if (!opt) {
      return { isCorrect: false, feedbackVi: '', actionVi: '', feedbackEn: '', actionEn: '' };
    }

    this._socraticState.selectedOptionId = optionId;
    this._socraticState.hasAnswered = true;
    this._socraticState.isCorrect = opt.isCorrectUnderstanding;

    if (opt.isCorrectUnderstanding) {
      labSoundEngine.playChime(660);
    } else {
      labSoundEngine.playBeep(240, 0.2);
    }

    this._notify();
    return {
      isCorrect: opt.isCorrectUnderstanding,
      feedbackVi: opt.socraticFeedbackVi,
      actionVi: opt.correctiveActionVi,
      feedbackEn: opt.socraticFeedbackEn,
      actionEn: opt.correctiveActionEn,
    };
  }

  public closeSocraticDialog(): void {
    this._socraticState = { isOpen: false, hasAnswered: false };
    this._notify();
  }

  /**
   * 🌟 KỊCH BẢN VÀNG VISEF 1-CLICK (GOLDEN DEMO RUN)
   * Tự động thiết lập cấu hình hoàn hảo cho bài thí nghiệm đo khối lượng riêng (m = 66.25g, V = 24.5mL -> ρ = 2.70 g/cm³)
   * và kích hoạt khoảnh khắc Eureka để học sinh tự tin trình diễn trước Ban Giám khảo KHKT!
   */
  public triggerGoldenViSEFDemo(): void {
    // 1. Giả lập 2 thẻ biến số vàng
    const tagMass: EpistemicVariableTag = {
      id: 'TAG_MASS_GOLDEN',
      varType: 'mass',
      symbol: 'm',
      symbolLatex: '$m$',
      nameVi: 'Khối lượng mẫu nhôm',
      nameEn: 'Aluminium sample mass',
      unitVi: 'g',
      unitEn: 'g',
      value: 66.25,
      formattedValue: '66.25',
      sourceInstanceId: 'inst_golden_balance',
      sourceAssetId: 'OL3D-EQP-BAL-0001',
      sourceDeviceNameVi: 'Cân điện tử hiện số 500g',
      sourceDeviceNameEn: '500 g digital electronic balance',
      uncertaintyTypeA: 0.015,
      uncertaintyTypeB: 0.0058,
      expandedUncertainty: 0.032,
      isoGumText: '66.25 ± 0.03 g',
      worldPositionM: [-0.25, 0.28, 0.0],
      isActive: true,
      isFused: false,
    };

    const tagVol: EpistemicVariableTag = {
      id: 'TAG_VOL_GOLDEN',
      varType: 'volume',
      symbol: 'V',
      symbolLatex: '$V$',
      nameVi: 'Thể tích nước dâng lên (V₂ - V₁)',
      nameEn: 'Water level rise (V₂ - V₁)',
      unitVi: 'mL',
      unitEn: 'mL',
      value: 24.5,
      formattedValue: '24.5',
      sourceInstanceId: 'inst_golden_cylinder',
      sourceAssetId: 'OL3D-EQP-CYL-0001',
      sourceDeviceNameVi: 'Ống đong thủy tinh 100ml',
      sourceDeviceNameEn: '100 ml glass graduated cylinder',
      uncertaintyTypeA: 0.25,
      uncertaintyTypeB: 0.58,
      expandedUncertainty: 1.26,
      isoGumText: '24.5 ± 1.3 mL',
      worldPositionM: [0.25, 0.28, 0.0],
      isActive: true,
      isFused: false,
    };

    this._variableTags.set(tagMass.id, tagMass);
    this._variableTags.set(tagVol.id, tagVol);
    this.setEpistemicLayerEnabled(true);

    // Kích hoạt hợp nhất sau 600ms mô phỏng luồng kéo thả của học sinh
    setTimeout(() => {
      this.fuseVariables(tagMass.id, tagVol.id);
    }, 600);
  }
}

export const cognitiveNeuralEngine = new CognitiveNeuralEngine();
