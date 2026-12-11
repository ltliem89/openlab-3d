/**
 * Vòng 69 (KT-04/KT-05) — verify script.
 * Gói: ket-qua/V69-GOI-CODE.md (bản sửa ĐẠT 15:31 07/12) + bước 0
 * BUOC0-V69 (22:47 07/12: kịch bản B i18n lazy; phạm vi tăng do HUD
 * V56-fix → 36 key mới + 1 tái dùng, mẫu chip 7 dòng/15 placeholder).
 * M0-5 master chốt chính thức 05:56 08/12 (goi-viec/MUSE-A-M0-5-
 * duyet-bang-dich-V69.md): V69-04 GỘP handLostPlacedDown vào
 * layout.handLost; CDN bỏ ngoặc cũ ('Mô hình: CDN'); Q6 giữ 2 key;
 * 3 key mới bước 0 + mẫu 7 dòng theo BUOC0. Tổng trên cây thật:
 * 35 key mới + 2 tái dùng (handLost + handWeakMachine).
 *
 * §1 Key đủ + đúng chỗ: 35 key mới đủ vi/en, placeholder khớp từng key,
 *    handWeakMachine tái dùng nguyên vẹn; quét ký tự tiếng Việt trong
 *    code (bóc comment) 4 file tay = 0; badge dùng chung 1 key (2 chỗ);
 *    BLOCK_KEY_SUFFIX đủ 15 mã, mỗi hậu tố trỏ tới key perf có thật;
 *    mã chặn lạ 'ma-la' không có hậu tố (chip hiện mã gốc, không hiện
 *    literal key — khóa V69-02); controller chỉ phát key/kind.
 * §2 Live region: <p> status có role="status" + aria-live="polite";
 *    guard dedup `!== st.lastStatus` = 7 (re-baseline 11/12/2026); chip vẫn aria-live="off"
 *    (đúng 1 chỗ); aria-label literal = 0; không setTimeout mới quanh
 *    setStatus (so nền git HEAD; cây không .git → mốc nền đã ghi, P1-01).
 * §3 Probe en (đường translate thật): 35 key en không còn ký tự tiếng
 *    Việt; mẫu chip en nội suy đủ 15 placeholder, cổng OPEN/CLOSED;
 *    {name} của handHoldingNamed nội suy đúng; 3 lỗi controller + 2
 *    hạ cấp ra en; nhãn p-low en = 'P below 0.12'.
 * §4 i18n + chunk: parity khóa vi/en toàn bảng (thay verify-i18n —
 *    script đó không có trên cây local, ghi rõ khi nộp); dist: chunk
 *    chính < 1.048.576 B, vi/en tách file riêng, panel chunk lazy
 *    riêng (chạy build trước).
 * §5 outline-none tĩnh: quy tắc :focus-visible toàn cục còn; tổng
 *    outline-none toàn src/ = 17; 5 điểm khóa theo phần tử/dòng (P2-05).
 *    Probe computed-style trình duyệt thật: CHƯA ĐO (in rõ, không bịa
 *    assert thay thế — D-5; mang sang V78 nếu chưa chạy).
 *
 * Chạy: npx tsx scripts/verify-vong69-kt0405.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  ensureViTableLoaded,
  ensureEnTableLoaded,
  translate,
} from '../src/i18n/LanguageContext';

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

const VI_CHARS =
  /[àáâãèéêìíòóôõùúýăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}
function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}
function flattenKeys(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    flattenKeys(v, prefix ? `${prefix}.${k}` : k),
  );
}

const NEW_KEYS = [
  'layout.handLoadingModel',
  'layout.handModelLocal',
  'layout.handModelCdn',
  'layout.handOpeningCamera',
  'layout.handModelLoadFailed',
  'layout.handCameraRegion',
  'layout.handTwoHandsBadge',
  'layout.handGuideLong',
  'layout.handNoDeviceTouched',
  'layout.handHoldingNamed',
  'layout.handModelNotLoaded',
  'layout.handCameraUnsupported',
  'layout.handCameraOpenFailed',
  'layout.handDegradedCpu',
  'perf.handRotateBlock.holding',
  'perf.handRotateBlock.gateClosed',
  'perf.handRotateBlock.lost',
  'perf.handRotateBlock.zoomLock',
  'perf.handRotateBlock.freezeBoth',
  'perf.handRotateBlock.freezeRight',
  'perf.handRotateBlock.freezeLeft',
  'perf.handRotateBlock.notOpenBoth',
  'perf.handRotateBlock.notOpenRight',
  'perf.handRotateBlock.notOpenLeft',
  'perf.handRotateBlock.pLow',
  'perf.handRotateBlock.slowDegraded',
  'perf.handRotateBlock.slowStop',
  'perf.handRotateBlock.freeze',
  'perf.handRotateBlock.notOpen',
  'perf.handRotateGateOpen',
  'perf.handRotateGateClosed',
  'perf.handRotateProfileValidYes',
  'perf.handRotateProfileValidNo',
  'perf.handRotateDiagMeasuring',
  'perf.handRotateDiagTemplate',
];

async function main(): Promise<void> {
  const viTable = await ensureViTableLoaded();
  const enTable = await ensureEnTableLoaded();

  console.log('§1 Key đủ + đúng chỗ');
  check('35 key mới đủ vi (translate != key)', NEW_KEYS.every((k) => translate('vi', k) !== k));
  check('35 key mới đủ en (translate != key)', NEW_KEYS.every((k) => translate('en', k) !== k));
  check(
    'placeholder khớp vi/en từng key mới',
    NEW_KEYS.every(
      (k) =>
        JSON.stringify(placeholders(translate('vi', k))) ===
        JSON.stringify(placeholders(translate('en', k))),
    ),
  );
  check(
    'mẫu chip đủ 15 placeholder cả 2 bảng',
    placeholders(translate('vi', 'perf.handRotateDiagTemplate')).length === 15 &&
      placeholders(translate('en', 'perf.handRotateDiagTemplate')).length === 15,
    `vi=${placeholders(translate('vi', 'perf.handRotateDiagTemplate')).length}`,
  );
  check(
    'handLost tái dùng nguyên vẹn (V69-04 gộp, M0-5)',
    translate('vi', 'layout.handLost') === 'Mất dấu tay — đã đặt vật xuống' &&
      translate('en', 'layout.handLost') === 'Hand lost — the object has been set down',
  );
  check(
    "CDN chốt M0-5: 'Mô hình: CDN' / 'Model: CDN' (bỏ ngoặc cũ)",
    translate('vi', 'layout.handModelCdn') === 'Mô hình: CDN' &&
      translate('en', 'layout.handModelCdn') === 'Model: CDN',
  );
  check(
    'handWeakMachine tái dùng nguyên vẹn',
    translate('vi', 'layout.handWeakMachine') ===
      'Máy yếu — đã giảm chất lượng nhận diện tay (240×180, 15 Hz)' &&
      translate('en', 'layout.handWeakMachine') ===
        'Weak machine — hand tracking reduced (240×180, 15 Hz)',
  );

  const handFiles = [
    'src/components/hand-tracking/HandCameraPanel.tsx',
    'src/hand-tracking/handSession.ts',
    'src/hand-tracking/handButtons.ts',
    'src/hand-tracking/HandTrackingController.ts',
  ];
  for (const f of handFiles) {
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    const hits = code
      .split('\n')
      .filter((l) => VI_CHARS.test(l))
      .map((l) => l.trim().slice(0, 60));
    check(`không còn ký tự tiếng Việt trong code ${f.split('/').pop()}`, hits.length === 0, hits.join(' | '));
  }

  const panel = fs.readFileSync(handFiles[0], 'utf8');
  const controller = fs.readFileSync(handFiles[3], 'utf8');
  check(
    "badge dùng chung 1 key (t('layout.handTwoHandsBadge') = 2)",
    (panel.match(/t\('layout\.handTwoHandsBadge'\)/g) ?? []).length === 2,
  );
  const suffixBlock = panel.match(/BLOCK_KEY_SUFFIX[^=]*=\s*\{([\s\S]*?)\};/)?.[1] ?? '';
  const suffixPairs = [...suffixBlock.matchAll(/'?([\w-]+)'?:\s*'(\w+)'/g)].map((m) => [m[1], m[2]]);
  check('BLOCK_KEY_SUFFIX đủ 15 mã chặn', suffixPairs.length === 15, `n=${suffixPairs.length}`);
  check(
    'mọi hậu tố trỏ tới key perf.handRotateBlock.* có thật (vi+en)',
    suffixPairs.every(
      ([, suf]) =>
        translate('vi', `perf.handRotateBlock.${suf}`) !== `perf.handRotateBlock.${suf}` &&
        translate('en', `perf.handRotateBlock.${suf}`) !== `perf.handRotateBlock.${suf}`,
    ),
  );
  check(
    "mã chặn lạ 'ma-la' không có hậu tố (hiện mã gốc, khóa V69-02)",
    !suffixPairs.some(([code]) => code === 'ma-la') &&
      panel.includes(': st.rotateBlockReason'),
  );
  check('ROTATE_BLOCK_LABELS đã gỡ khỏi panel', !panel.includes('ROTATE_BLOCK_LABELS'));
  check(
    'không còn ref handLostPlacedDown trong src/ (V69-04 gộp)',
    !execSync("grep -rn 'handLostPlacedDown' src/ || true", { encoding: 'utf8' }).trim(),
  );
  check(
    'controller chỉ phát 3 key lỗi layout.hand*',
    ['layout.handModelNotLoaded', 'layout.handCameraUnsupported', 'layout.handCameraOpenFailed'].every(
      (k) => controller.includes(`onError('${k}')`),
    ) && !/onError\('[^']*[àáâãèéêìíòóôõùúýăâđêôơư]/.test(controller),
  );
  check(
    "controller onDegraded chỉ phát kind 'cpu'/'ultra'",
    controller.includes("onDegraded?.('cpu')") &&
      controller.includes("onDegraded?.('ultra')") &&
      !controller.includes("onDegraded?.('Máy"),
  );
  check(
    'panel dịch trước khi onError lên App (forward + catch)',
    (panel.match(/onError\(translate\(langRef\.current,/g) ?? []).length === 2,
  );

  console.log('§2 Live region');
  check(
    '<p> status có role="status" + aria-live="polite"',
    /<p\s+role="status"\s+aria-live="polite"/.test(panel),
  );
  // Re-baseline 11/12/2026: lane 3 sửa lỗi thêm guard dedup cho điểm mở
  // camera (HandCameraPanel.tsx:1013, openingText !== st.lastStatus) —
  // tổng guard 6 → 7, đúng luật setStatus chỉ khi chuỗi đổi.
  check(
    'guard dedup `!== st.lastStatus` = 7 (re-baseline 11/12/2026)',
    (panel.match(/!== st\.lastStatus/g) ?? []).length === 7,
    `n=${(panel.match(/!== st\.lastStatus/g) ?? []).length}`,
  );
  check(
    'chip vẫn aria-live="off" (đúng 1 chỗ)',
    (panel.match(/aria-live="off"/g) ?? []).length === 1,
  );
  check('aria-label literal = 0 (mọi aria-label qua t())', !panel.includes('aria-label="'));
  // P1-01 (kiểm định D 07:23, master xác nhận 07:26): cây không có .git
  // (bản nén/battery) làm `git show` crash exit 128, §2–§5 không chạy.
  // Fallback giữ check thật: so số `setTimeout` hiện tại với mốc nền đã
  // ghi — đo từ HEAD 4b93ead (nền tuần tự V69) lúc sửa = 0 lần. Có git
  // thì vẫn so trực tiếp với HEAD như cũ. (Bỏ qua hẳn sẽ mất 1 check,
  // tổng còn 42 — mốc nền giữ đủ 43 check đều đo thật.)
  const BASE_SET_TIMEOUT_COUNT = 0;
  let baseSetTimeout = BASE_SET_TIMEOUT_COUNT;
  let baseSource = `mốc nền đã ghi ${BASE_SET_TIMEOUT_COUNT} (HEAD 4b93ead)`;
  try {
    const basePanel = execSync('git show HEAD:src/components/hand-tracking/HandCameraPanel.tsx', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    baseSetTimeout = (basePanel.match(/setTimeout/g) ?? []).length;
    baseSource = 'git HEAD';
  } catch {
    console.log('  ℹ️ không có .git — bỏ qua check setTimeout qua git show, so với mốc nền đã ghi (P1-01)');
  }
  check(
    'không setTimeout mới so nền (không debounce status)',
    (panel.match(/setTimeout/g) ?? []).length === baseSetTimeout,
    `now=${(panel.match(/setTimeout/g) ?? []).length} base=${baseSetTimeout} (${baseSource})`,
  );
  // Re-baseline 11/12/2026: điểm mở camera nay qua biến openingText +
  // guard dedup (HandCameraPanel.tsx:1012-1016) thay vì gọi trực tiếp.
  check(
    'điểm setStatus mở camera còn, qua openingText + guard dedup (re-baseline 11/12/2026)',
    panel.includes("const openingText = translate(langRef.current, 'layout.handOpeningCamera')") &&
      panel.includes('setStatus(openingText)'),
  );

  console.log('§3 Probe en (translate thật)');
  check(
    '35 key en không còn ký tự tiếng Việt',
    NEW_KEYS.every((k) => !VI_CHARS.test(translate('en', k))),
    NEW_KEYS.filter((k) => VI_CHARS.test(translate('en', k))).join(','),
  );
  const tplEn = translate('en', 'perf.handRotateDiagTemplate', {
    p: '0.2', pmax: '0.31', state: 'rotating', pbar: '███████░░░', gate: 'OPEN',
    median: '54', slowfactor: '0.6', p0: '0.122', valid: 'yes', lock: 'viewport',
    block: 'P below 0.12', intent: 3, confirm: 2, kill: 0, slow: 5,
  });
  check(
    'mẫu chip en nội suy đủ, không rớt placeholder',
    !tplEn.includes('{') && tplEn.includes('Two-hand gate: OPEN') && tplEn.includes('P bar:'),
    tplEn.split('\n')[0],
  );
  const tplVi = translate('vi', 'perf.handRotateDiagTemplate', {
    p: '0.2', pmax: '0.31', state: 'rotating', pbar: '███████░░░', gate: 'MỞ',
    median: '54', slowfactor: '0.6', p0: '0.122', valid: 'có', lock: 'viewport',
    block: 'P chưa tới 0,12', intent: 3, confirm: 2, kill: 0, slow: 5,
  });
  check(
    'mẫu chip vi khớp chữ chip cũ (7 dòng, Dừng hẳn >60ms)',
    !tplVi.includes('{') &&
      tplVi.split('\n').length === 7 &&
      tplVi.includes('Dừng hẳn >60ms: 0') &&
      tplVi.includes('Thanh P:'),
  );
  check(
    "nhãn p-low en = 'P below 0.12', cổng OPEN/CLOSED",
    translate('en', 'perf.handRotateBlock.pLow') === 'P below 0.12' &&
      translate('en', 'perf.handRotateGateOpen') === 'OPEN' &&
      translate('en', 'perf.handRotateGateClosed') === 'CLOSED',
  );
  check(
    'handHoldingNamed {name} nội suy đúng cả 2 ngôn ngữ',
    translate('en', 'layout.handHoldingNamed', { name: 'Beaker' }).includes('Holding Beaker') &&
      translate('vi', 'layout.handHoldingNamed', { name: 'Cốc' }).includes('Đang cầm Cốc'),
  );
  check(
    '3 lỗi controller + 2 hạ cấp ra en qua translate',
    ['layout.handModelNotLoaded', 'layout.handCameraUnsupported', 'layout.handCameraOpenFailed', 'layout.handDegradedCpu', 'layout.handWeakMachine'].every(
      (k) => !VI_CHARS.test(translate('en', k)) && translate('en', k) !== k,
    ),
  );
  check(
    'badge en = 2 HANDS, hướng dẫn dài en không tiếng Việt',
    translate('en', 'layout.handTwoHandsBadge') === '2 HANDS' &&
      !VI_CHARS.test(translate('en', 'layout.handGuideLong')),
  );

  console.log('§4 i18n parity + chunk');
  const viKeys = flattenKeys(viTable).sort();
  const enKeys = flattenKeys(enTable).sort();
  check(
    'parity khóa vi/en toàn bảng (thay verify-i18n trên cây local)',
    JSON.stringify(viKeys) === JSON.stringify(enKeys),
    `vi=${viKeys.length} en=${enKeys.length}`,
  );
  const distAssets = fs.existsSync('dist/assets') ? fs.readdirSync('dist/assets') : [];
  const mainChunk = distAssets.find((f) => /^index-.*\.js$/.test(f));
  check('dist có chunk chính (đã build)', Boolean(mainChunk));
  if (mainChunk) {
    const size = fs.statSync(`dist/assets/${mainChunk}`).size;
    console.log(`  ℹ️ chunk chính ${mainChunk}: ${size} B`);
    check('chunk chính < 1.048.576 B', size < 1_048_576, `${size}`);
  }
  check(
    'vi/en tách file riêng + panel chunk lazy riêng',
    distAssets.some((f) => /^vi-.*\.js$/.test(f)) &&
      distAssets.some((f) => /^en-.*\.js$/.test(f)) &&
      distAssets.some((f) => /^HandCameraPanel-.*\.js$/.test(f)),
    distAssets.filter((f) => f.endsWith('.js')).join(','),
  );
  for (const f of distAssets.filter((x) => /^(vi|en|HandCameraPanel)-.*\.js$/.test(x))) {
    console.log(`  ℹ️ ${f}: ${fs.statSync(`dist/assets/${f}`).size} B`);
  }

  console.log('§5 outline-none tĩnh');
  const css = fs.readFileSync('src/index.css', 'utf8');
  check(
    'quy tắc :focus-visible toàn cục còn (3px solid #38bdf8)',
    /:focus-visible\s*\{[^}]*outline:\s*3px solid #38bdf8/.test(css),
  );
  const outlineCount = execSync("grep -rn 'outline-none' src/ | wc -l", { encoding: 'utf8' }).trim();
  check('tổng outline-none toàn src/ = 17', outlineCount === '17', `n=${outlineCount}`);
  // P2-05 (kiểm định D, tuỳ chọn — đã làm ở v2): assert theo phần tử/dòng
  // cho đủ 5 điểm §1.3 gói thay vì chỉ "file có outline-none". Mỗi điểm
  // khóa bằng chữ ký className duy nhất trên cùng một dòng (border cố định
  // + outline-none) và thẻ phần tử (<input>/<select>) ngay phía trên.
  // LabViewport3D giữ 1 check nhưng assert riêng cả 2 điểm (van + quang
  // học) để tổng check §5 không đổi.
  type OutlinePoint = { label: string; tag: string; tokens: string[] };
  const fivePoints: Array<[string, OutlinePoint[]]> = [
    [
      'src/components/modals/LabVideoRecorderModal.tsx',
      [{ label: 'input sửa tiêu đề milestone', tag: '<input', tokens: ['border-[#00BCEB]', 'outline-none'] }],
    ],
    [
      'src/components/modals/NeuralDeviceNetworkModal.tsx',
      [{ label: 'select lọc khối lớp', tag: '<select', tokens: ['bg-transparent', 'focus:outline-none', 'cursor-pointer'] }],
    ],
    [
      'src/three-runtime/LabViewport3D.tsx',
      [
        { label: 'input nhập ml van', tag: '<input', tokens: ['w-16', 'border-[#2DD4BF]', 'outline-none'] },
        { label: 'select preset quang học', tag: '<select', tokens: ['border-sky-400/60', 'outline-none', 'cursor-pointer'] },
      ],
    ],
    [
      'src/components/student/StudentGuidedStepPanel.tsx',
      [{ label: 'select chọn thí nghiệm', tag: 'student-experiment-select', tokens: ['border-[1.5px]', 'focus:outline-none'] }],
    ],
  ];
  for (const [f, points] of fivePoints) {
    const srcLines = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n') : [];
    const missing = points.filter((pt) => {
      const hit = srcLines.findIndex((l) => pt.tokens.every((t) => l.includes(t)));
      if (hit < 0) return true;
      const windowAbove = srcLines.slice(Math.max(0, hit - 12), hit + 1).join('\n');
      return !windowAbove.includes(pt.tag);
    });
    check(
      `điểm outline-none còn đúng phần tử ${f.split('/').pop()} (${points.map((pt) => pt.label).join(' + ')})`,
      missing.length === 0,
      missing.map((pt) => pt.label).join(','),
    );
  }
  console.log('  ℹ️ §5-probe trình duyệt thật (5 điểm × 2 theme): CHƯA ĐO — chưa kiểm bằng trình duyệt thật (D-5, mang sang V78 nếu chưa chạy).');

  console.log(`\n=== V69 KT-04/05: ${passed} PASS / ${failed} FAIL ===`);
  if (failed > 0) process.exit(1);
}

void main();
