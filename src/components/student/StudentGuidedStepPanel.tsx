import React, { useState } from 'react';
import {
  AssetDefinition,
  ExperimentDefinition,
  SceneInstance,
} from '../../domain/types';
import {
  BookOpen,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { RichMathText } from '../common/MathFormula';
// Vòng 9 (3): skeleton + banner lỗi lần sơn đầu (file thuần, không KaTeX).
import { CatalogMetaErrorBanner, ExperimentStepsSkeleton, LibraryLoadWarningBanner } from './ExperimentMetaStates';
import { useLanguage } from '../../i18n/LanguageContext';

export type StudentGuidedStepNumber = 1 | 2 | 3 | 4 | 5;

interface StudentGuidedStepPanelProps {
  experiments: ExperimentDefinition[];
  activeExperiment: ExperimentDefinition;
  /** Vòng 9 (3): trạng thái tải catalogMeta — skeleton / lỗi / rỗng. */
  catalogMetaReady?: boolean;
  catalogMetaError?: boolean;
  onRetryCatalogMeta?: () => void;
  /** Vòng 44 (PHM): lỗi nạp thư viện dụng cụ ở lần nạp gần nhất — hiện banner cảnh báo. */
  libraryLoadFailures?: Array<{ kind: 'index' | 'module'; assetId?: string; status?: number }>;
  guidedStep: StudentGuidedStepNumber;
  selectedAsset: AssetDefinition | null;
  selectedInstance: SceneInstance | null;
  sceneInstances: SceneInstance[];
  assetsMap: Map<string, AssetDefinition>;
  isExploreOnlyMode?: boolean;
  isDarkMode?: boolean;
  isCollapsed?: boolean;
  onShowGuide?: () => void;
  onHideGuide?: () => void;
  onSelectExperiment: (experimentId: string) => void;
  onChangeGuidedStep: (step: StudentGuidedStepNumber) => void;
  onSelectAssetById: (assetId: string) => void;
  onAddAssetToTable: (assetId: string) => void;
  onPlaceAllRequiredForExperiment: () => void;
  onUpdateInstanceState: (
    instanceId: string,
    patch: Partial<SceneInstance['instanceState']>,
  ) => void;
  onDeleteInstance: (instanceId: string) => void;
  onResetLabTable: () => void;
  onOpenAssetDetailModal: (asset: AssetDefinition) => void;
  onSwitchFromExploreToLab: () => void;
  onOpenVideoGuide?: () => void;
}

// 5 bước thực hành đo KLR: tiêu đề/mô tả dùng chung key bot.step.* (vi giữ
// nguyên từng chữ); riêng mô tả bước 5 dùng key guide.s5d.

export const StudentGuidedStepPanel: React.FC<
  StudentGuidedStepPanelProps & {
    onAssembleOpticalBench?: () => void;
  }
> = ({
  experiments,
  activeExperiment,
  catalogMetaReady = true,
  catalogMetaError = false,
  onRetryCatalogMeta,
  libraryLoadFailures = [],
  guidedStep,
  isDarkMode = false,
  isCollapsed = false,
  onShowGuide,
  onHideGuide,
  onSelectExperiment,
  onChangeGuidedStep,
  onPlaceAllRequiredForExperiment,
  onAssembleOpticalBench,
}) => {
  const { t, lang } = useLanguage();
  // Vòng 19 (§6.7): mobile (< 1024 px) thành bottom sheet 3 nấc — mặc định
  // 45% viewport, bấm tay cầm để mở 85% hoặc thu thành thanh 48 px; phòng
  // thí nghiệm luôn còn thấy phía trên. Desktop giữ panel phải 305 px.
  const [sheetSnap, setSheetSnap] = useState<'peek' | 'half' | 'full'>('half');
  const cycleSheetSnap = () => {
    setSheetSnap((prev) => (prev === 'half' ? 'full' : prev === 'full' ? 'peek' : 'half'));
  };
  const sheetSnapLabel =
    sheetSnap === 'peek'
      ? t('layout.sheetHalf')
      : sheetSnap === 'half'
        ? t('layout.sheetFull')
        : t('layout.sheetPeek');
  const fivePracticeSteps: Array<{
    step: StudentGuidedStepNumber;
    title: string;
    shortDesc: string;
  }> = [
    { step: 1, title: t('bot.step.s1t'), shortDesc: t('bot.step.s1d') },
    { step: 2, title: t('bot.step.s2t'), shortDesc: t('bot.step.s2d') },
    { step: 3, title: t('bot.step.s3t'), shortDesc: t('bot.step.s3d') },
    { step: 4, title: t('bot.step.s4t'), shortDesc: t('bot.step.s4d') },
    { step: 5, title: t('bot.step.s5t'), shortDesc: t('gstep.s5d') },
  ];
  if (isCollapsed) {
    return (
      <aside
        className="absolute right-1.5 top-11 z-20 flex items-center select-none"
        aria-label={t('gstep.openAria')}
      >
        <button
          type="button"
          data-hand-clickable="guide-show"
          onClick={onShowGuide}
          className={`h-8 px-2 rounded-l-[9px] rounded-r-[6px] border-[1.5px] flex items-center gap-1 shadow-md transition-all cursor-pointer backdrop-blur-md ${
            isDarkMode
              ? 'bg-[#071326]/90 hover:bg-[#4D8DFF] border-[#41D9F5]/75 text-[#E8F2FF]'
              : 'bg-white/85 hover:bg-[#1D63E8] hover:text-white border-[#88ADD8] text-[#051630]'
          }`}
          title={t('gstep.showTitle')}
          aria-label={t('gstep.showTitle')}
        >
          <ChevronLeft className="w-4 h-4 stroke-[2.8] shrink-0" />
          <BookOpen className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
        </button>
      </aside>
    );
  }

  const isOpticsLensExp =
    activeExperiment.experimentId === 'OL3D-EXP-OPTICS-LENS-0001';
  const isDensityExp =
    activeExperiment.experimentId === 'OL3D-EXP-DENSITY-SOLID-0001' ||
    activeExperiment.experimentId === 'OL3D-EXP-DENSITY-0001';

  const displaySteps: Array<{
    step: StudentGuidedStepNumber;
    title: string;
    shortDesc: string;
  }> = isDensityExp
    ? fivePracticeSteps
    : activeExperiment.steps.slice(0, 5).map((s, idx) => ({
        step: ((idx + 1) as StudentGuidedStepNumber) || 1,
        // Vòng 9 (2a): tiêu đề/bước song ngữ — strip cả "Bước N:" lẫn "Step N:".
        title: s.title[lang].replace(/^(Bước|Step)\s*\d+\s*:\s*/i, ''),
        shortDesc: s.instructionDetail[lang] || s.description[lang],
      }));

  // Vòng 9 (3): phân biệt 3 trạng thái — chưa tải xong (skeleton), tải lỗi
  // (banner + nút thử lại), tải xong nhưng thật sự không có bài (thông báo rỗng).
  // FALLBACK_EXPERIMENT chỉ là fallback dữ liệu, không phải trạng thái UI.
  const metaState: 'loading' | 'error' | 'empty' | 'ready' = !catalogMetaReady
    ? catalogMetaError
      ? 'error'
      : 'loading'
    : experiments.length === 0
      ? 'empty'
      : 'ready';

  return (
    <aside
      className={`fixed inset-x-2 bottom-2 z-40 lg:static lg:inset-auto lg:w-[305px] lg:z-20 ${
        sheetSnap === 'peek' ? 'h-12' : sheetSnap === 'full' ? 'h-[85dvh]' : 'h-[45dvh]'
      } border-[1.5px] rounded-[12px] p-3.5 sm:p-4 flex flex-col justify-between lg:h-full shrink-0 select-none transition-colors safe-bottom backdrop-blur-2xl ${
        isDarkMode
          ? 'bg-[#071326]/92 lg:bg-[#071326] border-[#41D9F5]/35 text-[#E8F2FF] shadow-[0_16px_42px_rgba(3,8,20,0.72)] lg:shadow-[0_6px_22px_rgba(3,8,20,0.45)]'
          : 'bg-white/85 lg:bg-[#EBF2FA] border-white/90 lg:border-[#9BBBE0] text-[#051630] shadow-[0_16px_42px_rgba(9,30,58,0.28)] lg:shadow-[0_2px_10px_rgba(18,52,107,0.08)]'
      }`}
    >
      {/* Vòng 19 (§6.7): tay cầm bottom sheet (chỉ mobile) — bấm để đổi nấc
          45% → 85% → thanh 48 px → 45%. */}
      <button data-hand-clickable="guide-sheet-snap"
        type="button"
        onClick={cycleSheetSnap}
        aria-label={sheetSnapLabel}
        title={sheetSnapLabel}
        className="lg:hidden shrink-0 -mt-1 mb-1 flex items-center justify-center py-1 cursor-pointer"
      >
        <span className="w-10 h-1.5 rounded-full bg-slate-400/70" />
      </button>
      <div className={`flex-col min-h-0 flex-1 ${sheetSnap === 'peek' ? 'max-lg:hidden' : 'flex'}`}>
        {/* Header: Biểu tượng quyển sách xanh ngọc + Tiêu đề “Hướng dẫn” + Nút thu gọn */}
        <div
          className={`flex items-center justify-between gap-2 pb-2.5 border-b shrink-0 ${
            isDarkMode ? 'border-[#41D9F5]/25' : 'border-[#88ADD8]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-[#10B981]/15 border border-[#10B981]/60 flex items-center justify-center text-[#059669] shrink-0">
              <BookOpen className="w-5 h-5 stroke-[2.4]" />
            </div>
            <h2
              className={`text-[15px] font-extrabold leading-tight whitespace-nowrap ${
                isDarkMode ? 'text-[#E8F2FF]' : 'text-[#051630]'
              }`}
            >
              {t('gstep.title')}
            </h2>
          </div>

          {onHideGuide && (
            <button
              type="button"
              data-hand-clickable="guide-hide"
              onClick={onHideGuide}
              className="h-7 px-2 rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[12px] font-extrabold flex items-center gap-0.5 transition-colors shrink-0 cursor-pointer shadow-xs"
              title={t('gstep.hideTitle')}
              aria-label={t('gstep.hideTitle')}
            >
              <span>{t('side.hide')}</span>
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.6] text-white shrink-0" />
            </button>
          )}
        </div>

        {/* Vòng 44 (PHM): cảnh báo nạp thư viện lỗi — hiện trên mọi trạng thái meta. */}
        {libraryLoadFailures.length > 0 && (
          <LibraryLoadWarningBanner failures={libraryLoadFailures} isDarkMode={isDarkMode} />
        )}

        {/* Vòng 9 (3): skeleton / lỗi / rỗng thay cho select + bước + nút đáy. */}
        {metaState === 'loading' ? (
          <ExperimentStepsSkeleton isDarkMode={isDarkMode} />
        ) : metaState === 'error' ? (
          <CatalogMetaErrorBanner isDarkMode={isDarkMode} onRetry={onRetryCatalogMeta} />
        ) : metaState === 'empty' ? (
          <div role="status" className={`py-2.5 text-[13.5px] font-bold leading-snug ${isDarkMode ? 'text-[#A8BCD5]' : 'text-[#152E4D]'}`}>
            {t('gstep.empty')}
          </div>
        ) : (
          <>
        {/* Chọn Bài thực hành */}
        <div className="py-2.5 shrink-0 space-y-1.5">
          <label
            htmlFor="student-experiment-select"
            className={`block text-[12px] font-extrabold uppercase tracking-wider ${
              isDarkMode ? 'text-[#41D9F5]' : 'text-[#1E3A5F]'
            }`}
          >
            {t('gstep.selectLabel')}
          </label>
          <select
            id="student-experiment-select"
            value={activeExperiment.experimentId}
            onChange={(e) => onSelectExperiment(e.target.value)}
            className={`w-full rounded-[8px] border-[1.5px] px-2.5 py-1.5 text-[13.5px] font-extrabold cursor-pointer focus:outline-none ${
              isDarkMode
                ? 'bg-[#050B18] border-[#41D9F5]/50 text-[#E8F2FF] focus:border-[#41D9F5]'
                : 'bg-white border-[#1D63E8] text-[#051630]'
            }`}
          >
            {experiments.map((exp) => (
              <option key={exp.experimentId} value={exp.experimentId}>
                {exp.title[lang]}
              </option>
            ))}
          </select>

          {isOpticsLensExp ? (
            <button data-hand-clickable="guide-assemble-optical"
              type="button"
              onClick={onAssembleOpticalBench}
              className="w-full py-2 px-3 rounded-[8px] bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-[13px] flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <span>{t('gstep.assembleLens')}</span>
            </button>
          ) : (
            <button data-hand-clickable="guide-place-all"
              type="button"
              onClick={onPlaceAllRequiredForExperiment}
              className={`w-full py-1.5 px-2.5 rounded-[8px] border text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                isDarkMode
                  ? 'bg-[#10223D] hover:bg-[#19335A] border-[#41D9F5]/50 text-[#41D9F5]'
                  : 'bg-[#E2ECF8] hover:bg-[#CFE2FA] border-[#1D63E8]/60 text-[#051630]'
              }`}
            >
              <span>{t('gstep.placeAll')}</span>
            </button>
          )}
        </div>

        {/* Các bước thực hành trình bày dạng quỹ đạo đứng */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-0">
          {displaySteps.map((item) => {
            const isCurrent = guidedStep === item.step;
            const isCompleted = guidedStep > item.step;

            return (
              <button
                key={item.step}
                type="button"
                data-hand-clickable="step-jump"
                onClick={() => onChangeGuidedStep(item.step)}
                className={`w-full p-2.5 rounded-[10px] text-left transition-all flex items-start gap-2.5 border-[1.5px] cursor-pointer ${
                  isCurrent
                    ? isDarkMode
                      ? 'bg-[#4D8DFF]/25 border-[#41D9F5] shadow-[0_0_16px_rgba(65,217,245,0.22)]'
                      : 'bg-[#CFE2FA] border-[#1D63E8] shadow-xs'
                    : isCompleted
                      ? isDarkMode
                        ? 'bg-[#10223D]/85 border-[#48D6A0]/50 hover:border-[#48D6A0]'
                        : 'bg-[#E2ECF8] border-[#88ADD8] hover:bg-[#CFE2FA]/80'
                      : isDarkMode
                        ? 'bg-[#050B18]/75 border-[#41D9F5]/20 hover:bg-[#10223D]/70 hover:border-[#41D9F5]/45'
                        : 'bg-white border-[#9BBBE0] hover:bg-[#E2ECF8]'
                }`}
              >
                <span
                  className={`w-6.5 h-6.5 rounded-full flex items-center justify-center text-[13.5px] font-extrabold shrink-0 mt-0.5 ${
                    isCurrent
                      ? isDarkMode
                        ? 'bg-[#41D9F5] text-[#050B18] shadow-[0_0_10px_rgba(65,217,245,0.6)]'
                        : 'bg-[#1D63E8] text-white'
                      : isCompleted
                        ? 'bg-[#16A34A] text-white'
                        : isDarkMode
                          ? 'bg-[#10223D] text-[#A8BCD5] border border-[#41D9F5]/30'
                          : 'bg-[#CFE2FA] text-[#051630]'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4 stroke-[3]" />
                  ) : (
                    item.step
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div
                    className={`text-[14.5px] font-extrabold leading-snug ${
                      isDarkMode ? 'text-[#E8F2FF]' : 'text-[#051630]'
                    }`}
                  >
                    {item.step}. <RichMathText text={item.title} />
                  </div>
                  <p
                    className={`text-[13px] font-bold leading-snug mt-0.5 ${
                      isDarkMode ? 'text-[#A8BCD5]' : 'text-[#152E4D]'
                    }`}
                  >
                    <RichMathText text={item.shortDesc} />
                  </p>
                </div>
              </button>
            );
          })}
        </div>
          </>
        )}
      </div>

      {/* Nút ở đáy panel: “Tiếp theo” — ẩn khi chưa có bài (skeleton/lỗi/rỗng). */}
      {metaState === 'ready' && (
      <div
        className={`pt-3 mt-2 border-t shrink-0 ${
          sheetSnap === 'peek' ? 'max-lg:hidden' : ''
        } ${
          isDarkMode ? 'border-[#41D9F5]/25' : 'border-[#88ADD8]'
        }`}
      >
        <button
          type="button"
          data-hand-clickable="step-next"
          onClick={() =>
            onChangeGuidedStep(
              (guidedStep < displaySteps.length
                ? guidedStep + 1
                : 1) as StudentGuidedStepNumber,
            )
          }
          className="w-full py-2.5 px-4 rounded-[9px] bg-[#1D63E8] hover:bg-[#1552C7] active:scale-[0.99] text-white font-extrabold text-[15.5px] flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
        >
          <span>
            {guidedStep < displaySteps.length ? t('gstep.next') : t('gstep.restart')}
          </span>
          <ArrowRight className="w-4.5 h-4.5 stroke-[2.5]" />
        </button>
      </div>
      )}
    </aside>
  );
};
