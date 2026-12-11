/**
 * Làn C ca đêm 12/12/2026 — rà đường học sinh hay dùng (cân / đèn / nước).
 * Lỗi thật tìm được khi rà (inspector/solver lệch visual + LCD):
 *  1. Cân: LCD hiện -96,00 g sau tare+nhấc vật (làn 2, 11/12) nhưng
 *     pilotReadingValue + profile BAL kẹp net về 0; cân tắt nguồn mà
 *     inspector vẫn hiện số đo + STABLE_LOCKED.
 *  2. Đèn laser: visual = isPoweredOn!==false + laserBeamsOn[3 rocker],
 *     nhưng profile đọc cờ chết isLaserOn/laserBeamMode; OpticsSolver +
 *     neural bỏ qua isPoweredOn=false (tắt nguồn vẫn báo tia).
 *     Đèn quang học: rayCount chỉ đúng single/triple — double/bundle/
 *     divergent visual vẽ 2/5/5 tia nhưng solver báo 1.
 *  3. Bình cấp nước: App ghi liquidLevelMl, profile đọc storageVolumeMl
 *     (không ai ghi) → "Lượng nước trong bình" đóng băng 850 ml.
 * Chạy: npx tsx scripts/verify-lanC-dem-20261212-duong-hoc-sinh.ts
 */
import { pilotReadingValue, pilotFormattedReading } from '../src/core-physics/measurementDisplay';
import { deviceControlEngine } from '../src/device-control/DeviceControlEngine';
import { OpticsSolver } from '../src/scientific-solvers/OpticsSolver';
import * as fs from 'node:fs';

let pass = 0;
let fail = 0;
function check(ok: boolean, label: string, detail = '') {
  if (ok) { pass += 1; console.log(`  ✅ PASS: ${label}`); }
  else { fail += 1; console.log(`  ❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`); }
}

console.log('--- §1 Cân: số âm sau tare + tắt nguồn (khớp LCD làn 2) ---');
check(pilotReadingValue('OL3D-EQP-BAL-0001', { measuredMassG: 0, tareOffsetG: 96, isPoweredOn: true }) === -96,
  'pilot: tare 96 rồi nhấc vật → -96 g (không kẹp 0)');
check(pilotFormattedReading('OL3D-EQP-BAL-0001', { measuredMassG: 0, tareOffsetG: 96, isPoweredOn: true })?.text.startsWith('-96,00') === true,
  'pilot formatted: -96,00 ± U95', pilotFormattedReading('OL3D-EQP-BAL-0001', { measuredMassG: 0, tareOffsetG: 96, isPoweredOn: true })?.text);
check(pilotReadingValue('OL3D-EQP-BAL-0001', { measuredMassG: 96, tareOffsetG: 0, isPoweredOn: false }) === null,
  'pilot: cân tắt nguồn → không có số đọc (null), như LCD gợi ý bấm nguồn');
check(pilotReadingValue('OL3D-EQP-BAL-0001', { measuredMassG: 150, tareOffsetG: 25 }) === 125,
  'pilot: thiếu isPoweredOn (fixture cũ) vẫn đọc 125 g — không vỡ khóa V6');
{
  const neg = deviceControlEngine.evaluateOutputs('OL3D-EQP-BAL-0001', { measuredMassG: 0, tareOffsetG: 96, isPoweredOn: true });
  check(neg.netMassG === -96, 'profile BAL: netMassG = -96', `net=${neg.netMassG}`);
  const off = deviceControlEngine.evaluateOutputs('OL3D-EQP-BAL-0001', { measuredMassG: 96, tareOffsetG: 0, isPoweredOn: false });
  check(off.fsmState === 'POWER_OFF', 'profile BAL: tắt nguồn → fsm POWER_OFF', `fsm=${off.fsmState}`);
  const tared = deviceControlEngine.evaluateOutputs('OL3D-EQP-BAL-0001', { measuredMassG: 96, tareOffsetG: 96, isPoweredOn: true });
  check(tared.netMassG === 0 && tared.fsmState === 'IDLE_ZERO', 'profile BAL: tare đúng vật → 0 g + IDLE_ZERO', `net=${tared.netMassG} fsm=${tared.fsmState}`);
  const over = deviceControlEngine.evaluateOutputs('OL3D-EQP-BAL-0001', { measuredMassG: 501, tareOffsetG: 0, isPoweredOn: true });
  check(over.fsmState === 'OVERLOAD_ERROR', 'profile BAL: >500 g vẫn OVERLOAD_ERROR (guard giữ nguyên)');
}

console.log('--- §2 Đèn laser: rocker + nguồn (khớp visual ProceduralLabModels) ---');
{
  const two = deviceControlEngine.evaluateOutputs('OL3D-EQP-LSR-0001', { laserBeamsOn: [true, true, false], isPoweredOn: true });
  check(two.activeLaserCount === 2 && two.rayCount === 2, 'laser tắt 1 rocker: activeLaserCount=2, rayCount=2', `active=${two.activeLaserCount} ray=${two.rayCount}`);
  const off = deviceControlEngine.evaluateOutputs('OL3D-EQP-LSR-0001', { laserBeamsOn: [true, true, true], isPoweredOn: false });
  check(off.activeLaserCount === 0 && off.rayCount === 0 && off.isRayPathVisible === false,
    'laser tắt nguồn (rocker vẫn bật): 0 tia, không hiện tia', `active=${off.activeLaserCount} ray=${off.rayCount} vis=${off.isRayPathVisible}`);
  const def = deviceControlEngine.evaluateOutputs('OL3D-EQP-LSR-0001', {});
  check(def.activeLaserCount === 3 && def.rayCount === 3, 'laser mặc định: 3 tia như visual');
  const profile = deviceControlEngine.getProfile('OL3D-EQP-LSR-0001');
  const sw = profile?.parts.find((p) => p.partId === 'laser_power_switch');
  check(sw?.stateKey === 'isPoweredOn', 'công tắc laser trong inspector ghi isPoweredOn (cờ visual đọc), không phải cờ chết isLaserOn', `stateKey=${sw?.stateKey}`);
}

console.log('--- §3 Đèn quang học: rayCount khớp số tia visual vẽ ---');
for (const [mode, n] of [['single', 1], ['double', 2], ['triple', 3], ['bundle', 5], ['divergent', 5]] as const) {
  const r = OpticsSolver.solve({ instanceId: 'x', archetype: 'optical-lens', state: { isLampLit: true, beamMode: mode } } as any);
  check(r.derived.rayCount === n, `beamMode ${mode}: rayCount=${n}`, `ray=${r.derived.rayCount}`);
}
{
  const dark = OpticsSolver.solve({ instanceId: 'x', archetype: 'optical-lens', state: { isLampLit: false, beamMode: 'double' } } as any);
  check(dark.derived.rayCount === 0 && dark.derived.isRayPathVisible === false, 'đèn tắt: rayCount=0 (guard V66 giữ nguyên)');
}

console.log('--- §4 Bình cấp nước: lượng còn lại theo liquidLevelMl App ghi ---');
{
  const after = deviceControlEngine.evaluateOutputs('OL3D-EQP-WDP-1000', { liquidLevelMl: 700, storageVolumeMl: 850, isValveOpen: false });
  check(after.remainingWaterMl === 700, 'xả 150 ml (850→700): inspector hiện 700, không đóng băng 850', `remaining=${after.remainingWaterMl}`);
  const refill = deviceControlEngine.evaluateOutputs('OL3D-EQP-WDP-1000', { liquidLevelMl: 1000, baseLiquidLevelMl: 1000 });
  check(refill.remainingWaterMl === 1000, 'đổ đầy 1L: inspector hiện 1000');
  const fresh = deviceControlEngine.evaluateOutputs('OL3D-EQP-WDP-1000', { storageVolumeMl: 850 });
  check(fresh.remainingWaterMl === 850, 'bình mới (chỉ storageVolumeMl): 850 như cũ');
}

console.log('--- §5 Tắt PSU không tự bật công tắc đèn (làn E 12/12, lỗi chờ làn C mục 1) ---');
{
  const src = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  const start = src.indexOf("tappedOpticalAction === 'toggle-psu-power'");
  const end = src.indexOf("'cycle-psu-voltage'", start);
  const branch = start >= 0 && end > start ? src.slice(start, end) : '';
  const guardIdx = branch.indexOf('if (nextOn)');
  const lampWriteIdx = branch.indexOf('lampInst.instanceId');
  check(branch.length > 0 && guardIdx >= 0 && lampWriteIdx > guardIdx,
    'toggle-psu-power: ghi isPoweredOn cho đèn nằm trong if (nextOn) — tắt PSU không bật lại công tắc đèn',
    `guard=${guardIdx} lampWrite=${lampWriteIdx}`);
  check((branch.match(/isPoweredOn: true/g) ?? []).length === 1,
    'toggle-psu-power: đúng 1 chỗ ghi isPoweredOn:true (cho đèn, có guard nextOn)');
}

console.log(`\nLàn C đêm 12/12 đường học sinh verify: ${pass} PASS / ${fail} FAIL`);
process.exit(fail > 0 ? 1 : 0);
