/**
 * 13/12/2026 — Sửa P0-1 + P0-2 audit OpenLab 3D 12/12 (lưới an toàn tay).
 *
 * P0-1: lưới ép đáp cả vật đang rơi bình thường (teleport giữa không
 * trung; g thấp bị đáp hộ). Harness cũ test sweep và drop RIÊNG LẺ nên
 * không bắt được — script này mô phỏng tích hợp sweep quét 50 ms SONG
 * SONG vòng rơi như App thật, gồm ca không được đụng: rơi bình thường,
 * trọng lực thấp/sàn, buông > 25 cm, đáp vào khớp đĩa cân, cầm lỏng rồi
 * mới buông.
 * P0-2: lưới chạy cả khi camera tắt, giết nâng PageUp/gizmo. Ca không
 * được đụng: camera tắt (mặc định không truyền trạng thái), hết cửa sổ
 * dọn dẹp sau tắt, nâng phím/gizmo (exempt), kéo chuột, vật đang chọn
 * nhưng đang cầm tay hết chặt (lưới vòng 4 vẫn phải thắng).
 * Vật kẹt thật / treo không drop vẫn phải bị ép đáp ≤ 500 ms (vòng 4).
 * Vá lỗ P0-2 (kiểm định độc lập 13/12, §12): exempt từng = vật đang
 * chọn vô điều kiện, grab tay tự chọn vật + buông không deselect nên
 * vật vừa buông luôn exempt và drop đóng băng treo vĩnh viễn. Nay App
 * chỉ exempt vật nâng chủ động PageUp/gizmo (liftedByKeyboardOrGizmoRef,
 * gizmo báo qua onInstanceElevated) và sweep: exempt không thắng
 * drop-stuck/drop-overdue, vẫn thắng floating thường, vẫn thua
 * held-loose, drop rơi khỏe không teleport.
 *
 * Harness xanh ≠ tay thật xác nhận: còn chờ user thử tay thật buông
 * > 25 cm + g thấp + PageUp khi camera tắt (xem báo cáo làn).
 *
 * Chạy: npx tsx scripts/verify-p0-luoi-an-toan-20261213.ts
 */
import { readFileSync } from 'node:fs';
import type { SceneInstance } from '../src/domain/types';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { checkHandRedock } from '../src/hand-tracking/handRedockCheck';
import {
  applyHandEvent,
  createHandSessionState,
  forceDropFloatingObject,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionState,
} from '../src/hand-tracking/handSession';
import {
  FloatingObjectSweep,
  HAND_SAFETY_CAMERA_OFF_GRACE_MS,
  expectedHandDropFallMs,
  isHandSafetySweepEnabled,
} from '../src/hand-tracking/handSafetyNet';
import type { HandSafetyCandidate } from '../src/hand-tracking/handSafetyNet';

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
const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

const BKR = 'OL3D-EQP-BKR-0001';
const WGT = 'OL3D-EQP-WGT-0001';
const BAL = 'OL3D-EQP-BAL-0001';

function mkInst(instanceId: string, assetId: string, pos: [number, number, number]): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null },
  };
}
const assetOf = (id: string) => MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id);
function mkCtx(
  instances: SceneInstance[],
  nowMs: number,
  extra: Partial<HandSessionContext> = {},
): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set<string>(),
    getAsset: assetOf,
    gravityMps2: 9.80665,
    nowMs,
    resolveArchetype: (i: SceneInstance) => assetOf(i.assetId)?.geometry.proceduralArchetype,
    resolveFootprint: (i: SceneInstance) => {
      const bb = assetOf(i.assetId)?.geometry.boundingBoxM;
      return bb ? { halfX: bb.width / 2, halfZ: bb.depth / 2 } : undefined;
    },
    selectedInstanceId: null,
    translateFn: (key: string) => key,
    displayNameOf: (id: string | null) => id ?? '',
    buttonAnchors: [],
    dropVerdicts: { cylinder: null, redock: null },
    ...extra,
  } as HandSessionContext;
}

type Fx = { kind: string; slot?: string; positionM?: [number, number, number]; instanceId?: string; targetInstanceId?: string | null };

/**
 * Mô phỏng App thật: vòng rơi tick 16 ms commit y logic, lưới quét mỗi
 * 50 ms (lệch pha sweepPhaseMs), candidate → forceDropFloatingObject
 * như App. Trả candidate đầu tiên (nếu có), mốc đáp, dãy y.
 */
function simulateDrop(args: {
  heightM: number;
  gravityMps2: number;
  passDropSessions?: boolean;
  sweepPhaseMs?: number;
  /** Dừng tick vòng rơi sau mốc này (mô phỏng rAF chết / drop kẹt). */
  freezeDropAfterMs?: number;
  verdict?: unknown;
  instances?: SceneInstance[];
  heldId?: string;
  dropPoint?: { x: number; z: number };
  grabPoint?: { x: number; z: number };
  /** Vá lỗ P0-2: exempt truyền cho sweep như App (vật nâng phím/gizmo). */
  exemptInstanceIds?: string[];
}): {
  candidate: (HandSafetyCandidate & { atMs: number }) | null;
  landAfterMs: number | null;
  ys: number[];
  effects: Fx[];
  state: HandSessionState;
  instances: SceneInstance[];
} {
  const heldId = args.heldId ?? 'bkr';
  const point = args.dropPoint ?? { x: 0, z: 0.1 };
  const instances =
    args.instances ?? [mkInst('bkr', BKR, [point.x, args.heightM, point.z])];
  const releaseT = 1000;
  const grab = applyHandEvent(
    createHandSessionState(),
    { type: 'grab', point: { x: (args.grabPoint ?? point).x, z: (args.grabPoint ?? point).z, heightM: 0.05 } },
    mkCtx(instances, releaseT - 100, { gravityMps2: args.gravityMps2 }),
  );
  const rel = applyHandEvent(
    grab.state,
    {
      type: 'release',
      point: { x: point.x, z: point.z, heightM: args.heightM },
      velocity: { x: 0, y: 0, z: 0 },
    },
    mkCtx(instances, releaseT, {
      gravityMps2: args.gravityMps2,
      ...(args.verdict
        ? { dropVerdicts: { cylinder: null, redock: args.verdict } as never }
        : {}),
    }),
  );
  let state = rel.state;
  const sweep = new FloatingObjectSweep();
  const phase = args.sweepPhaseMs ?? 0;
  let candidate: (HandSafetyCandidate & { atMs: number }) | null = null;
  let landAfterMs: number | null = null;
  const ys: number[] = [args.heightM];
  const effects: Fx[] = [];
  for (let t = releaseT; t <= releaseT + 4000; t += 1) {
    const dt = t - releaseT;
    if (
      dt > 0 &&
      dt % 16 === 0 &&
      Object.keys(state.drops).length > 0 &&
      (args.freezeDropAfterMs === undefined || dt <= args.freezeDropAfterMs)
    ) {
      const step = stepHandDrop(state, mkCtx(instances, t, { gravityMps2: args.gravityMps2 }));
      state = step.state;
      effects.push(...(step.effects as Fx[]));
      for (const e of step.effects as Fx[]) {
        if (e.kind === 'commit-position' && e.positionM) {
          const inst = instances.find((i) => i.instanceId === heldId);
          if (inst) inst.transform.positionM = [...e.positionM];
          ys.push(e.positionM[1]);
        }
        // Áp effect dock/commit-slot như App (handlePhysicalDockInteraction
        // gắn slot + cha) — thiếu bước này vật đã đáp đĩa cân vẫn bị lưới
        // xét như treo trên bàn, sai đường App thật.
        if (e.kind === 'dock' && e.instanceId && e.slot) {
          const inst = instances.find((i) => i.instanceId === e.instanceId);
          if (inst) {
            inst.instanceState = {
              attachmentSlot: e.slot as never,
              attachedToInstanceId: e.targetInstanceId ?? null,
            };
            if (e.positionM) inst.transform.positionM = [...e.positionM];
          }
        }
        if (e.kind === 'commit-slot' && e.instanceId && e.slot) {
          const inst = instances.find((i) => i.instanceId === e.instanceId);
          if (inst)
            inst.instanceState = { attachmentSlot: e.slot as never, attachedToInstanceId: null };
        }
      }
      if (Object.keys(state.drops).length === 0 && landAfterMs === null) landAfterMs = dt;
    }
    if (dt >= phase && (dt - phase) % 50 === 0) {
      const cands = sweep.update({
        instances,
        nowMs: t,
        heldInstanceId: state.grab?.instanceId ?? null,
        tightGripFresh: false,
        handCameraActive: true,
        exemptInstanceIds: args.exemptInstanceIds ?? [],
        dropSessions:
          args.passDropSessions === false
            ? undefined
            : Object.values(state.drops).map((d) => ({
                instanceId: d.instanceId,
                createdMs: d.createdMs,
                releaseHeightM: d.releaseHeightM,
                dockYM: d.dockY,
                yM: d.y,
                gravityMps2: args.gravityMps2,
              })),
      });
      for (const c of cands) {
        if (!candidate) candidate = { ...c, atMs: dt };
        const forced = forceDropFloatingObject(
          state,
          c.instanceId,
          mkCtx(instances, t, { gravityMps2: args.gravityMps2 }),
        );
        state = forced.state;
        effects.push(...(forced.effects as Fx[]));
      }
    }
    if (landAfterMs !== null && dt > landAfterMs + 100) break;
  }
  return { candidate, landAfterMs, ys, effects, state, instances };
}

console.log('--- §1 P0-1 tích hợp sweep×drop: buông 0,35 m g Trái Đất, quét 50 ms song song ---');
for (const phase of [0, 25, 49]) {
  const r = simulateDrop({ heightM: 0.35, gravityMps2: 9.80665, sweepPhaseMs: phase });
  check(
    `pha quét ${phase} ms: không teleport, đáp đúng lúc chạm bàn (~267 ms)`,
    r.candidate === null &&
      r.landAfterMs !== null &&
      r.landAfterMs >= 220 &&
      r.landAfterMs <= 380 &&
      close(r.ys[r.ys.length - 1], 0),
    `cand=${JSON.stringify(r.candidate)} land=${r.landAfterMs} lastY=${r.ys[r.ys.length - 1]}`,
  );
}

console.log('--- §2 P0-1 trọng lực thấp/sàn: rơi chậm thật, lưới không đáp hộ ---');
for (const g of [2.0, 0, 1.62]) {
  const r = simulateDrop({ heightM: 0.35, gravityMps2: g });
  check(
    `g=${g} (hiệu dụng sàn 2,0): không candidate, đáp ~592 ms không phải 200 ms`,
    r.candidate === null &&
      r.landAfterMs !== null &&
      r.landAfterMs >= 520 &&
      r.landAfterMs <= 720 &&
      close(r.ys[r.ys.length - 1], 0),
    `cand=${JSON.stringify(r.candidate)} land=${r.landAfterMs}`,
  );
}

console.log('--- §3 P0-1 buông > 25 cm nhiều độ cao × 2 mức g ---');
for (const h of [0.26, 0.3, 0.35]) {
  for (const g of [9.80665, 2.0]) {
    const r = simulateDrop({ heightM: h, gravityMps2: g, sweepPhaseMs: 17 });
    const expected = expectedHandDropFallMs(h, 0, g);
    check(
      `buông ${h} m g=${g}: không teleport, đáp quanh kỳ vọng ${Math.round(expected)} ms`,
      r.candidate === null &&
        r.landAfterMs !== null &&
        Math.abs(r.landAfterMs - expected) <= 90 &&
        close(r.ys[r.ys.length - 1], 0),
      `cand=${JSON.stringify(r.candidate)} land=${r.landAfterMs} expected=${expected}`,
    );
  }
}

console.log('--- §4 P0-1 App chưa truyền dropSessions: tự suy đang rơi từ y logic giảm ---');
{
  const r = simulateDrop({ heightM: 0.35, gravityMps2: 2.0, passDropSessions: false });
  check(
    'không dropSessions, g sàn: vẫn không teleport (độ cao giảm qua các lần quét)',
    r.candidate === null && r.landAfterMs !== null && r.landAfterMs >= 520,
    `cand=${JSON.stringify(r.candidate)} land=${r.landAfterMs}`,
  );
}

console.log('--- §5 P0-1 đáp vào khớp đĩa cân từ 0,35 m g thấp: không tua đáp, dock đúng 0,068 ---');
{
  const bal = mkInst('bal', BAL, [0.3, 0, 0]);
  const wgt = mkInst('wgt', WGT, [-0.3, 0.35, 0]);
  const verdict = checkHandRedock({
    heldInstanceId: 'wgt',
    dropX: 0.3,
    dropZ: -0.02,
    heightM: 0.35,
    heldKind: 'equipment',
    heldArchetype: 'calibration-weight',
    heldCanSubmerge: false,
    heldBboxWidthMm: 22,
    heldBboxDepthMm: 22,
    targets: [
      {
        instanceId: 'bal',
        archetype: 'electronic-balance',
        x: 0.3,
        z: 0,
        rotationRadY: 0,
        visible: true,
        shelved: false,
      },
    ],
  } as never);
  const r = simulateDrop({
    heightM: 0.35,
    gravityMps2: 2.0,
    verdict,
    instances: [bal, wgt],
    heldId: 'wgt',
    dropPoint: { x: 0.3, z: -0.02 },
    grabPoint: { x: -0.3, z: 0 },
  });
  const dock = r.effects.find((e) => e.kind === 'dock');
  check(
    'rơi vào đĩa cân g=2,0: không candidate, dock balance-pan y=0,068',
    r.candidate === null &&
      dock?.slot === 'balance-pan' &&
      !!dock.positionM &&
      close(dock.positionM[1], 0.068),
    `cand=${JSON.stringify(r.candidate)} dock=${JSON.stringify(dock)} land=${r.landAfterMs}`,
  );
}

console.log('--- §6 P0-1 vật kẹt thật vẫn bị ép đáp (không phá vòng 4) ---');
{
  // Drop tạo xong nhưng vòng rơi chết ngay (rAF không tick): y đứng yên.
  const frozen = simulateDrop({ heightM: 0.35, gravityMps2: 9.80665, freezeDropAfterMs: 0 });
  check(
    'drop kẹt từ đầu (y không đổi): ép đáp ≤ 500 ms, reason drop-stuck',
    frozen.candidate !== null &&
      frozen.candidate.atMs <= 500 &&
      frozen.candidate.reason === 'drop-stuck',
    `cand=${JSON.stringify(frozen.candidate)}`,
  );
  // Rơi được 96 ms rồi kẹt giữa không trung.
  const midFrozen = simulateDrop({ heightM: 0.35, gravityMps2: 2.0, freezeDropAfterMs: 96 });
  check(
    'rơi rồi kẹt giữa không trung: ép đáp ≤ 500 ms sau khi kẹt',
    midFrozen.candidate !== null && midFrozen.candidate.atMs <= 96 + 500,
    `cand=${JSON.stringify(midFrozen.candidate)}`,
  );
  // Treo tự do không drop session: như vòng 4, ép sau 200 ms quan sát.
  const sweep = new FloatingObjectSweep();
  const floating = mkInst('bkr', BKR, [0.1, 0.25, 0.05]);
  let forcedAt: number | null = null;
  let reason = '';
  for (let t = 0; t <= 1000; t += 50) {
    const c = sweep.update({
      instances: [floating],
      nowMs: t,
      heldInstanceId: null,
      tightGripFresh: false,
      handCameraActive: true,
    });
    if (c.length > 0 && forcedAt === null) {
      forcedAt = t;
      reason = c[0].reason;
    }
  }
  check(
    'treo tự do không drop: ép đáp tại 200 ms, reason floating',
    forcedAt === 200 && reason === 'floating',
    `forcedAt=${forcedAt} reason=${reason}`,
  );
  // Chìm chậm bất thường (giảm 1 mm/50 ms, không bao giờ đáp): trần miễn
  // trừ theo độ cao giảm phải bắt được, không treo vĩnh viễn.
  const sweep2 = new FloatingObjectSweep();
  const sinker = mkInst('bkr', BKR, [0.1, 0.3, 0.05]);
  let sinkForcedAt: number | null = null;
  for (let t = 0; t <= 4000; t += 50) {
    sinker.transform.positionM[1] = Math.max(0.05, 0.3 - (t / 50) * 0.001);
    const c = sweep2.update({
      instances: [sinker],
      nowMs: t,
      heldInstanceId: null,
      tightGripFresh: false,
      handCameraActive: true,
    });
    if (c.length > 0 && sinkForcedAt === null) sinkForcedAt = t;
  }
  check(
    'chìm chậm 1 mm/50 ms: vẫn bị ép đáp ≤ 2,5 s (trần miễn trừ giảm độ cao)',
    sinkForcedAt !== null && sinkForcedAt <= 2500,
    `sinkForcedAt=${sinkForcedAt}`,
  );
}

console.log('--- §7 P0-1 cầm lỏng rồi mới buông: đồng hồ kẹt chạy từ lúc buông, không teleport ngay ---');
{
  const inst = mkInst('bkr', BKR, [0, 0.35, 0.1]);
  const sweep = new FloatingObjectSweep();
  // Cầm lỏng (held, hết chặt) 300 ms y đứng yên — chưa tới ngưỡng 500.
  let candDuringHold = false;
  for (let t = 0; t <= 300; t += 50) {
    if (
      sweep.update({
        instances: [inst],
        nowMs: t,
        heldInstanceId: 'bkr',
        tightGripFresh: false,
        handCameraActive: true,
      }).length > 0
    )
      candDuringHold = true;
  }
  // Buông tại 350: drop rơi thật, y giảm dần; quét tiếp 50 ms/lần.
  let candAfterRelease = false;
  for (let t = 350; t <= 350 + 600; t += 50) {
    const dtS = (t - 350) / 1000;
    inst.transform.positionM[1] = Math.max(0, 0.35 - 0.5 * 9.80665 * dtS * dtS);
    const c = sweep.update({
      instances: [inst],
      nowMs: t,
      heldInstanceId: null,
      tightGripFresh: false,
      handCameraActive: true,
      dropSessions: [
        {
          instanceId: 'bkr',
          createdMs: 350,
          releaseHeightM: 0.35,
          dockYM: 0,
          yM: inst.transform.positionM[1],
          gravityMps2: 9.80665,
        },
      ],
    });
    if (c.length > 0) candAfterRelease = true;
  }
  check(
    'cầm lỏng 300 ms rồi buông rơi thật: không ép đáp cả lúc cầm lẫn lúc rơi',
    !candDuringHold && !candAfterRelease,
    `hold=${candDuringHold} release=${candAfterRelease}`,
  );
}

console.log('--- §8 P0-2 camera tắt: lưới không đụng nâng phím/gizmo/chuột ---');
{
  const lifted = mkInst('bkr', BKR, [0.1, 0.1, 0.05]);
  // Mặc định an toàn: không truyền trạng thái camera → không quét.
  const sweepDefault = new FloatingObjectSweep();
  let forcedDefault = false;
  for (let t = 0; t <= 5000; t += 50) {
    if (
      sweepDefault.update({
        instances: [lifted],
        nowMs: t,
        heldInstanceId: null,
        tightGripFresh: false,
      }).length > 0
    )
      forcedDefault = true;
  }
  check('không truyền trạng thái camera (mặc định): không quét, vật nâng giữ nguyên', !forcedDefault);
  // Camera tắt đã lâu + PageUp nâng dần rồi dừng tay 5 s: không rơi.
  const sweepOff = new FloatingObjectSweep();
  let forcedOff = false;
  for (let t = 0; t <= 8000; t += 50) {
    if (t <= 1000) lifted.transform.positionM[1] = 0.01 * (t / 100); // PageUp 1 cm/lần
    if (
      sweepOff.update({
        instances: [lifted],
        nowMs: t,
        heldInstanceId: null,
        tightGripFresh: false,
        handCameraActive: false,
        handCameraOffAtMs: -10000,
      }).length > 0
    )
      forcedOff = true;
  }
  check('camera tắt lâu, PageUp nâng 0,10 m rồi dừng 7 s: không tự rơi', !forcedOff);
  // Vừa tắt camera: còn cửa sổ dọn dẹp — vật treo của phiên tay bị ép đáp.
  const sweepGrace = new FloatingObjectSweep();
  const floating = mkInst('bkr', BKR, [0.1, 0.25, 0.05]);
  let graceForcedAt: number | null = null;
  for (let t = 1000; t <= 1000 + HAND_SAFETY_CAMERA_OFF_GRACE_MS; t += 50) {
    const c = sweepGrace.update({
      instances: [floating],
      nowMs: t,
      heldInstanceId: null,
      tightGripFresh: false,
      handCameraActive: false,
      handCameraOffAtMs: 1000,
    });
    if (c.length > 0 && graceForcedAt === null) graceForcedAt = t;
  }
  check(
    'vừa tắt camera: vật treo vẫn bị dọn trong cửa sổ grace',
    graceForcedAt !== null && graceForcedAt <= 1000 + 500,
    `graceForcedAt=${graceForcedAt}`,
  );
  // Hết grace: dừng quét hẳn, kể cả vật còn treo (nâng hợp lệ ngoài tay).
  const sweepAfter = new FloatingObjectSweep();
  let forcedAfter = false;
  for (let t = 0; t <= 5000; t += 50) {
    if (
      sweepAfter.update({
        instances: [floating],
        nowMs: t,
        heldInstanceId: null,
        tightGripFresh: false,
        handCameraActive: false,
        handCameraOffAtMs: -HAND_SAFETY_CAMERA_OFF_GRACE_MS - 1,
      }).length > 0
    )
      forcedAfter = true;
  }
  check('hết cửa sổ grace sau tắt: không quét nữa', !forcedAfter);
  // Bật lại camera sau tắt lâu: quan sát lại 200 ms mới ép, không ép tức thì.
  const sweepRe = new FloatingObjectSweep();
  for (let t = 0; t <= 2000; t += 50) {
    sweepRe.update({
      instances: [floating],
      nowMs: t,
      heldInstanceId: null,
      tightGripFresh: false,
      handCameraActive: false,
      handCameraOffAtMs: -10000,
    });
  }
  const firstOn = sweepRe.update({
    instances: [floating],
    nowMs: 2050,
    heldInstanceId: null,
    tightGripFresh: false,
    handCameraActive: true,
  });
  let reForcedAt: number | null = null;
  for (let t = 2100; t <= 3000; t += 50) {
    if (
      sweepRe.update({
        instances: [floating],
        nowMs: t,
        heldInstanceId: null,
        tightGripFresh: false,
        handCameraActive: true,
      }).length > 0 &&
      reForcedAt === null
    )
      reForcedAt = t;
  }
  check(
    'bật lại camera: không ép tức thì, ép sau 200 ms quan sát',
    firstOn.length === 0 && reForcedAt === 2250,
    `firstOn=${firstOn.length} reForcedAt=${reForcedAt}`,
  );
}

console.log('--- §9 P0-2 miễn trừ phím/gizmo/chuột khi camera đang bật ---');
{
  const elevated = mkInst('bkr', BKR, [0.1, 0.2, 0.05]);
  const sweep = new FloatingObjectSweep();
  let forcedExempt = false;
  for (let t = 0; t <= 3000; t += 50) {
    if (
      sweep.update({
        instances: [elevated],
        nowMs: t,
        heldInstanceId: null,
        tightGripFresh: false,
        handCameraActive: true,
        exemptInstanceIds: ['bkr'],
      }).length > 0
    )
      forcedExempt = true;
  }
  check('camera bật + exempt (gizmo/PageUp vật đang chọn): không ép rơi 3 s', !forcedExempt);
  // Bỏ exempt (bỏ chọn vật): đồng hồ chạy lại từ đầu, ép sau 200 ms.
  let forcedAfterExemptAt: number | null = null;
  for (let t = 3050; t <= 4000; t += 50) {
    if (
      sweep.update({
        instances: [elevated],
        nowMs: t,
        heldInstanceId: null,
        tightGripFresh: false,
        handCameraActive: true,
        exemptInstanceIds: [],
      }).length > 0 &&
      forcedAfterExemptAt === null
    )
      forcedAfterExemptAt = t;
  }
  check(
    'bỏ exempt: ép đáp sau 200 ms quan sát lại',
    forcedAfterExemptAt === 3250,
    `forcedAfterExemptAt=${forcedAfterExemptAt}`,
  );
  const sweepMouse = new FloatingObjectSweep();
  let forcedMouse = false;
  for (let t = 0; t <= 3000; t += 50) {
    if (
      sweepMouse.update({
        instances: [elevated],
        nowMs: t,
        heldInstanceId: null,
        tightGripFresh: false,
        handCameraActive: true,
        mouseDragInstanceId: 'bkr',
      }).length > 0
    )
      forcedMouse = true;
  }
  check('camera bật + đang kéo chuột: không ép rơi', !forcedMouse);
}

console.log('--- §10 vòng 4 giữ nguyên: cầm tay hết chặt vẫn đáp ≤ 500 ms ---');
{
  // Tay cầm lỏng hạ vật chậm (y giảm đều): độ cao giảm KHÔNG miễn vật held.
  const sweep = new FloatingObjectSweep();
  const inst = mkInst('bkr', BKR, [0.1, 0.3, 0.05]);
  let forcedAt: number | null = null;
  let reason = '';
  for (let t = 0; t <= 2000; t += 50) {
    inst.transform.positionM[1] = Math.max(0.05, 0.3 - (t / 1000) * 0.05);
    const c = sweep.update({
      instances: [inst],
      nowMs: t,
      heldInstanceId: 'bkr',
      tightGripFresh: false,
      handCameraActive: true,
      // Vật đang chọn (exempt phím/gizmo) nhưng đang cầm tay: lưới thắng.
      exemptInstanceIds: ['bkr'],
    });
    if (c.length > 0 && forcedAt === null) {
      forcedAt = t;
      reason = c[0].reason;
    }
  }
  check(
    'cầm lỏng hạ chậm + exempt chọn: vẫn ép đáp tại 500 ms (held-loose)',
    forcedAt === 500 && reason === 'held-loose',
    `forcedAt=${forcedAt} reason=${reason}`,
  );
}

console.log('--- §11 hàm thuần: kỳ vọng rơi + cổng camera ---');
{
  check(
    'expectedHandDropFallMs 0,35 m g=9,80665 ≈ 267 ms',
    close(expectedHandDropFallMs(0.35, 0, 9.80665), 267.2, 1),
    `${expectedHandDropFallMs(0.35, 0, 9.80665)}`,
  );
  check(
    'expectedHandDropFallMs 0,35 m g=2,0 ≈ 592 ms; g=0/thiếu g → sàn 2,0',
    close(expectedHandDropFallMs(0.35, 0, 2.0), 591.6, 1) &&
      close(expectedHandDropFallMs(0.35, 0, 0), 591.6, 1) &&
      close(expectedHandDropFallMs(0.35, 0), 591.6, 1),
  );
  check(
    'expectedHandDropFallMs buông ≤ mặt đỡ → 0; đáp đĩa 0,068 ngắn hơn đáp bàn',
    expectedHandDropFallMs(0.05, 0.068, 9.80665) === 0 &&
      expectedHandDropFallMs(0.35, 0.068, 9.80665) < expectedHandDropFallMs(0.35, 0, 9.80665),
  );
  check(
    'isHandSafetySweepEnabled: bật → quét; vừa tắt → quét; tắt lâu/không truyền → không',
    isHandSafetySweepEnabled({ nowMs: 1000, handCameraActive: true }) &&
      isHandSafetySweepEnabled({ nowMs: 1000, handCameraActive: false, handCameraOffAtMs: 500 }) &&
      !isHandSafetySweepEnabled({
        nowMs: 1000 + HAND_SAFETY_CAMERA_OFF_GRACE_MS + 1,
        handCameraActive: false,
        handCameraOffAtMs: 1000,
      }) &&
      !isHandSafetySweepEnabled({ nowMs: 1000 }) &&
      !isHandSafetySweepEnabled({ nowMs: 1000, handCameraActive: false, handCameraOffAtMs: null }),
  );
}

console.log('--- §12 vá lỗ P0-2: exempt không thắng drop kẹt, vẫn thắng floating thường ---');
{
  // Ca lỗ gốc (probe kiểm định độc lập): grab → buông 0,3 m → drop đóng
  // băng, exempt vẫn chứa vật vừa buông (wiring cũ exempt = vật đang
  // chọn). Trước vá: 5 s lưới không ép lần nào. Nay ép ≤ 500 ms.
  const frozenExempt = simulateDrop({
    heightM: 0.3,
    gravityMps2: 9.80665,
    freezeDropAfterMs: 0,
    exemptInstanceIds: ['bkr'],
  });
  check(
    'exempt = vật vừa buông, drop đóng băng 0,3 m: ép đáp ≤ 500 ms (drop-stuck)',
    frozenExempt.candidate !== null &&
      frozenExempt.candidate.atMs <= 500 &&
      frozenExempt.candidate.reason === 'drop-stuck',
    `cand=${JSON.stringify(frozenExempt.candidate)}`,
  );
  // Exempt + drop rơi khỏe: không teleport, đáp đúng lúc chạm bàn.
  const healthyExempt = simulateDrop({
    heightM: 0.3,
    gravityMps2: 9.80665,
    exemptInstanceIds: ['bkr'],
  });
  check(
    'exempt + drop rơi khỏe 0,3 m: không teleport, đáp ~247 ms',
    healthyExempt.candidate === null &&
      healthyExempt.landAfterMs !== null &&
      healthyExempt.landAfterMs >= 200 &&
      healthyExempt.landAfterMs <= 340 &&
      close(healthyExempt.ys[healthyExempt.ys.length - 1], 0),
    `cand=${JSON.stringify(healthyExempt.candidate)} land=${healthyExempt.landAfterMs}`,
  );
  // Exempt PageUp floating, không drop session, camera tắt (gồm cả cửa
  // sổ grace 3 s lưới còn quét): không ép trong 5 s.
  const lifted = mkInst('bkr', BKR, [0.1, 0.15, 0.05]);
  const sweepOff = new FloatingObjectSweep();
  let forcedOff = false;
  for (let t = 0; t <= 5000; t += 50) {
    if (
      sweepOff.update({
        instances: [lifted],
        nowMs: t,
        heldInstanceId: null,
        tightGripFresh: false,
        handCameraActive: false,
        handCameraOffAtMs: 0,
        exemptInstanceIds: ['bkr'],
      }).length > 0
    )
      forcedOff = true;
  }
  check('exempt PageUp floating không drop, camera tắt: không ép 5 s', !forcedOff);
  // Cầm lỏng + exempt (y đứng yên): vẫn ép tại 500 ms held-loose.
  const sweepHeld = new FloatingObjectSweep();
  let heldForcedAt: number | null = null;
  let heldReason = '';
  for (let t = 0; t <= 2000; t += 50) {
    const c = sweepHeld.update({
      instances: [lifted],
      nowMs: t,
      heldInstanceId: 'bkr',
      tightGripFresh: false,
      handCameraActive: true,
      exemptInstanceIds: ['bkr'],
    });
    if (c.length > 0 && heldForcedAt === null) {
      heldForcedAt = t;
      heldReason = c[0].reason;
    }
  }
  check(
    'cầm lỏng + exempt: vẫn ép đáp tại 500 ms (held-loose)',
    heldForcedAt === 500 && heldReason === 'held-loose',
    `heldForcedAt=${heldForcedAt} reason=${heldReason}`,
  );
  // Khóa tĩnh wiring lớp 1: App không còn exempt vật đang chọn, exempt
  // lấy từ liftedByKeyboardOrGizmoRef; gizmo báo qua onInstanceElevated.
  const appSrc = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const viewportSrc = readFileSync(
    new URL('../src/three-runtime/LabViewport3D.tsx', import.meta.url),
    'utf8',
  );
  check(
    'App: exempt từ liftedByKeyboardOrGizmoRef, không còn exempt vật đang chọn',
    appSrc.includes('liftedByKeyboardOrGizmoRef') &&
      appSrc.includes('exemptInstanceIds: liftedByKeyboardOrGizmoRef.current') &&
      !appSrc.includes('exemptInstanceIds: selectedInstanceIdRef'),
  );
  check(
    'gizmo elevate-y báo App qua onInstanceElevated (finish + hạ về 0)',
    viewportSrc.includes('onInstanceElevatedRef.current?.(finishedInstId, finalLocalY)') &&
      viewportSrc.includes('onInstanceElevatedRef.current?.(selId, 0)') &&
      appSrc.includes('onInstanceElevated={handleInstanceElevated}'),
  );
}

console.log(`\nP0 lưới an toàn 13/12: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
