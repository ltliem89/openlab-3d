/**
 * VÒNG 15 (B) — Mở rộng mạng chỉ dẫn WF-08 → WF-01 + WF-12.
 * Bảng kích hoạt PILOT_WORKFLOWS + luật không cướp workflow, 21 key
 * guide mới dịch tay, card hoàn thành tham số hoá theo workflowId.
 * Chạy: npx tsx scripts/verify-vong15-guide-expand.ts
 */
import * as fs from 'fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import {
  translate,
  ensureViTableLoaded,
  ensureEnTableLoaded,
  LanguageProvider,
} from '../src/i18n/LanguageContext';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { experimentWorkflowEngine } from '../src/experiments/ExperimentWorkflowEngine';
import {
  PILOT_WORKFLOWS,
  isPilotWorkflow,
  pickPilotWorkflow,
} from '../src/components/panels/guidePilotConfig';
import { GuideNextActionCard } from '../src/components/panels/GuideNextActionCard';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passCount = 0;
let failCount = 0;
function check(cond: boolean, msg: string, extra?: string) {
  if (cond) {
    console.log(`  ✅ PASS: ${msg}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${msg}${extra ? ` — ${extra}` : ''}`);
    failCount++;
  }
}
const VI =
  /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]/;
const inst = (assetId: string, state: Record<string, unknown> = {}, visible = true) => ({
  instanceId: `inst-${assetId}`,
  assetId,
  transform: { positionM: [0, 0, 0] },
  visible,
  instanceState: state,
});
const LEV = 'OL3D-EQP-LEV-0001';
const BAL = 'OL3D-EQP-BAL-0001';
const BKR = 'OL3D-EQP-BKR-0001';
const PSU = 'OL3D-EQP-PSU-0001';
const RES = 'OL3D-EQP-RES-0001';

// ---------------------------------------------------------------- (B.0) bảng kích hoạt
console.log('--- (B.0) Bảng kích hoạt PILOT_WORKFLOWS ---');
check(PILOT_WORKFLOWS.length === 3, 'Bảng có đúng 3 entry', `${PILOT_WORKFLOWS.length}`);
check(
  PILOT_WORKFLOWS.map((e) => e.workflowId).join(',') === 'WF-08,WF-01,WF-12',
  'Thứ tự ưu tiên: WF-08, WF-01, WF-12 (WF-08 đầu để giữ hành vi Vòng 5)',
  PILOT_WORKFLOWS.map((e) => e.workflowId).join(','),
);
check(
  JSON.stringify(PILOT_WORKFLOWS[0].triggerAssetIds) === JSON.stringify([LEV]),
  'WF-08 trigger [LEV-0001] (giữ nguyên)',
);
check(
  JSON.stringify(PILOT_WORKFLOWS[1].triggerAssetIds) === JSON.stringify([BAL, BKR]),
  'WF-01 trigger [BAL-0001, BKR-0001] (cần cả cân + cốc)',
);
check(
  JSON.stringify(PILOT_WORKFLOWS[2].triggerAssetIds) === JSON.stringify([PSU, RES]),
  'WF-12 trigger [PSU-0001, RES-0001] (nguồn + điện trở mẫu)',
);
const catalogSrc = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
for (const id of [LEV, BAL, BKR, PSU, RES]) {
  check(catalogSrc.includes(`assetId: '${id}'`), `Trigger asset ${id} có trong mockCatalog`);
}
check(isPilotWorkflow('WF-08') && isPilotWorkflow('WF-01') && isPilotWorkflow('WF-12'), 'isPilotWorkflow true cho 3 workflow thí điểm');
check(!isPilotWorkflow('WF-03') && !isPilotWorkflow('WF-07') && !isPilotWorkflow(null), 'isPilotWorkflow false cho WF-03/WF-07/null');

// ---------------------------------------------------------------- (B.1) luật chọn
console.log('\n--- (B.1) pickPilotWorkflow: trigger + không cướp ---');
const pick = (instances: any[], active: string | null) =>
  pickPilotWorkflow(instances as any, active)?.workflowId ?? null;
check(pick([], null) === null, 'Không có gì trên bàn → null');
check(pick([inst(LEV)], null) === 'WF-08', 'Chỉ LEV → WF-08');
check(pick([inst(BAL)], null) === null, 'Chỉ BAL (thiếu BKR) → null');
check(pick([inst(BKR)], null) === null, 'Chỉ BKR (thiếu BAL) → null');
check(pick([inst(BAL), inst(BKR)], null) === 'WF-01', 'BAL + BKR → WF-01');
check(pick([inst(PSU)], null) === null, 'Chỉ PSU (thiếu RES) → null');
check(pick([inst(PSU), inst(RES)], null) === 'WF-12', 'PSU + RES → WF-12');
check(pick([inst(LEV), inst(BAL), inst(BKR)], null) === 'WF-08', 'LEV + BAL + BKR, chưa chạy gì → WF-08 (ưu tiên bảng)');
check(pick([inst(LEV)], 'WF-08') === 'WF-08', 'LEV + đang chạy WF-08 → WF-08');
check(pick([inst(BAL), inst(BKR)], 'WF-01') === 'WF-01', 'BAL+BKR + đang chạy WF-01 → WF-01');
check(pick([inst(PSU), inst(RES)], 'WF-12') === 'WF-12', 'PSU+RES + đang chạy WF-12 → WF-12');
check(pick([inst(BAL), inst(BKR)], 'WF-08') === null, 'BAL+BKR nhưng đang chạy WF-08 (trigger LEV đã dỡ) → null (stop WF-08)');
check(pick([inst(LEV)], 'WF-01') === null, 'LEV nhưng đang chạy WF-01 (trigger BAL/BKR đã dỡ) → null (stop WF-01)');
check(pick([inst(LEV)], 'WF-03') === null, 'LEV nhưng đang chạy WF-03 (không-thí-điểm) → null (không cướp)');
check(pick([inst(BAL), inst(BKR)], 'WF-07') === null, 'BAL+BKR nhưng đang chạy WF-07 (không-thí-điểm) → null (không cướp)');
check(pick([inst(LEV, {}, false)], null) === null, 'LEV bị ẩn (visible false) → null');
check(pick([inst(BAL), inst(BKR, {}, false)], null) === null, 'BKR bị ẩn → WF-01 không đủ trigger');

// ---------------------------------------------------------------- (B.2) 21 key + 3 completedBody
console.log('\n--- (B.2) 21 key guide mới + completedBody theo workflow ---');
const newKeys = [
  'guide.wf01.s1.instruction', 'guide.wf01.s1.action', 'guide.wf01.s1.hint',
  'guide.wf01.s2.instruction', 'guide.wf01.s2.action', 'guide.wf01.s2.hint',
  'guide.wf01.s3.instruction', 'guide.wf01.s3.action', 'guide.wf01.s3.hint',
  'guide.wf01.s4.instruction', 'guide.wf01.s4.action', 'guide.wf01.s4.hint',
  'guide.wf12.s1.instruction', 'guide.wf12.s1.action', 'guide.wf12.s1.hint',
  'guide.wf12.s2.instruction', 'guide.wf12.s2.action', 'guide.wf12.s2.hint',
  'guide.wf12.s3.instruction', 'guide.wf12.s3.action', 'guide.wf12.s3.hint',
  'guide.wf08.completedBody', 'guide.wf01.completedBody', 'guide.wf12.completedBody',
];
const flat = (t: any, prefix = ''): string[] =>
  Object.entries(t).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k}`] : flat(v, `${prefix}${k}.`),
  );
const viKeys = new Set(flat(STRINGS_VI));
const enKeys = new Set(flat(STRINGS_EN));
const missing = newKeys.filter((k) => !viKeys.has(k) || !enKeys.has(k));
check(missing.length === 0, 'Cả 24 key mới đều có trong vi + en', missing.join(',') || 'đủ');
const enDirty = newKeys.filter((k) => VI.test(translate('en', k)));
check(enDirty.length === 0, 'Bản en của 24 key mới sạch ký tự tiếng Việt', enDirty.join(',') || 'sạch');
const empty = newKeys.filter((k) => translate('vi', k) === '' || translate('en', k) === '');
check(empty.length === 0, 'Không key mới nào rỗng', empty.join(',') || 'không rỗng');

// ---------------------------------------------------------------- (B.3) parity instruction/action/hint theo bước
console.log('\n--- (B.3) Parity key ↔ chuỗi gốc (mẫu N8 của verify-i18n) ---');
for (const wf of ['WF-01', 'WF-12'] as const) {
  for (const s of EXPERIMENT_WORKFLOWS[wf].steps) {
    const tag = `${wf} s${s.stepIndex}`;
    check(!!s.instructionKey && !!s.actionKey, `${tag} có instructionKey/actionKey`, `${s.instructionKey} / ${s.actionKey}`);
    check(
      translate('vi', s.instructionKey!) === s.instructionVi,
      `${tag} instruction vi tái hiện đúng instructionVi`,
      translate('vi', s.instructionKey!),
    );
    check(!VI.test(translate('en', s.instructionKey!)), `${tag} instruction en sạch ký tự Việt`);
    check(
      translate('vi', s.actionKey!) === s.suggestedActionVi,
      `${tag} action vi tái hiện đúng suggestedActionVi`,
      translate('vi', s.actionKey!),
    );
    check(!VI.test(translate('en', s.actionKey!)), `${tag} action en sạch ký tự Việt`);
  }
}
// Nhánh fail chính của mỗi bước: hintKey phải trỏ đúng hintVi của nhánh.
const hintCases: { label: string; wf: string; step: number; instances: any[] }[] = [
  { label: 'WF-01 s1 cân chưa bật', wf: 'WF-01', step: 1, instances: [inst(BAL, { isPoweredOn: false })] },
  { label: 'WF-01 s2 cốc chưa lên đĩa', wf: 'WF-01', step: 2, instances: [inst(BAL, { measuredMassG: 0 }), inst(BKR)] },
  { label: 'WF-01 s3 chưa bấm TARE', wf: 'WF-01', step: 3, instances: [inst(BAL, { tareOffsetG: 0 })] },
  { label: 'WF-01 s4 chưa rót nước', wf: 'WF-01', step: 4, instances: [inst(BKR, { liquidLevelMl: 0 }), inst(BAL, { measuredMassG: 0 })] },
  { label: 'WF-12 s1 chưa nối backbone', wf: 'WF-12', step: 1, instances: [inst(PSU), inst(RES), inst('OL3D-EQP-RHE-0001'), inst('OL3D-EQP-AMP-0001')] },
  { label: 'WF-12 s2 vôn kế chưa song song', wf: 'WF-12', step: 2, instances: [inst(PSU, { wiredCircuit: { isClosed: true } }), inst(RES), inst('OL3D-EQP-RHE-0001'), inst('OL3D-EQP-VOL-0001', { multimeterMode: 'V', meterWiring: { topology: 'series' } })] },
  { label: 'WF-12 s3 chưa vặn biến trở', wf: 'WF-12', step: 3, instances: [inst(PSU, { wiredCircuit: { isClosed: true } }), inst(RES), inst('OL3D-EQP-RHE-0001', { rheostatAdjusted: false }), inst('OL3D-EQP-AMP-0001')] },
];
for (const c of hintCases) {
  const stepDef = EXPERIMENT_WORKFLOWS[c.wf].steps.find((s) => s.stepIndex === c.step)!;
  const r = stepDef.validationGuard(c.instances as any);
  check(!!r.hintVi && !!r.hintKey, `${c.label} -> hintVi có hintKey`, r.hintKey ?? 'thiếu hintKey');
  if (r.hintVi && r.hintKey) {
    check(translate('vi', r.hintKey) === r.hintVi, `${c.label} hint vi tái hiện đúng`, translate('vi', r.hintKey));
    check(!VI.test(translate('en', r.hintKey)), `${c.label} hint en sạch ký tự Việt`);
  }
}

// ---------------------------------------------------------------- (B.4) engine + card
console.log('\n--- (B.4) Engine trả key + card hoàn thành theo workflow ---');
{
  const eng = experimentWorkflowEngine;
  eng.startWorkflow('WF-01');
  const rec1 = eng.getARNeuralRecommendation([inst(BAL, { isPoweredOn: false }), inst(BKR)] as any);
  check(rec1.hasRecommendation, 'WF-01 đang chạy: engine có recommendation');
  check(rec1.instructionKey === 'guide.wf01.s1.instruction', 'WF-01 s1: instructionKey từ step', rec1.instructionKey);
  check(rec1.actionKey === 'guide.wf01.s1.action', 'WF-01 s1: actionKey từ step', rec1.actionKey);
  check(rec1.hintKey === 'guide.wf01.s1.hint', 'WF-01 s1 (cân chưa bật): hintKey từ guard', rec1.hintKey);
  eng.stopWorkflow();
  eng.startWorkflow('WF-12');
  const rec12 = eng.getARNeuralRecommendation([inst(PSU), inst(RES), inst('OL3D-EQP-RHE-0001'), inst('OL3D-EQP-AMP-0001')] as any);
  check(rec12.instructionKey === 'guide.wf12.s1.instruction', 'WF-12 s1: instructionKey từ step', rec12.instructionKey);
  check(rec12.actionKey === 'guide.wf12.s1.action', 'WF-12 s1: actionKey từ step', rec12.actionKey);
  check(rec12.hintKey === 'guide.wf12.s1.hint', 'WF-12 s1 (chưa nối backbone): hintKey từ guard', rec12.hintKey);
  eng.stopWorkflow();
  check(eng.getActiveWorkflow() === null, 'Engine đã stop sau test (không rò state)');
}
{
  const renderCompleted = (workflowId: string | undefined, lang: 'vi' | 'en') => {
    const action: any = {
      workflowId,
      stepIndex: 4,
      totalSteps: 4,
      titleVi: '', titleEn: '', actionVerbVi: '', instructionVi: '',
      isCompleted: true,
    };
    return renderToStaticMarkup(
      React.createElement(LanguageProvider, { initialLang: lang },
        React.createElement(GuideNextActionCard, { action })),
    );
  };
  const c01vi = renderCompleted('WF-01', 'vi');
  check(c01vi.includes('Đã đo xong khối lượng tịnh') && c01vi.includes('✓ Đã hoàn thành WF-01'), 'Card hoàn thành WF-01 (vi): đúng câu + tiêu đề WF-01', c01vi.slice(0, 200));
  const c01en = renderCompleted('WF-01', 'en');
  check(c01en.includes('Net mass measured') && c01en.includes('✓ Completed WF-01') && !VI.test(c01en), 'Card hoàn thành WF-01 (en): đúng câu, sạch ký tự Việt');
  const c12vi = renderCompleted('WF-12', 'vi');
  check(c12vi.includes('Đã nghiệm đúng định luật Ôm') && c12vi.includes('✓ Đã hoàn thành WF-12'), 'Card hoàn thành WF-12 (vi): đúng câu + tiêu đề WF-12');
  const c12en = renderCompleted('WF-12', 'en');
  // React escape dấu ' thành &#x27; trong static markup — kiểm tra theo
  // phần không chứa dấu nháy.
  check(c12en.includes('Ohm') && c12en.includes('law verified') && c12en.includes('✓ Completed WF-12') && !VI.test(c12en), 'Card hoàn thành WF-12 (en): đúng câu, sạch ký tự Việt');
  const c08vi = renderCompleted(undefined, 'vi');
  check(c08vi.includes('Đòn bẩy đã thăng bằng') && c08vi.includes('✓ Đã hoàn thành WF-08'), 'Card hoàn thành không workflowId: fallback WF-08 (hành vi Vòng 5)');
}

// ---------------------------------------------------------------- (B.5) nối dây LabViewport3D
console.log('\n--- (B.5) LabViewport3D dùng bảng kích hoạt (không hard-code WF-08) ---');
{
  const lvSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
  check(lvSrc.includes('pickPilotWorkflow(instancesNow, activeId)'), 'refreshGuidePilot chọn entry qua pickPilotWorkflow');
  check(lvSrc.includes('engine.startWorkflow(entry.workflowId)'), 'refreshGuidePilot start workflow theo entry');
  check(!lvSrc.includes("engine.startWorkflow('WF-08')"), "Không còn startWorkflow('WF-08') hard-code");
  check(!lvSrc.includes("getActiveWorkflow()?.workflowId === 'WF-08'"), 'Không còn so sánh workflowId === \'WF-08\' trong pilot');
  check(lvSrc.includes('workflowId: entry.workflowId'), 'GuideNextAction hoàn thành nhận workflowId từ entry');
  check(lvSrc.includes('guidePilotConfig'), 'LabViewport3D import guidePilotConfig');
}

console.log('\n================================================================');
console.log(`🏁 VÒNG 15 GUIDE-EXPAND: ${passCount} PASSED, ${failCount} FAILED`);
console.log('================================================================');
if (failCount > 0) process.exit(1);
