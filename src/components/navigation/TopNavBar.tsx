import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  Box,
  Plus,
  GraduationCap,
  HelpCircle,
  Home,
  RotateCcw,
  RotateCw,
  Check,
  FlaskConical,
  Moon,
  Sun,
  Maximize2,
  Minimize2,
  BookOpen,
  FileCode,
  SlidersHorizontal,
  Download,
  Clock,
  X,
  Trash2,
  AlertTriangle,
  ZoomIn,
  Award,
  Save,
  FolderOpen,
} from 'lucide-react';
import { StudentGuidedStepNumber } from '../student/StudentGuidedStepPanel';
import { RichMathText } from '../common/MathFormula';
import { useLanguage } from '../../i18n/LanguageContext';

export type UserRoleMode = 'student' | 'teacher';

export type StudentScreenId =
  | 'home'
  | 'explore-equipment'
  | 'lab-room'
  | 'my-kits';

export type NavSectionId =
  | 'overview'
  | 'library-3d'
  | 'lab-workspace'
  | 'kits'
  | 'environments'
  | 'governance';

export type HeaderProgressStep = 1 | 2 | 3 | 4;

interface TopNavBarProps {
  userRole: UserRoleMode;
  studentScreen: StudentScreenId;
  activeSection: NavSectionId;
  globalSearch: string;
  recentSearches?: string[];
  headerProgressStep?: HeaderProgressStep;
  studentGuidedStep?: StudentGuidedStepNumber;
  guidedStepTitle?: string;
  maxGuidedSteps?: number;
  isDarkMode?: boolean;
  isLibraryOpen?: boolean;
  isGuideOpen?: boolean;
  isFullscreen?: boolean;
  isNeuralGuideEnabled?: boolean;
  onToggleNeuralGuide?: () => void;
  // 11/12/2026 (lenh user): bang Socrates tu bat mac dinh TAT, bat trong Cai dat.
  isSocraticAutoPopupEnabled?: boolean;
  onToggleSocraticAutoPopup?: () => void;
  // 12/12/2026: lop chan doan buong vat tren khung camera, mac dinh BAT.
  isHandDiagEnabled?: boolean;
  onToggleHandDiag?: () => void;
  isHandCameraEnabled?: boolean;
  onToggleHandCamera?: () => void;
  // Round 15 (C): the teacher disabled the camera for the class
  // (localStorage flag on the teacher's machine) — the camera button renders
  // dimmed + unclickable, with a note.
  isCameraDisabledByTeacher?: boolean;
  onOpenNeuralModal?: () => void;
  onToggleDarkMode?: () => void;
  onToggleLibraryPanel?: () => void;
  onToggleGuidePanel?: () => void;
  onToggleFullscreen?: () => void;
  onChangeHeaderProgressStep?: (step: HeaderProgressStep) => void;
  onChangeGuidedStep?: (step: StudentGuidedStepNumber) => void;
  onResetLab?: () => void;
  onChangeUserRole: (role: UserRoleMode) => void;
  onSelectStudentScreen: (screen: StudentScreenId) => void;
  onOpenStudentHelp: () => void;
  onSelectSection: (section: NavSectionId) => void;
  onGlobalSearchChange: (value: string) => void;
  onCommitSearch?: (term: string) => void;
  onSelectRecentSearch?: (term: string) => void;
  onRemoveRecentSearch?: (term: string) => void;
  onClearRecentSearches?: () => void;
  onQuickAddSelectedAsset: () => void;
  onOpenMicroMacroLens?: () => void;
  onOpenSaveProject?: () => void;
  onOpenProjectList?: () => void;
  savedProjectsCount?: number;
  notificationCount: number;
  recentLogs: Array<{ id: string; text: string; time: string }>;
  /**
   * Vong 9 (5) SPA wiring: phien LTI da xac thuc qua GET /api/lti/session
   * (chi true khi cookie session hop le). Hien badge "Da ket noi LMS" o
   * header; khi false thi khong hien gi (che do thu khong xac thuc van ghi
   * ro "chua xac thuc" trong panel LTI).
   * (Viet khong dau o day vi test Vong 7 grep ky tu tieng Viet co dau = 0.)
   */
  ltiConnected?: boolean;
  ltiUserName?: string | null;
}

const TEACHER_NAV_ITEMS: Array<{ id: NavSectionId; labelKey: string }> = [
  { id: 'overview', labelKey: 'nav.section.overview' },
  { id: 'library-3d', labelKey: 'nav.section.library' },
  { id: 'lab-workspace', labelKey: 'nav.section.labRoom' },
  { id: 'kits', labelKey: 'nav.section.kits' },
  { id: 'environments', labelKey: 'nav.section.environments' },
  { id: 'governance', labelKey: 'nav.section.neural' },
];

const HEADER_FOUR_STEPS: Array<{ step: HeaderProgressStep; labelKey: string }> = [
  { step: 1, labelKey: 'nav.progressStep.step1' },
  { step: 2, labelKey: 'nav.progressStep.step2' },
  { step: 3, labelKey: 'nav.progressStep.step3' },
  { step: 4, labelKey: 'nav.progressStep.step4' },
];

// Khoa i18n cua cac tu khoa goi y (ten thiet bi dich theo ngon ngu hien tai).
const SUGGESTED_EQUIPMENT_TERMS: string[] = [
  'nav.suggestedTerms.balance',
  'nav.suggestedTerms.cylinder',
  'nav.suggestedTerms.waterSupply',
  'nav.suggestedTerms.microscope',
  'nav.suggestedTerms.laser',
];

export const TopNavBar: React.FC<TopNavBarProps> = ({
  userRole,
  studentScreen,
  activeSection,
  globalSearch,
  recentSearches = [],
  headerProgressStep = 1,
  studentGuidedStep,
  guidedStepTitle,
  maxGuidedSteps: maxGuidedStepsProp,
  isDarkMode = false,
  isLibraryOpen = true,
  isGuideOpen = true,
  isFullscreen = false,
  isNeuralGuideEnabled = true,
  onToggleNeuralGuide,
  isSocraticAutoPopupEnabled = false,
  onToggleSocraticAutoPopup,
  isHandDiagEnabled = true,
  onToggleHandDiag,
  isHandCameraEnabled = false,
  onToggleHandCamera,
  isCameraDisabledByTeacher = false,
  onOpenNeuralModal,
  onToggleDarkMode,
  onToggleLibraryPanel,
  onToggleGuidePanel,
  onToggleFullscreen,
  onChangeHeaderProgressStep,
  onChangeGuidedStep,
  onResetLab,
  onChangeUserRole,
  onSelectStudentScreen,
  onOpenStudentHelp,
  onSelectSection,
  onGlobalSearchChange,
  onCommitSearch,
  onSelectRecentSearch,
  onRemoveRecentSearch,
  onClearRecentSearches,
  onQuickAddSelectedAsset,
  onOpenMicroMacroLens,
  onOpenSaveProject,
  onOpenProjectList,
  savedProjectsCount = 0,
  notificationCount,
  recentLogs,
  ltiConnected = false,
  ltiUserName = null,
}) => {
  // Vong 7 (C): i18n — t() dich chuoi UI, setLang doi ngon ngu (re-render ngay).
  const { lang, t, setLang } = useLanguage();
  const [showNotifPopover, setShowNotifPopover] = useState(false);
  const [showMobileMenuPopover, setShowMobileMenuPopover] = useState(false);
  // 11/12/2026 (user direction): desktop settings menu at the top bar;
  // only student-essential buttons stay visible in the bar.
  const [showSettingsPopover, setShowSettingsPopover] = useState(false);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  const displayedRecentSearches = recentSearches.slice(0, 5);

  // Vong 9 (5): badge "Da ket noi LMS" — dung chung cho ca 2 header
  // (hoc sinh + giao vien), dat canh nut chuyen ngon ngu.
  // (Viet khong dau o day vi test Vong 7 grep ky tu tieng Viet co dau = 0.)
  const renderLtiBadge = () =>
    ltiConnected ? (
      <span
        role="status"
        title={ltiUserName ? `${t('nav.ltiConnected')}: ${ltiUserName}` : t('nav.ltiConnected')}
        className="hidden sm:flex items-center gap-1 px-2 2xl:px-2.5 h-8 2xl:h-9 rounded-[8px] bg-[#052e16] border border-[#22C55E]/50 text-[#86EFAC] text-[12.5px] 2xl:text-[13.5px] font-bold whitespace-nowrap shrink-0"
      >
        <span aria-hidden="true">✓</span>
        <span>{t('nav.ltiConnected')}</span>
        {ltiUserName ? <span className="font-normal opacity-80">· {ltiUserName}</span> : null}
      </span>
    ) : null;

  useEffect(() => {
    if (!showResetConfirmModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowResetConfirmModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showResetConfirmModal]);

  const renderResetConfirmationModal = () => {
    if (!showResetConfirmModal) return null;
    return (
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm animate-in fade-in duration-150"
        onClick={() => setShowResetConfirmModal(false)}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-workbench-dialog-title"
          aria-describedby="reset-workbench-dialog-desc"
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-[430px] rounded-[16px] border-[1.5px] backdrop-blur-2xl p-5 shadow-[0_20px_60px_rgba(0,0,0,0.65)] transition-all ${
            isDarkMode
              ? 'bg-[#081528]/82 border-[#38BDF8]/80 text-white'
              : 'bg-white/88 border-white ring-1 ring-[#1D63E8]/45 text-[#051630]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-[12px] border flex items-center justify-center shrink-0 ${
                  isDarkMode
                    ? 'bg-amber-500/25 border-amber-400/80 text-amber-300'
                    : 'bg-amber-100 border-amber-500/70 text-amber-700'
                }`}
              >
                <AlertTriangle className="w-6 h-6 stroke-[2.4]" />
              </div>
              <div>
                <span
                  className={`inline-block text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border mb-1 ${
                    isDarkMode
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-amber-100/90 border-amber-500/60 text-amber-900'
                  }`}
                >
                  {t('nav.reset.confirmBadge')}
                </span>
                <h2
                  id="reset-workbench-dialog-title"
                  className={`text-[17px] font-extrabold leading-snug ${
                    isDarkMode
                      ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                      : 'text-[#051630]'
                  }`}
                >
                  {t('nav.reset.title')}
                </h2>
              </div>
            </div>

            <button data-hand-clickable="reset-confirm-close"
              type="button"
              onClick={() => setShowResetConfirmModal(false)}
              className={`w-8 h-8 rounded-[8px] border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                isDarkMode
                  ? 'bg-white/10 hover:bg-rose-600 border-white/25 text-white'
                  : 'bg-slate-100 hover:bg-rose-600 hover:text-white border-slate-300 text-[#051630]'
              }`}
              title={t('nav.reset.closeDialogTitle')}
              aria-label={t('nav.common.close')}
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          <p
            id="reset-workbench-dialog-desc"
            className={`mt-3.5 text-[13.5px] font-bold leading-relaxed ${
              isDarkMode ? 'text-slate-100' : 'text-[#1E3A5F]'
            }`}
          >
            {t('nav.reset.description')}
          </p>

          <div
            className={`mt-4 pt-3.5 border-t flex items-center justify-end gap-2.5 ${
              isDarkMode ? 'border-white/20' : 'border-slate-300/80'
            }`}
          >
            <button data-hand-clickable="reset-confirm-cancel"
              type="button"
              onClick={() => setShowResetConfirmModal(false)}
              className={`px-4 py-2 rounded-[10px] border text-[13.5px] font-extrabold cursor-pointer transition-colors ${
                isDarkMode
                  ? 'bg-white/10 hover:bg-white/20 border-white/30 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-[#051630]'
              }`}
            >
              {t('nav.reset.cancel')}
            </button>
            <button data-hand-clickable="reset-confirm-ok"
              type="button"
              onClick={() => {
                setShowResetConfirmModal(false);
                onResetLab?.();
              }}
              className="px-4 py-2 rounded-[10px] bg-rose-600 hover:bg-rose-700 border border-rose-300/80 text-white text-[13.5px] font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4 stroke-[2.5]" />
              <span>{t('nav.reset.confirm')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (!isSearchDropdownOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchDropdownOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [isSearchDropdownOpen]);

  const handleApplyTerm = (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    if (onSelectRecentSearch) {
      onSelectRecentSearch(cleaned);
    } else {
      onGlobalSearchChange(cleaned);
      onCommitSearch?.(cleaned);
    }
    setIsSearchDropdownOpen(false);
  };

  const renderTopSearchBarWithRecent = (compactMode: boolean) => (
    <div
      ref={searchContainerRef}
      className={`relative ${
        compactMode
          ? 'w-[120px] sm:w-[140px] xl:w-[155px] 2xl:w-[220px] shrink-0'
          : 'w-[145px] xl:w-[160px] 2xl:w-[240px] shrink-0'
      }`}
    >
      <Search className="w-4 h-4 text-[#7DD3FC] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={globalSearch}
        onFocus={() => setIsSearchDropdownOpen(true)}
        onClick={() => setIsSearchDropdownOpen(true)}
        onChange={(e) => {
          onGlobalSearchChange(e.target.value);
          if (!isSearchDropdownOpen) setIsSearchDropdownOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            if (globalSearch.trim()) {
              onCommitSearch?.(globalSearch.trim());
            }
            setIsSearchDropdownOpen(false);
          } else if (e.key === 'Escape') {
            setIsSearchDropdownOpen(false);
          }
        }}
        onBlur={() => {
          if (globalSearch.trim().length >= 2) {
            onCommitSearch?.(globalSearch.trim());
          }
        }}
        placeholder={compactMode ? t('nav.search.placeholderCompact') : t('nav.search.placeholder')}
        aria-label={t('nav.search.aria')}
        className={`w-full bg-[#103870] border-[1.5px] border-[#38BDF8]/70 focus:border-[#00BCEB] rounded-[9px] pl-8 pr-7 text-white font-bold placeholder:text-[#B8D4FF] placeholder:font-semibold transition-colors shadow-inner ${
          compactMode ? 'h-9 text-[13.5px]' : 'py-1.5 text-[14px]'
        }`}
      />
      {globalSearch ? (
        <button data-hand-clickable="search-clear"
          type="button"
          onClick={() => {
            onGlobalSearchChange('');
            setIsSearchDropdownOpen(true);
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white/15 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer transition-colors"
          title={t('nav.search.clearInputTitle')}
          aria-label={t('nav.search.clearInputAria')}
        >
          <X className="w-3 h-3 stroke-[2.8]" />
        </button>
      ) : (
        <button data-hand-clickable="search-toggle"
          type="button"
          onClick={() => setIsSearchDropdownOpen((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full hover:bg-white/15 text-[#7DD3FC] flex items-center justify-center cursor-pointer transition-colors"
          title={t('nav.search.recentToggleTitle')}
          aria-label={t('nav.search.recentToggleAria')}
        >
          <Clock className="w-3.5 h-3.5" />
        </button>
      )}

      {/* 'Recent Searches' pop-up (5 most recent keywords) — see-through glassmorphism + bold text */}
      {isSearchDropdownOpen && (
        <div
          role="listbox"
          aria-label={t('nav.search.recentListAria')}
          className={`absolute left-0 right-0 sm:w-[300px] mt-1.5 rounded-[13px] border-[1.5px] backdrop-blur-2xl p-2.5 z-50 select-none ${
            isDarkMode
              ? 'bg-[#081528]/65 border-[#38BDF8]/85 text-white shadow-[0_16px_42px_rgba(0,0,0,0.68)]'
              : 'bg-white/68 border-white/90 ring-1 ring-[#1D63E8]/45 text-[#051630] shadow-[0_16px_42px_rgba(9,30,58,0.32)]'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b ${
              isDarkMode ? 'border-white/25' : 'border-[#7DA4D9]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Clock
                className={`w-3.5 h-3.5 shrink-0 ${
                  isDarkMode ? 'text-[#38BDF8]' : 'text-[#1557D6]'
                }`}
              />
              <span
                className={`text-[11.5px] font-extrabold uppercase tracking-wider ${
                  isDarkMode
                    ? 'text-[#7DD3FC] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                    : 'text-[#07224D]'
                }`}
              >
                {t('nav.search.recentTitle', { count: displayedRecentSearches.length })}
              </span>
            </div>

            {displayedRecentSearches.length > 0 && onClearRecentSearches && (
              <button data-hand-clickable="search-recent-clear"
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onClearRecentSearches()}
                className={`px-2 py-0.5 rounded-[6px] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors border ${
                  isDarkMode
                    ? 'bg-rose-500/25 hover:bg-rose-500/45 border-rose-400/70 text-rose-100'
                    : 'bg-rose-100/85 hover:bg-rose-200 border-rose-600/60 text-[#881337]'
                }`}
                title={t('nav.search.clearAllTitle')}
              >
                <Trash2 className="w-3 h-3" />
                <span>{t('nav.search.clearAll')}</span>
              </button>
            )}
          </div>

          {displayedRecentSearches.length > 0 ? (
            <div className="space-y-1">
              {displayedRecentSearches.map((term, idx) => (
                <div
                  key={`${term}-${idx}`}
                  className={`group flex items-center justify-between gap-1.5 rounded-[8px] px-2.5 py-1.5 border transition-colors ${
                    isDarkMode
                      ? 'bg-slate-950/45 hover:bg-[#1E6BFF]/55 border-white/20 hover:border-[#38BDF8]'
                      : 'bg-white/60 hover:bg-[#DCE8F8]/90 border-[#9BB8DC] hover:border-[#1D63E8]'
                  }`}
                >
                  <button data-hand-clickable="search-recent-term"
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleApplyTerm(term)}
                    className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                  >
                    <Clock
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isDarkMode ? 'text-[#38BDF8]' : 'text-[#1557D6]'
                      }`}
                    />
                    <span
                      className={`text-[13.5px] font-extrabold truncate ${
                        isDarkMode
                          ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                          : 'text-[#051630]'
                      }`}
                    >
                      {term}
                    </span>
                  </button>

                  {onRemoveRecentSearch && (
                    <button data-hand-clickable="search-recent-remove"
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveRecentSearch(term);
                      }}
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        isDarkMode
                          ? 'text-slate-200 hover:bg-rose-600 hover:text-white'
                          : 'text-[#1E3A5F] hover:bg-rose-600 hover:text-white'
                      }`}
                      title={t('nav.search.removeHistoryTitle', { term })}
                      aria-label={t('nav.search.removeHistoryAria', { term })}
                    >
                      <X className="w-3 h-3 stroke-[2.5]" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="py-1.5 space-y-2">
              <p
                className={`text-[12px] font-bold ${
                  isDarkMode ? 'text-slate-200' : 'text-[#1E3A5F]'
                }`}
              >
                {t('nav.search.emptyHint')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_EQUIPMENT_TERMS.map((termKey) => (
                  <button data-hand-clickable="search-suggest-term"
                    key={termKey}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleApplyTerm(t(termKey))}
                    className={`px-2 py-1 rounded-[7px] text-[12px] font-extrabold border cursor-pointer transition-colors ${
                      isDarkMode
                        ? 'bg-slate-900/60 hover:bg-[#1E6BFF] border-white/30 text-white'
                        : 'bg-white/75 hover:bg-[#1D63E8] hover:text-white border-[#7DA4D9] text-[#051630]'
                    }`}
                  >
                    {t(termKey)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const currentGuidedStep = studentGuidedStep ?? (headerProgressStep as any) ?? 1;
  const maxGuidedSteps = maxGuidedStepsProp ?? 5;

  const handleStepBack = () => {
    if (onChangeGuidedStep) {
      const prev = Math.max(1, currentGuidedStep - 1) as StudentGuidedStepNumber;
      onChangeGuidedStep(prev);
    } else if (onChangeHeaderProgressStep) {
      const prev = Math.max(1, Math.min(4, currentGuidedStep - 1)) as HeaderProgressStep;
      onChangeHeaderProgressStep(prev);
    }
  };

  const handleStepForward = () => {
    if (onChangeGuidedStep) {
      const next = Math.min(maxGuidedSteps, currentGuidedStep + 1) as StudentGuidedStepNumber;
      onChangeGuidedStep(next);
    } else if (onChangeHeaderProgressStep) {
      const next = Math.min(4, currentGuidedStep + 1) as HeaderProgressStep;
      onChangeHeaderProgressStep(next);
    }
  };

  const FALLBACK_STEP_TITLES: Record<number, string> = {
    1: 'nav.fallbackStep1',
    2: 'nav.fallbackStep2',
    3: 'nav.fallbackStep3',
    4: 'nav.fallbackStep4',
    5: 'nav.fallbackStep5',
  };
  const fallbackStepKey = FALLBACK_STEP_TITLES[currentGuidedStep];
  const resolvedStepTitle =
    guidedStepTitle || (fallbackStepKey ? t(fallbackStepKey) : '');

  // STUDENT MODE HEADER — Planetary Cosmos Command Deck (Sleek, compact icon-driven top bar to maximize 3D simulation viewport)
  if (userRole === 'student') {
    return (
      <header
        className={`h-[50px] md:h-[54px] px-2.5 sm:px-4 border-b flex items-center justify-between gap-2 shrink-0 z-30 shadow-[0_6px_24px_rgba(3,8,20,0.45)] select-none transition-colors min-w-0 ${
          isDarkMode
            ? 'bg-[#050B18] border-[#41D9F5]/25'
            : 'bg-[#071326] border-[#41D9F5]/30'
        }`}
      >
        {/* Left: compact OpenLab 3D logo + Style 1: Save/Open Project + Top Quick Equipment Search Bar */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <button data-hand-clickable="nav-logo-home"
            type="button"
            onClick={() => onSelectStudentScreen('lab-room')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer min-w-0 group"
            title={t('nav.logo.backToLabTitle')}
          >
            <div className="w-8 h-8 md:w-8.5 md:h-8.5 rounded-[9px] bg-gradient-to-br from-[#4D8DFF] to-[#0B1930] border border-[#41D9F5]/75 text-[#E8F2FF] flex items-center justify-center shadow-[0_0_14px_rgba(65,217,245,0.28)] shrink-0 group-hover:border-[#41D9F5] transition-all">
              <FlaskConical className="w-4 h-4 md:w-4.5 md:h-4.5 text-[#41D9F5]" />
            </div>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-[17px] sm:text-[19px] leading-none font-extrabold tracking-tight text-[#E8F2FF] truncate">
                OpenLab <span className="text-[#41D9F5]">3D</span>
              </span>
            </div>
          </button>

          {/* Style 1: Save and Open project button pair (replacing the COSMOS · KHTN 9 text position) */}
          <div className="flex items-center gap-1 shrink-0">
            <button data-hand-clickable="nav-save-project"
              type="button"
              onClick={() => onOpenSaveProject?.()}
              className="h-7 px-2 rounded-[6px] bg-[#10223D] hover:bg-[#1E6BFF] border border-[#48D6A0]/55 hover:border-[#48D6A0] text-[#48D6A0] hover:text-white text-[12px] font-bold flex items-center gap-1 cursor-pointer transition-all shadow-xs"
              title={t('nav.project.saveTitle')}
              aria-label={t('nav.project.saveAria')}
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('nav.project.save')}</span>
            </button>

            <button data-hand-clickable="nav-project-list"
              type="button"
              onClick={() => onOpenProjectList?.()}
              className="h-7 px-2 rounded-[6px] bg-[#10223D] hover:bg-[#163056] border border-[#41D9F5]/45 hover:border-[#41D9F5] text-[#E8F2FF] text-[12px] font-bold flex items-center gap-1 cursor-pointer transition-all shadow-xs"
              title={t('nav.project.openTitle')}
              aria-label={t('nav.project.openAria')}
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              <span className="hidden sm:inline">{t('nav.project.open')}</span>
              {savedProjectsCount > 0 && (
                <span className="text-[10px] px-1 py-0.5 rounded-full bg-[#4D8DFF]/30 text-[#41D9F5] font-mono leading-none">
                  {savedProjectsCount}
                </span>
              )}
            </button>
          </div>

          {/* Top Search Bar with 5 Recent Searches (Visible on sm+ in Student Mode) */}
          <div className="hidden sm:block">
            {renderTopSearchBarWithRecent(true)}
          </div>
        </div>

        {/* Guided-practice step navigation button cluster (RotateCcw & RotateCw) */}
        <div className="flex items-center gap-1 sm:gap-1.5 px-2 py-1 rounded-[10px] bg-[#0B1930]/95 border border-[#41D9F5]/30 shadow-inner shrink-0">
          <button data-hand-clickable="nav-step-back"
            type="button"
            onClick={handleStepBack}
            disabled={currentGuidedStep <= 1}
            className={`w-7 h-7 rounded-[6px] flex items-center justify-center transition-all ${
              currentGuidedStep <= 1
                ? 'opacity-30 cursor-not-allowed text-slate-500'
                : 'hover:bg-[#4D8DFF] text-[#41D9F5] hover:text-white cursor-pointer active:scale-95 shadow-xs'
            }`}
            title={t('nav.step.prevTitle')}
            aria-label={t('nav.step.prevAria')}
          >
            <RotateCcw className="w-4 h-4 stroke-[2.4]" />
          </button>

          <button data-hand-clickable="nav-step-forward"
            type="button"
            onClick={handleStepForward}
            disabled={currentGuidedStep >= maxGuidedSteps}
            className={`w-7 h-7 rounded-[6px] flex items-center justify-center transition-all ${
              currentGuidedStep >= maxGuidedSteps
                ? 'opacity-30 cursor-not-allowed text-slate-500'
                : 'hover:bg-[#4D8DFF] text-[#41D9F5] hover:text-white cursor-pointer active:scale-95 shadow-xs'
            }`}
            title={t('nav.step.nextTitle')}
            aria-label={t('nav.step.nextAria')}
          >
            <RotateCw className="w-4 h-4 stroke-[2.4]" />
          </button>
        </div>

        {/* MOBILE ACTION BAR (< 768px): catalogue, guide and tools-menu toggle buttons */}
        <div className="flex md:hidden items-center gap-1 shrink-0 relative">
          <button data-hand-clickable="nav-library-toggle"
            type="button"
            onClick={() => {
              if (studentScreen !== 'lab-room' && studentScreen !== 'explore-equipment') {
                onSelectStudentScreen('lab-room');
              }
              if (onToggleLibraryPanel) {
                onToggleLibraryPanel();
              }
            }}
            className="px-2.5 h-8 rounded-[7px] bg-[#10223D] hover:bg-[#4D8DFF] border border-[#41D9F5]/55 text-[#E8F2FF] text-[12px] font-extrabold flex items-center gap-1 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            title={isLibraryOpen ? t('nav.library.hideTitle') : t('nav.library.showTitle')}
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.8] text-[#41D9F5]" />
            <span>{isLibraryOpen ? t('nav.common.hide') : t('nav.library.addEquipment')}</span>
          </button>

          <button data-hand-clickable="nav-guide-toggle"
            type="button"
            onClick={() => {
              if (
                (studentScreen === 'lab-room' ||
                  studentScreen === 'explore-equipment') &&
                onToggleGuidePanel
              ) {
                onToggleGuidePanel();
              } else {
                onOpenStudentHelp();
              }
            }}
            className="px-2 h-8 rounded-[7px] bg-[#10223D] hover:bg-[#4D8DFF] border border-[#48D6A0]/55 text-[#E8F2FF] text-[12px] font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-xs"
            title={isGuideOpen ? t('nav.guide.hideTitle') : t('nav.guide.showTitle')}
            aria-label={isGuideOpen ? t('nav.guide.hideAria') : t('nav.guide.showAria')}
          >
            <BookOpen className="w-3.5 h-3.5 text-[#48D6A0]" />
            <span>{isGuideOpen ? t('nav.common.hide') : 'HD'}</span>
          </button>

          {/* 13/12/2026 (lenh user): nut camera noi bat ca tren mobile —
              bam la chay thang nhan dang tay (sau cong dong y lan dau). */}
          {onToggleHandCamera && (
            <button data-hand-clickable="nav-hand-camera-mobile"
              type="button"
              onClick={onToggleHandCamera}
              disabled={isCameraDisabledByTeacher}
              aria-pressed={isHandCameraEnabled}
              className={`h-10 px-2.5 rounded-[10px] border-2 flex items-center gap-1.5 font-extrabold text-[13px] whitespace-nowrap ${
                isCameraDisabledByTeacher
                  ? 'bg-[#0B1930]/40 border-[#41D9F5]/10 text-[#A8BCD5]/40 cursor-not-allowed'
                  : isHandCameraEnabled
                    ? 'bg-gradient-to-r from-[#F5C542] to-[#F59E0B] border-[#FDE68A] text-[#1A1200] shadow-[0_0_22px_rgba(245,197,66,0.75)] ring-2 ring-[#F5C542]/70 cursor-pointer'
                    : 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] border-[#7DD3FC] text-white shadow-[0_0_18px_rgba(56,189,248,0.65)] ring-2 ring-[#38BDF8]/60 cursor-pointer'
              }`}
              title={isCameraDisabledByTeacher ? t('privacy.teacherDisabledNote') : t('nav.hand.tooltip')}
              aria-label={isCameraDisabledByTeacher ? t('privacy.teacherDisabledNote') : t('nav.hand.aria')}
            >
              <span className="text-lg leading-none">📷</span>
              <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full shrink-0 ${isHandCameraEnabled ? 'bg-[#16A34A] shadow-[0_0_8px_#16A34A] animate-pulse' : 'bg-white/70'}`} />
              <span>{isHandCameraEnabled ? t('nav.hand.on') : t('nav.hand.off')}</span>
            </button>
          )}

          <button data-hand-clickable="nav-mobile-menu"
            type="button"
            onClick={() => setShowMobileMenuPopover((v) => !v)}
            className="w-8 h-8 rounded-[7px] bg-[#10223D] hover:bg-[#4D8DFF] border border-[#41D9F5]/55 text-[#E8F2FF] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            title={showMobileMenuPopover ? t('nav.mobileMenu.hideTitle') : t('nav.mobileMenu.showTitle')}
            aria-label={t('nav.mobileMenu.aria')}
          >
            <SlidersHorizontal className="w-4 h-4 text-[#41D9F5]" />
          </button>

          {showMobileMenuPopover && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowMobileMenuPopover(false)}
              />
              <div
                className={`fixed right-2 top-[54px] z-50 w-[268px] rounded-[13px] border-[1.5px] backdrop-blur-2xl p-2.5 shadow-[0_16px_42px_rgba(3,8,20,0.72)] space-y-1 ${
                  isDarkMode
                    ? 'bg-[#0B1930]/92 border-[#41D9F5]/65 text-[#E8F2FF]'
                    : 'bg-white/88 border-[#4D8DFF]/65 ring-1 ring-[#4D8DFF]/30 text-[#051630]'
                }`}
              >
                <div
                  className={`px-2.5 py-1.5 border-b text-[12px] font-extrabold uppercase tracking-wider flex items-center justify-between ${
                    isDarkMode
                      ? 'border-[#41D9F5]/25 text-[#41D9F5]'
                      : 'border-[#7DA4D9] text-[#0B3A7D]'
                  }`}
                >
                  <span>{t('nav.mobileMenu.title')}</span>
                  <button data-hand-clickable="nav-mobile-menu-close"
                    type="button"
                    onClick={() => setShowMobileMenuPopover(false)}
                    className="h-6 px-2 rounded-[5px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[11px] font-extrabold flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>{t('nav.common.hide')}</span>
                    <X className="w-3 h-3" />
                  </button>
                </div>

                <button data-hand-clickable="nav-micro-macro"
                  type="button"
                  onClick={() => {
                    setShowMobileMenuPopover(false);
                    if (onOpenMicroMacroLens) onOpenMicroMacroLens();
                    else window.dispatchEvent(new CustomEvent('openlab:open-micro-macro-lens'));
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-[9px] bg-[#0284C7] hover:bg-[#0369A1] text-white text-[14px] font-extrabold flex items-center gap-2.5 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4 shrink-0" />
                  <span>{t('nav.lens.full')}</span>
                </button>

                {onOpenNeuralModal && (
                  <button data-hand-clickable="neural-open"
                    type="button"
                    onClick={() => {
                      setShowMobileMenuPopover(false);
                      onOpenNeuralModal();
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-[9px] bg-gradient-to-r from-[#4D8DFF] to-[#9B83FF] text-white text-[14px] font-extrabold flex items-center gap-2.5 cursor-pointer"
                  >
                    <span>🪐</span>
                    <span>{t('nav.neural.mapFull')}</span>
                  </button>
                )}



                <button data-hand-clickable="nav-reset-open"
                  type="button"
                  onClick={() => {
                    setShowMobileMenuPopover(false);
                    setShowResetConfirmModal(true);
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-[9px] text-left text-[14px] font-extrabold flex items-center gap-2.5 cursor-pointer ${
                    isDarkMode ? 'hover:bg-white/15 text-[#E8F2FF]' : 'hover:bg-white/80 text-[#051630]'
                  }`}
                >
                  <RotateCcw className="w-4 h-4 text-[#FFB85C] shrink-0" />
                  <span>{t('nav.common.resetLab')}</span>
                </button>

                {onToggleDarkMode && (
                  <button data-hand-clickable="nav-dark-toggle"
                    type="button"
                    onClick={() => {
                      setShowMobileMenuPopover(false);
                      onToggleDarkMode();
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-[9px] text-left text-[14px] font-extrabold flex items-center gap-2.5 cursor-pointer ${
                      isDarkMode ? 'hover:bg-white/15 text-[#E8F2FF]' : 'hover:bg-white/80 text-[#051630]'
                    }`}
                  >
                    {isDarkMode ? (
                      <Sun className="w-4 h-4 text-[#FFB85C] shrink-0" />
                    ) : (
                      <Moon className="w-4 h-4 text-[#4D8DFF] shrink-0" />
                    )}
                    <span>{isDarkMode ? t('nav.theme.lightTitle') : t('nav.theme.darkTitle')}</span>
                  </button>
                )}

                {onToggleFullscreen && (
                  <button data-hand-clickable="nav-fullscreen"
                    type="button"
                    onClick={() => {
                      setShowMobileMenuPopover(false);
                      onToggleFullscreen();
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-[9px] text-left text-[14px] font-extrabold flex items-center gap-2.5 cursor-pointer ${
                      isDarkMode ? 'hover:bg-white/15 text-[#E8F2FF]' : 'hover:bg-white/80 text-[#051630]'
                    }`}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-4 h-4 text-[#41D9F5] shrink-0" />
                    ) : (
                      <Maximize2 className="w-4 h-4 text-[#41D9F5] shrink-0" />
                    )}
                    <span>{isFullscreen ? t('nav.fullscreen.exitScreen') : t('nav.fullscreen.enterScreen')}</span>
                  </button>
                )}

                <button data-hand-clickable="nav-help-open"
                  type="button"
                  onClick={() => {
                    setShowMobileMenuPopover(false);
                    onOpenStudentHelp();
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-[9px] text-left text-[14px] font-extrabold flex items-center gap-2.5 cursor-pointer ${
                    isDarkMode ? 'hover:bg-white/15 text-[#E8F2FF]' : 'hover:bg-white/80 text-[#051630]'
                  }`}
                >
                  <HelpCircle className="w-4 h-4 text-[#41D9F5] shrink-0" />
                  <span>{t('nav.help.action')}</span>
                </button>

                <button data-hand-clickable="nav-screen-toggle"
                  type="button"
                  onClick={() => {
                    setShowMobileMenuPopover(false);
                    onSelectStudentScreen(
                      studentScreen === 'home' ? 'lab-room' : 'home',
                    );
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-[9px] text-left text-[14px] font-extrabold flex items-center gap-2.5 cursor-pointer ${
                    isDarkMode ? 'hover:bg-white/15 text-[#E8F2FF]' : 'hover:bg-white/80 text-[#051630]'
                  }`}
                >
                  <Home className="w-4 h-4 text-[#4D8DFF] shrink-0" />
                  <span>{studentScreen === 'home' ? t('nav.home.enterLab') : t('nav.home.goHome')}</span>
                </button>

                <button data-hand-clickable="nav-role-teacher"
                  type="button"
                  onClick={() => {
                    setShowMobileMenuPopover(false);
                    onChangeUserRole('teacher');
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-[9px] text-left text-[14px] font-extrabold flex items-center gap-2.5 border-t pt-2.5 cursor-pointer ${
                    isDarkMode
                      ? 'border-[#41D9F5]/25 text-[#41D9F5] hover:bg-white/15'
                      : 'border-[#7DA4D9] text-[#0B3A7D] hover:bg-white/80'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4 text-[#41D9F5] shrink-0" />
                  <span>{t('nav.role.technical')}</span>
                </button>

                {/* Vong 7 (C): nut chuyen ngon ngu trong menu mobile */}
                <button data-hand-clickable="nav-lang-toggle"
                  type="button"
                  onClick={() => {
                    setShowMobileMenuPopover(false);
                    setLang(lang === 'vi' ? 'en' : 'vi');
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-[9px] text-left text-[14px] font-extrabold flex items-center gap-2.5 cursor-pointer ${
                    isDarkMode ? 'hover:bg-white/15 text-[#E8F2FF]' : 'hover:bg-white/80 text-[#051630]'
                  }`}
                >
                  <span aria-hidden="true">🌐</span>
                  <span>{lang === 'vi' ? t('nav.language.nameEnglish') : t('nav.language.nameVietnamese')}</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* DESKTOP ACTION BAR (md+ >= 768px) */}
        <div className="hidden md:flex items-center gap-1 2xl:gap-1.5 shrink-0">
          {/* Experiment Guide panel toggle button */}
          <button data-hand-clickable="nav-guide-toggle"
            type="button"
            onClick={() => {
              if (
                (studentScreen === 'lab-room' ||
                  studentScreen === 'explore-equipment') &&
                onToggleGuidePanel
              ) {
                onToggleGuidePanel();
              } else {
                onOpenStudentHelp();
              }
            }}
            className={`px-2 2xl:px-2.5 h-8 rounded-[7px] border flex items-center gap-1 text-[12px] 2xl:text-[12.5px] font-extrabold transition-colors cursor-pointer shadow-xs whitespace-nowrap ${
              isGuideOpen
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] border-[#F87171] text-white'
                : 'bg-[#10223D] hover:bg-[#19335A] border-[#48D6A0]/65 text-[#48D6A0]'
            }`}
            title={isGuideOpen ? t('nav.guide.hideTitle') : t('nav.guide.showTitle')}
            aria-label={isGuideOpen ? t('nav.guide.hideAria') : t('nav.guide.showAria')}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{isGuideOpen ? t('nav.guide.hideShort') : t('nav.guide.showShort')}</span>
          </button>

          {/* Hand-tracking camera toggle button (HAND-01, Vong 2) */}
          {/* Round 15 (C): the teacher disabled the camera for the class →
              the button renders dimmed + unclickable, with a note; the App
              toggle handler also refuses to enable it. */}
          {onToggleHandCamera && (
            <button data-hand-clickable="nav-hand-camera"
              type="button"
              onClick={onToggleHandCamera}
              disabled={isCameraDisabledByTeacher}
              aria-pressed={isHandCameraEnabled}
              className={`h-10 2xl:h-11 px-3 2xl:px-4 rounded-[10px] border-2 flex items-center gap-1.5 2xl:gap-2 transition-all font-extrabold text-[13px] 2xl:text-sm whitespace-nowrap ${
                isCameraDisabledByTeacher
                  ? 'bg-[#0B1930]/40 border-[#41D9F5]/10 text-[#A8BCD5]/40 cursor-not-allowed'
                  : isHandCameraEnabled
                    ? 'bg-gradient-to-r from-[#F5C542] to-[#F59E0B] border-[#FDE68A] text-[#1A1200] shadow-[0_0_22px_rgba(245,197,66,0.75)] ring-2 ring-[#F5C542]/70 cursor-pointer'
                    : 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] hover:from-[#38BDF8] hover:to-[#1D4ED8] border-[#7DD3FC] text-white shadow-[0_0_18px_rgba(56,189,248,0.65)] ring-2 ring-[#38BDF8]/60 cursor-pointer'
              }`}
              title={
                isCameraDisabledByTeacher
                  ? t('privacy.teacherDisabledNote')
                  : t('nav.hand.tooltip')
              }
              aria-label={
                isCameraDisabledByTeacher
                  ? t('privacy.teacherDisabledNote')
                  : t('nav.hand.aria')
              }
            >
              <span className="text-lg leading-none">📷</span>
              <span
                aria-hidden="true"
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isHandCameraEnabled
                    ? 'bg-[#16A34A] shadow-[0_0_8px_#16A34A] animate-pulse'
                    : 'bg-white/70'
                }`}
              />
              <span>
                {isHandCameraEnabled ? t('nav.hand.on') : t('nav.hand.off')}
              </span>
            </button>
          )}

          {/* Multi-scale Micro Lens button (Micro-Macro Lens) */}
          <button data-hand-clickable="nav-micro-macro"
            type="button"
            onClick={() => {
              if (onOpenMicroMacroLens) onOpenMicroMacroLens();
              else window.dispatchEvent(new CustomEvent('openlab:open-micro-macro-lens'));
            }}
            className="h-8 2xl:h-9 px-2 2xl:px-2.5 rounded-[8px] bg-gradient-to-r from-[#0F2847] to-[#133E68] hover:from-[#174378] hover:to-[#1B5085] border border-[#38BDF8]/65 text-[#38BDF8] hover:text-white shadow-[0_0_12px_rgba(56,189,248,0.25)] flex items-center gap-1 2xl:gap-1.5 transition-all cursor-pointer text-xs font-extrabold whitespace-nowrap"
            title={t('nav.lens.title')}
            aria-label={t('nav.lens.label')}
          >
            <ZoomIn className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" />
            <span className="hidden 2xl:inline">{t('nav.lens.short')}</span>
          </button>

          {/* Full Neural Map open button (Planetary Cosmos Map) */}
          {onOpenNeuralModal && (
            <button data-hand-clickable="neural-open"
              type="button"
              onClick={onOpenNeuralModal}
              className="h-8 2xl:h-9 px-2 2xl:px-2.5 rounded-[8px] bg-gradient-to-r from-[#10223D] to-[#1E1B4B] hover:from-[#19335A] hover:to-[#2E296E] border border-[#9B83FF]/65 text-[#E8F2FF] shadow-[0_0_16px_rgba(155,131,255,0.28)] flex items-center gap-1 2xl:gap-1.5 transition-all cursor-pointer text-xs font-extrabold whitespace-nowrap"
              title={t('nav.neural.mapTitle')}
              aria-label={t('nav.neural.mapLabel')}
            >
              <span className="text-sm">🪐</span>
              <span className="hidden 2xl:inline text-[#41D9F5]">{t('nav.neural.mapLabel')}</span>
            </button>
          )}


          {/* 11/12/2026 (user direction): settings menu — non-essential
              actions live here; the bar keeps guide / hand camera / lens /
              neural map only. */}
          <div className="relative shrink-0">
            <button data-hand-clickable="nav-settings-open"
              type="button"
              onClick={() => setShowSettingsPopover((v) => !v)}
              className="w-8 h-8 2xl:w-9 2xl:h-9 rounded-[8px] bg-[#0B1930] hover:bg-[#10223D] border border-[#41D9F5]/30 text-[#E8F2FF] flex items-center justify-center transition-colors cursor-pointer"
              title={t('nav.mobileMenu.title')}
              aria-label={t('nav.mobileMenu.title')}
              aria-expanded={showSettingsPopover}
            >
              <SlidersHorizontal className="w-4 h-4 text-[#41D9F5]" />
            </button>
            {showSettingsPopover && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowSettingsPopover(false)} />
                <div className="absolute right-0 top-[calc(100%+6px)] z-50 w-[268px] rounded-[13px] border border-[#41D9F5]/50 bg-[#0B1930]/95 backdrop-blur-2xl p-2 shadow-[0_16px_42px_rgba(3,8,20,0.72)] space-y-1 text-[#E8F2FF]">
                  {onToggleNeuralGuide && (
                    <button data-hand-clickable="settings-neural-guide" type="button" onClick={() => { setShowSettingsPopover(false); onToggleNeuralGuide(); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                      <span aria-hidden="true">🧠</span>
                      <span>{isNeuralGuideEnabled ? t('nav.neural.on') : t('nav.neural.off')}</span>
                    </button>
                  )}
                  {onToggleSocraticAutoPopup && (
                    <button data-hand-clickable="settings-socratic" type="button" onClick={() => { setShowSettingsPopover(false); onToggleSocraticAutoPopup(); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                      <span aria-hidden="true">💬</span>
                      <span>{isSocraticAutoPopupEnabled ? t('nav.neural.socraticOn') : t('nav.neural.socraticOff')}</span>
                    </button>
                  )}
                  {onToggleHandDiag && (
                    <button data-hand-clickable="settings-hand-diag" type="button" onClick={() => { setShowSettingsPopover(false); onToggleHandDiag(); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                      <span aria-hidden="true">🖐️</span>
                      <span>{isHandDiagEnabled ? t('nav.neural.handDiagOn') : t('nav.neural.handDiagOff')}</span>
                    </button>
                  )}
                  {onToggleFullscreen && (
                    <button data-hand-clickable="settings-fullscreen" type="button" onClick={() => { setShowSettingsPopover(false); onToggleFullscreen(); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                      {isFullscreen ? <Minimize2 className="w-4 h-4 text-[#41D9F5] shrink-0" /> : <Maximize2 className="w-4 h-4 text-[#41D9F5] shrink-0" />}
                      <span>{isFullscreen ? t('nav.fullscreen.exitScreen') : t('nav.fullscreen.enterScreen')}</span>
                    </button>
                  )}
                  {onToggleDarkMode && (
                    <button data-hand-clickable="settings-dark" type="button" onClick={() => { setShowSettingsPopover(false); onToggleDarkMode(); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                      {isDarkMode ? <Sun className="w-4 h-4 text-[#FFB85C] shrink-0" /> : <Moon className="w-4 h-4 text-[#41D9F5] shrink-0" />}
                      <span>{isDarkMode ? t('nav.theme.lightTitle') : t('nav.theme.darkTitle')}</span>
                    </button>
                  )}
                  <button data-hand-clickable="settings-help" type="button" onClick={() => { setShowSettingsPopover(false); onOpenStudentHelp(); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                    <HelpCircle className="w-4 h-4 text-[#41D9F5] shrink-0" />
                    <span>{t('nav.help.action')}</span>
                  </button>
                  <button data-hand-clickable="settings-reset-open" type="button" onClick={() => { setShowSettingsPopover(false); setShowResetConfirmModal(true); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                    <RotateCcw className="w-4 h-4 text-[#FFB85C] shrink-0" />
                    <span>{t('nav.common.resetLab')}</span>
                  </button>
                  <button data-hand-clickable="settings-screen-toggle" type="button" onClick={() => { setShowSettingsPopover(false); onSelectStudentScreen(studentScreen === 'home' ? 'lab-room' : 'home'); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                    <Home className="w-4 h-4 text-[#41D9F5] shrink-0" />
                    <span>{studentScreen === 'home' ? t('nav.home.enterLab') : t('nav.home.goHome')}</span>
                  </button>
                  <button data-hand-clickable="settings-lang" type="button" onClick={() => { setShowSettingsPopover(false); setLang(lang === 'vi' ? 'en' : 'vi'); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 cursor-pointer">
                    <span aria-hidden="true">🌐</span>
                    <span>{lang === 'vi' ? t('nav.language.nameEnglish') : t('nav.language.nameVietnamese')}</span>
                  </button>
                  <button data-hand-clickable="settings-role-teacher" type="button" onClick={() => { setShowSettingsPopover(false); onChangeUserRole('teacher'); }} className="w-full min-h-[40px] px-3 py-2 rounded-[9px] hover:bg-white/10 text-left text-[13.5px] font-bold flex items-center gap-2.5 border-t border-[#41D9F5]/25 cursor-pointer">
                    <SlidersHorizontal className="w-4 h-4 text-[#41D9F5] shrink-0" />
                    <span>{t('nav.role.technical')}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {renderLtiBadge()}
        </div>
        {renderResetConfirmationModal()}
      </header>
    );
  }

  // TEACHER / ADMIN MODE HEADER — Planetary Cosmos Admin Deck
  return (
    <header className="h-[60px] px-3 2xl:px-5 bg-[#050B18] border-b border-[#41D9F5]/25 flex items-center justify-between gap-2.5 2xl:gap-5 shrink-0 z-30 shadow-[0_6px_24px_rgba(3,8,20,0.45)] overflow-x-hidden">
      <div className="flex items-center gap-2 2xl:gap-3 shrink-0">
        <button data-hand-clickable="nav-logo-workspace"
          type="button"
          onClick={() => onSelectSection('lab-workspace')}
          className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
        >
          <div className="w-8 h-8 2xl:w-9 2xl:h-9 rounded-lg bg-gradient-to-br from-[#4D8DFF] to-[#0B1930] border border-[#41D9F5] flex items-center justify-center text-white shadow-[0_0_14px_rgba(65,217,245,0.28)]">
            <Box className="w-4 h-4 2xl:w-5 2xl:h-5 text-[#41D9F5]" />
          </div>
          <span className="text-[18px] 2xl:text-[20px] font-extrabold tracking-tight text-[#E8F2FF]">
            OpenLab 3D <span className="hidden 2xl:inline text-[13px] font-semibold text-[#41D9F5]">{t('nav.section.admin')}</span>
          </span>
        </button>

        <div className="flex items-center gap-1 ml-0.5 2xl:ml-1">
          <button data-hand-clickable="nav-save-project"
            type="button"
            onClick={() => onOpenSaveProject?.()}
            className="h-7 px-2 2xl:px-2.5 rounded-[6px] bg-[#10223D] hover:bg-[#1E6BFF] border border-[#48D6A0]/55 text-[#48D6A0] hover:text-white text-[12px] font-bold flex items-center gap-1 cursor-pointer transition-all"
            title={t('nav.project.saveTitle')}
            aria-label={t('nav.project.saveAria')}
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span>{t('nav.project.save')}</span>
          </button>
          <button data-hand-clickable="nav-project-list"
            type="button"
            onClick={() => onOpenProjectList?.()}
            className="h-7 px-2 2xl:px-2.5 rounded-[6px] bg-[#10223D] hover:bg-[#163056] border border-[#41D9F5]/45 text-[#E8F2FF] text-[12px] font-bold flex items-center gap-1 cursor-pointer transition-all"
            title={t('nav.project.openTitle')}
            aria-label={t('nav.project.openAria')}
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            <span>{t('nav.project.open')}</span>
            {savedProjectsCount > 0 && (
              <span className="text-[10px] px-1 py-0.5 rounded-full bg-[#4D8DFF]/30 text-[#41D9F5] font-mono leading-none">
                {savedProjectsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 2xl:gap-5 flex-1 justify-center min-w-0">
        <nav className="hidden xl:flex items-center gap-3 2xl:gap-5 text-[13px] 2xl:text-[15px] font-bold">
          {TEACHER_NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button data-hand-clickable="nav-section"
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'text-[#00BCEB] border-[#00BCEB] font-extrabold'
                    : 'text-[#C8DFFF] border-transparent hover:text-white'
                }`}
              >
                {t(item.labelKey)}
              </button>
            );
          })}
        </nav>

        {/* Top Search Bar with 5 Recent Searches in Teacher Mode */}
        {renderTopSearchBarWithRecent(false)}
      </div>

      <div className="flex items-center gap-1.5 2xl:gap-2 shrink-0">
        {onOpenNeuralModal && (
          <button data-hand-clickable="neural-open"
            type="button"
            onClick={onOpenNeuralModal}
            className="px-2.5 2xl:px-3.5 py-1.5 2xl:py-2 rounded-lg bg-gradient-to-r from-[#4D8DFF] to-[#9B83FF] hover:brightness-110 border border-[#41D9F5]/50 text-[13px] 2xl:text-[14px] font-extrabold text-white flex items-center gap-1 2xl:gap-1.5 transition-all whitespace-nowrap cursor-pointer"
            title={t('nav.neural.mapTitleTeacher')}
          >
            <span>🪐</span>
            <span className="2xl:hidden">{t('nav.neural.short')}</span>
            <span className="hidden 2xl:inline">{t('nav.section.neural')}</span>
          </button>
        )}

        <button data-hand-clickable="nav-role-student"
          type="button"
          onClick={() => onChangeUserRole('student')}
          className="px-2.5 2xl:px-3.5 py-1.5 2xl:py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[13px] 2xl:text-[14px] font-extrabold text-white flex items-center gap-1 2xl:gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <GraduationCap className="w-4 h-4" />
          <span>{t('nav.role.student')}</span>
        </button>

        {/* Vong 9 (5): badge LMS khi co session LTI da xac thuc */}
        {renderLtiBadge()}

        {/* Vong 7 (C): nut chuyen ngon ngu, dat canh nut doi vai tro */}
        <button data-hand-clickable="nav-lang-toggle"
          type="button"
          onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
          className="px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-lg bg-[#133F7E] hover:bg-[#1952A3] border border-[#275AA3] text-[13px] 2xl:text-[14px] text-white font-bold flex items-center gap-1 2xl:gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          title={lang === 'vi' ? t('nav.language.switchToEnglish') : t('nav.language.switchToVietnamese')}
          aria-label={lang === 'vi' ? t('nav.language.switchToEnglish') : t('nav.language.switchToVietnamese')}
        >
          <span aria-hidden="true">🌐</span>
          <span>{lang === 'vi' ? 'EN' : 'VI'}</span>
        </button>

        <div className="relative">
          <button data-hand-clickable="nav-notif-open"
            type="button"
            onClick={() => setShowNotifPopover((v) => !v)}
            className="px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-lg bg-[#133F7E] hover:bg-[#1952A3] border border-[#275AA3] text-[13px] 2xl:text-[14px] text-white font-bold flex items-center gap-1 2xl:gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#00BCEB]" />
            <span className="font-mono tabular-nums">{notificationCount}</span>
          </button>

          {showNotifPopover && (
            <div className="absolute right-0 mt-2 w-84 bg-white/72 backdrop-blur-2xl border-[1.5px] border-white/90 ring-1 ring-[#1D63E8]/45 rounded-[13px] shadow-[0_16px_42px_rgba(9,30,58,0.35)] p-3.5 z-50 text-[#051630]">
              <div className="flex items-center justify-between pb-2 border-b border-[#7DA4D9]">
                <span className="text-[15px] font-extrabold text-[#051630]">
                  {t('nav.notif.logTitle', { count: recentLogs.length })}
                </span>
                <button data-hand-clickable="nav-notif-close"
                  type="button"
                  onClick={() => setShowNotifPopover(false)}
                  className="px-2 py-0.5 rounded bg-white/80 hover:bg-rose-600 hover:text-white border border-[#7DA4D9] text-[12.5px] font-extrabold text-[#051630] cursor-pointer transition-colors"
                >
                  {t('nav.common.close')}
                </button>
              </div>
              <div className="mt-2 max-h-60 overflow-y-auto space-y-2">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="text-[13px] font-bold text-[#051630] bg-white/60 rounded-[8px] border border-[#9BB8DC] p-2"
                  >
                    <p>{log.text}</p>
                    <p className="text-[11.5px] font-mono font-extrabold text-[#1557D6] mt-0.5">
                      {log.time}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <button data-hand-clickable="nav-reset-open"
          type="button"
          onClick={() => setShowResetConfirmModal(true)}
          className="px-3 py-2 rounded-lg bg-[#133F7E] hover:bg-[#1952A3] border border-[#275AA3] text-[14px] font-extrabold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          title={t('nav.common.resetLab')}
          aria-label={t('nav.common.resetLab')}
        >
          <RotateCcw className="w-4 h-4 text-[#FFC83D]" />
          <span className="hidden 2xl:inline">{t('nav.common.resetShort')}</span>
        </button>

        <button data-hand-clickable="nav-quick-add"
          type="button"
          onClick={onQuickAddSelectedAsset}
          className="px-3.5 py-2 text-[14px] font-extrabold text-white bg-[#1E6BFF] hover:bg-[#1557D6] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>{t('nav.quickAdd')}</span>
        </button>
      </div>
      {renderResetConfirmationModal()}
    </header>
  );
};
