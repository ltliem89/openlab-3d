/**
 * Vòng 35 (WF-05 bước 1) — Bổ sung asset công tắc kèm cơ chế đóng/mở +
 * sửa guard tìm đúng assetId thật + xóa reason bịa 6,0 V/0,50 A + test
 * với assetId thật. Quyết định Hội đồng AI Phiên 05 §3; parent đã đọc code
 * thật và QUYẾT 5 câu hỏi cuối:
 *  (1) Asset công tắc OL3D-EQP-SWT-0001 + archetype 'switch-spst'.
 *  (2) Toggle đóng/mở khóa K là quick-action trong viewport (mẫu
 *      toggle-burner-flame), KHÔNG phải nút inspector.
 *  (3) Reason pass b.4 chỉ ghi "Khóa K đã đóng — U/I chưa đo ở bước này",
 *      KHÔNG khẳng định "bóng sáng".
 *  (4) Terminal cho khóa K để V42, KHÔNG làm trong V35.
 *  (5) Archetype PSU GIỮ 'optical-power-supply', không đổi tên.
 *
 * Phạm vi (không thêm ngoài checklist 10 mục Chuyên môn §4.2):
 *  (1) Asset SWT-0001 + procedural model + archetype 'switch-spst'
 *      (mọi số kích thước/khối lượng là danh nghĩa — giả định #32).
 *  (2) Cơ chế đóng/mở: quick-action 'toggle-switch' flip trường MỚI
 *      instanceState.isClosed trên instance công tắc; khởi tạo false.
 *  (3) Guard b.1: yêu cầu PSU + công tắc + khóa đang MỞ; fail riêng
 *      s1c khi K đang đóng, s1d khi thiếu công tắc.
 *  (4) Guard b.2/b.3: tìm bằng === assetId thật; reason pass ghi rõ
 *      giới hạn "đã có đủ dụng cụ trên bàn — chưa kiểm tra cách mắc
 *      dây/thang đo".
 *  (5) Guard b.4: xóa công thức + reason 6,0 V/0,50 A; reason pass mới
 *      chỉ khẳng định khóa đã đóng + U/I chưa đo ở bước này.
 *  (6) requiredArchetypes theo archetype thật (nguồn giữ
 *      'optical-power-supply').
 *  (7) i18n vi+en đồng bộ guard.wf05 + 2 key vp.u mới.
 *  (8) Quét dead-asset toàn bộ guard (tái dùng script V34): sau V35,
 *      SWT/KEY/AMM/MET/BAT/LMP/VMT/SOC/VOL hết chết (mẫu includes đã bị
 *      xóa khỏi WF-05, hoặc asset SWT-0001 đã tồn tại).
 *  (9) Mục doc có tên bắt buộc: docs/implementation/INTL_VONG35_WF05_STEP1.md.
 *  (10) Doc V35 ghi rõ "V35 không chấm đúng mạch".
 * Đính chính bắt buộc Đ1: hai trường isClosed khác nhau —
 *  (i) PSU.instanceState.wiredCircuit.isClosed (mạch nối dây, solver tính,
 *      guard WF-12 đọc) và (ii) switch.instanceState.isClosed (trạng thái
 *      khóa K, chỉ guard WF-05 b.4 đọc, toggle ghi). Nối nhầm thì b.4 vẫn
 *      chết vì mạch WF-05 không có RHE/RES nên wiredCircuit.isClosed luôn
 *      false — script này assert b.4 pass không phụ thuộc wiredCircuit.
 *
 * KHÔNG làm trong V35: guard theo solver / meterWiring / branches (V42);
 * kiểm tra thang đo/mode; terminal cho khóa K; đổi tên archetype PSU;
 * WF-15, A3, KT-02, S-4; không đổi solver/GUM/trọng lực; không chạm
 * public/hand-tracking/, scorm zip, WF0708_NEW_BLOCK.ts.txt; không
 * git/push/merge.
 *
 * Chạy: npx tsx scripts/verify-vong35-wf05-step1.ts
 *
 * Cập nhật Vòng 42 (WF-05 bước 2): guard b.2/b.3/b.4 nay chấm theo trạng
 * thái đã reconcile (meterWiring / wiredCircuit / branches) nên các
 * fixture không dây ở §3/§4 đổi kết quả — script này viết lại đúng 16
 * check theo hành vi mới (giữ tổng 93); fixture có dây + pass đầy đủ
 * (G2/G9/G10/G19/G20) nằm ở scripts/verify-vong42-wf05-step2.ts.
 * Đ1 nay lỗi thời theo nghĩa cũ: b.4 V42 ĐỌC wiredCircuit (lampLoopClosed
 * / lampLoopSwitchBypassed / lampLoopMissingSegment) nhưng KHÔNG dùng
 * wiredCircuit.isClosed để quyết khóa K — khóa K vẫn chỉ đọc
 * switch.instanceState.isClosed.
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { translate, ensureViTableLoaded, ensureEnTableLoaded } from '../src/i18n/LanguageContext';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

const wfSrc = fs.readFileSync('src/experiments/ExperimentWorkflows.ts', 'utf-8');
// V62: guard bước 1 WF-11 dời các điều kiện stack (kèm === 'OL3D-EQP-GRD-0001')
// sang predicate dùng chung src/experiments/wf11HeatingStack.ts — quét dead-asset
// phải đếm hợp cả 2 file, nếu không GRD-0001 biến mất khỏi quét (V35 FAIL giả).
const wf11StackSrc = fs.readFileSync('src/experiments/wf11HeatingStack.ts', 'utf-8');
const viSrc = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
const enSrc = fs.readFileSync('src/i18n/en.ts', 'utf-8');
const catalogSrc = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');
const vpSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
const modelsSrc = fs.readFileSync('src/three-runtime/ProceduralLabModels.ts', 'utf-8');
const typesSrc = fs.readFileSync('src/domain/types.ts', 'utf-8');
const thumbSrc = fs.readFileSync('src/components/common/EquipmentThumbnailSvg.tsx', 'utf-8');

const WF05 = EXPERIMENT_WORKFLOWS['WF-05'];
const s1 = WF05.steps.find((s) => s.stepIndex === 1)!;
const s2 = WF05.steps.find((s) => s.stepIndex === 2)!;
const s3 = WF05.steps.find((s) => s.stepIndex === 3)!;
const s4 = WF05.steps.find((s) => s.stepIndex === 4)!;

const fake = (assetId: string, state: Record<string, unknown> = {}) => ({
  instanceId: `inst-${assetId}`,
  assetId,
  transform: { positionM: [0, 0, 0] },
  visible: true,
  instanceState: state,
});
const psu = (wiredClosed?: boolean) =>
  fake('OL3D-EQP-PSU-0001', wiredClosed === undefined ? {} : { wiredCircuit: { isClosed: wiredClosed, backboneClosed: wiredClosed, isShortCircuit: false, reasonKey: 'x', reasonParams: {} } });
const swOpen = () => fake('OL3D-EQP-SWT-0001', { isClosed: false });
const swClosed = () => fake('OL3D-EQP-SWT-0001', { isClosed: true });
const swUnset = () => fake('OL3D-EQP-SWT-0001', {});
const amp = () => fake('OL3D-EQP-AMP-0001', {});
const vol = () => fake('OL3D-EQP-VOL-0001', {});
const dmm = () => fake('OL3D-EQP-DMM-0001', {});
const soc = () => fake('OL3D-EQP-SOC-0001', {});

const viWf05 = (STRINGS_VI as any).guard?.wf05 ?? {};
const enWf05 = (STRINGS_EN as any).guard?.wf05 ?? {};
const viVpU = (STRINGS_VI as any).vp?.u ?? {};
const enVpU = (STRINGS_EN as any).vp?.u ?? {};
const wf05Start = wfSrc.indexOf('// WF-05: ĐO CƯỜNG ĐỘ DÒNG ĐIỆN');
const wf05End = wfSrc.indexOf('// WF-06:', wf05Start);
const wf05Block = wfSrc.slice(wf05Start, wf05End);

// ---------------------------------------------------------------- §0 quét dead-asset
console.log('--- §0 Quét dead-asset toàn bộ guard (tái dùng V34) ---');
const catalogIds = new Set(MOCK_EQUIPMENT_ASSETS.map((a) => a.assetId));
check('catalog có 56 assetId riêng biệt (53 trước V75 + TRK-0001/PHO-0001/PHO-0002 mới của Vòng 75)', catalogIds.size === 56, `got ${catalogIds.size}`);
const includesPatterns = [...new Set([...wfSrc.matchAll(/includes\('([^']+)'\)/g)].map((m) => m[1]))].sort();
check('ExperimentWorkflows.ts có 16 mẫu includes() riêng biệt (18 trước V76 − TMR/TIM của guard STW cũ đã gỡ ở V76)', includesPatterns.length === 16, `got ${includesPatterns.length}: ${includesPatterns.join(',')}`);
const deadPatterns = includesPatterns.filter((p) => ![...catalogIds].some((id) => id.includes(p)));
const EXPECTED_DEAD = ['GAT', 'OVR', 'RAL', 'SPG']; // V76: TMR/TIM hết dùng khi guard STW cũ bị gỡ — cùng phương án A như V34
check(
  '4 mẫu includes() chết — đúng tập đã biết, không thêm không bớt (Vòng 76: TMR/TIM hết dùng khi guard STW cũ bị gỡ)',
  deadPatterns.length === 4 && EXPECTED_DEAD.every((d) => deadPatterns.includes(d)),
  `got ${deadPatterns.length}: ${deadPatterns.join(',')}`,
);
check('SWT/KEY/AMM/MET/BAT/LMP/VMT/SOC/VOL hết chết sau V35', !['SWT', 'KEY', 'AMM', 'MET', 'BAT', 'LMP', 'VMT', 'SOC', 'VOL'].some((d) => deadPatterns.includes(d)), deadPatterns.join(','));
const ovrLines = wfSrc.split('\n').filter((l) => l.includes('OVR'));
check("mẫu 'OVR' chỉ xuất hiện trong 1 dòng comment (tripwire theo thiết kế)", ovrLines.length === 1 && ovrLines[0].trim().startsWith('//'), ovrLines.join(' | '));
const eqChecks = [...new Set([...(wfSrc + wf11StackSrc).matchAll(/=== '(OL3D-[^']+)'/g)].map((m) => m[1]))].sort();
check("30 check === 'OL3D-…' riêng biệt (29 trong ExperimentWorkflows.ts + GRD-0001 trong wf11HeatingStack.ts từ V62; 29 trước V35 + 1 check SWT-0001 mới)", eqChecks.length === 30, `got ${eqChecks.length}`);
check("mọi check === 'OL3D-…' đều tồn tại trong catalog", eqChecks.every((id) => catalogIds.has(id)), eqChecks.filter((id) => !catalogIds.has(id)).join(',') || 'ok');
check("WF-05 dùng === 'OL3D-EQP-SWT-0001' (không còn includes SWT/KEY)", wfSrc.includes("i.assetId === 'OL3D-EQP-SWT-0001'") && !wf05Block.includes("includes('SWT')") && !wf05Block.includes("includes('KEY')"), '');
check("WF-05 dùng === cho AMP/VOL/SOC/PSU", ["i.assetId === 'OL3D-EQP-AMP-0001'", "i.assetId === 'OL3D-EQP-VOL-0001'", "i.assetId === 'OL3D-EQP-SOC-0001'", "i.assetId === 'OL3D-EQP-PSU-0001'"].every((s) => wfSrc.includes(s)), '');

// ---------------------------------------------------------------- §1 asset công tắc mới
console.log('\n--- §1 Asset công tắc OL3D-EQP-SWT-0001 ---');
const swtAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-SWT-0001');
check('catalog có OL3D-EQP-SWT-0001', Boolean(swtAsset), '');
check("archetype SWT-0001 là 'switch-spst'", (swtAsset as any)?.geometry?.proceduralArchetype === 'switch-spst', (swtAsset as any)?.geometry?.proceduralArchetype);
check("category SWT-0001 là 'electrical-equipment'", (swtAsset as any)?.category === 'electrical-equipment', (swtAsset as any)?.category);
check('SWT-0001 bbox 0,08 × 0,035 × 0,05 m', JSON.stringify((swtAsset as any)?.geometry?.boundingBoxM) === JSON.stringify({ width: 0.08, height: 0.035, depth: 0.05 }), JSON.stringify((swtAsset as any)?.geometry?.boundingBoxM));
check('SWT-0001 modelUri procedural://switch-spst', (swtAsset as any)?.geometry?.modelUri === 'procedural://switch-spst', (swtAsset as any)?.geometry?.modelUri);
check('SWT-0001 kích thước ghi rõ danh nghĩa — cần phòng lab xác nhận', ((swtAsset as any)?.geometry?.dimensions?.height?.methodRef ?? '').includes('Vòng 35') && ((swtAsset as any)?.geometry?.dimensions?.height?.methodRef ?? '').includes('cần phòng lab xác nhận'), (swtAsset as any)?.geometry?.dimensions?.height?.methodRef);
check('SWT-0001 khối lượng 120 g, status reported (danh nghĩa)', (swtAsset as any)?.scientificProperties?.referenceMass?.value === 120 && (swtAsset as any)?.scientificProperties?.referenceMass?.status === 'reported', JSON.stringify((swtAsset as any)?.scientificProperties?.referenceMass));
check("types.ts có 'switch-spst' trong ProceduralArchetype", typesSrc.includes("'switch-spst'"), '');
check('ProceduralLabModels có case switch-spst (builder mới)', modelsSrc.includes("case 'switch-spst':"), '');
check("ProceduralLabModels xoay 'lever-pivot' theo instanceState.isClosed", modelsSrc.includes("getObjectByName('lever-pivot')") && modelsSrc.includes('isClosed === true ? 0.02 : 0.6'), '');
check("thumbnail có nhánh 'switch-spst'", thumbSrc.includes("archetype === 'switch-spst'"), '');
check("không có asset nào khác trùng archetype 'switch-spst'", MOCK_EQUIPMENT_ASSETS.filter((a) => (a as any)?.geometry?.proceduralArchetype === 'switch-spst').length === 1, '');

// ---------------------------------------------------------------- §2 guard b.1
console.log('\n--- §2 Guard b.1: PSU + khóa K đang MỞ ---');
const r1Empty = s1.validationGuard([]);
check('b.1 bench trống → fail s1a', !r1Empty.isPassed && r1Empty.reasonKey === 'guard.wf05.s1a', r1Empty.reasonKey);
const r1PsuOnly = s1.validationGuard([psu()] as any);
check('b.1 chỉ có PSU (thiếu công tắc) → fail s1d (mới)', !r1PsuOnly.isPassed && r1PsuOnly.reasonKey === 'guard.wf05.s1d', r1PsuOnly.reasonKey);
const r1Closed = s1.validationGuard([psu(), swClosed()] as any);
check('b.1 PSU + khóa K đang ĐÓNG → fail s1c (mới) + hint mở khóa', !r1Closed.isPassed && r1Closed.reasonKey === 'guard.wf05.s1c' && ((r1Closed as any).hintVi ?? '').includes('Mở khóa K trước khi cắm nối'), `${r1Closed.reasonKey} — ${(r1Closed as any).hintVi}`);
const r1Open = s1.validationGuard([psu(), swOpen()] as any);
check('b.1 PSU + khóa K đang MỞ → pass s1b', r1Open.isPassed && r1Open.reasonKey === 'guard.wf05.s1b', r1Open.reasonKey);
const r1Unset = s1.validationGuard([psu(), swUnset()] as any);
check('b.1 isClosed chưa set (mặc định mở) → pass s1b', r1Unset.isPassed && r1Unset.reasonKey === 'guard.wf05.s1b', r1Unset.reasonKey);
const r1NoPsu = s1.validationGuard([swClosed()] as any);
check('b.1 thiếu PSU (dù khóa đóng) → fail s1a trước', !r1NoPsu.isPassed && r1NoPsu.reasonKey === 'guard.wf05.s1a', r1NoPsu.reasonKey);
check("reason s1b ghi rõ khóa đang MỞ + an toàn để cắm nối", r1Open.reasonVi.includes('đang mở') && r1Open.reasonVi.includes('an toàn để cắm nối'), r1Open.reasonVi);
check("reason s1b vi/en đồng bộ", viWf05.s1b === r1Open.reasonVi && enWf05.s1b === 'Power supply and switch K ready — switch K is open, safe to wire', `${viWf05.s1b} / ${enWf05.s1b}`);

// ---------------------------------------------------------------- §3 guard b.2/b.3
console.log('\n--- §3 Guard b.2/b.3: assetId thật, reason ghi rõ giới hạn ---');
const r2Empty = s2.validationGuard([]);
check('b.2 bench trống → fail s2a', !r2Empty.isPassed && r2Empty.reasonKey === 'guard.wf05.s2a', r2Empty.reasonKey);
const r2Ok = s2.validationGuard([amp(), soc()] as any);
check('b.2 AMP-0001 + SOC-0001 (chưa nối dây) → fail s2d (V42: guard chấm topology)', !r2Ok.isPassed && r2Ok.reasonKey === 'guard.wf05.s2d', r2Ok.reasonKey);
check("reason s2d ghi rõ 'chưa mắc nối tiếp' + trạng thái hiện tại", r2Ok.reasonVi.includes('chưa mắc nối tiếp') && r2Ok.reasonVi.includes('chưa nối dây'), r2Ok.reasonVi);
check("reason s2d KHẲNG ĐỊNH 'mắc nối tiếp' (V42 chấm cách mắc, không còn câu giới hạn cũ)", r2Ok.reasonVi.includes('nối tiếp'), r2Ok.reasonVi);
const r2Dmm = s2.validationGuard([dmm(), soc()] as any);
check('b.2 DMM-0001 + SOC-0001 → FAIL s2a (=== phân biệt DMM với AMP dù chung archetype)', !r2Dmm.isPassed && r2Dmm.reasonKey === 'guard.wf05.s2a', r2Dmm.reasonKey);
const r2VolOnly = s2.validationGuard([vol(), soc()] as any);
check('b.2 VOL-0001 + SOC-0001 → FAIL s2a (vôn kế không thay ampe kế)', !r2VolOnly.isPassed && r2VolOnly.reasonKey === 'guard.wf05.s2a', r2VolOnly.reasonKey);
const r2NoLamp = s2.validationGuard([amp()] as any);
check('b.2 chỉ có AMP (thiếu bóng) → fail s2a', !r2NoLamp.isPassed && r2NoLamp.reasonKey === 'guard.wf05.s2a', r2NoLamp.reasonKey);
const r3Empty = s3.validationGuard([]);
check('b.3 bench trống → fail s3a', !r3Empty.isPassed && r3Empty.reasonKey === 'guard.wf05.s3a', r3Empty.reasonKey);
const r3Ok = s3.validationGuard([vol()] as any);
check('b.3 VOL-0001 (chưa nối dây) → fail s3d (V42: guard chấm topology)', !r3Ok.isPassed && r3Ok.reasonKey === 'guard.wf05.s3d', r3Ok.reasonKey);
check("reason s3d ghi rõ 'chưa mắc song song' + trạng thái hiện tại", r3Ok.reasonVi.includes('chưa mắc song song') && r3Ok.reasonVi.includes('chưa nối dây'), r3Ok.reasonVi);
check("reason s3d KHẲNG ĐỊNH 'mắc song song' (V42 chấm cách mắc, không còn câu giới hạn cũ)", r3Ok.reasonVi.includes('song song'), r3Ok.reasonVi);
const r3Amp = s3.validationGuard([amp()] as any);
check('b.3 AMP-0001 → FAIL s3a (ampe kế không thay vôn kế)', !r3Amp.isPassed && r3Amp.reasonKey === 'guard.wf05.s3a', r3Amp.reasonKey);
const r3Dmm = s3.validationGuard([dmm()] as any);
check('b.3 DMM-0001 → FAIL s3a (=== phân biệt DMM với VOL)', !r3Dmm.isPassed && r3Dmm.reasonKey === 'guard.wf05.s3a', r3Dmm.reasonKey);

// ---------------------------------------------------------------- §4 guard b.4 + Đ1 (V42)
console.log('\n--- §4 Guard b.4 (V42): cây 10 nhánh — V35 chỉ khóa s4a/s4d + công thức; s4b/s4c đầy đủ ở script V42 ---');
const r4Empty = s4.validationGuard([]);
check('b.4 bench trống → fail s4a', !r4Empty.isPassed && r4Empty.reasonKey === 'guard.wf05.s4a', r4Empty.reasonKey);
const r4Open = s4.validationGuard([swOpen(), soc()] as any);
check('b.4 thiếu nguồn PSU (dù khóa mở) → fail s4d trước s4b', !r4Open.isPassed && r4Open.reasonKey === 'guard.wf05.s4d' && r4Open.reasonVi === 'Thiếu nguồn PSU trên bàn', r4Open.reasonKey);
const r4Closed = s4.validationGuard([swClosed(), soc()] as any);
check('b.4 thiếu nguồn PSU (dù khóa đóng) → fail s4d, không pass s4c', !r4Closed.isPassed && r4Closed.reasonKey === 'guard.wf05.s4d', r4Closed.reasonKey);
check('reason s4d ghi đúng tên thiết bị thiếu', r4Closed.reasonVi === 'Thiếu nguồn PSU trên bàn', r4Closed.reasonVi);
check("reason s4c mới KHẲNG ĐỊNH 'bóng sáng' (V42 chấm U/I thật)", (viWf05 as any).s4c?.includes('bóng sáng') === true, (viWf05 as any).s4c);
check("khối WF-05 không còn '6.0' / '0.50' / '0,50' (số bịa đã xóa)", !wf05Block.includes('6.0') && !wf05Block.includes('0.50') && !wf05Block.includes('0,50'), '');
check('công thức b.4 mới: K mở ⟹ mạch hở, không có U/I số', s4.mathFormulaLatex.includes('mach ho') && !s4.mathFormulaLatex.includes('6.0') && !s4.mathFormulaLatex.includes('0.50'), s4.mathFormulaLatex);
// Đ1 (V42) — bẫy hai trường isClosed, nghĩa mới: b.4 V42 ĐỌC wiredCircuit
// (lampLoopClosed / lampLoopSwitchBypassed / lampLoopMissingSegment) nhưng
// KHÔNG dùng wiredCircuit.isClosed để quyết khóa K; khóa K vẫn chỉ đọc
// switch.instanceState.isClosed. Cả 3 fixture dưới thiếu AMP nên đều s4d
// (kiểm thiếu thiết bị đứng trước mọi nhánh khác).
const r4ClosedWiredFalse = s4.validationGuard([psu(false), swClosed(), soc()] as any);
check('Đ1 (V42): thiếu AMP → s4d dù PSU.wiredCircuit.isClosed = false', !r4ClosedWiredFalse.isPassed && r4ClosedWiredFalse.reasonKey === 'guard.wf05.s4d', r4ClosedWiredFalse.reasonKey);
const r4ClosedNoWired = s4.validationGuard([psu(), swClosed(), soc()] as any);
check('Đ1 (V42): thiếu AMP → s4d dù PSU không có wiredCircuit', !r4ClosedNoWired.isPassed && r4ClosedNoWired.reasonKey === 'guard.wf05.s4d', r4ClosedNoWired.reasonKey);
const r4OpenWiredTrue = s4.validationGuard([psu(true), swOpen(), soc()] as any);
check('Đ1 (V42): thiếu AMP → s4d dù PSU.wiredCircuit.isClosed = true và khóa K đang mở', !r4OpenWiredTrue.isPassed && r4OpenWiredTrue.reasonKey === 'guard.wf05.s4d', r4OpenWiredTrue.reasonKey);
check('guard b.4 đọc sw.instanceState.isClosed (trường khóa K)', wf05Block.includes('sw.instanceState.isClosed !== true'), '');

// ---------------------------------------------------------------- §5 requiredArchetypes
console.log('\n--- §5 requiredArchetypes theo archetype thật ---');
check("b.1 requiredArchetypes = ['optical-power-supply', 'switch-spst'] (nguồn GIỮ tên cũ)", JSON.stringify(s1.requiredArchetypes) === JSON.stringify(['optical-power-supply', 'switch-spst']), JSON.stringify(s1.requiredArchetypes));
check("b.2 requiredArchetypes = ['digital-multimeter', 'incandescent-lamp-socket']", JSON.stringify(s2.requiredArchetypes) === JSON.stringify(['digital-multimeter', 'incandescent-lamp-socket']), JSON.stringify(s2.requiredArchetypes));
check("b.3 requiredArchetypes = ['digital-multimeter']", JSON.stringify(s3.requiredArchetypes) === JSON.stringify(['digital-multimeter']), JSON.stringify(s3.requiredArchetypes));
check("b.4 requiredArchetypes = ['switch-spst']", JSON.stringify(s4.requiredArchetypes) === JSON.stringify(['switch-spst']), JSON.stringify(s4.requiredArchetypes));
const catalogArchetypes = new Set(MOCK_EQUIPMENT_ASSETS.map((a) => (a as any)?.geometry?.proceduralArchetype));
check('mọi requiredArchetypes của WF-05 đều khớp archetype thật trong catalog (không còn chuỗi chết)', [s1, s2, s3, s4].every((s) => (s.requiredArchetypes ?? []).every((r) => catalogArchetypes.has(r))), [s1, s2, s3, s4].map((s) => JSON.stringify(s.requiredArchetypes)).join(' '));
check("không còn 'dc-power-supply' / 'ammeter-dc' / 'voltmeter-dc' trong khối WF-05", !wf05Block.includes('dc-power-supply') && !wf05Block.includes('ammeter-dc') && !wf05Block.includes('voltmeter-dc'), '');

// ---------------------------------------------------------------- §6 i18n vi/en
console.log('\n--- §6 i18n vi/en: guard.wf05 + vp.u ---');
for (const [label, r] of [['s1b', r1Open], ['s1c', r1Closed], ['s1d', r1PsuOnly], ['s2d', r2Ok], ['s3d', r3Ok], ['s4d', r4Closed]] as const) {
  const key = `guard.wf05.${label}`;
  const viRendered = translate('vi', key, (r as any).reasonParams as any);
  check(`i18n vi tái hiện đúng reasonVi (${label})`, viRendered === (r as any).reasonVi, `render=${JSON.stringify(viRendered)} vs reasonVi=${JSON.stringify((r as any).reasonVi)}`);
  const enRendered = translate('en', key, (r as any).reasonParams as any);
  check(`i18n en không rỗng / không rơi về key (${label})`, !!enRendered && enRendered !== key, enRendered);
}
check("i18n vi/en không còn '6.0' trong khối guard.wf05", !JSON.stringify(viWf05).includes('6.0') && !JSON.stringify(enWf05).includes('6.0'), '');
check("vp.u.switchClose/switchOpen có ở cả vi và en", viVpU.switchClose === 'Đóng khóa K' && viVpU.switchOpen === 'Mở khóa K' && enVpU.switchClose === 'Close switch K' && enVpU.switchOpen === 'Open switch K', `${viVpU.switchClose}/${viVpU.switchOpen} | ${enVpU.switchClose}/${enVpU.switchOpen}`);
check("key guard.wf05 vi/en khớp nhau (25 key V42: s1a–s1d, s2a–s2d, s3a–s3e, s4a–s4l)", JSON.stringify(Object.keys(viWf05).sort()) === JSON.stringify(Object.keys(enWf05).sort()), `${Object.keys(viWf05).sort()} vs ${Object.keys(enWf05).sort()}`);

// ---------------------------------------------------------------- §7 cơ chế toggle (S4)
console.log('\n--- §7 Cơ chế đóng/mở khóa K: toggle quick-action + khởi tạo ---');
check("types.ts khai báo trường isClosed riêng, ghi rõ khác wiredCircuit.isClosed", typesSrc.includes('isClosed?: boolean') && typesSrc.includes('wiredCircuit.isClosed'), '');
check("App.tsx khởi tạo isClosed: false cho SWT-0001 khi đặt lên bàn", appSrc.includes("if (asset.assetId === 'OL3D-EQP-SWT-0001') assetInitState.isClosed = false"), '');
check("App.tsx có nhánh quick-action 'toggle-switch'", appSrc.includes("action === 'toggle-switch'"), '');
check("nhánh toggle-switch flip instanceState.isClosed (không chạm wiredCircuit)", (() => {
  const start = appSrc.indexOf("action === 'toggle-switch'");
  const end = appSrc.indexOf("action === 'open-microscope-viewport'", start);
  // Bỏ các dòng comment (comment giải thích Đ1 có nhắc tên wiredCircuit).
  const codeOnly = appSrc.slice(start, end).split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  return codeOnly.includes('isClosed: nextClosed') && !codeOnly.includes('wiredCircuit');
})(), '');
check("LabViewport3D đăng ký 'toggle-switch' trong QuickLabActionType", vpSrc.includes("| 'toggle-switch'"), '');
check("LabViewport3D có nút quick-action cho archetype 'switch-spst'", vpSrc.includes("proceduralArchetype ===\n                    'switch-spst'") || vpSrc.includes("'switch-spst' && ("), '');
check("nút công tắc gọi onQuickLabAction('toggle-switch', …)", vpSrc.includes("'toggle-switch',"), '');
check("nút công tắc dùng t('vp.u.switchClose')/t('vp.u.switchOpen')", vpSrc.includes("t('vp.u.switchClose')") && vpSrc.includes("t('vp.u.switchOpen')"), '');

// ---------------------------------------------------------------- §8 hồi quy
console.log('\n--- §8 Hồi quy: V34 / V15 / V32 / V33 / i18n ---');
for (const s of [
  { name: 'verify-vong34-wf04-honest', file: 'scripts/verify-vong34-wf04-honest.ts', expected: 83 },
  { name: 'verify-vong15-gum-remaining', file: 'scripts/verify-vong15-gum-remaining.ts', expected: 83 },
  { name: 'verify-vong32-rotate-race', file: 'scripts/verify-vong32-rotate-race.ts', expected: 89 },
  { name: 'verify-vong33-a2-shelf', file: 'scripts/verify-vong33-a2-shelf.ts', expected: 77 },
] as const) {
  // V80 2.1b: phán quyết theo số PASS/FAIL thật parse từ stdout của script con
  // (kể cả khi con thoát != 0) — con tự PASS (0 FAILED) thì cha không FAIL
  // vì exit-code; không parse được tổng kết (crash/thiếu file) mới FAIL kèm đuôi output.
  let out = '';
  let exitNote = '';
  try {
    out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e: any) {
    out = String(e.stdout ?? '') + String(e.stderr ?? '');
    exitNote = ' (script exit != 0)';
  }
  const matches = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED/g)];
  const altMatches = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
  const m = matches.length > 0 ? matches[matches.length - 1] : altMatches.length > 0 ? altMatches[altMatches.length - 1] : null;
  const n = m ? Number(m[1]) : -1;
  const f = m ? Number(m[2]) : -1;
  check(
    `${s.name}: ${s.expected} PASSED, 0 FAILED`,
    n === s.expected && f === 0,
    m ? `được ${n} PASSED, ${f} FAILED${exitNote}` : `không parse được tổng kết${exitNote}: ${out.slice(-200)}`,
  );
}
let i18nOut = '';
let i18nExitNote = '';
try {
  i18nOut = execSync('npx tsx scripts/verify-i18n.ts', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e: any) {
  i18nOut = String(e.stdout ?? '') + String(e.stderr ?? '');
  i18nExitNote = ' (script exit != 0)';
}
{
  const m = i18nOut.match(/(\d+) PASSED, (\d+) FAILED, (\d+) SKIPPED/);
  // i18n nay 260/0/1 (lane 5 sửa xong 2 FAIL (I)+(N6) ngày 2026-12-11;
  // kỳ vọng cũ 258/2/1 lỗi thời — xem verify-i18n.ts).
  check('verify-i18n: 260 PASSED / 0 FAILED / 1 SKIP', !!m && Number(m[1]) === 260 && Number(m[2]) === 0 && Number(m[3]) === 1, m ? `${m[0]}${i18nExitNote}` : `không parse được tổng kết${i18nExitNote}: ${i18nOut.slice(-200)}`);
}

// ---------------------------------------------------------------- §9 doc bắt buộc
console.log('\n--- §9 Mục doc có tên bắt buộc ---');
const docPath = 'docs/implementation/INTL_VONG35_WF05_STEP1.md';
check('doc triển khai INTL_VONG35_WF05_STEP1.md tồn tại', fs.existsSync(docPath), docPath);
if (fs.existsSync(docPath)) {
  const doc = fs.readFileSync(docPath, 'utf-8');
  check("doc ghi rõ 'V35 không chấm đúng mạch'", doc.includes('V35 không chấm đúng mạch'), '');
  check("doc phân biệt hai trường isClosed (Đ1)", doc.includes('wiredCircuit.isClosed') && doc.includes('instanceState.isClosed'), '');
  const oldRangeMentions = doc.split('1731–1756').length - 1;
  check("doc ghi reconcile kệ đúng '1732–1762'; range cũ '1731–1756' chỉ được nhắc 1 lần, với tư cách là cái sai", doc.includes('1732–1762') && oldRangeMentions === 1 && doc.includes('vẫn sai như Phiên 05 đã kết luận'), `mentions=${oldRangeMentions}`);
  check("doc ghi rõ 5 quyết định parent (tên asset, quick-action, wording b.4, terminal V42, giữ tên PSU)", doc.includes('OL3D-EQP-SWT-0001') && doc.includes('toggle-switch') && doc.includes('V42') && doc.includes('optical-power-supply'), '');
  check("doc có mục 'làm rõ phạm vi — cái gì KHÔNG làm'", doc.includes('KHÔNG làm'), '');
}

console.log(`\nVòng 35 wf05-step1: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
