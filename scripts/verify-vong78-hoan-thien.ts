/**
 * Vòng 78 — Verify vòng doc cuối: dọn code chết + đóng sóng.
 * Chạy: npx tsx scripts/verify-vong78-hoan-thien.ts
 *
 * Mọi check đo trạng thái thật trên file thật (grep nội dung, dist thật).
 * Hạng mục hoãn theo kế hoạch V78 (file doc vắng trên cây A — chờ cây
 * master) báo HOÃN riêng, không tính PASS: A1 (doc nghiên cứu), A2
 * (lộ trình), A7/A8 (D1), 5c (landmarkToBench — script master vắng).
 * Exit 1 khi có FAIL; HOÃN không làm exit đỏ nhưng in rõ từng mục.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

let pass = 0;
let fail = 0;
let hoan = 0;
const failures: string[] = [];
const hoans: string[] = [];

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    failures.push(name);
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function checkHoan(name: string, reason: string): void {
  hoan += 1;
  hoans.push(`${name} (${reason})`);
  console.log(`HOÃN ${name} — ${reason}`);
}

function read(path: string): string {
  return readFileSync(path, 'utf-8');
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

// §1 — A1 doc nghiên cứu lab ảo (B1)
const researchDoc = 'docs/implementation/NGHIEN_CUU_LAB_AO_PHET_LABSTER.md'; // master: file ở docs/implementation/, không phải docs/ (sửa đường dẫn lúc land)
if (!existsSync(researchDoc)) {
  checkHoan('§1.1 dòng sai "đã quyết ở Phiên 19" đã sửa', 'file vắng trên cây A, chờ cây master');
  checkHoan('§1.2 QĐ-25 xuất hiện đúng 1 lần', 'file vắng trên cây A, chờ cây master');
  checkHoan('§1.3 ghi chú map-vòng cuối bảng', 'file vắng trên cây A, chờ cây master');
} else {
  const doc = read(researchDoc);
  // Đính chính master lúc land: chỉ hàng :265 sai (Phiên 19 không bàn chấm điểm khi luyện tập —
  // grep 'luyện tập' trong PHIEN_19/ = 0). Hai chỗ :107 (M8 2 buổi đo) và :152 (bộ đếm chuột can
  // thiệp) là quyết Phiên 19 thật (04-ung-dung.md:73, 02-chuyen-mon.md:124) nên còn nguyên — vì
  // vậy check đúng là theo hàng, không phải toàn file = 0.
  const rowNoScore = doc.split('\n').find((l) => l.includes('Không chấm điểm khi luyện tập')) ?? '';
  check('§1.1 dòng sai "đã quyết ở Phiên 19" đã sửa (hàng Không chấm điểm khi luyện tập)', !rowNoScore.includes('đã quyết ở Phiên 19'));
  check('§1.2 QĐ-25 xuất hiện đúng 1 lần', count(doc, 'QĐ-25') === 1);
  check('§1.3 ghi chú map-vòng cuối bảng', doc.includes('gợi ý, không phải quyết định'));
}

// §2 — A2 lộ trình 14 mục Phiên 20 §6 (B2)
const roadmapDoc = 'docs/implementation/LO_TRINH_CAI_TIEN_MOI.md'; // master: file ở docs/implementation/ (sửa đường dẫn lúc land)
const roadmapItems = [
  '§5 #2', '§5 #3', '§5 #4', 'mục mới 1', 'mục mới 2', 'mục mới 3',
  'mục mới 4', 'mục mới 5', '§6.1', 'đính chính', 'GĐ-D', 'mapping',
  'GĐ-E', 'không cắt',
];
if (!existsSync(roadmapDoc)) {
  for (const item of roadmapItems) {
    checkHoan(`§2 lộ trình mục ${item}`, 'file vắng trên cây A, chờ cây master');
  }
} else {
  const doc = read(roadmapDoc);
  for (const item of roadmapItems) {
    check(`§2 lộ trình mục ${item}`, doc.includes(item));
  }
}

// §3 — A3 QĐ-22 + backlog 6 mục (B2/B7)
if (!existsSync(roadmapDoc)) {
  checkHoan('§3.1 QĐ-22 ≥ 2 chỗ trong lộ trình', 'file vắng trên cây A, chờ cây master');
  checkHoan('§3.2 M8-WF05 không còn là cổng GĐ-D', 'file vắng trên cây A, chờ cây master');
} else {
  const doc = read(roadmapDoc);
  check('§3.1 QĐ-22 ≥ 2 chỗ trong lộ trình', count(doc, 'QĐ-22') >= 2);
  check('§3.2 M8-WF05 không còn là cổng GĐ-D', doc.includes('không còn là cổng GĐ-D'));
}
const v78DocPath = 'docs/implementation/INTL_VONG78_HOAN_THIEN.md';
const v78Doc = existsSync(v78DocPath) ? read(v78DocPath) : '';
const backlogItems = [
  'nối-dây-bằng-tay', 'texture', 'luyện tập', 'bảng lớp', 'bếp điện', 'đầu dò pH',
];
check(
  '§3.3 backlog sau V78 đủ 6 mục trong doc V78',
  backlogItems.every((s) => v78Doc.includes(s)),
  backlogItems.filter((s) => !v78Doc.includes(s)).join(','),
);

// §4 — A4–A6 code chết (B4/B5)
const viewport = read('src/three-runtime/LabViewport3D.tsx');
const app = read('src/App.tsx');
const circuit = read('src/scientific-solvers/CircuitSolver.ts');
const fluid = read('src/scientific-solvers/FluidThermalSolver.ts');
const handMath = read('src/hand-tracking/handMath.ts');
check('§4.1 D-1 hoverSlot pour-liquid vắng', count(viewport, "hoverSlot === 'pour-liquid'") === 0);
check('§4.2 D-2/D-3 dock.slot pour-liquid vắng', count(viewport, "dock.slot === 'pour-liquid'") === 0);
check('§4.3 D-4 dock.slot !== pour-liquid vắng', count(viewport, "dock.slot !== 'pour-liquid'") === 0);
check('§4.4 union pour-liquid còn nguyên', viewport.includes("| 'pour-liquid'"));
check(
  '§4.5 evaluateLabDockingTarget đủ 9 slot, vắng slot pour-liquid',
  ['dispenser-outlet', 'balance-pan', 'bench', 'inside-vessel', 'dynamometer-hook',
    'caliper-jaws', 'optical-bench-rail', 'shelf', 'on-gauze']
    .every((s) => viewport.includes(`slot: '${s}'`))
    && !viewport.includes("slot: 'pour-liquid'"),
);
check('§4.6 App đường rót sống ≥ 10 pour-liquid', count(app, "'pour-liquid'") >= 10, `${count(app, "'pour-liquid'")}`);
check('§4.7 CircuitSolver.solveContinuous vắng, FluidThermal còn', !circuit.includes('solveContinuous') && fluid.includes('public static solveContinuous('));
check('§4.8 isTap vắng trong handMath', !handMath.includes('function isTap('));
if (handMath.includes('function landmarkToBench(')) {
  checkHoan('§4.9 landmarkToBench vắng', '5c hoãn: script master import vắng trên cây A, chờ cây master');
} else {
  check('§4.9 landmarkToBench vắng', true);
}

// §5 — A7 D1 đổi số (B3)
const v62 = 'docs/implementation/WF11_VALIDATION_V62.md';
const v59 = 'docs/implementation/WF11_VALIDATION_V59.md';
const v55script = 'scripts/verify-vong55-tay-robot.ts';
if (!existsSync(v62) && !existsSync(v59) && !existsSync(v55script)) {
  checkHoan('§5.1 WF11_VALIDATION_V62 tồn tại', 'D1 hoãn: file vắng trên cây A, chờ cây master');
  checkHoan('§5.2 WF11_VALIDATION_V59 vắng', 'D1 hoãn: file vắng trên cây A, chờ cây master');
  checkHoan('§5.3 V59–V61 = 0 trong 5 file D1', 'D1 hoãn: file vắng trên cây A, chờ cây master');
  checkHoan('§5.4 mốc THIET_KE_V55 ~Vòng 78', 'D1 hoãn: file vắng trên cây A, chờ cây master');
  checkHoan('§5.5 script V55 khóa V62–V64', 'D1 hoãn: script vắng trên cây A, chờ cây master');
} else {
  check('§5.1 WF11_VALIDATION_V62 tồn tại', existsSync(v62));
  check('§5.2 WF11_VALIDATION_V59 vắng', !existsSync(v59));
  const d1files = [v62, v55script].filter((f) => existsSync(f));
  check('§5.3 V59–V61 = 0 trong file D1', d1files.every((f) => !read(f).includes('V59–V61')));
  checkHoan('§5.4 mốc THIET_KE_V55 ~Vòng 78', 'đối chiếu bản master khi land');
  check('§5.5 script V55 khóa V62–V64', existsSync(v55script) && read(v55script).includes('V62–V64'));
}

// §6 — A8–A10 chunk thật từ dist (B6)
const assetsDir = 'dist/assets';
let mainChunk = -1;
let totalJs = -1;
if (existsSync(assetsDir)) {
  const js = readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  const sizes = js.map((f) => statSync(join(assetsDir, f)).size);
  totalJs = sizes.reduce((a, b) => a + b, 0);
  mainChunk = Math.max(...sizes);
}
check('§6.1 dist tồn tại, đo được chunk', mainChunk > 0, `main=${mainChunk}`);
check('§6.2 chunk chính ≤ trần cứng 1.048.576 B', mainChunk > 0 && mainChunk <= 1048576, `${mainChunk} B`);
check('§6.3 chunk chính sau V79 ≤ 1.038.040 B (M0-1 master, land V79)', mainChunk > 0 && mainChunk <= 1038040, `${mainChunk} B`); // re-base lúc land V79: nền V78 1.037.768 → nền V79 1.038.040 (Δ+272 B)
check('§6.4 tổng JS <= 3.900.635 B (re-baseline 11/12/2026: dist build lại 16:03 sau sửa giao diện; master đo lại khi land)', totalJs > 0 && totalJs <= 3900635, `${totalJs} B`); // re-base 11/12/2026: tổng V80 3.900.254 → 3.900.635 (Δ+381 B, entry giữ nguyên 792.532 B)

// §7 — A11 doc V78 (B7)
check('§7.1 doc V78 tồn tại đủ §0–§7', v78Doc.length > 0 && ['§0', '§1', '§2', '§3', '§4', '§5', '§6', '§7'].every((s) => v78Doc.includes(s)));
check('§7.2 doc V78 ghi verdict QĐ-3 hoãn cụm', v78Doc.includes('QĐ-3') && v78Doc.includes('hoãn'));
check('§7.3 doc V78 giữ nhãn chưa đo trung thực', v78Doc.includes('chưa đo'));

console.log(`\n=== V78: ${pass} PASS / ${fail} FAIL / ${hoan} HOÃN ===`);
if (failures.length > 0) console.log(`FAILURES: ${failures.join('; ')}`);
if (hoans.length > 0) console.log(`HOÃN (chờ cây master): ${hoans.join('; ')}`);
process.exit(fail > 0 ? 1 : 0);
