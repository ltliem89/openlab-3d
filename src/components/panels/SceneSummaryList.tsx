/**
 * Vòng 7 (B) — Mô tả cảnh cho trình đọc màn hình (WCAG 2.2 AA, tiêu chí 1.1.1).
 *
 * Canvas WebGL không có nội dung text nên trình đọc màn hình không "thấy" được
 * vật nào đang trên bàn. File này tách riêng phần logic thuần (định dạng dòng
 * tóm tắt) để kiểm định được bằng script mà không cần DOM/React, và component
 * danh sách nhìn thấy được (mỗi dòng là <button> chọn vật).
 *
 * Quy ước dòng tóm tắt (gốc giữa bàn, clamp Vòng 6: x ±115 cm, z ±43,5 cm):
 *   "Cân điện tử — khu cân, x = 12,0 cm, z = −5,0 cm, cao 0 cm"
 * - x, z đổi sang cm, 1 chữ số thập phân, dấu trừ dùng "−" (U+2212);
 * - cao y tính bằng cm, làm tròn tới cm nguyên;
 * - vật ẩn (visible: false) không liệt kê; vật khóa ghi thêm "(đã khóa)".
 */
import React, { useMemo } from 'react';
import { AssetDefinition, SceneInstance } from '../../domain/types';
import { formatViNumber } from '../../core-physics/measurementDisplay';
import { translate, useLanguage, type Lang } from '../../i18n/LanguageContext';

/** id vùng sr-only chứa tóm tắt cảnh (mount div trỏ tới qua aria-describedby). */
export const SCENE_SUMMARY_ID = 'ol3d-scene-summary';
/** id danh sách nhìn thấy được (nút toggle trỏ tới qua aria-controls). */
export const SCENE_SUMMARY_LIST_ID = 'ol3d-scene-summary-visible';
/** id live region duy nhất thông báo sự kiện rời rạc (aria-live="polite"). */
export const SCENE_LIVE_REGION_ID = 'ol3d-scene-live';

export const SCENE_ZONE_LABELS: Record<SceneInstance['parentZone'], string> = {
  'bench-main': 'bàn chính',
  'bench-scale': 'khu cân',
  'bench-glassware': 'khu thủy tinh',
  'retort-holder': 'giá đỡ',
};

/** Khoa dich nhan khu vuc theo parentZone (fallback 'bench-main' = ban chinh). */
const SCENE_ZONE_KEYS: Record<SceneInstance['parentZone'], string> = {
  'bench-main': 'scene.zone.benchMain',
  'bench-scale': 'scene.zone.benchScale',
  'bench-glassware': 'scene.zone.benchGlassware',
  'retort-holder': 'scene.zone.retortHolder',
};

/** Nhan khu vuc theo ngon ngu; mac dinh 'vi' (giu hanh vi cu cho test). */
export function sceneZoneLabel(
  zone: SceneInstance['parentZone'],
  lang: Lang = 'vi',
): string {
  return translate(lang, SCENE_ZONE_KEYS[zone] ?? 'scene.zone.benchMain');
}

/** Tên hiển thị: customLabel ?? tên catalogue (vi) ?? assetId. */
export function sceneInstanceDisplayName(
  inst: SceneInstance,
  assetsMap: Map<string, AssetDefinition>,
): string {
  return inst.customLabel ?? assetsMap.get(inst.assetId)?.name.vi ?? inst.assetId;
}

/** cm (1 chữ số thập phân, dấu trừ "−") từ mét; theo locale khi co lang. */
export function formatCm(meters: number, lang: Lang = 'vi'): string {
  return formatViNumber(meters * 100, 1, lang).replace('-', '−');
}

/**
 * Một dòng tóm tắt cho một instance. Trả null khi vật ẩn (không liệt kê).
 * Hàm thuần — test ở scripts/verify-vong7-scene-tmp.ts.
 */
export function formatSceneSummaryLine(
  inst: SceneInstance,
  assetsMap: Map<string, AssetDefinition>,
  lang: Lang = 'vi',
): string | null {
  if (!inst.visible) return null;
  const name = sceneInstanceDisplayName(inst, assetsMap);
  const [x, y, z] = inst.transform.positionM;
  const zone = sceneZoneLabel(inst.parentZone, lang);
  const locked = inst.locked ? translate(lang, 'scene.locked') : '';
  return translate(lang, 'scene.line', {
    name,
    zone,
    x: formatCm(x, lang),
    z: formatCm(z, lang),
    y: Math.round(y * 100),
    locked,
  });
}

/** Tất cả dòng tóm tắt, theo thứ tự instances (bỏ vật ẩn). Hàm thuần. */
export function buildSceneSummaryLines(
  instances: SceneInstance[],
  assetsMap: Map<string, AssetDefinition>,
  lang: Lang = 'vi',
): string[] {
  const lines: string[] = [];
  for (const inst of instances) {
    const line = formatSceneSummaryLine(inst, assetsMap, lang);
    if (line !== null) lines.push(line);
  }
  return lines;
}

interface SceneSummaryListProps {
  instances: SceneInstance[];
  assetsMap: Map<string, AssetDefinition>;
  selectedInstanceId: string | null;
  onSelectInstance: (instanceId: string) => void;
}

/**
 * Danh sách text NHÌN THẤY ĐƯỢC cạnh viewport. Mỗi dòng là <button> bấm vào
 * chọn vật đó. KHÔNG đặt aria-live trên danh sách này (tránh spam khi kéo);
 * thông báo rời rạc đi qua live region riêng ở LabViewport3D.
 */
export const SceneSummaryList: React.FC<SceneSummaryListProps> = ({
  instances,
  assetsMap,
  selectedInstanceId,
  onSelectInstance,
}) => {
  const { lang, t } = useLanguage();
  const items = useMemo(() => {
    const out: Array<{ instanceId: string; line: string }> = [];
    for (const inst of instances) {
      const line = formatSceneSummaryLine(inst, assetsMap, lang);
      if (line !== null) out.push({ instanceId: inst.instanceId, line });
    }
    return out;
  }, [instances, assetsMap, lang]);

  return (
    <ul
      id={SCENE_SUMMARY_LIST_ID}
      aria-label={t('scene.listAria')}
      className="m-0 list-none p-1.5 space-y-0.5"
    >
      {items.length === 0 && (
        <li className="px-2 py-1.5 text-xs text-slate-300">
          {t('scene.empty')}
        </li>
      )}
      {items.map(({ instanceId, line }) => {
        const isSelected = instanceId === selectedInstanceId;
        return (
          <li key={instanceId}>
            <button
              type="button"
              onClick={() => onSelectInstance(instanceId)}
              aria-current={isSelected ? true : undefined}
              className={`w-full text-left px-2 py-1.5 rounded-lg text-xs leading-relaxed transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#1E6BFF] text-white font-semibold'
                  : 'text-slate-100 hover:bg-white/10'
              }`}
            >
              {line}
            </button>
          </li>
        );
      })}
    </ul>
  );
};
