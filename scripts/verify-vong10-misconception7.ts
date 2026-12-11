/**
 * OPENLAB 3D — Vòng 10 (1): kiểm định misconception thứ 7 (balance_no_tare).
 *
 * Chạy:  npx tsx scripts/generate-qti-items.ts && npx tsx scripts/verify-vong10-misconception7.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Phạm vi:
 * - preset SOCRATIC_MISCONCEPTIONS_PRESET đúng 8; entry mới đúng 1 option đúng;
 * - detectBalanceNoTare: true/false theo 4 trường hợp của task (+ 2 biên);
 * - trigger chỉ mở modal 1 lần/mount (syncSceneInstances gọi 2 lần liên tiếp);
 * - QTI: đủ 8 file, file MISCONCEPTION_BALANCE_NO_TARE.xml parse được
 *   (python3 ElementTree) và correctResponse = id option đúng.
 *
 * LƯU Ý: 6 misconception cũ vẫn CHƯA có điểm phát hiện runtime — chỉ mục thứ 7
 * mới có (detectBalanceNoTare gọi trong syncSceneInstances). Nối điểm phát
 * hiện cho 6 mục cũ thuộc vòng sau, không thuộc Vòng 10. Vòng 11 nối thêm
 * 3 mục (MICROSCOPE_NEAR_FIRE, LAMP_NO_POWER, CYLINDER_DROP_HEAVY) và
 * thêm mục thứ 8 (MENISCUS_PARALLAX, phát hiện theo sự kiện bấm nút).
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOCRATIC_MISCONCEPTIONS_PRESET } from '../src/domain/cognitiveTopology';
import type { AssetDefinition, SceneInstance } from '../src/domain/types';

// --- Mock window + CustomEvent TRƯỚC khi import engine (Node không có). ---
const dispatched: { type: string; detail: unknown }[] = [];
const memStore = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  dispatchEvent: (e: { type: string; detail?: unknown }) => {
    dispatched.push({ type: e.type, detail: e.detail });
    return true;
  },
  localStorage: {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
  },
};
if (typeof (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent === 'undefined') {
  (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class CustomEvent {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
}

const { cognitiveNeuralEngine, detectBalanceNoTare } = await import(
  '../src/domain/CognitiveNeuralEngine'
);

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const QTI_DIR = join(ROOT, 'scripts', 'output', 'qti');

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`✅ ${name}`);
  } else {
    failed++;
    console.error(`❌ ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

function xmlOk(files: string[]): boolean {
  try {
    const script = `import sys, xml.etree.ElementTree as ET\nfor f in sys.argv[1:]:\n    ET.parse(f)\nprint("XML_OK")\n`;
    const out = execFileSync('python3', ['-c', script, ...files.map((f) => join(ROOT, f))], {
      encoding: 'utf8',
    });
    return out.includes('XML_OK');
  } catch {
    return false;
  }
}

// --- Helper: SceneInstance tối thiểu cho syncSceneInstances. ---
function makeInst(partial: {
  instanceId: string;
  assetId: string;
  visible?: boolean;
  instanceState?: Record<string, unknown>;
}): SceneInstance {
  return {
    instanceId: partial.instanceId,
    assetId: partial.assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: partial.visible ?? true,
    locked: false,
    labelVisible: false,
    instanceState: partial.instanceState ?? {},
  } as unknown as SceneInstance;
}

const assetsMap = new Map<string, AssetDefinition>([
  [
    'OL3D-EQP-BAL-0001',
    { name: { vi: 'Cân điện tử hiện số 500g', en: '500 g digital electronic balance' } } as unknown as AssetDefinition,
  ],
  [
    'OL3D-EQP-BKR-0001',
    { name: { vi: 'Cốc thủy tinh 250 ml', en: '250 ml glass beaker' } } as unknown as AssetDefinition,
  ],
]);

// Scene chuẩn: cân BAL đo 85 g, chưa tare, có cốc BKR gắn trên đĩa cân.
function sceneNoTare(): SceneInstance[] {
  return [
    makeInst({
      instanceId: 'inst_bal',
      assetId: 'OL3D-EQP-BAL-0001',
      instanceState: { measuredMassG: 85, tareOffsetG: 0 },
    }),
    makeInst({
      instanceId: 'inst_bkr',
      assetId: 'OL3D-EQP-BKR-0001',
      instanceState: { attachedToInstanceId: 'inst_bal', attachmentSlot: 'balance-pan' },
    }),
  ];
}

console.log('== Vòng 10 (1) — misconception thứ 7: balance_no_tare ==');

// --- (A) Preset ---
console.log('-- (A) Preset --');
check('preset có đúng 8 misconception', SOCRATIC_MISCONCEPTIONS_PRESET.length === 8, `thấy ${SOCRATIC_MISCONCEPTIONS_PRESET.length}`);
const entry = SOCRATIC_MISCONCEPTIONS_PRESET.find((m) => m.id === 'MISCONCEPTION_BALANCE_NO_TARE');
check('tồn tại entry MISCONCEPTION_BALANCE_NO_TARE', !!entry);
if (entry) {
  check('triggerCondition = balance_no_tare', entry.triggerCondition === 'balance_no_tare');
  check(
    'hazardTitleVi đúng',
    entry.hazardTitleVi === 'CẢNH BÁO ĐO SAI: Chưa trừ bì mà đã đọc khối lượng!',
  );
  check('entry có đúng 3 options', entry.options.length === 3, `thấy ${entry.options.length}`);
  const correctOpts = entry.options.filter((o) => o.isCorrectUnderstanding);
  check('entry có đúng 1 option đúng', correctOpts.length === 1, `thấy ${correctOpts.length}`);
  check('option đúng là t_opt2', correctOpts[0]?.id === 't_opt2', `thấy ${correctOpts[0]?.id}`);
  check(
    'socraticQuestionVi nhắc công thức m_tịnh = m_tổng − m_bì',
    entry.socraticQuestionVi.includes('m_tịnh = m_tổng − m_bì'),
  );
  check(
    'scientificInsightVi nhắc sai số hệ thống bằng khối lượng bì',
    entry.scientificInsightVi.includes('m_hiển thị = m_tổng − m_bì') &&
      entry.scientificInsightVi.includes('85 g'),
  );
  check(
    '7 mục còn lại vẫn còn nguyên (không đụng preset cũ)',
    SOCRATIC_MISCONCEPTIONS_PRESET.filter((m) => m.id !== 'MISCONCEPTION_BALANCE_NO_TARE').length === 7,
  );
}

// --- (B) detectBalanceNoTare (pure) ---
console.log('-- (B) detectBalanceNoTare --');
check(
  'true: BAL 85 g + tare 0 + BKR trên đĩa cân',
  detectBalanceNoTare(sceneNoTare()) === true,
);
check(
  'false: đã bấm TARE (tareOffsetG 85)',
  detectBalanceNoTare([
    makeInst({
      instanceId: 'inst_bal',
      assetId: 'OL3D-EQP-BAL-0001',
      instanceState: { measuredMassG: 85, tareOffsetG: 85 },
    }),
    makeInst({
      instanceId: 'inst_bkr',
      assetId: 'OL3D-EQP-BKR-0001',
      instanceState: { attachedToInstanceId: 'inst_bal', attachmentSlot: 'balance-pan' },
    }),
  ]) === false,
);
check(
  'false: đĩa trống (measuredMassG 0)',
  detectBalanceNoTare([
    makeInst({
      instanceId: 'inst_bal',
      assetId: 'OL3D-EQP-BAL-0001',
      instanceState: { measuredMassG: 0, tareOffsetG: 0 },
    }),
    makeInst({
      instanceId: 'inst_bkr',
      assetId: 'OL3D-EQP-BKR-0001',
      instanceState: { attachedToInstanceId: 'inst_bal', attachmentSlot: 'balance-pan' },
    }),
  ]) === false,
);
check(
  'false: không có vật nào gắn trên đĩa cân',
  detectBalanceNoTare([
    makeInst({
      instanceId: 'inst_bal',
      assetId: 'OL3D-EQP-BAL-0001',
      instanceState: { measuredMassG: 85, tareOffsetG: 0 },
    }),
  ]) === false,
);
check(
  'false (biên): measuredMassG đúng 10 g — ngưỡng là > 10',
  detectBalanceNoTare([
    makeInst({
      instanceId: 'inst_bal',
      assetId: 'OL3D-EQP-BAL-0001',
      instanceState: { measuredMassG: 10, tareOffsetG: 0 },
    }),
    makeInst({
      instanceId: 'inst_bkr',
      assetId: 'OL3D-EQP-BKR-0001',
      instanceState: { attachedToInstanceId: 'inst_bal', attachmentSlot: 'balance-pan' },
    }),
  ]) === false,
);
check(
  'false: cân bị ẩn (visible=false)',
  detectBalanceNoTare([
    makeInst({
      instanceId: 'inst_bal',
      assetId: 'OL3D-EQP-BAL-0001',
      visible: false,
      instanceState: { measuredMassG: 85, tareOffsetG: 0 },
    }),
    makeInst({
      instanceId: 'inst_bkr',
      assetId: 'OL3D-EQP-BKR-0001',
      instanceState: { attachedToInstanceId: 'inst_bal', attachmentSlot: 'balance-pan' },
    }),
  ]) === false,
);

// --- (C) Trigger chỉ mở modal 1 lần ---
console.log('-- (C) Chống kích hoạt lặp --');
const scene = sceneNoTare();
// 11/12/2026 (lệnh user): bảng Socrates mặc định KHÔNG tự bật; script
// bật tường minh để kiểm đường mở modal khi user đã bật trong Cài đặt.
check('mặc định tự bật Socrates TẮT', cognitiveNeuralEngine.socraticAutoPopupEnabled === false);
cognitiveNeuralEngine.setSocraticAutoPopupEnabled(true);
const socraticOpensBefore = dispatched.filter((e) => e.type === 'openlab:socratic-dialog-open').length;
cognitiveNeuralEngine.syncSceneInstances(scene, assetsMap);
const stateAfter1 = cognitiveNeuralEngine.getSocraticState();
const opensAfter1 = dispatched.filter((e) => e.type === 'openlab:socratic-dialog-open').length;
check(
  'lần sync 1: mở modal đúng 1 lần',
  opensAfter1 - socraticOpensBefore === 1,
  `thấy ${opensAfter1 - socraticOpensBefore} lần`,
);
check('lần sync 1: state isOpen=true', stateAfter1.isOpen === true);
check(
  'lần sync 1: modal đúng misconception BALANCE_NO_TARE',
  stateAfter1.activeMisconception?.id === 'MISCONCEPTION_BALANCE_NO_TARE',
);
cognitiveNeuralEngine.syncSceneInstances(scene, assetsMap);
const stateAfter2 = cognitiveNeuralEngine.getSocraticState();
const opensAfter2 = dispatched.filter((e) => e.type === 'openlab:socratic-dialog-open').length;
check(
  'lần sync 2 (cùng scene): không mở modal thêm lần nào',
  opensAfter2 === opensAfter1,
  `thấy ${opensAfter2 - opensAfter1} lần mở thêm`,
);
check(
  'lần sync 2: state không đổi',
  JSON.stringify(stateAfter2) === JSON.stringify(stateAfter1),
);

// --- (D) QTI ---
console.log('-- (D) QTI --');
const qtiFiles = existsSync(QTI_DIR) ? readdirSync(QTI_DIR).filter((f) => f.endsWith('.xml')) : [];
check('đủ 8 file QTI', qtiFiles.length === 8, `thấy ${qtiFiles.length} file`);
const newQti = join(QTI_DIR, 'MISCONCEPTION_BALANCE_NO_TARE.xml');
check('tồn tại MISCONCEPTION_BALANCE_NO_TARE.xml', existsSync(newQti));
if (existsSync(newQti)) {
  check('file thứ 7 parse được (python3 ElementTree)', xmlOk(['scripts/output/qti/MISCONCEPTION_BALANCE_NO_TARE.xml']));
  const xml = readFileSync(newQti, 'utf8');
  const correct = entry?.options.find((o) => o.isCorrectUnderstanding);
  check(
    'correctResponse = id option đúng (t_opt2)',
    !!correct && xml.includes(`<value>${correct.id}</value>`),
    `option đúng: ${correct?.id}`,
  );
  check('XML ghi chú trigger balance_no_tare', xml.includes('balance_no_tare'));
}

console.log(`\n========================================`);
console.log(`Vòng 10 (1) — misconception 7: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) {
  process.exit(1);
} else {
  console.log('ALL VONG-10 MISCONCEPTION-7 CHECKS PASSED!');
}
