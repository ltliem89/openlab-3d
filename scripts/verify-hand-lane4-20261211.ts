/**
 * Làn 4 sửa lỗi gấp 11/12/2026 — bàn tay ảo:
 * (a) kích hoạt cầm vật kệ: r_min 0,026 (bán kính kệ 0,226, bàn giữ 0,20),
 *     ngưỡng snap yếu −0,15 → −0,10, trần cao snap/cầm 0,32 → 0,36 (tầng 2).
 * (b) cỡ tay ảo hằng số: độ xòe landmark chia cho k = s/sRef.
 * (c) màu: khớp xanh da trời, đoạn tím/nâu tím, vòng trạng thái cam.
 * Chạy: npx tsx scripts/verify-hand-lane4-20261211.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { findNearestHandTarget } from '../src/hand-tracking/handSession';
import {
  benchPointFromHand,
  handAvatarColorHex,
  handAvatarScaleMForSpread,
  handAvatarSegmentColorHex,
  handJointColorHex,
  HAND_JOINT_HOLDING_COLOR_HEX,
  handAvatarSpreadScale,
  HAND_GRAB_RADIUS_M,
  HAND_JOINT_COLOR_HEX,
  HAND_SEGMENT_BROWN_PURPLE_HEX,
  HAND_SEGMENT_PURPLE_HEX,
  HAND_SHELF_GRAB_RADIUS_M,
  HAND_SHELF_GRAB_R_MIN_M,
  SHELF_SNAP_HEIGHT_MAX_M,
  SHELF_SNAP_WEAK_Z_M,
} from '../src/hand-tracking/handMath';
import type { SceneInstance } from '../src/domain/types';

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
const inst = (
  id: string,
  slot: string,
  x: number,
  y: number,
  z: number,
  tier?: number,
): SceneInstance =>
  ({
    instanceId: id,
    assetId: `A-${id}`,
    visible: true,
    transform: { positionM: [x, y, z], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    instanceState: {
      attachmentSlot: slot,
      attachedToInstanceId: null,
      shelfSlotX: slot === 'shelf' ? x : undefined,
      shelfTier: tier,
    },
  }) as unknown as SceneInstance;
const WF = new Set<string>();

console.log('--- (a) cầm vật kệ ---');
check(HAND_SHELF_GRAB_R_MIN_M === 0.026, 'r_min = 0,026 m');
check(Math.abs(HAND_SHELF_GRAB_RADIUS_M - 0.226) < 1e-9, 'bán kính kệ = 0,226 m');
check(HAND_GRAB_RADIUS_M === 0.2, 'bán kính bàn giữ 0,20 m');
check(SHELF_SNAP_WEAK_Z_M === -0.1, 'ngưỡng snap yếu = −0,10 m');
check(SHELF_SNAP_HEIGHT_MAX_M === 0.36, 'trần cao snap/cầm = 0,36 m');
const shelf1 = [inst('shelf-small', 'shelf', 0.08, 0.138, -0.45, 1)];
for (const [dx, want] of [[0.2, true], [0.21, true], [0.225, true], [0.23, false]] as const) {
  const t = findNearestHandTarget(shelf1, 0.08 + dx, -0.45, 0.138, WF, null, 0, {
    x: 0.08 + dx, z: -0.45, heightM: 0.138,
  });
  check((t !== null) === want, `kệ tier1 dx=${dx} → ${want ? 'cầm được' : 'không'}`, t?.instanceId ?? 'null');
}
const bench = [inst('bench', 'bench', 0, 0, 0)];
check(findNearestHandTarget(bench, 0.19, 0, 0, WF, null, 0) !== null, 'bàn dx=0,19 cầm được');
check(findNearestHandTarget(bench, 0.21, 0, 0, WF, null, 0) === null, 'bàn dx=0,21 không (giữ 0,20)');
const shelf2 = [inst('shelf-t2', 'shelf', 0.08, 0.277, -0.45, 2)];
for (const [h, want] of [[0.34, true], [0.36, true], [0.37, false]] as const) {
  const t = findNearestHandTarget(shelf2, 0.08, -0.45, h, WF, null, 0, {
    x: 0.08, z: -0.45, heightM: h,
  });
  check((t !== null) === want, `kệ tier2 cao tay=${h} → ${want ? 'cầm được' : 'không'}`);
}
// Snap vào: s/sRef 1,20 (zDepth −0,115) nay dính; 1,10 (−0,06) chưa.
const lm9 = { x: 0.5 - 0.08 / 2.4, y: 0.5, z: 0 };
check(benchPointFromHand(lm9, 120, 100, 0, false, { shelfXs: [0.08] }).z === -0.45,
  'snap: s/sRef=1,20 dính kệ (trước 11/12 cần ≥1,269)');
check(benchPointFromHand(lm9, 110, 100, 0, false, { shelfXs: [0.08] }).z !== -0.45,
  'snap: s/sRef=1,10 chưa dính (chống dính nhầm còn nguyên)');
// Snap cao tầng 2: cao tay 0,34 nay dính.
const lm9High = { x: 0.5 - 0.08 / 2.4, y: 0.7 - 0.34 / 0.875, z: 0 };
check(benchPointFromHand(lm9High, 130, 100, 0, false, { shelfXs: [0.08] }).z === -0.45,
  'snap: cao tay 0,34 (tâm vật tầng 2) dính kệ');

console.log('--- (b) cỡ tay ảo hằng số ---');
for (const k of [0.6, 0.8, 1.0, 1.25, 1.5]) {
  const worldMm = 0.1 * k * handAvatarScaleMForSpread(handAvatarSpreadScale(k * 100, 100)) * 1000;
  check(Math.abs(worldMm - 90) < 1e-6, `k=${k}: bề ngang lòng bàn tay world = 90,0 mm (không đổi)`, `${worldMm}`);
}
check(handAvatarSpreadScale(NaN, 100) === 1, 's NaN → k=1 (fallback hành vi cũ)');
check(handAvatarSpreadScale(300, 100) === 2.5, 'k kẹp trần 2,5');
check(handAvatarSpreadScale(20, 100) === 0.4, 'k kẹp sàn 0,4');
check(handAvatarScaleMForSpread(1) === 0.9, 'k=1 → tỉ lệ vẽ 0,9 (đồng nhất công thức cũ)');

console.log('--- (c) màu tay ---');
check(HAND_JOINT_COLOR_HEX === 0x38bdf8, 'khớp xanh da trời 0x38bdf8');
check(HAND_SEGMENT_PURPLE_HEX === 0xa855f7, 'đoạn tím 0xa855f7');
check(HAND_SEGMENT_BROWN_PURPLE_HEX === 0x8d5a6b, 'đoạn nâu tím 0x8d5a6b');
const segColors = new Set(Array.from({ length: 21 }, (_, i) => handAvatarSegmentColorHex(i)));
check(segColors.size === 2 && segColors.has(HAND_SEGMENT_PURPLE_HEX) &&
  segColors.has(HAND_SEGMENT_BROWN_PURPLE_HEX), '21 đoạn chỉ dùng tím + nâu tím, đủ cả hai');
check(handAvatarColorHex(false, false) === 0x38bdf8, 'vòng chưa chụm: xanh da trời');
check(handAvatarColorHex(false, true) === 0xfcd34d, 'vòng chụm-trượt: cam nhạt');
check(handAvatarColorHex(true, true) === 0xf59e0b, 'vòng đang cầm: cam đặc');
// 11/12/2026 (user 22:49): khớp vàng khi bắt dính vật, buông/chụm-trượt xanh.
check(HAND_JOINT_HOLDING_COLOR_HEX === 0xfacc15, 'khớp đang cầm: vàng 0xfacc15');
check(handJointColorHex(true) === 0xfacc15, 'khớp bắt dính vật → vàng');
check(handJointColorHex(false) === 0x38bdf8, 'khớp buông/chụm chưa cầm → xanh da trời');

console.log('--- nối dây tĩnh ---');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const vp = fs.readFileSync(path.join(root, 'src/three-runtime/LabViewport3D.tsx'), 'utf8');
const panel = fs.readFileSync(
  path.join(root, 'src/components/hand-tracking/HandCameraPanel.tsx'), 'utf8');
check(vp.includes('handAvatarScaleMForSpread(spreadScale)'), 'viewport pose chia độ xòe theo spreadScale');
check(vp.includes('jointMaterial.color.setHex(handJointColorHex(hc.grabbing))')
  && vp.includes('jointMaterial.color.setHex(handJointColorHex(hc.grabbing2))'),
  'viewport đổi màu khớp theo trạng thái cầm cả hai tay');
check(vp.includes('jointMaterial') && vp.includes('segmentMaterials'),
  'viewport có material khớp + đoạn riêng');
check(panel.includes('spreadScale: resA?.spreadScale ?? 1') &&
  panel.includes('spreadScale2: resB?.spreadScale ?? 1'),
  'panel dispatch spreadScale cả 2 tay');

console.log(`\nLàn 4 bàn tay ảo 11/12/2026: ${passed} PASS / ${failed} FAIL`);
process.exit(failed ? 1 : 0);
