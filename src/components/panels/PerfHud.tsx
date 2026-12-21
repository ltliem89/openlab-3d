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
// Vòng 62 (§2.2): bộ đếm chuột can thiệp cho M8 (đọc qua getter mỗi nhịp 1 s).
import {
  getMouseInterventionCount,
  getMouseInterventionSession,
} from '../../experiments/mouseIntervention';
import { useLanguage } from '../../i18n/LanguageContext';
// Iron Man 21/12 (Ngày 1): log baseline tay tại máy — HUD này chỉ hiện
// khi ?perf=1 (mặc định tắt); số tổng hợp, không landmark/frame.
import {
  handBaselineExportCsv,
  handBaselineExportJson,
  handBaselineSnapshot,
  recordHandBaselineFalseActivationMark,
  resetHandBaseline,
  type HandBaselineSnapshot,
} from '../../hand-tracking/handBaseline';

function pct(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}
function perMin(value: number | null): string {
  return value === null ? '—' : String(Math.round(value * 100) / 100);
}
function minutes(ms: number): string {
  return String(Math.round((ms / 60000) * 10) / 10);
}
function downloadText(filename: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PerfHud() {
  const { t } = useLanguage();
  const [fps, setFps] = useState(0);
  const [frameMs, setFrameMs] = useState(0);
  const [stats, setStats] = useState({ calls: 0, triangles: 0 });
  const [timings, setTimings] = useState<Record<string, number>>({});
  // Vòng 62 (§2.2): số đếm chuột can thiệp (đọc từ module mỗi nhịp 1 s;
  // session null = chưa bắt đầu workflow nào trong phiên → chưa hiện dòng).
  const [mouse, setMouse] = useState({ count: 0, session: null as string | null });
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
    // Vòng 56 (bước 0): dòng chẩn đoán xoay khung nhìn 2 tay (đọc từ kho
    // handPerfStats — panel ghi mỗi khung; null = chưa có số trong phiên).
    // Lưu giá trị thô, chuỗi dịch format ở JSX (t() trong loop bị tham số
    // timestamp t: number của rAF che mất).
    rotateDiag: null as {
      state: string;
      p: string;
      pmax: string;
      gate: string;
      median: string;
      lock: string;
      block: string;
      intent: number;
      confirm: number;
      kill: number;
      slow: number;
      p0: string;
      valid: string;
      slowFactor: string;
    } | null,
  });
  const prevRenderCountRef = useRef(perfRenderStats.renderCount);
  // Iron Man 21/12 (Ngày 1): ảnh chụp baseline, cập nhật cùng nhịp 1 s.
  const [baseline, setBaseline] = useState<HandBaselineSnapshot | null>(null);
  const [copied, setCopied] = useState(false);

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
          // Vòng 56 (bước 0): chẩn đoán xoay khung nhìn 2 tay — hiện khi
          // đã có P / tracker không idle / đã vào intent lần nào. (K) i18n:
          // làm tròn bằng Math.round (không dùng hàm làm tròn chuỗi); mã
          // trạng thái/khóa/lý do chặn hiển thị dạng mã (như freeze reason).
          rotateDiag:
            handPerfStats.rotateDiagP !== null ||
            handPerfStats.rotateDiagState !== 'idle' ||
            handPerfStats.rotateDiagIntentCount > 0
              ? {
                  state: handPerfStats.rotateDiagState,
                  p:
                    handPerfStats.rotateDiagP === null
                      ? '—'
                      : String(Math.round(handPerfStats.rotateDiagP * 100) / 100),
                  pmax:
                    handPerfStats.rotateDiagPMax === null
                      ? '—'
                      : String(Math.round(handPerfStats.rotateDiagPMax * 100) / 100),
                  gate: handPerfStats.rotateDiagGateOpen ? 'open' : 'closed',
                  median: Number.isFinite(handPerfStats.inferenceMedianMs)
                    ? String(Math.round(handPerfStats.inferenceMedianMs))
                    : '—',
                  lock: handPerfStats.rotateDiagLock ?? '—',
                  block: handPerfStats.rotateDiagBlockReason ?? '—',
                  intent: handPerfStats.rotateDiagIntentCount,
                  confirm: handPerfStats.rotateDiagConfirmCount,
                  kill: handPerfStats.rotateDiagKillCount,
                  slow: handPerfStats.rotateDiagSlowFrames,
                  // V56-fix: P₀ hồ sơ tay + valid + hệ số chậm k.
                  p0:
                    handPerfStats.rotateDiagProfileP0 === null
                      ? '—'
                      : String(Math.round(handPerfStats.rotateDiagProfileP0 * 1000) / 1000),
                  valid: handPerfStats.rotateDiagProfileValid ? 'yes' : 'no',
                  slowFactor: String(
                    Math.round(handPerfStats.rotateDiagSlowFactor * 100) / 100,
                  ),
                }
              : null,
        });
        // Vòng 62 (§2.2): bộ đếm chuột can thiệp (cùng nhịp 1 s).
        setMouse({
          count: getMouseInterventionCount(),
          session: getMouseInterventionSession(),
        });
        setBaseline(handBaselineSnapshot(performance.now()));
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
      {/* Vòng 56 (bước 0): dòng chẩn đoán xoay khung nhìn 2 tay. */}
      {hand.rotateDiag && <div>{t('perf.handRotate', { ...hand.rotateDiag })}</div>}
      {/* Vòng 62 (§2.2): dòng bộ đếm chuột can thiệp (chỉ hiện khi đã có phiên đo). */}
      {mouse.session !== null && (
        <div>{t('perf.mouse', { count: mouse.count, workflow: mouse.session })}</div>
      )}
      {/* Iron Man 21/12 (Ngày 1): baseline tay + xuất số đo cho checklist. */}
      {baseline && (
        <div className="mt-1 max-w-[92vw] border-t border-emerald-300/30 pt-1">
          <div>
            {t('perf.baselineTitle', {
              minutes: minutes(baseline.cameraOnMs),
              present: minutes(baseline.handPresentMs),
            })}
          </div>
          <div>
            {t('perf.baselineGrab', {
              success: baseline.grabSuccess,
              attempts: baseline.grabAttempts,
              rate: pct(baseline.grabSuccessRate),
              firstRate: pct(baseline.grabFirstTryRate),
              first: baseline.grabFirstTrySuccess,
              approaches: baseline.grabApproaches,
            })}
          </div>
          <div>
            {t('perf.baselineTap', {
              success: baseline.tapHits,
              attempts: baseline.tapAttempts,
              rate: pct(baseline.tapHitRate),
              dwell: baseline.dwellHits,
            })}
          </div>
          <div>
            {t('perf.baselineRelease', {
              releases: baseline.releases,
              docked: baseline.dockedReleases,
              undocked: baseline.undockedReleases,
              quick: baseline.quickReleases,
              lost: baseline.trackingLostReleases,
            })}
          </div>
          <div>
            {t('perf.baselineFalse', {
              marked: baseline.falseActivationMarked,
              markedPerMin: perMin(baseline.falseActivationMarkedPerMin),
              suspected: baseline.suspectedFalseActivations,
              suspectedPerMin: perMin(baseline.suspectedFalsePerMin),
            })}
          </div>
          <div>
            {t('perf.baselineLost', {
              episodes: baseline.handLostEpisodes,
              perMin: perMin(baseline.handLostPerMin),
              seconds: Math.round(baseline.handLostMs / 100) / 10,
            })}
          </div>
          <div>
            {t('perf.baselineLatency', {
              p50: baseline.latencyP50Ms === null ? '—' : Math.round(baseline.latencyP50Ms),
              p95: baseline.latencyP95Ms === null ? '—' : Math.round(baseline.latencyP95Ms),
              max: baseline.latencyMaxMs === null ? '—' : Math.round(baseline.latencyMaxMs),
              samples: baseline.latencySamples,
            })}
          </div>
          <div>
            {t('perf.baselineJitter', {
              rms:
                baseline.jitterRmsMm === null
                  ? '—'
                  : Math.round(baseline.jitterRmsMm * 10) / 10,
              samples: baseline.jitterSamples,
            })}
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            <button
              type="button"
              className="rounded bg-emerald-300/20 px-1.5 py-0.5"
              onClick={() => {
                recordHandBaselineFalseActivationMark();
                setBaseline(handBaselineSnapshot(performance.now()));
              }}
            >
              {t('perf.baselineMarkFalse')}
            </button>
            <button
              type="button"
              className="rounded bg-emerald-300/20 px-1.5 py-0.5"
              onClick={() => {
                resetHandBaseline();
                setCopied(false);
                setBaseline(handBaselineSnapshot(performance.now()));
              }}
            >
              {t('perf.baselineReset')}
            </button>
            <button
              type="button"
              className="rounded bg-emerald-300/20 px-1.5 py-0.5"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(handBaselineExportJson(performance.now()))
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false));
              }}
            >
              {copied ? t('perf.baselineCopied') : t('perf.baselineCopy')}
            </button>
            <button
              type="button"
              className="rounded bg-emerald-300/20 px-1.5 py-0.5"
              onClick={() =>
                downloadText(
                  'openlab-hand-baseline.json',
                  handBaselineExportJson(performance.now()),
                  'application/json',
                )
              }
            >
              {t('perf.baselineDownloadJson')}
            </button>
            <button
              type="button"
              className="rounded bg-emerald-300/20 px-1.5 py-0.5"
              onClick={() =>
                downloadText(
                  'openlab-hand-baseline.csv',
                  handBaselineExportCsv(performance.now()),
                  'text/csv',
                )
              }
            >
              {t('perf.baselineDownloadCsv')}
            </button>
          </div>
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
