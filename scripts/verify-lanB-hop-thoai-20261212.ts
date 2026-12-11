/**
 * Làn B 11/12/2026 — Tay điều khiển hộp thoại/modal.
 * Chạy: npx tsx scripts/verify-lanB-hop-thoai-20261212.ts
 *
 * Khóa 3 nguyên nhân khiến tay không điều khiển được hộp thoại:
 * 1. Lớp con trỏ tay nằm trong panel camera (fixed z-50 = stacking
 *    context) nên chấm z-[100] vẫn bị modal z-50 render sau che mất.
 *    Nay portal ra document.body + z-[200] (trên cả modal z-[120]);
 *    panel camera nổi z-[130] khi ở chế độ con trỏ, thân panel xuyên
 *    chuột/tay (pointer-events-none), nút trong panel vẫn bấm được.
 * 2. Hầu hết nút modal/cài đặt chưa có data-hand-clickable (allowlist
 *    V53) nên dwell/chụm không click, chỉ hiện hint cấm. Nay mọi
 *    <button> trong các file hộp thoại/cài đặt dưới đây đều có key,
 *    cộng checkbox (xác nhận phụ huynh, tùy chọn môi trường).
 * 3. Khóa dwell chỉ theo tên key: trượt sang nút cùng tên bị coi là
 *    cùng target (dwell cộng dồn + chốt clicked chặn click thứ hai).
 *    Nay khóa theo từng phần tử (WeakMap id), nút disabled không nhận
 *    dwell. Harness thuần dưới đây chạy HandCursorDwellTracker thật.
 * Tay thật chưa đo — không check nào tuyên bố số tay thật. Exit 1 khi FAIL.
 */
import { readFileSync } from 'node:fs';
import { HandCursorDwellTracker } from '../src/hand-tracking/handCursor';

let pass = 0;
let fail = 0;
const failures: string[] = [];
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    failures.push(name);
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}
const read = (p: string) => readFileSync(p, 'utf-8');
const count = (s: string, n: string) => s.split(n).length - 1;

/** Cắt thẻ mở JSX tại '>' ở độ sâu ngoặc 0 (bỏ qua => trong onClick). */
function openingTag(src: string, start: number): string {
  let depth = 0;
  let quote: string | null = null;
  for (let i = start; i < src.length; i += 1) {
    const c = src[i];
    if (quote) {
      if (c === quote && src[i - 1] !== '\\') quote = null;
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{') depth += 1;
    else if (c === '}') depth -= 1;
    else if (c === '>' && depth === 0) return src.slice(start, i + 1);
  }
  return src.slice(start);
}
function lackingButtons(src: string): number {
  let lacking = 0;
  for (const m of src.matchAll(/<button\b/g)) {
    if (!openingTag(src, m.index).includes('data-hand-clickable')) lacking += 1;
  }
  return lacking;
}

// §1 — Mọi nút trong hộp thoại/cài đặt có allowlist tay (số nút khóa 11/12/2026)
const dialogFiles: Array<[string, number]> = [
  ['src/components/navigation/TopNavBar.tsx', 53],
  ['src/components/modals/CurriculumMapModal.tsx', 3],
  ['src/components/modals/GradeReportModal.tsx', 4],
  ['src/components/modals/PrivacyPolicyModal.tsx', 4],
  ['src/components/modals/SocraticTutorModal.tsx', 3],
  ['src/components/modals/MicroMacroLensModal.tsx', 6],
  ['src/components/modals/ProjectStorageModals.tsx', 11],
  ['src/components/modals/LabEnvironmentSpecModal.tsx', 16],
  ['src/components/modals/LabVideoRecorderModal.tsx', 15],
  ['src/components/modals/NeuralDeviceNetworkModal.tsx', 36],
  ['src/components/student/StudentVideoGuideModal.tsx', 3],
  ['src/components/student/StudentModalsAndSubViews.tsx', 14],
  ['src/components/student/StudentGuidedStepPanel.tsx', 7],
  ['src/components/common/EquipmentPreviewPanel.tsx', 14],
  ['src/components/microscope/MicroscopeSimulationModal.tsx', 26],
  ['src/components/panels/DeviceControlInspector.tsx', 16],
  ['src/components/panels/NeuralSynapseIntroPanel.tsx', 8],
  ['src/components/hand-tracking/HandCameraPanel.tsx', 6],
];
let totalButtons = 0;
for (const [file, expected] of dialogFiles) {
  const src = read(file);
  const buttons = count(src, '<button');
  totalButtons += buttons;
  check(
    `§1 ${file.split('/').pop()}: ${expected} nút, 0 thiếu data-hand-clickable`,
    buttons === expected && lackingButtons(src) === 0,
    `buttons=${buttons} lacking=${lackingButtons(src)}`,
  );
}
console.log(`INFO tổng nút hộp thoại/cài đặt được khóa: ${totalButtons}`);

// §2 — Checkbox bấm được bằng tay (click() trên checkbox bật/tắt + onChange)
const privacy = read('src/components/modals/PrivacyPolicyModal.tsx');
check('§2.1 checkbox xác nhận phụ huynh có key privacy-parent-confirm',
  privacy.includes('data-hand-clickable="privacy-parent-confirm"'));
const labEnv = read('src/components/modals/LabEnvironmentSpecModal.tsx');
check('§2.2 4 checkbox môi trường có key',
  ['env-coord-toggle', 'env-walls-transparent', 'env-ceiling-visible', 'env-teacher-camera-disabled']
    .every((k) => labEnv.includes(`data-hand-clickable="${k}"`)));

// §3 — Nút chính đóng/xác nhận/cài đặt có mặt (đóng hộp thoại bằng tay)
const topNav = read('src/components/navigation/TopNavBar.tsx');
check('§3.1 menu Cài đặt: mở + Socrates + toàn màn hình + sáng/tối + ngôn ngữ',
  ['nav-settings-open', 'settings-socratic', 'settings-fullscreen', 'settings-dark', 'settings-lang']
    .every((k) => topNav.includes(`data-hand-clickable="${k}"`)));
check('§3.2 xác nhận reset: đóng/hủy/đồng ý',
  ['reset-confirm-close', 'reset-confirm-cancel', 'reset-confirm-ok']
    .every((k) => topNav.includes(`data-hand-clickable="${k}"`)));
const project = read('src/components/modals/ProjectStorageModals.tsx');
check('§3.3 lưu/danh sách dự án (z-[120]): đóng/lưu/mở/xóa',
  ['project-save-close', 'project-save-submit', 'project-list-close', 'project-load', 'project-delete-confirm']
    .every((k) => project.includes(`data-hand-clickable="${k}"`)));
const viewport = read('src/three-runtime/LabViewport3D.tsx');
check('§3.4 modal điều khiển thiết bị + kho chứa trong viewport: đóng/lấy lại',
  ['device-control-close', 'warehouse-close', 'warehouse-back-to-bench']
    .every((k) => viewport.includes(`data-hand-clickable="${k}"`)));

// §4 — Lớp con trỏ nổi trên mọi modal (portal + z-index)
const panel = read('src/components/hand-tracking/HandCameraPanel.tsx');
check('§4.1 cursorOverlay portal ra document.body',
  panel.includes("import { createPortal } from 'react-dom';") &&
    panel.includes('const cursorOverlay = createPortal(') &&
    panel.includes('document.body,'));
check('§4.2 chấm + chip Về bàn z-[200], không còn z-[100]/z-[60] cũ',
  panel.includes('top-3 z-[200] -translate-x-1/2') &&
    panel.includes('top-0 z-[200]') &&
    !panel.includes('z-[100]') && !panel.includes('z-[60]'));
const modalZs = [project, topNav].flatMap((s) =>
  [...s.matchAll(/fixed inset-0 z-\[(\d+)\]/g)].map((m) => Number(m[1])),
);
check('§4.3 modal cao nhất z-[120] < con trỏ z-[200]',
  modalZs.length > 0 && Math.max(...modalZs) === 120);
check('§4.4 panel camera z-[130] + xuyên chuột/tay khi ở chế độ con trỏ (cả 2 dạng)',
  count(panel, 'z-[130] pointer-events-none [&_button]:pointer-events-auto') === 2);
check('§4.5 chấm con trỏ pointer-events-none (elementFromPoint thấy nút dưới)',
  panel.includes('pointer-events-none fixed left-0 top-0 z-[200]'));

// §5 — Khóa dwell theo phần tử + nút disabled
check('§5.1 khóa dwell = tên#id phần tử qua WeakMap',
  panel.includes('handTargetIdsRef') && panel.includes('targetKey = `${baseKey}#${tid}`'));
check('§5.2 nút disabled không nhận dwell, hiện hint cấm',
  panel.includes('targetDisabled') && panel.includes('clickable.disabled'));
check('§5.3 nhãn con trỏ hiện tên gốc (không kèm #id)',
  panel.includes(': baseKey,'));

// Harness thuần: 2 nút cùng tên, khóa phần tử khác nhau → click được cả hai;
// khóa cũ (chỉ tên) → nút thứ hai bị chốt clicked chặn (tái lập lỗi cũ).
function pinchClicks(keys: string[]): number {
  const d = new HandCursorDwellTracker();
  let clicks = 0;
  let t = 0;
  for (const key of keys) {
    for (let i = 0; i < 8; i += 1) {
      t += 33;
      const out = d.update({
        rawX: 400, rawY: 300, targetKey: key,
        targetCenter: { x: 400, y: 300 }, pinching: true,
        nowMs: t, viewportWidth: 1280, viewportHeight: 800,
      });
      if (out.clicked) clicks += 1;
    }
  }
  return clicks;
}
check('§5.4 harness: khóa theo phần tử → chụm click 2 nút cùng tên = 2 click',
  pinchClicks(['project-load#1', 'project-load#2']) === 2);
check('§5.5 harness: khóa chỉ theo tên (lỗi cũ) → chỉ 1 click',
  pinchClicks(['project-load', 'project-load']) === 1);

console.log(`\nLàn B hộp thoại: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log(`FAIL list: ${failures.join('; ')}`);
process.exit(fail > 0 ? 1 : 0);
