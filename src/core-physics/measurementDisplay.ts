/**
 * OPENLAB 3D — Vòng 6 (C): SI/GUM — Hiển thị số đo kèm độ không đảm bảo.
 *
 * Phạm vi vòng này (KHÔNG làm lan truyền GUM đầy đủ qua công thức tính gián
 * tiếp, vd ρ = m/V — để vòng sau):
 *  - `formatWithUncertainty(q, leastCount?)` làm kiểu hiển thị chuẩn cho một
 *    số đo trực tiếp: "123,45 ± 0,02 g (k = 2)" (dấu phẩy vi-VN).
 *  - Số chữ số thập phân = số chữ số của ĐCNN (khi có leastCount), nếu không
 *    thì = số chữ số của độ không đảm bảo đã cho.
 *  - U95 làm tròn LÊN tới 1 đơn vị ĐCNN (không bao giờ nói thấp hơn thực tế).
 *  - 3 số đo thí điểm (BAL / CYL / VOL-DMM): U95 tính 1 lần đọc (uA = 0) từ
 *    entry TT38 trong `TT38_METROLOGY_CATALOG` qua
 *    `IsoGUMMetrologyEngine.evaluateMeasurement` — KHÔNG tính lại tay, và
 *    KHÔNG dùng `calculateLoadcellResponse` (hàm đó chỉ trả đáp ứng động học
 *    loadcell, không có U95).
 *  - Số liệu GUM đã tính (đọc 1 lần, uA = 0):
 *      BAL: uB_res = 0,005/√3, uB_inst = 0,02/√3 → uc ≈ 0,0119 → U95 ≈ 0,0238
 *             → làm tròn lên theo ĐCNN 0,01 g → ± 0,03 g.
 *             (Lưu ý: "± 0,02 g" trong đề bài là sai số dụng cụ, không phải U95.)
 *      CYL: uB_res = uB_inst = 0,5/√3 → uc ≈ 0,4082 → U95 ≈ 0,8165
 *             → làm tròn lên theo ĐCNN 1 ml → ± 1 ml; giá trị "90 ml"
 *             (0 chữ số thập phân theo ĐCNN 1 ml, không phải "90,0 ml").
 *      DMM/VOL: giống BAL (ĐCNN 0,01 V, sai số dụng cụ 0,02 V theo TT38
 *             DIGITAL_MULTIMETER_DMM) → U95 ≈ 0,0238 → ± 0,03 V.
 *  - Thiết bị đo mà catalog không có sai số dụng cụ: hiển thị "± chưa rõ",
 *    không bịa số.
 */

import { QuantityValue } from '../domain/types';
import {
  IsoGUMMetrologyEngine,
  TT38_METROLOGY_CATALOG,
} from './IsoGUMMetrologyEngine';
// Vong 7 (C) i18n — dinh dang so theo locale thay vi hard-code dau phay vi-VN.
import { formatLocalizedNumber, translate, type Lang } from '../i18n/LanguageContext';
// 12/12/2026: số đọc thí điểm hiển thị mang sai số dụng cụ 0,01–0,2%.
import { applyInstrumentError } from './instrumentError';
// Tồn dư P1 kiểm định lại rót/khuấy 21/12: thiếu state mực = Chưa đo.
import { displayLiquidMl } from '../hand-tracking/handPourStir';

/** Hệ số phủ chuẩn cho U95 (độ tin cậy 95,45%). */
export const MEASUREMENT_COVERAGE_FACTOR_K = 2;

/** Nguồn gốc số liệu U95 cho từng dụng cụ thí điểm. */
export type PilotInstrumentKey = 'BAL' | 'CYL' | 'DMM';

export interface PilotInstrumentSpec {
  /** Khóa entry trong TT38_METROLOGY_CATALOG. */
  tt38Key: keyof typeof TT38_METROLOGY_CATALOG;
  /** Các assetId dùng chung spec này. */
  assetIds: string[];
  labelVi: string;
  /** Chuỗi nguồn hiển thị cho giáo viên/học sinh. */
  sourceVi: string;
}

export const PILOT_INSTRUMENTS: Record<PilotInstrumentKey, PilotInstrumentSpec> = {
  BAL: {
    tt38Key: 'DIGITAL_BALANCE_200G',
    assetIds: ['OL3D-EQP-BAL-0001'],
    labelVi: 'Cân điện tử',
    sourceVi: 'TT38 DIGITAL_BALANCE_200G (Thông tư 38/2021/TT-BGDĐT)',
  },
  CYL: {
    tt38Key: 'GRADUATED_CYLINDER_100ML',
    assetIds: ['OL3D-EQP-CYL-0001'],
    labelVi: 'Ống đong 100 ml',
    sourceVi: 'TT38 GRADUATED_CYLINDER_100ML (Thông tư 38/2021/TT-BGDĐT)',
  },
  DMM: {
    tt38Key: 'DIGITAL_MULTIMETER_DMM',
    assetIds: ['OL3D-EQP-DMM-0001', 'OL3D-EQP-VOL-0001'],
    labelVi: 'Vôn kế / DMM (thang DCV)',
    sourceVi: 'TT38 DIGITAL_MULTIMETER_DMM (Thông tư 38/2021/TT-BGDĐT)',
  },
};

/** Số chữ số thập phân của một số (vd 0,01 → 2; 1 → 0). */
export function decimalsOfNumber(value: number): number {
  if (!Number.isFinite(value)) return 2;
  const str = Math.abs(value).toString();
  if (str.includes('e') || str.includes('E')) {
    // Dạng khoa học (vd 1e-7): đổi về dạng thập phân cố định rồi đếm.
    return decimalsOfNumber(Number(value.toFixed(12)));
  }
  const dotIdx = str.indexOf('.');
  return dotIdx >= 0 ? str.length - dotIdx - 1 : 0;
}

/**
 * Dinh dang so theo locale (Vong 7 (C)): vi-VN dung dau phay thap phan,
 * en-US dung dau cham. Vong 8 (B): them tham so `lang` tuy chon (mac dinh
 * 'vi' de giu hanh vi cu); caller moi truyen lang hien tai thay vi de
 * formatViNumber mac dinh 'vi'. Code moi nen dung formatLocalizedNumber
 * truc tiep khi co san lang.
 */
export function formatViNumber(value: number, decimals: number, lang: Lang = 'vi'): string {
  return formatLocalizedNumber(value, decimals, lang);
}

/**
 * Vòng 16 §5 (2) — Format số cho reasonVi của guard, KHỚP cách translate()
 * format param số (Intl.NumberFormat: minimumFractionDigits 0,
 * maximumFractionDigits `decimals`, không gom nhóm) để check (D) của
 * verify-i18n — translate('vi', reasonKey, reasonParams) === reasonVi —
 * luôn đúng, kể cả khi giá trị là số nguyên (5 → "5", không phải "5,0").
 *
 * KHÁC formatViNumber/formatLocalizedNumber (ép ĐỦ `decimals` chữ số:
 * 5 → "5,0"): mẫu `toFixed` + `.replace('.', ',')` của protractorU95() và
 * formatViNumber dùng ở reasonVi + param số thô sẽ VỠ parity (D) với
 * fixture số nguyên (WF-08 s2b θ=5°, s3g θ=0°, WF-11 s3e t=20 s) vì
 * translate() cho "5"/"0"/"20" trong khi reasonVi ghi "5,0"/"0,0"/"20,0".
 * Số thập phân vẫn dùng dấu phẩy vi-VN (5,5 → "5,5"; 24,5 → "24,5").
 * Dùng cho các site hiển thị NGOÀI công thức LaTeX; trong $...$ giữ dấu
 * chấm và param chuỗi đã format sẵn như cũ (LaTeX dùng chấm ở cả 2 ngôn ngữ).
 */
export function formatViNumberTrimmed(value: number, decimals: number, lang: Lang = 'vi'): string {
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', {
    useGrouping: false,
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Làm tròn U95 LÊN tới bội số nguyên của ĐCNN (tối thiểu 1 ĐCNN).
 * Tránh nhiễu dấu phẩy động bằng cách làm tròn kết quả về đúng số chữ số
 * thập phân của ĐCNN.
 */
export function roundUpToLeastCount(u95: number, leastCount: number): number {
  if (!Number.isFinite(u95) || u95 <= 0) return leastCount;
  if (!Number.isFinite(leastCount) || leastCount <= 0) return u95;
  const decimals = decimalsOfNumber(leastCount);
  const steps = Math.ceil(u95 / leastCount - 1e-9);
  return Number((Math.max(1, steps) * leastCount).toFixed(decimals));
}

/**
 * U95 thô (chưa làm tròn theo ĐCNN) cho một lần đọc duy nhất (uA = 0) theo
 * spec TT38. Dùng `evaluateMeasurement` của engine GUM, không tính lại tay.
 */
export function rawExpandedU95SingleReading(
  tt38Key: keyof typeof TT38_METROLOGY_CATALOG,
  readingValue: number,
): number {
  const spec = TT38_METROLOGY_CATALOG[tt38Key];
  const result = IsoGUMMetrologyEngine.evaluateMeasurement([readingValue], spec);
  return result.expandedU95;
}

export interface PilotUncertainty {
  /** U95 đã làm tròn lên theo ĐCNN. */
  roundedU95: number;
  /** U95 thô trước khi làm tròn (để test/kiểm chứng). */
  rawU95: number;
  decimals: number;
  leastCount: number;
  unit: string;
  sourceVi: string;
  pilotKey: PilotInstrumentKey;
}

/** Tìm spec thí điểm của một asset; null nếu asset không thuộc 3 số đo thí điểm. */
export function pilotSpecForAsset(assetId: string): PilotInstrumentSpec | null {
  const found = (Object.keys(PILOT_INSTRUMENTS) as PilotInstrumentKey[]).find((k) =>
    PILOT_INSTRUMENTS[k].assetIds.includes(assetId),
  );
  return found ? PILOT_INSTRUMENTS[found] : null;
}

/** U95 (đã làm tròn lên theo ĐCNN) cho một số đo thí điểm; null nếu không phải thí điểm. */
export function pilotUncertainty(
  assetId: string,
  readingValue: number,
): PilotUncertainty | null {
  const spec = pilotSpecForAsset(assetId);
  if (!spec) return null;
  const tt38 = TT38_METROLOGY_CATALOG[spec.tt38Key];
  const rawU95 = rawExpandedU95SingleReading(spec.tt38Key, readingValue);
  const decimals = decimalsOfNumber(tt38.leastCount);
  return {
    roundedU95: roundUpToLeastCount(rawU95, tt38.leastCount),
    rawU95,
    decimals,
    leastCount: tt38.leastCount,
    unit: tt38.unit,
    sourceVi: spec.sourceVi,
    pilotKey: (Object.keys(PILOT_INSTRUMENTS) as PilotInstrumentKey[]).find(
      (k) => PILOT_INSTRUMENTS[k] === spec,
    ) as PilotInstrumentKey,
  };
}

/**
 * Định dạng "giá trị ± U95 đơn vị" (không kèm "(k = 2)").
 * - Có `leastCount`: số chữ số thập phân = số chữ số của ĐCNN; U95 làm tròn
 *   lên tới 1 đơn vị ĐCNN.
 * - Không có `leastCount`: số chữ số thập phân = số chữ số của `uncertainty`.
 * - Không có `uncertainty`: "± chưa rõ" — không bịa số.
 * - Vòng 7 (C): `lang` chọn dấu thập phân theo locale (mặc định 'vi' để
 *   giữ nguyên hành vi cũ); "chưa rõ" dịch thành "unknown" khi lang='en'.
 */
export function formatMeasurementWithUncertainty(
  q: QuantityValue,
  leastCount?: number,
  lang: Lang = 'vi',
): string {
  const decimals =
    leastCount !== undefined
      ? decimalsOfNumber(leastCount)
      : q.uncertainty !== undefined
        ? decimalsOfNumber(q.uncertainty)
        : 2;
  const valueStr = formatLocalizedNumber(q.value, decimals, lang);
  if (q.uncertainty === undefined || !Number.isFinite(q.uncertainty)) {
    return `${valueStr} ± ${translate(lang, 'measure.unknown')} ${q.unit}`;
  }
  const step = leastCount ?? Math.pow(10, -decimals);
  const uRounded = roundUpToLeastCount(q.uncertainty, step);
  return `${valueStr} ± ${formatLocalizedNumber(uRounded, decimals, lang)} ${q.unit}`;
}

/** Như trên, kèm "(k = 2)" — vd "123,45 ± 0,03 g (k = 2)". */
export function formatWithUncertainty(
  q: QuantityValue,
  leastCount?: number,
  lang: Lang = 'vi',
): string {
  const base = formatMeasurementWithUncertainty(q, leastCount, lang);
  if (base.includes(`± ${translate('vi', 'measure.unknown')}`) || base.includes(`± ${translate('en', 'measure.unknown')}`)) return base;
  return `${base} (k = ${MEASUREMENT_COVERAGE_FACTOR_K})`;
}

/**
 * Lấy số đọc chính của một dụng cụ thí điểm từ instanceState.
 * - BAL: measuredMassG − tareOffsetG.
 * - CYL: liquidLevelMl + submergedSolidVolumeMl (V₂ đọc được).
 * - DMM/VOL: multimeterValue (viewport) hoặc measuredValue (profile) — chỉ
 *   khi đang ở thang đo điện áp DC (multimeterMode 'V' / dialMode 'DCV_…').
 * Trả null khi không phải thí điểm, không phải thang V, hoặc không có số đọc.
 */
export function pilotReadingValue(
  assetId: string,
  instanceState: Record<string, unknown>,
): number | null {
  const spec = pilotSpecForAsset(assetId);
  if (!spec) return null;
  if (assetId === 'OL3D-EQP-BAL-0001') {
    // Làn C đêm 12/12/2026: khớp LCD (làn 2, 11/12) — tare rồi nhấc vật
    // hiện số ÂM, không kẹp 0; cân tắt nguồn thì không có số đọc (LCD
    // hiện gợi ý bấm nguồn). Thiếu isPoweredOn (fixture cũ) = đang bật.
    if (instanceState.isPoweredOn === false) return null;
    const gross = Number(instanceState.measuredMassG ?? 0);
    const tare = Number(instanceState.tareOffsetG ?? 0);
    if (!Number.isFinite(gross) || !Number.isFinite(tare)) return null;
    return gross - tare;
  }
  if (assetId === 'OL3D-EQP-CYL-0001') {
    // Thiếu state mực = Chưa đo (null), không bịa 50 ml như số đọc thật.
    const level = displayLiquidMl(
      instanceState as {
        baseLiquidLevelMl?: number;
        liquidLevelMl?: number;
      },
    );
    if (level === null) return null;
    const solid = Number(instanceState.submergedSolidVolumeMl ?? 0);
    return level + (Number.isFinite(solid) ? solid : 0);
  }
  // DMM / VOL — chỉ thang điện áp DC mới thuộc thí điểm (dòng/điện trở để vòng sau).
  const dialMode = String(instanceState.dialMode ?? '');
  const multiMode = String(instanceState.multimeterMode ?? '');
  const isVoltageMode =
    (dialMode === '' && multiMode === '') ||
    dialMode.startsWith('DCV') ||
    multiMode === 'V';
  if (!isVoltageMode) return null;
  const val = Number(
    instanceState.multimeterValue ?? instanceState.measuredValue ?? NaN,
  );
  return Number.isFinite(val) ? val : null;
}

/**
 * Chuỗi hiển thị đầy đủ cho Inspector/Viewport của một số đo thí điểm,
 * vd "123,45 ± 0,03 g (k = 2)". Null khi không phải thí điểm / chưa có số đọc.
 * Vòng 7 (C): `lang` chọn dấu thập phân theo locale (mặc định 'vi').
 */
export function pilotFormattedReading(
  assetId: string,
  instanceState: Record<string, unknown>,
  lang: Lang = 'vi',
  instanceId?: string,
): { text: string; sourceVi: string; roundedU95: number; unit: string } | null {
  const trueValue = pilotReadingValue(assetId, instanceState);
  if (trueValue === null) return null;
  const value =
    instanceId !== undefined
      ? applyInstrumentError(assetId, instanceId, trueValue)
      : trueValue;
  const unc = pilotUncertainty(assetId, value);
  if (!unc) return null;
  const q: QuantityValue = {
    value,
    unit: unc.unit,
    uncertainty: unc.rawU95,
    status: 'verified',
  };
  return {
    text: formatWithUncertainty(q, unc.leastCount, lang),
    sourceVi: unc.sourceVi,
    roundedU95: unc.roundedU95,
    unit: unc.unit,
  };
}

/** Badge ngắn "± U95 đơn vị" cho viewport (vd "± 0,03 g"); null nếu không phải thí điểm. */
export function pilotUncertaintyBadge(
  assetId: string,
  readingValue: number,
  lang: Lang = 'vi',
): string | null {
  const unc = pilotUncertainty(assetId, readingValue);
  if (!unc) return null;
  return `± ${formatLocalizedNumber(unc.roundedU95, unc.decimals, lang)} ${unc.unit}`;
}
