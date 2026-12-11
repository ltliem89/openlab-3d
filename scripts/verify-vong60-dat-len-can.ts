/**
 * Vòng 60 — Đặt chính xác lên cân + khu vực chờ + vòng snap/tách đĩa ma
 * + highlight ứng cử + log sai số Z.
 * Gói: V60-GOI-CODE-sua-QD56.md (ĐẠT 0 lỗi) §5.1; kế hoạch
 * KE-HOACH-CODE-V60.md + phụ lục QĐ-56 (ĐẠT 0 lỗi) B1–B8; lệnh code
 * 22:28 09/12 (user duyệt Q2 giữ góc trước-phải + duyệt code V60).
 *
 * §1 Guard WF-01 b.1/b.2/b.3 trên nền V68 (B7 — V60 không sửa guard).
 * §2 Redock + đáp khay chờ + log Z + luật chọn ứng cử (B1/B5/B6, hàm thật).
 * §3 Vòng snap + đĩa ma + hint + vòng ứng cử (B3/B4/B5 — assert tĩnh trên
 *    nguồn viewport + hằng số thật; không DOM).
 * §4 Khu vực chờ (B1/B2): hằng số, kẹp biên khay, slot, i18n, khung.
 * §5 Chunk 2 ngăn + i18n (B8): chunk chính < 1.048.576 B đo SIZE dist.
 *
 * Chưa đo ở script này (ghi rõ): tay thật M3-scale/M5g (§3 kế hoạch,
 * buổi đo thật); verify-vong56-sua-xoay-khung-nhin.ts vắng trên cây A
 * (master cấp/chạy 75/0 trên cây master); tần suất cursorSeq + khung hình
 * thật của vòng snap (chưa đo).
 *
 * Chạy: npx vite build && npx tsx scripts/verify-vong60-dat-len-can.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { SceneInstance } from '../src/domain/types';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import {
  BENCH_LIMIT_X_M,
  BENCH_LIMIT_Z_M,
  clampToBench,
  clampToStagingTray,
  isStagingZoneM,
  STAGING_X_MAX_M,
  STAGING_X_MIN_M,
  STAGING_Z_MAX_M,
  STAGING_Z_MIN_M,
} from '../src/three-runtime/benchMath';
import {
  applyHandEvent,
  applySlotPatch,
  computeHandDropZErrorLog,
  createHandSessionState,
  findNearestHandTarget,
  stepHandDrop,
} from '../src/hand-tracking/handSession';
import type { HandSessionContext, HandSessionState } from '../src/hand-tracking/handSession';
import {
  checkHandRedock,
  HAND_REDOCK_CYLINDER_MAX_DIM_MM,
  HAND_REDOCK_PAN_OFFSET_M,
  handRedockLandingYM,
} from '../src/hand-tracking/handRedockCheck';
import type { HandRedockInput } from '../src/hand-tracking/handRedockCheck';
import { HAND_DROP_GHOST_MS } from '../src/hand-tracking/handMath';
import { compass8Vi, EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';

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
function mk(
  assetId: string,
  pos: [number, number, number],
  state: Record<string, unknown> = {},
): SceneInstance {
  seq++;
  return {
    instanceId: `inst-v60-${seq}`,
    assetId,
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: { attachmentSlot: 'bench', ...state },
  } as SceneInstance;
}

const BAL = 'OL3D-EQP-BAL-0001';
const BKR = 'OL3D-EQP-BKR-0001';

// ---------------------------------------------------------------- §1
console.log('--- §1: Guard WF-01 b.1/b.2/b.3 trên nền V68 (B7) ---');
{
  const wf01 = EXPERIMENT_WORKFLOWS['WF-01'];
  const s1 = wf01.steps.find((s) => s.stepId === 'WF01-STEP-01')!;
  const s2 = wf01.steps.find((s) => s.stepId === 'WF01-STEP-02')!;
  const s3 = wf01.steps.find((s) => s.stepId === 'WF01-STEP-03')!;
  const balOff = mk(BAL, [0, 0, 0], { isPoweredOn: false });
  const balOn = mk(BAL, [0, 0, 0], { isPoweredOn: true, measuredMassG: 96 });
  const balUndef = mk(BAL, [0, 0, 0], {});
  const psu = mk('OL3D-EQP-PSU-0001', [0.3, 0, 0], { isPoweredOn: true });
  const lamp = mk('OL3D-EQP-ALC-0001', [-0.3, 0, 0], { isPoweredOn: true });

  check(s1.validationGuard([]).reasonKey === 'guard.wf01.s1a', 'b.1: không BAL → fail s1a');
  check(s1.validationGuard([psu]).reasonKey === 'guard.wf01.s1a', 'b.1: PSU có isPoweredOn → fail s1a (chỉ BAL)');
  check(s1.validationGuard([lamp]).reasonKey === 'guard.wf01.s1a', 'b.1: đèn có isPoweredOn → fail s1a');
  check(s1.validationGuard([balOff]).reasonKey === 'guard.wf01.s1b', 'b.1: cân chưa bật → fail s1b');
  check(s1.validationGuard([balUndef]).reasonKey === 'guard.wf01.s1b', 'b.1: isPoweredOn undefined → fail s1b (=== true)');
  const r1c = s1.validationGuard([balOn]);
  check(r1c.isPassed && r1c.reasonKey === 'guard.wf01.s1c', 'b.1: cân đã bật → pass s1c');

  check(s2.validationGuard([]).reasonKey === 'guard.wf01.s2a', 'b.2: không BAL → fail s2a');
  check(s2.validationGuard([balOn]).reasonKey === 'guard.wf01.s2d', 'b.2: thiếu BKR → fail s2d');
  const bkrBench = mk(BKR, [0.4, 0, 0.2], { attachmentSlot: 'bench' });
  const bal50 = mk(BAL, [0, 0, 0], { isPoweredOn: true, measuredMassG: 50 });
  check(
    s2.validationGuard([bal50, bkrBench]).reasonKey === 'guard.wf01.s2e',
    'b.2: cốc trên bàn + rawMass 50 (quả cân trên đĩa) → fail s2e',
  );
  const bkrDocked = mk(BKR, [0, 0.068, -0.02], {
    attachmentSlot: 'balance-pan',
    attachedToInstanceId: balOn.instanceId,
  });
  const r2c = s2.validationGuard([balOn, bkrDocked]);
  check(r2c.isPassed && r2c.reasonKey === 'guard.wf01.s2c', 'b.2: cốc dock đúng đĩa + mass 96 > 10 → pass s2c');
  const balLight = mk(BAL, [0, 0, 0], { isPoweredOn: true, measuredMassG: 10 });
  const bkrDockedLight = mk(BKR, [0, 0.068, -0.02], {
    attachmentSlot: 'balance-pan',
    attachedToInstanceId: balLight.instanceId,
  });
  const rLight = s2.validationGuard([balLight, bkrDockedLight]);
  check(
    !rLight.isPassed && rLight.reasonKey === 'guard.wf01.s2e' && String(rLight.reasonParams.p1).includes('trên đĩa'),
    'b.2: docked + mass ≤ 10 → fail s2e câu phụ',
  );
  const bal2 = mk(BAL, [0.6, 0, 0], { isPoweredOn: true, measuredMassG: 96 });
  const bkrOtherPan = mk(BKR, [0.6, 0.068, -0.02], {
    attachmentSlot: 'balance-pan',
    attachedToInstanceId: bal2.instanceId,
  });
  check(
    s2.validationGuard([balOn, bal2, bkrOtherPan]).reasonKey === 'guard.wf01.s2e',
    'b.2: cốc dock đĩa cân khác (2 BAL) → fail s2e',
  );
  const bkrStaging = mk(BKR, [0.97, 0, 0.31], { attachmentSlot: 'staging', attachedToInstanceId: null });
  check(
    s2.validationGuard([balOn, bkrStaging]).reasonKey === 'guard.wf01.s2e',
    'b.2: cốc ở khu chờ (staging) → fail s2e (khu chờ không tính là dock)',
  );
  check(
    s2.validationGuard([balOn]).reasonKey !== s2.validationGuard([bal50, bkrBench]).reasonKey,
    'b.2: 2 lý do riêng s2d/s2e khác nhau',
  );
  const compassCases: Array<[number, number, string]> = [
    [0, 1, 'phía trước'],
    [1, 1, 'phía trước bên phải'],
    [1, 0, 'bên phải'],
    [1, -1, 'phía sau bên phải'],
    [0, -1, 'phía sau'],
    [-1, -1, 'phía sau bên trái'],
    [-1, 0, 'bên trái'],
    [-1, 1, 'phía trước bên trái'],
  ];
  check(
    compassCases.every(([dx, dz, want]) => compass8Vi(dx, dz) === want),
    'compass8Vi 8/8 fixture',
  );
  const balTare0 = mk(BAL, [0, 0, 0], { isPoweredOn: true, measuredMassG: 96, tareOffsetG: 0 });
  const bkrDockedTare = mk(BKR, [0, 0.068, -0.02], {
    attachmentSlot: 'balance-pan',
    attachedToInstanceId: balTare0.instanceId,
  });
  check(s3.validationGuard([balTare0, bkrDockedTare]).reasonKey === 'guard.wf01.s3b', 'b.3: tareOffset = 0 → fail s3b');
  const balTare96 = mk(BAL, [0, 0, 0], { isPoweredOn: true, measuredMassG: 96, tareOffsetG: 96 });
  const bkrDockedTare96 = mk(BKR, [0, 0.068, -0.02], {
    attachmentSlot: 'balance-pan',
    attachedToInstanceId: balTare96.instanceId,
  });
  const r3c = s3.validationGuard([balTare96, bkrDockedTare96]);
  check(r3c.isPassed && r3c.reasonKey === 'guard.wf01.s3c', 'b.3: tareOffset > 0 → pass s3c (không đổi)');
  const bkrAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === BKR);
  // Re-baseline 11/12/2026: ghi chú 96/116 g đã tách khỏi công thức s2
  // (ExperimentWorkflows.ts, comment V68 F-X2) — công thức chỉ còn
  // $m_{\text{bi}}$, không ghi cứng số khối lượng. Khóa mới: catalog vẫn
  // 96 g VÀ công thức không chứa chữ số nào (không bịa số mẫu).
  check(
    bkrAsset?.scientificProperties.referenceMass?.value === 96 &&
      s2.mathFormulaLatex.includes('text{bi}') &&
      !/\d/.test(s2.mathFormulaLatex),
    'F-X2: referenceMass BKR catalog = 96 g, công thức s2 không ghi cứng số (re-baseline 11/12/2026)',
    `${bkrAsset?.scientificProperties.referenceMass?.value} / ${s2.mathFormulaLatex}`,
  );
}

// ---------------------------------------------------------------- §2
console.log('--- §2: Redock + đáp khay chờ + log Z + luật ứng cử (B1/B5/B6) ---');
{
  const redockInput = (over: Partial<HandRedockInput> = {}): HandRedockInput => ({
    heldInstanceId: 'held-1',
    dropX: 0,
    dropZ: 0,
    heightM: 0.1,
    heldKind: 'equipment',
    heldArchetype: 'beaker-250',
    heldCanSubmerge: false,
    heldBboxWidthMm: 80,
    heldBboxDepthMm: 80,
    targets: [],
    ...over,
  });
  const panTarget = {
    instanceId: 'bal-1',
    archetype: 'electronic-balance',
    x: 0,
    z: 0,
    rotationRadY: 0,
    visible: true,
    shelved: false,
  };
  const vPan = checkHandRedock(redockInput({ dropX: 0, dropZ: -0.02 + 0.164, targets: [panTarget] }));
  check(vPan?.slot === 'balance-pan' && Math.abs(vPan.centreZ - -0.02) < 1e-9, 'Redock: đĩa cân < 0,165 m → verdict, tâm lệch 0,02 m');
  check(
    checkHandRedock(redockInput({ dropX: 0, dropZ: -0.02 + 0.166, targets: [panTarget] })) === null,
    'Redock: đĩa cân ≥ 0,165 m → null (đáp tự do R10)',
  );
  check(HAND_REDOCK_PAN_OFFSET_M === 0.02, 'Redock: tâm đĩa lệch 0,02 m theo góc xoay');
  const vesselTarget = { ...panTarget, instanceId: 'ves-1', archetype: 'beaker-250' };
  const vVessel = checkHandRedock(
    redockInput({ heldArchetype: 'thermometer', heldBboxWidthMm: 10, heldBboxDepthMm: 10, dropX: 0.104, targets: [vesselTarget] }),
  );
  check(vVessel?.slot === 'inside-vessel', 'Redock: bình < 0,105 m → inside-vessel');
  check(
    checkHandRedock(redockInput({ heldArchetype: 'thermometer', dropX: 0.106, targets: [vesselTarget] })) === null,
    'Redock: bình ≥ 0,105 m → null',
  );
  const hookTarget = { ...panTarget, instanceId: 'dyn-1', archetype: 'spring-dynamometer' };
  check(
    checkHandRedock(redockInput({ dropX: 0.104, targets: [hookTarget] }))?.slot === 'dynamometer-hook',
    'Redock: móc < 0,105 m → dynamometer-hook',
  );
  const cylTarget = { ...panTarget, instanceId: 'cyl-1', archetype: 'graduated-cylinder' };
  check(
    checkHandRedock(redockInput({ heldArchetype: 'solid-block', heldBboxWidthMm: 40, heldBboxDepthMm: 20, targets: [cylTarget] })) === null,
    'Redock: kẹp khẩu độ trụ 32/26 mm — vật 40 mm không lọt ống đong',
  );
  check(HAND_REDOCK_CYLINDER_MAX_DIM_MM === 32, 'Redock: HAND_REDOCK_CYLINDER_MAX_DIM_MM = 32');
  check(
    checkHandRedock(redockInput({ targets: [{ ...panTarget, shelved: true }] })) === null,
    'Redock: target trên kệ → không dock',
  );
  check(
    handRedockLandingYM('balance-pan') === 0.068 &&
      handRedockLandingYM('inside-vessel') === 0.016 &&
      handRedockLandingYM('dynamometer-hook') === 0.025,
    'handRedockLandingYM: đĩa 0,068 / bình 0,016 / móc 0,025',
  );
  const redockSrc = fs.readFileSync(path.join(process.cwd(), 'src/hand-tracking/handRedockCheck.ts'), 'utf8');
  check(
    redockSrc.includes("'inside-vessel'") && !/HandRedockSlot[\s\S]{0,200}'staging'/.test(redockSrc),
    "HandRedockSlot không thêm 'staging' (nhánh khay riêng, không phải verdict dock)",
  );

  // Luật chọn ứng cử giống hệt lõi hiện hành (B5/ĐK-3).
  const near = mk('NEAR-1', [0.05, 0, 0]);
  const far = mk('FAR-1', [0.15, 0, 0]);
  const noWf = new Set<string>();
  check(
    findNearestHandTarget([far, near], 0, 0, 0.05, noWf, null, 1000)?.instanceId === near.instanceId,
    'Ứng cử: vật gần hơn trong 0,2 m được chọn',
  );
  const wfFirst = mk('WF-ASSET', [0.1, 0, 0]);
  const nonWfCloser = mk('PLAIN-ASSET', [0.095, 0, 0]);
  check(
    findNearestHandTarget([wfFirst, nonWfCloser], 0, 0, 0.05, new Set(['WF-ASSET']), null, 1000)?.instanceId ===
      wfFirst.instanceId,
    'Ứng cử: hòa < 1 cm ưu tiên vật workflow (tieBreak)',
  );
  check(
    findNearestHandTarget([far, near], 0, 0, 0.05, noWf, { instanceId: far.instanceId, atMs: 900 }, 1000)?.instanceId ===
      far.instanceId,
    'Ứng cử: cầm lại vật vừa buông trong 300 ms (lastReleased)',
  );
  check(findNearestHandTarget([far], 0.6, 0, 0.05, noWf, null, 1000) === null, 'Ứng cử: ngoài bán kính 0,2 m → null');

  // Đáp khay chờ qua reducer thật (grab → release → step tới landed).
  const archOf = (i: SceneInstance) =>
    MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === i.assetId)?.geometry.proceduralArchetype;
  const fpOf = (i: SceneInstance) => {
    const bb = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === i.assetId)?.geometry.boundingBoxM;
    return bb ? { halfX: bb.width / 2, halfZ: bb.depth / 2 } : undefined;
  };
  const getAsset = (id: string) => MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id);
  const runDrop = (
    held: SceneInstance,
    releasePoint: { x: number; z: number; heightM: number },
    over: Partial<HandSessionContext> = {},
  ) => {
    const fixtures = [held];
    const ctx = (o: Partial<HandSessionContext> = {}): HandSessionContext =>
      ({
        instances: fixtures,
        workflowAssetIds: new Set<string>(),
        getAsset,
        gravityMps2: 9.80665,
        nowMs: 1000,
        resolveArchetype: archOf,
        resolveFootprint: fpOf,
        selectedInstanceId: null,
        translateFn: (key: string, params?: Record<string, string | number>) =>
          params?.name ? `${key}:${params.name}` : key,
        displayNameOf: (id: string | null) => id ?? '',
        buttonAnchors: [],
        dropVerdicts: { cylinder: null, redock: null },
        ...o,
      }) as HandSessionContext;
    const g = applyHandEvent(
      createHandSessionState(),
      { type: 'grab', point: { x: held.transform.positionM[0], z: held.transform.positionM[2], heightM: 0.05 } },
      ctx({ nowMs: 1000, ...over }),
    );
    const r = applyHandEvent(
      g.state,
      { type: 'release', point: releasePoint, velocity: { x: 0, y: 0, z: 0 } },
      ctx({ nowMs: 1100, ...over }),
    );
    const drop = r.state.drops[held.instanceId];
    let st: HandSessionState = r.state;
    const effects: Array<{ kind: string; slot?: string; positionM?: [number, number, number] }> = [];
    for (let t = 1150; t < 6000; t += 16) {
      const step = stepHandDrop(st, ctx({ nowMs: t, ...over }));
      st = step.state;
      effects.push(...(step.effects as typeof effects));
      if (Object.keys(st.drops).length === 0) break;
    }
    return { drop, effects, state: st };
  };

  const bkr = mk(BKR, [0, 0, 0]);
  const tray = runDrop(bkr, { x: 0.95, z: 0.3, heightM: 0.1 });
  const bkrHalf = fpOf(bkr)!;
  const wantTarget = clampToStagingTray(0.95, 0.3, bkrHalf);
  check(tray.drop?.stagingLanding === true, 'Khay: buông trong khay không verdict → stagingLanding');
  check(
    tray.drop?.stagingTarget?.[0] === wantTarget[0] && tray.drop?.stagingTarget?.[1] === wantTarget[1],
    'Khay: stagingTarget = kẹp biên khay theo nửa kích thước vật',
    `${tray.drop?.stagingTarget} vs ${wantTarget}`,
  );
  check(
    tray.drop?.landing[0] === wantTarget[0] && tray.drop?.landing[1] === 0 && tray.drop?.landing[2] === wantTarget[1],
    'Khay: landing = điểm khay đã kẹp, mặt bàn',
  );
  check(
    tray.effects.some((e) => e.kind === 'commit-slot' && e.slot === 'staging'),
    "Khay: landed → commit-slot 'staging'",
  );
  const trayPos = tray.effects.filter((e) => e.kind === 'commit-position').pop()?.positionM;
  check(
    !!trayPos && isStagingZoneM(trayPos[0], trayPos[2]),
    'Khay: vị trí đáp cuối nằm trong hình chữ nhật khay',
    `${trayPos}`,
  );
  check(
    tray.drop?.zErrorLog.slot === 'staging' &&
      Math.abs((tray.drop?.zErrorLog.dxM ?? 9) - (0.95 - wantTarget[0])) < 1e-9 &&
      Math.abs((tray.drop?.zErrorLog.dzM ?? 9) - (0.3 - wantTarget[1])) < 1e-9 &&
      // Re-baseline 11/12/2026 (V81): heightM nay là cao độ TÂM VẬT lúc
      // buông (neo cầm: vật y=0, tay chụm 0,05 → tay buông 0,1 thì vật ở
      // 0,05), không còn cao độ điểm tay 0,1 — cùng điểm verdict/đáp như
      // chuột. dx/dz giữ nguyên vì fixture cầm đúng tâm XZ.
      tray.drop?.zErrorLog.heightM === 0.05,
    'Log Z: buông khay → đủ dx/dz/heightM + slot staging',
  );

  const outside = runDrop(mk(BKR, [0, 0, 0]), { x: 0, z: 0, heightM: 0.1 });
  check(outside.drop?.stagingLanding === false, 'Khay: buông ngoài khay → không stagingLanding');
  check(
    !outside.effects.some((e) => e.kind === 'commit-slot' && e.slot === 'staging'),
    "Khay: buông ngoài khay → không commit-slot 'staging'",
  );
  check(outside.drop?.zErrorLog.slot === 'bench', 'Log Z: đáp tự do → slot bench');

  const panVerdict = {
    instanceId: bkr.instanceId,
    slot: 'balance-pan' as const,
    targetInstanceId: 'bal-x',
    centreX: 0.97,
    centreZ: 0.3,
    dropHeightM: 0.1,
  };
  const dockWins = runDrop(mk(BKR, [0, 0, 0]), { x: 0.95, z: 0.3, heightM: 0.1 }, {
    dropVerdicts: { cylinder: null, redock: panVerdict },
  });
  check(dockWins.drop?.stagingLanding === false, 'Khay: verdict dock trong vùng khay → verdict thắng, không staging');
  check(
    dockWins.effects.some((e) => e.kind === 'dock' && e.slot === 'balance-pan'),
    'Khay: verdict dock → dock balance-pan như cũ',
  );
  check(
    dockWins.drop?.zErrorLog.slot === 'balance-pan' &&
      Math.abs((dockWins.drop?.zErrorLog.dxM ?? 9) - (0.95 - 0.97)) < 1e-9,
    'Log Z: dock đĩa cân → dx theo tâm verdict + slot balance-pan',
  );

  const stagedBkr = mk(BKR, [0.97, 0, 0.31], { attachmentSlot: 'staging', attachedToInstanceId: null });
  const leave = runDrop(stagedBkr, { x: 0, z: 0, heightM: 0.1 });
  check(
    leave.effects.some((e) => e.kind === 'commit-slot' && e.slot === 'bench'),
    "Khay: rời khay bằng tay → commit-slot 'bench' (không kẹt staging)",
  );

  const zPure = computeHandDropZErrorLog({ x: 0.5, z: 0.4, heightM: 0.12 }, [0.48, 0.068, 0.38], 'balance-pan');
  check(
    Math.abs(zPure.dxM - 0.02) < 1e-9 && Math.abs(zPure.dzM - 0.02) < 1e-9 && zPure.heightM === 0.12,
    'Log Z: hàm thuần dx/dz/heightM đúng (landing không bị log đổi)',
  );
}

// ---------------------------------------------------------------- §3
console.log('--- §3: Vòng snap + đĩa ma + hint + vòng ứng cử (B3/B4/B5) ---');
{
  const vp = fs.readFileSync(path.join(process.cwd(), 'src/three-runtime/LabViewport3D.tsx'), 'utf8');
  check(vp.includes('scene.add(handGhostDisc)') && !vp.includes('handAvatarGroup.add(handGhostDisc)'), 'Đĩa ma là con trực tiếp của scene');
  check(vp.includes('scene.add(handGhostLine)') && !vp.includes('handAvatarGroup.add(handGhostLine)'), 'Vạch nối là con trực tiếp của scene');
  check(HAND_DROP_GHOST_MS === 1500, 'Đĩa ma sau buông hiện đủ 1,5 s (HAND_DROP_GHOST_MS = 1500, không đổi)');
  check(
    vp.includes('handAvatar.ghostDisc.visible = true') && vp.includes('handAvatar.ghostLine.visible = false'),
    'Sau buông: đĩa hiện, vạch nối ẩn (logic cũ giữ nguyên)',
  );
  const gateIdx = vp.indexOf('hc.cursorSeq !== hc.latencySeqApplied');
  const snapIdx = vp.indexOf('Vòng 60 (B3 vòng snap');
  check(gateIdx >= 0 && snapIdx > gateIdx, 'ĐK-6: khối vòng snap nằm sau cổng cursorSeq');
  const snapBlock = vp.slice(snapIdx, snapIdx + 9000);
  check(snapBlock.includes('hc.cursorSeq !== snapState.seq'), 'ĐK-6: verdict snap chỉ tính lại khi cursorSeq đổi');
  check(snapBlock.includes('checkHandRedock({'), 'B3: gọi trực tiếp checkHandRedock');
  check(!snapBlock.includes("new CustomEvent('openlab:hand-redock-check'"), 'B3: không dispatch hand-redock-check mỗi khung');
  check(!snapBlock.includes('evaluateLabDockingTarget('), 'B3: không gọi evaluateLabDockingTarget cho đường tay');
  check(snapBlock.includes("? 0.069") && snapBlock.includes('handRedockLandingYM(snapState.verdict.slot'), 'B3: cao độ vòng — đĩa cân 0,069, slot khác theo handRedockLandingYM (V75: kèm gateId cho khấc photogate)');
  check(snapBlock.includes('snapState.grace = 2'), 'B3: grace giữ vòng 2 khung sau khi verdict mất');
  check(vp.includes('snapTargetRingRef.current = snapTargetRing'), 'B3: tái dùng đúng mesh snapTargetRingRef con của scene');
  check(vp.includes('layout.handHoldStillHint'), 'B4: hint giữ-yên qua kênh activeDockHint bằng key i18n');
  const hintIdx = vp.indexOf('layout.handHoldStillHint');
  const candNameIdx = vp.indexOf('candidate.customLabel', hintIdx);
  check(hintIdx >= 0 && candNameIdx > hintIdx, 'B4/B5: hint giữ-yên thắng tên vật ứng cử (thứ tự ưu tiên)');
  check(vp.includes('dragStateRef.current.isDragging'), 'B4: chuột đang kéo thì chuột thắng (không ghi hint tay)');
  check(vp.includes('findNearestHandTarget('), 'B5/ĐK-3: highlight tái dùng findNearestHandTarget');
  check(vp.includes("candidateRing.name = 'hand_candidate_ring'") && vp.includes('0xfde047'), 'B5: vòng ứng cử riêng màu vàng nhạt 0xfde047');
  check(
    vp.includes('handCandidateRingRef.current = candidateRing') && vp.includes('selectionRingRef.current = selectionRing'),
    'B5: vòng ứng cử không chiếm selectionRingRef',
  );
  const hsSrc = fs.readFileSync(path.join(process.cwd(), 'src/hand-tracking/handSession.ts'), 'utf8');
  check(!hsSrc.includes('findCandidate'), 'ĐK-3: không viết helper chọn mới trong handSession.ts');
}

// ---------------------------------------------------------------- §4
console.log('--- §4: Khu vực chờ (B1/B2) ---');
{
  check(
    STAGING_X_MIN_M === 0.8 && STAGING_X_MAX_M === 1.15 && STAGING_Z_MIN_M === 0.185 && STAGING_Z_MAX_M === 0.435,
    'Hằng số STAGING_* đúng giá trị Q2 chốt (góc trước-phải)',
  );
  check(
    STAGING_X_MAX_M <= BENCH_LIMIT_X_M && STAGING_Z_MAX_M <= BENCH_LIMIT_Z_M && STAGING_X_MIN_M >= -BENCH_LIMIT_X_M,
    'Hằng số vùng nằm trong giới hạn tâm vật BENCH_LIMIT_*',
  );
  check(isStagingZoneM(0.8, 0.185) && isStagingZoneM(1.15, 0.435) && !isStagingZoneM(0.79, 0.3) && !isStagingZoneM(0.97, 0.44), 'isStagingZoneM: 4 góc trong, ngoài biên ngoài');
  const clamped = clampToStagingTray(1.2, 0.1, { halfX: 0.05, halfZ: 0.05 });
  check(clamped[0] === 1.1 && clamped[1] === 0.235, 'Kẹp biên khay: tâm về [MIN+half, MAX−half]', `${clamped}`);
  const empty = clampToStagingTray(0.97, 0.31, { halfX: 0.06, halfZ: 0.2 });
  check(empty[1] === 0.31 && empty[0] === 0.97, 'Kẹp biên khay: khoảng rỗng (sâu 0,4 > 0,25) → tâm khay theo trục, không kẹp âm', `${empty}`);
  const benchClamp = clampToBench({ positionM: [2, 0, 2], halfExtentM: { halfX: 0.05, halfZ: 0.05 } });
  check(benchClamp[0] === 1.1 && benchClamp[1] === 0.385, 'clampToBench không đổi hành vi (kẹp bàn giữ nguyên)');
  const bkr = mk(BKR, [0.97, 0, 0.31]);
  const patched = applySlotPatch([bkr], bkr.instanceId, 'staging');
  check(
    patched[0].instanceState.attachmentSlot === 'staging' &&
      patched[0].instanceState.attachedToInstanceId === null &&
      patched[0].transform.positionM[0] === 0.97,
    "applySlotPatch 'staging': slot staging + attachedToInstanceId null + giữ vị trí",
  );
  const typesSrc = fs.readFileSync(path.join(process.cwd(), 'src/domain/types.ts'), 'utf8');
  check(typesSrc.includes("| 'staging'"), "types: attachmentSlot có 'staging'");
  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  check(
    (appSrc.match(/'staging'/g) ?? []).length === 1,
    "App: 'staging' chỉ ở kiểu commitHandSlot — reconcile kệ không xếp vật staging",
    `${(appSrc.match(/'staging'/g) ?? []).length}`,
  );
  const vp = fs.readFileSync(path.join(process.cwd(), 'src/three-runtime/LabViewport3D.tsx'), 'utf8');
  check(
    vp.includes("m.name = 'staging_tray_frame'") &&
      vp.includes('mkStrip(stagingW, stripT, stagingCx, STAGING_Z_MIN_M + stripT / 2)') &&
      vp.includes('mkStrip(stripT, stagingD, STAGING_X_MAX_M - stripT / 2, stagingCz)'),
    'Khung khay: 4 dải theo đúng hình chữ nhật STAGING_* (4 góc khớp hằng số)',
  );
  check(
    vp.includes("stagingLabel.name = 'staging_tray_label'") && vp.includes('getStagingLabelTexture'),
    'Nhãn khay: CanvasTexture theo mẫu focal badge, không surface HUD mới',
  );
  check(
    STRINGS_VI.layout.stagingTrayLabel === 'Chờ' && STRINGS_EN.layout.stagingTrayLabel === 'Wait',
    'i18n: key nhãn Chờ đủ vi/en',
  );
  check(
    STRINGS_VI.layout.handHoldStillHint === 'Giữ yên rồi buông' &&
      typeof STRINGS_EN.layout.handHoldStillHint === 'string' &&
      STRINGS_EN.layout.handHoldStillHint.length > 0,
    'i18n: key hint giữ-yên đủ vi/en (vi đúng 17 ký tự gói)',
  );
}

// ---------------------------------------------------------------- §5
console.log('--- §5: Chunk 2 ngăn + i18n (B8) ---');
{
  const distAssets = path.join(process.cwd(), 'dist', 'assets');
  const jsFiles = fs.existsSync(distAssets)
    ? fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'))
    : [];
  const mainFile = jsFiles.find((f) => f.startsWith('index-'));
  check(!!mainFile, 'dist có chunk chính index-*.js (build trước khi chạy script)');
  if (mainFile) {
    const mainSize = fs.statSync(path.join(distAssets, mainFile)).size;
    const totalJs = jsFiles.reduce((sum, f) => sum + fs.statSync(path.join(distAssets, f)).size, 0);
    console.log(`  ℹ️ chunk chính = ${mainSize} B; tổng JS = ${totalJs} B; dư trần cứng = ${1048576 - mainSize} B; dư sau dự trữ 7.750 B = ${1048576 - mainSize - 7750} B`);
    check(mainSize < 1048576, 'Chunk chính < 1.048.576 B (trần cứng — cổng duy nhất, đo SIZE)');
    check(mainSize <= 1030000, 'Ngưỡng cảnh báo 1.030.000 B: chunk chính đã về dưới ngưỡng sau vòng (b) tách catalog sang lazy (tin tốt — không phải FAIL; trần cứng 1.048.576 B giữ nguyên ở check trên)');
  }
  const viKeys = Object.keys(STRINGS_VI.layout);
  const enKeys = new Set(Object.keys(STRINGS_EN.layout));
  check(
    viKeys.includes('stagingTrayLabel') && enKeys.has('stagingTrayLabel') && viKeys.includes('handHoldStillHint') && enKeys.has('handHoldStillHint'),
    'i18n: 2 key V60 đủ vi/en',
  );
  check(
    !STRINGS_VI.layout.stagingTrayLabel.includes('{') && !STRINGS_VI.layout.handHoldStillHint.includes('{'),
    'i18n: key V60 không placeholder lệch vi/en',
  );
}

console.log(`\nV60 verify: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
