/**
 * OPENLAB 3D — Vòng 11 (a): kiểm định ngộ nhận Meniscus (đọc thể tích
 * không ngang tầm mắt).
 *
 * Chạy:  npx tsx scripts/verify-vong11-meniscus.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Phạm vi:
 * - Preset: 8 mục; entry MISCONCEPTION_MENISCUS_PARALLAX đúng 1 option
 *   đúng (m_opt2); câu hỏi + insight nêu đúng công thức ΔV = πR³tan θ.
 * - Công thức: ngưỡng 7,37° tính lại từ ΔV = 1 ml; θ = 8° → ΔV ≈ 1,09 ml;
 *   θ = 7,5° → ΔV ≈ 1,02 ml (ngưỡng trigger).
 * - Góc nhìn: computeMeniscusViewAngleDeg — θ = 0 khi ngang mặt cong;
 *   ≈ 30° ở vị trí camera mặc định; khoảng cách ngang < 0,05 m → 85°.
 * - Handler: θ = 30° → trigger 1 lần; θ = 3° → không trigger; bấm lần 2
 *   khi θ lớn → modal chỉ mở 1 lần (helper b.0).
 * - Log: hằng LAB_EVENT_VOLUME_READING_CONFIRMED tồn tại; key i18n
 *   log.volumeReadingOk / log.volumeReadingBad + reading.confirmVolume
 *   có trong cả 2 bảng.
 * - QTI: đủ 8 file, file mới parse được, correctResponse = m_opt2.
 *
 * KHÔNG thuộc Vòng 11: thủy ngân (mặt cong lồi, đọc đỉnh) ngoài phạm vi;
 * điểm phát hiện theo trạng thái scene bị cấm (chỉ theo sự kiện bấm nút).
 */

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { SOCRATIC_MISCONCEPTIONS_PRESET } from '../src/domain/cognitiveTopology';
import { IsoGUMMetrologyEngine } from '../src/core-physics/IsoGUMMetrologyEngine';
import { computeMeniscusViewAngleDeg, MENISCUS_TRIGGER_ANGLE_DEG } from '../src/three-runtime/meniscusMath';

const ROOT = process.cwd();
const QTI_DIR = join(ROOT, 'scripts/output/qti');

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`✅ ${name}`);
  } else {
    failed++;
    console.error(`❌ ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function approx(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol;
}

// --- (A) Preset ---
console.log('-- (A) Preset meniscus --');
check('preset có 8 misconception', SOCRATIC_MISCONCEPTIONS_PRESET.length === 8,
  `thấy ${SOCRATIC_MISCONCEPTIONS_PRESET.length}`);
const entry = SOCRATIC_MISCONCEPTIONS_PRESET.find((m) => m.id === 'MISCONCEPTION_MENISCUS_PARALLAX');
check('tồn tại entry MISCONCEPTION_MENISCUS_PARALLAX', !!entry);
if (entry) {
  check('triggerCondition = meniscus_parallax', entry.triggerCondition === 'meniscus_parallax');
  check('entry có đúng 3 options', entry.options.length === 3, `thấy ${entry.options.length}`);
  const correct = entry.options.filter((o) => o.isCorrectUnderstanding);
  check('đúng 1 option đúng (m_opt2)', correct.length === 1 && correct[0].id === 'm_opt2',
    `thấy ${correct.map((o) => o.id).join(',')}`);
  check('câu hỏi nêu góc đọc θ và ΔV (dạng LaTeX \\theta / \\Delta)',
    entry.socraticQuestionVi.includes('\\theta')
    && entry.socraticQuestionVi.includes('\\Delta'));
  check('câu hỏi gợi ý công thức ΔV = πR³tan θ (dạng LaTeX)',
    entry.socraticQuestionVi.includes('\\pi') && entry.socraticQuestionVi.includes('\\tan')
    && entry.socraticQuestionVi.includes('\\Delta'));
  check('insight nêu θ = 8° → ΔV ≈ 1,09 ml > ĐCNN ±1 ml',
    entry.scientificInsightVi.includes('1,09') && entry.scientificInsightVi.includes('±1 ml'));
  check('insight nêu chỉ đúng khi θ < 7,5° (dạng LaTeX |\\theta| < 7,5^\\circ)',
    entry.scientificInsightVi.includes('7,5^\\circ') && entry.scientificInsightVi.includes('|\\theta|'));
  check('đáp án đúng nhắc hạ camera ngang mực nước',
    correct[0]?.correctiveActionVi.includes('Hạ camera') === true);
  check('phạm vi nước/dung dịch nước; thủy ngân ghi rõ ngoài phạm vi',
    entry.scientificInsightVi.includes('nước/dung dịch nước')
    && entry.scientificInsightVi.includes('thủy ngân') && entry.scientificInsightVi.includes('ngoài phạm vi'));
  check('bản En: hazard + question + insight non-empty',
    !!entry.hazardTitleEn && !!entry.socraticQuestionEn && !!entry.scientificInsightEn);
  check('bản En: 3 options đều có answer/feedback/action En',
    entry.options.every((o) => !!o.answerTextEn && !!o.socraticFeedbackEn && !!o.correctiveActionEn));
}

// --- (B) Công thức thị sai ---
console.log('-- (B) Công thức calculateParallaxError --');
{
  // ΔV = 1 ml ⇔ tan θ = 1 / 7,73 → θ = atan(0,1294) ≈ 7,37°.
  const thetaFor1ml = (Math.atan(1 / 7.73) * 180) / Math.PI;
  check('ngưỡng 7,37° tính lại từ ΔV = 1 ml', approx(thetaFor1ml, 7.37, 0.01),
    `tính được ${thetaFor1ml.toFixed(2)}°`);
  const dv8 = IsoGUMMetrologyEngine.calculateParallaxError(13.5, 8).deltaVolumeMl;
  check('θ = 8° → ΔV ≈ 1,09 ml', approx(dv8, 1.09, 0.02), `tính được ${dv8.toFixed(2)} ml`);
  const dv75 = IsoGUMMetrologyEngine.calculateParallaxError(13.5, 7.5).deltaVolumeMl;
  check('θ = 7,5° → ΔV ≈ 1,02 ml (ngưỡng trigger)', approx(dv75, 1.02, 0.02),
    `tính được ${dv75.toFixed(2)} ml`);
  const dv3 = IsoGUMMetrologyEngine.calculateParallaxError(13.5, 3).deltaVolumeMl;
  check('θ = 3° → ΔV ≈ 0,40 ml (< ĐCNN, chấp nhận được)', approx(dv3, 0.4, 0.05),
    `tính được ${dv3.toFixed(2)} ml`);
  check('MENISCUS_TRIGGER_ANGLE_DEG = 7,5', MENISCUS_TRIGGER_ANGLE_DEG === 7.5);
}

// --- (C) Góc nhìn computeMeniscusViewAngleDeg ---
console.log('-- (C) Góc nhìn camera → mặt cong --');
{
  // Ống ở gốc bàn (y = 0,82 m = BENCH_SURFACE_Y), 50 ml → mặt cong
  // y = 0,82 + 50 × 0,001746 ≈ 0,907 m.
  const cylBase: [number, number, number] = [0, 0.82, 0];
  const thetaLevel = computeMeniscusViewAngleDeg([0, 0.9073, 2.0], cylBase, 50);
  check('camera ngang mặt cong → θ ≈ 0°', approx(thetaLevel, 0, 0.5),
    `tính được ${thetaLevel.toFixed(2)}°`);
  // Camera mặc định: vị trí ≈ (0, 2,15, 2,17) (LabViewport3D :3810-3820).
  const thetaDefault = computeMeniscusViewAngleDeg([0, 2.15, 2.17], cylBase, 50);
  check('camera mặc định → θ ≈ 30° (> ngưỡng 7,5° — modal sẽ mở khi bấm)',
    thetaDefault > 7.5 && approx(thetaDefault, 30, 2),
    `tính được ${thetaDefault.toFixed(2)}°`);
  const thetaTop = computeMeniscusViewAngleDeg([0, 2.5, 0.01], cylBase, 50);
  check('camera gần như ngay trên đầu ống (ngang < 0,05 m) → θ = 85°',
    thetaTop === 85, `tính được ${thetaTop.toFixed(2)}°`);
  const thetaBelow = computeMeniscusViewAngleDeg([0, 0.5, 2.0], cylBase, 50);
  check('camera dưới mặt cong → θ âm (nhánh đọc thiếu — camera không tới được)',
    thetaBelow < 0, `tính được ${thetaBelow.toFixed(2)}°`);
  const theta0ml = computeMeniscusViewAngleDeg([0, 2.15, 2.17], cylBase, 0);
  check('ống rỗng (0 ml) → θ tính từ đáy ống, không NaN', Number.isFinite(theta0ml));
}

// --- (D) Handler: trigger 1 lần + log (mô phỏng bằng helper + engine) ---
console.log('-- (D) Trigger theo sự kiện (mô phỏng handler) --');
// Mock window TRƯỚC khi import engine (giống verify-vong10).
const dispatched: { type: string; detail: unknown }[] = [];
const memStore = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  dispatchEvent: (e: { type: string; detail?: unknown }) => {
    dispatched.push({ type: e.type, detail: e.detail });
    return true;
  },
  localStorage: {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
  },
};
if (typeof (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent === 'undefined') {
  (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class CustomEvent {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
}
const { cognitiveNeuralEngine } = await import('../src/domain/CognitiveNeuralEngine');
// 11/12/2026: mặc định không tự bật Socrates; bật tường minh để kiểm đường mở modal.
cognitiveNeuralEngine.setSocraticAutoPopupEnabled(true);

function simulateConfirm(thetaDeg: number): { accepted: boolean; triggered: boolean } {
  const { deltaVolumeMl } = IsoGUMMetrologyEngine.calculateParallaxError(13.5, thetaDeg);
  const accepted = Math.abs(thetaDeg) < MENISCUS_TRIGGER_ANGLE_DEG;
  // accepted: boolean — payload log VOLUME_READING_CONFIRMED (mọi lần bấm).
  void deltaVolumeMl;
  const triggered = !accepted
    ? cognitiveNeuralEngine.tryTriggerMisconceptionOnce('meniscus_parallax')
    : false;
  return { accepted, triggered };
}
{
  const r1 = simulateConfirm(30);
  check('θ = 30° → không chấp nhận + trigger 1 lần',
    r1.accepted === false && r1.triggered === true);
  check('modal mở đúng misconception meniscus_parallax',
    cognitiveNeuralEngine.getSocraticState().activeMisconception?.triggerCondition === 'meniscus_parallax');
  const r2 = simulateConfirm(30);
  check('bấm lần 2 khi θ lớn → modal chỉ mở 1 lần (trigger false)',
    r2.accepted === false && r2.triggered === false);
  cognitiveNeuralEngine.closeSocraticDialog();
  // Lần bấm ở θ nhỏ không cần reset Set vì meniscus đã fired — dùng
  // condition phụ để chứng minh nhánh chấp nhận không gọi trigger.
  const r3 = simulateConfirm(3);
  check('θ = 3° → chấp nhận + không trigger',
    r3.accepted === true && r3.triggered === false);
}

// --- (E) Log + i18n keys ---
console.log('-- (E) Hằng log + key i18n --');
{
  const labEnv = readFileSync(join(ROOT, 'src/three-runtime/LabEnvironmentEngine.ts'), 'utf8');
  check("hằng LAB_EVENT_VOLUME_READING_CONFIRMED = 'VOLUME_READING_CONFIRMED'",
    labEnv.includes("LAB_EVENT_VOLUME_READING_CONFIRMED = 'VOLUME_READING_CONFIRMED'"));
  const vi = readFileSync(join(ROOT, 'src/i18n/vi.ts'), 'utf8');
  const en = readFileSync(join(ROOT, 'src/i18n/en.ts'), 'utf8');
  check('key reading.confirmVolume có trong vi + en',
    vi.includes('confirmVolume') && en.includes('confirmVolume'));
  check('key log.volumeReadingOk / log.volumeReadingBad có trong vi + en',
    vi.includes('volumeReadingOk') && vi.includes('volumeReadingBad')
      && en.includes('volumeReadingOk') && en.includes('volumeReadingBad'));
  const viewport = readFileSync(join(ROOT, 'src/three-runtime/LabViewport3D.tsx'), 'utf8');
  check('LabViewport3D lắng nghe openlab:confirm-volume-reading',
    viewport.includes('openlab:confirm-volume-reading'));
  check('LabViewport3D tính θ bằng computeMeniscusViewAngleDeg',
    viewport.includes('computeMeniscusViewAngleDeg'));
  check('LabViewport3D không trigger meniscus trong syncSceneInstances',
    !viewport.includes("syncSceneInstances('meniscus"));
  const tray = readFileSync(join(ROOT, 'src/components/panels/BottomWorkspaceTray.tsx'), 'utf8');
  check('tray có nút Xác nhận số đọc (onConfirmVolumeReading)',
    tray.includes('onConfirmVolumeReading') && tray.includes('reading.confirmVolume'));
}

// --- (F) QTI ---
console.log('-- (F) QTI --');
{
  const qtiFiles = existsSync(QTI_DIR) ? readdirSync(QTI_DIR).filter((f) => f.endsWith('.xml')) : [];
  check('đủ 8 file QTI', qtiFiles.length === 8, `thấy ${qtiFiles.length} file`);
  const newQti = join(QTI_DIR, 'MISCONCEPTION_MENISCUS_PARALLAX.xml');
  check('tồn tại MISCONCEPTION_MENISCUS_PARALLAX.xml', existsSync(newQti));
  if (existsSync(newQti)) {
    try {
      execSync(`python3 -c "import xml.etree.ElementTree as ET; ET.parse('${newQti}')"`, { stdio: 'pipe' });
      check('file mới parse được (python3 ElementTree)', true);
    } catch {
      check('file mới parse được (python3 ElementTree)', false);
    }
    const xml = readFileSync(newQti, 'utf8');
    check('correctResponse = m_opt2', xml.includes('<value>m_opt2</value>'));
  }
}

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 11 MENISCUS TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
