/**
 * OPENLAB 3D — Vòng 7 (D): đóng gói SCORM 2004 (1 package = 15 workflow).
 *
 * Chạy:  node scripts/package-scorm.mjs   (từ thư mục gốc của bản sao chạy thử)
 * Xuất:  openlab3d-scorm-2.5.0.zip ở thư mục gốc.
 *
 * Các bước:
 *  1. Chạy `npm run build` (vite build; prebuild tải asset hand-tracking nếu thiếu).
 *  2. Đọc 15 workflow (id + titleVi) TRỰC TIẾP từ
 *     src/experiments/ExperimentWorkflows.ts bằng regex — không sao chép
 *     danh sách, không import TS (script .mjs không import được .ts).
 *     Nếu parse được khác 15 workflow thì DỪNG và báo lỗi.
 *  3. Sinh imsmanifest.xml 15 item trong 1 package. LƯU Ý RANH GIỚI FILE:
 *     ScormXapiPackageEngine.generateImsManifestXml chỉ sinh 1 item cho
 *     1 workflow và file đó KHÔNG thuộc phạm vi sửa của Vòng 7 (D), nên
 *     manifest 15 item được sinh NGAY TẠI script này, theo đúng cùng format
 *     (namespace SCORM 2004 4th Ed, schema, resource href="index.html").
 *     15 item cùng trỏ về 1 resource SCO duy nhất (RES_OPENLAB3D,
 *     href index.html) — app mở màn hình chọn workflow; deep-launch theo
 *     từng workflow dùng launchURL ?workflow=WF-xx trong cmi5.xml.
 *     Người tích hợp có thể chuyển hàm này vào ScormXapiPackageEngine ở vòng sau.
 *  4. Copy toàn bộ dist/ vào thư mục staging, TRỪ dist/hand-tracking/
 *     (26 MB — xem lý do bên dưới) + thêm imsmanifest.xml và cmi5.xml.
 *  5. Nén bằng jszip (devDependency, đã cài 3.10.2) thành file zip.
 *
 * VỀ dist/hand-tracking/ (26 MB trên tổng dist 33 MB):
 * - ĐÃ LOẠI khỏi gói SCORM. Cơ sở: HandTrackingController.init() kiểm tra
 *   local trước bằng HEAD (/hand-tracking/hand_landmarker.task + wasm glue);
 *   nếu vắng thì dùng fallback CDN đã pin: WASM qua
 *   cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm và model qua
 *   storage.googleapis.com/mediapipe-models/.../hand_landmarker.task
 *   (xem src/hand-tracking/HandTrackingController.ts, init()).
 *   => Gói SCORM nhẹ (~7 MB) và camera tay vẫn chạy được khi có mạng.
 * - HẠN CHẾ: nếu LMS chạy offline hoàn toàn (không ra được jsDelivr /
 *   Google Storage) thì camera tay sẽ không nạp được model. Trường hợp đó
 *   người tích hợp có thể bỏ loại trừ này (xóa 'hand-tracking' khỏi
 *   EXCLUDED_DIST_DIRS) để gói đầy đủ 33 MB.
 */

import { execSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST_DIR = join(ROOT, 'dist');
const STAGING_DIR = join(ROOT, '.scorm-staging');
const OUT_ZIP = join(ROOT, 'openlab3d-scorm-2.5.0.zip');
const WORKFLOWS_TS = join(ROOT, 'src', 'experiments', 'ExperimentWorkflows.ts');
const CMI5_XML = join(ROOT, 'public', 'cmi5.xml');

/** Thư mục trong dist/ bị loại khỏi gói SCORM (xem ghi chú đầu file). */
const EXCLUDED_DIST_DIRS = new Set(['hand-tracking']);

function escapeXml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Parse 15 workflow (id + titleVi) từ ExperimentWorkflows.ts. */
function readWorkflows() {
  const src = readFileSync(WORKFLOWS_TS, 'utf8');
  const re = /workflowId: '(WF-\d+)'[\s\S]{0,200}?titleVi: '([^']+)'/g;
  const workflows = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    workflows.push({ id: m[1], titleVi: m[2] });
  }
  if (workflows.length !== 15) {
    throw new Error(
      `[package-scorm] Parse được ${workflows.length} workflow từ ExperimentWorkflows.ts (cần đúng 15) — dừng đóng gói, không tạo zip.`,
    );
  }
  return workflows;
}

/**
 * imsmanifest.xml SCORM 2004 4th Edition, 15 item / 1 package.
 * Cùng format với ScormXapiPackageEngine.generateImsManifestXml (1 workflow),
 * mở rộng thành 15 item + 1 resource SCO chung.
 */
function buildManifestXml(workflows) {
  const items = workflows
    .map(
      (w) =>
        `      <item identifier="ITEM_${w.id}" identifierref="RES_OPENLAB3D">\n        <title>${escapeXml(w.titleVi)}</title>\n      </item>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="OPENLAB3D_ALL_WORKFLOWS" version="1.3"
          xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"
          xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_v1p3"
          xmlns:adlseq="http://www.adlnet.org/xsd/adlseq_v1p3"
          xmlns:adlnav="http://www.adlnet.org/xsd/adlnav_v1p3"
          xmlns:imsss="http://www.imsglobal.org/xsd/imsss"
          xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>2004 4th Edition</schemaversion>
  </metadata>
  <organizations default="OPENLAB3D_ORG">
    <organization identifier="OPENLAB3D_ORG">
      <title>OpenLab 3D — Phòng thí nghiệm Khoa học tự nhiên 3D</title>
${items}
    </organization>
  </organizations>
  <resources>
    <resource identifier="RES_OPENLAB3D" type="webcontent" adlcp:scormType="sco" href="index.html">
      <file href="index.html" />
    </resource>
  </resources>
</manifest>
`;
}

function collectFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full));
    else out.push(full);
  }
  return out;
}

async function main() {
  console.log('[package-scorm] Bước 1/5: chạy vite build...');
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

  console.log('[package-scorm] Bước 2/5: đọc 15 workflow từ ExperimentWorkflows.ts...');
  const workflows = readWorkflows();
  console.log(`[package-scorm] Đã đọc ${workflows.length} workflow (${workflows[0].id}..${workflows[workflows.length - 1].id}).`);

  console.log('[package-scorm] Bước 3/5: chuẩn bị staging (copy dist/, loại hand-tracking/)...');
  rmSync(STAGING_DIR, { recursive: true, force: true });
  mkdirSync(STAGING_DIR, { recursive: true });
  cpSync(DIST_DIR, STAGING_DIR, {
    recursive: true,
    filter: (src) => {
      const rel = src.slice(DIST_DIR.length + 1);
      const first = rel.split(/[\\/]/)[0];
      return !EXCLUDED_DIST_DIRS.has(first);
    },
  });
  const manifestXml = buildManifestXml(workflows);
  writeFileSync(join(STAGING_DIR, 'imsmanifest.xml'), manifestXml, 'utf8');
  if (existsSync(CMI5_XML)) {
    cpSync(CMI5_XML, join(STAGING_DIR, 'cmi5.xml'));
  } else {
    console.warn('[package-scorm] CẢNH BÁO: không thấy public/cmi5.xml — gói sẽ thiếu cmi5.xml.');
  }

  console.log('[package-scorm] Bước 4/5: nén bằng jszip...');
  const zip = new JSZip();
  const files = collectFiles(STAGING_DIR);
  for (const file of files) {
    const rel = file.slice(STAGING_DIR.length + 1).split(/[\\/]/).join('/');
    zip.file(rel, readFileSync(file));
  }
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  writeFileSync(OUT_ZIP, buf);

  console.log('[package-scorm] Bước 5/5: kiểm tra gói...');
  const names = Object.keys(zip.files);
  const hasHandTracking = names.some((n) => n.startsWith('hand-tracking/'));
  const itemCount = (manifestXml.match(/<item identifier=/g) || []).length;
  const zipMb = (statSync(OUT_ZIP).size / 1024 / 1024).toFixed(2);
  console.log(`[package-scorm] XONG: ${OUT_ZIP} (${zipMb} MB, ${names.length} file).`);
  console.log(`[package-scorm] imsmanifest.xml: ${itemCount} item; hand-tracking trong zip: ${hasHandTracking ? 'CÓ (lỗi!)' : 'không có (đã loại đúng)'}.`);
  if (itemCount !== 15) throw new Error('[package-scorm] Manifest không đủ 15 item.');
  if (hasHandTracking) throw new Error('[package-scorm] Zip vẫn chứa hand-tracking/ — lỗi loại trừ.');
  rmSync(STAGING_DIR, { recursive: true, force: true });
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
