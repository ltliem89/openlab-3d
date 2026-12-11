import {
  AssetDefinition,
  EquipmentCategoryId,
  EquipmentKit,
  ExperimentDefinition,
  LabEnvironment,
  LabScene,
  ScienceSubject,
  VerificationStatus,
} from '../domain/types';
import {
  INITIAL_DEMO_SCENE,
} from '../data/mockCatalog';
// Vòng 9 (3): đo thời gian tải catalogMeta ở lần sơn đầu.
import { recordLoadTiming } from '../three-runtime/perfStats';

// Vòng 8 (A7 phương án 1): metadata kit + thí nghiệm (~34 KB) KHÔNG import tĩnh
// nữa — chỉ tải bằng dynamic import sau khi App đã render xong bench, để chunk
// chính nhẹ hơn. Trước khi meta nạp xong, kit/experiment repository trả về
// danh sách rỗng / null; App dùng FALLBACK_EXPERIMENT cho tới lúc đó.
interface CatalogMeta {
  MOCK_EQUIPMENT_KITS: EquipmentKit[];
  MOCK_EXPERIMENTS: ExperimentDefinition[];
}

let catalogMetaCache: CatalogMeta | null = null;
let catalogMetaPromise: Promise<CatalogMeta> | null = null;

export function loadCatalogMeta(): Promise<CatalogMeta> {
  if (catalogMetaCache) return Promise.resolve(catalogMetaCache);
  if (!catalogMetaPromise) {
    const start = performance.now();
    catalogMetaPromise = import('../data/catalogMeta').then((m) => {
      catalogMetaCache = {
        MOCK_EQUIPMENT_KITS: m.MOCK_EQUIPMENT_KITS,
        MOCK_EXPERIMENTS: m.MOCK_EXPERIMENTS,
      };
      // Vòng 9 (3): đo thời gian tải thật (hiện trong PerfHud ?perf=1).
      recordLoadTiming('catalogMeta', performance.now() - start);
      return catalogMetaCache;
    });
  }
  return catalogMetaPromise;
}

/**
 * Vòng 9 (3): reset promise để thử lại sau khi dynamic import lỗi (cache vẫn
 * null vì chưa tải thành công lần nào).
 */
export function resetCatalogMetaForRetry(): void {
  catalogMetaPromise = null;
}

export function isCatalogMetaLoaded(): boolean {
  return catalogMetaCache !== null;
}

// Vòng (b) tách catalog sang lazy: MOCK_EQUIPMENT_ASSETS (53 asset) +
// MOCK_LAB_ENVIRONMENTS (6 môi trường) không còn import tĩnh nữa — nạp bằng
// dynamic import sau mount, đúng mẫu loadCatalogMeta Vòng 8. Trước khi nạp
// xong, equipment/environment repository trả rỗng/null (không bịa dữ liệu
// fallback); cảnh demo INITIAL_DEMO_SCENE vẫn đồng bộ từ mockCatalog.
interface CatalogAssets {
  MOCK_EQUIPMENT_ASSETS: AssetDefinition[];
  MOCK_LAB_ENVIRONMENTS: LabEnvironment[];
}

let catalogAssetsCache: CatalogAssets | null = null;
let catalogAssetsPromise: Promise<CatalogAssets> | null = null;

export function loadCatalogAssets(): Promise<CatalogAssets> {
  if (catalogAssetsCache) return Promise.resolve(catalogAssetsCache);
  if (!catalogAssetsPromise) {
    const start = performance.now();
    catalogAssetsPromise = import('../data/catalogAssets').then((m) => {
      catalogAssetsCache = {
        MOCK_EQUIPMENT_ASSETS: m.MOCK_EQUIPMENT_ASSETS,
        MOCK_LAB_ENVIRONMENTS: m.MOCK_LAB_ENVIRONMENTS,
      };
      // Vòng (b): đo thời gian tải thật (hiện trong PerfHud ?perf=1).
      recordLoadTiming('catalogAssets', performance.now() - start);
      return catalogAssetsCache;
    });
  }
  return catalogAssetsPromise;
}

/**
 * Vòng (b): reset promise để thử lại sau khi dynamic import lỗi (cache vẫn
 * null vì chưa tải thành công lần nào).
 */
export function resetCatalogAssetsForRetry(): void {
  catalogAssetsPromise = null;
}

export function isCatalogAssetsLoaded(): boolean {
  return catalogAssetsCache !== null;
}
import { htmlEquipmentModuleRegistry } from '../three-runtime/HtmlEquipmentModuleRegistry';

export interface EquipmentQuery {
  search?: string;
  subject?: ScienceSubject | 'all';
  category?: EquipmentCategoryId | 'all';
  verificationStatus?: VerificationStatus | 'all';
  format?: 'all' | 'GLB' | 'glTF' | 'PROCEDURAL_PBR';
}

export interface CategoryMeta {
  id: EquipmentCategoryId | 'all';
  /**
   * Vòng 9 (2b): nhãn danh mục KHÔNG hard-code trong repo nữa — key i18n
   * side.cat.* (cùng 1 nguồn với REFERENCE_CATEGORIES của sidebar, Vòng 8).
   * UI dịch lúc hiển thị: t(cat.key). Nhãn dài cũ ("Quang học — Khúc xạ &
   * Thấu kính (Chương II)") được rút gọn về nhãn ngắn side.cat.* — thông tin
   * chương vẫn có trong tên kit/bài thí nghiệm.
   */
  key: string;
}

export interface EquipmentRepository {
  list(query?: EquipmentQuery): AssetDefinition[];
  getById(assetId: string, version?: string): AssetDefinition | null;
  listCategories(): CategoryMeta[];
}

export interface KitRepository {
  list(): EquipmentKit[];
  getById(kitId: string): EquipmentKit | null;
}

export interface EnvironmentRepository {
  list(): LabEnvironment[];
  getById(environmentId: string): LabEnvironment | null;
}

export interface ExperimentRepository {
  list(): ExperimentDefinition[];
  getById(experimentId: string): ExperimentDefinition | null;
}

export interface SceneRepository {
  getInitialScene(): LabScene;
  cloneInitialScene(): LabScene;
}

const CATEGORIES: CategoryMeta[] = [
  { id: 'all', key: 'side.cat.allCategories' },
  { id: 'optical-equipment', key: 'side.cat.optical' },
  { id: 'electrical-equipment', key: 'side.cat.electrical' },
  { id: 'chemical-apparatus', key: 'side.cat.chemical' },
  { id: 'biology-microscopy', key: 'side.cat.biology' },
  { id: 'mass-measurement', key: 'side.cat.mass' },
  { id: 'volume-measurement', key: 'side.cat.volume' },
  { id: 'force-measurement', key: 'side.cat.force' },
  { id: 'length-measurement', key: 'side.cat.length' },
  { id: 'laboratory-glassware', key: 'side.cat.glassware' },
  { id: 'thermal-equipment', key: 'side.cat.thermal' },
  { id: 'solid-specimens', key: 'side.cat.solid' },
  { id: 'hollow-specimens', key: 'side.cat.hollow' },
  { id: 'support-hardware', key: 'side.cat.support' },
];

class MockEquipmentRepositoryImpl implements EquipmentRepository {
  private getAllAssets(): AssetDefinition[] {
    const customAssets = htmlEquipmentModuleRegistry.listRegisteredAssets();
    const customIds = new Set(customAssets.map((a) => a.assetId));
    const baseAssets = (catalogAssetsCache?.MOCK_EQUIPMENT_ASSETS ?? []).filter(
      (a) => !customIds.has(a.assetId),
    ).map((a) => htmlEquipmentModuleRegistry.getAssetOverride(a.assetId) ?? a);
    return [...customAssets, ...baseAssets];
  }

  list(query?: EquipmentQuery): AssetDefinition[] {
    const allAssets = this.getAllAssets();
    if (!query) return [...allAssets];

    return allAssets.filter((asset) => {
      if (query.subject && query.subject !== 'all' && asset.subject !== query.subject) {
        return false;
      }
      if (
        query.category &&
        query.category !== 'all' &&
        asset.category !== query.category &&
        !asset.categoryIds.includes(query.category)
      ) {
        return false;
      }
      if (
        query.verificationStatus &&
        query.verificationStatus !== 'all' &&
        asset.validation.metrologyStatus !== query.verificationStatus &&
        asset.validation.geometryStatus !== query.verificationStatus
      ) {
        return false;
      }
      if (
        query.format &&
        query.format !== 'all' &&
        asset.geometry.modelFormat !== query.format
      ) {
        return false;
      }
      if (query.search && query.search.trim() !== '') {
        const q = query.search.trim().toLowerCase();
        const inNameVi = asset.name.vi.toLowerCase().includes(q);
        const inNameEn = asset.name.en.toLowerCase().includes(q);
        const inId = asset.assetId.toLowerCase().includes(q);
        const inTags = asset.tags.some((t) => t.toLowerCase().includes(q));
        const inTextbook =
          asset.textbookRef?.lesson.toLowerCase().includes(q) ||
          asset.textbookRef?.chapter.toLowerCase().includes(q) ||
          asset.textbookRef?.standardFunction.toLowerCase().includes(q);
        if (!inNameVi && !inNameEn && !inId && !inTags && !inTextbook) {
          return false;
        }
      }
      return true;
    });
  }

  getById(assetId: string, version?: string): AssetDefinition | null {
    const allAssets = this.getAllAssets();
    const found = allAssets.find(
      (a) => a.assetId === assetId && (!version || a.assetVersion === version),
    );
    return found ?? allAssets.find((a) => a.assetId === assetId) ?? null;
  }

  listCategories(): CategoryMeta[] {
    return CATEGORIES;
  }
}

class MockKitRepositoryImpl implements KitRepository {
  list(): EquipmentKit[] {
    return catalogMetaCache ? [...catalogMetaCache.MOCK_EQUIPMENT_KITS] : [];
  }
  getById(kitId: string): EquipmentKit | null {
    return (
      catalogMetaCache?.MOCK_EQUIPMENT_KITS.find((k) => k.kitId === kitId) ??
      null
    );
  }
}

class MockEnvironmentRepositoryImpl implements EnvironmentRepository {
  list(): LabEnvironment[] {
    return catalogAssetsCache ? [...catalogAssetsCache.MOCK_LAB_ENVIRONMENTS] : [];
  }
  getById(environmentId: string): LabEnvironment | null {
    return (
      catalogAssetsCache?.MOCK_LAB_ENVIRONMENTS.find(
        (e) => e.environmentId === environmentId,
      ) ?? null
    );
  }
}

class MockExperimentRepositoryImpl implements ExperimentRepository {
  list(): ExperimentDefinition[] {
    return catalogMetaCache ? [...catalogMetaCache.MOCK_EXPERIMENTS] : [];
  }
  getById(experimentId: string): ExperimentDefinition | null {
    return (
      catalogMetaCache?.MOCK_EXPERIMENTS.find(
        (e) => e.experimentId === experimentId,
      ) ?? null
    );
  }
}

class MockSceneRepositoryImpl implements SceneRepository {
  getInitialScene(): LabScene {
    return this.cloneInitialScene();
  }
  cloneInitialScene(): LabScene {
    return JSON.parse(JSON.stringify(INITIAL_DEMO_SCENE)) as LabScene;
  }
}

export const equipmentRepository: EquipmentRepository = new MockEquipmentRepositoryImpl();
export const kitRepository: KitRepository = new MockKitRepositoryImpl();
export const environmentRepository: EnvironmentRepository = new MockEnvironmentRepositoryImpl();
export const experimentRepository: ExperimentRepository = new MockExperimentRepositoryImpl();
export const sceneRepository: SceneRepository = new MockSceneRepositoryImpl();
