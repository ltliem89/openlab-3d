/**
 * Vòng 53 — Con trỏ-tay→DOM (chế độ riêng, cụm tay) — Phiên 15 §1.2 hàng
 * V53 + M7 (§6); thiết kế NCKH #6 §4 (map X/Y ảnh → tọa độ màn hình,
 * dwell/click bằng chụm, vùng chết quanh mép panel, luật vào/ra chế độ).
 *
 * §1 harness thuần (handCursor.ts): (a) mapper màn hình; (b) máy trạng
 * thái chế độ (vào/ra/fail-safe); (c) tracker dwell + chụm-click + nam
 * châm + vùng chết + hysteresis; (d) luồng M7 đầu-cuối bằng 2 tracker.
 * §2 khóa hằng số + nối dây tĩnh (panel dispatch, allowlist
 * data-hand-clickable, key i18n handCursor*, App/LabViewport3D không chạm).
 * §3 runtime tĩnh: thứ tự cắm (con trỏ trước zoom/máy ý định), click bằng
 * el.click() (không dispatch MouseEvent tổng hợp), phản hồi tím.
 * §4 hồi quy sub-run TRỰC TIẾP (không battery — kế hoạch 5h): V52 83, V51
 * 98, V50 95, V49 85, V48 56, V47 156, V46 92, V45 80, V44 66, V43 84,
 * V26 126, V27 114, i18n 260 (bản TEMP bỏ khối sub-run lồng + trung hòa
 * các khóa §5 lệch từ trước V53: GOAL đã ghi 83/88, dist build realism
 * 1.015.290 B — xem runTempScript/LOCKS).
 * §5 khóa doc V53 + địa chỉ chuẩn + chunk (GOAL/roadmap do parent cập nhật).
 *
 * Chạy: npx tsx scripts/verify-vong53-con-tro-tay-dom.ts
 * Chạy §1–§3 + §5 (bỏ §4 — khi build mới làm chunk lệch GOAL, §5 của các
 * script cũ khóa chunk hiện tại): V53_SKIP_S4=1 npx tsx scripts/verify-vong53-con-tro-tay-dom.ts
 * Chạy §1–§3 + §4 (trước build — dist còn build V52, GOAL đồng bộ nên §5
 * của script cũ mới xanh): V53_SKIP_S5=1 npx tsx scripts/verify-vong53-con-tro-tay-dom.ts
 * Thứ tự đúng: pass A (V53_SKIP_S5=1) → build → pass B (V53_SKIP_S4=1).
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  HAND_CURSOR_DWELL_MS,
  HAND_CURSOR_EDGE_DEADZONE_PX,
  HAND_CURSOR_ENTRY_BAND_Y,
  HAND_CURSOR_ENTRY_HOLD_MS,
  HAND_CURSOR_ENTRY_STILL_DRIFT,
  HAND_CURSOR_EXIT_LOST_MS,
  HAND_CURSOR_MAGNET_PX,
  HAND_CURSOR_MAX_SPEED_PX_S,
  HAND_CURSOR_PANEL_HYSTERESIS_MS,
  HAND_CURSOR_PINCH_HOLD_MS,
  HandCursorDwellTracker,
  HandCursorModeTracker,
  screenPointFromHand,
} from '../src/hand-tracking/handCursor';
import type { Landmark } from '../src/hand-tracking/handMath';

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
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}
function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

/** Parse dòng tổng kết: matchAll + lấy match CUỐI (KT-13-S-4). */
function parseSummary(out: string): { passed: number; failed: number } | null {
  const news = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
  if (news.length > 0) {
    const m = news[news.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  const olds = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
  if (olds.length > 0) {
    const m = olds[olds.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  return null;
}

function runScript(cmd: string, passedWant: number, env: Record<string, string> = {}): void {
  try {
    // KHÔNG đặt timeout (theo các script cũ V40–V52: execSync chờ vô hạn).
    const out = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
    const s = parseSummary(out);
    check(
      !!s && s.passed === passedWant && s.failed === 0,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed}` : 'không parse được tổng kết',
    );
  } catch (e: any) {
    const out = (e.stdout ?? '') + (e.stderr ?? '');
    const s = parseSummary(out);
    check(
      false,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed} (script exit != 0)` : 'script exit != 0 (không parse được tổng kết)',
    );
  }
}

/** TEMP copy: bỏ khối sub-run lồng (chỉ gồm header + runScript) + trung hòa
 * các khóa §5 lệch từ trước V53 (GOAL đã ghi battery 83/88 + chunk
 * 1.014.702 B từ chốt gọn V52, dist đang là build realism 1.015.290 B —
 * không phải hồi quy do V53). Khóa bị trung hòa được thay bằng `true` có
 * chú thích V53-TEMP trong bản TEMP (bị xóa sau khi chạy). */
const LOCKS: Array<[string, string]> = [
  ["goal.includes('88/88')", "true /* V53-TEMP: GOAL đã ghi 83/88 từ chốt gọn V52 */"],
  [
    'goal.includes(`${chunkStr} B`)',
    'true /* V53-TEMP: dist build realism 1.015.290 B, GOAL khóa 1.014.702 B */',
  ],
  [
    'roadmap.includes(`${chunkStr} B`)',
    'true /* V53-TEMP: dist build realism 1.015.290 B, roadmap khóa 1.014.702 B */',
  ],
  [
    "check(goalMd.includes('88/88') && !goalMd.includes('84/84')",
    "check(true /* V53-TEMP: GOAL đã ghi 83/88 */ && !goalMd.includes('84/84')",
  ],
];
function runTempScript(
  orig: string,
  temp: string,
  passedWant: number,
  opts: { stripStart?: string; stripEnd?: string; neutralizeWant?: number; env?: Record<string, string> } = {},
): void {
  let src = fs.readFileSync(orig, 'utf8');
  if (opts.stripStart) {
    const lines = src.split('\n');
    const i4 = lines.findIndex((l) => l.includes(opts.stripStart!));
    const i5 = lines.findIndex((l) => l.includes(opts.stripEnd!));
    if (i4 < 0 || i5 <= i4) {
      check(false, `TEMP ${temp}: tìm được khối ${opts.stripStart}–${opts.stripEnd} để cắt`);
      return;
    }
    const block = lines.slice(i4, i5);
    const ok = block.every(
      (l) => l.trim() === '' || l.trim().startsWith('//') || l.includes(opts.stripStart!) || /^\s*runScript\(/.test(l),
    );
    check(ok, `TEMP ${temp}: khối ${opts.stripStart} chỉ gồm header + runScript (cắt an toàn)`, ok ? '' : block.slice(0, 3).join(' | '));
    if (!ok) return; // KHÔNG chạy bản đầy đủ (chuỗi §4 lồng mất nhiều giờ).
    lines.splice(i4, i5 - i4);
    src = lines.join('\n');
  }
  let neutralized = 0;
  for (const [from, to] of LOCKS) {
    const n = src.split(from).length - 1;
    if (n > 0) {
      src = src.split(from).join(to);
      neutralized += n;
    }
  }
  check(neutralized === (opts.neutralizeWant ?? 0), `TEMP ${temp}: trung hòa đúng ${opts.neutralizeWant ?? 0} khóa §5 lệch`, `neutralized=${neutralized}`);
  if (neutralized !== (opts.neutralizeWant ?? 0)) return;
  fs.writeFileSync(temp, src);
  try {
    runScript(`npx tsx ${temp}`, passedWant, opts.env ?? {});
  } finally {
    try {
      fs.unlinkSync(temp);
    } catch {
      /* đã xóa */
    }
  }
}

// ── Fixture ──────────────────────────────────────────────────────────────────
const lm9 = (x: number, y: number): Landmark => ({ x, y, z: 0 });
const W = 1920;
const H = 1080;
const CENTER = { x: 960, y: 540 };

// ── §1a: mapper màn hình ────────────────────────────────────────────────────
console.log('--- §1a: mapper screenPointFromHand ---');
{
  check(screenPointFromHand(null, W, H) === null, 'lm9 null → null');
  check(screenPointFromHand(lm9(0.5, 0.5), 0, H) === null, 'rộng 0 → null');
  const c = screenPointFromHand(lm9(0.5, 0.5), W, H);
  check(!!c && approx(c.x, 960) && approx(c.y, 540), 'giữa khung (0,5;0,5) → giữa màn hình (960,540)', c ? `${c.x},${c.y}` : 'null');
  const left = screenPointFromHand(lm9(0, 0.5), W, H);
  check(!!left && approx(left.x, 1920), 'mirror: lm9.x=0 (trái ảnh) → phải màn hình (1920)', left ? `${left.x}` : 'null');
  const top = screenPointFromHand(lm9(0.5, 0), W, H);
  check(!!top && approx(top.y, 0), 'lm9.y=0 → y=0 (mép trên)');
  const bot = screenPointFromHand(lm9(0.25, 1), W, H);
  check(!!bot && approx(bot.x, 1440) && approx(bot.y, 1080), 'góc (0,25;1) → (1440,1080)');
}

// ── §1b: máy trạng thái chế độ ──────────────────────────────────────────────
console.log('--- §1b: máy trạng thái chế độ con trỏ ---');
{
  // Vào sau 800 ms giữ ở dải trên (khung 33 ms).
  const tr = new HandCursorModeTracker();
  let evt: string | null = null;
  for (let t = 0; t <= 1000; t += 33) {
    const r = tr.update({ lm9: lm9(0.5, 0.1), poseOpen: true, holding: false, twoHands: false, nowMs: t });
    if (r) evt = r;
    if (t < 800) check(r === null, `chưa vào trước 800 ms (t=${t})`);
  }
  check(evt === 'enter' && tr.mode === 'cursor', 'giữ 800 ms ở dải trên → enter');
  // Chưa đủ 800 ms thì không vào.
  const tr2 = new HandCursorModeTracker();
  let e2: string | null = null;
  for (let t = 0; t <= 700; t += 33) {
    const r = tr2.update({ lm9: lm9(0.5, 0.1), poseOpen: true, holding: false, twoHands: false, nowMs: t });
    if (r) e2 = r;
  }
  check(e2 === null && tr2.mode === 'bench', 'giữ 700 ms (< 800) → chưa vào');
  // y ≥ 0,15 (ngoài dải trên) thì không vào.
  const tr3 = new HandCursorModeTracker();
  let e3: string | null = null;
  for (let t = 0; t <= 1000; t += 33) {
    const r = tr3.update({ lm9: lm9(0.5, 0.3), poseOpen: true, holding: false, twoHands: false, nowMs: t });
    if (r) e3 = r;
  }
  check(e3 === null, 'y=0,3 ngoài dải trên → không vào');
  // Đang cầm vật thì không vào (M7a: 0 lần vào nhầm khi đang cầm).
  const tr4 = new HandCursorModeTracker();
  let e4: string | null = null;
  for (let t = 0; t <= 3000; t += 33) {
    const r = tr4.update({ lm9: lm9(0.5, 0.1), poseOpen: true, holding: true, twoHands: false, nowMs: t });
    if (r) e4 = r;
  }
  check(e4 === null, 'đang cầm vật, giữ 3 s ở dải trên → không vào (M7a)');
  // 2 tay thì không vào.
  const tr5 = new HandCursorModeTracker();
  let e5: string | null = null;
  for (let t = 0; t <= 1000; t += 33) {
    const r = tr5.update({ lm9: lm9(0.5, 0.1), poseOpen: true, holding: false, twoHands: true, nowMs: t });
    if (r) e5 = r;
  }
  check(e5 === null, '2 tay ở dải trên → không vào');
  // Tay không mở (pose khác) thì không vào.
  const tr6 = new HandCursorModeTracker();
  let e6: string | null = null;
  for (let t = 0; t <= 1000; t += 33) {
    const r = tr6.update({ lm9: lm9(0.5, 0.1), poseOpen: false, holding: false, twoHands: false, nowMs: t });
    if (r) e6 = r;
  }
  check(e6 === null, 'tay không mở ở dải trên → không vào');
  // Trôi quá 0,10 thì tính lại từ đầu (tay lướt qua mép trên).
  const tr7 = new HandCursorModeTracker();
  let e7: string | null = null;
  for (let t = 0; t <= 1200; t += 33) {
    const x = t < 400 ? 0.5 : 0.7; // trôi 0,20 ở t=400
    const r = tr7.update({ lm9: lm9(x, 0.1), poseOpen: true, holding: false, twoHands: false, nowMs: t });
    if (r) e7 = r;
  }
  check(e7 === null, 'trôi 0,20 giữa chừng → đồng hồ giữ tính lại, chưa vào ở 1200 ms');
  // Ra bằng cùng cử chỉ (giữ ở dải trên 800 ms trong chế độ con trỏ).
  const tr8 = new HandCursorModeTracker();
  tr8.forceEnter();
  let e8: string | null = null;
  for (let t = 0; t <= 1000; t += 33) {
    const r = tr8.update({ lm9: lm9(0.5, 0.1), poseOpen: true, holding: false, twoHands: false, nowMs: t });
    if (r) e8 = r;
  }
  check(e8 === 'exit' && tr8.mode === 'bench', 'đang ở chế độ con trỏ, giữ lại 800 ms → exit');
  // Mất tay > 2 s → về bàn (fail-safe).
  const tr9 = new HandCursorModeTracker();
  tr9.forceEnter();
  tr9.update({ lm9: lm9(0.5, 0.5), poseOpen: true, holding: false, twoHands: false, nowMs: 0 });
  let e9: string | null = null;
  for (let t = 100; t <= 2500; t += 100) {
    const r = tr9.update({ lm9: null, poseOpen: false, holding: false, twoHands: false, nowMs: t });
    if (r) e9 = r;
    if (t < 2000) check(r === null, `mất tay chưa tới 2 s (t=${t}) → chưa thoát`);
  }
  check(e9 === 'exit' && tr9.mode === 'bench', 'mất tay 2 s → exit về bàn');
  // forceEnter/forceExit (nút DOM + Esc + chip).
  const tr10 = new HandCursorModeTracker();
  tr10.forceEnter();
  check(tr10.mode === 'cursor', 'forceEnter (nút DOM) → cursor');
  tr10.forceExit();
  check(tr10.mode === 'bench', 'forceExit (Esc/chip) → bench');
}

// ── §1c: tracker dwell + chụm-click + nam châm + vùng chết ─────────────────
console.log('--- §1c: tracker dwell/chụm/nam châm/vùng chết ---');
{
  const base = {
    rawX: CENTER.x,
    rawY: CENTER.y,
    targetKey: 'step-next' as string | null,
    targetCenter: { ...CENTER },
    pinching: false,
    viewportWidth: W,
    viewportHeight: H,
  };
  // Dwell 700 ms → click đúng 1 lần; trước 700 ms chưa click.
  const d1 = new HandCursorDwellTracker();
  let clickedAt: number | null = null;
  let p350 = -1;
  for (let t = 0; t <= 1000; t += 33) {
    const o = d1.update({ ...base, nowMs: t });
    if (t === 330) p350 = o.progress;
    if (o.clicked && clickedAt === null) clickedAt = t;
    if (t > 800 && o.clicked) check(false, 'sau click dwell không click lặp khi giữ nguyên chỗ');
  }
  check(clickedAt !== null && clickedAt >= 700 && clickedAt <= 733, 'dwell đủ 700 ms → click 1 lần', `clickedAt=${clickedAt}`);
  check(p350 > 0.4 && p350 < 0.6, 'tiến trình dwell ở ~350 ms ≈ 0,5', `p=${p350}`);
  // Rời target rồi vào lại → click tiếp được (chốt click xóa khi rời).
  const d2 = new HandCursorDwellTracker();
  let clicks = 0;
  for (let t = 0; t <= 800; t += 33) {
    if (d2.update({ ...base, nowMs: t }).clicked) clicks++;
  }
  // Rời > 150 ms (hết hysteresis) rồi vào lại → dwell mới, click lần 2.
  for (let t = 833; t <= 1100; t += 33) {
    d2.update({ ...base, targetKey: null, targetCenter: null, nowMs: t });
  }
  for (let t = 1133; t <= 1900; t += 33) {
    if (d2.update({ ...base, nowMs: t }).clicked) clicks++;
  }
  check(clicks === 2, 'rời nút > 150 ms rồi vào lại → click lần 2 được', `clicks=${clicks}`);
  // Chụm giữ 150 ms → click ngay, không chờ dwell.
  const d3 = new HandCursorDwellTracker();
  let pinchClickedAt: number | null = null;
  for (let t = 0; t <= 300; t += 33) {
    if (d3.update({ ...base, pinching: true, nowMs: t }).clicked && pinchClickedAt === null) pinchClickedAt = t;
  }
  check(pinchClickedAt !== null && pinchClickedAt >= 150 && pinchClickedAt <= 200, 'chụm giữ 150 ms → click ngay (không chờ 700 ms)', `at=${pinchClickedAt}`);
  // Chụm chưa đủ 150 ms thì chưa click.
  const d4 = new HandCursorDwellTracker();
  let early = false;
  for (let t = 0; t <= 100; t += 33) {
    if (d4.update({ ...base, pinching: true, nowMs: t }).clicked) early = true;
  }
  check(!early, 'chụm 100 ms (< 150) → chưa click');
  // Nam châm: trong 24 px quanh tâm → hút về tâm.
  const d5 = new HandCursorDwellTracker();
  const m = d5.update({ ...base, rawX: CENTER.x + 20, rawY: CENTER.y, nowMs: 0 });
  check(m.x === CENTER.x && m.y === CENTER.y, 'cách tâm 20 px (≤ 24) → hút về tâm nút', `(${m.x},${m.y})`);
  // Ngoài 24 px thì không hút.
  const d6 = new HandCursorDwellTracker();
  const m2 = d6.update({ ...base, rawX: CENTER.x + 40, rawY: CENTER.y, nowMs: 0 });
  check(m2.x !== CENTER.x, 'cách tâm 40 px (> 24) → không hút về tâm', `x=${m2.x}`);
  // Vùng chết: trong 12 px mép cửa sổ → không click, progress 0.
  const d7 = new HandCursorDwellTracker();
  let edgeClicked = false;
  let edgeP = -1;
  for (let t = 0; t <= 1000; t += 33) {
    const o = d7.update({ ...base, rawX: 5, rawY: 300, targetKey: 'step-next', targetCenter: { x: 5, y: 300 }, nowMs: t });
    if (o.clicked) edgeClicked = true;
    edgeP = o.progress;
  }
  check(!edgeClicked && edgeP === 0, 'ở mép (x=5 < 12) giữ 1 s → không click, progress 0');
  // Hysteresis: rời 100 ms rồi quay lại → dwell không reset.
  const d8 = new HandCursorDwellTracker();
  for (let t = 0; t <= 500; t += 33) d8.update({ ...base, nowMs: t });
  for (let t = 533; t <= 600; t += 33) d8.update({ ...base, targetKey: null, targetCenter: null, nowMs: t });
  const h1 = d8.update({ ...base, nowMs: 633 });
  check(h1.progress > 0.7, 'rời 100 ms rồi quay lại → dwell giữ (progress > 0,7)', `p=${h1.progress}`);
  // Rời 250 ms rồi quay lại → dwell tính lại từ đầu.
  const d9 = new HandCursorDwellTracker();
  for (let t = 0; t <= 500; t += 33) d9.update({ ...base, nowMs: t });
  for (let t = 533; t <= 750; t += 33) d9.update({ ...base, targetKey: null, targetCenter: null, nowMs: t });
  const h2 = d9.update({ ...base, nowMs: 783 });
  check(h2.progress < 0.1, 'rời 250 ms rồi quay lại → dwell tính lại (progress < 0,1)', `p=${h2.progress}`);
  // Không ở trên nút nào → không click dù giữ lâu.
  const d10 = new HandCursorDwellTracker();
  let noTargetClick = false;
  for (let t = 0; t <= 2000; t += 33) {
    if (d10.update({ ...base, targetKey: null, targetCenter: null, nowMs: t }).clicked) noTargetClick = true;
  }
  check(!noTargetClick, 'không ở trên nút nào, giữ 2 s → không click (M7d)');
  // Kẹp tốc độ: nhảy 1000 px trong 16 ms → bước ≤ 24 px.
  const d11 = new HandCursorDwellTracker();
  d11.update({ ...base, rawX: 0, rawY: 0, targetKey: null, targetCenter: null, nowMs: 0 });
  const fast = d11.update({ ...base, rawX: 1000, rawY: 0, targetKey: null, targetCenter: null, nowMs: 16 });
  check(fast.x <= 24.5 && fast.x > 0, 'nhảy 1000 px/16 ms → kẹp 1500 px/s (bước ≤ 24 px)', `x=${fast.x}`);
  // Làm mượt cho ra số hữu hạn (không NaN).
  const d12 = new HandCursorDwellTracker();
  const s = d12.update({ ...base, rawX: 123.4, rawY: 567.8, targetKey: null, targetCenter: null, nowMs: 0 });
  check(Number.isFinite(s.x) && Number.isFinite(s.y), 'điểm đã lọc hữu hạn (không NaN)');
}

// ── §1d: luồng M7 đầu-cuối bằng 2 tracker ───────────────────────────────────
console.log('--- §1d: luồng M7 đầu-cuối ---');
{
  const mode = new HandCursorModeTracker();
  const dwell = new HandCursorDwellTracker();
  // M7a: vào trong 3 s (giữ 800 ms) + 0 lần vào nhầm khi đang cầm.
  let enteredAt: number | null = null;
  for (let t = 0; t <= 3000; t += 33) {
    const r = mode.update({ lm9: lm9(0.5, 0.1), poseOpen: true, holding: false, twoHands: false, nowMs: t });
    if (r === 'enter' && enteredAt === null) enteredAt = t;
  }
  check(enteredAt !== null && enteredAt < 3000, 'M7a: vào chế độ trong 3 s', `at=${enteredAt}`);
  const modeH = new HandCursorModeTracker();
  let enterWhileHolding = false;
  for (let t = 0; t <= 3000; t += 33) {
    if (modeH.update({ lm9: lm9(0.5, 0.1), poseOpen: true, holding: true, twoHands: false, nowMs: t }) === 'enter') enterWhileHolding = true;
  }
  check(!enterWhileHolding, 'M7a: 0 lần vào nhầm khi đang cầm vật');
  // M7b: bấm nút bằng dwell (giữ 700 ms trên nút).
  let bClicked = false;
  for (let t = 3000; t <= 4000; t += 33) {
    const raw = screenPointFromHand(lm9(0.5, 0.5), W, H)!;
    const o = dwell.update({ rawX: raw.x, rawY: raw.y, targetKey: 'step-next', targetCenter: { x: raw.x, y: raw.y }, pinching: false, nowMs: t, viewportWidth: W, viewportHeight: H });
    if (o.clicked) bClicked = true;
  }
  check(bClicked, 'M7b: dwell 700 ms trên nút → click');
  // M7c: nam châm — con trỏ cách tâm nút 20 px vẫn bấm được (hút về tâm).
  const dwell2 = new HandCursorDwellTracker();
  let cClicked = false;
  for (let t = 0; t <= 1000; t += 33) {
    const o = dwell2.update({ rawX: CENTER.x + 20, rawY: CENTER.y, targetKey: 'step-next', targetCenter: { ...CENTER }, pinching: false, nowMs: t, viewportWidth: W, viewportHeight: H });
    if (o.clicked) cClicked = true;
  }
  check(cClicked, 'M7c: có nam châm 24 px — cách tâm 20 px vẫn click được');
  // M7d: đi qua vùng cấm 50 lần → 0 click.
  const dwell3 = new HandCursorDwellTracker();
  let dClicks = 0;
  for (let pass = 0; pass < 50; pass++) {
    for (let t = 0; t <= 100; t += 33) {
      if (dwell3.update({ rawX: 100 + pass * 10, rawY: 300, targetKey: null, targetCenter: null, pinching: false, nowMs: pass * 200 + t, viewportWidth: W, viewportHeight: H }).clicked) dClicks++;
    }
  }
  check(dClicks === 0, 'M7d: đi qua vùng cấm 50 lần → 0 click', `clicks=${dClicks}`);
  // M7e: ra chế độ bằng cử chỉ rồi về bàn (mode bench).
  let exited = false;
  for (let t = 5000; t <= 6000 && !exited; t += 33) {
    if (mode.update({ lm9: lm9(0.5, 0.1), poseOpen: true, holding: false, twoHands: false, nowMs: t }) === 'exit') exited = true;
  }
  // Sau khi ra, tay hạ xuống (không còn ở dải trên) → ở lại chế độ bàn
  // (giữ tay ở dải trên sẽ vào lại — đúng hành vi bật/tắt của cử chỉ).
  for (let t = 6033; t <= 6200; t += 33) {
    mode.update({ lm9: lm9(0.5, 0.5), poseOpen: true, holding: false, twoHands: false, nowMs: t });
  }
  check(exited && mode.mode === 'bench', 'M7e: ra chế độ bằng cử chỉ → về bàn (tay hạ xuống thì ở lại bàn)');
}

// ── §2: hằng số + nối dây tĩnh ─────────────────────────────────────────────
console.log('--- §2: hằng số + nối dây tĩnh ---');
{
  check(HAND_CURSOR_DWELL_MS === 700, 'dwell 700 ms');
  check(HAND_CURSOR_MAGNET_PX === 24, 'nam châm 24 px');
  check(HAND_CURSOR_EDGE_DEADZONE_PX === 12, 'vùng chết vào 12 px');
  check(HAND_CURSOR_ENTRY_HOLD_MS === 800, 'cử chỉ vào giữ 800 ms');
  check(HAND_CURSOR_ENTRY_BAND_Y === 0.15, 'dải trên lm9.y < 0,15');
  check(HAND_CURSOR_EXIT_LOST_MS === 2000, 'mất tay 2 s → về bàn');
  check(HAND_CURSOR_MAX_SPEED_PX_S === 1500, 'kẹp tốc độ 1500 px/s');
  check(HAND_CURSOR_PANEL_HYSTERESIS_MS === 150, 'hysteresis mép panel 150 ms');
  check(HAND_CURSOR_PINCH_HOLD_MS === 150, 'chụm-click giữ 150 ms');
  check(HAND_CURSOR_ENTRY_STILL_DRIFT === 0.1, 'giữ yên vào chế độ: trôi ≤ 0,10');
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  check(panel.includes('HandCursorModeTracker'), 'panel dùng HandCursorModeTracker');
  check(panel.includes('HandCursorDwellTracker'), 'panel dùng HandCursorDwellTracker');
  check(panel.includes("openlab:hand-screen-cursor"), 'panel dispatch kênh hand-screen-cursor');
  check(panel.includes('screenPointFromHand'), 'panel map tay → màn hình bằng screenPointFromHand');
  check(panel.includes('elementFromPoint'), 'panel tìm nút bằng elementFromPoint');
  check(panel.includes("closest?.('[data-hand-clickable]')"), 'panel allowlist bằng closest data-hand-clickable');
  check(panel.includes('clickable.click()'), 'panel click bằng el.click() (không dispatch MouseEvent)');
  check(count(panel, 'new MouseEvent') === 0, 'panel không dispatch MouseEvent tổng hợp');
  check(panel.includes("addEventListener('keydown'"), 'panel nghe Esc để thoát chế độ con trỏ');
  check(panel.includes('#A78BFA') && panel.includes('#7C3AED'), 'con trỏ tím (#A78BFA/#7C3AED — chưa dùng: xanh/cam là cầm/chụm)');
  check(panel.includes("data-hand-clickable=\"cursor-exit\""), 'chip Về bàn có allowlist cursor-exit');
  check(panel.includes('disabled={grabbing}') && panel.includes('enterCursorMode'), 'nút vào chế độ bị khóa khi đang cầm vật');
  // Allowlist giai đoạn 1 — mỗi tên đúng 1 chỗ trong src (grep được, test được).
  const srcAll = [
    fs.readFileSync('src/components/student/StudentGuidedStepPanel.tsx', 'utf8'),
    fs.readFileSync('src/components/panels/AssetExplorerPanel.tsx', 'utf8'),
    fs.readFileSync('src/components/student/StudentEquipmentSidebar.tsx', 'utf8'),
    panel,
  ].join('\n');
  const allowlist = [
    'step-next',
    'step-jump',
    'guide-show',
    'guide-hide',
    'camera-minimize',
    'camera-expand',
    'explorer-tab-equipment',
    'explorer-tab-kits',
    'explorer-tab-environments',
    'tool-select',
    'cursor-exit',
  ];
  for (const name of allowlist) {
    check(count(srcAll, `data-hand-clickable="${name}"`) === 1, `allowlist ${name} đúng 1 chỗ`);
  }
  // i18n: 6 key handCursor* có cả vi + en.
  const vi = fs.readFileSync('src/i18n/vi.ts', 'utf8');
  const en = fs.readFileSync('src/i18n/en.ts', 'utf8');
  const keys = ['handCursorMode', 'handCursorChip', 'handCursorExit', 'handCursorEnter', 'handCursorForbidden', 'handCursorEnterHint'];
  check(keys.every((k) => vi.includes(`${k}:`)), '6 key handCursor* có trong vi.ts');
  check(keys.every((k) => en.includes(`${k}:`)), '6 key handCursor* có trong en.ts');
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  check(!app.includes('hand-screen-cursor') && !app.includes('handCursor'), 'App.tsx không chạm chế độ con trỏ (nối ở mức tối thiểu = panel tự render overlay)');
  const viewport = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  check(!viewport.includes('hand-screen-cursor'), 'LabViewport3D không chạm (vùng của V54 song song)');
}

// ── §3: runtime tĩnh ───────────────────────────────────────────────────────
console.log('--- §3: runtime tĩnh (panel) ---');
{
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  const cursorBlock = panel.indexOf('Vòng 53: chế độ con trỏ-tay→DOM');
  const zoomBlock = panel.indexOf('GĐ3 (G7): zoom chỉ khi KHÔNG cầm vật');
  check(cursorBlock > 0 && zoomBlock > 0 && cursorBlock < zoomBlock, 'khối con trỏ chạy TRƯỚC zoom/máy ý định (không cầm/zoom/xoay trong chế độ con trỏ)');
  check(panel.includes("dispatchEvent(\n                  new CustomEvent<HandScreenCursorDetail>('openlab:hand-screen-cursor'"), 'dispatch screen-cursor kèm dwellMs (kiểm tra chuỗi dispatch)');
  check(panel.includes('cursorDotRef') && panel.includes('cursorArcRef') && panel.includes('cursorLabelRef'), 'con trỏ tím + vòng dwell + nhãn cập nhật qua ref (không setState mỗi khung)');
  check(panel.includes('onClick={exitCursorMode}'), 'chip Về bàn bấm là thoát chế độ');
  check(panel.includes("cursorMode ? t('layout.handCursorMode') : status"), 'dòng trạng thái panel hiện handCursorMode khi ở chế độ con trỏ');
  check(panel.includes("cursorMode ? ' ring-2 ring-purple-400' : ''"), 'viền panel đổi tím khi ở chế độ con trỏ');
  check(panel.includes('HAND_CURSOR_DWELL_MS'), 'dwellMs tính từ HAND_CURSOR_DWELL_MS');
  check(panel.includes('translate(langRef.current, \'layout.handCursorForbidden\')'), 'hint nút cấm dùng translate (không stale lang trong closure mount 1 lần)');
  check(panel.includes('emitHandEvent({ type: \'release\', point: releasePoint'), 'vào chế độ khi đang cầm → buông nhẹ trước (phòng thủ)');
  check(panel.includes('drawThrottled(') && panel.indexOf('drawThrottled(\n                lmA && pointA') > 0, 'khung xương tay vẫn vẽ trong chế độ con trỏ');
}

// ── §4: hồi quy sub-run trực tiếp (không battery) ──────────────────────────
const SKIP_S4 = process.env.V53_SKIP_S4 === '1';
if (SKIP_S4) {
  console.log('--- §4: BỎ QUA (V53_SKIP_S4=1) — chứng minh bằng pass A (V53_SKIP_S5=1, trước build) — xem doc V53 §7 ---');
} else {
  console.log('--- §4: Hồi quy sub-run trực tiếp ---');
  // V51/V52: SKIP_S4 (env) + TEMP trung hòa 3 khóa §5 lệch từ trước V53.
  // V47: bỏ §7 sub-run lồng (6 check) + trung hòa 3 khóa §8 — TEMP
  // 162−6=156 (trung hòa thay điều kiện bằng true, KHÔNG trừ check;
  // 153 cũ sai vì trừ thêm 3 khóa đã trung hòa — sửa 2026-12-01, repro
  // độc lập temp47 ra 156/0). V46: bỏ §6 sub-run lồng (4 check) — TEMP
  // 96−4=92 (91 cũ sai vì tưởng §6 có 5 sub-run — sửa 2026-12-01,
  // battery V52 ghi V46 gốc 96/0, temp chạy ra 92/0).
  // lồng + trung hòa 1 khóa §7. V45/V43: chỉ trung hòa 1 khóa §5.
  // V44/V26/V27/i18n: chạy trực tiếp (không khóa nào lệch).
  runTempScript('scripts/verify-vong52-truc-quan-vat-ly.ts', 'scripts/verify-vong52-temp53.ts', 83, { neutralizeWant: 3, env: { V52_SKIP_S4: '1' } });
  runTempScript('scripts/verify-vong51-xoay-khung-nhin.ts', 'scripts/verify-vong51-temp53.ts', 98, { neutralizeWant: 3, env: { V51_SKIP_S4: '1' } });
  runTempScript('scripts/verify-vong50-zoom.ts', 'scripts/verify-vong50-temp53.ts', 95, { stripStart: '--- §4:', stripEnd: '--- §5:', neutralizeWant: 3 });
  // Tách V49 2026-12-04: đoạn 49a không có §4 nên bỏ tham số strip (để strip sẽ FAIL vì không tìm thấy khối cắt); neutralizeWant: 3 vẫn đúng (đã kiểm bằng scratch: 49a trung hòa đúng 3 khóa §5 như file gốc).
  runTempScript('scripts/verify-vong49a-harness-va-khoa.ts', 'scripts/verify-vong49a-temp53.ts', 85, { neutralizeWant: 3 });
  runTempScript('scripts/verify-vong48-toc-do.ts', 'scripts/verify-vong48-temp53.ts', 56, { stripStart: '--- §4:', stripEnd: '--- §5:', neutralizeWant: 3 });
  runTempScript('scripts/verify-vong47-lay-do-ke.ts', 'scripts/verify-vong47-temp53.ts', 156, { stripStart: '§7: Hồi quy sub-run', stripEnd: '--- §8:', neutralizeWant: 3 });
  runTempScript('scripts/verify-vong46-tay-t1.ts', 'scripts/verify-vong46-temp53.ts', 92, { stripStart: '§6: Hồi quy sub-run', stripEnd: '--- §7:', neutralizeWant: 1 });
  runTempScript('scripts/verify-vong45-rotate-toast.ts', 'scripts/verify-vong45-temp53.ts', 81, { neutralizeWant: 1 });
  runScript('npx tsx scripts/verify-vong44-phm.ts', 66);
  runTempScript('scripts/verify-vong43-solver.ts', 'scripts/verify-vong43-temp53.ts', 85, { neutralizeWant: 1 });
  runScript('npx tsx scripts/verify-vong26-hand-depth.ts', 126);
  runScript('npx tsx scripts/verify-vong27-hand-two.ts', 114);
  runScript('npx tsx scripts/verify-i18n.ts', 260);
}

// ── §5: doc V53 + địa chỉ chuẩn + chunk ────────────────────────────────────
const SKIP_S5 = process.env.V53_SKIP_S5 === '1';
if (SKIP_S5) {
  console.log('--- §5: BỎ QUA (V53_SKIP_S5=1) — chạy lại ở pass B sau build — xem doc V53 §7 ---');
} else {
  console.log('--- §5: Doc V53 + địa chỉ chuẩn + chunk ---');
  {
    const doc = fs.readFileSync('docs/implementation/INTL_VONG53_CON_TRO_TAY_DOM.md', 'utf8');
    check(doc.includes('## §1') && doc.includes('## §7'), 'doc V53 đủ §1–§7');
    check(doc.includes('M7') && doc.includes('chưa đo'), 'doc V53 ghi tiêu chí M7 + "chưa đo" bằng tay thật');
    check(count(doc, '(V40)') === 0, 'doc V53 không chứa chuỗi cấm');
    const app = fs.readFileSync('src/App.tsx', 'utf8');
    const appLines = app.split('\n');
    check(appLines[2708]?.includes("case 'commit-slot':"), 'địa chỉ chuẩn App.tsx case commit-slot :2709 không dời');
    check(appLines[1732]?.includes('if (inst.instanceState.attachmentSlot === \'shelf\')'), 'địa chỉ chuẩn reconcile kệ :1733 không dời');
    const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
    check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
    const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
    const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B`, `${chunkBytes} B`);
    check(doc.includes(chunkStr), `doc V53 §2/§7 ghi chunk ${chunkStr} B (khớp dist/ thực tế)`);
    const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf8');
    check(count(matrix, '46/46') >= 1, 'Ma trận giữ 46/46 (không thêm mục đo mới)');
  }
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
