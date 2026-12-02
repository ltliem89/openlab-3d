/**
 * OPENLAB 3D — Vòng 12: kiểm định tách chunk (P0).
 * Chạy bằng (trong ~/workspace/openlab-3d-v250-run):
 *   npm run build && npx tsx scripts/verify-vong12-chunk.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Bối cảnh: Vòng 11 thêm trường *En song song cho 8 entry misconception
 * khiến chunk chính lên 1.058.471 B, vượt trần 1.048.576 B đúng 9.895 B.
 * Thiết kế Vòng 12 phát hiện nguyên nhân chính KHÔNG phải trường En
 * (chỉ ~12 KB) mà là import tĩnh engine ở App.tsx:155 (thêm ở Vòng 11
 * (b.3)) — đường duy nhất kéo CognitiveNeuralEngine (~28,7 KB
 * crude-min) + cognitiveTopology (~34,1 KB crude-min) vào chunk chính.
 * P0 gỡ import tĩnh đó: App phát sự kiện 'openlab:cylinder-drop-check',
 * LabViewport3D (chunk lazy, đã import engine) lắng nghe và trigger.
 * dispatchEvent đồng bộ trong cùng tick nên ngữ nghĩa giữ nguyên.
 *
 * CỔNG QUYẾT ĐỊNH (thiết kế Vòng 12 §3.0): đo lại sau build — nếu biên
 * ≥ 20 KB thì DỪNG, không làm Plan A (tách preset En). Biên đo thật
 * sau P0: 39.724 B → DỪNG. Plan A / Plan C KHÔNG làm ở Vòng 12.
 *
 * Kiểm định:
 *  (a) chunk chính < 1.048.576 B (đo thật dist/assets/index-*.js, cùng
 *      công thức verify-vong7.ts:90-99) + biên ≥ 20.000 B.
 *  (b) P0: chunk chính KHÔNG chứa 'MISCONCEPTION_BALANCE_NO_TARE'
 *      (trước Vòng 12 chuỗi này có mặt) và KHÔNG chứa
 *      'tryTriggerMisconceptionOnce'; chunk chính CÓ chứa
 *      'openlab:cylinder-drop-check' (lệnh dispatch ở App.tsx);
 *      dist/assets/CognitiveNeuralEngine-*.js tồn tại (engine nay là
 *      chunk lazy riêng) và dist/assets/SocraticTutorModal-*.js vẫn
 *      tồn tại (modal chunk không vỡ).
 *  (c) Nối dây tĩnh: App.tsx không còn import từ
 *      './domain/CognitiveNeuralEngine' (chỉ còn comment giải thích);
 *      App.tsx dispatch event với đủ detail (dryMassG, dropHeightM,
 *      slot, targetArch, kind, isNewDock); LabViewport3D đăng ký
 *      listener + cleanup cùng nhóm với listener meniscus, và gọi
 *      detectCylinderDropHeavy + tryTriggerMisconceptionOnce trong
 *      handler.
 *  (d) Hồi quy: verify-vong6-intl (34) và verify-vong7 (43) phải pass
 *      lại toàn bộ — chạy riêng trong battery, không gọi lại ở đây.
 *
 * LƯU Ý TRUNG THỰC: nối dây event dispatch/listen chỉ kiểm bằng ĐỌC
 * CODE + grep bundle (mục b/c) — kiểm tay trigger CYLINDER_DROP_HEAVY
 * trên UI thật (thả vật ≥ 50 g vào ống đong → modal mở đúng 1 lần)
 * chỉ làm được trên browser thật sau merge.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url)) + '/..';
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const exists = (p: string) => existsSync(join(ROOT, p));

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed += 1;
    console.log(`  PASS — ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL — ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const CHUNK_CEILING = 1048576;
const MARGIN_TARGET = 20000;

/* ================= (a) Chunk chính < 1 MB, biên ≥ 20 KB ================= */
console.log('--- (a) Chunk chính + biên ---');
const distAssets = join(ROOT, 'dist/assets');
const mainChunk = existsSync(distAssets)
  ? readdirSync(distAssets).filter((f) => /^index-.*\.js$/.test(f))
  : [];
const mainSize =
  mainChunk.length === 1 ? statSync(join(distAssets, mainChunk[0])).size : -1;
check(
  `chunk chính < 1.048.576 byte (đo thật: ${mainSize} byte)`,
  mainSize > 0 && mainSize < CHUNK_CEILING,
  mainSize > 0
    ? `vượt trần ${mainSize - CHUNK_CEILING} byte`
    : 'không tìm thấy dist/assets/index-*.js — chạy npm run build trước',
);
const margin = mainSize > 0 ? CHUNK_CEILING - mainSize : -1;
check(
  `biên chunk chính ≥ 20.000 B (đo thật: ${margin} B) — cổng quyết định Vòng 12: đủ biên thì DỪNG, không làm Plan A`,
  margin >= MARGIN_TARGET,
  margin >= 0 ? `chỉ còn ${margin} B — phải làm tiếp Plan A` : 'không đo được chunk chính',
);

/* ================= (b) P0: engine/topology ra khỏi chunk chính ================= */
console.log('--- (b) P0: engine + topology ra khỏi chunk chính ---');
const mainSrc = mainSize > 0 ? read(join('dist/assets', mainChunk[0])) : '';
check(
  "chunk chính KHÔNG chứa 'MISCONCEPTION_BALANCE_NO_TARE' (trước Vòng 12 có mặt)",
  mainSize > 0 && !mainSrc.includes('MISCONCEPTION_BALANCE_NO_TARE'),
  'preset vẫn nằm trong chunk chính — import tĩnh engine chưa gỡ hết',
);
check(
  "chunk chính KHÔNG chứa 'tryTriggerMisconceptionOnce'",
  mainSize > 0 && !mainSrc.includes('tryTriggerMisconceptionOnce'),
  'engine vẫn nằm trong chunk chính — import tĩnh chưa gỡ hết',
);
check(
  "chunk chính CÓ chứa 'openlab:cylinder-drop-check' (lệnh dispatch ở App.tsx)",
  mainSize > 0 && mainSrc.includes('openlab:cylinder-drop-check'),
  'App.tsx không dispatch event — nối dây P0 bị mất',
);
const distFiles = existsSync(distAssets) ? readdirSync(distAssets) : [];
check(
  'dist/assets có chunk lazy CognitiveNeuralEngine-*.js (engine tách riêng)',
  distFiles.some((f) => /^CognitiveNeuralEngine-.*\.js$/.test(f)),
  'không tìm thấy chunk engine — build có thể đã gộp engine vào chunk khác',
);
check(
  'dist/assets có chunk SocraticTutorModal-*.js (modal chunk không vỡ)',
  distFiles.some((f) => /^SocraticTutorModal-.*\.js$/.test(f)),
  'không tìm thấy chunk modal — lazy modal có thể đã vỡ',
);
const engineChunk = distFiles.find((f) => /^CognitiveNeuralEngine-.*\.js$/.test(f));
const engineSrc = engineChunk ? read(join('dist/assets', engineChunk)) : '';
check(
  "chunk engine lazy CÓ chứa 'MISCONCEPTION_BALANCE_NO_TARE' (preset vẫn tới được modal qua chunk lazy)",
  engineChunk !== undefined && engineSrc.includes('MISCONCEPTION_BALANCE_NO_TARE'),
  'preset không nằm trong chunk engine — modal Socrates có thể mất dữ liệu',
);

/* ================= (c) Nối dây tĩnh: dispatch + listener ================= */
console.log('--- (c) Nối dây tĩnh: dispatch (App) + listener (LabViewport3D) ---');
const appSrc = read('src/App.tsx');
check(
  "App.tsx không còn import code từ './domain/CognitiveNeuralEngine'",
  !/from\s+['"]\.\/domain\/CognitiveNeuralEngine['"]/.test(appSrc),
  'còn import tĩnh engine trong App.tsx — P0 chưa hoàn tất',
);
check(
  "App.tsx dispatch 'openlab:cylinder-drop-check' với đủ detail (dryMassG, dropHeightM, slot, targetArch, kind, isNewDock)",
  appSrc.includes("new CustomEvent('openlab:cylinder-drop-check'") &&
    appSrc.includes('dryMassG,') &&
    appSrc.includes('dropHeightM,') &&
    appSrc.includes('targetArch,') &&
    appSrc.includes('kind: draggedAsset?.kind,') &&
    appSrc.includes('isNewDock:'),
  'dispatch thiếu detail — listener không đủ dữ liệu để trigger',
);
check(
  'App.tsx chỉ dispatch khi đủ điều kiện dock cũ (inside-vessel + graduated-cylinder + specimen + releaseHeightM hữu hạn)',
  appSrc.includes("slot === 'inside-vessel'") &&
    appSrc.includes("targetArch === 'graduated-cylinder'") &&
    appSrc.includes("draggedAsset?.kind === 'specimen'") &&
    appSrc.includes("typeof releaseHeightM === 'number'") &&
    appSrc.includes('Number.isFinite(releaseHeightM)'),
  'guard dispatch đã đổi — nguy cơ dispatch bừa hoặc mất trigger',
);
const viewportSrc = read('src/three-runtime/LabViewport3D.tsx');
check(
  "LabViewport3D import detectCylinderDropHeavy từ '../domain/CognitiveNeuralEngine'",
  viewportSrc.includes('detectCylinderDropHeavy'),
  'thiếu import detect — listener không gọi được hàm phát hiện',
);
check(
  "LabViewport3D đăng ký listener 'openlab:cylinder-drop-check' cạnh listener meniscus",
  viewportSrc.includes("window.addEventListener('openlab:cylinder-drop-check', handleCylinderDropCheck)"),
  'không tìm thấy addEventListener cho cylinder-drop-check',
);
check(
  'LabViewport3D cleanup listener trong cùng nhóm với meniscus',
  viewportSrc.includes("window.removeEventListener('openlab:cylinder-drop-check', handleCylinderDropCheck)"),
  'thiếu removeEventListener — rò rỉ listener khi unmount',
);
check(
  'handler listener kiểm đúng guard (inside-vessel + graduated-cylinder + specimen + isNewDock) rồi gọi detect + tryTriggerMisconceptionOnce',
  viewportSrc.includes("d?.slot === 'inside-vessel'") &&
    viewportSrc.includes("d?.targetArch === 'graduated-cylinder'") &&
    viewportSrc.includes("d?.kind === 'specimen'") &&
    viewportSrc.includes('d?.isNewDock') &&
    viewportSrc.includes('detectCylinderDropHeavy(d.dryMassG, d.dropHeightM)') &&
    viewportSrc.includes("tryTriggerMisconceptionOnce('cylinder_drop_heavy')"),
  'handler thiếu guard hoặc thiếu lệnh trigger',
);
check(
  'App.tsx giữ comment giải thích ý đồ Vòng 7 (A3) được khôi phục ở Vòng 12 (P0)',
  appSrc.includes('Vòng 12 (P0)'),
  'thiếu ghi chú P0 — người sau khó hiểu vì sao không import engine trực tiếp',
);

/* ================= Kết quả ================= */
console.log('================================================================');
console.log(`🏁 VÒNG 12 CHUNK TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================');
if (failed > 0) {
  console.log('Failures:');
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
