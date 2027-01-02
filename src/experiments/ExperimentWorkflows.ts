/**
 * OPENLAB 3D — MASTER EXPERIMENT WORKFLOWS DEFINITIONS (WF-01 .. WF-43)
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

// Vòng 68 (§2.3): hướng 8 phương tiếng Việt cho lý do guard WF-01 b.2
// (reasonParams.p1 — khung câu dịch qua reasonKey; chuỗi hướng là giới
// hạn i18n đã biết, như meterTopologyVi). Góc theo tọa độ bàn/góc nhìn
// mặc định (camera ở +Z nhìn về −Z): 0° = phía trước (+Z, gần học sinh),
// 90° = bên phải (+X). Caveat: hướng không quay theo camera khi học
// sinh xoay khung nhìn (V56) — ghi trong doc vòng 68.
export function compass8Vi(dx: number, dz: number): string {
  const deg = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
  const names = [
    'phía trước',
    'phía trước bên phải',
    'bên phải',
    'phía sau bên phải',
    'phía sau',
    'phía sau bên trái',
    'bên trái',
    'phía trước bên trái',
  ];
  return names[Math.round(deg / 45) % 8];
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
// Vòng 71 (§2.6): vị ngữ "đủ 3 ống mẫu pH" dùng chung cho WF-15 s1 và
// s3 (s3 kiểm tra lại bước 1 — điều kiện (2) của Q2 KÝ (b) Phiên 20):
// ≥ 3 ống TUB-0001, mọi ống đã chọn mẫu (samplePh là số), có axit
// (pH < 7) + trung tính (|pH − 7,00| ≤ 0,05) + kiềm (pH > 7). Trích
// nguyên văn vị ngữ s1 cũ — s1 giữ nguyên hành vi + key s1a–s1d.
function hasThreePhSamples(instances: SceneInstance[]): boolean {
  const tubes = instances.filter((i) => i.assetId === 'OL3D-EQP-TUB-0001');
  if (tubes.length < 3) return false;
  const phs = tubes.map((t) => t.instanceState.samplePh);
  if (phs.some((ph) => typeof ph !== 'number')) return false;
  const nums = phs as number[];
  return (
    nums.some((ph) => ph < 7) &&
    nums.some((ph) => Math.abs(ph - 7.0) <= 0.05) &&
    nums.some((ph) => ph > 7)
  );
}

/** phReady một nguồn (profile PHM-0001): điện cực đã nhúng ngập mẫu
 *  VÀ đã hiệu chuẩn điểm chuẩn mới được coi là sẵn sàng đo pH.
 *  Guard WF-15 (KHTN 8 Bài 9) và WF-34 (KHTN 9 Bài 27) cùng đọc. */
export function phMeterReady(instances: SceneInstance[]): {
  phm: SceneInstance | undefined; immersed: boolean; calibrated: boolean; ready: boolean;
} {
  const phm = instances.find((i) => i.assetId === 'OL3D-EQP-PHM-0001'
    && i.instanceState.attachmentSlot !== 'shelf');
  const immersed = phm?.instanceState.phElectrodeImmersed === true;
  const calibrated = phm?.instanceState.phCalibrated === true;
  return { phm, immersed, calibrated, ready: immersed && calibrated };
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
// Vòng 62 (D-4): predicate stack đun WF-11 (module nhỏ — xem wf11HeatingStack.ts).
import { checkWf11HeatingStack } from './wf11HeatingStack';
// Vòng 71 (§2.1): helper guard dùng chung (dock cốc–cân nguyên văn V68
// §2.3, khối lượng tịnh, vật trên bàn) — module thuần, App cũng import
// cho TARE stamp mà không kéo dataset vào chunk chính.
import {
  findBeakerDockedOnPan,
  findOnBench,
  netPanMassG,
} from './guardHelpers';
// Vòng 73 (D-4): phán quyết làn photogate gọi live từ guard WF-04 bước 1
// (resolver + heldInstanceId đi qua tham số topology — chốt bước 0).
import { benchFreeLanes } from '../three-runtime/gauzeSnap';
// Vòng 76 (B1): hằng khấc/thả của V75 (module thuần) — một nguồn s duy nhất.
import { mechanicalEnergyFromPhotogate, workPowerFromPhotogate } from '../domain/mechanicalEnergy';
import { prismRay, prismDispersion, prismMinDeviationDeg } from '../domain/prismOptics';
import { magnifierFromObjectDistance } from '../domain/magnifierOptics';
import { evaluateLabIntro } from '../domain/labIntroCore';
import { inductionFromMagnetSpeedCmS } from '../domain/inductionCore';
import {
  PHOTOGATE_NOTCH_A_X_M,
  PHOTOGATE_NOTCH_B_X_M,
  PHOTOGATE_RELEASE_X_M,
} from '../three-runtime/photogateRun';

/**
 * Vòng 76 (B1, hợp đồng I-4/I-5) — Hàm thuần đo khoảng cách cổng quang:
 * chiếu vị trí cổng lên trục máng (trục X cục bộ, đầu cao −X, đầu thấp
 * +X) từ transform của máng (vị trí + yaw rotationRad[1]) nên dùng được
 * cả khi máng yaw trên bàn. s = x_B − x_A (có dấu); thứ tự đúng khi
 * s > 0 (cổng A ở đầu cao, cổng B ở đầu thấp). Khấc cố định của V75:
 * A −0,20 m, B +0,30 m → s danh nghĩa 0,50 m.
 */
export function photogateLocalXM(instance: SceneInstance, track: SceneInstance): number {
  const yaw = track.transform.rotationRad?.[1] ?? 0;
  const ax = Math.cos(yaw);
  const az = -Math.sin(yaw);
  return (
    (instance.transform.positionM[0] - track.transform.positionM[0]) * ax +
    (instance.transform.positionM[2] - track.transform.positionM[2]) * az
  );
}

export function measureGateSpacingM(
  gateA: SceneInstance,
  gateB: SceneInstance,
  track: SceneInstance,
): number {
  return photogateLocalXM(gateB, track) - photogateLocalXM(gateA, track);
}

export function isGateOrderCorrect(
  gateA: SceneInstance,
  gateB: SceneInstance,
  track: SceneInstance,
): boolean {
  return measureGateSpacingM(gateA, gateB, track) > 0;
}

/** Cổng gắn đúng khấc của máng này (I-3): slot + attachedToInstanceId. */
export function findPhotogateOnTrack(
  instances: SceneInstance[],
  track: SceneInstance,
  slot: 'photogate-notch-A' | 'photogate-notch-B',
): SceneInstance | undefined {
  return instances.find(
    (i) =>
      i.instanceState.attachmentSlot === slot &&
      i.instanceState.attachedToInstanceId === track.instanceId,
  );
}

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
  gradeLevel: 6 | 7 | 8 | 9 | 10 | 11 | 12;
  descriptionVi: string;
  targetCompetenciesVi: string[];
  steps: WorkflowStepSpec[];
}

/**
 * Đợt 4 KHTN 9 — guard Sinh học: bộ dụng cụ trên bàn (mô hình DNA)
 * + kết quả nhiệm vụ thẻ kéo thả đã được lõi geneticsCore chấm đúng
 * trong GeneticsLabModal (cờ geneticsPassed ghi kèm seed, không tự
 * đặt từ giao diện khác). Chưa làm thì guard chặn kèm lý do.
 */
export function geneticsGuard(lessonId: string, wfKey: string, requireMicroscope = false) {
  return (instances: SceneInstance[]) => {
    const dna = instances.find((i) => i.assetId === 'OL3D-EQP-DNA-0001'
      && i.instanceState.attachmentSlot !== 'shelf');
    if (!dna) {
      return { isPassed: false, reasonVi: 'Chưa có mô hình DNA trên bàn — chọn lại bài để bố trí sẵn bộ dụng cụ', reasonKey: `guard.${wfKey}.s1a`, reasonParams: {}, hintVi: 'Chọn bài trong màn Chọn bài' };
    }
    // Bài 42/43/46 bố trí kính hiển vi: guard đòi kính thật trên bàn,
    // xóa kính thì chặn (thiết bị bố trí không phải trang trí).
    if (requireMicroscope && !instances.some((i) => i.assetId === 'OL3D-EQP-MIC-0001'
      && i.instanceState.attachmentSlot !== 'shelf')) {
      return { isPassed: false, reasonVi: 'Chưa có kính hiển vi trên bàn — chọn lại bài để bố trí sẵn bộ dụng cụ', reasonKey: `guard.${wfKey}.s1a`, reasonParams: {}, hintVi: 'Chọn bài trong màn Chọn bài' };
    }
    const passed = (dna.instanceState.geneticsPassed ?? {}) as Record<string, unknown>;
    if (passed[lessonId] !== true) {
      return { isPassed: false, reasonVi: 'Chưa hoàn thành nhiệm vụ thẻ kéo thả của bài (mẫu ẩn theo seed) — mở mô hình tương tác và kiểm tra đạt trước', reasonKey: `guard.${wfKey}.s1b`, reasonParams: {}, hintVi: 'Kéo thả thẻ trong mô hình tương tác rồi bấm Kiểm tra' };
    }
    return { isPassed: true, reasonVi: 'Đã hoàn thành nhiệm vụ theo lõi di truyền một nguồn (mẫu ẩn có seed)', reasonKey: `guard.${wfKey}.s1c`, reasonParams: {} };
  };
}

/**
 * Đợt 5 KHTN 9 — guard Hóa học: bộ dụng cụ trên bàn (ống nghiệm) +
 * nhiệm vụ thẻ đã được lõi chemistryCore chấm đúng trong
 * ChemistryLabModal (cờ chemistryPassed kèm seed). Chưa làm thì chặn.
 * Hóa chất chỉ mô phỏng học tập.
 */
export function chemistryGuard(lessonId: string, wfKey: string, requirePhReady = false) {
  return (instances: SceneInstance[]) => {
    const tubes = instances.filter((i) => i.assetId === 'OL3D-EQP-TUB-0001'
      && i.instanceState.attachmentSlot !== 'shelf');
    if (tubes.length === 0) {
      return { isPassed: false, reasonVi: 'Chưa có ống nghiệm trên bàn — chọn lại bài để bố trí sẵn bộ dụng cụ', reasonKey: `guard.${wfKey}.s1a`, reasonParams: {}, hintVi: 'Chọn bài trong màn Chọn bài' };
    }
    if (requirePhReady) {
      const ph = phMeterReady(instances);
      if (!ph.phm) return { isPassed: false, reasonVi: 'Chưa có máy đo pH trên bàn — chọn lại bài để bố trí sẵn', reasonKey: `guard.${wfKey}.s1d`, reasonParams: {}, hintVi: 'Chọn bài trong màn Chọn bài' };
      if (!ph.immersed) return { isPassed: false, reasonVi: 'Điện cực pH chưa nhúng ngập vào mẫu — chưa đo được', reasonKey: `guard.${wfKey}.s1e`, reasonParams: {}, hintVi: 'Bấm máy đo pH, bật nhúng điện cực vào mẫu' };
      if (!ph.calibrated) return { isPassed: false, reasonVi: 'Máy đo pH chưa hiệu chuẩn điểm chuẩn 4,01 / 6,86 / 9,18 — số đọc chưa chuẩn', reasonKey: `guard.${wfKey}.s1f`, reasonParams: {}, hintVi: 'Bấm phím CAL hiệu chuẩn trên máy đo pH' };
    }
    const passed = tubes.some((t) =>
      ((t.instanceState.chemistryPassed ?? {}) as Record<string, unknown>)[lessonId] === true);
    if (!passed) {
      return { isPassed: false, reasonVi: 'Chưa hoàn thành nhiệm vụ mô phỏng của bài (mẫu ẩn theo seed) — mở bàn thí nghiệm Hóa và kiểm tra đạt trước', reasonKey: `guard.${wfKey}.s1b`, reasonParams: {}, hintVi: 'Kéo thả thẻ trong mô hình tương tác rồi bấm Kiểm tra' };
    }
    return { isPassed: true, reasonVi: 'Đã hoàn thành nhiệm vụ theo lõi hóa học một nguồn (mẫu ẩn có seed, hóa chất mô phỏng)', reasonKey: `guard.${wfKey}.s1c`, reasonParams: {} };
  };
}

/**
 * Đợt 8 KHTN 9 — guard bài mô hình/thẻ (16/31/32/33/34/35/51):
 * thiết bị neo đã bố trí sẵn trên bàn (ống nghiệm hoặc mô hình DNA,
 * thiết bị sẵn có — không bịa thiết bị mới) + nhiệm vụ thẻ đã được
 * lõi conceptCore chấm đúng (cờ conceptPassed kèm seed).
 */
export interface ConceptOperation {
  check: (instances: SceneInstance[]) => boolean;
  reasonVi: string;
  hintVi: string;
}
const onBench = (instances: SceneInstance[], assetId: string) =>
  instances.filter((i) => i.assetId === assetId && i.instanceState.attachmentSlot !== 'shelf');
const onBalancePan = (instances: SceneInstance[], assetIds: string[]) =>
  instances.some((i) => assetIds.includes(i.assetId) && i.instanceState.attachmentSlot === 'balance-pan');
const burnerLitHot = (instances: SceneInstance[]) =>
  onBench(instances, 'OL3D-EQP-ALC-0001').some((b) => b.instanceState.isFlameLit === true || b.instanceState.isHeating === true)
  && instances.some((i) => (i.assetId === 'OL3D-EQP-THM-0001' || i.assetId === 'OL3D-EQP-BKR-0001')
    && typeof i.instanceState.temperatureC === 'number' && i.instanceState.temperatureC > 30);
export function conceptGuard(lessonId: string, wfKey: string, assetId: string, operation?: ConceptOperation) {
  return (instances: SceneInstance[]) => {
    const anchors = instances.filter((i) => i.assetId === assetId
      && i.instanceState.attachmentSlot !== 'shelf');
    if (anchors.length === 0) {
      return { isPassed: false, reasonVi: 'Chưa có bộ dụng cụ của bài trên bàn — chọn lại bài để bố trí sẵn', reasonKey: `guard.${wfKey}.s1a`, reasonParams: {}, hintVi: 'Chọn bài trong màn Chọn bài' };
    }
    // P1 đợt 3: bài Lý/Hóa đòi thao tác thiết bị thật (đo/nối mạch/đun)
    // ngoài thẻ — thẻ đúng mà không chạm thiết bị thì chưa qua.
    if (operation && !operation.check(instances)) {
      return { isPassed: false, reasonVi: operation.reasonVi, reasonKey: `guard.${wfKey}.s1d`, reasonParams: {}, hintVi: operation.hintVi };
    }
    const passed = anchors.some((t) =>
      ((t.instanceState.conceptPassed ?? {}) as Record<string, unknown>)[lessonId] === true);
    if (!passed) {
      return { isPassed: false, reasonVi: 'Chưa hoàn thành nhiệm vụ thẻ kéo thả của bài (mẫu ẩn theo seed) — mở mô hình tương tác và kiểm tra đạt trước', reasonKey: `guard.${wfKey}.s1b`, reasonParams: {}, hintVi: 'Kéo thả thẻ trong mô hình tương tác rồi bấm Kiểm tra' };
    }
    return { isPassed: true, reasonVi: 'Đã hoàn thành nhiệm vụ theo lõi conceptCore một nguồn (mẫu ẩn có seed)', reasonKey: `guard.${wfKey}.s1c`, reasonParams: {} };
  };
}


/** KHTN 8 đợt 2 — guard khối lượng riêng ρ = m/V từ số đo thật:
 *  m do cân ghi khi vật mẫu trên đĩa (stamp densityMeasuredMassG),
 *  V = mực dâng trong ống đong khi vật chìm (stamp
 *  densityDisplacedVolumeCm3 = liquidLevelMl − baseLiquidLevelMl).
 *  Thiếu stamp = chưa đo, guard chặn, không bịa số. */
export function densitySpecimen(instances: SceneInstance[]): SceneInstance | undefined {
  return instances.find((i) => i.assetId === 'OL3D-EQP-SLD-0001'
    && i.instanceState.attachmentSlot !== 'shelf');
}
export function densityGuard(wfKey: string, step: 1 | 2 | 3) {
  return (instances: SceneInstance[]) => {
    const bal = instances.find((i) => i.assetId === 'OL3D-EQP-BAL-0001'
      && i.instanceState.attachmentSlot !== 'shelf');
    const cyl = instances.find((i) => i.assetId === 'OL3D-EQP-CYL-0001'
      && i.instanceState.attachmentSlot !== 'shelf');
    const spec = densitySpecimen(instances);
    if (!bal || !cyl || !spec) {
      return { isPassed: false, reasonVi: 'Chưa đủ cân, ống đong và vật rắn mẫu trên bàn — chọn lại bài để bố trí sẵn', reasonKey: `guard.${wfKey}.s0a`, reasonParams: {}, hintVi: 'Chọn bài trong màn Chọn bài' };
    }
    const m = spec.instanceState.densityMeasuredMassG;
    const v = spec.instanceState.densityDisplacedVolumeCm3;
    if (step === 1) {
      const onPan = spec.instanceState.attachedToInstanceId === bal.instanceId
        && spec.instanceState.attachmentSlot === 'balance-pan';
      if (!onPan || typeof m !== 'number' || !(m > 0)) {
        return { isPassed: false, reasonVi: 'Vật rắn mẫu chưa đặt lên đĩa cân để đo khối lượng m', reasonKey: `guard.${wfKey}.s1a`, reasonParams: {}, hintVi: 'Kéo vật rắn mẫu đặt lên đĩa cân' };
      }
      return { isPassed: true, reasonVi: `Khối lượng vật mẫu m = ${formatViNumberTrimmed(m, 2)} g (cân điện tử đo được)`, reasonKey: `guard.${wfKey}.s1b`, reasonParams: { p0: m } };
    }
    if (step === 2) {
      const inCyl = spec.instanceState.attachedToInstanceId === cyl.instanceId
        && spec.instanceState.attachmentSlot === 'inside-vessel';
      const base = cyl.instanceState.baseLiquidLevelMl;
      const level = cyl.instanceState.liquidLevelMl;
      if (!inCyl || typeof base !== 'number' || typeof level !== 'number' || !(level > base)) {
        return { isPassed: false, reasonVi: 'Vật mẫu chưa chìm trong ống đong hoặc mực nước chưa dâng để đo thể tích V', reasonKey: `guard.${wfKey}.s2a`, reasonParams: {}, hintVi: 'Kéo vật mẫu thả chìm vào ống đong có nước' };
      }
      const vol = Number((level - base).toFixed(1));
      return { isPassed: true, reasonVi: `Thể tích vật mẫu V = ${formatViNumberTrimmed(level, 1)} − ${formatViNumberTrimmed(base, 1)} = ${formatViNumberTrimmed(vol, 1)} cm³ (mực nước dâng trong ống đong)`, reasonKey: `guard.${wfKey}.s2b`, reasonParams: { p0: level, p1: base, p2: vol } };
    }
    if (typeof m !== 'number' || !(m > 0)) {
      return { isPassed: false, reasonVi: 'Chưa đo khối lượng m của vật mẫu trên cân', reasonKey: `guard.${wfKey}.s3a`, reasonParams: {}, hintVi: 'Đặt vật mẫu lên đĩa cân trước' };
    }
    if (typeof v !== 'number' || !(v > 0)) {
      return { isPassed: false, reasonVi: 'Chưa đo thể tích V của vật mẫu bằng ống đong', reasonKey: `guard.${wfKey}.s3b`, reasonParams: {}, hintVi: 'Thả vật mẫu chìm vào ống đong có nước' };
    }
    const rho = m / v;
    return { isPassed: true, reasonVi: `Khối lượng riêng ρ = m/V = ${formatViNumberTrimmed(m, 2)}/${formatViNumberTrimmed(v, 1)} = ${formatViNumberTrimmed(rho, 2)} g/cm³ (m, V đều là số đo trên bàn; sai số theo ĐCNN cân/ống đong)`, reasonKey: `guard.${wfKey}.s3c`, reasonParams: { p0: m, p1: v, p2: Number(rho.toFixed(2)) } };
  };
}

/** KHTN 8 Bài 25 — guard đọc kim analog: topology thật từ solver
 *  (meterWiring), số đọc kim + thang + quá thang từ reconcile.
 *  ĐCNN = thang đầy/30 vạch (electricAnalogDevices một nguồn). */
export function analogMeterGuard(step: 1 | 2 | 3) {
  return (instances: SceneInstance[]) => {
    const ama = instances.find((i) => i.assetId === 'OL3D-EQP-AMA-0001'
      && i.instanceState.attachmentSlot !== 'shelf');
    const vma = instances.find((i) => i.assetId === 'OL3D-EQP-VMA-0001'
      && i.instanceState.attachmentSlot !== 'shelf');
    const lamp = instances.find((i) => i.assetId === 'OL3D-EQP-SOC-0001'
      && i.instanceState.attachmentSlot !== 'shelf');
    if (!ama || !vma || !lamp) {
      return { isPassed: false, reasonVi: 'Chưa đủ ampe kế kim, vôn kế kim và bóng đèn trên bàn — chọn lại bài để bố trí sẵn', reasonKey: 'guard.wf61.s0a', reasonParams: {}, hintVi: 'Chọn bài trong màn Chọn bài' };
    }
    if (step === 1) {
      if (ama.instanceState.meterWiring?.topology !== 'series') {
        return { isPassed: false, reasonVi: 'Ampe kế kim chưa mắc nối tiếp trong mạch đèn', reasonKey: 'guard.wf61.s1a', reasonParams: {}, hintVi: 'Nối dây qua ampe kế kim nối tiếp với bóng đèn, cọc (+) về phía cực dương' };
      }
      if (vma.instanceState.meterWiring?.topology !== 'parallel'
        || vma.instanceState.meterWiring?.parallelAcrossInstanceId !== lamp.instanceId) {
        return { isPassed: false, reasonVi: 'Vôn kế kim chưa mắc song song qua hai đầu bóng đèn', reasonKey: 'guard.wf61.s1b', reasonParams: {}, hintVi: 'Nối hai dây vôn kế kim qua hai đầu bóng đèn' };
      }
      return { isPassed: true, reasonVi: 'Ampe kế kim nối tiếp, vôn kế kim song song qua bóng đèn — đúng cách mắc', reasonKey: 'guard.wf61.s1c', reasonParams: {} };
    }
    const iRead = ama.instanceState.analogReadingValue;
    const uRead = vma.instanceState.analogReadingValue;
    if (ama.instanceState.analogOverrange || vma.instanceState.analogOverrange) {
      return { isPassed: false, reasonVi: 'Kim chạm kịch quá thang — đổi sang thang đo lớn hơn rồi đọc lại', reasonKey: 'guard.wf61.s2a', reasonParams: {}, hintVi: 'Chọn thang 3 A / 15 V trước, kim lệch ít mới hạ thang' };
    }
    if ((typeof iRead === 'number' && iRead < 0) || (typeof uRead === 'number' && uRead < 0)) {
      return { isPassed: false, reasonVi: 'Kim lệch ngược chiều — đồng hồ đang đảo cực, đổi hai dây cọc (+)/(−) rồi đọc lại', reasonKey: 'guard.wf61.s2d', reasonParams: {}, hintVi: 'Cọc (+) của đồng hồ về phía cực dương của nguồn' };
    }
    if (typeof iRead !== 'number' || !(iRead > 0) || typeof uRead !== 'number' || !(uRead > 0)) {
      return { isPassed: false, reasonVi: 'Kim chưa lệch có số đọc — đóng khóa K và kiểm tra mạch kín, đúng cực', reasonKey: 'guard.wf61.s2b', reasonParams: {}, hintVi: 'Đóng khóa K, kiểm tra dây nối và cực (+)/(−)' };
    }
    const iRange = ama.instanceState.analogRangeMax === 0.6 ? 0.6 : 3;
    const uRange = vma.instanceState.analogRangeMax === 3 ? 3 : 15;
    if (step === 2) {
      return { isPassed: true, reasonVi: `Kim ampe kế chỉ I = ${formatViNumberTrimmed(iRead, 2)} A (thang ${formatViNumberTrimmed(iRange, 1)} A), kim vôn kế chỉ U = ${formatViNumberTrimmed(uRead, 1)} V (thang ${uRange} V) — đọc được, chưa quá thang`, reasonKey: 'guard.wf61.s2c', reasonParams: { p0: iRead, p1: iRange, p2: uRead, p3: uRange } };
    }
    const iLeast = iRange / 30;
    const uLeast = uRange / 30;
    return { isPassed: true, reasonVi: `ĐCNN ampe kế = ${formatViNumberTrimmed(iRange, 1)}/30 = ${formatViNumberTrimmed(iLeast, 2)} A, ĐCNN vôn kế = ${uRange}/30 = ${formatViNumberTrimmed(uLeast, 1)} V; số đọc I = ${formatViNumberTrimmed(iRead, 2)} A, U = ${formatViNumberTrimmed(uRead, 1)} V ghi kèm sai số ±½ ĐCNN`, reasonKey: 'guard.wf61.s3a', reasonParams: { p0: iRange, p1: Number(iLeast.toFixed(2)), p2: uRange, p3: Number(uLeast.toFixed(1)), p4: iRead, p5: uRead } };
  };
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
          // Vòng 68 (§2.1): chỉ chấp nhận đúng cân BAL — bỏ nhánh lỏng
          // `|| isPoweredOn !== undefined` (mọi instance đều có trường này
          // nên find cũ trả vật đầu tiên bất kể là gì).
          const balance = instances.find((i) => i.assetId.includes('BAL'));
          if (!balance) return { isPassed: false, reasonVi: 'Chưa đưa cân điện tử lên bàn thí nghiệm', reasonKey: 'guard.wf01.s1a', reasonParams: {}, hintVi: 'Kéo Cân điện tử từ thanh công cụ vào bàn' };
          // Vòng 68: kiểm nghiêm ngặt `=== true` — undefined cũng fail s1b
          // (cân mới isPoweredOn: false, chỉ bật bằng nút nguồn của nó).
          const isPoweredOn = balance.instanceState.isPoweredOn === true;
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
        // Vòng 68 F-X2 (QĐ-24): số mẫu 85,0 g → số sim thật của catalog
        // (BKR-0001 referenceMass 96 g; sau 1 lần rót 20 ml ≈ 116 g).
        // Ghi chú 96 g đã tách ra khỏi công thức (xem comment V68 F-X2 ngay trên):
        // $m_{\text{bi}}$ là khối lượng cốc khô đọc trên cân.
        mathFormulaLatex: '$m_{\\text{bi}}$',
        requiredArchetypes: ['electronic-balance', 'beaker-250'],
        suggestedActionVi: 'Thả cốc đong lên đĩa cân',
        actionKey: 'guide.wf01.s2.action',
        validationGuard: (instances) => {
          // Vòng 68 (§2.3): pass khi cốc dock ĐÚNG đĩa của đúng instance
          // BAL này (attachmentSlot 'balance-pan' + attachedToInstanceId
          // khớp) VÀ rawMass > 10,0 g. Test khóa: cốc trên bàn + quả cân
          // 50 g trên đĩa (rawMass = 50) → FAIL s2e. Key s2b cũ giữ trong
          // i18n nhưng guard không trả nữa; mỗi nhánh 1 lý do riêng.
          const balance = instances.find((i) => i.assetId.includes('BAL'));
          const beaker = instances.find((i) => i.assetId.includes('BKR'));
          if (!balance) return { isPassed: false, reasonVi: 'Cần có cả cân điện tử và cốc đong trên bàn', reasonKey: 'guard.wf01.s2a', reasonParams: {} };
          if (!beaker) return { isPassed: false, reasonVi: 'Chưa có cốc đong trên bàn', reasonKey: 'guard.wf01.s2d', reasonParams: {}, hintVi: 'Kéo cốc đong đặt lên đĩa cân', hintKey: 'guide.wf01.s2.hint' };
          const rawMass = Number(balance.instanceState.measuredMassG ?? 0);
          const dockedOnThisBalance =
            beaker.instanceState.attachmentSlot === 'balance-pan' &&
            beaker.instanceState.attachedToInstanceId === balance.instanceId;
          if (!dockedOnThisBalance || rawMass <= 10.0) {
            // Tâm đĩa theo quy ước reconcile của App (0,02 m + rotY) —
            // khớp vị trí dock thật; anchor model −0,026 m không dùng.
            const rotY = balance.transform.rotationRad?.[1] ?? 0;
            const panX = (balance.transform.positionM?.[0] ?? 0) - Math.sin(rotY) * 0.02;
            const panZ = (balance.transform.positionM?.[2] ?? 0) - Math.cos(rotY) * 0.02;
            const dx = (beaker.transform.positionM?.[0] ?? 0) - panX;
            const dz = (beaker.transform.positionM?.[2] ?? 0) - panZ;
            const distCm = (Math.hypot(dx, dz) * 100).toFixed(0);
            const whereVi = dockedOnThisBalance
              ? 'trên đĩa nhưng cân chưa đọc được khối lượng — thử nhấc lên đặt lại'
              : compass8Vi(dx, dz);
            return { isPassed: false, reasonVi: `Cốc chưa lên đúng đĩa cân — đang ở ${whereVi}, cách tâm đĩa ${distCm} cm`, reasonKey: 'guard.wf01.s2e', reasonParams: { p0: distCm, p1: whereVi }, hintVi: 'Kéo cốc đong đặt lên đĩa cân', hintKey: 'guide.wf01.s2.hint' };
          }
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
          // Vòng 71 H1 (§2.7): trừ bì chỉ có nghĩa khi cốc đang trên đĩa
          // — trừ bì quả cân/vật khác rồi đặt cốc lên là pass giả cũ.
          if (!findBeakerDockedOnPan(instances)) return { isPassed: false, reasonVi: 'Cốc chưa đặt lên đĩa cân — đặt cốc lên đĩa rồi mới trừ bì', reasonKey: 'guard.wf01.s3d', reasonParams: {}, hintVi: 'Kéo cốc đong đặt lên đĩa cân rồi bấm TARE', hintKey: 'guide.wf01.hint.s3d' };
          const tareRaw = balance.instanceState.tareOffsetG;
          const tareOffset = typeof tareRaw === 'number' && Number.isFinite(tareRaw) ? tareRaw : NaN;
          if (!(tareOffset > 0)) return { isPassed: false, reasonVi: 'Chưa bấm phím TARE để trừ bì', reasonKey: 'guard.wf01.s3b', reasonParams: {}, hintVi: 'Nhấn nút TARE trên bảng điều khiển cân', hintKey: 'guide.wf01.s3.hint' };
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
          // Vòng 71 (§2.2): pass cũ chỉ cần đặt cốc (khởi đầu 40 ml +
          // khối lượng khô) lên đĩa là đậu. Guard mới chứng minh đã RÓT
          // SAU khi trừ bì: cốc dock trên đĩa + TARE stamp mực lúc trừ
          // bì + delta ml ≥ 15,0 + khối lượng tịnh ≥ 15,0 g. Đọc
          // baseLiquidLevelMl (mực thật), không đọc liquidLevelMl (đã
          // cộng thể tích vật chìm). Ngưỡng 15 ml/g giữ giá trị code cũ.
          const beaker = instances.find((i) => i.assetId.includes('BKR'));
          const balance = instances.find((i) => i.assetId.includes('BAL'));
          if (!beaker || !balance) return { isPassed: false, reasonVi: 'Thiếu cân hoặc cốc đong', reasonKey: 'guard.wf01.s4a', reasonParams: {} };
          const dock = findBeakerDockedOnPan(instances);
          if (!dock) return { isPassed: false, reasonVi: 'Cốc chưa đặt lên đĩa cân — đặt cốc lên đĩa rồi mới rót', reasonKey: 'guard.wf01.s4d', reasonParams: {}, hintVi: 'Kéo cốc đong đặt lên đĩa cân rồi rót nước vào cốc trên cân', hintKey: 'guide.wf01.hint.s4d' };
          const stamp = dock.balance.instanceState.tareLiquidLevelMl;
          const baseMl = dock.beaker.instanceState.baseLiquidLevelMl;
          if (typeof stamp !== 'number' || !Number.isFinite(stamp) || typeof baseMl !== 'number' || !Number.isFinite(baseMl)) {
            return { isPassed: false, reasonVi: 'Chưa trừ bì cốc trên đĩa — đặt cốc lên đĩa rồi bấm TARE (quay lại bước 3)', reasonKey: 'guard.wf01.s4e', reasonParams: {}, hintVi: 'Đặt cốc lên đĩa cân rồi bấm TARE (quay lại bước 3)' };
          }
          const deltaMl = baseMl - stamp;
          if (deltaMl < 15.0) return { isPassed: false, reasonVi: `Mới rót thêm ${formatViNumberTrimmed(deltaMl, 1)} ml sau khi trừ bì, chưa đủ 15 ml — rót thêm nước vào cốc trên cân`, reasonKey: 'guard.wf01.s4b', reasonParams: { p0: deltaMl }, hintVi: 'Cầm bình nước rót vào cốc đang trên cân', hintKey: 'guide.wf01.s4.hint' };
          const netG = netPanMassG(dock.balance);
          if (!(netG >= 15.0)) {
            const netShown = Number.isFinite(netG) ? netG : 0;
            return { isPassed: false, reasonVi: `Khối lượng tịnh mới tăng ${formatViNumberTrimmed(netShown, 1)} g sau khi trừ bì, chưa đủ 15 g`, reasonKey: 'guard.wf01.s4f', reasonParams: { p0: netShown }, hintVi: 'Rót thêm nước vào cốc trên cân rồi chờ cân ổn định' };
          }
          return { isPassed: true, reasonVi: `Khối lượng tịnh đo được: $m = ${formatViNumberTrimmed(netG, 1)}\\text{ g}$ (rót thêm ${formatViNumberTrimmed(deltaMl, 1)} ml sau khi trừ bì — số đo được)`, reasonKey: 'guard.wf01.s4c', reasonParams: { p0: netG, p1: deltaMl } };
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
        instructionVi: 'Nghiêng cốc rót chất lỏng vào ống đong tới khoảng 70 ml (ống đã có sẵn 50 ml — rót thêm 1 lần từ cốc).',
        scientificConceptVi: 'Rót áp sát miệng cốc vào thành ống đong để tránh bắn tóe bọt khí.',
        mathFormulaLatex: '$V \\approx 70\\text{ ml}$',
        requiredArchetypes: ['graduated-cylinder-100', 'beaker-250'],
        suggestedActionVi: 'Rót nước vào ống đong',
        validationGuard: (instances) => {
          // Vòng 71 (§2.3, Q1 (A) KÝ Phiên 20): đích ~70 ml, băng
          // [65, 80] ml — ống khởi đầu 50 ml nên đặt ống lên bàn không
          // còn pass giả (ngưỡng cũ 20 ml). Băng bao cả 2 nguồn rót:
          // cốc 50 + 20 = 70 ml; bình cấp 50 + 25 = 75 ml. Đọc
          // baseLiquidLevelMl (mực thật); thiếu/không phải số → fail
          // s2b với p0 = 0 (C-09). Key s2c đổi nghĩa: pass cũ → fail
          // "thừa"; pass mới là s2d.
          const cyl = instances.find((i) => i.assetId.includes('CYL') || i.assetId.includes('GRD'));
          if (!cyl) return { isPassed: false, reasonVi: 'Thiếu ống đong', reasonKey: 'guard.wf02.s2a', reasonParams: {} };
          const volRaw = cyl.instanceState.baseLiquidLevelMl;
          const vol = typeof volRaw === 'number' && Number.isFinite(volRaw) ? volRaw : NaN;
          if (!(vol >= 65)) {
            const volShown = Number.isFinite(vol) ? vol : 0;
            return { isPassed: false, reasonVi: `Ống đong mới có ${formatViNumberTrimmed(volShown, 1)} ml, chưa đủ ~70 ml — rót thêm 1 lần từ cốc`, reasonKey: 'guard.wf02.s2b', reasonParams: { p0: volShown }, hintVi: 'Rót nước từ cốc vào ống đong thêm 1 lần' };
          }
          if (vol > 80) return { isPassed: false, reasonVi: `Ống đong đang có ${formatViNumberTrimmed(vol, 1)} ml, thừa quá ~70 ml — đổ bớt rồi đong lại`, reasonKey: 'guard.wf02.s2c', reasonParams: { p0: vol }, hintVi: 'Đổ bớt nước rồi đong lại tới khoảng 70 ml' };
          return { isPassed: true, reasonVi: `Đã rót vào ống đong ($V = ${formatViNumberTrimmed(vol, 1)}\\text{ ml}$ — đạt khoảng ~70 ml)`, reasonKey: 'guard.wf02.s2d', reasonParams: { p0: vol } };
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
          // Vòng 71 (§2.3): kiểm tra lại băng [65, 80] ml ở bước đọc —
          // mực đổi khỏi khoảng ~70 ml thì fail s3b. Góc nhìn không đo
          // được bằng guard (camera chỉ nhận diện tay); guard chỉ xác
          // minh thể tích — lý do pass không tuyên bố đã kiểm tra mắt.
          // Key s3a đổi nghĩa: pass cũ → fail thiếu ống (key riêng,
          // không còn dùng lại s2a); pass mới là s3c.
          const cyl = instances.find((i) => i.assetId.includes('CYL') || i.assetId.includes('GRD'));
          if (!cyl) return { isPassed: false, reasonVi: 'Thiếu ống đong', reasonKey: 'guard.wf02.s3a', reasonParams: {} };
          const volRaw = cyl.instanceState.baseLiquidLevelMl;
          const vol = typeof volRaw === 'number' && Number.isFinite(volRaw) ? volRaw : NaN;
          if (!(vol >= 65 && vol <= 80)) {
            const volShown = Number.isFinite(vol) ? vol : 0;
            return { isPassed: false, reasonVi: `Mực nước đang ${formatViNumberTrimmed(volShown, 1)} ml, đã đổi khỏi khoảng ~70 ml — rót/đổ lại tới khoảng 70 ml rồi đọc`, reasonKey: 'guard.wf02.s3b', reasonParams: { p0: volShown }, hintVi: 'Rót hoặc đổ lại tới khoảng 70 ml rồi đặt mắt ngang đáy mặt khum để đọc' };
          }
          return { isPassed: true, reasonVi: `Thể tích đọc được: $V = ${formatViNumberTrimmed(vol, 1)}\\text{ ml}$ (đo được trong ống đong)`, reasonKey: 'guard.wf02.s3c', reasonParams: { p0: vol } };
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
          // Vòng 71 (§2.4): pass cũ vô điều kiện khi có lực kế. Guard
          // mới kiểm trạng thái không tải thật: không vật móc +
          // springExtensionN ≈ 0 ± 0,02 N (dung sai khớp s3; reconcile
          // cho đúng 0,00 khi không tải). Không có nút vặn ốc trong
          // app — bước này kiểm tra trạng thái không tải, không bịa
          // "đã vặn ốc" (mẫu WF-08 s2). Find chặt === DYN-0001 như s3
          // (catalog không có asset SPG nào).
          const dyna = instances.find((i) => i.assetId === 'OL3D-EQP-DYN-0001');
          if (!dyna) return { isPassed: false, reasonVi: 'Thiếu lực kế', reasonKey: 'guard.wf03.s2a', reasonParams: {} };
          const hooked = instances.some(
            (i) =>
              i.instanceState.attachedToInstanceId === dyna.instanceId &&
              i.instanceState.attachmentSlot === 'dynamometer-hook',
          );
          if (hooked) return { isPassed: false, reasonVi: 'Đang còn vật móc trên lực kế — tháo vật ra để kiểm tra vạch 0', reasonKey: 'guard.wf03.s2c', reasonParams: {}, hintVi: 'Tháo vật đang móc khỏi lực kế rồi kiểm tra vạch 0' };
          const f = dyna.instanceState.springExtensionN;
          if (typeof f !== 'number' || !Number.isFinite(f)) return { isPassed: false, reasonVi: 'Lực kế chưa đọc được lực', reasonKey: 'guard.wf03.s2d', reasonParams: {}, hintVi: 'Đặt lực kế lên bàn rồi kiểm tra lại vạch 0' };
          if (Math.abs(f) > 0.02) return { isPassed: false, reasonVi: `Lực kế đang chỉ F = ${formatViNumberTrimmed(f, 2)} N, chưa về vạch 0`, reasonKey: 'guard.wf03.s2e', reasonParams: { p0: f }, hintVi: 'Tháo hết vật móc và chờ lực kế về vạch 0' };
          return { isPassed: true, reasonVi: 'Lực kế đang ở vạch 0 (không tải, F = 0,00 N — đo được)', reasonKey: 'guard.wf03.s2b', reasonParams: {} };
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
  // WF-04: ĐO TỐC ĐỘ BẰNG CỔNG QUANG ĐIỆN
  // =========================================================================
  // Vòng 34 (phương án (a) — đổi nhãn + fail-trung-thực) từng ghi máng/cổng
  // chưa tồn tại trong app nên WF-04 không mở khóa. Vòng 75 (P1) đã đưa máng
  // TRK-0001 + 2 cổng PHO-0001/PHO-0002 + timer 1 ms + beam-break vào app;
  // Vòng 76 (P2) viết lại guard b.1/b.2/b.3 đo Δt bằng cổng quang thật và
  // tính v = s/Δt kèm U95 (s đo từ khấc cổng). Đồng hồ bấm giây rút khỏi
  // WF-04; chữ fallback suggestedActionVi b.1 giữ tới V77 (T5 #15).
  'WF-04': {
    workflowId: 'WF-04',
    titleVi: 'Đo tốc độ bằng cổng quang điện',
    titleEn: 'Measure the speed of motion with photogates',
    curriculumLessonVi: 'KHTN 7 · Bài 9: Đo tốc độ',
    subject: 'physics',
    gradeLevel: 7,
    descriptionVi: 'Dùng máng nghiêng và hai cổng quang điện để đo khoảng thời gian viên bi đi qua quãng đường $s$ = 0,50 m giữa hai khấc cổng, từ đó xác định tốc độ trung bình kèm độ không đảm bảo.',
    targetCompetenciesVi: ['Bố trí máng nghiêng và hai cổng quang điện đúng khấc', 'Thả bi và ghi Δt bằng cổng quang', 'Tính tốc độ $v = \\frac{s}{\\Delta t}$ kèm độ không đảm bảo'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF04-STEP-01',
        titleVi: 'Bước 1: Bố trí máng nghiêng và 2 cổng quang điện',
        titleEn: 'Step 1: Set up the inclined track and 2 photogates',
        instructionVi: 'Đặt máng nghiêng lên bàn, kẹp cổng quang A vào khấc ở đầu cao và cổng quang B vào khấc ở đầu thấp của máng (khoảng cách hai khấc s = 0,50 m), rồi đặt viên bi thép tại điểm thả ở đầu cao.',
        scientificConceptVi: 'Đo tốc độ trung bình $v = s/\\Delta t$ cần quãng đường s và khoảng thời gian Δt; hai khấc cố định trên máng cố định s = 0,50 m và hai cổng quang sẽ đo Δt tự động khi viên bi lăn qua.',
        mathFormulaLatex: '$s = 0.50\\text{ m}$',
        // Vòng 34: bỏ requiredArchetypes máng/cổng chết — 2 archetype này
        // không có asset nào trong catalog nên bước 1 không bao giờ pass.
        requiredArchetypes: [],
        suggestedActionVi: 'Đặt máng nghiêng lên bàn, kẹp 2 cổng vào khấc A/B, đặt bi vào điểm thả',
        validationGuard: (instances, topology) => {
          // Vòng 73 (D-4, QĐ-8): phán quyết làn photogate chạy live mỗi
          // lần guard đánh giá; verdict ghi cache cho V75 assert, KHÔNG
          // đổi pass/fail ở V73 (máng/cổng chưa có asset).
          benchFreeLanes(
            instances,
            topology?.benchLane?.resolveFootprint,
            topology?.benchLane?.resolveArchetype ?? (() => undefined),
            { heldInstanceId: topology?.benchLane?.heldInstanceId ?? null },
          );
          // Vòng 76 (B2, G1–G6): guard b.1 mới theo thứ tự bố trí của học
          // sinh; mỗi fail đúng 1 reasonKey p1a–p1f, pass p1g. Lời gọi
          // benchFreeLanes của V73 ở trên giữ nguyên (phán quyết làn live).
          const track = instances.find((i) => i.assetId.includes('TRK') || i.assetId.includes('RAL'));
          if (!track) return { isPassed: false, reasonVi: 'Chưa có máng nghiêng trên bàn — đưa máng nghiêng lên bàn trước', reasonKey: 'guard.wf04.p1a', reasonParams: {}, hintVi: 'Kéo máng nghiêng TRK-0001 lên bàn' };
          const gates = instances.filter((i) => i.assetId.includes('PHO') || i.assetId.includes('GAT'));
          if (gates.length < 2) return { isPassed: false, reasonVi: `Cần đủ 2 cổng quang điện trên bàn — hiện có ${gates.length} cổng`, reasonKey: 'guard.wf04.p1b', reasonParams: { p0: String(gates.length) }, hintVi: 'Đưa đủ 2 cổng quang PHO-0001 và PHO-0002 lên bàn' };
          const gateA = findPhotogateOnTrack(instances, track, 'photogate-notch-A');
          const gateB = findPhotogateOnTrack(instances, track, 'photogate-notch-B');
          if (!gateA || !gateB) return { isPassed: false, reasonVi: 'Cổng quang chưa kẹp vào khấc của máng — kẹp cổng A vào khấc đầu cao và cổng B vào khấc đầu thấp', reasonKey: 'guard.wf04.p1c', reasonParams: {}, hintVi: 'Kéo từng cổng quang tới khấc của máng cho tới khi cổng kẹp vào khấc' };
          if (!isGateOrderCorrect(gateA, gateB, track)) return { isPassed: false, reasonVi: 'Thứ tự cổng chưa đúng — cổng A phải ở khấc đầu cao, cổng B ở khấc đầu thấp', reasonKey: 'guard.wf04.p1d', reasonParams: {}, hintVi: 'Đổi vị trí hai cổng: A ở đầu cao, B ở đầu thấp của máng' };
          const spacingM = measureGateSpacingM(gateA, gateB, track);
          if (Math.abs(spacingM - 0.5) > 0.001) return { isPassed: false, reasonVi: `Khoảng cách hai cổng đo được s = ${spacingM.toFixed(3)} m, chưa bằng 0,50 m — kiểm tra lại khấc của hai cổng`, reasonKey: 'guard.wf04.p1e', reasonParams: { p0: spacingM.toFixed(3) }, hintVi: 'Kẹp lại hai cổng đúng khấc A và khấc B trên máng' };
          const ball = instances.find((i) => i.assetId === 'OL3D-EQP-SPH-0001');
          const ballLocalX = ball ? photogateLocalXM(ball, track) : null;
          // G6: ngưỡng 0,03 m là giá trị khởi điểm (chưa đo tay thật).
          if (!ball || ballLocalX === null || Math.abs(ballLocalX - PHOTOGATE_RELEASE_X_M) > 0.03) return { isPassed: false, reasonVi: 'Viên bi thép chưa ở điểm thả đầu cao của máng — đặt viên bi tại điểm thả', reasonKey: 'guard.wf04.p1f', reasonParams: {}, hintVi: 'Đặt viên bi thép SPH-0001 tại điểm thả ở đầu cao của máng' };
          return { isPassed: true, reasonVi: 'Đã bố trí máng nghiêng, 2 cổng quang đúng khấc (s = 0,50 m) và viên bi tại điểm thả', reasonKey: 'guard.wf04.p1g', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF04-STEP-02',
        titleVi: 'Bước 2: Thả bi và ghi nhận Δt bằng cổng quang',
        titleEn: 'Step 2: Release the ball and record Δt with the photogates',
        instructionVi: 'Nhấn nút Thả bi trên máng để viên bi lăn qua cổng A rồi cổng B; hai cổng tự ghi t_A, t_B và Δt = t_B − t_A.',
        scientificConceptVi: 'Cổng quang đo thời gian tự động: viên bi cắt tia ở cổng A tại t_A và ở cổng B tại t_B; Δt = t_B − t_A là thời gian bi đi hết quãng đường s giữa hai cổng, không phụ thuộc phản ứng bấm tay.',
        mathFormulaLatex: '$\\Delta t = t_B - t_A$',
        requiredArchetypes: ['inclined-track', 'photogate-sensor'],
        suggestedActionVi: 'Nhấn nút Thả bi trên máng để ghi Δt bằng cổng quang',
        validationGuard: (instances) => {
          // Vòng 76 (B3): Δt đọc từ hồ sơ lượt đo trên instance máng
          // (hợp đồng I-2 của V75: photogateBreakTimeS {A, B}, reset khi
          // thả lại nên cả 2 mốc non-null = cùng một lượt). Đồng hồ bấm
          // giây không còn là đường đo của WF-04.
          const track = instances.find((i) => i.assetId.includes('TRK') || i.assetId.includes('RAL'));
          const breaks = track?.instanceState.photogateBreakTimeS;
          const tA = breaks?.A;
          const tB = breaks?.B;
          if (tA === undefined || tA === null || !Number.isFinite(Number(tA))) return { isPassed: false, reasonVi: 'Chưa có lượt đo cổng quang — thả viên bi để cổng A ghi t_A', reasonKey: 'guard.wf04.p2a', reasonParams: {}, hintVi: 'Nhấn nút Thả bi trên máng' };
          if (tB === undefined || tB === null || !Number.isFinite(Number(tB))) return { isPassed: false, reasonVi: 'Cổng A đã ghi t_A nhưng cổng B chưa ghi t_B — viên bi có thể kẹt giữa hai cổng, thả lại', reasonKey: 'guard.wf04.p2b', reasonParams: {}, hintVi: 'Kiểm tra viên bi có kẹt trên máng không rồi thả lại' };
          const deltaT = Number(tB) - Number(tA);
          if (!(deltaT > 0)) return { isPassed: false, reasonVi: 'Mốc thời gian cổng quang không hợp lệ (t_B phải lớn hơn t_A) — kiểm tra thứ tự cổng và thả lại', reasonKey: 'guard.wf04.p2c', reasonParams: {}, hintVi: 'Kiểm tra cổng A ở đầu cao, cổng B ở đầu thấp rồi thả lại' };
          return { isPassed: true, reasonVi: `Đã ghi nhận $\\Delta t = t_B - t_A = ${deltaT.toFixed(3)}\\text{ s}$ bằng cổng quang (không phải bấm tay)`, reasonKey: 'guard.wf04.p2d', reasonParams: { p0: deltaT.toFixed(3) } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF04-STEP-03',
        titleVi: 'Bước 3: Tính tốc độ v = s/Δt từ số đo cổng quang',
        titleEn: 'Step 3: Compute the speed v = s/Δt from the photogate measurement',
        instructionVi: 'Từ Δt cổng quang ghi được ở bước 2 và quãng đường s = 0,50 m giữa hai khấc cổng, tính tốc độ trung bình $v = s/\\Delta t$ của viên bi kèm độ không đảm bảo.',
        scientificConceptVi: 'Tốc độ trung bình $v = s/\\Delta t$; s đo được từ vị trí hai khấc cổng trên máng (0,50 m) và Δt đo bằng cổng quang nên độ không đảm bảo nhỏ hơn nhiều so với bấm tay.',
        mathFormulaLatex: '$v = \\frac{s}{\\Delta t} \\quad (\\text{m/s})$',
        requiredArchetypes: ['inclined-track', 'photogate-sensor'],
        suggestedActionVi: 'Thả bi qua hai cổng quang rồi đọc tốc độ v kèm độ không đảm bảo',
        validationGuard: (instances) => {
          // Vòng 76 (B4): v = s/Δt với s đo từ khấc cổng (một nguồn s duy
          // nhất qua measureGateSpacingM) và Δt từ beam-break của lượt
          // hiện tại (hợp đồng I-2). U(s): ĐCNN vạch máng 1 mm (mặc định
          // gói V76 §2.4, Q4) → U95(s) qua splitSystematicRandom.
          const track = instances.find((i) => i.assetId.includes('TRK') || i.assetId.includes('RAL'));
          const breaks = track?.instanceState.photogateBreakTimeS;
          const tA = breaks?.A;
          const tB = breaks?.B;
          if (!track || tA === undefined || tA === null || tB === undefined || tB === null || !Number.isFinite(Number(tA)) || !Number.isFinite(Number(tB))) {
            return { isPassed: false, reasonVi: 'Chưa có Δt hợp lệ từ cổng quang — hoàn thành bước 2 (thả bi qua hai cổng) trước', reasonKey: 'guard.wf04.p3a', reasonParams: {}, hintVi: 'Thả viên bi qua cổng A và cổng B ở bước 2' };
          }
          const deltaT = Number(tB) - Number(tA);
          if (!(deltaT > 0)) return { isPassed: false, reasonVi: 'Δt cổng quang không hợp lệ (t_B phải lớn hơn t_A) — thả lại viên bi', reasonKey: 'guard.wf04.p3b', reasonParams: {}, hintVi: 'Kiểm tra thứ tự cổng rồi thả lại' };
          const gateA = findPhotogateOnTrack(instances, track, 'photogate-notch-A');
          const gateB = findPhotogateOnTrack(instances, track, 'photogate-notch-B');
          const spacingM = gateA && gateB ? measureGateSpacingM(gateA, gateB, track) : PHOTOGATE_NOTCH_B_X_M - PHOTOGATE_NOTCH_A_X_M;
          const timerSplit = IsoGUMMetrologyEngine.splitSystematicRandom(
            TT38_METROLOGY_CATALOG.PHOTOGATE_TIMER,
          );
          const uDt95 = timerSplit ? 2 * timerSplit.uRand : null;
          // U(s): vạch máng ĐCNN 1 mm → u(s) = 0,001/(2√3), U95(s) ≈ 0,00058 m.
          const TRACK_SCALE_LEAST_COUNT_M = 0.001;
          const uS95 = TRACK_SCALE_LEAST_COUNT_M / Math.sqrt(3);
          const gum =
            uDt95 === null
              ? null
              : IsoGUMMetrologyEngine.propagateVelocityUncertainty(spacingM, deltaT, uDt95, uS95);
          if (!gum) return { isPassed: false, reasonVi: 'Δt cổng quang không hợp lệ (t_B phải lớn hơn t_A) — thả lại viên bi', reasonKey: 'guard.wf04.p3b', reasonParams: {}, hintVi: 'Kiểm tra thứ tự cổng rồi thả lại' };
          // C-76-1: hiển thị expandedU95 thô 3 chữ số thập phân, KHÔNG dùng
          // roundedU95 (lượng tử 0,01 sẽ hiện "± 0,00 m/s" — dạy sai).
          const vText = gum.value.toFixed(3);
          const uText = gum.expandedU95.toFixed(3);
          const dtText = deltaT.toFixed(3);
          // Cảnh báo p3d: Δt < 0,05 s (50× độ phân giải timer 1 ms) — giá
          // trị khởi điểm (chưa đo), chốt bằng trung vị Δt thật ở GĐ-E 1.
          if (deltaT < 0.05) {
            return { isPassed: true, reasonVi: `Cảnh báo: Δt = ${dtText} s quá ngắn (< 0,05 s) nên độ không đảm bảo tương đối lớn — kiểm tra lại lượt thả. Kết quả: $\\Delta t = ${dtText}\\text{ s} \\implies v = ${vText} \\pm ${uText}\\text{ m/s}$ (s = ${spacingM.toFixed(2)} m đo từ khấc cổng; đo bằng cổng quang, không phải bấm tay)`, reasonKey: 'guard.wf04.p3d', reasonParams: { p0: dtText, p1: vText, p2: uText, p3: spacingM.toFixed(2) } };
          }
          return { isPassed: true, reasonVi: `Kết quả: $\\Delta t = ${dtText}\\text{ s} \\implies v = ${vText} \\pm ${uText}\\text{ m/s}$ (s = ${spacingM.toFixed(2)} m đo từ khấc cổng; đo bằng cổng quang, không phải bấm tay)`, reasonKey: 'guard.wf04.p3c', reasonParams: { p0: dtText, p1: vText, p2: uText, p3: spacingM.toFixed(2) } };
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
          // Vòng 71 (§2.5): đòi PSU trên bàn trước nhánh đèn sáng —
          // fallback reconcile (đèn sáng theo công tắc riêng khi không
          // có PSU trên bàn) là trạng thái lỗi có chủ ý QĐ-29 cho
          // detectLampNoPower; V71 sửa guard, KHÔNG đụng reconcile.
          // PSU trên bàn mà đèn sáng ⟹ solver đã chứng minh điện áp
          // qua dây ≥ 2,5 V (không cần đếm dây cáp ở guard).
          if (!findOnBench(instances, 'OL3D-EQP-PSU-0001')) return { isPassed: false, reasonVi: 'Chưa đặt nguồn điện lên bàn — đèn đang sáng bằng công tắc riêng, chưa qua mạch (xem ngộ nhận “đèn sáng khi không có nguồn”)', reasonKey: 'guard.wf06.s2d', reasonParams: {}, hintVi: 'Đặt nguồn điện PSU lên bàn rồi nối dây sang đèn' };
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
          // Vòng 71 H2 (§2.7): số đo không hữu hạn → chưa có số đo
          // (s3b); d ≤ f → chỉ có ảnh ảo, không tính d′ (tránh lý do
          // "vị trí nét = ∞ cm" của phép chia cho d − f ≤ 0).
          if (!Number.isFinite(d) || !Number.isFinite(f) || !Number.isFinite(Number(screenDRaw))) {
            return { isPassed: false, reasonVi: 'Chưa có số đo vị trí — thấu kính hoặc màn chưa được đặt/đo', reasonKey: 'guard.wf06.s3b', reasonParams: {}, hintVi: 'Đặt thấu kính và màn lên ray rồi dịch chuyển màn tới vị trí ảnh nét' };
          }
          if (!(d > f)) return { isPassed: false, reasonVi: `Vật đang đặt trong tiêu cự (d = ${formatViNumberTrimmed(d, 1)} cm ≤ f = ${formatViNumberTrimmed(f, 1)} cm) nên chỉ có ảnh ảo, không có ảnh thật trên màn — đặt vật ra ngoài tiêu cự`, reasonKey: 'guard.wf06.s3e', reasonParams: { p0: d, p1: f }, hintVi: 'Đặt vật ra ngoài tiêu cự của thấu kính (d > f) rồi lấy nét lại' };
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
          // Ngày 5 R6: hai đường khuấy ghi hai trường riêng — máy
          // khuấy từ stirTimeS ≥ 10 s HOẶC khuấy que tay
          // handStirSweeps ≥ 20 lượt ≥180° (10 vòng trọn, ngưỡng đề
          // xuất chờ đo lớp thật) trên cốc chứa dung dịch.
          const handSweeps = Math.max(
            0,
            ...instances.map((i) => i.instanceState.handStirSweeps ?? 0),
          );
          if (handSweeps >= 20) return { isPassed: true, reasonVi: `Đã khuấy que ${handSweeps} lượt nửa vòng (đo được); C% = 10,0/(10,0+90,0) × 100% = 10,0% (tính từ khối lượng đã cân và thể tích đã đong — việc tan hoàn toàn chưa có cảm biến xác nhận)`, reasonKey: 'guard.wf10.s3e', reasonParams: { p0: handSweeps } };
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
          // Vòng 62 (D-4): 5 điều kiện stack còn lại (s1d/s1g/s1h/s1i/s1j)
          // gọi chung predicate với guard châm lửa ở tầng hành động —
          // thứ tự kiểm + khóa lý do + câu chữ giữ nguyên như cũ
          // (s1a đã kiểm ở trên nên nhánh s1a trong predicate luôn pass
          // ở đường này; nó chỉ fail ở đường handler châm lửa).
          const stack = checkWf11HeatingStack(instances);
          if (!stack.ok) {
            return { isPassed: false, reasonVi: stack.reasonVi, reasonKey: stack.reasonKey, reasonParams: stack.reasonParams, hintVi: stack.hintVi };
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
          // Vòng 63 (QĐ-36 §2.4, slot s2d/s2e): kiểm lại stack đun ở bước 2
          // — đèn lệch vòng kiềng (XZ ≥ 0,08 m) hoặc cốc lệch lưới (y ngoài
          // [0,085, 0,100] m / XZ ≥ 0,05 m) thì bước 2 fail dù lửa đã cháy
          // (ngưỡng lấy nguyên từ s1 qua predicate chung, không ngưỡng mới).
          // Key theo phương án (1) đã ký (Chuyên môn ưu tiên tái dùng key s1
          // của mảnh thiếu — bảng 3 trục gói V63 §2.3): trả nguyên reasonKey
          // đầu tiên fail của predicate (s1a/s1g/s1h/s1i/s1j), khớp thứ tự
          // first-fail của handler châm lửa nên chấm bước 2 và notify tầng
          // hành động không bao giờ nói 2 lý do khác nhau. Nhánh s1d trong
          // predicate luôn pass ở đường này (s2a đã kiểm đèn) — vô hại.
          const stack = checkWf11HeatingStack(instances);
          if (!stack.ok) {
            return { isPassed: false, reasonVi: stack.reasonVi, reasonKey: stack.reasonKey, reasonParams: stack.reasonParams, hintVi: stack.hintVi };
          }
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
          // nhiệt kế cắm trong cốc + đèn đang cháy + T ≥ 99,5 + bấm giờ đã chạy ≥ 22 s thật (TẠM —
          // tick 450 ms/+1,5 °C; thế hệ: 18 s V62 → 22 s tạm V63 → 106 s TẠM C1 QĐ-48)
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
          // Vòng 63 (QĐ-36 §2.4, slot s3f): kiểm lại cốc còn trên lưới TRƯỚC
          // khi đọc nhiệt độ — cốc đã rời lưới thì số T không còn ý nghĩa.
          // Chỉ kiểm mảnh cốc–lưới (không gọi cả predicate stack: s3a đã
          // kiểm lửa; đèn dời đi sau khi cháy là việc của s2). Ngưỡng +
          // reason/hint sao chép nguyên văn s1g/s1h/s1i của predicate;
          // key phương án (1): tái dùng s1g/s1h/s1i (bảng 3 trục §2.3).
          const grd = instances.find((i) => i.assetId === 'OL3D-EQP-GRD-0001');
          if (!grd || !grd.visible || grd.instanceState.attachmentSlot === 'shelf') {
            return { isPassed: false, reasonVi: 'Chưa đặt kiềng + lưới tản nhiệt lên bàn', reasonKey: 'guard.wf11.s1g', reasonParams: {}, hintVi: 'Đặt kiềng ba chân + lưới tản nhiệt lên bàn trước' };
          }
          const bkrY = bkr.transform.positionM[1];
          if (bkrY < 0.085 || bkrY > 0.1) {
            return { isPassed: false, reasonVi: `Đáy cốc đang ở ${formatViNumberTrimmed(bkrY * 100, 1)} cm so với mặt bàn — chưa đặt lên mặt lưới (mặt lưới cao 9,3 cm)`, reasonKey: 'guard.wf11.s1h', reasonParams: { p0: bkrY * 100 }, hintVi: 'Kéo cốc tới gần lưới để tự khớp lên mặt lưới' };
          }
          const distBkrGrd = Math.hypot(
            bkr.transform.positionM[0] - grd.transform.positionM[0],
            bkr.transform.positionM[2] - grd.transform.positionM[2],
          );
          if (distBkrGrd >= 0.05) {
            return { isPassed: false, reasonVi: `Cốc đang lệch khỏi tâm lưới ${(distBkrGrd * 100).toFixed(0)} cm — kéo cốc vào đúng trên lưới (trong 5 cm)`, reasonKey: 'guard.wf11.s1i', reasonParams: { p0: (distBkrGrd * 100).toFixed(0) }, hintVi: 'Kéo cốc vào đúng trên lưới tản nhiệt' };
          }
          const temp = thm.instanceState.temperatureC;
          if (typeof temp !== 'number' || !Number.isFinite(temp)) return { isPassed: false, reasonVi: 'Chưa đọc được nhiệt độ', reasonKey: 'guard.wf11.s3b', reasonParams: {}, hintVi: 'Đun tiếp và theo dõi nhiệt kế' };
          if (temp < 99.5) return { isPassed: false, reasonVi: `Nhiệt độ hiện tại đang là $T = ${temp.toFixed(1)}^\\circ\\text{C}$, tiếp tục đun tới $100^\\circ\\text{C}$`, reasonKey: 'guard.wf11.s3c', reasonParams: { p0: temp.toFixed(1) }, hintVi: 'Để đèn cháy và theo dõi nhiệt kế tăng ~1,5 °C mỗi nhịp. Bấm Bắt đầu trên đồng hồ khi châm lửa (bằng tay: chạm đồng hồ để mở nút, giơ tay mở lên cao giữ yên để vào chế độ con trỏ, rồi giữ trên nút Bắt đầu).' };
          const stw = instances.find((i) => i.assetId === 'OL3D-EQP-STW-0001');
          const t = stw ? Number(stw.instanceState.recordedTimeS) : NaN;
          if (!stw || !Number.isFinite(t) || t < 22) {
            return { isPassed: false, reasonVi: `Nhiệt độ đã ${formatViNumberTrimmed(temp, 1)} °C nhưng thời gian đun ghi nhận chỉ ${Number.isFinite(t) ? formatViNumberTrimmed(t, 1) : '0'} s — chưa đủ 22 s đun thật (bấm Bắt đầu trên đồng hồ khi châm lửa, bấm Dừng khi nước sôi)`, reasonKey: 'guard.wf11.s3d', reasonParams: { p0: temp, p1: Number.isFinite(t) ? t : 0 }, hintVi: 'Để đèn cháy và theo dõi nhiệt kế tăng dần từ 25 °C lên 100 °C (mất khoảng 22 s)' };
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
          if (mode !== 'V' && mode !== 'DCV') return { isPassed: false, reasonVi: 'Vôn kế chưa ở thang đo điện áp (V)', reasonKey: 'guard.wf13.s2e', reasonParams: {}, hintVi: 'Bấm nút chọn thang V trên vôn kế' };
          const volWiring = vol.instanceState.meterWiring;
          if (volWiring?.topology !== 'parallel') return { isPassed: false, reasonVi: `Vôn kế chưa nối dây qua 2 đầu một bóng đèn (đang ${meterTopologyVi(volWiring?.topology)}) — cần nối 2 dây COM + V qua 2 đầu một bóng`, reasonKey: 'guard.wf13.s2g', reasonParams: { p0: meterTopologyVi(volWiring?.topology) }, hintVi: 'Nối 2 dây vôn kế qua 2 đầu một bóng đèn (COM một đầu, V đầu còn lại)' };
          const acrossId = volWiring.parallelAcrossInstanceId;
          const acrossSoc = sockets.find((s) => s.instanceId === acrossId);
          if (!acrossSoc) return { isPassed: false, reasonVi: `Vôn kế đang ${acrossId === psu.instanceId ? 'đo điện áp nguồn' : acrossId ? 'đo qua linh kiện khác' : 'chưa bắc qua linh kiện nào'} — bước này cần đo điện áp trên một bóng đèn`, reasonKey: 'guard.wf13.s2h', reasonParams: { p0: acrossId === psu.instanceId ? 'đo điện áp nguồn' : acrossId ? 'đo qua linh kiện khác' : 'chưa bắc qua linh kiện nào' }, hintVi: 'Chuyển 2 dây vôn kế sang 2 đầu một bóng đèn' };
          const v = vol.instanceState.multimeterValue;
          if (typeof v !== 'number' || !Number.isFinite(v)) return { isPassed: false, reasonVi: 'Vôn kế chưa có số đọc', reasonKey: 'guard.wf13.s2f', reasonParams: {}, hintVi: 'Kiểm tra dây vôn kế đã cắm đúng 2 đầu bóng đèn chưa' };
          const uBranch = acrossSoc.instanceState.branchVoltageV;
          // Vòng 71 H3 (§2.8(2) C-09): uBranch phải hữu hạn — NaN lọt
          // qua Math.abs(v − NaN) > 0.1 = false ở bản cũ; U1/U2 đọc
          // nghiêm ngặt thay `?? 0` (thiếu số đo nhánh = fail an toàn,
          // không bịa 0,00 V trong lý do pass).
          if (typeof uBranch !== 'number' || !Number.isFinite(uBranch) || Math.abs(v - uBranch) > 0.1) return { isPassed: false, reasonVi: `Vôn kế đọc ${formatViNumberTrimmed(v, 2)} V, không khớp điện áp bóng đèn đã nối (U = ${formatViNumberTrimmed(typeof uBranch === 'number' && Number.isFinite(uBranch) ? uBranch : 0, 2)} V)`, reasonKey: 'guard.wf13.s2c', reasonParams: { p0: v, p1: typeof uBranch === 'number' && Number.isFinite(uBranch) ? uBranch : 0 }, hintVi: 'Vôn kế cần bắc qua đúng 2 đầu bóng đèn đang đo' };
          const u1Raw = sockets[0].instanceState.branchVoltageV;
          const u2Raw = sockets[1].instanceState.branchVoltageV;
          if (typeof u1Raw !== 'number' || !Number.isFinite(u1Raw) || typeof u2Raw !== 'number' || !Number.isFinite(u2Raw)) return { isPassed: false, reasonVi: `Vôn kế đọc ${formatViNumberTrimmed(v, 2)} V, không khớp điện áp bóng đèn đã nối (U = ${formatViNumberTrimmed(uBranch, 2)} V)`, reasonKey: 'guard.wf13.s2c', reasonParams: { p0: v, p1: uBranch }, hintVi: 'Vôn kế cần bắc qua đúng 2 đầu bóng đèn đang đo' };
          const u1 = u1Raw;
          const u2 = u2Raw;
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
          // Vòng 71 (§2.6): vị ngữ trộn mẫu gọi hàm dùng chung
          // hasThreePhSamples (s3 kiểm tra lại cùng vị ngữ này) —
          // hành vi + key s1a–s1d giữ nguyên.
          if (!hasThreePhSamples(instances)) return { isPassed: false, reasonVi: `3 ống đang có pH: ${nums.map((p) => p.toFixed(2)).join(', ')} — cần đủ 1 axit (pH < 7), 1 trung tính (pH ≈ 7,00), 1 kiềm (pH > 7)`, reasonKey: 'guard.wf15.s1c', reasonParams: { p0: nums.map((p) => p.toFixed(2)).join(', ') }, hintVi: 'Chọn lại mẫu cho các ống: 1 ống Axit CH₃COOH, 1 ống Nước cất, 1 ống Kiềm NaOH' };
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
        instructionVi: 'Đối chiếu màu sắc của giấy pH với dải màu chuẩn: Đỏ cam (Axit pH 2,90), Xanh thẫm (Bazơ pH ~ 11), Vàng lục (Nước cất pH = 7). Nhúng ngập điện cực vào mẫu và bấm CAL hiệu chuẩn trước khi đọc số pH.',
        scientificConceptVi: 'Phân loại dung dịch theo thang đo: $\\text{pH} < 7$ (axit), $\\text{pH} = 7$ (trung tính), $\\text{pH} > 7$ (bazơ).',
        mathFormulaLatex: '$\\text{pH}_{\\text{axit}} = 2,90, \\quad \\text{pH}_{\\text{nuoc}} = 7.0, \\quad \\text{pH}_{\\text{bazo}} = 11.5$',
        requiredArchetypes: ['ph-meter','ph-indicator-strip','test-tube'],
        suggestedActionVi: 'So sánh màu với bảng màu chuẩn',
        validationGuard: (instances) => {
          // C-11/C-17 (Vòng 3): máy đo pH PHM-0001 (Vòng 3) dùng thân máy digital-multimeter
          // (theo đúng manifest của module HTML PHM: "proceduralArchetype": "digital-multimeter").
          // Guard chỉ kiểm tra "đã chọn đúng mẫu đo bằng nút preset trong module" — CHƯA phải
          // nhúng đầu dò vào mẫu thật, ghi rõ trong reason.
          const phm = instances.find((i) => i.assetId === 'OL3D-EQP-PHM-0001');
          if (!phm) return { isPassed: false, reasonVi: 'Chưa đặt máy đo pH lên bàn', reasonKey: 'guard.wf15.s3a', reasonParams: {}, hintVi: 'Đặt máy đo pH hiện số PHM-0001 lên bàn' };
          // Vòng 71 (§2.6, Q2 KÝ (b) điều kiện (2)): kiểm tra lại bước
          // 1 — preset khớp mà chưa chuẩn bị 3 ống mẫu là pass giả.
          // Lời pass preset trung thực (s3e) giữ nguyên (điều kiện (1)).
          if (!hasThreePhSamples(instances)) return { isPassed: false, reasonVi: 'Chưa chuẩn bị đủ 3 ống mẫu (axit / nước cất / kiềm) — làm xong bước 1 trước', reasonKey: 'guard.wf15.s3g', reasonParams: {}, hintVi: 'Đặt 3 ống nghiệm và chọn mẫu axit / nước cất / kiềm (bước 1) rồi đo lại' };
          const phReadyState = phMeterReady(instances);
          if (!phReadyState.immersed) return { isPassed: false, reasonVi: 'Điện cực pH chưa nhúng ngập vào mẫu — chưa đo được', reasonKey: 'guard.wf15.s3h', reasonParams: {}, hintVi: 'Bấm máy đo pH, bật nhúng điện cực vào mẫu' };
          if (!phReadyState.calibrated) return { isPassed: false, reasonVi: 'Máy đo pH chưa hiệu chuẩn điểm chuẩn 4,01 / 6,86 / 9,18 — số đọc chưa chuẩn', reasonKey: 'guard.wf15.s3i', reasonParams: {}, hintVi: 'Bấm phím CAL hiệu chuẩn trên máy đo pH' };
          const mode = phm.instanceState.multimeterMode as unknown as string;
          if (mode !== 'pH') return { isPassed: false, reasonVi: 'Máy đo pH chưa ở chế độ đo pH', reasonKey: 'guard.wf15.s3b', reasonParams: {}, hintVi: 'Bấm nút chọn mẫu đo trong module máy đo pH (Axit / Nước cất / Kiềm)' };
          const v = phm.instanceState.multimeterValue;
          if (typeof v !== 'number' || !Number.isFinite(v)) return { isPassed: false, reasonVi: 'Máy đo pH chưa có số đọc', reasonKey: 'guard.wf15.s3c', reasonParams: {}, hintVi: 'Bấm nút chọn mẫu đo trong module máy đo pH' };
          const presets = [2.9, 7.0, 11.5];
          const match = presets.find((p) => Math.abs(v - p) <= 0.05);
          if (match === undefined) return { isPassed: false, reasonVi: `Số đọc pH = ${formatViNumberTrimmed(v, 2)} không khớp mẫu nào (Axit 2,90 / Nước cất 7,00 / Kiềm 11,50)`, reasonKey: 'guard.wf15.s3d', reasonParams: { p0: v }, hintVi: 'Bấm nút chọn mẫu đo trong module máy đo pH' };
          const label = match === 2.9 ? 'Axit CH₃COOH' : match === 7.0 ? 'Nước cất (trung tính)' : 'Dung dịch Kiềm';
          return { isPassed: true, reasonVi: `Điện cực đã nhúng ngập mẫu và đã hiệu chuẩn — pH = ${formatViNumberTrimmed(v, 2)} (${label}; mẫu chọn bằng nút preset, thao tác nhúng + hiệu chuẩn là điều kiện đo thật)`, reasonKey: 'guard.wf15.s3e', reasonParams: { p0: label, p1: v } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-16: ĐỘNG NĂNG, THẾ NĂNG (KHTN 9 Bài 2, đợt 2 27/12/2026)
  // Tái dùng bố trí/thả bi cổng quang của WF-04; năng lượng tính từ
  // Δt đo thật + hình học máng qua lõi mechanicalEnergy một nguồn.
  // =========================================================================
  'WF-16': {
    workflowId: 'WF-16',
    titleVi: 'Động năng, thế năng của viên bi lăn trên máng nghiêng',
    titleEn: 'Kinetic and potential energy of a ball rolling down an inclined track',
    curriculumLessonVi: 'KHTN 9 · Bài 2: Động năng. Thế năng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Thả viên bi thép 33 g trên máng nghiêng, hai cổng quang đo Δt để tính tốc độ trung bình, từ đó tính động năng $W_đ = \\frac{1}{2}mv^2$ và độ giảm thế năng $\\Delta W_t = mg\\Delta h$.',
    targetCompetenciesVi: ['Đo tốc độ bằng cổng quang', 'Tính động năng và thế năng từ số đo', 'Phân biệt tốc độ trung bình với tốc độ tức thời'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF16-STEP-01',
        titleVi: 'Bước 1: Bố trí máng nghiêng, 2 cổng quang và viên bi',
        titleEn: 'Step 1: Set up the inclined track, 2 photogates and the ball',
        instructionVi: 'Thiết bị đã bố trí sẵn trên bàn: máng nghiêng, cổng quang A/B kẹp đúng khấc (s = 0,50 m), viên bi thép tại điểm thả, cân và thước bên cạnh.',
        scientificConceptVi: 'Thế năng trọng trường $W_t = mgh$ phụ thuộc khối lượng và độ cao; động năng $W_đ = \\frac{1}{2}mv^2$ phụ thuộc khối lượng và tốc độ.',
        mathFormulaLatex: '$W_t = mgh, \\quad W_đ = \\frac{1}{2}mv^2$',
        requiredArchetypes: ['inclined-track', 'photogate-sensor', 'solid-sphere'],
        suggestedActionVi: 'Kiểm tra bi ở điểm thả, 2 cổng đúng khấc A/B',
        validationGuard: (instances, topology) =>
          EXPERIMENT_WORKFLOWS['WF-04'].steps[0].validationGuard(instances, topology),
      },
      {
        stepIndex: 2,
        stepId: 'WF16-STEP-02',
        titleVi: 'Bước 2: Thả bi và ghi Δt bằng cổng quang',
        titleEn: 'Step 2: Release the ball and record Δt with the photogates',
        instructionVi: 'Nhấn nút Thả bi trên máng; hai cổng tự ghi t_A, t_B và Δt.',
        scientificConceptVi: 'Tốc độ trung bình giữa hai cổng $v = s/\\Delta t$ là số đo thật để tính động năng.',
        mathFormulaLatex: '$v = \\frac{s}{\\Delta t}$',
        requiredArchetypes: ['inclined-track', 'photogate-sensor'],
        suggestedActionVi: 'Nhấn nút Thả bi trên máng',
        validationGuard: (instances, topology) =>
          EXPERIMENT_WORKFLOWS['WF-04'].steps[1].validationGuard(instances, topology),
      },
      {
        stepIndex: 3,
        stepId: 'WF16-STEP-03',
        titleVi: 'Bước 3: Tính động năng và độ giảm thế năng',
        titleEn: 'Step 3: Compute kinetic energy and potential-energy drop',
        instructionVi: 'Từ Δt đo được, tính v trung bình, $W_đ = \\frac{1}{2}mv^2$ (m = 33 g) và $\\Delta W_t = mg\\Delta h$ từ điểm thả tới cổng B.',
        scientificConceptVi: 'Bi lăn còn có động năng quay và v ở đây là tốc độ trung bình giữa hai cổng, nên $W_đ$ tịnh tiến nhỏ hơn $\\Delta W_t$ — chênh lệch không phải số đo sai.',
        mathFormulaLatex: '$W_đ = \\frac{1}{2}mv^2, \\quad \\Delta W_t = mg\\Delta h$',
        requiredArchetypes: ['inclined-track', 'solid-sphere'],
        suggestedActionVi: 'Thả bi qua hai cổng rồi đọc Wđ và ΔWt',
        validationGuard: (instances) => {
          const track = instances.find((i) => i.assetId.includes('TRK') || i.assetId.includes('RAL'));
          const breaks = track?.instanceState.photogateBreakTimeS;
          const tA = breaks?.A; const tB = breaks?.B;
          if (!track || tA == null || tB == null || !(Number(tB) > Number(tA))) {
            return { isPassed: false, reasonVi: 'Chưa có Δt hợp lệ từ cổng quang — thả bi qua hai cổng trước', reasonKey: 'guard.wf16.s3a', reasonParams: {}, hintVi: 'Nhấn nút Thả bi trên máng' };
          }
          const gateA = findPhotogateOnTrack(instances, track, 'photogate-notch-A');
          const gateB = findPhotogateOnTrack(instances, track, 'photogate-notch-B');
          const spacingM = gateA && gateB ? measureGateSpacingM(gateA, gateB, track) : PHOTOGATE_NOTCH_B_X_M - PHOTOGATE_NOTCH_A_X_M;
          const e = mechanicalEnergyFromPhotogate({ deltaTS: Number(tB) - Number(tA), spacingM, gravityMps2: getGravityMps2() });
          if (!e) return { isPassed: false, reasonVi: 'Chưa có Δt hợp lệ từ cổng quang — thả bi qua hai cổng trước', reasonKey: 'guard.wf16.s3a', reasonParams: {}, hintVi: 'Nhấn nút Thả bi trên máng' };
          const v = Number(e.velocityAvgMps.toFixed(2));
          const wdMj = Number((e.kineticTranslationalJ * 1000).toFixed(1));
          const wtMj = Number((e.potentialDropJ * 1000).toFixed(1));
          const dhCm = Number((e.heightDropM * 100).toFixed(1));
          return { isPassed: true, reasonVi: `v trung bình = ${formatViNumberTrimmed(v, 2)} m/s, Wđ = ½mv² = ${formatViNumberTrimmed(wdMj, 1)} mJ (m = 33 g); Δh thả→B = ${formatViNumberTrimmed(dhCm, 1)} cm, ΔWt = mgΔh = ${formatViNumberTrimmed(wtMj, 1)} mJ. Wđ nhỏ hơn ΔWt vì v là tốc độ trung bình giữa hai cổng và bi lăn còn động năng quay`, reasonKey: 'guard.wf16.s3b', reasonParams: { p0: v, p1: wdMj, p2: dhCm, p3: wtMj } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-17: CƠ NĂNG (KHTN 9 Bài 3, đợt 2 27/12/2026)
  // =========================================================================
  'WF-17': {
    workflowId: 'WF-17',
    titleVi: 'Cơ năng và sự chuyển hóa thế năng thành động năng',
    titleEn: 'Mechanical energy and conversion of potential to kinetic energy',
    curriculumLessonVi: 'KHTN 9 · Bài 3: Cơ năng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'So sánh cơ năng của viên bi tại điểm thả (toàn thế năng) với động năng khi lăn xuống máng, đo bằng cổng quang.',
    targetCompetenciesVi: ['Cơ năng W = Wđ + Wt', 'Chuyển hóa thế năng thành động năng', 'Cơ năng không tự tăng'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF17-STEP-01',
        titleVi: 'Bước 1: Bố trí máng nghiêng, 2 cổng quang và viên bi',
        titleEn: 'Step 1: Set up the inclined track, 2 photogates and the ball',
        instructionVi: 'Thiết bị đã bố trí sẵn: máng, cổng A/B đúng khấc, bi tại điểm thả (Wđ = 0, cơ năng toàn là thế năng).',
        scientificConceptVi: 'Cơ năng $W = W_đ + W_t$; tại điểm thả bi đứng yên nên $W = W_t$.',
        mathFormulaLatex: '$W = W_đ + W_t$',
        requiredArchetypes: ['inclined-track', 'photogate-sensor', 'solid-sphere'],
        suggestedActionVi: 'Kiểm tra bi ở điểm thả, 2 cổng đúng khấc A/B',
        validationGuard: (instances, topology) =>
          EXPERIMENT_WORKFLOWS['WF-04'].steps[0].validationGuard(instances, topology),
      },
      {
        stepIndex: 2,
        stepId: 'WF17-STEP-02',
        titleVi: 'Bước 2: Thả bi và ghi Δt bằng cổng quang',
        titleEn: 'Step 2: Release the ball and record Δt with the photogates',
        instructionVi: 'Nhấn nút Thả bi; thế năng giảm dần, động năng tăng dần khi bi lăn xuống.',
        scientificConceptVi: 'Chuyển hóa năng lượng: $W_t$ giảm, $W_đ$ tăng.',
        mathFormulaLatex: '$W_t \\to W_đ$',
        requiredArchetypes: ['inclined-track', 'photogate-sensor'],
        suggestedActionVi: 'Nhấn nút Thả bi trên máng',
        validationGuard: (instances, topology) =>
          EXPERIMENT_WORKFLOWS['WF-04'].steps[1].validationGuard(instances, topology),
      },
      {
        stepIndex: 3,
        stepId: 'WF17-STEP-03',
        titleVi: 'Bước 3: So sánh cơ năng trước và sau',
        titleEn: 'Step 3: Compare mechanical energy before and after',
        instructionVi: 'Đối chiếu cơ năng tại điểm thả với động năng (tịnh tiến + quay) theo v trung bình giữa hai cổng.',
        scientificConceptVi: 'Cơ năng không tự tăng; phần chênh gồm động năng quay của bi lăn và việc v đo là tốc độ trung bình, chưa phải tốc độ tại cổng B. Ma sát thật ngoài đời còn làm cơ năng giảm thêm — mô hình máng này chưa đo ma sát.',
        mathFormulaLatex: '$W_{sau} \\le W_{trước}$',
        requiredArchetypes: ['inclined-track', 'solid-sphere'],
        suggestedActionVi: 'Thả bi qua hai cổng rồi đọc so sánh cơ năng',
        validationGuard: (instances) => {
          const track = instances.find((i) => i.assetId.includes('TRK') || i.assetId.includes('RAL'));
          const breaks = track?.instanceState.photogateBreakTimeS;
          const tA = breaks?.A; const tB = breaks?.B;
          if (!track || tA == null || tB == null || !(Number(tB) > Number(tA))) {
            return { isPassed: false, reasonVi: 'Chưa có Δt hợp lệ từ cổng quang — thả bi qua hai cổng trước', reasonKey: 'guard.wf17.s3a', reasonParams: {}, hintVi: 'Nhấn nút Thả bi trên máng' };
          }
          const gateA = findPhotogateOnTrack(instances, track, 'photogate-notch-A');
          const gateB = findPhotogateOnTrack(instances, track, 'photogate-notch-B');
          const spacingM = gateA && gateB ? measureGateSpacingM(gateA, gateB, track) : PHOTOGATE_NOTCH_B_X_M - PHOTOGATE_NOTCH_A_X_M;
          const e = mechanicalEnergyFromPhotogate({ deltaTS: Number(tB) - Number(tA), spacingM, gravityMps2: getGravityMps2() });
          if (!e) return { isPassed: false, reasonVi: 'Chưa có Δt hợp lệ từ cổng quang — thả bi qua hai cổng trước', reasonKey: 'guard.wf17.s3a', reasonParams: {}, hintVi: 'Nhấn nút Thả bi trên máng' };
          if (e.kineticTotalAvgJ > e.mechanicalAtReleaseJ * 1.02) {
            return { isPassed: false, reasonVi: 'Động năng tính được lớn hơn cơ năng ban đầu — số đo Δt bất thường, thả lại', reasonKey: 'guard.wf17.s3c', reasonParams: {}, hintVi: 'Thả lại viên bi và kiểm tra hai cổng đúng khấc' };
          }
          const w0 = Number((e.mechanicalAtReleaseJ * 1000).toFixed(1));
          const wd = Number((e.kineticTranslationalJ * 1000).toFixed(1));
          const wq = Number((e.kineticRotationalJ * 1000).toFixed(1));
          return { isPassed: true, reasonVi: `Cơ năng tại điểm thả W = Wt = ${formatViNumberTrimmed(w0, 1)} mJ; khi lăn xuống Wđ tịnh tiến = ${formatViNumberTrimmed(wd, 1)} mJ + động năng quay = ${formatViNumberTrimmed(wq, 1)} mJ (theo v trung bình giữa hai cổng). Thế năng đã chuyển hóa thành động năng, cơ năng không tự tăng`, reasonKey: 'guard.wf17.s3b', reasonParams: { p0: w0, p1: wd, p2: wq } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-18: NĂNG LƯỢNG DÒNG ĐIỆN, CÔNG SUẤT ĐIỆN (KHTN 9 Bài 13)
  // Tái dùng mạch đèn WF-05 đã reconcile; P = U·I từ U/I nhánh đèn.
  // Chưa có định mức bóng trong catalog nên không chấm quá định mức.
  // =========================================================================
  'WF-18': {
    workflowId: 'WF-18',
    titleVi: 'Công suất điện và điện năng của bóng đèn',
    titleEn: 'Electric power and electrical energy of a lamp',
    curriculumLessonVi: 'KHTN 9 · Bài 13: Năng lượng của dòng điện, công suất điện (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Mắc mạch đèn có khóa K, ampe kế nối tiếp, vôn kế song song; tính công suất $P = UI$ và điện năng $A = Pt$.',
    targetCompetenciesVi: ['Mắc ampe kế/vôn kế đúng cách', 'Tính P = UI từ số đo', 'Tính điện năng A = Pt và đổi ra kWh'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF18-STEP-01',
        titleVi: 'Bước 1: Mắc ampe kế nối tiếp, vôn kế song song với bóng đèn',
        titleEn: 'Step 1: Connect ammeter in series, voltmeter in parallel with the lamp',
        instructionVi: 'Thiết bị đã bố trí sẵn trên bàn. Nối dây: PSU(+) → khóa K → ampe kế → bóng đèn → PSU(−); vôn kế nối qua hai đầu bóng đèn. Khóa K để mở khi nối dây.',
        scientificConceptVi: 'Công suất điện $P = UI$ cần U trên tải và I qua tải đo đúng vị trí.',
        mathFormulaLatex: '$P = U \\cdot I$',
        requiredArchetypes: ['optical-power-supply', 'switch-spst', 'digital-multimeter', 'incandescent-lamp-socket'],
        suggestedActionVi: 'Nối dây mạch đèn, ampe kế nối tiếp, vôn kế song song bóng',
        validationGuard: (instances, topology) => {
          const a = EXPERIMENT_WORKFLOWS['WF-05'].steps[1].validationGuard(instances, topology);
          if (!a.isPassed) return a;
          return EXPERIMENT_WORKFLOWS['WF-05'].steps[2].validationGuard(instances, topology);
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF18-STEP-02',
        titleVi: 'Bước 2: Đóng khóa K, bật nguồn, đọc U và I',
        titleEn: 'Step 2: Close switch K, turn on supply, read U and I',
        instructionVi: 'Đóng khóa K, bật nguồn PSU chọn nấc điện áp, bóng sáng, đọc U trên bóng và I qua bóng.',
        scientificConceptVi: 'Đèn sáng mạnh/yếu theo công suất thật $P = UI$ của nó.',
        mathFormulaLatex: '$U = IR_{bóng}$',
        requiredArchetypes: ['switch-spst', 'incandescent-lamp-socket'],
        suggestedActionVi: 'Đóng khóa K và bật nguồn PSU',
        validationGuard: (instances, topology) =>
          EXPERIMENT_WORKFLOWS['WF-05'].steps[3].validationGuard(instances, topology),
      },
      {
        stepIndex: 3,
        stepId: 'WF18-STEP-03',
        titleVi: 'Bước 3: Tính công suất P và điện năng A',
        titleEn: 'Step 3: Compute power P and electrical energy A',
        instructionVi: 'Tính $P = UI$ của bóng, điện năng trong 60 giây $A = P \\cdot 60$ và điện năng trong 1 giờ đổi ra kWh.',
        scientificConceptVi: 'Điện năng $A = Pt$; 1 kWh là điện năng của thiết bị 1 kW dùng trong 1 giờ.',
        mathFormulaLatex: '$P = UI, \\quad A = Pt$',
        requiredArchetypes: ['incandescent-lamp-socket', 'digital-multimeter'],
        suggestedActionVi: 'Đọc P và A tính từ U, I của bóng đèn',
        validationGuard: (instances, topology) => {
          const closed = EXPERIMENT_WORKFLOWS['WF-05'].steps[3].validationGuard(instances, topology);
          if (!closed.isPassed) return closed;
          const lamp = instances.find((i) => i.assetId === 'OL3D-EQP-SOC-0001');
          const u = lamp?.instanceState.branchVoltageV;
          const i = lamp?.instanceState.branchCurrentA;
          if (typeof u !== 'number' || typeof i !== 'number' || !(u > 0) || !(i > 0)) {
            return { isPassed: false, reasonVi: 'Chưa có U, I của bóng đèn từ mạch — đóng khóa K, bật nguồn trước', reasonKey: 'guard.wf18.s3a', reasonParams: {}, hintVi: 'Đóng khóa K, bật nguồn PSU cho bóng sáng' };
          }
          const pW = u * i;
          const a60J = pW * 60;
          const kwh = pW / 1000;
          const p0 = Number(u.toFixed(2)); const p1 = Number(i.toFixed(2));
          const p2 = Number(pW.toFixed(2)); const p3 = Number(a60J.toFixed(0));
          const p4 = Number(kwh.toFixed(4));
          return { isPassed: true, reasonVi: `U bóng = ${formatViNumberTrimmed(p0, 2)} V, I = ${formatViNumberTrimmed(p1, 2)} A → P = UI = ${formatViNumberTrimmed(p2, 2)} W; điện năng trong 60 s A = Pt = ${formatViNumberTrimmed(p3, 0)} J; dùng liên tục 1 giờ tốn ${formatViNumberTrimmed(p4, 4)} kWh (R bóng 12 Ω là giả định mô phỏng, chưa có định mức bóng để chấm quá tải)`, reasonKey: 'guard.wf18.s3b', reasonParams: { p0, p1, p2, p3, p4 } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-19: CẢM ỨNG ĐIỆN TỪ (KHTN 9 Bài 14, đợt 2 27/12/2026)
  // Một nguồn ℰ = −N·kΦ·v qua lõi inductionCore; kΦ là giả định mô hình.
  // =========================================================================
  'WF-19': {
    workflowId: 'WF-19',
    titleVi: 'Hiện tượng cảm ứng điện từ với cuộn dây và nam châm',
    titleEn: 'Electromagnetic induction with a coil and magnet',
    curriculumLessonVi: 'KHTN 9 · Bài 14: Cảm ứng điện từ. Tạo dòng điện xoay chiều (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Cuộn dây 500 vòng có 2 LED ngược cực và điện kế: nam châm đứng yên không có dòng cảm ứng, đưa vào/rút ra nhanh LED sáng đổi màu theo chiều.',
    targetCompetenciesVi: ['Điều kiện xuất hiện dòng điện cảm ứng', 'Chiều dòng cảm ứng đổi theo chiều biến thiên từ thông', 'ℰ tỉ lệ với tốc độ biến thiên từ thông'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF19-STEP-01',
        titleVi: 'Bước 1: Nam châm đứng yên — không có dòng cảm ứng',
        titleEn: 'Step 1: Magnet stationary — no induced current',
        instructionVi: 'Thiết bị đã bố trí sẵn: cuộn dây và điện kế trên bàn. Giữ nam châm đứng yên (vận tốc 0), quan sát hai LED tắt, kim điện kế ở 0.',
        scientificConceptVi: 'Từ thông không biến thiên thì $\\mathcal{E} = -N\\Delta\\Phi/\\Delta t = 0$.',
        mathFormulaLatex: '$\\Delta\\Phi = 0 \\implies \\mathcal{E} = 0$',
        requiredArchetypes: ['induction-coil-led', 'galvanometer'],
        suggestedActionVi: 'Giữ nam châm đứng yên, quan sát LED và điện kế',
        validationGuard: (instances) => {
          const coil = instances.find((i) => i.assetId === 'OL3D-EQP-COIL-0001');
          const galv = instances.find((i) => i.assetId === 'OL3D-EQP-GLV-0001');
          if (!coil || !galv) return { isPassed: false, reasonVi: 'Cần cuộn dây và điện kế trên bàn', reasonKey: 'guard.wf19.s1a', reasonParams: {}, hintVi: 'Đặt cuộn dây cảm ứng và điện kế lên bàn' };
          const v = coil.instanceState.magnetSpeedCmS ?? 0;
          if (Math.abs(v) > 5) return { isPassed: false, reasonVi: 'Nam châm đang chuyển động — đưa vận tốc về 0 để kiểm tra trường hợp đứng yên', reasonKey: 'guard.wf19.s1b', reasonParams: {}, hintVi: 'Kéo thanh trượt vận tốc nam châm về 0 hoặc bấm nút nam châm đứng yên' };
          return { isPassed: true, reasonVi: 'Nam châm đứng yên: từ thông không biến thiên, ℰ = 0, hai LED tắt, không có dòng điện cảm ứng', reasonKey: 'guard.wf19.s1c', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF19-STEP-02',
        titleVi: 'Bước 2: Đưa nam châm vào cuộn dây thật nhanh',
        titleEn: 'Step 2: Push the magnet into the coil quickly',
        instructionVi: 'Đưa nam châm vào lòng cuộn dây nhanh (vận tốc ít nhất 45 cm/s bằng thanh trượt hoặc nút đưa nam châm lại gần), quan sát LED đỏ sáng.',
        scientificConceptVi: 'Từ thông tăng, suất điện động cảm ứng $\\mathcal{E} = -N\\Delta\\Phi/\\Delta t$ đủ lớn làm LED đỏ sáng.',
        mathFormulaLatex: '$\\mathcal{E} = -N\\frac{\\Delta\\Phi}{\\Delta t}$',
        requiredArchetypes: ['induction-coil-led'],
        suggestedActionVi: 'Đưa nam châm vào cuộn dây thật nhanh',
        validationGuard: (instances) => {
          const coil = instances.find((i) => i.assetId === 'OL3D-EQP-COIL-0001');
          if (!coil) return { isPassed: false, reasonVi: 'Cần cuộn dây và điện kế trên bàn', reasonKey: 'guard.wf19.s1a', reasonParams: {}, hintVi: 'Đặt cuộn dây cảm ứng và điện kế lên bàn' };
          const v = coil.instanceState.magnetSpeedCmS ?? 0;
          const r = inductionFromMagnetSpeedCmS(v);
          if (v <= 5) return { isPassed: false, reasonVi: 'Nam châm chưa đưa vào — tăng vận tốc đưa vào thật nhanh', reasonKey: 'guard.wf19.s2a', reasonParams: {}, hintVi: 'Kéo thanh trượt vận tốc nam châm lên ít nhất 45 cm/s' };
          if (r.led !== 'red') { const p0 = Number(Math.abs(r.emfV).toFixed(2)); return { isPassed: false, reasonVi: `Đưa vào còn chậm: |ℰ| = ${formatViNumberTrimmed(p0, 2)} V chưa đủ ngưỡng sáng LED 1,65 V — đưa nhanh hơn`, reasonKey: 'guard.wf19.s2b', reasonParams: { p0 }, hintVi: 'Tăng vận tốc đưa nam châm vào lên ít nhất 45 cm/s' }; }
          const p0 = Number(v.toFixed(0)); const p1 = Number(Math.abs(r.emfV).toFixed(2));
          return { isPassed: true, reasonVi: `Đưa nam châm vào với v = ${formatViNumberTrimmed(p0, 0)} cm/s: từ thông tăng, |ℰ| = ${formatViNumberTrimmed(p1, 2)} V, LED đỏ sáng (ℰ tính theo lõi mô hình N = 500 vòng, hệ số từ thông là giả định)`, reasonKey: 'guard.wf19.s2c', reasonParams: { p0, p1 } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF19-STEP-03',
        titleVi: 'Bước 3: Rút nam châm ra thật nhanh — dòng đổi chiều',
        titleEn: 'Step 3: Pull the magnet out quickly — current reverses',
        instructionVi: 'Rút nam châm ra xa cuộn dây nhanh (vận tốc âm, độ lớn ít nhất 45 cm/s), quan sát LED xanh sáng thay LED đỏ.',
        scientificConceptVi: 'Từ thông giảm, chiều dòng điện cảm ứng đổi ngược so với khi đưa vào.',
        mathFormulaLatex: '$\\Delta\\Phi < 0 \\implies \\mathcal{E}$ đổi dấu',
        requiredArchetypes: ['induction-coil-led'],
        suggestedActionVi: 'Rút nam châm ra xa cuộn dây thật nhanh',
        validationGuard: (instances) => {
          const coil = instances.find((i) => i.assetId === 'OL3D-EQP-COIL-0001');
          if (!coil) return { isPassed: false, reasonVi: 'Cần cuộn dây và điện kế trên bàn', reasonKey: 'guard.wf19.s1a', reasonParams: {}, hintVi: 'Đặt cuộn dây cảm ứng và điện kế lên bàn' };
          const v = coil.instanceState.magnetSpeedCmS ?? 0;
          const r = inductionFromMagnetSpeedCmS(v);
          if (v >= -5) return { isPassed: false, reasonVi: 'Nam châm chưa rút ra — kéo vận tốc xuống âm thật nhanh', reasonKey: 'guard.wf19.s3a', reasonParams: {}, hintVi: 'Kéo thanh trượt vận tốc nam châm xuống ít nhất −45 cm/s' };
          if (r.led !== 'green') { const p0 = Number(Math.abs(r.emfV).toFixed(2)); return { isPassed: false, reasonVi: `Rút ra còn chậm: |ℰ| = ${formatViNumberTrimmed(p0, 2)} V chưa đủ ngưỡng sáng LED 1,65 V — rút nhanh hơn`, reasonKey: 'guard.wf19.s3b', reasonParams: { p0 }, hintVi: 'Giảm vận tốc nam châm xuống ít nhất −45 cm/s' }; }
          const p0 = Number(Math.abs(v).toFixed(0)); const p1 = Number(Math.abs(r.emfV).toFixed(2));
          return { isPassed: true, reasonVi: `Rút nam châm ra với |v| = ${formatViNumberTrimmed(p0, 0)} cm/s: từ thông giảm, |ℰ| = ${formatViNumberTrimmed(p1, 2)} V, LED xanh sáng — dòng điện cảm ứng đã đổi chiều so với khi đưa vào`, reasonKey: 'guard.wf19.s3c', reasonParams: { p0, p1 } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-20: NHẬN BIẾT DỤNG CỤ, HÓA CHẤT, AN TOÀN (KHTN 9 Bài 1, đợt 3B)
  // Kéo thả thật: dụng cụ đo vào khay giữa bàn, hóa chất xa đèn cồn.
  // =========================================================================
  'WF-20': {
    workflowId: 'WF-20',
    titleVi: 'Nhận biết dụng cụ đo, hóa chất và quy tắc an toàn',
    titleEn: 'Recognising measuring instruments, chemicals and safety rules',
    curriculumLessonVi: 'KHTN 9 · Bài 1: Nhận biết dụng cụ, hóa chất. Thuyết trình (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Phân loại dụng cụ trên bàn: kéo 5 dụng cụ đo (cân, ống đong, lực kế, thước, nhiệt kế) vào khay giữa bàn và giữ lọ hóa chất cách xa đèn cồn.',
    targetCompetenciesVi: ['Nhận biết dụng cụ đo và đại lượng đo', 'Phân biệt dụng cụ đo với hóa chất/nguồn nhiệt', 'An toàn: hóa chất xa nguồn nhiệt'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF20-STEP-01',
        titleVi: 'Bước 1: Kéo dụng cụ đo vào khay giữa bàn',
        titleEn: 'Step 1: Drag the measuring instruments into the centre tray',
        instructionVi: 'Thiết bị đã bố trí sẵn quanh bàn. Kéo cân điện tử, ống đong, lực kế, thước thẳng và nhiệt kế vào vùng khay giữa bàn.',
        scientificConceptVi: 'Dụng cụ đo cho số đo kèm đơn vị: cân đo khối lượng, ống đong đo thể tích, lực kế đo lực, thước đo độ dài, nhiệt kế đo nhiệt độ.',
        mathFormulaLatex: '$\\text{số đo} = \\text{giá trị} + \\text{đơn vị}$',
        requiredArchetypes: ['electronic-balance', 'graduated-cylinder', 'spring-dynamometer', 'ruler-30', 'thermometer'],
        suggestedActionVi: 'Kéo 5 dụng cụ đo vào khay giữa bàn',
        validationGuard: (instances) => {
          const pts = instances.map((i) => ({ assetId: i.assetId, xM: i.transform.positionM[0], zM: i.transform.positionM[2] }));
          const r = evaluateLabIntro(pts);
          if (r.measuringInTray.length < 5) {
            const p0 = r.measuringInTray.length;
            return { isPassed: false, reasonVi: `Mới có ${formatViNumberTrimmed(p0, 0)}/5 dụng cụ đo trong khay giữa bàn — kéo đủ cân, ống đong, lực kế, thước, nhiệt kế vào khay`, reasonKey: 'guard.wf20.s1a', reasonParams: { p0 }, hintVi: 'Kéo từng dụng cụ đo vào vùng giữa bàn' };
          }
          return { isPassed: true, reasonVi: 'Đủ 5 dụng cụ đo trong khay: cân (khối lượng), ống đong (thể tích), lực kế (lực), thước (độ dài), nhiệt kế (nhiệt độ)', reasonKey: 'guard.wf20.s1b', reasonParams: {} };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF20-STEP-02',
        titleVi: 'Bước 2: Giữ lọ hóa chất cách xa đèn cồn',
        titleEn: 'Step 2: Keep the chemical bottle away from the alcohol burner',
        instructionVi: 'Kéo lọ muối NaCl ra xa đèn cồn ít nhất 0,50 m trên bàn (quy ước an toàn của bài).',
        scientificConceptVi: 'Hóa chất để xa nguồn nhiệt tránh cháy, nổ, bay hơi và nhiễm bẩn; đọc nhãn trước khi dùng.',
        mathFormulaLatex: '$d_{\\text{hóa chất} - \\text{đèn cồn}} \\ge 0{,}50\\ \\text{m}$',
        requiredArchetypes: ['chemical-sample', 'alcohol-burner'],
        suggestedActionVi: 'Kéo lọ hóa chất ra xa đèn cồn',
        validationGuard: (instances) => {
          const pts = instances.map((i) => ({ assetId: i.assetId, xM: i.transform.positionM[0], zM: i.transform.positionM[2] }));
          const r = evaluateLabIntro(pts);
          if (r.chemicalHeatDistanceM === null) {
            return { isPassed: false, reasonVi: 'Cần lọ hóa chất và đèn cồn trên bàn', reasonKey: 'guard.wf20.s2a', reasonParams: {}, hintVi: 'Đặt lọ NaCl và đèn cồn lên bàn' };
          }
          const p0 = Number(r.chemicalHeatDistanceM.toFixed(2));
          if (!r.chemicalSafe) {
            return { isPassed: false, reasonVi: `Lọ hóa chất mới cách đèn cồn ${formatViNumberTrimmed(p0, 2)} m, chưa đủ 0,50 m an toàn — kéo ra xa hơn`, reasonKey: 'guard.wf20.s2b', reasonParams: { p0 }, hintVi: 'Kéo lọ NaCl ra xa đèn cồn' };
          }
          return { isPassed: true, reasonVi: `Lọ hóa chất cách đèn cồn ${formatViNumberTrimmed(p0, 2)} m, đạt khoảng cách an toàn của bài`, reasonKey: 'guard.wf20.s2c', reasonParams: { p0 } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-21: LĂNG KÍNH, TÁN SẮC (KHTN 9 Bài 7, đợt 3B)
  // Lõi prismOptics một nguồn: D = i1 + i2 − A, A = 60°, n = 1,52.
  // =========================================================================
  'WF-21': {
    workflowId: 'WF-21',
    titleVi: 'Lăng kính: đo góc lệch và tán sắc ánh sáng trắng',
    titleEn: 'Prism: measuring deviation and dispersion of white light',
    curriculumLessonVi: 'KHTN 9 · Bài 7: Lăng kính (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Xoay lăng kính A = 60° thay đổi góc tới i₁, đo góc lệch D = i₁ + i₂ − A theo lõi Snell hai mặt và quan sát tán sắc đỏ–tím.',
    targetCompetenciesVi: ['Đo góc lệch qua lăng kính', 'Tìm góc lệch cực tiểu', 'Tia tím lệch nhiều hơn tia đỏ'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF21-STEP-01',
        titleVi: 'Bước 1: Đặt góc tới 45° và đọc góc lệch',
        titleEn: 'Step 1: Set incidence 45° and read the deviation',
        instructionVi: 'Lăng kính đã bố trí sẵn trên bàn. Xoay giá lăng kính đặt góc tới i₁ trong khoảng 43°–47°, đọc góc lệch D.',
        scientificConceptVi: 'Khúc xạ ở hai mặt lăng kính: $D = i_1 + i_2 - A$ với A = 60°, n = 1,52.',
        mathFormulaLatex: '$D = i_1 + i_2 - A$',
        requiredArchetypes: ['optical-prism'],
        suggestedActionVi: 'Xoay lăng kính đặt góc tới khoảng 45°',
        validationGuard: (instances) => {
          const prm = instances.find((i) => i.assetId === 'OL3D-EQP-PRM-0001');
          if (!prm) return { isPassed: false, reasonVi: 'Cần lăng kính trên bàn', reasonKey: 'guard.wf21.s1a', reasonParams: {}, hintVi: 'Đặt lăng kính lên bàn' };
          const i1 = prm.instanceState.incidentAngleDeg ?? 45;
          const r = prismRay(i1);
          if (!r || r.deviationDeg === null) {
            return { isPassed: false, reasonVi: 'Góc tới quá nhỏ: tia bị phản xạ toàn phần ở mặt thứ hai, không có tia ló — tăng góc tới', reasonKey: 'guard.wf21.s1b', reasonParams: {}, hintVi: 'Xoay lăng kính tăng góc tới lên khoảng 45°' };
          }
          if (i1 < 43 || i1 > 47) {
            const p0 = Number(i1.toFixed(0));
            return { isPassed: false, reasonVi: `Góc tới đang là ${formatViNumberTrimmed(p0, 0)}°, chưa trong khoảng 43°–47° của bước đo này`, reasonKey: 'guard.wf21.s1c', reasonParams: { p0 }, hintVi: 'Xoay giá lăng kính về góc tới khoảng 45°' };
          }
          const p0 = Number(i1.toFixed(0)); const p1 = Number(r.deviationDeg.toFixed(1));
          return { isPassed: true, reasonVi: `i₁ = ${formatViNumberTrimmed(p0, 0)}° cho góc lệch D = ${formatViNumberTrimmed(p1, 1)}° (lõi Snell hai mặt, A = 60°, n = 1,52)`, reasonKey: 'guard.wf21.s1d', reasonParams: { p0, p1 } };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF21-STEP-02',
        titleVi: 'Bước 2: Xoay tìm góc lệch cực tiểu',
        titleEn: 'Step 2: Rotate to find minimum deviation',
        instructionVi: 'Xoay lăng kính chậm qua lại để D nhỏ nhất; D cực tiểu khi i₁ = i₂, khoảng 38,9° với lăng kính này.',
        scientificConceptVi: 'Góc lệch cực tiểu $D_{min} = 2\\arcsin(n\\sin(A/2)) - A$.',
        mathFormulaLatex: '$D_{min} = 2\\arcsin\\left(n\\sin\\frac{A}{2}\\right) - A$',
        requiredArchetypes: ['optical-prism'],
        suggestedActionVi: 'Xoay lăng kính tới khi góc lệch nhỏ nhất',
        validationGuard: (instances) => {
          const prm = instances.find((i) => i.assetId === 'OL3D-EQP-PRM-0001');
          if (!prm) return { isPassed: false, reasonVi: 'Cần lăng kính trên bàn', reasonKey: 'guard.wf21.s1a', reasonParams: {}, hintVi: 'Đặt lăng kính lên bàn' };
          const i1 = prm.instanceState.incidentAngleDeg ?? 45;
          const r = prismRay(i1);
          if (!r || r.deviationDeg === null) {
            return { isPassed: false, reasonVi: 'Góc tới quá nhỏ: tia bị phản xạ toàn phần ở mặt thứ hai, không có tia ló — tăng góc tới', reasonKey: 'guard.wf21.s1b', reasonParams: {}, hintVi: 'Xoay lăng kính tăng góc tới lên khoảng 45°' };
          }
          const dMin = prismMinDeviationDeg();
          const p0 = Number(r.deviationDeg.toFixed(1)); const p1 = Number(dMin.toFixed(1));
          if (r.deviationDeg > dMin + 0.3) {
            return { isPassed: false, reasonVi: `D đang là ${formatViNumberTrimmed(p0, 1)}°, còn lớn hơn D cực tiểu ${formatViNumberTrimmed(p1, 1)}° — xoay tiếp về phía góc tới khoảng 49°–50°`, reasonKey: 'guard.wf21.s2a', reasonParams: { p0, p1 }, hintVi: 'Xoay lăng kính về góc tới khoảng 49°–50°' };
          }
          return { isPassed: true, reasonVi: `D = ${formatViNumberTrimmed(p0, 1)}° đã sát góc lệch cực tiểu ${formatViNumberTrimmed(p1, 1)}° (i₁ ≈ i₂)`, reasonKey: 'guard.wf21.s2b', reasonParams: { p0, p1 } };
        },
      },
      {
        stepIndex: 3,
        stepId: 'WF21-STEP-03',
        titleVi: 'Bước 3: Tán sắc — tia tím lệch hơn tia đỏ',
        titleEn: 'Step 3: Dispersion — violet deviates more than red',
        instructionVi: 'Giữ lăng kính có tia ló, so góc lệch tia đỏ và tia tím trong dải quang phổ.',
        scientificConceptVi: 'Chiết suất tăng từ đỏ đến tím nên tia tím bị lệch nhiều nhất; n đỏ/tím ở đây là giả định mô hình quanh n = 1,52.',
        mathFormulaLatex: '$n_{đỏ} < n_{tím} \\implies D_{đỏ} < D_{tím}$',
        requiredArchetypes: ['optical-prism'],
        suggestedActionVi: 'Giữ góc tới có tia ló và so hai đầu dải màu',
        validationGuard: (instances) => {
          const prm = instances.find((i) => i.assetId === 'OL3D-EQP-PRM-0001');
          if (!prm) return { isPassed: false, reasonVi: 'Cần lăng kính trên bàn', reasonKey: 'guard.wf21.s1a', reasonParams: {}, hintVi: 'Đặt lăng kính lên bàn' };
          const i1 = prm.instanceState.incidentAngleDeg ?? 45;
          const disp = prismDispersion(i1);
          if (disp.spreadDeg === null || !disp.red?.deviationDeg || !disp.violet?.deviationDeg) {
            return { isPassed: false, reasonVi: 'Chưa có tia ló để thấy dải màu — tăng góc tới cho tia ló ra khỏi lăng kính', reasonKey: 'guard.wf21.s3a', reasonParams: {}, hintVi: 'Xoay lăng kính tăng góc tới' };
          }
          const p0 = Number(disp.red.deviationDeg.toFixed(1));
          const p1 = Number(disp.violet.deviationDeg.toFixed(1));
          const p2 = Number(disp.spreadDeg.toFixed(1));
          return { isPassed: true, reasonVi: `Tia đỏ lệch ${formatViNumberTrimmed(p0, 1)}°, tia tím lệch ${formatViNumberTrimmed(p1, 1)}° — dải màu xòe ${formatViNumberTrimmed(p2, 1)}° (n đỏ/tím là giả định mô hình)`, reasonKey: 'guard.wf21.s3b', reasonParams: { p0, p1, p2 } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-22: KÍNH LÚP (KHTN 9 Bài 10, đợt 3B)
  // Lõi magnifierOptics: f = 5 cm, G = Đ/f = 5x, Đ = 25 cm quy ước.
  // =========================================================================
  'WF-22': {
    workflowId: 'WF-22',
    titleVi: 'Kính lúp: ảnh ảo phóng đại và độ bội giác',
    titleEn: 'Magnifying glass: virtual magnified image and angular magnification',
    curriculumLessonVi: 'KHTN 9 · Bài 10: Kính lúp. Bài tập thấu kính (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Đặt vật trong khoảng tiêu cự của kính lúp f = 5 cm để được ảnh ảo cùng chiều phóng đại; độ bội giác G = Đ/f = 5x với Đ = 25 cm.',
    targetCompetenciesVi: ['Điều kiện dùng kính lúp d < f', 'Ảnh ảo cùng chiều, lớn hơn vật', 'Tính G = Đ/f'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF22-STEP-01',
        titleVi: 'Bước 1: Đặt vật trong khoảng tiêu cự của kính lúp',
        titleEn: 'Step 1: Place the object inside the focal length',
        instructionVi: 'Kính lúp đã bố trí sẵn trên bàn. Chỉnh khoảng cách kính–vật d nhỏ hơn tiêu cự f = 5 cm.',
        scientificConceptVi: 'Kính lúp là thấu kính hội tụ tiêu cự ngắn; vật đặt trong khoảng tiêu cự cho ảnh ảo cùng chiều, lớn hơn vật.',
        mathFormulaLatex: '$d < f = 5\\ \\text{cm}$',
        requiredArchetypes: ['magnifying-glass'],
        suggestedActionVi: 'Chỉnh khoảng cách kính lúp tới vật dưới 5 cm',
        validationGuard: (instances) => {
          const mag = instances.find((i) => i.assetId === 'OL3D-EQP-MAG-0001');
          if (!mag) return { isPassed: false, reasonVi: 'Cần kính lúp trên bàn', reasonKey: 'guard.wf22.s1a', reasonParams: {}, hintVi: 'Đặt kính lúp lên bàn' };
          const d = mag.instanceState.targetDistanceCm ?? 3.5;
          const r = magnifierFromObjectDistance(d);
          if (!r || !r.usable) {
            const p0 = Number(d.toFixed(1));
            return { isPassed: false, reasonVi: `Vật đang cách kính ${formatViNumberTrimmed(p0, 1)} cm, ngoài tiêu cự f = 5 cm — không còn ảnh ảo phóng đại, đưa vật lại gần kính`, reasonKey: 'guard.wf22.s1b', reasonParams: { p0 }, hintVi: 'Giảm khoảng cách kính–vật xuống dưới 5 cm' };
          }
          const p0 = Number(d.toFixed(1));
          const p1 = Number(Math.abs(r.virtualImageDistanceCm!).toFixed(1));
          const p2 = Number(r.linearMagnification!.toFixed(1));
          return { isPassed: true, reasonVi: `d = ${formatViNumberTrimmed(p0, 1)} cm < f = 5 cm: ảnh ảo cùng phía vật, cách kính ${formatViNumberTrimmed(p1, 1)} cm, phóng đại dài ${formatViNumberTrimmed(p2, 1)} lần`, reasonKey: 'guard.wf22.s1c', reasonParams: { p0, p1, p2 } };
        },
      },
      {
        stepIndex: 2,
        stepId: 'WF22-STEP-02',
        titleVi: 'Bước 2: Tính độ bội giác của kính lúp',
        titleEn: 'Step 2: Compute the angular magnification',
        instructionVi: 'Tính độ bội giác G = Đ/f với khoảng nhìn rõ ngắn nhất Đ = 25 cm (quy ước chương trình) và f = 5 cm.',
        scientificConceptVi: 'Độ bội giác cho biết góc trông ảnh lớn hơn góc trông vật ở cực cận bao nhiêu lần.',
        mathFormulaLatex: '$G = \\frac{Đ}{f} = \\frac{25}{5} = 5\\text{x}$',
        requiredArchetypes: ['magnifying-glass'],
        suggestedActionVi: 'Đọc G từ f của kính lúp',
        validationGuard: (instances) => {
          const mag = instances.find((i) => i.assetId === 'OL3D-EQP-MAG-0001');
          if (!mag) return { isPassed: false, reasonVi: 'Cần kính lúp trên bàn', reasonKey: 'guard.wf22.s1a', reasonParams: {}, hintVi: 'Đặt kính lúp lên bàn' };
          const d = mag.instanceState.targetDistanceCm ?? 3.5;
          const r = magnifierFromObjectDistance(d);
          if (!r || !r.usable) {
            return { isPassed: false, reasonVi: 'Đặt vật trong khoảng tiêu cự trước rồi mới tính độ bội giác', reasonKey: 'guard.wf22.s2a', reasonParams: {}, hintVi: 'Giảm khoảng cách kính–vật xuống dưới 5 cm' };
          }
          const p0 = Number(r.angularMagnification.toFixed(1));
          return { isPassed: true, reasonVi: `G = Đ/f = 25/5 = ${formatViNumberTrimmed(p0, 1)}x (Đ = 25 cm là quy ước khoảng nhìn rõ ngắn nhất)`, reasonKey: 'guard.wf22.s2b', reasonParams: { p0 } };
        },
      },
    ],
  },

  // =========================================================================
  // WF-23: CÔNG VÀ CÔNG SUẤT (KHTN 9 Bài 4, đợt 3B)
  // Công của trọng lực trên đoạn cổng A→B: A = F·s = mg·Δh, P = A/Δt.
  // =========================================================================
  'WF-23': {
    workflowId: 'WF-23',
    titleVi: 'Công và công suất của trọng lực trên máng nghiêng',
    titleEn: 'Work and power of gravity on the inclined track',
    curriculumLessonVi: 'KHTN 9 · Bài 4: Công và công suất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Thả bi qua hai cổng quang, tính công của trọng lực A = F·s trên đoạn A→B và công suất trung bình P = A/Δt từ Δt đo thật.',
    targetCompetenciesVi: ['Công A = F·s chỉ thành phần lực dọc dịch chuyển', 'Công suất trung bình P = A/t', 'Đo thời gian bằng cổng quang'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF23-STEP-01',
        titleVi: 'Bước 1: Bố trí máng nghiêng, 2 cổng quang và viên bi',
        titleEn: 'Step 1: Set up the inclined track, 2 photogates and the ball',
        instructionVi: 'Thiết bị đã bố trí sẵn: máng nghiêng, cổng A/B đúng khấc (s = 0,50 m), bi tại điểm thả.',
        scientificConceptVi: 'Chỉ thành phần trọng lực dọc máng $F = mg\\sin\\theta$ sinh công khi bi dịch chuyển dọc máng.',
        mathFormulaLatex: '$F = mg\\sin\\theta$',
        requiredArchetypes: ['inclined-track', 'photogate-sensor', 'solid-sphere'],
        suggestedActionVi: 'Kiểm tra bi ở điểm thả, 2 cổng đúng khấc A/B',
        validationGuard: (instances, topology) =>
          EXPERIMENT_WORKFLOWS['WF-04'].steps[0].validationGuard(instances, topology),
      },
      {
        stepIndex: 2,
        stepId: 'WF23-STEP-02',
        titleVi: 'Bước 2: Thả bi và ghi Δt giữa hai cổng',
        titleEn: 'Step 2: Release the ball and record Δt between the gates',
        instructionVi: 'Nhấn nút Thả bi; hai cổng ghi Δt là thời gian trọng lực thực hiện công trên đoạn A→B.',
        scientificConceptVi: 'Công suất trung bình cần thời gian thực hiện công đo thật, không đoán.',
        mathFormulaLatex: '$P = \\frac{A}{\\Delta t}$',
        requiredArchetypes: ['inclined-track', 'photogate-sensor'],
        suggestedActionVi: 'Nhấn nút Thả bi trên máng',
        validationGuard: (instances, topology) =>
          EXPERIMENT_WORKFLOWS['WF-04'].steps[1].validationGuard(instances, topology),
      },
      {
        stepIndex: 3,
        stepId: 'WF23-STEP-03',
        titleVi: 'Bước 3: Tính công A và công suất trung bình P',
        titleEn: 'Step 3: Compute work A and average power P',
        instructionVi: 'Tính A = F·s trên đoạn A→B và P = A/Δt từ Δt cổng quang đo được.',
        scientificConceptVi: 'Công của trọng lực $A = mg\\Delta h$ không phụ thuộc ma sát; ma sát chỉ làm giảm động năng thu được.',
        mathFormulaLatex: '$A = F \\cdot s = mg\\Delta h, \\quad P = \\frac{A}{\\Delta t}$',
        requiredArchetypes: ['inclined-track', 'solid-sphere'],
        suggestedActionVi: 'Thả bi qua hai cổng rồi đọc A và P',
        validationGuard: (instances) => {
          const track = instances.find((i) => i.assetId.includes('TRK') || i.assetId.includes('RAL'));
          const breaks = track?.instanceState.photogateBreakTimeS;
          const tA = breaks?.A; const tB = breaks?.B;
          if (!track || tA == null || tB == null || !(Number(tB) > Number(tA))) {
            return { isPassed: false, reasonVi: 'Chưa có Δt hợp lệ từ cổng quang — thả bi qua hai cổng trước', reasonKey: 'guard.wf23.s3a', reasonParams: {}, hintVi: 'Nhấn nút Thả bi trên máng' };
          }
          const gateA = findPhotogateOnTrack(instances, track, 'photogate-notch-A');
          const gateB = findPhotogateOnTrack(instances, track, 'photogate-notch-B');
          const spacingM = gateA && gateB ? measureGateSpacingM(gateA, gateB, track) : PHOTOGATE_NOTCH_B_X_M - PHOTOGATE_NOTCH_A_X_M;
          const w = workPowerFromPhotogate({ deltaTS: Number(tB) - Number(tA), spacingM, gravityMps2: getGravityMps2() });
          if (!w) return { isPassed: false, reasonVi: 'Chưa có Δt hợp lệ từ cổng quang — thả bi qua hai cổng trước', reasonKey: 'guard.wf23.s3a', reasonParams: {}, hintVi: 'Nhấn nút Thả bi trên máng' };
          const p0 = Number((w.forceAlongSlopeN * 1000).toFixed(1));
          const p1 = Number(w.distanceAlongSlopeM.toFixed(3));
          const p2 = Number((w.workJ * 1000).toFixed(1));
          const p3 = Number((w.avgPowerW * 1000).toFixed(1));
          const p4 = Number(w.deltaTS.toFixed(3));
          return { isPassed: true, reasonVi: `F dọc máng = ${formatViNumberTrimmed(p0, 1)} mN, s dọc máng = ${formatViNumberTrimmed(p1, 3)} m → công trọng lực A = F·s = ${formatViNumberTrimmed(p2, 1)} mJ; Δt = ${formatViNumberTrimmed(p4, 3)} s nên công suất trung bình P = A/Δt = ${formatViNumberTrimmed(p3, 1)} mW`, reasonKey: 'guard.wf23.s3b', reasonParams: { p0, p1, p2, p3, p4 } };
        },
      },
    ],
  },

  // WF-24: KHTN 9 · Bài 37: Quy luật Mendel (đợt 4, lõi geneticsCore một nguồn)
  'WF-24': {
    workflowId: 'WF-24',
    titleVi: 'Quy luật Mendel: bảng Punnett một cặp tính trạng',
    titleEn: 'Mendel laws: one-trait Punnett square',
    curriculumLessonVi: 'KHTN 9 · Bài 37: Quy luật Mendel (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Lập bảng Punnett cho phép lai mẫu ẩn, suy tỉ lệ kiểu gen/kiểu hình từ giao tử thật.',
    targetCompetenciesVi: ['Phân li alen khi tạo giao tử', 'Tỉ lệ kiểu gen/kiểu hình'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF24-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Lập bảng Punnett cho phép lai mẫu ẩn, suy tỉ lệ kiểu gen/kiểu hình từ giao tử thật.',
        mathFormulaLatex: '$Aa \\times Aa \\to 1AA : 2Aa : 1aa$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai37-quy-luat-mendel', 'wf24'),
      },
    ],
  },
  // WF-25: KHTN 9 · Bài 44: Nhiễm sắc thể giới tính và cơ chế xác định giới tính (đợt 4, lõi geneticsCore một nguồn)
  'WF-25': {
    workflowId: 'WF-25',
    titleVi: 'NST giới tính: cơ chế xác định giới tính XX/XY',
    titleEn: 'Sex chromosomes: XX/XY determination',
    curriculumLessonVi: 'KHTN 9 · Bài 44: Nhiễm sắc thể giới tính và cơ chế xác định giới tính (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Lập bảng Punnett XX × XY, suy tỉ lệ giới tính 1:1.',
    targetCompetenciesVi: ['Giao tử X/Y của bố quyết định giới tính', 'Tỉ lệ 1:1'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF25-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Lập bảng Punnett XX × XY, suy tỉ lệ giới tính 1:1.',
        mathFormulaLatex: '$XX \\times XY \\to 1XX : 1XY$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai44-nst-gioi-tinh', 'wf25'),
      },
    ],
  },
  // WF-26: KHTN 9 · Bài 45: Di truyền liên kết (đợt 4, lõi geneticsCore một nguồn)
  'WF-26': {
    workflowId: 'WF-26',
    titleVi: 'Di truyền liên kết so với phân li độc lập',
    titleEn: 'Linkage vs independent assortment',
    curriculumLessonVi: 'KHTN 9 · Bài 45: Di truyền liên kết (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Cùng dữ kiện AB/ab: liên kết cho 2 giao tử, phân li độc lập cho 4 (giả định không hoán vị ghi rõ).',
    targetCompetenciesVi: ['Gene cùng NST di truyền cùng nhau', 'So sánh số loại giao tử/con'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF26-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Cùng dữ kiện AB/ab: liên kết cho 2 giao tử, phân li độc lập cho 4 (giả định không hoán vị ghi rõ).',
        mathFormulaLatex: '$AB/ab \\to AB, ab$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai45-di-truyen-lien-ket', 'wf26'),
      },
    ],
  },
  // WF-27: KHTN 9 · Bài 38: Nucleic acid và gene (đợt 4, lõi geneticsCore một nguồn)
  'WF-27': {
    workflowId: 'WF-27',
    titleVi: 'Nucleic acid và gene: lắp mạch bổ sung DNA',
    titleEn: 'Nucleic acid and gene: complementary strand',
    curriculumLessonVi: 'KHTN 9 · Bài 38: Nucleic acid và gene (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Lắp mạch bổ sung theo nguyên tắc A=T, G≡C trên đoạn DNA mẫu ẩn.',
    targetCompetenciesVi: ['Nguyên tắc bổ sung', 'Liên kết hydrogen 2/3'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF27-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Lắp mạch bổ sung theo nguyên tắc A=T, G≡C trên đoạn DNA mẫu ẩn.',
        mathFormulaLatex: '$A=T,\\ G\\equiv C$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai38-nucleic-acid-gene', 'wf27'),
      },
    ],
  },
  // WF-28: KHTN 9 · Bài 39: Tái bản DNA và phiên mã tạo RNA (đợt 4, lõi geneticsCore một nguồn)
  'WF-28': {
    workflowId: 'WF-28',
    titleVi: 'Tái bản DNA và phiên mã tạo RNA',
    titleEn: 'DNA replication and transcription',
    curriculumLessonVi: 'KHTN 9 · Bài 39: Tái bản DNA và phiên mã tạo RNA (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Từ mạch khuôn mẫu ẩn tạo mRNA (U thay T); tái bản dùng cùng nguyên tắc bổ sung với T.',
    targetCompetenciesVi: ['Phiên mã mạch khuôn → mRNA', 'Phân biệt T/U'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF28-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Từ mạch khuôn mẫu ẩn tạo mRNA (U thay T); tái bản dùng cùng nguyên tắc bổ sung với T.',
        mathFormulaLatex: '$\\text{khuôn DNA} \\to \\text{mRNA}$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai39-tai-ban-dna-phien-ma', 'wf28'),
      },
    ],
  },
  // WF-29: KHTN 9 · Bài 40: Dịch mã và mối quan hệ từ gene đến tính trạng (đợt 4, lõi geneticsCore một nguồn)
  'WF-29': {
    workflowId: 'WF-29',
    titleVi: 'Dịch mã: codon → axit amin',
    titleEn: 'Translation: codons to amino acids',
    curriculumLessonVi: 'KHTN 9 · Bài 40: Dịch mã và mối quan hệ từ gene đến tính trạng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Dịch chuỗi mRNA mẫu ẩn theo bảng mã chuẩn tới codon kết thúc.',
    targetCompetenciesVi: ['Bảng mã di truyền', 'Codon mở đầu/kết thúc'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF29-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Dịch chuỗi mRNA mẫu ẩn theo bảng mã chuẩn tới codon kết thúc.',
        mathFormulaLatex: '$AUG \\to Met$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai40-dich-ma', 'wf29'),
      },
    ],
  },
  // WF-30: KHTN 9 · Bài 41: Đột biến gene (đợt 4, lõi geneticsCore một nguồn)
  'WF-30': {
    workflowId: 'WF-30',
    titleVi: 'Đột biến gene: hậu quả suy từ chuỗi',
    titleEn: 'Gene mutation: consequence from sequence',
    curriculumLessonVi: 'KHTN 9 · Bài 41: Đột biến gene (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Đột biến mẫu ẩn trên gene thật; hậu quả suy qua phiên mã + dịch mã, không kịch bản cứng.',
    targetCompetenciesVi: ['Đồng nghĩa/sai nghĩa/vô nghĩa/dịch khung'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF30-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Đột biến mẫu ẩn trên gene thật; hậu quả suy qua phiên mã + dịch mã, không kịch bản cứng.',
        mathFormulaLatex: '$\\text{DNA} \\to \\text{mRNA} \\to \\text{protein}$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai41-dot-bien-gene', 'wf30'),
      },
    ],
  },
  // WF-31: KHTN 9 · Bài 18: Tính chất chung của kim loại (đợt 5, lõi chemistryCore một nguồn)
  'WF-31': {
    workflowId: 'WF-31',
    titleVi: 'Tính chất chung của kim loại: dự đoán phản ứng',
    titleEn: 'General properties of metals: predict reactions',
    curriculumLessonVi: 'KHTN 9 · Bài 18: Tính chất chung của kim loại (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Dự đoán kim loại phản ứng với acid loãng/nước/oxygen/dung dịch muối từ dãy hoạt động (mô phỏng an toàn).',
    targetCompetenciesVi: ['Kim loại đứng trước H phản ứng acid loãng; K/Na/Ca phản ứng nước lạnh; Au không phản ứng oxygen.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF31-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, giấy chỉ thị). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Kim loại đứng trước H phản ứng acid loãng; K/Na/Ca phản ứng nước lạnh; Au không phản ứng oxygen.',
        mathFormulaLatex: '$Zn + 2HCl \\to ZnCl_2 + H_2$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai18-tinh-chat-kim-loai', 'wf31'),
      },
    ],
  },
  // WF-32: KHTN 9 · Bài 19: Dãy hoạt động hóa học của kim loại (đợt 5, lõi chemistryCore một nguồn)
  'WF-32': {
    workflowId: 'WF-32',
    titleVi: 'Dãy hoạt động hóa học: sắp xếp và phản ứng đẩy',
    titleEn: 'Activity series: ordering and displacement',
    curriculumLessonVi: 'KHTN 9 · Bài 19: Dãy hoạt động hóa học của kim loại (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Sắp xếp kim loại theo dãy hoạt động; kim loại mạnh đẩy kim loại yếu khỏi dung dịch muối.',
    targetCompetenciesVi: ['Dãy K, Na, Ca, Mg, Al, Zn, Fe, Pb, (H), Cu, Ag, Au; yếu không đẩy mạnh.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF32-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, giấy chỉ thị). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Dãy K, Na, Ca, Mg, Al, Zn, Fe, Pb, (H), Cu, Ag, Au; yếu không đẩy mạnh.',
        mathFormulaLatex: '$Fe + CuSO_4 \\to FeSO_4 + Cu$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai19-day-hoat-dong-hoa-hoc', 'wf32'),
      },
    ],
  },
  // WF-33: KHTN 9 · Bài 21: Sự khác nhau cơ bản giữa phi kim và kim loại (đợt 5, lõi chemistryCore một nguồn)
  'WF-33': {
    workflowId: 'WF-33',
    titleVi: 'Phi kim và kim loại: phân loại từ dữ kiện đo',
    titleEn: 'Non-metals vs metals: classify from measured data',
    curriculumLessonVi: 'KHTN 9 · Bài 21: Sự khác nhau cơ bản giữa phi kim và kim loại (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Phân loại nguyên tố từ trạng thái/dẫn điện/ánh kim/tính chất oxide, kể cả ca dẫn điện dễ nhầm.',
    targetCompetenciesVi: ['Oxide kim loại thường bazơ, oxide phi kim thường acid; than chì dẫn điện vẫn là phi kim.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF33-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, giấy chỉ thị). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Oxide kim loại thường bazơ, oxide phi kim thường acid; than chì dẫn điện vẫn là phi kim.',
        mathFormulaLatex: '$4Fe + 3O_2 \\to 2Fe_2O_3$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai21-phi-kim-kim-loai', 'wf33'),
      },
    ],
  },
  // WF-34: KHTN 9 · Bài 27: Acetic acid (đợt 5, lõi chemistryCore một nguồn)
  'WF-34': {
    workflowId: 'WF-34',
    titleVi: 'Acetic acid: pH acid yếu và phản ứng',
    titleEn: 'Acetic acid: weak-acid pH and reactions',
    curriculumLessonVi: 'KHTN 9 · Bài 27: Acetic acid (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Tính pH acetic acid từ Ka một nguồn, dự đoán khí với carbonate/kim loại và màu quỳ tím.',
    targetCompetenciesVi: ['Acid yếu phân li một phần: x²/(C−x) = Ka, pH = −log[H⁺].'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF34-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, giấy chỉ thị). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Acid yếu phân li một phần: x²/(C−x) = Ka, pH = −log[H⁺].',
        mathFormulaLatex: '$CH_3COOH \\rightleftharpoons CH_3COO^- + H^+$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai27-acetic-acid', 'wf34', true),
      },
    ],
  },
  // WF-35: KHTN 9 · Bài 30: Tinh bột và cellulose (đợt 5, lõi chemistryCore một nguồn)
  'WF-35': {
    workflowId: 'WF-35',
    titleVi: 'Tinh bột và cellulose: nhận biết bằng iodine',
    titleEn: 'Starch and cellulose: iodine test',
    curriculumLessonVi: 'KHTN 9 · Bài 30: Tinh bột và cellulose (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Nhận biết tinh bột bằng iodine xanh tím; thủy phân hoàn toàn cho glucose.',
    targetCompetenciesVi: ['Chỉ tinh bột cho màu xanh tím với iodine; cellulose/glucose/saccharose không.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF35-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, giấy chỉ thị). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Chỉ tinh bột cho màu xanh tím với iodine; cellulose/glucose/saccharose không.',
        mathFormulaLatex: '$(C_6H_{10}O_5)_n + nH_2O \\to nC_6H_{12}O_6$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai30-tinh-bot-cellulose', 'wf35'),
      },
    ],
  },
  // WF-36: KHTN 9 · Bài 20: Tách kim loại và sử dụng hợp kim (đợt 6, lõi chemistryCore một nguồn)
  'WF-36': {
    workflowId: 'WF-36',
    titleVi: 'Tách kim loại và hợp kim',
    titleEn: 'Metal extraction and alloys',
    curriculumLessonVi: 'KHTN 9 · Bài 20: Tách kim loại và sử dụng hợp kim (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Kim loại mạnh điện phân nóng chảy, trung bình khử oxide bằng C/CO, yếu có sẵn đơn chất. (mô phỏng an toàn, mô hình phân tử kéo thả).',
    targetCompetenciesVi: ['Kim loại mạnh điện phân nóng chảy, trung bình khử oxide bằng C/CO, yếu có sẵn đơn chất.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF36-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, mẫu chất). Mở mô hình tương tác, kéo thả thẻ phân tử theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Kim loại mạnh điện phân nóng chảy, trung bình khử oxide bằng C/CO, yếu có sẵn đơn chất.',
        mathFormulaLatex: '$Fe_2O_3 + 3CO \\to 2Fe + 3CO_2$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai20-tach-kim-loai-hop-kim', 'wf36'),
      },
    ],
  },
  // WF-37: KHTN 9 · Bài 22: Giới thiệu về hợp chất hữu cơ (đợt 6, lõi chemistryCore một nguồn)
  'WF-37': {
    workflowId: 'WF-37',
    titleVi: 'Giới thiệu hợp chất hữu cơ',
    titleEn: 'Introduction to organic compounds',
    curriculumLessonVi: 'KHTN 9 · Bài 22: Giới thiệu về hợp chất hữu cơ (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Hợp chất hữu cơ là hợp chất của carbon, trừ CO/CO2/muối carbonate. (mô phỏng an toàn, mô hình phân tử kéo thả).',
    targetCompetenciesVi: ['Hợp chất hữu cơ là hợp chất của carbon, trừ CO/CO2/muối carbonate.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF37-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, mẫu chất). Mở mô hình tương tác, kéo thả thẻ phân tử theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Hợp chất hữu cơ là hợp chất của carbon, trừ CO/CO2/muối carbonate.',
        mathFormulaLatex: '$CH_4, C_2H_5OH, C_6H_{12}O_6$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai22-hop-chat-huu-co', 'wf37'),
      },
    ],
  },
  // WF-38: KHTN 9 · Bài 23: Alkane (đợt 6, lõi chemistryCore một nguồn)
  'WF-38': {
    workflowId: 'WF-38',
    titleVi: 'Alkane: dãy đồng đẳng và phản ứng cháy',
    titleEn: 'Alkanes: homologous series and combustion',
    curriculumLessonVi: 'KHTN 9 · Bài 23: Alkane (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Alkane CnH2n+2 liên kết đơn; cháy hoàn toàn cho CO2 + H2O. (mô phỏng an toàn, mô hình phân tử kéo thả).',
    targetCompetenciesVi: ['Alkane CnH2n+2 liên kết đơn; cháy hoàn toàn cho CO2 + H2O.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF38-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, mẫu chất). Mở mô hình tương tác, kéo thả thẻ phân tử theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Alkane CnH2n+2 liên kết đơn; cháy hoàn toàn cho CO2 + H2O.',
        mathFormulaLatex: '$C_nH_{2n+2} + \\frac{3n+1}{2}O_2 \\to nCO_2 + (n+1)H_2O$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai23-alkane', 'wf38'),
      },
    ],
  },
  // WF-39: KHTN 9 · Bài 24: Alkene (đợt 6, lõi chemistryCore một nguồn)
  'WF-39': {
    workflowId: 'WF-39',
    titleVi: 'Alkene: ethylene và nước bromine',
    titleEn: 'Alkenes: ethylene and bromine water',
    curriculumLessonVi: 'KHTN 9 · Bài 24: Alkene (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Alkene có C=C làm mất màu Br2; ethylene cộng nước cho ethanol, trùng hợp cho PE. (mô phỏng an toàn, mô hình phân tử kéo thả).',
    targetCompetenciesVi: ['Alkene có C=C làm mất màu Br2; ethylene cộng nước cho ethanol, trùng hợp cho PE.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF39-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, mẫu chất). Mở mô hình tương tác, kéo thả thẻ phân tử theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Alkene có C=C làm mất màu Br2; ethylene cộng nước cho ethanol, trùng hợp cho PE.',
        mathFormulaLatex: '$C_2H_4 + Br_2 \\to C_2H_4Br_2$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai24-alkene', 'wf39'),
      },
    ],
  },
  // WF-40: KHTN 9 · Bài 25: Nguồn nhiên liệu (đợt 6, lõi chemistryCore một nguồn)
  'WF-40': {
    workflowId: 'WF-40',
    titleVi: 'Nguồn nhiên liệu',
    titleEn: 'Fuel sources',
    curriculumLessonVi: 'KHTN 9 · Bài 25: Nguồn nhiên liệu (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Hóa thạch cạn dần/thải CO2; tái tạo bổ sung được; cháy thiếu O2 tạo CO độc. (mô phỏng an toàn, mô hình phân tử kéo thả).',
    targetCompetenciesVi: ['Hóa thạch cạn dần/thải CO2; tái tạo bổ sung được; cháy thiếu O2 tạo CO độc.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF40-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, mẫu chất). Mở mô hình tương tác, kéo thả thẻ phân tử theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Hóa thạch cạn dần/thải CO2; tái tạo bổ sung được; cháy thiếu O2 tạo CO độc.',
        mathFormulaLatex: '$2C + O_2 \\to 2CO$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai25-nguon-nhien-lieu', 'wf40'),
      },
    ],
  },
  // WF-41: KHTN 9 · Bài 26: Ethylic alcohol (đợt 6, lõi chemistryCore một nguồn)
  'WF-41': {
    workflowId: 'WF-41',
    titleVi: 'Ethylic alcohol: độ cồn và phản ứng',
    titleEn: 'Ethanol: alcohol degree and reactions',
    curriculumLessonVi: 'KHTN 9 · Bài 26: Ethylic alcohol (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Độ cồn = V ethanol/V dung dịch x100; cháy cho CO2+H2O; với Na giải phóng H2. (mô phỏng an toàn, mô hình phân tử kéo thả).',
    targetCompetenciesVi: ['Độ cồn = V ethanol/V dung dịch x100; cháy cho CO2+H2O; với Na giải phóng H2.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF41-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, mẫu chất). Mở mô hình tương tác, kéo thả thẻ phân tử theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Độ cồn = V ethanol/V dung dịch x100; cháy cho CO2+H2O; với Na giải phóng H2.',
        mathFormulaLatex: '$C_2H_5OH + 3O_2 \\to 2CO_2 + 3H_2O$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai26-ethylic-alcohol', 'wf41'),
      },
    ],
  },
  // WF-42: KHTN 9 · Bài 28: Lipid (đợt 6, lõi chemistryCore một nguồn)
  'WF-42': {
    workflowId: 'WF-42',
    titleVi: 'Lipid và xà phòng hóa',
    titleEn: 'Lipids and saponification',
    curriculumLessonVi: 'KHTN 9 · Bài 28: Lipid (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Chất béo là ester glycerol + acid béo; thủy phân kiềm cho glycerol + xà phòng. (mô phỏng an toàn, mô hình phân tử kéo thả).',
    targetCompetenciesVi: ['Chất béo là ester glycerol + acid béo; thủy phân kiềm cho glycerol + xà phòng.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF42-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, mẫu chất). Mở mô hình tương tác, kéo thả thẻ phân tử theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Chất béo là ester glycerol + acid béo; thủy phân kiềm cho glycerol + xà phòng.',
        mathFormulaLatex: '$\\text{chất béo} + NaOH \\to \\text{glycerol} + \\text{xà phòng}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai28-lipid', 'wf42'),
      },
    ],
  },
  // WF-43: KHTN 9 · Bài 29: Carbohydrate. Glucose và saccharose (đợt 6, lõi chemistryCore một nguồn)
  'WF-43': {
    workflowId: 'WF-43',
    titleVi: 'Glucose và saccharose',
    titleEn: 'Glucose and sucrose',
    curriculumLessonVi: 'KHTN 9 · Bài 29: Carbohydrate. Glucose và saccharose (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Glucose tráng bạc và lên men; saccharose thủy phân thành glucose + fructose. (mô phỏng an toàn, mô hình phân tử kéo thả).',
    targetCompetenciesVi: ['Glucose tráng bạc và lên men; saccharose thủy phân thành glucose + fructose.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF43-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (ống nghiệm, cốc, mẫu chất). Mở mô hình tương tác, kéo thả thẻ phân tử theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất chỉ mô phỏng.',
        scientificConceptVi: 'Glucose tráng bạc và lên men; saccharose thủy phân thành glucose + fructose.',
        mathFormulaLatex: '$C_6H_{12}O_6 \\to 2C_2H_5OH + 2CO_2$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: chemistryGuard('khtn9-bai29-carbohydrate', 'wf43'),
      },
    ],
  },
  // WF-44: KHTN 9 · Bài 36: Khái quát về di truyền học (đợt 7, lõi geneticsCore một nguồn)
  'WF-44': {
    workflowId: 'WF-44',
    titleVi: 'Khái quát di truyền học: di truyền và biến dị',
    titleEn: 'Heredity overview: heredity and variation',
    curriculumLessonVi: 'KHTN 9 · Bài 36: Khái quát về di truyền học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Phân loại hiện tượng di truyền/biến dị qua tình huống mẫu ẩn.',
    targetCompetenciesVi: ['Di truyền truyền đạt tính trạng; biến dị tạo khác biệt, là nguyên liệu chọn lọc.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF44-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Di truyền truyền đạt tính trạng; biến dị tạo khác biệt, là nguyên liệu chọn lọc.',
        mathFormulaLatex: '$\\text{di truyền} + \\text{biến dị}$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai36-khai-quat-di-truyen', 'wf44'),
      },
    ],
  },
  // WF-45: KHTN 9 · Bài 42: Nhiễm sắc thể và bộ nhiễm sắc thể (đợt 7, lõi geneticsCore một nguồn)
  'WF-45': {
    workflowId: 'WF-45',
    titleVi: 'Nhiễm sắc thể và bộ nhiễm sắc thể 2n/n',
    titleEn: 'Chromosomes and the 2n/n set',
    curriculumLessonVi: 'KHTN 9 · Bài 42: Nhiễm sắc thể và bộ nhiễm sắc thể (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Đếm cặp tương đồng từ mô hình 2n, suy giao tử n.',
    targetCompetenciesVi: ['Bộ NST lưỡng bội gồm các cặp tương đồng; giao tử mang một NST mỗi cặp.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF45-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Bộ NST lưỡng bội gồm các cặp tương đồng; giao tử mang một NST mỗi cặp.',
        mathFormulaLatex: '$2n \\to n$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai42-nhiem-sac-the', 'wf45', true),
      },
    ],
  },
  // WF-46: KHTN 9 · Bài 43: Nguyên phân và giảm phân (đợt 7, lõi geneticsCore một nguồn)
  'WF-46': {
    workflowId: 'WF-46',
    titleVi: 'Nguyên phân và giảm phân',
    titleEn: 'Mitosis and meiosis',
    curriculumLessonVi: 'KHTN 9 · Bài 43: Nguyên phân và giảm phân (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'So sánh số tế bào con và số NST nguyên phân/giảm phân từ 2n mẫu ẩn.',
    targetCompetenciesVi: ['Nguyên phân giữ 2n; giảm phân tạo giao tử n, thụ tinh khôi phục 2n.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF46-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Nguyên phân giữ 2n; giảm phân tạo giao tử n, thụ tinh khôi phục 2n.',
        mathFormulaLatex: '$2n \\to 2 \\times 2n;\\ 2n \\to 4 \\times n$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai43-nguyen-phan-giam-phan', 'wf46', true),
      },
    ],
  },
  // WF-47: KHTN 9 · Bài 46: Đột biến nhiễm sắc thể (đợt 7, lõi geneticsCore một nguồn)
  'WF-47': {
    workflowId: 'WF-47',
    titleVi: 'Đột biến nhiễm sắc thể',
    titleEn: 'Chromosomal mutations',
    curriculumLessonVi: 'KHTN 9 · Bài 46: Đột biến nhiễm sắc thể (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Nhận diện mất/lặp/đảo/chuyển đoạn và lệch bội 2n±1.',
    targetCompetenciesVi: ['Đột biến cấu trúc đổi sắp xếp đoạn; lệch bội đổi số NST.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF47-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Đột biến cấu trúc đổi sắp xếp đoạn; lệch bội đổi số NST.',
        mathFormulaLatex: '$2n \\pm 1$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai46-dot-bien-nst', 'wf47', true),
      },
    ],
  },
  // WF-48: KHTN 9 · Bài 47: Di truyền học với con người (đợt 7, lõi geneticsCore một nguồn)
  'WF-48': {
    workflowId: 'WF-48',
    titleVi: 'Di truyền học với con người: phả hệ mô hình',
    titleEn: 'Human genetics: model pedigree',
    curriculumLessonVi: 'KHTN 9 · Bài 47: Di truyền học với con người (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Suy xác suất biểu hiện bệnh lặn từ phả hệ mô hình, không chẩn đoán thật.',
    targetCompetenciesVi: ['Xác suất suy từ kiểu gen bố mẹ; tư vấn di truyền cần chuyên gia.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF48-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Xác suất suy từ kiểu gen bố mẹ; tư vấn di truyền cần chuyên gia.',
        mathFormulaLatex: '$Aa \\times Aa \\to 25\\%\\ aa$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai47-di-truyen-voi-con-nguoi', 'wf48'),
      },
    ],
  },
  // WF-49: KHTN 9 · Bài 48: Ứng dụng công nghệ di truyền vào đời sống (đợt 7, lõi geneticsCore một nguồn)
  'WF-49': {
    workflowId: 'WF-49',
    titleVi: 'Ứng dụng công nghệ di truyền',
    titleEn: 'Genetic technology applications',
    curriculumLessonVi: 'KHTN 9 · Bài 48: Ứng dụng công nghệ di truyền vào đời sống (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Ghép DNA tái tổ hợp/PCR/dấu vân tay DNA/GMO với tình huống.',
    targetCompetenciesVi: ['Ứng dụng gene/DNA vào y học, nông nghiệp, nhận dạng kèm an toàn sinh học.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF49-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Ứng dụng gene/DNA vào y học, nông nghiệp, nhận dạng kèm an toàn sinh học.',
        mathFormulaLatex: '$\\text{DNA tái tổ hợp}$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai48-cong-nghe-di-truyen', 'wf49'),
      },
    ],
  },
  // WF-50: KHTN 9 · Bài 49: Tiến hóa và chọn lọc (đợt 7, lõi geneticsCore một nguồn)
  'WF-50': {
    workflowId: 'WF-50',
    titleVi: 'Tiến hóa và chọn lọc: tần số alen',
    titleEn: 'Evolution and selection: allele frequency',
    curriculumLessonVi: 'KHTN 9 · Bài 49: Tiến hóa và chọn lọc (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Tính p từ số cá thể AA/Aa/aa, dự đoán xu hướng dưới chọn lọc.',
    targetCompetenciesVi: ['Chọn lọc làm tần số alen thay đổi qua thế hệ; cá thể không tự tiến hóa trong đời.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF50-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Chọn lọc làm tần số alen thay đổi qua thế hệ; cá thể không tự tiến hóa trong đời.',
        mathFormulaLatex: '$p+q=1$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai49-tien-hoa-chon-loc', 'wf50'),
      },
    ],
  },
  // WF-51: KHTN 9 · Bài 50: Cơ chế tiến hóa (đợt 7, lõi geneticsCore một nguồn)
  'WF-51': {
    workflowId: 'WF-51',
    titleVi: 'Cơ chế tiến hóa',
    titleEn: 'Mechanisms of evolution',
    curriculumLessonVi: 'KHTN 9 · Bài 50: Cơ chế tiến hóa (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Ghép đột biến/dòng gene/phiêu bạt/chọn lọc/cách li với tình huống.',
    targetCompetenciesVi: ['Tiến hóa là thay đổi tần số alen quần thể qua thế hệ.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF51-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn (mô hình DNA). Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Tiến hóa là thay đổi tần số alen quần thể qua thế hệ.',
        mathFormulaLatex: '$p+q=1$',
        requiredArchetypes: ['dna-double-helix'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: geneticsGuard('khtn9-bai50-co-che-tien-hoa', 'wf51'),
      },
    ],
  },
  // WF-52: KHTN 9 · Bài 16: Vòng năng lượng trên Trái Đất. Năng lượng hóa thạch (đợt 8, lõi conceptCore một nguồn)
  'WF-52': {
    workflowId: 'WF-52',
    titleVi: 'Vòng năng lượng trên Trái Đất',
    titleEn: 'Energy cycle on Earth',
    curriculumLessonVi: 'KHTN 9 · Bài 16: Vòng năng lượng trên Trái Đất. Năng lượng hóa thạch (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 9,
    descriptionVi: 'Phân loại nguồn tái tạo/không tái tạo theo vòng năng lượng từ Mặt Trời.',
    targetCompetenciesVi: ['Năng lượng hóa thạch là năng lượng Mặt Trời tích trữ hàng triệu năm; không tái tạo trong thang thời gian người.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF52-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Năng lượng hóa thạch là năng lượng Mặt Trời tích trữ hàng triệu năm; không tái tạo trong thang thời gian người.',
        mathFormulaLatex: '$E_{\text{hoa thach}}$ tich tru hang trieu nam',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn9-bai16-vong-nang-luong-trai-dat', 'wf52', 'OL3D-EQP-TUB-0001'),
      },
    ],
  },
  // WF-53: KHTN 9 · Bài 31: Protein (đợt 8, lõi conceptCore một nguồn)
  'WF-53': {
    workflowId: 'WF-53',
    titleVi: 'Protein: liên kết peptide và biến tính',
    titleEn: 'Protein: peptide bonds and denaturation',
    curriculumLessonVi: 'KHTN 9 · Bài 31: Protein (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Đếm liên kết peptide, phân biệt biến tính và thủy phân.',
    targetCompetenciesVi: ['Chuỗi n amino acid có n−1 liên kết peptide; biến tính phá cấu trúc không gian, thủy phân cắt liên kết peptide.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF53-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Chuỗi n amino acid có n−1 liên kết peptide; biến tính phá cấu trúc không gian, thủy phân cắt liên kết peptide.',
        mathFormulaLatex: '$n_{peptide}=n_{aa}-1$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn9-bai31-protein', 'wf53', 'OL3D-EQP-TUB-0001'),
      },
    ],
  },
  // WF-54: KHTN 9 · Bài 32: Polymer (đợt 8, lõi conceptCore một nguồn)
  'WF-54': {
    workflowId: 'WF-54',
    titleVi: 'Polymer và monomer',
    titleEn: 'Polymers and monomers',
    curriculumLessonVi: 'KHTN 9 · Bài 32: Polymer (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Ghép monomer với polymer tổng hợp/thiên nhiên.',
    targetCompetenciesVi: ['Polymer gồm nhiều mắt xích monomer nối nhau.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF54-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Polymer gồm nhiều mắt xích monomer nối nhau.',
        mathFormulaLatex: '$(CH_2=CH_2)_n$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn9-bai32-polymer', 'wf54', 'OL3D-EQP-TUB-0001'),
      },
    ],
  },
  // WF-55: KHTN 9 · Bài 33: Hóa học với việc khai thác tài nguyên từ vỏ Trái Đất (đợt 8, lõi conceptCore một nguồn)
  'WF-55': {
    workflowId: 'WF-55',
    titleVi: 'Tài nguyên từ vỏ Trái Đất',
    titleEn: 'Resources from Earth crust',
    curriculumLessonVi: 'KHTN 9 · Bài 33: Hóa học với việc khai thác tài nguyên từ vỏ Trái Đất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Ghép quặng/tài nguyên với sản phẩm chính.',
    targetCompetenciesVi: ['Khai thác tài nguyên phải tiết kiệm và bảo vệ môi trường.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF55-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Khai thác tài nguyên phải tiết kiệm và bảo vệ môi trường.',
        mathFormulaLatex: '$Fe_2O_3 \\to Fe$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn9-bai33-khai-thac-tai-nguyen-vo-trai-dat', 'wf55', 'OL3D-EQP-TUB-0001'),
      },
    ],
  },
  // WF-56: KHTN 9 · Bài 34: Khai thác đá vôi. Công nghiệp silicate (đợt 8, lõi conceptCore một nguồn)
  'WF-56': {
    workflowId: 'WF-56',
    titleVi: 'Đá vôi và công nghiệp silicate',
    titleEn: 'Limestone and silicate industry',
    curriculumLessonVi: 'KHTN 9 · Bài 34: Khai thác đá vôi. Công nghiệp silicate (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Tính CaO khi nung CaCO3, ghép hiện tượng đá vôi.',
    targetCompetenciesVi: ['CaCO3 nung cho CaO + CO2; silicate làm thủy tinh/xi măng/gốm.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF56-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'CaCO3 nung cho CaO + CO2; silicate làm thủy tinh/xi măng/gốm.',
        mathFormulaLatex: '$CaCO_3 \\to CaO + CO_2$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn9-bai34-da-voi-silicate', 'wf56', 'OL3D-EQP-TUB-0001'),
      },
    ],
  },
  // WF-57: KHTN 9 · Bài 35: Nhiên liệu hóa thạch. Chu trình carbon (đợt 8, lõi conceptCore một nguồn)
  'WF-57': {
    workflowId: 'WF-57',
    titleVi: 'Nhiên liệu hóa thạch và chu trình carbon',
    titleEn: 'Fossil fuels and carbon cycle',
    curriculumLessonVi: 'KHTN 9 · Bài 35: Nhiên liệu hóa thạch. Chu trình carbon (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 9,
    descriptionVi: 'Phân loại quá trình hấp thụ/thải CO2.',
    targetCompetenciesVi: ['Đốt hóa thạch thải carbon chôn vùi hàng triệu năm, mất cân bằng chu trình carbon.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF57-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Đốt hóa thạch thải carbon chôn vùi hàng triệu năm, mất cân bằng chu trình carbon.',
        mathFormulaLatex: '$CH_4 + 2O_2 \\to CO_2 + 2H_2O$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn9-bai35-nhien-lieu-hoa-thach-chu-trinh-carbon', 'wf57', 'OL3D-EQP-TUB-0001'),
      },
    ],
  },
  // WF-58: KHTN 9 · Bài 51: Sự phát sinh và phát triển của sự sống trên Trái Đất (đợt 8, lõi conceptCore một nguồn)
  'WF-58': {
    workflowId: 'WF-58',
    titleVi: 'Phát sinh và phát triển sự sống',
    titleEn: 'Origin and development of life',
    curriculumLessonVi: 'KHTN 9 · Bài 51: Sự phát sinh và phát triển của sự sống trên Trái Đất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 9,
    descriptionVi: 'Xếp thẻ mốc sự sống lên bàn dòng thời gian tỉ lệ tuyến tính (lõi timelineCore, mốc có nguồn; thiết bị chưa qua cổng 5 trục ≥80).',
    targetCompetenciesVi: ['Xếp đúng thứ tự mốc sự sống có nguồn và đọc tỉ lệ thời gian địa chất'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF58-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra.',
        scientificConceptVi: 'Mốc tuổi có nguồn (USGS/ICS/Nature 2017); mốc CHƯA KIỂM CHỨNG không chấm cứng; chim là khủng long còn sống.',
        mathFormulaLatex: '$4{,}54$ tỉ năm',
        requiredArchetypes: ['life-timeline'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn9-bai51-phat-sinh-su-song', 'wf58', 'OL3D-EQP-TML-0001'),
      },
    ],
  },
  'WF-59': {
    workflowId: 'WF-59',
    titleVi: 'Khối lượng riêng của vật rắn',
    titleEn: 'Density of a solid',
    curriculumLessonVi: 'KHTN 8 · Bài 13: Khối lượng riêng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 8,
    descriptionVi: 'Đo m bằng cân, V bằng mực nước dâng trong ống đong, tính ρ = m/V từ số đo thật trên bàn.',
    targetCompetenciesVi: ['ρ = m/V; cùng thể tích, khối lượng càng lớn thì khối lượng riêng càng lớn'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF59-STEP-01',
        titleVi: 'Bước 1: Cân vật rắn mẫu',
        titleEn: 'Step 1: Weigh the solid sample',
        instructionVi: 'Thiết bị đã bố trí sẵn. Kéo vật rắn mẫu đặt lên đĩa cân, đọc khối lượng m.',
        scientificConceptVi: 'Khối lượng riêng cần khối lượng đo thật, không lấy số ghi sẵn.',
        mathFormulaLatex: '$\\rho = \\frac{m}{V}$',
        requiredArchetypes: ['electronic-balance','solid-cylinder'],
        suggestedActionVi: 'Đặt vật mẫu lên đĩa cân',
        validationGuard: densityGuard('wf59', 1),
      },      {
        stepIndex: 2,
        stepId: 'WF59-STEP-02',
        titleVi: 'Bước 2: Đo thể tích bằng ống đong',
        titleEn: 'Step 2: Measure volume with the cylinder',
        instructionVi: 'Thả vật mẫu chìm hẳn vào ống đong có nước, đọc mực nước dâng V = V₂ − V₁.',
        scientificConceptVi: 'Vật rắn không thấm nước chiếm chỗ đúng bằng thể tích của nó.',
        mathFormulaLatex: '$V = V_2 - V_1$',
        requiredArchetypes: ['graduated-cylinder','solid-cylinder'],
        suggestedActionVi: 'Thả vật mẫu chìm vào ống đong',
        validationGuard: densityGuard('wf59', 2),
      },      {
        stepIndex: 3,
        stepId: 'WF59-STEP-03',
        titleVi: 'Bước 3: Tính khối lượng riêng',
        titleEn: 'Step 3: Compute density',
        instructionVi: 'Từ m và V đã đo, tính ρ = m/V (g/cm³), ghi kèm sai số theo ĐCNN của cân và ống đong.',
        scientificConceptVi: 'ρ cho biết khối lượng của một đơn vị thể tích chất.',
        mathFormulaLatex: '$\\rho = \\frac{m}{V}$',
        requiredArchetypes: ['electronic-balance','graduated-cylinder'],
        suggestedActionVi: 'Đối chiếu m, V rồi tính ρ',
        validationGuard: densityGuard('wf59', 3),
      }
    ],
  },
  'WF-60': {
    workflowId: 'WF-60',
    titleVi: 'Thực hành xác định khối lượng riêng',
    titleEn: 'Practical: determining density',
    curriculumLessonVi: 'KHTN 8 · Bài 14: Thực hành xác định khối lượng riêng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 8,
    descriptionVi: 'Quy trình trọn bài: cân m, đo V bằng ống đong, tính ρ ± sai số ĐCNN; lặp lại để kiểm tra.',
    targetCompetenciesVi: ['Đo lặp lại và ghi sai số giúp kết quả khối lượng riêng tin cậy hơn'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF60-STEP-01',
        titleVi: 'Bước 1: Cân vật rắn mẫu',
        titleEn: 'Step 1: Weigh the solid sample',
        instructionVi: 'Thiết bị đã bố trí sẵn. Đặt vật mẫu lên đĩa cân, ghi m kèm ĐCNN của cân.',
        scientificConceptVi: 'Ghi số đo kèm đơn vị và ĐCNN ngay khi đo.',
        mathFormulaLatex: '$m$ (g)',
        requiredArchetypes: ['electronic-balance','solid-cylinder'],
        suggestedActionVi: 'Đặt vật mẫu lên đĩa cân',
        validationGuard: densityGuard('wf60', 1),
      },      {
        stepIndex: 2,
        stepId: 'WF60-STEP-02',
        titleVi: 'Bước 2: Đo thể tích bằng ống đong',
        titleEn: 'Step 2: Measure volume with the cylinder',
        instructionVi: 'Đọc mực nước ban đầu, thả vật chìm hẳn, đọc mực mới; V là hiệu hai mực. Mắt ngang đáy mặt khum khi đọc.',
        scientificConceptVi: 'Đọc ống đong sai vị trí mắt gây sai số thị sai.',
        mathFormulaLatex: '$V = V_2 - V_1$',
        requiredArchetypes: ['graduated-cylinder','solid-cylinder'],
        suggestedActionVi: 'Thả vật mẫu chìm vào ống đong',
        validationGuard: densityGuard('wf60', 2),
      },      {
        stepIndex: 3,
        stepId: 'WF60-STEP-03',
        titleVi: 'Bước 3: Tính ρ và nhận xét sai số',
        titleEn: 'Step 3: Compute ρ and discuss uncertainty',
        instructionVi: 'Tính ρ = m/V, đổi ra kg/m³ (×1000), nhận xét sai số từ ĐCNN cân/ống đong.',
        scientificConceptVi: '1 g/cm³ = 1000 kg/m³.',
        mathFormulaLatex: '$\\rho = \\frac{m}{V}$',
        requiredArchetypes: ['electronic-balance','graduated-cylinder'],
        suggestedActionVi: 'Tính ρ từ m, V đã đo',
        validationGuard: densityGuard('wf60', 3),
      }
    ],
  },
  'WF-61': {
    workflowId: 'WF-61',
    titleVi: 'Thực hành đo I và U bằng đồng hồ kim',
    titleEn: 'Practical: measuring I and U with analog meters',
    curriculumLessonVi: 'KHTN 8 · Bài 25: Thực hành đo cường độ dòng điện và hiệu điện thế (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics',
    gradeLevel: 8,
    descriptionVi: 'Mắc ampe kế kim nối tiếp, vôn kế kim song song, chọn thang, đọc kim và ĐCNN.',
    targetCompetenciesVi: ['Chọn thang lớn trước rồi hạ dần; đọc kim kèm ĐCNN = thang đầy/30 vạch'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF61-STEP-01',
        titleVi: 'Bước 1: Mắc đồng hồ kim đúng cách',
        titleEn: 'Step 1: Connect the analog meters',
        instructionVi: 'Thiết bị đã bố trí sẵn, chưa nối dây. Nối ampe kế kim nối tiếp với bóng đèn, vôn kế kim song song qua bóng; khóa K để mở khi nối dây.',
        scientificConceptVi: 'Ampe kế điện trở rất nhỏ mắc nối tiếp; vôn kế điện trở rất lớn mắc song song.',
        mathFormulaLatex: '$I$ nối tiếp, $U$ song song',
        requiredArchetypes: ['analog-ammeter','analog-voltmeter','incandescent-lamp-socket'],
        suggestedActionVi: 'Nối dây mạch đèn với hai đồng hồ kim',
        validationGuard: analogMeterGuard(1),
      },      {
        stepIndex: 2,
        stepId: 'WF61-STEP-02',
        titleVi: 'Bước 2: Đóng khóa K, chọn thang, đọc kim',
        titleEn: 'Step 2: Close the switch, choose ranges, read needles',
        instructionVi: 'Đóng khóa K. Kim chạm kịch thì đổi thang lớn hơn; kim lệch ít mới hạ thang để đọc chính xác hơn.',
        scientificConceptVi: 'Quá thang làm kim chạm kịch và có thể hỏng đồng hồ thật.',
        mathFormulaLatex: '$\\text{ĐCNN} = \\frac{\\text{thang đầy}}{30}$',
        requiredArchetypes: ['analog-ammeter','analog-voltmeter'],
        suggestedActionVi: 'Đóng khóa K rồi đọc hai kim',
        validationGuard: analogMeterGuard(2),
      },      {
        stepIndex: 3,
        stepId: 'WF61-STEP-03',
        titleVi: 'Bước 3: Ghi số đo kèm ĐCNN',
        titleEn: 'Step 3: Record readings with least count',
        instructionVi: 'Ghi I, U kèm sai số ±½ ĐCNN của thang đang dùng vào bảng số liệu.',
        scientificConceptVi: 'Số đo thực hành luôn ghi kèm đơn vị và sai số dụng cụ.',
        mathFormulaLatex: '$\\Delta = \\frac{\\text{ĐCNN}}{2}$',
        requiredArchetypes: ['analog-ammeter','analog-voltmeter'],
        suggestedActionVi: 'Đối chiếu số đọc và ĐCNN',
        validationGuard: analogMeterGuard(3),
      }
    ],
  },
  'WF-62': {
    workflowId: 'WF-62',
    titleVi: 'Phản ứng hóa học',
    titleEn: 'Chemical reactions',
    curriculumLessonVi: 'KHTN 8 · Bài 2: Phản ứng hóa học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Nhận biết dấu hiệu phản ứng: khí, kết tủa, đổi màu, tỏa nhiệt; phân biệt biến đổi vật lí.',
    targetCompetenciesVi: ['Nhận biết dấu hiệu phản ứng: khí, kết tủa, đổi màu, tỏa nhiệt; phân biệt biến đổi vật lí.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF62-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Nhận biết dấu hiệu phản ứng: khí, kết tủa, đổi màu, tỏa nhiệt; phân biệt biến đổi vật lí.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai02-phan-ung-hoa-hoc', 'wf62', 'OL3D-EQP-TUB-0001'),
      }
    ],
  },
  'WF-63': {
    workflowId: 'WF-63',
    titleVi: 'Bảo toàn khối lượng, phương trình hóa học',
    titleEn: 'Conservation of mass, chemical equations',
    curriculumLessonVi: 'KHTN 8 · Bài 5: Bảo toàn khối lượng, phương trình hóa học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Tổng khối lượng chất phản ứng bằng tổng khối lượng sản phẩm; cân bằng phương trình.',
    targetCompetenciesVi: ['Tổng khối lượng chất phản ứng bằng tổng khối lượng sản phẩm; cân bằng phương trình.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF63-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Tổng khối lượng chất phản ứng bằng tổng khối lượng sản phẩm; cân bằng phương trình.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai05-bao-toan-khoi-luong-phuong-trinh-hoa-hoc', 'wf63', 'OL3D-EQP-TUB-0001'),
      }
    ],
  },
  'WF-64': {
    workflowId: 'WF-64',
    titleVi: 'Tính theo phương trình hóa học',
    titleEn: 'Calculations from chemical equations',
    curriculumLessonVi: 'KHTN 8 · Bài 6: Tính theo phương trình hóa học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'n = m/M; tỉ lệ mol theo hệ số phương trình đã cân bằng.',
    targetCompetenciesVi: ['n = m/M; tỉ lệ mol theo hệ số phương trình đã cân bằng.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF64-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'n = m/M; tỉ lệ mol theo hệ số phương trình đã cân bằng.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai06-tinh-theo-phuong-trinh-hoa-hoc', 'wf64', 'OL3D-EQP-TUB-0001'),
      }
    ],
  },
  'WF-65': {
    workflowId: 'WF-65',
    titleVi: 'Tốc độ phản ứng, chất xúc tác',
    titleEn: 'Reaction rate and catalysts',
    curriculumLessonVi: 'KHTN 8 · Bài 7: Tốc độ phản ứng, chất xúc tác (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Nhiệt độ, nồng độ, diện tích tiếp xúc, xúc tác làm thay đổi tốc độ phản ứng.',
    targetCompetenciesVi: ['Nhiệt độ, nồng độ, diện tích tiếp xúc, xúc tác làm thay đổi tốc độ phản ứng.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF65-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Nhiệt độ, nồng độ, diện tích tiếp xúc, xúc tác làm thay đổi tốc độ phản ứng.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai07-toc-do-phan-ung-chat-xuc-tac', 'wf65', 'OL3D-EQP-TUB-0001'),
      }
    ],
  },
  'WF-66': {
    workflowId: 'WF-66',
    titleVi: 'Acid',
    titleEn: 'Acids',
    curriculumLessonVi: 'KHTN 8 · Bài 8: Acid (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Acid làm quỳ tím hóa đỏ, tác dụng kim loại/carbonate/base; mô phỏng an toàn.',
    targetCompetenciesVi: ['Acid làm quỳ tím hóa đỏ, tác dụng kim loại/carbonate/base; mô phỏng an toàn.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF66-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Acid làm quỳ tím hóa đỏ, tác dụng kim loại/carbonate/base; mô phỏng an toàn.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai08-acid', 'wf66', 'OL3D-EQP-TUB-0001'),
      }
    ],
  },
  'WF-67': {
    workflowId: 'WF-67',
    titleVi: 'Oxide',
    titleEn: 'Oxides',
    curriculumLessonVi: 'KHTN 8 · Bài 10: Oxide (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Oxide base thường của kim loại, oxide acid thường của phi kim.',
    targetCompetenciesVi: ['Oxide base thường của kim loại, oxide acid thường của phi kim.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF67-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Oxide base thường của kim loại, oxide acid thường của phi kim.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai10-oxide', 'wf67', 'OL3D-EQP-TUB-0001'),
      }
    ],
  },
  'WF-68': {
    workflowId: 'WF-68',
    titleVi: 'Muối',
    titleEn: 'Salts',
    curriculumLessonVi: 'KHTN 8 · Bài 11: Muối (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Tính tan của muối, phản ứng tạo kết tủa, cô cạn thu muối.',
    targetCompetenciesVi: ['Tính tan của muối, phản ứng tạo kết tủa, cô cạn thu muối.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF68-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Tính tan của muối, phản ứng tạo kết tủa, cô cạn thu muối.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai11-muoi', 'wf68', 'OL3D-EQP-TUB-0001'),
      }
    ],
  },
  'WF-69': {
    workflowId: 'WF-69',
    titleVi: 'Phân bón hóa học',
    titleEn: 'Chemical fertilizers',
    curriculumLessonVi: 'KHTN 8 · Bài 12: Phân bón hóa học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry',
    gradeLevel: 8,
    descriptionVi: 'Vai trò N/P/K, nhãn NPK, bón đúng liều tránh ô nhiễm.',
    targetCompetenciesVi: ['Vai trò N/P/K, nhãn NPK, bón đúng liều tránh ô nhiễm.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF69-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Vai trò N/P/K, nhãn NPK, bón đúng liều tránh ô nhiễm.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['test-tube'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai12-phan-bon-hoa-hoc', 'wf69', 'OL3D-EQP-TUB-0001'),
      }
    ],
  },
  'WF-70': {
    workflowId: 'WF-70',
    titleVi: 'Môi trường, nhân tố sinh thái',
    titleEn: 'Environment and ecological factors',
    curriculumLessonVi: 'KHTN 8 · Bài 41: Môi trường, nhân tố sinh thái (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 8,
    descriptionVi: 'Nhân tố vô sinh và hữu sinh tác động lên sinh vật.',
    targetCompetenciesVi: ['Nhân tố vô sinh và hữu sinh tác động lên sinh vật.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF70-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Nhân tố vô sinh và hữu sinh tác động lên sinh vật.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['beaker-250'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai41-moi-truong-nhan-to-sinh-thai', 'wf70', 'OL3D-EQP-BKR-0001'),
      }
    ],
  },
  'WF-71': {
    workflowId: 'WF-71',
    titleVi: 'Quần thể sinh vật',
    titleEn: 'Populations',
    curriculumLessonVi: 'KHTN 8 · Bài 42: Quần thể sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 8,
    descriptionVi: 'Quần thể cùng loài; mật độ, tỉ lệ giới tính, thành phần tuổi.',
    targetCompetenciesVi: ['Quần thể cùng loài; mật độ, tỉ lệ giới tính, thành phần tuổi.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF71-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Quần thể cùng loài; mật độ, tỉ lệ giới tính, thành phần tuổi.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['beaker-250'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai42-quan-the-sinh-vat', 'wf71', 'OL3D-EQP-BKR-0001'),
      }
    ],
  },
  'WF-72': {
    workflowId: 'WF-72',
    titleVi: 'Quần xã sinh vật',
    titleEn: 'Communities',
    curriculumLessonVi: 'KHTN 8 · Bài 43: Quần xã sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 8,
    descriptionVi: 'Độ đa dạng, loài ưu thế, loài đặc trưng của quần xã.',
    targetCompetenciesVi: ['Độ đa dạng, loài ưu thế, loài đặc trưng của quần xã.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF72-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Độ đa dạng, loài ưu thế, loài đặc trưng của quần xã.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['beaker-250'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai43-quan-xa-sinh-vat', 'wf72', 'OL3D-EQP-BKR-0001'),
      }
    ],
  },
  'WF-73': {
    workflowId: 'WF-73',
    titleVi: 'Hệ sinh thái',
    titleEn: 'Ecosystems',
    curriculumLessonVi: 'KHTN 8 · Bài 44: Hệ sinh thái (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 8,
    descriptionVi: 'Chuỗi/lưới thức ăn, năng lượng giảm qua bậc dinh dưỡng.',
    targetCompetenciesVi: ['Chuỗi/lưới thức ăn, năng lượng giảm qua bậc dinh dưỡng.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF73-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Chuỗi/lưới thức ăn, năng lượng giảm qua bậc dinh dưỡng.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['beaker-250'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai44-he-sinh-thai', 'wf73', 'OL3D-EQP-BKR-0001'),
      }
    ],
  },
  'WF-74': {
    workflowId: 'WF-74',
    titleVi: 'Sinh quyển',
    titleEn: 'The biosphere',
    curriculumLessonVi: 'KHTN 8 · Bài 45: Sinh quyển (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 8,
    descriptionVi: 'Sinh quyển gồm phần có sự sống của khí quyển, thủy quyển, thạch quyển.',
    targetCompetenciesVi: ['Sinh quyển gồm phần có sự sống của khí quyển, thủy quyển, thạch quyển.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF74-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Sinh quyển gồm phần có sự sống của khí quyển, thủy quyển, thạch quyển.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['beaker-250'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai45-sinh-quyen', 'wf74', 'OL3D-EQP-BKR-0001'),
      }
    ],
  },
  'WF-75': {
    workflowId: 'WF-75',
    titleVi: 'Cân bằng tự nhiên',
    titleEn: 'Natural balance',
    curriculumLessonVi: 'KHTN 8 · Bài 46: Cân bằng tự nhiên (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 8,
    descriptionVi: 'Hệ sinh thái tự điều chỉnh; tác động quá mức gây mất cân bằng.',
    targetCompetenciesVi: ['Hệ sinh thái tự điều chỉnh; tác động quá mức gây mất cân bằng.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF75-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Hệ sinh thái tự điều chỉnh; tác động quá mức gây mất cân bằng.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['beaker-250'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai46-can-bang-tu-nhien', 'wf75', 'OL3D-EQP-BKR-0001'),
      }
    ],
  },
  'WF-76': {
    workflowId: 'WF-76',
    titleVi: 'Bảo vệ môi trường',
    titleEn: 'Protecting the environment',
    curriculumLessonVi: 'KHTN 8 · Bài 47: Bảo vệ môi trường (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology',
    gradeLevel: 8,
    descriptionVi: 'Hành động bảo vệ môi trường và hành động gây ô nhiễm.',
    targetCompetenciesVi: ['Hành động bảo vệ môi trường và hành động gây ô nhiễm.'],
    steps: [
      {
        stepIndex: 1,
        stepId: 'WF76-STEP-01',
        titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài',
        titleEn: 'Complete the lesson interactive model task',
        instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Hóa chất/số liệu sinh thái chỉ là mô phỏng học tập.',
        scientificConceptVi: 'Hành động bảo vệ môi trường và hành động gây ô nhiễm.',
        mathFormulaLatex: '$\\text{mô hình học tập}$',
        requiredArchetypes: ['beaker-250'],
        suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
        validationGuard: conceptGuard('khtn8-bai47-bao-ve-moi-truong', 'wf76', 'OL3D-EQP-BKR-0001'),
      }
    ],
  },
  'WF-77': {
    workflowId: 'WF-77', titleVi: 'Mol và tỉ khối chất khí', titleEn: 'Moles and gas density',
    curriculumLessonVi: 'KHTN 8 · Bài 3: Mol và tỉ khối chất khí (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 8,
    descriptionVi: 'Mol và tỉ khối khí — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Mol và tỉ khối khí'],
    steps: [{ stepIndex: 1, stepId: 'WF77-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Mol và tỉ khối khí', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['test-tube'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai03-mol-va-ti-khoi-chat-khi', 'wf77', 'OL3D-EQP-TUB-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân để lấy khối lượng tính số mol', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-78': {
    workflowId: 'WF-78', titleVi: 'Áp suất trên một bề mặt', titleEn: 'Pressure on a surface',
    curriculumLessonVi: 'KHTN 8 · Bài 15: Áp suất trên một bề mặt (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 8,
    descriptionVi: 'Áp suất p = F/S — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Áp suất p = F/S'],
    steps: [{ stepIndex: 1, stepId: 'WF78-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Áp suất p = F/S', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['solid-block'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai15-ap-suat-tren-mot-be-mat', 'wf78', 'OL3D-EQP-BLK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001', 'OL3D-EQP-WGT-0001']), reasonVi: 'Chưa đặt khối/quả nặng lên đĩa cân để đo lực ép F = m·g (diện tích S đo bằng thước)', hintVi: 'Kéo khối hoặc quả nặng đặt lên đĩa cân' }),
    }],
  },
  'WF-79': {
    workflowId: 'WF-79', titleVi: 'Áp suất chất lỏng. Áp suất khí quyển', titleEn: 'Liquid and atmospheric pressure',
    curriculumLessonVi: 'KHTN 8 · Bài 16: Áp suất chất lỏng. Áp suất khí quyển (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 8,
    descriptionVi: 'Áp suất chất lỏng — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Áp suất chất lỏng'],
    steps: [{ stepIndex: 1, stepId: 'WF79-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Áp suất chất lỏng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['beaker-250'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen', 'wf79', 'OL3D-EQP-BKR-0001', { check: (i) => i.some((x) => x.assetId === 'OL3D-EQP-SLD-0001' && x.instanceState.attachmentSlot === 'inside-vessel'), reasonVi: 'Chưa thả vật mẫu chìm vào cốc/ống đong để quan sát độ sâu h và mực chất lỏng dâng', hintVi: 'Kéo vật rắn mẫu thả chìm vào cốc nước' }),
    }],
  },
  'WF-80': {
    workflowId: 'WF-80', titleVi: 'Tác dụng của dòng điện', titleEn: 'Effects of electric current',
    curriculumLessonVi: 'KHTN 8 · Bài 23: Tác dụng của dòng điện (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 8,
    descriptionVi: 'Tác dụng dòng điện — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Tác dụng dòng điện'],
    steps: [{ stepIndex: 1, stepId: 'WF80-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tác dụng dòng điện', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['incandescent-lamp-socket'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai23-tac-dung-cua-dong-dien', 'wf80', 'OL3D-EQP-SOC-0001', { check: (i) => onBench(i, 'OL3D-EQP-SOC-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn chưa sáng — chưa nối mạch kín/cấp nguồn để thấy tác dụng phát sáng và nhiệt của dòng điện', hintVi: 'Nối dây nguồn–khóa K–đèn, bật nguồn, đóng khóa K' }),
    }],
  },
  'WF-81': {
    workflowId: 'WF-81', titleVi: 'Sự truyền nhiệt', titleEn: 'Heat transfer',
    curriculumLessonVi: 'KHTN 8 · Bài 28: Sự truyền nhiệt (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 8,
    descriptionVi: 'Truyền nhiệt — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Truyền nhiệt'],
    steps: [{ stepIndex: 1, stepId: 'WF81-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Truyền nhiệt', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['alcohol-burner'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai28-su-truyen-nhiet', 'wf81', 'OL3D-EQP-ALC-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn đun cốc nước tới khi nhiệt kế tăng trên 30 °C để quan sát truyền nhiệt', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-82': {
    workflowId: 'WF-82', titleVi: 'Sự nở vì nhiệt', titleEn: 'Thermal expansion',
    curriculumLessonVi: 'KHTN 8 · Bài 29: Sự nở vì nhiệt (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 8,
    descriptionVi: 'Nở vì nhiệt — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Nở vì nhiệt'],
    steps: [{ stepIndex: 1, stepId: 'WF82-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nở vì nhiệt', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['thermometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai29-su-no-vi-nhiet', 'wf82', 'OL3D-EQP-THM-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn đun nóng tới khi nhiệt kế tăng trên 30 °C để quan sát nở vì nhiệt', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-83': {
    workflowId: 'WF-83', titleVi: 'Khái quát cơ thể người', titleEn: 'Overview of the human body',
    curriculumLessonVi: 'KHTN 8 · Bài 30: Khái quát cơ thể người (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Cơ thể người — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Cơ thể người'],
    steps: [{ stepIndex: 1, stepId: 'WF83-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Cơ thể người', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai30-khai-quat-co-the-nguoi', 'wf83', 'OL3D-EQP-MIC-0001'),
    }],
  },
  'WF-84': {
    workflowId: 'WF-84', titleVi: 'Hệ vận động', titleEn: 'Musculoskeletal system',
    curriculumLessonVi: 'KHTN 8 · Bài 31: Hệ vận động (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Hệ vận động — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Hệ vận động'],
    steps: [{ stepIndex: 1, stepId: 'WF84-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Hệ vận động', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai31-he-van-dong', 'wf84', 'OL3D-EQP-DYN-0001'),
    }],
  },
  'WF-85': {
    workflowId: 'WF-85', titleVi: 'Dinh dưỡng, tiêu hóa', titleEn: 'Nutrition and digestion',
    curriculumLessonVi: 'KHTN 8 · Bài 32: Dinh dưỡng, tiêu hóa (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Tiêu hóa — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Tiêu hóa'],
    steps: [{ stepIndex: 1, stepId: 'WF85-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tiêu hóa', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['ph-meter'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai32-dinh-duong-tieu-hoa', 'wf85', 'OL3D-EQP-PHM-0001'),
    }],
  },
  'WF-86': {
    workflowId: 'WF-86', titleVi: 'Máu, hệ tuần hoàn', titleEn: 'Blood and circulation',
    curriculumLessonVi: 'KHTN 8 · Bài 33: Máu, hệ tuần hoàn (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Tuần hoàn — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Tuần hoàn'],
    steps: [{ stepIndex: 1, stepId: 'WF86-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tuần hoàn', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai33-mau-he-tuan-hoan', 'wf86', 'OL3D-EQP-MIC-0001'),
    }],
  },
  'WF-87': {
    workflowId: 'WF-87', titleVi: 'Hệ hô hấp', titleEn: 'Respiratory system',
    curriculumLessonVi: 'KHTN 8 · Bài 34: Hệ hô hấp (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Hô hấp — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Hô hấp'],
    steps: [{ stepIndex: 1, stepId: 'WF87-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Hô hấp', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['digital-stopwatch'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai34-he-ho-hap', 'wf87', 'OL3D-EQP-STW-0001'),
    }],
  },
  'WF-88': {
    workflowId: 'WF-88', titleVi: 'Hệ bài tiết', titleEn: 'Excretory system',
    curriculumLessonVi: 'KHTN 8 · Bài 35: Hệ bài tiết (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Bài tiết — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Bài tiết'],
    steps: [{ stepIndex: 1, stepId: 'WF88-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Bài tiết', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['graduated-cylinder'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai35-he-bai-tiet', 'wf88', 'OL3D-EQP-CYL-0001'),
    }],
  },
  'WF-89': {
    workflowId: 'WF-89', titleVi: 'Điều hòa môi trường trong', titleEn: 'Homeostasis',
    curriculumLessonVi: 'KHTN 8 · Bài 36: Điều hòa môi trường trong (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Cân bằng nội môi — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Cân bằng nội môi'],
    steps: [{ stepIndex: 1, stepId: 'WF89-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Cân bằng nội môi', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['thermometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai36-dieu-hoa-moi-truong-trong', 'wf89', 'OL3D-EQP-THM-0001'),
    }],
  },
  'WF-90': {
    workflowId: 'WF-90', titleVi: 'Hệ thần kinh, giác quan', titleEn: 'Nervous system and senses',
    curriculumLessonVi: 'KHTN 8 · Bài 37: Hệ thần kinh, giác quan (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Thần kinh, giác quan — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Thần kinh, giác quan'],
    steps: [{ stepIndex: 1, stepId: 'WF90-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Thần kinh, giác quan', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnifying-glass'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai37-he-than-kinh-giac-quan', 'wf90', 'OL3D-EQP-MAG-0001'),
    }],
  },
  'WF-91': {
    workflowId: 'WF-91', titleVi: 'Hệ nội tiết', titleEn: 'Endocrine system',
    curriculumLessonVi: 'KHTN 8 · Bài 38: Hệ nội tiết (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Nội tiết — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Nội tiết'],
    steps: [{ stepIndex: 1, stepId: 'WF91-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nội tiết', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['test-tube'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai38-he-noi-tiet', 'wf91', 'OL3D-EQP-TUB-0001'),
    }],
  },
  'WF-92': {
    workflowId: 'WF-92', titleVi: 'Da, điều hòa thân nhiệt', titleEn: 'Skin and thermoregulation',
    curriculumLessonVi: 'KHTN 8 · Bài 39: Da, điều hòa thân nhiệt (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Da, thân nhiệt — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Da, thân nhiệt'],
    steps: [{ stepIndex: 1, stepId: 'WF92-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Da, thân nhiệt', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['thermometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai39-da-dieu-hoa-than-nhiet', 'wf92', 'OL3D-EQP-THM-0001'),
    }],
  },
  'WF-93': {
    workflowId: 'WF-93', titleVi: 'Sinh sản ở người', titleEn: 'Human reproduction',
    curriculumLessonVi: 'KHTN 8 · Bài 40: Sinh sản ở người (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 8,
    descriptionVi: 'Sinh sản ở người — mô hình thẻ lõi conceptCore một nguồn, thiết bị neo bố trí sẵn, đạt có điều kiện chờ chấm.',
    targetCompetenciesVi: ['Sinh sản ở người'],
    steps: [{ stepIndex: 1, stepId: 'WF93-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Sinh sản ở người', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn8-bai40-sinh-san-o-nguoi', 'wf93', 'OL3D-EQP-MIC-0001'),
    }],
  },
  'WF-94': {
    workflowId: 'WF-94', titleVi: 'Nguyên tử', titleEn: 'Atoms',
    curriculumLessonVi: 'KHTN 7 · Bài 2: Nguyên tử (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 7,
    descriptionVi: 'Nguyên tử — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nguyên tử'],
    steps: [{ stepIndex: 1, stepId: 'WF94-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nguyên tử', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['chemical-sample'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai02-nguyen-tu', 'wf94', 'OL3D-EQP-NAC-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-95': {
    workflowId: 'WF-95', titleVi: 'Nguyên tố hoá học', titleEn: 'Chemical elements',
    curriculumLessonVi: 'KHTN 7 · Bài 3: Nguyên tố hoá học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 7,
    descriptionVi: 'Nguyên tố — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nguyên tố'],
    steps: [{ stepIndex: 1, stepId: 'WF95-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nguyên tố', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['chemical-sample'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai03-nguyen-to-hoa-hoc', 'wf95', 'OL3D-EQP-NAC-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-96': {
    workflowId: 'WF-96', titleVi: 'Sơ lược về bảng tuần hoàn các nguyên tố hoá học', titleEn: 'The periodic table',
    curriculumLessonVi: 'KHTN 7 · Bài 4: Sơ lược về bảng tuần hoàn các nguyên tố hoá học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 7,
    descriptionVi: 'Bảng tuần hoàn — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Bảng tuần hoàn'],
    steps: [{ stepIndex: 1, stepId: 'WF96-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Bảng tuần hoàn', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['ph-indicator-strip'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai04-so-luoc-ve-bang-tuan-hoan-cac-nguyen-to-hoa-hoc', 'wf96', 'OL3D-EQP-LIT-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-97': {
    workflowId: 'WF-97', titleVi: 'Phân tử – Đơn chất – Hợp chất', titleEn: 'Molecules, elements and compounds',
    curriculumLessonVi: 'KHTN 7 · Bài 5: Phân tử – Đơn chất – Hợp chất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 7,
    descriptionVi: 'Phân tử, hợp chất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Phân tử, hợp chất'],
    steps: [{ stepIndex: 1, stepId: 'WF97-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Phân tử, hợp chất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['test-tube'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai05-phan-tu-don-chat-hop-chat', 'wf97', 'OL3D-EQP-TUB-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-98': {
    workflowId: 'WF-98', titleVi: 'Giới thiệu về liên kết hoá học', titleEn: 'Chemical bonds',
    curriculumLessonVi: 'KHTN 7 · Bài 6: Giới thiệu về liên kết hoá học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 7,
    descriptionVi: 'Liên kết hoá học — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Liên kết hoá học'],
    steps: [{ stepIndex: 1, stepId: 'WF98-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Liên kết hoá học', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['test-tube'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai06-gioi-thieu-ve-lien-ket-hoa-hoc', 'wf98', 'OL3D-EQP-TUB-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-99': {
    workflowId: 'WF-99', titleVi: 'Hoá trị và công thức hoá học', titleEn: 'Valency and chemical formulas',
    curriculumLessonVi: 'KHTN 7 · Bài 7: Hoá trị và công thức hoá học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 7,
    descriptionVi: 'Hoá trị, công thức — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Hoá trị, công thức'],
    steps: [{ stepIndex: 1, stepId: 'WF99-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Hoá trị, công thức', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['electronic-balance'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai07-hoa-tri-va-cong-thuc-hoa-hoc', 'wf99', 'OL3D-EQP-BAL-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-100': {
    workflowId: 'WF-100', titleVi: 'Đồ thị quãng đường – thời gian', titleEn: 'Distance–time graphs',
    curriculumLessonVi: 'KHTN 7 · Bài 10: Đồ thị quãng đường – thời gian (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Đồ thị s–t — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Đồ thị s–t'],
    steps: [{ stepIndex: 1, stepId: 'WF100-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Đồ thị s–t', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai10-do-thi-quang-duong-thoi-gian', 'wf100', 'OL3D-EQP-TRK-0001'),
    }],
  },
  'WF-101': {
    workflowId: 'WF-101', titleVi: 'Thảo luận về ảnh hưởng của tốc độ trong an toàn giao thông', titleEn: 'Speed and road safety',
    curriculumLessonVi: 'KHTN 7 · Bài 11: Thảo luận về ảnh hưởng của tốc độ trong an toàn giao thông (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Tốc độ, an toàn — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Tốc độ, an toàn'],
    steps: [{ stepIndex: 1, stepId: 'WF101-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tốc độ, an toàn', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai11-thao-luan-ve-anh-huong-cua-toc-do-trong-an-toan-giao-thong', 'wf101', 'OL3D-EQP-TRK-0001'),
    }],
  },
  'WF-102': {
    workflowId: 'WF-102', titleVi: 'Sóng âm', titleEn: 'Sound waves',
    curriculumLessonVi: 'KHTN 7 · Bài 12: Sóng âm (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Sóng âm — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Sóng âm'],
    steps: [{ stepIndex: 1, stepId: 'WF102-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Sóng âm', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai12-song-am', 'wf102', 'OL3D-EQP-DYN-0001'),
    }],
  },
  'WF-103': {
    workflowId: 'WF-103', titleVi: 'Độ to và độ cao của âm', titleEn: 'Loudness and pitch',
    curriculumLessonVi: 'KHTN 7 · Bài 13: Độ to và độ cao của âm (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Độ to, độ cao âm — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Độ to, độ cao âm'],
    steps: [{ stepIndex: 1, stepId: 'WF103-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Độ to, độ cao âm', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai13-do-to-va-do-cao-cua-am', 'wf103', 'OL3D-EQP-DYN-0001'),
    }],
  },
  'WF-104': {
    workflowId: 'WF-104', titleVi: 'Phản xạ âm, chống ô nhiễm tiếng ồn', titleEn: 'Echo and noise pollution',
    curriculumLessonVi: 'KHTN 7 · Bài 14: Phản xạ âm, chống ô nhiễm tiếng ồn (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Phản xạ âm — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Phản xạ âm'],
    steps: [{ stepIndex: 1, stepId: 'WF104-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Phản xạ âm', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-screen'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai14-phan-xa-am-chong-o-nhiem-tieng-on', 'wf104', 'OL3D-EQP-SCR-0001'),
    }],
  },
  'WF-105': {
    workflowId: 'WF-105', titleVi: 'Năng lượng ánh sáng. Tia sáng, vùng tối', titleEn: 'Light rays and shadows',
    curriculumLessonVi: 'KHTN 7 · Bài 15: Năng lượng ánh sáng. Tia sáng, vùng tối (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Tia sáng, vùng tối — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Tia sáng, vùng tối'],
    steps: [{ stepIndex: 1, stepId: 'WF105-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tia sáng, vùng tối', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai15-nang-luong-anh-sang-tia-sang-vung-toi', 'wf105', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-106': {
    workflowId: 'WF-106', titleVi: 'Sự phản xạ ánh sáng', titleEn: 'Reflection of light',
    curriculumLessonVi: 'KHTN 7 · Bài 16: Sự phản xạ ánh sáng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Phản xạ ánh sáng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Phản xạ ánh sáng'],
    steps: [{ stepIndex: 1, stepId: 'WF106-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Phản xạ ánh sáng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['laser-source'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai16-su-phan-xa-anh-sang', 'wf106', 'OL3D-EQP-LSR-0001', { check: (i) => onBench(i, 'OL3D-EQP-LSR-0001').some((l) => l.instanceState.isPoweredOn === true), reasonVi: 'Đèn laser chưa bật — chưa có tia sáng để quan sát', hintVi: 'Bấm nút ON trên đèn laser, không chiếu vào mắt' }),
    }],
  },
  'WF-107': {
    workflowId: 'WF-107', titleVi: 'Ảnh của vật qua gương phẳng', titleEn: 'Plane mirror images',
    curriculumLessonVi: 'KHTN 7 · Bài 17: Ảnh của vật qua gương phẳng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Ảnh gương phẳng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Ảnh gương phẳng'],
    steps: [{ stepIndex: 1, stepId: 'WF107-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Ảnh gương phẳng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-screen'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai17-anh-cua-vat-qua-guong-phang', 'wf107', 'OL3D-EQP-SCR-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-108': {
    workflowId: 'WF-108', titleVi: 'Nam châm', titleEn: 'Magnets',
    curriculumLessonVi: 'KHTN 7 · Bài 18: Nam châm (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Nam châm — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nam châm'],
    steps: [{ stepIndex: 1, stepId: 'WF108-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nam châm', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnetic-stirrer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai18-nam-cham', 'wf108', 'OL3D-EQP-STR-0001', { check: (i) => onBench(i, 'OL3D-EQP-STR-0001').some((l) => typeof l.instanceState.stirrerRpm === 'number' && l.instanceState.stirrerRpm > 0), reasonVi: 'Máy khuấy từ chưa quay — chưa thấy từ trường quay kéo cá từ', hintVi: 'Vặn núm tốc độ máy khuấy từ từ 100 rpm' }),
    }],
  },
  'WF-109': {
    workflowId: 'WF-109', titleVi: 'Từ trường', titleEn: 'Magnetic fields',
    curriculumLessonVi: 'KHTN 7 · Bài 19: Từ trường (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Từ trường — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Từ trường'],
    steps: [{ stepIndex: 1, stepId: 'WF109-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Từ trường', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnetic-stirrer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai19-tu-truong', 'wf109', 'OL3D-EQP-STR-0001', { check: (i) => onBench(i, 'OL3D-EQP-STR-0001').some((l) => typeof l.instanceState.stirrerRpm === 'number' && l.instanceState.stirrerRpm > 0), reasonVi: 'Máy khuấy từ chưa quay — chưa thấy từ trường quay kéo cá từ', hintVi: 'Vặn núm tốc độ máy khuấy từ từ 100 rpm' }),
    }],
  },
  'WF-110': {
    workflowId: 'WF-110', titleVi: 'Chế tạo nam châm điện đơn giản', titleEn: 'Electromagnets',
    curriculumLessonVi: 'KHTN 7 · Bài 20: Chế tạo nam châm điện đơn giản (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 7,
    descriptionVi: 'Nam châm điện — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nam châm điện'],
    steps: [{ stepIndex: 1, stepId: 'WF110-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nam châm điện', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['induction-coil-led'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai20-che-tao-nam-cham-dien-don-gian', 'wf110', 'OL3D-EQP-COIL-0001', { check: (i) => onBench(i, 'OL3D-EQP-SOC-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn chưa sáng — chưa nối mạch kín/cấp nguồn', hintVi: 'Nối dây pin–khóa K–đèn, đóng khóa K' }),
    }],
  },
  'WF-111': {
    workflowId: 'WF-111', titleVi: 'Khái quát về trao đổi chất và chuyển hoá năng lượng', titleEn: 'Metabolism overview',
    curriculumLessonVi: 'KHTN 7 · Bài 21: Khái quát về trao đổi chất và chuyển hoá năng lượng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Trao đổi chất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Trao đổi chất'],
    steps: [{ stepIndex: 1, stepId: 'WF111-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Trao đổi chất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai21-khai-quat-ve-trao-doi-chat-va-chuyen-hoa-nang-luong', 'wf111', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-112': {
    workflowId: 'WF-112', titleVi: 'Quang hợp ở thực vật', titleEn: 'Photosynthesis',
    curriculumLessonVi: 'KHTN 7 · Bài 22: Quang hợp ở thực vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Quang hợp — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Quang hợp'],
    steps: [{ stepIndex: 1, stepId: 'WF112-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Quang hợp', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai22-quang-hop-o-thuc-vat', 'wf112', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-113': {
    workflowId: 'WF-113', titleVi: 'Một số yếu tố ảnh hưởng đến quang hợp', titleEn: 'Factors affecting photosynthesis',
    curriculumLessonVi: 'KHTN 7 · Bài 23: Một số yếu tố ảnh hưởng đến quang hợp (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Yếu tố quang hợp — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Yếu tố quang hợp'],
    steps: [{ stepIndex: 1, stepId: 'WF113-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Yếu tố quang hợp', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai23-mot-so-yeu-to-anh-huong-den-quang-hop', 'wf113', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-114': {
    workflowId: 'WF-114', titleVi: 'Thực hành: Chứng minh quang hợp ở cây xanh', titleEn: 'Proving photosynthesis',
    curriculumLessonVi: 'KHTN 7 · Bài 24: Thực hành: Chứng minh quang hợp ở cây xanh (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Chứng minh quang hợp — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Chứng minh quang hợp'],
    steps: [{ stepIndex: 1, stepId: 'WF114-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Chứng minh quang hợp', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai24-thuc-hanh-chung-minh-quang-hop-o-cay-xanh', 'wf114', 'OL3D-EQP-TWG-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn mô phỏng đun cốc tới khi nhiệt kế tăng trên 30 °C', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-115': {
    workflowId: 'WF-115', titleVi: 'Hô hấp tế bào', titleEn: 'Cellular respiration',
    curriculumLessonVi: 'KHTN 7 · Bài 25: Hô hấp tế bào (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Hô hấp tế bào — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Hô hấp tế bào'],
    steps: [{ stepIndex: 1, stepId: 'WF115-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Hô hấp tế bào', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['erlenmeyer-flask'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai25-ho-hap-te-bao', 'wf115', 'OL3D-EQP-FLK-0001'),
    }],
  },
  'WF-116': {
    workflowId: 'WF-116', titleVi: 'Một số yếu tố ảnh hưởng đến hô hấp tế bào', titleEn: 'Factors affecting respiration',
    curriculumLessonVi: 'KHTN 7 · Bài 26: Một số yếu tố ảnh hưởng đến hô hấp tế bào (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Yếu tố hô hấp — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Yếu tố hô hấp'],
    steps: [{ stepIndex: 1, stepId: 'WF116-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Yếu tố hô hấp', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['thermometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai26-mot-so-yeu-to-anh-huong-den-ho-hap-te-bao', 'wf116', 'OL3D-EQP-THM-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn mô phỏng đun cốc tới khi nhiệt kế tăng trên 30 °C', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-117': {
    workflowId: 'WF-117', titleVi: 'Thực hành: Hô hấp ở thực vật', titleEn: 'Plant respiration experiment',
    curriculumLessonVi: 'KHTN 7 · Bài 27: Thực hành: Hô hấp ở thực vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Hô hấp thực vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Hô hấp thực vật'],
    steps: [{ stepIndex: 1, stepId: 'WF117-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Hô hấp thực vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['erlenmeyer-flask'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai27-thuc-hanh-ho-hap-o-thuc-vat', 'wf117', 'OL3D-EQP-FLK-0001'),
    }],
  },
  'WF-118': {
    workflowId: 'WF-118', titleVi: 'Trao đổi khí ở sinh vật', titleEn: 'Gas exchange',
    curriculumLessonVi: 'KHTN 7 · Bài 28: Trao đổi khí ở sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Trao đổi khí — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Trao đổi khí'],
    steps: [{ stepIndex: 1, stepId: 'WF118-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Trao đổi khí', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai28-trao-doi-khi-o-sinh-vat', 'wf118', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-119': {
    workflowId: 'WF-119', titleVi: 'Vai trò của nước và chất dinh dưỡng đối với sinh vật', titleEn: 'Water and nutrients',
    curriculumLessonVi: 'KHTN 7 · Bài 29: Vai trò của nước và chất dinh dưỡng đối với sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Nước, dinh dưỡng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nước, dinh dưỡng'],
    steps: [{ stepIndex: 1, stepId: 'WF119-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nước, dinh dưỡng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['graduated-cylinder'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai29-vai-tro-cua-nuoc-va-chat-dinh-duong-doi-voi-sinh-vat', 'wf119', 'OL3D-EQP-CYL-0001'),
    }],
  },
  'WF-120': {
    workflowId: 'WF-120', titleVi: 'Trao đổi nước và chất dinh dưỡng ở thực vật', titleEn: 'Plant transport',
    curriculumLessonVi: 'KHTN 7 · Bài 30: Trao đổi nước và chất dinh dưỡng ở thực vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Vận chuyển ở cây — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Vận chuyển ở cây'],
    steps: [{ stepIndex: 1, stepId: 'WF120-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Vận chuyển ở cây', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai30-trao-doi-nuoc-va-chat-dinh-duong-o-thuc-vat', 'wf120', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-121': {
    workflowId: 'WF-121', titleVi: 'Trao đổi nước và chất dinh dưỡng ở động vật', titleEn: 'Animal transport',
    curriculumLessonVi: 'KHTN 7 · Bài 31: Trao đổi nước và chất dinh dưỡng ở động vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Trao đổi ở động vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Trao đổi ở động vật'],
    steps: [{ stepIndex: 1, stepId: 'WF121-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Trao đổi ở động vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['test-tube'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai31-trao-doi-nuoc-va-chat-dinh-duong-o-dong-vat', 'wf121', 'OL3D-EQP-TUB-0001'),
    }],
  },
  'WF-122': {
    workflowId: 'WF-122', titleVi: 'Cảm ứng ở sinh vật và tập tính ở động vật', titleEn: 'Response and behaviour',
    curriculumLessonVi: 'KHTN 7 · Bài 33: Cảm ứng ở sinh vật và tập tính ở động vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Cảm ứng, tập tính — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Cảm ứng, tập tính'],
    steps: [{ stepIndex: 1, stepId: 'WF122-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Cảm ứng, tập tính', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai33-cam-ung-o-sinh-vat-va-tap-tinh-o-dong-vat', 'wf122', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-123': {
    workflowId: 'WF-123', titleVi: 'Vận dụng hiện tượng cảm ứng ở sinh vật vào thực tiễn', titleEn: 'Applying response phenomena',
    curriculumLessonVi: 'KHTN 7 · Bài 34: Vận dụng hiện tượng cảm ứng ở sinh vật vào thực tiễn (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Ứng dụng cảm ứng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Ứng dụng cảm ứng'],
    steps: [{ stepIndex: 1, stepId: 'WF123-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Ứng dụng cảm ứng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai34-van-dung-hien-tuong-cam-ung-o-sinh-vat-vao-thuc-tien', 'wf123', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-124': {
    workflowId: 'WF-124', titleVi: 'Thực hành: Cảm ứng ở sinh vật', titleEn: 'Response practical',
    curriculumLessonVi: 'KHTN 7 · Bài 35: Thực hành: Cảm ứng ở sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Thực hành cảm ứng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Thực hành cảm ứng'],
    steps: [{ stepIndex: 1, stepId: 'WF124-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Thực hành cảm ứng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai35-thuc-hanh-cam-ung-o-sinh-vat', 'wf124', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-125': {
    workflowId: 'WF-125', titleVi: 'Khái quát về sinh trưởng và phát triển ở sinh vật', titleEn: 'Growth and development',
    curriculumLessonVi: 'KHTN 7 · Bài 36: Khái quát về sinh trưởng và phát triển ở sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Sinh trưởng, phát triển — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Sinh trưởng, phát triển'],
    steps: [{ stepIndex: 1, stepId: 'WF125-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Sinh trưởng, phát triển', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['ruler-30'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai36-khai-quat-ve-sinh-truong-va-phat-trien-o-sinh-vat', 'wf125', 'OL3D-EQP-RUL-0001'),
    }],
  },
  'WF-126': {
    workflowId: 'WF-126', titleVi: 'Ứng dụng sinh trưởng và phát triển ở sinh vật vào thực tiễn', titleEn: 'Applying growth knowledge',
    curriculumLessonVi: 'KHTN 7 · Bài 37: Ứng dụng sinh trưởng và phát triển ở sinh vật vào thực tiễn (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Ứng dụng sinh trưởng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Ứng dụng sinh trưởng'],
    steps: [{ stepIndex: 1, stepId: 'WF126-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Ứng dụng sinh trưởng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai37-ung-dung-sinh-truong-va-phat-trien-o-sinh-vat-vao-thuc-tien', 'wf126', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-127': {
    workflowId: 'WF-127', titleVi: 'Thực hành: Quan sát, mô tả sự sinh trưởng và phát triển ở một số sinh vật', titleEn: 'Observing growth practical',
    curriculumLessonVi: 'KHTN 7 · Bài 38: Thực hành: Quan sát, mô tả sự sinh trưởng và phát triển ở một số sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Quan sát sinh trưởng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Quan sát sinh trưởng'],
    steps: [{ stepIndex: 1, stepId: 'WF127-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Quan sát sinh trưởng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai38-thuc-hanh-quan-sat-mo-ta-su-sinh-truong-va-phat-trien-o-mot-so-sinh-vat', 'wf127', 'OL3D-EQP-MIC-0001'),
    }],
  },
  'WF-128': {
    workflowId: 'WF-128', titleVi: 'Sinh sản vô tính ở sinh vật', titleEn: 'Asexual reproduction',
    curriculumLessonVi: 'KHTN 7 · Bài 39: Sinh sản vô tính ở sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Sinh sản vô tính — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Sinh sản vô tính'],
    steps: [{ stepIndex: 1, stepId: 'WF128-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Sinh sản vô tính', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai39-sinh-san-vo-tinh-o-sinh-vat', 'wf128', 'OL3D-EQP-TWG-0001'),
    }],
  },
  'WF-129': {
    workflowId: 'WF-129', titleVi: 'Sinh sản hữu tính ở sinh vật', titleEn: 'Sexual reproduction',
    curriculumLessonVi: 'KHTN 7 · Bài 40: Sinh sản hữu tính ở sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Sinh sản hữu tính — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Sinh sản hữu tính'],
    steps: [{ stepIndex: 1, stepId: 'WF129-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Sinh sản hữu tính', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnifying-glass'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai40-sinh-san-huu-tinh-o-sinh-vat', 'wf129', 'OL3D-EQP-MAG-0001'),
    }],
  },
  'WF-130': {
    workflowId: 'WF-130', titleVi: 'Một số yếu tố ảnh hưởng và điều hoà, điều khiển sinh sản ở sinh vật', titleEn: 'Controlling reproduction',
    curriculumLessonVi: 'KHTN 7 · Bài 41: Một số yếu tố ảnh hưởng và điều hoà, điều khiển sinh sản ở sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Điều hoà sinh sản — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Điều hoà sinh sản'],
    steps: [{ stepIndex: 1, stepId: 'WF130-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Điều hoà sinh sản', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['thermometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai41-mot-so-yeu-to-anh-huong-va-dieu-hoa-dieu-khien-sinh-san-o-sinh-vat', 'wf130', 'OL3D-EQP-THM-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-131': {
    workflowId: 'WF-131', titleVi: 'Cơ thể sinh vật là một thể thống nhất', titleEn: 'The organism as a whole',
    curriculumLessonVi: 'KHTN 7 · Bài 42: Cơ thể sinh vật là một thể thống nhất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 7,
    descriptionVi: 'Thể thống nhất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Thể thống nhất'],
    steps: [{ stepIndex: 1, stepId: 'WF131-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Thể thống nhất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn7-bai42-co-the-sinh-vat-la-mot-the-thong-nhat', 'wf131', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu/cành lá', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-132': {
    workflowId: 'WF-132', titleVi: 'Giới thiệu về khoa học tự nhiên', titleEn: 'Introduction to natural science',
    curriculumLessonVi: 'KHTN 6 · Bài 1: Giới thiệu về khoa học tự nhiên (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Khoa học tự nhiên — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Khoa học tự nhiên'],
    steps: [{ stepIndex: 1, stepId: 'WF132-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Khoa học tự nhiên', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['electronic-balance'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai01-gioi-thieu-ve-khoa-hoc-tu-nhien', 'wf132', 'OL3D-EQP-BAL-0001'),
    }],
  },
  'WF-133': {
    workflowId: 'WF-133', titleVi: 'Sử dụng kính hiển vi quang học', titleEn: 'Using an optical microscope',
    curriculumLessonVi: 'KHTN 6 · Bài 4: Sử dụng kính hiển vi quang học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Kính hiển vi — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Kính hiển vi'],
    steps: [{ stepIndex: 1, stepId: 'WF133-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Kính hiển vi', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai04-su-dung-kinh-hien-vi-quang-hoc', 'wf133', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-134': {
    workflowId: 'WF-134', titleVi: 'Đo chiều dài', titleEn: 'Measuring length',
    curriculumLessonVi: 'KHTN 6 · Bài 5: Đo chiều dài (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Đo chiều dài — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Đo chiều dài'],
    steps: [{ stepIndex: 1, stepId: 'WF134-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Đo chiều dài', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['ruler-30'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai05-do-chieu-dai', 'wf134', 'OL3D-EQP-RUL-0001'),
    }],
  },
  'WF-135': {
    workflowId: 'WF-135', titleVi: 'Đo thời gian', titleEn: 'Measuring time',
    curriculumLessonVi: 'KHTN 6 · Bài 7: Đo thời gian (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Đo thời gian — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Đo thời gian'],
    steps: [{ stepIndex: 1, stepId: 'WF135-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Đo thời gian', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['digital-stopwatch'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai07-do-thoi-gian', 'wf135', 'OL3D-EQP-STW-0001'),
    }],
  },
  'WF-136': {
    workflowId: 'WF-136', titleVi: 'Đo nhiệt độ', titleEn: 'Measuring temperature',
    curriculumLessonVi: 'KHTN 6 · Bài 8: Đo nhiệt độ (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Đo nhiệt độ — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Đo nhiệt độ'],
    steps: [{ stepIndex: 1, stepId: 'WF136-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Đo nhiệt độ', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['thermometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai08-do-nhiet-do', 'wf136', 'OL3D-EQP-THM-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn mô phỏng đun cốc tới khi nhiệt kế tăng trên 30 °C', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-137': {
    workflowId: 'WF-137', titleVi: 'Sự đa dạng của chất', titleEn: 'Diversity of substances',
    curriculumLessonVi: 'KHTN 6 · Bài 9: Sự đa dạng của chất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Đa dạng của chất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Đa dạng của chất'],
    steps: [{ stepIndex: 1, stepId: 'WF137-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Đa dạng của chất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['chemical-sample'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai09-su-da-dang-cua-chat', 'wf137', 'OL3D-EQP-NAC-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-138': {
    workflowId: 'WF-138', titleVi: 'Các thể của chất và sự chuyển thể', titleEn: 'States of matter',
    curriculumLessonVi: 'KHTN 6 · Bài 10: Các thể của chất và sự chuyển thể (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Chuyển thể của chất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Chuyển thể của chất'],
    steps: [{ stepIndex: 1, stepId: 'WF138-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Chuyển thể của chất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['beaker-250'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai10-cac-the-cua-chat-va-su-chuyen-the', 'wf138', 'OL3D-EQP-BKR-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn mô phỏng đun cốc tới khi nhiệt kế tăng trên 30 °C', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-139': {
    workflowId: 'WF-139', titleVi: 'Oxygen. Không khí', titleEn: 'Oxygen and air',
    curriculumLessonVi: 'KHTN 6 · Bài 11: Oxygen. Không khí (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Oxygen, không khí — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Oxygen, không khí'],
    steps: [{ stepIndex: 1, stepId: 'WF139-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Oxygen, không khí', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['erlenmeyer-flask'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai11-oxygen-khong-khi', 'wf139', 'OL3D-EQP-FLK-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-140': {
    workflowId: 'WF-140', titleVi: 'Một số vật liệu', titleEn: 'Materials',
    curriculumLessonVi: 'KHTN 6 · Bài 12: Một số vật liệu (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Vật liệu — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Vật liệu'],
    steps: [{ stepIndex: 1, stepId: 'WF140-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Vật liệu', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['solid-block'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai12-mot-so-vat-lieu', 'wf140', 'OL3D-EQP-BLK-0001'),
    }],
  },
  'WF-141': {
    workflowId: 'WF-141', titleVi: 'Một số nguyên liệu', titleEn: 'Raw materials',
    curriculumLessonVi: 'KHTN 6 · Bài 13: Một số nguyên liệu (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Nguyên liệu — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nguyên liệu'],
    steps: [{ stepIndex: 1, stepId: 'WF141-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nguyên liệu', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['chemical-sample'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai13-mot-so-nguyen-lieu', 'wf141', 'OL3D-EQP-NAC-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-142': {
    workflowId: 'WF-142', titleVi: 'Một số nhiên liệu', titleEn: 'Fuels',
    curriculumLessonVi: 'KHTN 6 · Bài 14: Một số nhiên liệu (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Nhiên liệu — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nhiên liệu'],
    steps: [{ stepIndex: 1, stepId: 'WF142-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nhiên liệu', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['alcohol-burner'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai14-mot-so-nhien-lieu', 'wf142', 'OL3D-EQP-ALC-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn mô phỏng đun cốc tới khi nhiệt kế tăng trên 30 °C', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-143': {
    workflowId: 'WF-143', titleVi: 'Một số lương thực, thực phẩm', titleEn: 'Food',
    curriculumLessonVi: 'KHTN 6 · Bài 15: Một số lương thực, thực phẩm (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Lương thực, thực phẩm — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Lương thực, thực phẩm'],
    steps: [{ stepIndex: 1, stepId: 'WF143-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Lương thực, thực phẩm', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['chemical-sample'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai15-mot-so-luong-thuc-thuc-pham', 'wf143', 'OL3D-EQP-NAC-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-NAC-0001']), reasonVi: 'Chưa cân mẫu chất trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo lọ mẫu chất đặt lên đĩa cân' }),
    }],
  },
  'WF-144': {
    workflowId: 'WF-144', titleVi: 'Hỗn hợp các chất', titleEn: 'Mixtures',
    curriculumLessonVi: 'KHTN 6 · Bài 16: Hỗn hợp các chất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Hỗn hợp — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Hỗn hợp'],
    steps: [{ stepIndex: 1, stepId: 'WF144-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Hỗn hợp', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['beaker-250'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai16-hon-hop-cac-chat', 'wf144', 'OL3D-EQP-BKR-0001', { check: (i) => onBench(i, 'OL3D-EQP-STR-0001').some((l) => typeof l.instanceState.stirrerRpm === 'number' && l.instanceState.stirrerRpm > 0), reasonVi: 'Máy khuấy từ chưa quay — chưa trộn hỗn hợp trên bàn', hintVi: 'Vặn núm tốc độ máy khuấy từ từ 100 rpm' }),
    }],
  },
  'WF-145': {
    workflowId: 'WF-145', titleVi: 'Tách chất khỏi hỗn hợp', titleEn: 'Separating mixtures',
    curriculumLessonVi: 'KHTN 6 · Bài 17: Tách chất khỏi hỗn hợp (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'chemistry', gradeLevel: 6,
    descriptionVi: 'Tách chất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Tách chất'],
    steps: [{ stepIndex: 1, stepId: 'WF145-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tách chất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['beaker-250'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai17-tach-chat-khoi-hon-hop', 'wf145', 'OL3D-EQP-BKR-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn mô phỏng đun cốc tới khi nhiệt kế tăng trên 30 °C', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-146': {
    workflowId: 'WF-146', titleVi: 'Tế bào – Đơn vị cơ bản của sự sống', titleEn: 'Cells',
    curriculumLessonVi: 'KHTN 6 · Bài 18: Tế bào – Đơn vị cơ bản của sự sống (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Tế bào — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Tế bào'],
    steps: [{ stepIndex: 1, stepId: 'WF146-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tế bào', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai18-te-bao-don-vi-co-ban-cua-su-song', 'wf146', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-147': {
    workflowId: 'WF-147', titleVi: 'Cấu tạo và chức năng các thành phần của tế bào', titleEn: 'Cell structure',
    curriculumLessonVi: 'KHTN 6 · Bài 19: Cấu tạo và chức năng các thành phần của tế bào (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Cấu tạo tế bào — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Cấu tạo tế bào'],
    steps: [{ stepIndex: 1, stepId: 'WF147-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Cấu tạo tế bào', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai19-cau-tao-va-chuc-nang-cac-thanh-phan-cua-te-bao', 'wf147', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-148': {
    workflowId: 'WF-148', titleVi: 'Sự lớn lên và sinh sản của tế bào', titleEn: 'Cell growth and division',
    curriculumLessonVi: 'KHTN 6 · Bài 20: Sự lớn lên và sinh sản của tế bào (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Lớn lên, sinh sản tế bào — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Lớn lên, sinh sản tế bào'],
    steps: [{ stepIndex: 1, stepId: 'WF148-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Lớn lên, sinh sản tế bào', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai20-su-lon-len-va-sinh-san-cua-te-bao', 'wf148', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-149': {
    workflowId: 'WF-149', titleVi: 'Thực hành: Quan sát và phân biệt một số loại tế bào', titleEn: 'Observing cells',
    curriculumLessonVi: 'KHTN 6 · Bài 21: Thực hành: Quan sát và phân biệt một số loại tế bào (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Quan sát tế bào — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Quan sát tế bào'],
    steps: [{ stepIndex: 1, stepId: 'WF149-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Quan sát tế bào', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai21-thuc-hanh-quan-sat-va-phan-biet-mot-so-loai-te-bao', 'wf149', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-150': {
    workflowId: 'WF-150', titleVi: 'Cơ thể sinh vật', titleEn: 'Organisms',
    curriculumLessonVi: 'KHTN 6 · Bài 22: Cơ thể sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Cơ thể sinh vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Cơ thể sinh vật'],
    steps: [{ stepIndex: 1, stepId: 'WF150-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Cơ thể sinh vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai22-co-the-sinh-vat', 'wf150', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-151': {
    workflowId: 'WF-151', titleVi: 'Tổ chức cơ thể đa bào', titleEn: 'Organisation of multicellular organisms',
    curriculumLessonVi: 'KHTN 6 · Bài 23: Tổ chức cơ thể đa bào (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Tổ chức cơ thể — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Tổ chức cơ thể'],
    steps: [{ stepIndex: 1, stepId: 'WF151-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tổ chức cơ thể', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai23-to-chuc-co-the-da-bao', 'wf151', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-152': {
    workflowId: 'WF-152', titleVi: 'Thực hành: Quan sát và mô tả cơ thể đơn bào, cơ thể đa bào', titleEn: 'Observing organisms',
    curriculumLessonVi: 'KHTN 6 · Bài 24: Thực hành: Quan sát và mô tả cơ thể đơn bào, cơ thể đa bào (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Quan sát cơ thể — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Quan sát cơ thể'],
    steps: [{ stepIndex: 1, stepId: 'WF152-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Quan sát cơ thể', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai24-thuc-hanh-quan-sat-va-mo-ta-co-the-don-bao-co-the-da-bao', 'wf152', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-153': {
    workflowId: 'WF-153', titleVi: 'Hệ thống phân loại sinh vật', titleEn: 'Classification of organisms',
    curriculumLessonVi: 'KHTN 6 · Bài 25: Hệ thống phân loại sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Phân loại sinh vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Phân loại sinh vật'],
    steps: [{ stepIndex: 1, stepId: 'WF153-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Phân loại sinh vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai25-he-thong-phan-loai-sinh-vat', 'wf153', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-154': {
    workflowId: 'WF-154', titleVi: 'Khóa lưỡng phân', titleEn: 'Dichotomous key',
    curriculumLessonVi: 'KHTN 6 · Bài 26: Khóa lưỡng phân (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Khóa lưỡng phân — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Khóa lưỡng phân'],
    steps: [{ stepIndex: 1, stepId: 'WF154-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Khóa lưỡng phân', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai26-khoa-luong-phan', 'wf154', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-155': {
    workflowId: 'WF-155', titleVi: 'Vi khuẩn', titleEn: 'Bacteria',
    curriculumLessonVi: 'KHTN 6 · Bài 27: Vi khuẩn (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Vi khuẩn — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Vi khuẩn'],
    steps: [{ stepIndex: 1, stepId: 'WF155-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Vi khuẩn', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai27-vi-khuan', 'wf155', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-156': {
    workflowId: 'WF-156', titleVi: 'Thực hành: Làm sữa chua và quan sát vi khuẩn', titleEn: 'Making yogurt',
    curriculumLessonVi: 'KHTN 6 · Bài 28: Thực hành: Làm sữa chua và quan sát vi khuẩn (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Làm sữa chua — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Làm sữa chua'],
    steps: [{ stepIndex: 1, stepId: 'WF156-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Làm sữa chua', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['beaker-250'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai28-thuc-hanh-lam-sua-chua-va-quan-sat-vi-khuan', 'wf156', 'OL3D-EQP-BKR-0001'),
    }],
  },
  'WF-157': {
    workflowId: 'WF-157', titleVi: 'Virus', titleEn: 'Viruses',
    curriculumLessonVi: 'KHTN 6 · Bài 29: Virus (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Virus — thẻ khái niệm lõi conceptCore một nguồn, chỉ mô hình/hình minh họa có nhãn: virus KHÔNG nhìn thấy bằng kính hiển vi quang học trường học (cần kính hiển vi điện tử), không quan sát virus thật; neo tượng trưng CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Virus'],
    steps: [{ stepIndex: 1, stepId: 'WF157-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Chỉ học qua mô hình/hình minh họa virus có nhãn rõ, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Virus KHÔNG nhìn thấy bằng kính hiển vi quang học trường học — muốn thấy hình dạng virus cần kính hiển vi điện tử; bài này không quan sát virus thật, dụng cụ trên bàn chỉ là neo tượng trưng.',
      scientificConceptVi: 'Virus', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['test-tube'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      // P0 27/12: gỡ guard bật đèn quan sát — không có thao tác quan sát
      // virus thật bằng kính quang học; guard chỉ neo tượng trưng + thẻ.
      validationGuard: conceptGuard('khtn6-bai29-virus', 'wf157', 'OL3D-EQP-TUB-0001'),
    }],
  },
  'WF-158': {
    workflowId: 'WF-158', titleVi: 'Nguyên sinh vật', titleEn: 'Protists',
    curriculumLessonVi: 'KHTN 6 · Bài 30: Nguyên sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Nguyên sinh vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nguyên sinh vật'],
    steps: [{ stepIndex: 1, stepId: 'WF158-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nguyên sinh vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai30-nguyen-sinh-vat', 'wf158', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-159': {
    workflowId: 'WF-159', titleVi: 'Thực hành: Quan sát nguyên sinh vật', titleEn: 'Observing protists',
    curriculumLessonVi: 'KHTN 6 · Bài 31: Thực hành: Quan sát nguyên sinh vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Quan sát nguyên sinh vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Quan sát nguyên sinh vật'],
    steps: [{ stepIndex: 1, stepId: 'WF159-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Quan sát nguyên sinh vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-microscope'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai31-thuc-hanh-quan-sat-nguyen-sinh-vat', 'wf159', 'OL3D-EQP-MIC-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-160': {
    workflowId: 'WF-160', titleVi: 'Nấm', titleEn: 'Fungi',
    curriculumLessonVi: 'KHTN 6 · Bài 32: Nấm (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Nấm — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Nấm'],
    steps: [{ stepIndex: 1, stepId: 'WF160-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Nấm', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnifying-glass'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai32-nam', 'wf160', 'OL3D-EQP-MAG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-161': {
    workflowId: 'WF-161', titleVi: 'Thực hành: Quan sát các loại nấm', titleEn: 'Observing fungi',
    curriculumLessonVi: 'KHTN 6 · Bài 33: Thực hành: Quan sát các loại nấm (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Quan sát nấm — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Quan sát nấm'],
    steps: [{ stepIndex: 1, stepId: 'WF161-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Quan sát nấm', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnifying-glass'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai33-thuc-hanh-quan-sat-cac-loai-nam', 'wf161', 'OL3D-EQP-MAG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-162': {
    workflowId: 'WF-162', titleVi: 'Thực vật', titleEn: 'Plants',
    curriculumLessonVi: 'KHTN 6 · Bài 34: Thực vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Thực vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Thực vật'],
    steps: [{ stepIndex: 1, stepId: 'WF162-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Thực vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai34-thuc-vat', 'wf162', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-163': {
    workflowId: 'WF-163', titleVi: 'Thực hành: Quan sát và phân biệt một số nhóm thực vật', titleEn: 'Plant groups',
    curriculumLessonVi: 'KHTN 6 · Bài 35: Thực hành: Quan sát và phân biệt một số nhóm thực vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Phân biệt thực vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Phân biệt thực vật'],
    steps: [{ stepIndex: 1, stepId: 'WF163-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Phân biệt thực vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai35-thuc-hanh-quan-sat-va-phan-biet-mot-so-nhom-thuc-vat', 'wf163', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-164': {
    workflowId: 'WF-164', titleVi: 'Động vật', titleEn: 'Animals',
    curriculumLessonVi: 'KHTN 6 · Bài 36: Động vật (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Động vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Động vật'],
    steps: [{ stepIndex: 1, stepId: 'WF164-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Động vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnifying-glass'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai36-dong-vat', 'wf164', 'OL3D-EQP-MAG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-165': {
    workflowId: 'WF-165', titleVi: 'Thực hành: Quan sát và nhận biết một số nhóm động vật ngoài thiên nhiên', titleEn: 'Observing animals',
    curriculumLessonVi: 'KHTN 6 · Bài 37: Thực hành: Quan sát và nhận biết một số nhóm động vật ngoài thiên nhiên (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Quan sát động vật — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Quan sát động vật'],
    steps: [{ stepIndex: 1, stepId: 'WF165-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Quan sát động vật', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnifying-glass'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai37-thuc-hanh-quan-sat-va-nhan-biet-mot-so-nhom-dong-vat-ngoai-thien-nhien', 'wf165', 'OL3D-EQP-MAG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-166': {
    workflowId: 'WF-166', titleVi: 'Đa dạng sinh học', titleEn: 'Biodiversity',
    curriculumLessonVi: 'KHTN 6 · Bài 38: Đa dạng sinh học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Đa dạng sinh học — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Đa dạng sinh học'],
    steps: [{ stepIndex: 1, stepId: 'WF166-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Đa dạng sinh học', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['plant-twig-leafy'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai38-da-dang-sinh-hoc', 'wf166', 'OL3D-EQP-TWG-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-167': {
    workflowId: 'WF-167', titleVi: 'Tìm hiểu sinh vật ngoài thiên nhiên', titleEn: 'Exploring nature',
    curriculumLessonVi: 'KHTN 6 · Bài 39: Tìm hiểu sinh vật ngoài thiên nhiên (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'biology', gradeLevel: 6,
    descriptionVi: 'Sinh vật ngoài thiên nhiên — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Sinh vật ngoài thiên nhiên'],
    steps: [{ stepIndex: 1, stepId: 'WF167-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Sinh vật ngoài thiên nhiên', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['magnifying-glass'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai39-tim-hieu-sinh-vat-ngoai-thien-nhien', 'wf167', 'OL3D-EQP-MAG-0001'),
    }],
  },
  'WF-168': {
    workflowId: 'WF-168', titleVi: 'Lực là gì?', titleEn: 'What is force?',
    curriculumLessonVi: 'KHTN 6 · Bài 40: Lực là gì? (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Lực — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Lực'],
    steps: [{ stepIndex: 1, stepId: 'WF168-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Lực', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai40-luc-la-gi', 'wf168', 'OL3D-EQP-DYN-0001'),
    }],
  },
  'WF-169': {
    workflowId: 'WF-169', titleVi: 'Biểu diễn lực', titleEn: 'Representing force',
    curriculumLessonVi: 'KHTN 6 · Bài 41: Biểu diễn lực (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Biểu diễn lực — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Biểu diễn lực'],
    steps: [{ stepIndex: 1, stepId: 'WF169-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Biểu diễn lực', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai41-bieu-dien-luc', 'wf169', 'OL3D-EQP-DYN-0001'),
    }],
  },
  'WF-170': {
    workflowId: 'WF-170', titleVi: 'Trọng lượng, lực hấp dẫn', titleEn: 'Weight and gravity',
    curriculumLessonVi: 'KHTN 6 · Bài 43: Trọng lượng, lực hấp dẫn (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Trọng lượng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Trọng lượng'],
    steps: [{ stepIndex: 1, stepId: 'WF170-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Trọng lượng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai43-trong-luong-luc-hap-dan', 'wf170', 'OL3D-EQP-DYN-0001'),
    }],
  },
  'WF-171': {
    workflowId: 'WF-171', titleVi: 'Lực ma sát', titleEn: 'Friction',
    curriculumLessonVi: 'KHTN 6 · Bài 44: Lực ma sát (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Lực ma sát — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Lực ma sát'],
    steps: [{ stepIndex: 1, stepId: 'WF171-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Lực ma sát', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['solid-block'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai44-luc-ma-sat', 'wf171', 'OL3D-EQP-BLK-0001'),
    }],
  },
  'WF-172': {
    workflowId: 'WF-172', titleVi: 'Lực cản của nước', titleEn: 'Water resistance',
    curriculumLessonVi: 'KHTN 6 · Bài 45: Lực cản của nước (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Lực cản của nước — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Lực cản của nước'],
    steps: [{ stepIndex: 1, stepId: 'WF172-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Lực cản của nước', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['beaker-250'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai45-luc-can-cua-nuoc', 'wf172', 'OL3D-EQP-BKR-0001'),
    }],
  },
  'WF-173': {
    workflowId: 'WF-173', titleVi: 'Năng lượng và sự truyền năng lượng', titleEn: 'Energy transfer',
    curriculumLessonVi: 'KHTN 6 · Bài 46: Năng lượng và sự truyền năng lượng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Năng lượng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Năng lượng'],
    steps: [{ stepIndex: 1, stepId: 'WF173-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Năng lượng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai46-nang-luong-va-su-truyen-nang-luong', 'wf173', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-174': {
    workflowId: 'WF-174', titleVi: 'Một số dạng năng lượng', titleEn: 'Forms of energy',
    curriculumLessonVi: 'KHTN 6 · Bài 47: Một số dạng năng lượng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Dạng năng lượng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Dạng năng lượng'],
    steps: [{ stepIndex: 1, stepId: 'WF174-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Dạng năng lượng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['battery-pack'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai47-mot-so-dang-nang-luong', 'wf174', 'OL3D-EQP-BAT-0001', { check: (i) => onBench(i, 'OL3D-EQP-SOC-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn chưa sáng — chưa nối mạch kín/cấp nguồn', hintVi: 'Nối dây pin–khoá K–đèn, đóng khoá K' }),
    }],
  },
  'WF-175': {
    workflowId: 'WF-175', titleVi: 'Sự chuyển hóa năng lượng', titleEn: 'Energy conversion',
    curriculumLessonVi: 'KHTN 6 · Bài 48: Sự chuyển hóa năng lượng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Chuyển hoá năng lượng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Chuyển hoá năng lượng'],
    steps: [{ stepIndex: 1, stepId: 'WF175-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Chuyển hoá năng lượng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['battery-pack'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai48-su-chuyen-hoa-nang-luong', 'wf175', 'OL3D-EQP-BAT-0001', { check: (i) => onBench(i, 'OL3D-EQP-SOC-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn chưa sáng — chưa nối mạch kín/cấp nguồn', hintVi: 'Nối dây pin–khoá K–đèn, đóng khoá K' }),
    }],
  },
  'WF-176': {
    workflowId: 'WF-176', titleVi: 'Năng lượng hao phí', titleEn: 'Wasted energy',
    curriculumLessonVi: 'KHTN 6 · Bài 49: Năng lượng hao phí (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Năng lượng hao phí — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Năng lượng hao phí'],
    steps: [{ stepIndex: 1, stepId: 'WF176-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Năng lượng hao phí', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['battery-pack'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai49-nang-luong-hao-phi', 'wf176', 'OL3D-EQP-BAT-0001', { check: (i) => onBench(i, 'OL3D-EQP-SOC-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn chưa sáng — chưa nối mạch kín/cấp nguồn', hintVi: 'Nối dây pin–khoá K–đèn, đóng khoá K' }),
    }],
  },
  'WF-177': {
    workflowId: 'WF-177', titleVi: 'Năng lượng tái tạo', titleEn: 'Renewable energy',
    curriculumLessonVi: 'KHTN 6 · Bài 50: Năng lượng tái tạo (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Năng lượng tái tạo — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Năng lượng tái tạo'],
    steps: [{ stepIndex: 1, stepId: 'WF177-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Năng lượng tái tạo', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai50-nang-luong-tai-tao', 'wf177', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-178': {
    workflowId: 'WF-178', titleVi: 'Tiết kiệm năng lượng', titleEn: 'Saving energy',
    curriculumLessonVi: 'KHTN 6 · Bài 51: Tiết kiệm năng lượng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Tiết kiệm năng lượng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Tiết kiệm năng lượng'],
    steps: [{ stepIndex: 1, stepId: 'WF178-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tiết kiệm năng lượng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai51-tiet-kiem-nang-luong', 'wf178', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-179': {
    workflowId: 'WF-179', titleVi: 'Chuyển động nhìn thấy của Mặt Trời. Thiên thể', titleEn: 'Apparent motion of the Sun',
    curriculumLessonVi: 'KHTN 6 · Bài 52: Chuyển động nhìn thấy của Mặt Trời. Thiên thể (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Mặt Trời, thiên thể — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Mặt Trời, thiên thể'],
    steps: [{ stepIndex: 1, stepId: 'WF179-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Mặt Trời, thiên thể', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai52-chuyen-dong-nhin-thay-cua-mat-troi-thien-the', 'wf179', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-180': {
    workflowId: 'WF-180', titleVi: 'Mặt Trăng', titleEn: 'The Moon',
    curriculumLessonVi: 'KHTN 6 · Bài 53: Mặt Trăng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Mặt Trăng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Mặt Trăng'],
    steps: [{ stepIndex: 1, stepId: 'WF180-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Mặt Trăng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai53-mat-trang', 'wf180', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-181': {
    workflowId: 'WF-181', titleVi: 'Hệ Mặt Trời', titleEn: 'The Solar System',
    curriculumLessonVi: 'KHTN 6 · Bài 54: Hệ Mặt Trời (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Hệ Mặt Trời — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Hệ Mặt Trời'],
    steps: [{ stepIndex: 1, stepId: 'WF181-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Hệ Mặt Trời', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai54-he-mat-troi', 'wf181', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-182': {
    workflowId: 'WF-182', titleVi: 'Ngân Hà', titleEn: 'The Milky Way',
    curriculumLessonVi: 'KHTN 6 · Bài 55: Ngân Hà (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 6,
    descriptionVi: 'Ngân Hà — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Ngân Hà'],
    steps: [{ stepIndex: 1, stepId: 'WF182-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Ngân Hà', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['optical-lamp'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('khtn6-bai55-ngan-ha', 'wf182', 'OL3D-EQP-OLP-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát mẫu trên bàn', hintVi: 'Bật đèn quang học chiếu vào mẫu trên bàn' }),
    }],
  },
  'WF-183': {
    workflowId: 'WF-183', titleVi: 'Làm quen với Vật lí', titleEn: 'Introduction to physics',
    curriculumLessonVi: 'Vật lí 10 · Bài 1: Làm quen với Vật lí (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Làm quen Vật lí — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Làm quen Vật lí'],
    steps: [{ stepIndex: 1, stepId: 'WF183-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Làm quen Vật lí', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['electronic-balance'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai01-lam-quen-voi-vat-li', 'wf183', 'OL3D-EQP-BAL-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-184': {
    workflowId: 'WF-184', titleVi: 'Thực hành tính sai số trong phép đo. Ghi kết quả đo', titleEn: 'Measurement uncertainty',
    curriculumLessonVi: 'Vật lí 10 · Bài 3: Thực hành tính sai số trong phép đo. Ghi kết quả đo (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Sai số phép đo — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Sai số phép đo'],
    steps: [{ stepIndex: 1, stepId: 'WF184-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Sai số phép đo', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['vernier-caliper'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai03-thuc-hanh-tinh-sai-so-trong-phep-do', 'wf184', 'OL3D-EQP-CAL-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-185': {
    workflowId: 'WF-185', titleVi: 'Độ dịch chuyển và quãng đường đi được', titleEn: 'Displacement and distance',
    curriculumLessonVi: 'Vật lí 10 · Bài 4: Độ dịch chuyển và quãng đường đi được (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Độ dịch chuyển — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Độ dịch chuyển'],
    steps: [{ stepIndex: 1, stepId: 'WF185-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Độ dịch chuyển', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai04-do-dich-chuyen-va-quang-duong', 'wf185', 'OL3D-EQP-TRK-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-186': {
    workflowId: 'WF-186', titleVi: 'Tốc độ và vận tốc', titleEn: 'Speed and velocity',
    curriculumLessonVi: 'Vật lí 10 · Bài 5: Tốc độ và vận tốc (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Tốc độ, vận tốc — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Tốc độ, vận tốc'],
    steps: [{ stepIndex: 1, stepId: 'WF186-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tốc độ, vận tốc', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai05-toc-do-va-van-toc', 'wf186', 'OL3D-EQP-TRK-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-187': {
    workflowId: 'WF-187', titleVi: 'Đồ thị độ dịch chuyển – thời gian', titleEn: 'Displacement-time graph',
    curriculumLessonVi: 'Vật lí 10 · Bài 7: Đồ thị độ dịch chuyển – thời gian (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Đồ thị d–t — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Đồ thị d–t'],
    steps: [{ stepIndex: 1, stepId: 'WF187-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Đồ thị d–t', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai07-do-thi-do-dich-chuyen-thoi-gian', 'wf187', 'OL3D-EQP-TRK-0001'),
    }],
  },
  'WF-188': {
    workflowId: 'WF-188', titleVi: 'Chuyển động biến đổi. Gia tốc', titleEn: 'Acceleration',
    curriculumLessonVi: 'Vật lí 10 · Bài 8: Chuyển động biến đổi. Gia tốc (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Gia tốc — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Gia tốc'],
    steps: [{ stepIndex: 1, stepId: 'WF188-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Gia tốc', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai08-chuyen-dong-bien-doi-gia-toc', 'wf188', 'OL3D-EQP-TRK-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-189': {
    workflowId: 'WF-189', titleVi: 'Chuyển động thẳng biến đổi đều', titleEn: 'Uniformly accelerated motion',
    curriculumLessonVi: 'Vật lí 10 · Bài 9: Chuyển động thẳng biến đổi đều (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Biến đổi đều — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Biến đổi đều'],
    steps: [{ stepIndex: 1, stepId: 'WF189-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Biến đổi đều', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai09-chuyen-dong-thang-bien-doi-deu', 'wf189', 'OL3D-EQP-TRK-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-190': {
    workflowId: 'WF-190', titleVi: 'Sự rơi tự do', titleEn: 'Free fall',
    curriculumLessonVi: 'Vật lí 10 · Bài 10: Sự rơi tự do (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Rơi tự do — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Rơi tự do'],
    steps: [{ stepIndex: 1, stepId: 'WF190-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Rơi tự do', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['retort-stand'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai10-su-roi-tu-do', 'wf190', 'OL3D-EQP-STD-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-191': {
    workflowId: 'WF-191', titleVi: 'Thực hành: Đo gia tốc rơi tự do', titleEn: 'Measuring g',
    curriculumLessonVi: 'Vật lí 10 · Bài 11: Thực hành: Đo gia tốc rơi tự do (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Đo gia tốc g — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Đo gia tốc g'],
    steps: [{ stepIndex: 1, stepId: 'WF191-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Đo gia tốc g', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['retort-stand'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai11-thuc-hanh-do-gia-toc-roi-tu-do', 'wf191', 'OL3D-EQP-STD-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-192': {
    workflowId: 'WF-192', titleVi: 'Chuyển động ném', titleEn: 'Projectile motion',
    curriculumLessonVi: 'Vật lí 10 · Bài 12: Chuyển động ném (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Chuyển động ném — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Chuyển động ném'],
    steps: [{ stepIndex: 1, stepId: 'WF192-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Chuyển động ném', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai12-chuyen-dong-nem', 'wf192', 'OL3D-EQP-TRK-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-193': {
    workflowId: 'WF-193', titleVi: 'Tổng hợp và phân tích lực. Cân bằng lực', titleEn: 'Force composition',
    curriculumLessonVi: 'Vật lí 10 · Bài 13: Tổng hợp và phân tích lực. Cân bằng lực (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Tổng hợp lực — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Tổng hợp lực'],
    steps: [{ stepIndex: 1, stepId: 'WF193-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Tổng hợp lực', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai13-tong-hop-va-phan-tich-luc', 'wf193', 'OL3D-EQP-DYN-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-194': {
    workflowId: 'WF-194', titleVi: 'Định luật 1 Newton', titleEn: 'Newton first law',
    curriculumLessonVi: 'Vật lí 10 · Bài 14: Định luật 1 Newton (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Định luật 1 Newton — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Định luật 1 Newton'],
    steps: [{ stepIndex: 1, stepId: 'WF194-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Định luật 1 Newton', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai14-dinh-luat-1-newton', 'wf194', 'OL3D-EQP-TRK-0001'),
    }],
  },
  'WF-195': {
    workflowId: 'WF-195', titleVi: 'Định luật 2 Newton', titleEn: 'Newton second law',
    curriculumLessonVi: 'Vật lí 10 · Bài 15: Định luật 2 Newton (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Định luật 2 Newton — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Định luật 2 Newton'],
    steps: [{ stepIndex: 1, stepId: 'WF195-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Định luật 2 Newton', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai15-dinh-luat-2-newton', 'wf195', 'OL3D-EQP-TRK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-196': {
    workflowId: 'WF-196', titleVi: 'Định luật 3 Newton', titleEn: 'Newton third law',
    curriculumLessonVi: 'Vật lí 10 · Bài 16: Định luật 3 Newton (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Định luật 3 Newton — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Định luật 3 Newton'],
    steps: [{ stepIndex: 1, stepId: 'WF196-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Định luật 3 Newton', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['solid-block'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai16-dinh-luat-3-newton', 'wf196', 'OL3D-EQP-BLK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-197': {
    workflowId: 'WF-197', titleVi: 'Trọng lực và lực căng', titleEn: 'Gravity and tension',
    curriculumLessonVi: 'Vật lí 10 · Bài 17: Trọng lực và lực căng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Trọng lực, lực căng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Trọng lực, lực căng'],
    steps: [{ stepIndex: 1, stepId: 'WF197-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Trọng lực, lực căng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai17-trong-luc-va-luc-cang', 'wf197', 'OL3D-EQP-DYN-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-WGT-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-198': {
    workflowId: 'WF-198', titleVi: 'Lực ma sát', titleEn: 'Friction',
    curriculumLessonVi: 'Vật lí 10 · Bài 18: Lực ma sát (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Lực ma sát — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Lực ma sát'],
    steps: [{ stepIndex: 1, stepId: 'WF198-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Lực ma sát', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['solid-block'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai18-luc-ma-sat', 'wf198', 'OL3D-EQP-BLK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-199': {
    workflowId: 'WF-199', titleVi: 'Lực cản và lực nâng', titleEn: 'Drag and lift',
    curriculumLessonVi: 'Vật lí 10 · Bài 19: Lực cản và lực nâng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Lực cản, lực nâng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Lực cản, lực nâng'],
    steps: [{ stepIndex: 1, stepId: 'WF199-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Lực cản, lực nâng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['beaker-250'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai19-luc-can-va-luc-nang', 'wf199', 'OL3D-EQP-BKR-0001', { check: (i) => onBench(i, 'OL3D-EQP-STR-0001').some((l) => typeof l.instanceState.stirrerRpm === 'number' && l.instanceState.stirrerRpm > 0), reasonVi: 'Máy khuấy từ chưa quay — chưa tạo dòng chảy quan sát lực cản trên bàn', hintVi: 'Vặn núm tốc độ máy khuấy từ từ 100 rpm' }),
    }],
  },
  'WF-200': {
    workflowId: 'WF-200', titleVi: 'Một số ví dụ về cách giải các bài toán thuộc phần động lực học', titleEn: 'Dynamics problems',
    curriculumLessonVi: 'Vật lí 10 · Bài 20: Một số ví dụ về cách giải các bài toán thuộc phần động lực học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Bài toán động lực — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Bài toán động lực'],
    steps: [{ stepIndex: 1, stepId: 'WF200-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Bài toán động lực', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai20-giai-bai-toan-dong-luc-hoc', 'wf200', 'OL3D-EQP-TRK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-201': {
    workflowId: 'WF-201', titleVi: 'Moment lực. Cân bằng của vật rắn', titleEn: 'Torque and equilibrium',
    curriculumLessonVi: 'Vật lí 10 · Bài 21: Moment lực. Cân bằng của vật rắn (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Moment lực — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Moment lực'],
    steps: [{ stepIndex: 1, stepId: 'WF201-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Moment lực', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['lever-balance-apparatus'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai21-moment-luc-can-bang-vat-ran', 'wf201', 'OL3D-EQP-LEV-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-WGT-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-202': {
    workflowId: 'WF-202', titleVi: 'Thực hành: Tổng hợp lực', titleEn: 'Force composition lab',
    curriculumLessonVi: 'Vật lí 10 · Bài 22: Thực hành: Tổng hợp lực (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Thực hành tổng hợp lực — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Thực hành tổng hợp lực'],
    steps: [{ stepIndex: 1, stepId: 'WF202-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Thực hành tổng hợp lực', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['spring-dynamometer'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai22-thuc-hanh-tong-hop-luc', 'wf202', 'OL3D-EQP-DYN-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-203': {
    workflowId: 'WF-203', titleVi: 'Năng lượng. Công cơ học', titleEn: 'Work and energy',
    curriculumLessonVi: 'Vật lí 10 · Bài 23: Năng lượng. Công cơ học (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Công cơ học — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Công cơ học'],
    steps: [{ stepIndex: 1, stepId: 'WF203-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Công cơ học', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['solid-block'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai23-nang-luong-cong-co-hoc', 'wf203', 'OL3D-EQP-BLK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-204': {
    workflowId: 'WF-204', titleVi: 'Công suất', titleEn: 'Power',
    curriculumLessonVi: 'Vật lí 10 · Bài 24: Công suất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Công suất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Công suất'],
    steps: [{ stepIndex: 1, stepId: 'WF204-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Công suất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['digital-stopwatch'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai24-cong-suat', 'wf204', 'OL3D-EQP-STW-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-205': {
    workflowId: 'WF-205', titleVi: 'Động năng, thế năng', titleEn: 'Kinetic and potential energy',
    curriculumLessonVi: 'Vật lí 10 · Bài 25: Động năng, thế năng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Động năng, thế năng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Động năng, thế năng'],
    steps: [{ stepIndex: 1, stepId: 'WF205-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Động năng, thế năng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai25-dong-nang-the-nang', 'wf205', 'OL3D-EQP-TRK-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-206': {
    workflowId: 'WF-206', titleVi: 'Cơ năng và định luật bảo toàn cơ năng', titleEn: 'Conservation of mechanical energy',
    curriculumLessonVi: 'Vật lí 10 · Bài 26: Cơ năng và định luật bảo toàn cơ năng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Bảo toàn cơ năng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Bảo toàn cơ năng'],
    steps: [{ stepIndex: 1, stepId: 'WF206-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Bảo toàn cơ năng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai26-co-nang-bao-toan-co-nang', 'wf206', 'OL3D-EQP-TRK-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-207': {
    workflowId: 'WF-207', titleVi: 'Hiệu suất', titleEn: 'Efficiency',
    curriculumLessonVi: 'Vật lí 10 · Bài 27: Hiệu suất (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Hiệu suất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Hiệu suất'],
    steps: [{ stepIndex: 1, stepId: 'WF207-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Hiệu suất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['alcohol-burner'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai27-hieu-suat', 'wf207', 'OL3D-EQP-ALC-0001', { check: burnerLitHot, reasonVi: 'Chưa châm đèn cồn mô phỏng đun cốc tới khi nhiệt kế tăng trên 30 °C', hintVi: 'Châm lửa đèn cồn dưới cốc nước, chờ nhiệt kế tăng' }),
    }],
  },
  'WF-208': {
    workflowId: 'WF-208', titleVi: 'Động lượng', titleEn: 'Momentum',
    curriculumLessonVi: 'Vật lí 10 · Bài 28: Động lượng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Động lượng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Động lượng'],
    steps: [{ stepIndex: 1, stepId: 'WF208-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Động lượng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai28-dong-luong', 'wf208', 'OL3D-EQP-TRK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-209': {
    workflowId: 'WF-209', titleVi: 'Định luật bảo toàn động lượng', titleEn: 'Conservation of momentum',
    curriculumLessonVi: 'Vật lí 10 · Bài 29: Định luật bảo toàn động lượng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Bảo toàn động lượng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Bảo toàn động lượng'],
    steps: [{ stepIndex: 1, stepId: 'WF209-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Bảo toàn động lượng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai29-dinh-luat-bao-toan-dong-luong', 'wf209', 'OL3D-EQP-TRK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-210': {
    workflowId: 'WF-210', titleVi: 'Thực hành: Xác định động lượng của vật trước và sau va chạm', titleEn: 'Momentum collision lab',
    curriculumLessonVi: 'Vật lí 10 · Bài 30: Thực hành: Xác định động lượng của vật trước và sau va chạm (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Thực hành động lượng — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Thực hành động lượng'],
    steps: [{ stepIndex: 1, stepId: 'WF210-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Thực hành động lượng', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['inclined-track'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai30-thuc-hanh-xac-dinh-dong-luong-va-cham', 'wf210', 'OL3D-EQP-TRK-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-BLK-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  'WF-211': {
    workflowId: 'WF-211', titleVi: 'Động học của chuyển động tròn đều', titleEn: 'Uniform circular motion',
    curriculumLessonVi: 'Vật lí 10 · Bài 31: Động học của chuyển động tròn đều (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Chuyển động tròn đều — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Chuyển động tròn đều'],
    steps: [{ stepIndex: 1, stepId: 'WF211-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Chuyển động tròn đều', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['solid-sphere'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai31-dong-hoc-chuyen-dong-tron-deu', 'wf211', 'OL3D-EQP-SPH-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-212': {
    workflowId: 'WF-212', titleVi: 'Lực hướng tâm và gia tốc hướng tâm', titleEn: 'Centripetal force',
    curriculumLessonVi: 'Vật lí 10 · Bài 32: Lực hướng tâm và gia tốc hướng tâm (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Lực hướng tâm — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Lực hướng tâm'],
    steps: [{ stepIndex: 1, stepId: 'WF212-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Lực hướng tâm', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['solid-sphere'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai32-luc-huong-tam-gia-toc-huong-tam', 'wf212', 'OL3D-EQP-SPH-0001', { check: (i) => onBench(i, 'OL3D-EQP-OLP-0001').some((l) => l.instanceState.isLampLit === true), reasonVi: 'Đèn quang học chưa sáng — chưa bật đèn quan sát bố trí thí nghiệm trên bàn', hintVi: 'Bật đèn quang học chiếu vào bố trí trên bàn' }),
    }],
  },
  'WF-213': {
    workflowId: 'WF-213', titleVi: 'Khối lượng riêng. Áp suất chất lỏng', titleEn: 'Density and liquid pressure',
    curriculumLessonVi: 'Vật lí 10 · Bài 34: Khối lượng riêng. Áp suất chất lỏng (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 10,
    descriptionVi: 'Khối lượng riêng, áp suất — thẻ khái niệm lõi conceptCore một nguồn, neo thiết bị tương ứng bài bố trí sẵn, chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.',
    targetCompetenciesVi: ['Khối lượng riêng, áp suất'],
    steps: [{ stepIndex: 1, stepId: 'WF213-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Bộ dụng cụ đã bố trí sẵn trên bàn. Thao tác thiết bị neo theo hướng dẫn, mở mô hình tương tác, kéo thả thẻ theo mẫu ẩn rồi bấm Kiểm tra. Đây là mô hình học tập ghi nhãn, không phải số đo thật.',
      scientificConceptVi: 'Khối lượng riêng, áp suất', mathFormulaLatex: '$\\text{mô hình học tập}$',
      requiredArchetypes: ['electronic-balance'], suggestedActionVi: 'Kéo thả thẻ trong mô hình tương tác',
      validationGuard: conceptGuard('vl10-bai34-khoi-luong-rieng-ap-suat-chat-long', 'wf213', 'OL3D-EQP-BAL-0001', { check: (i) => onBalancePan(i, ['OL3D-EQP-SLD-0001']), reasonVi: 'Chưa cân vật mẫu trên đĩa cân — thao tác thiết bị thật của bài chưa làm', hintVi: 'Kéo vật mẫu đặt lên đĩa cân' }),
    }],
  },
  // WF-214: KHTN 9 Bài 15 (27/12/2026, lõi acCore một nguồn; thiết bị chưa qua cổng 5 trục ≥80)
  'WF-214': {
    workflowId: 'WF-214', titleVi: 'Tác dụng của dòng điện xoay chiều', titleEn: 'Effects of alternating current',
    curriculumLessonVi: 'KHTN 9 · Bài 15: Tác dụng của dòng điện xoay chiều (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 9,
    descriptionVi: 'Máy biến áp tháo lắp + nguồn AC cách li hạ áp + cặp LED ngược chiều + mô hình truyền tải; số GIẢ ĐỊNH, thiết bị chưa qua cổng 5 trục ≥80.',
    targetCompetenciesVi: ['U2/U1 = N2/N1 với AC; hao phí truyền tải I²R giảm khi tăng U'],
    steps: [{ stepIndex: 1, stepId: 'WF214-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Thiết bị đã bố trí sẵn trên bàn. Kéo thả thiết bị, mở mô hình tương tác chỉnh nguồn AC/cuộn dây/tải rồi làm mẫu ẩn và bấm Kiểm tra. Bàn chỉ nguồn cách li hạ áp, không điện lưới.',
      scientificConceptVi: 'Biến áp chỉ biến đổi AC; truyền tải tăng U giảm I nên giảm hao phí I²R.',
      mathFormulaLatex: '$U_2/U_1 = N_2/N_1$',
      requiredArchetypes: ['transformer-model', 'ac-power-supply'],
      suggestedActionVi: 'Chỉnh biến áp và truyền tải trong mô hình tương tác',
      validationGuard: conceptGuard('khtn9-bai15-tac-dung-dong-xoay-chieu', 'wf214', 'OL3D-EQP-TRF-0001', { check: (i) => onBench(i, 'OL3D-EQP-ACS-0001').length > 0 && onBench(i, 'OL3D-EQP-TLN-0001').length > 0, reasonVi: 'Chưa đủ nguồn AC cách li và mô hình truyền tải trên bàn', hintVi: 'Chọn lại bài để bố trí sẵn bộ dụng cụ' }),
    }],
  },
  // WF-215: KHTN 9 Bài 17 (27/12/2026, lõi renewableCore một nguồn; thiết bị chưa qua cổng 5 trục ≥80)
  'WF-215': {
    workflowId: 'WF-215', titleVi: 'Năng lượng tái tạo', titleEn: 'Renewable energy',
    curriculumLessonVi: 'KHTN 9 · Bài 17: Năng lượng tái tạo (neo KNTT CHƯA KIỂM CHỨNG sách in)',
    subject: 'physics', gradeLevel: 9,
    descriptionVi: 'Pin mặt trời mini + tuabin gió + thủy điện nhỏ trên bàn; η/Cp GIẢ ĐỊNH, thiết bị chưa qua cổng 5 trục ≥80.',
    targetCompetenciesVi: ['P pin = ηGAcosθ; P gió ∝ v³ (Cp ≤ Betz); P thủy = ηρgQH'],
    steps: [{ stepIndex: 1, stepId: 'WF215-STEP-01',
      titleVi: 'Hoàn thành nhiệm vụ mô hình tương tác của bài', titleEn: 'Complete the lesson interactive model task',
      instructionVi: 'Thiết bị đã bố trí sẵn trên bàn. Kéo thả thiết bị, mở mô hình tương tác chỉnh góc pin/gió/van nước kèm điều kiện đo rồi làm mẫu ẩn và bấm Kiểm tra.',
      scientificConceptVi: 'Hiệu suất mọi khâu ≤100%, hao phí tách riêng; so sánh nguồn phải kèm điều kiện đo.',
      mathFormulaLatex: '$P = \\eta G A \\cos\\theta$',
      requiredArchetypes: ['solar-panel', 'wind-turbine', 'hydro-turbine'],
      suggestedActionVi: 'Chỉnh pin/gió/thủy trong mô hình tương tác',
      validationGuard: conceptGuard('khtn9-bai17-nang-luong-tai-tao', 'wf215', 'OL3D-EQP-PV-0001', { check: (i) => onBench(i, 'OL3D-EQP-WTB-0001').length > 0 && onBench(i, 'OL3D-EQP-HTB-0001').length > 0, reasonVi: 'Chưa đủ tuabin gió và thủy điện nhỏ trên bàn', hintVi: 'Chọn lại bài để bố trí sẵn bộ dụng cụ' }),
    }],
  },
};
