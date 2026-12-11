/**
 * Vòng 55 — Tay robot khớp rõ (hình dạng tay ảo) — Phiên 16 §2.2; thiết kế
 * THIET_KE_V55_TAY_ROBOT.md §3–§5. Visual-only: cầu khớp to + vòng
 * phát sáng dùng màu trạng thái + đốt ngón có khe hở;
 * 12/12/2026 (lệnh user 23:03 11/12): tay còn 60% (khớp 9→5,4 mm, đốt
 * r 6→3,6 mm lathe đầu bo 20 mặt thay cylinder 12 mặt, vòng 12→7,2 mm,
 * khe 2→1,2 mm) — khóa số/geometry re-baseline, logic check giữ.
 * overlay 2D bản nhẹ (chấm to + vòng viền + đoạn có khe hở); mini giữ nguyên.
 * Không đổi mapping tay→vật, logic chụm/cầm, guard/solver, cursor V53.
 *
 * §1 hằng số hình học + hàm handAvatarSegmentLen (thuần, từ handMath).
 * §2 fixture tay mở + tay nhỏ ×0,8 — độ dài đoạn/thanh/khe hở.
 * §3 màu đồng bộ 3 trạng thái + M2 spot-check 10 + đọc trạng thái khi tắt màu.
 * §4 tĩnh — 3D (geometry/material/vòng) + 2D (chấm/vòng/khe hở/thứ tự vẽ)
 *   + không đụng (địa chỉ chuẩn App, handCursor, map/pose).
 * §5 chunk 2 mức (cứng < 1.048.576 B; cảnh báo ≤ 1.030.000 B) + GOAL/roadmap
 *   + khóa chunk V44–V46 + dọn số cũ đợt đổi số lần 2.
 *
 * Chạy: npx tsx scripts/verify-vong55-tay-robot.ts
 * (chạy sau build — §5 đọc chunk thật trong dist/.)
 */
import * as fs from 'node:fs';
import {
  HAND_AVATAR_SCALE_M,
  HAND_JOINT_GAP_M,
  HAND_JOINT_RADIUS_M,
  HAND_JOINT_RING_RADIUS_M,
  HAND_JOINT_RING_TUBE_M,
  HAND_LANDMARK_CONNECTIONS,
  HAND_SEG_MIN_LEN_M,
  HAND_SEG_RADIUS_M,
  classifyFingerPose,
  handAvatarColorHex,
  handAvatarSegmentLen,
  isGrabPinch,
} from '../src/hand-tracking/handMath';
import type { Landmark } from '../src/hand-tracking/handMath';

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
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}
function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}
const dist2 = (a: Landmark, b: Landmark): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Fixture tay mở (bàn tay xòe, lòng bàn tay hướng camera, ngón hướng lên;
 * tỉ lệ giải phẫu: lòng bàn tay |0−9| = 0,13; đốt ngón ~0,03–0,05).
 * classifyFingerPose → 'open'; isGrabPinch → false.
 */
const OPEN: Landmark[] = [
  { x: 0.5, y: 0.62, z: 0 }, // 0 cổ tay
  { x: 0.44, y: 0.58, z: 0 }, // 1 ngón cái CMC
  { x: 0.4, y: 0.54, z: 0 }, // 2 ngón cái MCP
  { x: 0.37, y: 0.5, z: 0 }, // 3 ngón cái IP
  { x: 0.35, y: 0.46, z: 0 }, // 4 đầu ngón cái
  { x: 0.44, y: 0.5, z: 0 }, // 5 trỏ MCP
  { x: 0.43, y: 0.45, z: 0 }, // 6 trỏ PIP
  { x: 0.42, y: 0.4, z: 0 }, // 7 trỏ DIP
  { x: 0.42, y: 0.36, z: 0 }, // 8 đầu ngón trỏ
  { x: 0.5, y: 0.49, z: 0 }, // 9 giữa MCP
  { x: 0.5, y: 0.44, z: 0 }, // 10 giữa PIP
  { x: 0.5, y: 0.39, z: 0 }, // 11 giữa DIP
  { x: 0.5, y: 0.35, z: 0 }, // 12 đầu ngón giữa
  { x: 0.56, y: 0.5, z: 0 }, // 13 áp út MCP
  { x: 0.57, y: 0.45, z: 0 }, // 14 áp út PIP
  { x: 0.58, y: 0.4, z: 0 }, // 15 áp út DIP
  { x: 0.58, y: 0.36, z: 0 }, // 16 đầu ngón áp út
  { x: 0.61, y: 0.52, z: 0 }, // 17 út MCP
  { x: 0.63, y: 0.48, z: 0 }, // 18 út PIP
  { x: 0.64, y: 0.44, z: 0 }, // 19 út DIP
  { x: 0.65, y: 0.41, z: 0 }, // 20 đầu ngón út
];
/** Fixture tay chụm (ngón cái + trỏ chụm, giữa/áp út/út vẫn xòe). */
const PINCH: Landmark[] = OPEN.map((lm, i) => {
  const over: Record<number, { x: number; y: number }> = {
    1: { x: 0.45, y: 0.57 },
    2: { x: 0.44, y: 0.51 },
    3: { x: 0.44, y: 0.46 },
    4: { x: 0.44, y: 0.415 },
    8: { x: 0.44, y: 0.395 },
  };
  const o = over[i];
  return o ? { x: o.x, y: o.y, z: 0 } : { ...lm };
});
/** Jitter xác định cho spot-check M2 (±3‰, không đổi phân loại tư thế). */
const jitter = (lms: Landmark[], k: number): Landmark[] =>
  lms.map((lm) => ({
    x: lm.x + ((k % 3) - 1) * 0.003,
    y: lm.y + (((k + 1) % 3) - 1) * 0.003,
    z: 0,
  }));
/** Độ dài 21 đoạn avatar (m) từ fixture — tay ảo = delta landmark × HAND_AVATAR_SCALE_M (0,54 từ 12/12/2026). */
const avatarSegLensM = (lms: Landmark[], handScale: number): number[] =>
  HAND_LANDMARK_CONNECTIONS.map(
    ([a, b]) => dist2(lms[a], lms[b]) * HAND_AVATAR_SCALE_M * handScale,
  );

console.log('--- §1: Hằng số hình học tay robot ---');
{
  // 12/12/2026 re-baseline ×0,6 (tay 60%): khớp 5,4 / đốt 3,6 / vòng
  // 7,2 / ống 0,9 / khe 1,2 / thanh tối thiểu 2,4 mm.
  check(HAND_JOINT_RADIUS_M === 0.0054, 'Bán kính cầu khớp = 5,4 mm', `${HAND_JOINT_RADIUS_M * 1000} mm`);
  check(HAND_JOINT_RADIUS_M <= 0.0072, 'Bán kính khớp trong trần thiết kế ≤ 7,2 mm (12 mm × 0,6)', `${HAND_JOINT_RADIUS_M * 1000} mm`);
  check(HAND_JOINT_RADIUS_M > HAND_SEG_RADIUS_M, 'Khớp (5,4 mm) to rõ hơn đốt ngón (3,6 mm) — tỉ lệ 1,5×', `5,4/3,6 = ${HAND_JOINT_RADIUS_M / HAND_SEG_RADIUS_M}`);
  check(HAND_JOINT_RING_RADIUS_M === 0.0072, 'Bán kính vòng phát sáng = 7,2 mm (ngoài mặt cầu khớp 1,8 mm)');
  check(HAND_JOINT_RING_RADIUS_M > HAND_JOINT_RADIUS_M, 'Vòng ở ngoài mặt cầu khớp (không chìm trong cầu)');
  check(HAND_JOINT_RING_TUBE_M === 0.0009, 'Ống vòng = 0,9 mm');
  check(HAND_JOINT_GAP_M === 0.0012, 'Khe hở = 1,2 mm (tính từ mặt cầu khớp)');
  check(HAND_SEG_MIN_LEN_M === 0.0024, 'Thanh tối thiểu = 2,4 mm');
  check(
    approx(handAvatarSegmentLen(0.03), 0.03 - 2 * (0.0054 + 0.0012)),
    'handAvatarSegmentLen(30 mm) = 30 − 2×(5,4+1,2) = 16,8 mm',
    `${handAvatarSegmentLen(0.03) * 1000} mm`,
  );
  check(
    handAvatarSegmentLen(0.012) === HAND_SEG_MIN_LEN_M,
    'handAvatarSegmentLen(12 mm) kẹp ở tối thiểu 2,4 mm (không biến mất)',
    `${handAvatarSegmentLen(0.012) * 1000} mm`,
  );
  check(
    handAvatarSegmentLen(0.1) > handAvatarSegmentLen(0.05),
    'Thanh dài ra khi khớp xa nhau (đơn điệu, giữ tâm)',
  );
}

console.log('--- §2: Fixture tay mở + tay nhỏ ×0,8 — đoạn/thanh/khe hở ---');
{
  const lens = avatarSegLensM(OPEN, 1);
  const bars = lens.map((l) => handAvatarSegmentLen(l));
  const gaps = lens.map((l, i) => (l - bars[i]) / 2 - HAND_JOINT_RADIUS_M);
  const minLen = Math.min(...lens);
  const minBar = Math.min(...bars);
  const minGap = Math.min(...gaps);
  check(lens.length === 21, 'Fixture có đủ 21 đoạn nối', `${lens.length} đoạn`);
  check(minLen > 2 * HAND_JOINT_RADIUS_M, 'Đoạn ngắn nhất dài hơn đường kính khớp (khớp không nuốt đoạn)', `${(minLen * 1000).toFixed(1)} mm > ${(2 * HAND_JOINT_RADIUS_M * 1000).toFixed(0)} mm`);
  check(minBar >= HAND_SEG_MIN_LEN_M, 'Thanh ngắn nhất ≥ 2,4 mm (không biến mất)', `${(minBar * 1000).toFixed(1)} mm`);
  check(
    approx(minGap, HAND_JOINT_GAP_M, 0.0001),
    'Khe hở nhỏ nhất = 1,2 mm (đúng thiết kế, nhìn thấy được)',
    `${(minGap * 1000).toFixed(2)} mm`,
  );
  check(
    gaps.every((g) => approx(g, HAND_JOINT_GAP_M, 0.0001)),
    'Mọi khe hở đều = 1,2 mm ở tay cỡ chuẩn (không đoạn nào bị kẹp)',
    `min ${(minGap * 1000).toFixed(2)} mm`,
  );
  // Tay nhỏ ×0,8 (học sinh lớp 6): đoạn ngắn nhất 13,68 mm (12/12/2026
  // tay 60%) — thanh kẹp 2,4 mm, khe hở còn > 0 (0,24 mm ở đốt xa út).
  const lensS = avatarSegLensM(OPEN, 0.8);
  const barsS = lensS.map((l) => handAvatarSegmentLen(l));
  const gapsS = lensS.map((l, i) => (l - barsS[i]) / 2 - HAND_JOINT_RADIUS_M);
  const minLenS = Math.min(...lensS);
  const minGapS = Math.min(...gapsS);
  check(minLenS > 2 * HAND_JOINT_RADIUS_M, 'Tay nhỏ ×0,8: đoạn ngắn nhất vẫn dài hơn đường kính khớp', `${(minLenS * 1000).toFixed(1)} mm > 10,8 mm`);
  check(
    Math.min(...barsS) >= HAND_SEG_MIN_LEN_M,
    'Tay nhỏ ×0,8: thanh ngắn nhất vẫn ≥ 2,4 mm',
    `${(Math.min(...barsS) * 1000).toFixed(1)} mm`,
  );
  check(minGapS > 0, 'Tay nhỏ ×0,8: mọi khe hở vẫn > 0 (không đoạn nào chìm vào cầu khớp)', `${(minGapS * 1000).toFixed(2)} mm`);
  check(
    classifyFingerPose(OPEN) === 'open' && isGrabPinch(OPEN) === false,
    'Fixture tay mở phân loại đúng (open, không chụm)',
    classifyFingerPose(OPEN),
  );
  check(
    classifyFingerPose(PINCH) === 'pinch' && isGrabPinch(PINCH) === true,
    'Fixture tay chụm phân loại đúng (pinch, chụm cầm P1)',
    classifyFingerPose(PINCH),
  );
}

console.log('--- §3: Màu đồng bộ 3 trạng thái + M2 spot-check + đọc trạng thái khi tắt màu ---');
{
  check(handAvatarColorHex(false, false) === 0x38bdf8, 'Chưa cầm: xanh dương 0x38bdf8');
  check(handAvatarColorHex(false, true) === 0xfcd34d, 'Chụm-trượt: cam nhạt 0xfcd34d');
  check(handAvatarColorHex(true, true) === 0xf59e0b, 'Đang cầm: cam đặc 0xf59e0b');
  check(handAvatarColorHex(true, false) === 0xf59e0b, 'Cầm (không chụm): cam đặc — cầm át chụm');
  // M2 spot-check ≥ 8/10 (Phiên 15 §6: cam ngay khi chụm; đo lại sau vòng
  // đổi kênh hình dạng): 4 tay mở + 3 tay chụm + 3 tay cầm (fixture jitter).
  // Mỗi thử: tư thế qua classify/isGrabPinch → màu qua handAvatarColorHex.
  const trials: Array<{ lms: Landmark[]; grabbing: boolean; want: number; name: string }> = [
    ...[0, 1, 2, 3].map((k) => ({ lms: jitter(OPEN, k), grabbing: false, want: 0x38bdf8, name: `mở #${k}` })),
    ...[0, 1, 2].map((k) => ({ lms: jitter(PINCH, k), grabbing: false, want: 0xfcd34d, name: `chụm #${k}` })),
    ...[0, 1, 2].map((k) => ({ lms: jitter(PINCH, k), grabbing: true, want: 0xf59e0b, name: `cầm #${k}` })),
  ];
  let ok = 0;
  for (const t of trials) {
    const pinching = isGrabPinch(t.lms);
    const got = handAvatarColorHex(t.grabbing, pinching);
    const poseOk = t.want === 0x38bdf8 ? classifyFingerPose(t.lms) === 'open' : pinching === true;
    if (got === t.want && poseOk) ok++;
    else console.log(`  (thử ${t.name}: màu ${got.toString(16)} ≠ ${t.want.toString(16)} hoặc tư thế sai)`);
  }
  check(ok >= 8, `M2 spot-check ≥ 8/10 (màu đúng theo trạng thái qua pose thật)`, `${ok}/10`);
  // Đọc trạng thái khi tắt màu (UD-16-G-1): chụm đọc được bằng HÌNH DẠNG —
  // khe đầu ngón tay (cái–trỏ) thu hẹp rõ khi chụm, không cần màu.
  const gapOpenMm = dist2(OPEN[4], OPEN[8]) * HAND_AVATAR_SCALE_M * 1000;
  const gapPinchMm = dist2(PINCH[4], PINCH[8]) * HAND_AVATAR_SCALE_M * 1000;
  check(
    gapOpenMm - gapPinchMm >= 25,
    'Tắt màu vẫn đọc được chụm: khe đầu ngón mở→chụm thu hẹp ≥ 25 mm',
    `${gapOpenMm.toFixed(0)} → ${gapPinchMm.toFixed(0)} mm (chênh ${(gapOpenMm - gapPinchMm).toFixed(0)} mm)`,
  );
  check(
    gapPinchMm < 0.3 * dist2(OPEN[0], OPEN[9]) * HAND_AVATAR_SCALE_M * 1000,
    'Tay chụm: khe đầu ngón < 0,30 × cỡ tay (đúng cửa pose P1)',
    `${gapPinchMm.toFixed(0)} mm`,
  );
}

console.log('--- §4: Tĩnh — tay 3D + overlay 2D + không đụng ---');
{
  const viewport = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
  const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf8');
  const math = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf8');
  const cursor = fs.readFileSync('src/hand-tracking/handCursor.ts', 'utf8');
  // 3D: geometry/material dùng chung (3 geometry, 1 material/tay).
  check(viewport.includes('segGeo: THREE.LatheGeometry'), 'createHandAvatarParts nhận đốt = LatheGeometry (12/12/2026 đầu bo tròn)');
  check(viewport.includes('ringGeo: THREE.TorusGeometry'), 'createHandAvatarParts nhận vòng = TorusGeometry');
  check(viewport.includes('new THREE.LatheGeometry(') && viewport.includes('HAND_SEG_RADIUS_M * r'),
    'Đốt ngón = lathe đầu bo r=3,6 mm (HAND_SEG_RADIUS_M), dài 1 đơn vị, 20 mặt');
  check(!viewport.includes('CylinderGeometry(0.006, 0.006, 1, 12)'),
    'Không còn cylinder đốt đầu phẳng r=6 mm 12 mặt');
  check(viewport.includes('new THREE.TorusGeometry('), 'Vòng phát sáng = torus dùng chung');
  check(viewport.includes('HAND_JOINT_RADIUS_M / HAND_AVATAR_SCALE_M'), 'Cầu khớp: geometry chia cho HAND_AVATAR_SCALE_M (cỡ khớp tỉ lệ với cỡ tay)');
  check(viewport.includes('joint.scale.setScalar(HAND_AVATAR_SCALE_M)'), 'Khớp scale theo HAND_AVATAR_SCALE_M');
  check(viewport.includes('joint.add(ring)'), 'Vòng là con của khớp (theo khớp tự động)');
  check(viewport.includes('rings: handParts.rings'), 'handAvatarRef gồm rings');
  check(viewport.includes('createHandAvatarParts(handAvatarMat, handJointGeo, handSegGeo, handRingGeo)'), 'Tay 1 dùng chung 3 geometry');
  check(viewport.includes('createHandAvatarParts(handAvatar2Mat, handJointGeo, handSegGeo, handRingGeo)'), 'Tay 2 dùng chung 3 geometry (không tạo riêng)');
  check(!viewport.includes('CapsuleGeometry'), 'Không còn CapsuleGeometry trong viewport (đốt là lathe đầu bo)');
  check(viewport.includes('handAvatarSegmentLen(len)'), 'poseHandAvatarSegment dùng handAvatarSegmentLen (khe hở giữ tâm)');
  check(
    viewport.includes('handAvatar.material.color.setHex(handAvatarColorHex(hc.grabbing, hc.pinching))'),
    'Màu tay đổi qua 1 material chung (khớp + đoạn + vòng đồng bộ, không màu cố định)',
  );
  // 2D: bản nhẹ — chấm to + vòng viền + đoạn có khe hở; con trỏ vẽ sau.
  check(panel.includes('SEG_GAP_PX = 3'), 'Overlay 2D: khe hở đoạn = 3 px');
  check(panel.includes('ctx.arc(cx, cy, 6, 0, Math.PI * 2)'), 'Overlay 2D: chấm khớp r=6 (trước r=4)');
  check(!panel.includes('ctx.arc(lm.x * canvas.width, lm.y * canvas.height, 4, 0'), 'Overlay 2D: không còn chấm khớp r=4');
  check(panel.includes('ctx.arc(cx, cy, 8, 0, Math.PI * 2)'), 'Overlay 2D: vòng viền khớp r=8');
  check(panel.includes('ctx.arc(lm9.x * canvas.width, lm9.y * canvas.height, 9, 0, Math.PI * 2)'), 'Overlay 2D: chấm con trỏ lm9 vẫn r=9');
  check(
    panel.indexOf('ctx.arc(cx, cy, 8, 0') < panel.indexOf('ctx.arc(lm9.x * canvas.width, lm9.y * canvas.height, 9, 0'),
    'M7: vòng khớp vẽ TRƯỚC chấm con trỏ lm9 (con trỏ không bị vòng nuốt)',
    'thứ tự vẽ: vòng khớp → con trỏ',
  );
  check(
    panel.includes('minimizedRef.current && drawCountRef.current % 2 !== 0'),
    'Mini 144×108 (11/12/2026): vẫn vẽ thưa mỗi 2 khung (không thêm chi tiết robot vào mini)',
  );
  // Không đụng: map/pose/cursor/guard + địa chỉ chuẩn.
  check(math.includes('export function depthFromHandSize'), 'handMath: map chiều sâu còn nguyên (không đụng)');
  check(math.includes('export function benchPointFromHand'), 'handMath: benchPointFromHand còn nguyên');
  check(math.includes('export function classifyFingerPose'), 'handMath: classifyFingerPose còn nguyên');
  check(math.includes('export function isGrabPinch'), 'handMath: isGrabPinch còn nguyên');
  check(cursor.includes('HAND_CURSOR_DWELL_MS'), 'handCursor V53 còn nguyên (không đụng cursor)');
  const app = fs.readFileSync('src/App.tsx', 'utf8').split('\n');
  check(app[2831]?.includes("case 'commit-slot':"), 'địa chỉ chuẩn App.tsx case commit-slot :2832 không dời');
  check(app[1811]?.includes("if (inst.instanceState.attachmentSlot === 'shelf')"), 'địa chỉ chuẩn reconcile kệ :1812 không dời');
  const doc = fs.readFileSync('docs/implementation/INTL_VONG55_TAY_ROBOT.md', 'utf8');
  check(
    ['## §1', '## §2', '## §3', '## §4', '## §5', '## §6', '## §7'].every((h) => doc.includes(h)),
    'doc V55 đủ §1–§7',
  );
  check(count(doc, '(V40)') === 0, 'doc V55 không chứa chuỗi cấm');
}

console.log('--- §5: Chunk 2 mức + GOAL/roadmap + khóa chunk + dọn số cũ ---');
{
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
  const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B (trần cứng)`, `${chunkBytes} B`);
  check(chunkBytes <= 1030000, `Chunk chính ${chunkStr} B ≤ 1.030.000 B (ngưỡng cảnh báo)`, `${chunkBytes} B`);
  const goal = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(goal.includes(`${chunkStr} B`), `GOAL.md ghi chunk ${chunkStr} B`);
  check(roadmap.includes(`${chunkStr} B`), `Roadmap ghi chunk ${chunkStr} B`);
  check(goal.includes('+ V55'), 'GOAL.md dòng 13 có V55 trong danh sách vòng');
  check(roadmap.includes('+ V55'), 'Roadmap dòng 3 có V55 trong danh sách vòng');
  const lockFiles = ['scripts/verify-vong44-phm.ts', 'scripts/verify-vong45-rotate-toast.ts', 'scripts/verify-vong46-tay-t1.ts'];
  const fresh = lockFiles.filter((f) => fs.readFileSync(f, 'utf8').includes(chunkStr));
  check(fresh.length === 3, `Cả 3 script khóa chunk mới '${chunkStr} B' (V44/V45/V46)`, `${fresh.length}/3`);
  // Tách V50/V51/V52/V53 2026-12-06: file gốc V50/V51/V52 đã retire sang scripts/archive/ — đoạn 50a/51a/52a giữ nguyên §5 khóa chunk mới.
  const freshInOld = ['scripts/verify-vong49a-harness-va-khoa.ts', 'scripts/verify-vong50a-harness-va-khoa.ts', 'scripts/verify-vong51a-harness-va-khoa.ts', 'scripts/verify-vong52a-harness-va-khoa.ts'].filter((f) =>
    fs.readFileSync(f, 'utf8').includes(chunkStr),
  );
  check(freshInOld.length === 4, `V49/V50/V51/V52 khóa chunk mới '${chunkStr} B'`, `${freshInOld.length}/4`);
  // Dọn số cũ đợt đổi số lần 2 (Phiên 16 §1.2): hàng đợi cũ dời +4.
  const doc51 = fs.readFileSync('docs/implementation/INTL_VONG51_XOAY_KHUNG_NHIN.md', 'utf8');
  const doc52 = fs.readFileSync('docs/implementation/INTL_VONG52_TRUC_QUAN_VAT_LY.md', 'utf8');
  const doc53 = fs.readFileSync('docs/implementation/INTL_VONG53_CON_TRO_TAY_DOM.md', 'utf8');
  const doc54 = fs.readFileSync('docs/implementation/INTL_VONG54_UX_DAY_NOI.md', 'utf8');
  check(doc51.includes('V62–V64 WF-11'), 'doc V51: hàng đợi WF-11 nay V62–V64');
  check(doc52.includes('V62–V64 WF-11'), 'doc V52: hàng đợi WF-11 nay V62–V64');
  check(doc53.includes('V62–V64 WF-11'), 'doc V53: hàng đợi WF-11 nay V62–V64');
  check(doc54.includes('V62–V64 WF-11'), 'doc V54: hàng đợi WF-11 nay V62–V64');
  const doc49 = fs.readFileSync('docs/implementation/INTL_VONG49_MAP_CHIEU_SAU.md', 'utf8');
  const doc50 = fs.readFileSync('docs/implementation/INTL_VONG50_ZOOM.md', 'utf8');
  check(doc49.includes('doc V78'), 'doc V49: vòng doc nay V78');
  check(doc50.includes('V78 vòng doc'), 'doc V50: vòng doc nay V78');
  const wf11val = fs.readFileSync('docs/implementation/WF11_VALIDATION_V62.md', 'utf8');
  check(wf11val.includes('V62–V64'), 'Thẩm định WF-11 (đổi tên V62): WF-11 nay V62–V64');
  check(!wf11val.includes('V55–V57'), 'Thẩm định WF-11: không còn "V55–V57" (số cũ)');
  check(!fs.existsSync('docs/implementation/WF11_VALIDATION_V55.md'), 'File thẩm định WF-11 cũ WF11_VALIDATION_V55.md đã dời tên');
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
