import type { LessonSpec } from './lessonTypes';

/**
 * LessonSpec KHTN 8 đợt 1+2+3 (27/12/2026), nạp lười khi chọn bài.
 * 45 bài dùng workflow/thiết bị đã có, lõi khớp bài, bố trí sẵn
 * trên bàn (học sinh kéo thả/thao tác, không tìm trong kho, không
 * nối dây/cấp nguồn sẵn). Đạt có điều kiện: chờ chấm Robot3/Robot4,
 * tay thật/máy yếu Chưa đo. Neo KNTT CHƯA KIỂM CHỨNG sách in.
 */
const ANCHOR = 'Neo KNTT CHƯA KIỂM CHỨNG sách in';
const spec = (
  lessonId: string, workflowRef: string, objectivesVi: string[],
  benchLayout: LessonSpec['benchLayout'], present: string, noteVi: string,
): LessonSpec => ({
  lessonId, workflowRef, objectivesVi,
  equipmentArchetypes: [...new Set(benchLayout.map((b) => b.archetype))],
  benchLayout,
  steps: [{ stepId: 's1', guard: { op: 'all', children: [
    { op: 'present', archetype: present },
    { op: 'guardRef', ref: workflowRef },
  ] } }],
  scoring: { toleranceFromInstrumentError: true, noteVi },
  status: 'pending-teacher-review', anchorNoteVi: ANCHOR,
});

export const KHTN8_LESSON_SPECS: Record<string, LessonSpec> = {
  'khtn8-bai01-su-dung-hoa-chat-thiet-bi-co-ban': spec(
    'khtn8-bai01-su-dung-hoa-chat-thiet-bi-co-ban', 'WF-20',
    ['Nhận biết dụng cụ đo cơ bản và đại lượng đo', 'Giữ hóa chất cách xa nguồn nhiệt, thao tác an toàn'],
    [
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.88, 0.26] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [-0.88, -0.26] },
      { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [0.88, 0.26] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [-0.1, -0.36] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.88, -0.26] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [0.32, 0.05] },
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [0.66, 0.05] },
    ], 'electronic-balance', 'Chấm theo vị trí kéo thả thật và khoảng cách an toàn của guard WF-20'),
  'khtn8-bai04-dung-dich-va-nong-do': spec(
    'khtn8-bai04-dung-dich-va-nong-do', 'WF-10',
    ['Pha dung dịch NaCl đúng khối lượng/thể tích', 'Tính nồng độ phần trăm C% = m chất tan/m dung dịch × 100%'],
    [
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.75, 0.15] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.3, 0.1] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [0.05, 0.15] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [0.45, 0.1] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.85, 0.15] },
    ], 'beaker-250', 'Dung sai theo sai số cân/ống đong; C% suy từ khối lượng thật trên bàn'),
  'khtn8-bai09-base-thang-ph': spec(
    'khtn8-bai09-base-thang-ph', 'WF-15',
    ['Chuẩn bị mẫu acid/trung tính/base', 'Đọc pH bằng giấy chỉ thị và đối chiếu pH kế'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.4, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.2, 0.05] },
      { assetId: 'OL3D-EQP-LIT-0001', archetype: 'ph-indicator-strip', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-PHM-0001', archetype: 'ph-meter', positionM: [0.5, 0.05] },
    ], 'test-tube', 'Chấm đọc pH theo mẫu thật trong ống; hóa chất mô phỏng, không tự làm thật'),
  'khtn8-bai17-luc-day-archimedes': spec(
    'khtn8-bai17-luc-day-archimedes', 'WF-09',
    ['Đo lực kế trong không khí và trong nước', 'Kiểm chứng F_A = ρ lỏng · V chìm · g với nước tràn'],
    [
      { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [-0.65, 0.1] },
      { assetId: 'OL3D-EQP-SLD-0001', archetype: 'solid-cylinder', positionM: [-0.3, 0.1] },
      { assetId: 'OL3D-EQP-OVF-0001', archetype: 'overflow-can', positionM: [0.15, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.6, 0.05] },
    ], 'overflow-can', 'Dung sai theo sai số lực kế; g một nguồn 9,80665 m/s²'),
  'khtn8-bai18-moment-luc': spec(
    'khtn8-bai18-moment-luc', 'WF-08',
    ['Treo quả nặng hai phía, tìm cân bằng quay', 'Kiểm chứng M = F·d hai phía bằng nhau'],
    [
      { assetId: 'OL3D-EQP-LEV-0001', archetype: 'lever-balance-apparatus', positionM: [0, 0.02] },
      { assetId: 'OL3D-EQP-WGT-0001', archetype: 'calibration-weight', positionM: [-0.75, 0.3] },
      { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [0.8, 0.25] },
    ], 'lever-balance-apparatus', 'Chấm vị trí cân bằng theo mô-men thật của guard WF-08'),
  'khtn8-bai19-don-bay-va-ung-dung': spec(
    'khtn8-bai19-don-bay-va-ung-dung', 'WF-08',
    ['Đổi vị trí quả nặng/điểm tựa, quan sát lợi lực', 'Kiểm chứng F₁d₁ = F₂d₂'],
    [
      { assetId: 'OL3D-EQP-LEV-0001', archetype: 'lever-balance-apparatus', positionM: [0, 0.02] },
      { assetId: 'OL3D-EQP-WGT-0001', archetype: 'calibration-weight', positionM: [-0.75, 0.3] },
      { assetId: 'OL3D-EQP-BLK-0001', archetype: 'solid-block', positionM: [0.75, 0.28] },
    ], 'lever-balance-apparatus', 'Chấm theo mô-men thật; ứng dụng đời sống chờ vòng mô hình riêng'),
  'khtn8-bai21-dong-dien-nguon-dien': spec(
    'khtn8-bai21-dong-dien-nguon-dien', 'WF-05',
    ['Chọn bộ pin làm nguồn, mắc mạch đèn kín', 'Quan sát chiều dòng điện và đèn sáng theo solver mạch'],
    [
      { assetId: 'OL3D-EQP-BAT-0001', archetype: 'battery-pack', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-SWT-0001', archetype: 'switch-spst', positionM: [-0.3, 0.12] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [0.2, 0.12] },
      { assetId: 'OL3D-EQP-AMP-0001', archetype: 'digital-multimeter', positionM: [0.7, 0.12] },
    ], 'battery-pack', 'Pin thật U = nℰ − Ir (r = 0,2 Ω/pin GIẢ ĐỊNH đã ghi); không nối dây sẵn'),
  'khtn8-bai22-mach-dien-don-gian': spec(
    'khtn8-bai22-mach-dien-don-gian', 'WF-05',
    ['Lắp mạch nguồn–khóa K–đèn–ampe kế', 'Phân biệt mạch kín/hở, đèn sáng theo solver một nguồn'],
    [
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-SWT-0001', archetype: 'switch-spst', positionM: [-0.3, 0.12] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [0.2, 0.12] },
      { assetId: 'OL3D-EQP-AMP-0001', archetype: 'digital-multimeter', positionM: [0.7, 0.12] },
    ], 'incandescent-lamp-socket', 'Guard mạch hở/ngắn mạch thật của WF-05; không nối dây sẵn'),
  'khtn8-bai24-cuong-do-dong-dien-hieu-dien-the': spec(
    'khtn8-bai24-cuong-do-dong-dien-hieu-dien-the', 'WF-05',
    ['Mắc ampe kế nối tiếp, vôn kế song song', 'Đọc I, U và đối chiếu đồng hồ kim analog bố trí sẵn'],
    [
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.8, 0.15] },
      { assetId: 'OL3D-EQP-SWT-0001', archetype: 'switch-spst', positionM: [-0.45, 0.15] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [0.05, 0.15] },
      { assetId: 'OL3D-EQP-AMP-0001', archetype: 'digital-multimeter', positionM: [0.55, 0.15] },
      { assetId: 'OL3D-EQP-VOL-0001', archetype: 'digital-multimeter', positionM: [0.05, -0.25] },
      { assetId: 'OL3D-EQP-AMA-0001', archetype: 'analog-ammeter', positionM: [-0.45, -0.25] },
      { assetId: 'OL3D-EQP-VMA-0001', archetype: 'analog-voltmeter', positionM: [0.55, -0.25] },
    ], 'digital-multimeter', 'Đạt có điều kiện: guard I/U của WF-05; đọc kim analog chưa có guard riêng (nợ Bài 25)'),
  'khtn8-bai26-nang-luong-nhiet-noi-nang': spec(
    'khtn8-bai26-nang-luong-nhiet-noi-nang', 'WF-11',
    ['Đun nước bằng đèn cồn, đo nhiệt độ theo thời gian', 'Liên hệ Q = mcΔT với số đo thật trên bàn'],
    [
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [-0.35, 0.05] },
      { assetId: 'OL3D-EQP-GRD-0001', archetype: 'wire-gauze', positionM: [-0.35, -0.2] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.45, 0.05] },
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.8, 0.1] },
    ], 'alcohol-burner', 'Dung sai theo sai số nhiệt kế; mất nhiệt môi trường là giả định ghi rõ, chưa nhiệt lượng kế'),
  'khtn8-bai02-phan-ung-hoa-hoc': spec(
    'khtn8-bai02-phan-ung-hoa-hoc', 'WF-62',
    ['Nhận biết dấu hiệu phản ứng hóa học', 'Phân biệt biến đổi vật lí và hóa học'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [0.45, 0.05] },
    ], 'test-tube', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, hóa chất mô phỏng, chờ chấm Robot3/Robot4'),
  'khtn8-bai05-bao-toan-khoi-luong-phuong-trinh-hoa-hoc': spec(
    'khtn8-bai05-bao-toan-khoi-luong-phuong-trinh-hoa-hoc', 'WF-63',
    ['Áp dụng bảo toàn khối lượng', 'Cân bằng phương trình hóa học'],
    [
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [0.45, 0.05] },
    ], 'test-tube', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, hóa chất mô phỏng, chờ chấm Robot3/Robot4'),
  'khtn8-bai06-tinh-theo-phuong-trinh-hoa-hoc': spec(
    'khtn8-bai06-tinh-theo-phuong-trinh-hoa-hoc', 'WF-64',
    ['Tính n = m/M và tỉ lệ mol theo hệ số', 'Giả định phản ứng hoàn toàn ghi rõ'],
    [
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.45, 0.05] },
    ], 'test-tube', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, hóa chất mô phỏng, chờ chấm Robot3/Robot4'),
  'khtn8-bai07-toc-do-phan-ung-chat-xuc-tac': spec(
    'khtn8-bai07-toc-do-phan-ung-chat-xuc-tac', 'WF-65',
    ['Yếu tố ảnh hưởng tốc độ phản ứng', 'Vai trò chất xúc tác'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.45, 0.05] },
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.8, 0.05] },
    ], 'test-tube', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, hóa chất mô phỏng, chờ chấm Robot3/Robot4'),
  'khtn8-bai08-acid': spec(
    'khtn8-bai08-acid', 'WF-66',
    ['Tính chất chung của acid (mô phỏng)', 'An toàn với acid, không tự làm thật'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-LIT-0001', archetype: 'ph-indicator-strip', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-PHM-0001', archetype: 'ph-meter', positionM: [0.45, 0.05] },
    ], 'test-tube', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, hóa chất mô phỏng, chờ chấm Robot3/Robot4'),
  'khtn8-bai10-oxide': spec(
    'khtn8-bai10-oxide', 'WF-67',
    ['Phân loại oxide base/acid', 'Liên hệ oxide với acid/base tương ứng'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-LIT-0001', archetype: 'ph-indicator-strip', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [0.45, 0.05] },
    ], 'test-tube', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, hóa chất mô phỏng, chờ chấm Robot3/Robot4'),
  'khtn8-bai11-muoi': spec(
    'khtn8-bai11-muoi', 'WF-68',
    ['Tính tan và kết tủa của muối', 'Tách muối bằng cô cạn'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [0.45, 0.05] },
      { assetId: 'OL3D-EQP-GRD-0001', archetype: 'wire-gauze', positionM: [0.8, 0.05] },
    ], 'test-tube', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, hóa chất mô phỏng, chờ chấm Robot3/Robot4'),
  'khtn8-bai12-phan-bon-hoa-hoc': spec(
    'khtn8-bai12-phan-bon-hoa-hoc', 'WF-69',
    ['Vai trò N/P/K và nhãn NPK', 'Bón đúng liều, tránh ô nhiễm'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [0.45, 0.05] },
    ], 'test-tube', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, hóa chất mô phỏng, chờ chấm Robot3/Robot4'),
  'khtn8-bai41-moi-truong-nhan-to-sinh-thai': spec(
    'khtn8-bai41-moi-truong-nhan-to-sinh-thai', 'WF-70',
    ['Phân loại nhân tố vô sinh/hữu sinh', 'Môi trường sống của sinh vật'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.45, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.55, 0.05] },
    ], 'beaker-250', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, neo cốc/ống mẫu, số sinh thái là mô hình ghi nhãn, chờ chấm Robot3/Robot4'),
  'khtn8-bai42-quan-the-sinh-vat': spec(
    'khtn8-bai42-quan-the-sinh-vat', 'WF-71',
    ['Đặc trưng cơ bản của quần thể', 'Mật độ, tỉ lệ giới tính (mô hình)'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.45, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.55, 0.05] },
    ], 'beaker-250', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, neo cốc/ống mẫu, số sinh thái là mô hình ghi nhãn, chờ chấm Robot3/Robot4'),
  'khtn8-bai43-quan-xa-sinh-vat': spec(
    'khtn8-bai43-quan-xa-sinh-vat', 'WF-72',
    ['Độ đa dạng, loài ưu thế/đặc trưng', 'Quan hệ giữa các loài trong quần xã'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.45, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.55, 0.05] },
    ], 'beaker-250', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, neo cốc/ống mẫu, số sinh thái là mô hình ghi nhãn, chờ chấm Robot3/Robot4'),
  'khtn8-bai44-he-sinh-thai': spec(
    'khtn8-bai44-he-sinh-thai', 'WF-73',
    ['Chuỗi/lưới thức ăn', 'Năng lượng giảm qua bậc dinh dưỡng'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.45, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.55, 0.05] },
    ], 'beaker-250', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, neo cốc/ống mẫu, số sinh thái là mô hình ghi nhãn, chờ chấm Robot3/Robot4'),
  'khtn8-bai45-sinh-quyen': spec(
    'khtn8-bai45-sinh-quyen', 'WF-74',
    ['Các phần của sinh quyển', 'Đa dạng sinh học'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.45, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.55, 0.05] },
    ], 'beaker-250', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, neo cốc/ống mẫu, số sinh thái là mô hình ghi nhãn, chờ chấm Robot3/Robot4'),
  'khtn8-bai46-can-bang-tu-nhien': spec(
    'khtn8-bai46-can-bang-tu-nhien', 'WF-75',
    ['Cân bằng tự nhiên tự điều chỉnh', 'Tác động gây mất cân bằng'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.45, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.55, 0.05] },
    ], 'beaker-250', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, neo cốc/ống mẫu, số sinh thái là mô hình ghi nhãn, chờ chấm Robot3/Robot4'),
  'khtn8-bai47-bao-ve-moi-truong': spec(
    'khtn8-bai47-bao-ve-moi-truong', 'WF-76',
    ['Hành động bảo vệ môi trường', 'Nhận biết hành động gây ô nhiễm'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.45, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.55, 0.05] },
    ], 'beaker-250', 'Đạt có điều kiện: thẻ lõi conceptCore một nguồn, neo cốc/ống mẫu, số sinh thái là mô hình ghi nhãn, chờ chấm Robot3/Robot4'),
  'khtn8-bai13-khoi-luong-rieng': spec(
    'khtn8-bai13-khoi-luong-rieng', 'WF-59',
    ['Đo m bằng cân, V bằng mực nước dâng', 'Tính ρ = m/V từ số đo thật'],
    [
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.7, 0.1] },
      { assetId: 'OL3D-EQP-SLD-0001', archetype: 'solid-cylinder', positionM: [-0.15, 0.1] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [0.4, 0.1] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.85, 0.1] },
    ], 'electronic-balance', 'Guard ρ=m/V đọc stamp m/V đo thật; sai số theo ĐCNN cân/ống đong'),
  'khtn8-bai14-thuc-hanh-xac-dinh-khoi-luong-rieng': spec(
    'khtn8-bai14-thuc-hanh-xac-dinh-khoi-luong-rieng', 'WF-60',
    ['Quy trình đo ρ trọn bài kèm ĐCNN', 'Đổi g/cm³ sang kg/m³, nhận xét sai số'],
    [
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.7, 0.1] },
      { assetId: 'OL3D-EQP-SLD-0001', archetype: 'solid-cylinder', positionM: [-0.15, 0.1] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [0.4, 0.1] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.85, 0.1] },
    ], 'graduated-cylinder', 'Guard quy trình đo ρ ± sai số ĐCNN; m/V là số đo trên bàn'),
  'khtn8-bai25-thuc-hanh-do-i-va-u': spec(
    'khtn8-bai25-thuc-hanh-do-i-va-u', 'WF-61',
    ['Mắc ampe kế kim nối tiếp, vôn kế kim song song', 'Chọn thang, đọc kim kèm ĐCNN'],
    [
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.85, 0.15] },
      { assetId: 'OL3D-EQP-SWT-0001', archetype: 'switch-spst', positionM: [-0.5, 0.15] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [-0.05, 0.15] },
      { assetId: 'OL3D-EQP-AMA-0001', archetype: 'analog-ammeter', positionM: [0.4, 0.15] },
      { assetId: 'OL3D-EQP-VMA-0001', archetype: 'analog-voltmeter', positionM: [0.05, -0.25] },
    ], 'analog-ammeter', 'Guard đọc kim: topology thật, quá thang chặn, ĐCNN = thang/30; không nối dây sẵn'),
  'khtn8-bai03-mol-va-ti-khoi-chat-khi': spec(
    'khtn8-bai03-mol-va-ti-khoi-chat-khi', 'WF-77',
    ['Mol và tỉ khối khí', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.45, 0.05] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [0.8, 0.05] },
    ], 'test-tube', 'Guard đòi cân mẫu chất trên đĩa cân + thẻ; neo ống nghiệm cho mol khí ghi nợ thiết bị'),
  'khtn8-bai15-ap-suat-tren-mot-be-mat': spec(
    'khtn8-bai15-ap-suat-tren-mot-be-mat', 'WF-78',
    ['Áp suất p = F/S', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-BLK-0001', archetype: 'solid-block', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-WGT-0001', archetype: 'calibration-weight', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [0.45, 0.05] },
    ], 'solid-block', 'Guard đòi đặt khối/quả nặng lên đĩa cân đo F + thẻ'),
  'khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen': spec(
    'khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen', 'WF-79',
    ['Áp suất chất lỏng', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.05] },
      { assetId: 'OL3D-EQP-SLD-0001', archetype: 'solid-cylinder', positionM: [0.8, 0.05] },
    ], 'beaker-250', 'Guard đòi thả vật mẫu chìm đo độ sâu + thẻ; chưa manometer thật ghi rõ'),
  'khtn8-bai23-tac-dung-cua-dong-dien': spec(
    'khtn8-bai23-tac-dung-cua-dong-dien', 'WF-80',
    ['Tác dụng dòng điện', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-PSU-0001', archetype: 'optical-power-supply', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-SWT-0001', archetype: 'switch-spst', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-AMP-0001', archetype: 'digital-multimeter', positionM: [0.45, 0.05] },
    ], 'incandescent-lamp-socket', 'Guard đòi nối mạch đèn sáng thật + thẻ'),
  'khtn8-bai28-su-truyen-nhiet': spec(
    'khtn8-bai28-su-truyen-nhiet', 'WF-81',
    ['Truyền nhiệt', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-GRD-0001', archetype: 'wire-gauze', positionM: [0.45, 0.05] },
    ], 'alcohol-burner', 'Guard đòi châm đèn cồn đun nhiệt kế trên 30 °C + thẻ'),
  'khtn8-bai29-su-no-vi-nhiet': spec(
    'khtn8-bai29-su-no-vi-nhiet', 'WF-82',
    ['Nở vì nhiệt', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [-0.6, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.3, 0.05] },
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.45, 0.05] },
    ], 'thermometer', 'Guard đòi châm đèn cồn đun nhiệt kế trên 30 °C + thẻ'),
  'khtn8-bai30-khai-quat-co-the-nguoi': spec(
    'khtn8-bai30-khai-quat-co-the-nguoi', 'WF-83',
    ['Cơ thể người', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-MIC-0001', archetype: 'optical-microscope', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.0, 0.05] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.45, -0.2] },
    ], 'optical-microscope', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai31-he-van-dong': spec(
    'khtn8-bai31-he-van-dong', 'WF-84',
    ['Hệ vận động', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-BLK-0001', archetype: 'solid-block', positionM: [0.0, 0.05] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.45, -0.2] },
    ], 'spring-dynamometer', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai32-dinh-duong-tieu-hoa': spec(
    'khtn8-bai32-dinh-duong-tieu-hoa', 'WF-85',
    ['Tiêu hóa', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-PHM-0001', archetype: 'ph-meter', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.4, 0.05] },
    ], 'ph-meter', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai33-mau-he-tuan-hoan': spec(
    'khtn8-bai33-mau-he-tuan-hoan', 'WF-86',
    ['Tuần hoàn', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-MIC-0001', archetype: 'optical-microscope', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.5, 0.05] },
    ], 'optical-microscope', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai34-he-ho-hap': spec(
    'khtn8-bai34-he-ho-hap', 'WF-87',
    ['Hô hấp', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.0, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.5, 0.05] },
    ], 'digital-stopwatch', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai35-he-bai-tiet': spec(
    'khtn8-bai35-he-bai-tiet', 'WF-88',
    ['Bài tiết', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.0, 0.05] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.55, 0.05] },
    ], 'graduated-cylinder', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai36-dieu-hoa-moi-truong-trong': spec(
    'khtn8-bai36-dieu-hoa-moi-truong-trong', 'WF-89',
    ['Cân bằng nội môi', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-PHM-0001', archetype: 'ph-meter', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.6, 0.05] },
    ], 'thermometer', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai37-he-than-kinh-giac-quan': spec(
    'khtn8-bai37-he-than-kinh-giac-quan', 'WF-90',
    ['Thần kinh, giác quan', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-MAG-0001', archetype: 'magnifying-glass', positionM: [-0.1, 0.05] },
      { assetId: 'OL3D-EQP-FOB-0001', archetype: 'frosted-f-object', positionM: [-0.55, 0.05] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.5, 0.05] },
    ], 'magnifying-glass', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai38-he-noi-tiet': spec(
    'khtn8-bai38-he-noi-tiet', 'WF-91',
    ['Nội tiết', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.15, 0.05] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [0.45, 0.05] },
    ], 'test-tube', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai39-da-dieu-hoa-than-nhiet': spec(
    'khtn8-bai39-da-dieu-hoa-than-nhiet', 'WF-92',
    ['Da, thân nhiệt', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.6, 0.05] },
    ], 'thermometer', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
  'khtn8-bai40-sinh-san-o-nguoi': spec(
    'khtn8-bai40-sinh-san-o-nguoi', 'WF-93',
    ['Sinh sản ở người', 'Mô hình học tập ghi nhãn, neo KNTT CHƯA KIỂM CHỨNG'],
    [
      { assetId: 'OL3D-EQP-MIC-0001', archetype: 'optical-microscope', positionM: [-0.5, 0.05] },
      { assetId: 'OL3D-EQP-DNA-0001', archetype: 'dna-double-helix', positionM: [0.1, 0.05] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.6, 0.05] },
    ], 'optical-microscope', 'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị (chưa mô hình cơ thể qua cổng 5 trục), không đếm bài đạt trọn; thẻ conceptCore một nguồn, không chẩn đoán'),
};

export async function loadLessonSpecKhtn8(lessonId: string): Promise<LessonSpec | null> {
  return KHTN8_LESSON_SPECS[lessonId] ?? null;
}
