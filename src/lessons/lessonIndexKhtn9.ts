import type { LessonIndexEntry, LessonTopic } from './lessonTypes';

/**
 * Chỉ mục nhẹ KHTN 9 đợt 0: 3 bài mẫu di trú từ workflow sẵn có.
 * Số bài theo ma trận KHTN9 27/12/2026 (khớp 3 nguồn web);
 * neo KNTT CHƯA KIỂM CHỨNG sách in — pending-teacher-review.
 * Lưu ý: curriculumLessonVi cũ trong workflow ghi số bài khác
 * (Ohm Bài 9, thấu kính Bài 6/7, khúc xạ Bài 4) — cần giáo viên chốt.
 */
export const KHTN9_TOPICS: LessonTopic[] = [
  { topicId: 'khtn9-anh-sang', grade: 9, titleVi: 'Ánh sáng' },
  { topicId: 'khtn9-dien', grade: 9, titleVi: 'Điện' },
];

const ANCHOR = 'Neo KNTT CHƯA KIỂM CHỨNG sách in';

export const KHTN9_LESSON_INDEX: LessonIndexEntry[] = [
  {
    lessonId: 'khtn9-bai05-khuc-xa-anh-sang',
    program: 'KHTN', grade: 9, topicId: 'khtn9-anh-sang', lessonNo: 5,
    titleVi: 'Khúc xạ ánh sáng', kind: 'lab', workflowRef: 'WF-07',
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  {
    lessonId: 'khtn9-bai08-thau-kinh',
    program: 'KHTN', grade: 9, topicId: 'khtn9-anh-sang', lessonNo: 8,
    titleVi: 'Thấu kính', kind: 'lab', workflowRef: 'WF-06',
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  {
    lessonId: 'khtn9-bai11-dien-tro-dinh-luat-ohm',
    program: 'KHTN', grade: 9, topicId: 'khtn9-dien', lessonNo: 11,
    titleVi: 'Điện trở. Định luật Ohm', kind: 'lab', workflowRef: 'WF-12',
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
];
