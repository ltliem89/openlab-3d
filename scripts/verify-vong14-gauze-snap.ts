/**
 * Vòng 14 (2) — Kiểm định snap "đặt lên lưới tản nhiệt" (on-gauze):
 * predicate pure computeGauzeSnapTarget + invalidateGauzeAttachments
 * (cốc hạ về y=0 khi lưới dời/xoá/lên kệ) + khóa tĩnh (union + dock check
 * + key i18n vp.d.onGauze).
 * Chạy: npx tsx scripts/verify-vong14-gauze-snap.ts
 */
import * as fs from 'node:fs';
import {
  GAUZE_SURFACE_Y_M,
  GAUZE_SNAP_XZ_THRESHOLD_M,
  computeGauzeSnapTarget,
  invalidateGauzeAttachments,
} from '../src/three-runtime/gauzeSnap';
import { translate, ensureViTableLoaded, ensureEnTableLoaded } from '../src/i18n/LanguageContext';

// Cả hai bảng đều tải lười — preload trước khi gọi translate().
await ensureViTableLoaded();
await ensureEnTableLoaded();
import type { SceneInstance } from '../src/domain/types';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`✅ ${name}`);
  } else {
    failed++;
    console.error(`❌ ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

const GRD: [number, number, number] = [0.3, 0, 0.1];
function snapInput(
  draggedArchetype: string,
  draggedPos: [number, number, number],
  opts: { gauzeSlot?: string | null; gauzeVisible?: boolean; gauzeArch?: string } = {},
) {
  return {
    draggedArchetype,
    draggedPosM: draggedPos,
    gauzeArchetype: opts.gauzeArch ?? 'wire-gauze',
    gauzePosM: GRD,
    gauzeVisible: opts.gauzeVisible ?? true,
    gauzeAttachmentSlot: opts.gauzeSlot ?? 'bench',
  };
}
function cup(
  pos: [number, number, number],
  slot: string,
  attachedTo: string | null,
  assetId = 'OL3D-EQP-BKR-0001',
): SceneInstance {
  return {
    instanceId: 'test-cup',
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: {
      attachmentSlot: slot as SceneInstance['instanceState']['attachmentSlot'],
      attachedToInstanceId: attachedTo,
    },
  };
}
function gauze(
  pos: [number, number, number] = GRD,
  slot: string | null = 'bench',
  visible = true,
): SceneInstance {
  return {
    instanceId: 'test-grd',
    assetId: 'OL3D-EQP-GRD-0001',
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible,
    locked: false,
    labelVisible: false,
    instanceState: { attachmentSlot: slot as SceneInstance['instanceState']['attachmentSlot'] },
  };
}
const resolveArch = (i: SceneInstance): string | undefined =>
  ({
    'OL3D-EQP-GRD-0001': 'wire-gauze',
    'OL3D-EQP-BKR-0001': 'beaker-250',
    'OL3D-EQP-FLK-0001': 'erlenmeyer-flask',
  })[i.assetId];
// Vòng 25: chân đế từ mockCatalog boundingBoxM (width × depth) — BKR 0.075,
// FLK 0.085, GRD 0.096; truyền vào để chạy đúng đường thật (điểm rơi trống
// → XZ không đổi, các assert dưới vẫn đúng trên đường thật).
const FOOTPRINTS: Record<string, { halfX: number; halfZ: number }> = {
  'OL3D-EQP-GRD-0001': { halfX: 0.048, halfZ: 0.048 },
  'OL3D-EQP-BKR-0001': { halfX: 0.0375, halfZ: 0.0375 },
  'OL3D-EQP-FLK-0001': { halfX: 0.0425, halfZ: 0.0425 },
};
const resolveFootprint = (i: SceneInstance) => FOOTPRINTS[i.assetId];

console.log('-- (2a) predicate snap --');
check('hằng số mặt lưới GAUZE_SURFACE_Y_M = 0.093', GAUZE_SURFACE_Y_M === 0.093);
check('ngưỡng XZ = 0.05 m', GAUZE_SNAP_XZ_THRESHOLD_M === 0.05);
const s1 = computeGauzeSnapTarget(snapInput('beaker-250', [0.34, 0, 0.1]));
check('BKR XZ 0.04 → snap', s1 !== null, JSON.stringify(s1));
check('BKR snap y = 0.093', s1?.pos[1] === 0.093, String(s1?.pos[1]));
check('BKR snap x/z = vị trí lưới', s1?.pos[0] === 0.3 && s1?.pos[2] === 0.1, JSON.stringify(s1?.pos));
check("BKR snap slot = 'on-gauze'", s1?.slot === 'on-gauze');
check('snapRingPos ở mặt lưới (y = 0.093)', s1?.snapRingPos[1] === 0.093, JSON.stringify(s1?.snapRingPos));
check('BKR XZ 0.06 → không snap', computeGauzeSnapTarget(snapInput('beaker-250', [0.36, 0, 0.1])) === null);
check('BKR XZ 0.050000001 → không snap (ngưỡng chặt <; đúng 0.05 là biên nhạy float nên không assert)', computeGauzeSnapTarget(snapInput('beaker-250', [0.350000001, 0, 0.1])) === null);
check('FLK → snap', computeGauzeSnapTarget(snapInput('erlenmeyer-flask', [0.32, 0, 0.12])) !== null);
check('đĩa sứ (porcelain-dish) → snap (Vòng 23 Q5B: Ø95 mm vừa mặt lưới 96 mm)', computeGauzeSnapTarget(snapInput('porcelain-dish', [0.31, 0, 0.1])) !== null);
check('ống đong (graduated-cylinder) → snap (Vòng 23 Q5B: chân đế 65 mm vừa mặt lưới 96 mm)', computeGauzeSnapTarget(snapInput('graduated-cylinder', [0.31, 0, 0.1])) !== null);
check('bình tràn (overflow-can) → không snap', computeGauzeSnapTarget(snapInput('overflow-can', [0.31, 0, 0.1])) === null);
check('kit chưng cất (distillation-flask) → không snap', computeGauzeSnapTarget(snapInput('distillation-flask', [0.31, 0, 0.1])) === null);
check('lưới trên kệ → không snap', computeGauzeSnapTarget(snapInput('beaker-250', [0.31, 0, 0.1], { gauzeSlot: 'shelf' })) === null);
check('lưới bị ẩn → không snap', computeGauzeSnapTarget(snapInput('beaker-250', [0.31, 0, 0.1], { gauzeVisible: false })) === null);
check('đích không phải wire-gauze → không snap', computeGauzeSnapTarget(snapInput('beaker-250', [0.31, 0, 0.1], { gauzeArch: 'tripod-stand' })) === null);

console.log('-- (2b) invalidation: cốc hạ về y=0 khi lưới đi --');
const cupOnGauze = cup([0.3, 0.093, 0.1], 'on-gauze', 'test-grd');
const kept = invalidateGauzeAttachments([cupOnGauze, gauze()], resolveArch, resolveFootprint);
check('lưới còn ở dưới cốc: giữ nguyên (y 0.093, on-gauze)',
  kept[0].instanceState.attachmentSlot === 'on-gauze' && kept[0].transform.positionM[1] === 0.093);
const moved = invalidateGauzeAttachments([cupOnGauze, gauze([0.5, 0, 0.1])], resolveArch, resolveFootprint);
check('lưới dời 0,2 m: clear attachment', moved[0].instanceState.attachedToInstanceId === null);
check('lưới dời 0,2 m: slot về bench', moved[0].instanceState.attachmentSlot === 'bench');
check('lưới dời 0,2 m: y về 0 (không lơ lửng)', moved[0].transform.positionM[1] === 0);
const deleted = invalidateGauzeAttachments([cupOnGauze], resolveArch, resolveFootprint);
check('lưới bị xoá: clear + y về 0',
  deleted[0].instanceState.attachmentSlot === 'bench' && deleted[0].transform.positionM[1] === 0 && deleted[0].instanceState.attachedToInstanceId === null);
const shelved = invalidateGauzeAttachments([cupOnGauze, gauze(GRD, 'shelf')], resolveArch, resolveFootprint);
check('lưới lên kệ: clear + y về 0',
  shelved[0].instanceState.attachmentSlot === 'bench' && shelved[0].transform.positionM[1] === 0);
const hidden = invalidateGauzeAttachments([cupOnGauze, gauze(GRD, 'bench', false)], resolveArch, resolveFootprint);
check('lưới bị ẩn: clear + y về 0',
  hidden[0].instanceState.attachmentSlot === 'bench' && hidden[0].transform.positionM[1] === 0);
const benchCup = cup([0.2, 0, 0.2], 'bench', null);
const untouched = invalidateGauzeAttachments([benchCup, gauze()], resolveArch, resolveFootprint);
check('cốc trên bench (không on-gauze): không đụng tới', untouched[0] === benchCup);

console.log('-- (2c) khóa tĩnh + i18n --');
const typesSrc = fs.readFileSync('src/domain/types.ts', 'utf8');
check("'on-gauze' có trong cả 2 union (attachmentSlot + PhysicalDockTargetSlot)",
  (typesSrc.match(/'on-gauze'/g) ?? []).length >= 2,
  `tìm thấy ${(typesSrc.match(/'on-gauze'/g) ?? []).length}`);
const viewportSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
check('dock check gọi computeGauzeSnapTarget trong LabViewport3D.tsx',
  viewportSrc.includes('computeGauzeSnapTarget({'));
check("dock check trả slot 'on-gauze' với targetInstanceId là lưới",
  viewportSrc.includes("slot: 'on-gauze',"));
check('vp.d.onGauze vi: "Đặt {name} lên lưới tản nhiệt (đáy cách mặt bàn 9,3 cm)"',
  translate('vi', 'vp.d.onGauze', { name: 'Cốc' }) === '🔥 Đặt Cốc lên lưới tản nhiệt (đáy cách mặt bàn 9,3 cm)',
  translate('vi', 'vp.d.onGauze', { name: 'Cốc' }));
check('vp.d.onGauze en: "Place {name} on the wire gauze (base 9.3 cm above the bench)"',
  translate('en', 'vp.d.onGauze', { name: 'Beaker' }) === '🔥 Place Beaker on the wire gauze (base 9.3 cm above the bench)',
  translate('en', 'vp.d.onGauze', { name: 'Beaker' }));

console.log(`\nVòng 14 gauze-snap: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
