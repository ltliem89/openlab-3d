/**
 * Vòng 58 — CHỈ đòn 1 (đĩa ma lên cao độ đáp, gói V58 §2.1).
 *
 * Phạm vi: script này khóa riêng đòn 1 (đòn duy nhất được code trước
 * đòn 0). Đòn 0 (HUD/log QĐ-27), r_min (§2.2), cửa kệ (§2.3), dải cao
 * (§2.4), chuẩn hóa cỡ tay (§2.5), tốc độ (§2.6), nghiêng-xoay (§2.6A)
 * CHƯA code — cổng đòn 0 vẫn đóng (battery 55/150 tạm dừng, V63 chưa
 * land trên master tại thời điểm code); §2 dưới đây có guard vắng mặt
 * để patch này không lén chứa các đòn đó. Khi V58-fix làm tiếp, mở
 * rộng chính file này theo khung gói §5.1.
 *
 * §1 toán trực tiếp (hàm thật): handRedockLandingYM (0,068/0,025/0,016
 * giữ nguyên Vòng 30a), handGhostLandingYM (ưu tiên gắn lại > lưới >
 * kệ > bàn như createHandDropSession), handGhostDiscWorldY (mặt bàn +
 * cao độ đáp + 0,003; NaN/thiếu → mặt bàn; âm → kẹp 0), isShelfZone
 * thật, checkHandRedock thật (đĩa cân/miệng bình/xa → null).
 * §2 hằng số + nối dây tĩnh + guard phạm vi: đĩa r 0,05 m + con của
 * handAvatarGroup giữ nguyên; nhánh rơi dùng landing[1]; nhánh cầm
 * XZ vẫn tx/tz (RS-G-6) + Y qua handGhostLandingYM; ghostLine giữ
 * nguyên; hằng KHÔNG ĐỔI (SHELF_WIN_MARGIN_M 0,05, bán kính cầm
 * 0,20 m, PINCH_ON_RATIO 0,3); marker đòn 0/2+ vắng mặt.
 * §3 fixture runtime: dự đoán lúc cầm ghép đúng thứ tự viewport gọi
 * (checkHandRedock → resolveHandGauzeDrop → handGhostLandingYM →
 * handGhostDiscWorldY) cho cân/lưới/kệ/bàn + ưu tiên; parity nhánh
 * rơi qua applyHandEvent thật (grab→release): đáp kệ landing[1] =
 * 0,138, đĩa cân 0,068 (verdict thật từ checkHandRedock), lưới 0,093,
 * bàn 0 — đĩa ma nhánh rơi đọc đúng landing[1] này.
 * §4 chunk chính thật < trần cứng 1.048.576 B (chưa build → FAIL kèm
 * chỉ dẫn, không bỏ qua lặng).
 *
 * Số tay thật/slip D: CHƯA ĐO — đòn 1 không cần số tay thật mới (cao
 * độ đáp lấy từ slot dock/tuple đáp đã có); nghiệm thu mắt trên web
 * (đĩa Y đúng ≥ 8/10 lần cân/kệ/bàn) vẫn chờ tay thật.
 *
 * Chạy: npx tsx scripts/verify-vong58-fix.ts
 * (chunk §4 cần dist mới: chạy vite build trước.)
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  applyHandEvent,
  createHandSessionState,
  handGhostDiscWorldY,
  handGhostLandingYM,
  HAND_GHOST_DISC_LIFT_M,
  SHELF_WIN_MARGIN_M,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionEffect,
} from '../src/hand-tracking/handSession';
import {
  checkHandRedock,
  handRedockLandingYM,
} from '../src/hand-tracking/handRedockCheck';
import type { HandRedockTargetInput } from '../src/hand-tracking/handRedockCheck';
import {
  isShelfZone,
  PINCH_ON_RATIO,
  SHELF_Y_M,
} from '../src/hand-tracking/handMath';
import type { BenchPoint } from '../src/hand-tracking/handMath';
import {
  GAUZE_SURFACE_Y_M,
  resolveHandGauzeDrop,
} from '../src/three-runtime/gauzeSnap';
import type { AssetDefinition, SceneInstance } from '../src/domain/types';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';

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
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

const BENCH_Y = 0.82; // BENCH_SURFACE_Y (LabEnvironmentEngine) — fixture
const pt = (x: number, z: number, heightM: number): BenchPoint => ({ x, z, heightM });

// ---------------------------------------------------------------------------
console.log('--- §1: Toán đòn 1 (hàm thật) ---');
// handRedockLandingYM — giá trị Vòng 30a giữ nguyên.
check(near(handRedockLandingYM('balance-pan'), 0.068), 'handRedockLandingYM(balance-pan) = 0,068 m');
check(near(handRedockLandingYM('dynamometer-hook'), 0.025), 'handRedockLandingYM(dynamometer-hook) = 0,025 m');
check(near(handRedockLandingYM('inside-vessel'), 0.016), 'handRedockLandingYM(inside-vessel) = 0,016 m');
// handGhostLandingYM — ưu tiên như createHandDropSession.
check(near(handGhostLandingYM({ redockSlot: 'balance-pan', gauzeHit: true, point: pt(0, -0.45, 0.138) }), 0.068), 'handGhostLandingYM: gắn lại thắng lưới + kệ');
check(near(handGhostLandingYM({ redockSlot: 'inside-vessel', gauzeHit: false, point: pt(0, 0, 0.2) }), 0.016), 'handGhostLandingYM: miệng bình = 0,016 m');
check(near(handGhostLandingYM({ redockSlot: null, gauzeHit: true, point: pt(0, -0.45, 0.138) }), GAUZE_SURFACE_Y_M), 'handGhostLandingYM: lưới thắng kệ (= GAUZE_SURFACE_Y_M 0,093)');
check(near(handGhostLandingYM({ redockSlot: null, gauzeHit: false, point: pt(0, -0.45, 0.138) }), SHELF_Y_M), 'handGhostLandingYM: vùng kệ → SHELF_Y_M 0,138');
check(near(handGhostLandingYM({ redockSlot: null, gauzeHit: false, point: pt(0, 0.2, 0.2) }), 0), 'handGhostLandingYM: bàn → 0 (fallback)');
check(near(handGhostLandingYM({ redockSlot: null, gauzeHit: false, point: pt(0.9, -0.45, 0.138) }), 0), 'handGhostLandingYM: ngoài biên X kệ (0,9 > 0,69) → bàn');
// handGhostDiscWorldY.
check(near(HAND_GHOST_DISC_LIFT_M, 0.003), 'HAND_GHOST_DISC_LIFT_M = 0,003 (số nhô cũ của đĩa)');
check(near(handGhostDiscWorldY(0.138, BENCH_Y), 0.961), 'handGhostDiscWorldY(0,138) = 0,961 (kệ)');
check(near(handGhostDiscWorldY(0.068, BENCH_Y), 0.891), 'handGhostDiscWorldY(0,068) = 0,891 (đĩa cân)');
check(near(handGhostDiscWorldY(0, BENCH_Y), 0.823), 'handGhostDiscWorldY(0) = 0,823 (bàn, như hành vi cũ)');
check(near(handGhostDiscWorldY(Number.NaN, BENCH_Y), 0.823), 'handGhostDiscWorldY(NaN) → mặt bàn (fallback, không throw)');
check(near(handGhostDiscWorldY(undefined, BENCH_Y), 0.823), 'handGhostDiscWorldY(undefined) → mặt bàn');
check(near(handGhostDiscWorldY(null, BENCH_Y), 0.823), 'handGhostDiscWorldY(null) → mặt bàn');
check(near(handGhostDiscWorldY(-0.05, BENCH_Y), 0.823), 'handGhostDiscWorldY(-0,05) kẹp về mặt bàn');
// isShelfZone thật (cổng vùng kệ không đổi ở đòn 1).
check(isShelfZone(pt(0, -0.45, 0.138)), 'isShelfZone: (0, −0,45, 0,138) = true');
check(!isShelfZone(pt(0, 0, 0.138)), 'isShelfZone: z = 0 → false');
check(!isShelfZone(pt(0, -0.45, 0.5)), 'isShelfZone: cao 0,5 ngoài dải kệ → false');
// checkHandRedock thật.
const balanceTarget: HandRedockTargetInput = {
  instanceId: 'bal-1', archetype: 'electronic-balance', x: 0.3, z: 0.1,
  rotationRadY: 0, visible: true, shelved: false,
};
const vesselTarget: HandRedockTargetInput = {
  instanceId: 'bkr-1', archetype: 'beaker-250', x: -0.3, z: 0.1,
  rotationRadY: 0, visible: true, shelved: false,
};
const redockBase = {
  heldInstanceId: 'held-1', heightM: 0.2, heldKind: 'equipment',
  heldArchetype: 'beaker-250', heldCanSubmerge: false,
  heldBboxWidthMm: 75, heldBboxDepthMm: 75,
};
const panVerdict = checkHandRedock({ ...redockBase, dropX: 0.3, dropZ: 0.08, targets: [balanceTarget] });
check(panVerdict?.slot === 'balance-pan', 'checkHandRedock: thả tại đĩa cân → balance-pan', JSON.stringify(panVerdict));
const vesselVerdict = checkHandRedock({ ...redockBase, heldKind: 'specimen', heldArchetype: 'solid-block', dropX: -0.3, dropZ: 0.1, targets: [vesselTarget] });
check(vesselVerdict?.slot === 'inside-vessel', 'checkHandRedock: vật mẫu tại miệng bình → inside-vessel', JSON.stringify(vesselVerdict));
const farVerdict = checkHandRedock({ ...redockBase, dropX: 0, dropZ: 0.3, targets: [balanceTarget, vesselTarget] });
check(farVerdict === null, 'checkHandRedock: xa mọi dock → null (đĩa về mặt bàn)');

// ---------------------------------------------------------------------------
console.log('--- §2: Hằng số + nối dây tĩnh + guard phạm vi ---');
const vp = fs.readFileSync(path.join(process.cwd(), 'src/three-runtime/LabViewport3D.tsx'), 'utf8');
const hs = fs.readFileSync(path.join(process.cwd(), 'src/hand-tracking/handSession.ts'), 'utf8');
const hr = fs.readFileSync(path.join(process.cwd(), 'src/hand-tracking/handRedockCheck.ts'), 'utf8');
check(vp.includes('new THREE.CircleGeometry(0.05, 24)'), 'Đĩa ma: bán kính 0,05 m giữ nguyên');
// Vòng 60 (RS-S-3(c)): đĩa ma đã TÁCH khỏi handAvatarGroup — nay là con
// trực tiếp của scene (hiện đủ 1,5 s kể cả khi tay rời khung); check cũ
// "vẫn là con của handAvatarGroup" lỗi thời.
check(vp.includes('scene.add(handGhostDisc)') && !vp.includes('handAvatarGroup.add(handGhostDisc)'), 'Đĩa ma: đã tách khỏi handAvatarGroup, là con trực tiếp của scene (V60)');
check(vp.includes('handGhostDiscWorldY(dropGhost.landing[1], BENCH_SURFACE_Y)'), 'Nhánh rơi: đĩa Y đọc landing[1]');
check(!vp.includes('ghostDisc.position.set(dropGhost.landing[0], BENCH_SURFACE_Y + 0.003, dropGhost.landing[2])'), 'Nhánh rơi: dòng cũ bỏ qua landing[1] đã hết');
check(!vp.includes('ghostDisc.position.set(tx, BENCH_SURFACE_Y + 0.003, tz)'), 'Nhánh cầm: dòng cũ mặt bàn cố định đã hết');
check(vp.includes('handGhostLandingYM({') && vp.includes('redockSlot: ghostRedock ? ghostRedock.slot : null'), 'Nhánh cầm: Y qua handGhostLandingYM với slot verdict thật');
check(vp.includes('point: { x: tx, z: tz, heightM: hp.heightM }'), 'Nhánh cầm: xét vùng kệ tại đích vật tx/tz (XZ theo đích vật, RS-G-6)');
check(vp.includes('resolveHandGauzeDrop('), 'Nhánh cầm: lưới qua resolveHandGauzeDrop thật');
check((vp.match(/checkHandRedock\(/g) ?? []).length >= 2, 'checkHandRedock nối cả handler buông lẫn dự đoán đĩa ma');
check(vp.includes('const lineH = Math.max(0.01, heldObj.position.y - BENCH_SURFACE_Y);'), 'ghostLine: giữ nguyên hành vi (vạch từ mặt bàn)');
check(hs.includes('handRedockLandingYM(handRedock.slot, handRedock.gateId)'), 'createHandDropSession: dùng handRedockLandingYM (một nguồn sự thật — V75 thêm gateId, vẫn 1 hàm duy nhất)');
check(hr.includes("slot === 'balance-pan' ? 0.068"), 'handRedockCheck: giá trị slot 0,068/0,025/0,016 ở một chỗ');
check(near(SHELF_WIN_MARGIN_M, 0.05), 'KHÔNG ĐỔI: SHELF_WIN_MARGIN_M = 0,05');
// Re-baseline 11/12/2026 (làn 4): r_min đã code (dự phòng phẳng V58 §2.1) — bán kính kệ 0,226 m.
check(hs.includes('let bestShelfD = HAND_SHELF_GRAB_RADIUS_M;'), '11/12/2026: bán kính cầm kệ = HAND_SHELF_GRAB_RADIUS_M (0,226 m, r_min)');
check(near(PINCH_ON_RATIO, 0.3), 'KHÔNG ĐỔI: PINCH_ON_RATIO = 0,3');
const srcAll = [vp, hs, hr].join('\n');
check(srcAll.includes('HAND_SHELF_GRAB_RADIUS_M'), '11/12/2026: có HAND_SHELF_GRAB_RADIUS_M (r_min đã code, làn 4)');
check(!srcAll.includes('HandTiltTracker') && !srcAll.includes('HAND_TILT'), 'Phạm vi: không có tracker nghiêng-xoay (§2.6A chưa code)');
check(!hs.includes('zDepth'), 'Phạm vi: không có zDepth (đòn 0 Patch 1 chưa code)');

// ---------------------------------------------------------------------------
console.log('--- §3: Fixture runtime (dự đoán lúc cầm + parity nhánh rơi) ---');
const BKR = 'OL3D-EQP-BKR-0001';
const BAL = 'OL3D-EQP-BAL-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const ARCH: Record<string, string> = { [BKR]: 'beaker-250', [BAL]: 'electronic-balance', [GRD]: 'wire-gauze' };
function mkInst(instanceId: string, assetId: string, pos: [number, number, number]): SceneInstance {
  return {
    instanceId, assetId, assetVersion: '1.0.0', parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true, locked: false, labelVisible: false,
    instanceState: { attachmentSlot: 'bench', attachedToInstanceId: null },
  } as SceneInstance;
}
function fakeAsset(assetId: string): AssetDefinition | undefined {
  if (!ARCH[assetId]) return undefined;
  return { geometry: { boundingBoxM: { width: 0.075, depth: 0.075, height: 0.1 } } } as unknown as AssetDefinition;
}
function mkCtx(instances: SceneInstance[], nowMs: number, extra?: Partial<HandSessionContext>): HandSessionContext {
  return {
    instances, workflowAssetIds: new Set([BKR, BAL, GRD]), getAsset: fakeAsset,
    gravityMps2: 9.80665, nowMs,
    resolveArchetype: (inst) => ARCH[inst.assetId],
    resolveFootprint: () => ({ halfX: 0.0375, halfZ: 0.0375 }),
    selectedInstanceId: null,
    translateFn: (key) => key, displayNameOf: (id) => id ?? '',
    ...extra,
  };
}
/** Ghép đúng thứ tự viewport gọi khi đang cầm (checkHandRedock → gauze → helper). */
function predictGhostWorldY(args: {
  tx: number; tz: number; heightM: number;
  targets: HandRedockTargetInput[]; instances: SceneInstance[]; heldId: string;
}): number {
  const verdict = checkHandRedock({ ...redockBase, dropX: args.tx, dropZ: args.tz, targets: args.targets });
  const gauzeHit = !verdict
    ? resolveHandGauzeDrop(args.instances, args.heldId, [args.tx, args.tz], (i) => ARCH[i.assetId]) !== null
    : false;
  return handGhostDiscWorldY(
    handGhostLandingYM({
      redockSlot: verdict ? verdict.slot : null,
      gauzeHit,
      point: pt(args.tx, args.tz, args.heightM),
    }),
    BENCH_Y,
  );
}
const heldBkr = mkInst('held-bkr', BKR, [0, 0, 0]);
const balInst = mkInst('bal-1', BAL, [0.3, 0, 0.1]);
const grdInst = mkInst('grd-1', GRD, [-0.3, 0, 0.1]);
check(near(predictGhostWorldY({ tx: 0.3, tz: 0.08, heightM: 0.2, targets: [balanceTarget], instances: [heldBkr, balInst], heldId: 'held-bkr' }), 0.891), 'Dự đoán lúc cầm: đích đĩa cân → đĩa Y 0,891');
check(near(predictGhostWorldY({ tx: -0.3, tz: 0.1, heightM: 0.2, targets: [], instances: [heldBkr, grdInst], heldId: 'held-bkr' }), 0.916), 'Dự đoán lúc cầm: đích lưới → đĩa Y 0,916');
check(near(predictGhostWorldY({ tx: 0, tz: -0.45, heightM: 0.2, targets: [], instances: [heldBkr], heldId: 'held-bkr' }), 0.961), 'Dự đoán lúc cầm: đích kệ → đĩa Y 0,961');
check(near(predictGhostWorldY({ tx: 0, tz: 0.2, heightM: 0.2, targets: [balanceTarget], instances: [heldBkr, balInst], heldId: 'held-bkr' }), 0.823), 'Dự đoán lúc cầm: đích bàn → đĩa Y 0,823');
check(near(predictGhostWorldY({ tx: 0.3, tz: 0.08, heightM: 0.138, targets: [balanceTarget], instances: [heldBkr, balInst], heldId: 'held-bkr' }), 0.891), 'Dự đoán lúc cầm: cân thắng kệ khi cả hai khớp (ưu tiên như phép tính rơi)');

/** Grab → release thật qua applyHandEvent; trả tuple đáp của effect dispatch-grab-state. */
function releaseLanding(args: {
  instances: SceneInstance[]; releasePoint: BenchPoint;
  redock?: ReturnType<typeof checkHandRedock>;
}): [number, number, number] | null {
  let state = createHandSessionState();
  const grab: HandEvent = { type: 'grab', point: pt(0, 0, 0.1) };
  let r = applyHandEvent(state, grab, mkCtx(args.instances, 1000));
  state = r.state;
  const release: HandEvent = { type: 'release', point: args.releasePoint, velocity: { x: 0, y: 0, z: 0 } };
  r = applyHandEvent(state, release, mkCtx(args.instances, 1100, {
    dropVerdicts: { cylinder: null, redock: args.redock ?? null },
  }));
  const fx = r.effects.find((e: HandSessionEffect) => e.kind === 'dispatch-grab-state') as
    | Extract<HandSessionEffect, { kind: 'dispatch-grab-state' }> | undefined;
  return fx?.drop ? fx.drop.landing : null;
}
const shelfLanding = releaseLanding({ instances: [heldBkr], releasePoint: pt(0, -0.45, 0.2) });
check(shelfLanding !== null && near(shelfLanding[1], 0.138), 'Parity nhánh rơi: buông vùng kệ → landing[1] = 0,138 (đĩa đọc đúng số này)', JSON.stringify(shelfLanding));
const panLanding = releaseLanding({ instances: [heldBkr, balInst], releasePoint: pt(0.3, 0.08, 0.2), redock: panVerdict });
check(panLanding !== null && near(panLanding[1], 0.068), 'Parity nhánh rơi: verdict đĩa cân thật → landing[1] = 0,068', JSON.stringify(panLanding));
const gauzeLanding = releaseLanding({ instances: [heldBkr, grdInst], releasePoint: pt(-0.3, 0.1, 0.2) });
check(gauzeLanding !== null && near(gauzeLanding[1], GAUZE_SURFACE_Y_M), 'Parity nhánh rơi: buông trên lưới → landing[1] = 0,093', JSON.stringify(gauzeLanding));
const benchLanding = releaseLanding({ instances: [heldBkr], releasePoint: pt(0, 0.2, 0.2) });
check(benchLanding !== null && near(benchLanding[1], 0), 'Parity nhánh rơi: buông trên bàn → landing[1] = 0', JSON.stringify(benchLanding));
check(
  shelfLanding !== null && near(handGhostDiscWorldY(shelfLanding[1], BENCH_Y), 0.961)
    && panLanding !== null && near(handGhostDiscWorldY(panLanding[1], BENCH_Y), 0.891),
  'Parity nhánh rơi: đĩa Y từ landing[1] thật = cao độ đáp (kệ 0,961 / cân 0,891)',
);

// ---------------------------------------------------------------------------
console.log('--- §4: Chunk chính thật ---');
const distAssets = path.join(process.cwd(), 'dist/assets');
if (!fs.existsSync(distAssets)) {
  check(false, 'Chunk chính < trần cứng 1.048.576 B', 'chưa có dist — chạy npx vite build trước');
} else {
  const files = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
  const main = files.find((f) => /^index-.*\.js$/.test(f));
  const mainSize = main ? fs.statSync(path.join(distAssets, main)).size : 0;
  const totalJs = files.reduce((sum, f) => sum + fs.statSync(path.join(distAssets, f)).size, 0);
  console.log(`  ℹ️ chunk chính ${main} = ${mainSize} B; tổng JS = ${totalJs} B (${files.length} file); nền V71 main = 1031434 B; delta = ${mainSize - 1031434} B; dư trần cứng = ${1048576 - mainSize} B`);
  check(mainSize > 0 && mainSize < 1_048_576, 'Chunk chính < trần cứng 1.048.576 B (đo SIZE dist)', `${mainSize} B`);
}

console.log(`\nV58 đòn 1 (đĩa ma): ${passed} PASS / ${failed} FAIL`);
process.exit(failed > 0 ? 1 : 0);
