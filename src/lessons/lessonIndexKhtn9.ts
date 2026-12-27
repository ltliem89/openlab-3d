import type { LessonIndexEntry, LessonTopic } from './lessonTypes';

/**
 * Chỉ mục nhẹ KHTN 9 đợt 1 chương trình (27/12/2026): đủ 51 bài theo
 * MA-TRAN-KHTN9-2026-12-27 (tên/số bài khớp 3 nguồn web).
 * Neo KNTT CHƯA KIỂM CHỨNG sách in; bài ready-now pending-teacher-review,
 * bài chưa đủ lõi status draft, không giả vờ chạy (không workflowRef).
 * readiness: ready-now 13 bài NGAY của ma trận, needs-equipment 15 bài
 * GẦN thuần, theory-model 23 bài KHÁI NIỆM/TRÌNH BÀY (gồm 28/31/42).
 * 10 bài có workflow thật đỡ đúng lõi: 5,6 (WF-07), 8,9 (WF-06),
 * 11 (WF-12), 12 (WF-13), đợt 2 thêm 2 (WF-16), 3 (WF-17), 13 (WF-18),
 * 14 (WF-19) kèm bố trí sẵn thiết bị trên bàn. Đợt 3B thêm 1 (WF-20), 7 (WF-21), 10 (WF-22), 4 (WF-23) kèm bố trí sẵn; 14 bài chạy được. Bài 15/17 dừng ghi rõ thiếu thiết bị.
 * Số bài cũ trong workflow lệch ma trận mới,
 * chờ giáo viên chốt.
 */
export const KHTN9_TOPICS: LessonTopic[] = [
  { topicId: 'khtn9-mo-dau', grade: 9, titleVi: 'Mở đầu' },
  { topicId: 'khtn9-co', grade: 9, titleVi: 'Cơ năng' },
  { topicId: 'khtn9-anh-sang', grade: 9, titleVi: 'Ánh sáng' },
  { topicId: 'khtn9-dien', grade: 9, titleVi: 'Điện' },
  { topicId: 'khtn9-nang-luong-trai-dat', grade: 9, titleVi: 'Năng lượng Trái Đất' },
  { topicId: 'khtn9-kim-loai', grade: 9, titleVi: 'Kim loại' },
  { topicId: 'khtn9-huu-co', grade: 9, titleVi: 'Hóa hữu cơ' },
  { topicId: 'khtn9-tai-nguyen', grade: 9, titleVi: 'Tài nguyên' },
  { topicId: 'khtn9-di-truyen', grade: 9, titleVi: 'Di truyền' },
  { topicId: 'khtn9-tien-hoa', grade: 9, titleVi: 'Tiến hóa' },
];

const ANCHOR = 'Neo KNTT CHƯA KIỂM CHỨNG sách in';

export const KHTN9_LESSON_INDEX: LessonIndexEntry[] = [
  { program:'KHTN', grade:9, lessonId:'khtn9-bai01-nhan-biet-dung-cu-hoa-chat', topicId:'khtn9-mo-dau', lessonNo:1, titleVi:'Nhận biết dụng cụ, hóa chất. Thuyết trình', kind:'lab', readiness:'ready-now', workflowRef:'WF-20', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai02-dong-nang-the-nang', topicId:'khtn9-co', lessonNo:2, titleVi:'Động năng. Thế năng', kind:'lab', readiness:'ready-now', workflowRef:'WF-16', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai03-co-nang', topicId:'khtn9-co', lessonNo:3, titleVi:'Cơ năng', kind:'lab', readiness:'ready-now', workflowRef:'WF-17', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai04-cong-cong-suat', topicId:'khtn9-co', lessonNo:4, titleVi:'Công và công suất', kind:'lab', readiness:'ready-now', workflowRef:'WF-23', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai05-khuc-xa-anh-sang', topicId:'khtn9-anh-sang', lessonNo:5, titleVi:'Khúc xạ ánh sáng', kind:'lab', readiness:'ready-now', workflowRef:'WF-07', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai06-phan-xa-toan-phan', topicId:'khtn9-anh-sang', lessonNo:6, titleVi:'Phản xạ toàn phần', kind:'lab', readiness:'ready-now', workflowRef:'WF-07', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai07-lang-kinh', topicId:'khtn9-anh-sang', lessonNo:7, titleVi:'Lăng kính', kind:'lab', readiness:'ready-now', workflowRef:'WF-21', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai08-thau-kinh', topicId:'khtn9-anh-sang', lessonNo:8, titleVi:'Thấu kính', kind:'lab', readiness:'ready-now', workflowRef:'WF-06', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai09-do-tieu-cu-thau-kinh', topicId:'khtn9-anh-sang', lessonNo:9, titleVi:'Thực hành đo tiêu cự thấu kính hội tụ', kind:'lab', readiness:'ready-now', workflowRef:'WF-06', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai10-kinh-lup', topicId:'khtn9-anh-sang', lessonNo:10, titleVi:'Kính lúp. Bài tập thấu kính', kind:'lab', readiness:'ready-now', workflowRef:'WF-22', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai11-dien-tro-dinh-luat-ohm', topicId:'khtn9-dien', lessonNo:11, titleVi:'Điện trở. Định luật Ohm', kind:'lab', readiness:'ready-now', workflowRef:'WF-12', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai12-mach-noi-tiep-song-song', topicId:'khtn9-dien', lessonNo:12, titleVi:'Đoạn mạch nối tiếp, song song', kind:'lab', readiness:'ready-now', workflowRef:'WF-13', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai13-nang-luong-dong-dien-cong-suat', topicId:'khtn9-dien', lessonNo:13, titleVi:'Năng lượng của dòng điện, công suất điện', kind:'lab', readiness:'ready-now', workflowRef:'WF-18', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai14-cam-ung-dien-tu', topicId:'khtn9-dien', lessonNo:14, titleVi:'Cảm ứng điện từ. Tạo dòng điện xoay chiều', kind:'lab', readiness:'ready-now', workflowRef:'WF-19', status:'pending-teacher-review', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai15-tac-dung-dong-xoay-chieu', topicId:'khtn9-dien', lessonNo:15, titleVi:'Tác dụng của dòng điện xoay chiều', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Thiếu máy biến thế và nguồn xoay chiều thật trong solver mạch (PSU hiện là DC) — chưa mở, không giả lập AC bằng DC', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai16-vong-nang-luong-trai-dat', topicId:'khtn9-nang-luong-trai-dat', lessonNo:16, titleVi:'Vòng năng lượng trên Trái Đất. Năng lượng hóa thạch', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai17-nang-luong-tai-tao', topicId:'khtn9-nang-luong-trai-dat', lessonNo:17, titleVi:'Năng lượng tái tạo', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Thiếu tấm pin mặt trời/tuabin trong catalog và mô hình 3D — chưa mở, chờ thiết bị thật', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai18-tinh-chat-kim-loai', topicId:'khtn9-kim-loai', lessonNo:18, titleVi:'Tính chất chung của kim loại', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai19-day-hoat-dong-hoa-hoc', topicId:'khtn9-kim-loai', lessonNo:19, titleVi:'Dãy hoạt động hóa học của kim loại', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai20-tach-kim-loai-hop-kim', topicId:'khtn9-kim-loai', lessonNo:20, titleVi:'Tách kim loại và sử dụng hợp kim', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai21-phi-kim-kim-loai', topicId:'khtn9-kim-loai', lessonNo:21, titleVi:'Sự khác nhau cơ bản giữa phi kim và kim loại', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai22-hop-chat-huu-co', topicId:'khtn9-huu-co', lessonNo:22, titleVi:'Giới thiệu về hợp chất hữu cơ', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai23-alkane', topicId:'khtn9-huu-co', lessonNo:23, titleVi:'Alkane', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai24-alkene', topicId:'khtn9-huu-co', lessonNo:24, titleVi:'Alkene', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai25-nguon-nhien-lieu', topicId:'khtn9-huu-co', lessonNo:25, titleVi:'Nguồn nhiên liệu', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai26-ethylic-alcohol', topicId:'khtn9-huu-co', lessonNo:26, titleVi:'Ethylic alcohol', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai27-acetic-acid', topicId:'khtn9-huu-co', lessonNo:27, titleVi:'Acetic acid', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai28-lipid', topicId:'khtn9-huu-co', lessonNo:28, titleVi:'Lipid', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai29-carbohydrate', topicId:'khtn9-huu-co', lessonNo:29, titleVi:'Carbohydrate. Glucose và saccharose', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai30-tinh-bot-cellulose', topicId:'khtn9-huu-co', lessonNo:30, titleVi:'Tinh bột và cellulose', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai31-protein', topicId:'khtn9-huu-co', lessonNo:31, titleVi:'Protein', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai32-polymer', topicId:'khtn9-huu-co', lessonNo:32, titleVi:'Polymer', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai33-khai-thac-tai-nguyen-vo-trai-dat', topicId:'khtn9-tai-nguyen', lessonNo:33, titleVi:'Hóa học với việc khai thác tài nguyên từ vỏ Trái Đất', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai34-da-voi-silicate', topicId:'khtn9-tai-nguyen', lessonNo:34, titleVi:'Khai thác đá vôi. Công nghiệp silicate', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai35-nhien-lieu-hoa-thach-chu-trinh-carbon', topicId:'khtn9-tai-nguyen', lessonNo:35, titleVi:'Nhiên liệu hóa thạch. Chu trình carbon', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai36-khai-quat-di-truyen', topicId:'khtn9-di-truyen', lessonNo:36, titleVi:'Khái quát về di truyền học', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai37-quy-luat-mendel', topicId:'khtn9-di-truyen', lessonNo:37, titleVi:'Quy luật Mendel', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai38-nucleic-acid-gene', topicId:'khtn9-di-truyen', lessonNo:38, titleVi:'Nucleic acid và gene', kind:'lab', readiness:'needs-equipment', status:'draft', noteVi:'Cần thêm thiết bị/chất, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai39-tai-ban-dna-phien-ma', topicId:'khtn9-di-truyen', lessonNo:39, titleVi:'Tái bản DNA và phiên mã tạo RNA', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai40-dich-ma', topicId:'khtn9-di-truyen', lessonNo:40, titleVi:'Dịch mã và mối quan hệ từ gene đến tính trạng', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai41-dot-bien-gene', topicId:'khtn9-di-truyen', lessonNo:41, titleVi:'Đột biến gene', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai42-nhiem-sac-the', topicId:'khtn9-di-truyen', lessonNo:42, titleVi:'Nhiễm sắc thể và bộ nhiễm sắc thể', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai43-nguyen-phan-giam-phan', topicId:'khtn9-di-truyen', lessonNo:43, titleVi:'Nguyên phân và giảm phân', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai44-nst-gioi-tinh', topicId:'khtn9-di-truyen', lessonNo:44, titleVi:'Nhiễm sắc thể giới tính và cơ chế xác định giới tính', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai45-di-truyen-lien-ket', topicId:'khtn9-di-truyen', lessonNo:45, titleVi:'Di truyền liên kết', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai46-dot-bien-nst', topicId:'khtn9-di-truyen', lessonNo:46, titleVi:'Đột biến nhiễm sắc thể', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai47-di-truyen-voi-con-nguoi', topicId:'khtn9-di-truyen', lessonNo:47, titleVi:'Di truyền học với con người', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai48-cong-nghe-di-truyen', topicId:'khtn9-tien-hoa', lessonNo:48, titleVi:'Ứng dụng công nghệ di truyền vào đời sống', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai49-tien-hoa-chon-loc', topicId:'khtn9-tien-hoa', lessonNo:49, titleVi:'Tiến hóa và chọn lọc', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai50-co-che-tien-hoa', topicId:'khtn9-tien-hoa', lessonNo:50, titleVi:'Cơ chế tiến hóa', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
  { program:'KHTN', grade:9, lessonId:'khtn9-bai51-phat-sinh-su-song', topicId:'khtn9-tien-hoa', lessonNo:51, titleVi:'Sự phát sinh và phát triển của sự sống trên Trái Đất', kind:'theory-only', readiness:'theory-model', status:'draft', noteVi:'Lý thuyết/mô hình tương tác, chưa mô phỏng', anchorNoteVi:ANCHOR },
];
