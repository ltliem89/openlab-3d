import type { LessonSpec } from './lessonTypes';

/**
 * LessonSpec KHTN 7 đợt 1 (27/12/2026), nạp lười khi chọn bài.
 * 42 bài: 4 bài đợt 1 dùng workflow đã có + 38 bài đợt 2 thẻ khái niệm WF-94..131, lõi khớp bài, bố trí sẵn trên
 * bàn (học sinh kéo thả/thao tác, không tìm trong kho). Đạt có điều
 * kiện: chờ chấm Robot3/Robot4, tay thật/máy yếu Chưa đo.
 * Neo KNTT CHƯA KIỂM CHỨNG sách in.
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

const WF20_LAYOUT: LessonSpec['benchLayout'] = [
  { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.88, 0.26] },
  { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [-0.88, -0.26] },
  { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [0.88, 0.26] },
  { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [-0.1, -0.36] },
  { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.88, -0.26] },
  { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [0.32, 0.05] },
  { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [0.66, 0.05] },
];

const WF04_LAYOUT: LessonSpec['benchLayout'] = [
  { assetId: 'OL3D-EQP-TRK-0001', archetype: 'inclined-track', positionM: [0, -0.05] },
  { assetId: 'OL3D-EQP-PHO-0001', archetype: 'photogate-sensor', positionM: [-0.2, -0.05], attach: { toAssetId: 'OL3D-EQP-TRK-0001', slot: 'photogate-notch-A' } },
  { assetId: 'OL3D-EQP-PHO-0002', archetype: 'photogate-sensor', positionM: [0.3, -0.05], attach: { toAssetId: 'OL3D-EQP-TRK-0001', slot: 'photogate-notch-B' } },
  { assetId: 'OL3D-EQP-SPH-0001', archetype: 'solid-sphere', positionM: [-0.45, -0.05] },
  { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.1, 0.3] },
  { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.75, 0.25] },
];

export const KHTN7_LESSON_SPECS: Record<string, LessonSpec> = {
  'khtn7-bai01-phuong-phap-va-ki-nang-hoc-tap-mon-khoa-hoc-tu-nhien': spec(
    'khtn7-bai01-phuong-phap-va-ki-nang-hoc-tap-mon-khoa-hoc-tu-nhien', 'WF-20',
    ['Nhận biết dụng cụ đo cơ bản và đại lượng đo tương ứng', 'Giữ hoá chất cách xa nguồn nhiệt, thao tác an toàn'],
    WF20_LAYOUT, 'electronic-balance',
    'Chấm theo vị trí kéo thả thật trên bàn và khoảng cách an toàn của guard WF-20'),
  'khtn7-bai08-toc-do-chuyen-dong': spec(
    'khtn7-bai08-toc-do-chuyen-dong', 'WF-04',
    ['Tính tốc độ v = s/Δt từ quãng đường hai khấc cổng và Δt cổng quang ghi', 'Đổi đơn vị m/s ↔ km/h'],
    WF04_LAYOUT, 'inclined-track',
    'Dung sai theo sai số timer cổng quang; s = 0,50 m giữa hai khấc, không bịa số đo'),
  'khtn7-bai09-do-toc-do': spec(
    'khtn7-bai09-do-toc-do', 'WF-04',
    ['Bố trí máng nghiêng, kẹp hai cổng quang vào khấc, thả bi', 'Đo Δt bằng cổng quang và tính tốc độ trung bình kèm sai số'],
    WF04_LAYOUT, 'inclined-track',
    'Guard WF-04 đòi bi qua thật cổng A rồi B; thiếu Δt đo thật thì chặn'),
  'khtn7-bai32-thuc-hanh-chung-minh-than-van-chuyen-nuoc-va-la-thoat-hoi-nuoc': spec(
    'khtn7-bai32-thuc-hanh-chung-minh-than-van-chuyen-nuoc-va-la-thoat-hoi-nuoc', 'WF-14',
    ['So sánh mực nước tụt ở bình cành có lá và bình cành tỉa lá (đối chứng)', 'Kết luận lá thoát hơi nước qua khí khổng'],
    [
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [-0.45, 0.05] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.05, 0.05] },
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.45, -0.25] },
      { assetId: 'OL3D-EQP-TWG-0002', archetype: 'plant-twig-bare', positionM: [0.05, -0.25] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.6, 0.05] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.9, -0.2] },
    ], 'erlenmeyer-flask',
    'Đạt có điều kiện: phần lá thoát hơi nước WF-14; phần thân vận chuyển nước màu chưa có thiết bị qua cổng, ghi rõ chưa làm'),
  'khtn7-bai02-nguyen-tu': spec(
    'khtn7-bai02-nguyen-tu', 'WF-94',
    ['Nắm khái niệm cốt lõi: Nguyên tử', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-MAG-0001', archetype: 'magnifying-glass', positionM: [0.45, 0.12] },
    ], 'chemical-sample',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-94'),
  'khtn7-bai03-nguyen-to-hoa-hoc': spec(
    'khtn7-bai03-nguyen-to-hoa-hoc', 'WF-95',
    ['Nắm khái niệm cốt lõi: Nguyên tố', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-LIT-0001', archetype: 'ph-indicator-strip', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.45, 0.12] },
    ], 'chemical-sample',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-95'),
  'khtn7-bai04-so-luoc-ve-bang-tuan-hoan-cac-nguyen-to-hoa-hoc': spec(
    'khtn7-bai04-so-luoc-ve-bang-tuan-hoan-cac-nguyen-to-hoa-hoc', 'WF-96',
    ['Nắm khái niệm cốt lõi: Bảng tuần hoàn', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-LIT-0001', archetype: 'ph-indicator-strip', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.45, 0.12] },
    ], 'ph-indicator-strip',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-96'),
  'khtn7-bai05-phan-tu-don-chat-hop-chat': spec(
    'khtn7-bai05-phan-tu-don-chat-hop-chat', 'WF-97',
    ['Nắm khái niệm cốt lõi: Phân tử, hợp chất', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.12] },
    ], 'test-tube',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-97'),
  'khtn7-bai06-gioi-thieu-ve-lien-ket-hoa-hoc': spec(
    'khtn7-bai06-gioi-thieu-ve-lien-ket-hoa-hoc', 'WF-98',
    ['Nắm khái niệm cốt lõi: Liên kết hoá học', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-LIT-0001', archetype: 'ph-indicator-strip', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.45, 0.12] },
    ], 'test-tube',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-98'),
  'khtn7-bai07-hoa-tri-va-cong-thuc-hoa-hoc': spec(
    'khtn7-bai07-hoa-tri-va-cong-thuc-hoa-hoc', 'WF-99',
    ['Nắm khái niệm cốt lõi: Hoá trị, công thức', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-NAC-0001', archetype: 'chemical-sample', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-BAL-0001', archetype: 'electronic-balance', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.45, 0.12] },
    ], 'electronic-balance',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-99'),
  'khtn7-bai10-do-thi-quang-duong-thoi-gian': spec(
    'khtn7-bai10-do-thi-quang-duong-thoi-gian', 'WF-100',
    ['Nắm khái niệm cốt lõi: Đồ thị s–t', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TRK-0001', archetype: 'inclined-track', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-PHO-0001', archetype: 'photogate-sensor', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-PHO-0002', archetype: 'photogate-sensor', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-SPH-0001', archetype: 'solid-sphere', positionM: [0.45, 0.12] },
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.8, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [-0.35, -0.28] },
    ], 'inclined-track',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-100'),
  'khtn7-bai11-thao-luan-ve-anh-huong-cua-toc-do-trong-an-toan-giao-thong': spec(
    'khtn7-bai11-thao-luan-ve-anh-huong-cua-toc-do-trong-an-toan-giao-thong', 'WF-101',
    ['Nắm khái niệm cốt lõi: Tốc độ, an toàn', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TRK-0001', archetype: 'inclined-track', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-SPH-0001', archetype: 'solid-sphere', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.45, 0.12] },
    ], 'inclined-track',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-101'),
  'khtn7-bai12-song-am': spec(
    'khtn7-bai12-song-am', 'WF-102',
    ['Nắm khái niệm cốt lõi: Sóng âm', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-BLK-0001', archetype: 'solid-block', positionM: [0.45, 0.12] },
    ], 'spring-dynamometer',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-102'),
  'khtn7-bai13-do-to-va-do-cao-cua-am': spec(
    'khtn7-bai13-do-to-va-do-cao-cua-am', 'WF-103',
    ['Nắm khái niệm cốt lõi: Độ to, độ cao âm', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-SPH-0001', archetype: 'solid-sphere', positionM: [0.45, 0.12] },
    ], 'spring-dynamometer',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-103'),
  'khtn7-bai14-phan-xa-am-chong-o-nhiem-tieng-on': spec(
    'khtn7-bai14-phan-xa-am-chong-o-nhiem-tieng-on', 'WF-104',
    ['Nắm khái niệm cốt lõi: Phản xạ âm', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-SCR-0001', archetype: 'optical-screen', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-DYN-0001', archetype: 'spring-dynamometer', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-BLK-0001', archetype: 'solid-block', positionM: [0.45, 0.12] },
    ], 'optical-screen',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-104'),
  'khtn7-bai15-nang-luong-anh-sang-tia-sang-vung-toi': spec(
    'khtn7-bai15-nang-luong-anh-sang-tia-sang-vung-toi', 'WF-105',
    ['Nắm khái niệm cốt lõi: Tia sáng, vùng tối', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-SCR-0001', archetype: 'optical-screen', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-BLK-0001', archetype: 'solid-block', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-FOB-0001', archetype: 'frosted-f-object', positionM: [0.45, 0.12] },
    ], 'optical-lamp',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-105'),
  'khtn7-bai16-su-phan-xa-anh-sang': spec(
    'khtn7-bai16-su-phan-xa-anh-sang', 'WF-106',
    ['Nắm khái niệm cốt lõi: Phản xạ ánh sáng', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-LSR-0001', archetype: 'laser-source', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-SCR-0001', archetype: 'optical-screen', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-SLB-0001', archetype: 'semicircular-slab', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.45, 0.12] },
    ], 'laser-source',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-106'),
  'khtn7-bai17-anh-cua-vat-qua-guong-phang': spec(
    'khtn7-bai17-anh-cua-vat-qua-guong-phang', 'WF-107',
    ['Nắm khái niệm cốt lõi: Ảnh gương phẳng', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-SCR-0001', archetype: 'optical-screen', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-FOB-0001', archetype: 'frosted-f-object', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.45, 0.12] },
    ], 'optical-screen',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-107'),
  'khtn7-bai18-nam-cham': spec(
    'khtn7-bai18-nam-cham', 'WF-108',
    ['Nắm khái niệm cốt lõi: Nam châm', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-STR-0001', archetype: 'magnetic-stirrer', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-BLK-0001', archetype: 'solid-block', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-SLD-0001', archetype: 'solid-cylinder', positionM: [0.45, 0.12] },
    ], 'magnetic-stirrer',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-108'),
  'khtn7-bai19-tu-truong': spec(
    'khtn7-bai19-tu-truong', 'WF-109',
    ['Nắm khái niệm cốt lõi: Từ trường', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-STR-0001', archetype: 'magnetic-stirrer', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-BLK-0001', archetype: 'solid-block', positionM: [0.45, 0.12] },
    ], 'magnetic-stirrer',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-109'),
  'khtn7-bai20-che-tao-nam-cham-dien-don-gian': spec(
    'khtn7-bai20-che-tao-nam-cham-dien-don-gian', 'WF-110',
    ['Nắm khái niệm cốt lõi: Nam châm điện', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-COIL-0001', archetype: 'induction-coil-led', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-BAT-0001', archetype: 'battery-pack', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-SWT-0001', archetype: 'switch-spst', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-SOC-0001', archetype: 'incandescent-lamp-socket', positionM: [0.45, 0.12] },
    ], 'induction-coil-led',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-110'),
  'khtn7-bai21-khai-quat-ve-trao-doi-chat-va-chuyen-hoa-nang-luong': spec(
    'khtn7-bai21-khai-quat-ve-trao-doi-chat-va-chuyen-hoa-nang-luong', 'WF-111',
    ['Nắm khái niệm cốt lõi: Trao đổi chất', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-111'),
  'khtn7-bai22-quang-hop-o-thuc-vat': spec(
    'khtn7-bai22-quang-hop-o-thuc-vat', 'WF-112',
    ['Nắm khái niệm cốt lõi: Quang hợp', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-112'),
  'khtn7-bai23-mot-so-yeu-to-anh-huong-den-quang-hop': spec(
    'khtn7-bai23-mot-so-yeu-to-anh-huong-den-quang-hop', 'WF-113',
    ['Nắm khái niệm cốt lõi: Yếu tố quang hợp', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.45, 0.12] },
    ], 'optical-lamp',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-113'),
  'khtn7-bai24-thuc-hanh-chung-minh-quang-hop-o-cay-xanh': spec(
    'khtn7-bai24-thuc-hanh-chung-minh-quang-hop-o-cay-xanh', 'WF-114',
    ['Nắm khái niệm cốt lõi: Chứng minh quang hợp', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.45, 0.12] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.8, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-114'),
  'khtn7-bai25-ho-hap-te-bao': spec(
    'khtn7-bai25-ho-hap-te-bao', 'WF-115',
    ['Nắm khái niệm cốt lõi: Hô hấp tế bào', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.12] },
    ], 'erlenmeyer-flask',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-115'),
  'khtn7-bai26-mot-so-yeu-to-anh-huong-den-ho-hap-te-bao': spec(
    'khtn7-bai26-mot-so-yeu-to-anh-huong-den-ho-hap-te-bao', 'WF-116',
    ['Nắm khái niệm cốt lõi: Yếu tố hô hấp', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-ALC-0001', archetype: 'alcohol-burner', positionM: [0.45, 0.12] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [0.8, 0.12] },
    ], 'thermometer',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-116'),
  'khtn7-bai27-thuc-hanh-ho-hap-o-thuc-vat': spec(
    'khtn7-bai27-thuc-hanh-ho-hap-o-thuc-vat', 'WF-117',
    ['Nắm khái niệm cốt lõi: Hô hấp thực vật', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.12] },
    ], 'erlenmeyer-flask',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-117'),
  'khtn7-bai28-trao-doi-khi-o-sinh-vat': spec(
    'khtn7-bai28-trao-doi-khi-o-sinh-vat', 'WF-118',
    ['Nắm khái niệm cốt lõi: Trao đổi khí', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-118'),
  'khtn7-bai29-vai-tro-cua-nuoc-va-chat-dinh-duong-doi-voi-sinh-vat': spec(
    'khtn7-bai29-vai-tro-cua-nuoc-va-chat-dinh-duong-doi-voi-sinh-vat', 'WF-119',
    ['Nắm khái niệm cốt lõi: Nước, dinh dưỡng', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-CYL-0001', archetype: 'graduated-cylinder', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.45, 0.12] },
    ], 'graduated-cylinder',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-119'),
  'khtn7-bai30-trao-doi-nuoc-va-chat-dinh-duong-o-thuc-vat': spec(
    'khtn7-bai30-trao-doi-nuoc-va-chat-dinh-duong-o-thuc-vat', 'WF-120',
    ['Nắm khái niệm cốt lõi: Vận chuyển ở cây', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.45, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-120'),
  'khtn7-bai31-trao-doi-nuoc-va-chat-dinh-duong-o-dong-vat': spec(
    'khtn7-bai31-trao-doi-nuoc-va-chat-dinh-duong-o-dong-vat', 'WF-121',
    ['Nắm khái niệm cốt lõi: Trao đổi ở động vật', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TUB-0001', archetype: 'test-tube', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-BKR-0001', archetype: 'beaker-250', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-PHM-0001', archetype: 'ph-meter', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.12] },
    ], 'test-tube',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-121'),
  'khtn7-bai33-cam-ung-o-sinh-vat-va-tap-tinh-o-dong-vat': spec(
    'khtn7-bai33-cam-ung-o-sinh-vat-va-tap-tinh-o-dong-vat', 'WF-122',
    ['Nắm khái niệm cốt lõi: Cảm ứng, tập tính', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-MAG-0001', archetype: 'magnifying-glass', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.45, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-122'),
  'khtn7-bai34-van-dung-hien-tuong-cam-ung-o-sinh-vat-vao-thuc-tien': spec(
    'khtn7-bai34-van-dung-hien-tuong-cam-ung-o-sinh-vat-vao-thuc-tien', 'WF-123',
    ['Nắm khái niệm cốt lõi: Ứng dụng cảm ứng', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.45, 0.12] },
    ], 'optical-lamp',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-123'),
  'khtn7-bai35-thuc-hanh-cam-ung-o-sinh-vat': spec(
    'khtn7-bai35-thuc-hanh-cam-ung-o-sinh-vat', 'WF-124',
    ['Nắm khái niệm cốt lõi: Thực hành cảm ứng', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-STW-0001', archetype: 'digital-stopwatch', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.45, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-124'),
  'khtn7-bai36-khai-quat-ve-sinh-truong-va-phat-trien-o-sinh-vat': spec(
    'khtn7-bai36-khai-quat-ve-sinh-truong-va-phat-trien-o-sinh-vat', 'WF-125',
    ['Nắm khái niệm cốt lõi: Sinh trưởng, phát triển', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.45, 0.12] },
    ], 'ruler-30',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-125'),
  'khtn7-bai37-ung-dung-sinh-truong-va-phat-trien-o-sinh-vat-vao-thuc-tien': spec(
    'khtn7-bai37-ung-dung-sinh-truong-va-phat-trien-o-sinh-vat-vao-thuc-tien', 'WF-126',
    ['Nắm khái niệm cốt lõi: Ứng dụng sinh trưởng', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.45, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-126'),
  'khtn7-bai38-thuc-hanh-quan-sat-mo-ta-su-sinh-truong-va-phat-trien-o-mot-so-sinh-vat': spec(
    'khtn7-bai38-thuc-hanh-quan-sat-mo-ta-su-sinh-truong-va-phat-trien-o-mot-so-sinh-vat', 'WF-127',
    ['Nắm khái niệm cốt lõi: Quan sát sinh trưởng', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-MAG-0001', archetype: 'magnifying-glass', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-RUL-0001', archetype: 'ruler-30', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-MIC-0001', archetype: 'optical-microscope', positionM: [0.45, 0.12] },
    ], 'optical-microscope',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-127'),
  'khtn7-bai39-sinh-san-vo-tinh-o-sinh-vat': spec(
    'khtn7-bai39-sinh-san-vo-tinh-o-sinh-vat', 'WF-128',
    ['Nắm khái niệm cốt lõi: Sinh sản vô tính', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-MIC-0001', archetype: 'optical-microscope', positionM: [0.45, 0.12] },
    ], 'plant-twig-leafy',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-128'),
  'khtn7-bai40-sinh-san-huu-tinh-o-sinh-vat': spec(
    'khtn7-bai40-sinh-san-huu-tinh-o-sinh-vat', 'WF-129',
    ['Nắm khái niệm cốt lõi: Sinh sản hữu tính', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-MAG-0001', archetype: 'magnifying-glass', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-MIC-0001', archetype: 'optical-microscope', positionM: [0.45, 0.12] },
    ], 'magnifying-glass',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-129'),
  'khtn7-bai41-mot-so-yeu-to-anh-huong-va-dieu-hoa-dieu-khien-sinh-san-o-sinh-vat': spec(
    'khtn7-bai41-mot-so-yeu-to-anh-huong-va-dieu-hoa-dieu-khien-sinh-san-o-sinh-vat', 'WF-130',
    ['Nắm khái niệm cốt lõi: Điều hoà sinh sản', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-THM-0001', archetype: 'thermometer', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-WDP-1000', archetype: 'water-dispenser', positionM: [0.45, 0.12] },
    ], 'thermometer',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-130'),
  'khtn7-bai42-co-the-sinh-vat-la-mot-the-thong-nhat': spec(
    'khtn7-bai42-co-the-sinh-vat-la-mot-the-thong-nhat', 'WF-131',
    ['Nắm khái niệm cốt lõi: Thể thống nhất', 'Thao tác thiết bị neo tương ứng bài bố trí sẵn trên bàn'],
    [
      { assetId: 'OL3D-EQP-TWG-0001', archetype: 'plant-twig-leafy', positionM: [-0.75, 0.12] },
      { assetId: 'OL3D-EQP-MIC-0001', archetype: 'optical-microscope', positionM: [-0.35, 0.12] },
      { assetId: 'OL3D-EQP-OLP-0001', archetype: 'optical-lamp', positionM: [0.05, 0.12] },
      { assetId: 'OL3D-EQP-FLK-0001', archetype: 'erlenmeyer-flask', positionM: [0.45, 0.12] },
    ], 'optical-microscope',
    'Chạy thẻ — neo CHƯA ĐẠT cổng thiết bị 5 trục; chấm thẻ conceptCore mẫu ẩn seed + guard thao tác thiết bị thật của WF-131'),
};

export async function loadLessonSpecKhtn7(lessonId: string): Promise<LessonSpec | null> {
  return KHTN7_LESSON_SPECS[lessonId] ?? null;
}
