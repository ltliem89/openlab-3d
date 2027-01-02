/**
 * Đợt 5 KHTN 9 (27/12/2026): Hóa bàn thí nghiệm 1
 * Bài 18/19/21/27/30 (WF-31..35), lõi chemistryCore một nguồn.
 * Số tay tính độc lập dưới đây, mẫu ẩn seed, guard thật.
 * Số ẢO (fixture), tay thật/máy yếu thật Chưa đo.
 * Chạy: npx tsx scripts/verify-dot5-hoa-1-20261227.ts
 */
import { readFileSync } from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { clampToBench } from '../src/three-runtime/benchMath';
import {
  ACTIVITY_SERIES, displacement, metalWithDiluteAcid, metalWithColdWater,
  metalWithOxygenHeated, aceticAcidPh, aceticAcidGas, iodineTest,
  buildChemistryTask, evaluateChemistryTask, CHEMISTRY_LESSON_IDS,
} from '../src/domain/chemistryCore';
import type { SceneInstance } from '../src/domain/types';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const inst = (assetId: string, state: Record<string, unknown> = {}): SceneInstance => ({
  instanceId: 'test-' + assetId, assetId, assetVersion: '1.0.0', parentZone: 'bench-main',
  transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  visible: true, locked: false, labelVisible: false,
  instanceState: state as SceneInstance['instanceState'],
});

// --- Dãy hoạt động + phản ứng đẩy (số tay tính) ---
check('Dãy hoạt động K..Au đúng thứ tự THCS',
  ACTIVITY_SERIES.join(',') === 'K,Na,Ca,Mg,Al,Zn,Fe,Pb,H,Cu,Ag,Au');
// Fe đứng trước Cu → đẩy Cu; Cu đứng sau Fe → không đẩy Fe; Ag sau Cu → không.
check('Fe đẩy Cu khỏi CuSO4, Cu không đẩy Fe, Ag không đẩy Cu',
  displacement('Fe', 'Cu').reacts && !displacement('Cu', 'Fe').reacts
  && !displacement('Ag', 'Cu').reacts);
// Na trong dung dịch muối: phản ứng nước trước, không đẩy Cu đơn giản.
const na = displacement('Na', 'Cu');
check('Na + dd CuSO4: phản ứng nước trước, không đẩy Cu đơn giản',
  !na.reacts && na.reactsWithWaterFirst);
// Acid loãng: Zn/Fe trước H có H2; Cu/Ag/Au sau H không.
check('Zn/Fe + acid loãng có H2, Cu/Ag/Au không',
  metalWithDiluteAcid('Zn').reacts && metalWithDiluteAcid('Fe').reacts
  && !metalWithDiluteAcid('Cu').reacts && !metalWithDiluteAcid('Ag').reacts
  && !metalWithDiluteAcid('Au').reacts);
// Nước lạnh: Ca có, Mg/Fe/Cu không.
check('Ca + nước lạnh có phản ứng, Mg/Fe/Cu không',
  metalWithColdWater('Ca').reacts && !metalWithColdWater('Mg').reacts
  && !metalWithColdWater('Fe').reacts && !metalWithColdWater('Cu').reacts);
// Oxygen đun nóng: Cu → CuO đen có, Au/Ag không.
check('Cu + O2 đun nóng có CuO, Au/Ag không',
  metalWithOxygenHeated('Cu').reacts && !metalWithOxygenHeated('Au').reacts
  && !metalWithOxygenHeated('Ag').reacts);

// --- Acetic acid pH tay tính: Ka=1,8e-5 ---
// C=0,1: x = (-Ka+sqrt(Ka^2+4KaC))/2 ≈ 1,333e-3 → pH ≈ 2,875.
const ph01 = aceticAcidPh(0.1);
check('CH3COOH 0,1 M: [H+]≈1,333e-3, pH≈2,88 (tay tính bậc hai)',
  Math.abs(ph01.hPlusM - 1.333e-3) < 5e-6 && Math.abs(ph01.ph - 2.875) < 0.005,
  `pH=${ph01.ph.toFixed(3)}`);
// C=0,01: x≈4,15e-4 → pH≈3,38. Pha loãng 10 lần pH tăng ~0,5 (acid yếu),
// không tăng 1 như acid mạnh.
const ph001 = aceticAcidPh(0.01);
check('CH3COOH 0,01 M pH≈3,38; loãng 10x pH tăng ~0,5 (acid yếu)',
  Math.abs(ph001.ph - 3.382) < 0.005 && Math.abs((ph001.ph - ph01.ph) - 0.507) < 0.01,
  `pH=${ph001.ph.toFixed(3)}`);
// Acid mạnh cùng nồng độ 0,1 M pH=1 — acetic yếu hơn hẳn.
check('Acetic 0,1 M pH > 1 (yếu hơn acid mạnh cùng nồng độ)', ph01.ph > 2.5);
check('Acetic + CaCO3/Na2CO3 ra CO2, + Mg ra H2, + Cu không khí',
  aceticAcidGas('CaCO₃') === 'CO₂' && aceticAcidGas('Na₂CO₃') === 'CO₂'
  && aceticAcidGas('Mg') === 'H₂' && aceticAcidGas('Cu') === 'Không có khí');

// --- Iodine nhận biết tinh bột ---
check('Iodine: tinh bột xanh tím, cellulose/glucose/saccharose không',
  iodineTest('Tinh bột').blueViolet && !iodineTest('Cellulose').blueViolet
  && !iodineTest('Glucose').blueViolet && !iodineTest('Saccharose').blueViolet);

// --- Mẫu ẩn 5 bài: đúng qua, sai/trống chặn, seed đổi mẫu ---
for (const lid of CHEMISTRY_LESSON_IDS.slice(0, 5)) {
  const task = buildChemistryTask(lid, 424242);
  const good = evaluateChemistryTask(task, [...task.expected]);
  const empty = evaluateChemistryTask(task, task.expected.map(() => null));
  const wrong = evaluateChemistryTask(task, task.expected.map(() => 'SAI'));
  check(`Mẫu ẩn ${lid}: đúng qua, trống/sai chặn`,
    good.passed && !empty.passed && !wrong.passed && task.tray.length >= task.expected.length);
}
const seedsDiffer = [1, 2, 3, 4, 5, 6, 7, 8].some((sd) =>
  buildChemistryTask('khtn9-bai19-day-hoat-dong-hoa-hoc', sd).expected.join()
  !== buildChemistryTask('khtn9-bai19-day-hoat-dong-hoa-hoc', 999).expected.join());
check('Seed khác cho mẫu khác (chống chép)', seedsDiffer);
check('Cùng seed cho cùng mẫu',
  buildChemistryTask('khtn9-bai27-acetic-acid', 777).expected.join()
  === buildChemistryTask('khtn9-bai27-acetic-acid', 777).expected.join());

// --- Chỉ mục/spec/guard/bố trí sẵn ---
const unlocked = KHTN9_LESSON_INDEX.filter((e) => e.workflowRef);
check('Chỉ mục 42 bài có workflow (đợt 6 thêm 8 Hóa)', unlocked.length === 48, `${unlocked.length}`);
check('Spec đủ 42 bài', Object.keys(KHTN9_LESSON_SPECS).length === 48);
const assets = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
const layoutBad: string[] = [];
for (const lid of CHEMISTRY_LESSON_IDS.slice(0, 5)) {
  const spec = KHTN9_LESSON_SPECS[lid];
  if (!spec) { layoutBad.push(`${lid} thiếu spec`); continue; }
  const seen = new Set<string>();
  for (const item of spec.benchLayout) {
    const asset = assets.get(item.assetId);
    if (!asset) { layoutBad.push(`${lid} asset lạ ${item.assetId}`); continue; }
    const bb = asset.geometry.boundingBoxM;
    const [cx, cz] = clampToBench({ positionM: [item.positionM[0], 0, item.positionM[1]], bboxM: bb });
    if (Math.abs(cx - item.positionM[0]) > 0.001 || Math.abs(cz - item.positionM[1]) > 0.001) {
      layoutBad.push(`${lid} ${item.assetId} ngoài biên bàn`);
    }
    const key = item.positionM.join(',');
    if (seen.has(key)) layoutBad.push(`${lid} chồng vị trí ${key}`);
    seen.add(key);
  }
}
check('Bố trí sẵn 5 bài Hóa trong biên bàn, không chồng, asset thật',
  layoutBad.length === 0, layoutBad.join('; '));

const wfOf: Record<string, string> = {
  'khtn9-bai18-tinh-chat-kim-loai': 'WF-31',
  'khtn9-bai19-day-hoat-dong-hoa-hoc': 'WF-32',
  'khtn9-bai21-phi-kim-kim-loai': 'WF-33',
  'khtn9-bai27-acetic-acid': 'WF-34',
  'khtn9-bai30-tinh-bot-cellulose': 'WF-35',
};
for (const lid of CHEMISTRY_LESSON_IDS.slice(0, 5)) {
  const guard = EXPERIMENT_WORKFLOWS[wfOf[lid]].steps[0].validationGuard;
  const noKit = guard([]);
  const notDone = guard([inst('OL3D-EQP-TUB-0001')]);
  const done = guard([inst('OL3D-EQP-TUB-0001', { chemistryPassed: { [lid]: true }, chemistrySeed: 1 }), ...(lid==='khtn9-bai27-acetic-acid' ? [inst('OL3D-EQP-PHM-0001', { phElectrodeImmersed: true, phCalibrated: true })] : [])]);
  check(`Guard ${wfOf[lid]} thiếu bộ/chưa làm chặn, đạt qua`,
    !noKit.isPassed && !notDone.isPassed && done.isPassed);
}

// --- i18n + nạp lười + nhãn an toàn/chưa kiểm chứng ---
const vi = readFileSync('src/i18n/vi.ts', 'utf8');
const en = readFileSync('src/i18n/en.ts', 'utf8');
check('i18n guard wf31..35 đủ vi/en',
  [31, 32, 33, 34, 35].every((n) => vi.includes(`wf${n}:`) && en.includes(`wf${n}:`)));
const app = readFileSync('src/App.tsx', 'utf8');
check('ChemistryLabModal nạp lười trong App',
  app.includes("import('./components/modals/ChemistryLabModal')")
  && !app.includes("from './components/modals/ChemistryLabModal'"));
const modal = readFileSync('src/components/modals/ChemistryLabModal.tsx', 'utf8');
check('Modal kéo thả + bấm chọn dự phòng + nhãn mô phỏng an toàn + CHƯA KIỂM CHỨNG',
  modal.includes('draggable') && modal.includes('onDrop')
  && modal.includes('Mô phỏng hóa chất an toàn') && modal.includes('CHƯA KIỂM CHỨNG'));

console.log(`\nĐợt 5 Hóa 1: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
