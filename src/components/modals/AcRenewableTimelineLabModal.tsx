import { useEffect, useMemo, useState } from 'react';
import { solveAc, solveTransmission, meterReading, ledStatusVi, buildAcTask, evaluateAcTask, PRIMARY_FUSE_LIMIT_A } from '../../domain/acCore';
import { solveSolar, solveWind, solveHydro, buildRenewableTask, evaluateRenewableTask } from '../../domain/renewableCore';
import { TIMELINE_EVENTS, buildTimelineTask, evaluateTimelineTask, eventById, timelineFraction, zoomFraction, ZOOM_FACTOR } from '../../domain/timelineCore';
import { ACS_FREQ_GRID_HZ, CORE_DIRECT_EVENT, TLN_LINE_OHMS_GRID, TLN_TX_VOLTAGE_GRID_V, cycleSteps, stepClamped, stepOnGrid, type CoreDirectDetail } from '../../domain/coreDirectControl';

/** Thao tác trực tiếp trên model (viewport phát sự kiện) áp vào đúng
 *  state panel đang giữ — một nguồn sự thật, đồng bộ hai chiều. */
function useDirectControl(handler: (d: CoreDirectDetail) => void) {
  useEffect(() => {
    const on = (e: Event) => handler((e as CustomEvent<CoreDirectDetail>).detail);
    window.addEventListener(CORE_DIRECT_EVENT, on);
    return () => window.removeEventListener(CORE_DIRECT_EVENT, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/**
 * Bài 15/17/51 KHTN 9 (27/12/2026) — modal nạp lười, HTML thuần máy yếu.
 * Thiết bị bố trí sẵn trên bàn 3D; modal là bàn điều khiển + chấm mẫu ẩn
 * seed, mọi số đọc lõi một nguồn (acCore/renewableCore/timelineCore).
 * Thiết bị mới CHƯA QUA CỔNG thẩm định 5 trục ≥80/100 — nhãn tại hiển thị.
 * Tối đa 3 nhãn nổi; chi tiết trong panel. Neo KNTT CHƯA KIỂM CHỨNG.
 */
const TITLES: Record<string, string> = {
  'khtn9-bai15-tac-dung-dong-xoay-chieu': 'Bài 15. Tác dụng của dòng điện xoay chiều',
  'khtn9-bai17-nang-luong-tai-tao': 'Bài 17. Năng lượng tái tạo',
  'khtn9-bai51-phat-sinh-su-song': 'Bài 51. Phát sinh và phát triển của sự sống',
};
const fmt = (x: number, d = 2) => x.toFixed(d).replace('.', ',');
/** Trạng thái lõi ghi lên instance để model 3D đọc (applyState) — một
 *  nguồn sự thật: số panel và hình 3D cùng suy từ lõi, không hai nguồn. */
export type CoreVisualState = Record<string, number | boolean>;
const inputCls = 'w-24 rounded-lg bg-slate-800 px-2 py-1 text-slate-100';
const btnCls = 'rounded-lg bg-slate-700 px-3 py-1.5 text-sm font-bold hover:bg-slate-600';

function Header(props: { lessonId: string; onClose: () => void }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold">{TITLES[props.lessonId] ?? props.lessonId}</h2>
        <button type="button" onClick={props.onClose} className={btnCls}>Đóng</button>
      </div>
      {/* 3 nhãn nổi tối đa */}
      <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
        <span className="rounded-full bg-amber-500/20 px-2 py-1 text-amber-300">Thiết bị chưa qua cổng 5 trục ≥80</span>
        <span className="rounded-full bg-sky-500/20 px-2 py-1 text-sky-300">Neo KNTT CHƯA KIỂM CHỨNG</span>
        <span className="rounded-full bg-rose-500/20 px-2 py-1 text-rose-300">Số mô hình GIẢ ĐỊNH · Chưa đo</span>
      </div>
    </>
  );
}

function AcPanel(props: { onPassed: () => void; onState: (s: CoreVisualState) => void }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const task = useMemo(() => buildAcTask(seed), [seed]);
  const [kind, setKind] = useState<'AC' | 'DC'>('AC');
  const [u1, setU1] = useState(6); const [freq, setFreq] = useState(50);
  const [n1, setN1] = useState(200); const [n2, setN2] = useState(400);
  const [core, setCore] = useState(true); const [load, setLoad] = useState<number | null>(12);
  const [short, setShort] = useState(false);
  // Đợt A2 §4: cầu chì chốt (latch) — ngắt rồi đổi slider không tự
  // nối lại; chỉ nút đặt lại/thay cầu chì (panel hoặc bấm cầu chì
  // trên model) mới gỡ, nguyên nhân còn thì lõi ngắt lại ngay.
  const [fuseLatched, setFuseLatched] = useState(false);
  const [meterMode, setMeterMode] = useState<'AC' | 'DC'>('AC');
  // Đợt A3: đảo cực từng LED (biến lõi thật) + lưới nấc truyền tải.
  const [ledAFlipped, setLedAFlipped] = useState(false);
  const [ledBFlipped, setLedBFlipped] = useState(false);
  const [txU, setTxU] = useState(220);
  const [txR, setTxR] = useState(5);
  const [ans, setAns] = useState(['', '', '']); const [fb, setFb] = useState<string | null>(null);
  const res = solveAc({ sourceKind: kind, u1V: u1, frequencyHz: freq, n1, n2, corePresent: core, loadOhms: load, shortCircuit: short, efficiency: 0.85, ledHasResistor: true, fuseLatched, ledAFlipped, ledBFlipped });
  const meter = meterReading(kind, meterMode, res.u2V);
  const tx = solveTransmission(2200, txU, txR);
  const { ledA, ledB, fuseTripped, u2V, p2W } = res;
  useEffect(() => {
    if (fuseTripped && !fuseLatched) setFuseLatched(true);
  }, [fuseTripped, fuseLatched]);
  useDirectControl(({ action, steps }) => {
    // Giới hạn đúng slider/select hiện có; giá trị sau kẹp hiển thị thật.
    if (action === 'trf-n1') setN1((v) => cycleSteps([200, 400, 800], v, steps));
    else if (action === 'trf-n2') setN2((v) => cycleSteps([200, 400, 800], v, steps));
    else if (action === 'acs-u1') setU1((v) => stepClamped(v, steps, 0, 12, 1));
    // Lưới f đối xứng 1→5→10→…→50 (đợt A2, hết lệch lưới khi lùi).
    else if (action === 'acs-freq') setFreq((v) => stepOnGrid(ACS_FREQ_GRID_HZ, v, steps));
    else if (action === 'fuse-reset') setFuseLatched(false);
    // Đợt A3: bấm từng LED đảo cực LED đó trong lõi; bấm giữa cặp
    // LED chuyển AC↔DC (cặp LED mắc trực tiếp nguồn, P2-1 làn D).
    else if (action === 'led-flip-a') { if (steps % 2 !== 0) setLedAFlipped((v) => !v); }
    else if (action === 'led-flip-b') { if (steps % 2 !== 0) setLedBFlipped((v) => !v); }
    else if (action === 'led-kind') setKind((v) => (v === 'AC' ? 'DC' : 'AC'));
    // TLN kẹp tại nấc biên, không quay vòng (oracle A3-TLN5/F1).
    else if (action === 'tln-tx-voltage') setTxU((v) => stepOnGrid(TLN_TX_VOLTAGE_GRID_V, v, steps));
    else if (action === 'tln-line-r') setTxR((v) => stepOnGrid(TLN_LINE_OHMS_GRID, v, steps));
  });
  useEffect(() => {
    props.onState({
      ledA, ledB, fuseTripped, u1V: u1, u2V, p2W,
      ledAlternating: kind === 'AC' && freq < 10 && ledA > 0.01 && ledB > 0.01,
      ledFreqHz: freq, txCurrentA: tx.currentA, trfN1: n1, trfN2: n2, txVoltageV: txU,
      txLoadVoltageV: tx.loadVoltageV, acIsDc: kind === 'DC',
      ledAFlipped, ledBFlipped,
      ledPhaseA: res.ledOrientationA, ledPhaseB: res.ledOrientationB,
      txLineOhms: txR, txInvalid: tx.invalid,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledA, ledB, fuseTripped, u1, u2V, p2W, kind, freq, tx.currentA, tx.loadVoltageV, n1, n2, txU, ledAFlipped, ledBFlipped, res.ledOrientationA, res.ledOrientationB, txR, tx.invalid]);
  const check = () => {
    const r = evaluateAcTask(task, parseFloat(ans[0].replace(',', '.')), parseFloat(ans[1].replace(',', '.')), parseFloat(ans[2].replace(',', '.')));
    setFb(r.passed ? `Đúng ${r.correct}/${r.total}. U₂/U₁ = N₂/N₁; hao phí truyền tải ∝ I²R nên tăng U 10 lần (cùng P) giảm hao phí 100 lần.` : `Mới đúng ${r.correct}/${r.total} — dùng U₂ = U₁·N₂/N₁ và I₂ = U₂/R.`);
    if (r.passed) props.onPassed();
  };
  return (
    <div className="mt-3 space-y-3 text-sm">
      <p className="rounded-lg bg-emerald-900/40 p-2">Thao tác ngay trên model: kéo núm U₁/f của nguồn, bấm cuộn sơ cấp/thứ cấp đổi số vòng (nhãn vòng in trên đế đổi theo), bấm từng LED để đảo cực LED đó (nhãn +/− tại đế đổi theo), bấm giữa cặp LED chuyển AC↔DC, bấm tải truyền tải đổi nấc U truyền, bấm hộp R dây đổi điện trở đường dây, bấm cầu chì vàng trên đế biến áp/LED để đặt lại khi ngắt. Cặp LED mắc trực tiếp đầu ra nguồn (thí nghiệm phân biệt AC/DC), không qua biến áp. Kéo thân thiết bị (ngoài bộ phận điều khiển) vẫn di chuyển thiết bị.</p>
      <div className="flex flex-wrap gap-2" aria-label="Thao tác trực tiếp bằng bàn phím">
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setU1((v) => stepClamped(v, 1, 0, 12, 1))}>Núm U₁ +1 V</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setU1((v) => stepClamped(v, -1, 0, 12, 1))}>Núm U₁ −1 V</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setN2((v) => cycleSteps([200, 400, 800], v, 1))}>Cuộn thứ cấp: nấc vòng tiếp</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setKind((v) => (v === 'AC' ? 'DC' : 'AC'))}>Cặp LED: chuyển AC↔DC</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setLedAFlipped((v) => !v)}>Đảo cực LED A{ledAFlipped ? ' (đang đảo)' : ''}</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setLedBFlipped((v) => !v)}>Đảo cực LED B{ledBFlipped ? ' (đang đảo)' : ''}</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setTxU((v) => stepOnGrid(TLN_TX_VOLTAGE_GRID_V, v, 1))}>Truyền tải: nấc U tăng</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setTxU((v) => stepOnGrid(TLN_TX_VOLTAGE_GRID_V, v, -1))}>Truyền tải: nấc U giảm</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setTxR((v) => stepOnGrid(TLN_LINE_OHMS_GRID, v, 1))}>Truyền tải: nấc R dây tăng</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setTxR((v) => stepOnGrid(TLN_LINE_OHMS_GRID, v, -1))}>Truyền tải: nấc R dây giảm</button>
        <button type="button" disabled={!fuseTripped} className={`${btnCls} focus:outline-2 focus:outline-emerald-300 disabled:opacity-40`} onClick={() => setFuseLatched(false)}>Đặt lại/thay cầu chì</button>
      </div>
      <p>Nguồn AC cách li hạ áp 0–12 V trên bàn (không điện lưới). η biến áp = 0,85 GIẢ ĐỊNH; số vòng GIẢ ĐỊNH thiết kế. Thẻ an toàn: không chạm điện lưới; tác dụng sinh lí chỉ học qua thẻ kiến thức, ngưỡng dòng CHƯA KIỂM CHỨNG nên không đưa số.</p>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Loại nguồn" className={inputCls} value={kind} onChange={(e) => setKind(e.target.value as 'AC' | 'DC')}><option value="AC">Nguồn AC</option><option value="DC">Nguồn DC</option></select>
        <label>U₁ {u1} V <input type="range" min={0} max={12} step={1} value={u1} onChange={(e) => setU1(+e.target.value)} /></label>
        <label>f {freq} Hz <input type="range" min={1} max={50} step={1} value={freq} onChange={(e) => setFreq(+e.target.value)} /></label>
        <label>N₁ <select className={inputCls} value={n1} onChange={(e) => setN1(+e.target.value)}>{[200, 400, 800].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>N₂ <select className={inputCls} value={n2} onChange={(e) => setN2(+e.target.value)}>{[200, 400, 800].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Tải <select className={inputCls} value={load === null ? 'open' : load} onChange={(e) => setLoad(e.target.value === 'open' ? null : +e.target.value)}><option value="open">Hở mạch</option>{[6, 12, 24].map((n) => <option key={n} value={n}>{n} Ω</option>)}</select></label>
        <label><input type="checkbox" checked={core} onChange={(e) => setCore(e.target.checked)} /> Có lõi thép</label>
        <label><input type="checkbox" checked={short} onChange={(e) => setShort(e.target.checked)} /> Nối tắt (ngắn mạch)</label>
        <label>Thang đo <select className={inputCls} value={meterMode} onChange={(e) => setMeterMode(e.target.value as 'AC' | 'DC')}><option value="AC">AC</option><option value="DC">DC</option></select></label>
      </div>
      <div className="rounded-xl bg-slate-800 p-3">
        U₂ = {fmt(res.u2V)} V · I₂ = {fmt(res.i2A)} A · P₂ = {fmt(res.p2W)} W · P₁ = {fmt(res.p1W)} W · I₁ = {fmt(res.i1A)} A{res.primaryCurrentSimplified ? ' (đơn giản hóa — xem cảnh báo dưới)' : ''} · hao phí = {fmt(res.lossW)} W · vôn kế đọc {fmt(meter.readingV)} V
        <span className="ml-2">{ledStatusVi(res, kind, freq)}</span>
        {res.fuseTripped && <span className="ml-2 font-bold text-rose-300">Cầu chì đã ngắt</span>}
      </div>
      <p className="rounded-lg bg-slate-800 p-2">
        Cầu chì sơ cấp ngưỡng {fmt(PRIMARY_FUSE_LIMIT_A, 1)} A <b>GIẢ ĐỊNH MÔ HÌNH</b> (không phải định mức thật):
        {res.fuseTripped
          ? <> đã ngắt{res.fuseReason === 'primary-overcurrent' ? <> vì I₁ đòi ≈ {fmt(res.i1DemandA)} A</> : res.fuseReason === 'short-circuit' ? ' vì nối tắt thứ cấp' : ' và đang chốt'} — sửa nguyên nhân (bỏ nối tắt, giảm U₁/tỉ số vòng hoặc tăng điện trở tải) rồi bấm “Đặt lại/thay cầu chì”; đổi thanh trượt không tự nối lại.</>
          : <> chưa ngắt (I₁ hiện {fmt(res.i1A)} A).</>}
        {' '}Cặp LED mắc trực tiếp đầu ra nguồn (sau cầu chì) nên tắt khi cầu chì ngắt, cả DC lẫn AC; DC ổn định không tạo U₂ thứ cấp nhưng LED anode phía + vẫn sáng.
      </p>
      {[...res.warningsVi, meter.warningVi].filter(Boolean).map((w, i) => <p key={i} className="rounded-lg bg-rose-900/50 p-2 text-rose-200">{w}</p>)}
      <div className="rounded-xl bg-slate-800 p-3">
        Mô hình truyền tải thu nhỏ GIẢ ĐỊNH (P gửi đi = 2 200 W ở đầu gửi; bấm tải trên model đổi 5 nấc U truyền, bấm hộp R dây đổi 5 nấc điện trở đường dây, kẹp tại nấc biên không quay vòng — số mô hình thu nhỏ, không phải điện lưới thật):
        <label className="ml-2">U truyền <select className={inputCls} value={txU} onChange={(e) => setTxU(+e.target.value)}>{TLN_TX_VOLTAGE_GRID_V.map((v) => <option key={v} value={v}>{v.toLocaleString('vi-VN')} V</option>)}</select></label>
        <label className="ml-2">R dây <select className={inputCls} value={txR} onChange={(e) => setTxR(+e.target.value)}>{TLN_LINE_OHMS_GRID.map((v) => <option key={v} value={v}>{v} Ω</option>)}</select></label>
        {' '}Đầu gửi: U = {fmt(txU, 0)} V, P gửi đi = 2 200 W · I = {fmt(tx.currentA)} A · P hao phí = {fmt(tx.lossW, 0)} W · Đầu nhận: U tải = {tx.invalid ? '—' : `${fmt(tx.loadVoltageV, 0)} V`} · P tải nhận = {tx.invalid ? '—' : `${fmt(tx.loadPowerW, 0)} W`}
        {tx.warningVi && <span className="text-rose-300"> {tx.warningVi}</span>}
      </div>
      <p className="rounded-xl bg-sky-900/40 p-3">{task.promptVi}</p>
      <div className="flex flex-wrap gap-2">
        {['U₂ (V)', 'I₂ (A)', 'Hao phí giảm (lần)'].map((label, i) => (
          <label key={label}>{label} <input className={inputCls} inputMode="decimal" value={ans[i]} onChange={(e) => { const a = [...ans]; a[i] = e.target.value; setAns(a); }} /></label>
        ))}
        <button type="button" className="rounded-lg bg-emerald-600 px-4 py-1.5 font-bold" onClick={check}>Kiểm tra</button>
        <button type="button" className={btnCls} onClick={() => { setSeed(Math.floor(Math.random() * 1e9)); setAns(['', '', '']); setFb(null); }}>Mẫu mới</button>
      </div>
      {fb && <p className="rounded-lg bg-slate-800 p-3">{fb}</p>}
    </div>
  );
}

function RenewablePanel(props: { onPassed: () => void; onState: (s: CoreVisualState) => void }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const task = useMemo(() => buildRenewableTask(seed), [seed]);
  const [g, setG] = useState(1000); const [theta, setTheta] = useState(0); const [shade, setShade] = useState(0);
  // Đợt A3: U điểm làm việc pin (mặc định 5 V = điểm MPPT lõi quét).
  const [pvU, setPvU] = useState(5);
  const [wind, setWind] = useState(5); const [yaw, setYaw] = useState(0);
  const [head, setHead] = useState(0.5); const [flowLs, setFlowLs] = useState(0.2);
  // Đợt A3: mức mở van 0–100% thật trong lõi (không chỉ hai trạng thái).
  const [valvePct, setValvePct] = useState(100);
  const [ans, setAns] = useState(['', '', '']); const [fb, setFb] = useState<string | null>(null);
  const solar = solveSolar({ irradianceWm2: g, areaM2: 0.02, efficiency: 0.2, thetaDeg: theta, shadeFraction: shade / 100, loadConnected: true, shortCircuit: false, operatingVoltageV: pvU });
  const windR = solveWind({ windMps: wind, rotorDiameterM: 0.3, cp: 0.35, generatorEfficiency: 0.8, yawDeg: yaw });
  const hydro = solveHydro({ flowM3s: flowLs / 1000, headM: head, efficiency: 0.5, valveOpenFraction: valvePct / 100 });
  useDirectControl(({ action, steps }) => {
    if (action === 'pv-theta') setTheta((v) => stepClamped(v, steps, 0, 120, 10));
    else if (action === 'pv-load-u') setPvU((v) => stepClamped(v, steps, 0, 10, 0.5));
    else if (action === 'wtb-yaw') setYaw((v) => stepClamped(v, steps, 0, 90, 10));
    else if (action === 'wtb-wind') setWind((v) => stepClamped(v, steps, 0, 15, 1));
    else if (action === 'htb-valve') setValvePct((v) => stepClamped(v, steps, 0, 100, 25));
  });
  useEffect(() => {
    props.onState({
      solarThetaDeg: theta, solarPowerW: solar.loadPowerW,
      solarVoltageV: solar.operatingVoltageV, solarCurrentA: solar.operatingCurrentA,
      windPowerW: windR.electricPowerW, windSpinning: windR.spinning, windYawDeg: yaw,
      windSpeedMps: wind, windCosTheta: windR.cosThetaFactor, windOmegaRadS: windR.omegaRadS,
      hydroPowerW: hydro.powerW, hydroValveOpen: valvePct > 0, hydroHeadM: head,
      hydroValveFraction: hydro.valveOpenFraction, hydroOmegaRadS: hydro.omegaRadS,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theta, solar.loadPowerW, solar.operatingVoltageV, solar.operatingCurrentA, windR.electricPowerW, windR.spinning, windR.cosThetaFactor, windR.omegaRadS, yaw, wind, hydro.powerW, hydro.valveOpenFraction, hydro.omegaRadS, valvePct, head]);
  const check = () => {
    const r = evaluateRenewableTask(task, parseFloat(ans[0].replace(',', '.')), parseFloat(ans[1].replace(',', '.')), parseFloat(ans[2].replace(',', '.')));
    setFb(r.passed ? `Đúng ${r.correct}/${r.total}. P pin = η·G·A·cosθ; P gió ∝ v³; P thủy = ηρgQH. Luôn ghi điều kiện đo kèm P.` : `Mới đúng ${r.correct}/${r.total} — kiểm tra cosθ, v³ và đổi L/s sang m³/s.`);
    if (r.passed) props.onPassed();
  };
  return (
    <div className="mt-3 space-y-3 text-sm">
      <p className="rounded-lg bg-emerald-900/40 p-2">Thao tác ngay trên model: kéo mép xa tấm pin đổi θ, kéo hộp đấu dây pin đổi U điểm làm việc (nhãn U/I trên hộp đổi theo), kéo nacelle tuabin đổi hướng gió, kéo quạt tạo gió đổi v (nhãn v in trên quạt đổi theo, máy đo gió quay theo v), kéo/bấm tay van đổi mức mở 0–100% từng 25%. Kéo thân thiết bị (cánh rotor, mặt tấm pin, đế) vẫn di chuyển thiết bị.</p>
      <div className="flex flex-wrap gap-2" aria-label="Thao tác trực tiếp bằng bàn phím">
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setTheta((v) => stepClamped(v, 1, 0, 120, 10))}>Tấm pin θ +10°</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setTheta((v) => stepClamped(v, -1, 0, 120, 10))}>Tấm pin θ −10°</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setPvU((v) => stepClamped(v, 1, 0, 10, 0.5))}>Pin U điểm làm việc +0,5 V</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setPvU((v) => stepClamped(v, -1, 0, 10, 0.5))}>Pin U điểm làm việc −0,5 V</button>
        <button type="button" disabled={solar.pmaxW === 0} className={`${btnCls} focus:outline-2 focus:outline-emerald-300 disabled:opacity-40`} onClick={() => setPvU(solar.uMpV)}>Pin về điểm MPPT</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setYaw((v) => stepClamped(v, 1, 0, 90, 10))}>Tuabin lệch hướng +10°</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setWind((v) => stepClamped(v, 1, 0, 15, 1))}>Quạt gió v +1 m/s</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setWind((v) => stepClamped(v, -1, 0, 15, 1))}>Quạt gió v −1 m/s</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setValvePct((v) => stepClamped(v, 1, 0, 100, 25))}>Van thủy điện +25%</button>
        <button type="button" className={`${btnCls} focus:outline-2 focus:outline-emerald-300`} onClick={() => setValvePct((v) => stepClamped(v, -1, 0, 100, 25))}>Van thủy điện −25%</button>
      </div>
      <p>Pin A = 0,02 m², η = 0,20; tuabin D = 0,30 m, Cp = 0,35, η máy = 0,80; thủy η = 0,50 — đều GIẢ ĐỊNH mô hình bàn, Chưa đo. Mốc nắng chuẩn STC 1 000 W/m² (IEC 60904-3).</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-800 p-3">
          <b>Pin mặt trời</b>
          <label className="block">G {g} W/m² <input type="range" min={0} max={1000} step={100} value={g} onChange={(e) => setG(+e.target.value)} /></label>
          <label className="block">θ {theta}° <input type="range" min={0} max={120} step={10} value={theta} onChange={(e) => setTheta(+e.target.value)} /></label>
          <label className="block">Che bóng {shade}% <input type="range" min={0} max={100} step={10} value={shade} onChange={(e) => setShade(+e.target.value)} /></label>
          <label className="block">U điểm làm việc {fmt(pvU, 1)} V <input type="range" min={0} max={10} step={0.5} value={pvU} onChange={(e) => setPvU(+e.target.value)} /></label>
          Điểm làm việc: U = {fmt(solar.operatingVoltageV)} V · I = {fmt(solar.operatingCurrentA, 3)} A · P = U·I = {fmt(solar.loadPowerW)} W
          <span className="block">Pmax (MPPT — lõi quét U bước 0,01 V trên đường I–V) = {fmt(solar.pmaxW)} W tại U<sub>mp</sub> = {solar.pmaxW > 0 ? `${fmt(solar.uMpV)} V` : '—'}, I<sub>mp</sub> = {solar.pmaxW > 0 ? `${fmt(solar.iMpA, 3)} A` : '—'} · P/Pmax = {solar.mpptRatio === null ? '—' : `${fmt(solar.mpptRatio * 100, 1)}%`}</span>
          <span className="block">Hệ số cosθ = {fmt(solar.cosThetaFactor)} <b>GIẢ ĐỊNH MÔ HÌNH</b> (θ là góc giữa tia nắng và pháp tuyến panel, kẹp 0 khi θ ≥ 90°); đường I–V tuyến tính V<sub>oc</sub> = {fmt(solar.vocV, 1)} V <b>GIẢ ĐỊNH MÔ HÌNH</b>. Tới {fmt(solar.incidentW)} W, hao phí {fmt(solar.lossW)} W.</span>
        </div>
        <div className="rounded-xl bg-slate-800 p-3">
          <b>Tuabin gió</b>
          <label className="block">v {wind} m/s <input type="range" min={0} max={15} step={1} value={wind} onChange={(e) => setWind(+e.target.value)} /></label>
          <label className="block">Lệch hướng {yaw}° <input type="range" min={0} max={90} step={10} value={yaw} onChange={(e) => setYaw(+e.target.value)} /></label>
          P điện = {fmt(windR.electricPowerW)} W (P gió {fmt(windR.windPowerW)} W){windR.spinning ? ' · đang quay' : ' · chưa quay'}
          <span className="block">Hệ số cosθ = {fmt(windR.cosThetaFactor)} <b>GIẢ ĐỊNH MÔ HÌNH</b> (θ là góc lệch hướng gió, kẹp 0 khi θ ≥ 90°) · ω rotor = {fmt(windR.omegaRadS, 1)} rad/s <b>GIẢ ĐỊNH MÔ HÌNH</b> theo P (sàn 2 rad/s khi đang quay, 0 khi dừng; quay khi v ≥ 2 m/s và cosθ &gt; 0,05 — ngưỡng GIẢ ĐỊNH).</span>
        </div>
        <div className="rounded-xl bg-slate-800 p-3">
          <b>Thủy điện nhỏ</b>
          <label className="block">H {fmt(head, 1)} m <input type="range" min={0} max={1} step={0.1} value={head} onChange={(e) => setHead(+e.target.value)} /></label>
          <label className="block">Q {fmt(flowLs, 1)} L/s <input type="range" min={0} max={0.5} step={0.1} value={flowLs} onChange={(e) => setFlowLs(+e.target.value)} /></label>
          <label className="block">Mức mở van {valvePct}% <input type="range" min={0} max={100} step={25} value={valvePct} onChange={(e) => setValvePct(+e.target.value)} /></label>
          P = {fmt(hydro.powerW)} W · Q qua tuabin = {fmt(hydro.effectiveFlowM3s * 1000, 3)} L/s (tỉ lệ mức mở van <b>GIẢ ĐỊNH MÔ HÌNH</b>) · ω bánh công tác = {fmt(hydro.omegaRadS, 1)} rad/s <b>GIẢ ĐỊNH MÔ HÌNH</b> theo P (0 khi P = 0)
        </div>
      </div>
      {[...solar.warningsVi, ...windR.warningsVi, ...hydro.warningsVi].map((w, i) => <p key={i} className="rounded-lg bg-rose-900/50 p-2 text-rose-200">{w}</p>)}
      <p className="rounded-xl bg-sky-900/40 p-3">{task.promptVi}</p>
      <div className="flex flex-wrap gap-2">
        {['P pin (W)', 'P gió gấp (lần)', 'P thủy (W)'].map((label, i) => (
          <label key={label}>{label} <input className={inputCls} inputMode="decimal" value={ans[i]} onChange={(e) => { const a = [...ans]; a[i] = e.target.value; setAns(a); }} /></label>
        ))}
        <button type="button" className="rounded-lg bg-emerald-600 px-4 py-1.5 font-bold" onClick={check}>Kiểm tra</button>
        <button type="button" className={btnCls} onClick={() => { setSeed(Math.floor(Math.random() * 1e9)); setAns(['', '', '']); setFb(null); }}>Mẫu mới</button>
      </div>
      {fb && <p className="rounded-lg bg-slate-800 p-3">{fb}</p>}
    </div>
  );
}

function TimelinePanel(props: { onPassed: () => void; onState: (s: CoreVisualState) => void }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const task = useMemo(() => buildTimelineTask(seed), [seed]);
  const [answers, setAnswers] = useState<(string | null)[]>(() => task.expectedIds.map(() => null));
  const [picked, setPicked] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const [fb, setFb] = useState<string | null>(null);
  const reset = (s: number) => { setSeed(s); const t = buildTimelineTask(s); setAnswers(t.expectedIds.map(() => null)); setPicked(null); setFb(null); };
  const [cursorId, setCursorId] = useState<string | null>(null);
  const place = (id: string, slot: number) => {
    const next = answers.map((a) => (a === id ? null : a));
    next[slot] = id; setAnswers(next); setPicked(null); setCursorId(id);
  };
  const cursorEvent = cursorId ? eventById(cursorId) : null;
  const cursorFraction = cursorEvent
    ? (zoom ? zoomFraction(cursorEvent.ageYears) : timelineFraction(cursorEvent.ageYears)) : null;
  useEffect(() => {
    // Con trỏ 3D trên thanh tuyến tính luôn theo tỉ lệ thật toàn thanh.
    if (cursorEvent) props.onState({ timelineFraction: timelineFraction(cursorEvent.ageYears) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorId]);
  const check = () => {
    const r = evaluateTimelineTask(task, answers);
    setFb(r.passed ? `Đúng ${r.correct}/${r.total}. Trên thanh tuyến tính 1 m, Homo sapiens chỉ cách đầu hiện tại ~0,066 mm — đó là bài học tỉ lệ.` : `Mới đúng ${r.correct}/${r.total} vị trí — so tuổi từng mốc, mốc cũ hơn nằm trái hơn.`);
    if (r.passed) props.onPassed();
  };
  return (
    <div className="mt-3 space-y-3 text-sm">
      <p>Kéo thẻ mốc vào ô thứ tự cũ → mới, hoặc bấm thẻ rồi bấm ô. Hình trên thẻ là hình minh họa, không phải ảnh thật. Mốc CHƯA KIỂM CHỨNG chỉ để khám phá, không chấm.</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btnCls} onClick={() => setZoom(!zoom)}>{zoom ? 'Về tỉ lệ tuyến tính toàn thanh' : `Phóng đại 600 triệu năm cuối (×${fmt(ZOOM_FACTOR, 1)})`}</button>
        {zoom && <span className="font-bold text-amber-300">Đang phóng đại — không còn tỉ lệ tuyến tính toàn thanh</span>}
      </div>
      <div className="relative h-14 rounded-xl bg-gradient-to-r from-rose-900 via-amber-800 to-emerald-900" aria-label="Thanh dòng thời gian">
        {TIMELINE_EVENTS.map((e) => {
          const f = zoom ? zoomFraction(e.ageYears) : timelineFraction(e.ageYears);
          if (zoom && e.ageYears > 600e6) return null;
          return <span key={e.id} title={`${e.nameVi} — ${e.ageLabelVi}`} className="absolute top-1 h-12 w-0.5 bg-white/80" style={{ left: `${f * 100}%` }} />;
        })}
        {cursorFraction !== null && !(zoom && cursorEvent!.ageYears > 600e6) && (
          <span className="absolute top-0 h-14 w-1 bg-yellow-300" style={{ left: `${cursorFraction * 100}%` }} aria-label="Con trỏ mốc đang chọn" />
        )}
        <span className="absolute bottom-0 left-1 text-[11px]">{zoom ? '600 triệu năm trước' : '4,54 tỉ năm trước'}</span>
        <span className="absolute bottom-0 right-1 text-[11px]">nay</span>
      </div>
      {cursorEvent && (
        <p className="text-xs">Con trỏ: <b>{cursorEvent.nameVi}</b> — {cursorEvent.ageLabelVi}
          {zoom && cursorEvent.ageYears > 600e6 ? ' (ngoài cửa sổ phóng đại 600 triệu năm)' : ''}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {task.expectedIds.map((_, i) => (
          <button key={i} type="button"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); place(e.dataTransfer.getData('text/plain'), i); }}
            onClick={() => { if (picked) place(picked, i); else { const n = [...answers]; n[i] = null; setAnswers(n); } }}
            className={`min-h-16 w-32 rounded-xl border-2 px-2 py-2 text-left ${answers[i] ? 'border-emerald-400 bg-emerald-900/40' : 'border-dashed border-slate-500 bg-slate-800'}`}>
            <span className="block text-[11px] text-slate-400">Vị trí {i + 1}</span>
            <span className="block text-xs font-bold">{answers[i] ? eventById(answers[i]!).nameVi : '…'}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {task.trayIds.map((id) => (
          <button key={id} type="button" draggable={!answers.includes(id)}
            onDragStart={(e) => e.dataTransfer.setData('text/plain', id)}
            onClick={() => { setPicked(picked === id ? null : id); setCursorId(id); }} disabled={answers.includes(id)}
            className={`rounded-lg px-3 py-2 text-left text-xs font-bold ${answers.includes(id) ? 'bg-slate-800 text-slate-600 line-through' : picked === id ? 'bg-amber-500 text-black' : 'bg-sky-700 hover:bg-sky-600'}`}>
            {eventById(id).nameVi}
          </button>
        ))}
      </div>
      <details className="rounded-xl bg-slate-800 p-3">
        <summary className="cursor-pointer font-bold">Thẻ mốc: bằng chứng + nguồn + độ không chắc chắn</summary>
        <ul className="mt-2 space-y-1">
          {TIMELINE_EVENTS.map((e) => <li key={e.id}><b>{e.nameVi}</b> — {e.ageLabelVi}. {e.evidenceVi} <i>Nguồn: {e.sourceVi}.</i></li>)}
        </ul>
        <p className="mt-2">Chim là khủng long còn sống; người và tinh tinh hiện nay có tổ tiên chung.</p>
      </details>
      <div className="flex gap-2">
        <button type="button" className="rounded-lg bg-emerald-600 px-4 py-1.5 font-bold" onClick={check}>Kiểm tra</button>
        <button type="button" className={btnCls} onClick={() => reset(Math.floor(Math.random() * 1e9))}>Mẫu mới</button>
      </div>
      {fb && <p className="rounded-lg bg-slate-800 p-3">{fb}</p>}
    </div>
  );
}

export function AcRenewableTimelineLabModal(props: {
  lessonId: string;
  onClose: () => void;
  onPassed: (lessonId: string, seed: number) => void;
  onState: (s: CoreVisualState) => void;
}) {
  const seedRef = useMemo(() => Math.floor(Math.random() * 1e9), []);
  const passed = () => props.onPassed(props.lessonId, seedRef);
  const [collapsed, setCollapsed] = useState(false);
  // Panel neo cạnh (đặc tả §3): không phủ model — desktop neo phải
  // tối đa 26rem, khổ hẹp dải dưới tối đa 55vh; vùng ngoài panel
  // trong suốt với chuột/chạm để thao tác trực tiếp trên model 3D.
  // Thu gọn giữ panel mounted (state lõi không đổi, model vẫn chỉnh
  // được); đóng hẳn mới gỡ.
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-end sm:items-stretch" role="dialog" aria-label={TITLES[props.lessonId] ?? props.lessonId}>
      <div className="pointer-events-auto flex max-h-[55vh] w-full flex-col overflow-y-auto rounded-t-2xl bg-slate-900/95 p-4 text-slate-100 shadow-xl sm:max-h-none sm:w-[26rem] sm:rounded-none sm:p-5">
        <button type="button" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}
          className="mb-2 self-end rounded-lg bg-slate-700 px-3 py-1.5 text-sm font-bold hover:bg-slate-600 focus:outline-2 focus:outline-emerald-300">
          {collapsed ? 'Mở panel điều khiển' : 'Thu gọn panel (model vẫn chỉnh được)'}
        </button>
        <div className={collapsed ? 'hidden' : undefined}>
          <Header lessonId={props.lessonId} onClose={props.onClose} />
          {props.lessonId.includes('bai15') && <AcPanel onPassed={passed} onState={props.onState} />}
          {props.lessonId.includes('bai17') && <RenewablePanel onPassed={passed} onState={props.onState} />}
          {props.lessonId.includes('bai51') && <TimelinePanel onPassed={passed} onState={props.onState} />}
        </div>
      </div>
    </div>
  );
}
