/**
 * Vòng 73 — Kệ #19: đóng băng slot + double-tap + tầng 2 + phán quyết làn.
 * Gói: V73-GOI-CODE.md (ĐẠT không điều kiện lượt 3) §5.1; kế hoạch code
 * V73-KE-HOACH-CODE (ĐẠT không điều kiện) B1–B7.
 *
 * §0 Freeze thuần (hàm thật shelfSlots): lưới 8 ô; thêm 7/8/9 rồi bớt
 *    về 6 sai số 0; claim trùng → duy nhất; nạp gợi ý kế thừa assetId;
 *    overflow > 16 giữ nguyên vật có ô; JSON round-trip giữ shelfSlotX.
 * §1 Double-tap (B4): bảng trạng thái §1.2 gói.
 * §2 Tầng 2 (B5): chỉ mở khi 8/8; deck Y từ catalog; phân biệt tầng.
 * §3 Làn (B6): benchFreeLanes 3 trạng thái + dải hẹp/none + held.
 * §4 i18n: 4 key đủ vi/en, placeholder khớp.
 * §5 Hồi quy/chunk (B7): chunk chính < 1.048.576 B đo SIZE dist.
 *
 * Chưa đo ở script này (ghi rõ): tay thật M3-* (§4.1 gói, buổi GĐ-E);
 * verify-i18n.ts gốc + verify-vong47 vắng trên cây tuần tự (master cấp).
 *
 * Chạy: npx vite build && npx tsx scripts/verify-vong73-ke-19.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { SceneInstance } from '../src/domain/types';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { INITIAL_DEMO_SCENE } from '../src/data/mockCatalog';
import { SHELF_TIER2_Y_M, SHELF_Y_M } from '../src/three-runtime/benchMath';
import {
  SHELF_GRID_XS,
  assignPopulatedShelfSlots,
  assignShelfSlots,
  nearestFreeShelfSlot,
  shelfSlotKey,
} from '../src/three-runtime/shelfSlots';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import {
  applyHandEvent,
  applySlotPatch,
  createHandSessionState,
  findNearestHandTarget,
  stepHandDrop,
  HAND_SHELF_DOUBLE_TAP_MS,
} from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import { benchFreeLanes, getLastBenchLaneVerdict } from '../src/three-runtime/gauzeSnap';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

let seq = 0;
function mkShelf(assetId: string, x: number, state: Record<string, unknown> = {}): SceneInstance {
  seq++;
  return {
    instanceId: `inst-v73-${seq}`,
    assetId,
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: { positionM: [x, SHELF_Y_M, -0.45], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: { attachmentSlot: 'shelf', ...state },
  } as SceneInstance;
}

// ---------------------------------------------------------------- §0
console.log('--- §0: Đóng băng slot (hàm thuần shelfSlots) ---');
{
  check(SHELF_GRID_XS.length === 8, 'Lưới 8 ô');
  check(
    SHELF_GRID_XS.every((x, i) => Math.abs(x - (-0.56 + i * 0.16)) < 1e-9),
    'Lưới bước 0,16 từ −0,56 tới +0,56',
  );

  // 6 vật mặc định tại vị trí hiển thị cũ −0,40..+0,40 → gán đúng ô đó.
  const six = [-0.4, -0.24, -0.08, 0.08, 0.24, 0.4].map((x, i) => mkShelf(`A${i}`, x));
  const m6 = assignShelfSlots(six);
  check(
    six.every((inst, i) => m6.get(inst.instanceId)?.slotX === [-0.4, -0.24, -0.08, 0.08, 0.24, 0.4][i] && m6.get(inst.instanceId)?.tier === 1),
    '6 vật mặc định gán đúng ô −0,40..+0,40 tầng 1',
  );

  // Freeze: gán rồi ghi claim; thêm 7/8/9 (vật 9 tầng 2) rồi bớt về 6 —
  // slotX 6 vật đầu không đổi ở mọi bước (sai số 0).
  const claimed = six.map((inst) => {
    const a = m6.get(inst.instanceId)!;
    return { ...inst, instanceState: { ...inst.instanceState, shelfSlotX: a.slotX, shelfTier: a.tier } } as SceneInstance;
  });
  const base = new Map(claimed.map((i) => [i.instanceId, i.instanceState.shelfSlotX]));
  const freezeOk = (items: SceneInstance[]) => {
    const m = assignShelfSlots(items);
    return claimed.every((i) => m.get(i.instanceId)?.slotX === base.get(i.instanceId) && m.get(i.instanceId)?.tier === 1);
  };
  const seven = [...claimed, mkShelf('A6', 0.5)];
  check(freezeOk(seven), 'Freeze thêm vật 7: 6 vật đầu sai số 0');
  check(assignShelfSlots(seven).get(seven[6].instanceId)?.slotX === 0.56, 'Vật 7 vào ô trống gần nhất +0,56');
  const eight = [...seven, mkShelf('A7', -0.5)];
  check(freezeOk(eight), 'Freeze thêm vật 8: 6 vật đầu sai số 0');
  check(assignShelfSlots(eight).get(eight[7].instanceId)?.slotX === -0.56, 'Vật 8 vào ô −0,56 (hàng 1 đủ 8/8)');
  const nine = [...eight, mkShelf('A8', 0.1)];
  const m9 = assignShelfSlots(nine);
  check(freezeOk(nine), 'Freeze thêm vật 9: 6 vật đầu sai số 0');
  check(m9.get(nine[8].instanceId)?.tier === 2 && m9.get(nine[8].instanceId)?.slotX === 0.08, 'Vật 9 lên tầng 2 ô gần nhất +0,08');
  check(freezeOk(claimed), 'Freeze bớt về 6: sai số 0');

  // Tầng 2 chỉ mở khi 8/8: 7/8 → vật mới vẫn hàng 1.
  const occ7 = new Set(SHELF_GRID_XS.slice(0, 7).map((x) => shelfSlotKey(1, x)));
  check(nearestFreeShelfSlot(occ7, 0.56)?.tier === 1, '7/8 → vẫn hàng 1');
  const occ8 = new Set(SHELF_GRID_XS.map((x) => shelfSlotKey(1, x)));
  check(nearestFreeShelfSlot(occ8, 0)?.tier === 2, '8/8 → mở tầng 2');
  const occ16 = new Set([...occ8, ...SHELF_GRID_XS.map((x) => shelfSlotKey(2, x))]);
  check(nearestFreeShelfSlot(occ16, 0) === null, '16/16 → null');

  // Claim trùng → vật sau gán lại ô trống gần nhất, duy nhất.
  const dup = [mkShelf('D0', -0.4, { shelfSlotX: -0.4 }), mkShelf('D1', -0.4, { shelfSlotX: -0.4 })];
  const md = assignShelfSlots(dup);
  check(
    md.get(dup[0].instanceId)?.slotX === -0.4 && md.get(dup[1].instanceId)?.slotX === -0.56,
    'Claim trùng → vật sau gán ô trống gần nhất (hòa 0,16 → ô trái −0,56), duy nhất',
  );
  // Claim ngoài lưới → gán tươi.
  const out = [mkShelf('O0', 0.3, { shelfSlotX: 0.3 })];
  check(assignShelfSlots(out).get(out[0].instanceId)?.slotX === 0.24, 'Claim ngoài lưới → gán tươi ô gần nhất');

  // Overflow > 16: vật thừa vắng mặt, vật có ô giữ nguyên.
  const many: SceneInstance[] = [];
  for (let i = 0; i < 17; i++) many.push(mkShelf(`M${i}`, SHELF_GRID_XS[i % 8], i < 16 ? { shelfSlotX: SHELF_GRID_XS[i % 8], shelfTier: i < 8 ? 1 : 2 } : {}));
  const mm = assignShelfSlots(many);
  check(mm.size === 16 && !mm.has(many[16].instanceId), 'Overflow 17 vật: 16 có ô, vật thừa vắng mặt');
  check(
    many.slice(0, 16).every((i) => mm.get(i.instanceId)?.slotX === i.instanceState.shelfSlotX),
    'Overflow: vật có ô giữ nguyên ô',
  );

  // Nạp gợi ý: kế thừa theo assetId (instanceId đổi, ô không đổi);
  // asset mới quét trái→phải; vượt 16 → vắng mặt.
  const prev = [mkShelf('KEEP', 0.24, { shelfSlotX: 0.24 })];
  const pop = assignPopulatedShelfSlots(prev, ['NEW1', 'KEEP', 'NEW2']);
  check(pop.get('KEEP')?.slotX === 0.24, 'Nạp gợi ý: KEEP kế thừa ô +0,24 theo assetId');
  check(pop.get('NEW1')?.slotX === -0.56 && pop.get('NEW2')?.slotX === -0.4, 'Nạp gợi ý: asset mới quét trái→phải');
  const ids17 = Array.from({ length: 17 }, (_, i) => `P${i}`);
  check(assignPopulatedShelfSlots([], ids17).size === 16, 'Nạp gợi ý vượt 16: asset thừa vắng mặt');

  // JSON round-trip giữ shelfSlotX/shelfTier (M0-5).
  const round = JSON.parse(JSON.stringify(claimed[0])) as SceneInstance;
  check(round.instanceState.shelfSlotX === -0.4 && round.instanceState.shelfTier === 1, 'JSON round-trip giữ shelfSlotX/shelfTier');

  // 6 vật mặc định catalog: assignShelfSlots gán đúng ô lưới; sau B2
  // positionM[0] + shelfSlotX ghi sẵn theo lưới (khóa cả hai).
  const defaults = INITIAL_DEMO_SCENE.instances.filter((i) => i.instanceState.attachmentSlot === 'shelf');
  const want = [-0.4, -0.24, -0.08, 0.08, 0.24, 0.4];
  const dm = assignShelfSlots(defaults);
  check(
    defaults.length === 6 && defaults.every((i, k) => dm.get(i.instanceId)?.slotX === want[k]),
    'Catalog: 6 vật mặc định được gán ô −0,40..+0,40',
    `n=${defaults.length}`,
  );
  check(
    defaults.every((i, k) => i.transform.positionM[0] === want[k] && i.instanceState.shelfSlotX === want[k] && i.instanceState.shelfTier === undefined),
    'Catalog (B2): 6 vật mặc định positionM[0] + shelfSlotX theo lưới, shelfTier vắng mặt',
  );
}

// ---------------------------------------------------------------- §2 (M0-2)
console.log('--- §2: Tầng 2 — deck Y từ catalog (M0-2) ---');
{
  let maxH = 0;
  let arg = '';
  for (const a of MOCK_EQUIPMENT_ASSETS) {
    const h = a.geometry?.boundingBoxM?.height;
    if (typeof h !== 'number') continue;
    const s = Number(Math.min(0.52, Math.max(0.28, 0.125 / Math.max(0.05, h))).toFixed(3));
    if (h * s > maxH) {
      maxH = h * s;
      arg = a.assetId;
    }
  }
  check(Math.abs(maxH - 0.1288) < 0.0005, 'M0-2: chiều cao hiển thị lớn nhất 0,1288 m', `${arg} ${maxH.toFixed(4)}`);
  check(
    Math.abs(SHELF_Y_M + maxH + 0.01 - 0.2768) < 0.001 && SHELF_TIER2_Y_M === 0.277,
    'SHELF_TIER2_Y_M = 0,277 khớp catalog (0,138 + max + 0,01)',
  );
  check(SHELF_TIER2_Y_M + maxH < 0.45, 'Đỉnh vật tầng 2 < vách lưng 0,45 m');

  // Phân biệt tầng khi cầm (B3): 2 vật cùng cột 0,08, tầng 1/2.
  const t1 = mkShelf('T1', 0.08, { shelfSlotX: 0.08, shelfTier: 1 });
  const t2 = mkShelf('T2', 0.08, { shelfSlotX: 0.08, shelfTier: 2 });
  t2.transform.positionM = [0.08, SHELF_TIER2_Y_M, -0.45];
  const noWf = new Set<string>();
  const low = findNearestHandTarget([t1, t2], 0.08, -0.45, 0.14, noWf, null, 1000);
  const high = findNearestHandTarget([t1, t2], 0.08, -0.45, 0.28, noWf, null, 1000);
  check(low?.instanceId === t1.instanceId, 'Tay cao 0,14 → lấy vật tầng 1');
  check(high?.instanceId === t2.instanceId, 'Tay cao 0,28 → lấy vật tầng 2');

  // applySlotPatch xóa claim cả 2 chiều (B3).
  const patchedBench = applySlotPatch([t2], t2.instanceId, 'bench');
  const patchedShelf = applySlotPatch([t2], t2.instanceId, 'shelf');
  check(
    patchedBench[0].instanceState.shelfSlotX === undefined && patchedBench[0].instanceState.shelfTier === undefined,
    'applySlotPatch bench: xóa shelfSlotX/shelfTier',
  );
  check(
    patchedShelf[0].instanceState.shelfSlotX === undefined && patchedShelf[0].instanceState.shelfTier === undefined,
    'applySlotPatch shelf: xóa shelfSlotX/shelfTier (reconcile gán tươi)',
  );

  // B5 tĩnh: deck mesh khớp hằng; chuột snap qua nearestFreeShelfSlot;
  // vật con cha tầng 2 ở Y tầng 2 (ternary theo shelfSlotMap trong App).
  const env = fs.readFileSync(path.join(process.cwd(), 'src/three-runtime/LabEnvironmentEngine.ts'), 'utf8');
  check(env.includes('tierDeckLocalYs = [0.135, 0.274]') && env.includes('shelfH = 0.45'), 'B5: deck [0,135, 0,274] + vách lưng 0,45');
  check(Math.abs(0.274 + 0.003 - SHELF_TIER2_Y_M) < 1e-9, 'B5: deck tầng 2 0,274 + 0,003 = SHELF_TIER2_Y_M');
  const vp = fs.readFileSync(path.join(process.cwd(), 'src/three-runtime/LabViewport3D.tsx'), 'utf8');
  check(vp.includes('nearestFreeShelfSlot(occupied, shelfX)') && vp.includes("'vp.d.shelfFull'"), 'B5: chuột đặt kệ snap lưới + hint shelfFull khi đầy');
  check(!vp.includes('Math.abs(shelfX - sx) < 0.095'), 'B5: vòng đẩy 0,095 m cũ đã bỏ');
  const app = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  check(
    (app.match(/shelfSlotMap\.get\(parent\w+\.instanceId\)\?\.tier === 2 \? SHELF_TIER2_Y_M : SHELF_Y_M/g) ?? []).length === 2,
    'B2: vật con trong bình + móc lực kế theo tầng cha (2 ternary)',
  );
}

// ---------------------------------------------------------------- §1
console.log('--- §1: Double-tap #19 (reducer thật) ---');
{
  const archOf = (i: SceneInstance) => MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === i.assetId)?.geometry.proceduralArchetype;
  const fpOf = (i: SceneInstance) => {
    const bb = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === i.assetId)?.geometry.boundingBoxM;
    return bb ? { halfX: bb.width / 2, halfZ: bb.depth / 2 } : undefined;
  };
  const bal = mkShelf('OL3D-EQP-BAL-0001', -0.4, { shelfSlotX: -0.4, shelfTier: 1 });
  const bkr = mkShelf('OL3D-EQP-BKR-0001', 0.24, { shelfSlotX: 0.24, shelfTier: 1 });
  const benchItem = mkShelf('OL3D-EQP-CYL-0001', 0.1);
  benchItem.transform.positionM = [0.1, 0, 0.1];
  benchItem.instanceState = { attachmentSlot: 'bench' };
  const lamp = mkShelf('OL3D-EQP-ALC-0001', -0.3);
  lamp.transform.positionM = [-0.3, 0, -0.3];
  lamp.instanceState = { attachmentSlot: 'bench', isFlameLit: true };
  const fixtures = [bal, bkr, benchItem, lamp];
  const ctx = (over: Partial<HandSessionContext> = {}): HandSessionContext =>
    ({
      instances: fixtures,
      workflowAssetIds: new Set<string>(),
      getAsset: () => undefined,
      gravityMps2: 9.80665,
      nowMs: 1000,
      resolveArchetype: archOf,
      resolveFootprint: fpOf,
      selectedInstanceId: null,
      translateFn: (key: string, params?: Record<string, string | number>) =>
        params?.name ? `${key}:${params.name}` : key,
      displayNameOf: (id: string | null) => id ?? '',
      buttonAnchors: [],
      ...over,
    }) as HandSessionContext;
  const tapShelf = (st: HandSessionState, x: number, nowMs: number, over: Partial<HandSessionContext> = {}) =>
    applyHandEvent(st, { type: 'tap', point: { x, z: -0.45, heightM: 0.14 } }, ctx({ nowMs, ...over }));

  // Tap 1: ghi + chọn, không rơi, không modal.
  const r1 = tapShelf(createHandSessionState(), -0.4, 1000);
  check(r1.effects.some((e) => e.kind === 'select-instance'), 'Tap 1 vật kệ → select-instance');
  check(!r1.effects.some((e) => e.kind === 'dispatch-neural-modal'), 'Tap 1 vật kệ → không modal');
  check(Object.keys(r1.state.drops).length === 0, 'Tap 1 vật kệ → không rơi');
  check(r1.state.lastShelfTap?.instanceId === bal.instanceId, 'Tap 1 → ghi lastShelfTap');

  // Tap 2 trong W: rơi qua reducer (drop có ngay, không effect shelf-drop).
  const r2 = tapShelf(r1.state, -0.4, 1000 + HAND_SHELF_DOUBLE_TAP_MS - 100, { selectedInstanceId: bal.instanceId });
  const drop = r2.state.drops[bal.instanceId];
  check(!!drop && drop.fromShelfDrop === true, 'Tap 2 ≤ W → drop fromShelfDrop trong state.drops ngay sau tap');
  check(!r2.effects.some((e) => (e as { kind: string }).kind === 'shelf-drop'), 'Tap 2 → không effect shelf-drop (đường reducer)');
  check(r2.state.lastShelfTap === null, 'Tap 2 rơi → xóa lastShelfTap (tap 3 không rơi tiếp)');
  check(drop?.handFreeLanding !== null && drop?.shelfLanding === false, 'Shelf-drop: R10 chạy từ (slotX, −0,35), shelfLanding false');
  check(drop?.curX === -0.4 && drop?.curZ === -0.45, 'Shelf-drop: curX/curZ override về vị trí kệ');
  // Đáp tránh lửa đèn: landing không chồng footprint đèn cháy tại (−0,3,−0,3).
  check(
    !!drop && Math.hypot(drop.landing[0] - -0.3, drop.landing[2] - -0.3) > 0.1,
    'Shelf-drop: điểm đáp tránh lửa đèn cháy',
    `landing=${drop?.landing}`,
  );

  // Rơi tới landed: commit-slot bench tick đầu + shelfDropDone đúng 1 lần.
  let st = r2.state;
  let doneCount = 0;
  let slotBench = false;
  for (let t = 1400; t < 4000; t += 50) {
    const step = stepHandDrop(st, ctx({ nowMs: t }));
    st = step.state;
    doneCount += step.effects.filter((e) => e.kind === 'notify' && e.message.startsWith('layout.shelfDropDone')).length;
    slotBench ||= step.effects.some((e) => e.kind === 'commit-slot' && e.slot === 'bench');
    if (Object.keys(st.drops).length === 0) break;
  }
  check(slotBench, 'Shelf-drop: tick rơi đầu lật slot bench (V36)');
  // Tap lúc đang rơi (vật đã lật bench ở tick đầu — mô phỏng bằng slot
  // bench trong ctx): không tạo drop trùng, đi đường bàn.
  const fallingBal = { ...bal, instanceState: { ...bal.instanceState, attachmentSlot: 'bench' as const } };
  const rFall = applyHandEvent(
    r2.state,
    { type: 'tap', point: { x: -0.4, z: -0.45, heightM: 0.14 } },
    ctx({ instances: [fallingBal, bkr, benchItem, lamp], nowMs: 1450 }),
  );
  check(
    Object.keys(rFall.state.drops).length === 1 && rFall.state.drops[bal.instanceId]?.fromShelfDrop === true,
    'Tap lúc đang rơi → không tạo drop trùng',
  );
  check(doneCount === 1, 'Landed → notify shelfDropDone đúng 1 lần', `count=${doneCount}`);
  check(Object.keys(st.drops).length === 0, 'Shelf-drop: vòng rơi kết thúc sau landed');

  // Tap 2 sau W → modal.
  const r3a = tapShelf(createHandSessionState(), -0.4, 1000);
  const r3 = tapShelf(r3a.state, -0.4, 1000 + HAND_SHELF_DOUBLE_TAP_MS + 100, { selectedInstanceId: bal.instanceId });
  check(r3.effects.some((e) => e.kind === 'dispatch-neural-modal'), 'Tap 2 sau W → modal');
  check(Object.keys(r3.state.drops).length === 0, 'Tap 2 sau W → không rơi');

  // Vật bàn: tap 2 → modal như cũ; tap bàn xóa cặp kệ.
  const rb1 = applyHandEvent(createHandSessionState(), { type: 'tap', point: { x: 0.1, z: 0.1, heightM: 0.05 } }, ctx({ nowMs: 1000 }));
  const rb2 = applyHandEvent(rb1.state, { type: 'tap', point: { x: 0.1, z: 0.1, heightM: 0.05 } }, ctx({ nowMs: 1200, selectedInstanceId: benchItem.instanceId }));
  check(rb2.effects.some((e) => e.kind === 'dispatch-neural-modal'), 'Vật bàn tap 2 → modal (không đổi)');
  const rc1 = tapShelf(createHandSessionState(), -0.4, 1000);
  const rc2 = applyHandEvent(rc1.state, { type: 'tap', point: { x: 0.1, z: 0.1, heightM: 0.05 } }, ctx({ nowMs: 1100 }));
  check(rc2.state.lastShelfTap === null, 'Tap vật bàn → xóa lastShelfTap');

  // Xen kẽ 2 vật kệ: tap B ghi đè bản ghi A → không vật nào rơi.
  const rx1 = tapShelf(createHandSessionState(), -0.4, 1000);
  const rx2 = tapShelf(rx1.state, 0.24, 1100);
  check(rx2.state.lastShelfTap?.instanceId === bkr.instanceId && Object.keys(rx2.state.drops).length === 0, 'Xen kẽ A→B: B ghi đè bản ghi, không rơi');
  const rx3 = tapShelf(rx2.state, -0.4, 1200);
  check(Object.keys(rx3.state.drops).length === 0 && rx3.state.lastShelfTap?.instanceId === bal.instanceId, 'Xen kẽ B→A: A tính lại từ tap 1, không rơi');

  // Bàn chật quanh gốc (slotX, −0,35): R10 null → không rơi + crowded.
  const crowd: SceneInstance[] = [bal];
  for (let gx = -0.7; gx <= 0.1; gx += 0.1) {
    for (let gz = -0.45; gz <= -0.15; gz += 0.1) {
      const o = mkShelf('OL3D-EQP-BAL-0001', gx);
      o.transform.positionM = [gx, 0, gz];
      o.instanceState = { attachmentSlot: 'bench' };
      crowd.push(o);
    }
  }
  const cc = (nowMs: number) => ctx({ instances: crowd, nowMs });
  const rcrowd1 = applyHandEvent(createHandSessionState(), { type: 'tap', point: { x: -0.4, z: -0.45, heightM: 0.14 } }, cc(1000));
  const rcrowd2 = applyHandEvent(rcrowd1.state, { type: 'tap', point: { x: -0.4, z: -0.45, heightM: 0.14 } }, cc(1200));
  check(
    Object.keys(rcrowd2.state.drops).length === 0 &&
      rcrowd2.effects.some((e) => e.kind === 'notify' && e.message === 'layout.shelfDropCrowded'),
    'R10 null (bàn chật) → không rơi + notify shelfDropCrowded',
  );

  // Tay buông vùng kệ khi 2 tầng đầy → đáp bàn + shelfFull (B4/B5 nối).
  const full: SceneInstance[] = [];
  for (let i = 0; i < 16; i++) {
    full.push(mkShelf(`F${i}`, SHELF_GRID_XS[i % 8], { shelfSlotX: SHELF_GRID_XS[i % 8], shelfTier: i < 8 ? 1 : 2 }));
  }
  const heldItem = mkShelf('OL3D-EQP-CYL-0001', 0);
  heldItem.transform.positionM = [0, 0.2, -0.45];
  heldItem.instanceState = { attachmentSlot: 'bench' };
  const grabState: HandSessionState = {
    ...createHandSessionState(),
    grab: {
      instanceId: heldItem.instanceId,
      grabOffsetX: 0,
      grabOffsetZ: 0,
      grabHeightM: 0.2,
      startYawRad: 0,
      startIncidentAngleDeg: 0,
      startPoint: { x: 0, z: -0.45, heightM: 0.2 },
      pullAnchor: null,
      pullState: 'free',
      maxPullDistanceM: 0,
      lastCommitMs: 0,
    } as HandSessionState['grab'],
  };
  const rFull = applyHandEvent(
    grabState,
    { type: 'place', point: { x: 0, z: -0.45, heightM: 0.2 } },
    ctx({ instances: [...full, heldItem], nowMs: 2000 }),
  );
  const fullDrop = rFull.state.drops[heldItem.instanceId];
  check(
    !!fullDrop && fullDrop.shelfFullFallback === true && fullDrop.shelfLanding === false &&
      rFull.effects.some((e) => e.kind === 'notify' && e.message === 'layout.shelfFull'),
    'Buông vùng kệ khi 16/16 → đáp bàn + notify shelfFull',
  );
}

// ---------------------------------------------------------------- §3
console.log('--- §3: Phán quyết làn photogate (benchFreeLanes thật) ---');
{
  const archOf = (i: SceneInstance) => MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === i.assetId)?.geometry.proceduralArchetype;
  const fpOf = (i: SceneInstance) => {
    const bb = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === i.assetId)?.geometry.boundingBoxM;
    return bb ? { halfX: bb.width / 2, halfZ: bb.depth / 2 } : undefined;
  };
  const mkBench = (assetId: string, x: number, z: number) => {
    const inst = mkShelf(assetId, x);
    inst.transform.positionM = [x, 0, z];
    inst.instanceState = { attachmentSlot: 'bench' };
    return inst;
  };
  // (a) Bàn trống (6 vật trên kệ).
  const va = benchFreeLanes(INITIAL_DEMO_SCENE.instances, fpOf, archOf);
  check(va.verdict === 'lane' && Math.abs(va.longestM - 2.3) < 1e-9, 'Làn (a) mở app: CÓ LÀN 2,30 m', `${va.verdict} ${va.longestM}`);
  // (b) Sau buổi WF-11: cụm tại zone-glassware [0,05, 0,02].
  const wb = [
    mkBench('OL3D-EQP-STD-0001', 0.05, 0.02),
    mkBench('OL3D-EQP-GRD-0001', 0.05, 0.02),
    mkBench('OL3D-EQP-BKR-0001', 0.05, 0.02),
    mkBench('OL3D-EQP-ALC-0001', 0.05, 0.02),
    mkBench('OL3D-EQP-THM-0001', 0.05, 0.02),
  ];
  const vb = benchFreeLanes(wb, fpOf, archOf);
  check(vb.verdict === 'lane' && Math.abs(vb.longestM - 2.3) < 1e-9, 'Làn (b) sau WF-11: CÓ LÀN 2,30 m', `${vb.verdict} ${vb.longestM} z=${vb.laneZM}`);
  // (c) Bàn đầy theo fixture gói §1.4.
  const wc = [
    mkBench('OL3D-EQP-BAL-0001', -0.36, 0.02),
    mkBench('OL3D-EQP-BKR-0001', 0.05, 0.02),
    mkBench('OL3D-EQP-CYL-0001', 0.2, 0.02),
    mkBench('OL3D-EQP-OVF-0001', -0.1, 0.02),
    mkBench('OL3D-EQP-SLD-0001', 0.36, 0.14),
    mkBench('OL3D-EQP-WDP-1000', -0.2, 0.14),
    mkBench('OL3D-EQP-PSU-0001', -0.55, 0.14),
  ];
  const vc = benchFreeLanes(wc, fpOf, archOf);
  check(vc.verdict === 'lane' && Math.abs(vc.longestM - 2.3) < 1e-9, 'Làn (c) bàn đầy: CÓ LÀN 2,30 m', `${vc.verdict} ${vc.longestM} z=${vc.laneZM}`);
  // Hẹp/none bằng fixture tổng hợp: chặn X mọi dải Z.
  const wall = (free: number) => {
    const half = (2.3 - free) / 4;
    return [
      mkBench('OL3D-EQP-BAL-0001', -1.15 + half, 0),
      mkBench('OL3D-EQP-BAL-0001', 1.15 - half, 0),
    ];
  };
  const fpWall = (free: number) => () => ({ halfX: (2.3 - free) / 4 - 0.02, halfZ: 0.5 });
  const vn = benchFreeLanes(wall(0.9), fpWall(0.9), archOf);
  check(vn.verdict === 'narrow' && Math.abs(vn.longestM - 0.9) < 1e-6, 'Làn hẹp: đoạn 0,90 m → narrow', `${vn.verdict} ${vn.longestM}`);
  const vo = benchFreeLanes(wall(0.7), fpWall(0.7), archOf);
  check(vo.verdict === 'none' && Math.abs(vo.longestM - 0.7) < 1e-6, 'Không làn: đoạn 0,70 m → none', `${vo.verdict} ${vo.longestM}`);
  // lengthM tùy chọn (P2-02): dải phán quyết theo L yêu cầu, mặc định 1,00.
  const vL85 = benchFreeLanes(wall(0.9), fpWall(0.9), archOf, { lengthM: 0.85 });
  check(vL85.verdict === 'lane' && Math.abs(vL85.longestM - 0.9) < 1e-6, 'lengthM=0,85: đoạn 0,90 m → lane', `${vL85.verdict} ${vL85.longestM}`);
  const vL12 = benchFreeLanes(wall(0.9), fpWall(0.9), archOf, { lengthM: 1.2 });
  check(vL12.verdict === 'none' && Math.abs(vL12.longestM - 0.9) < 1e-6, 'lengthM=1,20: đoạn 0,90 m → none', `${vL12.verdict} ${vL12.longestM}`);
  // Resolver-driven: đổi bbox fixture → verdict đổi theo (không hardcode).
  const vBig = benchFreeLanes(wall(0.9), () => ({ halfX: 0.6, halfZ: 0.5 }), archOf);
  check(vBig.verdict === 'none' && vBig.longestM < vn.longestM, 'Footprint qua resolver: bbox lớn hơn → đoạn trống ngắn hơn');
  // Vật cầm trong làn không đổi verdict (P2-06): fixture hẹp 0,90 m,
  // vật cầm đặt giữa đoạn trống — tính nó thì đoạn vỡ, loại nó thì giữ 0,90.
  const held = mkBench('OL3D-EQP-BAL-0001', 0, 0);
  const vHeld = benchFreeLanes([...wall(0.9), held], fpWall(0.9), archOf, { heldInstanceId: held.instanceId });
  const vNoHeld = benchFreeLanes([...wall(0.9), held], fpWall(0.9), archOf);
  check(
    Math.abs(vHeld.longestM - 0.9) < 1e-6 && vNoHeld.longestM < 0.9,
    'Vật cầm trong làn: loại khỏi vật cản → verdict không đổi',
    `held=${vHeld.longestM} counted=${vNoHeld.longestM}`,
  );
  // Thiếu resolver → none (không đoán).
  check(benchFreeLanes(wc, undefined, archOf).verdict === 'none', 'Thiếu resolver → none');
  // WF-04 guard gọi hàm + cache cập nhật; verdict không đổi pass/fail.
  const wf04 = EXPERIMENT_WORKFLOWS['WF-04'].steps.find((s) => s.stepId === 'WF04-STEP-01')!;
  const r = wf04.validationGuard(wc, { benchLane: { resolveFootprint: fpOf, resolveArchetype: archOf, heldInstanceId: null } });
  // Vòng 76: guard b.1 viết lại G1–G6 — bench trống nay fail p1a (G1 thiếu
  // máng) thay s1a cũ; ý assert giữ nguyên: verdict làn không đổi pass/fail.
  check(r.isPassed === false && r.reasonKey === 'guard.wf04.p1a', 'WF-04 guard: verdict làn không đổi pass/fail (vẫn fail p1a trung thực — V76)');
  check(getLastBenchLaneVerdict()?.verdict === 'lane', 'WF-04 guard: cache verdict cập nhật (lane)');
}

// ---------------------------------------------------------------- §4
console.log('--- §4: i18n 4 key ---');
{
  const keys: Array<[string, Record<string, unknown>, Record<string, unknown>]> = [
    ['layout.shelfDropDone', STRINGS_VI.layout as never, STRINGS_EN.layout as never],
    ['layout.shelfDropCrowded', STRINGS_VI.layout as never, STRINGS_EN.layout as never],
    ['layout.shelfFull', STRINGS_VI.layout as never, STRINGS_EN.layout as never],
    ['vp.d.shelfFull', (STRINGS_VI.vp as never as { d: Record<string, unknown> }).d, (STRINGS_EN.vp as never as { d: Record<string, unknown> }).d],
  ];
  for (const [full, viT, enT] of keys) {
    const leaf = full.split('.').pop()!;
    const vi = viT[leaf];
    const en = enT[leaf];
    check(typeof vi === 'string' && typeof en === 'string', `${full}: đủ vi/en`);
    const ph = (s: unknown) => (typeof s === 'string' ? [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',') : '?');
    check(ph(vi) === ph(en), `${full}: placeholder khớp`, `vi=${ph(vi)} en=${ph(en)}`);
  }
}

// ---------------------------------------------------------------- §5
console.log('--- §5: Chunk (đo SIZE dist) ---');
{
  const distAssets = path.join(process.cwd(), 'dist/assets');
  if (fs.existsSync(distAssets)) {
    const files = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
    const main = files.find((f) => /^index-.*\.js$/.test(f));
    const mainSize = main ? fs.statSync(path.join(distAssets, main)).size : 0;
    const totalJs = files.reduce((sum, f) => sum + fs.statSync(path.join(distAssets, f)).size, 0);
    console.log(`  ℹ️ chunk chính ${main} = ${mainSize} B; tổng JS = ${totalJs} B (${files.length} file); dư trần cứng = ${1048576 - mainSize} B`);
    check(mainSize > 0 && mainSize < 1_048_576, 'Chunk chính < trần cứng 1.048.576 B', `${mainSize} B`);
  } else {
    console.log('  ℹ️ chưa có dist — chạy vite build trước (chunk chưa đo ở lượt này)');
  }
}

console.log(`\nV73 verify: ${passed} PASS / ${failed} FAIL`);
process.exit(failed === 0 ? 0 : 1);
