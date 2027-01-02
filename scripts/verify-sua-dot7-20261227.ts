/**
 * Vòng sửa đợt 7 (27/12/2026) theo KIEM-DINH-DOT7 + nợ B:
 * chuyển đoạn hai NST, footer không placeholder, guard kính hiển vi
 * 42/43/46, DNA B-DNA 36°/bậc + 2/3 liên kết H + 5'/3', kính thống
 * nhất 4 vật kính/mặc định 4x/độ nét thật, alleleFrequency biên,
 * parseCHO chặn muối/oxide. ẢO, tay/máy yếu Chưa đo.
 * Chạy: npx tsx scripts/verify-sua-dot7-20261227.ts
 */
import { readFileSync } from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { chromosomalMutation, alleleFrequency } from '../src/domain/geneticsCore';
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
const throws = (fn: () => unknown) => { try { fn(); return false; } catch { return true; } };

// Tay tính chuyển đoạn: ABCDEF + GHIK -> ABCIK + GHDEF.
check('Chuyển đoạn hai NST không tương đồng ABCDEF+GHIK → ABCIK + GHDEF',
  chromosomalMutation('ABCDEF', 'Chuyển đoạn') === 'ABCIK + GHDEF');
check('Mất/lặp/đảo giữ nguyên ABEF/ABCDCDEF/ABEDCF',
  chromosomalMutation('ABCDEF', 'Mất đoạn') === 'ABEF'
  && chromosomalMutation('ABCDEF', 'Lặp đoạn') === 'ABCDCDEF'
  && chromosomalMutation('ABCDEF', 'Đảo đoạn') === 'ABEDCF');
// Nợ B: alleleFrequency biên.
check('alleleFrequency(0,0,0) chặn, âm chặn, 36/48/16 p=0,60',
  throws(() => alleleFrequency(0, 0, 0)) && throws(() => alleleFrequency(-1, 2, 2))
  && Math.abs(alleleFrequency(36, 48, 16).p - 0.6) < 1e-9);
// Nợ B: parseCHO chặn muối/oxide, giữ C/H/O đúng.
check('parseCHO chặn CaCO3/CuSO4/Na2CO3, giữ C2H5OH M=46',
  throws(() => parseCHO('CaCO₃')) && throws(() => parseCHO('CuSO₄'))
  && throws(() => molarMassCHO('Na₂CO₃')) && molarMassCHO('C2H5OH') === 46
  && molarMassCHO('CH3COOH') === 60 && throws(() => parseCHO('NaCl')));

// Guard kính hiển vi Bài 42/43/46: thiếu kính chặn dù đã đạt thẻ.
for (const [lid, wf] of [
  ['khtn9-bai42-nhiem-sac-the', 'WF-45'],
  ['khtn9-bai43-nguyen-phan-giam-phan', 'WF-46'],
  ['khtn9-bai46-dot-bien-nst', 'WF-47'],
] as const) {
  const guard = EXPERIMENT_WORKFLOWS[wf].steps[0].validationGuard;
  const passedNoMic = guard([inst('OL3D-EQP-DNA-0001', { geneticsPassed: { [lid]: true } })]);
  const passedMic = guard([
    inst('OL3D-EQP-DNA-0001', { geneticsPassed: { [lid]: true } }),
    inst('OL3D-EQP-MIC-0001'),
  ]);
  check(`Guard ${wf} thiếu kính chặn, đủ kính+đạt qua`,
    !passedNoMic.isPassed && passedMic.isPassed);
}

// Footer: đủ WF bài học, không placeholder mã WF/Lesson formula.
const footer = readFileSync('src/components/student/StudentBottomPanelsRow.tsx', 'utf8');
check('Footer không placeholder Lesson formula/mã WF, đủ WF-24..58',
  !footer.includes('Lesson formula') && !footer.includes('short: wf')
  && [24, 31, 38, 44, 45, 51, 52, 58].every((n) => footer.includes(`'WF-${n}'`)));

// DNA B-DNA: 36°/bậc, tỉ lệ 1,7, 2/3 H, 5'/3', chuỗi không luân phiên.
const models = readFileSync('src/three-runtime/ProceduralLabModels.ts', 'utf8');
check('DNA 36°/bậc (PI/5), nâng 0,01088 tỉ lệ 1,7, nhãn 5/3 prime, 2H/3H',
  models.includes('Math.PI / 5') && models.includes('0.01088')
  && models.includes('backbone-5prime') && models.includes('complement-3prime')
  && models.includes('hBonds') && models.includes('ATGCGTACGTTAGCCATGGCA'));

// Kính: 4 vật kính thống nhất, mặc định 4x, độ nét theo vị trí thật.
const catalog = readFileSync('src/data/catalogAssets.ts', 'utf8');
const profile = readFileSync('src/device-control/DeviceControlProfilesData.ts', 'utf8');
const app = readFileSync('src/App.tsx', 'utf8');
check('Kính 4 vật kính 4/10/40/100 catalog+hồ sơ, dải 40–1000',
  catalog.includes('(4x, 10x, 40x, 100x)') && profile.includes('(4x, 10x, 40x, 100x)')
  && catalog.includes('rangeMin: { value: 40'));
check('Kính mặc định 4x hồ sơ/App, hết mặc định 40',
  profile.includes('objectiveMag: 4,') && app.includes('magnification: 4,')
  && !app.includes('magnification: 40,'));
check('Độ nét suy từ coarse+fine + ánh sáng, FOV ghi giả định',
  profile.includes('focusPos') && profile.includes('Mất nét')
  && profile.includes('giả định trường thị kính 18 mm')
  && !profile.includes('Đang lấy nét tối ưu'));

console.log(`\nVòng sửa đợt 7: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
