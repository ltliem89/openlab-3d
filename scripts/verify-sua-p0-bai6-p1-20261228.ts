/**
 * Sửa P0-1 + P1 dễ (28/12/2026, làn A) — CLB duyệt khóa Bài 6.
 * P0-1: Bài 6 needs-equipment/draft, không workflow/spec; gỡ preset
 * 41,8°/60° + toast/badge TIR chiều không khí → thủy tinh; Bài 5 giữ
 * nguyên (WF-07, preset 0/20/40°, sin r = sin i / 1,5).
 * P1: LSR ≤1 mW Class 2 nhất quán; MIC FOV = 18000/vật kính µm
 * (giả định FN 18 mm); DNA G≡C mọi nơi; CARD-GEN-SEQ ghi chiều
 * mạch khuôn 3′→5′, mạch mới/mRNA 5′→3′.
 * Số ẢO (fixture), kiểm mắt/tay thật/máy yếu Chưa đo, neo KNTT
 * CHƯA KIỂM CHỨNG. Không tuyên bố đạt cổng thiết bị.
 * Chạy: npx tsx scripts/verify-sua-p0-bai6-p1-20261228.ts
 */
import { readFileSync } from 'node:fs';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS, loadLessonSpec } from '../src/lessons/lessonSpecsKhtn9';
import { DEVICE_CONTROL_PROFILES } from '../src/device-control/DeviceControlProfilesData';
import { buildGeneticsTask, complementStrand, transcribe } from '../src/domain/geneticsCore';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const src = (p: string) => readFileSync(p, 'utf8');
const byNo = new Map(KHTN9_LESSON_INDEX.map((l) => [l.lessonNo, l]));

// --- P0-1: khóa Bài 6, Bài 5 giữ nguyên ---
const b6 = byNo.get(6)!;
check('Bài 6 needs-equipment + draft + không workflowRef',
  b6.readiness === 'needs-equipment' && b6.status === 'draft' && !b6.workflowRef);
check('Bài 6 noteVi ghi rõ lý do khóa + điều kiện mở lại',
  Boolean(b6.noteVi?.includes('thủy tinh → không khí'))
  && Boolean(b6.noteVi?.includes('guard Bài 6 riêng')));
check('Bài 6 không spec, loadLessonSpec null',
  !KHTN9_LESSON_SPECS[b6.lessonId] && (await loadLessonSpec(b6.lessonId)) === null);
const b5 = byNo.get(5)!;
check('Bài 5 giữ nguyên ready-now WF-07 + spec bố trí sẵn SLB/LSR',
  b5.readiness === 'ready-now' && b5.workflowRef === 'WF-07'
  && KHTN9_LESSON_SPECS[b5.lessonId]?.workflowRef === 'WF-07'
  && KHTN9_LESSON_SPECS[b5.lessonId].benchLayout.length === 2);

const app = src('src/App.tsx');
const vp = src('src/three-runtime/LabViewport3D.tsx');
const htmlReg = src('src/three-runtime/HtmlEquipmentModuleRegistry.ts');
const vi = src('src/i18n/vi.ts');
const en = src('src/i18n/en.ts');
check('gỡ preset refraction-angle-42/60 khỏi App + HUD',
  !app.includes('refraction-angle-42') && !app.includes('refraction-angle-60')
  && !vp.includes('refraction-angle-42') && !vp.includes('refraction-angle-60'));
check('giữ preset Bài 5 0/20/40°',
  ['refraction-angle-0', 'refraction-angle-20', 'refraction-angle-40']
    .every((a) => app.includes(a) && vp.includes(a)));
check('toast App không còn tuyên bố PHẢN XẠ TOÀN PHẦN, giữ sin r = sin i / 1,5',
  !app.includes('PHẢN XẠ TOÀN PHẦN') && app.includes('sin r = sin i / 1,5'));
check('badge SLB luôn Khúc xạ, không còn slabTir/laserCrit/laserTIR',
  !vp.includes('slabTir') && vp.includes('slabRefract')
  && !vi.includes('slabTir') && !en.includes('slabTir')
  && !vi.includes('laserTIR') && !en.includes('laserTIR'));
check('preset HTML module không còn 41.8/60 PXTP',
  !htmlReg.includes('PXTP') && htmlReg.includes("label: '40° (Khúc xạ)'"));
check('tooltip i=20/40 đúng r chiều vào (13,2°/25,4°)',
  vi.includes('r ≈ 13,2°') && vi.includes('r ≈ 25,4°')
  && en.includes('r ≈ 13.2°') && en.includes('r ≈ 25.4°'));
const rOf = (i: number) => (Math.asin(Math.sin((i * Math.PI) / 180) / 1.5) * 180) / Math.PI;
check('Snell chiều vào: r(20°)=13,2°, r(40°)=25,4°, r(60°)=35,3° vẫn tồn tại',
  Math.abs(rOf(20) - 13.2) < 0.05 && Math.abs(rOf(40) - 25.4) < 0.05
  && Math.abs(rOf(60) - 35.3) < 0.05);

// --- P1 LSR ---
const lsr = DEVICE_CONTROL_PROFILES['OL3D-EQP-LSR-0001'];
const lsrText = JSON.stringify(lsr, (k, v) => (k === 'evaluateOutputs' ? undefined : v));
check('LSR ≤1 mW Class 2 nhất quán, không còn <5 mW',
  lsr.technicalStandardVi.includes('≤ 1 mW (Class 2)')
  && !lsrText.includes('5 mW') && !lsrText.includes('5\\\\,\\\\text{mW}')
  && lsrText.includes('Class 2'));

// --- P1 MIC FOV ---
const mic = DEVICE_CONTROL_PROFILES['OL3D-EQP-MIC-0001'];
const fov = (obj: number, eye: number) =>
  mic.evaluateOutputs({ objectiveMag: obj, eyepieceMag: eye }).fieldOfViewUm;
check('MIC FOV = 18000/vật kính: 4x→4500, 10x→1800, 40x→450, 100x→180 µm',
  fov(4, 10) === 4500 && fov(10, 10) === 1800 && fov(40, 10) === 450 && fov(100, 10) === 180);
check('MIC FOV không đổi khi đổi thị kính (vật 40x, thị 10x/15x đều 450 µm)',
  fov(40, 10) === 450 && fov(40, 15) === 450
  && mic.evaluateOutputs({ objectiveMag: 40, eyepieceMag: 15 }).totalMagnificationX === 600);

// --- P1 DNA G≡C ---
const dna = DEVICE_CONTROL_PROFILES['OL3D-EQP-DNA-0001'];
const dnaText = JSON.stringify(dna, (k, v) => (k === 'evaluateOutputs' ? undefined : v));
check('DNA profile G≡C, không còn G≡X/T+X',
  dnaText.includes('G \\\\equiv C') && !dnaText.includes('\\\\equiv X')
  && !dnaText.includes('T + X')
  && String(dna.evaluateOutputs({}).pairingRulesVi).includes('G ≡ C'));

// --- P1 CARD-GEN-SEQ chiều mạch ---
for (const seed of [1, 7, 42]) {
  const t38 = buildGeneticsTask('khtn9-bai38-nucleic-acid-gene', seed);
  const t39 = buildGeneticsTask('khtn9-bai39-tai-ban-dna-phien-ma', seed);
  check(`SEQ seed ${seed}: prompt/explain Bài 38+39 ghi 3′→5′ và 5′→3′`,
    t38.promptVi.includes('3′→5′') && t38.promptVi.includes('5′→3′')
    && t38.explainVi.includes('5′→3′')
    && t39.promptVi.includes('3′→5′') && t39.promptVi.includes('5′→3′')
    && t39.explainVi.includes('5′→3′'));
}
check('lõi cặp base giữ nguyên: complement ATGC→TACG, transcribe ATGC→UACG',
  complementStrand('ATGC') === 'TACG' && transcribe('ATGC') === 'UACG');

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
