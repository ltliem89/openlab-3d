/**
 * Verify sửa P1 KHTN8 đợt 3 (27/12/2026): Sinh 30–40 neo tương ứng
 * từng bài hết một khuôn cốc/ống + nhãn chạy thẻ neo CHƯA ĐẠT;
 * guard 6 bài Lý/Hóa đòi thao tác thiết bị thật; facts Bài 28 hết
 * trùng đáp án; helper chặn biên âm. Số ẢO, tay/máy yếu Chưa đo.
 */
import { KHTN8_LESSON_INDEX } from '../src/lessons/lessonIndexKhtn8';
import { KHTN8_LESSON_SPECS } from '../src/lessons/lessonSpecsKhtn8';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { KHTN8_D3_28, surfacePressurePa, liquidPressurePa, gasMolesRoom } from '../src/domain/conceptCore';
import type { SceneInstance } from '../src/domain/types';

let passed = 0; let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (ok) { passed++; console.log(`  PASS: ${name}${detail ? ` — ${detail}` : ''}`); }
  else { failed++; console.log(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`); }
};
const inst = (assetId: string, state: Record<string, unknown> = {}): SceneInstance => ({
  instanceId: `i-${assetId}-${Math.random()}`, assetId, assetVersion: '1',
  customLabel: assetId, parentZone: 'bench-main',
  transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
  visible: true, locked: false, labelVisible: true,
  instanceState: state as SceneInstance['instanceState'],
});
const guard = (wf: string, instances: SceneInstance[]) =>
  EXPERIMENT_WORKFLOWS[wf].steps[0].validationGuard(instances, undefined as never);
const passedFlag = (lessonId: string) => ({ conceptPassed: { [lessonId]: true } });

// Sinh 30-40: neo khác nhau, không còn một khuôn cốc+2 ống
const sinh = KHTN8_LESSON_INDEX.filter((l) => l.lessonNo >= 30 && l.lessonNo <= 40);
const layouts = sinh.map((l) => KHTN8_LESSON_SPECS[l.lessonId].benchLayout.map((b) => b.assetId).join('+'));
check('Sinh 30-40: 11 bo tri khac nhau, khong con khuon coc+2 ong',
  new Set(layouts).size === 11 && layouts.every((x) => x !== 'OL3D-EQP-BKR-0001+OL3D-EQP-TUB-0001+OL3D-EQP-TUB-0001'),
  layouts.join(' | '));
check('Sinh 30-40: nhan trung thuc chay the neo CHUA DAT trong chi muc + spec',
  sinh.every((l) => (l.noteVi ?? '').includes('neo CHƯA ĐẠT')) &&
  sinh.every((l) => KHTN8_LESSON_SPECS[l.lessonId].scoring.noteVi.includes('neo CHƯA ĐẠT')));
check('dem trung thuc: 45 mo = 27 neo dung bai + 18 chay the neo chua dat (30-40 va 41-47), khoa 20/27',
  KHTN8_LESSON_INDEX.filter((l) => l.workflowRef).length === 45 &&
  KHTN8_LESSON_INDEX.filter((l) => !l.workflowRef).map((l) => l.lessonNo).join(',') === '20,27');

// Guard 6 bài: thẻ đạt nhưng chưa thao tác -> chặn s1d; thao tác + thẻ -> qua
const cases: [string, string, SceneInstance[], SceneInstance[]][] = [
  ['WF-77', 'khtn8-bai03-mol-va-ti-khoi-chat-khi',
    [inst('OL3D-EQP-TUB-0001', passedFlag('khtn8-bai03-mol-va-ti-khoi-chat-khi')), inst('OL3D-EQP-NAC-0001')],
    [inst('OL3D-EQP-TUB-0001', passedFlag('khtn8-bai03-mol-va-ti-khoi-chat-khi')), inst('OL3D-EQP-NAC-0001', { attachmentSlot: 'balance-pan' })]],
  ['WF-78', 'khtn8-bai15-ap-suat-tren-mot-be-mat',
    [inst('OL3D-EQP-BLK-0001', passedFlag('khtn8-bai15-ap-suat-tren-mot-be-mat'))],
    [inst('OL3D-EQP-BLK-0001', { ...passedFlag('khtn8-bai15-ap-suat-tren-mot-be-mat'), attachmentSlot: 'balance-pan' })]],
  ['WF-79', 'khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen',
    [inst('OL3D-EQP-BKR-0001', passedFlag('khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen')), inst('OL3D-EQP-SLD-0001')],
    [inst('OL3D-EQP-BKR-0001', passedFlag('khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen')), inst('OL3D-EQP-SLD-0001', { attachmentSlot: 'inside-vessel' })]],
  ['WF-80', 'khtn8-bai23-tac-dung-cua-dong-dien',
    [inst('OL3D-EQP-SOC-0001', passedFlag('khtn8-bai23-tac-dung-cua-dong-dien'))],
    [inst('OL3D-EQP-SOC-0001', { ...passedFlag('khtn8-bai23-tac-dung-cua-dong-dien'), isLampLit: true })]],
  ['WF-81', 'khtn8-bai28-su-truyen-nhiet',
    [inst('OL3D-EQP-ALC-0001', passedFlag('khtn8-bai28-su-truyen-nhiet')), inst('OL3D-EQP-THM-0001', { temperatureC: 25 })],
    [inst('OL3D-EQP-ALC-0001', { ...passedFlag('khtn8-bai28-su-truyen-nhiet'), isFlameLit: true }), inst('OL3D-EQP-THM-0001', { temperatureC: 45 })]],
  ['WF-82', 'khtn8-bai29-su-no-vi-nhiet',
    [inst('OL3D-EQP-THM-0001', { ...passedFlag('khtn8-bai29-su-no-vi-nhiet'), temperatureC: 25 }), inst('OL3D-EQP-ALC-0001')],
    [inst('OL3D-EQP-THM-0001', { ...passedFlag('khtn8-bai29-su-no-vi-nhiet'), temperatureC: 45 }), inst('OL3D-EQP-ALC-0001', { isFlameLit: true })]],
];
for (const [wf, lesson, before, after] of cases) {
  const b = guard(wf, before); const a = guard(wf, after);
  check(`${wf} ${lesson}: the dat chua thao tac bi chan s1d, thao tac+the qua`,
    !b.isPassed && b.reasonKey === `guard.${wf.toLowerCase().replace('-', '')}.s1d` && a.isPassed,
    `${b.reasonKey} -> ${a.reasonKey}`);
}
// Facts + helper biên
check('Bai 28 facts: 5 dap an phan biet, khong trung',
  new Set(KHTN8_D3_28.map((f) => f.answerVi)).size === KHTN8_D3_28.length);
const throws = (fn: () => number) => { try { fn(); return false; } catch { return true; } };
check('helper chan bien am/NaN: p=F/S, p=rhogh, n=V/24,79',
  throws(() => surfacePressurePa(-1, 0.5)) && throws(() => surfacePressurePa(100, 0)) &&
  throws(() => liquidPressurePa(1000, -1)) && throws(() => liquidPressurePa(-1000, 1)) &&
  throws(() => gasMolesRoom(-24.79)) && throws(() => gasMolesRoom(Number.NaN)) &&
  surfacePressurePa(100, 0.5) === 200 && Math.abs(liquidPressurePa(1000, 1) - 9806.65) < 1e-9 &&
  gasMolesRoom(49.58) === 2);

console.log(`\nTong: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
