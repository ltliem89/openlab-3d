import type { LessonSpec } from './lessonTypes';

/**
 * LessonSpec nạp lười khi học sinh chọn bài (dynamic import từ
 * LessonPickerModal) — không vào chunk chính. Guard đặc thù giữ
 * guardRef trỏ workflow cũ, hành vi guard không đổi ở đợt 0.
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
};

export async function loadLessonSpec(lessonId: string): Promise<LessonSpec | null> {
  return KHTN9_LESSON_SPECS[lessonId] ?? null;
}
