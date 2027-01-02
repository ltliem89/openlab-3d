/**
 * Vòng sửa thiết bị 2 (27/12/2026) — model riêng STR-0001 máy khuấy từ
 * gia nhiệt và PHM-0001 máy đo pH, hết mượn hình cân/đồng hồ vạn năng.
 * Chunk lazy như photogateModels: LabViewport3D đăng ký builder.
 * Bộ phận theo thiết bị thật trường học: STR thân máy + mâm gốm Ø135 mm
 * + 2 núm (tốc độ/nhiệt) + LED HOT + cá từ PTFE; PHM thân máy để bàn
 * nghiêng + LCD pH/°C + phím CAL/MODE/HOLD + trụ đỡ + điện cực thủy
 * tinh Ag/AgCl có bầu nhạy và cáp nối. ≤3 nhãn chữ trên mỗi máy.
 */
import * as THREE from 'three';
import type { SceneInstance } from '../domain/types';
import { addContactShadow } from './ProceduralLabModels';
import { registerProceduralBuilder } from './proceduralBuilderRegistry';

function labelSprite(text: string, scale = 0.055): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.beginPath(); ctx.roundRect(4, 8, 248, 48, 12); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "Inter", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(scale, scale / 4, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function lcdTexture(line1: string, line2: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0b1f16'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(line1, 128, 58);
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText(line2, 128, 102);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function setLcd(root: THREE.Object3D, key: string, line1: string, line2: string): void {
  const lcd = root.getObjectByName('scale_display') as THREE.Mesh | undefined;
  if (!lcd || !(lcd.material instanceof THREE.MeshBasicMaterial)) return;
  if (lcd.userData.lastKey === key) return;
  lcd.userData.lastKey = key;
  const next = lcdTexture(line1, line2);
  if (lcd.material.map) lcd.material.map.dispose();
  lcd.material.map = next;
  lcd.material.needsUpdate = true;
}

const mat = (color: number, roughness = 0.45, metalness = 0.25) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function buildStirrer(root: THREE.Group): void {
  addContactShadow(root, 0.09, 0.10);
  const body = new THREE.Group(); body.name = 'body';
  // Thân máy đúc, mặt trước vát chứa núm + LCD (150×170 mm mặt bằng).
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.150, 0.075, 0.170), mat(0xe2e8f0, 0.35, 0.2));
  housing.position.y = 0.0375; housing.castShadow = true; housing.receiveShadow = true;
  body.add(housing);
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.052, 0.010), mat(0x1e293b, 0.4, 0.3));
  frontPanel.position.set(0, 0.036, 0.086); frontPanel.rotation.x = -0.18;
  body.add(frontPanel);
  // Mâm gốm Ceramic trắng Ø135 mm trên mặt máy.
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.0675, 0.0675, 0.008, 40), mat(0xf8fafc, 0.25, 0.05));
  plate.name = 'pan_plate'; plate.position.set(0, 0.079, -0.012); plate.castShadow = true;
  body.add(plate);
  const plateRing = new THREE.Mesh(new THREE.TorusGeometry(0.0675, 0.0022, 10, 48).rotateX(Math.PI / 2), mat(0x64748b, 0.35, 0.7));
  plateRing.position.copy(plate.position);
  body.add(plateRing);
  // Cá từ PTFE trắng nằm trên mâm (quay khi khuấy — applyState).
  const stirBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.022, 4, 12).rotateZ(Math.PI / 2), mat(0xffffff, 0.3, 0));
  stirBar.name = 'stir_bar'; stirBar.position.set(0, 0.087, -0.012);
  body.add(stirBar);
  // Hai núm xoay thật: tốc độ khuấy (trái) + nhiệt độ mâm (phải).
  const knobGeo = new THREE.CylinderGeometry(0.013, 0.014, 0.016, 24).rotateX(Math.PI / 2);
  const speedKnob = new THREE.Mesh(knobGeo, mat(0x0f172a, 0.5, 0.2));
  speedKnob.name = 'speed_knob'; speedKnob.position.set(-0.045, 0.030, 0.096);
  body.add(speedKnob);
  const tempKnob = new THREE.Mesh(knobGeo, mat(0x7f1d1d, 0.5, 0.2));
  tempKnob.name = 'temp_knob'; tempKnob.position.set(0.045, 0.030, 0.096);
  body.add(tempKnob);
  // LCD rpm/°C giữa mặt trước + LED HOT.
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.026),
    new THREE.MeshBasicMaterial({ map: lcdTexture('0 rpm', '25 °C') }));
  lcd.name = 'scale_display'; lcd.position.set(0, 0.056, 0.0925); lcd.rotation.x = -0.18;
  body.add(lcd);
  const hotLed = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 0.05 }));
  hotLed.name = 'hot_led'; hotLed.position.set(0.062, 0.056, 0.092);
  body.add(hotLed);
  // Chân đế cao su 4 góc.
  for (const [x, z] of [[-0.062, -0.072], [0.062, -0.072], [-0.062, 0.072], [0.062, 0.072]] as const) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.010, 0.006, 16), mat(0x111827, 0.8, 0));
    foot.position.set(x, 0.003, z);
    body.add(foot);
  }
  const label = labelSprite('Khuấy từ · gia nhiệt', 0.085);
  label.position.set(0, 0.125, -0.012);
  body.add(label);
  root.add(body);
}

function applyStirrerState(root: THREE.Object3D, instance: SceneInstance): void {
  const rpmRaw = instance.instanceState.multimeterValue;
  const rpm = typeof rpmRaw === 'number' && Number.isFinite(rpmRaw)
    ? Math.min(1500, Math.max(0, rpmRaw)) : 0;
  const tempC = typeof instance.instanceState.temperatureC === 'number'
    ? instance.instanceState.temperatureC : 25;
  setLcd(root, `${rpm}|${tempC}`, `${Math.round(rpm)} rpm`, `${Math.round(tempC)} °C`);
  const bar = root.getObjectByName('stir_bar');
  if (bar && rpm > 0) {
    // Cá từ quay theo tốc độ thật đặt (rad/s = rpm·2π/60), pha theo đồng hồ.
    bar.rotation.y = ((Date.now() / 1000) * rpm * Math.PI * 2 / 60) % (Math.PI * 2);
  }
  const speedKnob = root.getObjectByName('speed_knob');
  if (speedKnob) speedKnob.rotation.z = -2.35 + (rpm / 1500) * 4.7;
  const led = root.getObjectByName('hot_led') as THREE.Mesh | undefined;
  if (led && led.material instanceof THREE.MeshStandardMaterial) {
    led.material.emissiveIntensity = tempC > 50 ? 2.0 : 0.05;
  }
  const plate = root.getObjectByName('pan_plate') as THREE.Mesh | undefined;
  if (plate && plate.material instanceof THREE.MeshStandardMaterial) {
    plate.material.emissive = new THREE.Color(0x7c2d12);
    plate.material.emissiveIntensity = tempC > 50 ? Math.min(0.55, (tempC - 50) / 400) : 0;
  }
}

function buildPhMeter(root: THREE.Group): void {
  addContactShadow(root, 0.085, 0.075);
  const body = new THREE.Group(); body.name = 'body';
  // Thân máy để bàn mặt nghiêng (không phải đồng hồ cầm tay).
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.120, 0.055, 0.115), mat(0xf1f5f9, 0.35, 0.15));
  housing.position.y = 0.0275; housing.castShadow = true; housing.receiveShadow = true;
  body.add(housing);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.110, 0.008, 0.085), mat(0x164e63, 0.4, 0.2));
  face.position.set(0, 0.058, 0.006); face.rotation.x = -0.32;
  body.add(face);
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.031),
    new THREE.MeshBasicMaterial({ map: lcdTexture('--.-- pH', '25.0 °C') }));
  lcd.name = 'scale_display'; lcd.position.set(0, 0.0665, -0.006);
  lcd.rotation.set(-Math.PI / 2 + 0.32, 0, 0); // nghiêng theo mặt máy
  body.add(lcd);
  // Ba phím CAL / MODE / HOLD dưới LCD.
  ['CAL', 'MODE', 'HOLD'].forEach((name, i) => {
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.005, 0.014), mat(0x0f172a, 0.5, 0.2));
    key.name = `key_${name.toLowerCase()}`;
    key.position.set(-0.034 + i * 0.034, 0.058, 0.038);
    key.rotation.x = -0.32;
    body.add(key);
  });
  // Trụ đỡ điện cực bên phải + kẹp giữ.
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.010, 24), mat(0x334155, 0.45, 0.4));
  standBase.position.set(0.088, 0.005, -0.010);
  body.add(standBase);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.190, 14), mat(0xcbd5e1, 0.2, 0.9));
  rod.name = 'electrode_stand'; rod.position.set(0.088, 0.100, -0.010);
  body.add(rod);
  const clampArm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.006, 0.008), mat(0x334155, 0.45, 0.4));
  clampArm.position.set(0.062, 0.168, -0.010);
  body.add(clampArm);
  // Điện cực thủy tinh: thân epoxy, bầu màng nhạy ở đầu dưới, cáp về máy.
  const electrode = new THREE.Group(); electrode.name = 'ph_electrode';
  electrode.position.set(0.038, 0, -0.010);
  const eBody = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.120, 18), mat(0x1d4ed8, 0.35, 0.1));
  eBody.position.y = 0.115;
  electrode.add(eBody);
  const eGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0035, 0.045, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.08, transmission: 0.65, transparent: true, opacity: 0.75 }));
  eGlass.position.y = 0.037;
  electrode.add(eGlass);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 16, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xfde68a, roughness: 0.1, transmission: 0.5, transparent: true, opacity: 0.85 }));
  bulb.name = 'electrode_bulb'; bulb.position.y = 0.013;
  electrode.add(bulb);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.016, 18), mat(0x111827, 0.6, 0.1));
  cap.position.y = 0.182;
  electrode.add(cap);
  body.add(electrode);
  // Cáp điện cực (đường cong từ đầu điện cực về sau máy).
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.038, 0.190, -0.010),
    new THREE.Vector3(0.075, 0.205, -0.045),
    new THREE.Vector3(0.040, 0.120, -0.075),
    new THREE.Vector3(0.020, 0.045, -0.058),
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 24, 0.0018, 8), mat(0x111827, 0.7, 0));
  cable.name = 'electrode_cable';
  body.add(cable);
  const label = labelSprite('Máy đo pH', 0.06);
  label.position.set(0, 0.105, 0.045);
  body.add(label);
  const eLabel = labelSprite('Điện cực thủy tinh', 0.075);
  eLabel.position.set(0.038, 0.215, -0.010);
  body.add(eLabel);
  root.add(body);
}

function applyPhState(root: THREE.Object3D, instance: SceneInstance): void {
  const mode = instance.instanceState.multimeterMode as unknown as string;
  const v = instance.instanceState.multimeterValue;
  const tempC = typeof instance.instanceState.temperatureC === 'number'
    ? instance.instanceState.temperatureC : 25;
  const shown = mode === 'pH' && typeof v === 'number' && Number.isFinite(v)
    ? `${Math.min(14, Math.max(0, v)).toFixed(2)} pH` : '--.-- pH';
  setLcd(root, `${shown}|${tempC}`, shown, `${tempC.toFixed(1)} °C`);
}

export function registerStirrerPhBuilders(): void {
  registerProceduralBuilder('magnetic-stirrer', {
    build: (root) => buildStirrer(root),
    applyState: applyStirrerState,
  });
  registerProceduralBuilder('ph-meter', {
    build: (root) => buildPhMeter(root),
    applyState: applyPhState,
  });
}
