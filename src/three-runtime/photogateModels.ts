/**
 * Vòng 75 (B2) — Model procedural photogate P1 (máng nghiêng + cổng quang).
 * Nằm ở chunk lazy: LabViewport3D import + đăng ký builder vào
 * proceduralBuilderRegistry lúc khởi tạo module; ProceduralLabModels
 * (chunk chính) chỉ tra registry ở nhánh default.
 */
import * as THREE from 'three';
import type { AssetDefinition, SceneInstance } from '../domain/types';
import { addContactShadow } from './ProceduralLabModels';
import { registerProceduralBuilder } from './proceduralBuilderRegistry';
import {
  PHOTOGATE_ANGLE_RAD,
  PHOTOGATE_BALL_RADIUS_M,
  PHOTOGATE_NOTCH_A_X_M,
  PHOTOGATE_NOTCH_B_X_M,
  PHOTOGATE_RELEASE_X_M,
  PHOTOGATE_STOP_X_M,
  photogateSurfaceYM,
} from './photogateRun';

// Vòng 75 (B2): LCD cổng quang B hiện Δt 3 chữ số thập phân (hàm riêng,
// không sửa createStopwatchDisplayTexture vốn khóa 1 chữ số thập phân).
// null = chưa có Δt của lượt hiện tại.
function createPhotogateDisplayTexture(deltaTS: number | null): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cbd5c0';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 15px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Δt', 18, 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.fillText('sim 1 ms', 238, 24);

  const shown =
    deltaTS !== null && Number.isFinite(deltaTS) && deltaTS >= 0
      ? `${deltaTS.toFixed(3)} s`
      : '--.--- s';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 48px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shown, 128, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildInclinedTrack(root: THREE.Group): void {
  // Vòng 75 (B2): máng nghiêng 1,00 m, θ = 8°, khấc A/B cách nhau
  // 0,50 m; tọa độ cục bộ gốc tâm máng, đầu cao −X. Hình dạng theo
  // SGK, chưa đối chiếu ảnh thật.
  addContactShadow(root, 0.52, 0.08);
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'body';
  const aluMat = new THREE.MeshStandardMaterial({
    color: 0xb6c2cc,
    roughness: 0.35,
    metalness: 0.6,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.55,
    metalness: 0.3,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
    metalness: 0.2,
  });

  // Chân đế nêm: tiết diện tam giác theo mặt nghiêng (đỉnh dưới mặt máng 8 mm).
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-0.5, 0);
  wedgeShape.lineTo(0.5, 0);
  wedgeShape.lineTo(0.5, photogateSurfaceYM(0.5) - 0.008);
  wedgeShape.lineTo(-0.5, photogateSurfaceYM(-0.5) - 0.008);
  wedgeShape.closePath();
  const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: 0.1,
    bevelEnabled: false,
  });
  wedgeGeo.translate(0, 0, -0.05);
  const wedge = new THREE.Mesh(wedgeGeo, darkMat);
  wedge.castShadow = true;
  wedge.receiveShadow = true;
  bodyGroup.add(wedge);

  // Mặt máng: mặt trên trùng photogateSurfaceYM(x).
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.008, 0.1), aluMat);
  plate.position.set(0, photogateSurfaceYM(0) - 0.004, 0);
  plate.rotation.z = -PHOTOGATE_ANGLE_RAD;
  plate.castShadow = true;
  plate.receiveShadow = true;
  bodyGroup.add(plate);

  // Thanh chắn biên dọc 2 mép máng.
  for (const sideZ of [-0.053, 0.053]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.014, 0.006), darkMat);
    rail.position.set(0, photogateSurfaceYM(0) + 0.003, sideZ);
    rail.rotation.z = -PHOTOGATE_ANGLE_RAD;
    rail.castShadow = true;
    bodyGroup.add(rail);
  }

  // Vạch chia mỗi 0,05 m; vạch tại khấc A/B dài + màu nhấn.
  const tickMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.6,
    metalness: 0.05,
  });
  for (let i = 0; i <= 20; i += 1) {
    const x = -0.5 + i * 0.05;
    const isNotch =
      Math.abs(x - PHOTOGATE_NOTCH_A_X_M) < 1e-9 ||
      Math.abs(x - PHOTOGATE_NOTCH_B_X_M) < 1e-9;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(0.002, 0.0012, isNotch ? 0.07 : 0.03),
      isNotch ? accentMat : tickMat,
    );
    tick.position.set(x, photogateSurfaceYM(x) + 0.0006, isNotch ? 0 : -0.035);
    tick.rotation.z = -PHOTOGATE_ANGLE_RAD;
    bodyGroup.add(tick);
  }

  // Ngoàm khấc A/B hai bên máng (điểm định vị cổng quang).
  for (const notchX of [PHOTOGATE_NOTCH_A_X_M, PHOTOGATE_NOTCH_B_X_M]) {
    for (const sideZ of [-0.056, 0.056]) {
      const bracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.016, 0.008),
        accentMat,
      );
      bracket.position.set(notchX, photogateSurfaceYM(notchX) + 0.008, sideZ);
      bracket.rotation.z = -PHOTOGATE_ANGLE_RAD;
      bracket.castShadow = true;
      bodyGroup.add(bracket);
    }
  }

  // Gờ giữ bi tại điểm thả + chốt gạt (tap ở B5).
  const holdLip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.1), darkMat);
  const holdLipX = PHOTOGATE_RELEASE_X_M + PHOTOGATE_BALL_RADIUS_M + 0.003;
  holdLip.position.set(holdLipX, photogateSurfaceYM(holdLipX) + 0.005, 0);
  holdLip.rotation.z = -PHOTOGATE_ANGLE_RAD;
  bodyGroup.add(holdLip);
  const releasePin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.03, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.4 }),
  );
  releasePin.name = 'release_pin';
  releasePin.rotation.x = Math.PI / 2;
  releasePin.position.set(holdLipX, photogateSurfaceYM(holdLipX) + 0.012, 0.065);
  bodyGroup.add(releasePin);

  // Gờ chặn + đệm mềm cuối máng (mặt đệm tại PHOTOGATE_STOP_X_M).
  const stopBlock = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.1), darkMat);
  stopBlock.position.set(
    PHOTOGATE_STOP_X_M + 0.014,
    photogateSurfaceYM(PHOTOGATE_STOP_X_M) + 0.0175,
    0,
  );
  stopBlock.castShadow = true;
  bodyGroup.add(stopBlock);
  const stopPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.025, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 }),
  );
  stopPad.position.set(
    PHOTOGATE_STOP_X_M + 0.004,
    photogateSurfaceYM(PHOTOGATE_STOP_X_M) + 0.0125,
    0,
  );
  bodyGroup.add(stopPad);

  root.add(bodyGroup);
}

function buildPhotogateSensor(root: THREE.Group, asset: AssetDefinition): void {
  // Vòng 75 (B2): khung chữ U kẹp ngang máng; tia cao ngang tâm bi;
  // LCD chỉ trên cổng B (PHO-0002), cổng A chỉ LED.
  addContactShadow(root, 0.035, 0.075);
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'body';
  const absMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.2,
  });

  for (const sideZ of [-0.062, 0.062]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.084, 0.012), absMat);
    post.position.set(0, 0.042, sideZ);
    post.castShadow = true;
    bodyGroup.add(post);
    const eye = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.01, 12),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.3,
        metalness: 0.5,
      }),
    );
    eye.rotation.x = Math.PI / 2;
    eye.position.set(0, PHOTOGATE_BALL_RADIUS_M, sideZ > 0 ? 0.054 : -0.054);
    bodyGroup.add(eye);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.136), absMat);
  topBar.position.set(0, 0.084, 0);
  topBar.castShadow = true;
  bodyGroup.add(topBar);

  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(0.002, 0.002, 0.1),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.4,
    }),
  );
  beam.name = 'beam';
  beam.position.set(0, PHOTOGATE_BALL_RADIUS_M, 0);
  bodyGroup.add(beam);

  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.0045, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xef4444,
      emissiveIntensity: 0.15,
      roughness: 0.4,
    }),
  );
  led.name = 'led';
  led.position.set(0, 0.078, 0.069);
  bodyGroup.add(led);

  if (asset.assetId === 'OL3D-EQP-PHO-0002') {
    const lcdFrame = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.025, 0.004), absMat);
    lcdFrame.position.set(0, 0.084, 0.066);
    bodyGroup.add(lcdFrame);
    const lcdMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.042, 0.021),
      new THREE.MeshBasicMaterial({ map: createPhotogateDisplayTexture(null) }),
    );
    lcdMesh.name = 'scale_display';
    lcdMesh.position.set(0, 0.084, 0.0685);
    root.add(lcdMesh);
    // Nút reset đồng hồ trên xà trên (tap tay V61 / nhấp chuột — B5).
    const resetBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, 0.006, 14),
      new THREE.MeshStandardMaterial({ color: 0xb33939, roughness: 0.4 }),
    );
    resetBtn.name = 'reset_button';
    resetBtn.position.set(0.055, 0.094, 0);
    bodyGroup.add(resetBtn);
  }

  root.add(bodyGroup);
}

function applyPhotogateState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  asset: AssetDefinition,
): void {

const gateId = asset.assetId === 'OL3D-EQP-PHO-0002' ? 'B' : 'A';
const led = instanceRoot.getObjectByName('led') as THREE.Mesh | undefined;
if (led && led.material instanceof THREE.MeshStandardMaterial) {
  const broke =
    instance.instanceState.photogateBreakTimeS?.[gateId] !== undefined;
  const untilMs = instance.instanceState.photogateLedUntilMs ?? 0;
  const nowMs = Date.now();
  led.material.emissiveIntensity = broke
    ? nowMs < untilMs
      ? Math.floor(nowMs / 180) % 2 === 0
        ? 2.2
        : 0.3
      : 0.9
    : 0.15;
}
if (gateId === 'B') {
  const deltaTS = instance.instanceState.photogateDeltaTS;
  const key =
    deltaTS === undefined || !Number.isFinite(deltaTS) ? 'none' : deltaTS.toFixed(3);
  const lcd = instanceRoot.getObjectByName('scale_display') as THREE.Mesh | undefined;
  if (
    lcd &&
    lcd.material instanceof THREE.MeshBasicMaterial &&
    lcd.userData.lastKey !== key
  ) {
    lcd.userData.lastKey = key;
    const nextTex = createPhotogateDisplayTexture(key === 'none' ? null : deltaTS!);
    if (lcd.material.map) lcd.material.map.dispose();
    lcd.material.map = nextTex;
    lcd.material.needsUpdate = true;
  }
}
}

export function registerPhotogateBuilders(): void {
  registerProceduralBuilder('inclined-track', {
    build: (root) => buildInclinedTrack(root),
  });
  registerProceduralBuilder('photogate-sensor', {
    build: (root, asset) => buildPhotogateSensor(root, asset),
    applyState: applyPhotogateState,
  });
}
