/**
 * Khung chọn bài (đợt 0 + đợt 1 KHTN 9, 27/12/2026): khối → chủ đề → bài,
 * KHTN 9 đủ 51 bài, KHTN 8 đủ 47 bài, KHTN 7 đủ 42 bài, KHTN 6 đủ 55 bài, Vật lí 10 đủ 34 bài; bài chưa có workflow thật bị khóa, không giả vờ chạy.
 * Modal nạp lười; chọn bài dynamic-import LessonSpec rồi App nạp sẵn
 * thiết bị của bài lên bàn theo benchLayout + phát start-workflow
 * (App không import engine/barrel experiments). Bàn đang có đồ thì
 * xác nhận thay bộ thiết bị. Neo KNTT CHƯA KIỂM CHỨNG sách in.
 */
import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { KHTN9_LESSON_INDEX, KHTN9_TOPICS } from '../../lessons/lessonIndexKhtn9';
import { KHTN8_LESSON_INDEX, KHTN8_TOPICS } from '../../lessons/lessonIndexKhtn8';
import { KHTN7_LESSON_INDEX, KHTN7_TOPICS } from '../../lessons/lessonIndexKhtn7';
import { KHTN6_LESSON_INDEX, KHTN6_TOPICS } from '../../lessons/lessonIndexKhtn6';
import { VL10_LESSON_INDEX, VL10_TOPICS } from '../../lessons/lessonIndexVl10';
import { lessonPickerEnabled, type LessonSpec } from '../../lessons/lessonTypes';

export interface LessonPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Bàn đang có thiết bị: chọn bài sẽ thay bộ thiết bị, cần xác nhận. */
  benchHasEquipment?: boolean;
  onSelectLesson?: (spec: LessonSpec) => void;
}

export const LessonPickerModal: React.FC<LessonPickerModalProps> = ({ isOpen, onClose, benchHasEquipment, onSelectLesson }) => {
  const [grade, setGrade] = useState<number>(9);
  const [topicId, setTopicId] = useState<string>('all');
  // Đợt 3A tương tác dễ: mặc định chỉ bài làm được ngay + tìm kiếm;
  // nhãn kỹ thuật/neo sách nằm trong thông tin giáo viên.
  const [onlyRunnable, setOnlyRunnable] = useState(true);
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState<{ lessonId: string; titleVi: string } | null>(null);
  const index = grade === 10 ? VL10_LESSON_INDEX : grade === 6 ? KHTN6_LESSON_INDEX : grade === 7 ? KHTN7_LESSON_INDEX : grade === 8 ? KHTN8_LESSON_INDEX : KHTN9_LESSON_INDEX;
  const topics = grade === 10 ? VL10_TOPICS : grade === 6 ? KHTN6_TOPICS : grade === 7 ? KHTN7_TOPICS : grade === 8 ? KHTN8_TOPICS : KHTN9_TOPICS;
  const lessons = useMemo(
    () => index.filter((l) =>
      l.grade === grade
      && (topicId === 'all' || l.topicId === topicId)
      && (!onlyRunnable || Boolean(l.workflowRef))
      && (query.trim() === '' || `bài ${l.lessonNo} ${l.titleVi}`.toLowerCase().includes(query.trim().toLowerCase()))),
    [grade, topicId, onlyRunnable, query, index],
  );
  if (!isOpen || !lessonPickerEnabled()) return null;

  // Chọn bài = nạp sẵn đúng thiết bị của bài lên bàn theo bố trí khai
  // báo trong LessonSpec (user chốt 27/12 21:23). Bàn đang có đồ thì
  // hỏi xác nhận thay bộ thiết bị trước, không xóa lặng lẽ.
  const pick = async (lessonId: string, titleVi: string) => {
    if (benchHasEquipment && pending?.lessonId !== lessonId) {
      setPending({ lessonId, titleVi });
      return;
    }
    const spec = grade === 10
      ? await (await import('../../lessons/lessonSpecsVl10')).loadLessonSpecVl10(lessonId)
      : grade === 6
        ? await (await import('../../lessons/lessonSpecsKhtn6')).loadLessonSpecKhtn6(lessonId)
      : grade === 7
        ? await (await import('../../lessons/lessonSpecsKhtn7')).loadLessonSpecKhtn7(lessonId)
      : grade === 8
        ? await (await import('../../lessons/lessonSpecsKhtn8')).loadLessonSpecKhtn8(lessonId)
        : await (await import('../../lessons/lessonSpecsKhtn9')).loadLessonSpec(lessonId);
    setPending(null);
    if (spec) onSelectLesson?.(spec);
    else onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onClose} role="dialog" aria-modal="true" aria-label="Chọn bài học">
      <div onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#0B172A] border-2 border-[#38BDF8]/60 rounded-[16px] text-white flex flex-col max-h-[92vh]">
        <div className="px-5 py-3.5 bg-[#071B3B]/80 border-b border-white/20 flex items-center justify-between">
          <h2 className="text-base font-extrabold">Chọn bài học</h2>
          <button type="button" onClick={onClose} aria-label="Đóng"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className="px-5 py-3 flex gap-2 flex-wrap items-center">
          <input value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bài…" aria-label="Tìm bài"
            className="px-3 py-1.5 rounded-lg bg-white/10 text-white placeholder:text-white/50 outline-none" />
          <button type="button" onClick={() => setOnlyRunnable((v) => !v)}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${onlyRunnable ? 'bg-emerald-500' : 'bg-white/10'}`}>
            Bài làm được ngay
          </button>
          {[6, 7, 8, 9, 10].map((g) => (<button key={g} type="button" onClick={() => { setGrade(g); setTopicId('all'); }} className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${grade === g ? 'bg-sky-500' : 'bg-white/10'}`}>{g === 10 ? 'Vật lí 10' : `KHTN ${g}`}</button>))}
          <button type="button" onClick={() => setTopicId('all')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${topicId === 'all' ? 'bg-sky-500' : 'bg-white/10'}`}>Mọi chủ đề</button>
          {topics.map((t) => (
            <button key={t.topicId} type="button" onClick={() => setTopicId(t.topicId)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${topicId === t.topicId ? 'bg-sky-500' : 'bg-white/10'}`}>{t.titleVi}</button>
          ))}
        </div>
        {pending && (
          <div className="mx-5 mb-3 px-4 py-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-sm flex flex-wrap items-center gap-2">
            <span className="flex-1">Thay thiết bị trên bàn bằng bộ của bài “{pending.titleVi}”?</span>
            <button type="button" onClick={() => void pick(pending.lessonId, pending.titleVi)}
              className="px-3 py-1.5 rounded-lg bg-amber-500 font-bold cursor-pointer">Thay bộ thiết bị</button>
            <button type="button" onClick={() => setPending(null)}
              className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">Giữ nguyên bàn</button>
          </div>
        )}
        <div className="px-5 pb-5 overflow-y-auto flex flex-col gap-2">
          {lessons.map((l) => {
            const runnable = Boolean(l.workflowRef);
            const readinessVi = l.readiness === 'ready-now' ? 'Mô phỏng được ngay'
              : l.readiness === 'needs-equipment' ? 'Cần thêm thiết bị' : 'Lý thuyết/mô hình';
            return (
            <div key={l.lessonId} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <button type="button" disabled={!runnable}
                onClick={() => void pick(l.lessonId, l.titleVi)}
                className={`text-left w-full ${runnable ? 'cursor-pointer' : 'cursor-not-allowed'}`}>
                <div className="font-bold">Bài {l.lessonNo}. {l.titleVi}</div>
                <div className={`text-[13px] ${runnable ? 'text-emerald-300' : 'text-white/60'}`}>
                  {runnable ? 'Làm thí nghiệm ngay · thiết bị bố trí sẵn' : 'Sắp có'}
                </div>
              </button>
              <details className="mt-1 text-xs text-white/50">
                <summary className="cursor-pointer">Thông tin giáo viên</summary>
                <div>{readinessVi} · {l.anchorNoteVi} · {l.status === 'draft' ? 'bản nháp' : 'chờ giáo viên duyệt'}{l.noteVi ? ` · ${l.noteVi}` : ''}</div>
              </details>
            </div>
            );
          })}
          {lessons.length === 0 && <div className="text-white/60 text-sm">Chưa có bài mẫu cho lựa chọn này.</div>}
        </div>
      </div>
    </div>
  );
};
