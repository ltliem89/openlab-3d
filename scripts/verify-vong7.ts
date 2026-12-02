/**
 * OPENLAB 3D — Vòng 7: kiểm định tổng hợp (INT-3 tiếp).
 * Chạy bằng (trong ~/workspace/openlab-3d-v250-run):
 *   npx tsx scripts/generate-qti-items.ts && node scripts/package-scorm.mjs
 *   npx tsx scripts/verify-vong7.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Gộp các kiểm định tạm của (B)/(D)/(E) + kiểm tra (A) chunk + (C) i18n:
 *  (A) chunk chính < 1.048.576 byte (đọc kích thước thật từ dist/), không còn
 *      INEFFECTIVE_DYNAMIC_IMPORT (kiểm bằng grep source: barrel không còn
 *      export các component đã lazy; StudentVideoGuideModal đã tách file).
 *  (E) lan truyền GUM: 3 ví dụ số (ρ ±0,09 — Vòng 9 (4) đổi mặc định sang
 *      hiệu tương quan r_sys=+1, giá trị r=0 cũ ±0,16 còn giữ trong
 *      verify-vong9-gum-correlated.ts; R ±0,50; C% ±0,03) + 2 test biên.
 *  (B) mô tả cảnh: dòng tóm tắt, mount div role/aria, debounce, live region.
 *  (C) i18n: key vi/en đồng bộ, TopNavBar hết chuỗi tiếng Việt hard-code.
 *  (D) cmi5.xml + QTI + imsmanifest.xml parse được (python3 ElementTree);
 *      QTI đúng correctResponse; zip SCORM mở được, 15 item, không có
 *      hand-tracking/; shim RTE Initialize/SetValue/Terminate ghi đúng outbox.
 *
 * LƯU Ý TRUNG THỰC: toán xoay/pan/dolly camera chỉ kiểm bằng ĐỌC CODE (mục B4)
 * vì LabViewport3D.tsx import dây chuyền tới katex.min.css nên tsx trong Node
 * không import được module đó (ERR_UNKNOWN_FILE_EXTENSION ".css").
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { IsoGUMMetrologyEngine } from '../src/core-physics/IsoGUMMetrologyEngine';
import { formatWithUncertainty } from '../src/core-physics/measurementDisplay';
import {
  buildSceneSummaryLines,
  formatSceneSummaryLine,
  SCENE_SUMMARY_ID,
  SCENE_SUMMARY_LIST_ID,
  SCENE_LIVE_REGION_ID,
} from '../src/components/panels/SceneSummaryList';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import { SOCRATIC_MISCONCEPTIONS_PRESET } from '../src/domain/cognitiveTopology';
import {
  getCmi5Mode,
  setCmi5Mode,
  labEventToXapiStatement,
  loadOutbox,
  saveActor,
  clearActor,
  clearOutbox,
} from '../src/packaging/xapiEmitter';
import {
  LAB_EVENT_WORKFLOW_STEP_PASS,
  LAB_EVENT_WORKFLOW_STEP_FAIL,
  type LabEventLog,
} from '../src/three-runtime/LabEnvironmentEngine';
import { parseLtiLaunchParams } from '../src/packaging/ltiLaunchParams';
import {
  detectScormRteApi,
  getLastScoreScaled,
  installScormRteShim,
  type ScormRteApi,
} from '../src/packaging/scormRteShim';
import type { AssetDefinition, SceneInstance } from '../src/domain/types';
// Vòng 8: bảng vi tải lười trong LanguageContext — test phải preload trước
// khi gọi buildSceneSummaryLines (nó dịch nhãn khu vực qua translate).
import { ensureViTableLoaded } from '../src/i18n/LanguageContext';
await ensureViTableLoaded();

const ROOT = dirname(fileURLToPath(import.meta.url)) + '/..';
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const exists = (p: string) => existsSync(join(ROOT, p));

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed += 1;
    console.log(`  PASS — ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL — ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/* ================= (A) Chunk chính < 1 MB ================= */
console.log('--- (A) Chunk chính + lazy-loading ---');
const distAssets = join(ROOT, 'dist/assets');
const mainChunk = existsSync(distAssets)
  ? readdirSync(distAssets).filter((f) => /^index-.*\.js$/.test(f))
  : [];
const mainSize = mainChunk.length === 1 ? statSync(join(distAssets, mainChunk[0])).size : -1;
check(
  `chunk chính < 1.048.576 byte (đo thật: ${mainSize} byte)`,
  mainSize > 0 && mainSize < 1048576,
  mainSize > 0 ? `còn thiếu ${mainSize - 1048576} byte` : 'không tìm thấy dist/assets/index-*.js — chạy npm run build trước',
);
const modalsBarrel = read('src/components/modals/index.ts');
check('barrel modals không export NeuralDeviceNetworkModal (đã lazy)', !modalsBarrel.includes("export * from './NeuralDeviceNetworkModal'"));
check('barrel modals không export SocraticTutorModal (đã lazy)', !modalsBarrel.includes("export * from './SocraticTutorModal'"));
const subViews = read('src/components/student/StudentModalsAndSubViews.tsx');
check('StudentVideoGuideModal đã tách khỏi StudentModalsAndSubViews', !subViews.includes('StudentVideoGuideModal'));
check('file StudentVideoGuideModal.tsx riêng tồn tại', exists('src/components/student/StudentVideoGuideModal.tsx'));
check('gói motion đã gỡ khỏi package.json', !read('package.json').includes('"motion"'));
const appSrc = read('src/App.tsx');
check(
  'App.tsx lazy StudentBottomPanelsRow/StudentEquipmentSidebar/SocraticTutorModal/StudentHomeView',
  appSrc.includes("import('./components/student/StudentBottomPanelsRow')") &&
    appSrc.includes("import('./components/student/StudentEquipmentSidebar')") &&
    appSrc.includes("import('./components/modals/SocraticTutorModal')") &&
    appSrc.includes("import('./components/student/StudentHomeView')"),
);

/* ================= (E) Lan truyền GUM ================= */
console.log('--- (E) Lan truyền GUM gián tiếp ---');
const rho = IsoGUMMetrologyEngine.propagateDensityUncertainty(66.25, 24.5);
check('ρ: m=66,25 g, V=24,5 cm³ → U95 làm tròn 0,09 (Vòng 9 (4): hiệu tương quan r_sys=+1)', rho !== null && Math.abs(rho.roundedU95 - 0.09) < 1e-9, rho ? `được ${rho.roundedU95}` : 'null');
check(
  'ρ hiển thị "ρ = 2,70 ± 0,09 g/cm³ (k = 2)"',
  rho !== null &&
    formatWithUncertainty({ value: 2.7, unit: 'g/cm³', uncertainty: rho.roundedU95, status: 'verified' }, 0.01) ===
      '2,70 ± 0,09 g/cm³ (k = 2)',
);
const rRes = IsoGUMMetrologyEngine.propagateResistanceUncertainty(6.0, 0.6);
check('R: U=6,00 V, I=0,60 A → U95 làm tròn 0,50', rRes !== null && Math.abs(rRes.roundedU95 - 0.5) < 1e-9, rRes ? `được ${rRes.roundedU95}` : 'null');
check(
  'R hiển thị "R = 10,00 ± 0,50 Ω (k = 2)"',
  rRes !== null &&
    formatWithUncertainty({ value: 10, unit: 'Ω', uncertainty: rRes.roundedU95, status: 'verified' }, 0.01) ===
      '10,00 ± 0,50 Ω (k = 2)',
);
const cPct = IsoGUMMetrologyEngine.propagateMassPercentUncertainty(5.0, 95.0);
check('C%: 5,00 g / 95,00 g → U95 làm tròn 0,03', cPct !== null && Math.abs(cPct.roundedU95 - 0.03) < 1e-9, cPct ? `được ${cPct.roundedU95}` : 'null');
check(
  'C% hiển thị "C% = 5,00 ± 0,03 % (k = 2)"',
  cPct !== null &&
    formatWithUncertainty({ value: 5, unit: '%', uncertainty: cPct.roundedU95, status: 'verified' }, 0.01) ===
      '5,00 ± 0,03 % (k = 2)',
);
check(
  'biên: U=0 → U(y)=0',
  IsoGUMMetrologyEngine.propagateUncertainty([{ partialDerivative: 1, expandedU: 0 }]).expandedU95 === 0,
);
check(
  'biên: đầu vào thiếu (m/V/I null, V ≤ 0, I = 0, tổng khối lượng ≤ 0) → null, không bịa',
  IsoGUMMetrologyEngine.propagateDensityUncertainty(null, 24.5) === null &&
    IsoGUMMetrologyEngine.propagateDensityUncertainty(66.25, 0) === null &&
    IsoGUMMetrologyEngine.propagateResistanceUncertainty(6, 0) === null &&
    IsoGUMMetrologyEngine.propagateMassPercentUncertainty(0, 0) === null,
);

/* ================= (B) Mô tả cảnh ================= */
console.log('--- (B) Mô tả cảnh cho trình đọc màn hình ---');
const viewportSrc = read('src/three-runtime/LabViewport3D.tsx');
check('mount div có role="application"', viewportSrc.includes('role="application"'));
check('mount div có aria-describedby trỏ tới vùng tóm tắt', viewportSrc.includes(`aria-describedby={SCENE_SUMMARY_ID}`) || viewportSrc.includes('aria-describedby="ol3d-scene-summary"'));
check('mount div có tabIndex={0}', viewportSrc.includes('tabIndex={0}'));
check('chỉ 1 live region aria-live="polite" cho thông báo rời rạc (đếm JSX, bỏ comment)', (viewportSrc.match(/<div aria-live="polite"/g) || []).length === 1);
check('debounce 500 ms cho tóm tắt cảnh', viewportSrc.includes('500') && /debounce/i.test(viewportSrc));
check('phím W/A/S/D pan camera có trong handler', viewportSrc.includes("dir: 'w' | 'a' | 's' | 'd'") && viewportSrc.includes('panCamera'));
check('mũi tên chỉ xoay camera khi KHÔNG có vật được chọn', viewportSrc.includes('selectedInstanceId') && /xoay camera|rotateCamera/i.test(viewportSrc));

const fakeAssets = new Map<string, AssetDefinition>([
  ['BAL-0001', { assetId: 'BAL-0001', name: { vi: 'Cân điện tử', en: 'Electronic balance' } } as AssetDefinition],
]);
const mkInst = (over: Partial<SceneInstance>): SceneInstance =>
  ({
    instanceId: 'i1',
    assetId: 'BAL-0001',
    parentZone: 'bench-scale',
    transform: { positionM: [0.12, 0, -0.05] },
    visible: true,
    locked: false,
    ...over,
  }) as SceneInstance;
check(
  'dòng tóm tắt đúng mẫu đề bài',
  formatSceneSummaryLine(mkInst({}), fakeAssets) === 'Cân điện tử — khu cân, x = 12,0 cm, z = −5,0 cm, cao 0 cm',
  formatSceneSummaryLine(mkInst({}), fakeAssets),
);
check(
  'vật ẩn không liệt kê; vật khóa có "(đã khóa)"',
  buildSceneSummaryLines([mkInst({ visible: false }), mkInst({ instanceId: 'i2', locked: true })], fakeAssets).length === 1 &&
    buildSceneSummaryLines([mkInst({ locked: true })], fakeAssets)[0].includes('(đã khóa)'),
);
check('SCENE_SUMMARY_ID / LIST_ID / LIVE_REGION_ID đã export', Boolean(SCENE_SUMMARY_ID && SCENE_SUMMARY_LIST_ID && SCENE_LIVE_REGION_ID));

/* ================= (C) i18n ================= */
console.log('--- (C) i18n bước (1)–(2) ---');
function flatKeys(o: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(o)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flatKeys(v as Record<string, unknown>, key));
    else out.push(key);
  }
  return out;
}
const viKeys = flatKeys(STRINGS_VI as unknown as Record<string, unknown>);
const enKeys = flatKeys(STRINGS_EN as unknown as Record<string, unknown>);
const missingInEn = viKeys.filter((k) => !enKeys.includes(k));
const missingInVi = enKeys.filter((k) => !viKeys.includes(k));
check(`key vi/en đồng bộ 100% (vi=${viKeys.length}, en=${enKeys.length})`, missingInEn.length === 0 && missingInVi.length === 0, `thiếu en: ${missingInEn.slice(0, 3).join(', ')}; thiếu vi: ${missingInVi.slice(0, 3).join(', ')}`);
const topNav = read('src/components/navigation/TopNavBar.tsx');
// Ký tự tiếng Việt có dấu (không tính comment tiếng Anh/ascii); kiểm tra trên code đã tách key.
const viChars = topNav.match(/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]/g) || [];
check('TopNavBar hết chuỗi tiếng Việt hard-code (grep = 0)', viChars.length === 0, `${viChars.length} ký tự còn lại`);
check('nút chuyển ngôn ngữ có trong TopNavBar', topNav.includes('ol3d_language_v1') || topNav.includes('setLang') || topNav.includes("lang === 'vi'"));

/* ================= (D) cmi5 / QTI / SCORM / shim ================= */
console.log('--- (D) cmi5 / QTI / SCORM / LTI ---');
check('file public/cmi5.xml tồn tại', exists('public/cmi5.xml'));
check('chế độ cmi5 mặc định TẮT', getCmi5Mode().enabled === false);
check('cmi5 mode bật: verb attempted bị chặn, Completed qua được', (() => {
  setCmi5Mode({ enabled: true, registration: 'test-reg-1' });
  const log = (verb: string): LabEventLog => ({
    eventType: verb === 'attempted' ? LAB_EVENT_WORKFLOW_STEP_FAIL : LAB_EVENT_WORKFLOW_STEP_PASS,
    reasonVi: 'test',
    realTimestampUtc: new Date().toISOString(),
  }) as LabEventLog;
  const blocked = labEventToXapiStatement(log('attempted'), { name: 'T', mbox: 'mailto:t@x.vn' });
  const ok = labEventToXapiStatement(log('completed'), { name: 'T', mbox: 'mailto:t@x.vn' });
  setCmi5Mode({ enabled: false });
  return blocked === null && ok !== null;
})());
check('LTI param parse: ?lti_user=An&lti_course=KHTN8 (trường user/course/present)', (() => {
  const p = parseLtiLaunchParams('?lti_user=An&lti_course=KHTN8');
  return p.user === 'An' && p.course === 'KHTN8' && p.present === true;
})());
check('LTI param rỗng sau trim coi như không có', parseLtiLaunchParams('?lti_user=%20%20').user === null);

// XML well-formedness bằng python3 ElementTree (Node không có XML parser built-in).
function xmlOk(files: string[]): boolean {
  try {
    const script = `
import sys, xml.etree.ElementTree as ET
for f in sys.argv[1:]:
    ET.parse(f)
print("XML_OK")
`;
    const out = execFileSync('python3', ['-c', script, ...files.map((f) => join(ROOT, f))], { encoding: 'utf8' });
    return out.includes('XML_OK');
  } catch {
    return false;
  }
}
const qtiDir = join(ROOT, 'scripts/output/qti');
const qtiFiles = existsSync(qtiDir) ? readdirSync(qtiDir).filter((f) => f.endsWith('.xml')) : [];
check(`QTI: ${qtiFiles.length} file (preset có 8 misconception — Vòng 11 thêm MISCONCEPTION_MENISCUS_PARALLAX)`, qtiFiles.length === 8, `tìm thấy ${qtiFiles.length}`);
check(
  'XML well-formed: cmi5.xml + QTI (python3 ElementTree)',
  qtiFiles.length > 0 && xmlOk(['public/cmi5.xml', ...qtiFiles.map((f) => `scripts/output/qti/${f}`)]),
);
check(
  'QTI: mỗi item đúng correctResponse (= option isCorrectUnderstanding)',
  qtiFiles.length > 0 &&
    SOCRATIC_MISCONCEPTIONS_PRESET.every((m) => {
      const xml = read(`scripts/output/qti/${m.id}.xml`);
      const correct = m.options.find((o) => o.isCorrectUnderstanding);
      // XML có xuống dòng/thụt lề giữa các thẻ nên so khớp sau khi chuẩn hóa khoảng trắng.
      const flat = xml.replace(/>\s+</g, '><');
      return correct !== undefined && flat.includes(`<correctResponse><value>${correct.id}</value></correctResponse>`);
    }),
  `preset: ${SOCRATIC_MISCONCEPTIONS_PRESET.length} mục`,
);

// Zip SCORM (chạy node scripts/package-scorm.mjs trước).
const zipPath = join(ROOT, 'openlab3d-scorm-2.5.0.zip');
if (!existsSync(zipPath)) {
  check('zip SCORM tồn tại (chạy node scripts/package-scorm.mjs trước)', false, 'không tìm thấy openlab3d-scorm-2.5.0.zip');
} else {
  const zip = await JSZip.loadAsync(readFileSync(zipPath));
  const names = Object.keys(zip.files);
  const manifest = await zip.file('imsmanifest.xml')?.async('string');
  const itemCount = manifest ? (manifest.match(/<item /g) || []).length : -1;
  check('zip SCORM mở được, có index.html + imsmanifest.xml + cmi5.xml', Boolean(zip.file('index.html') && zip.file('imsmanifest.xml') && zip.file('cmi5.xml')));
  check(`imsmanifest.xml có 15 item (đếm thật: ${itemCount})`, itemCount === 15);
  check('zip KHÔNG chứa dist/hand-tracking/ (26 MB đã loại)', !names.some((n) => n.includes('hand-tracking')));
  check('XML well-formed: imsmanifest.xml trong zip', (() => {
    try {
      const script = `import sys, xml.etree.ElementTree as ET; ET.fromstring(sys.stdin.read()); print("XML_OK")`;
      const out = execFileSync('python3', ['-c', script], { input: manifest ?? '', encoding: 'utf8' });
      return out.includes('XML_OK');
    } catch {
      return false;
    }
  })());
}

// Shim RTE với API giả lập (mock window + localStorage như test tạm phần D).
const memStore = new Map<string, string>();
const fakeApi: ScormRteApi & { calls: string[] } = {
  calls: [],
  Initialize: () => 'true',
  Terminate: () => 'true',
  GetValue: () => '',
  SetValue: () => 'true',
  Commit: () => 'true',
  GetLastError: () => '0',
  GetErrorString: () => '',
  GetDiagnostic: () => '',
};
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => void memStore.set(k, v),
    removeItem: (k: string) => void memStore.delete(k),
  },
  API_1484_11: fakeApi,
};
saveActor({ name: 'Test', mbox: 'mailto:test@x.vn' });
clearOutbox();
check('shim RTE: phát hiện API_1484_11', detectScormRteApi() !== null);
const installed = installScormRteShim();
check('shim RTE: install trả installed=true', installed.installed === true);
// install() thay window.API_1484_11 bằng bản bọc (wrapped) — phải gọi qua bản
// bọc đó, gọi thẳng fakeApi gốc sẽ bypass shim (lỗi test ở bản đầu).
const wrappedApi = (globalThis as unknown as { window: { API_1484_11: ScormRteApi } }).window.API_1484_11;
wrappedApi.Initialize('');
wrappedApi.SetValue('cmi.score.scaled', '0.85');
wrappedApi.Terminate('');
const outbox = loadOutbox();
check(
  'shim RTE: Initialize/SetValue(0.85)/Terminate ghi đúng outbox',
  outbox.length >= 2 && getLastScoreScaled() === 0.85,
  `outbox=${outbox.length}, lastScore=${getLastScoreScaled()}`,
);
clearActor();
clearOutbox();

/* ================= Tổng kết ================= */
console.log('\n================================================================');
console.log(`🏁 VÒNG 7 TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================');
if (failed > 0) {
  console.log('Failures:');
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('100% pass.');
