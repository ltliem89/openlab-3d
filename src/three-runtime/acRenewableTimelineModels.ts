/**
 * Bài 15/17/51 KHTN 9 (27/12/2026) — model thiết bị mới, chunk lazy
 * (LabViewport3D đăng ký builder, không vào chunk chính).
 * Thiết bị CHƯA QUA CỔNG thẩm định 5 trục ≥80/100; nhãn GIẢ ĐỊNH tại
 * hiển thị; mỗi thiết bị tối đa 1 nhãn chữ nổi (≤3 theo chuẩn).
 * Đợt A2: nhãn cực/thang/số vòng in trên thân (bodyLabel, mặt phẳng
 * dán thân — không phải nhãn nổi) và cập nhật động theo state lõi
 * trong applyState; proxy thu gọn quanh bộ phận thật để kéo thân
 * vật không bị cướp; proxy mang tên bộ phận để hover sáng viền.
 */
import * as THREE from 'three';
import { addContactShadow } from './ProceduralLabModels';
import { registerProceduralBuilder } from './proceduralBuilderRegistry';
import type { ProceduralArchetype, SceneInstance } from '../domain/types';

/**
 * Trạng thái lõi Bài 15/17/51 do modal ghi vào instanceState.coreVisualState
 * (một nguồn sự thật acCore/renewableCore/timelineCore). applyState chạy
 * khi scene đổi (phản hồi tĩnh: LED theo lõi, panel nghiêng theo θ,
 * van/mức nước, con trỏ timeline); riêng chuyển động liên tục
 * (rotor/bánh công tác/LED luân phiên) do stepCoreMotionFrame bước mỗi
 * khung trong vòng render on-demand của LabViewport3D — chỉ giữ khung
 * khi lõi báo đang quay/luân phiên, dừng hẳn khi không cần (máy yếu).
 * Chưa có state (chưa mở modal) thì giữ hình mặc định lúc dựng.
 */
type Visual = Record<string, number | boolean>;
function visualOf(instance: SceneInstance): Visual | null {
  const v = instance.instanceState.coreVisualState as Visual | undefined;
  return v && typeof v === 'object' ? v : null;
}
const num = (v: Visual, k: string, d = 0) => (typeof v[k] === 'number' && Number.isFinite(v[k] as number) ? (v[k] as number) : d);
function setEmissive(root: THREE.Object3D, name: string, intensity: number): void {
  const m = root.getObjectByName(name) as THREE.Mesh | undefined;
  if (m && m.material instanceof THREE.MeshStandardMaterial) m.material.emissiveIntensity = intensity;
}
/** Quay tích phân theo thời gian thật (không nhảy pha khi đổi tốc độ). */
function spin(root: THREE.Object3D, name: string, omegaRadS: number): void {
  const obj = root.getObjectByName(name);
  if (!obj) return;
  const now = Date.now();
  const last = (obj.userData.spinLastMs as number | undefined) ?? now;
  obj.userData.spinLastMs = now;
  const dtS = (now - last) / 1000;
  // Nghỉ dài (đóng modal/tab ẩn/đưa lên kệ) rồi quay lại: khung đầu chỉ
  // đặt lại mốc thời gian, không nhảy góc theo thời gian đã nghỉ.
  if (omegaRadS > 0 && dtS <= 0.25) obj.rotation.z -= omegaRadS * Math.min(0.1, dtS);
}

const mat = (color: number, roughness = 0.45, metalness = 0.25) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
function labelSprite(text: string, scale = 0.09): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 80;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.beginPath(); ctx.roundRect(4, 8, 504, 64, 14); ctx.fill();
  ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 34px "Inter", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 42);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(scale, scale / 6.4, 1);
  sprite.renderOrder = 20;
  return sprite;
}
function box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, rough = 0.45, metal = 0.25): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, rough, metal));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(r1: number, r2: number, h: number, color: number, x = 0, y = 0, z = 0, seg = 24): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat(color, 0.4, 0.4));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
/** Vùng bấm trực tiếp (đặc tả §3): hộp trong suốt lớn hơn bộ phận thật
 *  cho chuột/chạm; viewport đọc userData.coreDirectAction ở điểm chạm
 *  gần nhất, kéo trên vùng này chỉnh biến lõi thay vì kéo cả vật. */
function directProxy(
  action: string, w: number, h: number, d: number,
  x: number, y: number, z: number, highlightName?: string,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  m.position.set(x, y, z);
  m.name = 'core_direct_proxy';
  m.userData.coreDirectAction = action;
  // Bộ phận thật sáng lên khi hover (viewport đọc tên này).
  if (highlightName) m.userData.coreDirectHighlight = highlightName;
  return m;
}

/** Chữ nhãn in thân suy từ state lõi — hàm thuần để verify gọi thẳng. */
export const trfCoilLabelVi = (side: 'Sơ cấp' | 'Thứ cấp', turns: number) =>
  `${side} N=${turns} vòng`;
export const acsDialLabelVi = (u1V: number, freqHz: number, isDc: boolean) =>
  isDc ? `DC ${u1V} V` : `AC ~ ${u1V} V · ${freqHz} Hz`;
/** Nhãn U hai đầu dây; volts null (trạng thái vô lí) hoặc âm thì
 *  hiện "—", không in U_tải âm như kết quả thường (oracle F4). */
export const tlnEndLabelVi = (end: 'Đầu gửi' | 'Đầu nhận', volts: number | null) =>
  volts === null || volts < 0
    ? `${end} —`
    : `${end} ${Math.round(volts).toLocaleString('vi-VN')} V`;
export const wtbFanLabelVi = (windMps: number) =>
  `Quạt gió v=${windMps} m/s`;
/** Nhãn H + mức mở van: nhận mức mở 0..1 (đợt A3) hoặc boolean cũ. */
export const htbTankLabelVi = (headM: number, valve: boolean | number) => {
  const fraction = typeof valve === 'number' ? valve : valve ? 1 : 0;
  return `H=${headM.toFixed(1).replace('.', ',')} m · van ${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`;
};
/** Nhãn cực từng LED in tại đế, đổi theo đảo cực (đợt A3): mặc định
 *  A anode phía + ("+ −"), B mắc ngược ("− +"); đảo cực hoán dấu. */
export const ledPolarityLabelVi = (led: 'A' | 'B', flipped: boolean) => {
  const anodeLeft = led === 'A' ? !flipped : flipped;
  return `LED ${led} ${anodeLeft ? '+ −' : '− +'}`;
};
/** Nhãn điểm làm việc pin in trên hộp đấu dây (U 2 số, I 3 số). */
export const pvOperatingLabelVi = (uV: number, iA: number) =>
  `U=${uV.toFixed(2).replace('.', ',')} V · I=${iA.toFixed(3).replace('.', ',')} A`;
/** Nhãn hệ số cosθ tuabin gió in trên đế (GIẢ ĐỊNH tại hiển thị). */
export const wtbCosLabelVi = (cosThetaFactor: number) =>
  `cosθ=${cosThetaFactor.toFixed(2).replace('.', ',')} GIẢ ĐỊNH`;
/** Nhãn điện trở đường dây truyền tải in trên hộp R. */
export const tlnLineLabelVi = (lineOhms: number) =>
  `R dây=${lineOhms} Ω · bấm đổi R`;

/**
 * Nhãn in trên thân thiết bị (đặc tả §5): mặt phẳng dán sát thân,
 * chữ vẽ canvas; applyState vẽ lại khi giá trị lõi đổi (số vòng,
 * thang đồng hồ, U hai đầu dây, v gió, H/van). Không phải nhãn nổi
 * nên không tính vào tối đa 3 nhãn nổi; raycast bỏ qua nhãn in.
 */
function bodyLabel(
  name: string, text: string, w: number, h: number,
  x: number, y: number, z: number,
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  m.name = name;
  m.position.set(x, y, z);
  m.userData.isRaycastIgnore = true;
  m.userData.bodyLabelCanvas = canvas;
  m.userData.bodyLabelTexture = tex;
  drawBodyLabel(m, text);
  return m;
}
function drawBodyLabel(m: THREE.Mesh, text: string): void {
  if (m.userData.bodyLabelText === text) return;
  m.userData.bodyLabelText = text;
  const canvas = m.userData.bodyLabelCanvas as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(248,250,252,0.96)';
  ctx.beginPath(); ctx.roundRect(6, 14, 500, 100, 16); ctx.fill();
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 44px "Inter", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66, 480);
  (m.userData.bodyLabelTexture as THREE.CanvasTexture).needsUpdate = true;
}
/** Vẽ lại nhãn in thân theo state lõi; chưa có nhãn thì bỏ qua. */
function setBodyLabel(root: THREE.Object3D, name: string, text: string): void {
  const m = root.getObjectByName(name) as THREE.Mesh | undefined;
  if (m) drawBodyLabel(m, text);
}
/** Cầu chì nhỏ trên đế (TRF/LED): bấm để đặt lại, sáng đỏ khi ngắt. */
function fuseHolder(x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const tube = cyl(0.006, 0.006, 0.032, 0xfacc15, 0, 0, 0, 14);
  tube.rotation.z = Math.PI / 2;
  tube.name = 'fuse_tube';
  const tm = tube.material as THREE.MeshStandardMaterial;
  tm.emissive = new THREE.Color(0xdc2626); tm.emissiveIntensity = 0;
  g.add(tube);
  g.add(box(0.008, 0.014, 0.012, 0x111827, -0.02, -0.004, 0));
  g.add(box(0.008, 0.014, 0.012, 0x111827, 0.02, -0.004, 0));
  g.add(directProxy('fuse-reset', 0.055, 0.035, 0.04, 0, 0, 0, 'fuse_tube'));
  return g;
}
function terminal(x: number, y: number, z: number, color: number): THREE.Mesh {
  const m = cyl(0.006, 0.007, 0.02, color, x, y, z, 16);
  m.name = 'terminal';
  return m;
}

function buildTransformer(root: THREE.Group): void {
  addContactShadow(root, 0.11, 0.08);
  const body = new THREE.Group(); body.name = 'body';
  body.add(box(0.22, 0.014, 0.13, 0x1e293b, 0, 0.007, 0)); // đế cách điện
  // Lõi thép lá chữ U + thanh I trên, thấy lá ghép.
  for (let i = 0; i < 5; i++) {
    const z = -0.02 + i * 0.01;
    body.add(box(0.02, 0.11, 0.008, 0x64748b, -0.055, 0.07, z, 0.35, 0.8));
    body.add(box(0.02, 0.11, 0.008, 0x64748b, 0.055, 0.07, z, 0.35, 0.8));
    body.add(box(0.13, 0.02, 0.008, 0x475569, 0, 0.135, z, 0.35, 0.8)); // thanh I tháo được
    body.add(box(0.13, 0.02, 0.008, 0x64748b, 0, 0.024, z, 0.35, 0.8));
  }
  // Hai cuộn dây quấn quanh hai trụ, màu đồng khác nhau, nhãn số vòng.
  const coilL = cyl(0.034, 0.034, 0.075, 0xd97706, -0.055, 0.075, 0, 28);
  const coilR = cyl(0.034, 0.034, 0.075, 0xb45309, 0.055, 0.075, 0, 28);
  coilL.name = 'primary_coil'; coilR.name = 'secondary_coil';
  for (const c of [coilL, coilR]) {
    const m = c.material as THREE.MeshStandardMaterial;
    m.emissive = new THREE.Color(0xf59e0b); m.emissiveIntensity = 0;
  }
  body.add(coilL, coilR);
  body.add(directProxy('trf-n1', 0.072, 0.085, 0.08, -0.055, 0.075, 0, 'primary_coil'));
  body.add(directProxy('trf-n2', 0.072, 0.085, 0.08, 0.055, 0.075, 0, 'secondary_coil'));
  // Nhãn số vòng ĐỘNG in trên đế trước mỗi cuộn (applyState vẽ lại
  // theo trfN1/trfN2 của lõi — hết ghi cứng 200/400 khi chọn 800).
  const trfN1Label = bodyLabel('trf_n1_label', trfCoilLabelVi('Sơ cấp', 200), 0.075, 0.02, -0.055, 0.015, 0.045);
  trfN1Label.rotation.x = -Math.PI / 2; // in trên mặt đế trước cuộn
  const trfN2Label = bodyLabel('trf_n2_label', trfCoilLabelVi('Thứ cấp', 400), 0.075, 0.02, 0.055, 0.015, 0.045);
  trfN2Label.rotation.x = -Math.PI / 2;
  body.add(trfN1Label, trfN2Label);
  body.add(fuseHolder(0, 0.026, 0.052));
  body.add(bodyLabel('trf_fuse_label', 'Cầu chì 6,0 A GIẢ ĐỊNH', 0.1, 0.02, 0, 0.052, 0.066));
  for (const x of [-0.085, -0.03, 0.03, 0.085]) body.add(terminal(x, 0.024, 0.055, x < 0 ? 0xdc2626 : 0x2563eb));
  const label = labelSprite('Máy biến áp · số vòng GIẢ ĐỊNH', 0.13);
  label.position.set(0, 0.185, 0); body.add(label);
  root.add(body);
}

function buildAcSupply(root: THREE.Group): void {
  addContactShadow(root, 0.10, 0.08);
  const body = new THREE.Group(); body.name = 'body';
  body.add(box(0.19, 0.09, 0.14, 0x0f766e, 0, 0.045, 0, 0.4, 0.2)); // khác màu nguồn DC
  body.add(box(0.17, 0.07, 0.008, 0x134e4a, 0, 0.045, 0.072));
  const knobU = cyl(0.016, 0.017, 0.018, 0x111827, -0.05, 0.04, 0.082, 24);
  knobU.rotation.x = Math.PI / 2; knobU.name = 'voltage_knob';
  const knobF = cyl(0.013, 0.014, 0.018, 0x7c2d12, 0.005, 0.04, 0.082, 24);
  knobF.rotation.x = Math.PI / 2; knobF.name = 'frequency_knob';
  body.add(knobU, knobF);
  body.add(directProxy('acs-u1', 0.042, 0.045, 0.035, -0.05, 0.04, 0.085, 'voltage_knob'));
  body.add(directProxy('acs-freq', 0.038, 0.045, 0.035, 0.005, 0.04, 0.085, 'frequency_knob'));
  // Mặt đồng hồ thang U 0–12 V trên thân: vạch chia + kim đọc theo
  // lõi (applyState), nhãn số động U/f; đầu ra ghi ~ (xoay chiều,
  // không ghi cực +/− cố định).
  const dial = cyl(0.026, 0.026, 0.006, 0xf8fafc, -0.062, 0.068, 0.076, 28);
  dial.rotation.x = Math.PI / 2; dial.name = 'acs_dial_face';
  body.add(dial);
  for (let i = 0; i <= 6; i++) {
    const a = -2.35 + (i / 6) * 4.7;
    const tick = box(0.002, i % 3 === 0 ? 0.009 : 0.005, 0.002, 0x0f172a,
      -0.062 + Math.sin(a) * 0.021, 0.068 + Math.cos(a) * 0.021, 0.08);
    tick.rotation.z = -a;
    body.add(tick);
  }
  const needle = box(0.0025, 0.02, 0.002, 0xdc2626, -0.062, 0.068, 0.081);
  needle.geometry.translate(0, 0.008, 0);
  needle.name = 'acs_dial_needle';
  body.add(needle);
  body.add(bodyLabel('acs_dial_label', acsDialLabelVi(6, 50, false), 0.105, 0.026, 0.028, 0.068, 0.077));
  body.add(bodyLabel('acs_knob_u_label', 'Núm U₁', 0.045, 0.016, -0.05, 0.012, 0.077));
  body.add(bodyLabel('acs_knob_f_label', 'Núm f', 0.04, 0.016, 0.005, 0.012, 0.077));
  body.add(bodyLabel('acs_out_label', 'Ra AC ~', 0.05, 0.016, 0.065, 0.012, 0.077));
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.005, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.7 }));
  led.name = 'power_led'; led.position.set(0.065, 0.07, 0.078); body.add(led);
  body.add(terminal(0.05, 0.028, 0.078, 0xdc2626), terminal(0.08, 0.028, 0.078, 0x2563eb));
  const label = labelSprite('Nguồn AC 0–12 V cách li', 0.12);
  label.position.set(0, 0.125, 0); body.add(label);
  root.add(body);
}

function buildLedPair(root: THREE.Group): void {
  addContactShadow(root, 0.055, 0.04);
  const body = new THREE.Group(); body.name = 'body';
  body.add(box(0.11, 0.012, 0.07, 0x334155, 0, 0.006, 0));
  const mkLed = (x: number, color: number, name: string) => {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.011, 18, 18),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.15, transparent: true, opacity: 0.92 }));
    led.name = name; led.position.set(x, 0.035, -0.012); led.scale.y = 1.35;
    return led;
  };
  const ledBase = body.children[0] as THREE.Mesh;
  ledBase.name = 'led_base';
  body.add(mkLed(-0.025, 0xef4444, 'led_1'), mkLed(0.025, 0x22c55e, 'led_2'));
  // Chân LED + nhãn chữ A/B kèm cực anode/cathode in tại đế từng
  // LED (phân biệt bằng chữ, không chỉ màu — mù màu vẫn đọc được).
  // LED A anode bên trái, LED B mắc ngược: anode bên phải.
  for (const x of [-0.03, -0.02, 0.02, 0.03]) body.add(cyl(0.0012, 0.0012, 0.02, 0x94a3b8, x, 0.02, -0.012, 8));
  body.add(bodyLabel('led_a_label', ledPolarityLabelVi('A', false), 0.05, 0.018, -0.025, 0.014, 0.036));
  body.add(bodyLabel('led_b_label', ledPolarityLabelVi('B', false), 0.05, 0.018, 0.025, 0.014, 0.036));
  // Đợt A3 (P2-1): cặp LED mắc trực tiếp đầu ra nguồn bàn — nhãn
  // khớp lõi (DC sáng một LED, U₂ thứ cấp vẫn 0), hết mâu thuẫn cũ.
  const ledSideLabel = bodyLabel('led_side_label', 'Mắc trực tiếp nguồn', 0.07, 0.016, 0, 0.013, -0.026);
  ledSideLabel.rotation.x = -Math.PI / 2; // in trên mặt đế sau LED
  body.add(ledSideLabel);
  body.add(fuseHolder(0, 0.016, 0.026));
  // Bấm từng LED đảo cực LED đó; dải giữa hai LED chuyển AC↔DC.
  body.add(directProxy('led-flip-a', 0.04, 0.045, 0.04, -0.025, 0.038, -0.008, 'led_1'));
  body.add(directProxy('led-flip-b', 0.04, 0.045, 0.04, 0.025, 0.038, -0.008, 'led_2'));
  body.add(directProxy('led-kind', 0.018, 0.045, 0.04, 0, 0.038, -0.02, 'led_base'));
  const resistor = cyl(0.006, 0.006, 0.035, 0xd6b48c, 0, 0.02, 0.018, 14);
  resistor.rotation.z = Math.PI / 2; resistor.name = 'limit_resistor';
  body.add(resistor);
  body.add(terminal(-0.04, 0.02, 0.028, 0xdc2626), terminal(0.04, 0.02, 0.028, 0x2563eb));
  const label = labelSprite('Cặp LED ngược chiều', 0.10);
  label.position.set(0, 0.075, 0); body.add(label);
  root.add(body);
}

function buildTransmission(root: THREE.Group): void {
  addContactShadow(root, 0.24, 0.07);
  const body = new THREE.Group(); body.name = 'body';
  body.add(box(0.5, 0.012, 0.13, 0x365314, 0, 0.006, 0));
  for (const x of [-0.19, 0.19]) {
    body.add(cyl(0.008, 0.011, 0.19, 0x78716c, x, 0.105, 0, 12)); // cột
    body.add(box(0.09, 0.008, 0.012, 0x57534e, x, 0.185, 0)); // xà ngang
  }
  for (const z of [-0.035, 0.035]) {
    const wire = cyl(0.0016, 0.0016, 0.38, 0x111827, 0, 0.185, z, 8);
    wire.rotation.z = Math.PI / 2; wire.name = 'transmission_wire';
    const wm = wire.material as THREE.MeshStandardMaterial;
    wm.emissive = new THREE.Color(0xf59e0b); wm.emissiveIntensity = 0;
    body.add(wire);
  }
  const txLoad = box(0.09, 0.05, 0.07, 0x92400e, 0, 0.037, 0.0); // hộp tải đầu nhận
  txLoad.name = 'transmission_load'; body.add(txLoad);
  body.add(directProxy('tln-tx-voltage', 0.1, 0.06, 0.08, 0, 0.04, 0, 'transmission_load'));
  // Đợt A3: hộp điện trở đường dây riêng — bấm đổi nấc R của lõi,
  // nhãn R động in trên hộp (số hai đầu dây cập nhật theo lõi).
  const txLineR = box(0.07, 0.04, 0.06, 0x155e75, -0.105, 0.032, 0);
  txLineR.name = 'transmission_line_r'; body.add(txLineR);
  body.add(directProxy('tln-line-r', 0.08, 0.055, 0.07, -0.105, 0.035, 0, 'transmission_line_r'));
  body.add(bodyLabel('tln_r_label', tlnLineLabelVi(5), 0.085, 0.022, -0.105, 0.032, 0.032));
  // Nhãn đầu gửi/đầu nhận + U tại hai đầu, động theo lõi (applyState
  // đọc txVoltageV/txLoadVoltageV — hết visual ghi mà model không đọc).
  body.add(box(0.115, 0.034, 0.004, 0x1e293b, -0.19, 0.13, 0.042));
  body.add(box(0.115, 0.034, 0.004, 0x1e293b, 0.19, 0.13, 0.042));
  body.add(bodyLabel('tln_send_label', tlnEndLabelVi('Đầu gửi', 220), 0.11, 0.028, -0.19, 0.13, 0.045));
  body.add(bodyLabel('tln_receive_label', tlnEndLabelVi('Đầu nhận', 170), 0.11, 0.028, 0.19, 0.13, 0.045));
  body.add(bodyLabel('tln_load_label', 'Tải · bấm đổi U', 0.09, 0.022, 0, 0.037, 0.037));
  const label = labelSprite('Truyền tải mô hình · R GIẢ ĐỊNH', 0.14);
  label.position.set(0, 0.235, 0); body.add(label);
  root.add(body);
}

function buildSolarPanel(root: THREE.Group): void {
  addContactShadow(root, 0.11, 0.09);
  const body = new THREE.Group(); body.name = 'body';
  // Giá nghiêng chỉnh góc + thước góc.
  body.add(box(0.2, 0.012, 0.14, 0x475569, 0, 0.006, 0));
  const legL = box(0.012, 0.11, 0.012, 0x94a3b8, -0.08, 0.055, -0.04);
  const legR = box(0.012, 0.11, 0.012, 0x94a3b8, 0.08, 0.055, -0.04);
  body.add(legL, legR);
  const panel = new THREE.Group(); panel.name = 'solar_panel';
  panel.position.set(0, 0.105, 0); panel.rotation.x = -0.5;
  const pvFrame = box(0.21, 0.008, 0.15, 0xcbd5e1, 0, 0, 0, 0.3, 0.7); // khung nhôm
  pvFrame.name = 'pv_frame';
  panel.add(pvFrame);
  // Lưới ô cell xanh đen.
  for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 3; iz++) {
    const cell = box(0.047, 0.004, 0.045, 0x172554, -0.078 + ix * 0.052, 0.006, -0.05 + iz * 0.05, 0.18, 0.35);
    cell.name = 'pv_cell';
    const cm = cell.material as THREE.MeshStandardMaterial;
    cm.emissive = new THREE.Color(0x2563eb); cm.emissiveIntensity = 0;
    panel.add(cell);
  }
  panel.add(box(0.06, 0.02, 0.04, 0x1e293b, 0, -0.014, 0)); // hộp đấu dây sau lưng
  // Proxy chỉ dải mép xa của tấm pin (kéo mép đổi θ); phần còn lại
  // của tấm pin kéo di chuyển thiết bị như thân vật (sửa P2 cướp kéo).
  panel.add(directProxy('pv-theta', 0.21, 0.035, 0.04, 0, 0.012, -0.058, 'pv_frame'));
  const pvEdgeLabel = bodyLabel('pv_edge_label', 'Kéo mép đổi θ', 0.09, 0.022, 0, 0.01, -0.04);
  pvEdgeLabel.rotation.x = -Math.PI / 2; // nằm trên mặt tấm pin
  panel.add(pvEdgeLabel);
  body.add(panel);
  // Đợt A3: hộp đấu dây/tải trước đế hiện U/I điểm làm việc động từ
  // lõi; kéo hộp đổi U điểm làm việc (tiến gần điểm MPPT lõi quét).
  body.add(box(0.13, 0.034, 0.004, 0x1e293b, 0.02, 0.03, 0.062));
  body.add(bodyLabel('pv_op_label', pvOperatingLabelVi(5, 0.8), 0.125, 0.03, 0.02, 0.03, 0.065));
  body.add(directProxy('pv-load-u', 0.13, 0.045, 0.03, 0.02, 0.03, 0.065, 'pv_frame'));
  body.add(terminal(-0.085, 0.02, 0.06, 0xdc2626), terminal(-0.065, 0.02, 0.06, 0x2563eb));
  const label = labelSprite('Pin mặt trời 0,02 m² · GIẢ ĐỊNH', 0.13);
  label.position.set(0, 0.21, 0); body.add(label);
  root.add(body);
}

function buildWindTurbine(root: THREE.Group): void {
  addContactShadow(root, 0.09, 0.09);
  const body = new THREE.Group(); body.name = 'body';
  body.add(cyl(0.055, 0.065, 0.014, 0x334155, 0, 0.007, 0, 28));
  body.add(cyl(0.011, 0.016, 0.26, 0xe2e8f0, 0, 0.14, 0, 16)); // cột
  // Cụm quay hướng gió: nacelle + rotor cùng xoay theo yaw của lõi.
  const yawGroup = new THREE.Group(); yawGroup.name = 'wind_yaw';
  yawGroup.position.set(0, 0.285, 0);
  const nacelle = box(0.045, 0.04, 0.11, 0xf1f5f9, 0, 0, -0.01, 0.35, 0.3);
  nacelle.name = 'nacelle'; yawGroup.add(nacelle);
  const rotor = new THREE.Group(); rotor.name = 'rotor';
  rotor.position.set(0, 0, 0.055);
  rotor.add(new THREE.Mesh(new THREE.SphereGeometry(0.018, 18, 18), mat(0x38bdf8, 0.3, 0.3)));
  for (let i = 0; i < 3; i++) {
    const blade = box(0.016, 0.135, 0.004, 0xf8fafc, 0, 0.085, 0, 0.3, 0.2);
    blade.rotation.y = 0.35; // cánh xoắn nhẹ, không cánh quạt phẳng
    const holder = new THREE.Group();
    holder.rotation.z = (i * 2 * Math.PI) / 3;
    holder.add(blade); rotor.add(holder);
  }
  yawGroup.add(rotor);
  // Proxy chỉ quanh nacelle (kéo đổi hướng); cánh rotor/cột/đế kéo
  // di chuyển thiết bị như thân vật (sửa P2 proxy cướp kéo).
  yawGroup.add(directProxy('wtb-yaw', 0.07, 0.06, 0.13, 0, 0, -0.01, 'nacelle'));
  body.add(yawGroup);
  // Quạt tạo gió (trái) + máy đo gió cốc quay (phải) trong cảnh
  // thiết bị (đặc tả §5 WTB): kéo quạt đổi v của lõi, nhãn v động
  // in trên thân quạt, mũi tên hướng gió từ quạt sang tuabin.
  const fan = new THREE.Group(); fan.name = 'wind_fan';
  fan.position.set(-0.105, 0, 0.03);
  fan.add(cyl(0.03, 0.036, 0.012, 0x334155, 0, 0.006, 0, 20));
  fan.add(cyl(0.006, 0.008, 0.13, 0x94a3b8, 0, 0.075, 0, 12));
  const fanHead = new THREE.Group(); fanHead.name = 'wind_fan_head';
  fanHead.position.set(0, 0.155, 0);
  const fanHub = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 16), mat(0x0ea5e9, 0.35, 0.3));
  fanHub.name = 'wind_fan_hub';
  fanHead.add(fanHub);
  for (let i = 0; i < 3; i++) {
    const blade = box(0.04, 0.013, 0.003, 0x7dd3fc, 0.026, 0, 0, 0.35, 0.2);
    const holder = new THREE.Group();
    holder.rotation.z = (i * 2 * Math.PI) / 3;
    holder.add(blade); fanHead.add(holder);
  }
  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.0025, 8, 32), mat(0x475569, 0.4, 0.5));
  fanHead.add(fanRing);
  fan.add(fanHead);
  fan.add(directProxy('wtb-wind', 0.1, 0.1, 0.05, 0, 0.155, 0, 'wind_fan_hub'));
  fan.add(bodyLabel('wtb_fan_label', wtbFanLabelVi(5), 0.1, 0.025, 0, 0.055, 0.01));
  body.add(fan);
  const arrow = box(0.07, 0.004, 0.004, 0x38bdf8, -0.055, 0.155, 0.03);
  arrow.name = 'wind_direction_arrow';
  body.add(arrow);
  const arrowHead = cyl(0.001, 0.009, 0.02, 0x38bdf8, -0.012, 0.155, 0.03, 12);
  arrowHead.rotation.z = -Math.PI / 2;
  body.add(arrowHead);
  const anem = new THREE.Group(); anem.name = 'anemometer';
  anem.position.set(0.105, 0, 0.03);
  anem.add(cyl(0.024, 0.03, 0.012, 0x334155, 0, 0.006, 0, 20));
  anem.add(cyl(0.005, 0.007, 0.17, 0x94a3b8, 0, 0.095, 0, 12));
  const cups = new THREE.Group(); cups.name = 'anemometer_cups';
  cups.position.set(0, 0.19, 0);
  for (let i = 0; i < 3; i++) {
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8, 0, Math.PI), mat(0xf59e0b, 0.4, 0.3));
    const a = (i * 2 * Math.PI) / 3;
    cup.position.set(Math.cos(a) * 0.026, 0, Math.sin(a) * 0.026);
    cup.rotation.y = -a;
    cups.add(cup);
    const arm = box(0.026, 0.002, 0.002, 0x64748b, Math.cos(a) * 0.013, 0, Math.sin(a) * 0.013);
    arm.rotation.y = -a;
    cups.add(arm);
  }
  anem.add(cups);
  anem.add(bodyLabel('wtb_anem_label', 'Máy đo gió', 0.07, 0.02, 0, 0.05, 0.01));
  body.add(anem);
  // Đợt A3: nhãn hệ số cosθ (GIẢ ĐỊNH) in trên đế, động theo góc
  // lệch hướng gió của lõi — cạnh thiết bị, không thêm nhãn nổi.
  body.add(box(0.105, 0.03, 0.004, 0x1e293b, 0, 0.028, 0.058));
  body.add(bodyLabel('wtb_cos_label', wtbCosLabelVi(1), 0.1, 0.026, 0, 0.028, 0.061));
  const label = labelSprite('Tuabin gió D=0,30 m · GIẢ ĐỊNH', 0.13);
  label.position.set(0, 0.47, 0); body.add(label);
  root.add(body);
}

function buildHydroTurbine(root: THREE.Group): void {
  addContactShadow(root, 0.13, 0.08);
  const body = new THREE.Group(); body.name = 'body';
  body.add(box(0.26, 0.012, 0.14, 0x334155, 0, 0.006, 0));
  // Bình chứa trên giá cao có vạch mức + ống dẫn + van.
  body.add(box(0.012, 0.2, 0.012, 0x94a3b8, -0.1, 0.1, -0.05));
  body.add(box(0.012, 0.2, 0.012, 0x94a3b8, -0.1, 0.1, 0.05));
  const tank = cyl(0.045, 0.045, 0.09, 0x7dd3fc, -0.1, 0.245, 0, 24);
  tank.name = 'header_tank'; body.add(tank);
  // Mực nước trong bình theo cột nước H của lõi (applyState co giãn).
  const water = cyl(0.04, 0.04, 0.08, 0x0284c7, -0.1, 0.24, 0, 24);
  water.name = 'tank_water'; body.add(water);
  const pipe = cyl(0.009, 0.009, 0.24, 0x38bdf8, 0.005, 0.14, 0, 14);
  pipe.rotation.z = 1.05; pipe.name = 'penstock'; body.add(pipe);
  const valve = cyl(0.018, 0.018, 0.01, 0xdc2626, -0.045, 0.185, 0, 18);
  valve.rotation.x = Math.PI / 2; valve.name = 'valve_wheel'; body.add(valve);
  body.add(directProxy('htb-valve', 0.055, 0.055, 0.05, -0.045, 0.185, 0, 'valve_wheel'));
  // Thang mực nước H in cạnh bình cao (vạch 0–1,0 m) + nhãn H/van%
  // động theo lõi; mức mở van 0–100% thật trong lõi (đợt A3).
  for (let i = 0; i <= 5; i++) {
    body.add(box(i % 5 === 0 ? 0.02 : 0.012, 0.002, 0.002, 0x0f172a,
      -0.048, 0.2 + i * 0.018, 0.038));
  }
  body.add(box(0.115, 0.034, 0.004, 0x1e293b, -0.1, 0.135, 0.052));
  body.add(bodyLabel('htb_tank_label', htbTankLabelVi(0.5, true), 0.11, 0.028, -0.1, 0.135, 0.055));
  body.add(bodyLabel('htb_valve_label', 'Van', 0.035, 0.016, -0.045, 0.155, 0.012));
  // Bánh công tác nhìn thấy cánh trong vỏ trong suốt.
  const wheel = new THREE.Group(); wheel.name = 'runner';
  wheel.position.set(0.085, 0.075, 0);
  for (let i = 0; i < 6; i++) {
    const blade = box(0.008, 0.045, 0.03, 0xf59e0b, 0, 0.03, 0, 0.35, 0.6);
    const holder = new THREE.Group(); holder.rotation.z = (i * Math.PI) / 3;
    holder.add(blade); wheel.add(holder);
  }
  body.add(wheel);
  const casing = cyl(0.062, 0.062, 0.045, 0xbae6fd, 0.085, 0.075, 0, 28);
  casing.rotation.x = Math.PI / 2;
  (casing.material as THREE.MeshStandardMaterial).transparent = true;
  (casing.material as THREE.MeshStandardMaterial).opacity = 0.35;
  body.add(casing);
  body.add(terminal(0.085, 0.02, 0.055, 0xdc2626), terminal(0.115, 0.02, 0.055, 0x2563eb));
  const label = labelSprite('Thủy điện nhỏ · η GIẢ ĐỊNH', 0.13);
  label.position.set(0, 0.34, 0); body.add(label);
  root.add(body);
}

function buildTimeline(root: THREE.Group): void {
  addContactShadow(root, 0.42, 0.07);
  const body = new THREE.Group(); body.name = 'body';
  // Thanh thước địa chất dài, đoạn màu theo liên đại (tỉ lệ tuyến tính).
  const segments: [number, number, number][] = [
    // [từ, đến, màu] theo tỉ lệ 4,54 tỉ năm: Hỏa thành/Thái cổ/Nguyên sinh/Hiển sinh
    [0, 0.12, 0x7f1d1d], [0.12, 0.45, 0x92400e], [0.45, 0.881, 0x365314], [0.881, 1, 0x166534],
  ];
  const L = 0.9;
  for (const [from, to, color] of segments) {
    const w = (to - from) * L;
    body.add(box(w, 0.03, 0.09, color, -L / 2 + (from + to) / 2 * L, 0.03, 0, 0.5, 0.15));
  }
  body.add(box(L + 0.04, 0.012, 0.13, 0x1e293b, 0, 0.006, 0)); // đế
  // Con trỏ trượt.
  const cursor = box(0.008, 0.07, 0.11, 0xfacc15, L / 2 - 0.02, 0.05, 0, 0.3, 0.4);
  cursor.name = 'timeline_cursor'; body.add(cursor);
  const label = labelSprite('Dòng thời gian sự sống · tỉ lệ tuyến tính', 0.2);
  label.position.set(0, 0.13, 0); body.add(label);
  root.add(body);
}

function applyTransformerState(root: THREE.Object3D, instance: SceneInstance): void {
  const v = visualOf(instance); if (!v) return;
  // Cuộn thứ cấp phát sáng nhẹ theo P₂ của lõi; cầu chì ngắt thì tắt hẳn.
  const glow = v.fuseTripped ? 0 : Math.min(0.55, num(v, 'p2W') / 24);
  setEmissive(root, 'secondary_coil', glow);
  setEmissive(root, 'primary_coil', glow * 0.6);
  // Đợt A2: nhãn số vòng động đọc trfN1/trfN2 từ state lõi (trước
  // đây visual ghi vào state nhưng model không đọc — P2 làn D).
  setBodyLabel(root, 'trf_n1_label', trfCoilLabelVi('Sơ cấp', num(v, 'trfN1', 200)));
  setBodyLabel(root, 'trf_n2_label', trfCoilLabelVi('Thứ cấp', num(v, 'trfN2', 400)));
  setEmissive(root, 'fuse_tube', v.fuseTripped ? 1.8 : 0);
}
function applyAcSupplyState(root: THREE.Object3D, instance: SceneInstance): void {
  const v = visualOf(instance); if (!v) return;
  setEmissive(root, 'power_led', num(v, 'u1V') > 0 ? 1.6 : 0.03);
  const knobU = root.getObjectByName('voltage_knob');
  if (knobU) knobU.rotation.z = -2.35 + (Math.min(12, num(v, 'u1V')) / 12) * 4.7;
  const knobF = root.getObjectByName('frequency_knob');
  if (knobF) knobF.rotation.z = -2.35 + (Math.min(50, num(v, 'ledFreqHz', 50)) / 50) * 4.7;
  // Đợt A2: kim đồng hồ thang U + nhãn số U/f động theo lõi; DC ghi
  // DC, AC ghi ~ (không cực +/− cố định cho đầu ra xoay chiều).
  const needle = root.getObjectByName('acs_dial_needle');
  if (needle) needle.rotation.z = 2.35 - (Math.min(12, Math.max(0, num(v, 'u1V'))) / 12) * 4.7;
  setBodyLabel(root, 'acs_dial_label',
    acsDialLabelVi(num(v, 'u1V'), num(v, 'ledFreqHz', 50), v.acIsDc === true));
}
function applyLedPairState(root: THREE.Object3D, instance: SceneInstance): void {
  const v = visualOf(instance); if (!v) return;
  let a = Math.min(1, Math.max(0, num(v, 'ledA')));
  let b = Math.min(1, Math.max(0, num(v, 'ledB')));
  if (v.ledAlternating) {
    // AC tần số thấp: mỗi LED sáng ở nửa chu kì khớp chiều mắc của
    // nó (pha ±1 từ lõi) — ngược chiều nhau thì luân phiên, cùng
    // chiều thì sáng tắt cùng nhịp. Mặc định pha A +1/B −1.
    const phase = Math.sin(2 * Math.PI * Math.max(0.2, num(v, 'ledFreqHz', 1)) * (Date.now() / 1000));
    a *= phase * num(v, 'ledPhaseA', 1) > 0 ? 1 : 0.04;
    b *= phase * num(v, 'ledPhaseB', -1) > 0 ? 1 : 0.04;
  }
  setEmissive(root, 'led_1', 0.03 + 2.4 * a);
  setEmissive(root, 'led_2', 0.03 + 2.4 * b);
  setEmissive(root, 'fuse_tube', v.fuseTripped ? 1.8 : 0);
  // Nhãn cực in tại đế đổi theo đảo cực từng LED (state lõi).
  setBodyLabel(root, 'led_a_label', ledPolarityLabelVi('A', v.ledAFlipped === true));
  setBodyLabel(root, 'led_b_label', ledPolarityLabelVi('B', v.ledBFlipped === true));
}
function applyTransmissionState(root: THREE.Object3D, instance: SceneInstance): void {
  const v = visualOf(instance); if (!v) return;
  const glow = Math.min(0.9, num(v, 'txCurrentA') / 10);
  root.traverse((o) => {
    if (o.name === 'transmission_wire' && o instanceof THREE.Mesh
      && o.material instanceof THREE.MeshStandardMaterial) o.material.emissiveIntensity = glow;
  });
  // Đợt A2: nhãn U đầu gửi/đầu nhận động đọc txVoltageV/
  // txLoadVoltageV từ lõi truyền tải.
  setBodyLabel(root, 'tln_send_label', tlnEndLabelVi('Đầu gửi', num(v, 'txVoltageV', 220)));
  // Vô lí (hao ≥ P gửi): nhãn đầu nhận hiện "—" thay U_tải âm.
  setBodyLabel(root, 'tln_receive_label',
    tlnEndLabelVi('Đầu nhận', v.txInvalid === true ? null : num(v, 'txLoadVoltageV', 170)));
  setBodyLabel(root, 'tln_r_label', tlnLineLabelVi(num(v, 'txLineOhms', 5)));
}
function applySolarState(root: THREE.Object3D, instance: SceneInstance): void {
  const v = visualOf(instance); if (!v) return;
  const panel = root.getObjectByName('solar_panel');
  // Panel nghiêng đúng θ của lõi 0–120° (đợt A2 bỏ kẹp hình 100°
  // lệch số lõi ở dải cuối; trục panel cao 0,105 m nên mép panel
  // không xuyên đế ở mọi θ trong dải).
  if (panel) panel.rotation.x = -(Math.min(120, Math.max(0, num(v, 'solarThetaDeg'))) * Math.PI) / 180;
  const glow = Math.min(0.5, num(v, 'solarPowerW') / 8);
  root.traverse((o) => {
    if (o.name === 'pv_cell' && o instanceof THREE.Mesh
      && o.material instanceof THREE.MeshStandardMaterial) o.material.emissiveIntensity = glow;
  });
  // Nhãn U/I điểm làm việc trên hộp đấu dây đọc từ lõi.
  setBodyLabel(root, 'pv_op_label',
    pvOperatingLabelVi(num(v, 'solarVoltageV', 5), num(v, 'solarCurrentA')));
}
function applyWindState(root: THREE.Object3D, instance: SceneInstance): void {
  const v = visualOf(instance); if (!v) return;
  const yawGroup = root.getObjectByName('wind_yaw');
  if (yawGroup) yawGroup.rotation.y = (Math.min(90, Math.max(0, num(v, 'windYawDeg'))) * Math.PI) / 180;
  // Rotor quay theo ω GIẢ ĐỊNH của lõi (sàn 2 khi spinning, 0 khi
  // dừng); state cũ chưa có ω thì suy cùng công thức từ P.
  const omega = typeof v.windOmegaRadS === 'number'
    ? num(v, 'windOmegaRadS')
    : v.windSpinning ? Math.min(14, 2 + num(v, 'windPowerW') * 2) : 0;
  spin(root, 'rotor', omega);
  setBodyLabel(root, 'wtb_cos_label', wtbCosLabelVi(num(v, 'windCosTheta', 1)));
  // Đợt A2: nhãn v trên quạt động theo lõi; cánh quạt + cốc đo gió
  // quay theo v (tốc độ hình GIẢ ĐỊNH hiển thị, v=0 đứng yên).
  const windMps = Math.min(15, Math.max(0, num(v, 'windSpeedMps', 5)));
  setBodyLabel(root, 'wtb_fan_label', wtbFanLabelVi(windMps));
  spin(root, 'wind_fan_head', windMps * 1.6);
  const cups = root.getObjectByName('anemometer_cups');
  if (cups && windMps > 0) {
    const now = Date.now();
    const last = (cups.userData.spinLastMs as number | undefined) ?? now;
    cups.userData.spinLastMs = now;
    const dtS = (now - last) / 1000;
    if (dtS <= 0.25) cups.rotation.y += windMps * 1.2 * Math.min(0.1, dtS);
  }
}
function applyHydroState(root: THREE.Object3D, instance: SceneInstance): void {
  const v = visualOf(instance); if (!v) return;
  // ω bánh công tác GIẢ ĐỊNH của lõi; state cũ suy cùng công thức từ P.
  const omega = typeof v.hydroOmegaRadS === 'number'
    ? num(v, 'hydroOmegaRadS') : Math.min(12, num(v, 'hydroPowerW') * 10);
  spin(root, 'runner', omega);
  // Tay van vặn theo mức mở thật 0–100% của lõi (đợt A3).
  const fraction = typeof v.hydroValveFraction === 'number'
    ? Math.min(1, Math.max(0, num(v, 'hydroValveFraction')))
    : v.hydroValveOpen ? 1 : 0;
  const valve = root.getObjectByName('valve_wheel');
  if (valve) valve.rotation.z = (1 - fraction) * 1.2;
  const water = root.getObjectByName('tank_water');
  if (water) {
    const h = Math.min(1, Math.max(0.02, num(v, 'hydroHeadM', 0.5)));
    water.scale.y = h;
    water.position.y = 0.2 + 0.04 * h; // đáy bình cố định, mực dâng theo H
  }
  // Nhãn H + mức mở van % động theo lõi.
  setBodyLabel(root, 'htb_tank_label',
    htbTankLabelVi(num(v, 'hydroHeadM', 0.5), fraction));
}
function applyTimelineState(root: THREE.Object3D, instance: SceneInstance): void {
  const v = visualOf(instance); if (!v || typeof v.timelineFraction !== 'number') return;
  const cursor = root.getObjectByName('timeline_cursor');
  const L = 0.9; // khớp buildTimeline
  if (cursor) cursor.position.x = -L / 2 + Math.min(1, Math.max(0, num(v, 'timelineFraction'))) * L;
}

/**
 * Chuyển động liên tục Bài 15/17 (P1 còn lại, kiểm định làn D 27/12):
 * vòng render on-demand chỉ giữ khung khi lõi báo thật đang chuyển động
 * — rotor tuabin gió đang quay, bánh công tác thủy có P > 0 (đóng van
 * lõi trả P = 0), cặp LED luân phiên AC tần số thấp. Ngoài các ca đó
 * trả false để render dừng hẳn, máy yếu không tốn khung. Thiết bị ẩn
 * hoặc trên kệ cũng không bước khung.
 */
export function coreMotionNeedsFrame(
  instance: SceneInstance,
  archetype: ProceduralArchetype | undefined,
): boolean {
  if (!instance.visible || instance.instanceState.attachmentSlot === 'shelf') return false;
  const v = visualOf(instance);
  if (!v) return false;
  switch (archetype) {
    case 'wind-turbine':
      // Rotor quay hoặc quạt tạo gió đang chạy (v > 0) đều là chuyển
      // động thật cần khung; v = 0 và rotor dừng thì render dừng hẳn.
      return v.windSpinning === true || num(v, 'windSpeedMps') > 0;
    case 'hydro-turbine':
      return num(v, 'hydroPowerW') > 0;
    case 'anti-parallel-led-pair':
      return v.ledAlternating === true && num(v, 'ledA') > 0.01 && num(v, 'ledB') > 0.01;
    default:
      return false;
  }
}

/**
 * Bước một khung chuyển động liên tục; trả true nếu cần khung tiếp.
 * LabViewport3D gọi trong vòng render (cùng chỗ photogateStepFrame) và
 * gán needsMoreFrames theo kết quả — khung tiếp vẫn qua khóa fps máy yếu.
 */
export function stepCoreMotionFrame(
  root: THREE.Object3D,
  instance: SceneInstance,
  archetype: ProceduralArchetype | undefined,
): boolean {
  if (!coreMotionNeedsFrame(instance, archetype)) return false;
  if (archetype === 'wind-turbine') applyWindState(root, instance);
  else if (archetype === 'hydro-turbine') applyHydroState(root, instance);
  else applyLedPairState(root, instance);
  return true;
}

export function registerAcRenewableTimelineBuilders(): void {
  registerProceduralBuilder('transformer-model', { build: (root) => buildTransformer(root), applyState: applyTransformerState });
  registerProceduralBuilder('ac-power-supply', { build: (root) => buildAcSupply(root), applyState: applyAcSupplyState });
  registerProceduralBuilder('anti-parallel-led-pair', { build: (root) => buildLedPair(root), applyState: applyLedPairState });
  registerProceduralBuilder('transmission-line-model', { build: (root) => buildTransmission(root), applyState: applyTransmissionState });
  registerProceduralBuilder('solar-panel', { build: (root) => buildSolarPanel(root), applyState: applySolarState });
  registerProceduralBuilder('wind-turbine', { build: (root) => buildWindTurbine(root), applyState: applyWindState });
  registerProceduralBuilder('hydro-turbine', { build: (root) => buildHydroTurbine(root), applyState: applyHydroState });
  registerProceduralBuilder('life-timeline', { build: (root) => buildTimeline(root), applyState: applyTimelineState });
}
