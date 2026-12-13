/**
 * Vòng 19 — Kiểm định bố trí lớp phủ "hiểu người dùng".
 *
 * (A) Logic thuần ở OverlayStack: state machine chuyển trạng thái người dùng,
 *     hàng đợi Z2 theo ưu tiên, cap 3 nhãn theo thứ tự ưu tiên (11/12/2026, lệnh user), toast TTL +
 *     tối đa 2, prefs localStorage (round-trip + JSON hỏng → mặc định).
 * (B) Nối dây tĩnh (đọc file): pill hướng dẫn, slot Z2 duy nhất, toast dời
 *     khỏi góc dưới-phải, chip xAPI, mini preview camera, bottom sheet
 *     mobile, modal thu nhỏ, nút ẩn tất cả + phím H, tia mờ khi kéo.
 * (C) i18n: key mới layout.* / guide.pill* / guide.doneStepPill có ở cả
 *     vi + en, placeholder khớp nhau.
 *
 * Chạy: npx tsx scripts/verify-vong19-layout.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  deriveOverlayState,
  sortZ2Queue,
  pickActiveZ2Pill,
  rankProjectedLabels,
  toastTtlMs,
  loadAnnotationPrefs,
  saveAnnotationPrefs,
  MAX_PROJECTED_LABELS,
  MAX_VISIBLE_TOASTS,
  DONE_STEP_VISIBLE_MS,
  ANNOTATION_PREFS_KEY,
  DEFAULT_ANNOTATION_PREFS,
} from '../src/components/layout/OverlayStack';
import type { OverlayStateInput, RankableLabel } from '../src/components/layout/OverlayStack';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown, detail = '') {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}${detail ? ` — ${detail}` : ''}`);
}
function checkTrue(name: string, cond: boolean, detail = '') {
  if (cond) passed++;
  else failed++;
  console.log(`${cond ? '  ✅ PASS' : '  ❌ FAIL'}: ${name}${detail ? ` — ${detail}` : ''}`);
}
function src(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf-8');
}

const baseInput: OverlayStateInput = {
  isDragging: false,
  hasPendingWire: false,
  consecutiveFails: 0,
  failSinceMs: null,
  nowMs: 100000,
  isDeviceModalOpen: false,
  isMagnifierOpen: false,
  justCompletedStepAtMs: null,
};

// ============================================================================
// (A1) State machine chuyển trạng thái (§4.2)
// ============================================================================
check('mặc định → idle', deriveOverlayState(baseInput), 'idle');
check('đang kéo → dragging', deriveOverlayState({ ...baseInput, isDragging: true }), 'dragging');
check('đang nối dây → dragging', deriveOverlayState({ ...baseInput, hasPendingWire: true }), 'dragging');
check('kẹt 3 fail → stuck', deriveOverlayState({ ...baseInput, consecutiveFails: 3 }), 'stuck');
check('kẹt 2 fail chưa đủ → idle', deriveOverlayState({ ...baseInput, consecutiveFails: 2 }), 'idle');
check(
  'kẹt fail 30 s → stuck',
  deriveOverlayState({ ...baseInput, failSinceMs: 100000 - 30000 }),
  'stuck',
);
check(
  'fail 29 s chưa kẹt → idle',
  deriveOverlayState({ ...baseInput, failSinceMs: 100000 - 29000 }),
  'idle',
);
check('mở modal thiết bị → reading', deriveOverlayState({ ...baseInput, isDeviceModalOpen: true }), 'reading');
check('mở kính lúp → measuring', deriveOverlayState({ ...baseInput, isMagnifierOpen: true }), 'measuring');
check(
  'vừa xong bước → done-step',
  deriveOverlayState({ ...baseInput, justCompletedStepAtMs: 100000 - 3000 }),
  'done-step',
);
check(
  'xong bước quá 6 s → idle',
  deriveOverlayState({ ...baseInput, justCompletedStepAtMs: 100000 - DONE_STEP_VISIBLE_MS - 1000 }),
  'idle',
);
// Thứ tự ưu tiên: reading > measuring > dragging > stuck > done-step.
check(
  'reading thắng dragging',
  deriveOverlayState({ ...baseInput, isDragging: true, isDeviceModalOpen: true }),
  'reading',
);
check(
  'measuring thắng dragging',
  deriveOverlayState({ ...baseInput, isDragging: true, isMagnifierOpen: true }),
  'measuring',
);
check(
  'dragging thắng stuck',
  deriveOverlayState({ ...baseInput, isDragging: true, consecutiveFails: 5 }),
  'dragging',
);
check(
  'stuck thắng done-step',
  deriveOverlayState({ ...baseInput, consecutiveFails: 3, justCompletedStepAtMs: 100000 - 1000 }),
  'stuck',
);

// ============================================================================
// (A2) Hàng đợi Z2 — ưu tiên lỗi > wire > dock > Eureka > toast (§4.2b)
// ============================================================================
const z2All = [
  { id: 'toast-info', priority: 'toast-info' as const },
  { id: 'dock', priority: 'dock' as const },
  { id: 'eureka', priority: 'eureka' as const },
  { id: 'wire', priority: 'wire' as const },
  { id: 'toast-success', priority: 'toast-success' as const },
  { id: 'error', priority: 'error' as const },
];
check('Z2: lỗi lên đầu', pickActiveZ2Pill(z2All)?.id, 'error');
check('Z2: không lỗi → wire', pickActiveZ2Pill(z2All.filter((x) => x.id !== 'error'))?.id, 'wire');
check('Z2: không wire → dock', pickActiveZ2Pill(z2All.filter((x) => x.id !== 'error' && x.id !== 'wire'))?.id, 'dock');
check(
  'Z2: toast-success trước toast-info',
  pickActiveZ2Pill([
    { id: 'toast-info', priority: 'toast-info' as const },
    { id: 'toast-success', priority: 'toast-success' as const },
  ])?.id,
  'toast-success',
);
check('Z2: hàng đợi rỗng → null', pickActiveZ2Pill([]), null);
check(
  'Z2: thứ tự đầy đủ',
  sortZ2Queue(z2All).map((x) => x.id).join(','),
  'error,wire,dock,eureka,toast-success,toast-info',
);
check('Z2: ổn định khi cùng mức', sortZ2Queue([
  { id: 'a', priority: 'dock' as const },
  { id: 'b', priority: 'dock' as const },
]).map((x) => x.id).join(','), 'a,b');

// ============================================================================
// (A3) Cap 3 nhãn (11/12/2026, lệnh user; trước cap 6) — ưu tiên chọn > hover > đồng hồ số > gần camera (§6.5)
// ============================================================================
function mkLabel(id: string, o: Partial<RankableLabel> = {}): RankableLabel {
  return {
    instanceId: id,
    isSelected: false,
    isHovered: false,
    isDigitalScale: false,
    distanceM: 1,
    ...o,
  };
}
const eleven: RankableLabel[] = [
  mkLabel('sel', { isSelected: true, distanceM: 5 }),
  mkLabel('hov', { isHovered: true, distanceM: 5 }),
  mkLabel('dmm1', { isDigitalScale: true, distanceM: 4 }),
  mkLabel('dmm2', { isDigitalScale: true, distanceM: 3 }),
  mkLabel('near1', { distanceM: 0.5 }),
  mkLabel('near2', { distanceM: 0.8 }),
  mkLabel('near3', { distanceM: 1.0 }),
  mkLabel('far1', { distanceM: 2.0 }),
  mkLabel('far2', { distanceM: 2.5 }),
  mkLabel('far3', { distanceM: 3.0 }),
  mkLabel('far4', { distanceM: 3.5 }),
];
const ranked = rankProjectedLabels(eleven);
check('11 nhãn → tối đa 3 (11/12/2026)', ranked.length, 3);
check('cap 3 = MAX_PROJECTED_LABELS', MAX_PROJECTED_LABELS, 3);
checkTrue('thiết bị chọn luôn trong 3', ranked.some((l) => l.instanceId === 'sel'));
checkTrue('thiết bị hover luôn trong 3', ranked.some((l) => l.instanceId === 'hov'));
checkTrue('đồng hồ số gần hơn trong 3, xa hơn bị cắt', !ranked.some((l) => l.instanceId === 'dmm1') && ranked.some((l) => l.instanceId === 'dmm2'));
checkTrue('nhãn thường bị cắt khi đủ 3 ưu tiên', !ranked.some((l) => l.instanceId === 'near1') && !ranked.some((l) => l.instanceId === 'far4'));
check('thứ tự: chọn đầu tiên', ranked[0].instanceId, 'sel');
check('thứ tự: hover thứ hai', ranked[1].instanceId, 'hov');
check('≤ 3 nhãn không bị cắt', rankProjectedLabels(eleven.slice(0, 3)).length, 3);

// ============================================================================
// (A4) Toast TTL + tối đa 2 (§6.2)
// ============================================================================
check('toast info TTL 4 s', toastTtlMs('info'), 4000);
check('toast success TTL 4 s', toastTtlMs('success'), 4000);
check('toast warning TTL 4 s', toastTtlMs('warning'), 4000);
check('toast error TTL 8 s', toastTtlMs('error'), 8000);
check('tối đa 2 toast', MAX_VISIBLE_TOASTS, 2);

// ============================================================================
// (A5) Prefs localStorage — round-trip + JSON hỏng → mặc định (§5)
// ============================================================================
function fakeStorage(initial?: string): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; _v: string | null } {
  const store = { _v: initial ?? null as string | null };
  return {
    getItem: () => store._v,
    setItem: (_k: string, v: string) => { store._v = v; },
    _v: store._v,
  };
}
const store = fakeStorage();
check('prefs mặc định: guide thu gọn', loadAnnotationPrefs(store).guideCollapsed, true);
check('prefs mặc định: chú thích không ẩn', loadAnnotationPrefs(store).annotationsHidden, false);
check('prefs mặc định: xAPI chip', loadAnnotationPrefs(store).xapiOpen, false);
check('prefs mặc định: camera chỉ còn khung sát đáy (11/12/2026)', loadAnnotationPrefs(store).cameraMinimized, true);
saveAnnotationPrefs({ annotationsHidden: true, guideCollapsed: false, xapiOpen: true, cameraMinimized: true }, store);
const reloaded = loadAnnotationPrefs(store);
check('prefs round-trip: annotationsHidden', reloaded.annotationsHidden, true);
check('prefs round-trip: guideCollapsed', reloaded.guideCollapsed, false);
check('prefs round-trip: xapiOpen', reloaded.xapiOpen, true);
check('prefs round-trip: cameraMinimized', reloaded.cameraMinimized, true);
check('prefs key đúng', ANNOTATION_PREFS_KEY, 'ol3d_annotations_v2');
check('prefs JSON hỏng → mặc định', loadAnnotationPrefs(fakeStorage('{khong-phai-json')).guideCollapsed, DEFAULT_ANNOTATION_PREFS.guideCollapsed);
check('prefs storage null → mặc định', loadAnnotationPrefs(null).guideCollapsed, true);
checkTrue('prefs storage hỏng khi ghi không throw', (() => {
  try {
    saveAnnotationPrefs(DEFAULT_ANNOTATION_PREFS, { getItem: () => null, setItem: () => { throw new Error('quota'); } });
    return true;
  } catch { return false; }
})());

// ============================================================================
// (B) Nối dây tĩnh — các file đã sửa đúng vị trí
// ============================================================================
const vp = src('src/three-runtime/LabViewport3D.tsx');
const app = src('src/App.tsx');
const card = src('src/components/panels/GuideNextActionCard.tsx');
const xapi = src('src/packaging/XapiPanel.tsx');
const camera = src('src/components/hand-tracking/HandCameraPanel.tsx');
const student = src('src/components/student/StudentGuidedStepPanel.tsx');
const overlay = src('src/components/layout/OverlayStack.tsx');

checkTrue('OverlayStack tồn tại + export deriveOverlayState', overlay.includes('export function deriveOverlayState'));
checkTrue('Card có biến thể pill thu gọn', card.includes('collapsed') && card.includes("t('guide.pillExpand')"));
checkTrue('Card có pill xong bước', card.includes('doneStep') && card.includes("t('guide.doneStepPill'"));
checkTrue('Viewport dùng hàng đợi Z2', vp.includes('sortZ2Queue') && vp.includes('z2Active') && vp.includes('z2QueuedCount'));
checkTrue('Viewport: 1 slot Z2 duy nhất (không còn dock+eureka rời ở top-2)', !vp.includes('Active Physical Docking Feedback Pill - Nền trong suốt') || vp.includes('hàng đợi Z2'));
checkTrue('Viewport: cap nhãn 3 qua rankProjectedLabels', vp.includes('rankProjectedLabels(nextLabels, MAX_PROJECTED_LABELS)'));
checkTrue('Viewport: kính lúp mở chỉ giữ nhãn vật đang đo', vp.includes('magnifierOpenRef.current') && vp.includes('selectedInstanceIdRef.current'));
checkTrue('Viewport: nhãn mờ khi kéo', vp.includes("dragStateRef.current.isDragging ? 'opacity-60 ' : ''"));
checkTrue('Viewport: tia mờ khi kéo (setBeamGroupDimmed)', vp.includes('setBeamGroupDimmed(neuralSynapseBeamGroupRef.current, true)') && vp.includes('setBeamGroupDimmed(neuralSynapseBeamGroupRef.current, false)'));
checkTrue('Viewport: nút ẩn tất cả + phím H', vp.includes("t('layout.hideAnnotations')") && vp.includes("e.key !== 'h'") && vp.includes('updateAnnotationPrefs({') && vp.includes('annotationsHidden: !loadAnnotationPrefs().annotationsHidden'));
// 13/12/2026 (lệnh user): bỏ chú thích Bước trên màn hình — viewport
// không còn render card/pill hướng dẫn bước; logic guide giữ nguyên.
checkTrue('Viewport: không render card Bước (13/12/2026)', !vp.includes('<GuideNextActionCard') && vp.includes('guideNextAction'));
checkTrue('Viewport: panel Neural mở → thẻ thu pill', vp.includes('isNeuralSynapseIntroOpen') && vp.includes('guideForceCollapsed'));
checkTrue('Viewport: kính lúp mở → scene summary thu lại', vp.includes('if (showCylinderMagnifier) setIsSceneSummaryVisible(false)'));
checkTrue('Viewport: modal điểm có thu nhỏ thành pill', vp.includes('MinimizedModalPill') && vp.includes('gradeMinimized'));
checkTrue('Viewport: nhận toasts từ App', vp.includes('toasts = []') && vp.includes('onDismissToast'));
checkTrue('App: toast thành hàng đợi tối đa 2', app.includes('MAX_VISIBLE_TOASTS') && app.includes('setToasts((prev) => [{ id, message, tone }, ...prev]'));
checkTrue('App: toast tự tắt theo mức độ', app.includes('toastTtlMs(toastItem.tone)'));
checkTrue('App: không còn toast góc dưới-phải', !app.includes('fixed bottom-4 right-4 z-50 max-w-md'));
checkTrue('App: truyền toasts xuống viewport', app.includes('toasts={toasts}') && app.includes('onDismissToast={(id)'));
checkTrue('App: 3 modal có onMinimize + pill', app.includes('onMinimize={() => setCurriculumMinimized(true)') && app.includes('onMinimize={() => setNeuralModalMinimized(true)') && app.includes('onMinimize={() => setLensMinimized(true)'));
checkTrue('xAPI: mặc định chip 32 px', xapi.includes("t('layout.xapiChip'") && xapi.includes('h-8 px-2.5 rounded-full'));
checkTrue('xAPI: nhớ trạng thái mở/thu', xapi.includes('loadAnnotationPrefs().xapiOpen'));
checkTrue('Camera: mini preview 144×108 gấp rưỡi (11/12/2026)', camera.includes('w-[144px]') && camera.includes('h-[108px]'));
checkTrue('Camera: nhớ trạng thái thu nhỏ', camera.includes('loadAnnotationPrefs().cameraMinimized'));
checkTrue('Student panel: bottom sheet 45%/85%/48px', student.includes('h-[45dvh]') && student.includes('h-[85dvh]') && student.includes("'h-12'"));
checkTrue('Student panel: không còn che toàn màn hình mobile', !student.includes('top-[56px]'));
for (const f of ['src/components/modals/GradeReportModal.tsx', 'src/components/modals/CurriculumMapModal.tsx', 'src/components/modals/NeuralDeviceNetworkModal.tsx', 'src/components/modals/MicroMacroLensModal.tsx']) {
  checkTrue(`${f.split('/').pop()} có onMinimize`, src(f).includes('onMinimize?: () => void') && src(f).includes("t('layout.minimize')"));
}

// ============================================================================
// (C) i18n — key mới có ở cả vi + en, placeholder khớp
// ============================================================================
const viLayout = (STRINGS_VI as unknown as Record<string, Record<string, string>>).layout;
const enLayout = (STRINGS_EN as unknown as Record<string, Record<string, string>>).layout;
const viGuide = (STRINGS_VI as unknown as Record<string, Record<string, string>>).guide;
const enGuide = (STRINGS_EN as unknown as Record<string, Record<string, string>>).guide;
for (const key of ['hideAnnotations', 'showAnnotations', 'minimize', 'restore', 'close', 'moreQueued', 'sheetPeek', 'sheetHalf', 'sheetFull', 'cameraMini', 'cameraExpand', 'cameraTitle', 'cameraGrabbingShort', 'xapiChip', 'xapiChipFail', 'modalMinimized', 'modalNeuralTitle', 'modalLensTitle']) {
  checkTrue(`i18n layout.${key} có ở vi+en`, typeof viLayout?.[key] === 'string' && typeof enLayout?.[key] === 'string');
}
for (const key of ['pillExpand', 'pillCollapse', 'doneStepPill']) {
  checkTrue(`i18n guide.${key} có ở vi+en`, typeof viGuide?.[key] === 'string' && typeof enGuide?.[key] === 'string');
}
function placeholders(s: string): string[] {
  return [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}
for (const key of ['moreQueued', 'xapiChip', 'xapiChipFail', 'modalMinimized']) {
  check(
    `i18n layout.${key} placeholder vi=en`,
    JSON.stringify(placeholders(viLayout[key])),
    JSON.stringify(placeholders(enLayout[key])),
  );
}
check(
  'i18n guide.doneStepPill placeholder vi=en',
  JSON.stringify(placeholders(viGuide.doneStepPill)),
  JSON.stringify(placeholders(enGuide.doneStepPill)),
);

// ============================================================================
console.log(`\n==== KẾT QUẢ: ${passed} PASSED, ${failed} FAILED ====`);
if (failed > 0) process.exit(1);
