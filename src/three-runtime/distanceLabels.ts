/**
 * Vòng 16 §5 (1) — Nhãn 2 điểm đo khoảng cách (A/B), tính thuần theo ngôn ngữ.
 *
 * Vấn đề: LabViewport3D khởi tạo distancePointA/B bằng useState({ label:
 * t(...) }) — t() chỉ chạy lúc mount nên đổi ngôn ngữ xong nhãn vẫn giữ
 * ngôn ngữ cũ (stale). Helper này tính lại nhãn từ lang hiện tại; viewport
 * gọi nó trong useEffect theo lang, giữ nguyên worldM.
 *
 * benchSurfaceY truyền vào từ caller (BENCH_SURFACE_Y = 0.82) để module
 * này thuần túy, không import LabEnvironmentEngine (kéo 'three').
 */
import {
  translate,
  formatLocalizedNumber,
  type Lang,
} from '../i18n/LanguageContext';

export interface DistancePointLabels {
  pointA: string;
  pointB: string;
}

export function getDistancePointLabels(
  lang: Lang,
  benchSurfaceY: number,
): DistancePointLabels {
  return {
    pointA: translate(lang, 'vp.u.origin'),
    pointB: translate(lang, 'vp.u.benchCenter', {
      y: formatLocalizedNumber(benchSurfaceY, 2, lang),
    }),
  };
}
