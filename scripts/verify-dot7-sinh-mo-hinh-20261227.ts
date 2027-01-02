/**
 * Đợt 7 KHTN 9 (27/12/2026): Sinh mô hình Bài 36/42/43/46/47/48/49/50
 * (WF-44..51) + nợ footer/xAPI + parseCHO ASCII. Số tay tính độc lập,
 * mẫu ẩn seed, guard thật. ẢO, tay/máy yếu Chưa đo.
 * Chạy: npx tsx scripts/verify-dot7-sinh-mo-hinh-20261227.ts
 */
import { readFileSync } from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { clampToBench } from '../src/three-runtime/benchMath';
import {
  chromosomeSet, cellDivision, chromosomalMutation, aneuploidy,
  pedigreeRisk, alleleFrequency, selectionNextP,
  buildGeneticsTask, evaluateGeneticsTask, GENETICS_LESSON_IDS,
} from '../src/domain/geneticsCore';
import { parseCHO, molarMassCHO } from '../src/domain/chemistryCore';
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
const NEW_IDS = GENETICS_LESSON_IDS.slice(7);

// Tay tính Bài 42: 2n=6 -> 3 cặp, giao tử n=3. Bài 43: nguyên phân 2x6, giảm phân 4x3; 2n=46 -> 4x23.
check('Bài 42: 2n=6 -> 3 cặp, n=3', chromosomeSet(6).pairs === 3 && chromosomeSet(6).gamete === 3);
check('Bài 43: 2n=6 nguyên phân 2 tế bào 6 NST, giảm phân 4 tế bào 3 NST',
  cellDivision(6).mitosis.daughters === 2 && cellDivision(6).mitosis.chromosomesEach === 6
  && cellDivision(6).meiosis.daughters === 4 && cellDivision(6).meiosis.chromosomesEach === 3);
check('Bài 43: 2n=46 giảm phân giao tử 23 NST', cellDivision(46).meiosis.chromosomesEach === 23);
// Tay tính Bài 46: ABCDEF mất CD -> ABEF; lặp CD -> ABCDCDEF; đảo CDE -> ABEDCF; lệch bội 46+1=47, 46-1=45.
check('Bài 46: mất/lặp/đảo đoạn trên ABCDEF',
  chromosomalMutation('ABCDEF', 'Mất đoạn') === 'ABEF'
  && chromosomalMutation('ABCDEF', 'Lặp đoạn') === 'ABCDCDEF'
  && chromosomalMutation('ABCDEF', 'Đảo đoạn') === 'ABEDCF');
check('Bài 46: lệch bội 2n+1=47, 2n-1=45 (2n=46)',
  aneuploidy(46, 1) === 47 && aneuploidy(46, -1) === 45);
// Tay tính Bài 47: Aa x Aa -> aa 1/4=25%; Aa x aa -> 2/4=50%.
check('Bài 47: Aa×Aa nguy cơ aa 25%, Aa×aa 50%',
  pedigreeRisk('Aa', 'Aa').affectedPct === 25 && pedigreeRisk('Aa', 'aa').affectedPct === 50);
// Tay tính Bài 49: 36AA+48Aa+16aa, p=(72+48)/200=0,60 q=0,40; chọn lọc wA=1 wa=0,8: p'=0,6/(0,6+0,32)=0,652.
const af = alleleFrequency(36, 48, 16);
check('Bài 49: p=0,60 q=0,40 p+q=1', Math.abs(af.p - 0.6) < 1e-9 && Math.abs(af.q - 0.4) < 1e-9);
check('Bài 49: chọn lọc ưu tiên A p tăng 0,60 -> ~0,652',
  Math.abs(selectionNextP(0.6, 1, 0.8) - 0.6 / 0.92) < 1e-9 && selectionNextP(0.6, 1, 0.8) > 0.6);
// Nợ P2 đợt 6: parseCHO ASCII cộng mọi lần xuất hiện.
check("parseCHO('C2H5OH') ASCII = C2 H6 O1, M=46",
  JSON.stringify(parseCHO('C2H5OH')) === JSON.stringify({ C: 2, H: 6, O: 1 })
  && molarMassCHO('C2H5OH') === 46);
check("parseCHO('CH3COOH') ASCII = C2 H4 O2, M=60; subscript giữ nguyên",
  JSON.stringify(parseCHO('CH3COOH')) === JSON.stringify({ C: 2, H: 4, O: 2 })
  && molarMassCHO('CH3COOH') === 60 && molarMassCHO('C₂H₅OH') === 46);
check("parseCHO('NaCl') chặn rõ (ngoài C/H/O), không đếm sai lặng", (() => { try { parseCHO('NaCl'); return false; } catch { return true; } })());

for (const lid of NEW_IDS) {
  const task = buildGeneticsTask(lid, 424242);
  const good = evaluateGeneticsTask(task, [...task.expected]);
  const empty = evaluateGeneticsTask(task, task.expected.map(() => null));
  const wrong = evaluateGeneticsTask(task, task.expected.map(() => 'SAI'));
  // Khay đủ thẻ đúng kể cả trùng (đếm đa tập).
  const trayCopy = [...task.tray];
  const trayEnough = task.expected.every((e) => {
    const i = trayCopy.indexOf(e); if (i < 0) return false; trayCopy.splice(i, 1); return true;
  });
  check(`Mẫu ẩn ${lid}: đúng qua, trống/sai chặn, khay đủ thẻ`,
    good.passed && !empty.passed && !wrong.passed && trayEnough);
}
check('Seed khác đổi mẫu Bài 43/46/49 (chống chép)',
  [43, 46, 49].every((n) => {
    const lid = NEW_IDS.find((x) => x.includes(`bai${n}-`))!;
    return [1, 2, 3, 4, 5, 6, 7, 8].some((sd) =>
      buildGeneticsTask(lid, sd).promptVi !== buildGeneticsTask(lid, 999).promptVi);
  }));

const unlocked = KHTN9_LESSON_INDEX.filter((e) => e.workflowRef);
check('Chỉ mục 50 bài có workflow (mở 15/17/51, khóa Bài 6 P0-1)', unlocked.length === 50, `${unlocked.length}`);
check('Spec đủ 50 bài', Object.keys(KHTN9_LESSON_SPECS).length === 50);
check('8 bài mới pending-teacher-review + neo CHƯA KIỂM CHỨNG',
  NEW_IDS.every((lid) => {
    const e = KHTN9_LESSON_INDEX.find((x) => x.lessonId === lid)!;
    return e.status === 'pending-teacher-review' && e.anchorNoteVi.includes('CHƯA KIỂM CHỨNG');
  }));
const assets = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
const layoutBad: string[] = [];
for (const lid of NEW_IDS) {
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
check('Bố trí sẵn 8 bài Sinh mô hình trong biên bàn, không chồng, asset thật',
  layoutBad.length === 0, layoutBad.join('; '));

const wfOf: Record<string, string> = {
  'khtn9-bai36-khai-quat-di-truyen': 'WF-44',
  'khtn9-bai42-nhiem-sac-the': 'WF-45',
  'khtn9-bai43-nguyen-phan-giam-phan': 'WF-46',
  'khtn9-bai46-dot-bien-nst': 'WF-47',
  'khtn9-bai47-di-truyen-voi-con-nguoi': 'WF-48',
  'khtn9-bai48-cong-nghe-di-truyen': 'WF-49',
  'khtn9-bai49-tien-hoa-chon-loc': 'WF-50',
  'khtn9-bai50-co-che-tien-hoa': 'WF-51',
};
for (const lid of NEW_IDS) {
  const guard = EXPERIMENT_WORKFLOWS[wfOf[lid]].steps[0].validationGuard;
  const noKit = guard([]);
  const mic = ['khtn9-bai42-nhiem-sac-the','khtn9-bai43-nguyen-phan-giam-phan','khtn9-bai46-dot-bien-nst'].includes(lid)
    ? [inst('OL3D-EQP-MIC-0001')] : [];
  const notDone = guard([inst('OL3D-EQP-DNA-0001'), ...mic]);
  const done = guard([inst('OL3D-EQP-DNA-0001', { geneticsPassed: { [lid]: true }, geneticsSeed: 1 }), ...mic]);
  check(`Guard ${wfOf[lid]} thiếu bộ/chưa làm chặn, đạt qua`,
    !noKit.isPassed && !notDone.isPassed && done.isPassed);
}

const vi = readFileSync('src/i18n/vi.ts', 'utf8');
const en = readFileSync('src/i18n/en.ts', 'utf8');
check('i18n guard wf44..51 đủ vi/en',
  [44, 45, 46, 47, 48, 49, 50, 51].every((n) => vi.includes(`wf${n}:`) && en.includes(`wf${n}:`)));
const app = readFileSync('src/App.tsx', 'utf8');
check('App nối đủ 8 bài Sinh mô hình vào GeneticsLabModal nạp lười',
  NEW_IDS.every((lid) => app.includes(lid))
  && app.includes("import('./components/modals/GeneticsLabModal')"));
// Nợ footer: công thức theo workflow, Bài 13 P=U·I, Bài 14 cảm ứng; khối lượng riêng chỉ khi chưa chọn bài.
const footer = readFileSync('src/components/student/StudentBottomPanelsRow.tsx', 'utf8');
const viTable = readFileSync('src/i18n/vi.ts', 'utf8');
check('Footer Bài 13 (WF-18) P=U·I, Bài 14 (WF-19) từ thông biến thiên (qua key i18n)',
  footer.includes("shortKey: 'bot.lessonShort.wf18'") && viTable.includes('P = U')
  && footer.includes("shortKey: 'bot.lessonShort.wf19'") && viTable.includes('Từ thông'));
check('Footer rho=m/V chỉ khi không chọn bài KHTN (không vỡ bài khối lượng riêng)',
  footer.includes('const isDensity = !lessonFooter')
  && footer.includes('\\rho = \\frac{m}{V}'));
check('App truyền lessonWorkflowId từ bài đang chọn xuống footer',
  app.includes('setActiveLessonWorkflowId(spec.workflowRef)')
  && app.includes('lessonWorkflowId={activeLessonWorkflowId}'));
// Nợ xAPI pill chồng footer: pill/panel nâng trên footer.
const xapi = readFileSync('src/packaging/XapiPanel.tsx', 'utf8');
check('xAPI pill/panel không chồng footer (bottom-[164px], hết bottom-3)',
  xapi.includes('bottom-[164px]') && !xapi.includes('fixed bottom-3'));

console.log(`\nĐợt 7 Sinh mô hình: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
