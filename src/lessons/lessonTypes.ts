/**
 * Đợt 0 khung chọn bài (27/12/2026) — bài học là dữ liệu khai báo.
 * Chỉ mục nhẹ nạp cùng màn chọn bài; LessonSpec nạp lười theo bài.
 * Neo KNTT: CHƯA KIỂM CHỨNG sách in, mọi bài pending-teacher-review.
 */
export type LessonKind = 'lab' | 'observe' | 'theory-only';
export type LessonStatus = 'ready' | 'draft' | 'pending-teacher-review';
/** Mức sẵn sàng mô phỏng theo ma trận chương trình. */
export type LessonReadiness = 'ready-now' | 'needs-equipment' | 'theory-model';

export interface LessonTopic {
  topicId: string;
  grade: number;
  titleVi: string;
}

export interface LessonIndexEntry {
  lessonId: string;
  program: 'KHTN' | 'VATLI' | 'HOAHOC' | 'SINHHOC';
  grade: 6 | 7 | 8 | 9 | 10 | 11 | 12;
  topicId: string;
  lessonNo: number;
  titleVi: string;
  kind: LessonKind;
  readiness: LessonReadiness;
  workflowRef?: string;
  /** Ghi rõ vì sao chưa chạy được / còn thiếu gì. */
  noteVi?: string;
  status: LessonStatus;
  /** Neo SGK chưa đối chiếu sách in. */
  anchorNoteVi: string;
}

export type GuardExpr =
  | { op: 'present'; archetype: string }
  | { op: 'all'; children: GuardExpr[] }
  | { op: 'any'; children: GuardExpr[] }
  | { op: 'guardRef'; ref: string };

export interface LessonSpec {
  lessonId: string;
  workflowRef: string;
  objectivesVi: string[];
  equipmentArchetypes: string[];
  steps: { stepId: string; guard: GuardExpr }[];
  scoring: { toleranceFromInstrumentError: true; noteVi: string };
  status: LessonStatus;
  anchorNoteVi: string;
}

export const LESSON_PICKER_FLAG_KEY = 'openlab:lesson-picker';

export function lessonPickerEnabled(storage?: Pick<Storage, 'getItem'> | null): boolean {
  try {
    const s = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    return s?.getItem(LESSON_PICKER_FLAG_KEY) !== 'off';
  } catch {
    return true;
  }
}
