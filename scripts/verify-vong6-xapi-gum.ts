/**
 * OPENLAB 3D — Vòng 6 (B+C): kiểm định emitter xAPI + outbox và SI/GUM.
 *
 * File riêng cho B+C (scripts/verify-vong6-intl.ts chưa tồn tại; phần A/D
 * sẽ do người khác thêm sau — file này độc lập, chạy bằng:
 *   npx tsx scripts/verify-vong6-xapi-gum.ts
 *
 * Chạy trong ~/workspace/openlab-3d-v250-run. Thoát 0 khi 100% pass,
 * thoát 1 khi có test fail. localStorage được mock bằng bộ nhớ (node không
 * có localStorage thật).
 */

import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
import { TT38_METROLOGY_CATALOG } from '../src/core-physics/IsoGUMMetrologyEngine';
import {
  formatWithUncertainty,
  pilotFormattedReading,
  pilotReadingValue,
  pilotUncertainty,
} from '../src/core-physics/measurementDisplay';
import {
  XAPI_FAIL_REASON_EXTENSION,
  computeWorkflowScorePercent,
  enqueueLabEventForXapi,
  flushPendingEventsToOutbox,
  labEventToXapiStatement,
  loadActor,
  loadOutbox,
  loadPendingEvents,
  saveActor,
  submitGradePassback,
  clearActor,
  clearOutbox,
  clearPendingEvents,
  type XapiActorInput,
} from '../src/packaging/xapiEmitter';
import type { LabEventLog } from '../src/three-runtime/LabEnvironmentEngine';
// Vòng 8: bảng vi tải lười trong LanguageContext — test phải preload trước
// khi gọi formatWithUncertainty (nó dịch 'measure.unknown' qua translate).
import { ensureViTableLoaded } from '../src/i18n/LanguageContext';
await ensureViTableLoaded();

// --- Mock localStorage (node) — cài trước mọi lời gọi emitter. ---
const memStore = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
    clear: () => memStore.clear(),
  },
};

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed += 1;
    console.log(`  PASS — ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL — ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function makeLog(
  eventType: string,
  payload: Record<string, unknown>,
  ts = '2026-11-26T14:00:00.000Z',
  eventId = `evt-test-${Math.random().toString(36).slice(2, 8)}`,
): LabEventLog {
  return {
    eventId,
    eventType,
    realTimestampUtc: ts,
    localTimestamp: '26/11/2026 21:00:00',
    simulationElapsedSeconds: 42,
    summaryVi: `Test ${eventType}`,
    payload,
  };
}

const ACTOR: XapiActorInput = { name: 'Cô Giáo Test', mbox: 'gv@truong.edu.vn' };

// ===========================================================================
// (B) xAPI emitter
// ===========================================================================
console.log('\n(B) xAPI emitter');

const passLog1 = makeLog('WORKFLOW_STEP_PASS', { workflowId: 'WF-08', stepIndex: 1, reasonVi: 'Bước 1 đạt' }, '2026-11-26T14:00:00.000Z', 'evt-b1');
const passLog2 = makeLog('WORKFLOW_STEP_PASS', { workflowId: 'WF-08', stepIndex: 2, reasonVi: 'Bước 2 đạt' }, '2026-11-26T14:01:00.000Z', 'evt-b2');
const stmtPass = labEventToXapiStatement(passLog2, ACTOR, [passLog1]);
check('PASS → verb completed', stmtPass?.verb.id === 'http://adlnet.gov/expapi/verbs/completed');
check(
  'PASS → object ID bước cụ thể',
  stmtPass?.object.id === 'http://openlab.edu.vn/activities/WF-08/step-2',
  `got ${stmtPass?.object.id}`,
);
check('PASS → timestamp lấy từ log, không lấy new Date()', stmtPass?.timestamp === '2026-11-26T14:01:00.000Z');
check('PASS → score 2/2 = 100, scaled 1', stmtPass?.result?.score?.raw === 100 && stmtPass?.result?.score?.scaled === 1);
check('PASS → success + completion true', stmtPass?.result?.success === true && stmtPass?.result?.completion === true);
check('PASS → actor mbox chuẩn mailto:', stmtPass?.actor.mbox === 'mailto:gv@truong.edu.vn');
check('PASS → duration từ simulationElapsedSeconds (42s = PT42S)', stmtPass?.result?.duration === 'PT42S', `got ${stmtPass?.result?.duration}`);

const failLog = makeLog('WORKFLOW_STEP_FAIL', { workflowId: 'WF-08', stepIndex: 2, reasonVi: 'Đòn bẩy chưa thăng bằng' }, '2026-11-26T14:02:00.000Z', 'evt-b3');
const stmtFail = labEventToXapiStatement(failLog, ACTOR, [passLog1]);
check('FAIL → verb attempted', stmtFail?.verb.id === 'http://adlnet.gov/expapi/verbs/attempted');
check('FAIL → success=false, completion=false', stmtFail?.result?.success === false && stmtFail?.result?.completion === false);
check(
  'FAIL → reasonVi trong result.extensions (khóa openlab fail-reason)',
  stmtFail?.result?.extensions?.[XAPI_FAIL_REASON_EXTENSION] === 'Đòn bẩy chưa thăng bằng',
);
check('FAIL → score 1/2 = 50 (đếm từ log, không bịa tổng bước)', stmtFail?.result?.score?.raw === 50, `got ${stmtFail?.result?.score?.raw}`);
check('Score rỗng → 100 (không chia 0)', computeWorkflowScorePercent('WF-08', []) === 100);

const hintLog = makeLog('GUIDE_HINT_SHOWN', { workflowId: 'WF-08', stepIndex: 3, hintVi: 'Thử dời quả cân ra lỗ xa hơn' });
const stmtHint = labEventToXapiStatement(hintLog, ACTOR);
check('HINT → verb experienced', stmtHint?.verb.id === 'http://adlnet.gov/expapi/verbs/experienced');
check('HINT → object bước 3', stmtHint?.object.id === 'http://openlab.edu.vn/activities/WF-08/step-3');

const initLog = makeLog('SESSION_INIT', {});
const stmtInit = labEventToXapiStatement(initLog, ACTOR);
check('SESSION_INIT → verb initialized', stmtInit?.verb.id === 'http://adlnet.gov/expapi/verbs/initialized');
check('SESSION_INIT → object lab-session', stmtInit?.object.id === 'http://openlab.edu.vn/activities/lab-session');
check('SESSION_INIT → không có result', stmtInit?.result === undefined);

const envLog = makeLog('ENV_VAR_CHANGE', { variableId: 'gravityMps2', value: 3.71, unit: 'm/s²' });
const stmtEnv = labEventToXapiStatement(envLog, ACTOR);
check('ENV_VAR_CHANGE → verb interacted', stmtEnv?.verb.id === 'http://adlnet.gov/expapi/verbs/interacted');
check(
  'ENV_VAR_CHANGE → biến + giá trị mới trong extensions',
  stmtEnv?.result?.extensions?.['http://openlab.edu.vn/extensions/variable'] === 'gravityMps2' &&
    stmtEnv?.result?.extensions?.['http://openlab.edu.vn/extensions/variable-value'] === 3.71,
);

check('SIM_CLOCK_START → không phát (null)', labEventToXapiStatement(makeLog('SIM_CLOCK_START', {}), ACTOR) === null);
check('COORD_INSPECT → không phát (null)', labEventToXapiStatement(makeLog('COORD_INSPECT', {}), ACTOR) === null);
check('ENV_VAR_RESET → không phát (null)', labEventToXapiStatement(makeLog('ENV_VAR_RESET', {}), ACTOR) === null);
check('Thiếu actor → không phát (null)', labEventToXapiStatement(passLog2, null) === null);

// --- Outbox / hàng chờ (mock localStorage) ---
console.log('\n(B) Outbox + hàng chờ');
memStore.clear();
clearActor();
clearOutbox();
clearPendingEvents();
const rNoActor = enqueueLabEventForXapi(passLog2, [passLog1]);
check('Thiếu actor → enqueue vào hàng chờ, không vào outbox', rNoActor.enqueued === 'pending' && loadOutbox().length === 0 && loadPendingEvents().length === 1);
check('Lưu actor hợp lệ', saveActor(ACTOR) && loadActor()?.mbox === 'gv@truong.edu.vn');
const flushed = flushPendingEventsToOutbox();
check('Lưu actor → hàng chờ chuyển thành statement', flushed === 1 && loadPendingEvents().length === 0 && loadOutbox().length === 1);
const rOk = enqueueLabEventForXapi(passLog2, [passLog1]);
check('Có actor → enqueue vào outbox, status queued', rOk.enqueued === 'statement' && loadOutbox().length === 2 && loadOutbox()[1].status === 'queued');
const rSkip = enqueueLabEventForXapi(makeLog('SIM_CLOCK_PAUSE', {}));
check('SIM_CLOCK → enqueue bỏ qua, outbox không tăng', rSkip.enqueued === 'skipped' && loadOutbox().length === 2);

// Cap 500 FIFO
memStore.clear();
saveActor(ACTOR);
for (let i = 1; i <= 505; i += 1) {
  enqueueLabEventForXapi(
    makeLog('WORKFLOW_STEP_PASS', { workflowId: 'WF-08', stepIndex: 1, reasonVi: `Bước ${i}` }, '2026-11-26T14:00:00.000Z', `evt-cap-${i}`),
    [],
  );
}
const capped = loadOutbox();
check('Outbox cap 500 (505 enqueue → 500)', capped.length === 500, `got ${capped.length}`);
check('Outbox FIFO: statement cũ nhất bị loại (đầu = evt-cap-6)', capped[0]?.id === 'evt-cap-6' && capped[499]?.id === 'evt-cap-505', `got đầu ${capped[0]?.id}, cuối ${capped[499]?.id}`);

// Grade passback — Vòng 9 (5) đã nối /api/lti/score (async). Hàm là
// SPA-only: không có window thì không thể có cookie session LTI → giữ
// not-configured. File này stub window cho phần outbox, nên gỡ tạm stub
// quanh lời gọi để mô phỏng đúng "không trình duyệt", rồi gắn lại cho (C).
console.log('\n(B) Grade passback (LTI — Vòng 9 nối /api/lti/score)');
const savedWindow = (globalThis as unknown as { window: unknown }).window;
delete (globalThis as unknown as { window?: unknown }).window;
const gp = await submitGradePassback({ workflowId: 'WF-08', score0to100: 87 });
(globalThis as unknown as { window: unknown }).window = savedWindow;
check('GradePassback → status not-configured', gp.status === 'not-configured');
check('GradePassback → giữ đúng score + workflowId', gp.received.score0to100 === 87 && gp.received.workflowId === 'WF-08');
check(
  'GradePassback → liệt kê đủ 5 mục nhà trường cần cung cấp',
  ['issuer', 'client_id', 'deployment_id', 'jwks_url', 'lineitem_url'].every((k) => gp.neededFromSchool.includes(k)),
);

// ===========================================================================
// (C) SI/GUM
// ===========================================================================
console.log('\n(C) SI/GUM — formatWithUncertainty');
check(
  'BAL: 123,45 ± 0,03 g (k = 2) — U95 0,0238 làm tròn lên theo ĐCNN 0,01',
  formatWithUncertainty({ value: 123.45, unit: 'g', uncertainty: 0.0238, status: 'verified' }, 0.01) === '123,45 ± 0,03 g (k = 2)',
  formatWithUncertainty({ value: 123.45, unit: 'g', uncertainty: 0.0238, status: 'verified' }, 0.01),
);
check(
  'CYL: 90 ± 1 ml (k = 2) — U95 0,8165 làm tròn lên theo ĐCNN 1 ml',
  formatWithUncertainty({ value: 90, unit: 'ml', uncertainty: 0.8165, status: 'verified' }, 1) === '90 ± 1 ml (k = 2)',
);
check(
  'VOL: 6,00 ± 0,03 V (k = 2)',
  formatWithUncertainty({ value: 6, unit: 'V', uncertainty: 0.0238, status: 'verified' }, 0.01) === '6,00 ± 0,03 V (k = 2)',
);
check(
  'Thiếu uncertainty → "± chưa rõ", không bịa',
  formatWithUncertainty({ value: 123.45, unit: 'g', status: 'verified' }, 0.01) === '123,45 ± chưa rõ g',
);
check(
  'Làm tròn LÊN: U95 0,0201 → 0,03 (không phải 0,02)',
  formatWithUncertainty({ value: 10, unit: 'g', uncertainty: 0.0201, status: 'verified' }, 0.01) === '10,00 ± 0,03 g (k = 2)',
);
check(
  'Không truyền leastCount: số thập phân theo uncertainty',
  formatWithUncertainty({ value: 5, unit: 'V', uncertainty: 0.02, status: 'verified' }) === '5,00 ± 0,02 V (k = 2)',
);

console.log('\n(C) SI/GUM — U95 thí điểm từ TT38');
const balU = pilotUncertainty('OL3D-EQP-BAL-0001', 123.45);
check('BAL U95 làm tròn = 0,03 g', balU?.roundedU95 === 0.03, `got ${balU?.roundedU95}`);
check('BAL U95 thô ≈ 0,0238 (TT38: ĐCNN 0,01 + sai số 0,02)', balU !== null && Math.abs(balU.rawU95 - 0.0238) < 0.001, `got ${balU?.rawU95}`);
const cylU = pilotUncertainty('OL3D-EQP-CYL-0001', 90);
check('CYL U95 làm tròn = 1 ml', cylU?.roundedU95 === 1, `got ${cylU?.roundedU95}`);
check('CYL U95 thô ≈ 0,8165 (TT38: ĐCNN 1 ml + sai số 0,5 ml; engine làm tròn 2 chữ số → 0,82)', cylU !== null && Math.abs(cylU.rawU95 - 0.8165) < 0.01, `got ${cylU?.rawU95}`);
const dmmU = pilotUncertainty('OL3D-EQP-DMM-0001', 6);
check('DMM U95 làm tròn = 0,03 V', dmmU?.roundedU95 === 0.03, `got ${dmmU?.roundedU95}`);
const volU = pilotUncertainty('OL3D-EQP-VOL-0001', 6);
check('VOL dùng chung spec DMM → 0,03 V', volU?.roundedU95 === 0.03);
check('Asset ngoài thí điểm → null', pilotUncertainty('OL3D-EQP-DYN-0001', 1) === null);
check(
  'TT38 có đủ 3 entry thí điểm (không bịa số)',
  TT38_METROLOGY_CATALOG.GRADUATED_CYLINDER_100ML.leastCount === 1 &&
    TT38_METROLOGY_CATALOG.GRADUATED_CYLINDER_100ML.instrumentalError === 0.5 &&
    TT38_METROLOGY_CATALOG.DIGITAL_BALANCE_200G.instrumentalError === 0.02 &&
    TT38_METROLOGY_CATALOG.DIGITAL_MULTIMETER_DMM.instrumentalError === 0.02,
);

console.log('\n(C) SI/GUM — số đọc thí điểm từ instanceState');
check('BAL: 150 − tare 25 = 125 g', pilotReadingValue('OL3D-EQP-BAL-0001', { measuredMassG: 150, tareOffsetG: 25 }) === 125);
check('CYL: 65 + vật 25 = 90 ml', pilotReadingValue('OL3D-EQP-CYL-0001', { liquidLevelMl: 65, submergedSolidVolumeMl: 25 }) === 90);
// Tồn dư P1 kiểm định lại rót/khuấy 21/12: thiếu state mực = Chưa đo
// (null), không bịa 50 ml; chỉ có baseLiquidLevelMl vẫn đọc được.
check('CYL thiếu state mực = null (Chưa đo)', pilotReadingValue('OL3D-EQP-CYL-0001', {}) === null);
check('CYL chỉ base 65 + vật 25 = 90 ml', pilotReadingValue('OL3D-EQP-CYL-0001', { baseLiquidLevelMl: 65, submergedSolidVolumeMl: 25 }) === 90);
check('DMM thang V: multimeterValue 6 → 6 V', pilotReadingValue('OL3D-EQP-DMM-0001', { multimeterMode: 'V', multimeterValue: 6 }) === 6);
check('DMM thang A → ngoài thí điểm (null)', pilotReadingValue('OL3D-EQP-DMM-0001', { multimeterMode: 'A', multimeterValue: 1 }) === null);
check(
  'Chuỗi đầy đủ BAL: "125,00 ± 0,03 g (k = 2)"',
  pilotFormattedReading('OL3D-EQP-BAL-0001', { measuredMassG: 150, tareOffsetG: 25 })?.text === '125,00 ± 0,03 g (k = 2)',
  pilotFormattedReading('OL3D-EQP-BAL-0001', { measuredMassG: 150, tareOffsetG: 25 })?.text,
);

console.log('\n(C) leastCount audit — catalog 56 asset (V75 thêm 3 photogate)');
check('Catalog đủ 56 asset (Vòng 35 thêm SWT-0001; V75 thêm 3 photogate)', MOCK_EQUIPMENT_ASSETS.length === 56, `got ${MOCK_EQUIPMENT_ASSETS.length}`);
const measuring = MOCK_EQUIPMENT_ASSETS.filter((a) => a.measurementMetadata.isMeasuringInstrument === true);
const nonMeasuring = MOCK_EQUIPMENT_ASSETS.filter((a) => a.measurementMetadata.isMeasuringInstrument === false);
check(
  'Mọi asset đo lường đều có leastCount > 0 hữu hạn',
  measuring.every((a) => {
    const lc = a.measurementMetadata.leastCount;
    return lc !== undefined && Number.isFinite(lc.value) && lc.value > 0;
  }),
  `thiếu: ${measuring.filter((a) => !a.measurementMetadata.leastCount).map((a) => a.assetId).join(', ') || 'không có'}`,
);
check(
  'Mọi asset không đo đều ghi rõ isMeasuringInstrument: false',
  nonMeasuring.length + measuring.length === MOCK_EQUIPMENT_ASSETS.length &&
    MOCK_EQUIPMENT_ASSETS.every((a) => typeof a.measurementMetadata.isMeasuringInstrument === 'boolean'),
);
const mag = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-MAG-0001');
const mic = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-MIC-0001');
check('MAG đã điền leastCount 1x (reported)', mag?.measurementMetadata.leastCount?.value === 1 && mag.measurementMetadata.leastCount?.status === 'reported');
check('MIC đã điền leastCount 300x (reported)', mic?.measurementMetadata.leastCount?.value === 300 && mic.measurementMetadata.leastCount?.status === 'reported');
const dmm = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-DMM-0001');
const vol = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-VOL-0001');
check('DMM leastCount có sai số dụng cụ 0,02 V (TT38)', dmm?.measurementMetadata.leastCount?.uncertainty === 0.02);
check('VOL leastCount có sai số dụng cụ 0,02 V (TT38)', vol?.measurementMetadata.leastCount?.uncertainty === 0.02);
check(
  '8 asset không đo đã ghi rõ measuredQuantity "none" (TUB/ALC/NAC/RES/RHE/SOC/TWG×2)',
  ['OL3D-EQP-TUB-0001', 'OL3D-EQP-ALC-0001', 'OL3D-EQP-NAC-0001', 'OL3D-EQP-RES-0001', 'OL3D-EQP-RHE-0001', 'OL3D-EQP-SOC-0001', 'OL3D-EQP-TWG-0001', 'OL3D-EQP-TWG-0002'].every(
    (id) => MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id)?.measurementMetadata.measuredQuantity === 'none',
  ),
);

// ===========================================================================
// Tổng kết
// ===========================================================================
console.log(`\n========================================`);
console.log(`Vòng 6 (B+C) — verify-vong6-xapi-gum: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) {
  console.log(`FAILURES: ${failures.join(' | ')}`);
  process.exit(1);
} else {
  console.log('100% pass.');
}
