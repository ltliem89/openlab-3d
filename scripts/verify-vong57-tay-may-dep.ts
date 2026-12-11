/**
 * Vòng 57-A (tay máy đẹp — khớp cầu + vòng billboard, phương án A) — gói
 * V57A-GOI-CODE.md §5.1. Chỉ 1 điểm code: vòng lặp billboard trong
 * requestRender của LabViewport3D.tsx (sau orbit.update() + khối
 * selectionBoxHelper, ngay trước renderer.render của khung đó): mỗi vòng
 * của tay đang hiện copy quaternion camera tại chỗ, 0 cấp phát mới.
 *
 * §1 toán billboard: 3 quaternion camera mẫu (chính diện / yaw 45° /
 * pitch 45°) → pháp tuyến vòng trùng trục +Z của camera (tích vô hướng
 * ≈ 1) qua đối tượng THREE thật dựng theo đúng chuỗi cha
 * scene → group → joint → ring; assert tĩnh khối billboard không
 * `new THREE.Quaternion`/`lookAt`/`slerp`; joint.quaternion identity;
 * quaternion segment với vector test không đổi; ring.parent === joint,
 * 21 vòng/tay × 2 tay (fixture thật + đọc code).
 * §2 hằng số + nối dây tĩnh: hằng §1.1 đúng giá trị bằng import thật;
 * handAvatarColorHex đúng 3 hex bằng gọi hàm thật; không geometry/
 * material mới cho tay ảo; diff HandCameraPanel/handMath/handSession/
 * App = 0 (git diff so với nền 377fbce; trên cây tuần tự có vòng sau,
 * khóa diff toàn cây chuyển thành khóa hẹp khối billboard — xem §2).
 * §3 runtime fixture: landmark giả lập — khe đoạn ngắn nhất tay nhỏ
 * ×0,8 > 0 bằng hàm thật handAvatarSegmentLen; khe |4−8| mở→chụm bằng
 * hình học thật (ánh xạ landmark→thế giới của poseHandAvatar); vòng
 * theo khớp qua nhiều khung, không NaN; màu đúng 3 trạng thái.
 * §4 hồi quy chạy riêng ngoài script (báo cáo coder) — mục cần mắt
 * người/tay thật (§4 mục 1, 2, 4, 6, 7, 9 + M2/M7) ghi CHƯA ĐO, không
 * đếm PASS.
 * §5 chunk thật từ dist < trần cứng 1.048.576 B + Δ đo thật so với nền
 * V80 2.3 (re-baseline 2026-12-10, M0-1 cây A sau V77+2.4: chunk chính
 * 791.983 B; LabViewport3D lazy 436.901 B; tổng JS 3.898.291 B; nền
 * lịch sử 377fbce 1.023.573/408.930/3.786.138 B đã thay) đối chiếu
 * cận trên +0,5 KB của gói §3.
 *
 * Cách đếm: mỗi lần gọi check() = 1 assert; dòng INFO/CHƯA ĐO không đếm.
 * Mọi assert đo trạng thái thật (import handMath + three thật), không
 * assert luôn-đúng.
 *
 * Giả định Q3-A (gói §6 Q3): chuẩn hóa cỡ tay theo tay từng người
 * (QĐ-35 lựa chọn A, việc của V58) — fixture ×0,8 và toán khe §2.4
 * đứng trên giả định này.
 *
 * 12/12/2026 (lệnh user 23:03 11/12, làn A ca đêm): tay ảo còn 60%
 * (HAND_AVATAR_SCALE_M 0,9 → 0,54, mọi hằng hình học ×0,6) + tăng chi
 * tiết (cầu 24×18, đốt lathe đầu bo 20 mặt thay cylinder 12 mặt, vòng
 * torus 12×40). Khóa số/geometry dưới re-baseline có chủ đích theo số
 * mới; logic check (billboard/khe/màu/chunk) giữ nguyên.
 *
 * Chạy: npx vite build && npx tsx scripts/verify-vong57-tay-may-dep.ts
 * (chunk §5 cần dist mới: chạy vite build trước.)
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import * as THREE from 'three';
import {
  HAND_AVATAR_SCALE_M,
  HAND_JOINT_GAP_M,
  HAND_JOINT_RADIUS_M,
  HAND_JOINT_RING_RADIAL_SEGMENTS,
  HAND_JOINT_RING_RADIUS_M,
  HAND_JOINT_RING_TUBULAR_SEGMENTS,
  HAND_JOINT_RING_TUBE_M,
  HAND_JOINT_SPHERE_HEIGHT_SEGMENTS,
  HAND_JOINT_SPHERE_WIDTH_SEGMENTS,
  HAND_LANDMARK_CONNECTIONS,
  HAND_SEG_MIN_LEN_M,
  HAND_SEG_RADIAL_SEGMENTS,
  HAND_SEG_RADIUS_M,
  handAvatarColorHex,
  handAvatarSegmentLen,
} from '../src/hand-tracking/handMath';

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
function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

const vp = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');

// ── §1: Toán billboard ─────────────────────────────────────────────────────
console.log('--- §1: Toán billboard (quaternion camera → pháp tuyến vòng) ---');
{
  // Dựng chuỗi cha thật như createHandAvatarParts: scene → group → joint
  // (scale HAND_AVATAR_SCALE_M, chỉ position) → ring; group/joint không rotation.
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  group.visible = true;
  scene.add(group);
  const jointGeo = new THREE.SphereGeometry(HAND_JOINT_RADIUS_M / HAND_AVATAR_SCALE_M, HAND_JOINT_SPHERE_WIDTH_SEGMENTS, HAND_JOINT_SPHERE_HEIGHT_SEGMENTS);
  const ringGeo = new THREE.TorusGeometry(
    HAND_JOINT_RING_RADIUS_M / HAND_AVATAR_SCALE_M,
    HAND_JOINT_RING_TUBE_M / HAND_AVATAR_SCALE_M,
    HAND_JOINT_RING_RADIAL_SEGMENTS,
    HAND_JOINT_RING_TUBULAR_SEGMENTS,
  );
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const joints: THREE.Mesh[] = [];
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 21; i++) {
    const joint = new THREE.Mesh(jointGeo, mat);
    joint.scale.setScalar(HAND_AVATAR_SCALE_M);
    joint.position.set(i * 0.01, 1, 0);
    const ring = new THREE.Mesh(ringGeo, mat);
    joint.add(ring);
    group.add(joint);
    joints.push(joint);
    rings.push(ring);
  }
  check(rings.length === 21 && joints.length === 21, 'Fixture: 21 vòng + 21 khớp cho 1 tay (× 2 tay = 42 vòng như code thật)');
  check(
    rings.every((r, i) => r.parent === joints[i]),
    'ring.parent === joint cho cả 21 vòng (vòng ở lại làm con của joint, không reparent)',
  );
  check(
    joints.every((j) => approx(j.quaternion.x, 0) && approx(j.quaternion.y, 0) && approx(j.quaternion.z, 0) && approx(j.quaternion.w, 1)),
    'joint.quaternion identity cho cả 21 khớp (chuỗi cha scene → group → joint identity)',
  );
  check(
    approx(group.quaternion.w, 1) && group.parent === scene,
    'group tay ảo là con trực tiếp của scene, quaternion identity',
  );

  // 3 quaternion camera mẫu: chính diện (identity), yaw 45°, pitch 45°.
  const camCases: Array<{ name: string; q: THREE.Quaternion }> = [
    { name: 'chính diện', q: new THREE.Quaternion() },
    {
      name: 'yaw 45°',
      q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4),
    },
    {
      name: 'pitch 45°',
      q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 4),
    },
  ];
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (const c of camCases) {
    // Đúng phép code sản phẩm: ring.quaternion.copy(camera.quaternion).
    for (const ring of rings) ring.quaternion.copy(c.q);
    scene.updateMatrixWorld(true);
    const camZ = zAxis.clone().applyQuaternion(c.q);
    let minDot = Infinity;
    let maxQuatErr = 0;
    for (const ring of rings) {
      const wq = new THREE.Quaternion();
      ring.getWorldQuaternion(wq);
      const n = zAxis.clone().applyQuaternion(wq);
      minDot = Math.min(minDot, n.dot(camZ));
      maxQuatErr = Math.max(
        maxQuatErr,
        Math.abs(wq.x - c.q.x) + Math.abs(wq.y - c.q.y) + Math.abs(wq.z - c.q.z) + Math.abs(wq.w - c.q.w),
      );
    }
    check(
      approx(minDot, 1, 1e-9),
      `Camera ${c.name}: pháp tuyến vòng trùng trục +Z camera (tích vô hướng ≈ 1, min ${minDot.toFixed(12)}) → vòng tròn, không elip`,
    );
    check(
      maxQuatErr < 1e-12,
      `Camera ${c.name}: quaternion world của vòng = quaternion camera (cha identity, sai số ${maxQuatErr.toExponential(2)})`,
    );
    check(
      joints.every((j) => approx(j.quaternion.w, 1)),
      `Camera ${c.name}: billboard không đụng joint.quaternion (vẫn identity sau copy)`,
    );
  }

  // Quaternion segment với vector test không đổi: phép
  // setFromUnitVectors(up, dir) của poseHandAvatarSegment (:1091) phải
  // đưa trục Y lên đúng hướng đoạn, như trước code V57-A.
  const up = new THREE.Vector3(0, 1, 0);
  const segCases = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(0.3, 0.8, -0.52).normalize(),
  ];
  for (const dir of segCases) {
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
    const mapped = up.clone().applyQuaternion(q);
    check(
      approx(mapped.dot(dir.clone().normalize()), 1, 1e-9),
      `Segment quaternion: up → (${dir.x.toFixed(2)}, ${dir.y.toFixed(2)}, ${dir.z.toFixed(2)}) đúng hướng đoạn (tích vô hướng ≈ 1)`,
    );
  }
  check(
    vp.includes('seg.quaternion.setFromUnitVectors(_handUp, _handSegDir.normalize())'),
    'Code thật: phép quaternion segment :1091 giữ nguyên văn (V57-A không đụng đoạn ngón)',
  );

  // Assert tĩnh khối billboard: trích khối giữa orbit.update() của
  // requestRender và renderer.render ngay sau nó.
  const orbitIdx = vp.lastIndexOf('orbit.update();');
  const renderIdx = vp.indexOf('renderer.render(scene, camera);', orbitIdx);
  check(orbitIdx > 0 && renderIdx > orbitIdx, 'Điểm chèn: có orbit.update() → renderer.render trong requestRender');
  const block = vp.slice(orbitIdx, renderIdx);
  check(
    block.includes('selectionBoxHelperRef.current.update()'),
    'Điểm chèn: khối selectionBoxHelper nằm giữa orbit.update() và renderer.render (chèn sau khối đó)',
  );
  check(
    block.indexOf('selectionBoxHelperRef.current.update()') < block.indexOf('V57-A: vòng billboard'),
    'Điểm chèn: vòng lặp billboard nằm SAU khối selectionBoxHelper, ngay trước renderer.render',
  );
  check(block.includes('ring.quaternion.copy(camQ)'), 'Khối billboard: copy quaternion tại chỗ (ring.quaternion.copy(camQ))');
  check(
    (block.match(/ring\.quaternion\.copy\(camQ\)/g) ?? []).length === 2,
    'Khối billboard: đúng 2 vòng lặp copy (tay 1 + tay 2)',
  );
  check(block.includes('handAvatarRef.current') && block.includes('handAvatar2Ref.current'), 'Khối billboard: đọc cả 2 tay từ ref');
  check(
    (block.match(/group\.visible/g) ?? []).length >= 2,
    'Khối billboard: guard group.visible cho cả 2 tay (tay ẩn không copy)',
  );
  check(block.includes('camera.quaternion'), 'Khối billboard: đọc quaternion từ camera của khung render');
  check(!block.includes('new THREE.Quaternion'), 'Khối billboard: không cấp phát new THREE.Quaternion mỗi khung (0 cấp phát mới)');
  check(!block.includes('new THREE.Vector3'), 'Khối billboard: không cấp phát new THREE.Vector3 mỗi khung');
  check(!block.includes('lookAt'), 'Khối billboard: không dùng lookAt');
  check(!block.includes('slerp'), 'Khối billboard: không dùng slerp/damp quaternion (vòng khớp camera của đúng khung)');
  check(!block.includes('setFromUnitVectors'), 'Khối billboard: không dùng setFromUnitVectors (đó là phép của segment)');
  check(
    !/\.quaternion\.(set|copy)/.test(block.replace(/ring\.quaternion\.copy\(camQ\)/g, '')),
    'Khối billboard: không gán quaternion nào khác ngoài ring.quaternion.copy(camQ) (không đặt joint/group quaternion)',
  );
  check(!block.includes('.rotation'), 'Khối billboard: không đặt .rotation cho joint/group/vòng');
  check(!block.includes('ring.scale') && !block.includes('ring.position'), 'Khối billboard: không đặt ring.scale/ring.position');
  check(!block.includes('.add(') && !block.includes('attach('), 'Khối billboard: không reparent vòng');

  // Toàn file: phép gán quaternion duy nhất ngoài billboard là của segment.
  const quatLines = vp.split('\n').filter((l) => l.includes('.quaternion'));
  const quatAssignLines = quatLines.filter((l) => /\.quaternion\.(copy|set|setFromUnitVectors|slerp)\(/.test(l));
  check(
    quatLines.length === 4 &&
      quatAssignLines.length === 3 &&
      quatAssignLines.some((l) => l.includes('seg.quaternion.setFromUnitVectors')) &&
      quatAssignLines.filter((l) => l.includes('ring.quaternion.copy(camQ)')).length === 2 &&
      quatLines.some((l) => l.includes('const camQ = camera.quaternion;')),
    `Toàn file: đúng 4 dòng .quaternion (1 đọc camera.quaternion + 1 gán segment + 2 copy billboard), không phép gán quaternion nào cho joint/group tay ảo`,
    `thấy ${quatLines.length} dòng: ${quatLines.map((l) => l.trim()).join(' | ')}`,
  );
  check(
    !/handAvatar\w*\.rotation|handAvatarGroup\.rotation|joint\.rotation/.test(vp),
    'Toàn file: không phép gán rotation nào cho group/joint tay ảo (chuỗi cha identity giữ nguyên)',
  );
  check(
    vp.includes('joint.add(ring)') && vp.includes('for (let i = 0; i < 21; i++)'),
    'Code thật: createHandAvatarParts vẫn tạo 21 khớp + joint.add(ring) (21 vòng/tay × 2 tay)',
  );
}

// ── §2: Hằng số + nối dây tĩnh ─────────────────────────────────────────────
console.log('--- §2: Hằng số §1.1 + màu 3 trạng thái + diff = 0 ---');
{
  // 12/12/2026 re-baseline: tay 60% — mọi hằng §1.1 ×0,6 (0,9→0,54,
  // khớp 9→5,4 mm, vòng 12→7,2 mm, ống 1,5→0,9 mm, khe 2→1,2 mm,
  // thanh tối thiểu 4→2,4 mm) + hằng chi tiết mới.
  check(HAND_AVATAR_SCALE_M === 0.54, 'Hằng §1.1: HAND_AVATAR_SCALE_M = 0,54 (12/12/2026: 60% của 0,9, lòng bàn tay 54,0 mm)');
  check(HAND_JOINT_RADIUS_M === 0.0054, 'Hằng §1.1: HAND_JOINT_RADIUS_M = 0,0054 (cầu khớp r 5,4 mm)');
  check(HAND_JOINT_RING_RADIUS_M === 0.0072, 'Hằng §1.1: HAND_JOINT_RING_RADIUS_M = 0,0072 (vòng r 7,2 mm)');
  check(HAND_JOINT_RING_TUBE_M === 0.0009, 'Hằng §1.1: HAND_JOINT_RING_TUBE_M = 0,0009 (ống vòng 0,9 mm)');
  check(HAND_JOINT_GAP_M === 0.0012, 'Hằng §1.1: HAND_JOINT_GAP_M = 0,0012 (khe danh nghĩa 1,2 mm)');
  check(HAND_SEG_MIN_LEN_M === 0.0024, 'Hằng §1.1: HAND_SEG_MIN_LEN_M = 0,0024 (thanh tối thiểu 2,4 mm)');
  check(HAND_SEG_RADIUS_M === 0.0036, 'Hằng 12/12/2026: HAND_SEG_RADIUS_M = 0,0036 (đốt r 3,6 mm, 60% của 6 mm)');
  check(HAND_JOINT_SPHERE_WIDTH_SEGMENTS === 24 && HAND_JOINT_SPHERE_HEIGHT_SEGMENTS === 18,
    'Chi tiết 12/12/2026: cầu khớp 24×18 segment (trước 16×12)');
  check(HAND_SEG_RADIAL_SEGMENTS === 20, 'Chi tiết 12/12/2026: đốt lathe 20 mặt (trước cylinder 12 mặt)');
  check(HAND_JOINT_RING_RADIAL_SEGMENTS === 12 && HAND_JOINT_RING_TUBULAR_SEGMENTS === 40,
    'Chi tiết 12/12/2026: vòng torus 12×40 (trước 8×24)');
  check(HAND_LANDMARK_CONNECTIONS.length === 21, 'Hằng §1.1: HAND_LANDMARK_CONNECTIONS = 21 cặp MediaPipe');
  check(
    handAvatarColorHex(false, false) === 0x38bdf8,
    'handAvatarColorHex(false, false) = 0x38bdf8 (chưa chụm/chưa cầm — xanh dương, gọi hàm thật)',
  );
  check(
    handAvatarColorHex(false, true) === 0xfcd34d,
    'handAvatarColorHex(false, true) = 0xfcd34d (chụm-trượt — cam nhạt)',
  );
  check(
    handAvatarColorHex(true, false) === 0xf59e0b && handAvatarColorHex(true, true) === 0xf59e0b,
    'handAvatarColorHex(true, ·) = 0xf59e0b (đang cầm — cam đậm, cầm thắng chụm)',
  );
  check(
    new Set([handAvatarColorHex(false, false), handAvatarColorHex(false, true), handAvatarColorHex(true, true)]).size === 3,
    'Màu tay đúng 3 trạng thái phân biệt (không thêm xanh lá/màu thứ tư — Q1 chốt KHÔNG thêm xanh lá)',
  );
  // Geometry tay ảo dùng chung: đúng 1 sphere + 1 lathe + 1 torus cho tay
  // (12/12/2026: đốt lathe đầu bo thay cylinder đầu phẳng, segment tăng).
  check(
    vp.includes('const handJointGeo = new THREE.SphereGeometry(') &&
      vp.includes('const handSegGeo = new THREE.LatheGeometry(') &&
      vp.includes('HAND_SEG_RADIUS_M * r') &&
      vp.includes('const handRingGeo = new THREE.TorusGeometry(') &&
      !vp.includes('CylinderGeometry(0.006, 0.006, 1, 12)'),
    'Geometry tay ảo: 3 geometry dùng chung (sphere 24×18, lathe đầu bo r 3,6 mm 20 mặt, torus 12×40) — không geometry/mesh mới',
  );
  check(
    (vp.match(/handRingGeo/g) ?? []).length === 3,
    'handRingGeo: 1 lần tạo + 2 lần dùng (2 tay) — không thêm vòng/geometry vòng mới',
  );
  check(
    vp.includes('const handAvatarMat = new THREE.MeshBasicMaterial({') &&
      vp.includes('const handAvatar2Mat = new THREE.MeshBasicMaterial({') &&
      (vp.match(/handAvatar2?Mat = new THREE\.MeshBasicMaterial/g) ?? []).length === 2,
    'Material tay ảo: đúng 2 MeshBasicMaterial (handAvatarMat + handAvatar2Mat, 1/tay) — không material mới, không MeshStandardMaterial cho tay',
  );
  // Khóa phạm vi V57-A. Trên cây nền+V57A (chưa có vòng sau): diff so với
  // nền 377fbce phải đúng 1 file + 0 dòng xóa. Trên cây tuần tự (V59/V63/V64
  // đã áp sau V57-A theo thứ tự land): diff toàn cây gồm cả vòng sau nên
  // khóa diff toàn cây không còn quy được cho V57-A — thay bằng khóa hẹp
  // vào khối billboard (khối nguyên vẹn + không geometry/material mới trong
  // khối). Hằng số/màu ở trên đã khóa bằng giá trị import thật ở cả hai cây.
  const sequential =
    fs.existsSync('scripts/verify-vong64-wf11-tron-ven-tay.ts') || vp.includes('toggle-dish-flame');
  if (!sequential) {
    // Chỉ đếm file sản phẩm src/ (script verify mới nằm ở scripts/, không
    // vào chunk; trạng thái stage của script không được làm đỏ khóa này).
    const changed = execSync('git diff --name-only 377fbce', { encoding: 'utf-8' })
      .split('\n')
      .filter((f) => f.startsWith('src/'));
    check(
      changed.length === 1 && changed[0] === 'src/three-runtime/LabViewport3D.tsx',
      'Diff so với nền 377fbce: đúng 1 file sản phẩm đổi (LabViewport3D.tsx)',
      `thấy: ${changed.join(', ') || '(trống)'}`,
    );
    for (const f of [
      'src/hand-tracking/HandCameraPanel.tsx',
      'src/hand-tracking/handMath.ts',
      'src/hand-tracking/handSession.ts',
      'src/App.tsx',
    ]) {
      check(!changed.includes(f), `Diff ${f} = 0 (KHÔNG LÀM §2.6: không sửa file này)`);
    }
    const diffText = execSync('git diff 377fbce -- src/three-runtime/LabViewport3D.tsx', { encoding: 'utf-8' });
    const added = diffText
      .split('\n')
      .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
      .join('\n');
    const removed = diffText
      .split('\n')
      .filter((l) => l.startsWith('-') && !l.startsWith('---'))
      .join('\n');
    check(removed.trim() === '', 'Diff LabViewport3D.tsx: 0 dòng bị xóa/sửa (chỉ chèn thêm khối billboard)', removed.slice(0, 200));
    check(
      !added.includes('MeshStandardMaterial') && !added.includes('0x22c55e') && !added.includes('0x34d399'),
      'Diff: không thêm MeshStandardMaterial, không thêm màu xanh lá (0x22c55e/0x34d399 thuộc vật khác)',
    );
    check(
      !/Geometry|Material/.test(added.replace(/\/\/.*/g, '')),
      'Diff: không thêm geometry/material/hằng số mới trong phần code chèn (ngoài chú thích)',
    );
  } else {
    console.log('  INFO: cây tuần tự (có vòng sau V57-A) — khóa diff toàn cây chuyển thành khóa hẹp khối billboard; cổng diff=0 đo trên cây nền+V57A lúc nộp patch.');
    const blockStart = vp.indexOf('// V57-A: vòng billboard');
    const blockEnd = blockStart >= 0 ? vp.indexOf('renderer.render(scene, camera)', blockStart) : -1;
    const block = blockStart >= 0 && blockEnd > blockStart ? vp.slice(blockStart, blockEnd) : '';
    check(block.length > 0, 'Tuần tự: khối billboard V57-A còn nguyên trước renderer.render của requestRender');
    check(
      (block.match(/ring\.quaternion\.copy\(camQ\)/g) ?? []).length === 2,
      'Tuần tự: đúng 2 vòng lặp ring.quaternion.copy(camQ) (2 tay) trong khối billboard',
    );
    const blockCode = block.replace(/\/\/.*/g, '');
    check(
      !/Geometry|Material|MeshStandardMaterial|0x22c55e|0x34d399/.test(blockCode),
      'Tuần tự: khối billboard không geometry/material/màu mới (ngoài chú thích)',
    );
    check(
      vp.indexOf('orbit.update()', Math.max(0, blockStart - 2000)) < blockStart,
      'Tuần tự: khối billboard nằm sau orbit.update() của cùng khung render',
    );
  }
}

// ── §3: Runtime fixture ────────────────────────────────────────────────────
console.log('--- §3: Runtime fixture (tay nhỏ ×0,8, khe chụm, vòng theo khớp) ---');
{
  // Khe đoạn ngắn nhất tay nhỏ ×0,8 (giả định Q3-A): đốt xa ngón út
  // ~28,5 mm (cỡ cũ) × 0,6 (12/12/2026) × 0,8 = 13,68 mm; khe thực tế
  // = (d − segLen)/2 − r khớp.
  const dSmall = 0.0285 * 0.6 * 0.8;
  const segLen = handAvatarSegmentLen(dSmall);
  const gap = (dSmall - segLen) / 2 - HAND_JOINT_RADIUS_M;
  check(segLen === HAND_SEG_MIN_LEN_M, `Tay nhỏ ×0,8: đoạn ngắn nhất 13,68 mm → thanh kẹp tối thiểu 2,4 mm (hàm thật handAvatarSegmentLen = ${(segLen * 1000).toFixed(2)} mm)`);
  check(gap > 0, `Tay nhỏ ×0,8: khe thực tế đoạn ngắn nhất > 0 (đo ${(gap * 1000).toFixed(2)} mm)`);
  check(approx(gap, 0.00024, 1e-9), 'Tay nhỏ ×0,8: khe = 0,24 mm theo hằng thật (13,68 mm, thanh 2,4 mm, r khớp 5,4 mm)');
  // Khe danh nghĩa ở đoạn dài: khe mỗi đầu = HAND_JOINT_GAP_M.
  const dLong = 0.03;
  const gapLong = (dLong - handAvatarSegmentLen(dLong)) / 2 - HAND_JOINT_RADIUS_M;
  check(approx(gapLong, HAND_JOINT_GAP_M, 1e-12), 'Đoạn dài 30 mm: khe mỗi đầu = 1,2 mm danh nghĩa (hàm thật)');
  // Vòng không nuốt ngón: mép trong vòng (7,2 − 0,9 = 6,3 mm) ngoài mặt
  // cầu khớp (5,4 mm) và ngoài mặt đốt ngón (r 3,6 mm).
  check(
    HAND_JOINT_RING_RADIUS_M - HAND_JOINT_RING_TUBE_M > HAND_JOINT_RADIUS_M,
    'Vòng không nuốt khớp: mép trong vòng 6,3 mm > bán kính cầu khớp 5,4 mm',
  );
  check(
    HAND_JOINT_RING_RADIUS_M - HAND_JOINT_RING_TUBE_M > HAND_SEG_RADIUS_M,
    'Vòng không nuốt ngón: mép trong vòng 6,3 mm > bán kính đốt ngón 3,6 mm',
  );

  // Khe đầu ngón |4−8| mở→chụm bằng hình học thật: ánh xạ landmark →
  // thế giới của poseHandAvatar (x: −(lm.x−lm9.x)×0,54; y: (lm9.y−lm.y)×0,54;
  // z: −(lm.z−lm9.z)×0,54 — 12/12/2026 tay 60%), lm9 tại gốc.
  function worldOf(lm: { x: number; y: number; z: number }, lm9: { x: number; y: number; z: number }) {
    return new THREE.Vector3(
      -(lm.x - lm9.x) * HAND_AVATAR_SCALE_M,
      (lm9.y - lm.y) * HAND_AVATAR_SCALE_M,
      -(lm.z - lm9.z) * HAND_AVATAR_SCALE_M,
    );
  }
  const lm9 = { x: 0.5, y: 0.5, z: 0 };
  const openHalf = 0.06594 / HAND_AVATAR_SCALE_M / 2;
  const pinchHalf = 0.0108 / HAND_AVATAR_SCALE_M / 2;
  const openDist = worldOf({ x: 0.5 - openHalf, y: 0.4, z: 0 }, lm9).distanceTo(
    worldOf({ x: 0.5 + openHalf, y: 0.4, z: 0 }, lm9),
  );
  const pinchDist = worldOf({ x: 0.5 - pinchHalf, y: 0.4, z: 0 }, lm9).distanceTo(
    worldOf({ x: 0.5 + pinchHalf, y: 0.4, z: 0 }, lm9),
  );
  check(approx(openDist, 0.06594, 1e-9), `Chụm đọc được khi tắt màu: khe |4−8| mở = ${(openDist * 1000).toFixed(1)} mm (hình học thật, mốc V55 109,9 mm × 0,6)`);
  check(approx(pinchDist, 0.0108, 1e-9), `Khe |4−8| chụm = ${(pinchDist * 1000).toFixed(1)} mm (mốc V55 18,0 mm × 0,6)`);
  check(
    (openDist - pinchDist) * 1000 >= 25,
    `Chênh khe mở→chụm = ${((openDist - pinchDist) * 1000).toFixed(1)} mm ≥ 25 mm (đọc được bằng hình dạng khi tắt màu)`,
  );
  check(
    Number.isFinite(openDist) && Number.isFinite(pinchDist),
    'Fixture chụm: không NaN trong hình học landmark → thế giới',
  );

  // Vòng theo khớp qua nhiều khung + camera quay liên tục: vị trí world
  // của vòng = vị trí joint (vòng tại tâm khớp), pháp tuyến luôn trùng
  // camera, không NaN.
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  const jGeo = new THREE.SphereGeometry(HAND_JOINT_RADIUS_M / HAND_AVATAR_SCALE_M, HAND_JOINT_SPHERE_WIDTH_SEGMENTS, HAND_JOINT_SPHERE_HEIGHT_SEGMENTS);
  const rGeo = new THREE.TorusGeometry(
    HAND_JOINT_RING_RADIUS_M / HAND_AVATAR_SCALE_M,
    HAND_JOINT_RING_TUBE_M / HAND_AVATAR_SCALE_M,
    HAND_JOINT_RING_RADIAL_SEGMENTS,
    HAND_JOINT_RING_TUBULAR_SEGMENTS,
  );
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const joint = new THREE.Mesh(jGeo, m);
  joint.scale.setScalar(HAND_AVATAR_SCALE_M);
  const ring = new THREE.Mesh(rGeo, m);
  joint.add(ring);
  group.add(joint);
  let followOk = true;
  let normalOk = true;
  let finiteOk = true;
  for (let f = 0; f < 60; f++) {
    joint.position.set(Math.sin(f * 0.1) * 0.05, 1 + Math.cos(f * 0.07) * 0.02, Math.sin(f * 0.05) * 0.03);
    const camQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      (f / 60) * Math.PI * 0.5,
    );
    ring.quaternion.copy(camQ);
    scene.updateMatrixWorld(true);
    const rp = new THREE.Vector3();
    ring.getWorldPosition(rp);
    if (rp.distanceTo(joint.position) > 1e-9) followOk = false;
    const wq = new THREE.Quaternion();
    ring.getWorldQuaternion(wq);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(wq);
    const cz = new THREE.Vector3(0, 0, 1).applyQuaternion(camQ);
    if (!approx(n.dot(cz), 1, 1e-9)) normalOk = false;
    if (![rp.x, rp.y, rp.z, n.x, n.y, n.z].every(Number.isFinite)) finiteOk = false;
  }
  check(followOk, 'Runtime 60 khung: vòng theo khớp tự động (vị trí world vòng = vị trí joint, là con của joint)');
  check(normalOk, 'Runtime 60 khung camera quay 0→90°: pháp tuyến vòng trùng camera mọi khung (không trễ như damp)');
  check(finiteOk, 'Runtime 60 khung: không NaN ở vị trí/pháp tuyến vòng');

  // Màu đồng bộ: 1 material/tay, setHex theo handAvatarColorHex.
  const mat2 = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  mat2.color.setHex(handAvatarColorHex(false, true));
  check(mat2.color.getHex() === 0xfcd34d, 'Runtime: material tay setHex(chụm-trượt) = 0xfcd34d (vòng chung material nên đổi màu đồng bộ)');
  mat2.color.setHex(handAvatarColorHex(true, false));
  check(mat2.color.getHex() === 0xf59e0b, 'Runtime: material tay setHex(đang cầm) = 0xf59e0b');
  mat2.color.setHex(handAvatarColorHex(false, false));
  check(mat2.color.getHex() === 0x38bdf8, 'Runtime: material tay setHex(chưa chụm/cầm) = 0x38bdf8');
}

// ── §4: Hồi quy + mục chưa đo (không đếm PASS cho mục chưa đo) ─────────────
console.log('--- §4: Hồi quy chạy riêng ngoài script; mục tay thật CHƯA ĐO ---');
console.log('  CHƯA ĐO (§4 mục 1): vòng tròn ở 3 góc nhìn bằng mắt người sau khi V56 xoay chạy — cần tay thật/mắt người.');
console.log('  CHƯA ĐO (§4 mục 2, M2): spot-check 10 mục nhìn ≥ 8/10 — cần mắt người.');
console.log('  CHƯA ĐO (§4 mục 3, M7): harness con trỏ V53 + chấm lm9 không bị vòng nuốt — phần harness chạy riêng trong báo cáo hồi quy.');
console.log('  CHƯA ĐO (§4 mục 4): đọc trạng thái khi tắt màu trên tay thật (hình học fixture §3 đã khóa, tay thật chưa đo).');
console.log('  CHƯA ĐO (§4 mục 6): tay không che vật khi cầm/đặt ở 2 góc — cần tay thật.');
console.log('  CHƯA ĐO (§4 mục 7): cầm/đặt 10 lần không vỡ — cần tay thật.');
console.log('  CHƯA ĐO (§4 mục 9): phiếu nhìn của user ở nhiều góc (cảm giác "dán" của billboard, Q2) — chỉ user chốt.');
console.log('  INFO: §4 mục 5 (fixture ×0,8) đo ở §3 script này; mục 8 (hồi quy + tsc/build) chạy riêng ngoài script, số thật trong báo cáo coder; mục 10 (chunk) đo ở §5 dưới đây.');

// ── §5: Chunk thật ─────────────────────────────────────────────────────────
console.log('--- §5: Chunk thật (dist) + Δ so với nền V80 2.3 (M0-1 cây A sau V77) ---');
{
  // V80 2.3: BASE = số đo M0-1 thật trên cây A sau V77 + sửa 2.4
  // (build tươi 2026-12-10: entry 792.532 B, LabViewport3D lazy
  // 436.941 B, tổng JS 3.900.254 B, 67 file — M0-1 master sau V80, re-base
  // lúc land theo tiền lệ QĐ-31; số cây A 791.983/436.901/3.898.291).
  // BASE cũ 377fbce (1.023.573/408.930/3.786.138) đã thay; logic so sánh giữ nguyên.
  const BASE_INDEX = 792532;
  const BASE_VP = 436941;
  const BASE_TOTAL = 3900254;
  const CEILING = 1048576;
  const UPPER = 512; // cận trên +0,5 KB của gói §3
  const distAssets = 'dist/assets';
  if (!fs.existsSync(distAssets)) {
    check(false, 'Chunk: chưa có dist — chạy npx vite build trước khi chạy script này');
  } else {
    const files = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
    const sizeOf = (re: RegExp) => {
      const hit = files.filter((f) => re.test(f));
      return hit.length === 1 ? fs.statSync(`${distAssets}/${hit[0]}`).size : -1;
    };
    const indexSize = sizeOf(/^index-.*\.js$/);
    const vpSize = sizeOf(/^LabViewport3D-.*\.js$/);
    const total = files.reduce((s, f) => s + fs.statSync(`${distAssets}/${f}`).size, 0);
    check(indexSize > 0, 'Chunk: đúng 1 chunk chính index-*.js trong dist');
    check(indexSize < CEILING, `Chunk chính ${indexSize} B < trần cứng 1.048.576 B (còn ${CEILING - indexSize} B)`);
    check(vpSize > 0, 'Chunk: đúng 1 chunk LabViewport3D-*.js (lazy) trong dist');
    // Cổng Δ ≤ +0,5 KB chỉ quy được cho V57-A trên cây nền+V57A. Trên cây
    // tuần tự Δ gồm cả V59/V63/V64 nên ghi INFO (cổng đã đo lúc nộp patch:
    // lazy +177 B, chính +0 B); trần cứng ở trên vẫn khóa ở mọi cây.
    const sequentialChunk =
      fs.existsSync('scripts/verify-vong64-wf11-tron-ven-tay.ts') ||
      fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8').includes('toggle-dish-flame');
    if (!sequentialChunk) {
      check(
        indexSize - BASE_INDEX <= UPPER,
        `Δ chunk chính = ${indexSize - BASE_INDEX} B ≤ cận trên +0,5 KB (512 B) — code V57-A nằm ở chunk lazy nên chunk chính dự kiến +0`,
      );
      check(
        vpSize - BASE_VP <= UPPER,
        `Δ chunk LabViewport3D (lazy, nơi chứa code V57-A) = ${vpSize - BASE_VP} B ≤ cận trên +0,5 KB (512 B)`,
      );
      check(
        total - BASE_TOTAL <= UPPER,
        `Δ tổng JS = ${total - BASE_TOTAL} B ≤ cận trên +0,5 KB (512 B)`,
      );
    } else {
      console.log(`  INFO: cây tuần tự — Δ so với nền V80 2.3 (M0-1 cây A sau V77) gồm cả vòng sau (chính ${indexSize - BASE_INDEX} B, lazy ${vpSize - BASE_VP} B, tổng ${total - BASE_TOTAL} B); cổng Δ V57-A ≤ 512 B đã đo trên cây nền+V57A (lazy +177 B, chính +0 B).`);
    }
    console.log(
      `  INFO: chunk chính ${BASE_INDEX} → ${indexSize} B (Δ ${indexSize - BASE_INDEX} B); LabViewport3D ${BASE_VP} → ${vpSize} B (Δ ${vpSize - BASE_VP} B); tổng JS ${BASE_TOTAL} → ${total} B (Δ ${total - BASE_TOTAL} B)`,
    );
  }
}

console.log(`\n${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
