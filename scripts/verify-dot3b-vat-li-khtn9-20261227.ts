/**
 * Đợt 3B KHTN 9 (27/12/2026): khép Vật lí Bài 1/4/7/10 (WF-20..23)
 * + bố trí sẵn + sửa hysteresis low nâng lại được. Bài 15/17 dừng
 * ghi rõ thiếu thiết bị. Số ẢO (fixture), tay thật/máy yếu thật
 * Chưa đo. Chạy: npx tsx scripts/verify-dot3b-vat-li-khtn9-20261227.ts
 */
import { readFileSync } from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { clampToBench } from '../src/three-runtime/benchMath';
import { prismRay, prismDispersion, prismMinDeviationDeg } from '../src/domain/prismOptics';
import { magnifierFromObjectDistance } from '../src/domain/magnifierOptics';
import { evaluateLabIntro } from '../src/domain/labIntroCore';
import { workPowerFromPhotogate } from '../src/domain/mechanicalEnergy';
import { decideTier } from '../src/three-runtime/renderQuality';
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

// --- Lõi lăng kính: số tay tính độc lập ---
// n=1,52, A=60°, i1=45°: r1=asin(sin45/1,52)=27,72°, r2=32,28°,
// i2=asin(1,52·sin32,28°)=54,26°, D=45+54,26−60=39,26°.
// Dmin=2·asin(1,52·sin30°)−60=38,93°. i1=30°: r2=40,8°>41,14°? r1=19,2
// r2=40,8, sin i2=1,52·sin40,8=0,993<1 còn tia ló; i1=25° r1=16,1
// r2=43,9 sin i2=1,054>1 phản xạ toàn phần.
const pr = prismRay(45)!;
check('prism i45 D~39,3', Math.abs(pr.deviationDeg! - 39.26) < 0.05, pr.deviationDeg!.toFixed(2));
check('prism r1+r2=A', Math.abs(pr.r1Deg + pr.r2Deg - 60) < 1e-9);
check('prism Dmin~38,93', Math.abs(prismMinDeviationDeg() - 38.93) < 0.05, prismMinDeviationDeg().toFixed(2));
check('prism i25 phan xa toan phan', prismRay(25)!.totalInternalReflection && prismRay(25)!.deviationDeg === null);
const disp = prismDispersion(45);
check('tan sac D do 38,31 < D tim 40,23, xoe ~1,9',
  Math.abs(disp.red!.deviationDeg! - 38.31) < 0.05
  && Math.abs(disp.violet!.deviationDeg! - 40.23) < 0.05
  && Math.abs(disp.spreadDeg! - 1.92) < 0.1,
  `${disp.red!.deviationDeg!.toFixed(2)}/${disp.violet!.deviationDeg!.toFixed(2)}`);
const prmOut = DEVICE_CONTROL_PROFILES['OL3D-EQP-PRM-0001'].evaluateOutputs!({ incidentAngleDeg: 45 });
check('profile lang kinh mot nguon D=39,3 (bo cong thuc gia 50,3)', prmOut.deviationAngleDeg === 39.3, String(prmOut.deviationAngleDeg));

// --- WF-21 fixture ---
check('WF-21 s1 i45 pass', guard('WF-21', 1, [inst('OL3D-EQP-PRM-0001', { incidentAngleDeg: 45 })]).isPassed);
check('WF-21 s1 i60 fail ngoai khoang do', !guard('WF-21', 1, [inst('OL3D-EQP-PRM-0001', { incidentAngleDeg: 60 })]).isPassed);
check('WF-21 s1 i25 fail phan xa toan phan', !guard('WF-21', 1, [inst('OL3D-EQP-PRM-0001', { incidentAngleDeg: 25 })]).isPassed);
check('WF-21 s2 i50 Dmin pass', guard('WF-21', 2, [inst('OL3D-EQP-PRM-0001', { incidentAngleDeg: 50 })]).isPassed);
check('WF-21 s2 i45 chua cuc tieu fail', !guard('WF-21', 2, [inst('OL3D-EQP-PRM-0001', { incidentAngleDeg: 45 })]).isPassed);
check('WF-21 s3 tan sac pass', guard('WF-21', 3, [inst('OL3D-EQP-PRM-0001', { incidentAngleDeg: 45 })]).isPassed);
check('WF-21 ban trong fail', !guard('WF-21', 1, []).isPassed);

// --- Lõi kính lúp: d=3,5 f=5 → d′=−11,67 k=3,33 G=25/5=5 ---
const mg = magnifierFromObjectDistance(3.5)!;
check('kinh lup d3,5 anh ao -11,7 k3,33 G5',
  Math.abs(mg.virtualImageDistanceCm! + 11.67) < 0.05
  && Math.abs(mg.linearMagnification! - 3.33) < 0.05
  && mg.angularMagnification === 5 && mg.usable);
check('kinh lup d=6 ngoai f khong dung duoc', !magnifierFromObjectDistance(6)!.usable);
const magOut = DEVICE_CONTROL_PROFILES['OL3D-EQP-MAG-0001'].evaluateOutputs!({ targetDistanceCm: 3.5 });
check('profile kinh lup G=5 (khong con ghi k=3,3 vao o G)',
  magOut.angularMagnification === 5 && Math.abs(Number(magOut.virtualImageDistanceCm) + 11.7) < 0.05,
  JSON.stringify(magOut));
check('WF-22 s1 d3,5 pass', guard('WF-22', 1, [inst('OL3D-EQP-MAG-0001', { targetDistanceCm: 3.5 })]).isPassed);
check('WF-22 s1 d6 fail', !guard('WF-22', 1, [inst('OL3D-EQP-MAG-0001', { targetDistanceCm: 6 })]).isPassed);
check('WF-22 s2 G pass', guard('WF-22', 2, [inst('OL3D-EQP-MAG-0001', { targetDistanceCm: 3.5 })]).isPassed);

// --- Bài 1 kéo thả vị trí thật ---
const trayPts = [
  { assetId: 'OL3D-EQP-BAL-0001', xM: -0.2, zM: 0.1 },
  { assetId: 'OL3D-EQP-CYL-0001', xM: -0.1, zM: -0.1 },
  { assetId: 'OL3D-EQP-DYN-0001', xM: 0.1, zM: 0.1 },
  { assetId: 'OL3D-EQP-RUL-0001', xM: 0, zM: -0.15 },
  { assetId: 'OL3D-EQP-THM-0001', xM: 0.25, zM: -0.1 },
  { assetId: 'OL3D-EQP-NAC-0001', xM: -0.8, zM: 0 },
  { assetId: 'OL3D-EQP-ALC-0001', xM: 0.8, zM: 0 },
];
const intro = evaluateLabIntro(trayPts);
check('bai1 du 5 dung cu do trong khay, hoa chat cach 1,6m an toan',
  intro.measuringInTray.length === 5 && intro.chemicalSafe
  && Math.abs(intro.chemicalHeatDistanceM! - 1.6) < 1e-9);
const bench20 = trayPts.map((p) => inst(p.assetId, {}, [p.xM, 0, p.zM]));
check('WF-20 s1 pass', guard('WF-20', 1, bench20).isPassed);
check('WF-20 s2 pass', guard('WF-20', 2, bench20).isPassed);
const bench20Bad = bench20.map((i) => i.assetId === 'OL3D-EQP-NAC-0001'
  ? inst(i.assetId, {}, [0.55, 0, 0]) : i);
check('WF-20 s2 hoa chat sat den con 0,25m fail', !guard('WF-20', 2, bench20Bad).isPassed);
check('WF-20 s1 ban trong fail', !guard('WF-20', 1, []).isPassed);

// --- Bài 4 công/công suất: số tay tính ---
// m=0,033 g=9,80665 θ=8° s=0,50 Δt=0,534:
// F=mg·sin8°=45,0 mN; s dọc máng=0,505 m; A=22,74 mJ; P=42,6 mW.
const w = workPowerFromPhotogate({ deltaTS: 0.534, spacingM: 0.5, gravityMps2: 9.80665 })!;
check('cong F~45,0mN s~0,505 A~22,74mJ P~42,6mW',
  Math.abs(w.forceAlongSlopeN * 1000 - 45.0) < 0.2
  && Math.abs(w.distanceAlongSlopeM - 0.505) < 0.002
  && Math.abs(w.workJ * 1000 - 22.74) < 0.1
  && Math.abs(w.avgPowerW * 1000 - 42.6) < 0.3,
  `A=${(w.workJ * 1000).toFixed(2)}mJ P=${(w.avgPowerW * 1000).toFixed(1)}mW`);
check('cong A = mg.dh khop nhau', Math.abs(w.workJ - 0.033 * 9.80665 * w.heightDropM) < 1e-12);
const track = inst('OL3D-EQP-TRK-0001', { photogateBreakTimeS: { A: 0.694, B: 1.228 } }, [0, 0, -0.05]);
const gateA = inst('OL3D-EQP-PHO-0001', { attachmentSlot: 'photogate-notch-A', attachedToInstanceId: track.instanceId }, [-0.2, 0, -0.05]);
const gateB = inst('OL3D-EQP-PHO-0002', { attachmentSlot: 'photogate-notch-B', attachedToInstanceId: track.instanceId }, [0.3, 0, -0.05]);
const ball = inst('OL3D-EQP-SPH-0001', {}, [-0.45, 0, -0.05]);
const g23 = guard('WF-23', 3, [track, gateA, gateB, ball]);
check('WF-23 s3 A/P pass + reason co so', g23.isPassed && g23.reasonVi.includes('mJ') && g23.reasonVi.includes('mW'), g23.reasonVi);
check('WF-23 s3 chua tha fail', !guard('WF-23', 3, [inst('OL3D-EQP-TRK-0001', {}, [0, 0, -0.05])]).isPassed);

// --- Chỉ mục/spec: 14 bài chạy, 15/17 dừng ghi rõ ---
const byNo = new Map(KHTN9_LESSON_INDEX.map((l) => [l.lessonNo, l]));
check('mo khoa 1,4,7,10 WF-20,23,21,22',
  [1, 4, 7, 10].map((n) => byNo.get(n)?.workflowRef).join(',') === 'WF-20,WF-23,WF-21,WF-22');
check('50 bai chay duoc (mo 15/17/51, khoa Bai 6 P0-1 28/12)',
  KHTN9_LESSON_INDEX.filter((l) => l.workflowRef).map((l) => l.lessonNo).join(',') === '1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51');
check('Bai 15/17 da mo, note ghi thiet bi chua qua cong; Bai 6 khoa',
  byNo.get(15)?.workflowRef === 'WF-214' && byNo.get(15)!.noteVi!.includes('chưa qua cổng')
  && byNo.get(17)?.workflowRef === 'WF-215' && byNo.get(17)!.noteVi!.includes('chưa qua cổng')
  && !byNo.get(6)?.workflowRef && byNo.get(6)!.readiness === 'needs-equipment');
check('spec du 50 khop index + benchLayout',
  Object.keys(KHTN9_LESSON_SPECS).length === 50
  && KHTN9_LESSON_INDEX.filter((l) => l.workflowRef)
    .every((l) => KHTN9_LESSON_SPECS[l.lessonId]?.workflowRef === l.workflowRef
      && KHTN9_LESSON_SPECS[l.lessonId].benchLayout.length >= 1));
const assets = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));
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
      layoutBad.push(`${spec.lessonId} ${item.assetId} ngoai bien ban`);
    }
  }
  for (let a = 0; a < spec.benchLayout.length; a++) {
    for (let b = a + 1; b < spec.benchLayout.length; b++) {
      const A = spec.benchLayout[a], B = spec.benchLayout[b];
      const key = [A.archetype, B.archetype].sort().join('|');
      if (ALLOWED_OVERLAP.has(key)) continue;
      const ba = assets.get(A.assetId)?.geometry.boundingBoxM;
      const bb = assets.get(B.assetId)?.geometry.boundingBoxM;
      if (!ba || !bb) continue;
      const overlapX = Math.abs(A.positionM[0] - B.positionM[0]) < (ba.width + bb.width) / 2;
      const overlapZ = Math.abs(A.positionM[1] - B.positionM[1]) < (ba.depth + bb.depth) / 2;
      if (overlapX && overlapZ) layoutBad.push(`${spec.lessonId} chong lan ${A.assetId}/${B.assetId}`);
    }
  }
}
check('benchLayout 50 bai trong bien ban, khong chong lan', layoutBad.length === 0, layoutBad.join('; '));

// --- Hysteresis low nâng lại được nhờ thời gian vẽ ---
// Low khóa 30 fps: khoảng khung 33 ms nhưng vẽ chỉ 4 ms → cửa sổ
// nhanh, 5 cửa sổ liên tiếp nâng lên medium.
let d = decideTier('low', 33, 0, 0, 4);
for (let k = 0; k < 4; k++) d = decideTier(d.tier, 33, d.slowWindows, d.fastWindows, 4);
check('low khoa 30fps ve re 4ms: 5 cua so nang len medium', d.tier === 'medium' && d.changed);
// Vẽ đắt 20 ms + khung 33 ms → vẫn tính chậm, không nâng.
let d2 = decideTier('low', 33, 0, 0, 20);
for (let k = 0; k < 4; k++) d2 = decideTier(d2.tier, 33, d2.slowWindows, d2.fastWindows, 20);
check('low ve dat 20ms: khong nang oan', d2.tier === 'low');
// Hành vi cũ khi thiếu renderP95: khung 40 ms hai cửa sổ hạ nấc.
let d3 = decideTier('high', 40, 0, 0);
d3 = decideTier(d3.tier, 40, d3.slowWindows, d3.fastWindows);
check('thieu renderP95 giu hanh vi cu ha nac', d3.tier === 'medium');
const vp = readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');
check('viewport do thoi gian ve that truyen decideTier',
  vp.includes('renderTimesMs') && vp.includes('frameP95(renderTimesMs)'));

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
