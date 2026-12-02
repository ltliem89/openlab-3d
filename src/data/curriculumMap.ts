/**
 * Vòng 16 §4 (INT-11) — Bảng đối chiếu chương trình cho 15 workflow.
 *
 * Mỗi workflow một dòng: bài KHTN theo Chương trình GDPT 2018 (verbatim từ
 * `curriculumLessonVi` trong ExperimentWorkflows.ts — KHÔNG viết lại) và
 * mã NGSS tương ứng khi khớp CHẮC CHẮN. Còn lại: ngssCode/ngssTitle = null
 * và UI hiển thị "chưa đối chiếu" — không bịa mã NGSS cho đủ bảng.
 *
 * Nguồn tra cứu (công khai, kiểm chứng ngày 27/11/2026):
 * - Chương trình GDPT 2018 — Thông tư 32/2018/TT-BGDĐT (môn Khoa học tự
 *   nhiên); bài học lấy verbatim từ curriculumLessonVi hiện có.
 * - NGSS — Next Generation Science Standards, tra cứu qua
 *   nextgenscience.org và bản đăng lại của California Dept. of Education
 *   (www2.cde.ca.gov/cacs/science).
 *
 * Chỉ 3/15 dòng có mã NGSS chắc chắn:
 * - WF-06, WF-07 → MS-PS4-2 "Develop and use a model to describe that
 *   waves are reflected, absorbed, or transmitted through various
 *   materials." Căn cứ DCI PS4.B: "The path that light travels can be
 *   traced as straight lines, except at surfaces between different
 *   transparent materials (e.g., air and water, air and glass) where the
 *   light path bends" — WF-07 đo góc khúc xạ tại mặt phân cách không
 *   khí–thủy tinh; WF-06 đo tiêu cự thấu kính (ánh sáng bẻ cong qua thủy
 *   tinh để hội tụ). Cả hai đều là hiện tượng bẻ cong ánh sáng ở mặt phân
 *   cách trong suốt mà DCI nêu đích danh.
 * - WF-11 → MS-PS1-4 "Develop a model that predicts and describes changes
 *   in particle motion, temperature, and state of a pure substance when
 *   thermal energy is added or removed." WF-11 đun nước tới sôi: thêm năng
 *   lượng nhiệt → nhiệt độ tăng → đổi trạng thái (lỏng → hơi) của nước
 *   (chất tinh khiết) — khớp từng yếu tố của PE.
 *
 * 12 dòng còn lại KHÔNG có PE NGSS tương ứng trực tiếp (đo khối lượng/
 * thể tích, định luật Hooke, đo tốc độ, mạch điện đơn giản, đòn bẩy,
 * Archimedes, nồng độ, định luật Ôm, mạch nối tiếp/song song, thoát hơi
 * nước ở thực vật, thang pH) nên để null — việc đối chiếu sâu hơn (kể cả
 * cột năng lực KHTN / thực hành / khái niệm xuyên suốt theo đúng chữ của
 * roadmap INT-11) chờ giáo viên duyệt ở bước sau.
 *
 * TRẠNG THÁI: mọi dòng đều 'pending-teacher-review'. Modal hiển thị banner
 * "CHỜ GIÁO VIÊN DUYỆT — chưa phải tuyên bố đạt chuẩn" trên mọi dòng.
 * Không có cơ chế duyệt trong app ở vòng này (theo thiết kế §4).
 */
export type CurriculumMapStatus = 'pending-teacher-review';

export interface CurriculumMapRow {
  workflowId: string;
  /** Bài KHTN — verbatim từ curriculumLessonVi (không viết lại). */
  gdptLessonVi: string;
  /**
   * Mã bài GDPT — KHÔNG có trong Chương trình 2018 (chương trình khung
   * không đánh mã từng bài học SGK); để trống thay vì bịa mã. Chuỗi bài
   * học ở gdptLessonVi đã là tham chiếu đầy đủ.
   */
  gdptCode?: string;
  /** Mã NGSS khi khớp chắc chắn, ngược lại null (UI: "chưa đối chiếu"). */
  ngssCode: string | null;
  /** Nội dung PE NGSS (tiếng Anh gốc, trích nguyên văn) hoặc null. */
  ngssTitle: string | null;
  status: CurriculumMapStatus;
}

export const CURRICULUM_MAP: CurriculumMapRow[] = [
  {
    workflowId: 'WF-01',
    gdptLessonVi: 'KHTN 6 · Bài 4: Đo khối lượng | KHTN 8 · Bài 14: Đo khối lượng riêng',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-02',
    gdptLessonVi: 'KHTN 6 · Bài 5: Đo thể tích chất lỏng',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-03',
    gdptLessonVi: 'KHTN 6 · Bài 40: Lực tiếp xúc và lực không tiếp xúc | Định luật Hooke',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-04',
    gdptLessonVi: 'KHTN 7 · Bài 9: Đo tốc độ',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-05',
    gdptLessonVi: 'KHTN 8 · Bài 22: Mạch điện đơn giản',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-06',
    gdptLessonVi: 'KHTN 9 · Bài 6: Thấu kính hội tụ | Bài 7: Thực hành đo tiêu cự',
    ngssCode: 'MS-PS4-2',
    ngssTitle:
      'Develop and use a model to describe that waves are reflected, absorbed, or transmitted through various materials.',
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-07',
    gdptLessonVi: 'KHTN 9 · Bài 4: Hiện tượng khúc xạ ánh sáng',
    ngssCode: 'MS-PS4-2',
    ngssTitle:
      'Develop and use a model to describe that waves are reflected, absorbed, or transmitted through various materials.',
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-08',
    gdptLessonVi: 'KHTN 8 · Bài 19: Đòn bẩy và ứng dụng',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-09',
    gdptLessonVi: 'KHTN 8 · Bài 16: Áp suất chất lỏng | Bài 17: Lực đẩy Archimedes',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-10',
    gdptLessonVi: 'KHTN 8 · Bài 4: Dung dịch và nồng độ',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-11',
    gdptLessonVi: 'KHTN 8 · Bài 26: Năng lượng nhiệt và truyền nhiệt',
    ngssCode: 'MS-PS1-4',
    ngssTitle:
      'Develop a model that predicts and describes changes in particle motion, temperature, and state of a pure substance when thermal energy is added or removed.',
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-12',
    gdptLessonVi: 'KHTN 9 · Bài 9: Định luật Ôm',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-13',
    gdptLessonVi: 'KHTN 8 · Bài 23: Tác dụng của dòng điện | Đoạn mạch nối tiếp & song song',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-14',
    gdptLessonVi: 'KHTN 7 · Bài 23: Trao đổi nước và chất dinh dưỡng ở thực vật',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
  {
    workflowId: 'WF-15',
    gdptLessonVi: 'KHTN 8 · Bài 10: Thang pH và chỉ thị axit - bazơ',
    ngssCode: null,
    ngssTitle: null,
    status: 'pending-teacher-review',
  },
];
