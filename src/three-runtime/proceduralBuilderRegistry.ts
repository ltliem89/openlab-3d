/**
 * Vòng 75 (B2) — Registry builder procedural đăng ký từ chunk lazy.
 *
 * ProceduralLabModels nằm trong chunk chính (App import AssetLoader),
 * nên case model mới viết thẳng vào switch sẽ cộng vào chunk chính.
 * Builder đăng ký tại đây từ module lazy (LabViewport3D) giữ mã model
 * ở chunk lazy; switch chính chỉ tra registry ở nhánh default.
 * Mọi đường dựng prototype (loadInstanceMesh) đều ở phía viewport,
 * chạy sau khi chunk lazy đã đăng ký builder.
 */
import type * as THREE from 'three';
import type { AssetDefinition, ProceduralArchetype, SceneInstance } from '../domain/types';

export interface ProceduralBuilderEntry {
  build: (
    root: THREE.Group,
    asset: AssetDefinition,
    isSoftwareGl: boolean,
    gravityMps2: number,
  ) => void;
  applyState?: (
    instanceRoot: THREE.Object3D,
    instance: SceneInstance,
    asset: AssetDefinition,
  ) => void;
}

const registry = new Map<ProceduralArchetype, ProceduralBuilderEntry>();

export function registerProceduralBuilder(
  archetype: ProceduralArchetype,
  entry: ProceduralBuilderEntry,
): void {
  registry.set(archetype, entry);
}

export function getProceduralBuilder(
  archetype: ProceduralArchetype,
): ProceduralBuilderEntry | undefined {
  return registry.get(archetype);
}
