/**
 * Vòng 6 (D) — HUD FPS ẩn: chỉ hiện khi URL có ?perf=1.
 * FPS đo bằng requestAnimationFrame delta (trung bình 1 giây); draw call và
 * triangles đọc từ kho perfStats mà LabViewport3D ghi mỗi frame.
 * GĐ4 (Iron Man) — thêm số đo tay: FPS render thật (delta renderCount của
 * viewport, không phải rAF của HUD), trung vị inference, độ trễ tay→vật,
 * số khung bỏ, delegate + độ phân giải (kho handPerfStats: controller +
 * viewport ghi). Khối tay chỉ hiện khi camera đã chạy (có mẫu inference).
 */
import { useEffect, useRef, useState } from 'react';
// Vòng 9 (3): hiện cả thời gian tải chunk dữ liệu lần sơn đầu.
import { handPerfStats, loadTimings, perfRenderStats } from '../../three-runtime/perfStats';
import { useLanguage } from '../../i18n/LanguageContext';

export function PerfHud() {
  const { t } = useLanguage();
  const [fps, setFps] = useState(0);
  const [frameMs, setFrameMs] = useState(0);
  const [stats, setStats] = useState({ calls: 0, triangles: 0 });
  const [timings, setTimings] = useState<Record<string, number>>({});
  // GĐ4: số đo tay (đọc từ kho handPerfStats mỗi nhịp 1 s).
  const [hand, setHand] = useState({
    samples: 0,
    median: '—',
    latency: '—',
    dropped: 0,
    delegate: 'GPU',
    resolution: '640×480',
    renderFps: 0,
    // Vòng 47: 3 số mới + lý do đóng băng Z (giá trị đo cuối — chỉ xóa
    // khi tắt camera; '—' = chưa có số trong phiên).
    shelf: '—',
    zoom: '—',
    rotate: '—',
    freeze: '—',
  });
  const prevRenderCountRef = useRef(perfRenderStats.renderCount);

  useEffect(() => {
    let frames = 0;
    let lastT = performance.now();
    let raf = 0;
    let alive = true;
    const loop = (t: number) => {
      if (!alive) return;
      frames++;
      const dt = t - lastT;
      if (dt >= 1000) {
        setFps(Math.round((frames * 1000) / dt));
        setFrameMs(Number((dt / frames).toFixed(1)));
        setStats({ calls: perfRenderStats.drawCalls, triangles: perfRenderStats.triangles });
        // Vòng 9 (3): thời gian tải i18n/catalogMeta lần sơn đầu (ms).
        setTimings({ ...loadTimings });
        // GĐ4: FPS render thật = delta số frame viewport đã render / dt
        // (render theo nhu cầu nên lúc rảnh FPS render = 0 là đúng).
        const renderFps = Math.round(
          ((perfRenderStats.renderCount - prevRenderCountRef.current) * 1000) / dt,
        );
        prevRenderCountRef.current = perfRenderStats.renderCount;
        setHand({
          samples: handPerfStats.inferenceSamples,
          median: Number.isFinite(handPerfStats.inferenceMedianMs)
            ? String(Math.round(handPerfStats.inferenceMedianMs))
            : '—',
          latency:
            handPerfStats.latencyMs === null ? '—' : String(handPerfStats.latencyMs),
          dropped: handPerfStats.droppedFrames,
          delegate: handPerfStats.delegate,
          resolution: handPerfStats.resolution,
          renderFps,
          // Vòng 47: s/sRef lúc tay ở kệ (2 chữ số) + span 2 tay (px) +
          // P xoay khung nhìn (2 chữ số) + lý do đóng băng Z. (K) i18n:
          // làm tròn bằng Math.round (không dùng hàm làm tròn chuỗi).
          shelf:
            handPerfStats.shelfDepthRatio === null
              ? '—'
              : String(Math.round(handPerfStats.shelfDepthRatio * 100) / 100),
          zoom:
            handPerfStats.zoomSpan === null
              ? '—'
              : String(Math.round(handPerfStats.zoomSpan)),
          rotate:
            handPerfStats.rotateDepthDiff === null
              ? '—'
              : String(Math.round(handPerfStats.rotateDepthDiff * 100) / 100),
          freeze: handPerfStats.depthFreezeReason ?? '—',
        });
        frames = 0;
        lastT = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      className="fixed bottom-3 left-3 z-[90] rounded-lg bg-black/80 px-2.5 py-1.5 font-mono text-[11px] leading-5 text-emerald-300"
      role="status"
      aria-label={t('perf.aria')}
    >
      <div>{t('perf.frame', { fps, ms: frameMs })}</div>
      <div>{t('perf.draw', { calls: stats.calls, triangles: stats.triangles })}</div>
      {/* GĐ4: FPS render thật + số đo tay (chỉ khi camera đã chạy). */}
      <div>{t('perf.renderFps', { fps: hand.renderFps })}</div>
      {hand.samples > 0 && (
        <div>
          {t('perf.hand', {
            median: hand.median,
            latency: hand.latency,
            dropped: hand.dropped,
            delegate: hand.delegate,
            resolution: hand.resolution,
          })}
        </div>
      )}
      {/* Vòng 47: 3 số mới + lý do đóng băng Z — hiện khi có ít nhất 1 số. */}
      {(hand.shelf !== '—' || hand.zoom !== '—' || hand.rotate !== '—' || hand.freeze !== '—') && (
        <div>
          {t('perf.handExtra', {
            shelf: hand.shelf,
            zoom: hand.zoom,
            rotate: hand.rotate,
            freeze: hand.freeze,
          })}
        </div>
      )}
      {Object.keys(timings).length > 0 && (
        <div>
          {Object.entries(timings)
            .map(([label, ms]) => `${label}: ${ms} ms`)
            .join(' · ')}
        </div>
      )}
    </div>
  );
}
