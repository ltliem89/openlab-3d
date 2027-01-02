/**
 * Vòng sửa thiết bị 2 (27/12/2026): STR/PHM hình riêng + profile 10
 * thiết bị + nhãn DNA ≤3 + tên node kính một nguồn + KHTN9 51/51
 * spec/workflow (thiết bị 15/17/51 chưa qua cổng 5 trục) + nợ B đợt 8.
 * Số tay tính độc lập; tay thật/máy yếu Chưa đo, nhãn ẢO.
 */
import { readFileSync } from 'node:fs';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { DEVICE_CONTROL_PROFILES } from '../src/device-control/DeviceControlProfilesData';
import { KHTN9_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn9';
import { KHTN9_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn9';
import { parseCHO, molarMassCHO } from '../src/domain/chemistryCore';
import { limestoneCalcination } from '../src/domain/conceptCore';

let pass = 0; let fail = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${detail}`); }
};
const throws = (fn: () => unknown) => { try { fn(); return false; } catch { return true; } };
const asset = (id: string) => MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id)!;
const src = (p: string) => readFileSync(p, 'utf8');

// STR/PHM hết mượn hình.
check('STR archetype magnetic-stirrer, không còn electronic-balance',
  asset('OL3D-EQP-STR-0001').geometry.proceduralArchetype === 'magnetic-stirrer');
check('PHM archetype ph-meter, không còn digital-multimeter',
  asset('OL3D-EQP-PHM-0001').geometry.proceduralArchetype === 'ph-meter');
const builder = src('src/three-runtime/stirrerPhModels.ts');
check('Builder STR đủ bộ phận thật: mâm gốm/cá từ/2 núm/LCD/LED HOT',
  ['pan_plate', 'stir_bar', 'speed_knob', 'temp_knob', 'scale_display', 'hot_led']
    .every((n) => builder.includes(`'${n}'`)));
check('Builder PHM đủ bộ phận thật: điện cực/bầu/trụ đỡ/cáp/CAL-MODE-HOLD/LCD',
  ['ph_electrode', 'electrode_bulb', 'electrode_stand', 'electrode_cable', 'CAL', 'MODE', 'HOLD', 'scale_display']
    .every((n) => builder.includes(`'${n}'`) || builder.includes(n)));
check('Builder đăng ký lazy trong LabViewport3D, không vào chunk chính qua ProceduralLabModels',
  src('src/three-runtime/LabViewport3D.tsx').includes('registerStirrerPhBuilders()')
  && !src('src/three-runtime/ProceduralLabModels.ts').includes('magnetic-stirrer'));
check('Catalog namedNodes STR/PHM khớp node builder',
  ['pan_plate', 'stir_bar', 'speed_knob', 'temp_knob', 'hot_led']
    .every((n) => asset('OL3D-EQP-STR-0001').geometry.namedNodes.some((x) => x.nodeName === n))
  && ['electrode_stand', 'ph_electrode', 'electrode_cable']
    .every((n) => asset('OL3D-EQP-PHM-0001').geometry.namedNodes.some((x) => x.nodeName === n)));
check('Bài 27 bố trí PHM archetype ph-meter',
  JSON.stringify(KHTN9_LESSON_SPECS['khtn9-bai27-acetic-acid'].benchLayout).includes('ph-meter'));

// Profile 10 thiết bị.
const ids = ['STR-0001', 'PHM-0001', 'TRK-0001', 'PHO-0001', 'PHO-0002',
  'RUL-0001', 'TUB-0001', 'ALC-0001', 'LIT-0001'].map((s) => `OL3D-EQP-${s}`);
check('9 profile mới đủ (STR/PHM + 7/8 chưa profile đang dùng, PHO tính 2)',
  ids.every((id) => Boolean(DEVICE_CONTROL_PROFILES[id])),
  ids.filter((id) => !DEVICE_CONTROL_PROFILES[id]).join(','));
check('Profile archetype khớp catalog từng thiết bị',
  ids.every((id) => DEVICE_CONTROL_PROFILES[id].archetype === asset(id).geometry.proceduralArchetype));
check('Mọi profile mới có guard/biên + an toàn + neo CHƯA KIỂM CHỨNG',
  ids.every((id) => {
    const p = DEVICE_CONTROL_PROFILES[id];
    return p.parts.every((part) => (part.guards?.length ?? 0) > 0)
      && p.safetyRules.length > 0 && p.technicalStandardVi.includes('CHƯA KIỂM CHỨNG');
  }));
const strP = DEVICE_CONTROL_PROFILES['OL3D-EQP-STR-0001'];
check('STR evaluate kẹp rpm 0–1500, HOT >50°C (tay tính: 2000→1500, -5→0)',
  strP.evaluateOutputs!({ multimeterValue: 2000, temperatureC: 90, stirTimeS: 12 }).stirrerRpm === 1500
  && strP.evaluateOutputs!({ multimeterValue: -5, temperatureC: 25 }).stirrerRpm === 0
  && strP.evaluateOutputs!({ multimeterValue: 450, temperatureC: 90 }).hotplateHot === 1
  && strP.evaluateOutputs!({ multimeterValue: 450, temperatureC: 45 }).hotplateHot === 0);
const phmP = DEVICE_CONTROL_PROFILES['OL3D-EQP-PHM-0001'];
check('PHM guard thật: chưa nhúng/chưa hiệu chuẩn phReady=0, đủ hai điều kiện =1, pH kẹp 0–14',
  phmP.evaluateOutputs!({ multimeterValue: 2.9, phElectrodeImmersed: false, phCalibrated: true }).phReady === 0
  && phmP.evaluateOutputs!({ multimeterValue: 2.9, phElectrodeImmersed: true, phCalibrated: false }).phReady === 0
  && phmP.evaluateOutputs!({ multimeterValue: 2.9, phElectrodeImmersed: true, phCalibrated: true }).phReady === 1
  && phmP.evaluateOutputs!({ multimeterValue: 99 }).phReading === 14);
check('RUL kẹp 0–30 cm, PHO chưa cắt tia t=0 (không số ma)',
  DEVICE_CONTROL_PROFILES['OL3D-EQP-RUL-0001'].evaluateOutputs!({ measuredLengthCm: 45 }).measuredLengthCm === 30
  && DEVICE_CONTROL_PROFILES['OL3D-EQP-PHO-0001'].evaluateOutputs!({ photogateBreakTimeS: {} }).breakTimeAS === 0);

// DNA nhãn ≤3 + kính tên node một nguồn.
const models = src('src/three-runtime/ProceduralLabModels.ts');
check('DNA đúng 3 nhãn sprite 5′/3′/cặp base trên mô hình',
  ['label_5prime', 'label_3prime', 'label_base_pairs']
    .every((n) => models.includes(`'${n}'`))
  && (models.match(/dnaLabel\(/g) ?? []).length === 3); // đúng 3 lần gọi nhãn
check('Catalog DNA khai 3 node nhãn khớp model',
  ['label_5prime', 'label_3prime', 'label_base_pairs']
    .every((n) => asset('OL3D-EQP-DNA-0001').geometry.namedNodes.some((x) => x.nodeName === n)));
const micProfile = DEVICE_CONTROL_PROFILES['OL3D-EQP-MIC-0001'];
check('Kính: profile nodeName = node model = catalog (nosepiece/coarse/fine/stage)',
  micProfile.parts.every((part) => models.includes(`'${part.nodeName}'`))
  && ['nosepiece', 'coarse_focus_knob', 'fine_focus_knob', 'stage']
    .every((n) => asset('OL3D-EQP-MIC-0001').geometry.namedNodes.some((x) => x.nodeName === n)
      && models.includes(`name = '${n}'`)));

// KHTN9 51/51 spec/workflow; thiết bị 15/17/51 CHƯA qua cổng 5 trục ≥80
// (nhãn trung thực tại index + scoring, status chờ giáo viên duyệt).
const opened = [['khtn9-bai15-tac-dung-dong-xoay-chieu', 'WF-214'],
  ['khtn9-bai17-nang-luong-tai-tao', 'WF-215'],
  ['khtn9-bai51-phat-sinh-su-song', 'WF-58']] as const;
check('51/51 mở spec/workflow; 15/17/51 bố trí sẵn, nhãn chưa qua cổng 5 trục, 51 chỉ life-timeline không DNA/kính',
  KHTN9_LESSON_INDEX.length === 51
  && KHTN9_LESSON_INDEX.every((e) => e.workflowRef && KHTN9_LESSON_SPECS[e.lessonId]?.workflowRef === e.workflowRef)
  && Object.keys(KHTN9_LESSON_SPECS).length === 51
  && opened.every(([id, wf]) => {
    const e = KHTN9_LESSON_INDEX.find((x) => x.lessonId === id)!;
    const s = KHTN9_LESSON_SPECS[id];
    return e.workflowRef === wf && s.workflowRef === wf && s.benchLayout.length > 0
      && e.status === 'pending-teacher-review' && s.status === 'pending-teacher-review'
      && e.noteVi.includes('chưa qua cổng 5 trục')
      && s.scoring.noteVi.includes('chưa qua cổng 5 trục');
  })
  && JSON.stringify(KHTN9_LESSON_SPECS['khtn9-bai51-phat-sinh-su-song'].equipmentArchetypes) === '["life-timeline"]');

// Nợ B đợt 8.
check('parseCHO chặn Cl: CH3Cl/CCl4/NaCl ném lỗi, C2H5OH M=46 giữ nguyên',
  throws(() => parseCHO('CH3Cl')) && throws(() => parseCHO('CCl4'))
  && throws(() => parseCHO('CH₃Cl')) && throws(() => parseCHO('NaCl'))
  && molarMassCHO('C2H5OH') === 46 && molarMassCHO('CH3COOH') === 60);
check('limestoneCalcination chặn âm/NaN, 100g→56+44, 0g→0+0',
  throws(() => limestoneCalcination(-100)) && throws(() => limestoneCalcination(Number.NaN))
  && limestoneCalcination(100).massCaOg === 56 && limestoneCalcination(100).massCO2g === 44
  && limestoneCalcination(0).massCaOg === 0);

console.log(`\nSửa thiết bị V2: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
