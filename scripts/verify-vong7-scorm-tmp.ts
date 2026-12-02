/**
 * OPENLAB 3D — Vòng 7 (D): kiểm định tạm cho cmi5 mode + QTI + SCORM + RTE shim.
 *
 * File TẠM (không phải test chính thức): chạy bằng
 *   npx tsx scripts/generate-qti-items.ts && node scripts/package-scorm.mjs
 *   npx tsx scripts/verify-vong7-scorm-tmp.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 * localStorage + window.API_1484_11 được mock bằng bộ nhớ (node không có).
 *
 * LƯU Ý: well-formedness của XML (cmi5.xml, QTI, imsmanifest.xml) KHÔNG kiểm
 * bằng test này (Node không có XML parser built-in) mà kiểm bằng
 * python3 xml.etree.ElementTree — xem báo cáo Vòng 7 (D).
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { SOCRATIC_MISCONCEPTIONS_PRESET } from '../src/domain/cognitiveTopology';
import {
  LAB_EVENT_GUIDE_HINT_SHOWN,
  LAB_EVENT_WORKFLOW_STEP_FAIL,
  LAB_EVENT_WORKFLOW_STEP_PASS,
  type LabEventLog,
} from '../src/three-runtime/LabEnvironmentEngine';
import {
  CMI5_SESSION_ID_EXTENSION,
  clearActor,
  clearOutbox,
  getCmi5Mode,
  isCmi5VerbAllowed,
  labEventToXapiStatement,
  loadOutbox,
  saveActor,
  setCmi5Mode,
  submitGradePassback,
} from '../src/packaging/xapiEmitter';
import { parseLtiLaunchParams } from '../src/packaging/ltiLaunchParams';
import {
  detectScormRteApi,
  getLastScoreScaled,
  installScormRteShim,
  type ScormRteApi,
} from '../src/packaging/scormRteShim';

// --- Mock localStorage + window (cài trước mọi lời gọi emitter/shim). ---
const memStore = new Map<string, string>();
const fakeApi: ScormRteApi & { calls: string[] } = {
  calls: [],
  Initialize: () => 'true',
  Terminate: () => 'true',
  GetValue: () => '',
  SetValue: () => 'true',
  Commit: () => 'true',
  GetLastError: () => '0',
  GetErrorString: () => '',
  GetDiagnostic: () => '',
};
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
  location: { search: '?lti_user=Nguyen%20Van%20An&lti_course=KHTN8' },
  API_1484_11: fakeApi,
};

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const QTI_DIR = join(ROOT, 'scripts', 'output', 'qti');
const CMI5_XML = join(ROOT, 'public', 'cmi5.xml');
const SCORM_ZIP = join(ROOT, 'openlab3d-scorm-2.5.0.zip');

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed += 1;
    console.log(`  PASS: ${name}`);
  } else {
    failed += 1;
    failures.push(name + (detail ? ` — ${detail}` : ''));
    console.log(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function labEvent(
  eventType: string,
  payload: Record<string, unknown> = {},
): LabEventLog {
  const now = new Date().toISOString();
  return {
    eventId: `test-${eventType}-${Date.now()}`,
    eventType,
    realTimestampUtc: now,
    localTimestamp: now,
    simulationElapsedSeconds: 10,
    summaryVi: `Sự kiện test ${eventType}`,
    payload: { workflowId: 'WF-08', stepIndex: 1, ...payload },
  };
}

const ACTOR = { name: 'Giáo viên Test', mbox: 'gv@test.edu.vn' };

async function main(): Promise<void> {
  console.log('== Vòng 7 (D) — kiểm định tạm cmi5 / QTI / SCORM / RTE shim ==');
  saveActor(ACTOR);
  clearOutbox();
  clearActor();
  saveActor(ACTOR);

  // --- (A) cmi5 mode ---
  console.log('-- (A) cmi5 mode --');
  setCmi5Mode({ enabled: false, registration: '', sessionId: undefined });
  check('cmi5 mặc định TẮT', getCmi5Mode().enabled === false);
  const offStmt = labEventToXapiStatement(labEvent(LAB_EVENT_WORKFLOW_STEP_PASS), ACTOR, []);
  check('cmi5 tắt: statement PASS không có context', offStmt !== null && offStmt.context === undefined);
  const cfg = setCmi5Mode({ enabled: true, registration: 'reg-0001-test', sessionId: 'sess-42' });
  check('cmi5 bật: giữ registration đã cho', cfg.registration === 'reg-0001-test');
  const passStmt = labEventToXapiStatement(labEvent(LAB_EVENT_WORKFLOW_STEP_PASS), ACTOR, []);
  check(
    'cmi5 bật: statement completed có context.registration',
    passStmt !== null && passStmt.context?.registration === 'reg-0001-test',
  );
  check(
    'cmi5 bật: statement có extension sessionId',
    passStmt !== null &&
      (passStmt.context?.extensions?.[CMI5_SESSION_ID_EXTENSION] as string | undefined) === 'sess-42',
  );
  const initStmt = labEventToXapiStatement(labEvent('SESSION_INIT'), ACTOR, []);
  check(
    'cmi5 bật: verb Initialized được phép + có context',
    initStmt !== null &&
      initStmt.verb.id === 'http://adlnet.gov/expapi/verbs/initialized' &&
      initStmt.context?.registration === 'reg-0001-test',
  );
  check(
    'cmi5 bật: verb attempted (bước FAIL) bị chặn',
    labEventToXapiStatement(labEvent(LAB_EVENT_WORKFLOW_STEP_FAIL, { reasonVi: 'sai' }), ACTOR, []) === null,
  );
  check(
    'cmi5 bật: verb experienced (gợi ý) bị chặn',
    labEventToXapiStatement(labEvent(LAB_EVENT_GUIDE_HINT_SHOWN), ACTOR, []) === null,
  );
  check(
    'cmi5 bật: verb interacted (đổi biến môi trường) bị chặn',
    labEventToXapiStatement(labEvent('ENV_VAR_CHANGE'), ACTOR, []) === null,
  );
  check('isCmi5VerbAllowed: Passed/Failed/Terminated được phép', isCmi5VerbAllowed('http://adlnet.gov/expapi/verbs/passed') && isCmi5VerbAllowed('http://adlnet.gov/expapi/verbs/failed') && isCmi5VerbAllowed('http://adlnet.gov/expapi/verbs/terminated'));
  check('isCmi5VerbAllowed: attempted/interacted KHÔNG được phép', !isCmi5VerbAllowed('http://adlnet.gov/expapi/verbs/attempted') && !isCmi5VerbAllowed('http://adlnet.gov/expapi/verbs/interacted'));
  const autoCfg = setCmi5Mode({ enabled: true, registration: '' });
  check('cmi5 bật không registration: tự sinh UUID dạng xxxxxxxx-...', /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(autoCfg.registration));
  setCmi5Mode({ enabled: false, registration: '', sessionId: undefined });
  check(
    'cmi5 tắt lại: bước FAIL phát bình thường, không context',
    (() => {
      const s = labEventToXapiStatement(labEvent(LAB_EVENT_WORKFLOW_STEP_FAIL, { reasonVi: 'sai' }), ACTOR, []);
      return s !== null && s.context === undefined;
    })(),
  );

  // --- (B) LTI launch params ---
  console.log('-- (B) LTI launch params (chỉ hiển thị) --');
  const p = parseLtiLaunchParams('?lti_user=Nguyen%20Van%20An&lti_course=KHTN8');
  check('parse lti_user/lti_course đúng', p.user === 'Nguyen Van An' && p.course === 'KHTN8' && p.present === true);
  const empty = parseLtiLaunchParams('');
  check('không có param: present=false', empty.present === false && empty.user === null && empty.course === null);
  const partial = parseLtiLaunchParams('?lti_user=%20%20');
  check('param rỗng sau trim: coi như không có', partial.user === null && partial.present === false);

  // --- (C) QTI item bank ---
  console.log('-- (C) QTI item bank --');
  check(
    'preset có đúng 8 misconception (Vòng 11 thêm MISCONCEPTION_MENISCUS_PARALLAX)',
    SOCRATIC_MISCONCEPTIONS_PRESET.length === 8,
  );
  const qtiFiles = existsSync(QTI_DIR) ? readdirSync(QTI_DIR).filter((f) => f.endsWith('.xml')) : [];
  check('sinh đúng 8 file QTI (1 file / 1 misconception)', qtiFiles.length === 8, `thấy ${qtiFiles.length} file`);
  let qtiAllOk = true;
  for (const m of SOCRATIC_MISCONCEPTIONS_PRESET) {
    const file = join(QTI_DIR, `${m.id}.xml`);
    if (!existsSync(file)) {
      qtiAllOk = false;
      continue;
    }
    const xml = readFileSync(file, 'utf8');
    const correct = m.options.find((o) => o.isCorrectUnderstanding);
    const correctOk = !!correct && xml.includes(`<value>${correct.id}</value>`);
    const scoreOk = xml.includes('identifier="SCORE"') && xml.includes('baseType="float"');
    const feedbackOk = m.options.every((o) => xml.includes(`identifier="${o.id}" showHide="show"`));
    const triggerNoteOk = xml.includes(m.triggerCondition);
    if (!correctOk || !scoreOk || !feedbackOk || !triggerNoteOk) qtiAllOk = false;
  }
  check('7 item QTI: đúng correctResponse + SCORE + modalFeedback từng option + ghi chú trigger', qtiAllOk);

  // --- (D) cmi5.xml ---
  console.log('-- (D) cmi5.xml --');
  check('tồn tại public/cmi5.xml', existsSync(CMI5_XML));
  const cmi5 = existsSync(CMI5_XML) ? readFileSync(CMI5_XML, 'utf8') : '';
  const auCount = (cmi5.match(/<au id="/g) || []).length;
  check('cmi5.xml có đúng 15 AU', auCount === 15, `thấy ${auCount}`);
  check(
    'cmi5.xml: 1 AU / 1 workflow WF-01..WF-15',
    Array.from({ length: 15 }, (_, i) => `AU_WF-${String(i + 1).padStart(2, '0')}`).every((id) =>
      cmi5.includes(`id="${id}"`),
    ),
  );

  // --- (E) SCORM RTE shim ---
  console.log('-- (E) SCORM RTE shim --');
  clearOutbox();
  check('detectScormRteApi: thấy API giả lập', detectScormRteApi() !== null);
  const installed = installScormRteShim();
  check('installScormRteShim: installed=true khi có API', installed.installed === true);
  const win = (globalThis as unknown as { window: { API_1484_11: ScormRteApi } }).window;
  const api = win.API_1484_11;
  check('Initialize("") trả true + ghi statement initialized vào outbox', (() => {
    const r = api.Initialize('');
    const entries = loadOutbox();
    return (
      r === 'true' &&
      entries.some((e) => e.statement.verb.id === 'http://adlnet.gov/expapi/verbs/initialized')
    );
  })());
  check('SetValue cmi.score.scaled=0.85: ghi completed scaled 0.85 vào outbox', (() => {
    const r = api.SetValue('cmi.score.scaled', '0.85');
    const entries = loadOutbox();
    return (
      r === 'true' &&
      getLastScoreScaled() === 0.85 &&
      entries.some((e) => e.statement.result?.score?.scaled === 0.85)
    );
  })());
  check('GetValue cmi.score.scaled trả 0.85', api.GetValue('cmi.score.scaled') === '0.85');
  check('SetValue cmi.score.scaled=1.5 (vượt 0..1): bị bỏ qua, giữ 0.85', (() => {
    api.SetValue('cmi.score.scaled', '1.5');
    return getLastScoreScaled() === 0.85;
  })());
  check('Terminate("") trả true + ghi completed (điểm cuối) vào outbox', (() => {
    const before = loadOutbox().length;
    const r = api.Terminate('');
    const entries = loadOutbox();
    return (
      r === 'true' &&
      entries.length > before &&
      entries[entries.length - 1].statement.result?.score?.scaled === 0.85
    );
  })());
  check('SetValue khác (cmi.location): chuyển tiếp, không ghi outbox thêm', (() => {
    const before = loadOutbox().length;
    const r = api.SetValue('cmi.location', 'WF-08');
    return r === 'true' && loadOutbox().length === before;
  })());
  // Không có API → không cài được.
  delete (win as unknown as Record<string, unknown>).API_1484_11;
  const noApi = installScormRteShim();
  check('không có window.API_1484_11: install trả installed=false', noApi.installed === false);

  // --- (F) Gói SCORM zip ---
  console.log('-- (F) Gói SCORM zip --');
  check('tồn tại openlab3d-scorm-2.5.0.zip', existsSync(SCORM_ZIP));
  if (existsSync(SCORM_ZIP)) {
    const zip = await JSZip.loadAsync(readFileSync(SCORM_ZIP));
    const names = Object.keys(zip.files);
    check('zip mở được bằng jszip', names.length > 0);
    check('zip có index.html', names.includes('index.html'));
    check('zip có imsmanifest.xml', names.includes('imsmanifest.xml'));
    check('zip có cmi5.xml', names.includes('cmi5.xml'));
    check('zip KHÔNG chứa hand-tracking/', !names.some((n) => n.startsWith('hand-tracking/')));
    const manifest = await zip.file('imsmanifest.xml')!.async('string');
    const itemCount = (manifest.match(/<item identifier=/g) || []).length;
    check('imsmanifest.xml trong zip có 15 item', itemCount === 15, `thấy ${itemCount}`);
    check(
      'imsmanifest.xml: 15 item đều trỏ RES_OPENLAB3D',
      (manifest.match(/identifierref="RES_OPENLAB3D"/g) || []).length === 15,
    );
  }

  // --- (G) Stub grade passback giữ nguyên ---
  console.log('-- (G) Stub LTI grade passback --');
  // Vòng 10: submitGradePassback đã async từ Vòng 9 (fetch thật khi có
  // window). Script này mock window nên gỡ mock trước khi gọi để hàm đi
  // nhánh not-configured (không có window → không thể có cookie session
  // LTI) — đúng ý nghĩa stub; phần (G) là mục cuối, gỡ mock không ảnh
  // hưởng gì sau đó.
  delete (globalThis as unknown as { window?: unknown }).window;
  const gp = await submitGradePassback({ workflowId: 'WF-08', score0to100: 85 });
  check(
    'submitGradePassback vẫn là stub not-configured, cần 6 mục (đã thêm token endpoint)',
    gp.status === 'not-configured' && gp.neededFromSchool.length === 6 &&
      gp.neededFromSchool.includes('token_endpoint_url'),
  );

  console.log(`\n== KẾT QUẢ: ${passed} PASS, ${failed} FAIL ==`);
  if (failed > 0) {
    console.log('Thất bại:');
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack ?? err.message : err);
  process.exit(1);
});
