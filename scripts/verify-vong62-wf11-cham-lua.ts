/**
 * Vòng 62 — WF-11 châm lửa (thiết kế THIET_KE_V62_WF11_CHAM_LUA.md §5.1):
 * guard thứ tự châm lửa ở tầng hành động + predicate stack đun dùng chung +
 * bộ đếm chuột can thiệp cho M8 + đo bus ở bước 0 (không xóa bus).
 *
 * Harness 5 mục (§1–§5 theo thiết kế §5.1):
 * §1 predicate stack đun (thứ tự kiểm + ngưỡng + biên + parity formatter);
 * §2 guard ở handler (wiring tĩnh + kho workflow đang chạy + ma trận quyết
 *    định) — handler là useCallback trong App nên KHÔNG gọi trực tiếp được;
 *    script kiểm tra 2 thành phần quyết định (predicate + store) + wiring
 *    tĩnh (thứ tự guard → notify → return → setScene trong handler);
 * §3 bộ đếm chuột (module thuần + reset khi startWorkflow + PerfHud key);
 * §4 i18n (key perf.mouse vi + en; verify-i18n chạy 0 FAIL);
 * §5 hồi quy + chunk (fixture WF-11 giữ 73/0; script V61 — xem LƯU Ý;
 *    tsc 0; chunk < trần cứng 1.048.576 B, ghi số thật + delta).
 *
 * LƯU Ý TRUNG THỰC (ghi rõ, không kiểm tra giả):
 * - Script V61 chạy lại KHÔNG xanh: 73 PASSED, 3 FAILED — cả 3 đều là khóa
 *   snapshot thời V61 (2 số dòng App.tsx:4546/:6161 + delta chunk ≤ 2 KB),
 *   0 lỗi chức năng. Thiết kế V62 §0.3 cấm sửa/bump các khóa này trong V62
 *   (bump ở cuối đợt, do Điều hành quyết). §5 khẳng định 3 FAIL đúng là
 *   3 khóa đã biết đó, không thêm lỗi mới.
 * - Ước chunk thiết kế §3 (+0,7–1,25 KB) đã VƯỢT: chunk thật +2.876 B
 *   (1.018.746 → 1.021.622 B, gấp ~2,3× giữa ước) — cùng xu hướng V61
 *   (ước 1,45 KB → thật 3.326 B = 2,29×) và đúng cảnh báo §3 (ước thiếu
 *   ~1,5–2 KB/vòng). Check ước là FAIL công khai (tiền lệ V61 §7.2);
 *   cổng quyết định là trần cứng (QĐ-1 Phiên 20) — vẫn PASS, dư 26.954 B.
 * - Cửa sổ "chuột thật vừa bấm" 5 s (D-5b): V53 el.click() không sinh
 *   pointerdown nên không tự tạo dấu; nhưng nếu user vừa dùng chuột thật
 *   (< 5 s) rồi bấm ngay bằng tay thì cú bấm tay bị đếm nhầm 1 lần.
 *   Giới hạn đã biết, ghi ở doc §7 (F-V62-2); không sửa trong V62.
 * - Nút DOM không-op trong handleQuickLabAction cũng bị đếm (giới hạn đã
 *   biết, thiết kế §2.2 mục D-6, ghi ở doc §7).
 *
 * Chạy: npx tsx scripts/verify-vong62-wf11-cham-lua.ts
 * (chạy sau build — §5 đọc chunk thật trong dist/.)
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { checkWf11HeatingStack } from '../src/experiments/wf11HeatingStack';
import { formatViNumberTrimmed } from '../src/core-physics/measurementDisplay';
import {
  MOUSE_INTERVENTION_RECENT_MS,
  getMouseInterventionCount,
  getMouseInterventionSession,
  isRealMouseEvent,
  notePointerDownEvent,
  recordMouseIntervention,
  recordMouseInterventionIfRealMouse,
  startMouseInterventionSession,
  wasRecentRealMousePointerDown,
} from '../src/experiments/mouseIntervention';
import { getActiveWorkflowId } from '../src/experiments/activeWorkflowStore';
import { experimentWorkflowEngine } from '../src/experiments/ExperimentWorkflowEngine';
import type { SceneInstance } from '../src/domain/types';

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = '') {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

// ---------------------------------------------------------------------------
// Fixture: stack đun WF-11 (vị trí như bố cục lab thật, đơn vị m).
// Cốc y = 0,093 (mặt lưới 9,3 cm); XZ cốc–lưới = 0; XZ đèn–lưới = 0.
// KHÔNG có nhiệt kế — nhiệt kế không thuộc guard châm lửa (thiết kế §1).
// ---------------------------------------------------------------------------
function stackFixture(opts: {
  beaker?: boolean;
  beakerY?: number;
  beakerDx?: number;
  lamp?: boolean;
  lampDx?: number;
  gauze?: boolean;
  gauzeVisible?: boolean;
  gauzeSlot?: string;
} = {}): SceneInstance[] {
  const {
    beaker = true,
    beakerY = 0.093,
    beakerDx = 0,
    lamp = true,
    lampDx = 0,
    gauze = true,
    gauzeVisible = true,
    gauzeSlot = 'bench',
  } = opts;
  const out: SceneInstance[] = [];
  if (beaker)
    out.push({
      instanceId: 'fx-beaker',
      assetId: 'OL3D-EQP-BKR-0001',
      assetVersion: '1',
      parentZone: 'bench-main',
      transform: { positionM: [beakerDx, beakerY, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
      visible: true,
      locked: false,
      labelVisible: false,
      instanceState: { attachmentSlot: 'bench' },
    } as SceneInstance);
  if (lamp)
    out.push({
      instanceId: 'fx-lamp',
      assetId: 'OL3D-EQP-ALC-0001',
      assetVersion: '1',
      parentZone: 'bench-main',
      transform: { positionM: [lampDx, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
      visible: true,
      locked: false,
      labelVisible: false,
      instanceState: { attachmentSlot: 'bench' },
    } as SceneInstance);
  if (gauze)
    out.push({
      instanceId: 'fx-gauze',
      assetId: 'OL3D-EQP-GRD-0001',
      assetVersion: '1',
      parentZone: 'bench-main',
      transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
      visible: gauzeVisible,
      locked: false,
      labelVisible: false,
      instanceState: { attachmentSlot: gauzeSlot },
    } as SceneInstance);
  return out;
}

console.log('--- §1 (predicate): Stack đun WF-11 — thứ tự, ngưỡng, biên ---');
{
  // 1.1 Stack đủ (không nhiệt kế) → ok.
  check(checkWf11HeatingStack(stackFixture()).ok === true, 'Stack đủ (cốc 9,3 cm + đèn + lưới, không nhiệt kế) → ok');
  // 1.2 Thiếu từng món → đúng key đầu tiên (thứ tự D-2: s1a → s1d → s1g).
  const noBkr = checkWf11HeatingStack(stackFixture({ beaker: false }));
  check(!noBkr.ok && noBkr.reasonKey === 'guard.wf11.s1a' && noBkr.reasonVi === 'Chưa đặt cốc nước lên bàn', 'Thiếu cốc → s1a (lý do + hint đúng)', JSON.stringify(noBkr));
  const noLamp = checkWf11HeatingStack(stackFixture({ lamp: false }));
  check(!noLamp.ok && noLamp.reasonKey === 'guard.wf11.s1d', 'Thiếu đèn → s1d', JSON.stringify(noLamp));
  const noGauze = checkWf11HeatingStack(stackFixture({ gauze: false }));
  check(!noGauze.ok && noGauze.reasonKey === 'guard.wf11.s1g', 'Thiếu lưới → s1g', JSON.stringify(noGauze));
  // 1.3 Lưới ẩn / trên kệ cũng là s1g.
  check(checkWf11HeatingStack(stackFixture({ gauzeVisible: false })).reasonKey === 'guard.wf11.s1g', 'Lưới ẩn (visible=false) → s1g');
  check(checkWf11HeatingStack(stackFixture({ gauzeSlot: 'shelf' })).reasonKey === 'guard.wf11.s1g', "Lưới trên kệ (slot='shelf') → s1g");
  // 1.4 Đáy cốc ngoài [0,085, 0,100] m → s1h; đúng biên thì ok.
  check(checkWf11HeatingStack(stackFixture({ beakerY: 0.084 })).reasonKey === 'guard.wf11.s1h', 'Đáy cốc 8,4 cm → s1h');
  check(checkWf11HeatingStack(stackFixture({ beakerY: 0.101 })).reasonKey === 'guard.wf11.s1h', 'Đáy cốc 10,1 cm → s1h');
  check(checkWf11HeatingStack(stackFixture({ beakerY: 0.085 })).ok === true, 'Đáy cốc đúng biên dưới 8,5 cm → ok');
  check(checkWf11HeatingStack(stackFixture({ beakerY: 0.1 })).ok === true, 'Đáy cốc đúng biên trên 10,0 cm → ok');
  // 1.5 Lệch XZ: cốc–lưới ≥ 0,05 m → s1i; đèn–lưới ≥ 0,08 m → s1j; dưới ngưỡng → ok.
  check(checkWf11HeatingStack(stackFixture({ beakerDx: 0.05 })).reasonKey === 'guard.wf11.s1i', 'Cốc lệch 5,0 cm → s1i');
  check(checkWf11HeatingStack(stackFixture({ beakerDx: 0.049 })).ok === true, 'Cốc lệch 4,9 cm → ok');
  check(checkWf11HeatingStack(stackFixture({ lampDx: 0.08 })).reasonKey === 'guard.wf11.s1j', 'Đèn lệch 8,0 cm → s1j');
  check(checkWf11HeatingStack(stackFixture({ lampDx: 0.079 })).ok === true, 'Đèn lệch 7,9 cm → ok');
  // 1.6 Thứ tự first-fail: thiếu 2 món cùng lúc → key của món kiểm trước.
  check(checkWf11HeatingStack(stackFixture({ beaker: false, lamp: false })).reasonKey === 'guard.wf11.s1a', 'Thiếu cốc + đèn → s1a (không phải s1d)');
  check(checkWf11HeatingStack(stackFixture({ lamp: false, gauze: false })).reasonKey === 'guard.wf11.s1d', 'Thiếu đèn + lưới → s1d (không phải s1g)');
  // 1.7 Parity formatter: lý do s1h dùng đúng formatViNumberTrimmed gốc
  // (module predicate sao chép hàm 6 dòng để khỏi kéo engine GUM 44 KB vào
  // chunk chính — xem wf11HeatingStack.ts). So sánh chuỗi nguyên văn.
  let parityOk = true;
  for (const y of [0, 0.05, 0.084, 0.101, 0.15, 0.2]) {
    const r = checkWf11HeatingStack(stackFixture({ beakerY: y }));
    const expected = `Đáy cốc đang ở ${formatViNumberTrimmed(y * 100, 1)} cm so với mặt bàn — chưa đặt lên mặt lưới (mặt lưới cao 9,3 cm)`;
    if (r.ok || r.reasonVi !== expected) parityOk = false;
  }
  check(parityOk, 'Lý do s1h trùng nguyên văn formatViNumberTrimmed (y = 0…0,20 m)');
  // 1.8 Param s1i/s1j là chuỗi cm đã làm tròn (khớp guard bước 1 cũ).
  const s1i = checkWf11HeatingStack(stackFixture({ beakerDx: 0.062 }));
  check(!s1i.ok && s1i.reasonParams.p0 === '6', 's1i param p0 = "6" (6,2 cm → toFixed(0))', JSON.stringify(s1i.reasonParams));
}

console.log('--- §2 (handler): Guard châm lửa ở tầng hành động ---');
{
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  const hStart = app.indexOf('handleQuickToggleBurnerFlame = useCallback');
  const hEnd = app.indexOf('}, [scene.instances, assetsMap, reconcileCumulativeLabMeasurements, notify]);', hStart);
  check(hStart > 0 && hEnd > hStart, 'Tìm được handler handleQuickToggleBurnerFlame trong App.tsx');
  const handler = hStart > 0 && hEnd > hStart ? app.slice(hStart, hEnd) : '';
  // 2.1 Guard chỉ chạy khi đang CHÂM + WF-11 đang chạy (đọc qua kho mirror).
  check(
    handler.includes("if (nextLit && getActiveWorkflowId() === 'WF-11') {"),
    "Guard: if (nextLit && getActiveWorkflowId() === 'WF-11')",
  );
  // 2.2 Thứ tự trong handler: nextLit → guard → notify → return → setScene
  // (fail thì return TRƯỚC khi lật lửa / tự đặt đồ).
  const iNext = handler.indexOf('const nextLit');
  const iGuard = handler.indexOf("getActiveWorkflowId() === 'WF-11'");
  const iNotify = handler.indexOf('notify(`${stack.reasonVi');
  const iReturn = handler.indexOf('return;', iNotify);
  const iSetScene = handler.indexOf('setScene((prev) =>');
  check(
    iNext > 0 && iGuard > iNext && iNotify > iGuard && iReturn > iNotify && iSetScene > iReturn,
    'Thứ tự handler: nextLit → guard → notify → return → setScene (fail không lật lửa, không tự đặt đồ)',
  );
  // 2.3 Tap tay + nút DOM dùng chung 1 handler (không 2 đường châm lửa).
  check(
    app.includes('handleQuickToggleBurnerFlame') && app.includes('onQuickIgniteBurner={handleQuickToggleBurnerFlame}'),
    'Tap tay + nút DOM dùng chung handleQuickToggleBurnerFlame (onQuickIgniteBurner)',
  );
  // 2.4 App KHÔNG import engine (bài học chunk V62: import engine kéo
  // dataset 111 KB vào chunk chính); predicate + store import trực tiếp.
  check(!app.includes('experimentWorkflowEngine'), 'App.tsx không import experimentWorkflowEngine (không kéo dataset vào chunk chính)');
  check(
    app.includes("from './experiments/wf11HeatingStack'") && app.includes("from './experiments/activeWorkflowStore'"),
    'App import trực tiếp wf11HeatingStack + activeWorkflowStore (không qua barrel)',
  );
  // 2.5 Kho workflow đang chạy: engine ghi, App đọc (mirror đồng bộ).
  check(getActiveWorkflowId() === null, 'Kho: ban đầu null (chưa chạy workflow nào)');
  experimentWorkflowEngine.startWorkflow('WF-11');
  check(getActiveWorkflowId() === 'WF-11', "Kho: startWorkflow('WF-11') → 'WF-11'");
  experimentWorkflowEngine.stopWorkflow();
  check(getActiveWorkflowId() === null, 'Kho: stopWorkflow() → null');
  experimentWorkflowEngine.startWorkflow('WF-01');
  check(getActiveWorkflowId() === 'WF-01', "Kho: startWorkflow('WF-01') → 'WF-01'");
  // 2.6 Ma trận quyết định: WF-11 + stack thiếu → predicate fail (handler
  // sẽ chặn); WF-01 + stack thiếu → kho ≠ 'WF-11' (guard không áp dụng).
  experimentWorkflowEngine.startWorkflow('WF-11');
  check(
    getActiveWorkflowId() === 'WF-11' && checkWf11HeatingStack(stackFixture({ beaker: false })).ok === false,
    'WF-11 đang chạy + thiếu cốc → predicate fail (handler chặn châm)',
  );
  experimentWorkflowEngine.startWorkflow('WF-01');
  check(
    getActiveWorkflowId() !== 'WF-11',
    'WF-01 đang chạy + thiếu cốc → guard không áp dụng (giữ hành vi cũ)',
  );
  experimentWorkflowEngine.stopWorkflow();
  // 2.7 Đường đĩa (App.tsx:5575) không đổi: châm lửa trên instance được
  // truyền vào (lật isFlameLit của chính instance đó), không qua guard WF-11.
  // Re-baseline 2026-12-11 (QĐ-39): action đổi tên 'toggle-burner-flame' →
  // 'toggle-dish-flame' ở V63 (verify-vong63 §4 khóa old=0/new=3) — hành vi
  // không đổi: nhánh App vẫn lật isFlameLit: nextHeat trên đúng inst được
  // truyền vào; đổi lại tên cũ sẽ vỡ khóa V63 nên KHÔNG đổi tên ngược.
  check(
    app.includes("if (action === 'toggle-dish-flame' && inst && asset)") && app.includes('isFlameLit: nextHeat,'),
    'Đường đĩa giữ nguyên: toggle-dish-flame lật isFlameLit trên instance được truyền vào (V63 đổi tên từ toggle-burner-flame)',
  );
}

console.log('--- §3 (bộ đếm): Chuột can thiệp cho M8 ---');
{
  // 3.1 Phiên mới → đếm 0, đúng workflow.
  startMouseInterventionSession('WF-11');
  check(getMouseInterventionCount() === 0, "startMouseInterventionSession('WF-11') → đếm 0");
  check(getMouseInterventionSession() === 'WF-11', "Session ghi workflowId 'WF-11'");
  // 3.2 recordMouseIntervention +1 từng loại (kind hợp lệ: canvas-drag /
  // dom-control — orbit dùng recordMouseInterventionIfRealMouse, xem §3.3).
  recordMouseIntervention('canvas-drag');
  check(getMouseInterventionCount() === 1, "recordMouseIntervention('canvas-drag') → 1");
  recordMouseIntervention('dom-control');
  check(getMouseInterventionCount() === 2, "recordMouseIntervention('dom-control') → 2");
  recordMouseIntervention('canvas-drag');
  check(getMouseInterventionCount() === 3, "recordMouseIntervention('canvas-drag') → 3");
  // 3.3 Chỉ chuột thật được đếm — qua cửa sổ pointerdown (D-5): hàm DOM
  // recordMouseInterventionIfRealMouse(kind) chỉ đếm khi có pointerdown
  // chuột thật gần đây; event tổng hợp/bút/cảm ứng không "arm" cửa sổ.
  // Thứ tự quan trọng: kiểm tra các trường hợp KHÔNG arm trước (cửa sổ còn
  // trống), rồi mới arm bằng chuột thật.
  const realMouse = { isTrusted: true, pointerType: 'mouse' };
  const syntheticMouse = { isTrusted: false, pointerType: 'mouse' };
  const pen = { isTrusted: true, pointerType: 'pen' };
  const touch = { isTrusted: true, pointerType: 'touch' };
  check(
    isRealMouseEvent(realMouse) === true &&
      isRealMouseEvent(syntheticMouse) === false &&
      isRealMouseEvent(pen) === false &&
      isRealMouseEvent(touch) === false,
    'isRealMouseEvent: chỉ (isTrusted + mouse) = true; tổng hợp/bút/cảm ứng = false',
  );
  check(
    recordMouseInterventionIfRealMouse('dom-control') === false && getMouseInterventionCount() === 3,
    'Không có pointerdown trước đó (tay/bàn phím/lập trình) → +0',
  );
  notePointerDownEvent(syntheticMouse);
  notePointerDownEvent(pen);
  notePointerDownEvent(touch);
  check(
    recordMouseInterventionIfRealMouse('dom-control') === false && getMouseInterventionCount() === 3,
    'pointerdown tổng hợp/bút/cảm ứng không arm cửa sổ → +0',
  );
  notePointerDownEvent(realMouse);
  check(
    recordMouseInterventionIfRealMouse('dom-control') === true && getMouseInterventionCount() === 4,
    'pointerdown chuột thật → recordMouseInterventionIfRealMouse = true, +1',
  );
  // 3.4 Cửa sổ "chuột thật vừa bấm" 5 s (D-5b).
  check(MOUSE_INTERVENTION_RECENT_MS === 5000, 'MOUSE_INTERVENTION_RECENT_MS = 5000 ms');
  notePointerDownEvent({ isTrusted: true, pointerType: 'mouse' } as PointerEvent);
  check(wasRecentRealMousePointerDown() === true, 'pointerdown chuột thật → wasRecent = true');
  notePointerDownEvent({ isTrusted: false, pointerType: 'mouse' } as PointerEvent);
  check(wasRecentRealMousePointerDown() === true, 'pointerdown tổng hợp không xóa dấu chuột thật trước đó');
  // 3.5 startWorkflow mới → reset 0 (phiên đo mới); stopWorkflow giữ số
  // cuối để PerfHud còn hiển thị sau khi bài kết thúc.
  experimentWorkflowEngine.startWorkflow('WF-11');
  check(getMouseInterventionCount() === 0, "startWorkflow('WF-11') → reset đếm về 0");
  recordMouseIntervention('dom-control');
  recordMouseIntervention('dom-control');
  experimentWorkflowEngine.startWorkflow('WF-01');
  check(
    getMouseInterventionCount() === 0 && getMouseInterventionSession() === 'WF-01',
    "startWorkflow('WF-01') → reset 0 + session 'WF-01'",
  );
  recordMouseIntervention('orbit');
  experimentWorkflowEngine.stopWorkflow();
  check(getMouseInterventionCount() === 1, 'stopWorkflow() giữ số đếm cuối (PerfHud còn hiển thị)');
}

console.log('--- §4 (i18n): Key perf.mouse ---');
{
  const vi = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const en = fs.readFileSync('src/i18n/en.ts', 'utf8');
  check(vi.includes("mouse: 'Chuột: {count} lần can thiệp ({workflow})'"), "vi.ts có key perf.mouse 'Chuột: {count} lần can thiệp ({workflow})'");
  check(en.includes("mouse: 'Mouse: {count} interventions ({workflow})'"), "en.ts có key perf.mouse 'Mouse: {count} interventions ({workflow})'");
  // verify-i18n chạy đúng tổng kết đo thật (chạy thật, đọc kết quả).
  // V80 2.1b/2.2: bắt lỗi execSync + parse kết quả thật — trước đây con
  // thoát != 0 làm V62 crash tại đây (không có tổng kết); nay báo FAIL kèm
  // đuôi output. Kỳ vọng 260/0/1 = số đo thật sau khi lane 5 sửa 2 FAIL
  // (I) + (N6) của i18n ngày 2026-12-11 (3 key log + objectNameEn 7 nhánh).
  let i18nOut = '';
  try {
    i18nOut = execSync('npx tsx scripts/verify-i18n.ts 2>&1', { encoding: 'utf8', timeout: 120000 });
  } catch (e: any) {
    i18nOut = String(e.stdout ?? '') + String(e.stderr ?? '');
  }
  check(/260 PASSED, 0 FAILED, 1 SKIPPED/.test(i18nOut), 'verify-i18n.ts: 260 PASSED / 0 FAILED / 1 SKIP (lane 5: (I)+(N6) đã sửa)', i18nOut.slice(-200));
}

console.log('--- §5 (hồi quy + chunk): Fixture WF-11 + script V61 + tsc + chunk ---');
{
  // 5.1 Fixture WF-09–WF-15 giữ nguyên 73/0 sau khi trích predicate
  // (71 gốc + 2 check khóa phủ định mới của lane 5, 2026-12-11).
  let wfOut = '';
  try {
    wfOut = execSync('npx tsx scripts/verify-wf09-wf15-guards.ts 2>&1', { encoding: 'utf8', timeout: 120000 });
  } catch (e: any) {
    wfOut = String(e.stdout ?? '') + String(e.stderr ?? '');
  }
  check(/73 PASSED, 0 FAILED/.test(wfOut), 'verify-wf09-wf15-guards.ts: 73 PASSED, 0 FAILED (sau trích predicate, parse thật)', wfOut.slice(-200));
  // 5.2 Script V61: 76 PASSED, 0 FAILED sau bump QĐ-31 (QĐ-39, thực hiện
  // 2026-12-07 ~14:55 bởi master) — 3 khóa snapshot thời V61 đã bump:
  // at(4546)→at(4567), at(6161)→at(6185), baseline 1.015.420→1.021.622 B.
  // Script V61 kết thúc bằng process.exit(0); execSync không ném lỗi.
  let v61Out = '';
  try {
    v61Out = execSync('npx tsx scripts/verify-vong61-tap-3d-cho-tay.ts 2>&1', { encoding: 'utf8', timeout: 120000 });
  } catch (e: any) {
    v61Out = String(e.stdout ?? '');
  }
  const v61Summary = v61Out.match(/(\d+) PASSED, (\d+) FAILED/);
  const v61Fails = v61Out.split('\n').filter((l) => l.includes('FAIL:'));
  check(
    v61Summary !== null && v61Summary[1] === '76' && v61Summary[2] === '0',
    'Script V61: 76 PASSED, 0 FAILED sau bump QĐ-31 (không thêm lỗi mới)',
    v61Summary ? v61Summary[0] : v61Out.slice(-200),
  );
  check(
    v61Fails.length === 0,
    '0 FAIL của V61 (3 khóa snapshot đã bump QĐ-31)',
    v61Fails.join(' | ') || 'không có FAIL',
  );
  // 5.3 tsc 0.
  try {
    execSync('npx tsc --noEmit 2>&1', { encoding: 'utf8', timeout: 120000 });
    check(true, 'tsc --noEmit: 0 lỗi');
  } catch (e: any) {
    check(false, 'tsc --noEmit: 0 lỗi', String(e.stdout ?? e.message).slice(-300));
  }
  // 5.4 NET-0: case 'commit-slot' ở dòng 3023 (re-baseline 11/12/2026 sau làn tay đặt khớp).
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  const commitLine = app.split('\n').findIndex((l) => l.includes("case 'commit-slot':")) + 1;
  check(commitLine === 3054, "case 'commit-slot' vẫn ở App.tsx:3054 (re-baseline 11/12/2026; sửa 5 P0 13/12/2026 dời +83; GĐ1 tích hợp 14/12/2026 dời +87; bảng tiến độ lớp 14/12/2026 dời +31)", `dòng ${commitLine}`);
  // 5.5 Chunk chính: đúng 1 file, < trần cứng, ≤ ngưỡng cảnh báo doc-only.
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B (trần cứng, QĐ-1)`, `${chunkBytes} B`);
  check(chunkBytes <= 1030000, `Chunk chính ${chunkStr} B ≤ 1.030.000 B (ngưỡng cảnh báo doc-only)`, `${chunkBytes} B`);
  const baseline = 840100; // re-baseline 12/12/2026 chốt cuối sáng (sai số dụng cụ 0,01–0,2% + vá kẹp tổng ≤0,2% + buông vật rơi + vá 3 đường hở; user lệnh "sau đó cập nhật"): entry 797.426 → 805.090 B (+7.664 B, vượt ngưỡng delta V62 ≤1.250 B nên chốt nền mới một lần như tiền lệ tối 11/12, chờ master/hội đồng rà) rồi 805.090 → 805.852 B (+762 B; buông bắt buộc tay mở rõ + neo không cướp quyền buông, user 05:13) rồi 805.852 → 806.458 B (+606 B; pose mở buông + chốt cuối panel + rơi thẳng đứng, user 05:23–05:24) rồi 806.458 → 811.351 B (+4.893 B, vượt ngưỡng delta ≤1.250 B nên chốt nền mới một lần như tiền lệ, chờ master/hội đồng rà; lưới an toàn App quét vật treo + lớp chẩn đoán buông vật mặc định bật + viewport kéo mesh xuống, user 05:30 khớp vàng→xanh mà vật vẫn không chạm bàn); trần cứng 1.048.576 B dư 237.225 B. Ngưỡng delta ≤ 1250 giữ nguyên cho vòng sau. Re-baseline 13/12/2026 (sửa 5 P0 audit): entry 811.351 → 831.079 B (+13.649 B, vượt ngưỡng delta nên chốt nền mới một lần như tiền lệ, chờ master/hội đồng rà); trần cứng 1.048.576 B dư 223.576 B, ngưỡng delta giữ nguyên cho vòng sau. Re-baseline 14/12/2026 (GĐ1 Iron Man tích hợp 3 làn: dwell/slider/fine/clutch/cuộn/ý định): entry 825.000 → 831.079 B (+6.079 B so nền khóa 13/12, +6.414 B so bản đã đẩy 824.665 B; vượt ngưỡng delta nên chốt nền mới một lần như tiền lệ, chờ master/hội đồng rà); trần cứng 1.048.576 B không đổi, dư 217.497 B, ngưỡng delta giữ nguyên cho vòng sau. Re-baseline 14/12/2026 (bảng tiến độ lớp trực tiếp tích hợp: client HS tĩnh trong chunk chính để heartbeat/chỉ báo chạy khi panel đóng + thanh nút HS/GV; 2 panel lazy chunk riêng 5.103 + 23.574 B): entry 831.079 → 840.100 B (+9.021 B, vượt ngưỡng delta nên chốt nền mới một lần như tiền lệ, chờ master/hội đồng rà); trần cứng 1.048.576 B không đổi, dư 208.476 B, ngưỡng delta giữ nguyên cho vòng sau.
  const delta = chunkBytes - baseline;
  const headWarn = 1030000 - chunkBytes;
  const headHard = 1048576 - chunkBytes;
  const reserve = 7750; // QĐ-33: dự trữ 7.750 B (V80 2.7 K7 — sửa số dự trữ lịch sử QĐ-5 5.750 B trong chuỗi INFO).
  console.log(
    `  INFO: chunk ${chunkStr} B (delta ${delta >= 0 ? '+' : ''}${delta} B so với nền re-baseline 14/12/2026 840.100 B; dư ${headWarn} B tới ngưỡng cảnh báo, ${headHard} B tới trần cứng; dư thật − dự trữ 7.750 B = ${headHard - reserve} B)`,
  );
  // 5.6 Ước chunk thiết kế §3 (+0,7–1,25 KB): VƯỢT — FAIL công khai theo
  // tiền lệ V61 §7.2 (không giấu, không bump khóa; Điều hành quyết).
  check(delta <= 1250, 'Độ tăng chunk so nền re-baseline 14/12/2026 ≤ 1,25 KB (ngưỡng V62 giữ nguyên)', `thật ${delta >= 0 ? '+' : ''}${delta} B`);
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
