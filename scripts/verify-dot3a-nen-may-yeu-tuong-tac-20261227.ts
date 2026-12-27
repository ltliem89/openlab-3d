/**
 * Đợt 3A nền máy yếu + tương tác dễ (27/12/2026). Số ẢO, máy thật
 * Chưa đo. Chạy: npx tsx scripts/verify-dot3a-nen-may-yeu-tuong-tac-20261227.ts
 */
import { readFileSync } from 'node:fs';
import {
  RENDER_QUALITY_SETTINGS, RENDER_QUALITY_OFF_SETTINGS,
  readRenderQualityMode, initialTier, settingsFor, decideTier, p95,
} from '../src/three-runtime/renderQuality';
import { nextWireInstruction } from '../src/components/panels/guideWireInstruction';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// --- Nấc chất lượng ---
check('low DPR cap 1, bong 512, khoa 30fps, kinh thap',
  RENDER_QUALITY_SETTINGS.low.pixelRatioCap === 1
  && RENDER_QUALITY_SETTINGS.low.shadowMapSize === 512
  && RENDER_QUALITY_SETTINGS.low.fpsCap === 30
  && RENDER_QUALITY_SETTINGS.low.glassLow);
check('medium DPR 1.25 bong 1024', RENDER_QUALITY_SETTINGS.medium.pixelRatioCap === 1.25
  && RENDER_QUALITY_SETTINGS.medium.shadowMapSize === 1024);
check('high bong 1024 (khong con 2048)', RENDER_QUALITY_SETTINGS.high.shadowMapSize === 1024);
check('rollback off = hanh vi cu 2048', RENDER_QUALITY_OFF_SETTINGS.shadowMapSize === 2048
  && settingsFor('off', 'low') === RENDER_QUALITY_OFF_SETTINGS);
check('mode mac dinh auto, off doc duoc',
  readRenderQualityMode(null) === 'auto'
  && readRenderQualityMode({ getItem: () => 'off' }) === 'off'
  && readRenderQualityMode({ getItem: () => 'low' }) === 'low');
check('software GL khoi dong low', initialTier('auto', true) === 'low');
check('p95 dung', p95([10, 10, 10, 10, 100]) === 100 && p95([]) === 0);
// Hysteresis: 1 cua so cham chua ha, 2 cua so ha 1 nac
let d = decideTier('high', 40, 0, 0);
check('1 cua so p95>26 chua ha nac', !d.changed && d.tier === 'high');
d = decideTier(d.tier, 40, d.slowWindows, d.fastWindows);
check('2 cua so p95>26 ha medium', d.changed && d.tier === 'medium');
d = decideTier('low', 40, 1, 0);
check('low khong ha them', !d.changed && d.tier === 'low');
let up = decideTier('low', 8, 0, 4);
check('5 cua so p95<12 nang medium', up.changed && up.tier === 'medium');
check('vung giu 12-26 khong doi', !decideTier('medium', 20, 1, 1).changed);

// --- Noi vao renderer ---
const vp = src('src/three-runtime/LabViewport3D.tsx');
check('viewport dung renderQuality + p95', vp.includes('readRenderQualityMode') && vp.includes('decideTier'));
check('shadow autoUpdate tat khi khong off', vp.includes("renderer.shadowMap.autoUpdate = qualityMode === 'off'"));
check('shadow needsUpdate khi canh doi', vp.includes('renderer.shadowMap.needsUpdate = true'));
check('khoa fps nac thap trong requestRender', vp.includes('qualitySettings.fpsCap'));
check('vong vang thiet bi dich', vp.includes('guideTargetRingRef') && vp.includes('guideTargetInstanceIdRef'));
check('vao bai mo san the huong dan', vp.includes('vào bài mở sẵn thẻ'));
const models = src('src/three-runtime/ProceduralLabModels.ts');
check('kinh nac thap standard mot mat', models.includes('MeshStandardMaterial') && models.includes('side: THREE.FrontSide'));

// --- Cat preload ---
const math = src('src/components/common/MathFormula.tsx');
check('KaTeX dynamic import, khong static', math.includes("import('katex')") && !math.includes("from 'katex'"));
const reg = src('src/three-runtime/HtmlEquipmentModuleRegistry.ts');
check('dossier dynamic import, chi type tinh',
  reg.includes("import('../data/multiSourceEquipmentDossier')")
  && reg.includes('import type {'));

// --- Tuong tac de ---
const picker = src('src/components/modals/LessonPickerModal.tsx');
check('mac dinh chi bai lam duoc', picker.includes('useState(true)') && picker.includes('Bài làm được ngay'));
check('co tim kiem bai', picker.includes('Tìm bài'));
check('dong hoc sinh ngan', picker.includes('Làm thí nghiệm ngay') && picker.includes('Sắp có'));
check('nhan ky thuat trong thong tin giao vien', picker.includes('Thông tin giáo viên'));
const runnable = KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).length;
check('bai lam duoc >=10', runnable >= 10, `${runnable}/51`);
const card = src('src/components/panels/GuideNextActionCard.tsx');
check('pill khong cat chu', !card.includes('truncate'));
check('bo dong phim tat thuong truc', !card.includes('keysHelp'));
check('noi day tung moi tu reason guard',
  nextWireInstruction('Nối dây: PSU → K → AMP', 'Chưa mắc đủ dây: PSU(+) → khóa K')?.includes('PSU(+) → khóa K') === true);
check('noi day tung moi tu hint',
  nextWireInstruction('Nối dây mạch đèn', 'x', 'Nối dây đoạn khóa K → ampe kế')?.includes('khóa K → ampe kế') === true);
check('khong phai buoc noi day thi null', nextWireInstruction('Thả bi', 'Chưa mắc đủ dây: x') === null);
const engine = src('src/experiments/ExperimentWorkflowEngine.ts');
check('buoc bo tri san qua ngay khi guard dat', engine.includes('isPresetSetupStep'));

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
