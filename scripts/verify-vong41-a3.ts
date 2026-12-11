/**
 * Vòng 41 (A3 / KT-03) — không xoay vật con đang gắn khi đang cầm (Phiên 11 §3,
 * parent đã xác nhận phạm vi + đánh lại số: A3 lấy số V41; WF-05 b2 → V42;
 * solver → V43; PHM → V44. Mọi tham chiếu "V42 solver" / "V43 A3" trong biên
 * bản Phiên 09/10 là theo số cũ; từ phiên này dùng số mới).
 *
 * §1 khóa code: 1 điều kiện trong decideRotateTarget (handMath.ts) — nhánh
 *   holding trả null khi vật đang cầm có attachedToInstanceId khác null
 *   (vật con đang gắn, vd. slot inside-vessel), đối xứng nhánh chưa cầm đã
 *   bỏ qua attached/shelf. 3 test: (1) cầm vật con inside-vessel + chụm 2
 *   tay → null; (2) hồi quy: cầm vật top-level + chụm 2 tay → vẫn xoay;
 *   (3) hồi quy: chưa cầm, vật top-level gần trung điểm → vẫn xoay (vật con
 *   gần trung điểm không được chọn).
 * §2 khóa doc: roadmap :13 + header :3 (Vòng 1–41), doc V39 :93 (32 dòng
 *   chạm), tài liệu giáo viên C3/C4/C5, ma trận :24 (V42) + D-45 + D-46 +
 *   46/46 (V43 thêm D-46), doc V36 :116 + doc V38 :84 + doc V40 :208
 *   (đánh lại số), GOAL.md (V41, V43 cập nhật 78/78).
 * §3 khóa harness: check §6 script V40 neo danh sách file cố định
 *   PHIÊN_01–10 (không đếm phiên sau) + check GOAL.md/roadmap/ma trận/
 *   doc V36 theo số mới + check §5 câu (b) §2.3 theo chữ mới V41 C3.
 * §4 khóa doc: doc V41 (bảng đếm + bảng đối chiếu số cũ→mới + kế hoạch đo
 *   đợt đầu mắt-browser + D-33 + kiểm trigger).
 * §5 hồi quy sub-run — QUY TẮC HARNESS (Phiên 08 §1.3.4): assert sub-run
 *   bằng exit 0 + FAILED == 0, KHÔNG assert số PASSED tuyệt đối của script
 *   con. Parse FAILED theo dòng tổng kết có neo
 *   /(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/ (KT-09-G-3 lưu ý 1).
 *   Số PASSED tuyệt đối chỉ dùng cho chính các check của V41.
 *
 * Lưu ý phạm vi (Phiên 11 §3 mục B + C-bổ sung): doc V35 ("bước 2 (V41)" ×4)
 * và doc V37 :5 ("WF-05 bước 2 (V41)") KHÔNG đổi ở V41 — còn khóa bởi
 * check §6 script V40, để vòng doc sau xử lý cùng lúc với check (xem
 * doc V41 §6). Biên bản hoi-dong/ lịch sử không sửa ngược.
 *
 * Chạy: npx tsx scripts/verify-vong41-a3.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  decideRotateTarget,
  HAND_ROTATE_TARGET_RADIUS_M,
} from '../src/hand-tracking/handMath';
import type { BenchPoint, RotateTargetCandidate } from '../src/hand-tracking/handMath';

let passed = 0;
let failed = 0;
let skipped = 0;
function check(ok: boolean, name: string, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}

function cand(
  instanceId: string,
  assetId: string,
  positionM: [number, number, number],
  attachedToInstanceId: string | null,
  attachmentSlot: string,
): RotateTargetCandidate {
  return { instanceId, assetId, positionM, attachedToInstanceId, attachmentSlot };
}

// ── §1: Code — 1 điều kiện A3 ───────────────────────────────────────────────
console.log('--- §1: Code — decideRotateTarget, nhánh holding ───');
{
  const src = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf-8');
  check(
    src.includes("if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;"),
    'handMath.ts có điều kiện A3: held.attachedToInstanceId → return null (V45: thêm slot KT-12-S-1)',
  );
  check(
    count(src, "if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;") === 1,
    'Điều kiện A3 xuất hiện đúng 1 lần',
    `đếm được ${count(src, "if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;")}`,
  );

  // Vật con đang gắn: nhiệt kế trong bình (inside-vessel), tâm [0, 0.10, 0].
  const child = cand('INST-THM-0001', 'OL3D-EQP-THM-0001', [0, 0.1, 0], 'INST-BKR-0001', 'inside-vessel');
  // Vật top-level trên bàn, tâm [0, 0.10, 0].
  const topLevel = cand('INST-BKR-0001', 'OL3D-EQP-BKR-0001', [0, 0.1, 0], null, 'bench');
  // 2 điểm chụm đều trong 0,20 m quanh tâm vật đang cầm.
  const pointA: BenchPoint = { x: 0.05, z: 0, heightM: 0.1 };
  const pointB: BenchPoint = { x: -0.05, z: 0, heightM: 0.1 };

  check(
    decideRotateTarget(child, pointA, pointB, [child, topLevel]) === null,
    'Test 1 (khóa A3): cầm vật con inside-vessel + chụm 2 tay → null (không bắt đầu phiên xoay)',
  );
  check(
    decideRotateTarget(topLevel, pointA, pointB, [child, topLevel]) === topLevel,
    'Test 2 (hồi quy): cầm vật top-level + chụm 2 tay → vẫn xoay vật đó',
  );

  // Chưa cầm: trung điểm 2 điểm chụm tại (0.025, 0.10, 0); vật con ở [0, 0.10, 0]
  // và vật top-level ở [0.05, 0.10, 0] đều cách trung điểm 0,025 m — vật con
  // phải bị bỏ qua, vật top-level được chọn.
  const midA: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
  const midB: BenchPoint = { x: 0.05, z: 0, heightM: 0.1 };
  const topNear = cand('INST-BKR-0001', 'OL3D-EQP-BKR-0001', [0.05, 0.1, 0], null, 'bench');
  check(
    decideRotateTarget(null, midA, midB, [child, topNear]) === topNear,
    'Test 3 (hồi quy): chưa cầm, vật con gần trung điểm → không chọn vật con, chọn vật top-level',
  );
  check(
    decideRotateTarget(null, midA, midB, [child]) === null,
    'Test 3b (hồi quy): chưa cầm, chỉ có vật con gần trung điểm → null',
  );

  // Vòng 45 (KT-12-S-1, phương án (a)): rider bàn quang mồ côi
  // (slot 'optical-bench-rail' + attachedToInstanceId null) không bao giờ
  // là đích xoay, cả 2 nhánh của decideRotateTarget (holding + chưa cầm).
  // Nhánh holding đã khóa bởi 2 check A3 gốc ở trên (chuỗi điều kiện đã
  // cập nhật kèm slot ở V45); dưới đây khóa nhánh chưa cầm + 3 test hành vi.
  check(
    src.includes("if (c.attachmentSlot !== 'bench') continue;"),
    'handMath.ts nhánh chưa cầm KT-12-S-1: bỏ qua ứng viên slot khác bench (V45)',
  );
  const orphanRider = cand('INST-OPT-0001', 'OL3D-EQP-OPT-0001', [0, 0.1, 0], null, 'optical-bench-rail');
  check(
    decideRotateTarget(orphanRider, pointA, pointB, [orphanRider, topLevel]) === null,
    'Test 4 (KT-12-S-1, nhánh cầm): cầm rider mồ côi + chụm 2 tay → null',
  );
  check(
    decideRotateTarget(null, midA, midB, [orphanRider]) === null,
    'Test 5 (KT-12-S-1, nhánh chưa cầm): chưa cầm, chỉ có rider mồ côi gần trung điểm → null',
  );
  check(
    decideRotateTarget(null, midA, midB, [orphanRider, topNear]) === topNear,
    'Test 6 (KT-12-S-1, hồi quy): chưa cầm, rider mồ côi + vật top-level → chọn vật top-level',
  );
  check(
    HAND_ROTATE_TARGET_RADIUS_M === 0.2,
    'Bán kính đích xoay vẫn 0,20 m (không đổi)',
    `HAND_ROTATE_TARGET_RADIUS_M = ${HAND_ROTATE_TARGET_RADIUS_M}`,
  );
}

// ── §2: Doc — C1–C5 + C-bổ sung + D1 + GOAL.md ──────────────────────────────
console.log('--- §2: Doc — C1–C5 + đánh lại số + D-45 + GOAL.md ---');
{
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  const roadmapLines = roadmap.split('\n');
  check(roadmapLines[12]?.includes('Vòng 1–41') ?? false, 'Roadmap :13 "(Vòng 1–41)" (C1)');
  check(roadmapLines[2]?.includes('Vòng 1–41') ?? false, 'Roadmap header :3 "Vòng 1–41" (C1, chốt vòng)');

  const v39 = fs.readFileSync('docs/implementation/INTL_VONG39_WF04_CHU.md', 'utf-8');
  check(v39.includes('thực tế 32 dòng chạm'), 'Doc V39 :93 "thực tế 32 dòng chạm" (C2)');
  check(!v39.includes('thực tế 31 dòng chạm'), 'Doc V39 không còn "thực tế 31 dòng chạm" (C2)');

  const guide = fs.readFileSync('docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md', 'utf-8');
  check(
    guide.includes('cách tính này đang chờ xác nhận trước khi WF-04 vào pilot'),
    'Guide §2.3: "cách tính này đang chờ xác nhận" (C3)',
  );
  check(!guide.includes('nhà trường đang xem lại cách tính này'), 'Guide §2.3: không còn "nhà trường đang xem lại" (C3)');
  check(
    guide.includes('Tắt camera rồi bật lại trong cùng tab KHÔNG hỏi lại — muốn hỏi lại khi đổi học sinh thì phải đóng tab.'),
    'Guide §3: tắt/bật lại cùng tab KHÔNG hỏi lại — phải đóng tab (C4)',
  );
  check(
    guide.includes('xóa dữ liệu trang web cũng đặt lại công tắc giáo viên — bật lại công tắc sau khi xóa.'),
    'Guide §3: cảnh báo xóa dữ liệu trang web đặt lại công tắc giáo viên (C5)',
  );

  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  check(matrix.includes('Bước 2 đã chấm được bằng solver (V42'), 'Ma trận :24 "Bước 2 đã chấm được bằng solver (V42)" (C-bổ sung)');
  check(!matrix.includes('Bước 2 (V41)'), 'Ma trận không còn "Bước 2 (V41)" (C-bổ sung)');
  check(matrix.includes('| D-45 |'), 'Ma trận §4 có hàng D-45 (D1)');
  check(
    matrix.includes('tick checkbox phụ huynh thì nút Đồng ý mở khóa'),
    'Ma trận D-45: nội dung đồng ý camera trên trình duyệt thật (D1)',
  );
  // V43 (KT-08-S-1): bảng chủ lên 46/46 sau khi thêm D-46.
  check(matrix.includes('46/46 "chưa đo"'), 'Ma trận §4 ghi 46/46 "chưa đo" (V43 D-46)');
  check(matrix.includes('bảng "chưa đo" 46 mục'), 'Ma trận header "bảng \\"chưa đo\\" 46 mục" (V43 D-46)');

  const v36 = fs.readFileSync('docs/implementation/INTL_VONG36_KT02_S4.md', 'utf-8');
  check(v36.includes('WF-05 bước 2 (V42), A3 (V41)'), 'Doc V36 :116 "WF-05 bước 2 (V42), A3 (V41)" (C-bổ sung)');
  const v38 = fs.readFileSync('docs/implementation/INTL_VONG38_WF15.md', 'utf-8');
  check(v38.includes('V41 A3 → V44 PHM'), 'Doc V38 :84 "V41 A3 → V44 PHM" (C-bổ sung)');
  check(!v38.includes('V42 A3 → V43 PHM'), 'Doc V38 không còn "V42 A3 → V43 PHM" (C-bổ sung)');
  const v40doc = fs.readFileSync('docs/implementation/INTL_VONG40_N2.md', 'utf-8');
  check(v40doc.includes('A3 (V41) lên trước'), 'Doc V40 :208 "A3 (V41) lên trước" (C-bổ sung)');
  check(v40doc.includes('V42 WF-05 bước 2'), 'Doc V40 "Vòng sau: V42 WF-05 bước 2" (C-bổ sung)');
  check(v40doc.includes('"(V40)" → "(V42)"'), 'Doc V40 comment "(V40)" → "(V42)" ở ExperimentWorkflows.ts:575 (C-bổ sung)');

  const goalMd = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  // GOAL.md đã cập nhật qua V53+V54+V55 + đẩy V6–V55 (lúc chốt V55) — khóa cũ
  // "tới Vòng 42" / "Đẩy Vòng 6–41" lỗi thời, cập nhật theo wording hiện hành.
  check(goalMd.includes('cập nhật tới Vòng 53 + V54 + V55') && !goalMd.includes('cập nhật tới Vòng 42'), 'GOAL.md tiêu đề lên Vòng 55 (đã đẩy V6–V55)');
  check(goalMd.includes('Vòng 1–41') && !goalMd.includes('Vòng 1–40'), 'GOAL.md "Vòng 1–41"');
  // V50 (KT-08-S-1): battery 88/88 sau khi thêm script verify-vong50-zoom.ts.
  check(goalMd.includes('88/88') && !goalMd.includes('84/84'), 'GOAL.md "88/88"');
  check(goalMd.includes('ĐẨY V6–V55') && !goalMd.includes('Đẩy Vòng 6–41'), 'GOAL.md "ĐẨY V6–V55 LÊN MAIN"');
  check(goalMd.includes('Vòng 33–41') && !goalMd.includes('Vòng 33–40'), 'GOAL.md space "Vòng 33–41"');
  check(goalMd.includes('V41 A3') && goalMd.includes('V42 WF-05 bước 2') && goalMd.includes('V43 vòng solver'), 'GOAL.md backlog đánh lại số (V41 A3 → V42 WF-05 b2 → V43 solver)');
}

// ── §3: Harness — check §6 script V40 đã neo + theo số mới ─────────────────
console.log('--- §3: Harness — script V40 §6 đã neo danh sách file + theo số mới ---');
{
  const v40 = fs.readFileSync('scripts/verify-vong40-n2.ts', 'utf-8');
  check(v40.includes('hoiDongDirs'), 'Script V40 §6 neo danh sách file cố định hoiDongDirs (V41 B)');
  check(
    v40.includes("docs/implementation/hoi-dong/PHIEN_${String(i + 1).padStart(2, '0')}"),
    'Script V40 §6 neo PHIÊN_01–10 bằng đường dẫn thật hoi-dong/PHIEN_XX',
  );
  check(
    !v40.includes("grep -rn --include='*.md' '(V40)' docs/implementation/hoi-dong | wc -l"),
    'Script V40 §6 không còn grep toàn bộ hoi-dong/ (giòn theo thời gian)',
  );
  check(v40.includes('Bước 2 đã chấm được bằng solver (V42'), 'Script V40 §6 check ma trận theo số mới "(V42)"');
  check(v40.includes('WF-05 bước 2 (V42), A3 (V41)'), 'Script V40 §6 check doc V36 theo số mới');
  check(v40.includes('Vòng 1–41'), 'Script V40 §6 check roadmap/GOAL.md theo V41');
  check(
    v40.includes('cách tính này đang chờ xác nhận trước khi WF-04 vào pilot'),
    'Script V40 §5 check câu (b) §2.3 theo chữ mới V41 C3',
  );
}

// ── §4: Doc V41 ─────────────────────────────────────────────────────────────
console.log('--- §4: Doc V41 ---');
{
  const docPath = 'docs/implementation/INTL_VONG41_A3.md';
  check(fs.existsSync(docPath), 'doc triển khai INTL_VONG41_A3.md tồn tại', docPath);
  if (fs.existsSync(docPath)) {
    const doc = fs.readFileSync(docPath, 'utf-8');
    check(doc.includes('bảng đếm') || doc.includes('Bảng đếm'), 'doc V41 có bảng đếm dòng chạm');
    check(doc.includes('V43') && doc.includes('V41') && doc.includes('V42'), 'doc V41 có bảng đối chiếu số cũ→mới (A3/WF-05 b2/solver)');
    check(doc.includes('D-33') && doc.includes('D-32'), 'doc V41 ghi kế hoạch đo đợt đầu (mắt-browser + D-33, D-32 rời)');
    check(doc.includes('D-45'), 'doc V41 ghi mục đo mới D-45');
    check(doc.includes('trigger'), 'doc V41 kiểm trigger cuối vòng');
  }
}

// ── §5: Hồi quy sub-run (exit 0 + FAILED == 0) ─────────────────────────────
console.log('--- §5: Hồi quy sub-run (quy tắc harness: exit 0 + FAILED == 0) ---');
{
  const subs = [
    { file: 'scripts/verify-i18n.ts', name: 'verify-i18n' },
    { file: 'scripts/verify-vong40-n2.ts', name: 'Vòng 40 n2' },
    { file: 'scripts/verify-vong39-wf04-chu.ts', name: 'Vòng 39 wf04-chu' },
  ];
  for (const s of subs) {
    // V80 2.1b: phán quyết theo FAILED thật parse từ stdout (kể cả exit != 0).
    let out = '';
    let exitNote = '';
    try {
      out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e: any) {
      out = String(e.stdout ?? '') + String(e.stderr ?? '');
      exitNote = ' (script exit != 0)';
    }
    const matches = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
    let f = -1;
    if (matches.length > 0) f = Number(matches[matches.length - 1][2]);
    else {
      const alt = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
      if (alt.length > 0) f = Number(alt[alt.length - 1][2]);
    }
    check(f === 0, `${s.name}: FAILED == 0 (parse thật)`, f >= 0 ? `FAILED=${f}${exitNote}` : `không parse được tổng kết${exitNote}: ${out.slice(-200)}`);
  }
}

console.log(`\nVòng 41 a3: ${passed} PASSED, ${failed} FAILED, ${skipped} SKIPPED`);
if (failed > 0) process.exit(1);
