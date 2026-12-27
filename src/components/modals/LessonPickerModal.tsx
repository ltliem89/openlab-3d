/**
 * Đợt 0 khung chọn bài (27/12/2026): khối → chủ đề → bài.
 * Modal nạp lười; chọn bài mới dynamic-import LessonSpec rồi phát
 * 'openlab:start-workflow' như CurriculumMapModal (App không import
 * engine/barrel experiments). Neo KNTT CHƯA KIỂM CHỨNG sách in.
 */
import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { KHTN9_LESSON_INDEX, KHTN9_TOPICS } from '../../lessons/lessonIndexKhtn9';
import { lessonPickerEnabled } from '../../lessons/lessonTypes';

export interface LessonPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectWorkflow?: (workflowId: string) => void;
}

export const LessonPickerModal: React.FC<LessonPickerModalProps> = ({ isOpen, onClose, onSelectWorkflow }) => {
  const [grade, setGrade] = useState<number>(9);
  const [topicId, setTopicId] = useState<string>('all');
  const lessons = useMemo(
    () => KHTN9_LESSON_INDEX.filter((l) => l.grade === grade && (topicId === 'all' || l.topicId === topicId)),
    [grade, topicId],
  );
  if (!isOpen || !lessonPickerEnabled()) return null;

  const pick = async (lessonId: string, workflowRef?: string) => {
    const { loadLessonSpec } = await import('../../lessons/lessonSpecsKhtn9');
    const spec = await loadLessonSpec(lessonId);
    const wf = spec?.workflowRef ?? workflowRef;
    if (wf) onSelectWorkflow?.(wf);
    onClose();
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
        <div className="px-5 py-3 flex gap-2 flex-wrap">
          {[9].map((g) => (
            <button key={g} type="button" onClick={() => setGrade(g)}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${grade === g ? 'bg-sky-500' : 'bg-white/10'}`}>
              KHTN {g}
            </button>
          ))}
          <button type="button" onClick={() => setTopicId('all')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${topicId === 'all' ? 'bg-sky-500' : 'bg-white/10'}`}>Mọi chủ đề</button>
          {KHTN9_TOPICS.map((t) => (
            <button key={t.topicId} type="button" onClick={() => setTopicId(t.topicId)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${topicId === t.topicId ? 'bg-sky-500' : 'bg-white/10'}`}>{t.titleVi}</button>
          ))}
        </div>
        <div className="px-5 pb-5 overflow-y-auto flex flex-col gap-2">
          {lessons.map((l) => (
            <button key={l.lessonId} type="button" onClick={() => void pick(l.lessonId, l.workflowRef)}
              className="text-left px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer">
              <div className="font-bold">Bài {l.lessonNo}. {l.titleVi}</div>
              <div className="text-xs text-white/60">
                {l.kind === 'lab' ? 'Thí nghiệm' : l.kind === 'observe' ? 'Quan sát' : 'Lí thuyết'} · {l.anchorNoteVi} · chờ giáo viên duyệt
              </div>
            </button>
          ))}
          {lessons.length === 0 && <div className="text-white/60 text-sm">Chưa có bài mẫu cho lựa chọn này.</div>}
        </div>
      </div>
    </div>
  );
};
