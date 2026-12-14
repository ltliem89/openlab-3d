/**
 * GĐ1 làn C (14/12/2026) — Phủ nút tay sidebar/tray/HUD + cuộn panel +
 * lớp ý định thí điểm (lộ trình Iron Man mục GĐ1 hàng 3+6, mục 4).
 *
 * §1 Đếm data-hand-clickable trước/sau từng vùng (số trước đo bằng
 *    script đếm 14/12 trước khi sửa: sidebar 0/21 nút (1 div tool-select),
 *    tray học sinh 0/30, tray workspace 0/13, HUD viewport 8/193,
 *    toàn src 237 key phân biệt). Sau: sidebar 22/22 nút (+div), tray
 *    30/30, workspace 13/13, HUD 141/193 (133 mới + 8 cũ; 51 nút thật
 *    cố ý không tag: đóng/dismiss/xóa/reset/ghi hình/cài đặt + 1 nút
 *    trong comment), toàn src 357 key (237 + 120).
 * §2 Cuộn panel (HandPanelScrollTracker thuần): kéo dọc >12 mm cuộn +
 *    hủy click/dwell, kéo ≤12 mm không cuộn không suppress, kéo ngang
 *    hủy click không cuộn, holding/twoHands/ngoài vùng không arm,
 *    ma trận nhầm chéo cuộn↔click/dwell.
 * §3 Intent (handIntent thuần): highlight đúng workflow WF-01/08/12,
 *    abstain khi hòa/guard cấm/xa/workflow lạ/đang cầm vật khác,
 *    ghost dock WF-01, tối đa 3 nhãn, không lệnh hành động trong output,
 *    ~10 Hz throttle.
 * §4 Ghost không đổi quỹ đạo rơi: input đóng băng (freeze) vẫn chạy,
 *    quỹ đạo rơi thẳng tính độc lập giống hệt có/không ghost.
 * §5 Vùng cuộn data-hand-scrollable + nút tool-place + recent-search
 *    onClick detail=0 (tay gọi el.click()).
 *
 * Chưa đo ở script này: tay thật (dwell nút mới, cuộn panel, highlight),
 * điểm nối HandCameraPanel/viewport cho cuộn + ghost (làn tích hợp),
 * entry chunk (build riêng, trần 1.048.576 B).
 *
 * Chạy: npx tsx scripts/verify-gd1-phu-nut-cuon-intent-20261214.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  HandCursorDwellTracker,
  HandPanelScrollTracker,
  HAND_PANEL_SCROLL_CANCEL_MM,
  clampHandScrollTop,
} from '../src/hand-tracking/handCursor';
import {
  HandIntentPilot,
  evaluateHandIntent,
  INTENT_PILOT_META,
} from '../src/hand-tracking/handIntent';
import type { HandIntentInput } from '../src/hand-tracking/handIntent';

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.log(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
const count = (s: string, sub: string) => s.split(sub).length - 1;

/** Opening tag của mỗi <button (cân bằng ngoặc {}) để đếm nút đã tag. */
function buttonTags(src: string): string[] {
  const tags: string[] = [];
  for (const m of src.matchAll(/<button\b/g)) {
    let depth = 0;
    let quote: string | null = null;
    let i = m.index;
    for (; i < src.length; i++) {
      const c = src[i];
      if (quote) {
        if (c === quote && src[i - 1] !== '\\') quote = null;
      } else if (c === '"' || c === "'" || c === '`') quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) break;
    }
    tags.push(src.slice(m.index, i + 1));
  }
  return tags;
}
const taggedCount = (src: string) =>
  buttonTags(src).filter((t) => t.includes('data-hand-clickable')).length;

// ------------------------------------------------------------ §1 đếm nút
console.log('--- §1: Phủ data-hand-clickable sidebar/tray/HUD (trước → sau) ---');
{
  const sidebar = read('src/components/student/StudentEquipmentSidebar.tsx');
  const tray = read('src/components/student/StudentBottomPanelsRow.tsx');
  const ws = read('src/components/panels/BottomWorkspaceTray.tsx');
  const hud = read('src/three-runtime/LabViewport3D.tsx');
  check(
    buttonTags(sidebar).length === 22 && taggedCount(sidebar) === 22,
    'Sidebar: 0/21 nút → 22/22 nút tag (21 cũ + tool-place mới), div tool-select giữ nguyên',
    `buttons=${buttonTags(sidebar).length} tagged=${taggedCount(sidebar)}`,
  );
  check(
    buttonTags(tray).length === 30 && taggedCount(tray) === 30,
    'Tray học sinh: 0/30 → 30/30 nút tag',
  );
  check(
    buttonTags(ws).length === 13 && taggedCount(ws) === 13,
    'Tray workspace: 0/13 → 13/13 nút tag',
  );
  check(
    buttonTags(hud).length === 193 && taggedCount(hud) === 141,
    'HUD viewport: 8/193 → 141/193 nút tag (133 thiết yếu mới + 8 cũ; 51 nút thật cố ý chừa: đóng/dismiss/reset/ghi hình/cài đặt, 1 nút comment)',
    `buttons=${buttonTags(hud).length} tagged=${taggedCount(hud)}`,
  );
  // Không tag backdrop/đóng/xóa/reset trong HUD mới: các handler này
  // không được nằm trong opening tag có data-hand-clickable (trừ 8 cũ
  // warehouse/device-control-close có từ trước GĐ1).
  const forbidden = [
    'onResetScene',
    'onDismissToast',
    'setSimulatedError(null)',
    'handleStartVideoRecording',
    'handleStopVideoRecording',
    'setIsWaterValveOpenUI(false)',
    'setShowCylinderMagnifier(false)',
  ];
  const bad = buttonTags(hud).filter(
    (t) => t.includes('data-hand-clickable') && forbidden.some((f) => t.includes(f)),
  );
  check(bad.length === 0, 'HUD: không tag nút reset/dismiss/xóa/đóng/ghi hình', bad.join('|'));
  // Toàn src: 237 → 375 key phân biệt (357 làn C + 3 camera-personal-* làn B2
  // + 15 classroom-* bảng tiến độ lớp 14/12/2026: open-join/open-board/
  // join/leave/close + create/rejoin/copy-code/copy-key/toggle-key/
  // close-panel/export-csv/close-session(+confirm/cancel)).
  const walk = (dir: string): string[] =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .flatMap((e) =>
        e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
      );
  const keys = new Set<string>();
  for (const f of walk(path.join(process.cwd(), 'src')).filter((f) =>
    /\.(ts|tsx)$/.test(f),
  )) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/data-hand-clickable="([^"]+)"/g)) {
      keys.add(m[1]);
    }
  }
  check(
    keys.size === 375,
    'Toàn src: 237 → 375 key phân biệt (+120 GĐ1 làn C + 3 camera-personal-* làn B2 + 15 classroom-* bảng tiến độ lớp, re-baseline 14/12/2026)',
    `keys=${keys.size}`,
  );
  check(
    ['tool-place', 'side-expand', 'tray-tab-results', 'hud-zoom-in', 'hud-quick-tare-balance'].every(
      (k) => keys.has(k),
    ),
    'Key mẫu từng vùng có mặt (tool-place/side/tray/hud)',
  );
}

// ------------------------------------------------------------ §2 cuộn panel
console.log('--- §2: Cuộn panel chụm-kéo dọc vs click/dwell ---');
{
  const PX_PER_MM = 4; // fixture: 12 mm = 48 px
  const base = {
    scrollableId: 'sidebar-equipment',
    holding: false,
    twoHands: false,
    pxPerMm: PX_PER_MM,
  };
  check(HAND_PANEL_SCROLL_CANCEL_MM === 12, 'Ngưỡng hủy click = 12 mm (lộ trình GĐ1)');

  // Kéo dọc lên 80 px (>48) rồi tiếp 40 px: cuộn xuống, suppress click.
  const t1 = new HandPanelScrollTracker();
  t1.update({ ...base, pinching: true, x: 200, y: 300, nowMs: 0 });
  const small = t1.update({ ...base, pinching: true, x: 200, y: 270, nowMs: 50 });
  check(
    !small.scrolling && !small.suppressClick && small.scrollDeltaPx === 0,
    'Kéo 30 px (7,5 mm ≤ 12): chưa cuộn, chưa hủy click',
  );
  const cross = t1.update({ ...base, pinching: true, x: 200, y: 220, nowMs: 100 });
  check(
    cross.scrolling && cross.suppressClick && cross.scrollDeltaPx === 0,
    'Kéo vượt 12 mm dọc: bắt đầu cuộn + hủy click, không nhảy vọt',
  );
  const drag = t1.update({ ...base, pinching: true, x: 200, y: 180, nowMs: 150 });
  check(
    drag.scrolling && drag.scrollDeltaPx === 40 && drag.suppressClick,
    'Kéo tiếp lên 40 px → scrollTop +40 (kéo lên cuộn xuống như chạm)',
  );
  const release = t1.update({ ...base, pinching: false, x: 200, y: 180, nowMs: 200 });
  check(release.suppressClick, 'Buông sau khi cuộn: khung buông vẫn suppress click');
  const after = t1.update({ ...base, pinching: false, x: 200, y: 180, nowMs: 250 });
  check(!after.suppressClick && !after.scrolling, 'Khung sau buông: idle sạch');

  // Chụm giữ yên / kéo nhỏ rồi buông: không suppress → click vẫn bắn.
  const t2 = new HandPanelScrollTracker();
  t2.update({ ...base, pinching: true, x: 200, y: 300, nowMs: 0 });
  t2.update({ ...base, pinching: true, x: 205, y: 290, nowMs: 80 });
  const tapRelease = t2.update({ ...base, pinching: false, x: 205, y: 290, nowMs: 120 });
  check(
    !tapRelease.suppressClick && tapRelease.tapCompleted,
    'Chụm kéo nhỏ rồi buông: tapCompleted (caller click nút tại điểm chụm), không suppress',
  );

  // Kéo ngang trội: hủy click, không cuộn.
  const t3 = new HandPanelScrollTracker();
  t3.update({ ...base, pinching: true, x: 200, y: 300, nowMs: 0 });
  const horiz = t3.update({ ...base, pinching: true, x: 280, y: 305, nowMs: 80 });
  check(
    horiz.suppressClick && !horiz.scrolling && horiz.scrollDeltaPx === 0,
    'Kéo ngang >12 mm: hủy click nhưng không cuộn chéo',
  );

  // Arbitration: holding / twoHands / ngoài vùng / pxPerMm hỏng → không arm.
  for (const [name, over] of [
    ['đang cầm vật', { holding: true }],
    ['2 tay zoom/quay', { twoHands: true }],
    ['ngoài vùng cuộn', { scrollableId: null }],
    ['pxPerMm = 0', { pxPerMm: 0 }],
  ] as const) {
    const t = new HandPanelScrollTracker();
    t.update({ ...base, ...over, pinching: true, x: 200, y: 300, nowMs: 0 });
    const out = t.update({ ...base, ...over, pinching: true, x: 200, y: 180, nowMs: 80 });
    check(!out.scrolling && !out.suppressClick, `Không arm khi ${name} (không tranh cầm/zoom/quay)`);
  }

  // Ma trận nhầm chéo: dwell trên nút trong panel — không cuộn thì click
  // sau 700 ms; đang cuộn (suppress) caller reset dwell nên không click.
  const dwell = new HandCursorDwellTracker();
  let clicked = false;
  for (let ms = 0; ms <= 750; ms += 50) {
    const out = dwell.update({
      rawX: 200, rawY: 300, targetKey: 'tool-place#1',
      targetCenter: { x: 200, y: 300 }, pinching: false, nowMs: ms,
      viewportWidth: 1280, viewportHeight: 800,
    });
    clicked = clicked || out.clicked;
  }
  check(clicked, 'Dwell yên trên nút 700 ms → click (cuộn không phá dwell)');
  // Hợp đồng tích hợp: đang arm trong vùng cuộn thì đóng băng dwell
  // (chụm-click 150 ms sẽ bắn trước khi kéo chậm vượt 12 mm nếu không).
  const dwell2 = new HandCursorDwellTracker();
  const scroll = new HandPanelScrollTracker();
  let clickedWhileScroll = false;
  scroll.update({ ...base, pinching: true, x: 200, y: 300, nowMs: 0 });
  for (let ms = 50; ms <= 900; ms += 50) {
    const s = scroll.update({ ...base, pinching: true, x: 200, y: 300 - ms / 5, nowMs: ms });
    if (s.scrollableId) continue; // đóng băng dwell khi đang arm/cuộn
    const out = dwell2.update({
      rawX: 200, rawY: 300 - ms / 5, targetKey: 'tool-place#1',
      targetCenter: { x: 200, y: 300 }, pinching: true, nowMs: ms,
      viewportWidth: 1280, viewportHeight: 800,
    });
    clickedWhileScroll = clickedWhileScroll || out.clicked;
  }
  const scrollRelease = scroll.update({ ...base, pinching: false, x: 200, y: 120, nowMs: 950 });
  check(
    !clickedWhileScroll && scrollRelease.suppressClick && !scrollRelease.tapCompleted,
    'Kéo cuộn chậm qua nút: dwell đóng băng + suppress, không click nhầm, không tap',
  );

  check(
    clampHandScrollTop(-5, 100) === 0 &&
      clampHandScrollTop(150, 100) === 100 &&
      clampHandScrollTop(40, 100) === 40 &&
      clampHandScrollTop(40, 0) === 0,
    'clampHandScrollTop kẹp [0, max]',
  );
}

// ------------------------------------------------------------ §3 intent
console.log('--- §3: Lớp ý định highlight/abstain/ghost (WF-08/01/12) ---');
{
  check(
    Object.keys(INTENT_PILOT_META).sort().join(',') === 'WF-01,WF-08,WF-12',
    'Metadata đúng 3 workflow thí điểm WF-08/01/12',
  );
  const bal = { instanceId: 'bal1', assetId: 'OL3D-EQP-BAL-0001', position: { x: 0, y: 0, z: 0 }, guardEligible: true, dockPosition: { x: 0, y: 0.1, z: 0 }, dockRadiusM: 0.165 };
  const bkr = { instanceId: 'bkr1', assetId: 'OL3D-EQP-BKR-0001', position: { x: 0.2, y: 0, z: 0 }, guardEligible: true };
  const lev = { instanceId: 'lev1', assetId: 'OL3D-EQP-LEV-0001', position: { x: -0.1, y: 0, z: 0 }, guardEligible: true };
  const rhe = { instanceId: 'rhe1', assetId: 'OL3D-EQP-RHE-0001', position: { x: 0.15, y: 0, z: 0 }, guardEligible: true };
  const psu = { instanceId: 'psu1', assetId: 'OL3D-EQP-PSU-0001', position: { x: -0.25, y: 0, z: 0 }, guardEligible: true };

  const wf01 = evaluateHandIntent({
    workflowId: 'WF-01', stepIndex: 0,
    handPosition: { x: 0.03, y: 0, z: 0 }, handVelocity: { x: -0.1, y: 0, z: 0 },
    holding: null, candidates: [bal, bkr],
  });
  check(wf01.kind === 'highlight' && wf01.instanceId === 'bal1' && wf01.verb === 'press',
    'WF-01 bước nguồn cân: highlight cân (press), không highlight cốc');
  const wf08 = evaluateHandIntent({
    workflowId: 'WF-08', stepIndex: 1,
    handPosition: { x: -0.08, y: 0, z: 0 }, holding: null, candidates: [lev, bal],
  });
  check(wf08.kind === 'highlight' && wf08.instanceId === 'lev1' && wf08.verb === 'adjust',
    'WF-08: highlight đòn bẩy (adjust)');
  const wf12 = evaluateHandIntent({
    workflowId: 'WF-12', stepIndex: 2,
    handPosition: { x: 0.13, y: 0, z: 0 }, handVelocity: { x: 0.05, y: 0, z: 0 },
    holding: null, candidates: [rhe, psu],
  });
  check(wf12.kind === 'highlight' && wf12.instanceId === 'rhe1',
    'WF-12 bước chỉnh: tay hướng biến trở → highlight biến trở, không phải PSU xa hơn');

  // Abstain: hòa 2 ứng viên cùng đích, guard cấm, xa, workflow lạ.
  const tie = evaluateHandIntent({
    workflowId: 'WF-12', stepIndex: 2,
    handPosition: { x: -0.05, y: 0, z: 0 }, holding: null,
    candidates: [
      { ...rhe, position: { x: 0.05, y: 0, z: 0 } },
      { ...psu, position: { x: -0.15, y: 0, z: 0 } },
    ],
  });
  check(tie.kind === 'abstain', 'Hòa 2 ứng viên cách đều tay → abstain, không đoán', JSON.stringify(tie));
  const guardOff = evaluateHandIntent({
    workflowId: 'WF-01', stepIndex: 0,
    handPosition: { x: 0.01, y: 0, z: 0 }, holding: null,
    candidates: [{ ...bal, guardEligible: false }],
  });
  check(guardOff.kind === 'abstain', 'Guard cấm (guardEligible=false) → abstain dù tay sát vật');
  const far = evaluateHandIntent({
    workflowId: 'WF-01', stepIndex: 0,
    handPosition: { x: 0.9, y: 0, z: 0 }, holding: null, candidates: [bal],
  });
  check(far.kind === 'abstain', 'Tay xa đích >0,35 m → abstain');
  const unknown = evaluateHandIntent({
    workflowId: 'WF-99', stepIndex: 0,
    handPosition: { x: 0, y: 0, z: 0 }, holding: null, candidates: [bal],
  });
  check(unknown.kind === 'abstain', 'Workflow chưa khai metadata → lớp ý định tắt (abstain)');

  // Ghost dock WF-01: cầm cốc gần đĩa cân.
  const ghost = evaluateHandIntent({
    workflowId: 'WF-01', stepIndex: 1,
    handPosition: { x: 0.05, y: 0.15, z: 0 },
    holding: { instanceId: 'bkr1', assetId: 'OL3D-EQP-BKR-0001', position: { x: 0.05, y: 0.15, z: 0 } },
    candidates: [bal, bkr],
  });
  check(
    ghost.kind === 'ghost-dock' && ghost.destinationInstanceId === 'bal1' &&
      ghost.ghostPosition.x === 0 && ghost.ghostPosition.y === 0.1,
    'WF-01 cầm cốc trong bán kính dock → ghost tại đúng dockPosition đĩa cân',
  );
  const ghostFar = evaluateHandIntent({
    workflowId: 'WF-01', stepIndex: 1,
    handPosition: { x: 0.5, y: 0.15, z: 0 },
    holding: { instanceId: 'bkr1', assetId: 'OL3D-EQP-BKR-0001', position: { x: 0.5, y: 0.15, z: 0 } },
    candidates: [bal],
  });
  check(ghostFar.kind === 'abstain', 'Cầm cốc ngoài bán kính dock → không ghost');
  const holdingOther = evaluateHandIntent({
    workflowId: 'WF-01', stepIndex: 1,
    handPosition: { x: 0.05, y: 0.15, z: 0 },
    holding: { instanceId: 'lev1', assetId: 'OL3D-EQP-LEV-0001', position: { x: 0.05, y: 0.15, z: 0 } },
    candidates: [bal],
  });
  check(holdingOther.kind === 'abstain', 'Đang cầm vật không phải đích bước → abstain');

  // Nhãn tối đa 3 + không lệnh hành động trong output.
  const withValue = evaluateHandIntent({
    workflowId: 'WF-01', stepIndex: 0,
    handPosition: { x: 0.03, y: 0, z: 0 }, holding: null,
    candidates: [bal], valueLabel: '0.00 g',
  });
  check(
    withValue.kind === 'highlight' && withValue.labels.length === 3 &&
      withValue.labels.map((l) => l.role).join(',') === 'name,action,value',
    'Nhãn đúng ngân sách [tên]-[hành động]-[giá trị caller cấp], tối đa 3',
  );
  const outKeys = JSON.stringify([wf01, ghost]);
  check(
    !/grab|release|click|ignite|powerOn/.test(outKeys.replace(/"verb":"[a-z]+"/g, '')),
    'Output intent không chứa lệnh grab/release/click/châm lửa (chỉ highlight/ghost)',
  );

  // ~10 Hz throttle.
  const pilot = new HandIntentPilot();
  const input: HandIntentInput = {
    workflowId: 'WF-01', stepIndex: 0,
    handPosition: { x: 0.03, y: 0, z: 0 }, holding: null, candidates: [bal],
  };
  const first = pilot.evaluate(input, 1000);
  const cached = pilot.evaluate({ ...input, handPosition: { x: 0.9, y: 0, z: 0 } }, 1050);
  const fresh = pilot.evaluate({ ...input, handPosition: { x: 0.9, y: 0, z: 0 } }, 1100);
  check(
    first.kind === 'highlight' && cached === first && fresh.kind === 'abstain',
    'HandIntentPilot ~10 Hz: <100 ms trả cache, ≥100 ms tính lại',
  );
}

// ------------------------------------------------------------ §4 quỹ đạo rơi
console.log('--- §4: Ghost dock không đổi quỹ đạo rơi ---');
{
  const heldPos = { x: 0.05, y: 0.3, z: 0.02 };
  const input: HandIntentInput = {
    workflowId: 'WF-01', stepIndex: 1,
    handPosition: { ...heldPos },
    holding: { instanceId: 'bkr1', assetId: 'OL3D-EQP-BKR-0001', position: heldPos },
    candidates: [
      { instanceId: 'bal1', assetId: 'OL3D-EQP-BAL-0001', position: { x: 0, y: 0, z: 0 }, guardEligible: true, dockPosition: { x: 0, y: 0.1, z: 0 }, dockRadiusM: 0.4 },
    ],
  };
  const frozen = JSON.parse(JSON.stringify(input)) as HandIntentInput;
  Object.freeze(frozen);
  Object.freeze(frozen.holding);
  Object.freeze(frozen.holding!.position);
  Object.freeze(frozen.candidates);
  frozen.candidates.forEach((c) => { Object.freeze(c); Object.freeze(c.position); });
  let ghostOk = false;
  try {
    ghostOk = evaluateHandIntent(frozen).kind === 'ghost-dock';
  } catch {
    ghostOk = false;
  }
  check(ghostOk, 'evaluateHandIntent chạy trên input đóng băng (không sửa input)');
  check(
    heldPos.x === 0.05 && heldPos.y === 0.3 && heldPos.z === 0.02,
    'Vị trí vật đang cầm không bị ghost dịch chuyển',
  );
  // Quỹ đạo rơi thẳng độc lập: x/z hằng, y = y0 - g t²/2 — có ghost hay
  // không, cùng điểm buông cho cùng quỹ đạo (ghost chỉ là bóng vẽ).
  const trajectory = (p: { x: number; y: number; z: number }) =>
    [0, 0.1, 0.2, 0.247].map((t) => ({ x: p.x, y: Math.max(0, p.y - 4.905 * t * t), z: p.z }));
  const withGhost = trajectory(heldPos);
  evaluateHandIntent(input);
  const afterGhost = trajectory(heldPos);
  check(
    JSON.stringify(withGhost) === JSON.stringify(afterGhost) &&
      withGhost.every((p) => p.x === heldPos.x && p.z === heldPos.z),
    'Quỹ đạo rơi thẳng tại điểm buông giống hệt trước/sau ghost (không teleport về dock)',
  );
}

// ------------------------------------------------------------ §5 điểm nối DOM
console.log('--- §5: Vùng cuộn + tool-place + recent-search tay bấm được ---');
{
  const sidebar = read('src/components/student/StudentEquipmentSidebar.tsx');
  const tray = read('src/components/student/StudentBottomPanelsRow.tsx');
  const ws = read('src/components/panels/BottomWorkspaceTray.tsx');
  const hud = read('src/three-runtime/LabViewport3D.tsx');
  check(
    count(sidebar, 'data-hand-scrollable="sidebar-equipment"') === 1 &&
      count(tray, 'data-hand-scrollable="tray-student"') === 1 &&
      count(ws, 'data-hand-scrollable="tray-workspace"') === 1 &&
      count(hud, 'data-hand-scrollable="hud-scene-summary"') === 1,
    '4 vùng cuộn có data-hand-scrollable cho làn tích hợp nối tracker',
  );
  check(
    count(sidebar, 'data-hand-clickable="tool-place"') === 1 &&
      sidebar.includes('handlePlaceAssetOnTable(asset.assetId)'),
    'Nút tool-place đặt thiết bị lên bàn (tay không double-click/chuột phải được)',
  );
  check(
    count(sidebar, 'e.detail === 0') === 3,
    '3 nút recent-search: onClick detail=0 cho el.click() của tay, chuột giữ onMouseDown',
  );
  const intent = read('src/hand-tracking/handIntent.ts');
  const cursor = read('src/hand-tracking/handCursor.ts');
  check(
    !/onNotify|notifyInstrumentFeedback|toast\(/.test(intent + cursor),
    'Module mới không bắn toast (chỉ highlight/ghost/abstain; nhãn ≤3 đã khóa ở §3)',
  );
}

console.log(`\n=== GĐ1 làn C: ${passed} PASS, ${failed} FAIL ===`);
process.exit(failed > 0 ? 1 : 0);
