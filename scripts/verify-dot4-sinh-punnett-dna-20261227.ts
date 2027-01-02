/**
 * Đợt 4 KHTN 9 (27/12/2026): Sinh lõi Punnett + chuỗi DNA
 * Bài 37/44/45/38/39/40/41 (WF-24..30). Số tay tính độc lập dưới đây,
 * mẫu ẩn seed, guard thật. Số ẢO (fixture), tay thật/máy yếu thật
 * Chưa đo. Chạy: npx tsx scripts/verify-dot4-sinh-punnett-dna-20261227.ts
 */
import { readFileSync } from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { clampToBench } from '../src/three-runtime/benchMath';
import {
  punnett, sexCross, linkageVsIndependent, complementStrand, transcribe,
  codingToMrna, translate, applyMutation, buildGeneticsTask,
  evaluateGeneticsTask, GENETICS_LESSON_IDS,
} from '../src/domain/geneticsCore';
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

// --- Số tay tính Punnett ---
// Aa×Aa: AA, Aa, Aa, aa → kiểu gen 1:2:1, kiểu hình trội:lặn 3:1.
const m1 = punnett('Aa', 'Aa');
check('Mendel Aa x Aa 1AA:2Aa:1aa, trội:lặn 3:1',
  m1.genotypeCounts.AA === 1 && m1.genotypeCounts.Aa === 2 && m1.genotypeCounts.aa === 1
  && m1.dominantPhenotype === 3 && m1.recessivePhenotype === 1);
// Lai phân tích Aa×aa: 2 Aa : 2 aa → 1:1.
const m2 = punnett('Aa', 'aa');
check('Mendel Aa x aa 2Aa:2aa', m2.genotypeCounts.Aa === 2 && m2.genotypeCounts.aa === 2
  && m2.dominantPhenotype === 2 && m2.recessivePhenotype === 2);
// XX×XY: XX, XY, XX, XY → 2:2.
const sx = sexCross();
check('Giới tính XX x XY = 2XX:2XY', sx.genotypeCounts.XX === 2 && sx.genotypeCounts.XY === 2);
// Liên kết AB/ab lai phân tích: con AaBb, aabb (2 loại);
// phân li độc lập: AaBb, Aabb, aaBb, aabb (4 loại).
const lk = linkageVsIndependent();
check('Liên kết 2 giao tử AB/ab, con AaBb+aabb',
  lk.linkedGametes.join() === 'AB,ab'
  && Object.keys(lk.linkedOffspring).sort().join() === 'AaBb,aabb');
check('Phân li độc lập 4 giao tử, 4 loại con',
  lk.independentGametes.length === 4 && Object.keys(lk.independentOffspring).length === 4);

// --- Số tay tính chuỗi DNA ---
// Bổ sung: A→T, T→A, G→C, C→G nên ATGC → TACG.
check('Bổ sung ATGC -> TACG', complementStrand('ATGC') === 'TACG');
// Phiên mã mạch khuôn TAC AAA → mRNA AUG UUU → Met-Phe.
check('Phiên mã TACAAA -> AUGUUU', transcribe('TACAAA') === 'AUGUUU');
check('Dịch mã AUGUUUUAA -> Met-Phe-Kết thúc',
  translate('AUGUUUUAA').join('-') === 'Met-Phe-Kết thúc');
check('Mạch mã hóa ATGTTTTAA -> mRNA AUGUUUUAA', codingToMrna('ATGTTTTAA') === 'AUGUUUUAA');
// Đột biến trên ATG TTT TAA (Met-Phe-stop):
// thay vị trí 6 (T→C): TTC vẫn Phe → đồng nghĩa.
check('Đột biến đồng nghĩa TTT->TTC vẫn Phe',
  applyMutation('ATGTTTTAA', 'substitute', 5, 'C').effect === 'silent');
// thay vị trí 4 (T→C): CTT = Leu → sai nghĩa.
check('Đột biến sai nghĩa TTT->CTT Phe->Leu',
  applyMutation('ATGTTTTAA', 'substitute', 3, 'C').effect === 'missense');
// ATG CAA TAA (Met-Gln-stop), thay vị trí 4 C→T: TAA kết thúc sớm → vô nghĩa.
check('Đột biến vô nghĩa CAA->TAA kết thúc sớm',
  applyMutation('ATGCAATAA', 'substitute', 3, 'T').effect === 'nonsense');
// Thêm/mất 1 base → dịch khung.
check('Thêm base dịch khung', applyMutation('ATGTTTTAA', 'insert', 3, 'A').effect === 'frameshift');
check('Mất base dịch khung', applyMutation('ATGTTTTAA', 'delete', 3).effect === 'frameshift');

// --- Mẫu ẩn seed: đủ 7 bài, đáp án lõi qua, sai bị chặn, seed đổi mẫu ---
for (const lid of GENETICS_LESSON_IDS) {
  const t = buildGeneticsTask(lid, 12345);
  const okEval = evaluateGeneticsTask(t, [...t.expected]);
  const wrong = evaluateGeneticsTask(t, t.expected.map(() => '__sai__'));
  const trayHas = t.expected.every((e) => t.tray.includes(e));
  check(`Mẫu ẩn ${lid.slice(6, 12)} đúng qua/sai chặn/khay đủ thẻ`,
    okEval.passed && !wrong.passed && trayHas, `seed12345 ${t.expected.length} ô`);
}
const seedsDiffer = [1, 2, 3, 4, 5].some((sd) =>
  buildGeneticsTask('khtn9-bai38-nucleic-acid-gene', sd).promptVi
  !== buildGeneticsTask('khtn9-bai38-nucleic-acid-gene', 999).promptVi);
check('Seed khác cho mẫu khác (chống chép)', seedsDiffer);
check('Cùng seed cho cùng mẫu',
  buildGeneticsTask('khtn9-bai40-dich-ma', 777).expected.join()
  === buildGeneticsTask('khtn9-bai40-dich-ma', 777).expected.join());

// --- Chỉ mục/spec/guard/bố trí sẵn ---
const unlocked = KHTN9_LESSON_INDEX.filter((e) => e.workflowRef);
check('Chỉ mục 50 bài có workflow (mở 15/17/51, khóa Bài 6 P0-1)', unlocked.length === 50, `${unlocked.length}`);
check('Spec đủ 50 bài', Object.keys(KHTN9_LESSON_SPECS).length === 50);
const assets = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
const layoutBad: string[] = [];
for (const lid of GENETICS_LESSON_IDS) {
  const spec = KHTN9_LESSON_SPECS[lid];
  if (!spec) { layoutBad.push(`${lid} thiếu spec`); continue; }
  for (const item of spec.benchLayout) {
    const asset = assets.get(item.assetId);
    if (!asset) { layoutBad.push(`${lid} asset lạ ${item.assetId}`); continue; }
    const bb = asset.geometry.boundingBoxM;
    const [cx, cz] = clampToBench({ positionM: [item.positionM[0], 0, item.positionM[1]], bboxM: bb });
    if (Math.abs(cx - item.positionM[0]) > 0.001 || Math.abs(cz - item.positionM[1]) > 0.001) {
      layoutBad.push(`${lid} ${item.assetId} ngoài biên bàn`);
    }
  }
}
check('Bố trí sẵn 7 bài Sinh trong biên bàn, asset thật', layoutBad.length === 0, layoutBad.join('; '));

const wfOf: Record<string, string> = {
  'khtn9-bai37-quy-luat-mendel': 'WF-24', 'khtn9-bai44-nst-gioi-tinh': 'WF-25',
  'khtn9-bai45-di-truyen-lien-ket': 'WF-26', 'khtn9-bai38-nucleic-acid-gene': 'WF-27',
  'khtn9-bai39-tai-ban-dna-phien-ma': 'WF-28', 'khtn9-bai40-dich-ma': 'WF-29',
  'khtn9-bai41-dot-bien-gene': 'WF-30',
  'khtn9-bai36-khai-quat-di-truyen': 'WF-44', 'khtn9-bai42-nhiem-sac-the': 'WF-45',
  'khtn9-bai43-nguyen-phan-giam-phan': 'WF-46', 'khtn9-bai46-dot-bien-nst': 'WF-47',
  'khtn9-bai47-di-truyen-voi-con-nguoi': 'WF-48', 'khtn9-bai48-cong-nghe-di-truyen': 'WF-49',
  'khtn9-bai49-tien-hoa-chon-loc': 'WF-50', 'khtn9-bai50-co-che-tien-hoa': 'WF-51',
};
for (const lid of GENETICS_LESSON_IDS) {
  const guard = EXPERIMENT_WORKFLOWS[wfOf[lid]].steps[0].validationGuard;
  const noKit = guard([]);
  const mic = ['khtn9-bai42-nhiem-sac-the','khtn9-bai43-nguyen-phan-giam-phan','khtn9-bai46-dot-bien-nst'].includes(lid)
    ? [inst('OL3D-EQP-MIC-0001')] : [];
  const notDone = guard([inst('OL3D-EQP-DNA-0001'), ...mic]);
  const done = guard([inst('OL3D-EQP-DNA-0001', { geneticsPassed: { [lid]: true }, geneticsSeed: 1 }), ...mic]);
  check(`Guard ${wfOf[lid]} thiếu bộ/chưa làm chặn, đạt qua`,
    !noKit.isPassed && !notDone.isPassed && done.isPassed);
}

// --- i18n + nạp lười + nhãn chưa kiểm chứng ---
const vi = readFileSync('src/i18n/vi.ts', 'utf8');
const en = readFileSync('src/i18n/en.ts', 'utf8');
check('i18n guard wf24..30 đủ vi/en',
  [24, 25, 26, 27, 28, 29, 30].every((n) => vi.includes(`wf${n}:`) && en.includes(`wf${n}:`)));
const app = readFileSync('src/App.tsx', 'utf8');
check('GeneticsLabModal nạp lười trong App',
  app.includes("import('./components/modals/GeneticsLabModal')")
  && !app.includes("from './components/modals/GeneticsLabModal'"));
const modal = readFileSync('src/components/modals/GeneticsLabModal.tsx', 'utf8');
check('Modal kéo thả + bấm chọn dự phòng + nhãn CHƯA KIỂM CHỨNG',
  modal.includes('draggable') && modal.includes('onDrop')
  && modal.includes('CHƯA KIỂM CHỨNG'));
check('7 bài giữ pending-teacher-review + neo chưa kiểm chứng',
  GENETICS_LESSON_IDS.every((lid) => {
    const e = KHTN9_LESSON_INDEX.find((x) => x.lessonId === lid)!;
    return e.status === 'pending-teacher-review' && e.anchorNoteVi.includes('CHƯA KIỂM CHỨNG');
  }));

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
