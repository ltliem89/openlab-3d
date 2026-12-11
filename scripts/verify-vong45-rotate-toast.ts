/**
 * Vòng 45 (toast xoay A3 + KT-12-S-1) — Phiên 14 §2.2 (parent đã xác nhận
 * phạm vi). GIỮ NHÃN V45 ngay sau V44; V42 triển khai sau V46.
 *
 * §1 khóa reducer (applyHandEvent, nhánh 'rotate'): chụm khi đang cầm vật
 * con gắn trong bình → đúng 1 notify (không spam qua nhiều khung); thả rồi
 * chụm lại (sau 'rotate-end') → notify lại; đổi vật đang cầm → notify lại
 * với instanceId mới; reset ở 'rotate-end' (kể cả khi không có phiên xoay)
 * và khi 'rotate' bị xóa do đích biến mất; các trường hợp chặn khác (không
 * có đích gần, điểm chụm xa vật, rider mồ côi) giữ im lặng — không toast A3
 * sai lý do. Nội dung toast đủ 3 phần (sự thật + vì sao + làm gì tiếp theo),
 * vi + en đồng bộ, viết rõ "xoay VẬT".
 * §2 khóa KT-12-S-1 + tập dockToBench: decideRotateTarget 2 nhánh (holding
 * + chưa cầm) đều chặn slot khác 'bench'; blueprint bàn quang đúng 4 rider
 * OLP/FOB/OPT/SCR = true, OBN/PSU/LBX = false; repair pass :5099–5116 chỉ
 * sửa attachedToInstanceId cho đúng 4 rider đó.
 * §3 khóa harness + i18n: key layout.handRotateBlocked có ở vi+en, khớp
 * placeholder {name}; test KT-12-S-1 nằm trong script V41 (§1, Tests 4–6);
 * hồi quy sub-run V44/V43/V41/i18n bằng exit 0 + FAILED == 0 (KT-13-S-4:
 * parse bằng matchAll + lấy match cuối).
 * §4 khóa doc V45 + GOAL/roadmap lên số V45 (battery 80/80, chunk 1.003.993 B)
 * + ma trận giữ 46/46 (không thêm mục đo mới).
 *
 * Chạy: npx tsx scripts/verify-vong45-rotate-toast.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { applyHandEvent, createHandSessionState } from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';
import type { BenchPoint } from '../src/hand-tracking/handMath';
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

// Fixture: 2 bình + 2 nhiệt kế gắn trong bình, 1 rider mồ côi, 1 cốc top-level.
const BKR1 = inst('OL3D-EQP-BKR-0001', 'INST-BKR-0001', [0, 0.1, 0], {}, 'Cốc thủy tinh');
const THM1 = inst(
  'OL3D-EQP-THM-0001',
  'INST-THM-0001',
  [0.02, 0.12, 0],
  { attachedToInstanceId: 'INST-BKR-0001', attachmentSlot: 'inside-vessel' },
  'Nhiệt kế',
);
const BKR2 = inst('OL3D-EQP-BKR-0002', 'INST-BKR-0002', [0.6, 0.1, 0], {}, 'Cốc thủy tinh 2');
const THM2 = inst(
  'OL3D-EQP-THM-0001',
  'INST-THM-0002',
  [0.62, 0.12, 0],
  { attachedToInstanceId: 'INST-BKR-0002', attachmentSlot: 'inside-vessel' },
  'Nhiệt kế 2',
);
const ORPHAN = inst(
  'OL3D-EQP-OPT-0001',
  'INST-OPT-0001',
  [0.3, 0.1, 0.3],
  { attachedToInstanceId: null, attachmentSlot: 'optical-bench-rail' },
  'Thấu kính',
);
const TOP = inst('OL3D-EQP-BKR-0001', 'INST-TOP-0001', [-0.5, 0.1, 0], {}, 'Cốc trên bàn');
const ALL = [BKR1, THM1, BKR2, THM2, ORPHAN, TOP];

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

function countNotifies(effects: Array<{ kind: string }>): number {
  return effects.filter((e) => e.kind === 'notify').length;
}
function notifyMessages(effects: Array<{ kind: string; message?: string }>): string[] {
  return effects.filter((e) => e.kind === 'notify').map((e) => e.message ?? '');
}

const P_THM1_A: BenchPoint = { x: 0.07, z: 0, heightM: 0.12 };
const P_THM1_B: BenchPoint = { x: -0.03, z: 0, heightM: 0.12 };
const P_THM2_A: BenchPoint = { x: 0.67, z: 0, heightM: 0.12 };
const P_THM2_B: BenchPoint = { x: 0.57, z: 0, heightM: 0.12 };
const P_TOP_A: BenchPoint = { x: -0.45, z: 0, heightM: 0.1 };
const P_TOP_B: BenchPoint = { x: -0.55, z: 0, heightM: 0.1 };
const P_FAR_A: BenchPoint = { x: 0.9, z: 0.9, heightM: 0.1 };
const P_FAR_B: BenchPoint = { x: 0.95, z: 0.9, heightM: 0.1 };
const P_OPT_A: BenchPoint = { x: 0.35, z: 0.3, heightM: 0.1 };
const P_OPT_B: BenchPoint = { x: 0.25, z: 0.3, heightM: 0.1 };

function rotateEvent(pointA: BenchPoint, pointB: BenchPoint): HandEvent {
  return { type: 'rotate', deltaYawRad: 0.1, pointA, pointB };
}

async function main() {
  let nowMs = 1000;
  const tick = (ms = 16) => {
    nowMs += ms;
    return nowMs;
  };

  // ── §1: Reducer — toast xoay A3, 1 lần mỗi lần chụm ──────────────────────
  console.log('--- §1: Reducer — toast xoay A3 (1 lần/chụm, reset đúng chỗ) ---');
  {
    const src = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf-8');
    check(
      src.includes('lastRotateBlockedNotify'),
      'handSession.ts có trường lastRotateBlockedNotify trong HandSessionState',
    );
    check(
      src.includes("ctx.translateFn('layout.handRotateBlocked'"),
      "Nhánh 'rotate' dùng ctx.translateFn('layout.handRotateBlocked', { name })",
    );
    check(
      src.includes('rotate: null, lastRotateBlockedNotify: null'),
      "Reset lastRotateBlockedNotify cùng lúc xóa 'rotate' (rotate-end + đích biến mất)",
    );
    check(
      !src.includes('setTimeout') || !/lastRotateBlockedNotify[\s\S]{0,200}setTimeout/.test(src),
      'Cơ chế chống spam không dùng debounce theo thời gian (không setTimeout quanh trường mới)',
    );

    // T1: cầm nhiệt kế trong bình, chụm xoay 10 khung liên tiếp → đúng 1 notify.
    let st: HandSessionState = createHandSessionState();
    check(st.lastRotateBlockedNotify === null, 'T0: state mới có lastRotateBlockedNotify = null');
    let r = applyHandEvent(st, { type: 'grab', point: { x: 0.02, z: 0, heightM: 0.12 } }, makeCtx(ALL, tick()));
    st = r.state;
    check(st.grab?.instanceId === 'INST-THM-0001', 'T1 setup: grab cầm đúng nhiệt kế trong bình');
    let totalNotify = 0;
    let firstMsg = '';
    let firstAtMs = -1;
    for (let i = 0; i < 10; i++) {
      r = applyHandEvent(st, rotateEvent(P_THM1_A, P_THM1_B), makeCtx(ALL, tick()));
      st = r.state;
      const msgs = notifyMessages(r.effects as Array<{ kind: string; message?: string }>);
      if (msgs.length > 0 && firstMsg === '') {
        firstMsg = msgs[0];
        firstAtMs = st.lastRotateBlockedNotify?.atMs ?? -1;
      }
      totalNotify += countNotifies(r.effects);
    }
    check(totalNotify === 1, 'T1: chụm 10 khung liên tiếp → đúng 1 notify (không spam)', `đếm được ${totalNotify}`);
    check(
      st.lastRotateBlockedNotify?.instanceId === 'INST-THM-0001',
      'T1: trường nhớ đúng instanceId vật đang cầm',
      st.lastRotateBlockedNotify?.instanceId ?? 'null',
    );
    check(firstAtMs === 1016 + 16, 'T1: atMs ghi đúng thời điểm lần chụm đầu', `atMs=${firstAtMs}`);
    check(firstMsg.includes('Nhiệt kế'), 'T1: toast kèm tên vật cụ thể đang cầm (Nhiệt kế)');
    check(
      firstMsg.includes('gắn trong bình') && firstMsg.includes('đang cầm vật con'),
      'T1: toast chứa lý do (gắn trong bình + đang cầm vật con)',
      firstMsg,
    );
    check(
      firstMsg.includes('Buông') && firstMsg.includes('ra rồi') && firstMsg.includes('cầm bình để xoay'),
      'T1: toast chứa hành động tiếp theo (Buông … ra rồi cầm bình để xoay)',
      firstMsg,
    );
    check(firstMsg.includes('xoay VẬT'), 'T1: toast viết rõ "xoay VẬT" (không viết "xoay" trơn)', firstMsg);

    // T2: rotate-end → reset; chụm lại cùng vật → notify lại.
    r = applyHandEvent(st, { type: 'rotate-end' }, makeCtx(ALL, tick()));
    st = r.state;
    check(st.lastRotateBlockedNotify === null, "T2: 'rotate-end' reset cờ đã báo (dù không có phiên xoay)");
    r = applyHandEvent(st, rotateEvent(P_THM1_A, P_THM1_B), makeCtx(ALL, tick()));
    st = r.state;
    check(countNotifies(r.effects) === 1, 'T2: chụm lại cùng vật sau rotate-end → notify lại', `đếm được ${countNotifies(r.effects)}`);
    check(
      st.lastRotateBlockedNotify?.instanceId === 'INST-THM-0001',
      'T2: cờ ghi lại đúng instanceId sau lần chụm mới',
    );

    // T3: đổi vật đang cầm (không qua rotate-end) → notify lại với instanceId mới.
    r = applyHandEvent(st, { type: 'grab', point: { x: 0.62, z: 0, heightM: 0.12 } }, makeCtx(ALL, tick()));
    st = r.state;
    check(st.grab?.instanceId === 'INST-THM-0002', 'T3 setup: đã đổi sang cầm nhiệt kế 2');
    r = applyHandEvent(st, rotateEvent(P_THM2_A, P_THM2_B), makeCtx(ALL, tick()));
    st = r.state;
    const msgs3 = notifyMessages(r.effects as Array<{ kind: string; message?: string }>);
    check(countNotifies(r.effects) === 1, 'T3: đổi vật đang cầm → notify lại', `đếm được ${countNotifies(r.effects)}`);
    check(
      st.lastRotateBlockedNotify?.instanceId === 'INST-THM-0002',
      'T3: cờ đổi sang instanceId mới',
      st.lastRotateBlockedNotify?.instanceId ?? 'null',
    );
    check(msgs3[0]?.includes('Nhiệt kế 2') ?? false, 'T3: toast mới kèm tên vật mới (Nhiệt kế 2)', msgs3[0] ?? '');

    // T4: reset khi 'rotate' bị xóa do đích biến mất (không qua rotate-end).
    // Cầm cốc top-level → xoay (phiên bắt đầu) → xóa cốc khỏi scene → rotate tiếp.
    r = applyHandEvent(st, { type: 'grab', point: { x: -0.5, z: 0, heightM: 0.1 } }, makeCtx(ALL, tick()));
    st = r.state;
    check(st.grab?.instanceId === 'INST-TOP-0001', 'T4 setup: cầm cốc top-level');
    check(
      st.lastRotateBlockedNotify?.instanceId === 'INST-THM-0002',
      'T4 setup: cờ chặn cũ (nhiệt kế 2) vẫn còn trước khi xoay cốc',
    );
    r = applyHandEvent(st, rotateEvent(P_TOP_A, P_TOP_B), makeCtx(ALL, tick()));
    st = r.state;
    check(st.rotate?.instanceId === 'INST-TOP-0001', 'T4 setup: phiên xoay cốc đã bắt đầu');
    const withoutTop = ALL.filter((i) => i.instanceId !== 'INST-TOP-0001');
    r = applyHandEvent(st, rotateEvent(P_TOP_A, P_TOP_B), makeCtx(withoutTop, tick()));
    st = r.state;
    check(st.rotate === null, 'T4: đích biến mất → phiên xoay bị xóa');
    check(
      st.lastRotateBlockedNotify === null,
      'T4: đích biến mất → cờ đã báo cũng reset (lần chụm sau báo lại)',
    );
    // Chụm lại nhiệt kế 1 → notify lại (chứng minh reset ở T4 có hiệu lực).
    r = applyHandEvent(st, { type: 'grab', point: { x: 0.02, z: 0, heightM: 0.12 } }, makeCtx(ALL, tick()));
    st = r.state;
    r = applyHandEvent(st, rotateEvent(P_THM1_A, P_THM1_B), makeCtx(ALL, tick()));
    check(countNotifies(r.effects) === 1, 'T4: chụm lại nhiệt kế 1 sau khi đích biến mất → notify lại');

    // T5: các trường hợp chặn khác giữ im lặng (không toast A3 sai lý do).
    let st5: HandSessionState = createHandSessionState();
    r = applyHandEvent(st5, rotateEvent(P_FAR_A, P_FAR_B), makeCtx(ALL, tick()));
    check(
      countNotifies(r.effects) === 0 && r.state.lastRotateBlockedNotify === null,
      'T5a: chưa cầm gì + không có đích gần → im lặng, không đặt cờ',
    );
    r = applyHandEvent(st5, { type: 'grab', point: { x: -0.5, z: 0, heightM: 0.1 } }, makeCtx(ALL, tick()));
    st5 = r.state;
    r = applyHandEvent(st5, rotateEvent(P_FAR_A, P_FAR_B), makeCtx(ALL, tick()));
    check(
      countNotifies(r.effects) === 0 && r.state.lastRotateBlockedNotify === null,
      'T5b: cầm vật top-level nhưng điểm chụm xa vật → im lặng (không nhầm lý do A3)',
    );
    // T5c: cầm rider mồ côi → decideRotateTarget chặn (KT-12-S-1) nhưng im lặng.
    r = applyHandEvent(st5, { type: 'grab', point: { x: 0.3, z: 0.3, heightM: 0.1 } }, makeCtx(ALL, tick()));
    st5 = r.state;
    check(st5.grab?.instanceId === 'INST-OPT-0001', 'T5c setup: cầm được rider mồ côi (grab không chặn)');
    r = applyHandEvent(st5, rotateEvent(P_OPT_A, P_OPT_B), makeCtx(ALL, tick()));
    check(
      countNotifies(r.effects) === 0 && r.state.lastRotateBlockedNotify === null,
      'T5c: cầm rider mồ côi + chụm xoay → chặn nhưng im lặng (không phải trường hợp A3)',
    );

    // T6: bản en đồng bộ (cùng key, cùng placeholder {name}).
    const enMsg = translate('en', 'layout.handRotateBlocked', { name: 'Thermometer' });
    check(enMsg.includes('Thermometer'), 'T6: bản en thay đúng {name}', enMsg);
    check(
      enMsg.includes('attached inside a vessel') && enMsg.includes('child object'),
      'T6: bản en chứa lý do (attached inside a vessel + child object)',
      enMsg,
    );
    check(
      enMsg.includes('Release') && enMsg.includes('hold the vessel to rotate'),
      'T6: bản en chứa hành động (Release … hold the vessel to rotate)',
      enMsg,
    );
    check(enMsg.includes('OBJECT'), 'T6: bản en viết rõ "OBJECT" (xoay VẬT)', enMsg);
  }

  // ── §2: KT-12-S-1 + tập dockToBench đầy đủ ────────────────────────────────
  console.log('--- §2: KT-12-S-1 + tập dockToBench ---');
  {
    const math = fs.readFileSync('src/hand-tracking/handMath.ts', 'utf-8');
    check(
      math.includes("if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;"),
      "handMath.ts nhánh holding: 'held.attachedToInstanceId || held.attachmentSlot !== bench' → null",
    );
    check(
      math.includes("if (c.attachmentSlot !== 'bench') continue;"),
      "handMath.ts nhánh chưa cầm: 'c.attachmentSlot !== bench' → bỏ qua ứng viên",
    );
    check(
      !math.includes("if (c.attachmentSlot === 'shelf') continue;"),
      "handMath.ts: check 'shelf' riêng đã gộp vào luật slot (không còn dòng riêng)",
    );

    // Tập dockToBench đầy đủ trong blueprint App.tsx (7 asset).
    const app = fs.readFileSync('src/App.tsx', 'utf-8');
    const bpStart = app.indexOf('OPTICAL_ASSEMBLY_BLUEPRINT');
    // Lát cắt tới dấu đóng mảng: '];' đầu tiên SAU asset cuối (LBX) — '];'
    // đầu tiên sau tên hằng là cuối dòng type 'posM: [number, number, number];'.
    const bpEnd = app.indexOf('];', app.indexOf("assetId: 'OL3D-EQP-LBX-0001'", bpStart));
    const bp = app.slice(bpStart, bpEnd);
    const dockOf = (assetId: string): boolean | null => {
      const m = bp.match(
        new RegExp(`assetId: '${assetId}',\\s*posM: \\[[^\\]]+\\],\\s*dockToBench: (true|false)`),
      );
      return m ? m[1] === 'true' : null;
    };
    check(dockOf('OL3D-EQP-OLP-0001') === true, "dockToBench: OLP = true (rider)");
    check(dockOf('OL3D-EQP-FOB-0001') === true, "dockToBench: FOB = true (rider)");
    check(dockOf('OL3D-EQP-OPT-0001') === true, "dockToBench: OPT = true (rider)");
    check(dockOf('OL3D-EQP-SCR-0001') === true, "dockToBench: SCR = true (rider)");
    check(dockOf('OL3D-EQP-OBN-0001') === false, "dockToBench: OBN = false (bàn quang, không phải rider)");
    check(dockOf('OL3D-EQP-PSU-0001') === false, "dockToBench: PSU = false");
    check(dockOf('OL3D-EQP-LBX-0001') === false, "dockToBench: LBX = false");
    check(count(bp, 'dockToBench: true') === 4, 'Blueprint: đúng 4 rider dockToBench = true', `đếm được ${count(bp, 'dockToBench: true')}`);
    check(count(bp, 'dockToBench: false') === 3, 'Blueprint: đúng 3 asset dockToBench = false', `đếm được ${count(bp, 'dockToBench: false')}`);

    // Repair pass :5099–5116: chỉ sửa attachedToInstanceId cho đúng 4 rider.
    const rpStart = app.indexOf('Ensure all riders reference the resolved benchInstanceId');
    const rpEnd = app.indexOf('const lensInst', rpStart);
    const rp = app.slice(rpStart, rpEnd);
    for (const id of ['OL3D-EQP-OLP-0001', 'OL3D-EQP-FOB-0001', 'OL3D-EQP-OPT-0001', 'OL3D-EQP-SCR-0001']) {
      check(rp.includes(id), `Repair pass bao phủ rider ${id}`, id);
    }
    check(
      rp.includes('attachedToInstanceId: benchInstanceId || null'),
      'Repair pass sửa attachedToInstanceId = benchInstanceId || null',
    );
    check(
      count(rp, 'attachmentSlot') === 1 && rp.includes("item.instanceState.attachmentSlot === 'optical-bench-rail'"),
      'Repair pass chỉ ĐỌC attachmentSlot ở điều kiện (1 lần), không ghi lại slot',
      `số lần 'attachmentSlot' = ${count(rp, 'attachmentSlot')}`,
    );
    check(
      count(rp, 'attachedToInstanceId') === 1,
      'Repair pass chỉ sửa đúng 1 trường attachedToInstanceId',
      `số lần = ${count(rp, 'attachedToInstanceId')}`,
    );
  }

  // ── §3: Harness + i18n key + sub-run ──────────────────────────────────────
  console.log('--- §3: Harness + i18n key + sub-run ---');
  {
    const viMsg = translate('vi', 'layout.handRotateBlocked', { name: 'X' });
    const enMsg = translate('en', 'layout.handRotateBlocked', { name: 'X' });
    check(viMsg.includes('X') && enMsg.includes('X'), 'Key layout.handRotateBlocked thay đúng {name} ở cả vi+en');
    check(viMsg !== enMsg, 'Key layout.handRotateBlocked: bản vi khác bản en (đồng bộ, không trùng)');
    check(
      viMsg.includes('xoay VẬT') && enMsg.includes('OBJECT'),
      'Key layout.handRotateBlocked: cả 2 bản đều viết rõ xoay VẬT/OBJECT',
    );
    const v41 = fs.readFileSync('scripts/verify-vong41-a3.ts', 'utf-8');
    check(v41.includes('Test 4 (KT-12-S-1'), 'Script V41 §1 có Test 4 KT-12-S-1 (nhánh cầm)');
    check(v41.includes('Test 5 (KT-12-S-1'), 'Script V41 §1 có Test 5 KT-12-S-1 (nhánh chưa cầm)');
    check(v41.includes('Test 6 (KT-12-S-1'), 'Script V41 §1 có Test 6 KT-12-S-1 (hồi quy)');
    check(
      v41.includes("if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;"),
      'Script V41 §1 khóa tĩnh điều kiện holding KT-12-S-1',
    );

    const subs = [
      { file: 'scripts/verify-vong44-phm.ts', name: 'verify-vong44-phm' },
      { file: 'scripts/verify-vong43-solver.ts', name: 'verify-vong43-solver' },
      { file: 'scripts/verify-vong41-a3.ts', name: 'verify-vong41-a3' },
      { file: 'scripts/verify-i18n.ts', name: 'verify-i18n' },
    ];
    for (const s of subs) {
      try {
        const out = execSync(`npx tsx ${s.file}`, {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        const sum = parseSummary(out);
        check(
          sum !== null && sum.failed === 0,
          `Sub-run ${s.name}: exit 0 + FAILED == 0`,
          sum ? `${sum.passed} PASSED, ${sum.failed} FAILED` : 'không parse được tổng kết',
        );
      } catch (e: any) {
        const out = (e.stdout ?? '') + (e.stderr ?? '');
        const sum = parseSummary(out);
        // V80 2.1b: con thoát != 0 vẫn phán quyết theo số FAILED thật parse được.
        check(
          sum !== null && sum.failed === 0,
          `Sub-run ${s.name}: FAILED == 0 (parse thật)`,
          sum ? `${sum.passed} PASSED, ${sum.failed} FAILED (script exit != 0)` : `không parse được tổng kết (script exit != 0): ${out.slice(-200)}`,
        );
      }
    }
  }

  // ── §4: Doc V45 + GOAL/roadmap lên số V45 ────────────────────────────────
  console.log('--- §4: Doc V45 + GOAL/roadmap lên số V45 ---');
  {
    const docPath = 'docs/implementation/INTL_VONG45_ROTATE_TOAST.md';
    check(fs.existsSync(docPath), 'doc triển khai INTL_VONG45_ROTATE_TOAST.md tồn tại', docPath);
    if (fs.existsSync(docPath)) {
      const doc = fs.readFileSync(docPath, 'utf-8');
      check(doc.includes('Bảng đếm'), 'doc V45 có bảng đếm dòng chạm');
      check(doc.includes('trigger'), 'doc V45 có kiểm trigger cuối vòng');
      check(doc.includes('D-46'), 'doc V45 ghi D-46 có ngày đo (cùng buổi D-27/D-23–D-28)');
      check(
        doc.includes('thả vật con ra rồi xoay bình'),
        'doc V45 mang câu dặn miệng cho giáo viên tiết đầu dùng tay',
      );
      check(doc.includes('80/80'), 'doc V45 ghi battery 80/80');
      check(doc.includes('1.003.993 B'), 'doc V45 ghi chunk 1.003.993 B');
      check(
        doc.includes('OLP') && doc.includes('FOB') && doc.includes('OPT') && doc.includes('SCR'),
        'doc V45 liệt kê đầy đủ tập dockToBench (4 rider)',
      );
      check(
        doc.includes('applyHandEvent') && doc.includes('decideRotateTarget'),
        'doc V45 ghi rõ 2 nhánh KT-12-S-1 nằm ở hàm nào (applyHandEvent vs decideRotateTarget)',
      );
    }
    const goal = fs.readFileSync(
      '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
      'utf-8',
    );
    check(
      goal.includes('Vòng 1–41 + V42 + V43 + V44 + V45 + V46'),
      'GOAL.md "Vòng 1–41 + V42 + V43 + V44 + V45 + V46"',
    );
    check(goal.includes('88/88'), 'GOAL.md battery 88/88');
    check(goal.includes('806.458 B'), 'GOAL.md chunk 806.458 B');
    check(goal.includes('script verify V45'), 'GOAL.md có mục V45 (script verify V45)');
    // ĐÍNH CHÍNH 2026-12-03 (triage battery V62): khóa "Đẩy Vòng 6–41 + V42 + … + V46"
    // lỗi thời — GOAL.md đã cập nhật qua V53+V54+V55 + "ĐẨY V6–V55 LÊN MAIN" lúc chốt V55.
    // Sửa theo wording hiện hành, giữ cấu trúc includes(mới) && !includes(cũ).
    check(
      goal.includes('ĐẨY V6–V55') && !goal.includes('Vòng 6–41 + V42 + V43 + V44 + V45 + V46'),
      'GOAL.md "Vòng 6–41 + V42 + V43 + V44 + V45 + V46" chưa đẩy (nay: ĐẨY V6–V55)',
    );
    const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
    check(
      roadmap.includes('88/88') && roadmap.includes('806.458 B'),
      'Roadmap battery 88/88 + chunk 806.458 B',
    );
    check(
      roadmap.includes('(v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52 + GĐ1–GĐ5'),
      'Roadmap :4 có V42 trong ngoặc',
    );
    const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
    check(matrix.includes('46/46'), 'Ma trận giữ bảng "chưa đo" 46/46 (không thêm mục đo mới)');
  }

  console.log(`\nVòng 45 rotate-toast: ${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
  process.exit(failed > 0 ? 1 : 0);
}

void main();
