/**
 * Vòng 79 — Verify tay trong modal mạng nơ-ron (cầu PointerEvent tổng hợp).
 * Chạy: npx tsx scripts/verify-vong79-tay-trong-mang-noron.ts
 *
 * Mọi check đo trạng thái thật: grep file thật, chạy harness thuần trên
 * handCanvasBridge thật (import trực tiếp), fixture layout tái lập
 * nguyên văn computeTargetPositions của modal trên topology thật,
 * dist thật sau build. Tay thật M9 là (chưa đo) — không check nào ở
 * đây tuyên bố số tay thật. Exit 1 khi có FAIL.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  HandCanvasBridge,
  findHandEdgeAtPoint,
  hitTestHandCanvas,
  parseHandCanvasData,
  type HandCanvasData,
} from '../src/hand-tracking/handCanvasBridge';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
  CATEGORY_META,
  type DeviceCategory,
} from '../src/domain/neuralNetworkTopology';

let pass = 0;
let fail = 0;
const failures: string[] = [];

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

function read(path: string): string {
  return readFileSync(path, 'utf-8');
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

const modal = read('src/components/modals/NeuralDeviceNetworkModal.tsx');
const panel = read('src/components/hand-tracking/HandCameraPanel.tsx');
const topNav = read('src/components/navigation/TopNavBar.tsx');
const overlay = read('src/components/layout/OverlayStack.tsx');
const app = read('src/App.tsx');
const handCursor = read('src/hand-tracking/handCursor.ts');
const vi = read('src/i18n/vi.ts');
const en = read('src/i18n/en.ts');

// §1 — Marker + key DOM (B1/B4)
check('§1.1 marker data-hand-canvas trên <canvas> đúng 1', count(modal, 'data-hand-canvas="neural-network"') === 1);
check('§1.2 modal ghi kênh dataset handCanvasData', modal.includes('canvas.dataset.handCanvasData'));
const expectedKeys = [
  'neural-open', 'neural-sidebar-open', 'neural-view-canvas', 'neural-view-table',
  'neural-mode', 'neural-challenge', 'neural-fullscreen', 'neural-minimize',
  'neural-close', 'neural-sidebar-close', 'neural-search-clear',
  'neural-experiment-clear', 'neural-experiment', 'neural-deploy-cluster',
  'neural-device-card', 'neural-device-add', 'neural-experiment-dismiss',
  'neural-detail-open', 'neural-node-deselect', 'neural-popup-listen',
  'neural-popup-close', 'neural-popup-deploy', 'neural-zoom-in',
  'neural-zoom-out', 'neural-reset', 'neural-drawer-toggle', 'neural-signal',
  'neural-sound', 'neural-export-png', 'neural-theme', 'neural-layout',
  'neural-help', 'neural-drawer-close', 'neural-drawer-edge', 'neural-restore',
];
const allKeySrc = modal + topNav + overlay + app;
const missingKeys = expectedKeys.filter((k) => !allKeySrc.includes(`"${k}"`) && !allKeySrc.includes(`'${k}'`));
check('§1.3 đủ 35 chuỗi key (32 + 3 popup)', expectedKeys.length === 35 && missingKeys.length === 0, missingKeys.join(','));
check('§1.4 neural-open ×3 TopNavBar', count(topNav, 'data-hand-clickable="neural-open"') === 3);
check('§1.5 neural-close đủ 4 nút (2 modal + 2 pill qua prop)', count(modal, 'data-hand-clickable="neural-close"') === 2 && count(overlay, 'data-hand-clickable={handCloseKey}') === 2 && app.includes('handCloseKey="neural-close"'));
check('§1.6 neural-device-add dùng chung 2 vị trí', count(modal, 'data-hand-clickable="neural-device-add"') === 2);
check('§1.7 neural-restore qua prop pill + App truyền cho instance neural', overlay.includes('data-hand-clickable={handRestoreKey}') && app.includes('handRestoreKey="neural-restore"'));
check('§1.8 marker kéo popup data-hand-drag đúng 1', count(modal, 'data-hand-drag="neural-popup"') === 1);
const selectLine = modal.split('\n').find((l) => l.includes('<select'));
check('§1.9 không key trên <select> khối lớp', !!selectLine && !selectLine.includes('data-hand-clickable'));
const searchInputs = modal.split('\n').filter((l) => l.includes('<input'));
check('§1.10 không key trên ô tìm kiếm', searchInputs.length > 0 && searchInputs.every((l) => !l.includes('data-hand-clickable')));
const preExisting = ['stopwatch-start', 'stopwatch-stop', 'pour-to-beaker'];
check('§1.11 35 chuỗi mới không trùng key hiện có', expectedKeys.every((k) => !preExisting.includes(k)));
check('§1.12 i18n handCanvasHint vi+en', vi.includes('handCanvasHint:') && en.includes('handCanvasHint:'));

// §2 — Cầu nối thuần + cổng 9-A1 (B2) trên fixture dữ liệu mẫu
function fixtureData(): HandCanvasData {
  return {
    nodes: [
      { id: 'A', x: 200, y: 200, r: 20, filtered: false },
      { id: 'B', x: 400, y: 200, r: 16, filtered: false },
      { id: 'C', x: 200, y: 400, r: 18, filtered: true },
    ],
    edges: [{ source: 'A', target: 'B' }],
    cam: { x: 0, y: 0, zoom: 1 },
    w: 800,
    h: 600,
  };
}
const fd = fixtureData();
const hitNear = hitTestHandCanvas(fd, 215, 205);
check('§2.1 hit nút gần nhất trong radius+24', hitNear?.kind === 'node' && hitNear.id === 'A');
const hitSlack = hitTestHandCanvas(fd, 200 + 20 + 20, 200);
check('§2.2 vành slack 8–24 px vẫn trúng nút gần nhất', hitSlack?.kind === 'node' && hitSlack.id === 'A');
check('§2.3 ngoài slack → null (vùng trống)', hitTestHandCanvas(fd, 700, 550) === null);
check('§2.4 nút lọc ẩn không hit được', hitTestHandCanvas(fd, 200, 400)?.kind !== 'node');
const hitEdge = hitTestHandCanvas(fd, 300, 212);
check('§2.5 hit cạnh gần nhất trong 24 px', hitEdge?.kind === 'edge' && hitEdge.source === 'A' && hitEdge.target === 'B');
// Parity Bezier: ngưỡng 14 px của cầu nối khớp công thức modal (cùng điểm vào → cùng cạnh).
check('§2.6 parity Bezier ở ngưỡng 14 px', findHandEdgeAtPoint(fd, 300, 206, 14)?.source === 'A' && findHandEdgeAtPoint(fd, 300, 230, 14) === null);

function driveBridge(steps: { x: number; y: number; pinching: boolean; nowMs: number }[]) {
  const bridge = new HandCanvasBridge();
  const events: { type: string; clientX: number; clientY: number; deltaY?: number }[] = [];
  for (const s of steps) {
    events.push(...bridge.update({ ...s, data: fd, rectLeft: 0, rectTop: 0 }));
  }
  return events;
}
// Cổng giữ: chụm trên nút, dịch 10 px, buông → chọn tại snap tâm (down/up cùng tọa độ tâm).
const gateHold = driveBridge([
  { x: 215, y: 205, pinching: true, nowMs: 0 },
  { x: 215, y: 205, pinching: true, nowMs: 200 },
  { x: 225, y: 205, pinching: true, nowMs: 250 },
  { x: 225, y: 205, pinching: false, nowMs: 300 },
]);
const ghDown = gateHold.filter((e) => e.type === 'pointerdown');
const ghUp = gateHold.filter((e) => e.type === 'pointerup');
check('§2.7 cổng giữ: 1 chụm → đúng 1 down, snap về tâm nút', ghDown.length === 1 && ghDown[0].clientX === 200 && ghDown[0].clientY === 200);
check('§2.8 cổng giữ: dịch 10 px + buông → up tại tâm (chọn, không kéo)', ghUp.length === 1 && ghUp[0].clientX === 200 && gateHold.every((e) => e.type !== 'pointermove' || e.clientX === 200));
// Qua cổng: dịch 30 px → move thật (modal thấy dist > 8 → kéo ra bàn).
const gateOpen = driveBridge([
  { x: 200, y: 200, pinching: true, nowMs: 0 },
  { x: 200, y: 200, pinching: true, nowMs: 200 },
  { x: 230, y: 200, pinching: true, nowMs: 250 },
  { x: 230, y: 200, pinching: false, nowMs: 300 },
]);
check('§2.9 qua cổng 24 px: move thật tại tọa độ tay (kéo)', gateOpen.some((e) => e.type === 'pointermove' && e.clientX === 230));
// Miễn cổng pan: down vùng trống, dịch 10 px đã có move thật.
const panEv = driveBridge([
  { x: 600, y: 500, pinching: true, nowMs: 0 },
  { x: 600, y: 500, pinching: true, nowMs: 200 },
  { x: 610, y: 500, pinching: true, nowMs: 250 },
]);
check('§2.10 vùng trống miễn cổng: dịch 10 px đã pan (move thật)', panEv.some((e) => e.type === 'pointermove' && e.clientX === 610));
// Rời canvas khi đang chụm → reset phát đúng 1 up.
const bridge2 = new HandCanvasBridge();
bridge2.update({ x: 200, y: 200, pinching: true, nowMs: 0, data: fd, rectLeft: 0, rectTop: 0 });
bridge2.update({ x: 200, y: 200, pinching: true, nowMs: 200, data: fd, rectLeft: 0, rectTop: 0 });
const resetEv = bridge2.reset(0, 0);
check('§2.11 rời canvas khi đang chụm → đúng 1 pointerup (không kẹt)', resetEv.filter((e) => e.type === 'pointerup').length === 1);
// Parity dataset: parse kênh 10-A ↔ nodesRef gồm cờ lọc.
const rawDataset = JSON.stringify({
  n: [['A', 200, 200, 20, 0], ['C', 200, 400, 18, 1]],
  e: [['A', 'B']],
  c: [0, 0, 1],
  w: 800,
  h: 600,
});
const parsed = parseHandCanvasData(rawDataset);
check('§2.12 parity dataset 10-A: parse giữ id/tâm/bán kính/cờ lọc/camera', !!parsed && parsed.nodes[0].id === 'A' && parsed.nodes[0].r === 20 && parsed.nodes[1].filtered === true && parsed.cam.zoom === 1);
check('§2.13 dataset hỏng → null (không crash)', parseHandCanvasData('{hong') === null && parseHandCanvasData(undefined) === null);

// §2b — Điều kiện snap trên topology thật (fixture layout tái lập computeTargetPositions)
interface SimNode { id: string; category: DeviceCategory; connections: number; tx: number; ty: number; radius: number }
function layout(mode: 'circular' | 'neural_layers', width: number, height: number): SimNode[] {
  const countMap: Record<string, number> = {};
  NEURAL_SYNAPSE_EDGES.forEach((e) => {
    countMap[e.source] = (countMap[e.source] || 0) + 1;
    countMap[e.target] = (countMap[e.target] || 0) + 1;
  });
  const nodes: SimNode[] = NEURAL_DEVICE_NODES.map((dev) => ({
    id: dev.id,
    category: dev.category,
    connections: countMap[dev.id] || 0,
    tx: 0,
    ty: 0,
    radius: Math.min(28, 12.5 + Math.sqrt(countMap[dev.id] || 0) * 3.8),
  }));
  const maxR = Math.min((width - 160) * 0.38, (height - 80) * 0.44);
  const R_orbit = Math.max(260, Math.min(380, maxR));
  if (mode === 'circular') {
    const categories = Object.keys(CATEGORY_META) as DeviceCategory[];
    const activeCats = categories.filter((cat) => nodes.some((n) => n.category === cat));
    const groupCount = activeCats.length;
    activeCats.forEach((cat, gIndex) => {
      const angle = (gIndex / groupCount) * Math.PI * 2 - Math.PI / 2;
      const inCat = nodes.filter((n) => n.category === cat);
      if (inCat.length === 1) {
        inCat[0].tx = R_orbit * Math.cos(angle);
        inCat[0].ty = R_orbit * Math.sin(angle);
      } else if (inCat.length === 2) {
        const halfSpan = 0.16;
        inCat[0].tx = R_orbit * 0.92 * Math.cos(angle - halfSpan);
        inCat[0].ty = R_orbit * 0.92 * Math.sin(angle - halfSpan);
        inCat[1].tx = R_orbit * 1.16 * Math.cos(angle + halfSpan);
        inCat[1].ty = R_orbit * 1.16 * Math.sin(angle + halfSpan);
      } else {
        const sortedInCat = [...inCat].sort((a, b) => b.connections - a.connections);
        const coreCount = sortedInCat.length >= 6 ? 2 : 1;
        const coreNodes = sortedInCat.slice(0, coreCount);
        const satNodes = sortedInCat.slice(coreCount);
        if (coreNodes.length === 1) {
          coreNodes[0].tx = R_orbit * 0.78 * Math.cos(angle);
          coreNodes[0].ty = R_orbit * 0.78 * Math.sin(angle);
        } else {
          const coreSpan = 0.32;
          coreNodes.forEach((cn, cIdx) => {
            const ca = angle - coreSpan / 2 + (cIdx / (coreNodes.length - 1)) * coreSpan;
            cn.tx = R_orbit * 0.78 * Math.cos(ca);
            cn.ty = R_orbit * 0.78 * Math.sin(ca);
          });
        }
        const satSpan = Math.PI * 0.44;
        satNodes.forEach((sn, sIdx) => {
          const sa = angle - satSpan / 2 + (sIdx / Math.max(1, satNodes.length - 1)) * satSpan;
          const satRadius = R_orbit * (1.2 + (sIdx % 2 === 0 ? 0.14 : -0.04));
          sn.tx = satRadius * Math.cos(sa);
          sn.ty = satRadius * Math.sin(sa);
        });
      }
    });
    for (let iter = 0; iter < 50; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = b.tx - a.tx;
          const dy = b.ty - a.ty;
          const rx = 105;
          const ry = 46;
          const nx = dx / rx;
          const ny = dy / ry;
          const d2 = nx * nx + ny * ny;
          if (d2 < 1 && d2 > 0.0001) {
            const d = Math.sqrt(d2);
            const overlap = (1 - d) * 0.5;
            const pushX = (nx / d) * overlap * rx;
            const pushY = (ny / d) * overlap * ry;
            b.tx += pushX;
            b.ty += pushY;
            a.tx -= pushX;
            a.ty -= pushY;
          }
        }
      }
    }
  } else {
    const layerRoles: Record<DeviceCategory, number> = {
      G10_FLUID_SUPPLY: 0, G07_ELECTRICITY: 0, G01_DIMENSION: 1,
      G02_MASS_FORCE: 2, G04_VOLUMETRIC: 2, G05_CHEM_HEATING: 3,
      G06_OPTICS: 4, G08_MECHANICS: 4, G03_TIME_TEMP: 5, G09_BIOLOGY: 5,
    };
    const layers: SimNode[][] = [[], [], [], [], [], []];
    nodes.forEach((n) => layers[layerRoles[n.category] ?? 3].push(n));
    const totalW = Math.min(width * 0.75, 820);
    const spacingX = totalW / 5;
    const totalH = Math.min(height * 0.7, 520);
    layers.forEach((layerNodes, lIdx) => {
      const lx = -totalW / 2 + lIdx * spacingX;
      layerNodes.forEach((node, nIdx) => {
        node.tx = lx + (nIdx % 2 === 0 ? -12 : 12);
        node.ty = -totalH / 2 + ((nIdx + 0.5) / (layerNodes.length || 1)) * totalH;
      });
    });
  }
  return nodes;
}
check('§2.14 topology 40 nút / 62 cạnh (sau V67)', NEURAL_DEVICE_NODES.length === 40 && NEURAL_SYNAPSE_EDGES.length === 62, `${NEURAL_DEVICE_NODES.length}/${NEURAL_SYNAPSE_EDGES.length}`);
let snapOk = true;
let snapDetail = '';
for (const mode of ['circular', 'neural_layers'] as const) {
  for (const [w, h] of [[1280, 800], [1024, 640], [800, 500]] as const) {
    const ns = layout(mode, w, h);
    let minPair = Infinity;
    for (let i = 0; i < ns.length; i++) {
      for (let j = i + 1; j < ns.length; j++) {
        minPair = Math.min(minPair, Math.hypot(ns[i].tx - ns[j].tx, ns[i].ty - ns[j].ty));
      }
    }
    const maxR = Math.max(...ns.map((n) => n.radius));
    if (!(minPair > maxR + 8)) {
      snapOk = false;
      snapDetail = `${mode} ${w}x${h}: minPair ${minPair.toFixed(2)} <= maxR+8 ${(maxR + 8).toFixed(2)}`;
    }
  }
}
check('§2.15 điều kiện snap minPairDist > maxRadius+8 cả 6 tổ hợp (giữ 9-A1)', snapOk, snapDetail);

// §3 — Mirror chuột + 11-A (B5/B6)
const edgeSelect = driveBridge([
  { x: 300, y: 212, pinching: true, nowMs: 0 },
  { x: 300, y: 212, pinching: true, nowMs: 200 },
  { x: 300, y: 212, pinching: false, nowMs: 300 },
]);
const esDown = edgeSelect.find((e) => e.type === 'pointerdown');
const esUp = edgeSelect.find((e) => e.type === 'pointerup');
check('§3.1 chụm cạnh: down/up cùng điểm (moveDist 0 ≤ 6 → popup đúng cặp)', !!esDown && !!esUp && esDown.clientX === esUp.clientX && esDown.clientY === esUp.clientY);
// Chống reset: dwell-tap rồi pinch ngay trong 280 ms không phát down thứ hai.
const antiReset = driveBridge([
  { x: 200, y: 200, pinching: false, nowMs: 0 },
  { x: 200, y: 200, pinching: false, nowMs: 800 },
  { x: 200, y: 200, pinching: true, nowMs: 900 },
  { x: 200, y: 200, pinching: true, nowMs: 1100 },
  { x: 200, y: 200, pinching: true, nowMs: 1200 },
]);
const arDowns = antiReset.filter((e) => e.type === 'pointerdown');
check('§3.2 dwell-tap chọn nút như chụm (down+up tại tâm)', arDowns.length >= 1 && arDowns[0].clientX === 200);
check('§3.3 chống reset 280 ms: down thứ hai không phát trước mốc 280 ms', arDowns.length === 2, `downs=${arDowns.length}`);
check('§3.4 modal còn hằng double-click < 280', modal.includes('< 280'));
const bridge3 = new HandCanvasBridge();
check('§3.5 wheel bước: tỉ lệ 1,21 → đúng 2 bước', bridge3.wheelSteps(1.21) === 2);
const bridge4 = new HandCanvasBridge();
check('§3.6 wheel bước: delta dưới ngưỡng → 0 bước', bridge4.wheelSteps(1.05) === 0 && bridge4.wheelSteps(1.05) === 1);
check('§3.7 wheel ngược dấu: tỉ lệ 1/1,21 → −2 bước', new HandCanvasBridge().wheelSteps(1 / 1.21) === -2);
check('§3.8 modal không kiểm tra isTrusted (grep = 0)', count(modal, 'isTrusted') === 0);
check('§3.9 handler chuột gốc còn nguyên chữ ký', modal.includes('const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>)') && modal.includes('const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>)') && modal.includes('const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>)'));
check('§3.10 modal kẹp zoom [0,2–3,5] + nút zoom ×1,2', modal.includes('Math.max(0.2, Math.min(3.5') && modal.includes('* 1.2'));
check('§3.11 panel định tuyến canvas qua cầu nối, dwell tracker reset trên canvas', panel.includes("el.dataset.handCanvas === 'neural-network'") && panel.includes('handCanvasBridgeRef.current.update'));
check('§3.12 panel zoom 2 tay qua tracker V50 + wheel bước', panel.includes('handCanvasZoomRef.current.update') && panel.includes('wheelEvents'));
check('§3.13 panel kéo popup qua marker data-hand-drag', panel.includes('[data-hand-drag="neural-popup"]'));

// §4 — Kéo ra bàn + thử thách (logic modal giữ nguyên, cầu nối mở cổng đúng ngưỡng)
check('§4.1 modal kéo ra bàn: dist > 8 → neural-drag-drop + đóng', modal.includes('dist > 8') && modal.includes("'openlab:neural-drag-drop'") && modal.includes('onClose()'));
check('§4.2 thử thách +10đ/feedback sai giữ nguyên trong modal', modal.includes('setChallengeScore((s) => s + 10)') && modal.includes('Chưa đúng rồi'));
check('§4.3 chọn cạnh moveDist ≤ 6 giữ nguyên', modal.includes('moveDist <= 6'));
// Kéo 10 px trong cổng → không move thật (modal không thấy dist > 8 từ điểm down đã snap).
const drag10 = driveBridge([
  { x: 200, y: 200, pinching: true, nowMs: 0 },
  { x: 200, y: 200, pinching: true, nowMs: 200 },
  { x: 210, y: 200, pinching: true, nowMs: 250 },
  { x: 210, y: 200, pinching: false, nowMs: 300 },
]);
check('§4.4 kéo 10 px trong cổng → không phát move thật (không drag-drop)', drag10.every((e) => e.type !== 'pointermove'));

// §5 — Key DOM hành vi (grep trạng thái thật)
check('§5.1 neural-help chỉ title, không onClick (dwell không đổi trạng thái)', (() => {
  const i = modal.indexOf('data-hand-clickable="neural-help"');
  const seg = modal.slice(i, i + 400);
  return i > 0 && seg.includes('title=') && !seg.includes('onClick');
})());
check('§5.2 key toolbar zoom/reset/signal có onClick thật', modal.includes('data-hand-clickable="neural-zoom-in"') && modal.includes('handleZoomIn') && modal.includes('data-hand-clickable="neural-reset"') && modal.includes('handleResetCamera'));
check('§5.3 pill 3 modal còn lại không truyền key neural', count(app, 'handRestoreKey=') === 1 && count(app, 'handCloseKey=') === 1);
// Re-baseline 11/12/2026 (làn B tay điều khiển hộp thoại): khóa cũ
// z-[100] SAI về stacking context — chấm nằm trong panel z-50 nên vẫn bị
// modal z-50 render sau che. Nay lớp con trỏ portal ra document.body +
// z-[200]; khóa số mới, không nới logic (vẫn đòi nổi trên modal).
check('§5.4 chấm tím portal body z-[200] nổi trên modal z-50 (đọc code; web thật chưa đo)', panel.includes('createPortal(') && panel.includes('z-[200]') && !panel.includes('z-[100]') && modal.includes('fixed inset-0 z-50'));
check('§5.5 đường mở modal dispatch-neural-modal còn nguyên (M0-4 đọc code)', app.includes('openlab:open-neural-modal'));

// §6 — Khóa + chunk
check('§6.1 hằng handCursor.ts không đổi giá trị V53', handCursor.includes('HAND_CURSOR_DWELL_MS = 700') && handCursor.includes('HAND_CURSOR_MAGNET_PX = 24') && handCursor.includes('HAND_CURSOR_PINCH_HOLD_MS = 150'));
check('§6.2 không handler chuột modal bị xóa/đổi tên', ['handlePointerDown', 'handlePointerMove', 'handlePointerUp', 'handleWheel', 'handleZoomIn', 'handleZoomOut', 'handleResetCamera', 'findEdgeAtScreenPoint', 'computeTargetPositions'].every((n) => modal.includes(n)));
check('§6.3 cầu nối thuần: không import React/DOM', (() => {
  const b = read('src/hand-tracking/handCanvasBridge.ts');
  return !b.includes("from 'react'") && !b.includes('document.') && !b.includes('window.');
})());
const distFiles = readdirSync('dist/assets').filter((f) => f.endsWith('.js'));
const sizes = distFiles.map((f) => statSync(join('dist/assets', f)).size);
const mainSize = Math.max(...sizes);
const totalJs = sizes.reduce((a, b) => a + b, 0);
check('§6.4 chunk chính < 1.048.576 B (số thật dist)', mainSize < 1048576, `chính=${mainSize} tổng=${totalJs}`);
console.log(`INFO chunk chính ${mainSize} B, tổng JS ${totalJs} B, ${distFiles.length} file`);

console.log(`\nV79: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log(`FAIL list: ${failures.join('; ')}`);
process.exit(fail > 0 ? 1 : 0);
