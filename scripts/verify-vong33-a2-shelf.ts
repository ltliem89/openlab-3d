/**
 * Vòng 33 (A2 + N-5a) — Tay không cầm được vật trên kệ / vật ẩn + đường thả
 * tay đổi slot kệ→bàn khi buông xuống bàn.
 * [Ảnh chụp lúc V33 — nhãn gắn ở V37] Các địa chỉ file:dòng trong header này
 * là ảnh chụp lúc V33 (reconcile kệ nay 1732–1762, `case 'commit-slot':`
 * :2709, `findNearestHandTarget` :294–337, `applySlotPatch` :213); nội dung
 * lịch sử bên dưới không sửa ngược — địa chỉ chuẩn hiện hành xem doc V37
 * (INTL_VONG37_DOC.md §1).
 * Quyết định Hội đồng AI Phiên 03 §3; biên bản Phiên 02 §4 đã trỏ sai địa
 * chỉ (nearest() ở App.tsx:2539–2572) — địa chỉ đúng sau refactor V32 là
 * `findNearestHandTarget` ở `src/hand-tracking/handSession.ts:260–295`,
 * nhánh reconcile kệ ở `App.tsx:1731–1756` (parent đã xác minh).
 *
 * Bệnh: `findNearestHandTarget` tách nguyên văn `nearest()` cũ — nguyên văn
 * cả lỗi: không lọc `visible`, không lọc `attachmentSlot === 'shelf'`, cả
 * vòng lặp chính lẫn nhánh cầm lại < 300 ms. Tay chụm gần kệ → cầm được vật
 * trên kệ (toast "Đang cầm …"), `move` commit vị trí, reconcile kéo vật về
 * kệ — trực quan theo tay nhưng logic giật về. Nửa sau: nhánh `landed`
 * trong `stepHandDrop` khi rơi không verdict chỉ commit-position, vật giữ
 * slot 'shelf' nên reconcile kéo về kệ.
 * Thuốc: (1) 2 điều kiện `continue` trong `findNearestHandTarget` (vòng lặp
 * chính + nhánh cầm lại) — chỉ lọc `'shelf'` + `visible === false`, không
 * lọc các slot khác (cầm vật đang gắn là hành vi có chủ ý của Vòng 30a);
 * (2) effect mới `commit-slot`: nhánh `landed` không verdict, vật có slot
 * 'shelf' → đổi slot sang 'bench' TRƯỚC commit-position trong cùng tick
 * (commit-position chạy reconcile, nhánh kệ sẽ kéo vật về kệ nếu slot còn
 * 'shelf'; commit-position ngay sau đó chạy reconcile và khôi phục
 * displayScale về 1:1).
 *
 * Harness 2 tầng (mẫu V32): tầng 1 test trực tiếp hàm thuần; tầng 2
 * "fake App" mô phỏng đúng ngữ nghĩa functional-update batching của React
 * + mô hình nhánh reconcile kệ (App.tsx:1731–1756) để khóa "vật ở lại bàn
 * sau reconcile" — mô hình được khóa bằng check tĩnh (§7) để không trôi
 * khỏi code thật.
 * Giới hạn trung thực: harness KHÔNG kiểm được batching thật của React,
 * reconcile thật trong App, tầng trực quan viewport — những cái đó khóa
 * bằng check tĩnh (§7) + battery hồi quy (§8). Các tick rơi giữa chừng của
 * một drop kệ→bàn vẫn chỉ commit-position nên reconcile thật tạm kéo vị
 * trí logic về kệ (vô hại: mỗi tick bị supersede; chỉ tick landed mới
 * quyết định trạng thái cuối) — fake App không mô hình phần này.
 *
 * Chạy: npx tsx scripts/verify-vong33-a2-shelf.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  applyHandEvent,
  applyIncidentAnglePatch,
  applyPositionPatch,
  applyRotationPatch,
  applySlotPatch,
  createHandSessionState,
  findNearestHandTarget,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionEffect,
  HandSessionState,
} from '../src/hand-tracking/handSession';
import { STRINGS_VI } from '../src/i18n/vi';
import type { BenchPoint } from '../src/hand-tracking/handMath';
import type { HandEvent } from '../src/components/hand-tracking/HandCameraPanel';
import type { AssetDefinition, SceneInstance } from '../src/domain/types';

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
const close = (a: number, b: number, eps = 1e-9): boolean => Math.abs(a - b) <= eps;

const EARTH_G = 9.80665;
const BKR = 'OL3D-EQP-BKR-0001';
const SLB = 'OL3D-EQP-SLB-0001';
const THM = 'OL3D-EQP-THM-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const BAL = 'OL3D-EQP-BAL-0001';

const ARCHETYPE: Record<string, string> = {
  [BKR]: 'beaker-250',
  [SLB]: 'semicircular-slab',
  [THM]: 'thermometer',
  [GRD]: 'wire-gauze',
  [BAL]: 'electronic-balance',
};
const BBOX: Record<string, { width: number; depth: number; height: number }> = {
  [BKR]: { width: 0.075, depth: 0.075, height: 0.1 },
  [SLB]: { width: 0.1, depth: 0.1, height: 0.1 },
  [THM]: { width: 0.025, depth: 0.025, height: 0.1 },
  [GRD]: { width: 0.096, depth: 0.096, height: 0.1 },
  [BAL]: { width: 0.2, depth: 0.2, height: 0.1 },
};

function mkInst(
  instanceId: string,
  assetId: string,
  pos: [number, number, number],
  slot: string,
  attachedTo: string | null = null,
  visible = true,
  extraState: Record<string, unknown> = {},
  rotY = 0,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, rotY, 0], displayScale: [1, 1, 1] },
    visible,
    locked: false,
    labelVisible: false,
    instanceState: {
      attachmentSlot: slot as SceneInstance['instanceState']['attachmentSlot'],
      attachedToInstanceId: attachedTo,
      ...extraState,
    },
  };
}
const point = (x: number, z: number, heightM: number): BenchPoint => ({ x, z, heightM });
function fakeAsset(assetId: string): AssetDefinition | undefined {
  if (!ARCHETYPE[assetId]) return undefined;
  return {
    geometry: { boundingBoxM: { ...(BBOX[assetId] ?? { width: 0.075, depth: 0.075, height: 0.1 }) } },
  } as unknown as AssetDefinition;
}
function mkCtx(
  instances: SceneInstance[],
  nowMs: number,
  extra?: Partial<HandSessionContext>,
): HandSessionContext {
  return {
    instances,
    workflowAssetIds: new Set([BKR]),
    getAsset: fakeAsset,
    gravityMps2: EARTH_G,
    nowMs,
    resolveArchetype: (inst) => ARCHETYPE[inst.assetId],
    resolveFootprint: undefined,
    selectedInstanceId: null,
    // translateFn DỊCH THẬT qua STRINGS_VI (như translate() của App) thay
    // vì trả key thô — check notify assert câu tiếng Việt thật
    // ('Tay chưa chạm thiết bị nào…'); key lạ thì trả key (fallback).
    translateFn: (key, params) => {
      let cur: unknown = STRINGS_VI;
      for (const p of key.split('.')) cur = (cur as Record<string, unknown> | undefined)?.[p];
      let s = typeof cur === 'string' ? cur : key;
      if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    displayNameOf: (id) => id ?? '',
    ...extra,
  };
}

/**
 * Fake App tầng 2 (mẫu V32): giữ mảng instances cục bộ; effects commit áp
 * dụng tuần tự theo thứ tự phát (như React functional-update batching).
 * Khác V32: ghi lại MỌI effect theo thứ tự (allEffects) để khóa thứ tự
 * commit-slot → commit-position; có cờ ignoreSlot để chạy ĐỐI CHỨNG
 * (mô phỏng hành vi cũ không đổi slot); có mô hình nhánh reconcile kệ
 * (App.tsx:1731–1756, 1 vật trên kệ → vị trí [0, 0.138, -0.45]).
 */
class FakeApp {
  instances: SceneInstance[];
  state: HandSessionState = createHandSessionState();
  recorded: HandSessionEffect[] = [];
  allEffects: HandSessionEffect[] = [];
  ignoreSlot: boolean;
  constructor(instances: SceneInstance[], ignoreSlot = false) {
    this.instances = instances.map((i) => ({
      ...i,
      transform: { ...i.transform, positionM: [...i.transform.positionM] as [number, number, number], rotationRad: [...i.transform.rotationRad] as [number, number, number] },
      instanceState: { ...i.instanceState },
    }));
    this.ignoreSlot = ignoreSlot;
  }
  applyEffects(effects: HandSessionEffect[]): void {
    for (const fx of effects) {
      this.allEffects.push(fx);
      if (fx.kind === 'commit-position') {
        this.instances = applyPositionPatch(this.instances, fx.instanceId, fx.positionM);
      } else if (fx.kind === 'commit-rotation') {
        this.instances = applyRotationPatch(this.instances, fx.instanceId, fx.yawRad);
      } else if (fx.kind === 'commit-incident-angle') {
        this.instances = applyIncidentAnglePatch(this.instances, fx.instanceId, fx.angleDeg);
      } else if (fx.kind === 'commit-slot') {
        if (!this.ignoreSlot) {
          this.instances = applySlotPatch(this.instances, fx.instanceId, fx.slot);
        }
        this.recorded.push(fx);
      } else {
        this.recorded.push(fx);
      }
    }
  }
  /** Một tick: tất cả event dùng chung ctx snapshot lúc đầu tick. */
  dispatchTick(events: HandEvent[], nowMs: number): void {
    const ctx = mkCtx(this.instances, nowMs);
    for (const e of events) {
      const r = applyHandEvent(this.state, e, ctx);
      this.state = r.state;
      this.applyEffects(r.effects);
    }
  }
  /** Một tick rơi: ctx tươi theo instances hiện tại (mỗi khung rAF có render xen giữa). */
  tickDrop(nowMs: number): void {
    const r = stepHandDrop(this.state, mkCtx(this.instances, nowMs));
    this.state = r.state;
    this.applyEffects(r.effects);
  }
  find(instanceId: string): SceneInstance | undefined {
    return this.instances.find((i) => i.instanceId === instanceId);
  }
  /**
   * Mô hình nhánh reconcile kệ (App.tsx:1731–1756) cho 1 vật trên kệ:
   * slot 'shelf' → vị trí ép về [0, 0.138, -0.45]; slot khác → giữ nguyên.
   * Được khóa bằng check tĩnh §7 (điều kiện nhánh + vị trí kệ trong code thật).
   */
  shelfSnap(): void {
    this.instances = this.instances.map((i) =>
      i.instanceState.attachmentSlot === 'shelf'
        ? { ...i, transform: { ...i.transform, positionM: [0, 0.138, -0.45] } }
        : i,
    );
  }
}

console.log('--- §0: Fixture + hằng số ---');
{
  const fx = [
    mkInst('bkr-1', BKR, [0, 0, 0], 'bench'),
    mkInst('bkr-shelf', BKR, [0, 0.138, -0.45], 'shelf'),
  ];
  check('fixture: vật trên bàn slot bench, vật trên kệ slot shelf', fx[0].instanceState.attachmentSlot === 'bench' && fx[1].instanceState.attachmentSlot === 'shelf');
  check('fixture: vị trí kệ đúng [0, 0.138, -0.45] (nhánh reconcile App.tsx:1731)', fx[1].transform.positionM[0] === 0 && fx[1].transform.positionM[1] === 0.138 && fx[1].transform.positionM[2] === -0.45);
  check('findNearestHandTarget: tay tại tâm BKR trên bàn → BKR', findNearestHandTarget(fx, 0, 0, 0, new Set([BKR]), null, 1000)?.instanceId === 'bkr-1');
  check('findNearestHandTarget: tay ở mặt bàn dưới kệ (chỉ có 1 vật kệ) → null (V46: tay chưa lên kệ thì không cầm được vật kệ)', findNearestHandTarget([fx[1]], 0, -0.45, 0, new Set([BKR]), null, 1000) === null);
}

console.log('--- §1: Lọc ở vòng lặp chính — vật trên kệ / vật ẩn không phải đích tay ---');
{
  // Vòng 46: tay ở MẶT BÀN dưới kệ (cao 0) — vật kệ ở [0, 0.138, -0.45]
  // chỉ cách ~7 cm nhưng tay chưa lên kệ nên vẫn bị bỏ qua; vật bàn
  // [0.1, 0, -0.3] cách ~17 cm được chọn. Tay Ở vùng kệ thì cầm được vật
  // kệ (check V46 cuối §1 này).
  const shelf = mkInst('bkr-shelf', BKR, [0, 0.138, -0.45], 'shelf');
  const bench = mkInst('bkr-bench', BKR, [0.1, 0, -0.3], 'bench');
  const xs = [shelf, bench];
  const t = findNearestHandTarget(xs, 0, -0.435, 0, new Set([BKR]), null, 1000);
  check('vật kệ gần hơn (~7 cm) vẫn bị bỏ qua vì tay ở mặt bàn → chọn vật trên bàn (~17 cm) (V46)', t?.instanceId === 'bkr-bench', `được ${t?.instanceId ?? 'null'}`);
  // Grab qua reducer: không cầm vật kệ.
  const app = new FakeApp(xs);
  app.dispatchTick([{ type: 'grab', point: point(0, -0.435, 0) }], 1000);
  check("grab gần kệ (tay ở mặt bàn) → cầm vật trên bàn, không cầm vật kệ (V46)", app.state.grab?.instanceId === 'bkr-bench', `grab=${app.state.grab?.instanceId ?? 'null'}`);
  // Chỉ có vật kệ trong tầm tay → không cầm được, toast "Tay chưa chạm thiết bị nào".
  const app2 = new FakeApp([shelf]);
  app2.dispatchTick([{ type: 'grab', point: point(0, -0.435, 0) }], 1000);
  check('chỉ có vật kệ (tay ở mặt bàn) → grab = null (V46)', app2.state.grab === null);
  check('chỉ có vật kệ (tay ở mặt bàn) → notify "Tay chưa chạm thiết bị nào" (V46)', app2.recorded.some((fx) => fx.kind === 'notify' && fx.message.includes('Tay chưa chạm thiết bị nào')));
  // Vòng 46 (mục 2): tay ĐÃ lên vùng kệ thì cầm được vật trên kệ.
  const tZone = findNearestHandTarget([shelf], 0, -0.435, 0.138, new Set([BKR]), null, 1000);
  check('V46: tay ở vùng kệ → vật kệ là đích cầm được', tZone?.instanceId === 'bkr-shelf', `được ${tZone?.instanceId ?? 'null'}`);
  const app3 = new FakeApp([shelf]);
  app3.dispatchTick([{ type: 'grab', point: point(0, -0.435, 0.138) }], 1000);
  check('V46: grab ở vùng kệ → cầm được vật trên kệ', app3.state.grab?.instanceId === 'bkr-shelf', `grab=${app3.state.grab?.instanceId ?? 'null'}`);
  // Vật ẩn gần nhất cũng bị bỏ qua.
  const hidden = mkInst('bkr-hidden', BKR, [0, 0, 0], 'bench', null, false);
  const far = mkInst('bkr-far', BKR, [0.15, 0, 0], 'bench');
  const t2 = findNearestHandTarget([hidden, far], 0, 0, 0, new Set([BKR]), null, 1000);
  check('vật ẩn ở tâm tay bị bỏ qua → chọn vật visible xa hơn', t2?.instanceId === 'bkr-far', `được ${t2?.instanceId ?? 'null'}`);
  check('chỉ có vật ẩn → null', findNearestHandTarget([hidden], 0, 0, 0, new Set([BKR]), null, 1000) === null);
  // Vật kệ + vật ẩn cùng lúc đều bị loại, vật bàn còn lại được chọn.
  const t3 = findNearestHandTarget([shelf, hidden, far], 0.15, 0, 0, new Set([BKR]), null, 1000);
  check('kệ + ẩn cùng bị loại → chọn vật bàn còn lại', t3?.instanceId === 'bkr-far', `được ${t3?.instanceId ?? 'null'}`);
}

console.log('--- §2: Lọc ở nhánh cầm lại < 300 ms — vật vừa buông đã lên kệ thì không cầm lại ---');
{
  const shelf = mkInst('bkr-shelf', BKR, [0, 0.138, -0.45], 'shelf');
  const bench = mkInst('bkr-bench', BKR, [0.1, 0, -0.3], 'bench');
  // Vật vừa buông đã lên kệ (bị đưa lên kệ bằng chuột sau khi buông) → tay ở
  // mặt bàn không cầm lại, rơi về vật bàn. (V46: tay ở mặt bàn, cao 0.)
  const t = findNearestHandTarget(
    [shelf, bench],
    0, -0.435, 0,
    new Set([BKR]),
    { instanceId: 'bkr-shelf', atMs: 900 },
    1000,
  );
  check('cầm lại: vật vừa buông đã lên kệ → không trả vật kệ, trả vật bàn (V46: tay ở mặt bàn)', t?.instanceId === 'bkr-bench', `được ${t?.instanceId ?? 'null'}`);
  // Vật vừa buông vẫn trên bàn → cầm lại đúng vật đó (ưu tiên cầm lại giữ nguyên).
  const benchA = mkInst('bkr-a', BKR, [0.12, 0, 0], 'bench');
  const benchB = mkInst('bkr-b', BKR, [0.05, 0, 0], 'bench');
  const t2 = findNearestHandTarget(
    [benchA, benchB],
    0.05, 0, 0,
    new Set([BKR]),
    { instanceId: 'bkr-a', atMs: 900 },
    1000,
  );
  check('cầm lại: vật vừa buông còn trên bàn → trả đúng vật đó dù vật khác gần hơn', t2?.instanceId === 'bkr-a', `được ${t2?.instanceId ?? 'null'}`);
  // Cầm lại qua reducer: grab → release → vật bị đưa lên kệ → grab lại → không cầm vật kệ.
  const app = new FakeApp([benchA, benchB]);
  app.dispatchTick([{ type: 'grab', point: point(0.12, 0, 0.1) }], 1000);
  check('grab bkr-a thành công', app.state.grab?.instanceId === 'bkr-a');
  app.dispatchTick([{ type: 'release', point: point(0.12, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], 1150);
  check('release tạo lastReleased bkr-a', app.state.lastReleased?.instanceId === 'bkr-a');
  // Mô phỏng chuột đưa bkr-a lên kệ sau khi buông (đổi slot trong instances).
  app.instances = app.instances.map((i) =>
    i.instanceId === 'bkr-a'
      ? { ...i, transform: { ...i.transform, positionM: [0, 0.138, -0.45] }, instanceState: { ...i.instanceState, attachmentSlot: 'shelf' as const, attachedToInstanceId: null } }
      : i,
  );
  app.dispatchTick([{ type: 'grab', point: point(0, -0.435, 0) }], 1200);
  check('grab lại < 300 ms: bkr-a đã lên kệ, tay ở mặt bàn → không cầm lại bkr-a (V46)', app.state.grab?.instanceId !== 'bkr-a', `grab=${app.state.grab?.instanceId ?? 'null'}`);
  // Hết cửa sổ 300 ms → cầm lại cũng không trả vật kệ (lọc vòng lặp chính, tay ở mặt bàn).
  const t3 = findNearestHandTarget(
    [shelf, bench],
    0, -0.435, 0,
    new Set([BKR]),
    { instanceId: 'bkr-shelf', atMs: 100 },
    1000,
  );
  check('quá 300 ms: vẫn không trả vật kệ (V46: tay ở mặt bàn)', t3?.instanceId === 'bkr-bench', `được ${t3?.instanceId ?? 'null'}`);
}

console.log('--- §3: Không lọc vật đang gắn — kéo rời Vòng 30a giữ nguyên + tap dùng chung hàm ---');
{
  // Nhiệt kế trong cốc (inside-vessel) vẫn cầm được.
  const bkr = mkInst('bkr-1', BKR, [0, 0, 0], 'bench');
  const thm = mkInst('thm-1', THM, [0, 0.035, 0], 'inside-vessel', 'bkr-1');
  const t = findNearestHandTarget([bkr, thm], 0, 0, 0.035, new Set([BKR]), null, 1000);
  check('nhiệt kế inside-vessel vẫn là đích cầm được', t?.instanceId === 'thm-1', `được ${t?.instanceId ?? 'null'}`);
  // Vật trên đĩa cân (balance-pan) vẫn cầm được.
  const bal = mkInst('bal-1', BAL, [0.3, 0, 0], 'bench');
  const wgt = mkInst('bkr-pan', BKR, [0.3, 0.068, 0], 'balance-pan', 'bal-1');
  const t2 = findNearestHandTarget([bal, wgt], 0.3, 0, 0.068, new Set([BKR]), null, 1000);
  check('vật balance-pan vẫn là đích cầm được', t2?.instanceId === 'bkr-pan', `được ${t2?.instanceId ?? 'null'}`);
  // Tap dùng chung hàm: tap lên vật kệ khi tay ở mặt bàn → không chọn gì;
  // tap khi tay ở vùng kệ → select (V46); tap lên vật bàn → select.
  const app = new FakeApp([mkInst('bkr-shelf', BKR, [0, 0.138, -0.45], 'shelf')]);
  app.dispatchTick([{ type: 'tap', point: point(0, -0.435, 0) }], 1000);
  check('tap lên vật kệ (tay ở mặt bàn) → không effect nào (không select) (V46)', app.recorded.length === 0 && app.allEffects.length === 0);
  const appZone = new FakeApp([mkInst('bkr-shelf', BKR, [0, 0.138, -0.45], 'shelf')]);
  appZone.dispatchTick([{ type: 'tap', point: point(0, -0.435, 0.138) }], 1000);
  check('V46: tap lên vật kệ (tay ở vùng kệ) → select-instance', appZone.recorded.some((fx) => fx.kind === 'select-instance' && fx.instanceId === 'bkr-shelf'));
  const app2 = new FakeApp([mkInst('bkr-1', BKR, [0, 0, 0], 'bench')]);
  app2.dispatchTick([{ type: 'tap', point: point(0, 0, 0) }], 1000);
  check('tap lên vật bàn → select-instance', app2.recorded.some((fx) => fx.kind === 'select-instance' && fx.instanceId === 'bkr-1'));
}

console.log('--- §4: Fixture kệ→bàn — buông vật (slot shelf) xuống bàn, slot đổi sang bench, ở lại bàn sau reconcile ---');
{
  const t0 = 10000;
  // Trạng thái dư sau V33-phần-1: vật đang cầm nhưng slot vẫn là 'shelf'
  // (bị đưa lên kệ bằng chuột giữa lúc cầm — đường cầm chính đã chặn vật
  // kệ nên trạng thái này chỉ dựng bằng tay trong fixture).
  const shelfBkr = mkInst('bkr-1', BKR, [0, 0.138, -0.45], 'shelf');
  const app = new FakeApp([shelfBkr]);
  app.state = {
    ...createHandSessionState(),
    grab: {
      instanceId: 'bkr-1',
      lastCommitMs: 0,
      grabAnchor: null,
      lastMoveMs: t0,
      attachedAtGrab: null,
      pullState: 'free',
      pullAnchor: null,
      grabStartedMs: t0,
      maxPullDistanceM: 0,
    },
  };
  app.dispatchTick([{ type: 'release', point: point(0.3, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  check('release tạo drop session cho vật slot shelf', app.state.drops['bkr-1'] !== undefined);
  let t = t0 + 150;
  for (let i = 0; i < 30; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  check('sau 30 tick rơi: không còn drop session (đã landed)', Object.keys(app.state.drops).length === 0);
  const bkr = app.find('bkr-1')!;
  check('landed: slot đổi sang bench', bkr.instanceState.attachmentSlot === 'bench', `slot=${bkr.instanceState.attachmentSlot}`);
  check('landed: attachedToInstanceId = null', bkr.instanceState.attachedToInstanceId === null);
  check('landed: vị trí đáp đúng điểm buông (x = 0.3, z = 0, y = 0)', close(bkr.transform.positionM[0], 0.3, 1e-9) && bkr.transform.positionM[1] === 0 && close(bkr.transform.positionM[2], 0, 1e-9), `pos=${bkr.transform.positionM}`);
  // Thứ tự effect: commit-slot PHẢI đứng trước commit-position cuối cùng
  // (App áp effect theo thứ tự; commit-position chạy reconcile nên slot
  // phải đổi trước thì vị trí mới không bị nhánh kệ kéo về).
  const slotIdx = app.allEffects.findIndex((fx) => fx.kind === 'commit-slot');
  const posIdxs = app.allEffects.map((fx, i) => (fx.kind === 'commit-position' ? i : -1)).filter((i) => i >= 0);
  const lastPosIdx = posIdxs[posIdxs.length - 1];
  check('commit-slot được phát (1 lần, slot bench)', slotIdx >= 0 && app.allEffects.filter((fx) => fx.kind === 'commit-slot').length === 1 && (app.allEffects[slotIdx] as { slot: string }).slot === 'bench');
  check('commit-slot đứng TRƯỚC commit-position cuối cùng', slotIdx >= 0 && slotIdx < lastPosIdx, `slotIdx=${slotIdx}, lastPosIdx=${lastPosIdx}`);
  check('effect ngay sau commit-slot là commit-position cùng vật', app.allEffects[slotIdx + 1]?.kind === 'commit-position' && (app.allEffects[slotIdx + 1] as { instanceId: string }).instanceId === 'bkr-1');
  // Ở lại bàn sau reconcile (mô hình nhánh kệ App.tsx:1731–1756).
  app.shelfSnap();
  const after = app.find('bkr-1')!;
  check('sau reconcile (mô hình): vật ở lại bàn, vị trí không đổi', close(after.transform.positionM[0], 0.3, 1e-9) && after.transform.positionM[1] === 0 && close(after.transform.positionM[2], 0, 1e-9), `pos=${after.transform.positionM}`);
  // ĐỐI CHỨNG (hành vi cũ — bỏ qua commit-slot): reconcile kéo vật về kệ.
  const appOld = new FakeApp([mkInst('bkr-1', BKR, [0, 0.138, -0.45], 'shelf')], true);
  appOld.state = {
    ...createHandSessionState(),
    grab: {
      instanceId: 'bkr-1',
      lastCommitMs: 0,
      grabAnchor: null,
      lastMoveMs: t0,
      attachedAtGrab: null,
      pullState: 'free',
      pullAnchor: null,
      grabStartedMs: t0,
      maxPullDistanceM: 0,
    },
  };
  appOld.dispatchTick([{ type: 'release', point: point(0.3, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  let tOld = t0 + 150;
  for (let i = 0; i < 30; i++) {
    tOld += 1000 / 60;
    appOld.tickDrop(tOld);
  }
  const bkrOld = appOld.find('bkr-1')!;
  check('đối chứng: bỏ qua commit-slot → slot vẫn shelf sau landed', bkrOld.instanceState.attachmentSlot === 'shelf', `slot=${bkrOld.instanceState.attachmentSlot}`);
  appOld.shelfSnap();
  const bkrOldAfter = appOld.find('bkr-1')!;
  check('đối chứng: không đổi slot → reconcile kéo vật về kệ [0, 0.138, -0.45]', close(bkrOldAfter.transform.positionM[0], 0, 1e-9) && close(bkrOldAfter.transform.positionM[1], 0.138, 1e-9) && close(bkrOldAfter.transform.positionM[2], -0.45, 1e-9), `pos=${bkrOldAfter.transform.positionM}`);
  // place / tracking-lost cũng đổi slot (cả 3 đường thả qua cùng stepHandDrop).
  for (const kind of ['place', 'tracking-lost'] as const) {
    const a = new FakeApp([mkInst('bkr-1', BKR, [0, 0.138, -0.45], 'shelf')]);
    a.state = {
      ...createHandSessionState(),
      grab: {
        instanceId: 'bkr-1',
        lastCommitMs: 0,
        grabAnchor: null,
        lastMoveMs: t0,
        attachedAtGrab: null,
        pullState: 'free',
        pullAnchor: null,
        grabStartedMs: t0,
        maxPullDistanceM: 0,
      },
    };
    a.dispatchTick([{ type: kind, point: point(0.3, 0, 0.2) }], t0 + 150);
    let tt = t0 + 150;
    for (let i = 0; i < 30; i++) {
      tt += 1000 / 60;
      a.tickDrop(tt);
    }
    check(`${kind}: landed cũng đổi slot sang bench`, a.find('bkr-1')!.instanceState.attachmentSlot === 'bench');
  }
}

console.log('--- §5: Có verdict thì KHÔNG đổi slot — dock effect đặt slot dock đúng ---');
{
  const t0 = 20000;
  // Cốc (slot shelf — trạng thái dư) buông ngay trên lưới GRD đang ở trên bàn.
  const grd = mkInst('grd-1', GRD, [0.3, 0, 0], 'bench');
  const shelfBkr = mkInst('bkr-1', BKR, [0, 0.138, -0.45], 'shelf');
  const app = new FakeApp([grd, shelfBkr]);
  app.state = {
    ...createHandSessionState(),
    grab: {
      instanceId: 'bkr-1',
      lastCommitMs: 0,
      grabAnchor: null,
      lastMoveMs: t0,
      attachedAtGrab: null,
      pullState: 'free',
      pullAnchor: null,
      grabStartedMs: t0,
      maxPullDistanceM: 0,
    },
  };
  app.dispatchTick([{ type: 'release', point: point(0.3, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  check('release trên lưới tạo drop session có verdict lưới', app.state.drops['bkr-1'] !== undefined && app.state.drops['bkr-1'].handGauze !== null);
  let t = t0 + 150;
  for (let i = 0; i < 30; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  check('buông lên lưới: KHÔNG phát commit-slot (dock lo slot)', !app.allEffects.some((fx) => fx.kind === 'commit-slot'));
  check('buông lên lưới: có dock on-gauze', app.recorded.some((fx) => fx.kind === 'dock' && fx.slot === 'on-gauze'));
  const bkr = app.find('bkr-1')!;
  check('buông lên lưới: vị trí đáp mặt lưới y = 0,093', close(bkr.transform.positionM[1], 0.093, 1e-9), `y=${bkr.transform.positionM[1]}`);
}

console.log('--- §6: applySlotPatch thuần — chỉ đổi slot (+ attachedTo null), giữ mọi thứ khác ---');
{
  const xs = [
    mkInst('bkr-1', BKR, [0.3, 0, 0], 'shelf', null, true, { incidentAngleDeg: 30 }),
    mkInst('slb-1', SLB, [0.2, 0, 0], 'bench', null, true, { incidentAngleDeg: 45 }),
  ];
  const before = JSON.stringify(xs);
  const patched = applySlotPatch(xs, 'bkr-1', 'bench');
  check('applySlotPatch: slot đổi shelf → bench', patched[0].instanceState.attachmentSlot === 'bench');
  check('applySlotPatch: attachedToInstanceId → null', patched[0].instanceState.attachedToInstanceId === null);
  check('applySlotPatch: instanceState khác giữ nguyên (incidentAngleDeg)', patched[0].instanceState.incidentAngleDeg === 30);
  check('applySlotPatch: transform giữ nguyên từng phần tử', patched[0].transform.positionM[0] === 0.3 && patched[0].transform.rotationRad[1] === 0 && patched[0].transform.displayScale[0] === 1);
  check('applySlotPatch: instance khác không đổi (cùng tham chiếu)', patched[1] === xs[1]);
  check('applySlotPatch: không mutate mảng gốc', JSON.stringify(xs) === before);
  check('applySlotPatch: instance không tồn tại → mảng không đổi', JSON.stringify(applySlotPatch(xs, 'khong-co', 'bench')) === before);
}

console.log('--- §7: Khóa tĩnh (đọc source) ---');
{
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const hsCode = hsSrc.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  // Lọc trong findNearestHandTarget.
  const fnStart = hsSrc.indexOf('export function findNearestHandTarget(');
  const fnEnd = hsSrc.indexOf('\n}\n', fnStart);
  const fnBody = hsSrc.slice(fnStart, fnEnd);
  check('findNearestHandTarget: có guard bỏ vật ẩn (!inst.visible)', fnBody.includes('if (!inst.visible) continue;'));
  check("findNearestHandTarget: vật kệ chỉ bị bỏ khi tay KHÔNG ở vùng kệ (V46: 'shelf' && !inShelfZone; V47 viết lại dạng isShelf)", fnBody.includes("if (isShelf && !inShelfZone) continue;"));
  // Re-baseline 11/12/2026 (làn 4): cửa cầm nới trần cao 0,36 (tầng 2) — vẫn neo isShelfZone gốc.
  check('findNearestHandTarget: vùng kệ tính từ điểm tay (isShelfZone + trần cầm 0,36 từ 11/12/2026)', fnBody.includes('isShelfZone({ x, z, heightM })') && fnBody.includes('SHELF_SNAP_HEIGHT_MAX_M'));
  check('findNearestHandTarget: nhánh cầm lại cũng lọc kệ/ẩn, trừ khi tay ở vùng kệ (V46)', fnBody.includes("lastInst.visible && (lastInst.instanceState.attachmentSlot !== 'shelf' || inShelfZone)"));
  check('findNearestHandTarget: không lọc inside-vessel/balance-pan (kéo rời giữ nguyên)', !fnBody.includes("inside-vessel") && !fnBody.includes("balance-pan"));
  check('handSession.ts: không còn địa chỉ chết App.tsx:2539-2572', !hsSrc.includes('App.tsx:2539-2572'));
  // commit-slot: reducer phát, App áp.
  check("stepHandDrop: nhánh landed phát commit-slot khi không verdict + slot shelf", hsCode.includes("kind: 'commit-slot'"));
  check("App.tsx: applyHandSessionEffects có case 'commit-slot'", appSrc.includes("case 'commit-slot':"));
  check('App.tsx: có wrapper commitHandSlot', appSrc.includes('const commitHandSlot = useCallback('));
  check('App.tsx: applyHandSessionEffects deps có commitHandSlot', appSrc.includes('commitHandSlot, handleSelectSceneInstance'));
  const wStart = appSrc.indexOf('const commitHandSlot');
  const wEnd = appSrc.indexOf('};', wStart);
  const wBody = appSrc.slice(wStart, wEnd);
  check('commitHandSlot: dùng applySlotPatch', wBody.includes('applySlotPatch(prev.instances, instanceId, slot)'));
  check('commitHandSlot: KHÔNG reconcile (như wrapper góc — vị trí ngay sau đó reconcile)', !wBody.includes('reconcileCumulativeLabMeasurements'));
  // Nhánh reconcile kệ trong App — khóa mô hình §4 + thứ tự slot-trước-position.
  check("App.tsx: nhánh reconcile kệ chỉ kích hoạt khi attachmentSlot === 'shelf'", appSrc.includes("if (inst.instanceState.attachmentSlot === 'shelf') {"));
  const shelfIdx = appSrc.indexOf("if (inst.instanceState.attachmentSlot === 'shelf') {");
  const scaleIdx = appSrc.indexOf('displayScale: [1, 1, 1]', shelfIdx);
  check('App.tsx: khối scale-restore [1,1,1] nằm SAU nhánh kệ (vật xuống bàn được khôi phục tỉ lệ)', shelfIdx >= 0 && scaleIdx > shelfIdx, `shelfIdx=${shelfIdx}, scaleIdx=${scaleIdx}`);
  const cpIdx = appSrc.indexOf('const commitHandPosition');
  const cpBody = appSrc.slice(cpIdx, appSrc.indexOf('};', cpIdx));
  check('commitHandPosition: chạy reconcile (nên slot phải đổi TRƯỚC commit-position)', cpBody.includes('reconcileCumulativeLabMeasurements('));
  // Module thuần giữ nguyên (hồi quy V32 §7).
  check('handSession.ts không có requestAnimationFrame', !hsSrc.includes('requestAnimationFrame'));
  check('handSession.ts không có setScene (module thuần)', !hsSrc.includes('setScene('));
  check('handSession.ts không chạm window/document/localStorage', !/\b(window|document|localStorage)\s*\./.test(hsCode));
}

console.log('--- §8: Hồi quy — chạy lại các suite liên quan, số cũ còn nguyên ---');
{
  const suites: Array<{ file: string; expected: number; name: string }> = [
    { file: 'scripts/verify-vong32-rotate-race.ts', expected: 89, name: 'Vòng 32 rotate-race' },
    { file: 'scripts/verify-vong31-hand-gauze-drop.ts', expected: 54, name: 'Vòng 31 hand-gauze-drop' },
    { file: 'scripts/verify-vong30-hand-gd5.ts', expected: 256, name: 'Vòng 30 hand-gd5' },
    { file: 'scripts/verify-vong26-hand-depth.ts', expected: 126, name: 'Vòng 26 hand-depth' },
    { file: 'scripts/verify-vong27-hand-two.ts', expected: 114, name: 'Vòng 27 hand-two' },
    { file: 'scripts/verify-vong28-hand-perf.ts', expected: 69, name: 'Vòng 28 hand-perf' },
    { file: 'scripts/verify-vong29-hand-drop-landing.ts', expected: 92, name: 'Vòng 29 hand-drop-landing' },
    { file: 'scripts/verify-hand-tracking.ts', expected: 33, name: 'hand-tracking' }, // Lane 1 sửa crash isTap: script nay 33 check, 33/0 — kỳ vọng cũ 31 lỗi thời
    { file: 'scripts/verify-vong16-hand-cylinder-drop.ts', expected: 50, name: 'Vòng 16 cylinder-drop' },
    { file: 'scripts/verify-vong16-hand-hardening.ts', expected: 30, name: 'Vòng 16 hand-hardening' },
  ];
  for (const s of suites) {
    try {
      const out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      // Lấy match CUỐI (dòng tổng kết của chính script) — các script lồng
      // nhau in cả tổng kết của suite con trong §8 của chúng (vd. V32 in
      // "Vòng 30 hand-gd5: 256 PASSED" trước dòng tổng kết của mình).
      const matches = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED/g)];
      const m = matches.length > 0 ? matches[matches.length - 1] : null;
      const n = m ? Number(m[1]) : -1;
      const f = m ? Number(m[2]) : -1;
      check(`${s.name}: ${s.expected} PASSED, 0 FAILED`, n === s.expected && f === 0, `được ${n} PASSED, ${f} FAILED`);
    } catch (e) {
      check(`${s.name}: exit 0 + ${s.expected} PASSED`, false, 'script exit != 0');
    }
  }
  try {
    const out = execSync('npx tsx scripts/verify-i18n.ts', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const m = out.match(/(\d+) PASSED, (\d+) FAILED, (\d+) SKIPPED/);
    // V37: 260/0/1 (trước V37 là 256/0/2 — probe N9 render card khi đó SKIP;
    // V37 bỏ import CSS KaTeX thừa khỏi MathFormula nên N9 render thật, +4
    // PASS, −1 SKIP; chỉ còn N10 skip vì modal cần window).
    check(
      'verify-i18n: 260 PASSED / 0 FAILED / 1 SKIP',
      !!m && Number(m[1]) === 260 && Number(m[2]) === 0 && Number(m[3]) === 1,
      m ? m[0] : 'không parse được tổng kết',
    );
  } catch {
    check('verify-i18n: exit 0 + 260 PASSED', false, 'script exit != 0');
  }
}

console.log(`\nVòng 33 a2-shelf: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
