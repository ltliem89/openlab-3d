/**
 * OPENLAB 3D — MASTER EXPERIMENT WORKFLOWS DEFINITIONS (WF-01 .. WF-15)
 * Standards: SGK KHTN 6, 7, 8, 9 Bộ GD&ĐT & Master Spec v3.0.0
 * Architecture: Finite-State Machine (FSM), Precondition Guards, AR Neural Guides
 */

import { SceneInstance } from '../domain/types';
// Vòng 15 (a.1): lan truyền GUM cho v = s/Δt (WF-04 s3).
import {
  IsoGUMMetrologyEngine,
  TT38_METROLOGY_CATALOG,
} from '../core-physics/IsoGUMMetrologyEngine';
// Vòng 13 (1e) — Mô tả ngắn gọn topology của đồng hồ để đưa vào reasonParams
// (vd guard.wf12.s1w). Chuỗi tiếng Việt trong params là giới hạn i18n đã
// biết (như nhãn terminal trong builder); câu khung vẫn dịch qua reasonKey.
export function meterTopologyVi(topology?: string): string {
  if (topology === 'parallel') return 'mắc song song';
  if (topology === 'invalid') return 'mắc sai (2 đầu dây chung một nút)';
  if (topology === 'series') return 'mắc nối tiếp';
  return 'chưa nối dây';
}

// Vòng 14 (1b): tên tiếng Việt của topology mạch nối dây (dùng trong
// reasonParams.p0 của guard WF-13 — khung câu dịch qua reasonKey; giới hạn
// đã ghi trong doc Vòng 14, như reasonVi).
export function wiredTopologyVi(topology?: string): string {
  if (topology === 'series') return 'nối tiếp';
  if (topology === 'parallel') return 'song song';
  if (topology === 'mixed') return 'trộn lẫn nối tiếp và song song';
  if (topology === 'open') return 'hở mạch (thiếu dây)';
  return 'chưa đủ 2 bóng';
}
// Vòng 15 (a.3): U95(góc tới i) đọc trên đĩa chia độ 360° (vạch nhỏ 5°).
// U95 = 2·u_rand = 2·5/(2√3) ≈ 2,9°. Tính từ entry TT38 PROTRACTOR_360
// (nguồn duy nhất); làm tròn 1 chữ số thập phân. Dung sai guard
// |i−45°| ≤ 2° áp cho giá trị đặt bằng thanh trượt (chính xác trong sim),
// KHÔNG phải số đọc trên đĩa — xem doc Vòng 15.
// Vòng 16 (c.2): lệnh cấm lan truyền U(n) được DỠ CÓ ĐIỀU KIỆN — chỉ với
// helper mới propagateRefractiveIndexUncertainty NHẬN r độc lập (số đọc
// tay của học sinh) làm tham số. Cấm cũ vẫn đúng cho trường hợp r suy ra
// từ i: helper propagateSnellUncertainty (tự tính r = asin(sin i / 1,5))
// VẪN BỊ CẤM và không tồn tại trong codebase — test khóa tĩnh.
function protractorU95(): { value: number; viText: string } {
  const split = IsoGUMMetrologyEngine.splitSystematicRandom(
    TT38_METROLOGY_CATALOG.PROTRACTOR_360,
  );
  const u95 = split ? 2 * split.uCombined : 2.8867513459481287;
  const value = Math.round(u95 * 10) / 10; // 2.9
  return { value, viText: value.toFixed(1).replace('.', ',') };
}

// Vòng 5 (B): số hiển thị trong reason dùng g live từ kho môi trường.
import { getGravityMps2 } from '../three-runtime/environmentStore';
// Vòng 16 §5 (2): format số hiển thị trong reasonVi khớp translate()
// (min 0 chữ số thập phân) để parity (D) verify-i18n luôn đúng — xem
// ghi chú trong formatViNumberTrimmed (measurementDisplay.ts).
import { formatViNumberTrimmed } from '../core-physics/measurementDisplay';

export interface WorkflowStepSpec {
  stepIndex: number;
  stepId: string;
  titleVi: string;
  titleEn: string;
  instructionVi: string;
  scientificConceptVi: string;
  mathFormulaLatex: string;
  requiredArchetypes: string[];
  requiredConnectors?: string[];
  suggestedActionVi: string;
  /**
   * Vong 10 (3): khoa dich song song cho du lieu huong dan (mau reasonKey
   * Vong 7). Vong 15 (B): ap cho 3 workflow thi diem WF-08/WF-01/WF-12
   * (xem guidePilotConfig.ts). instructionParams/actionParams khai bao san
   * (WF-08 khong can params vi so da co dinh trong de bai) de workflow sau
   * tai dung. Hint theo buoc (guide.wfXX.sN.hint): chi nhanh fail chinh
   * cua buoc moi co hintKey; cac nhanh khac giu hintVi rieng (card
   * fallback ve hintVi) — xem doc Vong 15.
   */
  instructionKey?: string;
  instructionParams?: Record<string, number | string | undefined>;
  actionKey?: string;
  actionParams?: Record<string, number | string | undefined>;
  validationGuard: (instances: SceneInstance[], topology?: any) => {
    isPassed: boolean;
    reasonVi: string;
    hintVi?: string;
    /** Vong 10 (3): khoa dich song song cua hintVi (mau reasonKey Vong 7). */
    hintKey?: string;
    hintParams?: Record<string, number | string | undefined>;
    /**
     * Vong 7 (C) i18n — khoa dich song song voi reasonVi (KHONG thay doi
     * reasonVi de khoi vo test guard): UI uu tien dich qua reasonKey khi co,
     * fallback ve reasonVi khi khong co. reasonParams chua cac gia tri dong
     * {p0}..{pN} cua template (giong bieu thuc ${...} goc trong reasonVi).
     * Kieu chua `| undefined` vi TS chuan hoa union cac return (them
     * `?: undefined` cho thuoc tinh chi co o mot so return) va mot so
     * bieu thuc goc co kieu `string | undefined` — runtime van la chuoi/so
     * khi guard di toi return do; t() giu nguyen placeholder neu gap undefined.
     */
    reasonKey?: string;
    reasonParams?: Record<string, number | string | undefined>;
  };
}

export interface ExperimentWorkflowDefinition {
  workflowId: string;
  titleVi: string;
  titleEn: string;
  curriculumLessonVi: string;
  subject: 'physics' | 'chemistry' | 'biology' | 'stem';
  gradeLevel: 6 | 7 | 8 | 9;
  descriptionVi: string;
  targetCompetenciesVi: string[];
  steps: WorkflowStepSpec[];
}

export const EXPERIMENT_WORKFLOWS: Record<string, ExperimentWorkflowDefinition> = {
  // =========================================================================
  // WF-01: ĐO KHỐI LƯỢNG VÀ TRỪ BÌ (TARE) BẰNG CÂN ĐIỆN TỬ
  // =========================================================================
  'WF-01': {
    workflowId: 'WF-01',
    titleVi: 'Đo khối lượng và thực hành trừ bì (TARE) bằng cân điện tử',
    titleEn: 'Measure mass and practise tare (TARE) with an electronic balance',
    curriculumLessonVi: 'KHTN 6 · Bài 4: Đo khối lượng | KHTN 8 · Bài 14: Đo khối lượng riêng',
    subject: 'physics',
    gradeLevel: 6,
    descriptionVi: 'Học sinh làm quen với quy trình chuẩn hóa điểm 0, đặt cốc đong, bấm phím TARE để trừ bì và xác định khối lượng tịnh của chất lỏng / mẫu vật.',
    targetCompetenciesVi: ['Kỹ năng sử dụng cân điện tử chính xác', 'Kỹ thuật trừ bì (TARE)', 'Xác định khối lượng tịnh $m_{\\text{tinh}} = m_{\\text{tong}} - m_{\\text{bi}}$'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF01-STEP-01',
        titleVi: 'Bước 1: Bật nguồn cân và kiểm tra điểm 0',
        titleEn: 'Step 1: Switch on the balance and check the zero point',
        instructionVi: 'Đặt cân điện tử trên bàn thí nghiệm, bấm công tắc nguồn ON và đảm bảo màn hình hiển thị 0.00 g.',
        instructionKey: 'guide.wf01.s1.instruction',
        scientificConceptVi: 'Chuẩn hóa mốc đo lường và hiệu chuẩn cảm biến lực loadcell.',
        mathFormulaLatex: '$m_0 = 0.00\\text{ g}$',
        requiredArchetypes: ['electronic-balance'],
        suggestedActionVi: 'Kéo Cân điện tử lên bàn và nhấn nút ON',
        actionKey: 'guide.wf01.s1.action',
        validationGuard: (instances) => {
          const balance = instances.find((i) => i.assetId.includes('BAL') || i.instanceState.isPoweredOn !== undefined);
          if (!balance) return { isPassed: false, reasonVi: 'Chưa đưa cân điện tử lên bàn thí nghiệm', reasonKey: 'guard.wf01.s1a', reasonParams: {}, hintVi: 'Kéo Cân điện tử từ thanh công cụ vào bàn' };
          const isPoweredOn = balance.instanceState.isPoweredOn !== false;
          if (!isPoweredOn) return { isPassed: false, reasonVi: 'Cân chưa được bật nguồn', reasonKey: 'guard.wf01.s1b', reasonParams: {}, hintVi: 'Bấm nút nguồn trên cân điện tử', hintKey: 'guide.wf01.s1.hint' };
          return { isPassed: true, reasonVi: 'Cân đã bật nguồn và sẵn sàng ở điểm 0.00 g', reasonKey: 'guard.wf01.s1c', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF01-STEP-02',
        titleVi: 'Bước 2: Đặt cốc đong lên đĩa cân để đọc khối lượng vỏ cốc',
        titleEn: 'Step 2: Place the measuring beaker on the pan to read the beaker mass',
        instructionVi: 'Đặt cốc đong (Beaker 250ml) vào chính tâm đĩa cân để ghi nhận khối lượng bì ban đầu.',
        instructionKey: 'guide.wf01.s2.instruction',
        scientificConceptVi: 'Khối lượng thô gồm cả vật chứa (khối lượng bì $m_{\\text{bi}}$).',
        mathFormulaLatex: '$m_{\\text{bi}} \\approx 85.0\\text{ g}$',
        requiredArchetypes: ['electronic-balance', 'beaker-250'],
        suggestedActionVi: 'Thả cốc đong lên đĩa cân',
        actionKey: 'guide.wf01.s2.action',
        validationGuard: (instances) => {
          const balance = instances.find((i) => i.assetId.includes('BAL'));
          const beaker = instances.find((i) => i.assetId.includes('BKR'));
          if (!balance || !beaker) return { isPassed: false, reasonVi: 'Cần có cả cân điện tử và cốc đong trên bàn', reasonKey: 'guard.wf01.s2a', reasonParams: {} };
          const rawMass = Number(balance.instanceState.measuredMassG ?? 0);
          if (rawMass <= 10.0) return { isPassed: false, reasonVi: 'Chưa đặt cốc đong lên đĩa cân', reasonKey: 'guard.wf01.s2b', reasonParams: {}, hintVi: 'Kéo cốc đong đặt lên đĩa cân', hintKey: 'guide.wf01.s2.hint' };
          return { isPassed: true, reasonVi: `Đã đặt cốc lên đĩa cân ($m_{\\text{bi}} = ${rawMass.toFixed(1)}\\text{ g}$)`, reasonKey: 'guard.wf01.s2c', reasonParams: { p0: rawMass.toFixed(1) } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF01-STEP-03',
        titleVi: 'Bước 3: Bấm phím TARE để trừ bì về 0.00 g',
        titleEn: 'Step 3: Press TARE to zero the balance (0.00 g)',
        instructionVi: 'Bấm phím TARE trên cân điện tử để trừ khối lượng vỏ cốc, chuẩn bị đo chất lỏng hoặc mẫu vật.',
        instructionKey: 'guide.wf01.s3.instruction',
        scientificConceptVi: 'Quy không cảm ứng tải trọng để đo trực tiếp khối lượng tịnh.',
        mathFormulaLatex: '$m_{\\text{hien thi}} = m_{\\text{tong}} - m_{\\text{bi}} = 0.00\\text{ g}$',
        requiredArchetypes: ['electronic-balance'],
        suggestedActionVi: 'Nhấn nút TARE trên cân',
        actionKey: 'guide.wf01.s3.action',
        validationGuard: (instances) => {
          const balance = instances.find((i) => i.assetId.includes('BAL'));
          if (!balance) return { isPassed: false, reasonVi: 'Không tìm thấy cân điện tử', reasonKey: 'guard.wf01.s3a', reasonParams: {} };
          const tareOffset = Number(balance.instanceState.tareOffsetG ?? 0);
          if (tareOffset <= 0) return { isPassed: false, reasonVi: 'Chưa bấm phím TARE để trừ bì', reasonKey: 'guard.wf01.s3b', reasonParams: {}, hintVi: 'Nhấn nút TARE trên bảng điều khiển cân', hintKey: 'guide.wf01.s3.hint' };
          return { isPassed: true, reasonVi: `Trừ bì thành công ($m_{\\text{bi}} = ${tareOffset.toFixed(1)}\\text{ g}$, màn hình = $0.00\\text{ g}$)`, reasonKey: 'guard.wf01.s3c', reasonParams: { p0: tareOffset.toFixed(1) } };
        },
      },
      {
        stepIndex: 4,
        stepId: 'WF01-STEP-04',
        titleVi: 'Bước 4: Rót chất lỏng vào cốc và đọc khối lượng tịnh',
        titleEn: 'Step 4: Pour the liquid into the beaker and read the net mass',
        instructionVi: 'Rót khoảng 50 - 100 ml nước vào cốc đong và đọc số chỉ khối lượng tịnh của lượng nước.',
        instructionKey: 'guide.wf01.s4.instruction',
        scientificConceptVi: 'Mối quan hệ giữa khối lượng và thể tích thông qua khối lượng riêng: $m = D \\cdot V$.',
        mathFormulaLatex: '$m_{\\text{nuoc}} = D_{\\text{nuoc}} \\cdot V_{\\text{nuoc}}$',
        requiredArchetypes: ['electronic-balance', 'beaker-250'],
        suggestedActionVi: 'Nghiêng bình rót nước vào cốc đong đang đặt trên cân',
        actionKey: 'guide.wf01.s4.action',
        validationGuard: (instances) => {
          const beaker = instances.find((i) => i.assetId.includes('BKR'));
          const balance = instances.find((i) => i.assetId.includes('BAL'));
          if (!beaker || !balance) return { isPassed: false, reasonVi: 'Thiếu cân hoặc cốc đong', reasonKey: 'guard.wf01.s4a', reasonParams: {} };
          const fluidLevel = Number(beaker.instanceState.liquidLevelMl ?? beaker.instanceState.fluidLevelMl ?? 0);
          const netMass = Number(balance.instanceState.measuredMassG ?? 0);
          if (fluidLevel < 15.0 && netMass < 15.0) return { isPassed: false, reasonVi: 'Chưa rót chất lỏng vào cốc', reasonKey: 'guard.wf01.s4b', reasonParams: {}, hintVi: 'Cầm bình nước rót vào cốc', hintKey: 'guide.wf01.s4.hint' };
          return { isPassed: true, reasonVi: `Khối lượng tịnh đo được: $m = ${netMass > 0 ? netMass.toFixed(1) : fluidLevel.toFixed(1)}\\text{ g}$`, reasonKey: 'guard.wf01.s4c', reasonParams: { p0: netMass > 0 ? netMass.toFixed(1) : fluidLevel.toFixed(1) } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-02: ĐO THỂ TÍCH CHẤT LỎNG BẰNG ỐNG ĐONG CHIA ĐỘ
  // =========================================================================
  'WF-02': {
    workflowId: 'WF-02',
    titleVi: 'Đo thể tích chất lỏng bằng ống đong chia độ 100 ml',
    titleEn: 'Measure the volume of a liquid with a 100 ml graduated cylinder',
    curriculumLessonVi: 'KHTN 6 · Bài 5: Đo thể tích chất lỏng',
    subject: 'physics',
    gradeLevel: 6,
    descriptionVi: 'Kỹ năng quan sát đáy mặt khum chất lỏng (meniscus) ngang tầm mắt và đọc đúng độ chia nhỏ nhất (ĐCNN).',
    targetCompetenciesVi: ['Kỹ năng sử dụng ống đong hình trụ', 'Kỹ thuật đọc mặt khum chất lỏng', 'Đọc số đo theo ĐCNN'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF02-STEP-01',
        titleVi: 'Bước 1: Bố trí ống đong 100 ml trên mặt phẳng thăng bằng',
        titleEn: 'Step 1: Place the 100 ml graduated cylinder on a level surface',
        instructionVi: 'Đặt ống đong chia độ 100 ml thẳng đứng trên mặt bàn thí nghiệm phẳng.',
        scientificConceptVi: 'Chất lỏng chịu tác dụng của trọng lực nên bề mặt tự do luôn vuông góc với phương dây dọi.',
        mathFormulaLatex: '$\\text{DCNN} = 1\\text{ ml}, \\quad \\text{GHD} = 100\\text{ ml}$',
        requiredArchetypes: ['graduated-cylinder-100'],
        suggestedActionVi: 'Kéo ống đong 100 ml ra bàn',
        validationGuard: (instances) => {
          const cyl = instances.find((i) => i.assetId.includes('CYL') || i.assetId.includes('GRD'));
          if (!cyl) return { isPassed: false, reasonVi: 'Chưa đưa ống đong 100 ml lên bàn thí nghiệm', reasonKey: 'guard.wf02.s1a', reasonParams: {} };
          return { isPassed: true, reasonVi: 'Ống đong 100 ml đã đặt thẳng đứng trên bàn', reasonKey: 'guard.wf02.s1b', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF02-STEP-02',
        titleVi: 'Bước 2: Rót chất lỏng từ từ vào ống đong',
        titleEn: 'Step 2: Pour the liquid slowly into the graduated cylinder',
        instructionVi: 'Nghiêng cốc rót chất lỏng vào ống đong đến khoảng 50 ml.',
        scientificConceptVi: 'Rót áp sát miệng cốc vào thành ống đong để tránh bắn tóe bọt khí.',
        mathFormulaLatex: '$V \\approx 50\\text{ ml}$',
        requiredArchetypes: ['graduated-cylinder-100', 'beaker-250'],
        suggestedActionVi: 'Rót nước vào ống đong',
        validationGuard: (instances) => {
          const cyl = instances.find((i) => i.assetId.includes('CYL') || i.assetId.includes('GRD'));
          if (!cyl) return { isPassed: false, reasonVi: 'Thiếu ống đong', reasonKey: 'guard.wf02.s2a', reasonParams: {} };
          const vol = Number(cyl.instanceState.liquidLevelMl ?? cyl.instanceState.fluidLevelMl ?? 0);
          if (vol < 20.0) return { isPassed: false, reasonVi: 'Chưa rót đủ chất lỏng vào ống đong', reasonKey: 'guard.wf02.s2b', reasonParams: {}, hintVi: 'Rót nước từ cốc vào ống đong' };
          return { isPassed: true, reasonVi: `Đã rót lưu chất vào ống đong ($V = ${vol.toFixed(1)}\\text{ ml}$)`, reasonKey: 'guard.wf02.s2c', reasonParams: { p0: vol.toFixed(1) } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF02-STEP-03',
        titleVi: 'Bước 3: Đặt mắt ngang bằng với đáy mặt khum để đọc thể tích',
        titleEn: 'Step 3: Keep your eyes level with the bottom of the meniscus to read the volume',
        instructionVi: 'Đặt tầm nhìn ngang đáy mặt khum chất lỏng để triệt tiêu sai số thị sai (parallax error).',
        scientificConceptVi: 'Do sức căng bề mặt chất lỏng và tương tác dính ướt, bề mặt tạo thành mặt khum lõm.',
        mathFormulaLatex: '$V = V_{\\text{day khum}} \\pm \\frac{\\text{DCNN}}{2}$',
        requiredArchetypes: ['graduated-cylinder-100'],
        suggestedActionVi: 'Căn chỉnh góc nhìn trực diện vào vạch chia',
        validationGuard: (instances) => {
          const cyl = instances.find((i) => i.assetId.includes('CYL') || i.assetId.includes('GRD'));
          if (!cyl) return { isPassed: false, reasonVi: 'Thiếu ống đong', reasonKey: 'guard.wf02.s2a', reasonParams: {} };
          const vol = Number(cyl.instanceState.liquidLevelMl ?? cyl.instanceState.fluidLevelMl ?? 0);
          return { isPassed: vol > 0, reasonVi: `Thể tích chất lỏng chuẩn xác: $V = ${vol.toFixed(1)}\\text{ ml}$`, reasonKey: 'guard.wf02.s3a', reasonParams: { p0: vol.toFixed(1) } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-03: ĐO LỰC KÉO VÀ KHẢO SÁT ĐỘ DÃN LÒ XO BẰNG LỰC KẾ 5N
  // =========================================================================
  'WF-03': {
    workflowId: 'WF-03',
    titleVi: 'Đo lực kéo và khảo sát độ dãn lò xo bằng lực kế 5 N',
    titleEn: 'Measure the pulling force and investigate spring extension with a 5 N dynamometer',
    curriculumLessonVi: 'KHTN 6 · Bài 40: Lực tiếp xúc và lực không tiếp xúc | Định luật Hooke',
    subject: 'physics',
    gradeLevel: 6,
    descriptionVi: 'Khảo sát sự phụ thuộc tuyến tính của độ dãn lò xo $\\Delta l$ vào cường độ lực kéo $F$ theo định luật Hooke.',
    targetCompetenciesVi: ['Hiệu chỉnh lực kế điểm 0', 'Treo quả nặng gia tải đều đặn', 'Kiểm chứng định luật Hooke $F = k \\cdot \\Delta l$'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF03-STEP-01',
        titleVi: 'Bước 1: Treo lực kế 5 N thẳng đứng trên giá đỡ',
        titleEn: 'Step 1: Hang the 5 N dynamometer vertically on the stand',
        instructionVi: 'Gá chặt khâu treo của lực kế 5 N vào giá thí nghiệm theo phương thẳng đứng.',
        scientificConceptVi: 'Trọng lực tác dụng theo phương thẳng đứng chiều từ trên xuống dưới.',
        mathFormulaLatex: '$\\vec{P} = m\\vec{g}$',
        requiredArchetypes: ['spring-dynamometer', 'support-stand'],
        suggestedActionVi: 'Treo lực kế lên giá đỡ',
        validationGuard: (instances) => {
          const dyna = instances.find((i) => i.assetId.includes('DYN') || i.assetId.includes('SPG'));
          if (!dyna) return { isPassed: false, reasonVi: 'Chưa đưa lực kế 5 N lên bàn', reasonKey: 'guard.wf03.s1a', reasonParams: {} };
          return { isPassed: true, reasonVi: 'Lực kế 5 N đã được treo thẳng đứng ổn định', reasonKey: 'guard.wf03.s1b', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF03-STEP-02',
        titleVi: 'Bước 2: Hiệu chỉnh kim chỉ thị về đúng vạch số 0',
        titleEn: 'Step 2: Adjust the pointer to exactly the zero mark',
        instructionVi: 'Xoay vít điều chỉnh để kim chỉ thị của lực kế trùng khít vạch 0 N.',
        scientificConceptVi: 'Triệt tiêu lực căng ban đầu của lò xo để phép đo đạt độ chính xác cao.',
        mathFormulaLatex: '$F_0 = 0.00\\text{ N}$',
        requiredArchetypes: ['spring-dynamometer'],
        suggestedActionVi: 'Chỉnh vít điều chỉnh về vạch 0',
        validationGuard: (instances) => {
          const dyna = instances.find((i) => i.assetId.includes('DYN') || i.assetId.includes('SPG'));
          if (!dyna) return { isPassed: false, reasonVi: 'Thiếu lực kế', reasonKey: 'guard.wf03.s2a', reasonParams: {} };
          return { isPassed: true, reasonVi: 'Kim chỉ thị lực kế đã ở đúng vạch số 0 N', reasonKey: 'guard.wf03.s2b', reasonParams: {} };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF03-STEP-03',
        titleVi: 'Bước 3: Móc quả nặng 50 g vào đầu móc và đọc độ dãn',
        titleEn: 'Step 3: Hook a 50 g weight on the hook and read the extension',
        instructionVi: 'Móc 1 quả nặng 50 g ($P \\approx 0.5\\text{ N}$) vào khuyên móc dưới của lực kế và ghi nhận độ dãn.',
        scientificConceptVi: 'Độ dãn của lò xo tỉ lệ thuận với lực tác dụng: $\\Delta l = \\frac{F}{k}$.',
        mathFormulaLatex: '$F_{\\text{dh}} = k \\cdot |\\Delta l| = m \\cdot g$',
        requiredArchetypes: ['spring-dynamometer', 'calibration-weight'],
        suggestedActionVi: 'Móc quả nặng 50 g vào khuyên móc lực kế',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): measuredForceN không tồn tại (chỉ xuất hiện ở guard cũ → luôn 0,
          // reason cũ bịa '0.50' N). Trường thật là springExtensionN = Σ khối lượng móc × 0,00980665
          // (reconcile App.tsx). Quả WGT-0001 50 g → 0,49 N.
          const dyna = instances.find((i) => i.assetId === 'OL3D-EQP-DYN-0001');
          if (!dyna) return { isPassed: false, reasonVi: 'Thiếu lực kế', reasonKey: 'guard.wf03.s2a', reasonParams: {}, hintVi: 'Đặt lực kế lò xo 5 N lên bàn' };
          const weight = instances.find((i) => i.assetId === 'OL3D-EQP-WGT-0001');
          if (!weight) return { isPassed: false, reasonVi: 'Chưa đặt quả nặng 50 g lên bàn', reasonKey: 'guard.wf03.s3a', reasonParams: {}, hintVi: 'Đặt quả nặng chuẩn 50 g lên bàn rồi móc vào lực kế' };
          if (weight.instanceState.attachedToInstanceId !== dyna.instanceId || weight.instanceState.attachmentSlot !== 'dynamometer-hook') {
            return { isPassed: false, reasonVi: 'Quả nặng chưa móc vào lực kế', reasonKey: 'guard.wf03.s3b', reasonParams: {}, hintVi: 'Móc quả nặng 50 g vào đầu dưới lực kế' };
          }
          const f = dyna.instanceState.springExtensionN;
          if (typeof f !== 'number' || !Number.isFinite(f)) return { isPassed: false, reasonVi: 'Lực kế chưa đọc được lực', reasonKey: 'guard.wf03.s3c', reasonParams: {}, hintVi: 'Móc quả nặng vào lực kế rồi đọc lại' };
          if (Math.abs(f - 0.49) > 0.02) return { isPassed: false, reasonVi: `Lực kế đang chỉ F = ${formatViNumberTrimmed(f, 2)} N, chưa phải 0,49 N của quả 50 g`, reasonKey: 'guard.wf03.s3d', reasonParams: { p0: f }, hintVi: 'Kiểm tra quả đang móc có đúng quả nặng chuẩn 50 g không' };
          return { isPassed: true, reasonVi: `Lực đàn hồi đo được: $F = ${f.toFixed(2)}\\text{ N}$ (quả 50 g móc trên lực kế; $P = m \\cdot g = 0,05 \\times 9,81$)`, reasonKey: 'guard.wf03.s3e', reasonParams: { p0: f.toFixed(2) } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-04: ĐO TỐC ĐỘ BẰNG ĐỒNG HỒ BẤM GIÂY (cổng quang điện chưa có trong app)
  // =========================================================================
  // Vòng 34 (phương án (a) — đổi nhãn + fail-trung-thực): máng nghiêng và
  // cổng quang điện chưa có trong app nên WF-04 KHÔNG mở khóa ở vòng này —
  // bài vẫn chưa làm được trọn vẹn, chỉ không còn dạy sai phương pháp đo.
  // Δt là thời gian bấm tay bằng đồng hồ STW-0001 (tick 0,45 s), không phải
  // thời gian cổng quang ghi nhận. Phương án (b) (máng + 2 cổng + beam-break
  // + đồng hồ mịn + mô hình lăn) là dài hạn, cần thiết kế trước.
  'WF-04': {
    workflowId: 'WF-04',
    titleVi: 'Đo tốc độ chuyển động bằng đồng hồ bấm giây',
    titleEn: 'Measure the speed of motion with a stopwatch',
    curriculumLessonVi: 'KHTN 7 · Bài 9: Đo tốc độ',
    subject: 'physics',
    gradeLevel: 7,
    descriptionVi: 'Dùng đồng hồ bấm giây để đo khoảng thời gian viên bi đi qua quãng đường $s$ (giả định theo đề bài, s = 0,50 m), từ đó xác định tốc độ trung bình. Máng nghiêng và cổng quang điện chưa có trong app nên Δt là thời gian bấm tay, chưa phải thời gian đo bằng cổng quang.',
    targetCompetenciesVi: ['Vận hành đồng hồ bấm giây hiện số', 'Bấm giờ đo khoảng thời gian Δt bằng tay', 'Tính tốc độ $v = \\frac{s}{\\Delta t}$'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF04-STEP-01',
        titleVi: 'Bước 1: (chưa có trong app) Máng nghiêng và cổng quang điện',
        titleEn: 'Step 1: (Not in the app yet) Inclined track and photogates',
        instructionVi: 'Máng nghiêng và 2 cổng quang điện A, B chưa có trong app nên bước này chưa làm được. Viên bi thép và đồng hồ bấm giây đã có sẵn — sang bước 2 để đo Δt bằng tay.',
        scientificConceptVi: 'Đo tốc độ trung bình $v = s/\\Delta t$ cần quãng đường s và khoảng thời gian Δt; trong app hiện tại chưa có máng để cố định s = 0,50 m và chưa có cổng quang để đo Δt tự động.',
        mathFormulaLatex: '$s = 0.50\\text{ m}$',
        // Vòng 34: bỏ requiredArchetypes máng/cổng chết — 2 archetype này
        // không có asset nào trong catalog nên bước 1 không bao giờ pass.
        requiredArchetypes: [],
        suggestedActionVi: 'Bỏ qua bước này — sang bước 2',
        validationGuard: (instances) => {
          // Vòng 34: sửa điều kiện AND → OR. Trước đây `!track && gates.length < 1`
          // cho pass giả khi chỉ một phía tồn tại (ví dụ chỉ có cổng mà không có
          // máng). Máng/cổng đều không có asset thật trong catalog nên bước này
          // không bao giờ pass trong app hiện tại — guard fail trung thực.
          const track = instances.find((i) => i.assetId.includes('TRK') || i.assetId.includes('RAL'));
          const gates = instances.filter((i) => i.assetId.includes('PHO') || i.assetId.includes('GAT'));
          if (!track || gates.length < 2) return { isPassed: false, reasonVi: 'Máng nghiêng và cổng quang điện chưa có trong app — bước này chưa làm được', reasonKey: 'guard.wf04.s1a', reasonParams: {} };
          return { isPassed: true, reasonVi: 'Đã bố trí máng nghiêng và 2 cổng quang điện', reasonKey: 'guard.wf04.s1b', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF04-STEP-02',
        titleVi: 'Bước 2: Chuẩn bị đồng hồ bấm giây để đo khoảng thời gian',
        titleEn: 'Step 2: Prepare the stopwatch to measure the time interval',
        instructionVi: 'Đặt đồng hồ bấm giây lên bàn, kiểm tra 3 nút Bắt đầu/Dừng/Đặt lại hoạt động.',
        scientificConceptVi: 'Đo khoảng thời gian bằng đồng hồ bấm giây: học sinh tự quy ước mốc bắt đầu/kết thúc rồi bấm Bắt đầu/Dừng bằng tay (luyện bấm giờ — chưa đo chuyển động thật của viên bi). Δt là thời gian bấm tay.',
        mathFormulaLatex: '$\\Delta t = t_{\\text{dừng}} - t_{\\text{bắt đầu}}$',
        requiredArchetypes: ['digital-stopwatch'],
        suggestedActionVi: 'Đặt đồng hồ bấm giây lên bàn',
        validationGuard: (instances) => {
          // Vòng 15 (A.0): đồng hồ bấm giây STW-0001 là dụng cụ đo thời gian
          // duy nhất có trong catalog — guard phải tìm nó thì chuỗi đo Δt
          // mới chạy thật ở runtime (trước đây chỉ tìm 'TMR'/'TIM' không tồn
          // tại nên s3 không bao giờ pass bằng đồng hồ thật).
          const timer = instances.find(
            (i) =>
              i.assetId.includes('TMR') ||
              i.assetId.includes('TIM') ||
              i.assetId === 'OL3D-EQP-STW-0001',
          );
          if (!timer) return { isPassed: false, reasonVi: 'Chưa đưa đồng hồ đo thời gian hiện số lên bàn', reasonKey: 'guard.wf04.s2a', reasonParams: {} };
          return { isPassed: true, reasonVi: 'Đồng hồ bấm giây đã sẵn sàng để đo khoảng thời gian bằng tay', reasonKey: 'guard.wf04.s2b', reasonParams: {} };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF04-STEP-03',
        titleVi: 'Bước 3: Bấm giờ bằng tay và ghi nhận khoảng thời gian Δt',
        titleEn: 'Step 3: Time the interval Δt by hand',
        instructionVi: 'Đặt viên bi thép SPH-0001 lên bàn. Tự quy ước mốc bắt đầu/kết thúc rồi bấm Bắt đầu/Dừng trên đồng hồ bấm giây (luyện bấm giờ — chưa đo chuyển động thật của viên bi), đọc Δt rồi tính vận tốc $v$ — Δt là thời gian bấm tay, chưa gắn với chuyển động của viên bi qua cổng quang.',
        scientificConceptVi: 'Tốc độ trung bình $v = s/\\Delta t$; s = 0,50 m là giả định theo đề bài (chưa có máng để đo khoảng cách thật).',
        mathFormulaLatex: '$v = \\frac{s}{\\Delta t} \\quad (\\text{m/s})$',
        requiredArchetypes: ['digital-stopwatch'],
        suggestedActionVi: 'Bỏ qua việc thả bi — chỉ bấm giờ bằng tay trên đồng hồ bấm giây',
        validationGuard: (instances) => {
          // Vòng 15 (A.0): xem ghi chú ở s2 — đồng hồ bấm giây STW-0001 là
          // dụng cụ đo thời gian duy nhất có trong catalog.
          const timer = instances.find(
            (i) =>
              i.assetId.includes('TMR') ||
              i.assetId.includes('TIM') ||
              i.assetId === 'OL3D-EQP-STW-0001',
          );
          if (!timer) return { isPassed: false, reasonVi: 'Thiếu đồng hồ hiện số', reasonKey: 'guard.wf04.s3a', reasonParams: {} };
          // Vòng 34 (S1): b.3 đo tốc độ CỦA viên bi — phải có viên bi thép
          // SPH-0001 trên bàn thì Δt mới gắn với chuyển động của viên bi.
          // Trước đây guard chấp nhận mọi Δt > 0 mà không cần bi (đồng hồ
          // bấm tay chạy độc lập) nên học sinh bấm giờ việc khác vẫn pass.
          const ball = instances.find((i) => i.assetId === 'OL3D-EQP-SPH-0001');
          if (!ball) return { isPassed: false, reasonVi: 'Chưa có viên bi thép trên bàn — cần viên bi để đo tốc độ của nó', reasonKey: 'guard.wf04.s3e', reasonParams: {} };
          // C-09 (v2.5.0): không dùng giá trị mặc định 0.42 s — chưa có số đo thật thì guard phải fail.
          const recordedTimeRaw = timer.instanceState.recordedTimeS;
          if (recordedTimeRaw === null || recordedTimeRaw === undefined || Number.isNaN(Number(recordedTimeRaw))) {
            return { isPassed: false, reasonVi: 'Chưa có thời gian đo — đồng hồ chưa ghi nhận Δt', reasonKey: 'guard.wf04.s3b', reasonParams: {}, hintVi: 'Bấm Bắt đầu trên đồng hồ bấm giây rồi bấm Dừng ở mốc kết thúc do em tự quy ước' };
          }
          const recordedTime = Number(recordedTimeRaw);
          if (!(recordedTime > 0)) return { isPassed: false, reasonVi: 'Thời gian đo không hợp lệ (Δt phải lớn hơn 0)', reasonKey: 'guard.wf04.s3c', reasonParams: {}, hintVi: 'Bấm lại đồng hồ bấm giây' };
          // Vòng 15 (a.1): lan truyền GUM cho v = s/Δt — s = 0,50 m là giả định theo đề bài
          // (danh nghĩa, U(s) = 0 — chưa có máng để đo khoảng cách thật); U95(Δt) = 2·u_rand từ entry đồng hồ
          // sim (lượng tử tick 0,45 s). Nhánh fail dưới đây không tới được
          // với số đo hợp lệ (đã qua s3c) — chỉ là chốt chặn để không hiển
          // thị v thiếu ±; dùng đúng văn bản s3c để parity i18n không vỡ.
          const stwSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
            TT38_METROLOGY_CATALOG.SIM_DIGITAL_STOPWATCH,
          );
          const uDt95 = stwSplit ? 2 * stwSplit.uRand : null;
          const gum =
            uDt95 === null
              ? null
              : IsoGUMMetrologyEngine.propagateVelocityUncertainty(0.5, recordedTime, uDt95);
          if (!gum) return { isPassed: false, reasonVi: 'Thời gian đo không hợp lệ (Δt phải lớn hơn 0)', reasonKey: 'guard.wf04.s3c', reasonParams: {}, hintVi: 'Bấm lại đồng hồ bấm giây' };
          // Vòng 34 (S1+S2): reason pass ghi rõ Δt bấm tay (chưa gắn với
          // chuyển động của viên bi qua cổng quang) và s = 0,50 m là giả
          // định theo đề bài. Δt ≤ 0,90 s (≤ 2 tick, U95 tương đối ≥ ~29%)
          // thì thêm cảnh báo — dùng key riêng s3f để i18n vi/en giữ nguyên
          // mẫu tĩnh, không cần param điều kiện.
          const lowTick = recordedTime <= 0.9 + 1e-9;
          if (lowTick) {
            return { isPassed: true, reasonVi: `Cảnh báo: Δt chỉ 1–2 tick (≤ 0,90 s) nên độ không đảm bảo tương đối ≥ ~29% (chưa kể sai số phản ứng bấm tay) — bấm lại ngay tại chỗ: đặt lại đồng hồ rồi bấm giờ lại. Thời gian ghi nhận: $\\Delta t = ${recordedTime.toFixed(3)}\\text{ s} \\implies v = ${gum.value.toFixed(2)} \\pm ${gum.roundedU95.toFixed(2)}\\text{ m/s}$ (s = 0,50 m — giả định theo đề bài, chưa có máng để đo khoảng cách thật; Δt bấm tay, chưa gắn với chuyển động của viên bi qua cổng quang)`, reasonKey: 'guard.wf04.s3f', reasonParams: { p0: recordedTime.toFixed(3), p1: gum.value.toFixed(2), p2: gum.roundedU95.toFixed(2) } };
          }
          return { isPassed: true, reasonVi: `Thời gian ghi nhận: $\\Delta t = ${recordedTime.toFixed(3)}\\text{ s} \\implies v = ${gum.value.toFixed(2)} \\pm ${gum.roundedU95.toFixed(2)}\\text{ m/s}$ (s = 0,50 m — giả định theo đề bài, chưa có máng để đo khoảng cách thật; Δt bấm tay, chưa gắn với chuyển động của viên bi qua cổng quang; chưa kể sai số phản ứng bấm tay)`, reasonKey: 'guard.wf04.s3d', reasonParams: { p0: recordedTime.toFixed(3), p1: gum.value.toFixed(2), p2: gum.roundedU95.toFixed(2) } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-05: ĐO CƯỜNG ĐỘ DÒNG ĐIỆN VÀ HIỆU ĐIỆN THẾ TRONG MẠCH ĐIỆN ĐƠN GIẢN
  // =========================================================================
  'WF-05': {
    workflowId: 'WF-05',
    titleVi: 'Đo cường độ dòng điện và hiệu điện thế trong mạch điện đơn giản',
    titleEn: 'Measure the electric current and voltage in a simple circuit',
    curriculumLessonVi: 'KHTN 8 · Bài 22: Mạch điện đơn giản',
    subject: 'physics',
    gradeLevel: 8,
    descriptionVi: 'Mắc ampe kế nối tiếp và vôn kế song song với bóng đèn để khảo sát các đặc tính cơ bản của dòng điện không đổi.',
    targetCompetenciesVi: ['Mắc đúng cực tính ampe kế và vôn kế', 'Quy tắc an toàn điện', 'Đọc chỉ số kim đo analog/digital'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF05-STEP-01',
        titleVi: 'Bước 1: Bố trí nguồn điện DC và khóa K mở',
        titleEn: 'Step 1: Set up the DC power supply with switch K open',
        instructionVi: 'Đặt bộ nguồn DC (hoặc hộp pin) và công tắc đóng ngắt (khóa K) ở trạng thái MỞ.',
        scientificConceptVi: 'Luật an toàn mạch điện: Chỉ thao tác cắm nối khi khóa K đang mở để tránh đoản mạch.',
        mathFormulaLatex: '$I_{\\text{mach ho}} = 0\\text{ A}$',
        requiredArchetypes: ['optical-power-supply', 'switch-spst'],
        suggestedActionVi: 'Đặt nguồn DC và khóa K lên bàn',
        validationGuard: (instances) => {
          // Vòng 35 (S1/Đ1): tìm bằng === assetId thật. isClosed ở đây là
          // trạng thái khóa K trên instance công tắc — KHÁC
          // PSU.instanceState.wiredCircuit.isClosed (mạch nối dây, guard
          // WF-12 đọc); mạch WF-05 không có RHE/RES nên wiredCircuit.isClosed
          // luôn false, không được dùng để chấm khóa K.
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          const sw = instances.find((i) => i.assetId === 'OL3D-EQP-SWT-0001');
          if (!psu) return { isPassed: false, reasonVi: 'Thiếu nguồn điện DC', reasonKey: 'guard.wf05.s1a', reasonParams: {} };
          if (!sw) return { isPassed: false, reasonVi: 'Chưa có công tắc (khóa K) trên bàn', reasonKey: 'guard.wf05.s1d', reasonParams: {}, hintVi: 'Đặt công tắc (khóa K) lên bàn' };
          if (sw.instanceState.isClosed === true) return { isPassed: false, reasonVi: 'Khóa K đang đóng — mở khóa K trước khi cắm nối', reasonKey: 'guard.wf05.s1c', reasonParams: {}, hintVi: 'Mở khóa K trước khi cắm nối' };
          return { isPassed: true, reasonVi: 'Nguồn điện và khóa K đã sẵn sàng — khóa K đang mở, an toàn để cắm nối', reasonKey: 'guard.wf05.s1b', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF05-STEP-02',
        titleVi: 'Bước 2: Mắc ampe kế nối tiếp với bóng đèn tải',
        titleEn: 'Step 2: Connect the ammeter in series with the load lamp',
        instructionVi: 'Nối cực dương nguồn -> khóa K -> cực (+) ampe kế -> cực (-) ampe kế -> bóng đèn -> cực (-) nguồn. Trong mô phỏng này, đổi chiều hai dây ampe kế không làm đổi số đo; ngoài phòng lab thật, ampe kế kim cắm ngược sẽ lệch ngược — hỏi giáo viên khi dùng đồng hồ thật. Nối nhầm dây: bấm lại chốt đã cắm để tháo dây đó ra.',
        scientificConceptVi: 'Dòng điện qua các phần tử mắc nối tiếp là như nhau: $I = I_A = I_{\\text{den}}$.',
        mathFormulaLatex: '$R_A \\approx 0\\,\\Omega \\implies \\text{Khong duoc mac song song}$',
        requiredArchetypes: ['digital-multimeter', 'incandescent-lamp-socket'],
        suggestedActionVi: 'Cắm dây dẫn nối tiếp qua ampe kế',
        validationGuard: (instances) => {
          // Vòng 42 (WF-05 bước 2): chấm cách mắc + thang đo theo trạng thái
          // đã reconcile (meterWiring), mẫu WF-12 — không tự tính lại
          // topology, không dùng luật khoảng cách/proximity. Không chấm
          // chiều cực tính của ampe kế (solver tính dòng bằng |ΔV| nên số
          // đo không đổi theo chiều cắm — Q1, quyết Phiên 14 §2.2).
          const amm = instances.find((i) => i.assetId === 'OL3D-EQP-AMP-0001');
          const lamp = instances.find((i) => i.assetId === 'OL3D-EQP-SOC-0001');
          if (!amm || !lamp) return { isPassed: false, reasonVi: 'Cần có ampe kế và bóng đèn trên bàn', reasonKey: 'guard.wf05.s2a', reasonParams: {} };
          const mode = (amm.instanceState.multimeterMode as string | undefined) ?? 'DCA';
          if (mode !== 'A' && mode !== 'DCA') return { isPassed: false, reasonVi: 'Ampe kế chưa ở thang đo dòng điện (A)', reasonKey: 'guard.wf05.s2c', reasonParams: {}, hintVi: 'Bấm nút chọn thang A trên ampe kế' };
          const wiring = amm.instanceState.meterWiring;
          const topology = wiring?.topology ?? 'incomplete';
          if (topology !== 'series') return { isPassed: false, reasonVi: `Ampe kế chưa mắc nối tiếp trong mạch (đang ${meterTopologyVi(topology)})`, reasonKey: 'guard.wf05.s2d', reasonParams: { p0: meterTopologyVi(topology) }, hintVi: 'Nối ampe kế nối tiếp vào mạch: COM → một đầu mạch, 10A → đầu còn lại' };
          return { isPassed: true, reasonVi: 'Ampe kế đã mắc nối tiếp trong mạch (thang A) — chưa kiểm tra số đo dòng điện', reasonKey: 'guard.wf05.s2b', reasonParams: {} };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF05-STEP-03',
        titleVi: 'Bước 3: Mắc vôn kế song song với hai đầu bóng đèn',
        titleEn: 'Step 3: Connect the voltmeter in parallel across the lamp',
        instructionVi: 'Nối chốt (+) của vôn kế vào đầu vào bóng đèn và chốt (-) vào đầu ra của bóng đèn.',
        scientificConceptVi: 'Vôn kế có điện trở rất lớn, mắc song song để đo hiệu điện thế rơi trên tải tiêu thụ.',
        mathFormulaLatex: '$R_V \\to \\infty \\implies \\text{Khong duoc mac noi tiep}$',
        requiredArchetypes: ['digital-multimeter'],
        suggestedActionVi: 'Nối 2 dây vôn kế song song hai cực bóng đèn',
        validationGuard: (instances) => {
          // Vòng 42 (WF-05 bước 2): như b.2 — thang đo + topology song song
          // + song song qua đúng bóng đèn, theo trạng thái đã reconcile
          // (meterWiring), mẫu WF-12 s2. Không chấm chiều cực tính.
          const volt = instances.find((i) => i.assetId === 'OL3D-EQP-VOL-0001');
          const lamp = instances.find((i) => i.assetId === 'OL3D-EQP-SOC-0001');
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          if (!volt) return { isPassed: false, reasonVi: 'Chưa đưa vôn kế vào mạch', reasonKey: 'guard.wf05.s3a', reasonParams: {} };
          const mode = (volt.instanceState.multimeterMode as string | undefined) ?? 'DCV';
          if (mode !== 'V' && mode !== 'DCV') return { isPassed: false, reasonVi: 'Vôn kế chưa ở thang đo điện áp (V)', reasonKey: 'guard.wf05.s3c', reasonParams: {}, hintVi: 'Bấm nút chọn thang V trên vôn kế' };
          const wiring = volt.instanceState.meterWiring;
          if (!wiring || wiring.topology !== 'parallel') {
            const topology = wiring?.topology ?? 'incomplete';
            return { isPassed: false, reasonVi: `Vôn kế chưa mắc song song qua bóng đèn (đang ${meterTopologyVi(topology)})`, reasonKey: 'guard.wf05.s3d', reasonParams: { p0: meterTopologyVi(topology) }, hintVi: 'Nối 2 dây vôn kế qua 2 đầu bóng đèn (COM một đầu, V đầu còn lại)' };
          }
          if (wiring.parallelAcrossInstanceId !== lamp?.instanceId) {
            const acrossWhat =
              psu && wiring.parallelAcrossInstanceId === psu.instanceId
                ? 'đo điện áp nguồn'
                : 'đo qua linh kiện khác';
            return { isPassed: false, reasonVi: `Vôn kế đang ${acrossWhat} — bước này cần đo điện áp trên bóng đèn`, reasonKey: 'guard.wf05.s3e', reasonParams: { p0: acrossWhat }, hintVi: 'Chuyển 2 dây vôn kế sang 2 đầu bóng đèn' };
          }
          return { isPassed: true, reasonVi: 'Vôn kế đã mắc song song qua bóng đèn (thang V) — chưa kiểm tra số đo hiệu điện thế', reasonKey: 'guard.wf05.s3b', reasonParams: {} };
        },
      },
      {
        stepIndex: 4,
        stepId: 'WF05-STEP-04',
        titleVi: 'Bước 4: Đóng khóa K và ghi nhận các giá trị đo',
        titleEn: 'Step 4: Close switch K and record the measured values',
        instructionVi: 'Đóng khóa K, bật nguồn PSU (chọn nấc điện áp), quan sát bóng đèn phát sáng và đọc các chỉ số trên ampe kế và vôn kế.',
        scientificConceptVi: 'Định luật Ôm cho tải thuần trở: $U = I \\cdot R$.',
        mathFormulaLatex: '$K\\ \\text{mo} \\implies \\text{mach ho}$',
        requiredArchetypes: ['switch-spst'],
        suggestedActionVi: 'Bấm đóng khóa K',
        validationGuard: (instances) => {
          // Vòng 42 (WF-05 bước 2): cây quyết định 10 nhánh, thứ tự cố định
          // (thiếu thiết bị → đoản mạch → nối tắt qua K → K mở → thang/mắc
          // đồng hồ → thiếu dây → PSU tắt → I → U → pass). Đọc trạng thái
          // đã reconcile (wiredCircuit / meterWiring / multimeterValue /
          // branchVoltageV / branchCurrentA), không tự tính lại — mẫu WF-12.
          // Đ1 (V35) vẫn đúng: isClosed ở đây là trạng thái khóa K trên
          // instance công tắc — KHÁC PSU.wiredCircuit.isClosed (mạch nối
          // dây do solver tính). U/I nay chấm ở bước 2 (V42).
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          const sw = instances.find((i) => i.assetId === 'OL3D-EQP-SWT-0001');
          const amp = instances.find((i) => i.assetId === 'OL3D-EQP-AMP-0001');
          const vol = instances.find((i) => i.assetId === 'OL3D-EQP-VOL-0001');
          const lamp = instances.find((i) => i.assetId === 'OL3D-EQP-SOC-0001');
          // 1. Thiếu thiết bị — C-09 (v2.5.0): không mặc định "đã đóng"
          // khi chưa có công tắc trên bàn.
          if (!sw) return { isPassed: false, reasonVi: 'Chưa có công tắc trên bàn', reasonKey: 'guard.wf05.s4a', reasonParams: {}, hintVi: 'Đặt công tắc (khóa K) lên bàn rồi đóng khóa' };
          if (!psu || !amp || !lamp) {
            const missingName = !psu ? 'nguồn PSU' : !amp ? 'ampe kế' : 'bóng đèn';
            return { isPassed: false, reasonVi: `Thiếu ${missingName} trên bàn`, reasonKey: 'guard.wf05.s4d', reasonParams: { p0: missingName }, hintVi: 'Đặt đủ nguồn, khóa K, ampe kế, vôn kế, bóng đèn lên bàn' };
          }
          const wired = psu.instanceState.wiredCircuit;
          // 2. Đoản mạch — đứng trước bypass vì khi đoản mạch thì
          // posNet == negNet làm mọi predicate vòng suy biến.
          if (wired?.isShortCircuit === true) return { isPassed: false, reasonVi: wired.reasonVi ?? 'Đoản mạch: hai cọc nguồn bị nối tắt', reasonKey: 'guard.wf05.s4e', reasonParams: { p0: wired.reasonVi ?? 'Đoản mạch: hai cọc nguồn bị nối tắt' }, hintVi: 'Tháo dây / ampe kế đang nối tắt hai cọc nguồn' };
          // 3. Nối tắt qua K — đứng trước K-mở: đèn đang sáng mà báo
          // "K đang mở" sẽ sai sự thật.
          if (wired?.lampLoopSwitchBypassed === true) return { isPassed: false, reasonVi: 'Mạch kín nhưng khóa K không nằm trong mạch — kiểm tra lại cách mắc dây qua khóa K', reasonKey: 'guard.wf05.s4f', reasonParams: {}, hintVi: 'Nối dây qua khóa K: PSU(+) → khóa K → ampe kế → bóng đèn → PSU(−)' };
          // 4. K mở.
          if (sw.instanceState.isClosed !== true) return { isPassed: false, reasonVi: 'Khóa K đang mở — mạch chưa kín', reasonKey: 'guard.wf05.s4b', reasonParams: {}, hintVi: 'Bấm đóng khóa K' };
          // 5. Ampe kế: thang A/DCA + topology nối tiếp (tái kiểm b.2 vì
          // học sinh có thể nhảy thẳng tới bước 4).
          const ampMode = (amp.instanceState.multimeterMode as string | undefined) ?? 'DCA';
          const ampWiring = amp.instanceState.meterWiring;
          const ampTopology = ampWiring?.topology ?? 'incomplete';
          if (ampMode !== 'A' && ampMode !== 'DCA') return { isPassed: false, reasonVi: 'Ampe kế chưa đo đúng: chưa ở thang A', reasonKey: 'guard.wf05.s4k', reasonParams: { p0: 'chưa ở thang A' }, hintVi: 'Bấm nút chọn thang A trên ampe kế' };
          if (ampTopology !== 'series') return { isPassed: false, reasonVi: `Ampe kế chưa đo đúng: đang ${meterTopologyVi(ampTopology)}`, reasonKey: 'guard.wf05.s4k', reasonParams: { p0: `đang ${meterTopologyVi(ampTopology)}` }, hintVi: 'Nối ampe kế nối tiếp vào mạch: COM → một đầu mạch, 10A → đầu còn lại' };
          // 6. Vôn kế: thang V/DCV + topology song song + đo qua đúng bóng.
          if (!vol) return { isPassed: false, reasonVi: 'Vôn kế chưa đo đúng: chưa có vôn kế trên bàn', reasonKey: 'guard.wf05.s4l', reasonParams: { p0: 'chưa có vôn kế trên bàn' }, hintVi: 'Đặt vôn kế lên bàn' };
          const volMode = (vol.instanceState.multimeterMode as string | undefined) ?? 'DCV';
          const volWiring = vol.instanceState.meterWiring;
          if (volMode !== 'V' && volMode !== 'DCV') return { isPassed: false, reasonVi: 'Vôn kế chưa đo đúng: chưa ở thang V', reasonKey: 'guard.wf05.s4l', reasonParams: { p0: 'chưa ở thang V' }, hintVi: 'Bấm nút chọn thang V trên vôn kế' };
          if (!volWiring || volWiring.topology !== 'parallel') {
            const volTopology = volWiring?.topology ?? 'incomplete';
            return { isPassed: false, reasonVi: `Vôn kế chưa đo đúng: đang ${meterTopologyVi(volTopology)}`, reasonKey: 'guard.wf05.s4l', reasonParams: { p0: `đang ${meterTopologyVi(volTopology)}` }, hintVi: 'Nối 2 dây vôn kế qua 2 đầu bóng đèn (COM một đầu, V đầu còn lại)' };
          }
          if (volWiring.parallelAcrossInstanceId !== lamp.instanceId) return { isPassed: false, reasonVi: 'Vôn kế chưa đo đúng: không đo qua bóng đèn', reasonKey: 'guard.wf05.s4l', reasonParams: { p0: 'không đo qua bóng đèn' }, hintVi: 'Chuyển 2 dây vôn kế sang 2 đầu bóng đèn' };
          // 7. Thiếu dây vòng đèn — chỉ tới được đây khi K đã đóng và
          // đồng hồ đã mắc đúng, nên đoạn thiếu lúc này là dây thật sự thiếu.
          if (wired?.lampLoopClosed !== true) return { isPassed: false, reasonVi: `Chưa mắc đủ dây: ${wired?.lampLoopMissingSegment ?? 'thiếu dây vòng đèn'}`, reasonKey: 'guard.wf05.s4g', reasonParams: { p0: wired?.lampLoopMissingSegment ?? 'thiếu dây vòng đèn' }, hintVi: `Nối dây đoạn ${wired?.lampLoopMissingSegment ?? 'còn thiếu'}` };
          // 8. PSU tắt — đứng sau kiểm dây vì PSU tắt làm mọi số đo về 0
          // và sẽ che lỗi dây.
          if (psu.instanceState.isPoweredOn !== true) return { isPassed: false, reasonVi: 'Nguồn PSU đang tắt — chưa có điện áp để đo', reasonKey: 'guard.wf05.s4h', reasonParams: {}, hintVi: 'Bấm vào nguồn để chọn nấc điện áp (3/6/9/12 V)' };
          // 9. I ampe kế khớp I tính từ mạch (số nhánh solver tính, đã
          // reconcile — mẫu WF-12 s2e; dung sai max(0,05 A, 5% × I*)).
          const branchV = lamp.instanceState.branchVoltageV as number | undefined;
          const branchI = lamp.instanceState.branchCurrentA as number | undefined;
          const isLit = lamp.instanceState.isLampLit === true;
          const uSupply = wired?.supplyVoltageV ?? 0;
          const rBulb = (lamp.instanceState.bulbResistanceOhms as number | undefined) ?? 12;
          // Dự phòng khi fixture chưa stamp nhánh: I* = U / (R_bóng + R_A),
          // R_A = 0,01 Ω (khớp AMMETER_INTERNAL_RESISTANCE_OHMS của solver).
          const iExpected = branchI !== undefined && Number.isFinite(branchI) ? branchI : uSupply / (rBulb + 0.01);
          const iMeasured = amp.instanceState.multimeterValue;
          if (typeof iMeasured !== 'number' || !Number.isFinite(iMeasured)) return { isPassed: false, reasonVi: 'Dòng điện qua mạch chưa đúng: ampe kế chưa có số đọc', reasonKey: 'guard.wf05.s4i', reasonParams: { p0: 'ampe kế chưa có số đọc' }, hintVi: 'Nối ampe kế nối tiếp vào mạch rồi đọc lại' };
          const iTol = Math.max(0.05, 0.05 * Math.abs(iExpected));
          if (Math.abs(iMeasured - iExpected) > iTol) return { isPassed: false, reasonVi: `Dòng điện qua mạch chưa đúng: ampe kế đọc ${formatViNumberTrimmed(iMeasured, 2)} A, giá trị tính từ mạch ${formatViNumberTrimmed(iExpected, 2)} A`, reasonKey: 'guard.wf05.s4i', reasonParams: { p0: `ampe kế đọc ${formatViNumberTrimmed(iMeasured, 2)} A, giá trị tính từ mạch ${formatViNumberTrimmed(iExpected, 2)} A` }, hintVi: 'Kiểm tra lại vị trí ampe kế và mạch điện' };
          // 10. U vôn kế khớp U bóng tính từ mạch (±0,1 V — mẫu WF-12 s2e).
          // Đèn sáng (U_bóng ≥ 2,5 V) gộp vào đây: với R bóng mặc định 12 Ω
          // và mọi nấc PSU 3/6/9/12 V thì U_bóng* ≥ 2,99 V, nên qua được
          // dung sai ±0,1 V là bóng sáng; trường hợp bệnh lý (R bóng rất
          // nhỏ) thì fail riêng với lý do bóng chưa sáng.
          const uExpected = branchV !== undefined && Number.isFinite(branchV) ? branchV : iExpected * rBulb;
          const uMeasured = vol.instanceState.multimeterValue;
          if (typeof uMeasured !== 'number' || !Number.isFinite(uMeasured)) return { isPassed: false, reasonVi: 'Hiệu điện thế trên bóng đèn chưa đúng: vôn kế chưa có số đọc', reasonKey: 'guard.wf05.s4j', reasonParams: { p0: 'vôn kế chưa có số đọc' }, hintVi: 'Nối vôn kế qua 2 đầu bóng đèn rồi đọc lại' };
          if (Math.abs(uMeasured - uExpected) > 0.1) return { isPassed: false, reasonVi: `Hiệu điện thế trên bóng đèn chưa đúng: vôn kế đọc ${formatViNumberTrimmed(uMeasured, 2)} V, giá trị tính từ mạch ${formatViNumberTrimmed(uExpected, 2)} V`, reasonKey: 'guard.wf05.s4j', reasonParams: { p0: `vôn kế đọc ${formatViNumberTrimmed(uMeasured, 2)} V, giá trị tính từ mạch ${formatViNumberTrimmed(uExpected, 2)} V` }, hintVi: 'Kiểm tra lại vị trí vôn kế và mạch điện' };
          if (!isLit) return { isPassed: false, reasonVi: `Hiệu điện thế trên bóng đèn chưa đúng: chỉ ${formatViNumberTrimmed(uExpected, 2)} V — bóng chưa sáng (cần ít nhất 2,5 V)`, reasonKey: 'guard.wf05.s4j', reasonParams: { p0: `chỉ ${formatViNumberTrimmed(uExpected, 2)} V — bóng chưa sáng (cần ít nhất 2,5 V)` }, hintVi: 'Tăng nấc điện áp nguồn hoặc kiểm tra lại điện trở bóng đèn' };
          // 11. Pass — số từ trạng thái đã reconcile.
          return { isPassed: true, reasonVi: `Mạch kín: khóa K đã đóng, U = ${formatViNumberTrimmed(uSupply, 1)} V, I = ${formatViNumberTrimmed(iExpected, 2)} A, U_đèn = ${formatViNumberTrimmed(uExpected, 2)} V — bóng sáng`, reasonKey: 'guard.wf05.s4c', reasonParams: { p0: uSupply, p1: iExpected, p2: uExpected } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-06: THÍ NGHIỆM QUANG HỌC — TRUYỀN TIA & ẢNH QUA THẤU KÍNH
  // =========================================================================
  'WF-06': {
    workflowId: 'WF-06',
    titleVi: 'Khảo sát hiện tượng tạo ảnh qua thấu kính hội tụ trên giá quang học',
    titleEn: 'Investigate image formation through a converging lens on the optical bench',
    curriculumLessonVi: 'KHTN 9 · Bài 6: Thấu kính hội tụ | Bài 7: Thực hành đo tiêu cự',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Lắp ráp ray quang học, nguồn điện 12V, đèn chiếu tạo chùm tia, gá thấu kính hội tụ f = +10 cm và màn hứng để thu ảnh thật rõ nét.',
    targetCompetenciesVi: ['Đồng trục quang học', 'Công thức thấu kính Gauss', 'Đo tiêu cự thấu kính mỏng'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF06-STEP-01',
        titleVi: 'Bước 1: Bố trí giá quang học và lắp nguồn điện',
        titleEn: 'Step 1: Set up the optical bench and install the power supply',
        instructionVi: 'Đặt ray quang học 100 cm trên bàn, đặt bộ nguồn DC 12V cạnh ray.',
        scientificConceptVi: 'Định hướng 1D trục tọa độ quang học.',
        mathFormulaLatex: '$L_{\\text{ray}} = 100\\text{ cm}$',
        requiredArchetypes: ['optical-bench', 'optical-power-supply'],
        suggestedActionVi: 'Đặt ray quang học và nguồn điện',
        validationGuard: (instances) => {
          const bench = instances.find((i) => i.assetId.includes('OBN'));
          const psu = instances.find((i) => i.assetId.includes('PSU'));
          if (!bench || !psu) return { isPassed: false, reasonVi: 'Cần có cả ray quang học và nguồn điện trên bàn', reasonKey: 'guard.wf06.s1a', reasonParams: {} };
          return { isPassed: true, reasonVi: 'Đã bố trí ray quang học và nguồn điện', reasonKey: 'guard.wf06.s1b', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF06-STEP-02',
        titleVi: 'Bước 2: Cắm dây dẫn điện và bật công tắc đèn',
        titleEn: 'Step 2: Plug in the power cables and switch on the lamp',
        instructionVi: 'Nối 2 dây cáp bắp chuối (+ và -) từ nguồn sang đèn chiếu, bật công tắc nguồn và công tắc đèn.',
        scientificConceptVi: 'Nguồn phát quang học cung cấp chùm sáng đồng trục.',
        mathFormulaLatex: '$U_{\\text{den}} = 12\\text{ V}$',
        requiredArchetypes: ['optical-power-supply', 'optical-lamp'],
        suggestedActionVi: 'Cắm dây cáp và bật công tắc đèn',
        validationGuard: (instances) => {
          const lamp = instances.find((i) => i.assetId.includes('OLP'));
          if (!lamp) return { isPassed: false, reasonVi: 'Chưa đặt đèn chiếu lên ray quang học', reasonKey: 'guard.wf06.s2a', reasonParams: {} };
          const isLampLit = Boolean(lamp.instanceState.isLampLit);
          if (!isLampLit) return { isPassed: false, reasonVi: 'Đèn chưa phát sáng (Kiểm tra dây cắm, công tắc nguồn và công tắc đèn)', reasonKey: 'guard.wf06.s2b', reasonParams: {}, hintVi: 'Nối đủ 2 dây cáp và bật cả nguồn lẫn đèn' };
          return { isPassed: true, reasonVi: 'Đèn chiếu đã sáng rực rỡ và phát chùm tia trên ray', reasonKey: 'guard.wf06.s2c', reasonParams: {} };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF06-STEP-03',
        titleVi: 'Bước 3: Lắp thấu kính và điều chỉnh lấy nét trên màn hứng',
        titleEn: 'Step 3: Mount the lens and adjust the focus on the screen',
        instructionVi: 'Lắp thấu kính hội tụ f = 10 cm và màn hứng ảnh. Dịch chuyển màn chắn để ảnh chữ F sắc nét nhất.',
        scientificConceptVi: 'Định luật tạo ảnh của thấu kính mỏng: $\\frac{1}{f} = \\frac{1}{d} + \\frac{1}{d\'}$.',
        mathFormulaLatex: '$d\' = \\frac{f \\cdot d}{d - f}$',
        requiredArchetypes: ['optical-lens', 'optical-screen'],
        suggestedActionVi: 'Dịch chuyển màn hứng ảnh trên ray quang học',
        validationGuard: (instances) => {
          const lens = instances.find((i) => i.assetId.includes('OPT'));
          const screen = instances.find((i) => i.assetId.includes('SCR'));
          if (!lens || !screen) return { isPassed: false, reasonVi: 'Chưa lắp đủ thấu kính và màn hứng ảnh', reasonKey: 'guard.wf06.s3a', reasonParams: {} };
          // C-09 (v2.5.0): không dùng giá trị mặc định 20.0/10.0/20.0 — đúng bằng đáp án lý thuyết nên guard tự pass khi chưa đo.
          const dRaw = lens.instanceState.objectDistanceDCm;
          const fRaw = lens.instanceState.focalLengthCm;
          const screenDRaw = screen.instanceState.screenDistanceCm;
          if (dRaw === null || dRaw === undefined || fRaw === null || fRaw === undefined || screenDRaw === null || screenDRaw === undefined) {
            return { isPassed: false, reasonVi: 'Chưa có số đo vị trí — thấu kính hoặc màn chưa được đặt/đo', reasonKey: 'guard.wf06.s3b', reasonParams: {}, hintVi: 'Đặt thấu kính và màn lên ray rồi dịch chuyển màn tới vị trí ảnh nét' };
          }
          const d = Number(dRaw);
          const f = Number(fRaw);
          const expectedDPrime = (f * d) / (d - f);
          const screenD = Number(screenDRaw);
          const isSharp = Math.abs(screenD - expectedDPrime) <= 0.8;
          if (!isSharp) return { isPassed: false, reasonVi: `Ảnh đang bị mờ (Vị trí màn = ${formatViNumberTrimmed(screenD, 1)} cm, vị trí nét lý thuyết = ${formatViNumberTrimmed(expectedDPrime, 1)} cm)`, reasonKey: 'guard.wf06.s3c', reasonParams: { p0: screenD, p1: expectedDPrime }, hintVi: 'Điều chỉnh con trượt màn hứng lại gần tiêu điểm ảnh' };
          // Vòng 15 (a.2): lan truyền GUM cho f = d·d′/(d+d′) từ 2 số đọc
          // trên ray. gum null chỉ khi d/d′ suy biến (không tới được với
          // ảnh nét thật) — fail an toàn bằng đúng văn bản s3b để parity
          // i18n không vỡ.
          const gum = IsoGUMMetrologyEngine.propagateLensUncertainty(d, screenD);
          if (!gum) return { isPassed: false, reasonVi: 'Chưa có số đo vị trí — thấu kính hoặc màn chưa được đặt/đo', reasonKey: 'guard.wf06.s3b', reasonParams: {}, hintVi: 'Đặt thấu kính và màn lên ray rồi dịch chuyển màn tới vị trí ảnh nét' };
          return { isPassed: true, reasonVi: `Ảnh thật rõ nét thu được trên màn tại $d\' = ${expectedDPrime.toFixed(1)}\\text{ cm}$; tiêu cự tính từ d và d′: $f = ${gum.value.toFixed(2)} \\pm ${gum.roundedU95.toFixed(2)}\\text{ cm}$`, reasonKey: 'guard.wf06.s3d', reasonParams: { p0: expectedDPrime.toFixed(1), p1: gum.value.toFixed(2), p2: gum.roundedU95.toFixed(2) } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-07: KHẢO SÁT HIỆN TƯỢNG KHÚC XẠ ÁNH SÁNG & ĐỊNH LUẬT SNELL
  // =========================================================================
  'WF-07': {
    workflowId: 'WF-07',
    titleVi: 'Khảo sát hiện tượng khúc xạ ánh sáng và định luật Snell-Descartes',
    titleEn: 'Investigate light refraction and the Snell–Descartes law',
    curriculumLessonVi: 'KHTN 9 · Bài 4: Hiện tượng khúc xạ ánh sáng',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Sử dụng hộp phát tia sáng laser và bản bán nguyệt thủy tinh gắn trên đĩa chia độ để đo góc tới $i$ và góc khúc xạ $r$, xác định chiết suất $n$.',
    targetCompetenciesVi: ['Khảo sát hiện tượng khúc xạ', 'Xác định chiết suất môi trường', 'Hiện tượng phản xạ toàn phần'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF07-STEP-01',
        titleVi: 'Bước 1: Bố trí đĩa chia độ tròn và đặt bản bán nguyệt',
        titleEn: 'Step 1: Set up the circular protractor disc and place the semicircular slab',
        instructionVi: 'Đặt bản bán trụ thủy tinh kèm đĩa chia độ tròn $360^\\circ$ (một thiết bị SLB-0001) lên bàn, đặt tâm mặt phẳng của bản bán nguyệt trùng gốc O của đĩa.',
        scientificConceptVi: 'Tâm hình học của bản cong tròn trùng với gốc tọa độ để tia khúc xạ ra không bị bẻ cong lần hai.',
        mathFormulaLatex: '$O(0, 0) \\equiv \\text{Tam ban ban nguyet}$',
        requiredArchetypes: ['semicircular-slab'],
        suggestedActionVi: 'Đặt bản bán trụ thủy tinh kèm đĩa chia độ lên bàn',
        validationGuard: (instances) => {
          // C-17 (Vòng 1): đĩa chia độ không phải asset riêng — nó là một phần của SLB-0001.
          // Tìm đúng assetId, không dùng includes('DSK'/'SMC') vì không asset nào chứa các chuỗi đó.
          const slab = instances.find((i) => i.assetId === 'OL3D-EQP-SLB-0001');
          if (!slab) return { isPassed: false, reasonVi: 'Chưa đặt bản bán trụ thủy tinh lên bàn', reasonKey: 'guard.wf07.s1a', reasonParams: {}, hintVi: 'Mở kệ Quang học và đặt “Bản bán trụ thủy tinh & Bảng chia độ 360°” lên bàn' };
          return { isPassed: true, reasonVi: 'Đã đặt bản bán trụ thủy tinh kèm đĩa chia độ lên bàn', reasonKey: 'guard.wf07.s1b', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF07-STEP-02',
        titleVi: 'Bước 2: Bật nguồn phát tia laser hẹp chiếu vào mặt phẳng',
        titleEn: 'Step 2: Switch on the narrow laser beam source and shine it onto the flat face',
        instructionVi: 'Bật nguồn phát tia laser, chỉnh góc tới $i = 45^\\circ$ so với pháp tuyến.',
        scientificConceptVi: 'Tia sáng truyền từ không khí ($n_1 \\approx 1.00$) vào thủy tinh ($n_2 \\approx 1.50$) bị bẻ gãy lại gần pháp tuyến.',
        mathFormulaLatex: '$i = 45^\\circ, \\quad n_1 = 1.000$',
        requiredArchetypes: ['laser-source'],
        suggestedActionVi: 'Bật đèn laser và xoay nguồn tới góc 45 độ',
        validationGuard: (instances) => {
          // C-17 (Vòng 1): chỉ isPoweredOn (nút ON/OFF trên đèn) mới chứng minh tia đang bật.
          // Cờ isLaserOn trong bảng điều khiển là cờ chết, không bật được tia 3D — không dùng.
          const laser = instances.find((i) => i.assetId === 'OL3D-EQP-LSR-0001');
          if (!laser) return { isPassed: false, reasonVi: 'Chưa đặt đèn laser lên bàn', reasonKey: 'guard.wf07.s2a', reasonParams: {}, hintVi: 'Mở kệ Quang học và đặt “Đèn Laser” lên bàn' };
          if (laser.instanceState.isPoweredOn !== true) return { isPassed: false, reasonVi: 'Đèn laser đang tắt', reasonKey: 'guard.wf07.s2b', reasonParams: {}, hintVi: 'Bấm nút “🔦 ON (650 nm)” trên đèn laser — công tắc trong bảng điều khiển không bật được tia' };
          const slab = instances.find((i) => i.assetId === 'OL3D-EQP-SLB-0001');
          if (!slab) return { isPassed: false, reasonVi: 'Chưa đặt bản bán trụ thủy tinh lên bàn', reasonKey: 'guard.wf07.s1a', reasonParams: {}, hintVi: 'Đặt bản bán trụ lên bàn rồi chiếu tia laser vào tâm O' };
          const i = slab.instanceState.incidentAngleDeg;
          if (typeof i !== 'number' || !Number.isFinite(i)) return { isPassed: false, reasonVi: 'Chưa đặt góc tới i', reasonKey: 'guard.wf07.s2c', reasonParams: {}, hintVi: 'Kéo thanh trượt góc tới trên bản bán trụ tới 45°' };
          if (Math.abs(i - 45) > 2) return { isPassed: false, reasonVi: `Góc tới hiện tại i = ${i.toFixed(0)}°, chưa phải 45°`, reasonKey: 'guard.wf07.s2d', reasonParams: { p0: i.toFixed(0) }, hintVi: 'Kéo thanh trượt góc tới (hoặc xoay trong bảng điều khiển) tới 45° — các nút preset không có 45°' };
          const uI = protractorU95();
          return { isPassed: true, reasonVi: `Tia laser đang chiếu vào tâm O, góc tới i = ${i.toFixed(0)}° ± ${uI.viText}° (đọc trên đĩa chia độ)`, reasonKey: 'guard.wf07.s2e', reasonParams: { p0: i.toFixed(0), p1: uI.value } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF07-STEP-03',
        titleVi: 'Bước 3: Đọc góc khúc xạ $r$ và tính chiết suất $n$',
        titleEn: 'Step 3: Read the refraction angle $r$ and calculate the refractive index $n$',
        instructionVi: 'Đọc góc khúc xạ $r$ của tia khúc xạ trên đĩa chia độ, nhập số đọc vào ô "Góc khúc xạ r đọc được trên đĩa (°)" trong bảng điều khiển của bản bán trụ, rồi tính chiết suất $n = \\frac{\\sin i}{\\sin r}$.',
        scientificConceptVi: 'Định luật khúc xạ ánh sáng Snell-Descartes.',
        mathFormulaLatex: '$n = \\frac{\\sin 45^\\circ}{\\sin 28^\\circ} \\approx 1.51$',
        requiredArchetypes: ['semicircular-slab'],
        suggestedActionVi: 'Đọc vạch tia khúc xạ trên đĩa rồi nhập số r vào bảng điều khiển',
        validationGuard: (instances) => {
          // Vòng 16 (c.2): r là SỐ ĐỌC ĐỘC LẬP của học sinh trên đĩa chia
          // độ (instanceState.readRefractedAngleDeg, nhập tay trong bảng
          // điều khiển) — KHÔNG còn tính r từ i. n = sin i / sin r_đọc,
          // U(n) lan truyền từ U(i) = U(r) ≈ 2,9° (PROTRACTOR_360).
          // Kiểm tra nhất quán ±3° với r lý thuyết asin(sin i / 1,5):
          // lệch quá 3° nghĩa là đọc sai vạch (hoặc tia lệch tâm O).
          const laser = instances.find((i) => i.assetId === 'OL3D-EQP-LSR-0001');
          if (!laser || laser.instanceState.isPoweredOn !== true) return { isPassed: false, reasonVi: 'Đèn laser đang tắt, không có tia để đo', reasonKey: 'guard.wf07.s3a', reasonParams: {}, hintVi: 'Bật đèn laser rồi chỉnh lại góc tới 45°' };
          const slab = instances.find((i) => i.assetId === 'OL3D-EQP-SLB-0001');
          if (!slab) return { isPassed: false, reasonVi: 'Chưa đặt bản bán trụ thủy tinh lên bàn', reasonKey: 'guard.wf07.s1a', reasonParams: {}, hintVi: 'Đặt bản bán trụ lên bàn' };
          const i = slab.instanceState.incidentAngleDeg;
          if (typeof i !== 'number' || !Number.isFinite(i)) return { isPassed: false, reasonVi: 'Chưa đặt góc tới i, chưa phải 45°', reasonKey: 'guard.wf07.s3bNotSet', reasonParams: {}, hintVi: 'Chỉnh góc tới về 45° rồi đọc lại' };
          if (Math.abs(i - 45) > 2) return { isPassed: false, reasonVi: `Góc tới i = ${i.toFixed(0)}°, chưa phải 45°`, reasonKey: 'guard.wf07.s3b', reasonParams: { p0: i.toFixed(0) + '°' }, hintVi: 'Chỉnh góc tới về 45° rồi đọc lại' };
          const rRead = slab.instanceState.readRefractedAngleDeg;
          if (typeof rRead !== 'number' || !Number.isFinite(rRead)) return { isPassed: false, reasonVi: 'Chưa nhập góc khúc xạ r đọc được trên đĩa', reasonKey: 'guard.wf07.s3e', reasonParams: {}, hintVi: 'Đọc vạch tia khúc xạ trên đĩa chia độ rồi nhập vào ô "Góc khúc xạ r đọc được trên đĩa (°)"' };
          const rTheory = (Math.asin(Math.sin((i * Math.PI) / 180) / 1.5) * 180) / Math.PI;
          const diff = Math.abs(rRead - rTheory);
          if (diff > 3) return { isPassed: false, reasonVi: `Góc khúc xạ đọc được r = ${formatViNumberTrimmed(rRead, 1)}° lệch ${formatViNumberTrimmed(diff, 1)}° so với giá trị lý thuyết ${formatViNumberTrimmed(rTheory, 1)}° (sai số cho phép ±3°)`, reasonKey: 'guard.wf07.s3f', reasonParams: { p0: rRead, p1: diff, p2: rTheory }, hintVi: 'Đọc lại vạch tia khúc xạ — kiểm tra tia có đi qua tâm O không' };
          const nRes = IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(i, rRead);
          if (!nRes) return { isPassed: false, reasonVi: 'Không tính được chiết suất từ số đọc (r quá nhỏ hoặc thiếu số)', reasonKey: 'guard.wf07.s3c', reasonParams: {}, hintVi: 'Kiểm tra lại góc tới i và số r đã nhập' };
          const n = nRes.value;
          const uN = nRes.roundedU95;
          return { isPassed: true, reasonVi: `Góc khúc xạ đọc trên đĩa r = ${formatViNumberTrimmed(rRead, 1)}°, chiết suất n = ${formatViNumberTrimmed(n, 2)} ± ${formatViNumberTrimmed(uN, 2)} (k = 2, tính từ i = ${i.toFixed(0)}°)`, reasonKey: 'guard.wf07.s3d', reasonParams: { p0: rRead, p1: n, p2: uN, p3: i } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-08: THÍ NGHIỆM ĐÒN BẨY VÀ QUY TẮC MÔ-MEN LỰC
  // =========================================================================
  'WF-08': {
    workflowId: 'WF-08',
    titleVi: 'Thí nghiệm đòn bẩy và quy tắc mô-men lực',
    titleEn: 'Experiment with a lever and the principle of moments',
    curriculumLessonVi: 'KHTN 8 · Bài 19: Đòn bẩy và ứng dụng',
    subject: 'physics',
    gradeLevel: 8,
    descriptionVi: 'Khảo sát điều kiện cân bằng của thanh đòn có trục quay cố định: tổng mô-men lực quay theo chiều kim đồng hồ bằng tổng mô-men lực quay ngược chiều kim đồng hồ.',
    targetCompetenciesVi: ['Xác định cánh tay đòn của lực', 'Cân bằng đòn bẩy', 'Quy tắc mô-men lực'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF08-STEP-01',
        titleVi: 'Bước 1: Gá thanh đòn bẩy lên trục quay của giá đỡ',
        titleEn: 'Step 1: Mount the lever bar on the pivot of the stand',
        instructionVi: 'Gá thanh đòn bẩy có chia vạch milimét vào chốt quay O trên giá thí nghiệm.',
        instructionKey: 'guide.wf08.s1.instruction',
        scientificConceptVi: 'Thanh có một bậc tự do quay quanh trục cố định vuông góc.',
        mathFormulaLatex: '$\\Sigma \\vec{M}_{/O} = 0$',
        requiredArchetypes: ['lever-balance-apparatus'],
        suggestedActionVi: 'Lắp thanh đòn vào khớp trục quay O',
        actionKey: 'guide.wf08.s1.action',
        validationGuard: (instances) => {
          // C-17 (Vòng 1): tìm đúng LEV-0001. Tìm 'BAL' cũ sẽ bắt nhầm BAL-0001 (cân điện tử).
          const lever = instances.find((i) => i.assetId === 'OL3D-EQP-LEV-0001');
          if (!lever) return { isPassed: false, reasonVi: 'Chưa đặt bộ đòn bẩy lên bàn', reasonKey: 'guard.wf08.s1a', reasonParams: {}, hintVi: 'Mở kệ Đo lực và đặt “Bộ đòn bẩy thăng bằng” lên bàn', hintKey: 'guide.wf08.hint.s1a' };
          return { isPassed: true, reasonVi: 'Đã đặt bộ đòn bẩy lên bàn', reasonKey: 'guard.wf08.s1b', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF08-STEP-02',
        titleVi: 'Bước 2: Cân bằng thanh đòn nằm ngang bằng ốc điều chỉnh',
        titleEn: 'Step 2: Balance the lever horizontally with the adjusting screw',
        instructionVi: 'Vặn ốc vi chỉnh cân bằng để thanh đòn nằm ngang thăng bằng khi chưa treo quả cân.',
        instructionKey: 'guide.wf08.s2.instruction',
        scientificConceptVi: 'Triệt tiêu mô-men do trọng lượng bản thân của thanh không đối xứng.',
        mathFormulaLatex: '$\\theta_0 = 0^\\circ$',
        requiredArchetypes: ['lever-balance-apparatus'],
        suggestedActionVi: 'Vặn ốc vi chỉnh để thanh nằm ngang',
        actionKey: 'guide.wf08.s2.action',
        validationGuard: (instances) => {
          // C-17 (Vòng 1): không có trường nào ghi "đã vặn ốc" (panel không có nút trim),
          // nên bước này chỉ kiểm tra trạng thái không tải — ghi rõ, không bịa "đã vặn ốc".
          const lever = instances.find((i) => i.assetId === 'OL3D-EQP-LEV-0001');
          if (!lever) return { isPassed: false, reasonVi: 'Chưa đặt bộ đòn bẩy lên bàn', reasonKey: 'guard.wf08.s1a', reasonParams: {}, hintVi: 'Đặt bộ đòn bẩy lên bàn trước', hintKey: 'guide.wf08.hint.s2a' };
          const m1 = Number(lever.instanceState.leftMassG ?? 0);
          const m2 = Number(lever.instanceState.rightMassG ?? 0);
          if (m1 > 0 || m2 > 0) return { isPassed: false, reasonVi: 'Đang còn quả cân treo trên đòn bẩy', reasonKey: 'guard.wf08.s2a', reasonParams: {}, hintVi: 'Bấm “Tháo quả cân” rồi mới chỉnh thăng bằng không tải', hintKey: 'guide.wf08.hint.s2b' };
          const theta = Number(lever.instanceState.incidentAngleDeg ?? 0);
          if (Math.abs(theta) > 1) return { isPassed: false, reasonVi: `Thanh đang nghiêng ${formatViNumberTrimmed(theta, 1)}°`, reasonKey: 'guard.wf08.s2b', reasonParams: { p0: theta }, hintVi: 'Vặn ốc vi chỉnh cân bằng tới khi kim về 0°', hintKey: 'guide.wf08.hint.s2c' };
          return { isPassed: true, reasonVi: `Thanh đòn đang nằm ngang, không tải (θ = ${formatViNumberTrimmed(theta, 1)}°) — bước kiểm tra trạng thái ban đầu`, reasonKey: 'guard.wf08.s2c', reasonParams: { p0: theta } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF08-STEP-03',
        titleVi: 'Bước 3: Treo các quả nặng hai bên và kiểm chứng mô-men lực',
        titleEn: 'Step 3: Hang weights on both sides and verify the moments',
        instructionVi: 'Treo 2 quả nặng (100 g) ở lỗ 4 bên trái (d1 = 8 cm) và 1 quả nặng (50 g) ở lỗ 8 bên phải (d2 = 16 cm).',
        instructionKey: 'guide.wf08.s3.instruction',
        scientificConceptVi: 'Quy tắc cân bằng mô-men: $F_1 \\cdot d_1 = F_2 \\cdot d_2$.',
        mathFormulaLatex: '$100\\text{ g} \\times 8\\text{ cm} = 50\\text{ g} \\times 16\\text{ cm} = 800\\text{ g}\\cdot\\text{cm}$',
        requiredArchetypes: ['lever-balance-apparatus'],
        suggestedActionVi: 'Treo quả nặng vào các móc chia vạch hai bên',
        actionKey: 'guide.wf08.s3.action',
        validationGuard: (instances) => {
          // C-17 (Vòng 1): đề bài cũ (d2 = 20 cm) không làm được — lỗ treo 1–9 × 20 mm = tối đa 18 cm.
          // Guard chấp nhận BẤT KỲ cặp cân bằng nào (m1·x1 = m2·x2, dung sai 5%), không ép một đáp án.
          // Khối lượng chỉ đổi qua nút/slider của LEV; không đếm instance WGT (không có cơ chế treo WGT).
          // Trường vắng = chưa thao tác → FAIL, không dùng ?? giá trị mặc định.
          const lever = instances.find((i) => i.assetId === 'OL3D-EQP-LEV-0001');
          if (!lever) return { isPassed: false, reasonVi: 'Chưa đặt bộ đòn bẩy lên bàn', reasonKey: 'guard.wf08.s1a', reasonParams: {}, hintVi: 'Đặt bộ đòn bẩy lên bàn trước', hintKey: 'guide.wf08.hint.s2a' };
          const m1 = lever.instanceState.leftMassG;
          const m2 = lever.instanceState.rightMassG;
          const x1 = lever.instanceState.leftHoleIndex;
          const x2 = lever.instanceState.rightHoleIndex;
          if (typeof m1 !== 'number' || m1 <= 0) return { isPassed: false, reasonVi: 'Chưa treo quả cân bên trái', reasonKey: 'guard.wf08.s3a', reasonParams: {}, hintVi: 'Bấm “+50g” bên trái để treo quả cân', hintKey: 'guide.wf08.hint.s3a' };
          if (typeof m2 !== 'number' || m2 <= 0) return { isPassed: false, reasonVi: 'Chưa treo quả cân bên phải', reasonKey: 'guard.wf08.s3b', reasonParams: {}, hintVi: 'Bấm “+50g” bên phải để treo quả cân', hintKey: 'guide.wf08.hint.s3b' };
          if (typeof x1 !== 'number' || x1 < 1 || x1 > 9) return { isPassed: false, reasonVi: 'Chưa chọn lỗ treo bên trái', reasonKey: 'guard.wf08.s3c', reasonParams: {}, hintVi: 'Chọn lỗ treo 1–9 bên trái', hintKey: 'guide.wf08.hint.s3c' };
          if (typeof x2 !== 'number' || x2 < 1 || x2 > 9) return { isPassed: false, reasonVi: 'Chưa chọn lỗ treo bên phải', reasonKey: 'guard.wf08.s3d', reasonParams: {}, hintVi: 'Chọn lỗ treo 1–9 bên phải', hintKey: 'guide.wf08.hint.s3d' };
          const d1 = x1 * 2; // cm
          const d2 = x2 * 2; // cm
          const M1 = m1 * d1; // g·cm, g triệt tiêu nên không cần g = 9.8/9.81
          const M2 = m2 * d2;
          const maxM = Math.max(M1, M2);
          if (Math.abs(M1 - M2) > 0.05 * maxM) {
            const pct = ((Math.abs(M1 - M2) / maxM) * 100).toFixed(0);
            return { isPassed: false, reasonVi: `Mô-men chưa cân bằng: M₁ = ${M1} g·cm, M₂ = ${M2} g·cm, lệch ${pct}%`, reasonKey: 'guard.wf08.s3e', reasonParams: { p0: M1, p1: M2, p2: pct }, hintVi: 'Dời móc treo hoặc thêm/bớt quả cân sao cho m₁·x₁ = m₂·x₂', hintKey: 'guide.wf08.hint.s3e' };
          }
          const theta = Number(lever.instanceState.incidentAngleDeg ?? 0);
          if (Math.abs(theta) > 1) return { isPassed: false, reasonVi: `Mô-men đã bằng nhau nhưng thanh còn nghiêng ${formatViNumberTrimmed(theta, 1)}°`, reasonKey: 'guard.wf08.s3f', reasonParams: { p0: theta }, hintVi: 'Kiểm tra lại ốc vi chỉnh cân bằng', hintKey: 'guide.wf08.hint.s3f' };
          // Vòng 5 (B): lực hiển thị dùng g live; logic so sánh mô-men
          // (M1 vs M2, g·cm) giữ nguyên vì g triệt tiêu hai phía.
          const gLive = getGravityMps2();
          // Vòng 16 §5 (2): F1/F2 là SỐ (làm tròn 2 chữ số thập phân), không
          // còn là chuỗi toFixed(2) — reasonVi format qua formatViNumberTrimmed,
          // param truyền số thô để en hiển thị dấu chấm.
          const F1 = Math.round(((m1 / 1000) * gLive) * 100) / 100;
          const F2 = Math.round(((m2 / 1000) * gLive) * 100) / 100;
          return { isPassed: true, reasonVi: `Thăng bằng: M₁ = ${formatViNumberTrimmed(F1, 2)} N × ${d1} cm = M₂ = ${formatViNumberTrimmed(F2, 2)} N × ${d2} cm = ${M1} g·cm (tính từ khối lượng và lỗ treo đã chọn; góc nghiêng θ = ${formatViNumberTrimmed(theta, 1)}° đọc trên đĩa chia độ)`, reasonKey: 'guard.wf08.s3g', reasonParams: { p0: F1, p1: d1, p2: F2, p3: d2, p4: M1, p5: theta } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-09: LỰC ĐẨY ARCHIMEDES VÀ BÌNH TRÀN
  // =========================================================================
  'WF-09': {
    workflowId: 'WF-09',
    titleVi: 'Khảo sát lực đẩy Archimedes bằng bình tràn và lực kế',
    titleEn: 'Investigate the buoyant force with an overflow can and dynamometer',
    curriculumLessonVi: 'KHTN 8 · Bài 16: Áp suất chất lỏng | Bài 17: Lực đẩy Archimedes',
    subject: 'physics',
    gradeLevel: 8,
    descriptionVi: 'Xác định độ lớn lực đẩy Archimedes $F_A = P_1 - P_2$ và so sánh với trọng lượng phần chất lỏng bị chiếm chỗ $P_{\\text{tran}}$.',
    targetCompetenciesVi: ['Sử dụng bình tràn', 'Tính lực đẩy Archimedes', 'Đo thể tích vật chìm'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF09-STEP-01',
        titleVi: 'Bước 1: Đổ nước tới miệng vòi tràn của bình tràn',
        titleEn: 'Step 1: Fill water up to the overflow spout of the overflow can',
        instructionVi: 'Đổ nước vào bình tràn cho tới khi nước vừa chớm chảy qua vòi xả rồi đặt cốc hứng dưới vòi.',
        scientificConceptVi: 'Bình tràn xác định thể tích vật choán chỗ thông qua lượng nước tràn ra.',
        mathFormulaLatex: '$V_{\\text{chiem cho}} = V_{\\text{tran}}$',
        requiredArchetypes: ['overflow-can', 'beaker-250'],
        suggestedActionVi: 'Đổ nước đầy bình tràn và hứng cốc dưới vòi',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): code cũ tìm includes('OVR')/'CAN' — không asset nào chứa
          // hai chuỗi đó (id thật OL3D-EQP-OVF-0001) — rồi vẫn pass vô điều kiện.
          const can = instances.find((i) => i.assetId === 'OL3D-EQP-OVF-0001');
          if (!can) return { isPassed: false, reasonVi: 'Chưa đặt bình tràn Eureka lên bàn', reasonKey: 'guard.wf09.s1a', reasonParams: {}, hintVi: 'Mở kệ Đo thể tích và đặt “Bình tràn Eureka 250 ml” lên bàn' };
          const level = can.instanceState.baseLiquidLevelMl;
          if (typeof level !== 'number' || !Number.isFinite(level)) return { isPassed: false, reasonVi: 'Chưa đọc được mực nước trong bình tràn', reasonKey: 'guard.wf09.s1b', reasonParams: {}, hintVi: 'Đặt bình tràn lên bàn rồi đọc lại' };
          if (level < 209.5) return { isPassed: false, reasonVi: `Bình tràn mới có ${formatViNumberTrimmed(level, 1)} ml, chưa đầy tới miệng vòi (210 ml)`, reasonKey: 'guard.wf09.s1c', reasonParams: { p0: level }, hintVi: 'Kéo bình tràn vào vòi bình cấp nước để châm đầy tới miệng vòi (210 ml)' };
          return { isPassed: true, reasonVi: `Bình tràn đã đầy nước tới miệng vòi ($V = ${level.toFixed(1)}\\text{ ml}$, đo được)`, reasonKey: 'guard.wf09.s1d', reasonParams: { p0: level.toFixed(1) } };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF09-STEP-02',
        titleVi: 'Bước 2: Móc khối kim loại vào lực kế đo trọng lượng trong không khí',
        titleEn: 'Step 2: Hook the metal block on the dynamometer and measure its weight in air',
        instructionVi: 'Treo khối kim loại ($m = 66.25\\,\\text{g}$) vào lực kế ngoài không khí, đọc số chỉ trọng lượng $P_1$.',
        scientificConceptVi: 'Trọng lượng thực trong không khí coi như bằng lực hút Trái Đất.',
        mathFormulaLatex: '$P_1 = m \\cdot g \\approx 0.65\\text{ N}$',
        requiredArchetypes: ['spring-dynamometer', 'solid-cylinder'],
        suggestedActionVi: 'Móc khối nhôm vào móc lực kế',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): P1 là TÍNH từ khối lượng mẫu trong catalog (m × g), không phải
          // lực kế đo trực tiếp — ghi rõ trong reason (mẫu WF-07 b.3, Vòng 1).
          const dyna = instances.find((i) => i.assetId === 'OL3D-EQP-DYN-0001');
          if (!dyna) return { isPassed: false, reasonVi: 'Chưa đặt lực kế lên bàn', reasonKey: 'guard.wf09.s2a', reasonParams: {}, hintVi: 'Đặt lực kế lò xo 5 N lên bàn' };
          const cyl = instances.find((i) => i.assetId === 'OL3D-EQP-SLD-0001');
          if (!cyl) return { isPassed: false, reasonVi: 'Chưa đặt trụ nhôm lên bàn', reasonKey: 'guard.wf09.s2b', reasonParams: {}, hintVi: 'Đặt trụ nhôm SLD-0001 lên bàn rồi móc vào lực kế' };
          if (cyl.instanceState.attachedToInstanceId !== dyna.instanceId || cyl.instanceState.attachmentSlot !== 'dynamometer-hook') {
            return { isPassed: false, reasonVi: 'Trụ nhôm chưa móc vào lực kế', reasonKey: 'guard.wf09.s2c', reasonParams: {}, hintVi: 'Móc trụ nhôm vào móc lực kế (hoặc bấm “Cân bằng lực kế”)' };
          }
          const f = dyna.instanceState.springExtensionN;
          if (typeof f !== 'number' || !Number.isFinite(f)) return { isPassed: false, reasonVi: 'Lực kế chưa đọc được lực', reasonKey: 'guard.wf03.s3c', reasonParams: {}, hintVi: 'Móc trụ nhôm vào lực kế rồi đọc lại' };
          if (Math.abs(f - 0.65) > 0.02) return { isPassed: false, reasonVi: `Lực kế đang chỉ $P = ${f.toFixed(2)}\\text{ N}$, chưa phải 0,65 N của trụ nhôm 66,25 g`, reasonKey: 'guard.wf09.s2d', reasonParams: { p0: f.toFixed(2) }, hintVi: 'Đang treo vật khác — cần trụ nhôm SLD-0001 (66,25 g)' };
          return { isPassed: true, reasonVi: `Trọng lượng vật ngoài không khí: $P_1 = ${f.toFixed(2)}\\text{ N}$ (đo được trên lực kế; $P_1 = m \\cdot g = 66,25\\text{ g} \\times 9,81$ tính ra khớp số đo)`, reasonKey: 'guard.wf09.s2e', reasonParams: { p0: f.toFixed(2) } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF09-STEP-03',
        titleVi: 'Bước 3: Nhúng chìm vật vào bình tràn và hứng lượng nước tràn',
        titleEn: 'Step 3: Immerse the object in the overflow can and collect the displaced water',
        instructionVi: 'Từ từ hạ vật chìm hoàn toàn vào nước trong bình tràn, đọc thể tích nước tràn ra rồi tính $F_A$ (lưu ý: vật đang chìm thì không còn móc trên lực kế nên $P_2 = 0.41\\,\\text{N}$ là tính ra, không phải đọc trên lực kế).',
        scientificConceptVi: 'Lực đẩy Archimedes bằng hiệu trọng lượng và bằng trọng lượng nước tràn: $F_A = P_1 - P_2 = d \\cdot V$.',
        mathFormulaLatex: '$F_A = 0.65 - 0.41 = 0.24\\text{ N} = P_{\\text{tran}}$',
        requiredArchetypes: ['overflow-can', 'spring-dynamometer'],
        suggestedActionVi: 'Nhúng ngập vật vào lòng bình tràn',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): một vật chỉ có MỘT attachmentSlot — đang móc trên lực kế thì
          // không thể đồng thời ở trong bình, nên P2 = 0,41 N không đọc trực tiếp được trên lực
          // kế. Guard kiểm tra thể tích tràn đo được; F_A và P2 là TÍNH RA, ghi rõ trong reason.
          const can = instances.find((i) => i.assetId === 'OL3D-EQP-OVF-0001');
          if (!can) return { isPassed: false, reasonVi: 'Chưa đặt bình tràn Eureka lên bàn', reasonKey: 'guard.wf09.s1a', reasonParams: {}, hintVi: 'Đặt bình tràn lên bàn trước' };
          const cyl = instances.find((i) => i.assetId === 'OL3D-EQP-SLD-0001');
          if (!cyl) return { isPassed: false, reasonVi: 'Chưa đặt trụ nhôm lên bàn', reasonKey: 'guard.wf09.s2b', reasonParams: {}, hintVi: 'Đặt trụ nhôm SLD-0001 lên bàn' };
          if (cyl.instanceState.attachedToInstanceId !== can.instanceId || cyl.instanceState.attachmentSlot !== 'inside-vessel') {
            return { isPassed: false, reasonVi: 'Trụ nhôm chưa chìm trong bình tràn', reasonKey: 'guard.wf09.s3a', reasonParams: {}, hintVi: 'Hạ trụ nhôm chìm hẳn vào bình tràn đã đầy nước' };
          }
          const spilled = can.instanceState.overflowingVolumeMl;
          if (typeof spilled !== 'number' || !Number.isFinite(spilled)) return { isPassed: false, reasonVi: 'Chưa đọc được thể tích nước tràn', reasonKey: 'guard.wf09.s3b', reasonParams: {}, hintVi: 'Nhúng trụ nhôm vào bình tràn đã đầy nước rồi đọc lại' };
          if (Math.abs(spilled - 24.5) > 2.5) {
            return { isPassed: false, reasonVi: `Nước tràn mới ${formatViNumberTrimmed(spilled, 1)} ml, chưa phải 24,5 ml của trụ nhôm`, reasonKey: 'guard.wf09.s3c', reasonParams: { p0: spilled }, hintVi: 'Bình tràn chưa đầy tới miệng vòi nên chưa tràn đủ — quay lại bước 1 châm đầy 210 ml rồi nhúng lại' };
          }
          const fa = spilled * (getGravityMps2() / 1000);
          const p2 = 0.65 - fa;
          return { isPassed: true, reasonVi: `Nước tràn đo được $V = ${spilled.toFixed(1)}\\text{ ml}$ → $F_A = ${fa.toFixed(2)}\\text{ N}$ (tính ra từ thể tích tràn), $P_2 = P_1 - F_A \\approx ${p2.toFixed(2)}\\text{ N}$ (tính ra, KHÔNG phải đọc trên lực kế vì vật đang chìm thì không còn móc trên lực kế)`, reasonKey: 'guard.wf09.s3d', reasonParams: { p0: spilled.toFixed(1), p1: fa.toFixed(2), p2: p2.toFixed(2) } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-10: PHA CHẾ DUNG DỊCH MUỐI ĂN VÀ TÍNH NỒNG ĐỘ C%
  // =========================================================================
  'WF-10': {
    workflowId: 'WF-10',
    titleVi: 'Pha chế dung dịch muối ăn NaCl và tính nồng độ phần trăm C%',
    titleEn: 'Prepare a sodium chloride (NaCl) solution and calculate the mass percentage C%',
    curriculumLessonVi: 'KHTN 8 · Bài 4: Dung dịch và nồng độ',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Cân khối lượng chất tan NaCl, đong thể tích dung môi nước cất, hòa tan và tính toán nồng độ phần trăm theo công thức $C\\% = \\frac{m_{\\text{ct}}}{m_{\\text{dd}}} \\times 100\\%$.',
    targetCompetenciesVi: ['Kỹ năng cân hóa chất rắn', 'Kỹ thuật dùng đũa thủy tinh hòa tan', 'Tính nồng độ dung dịch'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF10-STEP-01',
        titleVi: 'Bước 1: Cân 10.0 g muối NaCl trên cân điện tử',
        titleEn: 'Step 1: Weigh 10.0 g of NaCl on the electronic balance',
        instructionVi: 'Đặt lọ muối NaCl lên đĩa cân, trừ bì (TARE), dùng thanh trượt khối lượng mẫu để xúc chính xác 10.0 g NaCl.',
        scientificConceptVi: 'Đo lường chính xác lượng chất tan theo định luật bảo toàn khối lượng.',
        mathFormulaLatex: '$m_{\\text{NaCl}} = 10.00\\text{ g}$',
        requiredArchetypes: ['electronic-balance', 'chemical-sample'],
        suggestedActionVi: 'Đặt lọ muối lên đĩa cân, bấm TARE, tăng khối lượng mẫu tới 10,0 g',
        validationGuard: (instances) => {
          // C-18/C-19 (Vòng 4): lọ NAC đặt lên đĩa cân, TARE trừ bì lọ thì
          // (measuredMassG − tareOffsetG) = sampleMassG (khối lượng muối đã xúc).
          const bal = instances.find((i) => i.assetId === 'OL3D-EQP-BAL-0001');
          const nac = instances.find((i) => i.assetId === 'OL3D-EQP-NAC-0001');
          if (!bal || !nac) return { isPassed: false, reasonVi: 'Cần cả cân điện tử và lọ muối NaCl trên bàn', reasonKey: 'guard.wf10.s1a', reasonParams: {}, hintVi: 'Đặt cân điện tử và lọ muối NaCl lên bàn' };
          const tare = bal.instanceState.tareOffsetG;
          if (typeof tare !== 'number' || tare <= 0) return { isPassed: false, reasonVi: 'Chưa trừ bì lọ muối', reasonKey: 'guard.wf10.s1b', reasonParams: {}, hintVi: 'Đặt lọ muối lên đĩa cân rồi bấm phím TARE' };
          const raw = bal.instanceState.measuredMassG;
          if (typeof raw !== 'number' || !Number.isFinite(raw)) return { isPassed: false, reasonVi: 'Chưa đọc được khối lượng trên cân', reasonKey: 'guard.wf10.s1c', reasonParams: {}, hintVi: 'Đặt lọ muối lên đĩa cân rồi đọc lại' };
          // Làm tròn 2 chữ số thập phân trước khi so sánh: phép trừ float
          // (vd 70,2 − 60 = 10,200000000000003) không được làm học sinh trượt oan.
          const net = Number((raw - tare).toFixed(2));
          if (Math.abs(net - 10.0) > 0.2) return { isPassed: false, reasonVi: `Khối lượng muối tịnh đang là ${formatViNumberTrimmed(net, 1)} g, chưa phải 10,0 g`, reasonKey: 'guard.wf10.s1d', reasonParams: { p0: net }, hintVi: 'Tăng/giảm thanh trượt khối lượng mẫu tới 10,0 g' };
          return { isPassed: true, reasonVi: `Đã cân chính xác muối ăn NaCl: $m = ${net.toFixed(1)}\\text{ g}$ (đo được trên cân sau khi trừ bì)`, reasonKey: 'guard.wf10.s1e', reasonParams: { p0: net.toFixed(1) } };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF10-STEP-02',
        titleVi: 'Bước 2: Đong 90 ml nước cất bằng ống đong 100 ml',
        titleEn: 'Step 2: Measure 90 ml of distilled water with the 100 ml graduated cylinder',
        instructionVi: 'Rót nước cất vào ống đong tới đúng vạch 90 ml ($m_{\\text{nuoc}} \\approx 90.0\\text{ g}$).',
        scientificConceptVi: 'Khối lượng riêng của nước nguyên chất ở $20^\\circ\\text{C}$ xấp xỉ $1.0\\text{ g/ml}$.',
        mathFormulaLatex: '$m_{\\text{nuoc}} = D \\cdot V = 1.0 \\times 90 = 90.0\\text{ g}$',
        requiredArchetypes: ['graduated-cylinder', 'water-dispenser'],
        suggestedActionVi: 'Đong 90 ml nước cất',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): đọc baseLiquidLevelMl (sau reconcile bằng liquidLevelMl khi ống rỗng).
          // Ống ban đầu 50 ml, rót từ cốc 2 lần × 20 ml = 90 ml; vòi bình cấp +25 ml/lần sẽ vượt.
          const cyl = instances.find((i) => i.assetId === 'OL3D-EQP-CYL-0001');
          if (!cyl) return { isPassed: false, reasonVi: 'Chưa đặt ống đong 100 ml lên bàn', reasonKey: 'guard.wf10.s2a', reasonParams: {}, hintVi: 'Đặt ống đong 100 ml lên bàn' };
          const v = cyl.instanceState.baseLiquidLevelMl;
          if (typeof v !== 'number' || !Number.isFinite(v)) return { isPassed: false, reasonVi: 'Chưa đọc được mực nước trong ống đong', reasonKey: 'guard.wf10.s2b', reasonParams: {}, hintVi: 'Đặt ống đong lên bàn rồi đọc lại' };
          if (v < 88) return { isPassed: false, reasonVi: `Ống đong mới có ${formatViNumberTrimmed(v, 1)} ml, chưa đủ 90 ml`, reasonKey: 'guard.wf10.s2c', reasonParams: { p0: v }, hintVi: 'Rót thêm nước từ cốc (mỗi lần rót 20 ml)' };
          if (v > 92) return { isPassed: false, reasonVi: `Ống đong đang có ${formatViNumberTrimmed(v, 1)} ml, thừa quá 90 ml`, reasonKey: 'guard.wf10.s2d', reasonParams: { p0: v }, hintVi: 'Đổ bớt nước ra rồi đong lại tới 90 ml' };
          return { isPassed: true, reasonVi: `Đã đong đủ nước cất: $V = ${v.toFixed(1)}\\text{ ml}$ (đo được trong ống đong, $m \\approx ${v.toFixed(1)}\\text{ g}$)`, reasonKey: 'guard.wf10.s2e', reasonParams: { p0: v.toFixed(1), p1: v.toFixed(1) } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF10-STEP-03',
        titleVi: 'Bước 3: Đổ vào cốc và khuấy tan bằng máy khuấy từ',
        titleEn: 'Step 3: Pour into the beaker and stir with the magnetic stirrer',
        instructionVi: 'Cho muối và nước vào cốc thủy tinh 250 ml, đặt cốc lên máy khuấy từ và bật khuấy ít nhất 10 giây.',
        scientificConceptVi: 'Quá trình khuấy làm tăng tốc độ khuếch tán các ion $Na^+$ và $Cl^-$ vào dung môi nước.',
        mathFormulaLatex: '$C\\% = \\frac{10.0}{10.0 + 90.0} \\times 100\\% = 10.0\\%$',
        requiredArchetypes: ['beaker-250', 'electronic-balance'],
        suggestedActionVi: 'Đặt cốc lên máy khuấy từ, bật khuấy ≥ 10 giây',
        validationGuard: (instances) => {
          // C-18/C-19 (Vòng 4): kiểm tra lại điều kiện b.1 (cân đủ 10,0 g) và b.2
          // (đong đủ 90 ml) thay vì tin bước trước; cộng thêm thời gian đã khuấy.
          // Chỉ ghi "đã khuấy ≥ 10 s" — KHÔNG ghi "đã tan hoàn toàn" (chưa có cảm
          // biến nào xác nhận muối tan hết); C% là tính từ khối lượng đã cân và
          // thể tích đã đong.
          const bal = instances.find((i) => i.assetId === 'OL3D-EQP-BAL-0001');
          const tare = bal?.instanceState.tareOffsetG;
          const raw = bal?.instanceState.measuredMassG;
          if (!bal || typeof tare !== 'number' || tare <= 0 || typeof raw !== 'number' || Math.abs((raw - tare) - 10.0) > 0.2) {
            return { isPassed: false, reasonVi: 'Chưa cân đủ 10,0 g muối NaCl ở bước 1', reasonKey: 'guard.wf10.s3a', reasonParams: {}, hintVi: 'Quay lại bước 1: đặt lọ muối lên cân, bấm TARE, xúc tới 10,0 g' };
          }
          const cyl = instances.find((i) => i.assetId === 'OL3D-EQP-CYL-0001');
          const v = cyl?.instanceState.baseLiquidLevelMl;
          if (!cyl || typeof v !== 'number' || v < 88 || v > 92) {
            return { isPassed: false, reasonVi: 'Chưa đong đủ 90 ml nước cất ở bước 2', reasonKey: 'guard.wf10.s3b', reasonParams: {}, hintVi: 'Quay lại bước 2: đong nước tới 90 ml' };
          }
          const str = instances.find((i) => i.assetId === 'OL3D-EQP-STR-0001');
          if (!str) return { isPassed: false, reasonVi: 'Chưa đặt máy khuấy từ lên bàn', reasonKey: 'guard.wf10.s3c', reasonParams: {}, hintVi: 'Đặt máy khuấy từ lên bàn, đặt cốc lên máy rồi bật khuấy' };
          const t = str.instanceState.stirTimeS;
          if (typeof t !== 'number' || t < 10) return { isPassed: false, reasonVi: `Mới khuấy được ${formatViNumberTrimmed(typeof t === 'number' ? t : 0, 1)} s, chưa đủ 10 s`, reasonKey: 'guard.wf10.s3d', reasonParams: { p0: typeof t === 'number' ? t : 0 }, hintVi: 'Bật máy khuấy từ (tốc độ > 0) và để cốc trên máy khuấy ít nhất 10 giây' };
          return { isPassed: true, reasonVi: `Đã khuấy ${formatViNumberTrimmed(t, 1)} s bằng máy khuấy từ (đo được); C% = 10,0/(10,0+90,0) × 100% = 10,0% (tính từ khối lượng đã cân và thể tích đã đong — việc tan hoàn toàn chưa có cảm biến xác nhận)`, reasonKey: 'guard.wf10.s3e', reasonParams: { p0: t } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-11: THÍ NGHIỆM ĐO NHIỆT DUNG VÀ ĐUN SÔI CHẤT LỎNG BẰNG ĐÈN CỒN
  // =========================================================================
  'WF-11': {
    workflowId: 'WF-11',
    titleVi: 'Thí nghiệm đo nhiệt dung và khảo sát quá trình đun sôi bằng đèn cồn',
    titleEn: 'Experiment measuring heat capacity and investigating boiling with an alcohol lamp',
    curriculumLessonVi: 'KHTN 8 · Bài 26: Năng lượng nhiệt và truyền nhiệt',
    subject: 'physics',
    gradeLevel: 8,
    descriptionVi: 'Đặt cốc nước lên kiềng + lưới tản nhiệt, cắm nhiệt kế vào cốc và đặt đèn cồn dưới vòng kiềng để đun sôi, ghi nhận đường cong tăng nhiệt $\\Delta T(t)$.',
    targetCompetenciesVi: ['Thao tác an toàn nhiệt và đèn cồn', 'Ghi nhật ký nhiệt độ theo thời gian', 'Cân bằng nhiệt lượng'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF11-STEP-01',
        titleVi: 'Bước 1: Đặt kiềng + lưới, đặt cốc lên lưới, cắm nhiệt kế và đặt đèn cồn dưới vòng kiềng',
        titleEn: 'Step 1: Place the tripod + gauze, put the beaker on the gauze, insert the thermometer and put the alcohol lamp under the tripod ring',
        instructionVi: 'Đặt kiềng ba chân + lưới tản nhiệt lên bàn, đặt đèn cồn dưới vòng kiềng, kéo cốc nước tới gần lưới để tự khớp lên mặt lưới (đáy cốc cao 9,3 cm so với mặt bàn), rồi cắm nhiệt kế vào trong cốc.',
        scientificConceptVi: 'Lưới tản nhiệt phân tán đều nhiệt khắp đáy cốc, tránh nứt vỡ do sốc nhiệt; nhiệt lượng từ ngọn lửa đèn cồn truyền qua lưới vào đáy cốc rồi vào nước; nhiệt kế cắm trong cốc đo đúng nhiệt độ nước.',
        mathFormulaLatex: '$m_{\\text{nuoc}} = 0.10\\text{ kg}, \\quad c = 4184\\text{ J/(kg}\\cdot\\text{K)}$',
        requiredArchetypes: ['beaker-250', 'thermometer', 'alcohol-burner', 'wire-gauze'],
        suggestedActionVi: 'Đặt kiềng + lưới, đặt đèn dưới vòng kiềng, kéo cốc lên lưới, cắm nhiệt kế vào cốc',
        validationGuard: (instances) => {
          // Vòng 13 (2b) — Phương án A (người dùng chọn): WF-11 dùng lưới.
          // Đề cũ "đèn sát cốc, không dùng lưới" đã bỏ — bước 1 giờ đòi đủ
          // stack: kiềng + lưới, đèn dưới vòng kiềng, cốc lên lưới (snap
          // 'on-gauze' Vòng 14, mặt lưới y = 0,093 m). 3 điều kiện stack,
          // mỗi điều kiện thiếu thì fail với lý do riêng.
          const bkr = instances.find((i) => i.assetId === 'OL3D-EQP-BKR-0001');
          if (!bkr) return { isPassed: false, reasonVi: 'Chưa đặt cốc nước lên bàn', reasonKey: 'guard.wf11.s1a', reasonParams: {}, hintVi: 'Đặt cốc đong 250 ml chứa nước lên bàn' };
          const thm = instances.find((i) => i.assetId === 'OL3D-EQP-THM-0001');
          if (!thm) return { isPassed: false, reasonVi: 'Chưa đặt nhiệt kế lên bàn', reasonKey: 'guard.wf11.s1b', reasonParams: {}, hintVi: 'Đặt nhiệt kế lên bàn rồi cắm vào trong cốc nước' };
          if (thm.instanceState.attachedToInstanceId !== bkr.instanceId || thm.instanceState.attachmentSlot !== 'inside-vessel') {
            return { isPassed: false, reasonVi: 'Nhiệt kế chưa cắm vào trong cốc nước', reasonKey: 'guard.wf11.s1c', reasonParams: {}, hintVi: 'Kéo nhiệt kế thả vào trong cốc nước' };
          }
          const alc = instances.find((i) => i.assetId === 'OL3D-EQP-ALC-0001');
          if (!alc) return { isPassed: false, reasonVi: 'Chưa đặt đèn cồn lên bàn', reasonKey: 'guard.wf11.s1d', reasonParams: {}, hintVi: 'Đặt đèn cồn lên bàn, dưới vòng kiềng' };
          const grd = instances.find((i) => i.assetId === 'OL3D-EQP-GRD-0001');
          if (!grd || !grd.visible || grd.instanceState.attachmentSlot === 'shelf') {
            return { isPassed: false, reasonVi: 'Chưa đặt kiềng + lưới tản nhiệt lên bàn', reasonKey: 'guard.wf11.s1g', reasonParams: {}, hintVi: 'Đặt kiềng ba chân + lưới tản nhiệt lên bàn trước' };
          }
          const bkrY = bkr.transform.positionM[1];
          if (bkrY < 0.085 || bkrY > 0.1) {
            return { isPassed: false, reasonVi: `Đáy cốc đang ở ${formatViNumberTrimmed(bkrY * 100, 1)} cm so với mặt bàn — chưa đặt lên mặt lưới (mặt lưới cao 9,3 cm)`, reasonKey: 'guard.wf11.s1h', reasonParams: { p0: bkrY * 100 }, hintVi: 'Kéo cốc tới gần lưới để tự khớp lên mặt lưới' };
          }
          const dxG = bkr.transform.positionM[0] - grd.transform.positionM[0];
          const dzG = bkr.transform.positionM[2] - grd.transform.positionM[2];
          const distBkrGrd = Math.hypot(dxG, dzG);
          if (distBkrGrd >= 0.05) {
            return { isPassed: false, reasonVi: `Cốc đang lệch khỏi tâm lưới ${(distBkrGrd * 100).toFixed(0)} cm — kéo cốc vào đúng trên lưới (trong 5 cm)`, reasonKey: 'guard.wf11.s1i', reasonParams: { p0: (distBkrGrd * 100).toFixed(0) }, hintVi: 'Kéo cốc vào đúng trên lưới tản nhiệt' };
          }
          const dxA = alc.transform.positionM[0] - grd.transform.positionM[0];
          const dzA = alc.transform.positionM[2] - grd.transform.positionM[2];
          const distAlcGrd = Math.hypot(dxA, dzA);
          if (distAlcGrd >= 0.08) {
            return { isPassed: false, reasonVi: `Đèn cồn đang lệch khỏi vòng kiềng ${(distAlcGrd * 100).toFixed(0)} cm — đặt đèn dưới vòng kiềng (trong 8 cm)`, reasonKey: 'guard.wf11.s1j', reasonParams: { p0: (distAlcGrd * 100).toFixed(0) }, hintVi: 'Đặt đèn cồn dưới vòng kiềng, ngay dưới đáy cốc' };
          }
          return { isPassed: true, reasonVi: 'Cốc nước đã lên lưới, nhiệt kế cắm trong cốc, đèn cồn dưới vòng kiềng — sẵn sàng đun', reasonKey: 'guard.wf11.s1k', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF11-STEP-02',
        titleVi: 'Bước 2: Đặt đèn cồn sát cốc và châm lửa đun',
        titleEn: 'Step 2: Move the alcohol lamp close to the beaker and light it to heat',
        instructionVi: 'Mở nắp đèn cồn, đặt đèn sát dưới đáy cốc và châm lửa để truyền nhiệt lượng vào đáy cốc.',
        scientificConceptVi: 'Quá trình đốt cháy cồn ethanol tỏa nhiệt lượng: $C_2H_5OH + 3O_2 \\to 2CO_2 + 3H_2O + Q$.',
        mathFormulaLatex: '$P_{\\text{lua}} \\approx 350\\text{ W}$',
        requiredArchetypes: ['alcohol-burner'],
        suggestedActionVi: 'Bật ngọn lửa đèn cồn',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): tìm đúng ALC-0001 (không includes 'BRN' — không asset nào
          // chứa 'BRN'); không dùng ?? để bù — thiếu trường = chưa châm lửa = FAIL.
          const burner = instances.find((i) => i.assetId === 'OL3D-EQP-ALC-0001');
          if (!burner) return { isPassed: false, reasonVi: 'Chưa đặt đèn cồn lên bàn thí nghiệm', reasonKey: 'guard.wf11.s2a', reasonParams: {}, hintVi: 'Đặt đèn cồn lên bàn trước' };
          const isLit = burner.instanceState.isFlameLit === true || burner.instanceState.isHeating === true;
          return { isPassed: isLit, reasonVi: isLit ? 'Ngọn lửa đèn cồn cháy xanh đều, bắt đầu truyền nhiệt lượng' : 'Đèn cồn chưa được châm lửa', reasonKey: isLit ? 'guard.wf11.s2b' : 'guard.wf11.s2c', reasonParams: {}, hintVi: isLit ? undefined : 'Bấm nút châm lửa trên đèn cồn' };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF11-STEP-03',
        titleVi: 'Bước 3: Theo dõi tăng nhiệt độ và quá trình sôi ở 100°C',
        titleEn: 'Step 3: Follow the temperature rise and the boiling process at 100°C',
        instructionVi: 'Quan sát chỉ số nhiệt kế tăng liên tục tới $100^\\circ\\text{C}$, bọt khí sôi sục và nhiệt độ giữ nguyên.',
        scientificConceptVi: 'Trong suốt quá trình chuyển thể từ lỏng sang hơi, nhiệt độ của chất lỏng nguyên chất không thay đổi.',
        mathFormulaLatex: '$T = 100^\\circ\\text{C} = \\text{const}, \\quad Q = L \\cdot m$',
        requiredArchetypes: ['thermometer', 'alcohol-burner', 'digital-stopwatch'],
        suggestedActionVi: 'Quan sát nhiệt kế đạt mốc 100 độ C',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): guard cũ chỉ đọc temperatureC ≥ 99,5 — bấm sang bước 4 trong
          // luồng hướng dẫn là T bị set thẳng 100 °C (placeThermalBenchIfOnShelf 'boiling'),
          // preset nhiệt kế cũng set trực tiếp → pass giả. Guard mới đòi đủ 4 điều kiện:
          // nhiệt kế cắm trong cốc + đèn đang cháy + T ≥ 99,5 + bấm giờ đã chạy ≥ 18 s thật
          // (vòng đun 450 ms/tick, +1,5 °C/tick, 25→100 °C cần 50 tick ≈ 22,5 s).
          const thm = instances.find((i) => i.assetId === 'OL3D-EQP-THM-0001');
          if (!thm) return { isPassed: false, reasonVi: 'Chưa đặt nhiệt kế lên bàn', reasonKey: 'guard.wf11.s1b', reasonParams: {}, hintVi: 'Đặt nhiệt kế lên bàn rồi cắm vào trong cốc nước' };
          const bkr = instances.find((i) => i.assetId === 'OL3D-EQP-BKR-0001');
          if (!bkr) return { isPassed: false, reasonVi: 'Chưa đặt cốc nước lên bàn', reasonKey: 'guard.wf11.s1a', reasonParams: {}, hintVi: 'Đặt cốc nước lên bàn trước' };
          if (thm.instanceState.attachedToInstanceId !== bkr.instanceId || thm.instanceState.attachmentSlot !== 'inside-vessel') {
            return { isPassed: false, reasonVi: 'Nhiệt kế chưa cắm vào trong cốc nước', reasonKey: 'guard.wf11.s1c', reasonParams: {}, hintVi: 'Kéo nhiệt kế thả vào trong cốc nước rồi đun lại' };
          }
          const alc = instances.find((i) => i.assetId === 'OL3D-EQP-ALC-0001');
          if (!alc || (alc.instanceState.isFlameLit !== true && alc.instanceState.isHeating !== true)) {
            return { isPassed: false, reasonVi: 'Đèn cồn đang tắt — nước không thể sôi khi không đun', reasonKey: 'guard.wf11.s3a', reasonParams: {}, hintVi: 'Châm lửa đèn cồn rồi theo dõi nhiệt kế tăng dần' };
          }
          const temp = thm.instanceState.temperatureC;
          if (typeof temp !== 'number' || !Number.isFinite(temp)) return { isPassed: false, reasonVi: 'Chưa đọc được nhiệt độ', reasonKey: 'guard.wf11.s3b', reasonParams: {}, hintVi: 'Đun tiếp và theo dõi nhiệt kế' };
          if (temp < 99.5) return { isPassed: false, reasonVi: `Nhiệt độ hiện tại đang là $T = ${temp.toFixed(1)}^\\circ\\text{C}$, tiếp tục đun tới $100^\\circ\\text{C}$`, reasonKey: 'guard.wf11.s3c', reasonParams: { p0: temp.toFixed(1) }, hintVi: 'Để đèn cháy và theo dõi nhiệt kế tăng ~1,5 °C mỗi nhịp' };
          const stw = instances.find((i) => i.assetId === 'OL3D-EQP-STW-0001');
          const t = stw ? Number(stw.instanceState.recordedTimeS) : NaN;
          if (!stw || !Number.isFinite(t) || t < 18) {
            return { isPassed: false, reasonVi: `Nhiệt độ đã ${formatViNumberTrimmed(temp, 1)} °C nhưng thời gian đun ghi nhận chỉ ${Number.isFinite(t) ? formatViNumberTrimmed(t, 1) : '0'} s — chưa đủ 18 s đun thật (bấm Bắt đầu trên đồng hồ khi châm lửa, bấm Dừng khi nước sôi)`, reasonKey: 'guard.wf11.s3d', reasonParams: { p0: temp, p1: Number.isFinite(t) ? t : 0 }, hintVi: 'Để đèn cháy và theo dõi nhiệt kế tăng dần từ 25 °C lên 100 °C (mất khoảng 22 s)' };
          }
          return { isPassed: true, reasonVi: `Nước đã sôi ở $T = ${temp.toFixed(1)}^\\circ\\text{C}$ sau ${formatViNumberTrimmed(t, 1)} s đun (nhiệt kế cắm trong cốc, đèn đang cháy — số liệu đo được, không phải preset)`, reasonKey: 'guard.wf11.s3e', reasonParams: { p0: temp.toFixed(1), p1: t } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-12: KHẢO SÁT ĐỊNH LUẬT ÔM CHO ĐOẠN MẠCH DÂY DẪN (I = U / R)
  // Vòng 13 (1e) — Guard đọc trạng thái đã reconcile (meterWiring /
  // wiredCircuit do solveWiredCircuit ghi vào instanceState), không tự
  // tính lại topology. Mô tả topology bằng tiếng Việt để đưa vào reasonParams.
  // =========================================================================
  'WF-12': {
    workflowId: 'WF-12',
    titleVi: 'Khảo sát định luật Ôm cho đoạn mạch thuần điện trở (I = U / R)',
    titleEn: 'Investigate Ohm\'s law for a purely resistive circuit (I = U / R)',
    curriculumLessonVi: 'KHTN 9 · Bài 9: Định luật Ôm',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Khảo sát sự phụ thuộc tuyến tính của cường độ dòng điện $I$ vào hiệu điện thế $U$ đặt vào hai đầu điện trở và vẽ đồ thị đặc tuyến vôn-ampe.',
    targetCompetenciesVi: ['Vẽ đặc tuyến V-A', 'Kiểm chứng định luật Ôm', 'Sử dụng biến trở con chạy điều chỉnh điện áp'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF12-STEP-01',
        titleVi: 'Bước 1: Mắc đoạn mạch nối tiếp nguồn, biến trở, điện trở mẫu và ampe kế',
        titleEn: 'Step 1: Connect the series circuit: source, rheostat, sample resistor and ammeter',
        instructionVi: 'Nối dây thành mạch kín gồm nguồn DC, biến trở con chạy, điện trở $R = 10\\,\\Omega$ và ampe kế mắc nối tiếp: 3 dây backbone PSU(+) → biến trở → điện trở → PSU(−) + 2 dây ampe kế (COM + 10A). Bật nguồn PSU.',
        instructionKey: 'guide.wf12.s1.instruction',
        scientificConceptVi: 'Biến trở con chạy đóng vai trò phân áp điều chỉnh dòng điện mượt mà.',
        mathFormulaLatex: '$I = \\frac{U}{R_x + R_b}$',
        requiredArchetypes: ['optical-power-supply', 'resistor-sample', 'rheostat', 'digital-multimeter'],
        suggestedActionVi: 'Đặt nguồn, điện trở mẫu, biến trở và ampe kế lên bàn; nối dây backbone + ampe kế nối tiếp; bật nguồn',
        actionKey: 'guide.wf12.s1.action',
        validationGuard: (instances) => {
          // Vòng 13 (1e): mạch kín theo dây nối thật — backbone kín qua dây
          // (PSU+→RHE→RES→PSU−) VÀ ampe kế mắc nối tiếp. Đọc trạng thái đã
          // reconcile (wiredCircuit / meterWiring), không tự tính lại.
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          const res = instances.find((i) => i.assetId === 'OL3D-EQP-RES-0001');
          const rhe = instances.find((i) => i.assetId === 'OL3D-EQP-RHE-0001');
          const amp = instances.find((i) => i.assetId === 'OL3D-EQP-AMP-0001');
          if (!psu || !res || !rhe || !amp) return { isPassed: false, reasonVi: 'Thiếu thiết bị trong mạch (cần nguồn PSU, điện trở mẫu, biến trở, ampe kế)', reasonKey: 'guard.wf12.s1a', reasonParams: {}, hintVi: 'Đặt đủ PSU, điện trở mẫu 10 Ω, biến trở và ampe kế lên bàn' };
          const wired = psu.instanceState.wiredCircuit;
          if (wired?.backboneClosed !== true) return { isPassed: false, reasonVi: `Chưa mắc đủ dây: ${wired?.reasonParams?.p0 ?? 'thiếu dây backbone'}`, reasonKey: 'guard.wf12.s1w', reasonParams: { p0: wired?.reasonParams?.p0 ?? 'thiếu dây backbone' }, hintVi: 'Nối 3 dây backbone: PSU(+) → biến trở → điện trở mẫu → PSU(−)', hintKey: 'guide.wf12.s1.hint' };
          const ampWiring = amp.instanceState.meterWiring;
          if (ampWiring?.topology !== 'series') return { isPassed: false, reasonVi: `Chưa mắc đủ dây: ampe kế đang ${meterTopologyVi(ampWiring?.topology)}`, reasonKey: 'guard.wf12.s1w', reasonParams: { p0: `ampe kế đang ${meterTopologyVi(ampWiring?.topology)}` }, hintVi: 'Nối ampe kế nối tiếp vào mạch: COM → một đầu mạch, 10A → đầu còn lại' };
          // Vòng 14 (1f): số mạch (U, R tổng, I) đọc từ wiredCircuit đã
          // reconcile — solveResistiveCircuit đã xoá.
          if (wired?.isClosed !== true) return { isPassed: false, reasonVi: wired?.reasonVi ?? 'Mạch chưa kín', reasonKey: wired?.reasonKey ?? 'solver.wiring.psuOff', reasonParams: wired?.reasonParams ?? {}, hintVi: 'Bật nguồn PSU (bấm vào nguồn để bật)' };
          return { isPassed: true, reasonVi: `Mạch kín: U = ${formatViNumberTrimmed(wired.supplyVoltageV ?? 0, 1)} V, R toàn mạch = ${formatViNumberTrimmed(wired.resistanceTotalOhms ?? 0, 1)} Ω, I = ${formatViNumberTrimmed(wired.currentA ?? 0, 2)} A (tính ra từ định luật Ôm)`, reasonKey: 'guard.wf12.s1c', reasonParams: { p0: wired.supplyVoltageV ?? 0, p1: wired.resistanceTotalOhms ?? 0, p2: wired.currentA ?? 0 } };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF12-STEP-02',
        titleVi: 'Bước 2: Mắc vôn kế song song với hai đầu điện trở mẫu R',
        titleEn: 'Step 2: Connect the voltmeter in parallel across the sample resistor R',
        instructionVi: 'Nối 2 dây của vôn kế (COM + V) qua 2 đầu điện trở mẫu $R$ và chọn thang đo V.',
        instructionKey: 'guide.wf12.s2.instruction',
        scientificConceptVi: 'Hiệu điện thế hai đầu tải thuần trở tỷ lệ thuận với dòng điện chạy qua nó.',
        mathFormulaLatex: '$U_R = I \\cdot R$',
        requiredArchetypes: ['digital-multimeter', 'resistor-sample'],
        suggestedActionVi: 'Nối vôn kế song song qua 2 đầu điện trở mẫu, chọn thang V',
        actionKey: 'guide.wf12.s2.action',
        validationGuard: (instances) => {
          // Vòng 13 (1e): vôn kế phải mắc SONG SONG qua đúng 2 đầu điện trở
          // mẫu (topology do wired solver ghi); bỏ điều kiện proximity 0,35 m
          // của Vòng 4 — vị trí gần không còn nghĩa khi đã nối dây thật.
          // VOL song song qua PSU vẫn đo đúng U nguồn nhưng sai bước → lý do
          // riêng, phân biệt với lỗi mắc sai cách.
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          const res = instances.find((i) => i.assetId === 'OL3D-EQP-RES-0001');
          const rhe = instances.find((i) => i.assetId === 'OL3D-EQP-RHE-0001');
          const vol = instances.find((i) => i.assetId === 'OL3D-EQP-VOL-0001');
          if (!psu || !res || !rhe || !vol) return { isPassed: false, reasonVi: 'Thiếu thiết bị (cần PSU, điện trở mẫu, biến trở, vôn kế)', reasonKey: 'guard.wf12.s2a', reasonParams: {}, hintVi: 'Đặt đủ PSU, điện trở mẫu, biến trở và vôn kế lên bàn' };
          // Vòng 14 (1f): U trên điện trở đọc từ wiredCircuit đã reconcile —
          // solveResistiveCircuit đã xoá.
          const wired = psu.instanceState.wiredCircuit;
          if (wired?.isClosed !== true) return { isPassed: false, reasonVi: wired?.reasonVi ?? 'Mạch chưa kín', reasonKey: wired?.reasonKey ?? 'solver.wiring.psuOff', reasonParams: wired?.reasonParams ?? {}, hintVi: 'Bật nguồn PSU để mạch kín' };
          const mode = vol.instanceState.multimeterMode;
          if (mode !== 'V' && mode !== 'DCV') return { isPassed: false, reasonVi: 'Vôn kế chưa ở thang đo điện áp (V)', reasonKey: 'guard.wf12.s2b', reasonParams: {}, hintVi: 'Bấm nút chọn thang V trên vôn kế' };
          const volWiring = vol.instanceState.meterWiring;
          if (volWiring?.topology !== 'parallel') return { isPassed: false, reasonVi: `Vôn kế chưa nối dây qua 2 đầu điện trở mẫu (đang ${meterTopologyVi(volWiring?.topology)}) — cần nối 2 dây COM + V qua 2 đầu điện trở`, reasonKey: 'guard.wf12.s2g', reasonParams: { p0: meterTopologyVi(volWiring?.topology) }, hintVi: 'Nối 2 dây vôn kế qua 2 đầu điện trở mẫu (COM một đầu, V đầu còn lại)', hintKey: 'guide.wf12.s2.hint' };
          if (volWiring.parallelAcrossInstanceId !== res.instanceId) {
            const acrossWhat =
              volWiring.parallelAcrossInstanceId === psu.instanceId
                ? 'đo điện áp nguồn'
                : volWiring.parallelAcrossInstanceId === rhe.instanceId
                  ? 'đo trên biến trở'
                  : 'đo qua linh kiện khác';
            return { isPassed: false, reasonVi: `Vôn kế đang ${acrossWhat} — bước này cần đo điện áp trên điện trở mẫu`, reasonKey: 'guard.wf12.s2h', reasonParams: { p0: acrossWhat }, hintVi: 'Chuyển 2 dây vôn kế sang 2 đầu điện trở mẫu' };
          }
          const v = vol.instanceState.multimeterValue;
          if (typeof v !== 'number' || !Number.isFinite(v)) return { isPassed: false, reasonVi: 'Vôn kế chưa có số đọc', reasonKey: 'guard.wf12.s2d', reasonParams: {}, hintVi: 'Nối vôn kế qua 2 đầu điện trở mẫu rồi đọc lại' };
          if (Math.abs(v - (wired.voltageAtResistorV ?? 0)) > 0.1) return { isPassed: false, reasonVi: `Vôn kế đọc ${formatViNumberTrimmed(v, 2)} V, lệch khỏi giá trị tính từ mạch ${formatViNumberTrimmed(wired.voltageAtResistorV ?? 0, 2)} V`, reasonKey: 'guard.wf12.s2e', reasonParams: { p0: v, p1: wired.voltageAtResistorV ?? 0 }, hintVi: 'Kiểm tra lại vị trí vôn kế và mạch điện' };
          return { isPassed: true, reasonVi: `Vôn kế đọc $U_R = ${v.toFixed(2)}\\text{ V}$ trên điện trở mẫu (đo được; giá trị tính từ mạch: ${formatViNumberTrimmed(wired.voltageAtResistorV ?? 0, 2)} V)`, reasonKey: 'guard.wf12.s2f', reasonParams: { p0: v.toFixed(2), p1: wired.voltageAtResistorV ?? 0 } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF12-STEP-03',
        titleVi: 'Bước 3: Điều chỉnh biến trở, ghi bảng số liệu (U, I) và kiểm chứng',
        titleEn: 'Step 3: Adjust the rheostat, record the (U, I) data table and verify',
        instructionVi: 'Vặn nguồn PSU qua các nấc 3 V, 6 V, 9 V, 12 V (nguồn thật trong phòng thí nghiệm chỉ có 4 nấc này) và/hoặc gạt con chạy biến trở, ghi các giá trị $I$ tương ứng.',
        instructionKey: 'guide.wf12.s3.instruction',
        scientificConceptVi: 'Hệ số góc của đồ thị đường thẳng đi qua gốc tọa độ chính là điện trở $R = \\frac{\\Delta U}{\\Delta I}$.',
        mathFormulaLatex: '$\\frac{U_R}{I} = 10.0\\,\\Omega$',
        requiredArchetypes: ['rheostat', 'digital-multimeter'],
        suggestedActionVi: 'Gạt con chạy biến trở và quan sát số đo',
        actionKey: 'guide.wf12.s3.action',
        validationGuard: (instances) => {
          // Vòng 13 (1e): đã vặn biến trở (rheostatAdjusted) và dòng đo được
          // khớp I = U/R_total trong 5%; thêm điều kiện ampe kế mắc NỐI
          // TIẾP (nếu song song thì fail với lý do mắc sai, không phải "lệch 5%").
          // Số đọc do wired solver ghi (không còn luật proximity 0,70 m).
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          const res = instances.find((i) => i.assetId === 'OL3D-EQP-RES-0001');
          const rhe = instances.find((i) => i.assetId === 'OL3D-EQP-RHE-0001');
          const amp = instances.find((i) => i.assetId === 'OL3D-EQP-AMP-0001');
          if (!psu || !res || !rhe || !amp) return { isPassed: false, reasonVi: 'Thiếu thiết bị trong mạch (cần PSU, điện trở mẫu, biến trở, ampe kế)', reasonKey: 'guard.wf12.s3a', reasonParams: {}, hintVi: 'Đặt đủ PSU, điện trở mẫu, biến trở và ampe kế lên bàn' };
          // Vòng 14 (1f): I đọc từ wiredCircuit đã reconcile —
          // solveResistiveCircuit đã xoá.
          const wired = psu.instanceState.wiredCircuit;
          if (wired?.isClosed !== true) return { isPassed: false, reasonVi: wired?.reasonVi ?? 'Mạch chưa kín', reasonKey: wired?.reasonKey ?? 'solver.wiring.psuOff', reasonParams: wired?.reasonParams ?? {}, hintVi: 'Bật nguồn PSU để mạch kín' };
          if (rhe.instanceState.rheostatAdjusted !== true) return { isPassed: false, reasonVi: 'Chưa vặn biến trở (vẫn đang ở giá trị mặc định 10 Ω)', reasonKey: 'guard.wf12.s3b', reasonParams: {}, hintVi: 'Gạt thanh trượt biến trở sang một giá trị khác 10 Ω', hintKey: 'guide.wf12.s3.hint' };
          const ampWiring = amp.instanceState.meterWiring;
          if (ampWiring?.topology !== 'series') return { isPassed: false, reasonVi: `Ampe kế chưa mắc nối tiếp trong mạch (đang ${meterTopologyVi(ampWiring?.topology)}) — kiểm tra lại cách nối dây`, reasonKey: 'guard.wf12.s3g', reasonParams: { p0: meterTopologyVi(ampWiring?.topology) }, hintVi: 'Nối ampe kế nối tiếp vào mạch: COM → một đầu mạch, 10A → đầu còn lại' };
          const mode = amp.instanceState.multimeterMode;
          if (mode !== 'A' && mode !== 'DCA') return { isPassed: false, reasonVi: 'Ampe kế chưa ở thang đo dòng điện (A)', reasonKey: 'guard.wf12.s3c', reasonParams: {}, hintVi: 'Bấm nút chọn thang A trên ampe kế' };
          const iMeasured = amp.instanceState.multimeterValue;
          if (typeof iMeasured !== 'number' || !Number.isFinite(iMeasured)) return { isPassed: false, reasonVi: 'Ampe kế chưa có số đọc', reasonKey: 'guard.wf12.s3d', reasonParams: {}, hintVi: 'Nối ampe kế nối tiếp vào mạch rồi đọc lại' };
          const expected = wired.currentA ?? 0;
          if (expected <= 0 || Math.abs(iMeasured - expected) / expected > 0.05) return { isPassed: false, reasonVi: `Dòng đo được I = ${formatViNumberTrimmed(iMeasured, 2)} A, lệch khỏi giá trị tính I = U/R = ${formatViNumberTrimmed(expected, 2)} A quá 5%`, reasonKey: 'guard.wf12.s3e', reasonParams: { p0: iMeasured, p1: expected }, hintVi: 'Kiểm tra lại vị trí ampe kế và mạch điện' };
          return { isPassed: true, reasonVi: `Nghiệm đúng định luật Ôm: I đo được = ${formatViNumberTrimmed(iMeasured, 2)} A, U/R toàn mạch = ${formatViNumberTrimmed(expected, 2)} A (sai lệch ≤ 5%); $U_R/I = 10,0\\,\\Omega$ (tính ra)`, reasonKey: 'guard.wf12.s3f', reasonParams: { p0: iMeasured, p1: expected } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-13: KHẢO SÁT MẠCH ĐIỆN NỐI TIẾP VÀ SONG SONG
  // =========================================================================
  'WF-13': {
    workflowId: 'WF-13',
    titleVi: 'Khảo sát đoạn mạch nối tiếp và song song hai bóng đèn',
    titleEn: 'Investigate series and parallel circuits with two lamps',
    curriculumLessonVi: 'KHTN 8 · Bài 23: Tác dụng của dòng điện | Đoạn mạch nối tiếp & song song',
    subject: 'physics',
    gradeLevel: 8,
    descriptionVi: 'So sánh cường độ dòng điện và hiệu điện thế trong 2 kiểu mắc mạch điện cơ bản: nối tiếp ($U = U_1 + U_2, I = I_1 = I_2$) và song song ($U = U_1 = U_2, I = I_1 + I_2$).',
    targetCompetenciesVi: ['Phân biệt mạch nối tiếp và song song', 'Định luật Kirchhoff 1 và 2', 'Đặc tính phân áp và phân dòng'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF13-STEP-01',
        titleVi: 'Bước 1: Lắp mạch nối tiếp 2 bóng đèn Đ1 và Đ2',
        titleEn: 'Step 1: Build the series circuit with lamps L1 and L2',
        instructionVi: 'Nối 3 dây thành mạch nối tiếp: PSU(+) → đui 1 → đui 2 → PSU(−), bật nguồn.',
        scientificConceptVi: 'Trong đoạn mạch nối tiếp chỉ có một đường dẫn dòng điện duy nhất.',
        mathFormulaLatex: '$I = I_1 = I_2, \\quad U = U_1 + U_2$',
        requiredArchetypes: ['incandescent-lamp-socket', 'optical-power-supply'],
        suggestedActionVi: 'Nối 3 dây thành mạch nối tiếp, bật nguồn',
        validationGuard: (instances) => {
          // Vòng 14 (1d): guard đọc topology dây từ solveWiredCircuit qua trạng
          // thái đã reconcile (psu.instanceState.wiredCircuit) — không đọc
          // toggle cách mắc (đã xoá) và không gọi solver 2 bóng cũ (đã xoá).
          // Người học dùng nối dây tường minh để chọn mạch nối tiếp
          // hay song song (3 dây nối tiếp, 4 dây song song).
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          const sockets = instances.filter((i) => i.assetId === 'OL3D-EQP-SOC-0001');
          if (!psu || sockets.length < 2) return { isPassed: false, reasonVi: 'Thiếu thiết bị (cần nguồn PSU và 2 đui đèn)', reasonKey: 'guard.wf13.s1a', reasonParams: {}, hintVi: 'Đặt nguồn PSU và 2 đui đèn lên bàn' };
          const wired = psu.instanceState.wiredCircuit;
          if (wired?.wiredTopology !== 'series') return { isPassed: false, reasonVi: `Mạch đang mắc ${wiredTopologyVi(wired?.wiredTopology)} — bước này cần mắc nối tiếp`, reasonKey: 'guard.wf13.s1w', reasonParams: { p0: wiredTopologyVi(wired?.wiredTopology) }, hintVi: 'Nối 3 dây thành mạch nối tiếp: PSU(+) → đui 1 → đui 2 → PSU(−)' };
          if (psu.instanceState.isPoweredOn !== true) return { isPassed: false, reasonVi: wired?.reasonVi ?? 'Nguồn PSU đang tắt', reasonKey: wired?.reasonKey ?? 'solver.wiring.psuOff', reasonParams: wired?.reasonParams ?? {}, hintVi: 'Bật nguồn PSU để mạch kín' };
          const [s1, s2] = sockets.slice(0, 2);
          if (s1.instanceState.isLampLit !== true || s2.instanceState.isLampLit !== true) return { isPassed: false, reasonVi: 'Có bóng chưa sáng (điện áp nhánh dưới ngưỡng 2,5 V)', reasonKey: 'guard.wf13.s1c', reasonParams: {}, hintVi: 'Kiểm tra các đầu dây đã cắm chặt, tăng điện áp nguồn PSU lên (3/6/9/12 V)' };
          const u1 = s1.instanceState.branchVoltageV ?? 0;
          const u2 = s2.instanceState.branchVoltageV ?? 0;
          const sum = u1 + u2;
          const uPsu = wired?.supplyVoltageV ?? (psu.instanceState.voltageSetting ?? 12);
          if (Math.abs(sum - uPsu) > 0.2) return { isPassed: false, reasonVi: `U1 + U2 = ${formatViNumberTrimmed(sum, 2)} V, lệch khỏi điện áp nguồn ${formatViNumberTrimmed(uPsu, 1)} V quá 0,2 V`, reasonKey: 'guard.wf13.s1d', reasonParams: { p0: sum, p1: uPsu }, hintVi: 'Kiểm tra lại mạch nối tiếp' };
          return { isPassed: true, reasonVi: `Mạch nối tiếp: cả 2 bóng sáng, U1 = ${formatViNumberTrimmed(u1, 2)} V, U2 = ${formatViNumberTrimmed(u2, 2)} V, U1 + U2 = ${formatViNumberTrimmed(sum, 2)} V ≈ U nguồn ${formatViNumberTrimmed(uPsu, 1)} V (tính ra; R bóng 12 Ω là giả định mô phỏng)`, reasonKey: 'guard.wf13.s1e', reasonParams: { p0: u1, p1: u2, p2: sum, p3: uPsu } };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF13-STEP-02',
        titleVi: 'Bước 2: Đo hiệu điện thế và quan sát độ sáng mạch nối tiếp',
        titleEn: 'Step 2: Measure the voltage and observe the brightness in the series circuit',
        instructionVi: 'Nối 2 dây vôn kế (COM + V) qua 2 đầu một bóng đèn, chọn thang V, đọc $U_1$ và $U_2$ (ở nguồn 6 V thì $U_1 = U_2 = 3,0$ V).',
        scientificConceptVi: 'Điện áp nguồn bị chia đôi cho 2 tải tiêu thụ có cùng điện trở.',
        mathFormulaLatex: '$U_1 = U_2 = \\frac{U}{2} = 3.0\\text{ V}$',
        requiredArchetypes: ['digital-multimeter', 'incandescent-lamp-socket'],
        suggestedActionVi: 'Nối vôn kế qua 2 đầu một bóng đèn, chọn thang V, đọc U1, U2',
        validationGuard: (instances) => {
          // Vòng 14 (1d): vôn kế phải NỐI DÂY qua đúng 2 đầu một bóng đèn
          // (meterWiring.topology === 'parallel' + parallelAcrossInstanceId
          // là một SOC); số đọc phải khớp U của đúng bóng đó ± 0,1 V. Ngoại lệ
          // proximity 0,35 m của Vòng 13 đã xoá (đui đèn đã có terminal).
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          const sockets = instances.filter((i) => i.assetId === 'OL3D-EQP-SOC-0001');
          const vol = instances.find((i) => i.assetId === 'OL3D-EQP-VOL-0001');
          if (!psu || sockets.length < 2 || !vol) return { isPassed: false, reasonVi: 'Thiếu thiết bị (cần PSU, 2 đui đèn, vôn kế)', reasonKey: 'guard.wf13.s2a', reasonParams: {}, hintVi: 'Đặt đủ PSU, 2 đui đèn và vôn kế lên bàn' };
          const wired = psu.instanceState.wiredCircuit;
          if (wired?.wiredTopology !== 'series') return { isPassed: false, reasonVi: `Mạch đang mắc ${wiredTopologyVi(wired?.wiredTopology)} — bước này đo mạch nối tiếp`, reasonKey: 'guard.wf13.s2b', reasonParams: { p0: wiredTopologyVi(wired?.wiredTopology) }, hintVi: 'Nối lại thành mạch nối tiếp: PSU(+) → đui 1 → đui 2 → PSU(−)' };
          if (psu.instanceState.isPoweredOn !== true) return { isPassed: false, reasonVi: wired?.reasonVi ?? 'Nguồn PSU đang tắt', reasonKey: wired?.reasonKey ?? 'solver.wiring.psuOff', reasonParams: wired?.reasonParams ?? {}, hintVi: 'Bật nguồn PSU để mạch kín' };
          const mode = vol.instanceState.multimeterMode;
          if (mode !== 'V' && mode !== 'DCV') return { isPassed: false, reasonVi: 'Vôn kế chưa ở thang đo điện áp (V)', reasonKey: 'guard.wf12.s2b', reasonParams: {}, hintVi: 'Bấm nút chọn thang V trên vôn kế' };
          const volWiring = vol.instanceState.meterWiring;
          if (volWiring?.topology !== 'parallel') return { isPassed: false, reasonVi: `Vôn kế chưa nối dây qua 2 đầu một bóng đèn (đang ${meterTopologyVi(volWiring?.topology)}) — cần nối 2 dây COM + V qua 2 đầu một bóng`, reasonKey: 'guard.wf13.s2g', reasonParams: { p0: meterTopologyVi(volWiring?.topology) }, hintVi: 'Nối 2 dây vôn kế qua 2 đầu một bóng đèn (COM một đầu, V đầu còn lại)' };
          const acrossId = volWiring.parallelAcrossInstanceId;
          const acrossSoc = sockets.find((s) => s.instanceId === acrossId);
          if (!acrossSoc) return { isPassed: false, reasonVi: `Vôn kế đang ${acrossId === psu.instanceId ? 'đo điện áp nguồn' : acrossId ? 'đo qua linh kiện khác' : 'chưa bắc qua linh kiện nào'} — bước này cần đo điện áp trên một bóng đèn`, reasonKey: 'guard.wf13.s2h', reasonParams: { p0: acrossId === psu.instanceId ? 'đo điện áp nguồn' : acrossId ? 'đo qua linh kiện khác' : 'chưa bắc qua linh kiện nào' }, hintVi: 'Chuyển 2 dây vôn kế sang 2 đầu một bóng đèn' };
          const v = vol.instanceState.multimeterValue;
          if (typeof v !== 'number' || !Number.isFinite(v)) return { isPassed: false, reasonVi: 'Vôn kế chưa có số đọc', reasonKey: 'guard.wf12.s2d', reasonParams: {}, hintVi: 'Kiểm tra dây vôn kế đã cắm đúng 2 đầu bóng đèn chưa' };
          const uBranch = acrossSoc.instanceState.branchVoltageV;
          if (typeof uBranch !== 'number' || Math.abs(v - uBranch) > 0.1) return { isPassed: false, reasonVi: `Vôn kế đọc ${formatViNumberTrimmed(v, 2)} V, không khớp điện áp bóng đèn đã nối (U = ${formatViNumberTrimmed(uBranch ?? 0, 2)} V)`, reasonKey: 'guard.wf13.s2c', reasonParams: { p0: v, p1: uBranch ?? 0 }, hintVi: 'Vôn kế cần bắc qua đúng 2 đầu bóng đèn đang đo' };
          const u1 = sockets[0].instanceState.branchVoltageV ?? 0;
          const u2 = sockets[1].instanceState.branchVoltageV ?? 0;
          return { isPassed: true, reasonVi: `Vôn kế đọc ${formatViNumberTrimmed(v, 2)} V khớp điện áp một nhánh (U1 = ${formatViNumberTrimmed(u1, 2)} V, U2 = ${formatViNumberTrimmed(u2, 2)} V — đo được; giá trị tính từ solver)`, reasonKey: 'guard.wf13.s2d', reasonParams: { p0: v, p1: u1, p2: u2 } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF13-STEP-03',
        titleVi: 'Bước 3: Chuyển sang mạch song song và so sánh',
        titleEn: 'Step 3: Switch to the parallel circuit and compare',
        instructionVi: 'Tháo dây nối tiếp, nối lại thành song song: mỗi đui một nhánh riêng từ PSU(+) về PSU(−) (4 dây), quan sát hai đèn sáng rực rỡ và đo dòng rẽ nhánh.',
        scientificConceptVi: 'Trong mạch song song, điện áp hai đầu mỗi nhánh bằng điện áp nguồn, dòng điện chia nhánh theo định luật nút.',
        mathFormulaLatex: '$U_1 = U_2 = U = 6.0\\text{ V}, \\quad I = I_1 + I_2$',
        requiredArchetypes: ['incandescent-lamp-socket', 'optical-power-supply'],
        suggestedActionVi: 'Nối lại thành mạch song song (4 dây)',
        validationGuard: (instances) => {
          // Vòng 14 (1d): topology dây 'parallel' từ wiredCircuit; U1 = U2 =
          // U_nguồn ± 0,2 V; I tổng = I1 + I2 theo dòng nhánh đã reconcile
          // (kiểm s3c cũ đã bỏ — giờ là hệ quả hiển nhiên, không kiểm riêng).
          // (s3e) Tuỳ chọn: chỉ kiểm khi ampe kế đang nối tiếp trong một
          // nhánh (hoặc ở đường chính) và có số đo dòng — số đọc phải khớp
          // I một nhánh hoặc I tổng (± 5%).
          const psu = instances.find((i) => i.assetId === 'OL3D-EQP-PSU-0001');
          const sockets = instances.filter((i) => i.assetId === 'OL3D-EQP-SOC-0001');
          if (!psu || sockets.length < 2) return { isPassed: false, reasonVi: 'Thiếu thiết bị (cần nguồn PSU và 2 đui đèn)', reasonKey: 'guard.wf13.s1a', reasonParams: {}, hintVi: 'Đặt nguồn PSU và 2 đui đèn lên bàn' };
          const wired = psu.instanceState.wiredCircuit;
          if (wired?.wiredTopology !== 'parallel') return { isPassed: false, reasonVi: `Mạch đang mắc ${wiredTopologyVi(wired?.wiredTopology)} — bước này cần mắc song song`, reasonKey: 'guard.wf13.s3w', reasonParams: { p0: wiredTopologyVi(wired?.wiredTopology) }, hintVi: 'Nối lại thành mạch song song: mỗi đui một nhánh riêng từ PSU(+) về PSU(−) (4 dây)' };
          if (psu.instanceState.isPoweredOn !== true) return { isPassed: false, reasonVi: wired?.reasonVi ?? 'Nguồn PSU đang tắt', reasonKey: wired?.reasonKey ?? 'solver.wiring.psuOff', reasonParams: wired?.reasonParams ?? {}, hintVi: 'Bật nguồn PSU để mạch kín' };
          const [s1, s2] = sockets.slice(0, 2);
          if (s1.instanceState.isLampLit !== true || s2.instanceState.isLampLit !== true) return { isPassed: false, reasonVi: 'Có bóng chưa sáng (điện áp nhánh dưới ngưỡng 2,5 V)', reasonKey: 'guard.wf13.s1c', reasonParams: {}, hintVi: 'Kiểm tra các đầu dây đã cắm chặt, tăng điện áp nguồn PSU lên (3/6/9/12 V)' };
          const u1 = s1.instanceState.branchVoltageV ?? 0;
          const u2 = s2.instanceState.branchVoltageV ?? 0;
          const uPsu = wired?.supplyVoltageV ?? (psu.instanceState.voltageSetting ?? 12);
          if (Math.abs(u1 - uPsu) > 0.2 || Math.abs(u2 - uPsu) > 0.2) return { isPassed: false, reasonVi: `U1 = ${formatViNumberTrimmed(u1, 2)} V, U2 = ${formatViNumberTrimmed(u2, 2)} V, chưa bằng điện áp nguồn ${formatViNumberTrimmed(uPsu, 1)} V`, reasonKey: 'guard.wf13.s3b', reasonParams: { p0: u1, p1: u2, p2: uPsu }, hintVi: 'Mỗi bóng phải bắc trực tiếp qua 2 cực nguồn' };
          const i1 = s1.instanceState.branchCurrentA ?? 0;
          const i2 = s2.instanceState.branchCurrentA ?? 0;
          const iTotal = i1 + i2;
          const amp = instances.find((i) => i.assetId === 'OL3D-EQP-AMP-0001');
          if (amp) {
            const ampMode = amp.instanceState.multimeterMode;
            const ampWiring = amp.instanceState.meterWiring;
            const ampVal = amp.instanceState.multimeterValue;
            if (
              (ampMode === 'A' || ampMode === 'DCA') &&
              ampWiring?.topology === 'series' &&
              typeof ampVal === 'number' && Number.isFinite(ampVal)
            ) {
              const matches = [i1, i2, iTotal].some(
                (expected) => Math.abs(ampVal - expected) <= 0.05 * Math.max(expected, 0.01),
              );
              if (!matches) return { isPassed: false, reasonVi: `Ampe kế đọc ${formatViNumberTrimmed(ampVal, 2)} A, không khớp dòng nhánh (I1 = ${formatViNumberTrimmed(i1, 2)} A, I2 = ${formatViNumberTrimmed(i2, 2)} A) hay dòng tổng ${formatViNumberTrimmed(iTotal, 2)} A`, reasonKey: 'guard.wf13.s3e', reasonParams: { p0: ampVal, p1: i1, p2: i2, p3: iTotal }, hintVi: 'Kiểm tra ampe kế đang nối tiếp đúng trong một nhánh' };
            }
          }
          return { isPassed: true, reasonVi: `Mạch song song: cả 2 đèn sáng, U1 = U2 = ${formatViNumberTrimmed(uPsu, 1)} V, I = I1 + I2 = ${formatViNumberTrimmed(iTotal, 2)} A (tính ra; R bóng 12 Ω là giả định mô phỏng)`, reasonKey: 'guard.wf13.s3d', reasonParams: { p0: uPsu, p1: iTotal } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-14: THÍ NGHIỆM THOÁT HƠI NƯỚC VÀ QUANG HỢP Ở LÁ CÂY
  // =========================================================================
  'WF-14': {
    workflowId: 'WF-14',
    titleVi: 'Thí nghiệm chứng minh sự thoát hơi nước qua khí khổng ở lá cây',
    titleEn: 'Experiment demonstrating water vapour loss through leaf stomata',
    curriculumLessonVi: 'KHTN 7 · Bài 23: Trao đổi nước và chất dinh dưỡng ở thực vật',
    subject: 'biology',
    gradeLevel: 7,
    descriptionVi: 'Sử dụng hai cành cây cắm trong bình tam giác chứa nước có lớp dầu chống bốc hơi: một cành có lá và một cành đã vặt hết lá để so sánh độ hạ mực nước.',
    targetCompetenciesVi: ['Thiết lập đối chứng sinh học', 'Đo lường sự thoát hơi nước', 'Vai trò của khí khổng'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF14-STEP-01',
        titleVi: 'Bước 1: Chuẩn bị 2 bình tam giác có chứa nước và lớp dầu nổi',
        titleEn: 'Step 1: Prepare 2 Erlenmeyer flasks with water and a floating oil layer',
        instructionVi: 'Đổ 100 ml nước vào 2 bình tam giác, nhỏ vài giọt dầu ăn tạo màng ngăn nước bay hơi tự do từ mặt thoáng.',
        scientificConceptVi: 'Lớp màng dầu ngăn sự bay hơi tự nhiên, đảm bảo lượng nước mất đi chỉ do cây hút.',
        mathFormulaLatex: '$\\Delta V_{\\text{boc hoi}} \\approx 0\\text{ ml}$',
        requiredArchetypes: ['erlenmeyer-flask'],
        suggestedActionVi: 'Rót nước và nhỏ dầu vào 2 bình tam giác',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): cần đúng 2 bình FLK-0001, mỗi bình ~100 ml (khoảng 95–110 ml:
          // ban đầu 125 ml, rót ra 1 lần 20 ml = 105 ml). Lớp dầu không có trong code nên
          // không kiểm tra dầu — đề ghi "giả định đã có màng dầu".
          const flasks = instances.filter((i) => i.assetId === 'OL3D-EQP-FLK-0001');
          if (flasks.length < 2) return { isPassed: false, reasonVi: `Mới có ${flasks.length} bình tam giác, cần 2 bình (thực nghiệm + đối chứng)`, reasonKey: 'guard.wf14.s1a', reasonParams: { p0: flasks.length }, hintVi: 'Đặt thêm một bình tam giác thứ hai để làm đối chứng' };
          for (const [idx, f] of flasks.slice(0, 2).entries()) {
            const v = f.instanceState.baseLiquidLevelMl;
            if (typeof v !== 'number' || !Number.isFinite(v)) return { isPassed: false, reasonVi: `Chưa đọc được mực nước bình ${idx + 1}`, reasonKey: 'guard.wf14.s1b', reasonParams: { p0: idx + 1 }, hintVi: 'Đặt bình lên bàn rồi đọc lại' };
            if (v < 95 || v > 110) return { isPassed: false, reasonVi: `Bình ${idx + 1} đang có ${formatViNumberTrimmed(v, 1)} ml nước, chưa phải khoảng 100 ml`, reasonKey: 'guard.wf14.s1c', reasonParams: { p0: idx + 1, p1: v }, hintVi: 'Rót bớt/thêm nước tới khoảng 100 ml mỗi bình' };
          }
          const v1 = flasks[0].instanceState.baseLiquidLevelMl as number;
          const v2 = flasks[1].instanceState.baseLiquidLevelMl as number;
          return { isPassed: true, reasonVi: `Đã chuẩn bị 2 bình tam giác: ${formatViNumberTrimmed(v1, 1)} ml và ${formatViNumberTrimmed(v2, 1)} ml nước (đo được; lớp dầu giả định đã có)`, reasonKey: 'guard.wf14.s1d', reasonParams: { p0: v1, p1: v2 } };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF14-STEP-02',
        titleVi: 'Bước 2: Cắm cành có lá vào bình A và cành tỉa hết lá vào bình B',
        titleEn: 'Step 2: Insert the leafy twig into flask A and the leafless twig into flask B',
        instructionVi: 'Cắm cành tươi nguyên vẹn lá vào bình A (thực nghiệm) và cành đã ngắt sạch lá vào bình B (đối chứng).',
        scientificConceptVi: 'Thiết kế thí nghiệm đối chứng đơn biến để cô lập yếu tố thoát hơi nước qua bề mặt lá.',
        mathFormulaLatex: '$A: \\text{Co la} \\quad \\text{vs} \\quad B: \\text{Khong la}$',
        requiredArchetypes: ['erlenmeyer-flask', 'plant-twig-leafy', 'plant-twig-bare'],
        suggestedActionVi: 'Cắm 2 cành cây vào 2 bình',
        validationGuard: (instances) => {
          // C-18/C-19 (Vòng 4): cành có lá cắm trong 1 bình, cành không lá cắm trong
          // bình còn lại (mỗi cành một bình, qua slot 'inside-vessel').
          const flasks = instances.filter((i) => i.assetId === 'OL3D-EQP-FLK-0001');
          if (flasks.length < 2) return { isPassed: false, reasonVi: 'Cần 2 bình tam giác (làm xong bước 1 trước)', reasonKey: 'guard.wf14.s2a', reasonParams: {}, hintVi: 'Chuẩn bị 2 bình tam giác ~100 ml nước mỗi bình' };
          const leafy = instances.find((i) => i.assetId === 'OL3D-EQP-TWG-0001');
          const bare = instances.find((i) => i.assetId === 'OL3D-EQP-TWG-0002');
          if (!leafy || !bare) return { isPassed: false, reasonVi: 'Thiếu cành cây (cần cả cành có lá và cành không lá)', reasonKey: 'guard.wf14.s2b', reasonParams: {}, hintVi: 'Đặt cành có lá và cành không lá lên bàn' };
          const leafyOk = leafy.instanceState.attachmentSlot === 'inside-vessel' && flasks.some((f) => f.instanceId === leafy.instanceState.attachedToInstanceId);
          const bareOk = bare.instanceState.attachmentSlot === 'inside-vessel' && flasks.some((f) => f.instanceId === bare.instanceState.attachedToInstanceId);
          if (!leafyOk) return { isPassed: false, reasonVi: 'Cành có lá chưa cắm vào bình tam giác nào', reasonKey: 'guard.wf14.s2c', reasonParams: {}, hintVi: 'Kéo cành có lá thả vào trong một bình tam giác' };
          if (!bareOk) return { isPassed: false, reasonVi: 'Cành không lá chưa cắm vào bình tam giác nào', reasonKey: 'guard.wf14.s2d', reasonParams: {}, hintVi: 'Kéo cành không lá thả vào bình tam giác còn lại' };
          if (leafy.instanceState.attachedToInstanceId === bare.instanceState.attachedToInstanceId) return { isPassed: false, reasonVi: 'Cả 2 cành đang cắm chung một bình — cần mỗi cành một bình', reasonKey: 'guard.wf14.s2e', reasonParams: {}, hintVi: 'Cắm cành không lá sang bình tam giác còn lại' };
          return { isPassed: true, reasonVi: 'Đã cắm cành có lá vào bình thực nghiệm và cành không lá vào bình đối chứng (đo được qua vị trí gắn)', reasonKey: 'guard.wf14.s2f', reasonParams: {} };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF14-STEP-03',
        titleVi: 'Bước 3: Chiếu sáng và đo độ tụt mực nước trong 2 bình',
        titleEn: 'Step 3: Illuminate and measure the water-level drop in the 2 flasks',
        instructionVi: 'Bật đèn quang học chiếu sáng 2 bình trong 30 phút mô phỏng (30 giây thật: 1 giây thật = 1 phút mô phỏng), quan sát mực nước ở bình A tụt rõ rệt do khí khổng mở thoát hơi nước. Đo độ tụt bằng ml (bình đo theo ml, không có thang mm).',
        scientificConceptVi: 'Thoát hơi nước tạo động lực hút từ ngọn kéo cột nước đi lên từ rễ qua mạch gỗ.',
        mathFormulaLatex: '$\\Delta V_A \\geq 10\\text{ ml} > 5 \\times \\Delta V_B$',
        requiredArchetypes: ['erlenmeyer-flask', 'plant-twig-leafy', 'plant-twig-bare'],
        suggestedActionVi: 'Bật đèn chiếu sáng và quan sát mực nước tụt',
        validationGuard: (instances) => {
          // C-18/C-19 (Vòng 4): bình A (có lá) tụt ≥ 10 ml và tụt gấp > 5 lần bình B
          // (không lá). Mốc ban đầu initialLiquidLevelMl được ghi lúc cắm cành vào bình.
          // Tốc độ thoát hơi là mô phỏng rút gọn thời gian (có lá 0,4 ml/phút mô phỏng,
          // không lá 0,02 ml/phút mô phỏng), không phải tốc độ thật ngoài đời.
          const flasks = instances.filter((i) => i.assetId === 'OL3D-EQP-FLK-0001');
          const leafy = instances.find((i) => i.assetId === 'OL3D-EQP-TWG-0001');
          const bare = instances.find((i) => i.assetId === 'OL3D-EQP-TWG-0002');
          if (flasks.length < 2 || !leafy || !bare) return { isPassed: false, reasonVi: 'Chưa đủ 2 bình và 2 cành cây (làm xong bước 2 trước)', reasonKey: 'guard.wf14.s3a', reasonParams: {}, hintVi: 'Cắm cành có lá và cành không lá vào 2 bình tam giác' };
          const flaskA = flasks.find((f) => f.instanceId === leafy.instanceState.attachedToInstanceId);
          const flaskB = flasks.find((f) => f.instanceId === bare.instanceState.attachedToInstanceId);
          if (!flaskA || !flaskB) return { isPassed: false, reasonVi: 'Cành cây chưa cắm vào bình (làm xong bước 2 trước)', reasonKey: 'guard.wf14.s3b', reasonParams: {}, hintVi: 'Kéo cành có lá và cành không lá thả vào 2 bình tam giác' };
          const initA = flaskA.instanceState.initialLiquidLevelMl;
          const initB = flaskB.instanceState.initialLiquidLevelMl;
          if (typeof initA !== 'number' || typeof initB !== 'number') return { isPassed: false, reasonVi: 'Chưa ghi được mực nước ban đầu (cắm lại cành vào bình để ghi mốc)', reasonKey: 'guard.wf14.s3c', reasonParams: {}, hintVi: 'Lấy cành ra rồi cắm lại vào bình để hệ thống ghi mốc mực nước' };
          const nowA = flaskA.instanceState.baseLiquidLevelMl;
          const nowB = flaskB.instanceState.baseLiquidLevelMl;
          if (typeof nowA !== 'number' || typeof nowB !== 'number') return { isPassed: false, reasonVi: 'Chưa đọc được mực nước hiện tại', reasonKey: 'guard.wf14.s3d', reasonParams: {}, hintVi: 'Đặt bình lên bàn rồi đọc lại' };
          const dropA = initA - nowA;
          const dropB = initB - nowB;
          if (dropA < 10) return { isPassed: false, reasonVi: `Bình có lá mới tụt ${formatViNumberTrimmed(dropA, 1)} ml, chưa đủ 10 ml`, reasonKey: 'guard.wf14.s3e', reasonParams: { p0: dropA }, hintVi: 'Bật đèn quang học chiếu sáng 2 bình thêm một lúc (30 giây thật = 30 phút mô phỏng)' };
          if (dropA <= 5 * dropB) return { isPassed: false, reasonVi: `Bình có lá tụt ${formatViNumberTrimmed(dropA, 1)} ml nhưng bình đối chứng cũng tụt ${formatViNumberTrimmed(dropB, 1)} ml (chưa gấp 5 lần)`, reasonKey: 'guard.wf14.s3f', reasonParams: { p0: dropA, p1: dropB }, hintVi: 'Kiểm tra lại: bình đối chứng phải là cành không lá' };
          if (dropB <= 0) return { isPassed: true, reasonVi: `Bình có lá tụt ${formatViNumberTrimmed(dropA, 1)} ml, gấp nhiều lần bình đối chứng (${formatViNumberTrimmed(dropB, 1)} ml) — đo được; tốc độ là mô phỏng rút gọn thời gian (0,4 ml/phút mô phỏng có lá, 0,02 ml/phút không lá)`, reasonKey: 'guard.wf14.s3gMany', reasonParams: { p0: dropA, p1: dropB } };
          return { isPassed: true, reasonVi: `Bình có lá tụt ${formatViNumberTrimmed(dropA, 1)} ml, gấp ${formatViNumberTrimmed(dropA / dropB, 1)} lần bình đối chứng (${formatViNumberTrimmed(dropB, 1)} ml) — đo được; tốc độ là mô phỏng rút gọn thời gian (0,4 ml/phút mô phỏng có lá, 0,02 ml/phút không lá)`, reasonKey: 'guard.wf14.s3g', reasonParams: { p0: dropA, p1: dropA / dropB, p2: dropB } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-15: ĐO ĐỘ PH CỦA CÁC DUNG DỊCH BẰNG GIẤY CHỈ THỊ MÀU VÀ PH KẾ
  // =========================================================================
  'WF-15': {
    workflowId: 'WF-15',
    titleVi: 'Đo độ pH của các dung dịch bằng giấy chỉ thị màu và pH kế điện tử',
    titleEn: 'Measure the pH of solutions with indicator paper and an electronic pH meter',
    curriculumLessonVi: 'KHTN 8 · Bài 10: Thang pH và chỉ thị axit - bazơ',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Xác định môi trường axit, bazơ và trung tính của 3 mẫu dung dịch (axit axetic CH₃COOH 0,1 M, nước cất, kiềm NaOH) bằng giấy chỉ thị pH vạn năng và bút đo pH.',
    targetCompetenciesVi: ['Kỹ thuật chấm giọt dung dịch', 'So sánh bảng màu chuẩn pH', 'Đánh giá tính axit - bazơ'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF15-STEP-01',
        titleVi: 'Bước 1: Chuẩn bị 3 ống nghiệm chứa 3 mẫu dung dịch',
        titleEn: 'Step 1: Prepare 3 test tubes with 3 solution samples',
        instructionVi: 'Đặt 3 ống nghiệm lên bàn, chọn mẫu cho từng ống bằng nút chọn mẫu trong bảng điều khiển của ống: 1 ống Axit CH₃COOH 0,1 M (pH 2,90), 1 ống Nước cất (pH 7,00), 1 ống Kiềm NaOH (pH 11,50).',
        scientificConceptVi: 'Thang đo pH định lượng nồng độ ion $H^+$ trong dung dịch: $\\text{pH} = -\\log[H^+]$.',
        mathFormulaLatex: '$\\text{pH} = -\\log_{10}[H^+]$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Đặt 3 ống nghiệm, chọn mẫu axit / nước cất / kiềm cho từng ống',
        validationGuard: (instances) => {
          // C-18/C-19 (Vòng 4): 3 ống TUB, mỗi ống đã chọn 1 mẫu (samplePh):
          // 1 ống pH < 7 (axit), 1 ống ≈ 7,00 ± 0,05 (trung tính), 1 ống > 7 (kiềm).
          // pH mẫu là giá trị chọn bằng nút preset trong inspector (ghi rõ là chọn
          // mẫu, chưa phải đo mẫu thật) — đo thật ở bước 3 bằng máy đo pH.
          const tubes = instances.filter((i) => i.assetId === 'OL3D-EQP-TUB-0001');
          if (tubes.length < 3) return { isPassed: false, reasonVi: `Mới có ${tubes.length} ống nghiệm, cần 3 ống (axit / nước cất / kiềm)`, reasonKey: 'guard.wf15.s1a', reasonParams: { p0: tubes.length }, hintVi: 'Đặt thêm ống nghiệm lên bàn cho đủ 3 ống' };
          const phs = tubes.map((t) => t.instanceState.samplePh);
          const unchosen = phs.filter((p) => typeof p !== 'number').length;
          if (unchosen > 0) return { isPassed: false, reasonVi: `Còn ${unchosen} ống chưa chọn mẫu`, reasonKey: 'guard.wf15.s1b', reasonParams: { p0: unchosen }, hintVi: 'Bấm vào từng ống nghiệm rồi bấm nút chọn mẫu (Axit CH₃COOH / Nước cất / Kiềm NaOH)' };
          const nums = phs as number[];
          const hasAcid = nums.some((p) => p < 7);
          const hasNeutral = nums.some((p) => Math.abs(p - 7.0) <= 0.05);
          const hasBase = nums.some((p) => p > 7);
          if (!hasAcid || !hasNeutral || !hasBase) return { isPassed: false, reasonVi: `3 ống đang có pH: ${nums.map((p) => p.toFixed(2)).join(', ')} — cần đủ 1 axit (pH < 7), 1 trung tính (pH ≈ 7,00), 1 kiềm (pH > 7)`, reasonKey: 'guard.wf15.s1c', reasonParams: { p0: nums.map((p) => p.toFixed(2)).join(', ') }, hintVi: 'Chọn lại mẫu cho các ống: 1 ống Axit CH₃COOH, 1 ống Nước cất, 1 ống Kiềm NaOH' };
          return { isPassed: true, reasonVi: `Đã chuẩn bị 3 mẫu: pH ${nums.map((p) => p.toFixed(2)).join(', ')} (axit / trung tính / kiềm — chọn mẫu bằng nút preset trong inspector)`, reasonKey: 'guard.wf15.s1d', reasonParams: { p0: nums.map((p) => p.toFixed(2)).join(', ') } };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF15-STEP-02',
        titleVi: 'Bước 2: Nhúng giấy chỉ thị pH vào ống mẫu và đọc màu',
        titleEn: 'Step 2: Dip the pH indicator paper into the sample tube and read the colour',
        instructionVi: 'Kéo giấy chỉ thị pH thả vào trong một ống nghiệm đã chọn mẫu; màu giấy đổi theo pH của mẫu (đỏ → vàng → lục → lam → tím).',
        scientificConceptVi: 'Chất chỉ thị chuyển dịch cân bằng ion tạo hợp chất có cấu trúc màu đặc trưng theo độ pH.',
        mathFormulaLatex: '$HIn \\rightleftharpoons H^+ + In^-$',
        requiredArchetypes: ['ph-indicator-strip', 'test-tube'],
        suggestedActionVi: 'Nhúng giấy chỉ thị vào ống mẫu',
        validationGuard: (instances) => {
          // C-18/C-19 (Vòng 4): giấy LIT gắn trong ống mẫu (inside-vessel), ống đã
          // chọn mẫu (samplePh); màu giấy do reconcile tính từ
          // ChemicalSolutionSolver.getUniversalIndicatorHex(pH mẫu).
          const lit = instances.find((i) => i.assetId === 'OL3D-EQP-LIT-0001');
          if (!lit) return { isPassed: false, reasonVi: 'Chưa đặt giấy chỉ thị pH lên bàn', reasonKey: 'guard.wf15.s2a', reasonParams: {}, hintVi: 'Đặt giấy chỉ thị pH lên bàn' };
          if (lit.instanceState.attachmentSlot !== 'inside-vessel' || !lit.instanceState.attachedToInstanceId) return { isPassed: false, reasonVi: 'Giấy chỉ thị chưa nhúng vào ống mẫu nào', reasonKey: 'guard.wf15.s2b', reasonParams: {}, hintVi: 'Kéo giấy chỉ thị thả vào trong một ống nghiệm đã chọn mẫu' };
          const tube = instances.find((i) => i.instanceId === lit.instanceState.attachedToInstanceId);
          if (!tube || tube.assetId !== 'OL3D-EQP-TUB-0001') return { isPassed: false, reasonVi: 'Giấy chỉ thị không nằm trong ống nghiệm mẫu', reasonKey: 'guard.wf15.s2c', reasonParams: {}, hintVi: 'Kéo giấy chỉ thị thả vào trong một ống nghiệm đã chọn mẫu' };
          const ph = tube.instanceState.samplePh;
          if (typeof ph !== 'number') return { isPassed: false, reasonVi: 'Ống mẫu này chưa chọn mẫu dung dịch', reasonKey: 'guard.wf15.s2d', reasonParams: {}, hintVi: 'Bấm vào ống nghiệm rồi bấm nút chọn mẫu trước' };
          const color = lit.instanceState.indicatorColorHex;
          if (typeof color !== 'string' || !color) return { isPassed: false, reasonVi: 'Giấy chỉ thị đã nhúng nhưng màu chưa được tính', reasonKey: 'guard.wf15.s2e', reasonParams: {}, hintVi: 'Chờ hệ thống tính màu giấy theo pH mẫu rồi kiểm tra lại' };
          const kind = ph < 7 ? 'axit' : ph > 7 ? 'kiềm' : 'trung tính';
          return { isPassed: true, reasonVi: `Giấy chỉ thị đã nhúng vào mẫu ${kind} (pH = ${formatViNumberTrimmed(ph, 2)}), màu giấy ${color} (tính từ ChemicalSolutionSolver theo pH mẫu)`, reasonKey: 'guard.wf15.s2f', reasonParams: { p0: kind, p1: ph, p2: color } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF15-STEP-03',
        titleVi: 'Bước 3: So sánh thang màu chuẩn và xác định giá trị pH',
        titleEn: 'Step 3: Compare with the standard colour scale and determine the pH value',
        instructionVi: 'Đối chiếu màu sắc của giấy pH với dải màu chuẩn: Đỏ cam (Axit pH 2,90), Xanh thẫm (Bazơ pH ~ 11), Vàng lục (Nước cất pH = 7).',
        scientificConceptVi: 'Phân loại dung dịch theo thang đo: $\\text{pH} < 7$ (axit), $\\text{pH} = 7$ (trung tính), $\\text{pH} > 7$ (bazơ).',
        mathFormulaLatex: '$\\text{pH}_{\\text{axit}} = 2,90, \\quad \\text{pH}_{\\text{nuoc}} = 7.0, \\quad \\text{pH}_{\\text{bazo}} = 11.5$',
        requiredArchetypes: ['digital-multimeter'],
        suggestedActionVi: 'So sánh màu với bảng màu chuẩn',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): máy đo pH PHM-0001 (Vòng 3) dùng thân máy digital-multimeter
          // (theo đúng manifest của module HTML PHM: "proceduralArchetype": "digital-multimeter").
          // Guard chỉ kiểm tra "đã chọn đúng mẫu đo bằng nút preset trong module" — CHƯA phải
          // nhúng đầu dò vào mẫu thật, ghi rõ trong reason.
          const phm = instances.find((i) => i.assetId === 'OL3D-EQP-PHM-0001');
          if (!phm) return { isPassed: false, reasonVi: 'Chưa đặt máy đo pH lên bàn', reasonKey: 'guard.wf15.s3a', reasonParams: {}, hintVi: 'Đặt máy đo pH hiện số PHM-0001 lên bàn' };
          const mode = phm.instanceState.multimeterMode as unknown as string;
          if (mode !== 'pH') return { isPassed: false, reasonVi: 'Máy đo pH chưa ở chế độ đo pH', reasonKey: 'guard.wf15.s3b', reasonParams: {}, hintVi: 'Bấm nút chọn mẫu đo trong module máy đo pH (Axit / Nước cất / Kiềm)' };
          const v = phm.instanceState.multimeterValue;
          if (typeof v !== 'number' || !Number.isFinite(v)) return { isPassed: false, reasonVi: 'Máy đo pH chưa có số đọc', reasonKey: 'guard.wf15.s3c', reasonParams: {}, hintVi: 'Bấm nút chọn mẫu đo trong module máy đo pH' };
          const presets = [2.9, 7.0, 11.5];
          const match = presets.find((p) => Math.abs(v - p) <= 0.05);
          if (match === undefined) return { isPassed: false, reasonVi: `Số đọc pH = ${formatViNumberTrimmed(v, 2)} không khớp mẫu nào (Axit 2,90 / Nước cất 7,00 / Kiềm 11,50)`, reasonKey: 'guard.wf15.s3d', reasonParams: { p0: v }, hintVi: 'Bấm nút chọn mẫu đo trong module máy đo pH' };
          const label = match === 2.9 ? 'Axit CH₃COOH' : match === 7.0 ? 'Nước cất (trung tính)' : 'Dung dịch Kiềm';
          return { isPassed: true, reasonVi: `Đã chọn mẫu đo: ${label} — pH = ${formatViNumberTrimmed(v, 2)} (CHỌN BẰNG NÚT PRESET trong module máy đo pH, chưa phải nhúng đầu dò vào mẫu thật; muốn đo thật cần thêm cơ chế nhúng đầu dò vào ống mẫu)`, reasonKey: 'guard.wf15.s3e', reasonParams: { p0: label, p1: v } };
        },
      },
    ],
  },
};
