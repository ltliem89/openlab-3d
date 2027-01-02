/**
 * Đợt 2 KHTN 9 (27/12/2026): WF-16..19 (Bài 2/3/13/14) + bố trí sẵn
 * thiết bị trên bàn cho 10 bài chạy được. Số ẢO (fixture), tay thật
 * Chưa đo. Chạy: npx tsx scripts/verify-dot2-workflow-khtn9-20261227.ts
 */
import { readFileSync } from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { clampToBench } from '../src/three-runtime/benchMath';
import { mechanicalEnergyFromPhotogate } from '../src/domain/mechanicalEnergy';
import { inductionFromMagnetSpeedCmS } from '../src/domain/inductionCore';
import { DEVICE_CONTROL_PROFILES } from '../src/device-control/DeviceControlProfilesData';
import type { SceneInstance } from '../src/domain/types';

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const inst = (assetId: string, state: Record<string, unknown> = {}, pos: [number, number, number] = [0, 0, 0]): SceneInstance => ({
  instanceId: 'test-' + assetId + '-' + Math.random().toString(36).slice(2, 6),
  assetId, assetVersion: '1.0.0', parentZone: 'bench-main',
  transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  visible: true, locked: false, labelVisible: false,
  instanceState: state as SceneInstance['instanceState'],
});
const guard = (wf: string, step: number, instances: SceneInstance[]) =>
  EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepIndex === step)!.validationGuard(instances);

// --- Lõi năng lượng: số tay tính độc lập ---
// a = 5/7·g·sin8° ≈ 0,975 m/s²; Δt mô hình ≈ 0,534 s; v ≈ 0,936 m/s;
// Wđ = ½·0,033·v² ≈ 14,5 mJ; Δh = 0,75·tan8° ≈ 0,105 m; ΔWt ≈ 34,1 mJ.
const e = mechanicalEnergyFromPhotogate({ deltaTS: 0.534, spacingM: 0.5, gravityMps2: 9.80665 })!;
check('loi nang luong v~0,936', Math.abs(e.velocityAvgMps - 0.936) < 0.005, e.velocityAvgMps.toFixed(3));
check('Wd ~14,5 mJ', Math.abs(e.kineticTranslationalJ * 1000 - 14.5) < 0.3, (e.kineticTranslationalJ * 1000).toFixed(1));
check('dWt ~34,1 mJ, dh ~10,5 cm', Math.abs(e.potentialDropJ * 1000 - 34.1) < 0.3 && Math.abs(e.heightDropM - 0.105) < 0.002);
check('Wd quay = 2/5 Wd tinh tien (cau dac)', Math.abs(e.kineticRotationalJ / e.kineticTranslationalJ - 0.4) < 1e-9);
check('co nang khong tu tang: Wd tong < W tha', e.kineticTotalAvgJ < e.mechanicalAtReleaseJ);
check('deltaT xau -> null', mechanicalEnergyFromPhotogate({ deltaTS: 0, spacingM: 0.5, gravityMps2: 9.80665 }) === null);

// --- WF-16/17 fixture máng + cổng + bi ---
const track = inst('OL3D-EQP-TRK-0001', { photogateBreakTimeS: { A: 0.694, B: 1.228 } }, [0, 0, -0.05]);
const gateA = inst('OL3D-EQP-PHO-0001', { attachmentSlot: 'photogate-notch-A', attachedToInstanceId: track.instanceId }, [-0.2, 0, -0.05]);
const gateB = inst('OL3D-EQP-PHO-0002', { attachmentSlot: 'photogate-notch-B', attachedToInstanceId: track.instanceId }, [0.3, 0, -0.05]);
const ball = inst('OL3D-EQP-SPH-0001', {}, [-0.45, 0, -0.05]);
const bench16 = [track, gateA, gateB, ball];
check('WF-16 s1 bo tri san pass', guard('WF-16', 1, bench16).isPassed);
check('WF-16 s2 deltaT pass', guard('WF-16', 2, bench16).isPassed);
const g16 = guard('WF-16', 3, bench16);
check('WF-16 s3 Wd/dWt pass + reason co so', g16.isPassed && g16.reasonVi.includes('mJ'), g16.reasonVi);
check('WF-17 s3 co nang pass', guard('WF-17', 3, bench16).isPassed);
check('WF-16 s3 ban trong fail', !guard('WF-16', 3, []).isPassed);
const trackNoRun = inst('OL3D-EQP-TRK-0001', {}, [0, 0, -0.05]);
check('WF-17 s3 chua tha fail', !guard('WF-17', 3, [trackNoRun]).isPassed);

// --- WF-18 fixture mạch đèn 6 V, 0,5 A, R bóng 12 Ω ---
const lamp = inst('OL3D-EQP-SOC-0001', { branchVoltageV: 6, branchCurrentA: 0.5, isLampLit: true, bulbResistanceOhms: 12 });
const psu = inst('OL3D-EQP-PSU-0001', {
  isPoweredOn: true,
  wiredCircuit: { isClosed: true, backboneClosed: true, isShortCircuit: false, supplyVoltageV: 6, lampLoopClosed: true, lampLoopSwitchBypassed: false, reasonKey: 'x', reasonParams: {} },
});
const sw = inst('OL3D-EQP-SWT-0001', { isClosed: true });
const amp = inst('OL3D-EQP-AMP-0001', { multimeterMode: 'DCA', multimeterValue: 0.5, meterWiring: { topology: 'series' } });
const volt = inst('OL3D-EQP-VOL-0001', { multimeterMode: 'DCV', multimeterValue: 6, meterWiring: { topology: 'parallel', parallelAcrossInstanceId: lamp.instanceId } });
const bench18 = [psu, sw, amp, lamp, volt];
check('WF-18 s1 mac dong ho pass', guard('WF-18', 1, bench18).isPassed);
check('WF-18 s2 dong K den sang pass', guard('WF-18', 2, bench18).isPassed);
const g18 = guard('WF-18', 3, bench18);
check('WF-18 s3 P=3W A60=180J pass', g18.isPassed && g18.reasonVi.includes('P = UI = 3 W') && g18.reasonVi.includes('180 J'), g18.reasonVi);
check('WF-18 s3 ban trong fail', !guard('WF-18', 3, []).isPassed);

// --- Lõi cảm ứng một nguồn + WF-19 ---
check('induction v=0 E=0 led off', inductionFromMagnetSpeedCmS(0).emfV === 0 && inductionFromMagnetSpeedCmS(0).led === 'off');
check('induction v=50 E=-2V led red', Math.abs(inductionFromMagnetSpeedCmS(50).emfV + 2) < 1e-9 && inductionFromMagnetSpeedCmS(50).led === 'red');
check('induction v=-50 E=+2V led green', Math.abs(inductionFromMagnetSpeedCmS(-50).emfV - 2) < 1e-9 && inductionFromMagnetSpeedCmS(-50).led === 'green');
check('induction v=20 E=-0,8V led off (duoi nguong)', inductionFromMagnetSpeedCmS(20).led === 'off');
const coilOut = DEVICE_CONTROL_PROFILES['OL3D-EQP-COIL-0001'].evaluateOutputs!({ magnetSpeedCmS: 50 });
check('profile cuon day mot nguon -2000 mV', coilOut.inducedVoltageMv === -2000, String(coilOut.inducedVoltageMv));
const galv = inst('OL3D-EQP-GLV-0001');
check('WF-19 s1 dung yen pass', guard('WF-19', 1, [inst('OL3D-EQP-COIL-0001', { magnetSpeedCmS: 0 }), galv]).isPassed);
check('WF-19 s1 dang chuyen dong fail', !guard('WF-19', 1, [inst('OL3D-EQP-COIL-0001', { magnetSpeedCmS: 45 }), galv]).isPassed);
check('WF-19 s2 dua vao 45 pass', guard('WF-19', 2, [inst('OL3D-EQP-COIL-0001', { magnetSpeedCmS: 45 })]).isPassed);
check('WF-19 s2 dua vao cham 20 fail', !guard('WF-19', 2, [inst('OL3D-EQP-COIL-0001', { magnetSpeedCmS: 20 })]).isPassed);
check('WF-19 s3 rut ra -45 pass', guard('WF-19', 3, [inst('OL3D-EQP-COIL-0001', { magnetSpeedCmS: -45 })]).isPassed);
check('WF-19 s3 chua rut fail', !guard('WF-19', 3, [inst('OL3D-EQP-COIL-0001', { magnetSpeedCmS: 45 })]).isPassed);

// --- Bố trí sẵn 10 bài ---
const assets = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
check('26 spec deu co benchLayout (Hoa dot 5: ong nghiem + the keo tha)', Object.values(KHTN9_LESSON_SPECS).every((s) => s.benchLayout.length >= 1));
check('mo khoa 2,3,13,14 WF-16..19 (dot 3B mo them 1,4,7,10)',
  [2, 3, 13, 14].map((n) => KHTN9_LESSON_INDEX.find((l) => l.lessonNo === n)?.workflowRef).join(',') === 'WF-16,WF-17,WF-18,WF-19'
  && [1, 4, 7, 10].map((n) => KHTN9_LESSON_INDEX.find((l) => l.lessonNo === n)?.workflowRef).join(',') === 'WF-20,WF-23,WF-21,WF-22');
let layoutBad: string[] = [];
const ALLOWED_OVERLAP = new Set(['inclined-track|photogate-sensor', 'inclined-track|solid-sphere',
  'optical-bench|optical-lamp', 'frosted-f-object|optical-bench', 'optical-bench|optical-lens', 'optical-bench|optical-screen']);
for (const spec of Object.values(KHTN9_LESSON_SPECS)) {
  for (const item of spec.benchLayout) {
    const asset = assets.get(item.assetId);
    if (!asset) { layoutBad.push(`${spec.lessonId} thieu asset ${item.assetId}`); continue; }
    if (asset.geometry.proceduralArchetype !== item.archetype) layoutBad.push(`${spec.lessonId} archetype lech ${item.assetId}`);
    if (!spec.equipmentArchetypes.includes(item.archetype)) layoutBad.push(`${spec.lessonId} archetype khong khai ${item.archetype}`);
    const [cx, cz] = clampToBench({ positionM: [item.positionM[0], 0, item.positionM[1]], bboxM: asset.geometry.boundingBoxM });
    if (Math.abs(cx - item.positionM[0]) > 0.001 || Math.abs(cz - item.positionM[1]) > 0.001) {
      layoutBad.push(`${spec.lessonId} ${item.assetId} ngoai bien ban (${item.positionM} -> ${cx},${cz})`);
    }
    if (item.attach && !spec.benchLayout.some((b) => b.assetId === item.attach!.toAssetId)) {
      layoutBad.push(`${spec.lessonId} attach dich khong trong layout`);
    }
  }
  for (let i = 0; i < spec.benchLayout.length; i++) for (let j = i + 1; j < spec.benchLayout.length; j++) {
    const a = spec.benchLayout[i], b = spec.benchLayout[j];
    const aa = assets.get(a.assetId), bb = assets.get(b.assetId);
    if (!aa || !bb) continue;
    const overlapX = Math.abs(a.positionM[0] - b.positionM[0]) < (aa.geometry.boundingBoxM.width + bb.geometry.boundingBoxM.width) / 2;
    const overlapZ = Math.abs(a.positionM[1] - b.positionM[1]) < (aa.geometry.boundingBoxM.depth + bb.geometry.boundingBoxM.depth) / 2;
    const key = [a.archetype, b.archetype].sort().join('|');
    if (overlapX && overlapZ && !ALLOWED_OVERLAP.has(key)) layoutBad.push(`${spec.lessonId} chong lan ${a.assetId} x ${b.assetId}`);
  }
}
check('layout 10 bai: asset that, trong bien ban, khong chong lan ngoai y muon', layoutBad.length === 0, layoutBad.join('; '));

// --- Nối dây App/modal ---
const app = readFileSync('src/App.tsx', 'utf8');
const modal = readFileSync('src/components/modals/LessonPickerModal.tsx', 'utf8');
check('App loader thay bo ban + xoa day + giu ke',
  app.includes('handleLoadLessonBench') && app.includes('circuitWires: []')
  && app.includes("attachmentSlot === 'shelf'") && app.includes('{ silent: true }'));
check('App gan attach cong quang + phat start-workflow',
  app.includes('attachedToInstanceId: target.instanceId') && app.includes('workflowId: spec.workflowRef'));
check('modal xac nhan thay bo thiet bi khi ban co do',
  modal.includes('benchHasEquipment') && modal.includes('Thay bộ thiết bị') && modal.includes('onSelectLesson'));
check('App khong import lessonSpecs tinh', !app.includes('lessonSpecsKhtn9'));

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
