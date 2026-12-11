/**
 * Vòng 13 (2a) — Kiểm định asset GRD-0001 (lưới tản nhiệt trên kiềng ba chân).
 * CHỈ phần asset — KHÔNG có detector WF-11 (phần 2b–c chờ quyết định A/B).
 * Chạy: npx tsx scripts/verify-vong13-heater-asset.ts
 */
import * as THREE from 'three';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { buildProceduralEquipmentGroup } from '../src/three-runtime/ProceduralLabModels';

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown, detail = '') {
  const ok = actual === expected;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected}${detail ? ` — ${detail}` : ''}`);
}
function checkClose(name: string, actual: number, expected: number, tol = 1e-6) {
  const ok = Math.abs(actual - expected) <= tol;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}: ${name} — got ${actual}, expected ${expected} ± ${tol}`);
}

const GRD_ID = 'OL3D-EQP-GRD-0001';
const DST_ID = 'OL3D-EQP-DST-0001';

console.log('--- Catalog 56 asset + entry GRD-0001 (V75 thêm TRK-0001/PHO-0001/PHO-0002) ---');
check('catalog có 56 asset (Vòng 35 thêm SWT-0001; V75 thêm 3 photogate)', MOCK_EQUIPMENT_ASSETS.length, 56);
const grd = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === GRD_ID);
check('catalog có GRD-0001', Boolean(grd), true);
if (grd) {
  check('slug luoi-tan-nhiet', grd.slug, 'luoi-tan-nhiet');
  check('tên vi', grd.name.vi, 'Lưới tản nhiệt (lưới thép phủ sứ) trên kiềng ba chân');
  check('tên en', grd.name.en, 'Wire Gauze on Tripod (Heat-Diffusion Gauze)');
  check('category thermal-equipment', grd.category, 'thermal-equipment');
  check('categoryIds gồm thermal + glassware', JSON.stringify(grd.categoryIds), JSON.stringify(['thermal-equipment', 'laboratory-glassware']));
  check('subject physics', grd.subject, 'physics');
  check('tags có wire gauze', grd.tags.includes('wire gauze'), true);
  check('tags có khtn-9', grd.tags.includes('khtn-9'), true);
  check('archetype wire-gauze', grd.geometry.proceduralArchetype, 'wire-gauze');
  checkClose('bbox rộng 0.096 m', grd.geometry.boundingBoxM.width, 0.096);
  checkClose('bbox cao 0.093 m', grd.geometry.boundingBoxM.height, 0.093);
  checkClose('bbox sâu 0.096 m', grd.geometry.boundingBoxM.depth, 0.096);
  check('khối lượng danh nghĩa 180 g', grd.scientificProperties.referenceMass?.value, 180);
  check('khối lượng status reported (chưa cân thật)', grd.scientificProperties.referenceMass?.status, 'reported');
  check('methodRef ghi rõ cần lab xác nhận', (grd.scientificProperties.referenceMass?.methodRef ?? '').includes('cần phòng lab xác nhận'), true);
  check('không phải thiết bị đo', grd.measurementMetadata.isMeasuringInstrument, false);
  check('textbookRef SGK KHTN 9', (grd.textbookRef?.figureRef ?? '').includes('Hình 1.10'), true);
}

// ---------- Builder: GRD dựng bằng helper chung buildTripodWithGauze ----------
console.log('--- Builder GRD (procedural, helper chung) ---');
function findBoxGauze(group: THREE.Group): THREE.BoxGeometry | undefined {
  let found: THREE.BoxGeometry | undefined;
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const geo = mesh.geometry as THREE.BoxGeometry | undefined;
    if (
      !found &&
      geo &&
      geo.type === 'BoxGeometry' &&
      Math.abs((geo.parameters?.width ?? 0) - 0.096) < 1e-6 &&
      Math.abs((geo.parameters?.height ?? 0) - 0.0025) < 1e-6
    ) {
      found = geo;
    }
  });
  return found;
}
function groupBBox(group: THREE.Group): THREE.Box3 {
  return new THREE.Box3().setFromObject(group);
}

if (grd) {
  const grdGroup = buildProceduralEquipmentGroup(grd, false);
  check('GRD dựng được group', grdGroup instanceof THREE.Group, true);
  check('GRD root archetype wire-gauze', grdGroup.userData.archetype, 'wire-gauze');
  // Bbox đo trên nhóm 'body' (thiết bị thật), KHÔNG tính mặt phẳng
  // contact_shadow 0.1495 m ở y = 0.002 (bóng đổ dưới đất, không phải
  // kích thước thiết bị).
  const bodyGroup = grdGroup.getObjectByName('body') as THREE.Group | undefined;
  check('GRD có nhóm body', Boolean(bodyGroup), true);
  const bb = groupBBox(bodyGroup ?? grdGroup);
  const size = new THREE.Vector3();
  bb.getSize(size);
  checkClose('GRD bbox thực rộng ≈ 0.096 m', size.x, 0.096, 0.002);
  checkClose('GRD bbox thực cao ≈ 0.093 m', size.y, 0.093, 0.002);
  checkClose('GRD bbox thực sâu ≈ 0.096 m', size.z, 0.096, 0.002);
  check('GRD có lưới hộp 0.096×0.0025×0.096', Boolean(findBoxGauze(grdGroup)), true);
  let hasTorus = false;
  let hasTerminal = false;
  grdGroup.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if ((mesh.geometry as THREE.TorusGeometry | undefined)?.type === 'TorusGeometry') hasTorus = true;
    if (obj.userData?.interactiveTerminal) hasTerminal = true;
  });
  check('GRD có vòng kiềng torus', hasTorus, true);
  check('GRD không có terminal (chưa phải thiết bị nối dây)', hasTerminal, false);
}

// ---------- Helper chung: DST-0001 (kit chưng cất) vẫn dùng cùng geometry ----------
console.log('--- Helper chung buildTripodWithGauze (GRD ↔ DST-0001) ---');
const dst = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === DST_ID);
check('catalog vẫn có DST-0001', Boolean(dst), true);
if (grd && dst) {
  const dstGroup = buildProceduralEquipmentGroup(dst, false);
  check('DST-0001 dựng được group', dstGroup instanceof THREE.Group, true);
  const gauzeGrd = findBoxGauze(buildProceduralEquipmentGroup(grd, false));
  const gauzeDst = findBoxGauze(dstGroup);
  check('DST-0001 có cùng lưới hộp 0.096×0.0025', Boolean(gauzeDst), true);
  if (gauzeGrd && gauzeDst) {
    check('lưới GRD và DST cùng kích thước (không lệch helper)', `${gauzeGrd.parameters.width}x${gauzeGrd.parameters.height}x${gauzeGrd.parameters.depth}`, `${gauzeDst.parameters.width}x${gauzeDst.parameters.height}x${gauzeDst.parameters.depth}`);
  }
}

// ---------- Audit leastCount Vòng 6 không vỡ vì GRD ----------
console.log('--- Audit leastCount (Vòng 6) không vỡ ---');
const measuring = MOCK_EQUIPMENT_ASSETS.filter(
  (a) => a.measurementMetadata.isMeasuringInstrument,
);
const missing = measuring.filter((a) => !a.measurementMetadata.leastCount);
check(
  'mọi asset đo lường đều có leastCount > 0 hữu hạn',
  missing.length,
  0,
  `thiếu: ${missing.map((a) => a.assetId).join(', ') || 'không có'}`,
);
check('GRD không nằm trong danh sách thiết bị đo', measuring.some((a) => a.assetId === GRD_ID), false);

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 13 HEATER-ASSET TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
