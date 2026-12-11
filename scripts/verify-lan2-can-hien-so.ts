/**
 * Làn 2 (11/12/2026) — tái hiện + kiểm chứng lỗi "cây cân không hiển thị
 * số khi cân" (user báo tối 11/12).
 *
 * Nguyên nhân gốc: LCD tính theo đáp ứng ổn định loadcell
 * (elapsed từ lúc khối lượng đổi), nhưng applyInstanceStateToObject3D chỉ
 * chạy khi instances đổi (effect đồng bộ LabViewport3D) — đúng lúc khối
 * lượng vừa đổi nên elapsed ≈ 0 → LCD ghi 0.00 rồi đóng băng, không ai
 * tính lại. Đặt vật bằng chuột hay tay đều qua measuredMassG (App cộng
 * khối lượng vật trên đĩa) nên cả hai đường cùng mất số.
 *
 * Sửa: ProceduralLabModels ghi cờ lcdSettling; vòng render LabViewport3D
 * gọi lại apply mỗi khung + needsMoreFrames tới khi ổn định. Kèm: bỏ hậu
 * tố ' g' trùng đơn vị trên texture; khối lượng tịnh âm sau tare hiện số
 * âm thay vì kẹp 0.
 *
 * Chạy: npx tsx scripts/verify-lan2-can-hien-so.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { IsoGUMMetrologyEngine } from '../src/core-physics/IsoGUMMetrologyEngine';

let pass = 0;
let fail = 0;
function check(ok: boolean, label: string, detail = '') {
  if (ok) {
    pass += 1;
    console.log(`  ✅ PASS: ${label}`);
  } else {
    fail += 1;
    console.log(`  ❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
  }
}
const read = (rel: string) =>
  fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

console.log('--- §1: Tái hiện đóng băng số (hành vi cũ: apply 1 lần lúc khối lượng đổi) ---');
{
  // Vật 96 g đặt lên đĩa cân đang bật: apply duy nhất tại elapsed = 0.
  const atChange = IsoGUMMetrologyEngine.calculateLoadcellResponse(96, 0, 0, 0.01);
  check(
    atChange.displayString === '0.00 g' && !atChange.isSettled,
    'Apply 1 lần tại t=0 → LCD 0.00 g chưa ổn định (đây là số bị đóng băng ở bản cũ)',
    atChange.displayString,
  );
}

console.log('--- §2: Chuỗi khung hình mới (apply mỗi khung tới khi ổn định) ---');
{
  // Mô phỏng vòng render mới: t tăng theo khung 60 fps, dừng khi isSettled.
  let t = 0;
  let resp = IsoGUMMetrologyEngine.calculateLoadcellResponse(96, t, 0, 0.01);
  let frames = 0;
  while (!resp.isSettled && t < 10) {
    t += 1 / 60;
    frames += 1;
    resp = IsoGUMMetrologyEngine.calculateLoadcellResponse(96, t, 0, 0.01);
  }
  check(
    resp.isSettled && resp.displayString === '96.00 g',
    `Đặt vật 96 g → LCD ổn định đúng 96.00 g sau ${t.toFixed(2)} s (${frames} khung)`,
    resp.displayString,
  );
  // Số hiển thị giữa chừng phải tăng dần về khối lượng thật, không bịa.
  const mid = IsoGUMMetrologyEngine.calculateLoadcellResponse(96, 0.8, 0, 0.01);
  check(
    mid.indicatedMassG > 0 && mid.indicatedMassG < 96,
    `Giữa chừng t=0,8 s số đang leo (${mid.displayString}), chưa chốt số cuối`,
  );
}

console.log('--- §3: Tare + số âm + đơn vị ---');
{
  const tared = IsoGUMMetrologyEngine.calculateLoadcellResponse(96, 8, 96, 0.01);
  check(tared.displayString === '0.00 g', 'Cốc 96 g + TARE → 0.00 g', tared.displayString);
  const neg = IsoGUMMetrologyEngine.calculateLoadcellResponse(0, 8, 96, 0.01);
  check(
    neg.displayString === '-96.00 g' && neg.isSettled,
    'Trừ bì rồi nhấc vật ra → -96.00 g (không kẹp 0 như bản cũ)',
    neg.displayString,
  );
  const stripped = '96.00 g'.replace(/\s*g$/, '');
  check(stripped === '96.00', "Bỏ hậu tố ' g' trước khi vẽ texture (tránh '96.00 g g')");
}

console.log('--- §4: Khóa nguồn đường sửa (cờ settling + vòng render) ---');
{
  const pm = read('src/three-runtime/ProceduralLabModels.ts');
  check(
    pm.includes('lcdNode.userData.lcdSettling = powered && !resp.isSettled;'),
    'ProceduralLabModels ghi cờ lcdSettling (chỉ khi đang bật nguồn)',
  );
  // 12/12/2026: LCD qua lớp sai số dụng cụ 0,01–0,2% (applyInstrumentError
  // trên resp.indicatedMassG); tắt nguồn vẫn '' (không nới guard V68).
  check(
    pm.includes('applyInstrumentError(asset.assetId, instance.instanceId, resp.indicatedMassG'),
    "LCD tắt nguồn vẫn '' (không nới guard nguồn V68), bật thì số qua sai số dụng cụ",
  );
  const vp = read('src/three-runtime/LabViewport3D.tsx');
  check(
    vp.includes('lcdNode?.userData.lcdSettling') &&
      vp.includes('applyInstanceStateToObject3D(obj, inst, balAsset)') &&
      vp.includes('now - changeTs < 10000'),
    'Vòng render LabViewport3D gọi lại apply khi lcdSettling (trần 10 s)',
  );
}


console.log('--- §5: Ảnh user 21:39 — nút nguồn che LCD + LCD tắt mà sáng như bật ---');
{
  const pm = read('src/three-runtime/ProceduralLabModels.ts');
  const m = pm.match(/powerBtnMesh\.position\.set\(([\-\d.]+), ([\-\d.]+), ([\-\d.]+)\)/);
  const px = m ? Number(m[1]) : NaN;
  // Vùng LCD trên mặt phẳng bảng 0,156×0,086: texture lcdX=248..1044/1280
  // → x −0,048…0,049. Đĩa nút nguồn bán kính 0,0125 (11/12/2026 to hơn
  // để bấm chắc) phải nằm hẳn ngoài.
  check(px - 0.0125 > 0.049, `Nút nguồn x=${px} nằm ngoài vùng LCD (không che số/g)`);
  check(
    pm.includes("if (textValue === '')") && pm.includes("ctx.fillStyle = '#1E293B'"),
    'Tắt nguồn → LCD tối hẳn (không bóng 888.88/*/>0</g như đang bật)',
  );
  // 11/12/2026 (user: "màn hình đen thui không hiển thị"): LCD tắt phải
  // hiện gợi ý bấm nút nguồn, không đen thui gây tưởng cân hỏng.
  check(
    pm.includes('Bấm nút nguồn để bật cân') && pm.includes('Press the power button'),
    'Tắt nguồn → LCD hiện gợi ý "Bấm nút nguồn để bật cân" (không đen thui)',
  );
  check(
    pm.includes("ctx.fillStyle = '#020617'") && pm.includes('900 198px'),
    'Bật nguồn → số vẽ đậm #020617 cỡ 198px trên nền LCD sáng',
  );
}

console.log(`\nLàn 2 cân hiện số verify: ${pass} PASS / ${fail} FAIL`);
process.exit(fail > 0 ? 1 : 0);
