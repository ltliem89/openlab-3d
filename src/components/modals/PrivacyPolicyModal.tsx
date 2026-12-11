/**
 * Vòng 15 (C) — Modal chính sách dữ liệu (INT-33), chỉ đọc.
 *
 * Hai dạng dùng chung một modal:
 * - variant 'policy': bản tóm tắt có cấu trúc, mở từ link "Chính sách dữ
 *   liệu" trong XapiPanel. Bản đầy đủ ở docs/privacy/CHINH_SACH_DU_LIEU.md
 *   (tiếng Việt) và docs/privacy/PRIVACY_POLICY.md (English).
 * - variant 'consent': cổng đồng ý camera — hiện lần đầu bật camera (chưa
 *   có cờ ol3d_camera_consent_v1). Đồng ý → onConsent(true) (App ghi cờ
 *   rồi bật camera); không đồng ý → onConsent(false) (giữ tắt + toast).
 *   Vòng 40 (N-2): nút Đồng ý bị khóa cho tới khi tick checkbox xác nhận
 *   của phụ huynh / người giám hộ (cờ chỉ ghi khi có xác nhận phụ huynh).
 *
 * Nội dung trong app là tóm tắt — mọi câu chữ qua key privacy.* (vi/en).
 * Lazy-load theo mẫu các modal Vòng 7 (A) để không vào chunk chính.
 */
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  variant?: 'policy' | 'consent';
  /** Chỉ dùng cho variant 'consent': true = đồng ý, false = không đồng ý. */
  onConsent?: (agreed: boolean) => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  variant = 'policy',
  onConsent,
}) => {
  const { t } = useLanguage();
  // Vòng 40 (N-2): xác nhận RIÊNG của phụ huynh / người giám hộ — cờ đồng ý
  // chỉ được ghi khi ô này đã tick. Reset mỗi lần mở modal để học sinh sau
  // (máy dùng chung) không thừa hưởng tick của người trước.
  const [parentConfirmed, setParentConfirmed] = useState(false);
  useEffect(() => {
    if (isOpen) setParentConfirmed(false);
  }, [isOpen]);
  if (!isOpen) return null;

  const sections: { titleKey: string; bodyKey: string }[] = [
    { titleKey: 'privacy.storedTitle', bodyKey: 'privacy.storedBody' },
    { titleKey: 'privacy.sentTitle', bodyKey: 'privacy.sentBody' },
    { titleKey: 'privacy.cameraTitle', bodyKey: 'privacy.cameraBody' },
    { titleKey: 'privacy.deleteTitle', bodyKey: 'privacy.deleteBody' },
  ];

  return (
    <div
      className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('privacy.title')}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#0B172A] border-2 border-[#38BDF8]/60 rounded-[16px] shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden text-white flex flex-col max-h-[92vh]"
      >
        <div className="px-5 py-3.5 bg-[#071B3B]/80 border-b border-white/20 flex items-center justify-between gap-3 shrink-0">
          <h2 className="text-base sm:text-lg font-extrabold text-white">
            {variant === 'consent' ? t('privacy.consentTitle') : t('privacy.title')}
          </h2>
          <button data-hand-clickable="privacy-close"
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label={t('privacy.closeLabel')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4 text-sm leading-relaxed">
          {variant === 'consent' && (
            <p className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/40 text-amber-100">
              {t('privacy.consentBody')}
            </p>
          )}

          {variant === 'consent' && (
            <label className="p-3 rounded-xl bg-sky-500/10 border border-sky-400/40 flex items-start gap-2.5 cursor-pointer">
              <input data-hand-clickable="privacy-parent-confirm"
                type="checkbox"
                checked={parentConfirmed}
                onChange={(e) => setParentConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 shrink-0 accent-[#1E6BFF] cursor-pointer"
              />
              <span className="text-sky-100">{t('privacy.parentConfirmLabel')}</span>
            </label>
          )}

          {sections.map((s) => (
            <section key={s.titleKey}>
              <h3 className="text-sm font-extrabold text-[#7DD3FC]">{t(s.titleKey)}</h3>
              <p className="text-slate-200 mt-0.5">{t(s.bodyKey)}</p>
            </section>
          ))}

          <p className="text-xs text-slate-400 border-t border-white/10 pt-3">
            {t('privacy.reviewNote')}
          </p>
          <p className="text-xs text-slate-400">{t('privacy.fullDocNote')}</p>
        </div>

        <div className="px-5 py-3 border-t border-white/10 flex items-center justify-end gap-2 shrink-0">
          {variant === 'consent' ? (
            <>
              <button data-hand-clickable="privacy-consent-disagree"
                type="button"
                onClick={() => onConsent?.(false)}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-bold text-white cursor-pointer"
              >
                {t('privacy.consentDisagree')}
              </button>
              <button data-hand-clickable="privacy-consent-agree"
                type="button"
                disabled={!parentConfirmed}
                onClick={() => parentConfirmed && onConsent?.(true)}
                className="px-4 py-2 rounded-lg bg-[#1E6BFF] hover:bg-[#2563EB] text-sm font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('privacy.consentAgree')}
              </button>
            </>
          ) : (
            <button data-hand-clickable="privacy-close"
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#1E6BFF] hover:bg-[#2563EB] text-sm font-bold text-white cursor-pointer"
            >
              {t('privacy.closeLabel')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
