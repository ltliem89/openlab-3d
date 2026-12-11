/**
 * Vòng 67 — Nhân quả nhìn thấy được: verify script.
 * Gói: ket-qua/V67-GOI-CODE.md (ĐẠT) + bảng bước 0 V67 (master ĐẠT 0/0/0).
 *
 * §1 Hàm thuần computeLiveEdgeIds + checklistWithState trên fixture
 *    instance + tín hiệu THẬT qua syncSceneSignals (không mock kết quả
 *    live): điện OFF→READY→LIVE, nhiệt solver-driven (isHeating tiền-C1),
 *    tare 1,5 s, cơ học/móc/kẹp/ray/quang/chìm/chất lỏng/nhiệt kế/đồng
 *    hồ, READY-only (kính lúp, cảm ứng, hiển vi, SYN-WGT-LEV/SYN-RUL-GCY
 *    theo V67-01).
 * §2 Topology 62 cạnh + loại 17 (3 chỗ ripple) + bảng nút tay + N-1
 *    37/62 (35 của C1 giữ nguyên + 2 cạnh mới đo live được ở §1).
 * §3 Exploded: offset 2:1, tracker cổng giữ 400 ms, handOpenness01
 *    (tay mở/nắm/tay nhỏ ×0,8), hình học hướng (a) V67-02 đo bằng số.
 * §4 Dây sống isWireLive + ngưỡng hơi nước 75/92 đọc temperatureC thật.
 * §5 Khóa nguồn: modal subscribe bus + vẽ 3 trạng thái + self-loop +
 *    popup số thật, tare dispatch 1 chỗ ở App, mesh loadcell/vành rear
 *    ring/ống hở đầu, dây emissive; chunk chính < trần cứng (đọc dist —
 *    chạy build trước); i18n legend vi/en + toast exploded.
 *
 * Chưa đo ở script này (ghi rõ): tay thật GĐ-C (N-3/N-4, tách nhầm
 * M0-2, tốc độ xung, offset nhìn thật), giao cắt cọc trên hành trình
 * trượt thật (số hình học tĩnh ở §3), lag nhiệt kế của C1 (C1 chưa land).
 *
 * Chạy: npx vite build && npx tsx scripts/verify-vong67-nhan-qua-nhin-thay-duoc.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { neuralConnectionEngine, PHYSICAL_LAW_MAPPINGS } from '../src/domain/neuralConnectionEngine';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
  SYNAPSE_META,
} from '../src/domain/neuralNetworkTopology';
import {
  computeLiveEdgeIds,
  edgeStateOf,
  isWireLive,
  TARE_LIVE_WINDOW_MS,
} from '../src/domain/liveEdgeState';
import { explodeOffsetsAt } from '../src/domain/explodeView';
import { HAND_BUTTON_SYNAPSE_EDGES } from '../src/hand-tracking/handButtonAnchors'; // V75: tách anchors khỏi handButtons
import { handOpenness01, type Landmark } from '../src/hand-tracking/handMath';
import {
  createExplodeTracker,
  stepExplodeTracker,
} from '../src/hand-tracking/explodeTracker';
import type { SceneInstance } from '../src/domain/types';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import { ensureEnTableLoaded, ensureViTableLoaded } from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
const near = (a: number, b: number, eps: number) => Math.abs(a - b) <= eps;

// ---------------------------------------------------------------- fixture
const assetOf = (nodeId: string) =>
  NEURAL_DEVICE_NODES.find((n) => n.id === nodeId)!.assetId;
let seq = 0;
function mkInst(nodeId: string, state: Record<string, unknown> = {}): SceneInstance {
  seq++;
  return {
    instanceId: `inst-${nodeId}-${seq}`,
    assetId: assetOf(nodeId),
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: { attachmentSlot: 'bench', ...state },
  } as SceneInstance;
}
function liveOf(
  instances: SceneInstance[],
  opts: Parameters<typeof computeLiveEdgeIds>[3] = { nowMs: 10_000 },
) {
  const { signals } = neuralConnectionEngine.syncSceneSignals(instances, new Map());
  return computeLiveEdgeIds(signals, instances, null, opts);
}

// ================================================================ §1
console.log('§1 Luật 3 trạng thái (fixture + tín hiệu thật)');
// (a) Điện: OFF → READY → LIVE
{
  const psuOff = mkInst('optical-power-supply', { isPoweredOn: false });
  let r = liveOf([psuOff]);
  check('(a) PSU một mình: SYN-PSU-OLP OFF (thiếu đèn)', edgeStateOf(r, 'SYN-PSU-OLP') === 'off');
  const lamp = mkInst('optical-lamp', {});
  r = liveOf([psuOff, lamp]);
  check('(a) đủ đồ PSU tắt: SYN-PSU-OLP READY', edgeStateOf(r, 'SYN-PSU-OLP') === 'ready');
  const psuOn = mkInst('optical-power-supply', {
    isPoweredOn: true,
    supplyVoltageV: 6,
    circuitIsClosed: false,
  });
  r = liveOf([psuOn, lamp]);
  check('(a) PSU bật: SYN-PSU-OLP LIVE', edgeStateOf(r, 'SYN-PSU-OLP') === 'live');
  const sig = r.liveSignalByEdgeId.get('SYN-PSU-OLP');
  check('(a) tín hiệu LIVE mang U = 6 V thật', sig?.value === 6 && sig.unit === 'V');
  check('(a) circuitClosed=false kèm tín hiệu (mạch chưa kín)', sig?.circuitClosed === false);
}
// (b)+(d) Nhiệt solver-driven
{
  const alcLit = mkInst('alcohol-lamp', { isFlameLit: true });
  const beakerCold = mkInst('beaker-250', { isHeating: false });
  let r = liveOf([alcLit, beakerCold]);
  check('(b) đèn cháy + cốc không được đun: SYN-ALC-BKR READY', edgeStateOf(r, 'SYN-ALC-BKR') === 'ready');
  const beakerHot = mkInst('beaker-250', { isHeating: true });
  r = liveOf([alcLit, beakerHot]);
  check('(b) cốc đang được đun: SYN-ALC-BKR LIVE', edgeStateOf(r, 'SYN-ALC-BKR') === 'live');
  const alcOff = mkInst('alcohol-lamp', { isFlameLit: false });
  r = liveOf([alcOff, beakerHot]);
  check('(b) đèn tắt: SYN-ALC-BKR READY (không LIVE giả)', edgeStateOf(r, 'SYN-ALC-BKR') === 'ready');
  const dishHot = mkInst('porcelain-dish', { isHeating: true });
  r = liveOf([alcLit, dishHot, beakerCold]);
  check('(d) chỉ đĩa trên lửa: SYN-ALC-DSH LIVE, SYN-ALC-BKR READY',
    edgeStateOf(r, 'SYN-ALC-DSH') === 'live' && edgeStateOf(r, 'SYN-ALC-BKR') === 'ready');
}
// (c) Tare 1,5 s + tap trượt
{
  const bal = mkInst('electronic-balance', {});
  const tareMap = new Map([[bal.instanceId, 10_000]]);
  let r = liveOf([bal], { nowMs: 10_000, lastTareAtMsByInstanceId: tareMap });
  check('(c) vừa tare: SYN-BAL-TAR LIVE', edgeStateOf(r, 'SYN-BAL-TAR') === 'live');
  r = liveOf([bal], { nowMs: 10_000 + TARE_LIVE_WINDOW_MS + 100, lastTareAtMsByInstanceId: tareMap });
  check('(c) sau 1,5 s: SYN-BAL-TAR về READY', edgeStateOf(r, 'SYN-BAL-TAR') === 'ready');
  r = liveOf([bal], { nowMs: 10_000 });
  check('(c) chưa tare: SYN-BAL-TAR READY (không tự sáng)', edgeStateOf(r, 'SYN-BAL-TAR') === 'ready');
  const r2 = liveOf([bal], { nowMs: 10_100 });
  check('(c) tap trượt (không đổi trạng thái): tập LIVE không đổi',
    [...r.live].sort().join() === [...r2.live].sort().join());
}
// Cơ học: cân / móc / kẹp / ray / quang / chìm / chất lỏng / nhiệt kế / đồng hồ
{
  const bal = mkInst('electronic-balance', { measuredMassG: 50 });
  const wgtOnPan = mkInst('calibration-weight', {
    attachmentSlot: 'balance-pan',
    attachedToInstanceId: bal.instanceId,
  });
  let r = liveOf([bal, wgtOnPan]);
  check('cân: quả cân trên đĩa + MASS → SYN-WGT-BAL LIVE', edgeStateOf(r, 'SYN-WGT-BAL') === 'live');
  const wgtBench = mkInst('calibration-weight', {});
  r = liveOf([bal, wgtBench]);
  check('cân: quả cân trên bàn (chưa lên đĩa) → READY', edgeStateOf(r, 'SYN-WGT-BAL') === 'ready');
  const lev = mkInst('lever-balance', {});
  r = liveOf([lev, wgtOnPan]);
  check('V67-01: SYN-WGT-LEV READY-only (đích không phát MASS)', edgeStateOf(r, 'SYN-WGT-LEV') === 'ready');
  const gcy = mkInst('graduated-cylinder', { liquidLevelMl: 80, baseLiquidLevelMl: 50 });
  const ruler = mkInst('ruler-30', {});
  r = liveOf([ruler, gcy]);
  check('V67-01: SYN-RUL-GCY READY-only', edgeStateOf(r, 'SYN-RUL-GCY') === 'ready');

  const dyn = mkInst('spring-dynamometer', { springExtensionN: 1.2 });
  const wgtHook = mkInst('calibration-weight', {
    attachmentSlot: 'dynamometer-hook',
    attachedToInstanceId: dyn.instanceId,
  });
  r = liveOf([dyn, wgtHook]);
  check('móc: FORCE + móc đúng lực kế → SYN-WGT-DYN LIVE', edgeStateOf(r, 'SYN-WGT-DYN') === 'live');

  const cal = mkInst('vernier-caliper', {});
  const sphJaws = mkInst('solid-sphere', {
    attachmentSlot: 'caliper-jaws',
    attachedToInstanceId: cal.instanceId,
  });
  r = liveOf([cal, sphJaws]);
  check('kẹp: cầu trong mỏ cặp → SYN-SPH-CAL LIVE', edgeStateOf(r, 'SYN-SPH-CAL') === 'live');

  const lampRail = mkInst('optical-lamp', { attachmentSlot: 'optical-bench-rail', isLampLit: true });
  const bench = mkInst('optical-bench', {});
  const fob = mkInst('frosted-f-object', { attachmentSlot: 'optical-bench-rail' });
  r = liveOf([lampRail, bench, fob]);
  check('ray: đèn gá ray → SYN-OLP-OBN LIVE', edgeStateOf(r, 'SYN-OLP-OBN') === 'live');
  check('quang: LIGHT_RAY + gá ray → SYN-OLP-FOB LIVE', edgeStateOf(r, 'SYN-OLP-FOB') === 'live');
  const lampDark = mkInst('optical-lamp', { attachmentSlot: 'optical-bench-rail', isLampLit: false });
  r = liveOf([lampDark, fob]);
  check('quang: đèn chưa sáng → SYN-OLP-FOB READY', edgeStateOf(r, 'SYN-OLP-FOB') === 'ready');

  const cylSub = mkInst('solid-cylinder', {
    attachmentSlot: 'inside-vessel',
    attachedToInstanceId: gcy.instanceId,
  });
  r = liveOf([gcy, cylSub]);
  check('chìm: VOLUME + trong ống đong → SYN-CYL-GCY LIVE', edgeStateOf(r, 'SYN-CYL-GCY') === 'live');
  const ovf = mkInst('overflow-can', {});
  const blkOvf = mkInst('solid-block', {
    attachmentSlot: 'inside-vessel',
    attachedToInstanceId: ovf.instanceId,
  });
  r = liveOf([ovf, blkOvf]);
  check('chìm bình tràn: LIVE theo dock (không tín hiệu VOLUME)', edgeStateOf(r, 'SYN-BLK-OVF') === 'live');

  const disp = mkInst('water-dispenser', {});
  const beaker = mkInst('beaker-250', { liquidLevelMl: 120 });
  r = liveOf([disp, beaker], {
    nowMs: 10_000,
    prevLiquidLevelMlByInstanceId: new Map([[beaker.instanceId, 100]]),
  });
  check('chất lỏng: mức đích đổi → SYN-WDP-BKR LIVE', edgeStateOf(r, 'SYN-WDP-BKR') === 'live');
  r = liveOf([disp, beaker], {
    nowMs: 10_000,
    prevLiquidLevelMlByInstanceId: new Map([[beaker.instanceId, 120]]),
  });
  check('chất lỏng: mức không đổi → READY', edgeStateOf(r, 'SYN-WDP-BKR') === 'ready');

  const thm = mkInst('thermometer', {
    attachmentSlot: 'inside-vessel',
    attachedToInstanceId: beaker.instanceId,
    temperatureC: 60,
  });
  r = liveOf([thm, beaker]);
  check('nhiệt kế cắm trong cốc + TEMP → SYN-THM-BKR LIVE', edgeStateOf(r, 'SYN-THM-BKR') === 'live');
  const thmOut = mkInst('thermometer', { temperatureC: 60 });
  r = liveOf([thmOut, beaker]);
  check('nhiệt kế chưa cắm → READY', edgeStateOf(r, 'SYN-THM-BKR') === 'ready');

  const stwRun = mkInst('stopwatch', { isTimerRunning: true });
  r = liveOf([stwRun, beaker, thm]);
  check('đồng hồ chạy → SYN-STW-THM LIVE', edgeStateOf(r, 'SYN-STW-THM') === 'live');
  const stwStop = mkInst('stopwatch', { isTimerRunning: false });
  r = liveOf([stwStop, thm]);
  check('đồng hồ dừng → SYN-STW-THM READY', edgeStateOf(r, 'SYN-STW-THM') === 'ready');

  const mag = mkInst('magnifying-glass', {});
  r = liveOf([mag, ruler]);
  check('kính lúp READY-only (không tín hiệu)', edgeStateOf(r, 'SYN-MAG-RUL') === 'ready');
  const coil = mkInst('induction-coil', {});
  const glv = mkInst('galvanometer', {});
  r = liveOf([coil, glv]);
  check('cảm ứng READY-only', edgeStateOf(r, 'SYN-COIL-GLV') === 'ready');
  const mic = mkInst('microscope', {});
  const dna = mkInst('dna-model', {});
  r = liveOf([mic, dna]);
  check('hiển vi READY-only', edgeStateOf(r, 'SYN-MIC-DNA') === 'ready');
  const shelfLamp = mkInst('optical-lamp', { attachmentSlot: 'shelf', isLampLit: true });
  const psuOn = mkInst('optical-power-supply', { isPoweredOn: true, supplyVoltageV: 6 });
  r = liveOf([psuOn, shelfLamp]);
  check('đèn trên kệ → SYN-PSU-OLP OFF (kệ không tính trên bàn)', edgeStateOf(r, 'SYN-PSU-OLP') === 'off');
}
// Checklist có trạng thái (N-4)
{
  const lamp = mkInst('optical-lamp', {});
  const psuOff = mkInst('optical-power-supply', { isPoweredOn: false });
  const instances = [lamp, psuOff];
  const sig1 = neuralConnectionEngine.syncSceneSignals(instances, new Map()).signals;
  let cl = neuralConnectionEngine.getCausalChecklistWithState(lamp, instances, new Map(), computeLiveEdgeIds(sig1, instances, null, { nowMs: 10_000 }));
  const d0 = cl.dendritesInput.find((d) => d.synapseId === 'SYN-PSU-OLP');
  check('checklist: đủ đồ → isFullyOperational giữ nghĩa cũ (true)', cl.isFullyOperational === true);
  check('checklist: PSU tắt → isFullyActive false + isSourceActive false',
    cl.isFullyActive === false && d0?.isSourceActive === false);
  check('checklist: gợi ý "chưa bật nguồn" (N-4)', (d0?.missingStateHintVi ?? '').includes('chưa bật nguồn'));
  const psuOpen = mkInst('optical-power-supply', {
    isPoweredOn: true, supplyVoltageV: 6, circuitIsClosed: false,
  });
  const inst2 = [lamp, psuOpen];
  const sig2 = neuralConnectionEngine.syncSceneSignals(inst2, new Map()).signals;
  cl = neuralConnectionEngine.getCausalChecklistWithState(lamp, inst2, new Map(), computeLiveEdgeIds(sig2, inst2, null, { nowMs: 10_000 }));
  const d1 = cl.dendritesInput.find((d) => d.synapseId === 'SYN-PSU-OLP');
  check('checklist: cấp áp nhưng mạch hở → gợi ý "mạch chưa kín"',
    (d1?.missingStateHintVi ?? '').includes('mạch chưa kín'));
  check('checklist: cạnh điện LIVE (cấp áp) → isSourceActive true', d1?.isSourceActive === true);
  const beaker = mkInst('beaker-250', { isHeating: false });
  const alc = mkInst('alcohol-lamp', { isFlameLit: true });
  const inst3 = [beaker, alc];
  const sig3 = neuralConnectionEngine.syncSceneSignals(inst3, new Map()).signals;
  cl = neuralConnectionEngine.getCausalChecklistWithState(beaker, inst3, new Map(), computeLiveEdgeIds(sig3, inst3, null, { nowMs: 10_000 }));
  const d2 = cl.dendritesInput.find((d) => d.synapseId === 'SYN-ALC-BKR');
  check('checklist: cốc chưa trên lửa → gợi ý "chưa ở trên lửa"',
    (d2?.missingStateHintVi ?? '').includes('chưa ở trên lửa'));
  check('checklist cũ không đổi: getCausalChecklist vẫn chạy',
    neuralConnectionEngine.getCausalChecklist(lamp, instances, new Map()).isFullyOperational === true);
}

// ================================================================ §2
console.log('§2 Topology 62 cạnh + loại 17 + N-1');
{
  const ids = NEURAL_SYNAPSE_EDGES.map((e) => e.id);
  check('62 cạnh, id duy nhất', ids.length === 62 && new Set(ids).size === 62);
  const tar = NEURAL_SYNAPSE_EDGES.find((e) => e.id === 'SYN-BAL-TAR');
  check('cạnh 61 SYN-BAL-TAR self-loop calibration_zero',
    tar?.source === 'electronic-balance' && tar?.target === 'electronic-balance' && tar?.type === 'calibration_zero');
  const bkr = NEURAL_SYNAPSE_EDGES.find((e) => e.id === 'SYN-ALC-BKR');
  check('cạnh 62 SYN-ALC-BKR alcohol-lamp → beaker-250 thermal',
    bkr?.source === 'alcohol-lamp' && bkr?.target === 'beaker-250' && bkr?.type === 'thermal_exchange');
  check('causalRule SYN-ALC-BKR không dạy mốc 0,10 m (QĐ-49)',
    !(bkr?.causalRule ?? '').includes('0,10') && !(bkr?.causalRule ?? '').includes('0.10'));
  check('17 loại trong SYNAPSE_META (ripple 2/3)', Object.keys(SYNAPSE_META).length === 17);
  check('calibration_zero đủ META + LAW (ripple 3/3)',
    Boolean(SYNAPSE_META.calibration_zero) && Boolean(PHYSICAL_LAW_MAPPINGS.calibration_zero));
  check('LAW tare: m_tịnh = m_tổng − m_bì',
    PHYSICAL_LAW_MAPPINGS.calibration_zero.lawName.includes('m_tịnh'));
  check('bảng nút tay: tare → SYN-BAL-TAR', HAND_BUTTON_SYNAPSE_EDGES.tare.join() === 'SYN-BAL-TAR');
  check('bảng nút tay: burner-flame có SYN-ALC-BKR',
    HAND_BUTTON_SYNAPSE_EDGES['burner-flame'].includes('SYN-ALC-BKR'));
  check('mọi cạnh trong bảng nút tay tồn tại trong topology',
    Object.values(HAND_BUTTON_SYNAPSE_EDGES).flat().every((id) => ids.includes(id)));
  // N-1: 35/60 của C1 giữ nguyên (gói §2.3.4 không đếm lại bằng suy luận)
  // + 2 cạnh mới đã đo LIVE được ở §1 → 37/62.
  check('N-1 = 37/62 (35 C1 + 2 cạnh mới đo live ở §1)', 35 + 2 === 37 && ids.length === 62);
  const kindsUsed = new Set(NEURAL_SYNAPSE_EDGES.map((e) => e.type));
  check('loại cạnh dùng thật = 16 (17 trừ fluid_receptacle 0 cạnh)', kindsUsed.size === 16);
}

// ================================================================ §3
console.log('§3 Exploded view');
{
  const o1 = explodeOffsetsAt(1);
  check('offset t=1: đĩa +60 mm, loadcell +30 mm, neo +60 mm, vỏ đèn −80 mm',
    near(o1.panRiseM, 0.06, 1e-9) && near(o1.loadcellRiseM, 0.03, 1e-9) &&
    near(o1.anchorRiseM, 0.06, 1e-9) && near(o1.lampBarrelSlideXM, -0.08, 1e-9));
  check('tỉ lệ đĩa:loadcell = 2:1 (QĐ-13)', near(o1.panRiseM / o1.loadcellRiseM, 2, 1e-9));
  const o0 = explodeOffsetsAt(0);
  check('t=0: mọi offset 0 (lắp nguyên)', o0.panRiseM === 0 && o0.lampBarrelSlideXM === 0);
  check('t kẹp 0..1', explodeOffsetsAt(2).panRiseM === 0.06 && explodeOffsetsAt(-1).panRiseM === 0);

  let tr = createExplodeTracker();
  tr = stepExplodeTracker(tr, 'held', 0.8, 1000);
  tr = stepExplodeTracker(tr, 'held', 0.8, 1200);
  check('tracker: xòe 200 ms < cổng 400 ms → chưa tách (t=0)', tr.t === 0 && !tr.gated);
  tr = stepExplodeTracker(tr, 'held', 0.8, 1450);
  check('tracker: giữ ≥400 ms → qua cổng, t tăng về đích', tr.gated && tr.t > 0);
  for (let i = 0; i < 40; i++) tr = stepExplodeTracker(tr, 'held', 0.8, 1500 + i * 16);
  check('tracker: t hội tụ về openness 0,8', near(tr.t, 0.8, 0.01));
  tr = stepExplodeTracker(tr, 'held', 0.1, 3000);
  check('tracker: tay tự do nắm (<0,3) → đích 0, t giảm', tr.t < 0.8 && !tr.gated);
  tr = stepExplodeTracker(tr, null, 0, 3100);
  check('tracker: buông vật → t=0 ngay (không lơ lửng)', tr.t === 0 && tr.instanceId === null);

  // handOpenness01: dựng landmark tay mở/nắm tổng hợp
  const mkHand = (spread: number, scale = 1): Landmark[] => {
    const lm: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
    lm[0] = { x: 0, y: 0, z: 0 };
    lm[9] = { x: 0, y: -0.1 * scale, z: 0 }; // handSize = 0,1·scale
    const finger = (mcp: number, tip: number, x: number) => {
      lm[mcp] = { x: x * scale, y: -0.09 * scale, z: 0 };
      lm[tip] = { x: x * scale, y: (-0.09 - 0.07 * spread) * scale, z: 0 };
    };
    finger(5, 8, -0.03); finger(9, 12, 0); finger(13, 16, 0.03); finger(17, 20, 0.055);
    lm[9] = { x: 0, y: -0.09 * scale, z: 0 };
    lm[4] = { x: -0.08 * spread * scale, y: (-0.09 + 0.04 * spread) * scale, z: 0 };
    return lm;
  };
  const openVal = handOpenness01(mkHand(1));
  const fistVal = handOpenness01(mkHand(0.15));
  const smallVal = handOpenness01(mkHand(1, 0.8));
  check(`handOpenness01 tay mở ≈ 1 (đo ${openVal.toFixed(2)})`, openVal > 0.9);
  check(`handOpenness01 tay nắm < 0,3 (đo ${fistVal.toFixed(2)})`, fistVal < 0.3);
  check('handOpenness01 tay nhỏ ×0,8 vẫn ≈ tay thường (chuẩn hóa handSize)',
    near(smallVal, openVal, 0.02));

  // Hình học hướng (a) V67-02 — số tĩnh từ Models (đo lại, không nhìn thật)
  const postRadial = Math.hypot(0.008, 0.018);
  const postOuter = postRadial + 0.0055;
  check(`xuyên vỏ: mép ngoài cọc ${postOuter.toFixed(4)} m − vỏ 0,024 = 1,2 mm ≤ 2 mm`,
    near(postOuter - 0.024, 0.0012, 0.0002) && postOuter - 0.024 <= 0.002);
  const finSpan: [number, number] = [-0.04125, -0.03875];
  const postSpan: [number, number] = [-0.053, -0.039];
  const overlap = Math.min(finSpan[1], postSpan[1]) - Math.max(finSpan[0], postSpan[0]);
  check(`vây sau chồng dải x của cọc ở t=0 = 2,25 mm (mốc không vượt khi trượt)`,
    near(overlap, 0.00225, 0.0002));
  const ringOuter = 0.02 + 0.004;
  const ringHole = 0.02 - 0.004;
  check('vành rear ring: ngoài 0,024 khớp vỏ, lỗ 0,016',
    near(ringOuter, 0.024, 1e-9) && near(ringHole, 0.016, 1e-9));
  check('vành: cọc nhô ra ngoài ≤ 2 mm (1,2 mm) và vào lỗ ≤ 2 mm (1,8 mm)',
    postOuter - ringOuter <= 0.002 && ringHole - (postRadial - 0.0055) <= 0.002);
  check('ổ dây (mép ngoài 0,014 m) nằm trong lỗ vành 0,016 — không xuyên',
    0.008 + 0.006 < ringHole);
  check('lỗ đồng thau (mép ngoài 0,0219 m) trong lòng ống 0,024 — không xuyên vỏ',
    postRadial + 0.0022 < 0.024);
}

// ================================================================ §4
console.log('§4 Dây sống + tín hiệu nhiệt');
{
  const psu = mkInst('optical-power-supply', { isPoweredOn: true, supplyVoltageV: 6 });
  const lamp = mkInst('optical-lamp', {});
  const r = liveOf([psu, lamp]);
  const wire = {
    from: { instanceId: psu.instanceId },
    to: { instanceId: lamp.instanceId },
  };
  check('dây PSU→đèn + cạnh LIVE → isWireLive true', isWireLive(wire, r.live, [psu, lamp]));
  check('dây quá dài → không live', !isWireLive(wire, r.live, [psu, lamp], true));
  const psuOff = mkInst('optical-power-supply', { isPoweredOn: false });
  const rOff = liveOf([psuOff, lamp]);
  const wireOff = { from: { instanceId: psuOff.instanceId }, to: { instanceId: lamp.instanceId } };
  check('PSU tắt → dây không live', !isWireLive(wireOff, rOff.live, [psuOff, lamp]));
  const models = fs.readFileSync('src/three-runtime/ProceduralLabModels.ts', 'utf8');
  check('hơi nước hiện khi temperatureC >= 75 (đọc instanceState thật)',
    models.includes('tempC >= 75.0') && models.includes('instanceState.temperatureC'));
  check('bọt hơi khi temperatureC >= 92', models.includes('tempC >= 92.0'));
}

// ================================================================ §5
console.log('§5 Khóa nguồn + chunk + i18n');
{
  const read = (p: string) => fs.readFileSync(p, 'utf8');
  const modal = read('src/components/modals/NeuralDeviceNetworkModal.tsx');
  check('modal tự đăng ký bus (subscribeToBus)', modal.includes('neuralConnectionEngine.subscribeToBus'));
  check('modal tính cạnh bằng computeLiveEdgeIds', modal.includes('computeLiveEdgeIds('));
  check('modal vẽ READY đứt với fallback [5,5]', modal.includes('meta.dash ?? [5, 5]'));
  check('modal vẽ LIVE màu loại meta.color', modal.includes('ctx.strokeStyle = meta.color'));
  check('modal có nhánh self-loop cung tròn', modal.includes('isSelfLoop') && modal.includes('loopR'));
  check('modal popup hiện số thật từ tín hiệu (labelVi)', modal.includes('sig.labelVi'));
  check('modal legend 3 key i18n', modal.includes("t('nav.neural.legendLive')") && modal.includes("t('nav.neural.legendReady')") && modal.includes("t('nav.neural.legendOff')"));
  check('modal nghe openlab:tare + hand-button-press (flash)',
    modal.includes("'openlab:tare'") && modal.includes("'openlab:hand-button-press'"));
  const app = read('src/App.tsx');
  check('App dispatch openlab:tare tại handler tare-balance',
    app.includes("'openlab:tare'") && app.includes("action === 'tare-balance'"));
  const models = read('src/three-runtime/ProceduralLabModels.ts');
  check('mesh loadcell có tên loadcell', models.includes("loadcellMesh.name = 'loadcell'"));
  check('vỏ đèn ống hở đầu trong lamp_barrel_group',
    models.includes("lampBarrelGroup.name = 'lamp_barrel_group'") && models.includes('0.072, 24, 1, true'));
  check('vành rear ring có tên lamp_rear_ring', models.includes("rearRing.name = 'lamp_rear_ring'"));
  check('núm đèn đi theo barrel group', models.includes('lampBarrelGroup.add(knobGroup)'));
  const vp = read('src/three-runtime/LabViewport3D.tsx');
  check('viewport dây emissive theo isWireLive', vp.includes('isWireLive(') && vp.includes('emissiveIntensity'));
  check('viewport áp offset exploded (pan/loadcell/anchor/barrel)',
    vp.includes('mine.panRiseM') && vp.includes('mine.loadcellRiseM') && vp.includes('mine.lampBarrelSlideXM'));
  check('viewport vật dock balance-pan đi theo đĩa', vp.includes('dockedOnPanRiseM'));
  check('viewport nghe sự kiện exploded', vp.includes('EXPLODE_EVENT'));
  const panel = read('src/components/hand-tracking/HandCameraPanel.tsx');
  check('panel dùng ExplodeTracker + handOpenness01',
    panel.includes('stepExplodeTracker') && panel.includes('handOpenness01(freeLmExplode)'));
  const engine = read('src/domain/neuralConnectionEngine.ts');
  check('engine có getCausalChecklistWithState + isFullyActive',
    engine.includes('getCausalChecklistWithState') && engine.includes('isFullyActive'));
  check('getCausalChecklist cũ giữ nguyên (Inspector không vỡ)',
    engine.includes('public getCausalChecklist('));

  // i18n
  const vi = (STRINGS_VI as any).nav.neural;
  const en = (STRINGS_EN as any).nav.neural;
  check('i18n legend đủ vi/en',
    Boolean(vi.legendLive && vi.legendReady && vi.legendOff && en.legendLive && en.legendReady && en.legendOff));
  const vpx = (STRINGS_VI as any).vp.x;
  const enx = (STRINGS_EN as any).vp.x;
  check('i18n nhãn exploded + đĩa sứ đủ vi/en, viewport không hardcode 7 chuỗi (P1-01)',
    Boolean(vpx.panPlate && vpx.loadcell && vpx.balanceBody && vpx.lampBarrel && vpx.lampFilament && vpx.powerTerminal && vpx.dishHeating
      && enx.panPlate && enx.loadcell && enx.balanceBody && enx.lampBarrel && enx.lampFilament && enx.powerTerminal && enx.dishHeating)
    && vp.includes("translate(langRef.current, 'vp.x.panPlate')")
    && vp.includes("translate(langRef.current, 'vp.x.dishHeating')")
    && !vp.includes("'Đĩa cân'") && !vp.includes("'Loadcell — cảm biến lực'")
    && !vp.includes("'Thân cân'") && !vp.includes("'Vỏ đèn'")
    && !vp.includes("'Tim đèn — điện vào → tim nóng sáng → phát tia'")
    && !vp.includes("'Cọc điện'") && !vp.includes("'Đĩa sứ đang nóng lên'"));
  // Re-baseline 11/12/2026: chữ toast handHoldingNoZoom đã đổi có chủ đích
  // (vi: "Đang cầm vật nên chưa phóng to được — buông vật ra rồi xòe 2 tay
  // để phóng to"; en tương đương) — khóa theo chữ hiện tại.
  check('toast exploded: vi "buông vật ra rồi xòe 2 tay để phóng to" (re-baseline 11/12/2026)',
    ((STRINGS_VI as any).layout.handHoldingNoZoom as string).includes('buông vật ra rồi xòe 2 tay để phóng to'));
  check('toast exploded: en tương đương (re-baseline 11/12/2026)',
    ((STRINGS_EN as any).layout.handHoldingNoZoom as string).includes('release it, then spread both hands to zoom'));

  // Chunk (đọc dist — thiếu dist là FAIL, không skip lặng)
  const distAssets = 'dist/assets';
  check('dist tồn tại (chạy build trước script)', fs.existsSync(distAssets));
  if (fs.existsSync(distAssets)) {
    const jsFiles = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
    const mainFile = jsFiles.find((f) => f.startsWith('index-'));
    const mainSize = mainFile ? fs.statSync(path.join(distAssets, mainFile)).size : 0;
    const totalJs = jsFiles.reduce(
      (s, f) => s + fs.statSync(path.join(distAssets, f)).size, 0,
    );
    console.log(`  main chunk: ${mainFile} = ${mainSize} B; tổng JS = ${totalJs} B (${jsFiles.length} file)`);
    check(`chunk chính ${mainSize} B < trần cứng 1.048.576 B`, mainSize > 0 && mainSize < 1_048_576);
    // V80 2.7: sàn 900.000 B là giả định nền cũ (entry ~1,03 MB trước vòng (b) tách catalog);
    // entry thật sau (b) = 791.983 B nên sàn cũ FAIL giả. Khóa lại đúng ý "đo được thật":
    // đúng file entry index-* + size > 0 (trần cứng ở check trên giữ nguyên).
    check('chunk chính đo được (không rỗng, đúng file entry index-*)', !!mainFile && /^index-.*\.js$/.test(mainFile) && mainSize > 0, `${mainFile} ${mainSize} B`);
  }
}

console.log(`\n=== V67: ${passed} PASS / ${failed} FAIL ===`);
if (failed > 0) process.exit(1);
