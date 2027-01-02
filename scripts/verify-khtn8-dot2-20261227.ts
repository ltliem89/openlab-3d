/** Verify KHTN8 đợt 2 + footer i18n + phReady (27/12/2026).
 * Chạy: npx tsx scripts/verify-khtn8-dot2-20261227.ts */
import { KHTN8_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn8';
import { KHTN8_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn8';
import { EXPERIMENT_WORKFLOWS, phMeterReady } from '../src/experiments/ExperimentWorkflows';
import { buildConceptTask, evaluateConceptTask, CONCEPT_LESSON_IDS, massConservationMissing, stoichiometricMoles, populationDensity } from '../src/domain/conceptCore';
import type { SceneInstance } from '../src/domain/types';
import * as fs from 'node:fs';
let passed=0, failed=0;
const check=(n:string,ok:boolean,d='')=>{ if(ok){passed++;console.log(`  PASS: ${n}${d?` — ${d}`:''}`);} else {failed++;console.log(`  FAIL: ${n}${d?` — ${d}`:''}`);} };
const inst=(assetId:string,state:Record<string,unknown>={},id=''):SceneInstance=>({instanceId:'t-'+assetId+id,assetId,assetVersion:'1',parentZone:'bench-main',transform:{positionM:[0,0,0],rotationRad:[0,0,0],displayScale:[1,1,1]},visible:true,locked:false,labelVisible:false,instanceState:state as SceneInstance['instanceState']});
const guard=(wf:string,step:number,ins:SceneInstance[])=>EXPERIMENT_WORKFLOWS[wf].steps.find(s=>s.stepIndex===step)!.validationGuard(ins);

// 1 footer i18n: khong con short/latex tieng Viet cung trong component
const footer=fs.readFileSync('src/components/student/StudentBottomPanelsRow.tsx','utf-8');
check('footer dung shortKey/latexKey, khong short/latex cung', footer.includes('shortKey') && !/lessonFooter\.(short|latex)\b/.test(footer) && !footer.includes("short: '"));
const vi=fs.readFileSync('src/i18n/vi.ts','utf-8'), en=fs.readFileSync('src/i18n/en.ts','utf-8');
check('key lessonShort/latex wf59-76 du vi/en', [59,61,62,76].every(n=>vi.includes(`wf${n}:`)&&en.includes(`wf${n}:`)));

// 2 phReady
const tubes=[2.9,7,11.5].map(p=>inst('OL3D-EQP-TUB-0001',{samplePh:p},'-'+p));
const phm=(st:Record<string,unknown>)=>inst('OL3D-EQP-PHM-0001',{multimeterMode:'pH',multimeterValue:2.9,...st});
check('phMeterReady chi true khi nhung+hieu chuan', !phMeterReady([phm({})]).ready && !phMeterReady([phm({phElectrodeImmersed:true})]).ready && phMeterReady([phm({phElectrodeImmersed:true,phCalibrated:true})]).ready);
check('WF-15 s3 chua nhung -> fail s3h', guard('WF-15',3,[phm({phCalibrated:true}),...tubes]).reasonKey==='guard.wf15.s3h');
check('WF-15 s3 chua hieu chuan -> fail s3i', guard('WF-15',3,[phm({phElectrodeImmersed:true}),...tubes]).reasonKey==='guard.wf15.s3i');
check('WF-15 s3 du phReady -> pass', guard('WF-15',3,[phm({phElectrodeImmersed:true,phCalibrated:true}),...tubes]).isPassed);
const chemTube=inst('OL3D-EQP-TUB-0001',{chemistryPassed:{'khtn9-bai27-acetic-acid':true}});
check('WF-34 Bai27 chua phReady -> fail du the dung', !guard('WF-34',1,[chemTube,phm({})]).isPassed);
check('WF-34 Bai27 du phReady+the -> pass', guard('WF-34',1,[chemTube,phm({phElectrodeImmersed:true,phCalibrated:true})]).isPassed);

// 3 KHTN8 dot2
const open=KHTN8_LESSON_INDEX.filter(l=>l.workflowRef), locked=KHTN8_LESSON_INDEX.filter(l=>!l.workflowRef);
check('KHTN8 mo 28/47, khoa 19 ghi ly do', open.length===45 && locked.length===2 && locked.every(l=>(l.noteVi??'').length>10), open.map(l=>l.lessonNo).join(','));
check('spec khop 28 bai mo, preset >=3 thiet bi trong mat ban', Object.keys(KHTN8_LESSON_SPECS).length===45 && open.every(l=>KHTN8_LESSON_SPECS[l.lessonId]?.workflowRef===l.workflowRef) && Object.values(KHTN8_LESSON_SPECS).every(s=>s.benchLayout.length>=3&&s.benchLayout.every(b=>Math.abs(b.positionM[0])<=1.2&&Math.abs(b.positionM[1])<=0.4875)));
check('workflow WF-59..76 ton tai', Array.from({length:18},(_,i)=>59+i).every(n=>!!EXPERIMENT_WORKFLOWS[`WF-${n}`]));
// density guard tay tinh: m=66,25g V=24,5cm3 rho=2,70
const bal=inst('OL3D-EQP-BAL-0001',{}), cyl=inst('OL3D-EQP-CYL-0001',{baseLiquidLevelMl:50,liquidLevelMl:74.5});
const onPan=inst('OL3D-EQP-SLD-0001',{attachedToInstanceId:bal.instanceId,attachmentSlot:'balance-pan',densityMeasuredMassG:66.25});
const inCyl=inst('OL3D-EQP-SLD-0001',{attachedToInstanceId:cyl.instanceId,attachmentSlot:'inside-vessel',densityMeasuredMassG:66.25,densityDisplacedVolumeCm3:24.5});
check('WF-59 s1 can m -> pass', guard('WF-59',1,[bal,cyl,onPan]).isPassed);
check('WF-59 s1 chua len dia -> fail', !guard('WF-59',1,[bal,cyl,inst('OL3D-EQP-SLD-0001',{})]).isPassed);
check('WF-59 s2 muc dang 50->74,5 V=24,5 -> pass', guard('WF-59',2,[bal,cyl,inCyl]).isPassed);
const rho=guard('WF-60',3,[bal,cyl,inCyl]);
check('WF-60 s3 rho=66,25/24,5=2,70 g/cm3', rho.isPassed && Math.abs((rho.reasonParams?.p2 as number)-2.7)<0.01, JSON.stringify(rho.reasonParams));
check('WF-60 s3 thieu stamp V -> fail khong bia so', !guard('WF-60',3,[bal,cyl,onPan]).isPassed);
// analog guard
const lamp=inst('OL3D-EQP-SOC-0001',{});
const ama=inst('OL3D-EQP-AMA-0001',{meterWiring:{topology:'series'},analogReadingValue:0.5,analogRangeMax:3,analogOverrange:false});
const vma=inst('OL3D-EQP-VMA-0001',{meterWiring:{topology:'parallel',parallelAcrossInstanceId:lamp.instanceId},analogReadingValue:6,analogRangeMax:15,analogOverrange:false});
check('WF-61 s1 mac dung -> pass', guard('WF-61',1,[ama,vma,lamp]).isPassed);
check('WF-61 s1 ama song song -> fail', !guard('WF-61',1,[inst('OL3D-EQP-AMA-0001',{meterWiring:{topology:'parallel'}}),vma,lamp]).isPassed);
check('WF-61 s2 doc kim I=0,5 U=6 -> pass', guard('WF-61',2,[ama,vma,lamp]).isPassed);
check('WF-61 s2 qua thang -> fail', !guard('WF-61',2,[inst('OL3D-EQP-AMA-0001',{analogOverrange:true,analogReadingValue:3}),vma,lamp]).isPassed);
const dcnn=guard('WF-61',3,[ama,vma,lamp]);
check('WF-61 s3 DCNN 3/30=0,1A 15/30=0,5V', dcnn.isPassed && dcnn.reasonParams?.p1===0.1 && dcnn.reasonParams?.p3===0.5, JSON.stringify(dcnn.reasonParams));
// concept tasks Hoa/Sinh
const khtn8Concept=CONCEPT_LESSON_IDS.filter(id=>id.startsWith('khtn8-'));
check('conceptCore co 15 bai KHTN8 Hoa/Sinh', khtn8Concept.length===32);
check('moi the KHTN8 cham dung khi tra loi dung, sai khi trong', khtn8Concept.every(id=>{const t=buildConceptTask(id,42);return evaluateConceptTask(t,t.expected).passed && !evaluateConceptTask(t,t.expected.map(()=>null)).passed && t.expected.length>=3;}));
check('tay tinh: bao toan 100-56=44g CO2', massConservationMissing(100,56)===44);
check('tay tinh: 0,5 mol O2 -> 1 mol H2O', stoichiometricMoles(0.5,1,2)===1);
check('tay tinh: mat do 200 ca the/50m2=4', populationDensity(200,50)===4);
check('neo KNTT CHUA KIEM CHUNG ca 47 bai', KHTN8_LESSON_INDEX.every(l=>l.anchorNoteVi.includes('CHƯA KIỂM CHỨNG')));
console.log(`\nTong: ${passed} PASS / ${failed} FAIL`);
if(failed>0) process.exit(1);
