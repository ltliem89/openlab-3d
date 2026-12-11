/**
 * Vòng 71 — Nhóm guard: helper dock dùng chung + TARE stamp, sửa 6 guard
 * pass giả/dạng yếu (WF-01 s4, WF-02 s2/s3, WF-03 s2, WF-06 s2, WF-15 s3),
 * hardening H1–H3, đếm N-2 bằng fixture.
 * Gói: ket-qua/V71-GOI-CODE.md (bản sửa P1, master ĐẠT không điều kiện
 * 16:01 07/12) + bảng bước 0 V71 (123 neo).
 *
 * §1 Fixture từng hạng mục (gói §4.1): fake-pass phải FAIL đúng nhánh/key,
 *    đúng phải PASS — chạy validationGuard trực tiếp, không cần tay thật.
 * §2 Đếm N-2: mã hóa bảng phân loại thiết kế §1.1 (47 guard; WF-04 s1
 *    ngoài mẫu số S-17; 10 lỗi thiết kế). Mỗi guard 1 case đúng; 10 lỗi
 *    mỗi lỗi 1 case sai cố ý. Xanh = case đúng PASS + (lỗi thiết kế:
 *    case sai cố ý FAIL). WF-11 s3 tính ĐỎ theo phân loại thiết kế (thuộc
 *    V65/C1 chưa land: ngưỡng 22 s là TẠM QĐ-48, T preset không phân biệt
 *    được bằng fixture — script chứng minh điều đó thay vì giấu). Cổng
 *    46/46 chỉ đóng khi V60+V68+V62+V65 đều xanh — script in vòng còn đỏ,
 *    không tự nâng mẫu số, không assert láo.
 * §3 Kiểm tra tĩnh mẫu guard (gói §2.8): không `??` trên field số đo
 *    trong guard V71 sửa; WF-13 không còn mượn key wf12; s2b/s2d wf13
 *    giữ nghĩa cũ; 15 key mới đủ vi/en; s2c/s3a wf02 đã đổi nghĩa;
 *    findBeakerDockedOnPan định nghĩa đúng 1 nơi; parity reasonVi↔khung
 *    dịch cho key mới.
 * §4 Hồi quy: 47 guard không throw với [] + instances tối thiểu, không
 *    guard nào pass rỗng; WF-15 s1 giữ nguyên 4 nhánh sau refactor hàm
 *    dùng chung; ngưỡng 15,0 / 0,02 / 65 / 80 khớp gói; chunk chính
 *    < 1.048.576 B (đo SIZE dist, ghi chính + tổng JS).
 * §5 Bộ đếm chuột V62 đọc được (phục vụ buổi đo M8 sau QĐ-22 — V71 không
 *    đo M8-WF05, không assert tiêu chí M8).
 *
 * Chưa đo ở script này (ghi rõ): tay thật/lớp thật (band [65, 80] ml,
 * delta 15 ml, dung sai ±0,02 N là giá trị khởi điểm từ số code — buổi
 * đo GĐ-D-1 xác nhận); M0-3 rót thật/slider qua mặt (số học rót +20 ml
 * đọc từ code App, harness fixture ở đây đo guard trên baseLiquidLevelMl
 * — rót thật qua UI chưa chạy); M0-5 springExtensionN = 0 chính xác do
 * reconcile (số code đã đọc: Σ móc × g/1000 làm tròn 2 chữ số, không móc
 * = 0,00 — harness reconcile thật chưa chạy ở script này).
 *
 * Chạy: npx vite build && npx tsx scripts/verify-vong71-nhom-guard.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { EXPERIMENT_WORKFLOWS } from '../src/experiments/ExperimentWorkflows';
import {
  findBeakerDockedOnPan,
  findOnBench,
  netPanMassG,
} from '../src/experiments/guardHelpers';
import type { SceneInstance } from '../src/domain/types';
import { STRINGS_VI } from '../src/i18n/vi';
import { STRINGS_EN } from '../src/i18n/en';
import {
  ensureEnTableLoaded,
  ensureViTableLoaded,
  translate,
} from '../src/i18n/LanguageContext';
import {
  getMouseInterventionCount,
  recordMouseIntervention,
  startMouseInterventionSession,
} from '../src/experiments/mouseIntervention';

await ensureViTableLoaded();
await ensureEnTableLoaded();

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
const count = (hay: string, needle: string) => hay.split(needle).length - 1;

// ---------------------------------------------------------------- fixture
let seq = 0;
function mkInst(
  assetId: string,
  state: Record<string, unknown> = {},
  pos: [number, number, number] = [0, 0, 0],
  opts: { visible?: boolean } = {},
): SceneInstance {
  seq++;
  return {
    instanceId: `inst-v71-${seq}`,
    assetId,
    assetVersion: '1',
    parentZone: 'bench-main',
    transform: { positionM: pos, rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
    visible: opts.visible ?? true,
    locked: false,
    labelVisible: true,
    instanceState: { attachmentSlot: 'bench', ...state },
  } as SceneInstance;
}
type Guard = (instances: SceneInstance[]) => {
  isPassed: boolean;
  reasonVi: string;
  reasonKey: string;
  reasonParams?: Record<string, number | string | undefined>;
};
function guardOf(wf: string, stepId: string): Guard {
  const step = EXPERIMENT_WORKFLOWS[wf].steps.find((s) => s.stepId === stepId);
  if (!step) throw new Error(`thiếu step ${stepId}`);
  return step.validationGuard as Guard;
}
const BAL = 'OL3D-EQP-BAL-0001';
const BKR = 'OL3D-EQP-BKR-0001';
const CYL = 'OL3D-EQP-CYL-0001';
const DYN = 'OL3D-EQP-DYN-0001';
const WGT = 'OL3D-EQP-WGT-0001';
const PSU = 'OL3D-EQP-PSU-0001';
const OLP = 'OL3D-EQP-OLP-0001';
const OPT = 'OL3D-EQP-OPT-0001';
const SCR = 'OL3D-EQP-SCR-0001';
const OBN = 'OL3D-EQP-OBN-0001';
const TUB = 'OL3D-EQP-TUB-0001';
const PHM = 'OL3D-EQP-PHM-0001';
const LIT = 'OL3D-EQP-LIT-0001';
const SOC = 'OL3D-EQP-SOC-0001';
const VOL = 'OL3D-EQP-VOL-0001';
const AMP = 'OL3D-EQP-AMP-0001';
const SWT = 'OL3D-EQP-SWT-0001';
const RES = 'OL3D-EQP-RES-0001';
const RHE = 'OL3D-EQP-RHE-0001';
const STW = 'OL3D-EQP-STW-0001';
const SPH = 'OL3D-EQP-SPH-0001';
const TRK = 'OL3D-EQP-TRK-0001';
const SLB = 'OL3D-EQP-SLB-0001';
const LSR = 'OL3D-EQP-LSR-0001';
const LEV = 'OL3D-EQP-LEV-0001';
const OVF = 'OL3D-EQP-OVF-0001';
const SLD = 'OL3D-EQP-SLD-0001';
const NAC = 'OL3D-EQP-NAC-0001';
const STR = 'OL3D-EQP-STR-0001';
const ALC = 'OL3D-EQP-ALC-0001';
const GRD = 'OL3D-EQP-GRD-0001';
const THM = 'OL3D-EQP-THM-0001';
const FLK = 'OL3D-EQP-FLK-0001';
const TWG1 = 'OL3D-EQP-TWG-0001';
const TWG2 = 'OL3D-EQP-TWG-0002';

/** Cặp cân + cốc dock đúng đĩa (fixture nền WF-01). */
function dockedPair(balState: Record<string, unknown> = {}, bkrState: Record<string, unknown> = {}) {
  const bal = mkInst(BAL, { isPoweredOn: true, ...balState }, [0, 0, 0]);
  const bkr = mkInst(BKR, {
    attachmentSlot: 'balance-pan',
    attachedToInstanceId: bal.instanceId,
    ...bkrState,
  }, [0, 0, -0.02]);
  return { bal, bkr };
}
/** Stack đun WF-11 đúng (kiềng + lưới, cốc trên lưới y=0,093, đèn dưới vòng). */
function heatingStack(bkrState: Record<string, unknown> = {}, alcState: Record<string, unknown> = {}) {
  const grd = mkInst(GRD, {}, [0.3, 0, 0.1]);
  const bkr = mkInst(BKR, { ...bkrState }, [0.3, 0.093, 0.1]);
  const alc = mkInst(ALC, { ...alcState }, [0.3, 0, 0.1]);
  const thm = mkInst(THM, {
    attachmentSlot: 'inside-vessel',
    attachedToInstanceId: bkr.instanceId,
  }, [0.3, 0.1, 0.1]);
  return { grd, bkr, alc, thm };
}
const phTubes = () => [
  mkInst(TUB, { samplePh: 2.9 }),
  mkInst(TUB, { samplePh: 7.0 }),
  mkInst(TUB, { samplePh: 11.5 }),
];

// ------------------------------------------------------- §1: helper + WF-01
console.log('--- §1: Helper dùng chung + WF-01 s4/s3 (TARE stamp, dock, 2 delta) ---');
{
  const { bal, bkr } = dockedPair({ measuredMassG: 136, tareOffsetG: 96 });
  const dock = findBeakerDockedOnPan([bal, bkr]);
  check(dock?.balance.instanceId === bal.instanceId && dock?.beaker.instanceId === bkr.instanceId,
    'Helper: cốc dock đúng đĩa → trả cặp {balance, beaker}');
  const bkrBench = mkInst(BKR, {}, [0.3, 0, 0]);
  check(findBeakerDockedOnPan([bal, bkrBench]) === null,
    'Helper: cốc trên bàn (không dock) → null');
  const balB = mkInst(BAL, {}, [0.5, 0, 0]);
  const bkrOnB = mkInst(BKR, { attachmentSlot: 'balance-pan', attachedToInstanceId: balB.instanceId }, [0.5, 0, -0.02]);
  const dockB = findBeakerDockedOnPan([bal, balB, bkrOnB]);
  check(dockB?.balance.instanceId === balB.instanceId,
    'Helper: 2 BAL → cặp theo đúng instance cốc dock (không lấy cân đầu tiên)');
  check(netPanMassG(bal) === 40, 'netPanMassG: 136 − 96 = 40 g');
  check(Number.isNaN(netPanMassG(mkInst(BAL, { measuredMassG: 96 }))),
    'netPanMassG: thiếu tareOffsetG → NaN (C-09, cấm ?? 0)');
  check(Number.isNaN(netPanMassG(mkInst(BAL, { tareOffsetG: 96 }))),
    'netPanMassG: thiếu measuredMassG → NaN');
  const psuShelf = mkInst(PSU, { attachmentSlot: 'shelf' });
  const psuBench = mkInst(PSU, {});
  const psuHidden = mkInst(PSU, {}, [0, 0, 0], { visible: false });
  check(findOnBench([psuShelf], PSU) === undefined, 'findOnBench: PSU trên kệ → không tính trên bàn');
  check(findOnBench([psuBench], PSU)?.instanceId === psuBench.instanceId, 'findOnBench: PSU trên bàn → thấy');
  check(findOnBench([psuHidden], PSU) === undefined, 'findOnBench: PSU ẩn → không tính trên bàn');
  check(findOnBench([psuBench], 'OL3D-EQP-PSU-9999') === undefined, 'findOnBench: assetId === chính xác (không includes)');

  const g4 = guardOf('WF-01', 'WF01-STEP-04');
  // Fake-pass cũ: cốc dock + 40 ml khởi đầu, chưa TARE stamp → s4e.
  {
    const p = dockedPair({ measuredMassG: 136, tareOffsetG: 96 }, { baseLiquidLevelMl: 40 });
    const r = g4([p.bal, p.bkr]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s4e',
      's4: cốc dock 40 ml khởi đầu, chưa stamp TARE → FAIL s4e (không pass giả)', JSON.stringify(r));
  }
  // TARE sai vật: stamp null (trừ bì quả cân) rồi đặt cốc + rót → s4e.
  {
    const p = dockedPair(
      { measuredMassG: 156, tareOffsetG: 50, tareLiquidLevelMl: null },
      { baseLiquidLevelMl: 60 },
    );
    const r = g4([p.bal, p.bkr]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s4e',
      's4: TARE quả cân 50 g (stamp null) rồi đặt cốc + rót → FAIL s4e', JSON.stringify(r));
  }
  // Đã TARE cốc trên đĩa, chưa rót → s4b delta 0.
  {
    const p = dockedPair(
      { measuredMassG: 136, tareOffsetG: 136, tareLiquidLevelMl: 40 },
      { baseLiquidLevelMl: 40 },
    );
    const r = g4([p.bal, p.bkr]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s4b' && r.reasonParams?.p0 === 0,
      's4: TARE cốc trên đĩa, chưa rót (delta 0 ml) → FAIL s4b p0=0', JSON.stringify(r));
  }
  // Quả cân lên đĩa sau TARE, không rót: tịnh tăng nhưng delta ml = 0 → s4b.
  {
    const p = dockedPair(
      { measuredMassG: 186, tareOffsetG: 136, tareLiquidLevelMl: 40 },
      { baseLiquidLevelMl: 40 },
    );
    const r = g4([p.bal, p.bkr]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s4b',
      's4: quả cân 50 g lên đĩa sau TARE, không rót → FAIL s4b (delta ml chặn, tịnh tăng không qua được)', JSON.stringify(r));
  }
  // Rót vào cốc trên bàn (không dock) → s4d.
  {
    const bal2 = mkInst(BAL, { measuredMassG: 96, tareOffsetG: 96, tareLiquidLevelMl: 40 });
    const bkr2 = mkInst(BKR, { baseLiquidLevelMl: 60 }, [0.3, 0, 0]);
    const r = g4([bal2, bkr2]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s4d',
      's4: rót vào cốc trên bàn không dock → FAIL s4d', JSON.stringify(r));
  }
  // Thiếu cân/cốc → s4a.
  check(g4([]).reasonKey === 'guard.wf01.s4a', 's4: thiếu cân/cốc → s4a');
  // Rót đủ ml nhưng tịnh chưa đủ (delta 20 ml, tịnh 10 g) → s4f.
  {
    const p = dockedPair(
      { measuredMassG: 146, tareOffsetG: 136, tareLiquidLevelMl: 40 },
      { baseLiquidLevelMl: 60 },
    );
    const r = g4([p.bal, p.bkr]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s4f' && r.reasonParams?.p0 === 10,
      's4: delta 20 ml nhưng tịnh 10 g < 15 g → FAIL s4f p0=10', JSON.stringify(r));
  }
  // Đúng: TARE (stamp 40) rồi rót 1 lần +20 ml → pass s4c (delta 20, tịnh 20).
  {
    const p = dockedPair(
      { measuredMassG: 156, tareOffsetG: 136, tareLiquidLevelMl: 40 },
      { baseLiquidLevelMl: 60 },
    );
    const r = g4([p.bal, p.bkr]);
    check(r.isPassed && r.reasonKey === 'guard.wf01.s4c' && r.reasonParams?.p0 === 20 && r.reasonParams?.p1 === 20,
      's4: TARE rồi rót +20 ml (1 lần pour-to-beaker) → PASS s4c (p0 tịnh 20 g, p1 delta 20 ml)', JSON.stringify(r));
    check(translate('vi', 'guard.wf01.s4c', r.reasonParams) === r.reasonVi,
      's4c: reasonVi khớp khung dịch vi (parity)', `${translate('vi', 'guard.wf01.s4c', r.reasonParams)} <> ${r.reasonVi}`);
  }
  // Biên delta đúng 15,0 ml + tịnh 15,0 g → pass.
  {
    const p = dockedPair(
      { measuredMassG: 151, tareOffsetG: 136, tareLiquidLevelMl: 40 },
      { baseLiquidLevelMl: 55 },
    );
    check(g4([p.bal, p.bkr]).isPassed, 's4: biên delta 15,0 ml + tịnh 15,0 g → PASS');
  }
  // Guard đọc baseLiquidLevelMl, không đọc liquidLevelMl (vật chìm cộng vào liquid).
  {
    const p = dockedPair(
      { measuredMassG: 156, tareOffsetG: 136, tareLiquidLevelMl: 40 },
      { baseLiquidLevelMl: 40, liquidLevelMl: 90 },
    );
    const r = g4([p.bal, p.bkr]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s4b',
      's4: liquidLevelMl 90 (vật chìm) nhưng base 40 → FAIL s4b (đọc mực thật)', JSON.stringify(r));
  }

  // H1 — WF-01 s3 kiểm lại dock.
  const g3 = guardOf('WF-01', 'WF01-STEP-03');
  {
    const bal3 = mkInst(BAL, { tareOffsetG: 50 });
    const r = g3([bal3]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s3d',
      'H1 s3: trừ bì quả cân, cốc chưa lên đĩa → FAIL s3d', JSON.stringify(r));
  }
  {
    const p = dockedPair({ tareOffsetG: 136 }, { baseLiquidLevelMl: 40 });
    const r = g3([p.bal, p.bkr]);
    check(r.isPassed && r.reasonKey === 'guard.wf01.s3c',
      'H1 s3: cốc dock + TARE → PASS s3c', JSON.stringify(r));
  }
  {
    const p = dockedPair({ tareOffsetG: 0 }, { baseLiquidLevelMl: 40 });
    const r = g3([p.bal, p.bkr]);
    check(!r.isPassed && r.reasonKey === 'guard.wf01.s3b',
      'H1 s3: cốc dock nhưng chưa TARE → FAIL s3b', JSON.stringify(r));
  }
  check(g3([]).reasonKey === 'guard.wf01.s3a', 'H1 s3: thiếu cân → s3a (trước nhánh dock)');
}

// ------------------------------------------------------------- §1: WF-02/03
console.log('--- §1: WF-02 đích ~70 ml [65, 80] + WF-03 s2 không tải ---');
{
  const g2 = guardOf('WF-02', 'WF02-STEP-02');
  const g3 = guardOf('WF-02', 'WF02-STEP-03');
  const cylAt = (ml?: number) => mkInst(CYL, ml === undefined ? {} : { baseLiquidLevelMl: ml });
  {
    const r = g2([cylAt(50)]);
    check(!r.isPassed && r.reasonKey === 'guard.wf02.s2b' && r.reasonParams?.p0 === 50,
      'WF02 s2: ống mới đặt (50 ml khởi đầu, chưa rót) → FAIL s2b', JSON.stringify(r));
  }
  {
    const r = g2([cylAt(90)]);
    check(!r.isPassed && r.reasonKey === 'guard.wf02.s2c',
      'WF02 s2: rót 2 lần từ cốc (90 ml) → FAIL s2c "thừa" (key đổi nghĩa)', JSON.stringify(r));
  }
  check(g2([cylAt(64.9)]).reasonKey === 'guard.wf02.s2b', 'WF02 s2: 64,9 ml → s2b (dưới băng)');
  check(g2([cylAt(80.1)]).reasonKey === 'guard.wf02.s2c', 'WF02 s2: 80,1 ml → s2c (trên băng)');
  check(g2([cylAt(65)]).reasonKey === 'guard.wf02.s2d', 'WF02 s2: biên 65,0 ml → PASS s2d');
  check(g2([cylAt(80)]).reasonKey === 'guard.wf02.s2d', 'WF02 s2: biên 80,0 ml → PASS s2d');
  {
    const r = g2([cylAt(70)]);
    check(r.isPassed && r.reasonKey === 'guard.wf02.s2d' && r.reasonParams?.p0 === 70,
      'WF02 s2: rót 1 lần từ cốc (70 ml) → PASS s2d', JSON.stringify(r));
    check(translate('vi', 'guard.wf02.s2d', r.reasonParams) === r.reasonVi, 'WF02 s2d: parity khung vi');
  }
  check(g2([cylAt(75)]).isPassed, 'WF02 s2: 1 lần vòi bình cấp (75 ml) → PASS (băng bao 2 nguồn)');
  check(g2([]).reasonKey === 'guard.wf02.s2a', 'WF02 s2: thiếu ống → s2a');
  {
    const r = g2([cylAt(undefined)]);
    check(!r.isPassed && r.reasonKey === 'guard.wf02.s2b' && r.reasonParams?.p0 === 0,
      'WF02 s2: thiếu baseLiquidLevelMl → FAIL s2b p0=0 (C-09)', JSON.stringify(r));
  }
  {
    const r = g3([cylAt(50)]);
    check(!r.isPassed && r.reasonKey === 'guard.wf02.s3b',
      'WF02 s3: ống 50 ml → FAIL s3b (kiểm tra lại băng ở bước đọc)', JSON.stringify(r));
  }
  check(g3([]).reasonKey === 'guard.wf02.s3a', 'WF02 s3: thiếu ống → s3a (key riêng, không còn dùng lại s2a)');
  check(g3([cylAt(90)]).reasonKey === 'guard.wf02.s3b', 'WF02 s3: ống 90 ml → s3b');
  {
    const r = g3([cylAt(70)]);
    check(r.isPassed && r.reasonKey === 'guard.wf02.s3c',
      'WF02 s3: ống 70 ml → PASS s3c', JSON.stringify(r));
    check(translate('vi', 'guard.wf02.s3c', r.reasonParams) === r.reasonVi, 'WF02 s3c: parity khung vi');
  }
  const wf02s2 = EXPERIMENT_WORKFLOWS['WF-02'].steps.find((s) => s.stepId === 'WF02-STEP-02')!;
  check(wf02s2.instructionVi.includes('70 ml') && wf02s2.mathFormulaLatex.includes('70'),
    'WF02 s2: instruction + công thức đổi cùng guard sang ~70 ml (Q1 (A))');

  const gd = guardOf('WF-03', 'WF03-STEP-02');
  {
    const dyna = mkInst(DYN, { springExtensionN: 0.49 });
    const w = mkInst(WGT, { attachmentSlot: 'dynamometer-hook', attachedToInstanceId: dyna.instanceId });
    const r = gd([dyna, w]);
    check(!r.isPassed && r.reasonKey === 'guard.wf03.s2c',
      'WF03 s2: quả 50 g đang móc → FAIL s2c', JSON.stringify(r));
  }
  {
    const r = gd([mkInst(DYN, { springExtensionN: 0.49 })]);
    check(!r.isPassed && r.reasonKey === 'guard.wf03.s2e' && r.reasonParams?.p0 === 0.49,
      'WF03 s2: không móc nhưng F = 0,49 N → FAIL s2e', JSON.stringify(r));
    check(translate('vi', 'guard.wf03.s2e', r.reasonParams) === r.reasonVi, 'WF03 s2e: parity khung vi');
  }
  check(gd([mkInst(DYN, {})]).reasonKey === 'guard.wf03.s2d',
    'WF03 s2: thiếu springExtensionN → s2d (C-09)');
  check(gd([]).reasonKey === 'guard.wf03.s2a', 'WF03 s2: thiếu lực kế → s2a');
  {
    const r = gd([mkInst(DYN, { springExtensionN: 0 })]);
    check(r.isPassed && r.reasonKey === 'guard.wf03.s2b',
      'WF03 s2: không tải, F = 0 → PASS s2b (lời có số đo)', JSON.stringify(r));
  }
  check(gd([mkInst(DYN, { springExtensionN: 0.02 })]).isPassed,
    'WF03 s2: biên |F| = 0,02 N → PASS (dung sai khớp s3)');
  check(!gd([mkInst(DYN, { springExtensionN: -0.03 })]).isPassed,
    'WF03 s2: F = −0,03 N → FAIL (ngoài dung sai)');
}

// ------------------------------------------------------------- §1: WF-06/15
console.log('--- §1: WF-06 s2 đòi PSU trên bàn + H2 d ≤ f + WF-15 s3 kiểm lại bước 1 ---');
{
  const g2 = guardOf('WF-06', 'WF06-STEP-02');
  {
    const r = g2([mkInst(OLP, { isLampLit: true })]);
    check(!r.isPassed && r.reasonKey === 'guard.wf06.s2d',
      'WF06 s2: đèn sáng, không PSU trên bàn (fallback công tắc riêng) → FAIL s2d', JSON.stringify(r));
  }
  {
    const r = g2([mkInst(OLP, { isLampLit: true }), mkInst(PSU, { attachmentSlot: 'shelf' })]);
    check(!r.isPassed && r.reasonKey === 'guard.wf06.s2d',
      'WF06 s2: PSU trên kệ + đèn sáng → FAIL s2d (M0-4)', JSON.stringify(r));
  }
  {
    const r = g2([mkInst(OLP, { isLampLit: false }), mkInst(PSU, {})]);
    check(!r.isPassed && r.reasonKey === 'guard.wf06.s2b',
      'WF06 s2: PSU trên bàn, đèn chưa sáng → s2b (nhánh cũ giữ nguyên)', JSON.stringify(r));
  }
  {
    const r = g2([mkInst(OLP, { isLampLit: true }), mkInst(PSU, {})]);
    check(r.isPassed && r.reasonKey === 'guard.wf06.s2c',
      'WF06 s2: PSU trên bàn + đèn sáng qua dây → PASS s2c', JSON.stringify(r));
  }
  check(g2([mkInst(PSU, {})]).reasonKey === 'guard.wf06.s2a', 'WF06 s2: thiếu đèn → s2a (trước nhánh PSU)');

  const g3 = guardOf('WF-06', 'WF06-STEP-03');
  const lensAt = (d: unknown, f: unknown) => mkInst(OPT, { objectDistanceDCm: d, focalLengthCm: f });
  const scrAt = (v: unknown) => mkInst(SCR, { screenDistanceCm: v });
  {
    const r = g3([lensAt(10, 10), scrAt(20)]);
    check(!r.isPassed && r.reasonKey === 'guard.wf06.s3e' && !r.reasonVi.includes('∞'),
      'H2 s3: d = f → FAIL s3e, lý do không chứa "∞"', JSON.stringify(r));
    check(translate('vi', 'guard.wf06.s3e', r.reasonParams) === r.reasonVi, 'H2 s3e: parity khung vi');
  }
  check(g3([lensAt(8, 10), scrAt(20)]).reasonKey === 'guard.wf06.s3e', 'H2 s3: d < f → s3e');
  check(g3([lensAt(undefined, 10), scrAt(20)]).reasonKey === 'guard.wf06.s3b', 'H2 s3: thiếu số đo d → s3b');
  check(g3([lensAt('abc', 10), scrAt(20)]).reasonKey === 'guard.wf06.s3b',
    'H2 s3: d không hữu hạn (NaN) → s3b (không tính d′)');
  {
    const r = g3([lensAt(20, 10), scrAt(20)]);
    check(r.isPassed && r.reasonKey === 'guard.wf06.s3d',
      'H2 s3: d > f + màn đúng nét (d′ = 20 cm) → PASS s3d (hồi quy)', JSON.stringify(r));
  }

  const gp = guardOf('WF-15', 'WF15-STEP-03');
  const phmOk = () => mkInst(PHM, { multimeterMode: 'pH', multimeterValue: 2.9 });
  {
    const r = gp([phmOk()]);
    check(!r.isPassed && r.reasonKey === 'guard.wf15.s3g',
      'WF15 s3: máy đo + preset pH, không ống mẫu → FAIL s3g', JSON.stringify(r));
  }
  {
    const tubes = [mkInst(TUB, { samplePh: 2.9 }), mkInst(TUB, { samplePh: 2.9 }), mkInst(TUB, { samplePh: 11.5 })];
    const r = gp([phmOk(), ...tubes]);
    check(!r.isPassed && r.reasonKey === 'guard.wf15.s3g',
      'WF15 s3: 3 ống thiếu 1 mẫu (2 axit + 1 kiềm) → FAIL s3g', JSON.stringify(r));
  }
  check(gp(phTubes()).reasonKey === 'guard.wf15.s3a', 'WF15 s3: thiếu máy → s3a (trước nhánh ống mẫu)');
  {
    const r = gp([phmOk(), ...phTubes()]);
    check(r.isPassed && r.reasonKey === 'guard.wf15.s3e' && r.reasonVi.includes('PRESET'),
      'WF15 s3: 3 ống đủ 3 mẫu + preset khớp → PASS s3e (lời preset trung thực giữ nguyên)', JSON.stringify(r));
  }
  const wf15s3 = EXPERIMENT_WORKFLOWS['WF-15'].steps.find((s) => s.stepId === 'WF15-STEP-03')!;
  check(wf15s3.instructionVi.includes('nút preset'),
    'WF15 s3: instruction bổ sung 1 câu preset (Q2 điều kiện (1))');
}

// ------------------------------------------------------------------ §1: H3
console.log('--- §1: H3 — WF-13 s2 key riêng s2e/s2f ---');
{
  const g = guardOf('WF-13', 'WF13-STEP-02');
  const mkWired = () => ({
    wiredTopology: 'series', isClosed: true, supplyVoltageV: 6,
    reasonVi: '', reasonKey: 'solver.wiring.ok', reasonParams: {},
  });
  const base = () => {
    const psu = mkInst(PSU, { isPoweredOn: true, wiredCircuit: mkWired() });
    const soc1 = mkInst(SOC, { branchVoltageV: 3.0, branchCurrentA: 0.25, isLampLit: true });
    const soc2 = mkInst(SOC, { branchVoltageV: 3.0, branchCurrentA: 0.25, isLampLit: true });
    return { psu, soc1, soc2 };
  };
  {
    const { psu, soc1, soc2 } = base();
    const vol = mkInst(VOL, { multimeterMode: 'A' });
    const r = g([psu, soc1, soc2, vol]);
    check(!r.isPassed && r.reasonKey === 'guard.wf13.s2e',
      'H3: WF-13 s2 mode sai → key guard.wf13.s2e (không mượn wf12)', JSON.stringify(r));
  }
  {
    const { psu, soc1, soc2 } = base();
    const vol = mkInst(VOL, {
      multimeterMode: 'V',
      meterWiring: { topology: 'parallel', parallelAcrossInstanceId: soc1.instanceId },
    });
    const r = g([psu, soc1, soc2, vol]);
    check(!r.isPassed && r.reasonKey === 'guard.wf13.s2f',
      'H3: WF-13 s2 chưa có số đọc → key guard.wf13.s2f', JSON.stringify(r));
  }
  {
    const { psu, soc1, soc2 } = base();
    const vol = mkInst(VOL, {
      multimeterMode: 'V', multimeterValue: 3.0,
      meterWiring: { topology: 'parallel', parallelAcrossInstanceId: soc1.instanceId },
    });
    const r = g([psu, soc1, soc2, vol]);
    check(r.isPassed && r.reasonKey === 'guard.wf13.s2d',
      'H3: WF-13 s2 đúng → PASS s2d (nghĩa PASS cũ giữ nguyên)', JSON.stringify(r));
  }
  const g12 = guardOf('WF-12', 'WF12-STEP-02');
  {
    const psu = mkInst(PSU, { wiredCircuit: { isClosed: true, voltageAtResistorV: 5 } });
    const res = mkInst(RES, {}); const rhe = mkInst(RHE, {});
    const vol = mkInst(VOL, { multimeterMode: 'A' });
    const r = g12([psu, res, rhe, vol]);
    check(r.reasonKey === 'guard.wf12.s2b',
      'H3: WF-12 giữ nguyên key của nó (wf12.s2b vẫn của WF-12)', JSON.stringify(r));
  }
}

// ------------------------------------------------------------------ §2: N-2
console.log('--- §2: Đếm N-2 bằng fixture (bảng thiết kế §1.1 là nguồn thật) ---');
{
  const allSteps: { wf: string; stepId: string; guard: Guard }[] = [];
  for (const [wf, def] of Object.entries(EXPERIMENT_WORKFLOWS)) {
    for (const st of def.steps) allSteps.push({ wf, stepId: st.stepId, guard: st.validationGuard as Guard });
  }
  check(allSteps.length === 47, 'Đếm guard = 47 bước có guard (dòng kiểu stepId: string là dương tính giả của số 48 — Đ-1)', `${allSteps.length}`);

  const wiredSeries = { wiredTopology: 'series', isClosed: true, supplyVoltageV: 6, reasonVi: '', reasonKey: 'solver.wiring.ok', reasonParams: {} };
  const wf13Base = () => {
    const psu = mkInst(PSU, { isPoweredOn: true, wiredCircuit: { ...wiredSeries } });
    const soc1 = mkInst(SOC, { branchVoltageV: 3.0, branchCurrentA: 0.25, isLampLit: true });
    const soc2 = mkInst(SOC, { branchVoltageV: 3.0, branchCurrentA: 0.25, isLampLit: true });
    return { psu, soc1, soc2 };
  };
  const wf05s4 = () => {
    const lamp = mkInst(SOC, { branchVoltageV: 6.0, branchCurrentA: 0.5, isLampLit: true, bulbResistanceOhms: 12 });
    const psu = mkInst(PSU, { isPoweredOn: true, wiredCircuit: { lampLoopClosed: true, supplyVoltageV: 6 } });
    const sw = mkInst(SWT, { isClosed: true });
    const amp = mkInst(AMP, { multimeterMode: 'A', multimeterValue: 0.5, meterWiring: { topology: 'series' } });
    const vol = mkInst(VOL, {
      multimeterMode: 'V', multimeterValue: 6.0,
      meterWiring: { topology: 'parallel', parallelAcrossInstanceId: lamp.instanceId },
    });
    return [psu, sw, amp, vol, lamp];
  };
  const wf11s3 = (t: number, temp: number) => {
    const st = heatingStack({}, { isFlameLit: true });
    const thm = mkInst(THM, {
      attachmentSlot: 'inside-vessel', attachedToInstanceId: st.bkr.instanceId, temperatureC: temp,
    }, [0.3, 0.1, 0.1]);
    const stw = mkInst(STW, { recordedTimeS: t });
    return [st.grd, st.bkr, st.alc, thm, stw];
  };

  // Case đúng cho từng guard (47). WF04-STEP-01: case đúng = fail trung
  // thực p1a (máng/cổng quang chưa có — ngoài mẫu số S-17).
  // WF04-STEP-02/03 (V75–V77): case đúng mang số đo cổng quang trên máng
  // (hợp đồng I-2, THIET_KE_V76_PHOTOGATE_2.md §2.2/§3 — số mẫu Δt = 0,842 s:
  // t_A = 0,716, t_B = 1,558 → b.2 pass p2d, b.3 pass p3c v = 0,594 ± 0,001 m/s).
  // Đồng hồ bấm giây KHÔNG còn là đường đo của WF-04 (V76 B3/B4).
  const correct: Record<string, () => SceneInstance[]> = {
    'WF01-STEP-01': () => [mkInst(BAL, { isPoweredOn: true })],
    'WF01-STEP-02': () => { const p = dockedPair({ measuredMassG: 136 }); return [p.bal, p.bkr]; },
    'WF01-STEP-03': () => { const p = dockedPair({ tareOffsetG: 136 }); return [p.bal, p.bkr]; },
    'WF01-STEP-04': () => { const p = dockedPair({ measuredMassG: 156, tareOffsetG: 136, tareLiquidLevelMl: 40 }, { baseLiquidLevelMl: 60 }); return [p.bal, p.bkr]; },
    'WF02-STEP-01': () => [mkInst(CYL, { baseLiquidLevelMl: 50 })],
    'WF02-STEP-02': () => [mkInst(CYL, { baseLiquidLevelMl: 70 })],
    'WF02-STEP-03': () => [mkInst(CYL, { baseLiquidLevelMl: 70 })],
    'WF03-STEP-01': () => [mkInst(DYN, {})],
    'WF03-STEP-02': () => [mkInst(DYN, { springExtensionN: 0 })],
    'WF03-STEP-03': () => {
      const d = mkInst(DYN, { springExtensionN: 0.49 });
      const w = mkInst(WGT, { attachmentSlot: 'dynamometer-hook', attachedToInstanceId: d.instanceId });
      return [d, w];
    },
    'WF04-STEP-01': () => [],
    'WF04-STEP-02': () => [mkInst(TRK, { photogateBreakTimeS: { A: 0.716, B: 1.558 } })],
    'WF04-STEP-03': () => [mkInst(TRK, { photogateBreakTimeS: { A: 0.716, B: 1.558 } })],
    'WF05-STEP-01': () => [mkInst(PSU, {}), mkInst(SWT, { isClosed: false })],
    'WF05-STEP-02': () => [mkInst(AMP, { multimeterMode: 'A', meterWiring: { topology: 'series' } }), mkInst(SOC, {})],
    'WF05-STEP-03': () => {
      const lamp = mkInst(SOC, {});
      const vol = mkInst(VOL, { multimeterMode: 'V', meterWiring: { topology: 'parallel', parallelAcrossInstanceId: lamp.instanceId } });
      return [vol, lamp, mkInst(PSU, {})];
    },
    'WF05-STEP-04': wf05s4,
    'WF06-STEP-01': () => [mkInst(OBN, {}), mkInst(PSU, {})],
    'WF06-STEP-02': () => [mkInst(OLP, { isLampLit: true }), mkInst(PSU, {})],
    'WF06-STEP-03': () => [mkInst(OPT, { objectDistanceDCm: 20, focalLengthCm: 10 }), mkInst(SCR, { screenDistanceCm: 20 })],
    'WF07-STEP-01': () => [mkInst(SLB, {})],
    'WF07-STEP-02': () => [mkInst(LSR, { isPoweredOn: true }), mkInst(SLB, { incidentAngleDeg: 45 })],
    'WF07-STEP-03': () => [mkInst(LSR, { isPoweredOn: true }), mkInst(SLB, { incidentAngleDeg: 45, readRefractedAngleDeg: 28.1 })],
    'WF08-STEP-01': () => [mkInst(LEV, {})],
    'WF08-STEP-02': () => [mkInst(LEV, { leftMassG: 0, rightMassG: 0, incidentAngleDeg: 0 })],
    'WF08-STEP-03': () => [mkInst(LEV, { leftMassG: 50, leftHoleIndex: 4, rightMassG: 100, rightHoleIndex: 2, incidentAngleDeg: 0 })],
    'WF09-STEP-01': () => [mkInst(OVF, { baseLiquidLevelMl: 210 })],
    'WF09-STEP-02': () => {
      const d = mkInst(DYN, { springExtensionN: 0.65 });
      const c = mkInst(SLD, { attachmentSlot: 'dynamometer-hook', attachedToInstanceId: d.instanceId });
      return [d, c];
    },
    'WF09-STEP-03': () => {
      const can = mkInst(OVF, { baseLiquidLevelMl: 210, overflowingVolumeMl: 24.5 });
      const c = mkInst(SLD, { attachmentSlot: 'inside-vessel', attachedToInstanceId: can.instanceId });
      return [can, c];
    },
    'WF10-STEP-01': () => [mkInst(BAL, { tareOffsetG: 50, measuredMassG: 60 }), mkInst(NAC, {})],
    'WF10-STEP-02': () => [mkInst(CYL, { baseLiquidLevelMl: 90 })],
    'WF10-STEP-03': () => [mkInst(BAL, { tareOffsetG: 50, measuredMassG: 60 }), mkInst(CYL, { baseLiquidLevelMl: 90 }), mkInst(STR, { stirTimeS: 12 })],
    'WF11-STEP-01': () => { const st = heatingStack(); return [st.grd, st.bkr, st.alc, st.thm]; },
    'WF11-STEP-02': () => { const st = heatingStack({}, { isFlameLit: true }); return [st.grd, st.bkr, st.alc, st.thm]; },
    'WF11-STEP-03': () => wf11s3(25, 100),
    'WF12-STEP-01': () => [
      mkInst(PSU, { wiredCircuit: { backboneClosed: true, isClosed: true, supplyVoltageV: 6, resistanceTotalOhms: 20, currentA: 0.3 } }),
      mkInst(RES, {}), mkInst(RHE, {}), mkInst(AMP, { meterWiring: { topology: 'series' } }),
    ],
    'WF12-STEP-02': () => {
      const res = mkInst(RES, {});
      const vol = mkInst(VOL, { multimeterMode: 'V', multimeterValue: 3.0, meterWiring: { topology: 'parallel', parallelAcrossInstanceId: res.instanceId } });
      return [mkInst(PSU, { wiredCircuit: { isClosed: true, voltageAtResistorV: 3 } }), res, mkInst(RHE, {}), vol];
    },
    'WF12-STEP-03': () => [
      mkInst(PSU, { wiredCircuit: { isClosed: true, currentA: 0.3 } }),
      mkInst(RES, {}), mkInst(RHE, { rheostatAdjusted: true }),
      mkInst(AMP, { multimeterMode: 'A', multimeterValue: 0.3, meterWiring: { topology: 'series' } }),
    ],
    'WF13-STEP-01': () => { const b = wf13Base(); return [b.psu, b.soc1, b.soc2]; },
    'WF13-STEP-02': () => {
      const b = wf13Base();
      const vol = mkInst(VOL, { multimeterMode: 'V', multimeterValue: 3.0, meterWiring: { topology: 'parallel', parallelAcrossInstanceId: b.soc1.instanceId } });
      return [b.psu, b.soc1, b.soc2, vol];
    },
    'WF13-STEP-03': () => {
      const psu = mkInst(PSU, { isPoweredOn: true, wiredCircuit: { wiredTopology: 'parallel', isClosed: true, supplyVoltageV: 6 } });
      const s1 = mkInst(SOC, { branchVoltageV: 6, branchCurrentA: 0.5, isLampLit: true });
      const s2 = mkInst(SOC, { branchVoltageV: 6, branchCurrentA: 0.5, isLampLit: true });
      return [psu, s1, s2];
    },
    'WF14-STEP-01': () => [mkInst(FLK, { baseLiquidLevelMl: 100 }), mkInst(FLK, { baseLiquidLevelMl: 100 })],
    'WF14-STEP-02': () => {
      const f1 = mkInst(FLK, { baseLiquidLevelMl: 100 }); const f2 = mkInst(FLK, { baseLiquidLevelMl: 100 });
      const t1 = mkInst(TWG1, { attachmentSlot: 'inside-vessel', attachedToInstanceId: f1.instanceId });
      const t2 = mkInst(TWG2, { attachmentSlot: 'inside-vessel', attachedToInstanceId: f2.instanceId });
      return [f1, f2, t1, t2];
    },
    'WF14-STEP-03': () => {
      const f1 = mkInst(FLK, { initialLiquidLevelMl: 100, baseLiquidLevelMl: 80 });
      const f2 = mkInst(FLK, { initialLiquidLevelMl: 100, baseLiquidLevelMl: 97 });
      const t1 = mkInst(TWG1, { attachmentSlot: 'inside-vessel', attachedToInstanceId: f1.instanceId });
      const t2 = mkInst(TWG2, { attachmentSlot: 'inside-vessel', attachedToInstanceId: f2.instanceId });
      return [f1, f2, t1, t2];
    },
    'WF15-STEP-01': () => phTubes(),
    'WF15-STEP-02': () => {
      const tube = mkInst(TUB, { samplePh: 2.9 });
      const lit = mkInst(LIT, { attachmentSlot: 'inside-vessel', attachedToInstanceId: tube.instanceId, indicatorColorHex: '#e33' });
      return [lit, tube];
    },
    'WF15-STEP-03': () => [mkInst(PHM, { multimeterMode: 'pH', multimeterValue: 2.9 }), ...phTubes()],
  };

  // Case sai cố ý cho 10 lỗi thiết kế §1.1 (fake-pass cũ phải FAIL).
  const fakePass: Record<string, { owner: string; run: () => { isPassed: boolean; reasonKey: string } }> = {
    'WF01-STEP-01': { owner: 'V68', run: () => guardOf('WF-01', 'WF01-STEP-01')([mkInst(PSU, { isPoweredOn: true })]) },
    'WF01-STEP-02': { owner: 'V60/V68', run: () => guardOf('WF-01', 'WF01-STEP-02')([mkInst(BAL, { measuredMassG: 50 }), mkInst(BKR, {}, [0.3, 0, 0])]) },
    'WF01-STEP-04': { owner: 'V71', run: () => { const p = dockedPair({ measuredMassG: 136, tareOffsetG: 96 }, { baseLiquidLevelMl: 40 }); return guardOf('WF-01', 'WF01-STEP-04')([p.bal, p.bkr]); } },
    'WF02-STEP-02': { owner: 'V71', run: () => guardOf('WF-02', 'WF02-STEP-02')([mkInst(CYL, { baseLiquidLevelMl: 50 })]) },
    'WF02-STEP-03': { owner: 'V71', run: () => guardOf('WF-02', 'WF02-STEP-03')([mkInst(CYL, { baseLiquidLevelMl: 50 })]) },
    'WF03-STEP-02': { owner: 'V71', run: () => guardOf('WF-03', 'WF03-STEP-02')([mkInst(DYN, { springExtensionN: 0.49 })]) },
    'WF06-STEP-02': { owner: 'V71', run: () => guardOf('WF-06', 'WF06-STEP-02')([mkInst(OLP, { isLampLit: true })]) },
    'WF11-STEP-02': { owner: 'V62', run: () => {
      const grd = mkInst(GRD, {}, [0.3, 0, 0.1]);
      const bkrOff = mkInst(BKR, {}, [0.3, 0, 0.1]); // cốc rời lưới (y = 0)
      const alc = mkInst(ALC, { isFlameLit: true }, [0.3, 0, 0.1]);
      return guardOf('WF-11', 'WF11-STEP-02')([grd, bkrOff, alc]);
    } },
    'WF11-STEP-03': { owner: 'V65', run: () => guardOf('WF-11', 'WF11-STEP-03')(wf11s3(25, 100)) },
    'WF15-STEP-03': { owner: 'V71', run: () => guardOf('WF-15', 'WF15-STEP-03')([mkInst(PHM, { multimeterMode: 'pH', multimeterValue: 2.9 })]) },
  };

  let green = 0;
  const reds: string[] = [];
  for (const { stepId, guard } of allSteps) {
    if (stepId === 'WF04-STEP-01') {
      const r = guard([]);
      check(!r.isPassed && r.reasonKey === 'guard.wf04.p1a',
        'N-2 ngoài mẫu số: WF04 s1 fail trung thực p1a (S-17, V76 viết lại b.1: p1a–p1g thay s1a)');
      continue;
    }
    const okCase = correct[stepId];
    check(typeof okCase === 'function', `N-2: có case đúng cho ${stepId}`);
    if (!okCase) { reds.push(`${stepId} (thiếu fixture)`); continue; }
    const okRes = guard(okCase());
    check(okRes.isPassed, `N-2 case đúng: ${stepId} PASS`, JSON.stringify(okRes));
    let isGreen = okRes.isPassed;
    const fake = fakePass[stepId];
    if (fake) {
      const fr = fake.run();
      if (stepId === 'WF11-STEP-03') {
        // Lỗi thiết kế: T preset set thẳng 100 °C. Fixture preset-fields
        // (T = 100 + t = 25 s) không phân biệt được với đun thật ở tầng
        // guard — guard PASS, nên s3 vẫn ĐỎ theo phân loại thiết kế tới
        // khi C1 (V65) land thermal tick. Cổng thời gian 22 s (TẠM
        // QĐ-48) vẫn chặn preset tức thời — đo riêng bên dưới.
        check(fr.isPassed,
          'N-2 WF11 s3: fixture T preset (100 °C + 25 s) vẫn PASS ở tầng guard — không phân biệt được, s3 giữ ĐỎ thuộc V65/C1 (không nâng láo)');
        const tGate = guard(wf11s3(5, 100));
        check(!tGate.isPassed && tGate.reasonKey === 'guard.wf11.s3d',
          'N-2 WF11 s3: T = 100 °C nhưng t = 5 s → FAIL s3d (cổng thời gian 22 s TẠM QĐ-48 đang chặn preset tức thời)');
        isGreen = false;
      } else {
        check(!fr.isPassed, `N-2 case sai cố ý: ${stepId} FAIL (fake-pass cũ đã đóng, vòng sở hữu ${fake.owner})`, JSON.stringify(fr));
        isGreen = isGreen && !fr.isPassed;
      }
    }
    if (isGreen) green++;
    else reds.push(`${stepId} (${fakePass[stepId]?.owner ?? 'case đúng fail'})`);
  }
  console.log(`  ℹ️ N-2 đo được: sống đúng ${green}/46; còn đỏ: ${reds.length ? reds.join(', ') : '(không)'}`);
  check(green >= 42, 'N-2: phần V71 đạt ≥ 42/46 (36 sống đúng sẵn + 6 V71 sửa, gói §4.2)', `${green}/46`);
  check(reds.every((r) => r.startsWith('WF11-STEP-03')),
    'N-2: guard còn đỏ chỉ thuộc vòng tiên quyết chưa xanh (WF11 s3 — V65/C1)', reds.join(', '));
  console.log('  ℹ️ Cổng 46/46 CHƯA đóng: cần V60 + V68 + V62 + V65 đều xanh. V68 đã land trong hàng đợi tuần tự (s1/s2 WF-01 xanh đo được; phần chính xác tâm đĩa của V60 còn chờ vòng V60); WF11 s2 xanh đo được nhờ predicate V62 + kiểm lại stack V63; C1/V65 chưa land nên WF11 s3 còn đỏ.');
}

// ---------------------------------------------------------------- §3: tĩnh
console.log('--- §3: Kiểm tra tĩnh mẫu guard (§2.8) + i18n + stamp ---');
{
  const ew = read('src/experiments/ExperimentWorkflows.ts');
  const app = read('src/App.tsx');
  const types = read('src/domain/types.ts');
  const helpers = read('src/experiments/guardHelpers.ts');
  const vi = STRINGS_VI as unknown as Record<string, Record<string, Record<string, string>>>;
  const en = STRINGS_EN as unknown as Record<string, Record<string, Record<string, string>>>;

  check(count(helpers, 'export function findBeakerDockedOnPan') === 1,
    'Tĩnh: findBeakerDockedOnPan định nghĩa đúng 1 nơi (guardHelpers.ts)');
  check(count(ew, 'export function findBeakerDockedOnPan') === 0 && count(app, 'function findBeakerDockedOnPan') === 0,
    'Tĩnh: không định nghĩa thứ hai của vị ngữ dock trong EW/App');
  const helperImports = helpers.split('\n').filter((l) => l.startsWith('import '));
  check(helperImports.length === 1 && helperImports[0].startsWith('import type'),
    'Tĩnh: guardHelpers chỉ import type (module thuần — App import không kéo dataset vào chính)', helperImports.join(' | '));
  check(app.includes("from './experiments/guardHelpers'"),
    'Tĩnh: App import trực tiếp guardHelpers (không qua barrel ./experiments)');
  check(types.includes('tareLiquidLevelMl?: number | null'),
    'Tĩnh: types.ts có field tareLiquidLevelMl?: number | null');
  const tareIdx = app.indexOf("action === 'tare-balance'");
  const tareBlock = app.slice(tareIdx, tareIdx + 2200);
  check(tareIdx > 0 && tareBlock.includes('tareLiquidLevelMl') && tareBlock.includes('findBeakerDockedOnPan(prev.instances)'),
    'Tĩnh: handler tare-balance stamp tareLiquidLevelMl cạnh tareOffsetG (choke point duy nhất)');
  check(tareBlock.includes('nextTare !== 0'),
    'Tĩnh: re-zero (nextTare === 0) → stamp null');

  // Thân guard V71 sửa: trích theo stepId rồi kiểm mẫu §2.8.
  function guardBody(stepId: string): string {
    const i = ew.indexOf(`stepId: '${stepId}'`);
    if (i < 0) return '';
    const j = ew.indexOf('validationGuard:', i);
    const k = ew.indexOf('\n        },', j);
    return ew.slice(j, k);
  }
  const touched = ['WF01-STEP-03', 'WF01-STEP-04', 'WF02-STEP-02', 'WF02-STEP-03',
    'WF03-STEP-02', 'WF06-STEP-02', 'WF06-STEP-03', 'WF13-STEP-02', 'WF15-STEP-03'];
  for (const sid of touched) {
    const body = guardBody(sid);
    check(body.length > 0, `Tĩnh: trích được thân guard ${sid}`);
    check(!/instanceState\.[A-Za-z]+ \?\?/.test(body),
      `Tĩnh §2.8(2): ${sid} không dùng ?? mặc định cho field số đo (C-09)`);
  }
  check(!guardBody('WF13-STEP-02').includes('guard.wf12'),
    'Tĩnh H3: guard WF-13 không còn key guard.wf12 nào (grep = 0)');
  check(guardBody('WF13-STEP-02').includes("reasonKey: 'guard.wf13.s2b'") &&
        guardBody('WF13-STEP-02').includes("reasonKey: 'guard.wf13.s2d'"),
    'Tĩnh H3: wf13.s2b (topology) + s2d (PASS) giữ nguyên nghĩa cũ (không ghi đè)');
  check(vi.guard.wf13.s2b.includes('{p0}') && vi.guard.wf13.s2d.includes('khớp điện áp'),
    'Tĩnh H3: i18n wf13 s2b/s2d giữ khung topology/PASS cũ');
  check(guardBody('WF01-STEP-04').includes('baseLiquidLevelMl') &&
        !guardBody('WF01-STEP-04').includes('instanceState.liquidLevelMl'),
    'Tĩnh: WF01 s4 đọc baseLiquidLevelMl, không đọc liquidLevelMl');
  check(guardBody('WF02-STEP-02').includes('baseLiquidLevelMl') &&
        guardBody('WF02-STEP-03').includes('baseLiquidLevelMl'),
    'Tĩnh: WF02 s2/s3 đọc baseLiquidLevelMl');
  check(guardBody('WF01-STEP-04').includes('15.0') && guardBody('WF03-STEP-02').includes('0.02') &&
        guardBody('WF02-STEP-02').includes('65') && guardBody('WF02-STEP-02').includes('80'),
    'Tĩnh: hằng ngưỡng 15,0 / 0,02 / 65 / 80 khớp gói (không nới ngưỡng)');
  check(ew.includes('function hasThreePhSamples') && count(ew, 'hasThreePhSamples(instances)') >= 2,
    'Tĩnh: hasThreePhSamples dùng chung cho WF15 s1 + s3');
  check(!guardBody('WF06-STEP-02').includes('isLampLit = hasPsuOnBench'),
    'Tĩnh: WF06 s2 không đụng reconcile fallback không-PSU (QĐ-29 giữ nguyên)');

  const newKeys: [string, string][] = [
    ['wf01', 's3d'], ['wf01', 's4d'], ['wf01', 's4e'], ['wf01', 's4f'],
    ['wf02', 's2d'], ['wf02', 's3b'], ['wf02', 's3c'],
    ['wf03', 's2c'], ['wf03', 's2d'], ['wf03', 's2e'],
    ['wf06', 's2d'], ['wf06', 's3e'],
    ['wf13', 's2e'], ['wf13', 's2f'],
    ['wf15', 's3g'],
  ];
  check(newKeys.length === 15, 'Tĩnh: danh sách 15 key mới của V71');
  for (const [wf, k] of newKeys) {
    check(!!vi.guard[wf][k] && !!en.guard[wf][k], `i18n: guard.${wf}.${k} đủ vi/en`);
  }
  check(vi.guard.wf02.s2c.includes('thừa') && en.guard.wf02.s2c.includes('more than'),
    'i18n Đ-5: wf02.s2c đã viết lại nghĩa fail "thừa" (không còn là pass)');
  check(vi.guard.wf02.s3a === 'Thiếu ống đong' && en.guard.wf02.s3a === 'Graduated cylinder missing',
    'i18n Đ-5: wf02.s3a đã viết lại nghĩa fail thiếu ống');
  check(vi.guard.wf01.s4b.includes('{p0}') && vi.guard.wf01.s4c.includes('{p1}') &&
        vi.guard.wf02.s2b.includes('{p0}') && vi.guard.wf03.s2e.includes('{p0}') &&
        vi.guard.wf06.s3e.includes('{p0}') && vi.guard.wf06.s3e.includes('{p1}'),
    'i18n: khung key có số đều chứa {p0}/{p1} khớp reasonParams');
  check(vi.guard.wf13.s2e === 'Vôn kế chưa ở thang đo điện áp (V)' && vi.guard.wf13.s2f === 'Vôn kế chưa có số đọc',
    'i18n H3: wf13.s2e/s2f cùng câu chữ hiện tại của nhánh cũ');
  check(vi.guard.wf03.s2b.includes('0,00 N') && vi.guard.wf01.s4b.includes('15 ml'),
    'i18n: lời pass/fail mới có số đo (mẫu §2.8(5) — chỉ nói cái đã đo)');
  // Parity reasonVi ↔ khung vi cho key không tham số.
  const parityNoParam: [string, string, () => { reasonVi: string; reasonKey: string }][] = [
    ['wf01', 's3d', () => guardOf('WF-01', 'WF01-STEP-03')([mkInst(BAL, { tareOffsetG: 50 })])],
    ['wf01', 's4e', () => { const p = dockedPair({ measuredMassG: 136, tareOffsetG: 96 }, { baseLiquidLevelMl: 40 }); return guardOf('WF-01', 'WF01-STEP-04')([p.bal, p.bkr]); }],
    ['wf06', 's2d', () => guardOf('WF-06', 'WF06-STEP-02')([mkInst(OLP, { isLampLit: true })])],
    ['wf15', 's3g', () => guardOf('WF-15', 'WF15-STEP-03')([mkInst(PHM, { multimeterMode: 'pH', multimeterValue: 2.9 })])],
  ];
  for (const [wf, k, run] of parityNoParam) {
    const r = run();
    check(r.reasonKey === `guard.${wf}.${k}` && translate('vi', r.reasonKey, {}) === r.reasonVi,
      `Parity: guard.${wf}.${k} reasonVi khớp khung vi`, `${r.reasonVi} <> ${translate('vi', r.reasonKey, {})}`);
  }
}

// ------------------------------------------------------------- §4: hồi quy
console.log('--- §4: Hồi quy 47 guard + WF-15 s1 + chunk ---');
{
  const allSteps: { stepId: string; guard: Guard }[] = [];
  for (const def of Object.values(EXPERIMENT_WORKFLOWS)) {
    for (const st of def.steps) allSteps.push({ stepId: st.stepId, guard: st.validationGuard as Guard });
  }
  let throwCount = 0;
  let emptyPass = 0;
  for (const { stepId, guard } of allSteps) {
    try {
      const r0 = guard([]);
      if (r0.isPassed) { emptyPass++; console.error(`    guard pass rỗng: ${stepId}`); }
      guard([mkInst('OL3D-EQP-BKR-0001', {})]);
    } catch (e) {
      throwCount++;
      console.error(`    guard throw: ${stepId} — ${String(e)}`);
    }
  }
  check(throwCount === 0, 'Hồi quy: 47 guard không throw với [] + instances tối thiểu', `${throwCount} throw`);
  check(emptyPass === 0, 'Hồi quy: không guard nào pass với instances = [] (không pass rỗng)', `${emptyPass}`);

  const g1 = guardOf('WF-15', 'WF15-STEP-01');
  check(g1([mkInst(TUB, { samplePh: 2.9 })]).reasonKey === 'guard.wf15.s1a',
    'Hồi quy WF15 s1: 1 ống → s1a (refactor hàm dùng chung giữ hành vi)');
  check(g1([mkInst(TUB, { samplePh: 2.9 }), mkInst(TUB, {}), mkInst(TUB, { samplePh: 11.5 })]).reasonKey === 'guard.wf15.s1b',
    'Hồi quy WF15 s1: ống chưa chọn mẫu → s1b');
  check(g1([mkInst(TUB, { samplePh: 2.9 }), mkInst(TUB, { samplePh: 2.9 }), mkInst(TUB, { samplePh: 11.5 })]).reasonKey === 'guard.wf15.s1c',
    'Hồi quy WF15 s1: thiếu mẫu trung tính → s1c');
  check(g1(phTubes()).reasonKey === 'guard.wf15.s1d',
    'Hồi quy WF15 s1: đủ 3 mẫu → s1d');

  const distAssets = path.join(process.cwd(), 'dist/assets');
  const files = fs.readdirSync(distAssets).filter((f) => f.endsWith('.js'));
  const main = files.find((f) => /^index-.*\.js$/.test(f));
  const mainSize = main ? fs.statSync(path.join(distAssets, main)).size : 0;
  const totalJs = files.reduce((sum, f) => sum + fs.statSync(path.join(distAssets, f)).size, 0);
  console.log(`  ℹ️ chunk chính ${main} = ${mainSize} B; tổng JS = ${totalJs} B (${files.length} file); dư trần cứng = ${1048576 - mainSize} B (delta tính từ nền đo được lúc chạy trên cây đích, không dùng số nền cứng)`);
  check(mainSize > 0 && mainSize < 1_048_576, 'Chunk chính < trần cứng 1.048.576 B (đo SIZE dist)', `${mainSize} B`);
  check(totalJs > mainSize, 'Tổng JS ghi cả 2 số (chính + tổng)', `tổng ${totalJs} B`);
}

// ---------------------------------------------------------------- §5: chuột
console.log('--- §5: Bộ đếm chuột V62 đọc được (phục vụ đo M8 sau QĐ-22) ---');
{
  startMouseInterventionSession('WF-01');
  check(getMouseInterventionCount() === 0, 'Bộ đếm chuột: startWorkflow reset phiên về 0');
  recordMouseIntervention('canvas-drag');
  check(getMouseInterventionCount() === 1, 'Bộ đếm chuột: canvas-drag tính 1 can thiệp (module đọc được cho buổi đo sau)');
}

console.log(`\nV71 verify: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
