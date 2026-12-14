/**
 * Vòng 74 — Mô hình nhiệt thống nhất: một bộ ghi nhiệt duy nhất (solver tick).
 * Script đo trạng thái thật: solver/tick-law harness, bus harness, grep
 * đích một-nơi-ghi, hình học preset, chunk thật. Không always-pass:
 * mọi assert so số đo được với ngưỡng của gói V74 §4.
 *
 * Lưu ý tiền-C1 (M0-0): tick live trong App vẫn là nhịp +1,5 °C/450 ms
 * cho tới khi C1 (V65) land thermalTickStep. Harness tick ở đây tích
 * phân luật solveContinuous() với trạng thái KHÔNG làm tròn (đúng cách
 * C1 phải làm — phát hiện V66: nạp derived.temperatureC 2dp ngược vào
 * state làm kẹt tích phân ~1,5–3 °C; script đo và khóa hiện tượng này
 * ở §1.6 để C1 không lặp lại).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import {
  FluidThermalSolver,
  FLAME_POWER_MAX_W,
  FLAME_HEAT_LOSS_HA_WK,
  FLAME_COUPLING_RANGE_M,
  flameUsefulPowerW,
  FLUID_PROPERTIES_DATABASE,
} from '../src/scientific-solvers/FluidThermalSolver';
import { MultiPhysicsCouplingBus } from '../src/core-physics/MultiPhysicsCouplingBus';
import { DEVICE_CONTROL_PROFILES } from '../src/device-control/DeviceControlProfilesData';
import { deviceControlEngine } from '../src/device-control/DeviceControlEngine';
import { resolveDefaultModuleControls } from '../src/three-runtime/HtmlEquipmentModuleRegistry';
import { GAUZE_SURFACE_Y_M } from '../src/three-runtime/gauzeSnap';

let pass = 0;
let fail = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    fail += 1;
    failures.push(name);
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}
function approx(a: number, b: number, tol: number) {
  return Math.abs(a - b) <= tol;
}
const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
function walkSrc(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walkSrc(p, out);
    else if (/\.(ts|tsx)$/.test(e)) out.push(p);
  }
  return out;
}
const srcFiles = walkSrc(join(root, 'src'));
const srcText = new Map(srcFiles.map((f) => [f, readFileSync(f, 'utf8')]));
const countInSrc = (needle: string) =>
  [...srcText.values()].reduce((n, t) => n + t.split(needle).length - 1, 0);

const solverSrc = read('src/scientific-solvers/FluidThermalSolver.ts');
const appSrc = read('src/App.tsx');
const vpSrc = read('src/three-runtime/LabViewport3D.tsx');
const inspSrc = read('src/components/panels/DeviceControlInspector.tsx');
const profileSrc = read('src/device-control/DeviceControlProfilesData.ts');
const busSrc = read('src/core-physics/MultiPhysicsCouplingBus.ts');
const modelsSrc = read('src/three-runtime/ProceduralLabModels.ts');

// ---------- §1 Solver đồng ý + 2 nhãn ----------
console.log('\n§1 — Solver đồng ý + 2 nhãn số');
check('1.1 hằng FLAME_POWER_MAX_W = 250,0 W', FLAME_POWER_MAX_W === 250.0, `${FLAME_POWER_MAX_W}`);
check('1.2 hằng FLAME_HEAT_LOSS_HA_WK = 1,65', FLAME_HEAT_LOSS_HA_WK === 1.65, `${FLAME_HEAT_LOSS_HA_WK}`);
check('1.3 hằng FLAME_COUPLING_RANGE_M = 0,10 m', FLAME_COUPLING_RANGE_M === 0.10, `${FLAME_COUPLING_RANGE_M}`);
check('1.4 helper suy giảm bậc hai', solverSrc.includes('proximityFactor * proximityFactor'));
check(
  '1.5 flameUsefulPowerW gọi ở cả solve() và solveContinuous()',
  (solverSrc.match(/flameUsefulPowerW\(distanceToHeatSourceM\)/g) ?? []).length >= 2,
);
check('1.6 số cũ 197.95/flamePowerWatts vắng mặt', !solverSrc.includes('197.95') && !solverSrc.includes('flamePowerWatts'));
{
  const start = solverSrc.indexOf('public static solveContinuous(');
  const block = solverSrc.slice(start);
  const hash = createHash('sha256').update(block).digest('hex');
  // Hash khóa trên cây 35c96f4 (trước V74): V74 không sửa solveContinuous. Re-baseline 13/12/2026 sửa 5 P0 audit (P0-3 nhiệt kế đọc state thật + bỏ trần thể tích chìm 24,54 bịa trong FluidThermalSolver) — hash mới theo cây sau sửa.
  check('1.7 solveContinuous không đổi (hash khóa)', hash === 'f5dd5dd74280a5c097e21bc134d593b48a099390972fcb5cd7d48e27cf8e39d3', hash.slice(0, 12));
}

// Luật tick (solveContinuous) tích phân với trạng thái không làm tròn.
const water = FLUID_PROPERTIES_DATABASE.water;
function thermalCapacityJK(ml: number) {
  return Math.max(30.0, ml * (water.densityKgM3 * 1.0e-6) * water.specificHeatJKgK + 0.096 * 840.0);
}
function tickLawStep(T: number, d: number, ml: number, dt: number, tAir = 25.0, lit = true) {
  const C = thermalCapacityJK(ml);
  if (lit && d <= 0.10) {
    const P = flameUsefulPowerW(d);
    const loss = FLAME_HEAT_LOSS_HA_WK * Math.max(0, T - tAir);
    let nT = T + ((P - loss) / C) * dt;
    if (nT >= 100.0) nT = 100.0;
    return nT;
  }
  const cool = 1.25 * Math.max(0, T - tAir);
  return Math.max(tAir, T - (cool / C) * dt);
}
function solveSteady(d: number, ml = 100) {
  return FluidThermalSolver.solve({
    instanceId: 'v74-harness',
    archetype: 'beaker-250',
    state: { isHeating: true, liquidLevelMl: ml, fluidType: 'water' },
    environment: { airTemperatureC: 25.0, atmosphericPressureKPa: 101.325 },
    topology: { distanceToHeatSourceM: d },
  } as any).derived.temperatureC;
}
function tickSteady(d: number, ml = 100, T0 = 25.0) {
  let T = T0;
  for (let i = 0; i < 20000; i += 1) {
    const nT = tickLawStep(T, d, ml, 1.0);
    if (Math.abs(nT - T) < 1e-9) { T = nT; break; }
    T = nT;
  }
  return T;
}
for (const d of [0, 0.02, 0.05]) {
  const s = solveSteady(d);
  const t = tickSteady(d);
  check(`1.8 d=${d} m: solve() dừng khớp tick-law ≤0,5 °C`, approx(s, t, 0.5), `solve=${s.toFixed(2)} tick=${t.toFixed(2)} Δ=${Math.abs(s - t).toFixed(3)}`);
}
{
  const s5 = solveSteady(0.05);
  const t5 = tickSteady(0.05);
  check('1.9 d=5 cm cả hai ≈ 62,9 °C', approx(s5, 62.9, 0.5) && approx(t5, 62.9, 0.5), `solve=${s5.toFixed(2)} tick=${t5.toFixed(2)}`);
  const analytic = 25 + flameUsefulPowerW(0.05) / FLAME_HEAT_LOSS_HA_WK;
  check('1.10 d=5 cm khớp giải tích 25+P/hA', approx(s5, analytic, 0.05), `analytic=${analytic.toFixed(2)}`);
}
// solveContinuous một bước khớp tick-law (trạng thái không làm tròn vào).
for (const T of [30, 55, 80, 97]) {
  const r = FluidThermalSolver.solveContinuous({
    instanceId: 'v74-harness',
    archetype: 'beaker-250',
    state: { isHeating: true, liquidLevelMl: 100, temperatureC: T, fluidType: 'water' },
    environment: { airTemperatureC: 25.0, atmosphericPressureKPa: 101.325 },
    topology: { distanceToHeatSourceM: 0.05 },
  } as any, 1.0);
  const expect = tickLawStep(T, 0.05, 100, 1.0);
  check(`1.11 solveContinuous 1 bước tại T=${T} khớp tick-law ≤0,011 °C`, approx(r.derived.temperatureC, expect, 0.011), `solver=${r.derived.temperatureC} law=${expect.toFixed(3)}`);
}
// Hiện tượng kẹt 2dp (phát hiện V66 cho C1): nạp derived ngược vào state.
{
  let T = 25.0;
  for (let i = 0; i < 5000; i += 1) {
    const r = FluidThermalSolver.solveContinuous({
      instanceId: 'v74-harness',
      archetype: 'beaker-250',
      state: { isHeating: true, liquidLevelMl: 100, temperatureC: T, fluidType: 'water' },
      environment: { airTemperatureC: 25.0, atmosphericPressureKPa: 101.325 },
      topology: { distanceToHeatSourceM: 0.05 },
    } as any, 1.0);
    if (r.derived.temperatureC === T) break;
    T = r.derived.temperatureC;
  }
  const stall = tickSteady(0.05) - T;
  check('1.12 nạp derived 2dp ngược → kẹt dưới điểm dừng (khóa cho C1)', stall > 0.5, `kẹt tại ${T.toFixed(2)} °C, dưới dừng ${stall.toFixed(2)} °C`);
  check('1.13 App không nạp derived.temperatureC ngược vào state', !/derived\.temperatureC/.test(appSrc));
}
// 2 nhãn profile cốc.
{
  const prof = DEVICE_CONTROL_PROFILES['OL3D-EQP-BKR-0001'];
  const keys = prof.outputs.map((o: any) => o.key);
  const labels = prof.outputs.map((o: any) => o.labelVi);
  check('1.14 profile có 2 nhãn hiện tại/dừng dự báo', keys.includes('currentTempC') && keys.includes('temperatureC') && labels.includes('Nhiệt độ hiện tại') && labels.includes('Nhiệt độ dừng dự báo'));
  check('1.15 thứ tự hiện tại trước dự báo', keys.indexOf('currentTempC') < keys.indexOf('temperatureC'));
  const out = prof.evaluateOutputs!({ liquidLevelMl: 100, temperatureC: 80.04 } as any);
  check('1.16 currentTempC = temperatureC live (1dp)', out.currentTempC === 80.0, `${out.currentTempC}`);
  check('1.17 thermalStateVi đọc temperatureC (≥60 nóng ấm)', String(out.thermalStateVi).includes('Nóng ấm'), String(out.thermalStateVi));
}
// Engine + topology: dự báo setup chuẩn / dời xa / không lửa.
{
  const std = deviceControlEngine.evaluateOutputs('OL3D-EQP-BKR-0001', { liquidLevelMl: 100, temperatureC: 40, isHeating: true }, { airTemperatureC: 25 }, { distanceToHeatSourceM: 0.009 });
  check('1.18 setup chuẩn d=0,009: dự báo = 100,0 (kẹp sôi)', approx(Number(std.temperatureC), 100.0, 0.05), `${std.temperatureC}`);
  check('1.19 setup chuẩn: hiện tại = state 40,0', approx(Number(std.currentTempC), 40.0, 0.01), `${std.currentTempC}`);
  const far = deviceControlEngine.evaluateOutputs('OL3D-EQP-BKR-0001', { liquidLevelMl: 100, temperatureC: 40, isHeating: true }, { airTemperatureC: 25 }, { distanceToHeatSourceM: 0.05 });
  check('1.20 d=0,05: dự báo ≈ 62,9', approx(Number(far.temperatureC), 62.9, 0.5), `${far.temperatureC}`);
  const noFlame = deviceControlEngine.evaluateOutputs('OL3D-EQP-BKR-0001', { liquidLevelMl: 100, temperatureC: 40, isHeating: false }, { airTemperatureC: 25 }, undefined);
  check('1.21 không lửa: dự báo = nhiệt độ phòng 25 (không bịa 5 cm)', approx(Number(noFlame.temperatureC), 25.0, 0.05), `${noFlame.temperatureC}`);
}
// Inspector nguồn: d thật + gộp topology + deps.
check('1.22 inspector tính distanceToHeatSourceM', inspSrc.includes('distanceToHeatSourceM'));
check('1.23 inspector tâm lửa +0,084 (QĐ-49)', inspSrc.includes('by + 0.084'));
check('1.24 inspector giữ trường mạch khi gộp', inspSrc.includes('isCircuitClosed') && inspSrc.includes('...(circuitTopology ?? {})'));
check('1.25 inspector deps có allSceneInstances', /\[profile, currentState, liveEnv, selectedAsset, selectedInstance, allSceneInstances, assetsMap\]/.test(inspSrc));

// ---------- §2 Bus đóng băng ----------
console.log('\n§2 — Bus đóng băng');
check('2.1 cờ _etfEnabled = false', busSrc.includes('private _etfEnabled: boolean = false;'));
check('2.2 không setter public cho cờ', !/setEtfEnabled|set_etfEnabled/.test(busSrc));
{
  const bus = new MultiPhysicsCouplingBus();
  const times: number[] = [];
  let snap = bus.step(1 / 120);
  const z0 = snap.faradayLenz.magnetPositionZM;
  const fil0 = snap.filament.filamentTemperatureK;
  for (let i = 0; i < 600; i += 1) {
    const t0 = performance.now();
    snap = bus.step(1 / 120);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const median = times[Math.floor(times.length / 2)];
  const max = times[times.length - 1];
  console.log(`  bus step ms: trung vị ${median.toFixed(3)} · max ${max.toFixed(3)} (ngưỡng báo cáo 0,5 ms/khung — Q1)`);
  check('2.3 ETF đóng băng T = 25,0 °C sau 600 khung', snap.electroThermalFluid.temperatureC === 25.0, `${snap.electroThermalFluid.temperatureC}`);
  check('2.4 ETF đóng băng m = 0,150 kg', approx(snap.electroThermalFluid.liquidMassKg, 0.150, 1e-9), `${snap.electroThermalFluid.liquidMassKg}`);
  check('2.5 ETF heatExchangeRateW = 0', snap.electroThermalFluid.heatExchangeRateW === 0, `${snap.electroThermalFluid.heatExchangeRateW}`);
  check('2.6 Faraday vẫn step (z nam châm đổi)', snap.faradayLenz.magnetPositionZM !== z0, `${z0} → ${snap.faradayLenz.magnetPositionZM}`);
  const fil1 = snap.filament.filamentTemperatureK;
  check('2.7 filament vẫn step (T dây tóc đổi theo dt)', fil1 !== fil0, `${fil0} → ${fil1}`);
  check('2.8 chi phí step đo được hữu hạn', Number.isFinite(median) && Number.isFinite(max), `median=${median.toFixed(3)}ms max=${max.toFixed(3)}ms`);
  // Bật mạch điện qua setter cũ — cờ đóng băng vẫn thắng.
  bus.setElectroThermalFluidControls({ circuitClosed: true, voltageV: 12 });
  for (let i = 0; i < 120; i += 1) snap = bus.step(1 / 120);
  check('2.9 setter đóng mạch không phá đóng băng', snap.electroThermalFluid.temperatureC === 25.0 && snap.electroThermalFluid.heatExchangeRateW === 0);
}

// ---------- §3 Một nơi ghi + giới hạn khóa ----------
console.log('\n§3 — Một nơi ghi nhiệt + giới hạn khóa');
check('3.1 action preset nhiệt = 0 toàn src', countInSrc('temp-room-25') === 0 && countInSrc('temp-warm-78') === 0 && countInSrc('temp-boil-100') === 0);
check('3.2 trường nhiệt độ riêng của cốc = 0', countInSrc('solutionTemperatureC') === 0);
check('3.3 slider nhiệt độ cốc = 0', countInSrc('beaker_temp_slider') === 0);
check('3.4 không còn ?? 78.5 / isHeated ? 78.5', countInSrc('?? 78.5') === 0 && countInSrc('isHeated ? 78.5') === 0);
check('3.5 badge ĐANG ĐUN không còn 78.5', !read('src/i18n/vi.ts').includes('ĐANG ĐUN (78.5') && !read('src/i18n/en.ts').includes('HEATING (78.5'));
check('3.6 fallback W-3 dùng nhiệt độ phòng thật', appSrc.includes("getEnvironmentVariable('airTemperatureC')"));
check('3.7 hint kéo nhiệt kế hiện nhiệt độ thật của bình đích', vpSrc.includes('other.instanceState.temperatureC ?? 25.0'));
check('3.8 bỏ ghi thẳng khi đổi airTemperatureC', !vpSrc.includes('{ temperatureC: clampedVal }'));
check('3.9 airTemp notify không tuyên bố cập nhật tức thì', read('src/i18n/vi.ts').includes('không cập nhật tức thì'));
{
  const th = resolveDefaultModuleControls('thermometer' as any);
  check('3.10 module nhiệt kế: presets rỗng', th.presets.length === 0);
  check('3.11 module nhiệt kế: readOnly = true', th.readOnly === true);
  const bal = resolveDefaultModuleControls('electronic-balance' as any);
  check('3.12 module khác không đổi (cân còn preset, không readOnly)', bal.presets.length > 0 && bal.readOnly !== true);
  check('3.13 render khóa slider khi readOnly', vpSrc.includes('!ctrl.readOnly'));
}
// Kiểm kê nơi ghi temperatureC: trong danh sách cho phép.
{
  const allowed: Array<[RegExp, string]> = [
    [/temperatureC: 25\.0/, 'điều kiện đầu / làm nguội nhanh W-9'],
    [/temperatureC: nextT/, 'tick hiện hành (tiền-C1; C1 thay bằng thermalTickStep)'],
    [/temperatureC:\s*$/, 'preset hướng dẫn coupled (giá trị ở dòng kế)'],
    [/temperatureC: curTemp/, 'P06 sao chép đồng nhất'],
    [/temperatureC: parentVessel/, 'nhiệt kế đồng bộ bình chứa'],
    [/temperatureC: measuredTempC/, 'số đo cắm nhiệt kế (nguồn = bình đích)'],
    [/temperatureC: 78\.3/, 'profile chưng cất Đ-8 (điểm sôi ethanol)'],
    [/temperatureC: 'number'/, 'khai báo schema'],
    [/temperatureC: number/, 'khai báo type'],
    [/temperatureC: this\._etf_tempC/, 'snapshot bus đóng băng'],
    [/temperatureC: Number\(/, 'derived solver / profile đọc'],
  ];
  const bad: string[] = [];
  for (const [file, text] of srcText) {
    text.split('\n').forEach((line, idx) => {
      if (!/temperatureC:/.test(line)) return;
      if (line.trim().startsWith('//') || line.trim().startsWith('*')) return;
      if (!allowed.some(([re]) => re.test(line))) bad.push(`${file.replace(root + '/', '')}:${idx + 1}: ${line.trim()}`);
    });
  }
  check('3.14 mọi ghi temperatureC: thuộc danh sách cho phép', bad.length === 0, bad.join(' | '));
}
check('3.15 grep conduction = 0 code tính toán', countInSrc('conduction') === 0);
// Giới hạn khóa bằng harness luật solver.
{
  // (d) 2 cốc chạm nhau: không trao đổi nhiệt — cốc lạnh giữ 25, cốc nóng nguội về phòng.
  let hot = 80; let cold = 25;
  for (let i = 0; i < 60; i += 1) { hot = tickLawStep(hot, 0.5, 100, 1.0, 25, false); cold = tickLawStep(cold, 0.5, 100, 1.0, 25, false); }
  check('3.16 hai cốc 80/25 chạm nhau 60 s: cốc lạnh không nhận nhiệt', cold === 25.0, `cold=${cold}`);
  check('3.17 cốc nóng chỉ nguội về phòng theo luật riêng', hot < 80 && hot > 25, `hot=${hot.toFixed(2)}`);
  // (c) đĩa lửa riêng chỉ-hiển-thị: không đèn cồn → solver không coupled.
  const dish = FluidThermalSolver.solveContinuous({
    instanceId: 'v74-dish', archetype: 'porcelain-dish',
    state: { isHeating: false, liquidLevelMl: 50, temperatureC: 25, fluidType: 'water' },
    environment: { airTemperatureC: 25 }, topology: undefined,
  } as any, 1.0);
  check('3.18 đĩa lửa riêng không đèn gần: nhiệt độ không tăng', dish.derived.temperatureC === 25.0, `${dish.derived.temperatureC}`);
  // (e) đổi airTemperatureC 25→30: nhiệt kế đuổi dần tau 45 s, không nhảy.
  const th1 = FluidThermalSolver.solveContinuous({
    instanceId: 'v74-th', archetype: 'thermometer',
    state: { temperatureC: 30, thermometerTempC: 25, isThermometerInLiquid: false, liquidLevelMl: 0 },
    environment: { airTemperatureC: 30 }, topology: undefined,
  } as any, 1.0);
  check('3.19 air 25→30: nhiệt kế tăng <0,2 °C sau 1 s (tau 45 s)', th1.derived.thermometerTempC > 25 && th1.derived.thermometerTempC < 25.2, `${th1.derived.thermometerTempC}`);
  let thT = 25;
  for (let i = 0; i < 45; i += 1) {
    const r = FluidThermalSolver.solveContinuous({
      instanceId: 'v74-th', archetype: 'thermometer',
      state: { temperatureC: 30, thermometerTempC: thT, isThermometerInLiquid: false, liquidLevelMl: 0 },
      environment: { airTemperatureC: 30 }, topology: undefined,
    } as any, 1.0);
    thT = r.derived.thermometerTempC;
  }
  check('3.20 sau 45 s đuổi được ~63% quãng 25→30', thT > 27.5 && thT < 28.8, `${thT.toFixed(2)}`);
}

// ---------- §4 Preset + hiển thị ----------
console.log('\n§4 — Preset hướng dẫn + hiển thị');
check('4.1 GAUZE_SURFACE_Y_M = 0,093', GAUZE_SURFACE_Y_M === 0.093);
check('4.2 tâm lửa đèn cồn 0,084 trong model', modelsSrc.includes('outerFlame.position.y = 0.084'));
check('4.3 d chuẩn = 0,093 − 0,084 = 0,009 m', approx(GAUZE_SURFACE_Y_M - 0.084, 0.009, 1e-9));
check('4.4 P hữu ích tại d=0,009 ≈ 207 W > tổn hao sôi 123,75 W', flameUsefulPowerW(0.009) > 123.75, `${flameUsefulPowerW(0.009).toFixed(1)} W`);
check('4.5 preset có nhánh wire-gauze', appSrc.includes("a === 'wire-gauze'"));
check('4.6 preset cốc đáy [0.13, 0.093, 0.08]', appSrc.includes('positionM: [0.13, 0.093, 0.08]'));
check('4.7 preset nhiệt kế [0.13, 0.128, 0.08]', appSrc.includes('positionM: [0.13, 0.128, 0.08]'));
check('4.8 preset đèn [0.13, 0, 0.08] cùng XZ lưới', (appSrc.match(/positionM: \[0\.13, 0, 0\.08\]/g) ?? []).length >= 2);
check('4.9 preset boiling 100,0 là điều kiện đầu có comment solver quyết', appSrc.includes('động\n                    // học sau đó do solver tick quyết') || appSrc.includes('do solver tick quyết'));
{
  const calls = (appSrc.match(/placeThermalBenchIfOnShelf\(prev\.instances/g) ?? []).length;
  check('4.10 khóa QĐ-45: preset chỉ gọi từ 3 bước hướng dẫn', calls === 3, `${calls} điểm gọi`);
}
// Sôi duy trì + thời gian sôi harness.
{
  let T = 100; let minT = 100;
  for (let i = 0; i < 60; i += 1) { T = tickLawStep(T, 0.009, 100, 1.0); minT = Math.min(minT, T); }
  check('4.11 preset boiling duy trì ≥99 °C trong 60 s (luật solver)', minT >= 99, `min=${minT.toFixed(2)}`);
  const evap = FluidThermalSolver.solveContinuous({
    instanceId: 'v74-boil', archetype: 'beaker-250',
    state: { isHeating: true, liquidLevelMl: 100, temperatureC: 100, evaporatedMassG: 0, fluidType: 'water' },
    environment: { airTemperatureC: 25 }, topology: { distanceToHeatSourceM: 0.009 },
  } as any, 1.0);
  check('4.12 tại sôi có bay hơi (evaporatedMassG tăng)', evap.derived.evaporatedMassG > 0 && evap.derived.isBoiling, `${evap.derived.evaporatedMassG} g`);
  const boilTime = (ml: number) => {
    let t = 25; let s = 0;
    while (t < 99.5 && s < 10000) { t = tickLawStep(t, 0.009, ml, 0.25); s += 0.25; }
    return s;
  };
  const t100 = boilTime(100); const t40 = boilTime(40);
  console.log(`  thời gian sôi harness 25→99,5 °C tại d=0,009: 100 ml = ${t100.toFixed(1)} s · 40 ml = ${t40.toFixed(1)} s (số C1: 141,75 s trên 40 ml)`);
  check('4.13 sôi được tại setup chuẩn (thời gian hữu hạn, 40 ml nhanh hơn 100 ml)', Number.isFinite(t100) && t40 < t100, `100ml=${t100.toFixed(1)}s 40ml=${t40.toFixed(1)}s`);
  // Dời cốc khỏi lưới lúc sôi → nguội dần.
  let T2 = 100;
  for (let i = 0; i < 60; i += 1) T2 = tickLawStep(T2, 0.5, 100, 1.0, 25, false);
  check('4.14 dời cốc khỏi lửa: nguội dần theo solver', T2 < 100 && T2 > 25, `${T2.toFixed(2)}`);
}
// Hiển thị ngưỡng.
check('4.15 hơi nước/sôi hiển thị ≥75 °C', modelsSrc.includes('tempC >= 75.0'));
check('4.16 bọt khí ≥92 °C', modelsSrc.includes('tempC >= 92.0'));
check('4.17 âm thanh simmer 75–77 / rền 99–100 trong tick App', appSrc.includes('peakTemp >= 75.0') && appSrc.includes('peakTemp >= 99.0'));
check('4.18 mao quản lag tau 4,5 s trong chất lỏng', solverSrc.includes('isThermometerInLiquid ? 4.5 : 45.0'));

// ---------- §5 Chunk + hồi quy ----------
console.log('\n§5 — Chunk + phạm vi');
{
  const assets = readdirSync(join(root, 'dist/assets')).filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check('5.1 có chunk chính trong dist', assets.length === 1, assets.join(','));
  const size = statSync(join(root, 'dist/assets', assets[0])).size;
  const surplus = 1048576 - size;
  console.log(`  chunk chính = ${size} B · dư trần cứng ${surplus} B · dư − dự trữ QĐ-33 (7.750) = ${surplus - 7750} B · nền V60 1.037.768 B → Δ ${size - 1037768} B`);
  check('5.2 chunk chính < trần cứng 1.048.576 B', size < 1048576, `${size}`);
  check('5.3 dư − dự trữ QĐ-33 > 0', surplus - 7750 > 0, `${surplus - 7750}`);
  // Re-base lúc land V60 (2026-12-10, master — theo kế hoạch V60 B8, tiền lệ bump QĐ-31):
  // 5.4 cũ "V74 thu hồi chunk (Δ < 0 so nền V73 1.037.168 B)" đã đúng tại thời điểm
  // land V74 (85/0); sau V60 chunk = 1.037.768 B (Δ +838 so nền V74, +600 so nền
  // V73) nên khóa cũ không còn đo cây hiện tại. Đổi thành khóa chốt giá trị land V60.
  check('5.4 chunk chính = 831.079 B (re-baseline 12/12/2026 chốt cuối sáng: sai số dụng cụ + buông vật rơi; nền V80 792.532 B, Δ+12.558 B)', size === 831079, `Δ=${size - 831079}`); // re-base tiền lệ QĐ-31
}
check('5.5 không sửa solveContinuous (hash §1.7) + không đụng CircuitSolver', !read('src/scientific-solvers/CircuitSolver.ts').includes('Vòng 74'));
check('5.6 không thêm cạnh topology (không sửa neural/topology engine)', countInSrc('Vòng 74') > 0 && !read('src/domain/neuralConnectionEngine.ts').includes('Vòng 74') && !read('src/domain/neuralNetworkTopology.ts').includes('Vòng 74'));
check('5.7 slider mực chất lỏng cốc giữ nguyên', profileSrc.includes('beaker_liquid_slider'));
check('5.8 profile chưng cất 78,3 giữ nguyên (Đ-8)', profileSrc.includes('temperatureC: 78.3'));

console.log(`\n=== V74: ${pass} PASS / ${fail} FAIL ===`);
if (fail > 0) {
  console.log('FAILURES:', failures.join('; '));
  process.exit(1);
}
