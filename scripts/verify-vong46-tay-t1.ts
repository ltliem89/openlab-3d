/**
 * Vòng 46 (vòng tay T1) — Phiên 14 §2.3 (parent đã xác nhận phạm vi).
 *
 * §1 khóa full-frame: giới hạn TAY tách khỏi giới hạn TÂM VẬT (Vòng 9) —
 * HAND_LIMIT_X_M = 1,20 m (nửa rộng bàn), HAND_LIMIT_Z_M = 0,4875 m (nửa
 * sâu bàn); benchPointFromHand tới được mép bàn X ±1,20 / Z ±0,4875 và
 * nhánh kệ Z = −0,450 m / Y = 0,138 m; clampToBench (tâm vật) vẫn 1,15 /
 * 0,435 như Vòng 9.
 * §2 khóa cầm vật trên kệ cả 2 chiều: lấy vật khỏi kệ (commit-slot 'bench'
 * ngay lúc cầm) và đặt vật lên kệ (rơi đáp mặt kệ, commit-slot 'shelf');
 * tay ở mặt bàn dưới kệ KHÔNG cầm được vật trên kệ (loại có điều kiện theo
 * vùng kệ, không bỏ hẳn); buông vật không lơ lửng, không xuyên kệ/bàn.
 * §3 khóa cam ngay khi chụm: handAvatarColorHex — chụm-trượt = cam nhạt,
 * cầm được = cam đặc, chưa chụm chưa cầm = xanh; panel/viewport nối đúng
 * pinching/pinching2; chụm-trượt còn có toast chữ riêng.
 * §4 khóa phản hồi mép khung / ra khỏi khung: isHandNearFrameEdge (10%
 * mép ảnh) + key layout.handOutOfFrame + viền video amber (mép) / đỏ
 * (ra khỏi khung) + 1 toast cảnh báo mỗi lần ra khỏi khung.
 * §5 khóa rà lại luật tin cậy độ sâu cho vùng kệ: DepthTrustTracker vẫn
 * đóng băng khi s/sRef < 0,4, nhưng benchPointFromHand dính Z vào mặt
 * phẳng kệ bất chấp freezeZ (kệ là mặt phẳng ĐÃ BIẾT, không cần ước lượng
 * độ sâu); không ngưỡng nào khác bị chỉnh.
 * §6 hồi quy sub-run V45/V44/V43/i18n bằng exit 0 + FAILED == 0 (KT-13-S-4:
 * parse bằng matchAll + lấy match cuối).
 * §7 khóa doc V46 + GOAL/roadmap lên số V46 (battery 81/81, chunk 1.004.600 B)
 * + ma trận giữ 46/46 (không thêm mục đo mới).
 *
 * Chạy: npx tsx scripts/verify-vong46-tay-t1.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  applyHandEvent,
  createHandSessionState,
  findNearestHandTarget,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';
import type { BenchPoint, Landmark } from '../src/hand-tracking/handMath';
import {
  benchPointFromHand,
  depthFromHandSize,
  handAvatarColorHex,
  isHandNearFrameEdge,
  isShelfZone,
  DepthTrustTracker,
  HAND_DEPTH_JUMP_MAX,
  HAND_DEPTH_LOG_K,
  HAND_DEPTH_RATIO_MAX,
  HAND_DEPTH_RATIO_MIN,
  HAND_DEPTH_RESTABLE_FRAMES,
  HAND_LIMIT_X_M,
  HAND_LIMIT_Z_M,
  SHELF_Y_M,
  SHELF_Z_M,
} from '../src/hand-tracking/handMath';
import {
  BENCH_LIMIT_X_M,
  BENCH_LIMIT_Z_M,
  clampToBench,
} from '../src/three-runtime/benchMath';
import type { SceneInstance } from '../src/domain/types';
import {
  translate,
  ensureViTableLoaded,
  ensureEnTableLoaded,
} from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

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
function close(a: number, b: number, eps: number): boolean {
  return Math.abs(a - b) <= eps;
}
function count(hay: string, needle: string): number {
  return hay.split(needle).length - 1;
}

/** Parse dòng tổng kết: matchAll + lấy match CUỐI (KT-13-S-4). */
function parseSummary(out: string): { passed: number; failed: number } | null {
  const news = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
  if (news.length > 0) {
    const m = news[news.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  const olds = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
  if (olds.length > 0) {
    const m = olds[olds.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  return null;
}

function runScript(cmd: string, passedWant: number): void {
  try {
    const out = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const s = parseSummary(out);
    check(
      !!s && s.passed === passedWant && s.failed === 0,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed}` : 'không parse được tổng kết',
    );
  } catch (e: any) {
    // Vòng 46 (bài học): catch PHẢI parse e.stdout — nếu không, 1 script
    // con fail thật sẽ chỉ hiện "exit != 0" và mất dấu vết chẩn đoán.
    const out = (e.stdout ?? '') + (e.stderr ?? '');
    const s = parseSummary(out);
    // V80 2.1b: con thoát != 0 vẫn phán quyết theo số thật parse được.
    check(
      !!s && s.passed === passedWant && s.failed === 0,
      `sub-run ${cmd} → ${passedWant}/0`,
      s ? `${s.passed}/${s.failed} (script exit != 0)` : `không parse được tổng kết (script exit != 0): ${out.slice(-200)}`,
    );
  }
}

function inst(
  assetId: string,
  instanceId: string,
  positionM: [number, number, number],
  state: Record<string, unknown> = {},
  customLabel?: string,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    customLabel,
    instanceState: state as SceneInstance['instanceState'],
  };
}

// Fixture: 1 cốc trên kệ, 1 cốc trên bàn.
const SHELF_CUP = inst(
  'OL3D-EQP-BKR-0001',
  'INST-SHELF-0001',
  [0.1, 0.138, -0.45],
  { attachmentSlot: 'shelf' },
  'Cốc trên kệ',
);
const BENCH_CUP = inst(
  'OL3D-EQP-BKR-0001',
  'INST-BENCH-0001',
  [0.5, 0, 0.1],
  { attachmentSlot: 'bench' },
  'Cốc trên bàn',
);

function makeCtx(instances: SceneInstance[], nowMs: number): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set<string>(),
    getAsset: () => undefined,
    gravityMps2: 9.80665,
    nowMs,
    resolveArchetype: () => undefined,
    selectedInstanceId: null,
    translateFn: (key: string, params?: Record<string, string | number>) =>
      translate('vi', key, params),
    displayNameOf: (instanceId: string | null): string => {
      if (!instanceId) return '';
      const found = instances.find((x) => x.instanceId === instanceId);
      return found ? found.customLabel || found.assetId : instanceId;
    },
  };
}

const P_SHELF: BenchPoint = { x: 0.1, z: -0.45, heightM: 0.138 };
const P_SHELF_HIGH: BenchPoint = { x: 0.1, z: -0.45, heightM: 0.2 };
const P_BENCH_LOW: BenchPoint = { x: 0.1, z: -0.45, heightM: 0 };
const P_BENCH_HIGH: BenchPoint = { x: 0.5, z: 0.1, heightM: 0.2 };

function lm9(x: number, y: number): Landmark {
  return { x, y, z: 0 };
}

async function main() {
  let nowMs = 1000;
  const tick = (ms = 16) => {
    nowMs += ms;
    return nowMs;
  };

  // ── §1: Full-frame — giới hạn tay tới mép bàn + nhánh kệ ────────────────
  console.log('--- §1: Full-frame — giới hạn tay tới mép bàn + nhánh kệ ---');
  {
    check(HAND_LIMIT_X_M === 1.2, 'HAND_LIMIT_X_M = 1,20 m (nửa rộng bàn)', String(HAND_LIMIT_X_M));
    check(HAND_LIMIT_Z_M === 0.4875, 'HAND_LIMIT_Z_M = 0,4875 m (nửa sâu bàn)', String(HAND_LIMIT_Z_M));
    check(SHELF_Z_M === -0.45, 'SHELF_Z_M = −0,450 m (mặt phẳng kệ)', String(SHELF_Z_M));
    check(SHELF_Y_M === 0.138, 'SHELF_Y_M = 0,138 m (cao mặt kệ)', String(SHELF_Y_M));
    check(BENCH_LIMIT_X_M === 1.15, 'BENCH_LIMIT_X_M vẫn 1,15 m (tâm vật, Vòng 9)', String(BENCH_LIMIT_X_M));
    check(BENCH_LIMIT_Z_M === 0.435, 'BENCH_LIMIT_Z_M vẫn 0,435 m (tâm vật, Vòng 9)', String(BENCH_LIMIT_Z_M));
    check(
      clampToBench({ positionM: [5, 0, 0] })[0] === 1.15,
      'clampToBench (tâm vật) vẫn kẹp X ở 1,15 — Vòng 9 không bị động',
    );
    check(
      clampToBench({ positionM: [0, 0, -5] })[1] === -0.435,
      'clampToBench (tâm vật) vẫn kẹp Z ở −0,435 — Vòng 9 không bị động',
    );
    check(
      benchPointFromHand(lm9(0, 0.5), 100, 100, 0).x === 1.2,
      'Tay ở mép trái ảnh → tay ảo tới mép bàn X = +1,20 m',
    );
    check(
      benchPointFromHand(lm9(1, 0.5), 100, 100, 0).x === -1.2,
      'Tay ở mép phải ảnh → tay ảo tới mép bàn X = −1,20 m',
    );
    check(
      depthFromHandSize(100 * Math.E, 100, 0) === -HAND_LIMIT_Z_M,
      'Tay rất gần → Z kẹp ở giới hạn tay −0,4875 m (V49: lật dấu D0(b) — gần = sâu)',
    );
    check(
      depthFromHandSize(100 / Math.E, 100, 0) === HAND_LIMIT_Z_M,
      'Tay rất xa → Z kẹp ở giới hạn tay +0,4875 m (V49: lật dấu — xa = ra trước)',
    );
    // Tay đưa SÁT tới mặt phẳng kệ (V49: s/sRef = 2,04 → z ≈ −0,449) + cao
    // trong dải kệ (y = 0,542 → cao ≈ 0,138 m) → Z dính vào mặt phẳng kệ.
    const shelfPt = benchPointFromHand(lm9(0.5, 0.542), 204, 100, 0);
    check(shelfPt.z === -0.45, 'Tay ở vùng kệ → Z dính vào mặt phẳng kệ −0,450 m', `z=${shelfPt.z}`);
    check(
      close(shelfPt.heightM, 0.138, 0.002),
      'Tay ở vùng kệ → cao ≈ 0,138 m (mặt kệ)',
      `heightM=${shelfPt.heightM}`,
    );
    // Cùng cỡ tay nhưng cao ở mặt bàn (y = 0,70 → cao 0) → không dính kệ.
    // Vòng 49: tay đưa sát (s = 204) mới tới z ≈ −0,449 (dấu đã lật).
    const benchPt = benchPointFromHand(lm9(0.5, 0.7), 204, 100, 0);
    check(
      close(benchPt.z, -0.4494, 0.001) && benchPt.z !== -0.45,
      'Cùng cỡ tay nhưng cao ở mặt bàn → Z giữ giá trị độ sâu, không dính kệ (V49: lật dấu)',
      `z=${benchPt.z}`,
    );
    // Tay sát mép sau bàn ở mặt bàn → tới được mép Z −0,4875, không dính kệ.
    // Vòng 49: s = 217 (tay sát camera) → z kẹp −0,4875 (dấu đã lật).
    const rimPt = benchPointFromHand(lm9(0.5, 0.7), 217, 100, 0);
    check(
      rimPt.z === -HAND_LIMIT_Z_M,
      'Tay ở mép sau bàn (mặt bàn) → Z tới được mép −0,4875 m',
      `z=${rimPt.z}`,
    );
    // Vùng kệ: Z ≤ −0,40 VÀ cao trong [0,03, 0,32] (V47 nới từ [0,05, 0,25]).
    check(isShelfZone({ x: 0, z: -0.45, heightM: 0.138 }), 'isShelfZone: kệ giữa → true');
    check(isShelfZone({ x: 0, z: -0.4, heightM: 0.138 }), 'isShelfZone: biên Z = −0,40 → true');
    check(isShelfZone({ x: 0, z: -0.4875, heightM: 0.2 }), 'isShelfZone: mép sau + cao 0,20 → true');
    check(!isShelfZone({ x: 0, z: -0.45, heightM: 0 }), 'isShelfZone: cao 0 (mặt bàn) → false');
    check(!isShelfZone({ x: 0, z: -0.3, heightM: 0.138 }), 'isShelfZone: Z = −0,30 (trước kệ) → false');
    check(!isShelfZone({ x: 0, z: -0.45, heightM: 0.35 }), 'isShelfZone: cao 0,35 (trên dải kệ) → false');
  }

  // ── §2: Cầm vật trên kệ cả 2 chiều + ranh giới trọng lực ─────────────────
  console.log('--- §2: Cầm vật trên kệ cả 2 chiều + ranh giới trọng lực ---');
  {
    // Chiều 1: tay trong vùng kệ cầm được cốc trên kệ; slot lật 'bench'
    // NGAY LÚC CẦM (trước mọi effect khác) để reconcile không kéo vật về kệ.
    let st: HandSessionState = createHandSessionState();
    let r = applyHandEvent(st, { type: 'grab', point: P_SHELF }, makeCtx([SHELF_CUP], tick()));
    st = r.state;
    check(st.grab?.instanceId === 'INST-SHELF-0001', 'Lấy khỏi kệ: tay trong vùng kệ cầm được cốc trên kệ');
    const firstFx = r.effects[0] as { kind: string; instanceId?: string; slot?: string };
    check(
      firstFx?.kind === 'commit-slot' && firstFx?.instanceId === 'INST-SHELF-0001' && firstFx?.slot === 'bench',
      "Lấy khỏi kệ: effect ĐẦU TIÊN là commit-slot 'bench' (lật slot ngay lúc cầm)",
      JSON.stringify(firstFx),
    );

    // Tay ở mặt bàn NGAY DƯỚI kệ (cao 0) không cầm được vật trên kệ — loại
    // có điều kiện theo vùng kệ, không bỏ hẳn.
    const found = findNearestHandTarget([SHELF_CUP], P_BENCH_LOW.x, P_BENCH_LOW.z, P_BENCH_LOW.heightM, new Set(), null, tick());
    check(found === null, 'Tay ở mặt bàn dưới kệ → không chạm được cốc trên kệ (dù gần theo 3D)', found ? found.instanceId : 'null');
    let st2: HandSessionState = createHandSessionState();
    const r2 = applyHandEvent(st2, { type: 'grab', point: P_BENCH_LOW }, makeCtx([SHELF_CUP], tick()));
    st2 = r2.state;
    const missMsg = (r2.effects as Array<{ kind: string; message?: string }>)
      .filter((e) => e.kind === 'notify')
      .map((e) => e.message ?? '')
      .join(' ');
    check(st2.grab === null, 'Tay ở mặt bàn dưới kệ → grab không cầm được gì');
    check(missMsg.includes('chưa chạm'), 'Tay ở mặt bàn dưới kệ → có thông báo chụm-trượt', missMsg);

    // Chiều 2: cầm cốc trên bàn, buông trong vùng kệ → rơi đáp mặt kệ.
    let st3: HandSessionState = createHandSessionState();
    let r3 = applyHandEvent(st3, { type: 'grab', point: { x: 0.5, z: 0.1, heightM: 0.1 } }, makeCtx([BENCH_CUP], tick()));
    st3 = r3.state;
    check(st3.grab?.instanceId === 'INST-BENCH-0001', 'Đặt lên kệ: setup cầm được cốc trên bàn');
    r3 = applyHandEvent(
      st3,
      { type: 'release', point: P_SHELF_HIGH, velocity: { x: 0, y: 0, z: 0 } } as HandEvent,
      makeCtx([BENCH_CUP], tick()),
    );
    st3 = r3.state;
    check(st3.drops['INST-BENCH-0001'] !== undefined, 'Đặt lên kệ: buông trong vùng kệ tạo vòng rơi');
    check(
      st3.drops['INST-BENCH-0001']?.dockY === SHELF_Y_M,
      'Đặt lên kệ: dockY = mặt kệ 0,138 m (không rơi xuống bàn)',
      String(st3.drops['INST-BENCH-0001']?.dockY),
    );
    const shelfFx: Array<{ kind: string; instanceId?: string; slot?: string; positionM?: [number, number, number] }> = [];
    let minY = Number.POSITIVE_INFINITY;
    let landedY: number | null = null;
    for (let i = 0; i < 100 && Object.keys(st3.drops).length > 0; i++) {
      const rr = stepHandDrop(st3, makeCtx([BENCH_CUP], tick()));
      st3 = rr.state;
      for (const fx of rr.effects as typeof shelfFx) {
        shelfFx.push(fx);
        if (fx.kind === 'commit-position' && fx.positionM) {
          minY = Math.min(minY, fx.positionM[1]);
          landedY = fx.positionM[1];
        }
      }
    }
    check(Object.keys(st3.drops).length === 0, 'Đặt lên kệ: vòng rơi kết thúc (đã landed)');
    const shelfSlot = shelfFx.find((f) => f.kind === 'commit-slot');
    check(
      shelfSlot?.instanceId === 'INST-BENCH-0001' && shelfSlot?.slot === 'shelf',
      "Đặt lên kệ: lúc landed phát commit-slot 'shelf'",
      JSON.stringify(shelfSlot),
    );
    check(
      !shelfFx.some((f) => f.kind === 'commit-slot' && f.slot === 'bench'),
      "Đặt lên kệ: không phát commit-slot 'bench' (lật V33 không chạy nhầm)",
    );
    check(
      landedY !== null && close(landedY, 0.138, 0.001),
      'Đặt lên kệ: vị trí đáp cuối y = 0,138 m (mặt kệ)',
      landedY === null ? 'null' : String(landedY),
    );
    check(
      minY >= 0.137,
      'Đặt lên kệ: vật không rơi xuyên qua mặt kệ (y không dưới 0,137)',
      `minY=${minY}`,
    );

    // Đối chứng: buông trên bàn → đáp bàn (dockY 0), không có slot 'shelf'.
    let st4: HandSessionState = createHandSessionState();
    let r4 = applyHandEvent(st4, { type: 'grab', point: { x: 0.5, z: 0.1, heightM: 0.1 } }, makeCtx([BENCH_CUP], tick()));
    st4 = r4.state;
    r4 = applyHandEvent(
      st4,
      { type: 'release', point: P_BENCH_HIGH, velocity: { x: 0, y: 0, z: 0 } } as HandEvent,
      makeCtx([BENCH_CUP], tick()),
    );
    st4 = r4.state;
    check(
      st4.drops['INST-BENCH-0001']?.dockY === 0,
      'Đối chứng bàn: buông trên bàn → dockY = 0 (mặt bàn)',
      String(st4.drops['INST-BENCH-0001']?.dockY),
    );
    const benchFx: Array<{ kind: string; slot?: string; positionM?: [number, number, number] }> = [];
    let benchLandedY: number | null = null;
    for (let i = 0; i < 100 && Object.keys(st4.drops).length > 0; i++) {
      const rr = stepHandDrop(st4, makeCtx([BENCH_CUP], tick()));
      st4 = rr.state;
      for (const fx of rr.effects as typeof benchFx) {
        benchFx.push(fx);
        if (fx.kind === 'commit-position' && fx.positionM) benchLandedY = fx.positionM[1];
      }
    }
    check(
      !benchFx.some((f) => f.kind === 'commit-slot' && f.slot === 'shelf'),
      "Đối chứng bàn: không phát commit-slot 'shelf'",
    );
    check(
      benchLandedY !== null && close(benchLandedY, 0, 0.001),
      'Đối chứng bàn: vị trí đáp cuối y = 0 (mặt bàn, không lơ lửng)',
      benchLandedY === null ? 'null' : String(benchLandedY),
    );

    // Lấy khỏi kệ rồi buông trên bàn → đáp bàn, không quay lại kệ.
    let st5: HandSessionState = createHandSessionState();
    let r5 = applyHandEvent(st5, { type: 'grab', point: P_SHELF }, makeCtx([SHELF_CUP], tick()));
    st5 = r5.state;
    r5 = applyHandEvent(
      st5,
      { type: 'release', point: P_BENCH_HIGH, velocity: { x: 0, y: 0, z: 0 } } as HandEvent,
      makeCtx([SHELF_CUP], tick()),
    );
    st5 = r5.state;
    const takeFx: Array<{ kind: string; slot?: string; positionM?: [number, number, number] }> = [];
    let takeLandedY: number | null = null;
    for (let i = 0; i < 100 && Object.keys(st5.drops).length > 0; i++) {
      const rr = stepHandDrop(st5, makeCtx([SHELF_CUP], tick()));
      st5 = rr.state;
      for (const fx of rr.effects as typeof takeFx) {
        takeFx.push(fx);
        if (fx.kind === 'commit-position' && fx.positionM) takeLandedY = fx.positionM[1];
      }
    }
    check(
      !takeFx.some((f) => f.kind === 'commit-slot' && f.slot === 'shelf'),
      "Lấy khỏi kệ rồi buông trên bàn: không quay lại slot 'shelf'",
    );
    check(
      takeLandedY !== null && close(takeLandedY, 0, 0.001),
      'Lấy khỏi kệ rồi buông trên bàn: đáp y = 0 (mặt bàn)',
      takeLandedY === null ? 'null' : String(takeLandedY),
    );
  }

  // ── §3: Cam ngay khi chụm — chụm-trượt cam nhạt, cầm được cam đặc ───────
  console.log('--- §3: Cam ngay khi chụm — chụm-trượt cam nhạt, cầm được cam đặc ---');
  {
    check(handAvatarColorHex(false, false) === 0x38bdf8, 'Chưa chụm chưa cầm → xanh dương 0x38bdf8');
    check(handAvatarColorHex(false, true) === 0xfcd34d, 'Chụm-trượt (chưa cầm) → cam nhạt 0xfcd34d');
    check(handAvatarColorHex(true, false) === 0xf59e0b, 'Cầm được (không chụm) → cam đặc 0xf59e0b');
    check(handAvatarColorHex(true, true) === 0xf59e0b, 'Cầm được + đang chụm → cam đặc (cầm thắng)');
    check(
      handAvatarColorHex(false, true) !== handAvatarColorHex(true, false),
      'Hai tín hiệu khác nhau rõ ràng: cam nhạt (chụm-trượt) ≠ cam đặc (cầm được)',
    );
    const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf-8');
    check(panel.includes('pinching: boolean'), 'HandCursorDetail có trường pinching');
    check(panel.includes('pinching2: boolean'), 'HandCursorDetail có trường pinching2');
    check(
      panel.includes('pinching: lmA ? isGrabPinch(lmA, calibRef.current.pinchOn) : false') /* 14/12/2026 re-baseline: ngưỡng pinch cá nhân GĐ1 mục 7 */,
      "Panel dispatch chính gán pinching: isGrabPinch(lmA) (V47 P1 — pose 'pinch' cũ loại chụm thật)",
    );
    check(
      panel.includes('pinching2: lmB ? isGrabPinch(lmB, calibRef.current.pinchOn) : false') /* 14/12/2026 re-baseline: ngưỡng pinch cá nhân GĐ1 mục 7 */,
      "Panel dispatch chính gán pinching2: isGrabPinch(lmB) (V47 P1)",
    );
    const viewport = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf-8');
    check(
      viewport.includes('handAvatarColorHex(hc.grabbing, hc.pinching)'),
      'Viewport tay 1 dùng handAvatarColorHex(hc.grabbing, hc.pinching)',
    );
    check(
      viewport.includes('handAvatarColorHex(hc.grabbing2, hc.pinching2)'),
      'Viewport tay 2 dùng handAvatarColorHex(hc.grabbing2, hc.pinching2)',
    );
    // Chụm-trượt còn có tín hiệu chữ riêng (toast) — khác hẳn cam đặc khi cầm.
    let st: HandSessionState = createHandSessionState();
    const r = applyHandEvent(st, { type: 'grab', point: { x: 0, z: 0, heightM: 0.1 } }, makeCtx([], tick()));
    st = r.state;
    const msgs = (r.effects as Array<{ kind: string; message?: string }>)
      .filter((e) => e.kind === 'notify')
      .map((e) => e.message ?? '')
      .join(' ');
    check(st.grab === null, 'Chụm vào khoảng trống → không cầm được gì');
    check(
      msgs.includes('chưa chạm') && msgs.includes('chụm'),
      'Chụm vào khoảng trống → toast chữ "chưa chạm … chụm" (tín hiệu thứ hai, khác cam đặc)',
      msgs,
    );
  }

  // ── §4: Phản hồi mép khung / ra khỏi khung ───────────────────────────────
  console.log('--- §4: Phản hồi mép khung / ra khỏi khung ---');
  {
    check(!isHandNearFrameEdge(null), 'isHandNearFrameEdge: không có landmark → false');
    check(!isHandNearFrameEdge(lm9(0.5, 0.5)), 'isHandNearFrameEdge: giữa khung → false');
    check(isHandNearFrameEdge(lm9(0.05, 0.5)), 'isHandNearFrameEdge: sát mép trái (x = 0,05) → true');
    check(isHandNearFrameEdge(lm9(0.95, 0.5)), 'isHandNearFrameEdge: sát mép phải (x = 0,95) → true');
    check(isHandNearFrameEdge(lm9(0.5, 0.05)), 'isHandNearFrameEdge: sát mép trên (y = 0,05) → true');
    check(isHandNearFrameEdge(lm9(0.5, 0.95)), 'isHandNearFrameEdge: sát mép dưới (y = 0,95) → true');
    check(!isHandNearFrameEdge(lm9(0.1, 0.5)), 'isHandNearFrameEdge: đúng biên 10% (x = 0,10) → false');
    check(isHandNearFrameEdge(lm9(0.09, 0.5)), 'isHandNearFrameEdge: trong 10% (x = 0,09) → true');
    const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf-8');
    check(
      panel.includes('isHandNearFrameEdge(lm9A)') && panel.includes('isHandNearFrameEdge(lm9B)'),
      'Panel tính cảnh báo mép cho cả 2 tay (lm9A + lm9B)',
    );
    check(
      panel.includes('layout.handOutOfFrame'),
      'Panel dùng key layout.handOutOfFrame khi tay ra khỏi khung',
    );
    check(
      panel.includes("'openlab:toast'") && panel.includes("tone: 'warning'"),
      "Panel phát 1 toast 'openlab:toast' tone warning khi tay ra khỏi khung",
    );
    check(panel.includes('ring-amber-400'), 'Video có viền amber khi tay gần mép khung');
    check(panel.includes('ring-red-400'), 'Video có viền đỏ khi tay ra khỏi khung');
    check(
      panel.includes('handSeenBefore') && panel.includes('lastHandSeenMs > 500'),
      'Cảnh báo ra-khỏi-khung chỉ sau khi đã thấy tay và mất dấu > 500 ms (không spam lúc mới bật)',
    );
    check(
      translate('vi', 'layout.handOutOfFrame') === 'Tay bạn đã ra khỏi khung camera — đưa tay vào lại',
      'Key handOutOfFrame (vi) đúng câu trong đặc tả',
      translate('vi', 'layout.handOutOfFrame'),
    );
    check(
      translate('en', 'layout.handOutOfFrame') === 'Your hand has left the camera frame — bring it back in',
      'Key handOutOfFrame (en) có bản tiếng Anh',
      translate('en', 'layout.handOutOfFrame'),
    );
    check(
      translate('vi', 'layout.handNoHand') === 'Không thấy tay — đưa tay vào khung camera',
      'Trạng thái khởi động handNoHand vẫn giữ nguyên (chưa từng thấy tay)',
      translate('vi', 'layout.handNoHand'),
    );
  }

  // ── §5: Rà lại luật tin cậy độ sâu cho vùng kệ ───────────────────────────
  console.log('--- §5: Rà lại luật tin cậy độ sâu cho vùng kệ ---');
  {
    // Vươn tới kệ với hiệu chuẩn ở giữa bàn (V49): s/sRef ≈ 2,04 → tin cậy
    // (kệ nay tới bằng tay đưa sát, theo dấu Z đã lật).
    const t1 = new DepthTrustTracker();
    check(
      t1.update({ s: 204, sRef: 100, palmNormalAbsZ: 1, inFrame: true }).trusted === true,
      'Vươn tới kệ (s/sRef = 2,04, hiệu chuẩn giữa bàn) → độ sâu tin cậy (V49)',
    );
    // Vươn tới kệ quá sát (hiệu chuẩn xa): s/sRef = 2,60 > 2,5 → đóng băng
    // (ratio) — biên mới V49: phía kệ nay do TRẦN tỷ lệ giữ, không phải sàn.
    const t2 = new DepthTrustTracker();
    check(
      t2.update({ s: 260, sRef: 100, palmNormalAbsZ: 1, inFrame: true }).trusted === false,
      'Vươn tới kệ quá sát (s/sRef = 2,60 > 2,5, hiệu chuẩn xa) → độ sâu đóng băng (ratio)',
    );
    // Nhưng dính kệ chạy trên độ sâu THÔ, bất chấp freezeZ — kệ là mặt
    // phẳng ĐÃ BIẾT, không cần ước lượng độ sâu.
    const frozenShelf = benchPointFromHand(lm9(0.5, 0.542), 204, 100, -0.2, true);
    check(
      frozenShelf.z === -0.45,
      'freezeZ = true + tay ở vùng kệ → Z vẫn dính −0,450 m (dính kệ thắng đóng băng)',
      `z=${frozenShelf.z}`,
    );
    const frozenBench = benchPointFromHand(lm9(0.5, 0.7), 49, 100, -0.2, true);
    check(
      frozenBench.z === -0.2,
      'freezeZ = true + tay ngoài vùng kệ → Z giữ currentZ (GĐ2 không đổi)',
      `z=${frozenBench.z}`,
    );
    // Sàn tỷ lệ 0,4 ↔ z ≈ +0,577, xa hơn cả mép trước +0,4875 → sàn không
    // bao giờ kẹp trước khi tay chạm mép trước (V49: lật dấu — sàn giữ
    // phía TRƯỚC; với hiệu chuẩn giữa bàn).
    check(
      -Math.log(HAND_DEPTH_RATIO_MIN) * HAND_DEPTH_LOG_K > HAND_LIMIT_Z_M,
      'Sàn tỷ lệ 0,4 ↔ z ≈ +0,577 > +0,4875 (V49): sàn không kẹp trước mép trước',
      String(-Math.log(HAND_DEPTH_RATIO_MIN) * HAND_DEPTH_LOG_K),
    );
    // Trần tỷ lệ 2,5 ↔ z ≈ −0,577, sâu hơn cả mép kệ −0,4875 → trần không
    // bao giờ kẹp trước khi tay chạm mép kệ (V49: phía kệ nay do TRẦN giữ).
    check(
      -Math.log(HAND_DEPTH_RATIO_MAX) * HAND_DEPTH_LOG_K < -HAND_LIMIT_Z_M,
      'Trần tỷ lệ 2,5 ↔ z ≈ −0,577 < −0,4875 (V49): trần không kẹp trước mép kệ',
      String(-Math.log(HAND_DEPTH_RATIO_MAX) * HAND_DEPTH_LOG_K),
    );
    // Không ngưỡng nào khác bị chỉnh.
    check(HAND_DEPTH_RATIO_MIN === 0.4, 'Ngưỡng HAND_DEPTH_RATIO_MIN vẫn 0,4', String(HAND_DEPTH_RATIO_MIN));
    check(HAND_DEPTH_RATIO_MAX === 2.5, 'Ngưỡng HAND_DEPTH_RATIO_MAX vẫn 2,5', String(HAND_DEPTH_RATIO_MAX));
    check(HAND_DEPTH_JUMP_MAX === 0.25, 'Ngưỡng HAND_DEPTH_JUMP_MAX vẫn 0,25', String(HAND_DEPTH_JUMP_MAX));
    check(HAND_DEPTH_RESTABLE_FRAMES === 3, 'Ngưỡng HAND_DEPTH_RESTABLE_FRAMES vẫn 3', String(HAND_DEPTH_RESTABLE_FRAMES));
  }

  // ── §6: Hồi quy sub-run ──────────────────────────────────────────────────
  console.log('--- §6: Hồi quy sub-run ---');
  runScript('npx tsx scripts/verify-vong45-rotate-toast.ts', 81);
  runScript('npx tsx scripts/verify-vong44-phm.ts', 66);
  runScript('npx tsx scripts/verify-vong43-solver.ts', 86);
  runScript('npx tsx scripts/verify-i18n.ts', 260);

  // ── §7: Doc V46 + GOAL/roadmap + ma trận ────────────────────────────────
  console.log('--- §7: Doc V46 + GOAL/roadmap + ma trận ---');
  {
    const doc = fs.readFileSync('docs/implementation/INTL_VONG46_TAY_T1.md', 'utf-8');
    check(doc.includes('Bảng đếm'), 'Doc V46 có bảng đếm dòng chạm');
    check(doc.includes('trigger'), 'Doc V46 có § kiểm trigger');
    check(
      doc.includes('TAY được đi khắp nơi') && doc.includes('VẬT vẫn tuân trọng lực'),
      'Doc V46 ghi rõ ranh giới tay/vật',
    );
    check(doc.includes('Vòng 46'), 'Doc V46 ghi đúng nhãn vòng');
    const goal = fs.readFileSync(
      '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
      'utf-8',
    );
    check(
      goal.includes('Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47'),
      'GOAL.md có tiêu đề trạng thái V47',
    );
    check(goal.includes('88/88'), 'GOAL.md battery 88/88');
    check(goal.includes('831.079 B'), 'GOAL.md chunk 831.079 B');
    const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
    check(roadmap.includes('88/88'), 'Roadmap battery 88/88');
    check(roadmap.includes('831.079 B'), 'Roadmap chunk 831.079 B');
    check(
      roadmap.includes('đang chụm hoặc đang cầm'),
      'Roadmap :37 luật màu mới (cam = đang chụm hoặc đang cầm)',
    );
    check(
      roadmap.includes('(v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47'),
      'Roadmap :4 có V47 trong ngoặc',
    );
    const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
    check(count(matrix, '46/46') >= 1, 'Ma trận giữ 46/46 (không thêm mục đo mới)');
  }
}

await main();
console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
if (failed > 0) process.exit(1);
