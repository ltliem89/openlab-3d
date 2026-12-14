/**
 * Vòng 64 — WF-11 hoàn thành bằng tay + F1 (gói V64-GOI-CODE.md §2/§4.2,
 * kiểm định MUSE-D 0 P0/0 P1/7 P2; cây nền 70c7f08 = v262 + V56-FIX P2 +
 * V59 + V63 — cổng giai đoạn B đã mở: script V63 63/0 trên cây nền).
 *
 * §0 F1 tầng engine + khóa code: startWorkflow WF-11/id lạ, reset 2 bộ đếm,
 *    modal/App/viewport nối đúng cầu CustomEvent, không import engine/barrel
 *    ở modal/App, F1b entry thủ công + luật không cướp (pickPilotWorkflow
 *    thật), PILOT_WORKFLOWS không có WF-11, i18n curriculum.startWorkflow.
 * §1 đồng hồ qua con trỏ: 3 attribute đúng key, handler/disabled giữ nguyên,
 *    allowlist toàn src/ = đúng 360 key (237 tới 13/12 + 120 key GĐ1 làn C + 3 camera-personal-* làn B2 14/12/2026 (sidebar/tray/HUD thiết yếu + tool-place)),
 *    hằng số máy con trỏ V53 không đổi,
 *    hint s3c nối câu dạy bấm đồng hồ (không số tick/W trong câu mới).
 * §2 detector HEATER_NO_PROTECTION đường tay: fixture 4 bước (cốc trên lưới
 *    → châm lửa → cầm cốc → thả lệch 0,06–0,15 m) + biên bảo vệ lưới +
 *    khóa đúng 1 điểm gọi trigger. Luật detector không sửa ở V64.
 * §3 end-to-end 2 giai đoạn: s1 tay → s1k; tap bị từ chối (predicate stack
 *    thật + khóa đọc code đúng 1 notify/1 return/đếm tap); châm đúng → s2b;
 *    giai đoạn B (chỉ khi probe V63 xanh: s2 kiểm lại stack key phương án
 *    (1) s1h/s1i/s1j + s3d 22 s tạm): s2 đèn lệch → s1j (slot s2d), cốc lệch
 *    → s1h/s1i (slot s2e), s3f cốc rời lưới kiểm trước s3c, biên s3d
 *    21,99 fail / 22,00 pass, mô hình tick App (+1,5 °C / +0,45 s mỗi
 *    450 ms — khóa hằng tick trong App.tsx), preset không gọi (3 điểm gọi
 *    không đổi + recordedTimeS = 0 trước Bắt đầu), luồng engine trọn
 *    s1→s2→s3→hoàn thành. Probe giai đoạn B fail → các assert B ghi
 *    "BỊ CHẶN — chờ V63" (không đếm PASS/FAIL), giai đoạn A assert s2c.
 * §4 bộ đếm M8 + orbit: cửa sổ 5 s đo bằng predicate wasRecent với now tiêm
 *    (+3 s còn arm / +6 s hết arm — quy trình reset + chờ > 5 s chặn được
 *    dương tính giả của nút đồng hồ), camera-orbit đếm riêng không vào
 *    cổng "0 chuột", reset cả 2 số ở startWorkflow, stop giữ số cuối.
 * §6 khóa + chunk: registry tap-3D 11 HandButtonId (8 gốc V61 +
 *    balance-power V68 + photogate-release/reset V75), không key guard s2d/s2e/s3f do V64 tạo (phương án (1)),
 *    s3d t < 22, chunk chính thật < trần cứng 1.048.576 B.
 * §5 hồi quy chạy riêng ngoài script (V63/V59/V61/V62/V31/V36 — xem báo cáo
 *    coder V64-CODER-REPORT.md).
 *
 * Cách đếm (P2 V64-07): mỗi lời gọi check() = 1 assert; dòng INFO/BỊ CHẶN/
 * CHƯA ĐO không đếm. Mọi assert đo trạng thái thật (import engine/guard/
 * detector/bộ đếm thật, fixture instance thật) hoặc khóa đọc code ghi rõ.
 * Mục không kiểm được bằng tsx (click DOM thật qua dwell/chụm, đúng 1 toast,
 * modal Socrates 1 lần/mount, tap thân đồng hồ chọn instance trên UI thật,
 * dwell trên nút disabled, thời gian bấm đồng hồ bằng con trỏ) ghi CHƯA ĐO
 * ở cuối script — kiểm trình duyệt §4.3, không bịa PASS.
 *
 * Nhãn thế hệ s3d: 22 s tạm (V63-mở-rộng, tick 450 ms/+1,5 °C; thế hệ:
 * 18 s V62 → 22 s tạm V63 → 106 s TẠM C1 QĐ-48 → M0-2 đo thật). Assert §3
 * hết hiệu lực sau C1, chạy lại với ngưỡng M0-2.
 *
 * Chạy: npx tsx scripts/verify-vong64-wf11-tron-ven-tay.ts
 * (chunk §6 cần dist mới: chạy npx vite build trước.)
 */
import * as fs from 'node:fs';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import { checkWf11HeatingStack } from '../src/experiments/wf11HeatingStack';
import { experimentWorkflowEngine } from '../src/experiments/ExperimentWorkflowEngine';
import { getActiveWorkflowId } from '../src/experiments/activeWorkflowStore';
import {
  getCameraOrbitCount,
  getMouseInterventionCount,
  getWf11TapRejectionCount,
  getWf11TapRejectionLastKey,
  isRealMouseEvent,
  MOUSE_INTERVENTION_RECENT_MS,
  notePointerDownEvent,
  recordMouseIntervention,
  recordMouseInterventionIfRealMouse,
  recordWf11TapRejection,
  startMouseInterventionSession,
  wasRecentRealMousePointerDown,
} from '../src/experiments/mouseIntervention';
import { detectHeaterNoProtection } from '../src/domain/CognitiveNeuralEngine';
import {
  HAND_CURSOR_DWELL_MS,
  HAND_CURSOR_EDGE_DEADZONE_PX,
  HAND_CURSOR_ENTRY_HOLD_MS,
  HAND_CURSOR_MAGNET_PX,
  HAND_CURSOR_PINCH_HOLD_MS,
} from '../src/hand-tracking/handCursor';
import { HAND_BUTTON_SYNAPSE_EDGES } from '../src/hand-tracking/handButtonAnchors'; // V75: tách anchors khỏi handButtons
import {
  isPilotWorkflow,
  pickPilotWorkflow,
  PILOT_WORKFLOWS,
} from '../src/components/panels/guidePilotConfig';
import { GAUZE_SURFACE_Y_M } from '../src/three-runtime/gauzeSnap';
import type { SceneInstance } from '../src/domain/types';
import {
  translate,
  ensureViTableLoaded,
  ensureEnTableLoaded,
} from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = '') {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function info(text: string) {
  console.log(`  INFO: ${text}`);
}

const BKR = 'OL3D-EQP-BKR-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const THM = 'OL3D-EQP-THM-0001';
const STW = 'OL3D-EQP-STW-0001';
const GRD_POS: [number, number, number] = [0.3, 0, 0.1];

function mkInst(
  instanceId: string,
  assetId: string,
  pos: [number, number, number],
  slot = 'bench',
  extraState: Record<string, unknown> = {},
  visible = true,
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible,
    locked: false,
    labelVisible: false,
    instanceState: {
      attachmentSlot: slot as SceneInstance['instanceState']['attachmentSlot'],
      attachedToInstanceId: null,
      ...extraState,
    },
  };
}

/** Fixture stack WF-11 (mẫu script V63 §4): lưới + cốc + đèn + nhiệt kế + đồng hồ. */
function stackFx(opts: {
  bkrY?: number;
  bkrDx?: number;
  alcDx?: number;
  lit?: boolean;
  temp?: number;
  t?: number;
  running?: boolean;
  withBkr?: boolean;
  withGrd?: boolean;
  withAlc?: boolean;
} = {}): SceneInstance[] {
  const out: SceneInstance[] = [];
  if (opts.withGrd !== false) out.push(mkInst('fx-grd', GRD, [...GRD_POS]));
  if (opts.withBkr !== false)
    out.push(
      mkInst(
        'fx-bkr',
        BKR,
        [GRD_POS[0] + (opts.bkrDx ?? 0), opts.bkrY ?? GAUZE_SURFACE_Y_M, GRD_POS[2]],
        'on-gauze',
        { attachedToInstanceId: 'fx-grd' },
      ),
    );
  if (opts.withAlc !== false)
    out.push(
      mkInst('fx-alc', ALC, [GRD_POS[0] + (opts.alcDx ?? 0), 0, GRD_POS[2]], 'bench', {
        isFlameLit: opts.lit ?? true,
        isHeating: opts.lit ?? true,
      }),
    );
  out.push(
    mkInst('fx-thm', THM, [GRD_POS[0], 0.12, GRD_POS[2]], 'inside-vessel', {
      attachedToInstanceId: 'fx-bkr',
      temperatureC: opts.temp ?? 100,
    }),
  );
  out.push(
    mkInst('fx-stw', STW, [0, 0, 0.2], 'bench', {
      recordedTimeS: opts.t ?? 30,
      isTimerRunning: opts.running ?? false,
    }),
  );
  return out;
}

const guard1 = EXPERIMENT_WORKFLOWS['WF-11'].steps.find((s) => s.stepIndex === 1)!.validationGuard;
const guard2 = EXPERIMENT_WORKFLOWS['WF-11'].steps.find((s) => s.stepIndex === 2)!.validationGuard;
const guard3 = EXPERIMENT_WORKFLOWS['WF-11'].steps.find((s) => s.stepIndex === 3)!.validationGuard;

const readSrc = (rel: string) =>
  fs.readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');
const appSrc = readSrc('App.tsx');
const vpSrc = readSrc('three-runtime/LabViewport3D.tsx');
const modalSrc = readSrc('components/modals/CurriculumMapModal.tsx');
const inspectorSrc = readSrc('components/panels/DeviceControlInspector.tsx');
const miSrc = readSrc('experiments/mouseIntervention.ts');
const wfSrc = readSrc('experiments/ExperimentWorkflows.ts');
const cneSrc = readSrc('domain/CognitiveNeuralEngine.ts');

// ── §0: F1 tầng engine + khóa code ──────────────────────────────────────────
console.log('--- §0: F1 (mở bài qua modal) + F1b + khóa code ---');
{
  // Reset thật: ghi số đếm trước, startWorkflow phải đưa cả 2 về 0.
  startMouseInterventionSession('WF-11');
  recordMouseIntervention('canvas-drag');
  recordMouseIntervention('camera-orbit');
  const started = experimentWorkflowEngine.startWorkflow('WF-11');
  check(started === true, "§0 F1: startWorkflow('WF-11') → true (đường listener viewport gọi)");
  check(
    experimentWorkflowEngine.getActiveWorkflow()?.workflowId === 'WF-11' &&
      getActiveWorkflowId() === 'WF-11',
    "§0 F1: workflow đang chạy = WF-11 (engine + mirror activeWorkflowStore cho App)",
  );
  check(
    experimentWorkflowEngine.getProgressState().stepIndex === 1,
    '§0 F1: sau start, bước hiện tại = 1 (card bước 1 qua F1b)',
  );
  check(
    getMouseInterventionCount() === 0 && getCameraOrbitCount() === 0,
    '§0 F1: startWorkflow reset cả 2 bộ đếm (chuột + orbit) về 0',
    `count=${getMouseInterventionCount()} orbit=${getCameraOrbitCount()}`,
  );
  const badStart = experimentWorkflowEngine.startWorkflow('WF-XX');
  check(
    badStart === false &&
      experimentWorkflowEngine.getActiveWorkflow()?.workflowId === 'WF-11',
    "§0 F1: startWorkflow('WF-XX') → false, WF-11 đang chạy không đổi trạng thái",
  );

  // Khóa code cầu nối CustomEvent (đọc code thật).
  check(
    modalSrc.includes('onSelectWorkflow?: (workflowId: string) => void') &&
      modalSrc.includes('data-hand-clickable="workflow-select"') &&
      modalSrc.includes("t('curriculum.startWorkflow')") &&
      modalSrc.includes('onSelectWorkflow?.(row.workflowId)'),
    '§0 khóa modal: prop onSelectWorkflow? + nút workflow-select mọi dòng + nhãn i18n',
  );
  check(
    !modalSrc.includes('ExperimentWorkflowEngine') &&
      !modalSrc.includes('experimentWorkflowEngine') &&
      modalSrc.includes("from '../../experiments/ExperimentWorkflows'"),
    '§0 khóa modal: không import engine (chỉ dataset tĩnh — cấm 2 singleton)',
  );
  check(
    appSrc.includes('onSelectWorkflow={') &&
      appSrc.includes("new CustomEvent('openlab:start-workflow'") &&
      appSrc.includes('setShowCurriculumMap(false)'),
    '§0 khóa App: callback dispatch openlab:start-workflow + đóng modal',
  );
  check(
    !appSrc.includes('experimentWorkflowEngine') && !appSrc.includes("from './experiments'"),
    '§0 khóa App: không import engine, không import barrel ./experiments',
  );
  check(
    vpSrc.includes("addEventListener('openlab:start-workflow'") &&
      vpSrc.includes("removeEventListener('openlab:start-workflow'") &&
      vpSrc.includes('experimentWorkflowEngine.startWorkflow(workflowId)'),
    '§0 khóa viewport: listener openlab:start-workflow gọi startWorkflow + gỡ khi unmount',
  );

  // F1b: hành vi thật của pickPilotWorkflow/isPilotWorkflow + khóa code tổng hợp entry.
  check(
    PILOT_WORKFLOWS.length === 3 && !PILOT_WORKFLOWS.some((e) => e.workflowId === 'WF-11'),
    '§0 F1b: PILOT_WORKFLOWS vẫn 3 workflow (WF-08/01/12), không thêm WF-11',
  );
  check(
    isPilotWorkflow('WF-11') === false &&
      pickPilotWorkflow(stackFx({}), 'WF-11') === null,
    '§0 F1b: WF-11 đang chạy → pickPilotWorkflow = null (luật không cướp giữ nguyên)',
  );
  check(
    vpSrc.includes('triggerAssetIds: []') &&
      vpSrc.includes('!isPilotWorkflow(activeId)') &&
      vpSrc.includes('if (activeId && isPilotWorkflow(activeId)) engine.stopWorkflow()'),
    '§0 khóa F1b: entry thủ công tổng hợp khi activeId không-thí-điểm; auto-stop vẫn chỉ khi isPilotWorkflow',
  );
  check(
    translate('vi', 'curriculum.startWorkflow') === 'Bắt đầu bài' &&
      translate('en', 'curriculum.startWorkflow') === 'Start lesson',
    '§0 i18n: curriculum.startWorkflow vi "Bắt đầu bài" / en "Start lesson"',
  );
}

// ── §1: Đồng hồ qua con trỏ ─────────────────────────────────────────────────
console.log('--- §1: Đồng hồ bấm giây qua con trỏ-tay ---');
{
  const attrCount = (key: string) =>
    (inspectorSrc.match(new RegExp(`data-hand-clickable="${key}"`, 'g')) ?? []).length;
  check(
    attrCount('stopwatch-start') === 1 &&
      attrCount('stopwatch-stop') === 1 &&
      attrCount('stopwatch-reset') === 1,
    '§1: đúng 1 attribute mỗi nút đồng hồ (stopwatch-start/stop/reset)',
  );
  check(
    inspectorSrc.includes('disabled={currentState.isTimerRunning === true}') &&
      inspectorSrc.includes('disabled={currentState.isTimerRunning !== true}'),
    '§1: disabled giữ nguyên (Bắt đầu khóa khi đang chạy; Dừng khóa khi đã dừng)',
  );
  const swEnd = inspectorSrc.indexOf('Vòng 75 (B4)');
  const swBlock = inspectorSrc.slice(
    inspectorSrc.indexOf("proceduralArchetype === 'digital-stopwatch'"),
    swEnd > 0 ? swEnd : inspectorSrc.indexOf('BẢNG THAO TÁC THỰC HÀNH'),
  ); // V75: khối photogate nằm sau khối đồng hồ — cắt đúng khối đồng hồ để đếm disabled
  check(
    (swBlock.match(/disabled=/g) ?? []).length === 2 &&
      swBlock.includes('{ isTimerRunning: true }') &&
      swBlock.includes('{ isTimerRunning: false }') &&
      swBlock.includes('recordedTimeS: 0,'),
    '§1: handler 3 nút giữ nguyên; Đặt lại luôn bật (parity chuột, dwell 700 ms chống bấm nhầm)',
  );

  // Allowlist toàn src/ = đúng 360 key (re-baseline tích hợp 14/12/2026: 357 làn C + 3 camera-personal-* làn B2; GĐ1 làn C: 237 + 120 sidebar/tray/HUD; re-baseline 13/12/2026: 235 + module-security-confirm-all của sửa P0-5; trước đó 11/12/2026 làn E: 52 key tới V80 + 182 key làn B tay điều khiển hộp thoại; expected dưới là tập con gốc phải còn).
  const keys = new Set<string>();
  const walk = (dir: URL) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const child = new URL(`${ent.name}${ent.isDirectory() ? '/' : ''}`, dir);
      if (ent.isDirectory()) walk(child);
      else if (/\.(ts|tsx)$/.test(ent.name)) {
        const text = fs.readFileSync(child, 'utf8');
        for (const m of text.matchAll(/data-hand-clickable="([^"]+)"/g)) keys.add(m[1]);
      }
    }
  };
  walk(new URL('../src/', import.meta.url));
  const expected = [
    'camera-expand', 'camera-minimize', 'cursor-exit',
    'explorer-tab-environments', 'explorer-tab-equipment', 'explorer-tab-kits',
    'guide-hide', 'guide-show', 'step-jump', 'step-next', 'tool-select',
    'stopwatch-start', 'stopwatch-stop', 'stopwatch-reset', 'workflow-select',
    'photogate-release', 'photogate-reset', 'pour-to-beaker',
    'neural-challenge', 'neural-close', 'neural-deploy-cluster', 'neural-detail-open',
    'neural-device-add', 'neural-device-card', 'neural-drawer-close', 'neural-drawer-edge',
    'neural-drawer-toggle', 'neural-experiment', 'neural-experiment-clear',
    'neural-experiment-dismiss', 'neural-export-png', 'neural-fullscreen', 'neural-help',
    'neural-layout', 'neural-minimize', 'neural-mode', 'neural-node-deselect', 'neural-open',
    'neural-popup-close', 'neural-popup-deploy', 'neural-popup-listen', 'neural-reset',
    'neural-search-clear', 'neural-sidebar-close', 'neural-sidebar-open', 'neural-signal',
    'neural-sound', 'neural-theme', 'neural-view-canvas', 'neural-view-table',
    'neural-zoom-in', 'neural-zoom-out',
  ];
  check(
    keys.size === 360 && expected.every((k) => keys.has(k)),
    '§1: allowlist data-hand-clickable toàn src/ = đúng 360 key (237 tới 13/12 + 120 key GĐ1 làn C + 3 camera-personal-* làn B2 14/12/2026 (sidebar/tray/HUD thiết yếu + tool-place))',
    `keys=${[...keys].sort().join(',')}`,
  );

  check(
    HAND_CURSOR_DWELL_MS === 700 &&
      HAND_CURSOR_PINCH_HOLD_MS === 150 &&
      HAND_CURSOR_ENTRY_HOLD_MS === 800 &&
      HAND_CURSOR_MAGNET_PX === 24 &&
      HAND_CURSOR_EDGE_DEADZONE_PX === 12,
    '§1: hằng số máy con trỏ V53 không đổi (dwell 700 / chụm 150 / vào chế độ 800 / nam châm 24 / vùng chết 12)',
  );

  const s3c = guard3(stackFx({ temp: 50, t: 0 }));
  const addedHint = (s3c.hintVi ?? '').split('. Bấm Bắt đầu')[1] ?? '';
  check(
    s3c.reasonKey === 'guard.wf11.s3c' &&
      (s3c.hintVi ?? '').startsWith('Để đèn cháy và theo dõi nhiệt kế tăng ~1,5 °C mỗi nhịp') &&
      (s3c.hintVi ?? '').includes('Bấm Bắt đầu trên đồng hồ khi châm lửa') &&
      (s3c.hintVi ?? '').includes('chế độ con trỏ'),
    '§1 hint s3c: nối câu dạy bấm đồng hồ bằng tay, giữ nguyên câu gốc',
    `hint=${s3c.hintVi}`,
  );
  check(
    addedHint.length > 0 && !/\d/.test(addedHint),
    '§1 hint s3c: câu mới không số tick / không số W (QĐ-44)',
    `added=${addedHint}`,
  );
}

// ── §2: Detector HEATER_NO_PROTECTION đường tay ─────────────────────────────
console.log('--- §2: Detector đun không lưới bảo vệ (fixture 4 bước) ---');
{
  // Bước 1+2: cốc trên lưới, đèn dưới vòng, đã châm lửa → được bảo vệ.
  check(
    detectHeaterNoProtection(stackFx({})) === false,
    '§2 bước 1–2: cốc đúng lưới + đèn cháy → false (lưới bảo vệ, không trigger oan)',
  );
  // Bước 3+4: cầm cốc lên, thả lệch 0,10 m (dải trượt gần 0,06–0,15), đèn vẫn cháy.
  check(
    detectHeaterNoProtection(stackFx({ bkrDx: 0.1, bkrY: 0 })) === true,
    '§2 bước 3–4: thả lệch lưới 0,10 m khi đèn cháy → true (trigger HEATER_NO_PROTECTION)',
  );
  check(
    detectHeaterNoProtection(stackFx({ bkrDx: 0.1, bkrY: 0, lit: false })) === false,
    '§2: thả lệch khi đèn tắt → false',
  );
  check(
    detectHeaterNoProtection(stackFx({ bkrDx: 0.4, bkrY: 0 })) === false,
    '§2: cốc lệch nhưng ngoài 0,35 m của đèn → false',
  );
  check(
    detectHeaterNoProtection(stackFx({ bkrDx: 0.1, bkrY: 0.4 })) === false,
    '§2: dy ngoài [−0,05, 0,35] (cốc cao 0,40 m) → false',
  );
  check(
    detectHeaterNoProtection(stackFx({ bkrDx: 0.049 })) === false &&
      detectHeaterNoProtection(stackFx({ bkrDx: 0.051, bkrY: GAUZE_SURFACE_Y_M })) === true,
    '§2 biên bảo vệ: XZ cốc–lưới 0,049 m → được bảo vệ (false); 0,051 m → mất bảo vệ (true)',
  );
  check(
    (cneSrc.match(/tryTriggerMisconceptionOnce\('heater_no_protection'\)/g) ?? []).length === 1,
    '§2 khóa: đúng 1 điểm gọi trigger heater_no_protection (trigger 1 lần/mount — kiểm trình duyệt)',
  );
}

// ── §3: End-to-end 2 giai đoạn ──────────────────────────────────────────────
console.log('--- §3: End-to-end WF-11 bằng tay (2 giai đoạn) ---');
{
  // Probe giai đoạn B: V63 xanh kèm §2.3 (s2 kiểm lại stack + s3d 22 s).
  const probeS2 = guard2(stackFx({ alcDx: 0.09 }));
  const probeS3d = guard3(stackFx({ temp: 100, t: 21.99 }));
  const stageB =
    probeS2.reasonKey === 'guard.wf11.s1j' && probeS3d.reasonKey === 'guard.wf11.s3d';
  info(
    stageB
      ? 'giai đoạn B đang hoạt động (probe: s2 đèn lệch → s1j, s3d 21,99 → s3d — V63 phương án (1) đã land)'
      : 'giai đoạn B CHƯA mở (probe V63 fail) — assert B ghi BỊ CHẶN, giai đoạn A assert s2c',
  );

  // s1 bằng tay (nền V63): cốc lên lưới + nhiệt kế cắm + đèn dưới vòng.
  const s1 = guard1(stackFx({ lit: false }));
  check(
    s1.isPassed && s1.reasonKey === 'guard.wf11.s1k',
    '§3 s1: stack tay đủ (cốc trên lưới, nhiệt kế trong cốc, đèn dưới vòng) → pass s1k',
    `g=${JSON.stringify(s1)}`,
  );

  // Tap bị từ chối: predicate stack thật (cùng nguồn handler App dùng).
  const rejectedFx = stackFx({ bkrY: 0, lit: false });
  const stackRej = checkWf11HeatingStack(rejectedFx);
  const alcAfter = rejectedFx.find((i) => i.assetId === ALC)!;
  const litAfterReject = stackRej.ok ? true : alcAfter.instanceState.isFlameLit === true;
  check(
    !stackRej.ok && stackRej.reasonKey === 'guard.wf11.s1h' && litAfterReject === false,
    '§3 tap bị từ chối: cốc trên bàn y=0 → lý do đầu tiên s1h, lửa không cháy (handler không lật lửa)',
    `stack=${JSON.stringify(stackRej)}`,
  );
  check(
    checkWf11HeatingStack(stackFx({ bkrDx: 0.06, lit: false })).reasonKey === 'guard.wf11.s1i' &&
      checkWf11HeatingStack(stackFx({ alcDx: 0.09, lit: false })).reasonKey === 'guard.wf11.s1j',
    '§3 tap bị từ chối: cốc lệch tâm ở cao độ lưới → s1i; đèn lệch vòng → s1j (thứ tự stack)',
  );
  // Khóa đọc code: nhánh guard tầng hành động đúng 1 notify + 1 return + đếm tap.
  const guardBranchStart = appSrc.indexOf("if (nextLit && getActiveWorkflowId() === 'WF-11')");
  const guardBranch = appSrc.slice(
    guardBranchStart,
    appSrc.indexOf('setScene((prev)', guardBranchStart),
  );
  check(
    guardBranchStart > 0 &&
      (guardBranch.match(/notify\(/g) ?? []).length === 1 &&
      (guardBranch.match(/return;/g) ?? []).length === 1 &&
      guardBranch.includes('recordWf11TapRejection(stack.reasonKey)'),
    '§3 khóa handler: nhánh từ chối đúng 1 notify + 1 return + đếm tap (đếm toast thật = kiểm trình duyệt)',
  );
  experimentWorkflowEngine.startWorkflow('WF-11');
  check(
    getWf11TapRejectionCount() === 0,
    '§3 tap: phiên mới → đếm tap bị từ chối = 0',
  );
  if (!stackRej.ok) recordWf11TapRejection(stackRej.reasonKey);
  check(
    getWf11TapRejectionCount() === 1 && getWf11TapRejectionLastKey() === 'guard.wf11.s1h',
    '§3 tap: 1 lần từ chối → đếm 1, lastKey = s1h (key đầu tiên fail)',
  );

  // Chấm bước 2 sau tap bị từ chối + châm đúng.
  if (stageB) {
    const s2Rej = guard2(rejectedFx);
    check(
      !s2Rej.isPassed && s2Rej.reasonKey === 'guard.wf11.s1h',
      '§3 giai đoạn B: chấm s2 sau tap bị từ chối (cốc trên bàn) → fail s1h (slot s2e, key (1))',
      `g=${JSON.stringify(s2Rej)}`,
    );
    const s2Lamp = guard2(stackFx({ alcDx: 0.09 }));
    check(
      !s2Lamp.isPassed && s2Lamp.reasonKey === 'guard.wf11.s1j',
      '§3 giai đoạn B: s2 đèn lệch vòng + lửa cháy → fail s1j (slot s2d, key (1))',
      `g=${JSON.stringify(s2Lamp)}`,
    );
    const s2Xz = guard2(stackFx({ bkrDx: 0.06 }));
    check(
      !s2Xz.isPassed && s2Xz.reasonKey === 'guard.wf11.s1i',
      '§3 giai đoạn B: s2 cốc lệch lưới XZ 0,06 m → fail s1i (slot s2e, key (1))',
      `g=${JSON.stringify(s2Xz)}`,
    );
  } else {
    const s2RejA = guard2(rejectedFx);
    check(
      !s2RejA.isPassed && s2RejA.reasonKey === 'guard.wf11.s2c',
      '§3 giai đoạn A: chấm s2 sau tap bị từ chối → fail s2c (đèn chưa châm lửa)',
      `g=${JSON.stringify(s2RejA)}`,
    );
    info('BỊ CHẶN — chờ V63: assert s2 slot s2d/s2e + s3f + biên s3d 22 s (không đếm)');
  }
  const s2Unlit = guard2(stackFx({ lit: false }));
  check(
    !s2Unlit.isPassed && s2Unlit.reasonKey === 'guard.wf11.s2c',
    '§3 s2: stack đủ, chưa châm lửa → fail s2c',
    `g=${JSON.stringify(s2Unlit)}`,
  );
  const s2Pass = guard2(stackFx({}));
  check(
    s2Pass.isPassed && s2Pass.reasonKey === 'guard.wf11.s2b',
    '§3 s2: tap châm đúng thứ tự (stack đủ) → lửa cháy, pass s2b',
    `g=${JSON.stringify(s2Pass)}`,
  );

  // Bấm Bắt đầu + đun: mô hình tick theo hằng thật trong App.tsx.
  check(
    appSrc.includes('curT + 1.5') && appSrc.includes('+ 0.45') && appSrc.includes('}, 450);'),
    '§3 khóa tick: App đun +1,5 °C/tick, đồng hồ +0,45 s/tick, nhịp 450 ms (mô hình dưới đây theo đúng hằng này)',
  );
  const tickFx = stackFx({ temp: 25, t: 0, running: true });
  const thmFx = tickFx.find((i) => i.assetId === THM)!;
  const stwFx = tickFx.find((i) => i.assetId === STW)!;
  const applyTicks = (n: number) => {
    for (let k = 0; k < n; k++) {
      const curT = Number(thmFx.instanceState.temperatureC ?? 25);
      if (curT < 100) thmFx.instanceState.temperatureC = Math.min(100, Number((curT + 1.5).toFixed(1)));
      if (stwFx.instanceState.isTimerRunning === true)
        stwFx.instanceState.recordedTimeS = Number(stwFx.instanceState.recordedTimeS ?? 0) + 0.45;
    }
  };
  applyTicks(49);
  const after49 = guard3(tickFx);
  check(
    !after49.isPassed && after49.reasonKey === 'guard.wf11.s3c',
    '§3 đun: 49 tick → T = 98,5 °C → fail s3c (chưa tới 99,5)',
    `T=${thmFx.instanceState.temperatureC} t=${stwFx.instanceState.recordedTimeS} g=${JSON.stringify(after49)}`,
  );
  applyTicks(1);
  const after50 = guard3(tickFx);
  check(
    after50.isPassed && after50.reasonKey === 'guard.wf11.s3e',
    '§3 đun: 50 tick → T = 100 °C, t = 22,5 s → pass s3e (Bắt đầu đã bấm, Dừng tại sôi)',
    `T=${thmFx.instanceState.temperatureC} t=${stwFx.instanceState.recordedTimeS} g=${JSON.stringify(after50)}`,
  );
  const noStartFx = stackFx({ temp: 25, t: 0, running: false });
  const thmNo = noStartFx.find((i) => i.assetId === THM)!;
  for (let k = 0; k < 50; k++) {
    const curT = Number(thmNo.instanceState.temperatureC ?? 25);
    if (curT < 100) thmNo.instanceState.temperatureC = Math.min(100, Number((curT + 1.5).toFixed(1)));
  }
  const noStart = guard3(noStartFx);
  check(
    !noStart.isPassed && noStart.reasonKey === 'guard.wf11.s3d',
    '§3 preset: chưa bấm Bắt đầu (recordedTimeS = 0) → s3d fail dù T = 100 (số chỉ tăng sau Bắt đầu)',
    `g=${JSON.stringify(noStart)}`,
  );

  if (stageB) {
    const s3dLo = guard3(stackFx({ temp: 100, t: 21.99 }));
    check(
      !s3dLo.isPassed && s3dLo.reasonKey === 'guard.wf11.s3d',
      '§3 giai đoạn B s3d: t = 21,99 s → fail s3d (ngưỡng 22 s tạm)',
      `g=${JSON.stringify(s3dLo)}`,
    );
    const s3dHi = guard3(stackFx({ temp: 100, t: 22 }));
    check(
      s3dHi.isPassed && s3dHi.reasonKey === 'guard.wf11.s3e',
      '§3 giai đoạn B s3d: t = 22,00 s → pass s3e',
      `g=${JSON.stringify(s3dHi)}`,
    );
    const s3Off = guard3(stackFx({ bkrY: 0, temp: 100, t: 30 }));
    check(
      !s3Off.isPassed && s3Off.reasonKey === 'guard.wf11.s1h',
      '§3 giai đoạn B s3f: cốc rời lưới + T = 100 → fail s1h (kiểm trước s3c, không pass)',
      `g=${JSON.stringify(s3Off)}`,
    );
    const s3Cold = guard3(stackFx({ temp: 50, t: 30 }));
    check(
      !s3Cold.isPassed && s3Cold.reasonKey === 'guard.wf11.s3c',
      '§3 giai đoạn B: cốc trên lưới + T = 50 → fail s3c (s3f pass rồi mới đọc T)',
      `g=${JSON.stringify(s3Cold)}`,
    );
  }

  // Khóa preset QĐ-45: 3 điểm gọi không đổi, đường tay không gọi preset.
  check(
    (appSrc.match(/placeThermalBenchIfOnShelf\(prev\.instances/g) ?? []).length === 3 &&
      !readSrc('hand-tracking/handSession.ts').includes('placeThermalBenchIfOnShelf'),
    '§3 khóa preset: đúng 3 điểm gọi placeThermalBenchIfOnShelf (handler chuyển bước); handSession không gọi preset',
  );

  // Luồng engine trọn: s1 → s2 → s3 → hoàn thành (engine thật).
  experimentWorkflowEngine.startWorkflow('WF-11');
  const flowFx = stackFx({ lit: false, temp: 25, t: 0, running: false });
  const e1 = experimentWorkflowEngine.evaluateCurrentStep(flowFx);
  const adv1 = experimentWorkflowEngine.advanceStep(flowFx);
  check(
    e1.isPassed && e1.reasonKey === 'guard.wf11.s1k' && adv1.success &&
      experimentWorkflowEngine.getProgressState().stepIndex === 2,
    '§3 engine: bước 1 pass s1k → advance sang bước 2',
    `e1=${JSON.stringify(e1)} adv=${JSON.stringify(adv1)}`,
  );
  const advFail = experimentWorkflowEngine.advanceStep(flowFx);
  check(
    advFail.success === false &&
      experimentWorkflowEngine.getProgressState().stepIndex === 2,
    '§3 engine: bước 2 chưa châm lửa → advance bị từ chối, vẫn ở bước 2',
  );
  flowFx.find((i) => i.assetId === ALC)!.instanceState.isFlameLit = true;
  flowFx.find((i) => i.assetId === ALC)!.instanceState.isHeating = true;
  const adv2 = experimentWorkflowEngine.advanceStep(flowFx);
  check(
    adv2.success && experimentWorkflowEngine.getProgressState().stepIndex === 3,
    '§3 engine: châm lửa đúng → bước 2 pass, advance sang bước 3',
  );
  flowFx.find((i) => i.assetId === THM)!.instanceState.temperatureC = 100;
  flowFx.find((i) => i.assetId === STW)!.instanceState.recordedTimeS = 22.5;
  const adv3 = experimentWorkflowEngine.advanceStep(flowFx);
  check(
    adv3.success && adv3.isWorkflowFinished &&
      experimentWorkflowEngine.getProgressState().isCompleted === true,
    '§3 engine: T = 100 + t = 22,5 s → bước 3 pass, workflow hoàn thành',
    `adv=${JSON.stringify(adv3)}`,
  );
}

// ── §4: Bộ đếm M8 + orbit ───────────────────────────────────────────────────
console.log('--- §4: Bộ đếm M8 "0 chuột" + tách camera-orbit ---');
{
  // Cửa sổ 5 s: kiểm "chưa arm" TRƯỚC mọi pointerdown chuột thật trong tiến trình.
  startMouseInterventionSession('WF-11');
  check(
    recordMouseInterventionIfRealMouse('dom-control') === false && getMouseInterventionCount() === 0,
    '§4 cửa sổ: chưa có pointerdown (tay/bàn phím) → +0',
  );
  notePointerDownEvent({ isTrusted: false, pointerType: 'mouse' });
  notePointerDownEvent({ isTrusted: true, pointerType: 'pen' });
  notePointerDownEvent({ isTrusted: true, pointerType: 'touch' });
  check(
    isRealMouseEvent({ isTrusted: true, pointerType: 'mouse' }) === true &&
      recordMouseInterventionIfRealMouse('dom-control') === false &&
      getMouseInterventionCount() === 0,
    '§4 cửa sổ: pointerdown tổng hợp/bút/cảm ứng không arm → +0 (chỉ chuột thật)',
  );
  notePointerDownEvent({ isTrusted: true, pointerType: 'mouse' });
  const t0 = performance.now();
  check(
    recordMouseInterventionIfRealMouse('dom-control') === true && getMouseInterventionCount() === 1,
    '§4 cửa sổ: pointerdown chuột thật → +1 (đường dương tính giả của nút đồng hồ tồn tại — xem quy trình chờ > 5 s)',
  );
  check(
    MOUSE_INTERVENTION_RECENT_MS === 5000 &&
      wasRecentRealMousePointerDown(t0 + 3000) === true &&
      wasRecentRealMousePointerDown(t0 + 6000) === false,
    '§4 cửa sổ 5 s: +3 s còn arm (bấm tay bị đếm nhầm), +6 s hết arm (quy trình chờ > 5 s chặn được)',
  );
  check(
    miSrc.includes('if (!wasRecentRealMousePointerDown()) return false'),
    '§4 khóa: recordMouseInterventionIfRealMouse cổng theo wasRecentRealMousePointerDown (hết cửa sổ → +0)',
  );

  recordMouseIntervention('camera-orbit');
  check(
    getCameraOrbitCount() === 1 && getMouseInterventionCount() === 1,
    '§4 orbit: camera-orbit → orbit +1, số đếm M8 không đổi',
  );
  recordMouseIntervention('canvas-drag');
  recordMouseIntervention('dom-control');
  check(
    getMouseInterventionCount() === 3 && getCameraOrbitCount() === 1,
    '§4: canvas-drag + dom-control → số đếm M8 +2 (orbit giữ riêng)',
  );
  check(
    (vpSrc.match(/recordMouseIntervention\('camera-orbit'\)/g) ?? []).length === 1 &&
      (vpSrc.match(/recordMouseIntervention\('canvas-drag'\)/g) ?? []).length === 1,
    '§4 khóa viewport: đúng 1 điểm gọi camera-orbit (orbit change) + 1 canvas-drag (kéo vật)',
  );
  check(
    miSrc.includes('đường dương tính giả này nay') && miSrc.includes('chờ > 5 s'),
    '§4 khóa comment D-5: đã cập nhật (đường dương tính giả nay tồn tại; reset + chờ > 5 s là biện pháp chặn)',
  );

  experimentWorkflowEngine.startWorkflow('WF-01');
  check(
    getMouseInterventionCount() === 0 && getCameraOrbitCount() === 0,
    '§4: startWorkflow bài mới → cả 2 số đếm về 0',
  );
  recordMouseIntervention('camera-orbit');
  experimentWorkflowEngine.stopWorkflow();
  check(
    getCameraOrbitCount() === 1 && getMouseInterventionCount() === 0,
    '§4: stopWorkflow giữ số đếm cuối (phiếu đo còn đọc được sau khi bài kết thúc)',
  );

  // Luồng tay §3 qua guard/engine không ghi can thiệp chuột nào.
  experimentWorkflowEngine.startWorkflow('WF-11');
  guard1(stackFx({ lit: false }));
  guard2(stackFx({}));
  guard3(stackFx({ temp: 100, t: 22.5 }));
  check(
    getMouseInterventionCount() === 0 && getCameraOrbitCount() === 0,
    '§4: luồng tay s1→s2→s3 (guard/engine) → getMouseInterventionCount() === 0, orbit = 0',
  );
}

// ── §6: Khóa + chunk ────────────────────────────────────────────────────────
console.log('--- §6: Khóa bất biến + chunk ---');
{
  const buttonIds = Object.keys(HAND_BUTTON_SYNAPSE_EDGES).sort();
  check(
    buttonIds.length === 11 &&
      buttonIds.join(',') ===
        'balance-power,burner-flame,lamp-beam-mode,laser-beam-0,laser-beam-1,laser-beam-2,photogate-release,photogate-reset,psu-power,psu-voltage,tare',
    '§6: registry tap-3D 11 HandButtonId (8 gốc V61 + balance-power V68 + photogate-release/reset V75)',
    `ids=${buttonIds.join(',')}`,
  );
  check(
    !wfSrc.includes('guard.wf11.s2d') && !wfSrc.includes('guard.wf11.s2e') && !wfSrc.includes('guard.wf11.s3f'),
    '§6: không key guard s2d/s2e/s3f nào (phương án (1) tái dùng s1h/s1i/s1j — V64 không tạo key guard)',
  );
  check(
    wfSrc.includes('t < 22') && !wfSrc.includes('t < 18'),
    '§6: ngưỡng s3d = 22 s tạm (V63), không còn 18 s',
  );
  check(
    (modalSrc.match(/data-hand-clickable=/g) ?? []).length === 3 &&
      (inspectorSrc.match(/data-hand-clickable=/g) ?? []).length === 16,
    '§6: allowlist inspector = 16 chỗ (5 gốc V64/V75 + 11 làn B hộp thoại) + CurriculumMapModal 3 chỗ (re-baseline 11/12/2026 làn E)',
  );

  const distDir = new URL('../dist/assets/', import.meta.url);
  let chunkBytes = -1;
  let chunkList = '';
  try {
    const files = fs.readdirSync(distDir).filter((f) => f.endsWith('.js'));
    chunkList = files
      .map((f) => `${f}=${fs.statSync(new URL(f, distDir)).size}`)
      .join(' ');
    const indexFile = files.find((f) => /^index-.*\.js$/.test(f));
    if (indexFile) chunkBytes = fs.statSync(new URL(indexFile, distDir)).size;
  } catch {
    chunkBytes = -1;
  }
  check(
    chunkBytes > 0 && chunkBytes < 1048576,
    '§6 chunk chính thật < trần cứng 1.048.576 B (chạy npx vite build trước nếu FAIL)',
    `chunk=${chunkBytes} B`,
  );
  info(`chunk chính = ${chunkBytes} B (trần cứng 1.048.576 B)`);
  info(`mọi chunk JS: ${chunkList}`);
}

// Mục không kiểm được bằng tsx — kiểm trình duyệt thật (§4.3), ghi chưa đo.
console.log('--- CHƯA ĐO (kiểm trình duyệt thật, không đếm PASS/FAIL) ---');
info('CHƯA ĐO: bấm nút WF-11 trong modal bằng chuột + bằng tay qua con trỏ (workflow-select) → card bước 1 hiện; chọn bài khác giữa chừng → thay thế + reset đếm');
info('CHƯA ĐO: tap bị từ chối → đúng 1 toast lỗi hiện trên UI (script chỉ khóa đọc code 1 notify)');
info('CHƯA ĐO: modal Socrates HEATER_NO_PROTECTION hiện đúng 1 lần/mount trên đường tay');
info('CHƯA ĐO: tap thân đồng hồ 3D chọn được instance → inspector hiện 3 nút; dwell trên nút disabled không đổi trạng thái');
info('CHƯA ĐO: thời gian bấm đồng hồ bằng con trỏ (~2–3 s/lần ước) + tỉ lệ bấm nhầm Đặt lại (đo buổi GĐ-B 1)');

experimentWorkflowEngine.stopWorkflow();
console.log(`\n=== V64: ${passed} PASS / ${failed} FAIL ===`);
if (failed > 0) process.exit(1);
