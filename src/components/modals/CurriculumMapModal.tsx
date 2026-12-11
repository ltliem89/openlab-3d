/**
 * Vòng 16 §4 (INT-11) — Modal bảng đối chiếu chương trình (GDPT 2018 ↔ NGSS).
 *
 * Đọc dữ liệu lazy từ src/data/curriculumMap.ts (15 dòng). Lazy-load theo
 * mẫu PrivacyPolicyModal (Vòng 15) để không vào chunk chính.
 *
 * GHI RÕ TRONG UI (bắt buộc): banner "CHỜ GIÁO VIÊN DUYỆT — chưa phải tuyên
 * bố đạt chuẩn" + trạng thái chờ duyệt trên mọi dòng. Dòng chưa có mã NGSS
 * hiển thị "chưa đối chiếu" (không bịa mã). Không có cơ chế duyệt trong app
 * ở vòng này — giáo viên duyệt ngoài app, trạng thái đổi ở vòng sau.
 */
import React from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { EXPERIMENT_WORKFLOWS } from '../../experiments/ExperimentWorkflows';
import { CURRICULUM_MAP } from '../../data/curriculumMap';

export interface CurriculumMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  /**
   * Vòng 19 (§6.8): modal không chặn → nút thu nhỏ thành pill (Z3), bấm để
   * mở lại. Không truyền = không có nút thu nhỏ (hành vi cũ).
   */
  onMinimize?: () => void;
  /**
   * Vòng 64 (F1): nút "Bắt đầu bài" ở mỗi dòng — App nhận callback này,
   * phát CustomEvent 'openlab:start-workflow' cho viewport (nơi duy nhất
   * sở hữu engine) rồi đóng modal. Modal KHÔNG import engine (tránh 2 bản
   * sao singleton ở chunk lazy). Không truyền = chỉ xem bảng (hành vi cũ).
   */
  onSelectWorkflow?: (workflowId: string) => void;
}

export const CurriculumMapModal: React.FC<CurriculumMapModalProps> = ({
  isOpen,
  onClose,
  onMinimize,
  onSelectWorkflow,
}) => {
  const { t, lang } = useLanguage();
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('curriculum.title')}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[#0B172A] border-2 border-[#38BDF8]/60 rounded-[16px] shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden text-white flex flex-col max-h-[92vh]"
      >
        <div className="px-5 py-3.5 bg-[#071B3B]/80 border-b border-white/20 flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-base sm:text-lg font-extrabold text-white">{t('curriculum.title')}</h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {onMinimize ? (
              <button data-hand-clickable="curriculum-minimize"
                type="button"
                onClick={onMinimize}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label={t('layout.minimize')}
                title={t('layout.minimize')}
              >
                <span className="text-sm font-black leading-none">—</span>
              </button>
            ) : null}
            <button data-hand-clickable="curriculum-close"
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label={t('curriculum.closeLabel')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4 text-sm leading-relaxed">
          <p className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/40 text-amber-100 font-bold">
            {t('curriculum.banner')}
          </p>

          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left text-slate-300 border-b border-white/20">
                <th className="py-1.5 pr-2 font-semibold">{t('curriculum.workflow')}</th>
                <th className="py-1.5 pr-2 font-semibold">{t('curriculum.gdpt')}</th>
                <th className="py-1.5 pr-2 font-semibold">{t('curriculum.ngss')}</th>
                <th className="py-1.5 font-semibold">{t('curriculum.status')}</th>
              </tr>
            </thead>
            <tbody>
              {CURRICULUM_MAP.map((row) => {
                const def = EXPERIMENT_WORKFLOWS[row.workflowId];
                const title = def
                  ? lang === 'en'
                    ? def.titleEn
                    : def.titleVi
                  : row.workflowId;
                return (
                  <tr key={row.workflowId} className="border-b border-white/10 align-top">
                    <td className="py-2 pr-2">
                      <span className="font-bold text-white">{row.workflowId}</span>
                      <span className="block text-xs text-slate-300">{title}</span>
                      {/* Vòng 64 (F1): mở bài từ bảng đối chiếu — mọi dòng
                          cùng 1 nút tham số row.workflowId (startWorkflow
                          trả false với id lạ, không đổi trạng thái). Key
                          workflow-select vào allowlist con trỏ-tay V53. */}
                      <button
                        type="button"
                        data-hand-clickable="workflow-select"
                        onClick={() => onSelectWorkflow?.(row.workflowId)}
                        className="mt-1.5 px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs font-bold hover:bg-sky-500/30 cursor-pointer"
                      >
                        {t('curriculum.startWorkflow')}
                      </button>
                    </td>
                    <td className="py-2 pr-2 text-slate-200">{row.gdptLessonVi}</td>
                    <td className="py-2 pr-2">
                      {row.ngssCode ? (
                        <>
                          <span className="font-bold text-[#7DD3FC]">{row.ngssCode}</span>
                          <span className="block text-xs text-slate-300">{row.ngssTitle}</span>
                        </>
                      ) : (
                        <span className="italic text-slate-400">{t('curriculum.notMapped')}</span>
                      )}
                    </td>
                    <td className="py-2">
                      <span className="text-xs font-bold text-amber-300">{t('curriculum.pending')}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p className="text-xs text-slate-400">{t('curriculum.source')}</p>
        </div>
      </div>
    </div>
  );
};
