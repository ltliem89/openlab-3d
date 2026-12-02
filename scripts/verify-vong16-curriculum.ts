/**
 * Vòng 16 §4 (INT-11) — Kiểm định bảng đối chiếu chương trình.
 *
 * Chạy sau `npm run build` (check chunk cần dist/). Không cần mạng.
 * Các điểm khóa:
 * - 15 dòng đúng thứ tự WF-01..WF-15, gdptLessonVi verbatim từ
 *   ExperimentWorkflows.curriculumLessonVi (không viết lại).
 * - Chỉ 3 dòng có mã NGSS (WF-06/WF-07 → MS-PS4-2, WF-11 → MS-PS1-4);
 *   12 dòng còn lại null + UI "chưa đối chiếu" (không bịa mã).
 * - gdptCode trống cho mọi dòng (chương trình khung không có mã bài).
 * - Mọi dòng status 'pending-teacher-review'; modal + banner ghi rõ
 *   chờ giáo viên duyệt; không có cơ chế duyệt trong app.
 * - Modal lazy (chunk riêng), dữ liệu KHÔNG vào chunk chính.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}${extra ? ` — ${extra}` : ''}`); }
};

// ---------- (a) Module dữ liệu ----------
const mapSrc = read('src/data/curriculumMap.ts');
check('curriculumMap.ts exports CURRICULUM_MAP', mapSrc.includes('export const CURRICULUM_MAP'));
check('curriculumMap.ts khai báo CurriculumMapRow', mapSrc.includes('export interface CurriculumMapRow'));

// Đọc bảng bằng cách import động (tsx chạy được TS thuần).
const { CURRICULUM_MAP } = await import('../src/data/curriculumMap.ts') as {
  CURRICULUM_MAP: Array<{
    workflowId: string; gdptLessonVi: string; gdptCode?: string;
    ngssCode: string | null; ngssTitle: string | null; status: string;
  }>;
};
check('bảng có đúng 15 dòng', CURRICULUM_MAP.length === 15, `got ${CURRICULUM_MAP.length}`);
const ids = CURRICULUM_MAP.map((r) => r.workflowId);
check(
  '15 dòng đúng thứ tự WF-01..WF-15',
  ids.join(',') === Array.from({ length: 15 }, (_, i) => `WF-${String(i + 1).padStart(2, '0')}`).join(','),
  ids.join(','),
);
check(
  'mọi dòng status pending-teacher-review',
  CURRICULUM_MAP.every((r) => r.status === 'pending-teacher-review'),
);
check(
  'gdptCode trống cho mọi dòng (không bịa mã bài)',
  CURRICULUM_MAP.every((r) => r.gdptCode === undefined),
);

// ---------- (b) gdptLessonVi verbatim ----------
const wfSrc = read('src/experiments/ExperimentWorkflows.ts');
const lessonByWf = new Map<string, string>();
for (const m of wfSrc.matchAll(/'WF-(\d{2})': \{[\s\S]*?curriculumLessonVi: '([^']+)'/g)) {
  lessonByWf.set(`WF-${m[1]}`, m[2]);
}
check('đọc được 15 curriculumLessonVi từ ExperimentWorkflows', lessonByWf.size === 15, `got ${lessonByWf.size}`);
check(
  'gdptLessonVi verbatim khớp curriculumLessonVi trên cả 15 dòng',
  CURRICULUM_MAP.every((r) => lessonByWf.get(r.workflowId) === r.gdptLessonVi),
  CURRICULUM_MAP.filter((r) => lessonByWf.get(r.workflowId) !== r.gdptLessonVi).map((r) => r.workflowId).join(','),
);

// ---------- (c) NGSS: chỉ 3 dòng, đúng mã, đúng nội dung PE ----------
const mapped = CURRICULUM_MAP.filter((r) => r.ngssCode !== null);
check('đúng 3 dòng có mã NGSS', mapped.length === 3, mapped.map((r) => r.workflowId).join(','));
const byId = new Map(CURRICULUM_MAP.map((r) => [r.workflowId, r]));
check('WF-06 → MS-PS4-2', byId.get('WF-06')?.ngssCode === 'MS-PS4-2');
check('WF-07 → MS-PS4-2', byId.get('WF-07')?.ngssCode === 'MS-PS4-2');
check('WF-11 → MS-PS1-4', byId.get('WF-11')?.ngssCode === 'MS-PS1-4');
check(
  'MS-PS4-2 đúng nội dung PE (waves reflected/absorbed/transmitted)',
  (byId.get('WF-06')?.ngssTitle ?? '').includes('waves are reflected, absorbed, or transmitted'),
);
check(
  'MS-PS1-4 đúng nội dung PE (particle motion / temperature / state)',
  (byId.get('WF-11')?.ngssTitle ?? '').includes('particle motion, temperature, and state of a pure substance'),
);
check(
  '12 dòng còn lại ngssCode + ngssTitle đều null (không bịa mã)',
  CURRICULUM_MAP.filter((r) => r.ngssCode === null).every((r) => r.ngssTitle === null)
    && CURRICULUM_MAP.filter((r) => r.ngssCode === null).length === 12,
);

// ---------- (d) Modal + wiring ----------
const modalSrc = read('src/components/modals/CurriculumMapModal.tsx');
check('modal import CURRICULUM_MAP', modalSrc.includes("from '../../data/curriculumMap'"));
check('modal hiển thị banner chờ duyệt', modalSrc.includes("t('curriculum.banner')"));
check('modal hiển thị trạng thái chờ duyệt mỗi dòng', modalSrc.includes("t('curriculum.pending')"));
check('modal hiển thị "chưa đối chiếu" cho dòng null', modalSrc.includes("t('curriculum.notMapped')"));
check('modal KHÔNG có cơ chế duyệt (không onApprove)', !modalSrc.includes('onApprove') && !modalSrc.includes('approve'));
const appSrc = read('src/App.tsx');
check('App lazy-load CurriculumMapModal', appSrc.includes("import('./components/modals/CurriculumMapModal')"));
check('App giữ state showCurriculumMap', appSrc.includes('showCurriculumMap'));
check('App render modal trong Suspense', appSrc.includes('<CurriculumMapModal'));
const xapiSrc = read('src/packaging/XapiPanel.tsx');
check('XapiPanel nhận prop onOpenCurriculumMap', xapiSrc.includes('onOpenCurriculumMap?: () => void'));
check('XapiPanel link mở bảng đối chiếu', xapiSrc.includes("t('curriculum.linkLabel')"));
check('App truyền onOpenCurriculumMap cho XapiPanel', appSrc.includes('onOpenCurriculumMap={() => setShowCurriculumMap(true)}'));

// ---------- (e) i18n keys ----------
for (const lang of ['vi', 'en'] as const) {
  const table = read(`src/i18n/${lang}.ts`);
  const sec = table.match(/curriculum: \{([\s\S]*?)\n  \},/);
  check(
    `i18n ${lang}: đủ 11 key curriculum.*`,
    !!sec && ['title', 'linkLabel', 'banner', 'workflow', 'gdpt', 'ngss', 'status', 'pending', 'notMapped', 'source', 'closeLabel']
      .every((k) => sec[1].includes(`${k}:`)),
  );
}
const vi = read('src/i18n/vi.ts');
const en = read('src/i18n/en.ts');
check('banner vi ghi CHỜ GIÁO VIÊN DUYỆT', vi.includes('CHỜ GIÁO VIÊN DUYỆT'));
check('banner en ghi PENDING TEACHER REVIEW', en.includes('PENDING TEACHER REVIEW'));

// ---------- (f) Chunk: dữ liệu + modal KHÔNG vào chunk chính ----------
const distDir = path.join(root, 'dist', 'assets');
const files = fs.readdirSync(distDir);
const mainChunk = files.find((f) => /^index-.*\.js$/.test(f));
const mainSrc = mainChunk ? fs.readFileSync(path.join(distDir, mainChunk), 'utf8') : '';
check('dist có chunk chính index-*.js', !!mainChunk);
check('chunk chính KHÔNG chứa dữ liệu bảng (MS-PS1-4)', !mainSrc.includes('MS-PS1-4'));
check('chunk chính KHÔNG chứa "pending-teacher-review"', !mainSrc.includes('pending-teacher-review'));
check('dist có chunk riêng CurriculumMapModal-*.js', files.some((f) => f.startsWith('CurriculumMapModal-') && f.endsWith('.js')));

console.log(`\n${pass} PASSED, ${fail} FAILED`);
process.exit(fail === 0 ? 0 : 1);
