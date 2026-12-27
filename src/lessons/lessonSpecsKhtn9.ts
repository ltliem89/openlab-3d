import type { LessonSpec } from './lessonTypes';

/**
 * LessonSpec nạp lười khi học sinh chọn bài (dynamic import từ
 * LessonPickerModal) — không vào chunk chính. Guard đặc thù giữ
 * guardRef trỏ workflow cũ, hành vi guard không đổi. Đợt 1 thêm Bài 6/9/12 (workflow thật
 * đỡ đúng lõi); đợt 2 thêm Bài 2/3/13/14 (WF-16..19) + benchLayout
 * bố trí sẵn thiết bị trên bàn cho cả 10 bài (user chốt 27/12 21:23);
 * đợt 3B thêm Bài 1/4/7/10 (WF-20..23) kèm bố trí sẵn, tổng 14 bài chạy được;
bài chưa đủ lõi không có spec, ghi draft ở chỉ mục.
 */
const ANCHOR = 'Neo KNTT CHƯA KIỂM CHỨNG sách in';

export const KHTN9_LESSON_SPECS: Record<string, LessonSpec> = {
  'khtn9-bai05-khuc-xa-anh-sang': {
    lessonId: 'khtn9-bai05-khuc-xa-anh-sang', workflowRef: 'WF-07',
    objectivesVi: ['Đo góc tới i và góc khúc xạ r', 'Xác định chiết suất n = sin i / sin r'],
    equipmentArchetypes: ['semicircular-slab', 'laser-source'],
    benchLayout: [
      { assetId: 'OL3D-EQP-SLB-0001', archetype: 'semicircular-slab', positionM: [0.05, 0.02] },
      { assetId: 'OL3D-EQP-LSR-0001', archetype: 'laser-source', positionM: [-0.45, 0.02] },
    ],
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
    equipmentArchetypes: ['optical-bench', 'optical-power-supply', 'optical-lamp', 'frosted-f-object', 'optical-lens', 'optical-screen'],
    benchLayout: [
      { assetId: 'OL3D-EQP-OBN-0001', archetype: 'optical-bench', positionM: [0, -0.08] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [-0.42, -0.08] },
      { assetId: 'OL3D-EQP-FOB-0001', archetype: 'frosted-f-object', positionM: [-0.28, -0.08] },
      { assetId: 'OL3D-EQP-OPT-0001', archetype: 'optical-lens', positionM: [0, -0.08] },
      { assetId: 'OL3D-EQP-SCR-0001', archetype: 'optical-screen', positionM: [0.35, -0.08] },
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.8, 0.28] },
    ],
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
    benchLayout: [
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.72, 0.14] },
      { assetId: 'OL3D-EQP-RHE-0001', archetype: 'rheostat', positionM: [-0.28, 0.14] },
      { assetId: 'OL3D-EQP-RES-0001', archetype: 'resistor-sample', positionM: [0.14, 0.14] },
      { assetId: 'OL3D-EQP-AMP-0001', archetype: 'digital-multimeter', positionM: [0.58, 0.14] },
      { assetId: 'OL3D-EQP-VOL-0001', archetype: 'digital-multimeter', positionM: [0.14, -0.22] },
    ],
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
    benchLayout: [
      { assetId: 'OL3D-EQP-SLB-0001', archetype: 'semicircular-slab', positionM: [0.05, 0.02] },
      { assetId: 'OL3D-EQP-LSR-0001', archetype: 'laser-source', positionM: [-0.45, 0.02] },
    ],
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
    equipmentArchetypes: ['optical-bench', 'optical-power-supply', 'optical-lamp', 'frosted-f-object', 'optical-lens', 'optical-screen'],
    benchLayout: [
      { assetId: 'OL3D-EQP-OBN-0001', archetype: 'optical-bench', positionM: [0, -0.08] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [-0.42, -0.08] },
      { assetId: 'OL3D-EQP-FOB-0001', archetype: 'frosted-f-object', positionM: [-0.28, -0.08] },
      { assetId: 'OL3D-EQP-OPT-0001', archetype: 'optical-lens', positionM: [0, -0.08] },
      { assetId: 'OL3D-EQP-SCR-0001', archetype: 'optical-screen', positionM: [0.35, -0.08] },
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.8, 0.28] },
    ],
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
    benchLayout: [
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.72, 0.12] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [-0.12, 0.16] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [0.42, 0.16] },
      { assetId: 'OL3D-EQP-SWT-0001', archetype: 'switch-spst', positionM: [0.15, -0.22] },
      { assetId: 'OL3D-EQP-AMP-0001', archetype: 'digital-multimeter', positionM: [0.82, -0.16] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'incandescent-lamp-socket' },
      { op: 'guardRef', ref: 'WF-13' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số đồng hồ đo' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai02-dong-nang-the-nang': {
    lessonId: 'khtn9-bai02-dong-nang-the-nang', workflowRef: 'WF-16',
    objectivesVi: ['Thả bi trên máng nghiêng, đo Δt bằng 2 cổng quang', 'Tính Wđ = ½mv² theo v trung bình và Wt = mgh'],
    equipmentArchetypes: ['inclined-track', 'photogate-sensor', 'solid-sphere', 'electronic-balance', 'ruler-30'],
    benchLayout: [
      { assetId: 'OL3D-EQP-TRK-0001', archetype: 'inclined-track', positionM: [0, -0.05] },
      { assetId: 'OL3D-EQP-PHO-0001', archetype: 'photogate-sensor', positionM: [-0.2, -0.05], attach: { toAssetId: 'OL3D-EQP-TRK-0001', slot: 'photogate-notch-A' } },
      { assetId: 'OL3D-EQP-PHO-0002', archetype: 'photogate-sensor', positionM: [0.3, -0.05], attach: { toAssetId: 'OL3D-EQP-TRK-0001', slot: 'photogate-notch-B' } },
      { assetId: 'OL3D-EQP-SPH-0001', archetype: 'solid-sphere', positionM: [-0.45, -0.05] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.88, 0.26] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.1, 0.3] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'inclined-track' },
      { op: 'guardRef', ref: 'WF-16' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số timer cổng quang 1 ms' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai03-co-nang': {
    lessonId: 'khtn9-bai03-co-nang', workflowRef: 'WF-17',
    objectivesVi: ['So sánh cơ năng tại điểm thả và khi bi lăn xuống', 'Nhận biết chuyển hóa thế năng thành động năng, cơ năng không tự tăng'],
    equipmentArchetypes: ['inclined-track', 'photogate-sensor', 'solid-sphere', 'electronic-balance', 'ruler-30'],
    benchLayout: [
      { assetId: 'OL3D-EQP-TRK-0001', archetype: 'inclined-track', positionM: [0, -0.05] },
      { assetId: 'OL3D-EQP-PHO-0001', archetype: 'photogate-sensor', positionM: [-0.2, -0.05], attach: { toAssetId: 'OL3D-EQP-TRK-0001', slot: 'photogate-notch-A' } },
      { assetId: 'OL3D-EQP-PHO-0002', archetype: 'photogate-sensor', positionM: [0.3, -0.05], attach: { toAssetId: 'OL3D-EQP-TRK-0001', slot: 'photogate-notch-B' } },
      { assetId: 'OL3D-EQP-SPH-0001', archetype: 'solid-sphere', positionM: [-0.45, -0.05] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.88, 0.26] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.1, 0.3] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'inclined-track' },
      { op: 'guardRef', ref: 'WF-17' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số timer cổng quang 1 ms' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai13-nang-luong-dong-dien-cong-suat': {
    lessonId: 'khtn9-bai13-nang-luong-dong-dien-cong-suat', workflowRef: 'WF-18',
    objectivesVi: ['Mắc mạch đèn có ampe kế, vôn kế, khóa K', 'Tính công suất P = UI và điện năng A = Pt của bóng đèn'],
    equipmentArchetypes: ['optical-power-supply', 'switch-spst', 'digital-multimeter', 'incandescent-lamp-socket'],
    benchLayout: [
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-SWT-0001', archetype: 'switch-spst', positionM: [-0.32, 0.12] },
      { assetId: 'OL3D-EQP-AMP-0001', archetype: 'digital-multimeter', positionM: [0.06, 0.12] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [0.52, 0.12] },
      { assetId: 'OL3D-EQP-VOL-0001', archetype: 'digital-multimeter', positionM: [0.52, -0.24] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'incandescent-lamp-socket' },
      { op: 'guardRef', ref: 'WF-18' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số đồng hồ đo' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai14-cam-ung-dien-tu': {
    lessonId: 'khtn9-bai14-cam-ung-dien-tu', workflowRef: 'WF-19',
    objectivesVi: ['Nam châm đứng yên thì không có dòng điện cảm ứng', 'Đưa nam châm vào/rút ra nhanh, LED đổi màu theo chiều biến thiên từ thông'],
    equipmentArchetypes: ['induction-coil-led', 'galvanometer'],
    benchLayout: [
      { assetId: 'OL3D-EQP-COIL-0001', archetype: 'induction-coil-led', positionM: [-0.1, 0.02] },
      { assetId: 'OL3D-EQP-GLV-0001', archetype: 'galvanometer', positionM: [0.5, 0.02] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'induction-coil-led' },
      { op: 'guardRef', ref: 'WF-19' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Chấm theo dấu và ngưỡng ℰ của lõi cảm ứng một nguồn' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai01-nhan-biet-dung-cu-hoa-chat': {
    lessonId: 'khtn9-bai01-nhan-biet-dung-cu-hoa-chat', workflowRef: 'WF-20',
    objectivesVi: ['Nhận biết 5 dụng cụ đo và đại lượng đo tương ứng', 'Giữ hóa chất cách xa nguồn nhiệt'],
    equipmentArchetypes: ['electronic-balance', 'graduated-cylinder', 'spring-dynamometer', 'ruler-30', 'thermometer', 'chemical-sample', 'alcohol-burner'],
    benchLayout: [
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.88, 0.26] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [-0.88, -0.26] },
      { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [0.88, 0.26] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [-0.1, -0.36] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.88, -0.26] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [0.32, 0.05] },
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [0.66, 0.05] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'electronic-balance' },
      { op: 'guardRef', ref: 'WF-20' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Chấm theo vị trí kéo thả thật trên bàn và khoảng cách an toàn của bài' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai04-cong-cong-suat': {
    lessonId: 'khtn9-bai04-cong-cong-suat', workflowRef: 'WF-23',
    objectivesVi: ['Tính công của trọng lực A = F·s trên đoạn cổng A→B', 'Tính công suất trung bình P = A/Δt từ Δt đo thật'],
    equipmentArchetypes: ['inclined-track', 'photogate-sensor', 'solid-sphere', 'electronic-balance', 'ruler-30'],
    benchLayout: [
      { assetId: 'OL3D-EQP-TRK-0001', archetype: 'inclined-track', positionM: [0, -0.05] },
      { assetId: 'OL3D-EQP-PHO-0001', archetype: 'photogate-sensor', positionM: [-0.2, -0.05], attach: { toAssetId: 'OL3D-EQP-TRK-0001', slot: 'photogate-notch-A' } },
      { assetId: 'OL3D-EQP-PHO-0002', archetype: 'photogate-sensor', positionM: [0.3, -0.05], attach: { toAssetId: 'OL3D-EQP-TRK-0001', slot: 'photogate-notch-B' } },
      { assetId: 'OL3D-EQP-SPH-0001', archetype: 'solid-sphere', positionM: [-0.45, -0.05] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.88, 0.26] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.1, 0.3] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'inclined-track' },
      { op: 'guardRef', ref: 'WF-23' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số timer cổng quang 1 ms' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai07-lang-kinh': {
    lessonId: 'khtn9-bai07-lang-kinh', workflowRef: 'WF-21',
    objectivesVi: ['Đo góc lệch D = i₁ + i₂ − A qua lăng kính', 'Tìm góc lệch cực tiểu và quan sát tán sắc đỏ–tím'],
    equipmentArchetypes: ['optical-prism', 'laser-source', 'optical-screen'],
    benchLayout: [
      { assetId: 'OL3D-EQP-LSR-0001', archetype: 'laser-source', positionM: [-0.52, 0.02] },
      { assetId: 'OL3D-EQP-PRM-0001', archetype: 'optical-prism', positionM: [-0.05, 0.02] },
      { assetId: 'OL3D-EQP-SCR-0001', archetype: 'optical-screen', positionM: [0.5, 0.02] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'optical-prism' },
      { op: 'guardRef', ref: 'WF-21' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số đo góc của dụng cụ' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
  'khtn9-bai10-kinh-lup': {
    lessonId: 'khtn9-bai10-kinh-lup', workflowRef: 'WF-22',
    objectivesVi: ['Đặt vật trong khoảng tiêu cự để được ảnh ảo phóng đại', 'Tính độ bội giác G = Đ/f = 5x'],
    equipmentArchetypes: ['magnifying-glass', 'frosted-f-object', 'ruler-30'],
    benchLayout: [
      { assetId: 'OL3D-EQP-FOB-0001', archetype: 'frosted-f-object', positionM: [-0.32, 0.02] },
      { assetId: 'OL3D-EQP-MAG-0001', archetype: 'magnifying-glass', positionM: [0.05, 0.02] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.05, 0.32] },
    ],
    steps: [{ stepId: 's1', guard: { op: 'all', children: [
      { op: 'present', archetype: 'magnifying-glass' },
      { op: 'guardRef', ref: 'WF-22' },
    ] } }],
    scoring: { toleranceFromInstrumentError: true, noteVi: 'Dung sai theo sai số thước đo khoảng cách kính–vật' },
    status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
  },
};

export async function loadLessonSpec(lessonId: string): Promise<LessonSpec | null> {
  return KHTN9_LESSON_SPECS[lessonId] ?? null;
}
