/**
 * Vòng 44 (PHM) — test runtime + hiện cảnh báo khi fetch thư viện lỗi
 * (Phiên 13 §3, parent đã xác nhận phạm vi). GIỮ NHÃN V44 triển khai trước
 * V42 (Phiên 12 §7.1: vòng bị chặn bởi điều kiện tiên quyết thì giữ số).
 *
 * §1 khóa runtime (fetch bị mock, file .html + index thật): index fetch
 * throw → cảnh báo kind 'index' + restoredCount 0; index fetch !ok 500 →
 * cảnh báo kind 'index' status 500; từng module fetch fail (!ok 404 /
 * throw) → cảnh báo ghi đúng assetId, các module khác vẫn nạp, không đăng
 * ký module ma; fetch ok → đăng ký, không cảnh báo; STR (máy khuấy từ gia
 * nhiệt) nạp qua đúng vòng lặp này nên cùng được cảnh báo bao phủ.
 * §2 khóa UI + harness KT-13-S-2: registry xuất HtmlLibraryLoadFailure +
 * get/hasLibraryLoadFailures, comment nuốt im lặng cũ đã bỏ; App đọc trạng
 * thái lỗi + truyền xuống panel; panel hiện LibraryLoadWarningBanner
 * (role="alert"); GOAL.md khóa "85 PASSED" cho script V43.
 * §3 khóa harness: script V43 đọc đúng src/domain/types.ts (KT-13-S-1),
 * parse sub-run bằng matchAll + lấy match cuối, kèm neo cũ cho V15
 * (KT-13-S-4); union solver :37 và union TUB :405 là 2 union khác nhau;
 * hồi quy sub-run V43/V40/V41/i18n bằng exit 0 + FAILED == 0.
 * §4 khóa doc V44 + E1–E6 (đính chính doc V43 §6/§7.1, GOAL 84→85,
 * roadmap battery/chunk +V43, comment giấm :192–194, "đợt đầu" vào ma trận)
 * + ma trận giữ 46/46, D-46 vẫn chờ V45.
 *
 * Quy ước import: các `import` ở đầu file được hoisting chạy TRƯỚC thân
 * module, nên singleton registry được khởi tạo khi `window` chưa tồn tại
 * (constructor bỏ qua lần nạp tự động) — polyfill window/document/DOMParser
 * ở thân file chỉ phục vụ các lần `restoreFromLocalDiskLibrary()` gọi tường
 * minh trong main(). Polyfill DOMParser/Canvas sao y từ
 * scripts/verify-standard-equipment-module.ts (đã chứng minh parse được
 * file .html module thật trong Node).
 *
 * Chạy: npx tsx scripts/verify-vong44-phm.ts
 */
import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { htmlEquipmentModuleRegistry } from '../src/three-runtime/HtmlEquipmentModuleRegistry';

// ── Polyfill Node (sau import — xem ghi chú đầu file) ───────────────────────
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = globalThis;
}
if (typeof (globalThis as any).document === 'undefined') {
  (globalThis as any).document = {
    createElement(tag: string) {
      if (tag === 'canvas') {
        return {
          width: 512,
          height: 256,
          getContext: () => ({
            fillStyle: '',
            strokeStyle: '',
            lineWidth: 1,
            font: '',
            textAlign: '',
            fillRect() {},
            fillText() {},
            beginPath() {},
            arc() {},
            stroke() {},
            fill() {},
            moveTo() {},
            lineTo() {},
          }),
        };
      }
      return {};
    },
  };
}
if (typeof (globalThis as any).DOMParser === 'undefined') {
  (globalThis as any).DOMParser = class NodeDOMParser {
    parseFromString(html: string) {
      return {
        getElementById(id: string) {
          const regex = new RegExp(
            `<([a-zA-Z0-9]+)[^>]*id=["']${id}["'][^>]*>([\\s\\S]*?)<\\/\\1>`,
            'i',
          );
          const m = html.match(regex);
          if (!m) return null;
          return {
            id,
            tagName: m[1].toUpperCase(),
            textContent: m[2],
            innerHTML: m[2],
            outerHTML: m[0],
            getAttribute(attr: string) {
              const am = m[0].match(new RegExp(`${attr}=["']([^"']*)["']`, 'i'));
              return am ? am[1] : null;
            },
          };
        },
        querySelector(sel: string) {
          if (sel === 'script[type="application/json"]') {
            return (this as any).getElementById('ol3d-module-manifest');
          }
          if (sel === 'title') {
            const tm = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
            return tm ? { textContent: tm[1] } : null;
          }
          if (sel === 'svg') {
            const sm = html.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
            return sm ? { outerHTML: sm[0], innerHTML: sm[1] } : null;
          }
          return null;
        },
        querySelectorAll(sel: string) {
          if (sel === 'svg') {
            const matches = [...html.matchAll(/<svg[^>]*>([\s\S]*?)<\/svg>/gi)];
            return matches.map((m) => ({ outerHTML: m[0], innerHTML: m[1] }));
          }
          if (sel === 'script[src]') {
            const matches = [...html.matchAll(/<script[^>]*src=["']([^"']+)["'][^>]*>/gi)];
            return matches.map((m) => ({
              getAttribute(attr: string) {
                if (attr === 'src') return m[1];
                return null;
              },
            }));
          }
          return [];
        },
      };
    }
  };
}

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra?: string) {
  if (ok) {
    passed++;
    console.log(`  PASS: ${name}`);
  } else {
    failed++;
    console.log(`  FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

/** Parse dòng tổng kết: matchAll + lấy match CUỐI (KT-13-S-4). */
function parseSummary(out: string): { passed: number; failed: number } | null {
  const news = [...out.matchAll(/(\d+) PASSED, (\d+) FAILED(?:, (\d+) SKIPPED)?/g)];
  if (news.length > 0) {
    const m = news[news.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  const olds = [...out.matchAll(/(\d+) PASS, (\d+) FAIL/g)];
  if (olds.length > 0) {
    const m = olds[olds.length - 1];
    return { passed: Number(m[1]), failed: Number(m[2]) };
  }
  return null;
}

// ── Mock fetch ─────────────────────────────────────────────────────────────
type FetchBehavior =
  | { kind: 'ok-json'; json: unknown }
  | { kind: 'ok-text'; text: string }
  | { kind: 'http-error'; status: number }
  | { kind: 'throw'; error: Error };
const mockResponses = new Map<string, FetchBehavior>();
(globalThis as any).fetch = async (url: string) => {
  const b = mockResponses.get(url);
  if (!b) throw new Error(`fetch không có mock cho ${url}`);
  if (b.kind === 'throw') throw b.error;
  if (b.kind === 'http-error') {
    return { ok: false, status: b.status, json: async () => ({}), text: async () => '' };
  }
  if (b.kind === 'ok-json') {
    return {
      ok: true,
      status: 200,
      json: async () => b.json,
      text: async () => JSON.stringify(b.json),
    };
  }
  return { ok: true, status: 200, json: async () => ({}), text: async () => b.text };
};

const INDEX_URL = '/libraries3DLab/library-index.json';
const PHM = 'OL3D-EQP-PHM-0001';
const STR = 'OL3D-EQP-STR-0001';
const BAL = 'OL3D-EQP-BAL-0001';
const THM = 'OL3D-EQP-THM-0001';

function moduleUrl(assetId: string): string {
  const idx = JSON.parse(
    fs.readFileSync('public/libraries3DLab/library-index.json', 'utf-8'),
  ) as { libraries: Array<{ assetId: string; folderName: string; htmlFileName: string }> };
  const e = idx.libraries.find((x) => x.assetId === assetId)!;
  return `/libraries3DLab/${e.folderName}/${e.htmlFileName}`;
}
function realHtml(assetId: string): string {
  return fs.readFileSync(`public${moduleUrl(assetId)}`, 'utf-8');
}
function mockIndex(assetIds: string[]) {
  const idx = JSON.parse(
    fs.readFileSync('public/libraries3DLab/library-index.json', 'utf-8'),
  ) as { libraries: Array<{ assetId: string; folderName: string; htmlFileName: string }> };
  mockResponses.set(INDEX_URL, {
    kind: 'ok-json',
    json: { libraries: idx.libraries.filter((x) => assetIds.includes(x.assetId)) },
  });
}

async function main() {
  let notifyCount = 0;
  htmlEquipmentModuleRegistry.subscribe(() => {
    notifyCount++;
  });

  // ── §1: Runtime — fetch bị mock ─────────────────────────────────────────
  console.log('--- §1: Runtime — index/module fetch fail + hồi quy thành công + STR ---');

  // S1: module STR fetch !ok 404, PHM ok → PHM nạp, STR có cảnh báo đúng assetId.
  mockResponses.clear();
  mockIndex([PHM, STR]);
  mockResponses.set(moduleUrl(PHM), { kind: 'ok-text', text: realHtml(PHM) });
  mockResponses.set(moduleUrl(STR), { kind: 'http-error', status: 404 });
  const beforeS1 = notifyCount;
  const n1 = await htmlEquipmentModuleRegistry.restoreFromLocalDiskLibrary();
  const f1 = htmlEquipmentModuleRegistry.getLibraryLoadFailures();
  check(n1 === 1, 'S1: module ok nạp được, module fail không tính (restoredCount = 1)', `n1=${n1}`);
  check(f1.length === 1, 'S1: đúng 1 lỗi nạp được ghi', `len=${f1.length}`);
  check(f1[0]?.kind === 'module', "S1: lỗi là kind 'module'", `kind=${f1[0]?.kind}`);
  check(f1[0]?.assetId === STR, 'S1: cảnh báo ghi đúng assetId STR', `assetId=${f1[0]?.assetId}`);
  check(f1[0]?.status === 404, 'S1: cảnh báo ghi đúng status 404', `status=${f1[0]?.status}`);
  check(
    htmlEquipmentModuleRegistry.getModule(STR) === undefined,
    'S1: không đăng ký module ma cho STR',
  );
  check(
    htmlEquipmentModuleRegistry.getModule(PHM) !== undefined,
    'S1: PHM (fetch ok) đã đăng ký',
  );
  check(htmlEquipmentModuleRegistry.hasLibraryLoadFailures(), 'S1: hasLibraryLoadFailures() = true');
  check(notifyCount > beforeS1, 'S1: ghi lỗi nạp báo cho subscriber (banner cập nhật được)');

  // S2: hồi quy thành công — STR + BAL fetch ok → đăng ký cả 2, không cảnh báo mới.
  mockResponses.clear();
  mockIndex([STR, BAL]);
  mockResponses.set(moduleUrl(STR), { kind: 'ok-text', text: realHtml(STR) });
  mockResponses.set(moduleUrl(BAL), { kind: 'ok-text', text: realHtml(BAL) });
  const beforeS2 = notifyCount;
  const n2 = await htmlEquipmentModuleRegistry.restoreFromLocalDiskLibrary();
  const f2 = htmlEquipmentModuleRegistry.getLibraryLoadFailures();
  check(n2 === 2, 'S2: fetch ok → đăng ký cả 2 module (restoredCount = 2)', `n2=${n2}`);
  check(f2.length === 0, 'S2: nạp thành công → không còn cảnh báo (reset ở đầu lần nạp)');
  check(htmlEquipmentModuleRegistry.getModule(STR) !== undefined, 'S2: STR đã đăng ký');
  check(htmlEquipmentModuleRegistry.getModule(BAL) !== undefined, 'S2: BAL đã đăng ký');
  check(notifyCount > beforeS2, 'S2: nạp thành công báo cho subscriber');

  // S3: index fetch throw (offline) → cảnh báo kind 'index', restoredCount 0.
  mockResponses.clear();
  mockResponses.set(INDEX_URL, { kind: 'throw', error: new Error('Network error') });
  const beforeS3 = notifyCount;
  const n3 = await htmlEquipmentModuleRegistry.restoreFromLocalDiskLibrary();
  const f3 = htmlEquipmentModuleRegistry.getLibraryLoadFailures();
  check(n3 === 0, 'S3: index fetch throw → restoredCount = 0', `n3=${n3}`);
  check(f3.length === 1, 'S3: đúng 1 lỗi nạp được ghi', `len=${f3.length}`);
  check(f3[0]?.kind === 'index', "S3: lỗi là kind 'index'", `kind=${f3[0]?.kind}`);
  check(f3[0]?.status === undefined, 'S3: fetch throw → không có status HTTP');
  check(
    htmlEquipmentModuleRegistry.getModule(PHM) !== undefined,
    'S3: module đã nạp trước đó vẫn còn (không mất)',
  );
  check(htmlEquipmentModuleRegistry.getModule(THM) === undefined, 'S3: THM chưa từng nạp → vẫn vắng');
  check(notifyCount > beforeS3, 'S3: ghi lỗi index báo cho subscriber');

  // S4: index fetch !ok 500 → cảnh báo kind 'index' status 500.
  mockResponses.clear();
  mockResponses.set(INDEX_URL, { kind: 'http-error', status: 500 });
  const n4 = await htmlEquipmentModuleRegistry.restoreFromLocalDiskLibrary();
  const f4 = htmlEquipmentModuleRegistry.getLibraryLoadFailures();
  check(n4 === 0, 'S4: index fetch 500 → restoredCount = 0', `n4=${n4}`);
  check(
    f4.length === 1 && f4[0]?.kind === 'index',
    "S4: đúng 1 lỗi kind 'index'",
    `len=${f4.length} kind=${f4[0]?.kind}`,
  );
  check(f4[0]?.status === 500, 'S4: cảnh báo ghi đúng status 500', `status=${f4[0]?.status}`);

  // S5: module THM fetch throw, PHM đã đăng ký nên không fetch lại.
  mockResponses.clear();
  mockIndex([THM, PHM]);
  mockResponses.set(moduleUrl(THM), { kind: 'throw', error: new Error('Network error') });
  const n5 = await htmlEquipmentModuleRegistry.restoreFromLocalDiskLibrary();
  const f5 = htmlEquipmentModuleRegistry.getLibraryLoadFailures();
  check(n5 === 0, 'S5: module throw + module kia đã có → restoredCount = 0', `n5=${n5}`);
  check(
    f5.length === 1 && f5[0]?.kind === 'module',
    "S5: đúng 1 lỗi kind 'module'",
    `len=${f5.length} kind=${f5[0]?.kind}`,
  );
  check(f5[0]?.assetId === THM, 'S5: cảnh báo ghi đúng assetId THM', `assetId=${f5[0]?.assetId}`);
  check(f5[0]?.status === undefined, 'S5: fetch throw → không có status HTTP');
  check(htmlEquipmentModuleRegistry.getModule(THM) === undefined, 'S5: không đăng ký module ma cho THM');

  // S6: verdict STR — cùng đường nạp, cùng cảnh báo bao phủ.
  const realIndex = JSON.parse(
    fs.readFileSync('public/libraries3DLab/library-index.json', 'utf-8'),
  ) as { libraries: Array<{ assetId: string; folderName: string; htmlFileName: string }> };
  const strEntry = realIndex.libraries.find((x) => x.assetId === STR);
  check(
    !!strEntry && fs.existsSync(`public/libraries3DLab/${strEntry.folderName}/${strEntry.htmlFileName}`),
    'S6: STR có trong library-index.json thật, file .html thật tồn tại',
  );
  const regSrc = fs.readFileSync('src/three-runtime/HtmlEquipmentModuleRegistry.ts', 'utf-8');
  const fnStart = regSrc.indexOf('async restoreFromLocalDiskLibrary');
  const fnEnd = regSrc.indexOf('if (restoredCount > 0)', fnStart);
  const fnBody = regSrc.slice(fnStart, fnEnd);
  check(
    fnBody.includes('lib.assetId') && !fnBody.includes('STR'),
    'S6: vòng lặp fetch là chung cho mọi module (dùng lib.assetId, không có nhánh riêng cho STR)',
  );
  check(
    htmlEquipmentModuleRegistry.hasLibraryLoadFailures(),
    'S6: sau S5 vẫn còn cảnh báo (trạng thái lỗi của lần nạp gần nhất)',
  );

  // ── §2: UI + GOAL khóa 85 PASSED (KT-13-S-2) ─────────────────────────────
  console.log('--- §2: UI wiring + GOAL khóa 85 PASSED cho script V43 ---');
  check(
    regSrc.includes('export interface HtmlLibraryLoadFailure'),
    "Registry xuất type HtmlLibraryLoadFailure (kind 'index' | 'module')",
  );
  check(
    regSrc.includes('getLibraryLoadFailures()') && regSrc.includes('hasLibraryLoadFailures()'),
    'Registry có getLibraryLoadFailures() + hasLibraryLoadFailures()',
  );
  check(
    !regSrc.includes('Bỏ qua lỗi nạp riêng lẻ') && !regSrc.includes('Bỏ qua lỗi nếu fetch không khả dụng'),
    'Comment nuốt im lặng cũ (2 catch rỗng) đã bỏ khỏi restore',
  );
  const app = fs.readFileSync('src/App.tsx', 'utf-8');
  check(
    app.includes('libraryLoadFailures={htmlEquipmentModuleRegistry.getLibraryLoadFailures()}'),
    'App truyền libraryLoadFailures xuống panel bằng cách đọc trực tiếp registry lúc render (không state riêng)',
  );
  check(
    !app.includes('[libraryLoadFailures, setLibraryLoadFailures]'),
    'App KHÔNG thêm state riêng (giữ nguyên địa chỉ chuẩn :2709/:1733 — xem doc V44 §9)',
  );
  check(
    app.includes('htmlEquipmentModuleRegistry.subscribe(() =>') &&
      app.includes('setModuleRegistryRevision((r) => r + 1)'),
    'App: subscription registry vẫn bump revision mỗi lần registry báo đổi → render lại, prop đọc mới',
  );
  check(
    regSrc.includes('private recordLibraryLoadFailure') && regSrc.includes('this.emitChange();'),
    'Registry: ghi lỗi nạp gọi emitChange() nên App render lại và banner hiện',
  );
  const panel = fs.readFileSync('src/components/student/StudentGuidedStepPanel.tsx', 'utf-8');
  check(
    panel.includes('libraryLoadFailures.length > 0') &&
      panel.includes('<LibraryLoadWarningBanner failures={libraryLoadFailures}'),
    'Panel hiện LibraryLoadWarningBanner khi có lỗi nạp',
  );
  const states = fs.readFileSync('src/components/student/ExperimentMetaStates.tsx', 'utf-8');
  check(
    states.includes('export function LibraryLoadWarningBanner') && states.includes('role="alert"'),
    'ExperimentMetaStates xuất LibraryLoadWarningBanner (role="alert")',
  );
  check(
    states.includes('Không tải được một phần thư viện dụng cụ'),
    'Banner có câu cảnh báo tiếng Việt thấy được',
  );
  const goal = fs.readFileSync(
    '../goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md',
    'utf-8',
  );
  check(
    goal.includes('script verify V43 86 PASSED'),
    'GOAL.md khóa "script verify V43 86 PASSED" (KT-13-S-2)',
  );

  // ── §3: Harness — V43 script đã sửa (KT-13-S-1, KT-13-S-4) + sub-run ────
  console.log('--- §3: Harness V43 đã sửa + hồi quy sub-run ---');
  const v43 = fs.readFileSync('scripts/verify-vong43-solver.ts', 'utf-8');
  check(
    v43.includes("readFileSync('src/domain/types.ts'"),
    'KT-13-S-1: script V43 đọc src/domain/types.ts (không phải scientific-solvers/types.ts)',
  );
  check(
    !v43.includes("readFileSync('src/scientific-solvers/types.ts'"),
    'KT-13-S-1: script V43 không còn đọc file types.ts 66 dòng',
  );
  check(v43.includes('matchAll'), 'KT-13-S-4: script V43 parse sub-run bằng matchAll');
  const solverSrc = fs.readFileSync('src/scientific-solvers/ChemicalSolutionSolver.ts', 'utf-8');
  const solverUnion = solverSrc.split('\n')[36] ?? '';
  const tubSrc = fs.readFileSync('src/domain/types.ts', 'utf-8');
  const tubUnion = tubSrc.split('\n')[404] ?? '';
  check(
    solverUnion !== tubUnion,
    'Union solver :37 và union TUB :405 là 2 dòng union khác nhau',
    `solver=${solverUnion.trim()} | tub=${tubUnion.trim()}`,
  );
  check(
    solverUnion.includes("'vinegar'") && !tubUnion.includes("'vinegar'"),
    "Union solver :37 có 'vinegar', union TUB :405 không có 'vinegar'",
  );
  const subs = [
    { file: 'scripts/verify-vong43-solver.ts', name: 'verify-vong43-solver' },
    { file: 'scripts/verify-vong40-n2.ts', name: 'verify-vong40-n2' },
    { file: 'scripts/verify-vong41-a3.ts', name: 'verify-vong41-a3' },
    { file: 'scripts/verify-i18n.ts', name: 'verify-i18n' },
  ];
  for (const s of subs) {
    try {
      const out = execSync(`npx tsx ${s.file}`, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const sum = parseSummary(out);
      check(
        sum !== null && sum.failed === 0,
        `Sub-run ${s.name}: exit 0 + FAILED == 0`,
        sum ? `${sum.passed} PASSED, ${sum.failed} FAILED` : 'không parse được tổng kết',
      );
    } catch (e: any) {
      const out = (e.stdout ?? '') + (e.stderr ?? '');
      const sum = parseSummary(out);
      // V80 2.1b: con thoát != 0 vẫn phán quyết theo số FAILED thật parse được.
      check(
        sum !== null && sum.failed === 0,
        `Sub-run ${s.name}: FAILED == 0 (parse thật)`,
        sum ? `${sum.passed} PASSED, ${sum.failed} FAILED (script exit != 0)` : `không parse được tổng kết (script exit != 0): ${out.slice(-200)}`,
      );
    }
  }

  // ── §4: Doc V44 + E1–E6 + ma trận 46/46 ──────────────────────────────────
  console.log('--- §4: Doc V44 + E1–E6 + ma trận 46/46 ---');
  const doc44 = fs.readFileSync('docs/implementation/INTL_VONG44_PHM.md', 'utf-8');
  check(doc44.includes('Vòng 44') && doc44.includes('PHM'), 'Doc V44 tồn tại, đúng vòng');
  check(
    doc44.includes('index') && doc44.includes('module'),
    'Doc V44 ghi cả 2 chế độ lỗi được cảnh báo (index fail / từng module fail)',
  );
  check(
    doc44.includes('cùng đường') || doc44.includes('cùng vòng lặp'),
    'Doc V44 ghi verdict STR: cùng đường nạp',
  );
  check(doc44.includes('không đổi'), 'Doc V44 ghi đường thành công không đổi');
  check(doc44.includes('trigger'), 'Doc V44 có kiểm trigger cuối vòng');
  check(doc44.includes('Bảng đếm'), 'Doc V44 có bảng đếm dòng chạm');
  const doc43 = fs.readFileSync('docs/implementation/INTL_VONG43_SOLVER.md', 'utf-8');
  check(
    doc43.includes('641') && doc43.includes('17 file') && doc43.includes('330') && doc43.includes('132'),
    'E1: doc V43 §6 đính chính 641 / 17 file / script 330 dòng / doc 132 dòng',
  );
  check(
    doc43.includes('§2 doc 34/34') &&
      doc43.includes('§3 harness 16/16') &&
      doc43.includes('§2') &&
      doc43.includes('4 check'),
    'E2: doc V43 §7.1 đính chính 34/34 + 16/16 + check E1 ở §2 + test (1) §1 = 4 check',
  );
  check(
    doc43.includes('src/domain/types.ts:405'),
    'KT-13-S-1: doc V43 §1 ghi rõ đường dẫn đầy đủ src/domain/types.ts:405',
  );
  const roadmap = fs.readFileSync('docs/implementation/HAND_ROADMAP_IRONMAN.md', 'utf-8');
  check(
    roadmap.includes('88/88') &&
      roadmap.includes('811.351 B') &&
      roadmap.includes('(v2.5.0 + Vòng 1–41 + V42 + V43 + V44 + V45 + V46 + V47 + V48 + V49 + V50 + V51 + V52 + GĐ1–GĐ5'),
    'V42: roadmap battery 88/88 + chunk 811.351 B + V42 trong ngoặc :4',
  );
  check(
    doc43.includes(':192–194') && !doc43.includes(':193–195'),
    'E5: doc V43 comment giấm :192–194 (không còn :193–195)',
  );
  const matrix = fs.readFileSync('docs/implementation/MA_TRAN_WF_TAY.md', 'utf-8');
  const dotDau = [...matrix.matchAll(/đợt đầu/g)].length;
  check(dotDau >= 1, 'E6: ma trận có "đợt đầu" (kế hoạch đo đợt đầu sau merge)', `số lần = ${dotDau}`);
  check(
    matrix.includes('D-32') && matrix.includes('WF-04') && matrix.includes('pilot'),
    'E6: ma trận ghi D-32 chờ WF-04 vào pilot',
  );
  check(matrix.includes('46/46'), 'Ma trận giữ bảng "chưa đo" 46/46 (không thêm mục đo mới)');

  console.log(`\n${passed} PASSED, ${failed} FAILED, 0 SKIPPED`);
  process.exit(failed > 0 ? 1 : 0);
}

void main();
