import { useMemo, useState } from 'react';
import {
  buildConceptTask, evaluateConceptTask,
} from '../../domain/conceptCore';

/**
 * Đợt 8 KHTN 9 — mô hình thẻ nạp lười Bài 16/31/32/33/34/35/51.
 * HTML thuần máy yếu, kéo thả hoặc bấm thẻ rồi bấm ô, mẫu ẩn seed,
 * chấm bằng lõi conceptCore một nguồn. Neo KNTT CHƯA KIỂM CHỨNG.
 */
const TITLES_VI: Record<string, string> = {
  'khtn9-bai16-vong-nang-luong-trai-dat': 'Bài 16. Vòng năng lượng trên Trái Đất',
  'khtn9-bai31-protein': 'Bài 31. Protein',
  'khtn9-bai32-polymer': 'Bài 32. Polymer',
  'khtn9-bai33-khai-thac-tai-nguyen-vo-trai-dat': 'Bài 33. Khai thác tài nguyên từ vỏ Trái Đất',
  'khtn9-bai34-da-voi-silicate': 'Bài 34. Đá vôi và công nghiệp silicate',
  'khtn9-bai35-nhien-lieu-hoa-thach-chu-trinh-carbon': 'Bài 35. Nhiên liệu hóa thạch, chu trình carbon',
  'khtn9-bai51-phat-sinh-su-song': 'Bài 51. Phát sinh và phát triển sự sống',
  'khtn7-bai02-nguyen-tu': 'Bài 2. Nguyên tử',
  'khtn7-bai03-nguyen-to-hoa-hoc': 'Bài 3. Nguyên tố hoá học',
  'khtn7-bai04-so-luoc-ve-bang-tuan-hoan-cac-nguyen-to-hoa-hoc': 'Bài 4. Sơ lược về bảng tuần hoàn các nguyên tố hoá học',
  'khtn7-bai05-phan-tu-don-chat-hop-chat': 'Bài 5. Phân tử – Đơn chất – Hợp chất',
  'khtn7-bai06-gioi-thieu-ve-lien-ket-hoa-hoc': 'Bài 6. Giới thiệu về liên kết hoá học',
  'khtn7-bai07-hoa-tri-va-cong-thuc-hoa-hoc': 'Bài 7. Hoá trị và công thức hoá học',
  'khtn7-bai10-do-thi-quang-duong-thoi-gian': 'Bài 10. Đồ thị quãng đường – thời gian',
  'khtn7-bai11-thao-luan-ve-anh-huong-cua-toc-do-trong-an-toan-giao-thong': 'Bài 11. Thảo luận về ảnh hưởng của tốc độ trong an toàn giao thông',
  'khtn7-bai12-song-am': 'Bài 12. Sóng âm',
  'khtn7-bai13-do-to-va-do-cao-cua-am': 'Bài 13. Độ to và độ cao của âm',
  'khtn7-bai14-phan-xa-am-chong-o-nhiem-tieng-on': 'Bài 14. Phản xạ âm, chống ô nhiễm tiếng ồn',
  'khtn7-bai15-nang-luong-anh-sang-tia-sang-vung-toi': 'Bài 15. Năng lượng ánh sáng. Tia sáng, vùng tối',
  'khtn7-bai16-su-phan-xa-anh-sang': 'Bài 16. Sự phản xạ ánh sáng',
  'khtn7-bai17-anh-cua-vat-qua-guong-phang': 'Bài 17. Ảnh của vật qua gương phẳng',
  'khtn7-bai18-nam-cham': 'Bài 18. Nam châm',
  'khtn7-bai19-tu-truong': 'Bài 19. Từ trường',
  'khtn7-bai20-che-tao-nam-cham-dien-don-gian': 'Bài 20. Chế tạo nam châm điện đơn giản',
  'khtn7-bai21-khai-quat-ve-trao-doi-chat-va-chuyen-hoa-nang-luong': 'Bài 21. Khái quát về trao đổi chất và chuyển hoá năng lượng',
  'khtn7-bai22-quang-hop-o-thuc-vat': 'Bài 22. Quang hợp ở thực vật',
  'khtn7-bai23-mot-so-yeu-to-anh-huong-den-quang-hop': 'Bài 23. Một số yếu tố ảnh hưởng đến quang hợp',
  'khtn7-bai24-thuc-hanh-chung-minh-quang-hop-o-cay-xanh': 'Bài 24. Thực hành: Chứng minh quang hợp ở cây xanh',
  'khtn7-bai25-ho-hap-te-bao': 'Bài 25. Hô hấp tế bào',
  'khtn7-bai26-mot-so-yeu-to-anh-huong-den-ho-hap-te-bao': 'Bài 26. Một số yếu tố ảnh hưởng đến hô hấp tế bào',
  'khtn7-bai27-thuc-hanh-ho-hap-o-thuc-vat': 'Bài 27. Thực hành: Hô hấp ở thực vật',
  'khtn7-bai28-trao-doi-khi-o-sinh-vat': 'Bài 28. Trao đổi khí ở sinh vật',
  'khtn7-bai29-vai-tro-cua-nuoc-va-chat-dinh-duong-doi-voi-sinh-vat': 'Bài 29. Vai trò của nước và chất dinh dưỡng đối với sinh vật',
  'khtn7-bai30-trao-doi-nuoc-va-chat-dinh-duong-o-thuc-vat': 'Bài 30. Trao đổi nước và chất dinh dưỡng ở thực vật',
  'khtn7-bai31-trao-doi-nuoc-va-chat-dinh-duong-o-dong-vat': 'Bài 31. Trao đổi nước và chất dinh dưỡng ở động vật',
  'khtn7-bai33-cam-ung-o-sinh-vat-va-tap-tinh-o-dong-vat': 'Bài 33. Cảm ứng ở sinh vật và tập tính ở động vật',
  'khtn7-bai34-van-dung-hien-tuong-cam-ung-o-sinh-vat-vao-thuc-tien': 'Bài 34. Vận dụng hiện tượng cảm ứng ở sinh vật vào thực tiễn',
  'khtn7-bai35-thuc-hanh-cam-ung-o-sinh-vat': 'Bài 35. Thực hành: Cảm ứng ở sinh vật',
  'khtn7-bai36-khai-quat-ve-sinh-truong-va-phat-trien-o-sinh-vat': 'Bài 36. Khái quát về sinh trưởng và phát triển ở sinh vật',
  'khtn7-bai37-ung-dung-sinh-truong-va-phat-trien-o-sinh-vat-vao-thuc-tien': 'Bài 37. Ứng dụng sinh trưởng và phát triển ở sinh vật vào thực tiễn',
  'khtn7-bai38-thuc-hanh-quan-sat-mo-ta-su-sinh-truong-va-phat-trien-o-mot-so-sinh-vat': 'Bài 38. Thực hành: Quan sát, mô tả sự sinh trưởng và phát triển ở một số sinh vật',
  'khtn7-bai39-sinh-san-vo-tinh-o-sinh-vat': 'Bài 39. Sinh sản vô tính ở sinh vật',
  'khtn7-bai40-sinh-san-huu-tinh-o-sinh-vat': 'Bài 40. Sinh sản hữu tính ở sinh vật',
  'khtn7-bai41-mot-so-yeu-to-anh-huong-va-dieu-hoa-dieu-khien-sinh-san-o-sinh-vat': 'Bài 41. Một số yếu tố ảnh hưởng và điều hoà, điều khiển sinh sản ở sinh vật',
  'khtn7-bai42-co-the-sinh-vat-la-mot-the-thong-nhat': 'Bài 42. Cơ thể sinh vật là một thể thống nhất',
  'khtn6-bai01-gioi-thieu-ve-khoa-hoc-tu-nhien': 'Bài 1. Giới thiệu về khoa học tự nhiên',
  'khtn6-bai04-su-dung-kinh-hien-vi-quang-hoc': 'Bài 4. Sử dụng kính hiển vi quang học',
  'khtn6-bai05-do-chieu-dai': 'Bài 5. Đo chiều dài',
  'khtn6-bai07-do-thoi-gian': 'Bài 7. Đo thời gian',
  'khtn6-bai08-do-nhiet-do': 'Bài 8. Đo nhiệt độ',
  'khtn6-bai09-su-da-dang-cua-chat': 'Bài 9. Sự đa dạng của chất',
  'khtn6-bai10-cac-the-cua-chat-va-su-chuyen-the': 'Bài 10. Các thể của chất và sự chuyển thể',
  'khtn6-bai11-oxygen-khong-khi': 'Bài 11. Oxygen. Không khí',
  'khtn6-bai12-mot-so-vat-lieu': 'Bài 12. Một số vật liệu',
  'khtn6-bai13-mot-so-nguyen-lieu': 'Bài 13. Một số nguyên liệu',
  'khtn6-bai14-mot-so-nhien-lieu': 'Bài 14. Một số nhiên liệu',
  'khtn6-bai15-mot-so-luong-thuc-thuc-pham': 'Bài 15. Một số lương thực, thực phẩm',
  'khtn6-bai16-hon-hop-cac-chat': 'Bài 16. Hỗn hợp các chất',
  'khtn6-bai17-tach-chat-khoi-hon-hop': 'Bài 17. Tách chất khỏi hỗn hợp',
  'khtn6-bai18-te-bao-don-vi-co-ban-cua-su-song': 'Bài 18. Tế bào – Đơn vị cơ bản của sự sống',
  'khtn6-bai19-cau-tao-va-chuc-nang-cac-thanh-phan-cua-te-bao': 'Bài 19. Cấu tạo và chức năng các thành phần của tế bào',
  'khtn6-bai20-su-lon-len-va-sinh-san-cua-te-bao': 'Bài 20. Sự lớn lên và sinh sản của tế bào',
  'khtn6-bai21-thuc-hanh-quan-sat-va-phan-biet-mot-so-loai-te-bao': 'Bài 21. Thực hành: Quan sát và phân biệt một số loại tế bào',
  'khtn6-bai22-co-the-sinh-vat': 'Bài 22. Cơ thể sinh vật',
  'khtn6-bai23-to-chuc-co-the-da-bao': 'Bài 23. Tổ chức cơ thể đa bào',
  'khtn6-bai24-thuc-hanh-quan-sat-va-mo-ta-co-the-don-bao-co-the-da-bao': 'Bài 24. Thực hành: Quan sát và mô tả cơ thể đơn bào, cơ thể đa bào',
  'khtn6-bai25-he-thong-phan-loai-sinh-vat': 'Bài 25. Hệ thống phân loại sinh vật',
  'khtn6-bai26-khoa-luong-phan': 'Bài 26. Khóa lưỡng phân',
  'khtn6-bai27-vi-khuan': 'Bài 27. Vi khuẩn',
  'khtn6-bai28-thuc-hanh-lam-sua-chua-va-quan-sat-vi-khuan': 'Bài 28. Thực hành: Làm sữa chua và quan sát vi khuẩn',
  'khtn6-bai29-virus': 'Bài 29. Virus',
  'khtn6-bai30-nguyen-sinh-vat': 'Bài 30. Nguyên sinh vật',
  'khtn6-bai31-thuc-hanh-quan-sat-nguyen-sinh-vat': 'Bài 31. Thực hành: Quan sát nguyên sinh vật',
  'khtn6-bai32-nam': 'Bài 32. Nấm',
  'khtn6-bai33-thuc-hanh-quan-sat-cac-loai-nam': 'Bài 33. Thực hành: Quan sát các loại nấm',
  'khtn6-bai34-thuc-vat': 'Bài 34. Thực vật',
  'khtn6-bai35-thuc-hanh-quan-sat-va-phan-biet-mot-so-nhom-thuc-vat': 'Bài 35. Thực hành: Quan sát và phân biệt một số nhóm thực vật',
  'khtn6-bai36-dong-vat': 'Bài 36. Động vật',
  'khtn6-bai37-thuc-hanh-quan-sat-va-nhan-biet-mot-so-nhom-dong-vat-ngoai-thien-nhien': 'Bài 37. Thực hành: Quan sát và nhận biết một số nhóm động vật ngoài thiên nhiên',
  'khtn6-bai38-da-dang-sinh-hoc': 'Bài 38. Đa dạng sinh học',
  'khtn6-bai39-tim-hieu-sinh-vat-ngoai-thien-nhien': 'Bài 39. Tìm hiểu sinh vật ngoài thiên nhiên',
  'khtn6-bai40-luc-la-gi': 'Bài 40. Lực là gì?',
  'khtn6-bai41-bieu-dien-luc': 'Bài 41. Biểu diễn lực',
  'khtn6-bai43-trong-luong-luc-hap-dan': 'Bài 43. Trọng lượng, lực hấp dẫn',
  'khtn6-bai44-luc-ma-sat': 'Bài 44. Lực ma sát',
  'khtn6-bai45-luc-can-cua-nuoc': 'Bài 45. Lực cản của nước',
  'khtn6-bai46-nang-luong-va-su-truyen-nang-luong': 'Bài 46. Năng lượng và sự truyền năng lượng',
  'khtn6-bai47-mot-so-dang-nang-luong': 'Bài 47. Một số dạng năng lượng',
  'khtn6-bai48-su-chuyen-hoa-nang-luong': 'Bài 48. Sự chuyển hóa năng lượng',
  'khtn6-bai49-nang-luong-hao-phi': 'Bài 49. Năng lượng hao phí',
  'khtn6-bai50-nang-luong-tai-tao': 'Bài 50. Năng lượng tái tạo',
  'khtn6-bai51-tiet-kiem-nang-luong': 'Bài 51. Tiết kiệm năng lượng',
  'khtn6-bai52-chuyen-dong-nhin-thay-cua-mat-troi-thien-the': 'Bài 52. Chuyển động nhìn thấy của Mặt Trời. Thiên thể',
  'khtn6-bai53-mat-trang': 'Bài 53. Mặt Trăng',
  'khtn6-bai54-he-mat-troi': 'Bài 54. Hệ Mặt Trời',
  'khtn6-bai55-ngan-ha': 'Bài 55. Ngân Hà',
  'vl10-bai01-lam-quen-voi-vat-li': 'Bài 1. Làm quen với Vật lí',
  'vl10-bai03-thuc-hanh-tinh-sai-so-trong-phep-do': 'Bài 3. Thực hành tính sai số trong phép đo. Ghi kết quả đo',
  'vl10-bai04-do-dich-chuyen-va-quang-duong': 'Bài 4. Độ dịch chuyển và quãng đường đi được',
  'vl10-bai05-toc-do-va-van-toc': 'Bài 5. Tốc độ và vận tốc',
  'vl10-bai07-do-thi-do-dich-chuyen-thoi-gian': 'Bài 7. Đồ thị độ dịch chuyển – thời gian',
  'vl10-bai08-chuyen-dong-bien-doi-gia-toc': 'Bài 8. Chuyển động biến đổi. Gia tốc',
  'vl10-bai09-chuyen-dong-thang-bien-doi-deu': 'Bài 9. Chuyển động thẳng biến đổi đều',
  'vl10-bai10-su-roi-tu-do': 'Bài 10. Sự rơi tự do',
  'vl10-bai11-thuc-hanh-do-gia-toc-roi-tu-do': 'Bài 11. Thực hành: Đo gia tốc rơi tự do',
  'vl10-bai12-chuyen-dong-nem': 'Bài 12. Chuyển động ném',
  'vl10-bai13-tong-hop-va-phan-tich-luc': 'Bài 13. Tổng hợp và phân tích lực. Cân bằng lực',
  'vl10-bai14-dinh-luat-1-newton': 'Bài 14. Định luật 1 Newton',
  'vl10-bai15-dinh-luat-2-newton': 'Bài 15. Định luật 2 Newton',
  'vl10-bai16-dinh-luat-3-newton': 'Bài 16. Định luật 3 Newton',
  'vl10-bai17-trong-luc-va-luc-cang': 'Bài 17. Trọng lực và lực căng',
  'vl10-bai18-luc-ma-sat': 'Bài 18. Lực ma sát',
  'vl10-bai19-luc-can-va-luc-nang': 'Bài 19. Lực cản và lực nâng',
  'vl10-bai20-giai-bai-toan-dong-luc-hoc': 'Bài 20. Một số ví dụ về cách giải các bài toán thuộc phần động lực học',
  'vl10-bai21-moment-luc-can-bang-vat-ran': 'Bài 21. Moment lực. Cân bằng của vật rắn',
  'vl10-bai22-thuc-hanh-tong-hop-luc': 'Bài 22. Thực hành: Tổng hợp lực',
  'vl10-bai23-nang-luong-cong-co-hoc': 'Bài 23. Năng lượng. Công cơ học',
  'vl10-bai24-cong-suat': 'Bài 24. Công suất',
  'vl10-bai25-dong-nang-the-nang': 'Bài 25. Động năng, thế năng',
  'vl10-bai26-co-nang-bao-toan-co-nang': 'Bài 26. Cơ năng và định luật bảo toàn cơ năng',
  'vl10-bai27-hieu-suat': 'Bài 27. Hiệu suất',
  'vl10-bai28-dong-luong': 'Bài 28. Động lượng',
  'vl10-bai29-dinh-luat-bao-toan-dong-luong': 'Bài 29. Định luật bảo toàn động lượng',
  'vl10-bai30-thuc-hanh-xac-dinh-dong-luong-va-cham': 'Bài 30. Thực hành: Xác định động lượng của vật trước và sau va chạm',
  'vl10-bai31-dong-hoc-chuyen-dong-tron-deu': 'Bài 31. Động học của chuyển động tròn đều',
  'vl10-bai32-luc-huong-tam-gia-toc-huong-tam': 'Bài 32. Lực hướng tâm và gia tốc hướng tâm',
  'vl10-bai34-khoi-luong-rieng-ap-suat-chat-long': 'Bài 34. Khối lượng riêng. Áp suất chất lỏng',
};

export function ConceptLabModal(props: {
  lessonId: string;
  onClose: () => void;
  onPassed: (lessonId: string, seed: number) => void;
}) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const task = useMemo(() => buildConceptTask(props.lessonId, seed), [props.lessonId, seed]);
  const [answers, setAnswers] = useState<(string | null)[]>(() => task.expected.map(() => null));
  const [usedTray, setUsedTray] = useState<boolean[]>(() => task.tray.map(() => false));
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [passed, setPassed] = useState(false);

  const reset = (newSeed: number) => {
    setSeed(newSeed);
    const t = buildConceptTask(props.lessonId, newSeed);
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
    const r = evaluateConceptTask(task, answers);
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
