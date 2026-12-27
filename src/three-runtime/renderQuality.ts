/**
 * Đợt 3A (27/12/2026) — nấc chất lượng hiển thị cho máy yếu.
 * Thuần logic, không số khoa học: chỉ quyết định độ phân giải vẽ,
 * bóng đổ, trần fps. Rollback: localStorage 'openlab:render-quality'
 * = 'off' (về hành vi cũ full) hoặc 'low'|'medium'|'high' (khóa tay),
 * mặc định 'auto' theo p95 thời gian khung hình.
 */
export type RenderQualityTier = 'high' | 'medium' | 'low';
export type RenderQualityMode = 'auto' | 'off' | RenderQualityTier;

export interface RenderQualitySettings {
  pixelRatioCap: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  fpsCap: number | null;
  glassLow: boolean;
}

export const RENDER_QUALITY_SETTINGS: Record<RenderQualityTier, RenderQualitySettings> = {
  high: { pixelRatioCap: 2, shadowMapSize: 1024, shadowsEnabled: true, fpsCap: null, glassLow: false },
  medium: { pixelRatioCap: 1.25, shadowMapSize: 1024, shadowsEnabled: true, fpsCap: null, glassLow: false },
  low: { pixelRatioCap: 1, shadowMapSize: 512, shadowsEnabled: true, fpsCap: 30, glassLow: true },
};

/** Hành vi cũ trước đợt 3A khi rollback 'off'. */
export const RENDER_QUALITY_OFF_SETTINGS: RenderQualitySettings = {
  pixelRatioCap: 2, shadowMapSize: 2048, shadowsEnabled: true, fpsCap: null, glassLow: false,
};

export function readRenderQualityMode(
  storage: Pick<Storage, 'getItem'> | null =
    typeof localStorage !== 'undefined' ? localStorage : null,
): RenderQualityMode {
  try {
    const v = storage?.getItem('openlab:render-quality');
    if (v === 'off' || v === 'low' || v === 'medium' || v === 'high') return v;
  } catch { /* storage bị chặn: auto */ }
  return 'auto';
}

export function initialTier(mode: RenderQualityMode, isSoftwareGl: boolean): RenderQualityTier {
  if (isSoftwareGl) return 'low';
  if (mode === 'low' || mode === 'medium' || mode === 'high') return mode;
  return 'high';
}

export function settingsFor(mode: RenderQualityMode, tier: RenderQualityTier): RenderQualitySettings {
  return mode === 'off' ? RENDER_QUALITY_OFF_SETTINGS : RENDER_QUALITY_SETTINGS[tier];
}

export function p95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]!;
}

const ORDER: RenderQualityTier[] = ['low', 'medium', 'high'];

/**
 * Hysteresis chống nhảy nấc: hạ khi p95 khoảng khung > 26 ms ở 2 cửa
 * sổ liên tiếp, nâng khi p95 < 12 ms ở 5 cửa sổ liên tiếp.
 * Đợt 3B sửa nợ "low không nâng lại được": nấc low khóa 30 fps nên
 * khoảng khung luôn ~33 ms, không bao giờ < 12 ms. Nay quyết định
 * thêm theo p95 THỜI GIAN VẼ thật (renderP95Ms): vẽ rẻ (< 8 ms) thì
 * tính là cửa sổ nhanh dù khoảng khung bị khóa fps kéo dài, và không
 * tính là cửa sổ chậm. Thiếu renderP95Ms thì giữ hành vi cũ.
 */
export function decideTier(
  tier: RenderQualityTier,
  frameP95Ms: number,
  slowWindows: number,
  fastWindows: number,
  renderP95Ms?: number,
): { tier: RenderQualityTier; slowWindows: number; fastWindows: number; changed: boolean } {
  const idx = ORDER.indexOf(tier);
  const renderCheap = renderP95Ms !== undefined && renderP95Ms > 0 && renderP95Ms < 8;
  if (frameP95Ms > 26 && !renderCheap) {
    const slow = slowWindows + 1;
    if (slow >= 2 && idx > 0) {
      return { tier: ORDER[idx - 1]!, slowWindows: 0, fastWindows: 0, changed: true };
    }
    return { tier, slowWindows: slow, fastWindows: 0, changed: false };
  }
  if ((frameP95Ms > 0 && frameP95Ms < 12) || renderCheap) {
    const fast = fastWindows + 1;
    if (fast >= 5 && idx < ORDER.length - 1) {
      return { tier: ORDER[idx + 1]!, slowWindows: 0, fastWindows: 0, changed: true };
    }
    return { tier, slowWindows: 0, fastWindows: fast, changed: false };
  }
  return { tier, slowWindows: 0, fastWindows: 0, changed: false };
}
