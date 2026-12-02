/**
 * Vòng 16 §5 — Kiểm định i18n còn sót (distance labels, toFixed reasonVi,
 * tên tiêu bản kính hiển vi).
 *
 * Chạy: npx tsx scripts/verify-vong16-i18n-leftover.ts
 *
 * (1) getDistancePointLabels theo lang + useEffect trong LabViewport3D.
 * (2) formatViNumberTrimmed khớp translate() (parity vi) + không còn
 *     toFixed(1) ở site hiển thị ngoài LaTeX + param số thô.
 * (3) 8 tiêu bản có nameEn, modal render theo lang, annotation giữ nameVi.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureViTableLoaded, ensureEnTableLoaded, translate } from '../src/i18n/LanguageContext';
import { getDistancePointLabels } from '../src/three-runtime/distanceLabels';
import { formatViNumberTrimmed } from '../src/core-physics/measurementDisplay';
import {
  MICROSCOPE_SPECIMENS,
  specimenDisplayName,
} from '../src/data/microscopeSpecimenCatalog';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { SceneInstance } from '../src/domain/types';

await ensureViTableLoaded();
await ensureEnTableLoaded();

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

let passCount = 0;
let failCount = 0;
function assert(cond: boolean, label: string, extra?: string): void {
  if (cond) {
    passCount++;
    console.log(`  ✓ ${label}`);
  } else {
    failCount++;
    console.log(`  ✗ FAIL: ${label}${extra ? ` — ${extra}` : ''}`);
  }
}

// ------------------------------------------------------- (1) distance labels
console.log('--- (1) Nhãn 2 điểm đo theo ngôn ngữ ---');
const viLabels = getDistancePointLabels('vi', 0.82);
assert(viLabels.pointA === 'Gốc O (0, 0, 0)', 'vi: điểm A = "Gốc O (0, 0, 0)"', viLabels.pointA);
assert(viLabels.pointB === 'Tâm mặt bàn (0, 0,82, 0)', 'vi: điểm B dùng dấu phẩy "0,82"', viLabels.pointB);
const enLabels = getDistancePointLabels('en', 0.82);
assert(enLabels.pointA === 'Origin O (0, 0, 0)', 'en: điểm A = "Origin O (0, 0, 0)"', enLabels.pointA);
assert(enLabels.pointB === 'Bench centre (0, 0.82, 0)', 'en: điểm B dùng dấu chấm "0.82"', enLabels.pointB);
assert(
  viLabels.pointA !== enLabels.pointA && viLabels.pointB !== enLabels.pointB,
  'nhãn vi/en khác nhau (không còn stale 1 ngôn ngữ)',
);

const vpSrc = read('src/three-runtime/LabViewport3D.tsx');
assert(vpSrc.includes("import { getDistancePointLabels } from './distanceLabels'"), 'LabViewport3D import helper getDistancePointLabels');
assert(
  vpSrc.includes('getDistancePointLabels(lang, BENCH_SURFACE_Y).pointA') &&
    vpSrc.includes('getDistancePointLabels(lang, BENCH_SURFACE_Y).pointB'),
  'useState khởi tạo nhãn qua helper (không t() trực tiếp)',
);
assert(
  vpSrc.includes('}, [lang]);') &&
    vpSrc.includes('setDistancePointA((prev) => ({ ...prev, label: labels.pointA }))') &&
    vpSrc.includes('setDistancePointB((prev) => ({ ...prev, label: labels.pointB }))'),
  'useEffect theo lang tính lại nhãn, giữ nguyên worldM',
);

// ------------------------------------------------- (2) formatViNumberTrimmed
console.log('\n--- (2) Số trong reasonVi: dấu phẩy vi + khớp translate() ---');
assert(formatViNumberTrimmed(5, 1) === '5', 'số nguyên 5 → "5" (không ép ",0")', formatViNumberTrimmed(5, 1));
assert(formatViNumberTrimmed(5.5, 1) === '5,5', '5,5 → "5,5" (dấu phẩy vi)', formatViNumberTrimmed(5.5, 1));
assert(formatViNumberTrimmed(24.5, 1) === '24,5', '24,5 → "24,5"');
assert(formatViNumberTrimmed(1.5, 2) === '1,5', 'n = 1,5 (2 chữ số) → "1,5" khớp translate()');
assert(formatViNumberTrimmed(0.98, 2) === '0,98', '0,98 → "0,98"');
assert(formatViNumberTrimmed(88, 1) === '88', '88 → "88"');
assert(formatViNumberTrimmed(5.5, 1, 'en') === '5.5', 'en: 5,5 → "5.5" (dấu chấm)');

// Parity vi trực tiếp trên guard đã đổi (fixture số nguyên — chỗ mẫu
// toFixed().replace sẽ vỡ).
function inst(assetId: string, state: Record<string, unknown>): SceneInstance {
  return {
    instanceId: `test-${assetId}`,
    assetId,
    archetype: 'test',
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: state as SceneInstance['instanceState'],
  } as SceneInstance;
}
function parity(wf: string, step: number, instances: SceneInstance[], label: string): void {
  const stepDef = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!;
  const r = stepDef.validationGuard(instances);
  const rendered = translate('vi', r.reasonKey!, r.reasonParams);
  assert(rendered === r.reasonVi, `parity vi ${label} (${r.reasonKey})`, `render=${JSON.stringify(rendered)} vs reasonVi=${JSON.stringify(r.reasonVi)}`);
}
parity('WF-08', 2, [inst('OL3D-EQP-LEV-0001', { incidentAngleDeg: 5 })], 'θ=5° nguyên');
parity('WF-08', 3, [inst('OL3D-EQP-LEV-0001', { incidentAngleDeg: 0, leftMassG: 100, leftHoleIndex: 4, rightMassG: 50, rightHoleIndex: 8 })], 'θ=0° nguyên, cân bằng');
parity('WF-11', 3, [inst('OL3D-EQP-BEA-0001', { isLit: true }), inst('OL3D-EQP-THM-0001', { temperatureC: 100 }), inst('OL3D-EQP-STW-0001', { recordedTimeS: 20 })], 't=20 s nguyên');
parity('WF-10', 2, [inst('OL3D-EQP-CYL-0001', { liquidLevelMl: 88 })], 'v=88 ml nguyên');
parity('WF-07', 3, [inst('OL3D-EQP-LSR-0001', { isPoweredOn: true }), inst('OL3D-EQP-SLB-0001', { incidentAngleDeg: 45, readRefractedAngleDeg: 28.1 })], 'r=28,1° n=1,5');

// Param số thô (không còn chuỗi toFixed) ở site đã đổi.
{
  const s2b = EXPERIMENT_WORKFLOWS['WF-08'].steps.find((s) => s.stepIndex === 2)!
    .validationGuard([inst('OL3D-EQP-LEV-0001', { incidentAngleDeg: 5 })]);
  assert(typeof s2b.reasonParams?.p0 === 'number', 'WF-08 s2b: param p0 là số thô', String(s2b.reasonParams?.p0));
  assert(!s2b.reasonVi.includes('5.0'), 'WF-08 s2b reasonVi không còn "5.0" (dấu chấm)', s2b.reasonVi);
}

// Không còn toFixed(1) ở site hiển thị ngoài LaTeX. Quy tắc theo dòng:
// - Định nghĩa protractorU95: cho qua.
// - Trong reasonVi: toFixed(1) phải nằm trong đoạn LaTeX $...$ (ký tự $
//   phân cách là $ KHÔNG theo sau bởi { — loại nội suy ${...}).
// - Trong reasonParams: toFixed(1) chỉ được khi reasonVi của cùng dòng có
//   toFixed(1) trong LaTeX (param chuỗi khớp công thức — giữ dấu chấm).
//   Site hiển thị đã đổi dùng param số thô nên dòng đó không còn toFixed(1).
{
  const wfSrc = read('src/experiments/ExperimentWorkflows.ts');
  const bad: string[] = [];
  const isInsideLatex = (line: string, pos: number): boolean => {
    let inside = false;
    for (let i = 0; i < pos; i++) {
      if (line[i] === '$' && line[i + 1] !== '{') inside = !inside;
    }
    return inside;
  };
  for (const line of wfSrc.split('\n')) {
    if (!line.includes('toFixed(1)')) continue;
    if (line.includes('viText: value.toFixed(1)')) continue; // định nghĩa protractorU95
    const keyIdx = line.indexOf('reasonKey:');
    const reasonViPart = keyIdx >= 0 ? line.slice(0, keyIdx) : line;
    const paramsPart = keyIdx >= 0 ? line.slice(keyIdx) : '';
    const latexHasToFixed = [...reasonViPart.matchAll(/toFixed\(1\)/g)].some((m) =>
      isInsideLatex(reasonViPart, m.index ?? 0),
    );
    const reasonBad = [...reasonViPart.matchAll(/toFixed\(1\)/g)].some(
      (m) => !isInsideLatex(reasonViPart, m.index ?? 0),
    );
    const paramsBad = paramsPart.includes('toFixed(1)') && !latexHasToFixed;
    if (reasonBad || paramsBad) bad.push(line.trim().slice(0, 100));
  }
  assert(bad.length === 0, 'không còn toFixed(1) ngoài LaTeX trong ExperimentWorkflows.ts', bad.join(' | '));
}

// -------------------------------------------------------- (3) tên tiêu bản
console.log('\n--- (3) Tên tiêu bản kính hiển vi theo lang ---');
assert(MICROSCOPE_SPECIMENS.length === 8, 'catalog có 8 tiêu bản (thiết kế ghi 9 — hiệu chỉnh)', String(MICROSCOPE_SPECIMENS.length));
for (const spc of MICROSCOPE_SPECIMENS) {
  assert(
    typeof spc.nameEn === 'string' && spc.nameEn.length > 0,
    `nameEn có cho ${spc.id} ("${spc.nameEn}")`,
  );
  assert(specimenDisplayName(spc, 'vi') === spc.nameVi, `vi: ${spc.id} → nameVi`);
  assert(specimenDisplayName(spc, 'en') === spc.nameEn, `en: ${spc.id} → nameEn`);
}
assert(
  specimenDisplayName(MICROSCOPE_SPECIMENS[0], 'en') === 'Paramecium',
  'Trùng giày → Paramecium',
);
assert(
  specimenDisplayName(MICROSCOPE_SPECIMENS[6], 'en') === 'Spirogyra',
  'Tảo xoắn → Spirogyra',
);
const modalSrc = read('src/components/microscope/MicroscopeSimulationModal.tsx');
assert(modalSrc.includes('specimenDisplayName'), 'modal dùng specimenDisplayName');
assert(modalSrc.includes('const { lang } = useLanguage();'), 'modal đọc lang qua useLanguage()');
assert(!modalSrc.includes('currentSpecimen.nameVi'), 'modal không còn currentSpecimen.nameVi (đã qua helper)');
assert(!modalSrc.includes('spc.nameVi'), 'modal không còn spc.nameVi (đã qua helper)');
assert(!modalSrc.includes('hoveredSpecimen.spc.nameVi'), 'modal không còn hoveredSpecimen.spc.nameVi');
assert(modalSrc.includes('activeAnnotation.nameVi'), 'annotation nameVi GIỮ NGUYÊN (Vòng 17)');

// ------------------------------------------------------------------- Summary
console.log('\n================================================================');
console.log(`🏁 VERIFICATION COMPLETE: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
