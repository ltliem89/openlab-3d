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
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/mockCatalog';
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
const viSrc = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
const enSrc = fs.readFileSync('src/i18n/en.ts', 'utf-8');
const catalogSrc = fs.readFileSync('src/data/mockCatalog.ts', 'utf-8');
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

const viWf04 = (STRINGS_VI as any).guard?.wf04 ?? {};
const enWf04 = (STRINGS_EN as any).guard?.wf04 ?? {};
const placeholders = (t: string): Set<string> => new Set([...t.matchAll(/\{p(\d+)\}/g)].map((m) => `p${m[1]}`));

// ---------------------------------------------------------------- §0 quét dead-asset
console.log('--- §0 Quét dead-asset toàn bộ guard ---');
const catalogIds = new Set(MOCK_EQUIPMENT_ASSETS.map((a) => a.assetId));
check('catalog có 53 assetId riêng biệt (52 trước V35 + SWT-0001 mới của Vòng 35)', catalogIds.size === 53, `got ${catalogIds.size}`);
const includesPatterns = [...new Set([...wfSrc.matchAll(/includes\('([^']+)'\)/g)].map((m) => m[1]))].sort();
check('ExperimentWorkflows.ts có 18 mẫu includes() riêng biệt (27 trước V35 − 8 mẫu WF-05 chuyển sang ===)', includesPatterns.length === 18, `got ${includesPatterns.length}: ${includesPatterns.join(',')}`);
const deadPatterns = includesPatterns.filter((p) => ![...catalogIds].some((id) => id.includes(p)));
const EXPECTED_DEAD = ['GAT', 'OVR', 'PHO', 'RAL', 'SPG', 'TIM', 'TMR', 'TRK'];
check(
  '8 mẫu includes() chết — đúng tập đã biết, không thêm không bớt (Vòng 35: SWT/KEY/AMM/MET/BAT/LMP/VMT/SOC/VOL hết chết vì mẫu đã bị xóa hoặc asset đã tồn tại)',
  deadPatterns.length === 8 && EXPECTED_DEAD.every((d) => deadPatterns.includes(d)),
  `got ${deadPatterns.length}: ${deadPatterns.join(',')}`,
);
const ovrLines = wfSrc.split('\n').filter((l) => l.includes('OVR'));
check("mẫu 'OVR' chỉ xuất hiện trong 1 dòng comment (tripwire theo thiết kế)", ovrLines.length === 1 && ovrLines[0].trim().startsWith('//'), ovrLines.join(' | '));
const eqChecks = [...new Set([...wfSrc.matchAll(/=== '(OL3D-[^']+)'/g)].map((m) => m[1]))].sort();
check("30 check === 'OL3D-…' riêng biệt (29 trước V35 + 1 check SWT-0001 mới)", eqChecks.length === 30, `got ${eqChecks.length}`);
check("mọi check === 'OL3D-…' đều tồn tại trong catalog", eqChecks.every((id) => catalogIds.has(id)), eqChecks.filter((id) => !catalogIds.has(id)).join(',') || 'ok');
check("WF-04 dùng === 'OL3D-EQP-SPH-0001' cho check viên bi (V34 S1)", wfSrc.includes("i.assetId === 'OL3D-EQP-SPH-0001'"), '');

// ---------------------------------------------------------------- §1 nhãn trung thực
console.log('\n--- §1 Nhãn WF-04: đo bằng đồng hồ bấm giây, không còn dạy sai ---');
const wf04Start = wfSrc.indexOf('// WF-04: ĐO TỐC ĐỘ');
const wf04End = wfSrc.indexOf('// WF-05:', wf04Start);
const wf04Block = wfSrc.slice(wf04Start, wf04End);
const FORBIDDEN = ['cáp 5 chân', 'chế độ A-B', 'MODE A-B', 't_B', 't_A', 'digital-timer', 'photogate-sensor', 'inclined-track', 'MC-963', 'ngắt chùm tia', 'thạch anh', 'x_B - x_A', 'A-B'];
for (const f of FORBIDDEN) {
  check(`khối WF-04 không còn "${f}"`, !wf04Block.includes(f), '');
}
check("khối WF-04 nói rõ 'đồng hồ bấm giây'", (wf04Block.match(/đồng hồ bấm giây/g) || []).length >= 3, '');
check("khối WF-04 nói rõ 'chưa có trong app'", wf04Block.includes('chưa có trong app'), '');
check("khối WF-04 ghi rõ 'V34 không mở khóa WF-04'", wf04Block.includes('V34 không mở khóa WF-04') || wf04Block.includes('KHÔNG mở khóa'), '');
const joinedBlock = wf04Block.replace(/\n/g, ' ');
const photogateHits = [...joinedBlock.matchAll(/cổng quang/g)];
const photogateCtxOk = (m: RegExpMatchArray): boolean => {
  const ctx = joinedBlock.slice(Math.max(0, (m.index ?? 0) - 90), (m.index ?? 0) + 50);
  return ctx.includes('chưa') || ctx.includes('không phải') || ctx.includes('Đã bố trí máng nghiêng và 2 cổng quang điện');
};
check(
  "mọi lần nhắc 'cổng quang' đều gắn với 'chưa'/'không phải' (trừ reason pass s1b — trạng thái giả định khi asset tồn tại)",
  photogateHits.every(photogateCtxOk),
  photogateHits.filter((m) => !photogateCtxOk(m)).map((m) => joinedBlock.slice(Math.max(0, (m.index ?? 0) - 40), (m.index ?? 0) + 30)).join(' | ') || 'ok',
);
check('title WF-04 là đo bằng đồng hồ bấm giây', WF04.titleVi === 'Đo tốc độ chuyển động bằng đồng hồ bấm giây', WF04.titleVi);
check('titleEn WF-04 không nhắc photogate như phương pháp hiện có', WF04.titleEn === 'Measure the speed of motion with a stopwatch', WF04.titleEn);
check('description WF-04 ghi rõ Δt là thời gian bấm tay', WF04.descriptionVi.includes('Δt là thời gian bấm tay'), '');
check('b.1 requiredArchetypes rỗng (bỏ máng/cổng chết)', JSON.stringify(s1.requiredArchetypes) === '[]', JSON.stringify(s1.requiredArchetypes));
check("b.2/b.3 requiredArchetypes = ['digital-stopwatch']", JSON.stringify(s2.requiredArchetypes) === JSON.stringify(['digital-stopwatch']) && JSON.stringify(s3.requiredArchetypes) === JSON.stringify(['digital-stopwatch']), `${JSON.stringify(s2.requiredArchetypes)} / ${JSON.stringify(s3.requiredArchetypes)}`);
check('b.2 không còn công thức t_B − t_A', !s2.mathFormulaLatex.includes('t_B') && s2.mathFormulaLatex.includes('dừng') && s2.mathFormulaLatex.includes('bắt đầu'), s2.mathFormulaLatex);

// ---------------------------------------------------------------- §2 guard b.1 (OR)
console.log('\n--- §2 Guard b.1: điều kiện OR, fail-trung-thực ---');
check('source dùng điều kiện OR với ngưỡng 2 cổng', wfSrc.includes('if (!track || gates.length < 2)'), '');
check('source không còn điều kiện AND cũ', !wfSrc.includes('if (!track && gates.length < 1)'), '');
const r1Empty = s1.validationGuard([]);
check('b.1 bench trống → fail s1a', !r1Empty.isPassed && r1Empty.reasonKey === 'guard.wf04.s1a', r1Empty.reasonKey);
const r1TrackOnly = s1.validationGuard([fake('OL3D-EQP-TRK-9999')] as any);
check('b.1 chỉ có máng (không cổng) → fail s1a (OR sửa pass giả cũ)', !r1TrackOnly.isPassed && r1TrackOnly.reasonKey === 'guard.wf04.s1a', r1TrackOnly.reasonKey);
const r1GatesOnly = s1.validationGuard([fake('OL3D-EQP-PHO-9999'), fake('OL3D-EQP-PHO-9998')] as any);
check('b.1 chỉ có 2 cổng (không máng) → fail s1a (OR sửa pass giả cũ)', !r1GatesOnly.isPassed && r1GatesOnly.reasonKey === 'guard.wf04.s1a', r1GatesOnly.reasonKey);
const r1OneGate = s1.validationGuard([fake('OL3D-EQP-TRK-9999'), fake('OL3D-EQP-PHO-9999')] as any);
check('b.1 máng + 1 cổng → fail s1a (cần đủ 2 cổng)', !r1OneGate.isPassed && r1OneGate.reasonKey === 'guard.wf04.s1a', r1OneGate.reasonKey);
const r1Full = s1.validationGuard([fake('OL3D-EQP-TRK-9999'), fake('OL3D-EQP-PHO-9999'), fake('OL3D-EQP-PHO-9998')] as any);
check('b.1 máng + 2 cổng (fixture giả) → pass s1b', r1Full.isPassed && r1Full.reasonKey === 'guard.wf04.s1b', r1Full.reasonKey);
check('không có asset thật nào chứa TRK/RAL/PHO/GAT → b.1 không bao giờ pass trong app thật', !['TRK', 'RAL', 'PHO', 'GAT'].some((p) => [...catalogIds].some((id) => id.includes(p))), '');
check('reason s1a vi/en đồng bộ với workflow', viWf04.s1a === r1Empty.reasonVi && enWf04.s1a === 'Inclined track and photogates are not in the app yet — this step cannot be done', `${viWf04.s1a} / ${enWf04.s1a}`);

// ---------------------------------------------------------------- §3 guard b.2
console.log('\n--- §3 Guard b.2: đồng hồ bấm giây, không chế độ A-B ---');
const r2Empty = s2.validationGuard([]);
check('b.2 không có đồng hồ → fail s2a', !r2Empty.isPassed && r2Empty.reasonKey === 'guard.wf04.s2a', r2Empty.reasonKey);
const r2Ok = s2.validationGuard([stw(0)] as any);
check('b.2 có STW-0001 → pass s2b', r2Ok.isPassed && r2Ok.reasonKey === 'guard.wf04.s2b', r2Ok.reasonKey);
check("reason s2b không nhắc 'A-B'", !r2Ok.reasonVi.includes('A-B') && r2Ok.reasonVi.includes('bằng tay'), r2Ok.reasonVi);
check('reason s2b vi/en đồng bộ', viWf04.s2b === r2Ok.reasonVi && enWf04.s2b === 'Stopwatch ready to measure a time interval by hand', '');

// ---------------------------------------------------------------- §4 guard b.3 (S1)
console.log('\n--- §4 Guard b.3 (S1): gắn với viên bi + cảnh báo ≤ 2 tick ---');
const r3NoTimer = s3.validationGuard([]);
check('b.3 không có đồng hồ → fail s3a', !r3NoTimer.isPassed && r3NoTimer.reasonKey === 'guard.wf04.s3a', r3NoTimer.reasonKey);
const r3NoBall = s3.validationGuard([stw(1.35)] as any);
check('b.3 đồng hồ có Δt nhưng không có viên bi → fail s3e (mới, V34 S1)', !r3NoBall.isPassed && r3NoBall.reasonKey === 'guard.wf04.s3e', r3NoBall.reasonKey);
check('reason s3e vi/en đồng bộ', viWf04.s3e === r3NoBall.reasonVi && enWf04.s3e === 'No steel ball on the bench yet — the ball is needed to measure its speed', '');
const r3NoTime = s3.validationGuard([stw(undefined), sph()] as any);
check('b.3 có bi + đồng hồ nhưng chưa bấm → fail s3b', !r3NoTime.isPassed && r3NoTime.reasonKey === 'guard.wf04.s3b', r3NoTime.reasonKey);
check('hint s3b hướng dẫn bấm giờ bằng tay, không nhắc cổng quang', (r3NoTime as any).hintVi?.includes('Bấm Bắt đầu') && !(r3NoTime as any).hintVi?.includes('cổng quang'), (r3NoTime as any).hintVi);
const r3Zero = s3.validationGuard([stw(0), sph()] as any);
check('b.3 Δt = 0 → fail s3c', !r3Zero.isPassed && r3Zero.reasonKey === 'guard.wf04.s3c', r3Zero.reasonKey);
check('hint s3c hướng dẫn bấm lại, không nhắc cổng quang', (r3Zero as any).hintVi?.includes('Bấm lại') && !(r3Zero as any).hintVi?.includes('cổng quang'), (r3Zero as any).hintVi);
const r3OneTick = s3.validationGuard([stw(0.45), sph()] as any);
check('b.3 Δt = 0,45 s (1 tick) → pass s3f kèm cảnh báo', r3OneTick.isPassed && r3OneTick.reasonKey === 'guard.wf04.s3f' && r3OneTick.reasonVi.includes('Cảnh báo'), `${r3OneTick.reasonKey} — ${r3OneTick.reasonVi}`);
const r3TwoTicks = s3.validationGuard([stw(0.9), sph()] as any);
check('b.3 Δt = 0,90 s (2 tick) → pass s3f kèm cảnh báo', r3TwoTicks.isPassed && r3TwoTicks.reasonKey === 'guard.wf04.s3f' && r3TwoTicks.reasonVi.includes('Cảnh báo'), r3TwoTicks.reasonKey);
check('b.3 Δt = 0,90 s: p1=0.56, p2=0.16', (r3TwoTicks.reasonParams as any)?.p1 === '0.56' && (r3TwoTicks.reasonParams as any)?.p2 === '0.16', JSON.stringify(r3TwoTicks.reasonParams));
const r3Pass = s3.validationGuard([stw(1.35), sph()] as any);
check('b.3 Δt = 1,35 s (3 tick) → pass s3d, không cảnh báo', r3Pass.isPassed && r3Pass.reasonKey === 'guard.wf04.s3d' && !r3Pass.reasonVi.includes('Cảnh báo'), r3Pass.reasonKey);
check('b.3 Δt = 1,35 s: p0=1.350, p1=0.37, p2=0.07', (r3Pass.reasonParams as any)?.p0 === '1.350' && (r3Pass.reasonParams as any)?.p1 === '0.37' && (r3Pass.reasonParams as any)?.p2 === '0.07', JSON.stringify(r3Pass.reasonParams));
check("reason pass ghi rõ 'Δt bấm tay'", r3Pass.reasonVi.includes('Δt bấm tay'), r3Pass.reasonVi);
check("reason pass ghi rõ s = 0,50 m là giả định theo đề bài (S2)", r3Pass.reasonVi.includes('s = 0,50 m — giả định theo đề bài'), r3Pass.reasonVi);
for (const [label, r] of [['s3d', r3Pass], ['s3f', r3OneTick], ['s3e', r3NoBall]] as const) {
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
check('en s3d dịch đúng ý "assumed from the problem statement" + "timed by hand"', enWf04.s3d.includes('assumed from the problem statement') && enWf04.s3d.includes('timed by hand'), enWf04.s3d);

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
check("không còn 'photogate-sensor' / 'inclined-track' trong workflow", !wfSrc.includes('photogate-sensor') && !wfSrc.includes('inclined-track'), '');
const appLines = appSrc.split('\n');
const commitSlotLine = appLines.findIndex((l) => l.includes("case 'commit-slot':")) + 1;
check("S-5 claim 1 SAI: case 'commit-slot' ở App.tsx:2709 sau V35 (2708 trước V35; V35 thêm 1 dòng init isClosed ở App.tsx — doc V33 ghi đúng ở thời điểm V33, không sửa)", commitSlotLine === 2709, `got ${commitSlotLine}`);
check('S-5 claim 2 ĐÚNG: handSession.ts không còn App.tsx:1732 (V35 dời +1)', !handSessionSrc.includes('App.tsx:1732'), '');
check('S-5 claim 2 ĐÚNG: handSession.ts ghi App.tsx:1733', handSessionSrc.includes('App.tsx:1733'), '');
check("App.tsx:1733 đúng là dòng `if (...attachmentSlot === 'shelf')` của reconcile kệ", appLines[1732].includes("if (inst.instanceState.attachmentSlot === 'shelf')"), appLines[1732]);

// ---------------------------------------------------------------- §7 hồi quy
console.log('\n--- §7 Hồi quy: V15 / V32 / V33 / i18n ---');
for (const s of [
  { name: 'verify-vong15-gum-remaining', file: 'scripts/verify-vong15-gum-remaining.ts', expected: 82 },
  { name: 'verify-vong32-rotate-race', file: 'scripts/verify-vong32-rotate-race.ts', expected: 89 },
  { name: 'verify-vong33-a2-shelf', file: 'scripts/verify-vong33-a2-shelf.ts', expected: 77 },
] as const) {
  try {
    const out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const matches = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED/g)];
    const m = matches.length > 0 ? matches[matches.length - 1] : null;
    const n = m ? Number(m[1]) : -1;
    const f = m ? Number(m[2]) : -1;
    check(`${s.name}: ${s.expected} PASSED, 0 FAILED`, n === s.expected && f === 0, `được ${n} PASSED, ${f} FAILED`);
  } catch {
    check(`${s.name}: exit 0 + ${s.expected} PASSED`, false, 'script exit != 0');
  }
}
try {
  const out = execSync('npx tsx scripts/verify-i18n.ts', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const m = out.match(/(\d+) PASSED, (\d+) FAILED, (\d+) SKIPPED/);
  // V37: 260/0/1 (trước V37 là 256/0/2 — probe N9 render card khi đó SKIP;
  // V37 bỏ import CSS KaTeX thừa khỏi MathFormula nên N9 render thật, +4
  // PASS, −1 SKIP; chỉ còn N10 skip vì modal cần window).
  check('verify-i18n: 260 PASSED / 0 FAILED / 1 SKIP', !!m && Number(m[1]) === 260 && Number(m[2]) === 0 && Number(m[3]) === 1, m ? m[0] : 'không parse được tổng kết');
} catch {
  check('verify-i18n: exit 0 + 260 PASSED', false, 'script exit != 0');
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
if (failed > 0) process.exit(1);
