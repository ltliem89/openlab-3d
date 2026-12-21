import React, { useState, useMemo, useEffect, useSyncExternalStore } from 'react';
import { AssetDefinition, QuantityValue, SceneInstance } from '../../domain/types';
import { deviceControlEngine } from '../../device-control/DeviceControlEngine';
// Vòng 7 (E): lan truyền GUM gián tiếp R = U/I + hiển thị formatWithUncertainty.
import { IsoGUMMetrologyEngine } from '../../core-physics/IsoGUMMetrologyEngine';
import { formatWithUncertainty } from '../../core-physics/measurementDisplay';
// 12/12/2026: sai số dụng cụ 0,01–0,2% ở lớp hiển thị số đọc trực tiếp.
import { applyInstrumentError } from '../../core-physics/instrumentError';

/** Khóa số đọc TRỰC TIẾP từ dụng cụ (không phải đại lượng tính gián tiếp). */
const DIRECT_READING_KEYS = new Set([
  'netMassG', 'totalReadingMl', 'liquidVolumeMl', 'overflowVolumeMl',
  'measuredForceN', 'exactLengthMm', 'temperatureC', 'currentTempC',
  'outputVoltageV', 'currentUa', 'refractedAngleDeg', 'deviationAngleDeg',
  'displayReading', 'remainingWaterMl',
]);
// Vòng 5 (B): env live từ kho môi trường để solver nhận g thật.
import {
  getEnvironmentSnapshot,
  subscribeEnvironment,
} from '../../three-runtime/environmentStore';
import { neuralConnectionEngine } from '../../domain/neuralConnectionEngine';
import { MathFormula, RichMathText } from '../common/MathFormula';
// Vòng 16 (c.1): nhãn ô nhập góc khúc xạ r đọc trên đĩa (slb.readR).
import { useLanguage } from '../../i18n/LanguageContext';
import {
  Sliders,
  RotateCcw,
  Sparkles,
  HelpCircle,
  ShieldAlert,
  Activity,
  BookOpen,
} from 'lucide-react';

interface DeviceControlInspectorProps {
  selectedAsset: AssetDefinition;
  selectedInstance: SceneInstance;
  onUpdateInstanceState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  isDarkMode?: boolean;
  allSceneInstances?: SceneInstance[];
  assetsMap?: Map<string, AssetDefinition>;
  isNeuralGuideEnabled?: boolean;
  onToggleNeuralGuide?: () => void;
  onOpenNeuralModalForDevice?: (assetId: string) => void;
}

/**
 * Việt hóa nhãn trạng thái FSM để thân thiện, gần gũi với học sinh THCS
 */
function getFriendlyFsmState(fsmState?: string): string {
  if (!fsmState) return '';
  const map: Record<string, string> = {
    BALANCED_HORIZONTAL: 'Thăng bằng',
    TILTED_LEFT: 'Nghiêng trái',
    TILTED_RIGHT: 'Nghiêng phải',
    LEVELS_EQUALIZED: 'Mặt thoáng đồng mức',
    LEVELS_TILTING: 'Mặt thoáng nằm ngang',
    DC_VOLTAGE_ACTIVE: 'Đang đo điện áp DC',
    AC_VOLTAGE_ACTIVE: 'Đang đo điện áp AC',
    DC_CURRENT_ACTIVE: 'Đang đo dòng điện',
    RESISTANCE_ACTIVE: 'Đang đo điện trở',
    CONTINUITY_ACTIVE: 'Thông mạch (Buzzer)',
    POWER_OFF: 'Đang tắt',
    OUTPUT_ACTIVE: 'Đang cấp điện',
    OVERLOAD_PROTECTION: 'Quá tải (Tự ngắt)',
    IN_FOCUS: 'Lấy nét sắc nét',
    DEFOCUS_BLUR: 'Lệch tiêu cự (Mờ)',
    TOTAL_DEFOCUS: 'Mất nét hoàn toàn',
    CALIPER_READY: 'Sẵn sàng kẹp đo',
    MEASURING_SPECIMEN: 'Đang kẹp mẫu vật',
    ZERO_CALIBRATED: 'Đã chuẩn hóa Zero',
    TARED_ZERO: 'Đã trừ bì về 0',
    WEIGHING_ACTIVE: 'Đang cân',
  };
  return map[fsmState] || fsmState.replace(/_/g, ' ');
}

export const DeviceControlInspector: React.FC<DeviceControlInspectorProps> = ({
  selectedAsset,
  selectedInstance,
  onUpdateInstanceState,
  isDarkMode,
  allSceneInstances,
  assetsMap,
  isNeuralGuideEnabled,
  onToggleNeuralGuide,
  onOpenNeuralModalForDevice,
}) => {
  const [activeHelpPartId, setActiveHelpPartId] = useState<string | null>(null);
  const [isNeuralSectionOpen, setIsNeuralSectionOpen] = useState<boolean>(true);
  const [showDetailedHelp, setShowDetailedHelp] = useState<boolean>(false);
  // Vòng 16 (c.1): dịch nhãn ô nhập r (slb.readR / slb.readRNote).
  const { t } = useLanguage();
  const [guideActive, setGuideActive] = useState<boolean>(() => isNeuralGuideEnabled ?? neuralConnectionEngine.isGuideEnabled);

  useEffect(() => {
    if (isNeuralGuideEnabled !== undefined) {
      setGuideActive(isNeuralGuideEnabled);
    }
  }, [isNeuralGuideEnabled]);

  useEffect(() => {
    const handler = (e: any) => {
      setGuideActive(e.detail.enabled);
    };
    window.addEventListener('openlab:neural-guide-toggle', handler);
    return () => window.removeEventListener('openlab:neural-guide-toggle', handler);
  }, []);

  const handleToggleGuide = () => {
    const next = neuralConnectionEngine.toggleGuideEnabled();
    setGuideActive(next);
    if (onToggleNeuralGuide) onToggleNeuralGuide();
  };

  const causalChecklist = useMemo(() => {
    return neuralConnectionEngine.getCausalChecklist(
      selectedInstance,
      allSceneInstances || [selectedInstance],
      assetsMap || new Map([[selectedAsset.assetId, selectedAsset]]),
    );
  }, [selectedInstance, allSceneInstances, assetsMap, selectedAsset]);

  // Lấy Profile chuẩn của thiết bị từ Registry
  const profile = useMemo(() => {
    return (
      deviceControlEngine.getProfile(selectedAsset.assetId) ||
      deviceControlEngine.getProfile(selectedAsset.geometry.proceduralArchetype)
    );
  }, [selectedAsset.assetId, selectedAsset.geometry.proceduralArchetype]);

  // Trạng thái hiện tại của Instance
  const currentState = selectedInstance.instanceState as Record<string, any>;

  // Vòng 5 (B): biến môi trường live (g, nhiệt độ, áp suất...) từ kho dùng
  // chung — trước đây solver luôn nhận environment: undefined.
  const liveEnv = useSyncExternalStore(subscribeEnvironment, getEnvironmentSnapshot);

  // Đánh giá đầu ra khoa học theo chu trình nhân quả
  // Vòng 66 (C2, QĐ-29): nạp trạng thái dây thật cho solver — reconcile
  // (luật A solveWiredCircuit) ghi circuit* vào instanceState; truyền qua
  // topology để CircuitSolver không còn mặc định "coi như đã cắm dây".
  // Thiết bị không có trường circuit* (chưa reconcile mạch điện) thì
  // topology undefined -> solver fail-closed, không bịa mạch kín.
  const scientificOutputs = useMemo(() => {
    if (!profile) return {};
    const hasCircuitState =
      currentState.circuitIsClosed !== undefined ||
      currentState.circuitLampConnected !== undefined;
    const circuitTopology = hasCircuitState
      ? {
          isCircuitClosed: currentState.circuitIsClosed === true,
          isCablesConnected: currentState.circuitLampConnected === true,
          // Luật A chỉ phơi bày tính hợp lệ của cả 2 dây đèn
          // (lampConnected) — nạp cùng giá trị cho từng dây.
          wirePosConnected: currentState.circuitLampConnected === true,
          wireNegConnected: currentState.circuitLampConnected === true,
          cableDistanceM:
            typeof currentState.circuitCableDistanceM === 'number' &&
            currentState.circuitCableDistanceM >= 0
              ? currentState.circuitCableDistanceM
              : undefined,
          circuitPsuOn: currentState.circuitPsuOn === true,
          lampSwitchOn: currentState.isPoweredOn !== false,
        }
      : undefined;
    // Vòng 74 (§1.1 mục 8–9, sửa Đ-3): tính d thật tâm lửa→đáy bình cho
    // nhóm archetype solver nhiệt (cùng điều kiện dispatch
    // ScientificSolverRegistry) để "Nhiệt độ dừng dự báo" là số của
    // setup thật, không phải mặc định giả định 5 cm của solver.
    // Tâm lửa = vị trí đèn + 0,084 m (QĐ-49, khớp
    // ProceduralLabModels outerFlame.position.y = 0.084); đáy bình =
    // positionM của instance (anchor base-center). Gộp vào topology
    // mạch điện sẵn có — không thay thế, không mất trường mạch nào.
    const arch = selectedAsset.geometry.proceduralArchetype.toLowerCase();
    const isThermalArch =
      arch.includes('thermometer') ||
      arch.includes('alcohol') ||
      arch.includes('burner') ||
      arch.includes('graduated-cylinder') ||
      arch.includes('beaker') ||
      arch.includes('overflow') ||
      arch.includes('vessels') ||
      arch.includes('dish') ||
      arch.includes('flask') ||
      arch.includes('separatory') ||
      arch.includes('distillation') ||
      arch.includes('water-dispenser') ||
      arch.includes('test-tube');
    let distanceToHeatSourceM: number | undefined;
    if (isThermalArch) {
      const [vx, vy, vz] = selectedInstance.transform.positionM;
      let best = Number.POSITIVE_INFINITY;
      for (const inst of allSceneInstances ?? []) {
        if (inst.instanceId === selectedInstance.instanceId) continue;
        const burnerArch = assetsMap
          ?.get(inst.assetId)
          ?.geometry.proceduralArchetype.toLowerCase();
        if (burnerArch !== 'alcohol-burner') continue;
        if (!inst.instanceState.isFlameLit && !inst.instanceState.isHeating) continue;
        const [bx, by, bz] = inst.transform.positionM;
        const dx = bx - vx;
        const dy = by + 0.084 - vy;
        const dz = bz - vz;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < best) best = d;
      }
      if (Number.isFinite(best)) distanceToHeatSourceM = best;
    }
    const topology =
      distanceToHeatSourceM !== undefined
        ? { ...(circuitTopology ?? {}), distanceToHeatSourceM }
        : circuitTopology;
    return deviceControlEngine.evaluateOutputs(
      profile.deviceId,
      currentState,
      liveEnv as unknown as Record<string, number>,
      topology,
    );
  }, [profile, currentState, liveEnv, selectedAsset, selectedInstance, allSceneInstances, assetsMap]);

  // Vòng 7 (E): R = U/I + lan truyền GUM — chỉ khi đang chọn DMM
  // (digital-multimeter). U lấy từ số đọc DMM thang V; nếu DMM đang ở thang A
  // thì U lấy từ điện áp đặt của nguồn (ghi rõ nguồn). I chỉ lấy từ số đọc
  // DMM thang A — thiếu một trong hai thì trả null (hiển thị "± chưa rõ",
  // không bịa số). TRUNG THỰC: trong sim, currentA được tính từ U/R nên U, I
  // không thực sự độc lập — helper coi là 2 số đọc độc lập, cần lab xác nhận.
  const resistanceGum = useMemo(() => {
    if (selectedAsset.geometry.proceduralArchetype !== 'digital-multimeter') {
      return null;
    }
    const mode = String(
      currentState.multimeterMode ?? currentState.dialMode ?? 'V',
    );
    const isVoltageMode =
      mode === 'V' || mode === 'DCV' || mode.startsWith('DCV');
    const isCurrentMode =
      mode === 'A' || mode === 'DCA' || mode.startsWith('DCA');
    const dmmReading =
      typeof currentState.multimeterValue === 'number'
        ? currentState.multimeterValue
        : null;
    let voltageV: number | null = isVoltageMode ? dmmReading : null;
    let voltageSourceVi: string | null = isVoltageMode
      ? 'số đọc DMM thang V'
      : null;
    if (voltageV === null) {
      const psu = (allSceneInstances ?? []).find(
        (i) =>
          assetsMap
            ?.get(i.assetId)
            ?.geometry.proceduralArchetype === 'optical-power-supply',
      );
      const psuRaw = psu
        ? Number(
            psu.instanceState.voltageSetting ??
              psu.instanceState.supplyVoltageV ??
              NaN,
          )
        : NaN;
      if (Number.isFinite(psuRaw)) {
        voltageV = psuRaw;
        voltageSourceVi = 'điện áp đặt của nguồn (chưa phải số đọc DMM)';
      }
    }
    const currentA = isCurrentMode ? dmmReading : null;
    if (voltageV === null || currentA === null) return null;
    const gum = IsoGUMMetrologyEngine.propagateResistanceUncertainty(
      voltageV,
      currentA,
    );
    if (!gum) return null;
    return { gum, voltageV, currentA, voltageSourceVi };
  }, [selectedAsset, currentState, allSceneInstances, assetsMap]);

  if (!profile) {
    return (
      <div className="p-3 rounded-xl bg-slate-900/40 border border-white/10 text-xs text-slate-300 backdrop-blur-md">
        Thiết bị chưa có bảng điều khiển chuyên biệt. Đang sử dụng điều khiển cơ bản.
      </div>
    );
  }

  // Handler cập nhật biến trạng thái
  const handlePartChange = (key: string, value: any) => {
    const nextState = {
      ...currentState,
      [key]: value,
    };
    // Tự động tính toán các trường đầu ra khoa học
    const nextOutputs = profile.evaluateOutputs
      ? profile.evaluateOutputs(nextState)
      : {};
    onUpdateInstanceState(selectedInstance.instanceId, {
      ...nextState,
      ...nextOutputs,
    });
  };

  const handleResetToDefault = () => {
    const def = { ...profile.initialState };
    const outputs = profile.evaluateOutputs ? profile.evaluateOutputs(def) : {};
    onUpdateInstanceState(selectedInstance.instanceId, {
      ...def,
      ...outputs,
    });
  };

  const friendlyFsm = getFriendlyFsmState(scientificOutputs.fsmState);

  return (
    <div className="space-y-2.5 relative select-none">
      {/* 1. HEADER PROFILE THIẾT BỊ — TINH GIẢN CHO HỌC SINH */}
      <div className="p-2.5 rounded-xl bg-white/[0.05] border border-white/15 backdrop-blur-md space-y-1.5 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <span className="text-[13.5px] font-black text-white truncate block">
              {profile.titleVi}
            </span>
            <div className="text-[10.5px] text-amber-300/90 font-medium flex items-center gap-1.5 mt-0.5">
              <BookOpen className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              <span className="truncate">{profile.curriculumLessonVi}</span>
            </div>
          </div>
          <button data-hand-clickable="device-reset-default"
            type="button"
            onClick={handleResetToDefault}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[10.5px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0 border border-white/10"
            title="Đưa thiết bị về trạng thái ban đầu"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Đặt lại</span>
          </button>
        </div>
      </div>

      {/* 🧠 MẠNG NƠ-RON NHÂN QUẢ (CAUSAL SYNAPSES & THAO TÁC LIÊN KẾT) */}
      <div className="rounded-xl bg-gradient-to-br from-indigo-950/25 to-slate-900/35 border border-cyan-500/30 backdrop-blur-2xl p-2.5 shadow-[0_8px_32px_rgba(0,0,0,0.5)] space-y-2">
        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-sm">🧠</span>
            <span className="text-[11.5px] font-black text-cyan-200 uppercase tracking-wider">
              Mạng Nơ-ron Nhân Quả
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Nút Bật/Tắt Trợ lý Nơ-ron */}
            <button data-hand-clickable="device-guide-toggle"
              type="button"
              onClick={handleToggleGuide}
              className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full border cursor-pointer transition-all ${
                guideActive
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                  : 'bg-slate-800 border-slate-600 text-slate-400 hover:text-white'
              }`}
              title="Bật/Tắt chế độ Trợ lý Nơ-ron thần kinh (Phím tắt Alt + N)"
            >
              {guideActive ? '● BẬT' : '○ TẮT'}
            </button>

            {/* Thu gọn / Mở rộng */}
            <button data-hand-clickable="device-neural-section"
              type="button"
              onClick={() => setIsNeuralSectionOpen((v) => !v)}
              className="text-[10px] text-cyan-300/70 hover:text-white px-1 cursor-pointer"
            >
              {isNeuralSectionOpen ? '▲' : '▼'}
            </button>
          </div>
        </div>

        {isNeuralSectionOpen && (
          <div className="space-y-2 animate-in fade-in duration-150">
            {!guideActive ? (
              <div className="p-2 rounded-lg bg-black/40 border border-white/10 text-[10px] text-slate-400 italic leading-relaxed">
                Chế độ tự do thực hành (Trợ lý Nơ-ron đang <strong>TẮT</strong>). Nhấp <strong>BẬT</strong> hoặc nhấn <strong>Alt + N</strong> để hiện tia sáng liên kết 3D và hướng dẫn thao tác.
              </div>
            ) : (
              <>
                {/* 1. ĐIỀU KIỆN ĐẦU VÀO (DENDRITES - TÍM NEON) */}
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold text-[#b026ff] uppercase flex items-center gap-1">
                    <span>⚡ Dòng Chảy Vào (Dendrites - Tím Neon):</span>
                  </div>
                  {causalChecklist.dendritesInput.length === 0 ? (
                    <div className="text-[10px] text-slate-400 italic pl-1">
                      Thiết bị độc lập, không yêu cầu nguồn cấp tín hiệu ngoài.
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {causalChecklist.dendritesInput.map((dendrite, idx) => (
                        <div
                          key={idx}
                          className={`p-1.5 rounded-lg border text-[10px] flex items-start gap-1.5 ${
                            dendrite.isSatisfiedOnTable
                              ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                              : 'bg-purple-950/25 border-purple-500/40 text-purple-200'
                          }`}
                        >
                          <span className="shrink-0 font-bold mt-0.5">
                            {dendrite.isSatisfiedOnTable ? '✔' : '✖'}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold">
                              {dendrite.sourceNameVi}: {dendrite.actionVerbVi}
                            </div>
                            <div className="text-[9px] opacity-80 mt-0.5">
                              {dendrite.safetyTipVi}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. TÁC ĐỘNG TẠO RA (AXONS - XANH DƯƠNG NEON) */}
                {causalChecklist.axonsOutput.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-extrabold text-[#0080ff] uppercase flex items-center gap-1">
                      <span>🌟 Dòng Chảy Ra (Axons - Xanh Dương Neon):</span>
                    </div>
                    <div className="space-y-1">
                      {causalChecklist.axonsOutput.slice(0, 3).map((axon, idx) => (
                        <div
                          key={idx}
                          className="p-1.5 rounded-lg bg-blue-950/25 border border-blue-500/40 text-blue-200 text-[10px] flex items-start gap-1.5"
                        >
                          <span className="shrink-0 font-bold mt-0.5">➔</span>
                          <div className="min-w-0 flex-1">
                            <span className="font-bold">{axon.targetNameVi}:</span> {axon.actionVerbVi}
                            {axon.mathFormulaLatex && (
                              <div className="text-[10px] text-blue-200 mt-0.5 overflow-x-auto">
                                <MathFormula math={axon.mathFormulaLatex} />
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Gợi ý nếu thiếu điều kiện */}
                {causalChecklist.missingPrerequisiteHint && (
                  <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[10px] flex items-start gap-1.5">
                    <span className="text-amber-400 font-bold">⚠️</span>
                    <span>{causalChecklist.missingPrerequisiteHint}</span>
                  </div>
                )}

                {/* XEM CHI TIẾT HƯỚNG DẪN THAO TÁC */}
                <div className="pt-1 border-t border-white/10">
                  <button data-hand-clickable="device-help-toggle"
                    type="button"
                    onClick={() => setShowDetailedHelp((v) => !v)}
                    className="w-full text-left text-[10px] font-bold text-cyan-300 hover:text-white flex items-center justify-between py-1 cursor-pointer"
                  >
                    <span className="flex items-center gap-1">
                      <span>📖</span>
                      <span>Xem Chi Tiết Hướng Dẫn Thao Tác</span>
                    </span>
                    <span>{showDetailedHelp ? '▲' : '▼'}</span>
                  </button>

                  {showDetailedHelp && (
                    <div className="space-y-1.5 text-[9.5px] text-slate-300 pt-1">
                      <div className="p-1.5 rounded bg-black/40 border border-white/10">
                        <strong className="text-cyan-300 block mb-0.5">🎯 Thao tác mẫu:</strong>
                        <span>
                          {causalChecklist.deviceNode.description ||
                            profile.safetyRules[0] ||
                            'Cắm dây hoặc gá lắp đúng cổng kết nối.'}
                        </span>
                      </div>
                      <div className="p-1.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-200">
                        <strong className="text-amber-300 block mb-0.5">⚠️ Chống sự cố:</strong>
                        <span>
                          {causalChecklist.deviceNode.studentTip ||
                            'Không để chập điện hay rơi vỡ dụng cụ.'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Nút Mở Sơ đồ Nơ-ron Toàn cảnh */}
            <button data-hand-clickable="device-neural-open"
              type="button"
              onClick={() => {
                if (onOpenNeuralModalForDevice) {
                  onOpenNeuralModalForDevice(selectedAsset.assetId);
                } else {
                  window.dispatchEvent(
                    new CustomEvent('openlab:open-neural-modal', {
                      detail: { deviceId: selectedAsset.assetId },
                    })
                  );
                }
              }}
              className="w-full py-1.5 px-2.5 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-400/40 text-cyan-200 text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_0_12px_rgba(0,243,255,0.15)]"
            >
              <span>🌐</span>
              <span>Mở Sơ đồ Nơ-ron Toàn Cảnh (Focus thiết bị này)</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. BẢNG THÔNG SỐ ĐO & KẾT QUẢ QUAN SÁT */}
      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/15 backdrop-blur-md space-y-2 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-sky-400" />
            <span>Thông số đo & Kết quả</span>
          </span>
          {friendlyFsm && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/25 text-emerald-300 border border-emerald-400/50">
              {friendlyFsm}
            </span>
          )}
        </div>

        {/* Danh sách outputs */}
        <div className="grid grid-cols-2 gap-1.5">
          {profile.outputs.map((out) => {
            const val =
              scientificOutputs[out.key] ??
              currentState[out.key] ??
              0;
            const shownVal =
              typeof val === 'number' && DIRECT_READING_KEYS.has(out.key)
                ? applyInstrumentError(selectedAsset.assetId, selectedInstance.instanceId, val, {
                    displayStep:
                      out.formatDecimals !== undefined ? Math.pow(10, -out.formatDecimals) : undefined,
                  })
                : val;
            const displayVal =
              typeof shownVal === 'number' && out.formatDecimals !== undefined
                ? shownVal.toFixed(out.formatDecimals)
                : String(shownVal);

            return (
              <div
                key={out.key}
                className="bg-slate-950/40 p-2 rounded-lg border border-white/10 flex flex-col justify-between"
              >
                <span className="text-slate-300 text-[10px] truncate font-medium">
                  {out.labelVi}:
                </span>
                <span className="text-[13px] font-mono font-black text-cyan-300 truncate mt-0.5">
                  {displayVal} {out.unit}
                </span>
              </div>
            );
          })}
        </div>

        {/* Phương trình MathType áp dụng */}
        {profile.equations.length > 0 && (
          <div className="p-2 rounded-lg bg-black/35 border border-white/10 space-y-1">
            <div className="text-[10px] font-bold text-slate-300 flex items-center gap-1">
              <span>Công thức áp dụng:</span>
            </div>
            {profile.equations.map((eq) => (
              <div key={eq.id} className="text-[11px] text-amber-200 overflow-x-auto">
                <MathFormula math={eq.latex} displayMode className="text-amber-200 my-0.5" />
                <span className="text-[10px] text-slate-300 block mt-0.5 font-sans">
                  → <RichMathText text={eq.meaningVi} />
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Vòng 7 (E): ĐIỆN TRỞ R = U/I + lan truyền GUM — chỉ hiện khi chọn DMM. */}
      {selectedAsset.geometry.proceduralArchetype === 'digital-multimeter' && (
        <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/15 backdrop-blur-md space-y-1.5 shadow-xs">
          <div className="text-[11px] font-black uppercase tracking-wider text-sky-300">
            Điện trở R = U / I (GUM, k = 2)
          </div>
          {resistanceGum ? (
            <div className="space-y-1">
              <div className="text-[13px] font-mono font-black text-cyan-300">
                R ={' '}
                {formatWithUncertainty(
                  {
                    value: resistanceGum.gum.value,
                    unit: resistanceGum.gum.unit,
                    uncertainty: resistanceGum.gum.roundedU95,
                    status: 'verified',
                  } as QuantityValue,
                  resistanceGum.gum.leastCount,
                )}
              </div>
              <div className="text-[10px] text-slate-400 leading-relaxed">
                Từ U = {resistanceGum.voltageV.toFixed(2)} V (
                {resistanceGum.voltageSourceVi}) và I ={' '}
                {resistanceGum.currentA.toFixed(2)} A (số đọc DMM thang A).
                Coi U, I là 2 số đọc độc lập — trong sim I được tính từ U/R,
                cần lab xác nhận.
              </div>
            </div>
          ) : (
            <div className="text-[10.5px] text-slate-300 leading-relaxed">
              R = ± chưa rõ Ω — cần cả 2 số đọc: U (chuyển DMM sang thang V,
              hoặc lấy điện áp đặt của nguồn) và I (chuyển DMM sang thang A).
              Không bịa số.
            </div>
          )}
        </div>
      )}

      {/* Vòng 15 (A.0): Nút Bắt đầu/Dừng/Đặt lại cho đồng hồ bấm giây — chuỗi
          đo Δt của WF-04 chạy bằng tay (effect riêng trong App.tsx, chỉ khi
          isTimerRunning). Không tạo panel mới; 3 nút tối thiểu tại đây. */}
      {selectedAsset.geometry.proceduralArchetype === 'digital-stopwatch' && (
        <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/15 backdrop-blur-md space-y-1.5 shadow-xs">
          <div className="text-[11px] font-black uppercase tracking-wider text-sky-300">
            Đồng hồ bấm giây (Δt)
          </div>
          <div className="text-[13px] font-mono font-black text-cyan-300">
            Δt ={' '}
            {(typeof currentState.recordedTimeS === 'number'
              ? currentState.recordedTimeS
              : 0
            ).toFixed(2)}{' '}
            s{currentState.isTimerRunning === true ? ' · đang chạy' : ' · đã dừng'}
          </div>
          <div className="text-[10px] text-slate-400 leading-relaxed">
            Đồng hồ chạy theo nhịp 0,45 s/lần bấm trong mô phỏng (ĐCNN sim
            0,45 s). Bấm Bắt đầu rồi thả vật / đun nước, bấm Dừng để ghi Δt.
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              data-hand-clickable="stopwatch-start"
              disabled={currentState.isTimerRunning === true}
              onClick={() =>
                onUpdateInstanceState(selectedInstance.instanceId, { isTimerRunning: true })
              }
              className="flex-1 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-bold disabled:opacity-40"
            >
              ▶ Bắt đầu
            </button>
            <button
              type="button"
              data-hand-clickable="stopwatch-stop"
              disabled={currentState.isTimerRunning !== true}
              onClick={() =>
                onUpdateInstanceState(selectedInstance.instanceId, { isTimerRunning: false })
              }
              className="flex-1 h-8 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-bold disabled:opacity-40"
            >
              ⏸ Dừng
            </button>
            <button
              type="button"
              data-hand-clickable="stopwatch-reset"
              onClick={() =>
                onUpdateInstanceState(selectedInstance.instanceId, {
                  recordedTimeS: 0,
                  isTimerRunning: false,
                })
              }
              className="flex-1 h-8 rounded-lg bg-slate-500/20 border border-slate-400/50 text-slate-200 text-xs font-bold"
            >
              ↺ Đặt lại
            </button>
          </div>
        </div>
      )}

      {/* Vòng 75 (B4): hồ sơ lượt đo photogate — đọc từ instance máng
          (hợp đồng I-2 photogateBreakTimeS); không hiện vận tốc (V76). */}
      {(selectedAsset.geometry.proceduralArchetype === 'inclined-track' ||
        selectedAsset.geometry.proceduralArchetype === 'photogate-sensor') &&
        (() => {
          const trackInst =
            selectedAsset.geometry.proceduralArchetype === 'inclined-track'
              ? selectedInstance
              : (allSceneInstances?.find(
                  (i) => i.instanceId === selectedInstance.instanceState.attachedToInstanceId,
                ) ??
                allSceneInstances?.find(
                  (i) => i.assetId === 'OL3D-EQP-TRK-0001' && i.visible,
                ));
          const rec = trackInst?.instanceState ?? currentState;
          const phase = rec.photogateRunPhase ?? 'idle';
          const phaseText =
            phase === 'armed'
              ? t('photogate.runArmed')
              : phase === 'rolling'
                ? t('photogate.runRolling')
                : phase === 'done'
                  ? t('photogate.runDone')
                  : t('photogate.runIdle');
          const fmtS = (v?: number) =>
            typeof v === 'number' && Number.isFinite(v) ? v.toFixed(3) : '--.---';
          return (
            <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/15 backdrop-blur-md space-y-1.5 shadow-xs">
              <div className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                {t('photogate.title')}
              </div>
              <div className="text-[13px] font-mono font-black text-cyan-300">
                {t('photogate.deltaT', {
                  p0: fmtS(
                    typeof rec.photogateDeltaTS === 'number'
                      ? applyInstrumentError('OL3D-EQP-PHO-0002', selectedInstance.instanceId, rec.photogateDeltaTS, { displayStep: 0.001 })
                      : rec.photogateDeltaTS,
                  ),
                })}
              </div>
              <div className="text-[11px] font-mono text-slate-300 space-y-0.5">
                <div>
                  tA = {fmtS(rec.photogateBreakTimeS?.A)} s · tB ={' '}
                  {fmtS(rec.photogateBreakTimeS?.B)} s
                </div>
                <div>
                  {t('photogate.sFixed', { p0: '0.50' })} ·{' '}
                  {t('photogate.runIndex', { p0: String(rec.photogateRunIndex ?? 0) })}
                </div>
              </div>
              <div className="text-[10px] text-slate-400 leading-relaxed">{phaseText}</div>
              {rec.photogateLowFrame === true && (
                <div className="text-[10px] font-bold text-amber-300">
                  ⚠️ {t('photogate.lowFrame')}
                </div>
              )}
              <div className="flex gap-1.5">
                <button
                  type="button"
                  data-hand-clickable="photogate-release"
                  disabled={phase !== 'armed' || !trackInst}
                  onClick={() =>
                    trackInst &&
                    window.dispatchEvent(
                      new CustomEvent('openlab:photogate-release', {
                        detail: { trackInstanceId: trackInst.instanceId },
                      }),
                    )
                  }
                  className="flex-1 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-bold disabled:opacity-40"
                >
                  ▶ {t('photogate.release')}
                </button>
                <button
                  type="button"
                  data-hand-clickable="photogate-reset"
                  disabled={!trackInst || (phase === 'idle' && rec.photogateDeltaTS === undefined)}
                  onClick={() =>
                    trackInst &&
                    window.dispatchEvent(
                      new CustomEvent('openlab:photogate-reset', {
                        detail: { trackInstanceId: trackInst.instanceId },
                      }),
                    )
                  }
                  className="flex-1 h-8 rounded-lg bg-slate-500/20 border border-slate-400/50 text-slate-200 text-xs font-bold disabled:opacity-40"
                >
                  ↺ {t('photogate.timerReset')}
                </button>
              </div>
            </div>
          );
        })()}

      {/* 3. BẢNG THAO TÁC THỰC HÀNH (PARTS CONTROLS) */}
      <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/15 backdrop-blur-md space-y-2.5 shadow-xs">
        <div className="text-[11px] font-black uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5 text-sky-400" />
          <span>Thao tác điều khiển</span>
        </div>

        <div className="space-y-2.5">
          {profile.parts.map((part) => {
            const currentVal = currentState[part.stateKey] ?? part.defaultValue ?? 0;

            return (
              <div
                key={part.partId}
                className="p-2 rounded-lg bg-slate-950/40 border border-white/10 space-y-1.5"
              >
                {/* Tiêu đề part + Nút help */}
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-extrabold text-white flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                    <span>{part.nameVi}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {part.limits?.unit && (
                      <span className="font-mono text-cyan-300 font-bold">
                        {typeof currentVal === 'number'
                          ? currentVal.toFixed(part.limits.step && part.limits.step < 1 ? 2 : 0)
                          : currentVal}{' '}
                        {part.limits.unit}
                      </span>
                    )}
                    <button data-hand-clickable="device-part-help"
                      type="button"
                      onClick={() =>
                        setActiveHelpPartId((prev) =>
                          prev === part.partId ? null : part.partId,
                        )
                      }
                      onMouseEnter={() => setActiveHelpPartId(part.partId)}
                      className={`p-1 rounded-md transition-colors cursor-pointer ${
                        activeHelpPartId === part.partId
                          ? 'bg-sky-500 text-slate-950 font-bold'
                          : 'hover:bg-white/10 text-sky-400'
                      }`}
                      title="Xem hướng dẫn thao tác (Bấm hoặc Rê chuột)"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* CONTROLS THEO TỪNG LOẠI */}
                {part.controlType === 'slider' && part.limits && (
                  <div className="flex items-center gap-2">
                    <button data-hand-clickable="device-part-minus"
                      type="button"
                      onClick={() => {
                        const step = part.limits?.step ?? 1;
                        const min = part.limits?.min ?? 0;
                        const next = Math.max(min, Number((currentVal - step).toFixed(2)));
                        handlePartChange(part.stateKey, next);
                      }}
                      className="w-6 h-6 rounded bg-white/10 hover:bg-white/20 font-bold text-xs text-white border border-white/10 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="range"
                      min={part.limits.min}
                      max={part.limits.max}
                      step={part.limits.step ?? 1}
                      value={currentVal}
                      onChange={(e) =>
                        handlePartChange(part.stateKey, parseFloat(e.target.value))
                      }
                      className="flex-1 accent-[#38BDF8] h-1.5 bg-slate-700/60 rounded cursor-pointer"
                    />
                    <button data-hand-clickable="device-part-plus"
                      type="button"
                      onClick={() => {
                        const step = part.limits?.step ?? 1;
                        const max = part.limits?.max ?? 100;
                        const next = Math.min(max, Number((currentVal + step).toFixed(2)));
                        handlePartChange(part.stateKey, next);
                      }}
                      className="w-6 h-6 rounded bg-white/10 hover:bg-white/20 font-bold text-xs text-white border border-white/10 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}

                {part.controlType === 'dial' && part.options && (
                  <select
                    value={currentVal}
                    onChange={(e) => handlePartChange(part.stateKey, e.target.value)}
                    className="w-full bg-slate-900/80 text-sky-200 text-xs rounded-lg px-2.5 py-1.5 font-bold border border-white/15 cursor-pointer backdrop-blur-sm"
                  >
                    {part.options.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}

                {part.controlType === 'switch' && (
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[10.5px] text-slate-300">Trạng thái công tắc:</span>
                    <button data-hand-clickable="device-part-toggle"
                      type="button"
                      onClick={() => {
                        // Iron Man Ngày 3: van boolean không ghi thẳng
                        // isValveOpen (hiện dòng chảy mà không chuyển
                        // nước) — phát ý định để App chạy transition
                        // thống nhất chuyển thể tích bảo toàn, cùng
                        // đường tay/quick-action.
                        if (
                          part.partId === 'stopcock_valve' ||
                          part.partId === 'dispenser_valve_tap'
                        ) {
                          window.dispatchEvent(
                            new CustomEvent('openlab:valve-toggle', {
                              detail: { instanceId: selectedInstance.instanceId },
                            }),
                          );
                          return;
                        }
                        handlePartChange(part.stateKey, !currentVal);
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-black transition-colors cursor-pointer ${
                        currentVal
                          ? 'bg-emerald-500 text-slate-950 shadow-xs'
                          : 'bg-white/10 text-slate-400 hover:text-white border border-white/10'
                      }`}
                    >
                      {currentVal ? 'ĐANG BẬT (ON)' : 'ĐANG TẮT (OFF)'}
                    </button>
                  </div>
                )}

                {part.controlType === 'button' && (
                  <button data-hand-clickable="device-part-action"
                    type="button"
                    onClick={() => {
                      if (part.stateKey === 'tareOffsetG') {
                        // TARE button
                        const gross = currentState.measuredMassG ?? 0;
                        handlePartChange('tareOffsetG', gross);
                      } else {
                        handlePartChange(part.stateKey, true);
                      }
                    }}
                    className="w-full py-1.5 px-2 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{part.nameVi}</span>
                  </button>
                )}

                {/* 5. GLASSMORPHISM HƯỚNG DẪN THỰC HÀNH GỌN GÀNG CHO HỌC SINH */}
                {activeHelpPartId === part.partId && (
                  <div className="mt-2 rounded-xl bg-[#0b1b36]/45 backdrop-blur-2xl border border-sky-400/30 shadow-[0_16px_48px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.2)] text-white p-2.5 space-y-1.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between border-b border-white/15 pb-1">
                      <span className="text-[11.5px] font-black text-sky-300">
                        Hướng dẫn: {part.nameVi}
                      </span>
                      <button data-hand-clickable="device-part-help-close"
                        type="button"
                        onClick={() => setActiveHelpPartId(null)}
                        className="text-[10px] text-slate-300 hover:text-white px-1.5 py-0.5 rounded bg-white/10 border border-white/10 cursor-pointer"
                      >
                        ✕ Đóng
                      </button>
                    </div>

                    <div className="space-y-1 text-[10px]">
                      <div className="bg-white/[0.07] backdrop-blur-md p-1.5 rounded-lg border border-white/15 text-slate-200">
                        <strong className="text-sky-300 block mb-0.5">🎯 Cách thực hiện:</strong>
                        <span>{part.help.operationGuideVi}</span>
                      </div>

                      <div className="bg-emerald-500/10 backdrop-blur-md p-1.5 rounded-lg border border-emerald-400/25 text-emerald-200">
                        <strong className="text-emerald-300 block mb-0.5">👁️ Hiện tượng quan sát:</strong>
                        <span>{part.help.expectedFeedbackVi}</span>
                      </div>

                      {part.help.commonErrorsVi && (
                        <div className="bg-rose-500/10 backdrop-blur-md p-1.5 rounded-lg border border-rose-400/25 text-rose-200">
                          <strong className="text-rose-300 block mb-0.5">⚠️ Lưu ý tránh lỗi:</strong>
                          <span>{part.help.commonErrorsVi}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Vòng 16 (c.1): Ô nhập góc khúc xạ r ĐỌC TRÊN ĐĨA cho bản bán trụ
          (SLB-0001) — đặt ngay dưới mục thao tác (cạnh thanh trượt góc tới
          i). r nhập tay là số đo ĐỘC LẬP của học sinh, dùng cho guard WF-07
          s3 + lan truyền U(n); KHÁC số refractedAngleDeg tính sẵn trong
          mục outputs phía trên (số đó KHÔNG bị ẩn — học sinh vẫn xem được,
          nhưng guard không dùng nó). Chưa nhập → null → guard fail s3e. */}
      {selectedAsset.geometry.proceduralArchetype === 'semicircular-slab' && (
        <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/15 backdrop-blur-md space-y-1.5 shadow-xs">
          <label
            htmlFor="slb-read-r"
            className="text-[11px] font-black uppercase tracking-wider text-sky-300 block"
          >
            {t('slb.readR')}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="slb-read-r"
              type="number"
              min={0}
              max={90}
              step={0.5}
              inputMode="decimal"
              value={
                typeof currentState.readRefractedAngleDeg === 'number'
                  ? String(currentState.readRefractedAngleDeg)
                  : ''
              }
              placeholder="—"
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') {
                  onUpdateInstanceState(selectedInstance.instanceId, {
                    readRefractedAngleDeg: undefined,
                  });
                  return;
                }
                const v = parseFloat(raw);
                if (!Number.isFinite(v)) return;
                onUpdateInstanceState(selectedInstance.instanceId, {
                  readRefractedAngleDeg: Math.max(0, Math.min(90, v)),
                });
              }}
              className="w-24 bg-slate-900/80 text-cyan-300 text-sm font-mono font-black rounded-lg px-2.5 py-1.5 border border-white/15 focus:outline-none focus:border-sky-400"
            />
            <span className="text-[13px] font-mono font-black text-cyan-300">°</span>
          </div>
          <div className="text-[10px] text-slate-400 leading-relaxed">
            {t('slb.readRNote')}
          </div>
        </div>
      )}

      {/* 4. QUY TẮC AN TOÀN THỰC HÀNH */}
      {profile.safetyRules.length > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 backdrop-blur-md space-y-1">
          <div className="text-[10.5px] font-extrabold text-amber-300 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Lưu ý An toàn Thí nghiệm:</span>
          </div>
          <ul className="text-[10px] text-amber-200/90 space-y-0.5 list-disc list-inside">
            {profile.safetyRules.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
