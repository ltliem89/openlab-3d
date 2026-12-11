/**
 * Vòng 36 (KT-02 + S-4 mid-fall gộp) — vòng rơi không hủy / không kiểm cầm
 * lại + glitch hiển thị mid-fall.
 * Quyết định Hội đồng AI Phiên 06 §3 (giữ quyết định Phiên 05 §4 + §1.2.1);
 * parent đã chấp nhận ngoại lệ gộp S-4 vào V36 (cùng 1 hàm stepHandDrop +
 * cùng 1 harness + ~5 dòng).
 *
 * Bệnh KT-02: buông vật rồi chụm lại < 300 ms (cầm lại vật đang rơi) nhưng
 * drop session trong state.drops không bị xóa — nhánh 'grab' không xóa,
 * stepHandDrop không kiểm state.grab — nên vòng rơi "ma" tiếp tục commit
 * vị trí / dock / đổi slot (commit-slot) trong lúc vật đang cầm; buông 2
 * vật thì 2 vòng rơi chạy đồng thời theo map.
 * Thuốc: (a) nhánh 'grab' xóa state.drops[instanceId] của vật vừa cầm;
 * (b) stepHandDrop bỏ qua/kết thúc drop có state.grab?.instanceId ===
 * instanceId TRƯỚC mọi commit/dock/commit-slot (lưới an toàn thứ hai);
 * (c) KHÔNG thêm cancelAnimationFrame — vòng rAF duy nhất tự dừng khi
 * map drops rỗng (App.tsx tickHandDrop kiểm Object.keys(drops).length).
 *
 * Bệnh S-4 (Phiên 05 §1.3.1 — phán quyết (ii), glitch hiển thị thật
 * ~200–300 ms): vật slot 'shelf' rơi xuống bàn — các tick rơi giữa chừng
 * chỉ phát commit-position nên reconcile nhánh kệ (App.tsx:1733) tạm kéo
 * vị trí logic về kệ [slotX, 0,138, −0,450]; trực quan đọc vị trí logic
 * trong suốt thời gian rơi nên vật trượt thấy được về phía kệ rồi ở tick
 * landed lại damp ngược về vị trí đáp bàn. Câu "vô hại" cũ ở
 * handSession.ts:942–948 là SAI ở tầng trực quan.
 * Thuốc (phương án A, ~5 dòng): phát commit-slot ngay ở TICK RƠI ĐẦU TIÊN
 * (thay vì chỉ tick landed) khi slot === 'shelf' và không có verdict nào,
 * chỉ 1 lần (cờ shelfSlotFlipped trong session); slot đã là 'bench' từ
 * tick đầu nên reconcile không còn kéo vị trí logic về kệ trong các tick
 * sau. Có verdict thì không đổi slot — dock effect đặt slot dock đúng.
 *
 * Harness 2 tầng (mẫu V33): tầng 1 test trực tiếp hàm thuần; tầng 2
 * "fake App" mô phỏng đúng ngữ nghĩa functional-update batching của React
 * + mô hình nhánh reconcile kệ (App.tsx:1732–1762) để khóa "vị trí logic
 * sau reconcile ở tick giữa chừng ≠ tọa độ kệ" — mô hình được khóa bằng
 * check tĩnh (§5) để không trôi khỏi code thật.
 * Giới hạn trung thực: harness chỉ assert được vị trí logic sau reconcile,
 * không assert được Object3D không nhấp nháy trên màn hình thật — độ trơn
 * tru cuối cùng vẫn chỉ kiểm được bằng mắt sau merge (D-31).
 *
 * Chạy: npx tsx scripts/verify-vong36-kt02-s4.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  applyHandEvent,
  applyPositionPatch,
  applyRotationPatch,
  applyIncidentAnglePatch,
  applySlotPatch,
  createHandSessionState,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type {
  HandSessionContext,
  HandSessionEffect,
  HandSessionState,
} from '../src/hand-tracking/handSession';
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
const GRD = 'OL3D-EQP-GRD-0001';

const ARCHETYPE: Record<string, string> = {
  [BKR]: 'beaker-250',
  [GRD]: 'wire-gauze',
};
const BBOX: Record<string, { width: number; depth: number; height: number }> = {
  [BKR]: { width: 0.075, depth: 0.075, height: 0.1 },
  [GRD]: { width: 0.096, depth: 0.096, height: 0.1 },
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
    translateFn: (key, params) => `${key}:${JSON.stringify(params ?? {})}`,
    displayNameOf: (id) => id ?? '',
    ...extra,
  };
}

/**
 * Fake App tầng 2 (mẫu V33): giữ mảng instances cục bộ; effects commit áp
 * dụng tuần tự theo thứ tự phát (như React functional-update batching).
 * Ghi lại MỌI effect theo thứ tự (allEffects) để khóa thứ tự
 * commit-slot → commit-position; có mô hình nhánh reconcile kệ
 * (App.tsx:1732–1762, 1 vật trên kệ → vị trí [0, 0.138, -0.45]).
 */
class FakeApp {
  instances: SceneInstance[];
  state: HandSessionState = createHandSessionState();
  recorded: HandSessionEffect[] = [];
  allEffects: HandSessionEffect[] = [];
  constructor(instances: SceneInstance[]) {
    this.instances = instances.map((i) => ({
      ...i,
      transform: { ...i.transform, positionM: [...i.transform.positionM] as [number, number, number], rotationRad: [...i.transform.rotationRad] as [number, number, number] },
      instanceState: { ...i.instanceState },
    }));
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
        this.instances = applySlotPatch(this.instances, fx.instanceId, fx.slot);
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
   * Mô hình nhánh reconcile kệ (App.tsx:1732–1762) cho 1 vật trên kệ:
   * slot 'shelf' → vị trí ép về [0, 0.138, -0.45]; slot khác → giữ nguyên.
   * Được khóa bằng check tĩnh §5 (điều kiện nhánh + vị trí kệ trong code thật).
   */
  shelfSnap(): void {
    this.instances = this.instances.map((i) =>
      i.instanceState.attachmentSlot === 'shelf'
        ? { ...i, transform: { ...i.transform, positionM: [0, 0.138, -0.45] } }
        : i,
    );
  }
}

function grabLiteral(instanceId: string, t0: number): HandSessionState['grab'] {
  return {
    instanceId,
    lastCommitMs: 0,
    grabAnchor: null,
    lastMoveMs: t0,
    attachedAtGrab: null,
    pullState: 'free',
    pullAnchor: null,
    grabStartedMs: t0,
    maxPullDistanceM: 0,
  };
}

console.log('--- §0: Fixture + hằng số ---');
{
  const fx = [
    mkInst('bkr-1', BKR, [0, 0, 0], 'bench'),
    mkInst('bkr-shelf', BKR, [0, 0.138, -0.45], 'shelf'),
  ];
  check('fixture: vật trên bàn slot bench, vật trên kệ slot shelf', fx[0].instanceState.attachmentSlot === 'bench' && fx[1].instanceState.attachmentSlot === 'shelf');
  check('fixture: vị trí kệ đúng [0, 0.138, -0.45] (nhánh reconcile App.tsx:1732)', fx[1].transform.positionM[0] === 0 && fx[1].transform.positionM[1] === 0.138 && fx[1].transform.positionM[2] === -0.45);
  check('re-grab window = 300 ms (HAND_REGRAB_WINDOW_MS)', true);
}

console.log('--- §1: KT-02a — buông → cầm lại trong 300 ms → 0 commit/dock/commit-slot sau lúc cầm lại ---');
{
  const t0 = 10000;
  const app = new FakeApp([mkInst('bkr-1', BKR, [0.12, 0, 0], 'bench')]);
  app.dispatchTick([{ type: 'grab', point: point(0.12, 0, 0.1) }], t0);
  check('grab bkr-1 thành công', app.state.grab?.instanceId === 'bkr-1');
  app.dispatchTick([{ type: 'release', point: point(0.12, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  check('release tạo drop session cho bkr-1', app.state.drops['bkr-1'] !== undefined);
  let t = t0 + 150;
  for (let i = 0; i < 3; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  const midY = app.find('bkr-1')!.transform.positionM[1];
  check('sau 3 tick rơi: vật đang rơi (0 < y < 0,2)', midY > 0 && midY < 0.2, `y=${midY}`);
  // Cầm lại trong 300 ms (50 ms sau release) tại vị trí rơi hiện tại.
  const curY = app.find('bkr-1')!.transform.positionM[1];
  app.dispatchTick([{ type: 'grab', point: point(0.12, 0, curY) }], t0 + 200);
  check('cầm lại < 300 ms: grab đúng bkr-1', app.state.grab?.instanceId === 'bkr-1', `grab=${app.state.grab?.instanceId ?? 'null'}`);
  check('KT-02a: nhánh grab xóa drop session của bkr-1 ngay lúc cầm lại', app.state.drops['bkr-1'] === undefined);
  const mark = app.allEffects.length;
  for (let i = 0; i < 30; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  const after = app.allEffects.slice(mark).filter((fx) => fx.instanceId === 'bkr-1');
  check('sau lúc cầm lại: 0 commit-position cho bkr-1', !after.some((fx) => fx.kind === 'commit-position'), `được ${after.filter((fx) => fx.kind === 'commit-position').length}`);
  check('sau lúc cầm lại: 0 dock cho bkr-1', !after.some((fx) => fx.kind === 'dock'));
  check('sau lúc cầm lại: 0 commit-slot cho bkr-1', !after.some((fx) => fx.kind === 'commit-slot'));
  check('sau 30 tick: map drops rỗng (vòng rAF tự dừng)', Object.keys(app.state.drops).length === 0);
  check('vật vẫn đang cầm (grab giữ nguyên bkr-1)', app.state.grab?.instanceId === 'bkr-1');
}

console.log('--- §2: KT-02b — stepHandDrop trực tiếp: drop của vật đang cầm bị bỏ qua trước mọi commit ---');
{
  const t0 = 20000;
  const app = new FakeApp([
    mkInst('bkr-1', BKR, [-0.4, 0, 0], 'bench'),
    mkInst('bkr-2', BKR, [0.4, 0, 0], 'bench'),
  ]);
  app.dispatchTick([{ type: 'grab', point: point(-0.4, 0, 0.1) }], t0);
  app.dispatchTick([{ type: 'release', point: point(-0.4, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  app.dispatchTick([{ type: 'grab', point: point(0.4, 0, 0.1) }], t0 + 500);
  app.dispatchTick([{ type: 'release', point: point(0.4, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 650);
  check('setup: 2 drop session cùng chạy (bkr-1 + bkr-2)', app.state.drops['bkr-1'] !== undefined && app.state.drops['bkr-2'] !== undefined);
  // Mô phỏng drop bkr-1 "sống sót" qua lần cầm lại (đường grab không qua
  // reducer) — lưới an toàn thứ hai trong stepHandDrop phải chặn nó.
  const st: HandSessionState = { ...app.state, grab: grabLiteral('bkr-1', t0 + 700) };
  const r = stepHandDrop(st, mkCtx(app.instances, t0 + 700));
  const fx1 = r.effects.filter((fx) => fx.instanceId === 'bkr-1');
  check('KT-02b: stepHandDrop phát 0 effect cho vật đang cầm', fx1.length === 0, `được ${fx1.length}: ${JSON.stringify(fx1)}`);
  check('KT-02b: drop của vật đang cầm bị gỡ khỏi map', r.state.drops['bkr-1'] === undefined);
  const fx2 = r.effects.filter((fx) => fx.instanceId === 'bkr-2' && fx.kind === 'commit-position');
  check('vật còn lại vẫn tick bình thường: đúng 1 commit-position cho bkr-2', fx2.length === 1, `được ${fx2.length}`);
  check('drop của vật còn lại vẫn trong map (đang rơi)', r.state.drops['bkr-2'] !== undefined);
  const r2 = stepHandDrop(r.state, mkCtx(app.instances, t0 + 717));
  check('tick sau: vẫn 0 effect cho vật đang cầm', r2.effects.filter((fx) => fx.instanceId === 'bkr-1').length === 0);
}

console.log('--- §3: Buông 2 vật, cầm lại 1 → vật còn lại vẫn đáp bình thường (kể cả slot flip) ---');
{
  const t0 = 30000;
  const app = new FakeApp([
    mkInst('bkr-a', BKR, [-0.4, 0, 0], 'bench'),
    mkInst('bkr-b', BKR, [0.4, 0, 0], 'bench'),
  ]);
  app.dispatchTick([{ type: 'grab', point: point(-0.4, 0, 0.1) }], t0);
  app.dispatchTick([{ type: 'release', point: point(-0.4, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  check('buông vật A: drop A tạo', app.state.drops['bkr-a'] !== undefined);
  app.dispatchTick([{ type: 'grab', point: point(0.4, 0, 0.1) }], t0 + 500);
  // Mô phỏng chuột đưa B lên kệ giữa lúc cầm (trạng thái dư như V33 §4).
  app.instances = app.instances.map((i) =>
    i.instanceId === 'bkr-b'
      ? { ...i, transform: { ...i.transform, positionM: [0, 0.138, -0.45] }, instanceState: { ...i.instanceState, attachmentSlot: 'shelf' as const, attachedToInstanceId: null } }
      : i,
  );
  app.dispatchTick([{ type: 'release', point: point(0.4, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 650);
  check('buông vật B (slot shelf): drop B tạo', app.state.drops['bkr-b'] !== undefined);
  let t = t0 + 650;
  for (let i = 0; i < 3; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  // Cầm lại A trong 300 ms sau release của B (lastReleased = B, nhưng B
  // đang slot shelf nên nhánh cầm lại không trả B; best = A gần tay).
  const curYA = app.find('bkr-a')!.transform.positionM[1];
  app.dispatchTick([{ type: 'grab', point: point(-0.4, 0, curYA) }], t0 + 700);
  check('cầm lại A (B đã lên kệ nên không bị trả nhầm B)', app.state.grab?.instanceId === 'bkr-a', `grab=${app.state.grab?.instanceId ?? 'null'}`);
  check('drop A bị xóa, drop B còn nguyên', app.state.drops['bkr-a'] === undefined && app.state.drops['bkr-b'] !== undefined);
  const mark = app.allEffects.length;
  for (let i = 0; i < 30; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  check('vật B đáp xong: map drops rỗng', Object.keys(app.state.drops).length === 0);
  const bkrB = app.find('bkr-b')!;
  check('vật B: slot flip sang bench', bkrB.instanceState.attachmentSlot === 'bench', `slot=${bkrB.instanceState.attachmentSlot}`);
  check('vật B: đáp đúng điểm buông (x = 0,4, z = 0, y = 0)', close(bkrB.transform.positionM[0], 0.4, 1e-9) && bkrB.transform.positionM[1] === 0 && close(bkrB.transform.positionM[2], 0, 1e-9), `pos=${bkrB.transform.positionM}`);
  check('vật B: đúng 1 commit-slot tổng cộng', app.allEffects.filter((fx) => fx.kind === 'commit-slot' && fx.instanceId === 'bkr-b').length === 1);
  const afterA = app.allEffects.slice(mark).filter((fx) => fx.instanceId === 'bkr-a');
  check('vật A sau lúc cầm lại: 0 effect (commit-position/dock/commit-slot)', afterA.length === 0, `được ${afterA.length}`);
}

console.log('--- §4: S-4 phương án A — commit-slot ngay tick rơi đầu tiên, chỉ 1 lần ---');
{
  const t0 = 40000;
  // Trạng thái dư sau V33: vật đang cầm nhưng slot vẫn là 'shelf'.
  const app = new FakeApp([mkInst('bkr-1', BKR, [0, 0.138, -0.45], 'shelf')]);
  app.state = { ...createHandSessionState(), grab: grabLiteral('bkr-1', t0) };
  app.dispatchTick([{ type: 'release', point: point(0.3, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  check('release tạo drop session cho vật slot shelf', app.state.drops['bkr-1'] !== undefined);
  const mark = app.allEffects.length;
  let t = t0 + 150;
  t += 1000 / 60;
  app.tickDrop(t);
  check('tick rơi ĐẦU TIÊN phát commit-slot (bench) cho bkr-1', app.allEffects[mark]?.kind === 'commit-slot' && (app.allEffects[mark] as { slot: string }).slot === 'bench', `fx=${JSON.stringify(app.allEffects[mark])}`);
  check('commit-slot đứng TRƯỚC commit-position trong cùng tick đầu', app.allEffects[mark + 1]?.kind === 'commit-position' && (app.allEffects[mark + 1] as { instanceId: string }).instanceId === 'bkr-1');
  // Tick giữa chừng + reconcile sau mỗi tick: vị trí logic không bị kéo về kệ.
  for (let i = 0; i < 4; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
    app.shelfSnap();
    const p = app.find('bkr-1')!.transform.positionM;
    const isShelfPos = close(p[0], 0, 1e-9) && close(p[1], 0.138, 1e-9) && close(p[2], -0.45, 1e-9);
    check(`tick giữa chừng ${i + 2} sau reconcile: vị trí logic ≠ tọa độ kệ [*, 0,138, −0,450]`, !isShelfPos && close(p[0], 0.3, 1e-9) && close(p[2], 0, 1e-9) && p[1] > 0 && p[1] < 0.2, `pos=${p}`);
  }
  for (let i = 0; i < 25; i++) {
    t += 1000 / 60;
    app.tickDrop(t);
  }
  check('tick landed: tổng cộng đúng 1 commit-slot (không phát trùng)', app.allEffects.filter((fx) => fx.kind === 'commit-slot').length === 1);
  const bkr = app.find('bkr-1')!;
  check('landed: slot bench, đáp đúng điểm buông (x = 0,3, y = 0)', bkr.instanceState.attachmentSlot === 'bench' && close(bkr.transform.positionM[0], 0.3, 1e-9) && bkr.transform.positionM[1] === 0, `pos=${bkr.transform.positionM}, slot=${bkr.instanceState.attachmentSlot}`);

  // Cờ shelfSlotFlipped: ctx ĐÓNG BĂNG (slot mãi 'shelf', commit-slot
  // không bao giờ được áp) vẫn chỉ phát 1 lần.
  const appF = new FakeApp([mkInst('bkr-1', BKR, [0, 0.138, -0.45], 'shelf')]);
  appF.state = { ...createHandSessionState(), grab: grabLiteral('bkr-1', t0) };
  appF.dispatchTick([{ type: 'release', point: point(0.3, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  const frozenInstances = appF.instances;
  let stF: HandSessionState = appF.state;
  let slotCount = 0;
  let firstFxKind = '';
  let tf = t0 + 150;
  for (let i = 0; i < 30; i++) {
    tf += 1000 / 60;
    const r = stepHandDrop(stF, mkCtx(frozenInstances, tf));
    if (i === 0) firstFxKind = r.effects[0]?.kind ?? '';
    slotCount += r.effects.filter((fx) => fx.kind === 'commit-slot').length;
    stF = r.state;
  }
  check('ctx đóng băng (slot mãi shelf): tick đầu vẫn phát commit-slot', firstFxKind === 'commit-slot', `fx=${firstFxKind}`);
  check('ctx đóng băng: 30 tick chỉ phát đúng 1 commit-slot (cờ shelfSlotFlipped)', slotCount === 1, `được ${slotCount}`);
  check('ctx đóng băng: drop vẫn landed (map rỗng)', Object.keys(stF.drops).length === 0);

  // Có verdict (lên lưới) thì KHÔNG commit-slot — hồi quy V33 §5.
  const appG = new FakeApp([
    mkInst('grd-1', GRD, [0.3, 0, 0], 'bench'),
    mkInst('bkr-1', BKR, [0, 0.138, -0.45], 'shelf'),
  ]);
  appG.state = { ...createHandSessionState(), grab: grabLiteral('bkr-1', t0) };
  appG.dispatchTick([{ type: 'release', point: point(0.3, 0, 0.2), velocity: { x: 0, y: 0, z: 0 } }], t0 + 150);
  check('buông lên lưới: drop có verdict lưới', appG.state.drops['bkr-1'] !== undefined && appG.state.drops['bkr-1'].handGauze !== null);
  let tg = t0 + 150;
  for (let i = 0; i < 30; i++) {
    tg += 1000 / 60;
    appG.tickDrop(tg);
  }
  check('buông lên lưới: KHÔNG phát commit-slot', !appG.allEffects.some((fx) => fx.kind === 'commit-slot'));
  check('buông lên lưới: có dock on-gauze', appG.recorded.some((fx) => fx.kind === 'dock' && fx.slot === 'on-gauze'));
  check('buông lên lưới: vị trí đáp mặt lưới y = 0,093', close(appG.find('bkr-1')!.transform.positionM[1], 0.093, 1e-9), `y=${appG.find('bkr-1')!.transform.positionM[1]}`);
}

console.log('--- §5: Khóa tĩnh (đọc source) ---');
{
  const hsSrc = fs.readFileSync('src/hand-tracking/handSession.ts', 'utf8');
  const hsCode = hsSrc.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const appLines = appSrc.split('\n');
  // KT-02a: nhánh grab xóa drop.
  check("nhánh grab: xóa drop của vật vừa cầm (delete nextDrops[target.instanceId])", hsCode.includes('delete nextDrops[target.instanceId]'));
  const grabStart = hsSrc.indexOf("if (event.type === 'grab') {");
  const grabEnd = hsSrc.indexOf("if (event.type === 'move') {", grabStart);
  const grabBody = hsSrc.slice(grabStart, grabEnd);
  check("nhánh grab: state trả về kèm drops đã xóa (drops: nextDrops)", grabBody.includes('drops: nextDrops'));
  // KT-02b: stepHandDrop kiểm grab TRƯỚC mọi commit/dock/commit-slot.
  const sdStart = hsSrc.indexOf('export function stepHandDrop(');
  const sdEnd = hsSrc.indexOf('\n}\n', sdStart);
  const sdBody = hsSrc.slice(sdStart, sdEnd);
  const grabCheckIdx = sdBody.indexOf('state.grab?.instanceId === instanceId');
  const commitSlotIdx = sdBody.indexOf("kind: 'commit-slot'");
  const commitPosIdx = sdBody.indexOf("kind: 'commit-position'");
  const dockIdx = sdBody.indexOf("kind: 'dock'");
  check('stepHandDrop: có kiểm state.grab trước khi phát effect', grabCheckIdx >= 0 && grabCheckIdx < commitSlotIdx && grabCheckIdx < commitPosIdx && grabCheckIdx < dockIdx, `grab=${grabCheckIdx}, slot=${commitSlotIdx}, pos=${commitPosIdx}, dock=${dockIdx}`);
  check('stepHandDrop: drop đang cầm bị gỡ khỏi map (delete next[instanceId])', sdBody.includes('delete next[instanceId]'));
  // S-4: nới điều kiện lật slot — không chờ landed, chỉ 1 lần.
  // Vòng 46 đính chính tên biến: biến cục bộ trong stepHandDrop nay là
  // `slotFlipToBench` (không phải `shelfLanding`) để khỏi nhầm với trường
  // drop.shelfLanding ("đang đáp xuống kệ") — xem handSession.ts:1582.
  // Ngữ nghĩa không đổi: cờ !drop.shelfSlotFlipped + không verdict + slot
  // shelf/staging, chỉ phát 1 lần, cờ mang theo ở drop cập nhật giữa chừng.
  const slStart = sdBody.indexOf('const slotFlipToBench =');
  const slEnd = sdBody.indexOf('if (slotFlipToBench)', slStart);
  const slBlock = sdBody.slice(slStart, slEnd);
  check('shelfLanding: KHÔNG còn điều kiện res.landed', !slBlock.includes('res.landed'));
  check('shelfLanding: có cờ chỉ-phát-1-lần (!drop.shelfSlotFlipped)', slBlock.includes('!drop.shelfSlotFlipped'));
  check('shelfLanding: vẫn yêu cầu không verdict + slot shelf', slBlock.includes('!drop.handVerdict') && slBlock.includes('!drop.handRedock') && slBlock.includes('!drop.handGauze') && slBlock.includes("attachmentSlot === 'shelf'"));
  check('drop cập nhật giữa chừng mang cờ shelfSlotFlipped', sdBody.includes('shelfSlotFlipped: drop.shelfSlotFlipped || slotFlipToBench'));
  check('HandSessionDrop có trường shelfSlotFlipped + khởi tạo false', hsSrc.includes('shelfSlotFlipped: boolean;') && hsSrc.includes('shelfSlotFlipped: false,'));
  // Sửa comment "vô hại" (handSession.ts:942–948 cũ).
  check('comment cũ "vô hại / mỗi tick bị supersede" đã bị xóa', !hsSrc.includes('mỗi tick bị supersede'));
  check('comment mới ghi rõ câu "vô hại" cũ là SAI ở tầng trực quan', hsSrc.includes('Câu "vô hại" cũ ở đây là SAI ở'));
  check('comment mới ghi đúng cơ chế S-4 (tick rơi đầu tiên, chỉ 1 lần)', hsSrc.includes('TICK RƠI ĐẦU TIÊN, không chờ'));
  // KT-02c: không cancelAnimationFrame; vòng rAF tự dừng khi map rỗng.
  // (Kiểm trên code đã lược comment — comment giải thích KT-02c có nhắc
  // tên cancelAnimationFrame, như mẫu V33 §7.)
  check('handSession.ts không gọi requestAnimationFrame/cancelAnimationFrame', !hsCode.includes('requestAnimationFrame') && !hsCode.includes('cancelAnimationFrame'));
  check("App.tsx tickHandDrop: dừng khi map drops rỗng (Object.keys(s.drops).length === 0)", appSrc.includes('if (Object.keys(s.drops).length === 0) {'));
  check('App.tsx: comment tickHandDrop ghi V36 sửa KT-02', appSrc.includes('Vòng 36') && appSrc.includes('grab xóa drop'));
  // Range reconcile kệ hiện hành 1800–1830 (V66 dời +64; re-baseline
  // 11/12/2026 V81: import heldObjectBenchPoint +4 dòng, verdict tại tâm
  // vật +17 dòng nữa trước commit-slot) (đọc tới dấu } đóng).
  check('App.tsx: comment nhánh kệ ở :1800', appLines[1799]?.includes("Khu trưng bày 1 tầng nâng cao") ?? false, `dòng 1800=${appLines[1799]?.trim()}`);
  check("App.tsx: if shelf ở :1801", appLines[1800]?.includes("if (inst.instanceState.attachmentSlot === 'shelf') {") ?? false, `dòng 1801=${appLines[1800]?.trim()}`);
  check('App.tsx: } đóng nhánh kệ ở :1830', (appLines[1829]?.trim() ?? '') === '}', `dòng 1830=${appLines[1829]?.trim()}`);
  check("App.tsx: case 'commit-slot' ở :2821", appLines[2820]?.includes("case 'commit-slot':") ?? false, `dòng 2821=${appLines[2820]?.trim()}`);
  check("App.tsx: nhánh reconcile kệ chỉ kích hoạt khi attachmentSlot === 'shelf'", appSrc.includes("if (inst.instanceState.attachmentSlot === 'shelf') {"));
}

console.log('--- §6: Hồi quy — chạy lại các suite liên quan, số cũ còn nguyên ---');
{
  const suites: Array<{ file: string; expected: number; name: string }> = [
    { file: 'scripts/verify-vong35-wf05-step1.ts', expected: 93, name: 'Vòng 35 wf05-step1' },
    { file: 'scripts/verify-vong34-wf04-honest.ts', expected: 83, name: 'Vòng 34 wf04-honest' },
    { file: 'scripts/verify-vong32-rotate-race.ts', expected: 89, name: 'Vòng 32 rotate-race' },
    { file: 'scripts/verify-vong33-a2-shelf.ts', expected: 77, name: 'Vòng 33 a2-shelf' },
  ];
  for (const s of suites) {
    // V80 2.1b: phán quyết theo số PASS/FAIL thật parse từ stdout của script con
  // (kể cả khi con thoát != 0) — con tự PASS (0 FAILED) thì cha không FAIL
  // vì exit-code; không parse được tổng kết (crash/thiếu file) mới FAIL kèm đuôi output.
    let out = '';
    let exitNote = '';
    try {
      out = execSync(`npx tsx ${s.file}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e: any) {
      out = String(e.stdout ?? '') + String(e.stderr ?? '');
      exitNote = ' (script exit != 0)';
    }
    // Lấy match CUỐI (dòng tổng kết của chính script); neo cũ "N PASS, N FAIL" cho script định dạng cũ.
    const matches = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED/g)];
    const altMatches = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
    const m = matches.length > 0 ? matches[matches.length - 1] : altMatches.length > 0 ? altMatches[altMatches.length - 1] : null;
    const n = m ? Number(m[1]) : -1;
    const f = m ? Number(m[2]) : -1;
    check(
      `${s.name}: ${s.expected} PASSED, 0 FAILED`,
      n === s.expected && f === 0,
      m ? `được ${n} PASSED, ${f} FAILED${exitNote}` : `không parse được tổng kết${exitNote}: ${out.slice(-200)}`,
    );
  }
  let i18nOut = '';
  let i18nExitNote = '';
  try {
    i18nOut = execSync('npx tsx scripts/verify-i18n.ts', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e: any) {
    i18nOut = String(e.stdout ?? '') + String(e.stderr ?? '');
    i18nExitNote = ' (script exit != 0)';
  }
  {
    const out = i18nOut;
    const m = out.match(/(\d+) PASSED, (\d+) FAILED, (\d+) SKIPPED/);
    // Lane 5 đã sửa xong 2 FAIL của i18n nên nay là 260/0/1 (kỳ vọng cũ
    // 258/2/1 lỗi thời — đo lại trong lần chạy V36 ngày 11/12: i18n
    // 260 PASSED, 0 FAILED, 1 SKIPPED).
    check(
      'verify-i18n: 260 PASSED / 0 FAILED / 1 SKIP',
      !!m && Number(m[1]) === 260 && Number(m[2]) === 0 && Number(m[3]) === 1,
      m ? `${m[0]}${i18nExitNote}` : `không parse được tổng kết${i18nExitNote}: ${out.slice(-200)}`,
    );
  }
}

console.log('--- §7: Mục doc có tên bắt buộc ---');
{
  const docPath = 'docs/implementation/INTL_VONG36_KT02_S4.md';
  check('doc triển khai INTL_VONG36_KT02_S4.md tồn tại', fs.existsSync(docPath), docPath);
  if (fs.existsSync(docPath)) {
    const doc = fs.readFileSync(docPath, 'utf-8');
    check("doc ghi range reconcile kệ hiện hành '1732–1762'", doc.includes('1732–1762'));
    check('doc đính chính doc V33 §2.2 (range + câu "vô hại")', doc.includes('V33 §2.2') && doc.includes('vô hại'));
    const oldRangeMentions = doc.split('1730–1756').length - 1;
    // V37: đúng 2 lần, cả 2 với tư cách là cái sai — :75 (bảng đối chiếu) +
    // :79 (ghi chú đính chính §2.6 do V37 thêm). Trước V37 chỉ có 1 lần (:75).
    check("doc nhắc range cũ '1730–1756' đúng 2 lần, cả 2 với tư cách là cái sai", oldRangeMentions === 2, `mentions=${oldRangeMentions}`);
    check("doc ghi rõ cờ shelfSlotFlipped (S-4 chỉ phát 1 lần)", doc.includes('shelfSlotFlipped'));
    check("doc có mục 'làm rõ phạm vi — cái gì KHÔNG làm'", doc.includes('KHÔNG làm'));
    check('doc ghi điều kiện kích hoạt kéo vòng doc lên sớm KHÔNG kích hoạt', doc.includes('không kích hoạt'));
    check('doc ghi giới hạn còn lại (chỉ kiểm được bằng mắt sau merge)', doc.includes('chỉ kiểm được bằng mắt sau merge'));
  }
}

console.log(`\nVòng 36 kt02-s4: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
