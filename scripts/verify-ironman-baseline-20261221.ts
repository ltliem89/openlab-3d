/**
 * Iron Man 5–7 ngày — Ngày 1 (21/12/2026): log đo baseline tay tại máy.
 * Kiểm thuần module handBaseline (định nghĩa đo, tỉ lệ null khi chưa đo,
 * p95, xuất JSON/CSV không chứa landmark/định danh) + dây nối tĩnh
 * (App đếm từ effect reducer, panel mốc phiên/mất tay, viewport mẫu
 * trễ, PerfHud ?perf=1 hiển thị + xuất, i18n vi/en đủ khóa).
 * Không kiểm cảm giác tay thật — số baseline thật do user thử tay.
 * Chạy: npx tsx scripts/verify-ironman-baseline-20261221.ts
 */
import * as fs from 'node:fs';
import {
  handBaselineExportCsv,
  handBaselineExportJson,
  handBaselineSnapshot,
  recordHandBaselineDwellPress,
  recordHandBaselineFalseActivationMark,
  recordHandBaselineGrab,
  recordHandBaselineLatency,
  recordHandBaselineRelease,
  recordHandBaselineSeen,
  recordHandBaselineTap,
  resetHandBaseline,
  startHandBaselineSession,
  stopHandBaselineSession,
} from '../src/hand-tracking/handBaseline';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

// --- Chưa đo: tỉ lệ null, không bịa 0% ---
resetHandBaseline();
let snap = handBaselineSnapshot(0);
check('chưa đo: grabSuccessRate null', snap.grabSuccessRate === null);
check('chưa đo: latencyP95 null', snap.latencyP95Ms === null);
check('chưa đo: perMin null', snap.handLostPerMin === null);

// --- Phiên 2 phút: cầm/tap/buông/mất tay/đánh dấu oan ---
resetHandBaseline();
startHandBaselineSession(0);
recordHandBaselineSeen(true, 0);
// Đợt tiếp cận 1: hụt rồi trúng (không phải lần đầu).
recordHandBaselineGrab(false, 1000);
recordHandBaselineGrab(true, 2000);
recordHandBaselineRelease('release', true, 8000); // dock, không nhanh
// Đợt tiếp cận 2: trúng ngay lần đầu, buông nhanh 300 ms (nghi nhầm).
recordHandBaselineGrab(true, 20000);
recordHandBaselineRelease('release', false, 20300);
// Tap: 1 trúng, 1 hụt; dwell bấm nút 1 lần trúng.
recordHandBaselineTap(true);
recordHandBaselineTap(false);
recordHandBaselineDwellPress();
// Mất tay 1 đợt 10 s; đánh dấu oan 2 lần.
recordHandBaselineSeen(false, 30000);
recordHandBaselineSeen(true, 40000);
recordHandBaselineFalseActivationMark();
recordHandBaselineFalseActivationMark();
// Trễ: 20 mẫu 10..200 ms -> p95 = 190, p50 = 100.
for (let i = 1; i <= 20; i++) recordHandBaselineLatency(i * 10);
recordHandBaselineLatency(-5); // mẫu âm bị loại
recordHandBaselineLatency(Number.NaN); // mẫu NaN bị loại
stopHandBaselineSession(120000);
snap = handBaselineSnapshot(120000);
check('cameraOnMs = 120000', snap.cameraOnMs === 120000, String(snap.cameraOnMs));
check('handPresentMs = 110000', snap.handPresentMs === 110000, String(snap.handPresentMs));
check('grab 2/3 trúng', snap.grabAttempts === 3 && snap.grabSuccess === 2 && snap.grabMiss === 1);
check('grabApproaches = 2', snap.grabApproaches === 2, String(snap.grabApproaches));
check('trúng lần đầu 1/2', snap.grabFirstTrySuccess === 1 && snap.grabFirstTryRate === 0.5);
check('tap thật 1/2, dwell riêng 1/1 (không trộn)', snap.tapAttempts === 2 && snap.tapHits === 1 && snap.dwellAttempts === 1 && snap.dwellHits === 1);
check('dwell không thổi tapHitRate (vẫn 0,5)', snap.tapHitRate === 0.5, String(snap.tapHitRate));
check('buông 2, dock 1, không dock 1', snap.releases === 2 && snap.dockedReleases === 1 && snap.undockedReleases === 1);
check('buông nhanh = 1', snap.quickReleases === 1);
check('đánh dấu oan 2 = 1/phút', snap.falseActivationMarked === 2 && snap.falseActivationMarkedPerMin === 1);
check(
  'nghi nhầm = cầm hụt1+tap hụt1+buông nhanh1 = 3 (1,5/phút)',
  snap.suspectedFalseActivations === 3 && snap.suspectedFalsePerMin === 1.5,
  `${snap.suspectedFalseActivations}/${snap.suspectedFalsePerMin}`,
);
check('mất tay 1 đợt, 10000 ms, 0,5/phút', snap.handLostEpisodes === 1 && snap.handLostMs === 10000 && snap.handLostPerMin === 0.5);
check('trễ 20 mẫu, p50=100, p95=190, max=200', snap.latencySamples === 20 && snap.latencyP50Ms === 100 && snap.latencyP95Ms === 190 && snap.latencyMaxMs === 200,
  `${snap.latencySamples}/${snap.latencyP50Ms}/${snap.latencyP95Ms}/${snap.latencyMaxMs}`);

// --- tracking-lost release + reset giữa phiên ---
startHandBaselineSession(200000);
recordHandBaselineGrab(true, 201000);
recordHandBaselineRelease('tracking-lost', false, 210000);
snap = handBaselineSnapshot(210000);
check('tracking-lost release đếm riêng', snap.trackingLostReleases === 1);
resetHandBaseline();
snap = handBaselineSnapshot(performance.now());
check('reset: bộ đếm về 0', snap.grabAttempts === 0 && snap.releases === 0 && snap.latencySamples === 0);
stopHandBaselineSession(performance.now());

// --- Chỉ dwell, không tap thật: tapHitRate vẫn null (chưa đo) ---
resetHandBaseline();
recordHandBaselineDwellPress();
recordHandBaselineDwellPress();
recordHandBaselineDwellPress();
snap = handBaselineSnapshot(0);
check('chỉ dwell: tapAttempts=0, tapHitRate null', snap.tapAttempts === 0 && snap.tapHits === 0 && snap.tapHitRate === null);
check('chỉ dwell: dwellAttempts=dwellHits=3', snap.dwellAttempts === 3 && snap.dwellHits === 3);

// --- Xuất JSON/CSV: có số, không landmark/định danh ---
resetHandBaseline();
startHandBaselineSession(0);
recordHandBaselineGrab(true, 1000);
const json = handBaselineExportJson(60000);
const parsed = JSON.parse(json) as { kind?: string; snapshot?: { grabSuccess?: number } };
check('JSON xuất đúng kind + số', parsed.kind === 'openlab-hand-baseline' && parsed.snapshot?.grabSuccess === 1);
check('JSON không chứa landmark/instanceId', !/landmark|instanceId/i.test(json.replace(/khong landmark\/frame\/dinh danh/i, '')));
const csv = handBaselineExportCsv(60000);
check('CSV có header + dòng grabSuccess', csv.startsWith('metric,value') && csv.includes('grabSuccess,1'));
check('CSV có tapHits/tapHitRate + dwellAttempts/dwellHits riêng', csv.includes('tapHits,') && csv.includes('tapHitRate,') && csv.includes('dwellAttempts,') && csv.includes('dwellHits,'));
check('CSV/JSON không còn tapSuccess/dwellButtonPresses trộn', !csv.includes('tapSuccess') && !csv.includes('dwellButtonPresses') && !json.includes('tapSuccess') && !json.includes('dwellButtonPresses'));
stopHandBaselineSession(60000);

// --- Dây nối tĩnh ---
const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const app = read('src/App.tsx');
check('App đếm grab từ state reducer', app.includes('recordHandBaselineGrab(state.grab !== null'));
check('App đếm tap từ effect', app.includes('recordHandBaselineTap(') && app.includes("ef.kind === 'dispatch-button-press'"));
check('App đếm buông/dock', app.includes('recordHandBaselineRelease(') && app.includes("ef.kind === 'dock'"));
check('App đếm dwell press ngoài tap', app.includes('recordHandBaselineDwellPress()'));
const panel = read('src/components/hand-tracking/HandCameraPanel.tsx');
check('Panel mốc phiên baseline', panel.includes('startHandBaselineSession(') && panel.includes('stopHandBaselineSession('));
check('Panel đợt mất tay/quay lại', panel.includes('recordHandBaselineSeen(false, nowMs)') && panel.includes('recordHandBaselineSeen(true, nowMs)'));
const viewport = read('src/three-runtime/LabViewport3D.tsx');
check('Viewport ghi mẫu trễ baseline', viewport.includes('recordHandBaselineLatency(latMs)'));
const hud = read('src/components/panels/PerfHud.tsx');
check('PerfHud hiện baseline + nút xuất', hud.includes('handBaselineSnapshot') && hud.includes('handBaselineExportJson') && hud.includes('handBaselineExportCsv'));
check('PerfHud đánh dấu oan + reset', hud.includes('recordHandBaselineFalseActivationMark') && hud.includes('resetHandBaseline'));
check('App chỉ render PerfHud khi ?perf=1 (mặc định tắt)', app.includes("get('perf') === '1'"));
const vi = read('src/i18n/vi.ts');
const en = read('src/i18n/en.ts');
for (const key of ['baselineTitle', 'baselineGrab', 'baselineTap', 'baselineRelease', 'baselineFalse', 'baselineLost', 'baselineLatency', 'baselineMarkFalse', 'baselineReset', 'baselineCopy', 'baselineDownloadJson', 'baselineDownloadCsv']) {
  check(`i18n vi+en có perf.${key}`, vi.includes(`${key}:`) && en.includes(`${key}:`));
}

console.log(`\nKết quả: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
