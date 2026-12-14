import React, { useState, useMemo } from 'react';
import {
  Lightbulb,
  Calculator,
  Table2,
  ChevronDown,
  ChevronUp,
  Scale,
  Droplets,
  BookOpen,
  Check,
  ArrowRight,
  Eye,
  RotateCcw,
  RotateCw,
  Download,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { StudentGuidedStepNumber } from './StudentGuidedStepPanel';
import { ExperimentDefinition, QuantityValue } from '../../domain/types';
import { MathFormula, RichMathText } from '../common/MathFormula';
// Vòng 7 (E): lan truyền GUM gián tiếp ρ = m/V + hiển thị formatWithUncertainty.
import { IsoGUMMetrologyEngine } from '../../core-physics/IsoGUMMetrologyEngine';
import {
  decimalsOfNumber,
  formatViNumber,
  formatWithUncertainty,
} from '../../core-physics/measurementDisplay';
import { chronoCausalSandbox } from '../../domain/ChronoCausalSandbox';
import {
  formatLocalizedNumber,
  useLanguage,
  type TranslateFn,
} from '../../i18n/LanguageContext';

export type MeasurementUnitSystem = 'CGS' | 'MG_L' | 'SI';
export type StudentBottomTabId =
  | 'results'
  | 'formula'
  | 'reading-guide'
  | 'steps';

interface StudentBottomPanelsRowProps {
  measuredMassG: number | null;
  initialVolumeCm3: number;
  finalVolumeCm3: number | null;
  objectVolumeCm3: number | null;
  densityGCm3: number | null;
  isDarkMode?: boolean;
  guidedStep?: StudentGuidedStepNumber;
  onChangeGuidedStep?: (step: StudentGuidedStepNumber) => void;
  onQuickWeighSpecimen?: () => void;
  onQuickSubmergeSpecimen?: () => void;
  showDetailedGuides?: boolean;
  onToggleDetailedGuides?: () => void;
  activeExperiment?: ExperimentDefinition;
  onAssembleOpticalBench?: () => void;
  waterTemperatureC?: number;
  isFlameLit?: boolean;
  onQuickIgniteBurner?: () => void;
  onQuickCoolWater?: () => void;
  measuredForceAirN?: number | null;
  measuredForceSubN?: number | null;
  displacedVolumeMl?: number | null;
  opticalDCm?: number | null;
  opticalDPrimeCm?: number | null;
  opticalFCm?: number | null;
}

// Vong 8 (B.6): buoc thuc hanh mac dinh lay chuoi qua t() (theo ngon ngu).
function getMobilePracticeSteps(t: TranslateFn): Array<{
  step: StudentGuidedStepNumber;
  title: string;
  shortDesc: string;
}> {
  return [
    { step: 1, title: t('bot.step.s1t'), shortDesc: t('bot.step.s1d') },
    { step: 2, title: t('bot.step.s2t'), shortDesc: t('bot.step.s2d') },
    { step: 3, title: t('bot.step.s3t'), shortDesc: t('bot.step.s3d') },
    { step: 4, title: t('bot.step.s4t'), shortDesc: t('bot.step.s4d') },
    { step: 5, title: t('bot.step.s5t'), shortDesc: t('bot.step.s5d') },
  ];
}

function parseUncertaintyFromNote(note: string): number | null {
  const pmMatch = note.match(/±\s*([0-9]+(?:[.,][0-9]+)?)/);
  if (pmMatch) {
    const parsed = Number(pmMatch[1].replace(',', '.'));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  const dcnnMatch = note.match(/ĐCNN:\s*([0-9]+(?:[.,][0-9]+)?)/);
  if (dcnnMatch) {
    const parsed = Number(dcnnMatch[1].replace(',', '.'));
    return Number.isFinite(parsed) && parsed > 0 ? parsed / 2 : null;
  }
  return null;
}

const ErrorBarIndicator: React.FC<{
  value: number;
  uncertainty: number;
  unit: string;
  isDarkMode: boolean;
}> = ({ value, uncertainty, unit, isDarkMode }) => {
  const { lang, t } = useLanguage();
  if (!Number.isFinite(value) || !Number.isFinite(uncertainty) || uncertainty <= 0) return null;
  const relPct = value !== 0 ? Math.min(45, Math.max(8, (uncertainty / Math.abs(value)) * 100)) : 20;
  const halfBar = Math.min(24, Math.max(7, (relPct / 45) * 24));
  const x1 = 32 - halfBar;
  const x2 = 32 + halfBar;
  const decimals = uncertainty < 0.1 ? 2 : uncertainty < 1 ? 2 : 1;
  const minVal = formatLocalizedNumber(value - uncertainty, decimals, lang);
  const maxVal = formatLocalizedNumber(value + uncertainty, decimals, lang);

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-[5px] border font-mono text-[10.5px] font-bold shrink-0 ${
        isDarkMode
          ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-300'
          : 'bg-emerald-50 border-emerald-600/35 text-emerald-800'
      }`}
      title={t('bot.errBar', {
        min: minVal,
        max: maxVal,
        unit,
        unc: formatLocalizedNumber(uncertainty, decimals, lang),
      })}
    >
      <svg className="w-12 h-3.5 stroke-current stroke-[1.8]" viewBox="0 0 64 14" aria-hidden="true">
        <line x1={x1} y1="7" x2={x2} y2="7" />
        <line x1={x1} y1="3" x2={x1} y2="11" />
        <line x1={x2} y1="3" x2={x2} y2="11" />
        <circle cx="32" cy="7" r="2.3" className="fill-current" />
      </svg>
    </span>
  );
};

/**
 * P0-4 (audit 12/12/2026): trạng thái panel Archimedes từ số đo THẬT.
 * Thiếu một đầu vào (chưa móc/chưa nhúng/thiếu khối lượng thật ở
 * App.tsx liveArchimedesParams → null) thì đại lượng tương ứng là
 * null + isReady false — panel hiện "Chưa đo"/"Chưa tính", KHÔNG
 * fallback 0,65 N / 0,41 N / 24,5 ml như trước. F_A và GUM chỉ tính
 * khi có cả P lẫn F đo được. Hàm thuần để script verify gọi trực tiếp.
 */
export function archimedesPanelState(
  measuredForceAirN: number | null | undefined,
  measuredForceSubN: number | null | undefined,
  displacedVolumeMl: number | null | undefined,
): {
  pAir: number | null;
  fSub: number | null;
  fa: number | null;
  dispV: number | null;
  pReady: boolean;
  fReady: boolean;
  faReady: boolean;
  vReady: boolean;
} {
  const valid = (v: number | null | undefined): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? v : null;
  const pAir = valid(measuredForceAirN);
  const fSub = valid(measuredForceSubN);
  const dispV = valid(displacedVolumeMl);
  const fa = pAir !== null && fSub !== null ? Math.max(0, pAir - fSub) : null;
  return {
    pAir,
    fSub,
    fa,
    dispV,
    pReady: pAir !== null,
    fReady: fSub !== null,
    faReady: fa !== null,
    vReady: dispV !== null,
  };
}

export const StudentBottomPanelsRow: React.FC<StudentBottomPanelsRowProps> = ({
  measuredMassG,
  initialVolumeCm3,
  finalVolumeCm3,
  objectVolumeCm3,
  densityGCm3,
  isDarkMode = false,
  guidedStep = 1,
  onChangeGuidedStep,
  onQuickWeighSpecimen,
  onQuickSubmergeSpecimen,
  showDetailedGuides,
  onToggleDetailedGuides,
  activeExperiment,
  onAssembleOpticalBench,
  waterTemperatureC,
  isFlameLit = false,
  onQuickIgniteBurner,
  onQuickCoolWater,
  measuredForceAirN,
  measuredForceSubN,
  displacedVolumeMl,
  opticalDCm,
  opticalDPrimeCm,
  opticalFCm,
}) => {
  const { lang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<StudentBottomTabId>('results');
  const [unitSystem, setUnitSystem] = useState<MeasurementUnitSystem>('CGS');
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(true);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [localDetailedGuides, setLocalDetailedGuides] = useState<boolean>(false);

  const isThermal = activeExperiment?.experimentId === 'OL3D-EXP-THERMAL-BOIL-0001';
  const isOptics = activeExperiment?.experimentId === 'OL3D-EXP-OPTICS-LENS-0001';
  const isDisplacement = activeExperiment?.experimentId === 'OL3D-EXP-DISPLACEMENT-0001';
  const isDensity = !isOptics && !isDisplacement && !isThermal;

  const currentPracticeSteps = useMemo(() => {
    if (activeExperiment?.steps && activeExperiment.steps.length > 0) {
      return activeExperiment.steps.slice(0, 5).map((s, idx) => ({
        step: ((idx + 1) as StudentGuidedStepNumber),
        // Vòng 9 (2a): tiêu đề/bước song ngữ — strip cả "Bước N:" lẫn "Step N:".
        title: s.title[lang].replace(/^(Bước|Step)\s*\d+\s*:\s*/i, ''),
        shortDesc: s.instructionDetail[lang] || s.description[lang],
      }));
    }
    return getMobilePracticeSteps(t);
  }, [activeExperiment, t, lang]);

  const isDetailedMode =
    showDetailedGuides !== undefined ? showDetailedGuides : localDetailedGuides;


  const isSI = unitSystem === 'SI';
  const isMgL = unitSystem === 'MG_L';

  // Chuyển đổi đơn vị CGS (g, cm³, g/cm³) <-> MG_L (mg, L, g/L) <-> SI (kg, L hoặc m³, kg/m³)
  const formatMass = (massG: number | null): string => {
    if (massG === null) return t('bot.notMeasured');
    if (isMgL) return formatLocalizedNumber(massG * 1000, 0, lang);
    return isSI ? formatLocalizedNumber(massG / 1000, 4, lang) : formatLocalizedNumber(massG, 2, lang);
  };

  const formatVolume = (volCm3: number | null): string => {
    if (volCm3 === null) return t('bot.notMeasured');
    // Trong thực hành SI / MG_L: 1 cm³ = 1 mL = 0.001 L
    return isSI || isMgL ? formatLocalizedNumber(volCm3 / 1000, 4, lang) : formatLocalizedNumber(volCm3, 1, lang);
  };

  const formatDensity = (rhoGCm3: number | null): string => {
    if (rhoGCm3 === null) return t('bot.notCalculated');
    return isSI || isMgL ? formatLocalizedNumber(rhoGCm3 * 1000, 0, lang) : formatLocalizedNumber(rhoGCm3, 2, lang);
  };

  const massUnit = isMgL ? 'mg' : isSI ? 'kg' : 'g';
  const volUnit = isSI || isMgL ? 'L (dm³)' : 'cm³ (mL)';
  const densityUnit = isMgL ? 'g/L' : isSI ? 'kg/m³' : 'g/cm³';

  // Vòng 7 (E): lan truyền GUM gián tiếp ρ = m/V (JCGM 100:2008 §5.1.2) —
  // thay ước lượng cũ Δρ/ρ ≈ Δm/m + ΔV/V (dùng sai số dụng cụ 0,01 g /
  // 0,5 ml, không phải U95). U(V) gộp 2 lần đọc ống đong ≈ 1,41 ml;
  // U_m = ±0,03 g. Thiếu m/V → null (hiển thị "Cần đo m và V", không bịa số).
  // fullText: "2,70 ± 0,16 g/cm³ (k = 2)"; badgeText: "±0,16 g/cm³".
  const densityGum = (() => {
    if (
      measuredMassG === null ||
      objectVolumeCm3 === null ||
      objectVolumeCm3 <= 0 ||
      densityGCm3 === null
    ) {
      return null;
    }
    const gum = IsoGUMMetrologyEngine.propagateDensityUncertainty(
      measuredMassG,
      objectVolumeCm3,
    );
    if (!gum) return null;
    // Đổi đơn vị hiển thị giống formatDensity: CGS g/cm³, SI/MG_L ×1000.
    const scale = isSI || isMgL ? 1000 : 1;
    const unit = isMgL ? 'g/L' : isSI ? 'kg/m³' : 'g/cm³';
    const scaledLeastCount = gum.leastCount * scale;
    const q: QuantityValue = {
      value: densityGCm3 * scale,
      unit,
      uncertainty: gum.roundedU95 * scale,
      status: 'verified',
    };
    return {
      fullText: formatWithUncertainty(q, scaledLeastCount, lang),
      badgeText: `±${formatViNumber(
        gum.roundedU95 * scale,
        decimalsOfNumber(scaledLeastCount),
        lang,
      )} ${unit}`,
    };
  })();

  // Tên cũ giữ lại để khỏi đổi nhiều chỗ: chuỗi đầy đủ "ρ = … ± … (k = 2)".
  const combinedUncertaintyText = densityGum?.fullText ?? null;

  const rows = useMemo(() => {
    if (isThermal) {
      const currentT = waterTemperatureC ?? 25.0;
      const t0 = 25.0;
      const deltaT = Math.max(0, currentT - t0);
      const massKg = 0.10; // 100 mL water
      const cWater = 4184; // J/(kg·K)
      const qJoules = massKg * cWater * deltaT;
      const isBoiling = currentT >= 99.5;

      return [
        {
          id: 'thm-t',
          label: t('bot.row.thmT'),
          symbol: 'T',
          mathSymbol: 'T',
          value: formatLocalizedNumber(currentT, 1, lang),
          unit: '°C',
          leastCountNote: t('bot.row.thmTNote'),
          isReady: true,
          highlight: isBoiling,
          onClick: onQuickIgniteBurner,
          actionLabel: isFlameLit ? t('bot.row.thmExtinguish') : t('bot.row.thmIgnite'),
        },
        {
          id: 'thm-t0',
          label: t('bot.row.thmT0'),
          symbol: 'T₀',
          mathSymbol: 'T_0',
          value: '25.0',
          unit: '°C',
          leastCountNote: t('bot.row.thmT0Note'),
          isReady: true,
          onClick: onQuickCoolWater,
          actionLabel: t('bot.row.thmCool'),
        },
        {
          id: 'thm-dt',
          label: t('bot.row.thmDt'),
          symbol: 'ΔT',
          mathSymbol: '\\Delta T = T - T_0',
          value: formatLocalizedNumber(deltaT, 1, lang),
          unit: 'K (°C)',
          leastCountNote: isBoiling ? t('bot.row.thmDtBoiling') : t('bot.row.thmDtHeating'),
          isReady: deltaT > 0,
        },
        {
          id: 'thm-q',
          label: t('bot.row.thmQ'),
          symbol: 'Q',
          mathSymbol: 'Q = m \\cdot c \\cdot \\Delta T',
          value: formatLocalizedNumber(qJoules, 0, lang),
          unit: 'J',
          leastCountNote: t('bot.row.thmQNote'),
          isReady: qJoules > 0,
          highlight: true,
        },
        {
          id: 'thm-state',
          label: t('bot.row.thmState'),
          symbol: 'TT',
          mathSymbol: '\\text{State}',
          value: isBoiling ? t('bot.row.thmBoiling') : isFlameLit ? t('bot.row.thmHeating') : t('bot.row.thmEquilibrium'),
          unit: '',
          leastCountNote: isBoiling ? t('bot.row.thmStateBoiling') : isFlameLit ? t('bot.row.thmStateHeating') : t('bot.row.thmStateOff'),
          isReady: true,
        },
      ];
    }
    if (isOptics) {
      const d = opticalDCm ?? 20.0;
      const f = opticalFCm ?? 10.0;
      const dPrime = opticalDPrimeCm ?? (Math.abs(d - f) > 0.05 ? (f * d) / (d - f) : 999.9);
      const mag = Math.abs(dPrime / Math.max(0.1, d));
      return [
        {
          id: 'opt-d',
          label: t('bot.row.optD'),
          symbol: 'd',
          mathSymbol: 'd',
          value: formatLocalizedNumber(d, 1, lang),
          unit: 'cm',
          leastCountNote: t('bot.row.optDNote'),
          isReady: true,
          onClick: onAssembleOpticalBench,
          actionLabel: t('bot.row.optDAction'),
        },
        {
          id: 'opt-dp',
          label: t('bot.row.optDp'),
          symbol: "d'",
          mathSymbol: "d'",
          value: Math.abs(dPrime) > 300 ? '∞' : formatLocalizedNumber(dPrime, 1, lang),
          unit: 'cm',
          leastCountNote: dPrime > 0 ? t('bot.row.optDpReal') : t('bot.row.optDpVirtual'),
          isReady: true,
          onClick: onAssembleOpticalBench,
          actionLabel: t('bot.row.optDpAction'),
        },
        {
          id: 'opt-f',
          label: t('bot.row.optF'),
          symbol: 'f',
          mathSymbol: 'f = \\frac{d \\cdot d\'}{d + d\'}',
          value: formatLocalizedNumber(f, 1, lang),
          unit: 'cm',
          leastCountNote: f > 0 ? t('bot.row.optFConv') : t('bot.row.optFDiv'),
          isReady: true,
          highlight: true,
        },
        {
          id: 'opt-mag',
          label: t('bot.row.optMag'),
          symbol: '|k|',
          mathSymbol: '|k| = \\frac{|d\'|}{d}',
          value: Math.abs(dPrime) > 300 ? '∞' : formatLocalizedNumber(mag, 2, lang),
          unit: t('bot.row.optMagUnit'),
          leastCountNote: dPrime > 0 ? t('bot.row.optMagReal') : t('bot.row.optMagVirtual'),
          isReady: true,
        },
      ];
    }
    if (isDisplacement) {
      // P0-4: thiếu đo thật → "Chưa đo"/"Chưa tính" + isReady false,
      // không fallback cứng 0,65/0,41/24,5 (xem archimedesPanelState).
      const { pAir, fSub, fa, dispV, pReady, fReady, faReady, vReady } =
        archimedesPanelState(measuredForceAirN, measuredForceSubN, displacedVolumeMl);
      // Vòng 9 (4): F_A = P₁ − P₂ cùng lực kế DYN — sai số hệ thống triệt tiêu
      // (r_sys = +1) → ±0,08 N (thay vì ±0,18 N khi coi độc lập).
      // GUM chỉ khi có cả P lẫn F đo thật.
      const faGum =
        pAir !== null && fSub !== null
          ? IsoGUMMetrologyEngine.propagateArchimedesUncertainty(pAir, fSub)
          : null;
      return [
        {
          id: 'arch-p',
          label: t('bot.row.archP'),
          symbol: 'P',
          mathSymbol: 'P',
          value: pAir !== null ? formatLocalizedNumber(pAir, 2, lang) : t('bot.notMeasured'),
          unit: 'N',
          leastCountNote: t('bot.row.archPNote'),
          isReady: pReady,
        },
        {
          id: 'arch-f',
          label: t('bot.row.archF'),
          symbol: 'F',
          mathSymbol: 'F',
          value: fSub !== null ? formatLocalizedNumber(fSub, 2, lang) : t('bot.notMeasured'),
          unit: 'N',
          leastCountNote: t('bot.row.archFNote'),
          isReady: fReady,
        },
        {
          id: 'arch-fa',
          label: t('bot.row.archFa'),
          symbol: 'F_A',
          mathSymbol: 'F_A = P - F',
          value: fa !== null ? formatLocalizedNumber(fa, 2, lang) : t('bot.notCalculated'),
          unit: 'N',
          leastCountNote:
            pAir !== null && fSub !== null && fa !== null
              ? faGum
                ? t('bot.row.archFaNoteU', {
                    p: formatLocalizedNumber(pAir, 2, lang),
                    f: formatLocalizedNumber(fSub, 2, lang),
                    fa: formatLocalizedNumber(fa, 2, lang),
                    u: formatLocalizedNumber(faGum.roundedU95, 2, lang),
                  })
                : t('bot.row.archFaNote', { p: formatLocalizedNumber(pAir, 2, lang), f: formatLocalizedNumber(fSub, 2, lang), fa: formatLocalizedNumber(fa, 2, lang) })
              : t('bot.notCalculated'),
          isReady: faReady,
          highlight: true,
        },
        {
          id: 'arch-v',
          label: t('bot.row.archV'),
          symbol: 'V',
          mathSymbol: 'V',
          value: dispV !== null ? formatLocalizedNumber(dispV, 1, lang) : t('bot.notMeasured'),
          unit: 'mL',
          leastCountNote: t('bot.row.archVNote'),
          isReady: vReady,
        },
      ];
    }
    return [
      {
        id: 'mass',
        label: t('bot.row.mass'),
        symbol: 'm',
        mathSymbol: 'm',
        value: formatMass(measuredMassG),
        unit: massUnit,
        leastCountNote: t('bot.row.massNote', { v: isMgL ? '10 mg' : isSI ? `$formatLocalizedNumber(0.00001, 5, lang) kg` : `$formatLocalizedNumber(0.01, 2, lang) g` }),
        isReady: measuredMassG !== null,
        onClick: onQuickWeighSpecimen,
        actionLabel: t('bot.row.massAction'),
      },
      {
        id: 'v1',
        label: t('bot.row.v1'),
        symbol: 'V₁',
        mathSymbol: 'V_1',
        value: formatVolume(initialVolumeCm3),
        unit: volUnit,
        leastCountNote: t('bot.row.volNote', { v: isSI || isMgL ? `$formatLocalizedNumber(0.001, 3, lang) L` : `$formatLocalizedNumber(1, 1, lang) cm³` }),
        isReady: true,
      },
      {
        id: 'v2',
        label: t('bot.row.v2'),
        symbol: 'V₂',
        mathSymbol: 'V_2',
        value: formatVolume(finalVolumeCm3),
        unit: volUnit,
        leastCountNote: t('bot.row.volNote', { v: isSI || isMgL ? `$formatLocalizedNumber(0.001, 3, lang) L` : `$formatLocalizedNumber(1, 1, lang) cm³` }),
        isReady: finalVolumeCm3 !== null,
        onClick: onQuickSubmergeSpecimen,
        actionLabel: t('bot.row.v2Action'),
      },
      {
        id: 'v',
        label: t('bot.row.v'),
        symbol: 'V',
        mathSymbol: 'V = V_2 - V_1',
        value: formatVolume(objectVolumeCm3),
        unit: volUnit,
        leastCountNote: t('bot.row.vNote'),
        isReady: objectVolumeCm3 !== null,
        onClick: onQuickSubmergeSpecimen,
      },
      {
        id: 'rho',
        label: t('bot.row.rho'),
        symbol: 'ρ',
        mathSymbol: '\\rho = \\frac{m}{V}',
        value: formatDensity(densityGCm3),
        unit: densityUnit,
        leastCountNote: combinedUncertaintyText
          ? t('bot.row.gumErr', { text: combinedUncertaintyText })
          : t('bot.row.needMV'),
        isReady: densityGCm3 !== null,
        highlight: true,
      },
    ];
  }, [
    isThermal,
    isOptics,
    isDisplacement,
    waterTemperatureC,
    isFlameLit,
    onQuickIgniteBurner,
    onQuickCoolWater,
    opticalDCm,
    opticalDPrimeCm,
    opticalFCm,
    measuredForceAirN,
    measuredForceSubN,
    displacedVolumeMl,
    measuredMassG,
    initialVolumeCm3,
    finalVolumeCm3,
    objectVolumeCm3,
    densityGCm3,
    isMgL,
    isSI,
    massUnit,
    volUnit,
    densityUnit,
    combinedUncertaintyText,
    onQuickWeighSpecimen,
    onQuickSubmergeSpecimen,
    onAssembleOpticalBench,
  ]);

  const handleExportCSV = () => {
    const escapeCSV = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const headers = [t('bot.hdr.qty'), t('bot.hdr.sym'), t('bot.hdr.val'), t('bot.hdr.unit'), t('bot.hdr.dcnn')];
    const csvLines = [
      headers.map(escapeCSV).join(','),
      ...rows.map((r) =>
        [r.label, r.symbol, r.value, r.unit, r.leastCountNote].map(escapeCSV).join(','),
      ),
    ];
    // Thêm BOM UTF-8 (\uFEFF) để hiển thị đúng tiếng Việt và ký hiệu khoa học trên Excel
    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ket-qua-thi-nghiem-${unitSystem.toLowerCase()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label={t('bot.trayAria')}
      className={`border rounded-[12px] flex flex-col shrink-0 select-none transition-all overflow-hidden backdrop-blur-md ${
        isFullScreen
          ? 'fixed inset-2 sm:inset-4 z-50 h-auto shadow-2xl'
          : isDockCollapsed
            ? 'h-[38px]'
            : 'h-[148px] md:h-[140px]'
      } ${
        isDarkMode
          ? 'bg-[#0F1828]/95 border-[#263854]/85 text-slate-100 shadow-[0_4px_16px_rgba(0,0,0,0.28)]'
          : 'bg-[#F2F6FB]/95 border-[#C4D5E8] text-[#123059] shadow-[0_2px_10px_rgba(18,52,107,0.06)]'
      }`}
    >
      {/* Thanh tiêu đề Dock ưu tiên Ký hiệu + Công thức trực tiếp + Đơn vị rõ ràng */}
      <div
        className={`h-[38px] px-2 sm:px-3 flex items-center justify-between gap-1.5 border-b shrink-0 ${
          isDarkMode ? 'border-[#263854]/80 bg-[#0B1424]/75' : 'border-[#C4D5E8] bg-[#E8F0FA]/85'
        }`}
      >
        {/* Nhóm Tab chuyển đổi nội dung bằng Ký hiệu & Thông số trực tiếp */}
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar min-w-0">
          {/* Tab 1: Bảng số liệu */}
          <button data-hand-clickable="tray-tab-results"
            type="button"
            onClick={() => {
              setActiveTab('results');
              if (isDockCollapsed) setIsDockCollapsed(false);
            }}
            className={`px-2 sm:px-2.5 py-1 rounded-[8px] text-[13px] sm:text-[14px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'results' && !isDockCollapsed
                ? 'bg-[#1D63E8]/90 text-white shadow-xs'
                : isDarkMode
                  ? 'text-slate-200 hover:bg-white/10'
                  : 'text-[#123059] hover:bg-[#DCE8F8]'
            }`}
            title={t('bot.tab.resultsTitle')}
          >
            <Table2 className="w-4 h-4 shrink-0 text-[#38BDF8]" />
            <span className="font-mono font-extrabold">
              {isThermal
                ? (isDetailedMode ? t('bot.tab.thmDetailed') : 'T(°C) · ΔT · Q(J)')
                : isOptics
                ? (isDetailedMode ? t('bot.tab.optDetailed') : "d · d' · f (cm)")
                : isDisplacement
                ? (isDetailedMode ? t('bot.tab.archDetailed') : 'P · F · F_A (N)')
                : (isDetailedMode
                  ? t('bot.tab.densDetailed', { m: massUnit, v: isSI ? 'L' : 'cm³', d: densityUnit })
                  : `m(${massUnit}) · V(${isSI ? 'L' : 'cm³'})`)}
            </span>
            {isDensity && densityGCm3 !== null && (
              <span className="ml-0.5 font-mono text-[11.5px] sm:text-[12.5px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 tabular-nums">
                ρ={formatDensity(densityGCm3)} {densityUnit}
                {densityGum ? ` ${densityGum.badgeText}` : ''}
              </span>
            )}
            {isThermal && (
              <span className="ml-0.5 font-mono text-[11.5px] sm:text-[12.5px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 tabular-nums">
                T={formatLocalizedNumber(waterTemperatureC ?? 25.0, 1, lang)}°C
              </span>
            )}
          </button>

          {/* Tab 2: Hiển thị thẳng công thức */}
          <button data-hand-clickable="tray-tab-formula"
            type="button"
            onClick={() => {
              setActiveTab('formula');
              if (isDockCollapsed) setIsDockCollapsed(false);
            }}
            className={`px-2 sm:px-2.5 py-1 rounded-[8px] text-[13px] sm:text-[14px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'formula' && !isDockCollapsed
                ? 'bg-[#1D63E8]/90 text-white shadow-xs'
                : isDarkMode
                  ? 'text-slate-200 hover:bg-white/10'
                  : 'text-[#123059] hover:bg-[#DCE8F8]'
            }`}
            title={t('bot.tab.formulaTitle')}
          >
            <Calculator className="w-3.5 h-3.5 shrink-0 text-[#F59E0B]" />
            <span className="font-extrabold tracking-tight flex items-center gap-1">
              {isDetailedMode && <span>{t('bot.tab.formulaLabel')}</span>}
              {isThermal ? (
                <MathFormula math="Q = m \cdot c \cdot \Delta T" />
              ) : isOptics ? (
                <MathFormula math="\frac{1}{f} = \frac{1}{d} + \frac{1}{d'}" />
              ) : isDisplacement ? (
                <MathFormula math={isDetailedMode ? 'F_A = P - F = d\\cdot V' : 'F_A = P - F'} />
              ) : (
                <MathFormula math={`\\rho = \\frac{m}{V}\\text{ (${densityUnit})}`} />
              )}
            </span>
          </button>

          {/* Tab 3: Ký hiệu cách đo & ĐCNN */}
          <button data-hand-clickable="tray-tab-reading"
            type="button"
            onClick={() => {
              setActiveTab('reading-guide');
              if (isDockCollapsed) setIsDockCollapsed(false);
            }}
            className={`px-2 sm:px-2.5 py-1 rounded-[8px] text-[13px] sm:text-[14px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'reading-guide' && !isDockCollapsed
                ? 'bg-[#1D63E8]/90 text-white shadow-xs'
                : isDarkMode
                  ? 'text-slate-200 hover:bg-white/10'
                  : 'text-[#123059] hover:bg-[#DCE8F8]'
            }`}
            title={t('bot.tab.readingTitle')}
          >
            <Eye className="w-4 h-4 shrink-0 text-[#FF647C]" />
            <span className="font-mono font-extrabold">
              {isThermal
                ? (isDetailedMode ? t('bot.tab.readThmDetailed') : t('bot.tab.readThmShort'))
                : isOptics
                ? (isDetailedMode ? t('bot.tab.readOptDetailed') : t('bot.tab.readOptShort'))
                : isDisplacement
                ? (isDetailedMode ? t('bot.tab.readArchDetailed') : t('bot.tab.readArchShort'))
                : (isDetailedMode
                  ? t('bot.tab.readDensDetailed', {
                      a: isSI ? `${formatLocalizedNumber(0.00001, 5, lang)} kg` : `${formatLocalizedNumber(0.01, 2, lang)} g`,
                      b: isSI ? `${formatLocalizedNumber(0.001, 3, lang)} L` : '1 mL',
                    })
                  : `±${isSI ? `${formatLocalizedNumber(0.00001, 5, lang)} kg` : `${formatLocalizedNumber(0.01, 2, lang)} g`} · ±${isSI ? `${formatLocalizedNumber(0.001, 3, lang)} L` : '1 mL'}`)}
            </span>
          </button>

          {/* Tab 4: Ký hiệu Bước thực hành */}
          <button data-hand-clickable="tray-tab-steps"
            type="button"
            onClick={() => {
              setActiveTab('steps');
              if (isDockCollapsed) setIsDockCollapsed(false);
            }}
            className={`px-2 sm:px-2.5 py-1 rounded-[8px] text-[13px] sm:text-[14px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'steps' && !isDockCollapsed
                ? 'bg-[#1D63E8]/90 text-white shadow-xs'
                : isDarkMode
                  ? 'text-slate-200 hover:bg-white/10'
                  : 'text-[#123059] hover:bg-[#DCE8F8]'
            }`}
            title={t('bot.tab.stepsTitle')}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0 text-[#22C55E]" />
            <span className="font-mono font-extrabold">
              {isDetailedMode
                ? t('bot.tab.guideDetailed', { step: guidedStep, total: currentPracticeSteps.length })
                : t('bot.tab.guideShort', { step: guidedStep, total: currentPracticeSteps.length })}
            </span>
          </button>
        </div>

        {/* Cụm chuyển đổi đơn vị (Cho phép đổi đơn vị KLR ở bài 1, hoặc hiển thị hệ đo chuẩn ở bài khác) */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {isDensity ? (
            <div
              className={`flex items-center p-0.5 rounded-[8px] border font-mono text-[11.5px] sm:text-[12.5px] font-extrabold ${
                isDarkMode
                  ? 'bg-[#162234]/80 border-[#2E476B]'
                  : 'bg-white/90 border-[#C4D5E8]'
              }`}
              role="group"
              aria-label={t('bot.unitAria')}
            >
              <button data-hand-clickable="tray-unit-cgs"
                type="button"
                onClick={() => setUnitSystem('CGS')}
                className={`px-2 py-0.5 rounded-[6px] transition-colors cursor-pointer whitespace-nowrap ${
                  unitSystem === 'CGS'
                    ? 'bg-[#1D63E8] text-white font-black shadow-xs'
                    : isDarkMode
                      ? 'text-slate-300 hover:text-white'
                      : 'text-[#4B6280] hover:text-[#123059]'
                }`}
                title={t('bot.unitCgsTitle')}
              >
                <span>g/cm³</span>
              </button>
              <button data-hand-clickable="tray-unit-si"
                type="button"
                onClick={() => setUnitSystem('SI')}
                className={`px-2 py-0.5 rounded-[6px] transition-colors cursor-pointer whitespace-nowrap ${
                  unitSystem === 'SI'
                    ? 'bg-[#1D63E8] text-white font-black shadow-xs'
                    : isDarkMode
                      ? 'text-slate-300 hover:text-white'
                      : 'text-[#4B6280] hover:text-[#123059]'
                }`}
                title={t('bot.unitSiTitle')}
              >
                <span>kg/m³ (SI)</span>
              </button>
            </div>
          ) : (
            <div
              className={`px-2 py-0.5 rounded-[7px] border font-mono text-[11.5px] sm:text-[12px] font-extrabold whitespace-nowrap ${
                isDarkMode
                  ? 'bg-[#162234]/80 border-[#2E476B] text-cyan-300'
                  : 'bg-white/90 border-[#C4D5E8] text-[#1D63E8]'
              }`}
              title={t('bot.unitStdTitle')}
            >
              {isThermal ? t('bot.unitsThm') : isOptics ? t('bot.unitsOpt') : t('bot.unitsArch')}
            </div>
          )}

          {/* Nút Tua ngược thời gian ChronoCausal 5s */}
          <button data-hand-clickable="tray-rewind"
            type="button"
            onClick={() => {
              (typeof window !== 'undefined' && window.chronoCausalSandbox
                ? window.chronoCausalSandbox
                : chronoCausalSandbox).rewindSeconds(5);
            }}
            className={`h-7 px-2 rounded-[7px] text-[12px] font-extrabold flex items-center gap-1 border transition-colors cursor-pointer shrink-0 ${
              isDarkMode
                ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/45 text-amber-300 shadow-xs'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800 shadow-xs'
            }`}
            title={t('bot.rewindTitle')}
            aria-label={t('bot.rewindAria')}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{t('bot.rewind')}</span>
          </button>

          {/* Nút Xuất dữ liệu CSV */}
          <button data-hand-clickable="tray-export-csv"
            type="button"
            onClick={handleExportCSV}
            className={`h-7 px-2 rounded-[7px] text-[12px] font-extrabold flex items-center gap-1 border transition-colors cursor-pointer shrink-0 ${
              isDarkMode
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/50 text-emerald-300 shadow-xs'
                : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800 shadow-xs'
            }`}
            title={t('bot.exportTitle')}
            aria-label={t('bot.exportAria')}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{t('bot.export')}</span>
          </button>



          {/* Nút Phóng to toàn màn hình / Thu nhỏ lại */}
          <button data-hand-clickable="tray-fullscreen"
            type="button"
            onClick={() => {
              setIsFullScreen((prev) => {
                const next = !prev;
                if (next && isDockCollapsed) {
                  setIsDockCollapsed(false);
                }
                return next;
              });
            }}
            className={`h-7 px-2 rounded-[7px] text-[12px] font-extrabold flex items-center gap-1 border transition-colors cursor-pointer shrink-0 ${
              isFullScreen
                ? 'bg-[#1D63E8] border-[#38BDF8] text-white shadow-xs'
                : isDarkMode
                  ? 'bg-white/5 hover:bg-white/15 border-white/15 text-slate-200'
                  : 'bg-white hover:bg-[#DCE8F8] border-[#C4D5E8] text-[#123059]'
            }`}
            title={isFullScreen ? t('bot.fsMinTitle') : t('bot.fsMaxTitle')}
            aria-label={isFullScreen ? t('bot.fsMin') : t('bot.fsMax')}
          >
            {isFullScreen ? (
              <Minimize2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">{isFullScreen ? t('bot.fsMin') : t('bot.fsMax')}</span>
          </button>

          <button data-hand-clickable="tray-collapse"
            type="button"
            onClick={() => {
              if (isFullScreen) {
                setIsFullScreen(false);
              }
              setIsDockCollapsed((v) => !v);
            }}
            className="h-6.5 px-2 rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[11.5px] font-extrabold flex items-center gap-0.5 transition-colors cursor-pointer shadow-xs shrink-0"
            title={isDockCollapsed ? t('bot.dockOpen') : t('bot.dockHide')}
            aria-label={isDockCollapsed ? t('bot.dockOpen') : t('bot.dockHide')}
          >
            <span>{isDockCollapsed ? t('bot.dockOpenShort') : t('bot.dockHideShort')}</span>
            {isDockCollapsed ? (
              <ChevronUp className="w-3.5 h-3.5 text-white" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-white" />
            )}
          </button>
        </div>
      </div>

      {/* Nội dung của Tab đang chọn */}
      {!isDockCollapsed && (
        <div data-hand-scrollable="tray-student" className="flex-1 overflow-y-auto px-3.5 py-2 min-h-0">
          {/* TAB 1: KẾT QUẢ ĐO */}
          {activeTab === 'results' && (
            <div className="flex flex-col lg:flex-row items-stretch gap-2.5 sm:gap-3 h-full">
              <div className="flex-1 overflow-y-auto space-y-2">
                {/* Hàng nút Thao tác đo nhanh dành cho Mobile / Tablet (< 1280px) */}
                {isDensity ? (
                  <div className="flex xl:hidden items-center gap-2">
                    <button data-hand-clickable="tray-quick-weigh"
                      type="button"
                      onClick={onQuickWeighSpecimen}
                      className={`flex-1 py-1.5 px-2.5 rounded-[7px] text-[12.5px] sm:text-[13.5px] font-bold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                        measuredMassG !== null
                          ? isDarkMode
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-[#1D63E8] hover:bg-[#1552C7] text-white border-transparent'
                      }`}
                    >
                      <Scale className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {measuredMassG !== null
                          ? `m = ${formatMass(measuredMassG)} ${massUnit}`
                          : t('bot.quickWeigh')}
                      </span>
                    </button>

                    <button data-hand-clickable="tray-quick-submerge"
                      type="button"
                      onClick={onQuickSubmergeSpecimen}
                      className={`flex-1 py-1.5 px-2.5 rounded-[7px] text-[12.5px] sm:text-[13.5px] font-bold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                        finalVolumeCm3 !== null
                          ? isDarkMode
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : isDarkMode
                            ? 'bg-[#1A273D] hover:bg-[#243552] border-[#2E476B] text-slate-100'
                            : 'bg-white hover:bg-[#DCE8F8] border-[#C4D5E8] text-[#123059]'
                      }`}
                    >
                      <Droplets className="w-3.5 h-3.5 shrink-0 text-[#00BCEB]" />
                      <span className="truncate">
                        {finalVolumeCm3 !== null
                          ? `V = ${formatVolume(objectVolumeCm3)} ${volUnit}`
                          : t('bot.quickVolume')}
                      </span>
                    </button>
                  </div>
                ) : isThermal ? (
                  <div className="flex xl:hidden items-center gap-2">
                    <button data-hand-clickable="tray-quick-ignite"
                      type="button"
                      onClick={onQuickIgniteBurner}
                      className={`flex-1 py-1.5 px-2.5 rounded-[7px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        isFlameLit
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                      }`}
                    >
                      <span>{isFlameLit ? t('bot.quickExtinguish') : t('bot.quickIgnite')}</span>
                    </button>
                    <button data-hand-clickable="tray-quick-cool"
                      type="button"
                      onClick={onQuickCoolWater}
                      className="flex-1 py-1.5 px-2.5 rounded-[7px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
                    >
                      <span>{t('bot.quickCool')}</span>
                    </button>
                  </div>
                ) : isOptics ? (
                  <div className="flex xl:hidden items-center gap-2">
                    <button data-hand-clickable="guide-assemble-optical"
                      type="button"
                      onClick={onAssembleOpticalBench}
                      className="flex-1 py-1.5 px-2.5 rounded-[7px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer"
                    >
                      <span>{t('bot.quickAssemble')}</span>
                    </button>
                    <button data-hand-clickable="tray-quick-focus"
                      type="button"
                      onClick={() => onChangeGuidedStep?.(3)}
                      className="flex-1 py-1.5 px-2.5 rounded-[7px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 bg-[#1D63E8] hover:bg-[#1552C7] text-white cursor-pointer"
                    >
                      <span>{t('bot.quickFocus')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex xl:hidden items-center gap-2">
                    <button data-hand-clickable="tray-quick-measure"
                      type="button"
                      onClick={() => onChangeGuidedStep?.(2)}
                      className="flex-1 py-1.5 px-2.5 rounded-[7px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 bg-[#1D63E8] hover:bg-[#1552C7] text-white cursor-pointer"
                    >
                      <span>{t('bot.quickMeasureP')}</span>
                    </button>
                    <button data-hand-clickable="tray-quick-immerse"
                      type="button"
                      onClick={() => onChangeGuidedStep?.(3)}
                      className="flex-1 py-1.5 px-2.5 rounded-[7px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                    >
                      <span>{t('bot.quickImmerse')}</span>
                    </button>
                  </div>
                )}

                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr
                      className={`border-b text-[12.5px] sm:text-[13.5px] font-bold ${
                        isDarkMode
                          ? 'border-[#263854] text-slate-200 bg-[#1A273D]'
                          : 'border-[#C4D5E8] text-[#123059] bg-[#E6EEF8]'
                      }`}
                    >
                      <th className="py-1 px-2 sm:px-2.5 rounded-tl-[6px]">{t('bot.hdr.qty')}</th>
                      <th className="py-1 px-1.5 sm:px-2 text-center">{t('bot.hdr.sym')}</th>
                      <th className="py-1 px-2 sm:px-2.5 text-right">{t('bot.hdr.val')}</th>
                      <th className="py-1 px-2 sm:px-2.5 text-right">{t('bot.hdr.unit')}</th>
                      <th className="hidden md:table-cell py-1 px-2.5 text-right rounded-tr-[6px]">
                        {t('bot.hdr.dcnn')}
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y text-[13.5px] sm:text-[14.5px] ${
                      isDarkMode ? 'divide-[#1E2E48]' : 'divide-[#DCE8F8]'
                    }`}
                  >
                    {rows.map((r) => (
                      <tr
                        key={r.id}
                        onClick={r.onClick}
                        title={r.actionLabel}
                        className={`transition-colors ${
                          r.highlight
                            ? isDarkMode
                              ? 'bg-[#1D63E8]/20 font-bold'
                              : 'bg-[#DCE8F8]/85 font-bold'
                            : r.onClick
                              ? isDarkMode
                                ? 'hover:bg-[#1A273D] cursor-pointer'
                                : 'hover:bg-[#E6EEF8] cursor-pointer'
                              : ''
                        }`}
                      >
                        <td
                          className={`py-1 px-2 sm:px-2.5 font-semibold ${
                            isDarkMode ? 'text-slate-100' : 'text-[#123059]'
                          }`}
                        >
                          {r.label}
                        </td>
                        <td
                          className={`py-1 px-1.5 sm:px-2 text-center font-mono font-bold ${
                            isDarkMode ? 'text-[#00BCEB]' : 'text-[#1D63E8]'
                          }`}
                        >
                          <MathFormula math={r.mathSymbol || r.symbol} />
                        </td>
                        <td
                          className={`py-1 px-2 sm:px-2.5 text-right font-mono tabular-nums font-bold ${
                            r.isReady
                              ? r.highlight
                                ? isDarkMode
                                  ? 'text-[#00BCEB] text-[15px] sm:text-[16px]'
                                  : 'text-[#1D63E8] text-[15px] sm:text-[16px]'
                                : isDarkMode
                                  ? 'text-white'
                                  : 'text-[#123059]'
                              : isDarkMode
                                ? 'text-slate-400'
                                : 'text-[#4B6280]'
                          }`}
                        >
                          {r.value}
                        </td>
                        <td
                          className={`py-1 px-2 sm:px-2.5 text-right font-mono text-[12.5px] sm:text-[13.5px] font-semibold ${
                            isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                          }`}
                        >
                          {r.unit}
                        </td>
                        <td
                          className={`hidden md:table-cell py-1 px-2.5 text-right text-[13px] ${
                            isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                          }`}
                        >
                          <div className="inline-flex items-center justify-end gap-2">
                            <span>{r.leastCountNote}</span>
                            {r.isReady && (() => {
                              const numVal = Number(String(r.value).replace(',', '.'));
                              const unc = parseUncertaintyFromNote(r.leastCountNote);
                              if (!Number.isFinite(numVal) || unc === null) return null;
                              return (
                                <ErrorBarIndicator
                                  value={numVal}
                                  uncertainty={unc}
                                  unit={r.unit}
                                  isDarkMode={isDarkMode}
                                />
                              );
                            })()}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Thao tác đo nhanh rút gọn trên Desktop XL */}
              <div
                className={`hidden xl:flex w-[225px] rounded-[10px] border p-2.5 flex-col justify-between shrink-0 ${
                  isDarkMode
                    ? 'bg-[#162234] border-[#263854]'
                    : 'bg-[#E6EEF8]/70 border-[#C4D5E8]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[13px] font-extrabold">{t('bot.quickActions')}</span>
                  <button data-hand-clickable="tray-export-csv"
                    type="button"
                    onClick={handleExportCSV}
                    className={`px-2 py-0.5 rounded-[6px] text-[11.5px] font-bold flex items-center gap-1 border transition-colors cursor-pointer ${
                      isDarkMode
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/50 text-emerald-300'
                        : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                    }`}
                    title={t('bot.exportTableTitle')}
                  >
                    <Download className="w-3 h-3 shrink-0" />
                    <span>{t('bot.export')}</span>
                  </button>
                </div>
                <div className="space-y-1.5">
                  {isDensity ? (
                    <>
                      <button data-hand-clickable="tray-quick-weigh"
                        type="button"
                        onClick={onQuickWeighSpecimen}
                        className={`w-full py-1.5 px-2.5 rounded-[7px] text-[13.5px] font-bold flex items-center gap-2 border transition-colors cursor-pointer ${
                          measuredMassG !== null
                            ? isDarkMode
                              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-[#1D63E8] hover:bg-[#1552C7] text-white border-transparent'
                        }`}
                      >
                        <Scale className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          {measuredMassG !== null
                            ? `m = ${formatMass(measuredMassG)} ${massUnit}`
                            : t('bot.quickWeigh')}
                        </span>
                      </button>

                      <button data-hand-clickable="tray-quick-submerge"
                        type="button"
                        onClick={onQuickSubmergeSpecimen}
                        className={`w-full py-1.5 px-2.5 rounded-[7px] text-[13.5px] font-bold flex items-center gap-2 border transition-colors cursor-pointer ${
                          finalVolumeCm3 !== null
                            ? isDarkMode
                              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : isDarkMode
                              ? 'bg-[#1A273D] hover:bg-[#243552] border-[#2E476B] text-slate-100'
                              : 'bg-white hover:bg-[#DCE8F8] border-[#C4D5E8] text-[#123059]'
                        }`}
                      >
                        <Droplets className="w-4 h-4 shrink-0 text-[#00BCEB]" />
                        <span className="truncate">
                          {finalVolumeCm3 !== null
                            ? `V = ${formatVolume(objectVolumeCm3)} ${volUnit}`
                            : t('bot.quickVolume')}
                        </span>
                      </button>
                    </>
                  ) : isThermal ? (
                    <>
                      <button data-hand-clickable="tray-quick-ignite"
                        type="button"
                        onClick={onQuickIgniteBurner}
                        className={`w-full py-2 px-2.5 rounded-[7px] text-[13px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs ${
                          isFlameLit
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                        }`}
                      >
                        <span>{isFlameLit ? t('bot.quickExtinguish') : t('bot.quickIgnite')}</span>
                      </button>
                      <button data-hand-clickable="tray-quick-cool"
                        type="button"
                        onClick={onQuickCoolWater}
                        className="w-full py-1.5 px-2.5 rounded-[7px] text-[13px] font-bold flex items-center justify-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
                      >
                        <span>{t('bot.quickCool')}</span>
                      </button>
                    </>
                  ) : isOptics ? (
                    <>
                      <button data-hand-clickable="guide-assemble-optical"
                        type="button"
                        onClick={onAssembleOpticalBench}
                        className="w-full py-2 px-2.5 rounded-[7px] text-[13px] font-extrabold flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer shadow-xs"
                      >
                        <span>{t('bot.quickAssemble')}</span>
                      </button>
                      <button data-hand-clickable="tray-quick-focus"
                        type="button"
                        onClick={() => onChangeGuidedStep?.(3)}
                        className="w-full py-1.5 px-2.5 rounded-[7px] text-[13px] font-bold flex items-center justify-center gap-1.5 bg-[#1D63E8] hover:bg-[#1552C7] text-white cursor-pointer"
                      >
                        <span>{t('bot.quickFocus')}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button data-hand-clickable="tray-quick-measure"
                        type="button"
                        onClick={() => onChangeGuidedStep?.(2)}
                        className="w-full py-1.5 px-2.5 rounded-[7px] text-[13px] font-bold flex items-center justify-center gap-1.5 bg-[#1D63E8] hover:bg-[#1552C7] text-white cursor-pointer"
                      >
                        <span>{t('bot.quickMeasureP')}</span>
                      </button>
                      <button data-hand-clickable="tray-quick-immerse"
                        type="button"
                        onClick={() => onChangeGuidedStep?.(3)}
                        className="w-full py-1.5 px-2.5 rounded-[7px] text-[13px] font-bold flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                      >
                        <span>{t('bot.quickDip')}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CÔNG THỨC */}
          {activeTab === 'formula' && (
            <div className="flex flex-col sm:flex-row items-center gap-4 h-full py-1">
              {isThermal ? (
                <>
                  <div
                    className={`px-5 py-3 rounded-[10px] border flex flex-col items-center justify-center shrink-0 ${
                      isDarkMode
                        ? 'bg-[#1A273D] border-[#00BCEB]/50'
                        : 'bg-[#FAF3DD] border-[#E8B84B]'
                    }`}
                  >
                    <div className="text-xl font-bold font-mono tracking-wide">
                      <MathFormula displayMode math="Q = m \cdot c \cdot \Delta T \quad | \quad P_{\text{toa}} = \frac{Q}{\Delta t}" />
                    </div>
                    <span
                      className={`text-[12px] mt-1 font-semibold ${
                        isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                      }`}
                    >
                      {t('bot.f.thmSub')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 flex-1 w-full text-[13.5px]">
                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="m = 0{,}10\text{ kg}" className="text-[#3B82F6]" /> — {t('bot.f.thmMass')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.thmMassA')}<MathFormula math="100\text{ mL} = 0{,}10\text{ kg}" />{t('bot.f.thmMassB')}
                      </p>
                    </div>

                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="c = 4184\text{ J/(kg}\cdot\text{K)}" className="text-[#00BCEB]" /> — {t('bot.f.thmC')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.thmCDesc')}
                      </p>
                    </div>

                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="\Delta T = T_2 - T_1" className="text-emerald-400" /> — {t('bot.f.thmDt')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.thmDtA')}<MathFormula math="T_{\text{soi}} = 100{,}0^\circ\text{C}" />{t('bot.f.thmDtB')}
                      </p>
                    </div>
                  </div>
                </>
              ) : isOptics ? (
                <>
                  <div
                    className={`px-5 py-3 rounded-[10px] border flex flex-col items-center justify-center shrink-0 ${
                      isDarkMode
                        ? 'bg-[#1A273D] border-[#00BCEB]/50'
                        : 'bg-[#FAF3DD] border-[#E8B84B]'
                    }`}
                  >
                    <div className="text-xl font-bold font-mono tracking-wide">
                      <MathFormula displayMode math="f = \frac{d \cdot d'}{d + d'} \quad \text{hoac} \quad f = \frac{d + d'}{4}" />
                    </div>
                    <span
                      className={`text-[12px] mt-1 font-semibold ${
                        isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                      }`}
                    >
                      {t('bot.f.optSubA')}<MathFormula math="d = d' = 2f" />
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 flex-1 w-full text-[13.5px]">
                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="d" className="text-[#3B82F6]" /> — {t('bot.f.optD')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.optDDesc')}
                      </p>
                    </div>

                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="d'" className="text-[#00BCEB]" /> — {t('bot.f.optDp')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.optDpDesc')}
                      </p>
                    </div>

                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="f" className="text-emerald-400" /> — {t('bot.f.optF')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.optFA')}<MathFormula math="f > 0" />{t('bot.f.optFB')}
                      </p>
                    </div>
                  </div>
                </>
              ) : isDisplacement ? (
                <>
                  <div
                    className={`px-5 py-3 rounded-[10px] border flex flex-col items-center justify-center shrink-0 ${
                      isDarkMode
                        ? 'bg-[#1A273D] border-[#00BCEB]/50'
                        : 'bg-[#FAF3DD] border-[#E8B84B]'
                    }`}
                  >
                    <div className="text-xl font-bold font-mono tracking-wide">
                      <MathFormula displayMode math="F_A = P - F = d_{\text{long}} \cdot V" />
                    </div>
                    <span
                      className={`text-[12px] mt-1 font-semibold ${
                        isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                      }`}
                    >
                      {t('bot.f.archSub')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 flex-1 w-full text-[13.5px]">
                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="P" className="text-[#3B82F6]" /> — {t('bot.f.archP')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.archPDesc')}
                      </p>
                    </div>

                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="F" className="text-[#00BCEB]" /> — {t('bot.f.archF')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.archFDesc')}
                      </p>
                    </div>

                    <div className={`p-2.5 rounded-[9px] border ${isDarkMode ? 'bg-[#162234] border-[#263854]' : 'bg-white border-[#C4D5E8]'}`}>
                      <div className="font-extrabold text-[14.5px] flex items-center gap-1.5">
                        <MathFormula math="F_A" className="text-emerald-400" /> — {t('bot.f.archFa')}
                      </div>
                      <p className={`text-[12.5px] mt-1 ${isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'}`}>
                        {t('bot.f.archFaA')}<MathFormula math="F_A = P - F" />{t('bot.f.archFaB')}<MathFormula math="d \cdot V" />{t('bot.f.archFaC')}
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className={`px-6 py-3.5 rounded-[10px] border flex flex-col items-center justify-center shrink-0 ${
                      isDarkMode
                        ? 'bg-[#1A273D] border-[#00BCEB]/50'
                        : 'bg-[#FAF3DD] border-[#E8B84B]'
                    }`}
                  >
                    <div className="text-2xl font-extrabold font-mono tracking-wide">
                      <MathFormula displayMode math="\rho = \frac{m}{V}" />
                    </div>
                    <span
                      className={`text-[12.5px] mt-1 font-semibold ${
                        isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                      }`}
                    >
                      <MathFormula math="V = V_2 - V_1" /> {t('bot.f.densSub')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 flex-1 w-full text-[14.5px]">
                    <div
                      className={`p-2.5 rounded-[9px] border ${
                        isDarkMode
                          ? 'bg-[#162234] border-[#263854]'
                          : 'bg-white border-[#C4D5E8]'
                      }`}
                    >
                      <div className="font-extrabold text-[15.5px] flex items-center gap-1.5">
                        <MathFormula math="m" className="text-[#3B82F6]" /> — {t('bot.f.massLabel', { unit: massUnit })}
                      </div>
                      <p
                        className={`text-[13px] mt-1 ${
                          isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                        }`}
                      >
                        {t('bot.f.massA')}<strong>{t('bot.f.tare')}</strong>{t('bot.f.massB')}
                      </p>
                    </div>

                    <div
                      className={`p-2.5 rounded-[9px] border ${
                        isDarkMode
                          ? 'bg-[#162234] border-[#263854]'
                          : 'bg-white border-[#C4D5E8]'
                      }`}
                    >
                      <div className="font-extrabold text-[15.5px] flex items-center gap-1.5">
                        <MathFormula math="V" className="text-[#00BCEB]" /> — {t('bot.f.volLabel', { unit: volUnit })}
                      </div>
                      <p
                        className={`text-[13px] mt-1 ${
                          isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                        }`}
                      >
                        {t('bot.f.volDesc')}
                      </p>
                    </div>

                    <div
                      className={`p-2.5 rounded-[9px] border ${
                        isDarkMode
                          ? 'bg-[#162234] border-[#263854]'
                          : 'bg-white border-[#C4D5E8]'
                      }`}
                    >
                      <div className="font-extrabold text-[15.5px] flex items-center gap-1.5">
                        <MathFormula math="\rho" className="text-emerald-400" /> — {t('bot.f.rhoLabel', { unit: densityUnit })}
                      </div>
                      <p
                        className={`text-[13px] mt-1 ${
                          isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                        }`}
                      >
                        {t('bot.f.rhoA')}<MathFormula math="1\text{ g/cm}^3 = 1000\text{ kg/m}^3" />{t('bot.f.rhoB')}
                      </p>
                      {densityGum && (
                        <p
                          className={`text-[13px] mt-1 font-semibold ${
                            isDarkMode ? 'text-emerald-300' : 'text-[#047857]'
                          }`}
                        >
                          {t('bot.f.gumNote', { text: densityGum.fullText })}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: CÁCH ĐỌC & ĐCNN */}
          {activeTab === 'reading-guide' && (
            <div className="flex items-center gap-4 h-full py-1">
              {isThermal ? (
                <div className="space-y-2 text-[14.5px] flex-1">
                  <div className="font-extrabold text-[16px] text-amber-300">
                    {t('bot.guide.thmTitle')}
                  </div>
                  <p className={isDarkMode ? 'text-slate-200 leading-relaxed' : 'text-[#4B6280] leading-relaxed'}>
                    • <strong>{t('bot.guide.thmDepth')}</strong> {t('bot.guide.thmDepthA')}<em>{t('bot.guide.thmDepthEm')}</em>{t('bot.guide.thmDepthB')}
                  </p>
                  <p className={isDarkMode ? 'text-slate-200 leading-relaxed' : 'text-[#4B6280] leading-relaxed'}>
                    • <strong>{t('bot.guide.thmRead')}</strong> {t('bot.guide.thmReadBody')}
                  </p>
                </div>
              ) : isOptics ? (
                <div className="space-y-2 text-[14.5px] flex-1">
                  <div className="font-extrabold text-[16px] text-cyan-300">
                    {t('bot.guide.optTitle')}
                  </div>
                  <p className={isDarkMode ? 'text-slate-200 leading-relaxed' : 'text-[#4B6280] leading-relaxed'}>
                    • <strong>{t('bot.guide.optRead')}</strong> {t('bot.guide.optReadA')}<MathFormula math="d = |x_{\text{kinh}} - x_{\text{vat}}|" />{t('bot.guide.optReadB')}
                  </p>
                  <p className={isDarkMode ? 'text-slate-200 leading-relaxed' : 'text-[#4B6280] leading-relaxed'}>
                    • <strong>{t('bot.guide.optSharp')}</strong> {t('bot.guide.optSharpBody')}
                  </p>
                </div>
              ) : (
                <>
                  <div
                    className={`w-[110px] h-[120px] rounded-[10px] border flex items-center justify-center shrink-0 p-1 ${
                      isDarkMode
                        ? 'bg-[#1A273D] border-[#2E476B]'
                        : 'bg-[#E6EEF8] border-[#C4D5E8]'
                    }`}
                  >
                    <svg
                      viewBox="0 0 120 130"
                      className="w-full h-full"
                      aria-label={t('bot.guide.meniscusAria')}
                    >
                      <rect
                        x="22"
                        y="14"
                        width="44"
                        height="102"
                        fill="rgba(224,242,254,0.38)"
                        stroke="#0284C7"
                        strokeWidth="2"
                        rx="2"
                      />
                      <path
                        d="M23 56 Q44 68 65 56 V115 H23 Z"
                        fill="rgba(56,189,248,0.58)"
                      />
                      <path
                        d="M23 56 Q44 68 65 56"
                        fill="none"
                        stroke="#0284C7"
                        strokeWidth="2.5"
                      />
                      {[28, 40, 52, 62, 74, 86, 98].map((y, idx) => (
                        <line
                          key={y}
                          x1="23"
                          y1={y}
                          x2={idx % 2 === 1 ? '38' : '32'}
                          y2={y}
                          stroke="#0B3A7D"
                          strokeWidth={idx % 2 === 1 ? '1.8' : '1.2'}
                        />
                      ))}
                      <line
                        x1="36"
                        y1="62"
                        x2="92"
                        y2="62"
                        stroke="#22C55E"
                        strokeWidth="2"
                        strokeDasharray="3 2"
                      />
                      <circle cx="44" cy="62" r="3" fill="#22C55E" />
                      <path
                        d="M94 62 Q103 55 112 62 Q103 69 94 62 Z"
                        fill="#FFFFFF"
                        stroke="#12346B"
                        strokeWidth="1.8"
                      />
                      <circle cx="103" cy="62" r="2.8" fill="#1E6BFF" />
                      <text
                        x="72"
                        y="54"
                        fill="#22C55E"
                        fontSize="11"
                        fontWeight="bold"
                        fontFamily="sans-serif"
                      >
                        {t('bot.guide.meniscusOk')}
                      </text>
                    </svg>
                  </div>

                  <div className="space-y-1.5 text-[14.5px]">
                    <div className="font-extrabold text-[16px]">
                      {t('bot.guide.meniscusTitle')}
                    </div>
                    <p
                      className={
                        isDarkMode ? 'text-slate-200 leading-relaxed' : 'text-[#4B6280] leading-relaxed'
                      }
                    >
                      • <strong>{t('bot.guide.meniscusRead')}</strong> {t('bot.guide.meniscusA')}<strong>{t('bot.guide.meniscusEm')}</strong>{t('bot.guide.meniscusB')}
                    </p>
                    <p
                      className={
                        isDarkMode ? 'text-slate-200 leading-relaxed' : 'text-[#4B6280] leading-relaxed'
                      }
                    >
                      • <strong>{t('bot.guide.meniscusDcnn')}</strong> {t('bot.guide.meniscusDcnnBody')}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: HƯỚNG DẪN BƯỚC THỰC HÀNH */}
          {activeTab === 'steps' && (
            <div className="flex flex-col gap-2 py-0.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {currentPracticeSteps.map((item) => {
                  const isCurrent = guidedStep === item.step;
                  const isCompleted = guidedStep > item.step;
                  return (
                    <button data-hand-clickable="step-jump"
                      key={item.step}
                      type="button"
                      onClick={() => onChangeGuidedStep?.(item.step)}
                      className={`p-2.5 rounded-[9px] border text-left transition-all flex items-start gap-2 cursor-pointer ${
                        isCurrent
                          ? isDarkMode
                            ? 'bg-[#1D63E8]/25 border-[#00BCEB] shadow-xs'
                            : 'bg-[#DCE8F8] border-[#1D63E8] shadow-xs'
                          : isCompleted
                            ? isDarkMode
                              ? 'bg-[#1A273D] border-[#263854]'
                              : 'bg-[#E6EEF8] border-[#C4D5E8]'
                            : isDarkMode
                              ? 'bg-[#162234] border-[#22324D]'
                              : 'bg-white border-[#D0DFEE]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[12.5px] font-extrabold shrink-0 mt-0.5 ${
                          isCurrent
                            ? 'bg-[#1D63E8] text-white'
                            : isCompleted
                              ? 'bg-[#22C55E] text-white'
                              : isDarkMode
                                ? 'bg-[#243552] text-slate-300'
                                : 'bg-[#DCE8F8] text-[#123059]'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        ) : (
                          item.step
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-bold leading-snug">
                          {item.step}. <RichMathText text={item.title} />
                        </div>
                        <div
                          className={`text-[12px] leading-snug mt-0.5 ${
                            isDarkMode ? 'text-slate-300' : 'text-[#4B6280]'
                          }`}
                        >
                          <RichMathText text={item.shortDesc} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {onChangeGuidedStep && (
                <div className="flex items-center justify-between pt-1">
                  <button data-hand-clickable="step-prev"
                    type="button"
                    onClick={() =>
                      onChangeGuidedStep(
                        Math.max(1, guidedStep - 1) as StudentGuidedStepNumber,
                      )
                    }
                    disabled={guidedStep <= 1}
                    className={`px-3 py-1.5 rounded-[8px] border text-[13px] font-extrabold flex items-center gap-1.5 transition-colors ${
                      guidedStep <= 1
                        ? 'opacity-30 cursor-not-allowed bg-slate-800 text-slate-500 border-slate-700'
                        : 'bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-white border-sky-500/40 cursor-pointer'
                    }`}
                    title={t('bot.nav.prevTitle')}
                  >
                    <RotateCcw className="w-3.5 h-3.5 stroke-[2.4]" />
                    <span>{t('bot.nav.prev')}</span>
                  </button>

                  <button data-hand-clickable="step-next"
                    type="button"
                    onClick={() =>
                      onChangeGuidedStep(
                        (guidedStep < currentPracticeSteps.length
                          ? guidedStep + 1
                          : 1) as StudentGuidedStepNumber,
                      )
                    }
                    className="px-3.5 py-1.5 rounded-[8px] bg-[#1D63E8] hover:bg-[#1552C7] text-white text-[13px] font-extrabold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                    title={guidedStep < currentPracticeSteps.length ? t('bot.nav.nextTitle', { step: guidedStep + 1 }) : t('bot.nav.restartTitle')}
                  >
                    <span>
                      {guidedStep < currentPracticeSteps.length
                        ? t('bot.nav.next', { step: guidedStep + 1 })
                        : t('bot.nav.restart')}
                    </span>
                    <RotateCw className="w-3.5 h-3.5 stroke-[2.4]" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

