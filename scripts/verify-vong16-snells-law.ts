/**
 * OPENLAB 3D — Vòng 16 §2: kiểm định U(n) thật cho WF-07 (Snell).
 *
 * Chạy:  npx tsx scripts/verify-vong16-snells-law.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Phạm vi:
 * - (c.0) Tia khúc xạ 3D: công thức Snell đúng chiều sin r = sin i / 1,5
 *   (không còn * 1,5); nhánh ẩn tia khi sinR >= 1,0 đã xóa; toast sửa
 *   "sin r = sin i / 1,5"; preset 41,8°/60° + toast TIR đã GỠ 28/12/2026
 *   (P0-1: Bài 6 khóa, chiều vào không có phản xạ toàn phần).
 * - (c.1) Trường readRefractedAngleDeg trong instanceState; ô nhập số
 *   trong DeviceControlInspector (type number, min 0 max 90 step 0.5,
 *   ghi qua onUpdateInstanceState); key slb.readR/slb.readRNote 2 ngôn ngữ.
 * - (c.2) propagateRefractiveIndexUncertainty: i = 45°, r = 28,1° →
 *   n = 1,50 ± 0,16 (k = 2); null khi thiếu/không hữu hạn/sin r ≈ 0.
 *   KHÓA TĨNH: helper nhận rDeg làm tham số, không tự tính
 *   r = asin(sin i / 1,5) bên trong (không có 'asin'); tên
 *   propagateSnellUncertainty không tồn tại trong codebase.
 * - Guard WF-07 s3 tích hợp: chưa nhập r → fail s3e; r lệch > 3° →
 *   fail s3f; r = 28,1° → pass với n ± U(n) (param số thô).
 *
 * KHÔNG thuộc §2: U(n) từ r tính sẵn refractedAngleDeg trong bảng điều
 * khiển (guard không dùng số đó); TIR 3D ở đường RA (Bài 6) không mô
 * phỏng bằng tia này.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { IsoGUMMetrologyEngine } from '../src/core-physics/IsoGUMMetrologyEngine';
import { translate, ensureViTableLoaded, ensureEnTableLoaded } from '../src/i18n/LanguageContext';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import type { SceneInstance } from '../src/domain/types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passCount = 0;
let failCount = 0;
function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${msg}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    failCount++;
  }
}
function near(a: number, b: number, eps: number) {
  return Math.abs(a - b) <= eps;
}

console.log('================================================================');
console.log('🧪 OPENLAB 3D — VÒNG 16 §2: U(n) THẬT CHO WF-07 (SNELL)');
console.log('================================================================\n');

// --- (c.0) Tia khúc xạ 3D ---
console.log('--- (c.0) Công thức Snell đúng chiều trong tia 3D ---');
const modelsSrc = read('src/three-runtime/ProceduralLabModels.ts');
assert(modelsSrc.includes('Math.sin(incRad) / 1.5'), 'tia khúc xạ dùng sinR = sin(i) / 1.5');
assert(!modelsSrc.includes('Math.sin(incRad) * 1.5'), 'không còn công thức đảo ngược sin(i) * 1.5');
// Nhánh ẩn tia: khối tia khúc xạ không còn `refRay.visible = false`.
const rayBlock = modelsSrc.slice(
  modelsSrc.indexOf('Vòng 16 (c.0)'),
  modelsSrc.indexOf('Galvanometer center-zero'),
);
assert(!rayBlock.includes('refRay.visible = false'), 'khối tia khúc xạ không còn nhánh ẩn tia (sinR >= 1.0)');
assert(rayBlock.includes('refRay.visible = true'), 'tia khúc xạ luôn hiện ở đường vào');
assert(rayBlock.includes('fadeOpacity'), 'giữ hiệu ứng fade của tia khúc xạ');
assert(rayBlock.includes('rflRay.visible = true'), 'giữ tia phản xạ');
const appSrc = read('src/App.tsx');
assert(appSrc.includes('sin r = sin i / 1,5'), 'toast sửa thành "sin r = sin i / 1,5"');
assert(!appSrc.includes('sin r = 1,5·sin i'), 'không còn toast sai "sin r = 1,5·sin i"');
assert(!appSrc.includes('khúc xạ ra không khí với sin r'), 'không còn toast "khúc xạ ra không khí" sai chiều');
assert(!appSrc.includes('refraction-angle-42') && !appSrc.includes('refraction-angle-60') && !appSrc.includes('PHẢN XẠ TOÀN PHẦN'), 'đã gỡ preset 41,8°/60° + toast TIR sai chiều (P0-1, Bài 6 khóa)');

// --- (c.1) Ô nhập r đọc trên đĩa ---
console.log('\n--- (c.1) Trường readRefractedAngleDeg + ô nhập ---');
const typesSrc = read('src/domain/types.ts');
assert(typesSrc.includes('readRefractedAngleDeg?: number;'), 'types.ts có trường readRefractedAngleDeg?: number');
const inspSrc = read('src/components/panels/DeviceControlInspector.tsx');
assert(inspSrc.includes("proceduralArchetype === 'semicircular-slab'"), 'inspector có block riêng cho bản bán trụ');
assert(inspSrc.includes('id="slb-read-r"'), 'ô nhập có id slb-read-r');
assert(inspSrc.includes('type="number"'), 'ô nhập là <input type="number">');
assert(inspSrc.includes('min={0}') && inspSrc.includes('max={90}') && inspSrc.includes('step={0.5}'), 'ô nhập min 0 max 90 step 0.5');
assert(inspSrc.includes('readRefractedAngleDeg: undefined'), 'xóa ô nhập → ghi undefined (chưa nhập)');
assert(inspSrc.includes('readRefractedAngleDeg: Math.max(0, Math.min(90, v))'), 'nhập số → kẹp 0–90° rồi ghi qua onUpdateInstanceState');
assert(inspSrc.includes("t('slb.readR')") && inspSrc.includes("t('slb.readRNote')"), 'nhãn + ghi chú dùng key slb.readR / slb.readRNote');
assert(
  translate('vi', 'slb.readR').includes('Góc khúc xạ r đọc được trên đĩa'),
  'vi slb.readR đúng nhãn',
);
assert(
  translate('en', 'slb.readR').includes('Refraction angle r read on the disc'),
  'en slb.readR đúng nhãn',
);
assert(
  translate('vi', 'slb.readRNote').includes('không xem số r trong bảng điều khiển'),
  'vi slb.readRNote nhắc không xem số r tính sẵn',
);
// Số r tính sẵn trong bảng điều khiển KHÔNG bị ẩn.
assert(inspSrc.includes('Danh sách outputs'), 'mục outputs (gồm refractedAngleDeg tính sẵn) vẫn hiển thị');

// --- (c.2) Helper lan truyền U(n) ---
console.log('\n--- (c.2) propagateRefractiveIndexUncertainty ---');
const gumSrc = read('src/core-physics/IsoGUMMetrologyEngine.ts');
assert(!gumSrc.includes('propagateSnellUncertainty'), 'KHÔNG tồn tại helper propagateSnellUncertainty (lệnh cấm Vòng 15 vẫn giữ cho tên này)');
assert(gumSrc.includes('propagateRefractiveIndexUncertainty'), 'có helper mới propagateRefractiveIndexUncertainty');
const helperStart = gumSrc.indexOf('public static propagateRefractiveIndexUncertainty(');
const helperEnd = gumSrc.indexOf('R = U/I — lan truyền GUM');
const helperBody = gumSrc.slice(helperStart, helperEnd);
assert(helperBody.includes('incidentDeg') && helperBody.includes('refractedDeg'), 'helper nhận (iDeg, rDeg) làm tham số');
assert(!helperBody.includes('asin'), 'helper KHÔNG tự tính r = asin(...) bên trong (r là số đọc độc lập)');
assert(!helperBody.includes('/ 1.5'), 'helper không dùng hệ số 1,5 cố định (n tính từ i và r đọc)');
assert(helperBody.includes('PROTRACTOR_360'), 'u(i) = u(r) lấy từ entry PROTRACTOR_360');
assert(gumSrc.includes('KHÔNG TƯƠNG QUAN (r = 0)'), 'comment (ngay trên helper) ghi rõ giả định không tương quan');

const n1 = IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(45, 28.1);
assert(n1 !== null, 'i=45°, r=28,1° → có kết quả');
assert(n1 !== null && near(n1.value, 1.5, 0.01), `n = 1,50 (got ${n1?.value.toFixed(3)})`);
assert(n1 !== null && near(n1.roundedU95, 0.16, 0.01), `U(n) = 0,16 (got ${n1?.roundedU95.toFixed(3)})`);
assert(n1 !== null && n1.coverageFactorK === 2, 'k = 2');
const n2 = IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(45, 30);
assert(n2 !== null && near(n2.value, 1.41, 0.01), `i=45°, r=30° → n ≈ 1,41 (got ${n2?.value.toFixed(3)})`);
const n3 = IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(30, 19.5);
assert(n3 !== null && near(n3.value, 1.5, 0.01), `i=30°, r=19,5° → n ≈ 1,50 (test case TC-SLB-01, got ${n3?.value.toFixed(3)})`);
assert(IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(null, 28.1) === null, 'thiếu i → null');
assert(IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(45, null) === null, 'thiếu r → null');
assert(IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(45, Number.NaN) === null, 'r NaN → null');
assert(IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(45, 0) === null, 'r = 0° (sin r = 0) → null');
assert(IsoGUMMetrologyEngine.propagateRefractiveIndexUncertainty(0, 0) === null, 'i = r = 0 → null');
// i18n template s3d/s3e/s3f.
assert(
  translate('vi', 'guard.wf07.s3d', { p0: 28.1, p1: 1.5, p2: 0.16, p3: 45 }).includes('r = 28,1°'),
  'vi s3d render r = 28,1° (param số thô, locale vi)',
);
assert(
  translate('en', 'guard.wf07.s3d', { p0: 28.1, p1: 1.5, p2: 0.16, p3: 45 }).includes('r = 28.1°'),
  'en s3d render r = 28.1° (param số thô, locale en)',
);
assert(translate('vi', 'guard.wf07.s3e').includes('Chưa nhập góc khúc xạ'), 'vi s3e tồn tại');
assert(translate('en', 'guard.wf07.s3e').includes('has not been entered'), 'en s3e tồn tại');
assert(
  translate('vi', 'guard.wf07.s3f', { p0: 35, p1: 6.9, p2: 28.1 }).includes('lệch 6,9°'),
  'vi s3f render độ lệch',
);

// --- Guard WF-07 s3 tích hợp ---
console.log('\n--- Guard WF-07 s3 tích hợp ---');
function inst(assetId: string, state: Record<string, unknown> = {}): SceneInstance {
  return {
    instanceId: 'test-' + assetId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: state as SceneInstance['instanceState'],
  };
}
const LSR = 'OL3D-EQP-LSR-0001';
const SLB = 'OL3D-EQP-SLB-0001';
const guardS3 = (instances: SceneInstance[]) =>
  EXPERIMENT_WORKFLOWS['WF-07'].steps.find((s) => s.stepIndex === 3)!.validationGuard(instances);
const gNoR = guardS3([inst(LSR, { isPoweredOn: true }), inst(SLB, { incidentAngleDeg: 45 })]);
assert(!gNoR.isPassed && gNoR.reasonKey === 'guard.wf07.s3e', 'chưa nhập r → fail s3e');
const gOff = guardS3([inst(LSR, { isPoweredOn: true }), inst(SLB, { incidentAngleDeg: 45, readRefractedAngleDeg: 35 })]);
assert(!gOff.isPassed && gOff.reasonKey === 'guard.wf07.s3f', 'r lệch > 3° → fail s3f');
const gOk = guardS3([inst(LSR, { isPoweredOn: true }), inst(SLB, { incidentAngleDeg: 45, readRefractedAngleDeg: 28.1 })]);
assert(gOk.isPassed && gOk.reasonKey === 'guard.wf07.s3d', 'r = 28,1° → pass s3d');
assert(
  gOk.isPassed && Math.abs(((gOk.reasonParams?.p1 as number) ?? 0) - 1.5) < 0.01 && Math.abs(((gOk.reasonParams?.p2 as number) ?? 0) - 0.16) < 0.01,
  'pass kèm n ≈ 1,50, U(n) ≈ 0,16 trong reasonParams',
);
assert(gOk.reasonVi.includes('đọc trên đĩa'), 'reasonVi ghi rõ r đọc trên đĩa (không còn câu KHÔNG phải đọc trực tiếp)');
assert(!gOk.reasonVi.includes('KHÔNG phải đọc trực tiếp'), 'reasonVi không còn câu cũ "KHÔNG phải đọc trực tiếp trên đĩa"');
// refractedAngleDeg tính sẵn (nếu có) không ảnh hưởng guard.
const gStale = guardS3([inst(LSR, { isPoweredOn: true }), inst(SLB, { incidentAngleDeg: 45, readRefractedAngleDeg: 28.1, refractedAngleDeg: 99 })]);
assert(gStale.isPassed, 'guard dùng r nhập tay, bỏ qua refractedAngleDeg tính sẵn (kể cả khi số đó cũ/sai)');

// --- Plan A (CK-A2): biên chunk chính tụt dưới 20 KB sau §2 ---
console.log('\n--- Plan A (CK-A2): lazy-split modal khỏi chunk chính ---');
const barrelSrc = read('src/components/modals/index.ts');
assert(!barrelSrc.includes("export * from './LabEnvironmentSpecModal'"), 'barrel không còn export LabEnvironmentSpecModal (kéo 55 KB vào chunk chính)');
assert(!barrelSrc.includes("export * from './MicroMacroLensModal'"), 'barrel không còn export MicroMacroLensModal');
assert(!barrelSrc.includes("export * from './ProjectStorageModals'"), 'barrel không còn export ProjectStorageModals');
assert(
  appSrc.includes("import('./components/modals/MicroMacroLensModal')") &&
    appSrc.includes("import('./components/modals/ProjectStorageModals')"),
  'App lazy-load 3 modal (MicroMacro/Save/Open) thay cho import tĩnh qua barrel',
);
assert(!appSrc.includes("from './components/modals'"), 'App không còn import tĩnh nào từ barrel modals');
const vpSrc = read('src/three-runtime/LabViewport3D.tsx');
assert(
  vpSrc.includes("import { LabEnvironmentSpecModal } from '../components/modals/LabEnvironmentSpecModal'"),
  'LabViewport3D vẫn import trực tiếp LabEnvironmentSpecModal (nằm trong chunk lazy của viewport)',
);

console.log('\n================================================================');
console.log(`🏁 VERIFICATION COMPLETE: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');

if (failCount > 0) process.exit(1);
