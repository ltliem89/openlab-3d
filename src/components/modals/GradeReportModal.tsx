/**
 * Vòng 16 §3 (C-20) — Modal báo cáo chấm điểm tự động từ LabEventLog.
 *
 * Vòng 70 (C-20 D2/D3): nhận `attempts` (lịch sử lần thử từ
 * gradeAccumulator, viewport truyền qua listAttempts) thay vì cửa sổ
 * 50 event; chấm bằng gradeAttemptFromAccumulator. Báo cáo dạy được:
 * lý do FAIL đã dịch theo ngôn ngữ hiện tại, khái niệm khoa học của
 * bước, phân biệt "Chưa làm" / "Đã thử nhưng chưa đạt", chú thích
 * WF-04 bước 1 dùng điểm thật của hàng (row.score).
 *
 * Lazy-load theo mẫu PrivacyPolicyModal (Vòng 15) để không vào chunk chính.
 *
 * Xuất PDF mặc định là window.print — KHÔNG thêm jsPDF. Nút "In báo cáo"
 * in toàn trang; style @media print kèm theo chỉ hiện thẻ báo cáo
 * (class grade-report-print) để bản in gọn.
 *
 * GHI RÕ TRONG UI (bắt buộc): điểm là "tham khảo theo rubric của phòng
 * lab, giáo viên duyệt" + cờ "rubric đã được duyệt ngày 27/11/2026" —
 * rubric đã được người dùng duyệt số (Vòng 24). Không tuyên bố điểm chính thức.
 */
import React, { useMemo, useState } from 'react';
import { X, Printer } from 'lucide-react';
import { formatLocalizedNumber, useLanguage } from '../../i18n/LanguageContext';
import { EXPERIMENT_WORKFLOWS } from '../../experiments/ExperimentWorkflows';
import { SOCRATIC_MISCONCEPTIONS_PRESET } from '../../domain/cognitiveTopology';
import { gradeAttemptFromAccumulator } from '../../packaging/autoGrader';
import type { AttemptAcc } from '../../packaging/gradeAccumulator';

export interface GradeReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  /**
   * Vòng 19 (§6.8): modal không chặn → nút thu nhỏ thành pill (Z3), bấm để
   * mở lại. Không truyền = không có nút thu nhỏ (hành vi cũ).
   */
  onMinimize?: () => void;
  /** Workflow cần chấm; null = chưa có bài nào đang chạy. */
  workflowId: string | null;
  /** Lịch sử lần thử của workflow (cũ → mới) từ gradeAccumulator. */
  attempts: AttemptAcc[];
}

export const GradeReportModal: React.FC<GradeReportModalProps> = ({
  isOpen,
  onClose,
  onMinimize,
  workflowId,
  attempts,
}) => {
  const { t, lang } = useLanguage();
  // null = lần thử mới nhất; học sinh bấm chip để xem lần cũ.
  const [selectedAttemptIndex, setSelectedAttemptIndex] = useState<
    number | null
  >(null);

  const selectedAttempt =
    attempts.find((a) => a.attemptIndex === selectedAttemptIndex) ??
    attempts[attempts.length - 1] ??
    null;

  const report = useMemo(
    () =>
      workflowId && selectedAttempt
        ? gradeAttemptFromAccumulator(selectedAttempt)
        : null,
    [workflowId, selectedAttempt],
  );

  if (!isOpen) return null;

  const def = workflowId ? EXPERIMENT_WORKFLOWS[workflowId] : undefined;
  const title = def ? (lang === 'en' ? def.titleEn : def.titleVi) : workflowId ?? '';

  const misconceptionLabel = (condition: string): string => {
    const entry = SOCRATIC_MISCONCEPTIONS_PRESET.find(
      (m) => m.triggerCondition === condition,
    );
    if (!entry) return condition;
    return lang === 'en' ? entry.hazardTitleEn : entry.hazardTitleVi;
  };

  // Vòng 70 (D3): lý do FAIL hiện bản dịch theo ngôn ngữ hiện tại; key
  // lạ (t trả lại chính key) thì hiện chữ vi gốc của guard.
  const failReasonText = (detail: {
    key: string;
    params: Record<string, number | string>;
    vi: string;
  }): string => {
    if (!detail.key) return detail.vi;
    const translated = t(detail.key, detail.params);
    return translated === detail.key ? detail.vi : translated;
  };

  const stepConcept = (stepIndex: number): string => {
    const step = def?.steps.find((s) => s.stepIndex === stepIndex);
    if (!step) return '';
    // Bỏ dấu $ của LaTeX khi hiện text thuần (chưa render KaTeX ở modal).
    return step.scientificConceptVi.replace(/\$/g, '');
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('grade.title')}
    >
      {/* Vòng 16 §3: chỉ in thẻ báo cáo, ẩn phần còn lại của trang. */}
      <style>{`@media print { body * { visibility: hidden !important; } .grade-report-print, .grade-report-print * { visibility: visible !important; } .grade-report-print { position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; max-height: none !important; border: none !important; } }`}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        className="grade-report-print w-full max-w-2xl bg-[#0B172A] border-2 border-[#38BDF8]/60 rounded-[16px] shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden text-white flex flex-col max-h-[92vh]"
      >
        <div className="px-5 py-3.5 bg-[#071B3B]/80 border-b border-white/20 flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-base sm:text-lg font-extrabold text-white">{t('grade.title')}</h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {onMinimize ? (
              <button data-hand-clickable="grade-minimize"
                type="button"
                onClick={onMinimize}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label={t('layout.minimize')}
                title={t('layout.minimize')}
              >
                <span className="text-sm font-black leading-none">—</span>
              </button>
            ) : null}
            <button data-hand-clickable="grade-close"
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label={t('grade.closeLabel')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4 text-sm leading-relaxed">
          {!workflowId ? (
            <p className="text-slate-200">{t('grade.noWorkflow')}</p>
          ) : !report || !selectedAttempt ? (
            <p className="text-slate-200">{t('grade.noEvents')}</p>
          ) : (
            <>
              <p className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/40 text-amber-100">
                {t('grade.referenceNote')}{' '}
                <strong>{t('grade.rubricApproved')}</strong>
              </p>

              <section>
                <h3 className="text-sm font-extrabold text-[#7DD3FC]">
                  {workflowId} — {title}
                </h3>
                {attempts.length > 1 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {attempts.map((a) => (
                      <button data-hand-clickable="grade-attempt"
                        key={a.attemptIndex}
                        type="button"
                        aria-pressed={a.attemptIndex === selectedAttempt.attemptIndex}
                        onClick={() => setSelectedAttemptIndex(a.attemptIndex)}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                          a.attemptIndex === selectedAttempt.attemptIndex
                            ? 'bg-[#38BDF8] text-slate-950 border-[#38BDF8]'
                            : 'bg-white/10 text-slate-200 border-white/25 hover:bg-white/20'
                        }`}
                      >
                        {t('grade.attempt', { k: a.attemptIndex })}
                      </button>
                    ))}
                  </div>
                )}
                <p className="mt-2 flex items-baseline gap-2">
                  <span className="text-slate-300">{t('grade.score')}:</span>
                  <span className="text-3xl font-extrabold text-white">
                    {report.score}
                    <span className="text-lg text-slate-300"> / 100</span>
                  </span>
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {t('grade.eventsNote', {
                    k: report.attemptIndex,
                    n: report.eventsUsed,
                  })}
                </p>
                {report.feedbackCount > 0 && (
                  <p className="text-xs text-slate-300 mt-1">
                    {t('grade.feedbackNotCounted', { n: report.feedbackCount })}
                  </p>
                )}
              </section>

              <section>
                <h3 className="text-sm font-extrabold text-[#7DD3FC]">{t('grade.step')}</h3>
                <table className="w-full mt-2 text-sm border-collapse">
                  <thead>
                    <tr className="text-left text-slate-300 border-b border-white/20">
                      <th className="py-1 pr-2 font-semibold">{t('grade.step')}</th>
                      <th className="py-1 pr-2 font-semibold">{t('grade.weight')}</th>
                      <th className="py-1 pr-2 font-semibold">{t('grade.fails')}</th>
                      <th className="py-1 font-semibold">{t('grade.stepScore')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.perStep.map((row) => (
                      <tr key={row.stepIndex} className="border-b border-white/10 align-top">
                        <td className="py-1.5 pr-2">
                          {row.stepIndex}{' '}
                          <span className="text-xs text-slate-400">
                            (
                            {!row.attempted
                              ? t('grade.notAttempted')
                              : row.passed
                                ? t('grade.passed')
                                : t('grade.triedNotPassed')}
                            )
                          </span>
                          {row.failReasonDetails.length > 0 && (
                            <div className="mt-1 text-xs text-slate-300">
                              <span className="font-semibold text-slate-200">
                                {t('grade.failReasons')}
                              </span>
                              <ul className="list-disc pl-4 mt-0.5 space-y-0.5">
                                {row.failReasonDetails.map((d, i) => (
                                  <li key={`${d.key}-${i}`}>{failReasonText(d)}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {row.attempted && !row.passed && stepConcept(row.stepIndex) && (
                            <p className="mt-1 text-xs text-slate-400">
                              <span className="font-semibold text-slate-300">
                                {t('grade.concept')}
                              </span>{' '}
                              {stepConcept(row.stepIndex)}
                            </p>
                          )}
                          {workflowId === 'WF-04' &&
                            row.stepIndex === 1 &&
                            row.attempted &&
                            !row.passed && (
                              <p className="mt-1 text-xs text-amber-200">
                                {t('grade.wf04Note', {
                                  score: formatLocalizedNumber(row.score, 2, lang),
                                })}
                              </p>
                            )}
                        </td>
                        <td className="py-1.5 pr-2">{row.weight.toFixed(1)}</td>
                        <td className="py-1.5 pr-2">
                          {row.failReasons.length === 0 ? '—' : row.failReasons.length}
                        </td>
                        <td className="py-1.5 font-semibold">{row.score.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              {report.deductions.length > 0 && (
                <section>
                  <h3 className="text-sm font-extrabold text-[#7DD3FC]">
                    {t('grade.deductions')}
                  </h3>
                  <ul className="mt-1 space-y-1 text-slate-200">
                    {report.deductions.map((d, i) => (
                      <li key={`${d.kind}-${i}`}>
                        {d.kind === 'misconception'
                          ? `${t('grade.misconception')}: ${d.label.split(', ').map(misconceptionLabel).join(', ')}`
                          : d.kind === 'hint'
                            ? `${t('grade.hint')} × ${d.count}`
                            : `${t('grade.meniscus')} × ${d.count}`}{' '}
                        <strong className="text-[#FF647C]">{d.amount}</strong>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-white/20 flex justify-end gap-2 shrink-0">
          <button data-hand-clickable="grade-print"
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-slate-950 text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {t('grade.print')}
          </button>
        </div>
      </div>
    </div>
  );
};
