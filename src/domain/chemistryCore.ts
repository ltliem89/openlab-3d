/**
 * Đợt 5 KHTN 9 (27/12/2026) — lõi Hóa học bàn thí nghiệm 1, một nguồn
 * sự thật cho Bài 18/19/21/27/30 (WF-31..35): dãy hoạt động kim loại,
 * phản ứng đẩy kim loại khỏi dung dịch muối, kim loại với acid/oxygen/
 * nước, phân loại kim loại/phi kim từ dữ kiện đo, acetic acid yếu
 * (pH từ Ka), tinh bột + iodine. Hiển thị, guard và chấm cùng lõi này.
 * Mẫu ẩn sinh từ seed chống chép đáp án. Mọi phản ứng là MÔ PHỎNG học
 * tập — không hướng dẫn làm thật với kim loại kiềm/acid đặc.
 * Neo KNTT CHƯA KIỂM CHỨNG sách in.
 */

/** Dãy hoạt động hóa học (mức THCS): mạnh → yếu, H làm mốc acid. */
export const ACTIVITY_SERIES = [
  'K', 'Na', 'Ca', 'Mg', 'Al', 'Zn', 'Fe', 'Pb', 'H', 'Cu', 'Ag', 'Au',
] as const;

export function activityRank(symbol: string): number {
  return (ACTIVITY_SERIES as readonly string[]).indexOf(symbol);
}

export interface DisplacementResult {
  reacts: boolean;
  /** K/Na/Ca trong dung dịch nước: phản ứng với nước trước, không đẩy đơn giản. */
  reactsWithWaterFirst: boolean;
  explainVi: string;
}

/**
 * Kim loại + dung dịch muối: kim loại mạnh hơn (đứng trước) đẩy kim loại
 * yếu hơn ra khỏi muối. K/Na/Ca phản ứng với nước trong dung dịch trước
 * nên không thu kim loại đơn giản — ghi rõ, không dạy sai.
 */
export function displacement(metal: string, saltMetal: string): DisplacementResult {
  const rM = activityRank(metal);
  const rS = activityRank(saltMetal);
  if (rM < 0 || rS < 0 || metal === 'H' || saltMetal === 'H') {
    return { reacts: false, reactsWithWaterFirst: false, explainVi: 'Chưa đủ dữ kiện dãy hoạt động cho cặp này' };
  }
  if (['K', 'Na', 'Ca'].includes(metal)) {
    return {
      reacts: false,
      reactsWithWaterFirst: true,
      explainVi: `${metal} phản ứng với nước trong dung dịch trước (tạo bazơ + H₂), không đẩy ${saltMetal} đơn giản — chỉ mô phỏng, tuyệt đối không tự làm thật`,
    };
  }
  if (rM < rS) {
    return {
      reacts: true,
      reactsWithWaterFirst: false,
      explainVi: `${metal} đứng trước ${saltMetal} trong dãy hoạt động nên đẩy ${saltMetal} ra khỏi dung dịch muối`,
    };
  }
  return {
    reacts: false,
    reactsWithWaterFirst: false,
    explainVi: `${metal} đứng sau ${saltMetal} trong dãy hoạt động nên không đẩy được ${saltMetal} khỏi dung dịch muối`,
  };
}

/** Kim loại + acid loãng (HCl/H₂SO₄ loãng): đứng trước H mới giải phóng H₂. */
export function metalWithDiluteAcid(metal: string): { reacts: boolean; explainVi: string } {
  const r = activityRank(metal);
  if (r < 0 || metal === 'H') return { reacts: false, explainVi: 'Chưa đủ dữ kiện' };
  if (r < activityRank('H')) {
    const note = metal === 'Pb'
      ? ' (Pb phản ứng rất chậm, lớp PbCl₂ ít tan bao phủ bề mặt)'
      : '';
    return { reacts: true, explainVi: `${metal} đứng trước H nên phản ứng với acid loãng giải phóng H₂${note}` };
  }
  return { reacts: false, explainVi: `${metal} đứng sau H nên không phản ứng với acid loãng (không giải phóng H₂)` };
}

/** Kim loại + nước lạnh: chỉ K/Na/Ca phản ứng mạnh ở điều kiện thường. */
export function metalWithColdWater(metal: string): { reacts: boolean; explainVi: string } {
  if (['K', 'Na', 'Ca'].includes(metal)) {
    return {
      reacts: true,
      explainVi: `${metal} phản ứng mạnh với nước lạnh tạo bazơ + H₂ — chỉ mô phỏng, tuyệt đối không tự làm thật`,
    };
  }
  if (metal === 'Mg') {
    return { reacts: false, explainVi: 'Mg hầu như không phản ứng với nước lạnh (phản ứng với hơi nước nóng)' };
  }
  return { reacts: false, explainVi: `${metal} không phản ứng với nước lạnh ở điều kiện thường` };
}

/** Kim loại + oxygen khi đun nóng (mức THCS). */
export function metalWithOxygenHeated(metal: string): { reacts: boolean; explainVi: string } {
  if (metal === 'Au') return { reacts: false, explainVi: 'Au không phản ứng với oxygen ngay cả khi đun nóng' };
  if (metal === 'Ag') return { reacts: false, explainVi: 'Ag hầu như không phản ứng với oxygen khi đun nóng thông thường' };
  if (metal === 'Cu') return { reacts: true, explainVi: 'Cu đun nóng trong oxygen tạo CuO màu đen' };
  if (activityRank(metal) >= 0 && metal !== 'H') {
    return { reacts: true, explainVi: `${metal} phản ứng với oxygen khi đun nóng tạo oxide kim loại` };
  }
  return { reacts: false, explainVi: 'Chưa đủ dữ kiện' };
}

export type MetalReagent = 'acid-loang' | 'nuoc-lanh' | 'oxygen-dun-nong' | 'muoi-cu';

export function metalReaction(metal: string, reagent: MetalReagent): { reacts: boolean; explainVi: string } {
  switch (reagent) {
    case 'acid-loang': return metalWithDiluteAcid(metal);
    case 'nuoc-lanh': return metalWithColdWater(metal);
    case 'oxygen-dun-nong': return metalWithOxygenHeated(metal);
    case 'muoi-cu': {
      const d = displacement(metal, 'Cu');
      // Với muối Cu: K/Na/Ca vẫn có hiện tượng (phản ứng nước + kết tủa
      // Cu(OH)₂) nhưng không đẩy Cu — tính "có phản ứng" kèm giải thích.
      return { reacts: d.reacts || d.reactsWithWaterFirst, explainVi: d.explainVi };
    }
  }
}

/** Dữ kiện đo để phân loại kim loại/phi kim (Bài 21). */
export interface ElementData {
  symbol: string;
  nameVi: string;
  stateVi: string;
  conductsElectricity: boolean;
  shiny: boolean;
  oxideNatureVi: 'bazơ' | 'acid' | 'không tạo oxide thường';
  isMetal: boolean;
}

export const ELEMENT_DATA: ElementData[] = [
  { symbol: 'Fe', nameVi: 'sắt', stateVi: 'rắn', conductsElectricity: true, shiny: true, oxideNatureVi: 'bazơ', isMetal: true },
  { symbol: 'Cu', nameVi: 'đồng', stateVi: 'rắn', conductsElectricity: true, shiny: true, oxideNatureVi: 'bazơ', isMetal: true },
  { symbol: 'Al', nameVi: 'nhôm', stateVi: 'rắn', conductsElectricity: true, shiny: true, oxideNatureVi: 'bazơ', isMetal: true },
  { symbol: 'Zn', nameVi: 'kẽm', stateVi: 'rắn', conductsElectricity: true, shiny: true, oxideNatureVi: 'bazơ', isMetal: true },
  { symbol: 'S', nameVi: 'lưu huỳnh', stateVi: 'rắn vàng', conductsElectricity: false, shiny: false, oxideNatureVi: 'acid', isMetal: false },
  { symbol: 'C', nameVi: 'carbon (than chì)', stateVi: 'rắn đen', conductsElectricity: true, shiny: false, oxideNatureVi: 'acid', isMetal: false },
  { symbol: 'O₂', nameVi: 'oxygen', stateVi: 'khí', conductsElectricity: false, shiny: false, oxideNatureVi: 'không tạo oxide thường', isMetal: false },
  { symbol: 'Cl₂', nameVi: 'chlorine', stateVi: 'khí vàng lục', conductsElectricity: false, shiny: false, oxideNatureVi: 'acid', isMetal: false },
  { symbol: 'P', nameVi: 'phosphorus đỏ', stateVi: 'rắn đỏ', conductsElectricity: false, shiny: false, oxideNatureVi: 'acid', isMetal: false },
  { symbol: 'Si', nameVi: 'silicon', stateVi: 'rắn xám', conductsElectricity: true, shiny: true, oxideNatureVi: 'acid', isMetal: false },
];

/**
 * Acetic acid là acid yếu: Ka = 1,8×10⁻⁵ ở 25 °C (giả định ghi nhãn).
 * [H⁺] giải đúng phương trình bậc hai x²/(C−x) = Ka, không xấp xỉ √.
 */
export const ACETIC_KA = 1.8e-5;
export function aceticAcidPh(concentrationM: number): { hPlusM: number; ph: number } {
  const ka = ACETIC_KA;
  const x = (-ka + Math.sqrt(ka * ka + 4 * ka * concentrationM)) / 2;
  return { hPlusM: x, ph: -Math.log10(x) };
}

/** Sản phẩm khí khi acetic acid gặp chất tương ứng (mô phỏng). */
export function aceticAcidGas(partner: string): string {
  if (partner === 'CaCO₃' || partner === 'Na₂CO₃') return 'CO₂';
  if (partner === 'Mg' || partner === 'Zn') return 'H₂';
  return 'Không có khí';
}

/** Nhận biết tinh bột bằng iodine: chỉ tinh bột cho màu xanh tím. */
export function iodineTest(sample: string): { blueViolet: boolean; explainVi: string } {
  if (sample === 'Tinh bột') {
    return { blueViolet: true, explainVi: 'Iodine gặp tinh bột tạo màu xanh tím — phản ứng nhận biết tinh bột' };
  }
  return {
    blueViolet: false,
    explainVi: `${sample} không cho màu xanh tím với iodine (chỉ tinh bột mới có phản ứng này)`,
  };
}


// --- Đợt 6: tách kim loại/hợp kim + hóa hữu cơ phân tử (Bài 20,22-26,28,29) ---
/** Phương pháp tách kim loại theo vị trí dãy hoạt động (mức THCS). */
export function metalExtraction(metal: string): { methodVi: string; explainVi: string } {
  if (['K', 'Na', 'Ca', 'Mg', 'Al'].includes(metal)) {
    return { methodVi: 'Điện phân nóng chảy', explainVi: `${metal} hoạt động mạnh, oxide không bị C/CO khử ở điều kiện thường nên tách bằng điện phân hợp chất nóng chảy (mô phỏng)` };
  }
  if (['Zn', 'Fe', 'Pb', 'Cu'].includes(metal)) {
    return { methodVi: 'Khử oxide bằng C/CO', explainVi: `Oxide của ${metal} bị carbon/CO khử khi đun nóng, ví dụ Fe₂O₃ + 3CO → 2Fe + 3CO₂ (mô phỏng lò)` };
  }
  return { methodVi: 'Có sẵn dạng đơn chất/đẩy khỏi muối', explainVi: `${metal} rất kém hoạt động, thường gặp dạng đơn chất trong tự nhiên hoặc đẩy được khỏi dung dịch muối` };
}
export const ALLOYS: Record<string, string> = {
  'Thép': 'Fe + C (ít carbon)', 'Gang': 'Fe + C (nhiều carbon hơn thép)',
  'Đồng thau': 'Cu + Zn', 'Đuyra': 'Al + Cu', 'Inox': 'Fe + Cr + Ni',
};
/** Ngoại lệ chứa carbon nhưng là hợp chất vô cơ (mức THCS). */
export const INORGANIC_CARBON = ['CO₂', 'CO', 'CaCO₃', 'Na₂CO₃', 'NaHCO₃'];
export function isOrganicCompound(formula: string): boolean {
  if (INORGANIC_CARBON.includes(formula)) return false;
  // Carbon thật: chữ C không đi kèm l (Cl là chlorine, ví dụ NaCl vô cơ).
  return /C(?!l)/.test(formula);
}
/** Phân tích công thức đơn giản C/H/O: đếm nguyên tử từng nguyên tố. */
export function parseCHO(formula: string): { C: number; H: number; O: number } {
  const sub: Record<string, string> = { '₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9','₁₀':'10','₁₁':'11','₁₂':'12' };
  let f = formula;
  for (const [k, v] of Object.entries(sub)) f = f.split(k).join(v);
  // Cộng mọi lần xuất hiện: C2H5OH = C2 H(5+1) O1 (M=46), CH3COOH = C2H4O2.
  // Chặn biên: công thức chứa nguyên tố ngoài C/H/O/Cl (CaCO3, CuSO4,
  // Na2CO3...) bị từ chối rõ ràng thay vì đếm sai lặng lẽ — parser này
  // chỉ cho hợp chất C/H/O, không tái dùng cho muối/oxide.
  // Cl là chlorine: CH3Cl/CCl4 chứa Cl, parser C/H/O không đếm Cl nên
  // khối lượng mol sẽ sai lặng (CH3Cl M thật 50,5) — chặn rõ thay vì
  // bỏ qua Cl. NaCl cũng bị chặn ở vòng dưới qua Na.
  if (/Cl/.test(f)) {
    throw new Error(`parseCHO: công thức "${formula}" chứa Cl ngoài phạm vi C/H/O — không đếm thiếu chlorine`);
  }
  for (const m of f.matchAll(/([A-Z][a-z]?)(\d*)/g)) {
    if (!['C', 'H', 'O'].includes(m[1])) {
      throw new Error(`parseCHO: nguyên tố ${m[1]} ngoài C/H/O trong "${formula}" — không dùng parser này cho muối/oxide`);
    }
  }
  if (/[^A-Za-z0-9]/.test(f)) {
    throw new Error(`parseCHO: công thức "${formula}" có kí tự ngoài phạm vi C/H/O đơn giản`);
  }
  const out = { C: 0, H: 0, O: 0 };
  for (const m of f.matchAll(/(C(?!l)|H|O)(\d*)/g)) {
    out[m[1] as 'C' | 'H' | 'O'] += m[2] ? parseInt(m[2]) : 1;
  }
  return out;
}
/** Khối lượng mol gần đúng C=12, H=1, O=16 (giả định ghi nhãn THCS). */
export function molarMassCHO(formula: string): number {
  const { C, H, O } = parseCHO(formula);
  return 12 * C + 1 * H + 16 * O;
}
export function alkaneFormula(n: number): string {
  const sub = (x: number) => String(x).split('').map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join('');
  return `C${n > 1 ? sub(n) : ''}H${sub(2 * n + 2)}`;
}
/** Đốt alkane: CnH2n+2 + (3n+1)/2 O2 -> nCO2 + (n+1)H2O. */
export function alkaneCombustion(n: number): { o2: number; co2: number; h2o: number } {
  return { o2: (3 * n + 1) / 2, co2: n, h2o: n + 1 };
}
export function classifyHydrocarbon(formula: string): 'Alkane' | 'Alkene' | 'Không phải hydrocarbon' {
  const { C, H, O } = parseCHO(formula);
  if (O > 0 || C === 0) return 'Không phải hydrocarbon';
  if (H === 2 * C + 2) return 'Alkane';
  if (H === 2 * C) return 'Alkene';
  return 'Không phải hydrocarbon';
}
/** Ethylene + Br2 mất màu; alkane không làm mất màu Br2 (điều kiện thường). */
export function bromineTest(formula: string): { decolorizes: boolean; explainVi: string } {
  const kind = classifyHydrocarbon(formula);
  return kind === 'Alkene'
    ? { decolorizes: true, explainVi: `${formula} là alkene có liên kết đôi C=C, cộng Br₂ làm mất màu nước bromine (mô phỏng)` }
    : { decolorizes: false, explainVi: `${formula} không có liên kết đôi C=C nên không làm mất màu nước bromine ở điều kiện thường` };
}
export const FUELS: { nameVi: string; renewable: boolean }[] = [
  { nameVi: 'Than đá', renewable: false }, { nameVi: 'Dầu mỏ', renewable: false },
  { nameVi: 'Khí thiên nhiên', renewable: false }, { nameVi: 'Củi/gỗ', renewable: true },
  { nameVi: 'Biogas', renewable: true }, { nameVi: 'Ethanol sinh học', renewable: true },
  { nameVi: 'Hydrogen (từ điện tái tạo)', renewable: true },
];
/** Độ cồn: % thể tích ethanol trong dung dịch. */
export function alcoholDegree(vEthanolMl: number, vSolutionMl: number): number {
  return (vEthanolMl / vSolutionMl) * 100;
}
export const LIPID_FACTS = {
  structureVi: 'Chất béo là ester của glycerol với acid béo',
  saponificationVi: 'Thủy phân chất béo trong kiềm cho glycerol + muối acid béo (xà phòng)',
  solubilityVi: 'Lipid không tan trong nước, nhẹ hơn nước nên nổi',
};
export function sugarTest(nameVi: string): { silverMirror: boolean; explainVi: string } {
  if (nameVi === 'Glucose') return { silverMirror: true, explainVi: 'Glucose có nhóm aldehyde, tham gia phản ứng tráng bạc với AgNO₃/NH₃ (mô phỏng, không tự làm thật)' };
  return { silverMirror: false, explainVi: `${nameVi} không tráng bạc trực tiếp; saccharose phải thủy phân (acid, đun nóng) thành glucose + fructose trước` };
}

// --- Mẫu ẩn theo seed (mulberry32, cùng họ geneticsCore) ---
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function pickN<T>(arr: T[], n: number, rand: () => number): T[] {
  return shuffle(arr, rand).slice(0, n);
}

export interface ChemistryTask {
  lessonId: string;
  promptVi: string;
  slotLabelsVi: string[];
  tray: string[];
  expected: string[];
  explainVi: string;
}

export const CHEMISTRY_LESSON_IDS = [
  'khtn9-bai18-tinh-chat-kim-loai',
  'khtn9-bai19-day-hoat-dong-hoa-hoc',
  'khtn9-bai21-phi-kim-kim-loai',
  'khtn9-bai27-acetic-acid',
  'khtn9-bai30-tinh-bot-cellulose',
  'khtn9-bai20-tach-kim-loai-hop-kim', 'khtn9-bai22-hop-chat-huu-co',
  'khtn9-bai23-alkane', 'khtn9-bai24-alkene',
  'khtn9-bai25-nguon-nhien-lieu', 'khtn9-bai26-ethylic-alcohol',
  'khtn9-bai28-lipid', 'khtn9-bai29-carbohydrate',
] as const;

const REAGENT_LABEL: Record<MetalReagent, string> = {
  'acid-loang': 'acid HCl loãng',
  'nuoc-lanh': 'nước lạnh',
  'oxygen-dun-nong': 'oxygen, đun nóng',
  'muoi-cu': 'dung dịch CuSO₄',
};

export function buildChemistryTask(lessonId: string, seed: number): ChemistryTask {
  const rand = rng(seed);
  switch (lessonId) {
    case 'khtn9-bai18-tinh-chat-kim-loai': {
      // 4 cặp mẫu ẩn, bảo đảm có cả có/không phản ứng.
      const pool: [string, MetalReagent][] = [
        ['Zn', 'acid-loang'], ['Cu', 'acid-loang'], ['Fe', 'muoi-cu'],
        ['Ag', 'muoi-cu'], ['Cu', 'oxygen-dun-nong'], ['Au', 'oxygen-dun-nong'],
        ['Mg', 'nuoc-lanh'], ['Ca', 'nuoc-lanh'], ['Al', 'acid-loang'],
        ['Fe', 'nuoc-lanh'], ['Zn', 'muoi-cu'], ['Pb', 'acid-loang'],
      ];
      let pairs = pickN(pool, 4, rand);
      const outcomes = pairs.map(([m, r]) => metalReaction(m, r).reacts);
      if (!outcomes.includes(true) || !outcomes.includes(false)) {
        pairs = [['Zn', 'acid-loang'], ['Cu', 'acid-loang'], ...pairs.slice(2)];
      }
      const expected = pairs.map(([m, r]) => (metalReaction(m, r).reacts ? 'Có phản ứng' : 'Không phản ứng'));
      return {
        lessonId,
        promptVi: 'Mô phỏng an toàn: dự đoán từng cặp kim loại + chất sau có phản ứng hay không, dựa vào dãy hoạt động và tính chất chung của kim loại. Không tự làm thật với kim loại kiềm/acid.',
        slotLabelsVi: pairs.map(([m, r]) => `${m} + ${REAGENT_LABEL[r]}`),
        tray: shuffle([...expected, 'Có phản ứng', 'Không phản ứng'], rand),
        expected,
        explainVi: pairs.map(([m, r]) => metalReaction(m, r).explainVi).join('. ') + '.',
      };
    }
    case 'khtn9-bai19-day-hoat-dong-hoa-hoc': {
      const metals = pickN(['Mg', 'Al', 'Zn', 'Fe', 'Pb', 'Cu', 'Ag', 'Au'], 4, rand);
      const expected = [...metals].sort((a, b) => activityRank(a) - activityRank(b));
      return {
        lessonId,
        promptVi: `Sắp xếp 4 kim loại sau theo dãy hoạt động hóa học giảm dần (mạnh nhất trước): ${metals.join(', ')}. Kim loại mạnh hơn đẩy được kim loại yếu hơn khỏi dung dịch muối.`,
        slotLabelsVi: ['Mạnh nhất', 'Thứ hai', 'Thứ ba', 'Yếu nhất'],
        tray: shuffle(metals, rand),
        expected,
        explainVi: `Thứ tự đúng: ${expected.join(' > ')} theo dãy K, Na, Ca, Mg, Al, Zn, Fe, Pb, (H), Cu, Ag, Au.`,
      };
    }
    case 'khtn9-bai21-phi-kim-kim-loai': {
      // Bảo đảm có cả kim loại và phi kim; carbon/silicon là ca dễ nhầm
      // (dẫn điện nhưng là phi kim/á kim) — dữ kiện oxide quyết định.
      const metals = pickN(ELEMENT_DATA.filter((e) => e.isMetal), 2, rand);
      const nonMetals = pickN(ELEMENT_DATA.filter((e) => !e.isMetal), 2, rand);
      const chosen = shuffle([...metals, ...nonMetals], rand);
      const expected = chosen.map((e) => (e.isMetal ? 'Kim loại' : 'Phi kim'));
      return {
        lessonId,
        promptVi: 'Phân loại từng nguyên tố từ dữ kiện đo mô phỏng: trạng thái, dẫn điện, ánh kim, tính chất oxide. Lưu ý có phi kim vẫn dẫn điện.',
        slotLabelsVi: chosen.map((e) =>
          `${e.symbol} (${e.nameVi}): ${e.stateVi}, ${e.conductsElectricity ? 'dẫn điện' : 'không dẫn điện'}, ${e.shiny ? 'có ánh kim' : 'không ánh kim'}, oxide ${e.oxideNatureVi}`),
        tray: shuffle([...expected, 'Kim loại', 'Phi kim'], rand),
        expected,
        explainVi: chosen.map((e) => `${e.symbol} là ${e.isMetal ? 'kim loại' : 'phi kim'}`).join('; ')
          + '. Than chì dẫn điện và silicon có ánh kim nhưng oxide của chúng có tính acid — vẫn là phi kim/á kim, không xếp kim loại.',
      };
    }
    case 'khtn9-bai27-acetic-acid': {
      const concentrations = [0.01, 0.05, 0.1, 0.5, 1.0];
      const c = concentrations[Math.floor(rand() * concentrations.length)];
      const { ph } = aceticAcidPh(c);
      const phCard = `pH ≈ ${ph.toFixed(2).replace('.', ',')}`;
      const distractors = concentrations
        .filter((x) => x !== c)
        .map((x) => `pH ≈ ${aceticAcidPh(x).ph.toFixed(2).replace('.', ',')}`);
      const partners = ['CaCO₃', 'Mg', 'Cu', 'Na₂CO₃'];
      const partner = partners[Math.floor(rand() * partners.length)];
      const gas = aceticAcidGas(partner);
      const expected = [phCard, gas, 'Quỳ tím hóa đỏ'];
      return {
        lessonId,
        promptVi: `Mô phỏng: dung dịch acetic acid CH₃COOH ${String(c).replace('.', ',')} mol/L (acid yếu, Ka = 1,8×10⁻⁵ ở 25 °C — giả định ghi nhãn). Tính pH từ [H⁺] (pH = −log[H⁺], giải x²/(C−x) = Ka), dự đoán khí khi cho tác dụng với ${partner}, và màu quỳ tím.`,
        slotLabelsVi: [`pH của CH₃COOH ${String(c).replace('.', ',')} M`, `Khí thoát ra với ${partner}`, 'Quỳ tím'],
        tray: shuffle([phCard, ...pickN(distractors, 2, rand), gas, 'CO₂', 'H₂', 'Không có khí', 'Quỳ tím hóa đỏ', 'Quỳ tím hóa xanh'], rand),
        expected,
        explainVi: `CH₃COOH ${String(c).replace('.', ',')} M: [H⁺] ≈ ${aceticAcidPh(c).hPlusM.toExponential(2)} mol/L nên ${phCard} (acid yếu, phân li một phần). Với ${partner}: ${gas === 'Không có khí' ? 'không phản ứng giải phóng khí (Cu đứng sau H)' : `giải phóng ${gas}`}. Acetic acid làm quỳ tím hóa đỏ.`,
      };
    }
    case 'khtn9-bai30-tinh-bot-cellulose': {
      const samples = shuffle(['Tinh bột', 'Cellulose', 'Glucose', 'Saccharose'], rand);
      const expected = [
        ...samples.map((s) => (iodineTest(s).blueViolet ? 'Xanh tím' : 'Không đổi màu')),
        'Glucose',
      ];
      return {
        lessonId,
        promptVi: 'Mô phỏng nhận biết: nhỏ dung dịch iodine vào từng mẫu, dự đoán màu. Thêm một ô: sản phẩm cuối khi thủy phân hoàn toàn tinh bột (hoặc cellulose) là chất nào?',
        slotLabelsVi: [...samples.map((s) => `${s} + iodine`), 'Thủy phân hoàn toàn tinh bột →'],
        tray: shuffle([...expected, 'Xanh tím', 'Không đổi màu', 'Saccharose', 'Fructose'], rand),
        expected,
        explainVi: 'Chỉ tinh bột cho màu xanh tím với iodine; cellulose, glucose, saccharose không đổi màu. Thủy phân hoàn toàn tinh bột và cellulose đều cho glucose.',
      };
    }
    case 'khtn9-bai20-tach-kim-loai-hop-kim': {
      const metals = shuffle([pickN(['Na', 'Mg', 'Al', 'Ca'], 1, rand)[0],
        pickN(['Zn', 'Fe', 'Cu', 'Pb'], 1, rand)[0], pickN(['Ag', 'Au'], 1, rand)[0]], rand);
      const alloy = pickN(Object.keys(ALLOYS), 1, rand)[0];
      const expected = [...metals.map((m) => metalExtraction(m).methodVi), ALLOYS[alloy]];
      return {
        lessonId,
        promptVi: 'Mô phỏng tách kim loại: chọn phương pháp tách phù hợp từng kim loại theo dãy hoạt động, và thành phần hợp kim. Không tự làm thật với điện phân/lò nóng chảy.',
        slotLabelsVi: [...metals.map((m) => `Tách ${m} từ hợp chất`), `${alloy} gồm`],
        tray: shuffle([...expected, 'Điện phân nóng chảy', 'Khử oxide bằng C/CO', ...pickN(Object.values(ALLOYS).filter((v) => v !== ALLOYS[alloy]), 2, rand)], rand),
        expected,
        explainVi: metals.map((m) => metalExtraction(m).explainVi).join('. ') + `. ${alloy}: ${ALLOYS[alloy]}.`,
      };
    }
    case 'khtn9-bai22-hop-chat-huu-co': {
      const organic = pickN(['CH₄', 'C₂H₅OH', 'CH₃COOH', 'C₆H₁₂O₆', 'C₂H₄'], 2, rand);
      const inorganic = pickN([...INORGANIC_CARBON, 'NaCl', 'H₂SO₄'], 2, rand);
      const chosen = shuffle([...organic, ...inorganic], rand);
      const expected = chosen.map((f) => (isOrganicCompound(f) ? 'Hợp chất hữu cơ' : 'Hợp chất vô cơ'));
      return {
        lessonId,
        promptVi: 'Phân loại hợp chất hữu cơ/vô cơ từ công thức phân tử mô hình. Lưu ý: một số hợp chất chứa carbon vẫn là vô cơ (CO₂, muối carbonate...).',
        slotLabelsVi: chosen.map((f) => `Chất ${f}`),
        tray: shuffle([...expected, 'Hợp chất hữu cơ', 'Hợp chất vô cơ'], rand),
        expected,
        explainVi: chosen.map((f) => `${f}: ${isOrganicCompound(f) ? 'hữu cơ' : 'vô cơ'}`).join('; ')
          + '. Hợp chất hữu cơ là hợp chất của carbon, trừ CO, CO₂, muối carbonate/hydrogencarbonate...',
      };
    }
    case 'khtn9-bai23-alkane': {
      const n = 1 + Math.floor(rand() * 5);
      const f = alkaneFormula(n);
      const comb = alkaneCombustion(n);
      const mass = `${molarMassCHO(f)} g/mol`;
      const expected = [f, mass, `${comb.co2} CO₂ + ${comb.h2o} H₂O`];
      return {
        lessonId,
        promptVi: `Mô hình phân tử alkane có ${n} nguyên tử carbon (dãy đồng đẳng CnH2n+2, liên kết đơn). Chọn công thức phân tử, khối lượng mol (C=12, H=1 — gần đúng THCS) và sản phẩm cháy hoàn toàn của 1 mol.`,
        slotLabelsVi: [`Công thức alkane ${n}C`, 'Khối lượng mol', 'Đốt 1 mol cho'],
        tray: shuffle([f, alkaneFormula(n + 1), alkaneFormula(Math.max(1, n - 1)), mass,
          `${molarMassCHO(alkaneFormula(n + 1))} g/mol`, expected[2],
          `${comb.co2} CO₂ + ${comb.co2} H₂O`, `${comb.h2o} CO₂ + ${comb.co2} H₂O`], rand),
        expected,
        explainVi: `${f} + ${String(comb.o2).replace('.', ',')} O₂ → ${comb.co2} CO₂ + ${comb.h2o} H₂O. Alkane chỉ có liên kết đơn C−C, C−H; methane còn phản ứng thế với Cl₂ khi có ánh sáng.`,
      };
    }
    case 'khtn9-bai24-alkene': {
      const formulas = shuffle(['C₂H₄', 'C₃H₆', pickN(['CH₄', 'C₂H₆', 'C₃H₈'], 1, rand)[0]], rand);
      const expected = [...formulas.map((f) => (bromineTest(f).decolorizes ? 'Mất màu Br₂' : 'Không mất màu Br₂')),
        'Ethanol C₂H₅OH'];
      return {
        lessonId,
        promptVi: 'Mô phỏng nhận biết alkene: cho từng hydrocarbon qua nước bromine (chỉ mô phỏng). Thêm ô: ethylene C₂H₄ cộng nước (xúc tác acid) cho sản phẩm nào?',
        slotLabelsVi: [...formulas.map((f) => `${f} + nước Br₂`), 'C₂H₄ + H₂O (xúc tác) →'],
        tray: shuffle([...expected, 'Mất màu Br₂', 'Không mất màu Br₂', 'Acetic acid CH₃COOH', 'Methane CH₄'], rand),
        expected,
        explainVi: formulas.map((f) => bromineTest(f).explainVi).join('. ')
          + '. Ethylene cộng nước cho ethanol; trùng hợp ethylene cho polyethylene (PE).',
      };
    }
    case 'khtn9-bai25-nguon-nhien-lieu': {
      const fossil = pickN(FUELS.filter((x) => !x.renewable), 2, rand);
      const renewable = pickN(FUELS.filter((x) => x.renewable), 2, rand);
      const chosen = shuffle([...fossil, ...renewable], rand);
      const expected = [...chosen.map((x) => (x.renewable ? 'Tái tạo' : 'Hóa thạch')), 'CO (carbon monoxide) độc'];
      return {
        lessonId,
        promptVi: 'Phân loại nguồn nhiên liệu hóa thạch/tái tạo. Thêm ô: cháy không hoàn toàn (thiếu oxygen) tạo khí độc nào cần tránh?',
        slotLabelsVi: [...chosen.map((x) => x.nameVi), 'Cháy thiếu O₂ tạo'],
        tray: shuffle([...expected, 'Tái tạo', 'Hóa thạch', 'CO₂ không độc cấp tính', 'O₂'], rand),
        expected,
        explainVi: 'Than đá/dầu mỏ/khí thiên nhiên là nhiên liệu hóa thạch, cạn dần và thải CO₂. Biogas, ethanol sinh học, củi trồng lại được là tái tạo. Cháy thiếu oxygen tạo CO rất độc — cần thông gió, không đốt than trong phòng kín.',
      };
    }
    case 'khtn9-bai26-ethylic-alcohol': {
      const vE = pickN([10, 20, 25, 40, 45], 1, rand)[0];
      const vS = pickN([100, 200, 500], 1, rand)[0];
      const deg = alcoholDegree(vE, vS);
      const degCard = `${String(deg).replace('.', ',')}°`;
      const expected = [degCard, '2 CO₂ + 3 H₂O', 'H₂'];
      return {
        lessonId,
        promptVi: `Mô phỏng ethanol C₂H₅OH: dung dịch có ${vE} mL ethanol trong ${vS} mL dung dịch — tính độ cồn. Đốt 1 mol ethanol hoàn toàn cho sản phẩm nào? Ethanol tác dụng sodium (chỉ mô phỏng, không tự làm thật) giải phóng khí nào?`,
        slotLabelsVi: ['Độ cồn', 'C₂H₅OH + 3 O₂ →', 'C₂H₅OH + Na → khí'],
        tray: shuffle([degCard, `${String(deg * 2).replace('.', ',')}°`, `${String(deg / 2).replace('.', ',')}°`,
          '2 CO₂ + 3 H₂O', 'CO₂ + H₂O', '2 CO₂ + 2 H₂O', 'H₂', 'CO₂', 'O₂'], rand),
        expected,
        explainVi: `Độ cồn = ${vE}/${vS} × 100 = ${degCard}. C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O. Với Na giải phóng H₂. Ethanol tan vô hạn trong nước; uống rượu bia có hại sức khỏe.`,
      };
    }
    case 'khtn9-bai28-lipid': {
      const samples = shuffle(['Dầu ăn', 'Mỡ lợn', 'Bơ', 'Đường ăn'], rand);
      const expected = [...samples.map((x) => (x === 'Đường ăn' ? 'Không phải lipid' : 'Lipid')),
        'Glycerol + xà phòng'];
      return {
        lessonId,
        promptVi: 'Phân loại mẫu nào là lipid (chất béo). Thêm ô: đun chất béo với dung dịch kiềm (xà phòng hóa, mô phỏng) thu được gì?',
        slotLabelsVi: [...samples, 'Chất béo + kiềm, đun nóng →'],
        tray: shuffle([...expected, 'Lipid', 'Không phải lipid', 'Glucose + fructose', 'Ethanol + CO₂'], rand),
        expected,
        explainVi: `${LIPID_FACTS.structureVi}. ${LIPID_FACTS.saponificationVi}. ${LIPID_FACTS.solubilityVi}. Dầu thực vật thường lỏng, mỡ động vật thường rắn ở nhiệt độ phòng.`,
      };
    }
    case 'khtn9-bai29-carbohydrate': {
      const order = shuffle(['Glucose C₆H₁₂O₆', 'Saccharose C₁₂H₂₂O₁₁'], rand);
      const expected = [...order.map((x) => (sugarTest(x.split(' ')[0]).silverMirror ? 'Tráng bạc' : 'Không tráng bạc trực tiếp')),
        '2 C₂H₅OH + 2 CO₂', '180 g/mol'];
      return {
        lessonId,
        promptVi: 'Mô phỏng phân biệt glucose/saccharose bằng phản ứng tráng bạc (không tự làm thật). Thêm ô: lên men 1 mol glucose (men rượu) cho sản phẩm nào, và khối lượng mol glucose (C=12,H=1,O=16)?',
        slotLabelsVi: [...order.map((x) => `${x} + AgNO₃/NH₃`), 'Lên men glucose →', 'M(glucose)'],
        tray: shuffle([...expected, 'Tráng bạc', 'Không tráng bạc trực tiếp',
          'C₂H₅OH + CO₂', '2 C₂H₅OH + CO₂', '342 g/mol', '160 g/mol'], rand),
        expected,
        explainVi: 'Glucose tráng bạc, saccharose không trực tiếp (thủy phân cho glucose + fructose). Lên men: C₆H₁₂O₆ → 2C₂H₅OH + 2CO₂. M(glucose) = 6×12 + 12×1 + 6×16 = 180 g/mol; M(saccharose) = 342 g/mol.',
      };
    }
    default:
      throw new Error(`Bài Hóa chưa có nhiệm vụ: ${lessonId}`);
  }
}

export function evaluateChemistryTask(
  task: ChemistryTask,
  answers: (string | null)[],
): { passed: boolean; correct: number; total: number } {
  const total = task.expected.length;
  const correct = task.expected.filter((e, i) => answers[i] === e).length;
  return { passed: correct === total, correct, total };
}
