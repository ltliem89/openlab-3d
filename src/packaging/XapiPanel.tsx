/**
 * OPENLAB 3D — Vòng 6 (B): Panel xAPI (emitter + outbox).
 *
 * Panel nhỏ, gọn, thu gọn/mở rộng được, đặt góc dưới-trái (cạnh panel camera
 * tay ở góc dưới-phải). Giáo viên nhập tên + email 1 lần để ghi xAPI; tên /
 * email chỉ dùng để ghi xAPI, không dùng cho mục đích khác.
 *
 * - Thiếu actor: sự kiện chỉ xếp hàng chờ (không gửi), panel hiện số chờ.
 * - Outbox local tối đa 500 statement (FIFO), có nút "Xuất file JSON" + "Xóa".
 * - LRS: 2 ô nhập URL + Basic Auth token, mặc định trống; chỉ khi điền đủ
 *   mới hiện nút "Gửi tới LRS". Token chỉ giữ trong phiên nhập (không lưu
 *   localStorage), không log ra console.
 * - Mục "Cần nhà trường cung cấp" liệt kê 5 mục để nối LTI Advantage ở vòng sau.
 */

import React, { useEffect, useState } from 'react';
import {
  LTI_PREREQUISITES,
  XAPI_OUTBOX_MAX_STATEMENTS,
  clearActor,
  clearOutbox,
  exportOutboxAsJson,
  flushPendingEventsToOutbox,
  loadActor,
  loadLrsUrl,
  loadOutbox,
  loadPendingEvents,
  saveActor,
  saveLrsUrl,
  sendOutboxToLrs,
  type XapiOutboxEntry,
} from '../packaging/xapiEmitter';
import {
  readLtiLaunchParams,
  type LtiLaunchParams,
} from '../packaging/ltiLaunchParams';
import { useLanguage } from '../i18n/LanguageContext';
// Vòng 19 (§6.3): trạng thái mở/thu ghi vào ol3d_annotations_v1 (chung với
// lựa chọn chú thích; không PII).
// Vòng 21: ghi qua updateAnnotationPrefs (ghi gộp) + đồng bộ qua event,
// không còn tự đọc-ghi toàn bộ object.
import {
  loadAnnotationPrefs,
  updateAnnotationPrefs,
  subscribeAnnotationPrefs,
} from '../components/layout/annotationPrefs';

export interface XapiPanelProps {
  /** Vòng 10 (4): true khi App đang giữ session LTI đã xác thực. */
  ltiConnected?: boolean;
  /** Vòng 10 (4): ngắt kết nối LMS — App xóa cờ localStorage + ẩn badge
   * (cookie HttpOnly không xóa được từ JS, tự hết hạn sau 4 giờ). */
  onDisconnectLti?: () => void;
  /** Vòng 15 (C): mở modal chính sách dữ liệu (từ App). */
  onOpenPrivacyPolicy?: () => void;
  /** Vòng 16 §4 (INT-11): mở modal bảng đối chiếu chương trình (từ App). */
  onOpenCurriculumMap?: () => void;
}

export const XapiPanel: React.FC<XapiPanelProps> = ({
  ltiConnected = false,
  onDisconnectLti,
  onOpenPrivacyPolicy,
  onOpenCurriculumMap,
}) => {
  const { t } = useLanguage();
  // Vòng 19 (§6.3): mặc định CHỈ chip 32 px ở góc dưới-trái (Z5) — panel
  // 300 px không còn chiếm góc vĩnh viễn; bấm chip để mở đầy đủ.
  const [isOpen, setIsOpen] = useState<boolean>(() => loadAnnotationPrefs().xapiOpen);
  // Vòng 21: đồng bộ khi component khác đổi prefs (ví dụ viewport bấm H).
  useEffect(
    () => subscribeAnnotationPrefs((p) => setIsOpen(p.xapiOpen)),
    [],
  );
  const [actorName, setActorName] = useState<string>('');
  const [actorEmail, setActorEmail] = useState<string>('');
  // Vòng 9 (5): actor LTI không email — giữ account để lưu lại không bị mất.
  const [actorAccount, setActorAccount] = useState<{ homePage: string; name: string } | null>(null);
  const [hasActor, setHasActor] = useState<boolean>(false);
  const [lrsUrl, setLrsUrl] = useState<string>('');
  const [lrsToken, setLrsToken] = useState<string>('');
  const [outbox, setOutbox] = useState<XapiOutboxEntry[]>([]);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [notice, setNotice] = useState<string>('');
  const [showLtiList, setShowLtiList] = useState<boolean>(false);
  // Vòng 7 (D): tham số launch LTI đọc từ URL — CHỈ HIỂN THỊ, chưa xác thực.
  const [ltiParams, setLtiParams] = useState<LtiLaunchParams>({
    user: null,
    course: null,
    present: false,
    rawSearch: '',
  });

  const refresh = () => {
    const actor = loadActor();
    setHasActor(Boolean(actor));
    if (actor) {
      setActorName(actor.name);
      setActorEmail(actor.mbox ?? '');
      setActorAccount(actor.account ?? null);
    }
    setLrsUrl(loadLrsUrl());
    setOutbox(loadOutbox());
    setPendingCount(loadPendingEvents().length);
    setLtiParams(readLtiLaunchParams());
  };

  useEffect(() => {
    refresh();
  }, []);

  const queuedCount = outbox.filter((e) => e.status === 'queued').length;
  const sentCount = outbox.filter((e) => e.status === 'sent').length;
  const failedCount = outbox.filter((e) => e.status === 'failed').length;
  const canSendToLrs = lrsUrl.trim().length > 0 && lrsToken.trim().length > 0;

  const handleSaveActor = () => {
    // Vòng 9 (5): nhập email thì dùng mbox; không nhập mà actor đang là
    // account LTI thì giữ nguyên account (không ép nhập email bịa).
    const email = actorEmail.trim();
    const toSave = email
      ? { name: actorName, mbox: email }
      : actorAccount
        ? { name: actorName, account: actorAccount }
        : { name: actorName, mbox: email };
    if (!saveActor(toSave)) {
      setNotice(t('xapi.invalidActor'));
      return;
    }
    const flushed = flushPendingEventsToOutbox();
    setNotice(
      flushed > 0
        ? t('xapi.savedFlushed', { n: flushed })
        : t('xapi.saved'),
    );
    refresh();
  };

  const handleClearActor = () => {
    clearActor();
    setActorName('');
    setActorEmail('');
    setActorAccount(null);
    setHasActor(false);
    setNotice(t('xapi.clearedActor'));
    refresh();
  };

  const handleExportJson = () => {
    const blob = new Blob([exportOutboxAsJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `openlab3d-xapi-outbox-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(t('xapi.exported', { n: outbox.length }));
  };

  const handleClearOutbox = () => {
    clearOutbox();
    setOutbox([]);
    setNotice(t('xapi.clearedOutbox'));
  };

  const handleSendToLrs = async () => {
    if (!canSendToLrs || isSending) return;
    setIsSending(true);
    setNotice(t('xapi.sendingNotice'));
    saveLrsUrl(lrsUrl);
    // Token chỉ dùng cho lần gửi này, không lưu trữ, không log.
    const summary = await sendOutboxToLrs(lrsUrl, lrsToken);
    setNotice(
      summary.errors.length > 0
        ? t('xapi.sentErr', { s: summary.sent, a: summary.attempted, e: summary.errors[0] })
        : t('xapi.sentOk', { s: summary.sent, a: summary.attempted }),
    );
    setIsSending(false);
    refresh();
  };

  // Vòng 19 (§6.3): thu gọn mặc định — chỉ chip 1 dòng ở Z5 (cao 32 px),
  // chấm màu theo trạng thái (xanh = đã gửi hết, vàng = còn chờ, đỏ = có lỗi).
  if (!isOpen) {
    return (
      <div className="fixed bottom-[164px] left-3 z-50">
        <button
          type="button"
          onClick={() => setIsOpen(updateAnnotationPrefs({ xapiOpen: true }).xapiOpen)}
          aria-expanded={false}
          aria-label={t('xapi.title')}
          title={t('xapi.title')}
          className="h-8 px-2.5 rounded-full border border-cyan-500/40 bg-[#0B1930]/95 text-cyan-200 text-[11.5px] font-bold shadow-[0_0_20px_rgba(6,182,212,0.25)] cursor-pointer flex items-center gap-1.5"
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              failedCount > 0
                ? 'bg-rose-400'
                : queuedCount > 0
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
            }`}
          />
          {t('layout.xapiChip', { q: queuedCount, s: sentCount })}
          {failedCount > 0 ? t('layout.xapiChipFail', { f: failedCount }) : ''}
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-[164px] left-3 z-50 w-[300px] rounded-[12px] border border-cyan-500/40 bg-[#0B1930]/95 p-2 shadow-[0_0_20px_rgba(6,182,212,0.25)] text-slate-200">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-cyan-200">
          {t('xapi.title')}
        </span>
        <button
          type="button"
          onClick={() =>
            setIsOpen(
              updateAnnotationPrefs({
                xapiOpen: !loadAnnotationPrefs().xapiOpen,
              }).xapiOpen,
            )
          }
          className="text-[11px] text-cyan-300 hover:text-white px-1.5 py-0.5 rounded bg-white/10 border border-white/10 cursor-pointer"
        >
          {isOpen ? t('xapi.collapse') : t('xapi.expand', { n: outbox.length })}
        </button>
      </div>
      <p className="text-[10.5px] text-slate-400 mt-1 leading-snug">
        {t('xapi.outbox', { q: queuedCount, s: sentCount, f: failedCount })}
        {pendingCount > 0 ? t('xapi.pending', { n: pendingCount }) : ''}
        {t('xapi.max', { n: XAPI_OUTBOX_MAX_STATEMENTS })}
      </p>

      {isOpen && (
        <div className="mt-2 space-y-2 text-[11.5px]">
          {/* Actor */}
          <div className="rounded-lg bg-black/40 border border-white/10 p-2 space-y-1.5">
            <div className="font-bold text-slate-100">{t('xapi.actorTitle')}</div>
            <p className="text-[10.5px] text-slate-400 leading-snug">
              {t('xapi.actorNote')}
            </p>
            <input
              type="text"
              value={actorName}
              onChange={(e) => setActorName(e.target.value)}
              placeholder={t('xapi.namePh')}
              className="w-full bg-slate-900/80 border border-white/15 rounded-lg px-2 py-1.5 text-slate-100 placeholder:text-slate-500"
            />
            <input
              type="email"
              value={actorEmail}
              onChange={(e) => setActorEmail(e.target.value)}
              placeholder="email@truong.edu.vn"
              className="w-full bg-slate-900/80 border border-white/15 rounded-lg px-2 py-1.5 text-slate-100 placeholder:text-slate-500"
            />
            {actorAccount && !actorEmail.trim() && (
              <p className="text-[10.5px] text-emerald-300 leading-snug">
                {t('xapi.ltiAccount', { name: actorAccount.name, home: actorAccount.homePage })}
              </p>
            )}
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={handleSaveActor}
                className="flex-1 py-1.5 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white font-bold cursor-pointer"
              >
                {t('xapi.saveActor')}
              </button>
              {hasActor && (
                <button
                  type="button"
                  onClick={handleClearActor}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 font-bold cursor-pointer"
                >
                  {t('xapi.clear')}
                </button>
              )}
          </div>
            {!hasActor && (
              <p className="text-[10.5px] text-amber-300 leading-snug">
                {t('xapi.noActor')}
              </p>
            )}
          </div>

          {/* LRS */}
          <div className="rounded-lg bg-black/40 border border-white/10 p-2 space-y-1.5">
            <div className="font-bold text-slate-100">{t('xapi.lrsTitle')}</div>
            <input
              type="url"
              value={lrsUrl}
              onChange={(e) => setLrsUrl(e.target.value)}
              placeholder="https://lrs.truong.edu.vn/xapi/statements"
              className="w-full bg-slate-900/80 border border-white/15 rounded-lg px-2 py-1.5 text-slate-100 placeholder:text-slate-500"
            />
            <input
              type="password"
              value={lrsToken}
              onChange={(e) => setLrsToken(e.target.value)}
              placeholder={t('xapi.tokenPh')}
              autoComplete="off"
              className="w-full bg-slate-900/80 border border-white/15 rounded-lg px-2 py-1.5 text-slate-100 placeholder:text-slate-500"
            />
            {canSendToLrs && (
              <button
                type="button"
                onClick={handleSendToLrs}
                disabled={isSending || queuedCount + failedCount === 0}
                className="w-full py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold cursor-pointer"
              >
                {isSending ? t('xapi.sending') : t('xapi.sendBtn', { n: queuedCount + failedCount })}
              </button>
            )}
            {!canSendToLrs && (
              <p className="text-[10.5px] text-slate-400 leading-snug">
                {t('xapi.needLrs')}
              </p>
            )}
          </div>

          {/* Outbox */}
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleExportJson}
              disabled={outbox.length === 0}
              className="flex-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 border border-white/10 font-bold cursor-pointer"
            >
              {t('xapi.export')}
            </button>
            <button
              type="button"
              onClick={handleClearOutbox}
              disabled={outbox.length === 0}
              className="flex-1 py-1.5 rounded-lg bg-rose-600/70 hover:bg-rose-500 disabled:opacity-40 text-white font-bold cursor-pointer"
            >
              {t('xapi.clearOutbox')}
            </button>
          </div>
          {/* Vòng 15 (C): link mở modal chính sách dữ liệu (INT-33). */}
          {onOpenPrivacyPolicy && (
            <button
              type="button"
              onClick={onOpenPrivacyPolicy}
              className="mt-2 text-[11px] font-semibold text-sky-400 hover:text-sky-300 underline cursor-pointer"
            >
              {t('privacy.linkLabel')}
            </button>
          )}
          {/* Vòng 16 §4 (INT-11): link mở bảng đối chiếu chương trình. */}
          {onOpenCurriculumMap && (
            <button
              type="button"
              onClick={onOpenCurriculumMap}
              className="mt-2 ml-3 text-[11px] font-semibold text-sky-400 hover:text-sky-300 underline cursor-pointer"
            >
              {t('curriculum.linkLabel')}
            </button>
          )}

          {/* LTI — vòng sau */}
          <div className="rounded-lg bg-black/40 border border-white/10 p-2">
            <button
              type="button"
              onClick={() => setShowLtiList((v) => !v)}
              className="w-full text-left font-bold text-slate-100 cursor-pointer"
            >
              {t('xapi.ltiTitle')} {showLtiList ? '▲' : '▼'}
            </button>
            {showLtiList && (
              <ul className="mt-1.5 space-y-1 text-[10.5px] text-slate-300 leading-snug list-disc list-inside">
                {LTI_PREREQUISITES.map((p) => (
                  <li key={p.key}>
                    <strong className="text-cyan-300">{t(`lti.prereq.${p.key}.label`)}:</strong>{' '}
                    {t(`lti.prereq.${p.key}.note`)}
                  </li>
                ))}
              </ul>
            )}
            {/* Vòng 7 (D): tham số launch LTI từ URL — CHỈ HIỂN THỊ, chưa xác thực,
                không dùng để phân quyền hay ghi điểm. */}
            {ltiParams.present && (
              <div className="mt-2 rounded-lg bg-amber-500/10 border border-amber-400/40 p-2 text-[10.5px] text-amber-200 leading-snug">
                <div className="font-bold">{t('xapi.ltiLaunchTitle')}</div>
                <div>{t('xapi.ltiUser', { v: ltiParams.user ?? t('xapi.none') })}</div>
                <div>{t('xapi.ltiCourse', { v: ltiParams.course ?? t('xapi.none') })}</div>
                <div className="text-amber-300/80">
                  {t('xapi.ltiWarn')}
                </div>
              </div>
            )}
            {/* Vòng 10 (4): ngắt kết nối LMS — chỉ hiện khi đang kết nối.
                Chỉ xóa cờ localStorage + ẩn badge (App); cookie HttpOnly
                không xóa được từ JS, tự hết hạn sau 4 giờ. */}
            {ltiConnected && onDisconnectLti && (
              <button
                type="button"
                onClick={onDisconnectLti}
                className="mt-2 w-full py-1.5 rounded-lg bg-slate-600/70 hover:bg-slate-500 text-white font-bold cursor-pointer"
              >
                {t('lti.disconnect')}
              </button>
            )}
          </div>

          {notice && (
            <p className="text-[10.5px] text-emerald-300 leading-snug">{notice}</p>
          )}
        </div>
      )}
    </div>
  );
};
