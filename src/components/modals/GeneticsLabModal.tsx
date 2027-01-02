import { useMemo, useState } from 'react';
import {
  buildGeneticsTask, evaluateGeneticsTask,
} from '../../domain/geneticsCore';

/**
 * Đợt 4 KHTN 9 — mô hình tương tác Sinh học nạp lười (Punnett + chuỗi
 * DNA). HTML thuần, không 3D trong modal: máy yếu chạy được. Kéo thả
 * thẻ hoặc bấm thẻ rồi bấm ô (dự phòng chuột/tay/máy yếu). Mẫu ẩn
 * theo seed mỗi lần mở chống chép đáp án; chấm bằng lõi geneticsCore.
 * Neo KNTT CHƯA KIỂM CHỨNG sách in.
 */
const TITLES_VI: Record<string, string> = {
  'khtn9-bai37-quy-luat-mendel': 'Bài 37. Quy luật Mendel — bảng Punnett',
  'khtn9-bai44-nst-gioi-tinh': 'Bài 44. NST giới tính XX/XY',
  'khtn9-bai45-di-truyen-lien-ket': 'Bài 45. Di truyền liên kết',
  'khtn9-bai38-nucleic-acid-gene': 'Bài 38. Nucleic acid và gene — mạch bổ sung',
  'khtn9-bai39-tai-ban-dna-phien-ma': 'Bài 39. Tái bản DNA và phiên mã',
  'khtn9-bai40-dich-ma': 'Bài 40. Dịch mã',
  'khtn9-bai41-dot-bien-gene': 'Bài 41. Đột biến gene',
  'khtn9-bai36-khai-quat-di-truyen': 'Bài 36. Khái quát di truyền học',
  'khtn9-bai42-nhiem-sac-the': 'Bài 42. Nhiễm sắc thể và bộ NST',
  'khtn9-bai43-nguyen-phan-giam-phan': 'Bài 43. Nguyên phân và giảm phân',
  'khtn9-bai46-dot-bien-nst': 'Bài 46. Đột biến nhiễm sắc thể',
  'khtn9-bai47-di-truyen-voi-con-nguoi': 'Bài 47. Di truyền học với con người',
  'khtn9-bai48-cong-nghe-di-truyen': 'Bài 48. Ứng dụng công nghệ di truyền',
  'khtn9-bai49-tien-hoa-chon-loc': 'Bài 49. Tiến hóa và chọn lọc',
  'khtn9-bai50-co-che-tien-hoa': 'Bài 50. Cơ chế tiến hóa',
};

export function GeneticsLabModal(props: {
  lessonId: string;
  onClose: () => void;
  onPassed: (lessonId: string, seed: number) => void;
}) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const task = useMemo(() => buildGeneticsTask(props.lessonId, seed), [props.lessonId, seed]);
  const [answers, setAnswers] = useState<(string | null)[]>(() => task.expected.map(() => null));
  const [usedTray, setUsedTray] = useState<boolean[]>(() => task.tray.map(() => false));
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [passed, setPassed] = useState(false);

  const reset = (newSeed: number) => {
    setSeed(newSeed);
    const t = buildGeneticsTask(props.lessonId, newSeed);
    setAnswers(t.expected.map(() => null));
    setUsedTray(t.tray.map(() => false));
    setPicked(null); setFeedback(null); setPassed(false);
  };
  const place = (trayIdx: number, slotIdx: number) => {
    if (usedTray[trayIdx]) return;
    const nextAnswers = [...answers];
    const nextUsed = [...usedTray];
    const prev = nextAnswers[slotIdx];
    if (prev !== null) {
      const back = task.tray.findIndex((c, i) => c === prev && nextUsed[i]);
      if (back >= 0) nextUsed[back] = false;
    }
    nextAnswers[slotIdx] = task.tray[trayIdx];
    nextUsed[trayIdx] = true;
    setAnswers(nextAnswers); setUsedTray(nextUsed); setPicked(null);
  };
  const clearSlot = (slotIdx: number) => {
    const prev = answers[slotIdx];
    if (prev === null) return;
    const nextUsed = [...usedTray];
    const back = task.tray.findIndex((c, i) => c === prev && nextUsed[i]);
    if (back >= 0) nextUsed[back] = false;
    const nextAnswers = [...answers];
    nextAnswers[slotIdx] = null;
    setAnswers(nextAnswers); setUsedTray(nextUsed);
  };
  const check = () => {
    const r = evaluateGeneticsTask(task, answers);
    if (r.passed) {
      setPassed(true);
      setFeedback(`Đúng ${r.correct}/${r.total}. ${task.explainVi}`);
      props.onPassed(props.lessonId, seed);
    } else {
      setFeedback(`Mới đúng ${r.correct}/${r.total} ô — xem lại nguyên tắc của bài rồi sửa thẻ chưa đúng.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" role="dialog" aria-label={TITLES_VI[props.lessonId] ?? props.lessonId}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-slate-900 p-5 text-slate-100 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold">{TITLES_VI[props.lessonId] ?? props.lessonId}</h2>
          <button type="button" onClick={props.onClose} className="rounded-lg bg-slate-700 px-3 py-1 text-sm font-bold hover:bg-slate-600">Đóng</button>
        </div>
        <p className="mt-1 text-xs text-amber-300">Neo KNTT CHƯA KIỂM CHỨNG sách in · chờ giáo viên duyệt · mẫu ẩn đổi mỗi lần mở</p>
        <p className="mt-3 text-sm leading-relaxed">{task.promptVi}</p>
        <p className="mt-1 text-xs text-slate-400">Kéo thẻ vào ô, hoặc bấm thẻ rồi bấm ô. Bấm ô đã có thẻ để trả thẻ về khay.</p>

        <div className="mt-4 flex flex-wrap gap-2">
          {task.slotLabelsVi.map((label, i) => (
            <button
              key={i}
              type="button"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const idx = Number(e.dataTransfer.getData('text/plain')); if (!Number.isNaN(idx)) place(idx, i); }}
              onClick={() => { if (picked !== null) place(picked, i); else clearSlot(i); }}
              className={`min-h-16 min-w-20 rounded-xl border-2 px-2 py-2 text-center ${answers[i] ? 'border-emerald-400 bg-emerald-900/40' : 'border-dashed border-slate-500 bg-slate-800'}`}
            >
              <span className="block text-[11px] text-slate-400">{label}</span>
              <span className="block text-base font-bold">{answers[i] ?? '…'}</span>
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {task.tray.map((card, i) => (
            <button
              key={i}
              type="button"
              draggable={!usedTray[i]}
              onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
              onClick={() => setPicked(picked === i ? null : i)}
              disabled={usedTray[i]}
              className={`rounded-lg px-3 py-2 text-sm font-bold ${usedTray[i] ? 'bg-slate-800 text-slate-600 line-through' : picked === i ? 'bg-amber-500 text-black' : 'bg-sky-700 hover:bg-sky-600'}`}
            >
              {card}
            </button>
          ))}
        </div>

        {feedback && (
          <p className={`mt-4 rounded-lg p-3 text-sm ${passed ? 'bg-emerald-900/50 text-emerald-200' : 'bg-rose-900/50 text-rose-200'}`}>{feedback}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={check} className="rounded-lg bg-emerald-600 px-4 py-2 font-bold hover:bg-emerald-500">Kiểm tra</button>
          <button type="button" onClick={() => reset(Math.floor(Math.random() * 1_000_000_000))} className="rounded-lg bg-slate-700 px-4 py-2 font-bold hover:bg-slate-600">Mẫu mới</button>
          {passed && (
            <button type="button" onClick={props.onClose} className="rounded-lg bg-sky-600 px-4 py-2 font-bold hover:bg-sky-500">Về bàn thí nghiệm</button>
          )}
        </div>
      </div>
    </div>
  );
}
