/**
 * Vòng 5 (A) — Card hành động tiếp theo (thí điểm WF-08).
 *
 * Card DOM duy nhất của mạng chỉ dẫn: hiện "Bước k/3" + động từ hành động +
 * 1 dòng hướng dẫn, lấy từ experimentWorkflowEngine.getARNeuralRecommendation.
 * Nhãn lấy từ reasonVi của guard, không tính số mới. Tối đa 3 nhãn trong mọi
 * trường hợp (card này chỉ có 2 dòng nội dung + 1 hint khi kẹt).
 *
 * Hint chỉ xuất hiện khi người học kẹt (fail liên tiếp ≥ 3 lần hoặc fail liên
 * tục ≥ 30 s) — do LabViewport3D quyết định, card chỉ hiển thị.
 *
 * Vòng 7 (C) — i18n: khung tĩnh của card (tiêu đề, aria-label, dòng phím,
 * nhãn "Gợi ý") dịch qua useLanguage(); nội dung động (title/action/
 * instruction/hint) vẫn là chuỗi Vi do step spec / guard cung cấp và sẽ được
 * tách key ở vòng sau. Card nhận thêm reasonKey/reasonParams (song song với
 * reasonVi trong ExperimentWorkflows.ts): khi có key thì ô hint hiển thị lý
 * do guard đã dịch, fallback về hintVi khi không có — đúng ngữ nghĩa
 * hintVi || reasonVi của engine. Việc nối dây LabViewport3D truyền
 * evalResult.reasonKey vào card để vòng sau (file ngoài phạm vi vòng này).
 */
import React from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { RichMathText } from '../common/MathFormula';

export interface GuideNextAction {
  // Vòng 15 (B): workflow thí điểm mà card đang hướng dẫn (WF-08/WF-01/
  // WF-12). Card hoàn thành dùng nó để hiện đúng câu hoàn thành; thiếu thì
  // fallback 'WF-08' (hành vi Vòng 5).
  workflowId?: string;
  stepIndex: number;
  totalSteps: number;
  titleVi: string;
  // Vòng 9 (2a'): tiêu đề bước song ngữ — card chọn theo lang, fallback titleVi.
  titleEn?: string;
  actionVerbVi: string;
  instructionVi: string;
  /** 1 hint duy nhất, chỉ khi kẹt; null = chưa tới ngưỡng. */
  hintVi?: string | null;
  isCompleted?: boolean;
  /**
   * Vòng 7 (C) — khóa dịch song song của guard reason (xem reasonKey trong
   * ExperimentWorkflows.ts). Khi có, card ưu tiên hiển thị lý do đã dịch
   * trong ô hint; khi không có, fallback về hintVi như trước.
   * Kiểu khớp với reasonParams của guard (chứa `| undefined`, xem ghi chú
   * ở WorkflowStepSpec.validationGuard).
   */
  reasonKey?: string;
  reasonParams?: Record<string, number | string | undefined>;
  /**
   * Vòng 10 (3) — khóa dịch song song cho dữ liệu hướng dẫn (mẫu reasonKey
   * Vòng 7). action/instruction ưu tiên dịch qua key, fallback chuỗi Vi.
   * hintKey ưu tiên hơn hintVi/reasonKey trong ô hint (chỉ khi card nhận
   * hintKey — LabViewport3D chỉ truyền khi hint được phép hiện, tức khi
   * kẹt, giữ đúng ngưỡng hiện hint). rhoHintKey (chỉ WF-01 s4) nối thêm
   * sau hint đã dịch, song song với rhoHintSuffix trong hintVi.
   */
  instructionKey?: string;
  instructionParams?: Record<string, number | string | undefined>;
  actionKey?: string;
  actionParams?: Record<string, number | string | undefined>;
  hintKey?: string;
  hintParams?: Record<string, number | string | undefined>;
  rhoHintKey?: string;
  rhoHintParams?: Record<string, number | string | undefined>;
}

export interface GuideNextActionCardProps {
  action: GuideNextAction | null;
  /**
   * Vòng 19 (§6.1): true = pill 1 dòng thu gọn (mặc định); false = full card.
   * Parent tự thu/mở theo trạng thái người dùng (kéo → thu, bí → mở).
   */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  /** Rảnh 5–10 s: pill nhấp nháy nhẹ 1 lần (không tự mở). */
  pulse?: boolean;
  /**
   * Vòng 19 (§4.2): vừa xong một bước — pill hiện "✓ Bước k xong · Bước
   * k+1: …" tối đa 6 s thay cho pill thường; null = không có bước vừa xong.
   */
  doneStep?: { from: number; to: number; title: string } | null;
}

export function GuideNextActionCard({
  action,
  collapsed = false,
  onToggleCollapsed,
  pulse = false,
  doneStep = null,
}: GuideNextActionCardProps) {
  const { t, lang } = useLanguage();
  if (!action) return null;

  // Vòng 15 (B): card hoàn thành tham số hoá theo workflowId nhận từ props
  // (không còn hard-code 'WF-08'); câu hoàn thành theo từng workflow.
  const completedWorkflowId = action.workflowId ?? 'WF-08';
  const COMPLETED_BODY_KEY: Record<string, string> = {
    'WF-08': 'guide.wf08.completedBody',
    'WF-01': 'guide.wf01.completedBody',
    'WF-12': 'guide.wf12.completedBody',
  };
  const completedBodyKey = COMPLETED_BODY_KEY[completedWorkflowId] ?? 'guide.completedBody';
  const stepTitle = t('guide.stepTitle', {
    step: action.stepIndex,
    total: action.totalSteps,
    title: lang === 'en' && action.titleEn ? action.titleEn : action.titleVi,
  });

  // Vòng 19 (§6.1): pill "xong bước" — ưu tiên cao nhất khi vừa xong bước.
  if (doneStep && !action.isCompleted) {
    return (
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="max-w-[320px] rounded-full bg-[#061122]/92 backdrop-blur-xl border border-emerald-400/60 px-3 py-1.5 shadow-xl text-left flex items-center gap-2 cursor-pointer"
        role="status"
        aria-label={t('guide.doneStepPill', doneStep)}
      >
        <span className="text-xs text-emerald-300 font-bold leading-snug truncate">
          {t('guide.doneStepPill', doneStep)}
        </span>
        <span className="text-[10px] text-slate-400 shrink-0">▾</span>
      </button>
    );
  }

  // Vòng 19 (§6.1): pill 1 dòng thu gọn (mặc định) — không che viewport.
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-expanded={false}
        aria-label={stepTitle}
        className={`max-w-[320px] rounded-full px-3 py-1.5 shadow-xl text-left flex items-center gap-2 cursor-pointer backdrop-blur-xl border ${
          action.isCompleted
            ? 'bg-[#061122]/92 border-emerald-400/60'
            : 'bg-[#061122]/92 border-cyan-400/50'
        } ${pulse ? 'animate-pulse' : ''}`}
        role="status"
      >
        <span
          className={`text-xs font-bold leading-snug truncate ${
            action.isCompleted ? 'text-emerald-300' : 'text-cyan-200'
          }`}
        >
          {action.isCompleted
            ? t('guide.completedTitle', { workflow: completedWorkflowId })
            : stepTitle}
        </span>
        <span className="text-[10px] text-slate-400 shrink-0" aria-hidden="true">
          ▾ {t('guide.pillExpand')}
        </span>
      </button>
    );
  }

  if (action.isCompleted) {
    return (
      <div
        className="w-[300px] rounded-xl bg-[#061122]/92 backdrop-blur-xl border border-emerald-400/60 px-3 py-2.5 shadow-xl text-left"
        role="status"
        aria-label={t('guide.completedAria')}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
            {t('guide.completedTitle', { workflow: completedWorkflowId })}
          </div>
          {onToggleCollapsed ? (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-expanded={true}
              aria-label={t('guide.pillCollapse')}
              className="text-[10px] text-slate-400 hover:text-white px-1.5 py-0.5 rounded bg-white/10 cursor-pointer shrink-0"
            >
              ▴ {t('guide.pillCollapse')}
            </button>
          ) : null}
        </div>
        <div className="text-xs text-slate-100 font-semibold mt-0.5">
          {t(completedBodyKey)}
        </div>
      </div>
    );
  }

  // Ngữ nghĩa ô hint theo engine (hintVi || reasonVi): ưu tiên hintVi khi có;
  // nếu không có hint mà có reasonKey thì hiển thị lý do guard đã dịch.
  // Vòng 10 (3): hintKey ưu tiên nhất (đã dịch); rhoHintKey nối thêm sau
  // hint đã dịch khi có (chỉ WF-01 s4), song song rhoHintSuffix trong hintVi.
  const hintBase = action.hintKey
    ? t(action.hintKey, action.hintParams)
    : (action.hintVi ?? (action.reasonKey ? t(action.reasonKey, action.reasonParams) : null));
  const hintText =
    hintBase && action.rhoHintKey
      ? `${hintBase} ${t(action.rhoHintKey, action.rhoHintParams)}`
      : hintBase;
  const actionVerb = action.actionKey ? t(action.actionKey, action.actionParams) : action.actionVerbVi;
  const instruction = action.instructionKey
    ? t(action.instructionKey, action.instructionParams)
    : action.instructionVi;

  return (
    <div
      className="w-[300px] rounded-xl bg-[#061122]/92 backdrop-blur-xl border border-cyan-400/50 px-3 py-2.5 shadow-xl text-left"
      role="status"
      aria-label={t('guide.aria', { step: action.stepIndex, total: action.totalSteps })}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
          {stepTitle}
        </div>
        {onToggleCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={true}
            aria-label={t('guide.pillCollapse')}
            className="text-[10px] text-slate-400 hover:text-white px-1.5 py-0.5 rounded bg-white/10 cursor-pointer shrink-0"
          >
            ▴ {t('guide.pillCollapse')}
          </button>
        ) : null}
      </div>
      <div className="text-[13px] text-white font-bold leading-snug mt-1">
        {actionVerb}
      </div>
      <div className="text-xs text-slate-300 leading-snug mt-0.5">
        <RichMathText text={instruction} />
      </div>
      <div className="text-[11px] text-slate-400 leading-snug mt-1.5 border-t border-white/10 pt-1.5">
        {t('guide.keysHelp')}
      </div>
      {hintText ? (
        <div className="text-xs text-amber-300 leading-snug mt-1.5 border-t border-white/15 pt-1.5">
          {t('guide.hintLabel')} <RichMathText text={hintText} />
        </div>
      ) : null}
    </div>
  );
}
