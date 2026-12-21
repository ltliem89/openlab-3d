/**
 * Verify trục MƯỢT đã nối (Ngày 2, 21/12/2026, làn A — vòng tự đo).
 * Mọi số là MÔ PHỎNG người dùng ảo (tín hiệu tổng hợp hạt giống cố
 * định), gắn nhãn ẢO — không phải tay thật, không thay cổng tay thật.
 * Chạy: npx tsx scripts/verify-hand-display-smoothing-20261221.ts
 */
import {
  HandDisplayPredictor,
  handSmoothingEnabled,
  HAND_SMOOTHING_GRABBING_MAX_OFFSET_M,
  HAND_SMOOTHING_MAX_OFFSET_M,
} from '../src/hand-tracking/handDisplaySmoothing';
import {
  handBaselineSnapshot,
  recordHandBaselinePointSample,
  recordHandBaselineSeen,
  resetHandBaseline,
} from '../src/hand-tracking/handBaseline';
import { makeHandPointFilters, type BenchPoint } from '../src/hand-tracking/handMath';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rng: () => number): number {
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const dist = (a: BenchPoint, b: BenchPoint): number =>
  Math.hypot(a.x - b.x, a.z - b.z, a.heightM - b.heightM);

// 1. Cờ rollback: môi trường không localStorage → mặc định bật.
check('cờ rollback mặc định bật khi không có localStorage', handSmoothingEnabled() === true);

// 2. Đứng yên + nhiễu thô 1,5 mm/trục qua đúng chuỗi thật: lọc 1€
//    (makeHandPointFilters như panel) rồi mới dự đoán. Jitter hiển thị
//    không được phình đáng kể so với jitter điểm đã lọc.
{
  const rng = makeRng(20261221);
  const filters = makeHandPointFilters();
  const pred = new HandDisplayPredictor();
  const truth: BenchPoint = { x: 0, z: 0, heightM: 0.1 };
  let sumSqF = 0;
  let sumSqD = 0;
  let n = 0;
  let maxOff = 0;
  for (let i = 0; i < 900; i++) {
    const t = i * 33;
    const p: BenchPoint = {
      x: filters.x.filter(gauss(rng) * 0.0015, t),
      z: filters.z.filter(gauss(rng) * 0.0015, t),
      heightM: filters.h.filter(0.1 + gauss(rng) * 0.0015, t),
    };
    const d = pred.step(p, t, true);
    maxOff = Math.max(maxOff, dist(d, p));
    if (i > 30) {
      sumSqF += dist(p, truth) ** 2;
      sumSqD += dist(d, truth) ** 2;
      n += 1;
    }
  }
  const rmsF = Math.sqrt(sumSqF / n) * 1000;
  const rmsD = Math.sqrt(sumSqD / n) * 1000;
  check('ẢO đứng yên: jitter hiển thị ≤ 1,3× jitter đã lọc', rmsD <= rmsF * 1.3,
    `đã lọc ${rmsF.toFixed(2)} mm → hiển thị ${rmsD.toFixed(2)} mm`);
  check('ẢO đứng yên: lệch dự đoán tối đa ≤ trần 20 mm', maxOff <= HAND_SMOOTHING_MAX_OFFSET_M + 1e-9,
    `max ${(maxOff * 1000).toFixed(1)} mm`);
}

// 3. Dốc 0,3 m/s: điểm hiển thị đi trước điểm đã lọc ~v×60 ms = 18 mm
//    (trong trần), tức bù phần lớn trễ hiển thị.
{
  const pred = new HandDisplayPredictor();
  let leadMm = 0;
  for (let i = 0; i < 120; i++) {
    const t = i * 33;
    const p: BenchPoint = { x: 0.3 * (t / 1000), z: 0, heightM: 0.1 };
    const d = pred.step(p, t, true);
    if (i > 60) leadMm = (d.x - p.x) * 1000;
  }
  check('ẢO dốc 0,3 m/s: hiển thị đi trước 12–20 mm', leadMm >= 12 && leadMm <= 20,
    `đi trước ${leadMm.toFixed(1)} mm`);
}

// 4. Vung nhanh 1,5 m/s: lệch kẹp đúng trần 20 mm, không vượt.
{
  const pred = new HandDisplayPredictor();
  let maxOff = 0;
  for (let i = 0; i < 120; i++) {
    const t = i * 33;
    const p: BenchPoint = { x: 1.5 * (t / 1000), z: 0, heightM: 0.1 };
    maxOff = Math.max(maxOff, dist(pred.step(p, t, true), p));
  }
  check('ẢO vung 1,5 m/s: lệch kẹp ≤ 20 mm', maxOff <= HAND_SMOOTHING_MAX_OFFSET_M + 1e-9,
    `max ${(maxOff * 1000).toFixed(1)} mm`);
}

// 5. Buông (active=false) → reset: khung sau đứng yên không còn vận
//    tốc cũ kéo tay ảo.
{
  const pred = new HandDisplayPredictor();
  for (let i = 0; i < 60; i++) {
    pred.step({ x: 0.5 * (i * 33) / 1000, z: 0, heightM: 0.1 }, i * 33, true);
  }
  const rel: BenchPoint = { x: 1, z: 0, heightM: 0.1 };
  const atRelease = pred.step(rel, 60 * 33, false);
  const after = pred.step(rel, 61 * 33, true);
  check('buông: điểm hiển thị = điểm đã lọc, không kéo theo vận tốc cũ',
    dist(atRelease, rel) === 0 && dist(after, rel) === 0);
}

// 6. Mất dấu: dt > 100 ms → khung trở lại không dự đoán qua khoảng
//    trống; dt ≤ 0 cũng vậy.
{
  const pred = new HandDisplayPredictor();
  for (let i = 0; i < 60; i++) {
    pred.step({ x: 0.5 * (i * 33) / 1000, z: 0, heightM: 0.1 }, i * 33, true);
  }
  const back: BenchPoint = { x: 1.2, z: 0, heightM: 0.1 };
  const d = pred.step(back, 60 * 33 + 500, true);
  check('mất dấu 500 ms: khung trở lại không ngoại suy', dist(d, back) === 0);
  const d2 = pred.step(back, 60 * 33 + 500, true);
  check('dt = 0: không dự đoán, không NaN', dist(d2, back) === 0);
}

// 6b. P1-1: đang cầm vật — trần dự đoán 10 mm. Đo ảo cầm–di chuyển
//     đều: lệch tay ảo–vật (= độ đi trước, vật damp về điểm đã lọc)
//     trước sửa (trần 20) vs sau sửa (trần 10 khi cầm) vs tắt hẳn.
{
  const runGrab = (cap: number): number => {
    const pred = new HandDisplayPredictor();
    let leadMm = 0;
    for (let i = 0; i < 120; i++) {
      const t = i * 33;
      const p: BenchPoint = { x: 0.3 * (t / 1000), z: 0, heightM: 0.1 };
      const d = pred.step(p, t, true, cap);
      if (i > 60) leadMm = Math.max(leadMm, dist(d, p) * 1000);
    }
    return leadMm;
  };
  const beforeMm = runGrab(HAND_SMOOTHING_MAX_OFFSET_M);
  const afterMm = runGrab(HAND_SMOOTHING_GRABBING_MAX_OFFSET_M);
  check('ẢO cầm di chuyển 0,3 m/s: lệch tay–vật sau sửa ≤ 10 mm',
    afterMm <= 10 + 1e-9 && afterMm >= 8,
    `trước ${beforeMm.toFixed(1)} mm → sau ${afterMm.toFixed(1)} mm (tắt hẳn = 0 nhưng bước nhảy bắt đầu cầm ${beforeMm.toFixed(1)} mm, trần 10 chỉ ${(beforeMm - afterMm).toFixed(1)} mm)`);
  const fastMm = (() => {
    const pred = new HandDisplayPredictor();
    let m = 0;
    for (let i = 0; i < 120; i++) {
      const t = i * 33;
      const p: BenchPoint = { x: 1.5 * (t / 1000), z: 0, heightM: 0.1 };
      m = Math.max(m, dist(pred.step(p, t, true, HAND_SMOOTHING_GRABBING_MAX_OFFSET_M), p) * 1000);
    }
    return m;
  })();
  check('ẢO cầm vung 1,5 m/s: lệch tay–vật kẹp ≤ 10 mm', fastMm <= 10 + 1e-9,
    `max ${fastMm.toFixed(1)} mm`);
}

// 7. Jitter baseline: nhiễu trắng σ = 2 mm/trục → RMS ước lượng
//    ≈ σ√3 ≈ 3,46 mm (tổng 3 trục); di chuyển đều 0,3 m/s không thổi.
{
  resetHandBaseline();
  const rng = makeRng(777);
  for (let i = 0; i < 3000; i++) {
    recordHandBaselinePointSample(
      { x: gauss(rng) * 0.002, z: gauss(rng) * 0.002, heightM: 0.1 + gauss(rng) * 0.002 },
      i * 33,
    );
  }
  const snap = handBaselineSnapshot(3000 * 33);
  check('ẢO jitter: σ=2 mm/trục → RMS ≈ 3,46 mm (±15%)',
    snap.jitterRmsMm !== null && Math.abs(snap.jitterRmsMm - 3.464) / 3.464 < 0.15,
    `RMS ${snap.jitterRmsMm?.toFixed(2)} mm, ${snap.jitterSamples} mẫu`);

  resetHandBaseline();
  const rng2 = makeRng(778);
  for (let i = 0; i < 3000; i++) {
    recordHandBaselinePointSample(
      {
        x: 0.3 * ((i * 33) / 1000) + gauss(rng2) * 0.002,
        z: gauss(rng2) * 0.002,
        heightM: 0.1 + gauss(rng2) * 0.002,
      },
      i * 33,
    );
  }
  const snap2 = handBaselineSnapshot(3000 * 33);
  check('ẢO jitter P1-2: dốc đều 0,3 m/s bị cổng giữ yên loại (0 mẫu)',
    snap2.jitterSamples === 0 && snap2.jitterRmsMm === null,
    `${snap2.jitterSamples} mẫu`);

  resetHandBaseline();
  recordHandBaselinePointSample({ x: 0, z: 0, heightM: 0.1 }, 0);
  recordHandBaselinePointSample({ x: 0.01, z: 0, heightM: 0.1 }, 33);
  recordHandBaselinePointSample({ x: 0.5, z: 0, heightM: 0.1 }, 33 + 1000);
  const snap3 = handBaselineSnapshot(2000);
  check('jitter: khoảng trống >200 ms cắt chuỗi, chưa đủ mẫu → null',
    snap3.jitterRmsMm === null && snap3.jitterSamples === 0);
}

// 8. P1-2: giữ yên → tăng tốc/di chuyển → giữ yên: mẫu chỉ từ đoạn
//    yên, RMS không bị gia tốc thổi; mất dấu cắt chuỗi (nhảy vị trí
//    sau khi thấy lại không lọt mẫu).
{
  resetHandBaseline();
  const rng = makeRng(20261222);
  let t = 0;
  const still = (cx: number, frames: number): void => {
    for (let i = 0; i < frames; i++, t += 33) {
      recordHandBaselinePointSample(
        { x: cx + gauss(rng) * 0.002, z: gauss(rng) * 0.002, heightM: 0.1 + gauss(rng) * 0.002 },
        t,
      );
    }
  };
  still(0, 600);
  // Tăng tốc 0→0,6 m/s rồi dừng ở x=0,3 (gia tốc thật đóng góp nếu
  // không có cổng): 60 khung parabol.
  for (let i = 0; i < 60; i++, t += 33) {
    const u = i / 59;
    recordHandBaselinePointSample(
      { x: 0.3 * u * u + gauss(rng) * 0.002, z: gauss(rng) * 0.002, heightM: 0.1 + gauss(rng) * 0.002 },
      t,
    );
  }
  still(0.3, 600);
  const snap = handBaselineSnapshot(t);
  check('ẢO jitter P1-2: đoạn gia tốc không thổi RMS giữ yên (≈3,46 mm ±15%)',
    snap.jitterRmsMm !== null && Math.abs(snap.jitterRmsMm - 3.464) / 3.464 < 0.15,
    `RMS ${snap.jitterRmsMm?.toFixed(2)} mm, ${snap.jitterSamples} mẫu giữ yên`);

  const samplesBefore = snap.jitterSamples;
  recordHandBaselineSeen(false, t);
  t += 1000;
  recordHandBaselineSeen(true, t);
  // Thấy lại ở vị trí khác hẳn: vài mẫu đầu chưa đủ cửa sổ → 0 mẫu mới.
  still(0.9, 4);
  const snapAfter = handBaselineSnapshot(t);
  check('jitter P1-2: mất dấu/thấy lại cắt chuỗi, nhảy vị trí không lọt mẫu',
    snapAfter.jitterSamples === samplesBefore,
    `${samplesBefore} → ${snapAfter.jitterSamples} mẫu`);
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);
