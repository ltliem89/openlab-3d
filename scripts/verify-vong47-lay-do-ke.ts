/**
 * Vòng 47 (lấy đồ kệ — cầm nắm) — Phiên 15 §1.2 hàng V47 + §9.3 (phạm vi
 * ĐÓNG BĂNG, parent đã giao).
 *
 * §1 khóa cửa pose P1 (NCKH #1 §2.3): hàm thuần dùng chung `isGrabPinch()` —
 * tỉ lệ chụm < 0,30 + ≥ 1 trong 3 ngón giữa/áp út/út XÒE + không phải nắm
 * đấm. Nới ở lối vào `HandIntentMachine`, KHÔNG sửa `classifyFingerPose`
 * dùng chung (khỏi nới luôn cửa xoay 2 tay). Fixture CHỤM-THẬT (3 ngón
 * cuộn, ngón giữa duỗi nhẹ 0,55× — NCKH #1 §2.3 "thường là ngón giữa duỗi
 * nhẹ khi nhón") + xòe-thật + nắm đấm đối chứng. Đính chính NCKH #8 §3.3:
 * fixture "3 ngón cuộn < 0,5×" theo nghĩa đen (0 ngón xòe) là hình P1 cố
 * tình LOẠI (không phân biệt được với nắm lỏng — khóa ở T-2, không phải
 * T-1); T-1 dùng hình nhón thật có ≥ 1 ngón duỗi nhẹ.
 * §2 khóa máy ý định: vào grab-intent bằng `grabPinch` (không còn đòi pose
 * 'pinch'); thoát grab-intent khi tỉ lệ > 0,45 hoặc nắm đấm (không thoát
 * vì pose flicker 'other' — G8 một phần); G9: sau khi đã grab thì buông
 * luôn là 'release', không bao giờ là 'tap'; 'tap' chỉ từ chụm < 150 ms
 * chưa từng vào dragging, và chỉ khi chụm đủ 100 ms (chống flicker 1 khung
 * — V26 7h giữ nguyên: chụm 50 ms không phát gì).
 * §3 khóa dính kệ X+cao (NCKH #3 §4.3): |x − x_vật_kệ| ≤ 0,20 m + cao
 * trong dải nới [0,03, 0,32] m + tín hiệu yếu zDepth ≤ −0,15 (AND — KHÔNG
 * dùng nhánh OR lm9.y vì nó cho tay ở mép trước cao ≥ 0,05 m dính nhầm);
 * biên X vùng kệ |x| ≤ 0,69 m; hysteresis thoát (cao ngoài [0,01, 0,36]
 * hoặc xa cột > 0,30 m hoặc zDepth > −0,05); chống dính nhầm (tay ở mép
 * sau, cao 0,10 m, xa cột kệ → không snap, không cầm).
 * §4 khóa FreezeZ tách lý do (NCKH #3 §3.3): DepthTrustTracker trả
 * { trusted, reason } với reason ∈ ok | jump | palm-normal | out-of-frame
 * | ratio | invalid; mở lại theo từng nguyên nhân (jump/invalid 1 khung,
 * palm-normal/out-of-frame 3 khung, ratio ngay khi về trong dải); dính kệ
 * chỉ vượt qua đóng băng (b)/(c), KHÔNG vượt (a)/(d).
 * §5 khóa G6/G10/G11: `stepHandPoint` (miễn trừ lọc+kẹp cho bước dính kệ
 * — T-3 đóng vòng); `findNearest` đánh giá 2 ứng viên (vật kệ chỉ thắng
 * khi gần hơn hẳn ≥ 0,05 m, đo vật kệ bằng điểm đã dính, vật bàn bằng điểm
 * thô) + vị trí kệ hiển thị theo công thức slotX reconcile (T-4); kẹp tâm
 * vật cầm nới tới mặt phẳng kệ khi tay trong vùng kệ + tick rơi giữa chừng
 * dùng chung landPos kệ (T-5).
 * §6 khóa HUD + panel: 3 số mới (s/sRef lúc tay ở kệ, span 2 tay lúc zoom,
 * hiệu vi phân độ sâu P lúc xoay khung nhìn) + lý do đóng băng Z; phản hồi
 * ra-khỏi-khung chạy cả khi đang cầm vật; App truyền shelfXs cho panel.
 * §7 hồi quy sub-run (V46 96, V45 81, V44 66, V43 86, V26 126, i18n 260).
 * §8 khóa doc V47 + GOAL/roadmap lên số V47 (battery 84/84, chunk mới).
 *
 * Chạy: npx tsx scripts/verify-vong47-lay-do-ke.ts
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
  classifyFingerPose,
  computePinchRatio,
  depthFromHandSize,
  handAvatarColorHex,
  isDepthFreezeOverridable,
  isGrabPinch,
  isShelfSnapPoint,
  isShelfZone,
  isStillShelfSnapped,
  stepHandPoint,
  DepthTrustTracker,
  HandIntentMachine,
  OneEuroFilter,
  clampHandDelta,
  HAND_DEPTH_LOG_K,
  HAND_DEPTH_RATIO_MAX,
  HAND_DEPTH_RATIO_MIN,
  HAND_LIMIT_X_M,
  HAND_LIMIT_Z_M,
  PINCH_OFF_RATIO,
  SHELF_COLUMN_TOL_M,
  SHELF_SNAP_EXIT_COLUMN_TOL_M,
  SHELF_SNAP_EXIT_Z_M,
  SHELF_SNAP_WEAK_Z_M,
  SHELF_Y_M,
  SHELF_Z_M,
  SHELF_ZONE_HEIGHT_MAX_M,
  SHELF_ZONE_HEIGHT_MIN_M,
  SHELF_ZONE_X_MAX_M,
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

/** ctx có bbox thật (cốc sâu 10 cm, rộng 8 cm) — T-5 đo kẹp tâm vật cầm. */
function makeCtxWithBbox(instances: SceneInstance[], nowMs: number): HandSessionContext {
  const ctx = makeCtx(instances, nowMs);
  return {
    ...ctx,
    getAsset: () => ({ geometry: { boundingBoxM: { width: 0.08, depth: 0.1 } } }) as never,
  };
}

// ── Fixture landmark tay (21 điểm; handSize = |0−9| = 0,20) ────────────────
// Ngưỡng phân loại: duỗi khi dist(tip, MCP) > 0,5 × 0,20 = 0,10; cuộn chặt
// ~0,25× = 0,05; duỗi nhẹ 0,55× = 0,11; xòe 0,75× = 0,15. Tỉ lệ chụm =
// |4−8| / 0,20; chụm khi < 0,30 (tức |4−8| < 0,06).
function mkHand(o: {
  /** Cái + trỏ chạm nhau (tỉ lệ ~0,07) hay trỏ duỗi riêng. */
  pinch?: boolean;
  /** Độ duỗi từng ngón (tỉ lệ × handSize): 0,25 cuộn chặt, 0,55 duỗi nhẹ, 0,75 xòe. */
  indexExt?: number;
  middleExt?: number;
  ringExt?: number;
  pinkyExt?: number;
  /** Ngón cái: 'pressed' ép vào lòng bàn tay, 'out' chìa ra ngoài, 'extended' duỗi xa. */
  thumb?: 'pressed' | 'out' | 'extended';
  /** Ghi đè vị trí đầu ngón trỏ / đầu ngón cái (dùng cho biến thể chỉ tay + cái chạm trỏ, nắm cái chìa). */
  indexTip?: [number, number];
  thumbTip?: [number, number];
}): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6, z: 0 }));
  const set = (i: number, x: number, y: number) => {
    lm[i] = { x, y, z: 0 };
  };
  // Cổ tay + MCP (cố định) — handSize = |0−9| = 0,20.
  set(0, 0.5, 0.8);
  set(5, 0.44, 0.62);
  set(9, 0.5, 0.6);
  set(13, 0.56, 0.62);
  set(17, 0.61, 0.64);
  // Đầu ngón giữa/áp út/út: duỗi thẳng lên trên MCP theo tỉ lệ duỗi.
  const tipUp = (mcp: number, tip: number, extRatio: number) => {
    const m = lm[mcp];
    set(tip, m.x, m.y - extRatio * 0.2);
  };
  tipUp(9, 12, o.middleExt ?? 0.25);
  tipUp(13, 16, o.ringExt ?? 0.25);
  tipUp(17, 20, o.pinkyExt ?? 0.25);
  // Ngón trỏ: chụm thì đầu ngón ở điểm chụm (0,46, 0,68); không chụm thì duỗi lên.
  if (o.indexTip) set(8, o.indexTip[0], o.indexTip[1]);
  else if (o.pinch) set(8, 0.46, 0.68);
  else tipUp(5, 8, o.indexExt ?? 0.75);
  // Ngón cái: ghi đè thắng; 'out'/'extended'/'pressed' có vị trí riêng;
  // mặc định khi chụm thì đầu ngón ở điểm chụm (0,47, 0,69) — |4−8| ≈ 0,014.
  if (o.thumbTip) set(4, o.thumbTip[0], o.thumbTip[1]);
  else if (o.thumb === 'out') set(4, 0.36, 0.7);
  else if (o.thumb === 'extended') set(4, 0.34, 0.62);
  else if (o.thumb === 'pressed') set(4, 0.52, 0.7);
  else set(4, 0.47, 0.69);
  // Khớp giữa (không ảnh hưởng phân loại — điền trung điểm cho đủ hình).
  const mid = (a: number, b: number, c: number) => {
    set(b, (lm[a].x + lm[c].x) / 2, (lm[a].y + lm[c].y) / 2);
  };
  set(1, 0.46, 0.76);
  set(2, 0.44, 0.72);
  set(3, 0.46, 0.7);
  mid(5, 6, 8);
  mid(6, 7, 8);
  mid(9, 10, 12);
  mid(10, 11, 12);
  mid(13, 14, 16);
  mid(14, 15, 16);
  mid(17, 18, 20);
  mid(18, 19, 20);
  return lm;
}

/** Chụm nhón thật (T-1): cái–trỏ chạm, ngón giữa duỗi nhẹ, áp út + út cuộn. */
const PINCH_CURLED = mkHand({ pinch: true, middleExt: 0.55, ringExt: 0.25, pinkyExt: 0.25 });
/** Nắm đấm (đối chứng âm): 4 ngón cuộn + cái ép lên ngón trỏ cuộn, tỉ lệ |4−8| vẫn nhỏ. */
const FIST = mkHand({ pinch: true, middleExt: 0.25, ringExt: 0.25, pinkyExt: 0.25 });
/** Xòe thật: 5 ngón xòe nhưng không thẳng tuyệt đối (~0,75×). */
const OPEN_REAL = mkHand({ middleExt: 0.75, ringExt: 0.75, pinkyExt: 0.75, thumb: 'extended' });

// Fixture vật: 1 cốc trên kệ (1 vật → slotX hiển thị = 0), 1 cốc trên bàn.
const SHELF_CUP = inst(
  'OL3D-EQP-BKR-0001',
  'INST-SHELF-0001',
  [0, 0.138, -0.45],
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
const P_SHELF: BenchPoint = { x: 0, z: -0.45, heightM: 0.138 };

function lm9(x: number, y: number): Landmark {
  return { x, y, z: 0 };
}

async function main() {
  let nowMs = 1000;
  const tick = (ms = 16) => {
    nowMs += ms;
    return nowMs;
  };

  // ── §1: Cửa pose P1 — isGrabPinch + fixture chụm-thật (T-1, T-2, T-7) ───
  console.log('--- §1: Cửa pose P1 — isGrabPinch + fixture chụm-thật ---');
  {
    // T-1: chụm-thật qua classifyFingerPose + isGrabPinch.
    check(
      classifyFingerPose(PINCH_CURLED) === 'other',
      "T-1: chụm-thật qua classifyFingerPose cũ = 'other' (ghi nhận — KHÔNG sửa hàm dùng chung)",
      classifyFingerPose(PINCH_CURLED),
    );
    check(
      close(computePinchRatio(PINCH_CURLED), 0.07, 0.02),
      'T-1: chụm-thật có tỉ lệ chụm < 0,30',
      String(computePinchRatio(PINCH_CURLED)),
    );
    check(isGrabPinch(PINCH_CURLED) === true, 'T-1: chụm-thật → isGrabPinch = true');
    check(isGrabPinch(FIST) === false, 'T-1: nắm đấm (đối chứng âm) → isGrabPinch = false');
    check(
      classifyFingerPose(FIST) === 'fist',
      "T-1: nắm đấm qua classifyFingerPose = 'fist' (veto nắm còn nguyên)",
      classifyFingerPose(FIST),
    );
    check(isGrabPinch(OPEN_REAL) === false, 'T-1: xòe-thật → isGrabPinch = false');
    check(
      classifyFingerPose(OPEN_REAL) === 'open',
      "T-1: xòe-thật qua classifyFingerPose = 'open'",
      classifyFingerPose(OPEN_REAL),
    );
    check(isGrabPinch(null) === false, 'T-1: thiếu landmark → isGrabPinch = false');
    check(isGrabPinch([]) === false, 'T-1: mảng rỗng → isGrabPinch = false');

    // T-2: biến thể tay — chỉ nhón (≥ 1 ngón xòe) + không phải fist → grab.
    // Lưu ý: hình PINCH_CURLED cũng là hình "nắm lỏng" / "cầm bút" (không
    // phân biệt được bằng landmark — rủi ro P1 đã biết, đo tần suất ở M3).
    const variants: Array<{ name: string; lm: Landmark[]; grab: boolean }> = [
      { name: 'nhón, ngón giữa duỗi nhẹ (T-1; cũng là nắm lỏng/cầm bút)', lm: PINCH_CURLED, grab: true },
      { name: 'nhón, chỉ áp út duỗi nhẹ', lm: mkHand({ pinch: true, middleExt: 0.25, ringExt: 0.55, pinkyExt: 0.25 }), grab: true },
      { name: 'nhón, chỉ út duỗi nhẹ', lm: mkHand({ pinch: true, middleExt: 0.25, ringExt: 0.25, pinkyExt: 0.55 }), grab: true },
      { name: 'nhón, cả 3 ngón xòe (pose pinch cũ)', lm: mkHand({ pinch: true, middleExt: 0.75, ringExt: 0.75, pinkyExt: 0.75 }), grab: true },
      { name: 'nhón, 0 ngón xòe (P1 LOẠI — ghi rõ, không phải bug)', lm: mkHand({ pinch: true, middleExt: 0.25, ringExt: 0.25, pinkyExt: 0.25 }), grab: false },
      { name: 'nắm đấm, cái ép (FIST)', lm: FIST, grab: false },
      { name: 'nắm đấm, cái chìa ra ngoài (T-7: tỉ lệ nhỏ + 0 ngón xòe → P1 chặn, không mở lỗ P2)', lm: mkHand({ indexTip: [0.38, 0.68], thumbTip: [0.36, 0.7], middleExt: 0.25, ringExt: 0.25, pinkyExt: 0.25 }), grab: false },
      { name: 'nắm đấm, cái duỗi xa (T-7)', lm: mkHand({ indexTip: [0.36, 0.64], thumbTip: [0.34, 0.62], middleExt: 0.25, ringExt: 0.25, pinkyExt: 0.25 }), grab: false },
      { name: 'chỉ tay (trỏ duỗi, cái ép)', lm: mkHand({ middleExt: 0.25, ringExt: 0.25, pinkyExt: 0.25, thumb: 'pressed' }), grab: false },
      { name: 'chỉ tay + cái chạm đầu trỏ (RỦI RO P1 đã biết — ghi rõ)', lm: mkHand({ indexTip: [0.44, 0.47], thumbTip: [0.45, 0.48], middleExt: 0.55, ringExt: 0.25, pinkyExt: 0.25 }), grab: true },
      { name: 'tay OK (cái–trỏ chạm, 3 ngón xòe)', lm: mkHand({ pinch: true, middleExt: 0.75, ringExt: 0.75, pinkyExt: 0.75 }), grab: true },
    ];
    for (const v of variants) {
      check(isGrabPinch(v.lm) === v.grab, `T-2: ${v.name} → isGrabPinch = ${v.grab}`);
    }

    // T-7 (hồi quy veto nắm): máy ý định không grab khi pose fist dù tỉ lệ nhỏ.
    const m7 = new HandIntentMachine();
    const r7 = m7.update({
      hasHand: true,
      pose: classifyFingerPose(FIST),
      pinchRatio: computePinchRatio(FIST),
      grabPinch: isGrabPinch(FIST),
      point: P_SHELF,
      nowMs: tick(),
    });
    check(r7.emits.length === 0 && m7.current === 'hover', 'T-7: nắm đấm 1 khung → không vào grab-intent (veto fist)');
  }

  // ── §2: Máy ý định — vào bằng grabPinch, G9, tap 100 ms, T-6, T-9, T-10 ─
  console.log('--- §2: Máy ý định — vào bằng grabPinch, G9, tap, T-6/T-9/T-10 ---');
  {
    type Step = {
      t: number;
      hand: boolean;
      lm: Landmark[] | null;
      point: BenchPoint;
    };
    const run = (steps: Step[]) => {
      const m = new HandIntentMachine();
      const emits: Array<{ type: string; at: number; point: BenchPoint }> = [];
      for (const s of steps) {
        const pose = s.lm ? classifyFingerPose(s.lm) : 'other';
        const ratio = s.lm ? computePinchRatio(s.lm) : NaN;
        const r = m.update({
          hasHand: s.hand,
          pose,
          pinchRatio: ratio,
          grabPinch: s.lm ? isGrabPinch(s.lm) : false,
          point: s.point,
          nowMs: s.t,
        });
        for (const e of r.emits) emits.push({ type: e.type, at: s.t, point: e.point });
      }
      return { m, emits };
    };
    const open = (t: number, point = P_SHELF): Step => ({ t, hand: true, lm: OPEN_REAL, point });
    const pinch = (t: number, point = P_SHELF): Step => ({ t, hand: true, lm: PINCH_CURLED, point });
    const noHand = (t: number): Step => ({ t, hand: false, lm: null, point: P_SHELF });

    // G9 / T-9: chụm 150 ms → grab → giữ yên → buông ở tổng 350 ms → 'release'.
    const a = run([noHand(0), open(100), pinch(200), pinch(300), pinch(360), open(400), open(510)]);
    check(
      a.emits.some((e) => e.type === 'grab' && e.at === 360),
      "T-9: chụm-thật 150 ms → grab phát ở t=360 (vào bằng grabPinch, pose chỉ là 'other')",
      JSON.stringify(a.emits),
    );
    check(
      a.emits.some((e) => e.type === 'release' && e.at === 510) && !a.emits.some((e) => e.type === 'tap'),
      "T-9/G9: buông sau grab (tổng 350 ms, đứng yên) → 'release', KHÔNG phải 'tap'",
      JSON.stringify(a.emits),
    );
    // Đầu-cuối: grab → reducer cầm cốc kệ; release → grab = null; move sau → không effect.
    let st: HandSessionState = createHandSessionState();
    let r = applyHandEvent(st, { type: 'grab', point: P_SHELF }, makeCtx([SHELF_CUP], tick()));
    st = r.state;
    check(st.grab?.instanceId === 'INST-SHELF-0001', 'T-9: grab cầm được cốc trên kệ (đầu-cuối)');
    r = applyHandEvent(st, { type: 'release', point: P_SHELF, velocity: { x: 0, y: 0, z: 0 } }, makeCtx([SHELF_CUP], tick()));
    st = r.state;
    check(st.grab === null, "T-9: sau 'release', state.grab = null (không dính ma)");
    r = applyHandEvent(st, { type: 'move', point: { x: 0.2, z: -0.4, heightM: 0.138 } }, makeCtx([SHELF_CUP], tick()));
    check(r.effects.length === 0, "T-9: 'move' sau khi buông → không effect (vật không dính theo tay)");

    // Tap chỉ từ chụm < 150 ms chưa từng vào dragging + đủ 100 ms.
    const b = run([noHand(0), open(100), pinch(200), pinch(300), open(320)]);
    check(
      b.emits.some((e) => e.type === 'tap' && e.at === 320) && !b.emits.some((e) => e.type === 'grab'),
      "G9(i): chụm 120 ms rồi buông (chưa từng dragging) → 'tap', không grab",
      JSON.stringify(b.emits),
    );
    const c = run([noHand(0), open(100), pinch(200), open(250)]);
    check(
      c.emits.length === 0 && c.m.current === 'hover',
      'G9(i): chụm 50 ms rồi buông → không phát gì (sàn tap 100 ms — V26 7h giữ nguyên)',
      JSON.stringify(c.emits),
    );
    // Tap đầu-cuối: tap chọn vật (không cầm).
    let stT: HandSessionState = createHandSessionState();
    const rT = applyHandEvent(stT, { type: 'tap', point: P_SHELF }, makeCtx([SHELF_CUP], tick()));
    check(
      rT.state.grab === null && rT.effects.some((e) => e.kind === 'select-instance'),
      "G9(i): 'tap' ở reducer chỉ select-instance, không tạo grab",
    );

    // T-6: 1 khung tỉ lệ nhảy > 0,45 giữa lúc chụm thì hold reset (G8 còn lại);
    // còn pose flicker 'other' (tỉ lệ vẫn < 0,30) thì KHÔNG reset (nhờ thoát mới).
    const d = run([noHand(0), open(100), pinch(200), pinch(250), { t: 300, hand: true, lm: OPEN_REAL, point: P_SHELF }, pinch(330), pinch(400), pinch(490)]);
    check(
      !d.emits.some((e) => e.type === 'grab' && e.at < 490) && d.emits.some((e) => e.type === 'grab' && e.at === 490),
      'T-6: tỉ lệ nhảy 1 khung → hold reset, grab phát lại sau 150 ms giữ mới (t=490)',
      JSON.stringify(d.emits),
    );
    // Thoát grab-intent không còn vì pose 'other': chụm-thật giữ 150 ms vẫn grab
    // (đã khóa ở T-9 trên — pose của PINCH_CURLED là 'other' suốt chuỗi).

    // T-10: mất tay 350 ms giữa lúc cầm → tracking-lost ở 300 ms.
    const e = run([noHand(0), open(100), pinch(200), pinch(360), noHand(400), noHand(500), noHand(650), noHand(710)]);
    check(
      e.emits.some((x) => x.type === 'tracking-lost' && x.at === 710) && e.m.current === 'idle',
      'T-10: mất tay quá grace 300 ms → tracking-lost đúng t=710, về idle',
      JSON.stringify(e.emits),
    );
    // T-10 (KT-02 hồi quy): cầm lại vật đang rơi → xóa drop session.
    let st2: HandSessionState = createHandSessionState();
    let r2 = applyHandEvent(st2, { type: 'grab', point: { x: 0.5, z: 0.1, heightM: 0.1 } }, makeCtx([BENCH_CUP], tick()));
    st2 = r2.state;
    r2 = applyHandEvent(st2, { type: 'release', point: { x: 0.5, z: 0.1, heightM: 0.1 }, velocity: { x: 0, y: 0, z: 0 } }, makeCtx([BENCH_CUP], tick()));
    st2 = r2.state;
    check(st2.drops['INST-BENCH-0001'] !== undefined, 'T-10: buông tạo vòng rơi (setup)');
    r2 = applyHandEvent(st2, { type: 'grab', point: { x: 0.5, z: 0.1, heightM: 0.1 } }, makeCtx([BENCH_CUP], tick()));
    st2 = r2.state;
    check(
      st2.drops['INST-BENCH-0001'] === undefined && st2.grab?.instanceId === 'INST-BENCH-0001',
      'T-10: cầm lại vật đang rơi → xóa drop, cầm lại được (KT-02)',
    );
  }

  // ── §3: Dính kệ X+cao + hysteresis + chống dính nhầm + vượt đóng băng ────
  console.log('--- §3: Dính kệ X+cao + hysteresis + chống dính nhầm ---');
  {
    check(SHELF_ZONE_HEIGHT_MIN_M === 0.03, 'Dải cao kệ nới: dưới = 0,03 m', String(SHELF_ZONE_HEIGHT_MIN_M));
    check(SHELF_ZONE_HEIGHT_MAX_M === 0.32, 'Dải cao kệ nới: trên = 0,32 m', String(SHELF_ZONE_HEIGHT_MAX_M));
    check(SHELF_ZONE_X_MAX_M === 0.69, 'Biên X vùng kệ: |x| ≤ 0,69 m', String(SHELF_ZONE_X_MAX_M));
    // Re-baseline 11/12/2026 (làn 4): ngưỡng yếu −0,15 → −0,10 (đòn V58 gốc §2.1, tay thật lấy vật kệ rất khó).
    check(SHELF_SNAP_WEAK_Z_M === -0.1, 'Tín hiệu yếu nửa sau bàn: zDepth ≤ −0,10 (11/12/2026)', String(SHELF_SNAP_WEAK_Z_M));
    check(SHELF_COLUMN_TOL_M === 0.2, 'Dung sai cột kệ (vào): |x − x_vật| ≤ 0,20 m', String(SHELF_COLUMN_TOL_M));
    check(SHELF_SNAP_EXIT_COLUMN_TOL_M === 0.3, 'Dung sai cột kệ (ra): |x − x_vật| ≤ 0,30 m', String(SHELF_SNAP_EXIT_COLUMN_TOL_M));
    check(SHELF_SNAP_EXIT_Z_M === -0.05, 'Thoát kệ theo sâu: zDepth > −0,05', String(SHELF_SNAP_EXIT_Z_M));

    // isShelfZone: dải cao mới + biên X.
    check(isShelfZone({ x: 0, z: -0.45, heightM: 0.03 }), 'isShelfZone: biên dưới cao 0,03 → true');
    check(isShelfZone({ x: 0, z: -0.45, heightM: 0.32 }), 'isShelfZone: biên trên cao 0,32 → true');
    check(!isShelfZone({ x: 0, z: -0.45, heightM: 0.02 }), 'isShelfZone: cao 0,02 → false');
    check(!isShelfZone({ x: 0, z: -0.45, heightM: 0.33 }), 'isShelfZone: cao 0,33 → false');
    check(isShelfZone({ x: 0.69, z: -0.45, heightM: 0.138 }), 'isShelfZone: biên X = 0,69 → true');
    check(!isShelfZone({ x: 0.7, z: -0.45, heightM: 0.138 }), 'isShelfZone: X = 0,70 (ngoài kệ) → false');
    check(!isShelfZone({ x: 0, z: -0.45, heightM: 0 }), 'isShelfZone: cao 0 (mặt bàn) → false');

    // benchPointFromHand với shelfXs = [0] (1 cốc kệ ở X = 0).
    // lm9.x cho bench X: x = (0,5 − lm9.x) × 2,4 → X = 0 ⟺ lm9.x = 0,5; X = 0,25 ⟺ lm9.x = 0,3958.
    // lm9.y cho cao: cao = (0,7 − y) × 0,875 → cao 0,138 ⟺ y = 0,5423; cao 0,10 ⟺ y = 0,5857.
    const shelfPt = benchPointFromHand(lm9(0.5, 0.5423), 133, 100, 0, false, { shelfXs: [0] });
    check(
      shelfPt.z === -0.45,
      'Dính kệ X+cao: tay ở X vật kệ + cao 0,138 + s/sRef = 1,33 (zDepth −0,18) → Z dính −0,450 m (V49: lật dấu — kệ tới bằng tay đưa sát, không cần 2,04)',
      `z=${shelfPt.z}`,
    );
    // Re-baseline 11/12/2026 (làn 4): ngưỡng yếu −0,10 nên s/sRef = 1,25
    // (zDepth −0,14) nay DÍNH; ca không-dính chuyển xuống s/sRef = 1,10.
    const weakPt = benchPointFromHand(lm9(0.5, 0.5423), 110, 100, 0, false, { shelfXs: [0] });
    check(
      weakPt.z !== -0.45 && close(weakPt.z, depthFromHandSize(110, 100, 0), 1e-9),
      'Dính kệ X+cao: s/sRef = 1,10 (zDepth −0,06, trên ngưỡng yếu −0,10) → không dính (11/12/2026)',
      `z=${weakPt.z}`,
    );
    const colPt = benchPointFromHand(lm9(0.3958, 0.5423), 75, 100, 0, false, { shelfXs: [0] });
    check(
      colPt.z !== -0.45,
      'Chống dính nhầm (cột): tay ở X = 0,25 (|Δ| = 0,25 > 0,20) → không dính kệ',
      `z=${colPt.z}`,
    );
    const xBoundPt = benchPointFromHand(lm9(0.1667, 0.5423), 75, 100, 0, false, { shelfXs: [0] });
    check(
      xBoundPt.z !== -0.45,
      'Chống dính nhầm (biên X): tay ở X = 0,80 (ngoài kệ) → không dính kệ',
      `z=${xBoundPt.z}`,
    );
    const hPt = benchPointFromHand(lm9(0.5, 0.7), 75, 100, 0, false, { shelfXs: [0] });
    check(
      hPt.z !== -0.45,
      'Chống dính nhầm (cao): tay ở mặt bàn (cao 0) → không dính kệ',
      `z=${hPt.z}`,
    );
    // Hysteresis: đã dính thì giữ khi zDepth nhích lên −0,10 (chưa tới −0,05).
    const stickyPt = benchPointFromHand(lm9(0.5, 0.5423), 118, 100, -0.45, false, { shelfXs: [0], wasSnapped: true });
    check(stickyPt.z === -0.45, 'Hysteresis: đã dính + zDepth −0,10 (chưa tới −0,05) → vẫn dính', `z=${stickyPt.z}`);
    const exitZPt = benchPointFromHand(lm9(0.5, 0.5423), 95, 100, -0.45, false, { shelfXs: [0], wasSnapped: true });
    check(exitZPt.z !== -0.45, 'Hysteresis: đã dính + zDepth +0,03 (> −0,05) → thoát kệ (V49: lật dấu)', `z=${exitZPt.z}`);
    const exitHPt = isStillShelfSnapped({ x: 0, z: 0, heightM: 0.37 }, -0.18, [0]);
    check(!exitHPt, 'Hysteresis: đã dính + cao 0,37 (> 0,36) → thoát kệ (test trực tiếp — cao tay qua lm9 bị kẹp tối đa 0,35 nên không đạt 0,37 qua benchPointFromHand)');
    const exitXPt = benchPointFromHand(lm9(0.3125, 0.5423), 75, 100, -0.45, false, { shelfXs: [0], wasSnapped: true });
    check(exitXPt.z !== -0.45, 'Hysteresis: đã dính + X = 0,45 (|Δ| = 0,35 > 0,30) → thoát kệ', `z=${exitXPt.z}`);
    // Dự phòng khi không có shelfXs: luật cũ V46 (Z sâu) còn nguyên.
    const legacyPt = benchPointFromHand(lm9(0.5, 0.5423), 204, 100, 0);
    check(legacyPt.z === -0.45, 'Dự phòng (không shelfXs): s/sRef = 2,04 → dính theo luật cũ V46 (V49: lật dấu)', `z=${legacyPt.z}`);
    const legacyNoPt = benchPointFromHand(lm9(0.5, 0.5423), 133, 100, 0);
    check(legacyNoPt.z !== -0.45, 'Dự phòng (không shelfXs): s/sRef = 1,33 (zDepth −0,18) → không dính (luật cũ, V49: lật dấu)', `z=${legacyNoPt.z}`);
    const emptyPt = benchPointFromHand(lm9(0.5, 0.5423), 75, 100, 0, false, { shelfXs: [] });
    check(emptyPt.z !== -0.45, 'Kệ trống (shelfXs = []): không dính (không có vật để dính)', `z=${emptyPt.z}`);
    // Dính kệ chỉ vượt đóng băng (b)/(c), không vượt (a)/(d).
    const softFrozen = benchPointFromHand(lm9(0.5, 0.5423), 133, 100, -0.2, true, { shelfXs: [0], freezeOverridable: true });
    check(softFrozen.z === -0.45, 'Vượt đóng băng mềm (b)/(c): freezeZ + overridable → vẫn dính kệ', `z=${softFrozen.z}`);
    const hardFrozen = benchPointFromHand(lm9(0.5, 0.5423), 133, 100, -0.2, true, { shelfXs: [0], freezeOverridable: false });
    check(hardFrozen.z === -0.2, 'Chặn đóng băng cứng (a)/(d): freezeZ + không overridable → giữ currentZ', `z=${hardFrozen.z}`);

    // Test khóa chống dính nhầm bắt buộc (phạm vi mục 8): tay ở mép sau bàn,
    // cao 0,10 m, xa cột kệ → KHÔNG snap lên kệ, KHÔNG cầm vật kệ.
    const antiPt = benchPointFromHand(lm9(0.3333, 0.5857), 75, 100, 0, false, { shelfXs: [0] });
    check(antiPt.z !== -0.45, 'Chống dính nhầm (đầu-cuối): tay mép sau + cao 0,10 + xa cột → điểm không snap', `z=${antiPt.z}`);
    const antiFound = findNearestHandTarget([SHELF_CUP], antiPt.x, antiPt.z, antiPt.heightM, new Set(), null, tick());
    check(antiFound === null, 'Chống dính nhầm (đầu-cuối): điểm không snap → không cầm vật kệ', antiFound ? antiFound.instanceId : 'null');
    let stA: HandSessionState = createHandSessionState();
    const rA = applyHandEvent(stA, { type: 'grab', point: antiPt }, makeCtx([SHELF_CUP], tick()));
    check(rA.state.grab === null, 'Chống dính nhầm (đầu-cuối): grab ở điểm không snap → không cầm gì');
  }

  // ── §4: FreezeZ tách lý do + mở lại theo từng nguyên nhân ─────────────────
  console.log('--- §4: FreezeZ tách lý do + mở lại theo từng nguyên nhân ---');
  {
    const upd = (tr: DepthTrustTracker, s: number, nz = 1, inFrame = true, sRef = 100) =>
      tr.update({ s, sRef, palmNormalAbsZ: nz, inFrame });
    // Ổn định → tin, lý do 'ok'.
    const t1 = new DepthTrustTracker();
    const r1 = upd(t1, 120);
    check(r1.trusted === true && r1.reason === 'ok', "Tin cậy: tay ổn định → { trusted: true, reason: 'ok' }", JSON.stringify(r1));
    check(t1.isFrozen === false, 'Tin cậy: isFrozen = false khi ổn định');
    // (a) nhảy cỡ → reason 'jump', mở lại sau 1 khung tốt (mới — V26 khóa 3 khung đã sửa).
    const t2 = new DepthTrustTracker();
    upd(t2, 120);
    const r2 = upd(t2, 160);
    check(r2.trusted === false && r2.reason === 'jump', "Nhảy cỡ 120→160 → { trusted: false, reason: 'jump' }", JSON.stringify(r2));
    check(t2.isFrozen === true, 'Nhảy cỡ → isFrozen = true');
    check(upd(t2, 160).trusted === true && t2.isFrozen === false, 'Nhảy cỡ: 1 khung tốt → mở lại ngay (không khóa 3 khung)');
    // (b) lòng bàn tay xoay cạnh → reason 'palm-normal', mở lại sau 3 khung tốt.
    const t3 = new DepthTrustTracker();
    upd(t3, 120);
    const r3 = upd(t3, 120, 0.3);
    check(r3.trusted === false && r3.reason === 'palm-normal', "Xoay cạnh |n_z| = 0,3 → reason 'palm-normal'", JSON.stringify(r3));
    check(upd(t3, 120, 1).trusted === false && upd(t3, 120, 1).trusted === false, '(b): 2 khung tốt vẫn đóng băng');
    check(upd(t3, 120, 1).trusted === true && t3.isFrozen === false, '(b): khung tốt thứ 3 → mở lại');
    // (c) tay ra khỏi khung → reason 'out-of-frame', mở lại sau 3 khung tốt.
    const t4 = new DepthTrustTracker();
    upd(t4, 120);
    const r4 = upd(t4, 120, 1, false);
    check(r4.trusted === false && r4.reason === 'out-of-frame', "Ra khỏi khung → reason 'out-of-frame'", JSON.stringify(r4));
    check(upd(t4, 120, 1, true).trusted === false && upd(t4, 120, 1, true).trusted === false, '(c): 2 khung tốt vẫn đóng băng');
    check(upd(t4, 120, 1, true).trusted === true, '(c): khung tốt thứ 3 → mở lại');
    // (d) tỉ lệ ngoài dải → reason 'ratio', mở lại ngay khi tỉ lệ về trong dải.
    const t5 = new DepthTrustTracker();
    upd(t5, 120);
    const r5 = upd(t5, 310);
    check(r5.trusted === false && r5.reason === 'ratio', "Tỉ lệ 310/100 = 3,1 > 2,5 → reason 'ratio'", JSON.stringify(r5));
    check(upd(t5, 240).trusted === true && t5.isFrozen === false, '(d): tỉ lệ về trong dải (240/100 = 2,4) → mở lại ngay (không đếm khung)');
    // (e) số liệu không hợp lệ → reason 'invalid', mở lại sau 1 khung tốt.
    const t8 = new DepthTrustTracker();
    const r8 = upd(t8, NaN);
    check(r8.trusted === false && r8.reason === 'invalid', "s = NaN → reason 'invalid'", JSON.stringify(r8));
    check(upd(t8, 120).trusted === true && t8.isFrozen === false, '(e): 1 khung tốt → mở lại ngay');
    // Ưu tiên lý do: nhảy cỡ (cứng) thắng xoay cạnh (mềm) khi cùng fail.
    const t9 = new DepthTrustTracker();
    upd(t9, 120);
    const r9 = upd(t9, 160, 0.3);
    check(r9.reason === 'jump', "Nhảy cỡ + xoay cạnh cùng lúc → reason 'jump' (cứng thắng mềm)", JSON.stringify(r9));
    // Mở lại từ cả 2 slot: tracker là trạng thái riêng mỗi slot — 2 tracker độc lập.
    const tA = new DepthTrustTracker();
    const tB = new DepthTrustTracker();
    upd(tA, 120);
    upd(tB, 120);
    upd(tA, 160);
    check(tA.isFrozen === true && tB.isFrozen === false, 'Mở lại theo slot: slot A đóng băng không khóa slot B');
    check(upd(tA, 160).trusted === true && tB.isFrozen === false, 'Mở lại theo slot: A mở lại sau 1 khung, B không bị ảnh hưởng');
    // reset() xóa cả lý do đóng băng.
    const t10 = new DepthTrustTracker();
    upd(t10, 120);
    upd(t10, 160);
    t10.reset();
    check(t10.isFrozen === false && upd(t10, 200).trusted === true, 'reset(): khung sau tin ngay (không nhớ lý do cũ)');
    // Vượt đóng băng: chỉ (b)/(c) vượt được, (a)/(d)/(e) không.
    check(
      isDepthFreezeOverridable('palm-normal') === true &&
        isDepthFreezeOverridable('out-of-frame') === true &&
        isDepthFreezeOverridable('jump') === false &&
        isDepthFreezeOverridable('ratio') === false &&
        isDepthFreezeOverridable('invalid') === false &&
        isDepthFreezeOverridable('ok') === true,
      'Vượt đóng băng: chỉ (b)/(c) mềm vượt được; (a)/(d)/(e) cứng không vượt',
    );
  }

  // ── §5: G6 (T-3) + G10 (T-4, 2 ứng viên) + G11 (T-5) ─────────────────────
  console.log('--- §5: G6 (T-3) + G10 (T-4) + G11 (T-5) ---');
  {
    // T-3 (ĐIỀU KIỆN ĐÓNG VÒNG): điểm kệ đã snap → qua kẹp+lọc 10 khung →
    // findNearest vẫn chọn đúng vật kệ ở khung chụm.
    const filters = { x: new OneEuroFilter(), z: new OneEuroFilter(0.5), h: new OneEuroFilter() };
    const prevClamped: BenchPoint = { x: 0, z: -0.3, heightM: 0.138 };
    const rawShelf: BenchPoint = { x: 0, z: -0.45, heightM: 0.138 };
    // Vòng 48: stepHandPoint(prevClamped, …) trả { point, clamped } — gốc
    // kẹp khung sau là đích đã kẹp (clamped), không phải điểm đã lọc
    // (KT-15-S-2). T-3 vẫn khóa qua .point như trước.
    let s1 = stepHandPoint(prevClamped, rawShelf, filters, 33, 1000);
    let p1 = s1.point;
    check(
      p1.z === -0.45,
      'T-3: khung chụm đầu tiên — điểm dính kệ tới ngay −0,450 m (miễn trừ kẹp+lọc)',
      `z=${p1.z}`,
    );
    let p10 = p1;
    let c10 = s1.clamped;
    for (let i = 0; i < 9; i++) {
      const s = stepHandPoint(c10, rawShelf, filters, 33, 1000 + (i + 1) * 33);
      p10 = s.point;
      c10 = s.clamped;
    }
    check(p10.z === -0.45 && isShelfZone(p10), 'T-3: sau 10 khung, điểm vẫn ở mặt phẳng kệ (không bị lọc kéo về)', `z=${p10.z}`);
    const found3 = findNearestHandTarget([SHELF_CUP], p1.x, p1.z, p1.heightM, new Set(), null, tick());
    check(found3?.instanceId === 'INST-SHELF-0001', 'T-3: findNearest ở khung chụm chọn đúng cốc trên kệ', found3 ? found3.instanceId : 'null');
    // Đối chứng G6 (cơ chế cũ): kẹp + lọc KHÔNG miễn trừ thì 10 khung không tới kệ.
    const fz = new OneEuroFilter(0.5);
    let zOld = -0.3;
    let lastOld = { x: 0, z: -0.3, heightM: 0.138 };
    for (let i = 0; i < 10; i++) {
      const d = clampHandDelta(0, 0, -0.45 - lastOld.z, 33);
      const tz = lastOld.z + d.dz;
      zOld = fz.filter(tz, 1000 + i * 33);
      lastOld = { x: 0, z: zOld, heightM: 0.138 };
    }
    check(zOld > -0.4, 'T-3 (đối chứng G6): không miễn trừ thì sau 10 khung Z vẫn > −0,40 (chưa tới vùng kệ)', `z=${zOld.toFixed(3)}`);

    // T-4 (G10): vật kệ ở vị trí thô cũ, reconcile đổi slotX → findNearest đo
    // theo vị trí HIỂN THỊ (slotX), không đo vị trí thô.
    // 2 vật kệ, vị trí thô cũ [0,32] và [−0,32] (lúc còn 5 vật); reconcile
    // đóng băng slot hiển thị vào shelfSlotX: A → −0,08, B → +0,08
    // (V73 bỏ công thức căn-giữa stepX = 0,16 — fixture theo ngữ nghĩa đóng băng).
    const shelfA = inst('OL3D-EQP-BKR-0001', 'INST-SHELF-A', [0.32, 0.138, -0.45], { attachmentSlot: 'shelf', shelfSlotX: -0.08 }, 'Cốc A');
    const shelfB = inst('OL3D-EQP-BKR-0001', 'INST-SHELF-B', [-0.32, 0.138, -0.45], { attachmentSlot: 'shelf', shelfSlotX: 0.08 }, 'Cốc B');
    const found4 = findNearestHandTarget(
      [shelfA, shelfB],
      0.08, -0.45, 0.138,
      new Set(), null, tick(),
    );
    check(found4?.instanceId === 'INST-SHELF-B', 'T-4: tay ở ô kệ MỚI (+0,08) → chọn đúng cốc B (vị trí hiển thị, không phải thô)', found4 ? found4.instanceId : 'null');
    const found4b = findNearestHandTarget([shelfA, shelfB], -0.08, -0.45, 0.138, new Set(), null, tick());
    check(found4b?.instanceId === 'INST-SHELF-A', 'T-4: tay ở ô kệ MỚI (−0,08) → chọn đúng cốc A', found4b ? found4b.instanceId : 'null');

    // Đánh giá 2 ứng viên (biên ưu tiên điểm thô 0,05 m).
    const benchBeaker = inst('OL3D-EQP-BKR-0001', 'INST-BEAKER', [0.1, 0, -0.2], { attachmentSlot: 'bench' }, 'Cốc trên bàn');
    // Tay đang với cốc trên BÀN ở (0,10, −0,20): điểm thô ở đó, điểm dính ở kệ.
    const snappedPt: BenchPoint = { x: 0, z: -0.45, heightM: 0.138 };
    const rawPt: BenchPoint = { x: 0.1, z: -0.2, heightM: 0.08 };
    const foundBench = findNearestHandTarget(
      [SHELF_CUP, benchBeaker], snappedPt.x, snappedPt.z, snappedPt.heightM,
      new Set(), null, tick(), rawPt,
    );
    check(
      foundBench?.instanceId === 'INST-BEAKER',
      '2 ứng viên: tay thô ở cốc bàn (cách 0,04 m) + điểm dính ở cốc kệ → cốc BÀN thắng (biên 0,05 m)',
      foundBench ? foundBench.instanceId : 'null',
    );
    // Tay đang với cốc trên KỆ: điểm thô ở nửa sau bàn, điểm dính ở kệ.
    const rawPt2: BenchPoint = { x: 0, z: -0.25, heightM: 0.15 };
    const foundShelf = findNearestHandTarget(
      [SHELF_CUP, benchBeaker], snappedPt.x, snappedPt.z, snappedPt.heightM,
      new Set(), null, tick(), rawPt2,
    );
    check(
      foundShelf?.instanceId === 'INST-SHELF-0001',
      '2 ứng viên: tay thô ở nửa sau bàn (cốc bàn cách 0,09 m) + điểm dính ở cốc kệ → cốc KỆ thắng (hơn hẳn ≥ 0,05 m)',
      foundShelf ? foundShelf.instanceId : 'null',
    );
    // Tương thích ngược: không có rawPoint → đo cả 2 ứng viên bằng điểm đã cho.
    const foundNoRaw = findNearestHandTarget([SHELF_CUP, benchBeaker], snappedPt.x, snappedPt.z, snappedPt.heightM, new Set(), null, tick());
    check(foundNoRaw?.instanceId === 'INST-SHELF-0001', '2 ứng viên (không rawPoint): điểm dính ở cốc kệ → cốc kệ thắng', foundNoRaw ? foundNoRaw.instanceId : 'null');

    // T-5 (G11a): kẹp tâm vật cầm — cốc sâu 10 cm, tay ở Z −0,45.
    check(
      clampToBench({ positionM: [0, 0, -0.45], bboxM: { width: 0.08, depth: 0.1 } })[1] === -0.385,
      'T-5: clampToBench thường kẹp tâm cốc sâu 10 cm ở −0,385 m (đối chứng)',
    );
    check(
      clampToBench({ positionM: [0, 0, -0.45], bboxM: { width: 0.08, depth: 0.1 }, shelfZ: true })[1] === -0.45,
      'T-5: clampToBench shelfZ kẹp tâm cốc tới được −0,450 m (mặt phẳng kệ)',
    );
    check(
      clampToBench({ positionM: [0, 0, 0.45], bboxM: { width: 0.08, depth: 0.1 }, shelfZ: true })[1] === 0.385,
      'T-5: shelfZ chỉ nới phía SAU (Z âm); phía trước vẫn kẹp 0,385 m',
    );
    check(
      clampToBench({ positionM: [0, 0, -5], bboxM: { width: 0.08, depth: 0.1 } })[1] === -0.385,
      'T-5: clampToBench thường (không shelfZ) không đổi — Vòng 9 không bị động',
    );
    // T-5 đầu-cuối: cầm cốc kệ → move tay ở Z −0,45 → commit tới −0,45 (không nhảy 6,5 cm).
    let st5: HandSessionState = createHandSessionState();
    let r5 = applyHandEvent(st5, { type: 'grab', point: P_SHELF }, makeCtxWithBbox([SHELF_CUP], tick()));
    st5 = r5.state;
    check(st5.grab?.instanceId === 'INST-SHELF-0001', 'T-5: setup cầm được cốc trên kệ');
    const now5 = tick(150);
    r5 = applyHandEvent(st5, { type: 'move', point: { x: 0, z: -0.45, heightM: 0.138 } }, makeCtxWithBbox([SHELF_CUP], now5));
    const commitPos = (r5.effects as Array<{ kind: string; positionM?: [number, number, number] }>).find(
      (e) => e.kind === 'commit-position',
    );
    check(
      commitPos?.positionM?.[2] === -0.45,
      'T-5: cầm cốc kệ, tay ở Z −0,45 → tâm vật commit tới −0,450 m (không kẹp ở −0,385)',
      JSON.stringify(commitPos?.positionM),
    );
    // Đối chứng: tay ngoài vùng kệ (cao 0,35) kéo vật về −0,45 → vẫn kẹp −0,385.
    let st5b: HandSessionState = createHandSessionState();
    let r5b = applyHandEvent(st5b, { type: 'grab', point: { x: 0.5, z: 0.1, heightM: 0.1 } }, makeCtxWithBbox([BENCH_CUP], tick()));
    st5b = r5b.state;
    const now5b = tick(150);
    r5b = applyHandEvent(st5b, { type: 'move', point: { x: 0.5, z: -0.45, heightM: 0.35 } }, makeCtxWithBbox([BENCH_CUP], now5b));
    const commitPosB = (r5b.effects as Array<{ kind: string; positionM?: [number, number, number] }>).find(
      (e) => e.kind === 'commit-position',
    );
    check(
      commitPosB?.positionM?.[2] === -0.385,
      'T-5: tay ngoài vùng kệ (cao 0,35) → tâm vật vẫn kẹp −0,385 m (ngoại lệ chỉ trong vùng kệ)',
      JSON.stringify(commitPosB?.positionM),
    );
    // T-5 (G11b): tick rơi giữa chừng của đáp kệ dùng chung landPos kệ.
    let st5c: HandSessionState = createHandSessionState();
    let r5c = applyHandEvent(st5c, { type: 'grab', point: { x: 0.5, z: 0.1, heightM: 0.1 } }, makeCtxWithBbox([BENCH_CUP], tick()));
    st5c = r5c.state;
    r5c = applyHandEvent(st5c, { type: 'release', point: { x: 0, z: -0.45, heightM: 0.2 }, velocity: { x: 0, y: 0, z: 0 } }, makeCtxWithBbox([BENCH_CUP], tick()));
    st5c = r5c.state;
    check(st5c.drops['INST-BENCH-0001']?.dockY === SHELF_Y_M, 'T-5: buông trong vùng kệ → vòng rơi đáp kệ (dockY = mặt kệ)');
    const fallFx: Array<{ kind: string; positionM?: [number, number, number] }> = [];
    for (let i = 0; i < 100 && Object.keys(st5c.drops).length > 0; i++) {
      const rr = stepHandDrop(st5c, makeCtxWithBbox([BENCH_CUP], tick()));
      st5c = rr.state;
      for (const fx of rr.effects as typeof fallFx) fallFx.push(fx);
    }
    const midPositions = fallFx.filter((f) => f.kind === 'commit-position' && f.positionM);
    check(
      midPositions.length > 0 && midPositions.every((f) => f.positionM![2] === -0.45),
      'T-5: mọi tick rơi của đáp kệ đều ở Z = −0,450 m (không còn nhảy ở tick landed)',
      `ticks=${midPositions.length}, zs=${[...new Set(midPositions.map((f) => f.positionM![2]))].join(',')}`,
    );
    check(
      midPositions.every((f) => f.positionM![1] >= 0.138),
      'T-5: vật rơi đáp kệ không xuyên qua mặt kệ (y ≥ 0,138 mọi tick)',
    );
    const lastFall = midPositions[midPositions.length - 1];
    check(
      lastFall?.positionM?.[1] === 0.138,
      'T-5: vị trí đáp cuối y = 0,138 m (mặt kệ, không lơ lửng)',
      JSON.stringify(lastFall?.positionM),
    );
  }

  // ── §6: HUD + panel + App (kiểm tra tĩnh) ────────────────────────────────
  console.log('--- §6: HUD + panel + App (kiểm tra tĩnh) ---');
  {
    const handMath = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf-8');
    const handSession = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf-8');
    const panel = fs.readFileSync('src/components/hand-tracking/HandCameraPanel.tsx', 'utf-8');
    const perfStats = fs.readFileSync('src/three-runtime/perfStats.ts', 'utf-8');
    const perfHud = fs.readFileSync('src/components/panels/PerfHud.tsx', 'utf-8');
    const vi = fs.readFileSync('src/i18n/vi.ts', 'utf-8');
    const en = fs.readFileSync('src/i18n/en.ts', 'utf-8');
    const app = fs.readFileSync('src/App.tsx', 'utf-8');
    const benchMath = fs.readFileSync('src/three-runtime/benchMath.ts', 'utf-8');
    // 3 số HUD mới + lý do đóng băng Z.
    check(perfStats.includes('shelfDepthRatio'), 'perfStats: có trường shelfDepthRatio (s/sRef lúc tay ở kệ)');
    check(perfStats.includes('zoomSpan'), 'perfStats: có trường zoomSpan (span 2 tay lúc zoom)');
    check(perfStats.includes('rotateDepthDiff'), 'perfStats: có trường rotateDepthDiff (hiệu vi phân độ sâu P)');
    check(perfStats.includes('depthFreezeReason'), 'perfStats: có trường depthFreezeReason (lý do đóng băng Z)');
    check(perfStats.includes('shelfDepthRatio: null') && perfStats.includes('depthFreezeReason: null'), 'perfStats: resetHandPerfStats xóa cả 4 trường mới về null');
    check(perfHud.includes('perf.handExtra'), 'PerfHud: render key perf.handExtra (hiện khi có ít nhất 1 số)');
    check(vi.includes('handExtra') && en.includes('handExtra'), 'i18n: key perf.handExtra có cả vi + en');
    check(vi.includes('Kệ') && vi.includes('Zoom') && vi.includes('Xoay'), 'i18n: perf.handExtra (vi) nhắc đủ 3 số kệ/zoom/xoay');
    // Panel ghi 3 số + lý do đóng băng.
    check(panel.includes('shelfDepthRatio'), 'Panel: ghi shelfDepthRatio khi snap kệ (trong trackHand)');
    check(panel.includes('zoomSpan'), 'Panel: ghi zoomSpan khi có 2 tay (khối zoom)');
    check(panel.includes('rotateDepthDiff'), 'Panel: ghi rotateDepthDiff (P = d_phải − d_trái) khi có 2 tay');
    check(panel.includes('depthFreezeReason'), 'Panel: ghi depthFreezeReason từ tracker (lý do đóng băng Z)');
    check(panel.includes('depthLogRatio'), 'Panel: trackHand trả depthLogRatio (ln(s/sRef) từng tay) để tính P');
    // Panel dùng isGrabPinch cho màu cam + shelfXs + stepHandPoint.
    check(panel.includes('isGrabPinch(lmA') || panel.includes('isGrabPinch(lmA,'), 'Panel: pinching dùng isGrabPinch (đồng bộ màu cam khi chụm)');
    check(panel.includes('isGrabPinch(lmB'), 'Panel: pinching2 dùng isGrabPinch cho tay B');
    check(panel.includes('shelfXs'), 'Panel: có prop shelfXs (danh sách cột kệ từ App)');
    check(panel.includes('stepHandPoint'), 'Panel: dùng stepHandPoint (miễn trừ lọc/kẹp cho bước dính kệ)');
    check(panel.includes('isDepthFreezeOverridable') || panel.includes('freezeOverridable'), 'Panel: tính freezeOverridable từ lý do đóng băng (chỉ vượt (b)/(c))');
    // Phản hồi ra-khỏi-khung chạy cả khi đang cầm vật.
    check(
      panel.includes('lostShown') && panel.includes('handSeenBefore'),
      'Panel: phản hồi ra-khỏi-khung dùng handSeenBefore + lostShown (không chặn khi đang cầm)',
    );
    check(
      !panel.includes("!st.lostShown && idle") && !panel.includes('!st.lostShown && st.intent'),
      'Panel: khối mất tay > 500 ms KHÔNG còn guard idle/intent chặn khi đang cầm vật',
    );
    // App truyền shelfXs sau dòng :2784 (net 0 trước :2784 — địa chỉ chuẩn không dời).
    const appLines = app.split('\n');
    const shelfXsLine = appLines.findIndex((l) => l.includes('shelfXs='));
    check(shelfXsLine + 1 > 2784, 'App: prop shelfXs truyền SAU dòng :2784 (không dời địa chỉ chuẩn)', `dòng ${shelfXsLine + 1}`);
    const commitSlotLine = appLines.findIndex((l) => l.includes("case 'commit-slot':"));
    check(commitSlotLine + 1 === 2848, "App: case 'commit-slot' vẫn ở dòng 2848 (net 0)", `dòng ${commitSlotLine + 1}`);
    check(app.includes('attachmentSlot') && app.includes("'shelf'"), 'App: tính shelfXs từ scene.instances đã reconcile (filter slot shelf)');
    // benchMath: clampToBench có tùy chọn shelfZ.
    check(benchMath.includes('shelfZ'), 'benchMath: clampToBench có tùy chọn shelfZ (nới giới hạn sau tới mặt phẳng kệ)');
    // handSession: findNearest nhận rawPoint + đo vị trí hiển thị kệ.
    check(handSession.includes('rawPoint'), 'handSession: findNearest nhận rawPoint (đánh giá 2 ứng viên)');
    check(handSession.includes('SHELF_WIN_MARGIN_M') || handSession.includes('0.05'), 'handSession: có biên ưu tiên điểm thô (vật kệ chỉ thắng khi gần hơn hẳn)');
    check(handSession.includes('slotX') || handSession.includes('displayX'), 'handSession: findNearest đo vật kệ theo vị trí hiển thị (slotX)');
    check(handSession.includes('shelfZ: isShelfZone(event.point)'), 'handSession: nhánh move truyền shelfZ khi điểm tay trong vùng kệ');
    check(handSession.includes('SHELF_Z_M') && handSession.includes('shelfLanding'), 'handSession: tick rơi giữa chừng của đáp kệ dùng landPos kệ (SHELF_Z_M)');
    // handMath: isGrabPinch + hằng + stepHandPoint + tracker trả reason.
    check(handMath.includes('export function isGrabPinch'), 'handMath: export isGrabPinch');
    check(handMath.includes('SHELF_SNAP_WEAK_Z_M'), 'handMath: có hằng SHELF_SNAP_WEAK_Z_M (−0,10 từ 11/12/2026)');
    check(handMath.includes('SHELF_COLUMN_TOL_M'), 'handMath: có hằng SHELF_COLUMN_TOL_M (0,20)');
    check(handMath.includes('SHELF_ZONE_X_MAX_M'), 'handMath: có hằng SHELF_ZONE_X_MAX_M (0,69)');
    check(handMath.includes('export function stepHandPoint'), 'handMath: export stepHandPoint');
    check(handMath.includes('reason'), 'handMath: DepthTrustTracker trả reason (tách lý do đóng băng)');
    check(handMath.includes('isDepthFreezeOverridable'), 'handMath: export isDepthFreezeOverridable');
    check(handMath.includes('HAND_TAP_MIN_MS'), 'handMath: có hằng HAND_TAP_MIN_MS (sàn tap 100 ms)');
    check(handMath.includes('grabPinch'), 'handMath: HandIntentInput có trường grabPinch (tùy chọn, tương thích ngược)');
  }

  // ── §7: Hồi quy sub-run ──────────────────────────────────────────────────
  console.log('--- §7: Hồi quy sub-run ---');
  runScript('npx tsx scripts/verify-vong46-tay-t1.ts', 96);
  runScript('npx tsx scripts/verify-vong45-rotate-toast.ts', 81);
  runScript('npx tsx scripts/verify-vong44-phm.ts', 66);
  runScript('npx tsx scripts/verify-vong43-solver.ts', 86);
  runScript('npx tsx scripts/verify-vong26-hand-depth.ts', 126);
  runScript('npx tsx scripts/verify-i18n.ts', 260);

  // ── §8: Doc V47 + GOAL/roadmap + ma trận ────────────────────────────────
  console.log('--- §8: Doc V47 + GOAL/roadmap + ma trận ---');
  {
    const docFiles = fs.readdirSync('docs/implementation').filter((f) => f.startsWith('INTL_VONG47'));
    check(docFiles.length === 1, 'Có đúng 1 doc INTL_VONG47_*.md', docFiles.join(', '));
    const doc = docFiles.length === 1 ? fs.readFileSync(`docs/implementation/${docFiles[0]}`, 'utf-8') : '';
    check(doc.includes('Vòng 47'), 'Doc V47 ghi đúng nhãn vòng');
    check(!doc.includes('(V40)'), 'Doc V47 không chứa chuỗi cấm "(V40)"');
    check(doc.includes('T-3'), 'Doc V47 nhắc điều kiện đóng vòng T-3');
    check(doc.includes('M3'), 'Doc V47 nhắc nghiệm thu M3');
    // Chunk tính từ dist/ thực tế (định dạng 1.006.865).
    const distFiles = fs.readdirSync('dist/assets').filter((f) => f.startsWith('index-') && f.endsWith('.js'));
    check(distFiles.length === 1, 'dist/assets có đúng 1 chunk index-*.js', distFiles.join(', '));
    const chunkBytes = distFiles.length === 1 ? fs.statSync(`dist/assets/${distFiles[0]}`).size : 0;
    const chunkStr = chunkBytes.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    check(chunkBytes > 0 && chunkBytes < 1048576, `Chunk chính ${chunkStr} B < 1.048.576 B`, `${chunkBytes} B`);
    const goal = fs.readFileSync(
      '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
      'utf-8',
    );
    check(
      goal.includes('Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47'),
      'GOAL.md có tiêu đề trạng thái tới V47',
    );
    check(goal.includes('88/88'), 'GOAL.md battery 88/88');
    check(goal.includes(`${chunkStr} B`), `GOAL.md chunk ${chunkStr} B (khớp dist/ thực tế)`);
    const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
    check(roadmap.includes('88/88'), 'Roadmap battery 88/88');
    check(roadmap.includes(`${chunkStr} B`), `Roadmap chunk ${chunkStr} B (khớp dist/ thực tế)`);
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
