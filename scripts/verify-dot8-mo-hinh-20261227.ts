/**
 * Đợt 8 KHTN 9 (27/12/2026): Bài 16/31/32/33/34/35/51 (WF-52..58),
 * lõi conceptCore một nguồn, mẫu ẩn seed, guard thật, thiết bị neo
 * sẵn có. Bài 15/17 vẫn khóa chờ đặc tả. ẢO, tay/máy yếu Chưa đo.
 * Chạy: npx tsx scripts/verify-dot8-mo-hinh-20261227.ts
 */
import { readFileSync } from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { clampToBench } from '../src/three-runtime/benchMath';
import {
  ENERGY_SOURCES, peptideBonds, polymerMassApprox, limestoneCalcination,
  methaneCombustion, LIFE_TIMELINE_VI,
  buildConceptTask, evaluateConceptTask, CONCEPT_LESSON_IDS,
} from '../src/domain/conceptCore';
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

// Tay tính Bài 16: than/dầu/khí không tái tạo; mặt trời/gió/thủy điện tái tạo.
const src = Object.fromEntries(ENERGY_SOURCES.map((s) => [s.nameVi, s.renewable]));
check('Bài 16: hóa thạch không tái tạo, mặt trời/gió/nước tái tạo',
  src['Than đá'] === false && src['Dầu mỏ'] === false && src['Khí thiên nhiên'] === false
  && src['Ánh sáng Mặt Trời'] === true && src['Gió'] === true && src['Nước chảy (thủy điện)'] === true);
// Tay tính Bài 31: 2 aa -> 1 peptide/1 nước; 10 aa -> 9/9; 1 aa -> 0.
check('Bài 31: peptide n−1 (2→1, 10→9, 1→0)',
  peptideBonds(2).bonds === 1 && peptideBonds(10).bonds === 9
  && peptideBonds(10).waterReleased === 9 && peptideBonds(1).bonds === 0);
// Tay tính Bài 32: ethylene M=28, 100 mắt xích PE ~2800.
check('Bài 32: PE 100 mắt xích ethylene ~2800', polymerMassApprox(28, 100) === 2800);
// Tay tính Bài 34: 100 g CaCO3 -> 56 g CaO + 44 g CO2; 250 g -> 140 + 110.
check('Bài 34: nung 100 g CaCO₃ → 56 g CaO + 44 g CO₂',
  limestoneCalcination(100).massCaOg === 56 && limestoneCalcination(100).massCO2g === 44
  && limestoneCalcination(250).massCaOg === 140 && limestoneCalcination(250).massCO2g === 110);
// Tay tính Bài 35: 1 mol CH4 cần 2 O2, thải 1 CO2 + 2 H2O; 3 mol gấp ba.
check('Bài 35: CH₄+2O₂→CO₂+2H₂O cân bằng',
  methaneCombustion(1).o2 === 2 && methaneCombustion(3).co2 === 3 && methaneCombustion(3).h2o === 6);
// Bài 51: dòng thời gian 6 mốc, Trái Đất trước tế bào, đa bào cuối.
check('Bài 51: timeline Trái Đất → hữu cơ → tế bào → đa bào',
  LIFE_TIMELINE_VI.length === 6 && LIFE_TIMELINE_VI[0].includes('4,6')
  && LIFE_TIMELINE_VI[5].includes('đa bào'));

for (const lid of CONCEPT_LESSON_IDS) {
  const task = buildConceptTask(lid, 424242);
  const good = evaluateConceptTask(task, [...task.expected]);
  const empty = evaluateConceptTask(task, task.expected.map(() => null));
  const wrong = evaluateConceptTask(task, task.expected.map(() => 'SAI'));
  const trayCopy = [...task.tray];
  const trayEnough = task.expected.every((e) => {
    const i = trayCopy.indexOf(e); if (i < 0) return false; trayCopy.splice(i, 1); return true;
  });
  check(`Mẫu ẩn ${lid}: đúng qua, trống/sai chặn, khay đủ thẻ`,
    good.passed && !empty.passed && !wrong.passed && trayEnough);
}
check('Seed khác đổi mẫu Bài 31/34/51 (chống chép)',
  ['khtn9-bai31-protein', 'khtn9-bai34-da-voi-silicate', 'khtn9-bai51-phat-sinh-su-song']
    .every((lid) => [1, 2, 3, 4, 5, 6, 7, 8].some((sd) =>
      JSON.stringify(buildConceptTask(lid, sd).expected)
      !== JSON.stringify(buildConceptTask(lid, 999).expected))));

const unlocked = KHTN9_LESSON_INDEX.filter((e) => e.workflowRef);
check('Chỉ mục 51/51 bài có workflow (15/17/51 mở 27/12, thiết bị chưa qua cổng 5 trục)',
  unlocked.length === 51,
  `${unlocked.length}`);
check('Spec đủ 51 bài', Object.keys(KHTN9_LESSON_SPECS).length === 51);
check('6 bài mở pending-teacher-review + neo CHƯA KIỂM CHỨNG; Bài 51 khóa chờ neo timeline',
  CONCEPT_LESSON_IDS.filter((lid) => lid.startsWith('khtn9-') && !lid.includes('bai51')).every((lid) => {
    const e = KHTN9_LESSON_INDEX.find((x) => x.lessonId === lid)!;
    return e.status === 'pending-teacher-review' && e.anchorNoteVi.includes('CHƯA KIỂM CHỨNG');
  }));

const assets = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
const layoutBad: string[] = [];
for (const lid of CONCEPT_LESSON_IDS.filter((x) => x.startsWith('khtn9-') && !x.includes('bai51'))) {
  const spec = KHTN9_LESSON_SPECS[lid];
  if (!spec) { layoutBad.push(`${lid} thiếu spec`); continue; }
  const seen = new Set<string>();
  for (const item of spec.benchLayout) {
    const asset = assets.get(item.assetId);
    if (!asset) { layoutBad.push(`${lid} asset lạ ${item.assetId}`); continue; }
    const [cx, cz] = clampToBench({ positionM: [item.positionM[0], 0, item.positionM[1]], bboxM: asset.geometry.boundingBoxM });
    if (Math.abs(cx - item.positionM[0]) > 0.001 || Math.abs(cz - item.positionM[1]) > 0.001) {
      layoutBad.push(`${lid} ${item.assetId} ngoài biên bàn`);
    }
    const key = item.positionM.join(',');
    if (seen.has(key)) layoutBad.push(`${lid} chồng vị trí ${key}`);
    seen.add(key);
  }
}
check('Bố trí sẵn 6 bài mở đợt 8 (51 khóa không bố trí) trong biên bàn, không chồng, asset thật sẵn có',
  layoutBad.length === 0, layoutBad.join('; '));

const wfOf: Record<string, [string, string]> = {
  'khtn9-bai16-vong-nang-luong-trai-dat': ['WF-52', 'OL3D-EQP-TUB-0001'],
  'khtn9-bai31-protein': ['WF-53', 'OL3D-EQP-TUB-0001'],
  'khtn9-bai32-polymer': ['WF-54', 'OL3D-EQP-TUB-0001'],
  'khtn9-bai33-khai-thac-tai-nguyen-vo-trai-dat': ['WF-55', 'OL3D-EQP-TUB-0001'],
  'khtn9-bai34-da-voi-silicate': ['WF-56', 'OL3D-EQP-TUB-0001'],
  'khtn9-bai35-nhien-lieu-hoa-thach-chu-trinh-carbon': ['WF-57', 'OL3D-EQP-TUB-0001'],
  'khtn9-bai51-phat-sinh-su-song': ['WF-58', 'OL3D-EQP-TML-0001'],
};
for (const lid of CONCEPT_LESSON_IDS.filter((x) => x.startsWith('khtn9-'))) {
  const [wf, assetId] = wfOf[lid];
  const guard = EXPERIMENT_WORKFLOWS[wf].steps[0].validationGuard;
  check(`Guard ${wf} thiếu bộ/chưa làm chặn, đạt qua`,
    !guard([]).isPassed && !guard([inst(assetId)]).isPassed
    && guard([inst(assetId, { conceptPassed: { [lid]: true }, conceptSeed: 1 })]).isPassed);
}

const vi = readFileSync('src/i18n/vi.ts', 'utf8');
const en = readFileSync('src/i18n/en.ts', 'utf8');
check('i18n guard wf52..58 đủ vi/en',
  [52, 53, 54, 55, 56, 57, 58].every((n) => vi.includes(`wf${n}:`) && en.includes(`wf${n}:`)));
const app = readFileSync('src/App.tsx', 'utf8');
check('App nối đủ 7 bài đợt 8 vào ConceptLabModal nạp lười',
  CONCEPT_LESSON_IDS.every((lid) => app.includes(lid))
  && app.includes("import('./components/modals/ConceptLabModal')"));

console.log(`\nĐợt 8 mô hình/thẻ: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
