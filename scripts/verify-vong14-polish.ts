/**
 * Vòng 14 (3) — Kiểm định polish dây nối:
 * (3a) dây quá dài vẽ đứt nét (LineDashedMaterial) + chip hover hiện dòng
 * cableTooLong; (3b) chip hover hiện cảnh báo sai jack + toast vp.w.wrongJackHint
 * khi tạo dây sai jack (helper warnWrongJackIfAny trong component).
 * Chạy: npx tsx scripts/verify-vong14-polish.ts
 *
 * Giới hạn: warnWrongJackIfAny nằm trong component LabViewport3D nên không
 * gọi trực tiếp từ tsx được — script kiểm tra (i) helper tồn tại + được gọi
 * ở cả 2 site tạo dây, (ii) luật jack mà helper mirror (inactiveTerminalsOf
 * của solveWiredCircuit) qua fixture solver, (iii) key toast vi/en.
 */
import * as fs from 'node:fs';
import { solveWiredCircuit } from '../src/three-runtime/AssemblySystem';
import { translate, ensureViTableLoaded, ensureEnTableLoaded } from '../src/i18n/LanguageContext';
import type { SceneInstance, CircuitWire } from '../src/domain/types';

await ensureViTableLoaded();
await ensureEnTableLoaded();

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
function inst(assetId: string, state: Record<string, unknown> = {}, pos: [number, number, number] = [0, 0, 0]): SceneInstance {
  return {
    instanceId: 'test-' + assetId + '-' + pos.join(','),
    assetId,
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: state as SceneInstance['instanceState'],
  };
}
function wire(a: SceneInstance, at: string, b: SceneInstance, bt: string): CircuitWire {
  return { id: `w-${a.instanceId}-${at}-${b.instanceId}-${bt}`, from: { instanceId: a.instanceId, terminalId: at }, to: { instanceId: b.instanceId, terminalId: bt }, color: 'red' };
}

const viewportSrc = fs.readFileSync('src/three-runtime/LabViewport3D.tsx', 'utf8');

console.log('-- (3a) dây quá dài vẽ đứt nét --');
check('block B dùng THREE.Line + LineDashedMaterial cho dây quá dài',
  viewportSrc.includes('new THREE.Line(lineGeo, lineMat)') && viewportSrc.includes('new THREE.LineDashedMaterial({'));
check('dashed: dashSize 0.008, gapSize 0.006, opacity 0.9',
  viewportSrc.includes('dashSize: 0.008') && viewportSrc.includes('gapSize: 0.006') && viewportSrc.includes('opacity: 0.9'));
check('dashed: màu đỏ 0xef4444 / đen 0x0f172a',
  viewportSrc.includes('color: wire.color === \'red\' ? 0xef4444 : 0x0f172a'));
check('dashed: computeLineDistances() sau khi tạo Line',
  viewportSrc.includes('dashedLine.computeLineDistances()'));
check('không còn vẽ dây dài mờ opacity 0.35 trong block B',
  !viewportSrc.includes('opacity: tooLong ? 0.35 : 1'));
check('chip hover có dòng cableTooLong khi isTooLong',
  viewportSrc.includes('hoveredTerminal.isTooLong') && viewportSrc.includes("t('solver.wiring.cableTooLong'"));
check('state hoveredTerminal có cờ isTooLong',
  viewportSrc.includes('isTooLong?: boolean'));

console.log('-- (3b) cảnh báo sai jack --');
check('chip hover có dòng wrongJack khi isWrongJack',
  viewportSrc.includes('hoveredTerminal.isWrongJack') && viewportSrc.includes("t('solver.wiring.wrongJack')"));
check('state hoveredTerminal có cờ isWrongJack',
  viewportSrc.includes('isWrongJack?: boolean'));
check('chip đọc reasonKey từ meterWiring đã reconcile',
  viewportSrc.includes("meterWiring?.reasonKey ===\n              'solver.wiring.wrongJack'") ||
    viewportSrc.includes("meterWiring?.reasonKey ==="));
check('helper warnWrongJackIfAny tồn tại, viewport KHÔNG import solveWiredCircuit',
  viewportSrc.includes('const warnWrongJackIfAny') &&
    !/import \{[^}]*solveWiredCircuit[^}]*\} from '\.\/AssemblySystem'/.test(viewportSrc));
check('helper được gọi ở cả 2 site tạo dây (click-to-connect + drag-release)',
  (viewportSrc.match(/warnWrongJackIfAny\(wire\.from, wire\.to\)/g) ?? []).length === 2);
check('helper kiểm thang A/DCA dùng com+10a, thang V/Ω dùng com+v',
  viewportSrc.includes("mode === 'A' || mode === 'DCA'") && viewportSrc.includes("ref.terminalId === 'v'") && viewportSrc.includes("ref.terminalId === '10a'"));
check('toast dùng key vp.w.wrongJackHint',
  viewportSrc.includes("translate(langRef.current, 'vp.w.wrongJackHint')"));
check('vp.w.wrongJackHint vi (không trả raw key)',
  translate('vi', 'vp.w.wrongJackHint').startsWith('⚠️ Sai jack'));
check('vp.w.wrongJackHint en (không trả raw key)',
  translate('en', 'vp.w.wrongJackHint').startsWith('⚠️ Wrong jack'));

console.log('-- (3b) luật jack qua solver (helper mirror luật này) --');
const res10 = inst('OL3D-EQP-RES-0001', { resistanceOhms: 10 });
const ampDca = inst('OL3D-EQP-AMP-0001', { multimeterMode: 'DCA' });
const wWrongA = solveWiredCircuit([ampDca, res10], [wire(ampDca, 'v', res10, 'a')]);
check('AMP thang DCA + dây trên jack V → wrongJack',
  wWrongA.meters[ampDca.instanceId]?.reasonKey === 'solver.wiring.wrongJack',
  wWrongA.meters[ampDca.instanceId]?.reasonKey ?? '—');
const volDcv = inst('OL3D-EQP-VOL-0001', { multimeterMode: 'DCV' });
const wWrongV = solveWiredCircuit([volDcv, res10], [wire(volDcv, '10a', res10, 'a')]);
check('VOL thang DCV + dây trên jack 10A → wrongJack',
  wWrongV.meters[volDcv.instanceId]?.reasonKey === 'solver.wiring.wrongJack',
  wWrongV.meters[volDcv.instanceId]?.reasonKey ?? '—');
const wOkA = solveWiredCircuit([ampDca, res10], [wire(ampDca, '10a', res10, 'a')]);
check('AMP thang DCA + dây trên jack 10A (đúng) → meterIncomplete, KHÔNG wrongJack',
  wOkA.meters[ampDca.instanceId]?.reasonKey === 'solver.wiring.meterIncomplete',
  wOkA.meters[ampDca.instanceId]?.reasonKey ?? '—');
const wOkV = solveWiredCircuit([volDcv, res10], [wire(volDcv, 'v', res10, 'a')]);
check('VOL thang DCV + dây trên jack V (đúng) → meterIncomplete, KHÔNG wrongJack',
  wOkV.meters[volDcv.instanceId]?.reasonKey === 'solver.wiring.meterIncomplete',
  wOkV.meters[volDcv.instanceId]?.reasonKey ?? '—');

console.log(`\nVòng 14 polish: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
