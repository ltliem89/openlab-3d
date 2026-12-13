/**
 * P0-5 (audit 2026-12-12) bản giảm nhẹ — verify module HTML:
 *  §1 Chặn cứng API nhạy cảm: từng API trong danh sách → script KHÔNG
 *     chạy (không có buildEquipmentGroup), blockedSensitiveApis ghi rõ,
 *     cảnh báo nói thật (không "đã cô lập qua sandbox").
 *  §2 Module sạch chạy được; từ khóa trong chuỗi/comment/template/regex
 *     không chặn nhầm; module mẫu + thư viện gốc public/libraries3DLab
 *     không bị chặn nhầm.
 *  §3 Sanitize SVG: script/onload/javascript:/foreignObject/style độc
 *     bị loại; SVG sạch giữ nguyên; sanitize cả khi parse module.
 *  §4 Module đã lưu chờ xác nhận: nạp metadata không chạy script →
 *     xác nhận mới chạy; bỏ qua thì không chạy + không hỏi lại cùng
 *     bản; nội dung đổi thì hỏi lại; module chứa API nhạy cảm xác nhận
 *     xong vẫn bị chặn cứng. (Mô phỏng ở mức logic registry qua
 *     importMultipleHtmlStringsFromLibraryFolder requireConfirmation —
 *     cùng cổng với đường IndexedDB/delta trong applyStoredLibraryEntry.)
 *  §5 Câu chữ: không còn "sandbox an toàn"/"đã cô lập qua sandbox";
 *     cổng G7 nói thật module chạy trong trang, nguồn tin cậy.
 *
 * Chạy: npx tsx scripts/verify-p0-module-html-20261213.ts
 */
import * as fs from 'node:fs';
import {
  htmlEquipmentModuleRegistry,
  scanModuleScriptForSensitiveApis,
  sanitizeModuleSvgMarkup,
  SAMPLE_PH_METER_HTML_MODULE,
  SAMPLE_MAGNETIC_STIRRER_HTML_MODULE,
  SAMPLE_TDS_CONDUCTIVITY_HTML_MODULE,
} from '../src/three-runtime/HtmlEquipmentModuleRegistry';

// ── Polyfill Node (sau import: constructor registry bỏ qua nạp tự động
// khi chưa có window; chỉ cần document stub + DOMParser regex như V44) ──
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
                return attr === 'src' ? m[1] : null;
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

let seq = 0;
function moduleHtml(scriptCode: string, iconSvg?: string): string {
  seq++;
  const assetId = `OL3D-TEST-P05-${String(seq).padStart(4, '0')}`;
  const manifest = JSON.stringify({
    asset: {
      assetId,
      slug: `test-p05-${seq}`,
      name: { vi: `Thiết bị thử P0-5 ${seq}`, en: `P0-5 test ${seq}` },
    },
  });
  return `<!DOCTYPE html><html><head><title>OL3D HTML Module — ${assetId}</title></head><body>
<script id="ol3d-module-manifest" type="application/json">${manifest}</script>
<template id="ol3d-module-icon">${iconSvg ?? '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="10" width="60" height="60" fill="#38BDF8"/></svg>'}</template>
<script id="ol3d-module-3d-script">${scriptCode}</script>
</body></html>`;
}

const CLEAN_BUILDER = `
window.OL3D_EQUIPMENT_MODULE = {
  buildEquipmentMesh: function (THREE) {
    var g = new THREE.Group();
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
    g.add(mesh);
    return g;
  }
};`;

async function main() {
  // ── §1: Chặn cứng từng API nhạy cảm ──────────────────────────────────
  console.log('--- §1: Chặn cứng API nhạy cảm (script không chạy) ---');
  const sensitiveCases: Array<{ name: string; code: string }> = [
    { name: 'fetch()', code: `fetch('https://example.invalid/x');` },
    { name: 'XMLHttpRequest', code: `var x = new XMLHttpRequest();` },
    { name: 'WebSocket', code: `var w = new WebSocket('wss://example.invalid');` },
    { name: 'EventSource', code: `var e = new EventSource('/x');` },
    { name: 'navigator.sendBeacon', code: `navigator.sendBeacon('/x', 'y');` },
    { name: 'importScripts', code: `importScripts('https://example.invalid/a.js');` },
    { name: 'localStorage', code: `var v = localStorage.getItem('ol3d_xapi_actor_v1');` },
    { name: 'sessionStorage', code: `sessionStorage.setItem('k', 'v');` },
    { name: 'IndexedDB', code: `indexedDB.open('db');` },
    { name: 'document.cookie', code: `var c = document.cookie;` },
    { name: 'eval()', code: `eval('1+1');` },
    { name: 'Function() lồng', code: `var f = new Function('return 1');` },
    { name: 'dynamic import()', code: `import('https://example.invalid/m.js');` },
    { name: 'globalThis', code: `var g = globalThis;` },
    { name: 'window.parent', code: `var p = window.parent;` },
    { name: 'window.top', code: `var t = window.top;` },
    { name: 'window.open()', code: `window.open('https://example.invalid');` },
    { name: 'window.location', code: `window.location.href = 'https://example.invalid';` },
    { name: 'gán location', code: `location = 'https://example.invalid';` },
    { name: 'document.body', code: `document.body.innerHTML = 'x';` },
    { name: 'document.write', code: `document.write('x');` },
    { name: 'navigator.clipboard', code: `navigator.clipboard.readText();` },
    { name: 'serviceWorker', code: `navigator.serviceWorker.register('/sw.js');` },
    { name: 'Worker', code: `var wk = new Worker('/w.js');` },
    { name: 'BroadcastChannel', code: `var bc = new BroadcastChannel('x');` },
    { name: 'postMessage()', code: `postMessage('x', '*');` },
    { name: '.constructor', code: `var F = this.constructor.constructor;` },
    { name: '__proto__', code: `var o = {}; o.__proto__ = {};` },
    { name: 'setTimeout chuỗi', code: `setTimeout('alert(1)', 0);` },
    { name: "khóa ['fetch']", code: `window['fetch']('/x');` },
    { name: 'unicode escape che API', code: `\\u0066etch('/x');` },
    { name: 'fetch trong ${} template', code: 'var s = `${fetch("/x")}`;' },
    { name: 'history.pushState', code: `history.pushState({}, '', '/x');` },
    // Vá lỗ kiểm định độc lập 13/12: kênh mạng "tên thường".
    {
      name: 'new Image() + src https',
      code: `var i = new Image(); i.src = 'https://example.invalid/x.png';`,
    },
    {
      name: 'new window.Image()',
      code: `var i = new window.Image();`,
    },
    {
      name: 'gán .src biến (createElement img)',
      code: `var i = document.createElement('img'); i.src = someUrl;`,
    },
    {
      name: 'THREE.TextureLoader',
      code: `new THREE.TextureLoader().load('https://example.invalid/t.png');`,
    },
    {
      name: 'THREE.FileLoader',
      code: `new THREE.FileLoader().load('https://example.invalid/f.json');`,
    },
    {
      name: 'THREE.ImageLoader',
      code: `new THREE.ImageLoader().load('https://example.invalid/i.png');`,
    },
    {
      name: 'THREE.AudioLoader',
      code: `new THREE.AudioLoader().load('https://example.invalid/a.mp3');`,
    },
    { name: 'đọc location.href', code: `var u = location.href;` },
    {
      name: 'đọc location.hostname/search/hash/origin',
      code: `var a = location.hostname; var b = location.search; var c = location.hash; var d = location.origin;`,
    },
  ];
  for (const c of sensitiveCases) {
    const pkg = htmlEquipmentModuleRegistry.parseHtmlModule(
      moduleHtml(`${c.code}\n${CLEAN_BUILDER}`),
    );
    check(
      pkg.buildEquipmentGroup === undefined &&
        (pkg.blockedSensitiveApis?.length ?? 0) > 0,
      `chặn cứng: ${c.name}`,
      `builder=${typeof pkg.buildEquipmentGroup} blocked=${JSON.stringify(pkg.blockedSensitiveApis)}`,
    );
  }
  const blockedPkg = htmlEquipmentModuleRegistry.parseHtmlModule(
    moduleHtml(`fetch('/x');\n${CLEAN_BUILDER}`),
  );
  const blockedWarning = blockedPkg.validationReport?.securityWarnings.join(' ') ?? '';
  check(
    blockedWarning.includes('KHÔNG được chạy') &&
      blockedWarning.includes('chỉ nạp module từ nguồn tin cậy'),
    'cảnh báo chặn nói rõ không chạy + nguồn tin cậy',
    blockedWarning,
  );
  check(
    !blockedWarning.includes('đã cô lập qua sandbox'),
    'cảnh báo chặn không còn câu sai "đã cô lập qua sandbox"',
  );
  check(
    blockedPkg.validationReport?.gates.find((g) => g.gateId === 'G7_SECURITY_PROVENANCE')
      ?.status === 'FAIL',
    'module bị chặn → cổng G7 FAIL',
  );

  // ── §2: Module sạch + không chặn nhầm ────────────────────────────────
  console.log('--- §2: Module sạch chạy được, không chặn nhầm ---');
  const cleanPkg = htmlEquipmentModuleRegistry.parseHtmlModule(moduleHtml(CLEAN_BUILDER));
  check(
    typeof cleanPkg.buildEquipmentGroup === 'function' &&
      !cleanPkg.blockedSensitiveApis,
    'module sạch: script chạy, có buildEquipmentGroup',
  );
  const THREE = await import('three');
  const group = cleanPkg.buildEquipmentGroup?.(THREE as any, cleanPkg.asset);
  check(!!group && group.children.length === 1, 'module sạch: dựng được Group 3D');

  const labelPkg = htmlEquipmentModuleRegistry.parseHtmlModule(
    moduleHtml(`
      // Nhãn màn hình: fetch localStorage document.cookie chỉ là chữ
      var label = 'fetch() localStorage sessionStorage indexedDB eval()';
      var tpl = \`WebSocket XMLHttpRequest \${label}\`;
      var re = /fetch\\s*\\(|localStorage/;
      var ratio = 10 / 2 / 5;
      /* window.parent globalThis trong comment khối */
      ${CLEAN_BUILDER}`),
  );
  check(
    typeof labelPkg.buildEquipmentGroup === 'function' &&
      !labelPkg.blockedSensitiveApis,
    'từ khóa trong chuỗi/comment/template/regex không chặn nhầm',
    JSON.stringify(labelPkg.blockedSensitiveApis),
  );
  check(
    scanModuleScriptForSensitiveApis(
      `var c = document.createElement('canvas'); var el = document.getElementById('x'); var ac = window.AudioContext;`,
    ).length === 0,
    'API proxy hợp lệ (createElement/getElementById/AudioContext) được phép',
  );
  check(
    scanModuleScriptForSensitiveApis(
      `var tex = new THREE.CanvasTexture(canvas); var locationLabel = 'Vị trí'; var imageLabel = tex.image; mesh.position.set(0, 0, 0);`,
    ).length === 0,
    'CanvasTexture nội bộ + tên biến chứa location/image không chặn nhầm',
  );

  for (const [name, sample] of [
    ['SAMPLE_PH_METER', SAMPLE_PH_METER_HTML_MODULE],
    ['SAMPLE_MAGNETIC_STIRRER', SAMPLE_MAGNETIC_STIRRER_HTML_MODULE],
    ['SAMPLE_TDS_CONDUCTIVITY', SAMPLE_TDS_CONDUCTIVITY_HTML_MODULE],
  ] as const) {
    const pkg = htmlEquipmentModuleRegistry.parseHtmlModule(sample);
    check(
      !pkg.blockedSensitiveApis && typeof pkg.buildEquipmentGroup === 'function',
      `module mẫu ${name} không bị chặn, dựng hình được`,
      JSON.stringify(pkg.blockedSensitiveApis),
    );
  }

  const libRoot = 'public/libraries3DLab';
  const libDirs = fs
    .readdirSync(libRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory());
  let libCount = 0;
  let libBlocked: string[] = [];
  for (const dir of libDirs) {
    for (const file of fs.readdirSync(`${libRoot}/${dir.name}`)) {
      if (!file.endsWith('.html')) continue;
      libCount++;
      const pkg = htmlEquipmentModuleRegistry.parseHtmlModule(
        fs.readFileSync(`${libRoot}/${dir.name}/${file}`, 'utf-8'),
      );
      if (pkg.blockedSensitiveApis) {
        libBlocked.push(`${dir.name}/${file}: ${pkg.blockedSensitiveApis.join(',')}`);
      }
    }
  }
  check(
    libCount > 0 && libBlocked.length === 0,
    `thư viện gốc ${libCount} module không bị chặn nhầm`,
    libBlocked.join(' | '),
  );

  // ── §3: Sanitize SVG ─────────────────────────────────────────────────
  console.log('--- §3: Sanitize SVG module ---');
  const dirtySvg =
    '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" onload="alert(1)">' +
    '<script>alert(2)</script>' +
    '<rect x="5" y="5" width="70" height="70" fill="#fff" onclick="alert(3)"/>' +
    '<a href="javascript:alert(4)"><text x="10" y="20">x</text></a>' +
    '<foreignObject width="80" height="80"><div xmlns="http://www.w3.org/1999/xhtml">hi</div></foreignObject>' +
    '<image href="https://example.invalid/tracker.png" width="10" height="10"/>' +
    '<use href="#grad"/><defs><linearGradient id="grad"><stop offset="0" stop-color="#38BDF8"/></linearGradient></defs>' +
    '<animate attributeName="href" values="javascript:alert(5)"/>' +
    '<style>@import "https://example.invalid/x.css"; .a{fill:red}</style>' +
    '</svg>';
  const cleaned = sanitizeModuleSvgMarkup(dirtySvg);
  check(!/<script/i.test(cleaned), 'SVG: loại <script>');
  check(!/\son[a-z]+\s*=/i.test(cleaned), 'SVG: loại onload/onclick');
  check(!/javascript:/i.test(cleaned), 'SVG: loại javascript: href + SMIL animate');
  check(!/foreignObject/i.test(cleaned), 'SVG: loại foreignObject');
  check(!/example\.invalid/.test(cleaned), 'SVG: loại URL ngoài (image href, @import)');
  check(
    cleaned.includes('<rect') && cleaned.includes('href="#grad"') && cleaned.includes('.a{fill:red}'),
    'SVG: giữ hình vẽ, use #fragment, style sạch',
    cleaned,
  );

  const cleanSvg =
    '<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="16" y="18" width="48" height="46" rx="8" fill="#1E293B" stroke="#38BDF8"/>' +
    '<circle cx="40" cy="52" r="6" fill="#0284C7"/><text x="40" y="30">pH 7.0</text></svg>';
  check(
    sanitizeModuleSvgMarkup(cleanSvg) === cleanSvg,
    'SVG sạch giữ nguyên từng ký tự',
  );

  // Vá lỗ kiểm định độc lập 13/12: viết hoa / '/' thay khoảng trắng.
  const caseSvg =
    '<svg viewBox="0 0 80 80" ONLOAD="alert(1)">' +
    '<rect x="5" y="5" width="70" height="70" OnLoad="alert(2)"/>' +
    '<circle cx="40" cy="40" r="10"/ONCLICK="alert(3)">' +
    '<SCRIPT>alert(4)</SCRIPT>' +
    '<a href="JaVaScRiPt:alert(5)"><text x="10" y="20">x</text></a>' +
    '<a/href="javascript:alert(6)"><text x="10" y="30">y</text></a>' +
    '<FOREIGNOBJECT width="80" height="80"><div>hi</div></FOREIGNOBJECT>' +
    '<rect/style="fill:url(https://example.invalid/x)" width="10" height="10"/>' +
    '</svg>';
  const caseCleaned = sanitizeModuleSvgMarkup(caseSvg);
  check(
    !/onload|onclick/i.test(caseCleaned),
    'SVG: loại ONLOAD/OnLoad/<svg/onload kiểu viết hoa và dấu /',
    caseCleaned,
  );
  check(!/<script/i.test(caseCleaned), 'SVG: loại <SCRIPT> viết hoa');
  check(
    !/javascript:/i.test(caseCleaned),
    'SVG: loại href JaVaScRiPt: và <a/href=javascript:>',
    caseCleaned,
  );
  check(
    !/foreignObject/i.test(caseCleaned) && !/example\.invalid/.test(caseCleaned),
    'SVG: loại <FOREIGNOBJECT> viết hoa + style url() sau dấu /',
    caseCleaned,
  );
  check(
    sanitizeModuleSvgMarkup('<svg/onload="alert(1)"><rect width="10" height="10"/></svg>') ===
      '<svg><rect width="10" height="10"/></svg>',
    'SVG: <svg/onload="…"> gỡ sạch, phần còn lại nguyên vẹn',
  );

  const svgPkg = htmlEquipmentModuleRegistry.parseHtmlModule(
    moduleHtml(CLEAN_BUILDER, dirtySvg),
  );
  check(
    !/<script/i.test(svgPkg.iconSvgMarkup) &&
      !/\son[a-z]+\s*=/i.test(svgPkg.iconSvgMarkup) &&
      !/javascript:/i.test(svgPkg.iconSvgMarkup),
    'SVG icon được làm sạch ngay khi parse module',
    svgPkg.iconSvgMarkup,
  );

  // Render sites dùng sanitizer (kiểm tra tĩnh 3 chỗ dangerouslySetInnerHTML module).
  for (const file of [
    'src/components/common/EquipmentThumbnailSvg.tsx',
    'src/components/common/EquipmentRealPhotoView.tsx',
    'src/components/common/EquipmentPreviewPanel.tsx',
  ]) {
    const src = fs.readFileSync(file, 'utf-8');
    check(
      src.includes('sanitizeModuleSvgMarkup(') &&
        !/dangerouslySetInnerHTML=\{\{ __html: (customModule|entry)\./.test(src),
      `${file.split('/').pop()}: render SVG qua sanitizeModuleSvgMarkup`,
    );
  }

  // ── §4: Module đã lưu chờ xác nhận ───────────────────────────────────
  console.log('--- §4: Module đã lưu không tự chạy, xác nhận mới chạy ---');
  const storedHtml = moduleHtml(CLEAN_BUILDER);
  const storedId = storedHtml.match(/OL3D-TEST-P05-\d+/)![0];
  const [pendingPkg] =
    await htmlEquipmentModuleRegistry.importMultipleHtmlStringsFromLibraryFolder(
      [storedHtml],
      { requireConfirmation: true },
    );
  check(
    pendingPkg.buildEquipmentGroup === undefined &&
      pendingPkg.pendingScriptConfirmation === true,
    'module đã lưu: chỉ nạp metadata, script chưa chạy',
  );
  check(
    htmlEquipmentModuleRegistry
      .getPendingStoredModules()
      .some((p) => p.assetId === storedId),
    'module đã lưu nằm trong danh sách chờ xác nhận',
  );
  check(
    htmlEquipmentModuleRegistry.confirmStoredModule(storedId) === true &&
      typeof htmlEquipmentModuleRegistry.getModule(storedId)?.buildEquipmentGroup ===
        'function' &&
      htmlEquipmentModuleRegistry.getModule(storedId)?.pendingScriptConfirmation !==
        true,
    'xác nhận xong: script chạy, có buildEquipmentGroup',
  );
  check(
    !htmlEquipmentModuleRegistry
      .getPendingStoredModules()
      .some((p) => p.assetId === storedId),
    'xác nhận xong: rời danh sách chờ',
  );

  // Nạp lại đúng bản đã xác nhận trong phiên → chạy ngay, không hỏi lại.
  const [againPkg] =
    await htmlEquipmentModuleRegistry.importMultipleHtmlStringsFromLibraryFolder(
      [storedHtml],
      { requireConfirmation: true },
    );
  check(
    typeof againPkg.buildEquipmentGroup === 'function' &&
      !htmlEquipmentModuleRegistry
        .getPendingStoredModules()
        .some((p) => p.assetId === storedId),
    'cùng nội dung đã xác nhận trong phiên: chạy ngay',
  );

  // Nội dung đổi (cùng assetId) → hỏi lại.
  const changedHtml = storedHtml.replace('0x38bdf8', '0xff0000');
  const [changedPkg] =
    await htmlEquipmentModuleRegistry.importMultipleHtmlStringsFromLibraryFolder(
      [changedHtml],
      { requireConfirmation: true },
    );
  check(
    changedPkg.buildEquipmentGroup === undefined &&
      htmlEquipmentModuleRegistry
        .getPendingStoredModules()
        .some((p) => p.assetId === storedId),
    'nội dung module đổi: chờ xác nhận lại, script chưa chạy',
  );
  check(
    htmlEquipmentModuleRegistry.dismissPendingStoredModule(storedId) === true &&
      htmlEquipmentModuleRegistry.getModule(storedId)?.buildEquipmentGroup ===
        undefined,
    'bỏ qua: script không chạy, module giữ dạng metadata',
  );
  const [dismissedAgain] =
    await htmlEquipmentModuleRegistry.importMultipleHtmlStringsFromLibraryFolder(
      [changedHtml],
      { requireConfirmation: true },
    );
  check(
    dismissedAgain.buildEquipmentGroup === undefined &&
      !htmlEquipmentModuleRegistry
        .getPendingStoredModules()
        .some((p) => p.assetId === storedId),
    'đã bỏ qua đúng bản này trong phiên: không hỏi lại, vẫn không chạy',
  );

  // Module chứa API nhạy cảm: chờ xác nhận thấy trước API bị chặn;
  // xác nhận xong vẫn bị chặn cứng.
  const evilHtml = moduleHtml(`fetch('/x');\n${CLEAN_BUILDER}`);
  const evilId = evilHtml.match(/OL3D-TEST-P05-\d+/)![0];
  await htmlEquipmentModuleRegistry.importMultipleHtmlStringsFromLibraryFolder(
    [evilHtml],
    { requireConfirmation: true },
  );
  const evilPending = htmlEquipmentModuleRegistry
    .getPendingStoredModules()
    .find((p) => p.assetId === evilId);
  check(
    !!evilPending && evilPending.blockedSensitiveApis.length > 0,
    'module độc chờ xác nhận: báo trước API sẽ bị chặn',
    JSON.stringify(evilPending),
  );
  htmlEquipmentModuleRegistry.confirmStoredModule(evilId);
  check(
    htmlEquipmentModuleRegistry.getModule(evilId)?.buildEquipmentGroup ===
      undefined &&
      (htmlEquipmentModuleRegistry.getModule(evilId)?.blockedSensitiveApis
        ?.length ?? 0) > 0,
    'xác nhận không mở khóa API nhạy cảm: vẫn chặn cứng',
  );

  // ── §5: Câu chữ thật ─────────────────────────────────────────────────
  console.log('--- §5: Câu chữ không gọi là sandbox an toàn ---');
  const registrySrc = fs.readFileSync(
    'src/three-runtime/HtmlEquipmentModuleRegistry.ts',
    'utf-8',
  );
  check(
    !registrySrc.includes('đã cô lập qua sandbox') ||
      registrySrc.includes('câu sai'),
    'không còn khẳng định "đã cô lập qua sandbox" (chỉ nhắc như câu sai cũ)',
  );
  check(!registrySrc.includes('Sandbox an toàn'), 'không còn "Sandbox an toàn"');
  check(
    !registrySrc.includes('Cổng An toàn Sandbox'),
    'cổng G7 không còn tên "Sandbox"',
  );
  const g7 = cleanPkg.validationReport?.gates.find(
    (g) => g.gateId === 'G7_SECURITY_PROVENANCE',
  );
  check(
    !!g7 &&
      g7.summaryVi.includes('chỉ nạp từ nguồn tin cậy') &&
      g7.details.some((d) => d.includes('không có sandbox cô lập')),
    'G7 module sạch nói thật: chạy trong trang, nguồn tin cậy',
    g7?.summaryVi,
  );

  console.log(`\n${passed} PASSED, ${failed} FAILED`);
  if (failed > 0) process.exit(1);
}

void main();
