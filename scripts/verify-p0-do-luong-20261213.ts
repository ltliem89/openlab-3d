/**
 * Verify P0-3 + P0-4 audit 12/12/2026 (sửa 13/12/2026, làn đo lường).
 * P0-3: inspector nhiệt kế luôn ~25 °C kể cả nước sôi 100 °C
 *       (solver derived ghi đè output profile; solver không đọc
 *       state.temperatureC).
 * P0-4: panel Archimedes bịa số theo bước hướng dẫn
 *       (0,65 N / 0,41 N / 24,5 ml, fallback 66,25 g).
 * Chạy: npx tsx scripts/verify-p0-do-luong-20261213.ts
 */
import { readFileSync } from 'node:fs';
import { deviceControlEngine } from '../src/device-control/DeviceControlEngine';
import { DEVICE_CONTROL_PROFILES } from '../src/device-control/DeviceControlProfilesData';
import { FluidThermalSolver } from '../src/scientific-solvers/FluidThermalSolver';
import {
  applyInstrumentError,
  instrumentErrorBound,
} from '../src/core-physics/instrumentError';
import { archimedesPanelState } from '../src/components/student/StudentBottomPanelsRow';

let pass = 0;
let fail = 0;
function check(ok: boolean, label: string, detail = '') {
  if (ok) { pass += 1; console.log(`  ✅ PASS: ${label}`); }
  else { fail += 1; console.log(`  ❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`); }
}
const near = (a: unknown, b: number, tol = 0.051) =>
  typeof a === 'number' && Number.isFinite(a) && Math.abs(a - b) <= tol;

console.log('§1 P0-3 nhiệt kế: state.temperatureC là số đo, không bị solver ghi đè về 25 °C');
for (const t of [100, 25, 0, 78.3, -5]) {
  const out = deviceControlEngine.evaluateOutputs('OL3D-EQP-THM-0001', { temperatureC: t });
  check(near(out.temperatureC, t), `nhiệt kế state ${t} °C → inspector ${out.temperatureC} °C`);
}
// Đường hiển thị inspector: DIRECT_READING_KEYS temperatureC + sai số dụng cụ
// (displayStep 0,1 theo formatDecimals 1) — số hiện ~100 kèm sai số, không bỏ sai số.
{
  const shown100 = applyInstrumentError('OL3D-EQP-THM-0001', 'inst-verify', 100, { displayStep: 0.1 });
  const bound100 = instrumentErrorBound('OL3D-EQP-THM-0001', 100);
  check(
    shown100 > 99 && Math.abs(shown100 - 100) <= bound100,
    `hiển thị nước sôi ${shown100} °C trong biên sai số ±${bound100.toFixed(2)} °C (không phải 25 °C)`,
  );
  const shown0 = applyInstrumentError('OL3D-EQP-THM-0001', 'inst-verify', 0, { displayStep: 0.1 });
  check(shown0 === 0, `hiển thị 0 °C đúng 0 (số 0 thật không lệch)`);
}
// Solver trực tiếp (đường evaluateScientificResult): nhiệt kế đọc state.
{
  const boiling = FluidThermalSolver.solve({
    instanceId: 'thm-1', archetype: 'thermometer', state: { temperatureC: 100 },
  } as any);
  check(
    near(boiling.derived.temperatureC, 100) && boiling.derived.isBoiling === true,
    `FluidThermalSolver nhiệt kế 100 °C → derived ${boiling.derived.temperatureC} °C, isBoiling=true`,
  );
  const room = FluidThermalSolver.solve({
    instanceId: 'thm-1', archetype: 'thermometer', state: { temperatureC: 25 },
  } as any);
  check(
    near(room.derived.temperatureC, 25) && room.derived.isBoiling === false,
    `FluidThermalSolver nhiệt kế 25 °C → derived 25 °C, isBoiling=false`,
  );
}

console.log('§2 P0-3 archetype nhiệt còn lại: khóa output khai báo không bị ghi đè');
{
  // Cốc: currentTempC = số tick hiện tại (base), temperatureC = dừng dự báo
  // (solver-only, nhãn Vòng 74) — hai số phân biệt, không số nào bịa.
  const beakerHot = deviceControlEngine.evaluateOutputs('OL3D-EQP-BKR-0001', {
    liquidLevelMl: 150, temperatureC: 90,
  });
  check(near(beakerHot.currentTempC, 90), `cốc 90 °C không lửa → hiện tại ${beakerHot.currentTempC} °C`);
  check(near(beakerHot.temperatureC, 25), `cốc 90 °C không lửa → dừng dự báo ${beakerHot.temperatureC} °C (nguội về phòng)`);
  const beakerBoiling = deviceControlEngine.evaluateOutputs(
    'OL3D-EQP-BKR-0001',
    { liquidLevelMl: 150, temperatureC: 100, isFlameLit: true },
    undefined,
    { distanceToHeatSourceM: 0.009 },
  );
  check(
    near(beakerBoiling.currentTempC, 100) && near(beakerBoiling.temperatureC, 100),
    `cốc sôi trên lửa → hiện tại ${beakerBoiling.currentTempC} °C, dừng dự báo ${beakerBoiling.temperatureC} °C`,
  );
  const dish = deviceControlEngine.evaluateOutputs('OL3D-EQP-DSH-0001', {
    solutionVolumeMl: 25, isBurnerLit: true, liquidTempC: 100, temperatureC: 100,
  });
  check(near(dish.crystalMassG, 2.5), `bát sứ → muối kết tinh ${dish.crystalMassG} g (không bị solver ghi đè)`);
  const flask = deviceControlEngine.evaluateOutputs('OL3D-EQP-FLK-0001', {
    liquidLevelMl: 180, temperatureC: 100,
  });
  check(near(flask.solutionVolumeMl, 180), `bình tam giác → thể tích ${flask.solutionVolumeMl} ml (không bị ghi đè)`);
  const dist = deviceControlEngine.evaluateOutputs('OL3D-EQP-DST-0001', {
    temperatureC: 95, isDistilling: true, distillateOutputMl: 35,
  });
  check(
    near(dist.vaporTemperatureC, 95),
    `bình chưng cất hơi 95 °C → inspector ${dist.vaporTemperatureC} °C (không tụt về 25 °C)`,
  );
}

console.log('§3 P0-3 bất biến toàn cục: solver không ghi đè khóa output khai báo mà profile đã tính');
{
  const variants: Array<(s: Record<string, any>) => Record<string, any>> = [
    (s) => ({ ...s }),
    (s) => {
      const o = { ...s };
      for (const k of Object.keys(o)) {
        if (typeof o[k] === 'number') o[k] = o[k] * 1.7 + 3;
        if (typeof o[k] === 'boolean') o[k] = !o[k];
      }
      return o;
    },
    (s) => ({ ...s, temperatureC: 100, isFlameLit: true, isHeating: true }),
    (s) => ({ ...s, temperatureC: 0 }),
  ];
  let collisions = 0;
  let compared = 0;
  for (const [id, profile] of Object.entries(DEVICE_CONTROL_PROFILES)) {
    for (const variant of variants) {
      const state = variant({ ...(profile.initialState ?? {}) });
      let base: Record<string, any>;
      let merged: Record<string, any>;
      try {
        base = profile.evaluateOutputs ? profile.evaluateOutputs(state) : {};
        merged = deviceControlEngine.evaluateOutputs(id, state);
      } catch {
        continue;
      }
      for (const out of profile.outputs) {
        if (base[out.key] !== undefined) {
          compared += 1;
          if (JSON.stringify(merged[out.key]) !== JSON.stringify(base[out.key])) {
            collisions += 1;
            console.log(`    va chạm: ${id} ${out.key} base=${JSON.stringify(base[out.key])} merged=${JSON.stringify(merged[out.key])}`);
          }
        }
      }
    }
  }
  check(compared > 100, `đã đối chiếu ${compared} khóa output khai báo trên mọi profile × 4 biến thể state`);
  check(collisions === 0, `0 khóa output khai báo bị solver ghi đè (trước sửa: nhiệt kế/thấu kính/bình tràn/bản bán trụ)`);
}

console.log('§4 P0-4 panel Archimedes: thiếu đo thật → không số + isReady false');
{
  const none = archimedesPanelState(null, null, null);
  check(
    none.pAir === null && none.fSub === null && none.fa === null && none.dispV === null &&
      !none.pReady && !none.fReady && !none.faReady && !none.vReady,
    'chưa móc + chưa nhúng → P/F/F_A/V đều null, isReady đều false (hiện Chưa đo/Chưa tính)',
  );
  const hookedOnly = archimedesPanelState(0.65, null, null);
  check(
    hookedOnly.pReady && near(hookedOnly.pAir, 0.65) &&
      !hookedOnly.fReady && !hookedOnly.faReady && !hookedOnly.vReady && hookedOnly.fa === null,
    'móc vật thật, chưa nhúng → chỉ P có số, F/F_A/V chưa đo',
  );
  const noMass = archimedesPanelState(null, null, 24.5);
  check(
    !noMass.pReady && !noMass.fReady && !noMass.faReady && noMass.vReady,
    'thiếu khối lượng thật (P null) dù có V tràn → P/F/F_A không số, chỉ V có số',
  );
  const nan = archimedesPanelState(undefined, Number.NaN, undefined);
  check(
    nan.pAir === null && nan.fSub === null && nan.dispV === null && !nan.faReady,
    'đầu vào undefined/NaN → null, không lọt số bịa',
  );
  const real = archimedesPanelState(0.65, 0.41, 24.5);
  check(
    real.pReady && real.fReady && real.faReady && real.vReady && near(real.fa, 0.24, 0.001),
    `đo thật P=0,65 F=0,41 V=24,5 → F_A=${real.fa?.toFixed(2)} N, isReady đủ (như trước)`,
  );
}

console.log('§5 P0-4 nguồn số ở App/panel: không còn fallback theo bước hay hằng số bịa');
{
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const start = app.indexOf('const liveArchimedesParams');
  const end = app.indexOf('// Đồng bộ metadata', start);
  const block = start >= 0 && end > start ? app.slice(start, end) : '';
  check(block.length > 0, 'tìm thấy khối liveArchimedesParams trong App.tsx');
  check(!block.includes('studentGuidedStep'), 'liveArchimedesParams không còn phụ thuộc bước hướng dẫn');
  check(
    !block.includes('66.25') && !block.includes('0.65') && !block.includes('0.41') && !block.includes('24.5'),
    'liveArchimedesParams không còn hằng số 66.25/0.65/0.41/24.5',
  );
  check(
    block.includes('referenceMass') && block.includes('overflowingVolumeMl'),
    'P từ referenceMass thật, V từ overflowingVolumeMl thật',
  );
  const panel = readFileSync(
    new URL('../src/components/student/StudentBottomPanelsRow.tsx', import.meta.url),
    'utf8',
  );
  check(
    !panel.includes('?? 0.65') && !panel.includes('?? 0.41') && !panel.includes('?? 24.5'),
    'panel không còn fallback ?? 0.65 / ?? 0.41 / ?? 24.5',
  );
  check(
    panel.includes("t('bot.notMeasured')") && panel.includes("t('bot.notCalculated')"),
    'panel tái dùng khóa i18n sẵn có bot.notMeasured/bot.notCalculated (không cần khóa mới)',
  );
}

console.log('§6 P0-4 phần còn sót ở App (làn tích hợp 13/12): notify/mass/volume fallback');
{
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  check(
    // Dạng code thật kết thúc bằng ';' — comment lịch sử "?? 66.25 g" không tính.
    !/\?\?\s*66\.25\s*;/.test(app) && !/\?\?\s*24\.5\s*;/.test(app),
    'App không còn fallback ?? 66.25 / ?? 24.5 (computeItemTotalMassG, thể tích chìm, specimenVolumeCm3)',
  );
  check(
    !app.includes('propagateArchimedesUncertainty(0.65, 0.41)') &&
      !app.includes('$P = 0.65') &&
      !app.includes('0.65 - 0.41 = 0.24'),
    'notify bước Archimedes không còn ghi cứng P=0,65 / F_A=0,65-0,41=0,24',
  );
  check(
    app.includes('spMassGStep2') && app.includes('spMassGStep3') && app.includes('spVolMlStep3'),
    'notify bước 2/3 tính từ referenceMass/referenceVolume thật của vật đang móc/nhúng',
  );
  check(
    app.includes('specimenVolumeKnown'),
    'notify tràn bình chỉ tuyên bố số ml khi biết thể tích thật (specimenVolumeKnown)',
  );
}


console.log('§7 P0-4 dọn fallback còn sót (làn 13/12): tray/form sửa/hint kéo-thả/solver');
{
  const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8');
  const tray = read('../src/components/panels/BottomWorkspaceTray.tsx');
  check(
    !tray.includes('66.25') && !tray.includes('66250') && !tray.includes('$P = 0.65'),
    'khay dưới: nhãn live không còn 66,25 g mẫu / P=0,65 ghi cứng theo bài',
  );
  check(
    tray.includes("t('bot.notMeasured')"),
    'khay dưới: chưa có cân/bình thật → Chưa đo (khóa sẵn có)',
  );
  const modal = read('../src/components/student/StudentModalsAndSubViews.tsx');
  check(
    !/\?\?\s*66\.25/.test(modal) && !modal.includes('Number(editMassG) || 50'),
    'form sửa sản phẩm: không điền sẵn 66,25 g, lưu trống không bịa 50 g',
  );
  check(
    modal.includes('delete updated.scientificProperties.referenceMass'),
    'form sửa: để trống khối lượng → gỡ referenceMass, không ghi verified bịa',
  );
  const vp = read('../src/three-runtime/LabViewport3D.tsx');
  check(
    !/\?\?\s*66\.25/.test(vp) && !/\?\?\s*24\.5(?![0-9])/.test(vp),
    'LabViewport: badge vật + hint cân/nhúng/móc không còn ?? 66.25 / ?? 24.5',
  );
  check(
    !vp.includes('referenceMass?.value ?? 100'),
    'LabViewport: hint/nút cân module HTML không còn ?? 100 g bịa',
  );
  check(
    vp.includes('scalePlaceUnknown') && vp.includes('submergeUnknown') &&
      vp.includes('hookUnknown') && vp.includes('customHintNoMass'),
    'LabViewport: thiếu số thật → hint Unknown/NoMass (dock vẫn cho phép)',
  );
  const photo = read('../src/components/common/EquipmentRealPhotoView.tsx');
  check(
    !photo.includes('referenceMass?.value ?? 100') &&
      !photo.includes('referenceVolume?.value ?? 20'),
    'EquipmentRealPhotoView: không còn ?? 100 g / ?? 20 cm³ bịa',
  );
  const solver = read('../src/scientific-solvers/FluidThermalSolver.ts');
  check(
    !solver.includes('specimenVolumeMl ?? 24.54'),
    'FluidThermalSolver: trần chìm không mượn 24,54 cm³ khi thiếu thể tích vật',
  );
  const vi = read('../src/i18n/vi.ts');
  const en = read('../src/i18n/en.ts');
  const newKeys = [
    'scalePlaceUnknown', 'scaleAddUnknown', 'submergeUnknown',
    'submergeAddUnknown', 'hookUnknown', 'hookAddUnknown', 'customHintNoMass',
  ];
  check(
    newKeys.every((k) => vi.includes(k) && en.includes(k)),
    `khóa i18n mới đủ vi+en (${newKeys.length} khóa)`,
  );
  // Hằng số vật chuẩn hợp lệ phải GIỮ: định nghĩa trụ nhôm trong catalog.
  const catalog = read('../src/data/catalogAssets.ts');
  check(
    catalog.includes('referenceMass: { value: 66.25'),
    'catalog: định nghĩa trụ nhôm 66,25 g (vật chuẩn) được giữ nguyên',
  );
}

console.log(`\nKết quả: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
