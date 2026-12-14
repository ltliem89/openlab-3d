/**
 * Bảng tiến độ lớp trực tiếp — phía GIÁO VIÊN (làn C).
 *
 * App mở/đóng panel qua props {open, onClose}; panel không tự gắn vào
 * mô phỏng học sinh. Khi mở và đã có buổi học, polling POST /api/classroom
 * {action:'board'} mỗi ~3 giây; đóng panel / hết hạn buổi thì dừng polling.
 * Lỗi mạng giữ nguyên dữ liệu cũ + hiện chỉ báo, không xoá lưới.
 *
 * Mã lớp + khóa giáo viên lưu sessionStorage (mất khi đóng tab) để giáo
 * viên mở lại panel không phải nhập lại. Khóa che mặc định, chỉ hiện khi
 * bấm nút hiện — tránh lộ khi chiếu máy chiếu.
 *
 * Chuỗi hiển thị qua t() khóa classroom.* (bảng i18n do làn tích hợp bổ
 * sung; danh sách khóa + bản dịch đề xuất nằm trong báo cáo bàn giao).
 * Thống kê/lọc/CSV nằm ở src/classroom/boardStats.ts (thuần, test được).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  buildCsv,
  deriveState,
  filterAndSortStudents,
  formatRemaining,
  progressRatio,
  remainingMs,
  secondsSinceUpdate,
  summarize,
  toMs,
  type BoardFilter,
  type BoardResponse,
  type ClassroomStorage,
  type ClassroomStudent,
  type CreateSessionResponse,
  type DerivedState,
  type TimestampLike,
} from '../../classroom/boardStats';

export interface TeacherBoardPanelProps {
  /** App quyết định mở/đóng; đóng thì polling dừng ngay. */
  open: boolean;
  onClose: () => void;
}

interface TeacherSession {
  classCode: string;
  teacherKey: string;
  expiresAt: TimestampLike;
  storage: ClassroomStorage;
}

const TEACHER_STORAGE_KEY = 'ol3d_classroom_teacher_v1';
const POLL_INTERVAL_MS = 3000;

type ApiResult<T> = T | { ok: false; error: string };

async function postClassroom<T extends { ok: true }>(
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<ApiResult<T>> {
  const response = await fetch('/api/classroom', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data: unknown = await response.json().catch(() => null);
  if (data && typeof data === 'object' && 'ok' in data) {
    return data as ApiResult<T>;
  }
  return { ok: false, error: `HTTP ${response.status}` };
}

function loadSavedCredentials(): { classCode: string; teacherKey: string } | null {
  try {
    const raw = window.sessionStorage.getItem(TEACHER_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof (parsed as { classCode?: unknown }).classCode === 'string' &&
      typeof (parsed as { teacherKey?: unknown }).teacherKey === 'string'
    ) {
      const { classCode, teacherKey } = parsed as { classCode: string; teacherKey: string };
      if (classCode && teacherKey) return { classCode, teacherKey };
    }
  } catch {
    // sessionStorage không dùng được: giáo viên nhập tay như thường.
  }
  return null;
}

function saveCredentials(classCode: string, teacherKey: string): void {
  try {
    window.sessionStorage.setItem(
      TEACHER_STORAGE_KEY,
      JSON.stringify({ classCode, teacherKey }),
    );
  } catch {
    // Không lưu được thì thôi, buổi học vẫn chạy trong panel hiện tại.
  }
}

function clearCredentials(): void {
  try {
    window.sessionStorage.removeItem(TEACHER_STORAGE_KEY);
  } catch {
    // Bỏ qua.
  }
}

const STATE_BADGE_CLASS: Record<DerivedState, string> = {
  working: 'bg-sky-500/15 text-sky-300 border-sky-400/40',
  stuck: 'bg-amber-500/15 text-amber-300 border-amber-400/50',
  done: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40',
  offline: 'bg-slate-500/15 text-slate-400 border-slate-500/40',
  joined: 'bg-slate-500/15 text-slate-300 border-slate-400/40',
};

const STATE_BAR_CLASS: Record<DerivedState, string> = {
  working: 'bg-sky-400',
  stuck: 'bg-amber-400',
  done: 'bg-emerald-400',
  offline: 'bg-slate-500',
  joined: 'bg-slate-400',
};

const FILTERS: readonly { id: BoardFilter; labelKey: string }[] = [
  { id: 'all', labelKey: 'classroom.filterAll' },
  { id: 'stuck', labelKey: 'classroom.filterStuck' },
  { id: 'done', labelKey: 'classroom.filterDone' },
  { id: 'offline', labelKey: 'classroom.filterOffline' },
];

export function TeacherBoardPanel({ open, onClose }: TeacherBoardPanelProps) {
  const { t } = useLanguage();
  const [session, setSession] = useState<TeacherSession | null>(null);
  const [students, setStudents] = useState<ClassroomStudent[]>([]);
  const [busy, setBusy] = useState<'create' | 'rejoin' | 'close' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pollError, setPollError] = useState(false);
  const [lastOkAt, setLastOkAt] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState<'code' | 'key' | null>(null);
  const [filter, setFilter] = useState<BoardFilter>('all');
  const [query, setQuery] = useState('');
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [rejoinCode, setRejoinCode] = useState('');
  const [rejoinKey, setRejoinKey] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const pollInFlightRef = useRef(false);
  const restoreAttemptedRef = useRef(false);
  const copiedTimerRef = useRef<number | null>(null);

  const remaining = session ? remainingMs(session.expiresAt, nowMs) : null;
  const expired = remaining !== null && remaining <= 0;

  const fetchBoard = useCallback(
    async (target: TeacherSession, signal?: AbortSignal): Promise<boolean> => {
      if (pollInFlightRef.current) return false;
      pollInFlightRef.current = true;
      try {
        const result = await postClassroom<BoardResponse>(
          { action: 'board', classCode: target.classCode, teacherKey: target.teacherKey },
          signal,
        );
        if (result.ok) {
          setStudents(Array.isArray(result.students) ? result.students : []);
          setSession((prev) =>
            prev && prev.classCode === target.classCode
              ? { ...prev, expiresAt: result.expiresAt, storage: result.storage }
              : prev,
          );
          setPollError(false);
          setLastOkAt(Date.now());
          return true;
        }
        setPollError(true);
        return false;
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') setPollError(true);
        return false;
      } finally {
        pollInFlightRef.current = false;
      }
    },
    [],
  );

  // Mở panel lần đầu: nếu sessionStorage còn mã+khóa thì tự mở lại bảng
  // buổi đang chạy; sai/hết hạn thì xoá bản lưu và để giáo viên nhập tay.
  useEffect(() => {
    if (!open || session || restoreAttemptedRef.current) return;
    restoreAttemptedRef.current = true;
    const saved = loadSavedCredentials();
    if (!saved) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const result = await postClassroom<BoardResponse>(
          { action: 'board', classCode: saved.classCode, teacherKey: saved.teacherKey },
          controller.signal,
        );
        if (result.ok) {
          setSession({ ...saved, expiresAt: result.expiresAt, storage: result.storage });
          setStudents(Array.isArray(result.students) ? result.students : []);
          setLastOkAt(Date.now());
        } else {
          clearCredentials();
        }
      } catch {
        // Lỗi mạng lúc khôi phục: giữ bản lưu, giáo viên bấm mở lại bảng.
        setRejoinCode(saved.classCode);
        setRejoinKey(saved.teacherKey);
      }
    })();
    return () => controller.abort();
  }, [open, session]);

  // Polling ~3 giây khi panel mở + có buổi + chưa hết hạn.
  useEffect(() => {
    if (!open || !session || expired) return;
    const controller = new AbortController();
    void fetchBoard(session, controller.signal);
    const timer = window.setInterval(() => {
      void fetchBoard(session);
    }, POLL_INTERVAL_MS);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
    // session.expiresAt/storage đổi mỗi lần poll thành công; chỉ phụ thuộc
    // danh tính buổi (mã lớp) để không dựng lại interval liên tục.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, session?.classCode, expired, fetchBoard]);

  // Nhịp 1 giây cho đếm ngược hết hạn + "cập nhật x giây trước".
  useEffect(() => {
    if (!open || !session) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, session]);

  useEffect(
    () => () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  const summary = useMemo(() => summarize(students, nowMs), [students, nowMs]);
  const visibleStudents = useMemo(
    () => filterAndSortStudents(students, { filter, query, nowMs }),
    [students, filter, query, nowMs],
  );

  if (!open) return null;

  const copyText = async (text: string, which: 'code' | 'key') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(which);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setCopied(null), 2000);
  };

  const handleCreate = async () => {
    setBusy('create');
    setActionError(null);
    setNotice(null);
    try {
      const result = await postClassroom<CreateSessionResponse>({ action: 'create' });
      if (result.ok) {
        const next: TeacherSession = {
          classCode: result.classCode,
          teacherKey: result.teacherKey,
          expiresAt: result.expiresAt,
          storage: result.storage,
        };
        setSession(next);
        setStudents([]);
        setShowKey(false);
        setConfirmingClose(false);
        saveCredentials(next.classCode, next.teacherKey);
      } else {
        setActionError(result.error);
      }
    } catch {
      setActionError(t('classroom.networkError'));
    } finally {
      setBusy(null);
    }
  };

  const handleRejoin = async () => {
    const classCode = rejoinCode.trim();
    const teacherKey = rejoinKey.trim();
    if (!classCode || !teacherKey) {
      setActionError(t('classroom.rejoinMissing'));
      return;
    }
    setBusy('rejoin');
    setActionError(null);
    setNotice(null);
    try {
      const result = await postClassroom<BoardResponse>({
        action: 'board',
        classCode,
        teacherKey,
      });
      if (result.ok) {
        setSession({ classCode, teacherKey, expiresAt: result.expiresAt, storage: result.storage });
        setStudents(Array.isArray(result.students) ? result.students : []);
        setLastOkAt(Date.now());
        setShowKey(false);
        setConfirmingClose(false);
        saveCredentials(classCode, teacherKey);
      } else {
        setActionError(result.error);
      }
    } catch {
      setActionError(t('classroom.networkError'));
    } finally {
      setBusy(null);
    }
  };

  const handleCloseSession = async () => {
    if (!session) return;
    setBusy('close');
    setActionError(null);
    try {
      const result = await postClassroom<{ ok: true }>({
        action: 'close',
        classCode: session.classCode,
        teacherKey: session.teacherKey,
      });
      if (result.ok) {
        setSession(null);
        setStudents([]);
        setConfirmingClose(false);
        setPollError(false);
        clearCredentials();
        setNotice(t('classroom.sessionClosed'));
      } else {
        setActionError(result.error);
        setConfirmingClose(false);
      }
    } catch {
      setActionError(t('classroom.networkError'));
      setConfirmingClose(false);
    } finally {
      setBusy(null);
    }
  };

  const handleExportCsv = () => {
    if (!session) return;
    const blob = new Blob([buildCsv(students, Date.now())], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `bang-tien-do-${session.classCode}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const expiryTimeText = (() => {
    if (!session) return '';
    const ms = toMs(session.expiresAt);
    if (Number.isNaN(ms)) return '';
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  })();

  const updatedAgoText = (student: ClassroomStudent): string => {
    const seconds = secondsSinceUpdate(student, nowMs);
    if (seconds === null) return t('classroom.updatedUnknown');
    if (seconds < 60) return t('classroom.updatedSecondsAgo', { seconds });
    return t('classroom.updatedMinutesAgo', { minutes: Math.floor(seconds / 60) });
  };

  const inputClass =
    'w-full rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-400';
  const primaryBtnClass =
    'inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-base font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50';
  const ghostBtnClass =
    'inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800/70 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-sky-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={t('classroom.panelTitle')}
    >
      <div className="w-full max-w-6xl rounded-2xl border border-slate-700 bg-[#0B1930] shadow-2xl">
        {/* Đầu panel */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-700/70 px-5 py-4">
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-50">
            <Users className="h-6 w-6 text-sky-400" aria-hidden />
            {t('classroom.panelTitle')}
          </h2>
          <button
            type="button"
            data-hand-clickable="classroom-close-panel"
            onClick={onClose}
            className={ghostBtnClass}
            aria-label={t('classroom.closePanel')}
          >
            <X className="h-5 w-5" aria-hidden />
            {t('classroom.closePanel')}
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          {notice && (
            <p className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-base text-emerald-200">
              {notice}
            </p>
          )}
          {actionError && (
            <p
              role="alert"
              className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-base text-rose-200"
            >
              {t('classroom.actionFailed', { error: actionError })}
            </p>
          )}

          {!session && (
            <div className="grid gap-4 md:grid-cols-2">
              <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                <h3 className="text-lg font-semibold text-slate-50">
                  {t('classroom.createTitle')}
                </h3>
                <p className="mt-1 text-sm text-slate-400">{t('classroom.createHint')}</p>
                <button
                  type="button"
                  data-hand-clickable="classroom-create"
                  onClick={() => void handleCreate()}
                  disabled={busy !== null}
                  className={`${primaryBtnClass} mt-4`}
                >
                  {busy === 'create' ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                  ) : (
                    <Plus className="h-5 w-5" aria-hidden />
                  )}
                  {t('classroom.createButton')}
                </button>
              </section>

              <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                <h3 className="text-lg font-semibold text-slate-50">
                  {t('classroom.rejoinTitle')}
                </h3>
                <p className="mt-1 text-sm text-slate-400">{t('classroom.rejoinHint')}</p>
                <div className="mt-3 space-y-2">
                  <input
                    className={inputClass}
                    value={rejoinCode}
                    onChange={(e) => setRejoinCode(e.target.value)}
                    placeholder={t('classroom.classCodePlaceholder')}
                    aria-label={t('classroom.classCodeLabel')}
                    autoComplete="off"
                  />
                  <input
                    className={inputClass}
                    type="password"
                    value={rejoinKey}
                    onChange={(e) => setRejoinKey(e.target.value)}
                    placeholder={t('classroom.teacherKeyPlaceholder')}
                    aria-label={t('classroom.teacherKeyLabel')}
                    autoComplete="off"
                  />
                </div>
                <button
                  type="button"
                  data-hand-clickable="classroom-rejoin"
                  onClick={() => void handleRejoin()}
                  disabled={busy !== null}
                  className={`${primaryBtnClass} mt-4`}
                >
                  {busy === 'rejoin' ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                  ) : (
                    <RefreshCw className="h-5 w-5" aria-hidden />
                  )}
                  {t('classroom.rejoinButton')}
                </button>
              </section>
            </div>
          )}

          {session && (
            <>
              {/* Mã lớp to để chiếu + khóa giáo viên che mặc định */}
              <section className="rounded-xl border border-sky-400/30 bg-slate-900/50 p-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium tracking-wide text-slate-400 uppercase">
                      {t('classroom.classCodeLabel')}
                    </p>
                    <p className="mt-1 font-mono text-6xl font-extrabold tracking-[0.2em] text-slate-50 select-all">
                      {session.classCode}
                    </p>
                    <p className="mt-1 text-sm text-slate-400">{t('classroom.joinHint')}</p>
                  </div>
                  <button
                    type="button"
                    data-hand-clickable="classroom-copy-code"
                    onClick={() => void copyText(session.classCode, 'code')}
                    className={ghostBtnClass}
                  >
                    <Copy className="h-4 w-4" aria-hidden />
                    {copied === 'code' ? t('classroom.copied') : t('classroom.copyCode')}
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-700/70 pt-4">
                  <span className="text-sm font-medium text-slate-400">
                    {t('classroom.teacherKeyLabel')}:
                  </span>
                  <span className="font-mono text-base text-slate-100">
                    {showKey ? session.teacherKey : '••••••••'}
                  </span>
                  <button
                    type="button"
                    data-hand-clickable="classroom-toggle-key"
                    onClick={() => setShowKey((v) => !v)}
                    className={ghostBtnClass}
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" aria-hidden />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden />
                    )}
                    {showKey ? t('classroom.hideKey') : t('classroom.showKey')}
                  </button>
                  <button
                    type="button"
                    data-hand-clickable="classroom-copy-key"
                    onClick={() => void copyText(session.teacherKey, 'key')}
                    className={ghostBtnClass}
                  >
                    <Copy className="h-4 w-4" aria-hidden />
                    {copied === 'key' ? t('classroom.copied') : t('classroom.copyKey')}
                  </button>
                </div>
                <p className="mt-2 flex items-start gap-2 text-sm text-amber-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  {t('classroom.teacherKeyWarning')}
                </p>

                <p className="mt-3 text-sm text-slate-400">
                  {expired
                    ? t('classroom.sessionExpired')
                    : remaining !== null
                      ? t('classroom.expiresIn', {
                          remaining: formatRemaining(remaining),
                          time: expiryTimeText,
                        })
                      : t('classroom.expiresAt', { time: expiryTimeText })}
                </p>
              </section>

              {session.storage === 'memory' && (
                <p
                  role="alert"
                  className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-4 py-3 text-base text-amber-200"
                >
                  <span className="font-semibold">{t('classroom.memoryStorageTitle')}</span>{' '}
                  {t('classroom.memoryStorageHint')}
                </p>
              )}

              {pollError && !expired && (
                <p
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-base text-rose-200"
                >
                  <WifiOff className="h-5 w-5 shrink-0" aria-hidden />
                  {lastOkAt !== null
                    ? t('classroom.pollErrorWithData', {
                        seconds: Math.max(0, Math.floor((nowMs - lastOkAt) / 1000)),
                      })
                    : t('classroom.pollErrorNoData')}
                </p>
              )}

              {/* Tổng quan */}
              <section
                aria-label={t('classroom.summaryTitle')}
                className="grid grid-cols-2 gap-3 lg:grid-cols-4"
              >
                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-sm text-slate-400">{t('classroom.summaryJoined')}</p>
                  <p className="mt-1 text-3xl font-bold text-slate-50">{summary.total}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {t('classroom.summaryBreakdown', {
                      working: summary.working,
                      stuck: summary.stuck,
                      offline: summary.offline,
                      joined: summary.joined,
                    })}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-sm text-slate-400">{t('classroom.summaryDone')}</p>
                  <p className="mt-1 text-3xl font-bold text-emerald-300">
                    {Math.round(summary.donePercent)}%
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    {t('classroom.summaryDoneCount', { done: summary.done, total: summary.total })}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-sm text-slate-400">{t('classroom.summaryTopStuck')}</p>
                  {summary.topStuck ? (
                    <>
                      <p className="mt-1 truncate text-xl font-bold text-amber-300">
                        {summary.topStuck.workflowTitle ?? summary.topStuck.workflowId}
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        {t('classroom.summaryTopStuckDetail', {
                          step: summary.topStuck.stepIndex,
                          count: summary.topStuck.count,
                        })}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xl font-bold text-slate-300">
                      {t('classroom.summaryNoStuck')}
                    </p>
                  )}
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <p className="text-sm text-slate-400">{t('classroom.summaryAverageScore')}</p>
                  <p className="mt-1 text-3xl font-bold text-slate-50">
                    {summary.averageScore === null
                      ? '—'
                      : summary.averageScore.toLocaleString(undefined, {
                          maximumFractionDigits: 2,
                        })}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
                    {t('classroom.summaryScoredCount', { count: summary.scoredCount })}
                  </p>
                </div>
              </section>

              {/* Lọc + tìm */}
              <div className="flex flex-wrap items-center gap-2">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-hand-clickable={`classroom-filter-${item.id}`}
                    onClick={() => setFilter(item.id)}
                    aria-pressed={filter === item.id}
                    className={
                      filter === item.id
                        ? 'rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white'
                        : 'rounded-full border border-slate-600 bg-slate-800/70 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-sky-400'
                    }
                  >
                    {t(item.labelKey)}
                  </button>
                ))}
                <label className="relative ml-auto min-w-52 flex-1 sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden
                  />
                  <input
                    className={`${inputClass} pl-9`}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t('classroom.searchPlaceholder')}
                    aria-label={t('classroom.searchPlaceholder')}
                  />
                </label>
              </div>

              {/* Lưới cả lớp */}
              {students.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-700 px-4 py-10 text-center text-lg text-slate-400">
                  {t('classroom.emptyBoard')}
                </p>
              ) : visibleStudents.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-700 px-4 py-10 text-center text-lg text-slate-400">
                  {t('classroom.emptyFilter')}
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {visibleStudents.map((student, index) => {
                    const derived = deriveState(student, nowMs);
                    const percent = Math.round(progressRatio(student) * 100);
                    return (
                      <li
                        key={`${student.displayName}-${student.joinedAt}-${index}`}
                        className="rounded-xl border border-slate-700 bg-slate-900/50 p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 truncate text-lg font-bold text-slate-50">
                            {student.displayName}
                          </p>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${STATE_BADGE_CLASS[derived]}`}
                          >
                            {derived === 'done' && (
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                            )}
                            {derived === 'offline' && (
                              <WifiOff className="h-3.5 w-3.5" aria-hidden />
                            )}
                            {t(`classroom.state.${derived}`)}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm text-slate-400">
                          {student.workflowTitle ??
                            student.workflowId ??
                            t('classroom.noWorkflowYet')}
                        </p>
                        <div className="mt-3 flex items-center justify-between text-sm text-slate-300">
                          <span>
                            {typeof student.stepIndex === 'number' &&
                            typeof student.totalSteps === 'number'
                              ? t('classroom.stepOf', {
                                  step:
                                    student.state === 'done'
                                      ? student.totalSteps
                                      : Math.min(student.stepIndex, student.totalSteps),
                                  total: student.totalSteps,
                                })
                              : '—'}
                          </span>
                          <span className="font-semibold">{percent}%</span>
                        </div>
                        <div
                          className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-700/70"
                          role="progressbar"
                          aria-valuenow={percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={student.displayName}
                        >
                          <div
                            className={`h-full rounded-full transition-all ${STATE_BAR_CLASS[derived]}`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300">
                          <span>
                            {t('classroom.scoreLabel')}:{' '}
                            <strong className="text-slate-50">
                              {typeof student.score === 'number' &&
                              Number.isFinite(student.score)
                                ? student.score.toLocaleString(undefined, {
                                    maximumFractionDigits: 2,
                                  })
                                : '—'}
                            </strong>
                          </span>
                          <span>
                            {t('classroom.attemptsLabel')}:{' '}
                            <strong className="text-slate-50">
                              {typeof student.attempts === 'number' ? student.attempts : '—'}
                            </strong>
                          </span>
                        </div>
                        {student.state === 'stuck' && student.stuckReason && (
                          <p className="mt-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-sm text-amber-200">
                            {t('classroom.stuckAt', { reason: student.stuckReason })}
                          </p>
                        )}
                        <p className="mt-2 text-xs text-slate-500">{updatedAgoText(student)}</p>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Hành động cuối panel */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-700/70 pt-4">
                <button
                  type="button"
                  data-hand-clickable="classroom-export-csv"
                  onClick={handleExportCsv}
                  disabled={students.length === 0}
                  className={ghostBtnClass}
                >
                  <Download className="h-4 w-4" aria-hidden />
                  {t('classroom.exportCsv')}
                </button>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  {confirmingClose ? (
                    <>
                      <span className="text-sm font-medium text-rose-300">
                        {t('classroom.closeSessionConfirm')}
                      </span>
                      <button
                        type="button"
                        data-hand-clickable="classroom-close-session-confirm"
                        onClick={() => void handleCloseSession()}
                        disabled={busy !== null}
                        className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                      >
                        {busy === 'close' && (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        )}
                        {t('classroom.closeSessionYes')}
                      </button>
                      <button
                        type="button"
                        data-hand-clickable="classroom-close-session-cancel"
                        onClick={() => setConfirmingClose(false)}
                        disabled={busy !== null}
                        className={ghostBtnClass}
                      >
                        {t('classroom.closeSessionNo')}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-hand-clickable="classroom-close-session"
                      onClick={() => setConfirmingClose(true)}
                      disabled={busy !== null}
                      className="inline-flex items-center gap-2 rounded-lg border border-rose-400/50 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      {t('classroom.closeSession')}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
