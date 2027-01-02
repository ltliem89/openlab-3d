import React, { useState, useMemo, useCallback, useEffect, useRef, useSyncExternalStore, lazy, Suspense } from 'react';
import {
  AssetDefinition,
  CircuitWire,
  EquipmentCategoryId,
  EquipmentKit,
  ExperimentDefinition,
  LabScene,
  SceneInstance,
  ScienceSubject,
  VerificationStatus,
} from './domain/types';
import {
  equipmentRepository,
  kitRepository,
  environmentRepository,
  experimentRepository,
  sceneRepository,
  loadCatalogMeta, loadCatalogAssets,
  resetCatalogMetaForRetry, resetCatalogAssetsForRetry,
} from './repositories/CatalogRepository';
import {
  TopNavBar,
  NavSectionId,
  UserRoleMode,
  StudentScreenId,
  HeaderProgressStep,
} from './components/navigation/TopNavBar';
import type { ExplorerTabId } from './components/panels/AssetExplorerPanel';
import { SceneHierarchyPanel } from './components/panels/SceneHierarchyPanel';
// Vòng 9 (2a): App đọc ngôn ngữ hiện tại để hiển thị dữ liệu song ngữ.
import { useLanguage, translate } from './i18n/LanguageContext'; import { lessonPickerEnabled, type LessonSpec } from './lessons/lessonTypes'; // Đợt 1 KHTN9: cờ rollback ẩn cả nút Chọn bài (nợ P2 đợt 0).
// Vòng 6 (D): 3 panel lớn chỉ tải khi hiển thị, giảm tiếp chunk chính.
const AssetExplorerPanel = lazy(() =>
  import('./components/panels/AssetExplorerPanel').then((m) => ({
    default: m.AssetExplorerPanel,
  })),
);
const InspectorPanel = lazy(() =>
  import('./components/panels/InspectorPanel').then((m) => ({
    default: m.InspectorPanel,
  })),
);
const BottomWorkspaceTray = lazy(() =>
  import('./components/panels/BottomWorkspaceTray').then((m) => ({
    default: m.BottomWorkspaceTray,
  })),
);
import type {
  PhysicalDockTargetSlot,
  QuickLabActionType,
  TransformToolMode,
  ViewportDisplayMode,
} from './three-runtime/LabViewport3D';
// Vòng 6 (D): viewport 3D là chunk lớn nhất — chỉ tải khi vào phòng thí nghiệm.
const LabViewport3D = lazy(() =>
  import('./three-runtime/LabViewport3D').then((m) => ({
    default: m.LabViewport3D,
  })),
);
// Vòng 5 (B): g live từ kho môi trường cho các công thức P = m·g.
import { getEnvironmentVariable, getGravityMps2 } from './three-runtime/environmentStore';
// Vòng 9 (1): clamp bàn theo MÉP bbox.
import { clampToBench, rotatedHalfExtentM, SHELF_TIER2_Y_M, SHELF_Y_M, type BenchHalfExtentM } from './three-runtime/benchMath'; import { assignPopulatedShelfSlots, assignShelfSlots } from './three-runtime/shelfSlots';
import { invalidateGauzeAttachments } from './three-runtime/gauzeSnap';
import { checkWf11HeatingStack } from './experiments/wf11HeatingStack'; // Vòng 62 (D-4): predicate stack đun WF-11 (module nhỏ — import TRỰC TIẾP, không qua barrel './experiments': barrel re-export engine có side-effect top-level nên Rollup kéo cả dataset 111 KB vào chunk chính, đã đo +117 KB).
import { findBeakerDockedOnPan } from './experiments/guardHelpers'; import { getActiveWorkflowId } from './experiments/activeWorkflowStore'; // Vòng 71 (§2.2): vị ngữ dock dùng chung cho TARE stamp (module thuần, import trực tiếp như wf11HeatingStack — không qua barrel; đặt cùng dòng import kề để không lệch khóa số dòng App của script cũ). // Vòng 62 (D-1): id workflow đang chạy (mirror do engine ghi).
import { recordMouseInterventionIfRealMouse, recordWf11TapRejection } from './experiments/mouseIntervention'; // Vòng 62 (D-2): bộ đếm chuột can thiệp cho M8. Vòng 63 (QĐ-36(f)): đếm tap châm lửa bị từ chối.
// Vòng 16 §1 (1b): verdict thả tay vào ống đong — chỉ import TYPE (bị xóa lúc biên dịch), không kéo code vào chunk chính.
import type { HandDropVerdictEventDetail } from './three-runtime/cylinderDropCheck';
// Vòng 7 (A5): màn hình Home chỉ render khi studentScreen === 'home' — lazy.
const StudentHomeView = lazy(() =>
  import('./components/student/StudentHomeView').then((m) => ({
    default: m.StudentHomeView,
  })),
);
// Vòng 7 (A2): sidebar thư viện chỉ render ở lab-room — lazy để tách chunk chính.
const StudentEquipmentSidebar = lazy(() =>
  import('./components/student/StudentEquipmentSidebar').then((m) => ({
    default: m.StudentEquipmentSidebar,
  })),
);
import type { StudentGuidedStepNumber } from './components/student/StudentGuidedStepPanel';
// Vòng 7 (A6): panel bước hướng dẫn chỉ render ở lab-room — lazy.
const StudentGuidedStepPanel = lazy(() =>
  import('./components/student/StudentGuidedStepPanel').then((m) => ({
    default: m.StudentGuidedStepPanel,
  })),
);
// Vòng 7 (A1): panel dưới chỉ render ở lab-room — lazy để tách chunk chính.
const StudentBottomPanelsRow = lazy(() =>
  import('./components/student/StudentBottomPanelsRow').then((m) => ({
    default: m.StudentBottomPanelsRow,
  })),
);
// Vòng 7 (A5): các màn hình/modal học sinh chỉ render theo điều kiện — lazy để kéo EquipmentThumbnailSvg ra khỏi chunk chính.
const StudentKitsView = lazy(() =>
  import('./components/student/StudentModalsAndSubViews').then((m) => ({
    default: m.StudentKitsView,
  })),
);
const StudentHelpModal = lazy(() =>
  import('./components/student/StudentModalsAndSubViews').then((m) => ({
    default: m.StudentHelpModal,
  })),
);
const StudentEquipmentDetailModal = lazy(() =>
  import('./components/student/StudentModalsAndSubViews').then((m) => ({
    default: m.StudentEquipmentDetailModal,
  })),
);
// Vòng 6 (D): 3 modal nặng chỉ tải khi mở, để chunk chính < 1 MB.
const MicroscopeSimulationModal = lazy(() =>
  import('./components/microscope/MicroscopeSimulationModal').then((m) => ({
    default: m.MicroscopeSimulationModal,
  })),
);
const NeuralDeviceNetworkModal = lazy(() =>
  import('./components/modals/NeuralDeviceNetworkModal').then((m) => ({
    default: m.NeuralDeviceNetworkModal,
  })),
);
const StudentVideoGuideModal = lazy(() =>
  import('./components/student/StudentVideoGuideModal').then((m) => ({
    default: m.StudentVideoGuideModal,
  })),
);
// Vòng 7 (A): PerfHud / HandCameraPanel / XapiPanel chỉ render theo điều kiện
// (?perf=1, camera bật, panel xAPI) — lazy để tách xapiEmitter +
// ScormXapiPackageEngine + HandTrackingController ra khỏi chunk chính.
const PerfHud = lazy(() =>
  import('./components/panels/PerfHud').then((m) => ({ default: m.PerfHud })),
);
const HandCameraPanel = lazy(() =>
  import('./components/hand-tracking/HandCameraPanel').then((m) => ({
    default: m.HandCameraPanel,
  })),
);
const XapiPanel = lazy(() =>
  import('./packaging/XapiPanel').then((m) => ({ default: m.XapiPanel })),
);
// Vòng 15 (C): modal chính sách dữ liệu — lazy như các modal Vòng 7 (A).
const PrivacyPolicyModal = lazy(() =>
  import('./components/modals/PrivacyPolicyModal').then((m) => ({
    default: m.PrivacyPolicyModal,
  })),
);
// Vòng 16 §4 (INT-11): modal bảng đối chiếu chương trình — lazy để không
// vào chunk chính (curriculumMap.ts + modal chỉ tải khi giáo viên mở).
const CurriculumMapModal = lazy(() =>
  import('./components/modals/CurriculumMapModal').then((m) => ({
    default: m.CurriculumMapModal,
  })),
);
// Đợt 0 khung chọn bài 27/12/2026: modal chọn khối/chủ đề/bài nạp lười.
const LessonPickerModal = lazy(() =>
  import('./components/modals/LessonPickerModal').then((m) => ({
    default: m.LessonPickerModal,
  })),
);
// Đợt 4 KHTN 9: mô hình tương tác Sinh học (Punnett + chuỗi DNA) nạp
// lười, HTML thuần cho máy yếu; chỉ tải khi chọn bài Sinh đợt 4.
const GeneticsLabModal = lazy(() =>
  import('./components/modals/GeneticsLabModal').then((m) => ({
    default: m.GeneticsLabModal,
  })),
);
// Đợt 5 KHTN 9: bàn thí nghiệm Hóa 1 nạp lười, HTML thuần máy yếu;
// hóa chất chỉ mô phỏng học tập.
const ChemistryLabModal = lazy(() =>
  import('./components/modals/ChemistryLabModal').then((m) => ({
    default: m.ChemistryLabModal,
  })),
);
// Đợt 8 KHTN 9: mô hình thẻ Bài 16/31/32/33/34/35/51 nạp lười,
// HTML thuần máy yếu; thiết bị neo sẵn có trên bàn.
const ConceptLabModal = lazy(() =>
  import('./components/modals/ConceptLabModal').then((m) => ({
    default: m.ConceptLabModal,
  })),
);
const AcRenewableTimelineLabModal = lazy(() =>
  import('./components/modals/AcRenewableTimelineLabModal').then((m) => ({
    default: m.AcRenewableTimelineLabModal,
  })),
);
const AC_RENEWABLE_TIMELINE_LESSON_IDS = new Set([
  'khtn9-bai15-tac-dung-dong-xoay-chieu',
  'khtn9-bai17-nang-luong-tai-tao',
  'khtn9-bai51-phat-sinh-su-song',
]);
const CONCEPT_LESSON_IDS = new Set([
  'khtn9-bai16-vong-nang-luong-trai-dat', 'khtn9-bai31-protein',
  'khtn9-bai32-polymer', 'khtn9-bai33-khai-thac-tai-nguyen-vo-trai-dat',
  'khtn9-bai34-da-voi-silicate',
  'khtn9-bai35-nhien-lieu-hoa-thach-chu-trinh-carbon',
  'khtn8-bai02-phan-ung-hoa-hoc', 'khtn8-bai05-bao-toan-khoi-luong-phuong-trinh-hoa-hoc', 'khtn8-bai06-tinh-theo-phuong-trinh-hoa-hoc', 'khtn8-bai07-toc-do-phan-ung-chat-xuc-tac', 'khtn8-bai08-acid', 'khtn8-bai10-oxide', 'khtn8-bai11-muoi', 'khtn8-bai12-phan-bon-hoa-hoc', 'khtn8-bai41-moi-truong-nhan-to-sinh-thai', 'khtn8-bai42-quan-the-sinh-vat', 'khtn8-bai43-quan-xa-sinh-vat', 'khtn8-bai44-he-sinh-thai', 'khtn8-bai45-sinh-quyen', 'khtn8-bai46-can-bang-tu-nhien', 'khtn8-bai47-bao-ve-moi-truong',
  'khtn8-bai03-mol-va-ti-khoi-chat-khi','khtn8-bai15-ap-suat-tren-mot-be-mat','khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen','khtn8-bai23-tac-dung-cua-dong-dien','khtn8-bai28-su-truyen-nhiet','khtn8-bai29-su-no-vi-nhiet','khtn8-bai30-khai-quat-co-the-nguoi','khtn8-bai31-he-van-dong','khtn8-bai32-dinh-duong-tieu-hoa','khtn8-bai33-mau-he-tuan-hoan','khtn8-bai34-he-ho-hap','khtn8-bai35-he-bai-tiet','khtn8-bai36-dieu-hoa-moi-truong-trong','khtn8-bai37-he-than-kinh-giac-quan','khtn8-bai38-he-noi-tiet','khtn8-bai39-da-dieu-hoa-than-nhiet','khtn8-bai40-sinh-san-o-nguoi',
  'khtn7-bai02-nguyen-tu', 'khtn7-bai03-nguyen-to-hoa-hoc', 'khtn7-bai04-so-luoc-ve-bang-tuan-hoan-cac-nguyen-to-hoa-hoc', 'khtn7-bai05-phan-tu-don-chat-hop-chat', 'khtn7-bai06-gioi-thieu-ve-lien-ket-hoa-hoc', 'khtn7-bai07-hoa-tri-va-cong-thuc-hoa-hoc', 'khtn7-bai10-do-thi-quang-duong-thoi-gian', 'khtn7-bai11-thao-luan-ve-anh-huong-cua-toc-do-trong-an-toan-giao-thong', 'khtn7-bai12-song-am', 'khtn7-bai13-do-to-va-do-cao-cua-am', 'khtn7-bai14-phan-xa-am-chong-o-nhiem-tieng-on', 'khtn7-bai15-nang-luong-anh-sang-tia-sang-vung-toi', 'khtn7-bai16-su-phan-xa-anh-sang', 'khtn7-bai17-anh-cua-vat-qua-guong-phang', 'khtn7-bai18-nam-cham', 'khtn7-bai19-tu-truong', 'khtn7-bai20-che-tao-nam-cham-dien-don-gian', 'khtn7-bai21-khai-quat-ve-trao-doi-chat-va-chuyen-hoa-nang-luong', 'khtn7-bai22-quang-hop-o-thuc-vat', 'khtn7-bai23-mot-so-yeu-to-anh-huong-den-quang-hop', 'khtn7-bai24-thuc-hanh-chung-minh-quang-hop-o-cay-xanh', 'khtn7-bai25-ho-hap-te-bao', 'khtn7-bai26-mot-so-yeu-to-anh-huong-den-ho-hap-te-bao', 'khtn7-bai27-thuc-hanh-ho-hap-o-thuc-vat', 'khtn7-bai28-trao-doi-khi-o-sinh-vat', 'khtn7-bai29-vai-tro-cua-nuoc-va-chat-dinh-duong-doi-voi-sinh-vat', 'khtn7-bai30-trao-doi-nuoc-va-chat-dinh-duong-o-thuc-vat', 'khtn7-bai31-trao-doi-nuoc-va-chat-dinh-duong-o-dong-vat', 'khtn7-bai33-cam-ung-o-sinh-vat-va-tap-tinh-o-dong-vat', 'khtn7-bai34-van-dung-hien-tuong-cam-ung-o-sinh-vat-vao-thuc-tien', 'khtn7-bai35-thuc-hanh-cam-ung-o-sinh-vat', 'khtn7-bai36-khai-quat-ve-sinh-truong-va-phat-trien-o-sinh-vat', 'khtn7-bai37-ung-dung-sinh-truong-va-phat-trien-o-sinh-vat-vao-thuc-tien', 'khtn7-bai38-thuc-hanh-quan-sat-mo-ta-su-sinh-truong-va-phat-trien-o-mot-so-sinh-vat', 'khtn7-bai39-sinh-san-vo-tinh-o-sinh-vat', 'khtn7-bai40-sinh-san-huu-tinh-o-sinh-vat', 'khtn7-bai41-mot-so-yeu-to-anh-huong-va-dieu-hoa-dieu-khien-sinh-san-o-sinh-vat', 'khtn7-bai42-co-the-sinh-vat-la-mot-the-thong-nhat',
  'khtn6-bai01-gioi-thieu-ve-khoa-hoc-tu-nhien', 'khtn6-bai04-su-dung-kinh-hien-vi-quang-hoc', 'khtn6-bai05-do-chieu-dai', 'khtn6-bai07-do-thoi-gian', 'khtn6-bai08-do-nhiet-do', 'khtn6-bai09-su-da-dang-cua-chat', 'khtn6-bai10-cac-the-cua-chat-va-su-chuyen-the', 'khtn6-bai11-oxygen-khong-khi', 'khtn6-bai12-mot-so-vat-lieu', 'khtn6-bai13-mot-so-nguyen-lieu', 'khtn6-bai14-mot-so-nhien-lieu', 'khtn6-bai15-mot-so-luong-thuc-thuc-pham', 'khtn6-bai16-hon-hop-cac-chat', 'khtn6-bai17-tach-chat-khoi-hon-hop', 'khtn6-bai18-te-bao-don-vi-co-ban-cua-su-song', 'khtn6-bai19-cau-tao-va-chuc-nang-cac-thanh-phan-cua-te-bao', 'khtn6-bai20-su-lon-len-va-sinh-san-cua-te-bao', 'khtn6-bai21-thuc-hanh-quan-sat-va-phan-biet-mot-so-loai-te-bao', 'khtn6-bai22-co-the-sinh-vat', 'khtn6-bai23-to-chuc-co-the-da-bao', 'khtn6-bai24-thuc-hanh-quan-sat-va-mo-ta-co-the-don-bao-co-the-da-bao', 'khtn6-bai25-he-thong-phan-loai-sinh-vat', 'khtn6-bai26-khoa-luong-phan', 'khtn6-bai27-vi-khuan', 'khtn6-bai28-thuc-hanh-lam-sua-chua-va-quan-sat-vi-khuan', 'khtn6-bai29-virus', 'khtn6-bai30-nguyen-sinh-vat', 'khtn6-bai31-thuc-hanh-quan-sat-nguyen-sinh-vat', 'khtn6-bai32-nam', 'khtn6-bai33-thuc-hanh-quan-sat-cac-loai-nam', 'khtn6-bai34-thuc-vat', 'khtn6-bai35-thuc-hanh-quan-sat-va-phan-biet-mot-so-nhom-thuc-vat', 'khtn6-bai36-dong-vat', 'khtn6-bai37-thuc-hanh-quan-sat-va-nhan-biet-mot-so-nhom-dong-vat-ngoai-thien-nhien', 'khtn6-bai38-da-dang-sinh-hoc', 'khtn6-bai39-tim-hieu-sinh-vat-ngoai-thien-nhien', 'khtn6-bai40-luc-la-gi', 'khtn6-bai41-bieu-dien-luc', 'khtn6-bai43-trong-luong-luc-hap-dan', 'khtn6-bai44-luc-ma-sat', 'khtn6-bai45-luc-can-cua-nuoc', 'khtn6-bai46-nang-luong-va-su-truyen-nang-luong', 'khtn6-bai47-mot-so-dang-nang-luong', 'khtn6-bai48-su-chuyen-hoa-nang-luong', 'khtn6-bai49-nang-luong-hao-phi', 'khtn6-bai50-nang-luong-tai-tao', 'khtn6-bai51-tiet-kiem-nang-luong', 'khtn6-bai52-chuyen-dong-nhin-thay-cua-mat-troi-thien-the', 'khtn6-bai53-mat-trang', 'khtn6-bai54-he-mat-troi', 'khtn6-bai55-ngan-ha',
  'vl10-bai01-lam-quen-voi-vat-li', 'vl10-bai03-thuc-hanh-tinh-sai-so-trong-phep-do', 'vl10-bai04-do-dich-chuyen-va-quang-duong', 'vl10-bai05-toc-do-va-van-toc', 'vl10-bai07-do-thi-do-dich-chuyen-thoi-gian', 'vl10-bai08-chuyen-dong-bien-doi-gia-toc', 'vl10-bai09-chuyen-dong-thang-bien-doi-deu', 'vl10-bai10-su-roi-tu-do', 'vl10-bai11-thuc-hanh-do-gia-toc-roi-tu-do', 'vl10-bai12-chuyen-dong-nem', 'vl10-bai13-tong-hop-va-phan-tich-luc', 'vl10-bai14-dinh-luat-1-newton', 'vl10-bai15-dinh-luat-2-newton', 'vl10-bai16-dinh-luat-3-newton', 'vl10-bai17-trong-luc-va-luc-cang', 'vl10-bai18-luc-ma-sat', 'vl10-bai19-luc-can-va-luc-nang', 'vl10-bai20-giai-bai-toan-dong-luc-hoc', 'vl10-bai21-moment-luc-can-bang-vat-ran', 'vl10-bai22-thuc-hanh-tong-hop-luc', 'vl10-bai23-nang-luong-cong-co-hoc', 'vl10-bai24-cong-suat', 'vl10-bai25-dong-nang-the-nang', 'vl10-bai26-co-nang-bao-toan-co-nang', 'vl10-bai27-hieu-suat', 'vl10-bai28-dong-luong', 'vl10-bai29-dinh-luat-bao-toan-dong-luong', 'vl10-bai30-thuc-hanh-xac-dinh-dong-luong-va-cham', 'vl10-bai31-dong-hoc-chuyen-dong-tron-deu', 'vl10-bai32-luc-huong-tam-gia-toc-huong-tam', 'vl10-bai34-khoi-luong-rieng-ap-suat-chat-long',
]);
const CHEMISTRY_LESSON_IDS = new Set([
  'khtn9-bai18-tinh-chat-kim-loai', 'khtn9-bai19-day-hoat-dong-hoa-hoc',
  'khtn9-bai21-phi-kim-kim-loai', 'khtn9-bai27-acetic-acid',
  'khtn9-bai30-tinh-bot-cellulose',
  'khtn9-bai20-tach-kim-loai-hop-kim', 'khtn9-bai22-hop-chat-huu-co',
  'khtn9-bai23-alkane', 'khtn9-bai24-alkene',
  'khtn9-bai25-nguon-nhien-lieu', 'khtn9-bai26-ethylic-alcohol',
  'khtn9-bai28-lipid', 'khtn9-bai29-carbohydrate',
]);
const GENETICS_LESSON_IDS = new Set([
  'khtn9-bai37-quy-luat-mendel', 'khtn9-bai44-nst-gioi-tinh',
  'khtn9-bai45-di-truyen-lien-ket', 'khtn9-bai38-nucleic-acid-gene',
  'khtn9-bai39-tai-ban-dna-phien-ma', 'khtn9-bai40-dich-ma',
  'khtn9-bai41-dot-bien-gene',
  'khtn9-bai36-khai-quat-di-truyen', 'khtn9-bai42-nhiem-sac-the',
  'khtn9-bai43-nguyen-phan-giam-phan', 'khtn9-bai46-dot-bien-nst',
  'khtn9-bai47-di-truyen-voi-con-nguoi', 'khtn9-bai48-cong-nghe-di-truyen',
  'khtn9-bai49-tien-hoa-chon-loc', 'khtn9-bai50-co-che-tien-hoa',
]);
// Bảng tiến độ lớp trực tiếp (14/12/2026): 2 panel HS/GV chỉ tải khi mở
// (lazy như CurriculumMapModal) để không phình chunk chính; client nhẹ
// (heartbeat/debounce) import tĩnh để chỉ báo lớp + khôi phục phiên chạy
// ngay cả khi panel chưa mở.
const ClassroomJoinPanel = lazy(() =>
  import('./components/classroom/ClassroomJoinPanel').then((m) => ({
    default: m.ClassroomJoinPanel,
  })),
);
const TeacherBoardPanel = lazy(() =>
  import('./components/classroom/TeacherBoardPanel').then((m) => ({
    default: m.TeacherBoardPanel,
  })),
);
import {
  getClassroomSnapshot,
  restoreClassroomSession,
  subscribeClassroom,
} from './classroom/classroomClient';
import {
  hasCameraConsent,
  recordCameraConsent, clearLegacyCameraConsent,
  isTeacherCameraDisabled as isTeacherCameraDisabledFlag,
  setTeacherCameraDisabled,
} from './packaging/cameraConsent';
import type { HandEvent } from './components/hand-tracking/HandCameraPanel';
import { getLiveGravityMps2 } from './hand-tracking/handMath';
// Iron Man 21/12 (Ngày 1): log đo baseline tay tại máy — chỉ đếm tổng
// hợp từ sự kiện/effect thật của reducer, không đổi hành vi cử chỉ.
import {
  recordHandBaselineDwellPress,
  recordHandBaselineGrab,
  recordHandBaselineRelease,
  recordHandBaselineTap,
} from './hand-tracking/handBaseline';
// Vòng 32 (KT-01): shell tay chỉ hỏi verdict + áp effect; quyết định nằm
// trong module thuần handSession.ts (reducer + hàm patch tách trường).
// Chỉ giữ lại 2 thứ shell còn dùng trực tiếp: pullDistanceFromAnchor +
// PULL_REATTACH_DISTANCE_M (hỏi verdict gắn lại trước khi gọi reducer).
import {
  heldObjectBenchPoint,
  PULL_REATTACH_DISTANCE_M,
  pullDistanceFromAnchor,
} from './hand-tracking/handMath';
import type { BenchPoint } from './hand-tracking/handMath';
import {
  applyHandEvent,
  applyIncidentAnglePatch,
  applyPositionPatch,
  applyRotationPatch,
  applySlotPatch,
  createHandSessionState,
  forceDropFloatingObject,
  stepHandDrop,
} from './hand-tracking/handSession';
import {
  FloatingObjectSweep,
  HAND_SAFETY_EPS_M,
  HAND_SAFETY_TIGHT_GRIP_FRESH_MS,
  handSafetySupportYM,
} from './hand-tracking/handSafetyNet';
import type {
  HandSessionContext,
  HandSessionEffect,
  HandSessionState,
} from './hand-tracking/handSession';
import type { HandButtonAnchor, HandSliderAnchor } from './hand-tracking/handButtons';
// Iron Man Ngày 3 (21/12/2026): neo cọc dây/van + cờ rollback +
// transition van thống nhất (khóa chuẩn isValveOpen, bảo toàn ml).
import { HAND_VALVE_ENABLED, HAND_WIRING_ENABLED } from './hand-tracking/handWiring';
// Iron Man Ngày 4 (21/12/2026): vặn núm cổ tay + chỉ tay (cờ rollback
// ở handKnobPoint.ts — tắt cờ thì ctx không bật, tay chạy đường cũ).
import { HAND_KNOB_ENABLED, HAND_POINT_ENABLED } from './hand-tracking/handKnobPoint';
import type { HandPointAnchor } from './hand-tracking/handKnobPoint';
// Iron Man Ngày 5 (21/12/2026): nghiêng rót/khuấy tay + guard thể
// tích chung (thiếu state = Chưa đo, không bịa mực nước).
import {
  HAND_POUR_ENABLED,
  HAND_STIR_ENABLED,
  isLiquidVesselArchetype,
  knownLiquidMl,
  mouthOverReceiverM,
  planLiquidTransfer,
  verifyContinuousPourCommit,
} from './hand-tracking/handPourStir';
import type { HandTerminalAnchor, HandValveAnchor } from './hand-tracking/handWiring';
import {
  migrateValveState,
  planSeparatoryFunnelTransfer,
  planValveTransfer,
  resolveValveOpen,
} from './domain/valveTransition';
import { removeWiresAtTerminal } from './three-runtime/wireUnplug';
import type { DeviceControlProfile } from './device-control/DeviceControlProfile';
// Vòng 30a (GĐ5a): verdict gắn lại tay — kiểu verdict viewport dispatch
// (check chạy trong LabViewport3D, App chỉ đọc verdict qua ref).
import type { HandRedockVerdict } from './hand-tracking/handRedockCheck';
// Vòng 19 (2): toast thành hàng đợi (tối đa 2, tự tắt 4 s/8 s) + pill modal
// thu nhỏ — logic thuần ở OverlayStack, App chỉ nối state.
import {
  MAX_VISIBLE_TOASTS,
  toastTtlMs,
  MinimizedModalPill,
} from './components/layout/OverlayStack';
// Vòng 7 (A3): modal Socratic chỉ mở khi có ngộ nhận — lazy để kéo
// CognitiveNeuralEngine + cognitiveTopology ra khỏi chunk chính. Engine là
// singleton nên lazy import không đổi ngữ nghĩa (module chỉ evaluate 1 lần).
// Vòng 12 (P0): ý đồ này từng bị phá ở Vòng 11 (b.3) — App.tsx import
// tĩnh engine để trigger CYLINDER_DROP_HEAVY tại điểm dock, kéo toàn bộ
// engine + topology (~55–58 KB) trở lại chunk chính. Nay bỏ import tĩnh:
// App phát sự kiện 'openlab:cylinder-drop-check', LabViewport3D (chunk
// lazy, đã import engine) lắng nghe và trigger — dispatchEvent đồng bộ
// nên ngữ nghĩa giữ nguyên, chunk chính không còn chứa engine/topology.
const SocraticTutorModal = lazy(() =>
  import('./components/modals/SocraticTutorModal').then((m) => ({
    default: m.SocraticTutorModal,
  })),
);
// Vòng 16 (Plan A — CK-A2): 3 modal chỉ App dùng, mở theo nhu cầu — lazy
// thay cho import tĩnh qua barrel (barrel export * từng kéo cả
// LabEnvironmentSpecModal 55 KB vào chunk chính). Mẫu SocraticTutorModal.
const MicroMacroLensModal = lazy(() =>
  import('./components/modals/MicroMacroLensModal').then((m) => ({
    default: m.MicroMacroLensModal,
  })),
);
const SaveProjectModal = lazy(() =>
  import('./components/modals/ProjectStorageModals').then((m) => ({
    default: m.SaveProjectModal,
  })),
);
const OpenProjectModal = lazy(() =>
  import('./components/modals/ProjectStorageModals').then((m) => ({
    default: m.OpenProjectModal,
  })),
);
import { projectStorage, SavedProject } from './domain/projectStorage';
import { neuralConnectionEngine } from './domain/neuralConnectionEngine';
// Vòng 7 (A6): panel xem trước thiết bị render có điều kiện — lazy.
const EquipmentPreviewPanel = lazy(() =>
  import('./components/common/EquipmentPreviewPanel').then((m) => ({
    default: m.EquipmentPreviewPanel,
  })),
);
const EquipmentRealPhotoUpdaterModal = lazy(() =>
  import('./components/common/EquipmentPreviewPanel').then((m) => ({
    default: m.EquipmentRealPhotoUpdaterModal,
  })),
);
import { equipmentImagePreviewController } from './three-runtime/EquipmentImagePreviewController';
import { htmlEquipmentModuleRegistry } from './three-runtime/HtmlEquipmentModuleRegistry';
import { openLabAssetLoader } from './three-runtime/AssetLoader';
import { labSoundEngine } from './three-runtime/LabSoundEngine';
import {
  assemblyGraph,
  AssemblyRelationType,
  getTerminalWorldPosition,
  LAMP_IGNITION_THRESHOLD_VOLTAGE_V,
  solveWiredCircuit,
  wireColorFor,
  getCircuitTerminalSpec,
} from './three-runtime/AssemblySystem';
import { ChemicalSolutionSolver } from './scientific-solvers/ChemicalSolutionSolver';
import {
  ANALOG_AMMETER_SPEC,
  ANALOG_VOLTMETER_SPEC,
  analogDisplayReading,
} from './domain/electricAnalogDevices';
// Vòng 7 (E): lan truyền GUM gián tiếp ρ = m/V cho toast kết quả mật độ.
import { IsoGUMMetrologyEngine } from './core-physics/IsoGUMMetrologyEngine';
// Vòng 10 (4): khôi phục phiên LTI sau tải lại — logic thuần, test được.
import {
  clearLtiSessionFlag,
  createLtiSessionChecker,
  decideLtiSessionAction,
  readLtiSessionFlag,
  writeLtiSessionFlag,
  type LtiSessionLike,
} from './packaging/ltiSessionRestore';
import { ChevronRight } from 'lucide-react';

interface ToastNotification {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

// Vòng 8 (A7 phương án 1): thí nghiệm giữ chỗ trong lúc metadata kit/thí nghiệm
// chưa nạp xong (dynamic import sau mount). steps rỗng nên mọi nơi dùng
// activeExperiment.steps / .experimentId đều an toàn; headerProgressStep chỉ
// dùng studentGuidedStep nên không bị ảnh hưởng.
const FALLBACK_EXPERIMENT: ExperimentDefinition = {
  experimentId: '',
  experimentVersion: '',
  title: { vi: '', en: '' },
  subject: 'physics',
  gradeLevel: { vi: '', en: '' },
  objective: { vi: '', en: '' },
  recommendedKitId: '',
  recommendedEnvironmentId: '',
  simulationFidelity: 'illustrative',
  safetyNotes: [],
  formulas: [],
  steps: [],
  sampleResults: [],
};

export default function App() {
  // Vòng 9 (2a): ngôn ngữ hiện tại để đọc dữ liệu song ngữ (title bước, ...).
  const { lang, t } = useLanguage();
  // 0. User Role, Theme, Guide Visibility & Student Screen State
  const [userRole, setUserRole] = useState<UserRoleMode>('student');
  const [studentScreen, setStudentScreen] = useState<StudentScreenId>('lab-room');
  const [studentGuidedStep, setStudentGuidedStep] =
    useState<StudentGuidedStepNumber>(1);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [isStudentGuideOpen, setIsStudentGuideOpen] = useState<boolean>(false);
  const [showStudentHelpModal, setShowStudentHelpModal] = useState<boolean>(false);
  const [showVideoGuideModal, setShowVideoGuideModal] = useState<boolean>(false);
  // Bảng tiến độ lớp (14/12/2026): mở/đóng 2 panel + snapshot kết nối HS
  // cho chỉ báo nhỏ (mã lớp + chấm trạng thái) ở thanh dưới TopNavBar.
  const [showClassroomJoin, setShowClassroomJoin] = useState<boolean>(false);
  const [showTeacherBoard, setShowTeacherBoard] = useState<boolean>(false);
  const classroomSnapshot = useSyncExternalStore(
    subscribeClassroom,
    getClassroomSnapshot,
    getClassroomSnapshot,
  );
  useEffect(() => {
    restoreClassroomSession();
  }, []);
  const [moduleRegistryRevision, setModuleRegistryRevision] = useState<number>(0);
  const [studentDetailModalAsset, setStudentDetailModalAsset] =
    useState<AssetDefinition | null>(null);
  const [detailModalEditMode, setDetailModalEditMode] = useState<boolean>(false);
  const [photoUpdaterTargetAsset, setPhotoUpdaterTargetAsset] =
    useState<AssetDefinition | null>(null);
  const [showMicroscopeModal, setShowMicroscopeModal] = useState<boolean>(false);

  // Trạng thái Trợ lý Nơ-ron Thần kinh (Bật/Tắt hướng dẫn thao tác & tia liên kết 3D)
  const [isNeuralGuideEnabled, setIsNeuralGuideEnabled] = useState<boolean>(
    () => neuralConnectionEngine.isGuideEnabled,
  );
  // 11/12/2026 (lệnh user: thực tế, thực dụng): bảng Socrates KHÔNG tự
  // bật chặn sau mỗi thao tác đo — mặc định TẮT, bật trong Cài đặt.
  // App chỉ giữ khóa localStorage + phát event; engine (chunk lazy) đọc
  // khóa khi nạp và nghe event khi đã nạp.
  const [isSocraticAutoPopupEnabled, setIsSocraticAutoPopupEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ol3d_socratic_auto_popup') === 'true';
    } catch {
      return false;
    }
  });
  // 12/12/2026 (lỗi buông vật lơ lửng sau 3 lần sửa): lớp chẩn đoán
  // buông vật hiện trên khung camera, mặc định BẬT tới khi user xác nhận
  // hết lỗi — tắt trong Cài đặt. App giữ khóa + phát event cho panel.
  const [isHandDiagEnabled, setIsHandDiagEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ol3d_hand_diag') !== 'false';
    } catch {
      return true;
    }
  });
  const [showNeuralNetworkModal, setShowNeuralNetworkModal] = useState<boolean>(false);
  const [neuralModalTargetDeviceId, setNeuralModalTargetDeviceId] = useState<string | null>(null);

  // HAND-01 (Vòng 2) — Camera nhận diện bàn tay, mặc định TẮT.
  const [isHandCameraEnabled, setIsHandCameraEnabled] = useState<boolean>(false);
  // Vòng 15 (C) — Cổng đồng ý camera (Nghị định 13/2023 Điều 20) + công
  // tắc giáo viên tắt camera. Modal chính sách dữ liệu dùng chung cho cả
  // link trong XapiPanel (variant 'policy') và cổng đồng ý ('consent').
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(false);
  const [privacyModalVariant, setPrivacyModalVariant] = useState<'policy' | 'consent'>('policy');
  // Vòng 16 §4 (INT-11): bảng đối chiếu chương trình mở từ link trong XapiPanel.
  const [showCurriculumMap, setShowCurriculumMap] = useState<boolean>(false);
  const [showLessonPicker, setShowLessonPicker] = useState<boolean>(false);
  const [geneticsLessonId, setGeneticsLessonId] = useState<string | null>(null);
  const [activeLessonWorkflowId, setActiveLessonWorkflowId] = useState<string | null>(null);
  const [chemistryLessonId, setChemistryLessonId] = useState<string | null>(null);
  const [conceptLessonId, setConceptLessonId] = useState<string | null>(null);
  const [acRenewableTimelineLessonId, setAcRenewableTimelineLessonId] = useState<string | null>(null);
  const [isTeacherCameraDisabled, setIsTeacherCameraDisabled] = useState<boolean>(() =>
    typeof window === 'undefined' ? false : isTeacherCameraDisabledFlag(window.localStorage),
  );
  // Vòng 32 (KT-01): MỘT state phiên tay duy nhất thay 3 ref rời (handGrabRef /
  // handRotateRef / handLastReleasedRef) — trạng thái sống trong module thuần
  // handSession.ts, App chỉ giữ ref tới nó (3 ref rời + closure đọc snapshot là
  // gốc của race xoay/cầm: nhánh move commit yaw cũ ghi đè yaw mới của nhánh rotate). Xem INTL_VONG32_ROTATE_RACE_DESIGN.md §2.2.
  const handSessionRef = useRef<HandSessionState>(createHandSessionState());
  const [handButtonAnchors, setHandButtonAnchors] = useState<HandButtonAnchor[]>([]);
  // GĐ1 P1-1 14/12/2026: neo tay cầm slider (viewport tính từ scene
  // graph như neo nút) + cache module profile nạp lười cho đường chốt
  // giá trị slider (import tĩnh DeviceControlProfilesData vào App sẽ
  // kéo cả bảng profile vào chunk chính — dynamic import giữ chunk
  // lazy dùng chung với inspector) + seq chống áp giá trị cũ khi nạp
  // module bất đồng bộ + ref tới handleUpdateInstanceState (khai báo
  // sau applyHandSessionEffects, mẫu handlePhysicalDockInteractionRef).
  const [handSliderAnchors, setHandSliderAnchors] = useState<HandSliderAnchor[]>([]);
  // Iron Man Ngày 3: neo cọc dây/van (viewport tính, cờ rollback ở
  // handWiring.ts — tắt cờ thì ctx không cấp neo, tay chạy đường cũ).
  const [handTerminalAnchors, setHandTerminalAnchors] = useState<HandTerminalAnchor[]>([]);
  const [handValveAnchors, setHandValveAnchors] = useState<HandValveAnchor[]>([]);
  const handleValveToggleRef = useRef<((instanceId: string) => void) | null>(null);
  const handleUpdateCircuitWiresRef = useRef<((wires: CircuitWire[]) => void) | null>(null);
  const handSliderProfileModuleRef = useRef<{
    getDeviceControlProfile: (id: string) => DeviceControlProfile | null;
  } | null>(null);
  const handSliderSeqRef = useRef<Map<string, number>>(new Map());
  const handleUpdateInstanceStateRef = useRef<
    ((instanceId: string, patch: Partial<SceneInstance['instanceState']>) => void) | null
  >(null);
  const handDropRafRef = useRef<number>(0);
  // Vòng 32: vòng rơi chạy theo map drops (nhiều vật rơi đồng thời) nên
  // vỏ rAF là MỘT vòng lặp duy nhất tick tất cả drop — cờ này tránh lên
  // lịch 2 vòng lặp trùng nhau (2 vòng lặp sẽ step cùng drop 2 lần/khung).
  const handDropLoopActiveRef = useRef<boolean>(false);
  // Vòng 16 §1 (1b): verdict thả tay vào ống đong — LabViewport3D dispatch
  // 'openlab:hand-drop-verdict' đồng bộ trong lúc App dispatch check; App
  // đọc ngay sau dispatch để cho vật rơi đúng tâm ống. Dùng ref (không
  // state) vì verdict chỉ sống trong vòng lặp rơi của nhánh 'release'.
  const handCylinderVerdictRef = useRef<HandDropVerdictEventDetail | null>(null);
  // Vòng 30a (GĐ5a): verdict gắn lại tay — LabViewport3D dispatch
  // 'openlab:hand-redock-verdict' đồng bộ trong lúc App dispatch
  // 'openlab:hand-redock-check'; App đọc ngay sau dispatch (cùng mẫu
  // verdict ống đong Vòng 16). Verdict gồm slot + target + tâm dock.
  const handRedockVerdictRef = useRef<HandRedockVerdict | null>(null);
  // Vòng 16 §1 (1b): handlePhysicalDockInteraction khai báo SAU handleHandEvent
  // nên không đưa vào deps được (TDZ) — giữ qua ref, gán lại mỗi lần render
  // (mẫu onPhysicalDockRef trong LabViewport3D).
  const handlePhysicalDockInteractionRef = useRef<(
    draggedInstanceId: string,
    targetInstanceId: string | null,
    slot: PhysicalDockTargetSlot,
    finalPositionM: [number, number, number],
    releaseHeightM?: number,
  ) => void | null>(null);
  const [showMicroMacroModal, setShowMicroMacroModal] = useState<boolean>(false);
  // Vòng 19 (§6.8): modal không chặn (chương trình, mạng neural, lăng kính)
  // thu nhỏ thành pill neo góc phải-trên (Z3) thay vì che toàn màn hình.
  const [curriculumMinimized, setCurriculumMinimized] = useState<boolean>(false);
  const [neuralModalMinimized, setNeuralModalMinimized] = useState<boolean>(false);
  const [lensMinimized, setLensMinimized] = useState<boolean>(false);
  const [showSaveProjectModal, setShowSaveProjectModal] = useState<boolean>(false);
  const [showOpenProjectModal, setShowOpenProjectModal] = useState<boolean>(false);
  const [savedProjectsCount, setSavedProjectsCount] = useState<number>(() => projectStorage.getCount());

  useEffect(() => {
    const handleOpenMic = () => setShowMicroscopeModal(true);
    window.addEventListener('openlab:open-microscope', handleOpenMic);
    return () =>
      window.removeEventListener('openlab:open-microscope', handleOpenMic);
  }, []);

  useEffect(() => {
    const handleOpenNeural = (e?: any) => {
      if (e?.detail?.deviceId) {
        setNeuralModalTargetDeviceId(e.detail.deviceId);
      } else {
        setNeuralModalTargetDeviceId(null);
      }
      setShowNeuralNetworkModal(true);
    };
    const handleGuideToggle = (e: any) => {
      if (typeof e?.detail?.enabled === 'boolean') {
        setIsNeuralGuideEnabled(e.detail.enabled);
      }
    };
    window.addEventListener('openlab:open-neural-modal', handleOpenNeural);
    window.addEventListener('openlab:neural-guide-toggle', handleGuideToggle);
    return () => {
      window.removeEventListener('openlab:open-neural-modal', handleOpenNeural);
      window.removeEventListener('openlab:neural-guide-toggle', handleGuideToggle);
    };
  }, []);

  // Tự động đồng bộ khi các module từ thư viện ổ cứng C:\Users\ltlie\Documents\libraries3DLab được nạp/cập nhật
  useEffect(() => {
    const unsub = htmlEquipmentModuleRegistry.subscribe(() => {
      openLabAssetLoader.clearAllCache();
      setModuleRegistryRevision((r) => r + 1);
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
      }));
    });
    return unsub;
  }, []);

  // Student Experiment Measurement Data for "Bảng kết quả"
  const [measuredMassG, setMeasuredMassG] = useState<number | null>(null);
  const [initialVolumeCm3, setInitialVolumeCm3] = useState<number>(50.0);
  const [finalVolumeCm3, setFinalVolumeCm3] = useState<number | null>(null);

  const objectVolumeCm3 = useMemo(() => {
    if (finalVolumeCm3 === null) return null;
    return Number((finalVolumeCm3 - initialVolumeCm3).toFixed(1));
  }, [finalVolumeCm3, initialVolumeCm3]);

  const densityGCm3 = useMemo(() => {
    if (
      measuredMassG !== null &&
      objectVolumeCm3 !== null &&
      objectVolumeCm3 > 0 &&
      studentGuidedStep >= 4
    ) {
      return Number((measuredMassG / objectVolumeCm3).toFixed(2));
    }
    if (measuredMassG !== null && objectVolumeCm3 !== null && objectVolumeCm3 > 0) {
      return Number((measuredMassG / objectVolumeCm3).toFixed(2));
    }
    return null;
  }, [measuredMassG, objectVolumeCm3, studentGuidedStep]);

  // Map 5 right-panel steps to the 4 header progress steps
  const headerProgressStep: HeaderProgressStep = useMemo(() => {
    if (studentGuidedStep === 1) return 1;
    if (studentGuidedStep === 2) return 2;
    if (studentGuidedStep === 3 || studentGuidedStep === 4) return 3;
    return 4;
  }, [studentGuidedStep]);

  // 1. Catalog Filter & Selection State + Recent Searches (5 most recent queries)
  const [activeNavSection, setActiveNavSection] =
    useState<NavSectionId>('lab-workspace');
  const [explorerTab, setExplorerTab] = useState<ExplorerTabId>('equipment');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    const defaultRecent = [
      'Bình cấp nước',
      'Cân điện tử',
      'Ống đong 100 ml',
      'Kính hiển vi',
      'Đèn Laser',
    ];
    if (typeof window === 'undefined') return defaultRecent;
    try {
      const saved = window.localStorage.getItem(
        'ol3d_recent_equipment_searches_v1',
      );
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .slice(0, 5);
        }
      }
    } catch {
      // Ignore storage errors
    }
    return defaultRecent;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'ol3d_recent_equipment_searches_v1',
        JSON.stringify(recentSearches.slice(0, 5)),
      );
    } catch {
      // Ignore storage errors
    }
  }, [recentSearches]);

  const handleRecordRecentSearch = useCallback((rawTerm: string) => {
    const term = rawTerm.trim();
    if (!term) return;
    setRecentSearches((prev) => {
      const deduplicated = prev.filter(
        (existing) => existing.toLowerCase() !== term.toLowerCase(),
      );
      return [term, ...deduplicated].slice(0, 5);
    });
  }, []);

  const handleSelectRecentSearch = useCallback(
    (term: string) => {
      setSearchQuery(term);
      handleRecordRecentSearch(term);
      setExplorerTab('equipment');
      setIsExplorerCollapsed(false);
      // Nếu khớp chính xác với một thiết bị, ghim luôn thẻ preview để người dùng thấy ảnh & thông số ngay
      const q = term.trim().toLowerCase();
      const matched = equipmentRepository
        .list()
        .find(
          (a) =>
            a.name.vi.toLowerCase().includes(q) ||
            a.assetId.toLowerCase() === q,
        );
      if (matched) {
        setSelectedCatalogAssetId(matched.assetId);
        equipmentImagePreviewController.preview(matched.assetId, 'pinned');
      }
    },
    [handleRecordRecentSearch],
  );

  const handleRemoveRecentSearch = useCallback((termToRemove: string) => {
    setRecentSearches((prev) =>
      prev.filter(
        (item) => item.toLowerCase() !== termToRemove.trim().toLowerCase(),
      ),
    );
  }, []);

  const handleClearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const [selectedSubject, setSelectedSubject] = useState<ScienceSubject | 'all'>(
    'all',
  );
  const [selectedCategory, setSelectedCategory] = useState<
    EquipmentCategoryId | 'all'
  >('all');
  const [selectedVerification, setSelectedVerification] = useState<
    VerificationStatus | 'all'
  >('all');
  const [selectedFormat, setSelectedFormat] = useState<
    'all' | 'GLB' | 'glTF' | 'PROCEDURAL_PBR'
  >('all');
  const [selectedCatalogAssetId, setSelectedCatalogAssetId] = useState<
    string | null
  >('OL3D-EQP-BAL-0001');

  // 2. Scene Workspace State
  const [scene, setScene] = useState<LabScene>(() =>
    sceneRepository.getInitialScene(),
  );
  // Vòng 13 (1d): ref gương của scene.circuitWires để reconcile (dep chỉ
  // [assetsMap]) và handler đổi thang luôn đọc danh sách dây mới nhất.
  const circuitWiresRef = useRef<CircuitWire[]>([]);
  circuitWiresRef.current = scene.circuitWires ?? [];
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    null,
  );
  // 13/12/2026 P0-2 (audit 12/12): ref gương cho vòng quét lưới an toàn
  // (setInterval 50 ms, không re-subscribe theo state). Lưới chỉ quét khi
  // camera tay đang bật hoặc vừa tắt trong cửa sổ dọn dẹp — camera tắt
  // hẳn thì nâng vật bằng PageUp/gizmo/chuột không bị ép đáp.
  // Vá lỗ P0-2 (kiểm định độc lập 13/12): exempt KHÔNG còn là vật đang
  // chọn nói chung — grab tay phát select-instance và buông không
  // deselect nên vật vừa buông luôn là vật đang chọn, exempt từng thắng
  // cả drop đóng băng và vật treo vĩnh viễn. Chỉ exempt vật đang được
  // nâng CHỦ ĐỘNG bằng PageUp/gizmo elevate-y, ghi ở ref dưới đây khi
  // nâng; xóa khi đặt xuống (Enter/PageDown về bàn, gizmo hạ về 0), bỏ
  // chọn/đổi vật chọn, hoặc vật bị tay cầm (vòng quét tự xóa theo grab).
  const handCameraEnabledRef = useRef(false);
  const handCameraOffAtRef = useRef<number | null>(null);
  const liftedByKeyboardOrGizmoRef = useRef<{
    instanceId: string;
    liftedAtMs: number;
  } | null>(null);
  // Gizmo elevate-y nằm trong LabViewport3D nhưng báo lên App được qua
  // callback onInstanceElevated (thả chuột xong mới commit y logic, nên
  // báo lúc finish là đủ; đang kéo thì y logic chưa đổi). y về ≤ eps =
  // đã đặt xuống → xóa exempt của đúng vật đó.
  const handleInstanceElevated = useCallback(
    (instanceId: string, yM: number) => {
      if (yM > HAND_SAFETY_EPS_M) {
        liftedByKeyboardOrGizmoRef.current = {
          instanceId,
          liftedAtMs: performance.now(),
        };
      } else if (
        liftedByKeyboardOrGizmoRef.current?.instanceId === instanceId
      ) {
        liftedByKeyboardOrGizmoRef.current = null;
      }
    },
    [],
  );
  // Bỏ chọn/đổi vật chọn → hết exempt nâng phím/gizmo (mọi đường
  // setSelectedInstanceId đều đi qua effect này).
  useEffect(() => {
    if (
      liftedByKeyboardOrGizmoRef.current &&
      liftedByKeyboardOrGizmoRef.current.instanceId !== selectedInstanceId
    ) {
      liftedByKeyboardOrGizmoRef.current = null;
    }
  }, [selectedInstanceId]);
  useEffect(() => {
    const was = handCameraEnabledRef.current;
    handCameraEnabledRef.current = isHandCameraEnabled;
    if (isHandCameraEnabled) handCameraOffAtRef.current = null;
    else if (was) handCameraOffAtRef.current = performance.now();
  }, [isHandCameraEnabled]);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);

  // Vòng 8 (A7 phương án 1): metadata kit + thí nghiệm tải sau mount (dynamic
  // import) — bench và cảnh demo 6 vật render ngay lần sơn đầu, không chờ meta.
  const [catalogMetaReady, setCatalogMetaReady] = useState(false); const [catalogAssetsReady, setCatalogAssetsReady] = useState(false); // Vòng (b): catalog assets nạp lazy sau mount (mẫu catalogMeta Vòng 8).
  // Vòng 9 (3): lỗi tải catalogMeta — hiện banner + nút thử lại trong header
  // thí nghiệm thay vì để steps rỗng; bàn demo 6 vật vẫn dùng được.
  const [catalogMetaError, setCatalogMetaError] = useState(false); const [catalogAssetsError, setCatalogAssetsError] = useState(false); // Vòng (b): lỗi tải catalogAssets — banner + nút thử lại ở đầu trang.
  /**
   * Vòng 9 (5): phiên LTI đã xác thực (chỉ khi URL có ?lti=1 và cookie
   * session hợp lệ). Dùng để hiện badge "Đã kết nối LMS" ở TopNavBar và
   * prefill actor xAPI (tên LTI; account khi không có email — không bịa).
   * null = chưa kiểm tra / không có session (chế độ thử không xác thực).
   */
  const [ltiSession, setLtiSession] = useState<{
    authenticated: boolean;
    user: { name: string; roles: string[] } | null;
    courseId: string | null;
    hasGradePassback: boolean;
    sub: string | null;
    email: string | null;
    platformIssuer: string | null;
    expiresAt?: string | null;
  } | null>(null);
  const handleRetryCatalogMeta = useCallback(() => {
    resetCatalogMetaForRetry(); setCatalogMetaError(false);
    loadCatalogMeta().then(() => setCatalogMetaReady(true)).catch(() => setCatalogMetaError(true));
  }, []);
  // Vòng (b): thử lại nạp catalogAssets sau lỗi tải (xóa cache promise rồi nạp lại).
  const handleRetryCatalogAssets = useCallback(() => {
    resetCatalogAssetsForRetry(); setCatalogAssetsError(false);
    loadCatalogAssets().then(() => setCatalogAssetsReady(true)).catch(() => setCatalogAssetsError(true));
  }, []);
  useEffect(() => {
    let alive = true;
    loadCatalogMeta()
      .then(() => { if (alive) setCatalogMetaReady(true); })
      .catch(() => { if (alive) setCatalogMetaError(true); });
    // Vòng (b): nạp catalogAssets sau mount cùng nhịp catalogMeta; scene demo vẫn render đồng bộ.
    loadCatalogAssets()
      .then(() => { if (alive) setCatalogAssetsReady(true); })
      .catch(() => { if (alive) setCatalogAssetsError(true); });
    return () => { alive = false; };
  }, []);

  // Vòng 9 (5) + Vòng 10 (4): launch LTI redirect về /?lti=1 — kiểm tra cookie
  // session (GET /api/lti/session). Chỉ khi authenticated mới set state (badge
  // LMS + prefill actor xAPI); session lỗi/hết hạn thì giữ null = chế độ thử
  // không xác thực, panel LTI vẫn ghi rõ "(chưa xác thực)".
  // Vòng 10 (4): sau launch thành công, ghi cờ localStorage
  // ol3d_lti_session_v1 {v, expiresAt} — CHỈ chứa thời hạn, KHÔNG chứa
  // tên/sub/email/PII. Khi tải lại trang (không có ?lti=1) mà cờ còn hạn
  // (trừ 60 s đệm) thì tự GET lại session để hiện badge; cờ hết hạn thì xóa,
  // không fetch; không có cờ thì không fetch. Mọi quyết định xác thực/chấm
  // điểm vẫn dựa vào cookie HttpOnly verify ở server — cờ chỉ là gợi ý UI.
  // Actor xAPI chỉ prefill từ response của /api/lti/session (đã verify
  // server), không bao giờ từ cờ. Dynamic import xapiEmitter để không kéo
  // nó vào chunk chính (Vòng 7 A). Logic thuần nằm ở
  // src/packaging/ltiSessionRestore.ts (test được).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const isLaunch = params.get('lti') === '1';
    const storage = window.localStorage;
    const flag = readLtiSessionFlag(storage);
    const action = decideLtiSessionAction(isLaunch, flag, Date.now());
    if (action === 'none') {
      // Cờ hết hạn/không hợp lệ thì xóa, không fetch; không có cờ thì thôi.
      if (flag) clearLtiSessionFlag(storage);
      return;
    }
    const isRestore = action === 'restore';
    let retryTimer: number | undefined;
    const checker = createLtiSessionChecker({
      fetchSession: () =>
        fetch('/api/lti/session', { credentials: 'same-origin' }).then((res) =>
          res.ok ? (res.json() as Promise<LtiSessionLike | null>) : null,
        ),
      onAuthenticated: (session) => {
        setLtiSession(session);
        writeLtiSessionFlag(
          storage,
          typeof session.expiresAt === 'string' ? session.expiresAt : null,
        );
        // Khôi phục sau tải lại: KHÔNG prefill lại actor (đã prefill ở lần
        // launch đầu và đã lưu ol3d_xapi_actor_v1).
        if (isRestore) return;
        void (async () => {
          try {
            const { prefillActorFromLti } = await import('./packaging/xapiEmitter');
            prefillActorFromLti({
              name: session.user?.name ?? null,
              sub: session.sub ?? null,
              email: session.email ?? null,
              platformIssuer: session.platformIssuer ?? null,
            });
          } catch {
            // Prefill actor thất bại không chặn phiên LTI — panel xAPI vẫn
            // cho nhập actor tay như trước.
          }
          notify(
            session.user?.name
              ? `Đã kết nối LMS — chào ${session.user.name}`
              : 'Đã kết nối LMS',
            'success',
          );
        })();
      },
      onExpired: () => {
        // 401/hết hạn (cả nhánh launch lẫn nhánh khôi phục đều báo giống
        // nhau): xóa cờ, ẩn badge, báo mở lại bài từ LMS.
        clearLtiSessionFlag(storage);
        setLtiSession(null);
        notify(translate(lang, 'lti.sessionExpired'), 'error');
      },
      scheduleRetry: (fn, ms) => {
        retryTimer = window.setTimeout(fn, ms);
      },
    });
    checker.run();
    return () => {
      checker.stop();
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, []);

  // 3. 3D Viewport Tool & Layer State
  const [toolMode, setToolMode] = useState<TransformToolMode>('translate');
  const [viewMode, setViewMode] = useState<ViewportDisplayMode>('lab-scene');
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [showAxes, setShowAxes] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showDimensions, setShowDimensions] = useState<boolean>(false);
  const [showDetailedGuides, setShowDetailedGuides] = useState<boolean>(false);
  const [isExplorerCollapsed, setIsExplorerCollapsed] = useState<boolean>(true);
  const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState<boolean>(true);
  const [isViewportFullscreen, setIsViewportFullscreen] =
    useState<boolean>(false);

  // Mặc định màn hình khu vực mô phỏng khi mới mở như ảnh chụp:
  // Thu gọn cả Thư viện bên trái và Inspector bên phải để mở trọn vẹn 100% không gian bàn thực hành 3D
  useEffect(() => {
    const getBand = (w: number): 'phone' | 'narrow' | 'wide' => {
      if (w < 768) return 'phone';
      if (w < 1200) return 'narrow';
      return 'wide';
    };

    let lastBand = getBand(window.innerWidth);

    const applyResponsivePanels = (_band: 'phone' | 'narrow' | 'wide') => {
      // Mặc định khởi động: Giữ khu vực mô phỏng toàn bàn thoáng đãng, người dùng có thể nhấp mở thanh bên bất cứ lúc nào
      setIsStudentGuideOpen(false);
      setIsRightPanelCollapsed(true);
      setIsExplorerCollapsed(true);
    };

    // Đảm bảo áp dụng ngay lần đầu mount
    applyResponsivePanels(lastBand);

    const handleResize = () => {
      const nextBand = getBand(window.innerWidth);
      if (nextBand !== lastBand) {
        lastBand = nextBand;
        applyResponsivePanels(nextBand);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Broadcast resize event whenever sidebars or fullscreen toggle so 3D viewport smoothly updates projection
  useEffect(() => {
    window.dispatchEvent(new Event('resize'));
  }, [isExplorerCollapsed, isRightPanelCollapsed, isViewportFullscreen]);

  const handleToggleLibrarySidebar = useCallback(() => {
    setIsExplorerCollapsed((prev) => {
      const nextCollapsed = !prev;
      if (
        !nextCollapsed &&
        typeof window !== 'undefined' &&
        window.innerWidth < 768
      ) {
        setIsStudentGuideOpen(false);
      }
      return nextCollapsed;
    });
  }, []);

  const handleToggleStudentGuide = useCallback(() => {
    setIsStudentGuideOpen((prev) => {
      const nextOpen = !prev;
      if (
        nextOpen &&
        typeof window !== 'undefined' &&
        window.innerWidth < 768
      ) {
        setIsExplorerCollapsed(true);
      }
      return nextOpen;
    });
  }, []);

  // 4. Toast Feedback & Activity Logs State
  // Vòng 19 (2): toast thành hàng đợi — tối đa 2 cái cùng lúc, cái mới đẩy
  // cái cũ xuống; toast render trong hàng đợi Z2 của viewport (không còn
  // đè panel camera ở góc dưới-phải).
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [recentLogs, setRecentLogs] = useState<
    Array<{ id: string; text: string; time: string }>
  >([
    {
      id: 'log-init',
      text: 'Khởi tạo bàn gỗ thí nghiệm: Đo khối lượng riêng của vật rắn (5 thiết bị chuẩn).',
      time: 'Phiên hiện tại',
    },
  ]);

  const notify = useCallback(
    (message: string, tone: ToastNotification['tone'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      // 13/12/2026 (lệnh user): ẩn thanh toast thành công/thông tin (vd
      // "Đã lấy ... xuống mặt bàn") — chỉ cảnh báo/lỗi (guard fail, lỗi
      // camera/máy yếu) mới hiện trên màn hình; success/info vẫn ghi vào
      // nhật ký hoạt động bên dưới. Vòng 19 (2): tối đa 2 toast hiện cùng lúc.
      if (tone === 'warning' || tone === 'error') {
        setToasts((prev) => [{ id, message, tone }, ...prev].slice(0, MAX_VISIBLE_TOASTS));
      }
      setRecentLogs((prev) => [
        {
          id,
          text: message,
          time: new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        },
        ...prev.slice(0, 19),
      ]);
    },
    [],
  );

  /**
   * Vòng 10 (4): ngắt kết nối LMS — xóa cờ localStorage + ẩn badge.
   * Đặt sau notify (dùng notify trong deps). Cookie HttpOnly không xóa
   * được từ JS nên chỉ xóa cờ; cookie tự hết hạn sau 4 giờ, server vẫn
   * từ chối khi hết hạn. Cờ chỉ chứa thời hạn, KHÔNG chứa PII.
   */
  const handleDisconnectLti = useCallback(() => {
    clearLtiSessionFlag(window.localStorage);
    setLtiSession(null);
    notify(translate(lang, 'lti.disconnected'), 'info');
  }, [notify, lang]);

  // Vòng 19 (2): tự động đóng thông báo theo mức độ — thông tin/thành công/
  // cảnh báo 4 s, lỗi 8 s. Mỗi toast có hẹn giờ riêng (xóa theo id).
  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((toastItem) =>
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((x) => x.id !== toastItem.id));
      }, toastTtlMs(toastItem.tone)),
    );
    return () => timers.forEach((timerId) => window.clearTimeout(timerId));
  }, [toasts]);

  // Lắng nghe sự kiện Tua ngược thời gian ChronoCausal (Improvement #7)
  useEffect(() => {
    const handleChronoRewind = (e: Event) => {
      const customEvt = e as CustomEvent<{ seconds?: number; snapshot?: any }>;
      const secs = customEvt.detail?.seconds ?? 5;
      notify(`Đã tua ngược ${secs} giây mô phỏng (ChronoCausal Rewind).`, 'success');
    };
    window.addEventListener('openlab:chrono-rewind', handleChronoRewind);
    return () => window.removeEventListener('openlab:chrono-rewind', handleChronoRewind);
  }, [notify]);

  // GĐ4 (thắng 7): camera tay bật → tự thu gọn modal mạng nơ-ron thành pill
  // (tiền lệ Vòng 19: một cột chỉ một panel mở rộng); tắt camera không tự
  // mở lại (người dùng mở lại khi cần). Chỉ thu khi modal đang mở — nếu
  // modal đang đóng mà đặt minimized=true thì lần mở sau sẽ hiện pill thay
  // vì modal, nên đọc trạng thái mở qua ref (tránh stale closure).
  const showNeuralModalRef = useRef(false);
  useEffect(() => {
    showNeuralModalRef.current = showNeuralNetworkModal;
  }, [showNeuralNetworkModal]);

  // GĐ4: nhận toast từ panel tay ('openlab:toast' — nấc degrade cuối "máy
  // yếu") và trạng thái camera tay; đẩy toast vào hàng đợi Z2 như mọi
  // notify() khác (tối đa 2, tự tắt 4 s/8 s).
  useEffect(() => {
    const handleHandCameraState = (e: Event) => {
      const d = (e as CustomEvent<{ on?: boolean }>).detail;
      if (d?.on === true && showNeuralModalRef.current) {
        setNeuralModalMinimized(true);
      }
    };
    const handleHandToast = (e: Event) => {
      const d = (e as CustomEvent<{ message?: string; tone?: ToastNotification['tone'] }>).detail;
      if (typeof d?.message === 'string' && d.message !== '') {
        notify(d.message, d.tone ?? 'info');
      }
    };
    window.addEventListener('openlab:hand-camera-state', handleHandCameraState);
    window.addEventListener('openlab:toast', handleHandToast);
    return () => {
      window.removeEventListener('openlab:hand-camera-state', handleHandCameraState);
      window.removeEventListener('openlab:toast', handleHandToast);
    };
  }, [notify]);

  // Lắng nghe các sự kiện Mạng nơ-ron nhận thức 3 tầng (Lăng kính Vi mô)
  useEffect(() => {
    const handleOpenLens = () => setShowMicroMacroModal(true);
    window.addEventListener('openlab:open-micro-macro-lens', handleOpenLens);

    return () => {
      window.removeEventListener('openlab:open-micro-macro-lens', handleOpenLens);
    };
  }, []);

  // Phím tắt toàn cục: Alt + N (Trợ lý Nơ-ron), Ctrl + S (Lưu dự án), Ctrl + O (Mở dự án)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.altKey && (e.key === 'n' || e.key === 'N')) ||
        (e.ctrlKey && e.shiftKey && (e.key === 'n' || e.key === 'N'))
      ) {
        e.preventDefault();
        const next = neuralConnectionEngine.toggleGuideEnabled();
        setIsNeuralGuideEnabled(next);
        notify(
          next
            ? '🧠 Trợ lý Nơ-ron: ĐÃ BẬT (Hiện tia liên kết 3D & hướng dẫn thao tác)'
            : '🧠 Trợ lý Nơ-ron: ĐÃ TẮT (Chế độ tự do / Đánh giá thi)',
          next ? 'success' : 'info',
        );
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        setShowSaveProjectModal(true);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'o' || e.key === 'O')) {
        e.preventDefault();
        setShowOpenProjectModal(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [notify]);

  const handleLoadSavedProject = useCallback((proj: SavedProject) => {
    // Vòng 13 (1a): save cũ không có circuitWires → mặc định [] (không
    // crash, không tự sinh dây); dây là một phần bài làm nên phải lưu cùng scene.
    const loadedScene: LabScene = {
      ...proj.scene,
      // Iron Man Ngày 3: save cũ còn khóa van isStopcockOpen →
      // migrate sang khóa chuẩn isValveOpen (một nguồn sự thật).
      instances: proj.scene.instances.map((inst) => ({
        ...inst,
        instanceState: migrateValveState(
          inst.instanceState as Record<string, unknown>,
        ) as typeof inst.instanceState,
      })),
      circuitWires: Array.isArray(proj.scene.circuitWires)
        ? proj.scene.circuitWires
        : [],
    };
    circuitWiresRef.current = loadedScene.circuitWires ?? [];
    setScene(loadedScene);
    setSelectedInstanceId(null);
    if (proj.measurements) {
      if (proj.measurements.measuredMassG !== undefined) setMeasuredMassG(proj.measurements.measuredMassG);
      if (proj.measurements.initialVolumeCm3 !== undefined) setInitialVolumeCm3(proj.measurements.initialVolumeCm3);
      if (proj.measurements.finalVolumeCm3 !== undefined) setFinalVolumeCm3(proj.measurements.finalVolumeCm3);
      if (proj.measurements.studentGuidedStep !== undefined) setStudentGuidedStep(proj.measurements.studentGuidedStep as any);
    }
    notify(`Đã khôi phục bài thực hành: "${proj.name}" (${proj.deviceCount} dụng cụ)`, 'success');
  }, [notify]);

  // Toggle Fullscreen for 3D Experiment Viewport (combines workspace expansion + browser fullscreen if permitted)
  const handleToggleViewportFullscreen = useCallback(() => {
    setIsViewportFullscreen((prev) => {
      const next = !prev;
      if (next) {
        setIsStudentGuideOpen(false);
        try {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(() => {});
          }
        } catch {
          // Ignore iframe fullscreen restrictions
        }
      } else {
        try {
          if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
        } catch {
          // Ignore
        }
      }
      return next;
    });
  }, []);

  // Repository queries (refreshes automatically when new .html modules are registered)
  const allAssets = useMemo(
    () => equipmentRepository.list(),
    [moduleRegistryRevision, catalogAssetsReady],
  );
  const assetsMap = useMemo(() => {
    const map = new Map<string, AssetDefinition>();
    allAssets.forEach((a) => map.set(a.assetId, a));
    return map;
  }, [allAssets]);

  const liveWaterTempC = useMemo(() => {
    const bkr = scene.instances.find(
      (i) => i.visible && assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'beaker-250',
    );
    const thm = scene.instances.find(
      (i) => i.visible && assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'thermometer',
    );
    return thm?.instanceState.temperatureC ?? bkr?.instanceState.temperatureC ?? 25.0;
  }, [scene.instances, assetsMap]);

  const isLiveFlameLit = useMemo(() => {
    const burner = scene.instances.find(
      (i) =>
        i.visible &&
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'alcohol-burner',
    );
    return Boolean(burner?.instanceState.isFlameLit || burner?.instanceState.isHeating);
  }, [scene.instances, assetsMap]);

  const liveOpticsParams = useMemo(() => {
    const lens = scene.instances.find(
      (i) => i.visible && assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'optical-lens',
    );
    return {
      dCm: lens?.instanceState.objectDistanceDCm ?? 20.0,
      dPrimeCm: lens?.instanceState.projectedImageDPrimeCm ?? 20.0,
      fCm: lens?.instanceState.focalLengthCm ?? 10.0,
    };
  }, [scene.instances, assetsMap]);

  const liveArchimedesParams = useMemo(() => {
    const dyn = scene.instances.find(
      (i) => i.visible && assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'spring-dynamometer',
    );
    const ovf = scene.instances.find(
      (i) => i.visible && assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'overflow-can',
    );
    const hooked = dyn
      ? scene.instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachedToInstanceId === dyn.instanceId &&
            i.instanceState.attachmentSlot === 'dynamometer-hook',
        )
      : undefined;
    const submerged = scene.instances.find(
      (i) =>
        i.visible &&
        assetsMap.get(i.assetId)?.kind === 'specimen' &&
        i.instanceState.attachmentSlot === 'inside-vessel',
    );
    // P0-4 (audit 12/12/2026): KHÔNG bịa số đo theo bước hướng dẫn.
    // Trước đây chưa móc/chưa nhúng mà bước ≥2/3 là tự sinh 0,65 N /
    // 0,41 N / 24,5 ml, vật thiếu khối lượng bị gán 66,25 g. Nay:
    // P chỉ tính từ referenceMass THẬT của chính vật đang móc hoặc
    // đang nhúng (một vật một attachmentSlot: đang nhúng thì không
    // còn móc — P = m·g cùng cơ sở reconcile springExtensionN, khớp
    // cách guard WF-09 tính P2); thiếu khối lượng thật → null
    // (panel hiện "Chưa đo"). V chỉ là nước tràn hứng được thật
    // (overflowingVolumeMl > 0); nhúng mà bình chưa tràn → chưa đo,
    // không gán 24,5 ml. F = P − ρgV chỉ khi vật đang nhúng và đã
    // có cả P lẫn V đo được của cùng vật đó.
    const measuredSpecimen = hooked ?? submerged;
    const specimenMassG =
      assetsMap.get(measuredSpecimen?.assetId ?? '')?.scientificProperties
        .referenceMass?.value;
    const forceAir =
      measuredSpecimen &&
      typeof specimenMassG === 'number' &&
      Number.isFinite(specimenMassG) &&
      specimenMassG > 0
        ? Number((specimenMassG * (getGravityMps2() / 1000)).toFixed(2))
        : null;
    const spilledMl = ovf?.instanceState.overflowingVolumeMl;
    const displacedMl =
      typeof spilledMl === 'number' && Number.isFinite(spilledMl) && spilledMl > 0
        ? spilledMl
        : null;
    const forceSub =
      !hooked && submerged && forceAir !== null && displacedMl !== null
        ? Number(
            Math.max(0, forceAir - displacedMl * (getGravityMps2() / 1000)).toFixed(2),
          )
        : null;
    return {
      measuredForceAirN: forceAir,
      measuredForceSubN: forceSub,
      displacedVolumeMl: displacedMl,
    };
  }, [scene.instances, assetsMap]);

  // Đồng bộ metadata ảnh thực tế của toàn bộ thiết bị vào EquipmentImagePreviewController (Mục 5.1)
  useEffect(() => {
    equipmentImagePreviewController.syncLibraryEntries(allAssets, (asset) => {
      const mod = htmlEquipmentModuleRegistry.getModule(asset.assetId);
      const uploadedDataUrl = htmlEquipmentModuleRegistry.getUploadedRealPhoto(
        asset.assetId,
      );
      const customCaption = htmlEquipmentModuleRegistry.getCustomPhotoCaption(
        asset.assetId,
      );
      return {
        uploadedDataUrl,
        rawRealPhotoMeta: mod?.realPhotoMeta
          ? {
              ...mod.realPhotoMeta,
              caption: customCaption || mod.realPhotoMeta.caption,
            }
          : customCaption
            ? { caption: customCaption }
            : undefined,
        fallbackSvgMarkup: mod?.realPhotoMarkup,
      };
    });
  }, [allAssets, moduleRegistryRevision]);

  const filteredAssets = useMemo(
    () =>
      equipmentRepository.list({
        search: searchQuery,
        subject: selectedSubject,
        category: selectedCategory,
        verificationStatus: selectedVerification,
        format: selectedFormat,
      }),
    [
      searchQuery,
      selectedSubject,
      selectedCategory,
      selectedVerification,
      selectedFormat,
      moduleRegistryRevision, catalogAssetsReady,
    ],
  );

  const categories = useMemo(() => equipmentRepository.listCategories(), []);
  const kits = useMemo(
    () => (catalogMetaReady ? kitRepository.list() : []),
    [catalogMetaReady],
  );
  const environments = useMemo(() => environmentRepository.list(), [catalogAssetsReady]);
  const experiments = useMemo(
    () => (catalogMetaReady ? experimentRepository.list() : []),
    [catalogMetaReady],
  );

  const activeEnvironment = useMemo(
    () => environmentRepository.getById(scene.environmentId) ?? environments[0],
    [scene.environmentId, environments],
  );

  const activeExperiment = useMemo(
    () =>
      experimentRepository.getById(scene.experimentId) ??
      experiments[0] ??
      FALLBACK_EXPERIMENT,
    [scene.experimentId, experiments],
  );

  const selectedInstance = useMemo(
    () =>
      scene.instances.find((i) => i.instanceId === selectedInstanceId) ?? null,
    [scene.instances, selectedInstanceId],
  );

  const activeInspectedAsset = useMemo(() => {
    if (selectedInstance) {
      return assetsMap.get(selectedInstance.assetId) ?? null;
    }
    if (selectedCatalogAssetId) {
      return assetsMap.get(selectedCatalogAssetId) ?? null;
    }
    return allAssets[0] ?? null;
  }, [selectedInstance, selectedCatalogAssetId, assetsMap, allAssets]);

  const presentAssetIdsSet = useMemo(
    () =>
      new Set(
        scene.instances
          .filter((i) => i.visible && i.instanceState.attachmentSlot !== 'shelf')
          .map((i) => i.assetId),
      ),
    [scene.instances],
  );

  const requiredExperimentAssetIdsSet = useMemo(
    () =>
      new Set(activeExperiment.steps.flatMap((s) => s.requiredAssetIds)),
    [activeExperiment],
  );

  // Synchronized Selection Handlers
  const handleSelectCatalogAsset = useCallback(
    (assetId: string) => {
      setSelectedCatalogAssetId(assetId);
      const matchingInst = scene.instances.find((i) => i.assetId === assetId);
      if (matchingInst) {
        setSelectedInstanceId(matchingInst.instanceId);
      } else {
        setSelectedInstanceId(null);
      }
    },
    [scene.instances],
  );

  const handleSelectSceneInstance = useCallback(
    (instanceId: string | null) => {
      setSelectedInstanceId(instanceId);
      equipmentImagePreviewController.hide('viewport-click');
      if (instanceId) {
        const inst = scene.instances.find((i) => i.instanceId === instanceId);
        if (inst) {
          setSelectedCatalogAssetId(inst.assetId);
        }
      }
    },
    [scene.instances],
  );

  // Add Single Asset to 3D Scene
  const handleAddAssetToScene = useCallback(
    (
      assetId: string,
      customPosM?: [number, number, number],
      directAssetOverride?: AssetDefinition,
      options?: { silent?: boolean },
    ) => {
      const asset =
        directAssetOverride ??
        assetsMap.get(assetId) ??
        htmlEquipmentModuleRegistry.getModule(assetId)?.asset;
      if (!asset) return;

      setScene((prev) => {
        const idx = prev.instances.length;
        const angle = (idx * 1.15) % (Math.PI * 2);
        const radius = 0.16 + (idx % 4) * 0.09;
        const rawPosX = customPosM
          ? customPosM[0]
          : Number((Math.cos(angle) * radius).toFixed(3));
        const rawPosZ = customPosM
          ? customPosM[2]
          : Number((Math.sin(angle) * radius * 0.65).toFixed(3));
        // Vòng 9 (1): kẹp theo MÉP bbox asset mới thêm (chưa xoay).
        const [posX, posZ] = clampToBench({
          positionM: [rawPosX, 0, rawPosZ],
          bboxM: asset.geometry.boundingBoxM,
        });

        // Nếu thiết bị này đang nằm trên Khu trưng bày ('shelf'), lấy trực tiếp từ Khu trưng bày xuống mặt bàn!
        const storedOnShelf = prev.instances.find(
          (i) =>
            i.visible &&
            i.assetId === asset.assetId &&
            i.instanceState.attachmentSlot === 'shelf',
        );
        if (storedOnShelf) {
          setSelectedInstanceId(storedOnShelf.instanceId);
          setSelectedCatalogAssetId(asset.assetId);
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            updatedAt: new Date().toISOString(),
            instances: prev.instances.map((item) =>
              item.instanceId === storedOnShelf.instanceId
                ? {
                    ...item,
                    transform: {
                      ...item.transform,
                      positionM: [posX, 0, posZ],
                      displayScale: [1, 1, 1],
                    },
                    instanceState: {
                      ...item.instanceState,
                      attachedToInstanceId: null,
                      attachmentSlot: 'bench',
                    },
                  }
                : item,
            ),
          };
        }

        const existingCount = prev.instances.filter(
          (i) => i.assetId === asset.assetId,
        ).length;

        const defaultCap = asset.scientificProperties.capacity
          ? asset.scientificProperties.capacity.value * 0.5
          : undefined;

        const newInstance: SceneInstance = {
          instanceId: `inst-${asset.slug.slice(0, 10)}-${Date.now()
            .toString(36)
            .slice(-4)}-${existingCount}-${Math.random().toString(36).slice(2, 6)}`,
          assetId: asset.assetId,
          assetVersion: asset.assetVersion || '1.0.0',
          customLabel:
            existingCount === 0
              ? asset.name.vi
              : `${asset.name.vi} (#${existingCount + 1})`,
          parentZone: 'bench-main',
          transform: {
            positionM: [posX, 0, posZ],
            rotationRad: [0, 0, 0],
            displayScale: [1, 1, 1],
          },
          visible: true,
          locked: false,
          labelVisible: true,
          instanceState: (() => {
            const customMod = htmlEquipmentModuleRegistry.getModule(
              asset.assetId,
            );
            const baseState: SceneInstance['instanceState'] = {
              liquidLevelMl: defaultCap,
              baseLiquidLevelMl: defaultCap,
              measuredMassG: 0,
              tareOffsetG: 0,
              jawOpeningMm: 25,
              isPoweredOn: false, // Mặc định tắt nguồn khi mới đưa thiết bị ra bàn (ICR-03)
              incidentAngleDeg: 0,
              galvanometerDeflection: 0.0, // Nam châm đứng yên, từ thông không biến thiên -> I = 0 (P05)
              multimeterMode: 'V',
              multimeterValue: 0.0, // Que đo hở mạch hiển thị 0.00 V (P07)
              magnification: 4,
              isHeating: false, // Không tự động đun nóng khi chưa có lửa (P06)
              temperatureC: 25.0, // Nhiệt độ phòng tiêu chuẩn
            };
            // C-18/C-19 (Vòng 4): giá trị khởi tạo riêng theo asset (không phụ thuộc
            // module HTML có được nạp hay chưa — module có thể chưa load khi add).
            const assetInitState: SceneInstance['instanceState'] = {};
            if (asset.assetId === 'OL3D-EQP-NAC-0001') assetInitState.sampleMassG = 0;
            if (asset.assetId === 'OL3D-EQP-RES-0001') assetInitState.resistanceOhms = 10;
            if (asset.assetId === 'OL3D-EQP-RHE-0001') {
              assetInitState.rheostatOhms = 10;
              assetInitState.rheostatAdjusted = false;
            }
            if (asset.assetId === 'OL3D-EQP-SOC-0001') assetInitState.bulbResistanceOhms = 12;
            if (asset.assetId === 'OL3D-EQP-SWT-0001') assetInitState.isClosed = false; // Vòng 35: khóa K mặc định MỞ khi đặt lên bàn (an toàn để cắm nối)
            if (asset.assetId === 'OL3D-EQP-AMP-0001') assetInitState.multimeterMode = 'DCA';
            // Đợt 1 điện 27/12: analog mặc định thang lớn (an toàn kim),
            // bộ pin mặc định 4 pin.
            if (asset.assetId === 'OL3D-EQP-AMA-0001') {
              assetInitState.analogRangeMax = 3;
              assetInitState.analogReadingValue = 0;
              assetInitState.analogNeedleFraction = 0;
              assetInitState.analogOverrange = false;
            }
            if (asset.assetId === 'OL3D-EQP-VMA-0001') {
              assetInitState.analogRangeMax = 15;
              assetInitState.analogReadingValue = 0;
              assetInitState.analogNeedleFraction = 0;
              assetInitState.analogOverrange = false;
            }
            if (asset.assetId === 'OL3D-EQP-BAT-0001') assetInitState.batteryCellCount = 4;
            if (asset.assetId === 'OL3D-EQP-VOL-0001') assetInitState.multimeterMode = 'DCV';
            if (customMod) {
              const ctrl = customMod.moduleControls;
              return {
                ...baseState,
                ...assetInitState,
                [ctrl.stateKey]: ctrl.defaultValue,
              };
            }
            return { ...baseState, ...assetInitState };
          })(),
        };

        setSelectedInstanceId(newInstance.instanceId);
        setSelectedCatalogAssetId(asset.assetId);

        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: [...prev.instances, newInstance],
        };
      });

      setViewMode('lab-scene');
      labSoundEngine.play(
        asset.materialCategory === 'borosilicate-glass' ? 'glass-clink' : 'wood-place',
        { intensity: 0.9 },
      );
      if (!options?.silent) notify(`Đã đặt "${asset.name.vi}" vào bàn gỗ thí nghiệm.`, 'success');
    },
    [assetsMap, notify],
  );

  // Batch Add Multiple Selected Assets
  const handleBatchAddAssetsToScene = useCallback(
    (assetIds: string[]) => {
      if (assetIds.length === 0) return;
      assetIds.forEach((id, i) => {
        const offsetX = Number((-0.35 + (i % 5) * 0.17).toFixed(3));
        const offsetZ = Number((0.12 + Math.floor(i / 5) * 0.12).toFixed(3));
        handleAddAssetToScene(id, [offsetX, 0, offsetZ]);
      });
      notify(`Đã thêm ${assetIds.length} thiết bị vào bàn thí nghiệm.`, 'success');
    },
    [handleAddAssetToScene, notify],
  );


  // Đợt 2 KHTN 9 (user chốt 27/12 21:23): chọn bài là bàn có sẵn đúng
  // thiết bị của bài, bố trí sẵn vị trí, học sinh chỉ kéo thả/thao tác.
  // Thay toàn bộ thiết bị trên bàn (modal đã xác nhận nếu bàn đang có
  // đồ), giữ nguyên khu trưng bày, xóa dây nối của bộ cũ. Thiết bị
  // trên kệ được lấy xuống đúng vị trí bố trí qua handleAddAssetToScene.
  const handleLoadLessonBench = useCallback(
    (spec: LessonSpec) => {
      const missing = spec.benchLayout.filter(
        (item) => !assetsMap.has(item.assetId)
          && !htmlEquipmentModuleRegistry.getModule(item.assetId),
      );
      if (missing.length > 0) {
        notify('Danh mục thiết bị chưa nạp xong — chờ một chút rồi chọn lại bài.', 'info');
        return;
      }
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        updatedAt: new Date().toISOString(),
        instances: prev.instances.filter(
          (inst) => inst.instanceState.attachmentSlot === 'shelf',
        ),
        circuitWires: [],
      }));
      setSelectedInstanceId(null);
      spec.benchLayout.forEach((item) => {
        handleAddAssetToScene(
          item.assetId,
          [item.positionM[0], 0, item.positionM[1]],
          undefined,
          { silent: true },
        );
      });
      // Gắn thiết bị vào slot bố trí sẵn (cổng quang vào khấc máng):
      // resolve theo assetId trên bàn sau khi đã đặt đủ bộ.
      const attaches = spec.benchLayout.filter((item) => item.attach);
      if (attaches.length > 0) {
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((inst) => {
            const item = attaches.find(
              (a) => a.assetId === inst.assetId
                && inst.instanceState.attachmentSlot !== 'shelf',
            );
            if (!item?.attach) return inst;
            const target = prev.instances.find(
              (t) => t.assetId === item.attach!.toAssetId
                && t.instanceState.attachmentSlot !== 'shelf',
            );
            if (!target) return inst;
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [
                  target.transform.positionM[0]
                    + (item.positionM[0]
                      - (spec.benchLayout.find(
                        (b) => b.assetId === item.attach!.toAssetId,
                      )?.positionM[0] ?? item.positionM[0])),
                  inst.transform.positionM[1],
                  target.transform.positionM[2],
                ],
              },
              instanceState: {
                ...inst.instanceState,
                attachedToInstanceId: target.instanceId,
                attachmentSlot: item.attach.slot as typeof inst.instanceState.attachmentSlot,
              },
            };
          }),
        }));
      }
      window.dispatchEvent(
        new CustomEvent('openlab:start-workflow', {
          detail: { workflowId: spec.workflowRef },
        }),
      );
      setActiveLessonWorkflowId(spec.workflowRef);
      setShowLessonPicker(false);
      // Đợt 4: bài Sinh mở mô hình thẻ kéo thả ngay, bộ dụng cụ đã
      // bố trí sẵn trên bàn ở trên.
      if (GENETICS_LESSON_IDS.has(spec.lessonId)) {
        setGeneticsLessonId(spec.lessonId);
      }
      // Đợt 5: bài Hóa mở bàn thí nghiệm thẻ kéo thả ngay.
      if (CHEMISTRY_LESSON_IDS.has(spec.lessonId)) {
        setChemistryLessonId(spec.lessonId);
      }
      // Đợt 8: bài mô hình/thẻ mở ngay, dụng cụ đã bố trí sẵn.
      if (CONCEPT_LESSON_IDS.has(spec.lessonId)) {
        setConceptLessonId(spec.lessonId);
      }
      // Bài 15/17/51: modal AC/tái tạo/timeline nạp lười, thiết bị đã bố trí sẵn.
      if (AC_RENEWABLE_TIMELINE_LESSON_IDS.has(spec.lessonId)) {
        setAcRenewableTimelineLessonId(spec.lessonId);
      }
    },
    [assetsMap, handleAddAssetToScene, notify],
  );

  // Place all missing required equipment for the active experiment
  const handlePlaceAllRequiredForExperiment = useCallback(() => {
    const reqIds = Array.from(
      new Set(activeExperiment.steps.flatMap((s) => s.requiredAssetIds)),
    );
    const missing = reqIds.filter((id) => !presentAssetIdsSet.has(id));
    if (missing.length === 0) {
      notify('Bàn thí nghiệm đã có đầy đủ dụng cụ cho bài học này.', 'info');
      return;
    }
    missing.forEach((id, idx) => {
      const offsetX = Number((-0.32 + (idx % 4) * 0.22).toFixed(3));
      const offsetZ = Number((0.08 + Math.floor(idx / 4) * 0.14).toFixed(3));
      handleAddAssetToScene(id, [offsetX, 0, offsetZ]);
    });
    notify(`Đã đặt bổ sung ${missing.length} dụng cụ còn thiếu lên bàn.`, 'success');
  }, [activeExperiment, presentAssetIdsSet, handleAddAssetToScene, notify]);

  // Helper: Pre-populate suggested equipment onto Khu trưng bày 2 tầng ('shelf') for a topic, kit, or experiment
  const populateShelfWithSuggestedAssets = useCallback(
    (
      suggestedAssetIds: string[],
      topicLabelVi: string,
      clearActiveBench = false,
    ) => { let shelfDropped = 0;
      setScene((prev) => {
        const keptBenchInstances = clearActiveBench
          ? []
          : prev.instances.filter(
              (inst) =>
                inst.visible && inst.instanceState.attachmentSlot !== 'shelf',
            );
        const benchAssetIds = new Set(keptBenchInstances.map((i) => i.assetId));
        const uniqueShelfIds = Array.from(new Set(suggestedAssetIds)).filter(
          (id) => !benchAssetIds.has(id) && assetsMap.has(id),
        );

        const shelfAssignments = assignPopulatedShelfSlots(prev.instances, uniqueShelfIds);
        shelfDropped = uniqueShelfIds.length - shelfAssignments.size;

        const shelfInstances: SceneInstance[] = uniqueShelfIds.map(
          (assetId, idx): SceneInstance | null => {
            const asset = assetsMap.get(assetId)!;
            const arch = asset.geometry.proceduralArchetype;
            const defaultCap =
              arch === 'overflow-can'
                ? 210
                : arch === 'water-dispenser'
                  ? 850
                  : asset.scientificProperties.capacity
                    ? asset.scientificProperties.capacity.value * 0.5
                    : undefined;
            const assignment = shelfAssignments.get(assetId);
            if (!assignment) return null;
            const bboxH = asset.geometry.boundingBoxM.height ?? 0.14;
            const symbolicScale = Number(
              Math.min(0.52, Math.max(0.28, 0.125 / Math.max(0.05, bboxH))).toFixed(3),
            );

            return {
              instanceId: `inst-shelf-${idx + 1}-${Date.now().toString(36).slice(-3)}`,
              assetId: asset.assetId,
              assetVersion: asset.assetVersion,
              customLabel: asset.name.vi,
              parentZone: 'bench-main',
              transform: {
                positionM: [assignment.slotX, assignment.tier === 2 ? SHELF_TIER2_Y_M : SHELF_Y_M, -0.45],
                rotationRad: [0, 0, 0],
                displayScale: [symbolicScale, symbolicScale, symbolicScale],
              },
              visible: true,
              locked: false,
              labelVisible: true,
              instanceState: {
                attachmentSlot: 'shelf',
                shelfSlotX: assignment.slotX, shelfTier: assignment.tier,
                liquidLevelMl: defaultCap,
                baseLiquidLevelMl: defaultCap,
                measuredMassG: 0,
                tareOffsetG: 0,
                jawOpeningMm: 25,
                isPoweredOn: false,
                incidentAngleDeg: 0,
                galvanometerDeflection: 0.0,
                multimeterMode: 'V',
                multimeterValue: 0.0,
                magnification: 4,
                isHeating: false,
                temperatureC: 25.0,
                lensProfileId: 'conv_10',
                focalLengthCm: 10,
                beamMode: 'f-pattern',
                supplyVoltageV: 12.0,
                objectDistanceDCm: 20,
                screenDistanceCm: 20,
                projectedImageDPrimeCm: 20,
                projectedImageMag: -1,
                projectedImageType: 'real',
              },
            };
          },
        ).filter((i): i is SceneInstance => i !== null);

        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: [...keptBenchInstances, ...shelfInstances],
        };
      });

      if (shelfDropped > 0) notify(translate(lang, 'layout.shelfFull'), 'info');
      notify(
        `Đã xếp bộ thiết bị gợi ý của "${topicLabelVi}" lên Kệ trưng bày — Hãy kéo từng chi tiết xuống bàn để lắp ráp hoặc bấm "⚡ Lắp bộ Thấu kính".`,
        'info',
      );
    },
    [assetsMap, notify],
  );

  // Load an Entire Equipment Kit onto Khu trưng bày (Clean Workbench)
  const handleLoadKitToScene = useCallback(
    (kit: EquipmentKit) => {
      const kitAssetIds = kit.items
        .map((item) => item.assetId)
        .filter((id) => assetsMap.has(id));
      if (kitAssetIds.length > 0) {
        const matchingExp = experiments.find(
          (e) => e.recommendedKitId === kit.kitId,
        );
        populateShelfWithSuggestedAssets(kitAssetIds, kit.name.vi, true);
        if (matchingExp) {
          setScene((prev) => ({
            ...prev,
            name: `Cảnh theo bộ: ${kit.name.vi}`,
            experimentId: matchingExp.experimentId,
          }));
        }
        setSelectedInstanceId(null);
        setViewMode('lab-scene');
        setStudentGuidedStep(1);
      }
    },
    [assetsMap, experiments, populateShelfWithSuggestedAssets],
  );

  // Vòng 29 (R10): resolver chân đế từ catalog — DÙNG CHUNG cho reconcile
  // (đường rơi lưới Vòng 25) và stepHandDrop (đường rơi tay, handSession.ts). Không viết
  // resolver thứ hai: cùng một nguồn số (mockCatalog boundingBoxM + xoay
  // theo vật qua rotatedHalfExtentM). Không có bbox → undefined → caller
  // giữ hành vi cũ (Vòng 25: rơi thẳng đứng; Vòng 29: resolveHandDropLanding
  // trả null), không đoán mò kích thước.
  const resolveCatalogFootprint = useCallback(
    (i: SceneInstance): BenchHalfExtentM | undefined => {
      const bb = assetsMap.get(i.assetId)?.geometry.boundingBoxM;
      if (!bb) return undefined;
      return rotatedHalfExtentM(
        { width: bb.width, depth: bb.depth },
        i.transform.rotationRad[1] ?? 0,
      );
    },
    [assetsMap],
  );

  // Pure solver: Reconciles cumulative multi-object mass on Electronic Balance,
  // cumulative volume displacement in Graduated Cylinder / Beaker, cumulative force on Spring Dynamometer,
  // and real-time Thin-Lens Optical Bench assembly & ray-projection state (Hình 8.12 SGK KHTN 9)
  const reconcileCumulativeLabMeasurements = useCallback(
    (rawInstances: SceneInstance[]): SceneInstance[] => {
      const computeItemTotalMassG = (item: SceneInstance): number => {
        const itemAsset = assetsMap.get(item.assetId);
        const itemArch = itemAsset?.geometry.proceduralArchetype;
        // 13/12/2026 P0-4 (audit 12/12): thiếu referenceMass thật thì
        // đóng góp 0 g (chỉ cộng phần nước/mẫu thật ở dưới) — không gán
        // 66,25 g của vật mẫu chuẩn cho mọi vật. Caller: tổng đĩa cân +
        // tổng móc lực kế (springExtensionN); vật chuẩn thật vẫn đúng số.
        const dryMass =
          itemAsset?.scientificProperties.referenceMass?.value ?? 0;
        const isVessel =
          itemArch === 'beaker-250' ||
          itemArch === 'graduated-cylinder' ||
          itemArch === 'erlenmeyer-flask' ||
          itemArch === 'porcelain-dish' ||
          itemArch === 'overflow-can';
        const waterMass = isVessel
          ? item.instanceState.baseLiquidLevelMl ??
            item.instanceState.liquidLevelMl ??
            0
          : 0;
        // C-18/C-19 (Vòng 4): muối đã xúc trong lọ NAC cộng vào khối lượng trên đĩa cân.
        // Lọ NAC đặt lên đĩa rồi TARE trừ bì lọ thì (measuredMassG − tareOffsetG) = sampleMassG.
        const sampleMass =
          item.assetId === 'OL3D-EQP-NAC-0001'
            ? item.instanceState.sampleMassG ?? 0
            : 0;
        // Also include any specimens submerged inside this vessel if the vessel itself is on the balance!
        let submergedMass = 0;
        if (isVessel) {
          for (const sub of rawInstances) {
            if (
              sub.visible &&
              sub.instanceState.attachedToInstanceId === item.instanceId &&
              sub.instanceState.attachmentSlot === 'inside-vessel'
            ) {
              const subAsset = assetsMap.get(sub.assetId);
              if (subAsset?.geometry.proceduralArchetype !== 'thermometer') {
                // P0-4: vật chìm thiếu khối lượng thật → 0, không bịa 66,25 g.
                submergedMass +=
                  subAsset?.scientificProperties.referenceMass?.value ?? 0;
              }
            }
          }
        }
        return dryMass + waterMass + submergedMass + sampleMass;
      };

      // Map balanceId -> list of attached items on pan so we can arrange them without overlap
      const panItemsByBalance = new Map<string, SceneInstance[]>();
      for (const inst of rawInstances) {
        if (
          inst.visible &&
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'balance-pan'
        ) {
          const bId = inst.instanceState.attachedToInstanceId;
          const list = panItemsByBalance.get(bId) ?? [];
          list.push(inst);
          panItemsByBalance.set(bId, list);
        }
      }

      const shelfItems = rawInstances.filter(
        (inst) => inst.visible && inst.instanceState.attachmentSlot === 'shelf',
      );
      const shelfSlotMap = assignShelfSlots(shelfItems); // V73 D-1: đóng băng slot theo claim shelfSlotX/shelfTier

      // Pre-scan active workbench Optical Bench components (Hình 8.12 SGK KHTN 9)
      const activeBenchItem = (archTarget: string) =>
        rawInstances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachmentSlot !== 'shelf' &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype === archTarget,
        );
      const optBench = activeBenchItem('optical-bench');
      const optLamp = activeBenchItem('optical-lamp');
      const optFObj = activeBenchItem('frosted-f-object');
      const optLens = activeBenchItem('optical-lens');
      const optScreen = activeBenchItem('optical-screen');
      const optPsu = activeBenchItem('optical-power-supply');
      const optBox = activeBenchItem('optical-lens-box');

      // Vòng 14 (1g): đèn OLP migrate sang model dây — isLampLit đọc từ
      // solveWiredCircuit (lampVoltageV), KHÔNG dùng solveElectricalCircuit
      // nữa. Không có PSU trên bàn thì đèn sáng theo công tắc riêng (giữ
      // nguyên hành vi cũ, Vòng 11 (b.2) dựa vào đó cho detectLampNoPower).
      const hasPsuOnBench = Boolean(optPsu);
      const isLampSwitchOn = optLamp?.instanceState.isPoweredOn !== false;

      // Vòng 14 (1b–1c): mạch nối dây tường minh — MỘT solver duy nhất
      // (solveWiredCircuit) cho cả WF-12 lẫn WF-13. Đồng hồ chưa nối dây
      // thì KHÔNG ghi số đo (đóng lỗ hổng pass-giả của Vòng 4).
      const wiredState = solveWiredCircuit(
        rawInstances,
        circuitWiresRef.current,
        assetsMap,
      );
      const isLampLit = hasPsuOnBench
        ? wiredState.lampVoltageV >= LAMP_IGNITION_THRESHOLD_VOLTAGE_V && isLampSwitchOn
        : isLampSwitchOn;

      // Vòng 66 (C2, QĐ-29): ghi trạng thái mạch thật (luật A) vào
      // instanceState để inspector/solver phụ đọc cùng một sự thật thay vì
      // tự suy từ công tắc. Độ sáng tương đối dùng cùng kẹp 0,08..1,0 như
      // CircuitSolver (voltageAtLampV / 12). Không PSU: đèn sáng theo công
      // tắc là trạng thái lỗi có chủ đích (detectLampNoPower) nên độ sáng
      // = 1 khi sáng nhưng circuitIsClosed vẫn false (sáng theo công tắc
      // không phải mạch kín).
      const circuitRelativeIllumination = isLampLit
        ? hasPsuOnBench
          ? Math.min(1.0, Math.max(0.08, wiredState.lampVoltageV / 12.0))
          : 1
        : 0;
      // Dòng mạch chính; vòng đèn WF-05 (K-loop) kín mà backbone hở thì
      // lấy dòng nhánh bóng lớn nhất (mạch nối tiếp: mọi nhánh cùng I).
      const circuitCurrentA = wiredState.isCircuitClosed
        ? wiredState.currentA
        : wiredState.lampLoopClosed
          ? Math.max(0, ...Object.values(wiredState.branches).map((b) => b.currentA))
          : 0;
      const circuitPsuOn = optPsu?.instanceState.isPoweredOn === true;
      // Khoảng cách dây đèn: độ dài dây dài nhất chạm cọc đèn (cùng cách
      // đo cọc-đến-cọc của solver — một nguồn số); chưa có dây đèn thì
      // khoảng cách tâm PSU↔đèn; thiếu cặp PSU–đèn thì -1.
      const circuitCableDistanceM = (() => {
        if (!optLamp) return -1;
        const lampArch =
          assetsMap.get(optLamp.assetId)?.geometry.proceduralArchetype ?? '';
        const lampPos = getTerminalWorldPosition(optLamp, 'pos', lampArch);
        const lampNeg = getTerminalWorldPosition(optLamp, 'neg', lampArch);
        let maxLampWireM = -1;
        for (const w of circuitWiresRef.current) {
          const touchesLamp =
            (w.from.instanceId === optLamp.instanceId &&
              (w.from.terminalId === 'pos' || w.from.terminalId === 'neg')) ||
            (w.to.instanceId === optLamp.instanceId &&
              (w.to.terminalId === 'pos' || w.to.terminalId === 'neg'));
          if (!touchesLamp) continue;
          const fromInst = rawInstances.find((i) => i.instanceId === w.from.instanceId);
          const toInst = rawInstances.find((i) => i.instanceId === w.to.instanceId);
          if (!fromInst || !toInst) continue;
          const pa = getTerminalWorldPosition(
            fromInst,
            w.from.terminalId,
            assetsMap.get(fromInst.assetId)?.geometry.proceduralArchetype,
          );
          const pb = getTerminalWorldPosition(
            toInst,
            w.to.terminalId,
            assetsMap.get(toInst.assetId)?.geometry.proceduralArchetype,
          );
          if (!pa || !pb) continue;
          const len = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
          if (len > maxLampWireM) maxLampWireM = len;
        }
        if (maxLampWireM >= 0) return maxLampWireM;
        if (optPsu && lampPos && lampNeg) {
          const [px, py, pz] = optPsu.transform.positionM;
          const [lx, ly, lz] = optLamp.transform.positionM;
          return Math.hypot(px - lx, py - ly, pz - lz);
        }
        return -1;
      })();
      const psuVoltageSettingV =
        typeof optPsu?.instanceState.voltageStepV === 'number' && optPsu.instanceState.voltageStepV > 0
          ? optPsu.instanceState.voltageStepV
          : typeof optPsu?.instanceState.voltageSetting === 'number' && optPsu.instanceState.voltageSetting > 0
            ? optPsu.instanceState.voltageSetting
            : typeof optPsu?.instanceState.supplyVoltageV === 'number' && optPsu.instanceState.supplyVoltageV > 0
              ? optPsu.instanceState.supplyVoltageV
              : 12.0;
      const activeSupplyVoltageV =
        wiredState.lampVoltageV > 0 ? wiredState.lampVoltageV : psuVoltageSettingV;

      // Synchronize active lens profile & focal length between Lens Holder and Lens Box
      const selectedLensProfileId =
        optLens?.instanceState.lensProfileId ??
        optBox?.instanceState.lensProfileId ??
        'conv_10';
      // Physical law: if (3) Thấu kính is NOT on the workbench/rail yet, rays travel straight through air (flat_inf)
      const effectiveLensProfileId = optLens ? selectedLensProfileId : 'flat_inf';
      const LENS_FOCAL_LOOKUP: Record<string, number> = {
        conv_5: 5,
        conv_10: 10,
        conv_15: 15,
        div_10: -10,
        div_20: -20,
        flat_inf: 999999,
      };
      const activeFocalCm =
        LENS_FOCAL_LOOKUP[effectiveLensProfileId] ??
        optLens?.instanceState.focalLengthCm ??
        10;
      const storedFocalCm =
        LENS_FOCAL_LOOKUP[selectedLensProfileId] ??
        optLens?.instanceState.focalLengthCm ??
        10;

      const rawBeamMode =
        optLamp?.instanceState.beamMode ??
        optLens?.instanceState.beamMode ??
        optScreen?.instanceState.beamMode ??
        'f_rays';
      // Physical law: letter F projection ('f_object') requires (2) Vật sáng chữ F on the workbench;
      // if (2) is still on the shelf, the lamp emits slit rays ('laser_rays') directly.
      const requestedExperimentMode: 'f_object' | 'laser_rays' =
        optLamp?.instanceState.experimentMode ??
        optLens?.instanceState.experimentMode ??
        optScreen?.instanceState.experimentMode ??
        (rawBeamMode === 'f_rays' || rawBeamMode === 'f-pattern'
          ? 'f_object'
          : 'laser_rays');
      const activeExperimentMode: 'f_object' | 'laser_rays' =
        requestedExperimentMode === 'f_object' && !optFObj
          ? 'laser_rays'
          : requestedExperimentMode;
      const activeBeamMode:
        | 'single'
        | 'double'
        | 'triple'
        | 'bundle'
        | 'divergent'
        | 'f_rays'
        | 'f-pattern' =
        activeExperimentMode === 'f_object'
          ? 'f_rays'
          : rawBeamMode === 'f_rays' || rawBeamMode === 'f-pattern'
            ? 'triple'
            : rawBeamMode;

      const activeRayOffsetYCm =
        optLamp?.instanceState.rayOffsetYCm ??
        optLens?.instanceState.rayOffsetYCm ??
        0;
      const activeRayAngleDeg =
        optLamp?.instanceState.rayAngleDeg ??
        optLens?.instanceState.rayAngleDeg ??
        0;
      const activeShowPhotons =
        optLamp?.instanceState.showPhotons ??
        optLens?.instanceState.showPhotons ??
        true;
      const activeShowVirtualRays =
        optLamp?.instanceState.showVirtualRays ??
        optLens?.instanceState.showVirtualRays ??
        true;
      const activeAmbientLightLevel =
        optLamp?.instanceState.ambientLightLevel ??
        optLens?.instanceState.ambientLightLevel ??
        45;
      const activePresetId =
        optLens?.instanceState.activePresetId ??
        optLamp?.instanceState.activePresetId ??
        'real_equal';

      const benchOriginX = optBench ? optBench.transform.positionM[0] : 0;
      const lensWorldX = optLens ? optLens.transform.positionM[0] : benchOriginX;
      const fObjWorldX =
        activeExperimentMode === 'f_object' && optFObj
          ? Math.min(lensWorldX - 0.03, optFObj.transform.positionM[0])
          : optLamp
            ? Math.min(lensWorldX - 0.08, optLamp.transform.positionM[0])
            : lensWorldX - 0.2;
      const screenWorldX = optScreen
        ? Math.max(lensWorldX + 0.05, optScreen.transform.positionM[0])
        : lensWorldX + 0.2;

      const computedDCm = Number(
        Math.max(3, (lensWorldX - fObjWorldX) * 100).toFixed(1),
      );
      const computedScreenLCm = Number(
        Math.max(5, (screenWorldX - lensWorldX) * 100).toFixed(1),
      );

      let computedDPrimeCm = 20;
      let computedMag = -1;
      let computedImgType: 'real' | 'virtual' | 'infinity' = 'real';
      if (Math.abs(activeFocalCm) > 9999) {
        computedDPrimeCm = -computedDCm;
        computedMag = 1;
        computedImgType = 'virtual';
      } else if (Math.abs(computedDCm - activeFocalCm) < 0.08) {
        computedDPrimeCm = 9999;
        computedMag = 99;
        computedImgType = 'infinity';
      } else {
        computedDPrimeCm = Number(
          ((computedDCm * activeFocalCm) / (computedDCm - activeFocalCm)).toFixed(2),
        );
        computedMag = Number((-computedDPrimeCm / computedDCm).toFixed(2));
        computedImgType = computedDPrimeCm > 0 ? 'real' : 'virtual';
      }

      const reconciled = rawInstances.map((inst) => {
        const instAsset = assetsMap.get(inst.assetId);
        const arch = instAsset?.geometry.proceduralArchetype;

        // 0. Nếu thiết bị đang nằm trong Khu trưng bày 1 tầng nâng cao ('shelf'), tự động xếp gọn trên tầng 1 (Y = 0.138m) sát mép sau bàn (Z = -0.450m)
        if (inst.instanceState.attachmentSlot === 'shelf') {
          // Vòng 73 (D-1): đọc ô đóng băng từ shelfSlotMap (lưới 8 ô +
          // tầng 2 kho tràn); vắng mặt = overflow (>16 vật, save cũ)
          // → giữ nguyên transform vật đó, không dời vật có ô. Ghi
          // shelfSlotX/shelfTier để lượt reconcile sau tôn trọng claim.
          const shelfSlot = shelfSlotMap.get(inst.instanceId);
          if (!shelfSlot) return inst;
          const slotX = shelfSlot.slotX;
          const slotY = shelfSlot.tier === 2 ? SHELF_TIER2_Y_M : SHELF_Y_M;
          const bboxH = instAsset?.geometry.boundingBoxM.height ?? 0.14;
          const symbolicScale = Number(
            Math.min(0.52, Math.max(0.28, 0.125 / Math.max(0.05, bboxH))).toFixed(3),
          );
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: [slotX, slotY, -0.45],
              rotationRad: [0, inst.transform.rotationRad[1] ?? 0, 0],
              displayScale: [symbolicScale, symbolicScale, symbolicScale],
            },
            instanceState: {
              ...inst.instanceState,
              attachedToInstanceId: null,
              attachmentSlot: 'shelf',
              shelfSlotX: shelfSlot.slotX,
              shelfTier: shelfSlot.tier,
            },
          };
        }

        // Khôi phục tỷ lệ 1:1 chuẩn khi thiết bị được lấy từ Khu trưng bày xuống mặt bàn thực hành
        if (
          inst.transform.displayScale[0] !== 1 ||
          inst.transform.displayScale[1] !== 1 ||
          inst.transform.displayScale[2] !== 1
        ) {
          inst = {
            ...inst,
            transform: {
              ...inst.transform,
              displayScale: [1, 1, 1],
            },
          };
        }

        // 0B. Optical Bench Rail Riders: keep aligned to Optical Bench Z axis, enforce physical ordering, and update thin-lens physics state
        const isOpticalRider =
          arch === 'optical-lamp' ||
          arch === 'frosted-f-object' ||
          arch === 'optical-lens' ||
          arch === 'optical-screen';
        if (
          isOpticalRider &&
          optBench &&
          inst.instanceState.attachedToInstanceId === optBench.instanceId &&
          inst.instanceState.attachmentSlot === 'optical-bench-rail'
        ) {
          let targetX = inst.transform.positionM[0];
          // Physical non-interpenetration constraint along the rail:
          // Lamp stays at least 7.5 cm to the left of Frosted F Object (when F object is on rail)
          if (arch === 'optical-lamp' && optFObj) {
            const maxLampX = Math.min(lensWorldX - 0.11, fObjWorldX - 0.075);
            if (targetX > maxLampX) {
              targetX = maxLampX;
            }
          } else if (arch === 'frosted-f-object') {
            targetX = Math.min(lensWorldX - 0.03, targetX);
          } else if (arch === 'optical-screen') {
            targetX = Math.max(lensWorldX + 0.05, targetX);
          }

          // Giữ ràng buộc ray quang học (±0,435 quanh tâm bench quang học),
          // rồi kẹp thêm theo MÉP bbox để vật không thò ra ngoài mép bàn
          // (Vòng 9 (1) — ray nằm trên bàn nên 2 ràng buộc không xung đột).
          const railClampedX = Math.max(
            optBench.transform.positionM[0] - 0.435,
            Math.min(optBench.transform.positionM[0] + 0.435, targetX),
          );
          const [clampedX] = clampToBench({
            positionM: [railClampedX, 0, inst.transform.positionM[2]],
            bboxM: assetsMap.get(inst.assetId)?.geometry.boundingBoxM,
          });
          const alignedZ = Number(optBench.transform.positionM[2].toFixed(3));
          inst = {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: [clampedX, 0, alignedZ],
              rotationRad: [0, 0, 0],
            },
          };
        }

        const sharedOpticalState = {
          isLampLit,
          supplyVoltageV: activeSupplyVoltageV,
          // Vòng 66 (C2): trạng thái mạch thật từ luật A (xem khối tính
          // circuit* cạnh wiredState) — inspector/solver phụ đọc các
          // trường này, không tự suy sáng/tắt từ công tắc nữa.
          circuitCurrentA,
          circuitVoltageV: wiredState.lampVoltageV,
          circuitRelativeIllumination,
          circuitIsClosed: wiredState.isCircuitClosed,
          circuitLampConnected: wiredState.lampConnected,
          circuitLampLoopClosed: wiredState.lampLoopClosed,
          circuitCableDistanceM,
          circuitPsuOn,
          circuitResistanceOhms: wiredState.resistanceTotalOhms,
          experimentMode: activeExperimentMode,
          beamMode: activeBeamMode,
          lensProfileId: selectedLensProfileId,
          focalLengthCm: storedFocalCm,
          objectDistanceDCm: computedDCm,
          screenDistanceCm: computedScreenLCm,
          projectedImageDPrimeCm: computedDPrimeCm,
          projectedImageMag: computedMag,
          projectedImageType: computedImgType,
          rayOffsetYCm: activeRayOffsetYCm,
          rayAngleDeg: activeRayAngleDeg,
          showPhotons: activeShowPhotons,
          showVirtualRays: activeShowVirtualRays,
          ambientLightLevel: activeAmbientLightLevel,
          activePresetId,
        };

        if (arch === 'optical-lamp') {
          const railCm = Number(
            ((inst.transform.positionM[0] - benchOriginX) * 100).toFixed(1),
          );
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              ...sharedOpticalState,
              isLampLit,
              supplyVoltageV: activeSupplyVoltageV,
              // P01: Giữ nguyên trạng thái công tắc riêng của đèn, không ghi đè chéo
              isPoweredOn: inst.instanceState.isPoweredOn !== false,
              railCoordCm: railCm,
            },
          };
        }

        if (arch === 'frosted-f-object') {
          const railCm = Number(
            ((inst.transform.positionM[0] - benchOriginX) * 100).toFixed(1),
          );
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              ...sharedOpticalState,
              isPoweredOn: isLampLit,
              isLampLit,
              railCoordCm: railCm,
            },
          };
        }

        if (arch === 'optical-lens') {
          const railCm = Number(
            ((inst.transform.positionM[0] - benchOriginX) * 100).toFixed(1),
          );
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              ...sharedOpticalState,
              railCoordCm: railCm,
            },
          };
        }

        if (arch === 'optical-screen') {
          const railCm = Number(
            ((inst.transform.positionM[0] - benchOriginX) * 100).toFixed(1),
          );
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              ...sharedOpticalState,
              lensProfileId: effectiveLensProfileId,
              focalLengthCm: activeFocalCm,
              railCoordCm: railCm,
            },
          };
        }

        if (arch === 'optical-power-supply') {
          const effectivePsuV =
            typeof inst.instanceState.voltageStepV === 'number' && inst.instanceState.voltageStepV > 0
              ? inst.instanceState.voltageStepV
              : typeof inst.instanceState.voltageSetting === 'number' && inst.instanceState.voltageSetting > 0
                ? inst.instanceState.voltageSetting
                : typeof inst.instanceState.supplyVoltageV === 'number' && inst.instanceState.supplyVoltageV > 0
                  ? inst.instanceState.supplyVoltageV
                  : 12.0;
          // Vòng 13 (1d): ghi tóm tắt mạch nối dây lên PSU để guard WF-12
          // s1 đọc backboneClosed / isShortCircuit (đã reconcile).
          // Vòng 14 (1b): thêm wiredTopology (guard WF-13 đọc) + các số
          // hiển thị để guard WF-12 s1/s2 lấy số từ trạng thái đã reconcile
          // thay vì gọi solveResistiveCircuit (đã xoá, xem §1f).
          const wiredSummary =
            wiredState.psuInstanceId === inst.instanceId
              ? {
                  isClosed: wiredState.isCircuitClosed,
                  backboneClosed: wiredState.backboneClosed,
                  isShortCircuit: wiredState.isShortCircuit,
                  wiredTopology: wiredState.wiredTopology,
                  supplyVoltageV: wiredState.supplyVoltageV,
                  resistanceTotalOhms: wiredState.resistanceTotalOhms,
                  currentA: wiredState.currentA,
                  voltageAtResistorV: wiredState.voltageAtResistorV,
                  reasonVi: wiredState.reasonVi,
                  reasonKey: wiredState.reasonKey,
                  reasonParams: wiredState.reasonParams,
                }
              : undefined;
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              // P01: Giữ nguyên trạng thái công tắc nguồn riêng của PSU
              isPoweredOn: inst.instanceState.isPoweredOn !== false,
              supplyVoltageV: effectivePsuV,
              voltageStepV: effectivePsuV,
              voltageSetting: effectivePsuV,
              wiredCircuit: wiredSummary,
              // Vòng 66 (C2): cùng bộ trường circuit* như nhánh quang học
              // để suy luận Ohm (neuralConnectionEngine) và inspector PSU
              // đọc trạng thái mạch thật từ instance nguồn.
              circuitCurrentA,
              circuitVoltageV: wiredState.lampVoltageV,
              circuitRelativeIllumination,
              circuitIsClosed: wiredState.isCircuitClosed,
              circuitLampConnected: wiredState.lampConnected,
              circuitLampLoopClosed: wiredState.lampLoopClosed,
              circuitCableDistanceM,
              circuitPsuOn,
              circuitResistanceOhms: wiredState.resistanceTotalOhms,
            },
          };
        }

        if (arch === 'optical-lens-box') {
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              ...sharedOpticalState,
            },
          };
        }

        // If this item is sitting on a balance pan, keep its position synced to its radial slot on the rotated pan
        if (
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'balance-pan'
        ) {
          const parentBalance = rawInstances.find(
            (b) => b.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentBalance) {
            const rotY = parentBalance.transform.rotationRad[1] ?? 0;
            const panX =
              parentBalance.transform.positionM[0] - Math.sin(rotY) * 0.02;
            const panZ =
              parentBalance.transform.positionM[2] - Math.cos(rotY) * 0.02;
            const siblings =
              panItemsByBalance.get(parentBalance.instanceId) ?? [inst];
            const count = siblings.length;
            const idx = Math.max(
              0,
              siblings.findIndex((s) => s.instanceId === inst.instanceId),
            );
            const radius = count <= 1 ? 0 : 0.026;
            const angle = rotY + (idx * Math.PI * 2) / Math.max(1, count);
            const slotX = Number((panX + Math.cos(angle) * radius).toFixed(3));
            const slotZ = Number((panZ + Math.sin(angle) * radius).toFixed(3));
            inst = {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [slotX, 0.068, slotZ],
              },
              // KHTN8 Bài 13/14: stamp m cân đo được lên vật mẫu để
              // guard ρ=m/V đọc sau khi vật rời đĩa sang ống đong.
              instanceState: inst.assetId === 'OL3D-EQP-SLD-0001'
                ? { ...inst.instanceState, densityMeasuredMassG: Number(computeItemTotalMassG(inst).toFixed(2)) }
                : inst.instanceState,
            };
          }
        }

        // If this item is clamped in a Vernier Caliper's jaws ('caliper-jaws'), keep its position centered between the fixed jaw (-0.090m) and movable jaw (-0.090m + d/1000)
        if (
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'caliper-jaws'
        ) {
          const parentCaliper = rawInstances.find(
            (c) => c.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentCaliper) {
            const rawWidthMm =
              instAsset?.geometry.dimensions?.widthOrDiameter?.value ??
              (instAsset?.geometry.boundingBoxM.width ?? 0.026) * 1000;
            const widthMm = Number(
              Math.min(150, Math.max(1, rawWidthMm)).toFixed(2),
            );
            const rotY = parentCaliper.transform.rotationRad[1] ?? 0;
            const localCenterX = -0.09 + widthMm * 0.0005;
            const localCenterZ = 0.028;
            const slotX = Number(
              (
                parentCaliper.transform.positionM[0] +
                localCenterX * Math.cos(rotY) +
                localCenterZ * Math.sin(rotY)
              ).toFixed(3),
            );
            const slotZ = Number(
              (
                parentCaliper.transform.positionM[2] -
                localCenterX * Math.sin(rotY) +
                localCenterZ * Math.cos(rotY)
              ).toFixed(3),
            );
            inst = {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [slotX, 0.002, slotZ],
              },
            };
          }
        }

        // Sync 3D position of items submerged inside a vessel ('inside-vessel') or hooked onto a dynamometer ('dynamometer-hook')
        if (
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'inside-vessel'
        ) {
          const parentVessel = rawInstances.find(
            (v) => v.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentVessel) {
            const vRotY = parentVessel.transform.rotationRad[1] ?? 0;
            const vX = parentVessel.transform.positionM[0];
            const vZ = parentVessel.transform.positionM[2];
            const vY =
              parentVessel.instanceState.attachmentSlot === 'shelf'
                ? (shelfSlotMap.get(parentVessel.instanceId)?.tier === 2 ? SHELF_TIER2_Y_M : SHELF_Y_M)
                : 0;
            const subY = arch === 'thermometer' ? 0.035 : 0.016;
            const displacedMl = (parentVessel.instanceState.liquidLevelMl ?? 0)
              - (parentVessel.instanceState.baseLiquidLevelMl ?? 0);
            inst = {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [vX, Number((vY + subY).toFixed(3)), vZ],
                rotationRad: [0, vRotY, 0],
              },
              // KHTN8 Bài 13/14: stamp V mực dâng ống đong lên vật mẫu.
              instanceState: inst.assetId === 'OL3D-EQP-SLD-0001' && displacedMl > 0
                ? { ...inst.instanceState, densityDisplacedVolumeCm3: Number(displacedMl.toFixed(1)) }
                : inst.instanceState,
            };
          }
        }

        if (
          inst.instanceState.attachedToInstanceId &&
          inst.instanceState.attachmentSlot === 'dynamometer-hook'
        ) {
          const parentDyn = rawInstances.find(
            (d) => d.instanceId === inst.instanceState.attachedToInstanceId,
          );
          if (parentDyn) {
            const dY =
              parentDyn.instanceState.attachmentSlot === 'shelf'
                ? (shelfSlotMap.get(parentDyn.instanceId)?.tier === 2 ? SHELF_TIER2_Y_M : SHELF_Y_M)
                : 0;
            inst = {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [
                  parentDyn.transform.positionM[0],
                  Number((dY + 0.02).toFixed(3)),
                  parentDyn.transform.positionM[2],
                ],
              },
            };
          }
        }

        // 1. Electronic Balance: sum the masses of ALL items on its pan
        if (arch === 'electronic-balance') {
          const itemsOnPan = panItemsByBalance.get(inst.instanceId) ?? [];
          const totalPanMassG = Number(
            itemsOnPan
              .reduce((acc, item) => acc + computeItemTotalMassG(item), 0)
              .toFixed(2),
          );
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              measuredMassG: totalPanMassG,
              tareOffsetG: inst.instanceState.tareOffsetG ?? 0,
            },
          };
        }

        // 2. Graduated Cylinder / Beaker: base liquid volume + sum of ALL submerged specimens' volumes
        if (arch === 'graduated-cylinder' || arch === 'beaker-250') {
          // P0 kiểm định rót/khuấy 21/12: thiếu state = Chưa đo,
          // reconcile KHÔNG ghi 0 ml bịa đè lên (guard sẽ đọc như
          // số thật). Chỉ cập nhật cờ nhiệt, giữ nguyên mực null.
          const knownBaseMl = knownLiquidMl(inst.instanceState);
          if (knownBaseMl === null) {
            return arch === 'beaker-250'
              ? { ...inst, instanceState: { ...inst.instanceState, isHeating: inst.instanceState.isHeating } }
              : inst;
          }
          const baseMl = knownBaseMl;
          let displacedVolCm3 = 0;
          for (const sub of rawInstances) {
            if (
              sub.visible &&
              sub.instanceState.attachedToInstanceId === inst.instanceId &&
              sub.instanceState.attachmentSlot === 'inside-vessel'
            ) {
              const subAsset = assetsMap.get(sub.assetId);
              if (subAsset?.geometry.proceduralArchetype !== 'thermometer') {
                // P0-4: vật chìm thiếu thể tích thật → không dâng mực
                // nước bịa 24,5 ml; chỉ cộng thể tích thật đã khai.
                displacedVolCm3 +=
                  subAsset?.scientificProperties.referenceVolume?.value ?? 0;
              }
            }
          }
          // Vòng 13 (2b): cờ này nghĩa là "ngọn lửa đang truyền nhiệt vào
          // bình" — KHÔNG phải "đun trực tiếp không lưới". Cốc trên lưới
          // (y = 0,093) vẫn nóng qua lưới; việc có lưới bảo vệ hay không do
          // detector HEATER_NO_PROTECTION (CognitiveNeuralEngine) phán xét
          // bằng stack kiềng + lưới, không phải cờ này.
          let isFlameHeated = false;
          if (arch === 'beaker-250') {
            const activeBurner = rawInstances.find((b) => {
              if (!b.visible) return false;
              const bArch = assetsMap.get(b.assetId)?.geometry.proceduralArchetype;
              return (
                (bArch === 'alcohol-burner' || bArch === 'distillation-flask') &&
                Boolean(b.instanceState.isHeating || b.instanceState.isFlameLit)
              );
            });
            if (activeBurner) {
              const dx = activeBurner.transform.positionM[0] - inst.transform.positionM[0];
              const dz = activeBurner.transform.positionM[2] - inst.transform.positionM[2];
              const distHorizontalM = Math.sqrt(dx * dx + dz * dz);
              isFlameHeated = distHorizontalM <= 0.35;
            }
          }
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              baseLiquidLevelMl: baseMl,
              liquidLevelMl: Number((baseMl + displacedVolCm3).toFixed(1)),
              isHeating: arch === 'beaker-250' ? isFlameHeated : inst.instanceState.isHeating,
            },
          };
        }

        // 3. Overflow Can (Bình tràn Eureka chuẩn 210.0 ml):
        // Mực nước + thể tích vật chìm vượt quá 210.0 ml sẽ chảy tràn qua vòi; nước trong bình không bao giờ dâng vượt 210.0 ml.
        if (arch === 'overflow-can') {
          // P0 21/12: bình tràn thiếu state giữ nguyên Chưa đo,
          // không ghi mực 210 ml đầy bịa vào state.
          const knownOverflowMl = knownLiquidMl(inst.instanceState);
          if (knownOverflowMl === null) return inst;
          const curWaterMl = knownOverflowMl;
          let submergedVolCm3 = 0;
          for (const sub of rawInstances) {
            if (
              sub.visible &&
              sub.instanceState.attachedToInstanceId === inst.instanceId &&
              sub.instanceState.attachmentSlot === 'inside-vessel' &&
              assetsMap.get(sub.assetId)?.geometry.proceduralArchetype !==
                'thermometer'
            ) {
              const subAsset = assetsMap.get(sub.assetId);
              // P0-4: thiếu thể tích thật → 0, bình tràn không tràn bịa.
              submergedVolCm3 +=
                subAsset?.scientificProperties.referenceVolume?.value ?? 0;
            }
          }
          const combinedMl = curWaterMl + submergedVolCm3;
          const spilledMl = Math.max(0, Number((combinedMl - 210).toFixed(1)));
          const remainingWaterMl = Math.max(
            0,
            Number((curWaterMl - spilledMl).toFixed(1)),
          );
          const displayedLevelMl = Number(
            Math.min(210, remainingWaterMl + submergedVolCm3).toFixed(1),
          );
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              baseLiquidLevelMl: remainingWaterMl,
              liquidLevelMl: displayedLevelMl,
              overflowingVolumeMl:
                spilledMl > 0
                  ? spilledMl
                  : submergedVolCm3 > 0
                    ? inst.instanceState.overflowingVolumeMl ?? 0
                    : 0,
              isValveOpen: inst.instanceState.isValveOpen ?? false,
            },
          };
        }

        // 4. Spring Dynamometer: sum of forces P = m * g of ALL items hooked onto it
        if (arch === 'spring-dynamometer') {
          let totalHookedMassG = 0;
          for (const sub of rawInstances) {
            if (
              sub.visible &&
              sub.instanceState.attachedToInstanceId === inst.instanceId &&
              sub.instanceState.attachmentSlot === 'dynamometer-hook'
            ) {
              totalHookedMassG += computeItemTotalMassG(sub);
            }
          }
          const totalForceN = Number((totalHookedMassG * (getGravityMps2() / 1000)).toFixed(2));
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              springExtensionN: totalForceN,
            },
          };
        }

        // 5. Vernier Caliper: if an object is currently attached to its jaws, sync jawOpeningMm to that object's exact diameter/width
        if (arch === 'vernier-caliper') {
          const clampedSub = rawInstances.find(
            (sub) =>
              sub.visible &&
              sub.instanceState.attachedToInstanceId === inst.instanceId &&
              sub.instanceState.attachmentSlot === 'caliper-jaws',
          );
          if (clampedSub) {
            const subAsset = assetsMap.get(clampedSub.assetId);
            const rawWidthMm =
              subAsset?.geometry.dimensions?.widthOrDiameter?.value ??
              (subAsset?.geometry.boundingBoxM.width ?? 0.026) * 1000;
            const widthMm = Number(
              Math.min(150, Math.max(1, rawWidthMm)).toFixed(2),
            );
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                jawOpeningMm: widthMm,
              },
            };
          }
        }

        // 6. Thermal Heating & Heat Transfer Solver (P06):
        // Bát sứ hoặc bình cầu chỉ nóng lên khi có ngọn lửa thực sự đang cháy bên dưới
        if (arch === 'porcelain-dish' || arch === 'distillation-flask') {
          let isDirectlyHeated = false;
          if (arch === 'distillation-flask') {
            isDirectlyHeated = Boolean(inst.instanceState.isHeating === true || inst.instanceState.isFlameLit === true);
          } else {
            const activeBurner = rawInstances.find((b) => {
              if (!b.visible) return false;
              const bArch = assetsMap.get(b.assetId)?.geometry.proceduralArchetype;
              return (
                (bArch === 'alcohol-burner' || bArch === 'distillation-flask') &&
                Boolean(b.instanceState.isHeating || b.instanceState.isFlameLit)
              );
            });
            if (activeBurner) {
              const dx = activeBurner.transform.positionM[0] - inst.transform.positionM[0];
              const dz = activeBurner.transform.positionM[2] - inst.transform.positionM[2];
              const distHorizontalM = Math.sqrt(dx * dx + dz * dz);
              const dy = inst.transform.positionM[1] - activeBurner.transform.positionM[1];
              isDirectlyHeated = distHorizontalM <= 0.35 && dy >= -0.05 && dy <= 0.35;
            }
          }
          const curTemp = inst.instanceState.temperatureC ?? 25.0;
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              isHeating: isDirectlyHeated,
              temperatureC: curTemp,
            },
          };
        }

        // Nhiệt kế đồng bộ nhiệt độ với bình chứa đang nhúng bên trong
        if (arch === 'thermometer') {
          if (inst.instanceState.attachedToInstanceId && inst.instanceState.attachmentSlot === 'inside-vessel') {
            const parentVessel = rawInstances.find((v) => v.instanceId === inst.instanceState.attachedToInstanceId);
            if (parentVessel) {
              return {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  temperatureC: parentVessel.instanceState.temperatureC ?? 25.0,
                },
              };
            }
          }
        }

        // 7. Electromagnetic Induction & Galvanometer (P05):
        // Đợt 2 KHTN 9: lệch kim/LED suy từ magnetSpeedCmS (một nguồn
        // với guard WF-19 + profile), thanh trượt hay nút HUD đều đúng.
        if (arch === 'induction-coil-led') {
          const speedCmS = inst.instanceState.magnetSpeedCmS;
          const defl = typeof speedCmS === 'number'
            ? Math.max(-0.9, Math.min(0.9, (speedCmS / 50) * 0.9))
            : inst.instanceState.galvanometerDeflection ?? 0.0;
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              galvanometerDeflection: defl,
            },
          };
        }

        // 8. Digital Multimeter Real Circuit Measurement (P07) — Vòng 13 (1d):
        // số đo do solver mạch NỐI DÂY ghi, không bấm preset đặt giá trị đo.
        // V/DCV: chỉ khi đồng hồ có dây (measuredVoltageV từ wired solver).
        // Vòng 14 (1c): đồng hồ chỉ đọc từ wired solver — ngoại lệ proximity
        // VOL-gần-đui-đèn của Vòng 13 đã XOÁ (đui đèn đã có terminal, vôn kế
        // nối dây qua 2 đầu bóng mới có số đo; không dây thì không số đo).
        // A/DCA: chỉ khi đồng hồ có dây (measuredCurrentA từ wired solver).
        // OHM: chỉ khi PSU TẮT và đồng hồ có dây — đọc R của linh kiện đang
        // bắc qua (song song) hoặc R toàn mạch backbone (nối tiếp).
        // Đồng hồ KHÔNG có dây → giữ nguyên giá trị cũ, không bịa số đo.
        if (arch === 'digital-multimeter') {
          const mode = inst.instanceState.multimeterMode ?? 'DCV';
          let val = inst.instanceState.multimeterValue ?? 0.0;
          const wiredMeter = wiredState.meters[inst.instanceId];
          if (
            (mode === 'V' || mode === 'DCV') &&
            wiredMeter?.measuredVoltageV !== undefined
          ) {
            val = Number(wiredMeter.measuredVoltageV.toFixed(2));
          } else if (
            (mode === 'A' || mode === 'DCA') &&
            wiredMeter?.measuredCurrentA !== undefined
          ) {
            val = Number(wiredMeter.measuredCurrentA.toFixed(2));
          } else if (
            mode === 'OHM' &&
            optPsu?.instanceState.isPoweredOn !== true
          ) {
            const acrossId = wiredMeter?.parallelAcrossInstanceId;
            const acrossInst = acrossId
              ? rawInstances.find((i) => i.instanceId === acrossId)
              : undefined;
            const acrossR =
              typeof acrossInst?.instanceState.resistanceOhms === 'number'
                ? (acrossInst.instanceState.resistanceOhms as number)
                : typeof acrossInst?.instanceState.rheostatOhms === 'number'
                  ? (acrossInst.instanceState.rheostatOhms as number)
                  : typeof acrossInst?.instanceState.bulbResistanceOhms === 'number'
                    ? (acrossInst.instanceState.bulbResistanceOhms as number)
                    : undefined;
            if (typeof acrossR === 'number') {
              val = Number(acrossR.toFixed(1));
            } else if (
              wiredMeter?.topology === 'series' &&
              wiredState.resistanceTotalOhms > 0
            ) {
              val = Number(wiredState.resistanceTotalOhms.toFixed(1));
            }
          }
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              multimeterMode: mode,
              multimeterValue: val,
              meterWiring: wiredMeter
                ? {
                    topology: wiredMeter.topology,
                    parallelAcrossInstanceId:
                      wiredMeter.parallelAcrossInstanceId ?? null,
                    reasonKey: wiredMeter.reasonKey,
                    reasonParams: wiredMeter.reasonParams,
                  }
                : undefined,
            },
          };
        }

        // 8a2. Đợt 1 điện 27/12: ampe/vôn analog kim — giá trị thật có
        // dấu từ solver mạch nối dây; sai số dụng cụ + lượng tử ĐCNN chỉ
        // ở số đọc/kim (analogDisplayReading), state mạch không đổi.
        // Chưa nối đủ dây: kim về 0, không hiện số đo ma.
        if (arch === 'analog-ammeter' || arch === 'analog-voltmeter') {
          const spec =
            arch === 'analog-ammeter'
              ? ANALOG_AMMETER_SPEC
              : ANALOG_VOLTMETER_SPEC;
          const wiredMeter = wiredState.meters[inst.instanceId];
          const trueValue =
            arch === 'analog-ammeter'
              ? wiredMeter?.signedMeasuredCurrentA
              : wiredMeter?.signedMeasuredVoltageV;
          const disp =
            typeof trueValue === 'number' && Number.isFinite(trueValue)
              ? analogDisplayReading(
                  spec,
                  trueValue,
                  inst.instanceState.analogRangeMax,
                )
              : {
                  reading: 0,
                  needleFraction: 0,
                  overrange: false,
                  reversePolarity: false,
                };
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              analogReadingValue: disp.reading,
              analogNeedleFraction: disp.needleFraction,
              analogOverrange: disp.overrange,
              meterWiring: wiredMeter
                ? {
                    topology: wiredMeter.topology,
                    parallelAcrossInstanceId:
                      wiredMeter.parallelAcrossInstanceId ?? null,
                    reasonKey: wiredMeter.reasonKey,
                    reasonParams: wiredMeter.reasonParams,
                  }
                : undefined,
            },
          };
        }

        // 8a3. Đợt 1 điện: bộ pin — U_cực/ℰ ghi từ solver (U = nℰ − Ir).
        if (arch === 'battery-pack') {
          const isSource =
            wiredState.sourceKind === 'battery' &&
            wiredState.psuInstanceId === inst.instanceId;
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              batteryTerminalVoltageV: isSource
                ? Number(wiredState.sourceTerminalVoltageV.toFixed(3))
                : undefined,
              batteryEmfV: isSource ? wiredState.sourceEmfV : undefined,
              wiredCircuit: isSource
                ? {
                    isClosed: wiredState.isCircuitClosed,
                    backboneClosed: wiredState.backboneClosed,
                    isShortCircuit: wiredState.isShortCircuit,
                    wiredTopology: wiredState.wiredTopology,
                    supplyVoltageV: wiredState.supplyVoltageV,
                    resistanceTotalOhms: wiredState.resistanceTotalOhms,
                    currentA: wiredState.currentA,
                    voltageAtResistorV: wiredState.voltageAtResistorV,
                    lampVoltageV: wiredState.lampVoltageV,
                    lampConnected: wiredState.lampConnected,
                    lampLoopClosed: wiredState.lampLoopClosed,
                    lampLoopSwitchBypassed: wiredState.lampLoopSwitchBypassed,
                    lampLoopMissingSegment: wiredState.lampLoopMissingSegment,
                    sourceKind: wiredState.sourceKind,
                    sourceEmfV: wiredState.sourceEmfV,
                    sourceInternalOhms: wiredState.sourceInternalOhms,
                    sourceTerminalVoltageV: wiredState.sourceTerminalVoltageV,
                    sourceCurrentA: wiredState.sourceCurrentA,
                    reasonVi: wiredState.reasonVi,
                    reasonKey: wiredState.reasonKey,
                    reasonParams: wiredState.reasonParams,
                  }
                : inst.instanceState.wiredCircuit,
            },
          };
        }

        // 8b. Vòng 14 (1c): đui đèn WF-13 — ghi U/I từng nhánh + trạng thái sáng
        // + topology nhánh từ solveWiredCircuit (một solver duy nhất cho cả
        // WF-12 lẫn WF-13). R bóng 12 Ω là giả định mô phỏng (xem AssemblySystem).
        if (arch === 'incandescent-lamp-socket') {
          const branch = wiredState.branches[inst.instanceId];
          if (!branch) return inst;
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              branchVoltageV: Number(branch.voltageV.toFixed(2)),
              branchCurrentA: Number(branch.currentA.toFixed(2)),
              isLampLit: branch.isLit,
              branchTopology: branch.topology,
              // Vòng 66 (C2): cùng luật A cho inspector đui đèn.
              circuitCurrentA: branch.currentA,
              circuitVoltageV: branch.voltageV,
            },
          };
        }

        // 8c. Vòng 4 (C-18/C-19): giấy chỉ thị pH — màu giấy lấy từ
        // ChemicalSolutionSolver theo pH của mẫu trong ống đang nhúng.
        if (arch === 'ph-indicator-strip') {
          const tubeId = inst.instanceState.attachedToInstanceId;
          const tube =
            inst.instanceState.attachmentSlot === 'inside-vessel' && tubeId
              ? rawInstances.find((i) => i.instanceId === tubeId)
              : undefined;
          const tubePh =
            tube && typeof tube.instanceState.samplePh === 'number'
              ? tube.instanceState.samplePh
              : undefined;
          if (tubePh === undefined) return inst;
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              indicatorColorHex:
                ChemicalSolutionSolver.getUniversalIndicatorHex(tubePh),
            },
          };
        }

        // 9. Passive Optical Elements (P04):
        if (arch === 'semicircular-slab') {
          const activeLaser = rawInstances.find((src) => {
            if (!src.visible) return false;
            const sArch = assetsMap.get(src.assetId)?.geometry.proceduralArchetype;
            return sArch === 'laser-source' && src.instanceState.isPoweredOn === true;
          });
          return {
            ...inst,
            instanceState: {
              ...inst.instanceState,
              isLaserHit: Boolean(activeLaser || inst.instanceState.isLaserHit),
            },
          };
        }

        return inst;
      });
      // Vòng 14 (2b): cốc 'on-gauze' chỉ ở trên lưới khi lưới còn ở dưới
      // nó — GRD dời/xoá/lên kệ thì hạ cốc về y=0 + slot 'bench' (cấm cốc
      // lơ lửng ở y=0.093 khi không còn lưới đỡ). Xem gauzeSnap.ts.
      // Vòng 25: truyền chân đế từ catalog boundingBoxM (đã xoay theo vật)
      // để tìm chỗ đáp trống — cốc không đáp chồng lên đèn cồn/vật khác.
      // Vòng 29: dùng chung resolver với đường rơi tay (không viết 2 lần).
      return invalidateGauzeAttachments(
        reconciled as SceneInstance[],
        (i) => assetsMap.get(i.assetId)?.geometry.proceduralArchetype,
        resolveCatalogFootprint,
      );
    },
    [assetsMap, resolveCatalogFootprint],
  );

  // Update Instance Transform (Preserves attached items on Electronic Balance pan when balance is rotated or moved)
  const handleUpdateInstanceTransform = useCallback(
    (
      instanceId: string,
      positionM: [number, number, number],
      rotationRad: [number, number, number],
      displayScale?: [number, number, number],
    ) => {
      setScene((prev) => {
        const updated = prev.instances.map((inst) =>
          inst.instanceId === instanceId
            ? {
                ...inst,
                transform: {
                  positionM,
                  rotationRad,
                  displayScale: displayScale ?? inst.transform.displayScale,
                },
              }
            : inst,
        );
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: reconcileCumulativeLabMeasurements(updated),
        };
      });
    },
    [reconcileCumulativeLabMeasurements],
  );

  // HAND-01 (Vòng 2) + Vòng 32 (KT-01) — Xử lý sự kiện tay từ camera.
  // Vỏ mỏng: hỏi verdict TRƯỚC khi gọi reducer (ống đong → gắn lại cho
  // release/place/tracking-lost; gắn lại cho kéo rời khi cần), gọi reducer
  // thuần applyHandEvent, áp effects, chạy vỏ rAF khi có drop session.
  // Mọi quyết định nằm trong src/hand-tracking/handSession.ts — App không
  // còn đọc snapshot để ghi transform (đó chính là gốc race KT-01:
  // nhánh move commit yaw cũ ghi đè yaw mới của nhánh rotate trong cùng
  // tick, và dropStep ghi yaw cũ suốt vòng rơi).

  // Vòng 32: mirror instances tươi nhất cho ctx tay — handleHandEvent mới
  // KHÔNG còn deps scene.instances (đó là một phần của race: closure giữ
  // snapshot cũ); ctx lấy instances từ mirror ref này, cập nhật sau mọi
  // render. Chỉ dùng để QUYẾT ĐỊNH — mọi ghi đều tách trường qua prev.
  const sceneInstancesRef = useRef<SceneInstance[]>([]);
  useEffect(() => {
    sceneInstancesRef.current = scene.instances;
  });

  // Vòng 32 (KT-01): 3 wrapper commit TÁCH TRƯỜNG — mỗi wrapper chỉ viết
  // đúng một trường, đọc trường còn lại từ prev của functional setScene
  // (nguồn sự thật duy nhất lúc commit). Đường tay sau refactor CHỈ dùng
  // 3 wrapper này, không gọi handleUpdateInstanceTransform nữa (khóa tĩnh
  // §5 §7). Chuột vẫn dùng handleUpdateInstanceTransform (commit một lần
  // từ Object3D sống nên full-replace là an toàn — xem thiết kế §1.4).
  const commitHandPosition = useCallback(
    (instanceId: string, positionM: [number, number, number]) =>
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        updatedAt: new Date().toISOString(),
        instances: reconcileCumulativeLabMeasurements(
          applyPositionPatch(prev.instances, instanceId, positionM),
        ),
      })),
    [reconcileCumulativeLabMeasurements],
  );
  const commitHandYaw = useCallback(
    (instanceId: string, yawRad: number) =>
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        updatedAt: new Date().toISOString(),
        instances: reconcileCumulativeLabMeasurements(
          applyRotationPatch(prev.instances, instanceId, yawRad),
        ),
      })),
    [reconcileCumulativeLabMeasurements],
  );
  // Wrapper góc tới giữ nguyên hành vi commitHandRotation hôm nay: chỉ đổi
  // instanceState, KHÔNG reconcile (reconcile có thể ghi đè yaw con).
  const commitHandIncidentAngle = useCallback(
    (instanceId: string, angleDeg: number) =>
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        instances: applyIncidentAnglePatch(prev.instances, instanceId, angleDeg),
      })),
    [],
  );
  // Vòng 33 (A2): đổi attachmentSlot (kệ → bàn) khi vật rơi xuống bàn mà
  // không có verdict nào. Chỉ đổi instanceState, KHÔNG reconcile — như
  // commitHandIncidentAngle: commit-position ngay sau đó trong cùng tick
  // chạy reconcile và khôi phục displayScale về 1:1 (khối scale-restore
  // App.tsx:1758); reconcile ở đây là thừa và có thể ghi đè vị trí trước
  // khi commit-position kịp chạy.
  const commitHandSlot = useCallback(
    (instanceId: string, slot: 'bench' | 'shelf' | 'staging') =>
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        instances: applySlotPatch(prev.instances, instanceId, slot),
      })),
    [],
  );

  // Vòng 30a (GĐ5a): hỏi viewport xem điểm tay có phải dock hợp lệ không
  // ('openlab:hand-redock-check' → viewport dispatch 'openlab:hand-redock-
  // verdict' đồng bộ trong cùng tick — cùng mẫu verdict ống đong Vòng 16).
  // Trả về verdict hoặc null; xóa verdict cũ trước khi hỏi để không dùng
  // nhầm verdict lần trước. (Vòng 32: đưa ra khỏi handleHandEvent để shell
  // hỏi TRƯỚC khi gọi reducer — reducer thuần không chạm window.)
  const requestHandRedockVerdict = useCallback(
    (
      heldId: string,
      dropX: number,
      dropZ: number,
      heightM: number,
    ): HandRedockVerdict | null => {
      handRedockVerdictRef.current = null;
      window.dispatchEvent(
        new CustomEvent('openlab:hand-redock-check', {
          detail: { instanceId: heldId, dropX, dropZ, heightM },
        }),
      );
      // Bẫy narrowing của TS (như verdict ống đong ở dưới): gán
      // .current = null thu hẹp kiểu lần đọc này thành null; dùng
      // assertion để lấy lại kiểu khai báo (listener đã ghi verdict
      // trong dispatch nên .current lúc này có thể là verdict thật).
      const v = handRedockVerdictRef.current as HandRedockVerdict | null;
      handRedockVerdictRef.current = null;
      return v && v.instanceId === heldId ? v : null;
    },
    [],
  );

  // Vòng 32: hỏi verdict ống đong + gắn lại TRƯỚC khi gọi reducer cho
  // release/place/tracking-lost (đúng thứ tự hôm nay trong stepHandDrop:
  // ống đong > gắn lại). Chỉ hỏi ống đong khi vật là specimen có
  // referenceMass thật (không dùng fallback 66.25 g bịa — Vòng 16 §1 (1c)).
  const queryDropVerdicts = useCallback(
    (
      instanceId: string,
      point: BenchPoint,
    ): NonNullable<HandSessionContext['dropVerdicts']> => {
      // Vòng 81 (11/12/2026): hỏi verdict tại TÂM VẬT đang cầm, không tại
      // điểm tay thô — chuột đánh giá dock tại tâm vật (con trỏ +
      // grabOffset); tay cầm lệch tâm tới 20 cm nên điểm tay làm verdict
      // cân/vòi nước trượt rồi R10 đẩy vật ra (user báo tay thật).
      // handSession tạo drop tại cùng điểm này (heldObjectBenchPoint).
      const grabAnchor =
        handSessionRef.current.grab?.instanceId === instanceId
          ? handSessionRef.current.grab.grabAnchor
          : null;
      point = heldObjectBenchPoint(grabAnchor, point);
      let cylinder: HandDropVerdictEventDetail | null = null;
      const inst = sceneInstancesRef.current.find((i) => i.instanceId === instanceId);
      const heldAsset = inst ? assetsMap.get(inst.assetId) : undefined;
      if (heldAsset?.kind === 'specimen') {
        const dryMassG = heldAsset.scientificProperties.referenceMass?.value;
        if (typeof dryMassG === 'number' && Number.isFinite(dryMassG)) {
          handCylinderVerdictRef.current = null;
          window.dispatchEvent(
            new CustomEvent('openlab:cylinder-drop-check', {
              detail: {
                source: 'hand',
                dryMassG,
                releaseHeightM: Math.max(0, point.heightM),
                releaseX: point.x,
                releaseZ: point.z,
                kind: 'specimen',
                instanceId,
              },
            }),
          );
          // Bẫy narrowing của TS (như verdict gắn lại ở trên).
          const v = handCylinderVerdictRef.current as
            | HandDropVerdictEventDetail
            | null;
          if (v && v.instanceId === instanceId) cylinder = v;
        }
      }
      const redock = cylinder
        ? null
        : requestHandRedockVerdict(instanceId, point.x, point.z, Math.max(0, point.heightM));
      return { cylinder, redock };
    },
    [assetsMap, requestHandRedockVerdict],
  );

  // Vòng 32: hỏi verdict gắn lại cho kéo rời khi cần (pullState 'pulled'
  // + về gần neo < 1 cm) — reducer chỉ đọc ctx.pullRedockVerdict. Hỏi
  // thừa (move bị throttle chặn sau đó) là vô hại: viewport chỉ tính
  // verdict thuần, không đổi state.
  const queryPullRedockIfNeeded = useCallback(
    (e: HandEvent): HandRedockVerdict | null => {
      if (
        e.type !== 'move' &&
        e.type !== 'release' &&
        e.type !== 'place' &&
        e.type !== 'tracking-lost'
      ) {
        return null;
      }
      const grab = handSessionRef.current.grab;
      if (!grab || !grab.pullAnchor || grab.pullState !== 'pulled') return null;
      const distM = pullDistanceFromAnchor(e.point, grab.pullAnchor);
      if (distM >= PULL_REATTACH_DISTANCE_M) return null;
      // Vòng 81: verdict gắn lại cũng tại tâm vật như chuột (xem trên).
      const objectPoint = heldObjectBenchPoint(grab.grabAnchor, e.point);
      return requestHandRedockVerdict(
        grab.instanceId,
        objectPoint.x,
        objectPoint.z,
        objectPoint.heightM,
      );
    },
    [requestHandRedockVerdict],
  );

  // Iron Man Ngày 4: neo nhãn chỉ tay dựng từ neo sẵn có (nút/slider/
  // cọc/van) — tên thiết bị + tên bộ phận, đúng 1 nhãn hiện một lúc.
  const handPointAnchors = useMemo<HandPointAnchor[]>(() => {
    if (!HAND_POINT_ENABLED) return [];
    const partLabel = (vi: string, en: string) => (lang === 'vi' ? vi : en);
    const deviceName = (instanceId: string) => {
      const found = sceneInstancesRef.current.find((x) => x.instanceId === instanceId);
      return found?.customLabel || (found ? assetsMap.get(found.assetId)?.name[lang] : undefined) || '';
    };
    const buttonPart: Record<string, [string, string]> = {
      tare: ['Nút trừ bì', 'Tare button'],
      'balance-power': ['Nút nguồn cân', 'Balance power'],
      'psu-power': ['Công tắc nguồn', 'Power switch'],
      'psu-voltage': ['Núm điện áp', 'Voltage knob'],
      'lamp-beam-mode': ['Núm chùm tia', 'Beam knob'],
      'burner-flame': ['Núm lửa đèn cồn', 'Burner flame'],
      'photogate-release': ['Chốt thả bi', 'Ball release'],
      'photogate-reset': ['Nút đặt lại cổng', 'Gate reset'],
    };
    const out: HandPointAnchor[] = [];
    for (const a of handButtonAnchors) {
      const part = buttonPart[a.buttonId] ?? ['Nút điều khiển', 'Control button'];
      out.push({
        id: `btn:${a.instanceId}:${a.buttonId}`,
        label: `${deviceName(a.instanceId)} — ${partLabel(part[0], part[1])}`,
        x: a.x, heightM: a.heightM, z: a.z,
      });
    }
    for (const a of handSliderAnchors) {
      out.push({
        id: `sld:${a.instanceId}:${a.sliderId}`,
        label: `${deviceName(a.instanceId)} — ${partLabel('Tay cầm biến trở', 'Rheostat slider')}`,
        x: a.x, heightM: a.heightM, z: a.z,
      });
    }
    for (const a of handTerminalAnchors) {
      out.push({
        id: `term:${a.instanceId}:${a.terminalId}`,
        label: `${deviceName(a.instanceId)} — ${a.labelShortVi}`,
        x: a.x, heightM: a.heightM, z: a.z,
      });
    }
    for (const a of handValveAnchors) {
      out.push({
        id: `valve:${a.instanceId}:${a.valveId}`,
        label: `${deviceName(a.instanceId)} — ${partLabel('Khóa van', 'Valve tap')}`,
        x: a.x, heightM: a.heightM, z: a.z,
      });
    }
    return out;
    // sceneInstancesRef/assetsMap đọc tại thời điểm neo đổi — neo đổi
    // theo scene nên tên thiết bị tươi theo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handButtonAnchors, handSliderAnchors, handTerminalAnchors, handValveAnchors, lang]);
  // Vòng 32: dựng ctx cho reducer — instances từ mirror ref (tươi nhất sau
  // mọi render), mọi thứ còn lại là lookup thuần. Ctx mới mỗi lần gọi.
  const buildCtx = useCallback((): HandSessionContext => {
    return {
      instances: sceneInstancesRef.current,
      workflowAssetIds: requiredExperimentAssetIdsSet,
      getAsset: (assetId: string) => assetsMap.get(assetId),
      gravityMps2: getLiveGravityMps2(),
      nowMs: performance.now(),
      resolveArchetype: (inst: SceneInstance) =>
        assetsMap.get(inst.assetId)?.geometry.proceduralArchetype,
      resolveFootprint: resolveCatalogFootprint,
      selectedInstanceId,
      buttonAnchors: handButtonAnchors, // Vòng 61 (tap-3D): neo nút 3D (viewport tính).
      sliderAnchors: handSliderAnchors, // GĐ1 P1-1: neo tay cầm slider (viewport tính).
      terminalAnchors: HAND_WIRING_ENABLED ? handTerminalAnchors : [],
      valveAnchors: HAND_VALVE_ENABLED ? handValveAnchors : [],
      knobEnabled: HAND_KNOB_ENABLED,
      pourEnabled: HAND_POUR_ENABLED,
      stirEnabled: HAND_STIR_ENABLED,
      pointAnchors: handPointAnchors,
      translateFn: (key: string, params?: Record<string, string | number>) =>
        translate(lang, key, params),
      // Tên hiển thị (customLabel → tên vi → assetId) — cùng mẫu toast của dock handler; đọc instances từ mirror ref (tươi nhất).
      displayNameOf: (instanceId: string | null): string => {
        if (!instanceId) return '';
        const found = sceneInstancesRef.current.find((x) => x.instanceId === instanceId);
        if (!found) return instanceId;
        return found.customLabel || assetsMap.get(found.assetId)?.name.vi || found.assetId;
      },
    };
  }, [requiredExperimentAssetIdsSet, assetsMap, resolveCatalogFootprint, selectedInstanceId, lang, handButtonAnchors, handSliderAnchors, handTerminalAnchors, handValveAnchors, handPointAnchors]);

  // GĐ1 P1-1 14/12/2026: chốt giá trị slider tay qua ĐÚNG đường chuột
  // inspector (DeviceControlInspector.handlePartChange): nextState =
  // instanceState tươi (mirror ref) + {stateKey: value}, outputs =
  // profile.evaluateOutputs(nextState), rồi handleUpdateInstanceState
  // (nó tự merge patch vào prev + tự bật rheostatAdjusted khi
  // rheostatOhms đổi — guard WF-12 đọc như chuột). Chỉ gửi patch
  // {stateKey, ...outputs} thay vì toàn bộ nextState: handleUpdate đã
  // merge vào prev nên kết quả tương đương mà không ghi đè trường
  // khác bằng snapshot cũ khi kéo nhanh nhiều khung liên tiếp.
  // Profile nạp lười (dynamic import, chunk dùng chung inspector);
  // module đã nạp thì áp đồng bộ như chuột, chưa nạp thì seq theo
  // instance bảo đảm chỉ giá trị mới nhất được áp (giá trị trung gian
  // bị bỏ qua như chuột onChange dồn khung, giá trị cuối luôn tới).
  const applyHandSliderValue = useCallback(
    (instanceId: string, stateKey: string, value: number) => {
      const seq = (handSliderSeqRef.current.get(instanceId) ?? 0) + 1;
      handSliderSeqRef.current.set(instanceId, seq);
      const applyWithModule = (mod: {
        getDeviceControlProfile: (id: string) => DeviceControlProfile | null;
      }) => {
        if (handSliderSeqRef.current.get(instanceId) !== seq) return;
        const inst = sceneInstancesRef.current.find((i) => i.instanceId === instanceId);
        if (!inst) return;
        const asset = assetsMap.get(inst.assetId);
        const profile =
          mod.getDeviceControlProfile(inst.assetId) ||
          (asset
            ? mod.getDeviceControlProfile(asset.geometry.proceduralArchetype)
            : null);
        const nextState = {
          ...(inst.instanceState as Record<string, unknown>),
          [stateKey]: value,
        };
        const outputs = profile?.evaluateOutputs
          ? profile.evaluateOutputs(nextState)
          : {};
        handleUpdateInstanceStateRef.current?.(instanceId, {
          [stateKey]: value,
          ...outputs,
        } as Partial<SceneInstance['instanceState']>);
      };
      const cached = handSliderProfileModuleRef.current;
      if (cached) {
        applyWithModule(cached);
        return;
      }
      void import('./device-control/DeviceControlProfilesData')
        .then((mod) => {
          handSliderProfileModuleRef.current = mod;
          applyWithModule(mod);
        })
        .catch(() => {
          // Nạp profile lỗi (mạng/chunk): không ghi state nửa vời —
          // giá trị kéo kế tiếp sẽ thử nạp lại.
        });
    },
    [assetsMap],
  );

  // GĐ1 P1-1: có neo slider trên bàn thì nạp trước module profile để
  // khung kéo đầu tiên đã áp đồng bộ như chuột (không chờ chunk).
  useEffect(() => {
    if (handSliderAnchors.length === 0 || handSliderProfileModuleRef.current) return;
    void import('./device-control/DeviceControlProfilesData')
      .then((mod) => {
        handSliderProfileModuleRef.current = mod;
      })
      .catch(() => undefined);
  }, [handSliderAnchors]);

  // Vòng 32: áp effects reducer trả về — switch duy nhất nối quyết định
  // thuần với side effect App (setScene qua 3 wrapper / dock / notify /
  // dispatch). Thứ tự effects được giữ nguyên như reducer phát.
  const applyHandSessionEffects = useCallback(
    (effects: HandSessionEffect[]) => {
      for (const fx of effects) {
        switch (fx.kind) {
          case 'commit-position':
            commitHandPosition(fx.instanceId, fx.positionM);
            break;
          case 'commit-rotation':
            commitHandYaw(fx.instanceId, fx.yawRad);
            break;
          case 'commit-incident-angle':
            commitHandIncidentAngle(fx.instanceId, fx.angleDeg);
            break;
          case 'commit-slot':
            commitHandSlot(fx.instanceId, fx.slot);
            break;
          case 'select-instance':
            handleSelectSceneInstance(fx.instanceId);
            break;
          case 'dispatch-grab-state':
            window.dispatchEvent(
              new CustomEvent('openlab:hand-grab-state', {
                detail: { heldInstanceId: fx.heldInstanceId, grabAnchor: fx.grabAnchor ?? null, drop: fx.drop ?? null },
              }),
            );
            break;
          case 'dispatch-rotate-target':
            window.dispatchEvent(
              new CustomEvent('openlab:hand-rotate-target', {
                detail: { instanceId: fx.instanceId },
              }),
            );
            break;
          case 'dispatch-rotate-blocked-sign':
            // Vòng 59 (RS-S-9): dấu hiệu chặn xoay VẬT tại vật (A3) —
            // viewport vẽ vòng + nhãn tại vật bị chặn, null = ẩn.
            window.dispatchEvent(
              new CustomEvent('openlab:hand-rotate-blocked-sign', {
                detail: { instanceId: fx.instanceId, reason: fx.reason },
              }),
            );
            break;
          case 'dispatch-neural-modal':
            window.dispatchEvent(
              new CustomEvent('openlab:open-neural-modal', { detail: { deviceId: fx.deviceId } }),
            );
            break;
          case 'dispatch-button-press':
            dispatchHandButtonPress(fx.buttonId, fx.instanceId);
            break;
          case 'dispatch-button-dwell':
            // GĐ1: vòng tiến trình dwell quanh nút — viewport vẽ.
            window.dispatchEvent(
              new CustomEvent('openlab:hand-button-dwell', {
                detail: {
                  buttonId: fx.buttonId,
                  instanceId: fx.instanceId,
                  progress: fx.progress,
                },
              }),
            );
            break;
          case 'dispatch-slider-value':
            applyHandSliderValue(fx.instanceId, fx.stateKey, fx.value);
            break;
          case 'dispatch-slider-drag-state':
            // GĐ1 P1-1: tô sáng tay cầm + nhãn giá trị — viewport vẽ.
            window.dispatchEvent(
              new CustomEvent('openlab:hand-slider-drag-state', {
                detail: {
                  sliderId: fx.sliderId,
                  instanceId: fx.instanceId,
                  active: fx.active,
                  value: fx.value,
                },
              }),
            );
            break;
          case 'dispatch-wire-connect': {
            // Iron Man Ngày 3: tạo dây qua ĐÚNG đường chuột — cùng
            // scene.circuitWires, chống trùng hai chiều, màu theo cực
            // cọc, cảnh báo sai jack DMM như warnWrongJackIfAny.
            const wires = circuitWiresRef.current;
            const duplicate = wires.some(
              (w) =>
                (w.from.instanceId === fx.from.instanceId &&
                  w.from.terminalId === fx.from.terminalId &&
                  w.to.instanceId === fx.to.instanceId &&
                  w.to.terminalId === fx.to.terminalId) ||
                (w.to.instanceId === fx.from.instanceId &&
                  w.to.terminalId === fx.from.terminalId &&
                  w.from.instanceId === fx.to.instanceId &&
                  w.from.terminalId === fx.to.terminalId),
            );
            if (!duplicate && fx.from.instanceId !== fx.to.instanceId) {
              const polarityOf = (ref: { instanceId: string; terminalId: string }) => {
                const inst = sceneInstancesRef.current.find((i) => i.instanceId === ref.instanceId);
                const arch = inst
                  ? assetsMap.get(inst.assetId)?.geometry.proceduralArchetype
                  : undefined;
                return arch ? getCircuitTerminalSpec(arch, ref.terminalId)?.polarity : null;
              };
              const wire: CircuitWire = {
                id: crypto.randomUUID(),
                from: fx.from,
                to: fx.to,
                color: wireColorFor(polarityOf(fx.from), polarityOf(fx.to)),
              };
              labSoundEngine.play('dock-hover-snap', 1.0);
              handleUpdateCircuitWiresRef.current?.([...wires, wire]);
              for (const ref of [fx.from, fx.to]) {
                const meter = sceneInstancesRef.current.find((i) => i.instanceId === ref.instanceId);
                const arch = meter
                  ? assetsMap.get(meter.assetId)?.geometry.proceduralArchetype
                  : undefined;
                if (arch !== 'digital-multimeter' || !meter) continue;
                const mode = meter.instanceState.multimeterMode;
                const isCurrentRange = mode === 'A' || mode === 'DCA';
                if (
                  (isCurrentRange && ref.terminalId === 'v') ||
                  (!isCurrentRange && ref.terminalId === '10a')
                ) {
                  notify(translate(lang, 'vp.w.wrongJackHint'), 'warning');
                }
              }
            }
            break;
          }
          case 'dispatch-wire-unplug':
            handleUpdateCircuitWiresRef.current?.(
              removeWiresAtTerminal(circuitWiresRef.current, fx.instanceId, fx.terminalId),
            );
            break;
          case 'dispatch-wire-drag-state':
            window.dispatchEvent(
              new CustomEvent('openlab:hand-wire-drag-state', {
                detail: { active: fx.active, source: fx.source, hover: fx.hover },
              }),
            );
            break;
          case 'dispatch-valve-toggle':
            handleValveToggleRef.current?.(fx.instanceId);
            break;
          case 'dispatch-valve-dwell':
            window.dispatchEvent(
              new CustomEvent('openlab:hand-valve-dwell', {
                detail: { valveId: fx.valveId, instanceId: fx.instanceId, progress: fx.progress },
              }),
            );
            break;
          case 'dispatch-knob-step':
            // Iron Man Ngày 4: viewport chốt nấc qua đường cycle chuột.
            window.dispatchEvent(
              new CustomEvent('openlab:hand-knob-step', {
                detail: {
                  buttonId: fx.buttonId,
                  instanceId: fx.instanceId,
                  direction: fx.direction,
                },
              }),
            );
            break;
          case 'dispatch-knob-state':
            // Viewport vẽ vòng/nhãn clutch + panel nới ngưỡng buông.
            window.dispatchEvent(
              new CustomEvent('openlab:hand-knob-state', {
                detail: {
                  active: fx.active,
                  buttonId: fx.buttonId,
                  instanceId: fx.instanceId,
                  clutchNeeded: fx.clutchNeeded,
                },
              }),
            );
            break;
          case 'dispatch-hand-pour': {
            // Ngày 5: chốt rót tay qua planLiquidTransfer bảo toàn
            // với state tươi; thiếu state = không rót (Chưa đo).
            const src = sceneInstancesRef.current.find(
              (i) => i.instanceId === fx.sourceId,
            );
            const dst = fx.targetId
              ? sceneInstancesRef.current.find((i) => i.instanceId === fx.targetId)
              : null;
            if (!src) break;
            const dstAsset = dst ? assetsMap.get(dst.assetId) : null;
            const dstCap =
              dstAsset?.geometry.proceduralArchetype === 'overflow-can'
                ? 210
                : dstAsset?.scientificProperties.capacity?.value ?? 100;
            const plan = planLiquidTransfer({
              sourceMl: knownLiquidMl(src.instanceState),
              targetMl: dst ? knownLiquidMl(dst.instanceState) : null,
              targetCapacityMl: dstCap,
              requestedMl: fx.requestedMl,
              mouthOverTarget: dst !== null,
            });
            if (plan.pouredMl + plan.spilledMl <= 0) break;
            // P1-4 21/12: tràn tay phải nhìn thấy — viewport vẽ
            // dòng + vũng tại mỏ rót (1 kênh hiển thị, không nhãn mới).
            if (plan.spilledMl > 0) {
              window.dispatchEvent(
                new CustomEvent('openlab:hand-pour-spill', {
                  detail: {
                    lipXM: fx.lipXM,
                    lipZM: fx.lipZM,
                    lipYM: fx.lipYM,
                    tiltDeg: fx.tiltDeg,
                    spilledMl: plan.spilledMl,
                  },
                }),
              );
            }
            setScene((prev) => {
              const updated = prev.instances.map((inst) => {
                if (inst.instanceId === fx.sourceId) {
                  return {
                    ...inst,
                    instanceState: {
                      ...inst.instanceState,
                      baseLiquidLevelMl: Number(plan.nextSourceMl.toFixed(2)),
                      liquidLevelMl: Number(plan.nextSourceMl.toFixed(2)),
                    },
                  };
                }
                if (dst && inst.instanceId === dst.instanceId && plan.nextTargetMl !== null) {
                  return {
                    ...inst,
                    instanceState: {
                      ...inst.instanceState,
                      baseLiquidLevelMl: Number(plan.nextTargetMl.toFixed(2)),
                      liquidLevelMl: Number(plan.nextTargetMl.toFixed(2)),
                    },
                  };
                }
                return inst;
              });
              return {
                ...prev,
                sceneRevision: prev.sceneRevision + 1,
                instances: reconcileCumulativeLabMeasurements(updated),
              };
            });
            break;
          }
          case 'dispatch-hand-stir':
            // Ngày 5 R6: khuấy que ghi trường riêng handStirSweeps,
            // không trộn stirTimeS máy khuấy từ.
            setScene((prev) => ({
              ...prev,
              sceneRevision: prev.sceneRevision + 1,
              instances: prev.instances.map((inst) =>
                inst.instanceId === fx.containerId
                  ? {
                      ...inst,
                      instanceState: {
                        ...inst.instanceState,
                        handStirSweeps:
                          (inst.instanceState.handStirSweeps ?? 0) + 1,
                      },
                    }
                  : inst,
              ),
            }));
            break;
          case 'dispatch-point-label':
            window.dispatchEvent(
              new CustomEvent('openlab:hand-point-label', {
                detail: { label: fx.label },
              }),
            );
            break;
          case 'undock':
            handlePhysicalDockInteractionRef.current?.(
              fx.instanceId,
              null,
              'bench',
              [fx.point.x, 0, fx.point.z],
            );
            break;
          case 'dock':
            handlePhysicalDockInteractionRef.current?.(
              fx.instanceId,
              fx.targetInstanceId,
              fx.slot,
              fx.positionM,
              fx.releaseHeightM,
            );
            break;
          case 'notify':
            notify(fx.message, fx.level);
            // Vòng 70 (D1): phản hồi dụng cụ từ tay (near-miss) → viewport
            // ghi INSTRUMENT_FEEDBACK_SHOWN (0 điểm) qua CustomEvent.
            if (fx.instrumentFeedback) {
              window.dispatchEvent(
                new CustomEvent('openlab:instrument-feedback', {
                  detail: fx.instrumentFeedback,
                }),
              );
            }
            break;
        }
      }
    },
    [commitHandPosition, commitHandYaw, commitHandIncidentAngle, commitHandSlot, handleSelectSceneInstance, notify, applyHandSliderValue, assetsMap, lang, reconcileCumulativeLabMeasurements],
  );

  // Vòng 32: vỏ rAF cho vòng rơi — thay dropStep closure. MỘT vòng lặp duy nhất
  // tick TẤT CẢ drop đang chạy (mỗi drop có session riêng trong state.drops);
  // mỗi tick gọi reducer thuần stepHandDrop với ctx tươi; drop landed/xóa thì
  // reducer gỡ khỏi map, hết drop thì vòng lặp dừng (Vòng 36: grab xóa drop, stepHandDrop bỏ qua drop đang cầm).
  const tickHandDrop = useCallback(() => {
    // 12/12/2026 (user: buông ra vật lơ lửng): vòng rơi tự hồi phục —
    // lỗi ở một tick không được giết vòng lặp (cờ active kẹt true thì
    // mọi lần buông sau đều không lên lịch nữa, vật treo giữa không).
    try {
      const s = handSessionRef.current;
      if (Object.keys(s.drops).length === 0) return;
      const { state, effects } = stepHandDrop(s, buildCtx());
      handSessionRef.current = state;
      applyHandSessionEffects(effects);
    } catch (err) {
      console.error('[hand-drop] tick lỗi, vòng rơi vẫn tiếp tục:', err);
    } finally {
      if (Object.keys(handSessionRef.current.drops).length > 0) {
        handDropLoopActiveRef.current = true;
        handDropRafRef.current = requestAnimationFrame(tickHandDrop);
      } else {
        handDropLoopActiveRef.current = false;
      }
    }
  }, [buildCtx, applyHandSessionEffects]);

  // Vỏ mỏng — chỉ hỏi verdict, gọi reducer, áp effects, lên lịch vòng rơi.
  const handleHandEvent = useCallback(
    (e: HandEvent) => {
      const ctx = buildCtx();
      // Hỏi verdict TRƯỚC khi gọi reducer, chỉ cho release/place/
      // tracking-lost (đúng thứ tự hôm nay: ống đong > gắn lại).
      if (e.type === 'release' || e.type === 'place' || e.type === 'tracking-lost') {
        const grab = handSessionRef.current.grab;
        if (grab) {
          ctx.dropVerdicts = queryDropVerdicts(grab.instanceId, e.point);
        }
      }
      // Hỏi verdict gắn lại cho kéo rời khi cần (pullState 'pulled' + về
      // gần neo < 1 cm) — reducer chỉ đọc ctx.pullRedockVerdict.
      if (
        e.type === 'move' ||
        e.type === 'release' ||
        e.type === 'place' ||
        e.type === 'tracking-lost'
      ) {
        ctx.pullRedockVerdict = queryPullRedockIfNeeded(e);
      }
      const wasHolding = handSessionRef.current.grab !== null;
      const { state, effects } = applyHandEvent(handSessionRef.current, e, ctx);
      handSessionRef.current = state;
      // Iron Man 21/12 (Ngày 1): đếm baseline từ kết quả thật của
      // reducer (cầm trúng/hụt, tap trúng/hụt, buông/dock). Chỉ ghi số
      // tổng hợp, không chặn/không đổi effect nào.
      const nowMs = performance.now();
      if (e.type === 'grab' && !wasHolding && !state.buttonDwell && !state.sliderDrag && !state.wireDrag && !state.valveDwell && !state.knobTwist) {
        // Chụm trên nút/slider mở phiên dwell/kéo — không phải lượt thử
        // cầm vật, không đếm hụt oan vào baseline cầm.
        recordHandBaselineGrab(state.grab !== null, nowMs);
      } else if (e.type === 'tap') {
        recordHandBaselineTap(
          effects.some(
            (ef) =>
              ef.kind === 'dispatch-button-press' ||
              ef.kind === 'select-instance' ||
              ef.kind === 'dispatch-neural-modal',
          ),
        );
      } else if (
        (e.type === 'release' || e.type === 'place' || e.type === 'tracking-lost') &&
        wasHolding
      ) {
        recordHandBaselineRelease(
          e.type,
          effects.some((ef) => ef.kind === 'dock'),
          nowMs,
        );
      }
      if (
        e.type !== 'tap' &&
        effects.some(
          (ef) =>
            ef.kind === 'dispatch-button-press' || ef.kind === 'dispatch-knob-step',
        )
      ) {
        // Bấm nút bằng dwell/vặn núm phát effect trên khung move
        // (hoặc release đúng mốc đầy vòng), không qua tap.
        recordHandBaselineDwellPress();
      }
      applyHandSessionEffects(effects);
      // Có drop session mới mà vòng rAF chưa chạy thì lên lịch vòng lặp
      // duy nhất tick tất cả drop (xem tickHandDrop).
      if (Object.keys(state.drops).length > 0 && !handDropLoopActiveRef.current) {
        handDropLoopActiveRef.current = true;
        handDropRafRef.current = requestAnimationFrame(tickHandDrop);
      }
    },
    [buildCtx, queryDropVerdicts, queryPullRedockIfNeeded, applyHandSessionEffects, tickHandDrop],
  );

  // 12/12/2026: watchdog vòng rơi — còn drop mà vòng rAF không chạy
  // (chết vì bất kỳ lý do gì) thì lên lịch lại trong 300 ms; vật buông
  // ra luôn rơi xuống mặt đỡ/khớp bên dưới, không lơ lửng.
  useEffect(() => {
    const handDropWatchdog = window.setInterval(() => {
      if (
        Object.keys(handSessionRef.current.drops).length > 0 &&
        !handDropLoopActiveRef.current
      ) {
        handDropLoopActiveRef.current = true;
        handDropRafRef.current = requestAnimationFrame(tickHandDrop);
      }
    }, 300);
    return () => window.clearInterval(handDropWatchdog);
  }, [tickHandDrop]);

  // 12/12/2026 — LƯỚI AN TOÀN CUỐI chống vật lơ lửng (user 05:30: khớp
  // vàng→xanh = lệnh buông đã nhận nhưng vật vẫn không rơi chạm bàn).
  // Vòng quét ĐỘC LẬP trong App mỗi 50 ms, không qua panel/máy ý định:
  // vật cao hơn mặt đỡ mà tay không chụm/nắm chặt liên tục (panel báo
  // tín hiệu cầm chặt qua 'openlab:hand-grip-state') thì ép rơi thẳng
  // đứng tại XZ hiện tại xuống mặt đỡ/khớp bên dưới trong ≤ 500 ms.
  // Đồng thời phát số liệu chẩn đoán cho panel hiện trên khung camera:
  // grab App, drop đang chạy + độ cao/mặt đỡ đích, vật treo tự do.
  useEffect(() => {
    const sweep = new FloatingObjectSweep();
    let lastTightGripMs = 0;
    let lastSafety = 'chưa ép rơi lần nào';
    let diagTick = 0;
    const onGrip = (e: Event) => {
      const d = (e as CustomEvent<{ tightGrip?: boolean }>).detail;
      if (d?.tightGrip) lastTightGripMs = performance.now();
    };
    window.addEventListener('openlab:hand-grip-state', onGrip);
    const timer = window.setInterval(() => {
      const nowMs = performance.now();
      const session = handSessionRef.current;
      const instances = sceneInstancesRef.current;
      const tightGripFresh =
        lastTightGripMs > 0 && nowMs - lastTightGripMs < HAND_SAFETY_TIGHT_GRIP_FRESH_MS;
      // 13/12/2026 P0-1/P0-2: truyền cổng camera + miễn trừ + phiên rơi
      // thật cho lưới — mặc định API là KHÔNG quét nếu thiếu cổng camera,
      // phiên rơi khỏe (đang giảm độ cao / còn trong thời gian kỳ vọng)
      // được miễn để không teleport vật đang rơi đúng.
      const gravityMps2 = getLiveGravityMps2();
      // Vá lỗ P0-2: vật đang nâng phím/gizmo mà bị tay cầm thì hết
      // exempt ngay — buông ra là vật treo/drop bình thường, lưới phải
      // dọn được (trước đây exempt = vật đang chọn nên vật vừa buông
      // luôn được miễn, drop đóng băng treo vĩnh viễn).
      if (
        session.grab &&
        liftedByKeyboardOrGizmoRef.current?.instanceId ===
          session.grab.instanceId
      ) {
        liftedByKeyboardOrGizmoRef.current = null;
      }
      const candidates = sweep.update({
        instances,
        nowMs,
        heldInstanceId: session.grab?.instanceId ?? null,
        tightGripFresh,
        handCameraActive: handCameraEnabledRef.current,
        handCameraOffAtMs: handCameraOffAtRef.current,
        // Chỉ vật đang nâng chủ động PageUp/gizmo mới exempt — không
        // phải vật đang chọn (grab tay tự chọn vật, buông không bỏ chọn).
        exemptInstanceIds: liftedByKeyboardOrGizmoRef.current
          ? [liftedByKeyboardOrGizmoRef.current.instanceId]
          : [],
        // App chưa có tín hiệu kéo chuột riêng. Kéo chuột vật trên bàn
        // (y logic = 0 suốt lúc kéo, commit khi thả) không bị lưới đụng;
        // kéo ngang vật đang nâng phím/gizmo thì vẫn còn exempt ở trên.
        mouseDragInstanceId: null,
        dropSessions: Object.values(session.drops).map((d) => ({
          instanceId: d.instanceId,
          createdMs: d.createdMs,
          releaseHeightM: d.releaseHeightM,
          dockYM: d.dockY,
          yM: d.y,
          gravityMps2,
        })),
      });
      for (const cand of candidates) {
        const inst = instances.find((i) => i.instanceId === cand.instanceId);
        if (!inst) continue;
        const ctx = buildCtx();
        // Hỏi verdict khớp đo ngay bên dưới như đường buông thường —
        // vật trên đĩa cân/vòi nước đáp vào khớp, không xuyên xuống bàn.
        if (!handSessionRef.current.drops[cand.instanceId]) {
          ctx.dropVerdicts = queryDropVerdicts(cand.instanceId, {
            x: inst.transform.positionM[0],
            z: inst.transform.positionM[2],
            heightM: Math.max(0, inst.transform.positionM[1]),
          });
        }
        const { state, effects } = forceDropFloatingObject(
          handSessionRef.current,
          cand.instanceId,
          ctx,
        );
        handSessionRef.current = state;
        applyHandSessionEffects(effects);
        lastSafety = `ép rơi ${cand.instanceId} y=${Math.round(cand.yM * 1000)}mm đỡ=${Math.round(cand.supportYM * 1000)}mm treo ${Math.round(cand.floatingMs)}ms (${cand.reason})`;
        if (Object.keys(state.drops).length > 0 && !handDropLoopActiveRef.current) {
          handDropLoopActiveRef.current = true;
          handDropRafRef.current = requestAnimationFrame(tickHandDrop);
        }
      }
      // Số liệu chẩn đoán cho panel (5 lần/giây là đủ đọc).
      diagTick += 1;
      if (diagTick % 4 === 0) {
        const s = handSessionRef.current;
        let floating: { instanceId: string; yM: number; supportYM: number } | null = null;
        for (const inst of sceneInstancesRef.current) {
          if (!inst.visible || inst.instanceId === s.grab?.instanceId) continue;
          const supportYM = handSafetySupportYM(inst);
          if (supportYM === null) continue;
          const yM = inst.transform.positionM[1];
          if (yM > supportYM + 0.004 && (!floating || yM > floating.yM)) {
            floating = { instanceId: inst.instanceId, yM, supportYM };
          }
        }
        window.dispatchEvent(
          new CustomEvent('openlab:hand-diag-state', {
            detail: {
              appHeldId: s.grab?.instanceId ?? null,
              drops: Object.values(s.drops).map((d) => ({
                instanceId: d.instanceId,
                yM: d.y,
                dockYM: d.dockY,
                landingYM: d.landing[1],
              })),
              floating,
              lastSafety,
            },
          }),
        );
      }
    }, 50);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('openlab:hand-grip-state', onGrip);
    };
  }, [buildCtx, queryDropVerdicts, applyHandSessionEffects, tickHandDrop]);

  // Vòng 16 §1 (1b): nhận verdict thả tay vào ống đong từ LabViewport3D
  // ('openlab:hand-drop-verdict'). Ghi vào ref (không state) vì verdict
  // chỉ dùng trong vòng lặp rơi của nhánh 'release' — dispatch đồng bộ
  // nên App đọc được ngay sau khi dispatch check. Chỉ nhận verdict có
  // đủ instanceId + targetInstanceId.
  useEffect(() => {
    const handleHandDropVerdict = (e: Event) => {
      const d = (e as CustomEvent<HandDropVerdictEventDetail>).detail;
      if (
        d &&
        typeof d.instanceId === 'string' &&
        typeof d.targetInstanceId === 'string' &&
        typeof d.centreX === 'number' &&
        typeof d.centreZ === 'number' &&
        typeof d.dropHeightM === 'number'
      ) {
        handCylinderVerdictRef.current = d;
      }
    };
    window.addEventListener('openlab:hand-drop-verdict', handleHandDropVerdict);
    return () =>
      window.removeEventListener(
        'openlab:hand-drop-verdict',
        handleHandDropVerdict,
      );
  }, []);

  // Vòng 30a (GĐ5a): nhận verdict gắn lại tay từ LabViewport3D
  // ('openlab:hand-redock-verdict') — cùng mẫu verdict ống đong Vòng 16:
  // ghi vào ref, App đọc ngay sau khi dispatch 'openlab:hand-redock-check'
  // (đồng bộ, cùng tick). Chỉ nhận verdict có đủ instanceId + slot hợp lệ
  // + targetInstanceId + tâm dock + dropHeightM.
  useEffect(() => {
    const handleHandRedockVerdict = (e: Event) => {
      const d = (e as CustomEvent<HandRedockVerdict>).detail;
      if (
        d &&
        typeof d.instanceId === 'string' &&
        (d.slot === 'dispenser-outlet' ||
          d.slot === 'inside-vessel' ||
          d.slot === 'balance-pan' ||
          d.slot === 'dynamometer-hook' ||
          // Vòng 81: 'photogate-notch' (V75) thiếu trong whitelist nên
          // verdict cổng quang của tay bị nuốt lặng lẽ — bổ sung đủ slot.
          d.slot === 'photogate-notch') &&
        typeof d.targetInstanceId === 'string' &&
        typeof d.centreX === 'number' &&
        typeof d.centreZ === 'number' &&
        typeof d.dropHeightM === 'number'
      ) {
        handRedockVerdictRef.current = d;
      }
    };
    window.addEventListener('openlab:hand-redock-verdict', handleHandRedockVerdict);
    return () =>
      window.removeEventListener(
        'openlab:hand-redock-verdict',
        handleHandRedockVerdict,
      );
  }, []);

  // WCAG 2.2 AA (Vòng 6, việc 1 — tiêu chí 2.5.7): di chuyển vật đang chọn bằng
  // phím. Mũi tên = 1 cm (Shift = 10 cm), PageUp/PageDown = nâng/hạ 1 cm,
  // Enter = đặt xuống bàn. Vòng 32: dùng commitHandPosition tách trường
  // (cùng reconcile như kéo chuột, không ghi đè yaw của phiên xoay tay
  // đang chạy — xem thiết kế §1.5). Phím tắt cũ Alt+N / Ctrl+S / Ctrl+O giữ nguyên.
  useEffect(() => {
    const handleKeyMove = (e: KeyboardEvent) => {
      if (!selectedInstanceId) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const inst = scene.instances.find((i) => i.instanceId === selectedInstanceId);
      if (!inst) return;
      const step = e.shiftKey ? 0.1 : 0.01;
      const [x, y, z] = inst.transform.positionM;
      let nx = x;
      let ny = y;
      let nz = z;
      let handled = true;
      switch (e.key) {
        case 'ArrowLeft': nx = x - step; break;
        case 'ArrowRight': nx = x + step; break;
        case 'ArrowUp': nz = z - step; break;
        case 'ArrowDown': nz = z + step; break;
        case 'PageUp': ny = y + 0.01; break;
        case 'PageDown': ny = y - 0.01; break;
        case 'Enter': ny = 0; break;
        default: handled = false;
      }
      if (!handled) return;
      e.preventDefault();
      // Vòng 9 (1): di chuyển bằng phím — kẹp theo MÉP bbox vật đang chọn.
      [nx, nz] = clampToBench({
        positionM: [nx, ny, nz],
        bboxM: assetsMap.get(inst.assetId)?.geometry.boundingBoxM,
        rotationRadY: inst.transform.rotationRad[1] ?? 0,
      });
      ny = Math.max(0, Math.min(0.35, ny));
      // Vá lỗ P0-2: PageUp nâng chủ động → exempt lưới an toàn cho đúng
      // vật này; PageDown hạ về bàn / Enter đặt xuống → xóa exempt.
      // Mũi tên ngang giữ nguyên exempt (vật vẫn đang nâng chủ động).
      if (e.key === 'PageUp' && ny > HAND_SAFETY_EPS_M) {
        liftedByKeyboardOrGizmoRef.current = {
          instanceId: selectedInstanceId,
          liftedAtMs: performance.now(),
        };
      } else if (
        (e.key === 'PageDown' || e.key === 'Enter') &&
        ny <= HAND_SAFETY_EPS_M &&
        liftedByKeyboardOrGizmoRef.current?.instanceId === selectedInstanceId
      ) {
        liftedByKeyboardOrGizmoRef.current = null;
      }
      // Vòng 32 (KT-01): phím dùng commit vị trí tách trường — commit cũ
      // full-replace với yaw từ snapshot có thể ghi đè yaw mới của phiên
      // xoay tay đang chạy (cùng mẫu lỗi cơ chế 1, §1.5 thiết kế).
      commitHandPosition(selectedInstanceId, [nx, ny, nz]);
    };
    window.addEventListener('keydown', handleKeyMove);
    return () => window.removeEventListener('keydown', handleKeyMove);
  }, [selectedInstanceId, scene.instances, commitHandPosition]);

  // Real-Life Physical Lab Docking Handler (Cumulative Multi-Object Balance Weighing, Liquid Pouring, Submersion, Dynamometer & Caliper)
  const handlePhysicalDockInteraction = useCallback(
    (
      draggedInstanceId: string,
      targetInstanceId: string | null,
      slot: PhysicalDockTargetSlot,
      finalPositionM: [number, number, number],
      // Vòng 11 (b.3): chiều cao kéo vật lúc thả chuột (viewport truyền,
      // 0,21 m khi lơ lửng trên miệng bình). Không có → undefined.
      releaseHeightM?: number,
    ) => {
      const draggedInst = scene.instances.find(
        (i) => i.instanceId === draggedInstanceId,
      );
      if (!draggedInst) return;
      const draggedAsset = assetsMap.get(draggedInst.assetId);
      // Vòng 16 §1 (1c): BỎ fallback ?? 66.25 g. 66,25 g là khối lượng của
      // MỘT vật mẫu chuẩn hình trụ đặc trong catalog (status illustrative),
      // gán cho mọi vật không có referenceMass là bịa số đo. dryMassG giờ
      // có thể undefined: hai đường dispatch CYLINDER_DROP_HEAVY (chuột +
      // tay) đều yêu cầu typeof dryMassG === 'number' mới dispatch; cân
      // điện tử chỉ cộng phần nước khi không biết khối lượng khô (không
      // bịa). Thực tế cả 52 asset trong catalog đều có referenceMass số.
      const dryMassG =
        draggedAsset?.scientificProperties.referenceMass?.value;
      const draggedArch = draggedAsset?.geometry.proceduralArchetype;
      const isLiquidVessel =
        draggedArch === 'beaker-250' ||
        draggedArch === 'graduated-cylinder' ||
        draggedArch === 'erlenmeyer-flask' ||
        draggedArch === 'porcelain-dish';
      const waterMassG = isLiquidVessel
        ? draggedInst.instanceState.baseLiquidLevelMl ??
          draggedInst.instanceState.liquidLevelMl ??
          0
        : 0;
      const singleItemMassG =
        typeof dryMassG === 'number'
          ? Number((dryMassG + waterMassG).toFixed(2))
          : waterMassG;
      // 13/12/2026 P0-4: thiếu referenceVolume thật → 0 (không gán
      // 24,5 ml của vật mẫu chuẩn); các chỗ dùng (tràn bình, V2, notify)
      // khi đó không sinh số tràn/dâng bịa. specimenVolumeKnown để
      // notify không tuyên bố số ml khi chưa biết thể tích thật.
      const specimenVolumeKnown =
        draggedArch !== 'thermometer' &&
        typeof draggedAsset?.scientificProperties.referenceVolume?.value ===
          'number';
      const specimenVolumeCm3 =
        draggedArch === 'thermometer'
          ? 0
          : draggedAsset?.scientificProperties.referenceVolume?.value ?? 0;
      const specimenWidthMm = Number(
        ((draggedAsset?.geometry.boundingBoxM.width ?? 0.025) * 1000).toFixed(1),
      );

      const targetInst = targetInstanceId
        ? scene.instances.find((i) => i.instanceId === targetInstanceId)
        : null;
      const targetAsset = targetInst ? assetsMap.get(targetInst.assetId) : null;
      const targetArch = targetAsset?.geometry.proceduralArchetype;

      // Calculate liquid transfer amount if slot === 'pour-liquid'
      // Ngày 5 R1: thiếu state = Chưa đo (null) → không rót, không
      // bịa 40 ml nguồn / nửa dung tích đích.
      const sourceAvailMl = knownLiquidMl(draggedInst.instanceState);
      const targetCapMl =
        targetArch === 'overflow-can'
          ? 210
          : targetAsset?.scientificProperties.capacity?.value ?? 100;
      const targetCurBaseMl = targetInst
        ? knownLiquidMl(targetInst.instanceState)
        : null;
      const defaultPourAmt =
        targetArch === 'overflow-can' &&
        targetCurBaseMl !== null &&
        targetCurBaseMl < 210
          ? Math.min(50, 210 - targetCurBaseMl)
          : 20;
      const pourAmountMl =
        slot === 'pour-liquid' &&
        sourceAvailMl !== null &&
        targetCurBaseMl !== null
          ? planLiquidTransfer({
              sourceMl: sourceAvailMl,
              targetMl: targetCurBaseMl,
              targetCapacityMl: targetCapMl,
              requestedMl: defaultPourAmt,
              mouthOverTarget: true,
            }).pouredMl
          : 0;

      // Calculate automatic water dispensing when docking a vessel with the Water Dispenser ('dispenser-outlet')
      const isDraggingDispenser = draggedArch === 'water-dispenser';
      const dispenserPeer =
        slot === 'dispenser-outlet'
          ? isDraggingDispenser
            ? draggedInst
            : targetInst
          : null;
      const vesselPeer =
        slot === 'dispenser-outlet'
          ? isDraggingDispenser
            ? targetInst
            : draggedInst
          : null;
      const vesselPeerAsset = vesselPeer
        ? assetsMap.get(vesselPeer.assetId)
        : null;
      const vesselPeerArch = vesselPeerAsset?.geometry.proceduralArchetype;
      const vesselPeerCapMl =
        vesselPeerArch === 'overflow-can'
          ? 210
          : vesselPeerAsset?.scientificProperties.capacity?.value ?? 100;
      const vesselPeerCurBaseMl = vesselPeer
        ? knownLiquidMl(vesselPeer.instanceState)
        : null;
      const dispenserAvailMl = dispenserPeer
        ? (knownLiquidMl(dispenserPeer.instanceState) ?? 0)
        : 0;
      const desiredAutoDispenseMl =
        vesselPeerCurBaseMl === null
          ? 0
          : vesselPeerArch === 'overflow-can' && vesselPeerCurBaseMl < 210
            ? Math.max(0, 210 - vesselPeerCurBaseMl)
            : Math.max(0, Math.min(25, vesselPeerCapMl - vesselPeerCurBaseMl));
      const autoDispenseMl =
        slot === 'dispenser-outlet'
          ? Math.max(0, Math.min(desiredAutoDispenseMl, dispenserAvailMl))
          : 0;

      // Thermal reading if dragging thermometer into a vessel (P06)
      const measuredTempC =
        draggedArch === 'thermometer' && slot === 'inside-vessel'
          ? (targetArch === 'porcelain-dish' ||
              targetArch === 'distillation-flask') &&
            Boolean(targetInst?.instanceState.isHeating === true)
            ? (targetInst?.instanceState.temperatureC ??
              // Vòng 74 (§1.3 W-3): field thiếu thì đáp án là nhiệt độ
              // phòng thật, không phải 78,5 °C ghi cứng.
              getEnvironmentVariable('airTemperatureC') ??
              25.0)
            : 25.0
          : draggedInst.instanceState.temperatureC;

      const isOverflowCan = targetArch === 'overflow-can';

      // Bidirectional Vernier Caliper Measurement Docking ('caliper-jaws'):
      // Either an object is dragged into the caliper OR the caliper itself is dragged onto an object!
      const isDraggingCaliper = draggedArch === 'vernier-caliper';
      const caliperPeer =
        slot === 'caliper-jaws'
          ? isDraggingCaliper
            ? draggedInst
            : targetInst
          : null;
      const measuredPeer =
        slot === 'caliper-jaws'
          ? isDraggingCaliper
            ? targetInst
            : draggedInst
          : null;
      const measuredPeerAsset = measuredPeer
        ? assetsMap.get(measuredPeer.assetId)
        : null;
      const measuredPeerWidthMm = Number(
        Math.min(
          150,
          Math.max(
            1,
            measuredPeerAsset?.geometry.dimensions?.widthOrDiameter?.value ??
              (measuredPeerAsset?.geometry.boundingBoxM.width ?? 0.026) * 1000,
          ),
        ).toFixed(2),
      );

      const targetWasOnShelf =
        Boolean(targetInst) &&
        targetInst?.instanceState.attachmentSlot === 'shelf' &&
        slot !== 'shelf' &&
        slot !== 'bench';
      const targetBenchOrigin: [number, number, number] | null = targetInst
        ? targetWasOnShelf
          ? [
              targetArch === 'electronic-balance'
                ? -0.22
                : targetArch === 'graduated-cylinder'
                  ? 0.06
                  : targetArch === 'overflow-can'
                    ? 0.10
                    : targetArch === 'beaker-250'
                      ? 0.24
                      : targetArch === 'spring-dynamometer'
                        ? -0.14
                        : targetArch === 'alcohol-burner'
                          ? 0.00
                          : Number(
                              Math.max(
                                -0.55,
                                Math.min(0.55, targetInst.transform.positionM[0]),
                              ).toFixed(3),
                            ),
              0,
              0.08,
            ]
          : targetInst.transform.positionM
        : null;

      let effectiveFinalPosM = finalPositionM;
      if (targetWasOnShelf && targetBenchOrigin) {
        if (slot === 'balance-pan') {
          const rotY = targetInst?.transform.rotationRad[1] ?? 0;
          effectiveFinalPosM = [
            Number((targetBenchOrigin[0] - Math.sin(rotY) * 0.02).toFixed(3)),
            0.068,
            Number((targetBenchOrigin[2] - Math.cos(rotY) * 0.02).toFixed(3)),
          ];
        } else if (slot === 'inside-vessel') {
          effectiveFinalPosM = [
            targetBenchOrigin[0],
            0.016,
            targetBenchOrigin[2],
          ];
        } else if (slot === 'dynamometer-hook') {
          effectiveFinalPosM = [
            targetBenchOrigin[0],
            0.02,
            targetBenchOrigin[2],
          ];
        }
      }

      const unitScale: [number, number, number] = [1, 1, 1];
      const draftInstances: SceneInstance[] = scene.instances.map(
        (inst): SceneInstance => {
        // Case A0: Bidirectional Vernier Caliper Measurement ('caliper-jaws')
        if (slot === 'caliper-jaws' && caliperPeer && measuredPeer) {
          if (inst.instanceId === caliperPeer.instanceId) {
            const isCalOnShelf = inst.instanceState.attachmentSlot === 'shelf';
            return {
              ...inst,
              transform:
                inst.instanceId === draggedInstanceId
                  ? {
                      ...inst.transform,
                      positionM: effectiveFinalPosM,
                      displayScale: [1, 1, 1],
                    }
                  : isCalOnShelf
                    ? {
                        ...inst.transform,
                        positionM: [-0.08, 0, 0.16] as [number, number, number],
                        displayScale: [1, 1, 1],
                      }
                    : inst.transform,
              instanceState: {
                ...inst.instanceState,
                ...(isCalOnShelf
                  ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const }
                  : {}),
                jawOpeningMm: measuredPeerWidthMm,
              },
            };
          }
          if (inst.instanceId === measuredPeer.instanceId) {
            return {
              ...inst,
              transform:
                inst.instanceId === draggedInstanceId
                  ? {
                      ...inst.transform,
                      positionM: effectiveFinalPosM,
                      displayScale: [1, 1, 1],
                    }
                  : { ...inst.transform, displayScale: [1, 1, 1] },
              instanceState: {
                ...inst.instanceState,
                attachedToInstanceId: caliperPeer.instanceId,
                attachmentSlot: 'caliper-jaws' as const,
              },
            };
          }
          // Release any previous item that was clamped in this caliper's jaws so only 1 object is clamped at a time
          if (
            inst.instanceState.attachedToInstanceId === caliperPeer.instanceId &&
            inst.instanceState.attachmentSlot === 'caliper-jaws'
          ) {
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: [
                  Number((caliperPeer.transform.positionM[0] - 0.145).toFixed(3)),
                  0,
                  Number((caliperPeer.transform.positionM[2] + 0.055).toFixed(3)),
                ] as [number, number, number],
              },
              instanceState: {
                ...inst.instanceState,
                attachedToInstanceId: null,
                attachmentSlot: 'bench' as const,
              },
            };
          }
        }

        // Case A: Dispenser-Outlet Docking (either vessel dragged to dispenser OR dispenser dragged to vessel)
        if (slot === 'dispenser-outlet' && dispenserPeer && vesselPeer) {
          if (inst.instanceId === dispenserPeer.instanceId) {
            const nextDispMl = Math.max(
              0,
              Number((dispenserAvailMl - autoDispenseMl).toFixed(1)),
            );
            const isDispOnShelf = inst.instanceState.attachmentSlot === 'shelf';
            return {
              ...inst,
              transform:
                inst.instanceId === draggedInstanceId
                  ? {
                      ...inst.transform,
                      positionM: effectiveFinalPosM,
                      displayScale: [1, 1, 1],
                    }
                  : isDispOnShelf
                    ? {
                        ...inst.transform,
                        positionM: [0.35, 0, 0.08] as [number, number, number],
                        displayScale: [1, 1, 1],
                      }
                    : inst.transform,
              instanceState: {
                ...inst.instanceState,
                ...(isDispOnShelf
                  ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const }
                  : {}),
                baseLiquidLevelMl: nextDispMl,
                liquidLevelMl: nextDispMl,
                isValveOpen: autoDispenseMl > 0.1,
              },
            };
          }
          if (inst.instanceId === vesselPeer.instanceId) {
            const nextVesselMl =
              vesselPeerCurBaseMl === null
                ? inst.instanceState.baseLiquidLevelMl
                : Number((vesselPeerCurBaseMl + autoDispenseMl).toFixed(1));
            const dispRotY = dispenserPeer.transform.rotationRad[1] ?? 0;
            const dispPos = isDraggingDispenser
              ? effectiveFinalPosM
              : dispenserPeer.instanceState.attachmentSlot === 'shelf'
                ? [0.35, 0, 0.08]
                : dispenserPeer.transform.positionM;
            const dockSpoutPos: [number, number, number] = [
              Number((dispPos[0] + Math.cos(dispRotY) * 0.095).toFixed(3)),
              0,
              Number((dispPos[2] - Math.sin(dispRotY) * 0.095).toFixed(3)),
            ];
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: isDraggingDispenser ? dockSpoutPos : effectiveFinalPosM,
                displayScale: [1, 1, 1],
              },
              instanceState: {
                ...inst.instanceState,
                baseLiquidLevelMl: nextVesselMl,
                liquidLevelMl: nextVesselMl,
                overflowingVolumeMl: 0,
                attachedToInstanceId: dispenserPeer.instanceId,
                attachmentSlot: 'dispenser-outlet' as const,
              },
            };
          }
        }

        // Nếu dụng cụ cha được thảy lên Khu trưng bày ('shelf'), tách các vật con đang gắn vào nó về lại mặt bàn
        if (
          slot === 'shelf' &&
          inst.instanceState.attachedToInstanceId === draggedInstanceId
        ) {
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: [
                inst.transform.positionM[0],
                0,
                Math.max(-0.22, inst.transform.positionM[2]),
              ] as [number, number, number],
            },
            instanceState: {
              ...inst.instanceState,
              attachedToInstanceId: null,
              attachmentSlot: 'bench' as const,
            },
          };
        }

        if (inst.instanceId === draggedInstanceId) {
          const curBaseMl = knownLiquidMl(inst.instanceState);
          const nextLiquidMl =
            slot === 'pour-liquid' && curBaseMl !== null
              ? Math.max(0, curBaseMl - pourAmountMl)
              : inst.instanceState.liquidLevelMl;
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: effectiveFinalPosM,
              // Vòng 75: cổng quang dock vào khấc phải xoay theo yaw máng
              // (tia cổng vuông góc mặt máng; s = 0,50 m theo khấc).
              rotationRad: slot.startsWith('photogate-notch')
                ? [0, targetInst?.transform.rotationRad[1] ?? 0, 0]
                : inst.transform.rotationRad,
              displayScale: slot === 'shelf' ? inst.transform.displayScale : [1, 1, 1],
            },
            instanceState: {
              ...inst.instanceState,
              temperatureC: measuredTempC,
              liquidLevelMl: nextLiquidMl,
              baseLiquidLevelMl:
                slot === 'pour-liquid'
                  ? nextLiquidMl
                  : inst.instanceState.baseLiquidLevelMl,
              // If pouring liquid, on bench, or placed onto Khu trưng bày ('shelf'), clear parent attachment
              attachedToInstanceId:
                slot === 'pour-liquid' || slot === 'bench' || slot === 'shelf'
                  ? null
                  : targetInstanceId,
              attachmentSlot:
                slot === 'pour-liquid' ? 'bench' : slot, shelfSlotX: slot === 'shelf' ? effectiveFinalPosM[0] : undefined, shelfTier: slot === 'shelf' ? (effectiveFinalPosM[1] > 0.2 ? 2 : 1) : undefined, // V73: dock ghi tươi ô kệ; slot khác xóa claim
            },
          };
        }

        const instAsset = assetsMap.get(inst.assetId);
        const arch = instAsset?.geometry.proceduralArchetype;

        // Pouring target vessel receives water (updates its baseLiquidLevelMl)
        if (slot === 'pour-liquid' && inst.instanceId === targetInstanceId) {
          const nextMl = Number(((targetCurBaseMl ?? 0) + pourAmountMl).toFixed(1));
          return {
            ...inst,
            ...(targetWasOnShelf && targetBenchOrigin
              ? {
                  transform: {
                    ...inst.transform,
                    positionM: targetBenchOrigin,
                    displayScale: [1, 1, 1] as [number, number, number],
                  },
                }
              : {}),
            instanceState: {
              ...inst.instanceState,
              ...(targetWasOnShelf
                ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const }
                : {}),
              liquidLevelMl: nextMl,
              baseLiquidLevelMl: nextMl,
            },
          };
        }

        // Overflow Can activates transient spout stream ONLY while excess water (> 210.0 ml) is actively spilling
        if (
          arch === 'overflow-can' &&
          slot === 'inside-vessel' &&
          inst.instanceId === targetInstanceId &&
          draggedArch !== 'thermometer' &&
          draggedInst.instanceState.attachedToInstanceId !== targetInstanceId
        ) {
          const canCurLevelMl = knownLiquidMl(inst.instanceState) ?? 0;
          const actualSpillMl = Math.max(
            0,
            Number((canCurLevelMl + specimenVolumeCm3 - 210).toFixed(1)),
          );
          return {
            ...inst,
            ...(targetWasOnShelf && targetBenchOrigin
              ? {
                  transform: {
                    ...inst.transform,
                    positionM: targetBenchOrigin,
                    displayScale: [1, 1, 1] as [number, number, number],
                  },
                }
              : {}),
            instanceState: {
              ...inst.instanceState,
              ...(targetWasOnShelf
                ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const }
                : {}),
              isValveOpen: actualSpillMl > 0.05,
            },
          };
        }

        // Beaker catches actual overflow water exceeding 210.0 ml when a specimen is newly dropped into Overflow Can
        if (
          arch === 'beaker-250' &&
          slot === 'inside-vessel' &&
          isOverflowCan &&
          targetInst &&
          draggedArch !== 'thermometer' &&
          draggedInst.instanceState.attachedToInstanceId !== targetInstanceId
        ) {
          const ovfPos = targetBenchOrigin ?? targetInst.transform.positionM;
          const canCurLevelMl = knownLiquidMl(targetInst.instanceState) ?? 0;
          const actualSpillMl = Math.max(
            0,
            Number((canCurLevelMl + specimenVolumeCm3 - 210).toFixed(1)),
          );
          const curBeakerBase = knownLiquidMl(inst.instanceState) ?? 0;
          const nextBeakerMl = Number(
            (curBeakerBase + actualSpillMl).toFixed(1),
          );
          // Automatically position beaker right under the overflow spout (+X side of overflow can)
          // Vòng 9 (1): vị trí cốc hứng — kẹp theo MÉP bbox cốc (cả 2 phía).
          const [spillBeakerX, spillBeakerZ] = clampToBench({
            positionM: [ovfPos[0] + 0.122, 0, ovfPos[2]],
            bboxM: assetsMap.get(inst.assetId)?.geometry.boundingBoxM,
            rotationRadY: inst.transform.rotationRad[1] ?? 0,
          });
          const nextBeakerPos: [number, number, number] =
            inst.instanceState.attachmentSlot === 'balance-pan'
              ? inst.transform.positionM
              : [spillBeakerX, 0, spillBeakerZ];
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: nextBeakerPos,
              displayScale: [1, 1, 1],
            },
            instanceState: {
              ...inst.instanceState,
              attachedToInstanceId:
                inst.instanceState.attachmentSlot === 'shelf'
                  ? null
                  : inst.instanceState.attachedToInstanceId,
              attachmentSlot:
                inst.instanceState.attachmentSlot === 'shelf'
                  ? ('bench' as const)
                  : inst.instanceState.attachmentSlot,
              baseLiquidLevelMl: nextBeakerMl,
              liquidLevelMl: nextBeakerMl,
            },
          };
        }

        // Vernier Caliper jaw measurement
        if (arch === 'vernier-caliper') {
          if (slot === 'caliper-jaws' && inst.instanceId === targetInstanceId) {
            return {
              ...inst,
              ...(targetWasOnShelf && targetBenchOrigin
                ? {
                    transform: {
                      ...inst.transform,
                      positionM: targetBenchOrigin,
                      displayScale: [1, 1, 1] as [number, number, number],
                    },
                  }
                : {}),
              instanceState: {
                ...inst.instanceState,
                ...(targetWasOnShelf
                  ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const }
                  : {}),
                jawOpeningMm: specimenWidthMm,
              },
            };
          }
        }

        // Bring any other target apparatus (e.g. Electronic Balance, Graduated Cylinder, Dynamometer) down from shelf to bench
        if (targetWasOnShelf && inst.instanceId === targetInstanceId && targetBenchOrigin) {
          return {
            ...inst,
            transform: {
              ...inst.transform,
              positionM: targetBenchOrigin,
              displayScale: [1, 1, 1],
            },
            instanceState: {
              ...inst.instanceState,
              attachedToInstanceId: null,
              attachmentSlot: 'bench' as const,
            },
          };
        }

        return inst;
      });

      let reconciledInstances =
        reconcileCumulativeLabMeasurements(draftInstances);

      // C-18/C-19 (Vòng 4): cành cây vừa cắm vào bình tam giác → ghi lại mực nước
      // lúc bắt đầu làm mốc cho guard WF-14 b.3 (chỉ ghi lần đầu, không ghi đè).
      if (
        slot === 'inside-vessel' &&
        targetInstanceId &&
        (draggedAsset?.assetId === 'OL3D-EQP-TWG-0001' ||
          draggedAsset?.assetId === 'OL3D-EQP-TWG-0002')
      ) {
        const targetFlask = reconciledInstances.find(
          (i) => i.instanceId === targetInstanceId,
        );
        if (
          targetFlask &&
          assetsMap.get(targetFlask.assetId)?.geometry.proceduralArchetype ===
            'erlenmeyer-flask' &&
          typeof targetFlask.instanceState.initialLiquidLevelMl !== 'number'
        ) {
          const startMl =
            targetFlask.instanceState.baseLiquidLevelMl ??
            targetFlask.instanceState.liquidLevelMl ??
            0;
          reconciledInstances = reconciledInstances.map((i) =>
            i.instanceId === targetInstanceId
              ? {
                  ...i,
                  instanceState: {
                    ...i.instanceState,
                    initialLiquidLevelMl: startMl,
                  },
                }
              : i,
          );
        }
      }

      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        updatedAt: new Date().toISOString(),
        instances: reconciledInstances,
      }));

      // Vòng 11 (b.3) / Vòng 12 (P0): thả rơi vật nặng vào ống đong —
      // phát hiện ngộ nhận CYLINDER_DROP_HEAVY. Quãng rơi = độ cao lúc
      // thả − cao độ đáy bình (finalPositionM[1] = 0,016 m với slot
      // inside-vessel). App KHÔNG import engine nữa (import tĩnh từng
      // kéo engine + topology vào chunk chính): phát sự kiện đồng bộ,
      // LabViewport3D (chunk lazy, đã import engine) lắng nghe và
      // trigger. Dispatch đồng bộ trong cùng tick nên ngữ nghĩa giữ
      // nguyên. LỆCH THIẾT KẾ (ghi rõ, từ Vòng 11): thiết kế tính
      // dropHeightM = draggedY − rimY (cao trên miệng ống), nhưng app
      // kéo vật ở độ cao cố định 0,21 m — THẤP HƠN miệng ống 0,255 m —
      // nên công thức đó không bao giờ kích hoạt; dùng quãng rơi tới
      // đáy bình thay thế (thả chuột ở 0,21 m → rơi 0,194 m, vượt
      // ngưỡng 0,10 m). Vòng 16 §1 (1b): thả bằng tay camera GIỜ ĐÃ đi
      // qua dock này — nhánh 'release' của handleHandEvent gọi lại
      // handlePhysicalDockInteraction khi có verdict, nên lần dispatch
      // này cũng là lần dispatch lại sau trigger tay (vô hại nhờ
      // tryTriggerMisconceptionOnce 1 lần/mount).
      // Vòng 16 §1 (1c): chỉ dispatch khi có referenceMass thật —
      // không bịa 66,25 g cho vật không có khối lượng.
      if (
        slot === 'inside-vessel' &&
        targetArch === 'graduated-cylinder' &&
        draggedAsset?.kind === 'specimen' &&
        draggedInst.instanceState.attachedToInstanceId !== targetInstanceId &&
        typeof releaseHeightM === 'number' &&
        Number.isFinite(releaseHeightM) &&
        typeof dryMassG === 'number' &&
        Number.isFinite(dryMassG)
      ) {
        const dropHeightM = releaseHeightM - finalPositionM[1];
        window.dispatchEvent(
          new CustomEvent('openlab:cylinder-drop-check', {
            detail: {
              dryMassG,
              dropHeightM,
              slot,
              targetArch,
              kind: draggedAsset?.kind,
              isNewDock:
                draggedInst.instanceState.attachedToInstanceId !==
                targetInstanceId,
            },
          }),
        );
      }

      // Cập nhật Assembly Graph theo chuẩn RWSS v1.1.1 (ASM-03, ASM-09, ASM-10, ASM-17)
      if (slot === 'bench' || slot === 'shelf' || slot === 'pour-liquid') {
        assemblyGraph.detach(draggedInstanceId);
      } else if (targetInstanceId) {
        let targetConnId = 'CONN_BALANCE_PAN';
        let relType: AssemblyRelationType = 'mechanical_dock';
        if (slot === 'balance-pan') {
          targetConnId = 'CONN_BALANCE_PAN';
          relType = 'mechanical_dock';
        } else if (slot === 'inside-vessel') {
          relType = 'submersion';
          if (targetArch === 'graduated-cylinder') targetConnId = 'CONN_CYLINDER_APERTURE';
          else if (targetArch === 'overflow-can') targetConnId = 'CONN_OVERFLOW_CAN_APERTURE';
          else targetConnId = 'CONN_BEAKER_RIM';
        } else if (slot === 'dispenser-outlet') {
          targetConnId = 'CONN_WATER_DISPENSER_SPOUT';
          relType = 'fluid_coupling';
        } else if (slot === 'dynamometer-hook') {
          targetConnId = 'CONN_SPRING_DYNO_HOOK';
          relType = 'mechanical_dock';
        } else if (slot === 'caliper-jaws') {
          targetConnId = 'CONN_VERNIER_CALIPER_JAWS';
          relType = 'mechanical_dock';
        } else if (slot === 'optical-bench-rail') {
          targetConnId = 'CONN_OPTICAL_BENCH_RAIL';
          relType = 'optical_alignment';
        } else if (slot.startsWith('photogate-')) {
          // Vòng 75: gắn cơ học cổng/bi vào máng nghiêng.
          targetConnId = 'CONN_PHOTOGATE_TRACK_NOTCH';
          relType = 'mechanical_dock';
        }
        assemblyGraph.attach(
          draggedInstanceId,
          `CONN_${(draggedArch || 'SPECIMEN').toUpperCase().replace(/-/g, '_')}_MATE`,
          targetInstanceId,
          targetConnId,
          relType,
          finalPositionM,
          [0, 0, 0],
          { slot },
        );
      }

      // Sync student data table & toast notifications with the reconciled cumulative values
      const activeBalance = reconciledInstances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'electronic-balance',
      );
      if (activeBalance) {
        const netMassG = Math.max(
          0,
          (activeBalance.instanceState.measuredMassG ?? 0) -
            (activeBalance.instanceState.tareOffsetG ?? 0),
        );
        if (netMassG > 0) {
          setMeasuredMassG(Number(netMassG.toFixed(2)));
        }
      }

      if (slot === 'balance-pan' && targetInstanceId) {
        const updatedBalance = reconciledInstances.find(
          (i) => i.instanceId === targetInstanceId,
        );
        const itemsOnPanCount = reconciledInstances.filter(
          (i) =>
            i.visible &&
            i.instanceState.attachedToInstanceId === targetInstanceId &&
            i.instanceState.attachmentSlot === 'balance-pan',
        ).length;
        const rawTotalG = updatedBalance?.instanceState.measuredMassG ?? singleItemMassG;
        const tareG = updatedBalance?.instanceState.tareOffsetG ?? 0;
        const netDisplayG = Math.max(0, rawTotalG - tareG);

        if (studentGuidedStep < 2) setStudentGuidedStep(2);
        labSoundEngine.play('scale-place', {
          value: netDisplayG,
          fillRatio: Math.min(1, netDisplayG / 500),
        });
        notify(
          itemsOnPanCount > 1
            ? `Đã đặt thêm "${draggedInst.customLabel || draggedAsset?.name.vi}" (+${singleItemMassG.toFixed(2)} g) lên Cân điện tử → Tổng ${itemsOnPanCount} vật: m = ${netDisplayG.toFixed(2)} g`
            : `Đã đặt "${draggedInst.customLabel || draggedAsset?.name.vi}" lên Cân điện tử: m = ${netDisplayG.toFixed(2)} g`,
          'success',
        );
      } else if (
        draggedInst.instanceState.attachmentSlot === 'balance-pan' &&
        slot !== 'balance-pan'
      ) {
        const prevBalanceId = draggedInst.instanceState.attachedToInstanceId;
        const updatedBalance = reconciledInstances.find(
          (i) => i.instanceId === prevBalanceId,
        );
        const remainingG = Math.max(
          0,
          (updatedBalance?.instanceState.measuredMassG ?? 0) -
            (updatedBalance?.instanceState.tareOffsetG ?? 0),
        );
        labSoundEngine.play('wood-place', { intensity: 0.85 });
        notify(
          `Đã lấy "${draggedInst.customLabel || draggedAsset?.name.vi}" (-${singleItemMassG.toFixed(2)} g) khỏi đĩa cân → Khối lượng còn lại trên cân: ${remainingG.toFixed(2)} g`,
          'info',
        );
      } else if (slot === 'dispenser-outlet' && dispenserPeer && vesselPeer) {
        const newVesselMl = Number(
          ((vesselPeerCurBaseMl ?? 0) + autoDispenseMl).toFixed(1),
        );
        if (vesselPeerArch === 'graduated-cylinder') {
          setInitialVolumeCm3(newVesselMl);
        }
        if (autoDispenseMl > 0.1) {
          const dispId = dispenserPeer.instanceId;
          window.setTimeout(() => {
            setScene((prev) => ({
              ...prev,
              instances: prev.instances.map((item) =>
                item.instanceId === dispId
                  ? {
                      ...item,
                      instanceState: {
                        ...item.instanceState,
                        isValveOpen: false,
                      },
                    }
                  : item,
              ),
            }));
          }, 1150);
          labSoundEngine.play('water-pour', {
            fillRatio: Math.min(1, newVesselMl / Math.max(10, vesselPeerCapMl)),
            intensity: 1,
          });
          notify(
            `Đã đặt "${vesselPeer.customLabel || vesselPeerAsset?.name.vi}" vào khay hứng vòi Bình cấp nước và xả +${autoDispenseMl.toFixed(1)} ml (Mực nước: ${newVesselMl.toFixed(1)} / ${vesselPeerCapMl} ml).`,
            'success',
          );
        } else {
          labSoundEngine.play('glass-clink', { intensity: 0.7 });
          notify(
            `Đã đặt "${vesselPeer.customLabel || vesselPeerAsset?.name.vi}" dưới vòi Bình cấp nước (Hiện tại: ${newVesselMl.toFixed(1)} / ${vesselPeerCapMl} ml).`,
            'info',
          );
        }
      } else if (slot === 'pour-liquid') {
        if (pourAmountMl > 0) {
          const updatedTarget = reconciledInstances.find(
            (i) => i.instanceId === targetInstanceId,
          );
          const newTargetMl =
            updatedTarget?.instanceState.liquidLevelMl ??
            (targetCurBaseMl ?? 0) + pourAmountMl;
          if (targetArch === 'graduated-cylinder') {
            setInitialVolumeCm3(Number(newTargetMl.toFixed(1)));
          }
          const capVal =
            targetArch === 'overflow-can'
              ? 210
              : targetAsset?.scientificProperties.capacity?.value ?? 100;
          labSoundEngine.play('water-pour', {
            fillRatio: Math.min(1, newTargetMl / Math.max(10, capVal)),
            intensity: 1,
          });
          notify(
            `Đã nghiêng rót +${pourAmountMl.toFixed(1)} ml nước từ ${draggedAsset?.name.vi} sang ${targetAsset?.name.vi} (Mực nước mới: ${newTargetMl.toFixed(1)} ml).`,
            'success',
          );
        } else {
          labSoundEngine.play('glass-clink', { intensity: 0.7 });
          notify(
            `${targetAsset?.name.vi} đã đầy hoặc bình nguồn đã hết nước.`,
            'warning',
          );
        }
      } else if (slot === 'inside-vessel') {
        if (draggedArch === 'thermometer') {
          labSoundEngine.play('probe-measure', {
            value: measuredTempC ?? 25,
          });
          notify(
            `Nhiệt kế rượu đo nhiệt độ tại ${targetAsset?.name.vi}: T = ${(measuredTempC ?? 25).toFixed(1)} °C`,
            'success',
          );
        } else {
          const updatedVessel = reconciledInstances.find(
            (i) => i.instanceId === targetInstanceId,
          );
          const nextV2 =
            updatedVessel?.instanceState.liquidLevelMl ??
            initialVolumeCm3 + specimenVolumeCm3;
          const baseV1 =
            updatedVessel?.instanceState.baseLiquidLevelMl ?? initialVolumeCm3;
          setFinalVolumeCm3(Number(nextV2.toFixed(1)));
          if (studentGuidedStep < 3) setStudentGuidedStep(3);
          const isOverflowCan =
            targetAsset?.geometry.proceduralArchetype === 'overflow-can';
          if (isOverflowCan && targetInstanceId) {
            window.setTimeout(() => {
              setScene((prev) => ({
                ...prev,
                instances: prev.instances.map((item) =>
                  item.instanceId === targetInstanceId
                    ? {
                        ...item,
                        instanceState: {
                          ...item.instanceState,
                          isValveOpen: false,
                        },
                      }
                    : item,
                ),
              }));
            }, 1350);
          }
          labSoundEngine.play(
            isOverflowCan ? 'water-overflow' : 'water-splash',
            {
              fillRatio: Math.min(1, nextV2 / 100),
              intensity: 1,
            },
          );
          notify(
            isOverflowCan
              ? specimenVolumeKnown
                ? `Đã thả ngập vật vào Bình tràn: ${specimenVolumeCm3.toFixed(1)} ml nước tràn qua vòi chảy sang Cốc thủy tinh!`
                : 'Đã thả ngập vật vào Bình tràn.'
              : `Đã nhúng ngập vật rắn: Mực nước dâng lên V₂ = ${nextV2.toFixed(1)} cm³ (Tổng ΔV = +${(nextV2 - baseV1).toFixed(1)} cm³)`,
            'success',
          );
        }
      } else if (slot === 'dynamometer-hook') {
        const updatedDyn = reconciledInstances.find(
          (i) => i.instanceId === targetInstanceId,
        );
        const totalForceN = updatedDyn?.instanceState.springExtensionN ?? 0;
        labSoundEngine.play('spring-stretch', { value: totalForceN });
        notify(
          `Đã treo vật vào Lực kế lò xo: Tổng trọng lượng P = ${totalForceN.toFixed(2)} N`,
          'success',
        );
      } else if (slot === 'caliper-jaws') {
        const finalWidthMm = measuredPeer ? measuredPeerWidthMm : specimenWidthMm;
        const mainMm = Math.floor(finalWidthMm + 1e-6);
        const vernierMm = Math.max(0, Number((finalWidthMm - mainMm).toFixed(2)));
        const kTick = Math.round(vernierMm / 0.02);
        const itemLabel =
          measuredPeer?.customLabel ||
          measuredPeerAsset?.name.vi ||
          draggedInst.customLabel ||
          draggedAsset?.name.vi ||
          'vật mẫu';
        labSoundEngine.play('caliper-slide', { value: finalWidthMm });
        notify(
          `📏 Thước cặp du xích kẹp đo "${itemLabel}": d = ${finalWidthMm.toFixed(2)} mm (Thước chính ${mainMm} mm + Du xích ${vernierMm.toFixed(2)} mm, vạch trùng k = ${kTick})`,
          'success',
        );
      } else if (slot === 'optical-bench-rail') {
        const updatedRider = reconciledInstances.find(
          (i) => i.instanceId === draggedInstanceId,
        );
        const railCm = updatedRider?.instanceState.railCoordCm ?? 0;
        const dCm = updatedRider?.instanceState.objectDistanceDCm ?? 20;
        const dPrimeCm = updatedRider?.instanceState.projectedImageDPrimeCm ?? 20;
        labSoundEngine.play('mechanical-click', { value: Math.abs(railCm) });
        notify(
          `🔬 Đã lắp "${draggedInst.customLabel || draggedAsset?.name.vi}" lên ray Giá quang học tại vạch x = ${railCm >= 0 ? '+' : ''}${railCm.toFixed(1)} cm (d = ${dCm.toFixed(1)} cm, d' = ${Math.abs(dPrimeCm) > 900 ? '∞' : `${dPrimeCm.toFixed(1)} cm`}).`,
          'success',
        );
      } else if (slot === 'shelf') {
        labSoundEngine.play('wood-place', { intensity: 0.7 });
        notify(
          `✨ Đã đưa "${draggedInst.customLabel || draggedAsset?.name.vi}" vào Khu trưng bày (Cất khỏi mặt bàn thực hành).`,
          'info',
        );
      } else {
        labSoundEngine.play(
          draggedAsset?.materialCategory === 'borosilicate-glass'
            ? 'glass-clink'
            : 'wood-place',
          { intensity: 0.75 },
        );
        if (draggedInst.instanceState.attachmentSlot === 'shelf') {
          notify(
            `Đã lấy "${draggedInst.customLabel || draggedAsset?.name.vi}" từ Khu trưng bày xuống mặt bàn thực hành.`,
            'success',
          );
        }
      }
    },
    [
      scene.instances,
      assetsMap,
      initialVolumeCm3,
      studentGuidedStep,
      reconcileCumulativeLabMeasurements,
      notify,
    ],
  );

  // Vòng 16 §1 (1b): gán ref cho nhánh 'release' của handleHandEvent dùng
  // (landing parity — dock vật thả tay vào ống). Gán trong lúc render như
  // onPhysicalDockRef trong LabViewport3D; ref luôn giữ bản mới nhất vì
  // handlePhysicalDockInteraction là useCallback phụ thuộc scene.instances.
  handlePhysicalDockInteractionRef.current = handlePhysicalDockInteraction;

  // Quick helper: automatically place specimen onto Electronic Balance pan (respects 360° balance rotation)
  const handleQuickWeighSpecimen = useCallback(() => {
    const specimen = scene.instances.find((i) => {
      const a = assetsMap.get(i.assetId);
      return (
        a?.geometry.proceduralArchetype === 'solid-cylinder' ||
        a?.geometry.proceduralArchetype === 'solid-block' ||
        a?.geometry.proceduralArchetype === 'solid-sphere'
      );
    });
    const balance = scene.instances.find(
      (i) =>
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
        'electronic-balance',
    );
    if (!specimen || !balance) return;

    const balanceBenchPos: [number, number, number] =
      balance.instanceState.attachmentSlot === 'shelf'
        ? [-0.22, 0, 0.08]
        : balance.transform.positionM;
    const rotY = balance.transform.rotationRad[1] ?? 0;
    const targetPos: [number, number, number] = [
      Number((balanceBenchPos[0] - Math.sin(rotY) * 0.02).toFixed(3)),
      0.068,
      Number((balanceBenchPos[2] - Math.cos(rotY) * 0.02).toFixed(3)),
    ];
    setSelectedInstanceId(specimen.instanceId);
    handlePhysicalDockInteraction(
      specimen.instanceId,
      balance.instanceId,
      'balance-pan',
      targetPos,
    );
  }, [scene.instances, assetsMap, handlePhysicalDockInteraction]);

  // Quick helper: automatically submerge specimen into the 100 ml Graduated Cylinder
  const handleQuickSubmergeSpecimen = useCallback(() => {
    const specimen = scene.instances.find((i) => {
      const a = assetsMap.get(i.assetId);
      return (
        a?.geometry.proceduralArchetype === 'solid-cylinder' ||
        a?.geometry.proceduralArchetype === 'solid-block' ||
        a?.geometry.proceduralArchetype === 'solid-sphere'
      );
    });
    const cylinder = scene.instances.find(
      (i) =>
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
        'graduated-cylinder',
    );
    if (!specimen || !cylinder) return;

    const cylBenchPos: [number, number, number] =
      cylinder.instanceState.attachmentSlot === 'shelf'
        ? [0.06, 0, 0.08]
        : cylinder.transform.positionM;
    const targetPos: [number, number, number] = [
      cylBenchPos[0],
      0.016,
      cylBenchPos[2],
    ];
    setSelectedInstanceId(specimen.instanceId);
    handlePhysicalDockInteraction(
      specimen.instanceId,
      cylinder.instanceId,
      'inside-vessel',
      targetPos,
    );
  }, [scene.instances, assetsMap, handlePhysicalDockInteraction]);

  const handleQuickLabActionRef = useRef<(action: QuickLabActionType, instanceId: string) => void>(() => {});

  // Guided Step Change Handler
  const handleChangeStudentGuidedStep = useCallback(
    (nextStep: StudentGuidedStepNumber) => {
      setStudentGuidedStep(nextStep);
      labSoundEngine.play('step-complete', 0.85);

      const expId = activeExperiment.experimentId;
      const isDensity =
        expId === 'OL3D-EXP-DENSITY-SOLID-0001' ||
        expId === 'OL3D-EXP-DENSITY-0001';
      const isOptics = expId === 'OL3D-EXP-OPTICS-LENS-0001';
      const isDisplacement = expId === 'OL3D-EXP-DISPLACEMENT-0001';
      const isThermal = expId === 'OL3D-EXP-THERMAL-BOIL-0001';

      if (isDensity) {
        if (nextStep === 1) {
          handlePlaceAllRequiredForExperiment();
        } else if (nextStep === 2) {
          handleQuickWeighSpecimen();
        } else if (nextStep === 3) {
          handleQuickSubmergeSpecimen();
        } else if (nextStep === 4 || nextStep === 5) {
          if (measuredMassG !== null && finalVolumeCm3 !== null) {
            const v = finalVolumeCm3 - initialVolumeCm3;
            const rho = (measuredMassG / Math.max(0.1, v)).toFixed(2);
            // Vòng 7 (E): lan truyền GUM gián tiếp ρ = m/V (JCGM 100:2008
            // §5.1.2). U(V) gộp 2 lần đọc ống đong ≈ 1,41 ml; U_m = ±0,03 g.
            // Thiếu m/V hợp lệ → không thêm câu độ không đảm bảo, không bịa số.
            const rhoGum = IsoGUMMetrologyEngine.propagateDensityUncertainty(
              measuredMassG,
              v,
            );
            const gumClause = rhoGum
              ? ` Độ không đảm bảo đo (GUM): $\\rho = ${rhoGum.value.toFixed(2)} \\pm ${rhoGum.roundedU95.toFixed(2)}\\,\\text{g/cm}^3\\ (k = 2)$.`
              : '';
            notify(
              `Khối lượng riêng thực nghiệm: $\\rho = \\frac{m}{V} = \\frac{${measuredMassG}}{${v.toFixed(1)}} = ${rho}\\,\\text{g/cm}^3$.${gumClause}`,
              'success',
            );
          }
        }
      } else if (isOptics) {
        if (nextStep === 1) {
          handlePlaceAllRequiredForExperiment();
        } else if (nextStep === 2) {
          handleQuickLabActionRef.current('assemble-optical-bench', selectedInstanceId ?? '');
        } else if (nextStep === 3) {
          notify(
            'Ảnh thật chữ F trên màn đạt độ sắc nét cao nhất ($d\' = 20.0\\,\\text{cm},\\ d = 20.0\\,\\text{cm},\\ f = 10.0\\,\\text{cm}$).',
            'success',
          );
        } else if (nextStep === 4) {
          notify(
            'Khảo sát ảnh ảo: Khi dịch vật vào trong khoảng tiêu cự ($d < f = 10\\,\\text{cm}$), ảnh chữ F cùng chiều, lớn hơn vật ($k > 0$).',
            'info',
          );
        }
      } else if (isDisplacement) {
        if (nextStep === 1) {
          handlePlaceAllRequiredForExperiment();
        } else if (nextStep === 2) {
          const dyn = scene.instances.find(
            (i) => assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'spring-dynamometer',
          );
          const sp = scene.instances.find((i) => {
            const a = assetsMap.get(i.assetId);
            return a?.geometry.proceduralArchetype === 'solid-cylinder' || a?.kind === 'specimen';
          });
          if (dyn && sp) {
            const dynPos: [number, number, number] =
              dyn.instanceState.attachmentSlot === 'shelf' ? [-0.14, 0, 0.08] : dyn.transform.positionM;
            handlePhysicalDockInteraction(
              sp.instanceId,
              dyn.instanceId,
              'dynamometer-hook',
              [dynPos[0], 0.02, dynPos[2]],
            );
          }
          // 13/12/2026 P0-4: P tính từ referenceMass THẬT của chính vật
          // vừa móc (cùng công thức m·g của liveArchimedesParams và
          // springExtensionN — state chưa cập nhật nên không đọc
          // liveArchimedesParams ở đây); thiếu khối lượng thật thì
          // notify không kèm số, không ghi cứng 0,65 N.
          const spMassGStep2 =
            sp && assetsMap.get(sp.assetId)?.scientificProperties.referenceMass?.value;
          notify(
            typeof spMassGStep2 === 'number' && Number.isFinite(spMassGStep2) && spMassGStep2 > 0
              ? `Lực kế lò xo 5 N đo trọng lượng vật trong không khí: $P = ${(spMassGStep2 * (getGravityMps2() / 1000)).toFixed(2)}\\,\\text{N}$.`
              : 'Lực kế lò xo 5 N đo trọng lượng vật trong không khí — đọc số chỉ trên lực kế.',
            'info',
          );
        } else if (nextStep === 3) {
          const ovf = scene.instances.find(
            (i) => assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'overflow-can',
          );
          const sp = scene.instances.find((i) => {
            const a = assetsMap.get(i.assetId);
            return a?.geometry.proceduralArchetype === 'solid-cylinder' || a?.kind === 'specimen';
          });
          if (ovf && sp) {
            const ovfPos: [number, number, number] =
              ovf.instanceState.attachmentSlot === 'shelf' ? [0.10, 0, 0.08] : ovf.transform.positionM;
            handlePhysicalDockInteraction(
              sp.instanceId,
              ovf.instanceId,
              'inside-vessel',
              [ovfPos[0], 0.016, ovfPos[2]],
            );
          }
          // 13/12/2026 P0-4: P/F/F_A/V từ khối lượng + thể tích THẬT
          // của chính vật vừa nhúng (P = m·g, F = P − ρgV — cùng cơ sở
          // liveArchimedesParams; state chưa cập nhật nên tính tại đây).
          // Thiếu số thật thì notify không kèm số, không ghi cứng
          // 0,65/0,41/0,24/24,5. Vòng 9 (4): F_A kèm ±U GUM như trước.
          const spAssetStep3 = sp ? assetsMap.get(sp.assetId) : undefined;
          const spMassGStep3 = spAssetStep3?.scientificProperties.referenceMass?.value;
          const spVolMlStep3 = spAssetStep3?.scientificProperties.referenceVolume?.value;
          if (
            typeof spMassGStep3 === 'number' && Number.isFinite(spMassGStep3) && spMassGStep3 > 0 &&
            typeof spVolMlStep3 === 'number' && Number.isFinite(spVolMlStep3) && spVolMlStep3 > 0
          ) {
            const pAirStep3 = Number((spMassGStep3 * (getGravityMps2() / 1000)).toFixed(2));
            const fSubStep3 = Number(
              Math.max(0, pAirStep3 - spVolMlStep3 * (getGravityMps2() / 1000)).toFixed(2),
            );
            const faStep3 = Number((pAirStep3 - fSubStep3).toFixed(2));
            const faGumStep3 = IsoGUMMetrologyEngine.propagateArchimedesUncertainty(pAirStep3, fSubStep3);
            const faUncLatex = faGumStep3 ? ` \\pm ${faGumStep3.roundedU95.toFixed(2)}` : '';
            notify(`Lực đẩy Archimedes: $F_A = P - F = ${pAirStep3.toFixed(2)} - ${fSubStep3.toFixed(2)} = ${faStep3.toFixed(2)}${faUncLatex}\\,\\text{N}$ ($V = ${spVolMlStep3.toFixed(1)}\\,\\text{mL}$).`, 'success');
          } else {
            notify('Lực đẩy Archimedes: $F_A = P - F$ — đọc số chỉ trên lực kế và thể tích nước tràn hứng được.', 'success');
          }
        }
      } else if (isThermal) {
        const placeThermalBenchIfOnShelf = (
          list: SceneInstance[],
          mode: 'ambient' | 'heating' | 'boiling',
        ): SceneInstance[] => {
          const beakerInst = list.find(
            (x) => assetsMap.get(x.assetId)?.geometry.proceduralArchetype === 'beaker-250',
          );
          return reconcileCumulativeLabMeasurements(
            list.map((i) => {
              const a = assetsMap.get(i.assetId)?.geometry.proceduralArchetype;
              const offShelf = i.instanceState.attachmentSlot === 'shelf';
              // Vòng 74 (§1.4, sửa C-1): mode 'heating'/'boiling' đặt
              // stack coupled vô điều kiện — lưới [0.13, 0, 0.08], đèn
              // dưới vòng cùng XZ, đáy cốc trên mặt lưới y = 0,093
              // (GAUZE_SURFACE_Y_M) → d tâm lửa (0,084, QĐ-49) → đáy
              // cốc = 0,009 m, P ≈ 207 W > tổn hao sôi 123,75 W nên
              // solver duy trì sôi, preset 'boiling' không tự tắt.
              // Mode 'ambient' giữ hành vi cũ.
              const coupled = mode !== 'ambient';
              if (a === 'wire-gauze') {
                if (!coupled) return i;
                return {
                  ...i,
                  transform: { ...i.transform, positionM: [0.13, 0, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] },
                  instanceState: {
                    ...i.instanceState,
                    attachedToInstanceId: null,
                    attachmentSlot: 'bench' as const,
                  },
                };
              }
              if (a === 'alcohol-burner') {
                return {
                  ...i,
                  transform: coupled
                    ? { ...i.transform, positionM: [0.13, 0, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] }
                    : offShelf
                      ? { ...i.transform, positionM: [0.0, 0, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] }
                      : i.transform,
                  instanceState: {
                    ...i.instanceState,
                    ...(coupled || offShelf ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const } : {}),
                    isFlameLit: mode !== 'ambient',
                    isHeating: mode !== 'ambient',
                  },
                };
              }
              if (a === 'beaker-250') {
                return {
                  ...i,
                  transform: coupled
                    ? { ...i.transform, positionM: [0.13, 0.093, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] }
                    : offShelf
                      ? { ...i.transform, positionM: [0.13, 0, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] }
                      : i.transform,
                  instanceState: {
                    ...i.instanceState,
                    ...(coupled || offShelf ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const } : {}),
                    liquidLevelMl: i.instanceState.liquidLevelMl ?? 100,
                    baseLiquidLevelMl: i.instanceState.baseLiquidLevelMl ?? 100,
                    // 'boiling' 100,0 là điều kiện đầu của demo — động
                    // học sau đó do solver tick quyết (dời cốc thì nguội dần).
                    temperatureC:
                      mode === 'ambient'
                        ? 25.0
                        : mode === 'boiling'
                          ? 100.0
                          : i.instanceState.temperatureC ?? 25.0,
                  },
                };
              }
              if (a === 'thermometer') {
                const bx = beakerInst
                  ? beakerInst.instanceState.attachmentSlot === 'shelf'
                    ? 0.13
                    : beakerInst.transform.positionM[0]
                  : 0.13;
                const bz = beakerInst
                  ? beakerInst.instanceState.attachmentSlot === 'shelf'
                    ? 0.08
                    : beakerInst.transform.positionM[2]
                  : 0.08;
                return {
                  ...i,
                  transform: coupled
                    ? { ...i.transform, positionM: [0.13, 0.128, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] }
                    : offShelf
                      ? { ...i.transform, positionM: [bx, 0.035, bz] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] }
                      : i.transform,
                  instanceState: {
                    ...i.instanceState,
                    ...(beakerInst
                      ? { attachedToInstanceId: beakerInst.instanceId, attachmentSlot: 'inside-vessel' as const }
                      : offShelf
                        ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const }
                        : {}),
                    temperatureC:
                      mode === 'ambient'
                        ? 25.0
                        : mode === 'boiling'
                          ? 100.0
                          : i.instanceState.temperatureC ?? 25.0,
                  },
                };
              }
              if (a === 'digital-stopwatch' && offShelf) {
                return {
                  ...i,
                  transform: {
                    ...i.transform,
                    positionM: [0.28, 0, 0.08] as [number, number, number],
                    displayScale: [1, 1, 1] as [number, number, number],
                  },
                  instanceState: {
                    ...i.instanceState,
                    attachedToInstanceId: null,
                    attachmentSlot: 'bench' as const,
                    // Vòng 15 (A.0): đặt đồng hồ từ kệ xuống KHÔNG tự bật và
                    // reset về 0 — trước đây preset 'heating' tự bật đồng hồ
                    // nên WF-11 s3d có thể pass bằng số do preset bấm, không
                    // phải đun thật. Học sinh phải bấm Bắt đầu bằng tay.
                    isTimerRunning: false,
                    recordedTimeS: 0,
                  },
                };
              }
              return i;
            }),
          );
        };

        if (nextStep === 1) {
          handlePlaceAllRequiredForExperiment();
        } else if (nextStep === 2) {
          setScene((prev) => ({
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: placeThermalBenchIfOnShelf(prev.instances, 'ambient'),
          }));
          labSoundEngine.play('probe-measure', { value: 25 });
          notify(
            'Nhiệt độ ban đầu của 100 mL nước: $T_1 = 25{,}0^\\circ\\text{C}$ (ĐCNN nhiệt kế: $1{,}0^\\circ\\text{C}$).',
            'info',
          );
        } else if (nextStep === 3) {
          setScene((prev) => ({
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: placeThermalBenchIfOnShelf(prev.instances, 'heating'),
          }));
          labSoundEngine.play('burner-ignite');
          notify(
            'Đã châm lửa đèn cồn: Công suất nhiệt truyền vào nước $P_{\\text{toa}} \\approx 250\\text{ W}$, nhiệt độ đang tăng dần.',
            'warning',
          );
        } else if (nextStep === 4) {
          setScene((prev) => ({
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: placeThermalBenchIfOnShelf(prev.instances, 'boiling'),
          }));
          labSoundEngine.play('water-boil-rumble');
          notify(
            'Nước đạt nhiệt độ sôi ổn định tại $T_{\\text{soi}} = 100{,}0^\\circ\\text{C}$ (ở 1 atm). Nhiệt lượng thu vào: $Q = m \\cdot c \\cdot \\Delta T = 0{,}10 \\cdot 4184 \\cdot (100 - 25) = 31380\\text{ J}$.',
            'success',
          );
        }
      }
    },
    [
      activeExperiment.experimentId,
      assetsMap,
      scene.instances,
      handlePhysicalDockInteraction,
      handleQuickWeighSpecimen,
      handleQuickSubmergeSpecimen,
      handlePlaceAllRequiredForExperiment,
      reconcileCumulativeLabMeasurements,
      selectedInstanceId,
      measuredMassG,
      finalVolumeCm3,
      initialVolumeCm3,
      notify,
    ],
  );

  // Quick Thermal Actions (Burner Toggle & Cool Water)
  const handleQuickToggleBurnerFlame = useCallback(() => {
    // Vòng 62 (§2.2 điểm gắn 2): bấm nút DOM châm lửa bằng chuột thật → +1.
    // (Tap tay-3D đi đường CustomEvent, không có pointerdown trước đó nên
    // không bị đếm; lần bấm bị guard từ chối vẫn đếm — học sinh đã dùng chuột
    // để thao tác nút workflow, xem doc V62 §7.)
    recordMouseInterventionIfRealMouse('dom-control');
    const curBurner = scene.instances.find(
      (i) => assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'alcohol-burner',
    );
    const nextLit = !Boolean(curBurner?.instanceState.isFlameLit || curBurner?.instanceState.isHeating);
    // Vòng 62 (D-1/D-3): guard thứ tự ở tầng hành động — chỉ khi WF-11
    // đang chạy VÀ đang châm lửa (nextLit === true). Tắt lửa không bao giờ
    // bị chặn (dập lửa là hành động an toàn). Fail → notify lý do đầu tiên
    // + return: không lật lửa, không tự đặt đồ (tác dụng phụ §1.2 không
    // kích hoạt trên đường WF-11). Ngoài WF-11 giữ nguyên hành vi cũ.
    // Q1 đã ký ở Phiên 20: đèn cháy TRƯỚC khi bắt đầu WF-11 thì pass theo
    // trạng thái (caveat ghi ở doc V62 §7). Đọc id qua kho mirror
    // (activeWorkflowStore — engine ghi; App không import engine để khỏi
    // kéo dataset workflow vào chunk chính).
    if (nextLit && getActiveWorkflowId() === 'WF-11') {
      const stack = checkWf11HeatingStack(scene.instances);
      if (!stack.ok) {
        // Vòng 63 (QĐ-36(f)): đếm tap bị từ chối + key lý do đầu tiên cho
        // M8 (đọc bằng script) — hành vi học sinh thấy không đổi.
        recordWf11TapRejection(stack.reasonKey);
        notify(`${stack.reasonVi} — ${stack.hintVi}`, 'error');
        return;
      }
    }
    setScene((prev) => {
      const beakerInst = prev.instances.find(
        (x) => assetsMap.get(x.assetId)?.geometry.proceduralArchetype === 'beaker-250',
      );
      const nextList = prev.instances.map((item) => {
        const a = assetsMap.get(item.assetId)?.geometry.proceduralArchetype;
        const offShelf = item.instanceState.attachmentSlot === 'shelf';
        if (a === 'alcohol-burner') {
          return {
            ...item,
            transform: offShelf
              ? { ...item.transform, positionM: [0.0, 0, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] }
              : item.transform,
            instanceState: {
              ...item.instanceState,
              ...(offShelf ? { attachedToInstanceId: null, attachmentSlot: 'bench' as const } : {}),
              isFlameLit: nextLit,
              isHeating: nextLit,
            },
          };
        }
        if (nextLit && a === 'beaker-250' && offShelf) {
          return {
            ...item,
            transform: { ...item.transform, positionM: [0.13, 0, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] },
            instanceState: {
              ...item.instanceState,
              attachedToInstanceId: null,
              attachmentSlot: 'bench' as const,
              liquidLevelMl: item.instanceState.liquidLevelMl ?? 100,
              baseLiquidLevelMl: item.instanceState.baseLiquidLevelMl ?? 100,
            },
          };
        }
        if (nextLit && a === 'thermometer' && offShelf) {
          return {
            ...item,
            transform: { ...item.transform, positionM: [0.13, 0.035, 0.08] as [number, number, number], displayScale: [1, 1, 1] as [number, number, number] },
            instanceState: {
              ...item.instanceState,
              attachedToInstanceId: beakerInst?.instanceId ?? null,
              attachmentSlot: beakerInst ? ('inside-vessel' as const) : ('bench' as const),
            },
          };
        }
        return item;
      });
      return {
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        instances: reconcileCumulativeLabMeasurements(nextList),
      };
    });
    labSoundEngine.play(nextLit ? 'burner-ignite' : 'burner-extinguish');
    notify(
      nextLit
        ? '🔥 Đã châm lửa đèn cồn: Ngọn lửa tỏa nhiệt đun sôi nước.'
        : '🛑 Đã đậy nắp dập tắt ngọn lửa đèn cồn an toàn.',
      nextLit ? 'warning' : 'info',
    );
  }, [scene.instances, assetsMap, reconcileCumulativeLabMeasurements, notify]);

  const handleQuickCoolWater = useCallback(() => {
    setScene((prev) => ({
      ...prev,
      sceneRevision: prev.sceneRevision + 1,
      instances: reconcileCumulativeLabMeasurements(
        prev.instances.map((item) => {
          const a = assetsMap.get(item.assetId)?.geometry.proceduralArchetype;
          if (a === 'beaker-250' || a === 'thermometer' || a === 'porcelain-dish') {
            return {
              ...item,
              instanceState: {
                ...item.instanceState,
                temperatureC: 25.0,
                isHeating: false,
              },
            };
          }
          if (a === 'alcohol-burner') {
            return {
              ...item,
              instanceState: {
                ...item.instanceState,
                isFlameLit: false,
                isHeating: false,
              },
            };
          }
          // Vòng 15 (A.0): làm nguội nước KHÔNG dừng đồng hồ — đồng hồ là
          // dụng cụ của học sinh, chỉ Bắt đầu/Dừng/Đặt lại bằng tay mới đổi
          // trạng thái của nó (xem DeviceControlInspector).
          return item;
        }),
      ),
    }));
    labSoundEngine.play('water-splash');
    notify('❄️ Đã tắt đèn cồn và làm nguội nước về nhiệt độ phòng $T = 25{,}0^\\circ\\text{C}$.', 'info');
  }, [assetsMap, reconcileCumulativeLabMeasurements, notify]);

  // Continuous Thermal Boiling Loop when Burner is Lit
  useEffect(() => {
    const hasLitBurner = scene.instances.some((i) => {
      if (!i.visible) return false;
      const arch = assetsMap.get(i.assetId)?.geometry.proceduralArchetype;
      return (
        (arch === 'alcohol-burner' || arch === 'distillation-flask') &&
        Boolean(i.instanceState.isHeating || i.instanceState.isFlameLit)
      );
    });
    if (!hasLitBurner) return;

    const timer = window.setInterval(() => {
      setScene((prev) => {
        let changed = false;
        let peakTemp = 25.0;
        const nextInstances = prev.instances.map((item) => {
          const arch = assetsMap.get(item.assetId)?.geometry.proceduralArchetype;
          if (arch === 'beaker-250' || arch === 'thermometer' || arch === 'porcelain-dish') {
            const curT = item.instanceState.temperatureC ?? 25.0;
            if (curT < 100.0) {
              const nextT = Math.min(100.0, Number((curT + 1.5).toFixed(1)));
              changed = true;
              peakTemp = Math.max(peakTemp, nextT);
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  temperatureC: nextT,
                },
              };
            }
            peakTemp = Math.max(peakTemp, curT);
          }
          return item;
        });

        if (peakTemp >= 75.0 && peakTemp < 77.0) {
          labSoundEngine.play('water-simmer', { intensity: 0.7 });
        } else if (peakTemp >= 99.0 && peakTemp <= 100.0 && changed) {
          labSoundEngine.play('water-boil-rumble', { intensity: 0.9 });
        }

        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
    }, 450);

    return () => window.clearInterval(timer);
  }, [scene.instances, assetsMap]);

  // Vòng 15 (A.0): đồng hồ bấm giây chạy ĐỘC LẬP với vòng đun — chỉ khi học
  // sinh bấm Bắt đầu trên đồng hồ (isTimerRunning === true). Trước đây
  // recordedTimeS chỉ tăng trong vòng đun (đèn cháy mới chạy) nên chuỗi đo
  // Δt của WF-04 không tồn tại ở runtime; preset chuyển bước còn tự bật
  // đồng hồ (xem WF-11 s3d). Nhịp 450 ms = tick mô phỏng của app; mỗi tick
  // cộng 0,45 s (giây thật, theo C-11 Vòng 3). U(v) chỉ tính từ lượng tử
  // tick; thời gian phản ứng bấm tay không có giá trị khả tín nên không
  // cộng vào (ghi trong doc Vòng 15).
  useEffect(() => {
    const hasRunningStopwatch = scene.instances.some(
      (i) =>
        i.visible &&
        assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'digital-stopwatch' &&
        i.instanceState.isTimerRunning === true,
    );
    if (!hasRunningStopwatch) return;
    const timer = window.setInterval(() => {
      setScene((prev) => {
        let changed = false;
        const nextInstances = prev.instances.map((item) => {
          const arch = assetsMap.get(item.assetId)?.geometry.proceduralArchetype;
          if (arch === 'digital-stopwatch' && item.instanceState.isTimerRunning === true) {
            changed = true;
            return {
              ...item,
              instanceState: {
                ...item.instanceState,
                recordedTimeS: (item.instanceState.recordedTimeS ?? 0) + 0.45,
              },
            };
          }
          return item;
        });
        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
    }, 450);
    return () => window.clearInterval(timer);
  }, [scene.instances, assetsMap]);

  // C-18/C-19 (Vòng 4): vòng khuấy + thoát hơi nước, cùng nhịp 450 ms như vòng đun
  // (không qua reconcile — ghi trực tiếp như vòng đun để không đánh nhau với
  // các lần ghi baseLiquidLevelMl khác).
  // - Khuấy: STR đang bật (tốc độ khuấy rpm > 0) và có cốc BKR trong 0,15 m thì
  //   stirTimeS += 0,45 s/tick (giây thật). Guard WF-10 b.3 cần stirTimeS ≥ 10 s.
  // - Thoát hơi: đèn quang học OLP đang sáng và bình FLK trong 0,35 m của OLP,
  //   có cành TWG cắm trong bình thì tích lũy thời gian chiếu sáng mô phỏng
  //   (1 giây thật = 1 phút mô phỏng) và giảm mực nước: có lá −0,4 ml/phút mô
  //   phỏng, không lá −0,02 ml/phút. Tốc độ này là mô phỏng rút gọn thời gian
  //   (ghi rõ trong reason guard WF-14 b.3), không phải tốc độ thật ngoài đời.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setScene((prev) => {
        let changed = false;
        const distXZ = (a: SceneInstance, b: SceneInstance): number =>
          Math.hypot(
            a.transform.positionM[0] - b.transform.positionM[0],
            a.transform.positionM[2] - b.transform.positionM[2],
          );
        const litLamps = prev.instances.filter(
          (i) =>
            i.visible &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-lamp' &&
            i.instanceState.isLampLit === true,
        );
        const nextInstances = prev.instances.map((item) => {
          const arch = assetsMap.get(item.assetId)?.geometry.proceduralArchetype;
          // (a) Máy khuấy từ đang chạy gần cốc
          if (item.assetId === 'OL3D-EQP-STR-0001') {
            const rpm =
              typeof item.instanceState.stirrerRpm === 'number'
                ? item.instanceState.stirrerRpm
                : typeof item.instanceState.multimeterValue === 'number'
                ? item.instanceState.multimeterValue
                : 0;
            if (rpm > 0) {
              const hasBeakerNear = prev.instances.some(
                (other) =>
                  other.visible &&
                  assetsMap.get(other.assetId)?.geometry.proceduralArchetype ===
                    'beaker-250' &&
                  distXZ(item, other) <= 0.15,
              );
              if (hasBeakerNear) {
                changed = true;
                return {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    stirTimeS: Number(
                      ((item.instanceState.stirTimeS ?? 0) + 0.45).toFixed(2),
                    ),
                  },
                };
              }
            }
          }
          // (b) Bình tam giác có cành cây, đang được đèn chiếu sáng
          if (arch === 'erlenmeyer-flask' && litLamps.length > 0) {
            const twig = prev.instances.find(
              (other) =>
                other.visible &&
                (other.assetId === 'OL3D-EQP-TWG-0001' ||
                  other.assetId === 'OL3D-EQP-TWG-0002') &&
                other.instanceState.attachedToInstanceId === item.instanceId &&
                other.instanceState.attachmentSlot === 'inside-vessel',
            );
            if (!twig) return item;
            const nearLitLamp = litLamps.some(
              (lamp) => distXZ(item, lamp) <= 0.35,
            );
            if (!nearLitLamp) return item;
            const rateMlPerSimMin =
              twig.assetId === 'OL3D-EQP-TWG-0001' ? 0.4 : 0.02;
            const curMl =
              item.instanceState.baseLiquidLevelMl ??
              item.instanceState.liquidLevelMl ??
              0;
            const nextMl = Math.max(0, Number((curMl - rateMlPerSimMin * 0.45).toFixed(2)));
            changed = true;
            return {
              ...item,
              instanceState: {
                ...item.instanceState,
                baseLiquidLevelMl: nextMl,
                liquidLevelMl: nextMl,
                lightExposureMin: Number(
                  ((item.instanceState.lightExposureMin ?? 0) + 0.45).toFixed(2),
                ),
              },
            };
          }
          return item;
        });

        if (!changed) return prev;
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: nextInstances,
        };
      });
    }, 450);

    return () => window.clearInterval(timer);
  }, [assetsMap]);

  // Header 4-step bar click handler
  const handleChangeHeaderProgressStep = useCallback(
    (hStep: HeaderProgressStep) => {
      const totalSteps = activeExperiment.steps.length || 5;
      if (hStep === 1) handleChangeStudentGuidedStep(1);
      else if (hStep === 2) handleChangeStudentGuidedStep(Math.min(2, totalSteps) as StudentGuidedStepNumber);
      else if (hStep === 3) handleChangeStudentGuidedStep(Math.min(3, totalSteps) as StudentGuidedStepNumber);
      else handleChangeStudentGuidedStep(Math.min(5, totalSteps) as StudentGuidedStepNumber);
    },
    [activeExperiment.steps.length, handleChangeStudentGuidedStep],
  );

  // Quick Physical Lab Action Handler (Triggered from the contextual 3D bottom bar)
  const handleQuickLabAction = useCallback(
    (action: QuickLabActionType, instanceId: string) => {
      // Vòng 62 (§2.2 điểm gắn 2): bấm nút DOM workflow bằng chuột thật → +1.
      // (V53/tap tay không tới được choke này — xem doc V62 §7 bước 0 mục 3.)
      recordMouseInterventionIfRealMouse('dom-control');
      const inst = scene.instances.find((i) => i.instanceId === instanceId);
      const asset = inst ? assetsMap.get(inst.assetId) : null;
      const balance = scene.instances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'electronic-balance',
      );
      const cylinder = scene.instances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'graduated-cylinder',
      );
      const overflowCan = scene.instances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'overflow-can',
      );
      const beaker = scene.instances.find(
        (i) =>
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
          'beaker-250',
      );
      const specimen = scene.instances.find((i) => {
        const a = assetsMap.get(i.assetId);
        return (
          a?.geometry.proceduralArchetype === 'solid-cylinder' ||
          a?.geometry.proceduralArchetype === 'solid-block' ||
          a?.geometry.proceduralArchetype === 'solid-sphere' ||
          a?.geometry.proceduralArchetype === 'calibration-weight'
        );
      });

      if (action === 'tare-balance' && balance) {
        const currentRaw = balance.instanceState.measuredMassG ?? 0;
        const currentTare = balance.instanceState.tareOffsetG ?? 0;
        // Nếu đĩa cân trống (currentRaw === 0) mà đang có trừ bì âm (currentTare > 0), bấm TARE sẽ reset trừ bì về 0 (Re-zero)
        const nextTare = currentRaw === 0 && currentTare > 0 ? 0 : currentRaw;
        setScene((prev) => {
          // Vòng 71 (§2.2): stamp mực lỏng của cốc dock trên đĩa cùng lúc
          // trừ bì — guard WF-01 s4 so delta sau TARE. Không có cốc dock
          // trên đĩa của đúng cân này (trừ bì sai vật) hoặc re-zero
          // (nextTare === 0) → stamp null (guard s4 fail s4e). Mực đọc
          // baseLiquidLevelMl (mực thật), không đọc liquidLevelMl.
          const dock = findBeakerDockedOnPan(prev.instances);
          const dockedBaseMl =
            dock && dock.balance.instanceId === balance.instanceId
              ? dock.beaker.instanceState.baseLiquidLevelMl
              : undefined;
          const tareLiquidLevelMl =
            nextTare !== 0 &&
            typeof dockedBaseMl === 'number' &&
            Number.isFinite(dockedBaseMl)
              ? dockedBaseMl
              : null;
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: prev.instances.map((item) =>
              item.instanceId === balance.instanceId
                ? {
                    ...item,
                    instanceState: {
                      ...item.instanceState,
                      tareOffsetG: nextTare,
                      tareLiquidLevelMl,
                    },
                  }
                : item,
            ),
          };
        });
        // Vòng 67: tare thật sự áp dụng → phát sự kiện cho cạnh self-loop
        // SYN-BAL-TAR sáng 1,5 s (modal + viewport nghe openlab:tare).
        // Handler này là điểm hội tụ duy nhất của tap tay + chuột nút cân.
        window.dispatchEvent(
          new CustomEvent('openlab:tare', {
            detail: { instanceId: balance.instanceId, atMs: Date.now() },
          }),
        );
        labSoundEngine.play('scale-tare');
        notify(
          nextTare > 0
            ? `Đã bấm TARE (Trừ bì ${nextTare.toFixed(2)} g): Màn hình cân điện tử về 0.00 g.`
            : 'Đã hiệu chuẩn (Re-zero): Đặt lại độ lệch trừ bì về 0.00 g.',
          'info',
        );
        return;
      }

      if (action === 'clear-balance-pan' && balance) {
        let clearedCount = 0;
        setScene((prev) => {
          const draft = prev.instances.map((item, idx) => {
            if (
              item.instanceState.attachedToInstanceId === balance.instanceId &&
              item.instanceState.attachmentSlot === 'balance-pan'
            ) {
              clearedCount++;
              // Vòng 9 (1): vật gắp ra khỏi cân — kẹp theo MÉP bbox vật (cả 2 phía).
              const [benchX, benchZ] = clampToBench({
                positionM: [
                  balance.transform.positionM[0] + 0.16 + (idx % 3) * 0.06,
                  0,
                  balance.transform.positionM[2] + 0.04 + (clearedCount - 1) * 0.06,
                ],
                bboxM: assetsMap.get(item.assetId)?.geometry.boundingBoxM,
                rotationRadY: item.transform.rotationRad[1] ?? 0,
              });
              return {
                ...item,
                transform: {
                  ...item.transform,
                  positionM: [benchX, 0, benchZ] as [number, number, number],
                },
                instanceState: {
                  ...item.instanceState,
                  attachedToInstanceId: null,
                  attachmentSlot: 'bench' as const,
                },
              };
            }
            return item;
          });
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconcileCumulativeLabMeasurements(draft),
          };
        });
        labSoundEngine.play('wood-place', { intensity: 0.9 });
        notify(
          `Đã dọn các vật khỏi đĩa Cân điện tử về mặt bàn gỗ (Màn hình cân về 0.00 g).`,
          'info',
        );
        return;
      }

      if (action === 'weigh-selected') {
        // When clicking "Đặt thêm vật mẫu (+m)" from the balance, pick the next unweighed specimen/weight on the bench!
        const nextUnweighedSpecimen = scene.instances.find((i) => {
          if (
            !i.visible ||
            (balance &&
              i.instanceState.attachedToInstanceId === balance.instanceId &&
              i.instanceState.attachmentSlot === 'balance-pan')
          ) {
            return false;
          }
          const a = assetsMap.get(i.assetId);
          const arch = a?.geometry.proceduralArchetype;
          return (
            a?.kind === 'specimen' ||
            arch === 'solid-cylinder' ||
            arch === 'solid-block' ||
            arch === 'solid-sphere' ||
            arch === 'hollow-cylinder' ||
            arch === 'calibration-weight'
          );
        });

        const itemToWeigh =
          asset?.geometry.proceduralArchetype === 'electronic-balance'
            ? nextUnweighedSpecimen ?? specimen
            : inst ?? nextUnweighedSpecimen ?? specimen;
        if (!itemToWeigh || !balance) return;
        const balancePos: [number, number, number] =
          balance.instanceState.attachmentSlot === 'shelf'
            ? [-0.22, 0, 0.08]
            : balance.transform.positionM;
        const rotY = balance.transform.rotationRad[1] ?? 0;
        const targetPos: [number, number, number] = [
          Number((balancePos[0] - Math.sin(rotY) * 0.02).toFixed(3)),
          0.068,
          Number((balancePos[2] - Math.cos(rotY) * 0.02).toFixed(3)),
        ];
        setSelectedInstanceId(itemToWeigh.instanceId);
        handlePhysicalDockInteraction(
          itemToWeigh.instanceId,
          balance.instanceId,
          'balance-pan',
          targetPos,
        );
        return;
      }

      if (action === 'submerge-cylinder') {
        const nextUnsubmergedSpecimen = scene.instances.find((i) => {
          if (
            !i.visible ||
            (cylinder &&
              i.instanceState.attachedToInstanceId === cylinder.instanceId &&
              i.instanceState.attachmentSlot === 'inside-vessel')
          ) {
            return false;
          }
          const a = assetsMap.get(i.assetId);
          const arch = a?.geometry.proceduralArchetype;
          return (
            a?.kind === 'specimen' ||
            arch === 'solid-cylinder' ||
            arch === 'solid-block' ||
            arch === 'solid-sphere' ||
            arch === 'hollow-cylinder' ||
            arch === 'calibration-weight'
          );
        });
        const itemToSubmerge =
          asset?.geometry.proceduralArchetype === 'graduated-cylinder'
            ? nextUnsubmergedSpecimen ?? specimen
            : inst ?? nextUnsubmergedSpecimen ?? specimen;
        if (!itemToSubmerge || !cylinder) return;

        // KIỂM TRA KHẨU ĐỘ MIỆNG ỐNG ĐONG (Aperture Check):
        // Miệng ống đong 100 ml có đường kính Ø 28 mm. Mẫu vật quá lớn (như khối đồng thau 40x25 mm) không chui lọt
        const targetSubAsset = assetsMap.get(itemToSubmerge.assetId);
        const subArch = targetSubAsset?.geometry.proceduralArchetype;
        const bWidthMm = (targetSubAsset?.geometry.boundingBoxM.width ?? 0.02) * 1000;
        const bDepthMm = (targetSubAsset?.geometry.boundingBoxM.depth ?? 0.02) * 1000;
        const maxDimMm = Math.max(bWidthMm, bDepthMm);
        const minDimMm = Math.min(bWidthMm, bDepthMm);
        if (subArch === 'solid-block' || maxDimMm > 32 || minDimMm > 26) {
          labSoundEngine.play('wood-place', { intensity: 0.75 });
          notify(
            `⚠️ Mẫu vật "${targetSubAsset?.name.vi || 'Khối đồng'}" (${maxDimMm.toFixed(0)} mm) lớn hơn miệng Ống đong (Ø 28 mm)! Theo SGK KHTN 8, hãy dùng Bình tràn Eureka để đo thể tích dời chỗ.`,
            'warning',
          );
          return;
        }

        const cylPos: [number, number, number] =
          cylinder.instanceState.attachmentSlot === 'shelf'
            ? [0.06, 0, 0.08]
            : cylinder.transform.positionM;
        const targetPos: [number, number, number] = [
          cylPos[0],
          0.016,
          cylPos[2],
        ];
        setSelectedInstanceId(itemToSubmerge.instanceId);
        handlePhysicalDockInteraction(
          itemToSubmerge.instanceId,
          cylinder.instanceId,
          'inside-vessel',
          targetPos,
        );
        return;
      }

      if (action === 'retrieve-from-vessel') {
        const targetVessel = inst ?? cylinder ?? beaker;
        if (!targetVessel) return;
        let retrievedCount = 0;
        setScene((prev) => {
          const draft = prev.instances.map((item) => {
            if (
              item.instanceState.attachedToInstanceId === targetVessel.instanceId &&
              item.instanceState.attachmentSlot === 'inside-vessel'
            ) {
              retrievedCount++;
              // Vòng 9 (1): vật gắp ra khỏi bình — kẹp theo MÉP bbox vật (cả 2 phía).
              const [benchX, benchZ] = clampToBench({
                positionM: [
                  targetVessel.transform.positionM[0] + 0.12 + (retrievedCount - 1) * 0.06,
                  0,
                  targetVessel.transform.positionM[2] + 0.04,
                ],
                bboxM: assetsMap.get(item.assetId)?.geometry.boundingBoxM,
                rotationRadY: item.transform.rotationRad[1] ?? 0,
              });
              return {
                ...item,
                transform: {
                  ...item.transform,
                  positionM: [benchX, 0, benchZ] as [number, number, number],
                },
                instanceState: {
                  ...item.instanceState,
                  attachedToInstanceId: null,
                  attachmentSlot: 'bench' as const,
                },
              };
            }
            return item;
          });
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconcileCumulativeLabMeasurements(draft),
          };
        });
        labSoundEngine.play('water-splash');
        notify(
          `Đã gắp vật mẫu ra khỏi ${asset?.name.vi ?? 'ống đong'} đặt lại trên bàn thí nghiệm. Mực nước trở về V₁ ban đầu.`,
          'info',
        );
        return;
      }

      if (action === 'submerge-overflow') {
        const itemToSubmerge =
          asset?.geometry.proceduralArchetype === 'overflow-can'
            ? specimen
            : inst ?? specimen;
        if (!itemToSubmerge || !overflowCan) return;
        const targetPos: [number, number, number] = [
          overflowCan.transform.positionM[0],
          0.016,
          overflowCan.transform.positionM[2],
        ];
        setSelectedInstanceId(itemToSubmerge.instanceId);
        handlePhysicalDockInteraction(
          itemToSubmerge.instanceId,
          overflowCan.instanceId,
          'inside-vessel',
          targetPos,
        );
        return;
      }

      if (action === 'pour-to-cylinder' && inst && cylinder) {
        // Vòng 9 (1): vị trí bình nguồn sau khi rót — kẹp theo MÉP bbox bình nguồn.
        const [settlePourX, settlePourZ] = clampToBench({
          positionM: [cylinder.transform.positionM[0] - 0.105, 0, cylinder.transform.positionM[2] + 0.025],
          bboxM: assetsMap.get(inst.assetId)?.geometry.boundingBoxM,
          rotationRadY: inst.transform.rotationRad[1] ?? 0,
        });
        const settlePos: [number, number, number] = [settlePourX, 0, settlePourZ];
        handlePhysicalDockInteraction(
          inst.instanceId,
          cylinder.instanceId,
          'pour-liquid',
          settlePos,
        );
        return;
      }

      if (action === 'pour-to-beaker' && inst && beaker) {
        // Vòng 9 (1): vị trí bình nguồn sau khi rót — kẹp theo MÉP bbox bình nguồn.
        const [settlePourX, settlePourZ] = clampToBench({
          positionM: [beaker.transform.positionM[0] - 0.105, 0, beaker.transform.positionM[2] + 0.025],
          bboxM: assetsMap.get(inst.assetId)?.geometry.boundingBoxM,
          rotationRadY: inst.transform.rotationRad[1] ?? 0,
        });
        const settlePos: [number, number, number] = [settlePourX, 0, settlePourZ];
        handlePhysicalDockInteraction(
          inst.instanceId,
          beaker.instanceId,
          'pour-liquid',
          settlePos,
        );
        return;
      }

      if (action === 'pour-to-overflow' && inst && overflowCan) {
        // Vòng 9 (1): vị trí bình nguồn sau khi rót — kẹp theo MÉP bbox bình nguồn.
        const [settlePourX, settlePourZ] = clampToBench({
          positionM: [overflowCan.transform.positionM[0] - 0.115, 0, overflowCan.transform.positionM[2] + 0.025],
          bboxM: assetsMap.get(inst.assetId)?.geometry.boundingBoxM,
          rotationRadY: inst.transform.rotationRad[1] ?? 0,
        });
        const settlePos: [number, number, number] = [settlePourX, 0, settlePourZ];
        handlePhysicalDockInteraction(
          inst.instanceId,
          overflowCan.instanceId,
          'pour-liquid',
          settlePos,
        );
        return;
      }

      if (action === 'dock-to-dispenser' && inst) {
        const dispenser = scene.instances.find(
          (i) =>
            i.visible &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'water-dispenser',
        );
        if (dispenser) {
          const dispRotY = dispenser.transform.rotationRad[1] ?? 0;
          const spoutPos: [number, number, number] = [
            Number(
              (
                dispenser.transform.positionM[0] +
                Math.cos(dispRotY) * 0.095
              ).toFixed(3),
            ),
            0,
            Number(
              (
                dispenser.transform.positionM[2] -
                Math.sin(dispRotY) * 0.095
              ).toFixed(3),
            ),
          ];
          handlePhysicalDockInteraction(
            inst.instanceId,
            dispenser.instanceId,
            'dispenser-outlet',
            spoutPos,
          );
        }
        return;
      }

      if (action === 'refill-water' && inst && asset) {
        const arch = asset.geometry.proceduralArchetype;
        const cap = asset.scientificProperties.capacity?.value ?? 100;
        const nextMl =
          arch === 'graduated-cylinder'
            ? 50
            : arch === 'overflow-can'
              ? 210
              : Math.min(cap, (knownLiquidMl(inst.instanceState) ?? 0) + 25);
        setScene((prev) => {
          const draft = prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    liquidLevelMl: nextMl,
                    baseLiquidLevelMl: nextMl,
                  },
                }
              : item,
          );
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconcileCumulativeLabMeasurements(draft),
          };
        });
        labSoundEngine.play('water-pour', {
          fillRatio: Math.min(1, nextMl / Math.max(10, cap)),
        });
        notify(
          `Đã cập nhật lượng nước trong ${asset.name.vi}: ${nextMl.toFixed(1)} ml.`,
          'success',
        );
        return;
      }

      if (action === 'assemble-optical-bench') {
        const OPTICAL_ASSEMBLY_BLUEPRINT: Array<{
          assetId: string;
          posM: [number, number, number];
          dockToBench: boolean;
        }> = [
          {
            assetId: 'OL3D-EQP-OBN-0001',
            posM: [0.0, 0, 0.04],
            dockToBench: false,
          },
          {
            assetId: 'OL3D-EQP-OLP-0001',
            posM: [-0.32, 0, 0.04],
            dockToBench: true,
          },
          {
            assetId: 'OL3D-EQP-FOB-0001',
            posM: [-0.2, 0, 0.04],
            dockToBench: true,
          },
          {
            assetId: 'OL3D-EQP-OPT-0001',
            posM: [0.0, 0, 0.04],
            dockToBench: true,
          },
          {
            assetId: 'OL3D-EQP-SCR-0001',
            posM: [0.2, 0, 0.04],
            dockToBench: true,
          },
          {
            assetId: 'OL3D-EQP-PSU-0001',
            posM: [-0.56, 0, -0.05],
            dockToBench: false,
          },
          {
            assetId: 'OL3D-EQP-LBX-0001',
            posM: [0.58, 0, -0.05],
            dockToBench: false,
          },
        ];

        setScene((prev) => {
          const workingInstances = [...prev.instances];
          let benchInstanceId =
            workingInstances.find(
              (i) => i.visible && i.assetId === 'OL3D-EQP-OBN-0001',
            )?.instanceId ?? '';

          for (const spec of OPTICAL_ASSEMBLY_BLUEPRINT) {
            const catalogAsset = assetsMap.get(spec.assetId);
            if (!catalogAsset) continue;
            const existingIdx = workingInstances.findIndex(
              (i) => i.visible && i.assetId === spec.assetId,
            );
            if (existingIdx >= 0) {
              const existing = workingInstances[existingIdx];
              if (spec.assetId === 'OL3D-EQP-OBN-0001') {
                benchInstanceId = existing.instanceId;
              }
              workingInstances[existingIdx] = {
                ...existing,
                transform: {
                  positionM: spec.posM,
                  rotationRad: [0, 0, 0],
                  displayScale: [1, 1, 1],
                },
                instanceState: {
                  ...existing.instanceState,
                  isPoweredOn: true,
                  experimentMode:
                    existing.instanceState.experimentMode ?? 'f_object',
                  lensProfileId:
                    existing.instanceState.lensProfileId ?? 'conv_10',
                  focalLengthCm:
                    existing.instanceState.focalLengthCm ?? 10,
                  beamMode: existing.instanceState.beamMode ?? 'f_rays',
                  supplyVoltageV:
                    existing.instanceState.supplyVoltageV ?? 6,
                  showPhotons: existing.instanceState.showPhotons ?? true,
                  showVirtualRays:
                    existing.instanceState.showVirtualRays ?? true,
                  ambientLightLevel:
                    existing.instanceState.ambientLightLevel ?? 45,
                  attachedToInstanceId: spec.dockToBench
                    ? benchInstanceId || null
                    : null,
                  attachmentSlot: spec.dockToBench
                    ? 'optical-bench-rail'
                    : 'bench',
                },
              };
            } else {
              const newId = `inst-${catalogAsset.slug.slice(0, 10)}-${Date.now()
                .toString(36)
                .slice(-3)}-${Math.random().toString(36).slice(2, 4)}`;
              if (spec.assetId === 'OL3D-EQP-OBN-0001') {
                benchInstanceId = newId;
              }
              workingInstances.push({
                instanceId: newId,
                assetId: catalogAsset.assetId,
                assetVersion: catalogAsset.assetVersion || '1.0.0',
                customLabel: catalogAsset.name.vi,
                parentZone: 'bench-main',
                transform: {
                  positionM: spec.posM,
                  rotationRad: [0, 0, 0],
                  displayScale: [1, 1, 1],
                },
                visible: true,
                locked: false,
                labelVisible: true,
                instanceState: {
                  isPoweredOn: true,
                  experimentMode: 'f_object',
                  lensProfileId: 'conv_10',
                  focalLengthCm: 10,
                  beamMode: 'f_rays',
                  supplyVoltageV: 6,
                  showPhotons: true,
                  showVirtualRays: true,
                  ambientLightLevel: 45,
                  attachedToInstanceId: spec.dockToBench
                    ? benchInstanceId || null
                    : null,
                  attachmentSlot: spec.dockToBench
                    ? 'optical-bench-rail'
                    : 'bench',
                },
              });
            }
          }

          // Ensure all riders reference the resolved benchInstanceId
          const linkedInstances = workingInstances.map((item) => {
            const isRider =
              item.assetId === 'OL3D-EQP-OLP-0001' ||
              item.assetId === 'OL3D-EQP-FOB-0001' ||
              item.assetId === 'OL3D-EQP-OPT-0001' ||
              item.assetId === 'OL3D-EQP-SCR-0001';
            if (isRider && item.instanceState.attachmentSlot === 'optical-bench-rail') {
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  attachedToInstanceId: benchInstanceId || null,
                },
              };
            }
            return item;
          });

          const lensInst = linkedInstances.find(
            (i) => i.assetId === 'OL3D-EQP-OPT-0001',
          );
          if (lensInst) {
            setSelectedInstanceId(lensInst.instanceId);
            setSelectedCatalogAssetId(lensInst.assetId);
          }

          return {
            ...prev,
            experimentId: 'OL3D-EXP-OPTICS-LENS-0001',
            sceneRevision: prev.sceneRevision + 1,
            updatedAt: new Date().toISOString(),
            instances: reconcileCumulativeLabMeasurements(linkedInstances),
          };
        });

        labSoundEngine.play('step-complete', 0.95);
        notify(
          '⚡ Đã lắp ráp hoàn chỉnh Bộ thí nghiệm Thấu kính trên Giá quang học (Hình 8.12 SGK KHTN 9): (1) Đèn chiếu → (2) Vật F (d=20cm) → (3) Thấu kính (f=+10cm) → (4) Màn chắn (L=20cm) + (6) Nguồn điện 6V!',
          'success',
        );
        return;
      }

      if (action === 'toggle-laser' && inst && asset) {
        const nextOn = inst.instanceState.isPoweredOn === false;
        setScene((prev) => {
          const draft = prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    isPoweredOn: nextOn,
                  },
                }
              : item,
          );
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconcileCumulativeLabMeasurements(draft),
          };
        });
        labSoundEngine.play('laser-switch', { value: nextOn ? 1 : 0 });
        notify(
          nextOn
            ? `Đã bật công tắc trên ${asset.name.vi}.`
            : `Đã tắt công tắc trên ${asset.name.vi}.`,
          'info',
        );
        return;
      }

      if (
        (action === 'refraction-angle-0' ||
          action === 'refraction-angle-20' ||
          action === 'refraction-angle-40') &&
        inst
      ) {
        const angle =
          action === 'refraction-angle-0'
            ? 0
            : action === 'refraction-angle-20'
              ? 20
              : 40;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    incidentAngleDeg: angle,
                    isLaserHit: true,
                    isPoweredOn: true,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('optics-angle', { value: angle });
        // P0-1 (28/12/2026): tia đi không khí → thủy tinh nên luôn có
        // tia khúc xạ, không phản xạ toàn phần ở bất kỳ góc tới nào.
        notify(
          angle === 0
            ? `Góc tới i = 0°: Tia sáng truyền vuông góc qua tâm O truyền thẳng không đổi phương (Bài 5 SGK KHTN 9).`
            : `Góc tới i = ${angle}°: Tia sáng khúc xạ vào thủy tinh với sin r = sin i / 1,5 (Bài 5 SGK KHTN 9).`,
          'success',
        );
        return;
      }

      if (
        (action === 'induce-current-pos' ||
          action === 'induce-current-neg' ||
          action === 'induce-current-zero') &&
        inst
      ) {
        const defl =
          action === 'induce-current-pos'
            ? 0.75
            : action === 'induce-current-neg'
              ? -0.75
              : 0;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) => {
            const itemArch = assetsMap.get(item.assetId)?.geometry
              .proceduralArchetype;
            if (
              item.instanceId === inst.instanceId ||
              itemArch === 'galvanometer' ||
              itemArch === 'induction-coil-led'
            ) {
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  galvanometerDeflection: defl,
                  ...(itemArch === 'induction-coil-led'
                    ? { magnetSpeedCmS: defl > 0 ? 45 : defl < 0 ? -45 : 0 }
                    : {}),
                },
              };
            }
            return item;
          }),
        }));
        labSoundEngine.play('electric-induction', { value: defl });
        notify(
          defl > 0
            ? 'Đưa nam châm lại gần cuộn dây: Số đường sức từ tăng → Xuất hiện dòng điện cảm ứng làm kim điện kế lệch phải / Đèn LED 1 đỏ sáng (Bài 14 SGK KHTN 9)!'
            : defl < 0
              ? 'Kéo nam châm ra xa cuộn dây: Dòng điện cảm ứng đổi chiều làm kim điện kế lệch trái / Đèn LED 2 xanh sáng (Bài 14 SGK KHTN 9)!'
              : 'Nam châm đứng yên: Số đường sức từ xuyên qua tiết diện cuộn dây không đổi → Không có dòng điện cảm ứng (I = 0).',
          defl === 0 ? 'info' : 'success',
        );
        return;
      }

      if (
        (action === 'multimeter-mode-v' ||
          action === 'multimeter-mode-a' ||
          action === 'multimeter-mode-ohm') &&
        inst
      ) {
        const mode =
          action === 'multimeter-mode-v'
            ? 'V'
            : action === 'multimeter-mode-a'
              ? 'A'
              : 'Ω';
        // Vòng 13 (1d): chọn thang đo, giá trị đo lấy từ solver mạch NỐI DÂY
        // thật (solveWiredCircuit) — đóng lỗ hổng Vòng 4: trước đây ở thang V,
        // nếu mạch kín thì ghi U_RES bất kể đồng hồ ở đâu (không qua cổng
        // proximity như reconcile). Không có dây → giữ giá trị cũ, không ghi.
        // Nút này chỉ đổi thang; reconcile sẽ ghi lại số đo chính xác ở lần
        // cập nhật cảnh tiếp theo.
        const psu = scene.instances.find(
          (i) =>
            i.visible &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
              'optical-power-supply',
        );
        const wiredNow = solveWiredCircuit(
          scene.instances,
          circuitWiresRef.current,
          assetsMap,
        );
        const wiredMeterNow = wiredNow.meters[inst.instanceId];
        const psuOn = Boolean(psu && psu.instanceState.isPoweredOn === true);

        let val = inst.instanceState.multimeterValue ?? 0.0;
        if (mode === 'V') {
          if (wiredMeterNow?.measuredVoltageV !== undefined) {
            val = Number(wiredMeterNow.measuredVoltageV.toFixed(2));
          }
        } else if (mode === 'A') {
          if (wiredMeterNow?.measuredCurrentA !== undefined) {
            val = Number(wiredMeterNow.measuredCurrentA.toFixed(2));
          }
        } else if (mode === 'Ω') {
          // Đo điện trở chỉ có nghĩa khi nguồn tắt VÀ đồng hồ có dây:
          // bắc qua linh kiện → R linh kiện; nối tiếp trong vòng → R toàn mạch.
          // Nguồn đang bật thì giữ nguyên giá trị cũ, không bịa số đo.
          if (!psuOn && wiredMeterNow) {
            const acrossId = wiredMeterNow.parallelAcrossInstanceId;
            const acrossInst = acrossId
              ? scene.instances.find((i) => i.instanceId === acrossId)
              : undefined;
            const acrossR =
              typeof acrossInst?.instanceState.resistanceOhms === 'number'
                ? (acrossInst.instanceState.resistanceOhms as number)
                : typeof acrossInst?.instanceState.rheostatOhms === 'number'
                  ? (acrossInst.instanceState.rheostatOhms as number)
                  : typeof acrossInst?.instanceState.bulbResistanceOhms === 'number'
                    ? (acrossInst.instanceState.bulbResistanceOhms as number)
                    : undefined;
            if (typeof acrossR === 'number') {
              val = Number(acrossR.toFixed(1));
            } else if (
              wiredMeterNow.topology === 'series' &&
              wiredNow.resistanceTotalOhms > 0
            ) {
              val = Number(wiredNow.resistanceTotalOhms.toFixed(1));
            }
          }
        }

        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    multimeterMode: mode,
                    multimeterValue: val,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('mechanical-click', { value: val });
        notify(
          mode === 'Ω'
            ? !psuOn &&
              wiredMeterNow &&
              wiredMeterNow.topology !== 'incomplete' &&
              wiredMeterNow.topology !== 'invalid'
              ? `Đồng hồ DMM (Thang Ω): Điện trở đo được R = ${val.toFixed(1)} Ω.`
              : !psuOn
                ? 'Đồng hồ DMM: Que đo hở mạch → Điện trở vô cùng lớn (O.L).'
                : 'Đồng hồ DMM (Thang Ω): Nguồn đang bật — tắt nguồn rồi đo điện trở.'
            : psuOn
              ? mode === 'V'
                ? `Đồng hồ DMM (Thang DCV): U = ${val.toFixed(2)} V (Bài 11 SGK KHTN 9).`
                : `Đồng hồ DMM (Thang DCA): Dòng điện đo được I = ${val.toFixed(2)} A (Bài 11 SGK KHTN 9).`
              : `Đồng hồ DMM: Mạch hở/Nguồn tắt → ${mode === 'V' ? 'U = 0.00 V' : 'I = 0.00 A'}.`,
          psuOn ? 'success' : 'info',
        );
        return;
      }

      if (action === 'toggle-dish-flame' && inst && asset) {
        const nextHeat = !(inst.instanceState.isHeating || inst.instanceState.isFlameLit);
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    isHeating: nextHeat,
                    isFlameLit: nextHeat,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play(nextHeat ? 'burner-ignite' : 'burner-extinguish');
        notify(
          nextHeat
            ? `Đã châm ngọn lửa đun nóng trên ${asset.name.vi} (Chương VII–VIII SGK KHTN 9).`
            : `Đã đậy nắp dập tắt ngọn lửa đèn cồn an toàn trên ${asset.name.vi}.`,
          nextHeat ? 'warning' : 'info',
        );
        return;
      }

      if (action === 'toggle-switch' && inst && asset) {
        // Vòng 35 (S4/Đ1): flip trường MỚI instanceState.isClosed trên
        // instance công tắc — KHÁC wiredCircuit.isClosed trên PSU (trạng
        // thái mạch nối dây do solver tính).
        const nextClosed = !(inst.instanceState.isClosed === true);
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    isClosed: nextClosed,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('mechanical-click');
        notify(
          nextClosed
            ? `Đã đóng khóa K trên ${asset.name.vi} — U/I chưa đo ở bước này.`
            : `Đã mở khóa K trên ${asset.name.vi} — mạch hở, an toàn để cắm nối.`,
          nextClosed ? 'success' : 'info',
        );
        return;
      }

      if (action === 'open-microscope-viewport') {
        setShowMicroscopeModal(true);
        labSoundEngine.play('ui-toggle', 0.85);
        notify(
          'Đã mở phòng quan sát hiển vi quang học 3D (KHTN THCS) với 8 tiêu bản chuẩn.',
          'info',
        );
        return;
      }

      if (
        (action === 'microscope-4x' ||
          action === 'microscope-10x' ||
          action === 'microscope-40x' ||
          action === 'microscope-100x') &&
        inst
      ) {
        const mag =
          action === 'microscope-4x'
            ? 4
            : action === 'microscope-10x'
              ? 10
              : action === 'microscope-40x'
                ? 40
                : 100;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    magnification: mag,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('mechanical-click', { value: mag });
        notify(
          `Đã xoay mâm vật kính kính hiển vi sang độ phóng đại ${mag}×. Bạn có thể bấm "Soi thị kính" để quan sát chi tiết tiêu bản.`,
          'success',
        );
        return;
      }

      if (action === 'dynamometer-weigh' && inst && specimen) {
        const targetPos: [number, number, number] = [
          inst.transform.positionM[0],
          0.025,
          inst.transform.positionM[2] + 0.018,
        ];
        handlePhysicalDockInteraction(
          specimen.instanceId,
          inst.instanceId,
          'dynamometer-hook',
          targetPos,
        );
        return;
      }

      if (action === 'dynamometer-zero' && inst) {
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) =>
            item.instanceId === inst.instanceId
              ? {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    springExtensionN: 0,
                  },
                }
              : item,
          ),
        }));
        labSoundEngine.play('spring-stretch', { value: 0 });
        notify('Đã hiệu chỉnh vạch 0 cho Lực kế lò xo (F = 0.00 N).', 'info');
        return;
      }

      if (action === 'caliper-measure' && inst) {
        const instArch = asset?.geometry.proceduralArchetype;
        const caliperInst =
          instArch === 'vernier-caliper'
            ? inst
            : scene.instances.find(
                (i) =>
                  i.visible &&
                  i.instanceState.attachmentSlot !== 'shelf' &&
                  assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
                    'vernier-caliper',
              );

        // Candidate measurable objects on the bench
        const measurableCandidates = scene.instances.filter((i) => {
          if (!i.visible || i.instanceState.attachmentSlot === 'shelf') {
            return false;
          }
          const a = assetsMap.get(i.assetId);
          const ar = a?.geometry.proceduralArchetype;
          return (
            a?.kind === 'specimen' ||
            ar === 'solid-cylinder' ||
            ar === 'solid-block' ||
            ar === 'solid-sphere' ||
            ar === 'hollow-cylinder' ||
            ar === 'calibration-weight'
          );
        });

        // If user clicked 'caliper-measure' on a specific specimen, measure that specimen;
        // if clicked on the caliper itself, cycle through measurable specimens on the bench!
        let targetSpec =
          instArch !== 'vernier-caliper' ? inst : undefined;
        if (!targetSpec && measurableCandidates.length > 0 && caliperInst) {
          const curClampedIdx = measurableCandidates.findIndex(
            (c) =>
              c.instanceState.attachedToInstanceId === caliperInst.instanceId &&
              c.instanceState.attachmentSlot === 'caliper-jaws',
          );
          const nextIdx = (curClampedIdx + 1) % measurableCandidates.length;
          targetSpec = measurableCandidates[nextIdx];
        }
        if (!targetSpec) {
          targetSpec = specimen;
        }

        if (caliperInst && targetSpec) {
          const specAsset = assetsMap.get(targetSpec.assetId);
          const rawWidthMm =
            specAsset?.geometry.dimensions?.widthOrDiameter?.value ??
            (specAsset?.geometry.boundingBoxM.width ?? 0.026) * 1000;
          const widthMm = Number(
            Math.min(150, Math.max(1, rawWidthMm)).toFixed(2),
          );
          const rotY = caliperInst.transform.rotationRad[1] ?? 0;
          const localCenterX = -0.09 + widthMm * 0.0005;
          const localCenterZ = 0.028;
          const targetPos: [number, number, number] = [
            Number(
              (
                caliperInst.transform.positionM[0] +
                localCenterX * Math.cos(rotY) +
                localCenterZ * Math.sin(rotY)
              ).toFixed(3),
            ),
            0.002,
            Number(
              (
                caliperInst.transform.positionM[2] -
                localCenterX * Math.sin(rotY) +
                localCenterZ * Math.cos(rotY)
              ).toFixed(3),
            ),
          ];
          handlePhysicalDockInteraction(
            targetSpec.instanceId,
            caliperInst.instanceId,
            'caliper-jaws',
            targetPos,
          );
        } else if (instArch === 'vernier-caliper') {
          notify(
            'Chưa có mẫu vật trên bàn thực hành. Hãy kéo vật mẫu từ Khu trưng bày xuống bàn hoặc dùng nút mức chuẩn (24 mm, 26 mm, 30 mm, 40 mm).',
            'info',
          );
        }
        return;
      }

      if (action === 'caliper-zero' && inst) {
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) => {
            if (item.instanceId === inst.instanceId) {
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  jawOpeningMm: 0,
                },
              };
            }
            if (
              item.instanceState.attachedToInstanceId === inst.instanceId &&
              item.instanceState.attachmentSlot === 'caliper-jaws'
            ) {
              return {
                ...item,
                transform: {
                  ...item.transform,
                  positionM: [
                    Number((inst.transform.positionM[0] - 0.14).toFixed(3)),
                    0,
                    Number((inst.transform.positionM[2] + 0.05).toFixed(3)),
                  ] as [number, number, number],
                },
                instanceState: {
                  ...item.instanceState,
                  attachedToInstanceId: null,
                  attachmentSlot: 'bench' as const,
                },
              };
            }
            return item;
          }),
        }));
        labSoundEngine.play('caliper-slide', { value: 0 });
        notify(
          'Đã tháo mẫu vật và đóng kín hai mỏ đo Thước cặp du xích về vạch chuẩn 0.00 mm (Vạch 0 du xích trùng vạch 0 thước chính).',
          'info',
        );
        return;
      }

      if (action === 'funnel-extract' && inst) {
        // Iron Man Ngày 3: quick-action, inspector và tay cùng một
        // transition van (handleValveToggle) — khóa chuẩn isValveOpen,
        // chuyển thể tích bảo toàn có guard, không đường riêng.
        handleValveToggleRef.current?.(inst.instanceId);
        return;
      }

      if (action === 'rotate-90' && inst) {
        const nextRotY = Number(
          ((inst.transform.rotationRad[1] ?? 0) + Math.PI / 2).toFixed(3),
        );
        handleUpdateInstanceTransform(
          inst.instanceId,
          inst.transform.positionM,
          [inst.transform.rotationRad[0], nextRotY, inst.transform.rotationRad[2]],
        );
        labSoundEngine.play('rotate-object', { intensity: 0.85 });
        notify(
          `Đã xoay "${inst.customLabel || asset?.name.vi}" 90° — Màn hình/vạch chia hiển thị đa hướng 360°.`,
          'info',
        );
        return;
      }

      if (action === 'open-sgk-profile' && asset) {
        labSoundEngine.play('ui-toggle', 0.8);
        setDetailModalEditMode(false);
        setStudentDetailModalAsset(asset);
        return;
      }

      if (action === 'edit-product-info' && asset) {
        labSoundEngine.play('ui-toggle', 0.85);
        setDetailModalEditMode(true);
        setStudentDetailModalAsset(asset);
        return;
      }

      if (action === 'delete-instance') {
        const target = scene.instances.find((i) => i.instanceId === instanceId);
        const isAlreadyOnShelf =
          target?.instanceState.attachmentSlot === 'shelf';

        const autoTierY = 0.138;

        setScene((prev) => {
          const updated = prev.instances.map((item) => {
            if (item.instanceId === instanceId) {
              return isAlreadyOnShelf
                ? {
                    ...item,
                    transform: {
                      ...item.transform,
                      positionM: [0, 0, 0.08] as [number, number, number],
                      displayScale: [1, 1, 1] as [number, number, number],
                    },
                    instanceState: {
                      ...item.instanceState,
                      attachedToInstanceId: null,
                      attachmentSlot: 'bench' as const,
                    },
                  }
                : {
                    ...item,
                    transform: {
                      ...item.transform,
                      positionM: [0, autoTierY, -0.45] as [number, number, number],
                    },
                    instanceState: {
                      ...item.instanceState,
                      attachedToInstanceId: null,
                      attachmentSlot: 'shelf' as const,
                    },
                  };
            }
            if (
              !isAlreadyOnShelf &&
              item.instanceState.attachedToInstanceId === instanceId
            ) {
              return {
                ...item,
                transform: {
                  ...item.transform,
                  positionM: [
                    item.transform.positionM[0],
                    0,
                    Math.max(-0.22, item.transform.positionM[2]),
                  ] as [number, number, number],
                },
                instanceState: {
                  ...item.instanceState,
                  attachedToInstanceId: null,
                  attachmentSlot: 'bench' as const,
                },
              };
            }
            return item;
          });
          return {
            ...prev,
            sceneRevision: prev.sceneRevision + 1,
            instances: reconcileCumulativeLabMeasurements(updated),
          };
        });
        if (!isAlreadyOnShelf && selectedInstanceId === instanceId) {
          setSelectedInstanceId(null);
        }
        labSoundEngine.play('wood-place', { intensity: 0.75 });
        if (target) {
          notify(
            isAlreadyOnShelf
              ? `Đã lấy "${target.customLabel || asset?.name.vi || target.assetId}" từ Khu trưng bày xuống bàn thực hành.`
              : `✨ Đã đưa "${target.customLabel || asset?.name.vi || target.assetId}" vào Khu trưng bày phía sau bàn.`,
            isAlreadyOnShelf ? 'success' : 'info',
          );
        }
        return;
      }
    },
    [
      scene.instances,
      assetsMap,
      selectedInstanceId,
      handlePhysicalDockInteraction,
      handleUpdateInstanceTransform,
      reconcileCumulativeLabMeasurements,
      notify,
    ],
  );


  // Iron Man Ngày 3 (21/12/2026) — transition van boolean THỐNG NHẤT:
  // tay (dwell/tap), inspector switch và quick-action funnel-extract
  // đều vào đây. Mở van = chuyển thể tích thật qua planValveTransfer
  // (bảo toàn ml, đích đầy/nguồn cạn thì guard chặn, không hiện dòng
  // chảy bịa); đóng van = ngừng. Khóa chuẩn duy nhất isValveOpen cho
  // profile/inspector/evaluateOutputs/3D/App. Van tự đóng sau khi
  // chuyển xong như hành vi cũ (1,25 s phễu / 1,1 s bình cấp nước) —
  // trạng thái mở chỉ tồn tại khi đang có dòng chảy thật.
  const handleValveToggle = useCallback(
    (instanceId: string) => {
      const inst = scene.instances.find((i) => i.instanceId === instanceId);
      if (!inst) return;
      const arch = assetsMap.get(inst.assetId)?.geometry.proceduralArchetype;
      const state = inst.instanceState as Record<string, unknown>;
      const closeValve = () => {
        setScene((prev) => ({
          ...prev,
          instances: prev.instances.map((item) =>
            item.instanceId === instanceId
              ? { ...item, instanceState: { ...item.instanceState, isValveOpen: false } }
              : item,
          ),
        }));
      };
      if (resolveValveOpen(state)) {
        closeValve();
        return;
      }
      if (arch === 'separatory-funnel') {
        const beaker = scene.instances.find(
          (i) =>
            i.visible &&
            assetsMap.get(i.assetId)?.geometry.proceduralArchetype === 'beaker-250',
        );
        if (!beaker) {
          notify('Đặt cốc thủy tinh dưới phễu chiết trước khi mở khóa xả.', 'warning');
          return;
        }
        // P1-1 (kiểm định 21/12): guard giữ đúng lớp dầu theo profile
        // (60 ml dưới + 60 ml dầu trên, một nguồn sự thật trong
        // valveTransition) — không còn reserve 20 ml / nguồn bịa
        // 125 ml xả cả lớp dầu. Cốc thiếu số đo thì không mở van.
        const beakerMl =
          beaker.instanceState.baseLiquidLevelMl ??
          beaker.instanceState.liquidLevelMl;
        if (beakerMl === undefined) {
          notify('Cốc hứng chưa có số đo thể tích — chưa mở khóa chiết.', 'warning');
          return;
        }
        const beakerCapMl =
          assetsMap.get(beaker.assetId)?.scientificProperties.capacity?.value ?? 250;
        const plan = planSeparatoryFunnelTransfer({
          state: state,
          targetMl: beakerMl,
          targetCapacityMl: beakerCapMl,
          requestedMl: 30,
        });
        if (!plan.valveOpen) {
          notify(
            plan.blockedReason === 'target-full'
              ? 'Cốc hứng đã đầy — không mở khóa chiết thêm.'
              : plan.blockedReason === 'invalid-input'
                ? 'Phễu chiết chưa có số đo hai lớp chất lỏng — chưa mở khóa.'
                : 'Đã chiết hết lớp chất lỏng phía dưới, lớp dầu được giữ lại trong Phễu chiết.',
            'warning',
          );
          return;
        }
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((item) => {
            if (item.instanceId === instanceId) {
              return {
                ...item,
                instanceState: {
                  ...item.instanceState,
                  liquidLevelMl: plan.nextSourceMl,
                  baseLiquidLevelMl: plan.nextSourceMl,
                  lowerLiquidRemainingMl: plan.nextLowerMl,
                  upperLayerVolumeMl: plan.upperMl,
                  isValveOpen: true,
                },
              };
            }
            if (item.instanceId === beaker.instanceId) {
              const nextBeakerPos: [number, number, number] =
                item.instanceState.attachmentSlot === 'balance-pan'
                  ? item.transform.positionM
                  : [
                      Number(inst.transform.positionM[0].toFixed(3)),
                      0,
                      Number(inst.transform.positionM[2].toFixed(3)),
                    ];
              return {
                ...item,
                transform: { ...item.transform, positionM: nextBeakerPos },
                instanceState: {
                  ...item.instanceState,
                  liquidLevelMl: plan.nextTargetMl,
                  baseLiquidLevelMl: plan.nextTargetMl,
                },
              };
            }
            return item;
          }),
        }));
        window.setTimeout(closeValve, 1250);
        labSoundEngine.play('funnel-valve', {
          fillRatio: Math.min(1, plan.nextSourceMl / 150),
        });
        notify(
          `Đã mở khóa Phễu chiết tách ${plan.transferredMl.toFixed(0)} ml lớp chất lỏng dưới sang Cốc thủy tinh.`,
          'success',
        );
        return;
      }
      if (arch === 'water-dispenser') {
        // Vật hứng: cốc đang dock dưới vòi của đúng bình này; không có
        // vật hứng thì không mở van xả xuống bàn (không bịa dòng chảy).
        const vessel = scene.instances.find(
          (i) =>
            i.visible &&
            i.instanceState.attachedToInstanceId === instanceId &&
            i.instanceState.attachmentSlot === 'dispenser-outlet',
        );
        if (!vessel) {
          notify('Đặt cốc/bình dưới vòi Bình cấp nước trước khi mở van xả.', 'warning');
          return;
        }
        const sourceMl = knownLiquidMl(inst.instanceState) ?? 0;
        const vesselMl =
          vessel.instanceState.baseLiquidLevelMl ??
          vessel.instanceState.liquidLevelMl ??
          0;
        const vesselCapMl =
          assetsMap.get(vessel.assetId)?.scientificProperties.capacity?.value ?? 250;
        const plan = planValveTransfer({
          sourceMl,
          targetMl: vesselMl,
          targetCapacityMl: vesselCapMl,
          requestedMl: 50,
        });
        if (!plan.valveOpen) {
          notify(
            plan.blockedReason === 'target-full'
              ? 'Vật hứng đã đầy — không mở van xả thêm.'
              : 'Bình cấp nước đã cạn! Hãy nhấn "Đổ đầy 1L" để tiếp thêm nước cất.',
            'warning',
          );
          return;
        }
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: reconcileCumulativeLabMeasurements(
            prev.instances.map((item) => {
              if (item.instanceId === instanceId) {
                return {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    liquidLevelMl: plan.nextSourceMl,
                    baseLiquidLevelMl: plan.nextSourceMl,
                    isValveOpen: true,
                  },
                };
              }
              if (item.instanceId === vessel.instanceId) {
                return {
                  ...item,
                  instanceState: {
                    ...item.instanceState,
                    liquidLevelMl: plan.nextTargetMl,
                    baseLiquidLevelMl: plan.nextTargetMl,
                  },
                };
              }
              return item;
            }),
          ),
        }));
        window.setTimeout(closeValve, 1100);
        labSoundEngine.play('water-pour', {
          fillRatio: Math.min(1, plan.nextTargetMl / Math.max(10, vesselCapMl)),
          intensity: 1,
        });
        notify(
          `Đã mở van xả +${plan.transferredMl.toFixed(1)} ml nước vào vật hứng (mực nước: ${plan.nextTargetMl.toFixed(1)} ml).`,
          'success',
        );
      }
    },
    [scene.instances, assetsMap, notify, reconcileCumulativeLabMeasurements],
  );
  handleValveToggleRef.current = handleValveToggle;

  // Inspector switch van phát CustomEvent để đi qua cùng transition
  // (DeviceControlInspector không ghi thẳng isValveOpen nữa).
  useEffect(() => {
    const onValveToggle = (e: Event) => {
      const d = (e as CustomEvent<{ instanceId?: string }>).detail;
      if (typeof d?.instanceId === 'string') handleValveToggle(d.instanceId);
    };
    window.addEventListener('openlab:valve-toggle', onValveToggle);
    return () => window.removeEventListener('openlab:valve-toggle', onValveToggle);
  }, [handleValveToggle]);

  // Volumetric Water Dispenser Valve Handler (Mở van lấy nước chính xác theo số ml nhập vào)
  const handleDispenseWaterVolume = useCallback(
    (
      targetInstanceId: string,
      volumeMl: number,
      mode: 'add' | 'set' | 'refill-dispenser',
    ) => {
      if (mode === 'refill-dispenser') {
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((inst) =>
            inst.instanceId === targetInstanceId
              ? {
                  ...inst,
                  instanceState: {
                    ...inst.instanceState,
                    baseLiquidLevelMl: 1000,
                    liquidLevelMl: 1000,
                    isValveOpen: false,
                  },
                }
              : inst,
          ),
        }));
        notify(
          'Đã châm đầy 1000.0 ml nước cất vào Bình cấp nước định lượng.',
          'success',
        );
        return;
      }

      const targetInst = scene.instances.find(
        (i) => i.instanceId === targetInstanceId,
      );
      if (!targetInst) return;
      const targetAsset = assetsMap.get(targetInst.assetId);
      const targetArch = targetAsset?.geometry.proceduralArchetype;
      const maxCap =
        targetArch === 'overflow-can'
          ? 210
          : targetAsset?.scientificProperties.capacity?.value ?? 100;
      const curBaseMl = knownLiquidMl(targetInst.instanceState);

      const dispenserInst = scene.instances.find(
        (i) =>
          i.visible &&
          assetsMap.get(i.assetId)?.geometry.proceduralArchetype ===
            'water-dispenser',
      );
      const availDispenserMl = dispenserInst
        ? (knownLiquidMl(dispenserInst.instanceState) ?? 0)
        : 0;

      // P1-2 (kiểm định 21/12): mode 'add' đi qua cùng transition bảo
      // toàn planValveTransfer — chỉ khi chuyển > 0 ml mới bật cờ
      // isValveOpen/tiếng rót; đích đầy hoặc nguồn cạn thì guard chặn,
      // không hiện dòng chảy "+0,0 ml". Mode 'set' là chỉnh chuẩn của
      // giáo viên: không chạm bình cấp, không hiện dòng chảy van.
      if (mode === 'add' && !dispenserInst) {
        notify('Chưa có Bình cấp nước trên bàn — không mở van xả.', 'warning');
        return;
      }
      if (mode === 'add' && curBaseMl === null) {
        // Ngày 5 R1: mực đích chưa đo thì không xả van bịa số.
        notify('Mực nước vật hứng chưa đo — không mở van xả.', 'warning');
        return;
      }
      const plan =
        mode === 'add'
          ? planValveTransfer({
              sourceMl: availDispenserMl,
              targetMl: curBaseMl ?? 0,
              targetCapacityMl: maxCap,
              requestedMl: volumeMl,
            })
          : null;
      if (plan && !plan.valveOpen) {
        notify(
          plan.blockedReason === 'target-full'
            ? 'Vật hứng đã đầy — không mở van xả thêm.'
            : 'Bình cấp nước đã cạn! Hãy nhấn "Đổ đầy 1L" để tiếp thêm nước cất.',
          'warning',
        );
        return;
      }
      const actualAddedMl = plan ? plan.transferredMl : 0;
      const finalBaseMl = plan
        ? plan.nextTargetMl
        : Number(Math.max(0, Math.min(maxCap, volumeMl)).toFixed(1));

      if (targetArch === 'graduated-cylinder') {
        setInitialVolumeCm3(finalBaseMl);
      }

      setScene((prev) => {
        const draft = prev.instances.map((inst) => {
          if (plan && dispenserInst && inst.instanceId === dispenserInst.instanceId) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                baseLiquidLevelMl: plan.nextSourceMl,
                liquidLevelMl: plan.nextSourceMl,
                isValveOpen: plan.valveOpen,
              },
            };
          }
          if (inst.instanceId === targetInstanceId) {
            const dispRotY = dispenserInst?.transform.rotationRad[1] ?? 0;
            // Vòng 9 (1): vị trí vật cạnh bình chiết — kẹp theo MÉP bbox vật.
            const [dispNextX, dispNextZ] = dispenserInst
              ? clampToBench({
                  positionM: [
                    dispenserInst.transform.positionM[0] + Math.cos(dispRotY) * 0.095,
                    0,
                    dispenserInst.transform.positionM[2] - Math.sin(dispRotY) * 0.095,
                  ],
                  bboxM: assetsMap.get(inst.assetId)?.geometry.boundingBoxM,
                  rotationRadY: inst.transform.rotationRad[1] ?? 0,
                })
              : [inst.transform.positionM[0], inst.transform.positionM[2]];
            const nextPosM: [number, number, number] =
              dispenserInst &&
              inst.instanceState.attachmentSlot !== 'balance-pan'
                ? [dispNextX, 0, dispNextZ]
                : inst.transform.positionM;
            return {
              ...inst,
              transform: {
                ...inst.transform,
                positionM: nextPosM,
              },
              instanceState: {
                ...inst.instanceState,
                baseLiquidLevelMl: finalBaseMl,
                liquidLevelMl: finalBaseMl,
                overflowingVolumeMl: 0,
                attachedToInstanceId:
                  dispenserInst &&
                  inst.instanceState.attachmentSlot !== 'balance-pan'
                    ? dispenserInst.instanceId
                    : inst.instanceState.attachedToInstanceId,
                attachmentSlot:
                  dispenserInst &&
                  inst.instanceState.attachmentSlot !== 'balance-pan'
                    ? ('dispenser-outlet' as const)
                    : inst.instanceState.attachmentSlot,
              },
            };
          }
          return inst;
        });
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: reconcileCumulativeLabMeasurements(draft),
        };
      });

      // Tự động đóng van 3D sau khi xả xong (1.1 giây) — chỉ khi có
      // dòng chảy thật (plan chuyển > 0 ml).
      if (plan && dispenserInst) {
        window.setTimeout(() => {
          setScene((prev) => ({
            ...prev,
            instances: prev.instances.map((inst) =>
              inst.instanceId === dispenserInst.instanceId
                ? {
                    ...inst,
                    instanceState: {
                      ...inst.instanceState,
                      isValveOpen: false,
                    },
                  }
                : inst,
            ),
          }));
        }, 1100);
      }

      if (plan) {
        labSoundEngine.play('water-pour', {
          fillRatio: Math.min(1, finalBaseMl / Math.max(10, maxCap)),
          intensity: 1,
        });
      }

      notify(
        mode === 'add'
          ? `Đã mở van xả +${actualAddedMl.toFixed(1)} ml nước vào "${targetInst.customLabel || targetAsset?.name.vi}" → Mực nước hiện tại: ${finalBaseMl.toFixed(1)} ml.`
          : `Đã điều chỉnh chuẩn lượng nước trong "${targetInst.customLabel || targetAsset?.name.vi}" = ${finalBaseMl.toFixed(1)} ml.`,
        'success',
      );
    },
    [
      scene.instances,
      assetsMap,
      reconcileCumulativeLabMeasurements,
      notify,
    ],
  );

  // Continuous Tilt-Pour Transfer Handler (from Tinkercad-style circular rotation handle on liquid vessels)
  const handleContinuousPourTransfer = useCallback(
    (
      sourceInstanceId: string,
      targetInstanceId: string | null,
      nextSourceMl: number,
      nextTargetMl: number | null,
      pouredMl: number,
    ) => {
      if (pouredMl <= 0.05) return;
      const srcInst = scene.instances.find(
        (i) => i.instanceId === sourceInstanceId,
      );
      const dstInst = targetInstanceId
        ? scene.instances.find((i) => i.instanceId === targetInstanceId)
        : null;
      const srcAsset = srcInst ? assetsMap.get(srcInst.assetId) : null;
      const dstAsset = dstInst ? assetsMap.get(dstInst.assetId) : null;
      const dstArch = dstAsset?.geometry.proceduralArchetype;

      // Ngày 5 R4: không tin số caller — kiểm bảo toàn với state
      // hiện tại, thiếu state/sai bảo toàn/vượt dung tích = từ chối.
      const dstCapMl =
        dstArch === 'overflow-can'
          ? 210
          : dstAsset?.scientificProperties.capacity?.value ?? 100;
      const verified = verifyContinuousPourCommit({
        currentSourceMl: srcInst ? knownLiquidMl(srcInst.instanceState) : null,
        currentTargetMl: dstInst ? knownLiquidMl(dstInst.instanceState) : null,
        targetCapacityMl: dstCapMl,
        nextSourceMl,
        nextTargetMl,
        pouredMl,
      });
      if (!verified) return;
      const cleanSrcMl = Number(verified.nextSourceMl.toFixed(1));
      const cleanDstMl =
        verified.nextTargetMl !== null
          ? Number(verified.nextTargetMl.toFixed(1))
          : null;

      if (dstArch === 'graduated-cylinder' && cleanDstMl !== null) {
        setInitialVolumeCm3(cleanDstMl);
      }

      setScene((prev) => {
        const updated = prev.instances.map((inst) => {
          if (inst.instanceId === sourceInstanceId) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                baseLiquidLevelMl: cleanSrcMl,
                liquidLevelMl: cleanSrcMl,
              },
            };
          }
          if (
            targetInstanceId &&
            inst.instanceId === targetInstanceId &&
            cleanDstMl !== null
          ) {
            return {
              ...inst,
              instanceState: {
                ...inst.instanceState,
                baseLiquidLevelMl: cleanDstMl,
                liquidLevelMl: cleanDstMl,
              },
            };
          }
          return inst;
        });
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          updatedAt: new Date().toISOString(),
          instances: reconcileCumulativeLabMeasurements(updated),
        };
      });

      labSoundEngine.play('water-pour', {
        fillRatio:
          cleanDstMl !== null
            ? Math.min(1, cleanDstMl / 100)
            : Math.min(1, cleanSrcMl / 100),
        intensity: 0.9,
      });

      if (dstInst && dstAsset && cleanDstMl !== null) {
        notify(
          `Đã nghiêng rót +${pouredMl.toFixed(1)} ml từ "${srcInst?.customLabel || srcAsset?.name.vi}" sang "${dstInst.customLabel || dstAsset.name.vi}" (Còn ${cleanSrcMl.toFixed(1)} ml → Bình nhận: ${cleanDstMl.toFixed(1)} ml).`,
          'success',
        );
      } else {
        notify(
          `Đã nghiêng đổ bớt ${pouredMl.toFixed(1)} ml nước khỏi "${srcInst?.customLabel || srcAsset?.name.vi}" (Mực nước còn lại: ${cleanSrcMl.toFixed(1)} ml).`,
          'info',
        );
      }
    },
    [scene.instances, assetsMap, reconcileCumulativeLabMeasurements, notify],
  );
  handleQuickLabActionRef.current = handleQuickLabAction;

  // Iron Man Ngày 5 parity phím (sửa P1-3 kiểm định 21/12):
  // R = rót 20 ml từ vật chứa đang chọn CHỈ khi mỏ rót (mép vật
  // hướng về đích) trên miệng đích như tay/gizmo; ngoài miệng đích
  // thì tràn thật trừ nguồn + hiện vũng, đích đầy cũng tràn — ba
  // đường một hành vi. K = lượt khuấy phím ghi trường riêng
  // keyboardStirSweeps (guard WF-10 không đọc, không bịa lượt tay)
  // và chỉ khi vật chứa có mực đã biết > 0.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== 'r' && key !== 'k') return;
      const sel = scene.instances.find((i) => i.instanceId === selectedInstanceId);
      if (!sel) return;
      const selAsset = assetsMap.get(sel.assetId);
      const selArch = selAsset?.geometry.proceduralArchetype;
      if (!isLiquidVesselArchetype(selArch)) return;
      if (key === 'k') {
        const levelMl = knownLiquidMl(sel.instanceState);
        if (levelMl === null || levelMl <= 0) return;
        setScene((prev) => ({
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: prev.instances.map((inst) =>
            inst.instanceId === sel.instanceId
              ? { ...inst, instanceState: { ...inst.instanceState, keyboardStirSweeps: (inst.instanceState.keyboardStirSweeps ?? 0) + 1 } }
              : inst,
          ),
        }));
        return;
      }
      const dst = scene.instances
        .filter((i) => i.instanceId !== sel.instanceId && i.visible && i.instanceState.attachmentSlot !== 'shelf' && isLiquidVesselArchetype(assetsMap.get(i.assetId)?.geometry.proceduralArchetype))
        .sort((a, b) => Math.hypot(a.transform.positionM[0] - sel.transform.positionM[0], a.transform.positionM[2] - sel.transform.positionM[2]) - Math.hypot(b.transform.positionM[0] - sel.transform.positionM[0], b.transform.positionM[2] - sel.transform.positionM[2]))[0];
      const selW = selAsset?.geometry.boundingBoxM.width ?? 0.08;
      const selH = selAsset?.geometry.boundingBoxM.height ?? 0.14;
      let mouthOver = false;
      let lipXM = sel.transform.positionM[0] + selW * 0.46;
      let lipZM = sel.transform.positionM[2];
      if (dst) {
        const dx = dst.transform.positionM[0] - sel.transform.positionM[0];
        const dz = dst.transform.positionM[2] - sel.transform.positionM[2];
        const dist = Math.hypot(dx, dz) || 1;
        lipXM = sel.transform.positionM[0] + (dx / dist) * selW * 0.46;
        lipZM = sel.transform.positionM[2] + (dz / dist) * selW * 0.46;
        const dstAsset0 = assetsMap.get(dst.assetId);
        mouthOver = mouthOverReceiverM({
          lipXM,
          lipZM,
          receiverXM: dst.transform.positionM[0],
          receiverZM: dst.transform.positionM[2],
          receiverMouthRadiusM: Math.min(
            dstAsset0?.geometry.boundingBoxM.width ?? 0.08,
            dstAsset0?.geometry.boundingBoxM.depth ?? 0.08,
          ) * 0.4,
        });
      }
      const dstAsset = dst ? assetsMap.get(dst.assetId) : null;
      const dstCap = dstAsset?.geometry.proceduralArchetype === 'overflow-can' ? 210 : dstAsset?.scientificProperties.capacity?.value ?? 100;
      const plan = planLiquidTransfer({
        sourceMl: knownLiquidMl(sel.instanceState),
        targetMl: dst ? knownLiquidMl(dst.instanceState) : null,
        targetCapacityMl: dstCap,
        requestedMl: 20,
        mouthOverTarget: mouthOver,
      });
      if (plan.pouredMl + plan.spilledMl <= 0) return;
      if (plan.spilledMl > 0) {
        window.dispatchEvent(
          new CustomEvent('openlab:hand-pour-spill', {
            detail: {
              lipXM,
              lipZM,
              lipYM: sel.transform.positionM[1] + selH * 0.92,
              tiltDeg: 45,
              spilledMl: plan.spilledMl,
            },
          }),
        );
      }
      setScene((prev) => {
        const updated = prev.instances.map((inst) => {
          if (inst.instanceId === sel.instanceId) return { ...inst, instanceState: { ...inst.instanceState, baseLiquidLevelMl: Number(plan.nextSourceMl.toFixed(2)), liquidLevelMl: Number(plan.nextSourceMl.toFixed(2)) } };
          if (mouthOver && dst && inst.instanceId === dst.instanceId && plan.nextTargetMl !== null) return { ...inst, instanceState: { ...inst.instanceState, baseLiquidLevelMl: Number(plan.nextTargetMl.toFixed(2)), liquidLevelMl: Number(plan.nextTargetMl.toFixed(2)) } };
          return inst;
        });
        return { ...prev, sceneRevision: prev.sceneRevision + 1, instances: reconcileCumulativeLabMeasurements(updated) };
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scene.instances, selectedInstanceId, assetsMap, reconcileCumulativeLabMeasurements]);

  // Vòng 61 (tap-3D): châm lửa đi đường đèn — App nghe sự kiện nút tay của
  // chính mình. Lý do không gọi trực tiếp trong applyHandSessionEffects
  // (:2787): handleQuickToggleBurnerFlame là useCallback ở :4373, đổi mỗi
  // lần scene đổi — gọi trực tiếp sẽ TDZ ở deps, giữ bản đầu thì stale
  // (nextLit tính từ scene.instances cũ → chỉ bật, không bao giờ tắt).
  // Viewport bỏ qua 'burner-flame' (xem listener 'openlab:hand-button-press').
  useEffect(() => {
    const onHandButtonPress = (e: Event) => {
      const d = (e as CustomEvent<{ buttonId?: string }>).detail;
      if (d?.buttonId === 'burner-flame') handleQuickToggleBurnerFlame();
    };
    window.addEventListener('openlab:hand-button-press', onHandButtonPress);
    return () => window.removeEventListener('openlab:hand-button-press', onHandButtonPress);
  }, [handleQuickToggleBurnerFlame]);

  const handleUpdateInstanceState = useCallback(
    (
      instanceId: string,
      patch: Partial<SceneInstance['instanceState']>,
      notificationMsg?: string,
    ) => {
      const targetInst = scene.instances.find((i) => i.instanceId === instanceId);
      if (targetInst) {
        const customMod = htmlEquipmentModuleRegistry.getModule(targetInst.assetId);
        if (customMod) {
          const ctrl = customMod.moduleControls;
          const nextVal = Number(
            (patch as Record<string, unknown>)[ctrl.stateKey] ?? ctrl.defaultValue,
          );
          if (customMod.playEquipmentSound && !labSoundEngine.isMuted()) {
            try {
              customMod.playEquipmentSound('change-state', nextVal);
            } catch {
              labSoundEngine.play(ctrl.soundPhenomenon ?? 'probe-measure', {
                value: nextVal,
              });
            }
          } else {
            labSoundEngine.play(ctrl.soundPhenomenon ?? 'probe-measure', {
              value: nextVal,
            });
          }
        }
      }

      // C-18/C-19 (Vòng 4): vặn biến trở là một thao tác đo được — đánh dấu đã chỉnh
      // để guard WF-12 b.3 phân biệt "đã vặn" với "để nguyên 10 Ω mặc định".
      const effectivePatch: Partial<SceneInstance['instanceState']> = { ...patch };
      if (
        typeof patch.rheostatOhms === 'number' &&
        targetInst &&
        patch.rheostatOhms !== targetInst.instanceState.rheostatOhms
      ) {
        effectivePatch.rheostatAdjusted = true;
      }
      setScene((prev) => {
        const draft = prev.instances.map((inst) =>
          inst.instanceId === instanceId
            ? {
                ...inst,
                instanceState: {
                  ...inst.instanceState,
                  ...effectivePatch,
                },
              }
            : inst,
        );
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          instances: reconcileCumulativeLabMeasurements(draft),
        };
      });
      if (notificationMsg) {
        notify(notificationMsg, 'info');
      }
    },
    [scene.instances, reconcileCumulativeLabMeasurements, notify],
  );

  // GĐ1 P1-1: mirror handleUpdateInstanceState cho applyHandSliderValue
  // (khai báo trước hàm này — ref tránh TDZ/stale closure như mẫu dock).
  handleUpdateInstanceStateRef.current = handleUpdateInstanceState;

  // Vòng 13 (1d): cập nhật danh sách dây nối mạch điện toàn cục
  // (scene.circuitWires) — LabViewport3D gọi khi học sinh nối/tháo dây.
  // Đặt ref TRƯỚC setScene vì reconcile trong updater đọc circuitWiresRef
  // (ref chỉ đồng bộ lại ở lần render sau); reconcile chạy lại nên số đo +
  // meterWiring cập nhật theo ngay trong cùng lần bấm.
  const handleUpdateCircuitWires = useCallback((nextWires: CircuitWire[]) => {
    circuitWiresRef.current = nextWires;
    setScene((prev) => ({
      ...prev,
      sceneRevision: prev.sceneRevision + 1,
      circuitWires: nextWires,
      instances: reconcileCumulativeLabMeasurements(prev.instances),
    }));
  }, [reconcileCumulativeLabMeasurements]);
  handleUpdateCircuitWiresRef.current = handleUpdateCircuitWires;

  const handleToggleInstanceVisibility = useCallback((instanceId: string) => {
    setScene((prev) => ({
      ...prev,
      instances: prev.instances.map((inst) =>
        inst.instanceId === instanceId ? { ...inst, visible: !inst.visible } : inst,
      ),
    }));
  }, []);

  const handleToggleInstanceLock = useCallback((instanceId: string) => {
    setScene((prev) => ({
      ...prev,
      instances: prev.instances.map((inst) =>
        inst.instanceId === instanceId ? { ...inst, locked: !inst.locked } : inst,
      ),
    }));
  }, []);

  const handleDuplicateInstance = useCallback(
    (instanceId: string) => {
      const source = scene.instances.find((i) => i.instanceId === instanceId);
      if (!source) return;
      // Vòng 9 (1): bản sao đặt cạnh bản gốc — kẹp theo MÉP bbox.
      const [dupX, dupZ] = clampToBench({
        positionM: [source.transform.positionM[0] + 0.09, 0, source.transform.positionM[2] + 0.06],
        bboxM: assetsMap.get(source.assetId)?.geometry.boundingBoxM,
        rotationRadY: source.transform.rotationRad[1] ?? 0,
      });
      handleAddAssetToScene(source.assetId, [dupX, 0, dupZ]);
    },
    [scene.instances, handleAddAssetToScene],
  );

  const handleDeleteInstance = useCallback(
    (instanceId: string) => {
      const target = scene.instances.find((i) => i.instanceId === instanceId);
      // Vòng 13 (1d): xoá thiết bị thì xoá luôn các dây đang gắn vào nó
      // (dây tới thiết bị đã xoá không còn ý nghĩa; solver cũng loại dây này).
      const nextWires = (scene.circuitWires ?? []).filter(
        (w) => w.from.instanceId !== instanceId && w.to.instanceId !== instanceId,
      );
      circuitWiresRef.current = nextWires;
      setScene((prev) => {
        const remaining = prev.instances
          .filter((i) => i.instanceId !== instanceId)
          .map((item) =>
            item.instanceState.attachedToInstanceId === instanceId
              ? item.instanceState.attachmentSlot === 'on-gauze'
                ? // Vòng 25: vật trên lưới để reconcile/invalidateGauzeAttachments
                  // hạ (tìm chỗ đáp trống, tránh chồng lên đèn) thay vì hạ
                  // thẳng tại XZ cũ ở đây — hạ thẳng sẽ đáp lên đèn cồn đang
                  // ở đúng dưới tâm lưới trong setup WF-11.
                  item
                : {
                    ...item,
                    transform: {
                      ...item.transform,
                      positionM: [
                        item.transform.positionM[0],
                        0,
                        item.transform.positionM[2],
                      ] as [number, number, number],
                    },
                    instanceState: {
                      ...item.instanceState,
                      attachedToInstanceId: null,
                      attachmentSlot: 'bench' as const,
                    },
                  }
              : item,
          );
        return {
          ...prev,
          sceneRevision: prev.sceneRevision + 1,
          circuitWires: nextWires,
          instances: reconcileCumulativeLabMeasurements(remaining),
        };
      });
      if (selectedInstanceId === instanceId) {
        setSelectedInstanceId(null);
      }
      labSoundEngine.play('wood-place', { intensity: 0.75 });
      if (target) {
        notify(
          `Đã xóa "${target.customLabel || target.assetId}" khỏi khu vực mô phỏng.`,
          'warning',
        );
      }
    },
    [
      scene.instances,
      selectedInstanceId,
      reconcileCumulativeLabMeasurements,
      notify,
    ],
  );

  // Reset Scene to Initial Layout
  const handleResetScene = useCallback(() => {
    const fresh = sceneRepository.cloneInitialScene();
    setScene(fresh);
    setSelectedInstanceId(null);
    setViewMode('lab-scene');
    setStudentGuidedStep(1);
    setMeasuredMassG(null);
    setFinalVolumeCm3(null);
    notify('Đã đặt lại bàn gỗ thí nghiệm và bảng kết quả về trạng thái ban đầu.', 'info');
  }, [notify]);

  // Switch Environment
  const handleSelectEnvironment = useCallback(
    (environmentId: string) => {
      const env = environmentRepository.getById(environmentId);
      if (!env) return;
      setScene((prev) => ({
        ...prev,
        sceneRevision: prev.sceneRevision + 1,
        environmentId,
      }));
      notify(`Đã đổi không gian sang "${env.name.vi}".`, 'success');
    },
    [notify],
  );

  // Switch Active Experiment (Pre-populates required equipment onto Khu trưng bày 2-tier shelf)
  const handleSelectExperiment = useCallback(
    (experimentId: string, clearWorkbenchForNewLesson = true) => {
      const canonicalId =
        experimentId === 'OL3D-EXP-DENSITY-0001'
          ? 'OL3D-EXP-DENSITY-SOLID-0001'
          : experimentId;
      const exp = experimentRepository.getById(canonicalId);
      if (!exp) return;

      const kit = kitRepository.getById(exp.recommendedKitId);
      const stepAssetIds = Array.from(
        new Set(exp.steps.flatMap((s) => s.requiredAssetIds)),
      );
      const kitAssetIds = kit ? kit.items.map((i) => i.assetId) : [];
      const suggestedIds = Array.from(
        new Set([...kitAssetIds, ...stepAssetIds]),
      );

      if (suggestedIds.length > 0) {
        populateShelfWithSuggestedAssets(
          suggestedIds,
          // Vòng 9 (2a): topicLabelVi dùng cho notify tiếng Việt — lấy .vi.
          exp.title.vi,
          clearWorkbenchForNewLesson,
        );
      }

      setScene((prev) => ({
        ...prev,
        experimentId: exp.experimentId,
        environmentId: exp.recommendedEnvironmentId || prev.environmentId,
      }));
      if (clearWorkbenchForNewLesson) {
        setMeasuredMassG(null);
        setFinalVolumeCm3(null);
        setInitialVolumeCm3(50);
      }
      setSelectedInstanceId(null);
      setCurrentStepIndex(0);
      setStudentGuidedStep(1);
    },
    [populateShelfWithSuggestedAssets],
  );

  // Pre-populate Khu trưng bày when user selects a Topic / Category in the Equipment Sidebar
  const handleSelectTopicCategory = useCallback(
    (categoryId: string, labelVi: string) => {
      const TOPIC_SHELF_MAP: Record<string, string[]> = {
        all: [
          'OL3D-EQP-BAL-0001',
          'OL3D-EQP-SLD-0001',
          'OL3D-EQP-CYL-0001',
          'OL3D-EQP-OVF-0001',
          'OL3D-EQP-BKR-0001',
          'OL3D-EQP-WDP-1000',
        ],
        'optical-equipment': [
          'OL3D-EQP-OBN-0001',
          'OL3D-EQP-OLP-0001',
          'OL3D-EQP-FOB-0001',
          'OL3D-EQP-OPT-0001',
          'OL3D-EQP-SCR-0001',
          'OL3D-EQP-PSU-0001',
          'OL3D-EQP-LBX-0001',
        ],
        'electrical-equipment': [
          'OL3D-EQP-PSU-0001',
          'OL3D-EQP-GLV-0001',
          'OL3D-EQP-DMM-0001',
          'OL3D-EQP-COIL-0001',
          'OL3D-EQP-STD-0001',
        ],
        'chemical-apparatus': [
          'OL3D-EQP-BKR-0001',
          'OL3D-EQP-FLK-0001',
          'OL3D-EQP-SEP-0001',
          'OL3D-EQP-DSH-0001',
          'OL3D-EQP-DST-0001',
          'OL3D-EQP-WDP-1000',
        ],
        'biology-microscopy': [
          'OL3D-EQP-MIC-0001',
          'OL3D-EQP-DNA-0001',
          'OL3D-EQP-MAG-0001',
          'OL3D-EQP-DSH-0001',
          'OL3D-EQP-BKR-0001',
        ],
        'mass-measurement': [
          'OL3D-EQP-BAL-0001',
          'OL3D-EQP-WGT-0001',
          'OL3D-EQP-SLD-0001',
          'OL3D-EQP-SPH-0001',
          'OL3D-EQP-BLK-0001',
          'OL3D-EQP-BKR-0001',
        ],
        'volume-measurement': [
          'OL3D-EQP-CYL-0001',
          'OL3D-EQP-OVF-0001',
          'OL3D-EQP-BKR-0001',
          'OL3D-EQP-WDP-1000',
          'OL3D-EQP-SLD-0001',
          'OL3D-EQP-BAL-0001',
        ],
        'force-measurement': [
          'OL3D-EQP-DYN-0001',
          'OL3D-EQP-CAL-0001',
          'OL3D-EQP-THM-0001',
          'OL3D-EQP-STD-0001',
          'OL3D-EQP-SLD-0001',
          'OL3D-EQP-WGT-0001',
          'OL3D-EQP-TRK-0001',
          'OL3D-EQP-PHO-0001',
          'OL3D-EQP-PHO-0002',
        ],
        'thermal-equipment': [
          'OL3D-EQP-STD-0001',
          'OL3D-EQP-BKR-0001',
          'OL3D-EQP-ALC-0001',
          'OL3D-EQP-THM-0001',
          'OL3D-EQP-STW-0001',
        ],
        specimens: [
          'OL3D-EQP-SLD-0001',
          'OL3D-EQP-SPH-0001',
          'OL3D-EQP-BLK-0001',
          'OL3D-EQP-HLW-0001',
          'OL3D-EQP-WGT-0001',
          'OL3D-EQP-BAL-0001',
        ],
      };

      const suggested =
        TOPIC_SHELF_MAP[categoryId] ??
        allAssets
          .filter(
            (a) =>
              a.categoryIds?.includes(categoryId as EquipmentCategoryId) ||
              a.category === categoryId,
          )
          .slice(0, 6)
          .map((a) => a.assetId);

      if (suggested.length > 0) {
        populateShelfWithSuggestedAssets(suggested, labelVi, false);
      }
      if (categoryId === 'optical-equipment') {
        setScene((prev) => ({
          ...prev,
          experimentId: 'OL3D-EXP-OPTICS-LENS-0001',
        }));
      } else if (categoryId === 'thermal-equipment') {
        setScene((prev) => ({
          ...prev,
          experimentId: 'OL3D-EXP-THERMAL-BOIL-0001',
        }));
      }
    },
    [allAssets, populateShelfWithSuggestedAssets],
  );

  // Student Screen Navigation Handler
  const handleSelectStudentScreen = useCallback((screen: StudentScreenId) => {
    setStudentScreen(screen);
    if (screen === 'explore-equipment') {
      setViewMode('single-asset');
    } else if (screen === 'lab-room') {
      setViewMode('lab-scene');
    }
  }, []);

  // Teacher Section Navigation Handler
  const handleSelectNavSection = (section: NavSectionId) => {
    setActiveNavSection(section);
    if (section === 'overview' || section === 'governance') {
      setShowNeuralNetworkModal(true);
    } else if (section === 'library-3d') {
      setExplorerTab('equipment');
      setIsExplorerCollapsed(false);
    } else if (section === 'kits') {
      setExplorerTab('kits');
      setIsExplorerCollapsed(false);
    } else if (section === 'environments') {
      setExplorerTab('environments');
      setIsExplorerCollapsed(false);
    }
  };

  // Switch between Student and Teacher Roles
  const handleChangeUserRole = (nextRole: UserRoleMode) => {
    setUserRole(nextRole);
    if (nextRole === 'teacher') {
      setViewMode('lab-scene');
      setShowAxes(true);
    } else {
      setShowAxes(false);
      setShowDimensions(false);
    }
  };

  // Vòng 15 (C): cổng đồng ý camera trước lần bật đầu tiên (Nghị định
  // 13/2023 Điều 20); giáo viên đã tắt thì từ chối bật.
  // GĐ1 (§2.7): tắt camera giữa lúc cầm thì KHÔNG xóa handSessionRef ở đây —
  // cleanup của panel (unmount) dispatch 'tracking-lost' → App buông nhẹ
  // vật rồi mới xóa ref. Xóa ở đây sẽ nuốt mất lần buông đó, vật lơ lửng.
  // Cũng không hủy rAF rơi: vòng rơi không phụ thuộc camera, cứ rơi nốt
  // về bàn (hủy giữa chừng mới là lơ lửng).
  const handleToggleHandCamera = () => {
    if (isHandCameraEnabled) {
      // 13/12/2026 (lệnh user): tắt camera 1 bấm, không toast trung gian.
      setIsHandCameraEnabled(false);
      return;
    }
    if (isTeacherCameraDisabled) {
      notify(t('privacy.disabledToast'), 'warning');
      return;
    }
    // Vòng 40 (N-2): cờ đồng ý theo PHIÊN (sessionStorage) — đóng tab / hết
    // phiên thì hỏi lại; đổi học sinh trên máy dùng chung thì đóng tab là
    // hỏi lại. Cờ cũ vĩnh viễn ở localStorage không còn được đọc.
    if (typeof window !== 'undefined' && !hasCameraConsent(window.sessionStorage)) {
      setPrivacyModalVariant('consent');
      setShowPrivacyModal(true);
      return;
    }
    // 13/12/2026 (lệnh user): đã có đồng ý trong phiên → chạy thẳng nhận
    // dạng tay ngay (panel tự init/start khi mount), không toast chờ.
    setIsHandCameraEnabled(true);
  };

  // Vòng 15 (C): công tắc giáo viên tắt camera (cờ localStorage trên máy
  // giáo viên — xem cameraConsent.ts). Tắt công tắc khi camera đang bật thì
  // tắt luôn camera.
  const handleTeacherCameraDisabledChange = (disabled: boolean) => {
    setIsTeacherCameraDisabled(disabled);
    setTeacherCameraDisabled(window.localStorage, disabled);
    if (disabled) {
      if (isHandCameraEnabled) {
        // GĐ1 (§2.7): như handleToggleHandCamera — để cleanup của panel
        // buông nhẹ vật (xóa handSessionRef / hủy rAF ở đây sẽ làm vật lơ lửng).
        setIsHandCameraEnabled(false);
      }
      notify(t('privacy.disabledToast'), 'info');
    }
  };

  // 13/12/2026 P0-5 (audit 12/12): banner xác nhận module HTML đã lưu.
  // Registry nạp metadata nhưng KHÔNG chạy script module đã lưu cho tới
  // khi giáo viên xác nhận tại đây (script chạy ngay trong trang, không
  // sandbox cô lập; API nhạy cảm bị chặn cứng kể cả khi xác nhận).
  // Registry subscribe ở trên bump moduleRegistryRevision nên banner tự
  // cập nhật khi danh sách chờ thay đổi. Render trong cả hai nhánh
  // layout (học sinh/giáo viên) — hai nhánh loại trừ nhau theo userRole
  // nên không trùng. Nút có data-hand-clickable để tay bấm được.
  const pendingStoredModules = htmlEquipmentModuleRegistry.hasPendingStoredModules()
    ? htmlEquipmentModuleRegistry.getPendingStoredModules()
    : [];
  const pendingModuleBanner =
    pendingStoredModules.length > 0 ? (
      <div
        role="alert"
        className="mx-2 mt-2 rounded-[10px] border-[1.5px] border-[#D97706]/70 bg-[#FFFBEB] text-[#451A03] p-3 space-y-1.5 shrink-0 max-h-[40%] overflow-y-auto"
      >
        <p className="text-[13.5px] font-extrabold leading-snug">
          {t('moduleSecurity.pendingTitle')}
        </p>
        <p className="text-[12.5px] leading-snug">
          {t('moduleSecurity.pendingBody')}
        </p>
        <ul className="space-y-1.5">
          {pendingStoredModules.map((mod) => (
            <li
              key={mod.assetId}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]"
            >
              <span className="font-bold">{mod.nameVi}</span>
              <span className="text-[#92400E]">({mod.assetId})</span>
              {mod.blockedSensitiveApis.length > 0 && (
                <span className="font-semibold text-[#B91C1C]">
                  {t('moduleSecurity.pendingBlocked', {
                    apis: mod.blockedSensitiveApis.join(', '),
                  })}
                </span>
              )}
              <button
                type="button"
                data-hand-clickable={`module-security-confirm-${mod.assetId}`}
                onClick={() =>
                  htmlEquipmentModuleRegistry.confirmStoredModule(mod.assetId)
                }
                className="py-1 px-3 rounded-[8px] bg-[#1D63E8] hover:bg-[#1552C7] text-white font-extrabold text-[12.5px] cursor-pointer"
              >
                {t('moduleSecurity.confirmOne')}
              </button>
              <button
                type="button"
                data-hand-clickable={`module-security-dismiss-${mod.assetId}`}
                onClick={() =>
                  htmlEquipmentModuleRegistry.dismissPendingStoredModule(
                    mod.assetId,
                  )
                }
                className="py-1 px-3 rounded-[8px] border border-[#D97706]/60 bg-white hover:bg-[#FEF3C7] font-bold text-[12.5px] cursor-pointer"
              >
                {t('moduleSecurity.dismiss')}
              </button>
            </li>
          ))}
        </ul>
        {pendingStoredModules.length > 1 && (
          <button
            type="button"
            data-hand-clickable="module-security-confirm-all"
            onClick={() =>
              htmlEquipmentModuleRegistry.confirmAllPendingStoredModules()
            }
            className="py-1.5 px-4 rounded-[8px] bg-[#1D63E8] hover:bg-[#1552C7] text-white font-extrabold text-[13px] cursor-pointer"
          >
            {t('moduleSecurity.confirmAll')}
          </button>
        )}
      </div>
    ) : null;

  return (
    <div
      className={`ol3d-app-shell w-full overflow-hidden flex flex-col transition-colors ${
        isDarkMode
          ? 'bg-[#0B121E] text-slate-100'
          : 'bg-[#D5E0ED] text-[#123059]'
      }`}
    >
      {/* WCAG 2.2 AA (Vòng 6, việc 3): skip link — chỉ hiện khi focus bằng phím. */}
      <a href="#main-viewport" className="ol-skip-link">
        Bỏ qua tới phòng thí nghiệm
      </a>

      {/* A. Top Header Bar (~70px) with Library Toggle, Guide Toggle, Fullscreen Toggle & Dark Theme Toggle */}
      <TopNavBar
        userRole={userRole}
        studentScreen={studentScreen}
        activeSection={activeNavSection}
        globalSearch={searchQuery}
        headerProgressStep={headerProgressStep}
        studentGuidedStep={studentGuidedStep}
        guidedStepTitle={(activeExperiment.steps[studentGuidedStep - 1]?.title[lang] ?? '').replace(/^(Bước|Step)\s+\d+:\s*/i, '')}
        maxGuidedSteps={activeExperiment.steps.length || 5}
        isDarkMode={isDarkMode}
        isLibraryOpen={!isExplorerCollapsed}
        isGuideOpen={isStudentGuideOpen}
        isFullscreen={isViewportFullscreen}
        isNeuralGuideEnabled={isNeuralGuideEnabled}
        isSocraticAutoPopupEnabled={isSocraticAutoPopupEnabled}
        onToggleSocraticAutoPopup={() => {
          const next = !isSocraticAutoPopupEnabled;
          setIsSocraticAutoPopupEnabled(next);
          try {
            window.localStorage.setItem('ol3d_socratic_auto_popup', next ? 'true' : 'false');
          } catch {
            // Ignore in sandbox
          }
          window.dispatchEvent(
            new CustomEvent('openlab:socratic-auto-popup-toggle', { detail: { enabled: next } }),
          );
        }}
        isHandDiagEnabled={isHandDiagEnabled}
        onToggleHandDiag={() => {
          const next = !isHandDiagEnabled;
          setIsHandDiagEnabled(next);
          try {
            window.localStorage.setItem('ol3d_hand_diag', next ? 'true' : 'false');
          } catch {
            // Ignore in sandbox
          }
          window.dispatchEvent(
            new CustomEvent('openlab:hand-diag-toggle', { detail: { enabled: next } }),
          );
        }}
        onToggleNeuralGuide={() => {
          const next = neuralConnectionEngine.toggleGuideEnabled();
          setIsNeuralGuideEnabled(next);
          notify(
            next
              ? '🧠 Trợ lý Nơ-ron: ĐÃ BẬT (Hiện tia liên kết & chỉ dẫn thao tác)'
              : '🧠 Trợ lý Nơ-ron: ĐÃ TẮT (Chế độ tự do / Đánh giá thi)',
            next ? 'success' : 'info',
          );
        }}
        isHandCameraEnabled={isHandCameraEnabled}
        isCameraDisabledByTeacher={isTeacherCameraDisabled}
        onToggleHandCamera={handleToggleHandCamera}
        onOpenNeuralModal={() => {
          setNeuralModalTargetDeviceId(null);
          setShowNeuralNetworkModal(true);
        }}
        onOpenMicroMacroLens={() => setShowMicroMacroModal(true)}
        onOpenSaveProject={() => setShowSaveProjectModal(true)}
        onOpenProjectList={() => setShowOpenProjectModal(true)}
        savedProjectsCount={savedProjectsCount}
        ltiConnected={ltiSession?.authenticated === true}
        ltiUserName={ltiSession?.user?.name ?? null}
        onToggleDarkMode={() => setIsDarkMode((v) => !v)}
        onToggleLibraryPanel={handleToggleLibrarySidebar}
        onToggleGuidePanel={handleToggleStudentGuide}
        onToggleFullscreen={handleToggleViewportFullscreen}
        onChangeHeaderProgressStep={handleChangeHeaderProgressStep}
        onChangeGuidedStep={handleChangeStudentGuidedStep}
        onResetLab={handleResetScene}
        onChangeUserRole={handleChangeUserRole}
        onSelectStudentScreen={handleSelectStudentScreen}
        onOpenStudentHelp={() => setShowStudentHelpModal(true)}
        onSelectSection={handleSelectNavSection}
        onGlobalSearchChange={(val) => {
          setSearchQuery(val);
          if (explorerTab !== 'equipment') setExplorerTab('equipment');
          if (isExplorerCollapsed) setIsExplorerCollapsed(false);
        }}
        recentSearches={recentSearches}
        onCommitSearch={handleRecordRecentSearch}
        onSelectRecentSearch={handleSelectRecentSearch}
        onRemoveRecentSearch={handleRemoveRecentSearch}
        onClearRecentSearches={handleClearRecentSearches}
        onQuickAddSelectedAsset={() => {
          const targetId = activeInspectedAsset?.assetId ?? 'OL3D-EQP-BAL-0001';
          handleAddAssetToScene(targetId);
        }}
        notificationCount={recentLogs.length}
        recentLogs={recentLogs}
      />

      {/* Bảng tiến độ lớp trực tiếp (14/12/2026): thanh mỏng dưới TopNavBar
          — 2 nút phân biệt HS/GV + chỉ báo khi đã vào lớp; không che mô
          phỏng, không chú thích Bước. Chưa vào lớp: chỉ 2 nút nhỏ này. */}
      <div
        className={`flex items-center justify-end gap-1.5 px-2 py-1 shrink-0 ${
          isDarkMode ? 'bg-[#0B121E]' : 'bg-[#D5E0ED]'
        }`}
      >
        {classroomSnapshot.session &&
          classroomSnapshot.connection !== 'idle' && (
            <span
              role="status"
              className={`inline-flex items-center gap-1 text-[11px] font-extrabold ${
                isDarkMode ? 'text-slate-200' : 'text-[#123059]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full ${
                  classroomSnapshot.connection === 'connected'
                    ? 'bg-emerald-400'
                    : classroomSnapshot.connection === 'offline'
                      ? 'bg-red-400'
                      : classroomSnapshot.connection === 'expired'
                        ? 'bg-slate-400'
                        : 'bg-amber-300'
                }`}
              />
              {t('classroom.inClass', {
                code: classroomSnapshot.session.classCode,
              })}
            </span>
          )}
        <button
          type="button"
          data-hand-clickable="classroom-open-join"
          onClick={() => setShowClassroomJoin(true)}
          className="px-2 py-0.5 rounded-[6px] bg-[#1E6BFF] hover:bg-[#1552C7] border border-white/35 text-white text-[11px] font-extrabold cursor-pointer transition-colors"
        >
          {t('classroom.openJoin')}
        </button>
        <button
          type="button"
          data-hand-clickable="classroom-open-board"
          onClick={() => setShowTeacherBoard(true)}
          className="px-2 py-0.5 rounded-[6px] bg-[#0F766E] hover:bg-[#115E59] border border-white/35 text-white text-[11px] font-extrabold cursor-pointer transition-colors"
        >
          {t('classroom.openBoard')}
        </button>
      </div>
      {showClassroomJoin && (
        <div className="fixed right-2 top-24 z-50">
          <Suspense fallback={null}>
            <ClassroomJoinPanel
              open={showClassroomJoin}
              onClose={() => setShowClassroomJoin(false)}
              isDarkMode={isDarkMode}
            />
          </Suspense>
        </div>
      )}
      {showTeacherBoard && (
        <Suspense fallback={null}>
          <TeacherBoardPanel
            open={showTeacherBoard}
            onClose={() => setShowTeacherBoard(false)}
          />
        </Suspense>
      )}

      {/* Vòng (b): trạng thái nạp catalogAssets lần sơn đầu — skeleton khi đang tải, banner + nút thử lại khi lỗi; cảnh demo 6 vật vẫn render đồng bộ. */}
      {!catalogAssetsReady && (catalogAssetsError ? (
        <div role="alert" className="mx-2 mt-2 rounded-[10px] border-[1.5px] border-[#DC2626]/60 bg-white text-[#051630] p-3 space-y-1.5 shrink-0">
          <p className="text-[13.5px] font-extrabold leading-snug">Không tải được danh mục dụng cụ — kiểm tra mạng rồi thử lại</p>
          <p className="text-[12.5px] leading-snug">Couldn&apos;t load the equipment catalog — check your connection and try again. Bàn demo vẫn hiển thị.</p>
          <button type="button" onClick={handleRetryCatalogAssets} className="py-2 px-4 rounded-[8px] bg-[#1D63E8] hover:bg-[#1552C7] text-white font-extrabold text-[13.5px] cursor-pointer">Thử lại / Retry</button>
        </div>
      ) : (
        <div role="status" aria-live="polite" className="mx-2 mt-2 rounded-[10px] border-[1.5px] border-[#9BBBE0] bg-white/80 text-[#152E4D] p-3 space-y-2 shrink-0">
          <p className="text-[13px] font-bold">Đang tải danh mục dụng cụ… / Loading equipment catalog…</p>
          <div aria-hidden="true" className="flex gap-2"><span className="h-3.5 flex-1 rounded animate-pulse motion-reduce:animate-none bg-[#CFE2FA]" /><span className="h-3.5 flex-1 rounded animate-pulse motion-reduce:animate-none bg-[#CFE2FA]" /><span className="h-3.5 flex-1 rounded animate-pulse motion-reduce:animate-none bg-[#CFE2FA]" /></div>
        </div>
      ))}

      {/* Vòng 6 (D) — HUD FPS ẩn, chỉ hiện khi URL có ?perf=1. */}
      {typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('perf') === '1' && (
          <Suspense fallback={null}>
            <PerfHud />
          </Suspense>
        )}

      {/* HAND-01 (Vòng 2) — Panel camera nhận diện bàn tay, chỉ hiện khi bật. */}
      {isHandCameraEnabled && (
        <Suspense fallback={null}>
          <HandCameraPanel
            onHandEvent={handleHandEvent}
            onError={(msg) => {
              notify(msg, 'error');
              setIsHandCameraEnabled(false);
            }}
            // Vòng 47: danh sách cột X của vật trên kệ (scene.instances đã
            // reconcile — filter slot 'shelf' → map positionM[0]); panel
            // dùng để dính kệ theo X+cao (NCKH #3 §4.3). Tính trong render
            // (sau dòng :2784 nên không dời địa chỉ chuẩn).
            shelfXs={scene.instances
              .filter((i) => i.instanceState.attachmentSlot === 'shelf')
              .map((i) => i.transform.positionM[0])}
          />
        </Suspense>
      )}

      {/* Vòng 6 (B) — Panel xAPI (emitter + outbox), góc dưới-trái. */}
      <Suspense fallback={null}>
        <XapiPanel
          ltiConnected={ltiSession?.authenticated === true}
          onDisconnectLti={handleDisconnectLti}
          onOpenPrivacyPolicy={() => {
            setPrivacyModalVariant('policy');
            setShowPrivacyModal(true);
          }}
          onOpenCurriculumMap={() => setShowCurriculumMap(true)}
        />
      </Suspense>
      {/* Vòng 16 §4 (INT-11): bảng đối chiếu chương trình — lazy. */}
      {showCurriculumMap && !curriculumMinimized && (
        <Suspense fallback={null}>
          <CurriculumMapModal
            isOpen={showCurriculumMap}
            onClose={() => {
              setShowCurriculumMap(false);
              setCurriculumMinimized(false);
            }}
            onMinimize={() => setCurriculumMinimized(true)}
            onSelectWorkflow={(workflowId) => {
              // Vòng 64 (F1): viewport sở hữu engine — App chỉ phát event
              // + đóng modal (không import engine/barrel vào chunk chính).
              window.dispatchEvent(
                new CustomEvent('openlab:start-workflow', { detail: { workflowId } }),
              );
              setShowCurriculumMap(false);
              setCurriculumMinimized(false);
            }}
          />
        </Suspense>
      )}

      {showLessonPicker && lessonPickerEnabled() && (
        <Suspense fallback={null}>
          <LessonPickerModal
            isOpen={showLessonPicker}
            onClose={() => setShowLessonPicker(false)}
            benchHasEquipment={scene.instances.some(
              (inst) => inst.visible
                && inst.instanceState.attachmentSlot !== 'shelf',
            )}
            onSelectLesson={handleLoadLessonBench}
          />
        </Suspense>
      )}
      {geneticsLessonId && (
        <Suspense fallback={null}>
          <GeneticsLabModal
            lessonId={geneticsLessonId}
            onClose={() => setGeneticsLessonId(null)}
            onPassed={(lessonId, seed) => {
              // Chỉ ghi khi lõi geneticsCore đã chấm đúng trong modal;
              // guard WF-24..30 đọc cờ này trên mô hình DNA.
              setScene((prev) => ({
                ...prev,
                sceneRevision: prev.sceneRevision + 1,
                instances: prev.instances.map((inst) =>
                  inst.assetId === 'OL3D-EQP-DNA-0001'
                    && inst.instanceState.attachmentSlot !== 'shelf'
                    ? {
                        ...inst,
                        instanceState: {
                          ...inst.instanceState,
                          geneticsPassed: {
                            ...((inst.instanceState.geneticsPassed ?? {}) as Record<string, unknown>),
                            [lessonId]: true,
                          },
                          geneticsSeed: seed,
                        },
                      }
                    : inst,
                ),
              }));
            }}
          />
        </Suspense>
      )}
      {chemistryLessonId && (
        <Suspense fallback={null}>
          <ChemistryLabModal
            lessonId={chemistryLessonId}
            onClose={() => setChemistryLessonId(null)}
            onPassed={(lessonId, seed) => {
              // Chỉ ghi khi lõi chemistryCore đã chấm đúng trong modal;
              // guard WF-31..35 đọc cờ này trên ống nghiệm.
              setScene((prev) => ({
                ...prev,
                sceneRevision: prev.sceneRevision + 1,
                instances: prev.instances.map((inst) =>
                  inst.assetId === 'OL3D-EQP-TUB-0001'
                    && inst.instanceState.attachmentSlot !== 'shelf'
                    ? {
                        ...inst,
                        instanceState: {
                          ...inst.instanceState,
                          chemistryPassed: {
                            ...((inst.instanceState.chemistryPassed ?? {}) as Record<string, unknown>),
                            [lessonId]: true,
                          },
                          chemistrySeed: seed,
                        },
                      }
                    : inst,
                ),
              }));
            }}
          />
        </Suspense>
      )}
      {conceptLessonId && (
        <Suspense fallback={null}>
          <ConceptLabModal
            lessonId={conceptLessonId}
            onClose={() => setConceptLessonId(null)}
            onPassed={(lessonId, seed) => {
              // Chỉ ghi khi lõi conceptCore đã chấm đúng trong modal;
              // guard WF-52..58 đọc cờ này trên thiết bị neo của bài.
              setScene((prev) => ({
                ...prev,
                sceneRevision: prev.sceneRevision + 1,
                instances: prev.instances.map((inst) =>
                  // Neo bài thẻ có thể là bất kỳ thiết bị tương ứng bài
                  // (cốc/lực kế/pH kế/nhiệt kế...), đóng cờ lên mọi
                  // thiết bị trên bàn; guard vẫn đòi đúng neo có mặt.
                  inst.instanceState.attachmentSlot !== 'shelf'
                    ? {
                        ...inst,
                        instanceState: {
                          ...inst.instanceState,
                          conceptPassed: {
                            ...((inst.instanceState.conceptPassed ?? {}) as Record<string, unknown>),
                            [lessonId]: true,
                          },
                          conceptSeed: seed,
                        },
                      }
                    : inst,
                ),
              }));
            }}
          />
        </Suspense>
      )}
      {acRenewableTimelineLessonId && (
        <Suspense fallback={null}>
          <AcRenewableTimelineLabModal
            lessonId={acRenewableTimelineLessonId}
            onClose={() => setAcRenewableTimelineLessonId(null)}
            onState={(visual) => {
              // Trạng thái lõi Bài 15/17/51 ghi lên đúng thiết bị của bài
              // để model 3D (applyState) phản hồi cùng một nguồn sự thật.
              const ids = ['OL3D-EQP-ACS-0001', 'OL3D-EQP-TRF-0001', 'OL3D-EQP-LED-0001', 'OL3D-EQP-TLN-0001', 'OL3D-EQP-PV-0001', 'OL3D-EQP-WTB-0001', 'OL3D-EQP-HTB-0001', 'OL3D-EQP-TML-0001'];
              setScene((prev) => {
                // Chống ghi trùng: so từng khóa của visual một phần với
                // coreVisualState đã merge (so JSON hai phía không bao
                // giờ khớp vì phía đã merge còn khóa của bài khác).
                const targets = prev.instances.filter((i) => ids.includes(i.assetId));
                if (
                  targets.length > 0 &&
                  targets.every((inst) => {
                    const curVisual = inst.instanceState.coreVisualState as
                      | Record<string, number | boolean>
                      | undefined;
                    return (
                      curVisual !== undefined &&
                      Object.entries(visual).every(([k, val]) => curVisual[k] === val)
                    );
                  })
                ) {
                  return prev;
                }
                return {
                  ...prev,
                  sceneRevision: prev.sceneRevision + 1,
                  instances: prev.instances.map((inst) =>
                    ids.includes(inst.assetId)
                      ? { ...inst, instanceState: { ...inst.instanceState, coreVisualState: { ...((inst.instanceState.coreVisualState ?? {}) as Record<string, unknown>), ...visual } } }
                      : inst,
                  ),
                };
              });
            }}
            onPassed={(lessonId, seed) => {
              setScene((prev) => ({
                ...prev,
                sceneRevision: prev.sceneRevision + 1,
                instances: prev.instances.map((inst) =>
                  inst.instanceState.attachmentSlot !== 'shelf'
                    ? { ...inst, instanceState: { ...inst.instanceState, conceptPassed: { ...((inst.instanceState.conceptPassed ?? {}) as Record<string, unknown>), [lessonId]: true }, conceptSeed: seed } }
                    : inst,
                ),
              }));
            }}
          />
        </Suspense>
      )}
      {lessonPickerEnabled() && (
      <button
        type="button"
        data-hand-clickable="lesson-picker-open"
        onClick={() => setShowLessonPicker(true)}
        className="fixed top-16 left-3 z-40 px-3 py-1.5 rounded-lg bg-sky-600/90 hover:bg-sky-500 text-white text-sm font-bold cursor-pointer"
      >
        Chọn bài
      </button>
      )}

      {/* Vòng 15 (C) — Modal chính sách dữ liệu / cổng đồng ý camera. */}
      <Suspense fallback={null}>
        <PrivacyPolicyModal
          isOpen={showPrivacyModal}
          variant={privacyModalVariant}
          onClose={() => setShowPrivacyModal(false)}
          onConsent={(agreed) => {
            setShowPrivacyModal(false);
            if (!agreed) {
              notify(t('privacy.declinedToast'), 'info');
              return;
            }
            // Vòng 40 (N-2): ghi cờ THEO PHIÊN (sessionStorage) và CHỈ khi
            // modal đã có xác nhận phụ huynh (nút Đồng ý bị khóa cho tới khi
            // tick checkbox). Xóa luôn cờ cũ vĩnh viễn ở localStorage.
            recordCameraConsent(window.sessionStorage, { parentConfirmed: true });
            clearLegacyCameraConsent(window.localStorage);
            // 13/12/2026 (lệnh user): xác nhận đồng ý xong chạy thẳng
            // nhận dạng tay ngay, không cần bấm thêm, không toast chờ.
            setIsHandCameraEnabled(true);
          }}
        />
      </Suspense>

      {/* =====================================================================
          MODE 1: STUDENT MODE — Official Reference 6-Region Desktop Layout
         ===================================================================== */}
      {userRole === 'student' ? (
        <div
          className={`flex-1 flex min-h-0 overflow-hidden relative transition-colors ${
            isDarkMode ? 'bg-[#0B121E]' : 'bg-[#D5E0ED]'
          }`}
        >
          {/* SCREEN 1: STUDENT HOME SCREEN */}
          {studentScreen === 'home' && (
            <Suspense fallback={null}>
            <StudentHomeView
              experiments={experiments}
              kits={kits}
              assetsMap={assetsMap}
              onStartExperiment={(expId) => {
                handleSelectExperiment(expId, true);
                handleSelectStudentScreen('lab-room');
              }}
              onEnterLabDirectly={() => {
                handleSelectStudentScreen('lab-room');
              }}
              onOpenExploreEquipment={() => {
                handleSelectStudentScreen('explore-equipment');
              }}
              onOpenMyKits={() => {
                handleSelectStudentScreen('my-kits');
              }}
              onOpenHelp={() => setShowStudentHelpModal(true)}
            />
            </Suspense>
          )}

          {/* SCREEN 2: STUDENT MY KITS SCREEN */}
          {studentScreen === 'my-kits' && (
            <Suspense fallback={null}>
            <StudentKitsView
              kits={kits}
              assetsMap={assetsMap}
              onBackHome={() => handleSelectStudentScreen('lab-room')}
              onSelectKitAndStartLab={(kit) => {
                handleLoadKitToScene(kit);
                handleSelectStudentScreen('lab-room');
              }}
            />
            </Suspense>
          )}

          {/* SCREEN 3 & 4: REFERENCE 6-REGION LABORATORY WORKSPACE */}
          {(studentScreen === 'lab-room' ||
            studentScreen === 'explore-equipment') && (
            <div className="flex-1 flex gap-1.5 md:gap-2.5 p-1.5 md:p-2.5 min-w-0 min-h-0 overflow-hidden relative">
              {/* B. Left Column: Thư viện (290 px, thu gọn tự động trên điện thoại) */}
              {!isViewportFullscreen && (
                <Suspense fallback={null}>
                {catalogAssetsReady ? (
                <StudentEquipmentSidebar
                  assets={allAssets}
                  presentAssetIds={presentAssetIdsSet}
                  selectedAssetId={activeInspectedAsset?.assetId ?? null}
                  requiredAssetIds={requiredExperimentAssetIdsSet}
                  isExploreOnlyMode={studentScreen === 'explore-equipment'}
                  isDarkMode={isDarkMode}
                  isCollapsed={isExplorerCollapsed}
                  searchQuery={searchQuery}
                  recentSearches={recentSearches}
                  onSearchChange={setSearchQuery}
                  onCommitSearch={handleRecordRecentSearch}
                  onSelectRecentSearch={handleSelectRecentSearch}
                  onRemoveRecentSearch={handleRemoveRecentSearch}
                  onClearRecentSearches={handleClearRecentSearches}
                  onToggleCollapse={handleToggleLibrarySidebar}
                  onSelectAsset={handleSelectCatalogAsset}
                  onAddAssetToTable={(assetId) => handleAddAssetToScene(assetId)}
                  onInspectAssetDetail={(asset) => {
                    setDetailModalEditMode(false);
                    setStudentDetailModalAsset(asset);
                  }}
                  onSelectCategoryTopic={(catId, labelVi) => {
                    handleSelectTopicCategory(catId, labelVi);
                  }}
                  activeExperimentId={scene.experimentId}
                  onSelectExperiment={(expId) =>
                    handleSelectExperiment(expId, true)
                  }
                  onAssembleOpticalBench={() =>
                    handleQuickLabAction(
                      'assemble-optical-bench',
                      selectedInstanceId ?? '',
                    )
                  }
                />
                ) : (
                  <div role="status" aria-live="polite" className="fixed inset-x-2 bottom-2 z-40 md:static md:z-20 md:w-[274px] lg:w-[292px] md:border md:rounded-[12px] p-3.5 safe-bottom flex flex-col h-full shrink-0 select-none space-y-2.5 border-[#41D9F5]/25 bg-[#071326] text-[#E8F2FF]">
                    <p className="text-[13px] font-bold">Đang tải danh mục dụng cụ… / Loading equipment catalog…</p>
                    <div aria-hidden="true" className="space-y-2"><div className="h-9 rounded-[8px] animate-pulse motion-reduce:animate-none bg-[#10223D]" /><div className="h-9 rounded-[8px] animate-pulse motion-reduce:animate-none bg-[#10223D]" /><div className="h-9 rounded-[8px] animate-pulse motion-reduce:animate-none bg-[#10223D]" /></div>
                  </div>
                )}
                </Suspense>
              )}

              {/* Host Equipment Real Photo Preview Panel (240 × 240, 1:1 contain — Tinh gọn học sinh) */}
              {!isViewportFullscreen && (
                <Suspense fallback={null}>
                <EquipmentPreviewPanel
                  assetsMap={assetsMap}
                  isSidebarCollapsed={isExplorerCollapsed}
                  isDarkMode={isDarkMode}
                  readOnlySpecs={true}
                  onAddAssetToTable={(assetId) => handleAddAssetToScene(assetId)}
                  onInspectAssetDetail={(asset) => {
                    setDetailModalEditMode(false);
                    setStudentDetailModalAsset(asset);
                  }}
                />
                </Suspense>
              )}

              {/* Right Main Workspace: Upper Row (3D Viewport + Optional Right Instruction Panel) + Bottom Row (3 Panels) */}
              <div className="flex-1 flex flex-col gap-1.5 md:gap-2.5 min-w-0 min-h-0 overflow-hidden">
                {/* Upper Row: C. Center 3D Viewport + D. Vertical 3D Toolbar + E. Toggleable Right Instruction Panel */}
                <div className="flex-1 flex gap-1.5 md:gap-2.5 min-w-0 min-h-0 overflow-hidden relative">
                  <main id="main-viewport" className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
                    {pendingModuleBanner}
                    <Suspense
                      fallback={
                        <div className="flex-1 flex items-center justify-center text-sm font-semibold text-slate-400">
                          Đang tải phòng thí nghiệm 3D…
                        </div>
                      }
                    >
                      <LabViewport3D
                        instances={scene.instances}
                      assetsMap={assetsMap}
                      selectedInstanceId={selectedInstanceId}
                      selectedCatalogAsset={activeInspectedAsset}
                      environment={activeEnvironment}
                      environments={environments}
                      isStudentMode={true}
                      isNeuralGuideEnabled={isNeuralGuideEnabled}
                      isTeacherCameraDisabled={isTeacherCameraDisabled}
                      onTeacherCameraDisabledChange={handleTeacherCameraDisabledChange}
                      toolMode={toolMode}
                      viewMode={
                        studentScreen === 'explore-equipment'
                          ? 'single-asset'
                          : viewMode
                      }
                      showGrid={showGrid}
                      showAxes={showAxes}
                      showLabels={showLabels}
                      showDimensions={showDimensions}
                      showDetailedGuides={showDetailedGuides}
                      onToggleDetailedGuides={() =>
                        setShowDetailedGuides((v) => !v)
                      }
                      studentGuidedStep={studentGuidedStep}
                      onChangeGuidedStep={handleChangeStudentGuidedStep}
                      isFullscreen={isViewportFullscreen}
                      isDarkMode={isDarkMode}
                      isGuideOpen={isStudentGuideOpen}
                      onToggleGuide={handleToggleStudentGuide}
                      onSelectInstance={handleSelectSceneInstance}
                      onUpdateInstanceTransform={(id, pos, rot) =>
                        handleUpdateInstanceTransform(id, pos, rot)
                      }
                      onInstanceElevated={handleInstanceElevated}
                      onPhysicalDockInteraction={handlePhysicalDockInteraction}
                      onQuickLabAction={handleQuickLabAction}
                      onDeleteInstance={handleDeleteInstance}
                      onUpdateInstanceState={handleUpdateInstanceState}
                      onHandButtonAnchors={setHandButtonAnchors}
                      onHandSliderAnchors={setHandSliderAnchors}
                      onHandTerminalAnchors={setHandTerminalAnchors}
                      onHandValveAnchors={setHandValveAnchors}
                      handWorkflowAssetIds={requiredExperimentAssetIdsSet}
                      circuitWires={scene.circuitWires ?? []}
                      onUpdateCircuitWires={handleUpdateCircuitWires}
                      onDispenseWaterVolume={handleDispenseWaterVolume}
                      onContinuousPourTransfer={handleContinuousPourTransfer}
                      onDropAssetIntoScene={(assetId, posM) =>
                        handleAddAssetToScene(assetId, posM)
                      }
                      onToolModeChange={setToolMode}
                      onViewModeChange={setViewMode}
                      onToggleGrid={() => setShowGrid((v) => !v)}
                      onToggleAxes={() => setShowAxes((v) => !v)}
                      onToggleLabels={() => setShowLabels((v) => !v)}
                      onToggleDimensions={() => setShowDimensions((v) => !v)}
                      onToggleFullscreen={handleToggleViewportFullscreen}
                      onResetScene={handleResetScene}
                      onSelectEnvironment={handleSelectEnvironment}
                      onNotify={notify}
                      toasts={toasts}
                      onDismissToast={(id) =>
                        setToasts((prev) => prev.filter((x) => x.id !== id))
                      }
                    />
                    </Suspense>
                  </main>

                  {/* E. Right Panel: Hướng dẫn thí nghiệm (310 px) — Mặc định ẩn, có mũi tên nhỏ để hiện khi cần */}
                  {!isViewportFullscreen && (
                    <Suspense fallback={null}>
                    <StudentGuidedStepPanel
                      experiments={experiments}
                      activeExperiment={activeExperiment}
                      catalogMetaReady={catalogMetaReady}
                      catalogMetaError={catalogMetaError}
                      onRetryCatalogMeta={handleRetryCatalogMeta}
                      libraryLoadFailures={htmlEquipmentModuleRegistry.getLibraryLoadFailures()}
                      guidedStep={studentGuidedStep}
                      selectedAsset={activeInspectedAsset}
                      selectedInstance={selectedInstance}
                      sceneInstances={scene.instances}
                      assetsMap={assetsMap}
                      isExploreOnlyMode={studentScreen === 'explore-equipment'}
                      isDarkMode={isDarkMode}
                      isCollapsed={!isStudentGuideOpen}
                      onShowGuide={() => setIsStudentGuideOpen(true)}
                      onHideGuide={() => setIsStudentGuideOpen(false)}
                      onSelectExperiment={(expId) =>
                        handleSelectExperiment(expId, true)
                      }
                      onChangeGuidedStep={handleChangeStudentGuidedStep}
                      onSelectAssetById={handleSelectCatalogAsset}
                      onAddAssetToTable={(assetId) =>
                        handleAddAssetToScene(assetId)
                      }
                      onPlaceAllRequiredForExperiment={
                        handlePlaceAllRequiredForExperiment
                      }
                      onAssembleOpticalBench={() =>
                        handleQuickLabAction(
                          'assemble-optical-bench',
                          selectedInstanceId ?? '',
                        )
                      }
                      onUpdateInstanceState={handleUpdateInstanceState}
                      onDeleteInstance={handleDeleteInstance}
                      onResetLabTable={handleResetScene}
                      onOpenAssetDetailModal={(asset) =>
                        setStudentDetailModalAsset(asset)
                      }
                      onSwitchFromExploreToLab={() =>
                        handleSelectStudentScreen('lab-room')
                      }
                      onOpenVideoGuide={() => setShowVideoGuideModal(true)}
                    />
                    </Suspense>
                  )}
                </div>

                {/* F. Bottom Row: 4 Unified Tabs (Kết quả đo, Công thức, Cách đọc & ĐCNN, Hướng dẫn) */}
                {!isViewportFullscreen && (
                  <Suspense fallback={null}>
                  <StudentBottomPanelsRow
                    measuredMassG={measuredMassG}
                    initialVolumeCm3={initialVolumeCm3}
                    finalVolumeCm3={finalVolumeCm3}
                    objectVolumeCm3={objectVolumeCm3}
                    densityGCm3={densityGCm3}
                    isDarkMode={isDarkMode}
                    showDetailedGuides={showDetailedGuides}
                    onToggleDetailedGuides={() =>
                      setShowDetailedGuides((v) => !v)
                    }
                    guidedStep={studentGuidedStep}
                    onChangeGuidedStep={handleChangeStudentGuidedStep}
                    onQuickWeighSpecimen={() => handleChangeStudentGuidedStep(2)}
                    onQuickSubmergeSpecimen={() =>
                      handleChangeStudentGuidedStep(3)
                    }
                    activeExperiment={activeExperiment}
                    lessonWorkflowId={activeLessonWorkflowId}
                    onAssembleOpticalBench={() =>
                      handleQuickLabAction(
                        'assemble-optical-bench',
                        selectedInstanceId ?? '',
                      )
                    }
                    waterTemperatureC={liveWaterTempC}
                    isFlameLit={isLiveFlameLit}
                    onQuickIgniteBurner={handleQuickToggleBurnerFlame}
                    onQuickCoolWater={handleQuickCoolWater}
                    measuredForceAirN={liveArchimedesParams.measuredForceAirN}
                    measuredForceSubN={liveArchimedesParams.measuredForceSubN}
                    displacedVolumeMl={liveArchimedesParams.displacedVolumeMl}
                    opticalDCm={liveOpticsParams.dCm}
                    opticalDPrimeCm={liveOpticsParams.dPrimeCm}
                    opticalFCm={liveOpticsParams.fCm}
                  />
                  </Suspense>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* =====================================================================
           MODE 2: TEACHER / ADMIN MODE
           ===================================================================== */
        <div className="flex-1 flex min-h-0 overflow-hidden relative bg-[#0B0F17] text-slate-100">
          {!isViewportFullscreen && (
            <Suspense fallback={null}>
            {catalogAssetsReady ? (
            <AssetExplorerPanel
              activeTab={explorerTab}
              onTabChange={setExplorerTab}
              assets={filteredAssets}
              categories={categories}
              kits={kits}
              environments={environments}
              selectedCatalogAssetId={activeInspectedAsset?.assetId ?? null}
              activeEnvironmentId={scene.environmentId}
              searchQuery={searchQuery}
              recentSearches={recentSearches}
              selectedSubject={selectedSubject}
              selectedCategory={selectedCategory}
              selectedVerification={selectedVerification}
              selectedFormat={selectedFormat}
              isCollapsed={isExplorerCollapsed}
              onToggleCollapse={() => setIsExplorerCollapsed((v) => !v)}
              onSearchChange={setSearchQuery}
              onCommitSearch={handleRecordRecentSearch}
              onSelectRecentSearch={handleSelectRecentSearch}
              onRemoveRecentSearch={handleRemoveRecentSearch}
              onClearRecentSearches={handleClearRecentSearches}
              onSubjectChange={(subj) => {
                setSelectedSubject(subj);
                if (subj !== 'all') {
                  const subjAssets = allAssets
                    .filter((a) => a.subject === subj)
                    .slice(0, 6)
                    .map((a) => a.assetId);
                  if (subjAssets.length > 0) {
                    populateShelfWithSuggestedAssets(
                      subjAssets,
                      `Phân môn ${subj}`,
                      false,
                    );
                  }
                }
              }}
              onCategoryChange={(catId) => {
                setSelectedCategory(catId);
                const catObj = categories.find((c) => c.id === catId);
                handleSelectTopicCategory(
                  catId,
                  // Vòng 9 (2b): nhãn chủ đề cố ý lấy tiếng Việt (notify tiếng Việt).
                  catObj ? translate('vi', catObj.key) : catId,
                );
              }}
              onVerificationChange={setSelectedVerification}
              onFormatChange={setSelectedFormat}
              onSelectCatalogAsset={handleSelectCatalogAsset}
              onAddAssetToScene={(assetId) => handleAddAssetToScene(assetId)}
              onBatchAddAssetsToScene={handleBatchAddAssetsToScene}
              onLoadKitToScene={handleLoadKitToScene}
              onSelectEnvironment={handleSelectEnvironment}
            />
            ) : (
              <div role="status" aria-live="polite" className="w-80 xl:w-86 bg-[#0E1420] border-r border-slate-800/90 flex flex-col h-full shrink-0 select-none z-20 p-3 space-y-2.5">
                <p className="text-[13px] font-bold text-slate-300">Đang tải danh mục dụng cụ… / Loading equipment catalog…</p>
                <div aria-hidden="true" className="space-y-2"><div className="h-9 rounded-[8px] animate-pulse motion-reduce:animate-none bg-slate-800" /><div className="h-9 rounded-[8px] animate-pulse motion-reduce:animate-none bg-slate-800" /><div className="h-9 rounded-[8px] animate-pulse motion-reduce:animate-none bg-slate-800" /></div>
              </div>
            )}
            </Suspense>
          )}

          {!isViewportFullscreen && (
            <Suspense fallback={null}>
            <EquipmentPreviewPanel
              assetsMap={assetsMap}
              isSidebarCollapsed={isExplorerCollapsed}
              isDarkMode={true}
              onAddAssetToTable={(assetId) => handleAddAssetToScene(assetId)}
              onInspectAssetDetail={(asset, editMode = false) => {
                setDetailModalEditMode(editMode);
                setStudentDetailModalAsset(asset);
              }}
              onOpenPhotoUpdaterForAsset={(asset) => {
                setPhotoUpdaterTargetAsset(asset);
              }}
            />
            </Suspense>
          )}

          <main id="main-viewport" className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
            {pendingModuleBanner}
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center text-sm font-semibold text-slate-400">
                  Đang tải phòng thí nghiệm 3D…
                </div>
              }
            >
              <LabViewport3D
                instances={scene.instances}
              assetsMap={assetsMap}
              selectedInstanceId={selectedInstanceId}
              selectedCatalogAsset={activeInspectedAsset}
              environment={activeEnvironment}
              environments={environments}
              isStudentMode={false}
              isNeuralGuideEnabled={isNeuralGuideEnabled}
              isTeacherCameraDisabled={isTeacherCameraDisabled}
              onTeacherCameraDisabledChange={handleTeacherCameraDisabledChange}
              toolMode={toolMode}
              viewMode={viewMode}
              showGrid={showGrid}
              showAxes={showAxes}
              showLabels={showLabels}
              showDimensions={showDimensions}
              showDetailedGuides={showDetailedGuides}
              onToggleDetailedGuides={() => setShowDetailedGuides((v) => !v)}
              isFullscreen={isViewportFullscreen}
              isDarkMode={true}
              onSelectInstance={handleSelectSceneInstance}
              onUpdateInstanceTransform={(id, pos, rot) =>
                handleUpdateInstanceTransform(id, pos, rot)
              }
              onInstanceElevated={handleInstanceElevated}
              onPhysicalDockInteraction={handlePhysicalDockInteraction}
              onQuickLabAction={handleQuickLabAction}
              onDeleteInstance={handleDeleteInstance}
              onUpdateInstanceState={handleUpdateInstanceState}
              onHandButtonAnchors={setHandButtonAnchors}
              onHandSliderAnchors={setHandSliderAnchors}
                      onHandTerminalAnchors={setHandTerminalAnchors}
                      onHandValveAnchors={setHandValveAnchors}
              handWorkflowAssetIds={requiredExperimentAssetIdsSet}
              circuitWires={scene.circuitWires ?? []}
              onUpdateCircuitWires={handleUpdateCircuitWires}
              onDispenseWaterVolume={handleDispenseWaterVolume}
              onContinuousPourTransfer={handleContinuousPourTransfer}
              onDropAssetIntoScene={(assetId, posM) =>
                handleAddAssetToScene(assetId, posM)
              }
              onToolModeChange={setToolMode}
              onViewModeChange={setViewMode}
              onToggleGrid={() => setShowGrid((v) => !v)}
              onToggleAxes={() => setShowAxes((v) => !v)}
              onToggleLabels={() => setShowLabels((v) => !v)}
              onToggleDimensions={() => setShowDimensions((v) => !v)}
              onToggleFullscreen={handleToggleViewportFullscreen}
              onResetScene={handleResetScene}
              onSelectEnvironment={handleSelectEnvironment}
              onNotify={notify}
              toasts={toasts}
              onDismissToast={(id) =>
                setToasts((prev) => prev.filter((x) => x.id !== id))
              }
            />
            </Suspense>

            {!isViewportFullscreen && (
              <Suspense fallback={null}>
              <BottomWorkspaceTray
                experiments={experiments}
                activeExperiment={activeExperiment}
                currentStepIndex={currentStepIndex}
                environments={environments}
                activeEnvironmentId={scene.environmentId}
                sceneInstances={scene.instances}
                assetsMap={assetsMap}
                onSelectExperiment={(expId) =>
                  handleSelectExperiment(expId, false)
                }
                onStepChange={setCurrentStepIndex}
                onSelectEnvironment={handleSelectEnvironment}
                onAddAssetToScene={(assetId) => handleAddAssetToScene(assetId)}
                // Vòng 11 (a): nút "Xác nhận số đọc" ở khay dưới — phát sự
                // kiện để LabViewport3D (nơi giữ cameraRef) xử lý.
                onConfirmVolumeReading={(cylInstanceId) =>
                  window.dispatchEvent(
                    new CustomEvent('openlab:confirm-volume-reading', {
                      detail: { cylInstanceId },
                    }),
                  )
                }
              />
              </Suspense>
            )}
          </main>

          {!isViewportFullscreen &&
            (isRightPanelCollapsed ? (
              <aside className="w-10 bg-[#0E1420] border-l border-slate-800/90 flex flex-col items-center py-2.5 gap-3 shrink-0 z-20">
                <button
                  type="button"
                  onClick={() => setIsRightPanelCollapsed(false)}
                  className="w-8 h-8 rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white flex items-center justify-center cursor-pointer shadow-xs"
                  title="Mở rộng Scene Hierarchy & Inspector"
                >
                  <ChevronRight className="w-4 h-4 rotate-180 text-white" />
                </button>
              </aside>
            ) : (
              <aside className="w-84 xl:w-92 bg-[#0E1420] border-l border-slate-800/90 flex flex-col h-full shrink-0 z-20">
                <div className="h-8 px-3 bg-[#090D16] border-b border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
                  <span className="font-mono">
                    Scene Rev #{scene.sceneRevision}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsRightPanelCollapsed(true)}
                    className="h-6 px-2 rounded-[6px] bg-[#DC2626] hover:bg-[#B91C1C] border border-[#F87171] text-white text-[11px] font-extrabold flex items-center gap-0.5 cursor-pointer shadow-xs"
                  >
                    <span>Ẩn</span>
                    <ChevronRight className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>

                <SceneHierarchyPanel
                  environment={activeEnvironment}
                  instances={scene.instances}
                  assetsMap={assetsMap}
                  selectedInstanceId={selectedInstanceId}
                  onSelectInstance={handleSelectSceneInstance}
                  onToggleInstanceVisibility={handleToggleInstanceVisibility}
                  onToggleInstanceLock={handleToggleInstanceLock}
                  onDuplicateInstance={handleDuplicateInstance}
                  onDeleteInstance={handleDeleteInstance}
                />

                <Suspense fallback={null}>
                <InspectorPanel
                  selectedInstance={selectedInstance}
                  selectedAsset={activeInspectedAsset}
                  instances={scene.instances}
                  assetsMap={assetsMap}
                  onUpdateInstanceTransform={handleUpdateInstanceTransform}
                  onUpdateInstanceState={handleUpdateInstanceState}
                  onAddAssetToScene={(assetId) => handleAddAssetToScene(assetId)}
                  onDeleteInstance={handleDeleteInstance}
                />
                </Suspense>
              </aside>
            ))}
        </div>
      )}

      {/* Vòng 19 (2): toast đã chuyển vào hàng đợi Z2 của viewport
          (LabViewport3D, tối đa 2, tự tắt 4 s/8 s) — không còn render ở góc
          dưới-phải để tránh đè panel camera tay. */}

      {/* Save & Open Project Modals (Kiểu 1) — Vòng 16 (Plan A): lazy,
          bọc Suspense như SocraticTutorModal. */}
      <Suspense fallback={null}>
        <SaveProjectModal
          isOpen={showSaveProjectModal}
          onClose={() => setShowSaveProjectModal(false)}
          scene={scene}
          measurements={{
            measuredMassG,
            initialVolumeCm3,
            finalVolumeCm3,
            studentGuidedStep,
          }}
          onSaveSuccess={(saved) => {
            setSavedProjectsCount(projectStorage.getCount());
            notify(`Đã lưu bài thực hành "${saved.name}" thành công!`, 'success');
          }}
          isDarkMode={isDarkMode}
        />
      </Suspense>

      <Suspense fallback={null}>
        <OpenProjectModal
          isOpen={showOpenProjectModal}
          onClose={() => setShowOpenProjectModal(false)}
          onLoadProject={handleLoadSavedProject}
          onProjectsCountChange={(cnt) => setSavedProjectsCount(cnt)}
          isDarkMode={isDarkMode}
        />
      </Suspense>

      {/* Student Help Modal */}
      {showStudentHelpModal && (
        <Suspense fallback={null}>
          <StudentHelpModal onClose={() => setShowStudentHelpModal(false)} />
        </Suspense>
      )}

      {/* Student Video Guide Modal */}
      {showVideoGuideModal && (
        <Suspense fallback={null}>
          <StudentVideoGuideModal
          onClose={() => setShowVideoGuideModal(false)}
            onRunAutoDemo={() => handleChangeStudentGuidedStep(3)}
          />
        </Suspense>
      )}

      {/* Student Equipment Detail Modal (Includes Real Photo, 3-Way Icon/3D/Photo View & Direct Product Parameter Editor) */}
      {studentDetailModalAsset && (
        <Suspense fallback={null}>
        <StudentEquipmentDetailModal
          asset={studentDetailModalAsset}
          initialEditMode={detailModalEditMode}
          onClose={() => {
            setStudentDetailModalAsset(null);
            setDetailModalEditMode(false);
          }}
          onAddToLab={(assetId) => {
            handleAddAssetToScene(assetId);
            if (studentScreen !== 'lab-room') {
              handleSelectStudentScreen('lab-room');
            }
          }}
          onSaveUpdatedAsset={(updatedAsset) => {
            const saved = htmlEquipmentModuleRegistry.updateAssetDefinition(
              updatedAsset.assetId,
              updatedAsset,
            );
            openLabAssetLoader.invalidateAssetCache(saved.assetId);
            setModuleRegistryRevision((r) => r + 1);
            setStudentDetailModalAsset(saved);
            setScene((prev) => {
              const draft = prev.instances.map((inst) =>
                inst.assetId === saved.assetId
                  ? {
                      ...inst,
                      assetVersion: saved.assetVersion,
                      customLabel: saved.name.vi,
                    }
                  : inst,
              );
              return {
                ...prev,
                sceneRevision: prev.sceneRevision + 1,
                updatedAt: new Date().toISOString(),
                instances: reconcileCumulativeLabMeasurements(draft),
              };
            });
            labSoundEngine.play('step-complete', 0.9);
            notify(
              `Đã cập nhật trực tiếp thông số sản phẩm "${saved.name.vi}" (${saved.assetId}) trên cả thư viện và bàn 3D!`,
              'success',
            );
          }}
          onOpenPhotoUpdaterForAsset={(targetAsset) => {
            setPhotoUpdaterTargetAsset(targetAsset);
          }}
        />
        </Suspense>
      )}

      {/* Modal Cập nhật Hình ảnh Thực tế (240×240, 1:1 contain) cho từng Thiết bị */}
      {photoUpdaterTargetAsset && (
        <Suspense fallback={null}>
        <EquipmentRealPhotoUpdaterModal
          asset={photoUpdaterTargetAsset}
          onClose={() => setPhotoUpdaterTargetAsset(null)}
          onPhotoUpdated={(assetId, _dataUrlOrPath, caption) => {
            setModuleRegistryRevision((r) => r + 1);
            labSoundEngine.play('step-complete', 0.9);
            notify(
              `Đã cập nhật ảnh thực tế 240×240 cho "${caption}" (${assetId}) trong thư viện libraries3DLab!`,
              'success',
            );
          }}
          onSwitchToEditParams={(asset) => {
            setDetailModalEditMode(true);
            setStudentDetailModalAsset(asset);
          }}
        />
        </Suspense>
      )}

      {/* 3D Optical Microscope Simulation Modal (KHTN THCS) */}
      <Suspense fallback={null}>
        <MicroscopeSimulationModal
          isOpen={showMicroscopeModal}
        onClose={() => setShowMicroscopeModal(false)}
        initialObjectiveMag={
          (scene.instances.find(
            (i) => i.assetId === 'OL3D-EQP-MIC-0001',
          )?.instanceState.magnification as number) || 4
        }
        onSyncWith3DScene={(state) => {
          const micInst = scene.instances.find(
            (i) => i.assetId === 'OL3D-EQP-MIC-0001',
          );
          if (micInst) {
            setScene((prev) => ({
              ...prev,
              sceneRevision: prev.sceneRevision + 1,
              instances: prev.instances.map((item) =>
                item.instanceId === micInst.instanceId
                  ? {
                      ...item,
                      instanceState: {
                        ...item.instanceState,
                        magnification: state.magnification,
                        focusZ: state.focusZ,
                        specimenId: state.specimenId,
                        isLightOn: state.isLightOn,
                      },
                    }
                  : item,
              ),
            }));
          }
          }}
        />
      </Suspense>

      {/* Sơ đồ Mạng Nơ-ron Thần kinh Thiết bị KHTN THCS & Causal Studio Modal */}
      {showNeuralNetworkModal && !neuralModalMinimized && (
      <Suspense fallback={null}>
        <NeuralDeviceNetworkModal
          isOpen={showNeuralNetworkModal}
        initialDeviceId={neuralModalTargetDeviceId}
        onClose={() => {
          setShowNeuralNetworkModal(false);
          setNeuralModalTargetDeviceId(null);
          setNeuralModalMinimized(false);
        }}
        onMinimize={() => setNeuralModalMinimized(true)}
        onSelectDevice={(deviceId, targetPos) => {
          const node = neuralConnectionEngine.getNode(deviceId);
          const targetAssetId = node?.assetId || deviceId;
          handleAddAssetToScene(targetAssetId, targetPos);
          setShowNeuralNetworkModal(false);
          notify(`Đã nạp "${node?.nameVi || targetAssetId}" vào bàn thí nghiệm 3D`, 'success');
        }}
        onTriggerMacroCluster={(cluster) => {
          cluster.deviceIds.forEach((devSlug, idx) => {
            const node = neuralConnectionEngine.getNode(devSlug);
            if (node) {
              const xPos = -0.35 + idx * 0.18;
              handleAddAssetToScene(node.assetId, [xPos, 0, 0.08]);
            }
          });
          setShowNeuralNetworkModal(false);
          notify(`⚡ Đã đưa toàn bộ ${cluster.deviceIds.length} thiết bị bài "${cluster.title}" ra bàn 3D!`, 'success');
        }}
        activeSceneDeviceIds={scene.instances.map((i) => i.assetId)}
        />
      </Suspense>
      )}

      {/* Mạng Nơ-ron Nhận thức 3 Tầng: Trợ lý Socratic chẩn đoán ngộ nhận tư duy */}
      <Suspense fallback={null}>
        <SocraticTutorModal />
      </Suspense>

      {/* Lăng kính Đa thang đo Vi mô (Micro-Macro Lens Modal) — Vòng 16 (Plan A): lazy. */}
      {showMicroMacroModal && !lensMinimized && (
      <Suspense fallback={null}>
        <MicroMacroLensModal
          isOpen={showMicroMacroModal}
          onClose={() => {
            setShowMicroMacroModal(false);
            setLensMinimized(false);
          }}
          onMinimize={() => setLensMinimized(true)}
        />
      </Suspense>
      )}

      {/* Vòng 19 (§6.8): pill của các modal không chặn đã thu nhỏ — xếp dọc
          góc phải-trên (Z3), bấm để mở lại, ✕ để đóng hẳn. */}
      {(showCurriculumMap && curriculumMinimized) ||
      (showNeuralNetworkModal && neuralModalMinimized) ||
      (showMicroMacroModal && lensMinimized) ? (
        <div className="fixed top-16 right-3 z-40 flex flex-col gap-2 items-end">
          {showCurriculumMap && curriculumMinimized && (
            <MinimizedModalPill
              title={t('curriculum.title')}
              onRestore={() => setCurriculumMinimized(false)}
              onClose={() => {
                setShowCurriculumMap(false);
                setCurriculumMinimized(false);
              }}
              className="relative"
            />
          )}
          {showNeuralNetworkModal && neuralModalMinimized && (
            <MinimizedModalPill
              title={t('layout.modalNeuralTitle')}
              handRestoreKey="neural-restore"
              handCloseKey="neural-close"
              onRestore={() => setNeuralModalMinimized(false)}
              onClose={() => {
                setShowNeuralNetworkModal(false);
                setNeuralModalMinimized(false);
              }}
              className="relative"
            />
          )}
          {showMicroMacroModal && lensMinimized && (
            <MinimizedModalPill
              title={t('layout.modalLensTitle')}
              onRestore={() => setLensMinimized(false)}
              onClose={() => {
                setShowMicroMacroModal(false);
                setLensMinimized(false);
              }}
              className="relative"
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

// Vòng 61 (tap-3D): phát sự kiện nút bấm tay cho viewport — hàm module
// (chỉ dùng window.dispatchEvent nên không cần closure/component; khai báo
// hàm được hoisted nên case 'dispatch-button-press' ở :2834 dùng được mà
// không cần thêm dep). Châm lửa cũng đi qua sự kiện này: App nghe lại bằng
// useEffect ở :6338 để gọi handleQuickToggleBurnerFlame (đường đèn).
function dispatchHandButtonPress(buttonId: string, instanceId: string): void {
  window.dispatchEvent(
    new CustomEvent('openlab:hand-button-press', {
      detail: { buttonId, instanceId },
    }),
  );
}
