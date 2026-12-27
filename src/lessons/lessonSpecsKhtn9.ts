import type { LessonSpec } from './lessonTypes';

/**
 * LessonSpec nạp lười khi học sinh chọn bài (dynamic import từ
 * LessonPickerModal) — không vào chunk chính. Guard đặc thù giữ
 * guardRef trỏ workflow cũ, hành vi guard không đổi. Đợt 1 thêm Bài 6/9/12 (workflow thật
 * đỡ đúng lõi); bài chưa đủ lõi không có spec, ghi draft ở chỉ mục.
 */
const ANCHOR = 'Neo KNTT CHƯA KIỂM CHỨNG sách in';

export const KHTN9_LESSON_SPECS: Record<string, LessonSpec> = {
  'khtn9-bai05-khuc-xa-anh-sang': {
    lessonId: 'khtn9-bai05-khuc-xa-anh-sang', workflowRef: 'WF-07',
    objectivesVi: ['Đo góc tới i và góc khúc xạ r', 'Xác định chiết suất n = sin i / sin r'],
    equipmentArchetypes: ['semicircular-slab', 'laser-source'],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'semicircular-slab' },
      { op: 'guardRef', ref: 'WF-07' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số đo góc của dụng cụ' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai08-thau-kinh': {
    lessonId: 'khtn9-bai08-thau-kinh', workflowRef: 'WF-06',
    objectivesVi: ['Tạo ảnh thật qua thấu kính hội tụ', 'Đo tiêu cự bằng 1/f = 1/d + 1/d′'],
    equipmentArchetypes: ['optical-bench', 'optical-power-supply', 'optical-lamp', 'optical-lens', 'optical-screen'],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'optical-lens' },
      { op: 'guardRef', ref: 'WF-06' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số thước trên giá quang học' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai11-dien-tro-dinh-luat-ohm': {
    lessonId: 'khtn9-bai11-dien-tro-dinh-luat-ohm', workflowRef: 'WF-12',
    objectivesVi: ['Khảo sát I phụ thuộc U', 'Kiểm chứng định luật Ohm U = I·R'],
    equipmentArchetypes: ['optical-power-supply', 'resistor-sample', 'rheostat', 'digital-multimeter'],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'resistor-sample' },
      { op: 'guardRef', ref: 'WF-12' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số đồng hồ đo' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai06-phan-xa-toan-phan': {
    lessonId: 'khtn9-bai06-phan-xa-toan-phan', workflowRef: 'WF-07',
    objectivesVi: ['Tăng góc tới qua góc giới hạn, quan sát mất tia khúc xạ', 'Xác định sin i_gh = 1/n từ solver quang một nguồn'],
    equipmentArchetypes: ['semicircular-slab', 'laser-source'],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'semicircular-slab' },
      { op: 'guardRef', ref: 'WF-07' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số đo góc của dụng cụ' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai09-do-tieu-cu-thau-kinh': {
    lessonId: 'khtn9-bai09-do-tieu-cu-thau-kinh', workflowRef: 'WF-06',
    objectivesVi: ['Đo d và d′ khi ảnh rõ nét trên màn', 'Tính tiêu cự f từ 1/f = 1/d + 1/d′, đo lặp lấy trung bình'],
    equipmentArchetypes: ['optical-bench', 'optical-power-supply', 'optical-lamp', 'optical-lens', 'optical-screen'],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'optical-lens' },
      { op: 'guardRef', ref: 'WF-06' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số thước trên giá quang học' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai12-mach-noi-tiep-song-song': {
    lessonId: 'khtn9-bai12-mach-noi-tiep-song-song', workflowRef: 'WF-13',
    objectivesVi: ['Mắc hai bóng đèn nối tiếp và song song', 'So sánh U, I từng nhánh và độ sáng theo solver mạch một nguồn'],
    equipmentArchetypes: ['optical-power-supply', 'incandescent-lamp-socket', 'switch-spst', 'digital-multimeter'],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'incandescent-lamp-socket' },
      { op: 'guardRef', ref: 'WF-13' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số đồng hồ đo' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
};

export async function loadLessonSpec(lessonId: string): Promise<LessonSpec | null> {
  return KHTN9_LESSON_SPECS[lessonId] ?? null;
}
