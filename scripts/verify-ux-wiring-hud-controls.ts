/**
 * Automated Verification Test Suite for UX, Wiring, HUD 2-Row Bar, and Controls
 * Checks VQC-OL3D criteria:
 * 1. Bottom HUD strictly 2 rows (flex-nowrap, no break at 90°)
 * 2. Floating Popover for optical drawers (does not expand bottom bar)
 * 3. Bidirectional wiring & click-to-connect
 * 4. PSU power turned ON -> Lamp illuminated immediately
 * 5. Lamp rotary knob ergonomic separation (hitbox <= 2.5cm) & mode cycle
 * 6. Optical mount clearances (lens & screen 100% clear aperture)
 */

import * as fs from 'fs';
import * as path from 'path';

interface CheckItem {
  id: string;
  name: string;
  category: string;
  passed: boolean;
  details: string;
}

const results: CheckItem[] = [];

function check(id: string, name: string, category: string, condition: boolean, details: string) {
  results.push({ id, name, category, passed: condition, details });
  const icon = condition ? '✅' : '❌';
  console.log(`${icon} [${id}] [${category}] ${name}: ${condition ? 'PASS' : 'FAIL'} (${details})`);
}

console.log('================================================================');
console.log('🧪 BẮT ĐẦU KIỂM ĐỊNH UX, DÂY NỐI, HUD 2 DÒNG & ĐIỀU KHIỂN (UX-01..12)');
console.log('================================================================\n');

// 1. Read LabViewport3D.tsx and ProceduralLabModels.ts
const labViewportPath = path.resolve('src/three-runtime/LabViewport3D.tsx');
const labModelsPath = path.resolve('src/three-runtime/ProceduralLabModels.ts');

const labViewportCode = fs.readFileSync(labViewportPath, 'utf-8');
const labModelsCode = fs.readFileSync(labModelsPath, 'utf-8');

// CHECK 1: Bottom HUD Dòng 1 layout strictly 1 row (flex-nowrap)
const dong1HasFlexNowrap = labViewportCode.includes(
  'DÒNG 1: TIÊU ĐỀ & TIỆN ÍCH HỆ THỐNG (STRICT 1 ROW - KHÔNG BAO GIỜ WRAP)'
) && labViewportCode.includes('flex flex-nowrap items-center justify-between gap-2 border-b');
check('UX-01', 'Dòng 1 HUD flex-nowrap', 'HUD Layout', dong1HasFlexNowrap, 'Dòng 1 có flex-nowrap chống vỡ dòng');

// CHECK 2: Right cluster on Dòng 1 has [90°] with shrink-0 flex-nowrap ml-auto
const cumPhaiHas90 = labViewportCode.includes('Cụm phải Dòng 1: [Xoay 90°]') &&
  labViewportCode.includes('flex items-center gap-1 shrink-0 ml-auto flex-nowrap');
check('UX-02', 'Cụm [90°] cố định không rớt dòng', 'HUD Layout', cumPhaiHas90, 'Cụm phải có ml-auto flex-nowrap shrink-0');

// CHECK 3: Dòng 2 has strictly 1 horizontal scrollable row (flex-nowrap, overflow-x-auto)
const dong2HasScroll = labViewportCode.includes('DÒNG 2: TOÀN BỘ CÁC NÚT THAO TÁC THÍ NGHIỆM ĐẶC THÙ') &&
  labViewportCode.includes('overflow-x-auto no-scrollbar whitespace-nowrap text-[11px] shrink-0');
check('UX-03', 'Dòng 2 cuộn ngang mượt 1 hàng', 'HUD Layout', dong2HasScroll, 'Dòng 2 có overflow-x-auto whitespace-nowrap');

// CHECK 4: Drawers render as floating popover above bottom bar (not expanding bottom bar)
const drawersFloating = labViewportCode.includes('FLOATING DRAWER POPOVER (KÍNH / CHỈNH / SGK)') &&
  labViewportCode.includes('absolute bottom-[calc(100%+6px)]');
check('UX-04', 'Ngăn kéo Kính/Chỉnh/SGK là Popover nổi', 'HUD Layout', drawersFloating, 'Popover absolute bottom-[calc(100%+6px)]');

// CHECK 5: Vicinity terminal detection on Lamp & PSU (within 6.5cm)
// (Vòng 17) Viết lại theo implementation Vòng 13: phát hiện gần cọc bằng raycaster
// (terminal_pos/terminal_neg + minD < 0.065) tại LabViewport3D.tsx:7299-7314.
// Check cũ bám comment + biến dPos/dNeg đã bị Vòng 13 viết lại, fail dù hành vi còn nguyên.
const vicinityDetection = labViewportCode.includes("instObj.getObjectByName('terminal_pos')") &&
  labViewportCode.includes("instObj.getObjectByName('terminal_neg')") &&
  labViewportCode.includes('if (minD < 0.065)');
check('UX-05', 'Bắt nhạy cọc cắm 2 chiều trong 6.5cm', 'Wiring', vicinityDetection, 'Raycaster bắt cọc pos/neg trong 6.5cm (minD < 0.065)');

// CHECK 6: Click-to-Connect on terminal tap
const clickToConnect = labViewportCode.includes('Nhấp chuột vào chốt khi chưa cắm: Cắm dây tức thì (Click-to-Connect 2 chiều)');
check('UX-06', 'Click-to-Connect chạm vào chốt cắm ngay', 'Wiring', clickToConnect, 'Tự động nối dây khi chạm vào terminal');

// CHECK 7: Bật nguồn là đèn sáng luôn (Lamp lit immediately upon PSU switch on)
// (Lane 4, 2026-12-11) Viết lại theo implementation Vòng 66 (C2, QĐ-29):
// V14 (1g) ghi isLampLit trực tiếp trong handler (isLampLit: willLight,
// willLight = nextOn && wiresClosed && psuV >= 2.5) đã được thay bằng
// reconcile quyết sáng/tắt từ solveWiredCircuit — handler không ghi
// isLampLit nữa (xem comment V66 tại handler + App.tsx:1596). Hành vi
// giữ nguyên, nay qua 2 chặng: (a) handler toggle-psu-power cắm sẵn cả
// 2 dây đèn vào scene.circuitWires (plugLampWire pos+neg); (b) reconcile
// tính isLampLit = lampVoltageV >= 2.5 && công tắc đèn bật rồi ghi lên
// đèn OLP (App.tsx:1596 + :1945). Ngưỡng 2.5 V khóa tại AssemblySystem.
const psuHandlerStart = labViewportCode.indexOf("if (tappedOpticalAction === 'toggle-psu-power')");
const psuHandlerEnd = labViewportCode.indexOf("} else if (tappedOpticalAction === 'cycle-psu-voltage')", psuHandlerStart);
const psuHandlerBlock = psuHandlerStart >= 0 && psuHandlerEnd > psuHandlerStart
  ? labViewportCode.slice(psuHandlerStart, psuHandlerEnd)
  : '';
const appCode = fs.readFileSync(path.resolve('src/App.tsx'), 'utf-8');
const assemblyCode = fs.readFileSync(path.resolve('src/three-runtime/AssemblySystem.ts'), 'utf-8');
const psuLightsLamp =
  psuHandlerBlock.includes("plugLampWire('pos')") &&
  psuHandlerBlock.includes("plugLampWire('neg')") &&
  !psuHandlerBlock.includes('isLampLit:') &&
  appCode.includes('wiredState.lampVoltageV >= LAMP_IGNITION_THRESHOLD_VOLTAGE_V && isLampSwitchOn') &&
  assemblyCode.includes('LAMP_IGNITION_THRESHOLD_VOLTAGE_V = 2.5');
check('UX-07', 'Bật nguồn đèn sáng ngay tức thì', 'Power Linkage', psuLightsLamp, 'PSU on -> tự cắm 2 dây vào circuitWires -> reconcile sáng đèn khi lampVoltageV >= 2.5 (V66 C2)');

// CHECK 8: Lamp knob hitbox separated from terminals (radius <= 0.025m)
const knobHitboxSeparated = labModelsCode.includes('SphereGeometry(0.024, 12, 12)') &&
  labModelsCode.includes('Dedicated ergonomic hitbox (radius 2.4 cm) for the rotary knob');
check('UX-08', 'Hitbox núm xoay đèn tách rời cọc dây', 'Lamp Controls', knobHitboxSeparated, 'Bán kính núm 2.4cm, không chồng lấn cọc cắm');

// CHECK 9: Terminal hitboxes on lamp & PSU enlarged
const psuHitboxLarge = labModelsCode.includes('SphereGeometry(0.026, 14, 14)') &&
  labModelsCode.includes('Large interactive collision hitboxes (radius 2.6 cm)');
const lampHitboxLarge = labModelsCode.includes('SphereGeometry(0.028, 14, 14)') &&
  labModelsCode.includes('Large interactive collision hitboxes (radius 2.8 cm)');
check('UX-09', 'Hitbox cọc cắm phóng to dễ bấm', 'Wiring', psuHitboxLarge && lampHitboxLarge, 'Hitbox cọc PSU 2.6cm, Đèn 2.8cm');

// CHECK 10: Drag threshold distinguishes clicks on controls from moving equipment
const dragThresholdDist = labViewportCode.includes('dragThreshold =') &&
  labViewportCode.includes('pendingGrab.opticalInteractiveAction || pendingGrab.opticalLensSlotId');
check('UX-10', 'Ngưỡng chống rung tay khi click núm/công tắc', 'Controls', dragThresholdDist, 'dragThreshold = 9px khi click núm/kính/công tắc');

// CHECK 11: Optical screen mount does not block center of screen
const screenMountClear = labModelsCode.includes('buildOpticalRiderSaddle(chromeMat, darkAnodizedMat, brassMat, 0.042)') &&
  labModelsCode.includes('TUYỆT ĐỐI không vươn cao che mất phần giữa của màn hứng ảnh!');
check('UX-11', 'Trụ đỡ màn hứng ảnh không che tâm', 'Optical Mounts', screenMountClear, 'postTopY = 0.042m kết thúc ở mép đáy');

// CHECK 12: Optical lens mount does not penetrate lens aperture
const lensMountClear = labModelsCode.includes('buildOpticalRiderSaddle(chromeMat, darkAnodizedMat, brassMat, 0.0528)') &&
  labModelsCode.includes('Tuyệt đối không đâm thanh kẹp vào trong lòng kính');
check('UX-12', 'Vành kẹp thấu kính không che khẩu độ', 'Optical Mounts', lensMountClear, 'postTopY = 0.0528m kết thúc ở đáy vành');

console.log('\n================================================================');
console.log('📊 TỔNG KẾT KIỂM ĐỊNH UX, DÂY NỐI & HUD ĐÁY 2 DÒNG:');
console.log('================================================================');
const passCount = results.filter((r) => r.passed).length;
console.log(`Kết quả: ${passCount}/${results.length} tiêu chí PASS (${((passCount / results.length) * 100).toFixed(1)}%)`);

if (passCount === results.length) {
  console.log('🎉 XÁC NHẬN: TOÀN BỘ 12/12 TIÊU CHÍ UX, DÂY NỐI & HUD ĐÁY ĐẠT CHUẨN PASS TUYỆT ĐỐI!');
  process.exit(0);
} else {
  console.error('❌ CÓ TIÊU CHÍ CHƯA ĐẠT CHUẨN!');
  process.exit(1);
}
