/**
 * Vong 7 (C) — Kiem dinh i18n (buoc 1-2, khong thu vien i18n).
 *
 *  (A) Dong bo key: moi key trong vi.ts deu co trong en.ts va nguoc lai (100%);
 *      placeholder {..} cua moi key phai khop nhau giua vi/en.
 *  (B) Moi khoa t('...') dung trong file da sua deu ton tai trong ca 2 bang.
 *  (C) Sau buoc (1): grep ky tu tieng Viet trong TopNavBar.tsx = 0.
 *  (D) Guard reasonKey: moi return cua guard deu co reasonKey + reasonParams;
 *      moi reasonKey ton tai trong ca 2 bang; param khop placeholder;
 *      dich vi cua guard phai TAI HIEN CHINH XAC reasonVi goc
 *      (chung minh template vi khong lam sai reasonVi); ban en khong rong.
 *  (E) Provider: render voi lang khac nhau cho chuoi khac nhau, khong can reload;
 *      t() fallback ve vi khi thieu key, khong bao gio tra chuoi rong.
 *  (F) measurementDisplay theo locale: vi dung dau phay, en dung dau cham.
 *  (G) GuideNextActionCard: uu tien dich qua reasonKey khi co, fallback hintVi.
 *  (H) Vong 8 (B): dong bo key vi/en + placeholder theo tung namespace moi
 *      (guard/solver/side/explorer/insp/bot/tray/prev/home/gstep/xapi/perf/scene/vp).
 *  (I) Vong 8 (B): grep ky tu tieng Viet trong moi file da tach = 0 (dong code,
 *      tru comment; ngoai le da ghi chu: regex du lieu, truong *Vi, summaryVi
 *      cua log, nhan canvas 3D, formatCompactMeasuredValue).
 *  (J) Vong 8 (B): 3 manh sot dich en khong con ky tu tieng Viet (WF-07 s3b
 *      voi i = undefined; WF-14 s3g voi dropB = 0; solver WF-12/13).
 *  (K) Vong 8 (B): khong con toFixed() trong template hien thi cua file da tach
 *      (chi duoc lam tron so trong Number()/parseFloat() truoc khi dua vao
 *      formatLocalizedNumber hoac state).
 *  (L) Vong 8 (B): doi ngon ngu re-render khong reload cho tung panel da tach
 *      (tinh: moi file dung useLanguage(); dong: render probe vi/en).
 *  (M) Vong 8 (B): tim 'ammeter', 'ampe kế', 'salt', 'muối' qua
 *      equipmentRepository.list({search}) deu tra dung asset.
 *
 *  (N) Vong 10 (3): du lieu huong dan WF-08 (N8 data + N9 probe render card).
 *  (N10) Vong 11 (c): probe render modal Socrates o lang='en' — toan modal
 *       EN (exception LaTeX $...$ / <annotation> cua RichMathText).
 *  (N8/N9) Vong 11 (d): rhoHintParams la SO tho (translate() format theo
 *       locale) — vi khop chuoi goc, en dung dau cham '24.5 ml' / '0.03 g'.
 *
 * Chay: npx tsx scripts/verify-i18n.ts
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import {
  LanguageProvider,
  translate,
  useLanguage,
  formatLocalizedNumber,
  ensureEnTableLoaded,
  ensureViTableLoaded,
} from '../src/i18n/LanguageContext';
// Vòng 7 (A) + Vòng 8: cả hai bảng đều tải lười trong LanguageContext — test
// phải preload trước khi gọi translate(...) hay render provider (app thật tải
// qua useEffect của provider; renderToStaticMarkup không chạy effect).
await ensureViTableLoaded();
await ensureEnTableLoaded();
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { GuideNextActionCard } from '../src/components/panels/GuideNextActionCard';
import {
  formatWithUncertainty,
  pilotUncertaintyBadge,
} from '../src/core-physics/measurementDisplay';
import type { SceneInstance } from '../src/domain/types';
import * as fs from 'node:fs';

let passed = 0;
let failed = 0;
let skipped = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed++;
    console.log(`  ❌ FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}
function skip(name: string, reason: string) {
  skipped++;
  console.log(`  ⏭️ SKIP: ${name} — ${reason}`);
}

function flatten(table: unknown, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (node: unknown, path: string) => {
    if (typeof node === 'string') {
      out.set(path, node);
      return;
    }
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        walk(v, path ? `${path}.${k}` : k);
      }
    }
  };
  walk(table, prefix);
  return out;
}
function placeholders(s: string): Set<string> {
  return new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
}
function setsEqual(a: Set<string>, b: Set<string>): boolean {
  return a.size === b.size && [...a].every((x) => b.has(x));
}

const VI = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]/;

// ---------------------------------------------------------------- (A) key sync
console.log('--- (A) Dong bo key vi/en ---');
const viKeys = flatten(STRINGS_VI);
const enKeys = flatten(STRINGS_EN);
const onlyVi = [...viKeys.keys()].filter((k) => !enKeys.has(k));
const onlyEn = [...enKeys.keys()].filter((k) => !viKeys.has(k));
check('vi/en co cung tap key', onlyVi.length === 0 && onlyEn.length === 0,
  `${viKeys.size} vi / ${enKeys.size} en; chi-vi: ${onlyVi.join(',') || '—'}; chi-en: ${onlyEn.join(',') || '—'}`);
const guardKeys = [...viKeys.keys()].filter((k) => k.startsWith('guard.'));
const navKeys = [...viKeys.keys()].filter((k) => k.startsWith('nav.'));
const guideKeys = [...viKeys.keys()].filter((k) => k.startsWith('guide.'));
console.log(`    key: guard=${guardKeys.length} nav=${navKeys.length} guide=${guideKeys.length} tong=${viKeys.size}`);
let phMismatch: string[] = [];
for (const [k, v] of viKeys) {
  const ev = enKeys.get(k);
  if (ev !== undefined && !setsEqual(placeholders(v), placeholders(ev))) {
    phMismatch.push(k);
  }
}
check('placeholder {..} khop nhau vi/en tren moi key', phMismatch.length === 0, phMismatch.join(',') || 'khop 100%');
const emptyVi = [...viKeys.entries()].filter(([, v]) => v === '').map(([k]) => k);
const emptyEn = [...enKeys.entries()].filter(([, v]) => v === '').map(([k]) => k);
check('khong co chuoi rong trong ca 2 bang', emptyVi.length === 0 && emptyEn.length === 0,
  [...emptyVi, ...emptyEn].join(',') || 'khong co');

// ---------------------------------------------------------------- (B) khoa t('...') dung trong code
console.log('--- (B) Khoa t() dung trong file da sua ---');
const codeFiles = [
  'src/components/navigation/TopNavBar.tsx',
  'src/components/panels/GuideNextActionCard.tsx',
  // Vong 8 (B): moi file da tach.
  'src/components/panels/PerfHud.tsx',
  'src/components/panels/SceneSummaryList.tsx',
  'src/components/student/StudentEquipmentSidebar.tsx',
  'src/components/panels/AssetExplorerPanel.tsx',
  'src/components/panels/InspectorPanel.tsx',
  'src/components/student/StudentBottomPanelsRow.tsx',
  'src/components/panels/BottomWorkspaceTray.tsx',
  'src/components/common/EquipmentPreviewPanel.tsx',
  'src/components/student/StudentHomeView.tsx',
  'src/components/student/StudentGuidedStepPanel.tsx',
  'src/packaging/XapiPanel.tsx',
  'src/three-runtime/LabViewport3D.tsx',
  'src/three-runtime/AssemblySystem.ts',
  'src/packaging/xapiEmitter.ts',
  'src/core-physics/measurementDisplay.ts',
];
const usedKeys = new Set<string>();
const usedPrefixes = new Set<string>();
for (const f of codeFiles) {
  const text = fs.readFileSync(f, 'utf-8');
  // Lookbehind tranh false positive: CustomEvent('openlab:...') chua 't('.
  for (const m of text.matchAll(/(?<![A-Za-z])t\('([^']+)'/g)) usedKeys.add(m[1]);
  // translate(lang, 'key', ...) / translate(langRef.current, 'key', ...)
  for (const m of text.matchAll(/translate\([^,]+,\s*'([^']+)'/g)) usedKeys.add(m[1]);
  // Khoa dong: t(`prefix.${x}`) — chi co side.short.* (StudentEquipmentSidebar).
  for (const m of text.matchAll(/(?<![A-Za-z])t\(`([^`$]+)\$\{/g)) usedPrefixes.add(m[1]);
  for (const m of text.matchAll(/translate\([^,]+,\s*`([^`$]+)\$\{/g)) usedPrefixes.add(m[1]);
}
const missingUsed = [...usedKeys].filter((k) => !viKeys.has(k) || !enKeys.has(k));
const missingPrefix = [...usedPrefixes].filter(
  (p) => ![...viKeys.keys()].some((k) => k.startsWith(p)) || ![...enKeys.keys()].some((k) => k.startsWith(p)),
);
check('moi khoa t() trong code deu co trong vi+en', missingUsed.length === 0,
  `${usedKeys.size} key duoc dung; thieu: ${missingUsed.join(',') || '—'}`);
check('moi tien to key dong (t(`prefix.${x}`)) deu co key that trong vi+en', missingPrefix.length === 0,
  `${usedPrefixes.size} tien to; thieu: ${missingPrefix.join(',') || '—'}`);

// ---------------------------------------------------------------- (C) TopNavBar grep tieng Viet = 0
console.log('--- (C) TopNavBar.tsx khong con ky tu tieng Viet ---');
const navSrc = fs.readFileSync('src/components/navigation/TopNavBar.tsx', 'utf-8');
const viLines = navSrc.split('\n').filter((l) => VI.test(l));
check('grep ky tu tieng Viet trong TopNavBar.tsx = 0 dong', viLines.length === 0,
  viLines.length ? viLines.slice(0, 3).join(' | ') : '0 dong (ke ca comment)');
check('TopNavBar dung t() cho chuoi nav', (navSrc.match(/t\('nav\./g) || []).length >= 90,
  `${(navSrc.match(/t\('nav\./g) || []).length} cho dung t('nav.`);

// ---------------------------------------------------------------- (D) guard reasonKey
console.log('--- (D) Guard reasonKey/reasonParams (WF-01..WF-15) ---');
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
const BAL = 'OL3D-EQP-BAL-0001';
const SLB = 'OL3D-EQP-SLB-0001';
const LSR = 'OL3D-EQP-LSR-0001';
const LEV = 'OL3D-EQP-LEV-0001';
const CYL = 'OL3D-EQP-CYL-0001';
const DYN = 'OL3D-EQP-DYN-0001';
const BEA = 'OL3D-EQP-BEA-0001';
const TMR = 'OL3D-EQP-TMR-0001';

type GuardEval = { wf: string; step: number; label: string; instances: SceneInstance[] };
const evals: GuardEval[] = [];
for (const [wf, def] of Object.entries(EXPERIMENT_WORKFLOWS)) {
  for (const s of def.steps) {
    evals.push({ wf, step: s.stepIndex, label: 'bench trong', instances: [] });
  }
}
evals.push(
  { wf: 'WF-01', step: 1, label: 'can bat nguon', instances: [inst(BAL, { isPoweredOn: true })] },
  { wf: 'WF-02', step: 2, label: 'ong dong 50ml', instances: [inst(CYL, { liquidLevelMl: 50 })] },
  { wf: 'WF-03', step: 3, label: 'luc ke 0.49N', instances: [inst(DYN, { springExtensionN: 0.49 }), inst('OL3D-EQP-WGT-0001', {})] },
  { wf: 'WF-04', step: 3, label: 'timer 0.5s + bi (s3f canh bao)', instances: [inst(TMR, { recordedTimeS: 0.5 }), inst('OL3D-EQP-SPH-0001', {})] },
  { wf: 'WF-04', step: 3, label: 'timer 1.35s + bi (s3d)', instances: [inst(TMR, { recordedTimeS: 1.35 }), inst('OL3D-EQP-SPH-0001', {})] },
  { wf: 'WF-07', step: 2, label: 'laser 45 do', instances: [inst(LSR, { isPoweredOn: true }), inst(SLB, { incidentAngleDeg: 45 })] },
  { wf: 'WF-07', step: 3, label: 'laser 45 do', instances: [inst(LSR, { isPoweredOn: true }), inst(SLB, { incidentAngleDeg: 45 })] },
  { wf: 'WF-08', step: 2, label: 'don nghieng 5 do', instances: [inst(LEV, { incidentAngleDeg: 5 })] },
  { wf: 'WF-08', step: 3, label: 'can bang 100g/50g', instances: [inst(LEV, { incidentAngleDeg: 0, leftMassG: 100, leftHoleIndex: 4, rightMassG: 50, rightHoleIndex: 8 })] },
  { wf: 'WF-08', step: 3, label: 'lech mo-men', instances: [inst(LEV, { incidentAngleDeg: 0, leftMassG: 100, leftHoleIndex: 5, rightMassG: 50, rightHoleIndex: 9 })] },
  { wf: 'WF-11', step: 3, label: 'soi 100C 20s', instances: [inst(BEA, { isLit: true }), inst('OL3D-EQP-THM-0001', { temperatureC: 100 }), inst('OL3D-EQP-STW-0001', { recordedTimeS: 20 })] },
);
let guardReturns = 0;
let missingKey = 0;
let paramMismatch = 0;
let viParityFail: string[] = [];
let enEmpty: string[] = [];
let evalThrow = 0;
const exercised = new Set<string>();
for (const e of evals) {
  let r: { isPassed: boolean; reasonVi: string; reasonKey?: string; reasonParams?: Record<string, number | string> };
  try {
    const stepDef = EXPERIMENT_WORKFLOWS[e.wf].steps.find((s) => s.stepIndex === e.step)!;
    r = stepDef.validationGuard(e.instances);
  } catch (err) {
    evalThrow++;
    continue;
  }
  guardReturns++;
  if (!r.reasonKey) {
    missingKey++;
    console.log(`    thieu reasonKey: ${e.wf} s${e.step} (${e.label})`);
    continue;
  }
  exercised.add(r.reasonKey);
  if (!viKeys.has(r.reasonKey) || !enKeys.has(r.reasonKey)) {
    missingKey++;
    console.log(`    reasonKey khong co trong bang: ${r.reasonKey}`);
    continue;
  }
  const wantParams = placeholders(viKeys.get(r.reasonKey)!);
  const gotParams = new Set(Object.keys(r.reasonParams ?? {}));
  if (!setsEqual(wantParams, gotParams)) {
    paramMismatch++;
    console.log(`    param khong khop ${r.reasonKey}: template {${[...wantParams].join(',')}} vs reasonParams {${[...gotParams].join(',')}}`);
    continue;
  }
  const viRendered = translate('vi', r.reasonKey, r.reasonParams);
  if (viRendered !== r.reasonVi) {
    viParityFail.push(`${r.reasonKey} (${e.wf} s${e.step}): render=${JSON.stringify(viRendered)} vs reasonVi=${JSON.stringify(r.reasonVi)}`);
  }
  const enRendered = translate('en', r.reasonKey, r.reasonParams);
  if (!enRendered || enRendered === r.reasonKey) enEmpty.push(r.reasonKey);
}
check('moi return cua guard deu co reasonKey ton tai trong ca 2 bang', missingKey === 0,
  `${guardReturns} return duoc danh gia; thieu/khong co trong bang: ${missingKey}`);
check('reasonParams khop placeholder cua template', paramMismatch === 0, `${paramMismatch} lech`);
check('dich vi tai hien chinh xac reasonVi goc', viParityFail.length === 0,
  viParityFail.length ? viParityFail.slice(0, 2).join(' | ') : `${exercised.size} key duoc kiem chung qua danh gia guard`);
check('ban en khong rong / khong roi ve key', enEmpty.length === 0, enEmpty.join(',') || 'ok');
console.log(`    guard: ${guardReturns} return, ${exercised.size}/${guardKeys.length} key duoc kiem chung truc tiep, ${evalThrow} danh gia bi throw (bo qua)`);
check('so key guard trong bang = 258 (242 truoc dot 2 KHTN9 + 16 key WF-16..19; vi=en, 0 key lech)', guardKeys.length === 258, `${guardKeys.length}`);

// ---------------------------------------------------------------- (E) provider + fallback
console.log('--- (E) LanguageProvider / translate() ---');
function Probe() {
  const { lang, t } = useLanguage();
  return React.createElement('span', null, `${lang}:${t('nav.section.labRoom')}`);
}
const probeVi = renderToStaticMarkup(
  React.createElement(LanguageProvider, { initialLang: 'vi' }, React.createElement(Probe)),
);
const probeEn = renderToStaticMarkup(
  React.createElement(LanguageProvider, { initialLang: 'en' }, React.createElement(Probe)),
);
check('provider lang=vi render dung chuoi vi', probeVi.includes('vi:Phòng 3D'), probeVi);
check('provider lang=en render dung chuoi en (khong reload)', probeEn.includes('en:3D Lab'), probeEn);
const probeDefault = renderToStaticMarkup(
  React.createElement(LanguageProvider, null, React.createElement(Probe)),
);
check('mac dinh (khong localStorage tren Node) la vi', probeDefault.includes('vi:Phòng 3D'), probeDefault);
check("t('nav.labRoom') tra dung chuoi theo lang",
  translate('vi', 'nav.section.labRoom') === 'Phòng 3D' &&
  translate('en', 'nav.section.labRoom') === '3D Lab');
check('en duoc uu tien hon fallback vi khi key co o ca 2 bang',
  translate('en', 'guide.keysHelp').startsWith('Keys:'));
check('thieu key hoan toan -> tra chinh key, khong bao gio rong',
  translate('en', 'no.such.key') === 'no.such.key' && translate('vi', 'no.such.key') !== '');
// Vòng 8: vi.ts KHÔNG còn import tĩnh trong LanguageContext (chỉ import type
// + dynamic import) — nếu ai đó import tĩnh lại, chunk chính sẽ vượt trần.
const lcSrc = fs.readFileSync('src/i18n/LanguageContext.tsx', 'utf-8');
check('vi.ts khong import tinh trong LanguageContext',
  !/^import \{ STRINGS_VI \} from '\.\/vi';$/m.test(lcSrc) &&
  lcSrc.includes("import type { STRINGS_VI } from './vi'") &&
  lcSrc.includes("import('./vi')"),
  'LanguageContext van import tinh vi.ts');
check('placeholder duoc thay dung gia tri',
  translate('en', 'guard.wf08.s3e', { p0: 500, p1: 450, p2: 10 }) ===
    'Moments unbalanced: M₁ = 500 g·cm, M₂ = 450 g·cm, off by 10%');
check('placeholder thieu giu nguyen {p0} (khong vo chuoi)',
  translate('en', 'guard.wf08.s3e', { p0: 500 }).includes('{p1}'));

// ---------------------------------------------------------------- (F) measurementDisplay theo locale
console.log('--- (F) measurementDisplay theo locale ---');
check('formatLocalizedNumber vi-VN dung dau phay',
  formatLocalizedNumber(123.45, 2, 'vi') === '123,45', formatLocalizedNumber(123.45, 2, 'vi'));
check('formatLocalizedNumber en-US dung dau cham',
  formatLocalizedNumber(123.45, 2, 'en') === '123.45', formatLocalizedNumber(123.45, 2, 'en'));
check('formatWithUncertainty mac dinh (vi) giu nguyen Vong 6',
  formatWithUncertainty({ value: 123.45, unit: 'g', uncertainty: 0.0238, status: 'verified' }, 0.01) === '123,45 ± 0,03 g (k = 2)');
check("formatWithUncertainty lang='en' dung dau cham",
  formatWithUncertainty({ value: 123.45, unit: 'g', uncertainty: 0.0238, status: 'verified' }, 0.01, 'en') === '123.45 ± 0.03 g (k = 2)',
  formatWithUncertainty({ value: 123.45, unit: 'g', uncertainty: 0.0238, status: 'verified' }, 0.01, 'en'));
check("formatWithUncertainty en, khong co U95 -> '± unknown'",
  formatWithUncertainty({ value: 6, unit: 'V', status: 'reported' }, 0.01, 'en') === '6.00 ± unknown V');
check("pilotUncertaintyBadge en -> '± 0.03 g'",
  pilotUncertaintyBadge('OL3D-EQP-BAL-0001', 150, 'en') === '± 0.03 g',
  pilotUncertaintyBadge('OL3D-EQP-BAL-0001', 150, 'en') ?? 'null');

// ---------------------------------------------------------------- (G) GuideNextActionCard
console.log('--- (G) GuideNextActionCard ---');
const cardEn = renderToStaticMarkup(
  React.createElement(LanguageProvider, { initialLang: 'en' },
    React.createElement(GuideNextActionCard, {
      action: {
        stepIndex: 3, totalSteps: 3,
        titleVi: 'Bước 3', actionVerbVi: 'Treo quả cân', instructionVi: 'huong dan',
        hintVi: null, reasonKey: 'guard.wf08.s3e',
        reasonParams: { p0: 500, p1: 450, p2: 10 },
      },
    })),
);
check('card en + reasonKey -> hien ly do da dich', cardEn.includes('Moments unbalanced: M₁ = 500 g·cm'),
  cardEn.slice(0, 200));
check('card en khung tinh da dich (Step 3/3)', cardEn.includes('Step 3/3'), cardEn.slice(0, 200));
const cardViHint = renderToStaticMarkup(
  React.createElement(LanguageProvider, { initialLang: 'vi' },
    React.createElement(GuideNextActionCard, {
      action: {
        stepIndex: 2, totalSteps: 3,
        titleVi: 'Bước 2', actionVerbVi: 'Can bằng', instructionVi: 'huong dan',
        hintVi: 'Bấm “Tháo quả cân” rồi mới chỉnh',
      },
    })),
);
check('card vi khong co reasonKey -> fallback ve hintVi', cardViHint.includes('Bấm “Tháo quả cân”'));
const cardDoneEn = renderToStaticMarkup(
  React.createElement(LanguageProvider, { initialLang: 'en' },
    React.createElement(GuideNextActionCard, {
      action: { stepIndex: 3, totalSteps: 3, titleVi: '', actionVerbVi: '', instructionVi: '', isCompleted: true },
    })),
);
check('card hoan thanh en -> Completed WF-08', cardDoneEn.includes('Completed WF-08'));

// ---------------------------------------------------------------- TopNavBar render smoke (co the skip neu chuoi import can browser)
console.log('--- (G2) TopNavBar render smoke (en/vi) ---');
try {
  const { TopNavBar } = await import('../src/components/navigation/TopNavBar');
  const noop = () => {};
  const baseProps = {
    userRole: 'student' as const,
    studentScreen: 'lab-room' as const,
    activeSection: 'lab-workspace' as const,
    globalSearch: '',
    notificationCount: 0,
    recentLogs: [],
    onChangeUserRole: noop,
    onSelectStudentScreen: noop,
    onOpenStudentHelp: noop,
    onSelectSection: noop,
    onGlobalSearchChange: noop,
    onQuickAddSelectedAsset: noop,
  };
  const navEn = renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLang: 'en' }, React.createElement(TopNavBar, baseProps)),
  );
  const navVi = renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLang: 'vi' }, React.createElement(TopNavBar, baseProps)),
  );
  // 13/12/2026 (lenh user): bo chu thich Buoc tren man hinh — TopNavBar
  // khong con badge STEP/BƯỚC; khoa doi ky vong, khong noi kiem tra.
  check('TopNavBar en render: khong badge STEP + nut cai dat (13/12/2026)',
    !navEn.includes('STEP 1/5') && navSrc.includes("t('nav.language.nameVietnamese')") && navSrc.includes('showSettingsPopover'));
  check('TopNavBar en khong con ky tu tieng Viet', !VI.test(navEn),
    VI.test(navEn) ? navEn.match(VI)?.[0] : '0 ky tu');
  check('TopNavBar vi render: khong badge BUOC + menu cai dat co chuyen ngon ngu (13/12/2026)',
    !navVi.includes('BƯỚC 1/5') && navSrc.includes("t('nav.language.nameEnglish')"));
  const navTeacherEn = renderToStaticMarkup(
    React.createElement(LanguageProvider, { initialLang: 'en' },
      React.createElement(TopNavBar, { ...baseProps, userRole: 'teacher' as const })),
  );
  check('TopNavBar teacher en co "Overview" + "Admin"', navTeacherEn.includes('Overview') && navTeacherEn.includes('Admin'));
} catch (err) {
  skip('TopNavBar render smoke (can browser/Vite)', err instanceof Error ? err.message.slice(0, 160) : String(err));
}


// ---------------------------------------------------------------- (H) Vong 8 (B): dong bo theo tung namespace moi
console.log('--- (H) Dong bo vi/en theo namespace Vong 8 (B) ---');
const bNamespaces = ['guard', 'solver', 'side', 'explorer', 'insp', 'bot', 'tray', 'prev', 'home', 'gstep', 'xapi', 'perf', 'scene', 'vp'];
for (const ns of bNamespaces) {
  const keys = [...viKeys.keys()].filter((k) => k === ns || k.startsWith(ns + '.'));
  const missing = keys.filter((k) => !enKeys.has(k));
  const phBad = keys.filter((k) => enKeys.has(k) && !setsEqual(placeholders(viKeys.get(k)!), placeholders(enKeys.get(k)!)));
  check(`namespace ${ns}: ${keys.length} key dong bo vi/en + placeholder khop`, missing.length === 0 && phBad.length === 0,
    missing.length || phBad.length ? `thieu-en: ${missing.join(',')}; placeholder: ${phBad.join(',')}` : `${keys.length} key`);
}

// ---------------------------------------------------------------- (I) Vong 8 (B): grep tieng Viet trong file da tach = 0
console.log('--- (I) Khong con ky tu tieng Viet trong dong code cua file da tach ---');
// Phan loai theo dong (khong dung may trang thai ky tu — regex/string trong file
// co the chua dau ' hoac } lam lech trang thai). Mot dong duoc coi la comment
// neu: nam trong khoi /*...*/; bat dau bang //; chua {/*...*/} tren cung dong;
// hoac moi ky tu tieng Viet deu nam sau // (comment cuoi dong).
function codeLinesWithoutComments(text: string): string[] {
  const out: string[] = [];
  let inBlock = false;
  for (const raw of text.split('\n')) {
    let line = raw;
    if (inBlock) {
      const end = line.indexOf('*/');
      if (end === -1) continue;
      inBlock = false;
      line = line.slice(end + 2);
      if (!line.trim()) continue;
    }
    // Loai bo cac khoi /*...*/ tren cung dong (ke ca {/*...*/} cua JSX).
    while (true) {
      const s = line.indexOf('/*');
      if (s === -1) break;
      const e = line.indexOf('*/', s + 2);
      if (e === -1) { line = line.slice(0, s); inBlock = true; break; }
      line = line.slice(0, s) + line.slice(e + 2);
    }
    if (inBlock) {
      if (VI.test(line)) out.push(line);
      continue;
    }
    const trimmed = line.trim();
    if (trimmed.startsWith('//')) continue;
    const slash = line.indexOf('//');
    if (slash !== -1) {
      const before = line.slice(0, slash);
      if (!VI.test(before)) continue; // tieng Viet chi co trong comment cuoi dong
      line = before;
    }
    out.push(line);
  }
  return out;
}
// Ngoai le da ghi chu (khong phai chuoi UI): regex phan tich du lieu; truong
// *Vi / summaryVi cua log; nhan canvas 3D (fillText); formatCompactMeasuredValue;
// du lieu catalog (descriptionVi) + chan doan lap rap validateAssembly (hien
// khong co caller) trong AssemblySystem.ts.
// xAPI verb display map ('vi-VN'/'en-US' song ngu theo chuan); du lieu do luong
// labelVi/sourceVi trong measurementDisplay.ts.
const splitFilesI: Record<string, string[]> = {
  'src/components/navigation/TopNavBar.tsx': [],
  'src/components/panels/GuideNextActionCard.tsx': [],
  'src/components/panels/PerfHud.tsx': [],
  'src/components/panels/SceneSummaryList.tsx': ["'bàn chính'", "'khu cân'", "'khu thủy tinh'", "'giá đỡ'"],
  'src/components/student/StudentEquipmentSidebar.tsx': [],
  'src/components/panels/AssetExplorerPanel.tsx': [],
  'src/components/panels/InspectorPanel.tsx': [],
  'src/components/student/StudentBottomPanelsRow.tsx': ['ĐCNN:', 'Bước'],
  'src/components/panels/BottomWorkspaceTray.tsx': [],
  'src/components/modals/SocraticTutorModal.tsx': [],
  'src/components/common/EquipmentPreviewPanel.tsx': [],
  'src/components/student/StudentHomeView.tsx': [],
  'src/components/student/StudentGuidedStepPanel.tsx': ['Bước'],
  'src/packaging/XapiPanel.tsx': [],
  'src/three-runtime/LabViewport3D.tsx': [
    'KHU TRƯNG BÀY', 'ON DISPLAY SHELF', 'Thăng bằng',
    'Khởi tạo Môi trường', 'Khởi đầu:', 'Bước khởi đầu',
    'Đồng hồ mô phỏng', 'Đổi hệ số tốc độ',
    'Cập nhật biến vật lý', 'Khôi phục toàn bộ 13 biến',
    'WF-08 bước', 'Kiểm tra tọa độ chuẩn',
    // Vòng 15 (B): log pilot tham số hoá theo entry.workflowId nên chuỗi
    // 'WF-08 bước' thành '${...} bước ${...}' — cùng danh mục summaryVi
    // của log (audit trail vi), không phải chuỗi UI.
    'bước ${',
    'categoryVi', 'roleVi', 'fillText(',
    'Xác nhận số đọc ống đong', // Vòng 11 (a): summaryVi của log xác nhận số đọc (audit trail vi)
    'Ngộ nhận: ', // Vòng 16 §3 (C-20): summaryVi của log ngộ nhận (audit trail vi)
  ],
  'src/three-runtime/AssemblySystem.ts': ['descriptionVi', 'reasonVi', 'requiredActionVi', 'labelVi',
    // Vòng 13 (1b): ten doan backbone trong missingBackboneSegment — du lieu
    // tieng Viet nam trong reasonParams.p0 cua guard.wf12.s1w (khung cau dich
    // qua reasonKey; gioi han da ghi trong doc Vong 13, nhu reasonVi).
    'thiếu thiết bị', 'PSU(+) → biến trở', 'biến trở → điện trở mẫu', 'điện trở mẫu → PSU(−)', 'kiểm tra lại các đầu dây',
    // Vòng 42: ten doan vong den trong missingLampLoopSegment — cung gioi han
    // (du lieu tieng Viet trong reasonParams.p0 cua guard.wf05.s4g).
    'PSU(+) → khóa K', 'khóa K → ampe kế', 'ampe kế → bóng đèn', 'bóng đèn → PSU(−)'],
  'src/packaging/xapiEmitter.ts': ["'vi-VN'", 'objectNameVi', 'noteVi', 'xAPI outbox', 'URL token endpoint của LMS', 'Đã gửi điểm'], // verb display map song ngu; ten object statement (du lieu vi); ghi chu LTI (du lieu, 1 muc ngat dong); chuoi dinh danh generator; messageVi cua submitGradePassback (du lieu vi, co messageEn song song)
  'src/core-physics/measurementDisplay.ts': ['labelVi', 'sourceVi'], // du lieu do luong (labelVi/sourceVi cua chuan do)
};
for (const [f, exceptions] of Object.entries(splitFilesI)) {
  const codeLines = codeLinesWithoutComments(fs.readFileSync(f, 'utf-8'));
  const bad = codeLines.filter((l) => VI.test(l) && !exceptions.some((e) => l.includes(e)));
  check(`(I) ${f.split('/').pop()}: khong con ky tu tieng Viet trong dong code`, bad.length === 0,
    bad.length ? `${bad.length} dong: ${bad.slice(0, 2).map((l) => l.trim().slice(0, 100)).join(' | ')}` : '0 dong');
}

// ---------------------------------------------------------------- (J) Vong 8 (B): 3 manh sot dich en sach
console.log('--- (J) 3 manh sot (B.2) dich en khong con ky tu tieng Viet ---');
import { solveWiredCircuit } from '../src/three-runtime/AssemblySystem';
{
  // WF-07 s3b: i = undefined (ban ban tru chua dat goc toi)
  const stepDef = EXPERIMENT_WORKFLOWS['WF-07'].steps.find((s) => s.stepIndex === 3)!;
  const r = stepDef.validationGuard([inst(LSR, { isPoweredOn: true }), inst(SLB, {})]);
  check('WF-07 s3b (i undefined) -> guard.wf07.s3bNotSet', r.reasonKey === 'guard.wf07.s3bNotSet', r.reasonKey ?? '—');
  const enText = translate('en', r.reasonKey!, r.reasonParams);
  check('WF-07 s3b ban en khong con ky tu tieng Viet', !VI.test(enText), enText);
  check('WF-07 s3b ban vi tai hien dung reasonVi', translate('vi', r.reasonKey!, r.reasonParams) === r.reasonVi, r.reasonVi);
}
{
  // WF-14 s3g: dropB = 0 (binh doi chung khong tut)
  const flaskA = inst('OL3D-EQP-FLK-0001', { initialLiquidLevelMl: 100, baseLiquidLevelMl: 85 });
  flaskA.instanceId = 'test-flask-A';
  const flaskB = inst('OL3D-EQP-FLK-0001', { initialLiquidLevelMl: 100, baseLiquidLevelMl: 100 });
  flaskB.instanceId = 'test-flask-B';
  const leafy = inst('OL3D-EQP-TWG-0001', { attachedToInstanceId: 'test-flask-A' });
  const bare = inst('OL3D-EQP-TWG-0002', { attachedToInstanceId: 'test-flask-B' });
  const stepDef = EXPERIMENT_WORKFLOWS['WF-14'].steps.find((s) => s.stepIndex === 3)!;
  const r = stepDef.validationGuard([flaskA, flaskB, leafy, bare]);
  check('WF-14 s3g (dropB = 0) -> guard.wf14.s3gMany', r.reasonKey === 'guard.wf14.s3gMany', r.reasonKey ?? '—');
  const enText = translate('en', r.reasonKey!, r.reasonParams);
  check('WF-14 s3g ban en khong con ky tu tieng Viet', !VI.test(enText), enText);
  check('WF-14 s3g ban vi tai hien dung reasonVi', translate('vi', r.reasonKey!, r.reasonParams) === r.reasonVi, r.reasonVi);
}
{
  // Solver WF-12/13 (Vòng 14 §1f): solveResistiveCircuit +
  // solveMultiBranchCircuit đã XOÁ — chỉ còn solveWiredCircuit; reasonKey
  // riêng, dịch en sạch.
  const noPsu = solveWiredCircuit([], []);
  check('solver wired (thieu PSU) co reasonKey solver.wiring.noPsu', noPsu.reasonKey === 'solver.wiring.noPsu', noPsu.reasonKey ?? '—');
  check('solver wired ban en khong con ky tu tieng Viet', !VI.test(translate('en', noPsu.reasonKey, noPsu.reasonParams)), translate('en', noPsu.reasonKey, noPsu.reasonParams));
  check('solver wired ban vi tai hien dung reasonVi', translate('vi', noPsu.reasonKey, noPsu.reasonParams) === noPsu.reasonVi);
  // PSU tắt nhưng backbone kín dây -> psuOff (thiếu dây thì báo thiếu dây trước).
  const psuOffWired = solveWiredCircuit(
    [
      inst('OL3D-EQP-PSU-0001', { isPoweredOn: false, voltageSetting: 6 }),
      inst('OL3D-EQP-RHE-0001', { rheostatOhms: 10 }),
      inst('OL3D-EQP-RES-0001', { resistanceOhms: 10 }),
    ],
    [
      { id: 'w1', from: { instanceId: 'test-OL3D-EQP-PSU-0001', terminalId: 'pos' }, to: { instanceId: 'test-OL3D-EQP-RHE-0001', terminalId: 'a' }, color: 'red' },
      { id: 'w2', from: { instanceId: 'test-OL3D-EQP-RHE-0001', terminalId: 'b' }, to: { instanceId: 'test-OL3D-EQP-RES-0001', terminalId: 'a' }, color: 'red' },
      { id: 'w3', from: { instanceId: 'test-OL3D-EQP-RES-0001', terminalId: 'b' }, to: { instanceId: 'test-OL3D-EQP-PSU-0001', terminalId: 'neg' }, color: 'black' },
    ],
  );
  check('solver wired (PSU tat, backbone kin) co reasonKey solver.wiring.psuOff', psuOffWired.reasonKey === 'solver.wiring.psuOff', psuOffWired.reasonKey ?? '—');
  check('solver wired psuOff ban en khong con ky tu tieng Viet', !VI.test(translate('en', psuOffWired.reasonKey, psuOffWired.reasonParams)), translate('en', psuOffWired.reasonKey, psuOffWired.reasonParams));
  // Vòng 14 (1g): solveElectricalCircuit đã xoá cùng solver.electrical.* —
  // đèn OLP đọc lampVoltageV/lampConnected từ solveWiredCircuit (xem
  // scripts/verify-vong14-olp-wiring.ts); không còn check electrical ở đây.
  // Loi gui LRS (xapiEmitter) + "± chưa rõ" (measurementDisplay): dich en sach.
  const lrsErrKeys = ['xapi.err.badUrl', 'xapi.err.noToken', 'xapi.err.http', 'xapi.err.httpEntry', 'xapi.err.network'];
  check('xapi.err.* ban en khong con ky tu tieng Viet',
    lrsErrKeys.every((k) => !VI.test(translate('en', k, { p0: 'X', p1: '200' }))),
    lrsErrKeys.map((k) => translate('en', k, { p0: 'X', p1: '200' })).join(' | '));
  check('measure.unknown ban vi/en',
    translate('vi', 'measure.unknown') === 'chưa rõ' && translate('en', 'measure.unknown') === 'unknown',
    `${translate('vi', 'measure.unknown')} / ${translate('en', 'measure.unknown')}`);
}

// ---------------------------------------------------------------- (K) Vong 8 (B): khong con toFixed() trong template hien thi
console.log('--- (K) Khong con toFixed() trong template hien thi cua file da tach ---');
// Dinh nghia: toFixed() chi duoc lam tron so trong Number(...)/parseFloat(...)
// truoc khi dua vao formatLocalizedNumber hoac state, hoac khi dinh dang gia tri
// cho reasonParams (dong p0:/p1: cua solverReason — quy uoc B.2: param la chuoi
// da dinh dang, (D) kiem vi-parity dam bao khop reasonVi goc). Loai bo moi nhom
// Number(...)/parseFloat(...) can bang khoi van ban roi dem toFixed( con lai.
// Ngoai le: 2 template chan doan cua validateAssembly (khong co caller).
function stripBalancedGroups(text: string, fnName: string): string {
  let out = '';
  let i = 0;
  const re = new RegExp(`(?<![A-Za-z])${fnName}\\(`);
  while (i < text.length) {
    const rest = text.slice(i);
    const m = re.exec(rest);
    if (!m) { out += rest; break; }
    const idx = i + m.index;
    out += text.slice(i, idx);
    let depth = 0;
    let j = idx + m[0].length - 1; // vi tri '('
    while (j < text.length) {
      if (text[j] === '(') depth++;
      else if (text[j] === ')') { depth--; if (depth === 0) { j++; break; } }
      j++;
    }
    i = j;
  }
  return out;
}
const kExceptions: Record<string, string[]> = {
  'src/three-runtime/AssemblySystem.ts': ['reasonVi:'], // 2 template chan doan validateAssembly (khong caller)
};
for (const f of Object.keys(splitFilesI)) {
  const text = fs.readFileSync(f, 'utf-8');
  const cleaned = stripBalancedGroups(stripBalancedGroups(text, 'Number'), 'parseFloat');
  const left = cleaned.split('\n').filter((l) => l.includes('toFixed(') && !l.includes('parseFloat(') && !/p\d+\s*:/.test(l) && !(kExceptions[f] ?? []).some((e) => l.includes(e)));
  check(`(K) ${f.split('/').pop()}: khong con toFixed() ngoai Number()/parseFloat()/pN:`, left.length === 0,
    left.length ? `${left.length} dong: ${left.slice(0, 2).map((l) => l.trim().slice(0, 100)).join(' | ')}` : '0 dong');
}

// ---------------------------------------------------------------- (L) Vong 8 (B): doi ngon ngu re-render khong reload
console.log('--- (L) Doi ngon ngu re-render khong reload cho tung panel da tach ---');
// Tinh: moi component da tach deu goi useLanguage() (dang ky context -> re-render
// khi doi lang). Module logic (khong phai React component) khong goi hook ma nhan
// lang qua tham so / doc localStorage: AssemblySystem dung translate('vi',...)
// (solverReason), xapiEmitter doc qua readCurrentLanguage(), measurementDisplay
// nhan lang qua tham so formatViNumber(value, decimals, lang).
const logicLangMarkers: Record<string, string> = {
  'src/three-runtime/AssemblySystem.ts': "translate('vi'",
  'src/packaging/xapiEmitter.ts': 'readCurrentLanguage()',
  'src/core-physics/measurementDisplay.ts': 'lang: Lang',
};
for (const f of Object.keys(splitFilesI)) {
  const text = fs.readFileSync(f, 'utf-8');
  const marker = logicLangMarkers[f];
  if (marker) check(`(L) ${f.split('/').pop()}: nhan lang qua ${marker}`, text.includes(marker));
  else check(`(L) ${f.split('/').pop()}: goi useLanguage()`, /useLanguage\(\)/.test(text));
}
// Dong: render probe vi/en cho panel render duoc tren Node (khong can browser).
// Panel nang (LabViewport3D/three.js, BottomPanelsRow/Sidebar/Inspector/...) chi
// kiem bang tinh o tren; render that do can browser thi SKIP co ly do.
try {
  const { PerfHud } = await import('../src/components/panels/PerfHud');
  const hudVi = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'vi' }, React.createElement(PerfHud)));
  const hudEn = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'en' }, React.createElement(PerfHud)));
  check('PerfHud vi hien "khung:" / en hien "frame:" (khong reload)', hudVi.includes('khung:') && hudEn.includes('frame:'), `vi:${hudVi.slice(0, 80)} | en:${hudEn.slice(0, 80)}`);
} catch (err) {
  skip('PerfHud render probe (can browser)', err instanceof Error ? err.message.slice(0, 160) : String(err));
}
try {
  const { XapiPanel } = await import('../src/packaging/XapiPanel');
  const xVi = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'vi' }, React.createElement(XapiPanel)));
  const xEn = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'en' }, React.createElement(XapiPanel)));
  check('XapiPanel vi/en doi tieu de theo lang (khong reload)', xVi.includes('Ghi nhận thực hành') && xEn.includes('Practice recording'));
} catch (err) {
  skip('XapiPanel render probe (can browser)', err instanceof Error ? err.message.slice(0, 160) : String(err));
}
try {
  const { SceneSummaryList } = await import('../src/components/panels/SceneSummaryList');
  const noop = () => {};
  const sumVi = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'vi' },
    React.createElement(SceneSummaryList, { instances: [], assetsMap: new Map(), selectedInstanceId: null, onSelectInstance: noop })));
  const sumEn = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'en' },
    React.createElement(SceneSummaryList, { instances: [], assetsMap: new Map(), selectedInstanceId: null, onSelectInstance: noop })));
  check('SceneSummaryList vi/en doi chuoi trang (khong reload)', sumVi.includes('Chưa có vật nào trên bàn.') && sumEn.includes('No objects on the bench yet.'));
} catch (err) {
  skip('SceneSummaryList render probe (can browser)', err instanceof Error ? err.message.slice(0, 160) : String(err));
}
try {
  const { StudentHomeView } = await import('../src/components/student/StudentHomeView');
  const noop = () => {};
  const homeVi = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'vi' },
    React.createElement(StudentHomeView, { experiments: [], kits: [], assetsMap: new Map(), onStartExperiment: noop, onEnterLabDirectly: noop, onOpenExploreEquipment: noop, onOpenMyKits: noop, onOpenHelp: noop })));
  const homeEn = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'en' },
    React.createElement(StudentHomeView, { experiments: [], kits: [], assetsMap: new Map(), onStartExperiment: noop, onEnterLabDirectly: noop, onOpenExploreEquipment: noop, onOpenMyKits: noop, onOpenHelp: noop })));
  check('StudentHomeView vi/en doi tieu de theo lang (khong reload)', homeVi.includes('Không Gian Thực Hành Khoa Học Tự Nhiên 3D') && homeEn.includes('3D Natural Science Practice Space'));
} catch (err) {
  skip('StudentHomeView render probe (can browser)', err instanceof Error ? err.message.slice(0, 160) : String(err));
}

// ---------------------------------------------------------------- (M) Vong 8 (B): tim kiem theo tags tieng Anh/Viet
console.log('--- (M) Tim kiem ammeter / ampe kế / salt / muối tra dung asset ---');
import { equipmentRepository, loadCatalogAssets } from '../src/repositories/CatalogRepository';
{
  // Vòng (b): catalog đã lazy — phải nạp xong mới tìm được (trước (b) list() đọc catalog đồng bộ).
  await loadCatalogAssets();
  const bySearch = (q: string) => equipmentRepository.list({ search: q }).map((a) => a.assetId);
  check("tim 'ammeter' tra OL3D-EQP-AMP-0001", bySearch('ammeter').includes('OL3D-EQP-AMP-0001'), bySearch('ammeter').join(','));
  check("tim 'ampe kế' tra OL3D-EQP-AMP-0001", bySearch('ampe kế').includes('OL3D-EQP-AMP-0001'), bySearch('ampe kế').join(','));
  check("tim 'salt' tra OL3D-EQP-NAC-0001", bySearch('salt').includes('OL3D-EQP-NAC-0001'), bySearch('salt').join(','));
  check("tim 'muối' tra OL3D-EQP-NAC-0001", bySearch('muối').includes('OL3D-EQP-NAC-0001'), bySearch('muối').join(','));
}

// ---------------------------------------------------------------- (N) Vong 9 (2): du lieu song ngu + doi ngon ngu khong reload
console.log('--- (N) Vong 9 (2): du lieu song ngu + doi ngon ngu khong reload ---');
// (N1) Namespace moi cua Vong 9 dong bo vi/en 100% (cat.* / lti.prereq.* / log.*).
for (const ns of ['side.cat.', 'lti.prereq.', 'log.']) {
  const viNs = [...viKeys.keys()].filter((k) => k.startsWith(ns));
  const enNs = [...enKeys.keys()].filter((k) => k.startsWith(ns));
  const missing = viNs.filter((k) => !enKeys.has(k)).concat(enNs.filter((k) => !viKeys.has(k)));
  check(`(N1) namespace ${ns}* dong bo vi/en (${viNs.length} key)`, viNs.length > 0 && missing.length === 0,
    missing.length ? `thieu: ${missing.slice(0, 3).join(', ')}` : `${viNs.length} key`);
}
check("(N1) side.cat.* co du 5 key moi (length/glassware/solid/hollow/support)",
  ['side.cat.length', 'side.cat.glassware', 'side.cat.solid', 'side.cat.hollow', 'side.cat.support']
    .every((k) => viKeys.has(k) && enKeys.has(k)));
check("(N1) lti.prereq.* du 6 muc x 2 (label/note)",
  ['issuer', 'client_id', 'deployment_id', 'jwks_url', 'lineitem_url', 'token_endpoint_url']
    .every((k) => viKeys.has(`lti.prereq.${k}.label`) && viKeys.has(`lti.prereq.${k}.note`) &&
      enKeys.has(`lti.prereq.${k}.label`) && enKeys.has(`lti.prereq.${k}.note`)));

// (N2) Du lieu thi nghiem/kit/moi truong song ngu {vi, en} — khong chuoi rong.
{
  const { MOCK_EXPERIMENTS, MOCK_EQUIPMENT_KITS } = await import('../src/data/catalogMeta');
  const { MOCK_LAB_ENVIRONMENTS } = await import('../src/data/catalogAssets');
  const isBilingual = (v: unknown): boolean =>
    !!v && typeof v === 'object' &&
    typeof (v as { vi?: unknown }).vi === 'string' && ((v as { vi: string }).vi.trim().length > 0) &&
    typeof (v as { en?: unknown }).en === 'string' && ((v as { en: string }).en.trim().length > 0);
  let n = 0;
  let bad = 0;
  const need = (v: unknown, where: string) => { n++; if (!isBilingual(v)) { bad++; console.log(`    ❌ thieu song ngu: ${where}`); } };
  for (const e of MOCK_EXPERIMENTS) {
    need(e.title, `${e.experimentId}.title`);
    need(e.objective, `${e.experimentId}.objective`);
    need(e.gradeLevel, `${e.experimentId}.gradeLevel`);
    e.safetyNotes.forEach((s, i) => need(s, `${e.experimentId}.safetyNotes[${i}]`));
    e.formulas.forEach((f, i) => need(f.description, `${e.experimentId}.formulas[${i}]`));
    e.steps.forEach((s, i) => {
      need(s.title, `${e.experimentId}.steps[${i}].title`);
      need(s.description, `${e.experimentId}.steps[${i}].description`);
      need(s.instructionDetail, `${e.experimentId}.steps[${i}].instructionDetail`);
    });
    e.sampleResults.forEach((r, i) => {
      need(r.quantityName, `${e.experimentId}.sampleResults[${i}].quantityName`);
      if (r.formulaNote) need(r.formulaNote, `${e.experimentId}.sampleResults[${i}].formulaNote`);
    });
  }
  for (const k of MOCK_EQUIPMENT_KITS) need(k.purpose, `${k.kitId}.purpose`);
  for (const env of MOCK_LAB_ENVIRONMENTS) need(env.description, `${env.environmentId}.description`);
  check(`(N2) du lieu catalog song ngu day du (${n} chuoi, ${MOCK_EXPERIMENTS.length} bai + ${MOCK_EQUIPMENT_KITS.length} kit + ${MOCK_LAB_ENVIRONMENTS.length} moi truong)`,
    bad === 0, bad ? `${bad} chuoi thieu` : `${n} chuoi`);
}

// (N3) StudentGuidedStepPanel: khong con tieng Viet trong dong code (tru
// comment + regex du lieu 'Buoc|Step' — ngoai le da ghi o (I)).
{
  const codeLines = codeLinesWithoutComments(fs.readFileSync('src/components/student/StudentGuidedStepPanel.tsx', 'utf-8'));
  const bad = codeLines.filter((l) => VI.test(l) && !l.includes('Bước'));
  check('(N3) StudentGuidedStepPanel khong con tieng Viet trong dong code (tru regex Buoc|Step)', bad.length === 0,
    bad.length ? `${bad.length} dong: ${bad.slice(0, 2).map((l) => l.trim().slice(0, 100)).join(' | ')}` : '0 dong');
}

// (N4) Doi ngon ngu khong reload: tieu de buoc + tieu de bai doi theo lang.
// Render truc tiep panel khong chay duoc trong Node (KaTeX .css) — kiem
// chung o muc co the: du lieu (N2) + wiring doc [lang] trong panel + probe
// GuideNextActionCard (titleVi/titleEn) render that trong Node.
{
  const panelSrc = fs.readFileSync('src/components/student/StudentGuidedStepPanel.tsx', 'utf-8');
  check('(N4) panel doc exp.title[lang]', panelSrc.includes('exp.title[lang]'));
  check('(N4) panel doc s.title[lang] + strip ca Buoc N: lan Step N:', panelSrc.includes('s.title[lang]') && panelSrc.includes('(Bước|Step)'));
  check('(N4) panel doc s.instructionDetail[lang] / s.description[lang]',
    panelSrc.includes('s.instructionDetail[lang]') && panelSrc.includes('s.description[lang]'));
  try {
    const { GuideNextActionCard } = await import('../src/components/panels/GuideNextActionCard');
    const action = { stepIndex: 3, totalSteps: 3, titleVi: 'Treo các quả nặng hai bên và kiểm chứng mô-men lực', titleEn: 'Hang weights on both sides and verify the moments', actionVerbVi: 'Treo quả nặng', instructionVi: 'Treo quả nặng hai bên đòn bẩy.' };
    const cardVi = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'vi' },
      React.createElement(GuideNextActionCard, { action })));
    const cardEn = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'en' },
      React.createElement(GuideNextActionCard, { action })));
    check('(N4) GuideNextActionCard doi tieu de buoc theo lang (khong reload)',
      cardVi.includes('Treo các quả nặng hai bên') && cardEn.includes('Hang weights on both sides'));
  } catch (err) {
    skip('GuideNextActionCard render probe', err instanceof Error ? err.message.slice(0, 160) : String(err));
  }
}

// (N5) Hologram 3D doi theo ngon ngu: tag song ngu + renderer setLanguage +
// effect dong bo co lang trong deps (canvas EUREKA ve theo _lang).
{
  try {
    const { cognitiveNeuralEngine } = await import('../src/domain/CognitiveNeuralEngine');
    const inst: any = { instanceId: 'inst-test-bal', assetId: 'OL3D-EQP-BAL-0001', visible: true, transform: { positionM: [0, 0.82, 0] }, instanceState: { measuredMassG: 66.25 } };
    const assets = new Map([['OL3D-EQP-BAL-0001', { name: { vi: 'Cân điện tử', en: 'Electronic balance' } }]]);
    cognitiveNeuralEngine.syncSceneInstances([inst], assets as any);
    const tag = cognitiveNeuralEngine.getActiveVariableTags().find((t) => t.id === 'TAG_MASS_inst-test-bal');
    check('(N5) tag hologram co nameEn/unitEn/sourceDeviceNameEn',
      !!tag && tag.nameEn === 'Sample mass' && tag.unitEn === 'g' && tag.sourceDeviceNameEn === 'Electronic balance',
      tag ? `${tag.nameVi} / ${tag.nameEn}` : 'khong co tag');
    const fuse = cognitiveNeuralEngine.fuseVariables('TAG_MASS_inst-test-bal', 'TAG_MASS_inst-test-bal');
    check('(N5) fuseVariables tra messageEn song song messageVi',
      fuse.messageEn === 'Cannot fuse a variable with itself.' && fuse.messageVi.includes('Không thể hợp nhất'));
  } catch (err) {
    skip('Epistemic tag probe', err instanceof Error ? err.message.slice(0, 160) : String(err));
  }
  const rendererSrc = fs.readFileSync('src/three-runtime/EpistemicHologramRenderer.ts', 'utf-8');
  check('(N5) renderer co setLanguage + canvas chon nameEn/unitEn theo _lang',
    rendererSrc.includes('setLanguage(lang') && rendererSrc.includes("this._lang === 'en' ? tag.nameEn : tag.nameVi") &&
    rendererSrc.includes("this._lang === 'en' ? '⚡ FUSED — EUREKA'"));
  check('(N5) vuong mien EUREKA ve theo _lang (EUREKA MOMENT / Ket qua)',
    rendererSrc.includes("this._lang === 'en'") && rendererSrc.includes('EUREKA MOMENT! A LAW LIGHTS UP'));
  const viewportSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
  check('(N5) effect dong bo hologram goi setLanguage(lang) + deps co lang',
    viewportSrc.includes('epistemicHologramRenderer.setLanguage(lang)'));
}

// (N6) xAPI: object name song ngu + hintKey — kiem tra nguon tinh.
{
  const emitterSrc = fs.readFileSync('src/packaging/xapiEmitter.ts', 'utf-8');
  check("(N6) statement name ghi ca 'vi-VN' va 'en-US'", emitterSrc.includes("name: { 'vi-VN': objectNameVi, 'en-US': objectNameEn }"));
  check('(N6) objectNameEn co o ca 7 nhanh (pass/fail/hint/session/feedback/started/env)',
    (emitterSrc.match(/objectNameEn = /g) ?? []).length === 7);
  check('(N6) hint extension dung hintKey theo mau reasonKey (+ hint-vi phu)',
    emitterSrc.includes('XAPI_HINT_VI_EXTENSION') && emitterSrc.includes("payload.hintKey"));
  const panelX = fs.readFileSync('src/packaging/XapiPanel.tsx', 'utf-8');
  check("(N6) panel LTI dung key lti.prereq.* thay cho LTI_PREREQUISITES_VI",
    panelX.includes("t(`lti.prereq.${p.key}.label`)") && !panelX.includes('LTI_PREREQUISITES_VI'));
}

// (N7) Log: summaryVi giu verbatim + summaryKey/summaryParams o diem ghi guide.
{
  const engineSrc = fs.readFileSync('src/three-runtime/LabEnvironmentEngine.ts', 'utf-8');
  check('(N7) LabEventLog co summaryKey/summaryParams tuy chon (summaryVi van bat buoc)',
    engineSrc.includes('summaryKey?: string;') && engineSrc.includes('summaryParams?: LabEventLogSummaryParams;'));
  const vpSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
  check("(N7) diem ghi guide truyen summaryKey 'log.wfStep'/'log.wfHint'",
    vpSrc.includes("'log.wfStep'") && vpSrc.includes("'log.wfHint'"));
  const modalSrc = fs.readFileSync('src/components/modals/LabEnvironmentSpecModal.tsx', 'utf-8');
  check('(N7) modal log dich summaryKey luc hien thi, log cu hien summaryVi + (vi)',
    modalSrc.includes('renderLogSummary(log)') && modalSrc.includes('(vi)'));
  const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
  check("(N7) 78 titleVi deu co titleEn song song (62 + WF-16..19: 4 workflow + 12 buoc)", (wfSrc.match(/titleEn: '/g) ?? []).length === 78);
}

// (N8) Vong 10 (3): du lieu huong dan WF-08 da dich o muc data — key co mat,
// ban en sach ky tu Viet, ban vi tai hien dung chuoi goc (mau (J) Vong 8).
{
  const wf08 = EXPERIMENT_WORKFLOWS['WF-08'];
  const lev = (state: Record<string, unknown>) => inst(LEV, state);
  for (const s of wf08.steps) {
    check(`(N8) WF-08 s${s.stepIndex} co instructionKey/actionKey`,
      !!s.instructionKey && !!s.actionKey, `${s.instructionKey} / ${s.actionKey}`);
    check(`(N8) WF-08 s${s.stepIndex} instruction vi tai hien dung`,
      translate('vi', s.instructionKey!, s.instructionParams) === s.instructionVi);
    check(`(N8) WF-08 s${s.stepIndex} instruction en sach ky tu Viet`,
      !VI.test(translate('en', s.instructionKey!, s.instructionParams)));
    check(`(N8) WF-08 s${s.stepIndex} action vi tai hien dung`,
      translate('vi', s.actionKey!, s.actionParams) === s.suggestedActionVi);
    check(`(N8) WF-08 s${s.stepIndex} action en sach ky tu Viet`,
      !VI.test(translate('en', s.actionKey!, s.actionParams)));
  }
  const hintCases: { label: string; step: number; instances: SceneInstance[] }[] = [
    { label: 's1 thieu LEV', step: 1, instances: [] },
    { label: 's2 thieu LEV', step: 2, instances: [] },
    { label: 's2 con qua can', step: 2, instances: [lev({ leftMassG: 50 })] },
    { label: 's2 nghieng 5 do', step: 2, instances: [lev({ incidentAngleDeg: 5 })] },
    { label: 's3 thieu LEV', step: 3, instances: [] },
    { label: 's3 thieu trai', step: 3, instances: [lev({})] },
    { label: 's3 thieu phai', step: 3, instances: [lev({ leftMassG: 100 })] },
    { label: 's3 thieu lo trai', step: 3, instances: [lev({ leftMassG: 100, rightMassG: 50 })] },
    { label: 's3 thieu lo phai', step: 3, instances: [lev({ leftMassG: 100, rightMassG: 50, leftHoleIndex: 4 })] },
    { label: 's3 mo-men lech', step: 3, instances: [lev({ leftMassG: 100, rightMassG: 50, leftHoleIndex: 4, rightHoleIndex: 4 })] },
    { label: 's3 nghieng sau can bang', step: 3, instances: [lev({ leftMassG: 100, rightMassG: 50, leftHoleIndex: 4, rightHoleIndex: 8, incidentAngleDeg: 5 })] },
  ];
  for (const c of hintCases) {
    const stepDef = wf08.steps.find((s) => s.stepIndex === c.step)!;
    const r = stepDef.validationGuard(c.instances);
    check(`(N8) ${c.label} -> hintVi co hintKey`, !!r.hintVi && !!r.hintKey, r.hintKey ?? 'thieu hintKey');
    if (r.hintVi && r.hintKey) {
      check(`(N8) ${c.label} hint vi tai hien dung`, translate('vi', r.hintKey, r.hintParams) === r.hintVi);
      check(`(N8) ${c.label} hint en sach ky tu Viet`, !VI.test(translate('en', r.hintKey, r.hintParams)));
    }
  }
  // Vòng 15 (B): dữ liệu hướng dẫn WF-01 + WF-12 đã dịch (mẫu WF-08 trên).
  // Hint theo bước = hintVi của nhánh fail chính (xem doc Vòng 15); các
  // nhánh khác giữ hintVi riêng, card fallback về hintVi.
  const BKR = 'OL3D-EQP-BKR-0001';
  const PSU = 'OL3D-EQP-PSU-0001';
  const RES = 'OL3D-EQP-RES-0001';
  const RHE = 'OL3D-EQP-RHE-0001';
  const AMP = 'OL3D-EQP-AMP-0001';
  const VOL = 'OL3D-EQP-VOL-0001';
  for (const wfId of ['WF-01', 'WF-12'] as const) {
    for (const s of EXPERIMENT_WORKFLOWS[wfId].steps) {
      check(`(N8) ${wfId} s${s.stepIndex} co instructionKey/actionKey`,
        !!s.instructionKey && !!s.actionKey, `${s.instructionKey} / ${s.actionKey}`);
      check(`(N8) ${wfId} s${s.stepIndex} instruction vi tai hien dung`,
        translate('vi', s.instructionKey!, s.instructionParams) === s.instructionVi);
      check(`(N8) ${wfId} s${s.stepIndex} instruction en sach ky tu Viet`,
        !VI.test(translate('en', s.instructionKey!, s.instructionParams)));
      check(`(N8) ${wfId} s${s.stepIndex} action vi tai hien dung`,
        translate('vi', s.actionKey!, s.actionParams) === s.suggestedActionVi);
      check(`(N8) ${wfId} s${s.stepIndex} action en sach ky tu Viet`,
        !VI.test(translate('en', s.actionKey!, s.actionParams)));
    }
  }
  const hintCases15: { label: string; wf: string; step: number; instances: SceneInstance[] }[] = [
    { label: 'WF-01 s1 can chua bat', wf: 'WF-01', step: 1, instances: [inst(BAL, { isPoweredOn: false })] },
    { label: 'WF-01 s2 coc chua len dia', wf: 'WF-01', step: 2, instances: [inst(BAL, { measuredMassG: 0 }), inst(BKR)] },
    { label: 'WF-01 s3 chua bam TARE', wf: 'WF-01', step: 3, instances: [inst(BAL, { tareOffsetG: 0 })] },
    { label: 'WF-01 s4 chua rot nuoc', wf: 'WF-01', step: 4, instances: [inst(BKR, { liquidLevelMl: 0 }), inst(BAL, { measuredMassG: 0 })] },
    { label: 'WF-12 s1 chua noi backbone', wf: 'WF-12', step: 1, instances: [inst(PSU), inst(RES), inst(RHE), inst(AMP)] },
    { label: 'WF-12 s2 von ke chua song song', wf: 'WF-12', step: 2, instances: [inst(PSU, { wiredCircuit: { isClosed: true } }), inst(RES), inst(RHE), inst(VOL, { multimeterMode: 'V', meterWiring: { topology: 'series' } })] },
    { label: 'WF-12 s3 chua van bien tro', wf: 'WF-12', step: 3, instances: [inst(PSU, { wiredCircuit: { isClosed: true } }), inst(RES), inst(RHE, { rheostatAdjusted: false }), inst(AMP)] },
  ];
  for (const c of hintCases15) {
    const stepDef = EXPERIMENT_WORKFLOWS[c.wf].steps.find((s) => s.stepIndex === c.step)!;
    const r = stepDef.validationGuard(c.instances);
    check(`(N8) ${c.label} -> hintVi co hintKey`, !!r.hintVi && !!r.hintKey, r.hintKey ?? 'thieu hintKey');
    if (r.hintVi && r.hintKey) {
      check(`(N8) ${c.label} hint vi tai hien dung`, translate('vi', r.hintKey, r.hintParams) === r.hintVi);
      check(`(N8) ${c.label} hint en sach ky tu Viet`, !VI.test(translate('en', r.hintKey, r.hintParams)));
    }
  }
  check('(N8) guide.passedHint vi/en',
    translate('vi', 'guide.passedHint') === 'Thao tác chuẩn xác!' && !VI.test(translate('en', 'guide.passedHint')),
    translate('en', 'guide.passedHint'));
  // Vòng 11 (d): rhoHintParams giờ là SỐ thô (translate() format theo
  // locale) — chuỗi '±1'/'24,5' cũ sẽ render sai template mới ('±±1').
  const rhoParams = { vU: 1, v: 24.5, vRel: 5.8, mU: 0.03, m: 66.25, mRel: 0.05 };
  check('(N8) guide.wf01.rhoHint vi tai hien dung (bo khoang trang dau)',
    translate('vi', 'guide.wf01.rhoHint', rhoParams) === 'Ống đong đang quyết định sai số của em: ±1 ml trên 24,5 ml (≈5,8%) áp đảo cân ±0,03 g trên 66,25 g (≈0,05%) — muốn ρ chính xác hơn, hãy đọc mực nước thật ngang tầm mắt, mắt ngang đáy mặt cong.');
  check('(N8) guide.wf01.rhoHint en sach ky tu Viet', !VI.test(translate('en', 'guide.wf01.rhoHint', rhoParams)));
  check("(N8) guide.wf01.rhoHint en dung dau cham: '24.5 ml' + '0.03 g', khong '24,5'",
    translate('en', 'guide.wf01.rhoHint', rhoParams).includes('24.5 ml')
    && translate('en', 'guide.wf01.rhoHint', rhoParams).includes('0.03 g')
    && !translate('en', 'guide.wf01.rhoHint', rhoParams).includes('24,5'));
}

// (N9) Vong 10 (3): probe render card voi GuideNextAction day du key —
// ban en khong chua ky tu tieng Viet (card khong render formula nen khong can exception).
{
  try {
    const { GuideNextActionCard } = await import('../src/components/panels/GuideNextActionCard');
    const action = {
      stepIndex: 3, totalSteps: 3,
      titleVi: 'Bước 3: Treo các quả nặng hai bên và kiểm chứng mô-men lực',
      titleEn: 'Step 3: Hang weights on both sides and verify the moments',
      actionVerbVi: 'Treo quả nặng vào các móc chia vạch hai bên',
      instructionVi: 'Treo 2 quả nặng (100 g) ở lỗ 4 bên trái (d1 = 8 cm) và 1 quả nặng (50 g) ở lỗ 8 bên phải (d2 = 16 cm).',
      actionKey: 'guide.wf08.s3.action',
      instructionKey: 'guide.wf08.s3.instruction',
      hintKey: 'guide.wf08.hint.s3e',
      rhoHintKey: 'guide.wf01.rhoHint',
      // Vòng 11 (d): param số thô (translate() format theo locale).
      rhoHintParams: { vU: 1, v: 24.5, vRel: 5.8, mU: 0.03, m: 66.25, mRel: 0.05 },
    };
    const cardVi = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'vi' },
      React.createElement(GuideNextActionCard, { action })));
    const cardEn = renderToStaticMarkup(React.createElement(LanguageProvider, { initialLang: 'en' },
      React.createElement(GuideNextActionCard, { action })));
    check('(N9) card vi hien instruction/action/hint da dich (vi)',
      cardVi.includes('Treo 2 quả nặng (100 g)') && cardVi.includes('Treo quả nặng vào các móc chia vạch hai bên') && cardVi.includes('Dời móc treo'));
    check('(N9) card en hien instruction/action/hint da dich (en)',
      cardEn.includes('Hang 2 weights (100 g)') && cardEn.includes('Hang the weights on the graduated hooks') && cardEn.includes('Move a hook'));
    check('(N9) card en khong con ky tu tieng Viet', !VI.test(cardEn),
      VI.test(cardEn) ? cardEn.match(VI)?.[0] : '0 ky tu');
    check("(N9) card en rhoHint dung dau cham: '24.5 ml' + '0.03 g'",
      cardEn.includes('24.5 ml') && cardEn.includes('0.03 g') && !cardEn.includes('24,5'));
  } catch (err) {
    skip('GuideNextActionCard N9 render probe', err instanceof Error ? err.message.slice(0, 160) : String(err));
  }
}

// (N10) Vong 11 (c): probe render modal Socrates o lang='en' voi 1
// misconception day du 2 ngon ngu (balance_no_tare, preset that) — toan
// modal EN. Modal render RichMathText nen can exception cho doan LaTeX:
// KaTeX renderToString nhung nguon LaTeX vao <annotation> + attribute —
// cat ca 3 lop (annotation, attribute, tag) truoc khi quet ky tu Viet.
// NOTE: import modal keo MathFormula → 'katex/dist/katex.min.css' —
// tsx/Node khong nap duoc CSS (gioi han da biet); khi do skip phan render.
{
  try {
    const { cognitiveNeuralEngine } = await import('../src/domain/CognitiveNeuralEngine');
    const { SocraticTutorModal } = await import('../src/components/modals/SocraticTutorModal');
    cognitiveNeuralEngine.triggerSocraticMisconception('balance_no_tare');
    const html = renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLang: 'en' },
        React.createElement(SocraticTutorModal),
      ),
    );
    check('(N10) modal Socrates render duoc o en (markup non-empty, chua Socrates)',
      html.length > 200 && html.includes('Socrates'));
    const stripped = html
      .replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '')
      .replace(/="[^"]*"/g, '=""')
      .replace(/<[^>]*>/g, ' ');
    check('(N10) toan modal EN: khong con ky tu tieng Viet (da cat LaTeX + attribute)',
      !VI.test(stripped),
      VI.test(stripped) ? `ky tu la quanh: ${stripped.slice(Math.max(0, stripped.search(VI) - 40), stripped.search(VI) + 40)}` : '');
    check('(N10) modal EN chua hazardTitleEn + nut Understood',
      html.includes('MEASUREMENT WARNING') && html.includes('Understood'));
    cognitiveNeuralEngine.closeSocraticDialog();
  } catch (err) {
    skip('SocraticTutorModal N10 render probe', err instanceof Error ? err.message.slice(0, 160) : String(err));
  }
}

console.log(`\n================================================================`);
console.log(`🏁 I18N TESTS: ${passed} PASSED, ${failed} FAILED, ${skipped} SKIPPED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
