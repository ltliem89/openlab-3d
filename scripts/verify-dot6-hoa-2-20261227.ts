/**
 * Đợt 6 KHTN 9 (27/12/2026): Hóa phân tử/bàn 2
 * Bài 20/22/23/24/25/26/28/29 (WF-36..43), lõi chemistryCore một nguồn.
 * Số tay tính độc lập, mẫu ẩn seed, guard thật. ẢO, tay/máy yếu Chưa đo.
 * Chạy: npx tsx scripts/verify-dot6-hoa-2-20261227.ts
 */
import { readFileSync } from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { clampToBench } from '../src/three-runtime/benchMath';
import {
  metalExtraction, ALLOYS, isOrganicCompound, parseCHO, molarMassCHO,
  alkaneFormula, alkaneCombustion, classifyHydrocarbon, bromineTest,
  alcoholDegree, sugarTest, buildChemistryTask, evaluateChemistryTask,
  CHEMISTRY_LESSON_IDS,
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
const NEW_IDS = CHEMISTRY_LESSON_IDS.slice(5);

// Bài 20: Al/Mg điện phân nóng chảy; Fe/Cu khử oxide; Au đơn chất. Thép Fe+C ít, đồng thau Cu+Zn.
check('Tách kim loại: Al điện phân, Fe khử oxide, Au đơn chất',
  metalExtraction('Al').methodVi === 'Điện phân nóng chảy'
  && metalExtraction('Fe').methodVi === 'Khử oxide bằng C/CO'
  && metalExtraction('Au').methodVi.includes('đơn chất'));
check('Hợp kim: thép Fe+C, đồng thau Cu+Zn, đuyra Al+Cu',
  ALLOYS['Thép'].includes('Fe') && ALLOYS['Đồng thau'] === 'Cu + Zn' && ALLOYS['Đuyra'] === 'Al + Cu');
// Bài 22: CH4/ethanol/glucose hữu cơ; CO2/CaCO3/NaCl vô cơ.
check('Hữu cơ/vô cơ + ngoại lệ carbonate',
  isOrganicCompound('CH₄') && isOrganicCompound('C₆H₁₂O₆')
  && !isOrganicCompound('CO₂') && !isOrganicCompound('CaCO₃') && !isOrganicCompound('NaCl'));
// Bài 23 tay tính: n=1 CH4 M=16, cháy 1CO2+2H2O, O2=2; n=3 C3H8 M=44, 3CO2+4H2O, O2=5.
check('Alkane n=1: CH4, M=16, cháy 2 O2 -> 1 CO2 + 2 H2O',
  alkaneFormula(1) === 'CH₄' && molarMassCHO('CH₄') === 16
  && alkaneCombustion(1).o2 === 2 && alkaneCombustion(1).co2 === 1 && alkaneCombustion(1).h2o === 2);
check('Alkane n=3: C3H8, M=44, cháy 5 O2 -> 3 CO2 + 4 H2O',
  alkaneFormula(3) === 'C₃H₈' && molarMassCHO('C₃H₈') === 44
  && alkaneCombustion(3).o2 === 5 && alkaneCombustion(3).co2 === 3 && alkaneCombustion(3).h2o === 4);
// Bài 24: C2H4 alkene mất màu Br2; C2H6 alkane không; ethanol không phải hydrocarbon.
check('Alkene C2H4 mất màu Br2, alkane C2H6 không',
  classifyHydrocarbon('C₂H₄') === 'Alkene' && bromineTest('C₂H₄').decolorizes
  && classifyHydrocarbon('C₂H₆') === 'Alkane' && !bromineTest('C₂H₆').decolorizes
  && classifyHydrocarbon('C₂H₅OH') === 'Không phải hydrocarbon');
// Bài 26 tay tính: 40 mL/100 mL = 40 độ; 25/500 = 5 độ.
check('Độ cồn 40/100=40, 25/500=5', alcoholDegree(40, 100) === 40 && alcoholDegree(25, 500) === 5);
// Bài 29 tay tính: glucose M=72+12+96=180; saccharose 144+22+176=342; glucose tráng bạc.
check('Glucose M=180 tráng bạc, saccharose M=342 không trực tiếp',
  molarMassCHO('C₆H₁₂O₆') === 180 && molarMassCHO('C₁₂H₂₂O₁₁') === 342
  && sugarTest('Glucose').silverMirror && !sugarTest('Saccharose').silverMirror);
check('parseCHO ethanol C2H5OH -> C2 H6 O1',
  JSON.stringify(parseCHO('C₂H₅OH')) === JSON.stringify({ C: 2, H: 6, O: 1 }));

for (const lid of NEW_IDS) {
  const task = buildChemistryTask(lid, 424242);
  const good = evaluateChemistryTask(task, [...task.expected]);
  const empty = evaluateChemistryTask(task, task.expected.map(() => null));
  const wrong = evaluateChemistryTask(task, task.expected.map(() => 'SAI'));
  check(`Mẫu ẩn ${lid}: đúng qua, trống/sai chặn, khay đủ thẻ đúng`,
    good.passed && !empty.passed && !wrong.passed
    && task.expected.every((e) => task.tray.includes(e)));
}
check('Seed khác cho mẫu alkane khác (chống chép)',
  [1, 2, 3, 4, 5, 6, 7, 8].some((sd) =>
    buildChemistryTask('khtn9-bai23-alkane', sd).expected.join()
    !== buildChemistryTask('khtn9-bai23-alkane', 999).expected.join()));

const unlocked = KHTN9_LESSON_INDEX.filter((e) => e.workflowRef);
check('Chỉ mục 42 bài có workflow (26 cũ + 8 Hóa 2)', unlocked.length === 48, `${unlocked.length}`);
check('Spec đủ 42 bài', Object.keys(KHTN9_LESSON_SPECS).length === 48);
const assets = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
const layoutBad: string[] = [];
for (const lid of NEW_IDS) {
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
check('Bố trí sẵn 8 bài Hóa 2 trong biên bàn, không chồng, asset thật',
  layoutBad.length === 0, layoutBad.join('; '));

const wfOf: Record<string, string> = {
  'khtn9-bai20-tach-kim-loai-hop-kim': 'WF-36',
  'khtn9-bai22-hop-chat-huu-co': 'WF-37',
  'khtn9-bai23-alkane': 'WF-38',
  'khtn9-bai24-alkene': 'WF-39',
  'khtn9-bai25-nguon-nhien-lieu': 'WF-40',
  'khtn9-bai26-ethylic-alcohol': 'WF-41',
  'khtn9-bai28-lipid': 'WF-42',
  'khtn9-bai29-carbohydrate': 'WF-43',
};
for (const lid of NEW_IDS) {
  const guard = EXPERIMENT_WORKFLOWS[wfOf[lid]].steps[0].validationGuard;
  const noKit = guard([]);
  const notDone = guard([inst('OL3D-EQP-TUB-0001')]);
  const done = guard([inst('OL3D-EQP-TUB-0001', { chemistryPassed: { [lid]: true }, chemistrySeed: 1 })]);
  check(`Guard ${wfOf[lid]} thiếu bộ/chưa làm chặn, đạt qua`,
    !noKit.isPassed && !notDone.isPassed && done.isPassed);
}

const vi = readFileSync('src/i18n/vi.ts', 'utf8');
const en = readFileSync('src/i18n/en.ts', 'utf8');
check('i18n guard wf36..43 đủ vi/en',
  [36, 37, 38, 39, 40, 41, 42, 43].every((n) => vi.includes(`wf${n}:`) && en.includes(`wf${n}:`)));
const app = readFileSync('src/App.tsx', 'utf8');
check('App nối đủ 8 bài Hóa 2 vào ChemistryLabModal nạp lười',
  NEW_IDS.every((lid) => app.includes(lid))
  && app.includes("import('./components/modals/ChemistryLabModal')"));

console.log(`\nĐợt 6 Hóa 2: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
