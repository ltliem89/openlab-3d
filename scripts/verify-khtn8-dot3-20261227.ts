/** Verify KHTN8 đợt 3 + sửa kiểm định đợt 2 + thiết bị vòng 3. */
import { KHTN8_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn8';
import { KHTN8_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn8';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { buildConceptTask, evaluateConceptTask, CONCEPT_LESSON_IDS, surfacePressurePa, liquidPressurePa, gasMolesRoom } from '../src/domain/conceptCore';
import type { SceneInstance } from '../src/domain/types';
import * as fs from 'node:fs';
let passed=0,failed=0;
const check=(n:string,ok:boolean,d='')=>{if(ok){passed++;console.log(`  PASS: ${n}${d?` — ${d}`:''}`);}else{failed++;console.log(`  FAIL: ${n}${d?` — ${d}`:''}`);}};
const inst=(assetId:string,state:Record<string,unknown>={}):SceneInstance=>({instanceId:'t-'+assetId,assetId,assetVersion:'1',parentZone:'bench-main',transform:{positionM:[0,0,0],rotationRad:[0,0,0],displayScale:[1,1,1]},visible:true,locked:false,labelVisible:false,instanceState:state as SceneInstance['instanceState']});
const open=KHTN8_LESSON_INDEX.filter(l=>l.workflowRef),locked=KHTN8_LESSON_INDEX.filter(l=>!l.workflowRef);
check('KHTN8 mo 45/47, khoa 20/27 ghi ly do',open.length===45&&locked.length===2&&locked.map(l=>l.lessonNo).join(',')==='20,27'&&locked.every(l=>(l.noteVi??'').length>10),open.map(l=>l.lessonNo).join(','));
check('spec khop 45 bai, preset trong mat ban',Object.keys(KHTN8_LESSON_SPECS).length===45&&open.every(l=>KHTN8_LESSON_SPECS[l.lessonId]?.workflowRef===l.workflowRef)&&Object.values(KHTN8_LESSON_SPECS).every(s=>s.benchLayout.length>=3&&s.benchLayout.every(b=>Math.abs(b.positionM[0])<=1.2&&Math.abs(b.positionM[1])<=0.4875)));
check('WF-77..93 ton tai',Array.from({length:17},(_,i)=>77+i).every(n=>!!EXPERIMENT_WORKFLOWS[`WF-${n}`]));
const d3=CONCEPT_LESSON_IDS.filter(id=>/bai(03|15|16|23|28|29|3\d|40)-/.test(id)&&id.startsWith('khtn8-'));
check('concept dot3 17 bai cham dung/sai',d3.length===17&&d3.every(id=>{const t=buildConceptTask(id,7);return evaluateConceptTask(t,t.expected).passed&&!evaluateConceptTask(t,t.expected.map(()=>null)).passed&&t.expected.length===4;}),d3.join(','));
check('tay tinh p=F/S 100/0,5=200Pa',surfacePressurePa(100,0.5)===200);
check('tay tinh p=rho gh 1m nuoc ~9807Pa',Math.abs(liquidPressurePa(1000,1)-9806.65)<0.01);
check('tay tinh n=49,58/24,79=2mol',Math.abs(gasMolesRoom(49.58)-2)<1e-9);
// sua kiem dinh dot2
const sinh=[41,42,43,44,45,46,47].map(n=>KHTN8_LESSON_INDEX.find(l=>l.lessonNo===n)!);
check('Sinh41-47 neo coc/ong mau, khong kinh hien vi',sinh.every(l=>{const s=KHTN8_LESSON_SPECS[l.lessonId];return s.benchLayout.every(b=>b.assetId!=='OL3D-EQP-MIC-0001')&&s.benchLayout.some(b=>b.assetId==='OL3D-EQP-BKR-0001');}));
const hoa=[2,5,6,7,8,10,11,12].map(n=>KHTN8_LESSON_SPECS[KHTN8_LESSON_INDEX.find(l=>l.lessonNo===n)!.lessonId].benchLayout.map(b=>b.assetId).join('+'));
check('Hoa 8 bai bo tri khac nhau tung bai',new Set(hoa).size===8,hoa.join(' | '));
check('WF-15 buoc3 required ph-meter',EXPERIMENT_WORKFLOWS['WF-15'].steps[2].requiredArchetypes.includes('ph-meter'));
const bai15=KHTN8_LESSON_INDEX.find(l=>l.lessonNo===15)!;
check('Bai15 readiness khop trang thai mo',bai15.readiness==='ready-now'&&bai15.status==='pending-teacher-review'&&bai15.workflowRef==='WF-78');
const lamp=inst('OL3D-EQP-SOC-0001');
const amaNeg=inst('OL3D-EQP-AMA-0001',{analogReadingValue:-0.5,analogRangeMax:3});
const vma=inst('OL3D-EQP-VMA-0001',{analogReadingValue:6,analogRangeMax:15});
const rev=EXPERIMENT_WORKFLOWS['WF-61'].steps[1].validationGuard([amaNeg,vma,lamp]);
check('WF-61 dao cuc kim am -> fail s2d',!rev.isPassed&&rev.reasonKey==='guard.wf61.s2d');
// thiet bi vong 3: tach state key
const prof=fs.readFileSync('src/device-control/DeviceControlProfilesData.ts','utf-8');
check('STR/PHM tach state key rieng',prof.includes("stateKey: 'stirrerRpm'")&&prof.includes('phReadingValue')&&!prof.includes("initialState: { multimeterValue: 0, temperatureC: 25, stirTimeS"));
check('neo KNTT CHUA KIEM CHUNG 47 bai',KHTN8_LESSON_INDEX.every(l=>l.anchorNoteVi.includes('CHƯA KIỂM CHỨNG')));
console.log(`\nTong: ${passed} PASS / ${failed} FAIL`);
if(failed>0)process.exit(1);
