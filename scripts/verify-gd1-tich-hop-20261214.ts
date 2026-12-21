/**
 * GĐ1 Iron Man 14/12/2026 — làn tích hợp + kiểm chứng độc lập: khóa các
 * điểm nối live của 3 làn (A dwell/slider, B2 fine/clutch, C phủ
 * nút/cuộn/ý định) vào App/viewport/panel.
 *
 * Kiểm: (1) neo slider thật từ scene graph (mesh knob + ray + profile
 * part), fail-closed khi thiếu ray/kệ; (2) effect slider → đường chuột
 * inspector (evaluateOutputs + handleUpdateInstanceState + merge tươi +
 * rheostatAdjusted); (3) cuộn panel arm đóng băng dwell + tapCompleted
 * click neo + suppress; (4) ý định ghost không đổi input/quỹ đạo ở
 * tầng nối; (5) fine/clutch viewport đọc; (6) i18n verb khớp vi/en;
 * (7) van boolean cố ý chưa neo (lệch stateKey/cờ hoạt ảnh tạm);
 * (8) parity chuột (inspector/click/wheel nguyên); (9) entry < trần.
 *
 * KHÔNG đo được bằng harness: tay thật (dwell/slider/cuộn/fine/clutch/
 * ý định trên camera thật), vòng tiến trình nhìn thật — chờ 1 lượt
 * thử tay thật của user.
 *
 * Chạy: npx tsx scripts/verify-gd1-tich-hop-20261214.ts (build trước
 * cho check entry).
 */
import * as fs from 'node:fs';
import { Group, Mesh, BoxGeometry, CylinderGeometry, MeshBasicMaterial } from 'three';
import { buildHandSliderAnchors } from '../src/hand-tracking/handButtonAnchors';
import { HandPanelScrollTracker, clampHandScrollTop } from '../src/hand-tracking/handCursor';
import { evaluateHandIntent } from '../src/hand-tracking/handIntent';
import { getDeviceControlProfile } from '../src/device-control/DeviceControlProfilesData';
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
const read = (f: string) => fs.readFileSync(f, 'utf8');
const app = read('src/App.tsx');
const vp = read('src/three-runtime/LabViewport3D.tsx');
const panel = read('src/components/hand-tracking/HandCameraPanel.tsx');
const anchorsSrc = read('src/hand-tracking/handButtonAnchors.ts');
const inspector = read('src/components/panels/DeviceControlInspector.tsx');
const vi = read('src/i18n/vi.ts');
const en = read('src/i18n/en.ts');

console.log('--- §1: neo slider từ scene graph + profile part ---');
function rheoInstance(slot: string, yaw = 0): SceneInstance {
  return {
    instanceId: 'rheo-1',
    assetId: 'OL3D-EQP-RHE-0001',
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: { positionM: [0.1, 0, 0.05], rotationRad: [0, yaw, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: { attachmentSlot: slot, rheostatOhms: 10 },
  } as unknown as SceneInstance;
}
function rheoGroup(withRail = true): Group {
  const g = new Group();
  g.position.set(0.1, 0.9, 0.05);
  const knob = new Mesh(new CylinderGeometry(0.02, 0.022, 0.012, 32), new MeshBasicMaterial());
  knob.name = 'knob';
  knob.position.y = 0.056;
  g.add(knob);
  if (withRail) {
    const rail = new Mesh(new BoxGeometry(0.09, 0.002, 0.012), new MeshBasicMaterial());
    rail.name = 'rheostat_rail';
    rail.position.y = 0.051;
    g.add(rail);
  }
  return g;
}
{
  const anchors = buildHandSliderAnchors(
    [rheoInstance('bench')],
    () => 'rheostat',
    () => rheoGroup(),
    0.9,
  );
  check(anchors.length === 1, 'biến trở trên bàn → đúng 1 neo slider');
  const a = anchors[0];
  check(
    a?.sliderId === 'rheostat_slider' && a?.stateKey === 'rheostatOhms',
    'sliderId/stateKey từ part rheostat_slider của profile',
    JSON.stringify(a),
  );
  check(a?.min === 0 && a?.max === 20 && a?.step === 0.1, 'min/max/step 0/20/0,1 từ profile part');
  check(Math.abs((a?.travelM ?? 0) - 0.09) < 1e-9, 'travelM = bề rộng ray thật 0,09 m từ geometry');
  check(
    Math.abs((a?.x ?? 0) - 0.1) < 1e-9 && Math.abs((a?.heightM ?? 0) - 0.056) < 1e-9,
    'tâm neo = mesh knob (world − mặt bàn)',
  );
  const yawed = buildHandSliderAnchors(
    [rheoInstance('bench', Math.PI / 2)],
    () => 'rheostat',
    () => rheoGroup(),
    0.9,
  )[0];
  check(
    Math.abs((yawed?.axis[0] ?? 1)) < 1e-9 && Math.abs((yawed?.axis[2] ?? 0) + 1) < 1e-9,
    'trục local +X xoay theo yaw 90° → (0,0,−1)',
    JSON.stringify(yawed?.axis),
  );
  check(
    buildHandSliderAnchors([rheoInstance('shelf')], () => 'rheostat', () => rheoGroup(), 0.9).length === 0,
    'biến trở trên kệ → không neo (ngoài tầm với)',
  );
  check(
    buildHandSliderAnchors([rheoInstance('bench')], () => 'rheostat', () => rheoGroup(false), 0.9).length === 0,
    'thiếu ray thật → không neo (fail-closed, không bịa travelM)',
  );
  check(
    app.includes('sliderAnchors: handSliderAnchors') &&
      app.includes('onHandSliderAnchors={setHandSliderAnchors}'),
    'App buildCtx cấp sliderAnchors + viewport đẩy neo lên (2 viewport)',
  );
  check(
    vp.includes('buildHandSliderAnchors(') && vp.includes('onHandSliderAnchorsRef.current?.(sliderAnchors)'),
    'viewport dựng neo slider cùng nhịp sync neo nút',
  );
}

console.log('--- §2: slider effect → đường chuột inspector ---');
{
  check(app.includes("case 'dispatch-slider-value':"), 'App nhận effect dispatch-slider-value');
  check(
    app.includes('profile.evaluateOutputs') && app.includes('nextState'),
    'App chốt qua evaluateOutputs(nextState) như handlePartChange chuột',
  );
  check(
    app.includes('handleUpdateInstanceStateRef.current?.(instanceId'),
    'App ghi qua handleUpdateInstanceState (merge prev + rheostatAdjusted tự bật)',
  );
  check(
    app.includes('sceneInstancesRef.current.find') && app.includes('[stateKey]: value'),
    'nextState merge từ instanceState tươi (mirror ref), không snapshot cũ',
  );
  check(
    app.includes("import('./device-control/DeviceControlProfilesData')") &&
      !app.includes("from './device-control/DeviceControlProfilesData'"),
    'profile nạp lười dynamic import — không kéo vào chunk chính',
  );
  check(app.includes('handSliderSeqRef'), 'seq chống áp giá trị slider cũ khi nạp module bất đồng bộ');
  check(
    app.includes('effectivePatch.rheostatAdjusted = true'),
    'handleUpdateInstanceState tự bật rheostatAdjusted khi rheostatOhms đổi (guard WF-12)',
  );
  const profile = getDeviceControlProfile('rheostat');
  const outputs = profile?.evaluateOutputs?.({ rheostatOhms: 12.5, rheostatAdjusted: false });
  check(outputs?.rheostatOhms === 12.5, 'evaluateOutputs biến trở giữ giá trị kéo (12,5 Ω)');
  check(
    app.includes("case 'dispatch-button-dwell':") &&
      app.includes("'openlab:hand-button-dwell'") &&
      app.includes("case 'dispatch-slider-drag-state':") &&
      app.includes("'openlab:hand-slider-drag-state'"),
    'App chuyển tiếp dwell/slider-drag-state cho viewport vẽ',
  );
  check(
    vp.includes("addEventListener('openlab:hand-button-dwell'") &&
      vp.includes("addEventListener('openlab:hand-slider-drag-state'") &&
      vp.includes('gd1DwellRingRef') &&
      vp.includes('gd1SliderRingRef'),
    'viewport nghe dwell/slider + vẽ vòng tiến trình/tô sáng tay cầm',
  );
}

console.log('--- §3: van boolean (GĐ1 chưa neo → Ngày 3 đã neo sau thống nhất) ---');
{
  // Iron Man Ngày 3 (21/12/2026): khóa chuẩn isValveOpen + transition
  // bảo toàn xong mới neo van; check cũ "chưa neo" cập nhật theo
  // trạng thái mới, luật không bịa state tuyến tính giữ nguyên.
  check(
    anchorsSrc.includes('buildHandValveAnchors') &&
      anchorsSrc.includes('isValveOpen') &&
      app.includes('handleValveToggle'),
    'van đã neo sau thống nhất khóa chuẩn + transition bảo toàn',
  );
  check(
    !anchorsSrc.includes("sliderId: 'stopcock"),
    'không bịa neo/state tuyến tính cho van boolean',
  );
}

console.log('--- §4: fine/clutch viewport (làn B2) ---');
{
  check(
    vp.includes('prev.fineMode = d.fineMode === true') &&
      vp.includes('prev.clutchActive = d.clutchActive === true'),
    'viewport đọc fineMode/clutchActive từ HandCursorDetail',
  );
  check(
    vp.includes('hc.fineMode ? 0.55 : 0.25') && vp.includes('gd1FineRingRef'),
    'fine: bóng đáp rõ hơn + vòng quanh vật đang cầm',
  );
  check(
    vp.includes('handJointColorHex(hc.grabbing || hc.clutchActive)') &&
      vp.includes('layout.handClutchRest'),
    'clutch: giữ khớp vàng + nhãn nghỉ tay',
  );
  check(
    panel.includes('isGrabPinch(lmA, calibRef.current.pinchOn)'),
    'pinchOn cá nhân đã truyền sẵn mọi cổng isGrabPinch của panel (không cần đường mới)',
  );
}

console.log('--- §5: cuộn panel live (làn C) ---');
{
  check(
    panel.includes("closest?.(\n                  '[data-hand-scrollable]'") ||
      panel.includes("'[data-hand-scrollable]'"),
    "panel tìm vùng cuộn bằng closest('[data-hand-scrollable]')",
  );
  check(
    panel.includes('cursorScrollRef.current.update({') &&
      panel.includes('clampHandScrollTop(') &&
      panel.includes('scrollEl.scrollTop = clampHandScrollTop'),
    'nuôi HandPanelScrollTracker + áp scrollTop đã kẹp',
  );
  check(
    panel.includes('scrollOut.tapCompleted') && panel.includes('anchorClickable.click()'),
    'tapCompleted → click nút neo lúc bắt đầu chụm',
  );
  check(
    panel.includes('ĐÓNG BĂNG dwell') && panel.includes('cursorDwellRef.current.reset()'),
    'arm cuộn đóng băng dwell (không nuôi dwell tracker lúc chụm)',
  );
  check(panel.includes('CHƯA CHỐT') && panel.includes('window.innerHeight / 400'),
    'pxPerMm khởi đầu ghi CHƯA CHỐT');
  // Runtime tracker: arm → kéo dọc vượt ngưỡng → cuộn + suppress; tap ngắn → tapCompleted.
  const tr = new HandPanelScrollTracker();
  const base = { x: 100, y: 100, scrollableId: 'sidebar-equipment', holding: false, twoHands: false, pxPerMm: 2.7, nowMs: 0 };
  tr.update({ ...base, pinching: true });
  const drag = tr.update({ ...base, pinching: true, y: 60, nowMs: 100 });
  check(drag.suppressClick && drag.scrolling, 'kéo dọc >12 mm → scrolling + suppressClick (hủy dwell/click)');
  const cont = tr.update({ ...base, pinching: true, y: 40, nowMs: 150 });
  check(cont.scrollDeltaPx === 20, 'kéo tiếp → scrollDeltaPx theo delta tay', String(cont.scrollDeltaPx));
  const rel = tr.update({ ...base, pinching: false, y: 40, nowMs: 200 });
  check(rel.suppressClick && !rel.tapCompleted, 'buông sau kéo → vẫn suppress, không tap');
  const tr2 = new HandPanelScrollTracker();
  tr2.update({ ...base, pinching: true });
  tr2.update({ ...base, pinching: true, y: 104, nowMs: 80 });
  const tap = tr2.update({ ...base, pinching: false, y: 104, nowMs: 120 });
  check(tap.tapCompleted && !tap.suppressClick, 'chụm ngắn trong vùng cuộn → tapCompleted (click neo)');
  check(clampHandScrollTop(9999, 500) === 500 && clampHandScrollTop(-5, 500) === 0,
    'clampHandScrollTop kẹp [0, max]');
}

console.log('--- §6: ý định thí điểm live + ghost không đổi quỹ đạo ---');
{
  check(
    vp.includes('handIntentPilotRef.current.evaluate(') &&
      vp.includes('window.setInterval(tick, 100)'),
    'viewport nuôi pilot ý định 10 Hz trong guide pilot',
  );
  check(
    vp.includes('checkHandRedock({') && vp.includes('HAND_REDOCK_PAN_RADIUS_M') &&
      vp.includes('dockPosition:'),
    'dockPosition/dockRadiusM từ logic dock thật (checkHandRedock + bán kính đĩa cân)',
  );
  check(
    vp.includes('guardEligible: isTarget || isDestination'),
    'guardEligible từ metadata bước (đích/đích-dock), bước xong thì abstain',
  );
  const tickStart = vp.indexOf('const tick = () => {');
  const tickEnd = vp.indexOf('const id = window.setInterval(tick, 100);');
  const tickSrc = vp.slice(tickStart, tickEnd);
  check(
    tickStart > 0 && tickEnd > tickStart &&
      !tickSrc.includes('onUpdateInstanceState') &&
      !tickSrc.includes('commitHand') &&
      !tickSrc.includes('dispatchEvent'),
    'tầng nối ý định không ghi state/không dispatch lệnh — ghost không đổi quỹ đạo rơi',
  );
  const input = {
    workflowId: 'WF-01',
    stepIndex: 1,
    handPosition: { x: 0, y: 0.1, z: 0 },
    holding: { instanceId: 'bkr-1', assetId: 'OL3D-EQP-BKR-0001', position: { x: 0, y: 0.1, z: 0 } },
    candidates: [
      {
        instanceId: 'bal-1',
        assetId: 'OL3D-EQP-BAL-0001',
        position: { x: 0.02, y: 0, z: 0 },
        guardEligible: true,
        dockPosition: { x: 0.02, y: 0.068, z: 0 },
        dockRadiusM: 0.165,
      },
    ],
  };
  const frozen = JSON.stringify(input);
  const out = evaluateHandIntent(input);
  check(out.kind === 'ghost-dock', 'WF-01 cầm cốc gần đĩa cân → ghost-dock');
  check(JSON.stringify(input) === frozen, 'evaluateHandIntent không sửa input (vật/quỹ đạo nguyên)');
  check(
    out.kind === 'ghost-dock' && out.labels.length <= 3,
    'nhãn ý định ≤3 ([tên]—[hành động]—[giá trị])',
  );
  for (const verb of ['Grab', 'Press', 'Place', 'Pour', 'Adjust', 'Connect']) {
    check(
      vi.includes(`handIntentVerb${verb}:`) && en.includes(`handIntentVerb${verb}:`),
      `i18n verb ${verb} có cả vi+en`,
    );
  }
  check(vi.includes('handClutchRest:') && en.includes('handClutchRest:'), 'i18n handClutchRest vi+en');
}

console.log('--- §7: parity chuột + entry ---');
{
  check(
    inspector.includes('const handlePartChange = (key: string, value: any) => {') &&
      inspector.includes('onUpdateInstanceState(selectedInstance.instanceId, {'),
    'chuột inspector handlePartChange nguyên đường cũ',
  );
  check(
    panel.includes('if (out.clicked && clickable) clickable.click();'),
    'click nút DOM bằng dwell/chụm ngoài vùng cuộn nguyên như cũ',
  );
  const tray = read('src/components/panels/BottomWorkspaceTray.tsx');
  check(tray.includes('overflow-y-auto'), 'cuộn chuột/wheel panel nguyên (overflow gốc không đụng)');
  const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  const entry = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
  check(entry > 0 && entry < 1048576, `entry ${entry} B < trần 1.048.576 B`, `${entry} B`);
  console.log(`  INFO: entry = ${entry} B (dư ${1048576 - entry} B tới trần cứng)`);
}

console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
