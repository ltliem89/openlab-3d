/**
 * Bảng tiến độ lớp trực tiếp — LÀN B: panel học sinh vào lớp.
 *
 * Panel gọn, không tự che mô phỏng: App quyết định mở/đóng và vị trí
 * (prop `open`/`onClose`). Mọi chuỗi qua t() với key namespace
 * `classroom.*` (làn tích hợp thêm chuỗi vi/en; t() nhận key tự do nên
 * thiếu key chỉ render tạm chính key, không vỡ build).
 *
 * Nút bấm có data-hand-clickable theo mẫu GĐ1 để tay ảo bấm được.
 * Ô nhập mã/tên vẫn cần bàn phím thật (tay ảo không gõ chữ).
 */
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { LOCALE_BY_LANG, useLanguage } from '../../i18n/LanguageContext';
import {
  getClassroomSnapshot,
  isValidClassCode,
  isValidDisplayName,
  joinClass,
  leaveClass,
  normalizeClassCode,
  restoreClassroomSession,
  subscribeClassroom,
  CLASS_CODE_LENGTH,
  DISPLAY_NAME_MAX_LENGTH,
  type ClassroomConnection,
  type ClassroomErrorCode,
} from '../../classroom/classroomClient';

export interface ClassroomJoinPanelProps {
  /** false = ẩn hẳn (App giữ trạng thái mở/đóng). Mặc định true. */
  open?: boolean;
  /** Có truyền thì panel hiện nút đóng (data-hand-clickable="classroom-close"). */
  onClose?: () => void;
  /** Theo theme của App; mặc định true (thẻ tối đọc được trên nền mô phỏng). */
  isDarkMode?: boolean;
  className?: string;
}

const ERROR_KEY: Record<ClassroomErrorCode, string> = {
  'invalid-code': 'classroom.errorInvalidCode',
  'invalid-name': 'classroom.errorInvalidName',
  'not-found': 'classroom.errorNotFound',
  expired: 'classroom.errorExpired',
  network: 'classroom.errorNetwork',
  server: 'classroom.errorServer',
};

const STATUS_KEY: Partial<Record<ClassroomConnection, string>> = {
  connecting: 'classroom.statusConnecting',
  connected: 'classroom.statusConnected',
  offline: 'classroom.statusOffline',
  expired: 'classroom.statusExpired',
};

const STATUS_DOT: Partial<Record<ClassroomConnection, string>> = {
  connecting: 'bg-amber-300',
  connected: 'bg-emerald-400',
  offline: 'bg-red-400',
  expired: 'bg-slate-400',
};

export function ClassroomJoinPanel({
  open = true,
  onClose,
  isDarkMode = true,
  className,
}: ClassroomJoinPanelProps) {
  const { lang, t } = useLanguage();
  const snapshot = useSyncExternalStore(
    subscribeClassroom,
    getClassroomSnapshot,
    getClassroomSnapshot,
  );
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [errorCode, setErrorCode] = useState<ClassroomErrorCode | null>(null);
  const [joining, setJoining] = useState(false);

  // Tải lại trang cùng tab: nối lại phiên cũ trong sessionStorage nếu còn hạn.
  useEffect(() => {
    restoreClassroomSession();
  }, []);

  // Buổi hết hạn: giữ sẵn tên để vào lớp mới khỏi gõ lại.
  useEffect(() => {
    if (snapshot.connection === 'expired' && snapshot.session) {
      setName((prev) => prev || snapshot.session!.displayName);
    }
  }, [snapshot.connection, snapshot.session]);

  if (!open) return null;

  const { connection, session } = snapshot;
  const inClass = session !== null && connection !== 'expired' && connection !== 'idle';
  const statusKey = STATUS_KEY[connection];

  const handleJoin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (joining) return;
    if (!isValidClassCode(code)) {
      setErrorCode('invalid-code');
      return;
    }
    if (!isValidDisplayName(name)) {
      setErrorCode('invalid-name');
      return;
    }
    setErrorCode(null);
    setJoining(true);
    try {
      const result = await joinClass(code, name);
      if (!result.ok) setErrorCode(result.code);
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = () => {
    leaveClass();
    setErrorCode(null);
  };

  const cardClass = isDarkMode
    ? 'bg-slate-900/95 border-white/20 text-slate-100'
    : 'bg-white/95 border-slate-300 text-slate-900';
  const inputClass = isDarkMode
    ? 'bg-slate-800 border-white/25 text-white placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';
  const mutedClass = isDarkMode ? 'text-slate-300' : 'text-slate-600';

  return (
    <section
      aria-label={t('classroom.title')}
      className={`w-[320px] max-w-[calc(100vw-2rem)] rounded-xl border shadow-xl p-3 ${cardClass} ${className ?? ''}`}
    >
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-extrabold flex-1">{t('classroom.title')}</h2>
        {statusKey && (
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-1 text-[11px] font-bold ${mutedClass}`}
          >
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full ${STATUS_DOT[connection] ?? 'bg-slate-400'}`}
            />
            {t(statusKey)}
          </span>
        )}
        {onClose && (
          <button
            data-hand-clickable="classroom-close"
            type="button"
            onClick={onClose}
            aria-label={t('classroom.close')}
            title={t('classroom.close')}
            className="h-6 px-1.5 rounded-[5px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[10.5px] font-extrabold flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            {t('classroom.close')}
          </button>
        )}
      </div>

      <p className={`mt-1.5 text-[11px] leading-snug ${mutedClass}`}>
        {t('classroom.privacy')}
      </p>

      {inClass && session ? (
        <div className="mt-2.5">
          <p className="text-[12px] font-bold">
            {t('classroom.joinedAs', {
              name: session.displayName,
              code: session.classCode,
            })}
          </p>
          <p className={`mt-0.5 text-[11px] ${mutedClass}`}>
            {t('classroom.expiresAt', {
              time: new Intl.DateTimeFormat(LOCALE_BY_LANG[lang], {
                hour: '2-digit',
                minute: '2-digit',
              }).format(session.expiresAt),
            })}
          </p>
          {connection === 'offline' && (
            <p className="mt-1 text-[11px] font-bold text-red-400" role="alert">
              {t('classroom.offlineHint')}
            </p>
          )}
          <button
            data-hand-clickable="classroom-leave"
            type="button"
            onClick={handleLeave}
            className="mt-2.5 w-full px-2.5 py-1.5 rounded-[6px] bg-amber-500/25 hover:bg-amber-500/45 border border-amber-300/80 text-amber-100 text-[12px] font-extrabold cursor-pointer transition-colors"
          >
            {t('classroom.leave')}
          </button>
        </div>
      ) : (
        <form onSubmit={handleJoin} className="mt-2.5 flex flex-col gap-2">
          {connection === 'expired' && (
            <p className="text-[11px] font-bold text-amber-400" role="alert">
              {t('classroom.expiredHint')}
            </p>
          )}
          <label className="flex flex-col gap-0.5">
            <span className={`text-[11px] font-bold ${mutedClass}`}>
              {t('classroom.codeLabel')}
            </span>
            <input
              value={code}
              onChange={(e) =>
                setCode(normalizeClassCode(e.target.value).slice(0, CLASS_CODE_LENGTH))
              }
              placeholder={t('classroom.codePlaceholder')}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className={`px-2 py-1.5 rounded-[6px] border text-[14px] font-mono font-extrabold tracking-[0.3em] uppercase outline-none focus:border-sky-400 ${inputClass}`}
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className={`text-[11px] font-bold ${mutedClass}`}>
              {t('classroom.nameLabel')}
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, DISPLAY_NAME_MAX_LENGTH))}
              placeholder={t('classroom.namePlaceholder')}
              autoComplete="name"
              className={`px-2 py-1.5 rounded-[6px] border text-[13px] font-bold outline-none focus:border-sky-400 ${inputClass}`}
            />
          </label>
          {errorCode && (
            <p className="text-[11px] font-bold text-red-400" role="alert">
              {t(ERROR_KEY[errorCode])}
            </p>
          )}
          <button
            data-hand-clickable="classroom-join"
            type="submit"
            disabled={joining}
            className="px-2.5 py-1.5 rounded-[6px] bg-[#1E6BFF] hover:bg-[#1552C7] disabled:opacity-60 border border-white/35 text-white text-[12px] font-extrabold cursor-pointer transition-colors"
          >
            {joining ? t('classroom.joining') : t('classroom.join')}
          </button>
        </form>
      )}
    </section>
  );
}

export default ClassroomJoinPanel;
