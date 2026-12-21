/**
 * Verify + ĐO NGƯỜI DÙNG ẢO Iron Man Ngày 5 (21/12/2026): nghiêng
 * rót + khuấy que, gỡ mực nước bịa (R1), miệng-trên-miệng (R3),
 * tràn thật (R2), commit bảo toàn (R4), lưu lượng từ 0 (R5).
 *
 * Người dùng ảo: góc lăn cổ tay = đích + nhiễu Gauss σ2,5° (RNG hạt
 * cố định) chạy qua reducer handSession THẬT + planLiquidTransfer
 * thật. Số ghi nhãn ẢO — cổng oan rót ≤1/20 lượt di chuyển cốc và
 * đúng ý ≥16/20 vẫn phải đo tay thật, mô phỏng không thay được.
 *
 * Chạy: npx tsx scripts/verify-hand-pour-stir-20261221.ts
 */
import {
  applyHandEvent,
  createHandSessionState,
  type HandSessionContext,
  type HandSessionEffect,
} from '../src/hand-tracking/handSession';
import {
  displayLiquidMl,
  handPourFlowMlPerSec,
  knownLiquidMl,
  mouthOverReceiverM,
  planLiquidTransfer,
  verifyContinuousPourCommit,
} from '../src/hand-tracking/handPourStir';
import type { SceneInstance } from '../src/domain/types';
import type { BenchPoint } from '../src/hand-tracking/handMath';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

let seed = 20261225;
function rand(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
function gauss(sigma: number): number {
  const u = Math.max(rand(), 1e-9);
  return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

// --- R1: thiếu state = Chưa đo, không rót -------------------------------
check('R1 knownLiquidMl thiếu state = null', knownLiquidMl({}) === null);
check('R1 knownLiquidMl có state đọc đúng', knownLiquidMl({ liquidLevelMl: 40 }) === 40);
// Tồn dư P1 21/12: mực hiển thị thiếu state = null (Chưa đo), ưu tiên
// mặt thoáng liquidLevelMl, state hỏng không bịa.
check('P1 displayLiquidMl thiếu state = null', displayLiquidMl({}) === null);
check(
  'P1 displayLiquidMl ưu tiên liquidLevelMl hơn base',
  displayLiquidMl({ liquidLevelMl: 90, baseLiquidLevelMl: 65 }) === 90,
);
check(
  'P1 displayLiquidMl chỉ có base đọc base, NaN = null',
  displayLiquidMl({ baseLiquidLevelMl: 65 }) === 65 &&
    displayLiquidMl({ liquidLevelMl: NaN }) === null,
);
const unknownSrc = planLiquidTransfer({
  sourceMl: null, targetMl: 10, targetCapacityMl: 100, requestedMl: 20, mouthOverTarget: true,
});
check('R1 nguồn chưa đo không rót', unknownSrc.pouredMl === 0 && unknownSrc.blockedReason === 'source-unknown');
const unknownDst = planLiquidTransfer({
  sourceMl: 80, targetMl: null, targetCapacityMl: 100, requestedMl: 20, mouthOverTarget: true,
});
check('R1 đích chưa đo không rót hộ', unknownDst.pouredMl === 0 && unknownDst.nextSourceMl === 80);

// --- R2/R4: tràn thật + bảo toàn ----------------------------------------
const full = planLiquidTransfer({
  sourceMl: 80, targetMl: 100, targetCapacityMl: 100, requestedMl: 20, mouthOverTarget: true,
});
check('R2 đích đầy tràn thật trừ nguồn', full.pouredMl === 0 && full.spilledMl === 20 && full.nextSourceMl === 60);
const outside = planLiquidTransfer({
  sourceMl: 80, targetMl: 10, targetCapacityMl: 100, requestedMl: 20, mouthOverTarget: false,
});
check('R2 ngoài miệng đích tràn, đích không cộng hộ', outside.pouredMl === 0 && outside.spilledMl === 20 && outside.nextTargetMl === 10);
const normal = planLiquidTransfer({
  sourceMl: 80, targetMl: 90, targetCapacityMl: 100, requestedMl: 20, mouthOverTarget: true,
});
check('Bảo toàn: nguồn giảm = đích tăng + tràn',
  Math.abs((80 - normal.nextSourceMl) - (normal.pouredMl + normal.spilledMl)) < 1e-9 &&
  normal.pouredMl === 10 && normal.spilledMl === 10);
check('R4 commit sai bảo toàn bị từ chối', verifyContinuousPourCommit({
  currentSourceMl: 80, currentTargetMl: 10, targetCapacityMl: 100,
  nextSourceMl: 60, nextTargetMl: 50, pouredMl: 20,
}) === null);
check('R4 commit thiếu state bị từ chối', verifyContinuousPourCommit({
  currentSourceMl: null, currentTargetMl: 10, targetCapacityMl: 100,
  nextSourceMl: 60, nextTargetMl: 30, pouredMl: 20,
}) === null);
check('R4 commit đúng bảo toàn được nhận', verifyContinuousPourCommit({
  currentSourceMl: 80, currentTargetMl: 10, targetCapacityMl: 100,
  nextSourceMl: 60, nextTargetMl: 30, pouredMl: 20,
}) !== null);

// --- R3: miệng-trên-miệng -------------------------------------------------
check('R3 miệng trên miệng đích = nhận', mouthOverReceiverM({
  lipXM: 0.1, lipZM: 0, receiverXM: 0.12, receiverZM: 0, receiverMouthRadiusM: 0.04,
}));
check('R3 hai bình sát nhau nhưng miệng lệch = không nhận', !mouthOverReceiverM({
  lipXM: 0.0, lipZM: 0, receiverXM: 0.12, receiverZM: 0, receiverMouthRadiusM: 0.04,
}));

// --- R5: lưu lượng từ 0 ----------------------------------------------------
check('R5 lưu lượng tại 28° = 0', handPourFlowMlPerSec(28) === 0);
check('R5 lưu lượng tăng theo góc, tối đa 40 tại 75°',
  handPourFlowMlPerSec(50) > 0 && handPourFlowMlPerSec(50) < 40 && handPourFlowMlPerSec(75) === 40);

// --- Người dùng ảo qua reducer thật ---------------------------------------
const assets: Record<string, unknown> = {
  beaker: { assetId: 'beaker', geometry: { proceduralArchetype: 'beaker-250', boundingBoxM: { width: 0.085, height: 0.14, depth: 0.085 } }, scientificProperties: { capacity: { value: 250 } } },
  cyl: { assetId: 'cyl', geometry: { proceduralArchetype: 'graduated-cylinder', boundingBoxM: { width: 0.04, height: 0.18, depth: 0.04 } }, scientificProperties: { capacity: { value: 100 } } },
  thermo: { assetId: 'thermo', geometry: { proceduralArchetype: 'thermometer', boundingBoxM: { width: 0.015, height: 0.3, depth: 0.015 } }, scientificProperties: {} },
};
function makeInstances(): SceneInstance[] {
  return [
    { instanceId: 'beaker1', assetId: 'beaker', visible: true, transform: { positionM: [0, 0.1, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] }, instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null, baseLiquidLevelMl: 120, liquidLevelMl: 120 } },
    { instanceId: 'cyl1', assetId: 'cyl', visible: true, transform: { positionM: [0.02, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] }, instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null, baseLiquidLevelMl: 10, liquidLevelMl: 10 } },
    { instanceId: 'thermo1', assetId: 'thermo', visible: true, transform: { positionM: [-0.2, 0.05, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] }, instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null } },
  ] as unknown as SceneInstance[];
}
function ctx(nowMs: number, instances: SceneInstance[], enabled = true): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set<string>(),
    getAsset: (id: string) => assets[id] as never,
    gravityMps2: 9.80665,
    nowMs,
    resolveArchetype: (inst) => (assets[inst.assetId] as { geometry: { proceduralArchetype: string } }).geometry.proceduralArchetype,
    selectedInstanceId: null,
    pourEnabled: enabled,
    stirEnabled: enabled,
    translateFn: (k: string) => k,
    displayNameOf: (id: string | null) => id ?? '',
  } as HandSessionContext;
}
const pt = (x: number, z: number, h = 0.12): BenchPoint => ({ x, z, heightM: h } as BenchPoint);
const knob = (rollDeg: number) => ({ rollDeg, side: 'Right' as const, palmCenterMm: { x: 0, y: 0 } }) as never;

function grabBeaker(enabled = true) {
  const instances = makeInstances();
  let state = createHandSessionState();
  let r = applyHandEvent(state, { type: 'grab', point: pt(0, 0), knob: knob(0) } as never, ctx(0, instances, enabled));
  state = r.state;
  return { instances, state, grabbed: state.grab?.instanceId ?? null };
}

// Cầm được cốc
{
  const g = grabBeaker();
  check('ẢO cầm được cốc', g.grabbed === 'beaker1', `grab=${g.grabbed}`);
}

// Oan rót khi di chuyển cốc thường: 400 lượt, góc lăn nhiễu quanh 0,
// thỉnh thoảng nghiêng thoáng 30-40° trong <150 ms.
{
  let falsePourTrials = 0;
  const TRIALS = 400;
  for (let t = 0; t < TRIALS; t += 1) {
    const g = grabBeaker();
    let state = g.state;
    let poured = 0;
    const spikeAt = 10 + Math.floor(rand() * 30);
    const spikeDeg = rand() < 0.5 ? 30 + rand() * 10 : -(30 + rand() * 10);
    for (let f = 0; f < 60; f += 1) {
      const now = f * 33;
      let roll = gauss(2.5) + Math.sin(f / 9) * 8; // di chuyển thường ±8°
      if (f >= spikeAt && f < spikeAt + 4) roll = spikeDeg + gauss(2.5); // thoáng ~132 ms
      const r = applyHandEvent(state, { type: 'move', point: pt(gauss(0.003), gauss(0.003)), knob: knob(roll) } as never, ctx(now, g.instances));
      state = r.state;
      poured += r.effects.filter((e: HandSessionEffect) => e.kind === 'dispatch-hand-pour').length;
    }
    if (poured > 0) falsePourTrials += 1;
  }
  check('ẢO oan rót khi di chuyển cốc (cổng chặt nhất)', falsePourTrials / TRIALS <= 1 / 20,
    `ẢO: ${falsePourTrials}/${TRIALS} lượt oan (${(100 * falsePourTrials / TRIALS).toFixed(1)}%)`);
}

// Đúng ý rót: nghiêng 45-60° giữ 1,2 s trên miệng ống đong.
{
  let okTrials = 0;
  let totalMl = 0;
  const TRIALS = 200;
  for (let t = 0; t < TRIALS; t += 1) {
    const g = grabBeaker();
    let state = g.state;
    let ml = 0;
    let toTarget = 0;
    const targetTilt = 45 + rand() * 15;
    for (let f = 0; f < 50; f += 1) {
      const now = f * 33;
      const roll = Math.min(targetTilt, f * 6) + gauss(2.5);
      const r = applyHandEvent(state, { type: 'move', point: pt(-0.019 + gauss(0.002), gauss(0.002)), knob: /* tâm cốc lệch trái để mỏ rót trên miệng ống đong */ knob(roll) } as never, ctx(now, g.instances));
      state = r.state;
      for (const e of r.effects) {
        if (e.kind === 'dispatch-hand-pour') {
          ml += e.requestedMl;
          if (e.targetId === 'cyl1') toTarget += e.requestedMl;
        }
      }
    }
    if (ml > 1 && toTarget > 0) okTrials += 1;
    totalMl += ml;
  }
  check('ẢO đúng ý rót vào đích', okTrials / TRIALS >= 16 / 20,
    `ẢO: ${okTrials}/${TRIALS} lượt, trung bình ${(totalMl / TRIALS).toFixed(1)} ml/lượt 1,65 s`);
}

// Cờ tắt: không rót (rollback parity nút/gizmo).
{
  const g = grabBeaker(false);
  let state = g.state;
  let poured = 0;
  for (let f = 0; f < 50; f += 1) {
    const r = applyHandEvent(state, { type: 'move', point: pt(-0.019, 0), knob: knob(55) } as never, ctx(f * 33, g.instances, false));
    state = r.state;
    poured += r.effects.filter((e: HandSessionEffect) => e.kind === 'dispatch-hand-pour').length;
  }
  check('Cờ rollback tắt = không rót tay', poured === 0);
}

// Khuấy que: cầm nhiệt kế vẽ vòng trong cốc có nước.
function grabThermo() {
  const instances = makeInstances();
  // Cốc đích ở gốc, mực đã biết.
  (instances[0].transform.positionM as number[]) = [0, 0, 0];
  let state = createHandSessionState();
  const r = applyHandEvent(state, { type: 'grab', point: pt(-0.2, 0, 0.05), knob: knob(0) } as never, ctx(0, instances));
  state = r.state;
  return { instances, state, grabbed: state.grab?.instanceId ?? null };
}
{
  const g = grabThermo();
  check('ẢO cầm được que nhiệt kế', g.grabbed === 'thermo1', `grab=${g.grabbed}`);
  let state = g.state;
  let sweeps = 0;
  // Tay di chuyển vòng r=30 mm quanh tâm cốc: điểm tay = tâm + offset
  // (neo cầm: vật theo delta tay từ vị trí que ban đầu -0,2).
  for (let f = 0; f < 90; f += 1) {
    const ang = (f / 90) * Math.PI * 4; // 2 vòng trong ~3 s
    const x = 0.03 * Math.cos(ang) + gauss(0.0015); // delta tay +0,2 đưa que lên trên cốc
    const z = 0.03 * Math.sin(ang) + gauss(0.0015);
    const r = applyHandEvent(state, { type: 'move', point: pt(x, z, 0.05), knob: knob(gauss(2)) } as never, ctx(f * 33, g.instances));
    state = r.state;
    sweeps += r.effects.filter((e: HandSessionEffect) => e.kind === 'dispatch-hand-stir').length;
  }
  check('ẢO khuấy que 2 vòng ra lượt khuấy', sweeps >= 2, `ẢO: ${sweeps} lượt/2 vòng`);
}
{
  // Cầm cốc vẽ vòng: không tính khuấy.
  const g = grabBeaker();
  let state = g.state;
  let sweeps = 0;
  for (let f = 0; f < 90; f += 1) {
    const ang = (f / 90) * Math.PI * 4;
    const r = applyHandEvent(state, { type: 'move', point: pt(0.03 * Math.cos(ang), 0.03 * Math.sin(ang)), knob: knob(gauss(2)) } as never, ctx(f * 33, g.instances));
    state = r.state;
    sweeps += r.effects.filter((e: HandSessionEffect) => e.kind === 'dispatch-hand-stir').length;
  }
  check('ẢO cầm cốc vẽ vòng không tính khuấy', sweeps === 0);
}

// --- Sửa P0/P1 kiểm định 21/12 -------------------------------------------
// θ₀ chốt lúc cầm: cầm khi cổ tay đã lăn 40°, giữ nguyên 40° = không rót.
{
  const instances = makeInstances();
  let state = createHandSessionState();
  let r = applyHandEvent(state, { type: 'grab', point: pt(0, 0), knob: knob(40) } as never, ctx(0, instances));
  state = r.state;
  let poured = 0;
  for (let f = 0; f < 50; f += 1) {
    r = applyHandEvent(state, { type: 'move', point: pt(-0.019, 0), knob: knob(40 + gauss(1)) } as never, ctx(f * 33, instances));
    state = r.state;
    poured += r.effects.filter((e: HandSessionEffect) => e.kind === 'dispatch-hand-pour').length;
  }
  check('ẢO θ₀ lúc cầm: giữ nguyên tư thế lăn sẵn không rót oan', poured === 0, `ẢO: ${poured} effect rót`);
}
// Nghiêng ngược chiều (mỏ quay lưng khỏi đích) = tràn, không vào đích.
{
  const g = grabBeaker();
  let state = g.state;
  let toTarget = 0;
  let spillEffects = 0;
  for (let f = 0; f < 50; f += 1) {
    const r = applyHandEvent(state, { type: 'move', point: pt(-0.019, 0), knob: knob(-55) } as never, ctx(f * 33, g.instances));
    state = r.state;
    for (const e of r.effects) {
      if (e.kind === 'dispatch-hand-pour') {
        if (e.targetId === 'cyl1') toTarget += 1;
        if (e.targetId === null && e.lipXM < -0.04) spillEffects += 1;
      }
    }
  }
  check('ẢO nghiêng ngược: mỏ lệch phía tràn, không rót trúng đích', toTarget === 0 && spillEffects > 0,
    `ẢO: vào đích ${toTarget}, tràn ${spillEffects} khung`);
}
// Que lơ lửng trên mặt thoáng vẽ vòng: không đếm khuấy.
{
  const g = grabThermo();
  let state = g.state;
  let sweeps = 0;
  for (let f = 0; f < 90; f += 1) {
    const ang = (f / 90) * Math.PI * 4;
    const r = applyHandEvent(state, { type: 'move', point: pt(0.03 * Math.cos(ang), 0.03 * Math.sin(ang), 0.35), knob: knob(0) } as never, ctx(f * 33, g.instances));
    state = r.state;
    sweeps += r.effects.filter((e: HandSessionEffect) => e.kind === 'dispatch-hand-stir').length;
  }
  check('ẢO que trên mặt thoáng không đếm khuấy', sweeps === 0, `ẢO: ${sweeps} lượt`);
}

console.log(`\nTổng: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
