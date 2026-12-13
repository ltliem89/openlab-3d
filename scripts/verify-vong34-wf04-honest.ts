/**
 * Vòng 34 (WF-04, phương án (a)) — Đổi nhãn + fail-trung-thực + sửa điều
 * kiện OR + quét dead-asset. Quyết định Hội đồng AI Phiên 04 §3; parent đã
 * đọc code thật và QUYẾT phương án (a) thay vì (b): không có event
 * beam-break nào trong codebase, đồng hồ tick 0,45 s, bi đi 0,50 m chỉ mất
 * ~1 tick nên dù có asset cổng thật mà không có đồng hồ mịn hơn + mô hình
 * lăn thì Δt vẫn là bấm tay; làm (b) thiếu sẽ tạo lời nói dối mới nặng hơn.
 *
 * Phạm vi (không thêm ngoài checklist Phiên 04 §3):
 *  (1) Đổi nhãn "cổng quang / A-B / cáp 5 chân / t_B−t_A" → "đo tốc độ bằng
 *      đồng hồ bấm giây" (title/instruction/concept WF-04 b.1–b.3 + i18n).
 *  (2) Guard b.1 fail-trung-thực + sửa AND → OR
 *      (`!track || gates.length < 2`): trước đây pass giả nếu chỉ một phía
 *      tồn tại. Máng/cổng không có asset thật nên b.1 không bao giờ pass
 *      trong app hiện tại — đó là fail trung thực, không phải lỗi.
 *  (3) b.2: bỏ "chế độ A-B", 'digital-timer' → 'digital-stopwatch'.
 *  (4) b.3 (S1): yêu cầu SPH-0001 trên bàn (key s3e mới) + reason ghi rõ
 *      "Δt bấm tay" + cảnh báo khi Δt ≤ 0,90 s (≤ 2 tick, U95 ~29%; 1 tick
 *      ≈ 58%) qua key riêng s3f để i18n giữ mẫu tĩnh.
 *  (5) (S2) s = 0,50 m ghi rõ là giả định theo đề bài.
 *  (6) (S3) Catalog STW: leastCount 0,01 s là phần cứng thật, sim 0,45 s;
 *      SPH: summary Ø28 mm → Ø20 mm (khớp 'verified' ở dimensions).
 *  (7) Bỏ requiredArchetypes máng/cổng chết của WF-04.
 *  (8) Script quét dead-asset toàn bộ guard: 27 mẫu includes() đối chiếu
 *      52 assetId thật → 15 chuỗi không tồn tại; 29 check === 'OL3D-…'
 *      đều tồn tại (29 = 28 trước V34 + 1 check SPH-0001 mới của V34).
 *  (9) Mục doc có tên bắt buộc: docs/implementation/INTL_VONG34_WF04_HONEST.md
 *      + ghi rõ "V34 không mở khóa WF-04".
 * Đính chính kèm theo (Tổng quan S-5, Phiên 04 §4.4): claim 1 của S-5 là
 * SAI — `case 'commit-slot'` ở App.tsx:2708 (không phải 2709), doc V33
 * ghi đúng, không sửa; claim 2 là ĐÚNG — comment handSession.ts ghi
 * App.tsx:1731 trong khi `if` kệ ở :1732 (dòng 1731 là comment) — đã sửa
 * cả 2 chỗ (dòng 209 + 942) thành :1732. Vòng 35 dời cả hai địa chỉ +1
 * (thêm 1 dòng init isClosed ở App.tsx trước dòng 1732): commit-slot nay
 * ở :2709, `if` kệ nay ở :1733, range reconcile kệ nay 1732–1762 —
 * các check §6 của script này đã cập nhật theo, số check không đổi.
 *
 * Chạy: npx tsx scripts/verify-vong34-wf04-honest.ts
 *
 * VÒNG 76 cập nhật có chủ đích (ghi rõ từng assert đổi — gói V76 §2.7):
 * WF-04 nay đo bằng cổng quang thật (V75 land + guard P2 của V76):
 * §1 bỏ cấm t_A/t_B/photogate-sensor/inclined-track (nay là cơ chế thật),
 * title/description đổi theo cổng quang, b.2 công thức t_B − t_A;
 * §2 guard b.1 G1–G6 key p1a–p1g thay s1a/s1b; §3 b.2 Δt cổng quang
 * p2a–p2d thay STW s2a/s2b; §4 b.3 v = s/Δt cổng quang p3a–p3d + GUM
 * PHOTOGATE_TIMER thay STW s3a–s3f; §6 khóa photogate-sensor/inclined-track
 * đổi chiều (nay phải có mặt). Assert chữ fallback suggestedActionVi b.1
 * GIỮ NGUYÊN ở V76 (T5 #15 — V77 gỡ chữ mới cập nhật assert đó).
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
// phải đếm hợp cả 2 file, nếu không GRD-0001 biến mất khỏi quét (V34 FAIL giả).
const wf11StackSrc = fs.readFileSync('src/experiments/wf11HeatingStack.ts', 'utf-8');
const viSrc = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
const enSrc = fs.readFileSync('src/i18n/en.ts', 'utf-8');
const catalogSrc = fs.readFileSync('src/data/catalogAssets.ts', 'utf-8');
const handSessionSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf-8');
const appSrc = fs.readFileSync('src/App.tsx', 'utf-8');

const WF04 = EXPERIMENT_WORKFLOWS['WF-04'];
const s1 = WF04.steps.find((s) => s.stepIndex === 1)!;
const s2 = WF04.steps.find((s) => s.stepIndex === 2)!;
const s3 = WF04.steps.find((s) => s.stepIndex === 3)!;

const fake = (assetId: string, state: Record<string, unknown> = {}) => ({
  instanceId: `inst-${assetId}`,
  assetId,
  transform: { positionM: [0, 0, 0] },
  visible: true,
  instanceState: state,
});
const stw = (recordedTimeS?: number) => fake('OL3D-EQP-STW-0001', { recordedTimeS, isTimerRunning: false });
const sph = () => fake('OL3D-EQP-SPH-0001', {});
// Vòng 76: fixture cổng quang (vị trí tổng hợp, chỉ trong script).
let pgSeq = 0;
const pgFake = (assetId: string, x = 0, z = 0, state: Record<string, unknown> = {}) => ({
  instanceId: `pg-${assetId}-${++pgSeq}`,
  assetId,
  transform: { positionM: [x, 0, z], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  visible: true,
  instanceState: state,
});
const pgTrack = (state: Record<string, unknown> = {}) => pgFake('OL3D-EQP-TRK-0001', 0, 0, state);
const pgGate = (trk: any, slot: 'A' | 'B', localX: number) =>
  pgFake(slot === 'A' ? 'OL3D-EQP-PHO-0001' : 'OL3D-EQP-PHO-0002', localX, 0, {
    attachmentSlot: `photogate-notch-${slot}`,
    attachedToInstanceId: trk.instanceId,
  });
const pgBall = (localX: number) => pgFake('OL3D-EQP-SPH-0001', localX, 0);
const pgFull = (state: Record<string, unknown> = {}) => {
  const trk = pgTrack(state);
  return [trk, pgGate(trk, 'A', -0.2), pgGate(trk, 'B', 0.3), pgBall(-0.45)];
};

const viWf04 = (STRINGS_VI as any).guard?.wf04 ?? {};
const enWf04 = (STRINGS_EN as any).guard?.wf04 ?? {};
const placeholders = (t: string): Set<string> => new Set([...t.matchAll(/\{p(\d+)\}/g)].map((m) => `p${m[1]}`));

// ---------------------------------------------------------------- §0 quét dead-asset
console.log('--- §0 Quét dead-asset toàn bộ guard ---');
const catalogIds = new Set(MOCK_EQUIPMENT_ASSETS.map((a) => a.assetId));
check('catalog có 56 assetId riêng biệt (53 trước V75 + TRK-0001/PHO-0001/PHO-0002 mới của Vòng 75)', catalogIds.size === 56, `got ${catalogIds.size}`);
const includesPatterns = [...new Set([...wfSrc.matchAll(/includes\('([^']+)'\)/g)].map((m) => m[1]))].sort();
check('ExperimentWorkflows.ts có 16 mẫu includes() riêng biệt (18 trước V76 − TMR/TIM của guard STW cũ đã gỡ ở V76)', includesPatterns.length === 16, `got ${includesPatterns.length}: ${includesPatterns.join(',')}`);
const deadPatterns = includesPatterns.filter((p) => ![...catalogIds].some((id) => id.includes(p)));
const EXPECTED_DEAD = ['GAT', 'OVR', 'RAL', 'SPG'];
check(
  '4 mẫu includes() chết — đúng tập đã biết, không thêm không bớt (Vòng 76: TMR/TIM hết dùng khi guard STW cũ bị gỡ)',
  deadPatterns.length === 4 && EXPECTED_DEAD.every((d) => deadPatterns.includes(d)),
  `got ${deadPatterns.length}: ${deadPatterns.join(',')}`,
);
const ovrLines = wfSrc.split('\n').filter((l) => l.includes('OVR'));
check("mẫu 'OVR' chỉ xuất hiện trong 1 dòng comment (tripwire theo thiết kế)", ovrLines.length === 1 && ovrLines[0].trim().startsWith('//'), ovrLines.join(' | '));
const eqChecks = [...new Set([...(wfSrc + wf11StackSrc).matchAll(/=== '(OL3D-[^']+)'/g)].map((m) => m[1]))].sort();
check("30 check === 'OL3D-…' riêng biệt (29 trong ExperimentWorkflows.ts + GRD-0001 trong wf11HeatingStack.ts từ V62; 29 trước V35 + 1 check SWT-0001 mới)", eqChecks.length === 30, `got ${eqChecks.length}`);
check("mọi check === 'OL3D-…' đều tồn tại trong catalog", eqChecks.every((id) => catalogIds.has(id)), eqChecks.filter((id) => !catalogIds.has(id)).join(',') || 'ok');
check("WF-04 dùng === 'OL3D-EQP-SPH-0001' cho check viên bi (V34 S1)", wfSrc.includes("i.assetId === 'OL3D-EQP-SPH-0001'"), '');

// ---------------------------------------------------------------- §1 nhãn trung thực
console.log('\n--- §1 Nhãn WF-04: đo bằng cổng quang điện (V76), không còn dạy sai ---');
const wf04Start = wfSrc.indexOf('// WF-04: ĐO TỐC ĐỘ');
const wf04End = wfSrc.indexOf('// WF-05:', wf04Start);
const wf04Block = wfSrc.slice(wf04Start, wf04End);
const FORBIDDEN = ['cáp 5 chân', 'chế độ A-B', 'MODE A-B', 'digital-timer', 'MC-963', 'ngắt chùm tia', 'thạch anh', 'x_B - x_A', 'chưa có trong app', 'giả định theo đề bài'];
for (const f of FORBIDDEN) {
  check(`khối WF-04 không còn "${f}"`, !wf04Block.includes(f), '');
}
check("khối WF-04 nói rõ 'cổng quang' (cơ chế thật từ V75/V76)", (wf04Block.match(/cổng quang/g) || []).length >= 3, '');
check("khối WF-04 không còn 'chưa có trong app' (V76: máng + cổng đã có thật)", !wf04Block.includes('chưa có trong app'), '');
check("suggestedActionVi b.1 đã gỡ chữ fallback V70 (V77, T5 #15 — b.1 pass được sau V76)", s1.suggestedActionVi === 'Đặt máng nghiêng lên bàn, kẹp 2 cổng vào khấc A/B, đặt bi vào điểm thả', s1.suggestedActionVi);
check("khối WF-04 ghi rõ Δt đo bằng cổng quang, không phải bấm tay", wf04Block.includes('không phải bấm tay'), '');
check('title WF-04 là đo bằng cổng quang điện (V76)', WF04.titleVi === 'Đo tốc độ bằng cổng quang điện', WF04.titleVi);
check('titleEn WF-04 là photogates (V76)', WF04.titleEn === 'Measure the speed of motion with photogates', WF04.titleEn);
check('description WF-04 ghi rõ s = 0,50 m giữa hai khấc cổng', WF04.descriptionVi.includes('s') && WF04.descriptionVi.includes('khấc'), WF04.descriptionVi);
check('b.1 requiredArchetypes rỗng (bỏ máng/cổng chết)', JSON.stringify(s1.requiredArchetypes) === '[]', JSON.stringify(s1.requiredArchetypes));
check("b.2/b.3 requiredArchetypes = ['inclined-track', 'photogate-sensor'] (V76: STW rút khỏi WF-04)", JSON.stringify(s2.requiredArchetypes) === JSON.stringify(['inclined-track', 'photogate-sensor']) && JSON.stringify(s3.requiredArchetypes) === JSON.stringify(['inclined-track', 'photogate-sensor']), `${JSON.stringify(s2.requiredArchetypes)} / ${JSON.stringify(s3.requiredArchetypes)}`);
check('b.2 công thức Δt = t_B − t_A (V76)', s2.mathFormulaLatex.includes('t_B') && s2.mathFormulaLatex.includes('t_A'), s2.mathFormulaLatex);

// ---------------------------------------------------------------- §2 guard b.1 (G1–G6, V76)
console.log('\n--- §2 Guard b.1: G1–G6 cổng quang (V76) ---');
check('source giữ lời gọi benchFreeLanes của V73 trong guard b.1', wfSrc.includes('benchFreeLanes('), '');
check('source không còn điều kiện AND cũ', !wfSrc.includes('if (!track && gates.length < 1)'), '');
const r1Empty = s1.validationGuard([]);
check('b.1 bench trống → fail p1a (G1)', !r1Empty.isPassed && r1Empty.reasonKey === 'guard.wf04.p1a', r1Empty.reasonKey);
const r1TrackOnly = s1.validationGuard([pgTrack()] as any);
check('b.1 chỉ có máng (không cổng) → fail p1b (G2)', !r1TrackOnly.isPassed && r1TrackOnly.reasonKey === 'guard.wf04.p1b', r1TrackOnly.reasonKey);
const r1GatesOnly = s1.validationGuard([pgFake('OL3D-EQP-PHO-0001', -0.2, 0.5), pgFake('OL3D-EQP-PHO-0002', 0.3, 0.5)] as any);
check('b.1 chỉ có 2 cổng (không máng) → fail p1a (G1)', !r1GatesOnly.isPassed && r1GatesOnly.reasonKey === 'guard.wf04.p1a', r1GatesOnly.reasonKey);
const r1Loose = (() => { const trk = pgTrack(); return s1.validationGuard([trk, pgFake('OL3D-EQP-PHO-0001', -0.2, 0.5), pgFake('OL3D-EQP-PHO-0002', 0.3, 0.5), pgBall(-0.45)] as any); })();
check('b.1 cổng rời bàn (không kẹp khấc) → fail p1c (G3)', !r1Loose.isPassed && r1Loose.reasonKey === 'guard.wf04.p1c', r1Loose.reasonKey);
const r1Full = s1.validationGuard(pgFull() as any);
check('b.1 máng + 2 cổng đúng khấc + bi → pass p1g (fallback nghỉ hưu mức cơ chế)', r1Full.isPassed && r1Full.reasonKey === 'guard.wf04.p1g', r1Full.reasonKey);
check('catalog tồn tại đúng 3 asset photogate P1 của V75 (TRK-0001 + PHO-0001 + PHO-0002) và không có asset thật nào chứa RAL/GAT', ['OL3D-EQP-TRK-0001', 'OL3D-EQP-PHO-0001', 'OL3D-EQP-PHO-0002'].every((id) => catalogIds.has(id)) && !['RAL', 'GAT'].some((p) => [...catalogIds].some((id) => id.includes(p))), '');
check('reason p1a vi đồng bộ với workflow', viWf04.p1a === r1Empty.reasonVi, `${viWf04.p1a}`);

// ---------------------------------------------------------------- §3 guard b.2 (V76)
console.log('\n--- §3 Guard b.2: Δt bằng cổng quang (V76) ---');
const r2Empty = s2.validationGuard([]);
check('b.2 chưa có lượt đo → fail p2a', !r2Empty.isPassed && r2Empty.reasonKey === 'guard.wf04.p2a', r2Empty.reasonKey);
const r2Ok = s2.validationGuard(pgFull({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }) as any);
check('b.2 đủ t_A+t_B → pass p2d', r2Ok.isPassed && r2Ok.reasonKey === 'guard.wf04.p2d', r2Ok.reasonKey);
check("reason p2d ghi rõ 'không phải bấm tay'", r2Ok.reasonVi.includes('không phải bấm tay'), r2Ok.reasonVi);
check('reason p2d vi đồng bộ', viWf04.p2d?.replace('{p0}', '0.842') === r2Ok.reasonVi, '');
const r2StwOnly = s2.validationGuard([stw(0.842), sph()] as any);
check('b.2 fixture STW-only → fail p2a (đồng hồ bấm giây không còn là đường đo WF-04)', !r2StwOnly.isPassed && r2StwOnly.reasonKey === 'guard.wf04.p2a', r2StwOnly.reasonKey);

// ---------------------------------------------------------------- §4 guard b.3 (V76)
console.log('\n--- §4 Guard b.3: v = s/Δt cổng quang + GUM (V76) ---');
const r3NoDt = s3.validationGuard([]);
check('b.3 không có Δt cổng quang → fail p3a', !r3NoDt.isPassed && r3NoDt.reasonKey === 'guard.wf04.p3a', r3NoDt.reasonKey);
const r3Bad = s3.validationGuard(pgFull({ photogateBreakTimeS: { A: 1.558, B: 0.716 } }) as any);
check('b.3 t_B ≤ t_A → fail p3b', !r3Bad.isPassed && r3Bad.reasonKey === 'guard.wf04.p3b', r3Bad.reasonKey);
check('hint p3a hướng dẫn thả bi qua cổng', (r3NoDt as any).hintVi?.includes('cổng'), (r3NoDt as any).hintVi);
const r3Pass = s3.validationGuard(pgFull({ photogateBreakTimeS: { A: 0.716, B: 1.558 } }) as any);
check('b.3 Δt = 0,842 s → pass p3c, không cảnh báo', r3Pass.isPassed && r3Pass.reasonKey === 'guard.wf04.p3c' && !r3Pass.reasonVi.includes('Cảnh báo'), r3Pass.reasonKey);
check('b.3 Δt = 0,842 s: p0=0.842, p1=0.594, p2=0.001, p3=0.50', (r3Pass.reasonParams as any)?.p0 === '0.842' && (r3Pass.reasonParams as any)?.p1 === '0.594' && (r3Pass.reasonParams as any)?.p2 === '0.001' && (r3Pass.reasonParams as any)?.p3 === '0.50', JSON.stringify(r3Pass.reasonParams));
check("reason pass ghi rõ 'đo bằng cổng quang, không phải bấm tay'", r3Pass.reasonVi.includes('đo bằng cổng quang, không phải bấm tay'), r3Pass.reasonVi);
check("reason pass ghi rõ s đo từ khấc cổng (không còn giả định theo đề bài)", r3Pass.reasonVi.includes('đo từ khấc cổng') && !r3Pass.reasonVi.includes('giả định theo đề bài'), r3Pass.reasonVi);
check('chuỗi hiển thị không chứa "± 0,00" (C-76-1)', !r3Pass.reasonVi.includes('± 0,00') && !r3Pass.reasonVi.includes('± 0.00'), r3Pass.reasonVi);
const r3Warn = s3.validationGuard(pgFull({ photogateBreakTimeS: { A: 0.716, B: 0.746 } }) as any);
check('b.3 Δt = 0,030 s (< 0,05 s) → pass p3d kèm cảnh báo', r3Warn.isPassed && r3Warn.reasonKey === 'guard.wf04.p3d' && r3Warn.reasonVi.includes('Cảnh báo'), r3Warn.reasonKey);
for (const [label, r] of [['p3c', r3Pass], ['p3d', r3Warn], ['p2d', r2Ok]] as const) {
  const key = `guard.wf04.${label}`;
  const viRendered = translate('vi', key, r.reasonParams as any);
  check(`i18n vi tái hiện đúng reasonVi (${label})`, viRendered === r.reasonVi, `render=${JSON.stringify(viRendered)} vs reasonVi=${JSON.stringify(r.reasonVi)}`);
  const enRendered = translate('en', key, r.reasonParams as any);
  check(`i18n en không rỗng / không rơi về key (${label})`, !!enRendered && enRendered !== key, enRendered);
  const viPh = placeholders(viWf04[label]);
  const enPh = placeholders(enWf04[label]);
  const gotPh = new Set(Object.keys(r.reasonParams ?? {}));
  check(`placeholder vi/en khớp nhau và khớp reasonParams (${label})`, viPh.size === enPh.size && [...viPh].every((p) => enPh.has(p)) && viPh.size === gotPh.size && [...viPh].every((p) => gotPh.has(p)), `vi={${[...viPh]}} en={${[...enPh]}} params={${[...gotPh]}}`);
}
check('en p3c dịch đúng ý "measured with photogates, not hand-timed"', enWf04.p3c.includes('measured with photogates, not hand-timed'), enWf04.p3c);
check('key cũ s1a–s3f còn tồn tại (log cũ đọc được)', ['s1a','s1b','s2a','s2b','s3a','s3b','s3c','s3d','s3e','s3f'].every((k) => viWf04[k] && enWf04[k]), '');

// ---------------------------------------------------------------- §5 catalog (S2/S3)
console.log('\n--- §5 Catalog (S2/S3): STW leastCount + SPH Ø20 mm ---');
const stwAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-STW-0001')!;
const sphAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-SPH-0001')!;
check('STW leastCount giữ 0,01 s (phần cứng thật)', (stwAsset.measurementMetadata as any)?.leastCount?.value === 0.01, JSON.stringify((stwAsset.measurementMetadata as any)?.leastCount));
check('STW leastCount ghi rõ sim 0,45 s/tick', ((stwAsset.measurementMetadata as any)?.leastCount?.notes ?? '').includes('0,45 s/tick'), (stwAsset.measurementMetadata as any)?.leastCount?.notes);
check('STW summary ghi rõ độ phân giải sim 0,45 s (không phải 0,01 s như đồng hồ thật)', (stwAsset as any).summary?.includes('độ phân giải sim 0,45 s'), '');
check('SPH summary Ø20 mm (khớp dimensions verified)', (sphAsset as any).summary?.includes('20 mm') && !(sphAsset as any).summary?.includes('28 mm'), (sphAsset as any).summary);
check('SPH geometry.dimensions.widthOrDiameter = 20,0 mm, verified', (sphAsset.geometry as any)?.dimensions?.widthOrDiameter?.value === 20.0 && (sphAsset.geometry as any)?.dimensions?.widthOrDiameter?.status === 'verified', '');
check('không còn "28 mm" nào gắn với viên bi SPH trong catalog', !catalogSrc.includes('đường kính 28 mm đặt trên vòng đế'), '');

// ---------------------------------------------------------------- §6 khóa tĩnh + đính chính S-5
console.log('\n--- §6 Khóa tĩnh + đính chính S-5 (Phiên 04) ---');
check("không còn 'digital-timer' trong workflow + i18n", !wfSrc.includes('digital-timer') && !viSrc.includes('digital-timer') && !enSrc.includes('digital-timer'), '');
check("'photogate-sensor' / 'inclined-track' nay là archetype thật của WF-04 b.2/b.3 (V76)", wfSrc.includes('photogate-sensor') && wfSrc.includes('inclined-track'), '');
const appLines = appSrc.split('\n');
const commitSlotLine = appLines.findIndex((l) => l.includes("case 'commit-slot':")) + 1;
// Re-baseline 13/12/2026 (UI: ẩn toast success/info + camera 1 bấm): App +5 dòng, địa chỉ chuẩn commit-slot :2931→:2936, reconcile kệ :1908→:1913; chỉ đổi số, không nới kiểm tra.
check("S-5 claim 1 SAI: case 'commit-slot' ở App.tsx:2936 (re-baseline 11/12/2026; sửa 5 P0 13/12/2026 dời địa chỉ chuẩn làn E; doc V33 ghi đúng ở thời điểm V33, không sửa)", commitSlotLine === 2936, `got ${commitSlotLine}`);
check('S-5 claim 2 ĐÚNG: handSession.ts không còn App.tsx:1796 (V66 dời +64)', !handSessionSrc.includes('App.tsx:1796'), '');
check('S-5 claim 2 ĐÚNG: handSession.ts ghi App.tsx:1913 (re-baseline 11/12/2026; sửa 5 P0 13/12/2026 dời địa chỉ chuẩn)', handSessionSrc.includes('App.tsx:1913'), '');
check("App.tsx:1913 đúng là dòng `if (...attachmentSlot === 'shelf')` của reconcile kệ", appLines[1912].includes("if (inst.instanceState.attachmentSlot === 'shelf')"), appLines[1912]);

// ---------------------------------------------------------------- §7 hồi quy
console.log('\n--- §7 Hồi quy: V15 / V32 / V33 / i18n ---');
for (const s of [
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
  const out = i18nOut;
  const m = out.match(/(\d+) PASSED, (\d+) FAILED, (\d+) SKIPPED/);
  // i18n nay 260/0/1 (lane 5 sửa xong 2 FAIL (I)+(N6) ngày 2026-12-11;
  // kỳ vọng cũ 258/2/1 lỗi thời — xem verify-i18n.ts).
  check('verify-i18n: 260 PASSED / 0 FAILED / 1 SKIP', !!m && Number(m[1]) === 260 && Number(m[2]) === 0 && Number(m[3]) === 1, m ? `${m[0]}${i18nExitNote}` : `không parse được tổng kết${i18nExitNote}: ${out.slice(-200)}`);
}

// ---------------------------------------------------------------- §8 doc bắt buộc
console.log('\n--- §8 Mục doc có tên bắt buộc ---');
const docPath = 'docs/implementation/INTL_VONG34_WF04_HONEST.md';
check('doc triển khai INTL_VONG34_WF04_HONEST.md tồn tại', fs.existsSync(docPath), docPath);
if (fs.existsSync(docPath)) {
  const doc = fs.readFileSync(docPath, 'utf-8');
  check("doc ghi rõ 'V34 không mở khóa WF-04'", doc.includes('V34 không mở khóa WF-04'), '');
  check("doc ghi rõ phương án (a) và lý do loại (b)", doc.includes('phương án (a)') && doc.includes('phương án (b)'), '');
  check('doc bao quát S1 + S2 + S3', doc.includes('S1') && doc.includes('S2') && doc.includes('S3'), '');
  check('doc ghi số quét dead-asset (52 assetId, 15 chuỗi chết)', doc.includes('52') && doc.includes('15'), '');
  check('doc ghi đính chính S-5 (commit-slot :2708, comment :1732)', doc.includes('2708') && doc.includes('1732'), '');
}

console.log(`\nVòng 34 wf04-honest: ${passed} PASSED, ${failed} FAILED`);
// Không dùng process.exit(1) ở đây: thoát ngay cắt mất dòng tổng kết
// cuối khi cha chạy con qua pipe (execSync) — cha parse match cuối sẽ
// nhầm tổng kết của sub-run trong (vd i18n 260) thay vì tổng của V34.
// Gán exitCode để Node xả hết stdout rồi mới thoát với mã 1.
if (failed > 0) process.exitCode = 1;
